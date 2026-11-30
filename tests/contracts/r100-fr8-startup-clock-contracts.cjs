'use strict';
// Phoenix r100 FR8 (Fable FR8, Start-up and updates, RC c62b429f), verified at gameplay/r100 97ebbf98:
//   FR8-01 the in-game LOADING cover, the 15 s screen hold and the Home tile guards (js/v10Screens.js) are timed on the page's
//          steady clock (performance.now()), so a phone clock stepped back while LOADING is up no longer keeps it over a ready
//          screen, holds a stuck screen past its cap, or swallows Home taps.
//   FR8-04 a reload into any game screen keeps the startup loading screen until that screen is drawn (js/ssjr.js), not only
//          Select League (behaviour: G4 in r100-league-3d-always-contracts).
// Run on the real lines in node:vm, with the wall clock stepped back ten minutes mid-hold.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ROOT=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(ROOT,file),'utf8');
const Vs=read('js/v10Screens.js');
const pick=(s,re)=>{const m=s.match(re);assert.ok(m,`found ${re}`);return m[0];};
const STEP_BACK_MS=10*60*1000;

function world(){
  const src=pick(Vs,/  const gate=\{timer:null,raisedAt:0,lowering:null\};[\s\S]*?\n  function vsHeld\(id\)\{/).replace(/  function vsHeld\(id\)\{$/,'');
  const L={hidden:true,cls:new Set(['hidden']),attrs:{},dataset:{},style:{transition:''}};
  L.classList={add:(...t)=>t.forEach(x=>L.cls.add(x)),remove:(...t)=>t.forEach(x=>L.cls.delete(x)),contains:t=>L.cls.has(t)};
  L.getAttribute=k=>k in L.attrs?L.attrs[k]:null;L.setAttribute=(k,v)=>{L.attrs[k]=String(v);};L.removeAttribute=k=>{delete L.attrs[k];};
  Object.defineProperty(L,'offsetWidth',{get(){return 1;}});
  const clock={mono:5000,wall:1_800_000_000_000};
  const ctx={registry:new Map(),pending:new Map(),mounted:new Map(),deferred:new Map(),shown:new Set(),loadingNow:new Set(),lateLoading:new Set(),timers:[],settled:[],clock,L,
    GATE_GRACE_MS:250,GATE_MIN_MS:600,GATE_EXIT_MS:240,LOAD_HOLD_MAX_MS:15000,STYLE_TIMEOUT_MS:4000,
    vsIsShown:id=>ctx.shown.has(id),vsHost:id=>id==='loadingScreen'?L:id==='loadingText'?null:{dataset:{}},vsSetNavMode(){},vsSyncStyles(){},vsPaintNav(){},vsActiveScreen:()=>null,
    vsHeld:()=>true,vsSettle:id=>{ctx.settled.push(id);ctx.pending.delete(id);},
    Date:class extends Date{static now(){return clock.wall;}},
    root:{performance:{now:()=>clock.mono},setTimeout:(f,ms)=>{ctx.timers.push({f,ms});return ctx.timers.length;},clearTimeout:id=>{if(ctx.timers[id-1])ctx.timers[id-1].f=null;}}};
  vm.createContext(ctx);
  vm.runInContext(src+';globalThis.holdNow=vsHoldNow;globalThis.release=vsGateRelease;globalThis.pendingTimeout=vsPendingTimeout;globalThis.gate=gate;globalThis.now=vsNow;',ctx);
  ctx.live=()=>ctx.timers.filter(t=>t.f);
  return ctx;
}

// FR8-01 a: the cover raised, the wall clock steps back, the screen is drawn: the cover drops after GATE_MIN_MS, never minutes.
{
  const w=world();w.registry.set('leagueWheelScreen',{slowHold:true});w.shown.add('leagueWheelScreen');
  assert.equal(w.holdNow('leagueWheelScreen'),true);assert.equal(w.L.hidden,false,'the cover is up');
  assert.equal(w.gate.raisedAt,5000,'raised on the steady clock');
  w.clock.wall-=STEP_BACK_MS;w.clock.mono+=200;
  w.pending.delete('leagueWheelScreen');w.timers.length=0;w.release();
  const lowering=w.live();assert.equal(lowering.length,1,'one lowering timer');
  assert.ok(lowering[0].ms<=600,`the cover drops within GATE_MIN_MS (timer ${lowering[0].ms} ms) after the clock stepped back ten minutes`);
  assert.equal(lowering[0].ms,400,'the rest of GATE_MIN_MS on the steady clock');
}
// FR8-01 a2 (Verify P3): a coarse steady clock that reads 0 when the cover goes up (resistFingerprinting rounds to 100 ms)
// still marks the cover as raised, so it lowers: a stuck cover would break "nothing covers anything".
{
  const w=world();w.clock.mono=0;w.registry.set('leagueWheelScreen',{slowHold:true});w.shown.add('leagueWheelScreen');
  assert.equal(w.holdNow('leagueWheelScreen'),true);assert.equal(w.L.hidden,false,'the cover is up');
  assert.ok(w.gate.raisedAt>0,`raised is never 0 (raisedAt ${w.gate.raisedAt})`);
  w.pending.delete('leagueWheelScreen');w.timers.length=0;w.release();
  const lowering=w.live();assert.equal(lowering.length,1,'the cover raised at clock 0 still lowers');
  assert.ok(lowering[0].ms<=600,`within GATE_MIN_MS (timer ${lowering[0].ms} ms)`);
}
// FR8-01 b: a screen whose load is really stuck is let go at the 15 s cap, whatever the wall clock did.
{
  const w=world();w.registry.set('seasonEntry',{});w.shown.add('seasonEntry');w.loadingNow.add('seasonEntry');
  w.pending.set('seasonEntry',{host:{dataset:{}},since:w.now(),timer:0});
  w.clock.wall-=STEP_BACK_MS;w.clock.mono+=15001;
  w.pendingTimeout('seasonEntry');
  assert.deepEqual(w.settled,['seasonEntry'],'the hold ends at its 15 s cap after the clock stepped back');
  const v=world();v.registry.set('seasonEntry',{});v.shown.add('seasonEntry');v.loadingNow.add('seasonEntry');
  v.pending.set('seasonEntry',{host:{dataset:{}},since:v.now(),timer:0});v.clock.wall+=STEP_BACK_MS;v.clock.mono+=1000;
  v.pendingTimeout('seasonEntry');assert.deepEqual(v.settled,[],'a clock stepped forward never ends a hold early');
}
// FR8-01 c: no wall clock anywhere in the holds, the cover and the Home tile guards.
{
  const body=Vs.slice(Vs.indexOf('  const gate={timer:null,raisedAt:0,lowering:null};'));
  const uses=(body.match(/Date\.now\(\)/g)||[]).length;
  assert.equal(uses,1,'the only Date.now() left is vsNow\'s own fallback');
  assert.match(Vs,/const vsNow=\(\)=>\{try\{const p=root\.performance;if\(p&&typeof p\.now==="function"\)return p\.now\(\);\}catch\(_error\)\{\}return Date\.now\(\);\};/);
  for(const re of [/gate\.raisedAt=Math\.max\(1,vsNow\(\)\);/,/since:vsNow\(\)/,/vsNow\(\)-entry\.since<LOAD_HOLD_MAX_MS/,/Math\.min\(GATE_MIN_MS,Math\.max\(0,GATE_MIN_MS-\(vsNow\(\)-gate\.raisedAt\)\)\)/,/vsNow\(\)-lastTileTapAt<DOUBLE_TAP_MS/,/const now=vsNow\(\),last=Number\(tile\.dataset\.v10Tap\|\|0\)/])assert.match(Vs,re);
}
// FR8-04: the startup loading screen waits for whichever game screen the resume landed on.
{
  const S=read('js/ssjr.js');
  assert.match(S,/const leagueHeld=\(\)=>\{\s*if\(startupCapLeft\(\)<=0\|\|typeof root\.getActiveScreenName!=="function"\)return false;\s*const id=root\.getActiveScreenName\(\);if\(!id\|\|id==="mainMenu"\)return false;\s*const el=root\.document&&root\.document\.getElementById\(id\);return Boolean\(el&&el\.hasAttribute\("data-v10-pending"\)\);\s*\};/,'FR8-04: any held game screen keeps the startup loading screen (15 s cap)');
  assert.ok(S.includes('.then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});'),'FR8-04: still the last gate before Home is handed over');
}
console.log('PASS r100 FR8 start-up clock contracts: the cover, the 15 s hold and the Home tile guards run on the steady clock (a clock stepped back ten minutes changes nothing), and a reload into any game screen keeps the loading screen until it is drawn.');

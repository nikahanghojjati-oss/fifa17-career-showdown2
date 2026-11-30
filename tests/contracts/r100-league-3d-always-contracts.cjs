"use strict";
// r100 (Nik 2026-11-26: "League Roulette always the 3D board, never the old wheel, in every clubhouse"). The League Roulette
// audit (gameplay/r100/threads/lr-audit, real Chrome with WebGL2) found:
//   F1 Daniel's "Waiting for Nik" screen was the old 2D wheel in the V3 room: the board was armed only once both players were
//      connected (js/productionSharedShowdownPresentation.js), so Select League never held for it and drew the plain wheel.
//   F2 on a reload, a resume or a late join the loading screen left before the board and its room were drawn (an empty screen
//      for up to 4 s, the fade frozen by the board's shader compile), and could come back after.
//   F3 a lost WebGL context the browser never gave back left a dead board, and the roulette stalled on it.
// The fixes, run here on the real files in node:vm (no browser; the browser proof is tests/browser/support/ce2pg-league-3d.cjs):
//   G1 js/v10Setup.js arms the board idle as Select League opens in a shared Showdown, connected or not (also Daniel's START,
//      before the entry marks the new shell), fetching its module first; the plain wheel only where 3D cannot run
//   G2 a board built idle takes the ledger later: balls dropped before this page saw the ledger show at once (never roll again),
//      later balls roll once each
//   G3 a lost context given back in time is left to three.js; one never given back is rebuilt on a new canvas on the same ball,
//      the 3D room staying on meanwhile; a rebuild that cannot run falls back to the plain wheel and its text steps
//   G4 the startup loading screen stays while a resume lands on Select League that is not drawn yet (bounded by the 15 s cap)
//   G9 Select League opened before js/v10Setup.js has registered: covered from its first frame, also under the startup splash
//   G5 js/v10Screens.js: a slow hold (Select League's board) brings the loading screen up at once and whole (from the screen's
//      first frame, and never faded in), takes it over from the startup splash with no frame between (its fade called off, the
//      gate up in the same task it is hidden), and never covers a screen already drawn; other screens keep the grace
//   G6 the board asks for that cover before it starts building (not for a rebuild on a drawn screen)
//   G7 nothing here reads or writes Firestore or the device: 0 new reads, 0 new writes; the ledger and the result are untouched
//   G10 (#1669 L10) a board already being built when Select League shows (started while it was hidden) still brings the cover
//   G8 (Verify on #1633: the board crawling at 1.5 fps on a software renderer) the board keeps real time: a frame plays up to a
//      quarter second of the drop, so a slow picture drops frames instead of playing the ball in slow motion, and the phones
//      stay in step; still one render loop and one WebGL context per board (the old one freed before a new one is built)
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
let n=0;const ok=(id,label)=>{n+=1;console.log(`ok ${id} ${label}`);};
const flush=async(times=30)=>{for(let i=0;i<times;i+=1)await new Promise(r=>setImmediate(r));};
const pick=(code,re)=>{const m=code.match(re);assert.ok(m,`missing ${re}`);return m[0];};

// ---- a tiny DOM for js/leagueRouletteStep.js ----
function classes(){const set=new Set(),log=[];return {set,log,toggle(t,on){const v=on===undefined?!set.has(t):Boolean(on);if(v)set.add(t);else set.delete(t);log.push([t,v]);return v;},add(t){set.add(t);log.push([t,true]);},remove(t){set.delete(t);log.push([t,false]);},contains:t=>set.has(t)};}
function el(id){const e={id,classList:classes(),style:{removeProperty(){}},children:[],dataset:{},parentNode:null,listeners:{},
  appendChild(c){c.parentNode=this;this.children.push(c);return c;},prepend(c){c.parentNode=this;this.children.unshift(c);},
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;},
  setAttribute(){},querySelector(sel){if(sel==="canvas")return this.children.find(c=>c.isCanvas)||null;return null;},querySelectorAll(){return [];},
  addEventListener(t,f){(this.listeners[t]||(this.listeners[t]=[])).push(f);},fire(t){for(const f of this.listeners[t]||[])f({type:t,preventDefault(){}});},
  getBoundingClientRect:()=>({left:0,top:0,width:0,height:0})};return e;}
function world(){
  const wheel=el("leagueWheel"),screen=el("leagueWheelScreen"),html=el("html");
  const doc={documentElement:html,head:el("head"),getElementById:id=>id==="leagueWheel"?wheel:id==="leagueWheelScreen"?screen:null,createElement:()=>el("")};
  const mounts=[];let mountResult="scene",mountGate=null;
  const R={mount:async(box,opts)=>{const canvas=el("canvas");canvas.isCanvas=true;box.prepend(canvas);
    const s={alive:true,stage:opts.stage||0,busy:false,plan:opts.winner?{drops:[]}:null,canvas,setPlan(){this.plan={drops:[]};return true;},showStage(k){this.stage=k;},
      async drop(i){this.busy=true;await new Promise(r=>setImmediate(r));this.busy=false;this.stage=i+1;},on(){},dispose(){this.alive=false;}};
    mounts.push({opts,scene:s});await new Promise(r=>setImmediate(r));if(mountGate)await mountGate;return mountResult==="scene"?s:null;}};
  const timers=[];const cover=[];
  return {wheel,screen,html,doc,R,mounts,timers,cover,setMount:v=>{mountResult=v;},holdMount(){let open;mountGate=new Promise(r=>{open=r;});return ()=>{mountGate=null;open();};},
    install(){globalThis.document=doc;globalThis.CareerModeLeagueRoulette3d=R;
      globalThis.CareerModeV10Screens={show:async()=>true,holdNow:id=>{cover.push(id);return true;}};
      this.savedTimeout=globalThis.setTimeout;this.savedClear=globalThis.clearTimeout;
      globalThis.setTimeout=(f,ms)=>{if(ms>=1000){timers.push({f,ms});return timers.length;}return this.savedTimeout(f,ms);};
      globalThis.clearTimeout=id=>{if(typeof id==="number"&&timers[id-1])timers[id-1].f=null;else this.savedClear(id);};
      const file=require.resolve("../../js/leagueRouletteStep.js");delete require.cache[file];return require(file);},
    restore(){globalThis.setTimeout=this.savedTimeout;globalThis.clearTimeout=this.savedClear;for(const k of ["document","CareerModeLeagueRoulette3d","CareerModeV10Screens","CareerModeLeagueRouletteStep"])delete globalThis[k];
      delete require.cache[require.resolve("../../js/leagueRouletteStep.js")];},
    fireTimers(){for(const t of timers.splice(0))if(t.f)t.f();}};
}

// ---- G1: Select League's frame in a shared Showdown ----
const V=read("js/v10Setup.js");
const held=pick(V,/  let leagueStepLoad=null,leagueStepMissing=false;\n[\s\S]*?\n  function v26Install\(\)\{/).replace(/  function v26Install\(\)\{$/,"");
assert.ok(V.includes('slowHold:id==="leagueWheelScreen",frame:()=>id==="leagueWheelScreen"&&screens.HOLD&&v26LeagueHeld()?screens.HOLD:FRAMES[id],'),"Select League's frame asks v26LeagueHeld, and is a slow hold");
function frameWorld({pending=true,starting=false,loads=true}={}){
  const shows=[],loadsAsked=[];
  const ctx={root:null,shows,loadsAsked};
  ctx.root={CareerModeProductionSharedJourneyEntry:{isPending:()=>pending,isStarting:()=>starting},
    loadRuntimeScript:(key,p,ready)=>{loadsAsked.push(`${key}|${p}`);return new Promise((res,rej)=>setImmediate(()=>{if(!loads)return rej(new Error("offline"));ctx.root.CareerModeLeagueRouletteStep=ctx.step;res(true);}));}};
  ctx.v26Screens=()=>({show:id=>{shows.push(id);return Promise.resolve(true);}});
  vm.createContext(ctx);vm.runInContext(held+";globalThis.held=v26LeagueHeld;",ctx);
  return ctx;
}
async function g1(){
  // (a) shared, the board's module not loaded on this page yet (Daniel just tapped START): held while it loads, then shown again
  {const w=world();const step=w.install();try{
    const f=frameWorld({pending:false,starting:true});f.step=step;
    assert.equal(f.held(),true,"START: held while the board's module loads");
    assert.deepEqual(f.loadsAsked,["league-roulette-step|js/leagueRouletteStep.js"],"the same module (and key) the shared presentation loads");
    await flush();assert.deepEqual(f.shows,["leagueWheelScreen"],"Select League is shown again once the module is in");
    assert.equal(f.held(),true,"then held while the board builds");assert.equal(step.armed(),true,"armed idle before both players are connected");
    await flush();
    assert.equal(w.mounts.length,1,"one board");assert.equal(w.mounts[0].opts.stage,0);assert.equal(w.mounts[0].opts.winner,undefined,"no plan: the five sections whatever the league");
    assert.equal(step.holding(),false);assert.equal(f.held(),false,"drawn: the screen opens (Team V's skin mounts on the 3D board)");
    assert.ok(w.html.classList.contains("lr3d-room")&&w.wheel.classList.contains("lr3d-on"),"the 3D board and its V4 room are on");
  }finally{step.arm(false);w.restore();}}
  // (b) not a shared Showdown: nothing is armed, the frame is the screen's own
  {const w=world();const step=w.install();try{
    const f=frameWorld({pending:false});f.step=step;f.root.CareerModeLeagueRouletteStep=step;
    assert.equal(f.held(),false);assert.equal(step.armed(),false);assert.equal(f.loadsAsked.length,0);
  }finally{w.restore();}}
  // (c) where 3D cannot run (no WebGL2: the scene's mount answers null), the plain wheel, at once
  {const w=world();w.setMount(null);const step=w.install();try{
    const f=frameWorld();f.step=step;f.root.CareerModeLeagueRouletteStep=step;
    assert.equal(f.held(),true);await flush();assert.equal(step.failed(),true);assert.equal(f.held(),false,"failed: the screen opens on the plain wheel");
    assert.equal(w.html.classList.contains("lr3d-room"),false,"the 2D wheel keeps its own room");
  }finally{w.restore();}}
  // (d) the module cannot load at all: never held for ever
  {const w=world();const step=w.install();try{
    const f=frameWorld({loads:false});f.step=step;
    assert.equal(f.held(),true);await flush();assert.equal(f.held(),false,"a module that cannot load lets the screen open");assert.deepEqual(f.shows,["leagueWheelScreen"]);
  }finally{w.restore();}}
  ok("G1","Select League in a shared Showdown arms the 3D board idle as it opens, connected or not (START too), fetching its module first; the plain wheel only where 3D cannot run");
}

// ---- G2: a board built idle takes the ledger ----
async function g2(){
  const w=world();const step=w.install();
  try{
    const rolled=[];step.on((type,data)=>{if(type==="rolling")rolled.push(data.index);});
    step.idle();await step.ensure();assert.equal(step.stage(),0);
    // the first ledger this page sees already holds two balls (a reload or a late join while the idle board was building)
    step.sync({seed:"s|r",winner:"laliga",drops:2});await flush();
    assert.equal(step.stage(),2,"the balls in the ledger show at once");assert.deepEqual(rolled,[],"none of them rolls again");
    step.sync({seed:"s|r",winner:"laliga",drops:3});for(let i=0;i<60&&!step.caughtUp();i+=1)await flush(2);
    assert.equal(step.stage(),3);assert.deepEqual(rolled,[2],"a ball dropped after rolls once");
    // (Codex P2 on #1633) the first ledger arrives while the idle board is still building, and the screen syncs the same
    // ledger again as the board opens ("ready"): its balls still show at once
    step.arm(false);step.arm(true);rolled.length=0;
    const off=step.on(type=>{if(type==="ready")step.sync({seed:"s|r",winner:"bundesliga",drops:2});});
    const release=w.holdMount();step.idle();const building=step.ensure();await flush();
    assert.equal(w.mounts[w.mounts.length-1].opts.stage,0,"the idle board is already building");
    step.sync({seed:"s|r",winner:"bundesliga",drops:2});release();await building;
    for(let i=0;i<60&&!step.caughtUp();i+=1)await flush(2);off();
    assert.equal(step.stage(),2);assert.deepEqual(rolled,[],"a ledger synced again before the board caught up rolls nothing again");
    // Daniel waiting: the first ledger has no ball; balls dropped after both are connected roll
    step.arm(false);step.arm(true);rolled.length=0;step.idle();await step.ensure();
    step.sync({seed:"",winner:null,drops:0});await flush();
    step.sync({seed:"s|r",winner:"serie_a",drops:1});for(let i=0;i<60&&!step.caughtUp();i+=1)await flush(2);
    assert.equal(step.stage(),1);assert.deepEqual(rolled,[0],"Daniel's first ball rolls on the idle board");
    // the ledger is the presentation's: idle() never moves the board
    step.idle();await flush();assert.equal(step.stage(),1);
    // a new Showdown on this page (the reset in js/persistentNikDanielPair.js): the next waiting screen builds idle again
    globalThis.CareerModeShowdownClears["league-roulette"]();step.idle();const again=await step.ensure();
    assert.ok(again&&w.mounts.length===4&&w.mounts[3].opts.stage===0,"a new Showdown's waiting screen gets its idle board, never a hold that waits for a ledger");
  }finally{step.arm(false);w.restore();}
  ok("G2","a board built idle shows the balls the first ledger already holds at once (never rolled again), and rolls each later ball once");
}

// ---- G3: a lost WebGL context ----
async function g3(){
  {const w=world();const step=w.install();try{
    step.arm(true);step.sync({seed:"s|r",winner:"ligue_1",drops:2});await step.ensure();
    const first=w.mounts[0].scene;first.canvas.fire("webglcontextlost");assert.equal(w.timers.filter(t=>t.f).length,1,"a lost context waits for the browser first");
    first.canvas.fire("webglcontextrestored");w.fireTimers();await flush();
    assert.equal(w.mounts.length,1,"given back in time: three.js restores it in place, no rebuild");assert.equal(first.alive,true);
  }finally{step.arm(false);w.restore();}}
  {const w=world();const step=w.install();try{
    const events=[];step.on(type=>events.push(type));
    step.arm(true);step.sync({seed:"s|r",winner:"ligue_1",drops:2});await step.ensure();
    const first=w.mounts[0].scene;w.html.classList.log.length=0;w.wheel.classList.log.length=0;w.cover.length=0;
    first.canvas.fire("webglcontextlost");w.fireTimers();await flush();
    assert.equal(first.alive,false,"never given back: the dead board is let go");
    assert.equal(w.mounts.length,2,"and built again on a new canvas");assert.equal(w.mounts[1].opts.stage,2,"on the same ball");assert.equal(w.mounts[1].opts.winner,"ligue_1");
    assert.equal(step.stage(),2);assert.equal(step.failed(),false);
    assert.ok(!w.html.classList.log.some(([t,v])=>t==="lr3d-room"&&v===false),"the 3D room never goes off meanwhile");
    assert.ok(!w.wheel.classList.log.some(([t,v])=>t==="lr3d-on"&&v===false),"the plain wheel never shows meanwhile");
    assert.ok(events.includes("lost")&&events.includes("ready"),"the screen hears the loss and the new board");
    assert.deepEqual(w.cover,[],"a rebuild on a drawn screen never brings the loading screen back");
  }finally{step.arm(false);w.restore();}}
  {const w=world();const step=w.install();try{
    step.arm(true);step.sync({seed:"s|r",winner:"ligue_1",drops:1});await step.ensure();
    w.setMount(null);w.mounts[0].scene.canvas.fire("webglcontextlost");w.fireTimers();await flush();
    assert.equal(step.failed(),true,"a board that cannot be built again");assert.equal(w.html.classList.contains("lr3d-room"),false,"falls back to the plain wheel (its text steps), as where 3D never ran");
  }finally{step.arm(false);w.restore();}}
  const S=read("js/leagueRouletteStep.js");
  assert.ok(S.includes("const LOST_WAIT_MS=2500;"));
  ok("G3","a lost context given back in time stays in place; one never given back is rebuilt on the same ball with the 3D room kept on; a rebuild that cannot run falls back to the plain wheel");
}

// ---- G4: the startup loading screen waits for Select League ----
async function g4(){
  const S=read("js/ssjr.js");
  assert.ok(S.includes(".then(liveGameGate).catch(()=>null).then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});"),"Home is handed over only after the League gate");
  const src=pick(S,/  const leagueHeld=\(\)=>\{[\s\S]*?\n  \};\n  const leagueGate=[^\n]*\n/);
  const ctx={left:15000,active:"leagueWheelScreen",pendingAttr:true,ticks:0};
  ctx.startupCapLeft=()=>ctx.left;
  ctx.root={getActiveScreenName:()=>ctx.active,document:{getElementById:id=>id===ctx.active?{hasAttribute:a=>a==="data-v10-pending"&&ctx.pendingAttr}:null},setTimeout:(f)=>{ctx.ticks+=1;setImmediate(f);}};
  vm.createContext(ctx);vm.runInContext(src+";globalThis.gate=leagueGate;globalThis.heldNow=leagueHeld;",ctx);
  let done=false;const p=ctx.gate().then(()=>{done=true;});
  await flush(10);assert.equal(done,false,"held while Select League is not drawn");
  ctx.pendingAttr=false;await p;assert.equal(done,true,"let go once it is drawn");
  ctx.pendingAttr=true;ctx.left=0;assert.equal(ctx.heldNow(),false,"bounded by the startup cap");
  // Phoenix r100 FR8-04: every game screen a resume lands on, not only Select League; Home is never waited on here.
  ctx.left=5000;for(const id of ["transferChallenge","chamberMenScreen","seasonEntry"]){ctx.active=id;assert.equal(ctx.heldNow(),true,`${id}: held while it is not drawn`);}
  ctx.pendingAttr=false;assert.equal(ctx.heldNow(),false,"a drawn screen is let go");
  ctx.pendingAttr=true;ctx.active="mainMenu";assert.equal(ctx.heldNow(),false,"Home is not waited on here (the Reus Gate did)");
  ctx.active=null;assert.equal(ctx.heldNow(),false,"no screen: let go");
  ok("G4","a resume landing on Select League keeps the startup loading screen until the board and its room are drawn (15 s cap)");
}

// ---- G5: the in-app loading screen for a slow hold ----
function gateWorld(){
  const Vs=read("js/v10Screens.js");
  const src=pick(Vs,/  const gate=\{timer:null,raisedAt:0,lowering:null\};[\s\S]*?\n  function vsGateRelease\(\)\{/).replace(/  function vsGateRelease\(\)\{$/,"");
  const L={hidden:true,cls:new Set(["hidden"]),attrs:{},dataset:{},style:{transition:""},log:[]};
  L.classList={add:(...t)=>{t.forEach(x=>L.cls.add(x));L.log.push(["add",...t]);},remove:(...t)=>{t.forEach(x=>L.cls.delete(x));L.log.push(["remove",...t]);},contains:t=>L.cls.has(t)};
  L.getAttribute=k=>k in L.attrs?L.attrs[k]:null;L.setAttribute=(k,v)=>{L.attrs[k]=String(v);};L.removeAttribute=k=>{delete L.attrs[k];};
  Object.defineProperty(L,"offsetWidth",{get(){L.log.push(["reflow",L.style.transition]);return 1;}});
  const ctx={registry:new Map(),pending:new Map(),mounted:new Map(),deferred:new Map(),shown:new Set(),timers:[],GATE_GRACE_MS:250,L,
    vsIsShown:id=>ctx.shown.has(id),vsHost:id=>id==="loadingScreen"?L:id==="loadingText"?null:{dataset:{}},vsSetNavMode(){},vsSyncStyles(){},vsPendingTimer:()=>0,
    root:{setTimeout:(f,ms)=>{ctx.timers.push({f,ms});return ctx.timers.length;},clearTimeout:id=>{if(ctx.timers[id-1])ctx.timers[id-1].f=null;}},Date};
  vm.createContext(ctx);vm.runInContext(src+";globalThis.holdNow=vsHoldNow;globalThis.hold=vsGateHold;globalThis.gate=gate;globalThis.slowDeferred=typeof vsSlowDeferred===\"function\"?vsSlowDeferred:()=>false;",ctx);
  ctx.run=()=>{const list=ctx.timers.splice(0);for(const t of list)if(t.f)t.f();return list;};
  return ctx;
}
async function g5(){
  {const g=gateWorld();g.registry.set("leagueWheelScreen",{slowHold:true});g.shown.add("leagueWheelScreen");
    assert.equal(g.holdNow("leagueWheelScreen"),true);
    assert.equal(g.L.hidden,false,"up at once (no grace)");assert.ok(!g.L.cls.has("is-exiting"),"whole, not fading in");
    assert.ok(g.L.log.some(([k,t])=>k==="reflow"&&t==="none"),"shown with no transition");assert.equal(g.L.dataset.v10Gate,"1","the gate owns it, and lowers it once the screen is drawn");
    assert.equal(g.pending.has("leagueWheelScreen"),true,"the screen is held");}
  {const g=gateWorld();g.registry.set("leagueWheelScreen",{slowHold:true});g.shown.add("leagueWheelScreen");
    g.L.hidden=false;g.L.cls.delete("hidden");g.L.cls.add("is-exiting");// the startup splash on its way out
    g.holdNow("leagueWheelScreen");assert.equal(g.L.dataset.v10Gate,undefined,"another owner's loading screen is left alone");
    assert.equal(g.timers.length,1);assert.equal(g.timers[0].ms,50,"and watched");
    g.L.hidden=true;g.L.cls.add("hidden");g.run();
    assert.equal(g.L.hidden,false,"once it has gone, the gate takes over at once");assert.equal(g.L.dataset.v10Gate,"1");assert.ok(!g.L.cls.has("is-exiting"));}
  {const g=gateWorld();g.registry.set("leagueWheelScreen",{slowHold:true});g.shown.add("leagueWheelScreen");g.mounted.set("leagueWheelScreen",{});
    assert.equal(g.holdNow("leagueWheelScreen"),false,"a drawn screen is never covered again");assert.equal(g.L.hidden,true);}
  {const g=gateWorld();g.registry.set("transferChallenge",{});g.shown.add("transferChallenge");g.pending.set("transferChallenge",{});
    g.hold();assert.equal(g.L.hidden,true,"other screens keep the grace");assert.equal(g.timers[0].ms,250);
    g.L.hidden=false;g.L.cls.delete("hidden");g.run();assert.equal(g.timers.length,0,"and leave another owner's loading screen alone, as before");}
  // (Verify on #1633) another owner leaving (the startup splash at its cap) hands over with no frame between: its fade is called
  // off, and the moment it is hidden the gate is up whole, in the observer's microtask
  {const g=gateWorld();const obs=[];g.root.MutationObserver=function(cb){this.observe=(target,opts)=>obs.push({cb,target,opts});};
    g.registry.set("leagueWheelScreen",{slowHold:true});g.shown.add("leagueWheelScreen");
    g.L.hidden=false;g.L.cls.delete("hidden");// the splash, still up
    g.holdNow("leagueWheelScreen");assert.equal(obs.length,1,"the loading screen is watched");assert.equal(JSON.stringify(obs[0].opts.attributeFilter),JSON.stringify(["class","hidden"]));
    g.L.cls.add("is-exiting");obs[0].cb();assert.ok(!g.L.cls.has("is-exiting"),"the splash's fade is called off: the held screen stays covered");
    assert.equal(g.L.dataset.v10Gate,undefined,"still the splash's");
    g.L.hidden=true;g.L.cls.add("hidden");obs[0].cb();
    assert.equal(g.L.hidden,false,"hidden: the gate is up again before the next frame");assert.equal(g.L.dataset.v10Gate,"1");assert.ok(!g.L.cls.has("is-exiting"),"whole");
    assert.ok(g.timers.every(t=>t.f===null),"the 50 ms look is called off");
    const was=g.L.log.length;obs[0].cb();assert.equal(g.L.log.length,was,"its own loading screen is left alone");}
  // a slow screen raised through the grace (its frame did not hold yet) comes up whole too, never faded in
  {const g=gateWorld();g.registry.set("leagueWheelScreen",{slowHold:true});g.shown.add("leagueWheelScreen");g.pending.set("leagueWheelScreen",{});
    g.hold();assert.equal(g.timers[0].ms,250);g.run();
    assert.equal(g.L.hidden,false);assert.ok(!g.L.cls.has("is-exiting"),"whole");assert.ok(g.L.log.some(([k,t])=>k==="reflow"&&t==="none"),"no fade-in");}
  {const g=gateWorld();g.registry.set("transferChallenge",{});g.shown.add("transferChallenge");g.pending.set("transferChallenge",{});
    g.hold();g.run();assert.ok(g.L.log.some(([k,...t])=>k==="add"&&t.includes("is-exiting")),"other screens still fade in after the grace");}
  const Vs=read("js/v10Screens.js");
  assert.ok(Vs.includes("vsGateHold(def.slowHold);vsSyncStyles();}\n        else if(def.slowHold)vsGateHold(true);"),"a HOLD from a slow screen raises it at once");
  assert.ok(Vs.includes("vsGateHold(registry.get(id)?.slowHold===true||vsSlowDeferred(id));"),"a slow screen (whatever its frame will say: Nik's JOIN opens Select League before anything holds it), or Select League before its file has registered, is covered from its first frame (expect), others keep the grace");
  assert.ok(Vs.includes("holdNow:vsHoldNow,"));
  ok("G5","a slow hold brings the loading screen up at once and whole, takes it over from the startup splash once that has gone, never covers a drawn screen; other screens unchanged");
}

// ---- G6: the board asks for the cover before it builds ----
async function g6(){
  const w=world();const step=w.install();
  try{
    w.screen.classList.remove("hidden");
    step.arm(true);step.sync({seed:"",winner:null,drops:0});const p=step.ensure();
    assert.deepEqual(w.cover,["leagueWheelScreen"],"the cover is asked for before the board starts building");
    assert.equal(w.mounts.length,0);await p;assert.equal(w.mounts.length,1);
    step.ensure();step.ensure();assert.deepEqual(w.cover,["leagueWheelScreen"],"once: a drawn board asks nothing more");
  }finally{step.arm(false);w.restore();}
  ok("G6","the board brings the loading screen up before it starts building (its compile can hold the page), and only then");
}

// ---- G10 (#1669 L10, 2026-11-29): a board already being built when Select League shows still brings the cover ----
// The L10 audit caught Nik's phone, just as the pair connected, showing Select League with the loading screen gone, the board
// on its way (lr3d-on, no canvas yet) and #background empty (Select League's look is not drawn while it holds for the board),
// then the loading screen coming back over the drawn board. The board had been started while the screen was hidden (no cover:
// there was nothing to cover), and the ensure() made once it showed found that mount in flight and returned without asking for
// the cover. Now it asks, and so does the screen watcher on the screen's first frame; a rebuild after a lost context does not.
async function g10(){
  const observers=[];
  {const w=world();globalThis.MutationObserver=class{constructor(cb){observers.push(cb);}observe(){}disconnect(){}};const step=w.install();try{
    w.screen.classList.add("hidden");const open=w.holdMount();
    step.arm(true);step.sync({seed:"",winner:null,drops:0});const p=step.ensure();await flush();
    assert.deepEqual(w.cover,[],"a hidden screen has nothing to cover");assert.equal(w.mounts.length,1,"the board is on its way");
    w.screen.classList.remove("hidden");
    for(const cb of observers)cb([]);
    assert.deepEqual(w.cover,["leagueWheelScreen"],"the screen watcher covers the screen on its first frame while its board is still being built");
    w.cover.length=0;step.ensure();
    assert.deepEqual(w.cover,["leagueWheelScreen"],"and an ensure() that finds the board on its way asks for the cover too");
    open();await p;await flush();
    w.cover.length=0;step.ensure();for(const cb of observers)cb([]);
    assert.deepEqual(w.cover,[],"a drawn board asks nothing more");
  }finally{step.arm(false);w.restore();delete globalThis.MutationObserver;}}
  {const w=world();const step=w.install();try{
    step.arm(true);step.sync({seed:"s|r",winner:"ligue_1",drops:2});await step.ensure();
    const first=w.mounts[0].scene;w.cover.length=0;const open=w.holdMount();
    first.canvas.fire("webglcontextlost");w.fireTimers();await flush();
    assert.equal(w.mounts.length,2,"a context lost for good: the board is being built again");
    step.ensure();step.sync({seed:"s|r",winner:"ligue_1",drops:2});step.ensure();
    assert.deepEqual(w.cover,[],"a rebuild on its way keeps its room on: no cover (unchanged)");
    open();await flush();assert.equal(step.stage(),2);assert.deepEqual(w.cover,[]);
  }finally{step.arm(false);w.restore();}}
  ok("G10","a board already being built when Select League shows (started while it was hidden) brings the cover, from the screen's first frame and from every ensure(); a rebuild after a lost context still does not");
}

// ---- G7: no Firestore, no device storage, the ledger untouched ----
function g7(){
  const strip=s=>s.replace(/\/\/.*$/gm,"");
  for(const [file,start,end] of [["js/v10Setup.js","let leagueStepLoad=null","function v26Install(){"],["js/ssjr.js","const leagueHeld=","root.careerModeHomeHold=1;"],["js/v10Screens.js","const slowNow=new Set();","function vsGateHold(now=false){"]]){
    const s=read(file),a=s.indexOf(start),b=s.indexOf(end,a);assert.ok(a>0&&b>a,file);
    assert.doesNotMatch(strip(s.slice(a,b)),/firestore|firebase|getDoc|setDoc|updateDoc|onSnapshot|runTransaction|localStorage|sessionStorage|indexedDB|fetch\(/i,`${file}: no read, write or storage`);
  }
  const S=strip(read("js/leagueRouletteStep.js"));
  assert.doesNotMatch(S,/firestore|firebase|getDoc|setDoc|updateDoc|onSnapshot|runTransaction|localStorage|sessionStorage|indexedDB/i,"the board's step: no read, write or storage");
  const P=read("js/productionSharedShowdownPresentation.js");
  assert.ok(P.includes("try{const step=await ssjpEnsureRouletteStep();if(step)step.arm(true);}catch(_error){}ssjpForceScreen(\"leagueWheelScreen\");"),"the presentation still arms and owns the ledger (unchanged)");
  assert.ok(P.includes("else step.sync({seed:ssjpRouletteSeed(setup),winner:setup.leagueId,drops:ssjpDrops(),instant:!ssjpRouletteLedger()});"),"the board's ledger is the shared Setup's (unchanged)");
  const E=read("js/productionSharedJourneyEntry.js");assert.ok(E.includes("isPending:pending,isStarting:()=>busy});"),"the entry tells START under way (its own busy flag, no read)");
  ok("G7","no Firestore read, write or listener and no device storage in any changed path; the ledger and the result stay the shared Setup's");
}

// ---- G8: real time ----
function g8(){
  const S=read("js/leagueRouletteScene3d.js");
  const tick=pick(S,/    const MAX_STEP_S=[\d.]+;\n    const tick=now=>\{[\s\S]*?\n    \};/);
  assert.match(tick,/const MAX_STEP_S=\.25;/,"a frame plays up to a quarter second");
  assert.ok(tick.includes("const dt=Math.min(MAX_STEP_S,Math.max(0,(now-last)/1000));last=now;"),"the drop's clock is the real one, capped");
  assert.doesNotMatch(tick,/Math\.min\(\.05/,"no 50 ms cap: under 20 fps the ball no longer plays in slow motion");
  assert.equal((tick.match(/requestAnimationFrame/g)||[]).length,1,"one loop: the tick schedules only itself");
  assert.ok(S.includes("renderer.dispose();try{renderer.forceContextLoss();}catch(_error){}"),"a freed board gives its WebGL context back");
  // The beat is a pure function of its time: beatPos(b,t) and the after-landing beats read only t and dt (no per-frame state
  // that a longer frame could skip), so a bigger step only moves the ball further along its one path.
  const pos=pick(S,/    function beatPos\(b,t\)\{[\s\S]*?\n    \}\n/);assert.doesNotMatch(pos.replace(/for\(let i=0;i<n;i\+\+\)/g,""),/\+=|-=|\+\+|--|\b(?:b|ball|stage|beat)\.?\w*\s*=[^=]/,"beatPos keeps no state (only its own loop counter)");
  const step=read("js/leagueRouletteStep.js");
  assert.ok(step.includes("const was=scene;scene=null;mountPromise=null;playing=null;planKey=\"\";")&&step.includes("if(was){try{was.dispose();}catch(_error){}}"),"the step frees the old board before it builds another");
  ok("G8","the board keeps real time (up to 0.25 s a frame, the ball on its one path), one render loop and one context per board");
}

// ---- G9: Select League opened before Team V's file has registered (L10 on #1644, 2 cores) ----
// A reload into Daniel's waiting screen, or Nik joining on a slow phone, opens Select League while js/v10Setup.js is still
// deferred (js/ssjr.js loads it after Home). It was held only after the grace, and not at all under the startup splash, so the
// splash left over a bare pending screen (no room picture, the plain wheel) and the cover rose again once the board showed.
async function g9(){
  {const g=gateWorld();g.deferred.set("leagueWheelScreen",()=>{});g.shown.add("leagueWheelScreen");g.pending.set("leagueWheelScreen",{});
    g.L.hidden=false;g.L.cls.delete("hidden");// the startup splash, still up
    assert.equal(g.slowDeferred("leagueWheelScreen"),true,"Select League before its file has registered is a slow hold");
    g.hold(g.slowDeferred("leagueWheelScreen"));
    assert.equal(g.L.dataset.v10Gate,undefined,"the splash is left alone");assert.equal(g.timers.length,1);assert.equal(g.timers[0].ms,50,"and watched");
    g.L.hidden=true;g.L.cls.add("hidden");g.run();// the splash has gone (its 15 s cap, a resume handing over)
    assert.equal(g.L.hidden,false,"the gate takes over at once: the screen is never bare");assert.equal(g.L.dataset.v10Gate,"1");assert.ok(!g.L.cls.has("is-exiting"),"whole");}
  {const g=gateWorld();g.deferred.set("leagueWheelScreen",()=>{});g.shown.add("leagueWheelScreen");g.pending.set("leagueWheelScreen",{});
    g.hold(g.slowDeferred("leagueWheelScreen"));// Nik joining from Home: no splash
    assert.equal(g.L.hidden,false,"up at once (no grace with the plain wheel and no room under it)");assert.ok(!g.L.cls.has("is-exiting"),"whole, not fading in");}
  {const g=gateWorld();g.deferred.set("dashboard",()=>{});g.shown.add("dashboard");g.pending.set("dashboard",{});
    assert.equal(g.slowDeferred("dashboard"),false,"other deferred screens keep the grace");}
  {const g=gateWorld();g.registry.set("leagueWheelScreen",{slowHold:true});g.deferred.set("leagueWheelScreen",()=>{});
    assert.equal(g.slowDeferred("leagueWheelScreen"),false,"once registered, its own frame decides (HOLD while the board builds)");}
  const Vs=read("js/v10Screens.js");
  assert.ok(/const SLOW_DEFERRED=Object\.freeze\(\["leagueWheelScreen"\]\);/.test(Vs));
  assert.ok(Vs.includes("registry.get(id)?.slowHold===true||slowNow.has(id)||vsSlowDeferred(id))&&vsIsShown(id)"),"the gate keeps it slow while it waits under another owner's loading screen");
  ok("G9","Select League opened before its Team V file has registered is covered from its first frame and stays covered when the startup splash leaves");
}

(async()=>{await g1();await g2();await g3();await g4();await g5();await g6();g7();g8();await g9();await g10();console.log(`PASS r100 League Roulette 3D-always contracts (${n} checks)`);})().catch(error=>{console.error(error);process.exit(1);});

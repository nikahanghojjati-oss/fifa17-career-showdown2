"use strict";
// r100 B2 (Reus Gate; chase on e192e9e6, 4 lanes, seeds 1078-1081 at 300 ms): on a device with no Champion note (its storage
// was lost, or a new device) right after a close, js/productionSharedJourneyEntry.js (W2 F3, championOnFreshDevice) opens the
// Showdown Champion after its own checks (the server clock, one Terminal Close read). Nothing held the loading screen for that
// run, so on seed 1078 the cover dropped onto Home at 3052 ms and the Champion took Home over at 3220 ms. Nik's Reus Gate: the
// loading screen stays until the next screen is ready, and nothing flashes. Now js/ssjr.js waits on the entry's
// championFreshPending() (only while that run is deciding on Home), bounded by the same 15 s startup cap.
// Checks, on the real js/productionSharedJourneyEntry.js and the real js/ssjr.js gate in node:vm:
//   C1 a fresh device right after a close: the cover drops straight onto the Champion; Home is never visible
//   C2 the Terminal Close read hangs: the startup cap still releases the cover by 15 s (Home, as today)
//   C3 a normal boot never waits: a Champion note stored, a live Showdown, no pair yet, the due-note path, no entry
//   C4 a run that settles on Home (an old close, a failed read): the cover drops on Home once it settles; no read added
//   C5 the gate sits in the startup chain after the live-game gate, before Home is handed over; no read, write or tap
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const ENTRY=read("js/productionSharedJourneyEntry.js"),SSJR=read("js/ssjr.js");
const R="pair_"+"d".repeat(64),SAVE="save_"+"1".repeat(24);
const NOW=1_800_000_000_000;
let passed=0;const ok=(id,label)=>{passed++;console.log(`ok   ${id} ${label}`);};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function settle(){for(let i=0;i<14;i++)await tick();}

// js/ssjr.js's own startup-cap clock and Champion gate, run against the page below. On a tip without the gate, the cover
// goes at once (no gate), which is what happened.
const capSrc=/  const STARTUP_CAP_MS=[^\n]*\n/.exec(SSJR)?.[0];assert.ok(capSrc,"js/ssjr.js startup cap");
const gateSrc=/  const championHeld=\(\)=>[^\n]*\n  const championGate=[^\n]*\n/.exec(SSJR)?.[0]||null;

// One page on Home, signed in. tc: Terminal Close's answer ("CLOSED", "OLD", "FAIL", "HANG"), given after tcDelayMs.
function page({tc="CLOSED",tcDelayMs=120,storage:seed={},pairNow=null,entry=true}={}){
  const calls={nav:[],refresh:0,reads:0,writes:0};const storage=new Map(Object.entries(seed));
  const listeners={doc:new Map(),win:new Map()};const on=(map,type,fn)=>{if(!map.has(type))map.set(type,[]);map.get(type).push(fn);};
  const pairListeners=new Set();let pairState=pairNow||{initialized:false,status:"unpaired",busy:true,rivalryId:null,connectionState:null,closedRivalryId:null,closedProviderSaveId:null};
  let tcState=null,active="mainMenu",perfNow=2500;const shown=[];
  const ctx={console,setTimeout,clearTimeout,Promise,Set,Map,JSON,Object,Error,Number,String,Boolean,Date:{now:()=>NOW},
    performance:{now:()=>perfNow},
    document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({}),documentElement:{},addEventListener:(t,f)=>on(listeners.doc,t,f)},
    MutationObserver:class{observe(){}},addEventListener:(t,f)=>on(listeners.win,t,f),
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    readStorageValue:key=>storage.has(key)?storage.get(key):null,removeStorageValue:key=>{calls.writes++;storage.delete(key);},writeStorageValue:(k,v)=>{storage.set(k,v);return true;},
    getActiveScreenName:()=>active,
    ensureSaveLibraryRuntimeAuthority:async()=>true,ensureGameplayModules:async()=>true,
    CareerModeSaveLibraryRuntime:{isReady:()=>true,getLibrarySnapshot:()=>({activeSaveId:SAVE,saves:[]})},
    loadSavedShowdown:()=>({sharedJourney:{mode:"shared",rivalryId:R}}),
    CareerModeSparkConnectedRivalry:{initialize:async()=>true,getState:()=>({attached:true,rivalryId:R})},
    CareerModeProductionSharedSeasonResults:{},
    CareerModeSparkRemoteJoining:{closePanel:()=>true,clockNow:()=>NOW,serverNow:async()=>NOW,serverClockKnown:()=>true},
    CareerModeProductionFirebaseRuntime:{ensureAccountServices:async()=>({ok:true,auth:{currentUser:{uid:"acc_1"}}})},
    CareerModeConnectPlayersScreenV10:{close:()=>true},
    CareerModePersistentNikDanielPair:{subscribe:fn=>{pairListeners.add(fn);return()=>pairListeners.delete(fn);},getState:()=>pairState,adoptClosedShowdownShell:async()=>false},
    CareerModeProductionSharedTerminalClose:{install(){},getState:()=>tcState,refresh:async()=>{calls.refresh++;calls.reads++;
      if(tc==="HANG")return new Promise(()=>{});
      await wait(tcDelayMs);if(tc==="FAIL")throw new Error("offline");
      tcState={phase:"CLOSED",terminal:true,rivalryId:R,closedAtMs:NOW-(tc==="OLD"?11*60_000:60_000)};return tcState;}},
    navigateTo:async id=>{await wait(15);calls.nav.push(id);active=id;shown.push({id,at:Date.now()});for(const f of listeners.doc.get("career-mode-screen-shown")||[])f();return true;},
    reportApplicationError:()=>{}};
  ctx.globalThis=ctx;ctx.root=ctx;vm.createContext(ctx);
  vm.runInContext("var currentShowdown=null;",ctx);
  if(entry){vm.runInContext(ENTRY,ctx,{filename:"productionSharedJourneyEntry.js"});ctx.CareerModeProductionSharedJourneyEntry.install();}
  vm.runInContext(`${capSrc}${gateSrc||"  const championGate=async()=>{};\n"}globalThis.__gate=championGate;`,ctx,{filename:"ssjr-gate.js"});
  // The cover: it drops when the gate lets go (the earlier gates have passed). Every screen change after that is visible.
  const cover={up:true,droppedOn:null,visibleAfter:[]};
  on(listeners.doc,"career-mode-screen-shown",()=>{if(!cover.up)cover.visibleAfter.push(active);});
  const drop=()=>ctx.__gate().then(()=>{cover.up=false;cover.droppedOn=active;});
  return {calls,cover,drop,storage,entry:ctx.CareerModeProductionSharedJourneyEntry,
    pair(next){pairState={initialized:true,busy:false,...next};for(const f of [...pairListeners])f(pairState);},
    perf(ms){perfNow=ms;},screen:()=>active};
}
const closedPair={status:"unpaired",rivalryId:null,connectionState:null,closedRivalryId:R,closedProviderSaveId:SAVE};
// A drop that never settles (a missing .finally in the entry) fails in 3 s instead of hanging the run (Verify #1656).
const dropWithin=(p,label,ms=3000)=>Promise.race([p.drop(),wait(ms).then(()=>{throw new Error(`${label}: the cover never dropped within ${ms} ms`);})]);

(async()=>{
  // C1
  {const p=page({tcDelayMs:300});p.pair(closedPair);await tick();const dropped=p.drop();
    await Promise.race([dropped,wait(3000)]);
    assert.equal(p.cover.droppedOn,"seasonEntry","the cover drops straight onto the Showdown Champion (it dropped onto Home before)");
    await wait(400);assert.deepEqual(p.cover.visibleAfter,[],"Home is never visible under a Champion that lands later");
    assert.deepEqual(p.calls.nav,["seasonEntry"]);assert.equal(p.calls.refresh,1,"one Terminal Close read, as before");
    assert.equal(p.entry.championFreshPending(),false,"no longer pending once the Champion is up");}
  ok("C1","a fresh device right after a close: the cover drops straight onto the Champion, Home never visible");

  // C2
  {const p=page({tc:"HANG"});p.pair(closedPair);await tick();
    assert.equal(p.entry.championFreshPending(),true,"the read is in flight on Home: pending");
    let done=false;const dropped=p.drop().then(()=>{done=true;});
    await wait(300);assert.equal(done,false,"inside the cap the cover stays");
    p.perf(15_001);await Promise.race([dropped,wait(1000)]);assert.equal(done,true,"the 15 s startup cap releases the cover");
    assert.equal(p.cover.droppedOn,"mainMenu","Home, as today when the read never answers");}
  ok("C2","a hung Terminal Close read: the startup cap still releases the cover by 15 s");

  // C3
  {const cases=[["a Champion note stored",{storage:{"cms.championShown.v1":R}},closedPair],
      ["a live Showdown",{},{status:"paired",rivalryId:R,connectionState:"active",closedRivalryId:null}],
      ["the due-note path (its own live-game hold)",{storage:{"cms.championPending.v1":R}},closedPair],
      ["no pair yet",{},null],["no entry loaded",{entry:false},null]];
    for(const [label,opts,pair] of cases){const p=page(opts);if(pair)p.pair(pair);await tick();
      const t=Date.now();await dropWithin(p,label);assert.ok(Date.now()-t<40,`${label}: no wait (${Date.now()-t} ms)`);
      if(p.entry)assert.equal(p.entry.championFreshPending(),false,`${label}: never pending`);}
    {const p=page({storage:{"cms.championShown.v1":R}});p.pair(closedPair);await settle();assert.equal(p.calls.refresh,0,"a stored note reads nothing");}}
  ok("C3","a normal boot never waits: a stored note, a live Showdown, no pair yet, the due-note path, no entry");

  // C4
  for(const tc of ["OLD","FAIL"]){const p=page({tc});p.pair(closedPair);await tick();assert.equal(p.entry.championFreshPending(),true);
    await dropWithin(p,tc);assert.equal(p.cover.droppedOn,"mainMenu",`${tc}: Home once the run settles there`);assert.deepEqual(p.calls.nav,[]);assert.equal(p.calls.refresh,1,`${tc}: no read added`);
    assert.equal(p.entry.championFreshPending(),false);}
  ok("C4","a run that settles on Home: the cover drops on Home once it settles; no read added");

  // C5
  assert.ok(gateSrc,"js/ssjr.js has the Champion gate");
  assert.ok(SSJR.includes(".then(liveGameGate).catch(()=>null).then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});"),"after the live-game gate, before Home is handed over");
  assert.match(gateSrc,/startupCapLeft\(\)<=0/,"bounded by the startup cap");
  const fn=/function championFreshPending\(\)\{[^\n]*\}/.exec(ENTRY)?.[0]||"";assert.ok(fn,"the entry exposes championFreshPending");
  for(const src of [gateSrc,fn])assert.doesNotMatch(src,/refresh\(|getDoc|runTransaction|onSnapshot|writeStorageValue|setItem|navigateTo|click|confirm\(/,"no read, write, screen or tap");
  ok("C5","the gate sits after the live-game gate, bounded by the cap; no read, write, screen or tap");
  console.log(`PASS r100 fresh-device Champion cover (${passed} checks)`);
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

"use strict";
// r100 H2 (F8 epilogue, 500 ms): CONTINUE CAREER looked dead. One tap runs the whole entry (the pair's continue, then the
// Showdown's own entry, up to ~16 s on a slow line); a repeat tap was already ignored, but the tile showed nothing, so five
// taps read as a dead button. The tile now answers like Home's START (Codex #904): "Checking…" and aria-busy from the tap
// itself, while the pair is continuing too, and its own words come back the moment the continue settles, on every exit.
// Only the words change. No read, no timer, never disabled or greyed. js/onlinePlayerIdentity.js runs in a sandbox with a
// minimal DOM and stubbed account, device and pair modules. CB5 runs CB1 on the source with the clear removed: it must fail.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const identitySource=read("js/onlinePlayerIdentity.js");
const RIVALRY=`pair_3${"ab".repeat(31)}c`;
const CLEAR="canonicalContinuePromise=null;applyHomeContinueChecking();";
let passed=0;
async function check(name,fn){await fn();passed+=1;console.log(`ok ${passed} ${name}`);}
async function settle(){for(let i=0;i<60;i+=1)await new Promise(resolve=>setImmediate(resolve));}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}

class El{
  constructor(id="",cls=""){this.id=id;this.cls=cls;this.parent=null;this.children=[];this.attrs={};this.dataset={};this.style={};this.textContent="";this.disabled=false;this.hidden=false;
    this.classList={contains:()=>false,add(){},remove(){},toggle(){}};}
  append(...nodes){for(const node of nodes){if(node&&typeof node==="object"){node.parent=this;this.children.push(node);}}}
  appendChild(node){this.append(node);return node;}
  insertBefore(node){this.append(node);return node;}
  before(){} remove(){} replaceChildren(){this.children=[];} addEventListener(){} focus(){} scrollIntoView(){}
  setAttribute(key,value){this.attrs[key]=String(value);}
  getAttribute(key){return Object.prototype.hasOwnProperty.call(this.attrs,key)?this.attrs[key]:null;}
  hasAttribute(key){return Object.prototype.hasOwnProperty.call(this.attrs,key);}
  removeAttribute(key){delete this.attrs[key];}
  closest(selector){const ids=selector.split(",").map(part=>part.trim());for(let node=this;node;node=node.parent)if(node.id&&ids.includes(`#${node.id}`))return node;return null;}
  querySelector(selector){const cls=selector.startsWith(".")?selector.slice(1):null;const walk=node=>{for(const child of node.children){if(cls&&child.cls===cls)return child;const found=walk(child);if(found)return found;}return null;};return cls?walk(this):null;}
  querySelectorAll(){return[];}
}

const SEASON_META="Daniel vs Nik · Season 5 of 10";
function harness({source=identitySource,manager="nik",account="uid_nik"}={}){
  const byId=new Map(),clicks=[],shown=[],calls={continue:0,which:0,refresh:0,reports:[]};
  const tile=new El("continueCareer");
  for(const cls of ["menuTileCode","menuTileLabel","menuTileMeta"])tile.append(new El("",cls));
  tile.querySelector(".menuTileMeta").textContent=SEASON_META;
  byId.set("continueCareer",tile);
  const document={visibilityState:"visible",head:new El("head"),body:new El("body"),documentElement:new El("html"),
    getElementById:id=>byId.get(id)||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:tag=>new El("",tag),
    addEventListener:(type,fn)=>{if(type==="click")clicks.push(fn);if(type==="career-mode-screen-shown")shown.push(fn);}};
  const indexedDB={open:()=>{const request={};setImmediate(()=>{request.result={objectStoreNames:{contains:()=>true},close(){},transaction:()=>({objectStore:()=>({get:()=>{const get={};setImmediate(()=>{get.result={accountId:account,managerId:manager};get.onsuccess?.();});return get;}})})};request.onsuccess?.();});return request;}};
  const ctl={continue:null,which:null,init:null},listeners=[];
  let pairState={status:"paired",initialized:true,busy:false,rivalryId:RIVALRY,connectionState:"active",managerRole:manager==="nik"?"playerTwo":"playerOne"};
  const pair={
    getState:()=>pairState,
    initialize:async()=>{if(ctl.init)return ctl.init();return pairState;},
    subscribe:fn=>{listeners.push(fn);return()=>{};},
    getJoinNoteState:()=>null,readPartnerRecord:async()=>null,ensurePartnerRecord:async()=>null,
    continuePair:()=>{calls.continue+=1;ctl.continue=deferred();return ctl.continue.promise;}
  };
  const sandbox={console,Promise,Date,setTimeout,clearTimeout,setImmediate,document,Element:El,indexedDB,navigator:{onLine:true},
    MutationObserver:class{observe(){}disconnect(){}},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init&&init.detail;}},
    addEventListener(){},dispatchEvent:()=>true,getActiveScreenName:()=>"mainMenu",
    loadRuntimeScript:async()=>true,
    // Home's own redraw (js/menuExperience.js refreshMainMenuExperience): the save's words for the tile
    refreshMainMenuExperience:()=>{calls.refresh+=1;tile.querySelector(".menuTileLabel").textContent="CONTINUE CAREER";tile.querySelector(".menuTileMeta").textContent=SEASON_META;},
    reportApplicationError:(label,error)=>calls.reports.push(`${label}: ${error&&error.message}`),
    CareerModeProductionFirebaseRuntime:{},
    CareerModeSparkConnectedAccount:{initialize:async()=>({}),getState:()=>({connected:true,accountId:account})},
    CareerModeSparkPrivatePairing:{initialize:async()=>({}),getState:()=>({registered:true,deviceId:"device_one"})},
    CareerModeWhichShowdownIsLive:{read:()=>{calls.which+=1;ctl.which=deferred();return ctl.which.promise;}},
    CareerModePersistentNikDanielPair:pair};
  vm.createContext(sandbox);
  vm.runInContext(source,sandbox,{filename:"js/onlinePlayerIdentity.js"});
  const api=sandbox.CareerModeOnlinePlayerIdentity;
  const meta=()=>tile.querySelector(".menuTileMeta").textContent;
  const label=()=>tile.querySelector(".menuTileLabel").textContent;
  const busy=()=>tile.getAttribute("aria-busy")==="true";
  function tap(){const event={target:tile.querySelector(".menuTileLabel"),defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){}};for(const fn of clicks)fn(event);return event;}
  const setPair=next=>{pairState={...pairState,...next};for(const fn of listeners)fn(pairState);};
  const showHome=()=>{sandbox.refreshMainMenuExperience();for(const fn of shown)fn({detail:{screen:"mainMenu"}});};
  return {api,tile,meta,label,busy,tap,ctl,calls,sandbox,setPair,showHome};
}
async function ready(h){const state=await h.api.initialize();assert.equal(state.status,"ready","the player is signed in and chosen");await settle();}
function assertDrawnBack(h,why){
  assert.equal(h.busy(),false,`${why}: the tile is no longer busy`);
  assert.equal(h.tile.dataset.homeContinueChecking,undefined,`${why}: no busy marker is left behind`);
  assert.equal(h.tile.dataset.homeContinueLabel,undefined);assert.equal(h.tile.dataset.homeContinueMeta,undefined);
  assert.equal(h.label(),"CONTINUE CAREER",`${why}: the label is drawn back`);
  assert.equal(h.meta(),SEASON_META,`${why}: the season line is drawn back`);
  assert.equal(h.tile.disabled,false,`${why}: never disabled (no greying)`);
}

async function scenarioTapToLanding(source){
  const h=harness({source});await ready(h);
  assert.equal(h.busy(),false,"nothing is busy before the tap");assert.equal(h.label(),"CONTINUE CAREER");
  const event=h.tap();
  assert.equal(event.defaultPrevented,true,"the tap is the Showdown's own continue");
  assert.equal(h.busy(),true,"aria-busy from the tap itself");
  assert.equal(h.label(),"CHECKING…","the visible label says CHECKING… at once (START's word)");
  assert.equal(h.meta(),"Checking…","and the line under it says Checking…");
  await settle();
  assert.equal(h.calls.continue,1,"the pair's continue (the whole entry) is under way");
  for(let i=0;i<4;i+=1)h.tap();await settle();
  assert.equal(h.calls.continue,1,"four more taps start nothing new");
  assert.equal(h.busy(),true,"still busy while the entry runs");assert.equal(h.label(),"CHECKING…");
  h.ctl.continue.resolve({status:"paired",busy:false,connectionState:"active",rivalryId:RIVALRY});await settle();
  assertDrawnBack(h,"landed");
  return h;
}

(async()=>{
await check("CB1 one tap: CHECKING… and aria-busy at once, repeat taps start nothing, its own words back when the entry lands",async()=>{
  await scenarioTapToLanding(identitySource);
});

await check("CB2 every exit clears it: a thrown continue, a failed continue state, a failed pair read, sign-out mid-entry",async()=>{
  {const h=harness();await ready(h);h.tap();await settle();
   h.ctl.continue.reject(new Error("The career could not be opened."));await settle();
   assert.ok(h.calls.reports.some(line=>/Could not continue the career/.test(line)),"a thrown continue is reported as before");
   assertDrawnBack(h,"thrown");}
  {const h=harness();await ready(h);h.tap();await settle();
   h.ctl.continue.resolve({status:"error",busy:false,message:"The career could not be opened."});await settle();
   assertDrawnBack(h,"continue failed (GET READY / TRY CONTINUE AGAIN follows)");}
  {const h=harness();await ready(h);h.ctl.init=()=>Promise.reject(new Error("offline"));
   h.tap();assert.equal(h.busy(),true,"busy from the tap");await settle();
   // the pair read failed twice, so the continue follows START's decision; that read fails too
   if(h.ctl.which)h.ctl.which.reject(new Error("The pair could not be read."));await settle();
   assertDrawnBack(h,"pair read failed");}
  {const h=harness();await ready(h);h.tap();await settle();
   h.sandbox.CareerModeSparkConnectedAccount.getState=()=>({connected:false,accountId:null});
   h.api.render?.();h.showHome();await settle();
   assert.equal(h.busy(),true,"a redraw while the entry still runs keeps it busy");
   h.ctl.continue.resolve({status:"error",busy:false});await settle();
   assertDrawnBack(h,"signed out mid-entry");}
});

await check("CB3 the pair continuing by itself (JOIN, a reload's resume) shows the same busy tile, cleared when it settles",async()=>{
  const h=harness();await ready(h);
  h.setPair({status:"continuing",busy:true});
  assert.equal(h.busy(),true,"the pair continuing makes the tile busy");assert.equal(h.label(),"CHECKING…");
  const event=h.tap();await settle();
  assert.equal(event.defaultPrevented,true,"the tap is still the Showdown's own (no other handler)");
  assert.equal(h.calls.continue,0,"a tap on the busy tile starts no continue of its own (and no pair read)");
  h.setPair({status:"paired",busy:false});
  assertDrawnBack(h,"pair settled");
});

await check("CB4 Home's own redraws (Home shown, the pair sync) keep a busy tile busy; the words come back only when it settles",async()=>{
  const h=harness();await ready(h);h.tap();await settle();
  const refreshes=h.calls.refresh;
  h.showHome();
  assert.equal(h.busy(),true);assert.equal(h.label(),"CHECKING…","Home shown again: still CHECKING…");assert.equal(h.meta(),"Checking…");
  h.setPair({status:"paired",busy:false});
  assert.equal(h.busy(),true,"a pair redraw during the tap's continue keeps it busy");assert.equal(h.label(),"CHECKING…");
  h.ctl.continue.resolve({status:"paired",busy:false,connectionState:"active",rivalryId:RIVALRY});await settle();
  assertDrawnBack(h,"settled");
  assert.ok(h.calls.refresh>refreshes,"cleared, Home draws the tile's words again");
});

await check("CB5 mutation: with the clear removed from the continue's finally, CB1 fails (the tile would stay on CHECKING…)",async()=>{
  assert.equal(identitySource.split(CLEAR).length,2,"the clear sits once in the continue's finally");
  const mutated=identitySource.replace(CLEAR,"canonicalContinuePromise=null;");
  await assert.rejects(()=>scenarioTapToLanding(mutated),/no longer busy|drawn back|busy marker/,"without the clear the tile stays busy");
});

await check("CB6 the busy tile costs nothing (no read, no timer, never disabled or greyed); the FIJ drive waits on it, never calls it dead",async()=>{
  const helper=identitySource.slice(identitySource.indexOf("function homeContinueBusy"),identitySource.indexOf("function openHomeStart"));
  assert.ok(helper.length>0,"the helper exists");
  assert.doesNotMatch(helper,/readJoinNote|readPartnerRecord|watchJoinNote|runTransaction|getDoc|onSnapshot|setTimeout|setInterval|initialize\(/,"no read and no timer of its own");
  assert.doesNotMatch(helper,/disabled|opacity|filter|dim|style/i,"only words change: never disabled, greyed, moved or resized");
  assert.match(identitySource,/if\(gameplay\.id==="continueCareer"&&!gameplay\.disabled\)\{e\.preventDefault\(\);e\.stopImmediatePropagation\(\);\/\*[^*]*\*\/if\(gameplay\.getAttribute\?\.\("aria-busy"\)!=="true"\)void openCanonicalCareerContinue\(\);\}/,"a tap on the busy tile is answered by the continue already running");
  const fij=read("tests/browser/fault-injection-journey.cjs");
  assert.match(fij,/#mainMenu #continueCareer\[aria-busy=\\"true\\"\]:visible"\)\.count\(\)\.catch\(\(\)=>0\)\)return "home-checking";/,"the drive reads a busy CONTINUE CAREER as a wait");
  assert.match(fij,/did===lastDid&&!\["loading","home-checking",/,"a busy tile is never a dead tap");
  assert.match(fij,/did!=="loading"&&did!=="home-checking"&&/,"and is not progress, so STUCK_MS still fails a tile that stays busy");
  assert.doesNotMatch(fij,/did==="prime-wait"\|\|did==="squad-wait"\|\|did==="partner-wait"\|\|did==="chamber-wait"\|\|did==="home-checking"|"home-checking"\)idleSince/,"a busy tile does not reset the stuck clock");
});

console.log(`PASS r100 CONTINUE CAREER busy contracts: ${passed} checks (H2 F8 epilogue: one tap answers at once with CHECKING… / aria-busy, repeat taps start nothing, its words come back on every exit, Home's redraws keep it, no read, no timer, no greying; the clear's removal fails CB1; FIJ waits on a busy tile and still fails one that stays busy).`);
})().catch(error=>{console.error(error);process.exitCode=1;});

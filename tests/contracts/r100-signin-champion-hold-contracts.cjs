"use strict";
// r100 B2 (Reus Gate; chase on #1656, 4 lanes, seed 1080 at 300 ms, end.fresh.daniel): a fresh browser signed in right after
// a close. The sign-in card closed onto Home while js/productionSharedJourneyEntry.js was still deciding to open the Showdown
// Champion (W2 F3, championFreshPending), so Home showed for 0.3-0.8 s and the Champion then took it over (a tap on Home in
// that window was lost). The loading screen is long gone by then, so #1656's startup gate cannot cover it. Now the sign-in
// card stays, as it is, while that run decides, for at most 15 s; then it closes exactly as before.
// Checks, on the real js/onlinePlayerIdentity.js in node:vm (a minimal DOM, stubbed account, device and pair; the journey
// entry's championFreshPending() and its Champion landing are driven by the test):
//   S1 a fresh browser right after a close: the sign-in card goes straight to the Champion; Home is never visible
//   S2 the run never settles: the card closes at the 15 s bound, as today
//   S3 a normal sign-in (no run deciding, or no journey entry loaded) closes the card at once: no wait
//   S4 nothing else changes: sign-in, the role read and the order of steps are the same; no read, write, text or tap added
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const SRC=read("js/onlinePlayerIdentity.js");
const OVERLAY="onlinePlayerIdentityOverlay";
let passed=0;const ok=(id,label)=>{passed++;console.log(`ok   ${id} ${label}`);};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function settle(){for(let i=0;i<60;i+=1)await new Promise(resolve=>setImmediate(resolve));}

function harness({entry="pending"}={}){
  let clock=1_800_000_000_000,screen="mainMenu";const log=[];
  class El{
    constructor(tag=""){this.tag=tag;this.id="";this.parent=null;this.children=[];this.attrs={};this.dataset={};this.style={};this.textContent="";this.disabled=false;this.hidden=false;this.className="";
      this.classList={contains:()=>false,add(){},remove(){},toggle(){}};}
    append(...nodes){for(const node of nodes){if(node&&typeof node==="object"){node.parent=this;this.children.push(node);}}}
    appendChild(node){this.append(node);return node;} insertBefore(node){this.append(node);return node;} prepend(node){this.append(node);}
    before(){} replaceChildren(...nodes){this.children=[];this.append(...nodes);} addEventListener(){} focus(){} scrollIntoView(){}
    remove(){if(!this.parent)return;if(this.id===OVERLAY)log.push({closed:true,screen});this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
    setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return Object.prototype.hasOwnProperty.call(this.attrs,k)?this.attrs[k]:null;}
    hasAttribute(k){return Object.prototype.hasOwnProperty.call(this.attrs,k);} removeAttribute(k){delete this.attrs[k];}
    closest(){return null;} querySelector(){return null;}
    querySelectorAll(sel){const out=[];const walk=n=>{for(const c of n.children){if(sel==="button"&&c.tag==="button")out.push(c);walk(c);}};walk(this);return out;}
  }
  const body=new El("body"),tile=new El("div");tile.id="newShowdown";body.append(tile);
  const find=(n,id)=>{for(const c of n.children){if(c.id===id)return c;const f=find(c,id);if(f)return f;}return null;};
  const document={visibilityState:"visible",head:new El("head"),body,documentElement:new El("html"),getElementById:id=>find(body,id),
    querySelector:()=>null,querySelectorAll:()=>[],createElement:tag=>new El(tag),addEventListener(){}};
  const indexedDB={open:()=>{const request={};setImmediate(()=>{request.result={objectStoreNames:{contains:()=>true},close(){},transaction:()=>({objectStore:()=>({get:()=>{const get={};setImmediate(()=>{get.result={accountId:"uid_daniel",managerId:"daniel"};get.onsuccess?.();});return get;},put:()=>{const put={};setImmediate(()=>put.onsuccess?.());return put;}})})};request.onsuccess?.();});return request;}};
  const calls={reads:0,writes:0};
  let pending=entry==="pending";
  const sandbox={console,Promise,setTimeout,clearTimeout,setImmediate,document,Element:El,indexedDB,navigator:{onLine:true},
    Date:class extends Date{static now(){return clock;}},
    MutationObserver:class{observe(){}disconnect(){}},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init&&init.detail;}},
    addEventListener(){},dispatchEvent:()=>true,getActiveScreenName:()=>screen,reportApplicationError(){},
    CareerModeProductionFirebaseRuntime:{},
    CareerModeSparkConnectedAccount:{initialize:async()=>({}),getState:()=>({connected:true,accountId:"uid_daniel"})},
    CareerModeSparkPrivatePairing:{initialize:async()=>({}),getState:()=>({registered:true,deviceId:"device_one"})},
    CareerModePersistentNikDanielPair:{getState:()=>({status:"unpaired",initialized:true,busy:false,rivalryId:null,connectionState:null}),getJoinNoteState:()=>({checked:true,note:null}),readPartnerRecord:async()=>{calls.reads++;return null;}}};
  if(entry!=="none")sandbox.CareerModeProductionSharedJourneyEntry={championFreshPending:()=>pending&&screen==="mainMenu"};
  vm.createContext(sandbox);vm.runInContext(SRC,sandbox,{filename:"js/onlinePlayerIdentity.js"});
  const api=sandbox.CareerModeOnlinePlayerIdentity;
  return {api,log,card:()=>document.getElementById(OVERLAY),
    // The journey entry's run lands: the Champion screen is up (Final Winner), so it is no longer pending.
    champion(){screen="seasonEntry";pending=false;},settleOnHome(){pending=false;},advance(ms){clock+=ms;},screen:()=>screen,calls};
}

(async()=>{
  // S1
  {const h=harness();h.api.openGate();assert.ok(h.card(),"the sign-in card is up (the SIGN IN tap)");
    const state=await h.api.initialize();await settle();assert.equal(state.status,"ready","signed in, the player is chosen");
    assert.ok(h.card(),"while the Champion run decides, the card stays (it closed onto Home before)");
    for(const b of h.card().querySelectorAll("button"))assert.equal(b.disabled,true,"its buttons are inert while it stays");
    await wait(120);assert.ok(h.card(),"still up while it decides");assert.deepEqual(h.log,[]);
    h.champion();await wait(120);
    assert.equal(h.card(),null,"the card closes once the Champion is up");
    assert.deepEqual(h.log,[{closed:true,screen:"seasonEntry"}],"it closes straight onto the Champion: Home is never visible");}
  ok("S1","a fresh browser right after a close: the sign-in card goes straight to the Champion, Home never visible");

  // S2
  {const h=harness();h.api.openGate();await h.api.initialize();await settle();assert.ok(h.card());
    h.advance(14_900);await wait(120);assert.ok(h.card(),"inside the bound the card stays");
    h.advance(200);await wait(120);assert.equal(h.card(),null,"at 15 s the card closes, as today");
    assert.deepEqual(h.log,[{closed:true,screen:"mainMenu"}],"onto Home, as today when the run never answers");
    const g=harness();g.api.openGate();await g.api.initialize();await settle();g.settleOnHome();await wait(120);
    assert.deepEqual(g.log,[{closed:true,screen:"mainMenu"}],"a run that settles on Home (an old close): the card closes onto Home once it settles");}
  ok("S2","the run never settles: the card closes at the 15 s bound, as today");

  // S3
  for(const entry of ["idle","none"]){const h=harness({entry});h.api.openGate();assert.ok(h.card());
    await h.api.initialize();
    assert.equal(h.card(),null,`${entry==="none"?"no journey entry loaded":"no run deciding"}: the card closes at once, as before`);
    assert.deepEqual(h.log,[{closed:true,screen:"mainMenu"}]);}
  ok("S3","a normal sign-in closes the card at once: no wait");

  // S4
  const block=SRC.slice(SRC.indexOf("const CHAMPION_CARD_HOLD_MS"),SRC.indexOf("function renderOnlineIdentityOverlay(){"));
  assert.ok(block.length>0&&/CHAMPION_CARD_HOLD_MS=15e3/.test(block),"the hold and its 15 s bound");
  assert.doesNotMatch(block,/readRole|writeOnlineRole|readPartner|signIn|AppCheck|getDoc|runTransaction|onSnapshot|setOnlineIdentityState|textContent|navigateTo|addEventListener|click/,"no read, write, sign-in step, text, screen or tap");
  assert.match(SRC,/function renderOnlineIdentityOverlay\(\)\{if\(!root\.document\)return null;if\(state\.status==="ready"\)\{if\(championCardHeld\(\)\)return holdChampionCard\(\);closeOnlineIdentityGate\(\);return null;\}/,"only when the ready card closes");
  {const h=harness();h.api.openGate();await h.api.initialize();await settle();assert.equal(h.calls.reads,0,"the hold reads nothing");}
  ok("S4","sign-in itself is unchanged; the hold adds no read, write, text or tap");
  console.log(`PASS r100 sign-in card holds for the fresh-device Champion (${passed} checks)`);
  // The sandboxed identity keeps its own Home timers (the 20 s auto-JOIN poll); the checks are done.
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

#!/usr/bin/env node
"use strict";
// G-13 part 2a (job 24) contract: the shared loader for Team V's screens (js/v10Screens.js), the top
// navigation bar and the image cache rule. The registry loads Team V's kit and each screen's files once,
// mounts a screen when the app shows it, unmounts it when the app leaves and never mounts the same frame
// twice. The bar follows NAV_CONTRACT.md (five tabs and the gear, active tab per screen, the real lock from
// js/startJoinViewModel.js, hidden on Loading). Team V images leave the install precache for a runtime
// cache keyed by RUNTIME_REVISION. index.html, the startup budget and RUNTIME_REVISION stay unchanged.
// Browser behaviour is checked by running the real files in a small fake DOM (node:vm), no network.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const zlib=require("node:zlib");
const crypto=require("node:crypto");
const {spawnSync}=require("node:child_process");
const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const sha256=file=>crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT,file))).digest("hex");
const checks=[];
const check=(name,fn)=>checks.push([name,fn]);
const flush=async(times=12)=>{for(let i=0;i<times;i+=1)await new Promise(resolve=>setImmediate(resolve));};

const EVENT="career-mode-screen-shown";
const LOCK_TEXT="Finish this step first";
const APP_SCREENS=["mainMenu","createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary","statistics","careerStatistics","trophyRoom","legacy","ruleBook"];
// NAV_CONTRACT.md (Team V 5e05a1f): screen -> active key and where the phone bar shows.
const NAV_TABLE={
  mainMenu:["home","hub"],createShowdown:["career","hub"],legacy:["career","hub"],trophyRoom:["career","hub"],
  careerStatistics:["stats","hub"],statistics:["stats","hub"],ruleBook:["rules","hub"],
  leagueWheelScreen:["career","hidden"],clubWheelScreen:["career","hidden"],dashboard:["career","hidden"],
  transferChallenge:["career","hidden"],seasonEntry:["career","hidden"],seasonSummary:["career","hidden"]
};
const LOCKS={transferChallenge:"transfer-window",seasonEntry:"season-entry",leagueWheelScreen:"setup",clubWheelScreen:"setup"};

// ---- a small fake DOM: just enough for js/v10Screens.js, Team V's navbar.js and job 13's binder ----
class FakeClassList{
  constructor(el){this.el=el;}
  get tokens(){return this.el.className.split(/\s+/).filter(Boolean);}
  contains(token){return this.tokens.includes(token);}
  add(...tokens){const set=new Set(this.tokens);tokens.forEach(t=>set.add(t));this.el.className=[...set].join(" ");}
  remove(...tokens){this.el.className=this.tokens.filter(t=>!tokens.includes(t)).join(" ");}
  toggle(token,force){const on=force===undefined?!this.contains(token):Boolean(force);if(on)this.add(token);else this.remove(token);return on;}
}
class FakeElement{
  constructor(doc,tag){
    this.ownerDocument=doc;this.tagName=String(tag).toUpperCase();this.children=[];this.parentNode=null;
    this.attrs=new Map();this.dataset={};this.className="";this.classList=new FakeClassList(this);this.listeners=new Map();
    this.hidden=false;this.disabled=false;this.html="";this.textContent="";this.style={};
  }
  get id(){return this.attrs.get("id")||"";}
  set id(value){this.attrs.set("id",String(value));}
  get innerHTML(){return this.html;}
  set innerHTML(value){this.html=String(value);this.children=[];}
  get firstChild(){return this.children[0]||null;}
  get isConnected(){for(let node=this;node;node=node.parentNode)if(node===this.ownerDocument.documentElement)return true;return false;}
  setAttribute(key,value){if(key==="id")this.id=value;else this.attrs.set(key,String(value));}
  getAttribute(key){return this.attrs.has(key)?this.attrs.get(key):null;}
  removeAttribute(key){this.attrs.delete(key);}
  hasAttribute(key){return this.attrs.has(key);}
  appendChild(child){return this.insertBefore(child,null);}
  append(...children){children.forEach(child=>this.appendChild(child));}
  insertBefore(child,ref){
    if(child.parentNode)child.remove();
    const index=ref?this.children.indexOf(ref):-1;
    if(index<0)this.children.push(child);else this.children.splice(index,0,child);
    child.parentNode=this;this.ownerDocument.connected(child);return child;
  }
  remove(){if(!this.parentNode)return;const siblings=this.parentNode.children;siblings.splice(siblings.indexOf(this),1);this.parentNode=null;}
  contains(node){for(let n=node;n;n=n.parentNode)if(n===this)return true;return false;}
  matches(selector){
    if(selector==="[data-nav-key]")return this.dataset.navKey!==undefined;
    if(selector.startsWith("#"))return this.id===selector.slice(1);
    if(selector.startsWith("."))return this.classList.contains(selector.slice(1));
    return this.tagName===selector.toUpperCase();
  }
  closest(selector){for(let node=this;node instanceof FakeElement;node=node.parentNode)if(node.matches(selector))return node;return null;}
  querySelectorAll(selector){const out=[];const walk=el=>{for(const child of el.children){if(child.matches(selector))out.push(child);walk(child);}};walk(this);return out;}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){const list=this.listeners.get(type)||[];const index=list.indexOf(fn);if(index>=0)list.splice(index,1);}
  fire(type){for(const fn of [...(this.listeners.get(type)||[])])fn({type,target:this});}
  focus(){}
  scrollIntoView(){}
}
class FakeDocument{
  constructor(){
    this.listeners=new Map();
    this.documentElement=new FakeElement(this,"html");this.head=new FakeElement(this,"head");this.body=new FakeElement(this,"body");
    this.documentElement.appendChild(this.head);this.documentElement.appendChild(this.body);
  }
  connected(node){
    if(node.tagName!=="LINK"||node.fired)return;
    node.fired=true;
    if(!this.slowLinks){node.sheet={};queueMicrotask(()=>node.fire("load"));return;}
    // Like Chromium: a stylesheet disabled while it is still loading drops its request and never loads.
    let disabled=node.disabled;node.sheet=null;node.dropped=false;
    Object.defineProperty(node,"disabled",{get:()=>disabled,set:value=>{if(value&&!node.sheet)node.dropped=true;disabled=Boolean(value);}});
    this.pendingLinks.push(node);
  }
  settleLinks(){const list=this.pendingLinks.splice(0);for(const node of list)if(!node.dropped){node.sheet={};node.fire("load");}return list;}
  createElement(tag){return new FakeElement(this,tag);}
  getElementById(id){const walk=el=>{for(const child of el.children){if(child.id===id)return child;const found=walk(child);if(found)return found;}return null;};return walk(this.documentElement);}
  querySelector(selector){return selector==="body"?this.body:this.documentElement.querySelector(selector);}
  querySelectorAll(selector){return this.documentElement.querySelectorAll(selector);}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){const list=this.listeners.get(type)||[];const index=list.indexOf(fn);if(index>=0)list.splice(index,1);}
  dispatchEvent(event){for(const fn of [...(this.listeners.get(event.type)||[])])fn(event);return true;}
}

function makeApp({loading=false}={}){
  const doc=new FakeDocument();
  const observers=[];
  const root={
    document:doc,console:{warn(){},error(){},log(){}},queueMicrotask,clearTimeout,
    setTimeout:(fn,ms)=>{const timer=setTimeout(fn,ms);if(timer.unref)timer.unref();return timer;},
    CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?init.detail:undefined;}},
    location:{search:""},calls:[],scripts:[],boots:[],errors:[],events:[],canonical:"mainMenu",observers,JSON,Promise
  };
  root.window=root;
  const appShell=doc.createElement("div");appShell.id="app";doc.body.appendChild(appShell);
  const header=doc.createElement("header");header.id="topHeader";appShell.appendChild(header);
  const main=doc.createElement("main");appShell.appendChild(main);
  for(const id of APP_SCREENS){const section=doc.createElement("section");section.id=id;section.className=id==="mainMenu"?"screen":"screen hidden";main.appendChild(section);}
  const loadingScreen=doc.createElement("section");loadingScreen.id="loadingScreen";
  if(!loading){loadingScreen.hidden=true;loadingScreen.classList.add("hidden");}
  doc.body.appendChild(loadingScreen);
  root.getActiveScreenName=()=>APP_SCREENS.find(id=>{const el=doc.getElementById(id);return el&&!el.classList.contains("hidden");})||null;
  root.showScreen=function(name){
    root.calls.push(["showScreen",name]);
    const target=doc.getElementById(name);if(!target)return false;
    const current=root.getActiveScreenName();
    if(current&&current!==name)doc.getElementById(current).classList.add("hidden");
    target.classList.remove("hidden");return true;
  };
  root.navigateTo=async name=>{root.calls.push(["navigateTo",name]);return root.showScreen(name);};
  root.openOptionalModule=async name=>{root.calls.push(["openOptionalModule",name]);return true;};
  root.resolveCanonicalShowdownRoute=()=>root.canonical;
  root.ensureGameplayModules=async()=>{root.calls.push(["ensureGameplayModules"]);};
  root.openTransferChallenge=()=>{root.calls.push(["openTransferChallenge"]);};
  root.prepareClubAssignment=()=>{root.calls.push(["prepareClubAssignment"]);};
  root.optionalAssetUrl=p=>`${p}?v=TEST`;
  root.reportApplicationError=(message,error)=>root.errors.push([message,error&&error.message]);
  root.fetch=async()=>({ok:true,json:async()=>({plate:"test"})});
  const store=new Map();
  // storage.js's own helpers (startup file): the only storage path js/v10Screens.js may use.
  root.readStorageValue=key=>store.has(key)?store.get(key):null;
  root.writeStorageValue=(key,value)=>{root.calls.push(["writeStorageValue",key]);store.set(key,String(value));return true;};
  root.MutationObserver=class{constructor(cb){this.cb=cb;this.el=null;observers.push(this);}observe(el){this.el=el;}disconnect(){this.el=null;}};
  root.endLoading=()=>{loadingScreen.hidden=true;loadingScreen.classList.add("hidden");for(const o of observers)if(o.el===loadingScreen)o.cb([]);};
  vm.createContext(root);
  root.run=file=>vm.runInContext(read(file),root,{filename:file});
  root.loadRuntimeScript=(key,p,ready)=>{
    if(typeof ready==="function"&&ready())return Promise.resolve(true);
    root.scripts.push(key+"|"+p);
    if(/^js\/[A-Za-z0-9]+\.js$/.test(p)||p.endsWith("navbar/navbar.js"))root.run(p);
    else if(p.endsWith("shared/stage.js"))root.ShowdownStage={};
    else if(p.endsWith("shared/motion.js"))root.sdEnter=()=>{};
    else if(p.endsWith("career-statistics/career-statistics.js"))root.ShowdownCareerStatisticsBoot=()=>root.boots.push(["careerStatistics",JSON.stringify(root.CAREER_STATISTICS_FIXTURES.frames.LIVE)]);
    else if(p.endsWith("trophy-room/trophy-room.js"))root.ShowdownTrophyRoomBoot=()=>root.boots.push(["trophyRoom",JSON.stringify(root.TROPHY_ROOM_FIXTURES.frames.LIVE)]);
    else if(p.endsWith("test/dash.js"))root.V10TestDash=true;
    return Promise.resolve(true);
  };
  doc.addEventListener(EVENT,event=>root.events.push(event.detail&&event.detail.screen));
  return root;
}
async function installed(options){
  const root=makeApp(options);
  await root.loadRuntimeScript("v10-screens","js/v10Screens.js",()=>Boolean(root.CareerModeV10Screens));
  root.CareerModeV10Screens.install();
  await flush();
  return root;
}
const links=root=>root.document.head.children.filter(el=>el.tagName==="LINK");
const linkFor=(root,file)=>links(root).find(el=>el.getAttribute("data-v10-style")===file);
const navButtons=(root,key)=>root.document.querySelectorAll("[data-nav-key]").filter(b=>b.dataset.navKey===key);
const topBar=root=>root.document.body.children.find(el=>el.classList.contains("sd-nav-top"))||null;
async function tap(root,key){
  const target=topBar(root).querySelectorAll("[data-nav-key]").find(b=>b.dataset.navKey===key);
  assert.ok(target,`top bar has ${key}`);
  for(const fn of [...(root.document.listeners.get("click")||[])])fn({target,preventDefault(){}});
  await flush();
}

const V10=require(path.join(ROOT,"js/v10Screens.js"));
const KIT_STYLES=V10.KIT.styles.map(file=>V10.BASE+file);

check("F1 the loader API is small and fixed",()=>{
  for(const name of ["install","ensureKit","register","show","hide","invalidate","isMounted","navFor","navigate","setNavRoute"])assert.equal(typeof V10[name],"function",name);
  assert.equal(V10.BASE,"visual-assets/v10_1/");
  assert.equal(V10.EVENT,EVENT);
  assert.deepEqual([...V10.KIT.styles],["shared/showdown-tokens.css","shared/showdown-type.css","shared/showdown-ui.css","shared/stage.css","shared/motion.css"]);
  assert.deepEqual(V10.KIT.scripts.map(s=>s[1]),["shared/stage.js","shared/motion.js"]);
  assert.deepEqual(V10.NAV.tabs,["home","career","standings","stats","rules"]);
  for(const file of [...V10.KIT.styles,...V10.KIT.scripts.map(s=>s[1]),V10.NAV.style,V10.NAV.script[1]])assert.ok(fs.existsSync(path.join(ROOT,V10.BASE,file)),file);
  assert.ok(fs.existsSync(path.join(ROOT,V10.NAV.shellStyle)));
  assert.ok(Object.isFrozen(V10));
});

check("F2 registry: kit, CSS, JS and prepare load once; mount on screen change, unmount on leave, no double mount",async()=>{
  const root=await installed();
  const V=root.CareerModeV10Screens;
  const mounts=[];let unmounts=0,prepared=0,frame={id:1};
  V.register("dashboard",{css:["test/dash.css"],js:[["v10-test-dash","test/dash.js",()=>Boolean(root.V10TestDash)]],prepare:async()=>{prepared+=1;},frame:()=>frame,mount:(f,host)=>mounts.push([f.id,host.id]),unmount:host=>{unmounts+=1;assert.equal(host.id,"dashboard");}});
  assert.throws(()=>V.register("dashboard",{frame:()=>frame,mount(){}}),/V10_SCREEN_DUPLICATE/);
  assert.throws(()=>V.register("",{frame:()=>frame,mount(){}}),/V10_SCREEN_ID/);
  assert.throws(()=>V.register("legacy",{mount(){}}),/V10_SCREEN_DEFINITION/);
  assert.equal(mounts.length,0,"registering does not mount a hidden screen");
  assert.equal(root.showScreen("dashboard"),true);
  await flush();
  assert.deepEqual(mounts,[[1,"dashboard"]],"mounted when the app shows the screen");
  assert.equal(V.isMounted("dashboard"),true);
  assert.equal(await V.show("dashboard"),true);
  root.showScreen("dashboard");await flush();
  assert.equal(mounts.length,1,"the same frame never mounts twice");
  frame={id:2};
  assert.equal(await V.show("dashboard"),true);
  assert.deepEqual(mounts.at(-1),[2,"dashboard"],"a new frame redraws");
  root.showScreen("mainMenu");await flush();
  assert.equal(unmounts,1,"unmounted when the app leaves");
  assert.equal(V.isMounted("dashboard"),false);
  assert.equal(await V.show("dashboard"),false,"show() never mounts a screen the app is not showing");
  root.showScreen("dashboard");await flush();
  assert.equal(mounts.length,3,"remounted on return");
  V.invalidate("dashboard");
  assert.equal(V.isMounted("dashboard"),false,"invalidate forgets the drawn frame");
  assert.equal(await V.show("dashboard"),true);
  assert.deepEqual(mounts.at(-1),[2,"dashboard"],"after invalidate the same frame draws again");
  assert.equal(mounts.length,4);
  root.showScreen("mainMenu");await flush();
  assert.equal(unmounts,2);
  V.invalidate("dashboard");
  assert.equal(await V.show("dashboard"),false,"invalidate never draws a screen the app is not showing");
  root.showScreen("dashboard");await flush();
  assert.equal(mounts.length,5);
  assert.equal(prepared,1);
  assert.equal(root.scripts.filter(s=>s.startsWith("v10-test-dash|")).length,1,"screen JS loaded once");
  for(const key of ["career-v10-stage","career-v10-motion","v10-navbar","start-join-view-model"])assert.equal(root.scripts.filter(s=>s.startsWith(key+"|")).length,1,`${key} loaded once`);
  const hrefs=links(root).map(l=>l.getAttribute("data-v10-style"));
  assert.equal(new Set(hrefs).size,hrefs.length,"every stylesheet link created once");
  for(const file of [...KIT_STYLES,V10.BASE+"test/dash.css"])assert.ok(hrefs.includes(file),file);
  assert.equal(linkFor(root,V10.BASE+"test/dash.css").href,V10.BASE+"test/dash.css?v=TEST","loader CSS carries the shell revision");
  V.register("seasonSummary",{frame:()=>null,mount:()=>mounts.push(["null"])});
  root.showScreen("seasonSummary");await flush();
  assert.equal(mounts.some(m=>m[0]==="null"),false,"a null frame keeps the app's own screen");
  assert.equal(await V.show("ruleBook"),false,"unregistered screens are left alone");
  assert.deepEqual(root.errors,[]);
});

// JOB-1635 C-1: a Team V sheet is switched off through its loaded CSSStyleSheet (link.sheet.disabled), never link.disabled,
// because Chromium drops a disabled link's sheet and fetches it again on enable (labels blanked on every return to Home).
// A link without a sheet yet is left alone, so link.disabled stays false for it.
const sheetOff=link=>link.sheet?link.sheet.disabled===true:link.disabled===true;

check("F3 Team V styles are on only while a mounted Team V screen is visible",async()=>{
  const root=await installed();
  const V=root.CareerModeV10Screens;
  V.register("dashboard",{css:["test/dash.css"],frame:()=>({}),mount(){},unmount(){}});
  const always=[V10.BASE+"shared/showdown-tokens.css",V10.BASE+V10.NAV.style,V10.NAV.shellStyle];
  for(const file of always)assert.equal(sheetOff(linkFor(root,file)),false,`${file} on with the bar`);
  root.showScreen("dashboard");await flush();
  for(const file of [...KIT_STYLES,V10.BASE+"test/dash.css"])assert.equal(sheetOff(linkFor(root,file)),false,`${file} on while mounted`);
  root.showScreen("mainMenu");await flush();
  for(const file of [...KIT_STYLES.filter(f=>!always.includes(f)),V10.BASE+"test/dash.css"])assert.equal(sheetOff(linkFor(root,file)),true,`${file} off after leaving`);
  for(const file of always)assert.equal(sheetOff(linkFor(root,file)),false,`${file} stays on`);
});

check("F3b a stylesheet toggled while loading is never dropped; it ends with the wanted state and its sheet",async()=>{
  const root=await installed();
  const V=root.CareerModeV10Screens,doc=root.document;
  doc.slowLinks=true;doc.pendingLinks=[];
  V.register("dashboard",{css:["test/dash.css"],frame:()=>({}),mount(){},unmount(){}});
  root.showScreen("dashboard");await flush();
  const kit=KIT_STYLES.filter(file=>file!==V10.BASE+"shared/showdown-tokens.css");
  for(const file of kit)assert.ok(doc.pendingLinks.includes(linkFor(root,file)),`${file} still loading`);
  root.showScreen("mainMenu");await flush();
  root.showScreen("seasonEntry");await flush();
  for(const file of kit){const link=linkFor(root,file);assert.equal(link.dropped,false,`${file} not dropped by a screen change`);assert.equal(link.disabled,false,`${file} left alone while loading`);}
  doc.settleLinks();await flush();
  for(const file of kit){const link=linkFor(root,file);assert.ok(link.sheet,`${file} loaded`);assert.equal(sheetOff(link),true,`${file} off once loaded: no Team V screen shows`);}
  while(doc.pendingLinks.length){doc.settleLinks();await flush();}
  root.showScreen("dashboard");await flush();
  while(doc.pendingLinks.length){doc.settleLinks();await flush();}
  assert.equal(V.isMounted("dashboard"),true);
  for(const file of [...kit,V10.BASE+"test/dash.css"]){const link=linkFor(root,file);assert.equal(link.dropped,false,file);assert.ok(link.sheet,`${file} sheet loaded`);assert.equal(sheetOff(link),false,`${file} on while shown`);}
  assert.deepEqual(root.errors,[]);
});

check("F3c a Team V screen that is still loading keeps Team V's page look: no old header, background or sheets in between",async()=>{
  const root=await installed();
  const V=root.CareerModeV10Screens,html=root.document.documentElement;
  let release=null;
  V.register("dashboard",{css:["test/dash.css"],frame:()=>({}),mount(){},unmount(){}});
  V.register("transferChallenge",{css:["test/transfer.css"],prepare:()=>new Promise(resolve=>{release=resolve;}),frame:()=>({}),mount(){},unmount(){}});
  V.register("seasonSummary",{frame:()=>null,mount(){}});
  root.showScreen("dashboard");await flush();
  assert.equal(html.dataset.v10Screen,"dashboard");
  root.showScreen("transferChallenge");await flush();
  assert.equal(V.isMounted("transferChallenge"),false,"still loading");
  assert.equal(html.dataset.v10Screen,"transferChallenge","the loading screen keeps html[data-v10-screen] (css/v10Shell.css header, footer and page base)");
  for(const file of KIT_STYLES)assert.equal(sheetOff(linkFor(root,file)),false,`${file} stays on while the next Team V screen loads`);
  release();await flush();
  assert.equal(V.isMounted("transferChallenge"),true);
  assert.equal(html.dataset.v10Screen,"transferChallenge");
  root.showScreen("seasonSummary");await flush();
  assert.equal(html.dataset.v10Screen,undefined,"a null frame (app's own screen) ends the Team V page look once settled");
  root.showScreen("mainMenu");await flush();
  assert.equal(html.dataset.v10Screen,undefined,"an unregistered screen has no Team V page look");
  assert.deepEqual(root.errors,[]);
});

check("F4 one showScreen hook dispatches career-mode-screen-shown; the app's result is unchanged",async()=>{
  const root=makeApp();
  const original=root.showScreen;
  await root.loadRuntimeScript("v10-screens","js/v10Screens.js",()=>Boolean(root.CareerModeV10Screens));
  root.CareerModeV10Screens.install();root.CareerModeV10Screens.install();
  assert.notEqual(root.showScreen,original);
  assert.equal(root.showScreen.original,original,"wrapped exactly once");
  assert.equal(root.showScreen("dashboard"),true);
  assert.equal(root.showScreen("noSuchScreen"),false);
  assert.deepEqual(root.events,["dashboard"],"one event per successful screen change, none on failure");
  assert.deepEqual(root.calls.filter(c=>c[0]==="showScreen").map(c=>c[1]),["dashboard","noSuchScreen"]);
  const screens=read("js/screens.js");
  assert.ok(!screens.includes(EVENT)&&!screens.includes("v10"),"screens.js (startup) is not edited");
});

check("F5 the bar has five tabs and the gear; routes call the app's own navigation",async()=>{
  const root=await installed();
  const top=topBar(root);
  assert.ok(top,"desktop bar mounted after start-up");
  assert.equal(root.document.body.firstChild,top,"bar sits at the top of the page, outside the app shell");
  assert.deepEqual(top.querySelectorAll("[data-nav-key]").map(b=>b.dataset.navKey),["home","career","standings","stats","rules","settings"]);
  const bottom=root.document.body.children.find(el=>el.classList.contains("sd-nav-bottom"));
  assert.deepEqual(bottom.querySelectorAll("[data-nav-key]").map(b=>b.dataset.navKey),["home","career","standings","stats","rules"]);
  assert.ok(root.document.body.children.some(el=>el.classList.contains("sd-nav-corner")),"phone gear");
  assert.equal(root.document.getElementById("topHeader").classList.contains("sd-nav"),false,"the app header is not adopted");
  assert.equal(top.getAttribute("role"),"none","the bar is not a second banner next to #topHeader");
  assert.equal(top.getAttribute("aria-label"),null);
  const tabsRow=top.querySelector(".sd-nav-tabs");
  assert.equal(tabsRow.tagName,"NAV");
  assert.equal(tabsRow.getAttribute("aria-label"),"Primary","the tabs stay one navigation landmark");
  const expectRoute=async(key,setup,expected)=>{
    root.showScreen("mainMenu");setup();await flush();root.calls.length=0;
    await tap(root,key);
    assert.deepEqual(root.calls.filter(c=>c[0]!=="showScreen"),expected,key);
  };
  await expectRoute("career",()=>{root.canonical="dashboard";},[["navigateTo","dashboard"]]);
  await expectRoute("career",()=>{root.canonical="mainMenu";},[["navigateTo","mainMenu"]]);
  await expectRoute("career",()=>{root.canonical="transferChallenge";},[["ensureGameplayModules"],["openTransferChallenge"]]);
  await expectRoute("career",()=>{root.canonical="clubWheelScreen";},[["ensureGameplayModules"],["prepareClubAssignment"]]);
  await expectRoute("standings",()=>{root.canonical="dashboard";},[["navigateTo","dashboard"]]);
  await expectRoute("stats",()=>{},[["openOptionalModule","careerStatistics"]]);
  await expectRoute("rules",()=>{},[["openOptionalModule","ruleBook"]]);
  await expectRoute("settings",()=>{},[["openOptionalModule","settings"]]);
  root.showScreen("ruleBook");await flush();root.calls.length=0;
  await tap(root,"home");
  assert.deepEqual(root.calls.filter(c=>c[0]!=="showScreen"),[["navigateTo","mainMenu"]]);
  root.calls.length=0;await tap(root,"home");
  assert.deepEqual(root.calls,[],"the active tab tap does nothing");
  root.CareerModeV10Screens.setNavRoute("standings",app=>app.openOptionalModule("standings"));
  root.showScreen("mainMenu");await flush();root.calls.length=0;
  await tap(root,"standings");
  assert.deepEqual(root.calls,[["openOptionalModule","standings"]],"a later job can point a tab at its own screen");
  assert.throws(()=>root.CareerModeV10Screens.setNavRoute("about",()=>{}),/V10_NAV_ROUTE_UNKNOWN/);
  assert.deepEqual(root.errors,[]);
});

check("F6 the active tab and the phone bar follow NAV_CONTRACT on every app screen",async()=>{
  const root=await installed();
  for(const [screen,[active,mode]] of Object.entries(NAV_TABLE)){
    assert.deepEqual({...V10.navFor(screen)},{active,locked:Boolean(LOCKS[screen]),reason:LOCKS[screen]||null,mode},`navFor ${screen}`);
    root.showScreen(screen);await flush();
    for(const button of root.document.querySelectorAll("[data-nav-key]")){
      assert.equal(button.getAttribute("aria-current"),button.dataset.navKey===active?"page":null,`${screen}: ${button.dataset.navKey}`);
    }
    assert.equal(root.document.documentElement.dataset.nav,mode,`${screen} data-nav`);
  }
  assert.deepEqual(Object.keys(NAV_TABLE).sort(),[...APP_SCREENS].sort(),"every app screen is mapped");
  assert.equal(V10.navFor("standings").active,"standings");
  assert.equal(V10.navFor("standings").mode,"hub");
  assert.equal(V10.navFor("mainMenu",true).mode,"none","Loading hides the bar");
});

check("F7 the lock comes from startJoinViewModel; a locked tap shows the toast and does not navigate",async()=>{
  const StartJoin=require(path.join(ROOT,"js/startJoinViewModel.js"));
  const root=await installed();
  for(const [screen,reason] of Object.entries(LOCKS)){
    assert.deepEqual({...StartJoin.navLockState(screen)},{locked:true,reason});
    root.showScreen(screen);await flush();
    const top=topBar(root);
    assert.equal(top.dataset.locked,"true",screen);
    assert.equal(top.dataset.lockReason,reason,screen);
    for(const button of top.querySelectorAll("[data-nav-key]"))if(button.dataset.navKey!=="career")assert.equal(button.getAttribute("aria-disabled"),"true",`${screen} ${button.dataset.navKey}`);
    root.calls.length=0;
    for(const key of ["home","standings","stats","rules","settings"])await tap(root,key);
    assert.deepEqual(root.calls,[],`${screen}: locked taps never navigate`);
    const toast=root.document.body.children.find(el=>el.classList.contains("sd-nav-toast"));
    assert.equal(toast.textContent,LOCK_TEXT);
    assert.equal(toast.classList.contains("is-on"),true);
  }
  assert.equal(StartJoin.NAV_LOCK_TEXT,LOCK_TEXT);
  root.showScreen("dashboard");await flush();
  assert.equal(topBar(root).dataset.locked,"false","unlocked again outside the locked steps");
});

// r87 (Reus Gate: Loading stays until the next screen is ready): the bar used to load only after Loading had gone, so Home
// showed for a moment without it. It now mounts behind Loading, hidden by html[data-nav="none"], and shows as Loading leaves.
check("F8 the bar mounts hidden behind Loading and shows once Loading leaves",async()=>{
  const root=await installed({loading:true});
  await flush();
  assert.equal(root.document.documentElement.dataset.nav,"none","the bar stays hidden while Loading shows");
  assert.ok(topBar(root),"the bar is mounted behind Loading, so it is ready when Home is handed over");
  assert.equal(typeof V10.mountNav,"function","js/ssjr.js waits on the bar through mountNav()");
  root.endLoading();await flush();
  assert.ok(topBar(root),"the bar is there once Loading is gone");
  assert.equal(root.document.documentElement.dataset.nav,"hub");
  const css=read(V10.NAV.shellStyle);
  assert.match(css,/html\[data-nav="hub"\] #app/,"phone hub screens keep room for the bottom bar");
  assert.match(css,/min-width:\s*901px/,"desktop keeps room for the top bar");
  // The shell CSS never hides app elements. Since r85 this file also styles the music player, which hides its own pieces;
  // every display:none rule must target only the shell's own music dock/sheet/tab or a Team V stage decoration layer.
  const hiding=[...css.replace(/\/\*[\s\S]*?\*\//g,"").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>/display:\s*none/.test(m[2])).map(m=>m[1].trim().replace(/\s+/g," "));
  assert.ok(hiding.length>0,"the music player rules are found");
  // Each hidden target is checked on its own: top-level commas split the rule, the last compound is the element hidden, and
  // an :is() list there is split again (Codex #1115: ".cmsMusicDock, #app" must not pass because one branch is allowed).
  const splitTop=text=>{const out=[];let depth=0,cur="";for(const ch of text){if(ch==="("||ch==="[")depth+=1;else if(ch===")"||ch==="]")depth-=1;if(ch===","&&depth===0){out.push(cur.trim());cur="";}else cur+=ch;}if(cur.trim())out.push(cur.trim());return out;};
  const lastCompound=text=>{let depth=0;for(let i=text.length-1;i>=0;i-=1){const ch=text[i];if(ch===")"||ch==="]")depth+=1;else if(ch==="("||ch==="[")depth-=1;else if(depth===0&&/[\s>+~]/.test(ch))return text.slice(i+1).trim();}return text.trim();};
  const targets=selector=>splitTop(selector).flatMap(branch=>{const last=lastCompound(branch),is=/^:is\((.*)\)$/.exec(last);return is?splitTop(is[1]).map(inner=>`${branch.slice(0,branch.length-last.length)}${lastCompound(inner)}`):[branch];});
  const allowed=/\.cmsMusic(?:Dock|Sheet|SheetShield|Tab)\b|\.sd-stage__layer--|^\.cmsMusicDock(?:Text|Disc|Open)\b/;
  const ownPiece=/(?:^|\s)\.cmsMusic|\.sd-stage__layer--/;
  // Named app-element exceptions, each a reviewed decision (exact selector, so nothing broader slips in):
  // r87 sweep P-01: Home leaves out the redundant "SHOWDOWN COMPLETE" reconnect note that sat under its chips on phones.
  const APPROVED_APP_HIDES=new Set(['html[data-v10-screen="mainMenu"] #app > #sharedJourneyReconnectStatus[data-closed-notice="true"]']);
  for(const selector of hiding)for(const target of targets(selector)){
    if(APPROVED_APP_HIDES.has(target))continue;
    const element=lastCompound(target);
    assert.ok(allowed.test(element)||(ownPiece.test(target)&&/^(?:\.[\w-]+|small|span)(?:\[[^\]]*\])*$/.test(element)),`the shell CSS hides only its own music pieces or Team V decoration, not: ${target} (in ${selector})`);
  }
  for(const bad of [".cmsMusicDock, #app",".cmsMusicDock :is(.cmsMusicDockText, #mainMenu)","#app #careerStatistics.careerScreenV10"])
    assert.ok(targets(bad).some(target=>{const element=lastCompound(target);return !(allowed.test(element)||(ownPiece.test(target)&&/^(?:\.[\w-]+|small|span)(?:\[[^\]]*\])*$/.test(element)));}),`self-check: ${bad} is caught`);
});

check("F9 images use a runtime cache keyed by RUNTIME_REVISION; the precache keeps only kit, fonts, CSS and JS",()=>{
  const sw=read("service-worker.js"),html=read("index.html");
  const revision=/const RUNTIME_REVISION = "([^"]+)";/.exec(sw)[1];
  assert.equal(revision,"3.1.1-r101","RUNTIME_REVISION is the current release (3.1.1-r101 music hotfix)");
  assert.equal(/const PREVIOUS_RUNTIME_REVISION = "([^"]+)";/.exec(sw)[1],"3.1.0-r101");
  assert.equal(/app-asset-revision"\s+content="([^"]+)/.exec(html)[1],revision);
  const shell=JSON.parse(/const SHELL_PATHS\s*=\s*Object\.freeze\((\[[\s\S]*?\])\);/.exec(sw)[1]);
  const v10=shell.filter(p=>p.startsWith("visual-assets/v10_1/"));
  assert.deepEqual(v10.filter(p=>/\.(webp|png|jpe?g|avif|gif|svg)$/i.test(p)),[],"no Team V image in the install precache");
  for(const file of [...V10.KIT.styles,...V10.KIT.scripts.map(s=>s[1]),V10.NAV.style,V10.NAV.script[1]])assert.ok(shell.includes(V10.BASE+file),`precache ${file}`);
  for(const file of fs.readdirSync(path.join(ROOT,"visual-assets/v10_1/shared/fonts")))assert.ok(shell.includes("visual-assets/v10_1/shared/fonts/"+file),`precache font ${file}`);
  for(const file of ["js/v10Screens.js","js/startJoinViewModel.js","js/careerScreensV10.js",V10.NAV.shellStyle])assert.ok(shell.includes(file),`precache ${file}`);
  assert.match(sw,/const V10_IMAGE_CACHE_PREFIX = "career-mode-showdown-v10-images-";/);
  assert.match(sw,/const V10_IMAGE_CACHE_NAME = `\$\{V10_IMAGE_CACHE_PREFIX\}\$\{RUNTIME_REVISION\}`;/,"runtime cache name includes the revision");
  assert.ok(!"career-mode-showdown-v10-images-".startsWith("career-mode-showdown-shell-"),"image cache is never mistaken for a shell revision");
  const pattern=new RegExp(/const V10_IMAGE_PATH = \/(.+)\/i;/.exec(sw)[1],"i");
  for(const p of ["visual-assets/v10_1/trophy-room/assets/ENV_TR_PHONE_V1.webp","visual-assets/v10_1/shared/trophies/TRO_CONTINENTAL_V1_512.webp","visual-assets/v10_1/home/assets/x.png"])assert.ok(pattern.test(p),p);
  for(const p of ["visual-assets/v10_1/shared/stage.css","visual-assets/v10_1/shared/fonts/barlow-latin-400-normal.woff2","assets/marco-reus-2015-cc-by.webp","visual-assets/v10_1/trophy-room/assets/platemap.json"])assert.ok(!pattern.test(p),p);
  const fetchBlock=/self\.addEventListener\("fetch"[\s\S]*?\n\}\);/.exec(sw)[0];
  assert.ok(fetchBlock.indexOf("isV10ImagePath(path)")>0&&fetchBlock.indexOf("isV10ImagePath(path)")<fetchBlock.indexOf('url.searchParams.get("v")'),"image rule runs before the versioned shell lookup");
  const imageFn=/async function v10ImageResponse[\s\S]*?\n\}/.exec(sw)[0];
  assert.ok(imageFn.indexOf("cache.match(")<imageFn.indexOf("fetch("),"cache-first");
  assert.match(imageFn,/cache\.put\(/,"filled on first view");
  assert.match(imageFn,/response\.ok/,"only good responses are kept");
  const activate=/self\.addEventListener\("activate"[\s\S]*?\n/.exec(sw)[0];
  assert.match(activate,/name\.startsWith\(V10_IMAGE_CACHE_PREFIX\)&&!keepImageCaches\.has\(name\)/,"other revisions' image caches are cleared");
  assert.match(activate,/keepImageCaches=new Set\(\[V10_IMAGE_CACHE_NAME,recovery\.ok\?v10ImageCacheName\(recovery\.revision\):""\]/,"the recovery revision's image cache is kept");
  assert.ok(activate.includes("!keepShellCaches.has(name)"),"shell cleanup unchanged");
  for(const p of shell)assert.ok(fs.existsSync(path.join(ROOT,p)),`shell path exists ${p}`);
});

// Runs the real service worker against in-memory caches.
function swWorld(){
  const SCOPE="https://cms.test/app/",store=new Map(),listeners={},net=new Map();let online=true;
  const keyOf=k=>typeof k==="string"?k:k.url;
  const caches={
    keys:async()=>[...store.keys()],
    delete:async name=>store.delete(name),
    open:async name=>{if(!store.has(name))store.set(name,new Map());const m=store.get(name);return{match:async k=>{const r=m.get(keyOf(k));return r?r.clone():undefined;},put:async(k,r)=>{m.set(keyOf(k),r);}};}
  };
  const fetch=async request=>{if(!online)throw new TypeError("offline");const body=net.get(new URL(keyOf(request)).pathname);const r=body===undefined?new Response("",{status:404}):new Response(body,{status:200});return Object.defineProperty(r,"type",{value:"basic"});};
  const self={registration:{scope:SCOPE},clients:{claim:async()=>{}},addEventListener:(type,fn)=>{listeners[type]=fn;}};
  const context=vm.createContext({self,caches,fetch,URL,Request,Response,console,setTimeout,clearTimeout});
  vm.runInContext(read("service-worker.js"),context,{filename:"service-worker.js"});
  const diag=self.__CMS_SERVICE_WORKER_DIAGNOSTICS__;
  const fill=revision=>{const m=new Map();for(const p of (revision===diag.previousRevision?diag.previousShellPaths:diag.shellPaths)){const u=new URL(p,SCOPE);u.searchParams.set("v",revision);m.set(u.href,new Response(p,{status:200}));}store.set("career-mode-showdown-shell-"+revision,m);return m;};
  const dispatch=async(type,event)=>{const waits=[];listeners[type]({waitUntil:p=>waits.push(p),...event});await Promise.all(waits);};
  const image=async path=>{let reply,waits=[];listeners.fetch({request:new Request(SCOPE+path),respondWith:p=>{reply=p;},waitUntil:p=>waits.push(p)});assert.ok(reply,"the worker answers "+path);const r=await reply;await Promise.all(waits);return r.type==="error"?null:{status:r.status,body:await r.text()};};
  return{SCOPE,store,net,diag,fill,dispatch,image,setOnline:v=>{online=v;}};
}

check("F9b a rollback keeps its own Team V images (offline too); other old image caches are cleared",async()=>{
  const w=swWorld(),cur=w.diag.revision,prev=w.diag.previousRevision,IMG="career-mode-showdown-v10-images-";
  assert.equal(cur,"3.1.1-r101");assert.equal(prev,"3.1.0-r101");
  w.fill(cur);const prevShell=w.fill(prev);
  const art="visual-assets/v10_1/trophy-room/assets/ENV_TR_PHONE_V1.webp",only="visual-assets/v10_1/career-statistics/assets/ENV_CS_PLATE_V1_1X.webp";
  // An older revision precached the art in its shell; the retained shell still has it.
  const legacyKey=new URL(only,w.SCOPE);legacyKey.searchParams.set("v",prev);prevShell.set(legacyKey.href,new Response("prev-shell-art",{status:200}));
  const put=(revision,p,body)=>{if(!w.store.has(IMG+revision))w.store.set(IMG+revision,new Map());w.store.get(IMG+revision).set(w.SCOPE+p,new Response(body,{status:200}));};
  put(cur,art,"r75-art");put(prev,art,"r74-art");put("1.9.1-r50",art,"r50-art");
  await w.dispatch("activate",{});
  const names=[...w.store.keys()];
  assert.ok(names.includes(IMG+cur),"current image cache kept");
  assert.ok(names.includes(IMG+prev),"recovery image cache kept with its retained shell");
  assert.ok(!names.includes(IMG+"1.9.1-r50"),"other old image caches cleared");
  w.net.set("/app/"+art,"network-art");w.net.set("/app/"+only,"network-art");
  assert.deepEqual(await w.image(art),{status:200,body:"r75-art"},"current revision: its own image cache first");
  let reply;await w.dispatch("message",{data:{type:"CMS_ROLLBACK_TO_PREVIOUS"},ports:[{postMessage:m=>{reply=m;}}]});
  assert.equal(reply&&reply.ok,true,"rollback accepted");assert.equal(reply.revision,prev);
  w.setOnline(false);
  assert.deepEqual(await w.image(art),{status:200,body:"r74-art"},"offline rollback: the retained revision's art, not the newer one");
  assert.deepEqual(await w.image(only),{status:200,body:"prev-shell-art"},"offline rollback: art the retained shell precached");
  w.setOnline(true);
  const fresh="visual-assets/v10_1/trophy-room/assets/NEW_ONLY.webp";w.net.set("/app/"+fresh,"net-fresh");
  assert.deepEqual(await w.image(fresh),{status:200,body:"net-fresh"});
  assert.ok(w.store.get(IMG+prev).has(w.SCOPE+fresh),"a rollback fills its own revision's image cache");
  assert.ok(!w.store.get(IMG+cur).has(w.SCOPE+fresh),"generations never mix");
});

// The image cache fills lazily, so a retained revision may later fetch art it never cached. That is only safe
// because a Team V image path names one generation: the file name carries _V<n> and its bytes never change.
// Changed art must ship under a new name (e.g. _V2), and a new image is added here with its hash.
const V10_IMAGES={
    "visual-assets/v10_1/final-winner/assets/OVL_FW_DANIEL_NEAR_ARM_V1_1X.webp":"18a581a0ec32c33d19a08aff36358d5dce9b4dbe0302f0548dd7ddb4ecdb7212",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_DANIEL_NEAR_ARM_V1_2X.webp":"40b7b86bb6c39bfb16c0dc1e319871785b4302b6c95146f2884e4322b4b25b1f",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_DANIEL_NEAR_ARM_V1_RIM_1X.webp":"d54b778870667c5c6d424ad32944aac2f5af497396f510cb73b00d7ad49ab4d5",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_DANIEL_NEAR_ARM_V1_RIM_2X.webp":"26d51d864ed7f0f7657e17f114cc4b71c74f5cd460a42dba1fdd633f8e02c38b",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_NIK_NEAR_ARM_V1_1X.webp":"2dc939ef69db2538f355c76aa44793a94c4e3cd78c6b4dd5fecc262b527ff32d",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_NIK_NEAR_ARM_V1_2X.webp":"e5effdba662ac7c64c6ea708c55480bbc632555dca8177d26cf61e0206a2bbcb",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_NIK_NEAR_ARM_V1_RIM_1X.webp":"bc9dddb26ca68849289adc258f6874b38697240add668b03f1d2a2ce7e0268e3",
    "visual-assets/v10_1/final-winner/assets/OVL_FW_NIK_NEAR_ARM_V1_RIM_2X.webp":"25a80d3776c07ea4f888359d889e0d383876cac8d5a898bfa2b0d96869021d2a",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PHONE_V1.webp":"e6ed2862c6afd5861cd2962b856c2e41b0e7499848bf98d19fb017e8968572d0",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PLATE_V1_1X.webp":"c207d7a0dce3bc176b1b88b8903ab35bf772acf71c5b30ca4ef92be88e6f4c0c",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PLATE_V1_2X.webp":"a599c8e67e8b1c68add7d71a7425b9ddfacc11fb67a420e59624b661e3fca98f",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_PHONE_V1.webp":"5fef27e91d3565f6e69f32facff8039589094d7325afb289bf3d753a546a8bf6",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_PHONE_V1.webp":"9791dbb9ab97188cce419c0543302e2e36ba53da717a141e757febc00e48282d",
    "visual-assets/v10_1/season-results/assets/ENV_SR_PHONE_V1.webp":"b18b451edca11d75c3f7fbb21bcf2840b1cc6b79f2b593e085858cef0e645ac1",
    "visual-assets/v10_1/season-results/assets/ENV_SR_PLATE_V1_1X.webp":"00d5ae4b55138933d5394530d3dfda8bd644d84b137f552c4bd80ad9e027194d",
    "visual-assets/v10_1/season-results/assets/ENV_SR_PLATE_V1_2X.webp":"65b119a557c1f5f295ecfd957c4ec2642bca095f1625709b3a71473e35d58715",
    "visual-assets/v10_1/season-results/assets/OVL_SR_DANIEL_HAND_V1_1X.webp":"64ac1923c763edd8a4254cbd081c396e96acd9f3873cbab8c0490fff8d0aa480",
    "visual-assets/v10_1/season-results/assets/OVL_SR_DANIEL_HAND_V1_2X.webp":"3b8959027c693cfc48253774a3284188dc68a497aa59d4e7ba90ab1c96760ae9",
    "visual-assets/v10_1/season-results/assets/OVL_SR_DANIEL_PHONE_V1.webp":"bd02b632e6fb01d83af98cf50cf1c644738a1cbc488c1fae7ba39083fa24b3a1",
    "visual-assets/v10_1/season-results/assets/OVL_SR_NIK_HAND_V1_1X.webp":"6d8dc385be64d0deb9218f217c042b8ec50a3ecab0aaf8ef8d2ab98f8a92c736",
    "visual-assets/v10_1/season-results/assets/OVL_SR_NIK_HAND_V1_2X.webp":"80417b11c23b06b911b01c0f3c802bcf5cc7ad519a815522f9f652eea1e1def2",
    "visual-assets/v10_1/season-results/assets/OVL_SR_NIK_PHONE_V1.webp":"b49c2e29e327d4cf5c747f64fa4ae18df31ee001c5c297febe08a03a77850bcb",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V2_480.webp":"8a5de0e115201c4510d684093122e63156d801bbe01f12165baa66378253ed2a",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V2_960.webp":"08eedb7acbd087c39dd767579b31fd1d121a732d42b56650e74e6fe84760c7fd",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V2_1920.webp":"5a8922474e840816782fadc531be3f3763cc7fac38ca23186b25f607d9eb0f08",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V2_3840.webp":"ffd51c8ce1a6d2cce6aea29c7ca515ff5f31217d193f448d3d74f0edca84f90b",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V2_480.webp":"9964a3f13d7705d7a798794e58838c9cd4395077f340b983d39c77519f67b6b3",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V2_960.webp":"05baba7fd092da3b8c77d9afd37f82a480a5f3394e24f986a0d45d1cb84d8415",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V2_1920.webp":"71c37edaefc0dd3d20085d7d30c50a8a4f63d246c8e5237dd0288e8a3ee637fe",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V2_3840.webp":"1f52478bf22fde2d07ca2828f38ae7c2d69a9114c6e3a170752829c254d4fbd4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V2_480.webp":"7ecfef6cd984e4f9e8b2ce680d68caa72c5193febf3b01e37f6666993a32942c",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V2_960.webp":"b9093ab7e8ae3daa3251d88a99305c2a7a592ba9d3d8c42b782679dd4828b880",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V2_1920.webp":"9be2f90620d00aa0ff046a34eb30be174eacb0a7a39cabb20e7bba63530d6a12",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V2_3840.webp":"7395ea62ffe2e4d3294e1a7628679b8f458e6801895d8ec875458e9bd8a19be0",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V2_480.webp":"436b9c8d81a4f36f80a12ac4c03279464e7bf1f3c9ecb175a5ec5475fb560379",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V2_960.webp":"c8bc57678ef20715e16c50da89d3c3c0ad4dc9c3b81d7c562914f3d96cf3b563",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V2_1920.webp":"4dbb4fee70fd6f8930cfe8653878591d0f295b12c22de92417df6334ac32e295",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V2_3840.webp":"bf9f9e1d77adca7594884c60f5d0aca77710d0da3c2f82a13e7e32df8507e2a9",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V1.webp":"adbf6ee3214a535b2d96cd12bd40110178ecae0e01cf53cd5eb17dde646e3807",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V2_480.webp":"0d0a949a8b8cb9f1872a000d9f8eb63dd96a6d4a515e5d8cb861741c9fed3ee8",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V2_960.webp":"73801e04bc0cabb7e2268facefa530993e53d608c597c688fe88c575edd2c6bc",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V2_1920.webp":"6bcef865ae294623ed41b865f0125b788fb30e847ae7700d47c00165e4173fca",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V2_3840.webp":"6c96f4601ba6ee09f681d93c0a0725708ac9ed4ffcc6da6b35759efd13ed8282",

    "visual-assets/v10_1/career-statistics/assets/ENV_CS_PLATE_V1_1X.webp":"77759cb0ff818bb674ae45f5431f6e5976b3724de98923f47521b0f59fcec352",
    "visual-assets/v10_1/career-statistics/assets/ENV_CS_PLATE_V1_2X.webp":"740e753cd4a6360a42658f5a1cd7c70ba848c05ed580a906f0333ecbd29149b9",
    "visual-assets/v10_1/career-statistics/assets/OVL_CS_DANIEL_CROSSED_ARMS_V1_1X.webp":"a9bf051efc756f37fff4b2836f3f67a2f205e12054779e633f8c0cba4708fbb1",
    "visual-assets/v10_1/career-statistics/assets/OVL_CS_DANIEL_CROSSED_ARMS_V1_2X.webp":"0f4802b0aa50f6f932d2ed18a49b90decb567dfb7d4f9abd73c52e23c52a992d",
    "visual-assets/v10_1/career-statistics/assets/OVL_CS_DANIEL_CROSSED_ARMS_V1_RIM_1X.webp":"e51ce1190a73458dfab2c51e8663834be8e1ff831e8e915c9e3061fea732775a",
    "visual-assets/v10_1/career-statistics/assets/OVL_CS_DANIEL_CROSSED_ARMS_V1_RIM_2X.webp":"a64f2bfebadef2966c59b1f598d0d5abe955888aa5b22c6c17116ee04c936148",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V2_480.webp":"a58df0fab83e2c777c81498d511046b4ba50754965e693f82ddf4dae44299b01",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V2_960.webp":"06b707f708e5eb58dd661261478078c97455ae13051a883ed233f9dcf2774a71",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V2_1920.webp":"6805859a771c0433f5bad7fcc47adec46805051f78fab8b81c3a02bec7e6cd5e",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V2_3840.webp":"615f4a8b7a2ed0a22a4c234682e98b7ee326c01f4bd760fe2289c0b97b1c1991",
    "visual-assets/v10_1/shared/trophies/TRO_CONTINENTAL_V1_512.webp":"15f47694e512f5f1555f3f1b919b0ab0203edd8544cd65b249c98277a28c2175",
    "visual-assets/v10_1/shared/trophies/TRO_CONTINENTAL_V1_1536.webp":"ab2cebbb5913bbe4ac39c4117c86a8f2261a8c23dfbaa5a5a79c886e0f5e760a",
    "visual-assets/v10_1/shared/trophies/TRO_DOMESTIC_CUP_V1_512.webp":"78280e1c2ef82e1945d029f5bccb537c28670fbb92ae19a662fd3611af377d08",
    // r80 Europa League trophy (Team V HO-034, factory/v1-wtt5ye b6928ba4) and the CONNECT PLAYERS title (HO-033).
    "visual-assets/v10_1/shared/trophies/TRO_EUROPA_V1_512.webp":"8dd3147c1100ece7289ab7569a1cbbd20d823193c8ee255eb63cf91fb73d2030",
    "visual-assets/v10_1/shared/trophies/TRO_EUROPA_V1_1536.webp":"9bdfbee3a11c2d725ec477601e58050da5e955d4805eadeff14a1cdf408069c7",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V2_480.webp":"492ee6110c62fa8bc616638855d47f4682ea11b06af1c2d611c75e1b330843d5",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V2_960.webp":"73be40e929d82541f4956dd022b6a0da567d196d159de4f704f20c0258f185d5",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V2_1920.webp":"a778c761aba635d62aaebf5d80f11cdcb4c878f8d1fb6c1e436e5b896e296144",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V2_3840.webp":"fd93dce4143d4c315c8ac29ba79ea06ecdc432df0a264cddf0b9a56fc41c179f",
    "visual-assets/v10_1/shared/trophies/TRO_DOMESTIC_CUP_V1_1536.webp":"7c34ab65edc761bdea2f34a0b562c5c6296bf224be46ab82dad3ba58d49f1c34",
    "visual-assets/v10_1/shared/trophies/TRO_LEAGUE_TITLE_V1_512.webp":"39c65012fa627c67371fa5676a6d696a81dbb54b80621730d83b2b15ae5b6796",
    "visual-assets/v10_1/shared/trophies/TRO_LEAGUE_TITLE_V1_1536.webp":"863b4a6352de12bfa8e5e3965331b179e5f1890d5f242451088e152ef6f8ac57",
    "visual-assets/v10_1/shared/trophies/TRO_SHOWDOWN_CHAMPION_V1_512.webp":"c3ba71260b758a1a437d32a73fe44d367f05d177a0687468cf28fdb25172bad5",
    "visual-assets/v10_1/shared/trophies/TRO_SHOWDOWN_CHAMPION_V1_1536.webp":"78aade32ab68277c696c93c0a0db965e2b0073349ba95a04b97863997a5bcce1",
    "visual-assets/v10_1/trophy-room/assets/ENV_TR_PHONE_V1.webp":"40eaa9d2ef35dacca131285f4b3a83dcf5556927ff82e6e92dda732daa780fda",
    "visual-assets/v10_1/trophy-room/assets/ENV_TR_PLATE_V1_1X.webp":"abfbcb1884700ee0cddbfb0cbe4384dd31164745ab388d30f8f6128e67260b70",
    "visual-assets/v10_1/trophy-room/assets/ENV_TR_PLATE_V1_2X.webp":"a2c6badc9148094d880ab671e4b35298fe7d5cc65ecc9875f0228b151455f8cc",
    "visual-assets/v10_1/trophy-room/assets/OVL_TR_DANIEL_PHONE_V1.webp":"ba883f14116d1257ba8876fd18b92847b7955536e31c6e3154b743089036d7d6",
    "visual-assets/v10_1/trophy-room/assets/OVL_TR_NIK_PHONE_V1.webp":"850352f3eb1db2f79c0ba8e5df447cde9b5a3371e7fa29e14dee1e3e989e3959",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V2_480.webp":"49e0178b0128d431fd8a2104ea00f9ca69612219dbe47546d8b84c2a2108d43b",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V2_960.webp":"6ceceb76590eae3cad5a495894e5a18639fb88bb560397446d3c8eee9c08eccc",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V2_1920.webp":"2fef444748d61e3db6f471d395a82080d8fea98c34b56e2ad6dec6944d116344",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V2_3840.webp":"d9554a6378676bb5f823e52994f55f0f3d61d05963eb97167e230e40ef22caee",
    // job 25: Team V Home (5e05a1f)
    "visual-assets/v10_1/home/assets/ENV_HOME_PLATE_V1_1X.webp":"3c35391805507bf8910f36f98147cd8383e4944eeb999021661d6d7030d30c39",
    "visual-assets/v10_1/home/assets/ENV_HOME_PLATE_V1_2X.webp":"aed61ed9d6e10cbaead7251539e188101bc1371d83639b2ab6953dae875274f9",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V1.webp":"d72524228798c02bd9c22750da3743099768a80b3ef904a21d8243a1f6dccda6",
    // HO-005 (V-243, factory 2daf437): phone overlays without the ghost coat
    "visual-assets/v10_1/home/assets/OVL_HOME_DANIEL_PHONE_V2.webp":"9c2bde331c0025b69d9122b0dc8e76200b914e2d10dc4e1f476525562f825193",
    "visual-assets/v10_1/home/assets/OVL_HOME_NIK_PHONE_V2.webp":"8b65513283e570a8a66a6de8762369f33354d751764e2dbf71f715338bddf374",
    // r90 W8: half-size copies of the Home pictures (same art, resized; picked by srcset/sizes in js/homeScreensV10.js).
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V1_640W.webp":"dbf609b9c826e36ad277b74d1bd3f810b7b18a4d3808bfc3274d02d969304729",
    "visual-assets/v10_1/shared/trophies/TRO_LEAGUE_TITLE_V1_512_170W.webp":"f1cc7d72e6eac28e48fa7989c272c20729a79512ad09b77e70f70f2d161ca885",
    // job 26 (Start/Join, League wheel, Club packs): Team V 5e05a1f, unchanged
    "visual-assets/v10_1/club/assets/ENV_CLUB_PHONE_V1.webp":"b31092d3eac35a9851d9c51406dd0cf7972e2dd9a5a8adb83c78d4a27497ba2a",
    "visual-assets/v10_1/club/assets/ENV_CLUB_PLATE_V1_1X.webp":"398e74faeb18ab2df655122fa0f78e9737aad4c1eff1ba16d019a305f275c255",
    "visual-assets/v10_1/club/assets/ENV_CLUB_PLATE_V1_2X.webp":"fed849bbb2c9f239ae1561f57eb5b145e0e33a518fb7bfd0e424691c00cfd6ca",
    // job 34 (Club Assignment hand and seam overlays): Team V 5e05a1f, unchanged
    "visual-assets/v10_1/club/assets/OVL_CLUB_DANIEL_SIDE_HAND_V1_1X.webp":"8cf447697e04040380835f6a30ef4d53260e4f7961cab270ca1581862127c5e4",
    "visual-assets/v10_1/club/assets/OVL_CLUB_DANIEL_SIDE_HAND_V1_2X.webp":"fbfedd9e8d0ad7e897c15a3be5b705ecc3dacf4999e09129752df4888deff401",
    "visual-assets/v10_1/club/assets/OVL_CLUB_DANIEL_TOP_HAND_V1_1X.webp":"37a25414eb5127375b4a935c5cbba2940a0caf6ecb92e1e0317a17708092621f",
    "visual-assets/v10_1/club/assets/OVL_CLUB_DANIEL_TOP_HAND_V1_2X.webp":"bcf8d24932a09082f291dd95ebb718c97c104379ab7a1f61c9bfc197f18201f8",
    "visual-assets/v10_1/club/assets/OVL_CLUB_HAND_CONTACTS_V1_1X.webp":"6c00713b7e5dec204635375345f696071dd9534f18f578ca99ecfa668475861d",
    "visual-assets/v10_1/club/assets/OVL_CLUB_HAND_CONTACTS_V1_2X.webp":"d8a64e75d6333f0696de3777f313ffb40b6be609f9636f242b84429dc7a6ca8b",
    "visual-assets/v10_1/club/assets/OVL_CLUB_HAND_CORES_V1_1X.webp":"5bdbf18b8900bb9d6c080a9ac6fc2b42fdb417ab5af36112af68127cba134a9e",
    "visual-assets/v10_1/club/assets/OVL_CLUB_HAND_CORES_V1_2X.webp":"6b71c92e3fc17a06f5f0197536e0c4342afa229fdfaef32e12cddb4de59b8bb0",
    "visual-assets/v10_1/club/assets/OVL_CLUB_NIK_SIDE_HAND_V1_1X.webp":"fe33377f87fabd6bd268a09c1c4df2e0e17a61fc7f3efbb4750d381b9f1f1b0d",
    "visual-assets/v10_1/club/assets/OVL_CLUB_NIK_SIDE_HAND_V1_2X.webp":"bc23936920cca3332ce6e3c2f2651ff4754b4f2813262b52f88a3c41a99dac0a",
    "visual-assets/v10_1/club/assets/OVL_CLUB_NIK_TOP_HAND_V1_1X.webp":"cccde87a5cd3f90f63bfb9c760cd3d2d029c71d049019a72dfe9576e711059aa",
    "visual-assets/v10_1/club/assets/OVL_CLUB_NIK_TOP_HAND_V1_2X.webp":"8d538cfddfa18b5bd4ed5b5ce906e0dfcbfa563254a892563d98700143a9f480",
    "visual-assets/v10_1/club/assets/OVL_CLUB_SEAM_MENDS_V1_1X.webp":"e6e319db851454ffeda0575cf200ab57f01f5e3c0ac899a31ec3d38aa5440de4",
    "visual-assets/v10_1/club/assets/OVL_CLUB_SEAM_MENDS_V1_2X.webp":"eeb99a2738616e634bf96795209d810f7ac6474556318b2e1975dcaafea9e9a1",
    "visual-assets/v10_1/league/assets/ENV_LEAGUE_PHONE_V1.webp":"b0eecfe1a5d4f79e847170a787f5c8805b0630b0508732fd19302fdd66804a0b",
    "visual-assets/v10_1/league/assets/ENV_LEAGUE_PLATE_V1_1X.webp":"d9fd67a604ed9e2a1e9dd202826c664aed22061fa53b127a6a6b8cd50060fae9",
    "visual-assets/v10_1/league/assets/ENV_LEAGUE_PLATE_V1_2X.webp":"fcb07fa4c01b07ef86b238d07d7584e476ba3e780bb76ac561cb0167661057b4",
    "visual-assets/v10_1/league/assets/OVL_LEAGUE_DANIEL_PHONE_V1.webp":"0748bd50eed0b6f9267a2368977f43f4706b0692daf642c2f6dddc51708c734f",
    "visual-assets/v10_1/league/assets/OVL_LEAGUE_NIK_PHONE_V1.webp":"c6001bdc93978e24914bdc08f95674d4ecd4d52ccb7dc3ed82846d02fff057b3",
    "visual-assets/v10_1/shared/art/wheel/WHEEL_RIM_V1.webp":"cbc0328e9f8fa03e697e4825a0c5eea24d669faadaf2aa3bc674646290047878",
    "visual-assets/v10_1/start-join/assets/ENV_SJ_PHONE_V1.webp":"b77f010b6b590705b9d031c9e3a00159f0677813d87c81ba2a8a601fb7141a55",
    "visual-assets/v10_1/start-join/assets/ENV_SJ_PLATE_V1_1X.webp":"69170e26033fc39d109a48eeb051f3b361a90d17bc0e462a8939b3b9fdb37bdc",
    "visual-assets/v10_1/start-join/assets/ENV_SJ_PLATE_V1_2X.webp":"d71bf0f4da18fd92b45727e1c1ae955d8bb83fc35c9c16bf9988c938425db003",
    "visual-assets/v10_1/start-join/assets/OVL_SJ_DANIEL_PHONE_V1.webp":"f5fdb5eedc90b83acd5225cc6b18078ddfcf9031c9b40128f91db3314c34a3cd",
    "visual-assets/v10_1/start-join/assets/OVL_SJ_NIK_PHONE_V1.webp":"7564a129eccae2bbaf1a6b5280f0073dbba5770190c2547ae245b1bb07dc5b75",
    // r78 phone marble: Team V's marble phone plate for the Rule Book (factory/v1-wtt5ye, byte-identical; the Settings one is gone, r100 B7)
    "visual-assets/v10_1/plates-v2/ENV_RULE_BOOK_PHONE_V2.webp":"f96fe2a45130a645ff23a8df9e442cd6b9f6109adc1ea95211ae0c6cc8c28ee1",
    "visual-assets/v10_1/plates-v2/ENV_CLUB_PHONE_V2.webp":"f1c490adad469e3f05dde6252b2f0455a11c468b3240f8d6dfebd34146b0c587",
    "visual-assets/v10_1/plates-v2/ENV_CONNECT_PLAYERS_PHONE_V2.webp":"732622aff75137caa540a00067df4350ddf656524bcfb0fbfefe92301ff1c3c5",
    "visual-assets/v10_1/plates-v2/ENV_FINAL_WINNER_PHONE_V2.webp":"88fbfc43316dc1e0fbff0f33b19492c7d08a513570c7c4c2252c982cb40894ee",
    "visual-assets/v10_1/plates-v2/ENV_HOME_PHONE_V2.webp":"cd4b34aabebfb465a3a9c06bf60393c4759cbbd59ebc67717a68960baec7535c",
    "visual-assets/v10_1/plates-v2/ENV_LEGACY_PHONE_V2.webp":"bfead87a57094e6f9cd91f298a75a16b11dd8a366ac04a3f47eb86d6482cef5e",
    "visual-assets/v10_1/plates-v2/ENV_SEASON_RESULTS_PHONE_V2.webp":"ed01d6eb56ced42b1488ff37c88d1d28958b567522432ba3e238b89d0e0d3165",
    "visual-assets/v10_1/plates-v2/ENV_STATISTICS_PHONE_V2.webp":"f7c92fa6efbb3479269ae11813062317945fe408011ac0974dbd2b2d767f8888",
    "visual-assets/v10_1/plates-v2/ENV_TRANSFER_PHONE_V2.webp":"a9018f31d4b4e29323638833ceb813361e60b616f1210b8fd5fa749e7358c325",
    "visual-assets/v10_1/plates-v3/ENV_RIVALRY_PHONE_V3.webp":"c73f720b9d5bb7f594651049e7ba37520b3a27d8a2c655c2dd25a7c3fd85deca",
    "visual-assets/v10_1/plates-v3/ENV_STANDINGS_PHONE_V3.webp":"4650eb4249225ca7f0d78e296f785773aebbe44a5ea14f3623f6ec9eac35211c",
    "visual-assets/v10_1/plates-v3/ENV_TROPHY_ROOM_PHONE_V3.webp":"c28f11124a9a4558b40299f86d9f7f34df37bd47c6576dc1addc05ec17a07504",
    "visual-assets/v10_1/plates-v5/ENV_LEAGUE_PHONE_V5.webp":"b29a53eae630ae198866f1ae59ea6b933f88ba94175b904154365b43df983c75",
    // r86 HO-044: Team V's 9:20 tall phone League plate (PR #1056, byte-identical)
    "visual-assets/v10_1/plates-v5/ENV_LEAGUE_PHONE_TALL_V5.webp":"ba95dad70a228f546bc8c073f0344cec564ec8be8e232eff90e84346e2de82a6",
    "visual-assets/v10_1/shared/plates/ENV_SYS_PLATE_V1_1X.webp":"0342875dca95999886d5bd0b81daf1aca4a86d0b95bb738e2f6cc4548365a2b8",
    "visual-assets/v10_1/shared/plates/ENV_SYS_PLATE_V1_2X.webp":"005420e4c40d42fbe34d7a66ff7e5428cd3b58b15587ad9ca7ef438b2105b9fd",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V1.webp":"a35299752e9d3cfcc44b21ff882ac7fdd81b727af78002c5ce5d76459b29e322",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V2_480.webp":"b95f97b9f3cdabc9824bac8566d416145e55df3f9ac30a5b0ec4a04791cf6ca4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V2_960.webp":"6bb7cabdc7dca0006dc46f5b05165e353eef5afdb9e565b2cdf252d82b1ab35e",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V2_1920.webp":"78ec9b7fc62fc6c07732c18a5c0541b71ea122956a0030bbebf4f78b1e0d970b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V2_3840.webp":"abe1adeb700677e9c6da1d201f060cb6a376413f55935c0c5c035a0445565afa",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V1.webp":"5624230fbfa10a80a144a730970de12a7510c5f9e71c53f2e59e315eed57daad",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V2_480.webp":"66651c584b091c456d0b85e359a7c72236a3358cf642d58c8ef604ddbcd9b4f1",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V2_960.webp":"f111b21bc4db4489ccedaf84de7a111f8ab63e54382a37c7e7b46df49ab594c7",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V2_1920.webp":"a42765c1f946a7cbda42737f224d4778260f333e75aab201381d6b0d1739d18b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V2_3840.webp":"05c76ad422c2a9fa124c6b53d10e3d93833ddc2e342da5d0f8317f0fa58acd9d",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V1.webp":"c4ad45bc0e39c2c38f3257a47e41e1bff657f672a4345a45cf1fb7ed9481dd44",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V2_480.webp":"704e95dad0396ce51f9903757f0029d530f6667ae1a8fbddd4038a9af48ca8d0",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V2_960.webp":"3341d5ff00de9569f772c704a516a52d81197dff233bd123b0d17f0cbf70965a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V2_1920.webp":"b22d6f9bf94e91fc2a36ca33706d4b5ec128bf5f145e431669a2c4487681949e",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V2_3840.webp":"44a0b06a99611960df683656a11d6129511c0ee739fff05a772f76ea1b7539e6",
    // Job 27: Transfer War (tr2/slice-02-plate, Team V 5e05a1f).
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V2_480.webp":"a73a62485c52d482916228d99280fe70e6c2fef91fc676686b0f465759f23b57",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V2_960.webp":"d40abf2d4f45ad9f6e831526fdd116a61049bb9d924d3815c7d76e2b7b34d0fe",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V2_1920.webp":"349af044418b7473f73439b0370a646065269ba1c90e2c5e4114dee60ed0c9c6",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V2_3840.webp":"cd04c11532a03e26cc54548ba6d88ec2082eabfbd256a8dec83115fdd8d48730",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/DER_TR2_PLATE_G_GLASS_C_V1.webp":"f32d2be2da963daf45342a7478dd439d3e8f19c2349cf3bd435d642bf6405925",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/ENV_TR2_PLATE_G_LOCKED_V1_1672.webp":"fc982425ed87ed54ccf4d8da1daa3a8530b026a17beb2d7bc4e4262ac967e494",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/ENV_TR2_PLATE_G_LOCKED_V1_3344.webp":"bde994738d4ad3dd78c2cfa05621b780772150e1406304e33175d11916bd0443",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/OVL_NIK_FINGERTIP_V1_1672.png":"09aa42ae27b63157cd89ce61ed75515b48b5c219f5828e27ca2b8b15f6b3cd50",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/OVL_NIK_FINGERTIP_V1_3344.png":"36ebfa43f2a1717be42f8a3e5dc708d1455de5fda4ea1be6f33ac42cd2fa136d",
    "visual-assets/v10_1/legacy/assets/ENV_LG_PHONE_V1.webp":"53832e23888504219270897b8c43ff165fca63d26d25e6d023220ee5c416fda1",
    "visual-assets/v10_1/legacy/assets/ENV_LG_PLATE_V1_1X.webp":"23a0ca4d5754484ed398b484563dd39f06ef889f177cd40cd6c155513aa5c200",
    "visual-assets/v10_1/legacy/assets/ENV_LG_PLATE_V1_2X.webp":"8717d782eb337b4f77f7596a76c36b0ab461a9bc319a8cc149d16d51a7a039a1",
    "visual-assets/v10_1/legacy/assets/OVL_LG_DANIEL_FOREGROUND_V1_1X.webp":"2a8218f98608a66fc678cca2c606065637230094bba472a639abecef05b92a32",
    "visual-assets/v10_1/legacy/assets/OVL_LG_DANIEL_FOREGROUND_V1_2X.webp":"0aa338d5645323d5124d577fe00fb0f032cb5b0f2165059afdb350613a8cd2d6",
    "visual-assets/v10_1/legacy/assets/OVL_LG_DANIEL_FOREGROUND_V1_RIM_1X.webp":"c00563a759b047d94c62232f5775eb7d3dec22c2fde3b24133044171fc1c9cb3",
    "visual-assets/v10_1/legacy/assets/OVL_LG_DANIEL_FOREGROUND_V1_RIM_2X.webp":"bc136cf0dc2bcdb7c3932d4299b9a9fe690c8ecd4234ba64b8df3df76ff994aa",
    "visual-assets/v10_1/legacy/assets/OVL_LG_NIK_FOREGROUND_V1_1X.webp":"c154b8a45e48fe51bb5d3a3bf6ea135f427111fde6746a080e1bd9947b0536a4",
    "visual-assets/v10_1/legacy/assets/OVL_LG_NIK_FOREGROUND_V1_2X.webp":"b2439733700498ea51129509efda96ce5d7f5c0f1416a9ccab9dbe47d6d44e0e",
    "visual-assets/v10_1/legacy/assets/OVL_LG_NIK_FOREGROUND_V1_RIM_1X.webp":"6fdfde884721c092c8ab5409b2a9121a9de0168f766529495c6dbef80f452019",
    "visual-assets/v10_1/legacy/assets/OVL_LG_NIK_FOREGROUND_V1_RIM_2X.webp":"633993683aa5a1eba32a8587520df3edcc5751d85f3fe449b961c1b026e5d777",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V1.webp":"e480352898b4e30aa42817e005cf3f46ca66fc5716aec9926231d58e82d5f7f6",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V2_480.webp":"7df088b3478c36c1f560cf69622260a4ebe52c0197af0e8fe90ade4d87ef429d",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V2_960.webp":"71598dc23f6a9121e2c839d55ba744eb007e77c0246318d1500e27d763581777",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V2_1920.webp":"977690ed96dd692186397e326bfa5f07cf8968485a7340b47aff319b858bf83e",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V2_3840.webp":"763605fb8fc17be5c8488cfdbafbf8d9b798dece9c89e5b776189a6ec402292f",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PHONE_V1.webp":"e6ed2862c6afd5861cd2962b856c2e41b0e7499848bf98d19fb017e8968572d0",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PLATE_V1_1X.webp":"c207d7a0dce3bc176b1b88b8903ab35bf772acf71c5b30ca4ef92be88e6f4c0c",
    "visual-assets/v10_1/rivalry-statistics/assets/ENV_RV_PLATE_V1_2X.webp":"a599c8e67e8b1c68add7d71a7425b9ddfacc11fb67a420e59624b661e3fca98f",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_PHONE_V1.webp":"5fef27e91d3565f6e69f32facff8039589094d7325afb289bf3d753a546a8bf6",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_POINT_V1_1X.webp":"5b881ad882763c80513b985736f8c9902141b7327274e0f5bb8ed32109579c6e",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_POINT_V1_2X.webp":"8a5a288f8c53865fa5440045ae5fe8fb081c9fea3e20958e17bc94de28495cc6",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_POINT_V1_RIM_1X.webp":"1183b32b82432fe82d0bac42bce482501f2ed79a6ce2c922fa138c6e8d7de7e6",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_DANIEL_POINT_V1_RIM_2X.webp":"fb552f49c53d3c71ec9d692490dbb4ffc5ce18baa264320b5a014c6b7df89417",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_ARMS_V1_1X.webp":"4e93248b05ba8007457d4cc3fbb125f251b3a97068886f1eaa7010586a775def",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_ARMS_V1_2X.webp":"9f479931019b6c425b640704d34efcb4bca4f81c215420c2c0033ec19ae0ef86",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_ARMS_V1_RIM_1X.webp":"8a1d6dfcef90da8dbae441383213692483e92291de98aaca5bf9da3480ff00dd",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_ARMS_V1_RIM_2X.webp":"474affc7f39d8239b24c8df81b09f6afd9a7568762588a1ae8375d7f122a0d2f",
    "visual-assets/v10_1/rivalry-statistics/assets/OVL_RV_NIK_PHONE_V1.webp":"9791dbb9ab97188cce419c0543302e2e36ba53da717a141e757febc00e48282d",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V2_480.webp":"34f10b5d1a3d42dacfdda196fd4b33acce7c842e3c364d60be5212d04deaf1ed",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V2_960.webp":"b1884abe8b06577760e2ad33f6a54c755cf04f1a7e9e44ad6e61b402cac8555c",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V2_1920.webp":"ddd6d62e4b9e1b0ae8c036321f0b27cd142534979c8cddb5effa26cd0ea01b03",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V2_3840.webp":"034a0d5ef0214bf0f0c8b5f8ddfcc5dc1affdf61eac5ee63a2c9e0ffba82bee2",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V2_480.webp":"0582d484298012903fd22747d1661ec4373ddb40527780ea4f9b0f104e2866bf",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V2_960.webp":"f6a08976080c6f1f43419918e6df4d904b727280ca2adee8aa7294a7d55f1f46",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V2_1920.webp":"9eeff4e6fca3ea420ea5e84beac3ed6e0eb71669068f0e573e7f9ff0c7ec5711",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V2_3840.webp":"6c1b568b9d8284dc445e98c0a3a3234cfb1de02b19d7cf8b221ff477a946cecf",
    // r78 release: the r77 shell still draws these phone images. It runs (from its own cache) on every installed phone until
    // the r78 worker takes over on Home, and it is the rollback copy afterwards, so they stay deployed for one release.
    // r78's own code no longer uses them; remove them in r79, once r78 is the retained previous runtime.
    "visual-assets/v10_1/career-statistics/assets/ENV_CS_PHONE_V1.webp":"6d1610bba1d480681ef5191ac78b9bf8f6f579e3931f26e444985d65e8d582fa",
    "visual-assets/v10_1/club/assets/OVL_CLUB_DANIEL_PHONE_V1.webp":"6836d6b85c87fdc0d73e18d106b1a6bf98c102d1f8e0fe5eacdb81c7bf95dc2d",
    "visual-assets/v10_1/club/assets/OVL_CLUB_NIK_PHONE_V1.webp":"2f509a89aa6485eac3ae8f7892dfb2c79e7733bed066eb3371dec9a2aa9c28bc",
    "visual-assets/v10_1/home/assets/ENV_HOME_PHONE_V1.webp":"55b4c840aad140b95db47bf9a733c1c21c1aaceb25b539a367c5f6ffcb37453e",
    "visual-assets/v10_1/legacy/assets/OVL_LG_DANIEL_PHONE_V1.webp":"92d7f3f1be8d5e343a828e58e9e363b1ac8e8b01271c3c9bac6c46d72882b9f8",
    "visual-assets/v10_1/legacy/assets/OVL_LG_NIK_PHONE_V1.webp":"b3c343ea60650b7eb0a238c528cf85b5239c1bf166f8b939059c6c907d696f1a",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/ENV_TRANSFER_PHONE_V1.webp":"0effe0edb3159888b4417201ffafa806a3435a1f94cf2630408b7b96dd3b6bd1",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/OVL_TRANSFER_DANIEL_PHONE_V2.webp":"739359106c586b8e98640290c5091b97008550f4bebad4919eabde3c0c9c1086",
    "visual-assets/v10_1/tr2/slice-02-plate/assets/OVL_TRANSFER_NIK_PHONE_V2.webp":"d0d59dddf6988f0b24394d2363c30f15445f68dea3840fc4247dbf23ee826316",
    // r87 test gaps (2026-10-31): F9c had not run since r78, so these r84-r87 images were never listed. Pinned at gameplay/r87 73713d75; RR_HAND (r87-only, never shipped) re-pinned at 45c01a72.
    "visual-assets/v10_1/plates-v2/ENV_CLUB_PLATE_V2_1X.webp":"2a9b7b56dc0760ab17ba419676c45cbdd0e94d9601a9ffc32faa52b28ef1fd3c",
    "visual-assets/v10_1/plates-v2/ENV_CLUB_PLATE_V2_2X.webp":"5762425e970db318445d1d54934a69227948387e60d3ccad9744176e5e6ee0f8",
    "visual-assets/v10_1/plates-v2/ENV_CONNECT_PLAYERS_PLATE_V2_1X.webp":"1962b2933408c959ad07ecf9ef9bf8350e52e69bb9c49c223a59531aa6719d59",
    "visual-assets/v10_1/plates-v2/ENV_CONNECT_PLAYERS_PLATE_V2_2X.webp":"2595ee275b6a2ea8258a07bbaddb4caf5504f50994bfe1849d097aa6b30b7306",
    "visual-assets/v10_1/plates-v2/ENV_FINAL_WINNER_PLATE_V2_1X.webp":"89e785b5c8ff03d2eeaed58a71163daf6fd6d3ef45fbdee053fdb3352ff60153",
    "visual-assets/v10_1/plates-v2/ENV_FINAL_WINNER_PLATE_V2_2X.webp":"f1ba8d0f1c4feba538d2863f56701794c590aacc95c074921cce226054c153f8",
    "visual-assets/v10_1/plates-v2/ENV_HOME_PLATE_V2_1X.webp":"ac069f0612bc6f36f5938f217385638ae36663d650e54f8c7b988159c8634b2a",
    "visual-assets/v10_1/plates-v2/ENV_HOME_PLATE_V2_2X.webp":"58e3f15d3c7a802a1dfe6c3e6eed309e6c0f2e089f2ed8eb2235a9b27d6f00e1",
    // HO-068 (2026-11-09): Team V's handcrafted V2 office room (Transfer War), archive room (Trophy Room, Legacy) and slab
    // (Settings, Rule Book; ENV_SLAB_HC_1X / ENV_SLAB_PHONE_HC renamed _V1 for F9c, and a 590W cut of the phone slab made
    // here for Light or Save-Data, since the set has none), claude/project-thread-kxgun9 687598df6.
    // The plates-v2/v3 plates they replace stay as rollback.
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V2_1X.webp":"aa296ae5b206e42f8317c133ff2d2d7c8f1ca6a4f0c5a670b193a9cc8f3b8aa9",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V2_2X.webp":"f0e395ee4705950485e067f9850032d90ac246c95f62904d77db77ea4ccad75c",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V2_1920.webp":"e567404e8fb8420c7ce6ae4f2d8d0cdbc2414c8e46e9a92fb616341eefa3bff1",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PHONE_HC_V2.webp":"ca81f0f88015c53fa03b3854756efcffd4840ba8b8e36fc1269397f41564be06",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PHONE_HC_V2_590W.webp":"4d53f6dfadad65f334d753352e6a5e6c03b9d32f3700fe6aeeaac61b1c3359de",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V2_1X.webp":"445321a35c63f7145c29eefd5d5868b6988427420b33f10b6806592d1615e280",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V2_2X.webp":"590cd8025b971200f860ced27ff050e68d271c7e266556902249973b1fb3c7a5",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V2_1920.webp":"6964feb2d8b177acb35783c0fa9d1c8dd134f73c16f911dd4578ba0cf79cffbf",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PHONE_HC_V2.webp":"03867ffa3e292915085ed13353b0f2e21598473eb3baaee291afbb9770837cb2",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PHONE_HC_V2_590W.webp":"a09a57eaedf0824a27cce8b353d477f05fd39e3f3a37574494d641ca14f29201",
    "visual-assets/v10_1/plates-hc/ENV_SLAB_HC_V1_1X.webp":"ebed7be9406625bedd032967276a36ac8298f393bef00b9eb83ac0fefac61d22",
    // HO-077 (2026-11-13): Team V's 2X slab (claude/project-thread-6kfnkn d5eb5d1e, project-documents/hc-art/slab-2x) and its
    // 1920 cut (LANCZOS, WebP q90, art ledger R4).
    "visual-assets/v10_1/plates-hc/ENV_SLAB_HC_V1_2X.webp":"e79e977a48019e5a98771463fdda6b224c279b4945960ee8afd6f57abcc9093d",
    "visual-assets/v10_1/plates-hc/ENV_SLAB_HC_V1_1920.webp":"f954c7b869d54ef46f83ee2fd1088d41e9fcb6f0f00d7f8983eb8bc7362d862c",
    // r100 B7 (HO-174/178, Team V on claude/project-thread-ie3afv 8cc7a704a): the Wooden sign-in lounge behind the sign-in and
    // error screens (WebP q90 from Team V's 2X and phone files; 1X, 1920 and 590W are LANCZOS cuts). It replaces plates-v2 ENV_SETTINGS_*.
    "visual-assets/v10_1/plates-hc/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"8a0baad8e79bd3963536074a85010364de1c9759e8a0b8a738c1fd5e5ee670e0",
    "visual-assets/v10_1/plates-hc/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"4e2732deb347690313793c1ab75bdd043975b1b97fb12ed201dd9b7922d2430f",
    "visual-assets/v10_1/plates-hc/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"6baa9e99a4a78dde14c34d5a1ad3671553cc7cb72b3426fd8f98760ebe5f0ad5",
    "visual-assets/v10_1/plates-hc/ENV_SIGNIN_PHONE_HC_V1.webp":"03730d258d6f53270ca4588b26a042c65d6f21bd4e82c3c7429a9b999bb7ac1c",
    "visual-assets/v10_1/plates-hc/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"8986bb4d0f2e8eb7f4e175aeeac2240052db987438164218c7845705f82924c4",
    "visual-assets/v10_1/plates-hc/ENV_SLAB_PHONE_HC_V1.webp":"897f5639fe3ac3790594070d0fd55b121094bae70265c9bcc96e7038c152c78c",
    "visual-assets/v10_1/plates-hc/ENV_SLAB_PHONE_HC_V1_590W.webp":"774945d8dee301e6f147f943df9abea1ea3263444853256e6cdf7a8ef2b5ab11",
    "visual-assets/v10_1/plates-hc/TILE_SLAB_HC_V1_512.webp":"76cf5166df341e532ae707615c2daddd49ad8fa83b0db2ca018640658f083e71",
    // R99-01 clubhouse themes (Nik 2026-11-23): the Silver, Metallic Black, Premium Matte Black, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola and Turquoise copies of the rooms (tools/clubhouse-themes/build.py).
    "visual-assets/v10_1/plates-hc/silver/ENV_ARCHIVE_PHONE_HC_V3.webp":"bc9add05a92390a56d6ae0f2cefc530b618c17d7aa6fa681065986bfc62cd80c",
    "visual-assets/v10_1/plates-hc/silver/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"90c0b5584408ca885a454337e4220c0650f1c12ca58cdf6294a5ba30dd29a648",
    "visual-assets/v10_1/plates-hc/silver/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"719ea4c12251bad188e0aec1c0e81ac8ea821d6d39b65d3eabeea082542e4d04",
    "visual-assets/v10_1/plates-hc/silver/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"c9add45742cbf2dc4df7aa6a4b5c979bfceb8de772c5902e0ea8db77160e4243",
    "visual-assets/v10_1/plates-hc/silver/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"535a7a80ee32f5f68979ff5f9a45c72e6abc43e48e4067f619f3b19396433a64",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOARD_PHONE_HC_V3.webp":"a105aa70b4d84b8fed923947a7357d874a60f4433f461bea6486766ce33c5e10",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOARD_PHONE_HC_V3_590W.webp":"ab4e3fca653b7293d908e1bdd7eca828e429d110934a965efad35c08e9bd1965",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOARD_PLATE_HC_V3_1920.webp":"64d07d9b89f7707fbec819bfb231054c5db73c8cc063b626e6c3d46b106e9d91",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOARD_PLATE_HC_V3_1X.webp":"80481d51cb27955e9ce81064eab4084282187db0cdce61e414f13eca6a33e169",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOARD_PLATE_HC_V3_2X.webp":"02d0170e6d70e51f20963343a0597a5ecc6e911382761cdbf67a86bf7ed408e6",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V3.webp":"aa0a6f8a863cdac2216870a30aa77b8c980edb87cb22e1ed281fe701e2470805",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V3_590W.webp":"3eb7e81b6fe30637acca47f9aeb0cac43909c049367810bda25f5f4672764c7b",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V3_TALL.webp":"9aa1a8b24fefcfbffe1f0c77d24899a07f26df15b9db745ac4cc83beb9a3313b",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"d9dd2527742f8b09113685df68258389921db7c238eac1dcfc7a7726092a18c4",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V4.webp":"96f954e35d2b949d323ff9e9f35f2e2853f62937d563ba9ce85ad0b8d06d396b",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V4_590W.webp":"ba45e061b585e5033274f7c1320b2ee7841e2185ff4ebd5795adc6be0d8f6651",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V4_TALL.webp":"910847fc7d9b6d1a9edf7b9c67824ac26de810785fcdadcf18746e47b42a921e",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"45728ad61b1b3764f249a6a865b3b2095dc447fb0eff3c7cfc122864060ea5e2",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V3_1920.webp":"34f8f504010f74c047711f4ef547ccd1ed0280fc280cd631de5279a96ba43fda",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V3_1X.webp":"bf348bd4762936738e07cfd34d4ffe447938b666d75f3fb84f10dccd5184908c",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V3_2X.webp":"aff8b86aae3577d2bd353198d0c6c0a259037f0dbe72e73c4692131b836e44d1",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V4_1920.webp":"8e72f8e538766e31fd2335349e9a200e31e9c309c6c072f57f4a887e90784ea3",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V4_1X.webp":"63e7052f290c1f0a3e869b07f13d964881809cd272d8e36a2fc3d25bdde433d0",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V4_2X.webp":"e2508a6b9a6e969fb4f54d48950c51a4d415fcc9693189b8e56c5e465c795a78",
    "visual-assets/v10_1/plates-hc/silver/ENV_BOX_SIDEWAYS_HC_V4.webp":"3d3e0da9d1af7ab35bd2addd3ce273b645b5323553c824c854da4848d9103e15",
    "visual-assets/v10_1/plates-hc/silver/ENV_CLUB_PHONE_HC_V4.webp":"719d1fb5c988180afd6ffb135f6e63805eb92575a263d2d70afc23013bc51ba0",
    "visual-assets/v10_1/plates-hc/silver/ENV_CLUB_PLATE_HC_V3_1X.webp":"4c011aa78775e3961e3a8c4dc3a486ab32cbfb173cf1ed97e4547711008f6251",
    "visual-assets/v10_1/plates-hc/silver/ENV_CLUB_PLATE_HC_V3_2X.webp":"6f4e7787430c99fd95f74af8e50a318bbe81156fb1d765a1d8e9a9576ce79963",
    "visual-assets/v10_1/plates-hc/silver/ENV_CLUB_SIDEWAYS_HC_V4.webp":"b899b2482d516949dbdacb6848949598fbe54eadbe4a8545dc8001b57d02c4a2",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PHONE_HC_V3.webp":"fbfb65043ffd8dc63fa9622e51bb2d4b42ed68cd90c9aba1a55d69c5d84509b5",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PHONE_HC_V3_590W.webp":"57bf89168a21e77666e048008892d6a0663e2def3d356664cb4801f965288989",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PHONE_HC_V3_TALL.webp":"0fe99892c35b741426fc69b23ebed5ba3891e4c9498058eb126183aba63a914a",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PLATE_HC_V3_1920.webp":"91b2505f3b325c844e6a0a65dd4768da79307e3ab12d7dd5a6e14a58c6dd7df5",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PLATE_HC_V3_1X.webp":"b9077db142d5efabf1083b66d1f2e459ecb9390ab776770c13f2b143bc71f617",
    "visual-assets/v10_1/plates-hc/silver/ENV_COACHES_PLATE_HC_V3_2X.webp":"628b58c09d8fa7f50ca592041e333ac83b7fcb7c0d28670c7bfa59e2fbb451cf",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PHONE_HC_V3.webp":"f639515f60d3e00932fee064dc466ac70f679ff00fe4031428cffd009bbd3fbc",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PHONE_HC_V3_590W.webp":"88b6aaf308790b0a74f2fec5fef415c6c2194c2e0cf931b5716e6d01769246d2",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PHONE_HC_V3_TALL.webp":"2e0cbf77741dab3c45861f79837c28a80528fa8985d5a78bbd68064d3731c64b",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PLATE_HC_V3_1920.webp":"86ea9ccc4663e3701cde7f565d08f8f4e519d03f27c7d0acd28b70189588095c",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PLATE_HC_V3_1X.webp":"1c594fc8cb6f53fae6c59ead0ac95f6818254a4218772cbbcaf10c9539c3ee4f",
    "visual-assets/v10_1/plates-hc/silver/ENV_HALL_PLATE_HC_V3_2X.webp":"5065da1a5cb5ffba4c4f9be165c87cefd91bbf127d63a4808904a80b391d0c59",
    "visual-assets/v10_1/plates-hc/silver/ENV_HOME_PHONE_HC_V3.webp":"30b8210afd7b214c1358548750555995cc3c40caef8bc86a7a6752c024353526",
    "visual-assets/v10_1/plates-hc/silver/ENV_HOME_PHONE_HC_V3_590W.webp":"98b3f34445fa61a553d63362b504e428017b71c1a3eac5df12968ede9478c54e",
    "visual-assets/v10_1/plates-hc/silver/ENV_HOME_PLATE_HC_V3_1920.webp":"b43a150746a2af5c4ff267b97c5767bc92e943ac33186fc61f7c581c0a7f2238",
    "visual-assets/v10_1/plates-hc/silver/ENV_HOME_PLATE_HC_V3_1X.webp":"66e260a8c7d410ac53a86fed1eef9b593eca75b71d26cfe24f2704133a86da5f",
    "visual-assets/v10_1/plates-hc/silver/ENV_HOME_PLATE_HC_V3_2X.webp":"128bf43d91a7212dad6e8c4a5f685b5f8a5aebd4f4ab86d249d587a70d934150",
    "visual-assets/v10_1/plates-hc/silver/ENV_OFFICE_PHONE_HC_V3.webp":"8addf362cf461f744b1fc40d5aa774f12932e37753ef4e2fe4d1981014025a6e",
    "visual-assets/v10_1/plates-hc/silver/ENV_OFFICE_PHONE_HC_V3_590W.webp":"0cd10e452dc9b8a9d98ea150ba559629a7732ebea5f67c67ac0d8dacb70de1e2",
    "visual-assets/v10_1/plates-hc/silver/ENV_OFFICE_PLATE_HC_V3_1920.webp":"dc4028676e5aa20d7aea36c92a2c0ef95fab3f7cb4bbc65b0eb122d22f65ee92",
    "visual-assets/v10_1/plates-hc/silver/ENV_OFFICE_PLATE_HC_V3_1X.webp":"6eddcda9bb4b3660b969fb1241f57e4024d89cc38efc35817f991084694b5b54",
    "visual-assets/v10_1/plates-hc/silver/ENV_OFFICE_PLATE_HC_V3_2X.webp":"723ca50ecc369468817c911cd18d5bf622999425b213c1ccd6d4516425d2f2c1",
    "visual-assets/v10_1/plates-hc/silver/ENV_SIGNIN_PHONE_HC_V1.webp":"6f1e8be8c6d3140e4c3119e74fdc6327b0a5481ceed7d81cbcd178c6d7264ad6",
    "visual-assets/v10_1/plates-hc/silver/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"6a22cbc927e83970b463cc4b69c6c1fe8dbe0a9ad8e3afd3ef99e1f769e52c68",
    "visual-assets/v10_1/plates-hc/silver/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"263dcf5852290756e7da160bcf6e291eeb78edd84ae75b607bcfaf389d918117",
    "visual-assets/v10_1/plates-hc/silver/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"c81c1ed11d38cae99d77f6246728abfd23af036d39d4ddccc51c5ca0a6785a69",
    "visual-assets/v10_1/plates-hc/silver/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"65fbe790fda13ef8e0e7361696be3e3e6271df878447a2790aac28fbdb6c9cb9",
    "visual-assets/v10_1/plates-hc/silver/ENV_SLAB_HC_V1_1920.webp":"be496074f21d484c445a605e7e35a7ee5064f029934cb3c7caaef4f92a380ced",
    "visual-assets/v10_1/plates-hc/silver/ENV_SLAB_HC_V1_1X.webp":"7bd5ee7430aedd114d2a5752d9c11948172a6f330da88d401e44a57530b42cd8",
    "visual-assets/v10_1/plates-hc/silver/ENV_SLAB_HC_V1_2X.webp":"886fc609dd7b8e5facb7cf06cf2e6b950fb63690f0557fa8a0455899a97db6d3",
    "visual-assets/v10_1/plates-hc/silver/ENV_SLAB_PHONE_HC_V1.webp":"18d087a586d3a7781ff54ddb98697b3e2af8b74e9116658ae37f2f038d11a29c",
    "visual-assets/v10_1/plates-hc/silver/ENV_SLAB_PHONE_HC_V1_590W.webp":"65f5db32f5d06806f79a6f0ee61e5e091d15f82e05377e2744a4569e9ef6f1b6",
    "visual-assets/v10_1/plates-hc/silver/ENV_TUNNEL_PHONE_HC_V3.webp":"01a3dea06f48920e274b52b248645b2d6f13262c6f841038ae9b081ad161f299",
    "visual-assets/v10_1/plates-hc/silver/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"c8d85ca61ac5f9c37bca5f475131a1d93d252462234cef0e69f4aec75b41cd05",
    "visual-assets/v10_1/plates-hc/silver/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"b2127e8ac81ce0f042fb82d398317228141f104e0d4177aba3aadb64c33393ee",
    "visual-assets/v10_1/plates-hc/silver/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"08e424448303997c5d5ddf5baa3894b46732e4e7507c20276a9427f7cd801412",
    "visual-assets/v10_1/plates-hc/silver/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"a30fe9c22f8fe72f74adbf39fee0ed4b0e4341df9de2d11fea43b1d72f4cbc39",
    "visual-assets/v10_1/plates-hc/silver/TILE_SLAB_HC_V1_512.webp":"3a33de813b203c2cdbbbd30c52e734dc1310750c04a8cbcf35d489e0af4b09e9",
    "visual-assets/v10_1/plates-hc/black/ENV_ARCHIVE_PHONE_HC_V3.webp":"444a3666ff9226f283b58d714bddbd3d7f69969575d04ad99b5daf45e1d82a8e",
    "visual-assets/v10_1/plates-hc/black/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"b0177de26f0f8eefeca4332642650142c4901b844b298ad2b9a4bbad08b57329",
    "visual-assets/v10_1/plates-hc/black/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"1b751b413884bbd9d87fdef5ddc8912a950372b1a33d47231725a6bd85a73d04",
    "visual-assets/v10_1/plates-hc/black/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"53ee2adc3bf7e8e9a524915b4f5b3825359f298a0d120274da30526a19755698",
    "visual-assets/v10_1/plates-hc/black/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"bfc8616c82f9f374b02c57bd9bc28293126a3d5beed842dda6772e8798d1c404",
    "visual-assets/v10_1/plates-hc/black/ENV_BOARD_PHONE_HC_V3.webp":"e97596c68b75288aa526fb07961d894556c6ad25588201a569d61c730d394ef9",
    "visual-assets/v10_1/plates-hc/black/ENV_BOARD_PHONE_HC_V3_590W.webp":"6b4580ddb342aaee9f40f028ea17db1acbe9449cb3bf74e0cb01c5bbfbb62670",
    "visual-assets/v10_1/plates-hc/black/ENV_BOARD_PLATE_HC_V3_1920.webp":"19d04ce90830984c7f69eceed472807fa76fd259e4ad997e01131c8ac7a42b66",
    "visual-assets/v10_1/plates-hc/black/ENV_BOARD_PLATE_HC_V3_1X.webp":"51792d20b440bb01d7283050dca78fc49c22dfd56fd612ff340676808b94651f",
    "visual-assets/v10_1/plates-hc/black/ENV_BOARD_PLATE_HC_V3_2X.webp":"f60e5314cbcd4f479ba5e404589a359121b513d32f862b272d9ebbf6f7a0990b",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V3.webp":"2e81f645038930641dd93e625b04bf46441ff49356976ac63a6ee119c2241350",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V3_590W.webp":"a06bc465e6cd21f850630b17a822571cbae76907c31e30ad407313be0d982dd6",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V3_TALL.webp":"a1eabc6e940316ea281ba4bd804a2b68d8b7152b1f5287f6418cadced242cf4d",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"c9d23888c3972711290d1bccd9c18e21ab49244b2c1d3c91b1bd3bdd62fb9ee3",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V4.webp":"9aa02c43ced14a32abe171484ee76332dfb0a23e7a573bff73165a4e50243bf5",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V4_590W.webp":"0f1ac5ef46e35a3c4c1e6ccab92f7a3b0553cedd750dfe7ff6c5cad6f2e6165b",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V4_TALL.webp":"ada1d49dfd586de8917fc37c64b8f5d91363ab3cf9061b8e72df8de491561dfa",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"2176765ab9e4ac4d7a202a97b91e417e88213aebb0f6c871f52e5d056c2346a4",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V3_1920.webp":"e6df259d7cdba213ef56e421d4ee52c290ef2f71e296e68cba44742629841a6e",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V3_1X.webp":"83f75c4531f422c9668d57d765745149fbfa4cacdfd0d7e3b40f12ec3d65423f",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V3_2X.webp":"1f7f145f69af7ce6d6e9cf60a58cf2a308011032b5b3431153517db6e330b5cd",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V4_1920.webp":"901d9fa4fa52a10d8263a01d8f12fb52190b0d501aa355e5bde0042ae175dfde",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V4_1X.webp":"311f202fb1f47f120d6311113198825798595dc288d520e9d5006dde2c19d8e3",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_PLATE_HC_V4_2X.webp":"33ad593e1d5a4aa1db269292785134abb5a273903887072a2c441f3d92797769",
    "visual-assets/v10_1/plates-hc/black/ENV_BOX_SIDEWAYS_HC_V4.webp":"fc7ee4f76ad8a54a487b30b5fe550fc1fe0b09000d99a87b61c2eab4ca44ab08",
    "visual-assets/v10_1/plates-hc/black/ENV_CLUB_PHONE_HC_V4.webp":"69c5b40889bb8fdd5b520a33c9563c9c6ac800c9d3aa387dfc1c32f50695d835",
    "visual-assets/v10_1/plates-hc/black/ENV_CLUB_PLATE_HC_V3_1X.webp":"70c6666babdfd36b329d07f1fe828efedb481829137f6cfff1fb9d177e733727",
    "visual-assets/v10_1/plates-hc/black/ENV_CLUB_PLATE_HC_V3_2X.webp":"665367b6cdfd48392e34d4d622fbc6e5f948d3fe610a777ec69f21c0689298b6",
    "visual-assets/v10_1/plates-hc/black/ENV_CLUB_SIDEWAYS_HC_V4.webp":"f3b1d74d0e4b62663f46218bddecd7278214d1e103d05cb4c20363553b309c92",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PHONE_HC_V3.webp":"49f93225679b114887e31abb16d8c2a7af006c1eefae28af5b95c8faaddca09f",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PHONE_HC_V3_590W.webp":"5df46c93a0e54f2db67523ef630fea66be9feb86a84478c04d0d002cf85718a4",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PHONE_HC_V3_TALL.webp":"e5e60941b95779f842930a9f7d41521d11fb706cf4333c5aeed1af2c02185481",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PLATE_HC_V3_1920.webp":"c8dd40cec2f3744d83404e281c880578e93541c7cd0f1327235c9292d2ea29e6",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PLATE_HC_V3_1X.webp":"5db7a620d7f2499d65dca691325297a5edc3c3d7c9ab8adfc55060cb8d99a0cf",
    "visual-assets/v10_1/plates-hc/black/ENV_COACHES_PLATE_HC_V3_2X.webp":"4cbddbb7b8b25b33bdcd51cb0d0afb45b13af0a0146a46c53d92edf8988f5ee9",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PHONE_HC_V3.webp":"501c32d1707232a1802b39fffa100f27ccc97305805cda9a0c18990f662ec7dd",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PHONE_HC_V3_590W.webp":"164667788e4288b025ba6b78e3c9689a408a5b058116b9ccf59fbab6dfca4e17",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PHONE_HC_V3_TALL.webp":"f3dfaf24748c4a211dec2712eb80dc5d415404702cbdd350ea73c1d3ec26dccc",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PLATE_HC_V3_1920.webp":"7707fa0f1f5c16d8d75b83090dab878d5a50c04e66cff9e81159d69f4a08c1de",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PLATE_HC_V3_1X.webp":"058c9b41980423963fa15f2092c1e37c3435543afd72fb1b9502e4a4191cf39b",
    "visual-assets/v10_1/plates-hc/black/ENV_HALL_PLATE_HC_V3_2X.webp":"d32ee7211dfa1d6bf5024221b346554cb0f6cab1852586c4cc3ff419d30e5fd4",
    "visual-assets/v10_1/plates-hc/black/ENV_HOME_PHONE_HC_V3.webp":"cdafc4ddaf8a61bcf3d12857d8c5e9500f2081757d4be2ef77c68e330f30e201",
    "visual-assets/v10_1/plates-hc/black/ENV_HOME_PHONE_HC_V3_590W.webp":"a1835022adb66e10caa63c68b41464c22e8e38dcef44d76b62d988219e092466",
    "visual-assets/v10_1/plates-hc/black/ENV_HOME_PLATE_HC_V3_1920.webp":"7121f967cc13dff946a86253d00a51e4b267dba1258c40b72be2e5d478709262",
    "visual-assets/v10_1/plates-hc/black/ENV_HOME_PLATE_HC_V3_1X.webp":"7e9f852d28c5220873f5c155a83ba97ad0d6f4205d432ab3da99505ae90cfcd9",
    "visual-assets/v10_1/plates-hc/black/ENV_HOME_PLATE_HC_V3_2X.webp":"ca1412482f759eeedf287c442d365732d855147da12ac2a58c215735a95979ec",
    "visual-assets/v10_1/plates-hc/black/ENV_OFFICE_PHONE_HC_V3.webp":"de0d2384c1730451a1576db3d2a1b29e54f2d4cf1b3f3ba241d4787e2065c2a2",
    "visual-assets/v10_1/plates-hc/black/ENV_OFFICE_PHONE_HC_V3_590W.webp":"c57c1026823959456cc0bfc91502e0509242f269444a718b39b6ffc1bdd9e4d7",
    "visual-assets/v10_1/plates-hc/black/ENV_OFFICE_PLATE_HC_V3_1920.webp":"184ebcc4515f43d59244b795d7c3fe2bd82319d0a85a2b8dbe496ebf29032bb1",
    "visual-assets/v10_1/plates-hc/black/ENV_OFFICE_PLATE_HC_V3_1X.webp":"cce5f86bd45264e500747bfe7b320ed4a97cf3ebadd14cf1f49fe671ddb9404b",
    "visual-assets/v10_1/plates-hc/black/ENV_OFFICE_PLATE_HC_V3_2X.webp":"b5b2d94024f64fdeee13c8aed7c2ad0663a2d45eb1545fdbaae79de3261898b8",
    "visual-assets/v10_1/plates-hc/black/ENV_SIGNIN_PHONE_HC_V1.webp":"08a6cfc385a2dfd38c77a6e8cc0b2892cd4ec579a7507de8cd4ef4bcab700579",
    "visual-assets/v10_1/plates-hc/black/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"5f996b909fb86fdabd88121da9569f6af9649959dc23a5dd2d7d91e3631c59d7",
    "visual-assets/v10_1/plates-hc/black/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"e14c9f57bf4c7a9915ee0dc34c7aa223136af2ed3c9727999881f3955db9477a",
    "visual-assets/v10_1/plates-hc/black/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"734324dfe7e7473689ebbf83879777a55d7934f7dcc7d02fb028deddfbba7458",
    "visual-assets/v10_1/plates-hc/black/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"351ddb27485b646951a6bdf833c61e05d30073edb9e55e5c60de34b4dbae5c0d",
    "visual-assets/v10_1/plates-hc/black/ENV_SLAB_HC_V1_1920.webp":"594ca1f35af95f0b978c4bf447db1ff8037d4e645c318df18c9c715d5779b47e",
    "visual-assets/v10_1/plates-hc/black/ENV_SLAB_HC_V1_1X.webp":"ce03d9286453b8712aa10f2a5d4d3dae797712b79ac6332a0a43ad504256dab5",
    "visual-assets/v10_1/plates-hc/black/ENV_SLAB_HC_V1_2X.webp":"d70c8180286e1f8887c6c2f59d47edb80c5a0aba655b0d56b9c035962bfb2bcf",
    "visual-assets/v10_1/plates-hc/black/ENV_SLAB_PHONE_HC_V1.webp":"77b19aab11f9c674caf17e1d80178f43a1af521d71cdb7a8f911a8f6df07e504",
    "visual-assets/v10_1/plates-hc/black/ENV_SLAB_PHONE_HC_V1_590W.webp":"3e2f9e0c78fd23601463d75739705eabf7f75843eb5a255b51181652320ab24e",
    "visual-assets/v10_1/plates-hc/black/ENV_TUNNEL_PHONE_HC_V3.webp":"e2793f9462835aaab90714445c0c8eee7416ea02f8f73f7e27fa63e77a81d129",
    "visual-assets/v10_1/plates-hc/black/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"38a01017dca4b81c6a3a7ab4799173f95c9905913c6a6cdbff1f6f0689707ae0",
    "visual-assets/v10_1/plates-hc/black/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"78821b1ce4dc8c995b812517fa892580331bc7a15f9e0a239ec690f0ba0da4ca",
    "visual-assets/v10_1/plates-hc/black/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"4990210771e9b993d7330c3d2ed382820afe377e1e75b66fda098e9404344779",
    "visual-assets/v10_1/plates-hc/black/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"454d2652f5e4d93e4d99f302cca3beb6be6707441d0ed079453c8e8c6604e2b9",
    "visual-assets/v10_1/plates-hc/black/TILE_SLAB_HC_V1_512.webp":"ef89b34282242774e852d975f956750886a997d6a97298cb9e22386de9882a52",
    "visual-assets/v10_1/plates-hc/matte/ENV_ARCHIVE_PHONE_HC_V3.webp":"dc107a84ac48f487247bbba9abab65154e6205a80b718fd1b821dbd30b72ae29",
    "visual-assets/v10_1/plates-hc/matte/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"53677c3c7f2b974972f485a19657a3169460a86809e29604beeeb7f995342fb1",
    "visual-assets/v10_1/plates-hc/matte/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"2451a53962b7ce27d61f462b288aca13532b823b6b649ee2d1f1f1a6bc1d60f0",
    "visual-assets/v10_1/plates-hc/matte/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"c59a54eb2c8cc4fa4a2f154a06e387683700757ebedb16185eedb3c2fc94df74",
    "visual-assets/v10_1/plates-hc/matte/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"c30a5d5d3dd75cb42a240eedb45d88d9cc855a29a0e30d659029edf164b9530a",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOARD_PHONE_HC_V3.webp":"a75627bb8d93414803c9b13ea7183b9621c406a2efce50b0b3f03c0782f498c4",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOARD_PHONE_HC_V3_590W.webp":"3606a616999a5eec9e6430f7e6494be9c3896429ffc48ac375ced75f4904ec48",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOARD_PLATE_HC_V3_1920.webp":"2f9b87d3e837e68ff8be64a77bf5b6e8076a55520f6efe0ef76565c3202513ad",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOARD_PLATE_HC_V3_1X.webp":"8ede351e561e2cb87fe47f8aa7503d97edaa64c8f9ff5a85933fc633c504b7d8",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOARD_PLATE_HC_V3_2X.webp":"b6ae8f6fdbeb175901ba89641bd56df5213294a288ef35093274464641c07d7c",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V3.webp":"23ca2ac9e8e76bd434501218b078ec7aa571bd64e248de519982405c30959ed2",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V3_590W.webp":"34a00d1a481968e9d19a5569e65d3068580aab8b9bd9b95cb01f2e620d4a9a7c",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V3_TALL.webp":"1a3b7ab5e5a1e3d618f09f7f2bda499d2a1a0e9a58348ca919af9987855786db",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"504dab33a4de82cb8ab2f29227827afd146a468dec88a11feeb8e1950eac14d6",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V4.webp":"23693ed9b3cdc79d6bde614c7a92169de99457876a08ca9867375dd76a694466",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V4_590W.webp":"7c3cf21713b95fe06c0ce68be8d6644623b838996ae03ed3d0fb084cf1f09da7",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V4_TALL.webp":"0b9a0bfeec2fb63695305f1dd1f63981de264396cd7b59e2f1d4be68f97468f1",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"17a8457ad04293f9d1575a47c0f49755d233f938566683ae469b9ec62df563e0",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V3_1920.webp":"7a83cd3e4ce7288c55b863fc99158aa5faf22d2f0c74b11994e930b9e685acb1",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V3_1X.webp":"c86669469ff9c433668fd1e52550f2992adfd24809bcb44e38280f99040b5fae",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V3_2X.webp":"1a3ddfe04e8ec6f2b40ded72a179a4c4d75824c7d4fb686aed0c42945782e0cb",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V4_1920.webp":"0b9c5728a802b97a4ea538b0feec511e010c54dffffd3b941498c90f1088dcc1",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V4_1X.webp":"a2ddf04ddffd76130967cbd764381367c3b308259f83d7cd31a160292b1fa9db",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_PLATE_HC_V4_2X.webp":"545bf70d0fc082d710b3ab1102379e6642b5384a20428f0e5540c3aff781b089",
    "visual-assets/v10_1/plates-hc/matte/ENV_BOX_SIDEWAYS_HC_V4.webp":"6684ee5af5e687e9f9da78e1dc78d0bd02a787005bd7372de55d5934570ed60b",
    "visual-assets/v10_1/plates-hc/matte/ENV_CLUB_PHONE_HC_V4.webp":"8d97859aa3df8f715f0fcb14ac6da801ac1bf1fa3056c9a88c7a16f8465cf4b4",
    "visual-assets/v10_1/plates-hc/matte/ENV_CLUB_PLATE_HC_V3_1X.webp":"2aee1a6fb103f423a5e4d68aeae5a11d20d5f8f17280b331500588fdd70aea92",
    "visual-assets/v10_1/plates-hc/matte/ENV_CLUB_PLATE_HC_V3_2X.webp":"ed3e455bbcfdab1b4655cb1ca26b4115de80694fbd6c8e6fd39fae2967e91a9a",
    "visual-assets/v10_1/plates-hc/matte/ENV_CLUB_SIDEWAYS_HC_V4.webp":"12d552ae320969cb107a86ce3442fb9ee6cd391ca7bbc1c466f94f26176b419f",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PHONE_HC_V3.webp":"d15ad0a1b4557da3f72942cd8daa26c54073714bd85775184fc6428dd1cb0253",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PHONE_HC_V3_590W.webp":"c4780da528517e6a30915b807fb39e80189248f9568f93015825d5af99d30504",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PHONE_HC_V3_TALL.webp":"dda7a6b8af842ef48221e34c8357c92e886a3ec3cde47642e061a87b349794d3",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PLATE_HC_V3_1920.webp":"480a9db6cc15042909e3b270081cbe130ffce7e73a47d884158a9c99195fa859",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PLATE_HC_V3_1X.webp":"ee7b10a9ba1e35921e84cfb21b873c577931d403378274da0c3b82a6ba470ba0",
    "visual-assets/v10_1/plates-hc/matte/ENV_COACHES_PLATE_HC_V3_2X.webp":"c2f0d0024f2822d15d755a26c5e8387e6108203b9c7c3f1e40b63378bd7ba774",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PHONE_HC_V3.webp":"6fca1f9f19965b673b04c6863b9e6fcd1bc74156f8a07afa2b361d29835ec03e",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PHONE_HC_V3_590W.webp":"bf375d75761f29cd08b089bca5c23689dbc7b128b53a1885d40140a006d82bd4",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PHONE_HC_V3_TALL.webp":"9d704a98924cfa7c752e8eedb5a333d3d97f1a1784960609e21159d223bcded6",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PLATE_HC_V3_1920.webp":"b7169f4955a1635a3d4ea37fd18396db284cdae8f1ef2c0e4d35510159b22e07",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PLATE_HC_V3_1X.webp":"49a2377cbd24b30936c4029963a6fca79b3a44fafe0c2de1e075ea0cb09d7c0c",
    "visual-assets/v10_1/plates-hc/matte/ENV_HALL_PLATE_HC_V3_2X.webp":"9fff24e15e8755a198c1d23690e7c4723178dd76c2ed1405a282a1e691024b24",
    "visual-assets/v10_1/plates-hc/matte/ENV_HOME_PHONE_HC_V3.webp":"357fd77f86c66f89f1de3e26f16dabf89dc72b7b99cf1a47899e6155786d44be",
    "visual-assets/v10_1/plates-hc/matte/ENV_HOME_PHONE_HC_V3_590W.webp":"9e2e54dbb168749cbe11bdc2f1362113663d5bfc250a9cdc54a0118e2d4f022c",
    "visual-assets/v10_1/plates-hc/matte/ENV_HOME_PLATE_HC_V3_1920.webp":"f07687d86292103e88affd8b3edf351ffd32af8b7c52c9d5f50e4939622e584c",
    "visual-assets/v10_1/plates-hc/matte/ENV_HOME_PLATE_HC_V3_1X.webp":"85e5cd141c5e4006b2794ba5a4da27cdea373a51723ab19f33d75e700bf6d7f8",
    "visual-assets/v10_1/plates-hc/matte/ENV_HOME_PLATE_HC_V3_2X.webp":"49db420eb3786228b6e403bdc797546b323cc385976a94d4281802f79484b62f",
    "visual-assets/v10_1/plates-hc/matte/ENV_OFFICE_PHONE_HC_V3.webp":"3b05aebf5056f21aba9a3cddf5045037a0dc76eb5bce6f435e4ea2d115b691bc",
    "visual-assets/v10_1/plates-hc/matte/ENV_OFFICE_PHONE_HC_V3_590W.webp":"f0d729265f09427109f19c8f3ed763c968c6ccb72f7e13aceb9ecf109278edd7",
    "visual-assets/v10_1/plates-hc/matte/ENV_OFFICE_PLATE_HC_V3_1920.webp":"38510fd64a256c40d9e07a8508d9975cf1f10718f4cbc502b36b434ce86384a5",
    "visual-assets/v10_1/plates-hc/matte/ENV_OFFICE_PLATE_HC_V3_1X.webp":"e3c6fcad74df64cd7b88c4ddc664a4ea6f9659deae2dda0e989ba987c49ef5b7",
    "visual-assets/v10_1/plates-hc/matte/ENV_OFFICE_PLATE_HC_V3_2X.webp":"5bbbbc7bbde8ed0789b5259d6390ddf158503faedd0ee7c360274392f858d868",
    "visual-assets/v10_1/plates-hc/matte/ENV_SIGNIN_PHONE_HC_V1.webp":"9a7e34a2c3780ada0fbd51d409723b7bea0882041c257b7c9f733981bc8f031a",
    "visual-assets/v10_1/plates-hc/matte/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"0f2dcf6e3e1e7a25891b098af59757e135555cde143e9fb090ceb469d02d7dc9",
    "visual-assets/v10_1/plates-hc/matte/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"f6fa5263e2873c9e5a62f8a34d25c11b9ff8a9a6641c9c88ca8f652a0912b25f",
    "visual-assets/v10_1/plates-hc/matte/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"fc2309b5f3822aca7636c98e7efbd22624c01deb641298cdc6798eab951ee4b3",
    "visual-assets/v10_1/plates-hc/matte/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"866cf86320aa622b42d35533eb9c603165377857728813f2dbaf2f7773063869",
    "visual-assets/v10_1/plates-hc/matte/ENV_SLAB_HC_V1_1920.webp":"55b82df7e46e99dfdf6066dee3bd11c2a5d0b8ba2a68c51e33822b091443c189",
    "visual-assets/v10_1/plates-hc/matte/ENV_SLAB_HC_V1_1X.webp":"a1df8acd4d614ca08834d88b237c0869ab1c501022e41dbd1aa17d6eeed5c46b",
    "visual-assets/v10_1/plates-hc/matte/ENV_SLAB_HC_V1_2X.webp":"59935707ac598c6f419d49d483be37ae2d77c5ca050911e90b0d2f6f8bb5b1d2",
    "visual-assets/v10_1/plates-hc/matte/ENV_SLAB_PHONE_HC_V1.webp":"799a4d7f89f92574de7f28d35af859c116b0462c588f38434549b886a71ee71a",
    "visual-assets/v10_1/plates-hc/matte/ENV_SLAB_PHONE_HC_V1_590W.webp":"d2abb02ba6d35c1d5f30678efe8841cf7075357be61709d227b2dab588ee18d3",
    "visual-assets/v10_1/plates-hc/matte/ENV_TUNNEL_PHONE_HC_V3.webp":"250fe1db8a043367a61b6c13c8d45dcb1f2a7ca3510a2782eb7bc8821aca92c4",
    "visual-assets/v10_1/plates-hc/matte/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"c58e6f1098851e49fa1359f43c81cac47072c1d81d798e315266cb6391bc2c3e",
    "visual-assets/v10_1/plates-hc/matte/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"341bca4e2b1e2d3a8f5ab44bc100f48e9e7ccf8db8bd0a137d44429424eb3d8d",
    "visual-assets/v10_1/plates-hc/matte/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"9d06dea68a4e021233e10622a376c351cb7fe4aa6774b2cd96486d513b2e02dd",
    "visual-assets/v10_1/plates-hc/matte/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"8dc4c000f83bf20bd3fd43acbdcffc311c1a7c91a78f97fa7c1bfedee29d058e",
    "visual-assets/v10_1/plates-hc/matte/TILE_SLAB_HC_V1_512.webp":"0012a525ab759db9ee44b038f7daf7ef3fe165d0cf197bdbd08ae8cd2a6ad4d8",
    "visual-assets/v10_1/plates-hc/ruby/ENV_ARCHIVE_PHONE_HC_V3.webp":"8bb0d1d1edb8dfd4162e0534dc46b300c29a6ea4fa411586375d0ac5b58dfd8d",
    "visual-assets/v10_1/plates-hc/ruby/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"c867acc42fba21152a905ff09090b35ecee0dc567970b52b90a5fcfca7763e7f",
    "visual-assets/v10_1/plates-hc/ruby/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"b68191d7cd4b5898f0497d96a3d4eac6c49e3645a274181255672804a5b7adb0",
    "visual-assets/v10_1/plates-hc/ruby/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"32adff510b9b367b59f069235b0f7d9f64ce58fffa5f6a1bb82a62cc621849f3",
    "visual-assets/v10_1/plates-hc/ruby/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"066d60a1649dd0d8382966f56327a73a4eb436bdc6c80658ca44459655770845",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOARD_PHONE_HC_V3.webp":"f7668f769670a4240c340f9f480336e876e8a78d9633348b1febf695818b7d18",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOARD_PHONE_HC_V3_590W.webp":"55ef2cccf2bd709434534d6282443865ff40c24c51cbad2467f00db68f46d639",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOARD_PLATE_HC_V3_1920.webp":"987f397cd60ad430113d8a5fbbe670682cd394a16d500c39c50f1f63c923c307",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOARD_PLATE_HC_V3_1X.webp":"a193a9a5856c35e426319493c385efda760e18ecaf2bab7526a3054c873d7eff",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOARD_PLATE_HC_V3_2X.webp":"a29c77fc6ef55c8364c93db88b7f4d40042d3217cdf685ddfd80bdb8e6c9fcb2",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V3.webp":"5ac070542f85600f3ce606f8df7206ac82cd0ae8fc8cc1a548c445d7f98689a5",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V3_590W.webp":"ed42f7c47c1cd4ba337162a967db770525a40b409a50f295dcca76ab209446df",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V3_TALL.webp":"7c0d54008d16cb549887a934e366929d118689f94af1da75aee269bacf6d0aef",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"97869dc1217d29369599aff4a14de3a971dc66907c6069373d19bf5eccc42573",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V4.webp":"02aab82dcb7b7f30c9b9e555d0a28960aebfed9fbfac78ae0e5e84686a67b08e",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V4_590W.webp":"b90f07759e95ff210e4d228cb22ad4910e5421e30c780fada43afe35925e0a6e",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V4_TALL.webp":"fa50cb5ffd9885b63a3bcb33286766ae8fe59e5a7e3af4d93ee365fa369a4148",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"ebeda007f85f546c32c642aafcd738721ef075a97780d7818f01638e8ebeb6b0",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V3_1920.webp":"4ae8359044bc21156b33506a2a2394ba43aa233a503bd4876990a930d1eaedad",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V3_1X.webp":"17827b9e2e09bf8b19f7b4fa882ec69c85d0bf79263105d02126994e3f2751eb",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V3_2X.webp":"d507667fa59e8fa4e2e69f4fff4dcb14daa6b9240c02d11df961de9aebd87e32",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V4_1920.webp":"82556856553915469c8b4c15c7bd73532b889b9315af396280cb15e2a0b427c5",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V4_1X.webp":"d64d4f764dac4437b3eb20b6e8071cc687e77369de4ae0eecf7f0efa77de42cc",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_PLATE_HC_V4_2X.webp":"a29d984ecc0d10461d3b330c2a5cb8e16f15bc5a03c2a2de467f36ebf28aa25a",
    "visual-assets/v10_1/plates-hc/ruby/ENV_BOX_SIDEWAYS_HC_V4.webp":"a84929c48623426207ba32b34c721c83898bcd57ac9e685f0a68d214b887eec7",
    "visual-assets/v10_1/plates-hc/ruby/ENV_CLUB_PHONE_HC_V4.webp":"b3083b462bb263a656024ba2063992904be5a0b9fc605f4ebdf8853609d18e97",
    "visual-assets/v10_1/plates-hc/ruby/ENV_CLUB_PLATE_HC_V3_1X.webp":"24a48a45fe2ea1debdff02672bccf5064f364e6b3a047fc0b8ad504acc1bdd47",
    "visual-assets/v10_1/plates-hc/ruby/ENV_CLUB_PLATE_HC_V3_2X.webp":"4b9f572d3949d31dc9986045d18cac5fd1987045026857d587800e3e965a4a14",
    "visual-assets/v10_1/plates-hc/ruby/ENV_CLUB_SIDEWAYS_HC_V4.webp":"4bc5cf5d943def18a82c707d8038a2cc8a6c7014ddf60f52f928a6b26eb0ca0f",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PHONE_HC_V3.webp":"63c58f7a3be8959affd0bc61294c0c26e8120e4adf35e4a9c64236a593afb26c",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PHONE_HC_V3_590W.webp":"0ba5896ca10b442819369b33610f804f43a1b64814f06fc6d927960f5d2ea476",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PHONE_HC_V3_TALL.webp":"5a029b7b1f5d635bb70d692efdb044ca36dc3bc41da06be996a603378bf9f805",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PLATE_HC_V3_1920.webp":"b6fa12114b87bccb8e3a0c0b4743998fecd4f501aa24dc9fba3da81fe7309440",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PLATE_HC_V3_1X.webp":"c9ea6eb00e7f319b0296196397bcc6100bd719d5d112e5820cf459f89da6a7c7",
    "visual-assets/v10_1/plates-hc/ruby/ENV_COACHES_PLATE_HC_V3_2X.webp":"acf41f7b0cdb88ce93d9bbe289988c6a45f45ef8f97b3b8326a597e9b822edaa",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PHONE_HC_V3.webp":"7144d34b05449f018bd20a2350d0b6a5791cc633d887389ab0573c721b699f7c",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PHONE_HC_V3_590W.webp":"7b647a02be444b95143919a62db3083f9ef4a4bbdb41151521081611a2b0d0c2",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PHONE_HC_V3_TALL.webp":"3a02f1340dfbbe4fd017c04e7dea97fd270c5646e38b2d4fc46bbf36037d1242",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PLATE_HC_V3_1920.webp":"e9d8628480fb578fa804068630a565841c94be3907c997b6fccb7059149ec887",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PLATE_HC_V3_1X.webp":"5d192e515083d05f90c849410adc53b63e474712627df086ceb45aedfd6135a4",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HALL_PLATE_HC_V3_2X.webp":"336ad3ba9ef6fb9dc3cf70e5ceee8ee136029b39990d25a663dff4faf0f2d0b2",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HOME_PHONE_HC_V3.webp":"7eeb406b6a0b1940ed14564e017b53b6ffa9236d34df6578d0fdd598aa452ca2",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HOME_PHONE_HC_V3_590W.webp":"3f2fe9f291b6e9d0296a41d0c2c9cbef5fe88392c23a798319a96946e36e8927",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HOME_PLATE_HC_V3_1920.webp":"bf3e4bb44f6900d48c96d1979c6ab5bb5de4e9a3d06a5203e2e2df9807b7b2e9",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HOME_PLATE_HC_V3_1X.webp":"4f827a3a702d2c65f8223f615788ec28e694266fcd529fab4d25e92ce56be7df",
    "visual-assets/v10_1/plates-hc/ruby/ENV_HOME_PLATE_HC_V3_2X.webp":"3f0595603b0c8a9fc4f629f72fd794090023d42af63e11d2491d1b403c3b1675",
    "visual-assets/v10_1/plates-hc/ruby/ENV_OFFICE_PHONE_HC_V3.webp":"087025cbd261e270abddf4e00c982055d9bb93fe6fd6c8e63a8ced4d04e3d5d7",
    "visual-assets/v10_1/plates-hc/ruby/ENV_OFFICE_PHONE_HC_V3_590W.webp":"97b5a3a2a49399e85ba9a82f87297615dd57b6ea8b12d72e5282ed2875dcde53",
    "visual-assets/v10_1/plates-hc/ruby/ENV_OFFICE_PLATE_HC_V3_1920.webp":"d307b0c6c44fa077aacc80bc9d622619ee92ccddabd2abb426bdcfc173e4e851",
    "visual-assets/v10_1/plates-hc/ruby/ENV_OFFICE_PLATE_HC_V3_1X.webp":"5f909e0f54c87d32d2e13b6a63bc01530f9a0099af7dd2bcd534b82f8508acff",
    "visual-assets/v10_1/plates-hc/ruby/ENV_OFFICE_PLATE_HC_V3_2X.webp":"7593e05e46b5b419d791faa9d74d7100ef3ccf03bd8c07d9611b6ebd36283c61",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SIGNIN_PHONE_HC_V1.webp":"d06fe2f398dde795ff6e6b99ccfb0d90e44eca8ab550c97de12b7bed9b67f3dd",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"131957aff786d3603f180b20dc4436a3d35a36ca0c1fafc46a3b293fe5799f37",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"b0fc8cf6fe59cc2385e8bc32c661064caec3554b0d8cfa12812fe77270a00e00",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"9247b35d1ac48f8a40272c37fc870afa1d0cae21bf17a2dc51fb1458eb7769b4",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"e7be696a1c0031db5fb827117bbe542beeaa154fe19d3e5b5dc6863e3fab3476",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SLAB_HC_V1_1920.webp":"7ede5381c114fcfa5b5fcbed6ba810cd20883b09dca400fb25c07d0f536ed0dc",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SLAB_HC_V1_1X.webp":"685431338c0ac569608f6b98cb9b7a57cb02abbfdda6b7591c1c2449d404b896",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SLAB_HC_V1_2X.webp":"9fe8f1524cb0bd502fab45a71137093dd456d869f343b61eef28fd60ec2b7ea2",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SLAB_PHONE_HC_V1.webp":"4d3a0b673b95f6ac5e9c3c4ecc533a5e0851c2f98644d603bd6cbb11281a49f1",
    "visual-assets/v10_1/plates-hc/ruby/ENV_SLAB_PHONE_HC_V1_590W.webp":"e7faf85272c9220d855403fa1fc7176731aa31e2e4c34f4539fb42273c7d6e34",
    "visual-assets/v10_1/plates-hc/ruby/ENV_TUNNEL_PHONE_HC_V3.webp":"7a05a839c7e75e8554cd702bd00aa906f3c984d4de0c60243d2178ac77980a97",
    "visual-assets/v10_1/plates-hc/ruby/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"142a165391fd4decb46bd6250ca7d26d3d7dc4dbd50e1c382a9f654c2fcbb223",
    "visual-assets/v10_1/plates-hc/ruby/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"7d73d8c17276585daed3c4630acadf2158ba8bd5210ea95dad59b2e9b95ef871",
    "visual-assets/v10_1/plates-hc/ruby/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"db58208fb00935c255f2671cf790d386691f4c3278c444ea2791a0e6d4897dd0",
    "visual-assets/v10_1/plates-hc/ruby/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"fb69e451bfca07b93f4aeb847138a26f9dd444e424e42af463846f7340f26876",
    "visual-assets/v10_1/plates-hc/ruby/TILE_SLAB_HC_V1_512.webp":"7d9d15886cdebefcdafc4a74af275ac63410a6d12b05285f3e0833c79c189662",
    "visual-assets/v10_1/plates-hc/emerald/ENV_ARCHIVE_PHONE_HC_V3.webp":"8e9ad4f3471d8779cc30e979fd84deafb687d21fc3f980104e17d683bcdd137b",
    "visual-assets/v10_1/plates-hc/emerald/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"5614c3c23f4447d1368bc05222d33f2efb387eb3e3a11da640b3ee70f6192705",
    "visual-assets/v10_1/plates-hc/emerald/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"6fa83f7f66976cc4da96a567e25fd7216be415bf71f589d7ce467bc0b6bf1586",
    "visual-assets/v10_1/plates-hc/emerald/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"d8fb0df008964e2dfbe80baf3c687d3d9187cb3696fd77440cf8b908d8caf256",
    "visual-assets/v10_1/plates-hc/emerald/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"39e37be232f2f8594118c0c064911d62f664c90ad220bcb6b07ce52d9b3df9db",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOARD_PHONE_HC_V3.webp":"89cfff8c33c2db97eeabf272bc4672140e7461688da5889c2e2a3343f800ee05",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOARD_PHONE_HC_V3_590W.webp":"62279619f38e5f8095965b4b7d87e59fd70b8e935302d632329f7640f57b282b",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOARD_PLATE_HC_V3_1920.webp":"61be6595600672064f24835772e73ea45bd64d29fcfbf50905ab34c8d34c9c74",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOARD_PLATE_HC_V3_1X.webp":"b94c618a1803bedb2c22415ba51a6e3b06bf13077c222b4bd24ef61f815e4a45",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOARD_PLATE_HC_V3_2X.webp":"54ef489c5e638ed83c41c303c8e721943bff2a53de876882b4225a772c7447d1",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V3.webp":"b6c2822e53cbfd741366346c82c3a767f57c5aed656b7c5cdc9c6e43fe95f024",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V3_590W.webp":"936c50abd1833eb4fa5d8d027c84832b9c77cb0a7a49ba44995d6c71a01fd7bb",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V3_TALL.webp":"036a415c6174331ee7ac4f360470bf5351e485c7a682ca861b78033a8d0fb074",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"0cb8c38bb8d4ba22988a715c26887150031c0caeddca779f4ec793414e42429d",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V4.webp":"7d80e9d38ba11024dbe56b8e7e0b61bcba177bd16d1e0914a27f848dbd49bb31",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V4_590W.webp":"9b72dfc03368581e115055cf422aad58c0028d0fcea24f357caba91f7b309cd4",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V4_TALL.webp":"81fe7f89668bd5ac1291a3d68e7175cfa485ea147f77f1803d1ef8e5e99eabe7",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"f7621756fac70a4e66ccfeaf21454c0322fe12796da45db232db5d08508f6202",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V3_1920.webp":"a4fd45a2966f0b6b93e3cd4aa62596c7b92d58046625dc30d5f1e46d6b18045c",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V3_1X.webp":"75a06f7eb268183ccfddb7171c59dc934b6bddbbf95c08e02475cc2f0e859c32",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V3_2X.webp":"f8d22b8a3476b0042d07b9bfe54ba00c9143c73fb89fcf13c7ed02a0be8186a7",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V4_1920.webp":"3088e2fa1b69a3950dd1484452bc6e72c6926a3ccec33171901408c2efce501d",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V4_1X.webp":"b67f9767afb6ec36196fcf080a3ae4123af81d6ff228f3ef9244e774f1a68734",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_PLATE_HC_V4_2X.webp":"9034c7f73e1b80556b264b935d7b2098ece3d8b8b7b3334d44a31f0532abb2fd",
    "visual-assets/v10_1/plates-hc/emerald/ENV_BOX_SIDEWAYS_HC_V4.webp":"48eae0baa2acbb7460c87070e051e2dc0e3d1cd8bdf1f6b4d748aadfeef09730",
    "visual-assets/v10_1/plates-hc/emerald/ENV_CLUB_PHONE_HC_V4.webp":"515c785b0c326f7a51bcf4f480064597c9ca8d60b20b355bc3414359444f6441",
    "visual-assets/v10_1/plates-hc/emerald/ENV_CLUB_PLATE_HC_V3_1X.webp":"b632e269732c8d8f3d8effd1705eea1c76e52f1c8751221a5f89886e030bddeb",
    "visual-assets/v10_1/plates-hc/emerald/ENV_CLUB_PLATE_HC_V3_2X.webp":"38f725be462f12fd85db1a9abdb0235c3bec0cde825a3cdf13b7324db63ec6e6",
    "visual-assets/v10_1/plates-hc/emerald/ENV_CLUB_SIDEWAYS_HC_V4.webp":"8f5854ab01668de1dfc288985f2893e4f30e3febf982478fbe23ef875558b99e",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PHONE_HC_V3.webp":"4f41bd2a967b9afac0c4190a841416c599b2dac48a6a0e7309bc547b58e4c47a",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PHONE_HC_V3_590W.webp":"6e88b7a16e85eb040c983d4fc62b4d0b122a4b55ea104aa7a8908be6da014866",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PHONE_HC_V3_TALL.webp":"1f390755f2af5bab8381b7d905cfbd76b77bf2da37dbfaf38a88631f91f719f1",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PLATE_HC_V3_1920.webp":"d2bcf22fe58b7c507a6723bc8c781afcc3d8f7bdb1a4a7600b7d739e79a24460",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PLATE_HC_V3_1X.webp":"fa5775dbb7f416d24e3f2ba654d118147b61a8fedd75ece67cfe8d73cf9a26b4",
    "visual-assets/v10_1/plates-hc/emerald/ENV_COACHES_PLATE_HC_V3_2X.webp":"6375219051bbd62f4499ba8d80b1de1a46ddc0fc0a211f88212565201079b8b8",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PHONE_HC_V3.webp":"47fa5484f8e0856e2a33e738bd057f70fbf0f27426ac42923d046989a3144ed0",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PHONE_HC_V3_590W.webp":"7a4546eb4adf3a63ff10b8d409c3e23214a0f312b9dcc919381fb7593e618179",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PHONE_HC_V3_TALL.webp":"72f120881f6389947879900338f8cd825fb825b8b00da6b79e46d39b34d8130e",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PLATE_HC_V3_1920.webp":"0b6fab35f264d55ff365388568f92ab4b1bf17856483cd9f59a2dafec9ed16f3",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PLATE_HC_V3_1X.webp":"ad5fddefe974f053f21498b22df1db943d7ad8ab7f3e2f2da2640c308aa4e8a5",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HALL_PLATE_HC_V3_2X.webp":"b991ea701f1e38f537f0e22a4401af22d610210bce0209a4f45098ade0ad8108",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HOME_PHONE_HC_V3.webp":"21d50d06ba4072d4feafffa73e3f5411357d9fb1e9cf42426610b8b2224057b6",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HOME_PHONE_HC_V3_590W.webp":"c62f7751f42236cf2c0f638d3bbc3006aef301d6ee15e37fc43f6639194d7c89",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HOME_PLATE_HC_V3_1920.webp":"0900f708c53461d9229993ab9a91d4b0bf930a66b83208ef1e2a9df652466cde",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HOME_PLATE_HC_V3_1X.webp":"7994bd0d86f505c69a6bf6afcc4399bd81c2b3490397412e1d01796fd55621be",
    "visual-assets/v10_1/plates-hc/emerald/ENV_HOME_PLATE_HC_V3_2X.webp":"9dac2e2412fed8e93b7c01086d5b3307b2d9231bd415814517b36e9a69ceed26",
    "visual-assets/v10_1/plates-hc/emerald/ENV_OFFICE_PHONE_HC_V3.webp":"819e93dbc74e21d384ffe92ca6d51d3f5e16f42c31efac04a84a831326797a0c",
    "visual-assets/v10_1/plates-hc/emerald/ENV_OFFICE_PHONE_HC_V3_590W.webp":"1e30b31d9ff83ce67f40db31a464012c8e2ed5096eab47782e1800433da813ea",
    "visual-assets/v10_1/plates-hc/emerald/ENV_OFFICE_PLATE_HC_V3_1920.webp":"f2f2edabbdf37c6d39b5972630b7d021d8bc5c76054a3ca7f842ab615d3d3365",
    "visual-assets/v10_1/plates-hc/emerald/ENV_OFFICE_PLATE_HC_V3_1X.webp":"1c8e08f0fe8bdbfe826113ad1269ec713e5a8db01f09d9cc67fbb734acfa339c",
    "visual-assets/v10_1/plates-hc/emerald/ENV_OFFICE_PLATE_HC_V3_2X.webp":"05571225fdea5d8bd9d6ceb7da9689f992f792e3b472ccde5bb6166a3089d781",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SIGNIN_PHONE_HC_V1.webp":"d6f29490e6a651a09575ecb2984fc4537b6d0e9917cacba8c2d0f9df0d9245b1",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"28fa6fef4ecece91994ce6d57ac89f57ebe9e44c8f53dde189e03d946c06bc14",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"146543620f5e73826ae56c38edd895c016407774f65a9b2b1daefb8810ed5489",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"137f0fd62b1ab40b840cdd01d3d5a05e72da8aad93f6564c3f48ba6ad26aecd0",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"969ef5dfc5418763ad5dac5553dfe4fc5233f01fc7f52d250349404cb278f639",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SLAB_HC_V1_1920.webp":"45a8b78bb5e5e3653e5e3f0d0b70ed79c15cb18d0ee948a0651d0d406dfd66e6",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SLAB_HC_V1_1X.webp":"aa635a0db293b58333de657556268cd19a8759c1bb27b42ffe35b71e446f2008",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SLAB_HC_V1_2X.webp":"4b7017488569a6da8cb33d65fdbc7a9be60e6757a4eaf8ed3373b2aef15d51e5",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SLAB_PHONE_HC_V1.webp":"1e86706349b05e192d55f6f96c026fb822e166a7c9f9818e3ba1a01593394962",
    "visual-assets/v10_1/plates-hc/emerald/ENV_SLAB_PHONE_HC_V1_590W.webp":"4bcc56092756c601bf4a27cb2d1fb873c665f64831ca2064345914669bbd85a7",
    "visual-assets/v10_1/plates-hc/emerald/ENV_TUNNEL_PHONE_HC_V3.webp":"2094c8cc71aac8882e4b7da60863e80e5e18a5bbf43ea97b7fbb3de683939d4f",
    "visual-assets/v10_1/plates-hc/emerald/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"73869cb1094e1f307fb68f9bc22d1dc83892975edd3719c327ba4bb9e431e2d6",
    "visual-assets/v10_1/plates-hc/emerald/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"31b95b8069ab008574ae2f506d198f67e8912c14848f920f70003c96b3957f6e",
    "visual-assets/v10_1/plates-hc/emerald/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"65e8ca1c73ca880e68dec0f4c182da0a1b294de23855a823ce5aa6f556c819e4",
    "visual-assets/v10_1/plates-hc/emerald/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"06b2b253fcbad18c0e7cacabf73bb27b4104ddc67ac1f1a4207d0fcceeed1dfe",
    "visual-assets/v10_1/plates-hc/emerald/TILE_SLAB_HC_V1_512.webp":"76d20973560e558d7877db5140ff01d197fb7b616db0114e01d8ad44d00342c2",
    "visual-assets/v10_1/plates-hc/lapis/ENV_ARCHIVE_PHONE_HC_V3.webp":"a69813979cf11ae940482488edd51d57eef3ef740beae019e847ef9ea36b9ef4",
    "visual-assets/v10_1/plates-hc/lapis/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"393568f578e7784daac9780b61fda04200d8f6c899acd8d41e558389de526851",
    "visual-assets/v10_1/plates-hc/lapis/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"a04d9245bb47b9269eee39d5765201fd392ca15366d1a13163df33566d9c8270",
    "visual-assets/v10_1/plates-hc/lapis/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"3a544b8ceb781d808af95e186f65cc0e0df9a74799f2a0ed3fba38fdaecc3ee2",
    "visual-assets/v10_1/plates-hc/lapis/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"ba41c4fd7caaacd4232b9d9533b8de644cd889c23ebcbcb048edb2c2a071180d",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOARD_PHONE_HC_V3.webp":"0b3027294239a0f24c42a074af2a7c45c8af20aa9f8a9316d13c44e3e3b64356",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOARD_PHONE_HC_V3_590W.webp":"d916e43fccce184e27446023ed7aa783a5c0d0b9b74362183f15e6f6d9374b19",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOARD_PLATE_HC_V3_1920.webp":"8325876cfddbe8d56fcff0e1487b0aaee22561051e58e49d0444de65d9dc1dbb",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOARD_PLATE_HC_V3_1X.webp":"25f0859110eae3666da5b258908d8dd6a20cdf0688887b09feeeecc3eb595c70",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOARD_PLATE_HC_V3_2X.webp":"27c6c61ee546caf6f62879977fa2bdb32cf1b0881c58d862304f40bb903f42c5",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V3.webp":"84da8bfb3de8c0652a6851761dd15c1f63ec345d247023663c5458c7bf66b7ca",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V3_590W.webp":"acb84b3f1a3a0a22972f20e02d65c0c68dd5ff52cc1d4fc73caa5e65585aa920",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V3_TALL.webp":"22d245fcc7d5865d71f2c622257b8b0527e061a89c642767efaef6f6c228808c",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"4673e5c1e449a9a1acac643ec7a32f90df299cd27057270aa510bbfaf9c9f9b9",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V4.webp":"a02d6861e64d58ff7e8590e3efa772e590ffec1bc98b97a465a979811f124237",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V4_590W.webp":"e780e37ad6be2c04b29d05ac273a3ae070d7d9cf8d18f1c335e9c2951de457d1",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V4_TALL.webp":"a7eb34f876ee30e575c1d3df42fcee995f387242551c487c1da3977a63a0d0a2",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"a2cb83249b4ebc2cd949fd6e6111bd77b0a9702bd2ba81d16345f449ee1ef993",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V3_1920.webp":"ce2fe6b116d7c8b442483165026bc7e4bb61573ad07ab740a840bc9620bdb011",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V3_1X.webp":"ee448e118a035fc0ec712e31271ffd37081d9d82f34c4d8b42d2b15e37373c16",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V3_2X.webp":"a5265500e2e15ac51f43898d840eb649a0498ae0d383ac2c78ceaa011086900c",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V4_1920.webp":"5b0f42723fefad34d009266b61e55ea3a9ae7cf7472d82e320d2d67869363be4",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V4_1X.webp":"fc21f085da3d9b23eb0b8b65a9999a69a0d7523ba1e0a694529d7b4826c03d85",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_PLATE_HC_V4_2X.webp":"7d3bc18a1d0003c30546dd057b5f6e7b1ada21c4e4b9801e8bf8f2acef3615c5",
    "visual-assets/v10_1/plates-hc/lapis/ENV_BOX_SIDEWAYS_HC_V4.webp":"60a994a8446786fa0870fe51c3b7b5a1491e01f09ee2be95a5e1203ed788f733",
    "visual-assets/v10_1/plates-hc/lapis/ENV_CLUB_PHONE_HC_V4.webp":"d8d67874e058364b2f7be1bb7bdf097b868734dd65632576ddcfc0cca8157a39",
    "visual-assets/v10_1/plates-hc/lapis/ENV_CLUB_PLATE_HC_V3_1X.webp":"048af1e6e2c5f8feb0b3c95d96468f37cc574e183ff0fd35ddac25503f75f6d8",
    "visual-assets/v10_1/plates-hc/lapis/ENV_CLUB_PLATE_HC_V3_2X.webp":"cf0cc2923eeef5093a8e5d3780614a055a3e9b728c51c49561e9bbdad7034e5f",
    "visual-assets/v10_1/plates-hc/lapis/ENV_CLUB_SIDEWAYS_HC_V4.webp":"d43807bb7262cfc1171b03bd464736cd800492b48b7424de4eb80c23832f06be",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PHONE_HC_V3.webp":"295118ed127005b30ab910a22bbdee2308bfaff38adad863b6a8f4aad8181cef",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PHONE_HC_V3_590W.webp":"b628862dcab3a8b3c52f317819ccff06ac3cd86db65206cc4aac815ab09016a1",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PHONE_HC_V3_TALL.webp":"9755e7198e0dc96f682c63468e4a43cadf5132538f5f0c5a2cc1a2ee046a89bf",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PLATE_HC_V3_1920.webp":"bbaf23034016ccc44c1a043c4b00910344db8f292cd6e1a0f40dcf4e2aac0c25",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PLATE_HC_V3_1X.webp":"97174ed846cf3cceb7e37c2e42f733e56c85c334fa737201c8d42d5049709f93",
    "visual-assets/v10_1/plates-hc/lapis/ENV_COACHES_PLATE_HC_V3_2X.webp":"9ca18e22b127a78ee9c52e0cc3b5cc75781feae4f92875ae9c48a0143aca7491",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PHONE_HC_V3.webp":"853dc32f7c19b9b456bc18b0ce1a17e495bf16b26459dc3578c6873db3f7f8fc",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PHONE_HC_V3_590W.webp":"a2539f530bf32273d71968a89051ef80ca97d1a2536ab12fffae01191ec830f4",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PHONE_HC_V3_TALL.webp":"3c355af4260ce17880d73f78ed11acb5edfcf1ea977150389259abaf229fe38a",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PLATE_HC_V3_1920.webp":"099598532e45760cfbdacfb50bd5c8f4bbbfcb7ad45577fe9daf20d6f9d9c02e",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PLATE_HC_V3_1X.webp":"7e5739779ee863a562c897af5d595d046913de6a3022c0e36a46d87d3eb0a2df",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HALL_PLATE_HC_V3_2X.webp":"053ce962a9c49e97b2de07856496c666cc463a642d62915a54b6d2fc59751690",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HOME_PHONE_HC_V3.webp":"ba145f3e957d6364b2e53c65b7169302a93a2d2571903f875662dc36d23dddd9",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HOME_PHONE_HC_V3_590W.webp":"fac9ad06bba450fb85e1ce1c99b992af99e45ffbbe382201ab050669aa819aae",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HOME_PLATE_HC_V3_1920.webp":"9519f8e35a680b266f07e7bbddada55c07a61ce3693772cac2bc91941947586c",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HOME_PLATE_HC_V3_1X.webp":"7250bb3abd94a23899f54acbd517ba34d300fee993d6014966e08816e5abeb47",
    "visual-assets/v10_1/plates-hc/lapis/ENV_HOME_PLATE_HC_V3_2X.webp":"ceeed0021f7af9e58840a170d43f0fdc2fe3666b1e4a8988f8406724ae1a1376",
    "visual-assets/v10_1/plates-hc/lapis/ENV_OFFICE_PHONE_HC_V3.webp":"fcc52e9c3c9e2876349ad5d2461aff5593fe6e78679d4d8b0983f5aa29557e92",
    "visual-assets/v10_1/plates-hc/lapis/ENV_OFFICE_PHONE_HC_V3_590W.webp":"9908efe4c37b2ab0136c30528b60373ff70104bfad2cd53e9531a9c795460fbf",
    "visual-assets/v10_1/plates-hc/lapis/ENV_OFFICE_PLATE_HC_V3_1920.webp":"c567ab9a2de6ceb71daccb53a03e004f63f122b17556c9d20faec615c8178780",
    "visual-assets/v10_1/plates-hc/lapis/ENV_OFFICE_PLATE_HC_V3_1X.webp":"25232bd369773030478ae25b25e736376650d3daac20d5786acdd372a3ab209f",
    "visual-assets/v10_1/plates-hc/lapis/ENV_OFFICE_PLATE_HC_V3_2X.webp":"a7bee5e492e874a610b2c0f36099c7e4a90d9b809145a785383c9aa13589394f",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SIGNIN_PHONE_HC_V1.webp":"fc4148245a004a3e83a14ac7bad23577330d1738de5898f8cf3ad986bb23a4a2",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"22d32a73dd533f172240ae2c5f89ffeb765c09445bf83b17df7dbbc7e2da937b",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"f9735b31be5d89218ecd13f6b067eec1c6c68aa80702374e8e484c8ac59f39cc",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"f1ca8bbfaaa904a66b19f57bbd17b086cd69b12c86c454e67e5c17522898d24c",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"eb7f2ebd45dda936dda18064df347cbb71f356805bd1283043f9763868ca4e68",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SLAB_HC_V1_1920.webp":"6ab3c97677b9de763058c5135f491cc9b881b1b858146b1b71f8f13a239870c4",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SLAB_HC_V1_1X.webp":"3bc0ce80ff85e4e1604334ec7d00bccb77646dcc4d8b301433e4ab1eafefc109",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SLAB_HC_V1_2X.webp":"e5b2587e1625c2ef345829d6cae3200fa94ae47fe2657f942d35cab98bca814d",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SLAB_PHONE_HC_V1.webp":"c5d44073b517180e5b0db8a28f0b158a8398e39d14132d1f871efdf00866bb70",
    "visual-assets/v10_1/plates-hc/lapis/ENV_SLAB_PHONE_HC_V1_590W.webp":"d247db4740f774630e1cf614fe4fa4dd3c639a4743484d6fa96ec52e7b80c29f",
    "visual-assets/v10_1/plates-hc/lapis/ENV_TUNNEL_PHONE_HC_V3.webp":"a94cf4b3b7e00112058da3f6a0cbe3ea91dbe09dee4261e0bd73da931b6dbae5",
    "visual-assets/v10_1/plates-hc/lapis/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"3bb00037b7965a5951bbead97626b6dcd09702f88899665cb29d7e77266812ad",
    "visual-assets/v10_1/plates-hc/lapis/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"15cd1d16b43ed4763181b0e3ff46a896159c5102e33d8319440eb9606c61dce8",
    "visual-assets/v10_1/plates-hc/lapis/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"178ac0d95e3194fb58982ce8a8c06995f1cfd6d4ab48c11651f951671312fddd",
    "visual-assets/v10_1/plates-hc/lapis/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"897ed6c3b753f4e7e0107d6da02e992c6150eecd6d967528e017093dea78f69c",
    "visual-assets/v10_1/plates-hc/lapis/TILE_SLAB_HC_V1_512.webp":"7686644cd1be993cbe9abc061ac0e9a9edb30f5203367c369e5ffc32ec222312",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_ARCHIVE_PHONE_HC_V3.webp":"594793f3a7b66dd836479be14e4c920eb79a1947ecfce300c0635a8a56a57305",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"b46ae067126e2dd0c3fed88180d409b0955865f69b9f068f2a37d74b21f846e3",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"d2ddd4ba2380f321ee1a9263270d598502c712e3c05a2fb7c29477223f88c2d0",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"15009db14f99c90f718f693a2c87a6d4064912729fae3c5899fd72c27ea608da",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"1c66b64f94b7c519b84497ae77165efed744dbc679fe2ca894f35de5e9772e88",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOARD_PHONE_HC_V3.webp":"e35982dd3c39f01da23af794adb12dd09a95253cc3b5da495b62b4104bcc32fe",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOARD_PHONE_HC_V3_590W.webp":"7f59897e30988608f4bb9875c1bfc049cea5ff9e91557a0eb3ab38a26f7541b5",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOARD_PLATE_HC_V3_1920.webp":"ba854e46c60350df9c5c3f67e00c583996e60295ddfdc78744becaf587db64a7",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOARD_PLATE_HC_V3_1X.webp":"2fd5208cd642333f3fcdf3166661747ca94887ecb4ea2362d2bc07e32fe17568",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOARD_PLATE_HC_V3_2X.webp":"c84e5a267e45a2f4a1d9f688794a2c802a551b753d2ffd60aaa44b526adc0f30",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V3.webp":"49ce6e395197506f72bbb7105595ba499f4e4015ca7546151cf6104b6837d008",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V3_590W.webp":"7e131e4387ff8cbf438c66c9c4d511f8ba6f9214d96fbb179b60cb15b1669245",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V3_TALL.webp":"f45de99e421c99e99b7c04ab1d14f26f19bdaa5cf99554f2904dd590aae1f704",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"e14cd658714dd42b32efb4775dbeaba0105c9cd7e11f918491f81b0c64d08d57",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V4.webp":"60a58b1bbabdadcb990bd9e01409c65749ac591b1fb295b3e4520320fb077535",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V4_590W.webp":"eac334553bcd7ec6c85bee71f2682a0b72394905a5b9c2599452ebf73242cca2",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V4_TALL.webp":"0575e38408b14bdfc0449527781259fb92c1ade549d49d6d5a490c757cbed5b9",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"1ad482be5e4e8ebd581cb58b757b4d05bc3c98a89e77a8887215f8c9cfaf2468",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V3_1920.webp":"088b88ea3af357e97d5d8e6e35a8ba4897846cc3bcc4d271a5e568191676aeec",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V3_1X.webp":"c57fb79a17954e8633c8e69b037480b900b144a405f393ab08b10cbb6a581d73",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V3_2X.webp":"e1e44317c12be1dae044d91653509c3d068cea5962d3cd0f2a985198a796193b",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V4_1920.webp":"b1f956ef5a575eb42a8638650e990a7d158cd1480c9872c72749a1cde2f4a97c",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V4_1X.webp":"194e60a79b58b40351dd18ff6ae7d48687586cf0473a0de084f91c64ba9dc8c1",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_PLATE_HC_V4_2X.webp":"7473f0a6f29d961e88259d64a7be20567638a8a8832c3fac00146e70df4d7d7a",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_BOX_SIDEWAYS_HC_V4.webp":"92bd81e8ce9ab5b12feda28c330501176572280cd96534b7ad81ffdb7c2e0fce",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_CLUB_PHONE_HC_V4.webp":"ee58a1a66da2f2bce2aa309a6949513163ec8386d0f3c04621a27c2791b89209",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_CLUB_PLATE_HC_V3_1X.webp":"98ee125eaccb491308a7440e3b95b00d98faca06417151c783606d456718d3cd",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_CLUB_PLATE_HC_V3_2X.webp":"d85ab4fb478fb0a768404c7c277cf2015b984fcc1aca4bc2cf29dae52fbfde83",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_CLUB_SIDEWAYS_HC_V4.webp":"d1ec9780111ddccccd08421ee9f154c8b78f5c231a7626e22b7329447fcf5086",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PHONE_HC_V3.webp":"936dfd304551b7db3d3fb12c99124a32d4663041580943a011cf5c44f60f8a43",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PHONE_HC_V3_590W.webp":"eb4067ad07ef36e0cf0eb2d9f1f53f07f9705ac3836caf1d7dfcc07207f42222",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PHONE_HC_V3_TALL.webp":"7a14818ea2dfcf4e72d5ebc789b014444d82ee4da7d5070068372d09b0211795",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PLATE_HC_V3_1920.webp":"ca143252ef4c5f08622e7a91cd23798ea194f053965342e1942dc52f5608680c",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PLATE_HC_V3_1X.webp":"e71daa3daca6cf69463d1019170c6d1b62bcd5cf4864fd2d7d06fe7d873cebc9",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_COACHES_PLATE_HC_V3_2X.webp":"4a801fe90467fd78268c61a45f4a255ada1e1f0939bb8d2461806bb06b218047",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PHONE_HC_V3.webp":"7457e8c62c978a2cc77bd2c70c5b6bb4d65a05421e43f4aa9894c6511305bdc8",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PHONE_HC_V3_590W.webp":"4f1f5b7c583ca4cb1f69f441112ca934619b054a852988edd935224c6f395c91",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PHONE_HC_V3_TALL.webp":"bc2c91c6a35e8a653bf3b7e1dfca8de267a6b271f2d5e1150cea25b6890760c6",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PLATE_HC_V3_1920.webp":"2bff022f293026d97d3ca7d89fd10e96cb2f16d1f7848a65d8077ab12f2e202f",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PLATE_HC_V3_1X.webp":"5a036aa591d71dfa4ad865bf309227c7b3e8a7ff142137dd927869bf76848719",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HALL_PLATE_HC_V3_2X.webp":"edd8fefed6bf44307ebd7117b251a991efded1246a81ac0b408959a1386e13fc",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HOME_PHONE_HC_V3.webp":"d80c0ce046963d6a42bb5596e62dd81bd81825e26ae90c4ed195a1609fa6216c",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HOME_PHONE_HC_V3_590W.webp":"2a5995f3deead78516146abb84d51fad2192328a3f3f6a5ff0ddff9bdf1491b7",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HOME_PLATE_HC_V3_1920.webp":"51dbfcebffe92950eab1c6a91e7f536152d911a9aa2c8620f1fc020cb0eab097",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HOME_PLATE_HC_V3_1X.webp":"8c3fb84bb6030f45cb4940aca62afbefd86c01c451e752a6ac247a396bb30a91",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_HOME_PLATE_HC_V3_2X.webp":"cc3594d6c3c1e25d23346d9220377ce4a09531a96c1c5e214eca55dcafdf0390",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_OFFICE_PHONE_HC_V3.webp":"a58f99e04621a36429183e978475e813aaae51a0f4278b5eef75027c4ebdb6a9",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_OFFICE_PHONE_HC_V3_590W.webp":"dd6ba8d71a081098644d53e19402b14b553c70aa6e6fe9c172f34fdd1214682e",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_OFFICE_PLATE_HC_V3_1920.webp":"3e8dc59897d006a00ca932ee5d3b9bccb9b26e973453eefe3aac903a016f107b",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_OFFICE_PLATE_HC_V3_1X.webp":"874639ec21541c22d7ad7339e9f78360cd942bfc212caf9d439c40f89963fd60",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_OFFICE_PLATE_HC_V3_2X.webp":"2a15cc93225392a1a5e6e03101f32541363a5bc2bfc124a85702a1c3fe0bc775",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SIGNIN_PHONE_HC_V1.webp":"a8fba1230436e640826c48f356d10df975662478045619ff1c1c31a0dd014ed2",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"acd078e03a85312119d85c58448648bcaacd0a6e7d98970a7c09ba71067325a4",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"703d47b5e998cc9e9cb989ad8ff8395c0d27b96288369f158e4ca1a80f314096",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"cd0bb25d816ab8ca5da49cb97951a7599d23966116193bd52f0ec8c215025581",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"822748d19c8818a0b7bfbfd12ba228aa75e28bd016ceb97315ef8e529742f208",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SLAB_HC_V1_1920.webp":"389327d4772284e50b008d1e44131d387f8d775b0508c755c85b571750515a54",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SLAB_HC_V1_1X.webp":"80fc27b7dda650439211e9fdfed4cf39879402c575d0dd825e1e21a458855fd7",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SLAB_HC_V1_2X.webp":"ef9ffc23e5d6282aa4aa380c31730d9cdbef8ef1db61d9cae2834d959fddfbd7",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SLAB_PHONE_HC_V1.webp":"2c3f42c1535450696a7705ccfae8ca73850fbe5d74873db28a3e2e54d4026e5a",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_SLAB_PHONE_HC_V1_590W.webp":"62fb4ef366327d62bced4a0fa96001c665da3f4b9e5e19ab72097d813c84e3b1",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_TUNNEL_PHONE_HC_V3.webp":"46658e906253793fd7cdc9315e90662cbd15b594125fcc7ceb27c39e6fc10a1a",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"9cdcf1b5394c71c51699aca6065b880460907355e291ad38b5a515a7d5243d3a",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"70abc3d8da35d559fc22258d14bd5e5ba79e87703bdf46eefe484c921378e7a2",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"d7527dcf96c798219e853c0ded939438660ccde8f239546b3c362d570b644640",
    "visual-assets/v10_1/plates-hc/rosequartz/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"1c9d43dfeb690bb6ad2f2ee085508ff84ecb8550f7f83e1f3d669b480c4c9d40",
    "visual-assets/v10_1/plates-hc/rosequartz/TILE_SLAB_HC_V1_512.webp":"e118f453476ba6c1b67d93f617e02b4cb2121537f77670e501cee1d84216c631",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_ARCHIVE_PHONE_HC_V3.webp":"4d8e85bec011056a5e0e32e9fbfd0e0902c27151a570df54e2dfa5da9fbf1cbf",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"03852605851198a253ee2c7d56ec82455306a8e1240ef72d2efc6c6fa580ca07",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"174cb6e5c2e5bacd6d6f81810ab99f0d86db212cf87a467298311b43f08914c1",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"8178cec6c377113869bd53b9d788796342905964a3937ca3fd0b550126a33949",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"b64172bb45321b69622af2c59199cd6a980882be6181aacb4fa7dbc03ab17023",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOARD_PHONE_HC_V3.webp":"0500685b843b7c547974fa0e99f314b4f1e62e136d9f2b3bbd286e4b18f62456",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOARD_PHONE_HC_V3_590W.webp":"80202d026da0c7e875a4ca8abd0fb1f8da1ff73514bd398488119c509fd3061a",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOARD_PLATE_HC_V3_1920.webp":"545aacf4c0522e6ab0e3a001e00d7fee15b0eee0b6f02f4bea395150f08353fb",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOARD_PLATE_HC_V3_1X.webp":"edaa169a2bdd72e6b61a19fcf3c14507205986bcad9917ca5063619a824cc796",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOARD_PLATE_HC_V3_2X.webp":"7f846732ead553247e9bebecb4869b7459379fe7510a6946849e4fe01d40b43b",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V3.webp":"bb1e6688bcbb73e30e9ccc40c5a2410eaedd995039738954f5a3521e18229acd",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V3_590W.webp":"5293332910b58522561ceb996cebe0f39bfe2249aeadbcc0e302183b9746e364",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V3_TALL.webp":"d500fbbe683be022e06360ad758e9dcbdd17a4ffc7e8ff9a31d003f9ddfd62c1",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"11fafa092f2b729e137344fa90f414570852562dee6a13bc8d7dfd3be6e6005e",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V4.webp":"43702318e97992bffac86dd1a492c0cc0ead82494923c2be6550460b3af66b05",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V4_590W.webp":"9088ff304c463c3fc2b047cd7e5fd27edd03da9374b6c83c3c545138c2ed28a9",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V4_TALL.webp":"c6745ed5318ec4a74be9a66b6e05ff092af16414fe74eff64781fa78e9e0c3c9",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"68fd62039c5174526e452e047e98e21e1102b8da14b2edccb3a3cd45259dbf86",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V3_1920.webp":"395cccf4f3753e74f9613ddde65daec4ae847b2186b6e92c425a62a33bc64466",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V3_1X.webp":"b5ef4a325a8dc219c9d3dd3988397d5276ef3cd109a51c40efa13e43814f2959",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V3_2X.webp":"329b3138e508db146a387039a4e462da54e4bbc325622b2e52a37248d7f08432",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V4_1920.webp":"d09ee08027c5c37b13d94d964136fb6bc9f74fc0c89477c781e3c80f62cb8d1f",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V4_1X.webp":"505d28ee58631ff6bf559145bce39db38763c2253d4d3442afdd6fa0f3ae043b",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_PLATE_HC_V4_2X.webp":"3583a77228bf81e84bd3009bc309501307e33c731a31e0bb6ca07bf8a7d0c5e4",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_BOX_SIDEWAYS_HC_V4.webp":"f98be93026c12838b35af30f58c0eda291fc1723812896de1bf6597962035e65",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_CLUB_PHONE_HC_V4.webp":"ccb803ee2a3a3e67e63fe1534be42992581f1cacc358af08015a35454b177982",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_CLUB_PLATE_HC_V3_1X.webp":"ac500fbe213ef23b9cd4dd2da7d5709eed136a9e61a8b222787134adbc84ab5a",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_CLUB_PLATE_HC_V3_2X.webp":"275ae05220d89487fe0aeba5e77bf34c59c599835d5e925d58ef29d2f2fd55e9",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_CLUB_SIDEWAYS_HC_V4.webp":"6bd6a1c575cbff2d73239324de2790e9a9c9872482eda8fad12e2731b7b3ca74",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PHONE_HC_V3.webp":"e50042841219eee1fb4a48ca98edab4847a8fb874edc7a3cbd3af2a09758a8a0",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PHONE_HC_V3_590W.webp":"2c114e977d6270bfdb7d2e648c8a6f86db8f4e9f2d66a24a4166678182ffab05",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PHONE_HC_V3_TALL.webp":"16e3ea60b8be848b3d03a7dd34bbac6cea3a1a80aae76c17998ce271debbbc6c",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PLATE_HC_V3_1920.webp":"47991454ecd952f1b8ad32d0031eac057d78e9b7cf8c1e79c5f7fdb59de731fb",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PLATE_HC_V3_1X.webp":"fe112fb18e3c43fce116b3b7a5842942ce8d90c38d6db938d18fc2ba62989c4c",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_COACHES_PLATE_HC_V3_2X.webp":"37ec078abbe82e0a8b1c0116291a7f23d537e7c1a9df4bc222e4d43d716dedb8",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PHONE_HC_V3.webp":"657d6d79e17ffc204ca18c46b117f8947e1b68575c14db048d7421bb3a2d3128",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PHONE_HC_V3_590W.webp":"34395157150e49b9fc7618c8b342f34a49d6a420fdb94e9d2f22bc0ca24446c6",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PHONE_HC_V3_TALL.webp":"37278344b7b6f4c135731d5ff2507d9a19e4e6b2f9829fd982ace8820f9de93e",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PLATE_HC_V3_1920.webp":"9638af6c5576e29467031f47afb593cc4c35692b694bfa5509caf540d43f21cb",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PLATE_HC_V3_1X.webp":"cedbc77d8a0d6281a0e13d66c0704b652c3394c1ee44cc8b694c27c387b339d1",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HALL_PLATE_HC_V3_2X.webp":"b4485baaff5b6413522c2b275742903d5e6b5b5eaae7f07f20147eb186df9b37",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HOME_PHONE_HC_V3.webp":"47e5d72cec1adbf2673374a0cabee2ecd25b106d72a369ebfb4ba6a59ad8cbf3",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HOME_PHONE_HC_V3_590W.webp":"26eb87e40e91e339697df798559635b4120a56642e96e7f40fdaef6eb0bdf7c9",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HOME_PLATE_HC_V3_1920.webp":"fef2b170c23cccf9a01b796c6f6fc2d0077c24bdf9143026892efc04fc8913cd",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HOME_PLATE_HC_V3_1X.webp":"26a34e4939975c4cc4c6e6457c576e2df31ec5723f851f51fcaf6db2192d4e0d",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_HOME_PLATE_HC_V3_2X.webp":"49cdf8ad62eb51e50f9f4e7b26e4cd993f5df9302602b16c0ae353d62ee8e8ac",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_OFFICE_PHONE_HC_V3.webp":"e5bf114590f8c047f25ec0af3ed0dbe923e2f2695f66ab1ec4b291f02e3affce",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_OFFICE_PHONE_HC_V3_590W.webp":"ae4c2e4e4e46520fb3182017f0a5f21354d236c9e9660d1696c9d9d3e944b7c6",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_OFFICE_PLATE_HC_V3_1920.webp":"ee68ac78a710fb2954fe429efe541bbfccd237d77b03ca4e2a7c2c5af361490b",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_OFFICE_PLATE_HC_V3_1X.webp":"de853044a2d2025ea5e23728312c565d79bf3a9389931d30ab2dfcea4fe2907d",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_OFFICE_PLATE_HC_V3_2X.webp":"ae3cdc04f42b3dd3067cc6cf6a8fcc7acf2a6e90d82683532f5fc8041c1f1c53",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SIGNIN_PHONE_HC_V1.webp":"adf71183bd33c62e400b171e905d6597cc1c53e0631b437556c30001f4451d2e",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"de20acf931392c8a013d5fe21dd2c2687301fb2566fcaa444f8286c7e3913483",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"38dd241f0b797c308813bd796bd02d4d9a30d7f08fc711b3f5f2f33f5097bb87",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"c539589bb328d76ade1b60d1c47404e491addb088ca5d6f0a754fd7260a65509",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"885d94c9858768f6c891c184564a0996664aba3bb08ce3c0e13ed6544f8dd4af",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SLAB_HC_V1_1920.webp":"8f6035737399df68e2563e358fbece26729f5b12c50c5bf6a708aa23b70878ba",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SLAB_HC_V1_1X.webp":"06e17e707697de09d67ec09e59cf2a3438eaeca0a11ccf2ecfce49d4f221b14f",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SLAB_HC_V1_2X.webp":"06847a40513407c4ec4f6945cac75d78f92056fa9f5eaf725bd4b89cf5b4447c",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SLAB_PHONE_HC_V1.webp":"500571bdb5fce33e09770bba391dc2337cdb8ed18245eaa00c71dc3d1f3d913f",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_SLAB_PHONE_HC_V1_590W.webp":"d5c5c58b9007e3aa1aa5a5b97481756f4f1dde1c7bda38ed8396c503221de686",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_TUNNEL_PHONE_HC_V3.webp":"67290e10b30386c96dbce7f66a4435d7b00e526c32def840877c334de1183872",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"35260c54ff4d5f4e3f0e33db4e0766ec31296b767a840236520dfd60be672dd4",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"6caebb330e7a53509a5f043f1cfeb7ba3665e2044f18ce0f512e4565bc465f87",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"a78af03a3f25c31da53935b92fe84adb86ac2d4311bc41210e11b7c8ffc01322",
    "visual-assets/v10_1/plates-hc/amethyst/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"9c1acc8ce5839eceded0b2cf401cb3c911dbe450a43ea85dbda695a32bd71d8a",
    "visual-assets/v10_1/plates-hc/amethyst/TILE_SLAB_HC_V1_512.webp":"98ba562037604750d4874780fde39d72460806d2c03de8dce615ff4e80c508a2",
    "visual-assets/v10_1/plates-hc/viola/ENV_ARCHIVE_PHONE_HC_V3.webp":"6d4f6466ab820cbd25d544541cdc9a5317b97c16eea0e6e037fc42ff58890e13",
    "visual-assets/v10_1/plates-hc/viola/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"e543ef7ac4ac0e764fe3614fa12281cc0328e34c615e027b0bbfc377051e61ca",
    "visual-assets/v10_1/plates-hc/viola/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"58ee6b496aab2fef0639f7d6d93d3f2f0af9a33137d40432cc6f840161bc96dc",
    "visual-assets/v10_1/plates-hc/viola/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"8adb5e11873995734c033ac7a559ccc9e9430efc8e160626de443af3f5466046",
    "visual-assets/v10_1/plates-hc/viola/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"6f00eb065e53e19befe93def414ad3d569840299ba377376159c851570e69b25",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOARD_PHONE_HC_V3.webp":"0551047f9672f3aa9549780c4cd525b14f846948e120ef98f8ab9c517a4edd6c",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOARD_PHONE_HC_V3_590W.webp":"61ed496125a4ca37843098c2232e92ae609675a87a98f7b7a69cd051b067c4f8",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOARD_PLATE_HC_V3_1920.webp":"f4ad8a594b1782c3630276549ae67980a1f83cf44584b405dcd208148b85ddf6",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOARD_PLATE_HC_V3_1X.webp":"88c04ba6bbea443c7dc025fd1d62df8ddf93e0fdaae37813f7a0e4bb19a2b1ec",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOARD_PLATE_HC_V3_2X.webp":"904fced9ae5d7bbf04e230aca725f8ac01dacaed08b386ee45cbc6c9d19522e7",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V3.webp":"f7a1445953ee7c47bb695d2e1cbde25feea7cfcc6027962162893da64bbd47d5",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V3_590W.webp":"be2a5f816f1cdc09b3c366d30fb85681fcdecdf0bdd07534a6e5fa738516ebce",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V3_TALL.webp":"a3e807b00f3f83738ea35387e8daa1058aca0f06cac2d4543bcb24d916354611",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"39dc062637ec2201c7d3d30269181dd3e8baffc9796cd9981beab66d8887a786",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V4.webp":"8ee5eb1b6df0154fba118861206f8473702428adef45d57377ec7d5ece00aa41",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V4_590W.webp":"a49776b990e683a161b97d3f9a63b5068fc5f2af32cbbdbecc3d921ea1816dbd",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V4_TALL.webp":"aab9c472e0318515b06765b409dd6157555771713fdd9a98074808a947a49d37",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"a4b17ee3ec5b1a63874d994852ee36d594c5df283036acff72996a3d7286ec51",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V3_1920.webp":"ea49f34eb2d13d6d27d4494b82413772a1fd49e2dc3585585a7e4911c62219c3",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V3_1X.webp":"bddc08e30a061c6018ce5cda7f567d5ae9964401504e371b6864221888da4502",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V3_2X.webp":"0ee863da3f2be17be572178ba0776d71621bd0b2639ad70adad433440ff5174c",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V4_1920.webp":"7a7ab3f638d5be0a2bc179eb07f915192dea641d04d5198315b405b3eb94c859",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V4_1X.webp":"30c0e7970c7ddf18693f05c1572c2831d63b044eccfd070fd020b7f9d7d383ce",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_PLATE_HC_V4_2X.webp":"c7baae650496ea8f285f497cd0223727b9ab5bb498a154ff5eccef28a34f0a4f",
    "visual-assets/v10_1/plates-hc/viola/ENV_BOX_SIDEWAYS_HC_V4.webp":"907b72614be26eecff34c268c4c04f766011bb05137dc06f05fa0a66a9e5381c",
    "visual-assets/v10_1/plates-hc/viola/ENV_CLUB_PHONE_HC_V4.webp":"970a8065ebd4e078de2956b17b9798bf64d390bfeac0c4741c7388aee9403c3e",
    "visual-assets/v10_1/plates-hc/viola/ENV_CLUB_PLATE_HC_V3_1X.webp":"47ad6c89ead17e76fe8cd60ce23fa86b4cd703536c6b542a833bac1d5acf97bc",
    "visual-assets/v10_1/plates-hc/viola/ENV_CLUB_PLATE_HC_V3_2X.webp":"e4271b23c01eaba8992dca102275ba9a4b3919b63aeff00e3b7d73d9bfca86d5",
    "visual-assets/v10_1/plates-hc/viola/ENV_CLUB_SIDEWAYS_HC_V4.webp":"b0e1374741ae440c81a2e54bae4c4ddc58491b1a7fe220b842f695afb4d71930",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PHONE_HC_V3.webp":"563d66d98220caa0b18068477cddaec14506663fae4ba73084af97930d9884ab",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PHONE_HC_V3_590W.webp":"a267a53621da6a7eb102bf7eae1776541888a4931aaec555310efbbebaaa6d28",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PHONE_HC_V3_TALL.webp":"7e21695f7297f2f4064c574a566f83321c713920651b352cd60c3372a3e2ee23",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PLATE_HC_V3_1920.webp":"fb764c7e04c9085905823cd761d2bffc0b2f70bedcb42559186df6845584c96d",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PLATE_HC_V3_1X.webp":"41928ddaaf57f3fd3736424fbcaa2edff04b68fc53492fbb865b176a2721db44",
    "visual-assets/v10_1/plates-hc/viola/ENV_COACHES_PLATE_HC_V3_2X.webp":"d00184a50cd48574f079e6a3939da64d63225348647a4eca686d94af9731be43",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PHONE_HC_V3.webp":"e844b6441f0f4ba34bf531f7be0444feac8f6fee0eaeda4b54e65d53b85ac690",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PHONE_HC_V3_590W.webp":"215d0cb5501f19bad09eaaf964dbdb3f8e6ab96a7fb44a09af83a3f98cf226f5",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PHONE_HC_V3_TALL.webp":"3bdf014b87cd4fba9d48ab3fce369ba33291eedb41b4b948785db350854e3e07",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PLATE_HC_V3_1920.webp":"faa91c5f06dd7f969cfec3216eae673440ddb85b46be64641ef8c9efad57f64c",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PLATE_HC_V3_1X.webp":"19a1187023e690c4d2700081c3c1e8da876c09ccbe967c9048fa1ba93777a729",
    "visual-assets/v10_1/plates-hc/viola/ENV_HALL_PLATE_HC_V3_2X.webp":"e8b19bf2284a7f80c345b804a1eb60d77b4df6c3e4e2a8d5c5bf65b178cea04a",
    "visual-assets/v10_1/plates-hc/viola/ENV_HOME_PHONE_HC_V3.webp":"321cf24dd1f4358c44a8f8fc6cfc3d31222685a31618222a3e9152ab2eb2e830",
    "visual-assets/v10_1/plates-hc/viola/ENV_HOME_PHONE_HC_V3_590W.webp":"9058c285c6c8a4691207319683e39ec946a0880ec8973fc6d6350450e57031da",
    "visual-assets/v10_1/plates-hc/viola/ENV_HOME_PLATE_HC_V3_1920.webp":"1810d7db5dd63a095fc0c9d76f80db6a695dcd905cf5b51c51db8aa809105cbf",
    "visual-assets/v10_1/plates-hc/viola/ENV_HOME_PLATE_HC_V3_1X.webp":"4599fc10f20d09cc5db3f86d43ec132625f1096c2b8c35e04694fa2cae298e2b",
    "visual-assets/v10_1/plates-hc/viola/ENV_HOME_PLATE_HC_V3_2X.webp":"67f999a4b7d6f213118082fddb44f6359760e69e2f79498a981c3c8265df7d6e",
    "visual-assets/v10_1/plates-hc/viola/ENV_OFFICE_PHONE_HC_V3.webp":"9cea7b5438f24984e0afe7668796cd1ff855b3dd7013246c3f56e317a5148726",
    "visual-assets/v10_1/plates-hc/viola/ENV_OFFICE_PHONE_HC_V3_590W.webp":"e9c8a3c6602bf5dd1079a8348bd3704942a584e7a1301068f59e507fc57fc671",
    "visual-assets/v10_1/plates-hc/viola/ENV_OFFICE_PLATE_HC_V3_1920.webp":"a930105cfa1b7c9cf2a1a184f075f3505d2618822a0926d2a2f50fbdadcd2af1",
    "visual-assets/v10_1/plates-hc/viola/ENV_OFFICE_PLATE_HC_V3_1X.webp":"248c9d3e5b507950b2fadf14112a0143626796e353122cc84487c3ff0ce0214e",
    "visual-assets/v10_1/plates-hc/viola/ENV_OFFICE_PLATE_HC_V3_2X.webp":"8a9fa46124b69ae6984c1431663e8572f809e77cfc25a9308dae1c693fbba83a",
    "visual-assets/v10_1/plates-hc/viola/ENV_SIGNIN_PHONE_HC_V1.webp":"4c1d39946a3eddb1aafcc0500f1e537dcb446155aaaa52f4972fc1924c82c0ce",
    "visual-assets/v10_1/plates-hc/viola/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"2d968fdd59b24f163726bcd888a7d59074b76dfb5197905647c1f2763daceb50",
    "visual-assets/v10_1/plates-hc/viola/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"a57266bade27260de918b6efc15c4edb613277489e857ca894943b2f60ba2485",
    "visual-assets/v10_1/plates-hc/viola/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"526a691695b7ce47cd659c8bfa4a9a8859971372f29645834f5a7e22cf3477f1",
    "visual-assets/v10_1/plates-hc/viola/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"43310db6faa89bbea4f22aafdb872d3ba0e436c62285389a8c4e86574e0598f9",
    "visual-assets/v10_1/plates-hc/viola/ENV_SLAB_HC_V1_1920.webp":"325e3fc88a0a4ba9378e002e38dc9d69ec1581ce8d1a44424d59e718a0f466f4",
    "visual-assets/v10_1/plates-hc/viola/ENV_SLAB_HC_V1_1X.webp":"9959003659ae7e2a28edbbc0243437c8eb9881ab2a3811aff1cd568885e0e56b",
    "visual-assets/v10_1/plates-hc/viola/ENV_SLAB_HC_V1_2X.webp":"449bc38689074bce5c47391d021eefe4a4ad8d32919fa0254de8b81579c929a2",
    "visual-assets/v10_1/plates-hc/viola/ENV_SLAB_PHONE_HC_V1.webp":"b9db7766f48c04978bf8f08903df4f1c0280c3b7c2815a16ed104efb413ba520",
    "visual-assets/v10_1/plates-hc/viola/ENV_SLAB_PHONE_HC_V1_590W.webp":"f4492138df041234b7b19ea5ce72a2c4fc7a8b2a5c89b82c43457212eec3aaaf",
    "visual-assets/v10_1/plates-hc/viola/ENV_TUNNEL_PHONE_HC_V3.webp":"243e0a7e50393a9628b960b84d4dd48b365890e2a6e007338ffba0d50536fdb4",
    "visual-assets/v10_1/plates-hc/viola/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"eb19168dae770cd84e170d1b62fe9ac1a5bb38ffd911b049c760e5ba0c1e1d63",
    "visual-assets/v10_1/plates-hc/viola/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"c559beeb8806063fa6ec82578ec15edd23d2843e03ecb4d45870f7bc913ceb5b",
    "visual-assets/v10_1/plates-hc/viola/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"c6c10e16820d1b266bd33a6d9747bc0d20e58f53ac334987a9560bc9b414fc46",
    "visual-assets/v10_1/plates-hc/viola/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"27df34dae0141ed0dc61b106ca2d64023afb49b121f61f3840557b0cc348e1af",
    "visual-assets/v10_1/plates-hc/viola/TILE_SLAB_HC_V1_512.webp":"07e2c0e592d0fe0c19ab218174361e411b252443b48401e623fbf9f79f7f0852",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_ARCHIVE_PHONE_HC_V3.webp":"d7b24db7eb66d89d6f367bd3b888b1eaae8beb2256378a42ad8656ebfd31fd41",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"b65c8ac66248c9cf482f00dd372e4e14c61948bc600e1d77fa47f6c00bb72263",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"be7312563a24c45515aea6bf17313326d5342171e99b5c18b63ae8853bed29f5",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"f94784404d87f0d7992e23e6abf8ef719d60e03cda194562bd599e7737351dd0",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"8e0e1065424c341dadeefcdb0464cbf91a1ae8519f6a09c6dd139466af7b455f",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOARD_PHONE_HC_V3.webp":"9f718977de10bd0a79762691e79c86e2f432ca426357ceedbf0aae23690e6866",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOARD_PHONE_HC_V3_590W.webp":"d9a2075eab54497580666c52deeb1562bf04bde95f7dfb4dfa95405d2a56dbe0",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOARD_PLATE_HC_V3_1920.webp":"8c5cb06d460d8bebff454d81e5682491da9b241117f29804ac7c93999f67905d",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOARD_PLATE_HC_V3_1X.webp":"946b288590e504ade545085e3b0c21833e9f3564eda33c464f628ed19aa35c44",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOARD_PLATE_HC_V3_2X.webp":"4e33cc5327f20fdf4bcef75bf4d6046d600adddc642a09362439283ce9f861bc",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V3.webp":"d12346f33a071b6183abcd8d6c703f63a82046bede0eadfb01942badf8554684",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V3_590W.webp":"8adf6afe79da220483f30e8bac0a3e38f289ec112b226e8a329a202de4ea93ff",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V3_TALL.webp":"b184c4fc90b6378395194841d234b4e1041c85b9d1ea893a2f5da3f2c6221817",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"29b1ec8bec0cc80e2fe629484e867278a8a9f352ae2029d8321b282e12ead21d",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V4.webp":"8f25902a2ad854496ba93ea2994e8c1650cb7636a31dc5124f4b51272601bb2e",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V4_590W.webp":"879ecb2bede36e42f42184e2f69f895d56d6519ee620d23d8f8ec3731a7ad4a2",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V4_TALL.webp":"6ec1756db46d99a299391800b36a2659a4acf25e111d8fcdd5d1fd053da9c98e",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"5627dab81c251d361e56044a40fd299dea1da23f783bbfcd1b3a3cd5fc01eb82",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V3_1920.webp":"e03b02488d7d1dab63e2f9b5c5f2ca49f53addc06c72c2a46b4911ecdca01dd8",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V3_1X.webp":"a60d98e9c669745a63169cd10b3f2b9bcd45138d0f95aee769b0696aab5427dd",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V3_2X.webp":"a1b0b49196293b2c6219ba5410e5dd02a9aea659626206ece5c089ac19470e4c",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V4_1920.webp":"5f9eea5a44058db18383899baec8caa4ff54dee21167bf1b255aba9e27ef3a1e",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V4_1X.webp":"b9b9c118921c134f9a3741fd6465c5139d0ec7611b7aa98bcd3f0f006e013118",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_PLATE_HC_V4_2X.webp":"05e479d564354fe7e17c5b7dd9b7f54b9e4c7dfeb787123e530d3948bfa7ced4",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_BOX_SIDEWAYS_HC_V4.webp":"e566ae80cc21d4640236ee9410f95405ee4375e9fdef5da04a7a458ccf00930e",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_CLUB_PHONE_HC_V4.webp":"3fc827210cda05877ff02f4f7dc9857e6650b0d0edb97358cb824b51cff2087f",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_CLUB_PLATE_HC_V3_1X.webp":"04a60bd85e14ec514bad60b4c3fb180cb30bbf015456eae479c5a8351491b60b",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_CLUB_PLATE_HC_V3_2X.webp":"2178fadd6a6ccf4aa8a97d555f410bc571d926ed31d1cb972565ec1bf6db6db2",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_CLUB_SIDEWAYS_HC_V4.webp":"a18780cbc5b9ca3df63d8f8cfcb102067741bbd01ea9432b832558ea15579e17",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PHONE_HC_V3.webp":"9fccd0c3da698a2da92f720e91d6cdf17ba8136e70e529d5c3821af5dffdf7b2",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PHONE_HC_V3_590W.webp":"29c6604f4be7ddaefc71b855ebd3d6431f51f90d882c05a45294ea845cd2b535",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PHONE_HC_V3_TALL.webp":"c25ea8765002ca96ca7e11e477ccc82837081c42331eeba0c86d51d6ab1bb686",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PLATE_HC_V3_1920.webp":"528ddf8ccce44e64cde8b441ef69d1cd6c19813498764f6e6e8809e77e1b476b",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PLATE_HC_V3_1X.webp":"1e427a277eed5d4f478782a9afd4f3bdfb2bfd95ecdd9766e95600f38184091f",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_COACHES_PLATE_HC_V3_2X.webp":"fd9d3523c28e0e9980f8c745c77bec10a2df703524da4e3db0f4102ccd9eb8e6",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PHONE_HC_V3.webp":"c4c7335d33cedfc1a67fd4d3d90c8eb3224063dbcf80f4e19c66bcf942525655",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PHONE_HC_V3_590W.webp":"47ee7c149a15b06a24b85a6cb5a8393f693e0c7ed02f89edc462e3acac63c225",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PHONE_HC_V3_TALL.webp":"e3ba80fcb9431e4f2eaa61fd461a2d71f003e0e1e259fae113fa9c5471065e98",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PLATE_HC_V3_1920.webp":"51788db75958bde65c19b7ac86d2ed18c5719c94330f1990425d144a800a319d",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PLATE_HC_V3_1X.webp":"b2496c7c7ff5ad406d6fd468e2153ee233ec5afd6ba21b7fddb3f5204df2b991",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HALL_PLATE_HC_V3_2X.webp":"06ff054e71953df1d347358190bd4848dc75a5163f9c3f854c365cc05fff8062",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HOME_PHONE_HC_V3.webp":"fdab971388d265cab4dc03aca4e0a115a2b60e230717256259d6b230910cea50",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HOME_PHONE_HC_V3_590W.webp":"925883f01d96f15969ddf9c57fb50437944d75c4bc0ccc9de72b6a43a88c8680",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HOME_PLATE_HC_V3_1920.webp":"0b988fb8d0d1ba0ee3dfc44821e433b8d728dde771b204288db0eae09b5538d3",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HOME_PLATE_HC_V3_1X.webp":"fabcecd0773b1188bae42ba2c550dda8c042480d1dc6e3ba777b54baf8414c5c",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_HOME_PLATE_HC_V3_2X.webp":"78d66fe1a4a9f7391684f41deeaf4a423d697c34310cc5585f3d790cc5f0e323",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_OFFICE_PHONE_HC_V3.webp":"e6b17dccc715a6c7b11b247bab0b614ca3c977261e5b755a75e0c72ab6271f04",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_OFFICE_PHONE_HC_V3_590W.webp":"b383e04681cca1c056aeaa2d95b14bfabf35547ef852804242464795a0f06c72",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_OFFICE_PLATE_HC_V3_1920.webp":"bc4d2b37db7b8db6caf071b71ce969d55f8a30366e081c297db22135034529a9",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_OFFICE_PLATE_HC_V3_1X.webp":"ca1e4329c3e4bfbba59081d6a60eb57ecd6bc85f296bca3742a6b3ccc0dc7854",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_OFFICE_PLATE_HC_V3_2X.webp":"06200305753aa525c93c977d989b6a056380639f114dbe6532a97c91e7c7e4f7",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SIGNIN_PHONE_HC_V1.webp":"8e50bbf38befad90323de847911702cd609f6cc93b9222519a663519262c955a",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SIGNIN_PHONE_HC_V1_590W.webp":"0e87c6ad97cd438119c7ff5f9a6e2bee40eebad642de6c6b53837da71bff78f2",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SIGNIN_PLATE_HC_V1_1920.webp":"1c350f92099ebc7ada06e5742bc813c6ac3b0eb8478735dc9daf888b1c3039fc",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SIGNIN_PLATE_HC_V1_1X.webp":"af1c8ba4da8f5d740797189e8f52426b6bff8f35d7e1661359a71074267eaab8",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SIGNIN_PLATE_HC_V1_2X.webp":"90a4e751ddcdcdfdf9b8a58581e2b9d389396b9b569390564f2d3471cabeda47",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SLAB_HC_V1_1920.webp":"834cb14a3716a10250831f7295b1287afbf0e166dae50724bda29f52ea315d2b",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SLAB_HC_V1_1X.webp":"ccd44ab475870cdd3cac5980fe59c5bbb9287fc41e1f0f7a19f5dd2a939a8992",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SLAB_HC_V1_2X.webp":"af3a5eedcbca88ed820954b0b8ff9b95cf43a26ca74a423ce1e6ca65e1b341b9",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SLAB_PHONE_HC_V1.webp":"d8a587a168ba2f2b720a646f4f40b3f7c71a8e6562bb8932be1bff9e6fa7e0bf",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_SLAB_PHONE_HC_V1_590W.webp":"c89aacaa6ab3657b87bb858e7547db69a54c3fa8e4d5e8df274b61c0eec39d94",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_TUNNEL_PHONE_HC_V3.webp":"0998ffafdc649c3b5241a0ea04c8e751e038d1c5faed6628b555a41f7aa042b6",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"17410bea374f63cc3e86c443dfc0c53c6e4c4b26d5ec1ae292c71723f21a6a8d",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"b61126237286923a993543d755a227e3b797de88a40d9fc6e7ad70419181a492",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"9fe99a0a2b6455f6852a5ead8273cac28d75136bf17034aa5cab8f4c519c40be",
    "visual-assets/v10_1/plates-hc/turquoise/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"b9e0b9580bc991254b39e8fd6d36018d3d52c7ff6eb8fa7cbf86b2c1b598f311",
    "visual-assets/v10_1/plates-hc/turquoise/TILE_SLAB_HC_V1_512.webp":"e701a16adb1e09defb76f2ea7241150322a06e971e027a0516aa2ab0fc6e6413",
    // R99-01 end
    // HO-074 (2026-11-11): Team V relit HC rooms (hair rim only on the lamp side), Start hall included, and the brushed-brass
    // wheel rim. Wired 2026-11-12 (Team G new-rooms PR); the V2 files stay as rollback until r92.
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PHONE_HC_V3.webp":"a48d09900ce069d902bb4c7d8db33990d27a5d6ae0c834ae27806e8aafc253c2",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PHONE_HC_V3_590W.webp":"d69a19159f98a8765fe61a9cbb33d978afe4f6ed5320536760a36366ff9d2a11",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V3_1X.webp":"e4d799f76768c145ce1b8638a4dcf24939d56a5f62c667765055dea89331bde9",
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V3_2X.webp":"57d1c8e521524e4774a71a8c592baed0c7bbe90c3843c4d6f74f2646bdbc7252",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V3.webp":"c0ecc05e75323bcc87532168f9b2f6dbcf1779448cdde825368948f09daaa293",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V3_590W.webp":"35965817fc159e097bfea856970918a9fafb045d6d6c70145638991c2d3699a9",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp":"d0810aa4db6b05d1e501ef7cc9d442639c1a8a7e8e7696c59e2489fce5b8d1fa",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp":"17ee745f97377284038c7cf643be3d17fa8153f80448325888980bd103494a05",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V3.webp":"743e19658a432b6fcf6ff8d6ecdc7e2ccea4a4b6221edf3bdc3dbe1fd391088e",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V3_590W.webp":"28a8f08a43ea409b35b02275cfcf6741b23ba5b897432df9e1da56de08d80e75",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V3_TALL.webp":"6f74f7503a231edad302bffde9ebdde01578835dcae2b089f9c4408a0918b666",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V3_TALL_590W.webp":"c2afbe5ad0edd820bf53c96cd492c97946985418307203a5b62ba592bd93467b",
    // R98-01 Team V HO-097 (Nik OK 2026-11-22): the League Roulette's rooms. The box room with the men further apart (desktop,
    // 1X/2X from Team V, the 1920 cut resized from the 2X master like V3_1920) and without the men (upright, tall, sideways).
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V4_1X.webp":"8964023329e251f6c0f6bb397d9884102b12a23f1153fbcdce58e52c5f4424f4",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V4_2X.webp":"2e11607b3c81fe2d149e101ceb218fba22a363261875cd990b0a655b41ca1f28",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V4_1920.webp":"a2ec972b94299f8d13acc9b47cf5b7c464be8bc10f0735af2bc04eb814a59a43",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V4.webp":"cfd2e6c2f84fccbaedec0aef863b3b48078b8248a417d7c7a728ff93b6f38362",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V4_590W.webp":"6e7cd018d5b4b44c78f01713299db714ff315a78f297cb041352e3c8e0fbc18c",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V4_TALL.webp":"7289250ff0774e8e19189ec5a7da77e4f860efd39bf7e94118e91e0a4748b3ee",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V4_TALL_590W.webp":"6dbd75cdc968e60cf5ab259a1c0e7c6ab1cc3a1ee9b9f5d021f457b1cb84e74b",
    "visual-assets/v10_1/plates-hc/ENV_BOX_SIDEWAYS_HC_V4.webp":"c7d4ba923d3d8e79ef7214b6472a9c7d091f6dee4cd92c70c8658b80b3952813",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V3_1X.webp":"485d49234ec0cb5d146f159aff45797615059be0549e2b3c6ca02a014b45a4dd",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V3_2X.webp":"f6e4309c3a6eb3f1d8ff96431123692966e619435ce4d9f0d46cd727c28ebf93",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PHONE_HC_V3.webp":"7309ab041d465de5d33ee05c6961ec09b7b62d1733259034261ccdf261831d1d",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PHONE_HC_V3_590W.webp":"3f85780b1d1233acdb97b00a354496934eb9a332f308e68d3a9f71a9c6f94f79",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PHONE_HC_V3_TALL.webp":"b4da66f6ae766e8a8f53550781ba0deb1779468912062e5aef133c9cdfb7544a",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PLATE_HC_V3_1X.webp":"00f9645c0ae5d6afc9c243fbb39569b94d4c79c801f8f9d89f7b65df11ee3ba0",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PLATE_HC_V3_2X.webp":"d33edef35518ecc0360e8cec64366c7bfdaa893707574f27c60db406d2b0134d",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PHONE_HC_V3.webp":"96d07f5ff4a89999e0066d307ffd57ddc47b364a22b1737b42b8347ac6c57f34",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PHONE_HC_V3_590W.webp":"b330e8e9aaef2e17f518a8e2055f3294486f688e0a216a66c1db8a0573f4ff4d",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_1X.webp":"74e481abb5015df7f0de895b9824ab15523d7ac57d874ded72f116f6f993212a",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_2X.webp":"6b93b6764c8acec75eb914459dadff29f226e5d5f337cecf94b1560cc8ba2de9",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PHONE_HC_V3.webp":"b045dc367db20ccb8d28744fcdd0d4e5bd5cdd778975755f6d31e24283144074",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PHONE_HC_V3_590W.webp":"266e38209a19347fbfd489a06d79093d81ebe1df1f80fe7892cc88482bcbe49c",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V3_1X.webp":"be179a183034999a13b5ca72760c37190b79a143a15173cbd1961b45d913044a",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V3_2X.webp":"6cbf56a6654b09356fc0aaa1e61766666de5820380e68f5f247549393bbabeb8",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PHONE_HC_V3.webp":"47bce169e439fc9746f7835645b81f580b0ed40505392a168cccc7c8b1af9ebe",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PHONE_HC_V3_590W.webp":"241c63a881d0b4587f4f02b6a03e196ba9b5082dad9993b284eb73d7c4a1967e",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1X.webp":"a3cff0e1a19d3cdfb4dae88c9ce119d567abf69ac810aea2ff1f369a6811d488",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_2X.webp":"cd27db4d0f613d2daeb981b04e89f7a1ef08176b3e28dcf91076766caeb9f1c3",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PLATE_HC_V3_2X.webp":"a54d7f316af5836816619280f3d7ae01bcefb3f9c40be044811dbb64d8c90606",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PLATE_HC_V3_1X.webp":"50a9b192d0b955e49ad593ae35a1a37ce3e99f39b4b58c8cae9fe57cab9b5c04",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PHONE_HC_V3.webp":"883c13cff07121df2c0ea6995849177b96bbb400e4bee1861435bf27ba6709b0",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PHONE_HC_V3_590W.webp":"81ca17b83518f843f7bcdac801ed6e08b86c8faefb76860ffc5ae44eca4732e9",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PHONE_HC_V3_TALL.webp":"e2575311665279583de540cf0b424139f1c9e24a1dcc8d6733fac4af6b9a9285",
    // HO-073 (Nik OK'd 2026-11-12): the Home V3 files above are Team V's final crowd stands (claude/project-thread-h23w0d a5af7a35f,
    // ho073/out) on the HO-074 V3 base. Art ledger R4: 1920px cuts of each V3 room, resized from the 3072px 2X (LANCZOS, WebP q90).
    "visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PLATE_HC_V3_1920.webp":"61ca6e708c01b35afd40c835c83270b39899406b06e10fe3bce3cc7fb4badfbc",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp":"1ba0645c41fc1f3a52f016283d264f9a0bf4fc47c674b44d5044eb891db1e615",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V3_1920.webp":"e000a6f6c3373efc8d480f8b85d7d1420e8d9cb2ef9d748ace32f9165bb5a67f",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_1920.webp":"5ada4ba0513d1483cf20564f55e4ffc9d40f6f5b5072e962d7cb05ffeea03a3f",
    "visual-assets/v10_1/plates-hc/ENV_OFFICE_PLATE_HC_V3_1920.webp":"24f7f10128f6a5bdd02be73935b1fb48a3ef9aa8aa59ba1fcc767cdf0e8ade99",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1920.webp":"7527251150400c86d9060b896e8759e135b087663c1224967a67a2f7cf7b8786",
    "visual-assets/v10_1/plates-hc/ENV_HALL_PLATE_HC_V3_1920.webp":"811fdb2a8e422dd0f1795c175c541c72a1d7fe8203b11e8a84131d90ad1b0ce6",
    "visual-assets/v10_1/plates-hc/ENV_COACHES_PLATE_HC_V3_1920.webp":"9479529b4f8d075252e1376e4464e6a90e97cd91a47a6d621d4aba1819711d3f",
    "visual-assets/v10_1/shared/art/wheel/WHEEL_RIM_V2.webp":"08a068706204783ef4f24599f72012f1dd88351556b5879ab7f2260a7ca385a6",
    // HO-068 (2026-11-09): Team V's handcrafted V2 tunnel room (Connect Players, Standings, Rivalry) and box room (League, Club
    // Assignment; TALL for 9:20 phones), from claude/project-thread-kxgun9 687598df6. The plates-v2 plates stay as rollback.
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V2_1X.webp":"2d68af513bb9c528dea77d99dfdf844c72d2e9cc38a9426d97b169a14eb8b588",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V2_2X.webp":"1ae3e25d16648eeff70e49f37324705498b70b8c76e9b72336edbdd8d3a9e638",
    // r91 sharp rooms (art ledger R4): 1920px cuts of the six HO-068 rooms, resized from the 2X plates, for windows over 1536x864
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V2_1920.webp":"547599ed8af2df84bcc0b24b6987f80ec0be9e5f66c23ba12ffa64d68d6ed644",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PHONE_HC_V2.webp":"486b214b797913a11e8d99246b058b5276067c7c85345ec39bf74f4a97e2cf75",
    "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PHONE_HC_V2_590W.webp":"b9fe46be16198be235cc1a78e0316b9b65c56525a2010087cb5583b6fd57346d",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V2_1X.webp":"f78da7395ca80138339403f4b9d2a3bb13f59932485f970a712ff8e1acc991fb",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V2_2X.webp":"cc0e47b42a5eb62d16232002b292cf406bfc091b1a85ebede86c75011bedbd29",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V2_1920.webp":"90405ea725f3bc29c6945029bda75d1c453f0ab0435d116a9b3e6418103e179f",
    "visual-assets/v10_1/plates-hc/PACK_CLUB_HC_V1_2X.webp":"2da72663a210c524ddce55ae7b4882386f3759c2ccdfb3df77f50574bdec39e9",
    "visual-assets/v10_1/plates-hc/PACK_CLUB_HC_V1_1X.webp":"402daae9c9f13535ed77babc57a79a7f8d0a2735b5be3733d54eecdbbcd5e0bf",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V2.webp":"77f9d3ca0ab75ac859429f94e3c394b0b7140953a947b153146cdfa1d7ab967d",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V2_590W.webp":"4b4d13629323d32a0023c45172ecd144d32dd299f81efa4b1ca8f8a64f4e7058",
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V2_TALL.webp":"6b479780883ce5acd51442dceba2e6c2264d22a1a743b9287552783497a7c66e",
    // HO-068 Codex P3: the 590px TALL plate for the lighter picture setting on 9:20 phones (resized from the TALL plate above)
    "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V2_TALL_590W.webp":"38cf744789f8abd4d5f54a811c6911be0d3c0971d8ecb2a52129c94986391025",
    // HO-067 Gate B2 (2026-11-09): Team V's handcrafted Home art V2 RICH (HC 01 + HC 02 V2, claude/project-thread-kxgun9
    // 9e334b234, project-documents/hc-art/home/), which Nik picked at Gate A2; the V2 Home plates above stay as rollback.
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V2_1X.webp":"01c65c91b7fca42b7bebd0b2f8012f3de201efe6cd012ff2059cf2652d3cab6c",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V2_2X.webp":"28c6f56205c1fcbf2db3df9b1e0292b02d5c272f4ed11f265774185d53cd37d8",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V2_1920.webp":"78854d59f1d275d7d5b8883c6ff0eb4e163657355898c201955d6fe3fa0d56b3",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PHONE_HC_V2.webp":"1b11bb0ceb356c2fca0dbf53be6460f1bb0654d20ca58db6ab8a34ce153e0c26",
    "visual-assets/v10_1/plates-hc/ENV_HOME_PHONE_HC_V2_590W.webp":"10ec8eb21b143385c93e81d006139917f7a84e5c80fd9b0f8862045495527fb9",
    // HO-068 (2026-11-09): Team V's handcrafted V2 rooms (claude/project-thread-kxgun9 687598df6, project-documents/hc-art/),
    // board room; the five HC trophies re-cut at 537234745 (TRO_HC_n renamed _V2). The plates-v2 plates and TRO V1 stay as rollback.
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V2.webp":"7bdabb62864e8aff82a73bfde7cc280dff09d4000e4e2057def059d9aad4fa4c",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V2_590W.webp":"29aa17194024b73a994c6102c7d7aeb5e67a543ac32a3d5f06781eff6baa7621",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V2_1X.webp":"1abf37913892043a9f859b9c4162bbb668210ee73f35624142bcc143ad06c444",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V2_2X.webp":"0cbaaa6e56ef0ee2c187bb38e3d654323cda9e3b1f09f15dad1517b0b5558be7",
    "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V2_1920.webp":"3f07c8a425b4085b2e38ada28cffaafb71781514b6270e6c2624ab585934f0c3",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_1_V2_256.webp":"30d7faa0f1e26d4c5959869027bc288ad6fe5da8201e9482a0e84d434df88d75",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_1_V2_512.webp":"ac3714e2a2f85c283a6055d6902375d65f0dfa534f763cbc2ed2b28643e19fa7",
    // r93 HO-080 (Team V, 2026-11-14): the Golden Showdown trophy is the winner's own cast-gold bust, one per manager.
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_DANIEL_V1_256.webp":"63eee81d577df25551d3d8fd873f15f959e15fe4b0057a76fd9ac39bb8204914",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_DANIEL_V1_512.webp":"2a8d4b6e55abe989a52138dc1541c57bd849e00955348996efbf58bb80184051",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_DANIEL_V1_1024.webp":"4b243c950d0913b172965535ad4b1e4fa866a0faf370c421d7371475d122d876",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_256.webp":"95166a9716b4a8dcd13dc35d50ea21987186e6c8917c8e4bc51a67cd12e41034",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_512.webp":"f473363a4d4a6391cf949e4593b0d12c55d11b5343e008ac8e4d27bc7874ae81",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_1024.webp":"bd49710cbd8d952342f512ff07334ae7637b04d5e5c549190f4f88e3866f1a75",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_2_V2_256.webp":"492ced301dea9ca03a4ce3a69e1db371c099145f73fcee10b7d972fc962b9a1a",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_2_V2_512.webp":"d0d16ec20d852dbbe67e4097bd287c81ae209e2be842a87864f327ff36ff4eea",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_3_V2_256.webp":"2a688f48b9de06bf49ece63acda96d27812f032c5d0fb1c38ce76af6321eaf51",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_3_V2_512.webp":"84a44c3a1febdfb5bdef6dd67866a1080d641bfb50418099adbf1e9a8700702b",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_4_V2_256.webp":"33695d4d1867bf038dd3ce83818d2e3d7904139ded414e29e3c90efbb76facd9",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_4_V2_512.webp":"e21bf542aa45056ea9fae93e44cebbdc42b916db3268c4a1c0ef81355269f7f5",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_5_V2_256.webp":"b266ac7b0937606d1a6565431c055f9879707c8431746fcd21173f3afd108eae",
    "visual-assets/v10_1/shared/trophies-hc/TRO_HC_5_V2_512.webp":"f2298767495804764f3a885294236ed1f6215215a9f6d6bceb1449529689906f",
    "visual-assets/v10_1/plates-v2/ENV_LEAGUE_PLATE_V2_1X.webp":"7f186eaba7fe87b9355c4a188e367a1b5633826fbe501151fb09615a0555699c",
    "visual-assets/v10_1/plates-v2/ENV_LEAGUE_PLATE_V2_2X.webp":"f9b440cf0054d28d0874bbd80139a252ae6d9d310cbb1cfdce3fa62f9c87e2b3",
    "visual-assets/v10_1/plates-v2/ENV_LEGACY_PLATE_V2_1X.webp":"f35969337c19c8cfb2d31e300a10487edf96a60c9154832ff3134c5ca1d0777e",
    "visual-assets/v10_1/plates-v2/ENV_LEGACY_PLATE_V2_2X.webp":"59aadb8537cc15df70e1dacbbb8a3205de39a13e97bc362028318ea0ed4b249c",
    "visual-assets/v10_1/plates-v2/ENV_RIVALRY_PLATE_V2_1X.webp":"3acf6b94f668d975ff47dc0427ae70d18a1b62958d37b81ba520ab2adba0d48c",
    "visual-assets/v10_1/plates-v2/ENV_RIVALRY_PLATE_V2_2X.webp":"2a638beb0ee6517b56a6e56796794535a8211b31e35a0eefd26c07ecdfe300ef",
    "visual-assets/v10_1/plates-v2/ENV_RULE_BOOK_PLATE_V2_1X.webp":"5458ada61fc342a416bece9653e32b189ce1c0a1f81bdf7a66857fbf00f11915",
    "visual-assets/v10_1/plates-v2/ENV_RULE_BOOK_PLATE_V2_2X.webp":"e290e31b61419f12289aaf3e9e1732509e0967de4e01f1379fbfd28dd62bc8c9",
    "visual-assets/v10_1/plates-v2/ENV_SEASON_RESULTS_PLATE_V2_1X.webp":"e09694f2727a0cebee427a8c4bfd4e80a0cd8ef82433994f81b9333a4a24ac7e",
    "visual-assets/v10_1/plates-v2/ENV_SEASON_RESULTS_PLATE_V2_2X.webp":"6421669af483fc747dcf9ee76b194dcf9e928a48d42dd1d59a4b813c5433d6ff",
    "visual-assets/v10_1/plates-v2/ENV_STANDINGS_PLATE_V2_1X.webp":"0185af62ee977ba6d5dc941cef48a9ca0ff8f843d0263f2609b0821a6e7526f8",
    "visual-assets/v10_1/plates-v2/ENV_STANDINGS_PLATE_V2_2X.webp":"eadb2d001cd0d1098d23c9ea3dc9187a0dd5083545c3850cffea235975e058f0",
    "visual-assets/v10_1/plates-v2/ENV_STATISTICS_PLATE_V2_1X.webp":"01f1da695e3f8a0568033bc3181d64abd76f321dfecfb14581f579ed59e3160f",
    "visual-assets/v10_1/plates-v2/ENV_STATISTICS_PLATE_V2_2X.webp":"6557f4f8a663a9ec07a895927ec2c06acb00a442c27f2556f7fb343bc44d7a26",
    "visual-assets/v10_1/plates-v2/ENV_TRANSFER_PLATE_V2_1X.webp":"1f156657ec806296ceb1d6dc9cb165a03c413a327b70926645a9088d55aa90e2",
    "visual-assets/v10_1/plates-v2/ENV_TRANSFER_PLATE_V2_2X.webp":"af5ae502ee11c10fca963fa8649dbdd617eaa96a6185ee5e8d34208ec008df5b",
    "visual-assets/v10_1/plates-v2/ENV_TROPHY_ROOM_PLATE_V2_1X.webp":"45444347a7f63e51e7f24e9deeb7f2c2af3017f0bf82ad8fb498436c564bb7c6",
    "visual-assets/v10_1/plates-v2/ENV_TROPHY_ROOM_PLATE_V2_2X.webp":"886e0bec255f61619f8aeb33c38ddb6d4d7ad427527561528d3a900c5898e960",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V2_480.webp":"f012186945878fdf66eaf6a642a47d300ce7af2aaa9434b15d5f2fe88bb2239e",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V2_960.webp":"2af3ae7e8086a619e9e507e109b035e932e0b87c51d559111e5f239697cbaebb",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V2_1920.webp":"fb4fbeaa32a5f14cae68037c27768ef1e4582861769b76bab1e8e3f4105fa91b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V2_3840.webp":"fbc03feb159b81838c76d0f4bd55c85e8e3f00b8288a35b33680ae222ddb7244",
    // r91 HO-071 (Team V 9c1fe8ab): the V3 "Honours Board" title family, the VS mark and the Home logo, copied byte for byte.
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V3_1920.webp":"f49eac263a3384abc3a8f2fde639fba5671460f1ae233a54188b1cf033591654",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V3_3840.webp":"9df7f078498c673b0f93c6bdfcf17f221d369545f6042957f199a7054697a68f",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V3_480.webp":"1e383fd21d7a523b1c77b51202cdd5198082628cbba22c1abf40793928d31c7a",
    "visual-assets/v10_1/career-statistics/assets/TITLE_CS_V3_960.webp":"798adab980215f2e35c28e35188b51fb5f6976dc26a3547d96bff80a4a296adc",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V3_1040.webp":"8907a752d99b33a94229368e83927a2e25933228371044ce881973da312f39c6",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V3_2080.webp":"8508dd9713cb0e26c6bdb62192db5af75448da7a4f87073a0c355059cf11b7aa",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V3_640.webp":"1bd6859ee30751530a794c4936db487fb6547ef622e8864c8c1cec2f7cd4eb62",
    // r93 HO-079 (Team V): the flat Home logo V4, copied byte for byte (the V3 files stay in the repository, no longer referenced).
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V4_1040.webp":"2b02c3bc57688c2ae73ed2fc35a337fed6415682d719db9d17785bb2fc407776",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V4_2080.webp":"2ba0843e6e9b3a20ca77e5d7b048d18f426bc6d6e39c1bfa171cf6f9c59c59dc",
    "visual-assets/v10_1/home/assets/LOGO_CM17_WORDMARK_V4_640.webp":"07e794e41c1a1700dd3f75ec5f50434ff1b6d3b95f289186eae39ac18ee850a0",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V3_1920.webp":"a8288dcddcb1ea7f93705345e6efc8644b2b09e64a926c03245ec196eba3e7a4",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V3_3840.webp":"7b3c90c27d6381b7a3ed9fd6381fa9f5baf509f1a16769bedb8da7af616a1644",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V3_480.webp":"e57a246685623c6944c87fdc369c96b6b7371c4b4df30a85a64318cf6f145266",
    "visual-assets/v10_1/legacy/assets/TITLE_LG_V3_960.webp":"de1c068d5fd46b6e4b851890c534c8a6927d2b09154afa62e43ee6f3230a4b47",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V3_1920.webp":"1d607a8d46da28ebd202bc876ce66cb404294c4c68e95bc8a32d242d4c23c1af",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V3_3840.webp":"97b07310e92dbbd2124fd3dc561efc9a083e1a0dd50ca5d754bc1205d75afe12",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V3_480.webp":"8f2feca2462177cbbf27d3f695991e9a13cf44d0a39f7ea744e3817d90c1402a",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_PHONE_V3_960.webp":"e65d669a0d70c870fb15ab733bea1a9241e98d3007bfa2e269fc46ac254f9f7e",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V3_1920.webp":"1d607a8d46da28ebd202bc876ce66cb404294c4c68e95bc8a32d242d4c23c1af",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V3_3840.webp":"97b07310e92dbbd2124fd3dc561efc9a083e1a0dd50ca5d754bc1205d75afe12",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V3_480.webp":"8f2feca2462177cbbf27d3f695991e9a13cf44d0a39f7ea744e3817d90c1402a",
    "visual-assets/v10_1/rivalry-statistics/assets/TITLE_RV_V3_960.webp":"e65d669a0d70c870fb15ab733bea1a9241e98d3007bfa2e269fc46ac254f9f7e",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V3_1920.webp":"5b4bc1594a4eb6d16d42ea7eb85623a521dee30dbd463399ebcc7831b422ae0a",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V3_3840.webp":"94238e2ce4cb2d707241a0c1f6d0c6860f1d70a84e86563c2b12907c809fee73",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V3_480.webp":"fae396b48df4c50c7a94ff92fe317f11d69490206470c7b64f662ed7cb1dce39",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_PHONE_V3_960.webp":"6cbcb26b4e1606f2b37c9d6b03c46028102d354d2921223adf42ea91ccdbdaf3",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V3_1920.webp":"5b4bc1594a4eb6d16d42ea7eb85623a521dee30dbd463399ebcc7831b422ae0a",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V3_3840.webp":"94238e2ce4cb2d707241a0c1f6d0c6860f1d70a84e86563c2b12907c809fee73",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V3_480.webp":"fae396b48df4c50c7a94ff92fe317f11d69490206470c7b64f662ed7cb1dce39",
    "visual-assets/v10_1/season-results/assets/TITLE_SR_V3_960.webp":"6cbcb26b4e1606f2b37c9d6b03c46028102d354d2921223adf42ea91ccdbdaf3",
    "visual-assets/v10_1/shared/wordmarks/MARK_VS_V3_1040.webp":"7149390b33d25ce9afe66c11f656bae16950c0ff21f339634837b609a0684055",
    "visual-assets/v10_1/shared/wordmarks/MARK_VS_V3_260.webp":"442c0a2d91c62dd32a1af6e67389013bca95840ce91a0e12919fc1e2406da11c",
    "visual-assets/v10_1/shared/wordmarks/MARK_VS_V3_520.webp":"b6babe8dc8248972624dd53d627c0326306745264737b4a4a8162dd86bc30e6d",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CHAMBER_MEN_V3_1920.webp":"7f8c435ee6cdc806c7fd5887944b295f6ca9d0753a09a90e2967134a33980577",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CHAMBER_MEN_V3_3840.webp":"b3c89fa418a0c35bb1dbe1a2560b4aa620ed4981c9760a0f06de4f2bbd3fcace",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CHAMBER_MEN_V3_480.webp":"4aa597e557e543abc301176a39bda31e72e5236635c889fe1aecfbbfed992a67",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CHAMBER_MEN_V3_960.webp":"3ad468f92c62537f872ee6f2dd8ba7c14fa8e797dd369edcb6fba656fc4da37a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CLUB_ASSIGNMENT_V3_1920.webp":"5dae2a8714c7f05cd53f6f10445b1570cbfd6bab344216a6a11e81cf1e63ea06",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CLUB_ASSIGNMENT_V3_3840.webp":"0e9708e4bbff72348e4729ffb5a1e930a21525f4111d50050189f15e7ec4bdda",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CLUB_ASSIGNMENT_V3_480.webp":"20c73e88d6ece1c2862db8dd8bcc182f07cf8505b2009b2cf86f5073f9190b07",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CLUB_ASSIGNMENT_V3_960.webp":"95ee98de1f13d8b0646d54e51a5e0acf2a9ad8c4157068673686f6797026309d",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V3_1920.webp":"3025c082f0169f8e7e708202792402bcbd0ecdd70dbc51c57a1ea4f86c969b23",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V3_3840.webp":"22f92a67429b283b73d360039c86bb954219335d9510205941e64af39b0f6335",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V3_480.webp":"970c24038feb3abcfb7a6fbf641efd0f08219d6be2c4c8331ecaab962220e44b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_CONNECT_PLAYERS_V3_960.webp":"ad2ecf6a740b2a68a90b1082a4f9843fce3430cd705e0dff83c8b4a363c9ff27",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V3_1920.webp":"7cf17f7c5a757dfcec36ed0d54a98228d8bc72645c3905e5d3694282ddcb40bb",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V3_3840.webp":"7266f821d8b0cb7092b1c31e8fc2aeab2d4affa242596f4f647c17f757ae1513",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V3_480.webp":"6b6032f2a987cfb53d4a47db66fb2529c56aa8ffab692f87a22a5dce37702b44",
    "visual-assets/v10_1/shared/wordmarks/TITLE_FINAL_WINNER_V3_960.webp":"d5bde06a27b332f695ec73a232d4d75202a4ec522cd5c93e2fc170fa0d04267a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_GAZETTE_V3_1920.webp":"f9f92780a4d02f4560158a5784036563122113fabd84d131c2e6872e50e4ac28",
    "visual-assets/v10_1/shared/wordmarks/TITLE_GAZETTE_V3_3840.webp":"57ff05c2fdcfad0704098365485b81f1db18e11060e9ac82daee730b86da8e2f",
    "visual-assets/v10_1/shared/wordmarks/TITLE_GAZETTE_V3_480.webp":"65a95d8be82b77dcb1cf7c36938519969d5efd7c4b8e8364b4e8a38795792519",
    "visual-assets/v10_1/shared/wordmarks/TITLE_GAZETTE_V3_960.webp":"84b6a40a327d37cbd691f1383df29e1f065f20e81959cd6668fb8ebfd769e10d",
    "visual-assets/v10_1/shared/wordmarks/TITLE_HISTORY_V3_1920.webp":"fd5b9a628d737bd0d9fe92149d436dcc8eb636c40754423996dab06226f64f05",
    "visual-assets/v10_1/shared/wordmarks/TITLE_HISTORY_V3_3840.webp":"1efe11dc981aad89c8d2017488eb291eec0fe3b6ee547c882922ae9652b1bdf6",
    "visual-assets/v10_1/shared/wordmarks/TITLE_HISTORY_V3_480.webp":"0528d3bfaf6bbd2688b9fde4dc162a1df6d889163ea76171afa27f8aef1534d5",
    "visual-assets/v10_1/shared/wordmarks/TITLE_HISTORY_V3_960.webp":"a66c1251e489a160682ef1f8e8048e4aef021cd9796afb8a338de729866b4ba4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V3_1920.webp":"3f850e37fc0120056827d291ceb50888022f0b900a6fd7f95fd4b86c011d5e3b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V3_3840.webp":"e2a9f1f1bba7503ae26d8a68fe955f8b3603301d51ea2c6671214387cf59b6aa",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V3_480.webp":"f3dea1a90091552d2f3abf31787143c44a33519420b1c22738f443d81f450e6e",
    "visual-assets/v10_1/shared/wordmarks/TITLE_LEAGUE_V3_960.webp":"0289d2b1c3b6df3d5ef161d8aea7c5e7decb7b88518daf9beb45037a4d66ec48",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V3_1920.webp":"cb0d5c04fd25ecc02787912b371bd7a23142c5b606c4218850116dbfca8aa508",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V3_3840.webp":"ebc3434c02a2411c8a69e85338a033e8598553cf541ef55c91a883fce5236aba",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V3_480.webp":"14ee92b1a52bb8afd066170b8bb214c58faa9b14bbf73307f657c2c34b6ae2ae",
    "visual-assets/v10_1/shared/wordmarks/TITLE_NEW_SHOWDOWN_V3_960.webp":"a894e7896a3232c11fb523d05067039a931bea6a5c2b4e397f7678998e599f2a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_PRIME_PACK_V3_1920.webp":"74ca1d92f16d9311e0a76d9f4ac93a70925c94f5326587560e052d7908c9be72",
    "visual-assets/v10_1/shared/wordmarks/TITLE_PRIME_PACK_V3_3840.webp":"79ba16368ebf0766fd9b72cb18e5fb3e2fbe9f194cca09ca8d670241319db4bf",
    "visual-assets/v10_1/shared/wordmarks/TITLE_PRIME_PACK_V3_480.webp":"9db38360ba0acbea42724893d32353c74f6bbdaf44dd41555c2c084402ed08fd",
    "visual-assets/v10_1/shared/wordmarks/TITLE_PRIME_PACK_V3_960.webp":"d5bc14b88fec73529451b4beb7ba3ca695fe21f9ea846f1cf39818791a2274eb",
    "visual-assets/v10_1/shared/wordmarks/TITLE_ROSTER_ROULETTE_V3_1920.webp":"b4d573318ab942969f6ebcc6f256a96cc8998bdb09bedf5b1ce8338fa1f286c1",
    "visual-assets/v10_1/shared/wordmarks/TITLE_ROSTER_ROULETTE_V3_3840.webp":"018086ac384fe933a1096c28c393da4202f560509a5e50170b1de84570a262f0",
    "visual-assets/v10_1/shared/wordmarks/TITLE_ROSTER_ROULETTE_V3_480.webp":"2e62c9844b1ad74c4aafd8c1db16e5a9c8b84e712a2e6ad78a013f54ef3976d5",
    "visual-assets/v10_1/shared/wordmarks/TITLE_ROSTER_ROULETTE_V3_960.webp":"3b1bb9d2a1f025be7caf9364941c7b012fe59390bd6be19e623899ca0b6d8593",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V3_1920.webp":"b20cf2029e52fda4e65f13c6007f249ad135e270da0341565e41f0d62fb3cfec",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V3_3840.webp":"2cc5daa5982668598ce5d8ff389df3632a7590794236139f06e278636924e7a8",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V3_480.webp":"a05e940d65748c5b9783c05926ed9141df72be76a0237c0403f5c8137cd3a20c",
    "visual-assets/v10_1/shared/wordmarks/TITLE_RULE_BOOK_V3_960.webp":"768f025ebf106e9ba557c9c7ea15f621231311b415d41441c87e192922181d50",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V3_1920.webp":"ca18708dce45ae1404857c8b377d5b568c1861e7d39e499905e16e355fde7eb1",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V3_3840.webp":"407d41cd81678ddf2a13b7f30dc4199a99b51978ac3a128c4b5d1796e5c433de",
    "visual-assets/v10_1/shared/wordmarks/TITLE_DEVICE_CHECK_V3_1920.webp":"fc8a7678d5559a3a9e1a8534934015c7e417198e01d0cde407a7161dc16c7724",
    "visual-assets/v10_1/shared/wordmarks/TITLE_DEVICE_CHECK_V3_3840.webp":"ae83e83695da2a03e8129024be96335e68fdf0d354cdd9fbc07c0a3b70f2dd84",
    "visual-assets/v10_1/shared/wordmarks/TITLE_DEVICE_CHECK_V3_480.webp":"3f75de18afc17f969cd429cc3a57c0a696481fdfd2251e534b8a8148ceae74b4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_DEVICE_CHECK_V3_960.webp":"e438faaf65b3ca4229a319d60d97aad8cfc52fd92e0f2214bd8efcfa7e5e799a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V3_480.webp":"97ece4d34c5bc80f6bae1ac59cb31132bb3439dd3c2a958fa09fef6cc528b73e",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SETTINGS_V3_960.webp":"e3baacf3b1a92af3def903117902a382a9ff68bac83ecfb2de6e44b2f60f3193",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V3_1920.webp":"109a0524399893cc79ee23a968c42ec57631bb8a69af564a085a1f6fc8ddd553",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V3_3840.webp":"136a2ae85b465e705547c285635d69a689582cb29eeee57fb54c7afe7948c3e4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V3_480.webp":"5da624959483ab554f7fd569ab076592971e9b89ae9a319a571a58c53e74e269",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SHOWDOWN_DRAW_V3_960.webp":"6d18eb558198353ec21351eeb6456526b0fd51af1fb828a12522c38fc7c9d92a",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SPECIAL_PLAYER_V3_1920.webp":"17feb5128027194f35145b76f4c774bbb92745960255a66368a9df7df99be3a5",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SPECIAL_PLAYER_V3_3840.webp":"4dcb3207c797d71aeae1e8bdb8cbc74f947f550b9d119298c7c5abf5e1cffa9d",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SPECIAL_PLAYER_V3_480.webp":"19e77ae252b8dbc570783518cf0227d41f2ae9c33e97e35c41123a3284331efb",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SPECIAL_PLAYER_V3_960.webp":"e370aa2ccabcfed07a7f7948156d4228981cd58ce0d89c737239ab6a7f188a55",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SQUAD_V3_1920.webp":"e9df6150786685232830c8f643e71184708909b06cc546c88ac9e807bda1ce28",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SQUAD_V3_3840.webp":"ea38e547ff73f27d1a40d48502fc049ce00d46c58c8780b09b2ed4794946a4c7",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SQUAD_V3_480.webp":"fc1b65afb867fe4485505fd2836486740b7dad47705e0b48e062987eccee146b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_SQUAD_V3_960.webp":"e13adc32592ee1b60a4bf67f093184dd4ff974235bc9b32c87f5b2b142c44a05",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V3_1920.webp":"92cee190e8d62b737060a723ac2a82eda6f401536a705ea1a2cfcb276fe40685",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V3_3840.webp":"ff40d597eeae2227f1690ce3c332ecf5afba0cd07b6bca0f9f6c0bca7cc33d4b",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V3_480.webp":"d6ace5c8313818ac7535f11913a3fb363340f74959031cee46f2ca18ac251191",
    "visual-assets/v10_1/shared/wordmarks/TITLE_STANDINGS_V3_960.webp":"514d30cd75386fff0d2c1b076a842b02d8d5e077548e11b2da68c1de12dc6458",
    "visual-assets/v10_1/shared/wordmarks/TITLE_START_V3_1920.webp":"ff8f8e03f6746ea41ec795d95f478b0bd40d7c16f2e8450449a8a65eb6d3a078",
    "visual-assets/v10_1/shared/wordmarks/TITLE_START_V3_3840.webp":"a3fdaf77a519b1847de9e4e771cb2633afef0e9ce75e412dcf1ca7028f9a1694",
    "visual-assets/v10_1/shared/wordmarks/TITLE_START_V3_480.webp":"046bf2d1a7a1bb90ad700f6310ea2a1d5f470213477437ef2b9c81465c5e2977",
    "visual-assets/v10_1/shared/wordmarks/TITLE_START_V3_960.webp":"7febcd5901cdbad0121f4d7296880783dd497ab11cb86c05833fd8e9d7aacae4",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V3_1920.webp":"b4cbeb2314d2174a589958fb85d53596145fa6f6505b1127ebe37e44bda55702",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V3_3840.webp":"fa145ae525973d1a0f8a6d14d75339999b36928bc59ebbd13fde3e4a346ae0cc",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V3_480.webp":"38394b5b0f9a2a95dfece22e65b9a9724ddff1344cb384cff2e7571af47e18e1",
    "visual-assets/v10_1/shared/wordmarks/TITLE_TRANSFER_V3_960.webp":"ca05a3b173c0f6e9169d06af49e35186dc39789d6c339975b602dce1e81bc699",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V3_1920.webp":"909a6525552de3f174fb317a1cacba8124dad713cb7f13fccdb66a799805ab74",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V3_3840.webp":"840450bd99429fde7a176e8ac8644e0b03db7dd63e88b1541ccd9d7dfab70401",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V3_480.webp":"feb171dc0f8130a303978878d977f175c044976eb4ec2f518186b9144fc4a9ac",
    "visual-assets/v10_1/trophy-room/assets/TITLE_TR_V3_960.webp":"f8576e660ea233c76c650b2152e3699643db818af16c4efaf62d1622b2631ef8",
    // Unversioned names shipped while F9c was not running (r86 Special Player, r87 roulette room, r87 Gazette). Their bytes are
    // pinned; they are first generations, so nothing older is cached under the same name. A change ships under a new _V<n> name.
    "visual-assets/v10_1/content/gazette/GZ_LEAD_DRAW.webp":"54534295ea82979d7cccee5feb69830a290f29f6bc9f1a2ba8f8860a94b4fead",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_FINAL.webp":"c88e149ae22cf2a43f2fd60e5851500f44da8cc470440ee3ee5a73343438e363",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_GOLD.webp":"2cadac839aa84a4319ec108c15b0cc4bb24477e72c5966184f22b50f078ba026",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_PRESS.webp":"228e11148ab253199590499d3ff1f193648dafae1683719375a5da3a9ba480a7",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_SEASON.webp":"3c33e6823a01b8b977026afd8400e2a432d31433e385023b05bfa64f3e216f8f",
    "visual-assets/v10_1/content/gazette/GZ_THINK_DANIEL.webp":"51dab2234e2477cf403c99d33ba18446a9433d72c255e75547426a7918170a0d",
    "visual-assets/v10_1/content/gazette/GZ_THINK_NIK.webp":"e784ea13d111d71952cc1a19ce1b951728d910b8974ec1e941fd0c75dd3316d7",
    "visual-assets/v10_1/content/gazette/GZ_WIN_DANIEL.webp":"1087e684e01ea45d1d9d4b88c65bb9a841e9f43295cbf6e8bdafff0c56d46a5c",
    "visual-assets/v10_1/content/gazette/GZ_WIN_NIK.webp":"471173df754656a8d6eef7c1a6cd9a10141cc18809709b44464427775a61dab6",
    // HO-068 lead queue 2 (2026-11-09): Team V's handcrafted house Gazette photos (claude/project-thread-kxgun9 a69f324c2,
    // project-documents/hc-art/gazette); js/touchlineGazette.js draws these, the first set above stays as rollback.
    "visual-assets/v10_1/content/gazette/GZ_LEAD_DRAW_HC_V1.webp":"f38de3960516189becabe9f08b7dacb21245f0bcba7cf88b1350c6f2c4e3871d",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_FINAL_HC_V1.webp":"f4d1ab68aa04946d3296a8762ed2c3c164ec538cd7809688ad3d28755a5d2c7d",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_GOLD_HC_V1.webp":"c57e4402d4e090b66a4e0efd2059141e960b728b980c934d9899c9d26ee9be17",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_PRESS_HC_V1.webp":"b111096438431c67e010a71cc5ccfe5c3c5768e40ce19d450f3cf464efadf26d",
    "visual-assets/v10_1/content/gazette/GZ_LEAD_SEASON_HC_V1.webp":"d1aac5a27985a91d7c979d7b91b62cdbc9756223c8ca2ea4b87a5dbab4027f27",
    "visual-assets/v10_1/content/gazette/GZ_THINK_DANIEL_HC_V1.webp":"9d1141300ef7ee0df6e7c0aa55a2dd81bf34db8a5ce31122d5550f3a78f8dddd",
    "visual-assets/v10_1/content/gazette/GZ_THINK_NIK_HC_V1.webp":"ff1895e5747228212f418129fc35f7b65b1b7e01f3004ef304e28bee4dd37c2e",
    "visual-assets/v10_1/content/gazette/GZ_WIN_DANIEL_HC_V1.webp":"92952440339be34e7d3ef3bdba5c73e7ff4ff45086ca7701232576255f78a0ae",
    "visual-assets/v10_1/content/gazette/GZ_WIN_DANIEL_HC_V1_2X.webp":"6dd86855a3f748f8e8ef3f253f9201b6da6f4a74321bbfa27dc227c753f5fb80",
    "visual-assets/v10_1/content/gazette/GZ_WIN_NIK_HC_V1.webp":"3cef2e6ab3b35036556bdcea766e1cb0e7ab7f099050238f21e87d7cdcd5388a",
    "visual-assets/v10_1/content/gazette/GZ_WIN_NIK_HC_V1_2X.webp":"47f5b6de67d6d060455427378c913a770ed604a2cc984d637ed1bcf52a251d24",
    "visual-assets/v10_1/roulette/assets/RR_HAND.webp":"d6e94fed85ed77554e648130ba7169600fd6dd278a90a39b88ccb9dd14c877a2",
    "visual-assets/v10_1/roulette/assets/RR_HAND_POV_P_V1.webp":"32a092db7824bd9f2820bf6660022a949b3bfb30080bb4331a1c7285ff6fcfe3",   // r93 Team V HO-081: the hand from the shooter's eye, upright windows
    "visual-assets/v10_1/roulette/assets/RR_HAND_POV_S_V2.webp":"c8a98fe566fb832ce1a9ae97b00278e21ec2b8f9763a4d14a3e284818a7ee5ad",   // r93 Team V HO-083 (redraw of HO-082 at 40°): the hand from the shooter's eye, sleeve from the side, tall desktop windows
    "visual-assets/v10_1/roulette/assets/RR_HAND_POV_W_V1.webp":"d85b2ef66f512afd2d1845579c08efda9a7c6d25d9cdba5ed114dda5c3cbe088",   // r93 Team V HO-081: the hand from the shooter's eye, landscape windows
    "visual-assets/v10_1/roulette/assets/RR_ROOM_V2_1080.webp":"3a7b0a2f1330e1a163e475ee4955cda5337d9494e8cba62340b4e709b00e4c09",   // r90 Team V HO-059: the café room on Extra (1920 px)
    "visual-assets/v10_1/roulette/assets/RR_ROOM_V2_4K.webp":"81e9927ce81f12ccb258fa49269b11f278d3778c7a351dad92973a24863c48c5",   // r90 Team V HO-059: the café room on Ultra and 8K (3840 px)
    "visual-assets/v10_1/special-player/assets/board.jpg":"e5eff37ae5c37939bb82117b20ee971caae8c3be4cd74f58990f4fabfbd6788e",   // r91: r89's yellow boards back, the same bytes as their 2.2.0 pin
    "visual-assets/v10_1/special-player/assets/board_night_V1.jpg":"86bf0242453d8dcb4eb3dfd8d1f670fd3926c6348b8fb6eaeaa6c62f2e90bbac",
    "visual-assets/v10_1/special-player/assets/card_black.jpg":"44c96b79f9b039d15c060d0a324f30ba03e25a9430f2bfab485685e3875881fb",
    "visual-assets/v10_1/special-player/assets/card_blue.jpg":"aa09951a2b4ada2fa263c539032d0acb4610bc4b30b2924f3fac5359b34eb9fc",
    "visual-assets/v10_1/special-player/assets/card_bronze.jpg":"6b3d9d9851a05cc5e235458d6347d1f8be2627ca9fc7a5ccb2a4b35b5c8e144c",
    "visual-assets/v10_1/special-player/assets/card_gold.jpg":"87530f5dd5aa878d4c18e792a2b1944fddb2ab1eb6fb689696dfa6ed7e8f8b62",
    "visual-assets/v10_1/special-player/assets/card_silver.jpg":"e8d185e723fdb22bec7584b70280e84d5a82cf2f67d0fab0a8eed066e9e061b0",
    "visual-assets/v10_1/special-player/assets/grass.jpg":"c934944069c19292de82af6d02202504cec98012664153ddd57ecbdbcee7d56e",
    "visual-assets/v10_1/special-player/assets/pack.webp":"61abaa0fd3c18c36f98bf5615bd93166b877723d3bc61e92b7b79009f2446eb5",
    "visual-assets/v10_1/special-player/assets/stadium_soft_V1.jpg":"1d53de91a9e99ce848b1fb88fcb246f5ff5601661fa923ae8c3650110d5a00d5",
    "visual-assets/v10_1/special-player/assets/stand_soft_V1.jpg":"7570680160c6124f3024a8a90642f3a0310c009032f9b9d3d7c95cdcd117c5b7",
    "visual-assets/v10_1/special-player/assets/stand_left_soft_V1.jpg":"360280d213e8542e09b0adf20e75c56720ac66a7d257248aa535000a156f0eed",
    "visual-assets/v10_1/special-player/assets/stand_right_soft_V1.jpg":"e760aba470f54a3b84fb9d2b7893b46e79018004af5401b49ce689b914430c12",
    // r87 final (gameplay/r87 9a9667fb): images added after 45c01a72, bytes pinned.
    "visual-assets/v10_1/icon-guess/assets/card_frame.webp":"03c227e9c0e67af579d396b64dc7a97df07cdde9d3e8f5dce71e053c3b29f52c",
    "visual-assets/v10_1/icon-guess/assets/pack_opening.webp":"c45097ef594fb7385b33c77ed2fc62558c9b150408a947da04cfdf80a2cb5a14",
    "visual-assets/v10_1/icon-guess/assets/pack_sealed.webp":"f01705c412f592eb7a8897ead38f157ba0c9b5cb417bf7109910cc37b81ca10e",
    "visual-assets/v10_1/icon-guess/assets/stage_desktop_V2.webp":"9ef6ff0febfcd69e95ccbeb215492fee3f14032c2013bfa4a7d8515c7d9c350f",   // HO-068: Team V house stage (hc-art/prime-pack a69f324c2)
    "visual-assets/v10_1/icon-guess/assets/stage_phone_V2.webp":"ec07ef4fde64dc492d28f8d954adfe8a5f69498f1277f306775d23a391c88f3e",
    "visual-assets/v10_1/icon-guess/assets/token_full.webp":"c92d861a2930b3526c6446d4a9f5275cdcdb4bc37cbf6ecd04a55e253adec82e",
    "visual-assets/v10_1/icon-guess/assets/token_spent.webp":"67935464fe41c4fefa56da9280c3ff18fb953127579138981392dae9f1e2ba93",
    // r90 4K slot of the Prime Pack desktop stage (HO-068: a 3840x2160 Lanczos cut of the house stage stage_desktop_V2.webp): loaded only above 2560 device px.
    "visual-assets/v10_1/icon-guess/assets/card_shadow_V1.webp":"3cdf20976ecac1e43073008b288cbebb15363b68144da0847477c34aa1180591",   // r90 Prime Pack smooth: the card shadow, blurred once offline
    "visual-assets/v10_1/icon-guess/assets/stage_desktop_4k_V3.webp":"3d75519892a1807c2f9994f104ae5fe219b05378b734de06a7cc8d3f00d3eb3d",
    // Team G Chamber Men 3D textures and uv sheets (r89, unshipped first generation): pinned like Team V art.
    "visual-assets/v10_1/chamber-men/assets/concrete_512.webp":"dea059b601bdfbedf1e001ccfb9a6bf2f20b318c2036f1275f279dcee0d0446a",
    "visual-assets/v10_1/chamber-men/assets/crowd_atlas_1k.webp":"685af7f6cca295c6ca93ca8f8eb3d4be8c956212e5aebcceadeba04cb76f4191",
    "visual-assets/v10_1/chamber-men/assets/crowd_atlas_2k.webp":"5aee1df9df63e7a0b41cedc2afc6c1ecb4f0f205628161b6b4ac473b20e4f7c4",
    "visual-assets/v10_1/chamber-men/assets/crowd_tint_1k.webp":"9e861b1b92da282b5f18f2f0f140e845307a93e466260d23bdef21b485f2639d",
    "visual-assets/v10_1/chamber-men/assets/flare_256.webp":"12570cfc16f86f1369119886d212fe46bdf6473c26c710748ad78fa69ee1bd85",
    // r90 ball: Innerscene Soccer ball (CC0) with match wear, one size per level (tools/chamber-men-assets/gen_ball_v3.py).
    "visual-assets/v10_1/chamber-men/assets/ball_color_V3_1k.webp":"794a99052be4578ed9ba26f5190fd277e4cf5fe797a45c6b4acb4d21c2968bbd",
    "visual-assets/v10_1/chamber-men/assets/ball_color_V3_2k.webp":"a333315b3f8ffd12753b3f34446b2b88cd75c872349732dd2ad6fd9971d70971",
    "visual-assets/v10_1/chamber-men/assets/ball_color_V3_512.webp":"1457f70dbda2bddfe825bf07c2b196d10f9192b828dff593852716693683a4b8",
    "visual-assets/v10_1/chamber-men/assets/ball_normal_V3_1k.webp":"311fe033e1fba306d9dba5020bc6b37253673ccd1f50ee6ba1f39c6e329a4967",
    "visual-assets/v10_1/chamber-men/assets/ball_normal_V3_2k.webp":"5c6527cf431b325e76e43ebed7ef28d049ee4174cbaa7aa7b20703536cd5a2b0",
    "visual-assets/v10_1/chamber-men/assets/ball_normal_V3_512.webp":"7d41db484cd5febac7bd63d9f3d4cd1f95e9c3b3ad8fd90cd3701bc6725bc6ba",
    "visual-assets/v10_1/chamber-men/assets/ball_orm_V3_1k.webp":"da644d05cd0a44b0ba89c8fe3aa7367e0b104095a159ff8cac189a1084061ba6",
    "visual-assets/v10_1/chamber-men/assets/ball_orm_V3_2k.webp":"8fdb45e9188d3c0450c526da550e113ef8f968a96c80939d6e8ee690ce39ddf5",
    "visual-assets/v10_1/chamber-men/assets/ball_orm_V3_512.webp":"adce6e0e8ab9bae88956174c057bcd3e88f43b3afe0bf4e993d4cc8ac84657d2",
    "visual-assets/v10_1/chamber-men/assets/grass_color_V2_1k.webp":"352b3c31c3abb1aa508335ad6f180c024bacdc2123c693f8a1637d01dd0e7e3d",
    "visual-assets/v10_1/chamber-men/assets/grass_color_V2_2k.webp":"7e2c5085d7619d9b800a993ad186d597e14a01d2dee917a2fd6b7590b867ac99",
    "visual-assets/v10_1/chamber-men/assets/grass_color_V2_4k.webp":"d17c14b627fd98cda7677f09a5e70322f3495b76d1aba32509c73a45e152c38a",
    "visual-assets/v10_1/chamber-men/assets/grass_normal_V2_1k.webp":"76275aa26f5be1844ae7120dffce943c1514b5dd8606e9f5a31693b3d1f8cd16",
    "visual-assets/v10_1/chamber-men/assets/grass_normal_V2_2k.webp":"ef366c068311fad7ff2709710b3e1f89212a3f6c92723264f9a115d82939e8b4",
    "visual-assets/v10_1/chamber-men/assets/grass_normal_V2_512.webp":"7faaae03ae1beeb7ed22e525a632fb2cc82aa9a2d773f3a33fddae7537fe1be6",
    "visual-assets/v10_1/chamber-men/assets/net_cell_512.webp":"afbb689637ab87b186b9c94dba1f19f3cbe08c52cd7c00e6a68705ef8ada83e5",
    "visual-assets/v10_1/chamber-men/assets/seats_512.webp":"7d9300f95c3395f037324002b79bbdae8111267cc41fa17459efebc91341ac76",
    "visual-assets/v10_1/chamber-men/players/kitmap/ch38.webp":"505196d3708ddbbc5d87740317c58c6769edb8075836efb9c74f749a4f9c9eb3",
    "visual-assets/v10_1/chamber-men/players/kitmap/ch42.webp":"bb33144c964d6ded6352114f4492fcd466fc9a3d29cbe8f1aefd60d25be0305a",
    "visual-assets/v10_1/chamber-men/players/uv/uv_Boots.webp":"4943b6bcfa625b98df2f317b30dc6acfadf940d6c021560ba3a52dbda7d0e043",
    "visual-assets/v10_1/chamber-men/players/uv/uv_Shirt.webp":"351c83b7eff6157addc3e5169ec36aca479df6241cc9d40e4b0c692f1bb22431",
    "visual-assets/v10_1/chamber-men/players/uv/uv_Shorts.webp":"cc81716c55ebbb66c0b0d10598e098461efeba5c43c79c94ec2a73f8c2c74f42",
    "visual-assets/v10_1/chamber-men/players/uv/uv_Socks.webp":"d46d608202e9dc1d8b6fafbe45da624f72bf5d494fa2038ca861e4de2050bbc1",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Body.webp":"c70c712e364ae79081daee6b50bf579a81ecb28e7b8a9da22086727a3bc3c9b8",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Boots.webp":"650bab72bf1e02c2998682166af1565b7e92656debdcbc50a9f10fc88beb2f06",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Shirt.webp":"173aab84407049661a9dd3103fa653ba6142884a4eb281cb5db9a8333ad7c85c",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Shorts.webp":"060ff7ed1bc6272a936731d533503ad029cebe0bdf84962b5a7115fc2fe24656",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Socks.webp":"6c22e842c648d2d37aad88d85735df5c5d8e966a6161c3e6fdec57ea3ec0b33c",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Body.webp":"01b6827e129fb0a55fc540481d22e97826e1387e2b2773077e7fa7c2a6a69c0b",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Boots.webp":"8019b6e39605ac7d11c95ffa6653652b126c388b73b95341aefc2acd21246f21",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Shirt.webp":"70f92dd04458b5bd37d9153ce2e087917574f1624596b64f726b0fe593335782",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Shorts.webp":"34a62c138ff8811462c489ebe12bfbe16265c95e1f6a97c9876d1ab1295507b1",
    "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Socks.webp":"4576a46e30a2136cbe4133f4bcf8173bcf3ab9ca62e20af0c5ec82cb73533b07",
    "visual-assets/v10_1/chamber-men/players/uv/uv_remy_Body.webp":"ba8ca7f33938ff0a8fdee3dcddc59d0d428766b847c64cafe77792760f090451",
    // r94 Team V HO-084 (Nik OK 2026-11-15 22:02 UTC): the image crest pilot (5 clubs, 64 and 256) and the master shirt shading, WebP made from V's PNGs (tools/crests/HO084_MANIFEST.json).
    "visual-assets/v10_1/crests/CREST_IMG_BARCELONA_V1_256.webp":"4705d322ca811eaa372620428b4812eb8217931dc8399eccefd69b265648a280",
    "visual-assets/v10_1/crests/CREST_IMG_BARCELONA_V1_64.webp":"7b736dd2328c6a4ddab1ad9855eb9c8b6580389ae6a13213192bfb91559c1d83",
    "visual-assets/v10_1/crests/CREST_IMG_CHELSEA_V1_256.webp":"75f97e3106209e20de1a1cd7fe4ac8615cdbd06e6db3d95d5d2dd26860d7882c",
    "visual-assets/v10_1/crests/CREST_IMG_CHELSEA_V1_64.webp":"876259744773e455de376f818084b8d545011adcbb9fadad10bb8278a00faef6",
    "visual-assets/v10_1/crests/CREST_IMG_METZ_V1_256.webp":"1426c9d4cd3f0822bcdf4a03410dbc0a80e76feb6802a3fe859beb694f91099b",
    "visual-assets/v10_1/crests/CREST_IMG_METZ_V1_64.webp":"770c0aa206bbfb679f226a68e8e6b14b28b1056777db4ba19f3d5ec1e8237bd2",
    "visual-assets/v10_1/crests/CREST_IMG_TORINO_V1_256.webp":"bf0219980103fb626ddc9c09dd67412411753e9d58a81fd4c607cf841d16fc9a",
    "visual-assets/v10_1/crests/CREST_IMG_TORINO_V1_64.webp":"9dfcfa4424e403b5130afdffd074f0dd9acacc0a7233cd302c22e9931d5194da",
    "visual-assets/v10_1/crests/CREST_IMG_WESTHAM_V1_256.webp":"af999be652ffb826a5d1893d6f0dd68fd435ec38be330ac5d03e8f35a2d5141f",
    "visual-assets/v10_1/crests/CREST_IMG_WESTHAM_V1_64.webp":"c2f7691ff00e89d9821dd7027180eb83d634d55f4c0892f6ce8cceee5ae88cfb",
    "visual-assets/v10_1/crests/KIT_MASTER_SHIRT_V1_SHADING_768.webp":"7e9821bb99de29315cf48fc3b3dcf5a4d7541e048e278fc2a59218c690a75e80",
    // R94 ball slot: 512 px crests for R94-02's 3D spin, resized from Team V's 1024 masters (HO-084..HO-093).
    "visual-assets/v10_1/crests/CREST_IMG_ALAVES_V1_512.webp":"add321bead527a73558434d332d8f5ae3dc4bb07d03e538511a45990343d3085",
    "visual-assets/v10_1/crests/CREST_IMG_ANGERS_V1_512.webp":"bbf3897454bb4b510c3800f27b381ba15a6d86b19bd2fc190437b06b40470ec1",
    "visual-assets/v10_1/crests/CREST_IMG_ARSENAL_V1_512.webp":"07f8b8e9cfaaa5924b5ed24ac0e34c9df60c90b54eba9262b586a73bb5195bf6",
    "visual-assets/v10_1/crests/CREST_IMG_ATALANTA_V1_512.webp":"e67f190d0446a2b2d772b6de151fa3ca6a46f500f17fa765909e97b21a9abfb2",
    "visual-assets/v10_1/crests/CREST_IMG_ATHLETIC_V1_512.webp":"99f2aeb3a6462d5f9852d5159035b0df663d483d6cf0d0925099deda67d0295e",
    "visual-assets/v10_1/crests/CREST_IMG_ATLETICO_V1_512.webp":"b2e7f24609126185373a1924f18bdc4d4fe79f23142a8a38c4eacdac0cf76c0d",
    "visual-assets/v10_1/crests/CREST_IMG_AUGSBURG_V1_512.webp":"71e9b0d45759a237e1b03eb81675bb6c4b430180fcf6991a3926098efbc96a0e",
    "visual-assets/v10_1/crests/CREST_IMG_BARCELONA_V1_512.webp":"e156f333a2ed4ceb37b225d0cb21d63e2d73a05a455456f9614e9e69de5dbf31",
    "visual-assets/v10_1/crests/CREST_IMG_BASTIA_V1_512.webp":"3f7be0bfa5b0edbc323d55a055c4d90bcfd6d11766546338ddea4cbcc3386a82",
    "visual-assets/v10_1/crests/CREST_IMG_BAYERN_V1_512.webp":"592f3b47bad421caa1ce6ceabea5b15b1ef95a6f76700ed8e43a6d11b5165ee2",
    "visual-assets/v10_1/crests/CREST_IMG_BETIS_V1_512.webp":"f13a68a95acbde516bcd46920996c2486253c13f3dceddb12eb12e3b004821f1",
    "visual-assets/v10_1/crests/CREST_IMG_BOLOGNA_V1_512.webp":"9944418f9a30dc2d7d988a2e4d122bac35e6f3ed584f022c7d9628f31a91d992",
    "visual-assets/v10_1/crests/CREST_IMG_BORDEAUX_V1_512.webp":"a2791f56048bf259596e32e8689ada011ee1f3545c5eee01a9d6103cf678cc1d",
    "visual-assets/v10_1/crests/CREST_IMG_BORO_V1_512.webp":"ea1156b4b2b6761338a3b5f8f236a428be9d9474c8c237d3e19cc2685871203d",
    "visual-assets/v10_1/crests/CREST_IMG_BOURNEMOUTH_V1_512.webp":"8a475a1e9515b2959e5a1807ccd2e4e1dca7283bd91f033fe41bfccca692fb7e",
    "visual-assets/v10_1/crests/CREST_IMG_BREMEN_V1_512.webp":"c80c6ec2a3ce25b8d9f8019951119cca0acae2d071524b21594025390f8d1130",
    "visual-assets/v10_1/crests/CREST_IMG_BURNLEY_V1_512.webp":"894ad84b1cf86da0d5ce8f62561daa9cb3617f22691836608955e4449e98fc54",
    "visual-assets/v10_1/crests/CREST_IMG_CAEN_V1_512.webp":"cd41aa2542f36bed34c7fb15996423b60752cc35cd2b82e65514b7a8fe608c91",
    "visual-assets/v10_1/crests/CREST_IMG_CAGLIARI_V1_512.webp":"5513ba239a786a04a106db5f5ed16f076cd49ff9fa0f3227d1ded8db56a8e303",
    "visual-assets/v10_1/crests/CREST_IMG_CELTA_V1_512.webp":"7ff1d42b483b1a9aa8024a37e2aea522cc511d2c68e437aca18a63a1bdc48933",
    "visual-assets/v10_1/crests/CREST_IMG_CHELSEA_V1_512.webp":"8c1f85295ec8d7ac564c90692f72599e35e0f5958a4d0353b600e0b305f18826",
    "visual-assets/v10_1/crests/CREST_IMG_CROTONE_V1_512.webp":"db092757e442ab895e968da068d21f87d1171be5b1fcdbb7c9bc6ad5b6bfc066",
    "visual-assets/v10_1/crests/CREST_IMG_DARMSTADT_V1_512.webp":"a4300f58a94e562931a8d8c092c3492d47017a55338cf72a95c5f83138e6d910",
    "visual-assets/v10_1/crests/CREST_IMG_DEPOR_V1_512.webp":"5a139a4f46c96b68caf6054a1fc7d1fe973822f46f1ed2d9f6d0d9c724c9226c",
    "visual-assets/v10_1/crests/CREST_IMG_DIJON_V1_512.webp":"758813f1730b641d3b0854772d5330edafdbfb7faf234999733c1e7080447e3e",
    "visual-assets/v10_1/crests/CREST_IMG_DORTMUND_V1_512.webp":"7054bcf5a5f7026adcc19371ff94118727d73f6f5441242a94453c2a91739f55",
    "visual-assets/v10_1/crests/CREST_IMG_EIBAR_V1_512.webp":"6c0fca75798f02dff66ed74a6f640abe0ba10d2bd34a73404fedf37da2677956",
    "visual-assets/v10_1/crests/CREST_IMG_EMPOLI_V1_512.webp":"fdde794c570436fd810663d064b64e2e1f7cf560ebd3377c64a65ac817c7f1bc",
    "visual-assets/v10_1/crests/CREST_IMG_ESPANYOL_V1_512.webp":"6cf5c168f430a70d498f3197809171d837d30670336b0cc8cf00a43b7b05dec0",
    "visual-assets/v10_1/crests/CREST_IMG_EVERTON_V1_512.webp":"810ff2d9276d5ad4a33a1fbbef87399b9c1bc183e5d36f407def6736ac7ff367",
    "visual-assets/v10_1/crests/CREST_IMG_FIORENTINA_V1_512.webp":"0409226cd6f439559d7fdf4126a6a17d6d0e9aff497b0b758b6eccf919119241",
    "visual-assets/v10_1/crests/CREST_IMG_FRANKFURT_V1_512.webp":"49c94153d4f5f5ee97c935f26836ad972a16a0ecef7b72a8dc3c3afa976bde6d",
    "visual-assets/v10_1/crests/CREST_IMG_FREIBURG_V1_512.webp":"71e352b8224b62702cf4ba8543d858729933f95d797c3f5dbd985cee66c1f9b9",
    "visual-assets/v10_1/crests/CREST_IMG_GENOA_V1_512.webp":"4d47bbaa23a029a6976f9bd9da51430c52b3c3a143283ed739ee3b1fabaccad9",
    "visual-assets/v10_1/crests/CREST_IMG_GLADBACH_V1_512.webp":"3800f7f740442ab436ec62f6ce42e9dc28a1b50ef67785414c4f675a18f12ba7",
    "visual-assets/v10_1/crests/CREST_IMG_GRANADA_V1_512.webp":"af1502bf3bf231d1c3d77cfa265253b87176da66a51b6b8ba0e385e130373684",
    "visual-assets/v10_1/crests/CREST_IMG_GUINGAMP_V1_512.webp":"a3f6005462317addcecf3e757f41946c8a23195f713adf0cf6d0bb81420f3d7c",
    "visual-assets/v10_1/crests/CREST_IMG_HAMBURG_V1_512.webp":"1989161f427724bab16ecfc05606ea651cb4b6e0f9cf33a4ffb7d13bd78ba8af",
    "visual-assets/v10_1/crests/CREST_IMG_HERTHA_V1_512.webp":"bb8f433e5864a0719ebc01ffeeb399cf5c57d3d999579459930b8275bd1a34fe",
    "visual-assets/v10_1/crests/CREST_IMG_HOFFENHEIM_V1_512.webp":"ec84df72bd03268f00f7b800bbdf3f84d9dc4e5bcbea8559cb61c6fd4bcb3f87",
    "visual-assets/v10_1/crests/CREST_IMG_HULL_V1_512.webp":"054879c9200ac9cb7e4d5990a166bbd88fe56f5e1bb1bae4fafa3cba8ac63fd9",
    "visual-assets/v10_1/crests/CREST_IMG_INGOLSTADT_V1_512.webp":"6a03317be75a9714c6a23b1655356d702f7d1205e9a13e7997e6da5593d95b28",
    "visual-assets/v10_1/crests/CREST_IMG_INTER_V1_512.webp":"74f80bdb8a3effdd4ca1c9b32d78654dca8361c51f960e9c390a2bbdbf281293",
    "visual-assets/v10_1/crests/CREST_IMG_JUVENTUS_V1_512.webp":"4afec000fe0555565b964213ec97f13fd57086fa8939f97d08d2608bd1f1ea4d",
    "visual-assets/v10_1/crests/CREST_IMG_KOELN_V1_512.webp":"d52df24cbec3de7d6675cce26048c57e1d79eaf73792d04db7f10b034ea63770",
    "visual-assets/v10_1/crests/CREST_IMG_LASPALMAS_V1_512.webp":"55e87a84ebcd985835f63bbab4fd90aef27199b17f0403111e9a1ff950abfff8",
    "visual-assets/v10_1/crests/CREST_IMG_LAZIO_V1_512.webp":"d45389f662e797b3a7d93d88918aec1294e7de59cee36e5f3d84027c1e7eab7d",
    "visual-assets/v10_1/crests/CREST_IMG_LEGANES_V1_512.webp":"db59de4eedb66129614eaf841b409d6f830bda40cd564c74fd9c0d24665ef464",
    "visual-assets/v10_1/crests/CREST_IMG_LEICESTER_V1_512.webp":"5d06fb87128d5b5714a8fdce96273bd566af3b0da1c3b89ea68a0af143c02a0e",
    "visual-assets/v10_1/crests/CREST_IMG_LEIPZIG_V1_512.webp":"931f3a7ca3832bc30ebef7b518347da37073a020c40f81b2c3cd92628fcdb7f8",
    "visual-assets/v10_1/crests/CREST_IMG_LEVERKUSEN_V1_512.webp":"44e8623852735cc8791363a6162c558a13dcf0711052ee65dd8593fa37658900",
    "visual-assets/v10_1/crests/CREST_IMG_LILLE_V1_512.webp":"ce1f1056dc2c8a6e2565a147c715b3f20bcfbb35596711776d2fa0df7b03945c",
    "visual-assets/v10_1/crests/CREST_IMG_LIVERPOOL_V1_512.webp":"61a19347f3e9c4868f6ec28eedd20bfd84ecffc7e3febc2c42b204eadf238353",
    "visual-assets/v10_1/crests/CREST_IMG_LORIENT_V1_512.webp":"b4b72a22cf0b802e390c7212f5127f4b55a9816ca0a72c55889243647e4ed96f",
    "visual-assets/v10_1/crests/CREST_IMG_LYON_V1_512.webp":"847360d99f340c663a1a80f0877fe341ff4d71a860a33b55532d8925502e3fc9",
    "visual-assets/v10_1/crests/CREST_IMG_MAINZ_V1_512.webp":"7df86c9a9eaa37faeb9c66315e1168e558226851f47e998dfd1bb5c486ac350e",
    "visual-assets/v10_1/crests/CREST_IMG_MALAGA_V1_512.webp":"eefd201093b886983843ddbd283c0b7f49a773d9c08538bd4d03aac07c028190",
    "visual-assets/v10_1/crests/CREST_IMG_MANCITY_V1_512.webp":"6abbfd877ea6c8b7dbffe4242de0f95ddbf621e2a31a6235f018bea7c9114fd9",
    "visual-assets/v10_1/crests/CREST_IMG_MANUTD_V1_512.webp":"4c923c4610ec4847e26c26ff22c31e74ca7efa4c1d541cf9b8679c8ba3c00bcd",
    "visual-assets/v10_1/crests/CREST_IMG_MARSEILLE_V1_512.webp":"7ea594d99988cdc4dc78f1939af6f42c4c4b963d2c148eee9fd73bad9f549d3f",
    "visual-assets/v10_1/crests/CREST_IMG_METZ_V1_512.webp":"dd64bfc213a891fe2210e72cd4d77a40fdb5c5fd5e7f943fdb505d9633b0fb83",
    "visual-assets/v10_1/crests/CREST_IMG_MILAN_V1_512.webp":"555699ee435d4922733d9e46f32b3034f293103fecf2dee04c9f86650e819387",
    "visual-assets/v10_1/crests/CREST_IMG_MONACO_V1_512.webp":"d46cb302fa84a25bc309d58f1bc64641f8e340d03342d09a363f0c1c0df040b3",
    "visual-assets/v10_1/crests/CREST_IMG_MONTPELLIER_V1_512.webp":"f5f89d185d5c94ad4b50f3173d77dbe687ed2a26e403c145a15c537e36714163",
    "visual-assets/v10_1/crests/CREST_IMG_NANCY_V1_512.webp":"20f8b0eae50b91a2aa5b2570aad3e0b8d1c49dab04ae8f8c6dd1f4fd1cd7651f",
    "visual-assets/v10_1/crests/CREST_IMG_NANTES_V1_512.webp":"5f33858dde442ecc8d0874834160f43d690f9411886563e013c88fec66ede3c7",
    "visual-assets/v10_1/crests/CREST_IMG_NAPOLI_V1_512.webp":"7b1dba0416375b1b768124540a2551ac584ee483adda9608c307349eda2db5a3",
    "visual-assets/v10_1/crests/CREST_IMG_NICE_V1_512.webp":"b1f02d6890d4037d5f6a49f515b266ddba7e15061538f2dbaf0eef81334e4545",
    "visual-assets/v10_1/crests/CREST_IMG_OSASUNA_V1_512.webp":"ba39b1ac5aeed68ca4935708d27a76f55b81cf3f1442082d7495f3fdc20f7d3f",
    "visual-assets/v10_1/crests/CREST_IMG_PALACE_V1_512.webp":"ac1e311641191e3fd9aef5ec06c5b8ffbccf4b96f7344cdceaf5fd51e5b02c2f",
    "visual-assets/v10_1/crests/CREST_IMG_PALERMO_V1_512.webp":"c1c31919a38b907479f77647e205e890ab3cb8fde8f5c231603a10bfe52d2430",
    "visual-assets/v10_1/crests/CREST_IMG_PESCARA_V1_512.webp":"c216e6879594bc74514242bc66168ba8fd37a0f6bd47e6f1440014df39de2212",
    "visual-assets/v10_1/crests/CREST_IMG_PSG_V1_512.webp":"0a8c993b7647c7c8c930e83cb7984f43a74fa3897593e210456f6d89a7273f36",
    "visual-assets/v10_1/crests/CREST_IMG_REALMADRID_V1_512.webp":"3e22f86757f859d64a6444493c8015748d78b1890fe7b8e098d63afbe325b168",
    "visual-assets/v10_1/crests/CREST_IMG_REALSOCIEDAD_V1_512.webp":"282b1f926bf63a6d305c3fc2c28bc25f594f0735102c4c44ec6862bf0e711e02",
    "visual-assets/v10_1/crests/CREST_IMG_RENNES_V1_512.webp":"3e68192ad030c5a3df8624d712d37b9d9600b62b4ce44737f22704f90254e2bf",
    "visual-assets/v10_1/crests/CREST_IMG_ROMA_V1_512.webp":"7a1c068a25879c452c0259451fea949d35191a271f97ecf2e72f9023985c6449",
    "visual-assets/v10_1/crests/CREST_IMG_SAINTETIENNE_V1_512.webp":"cb686bf4f75b8ccf96055f99f8c8b256350095342f0a6c9f3b9029c8c7f4466a",
    "visual-assets/v10_1/crests/CREST_IMG_SAMPDORIA_V1_512.webp":"a7be4f9665de69ccffcf0ac503a7cbd46efcccb37d38aba1cda1353689abc534",
    "visual-assets/v10_1/crests/CREST_IMG_SASSUOLO_V1_512.webp":"1c294e1c5bcc2b9b872be67d047be1d97fb5016d5311e99e20cf06148a6f1b26",
    "visual-assets/v10_1/crests/CREST_IMG_SCHALKE_V1_512.webp":"2c996c2b36606da4803216f6611faa20de2c2389cca4b2269c6b0a5a23deabf9",
    "visual-assets/v10_1/crests/CREST_IMG_SEVILLA_V1_512.webp":"2438c72f31a1f1d027ae6c8d02f755335a9a13a632d7d199d4d64ae78f683228",
    "visual-assets/v10_1/crests/CREST_IMG_SOUTHAMPTON_V1_512.webp":"4712d4d6afba0573db4dc83033f35a7309be0214a0f51de85b377c597bdb25d3",
    "visual-assets/v10_1/crests/CREST_IMG_SPORTING_V1_512.webp":"65aa6586f693b72b2f37fe0c416548a12afc8989d1c0c982debceb31df89a551",
    "visual-assets/v10_1/crests/CREST_IMG_SPURS_V1_512.webp":"d66fc2b09debec442466e827ffa173c9d636a9fd17a5b31367ecbb984104f5ce",
    "visual-assets/v10_1/crests/CREST_IMG_STOKE_V1_512.webp":"9795910a646a68115de7bf5b0e20c9d5dd72689556c615ca709288edbf9cca1d",
    "visual-assets/v10_1/crests/CREST_IMG_SUNDERLAND_V1_512.webp":"c5af219934ce65d871a192bd02f0559a725cb5608ffa675561b98e4a13babfb3",
    "visual-assets/v10_1/crests/CREST_IMG_SWANSEA_V1_512.webp":"f35583efc460684ba61b253e34066f9f202bcd39d597141945f61e388a9aac29",
    "visual-assets/v10_1/crests/CREST_IMG_TORINO_V1_512.webp":"3edc9ead3928b6f8b10b6f404a18af18b84bc6c4778a971ac0ca6b9ad430dd9c",
    "visual-assets/v10_1/crests/CREST_IMG_TOULOUSE_V1_512.webp":"121689ed5672ca4321af30e69ec60f515e4388ad39dc427b035702006888a737",
    "visual-assets/v10_1/crests/CREST_IMG_UDINESE_V1_512.webp":"4a87eccb189b79aefdc26e6dd032ebd645e371e475b33d901ece40c87da9f13f",
    "visual-assets/v10_1/crests/CREST_IMG_VALENCIA_V1_512.webp":"46394bbeb0f363e483e662639620f6d539d143e8e2683a4c7b3aa5e41a339c87",
    "visual-assets/v10_1/crests/CREST_IMG_VERONA_V1_512.webp":"5df2099ca24a7e6749737d8797a9f3ef03ddc01293412a4b36fa1274e1e50946",
    "visual-assets/v10_1/crests/CREST_IMG_VILLARREAL_V1_512.webp":"7cf2a62ff73de9292290ab4a434d11c5aeba78d3d908c27e8755f17b6d4add97",
    "visual-assets/v10_1/crests/CREST_IMG_WATFORD_V1_512.webp":"2a456340f6e51e472ac74e4706491885ec12747678cf39e6b706053df2ef378c",
    "visual-assets/v10_1/crests/CREST_IMG_WBA_V1_512.webp":"71e49f532e76f9e08ed212b246587c95b8e0eeee4eae05e0f02714180e7732bc",
    "visual-assets/v10_1/crests/CREST_IMG_WESTHAM_V1_512.webp":"c8390c2dcc6df120af07cb6bdc2a83137918dd927f1fa305fa2560dfcebb1db9",
    "visual-assets/v10_1/crests/CREST_IMG_WOLFSBURG_V1_512.webp":"994be3732a266d48e0298e93e26045b39e4f274e4cd25604592cef3a95ac1a0d",
    // HO-093 (Team V, claude/project-thread-vraiao 78ca16060 project-documents/hc-art/ho093/): image crests Fiorentina, Crotone, Chievo, Sampdoria, Osasuna, Angers, Bordeaux, Guingamp, Nancy, Rennes, Saint-Étienne, Toulouse.
    "visual-assets/v10_1/crests/CREST_IMG_ANGERS_V1_256.webp":"9d6e1238fdedda44ac99d0caa4a5f7dcdecaadc960b31f80b75d2655513c0d35",
    "visual-assets/v10_1/crests/CREST_IMG_ANGERS_V1_64.webp":"eb8a11f759ebbb88b6522a9ea550a7ee4c22de2f21aaa99c1d289b712efbea4d",
    "visual-assets/v10_1/crests/CREST_IMG_BORDEAUX_V1_256.webp":"73c61804cc1ae05d1996da25d6cfc875da8fe5330b7df192e58852eed45cdb86",
    "visual-assets/v10_1/crests/CREST_IMG_BORDEAUX_V1_64.webp":"6378a43c71c2a1dd0e5fbbdf9f0419736f8d69b88f916e744092f41bbfae1360",
    "visual-assets/v10_1/crests/CREST_IMG_CROTONE_V1_256.webp":"eb49fbb0cb9d8fcb0686f666421230ca7f758cee1bf6d97a677dc49ef52c4cd7",
    "visual-assets/v10_1/crests/CREST_IMG_CROTONE_V1_64.webp":"7ad4ba19c88ed5fa941d3b42eec5b7d0a1430239613161f444f42f9ad425298a",
    "visual-assets/v10_1/crests/CREST_IMG_FIORENTINA_V1_256.webp":"7646f056faaa3ffa0fd554d220c16b5fd6e049798685641e6f83c6003c06f2b0",
    "visual-assets/v10_1/crests/CREST_IMG_FIORENTINA_V1_64.webp":"8807b71b14304456c53682e8ca7683df0016724142a99cbbafd5578b081bca1b",
    "visual-assets/v10_1/crests/CREST_IMG_GUINGAMP_V1_256.webp":"fb2188dd899478e2db66d7133c74b95979da91b2bf3d2e0f303fe40d74396ff3",
    "visual-assets/v10_1/crests/CREST_IMG_GUINGAMP_V1_64.webp":"4e5dbeb3f395e279dd826df39ac23b04f026d6905f84a9b8d0fcef849520f02c",
    "visual-assets/v10_1/crests/CREST_IMG_NANCY_V1_256.webp":"9468be7d803c3229e2db023795c109ed8987eeb481d1284cd6d6d46709d5c85c",
    "visual-assets/v10_1/crests/CREST_IMG_NANCY_V1_64.webp":"2ac35d1071193894e6401cdf3dbbb291a3cf4d4a97e2c9028186ec368b5bf81e",
    "visual-assets/v10_1/crests/CREST_IMG_OSASUNA_V1_256.webp":"9189238a8ba3b7a00aa470d5ec4e7e5603b5e0ef2a948ca7ec4e2f5393cb4fa7",
    "visual-assets/v10_1/crests/CREST_IMG_OSASUNA_V1_64.webp":"0801d178abd41a863e50ba94ae8dde27826c7c1af3b9cb5d0e257f2bc2045858",
    "visual-assets/v10_1/crests/CREST_IMG_RENNES_V1_256.webp":"9f566f527a1bb99ffbd471cda065eca8806abd9dbdd7bbf03289d7ad737cd96f",
    "visual-assets/v10_1/crests/CREST_IMG_RENNES_V1_64.webp":"c353a9e3219ed828c5d3e8ae133bbc82c743977d977332b107e7d6e09c7b117d",
    "visual-assets/v10_1/crests/CREST_IMG_SAINTETIENNE_V1_256.webp":"810fe73b2638849ed362e8c2f5dba8d342806ddc8c54facef1f23a6e8f454cd1",
    "visual-assets/v10_1/crests/CREST_IMG_SAINTETIENNE_V1_64.webp":"01028aea839f7287efb06a91f8ac932f7d11d62e2a78a700f8ffd4c7c1e2a2de",
    "visual-assets/v10_1/crests/CREST_IMG_SAMPDORIA_V1_256.webp":"64f3129e02f2d11f97f48f7187e54f7df6db9f01a93beacff093e2ddcb476ddc",
    "visual-assets/v10_1/crests/CREST_IMG_SAMPDORIA_V1_64.webp":"ce3ee34ca248a8c380e236ef30230d71652ae38681eca34525ca81dcca996047",
    "visual-assets/v10_1/crests/CREST_IMG_TOULOUSE_V1_256.webp":"470106c6705143bfe37e76bc3ce971481860b2196834605c3c802d9a986ab50d",
    "visual-assets/v10_1/crests/CREST_IMG_TOULOUSE_V1_64.webp":"a450c8a35a0335068eda93b8c09bc52ee8e4bc6ff74e16e8d2964bf9ee79f451",
    "visual-assets/v10_1/crests/CREST_IMG_VERONA_V1_256.webp":"d2b8537c249ec0ba528f965bdbd2367aa869e2251ab11d13b64d9e9e0b5b7a3b",
    "visual-assets/v10_1/crests/CREST_IMG_VERONA_V1_64.webp":"db0148b4d07760b8c7d6f0d33c4cd5dd6b452f493456b1b35096a314fbef2d99",
    // HO-092 (Team V, claude/project-thread-vraiao 78ca16060 project-documents/hc-art/ho092/): image crests Werder Bremen, SC Freiburg, Mainz 05, Darmstadt 98, Hoffenheim, Bologna, Cagliari, Empoli, Sassuolo, Udinese, Leganés.
    "visual-assets/v10_1/crests/CREST_IMG_BOLOGNA_V1_256.webp":"be5f5ed4dcc04cd657d207e9803a1e6bc145b8f1332da5b882db9554765fa942",
    "visual-assets/v10_1/crests/CREST_IMG_BOLOGNA_V1_64.webp":"31aab0b0225927d2970f9d827c7888c291b65d26694371a37e81a838afb586a3",
    "visual-assets/v10_1/crests/CREST_IMG_BREMEN_V1_256.webp":"c10348963ed08901b494d637c777c8ff1c3b6ae0762186b3da9a01f02cadcadc",
    "visual-assets/v10_1/crests/CREST_IMG_BREMEN_V1_64.webp":"7c50961b7dca02c89830cefc55bd3e0ce32b4496757efdc87c3d42264cfaafa8",
    "visual-assets/v10_1/crests/CREST_IMG_CAGLIARI_V1_256.webp":"ddf45478793c955e6e5761a501f221ec1d5fea5e7705a38424a8e57b98ff9089",
    "visual-assets/v10_1/crests/CREST_IMG_CAGLIARI_V1_64.webp":"67386bb7a7bbc653fd406270273baf4448693e7888f1cb349795684c7af4a295",
    "visual-assets/v10_1/crests/CREST_IMG_DARMSTADT_V1_256.webp":"f91d925497dc0324663fe62e516bef078787dd9ff27f06887cb8cf55eb5f278e",
    "visual-assets/v10_1/crests/CREST_IMG_DARMSTADT_V1_64.webp":"a72de7aafe3b0e23e72275a81b8263ad2138108eacf34a16e58fddb143ace8ee",
    "visual-assets/v10_1/crests/CREST_IMG_EMPOLI_V1_256.webp":"4dfd65231f35a9b688e386d96cd22cbc242d28b847d10a001f8824bee50d0524",
    "visual-assets/v10_1/crests/CREST_IMG_EMPOLI_V1_64.webp":"c3d6992403a58b23eeac2adcd717a03db33da1d7725d5eb3ce37f2361b1d4da1",
    "visual-assets/v10_1/crests/CREST_IMG_FREIBURG_V1_256.webp":"4101f9cc218ac16d21ee81c2c6108d27120f68ee9de8c1e3f4f17f5aef7c967a",
    "visual-assets/v10_1/crests/CREST_IMG_FREIBURG_V1_64.webp":"cd1ca3da5fcbc47f2e85d0c1ede1eb0cd6c1fa54aa49a6cd4fabc3df114c6097",
    "visual-assets/v10_1/crests/CREST_IMG_HOFFENHEIM_V1_256.webp":"28dead789b61ac56b52e1d4031d966d1b2bb24809f335e05887afb122428bfe6",
    "visual-assets/v10_1/crests/CREST_IMG_HOFFENHEIM_V1_64.webp":"058f454d7f5aee7b11766c212c781813acf884ff4f52f8d19f31a2ac0b59e0e1",
    "visual-assets/v10_1/crests/CREST_IMG_LEGANES_V1_256.webp":"3fed4fa16aab2f6da40fa615bb6d008a37298fcdfcd4191efb783e857f7f9527",
    "visual-assets/v10_1/crests/CREST_IMG_LEGANES_V1_64.webp":"708e40921e22c625058da9c60218243989bc2453cd5928da47fde0dd1951d6d0",
    "visual-assets/v10_1/crests/CREST_IMG_MAINZ_V1_256.webp":"02b2006d5d8751356a57ec1977909ea8e39202155ed4e040ac5437fe3ff52497",
    "visual-assets/v10_1/crests/CREST_IMG_MAINZ_V1_64.webp":"03429c078135c0a07346011ff4cb29c6f12ebed21d131df54cb2b29f4bc6dd35",
    "visual-assets/v10_1/crests/CREST_IMG_SASSUOLO_V1_256.webp":"9fff7335b9a4b5abf43393cf1e9ec0daac6e951825fb42bec07add666778a40d",
    "visual-assets/v10_1/crests/CREST_IMG_SASSUOLO_V1_64.webp":"04070588ecad0e1381da9fbdbedcab910b277ed0d46a4891a0ddcf905f3305fa",
    "visual-assets/v10_1/crests/CREST_IMG_UDINESE_V1_256.webp":"e5e646469413a841fe9323f615b16defca09f110723d6ea19ea238bf42858586",
    "visual-assets/v10_1/crests/CREST_IMG_UDINESE_V1_64.webp":"b81d2c406669ddf32d5c630cd4f79dbf845cdd961534d3d5019073e200777863",
    // HO-091 (Team V, claude/project-thread-vraiao 652e203d4 project-documents/hc-art/ho091/): image crests Marseille, Montpellier, FC Augsburg, Juventus, Milan, Bayern Munich, Borussia Dortmund, Schalke 04, Hertha BSC, Hamburg.
    "visual-assets/v10_1/crests/CREST_IMG_AUGSBURG_V1_256.webp":"90781a5c6cc8970f8c3fe283924bbb04636c76dcfbae9ad5020a2a483e719490",
    "visual-assets/v10_1/crests/CREST_IMG_AUGSBURG_V1_64.webp":"31913d2bd1e9f8f566e0ba34ca81e46819a9a60bc9437f7612d820d032bfa683",
    "visual-assets/v10_1/crests/CREST_IMG_BAYERN_V1_256.webp":"27386ccec13e5cb5af0c13085093a30ba2e974f084eb8a3751a7046fa5475393",
    "visual-assets/v10_1/crests/CREST_IMG_BAYERN_V1_64.webp":"a148b0d2315d57e2e5ab3acdfe0f54f26d0e1fbe4c0c213e9cbe0059e6cb7469",
    "visual-assets/v10_1/crests/CREST_IMG_DORTMUND_V1_256.webp":"2a9d5a4b0000617666231ce4b53554fab8793832ecaf17f8f261b7a990efd54e",
    "visual-assets/v10_1/crests/CREST_IMG_DORTMUND_V1_64.webp":"aaa0f0141e6653958437dd6ec87d3c5fdfa8a61e0280a778cd6decbd3b856f3c",
    "visual-assets/v10_1/crests/CREST_IMG_HAMBURG_V1_256.webp":"3778f76e8fb0f9650f83aeef79cd3313b44b87f840d753cce93877246c04b720",
    "visual-assets/v10_1/crests/CREST_IMG_HAMBURG_V1_64.webp":"fe2eb8f176183187c746de61a6e753ea666971535e07d5dad2381d891d05f703",
    "visual-assets/v10_1/crests/CREST_IMG_HERTHA_V1_256.webp":"cb95b0511d05b9185b82407b08b2baec703497403febee8b34e4f491ced1b5b0",
    "visual-assets/v10_1/crests/CREST_IMG_HERTHA_V1_64.webp":"b47e2495650e77208dcffe607d88c2b3e1d91672509aa818dd59e9681f26ee96",
    "visual-assets/v10_1/crests/CREST_IMG_JUVENTUS_V1_256.webp":"b7201f22ef1092087d7ea23942ccd3e7ba899ec507d8933b09da727e98d77399",
    "visual-assets/v10_1/crests/CREST_IMG_JUVENTUS_V1_64.webp":"c973de7b88068f264e486e44e3e86088ecec031a937bcf061bc8d2a84d078144",
    "visual-assets/v10_1/crests/CREST_IMG_MARSEILLE_V1_256.webp":"0e857da6d923f9cb6b2d344ec9be067aea69efc4e9e00fd07ef1cb8de8ffc9ec",
    "visual-assets/v10_1/crests/CREST_IMG_MARSEILLE_V1_64.webp":"7dcb9e1f2d66badf75b1b5a2bbd7c36680f4e94257ae30f92d3f6771e14b242c",
    "visual-assets/v10_1/crests/CREST_IMG_MILAN_V1_256.webp":"72a7561e80831a6615376c7e12d15cc985d43890e97a2eff4c9357718c40bef8",
    "visual-assets/v10_1/crests/CREST_IMG_MILAN_V1_64.webp":"21e935b2eb703b0d0663b5220cccdbf80a06c4f52bad73c09a3dd7839fdbbcde",
    "visual-assets/v10_1/crests/CREST_IMG_MONTPELLIER_V1_256.webp":"7012ca0d4af7ef75a1d7600846a0960ac7133db997cd14365cb41b79adc9727d",
    "visual-assets/v10_1/crests/CREST_IMG_MONTPELLIER_V1_64.webp":"2b62ee78aecbe7d6dd39049633076a82ffdf2cecf29de5da113a6a215aa3e202",
    "visual-assets/v10_1/crests/CREST_IMG_SCHALKE_V1_256.webp":"181b084edd924c96fcdc1ed9393f2dacf0d654f6c419d79068e592495f8b9846",
    "visual-assets/v10_1/crests/CREST_IMG_SCHALKE_V1_64.webp":"2ab8a40f9a3db2469f7e9e8ee3ce9f7dd64f511619d9a6953c01da4d2af31afd",
    // HO-090 (Team V, claude/project-thread-vraiao b58b30b0 project-documents/hc-art/ho090/): image crests Villarreal, Valencia, Las Palmas, Athletic Club, Sunderland, Inter Milan, RB Leipzig, Nantes, Paris Saint-Germain, Monaco.
    "visual-assets/v10_1/crests/CREST_IMG_ATHLETIC_V1_256.webp":"8512966a424fcb48f1d9ac326deb8c88fc07dfd5ee255f20291733e8d3e14b70",
    "visual-assets/v10_1/crests/CREST_IMG_ATHLETIC_V1_64.webp":"12bd23114c41eefb68f55a9e84ba514a8fe957f3b1699726557e8ab35c55e5ea",
    "visual-assets/v10_1/crests/CREST_IMG_INTER_V1_256.webp":"44af41e69444c90c2fca4d3c8636cd159c37ee4acbb6c31f8c6cbcf95876f4c1",
    "visual-assets/v10_1/crests/CREST_IMG_INTER_V1_64.webp":"edcfa587c6fb70c5699ce451c1894f39f182e685d52841e4c6d9cb75c9db2a42",
    "visual-assets/v10_1/crests/CREST_IMG_LASPALMAS_V1_256.webp":"719663b6d7c4197f8d1689b052984a7eeca1670c7a4b3e08c4ac96e1a803befb",
    "visual-assets/v10_1/crests/CREST_IMG_LASPALMAS_V1_64.webp":"f8277c07a120c0e127ec08f4f271a4a8dd0ec1e7c57aa613727e9a15ba5df508",
    "visual-assets/v10_1/crests/CREST_IMG_LEIPZIG_V1_256.webp":"5197952a745628c1f8ae899a11de55edd4eafeed79abec30950712a51ed820a8",
    "visual-assets/v10_1/crests/CREST_IMG_LEIPZIG_V1_64.webp":"daef876b4b955ac0e0fecce2436bc99995bd5172b8ce95e6cdb050cc358f8670",
    "visual-assets/v10_1/crests/CREST_IMG_MONACO_V1_256.webp":"c48d16fc9eef05ef4b6e7997e0609c00edfae941cd323ca2492ab50b070b3743",
    "visual-assets/v10_1/crests/CREST_IMG_MONACO_V1_64.webp":"7155161fbbafe5145b34b2bd7608e1d37154fc38488773b5d69f459cb82d8e70",
    "visual-assets/v10_1/crests/CREST_IMG_NANTES_V1_256.webp":"f29e2e701d85fd69c38c0dd6be41bef0aef3564837baff09a570b8fe04ea92b6",
    "visual-assets/v10_1/crests/CREST_IMG_NANTES_V1_64.webp":"146dadeda64afa97aa89f8b353be626b385b51d4ba91e797c61008b0aa29e4ab",
    "visual-assets/v10_1/crests/CREST_IMG_PSG_V1_256.webp":"e8f09eed24261f1268b06da8cdb2a52561270a8619aca95deeffa5d9f24c3eaf",
    "visual-assets/v10_1/crests/CREST_IMG_PSG_V1_64.webp":"2c393de0ffa8e1cc0e08d82b902a1e48a6f68683b1e68e7d5de601417f4dc304",
    "visual-assets/v10_1/crests/CREST_IMG_SUNDERLAND_V1_256.webp":"ace07a69a989f68fa9fb1ee0cbfe641da165b56a3ecc512449c0ce5bb00d70d5",
    "visual-assets/v10_1/crests/CREST_IMG_SUNDERLAND_V1_64.webp":"4c4341d33fc9b78ac165933c46b058b1718a1c2c00ea1e766f68ced42fac35b9",
    "visual-assets/v10_1/crests/CREST_IMG_VALENCIA_V1_256.webp":"5369f372dc115a7fb0bd3e3e72bbd64ef389422dcf6315e260bbcb95f643fab6",
    "visual-assets/v10_1/crests/CREST_IMG_VALENCIA_V1_64.webp":"a0fb1b7d4d641899b3d74c4439d046747a229f8f54956805285182db7d187c5d",
    "visual-assets/v10_1/crests/CREST_IMG_VILLARREAL_V1_256.webp":"97b56c4c31b4eabdf5dde5407bc94ec2ed50632cf6d5309726c3c1187676dcdd",
    "visual-assets/v10_1/crests/CREST_IMG_VILLARREAL_V1_64.webp":"c58179d531db83c233659136e2bb8f3c003ffeb95333e2ab00ebf2b37b72cc86",
    // HO-089 (Team V, claude/project-thread-vraiao b5825f3b project-documents/hc-art/ho089/): image crests Real Madrid, Celta Vigo, Deportivo La Coruña, Eibar, Espanyol, Granada, Málaga, Real Betis, Real Sociedad, Sporting Gijón.
    "visual-assets/v10_1/crests/CREST_IMG_BETIS_V1_256.webp":"eb823932318c4c1165de9a60312407fccfdf811100c3c806bd3bc0948fdf61cf",
    "visual-assets/v10_1/crests/CREST_IMG_BETIS_V1_64.webp":"ebd84583e7ccdd1d66b12c725f2b22911b34915823aa4a4742491e65f6b703dd",
    "visual-assets/v10_1/crests/CREST_IMG_CELTA_V1_256.webp":"9de23cc5d5891c2846cd65c4a5181890895e9a525b063723fa6b6ed642adff9b",
    "visual-assets/v10_1/crests/CREST_IMG_CELTA_V1_64.webp":"fefcd5da96bd59c9cbd63d3c24c1c9818732ed3c1c5505dec5ae4bb04bfcaa54",
    "visual-assets/v10_1/crests/CREST_IMG_DEPOR_V1_256.webp":"280e232fcde08a5baf10db7a85c2ed3b1abda8b1e19eda83e7b12b5444ccb5cc",
    "visual-assets/v10_1/crests/CREST_IMG_DEPOR_V1_64.webp":"36a318e92fa5f4f8e3d3632ce3761e025686fe06a0800cae3203d03ecdd7e551",
    "visual-assets/v10_1/crests/CREST_IMG_EIBAR_V1_256.webp":"263d1df308525d0cf0edcd7712cd7faca948907bf662f5afdf3261a155917551",
    "visual-assets/v10_1/crests/CREST_IMG_EIBAR_V1_64.webp":"1e3ce509af6448dc6bb7abc2f7e8a9d9daac916e9585d607e83ccc49793a6ef3",
    "visual-assets/v10_1/crests/CREST_IMG_ESPANYOL_V1_256.webp":"6dbf31a568ea20af6a1da0eb4c1c53debc1c2756e222d888d953896eafaa4fd9",
    "visual-assets/v10_1/crests/CREST_IMG_ESPANYOL_V1_64.webp":"f0d23d638153e772f4fb7639ae6e1a4d1ada8a6f3dcffdb1870206496ffee188",
    "visual-assets/v10_1/crests/CREST_IMG_GRANADA_V1_256.webp":"933624e55fe5044666f0b1d92bab5a53492a158a261dc617e44e61a62f6e2a8c",
    "visual-assets/v10_1/crests/CREST_IMG_GRANADA_V1_64.webp":"3c59de09abe043d5f18c975a37442ee8cb8fb9ae784469f82d023e9feb54d87a",
    "visual-assets/v10_1/crests/CREST_IMG_MALAGA_V1_256.webp":"438fdc63cadfcf4a0f616d6f6c8b8cab2a33652797f3a0e9c7a33cd3bf60a660",
    "visual-assets/v10_1/crests/CREST_IMG_MALAGA_V1_64.webp":"db056fd6d51aa382e5d61b72d684da58709ef640d079fba297a75c7fdc23701f",
    "visual-assets/v10_1/crests/CREST_IMG_REALMADRID_V1_256.webp":"6f70ae2af944f5d692869de0126889c0b7466e032cd26bdec36f4cc2299f8d5d",
    "visual-assets/v10_1/crests/CREST_IMG_REALMADRID_V1_64.webp":"2e9779e819ebac1e729d8b19e330cfc828d66613a52207c1b87f22761c2a5c2d",
    "visual-assets/v10_1/crests/CREST_IMG_REALSOCIEDAD_V1_256.webp":"289661ca048f629af87728e2f2d0afa4af92804464032a28e6152b3828f8f27d",
    "visual-assets/v10_1/crests/CREST_IMG_REALSOCIEDAD_V1_64.webp":"876b424919ee1da822988deee48e157036c8c008a570f9a4f1885c81a197419f",
    "visual-assets/v10_1/crests/CREST_IMG_SPORTING_V1_256.webp":"0ebf17e43f1351ef5e06dfc155bd11a836e993d557565d8c02473598efb69f1d",
    "visual-assets/v10_1/crests/CREST_IMG_SPORTING_V1_64.webp":"839ac78e82e686668f569ee81fb468fa662cc392d051cca3f384bb3d9d8ae489",
    // HO-088 (Team V, claude/project-thread-vraiao 21bf799f2 project-documents/hc-art/ho088/): image crests Manchester City, Arsenal, Burnley, Stoke City, Southampton, Dijon, Lorient, Alavés, Atlético Madrid, Sevilla.
    "visual-assets/v10_1/crests/CREST_IMG_ALAVES_V1_256.webp":"6f55989b9d0acb4750741dc4fb521e5396613f3f96c94b921394e72b96eccc92",
    "visual-assets/v10_1/crests/CREST_IMG_ALAVES_V1_64.webp":"70504063f975b1fcadd4d3314077c6329eb4bef29a6390d4e82f5ef4e6f2ef5e",
    "visual-assets/v10_1/crests/CREST_IMG_ARSENAL_V1_256.webp":"269b88b9ca830ff6191af6992147ba4ed9caf1ead0b9ceed061344c6810e21a3",
    "visual-assets/v10_1/crests/CREST_IMG_ARSENAL_V1_64.webp":"c2666303f5fa09bd9d377fdedcb198ac7a16d65173243ebcfe63fe570c063139",
    "visual-assets/v10_1/crests/CREST_IMG_ATLETICO_V1_256.webp":"fe9eaadfba84c4fe8c14799a66d921bb69eb0421d636ed367644c2b220042df9",
    "visual-assets/v10_1/crests/CREST_IMG_ATLETICO_V1_64.webp":"76ca0b75cb9ff21b655c21b944886cb556e5368659107e9d2ced0e0e6ef7b8e7",
    "visual-assets/v10_1/crests/CREST_IMG_BURNLEY_V1_256.webp":"ac0c64af4a334bd78f1a093c7ac5dc656f8c1228e99e252378e9ccec3746fb7c",
    "visual-assets/v10_1/crests/CREST_IMG_BURNLEY_V1_64.webp":"f022de0d50f896053544312bfa30ad75993a08132bf40da801977baa243d18be",
    "visual-assets/v10_1/crests/CREST_IMG_DIJON_V1_256.webp":"5f9e8746723008300d6240da1b448d7d80d89891029045ca7933b1b01d7ae793",
    "visual-assets/v10_1/crests/CREST_IMG_DIJON_V1_64.webp":"63ef05a9e07a8df5937f2bfb838edd2acb9c84fc5728a542a7bfc36f51cb9f89",
    "visual-assets/v10_1/crests/CREST_IMG_LORIENT_V1_256.webp":"57f14eeebecbab7fb12bb48e2e8e708bbce7b45451a1636d658f726ec766f1ec",
    "visual-assets/v10_1/crests/CREST_IMG_LORIENT_V1_64.webp":"3279ff052a9918f1300227126a55c82e9dc6052c81df2149ca548c76d917334d",
    "visual-assets/v10_1/crests/CREST_IMG_MANCITY_V1_256.webp":"1adbf64532f365d3902e901e2b5a1728c6d431a47ba614e2967c0083ee1939a1",
    "visual-assets/v10_1/crests/CREST_IMG_MANCITY_V1_64.webp":"46d846b518ec253287c0d42555d43dccadc29efc7fe26b0cc29513b17d3aafae",
    "visual-assets/v10_1/crests/CREST_IMG_SEVILLA_V1_256.webp":"398fdef4089d7371d4e4e7317300091a03a93b8a5f77ed8353bf177069c87e21",
    "visual-assets/v10_1/crests/CREST_IMG_SEVILLA_V1_64.webp":"32b6378c6d5dcee1f26ec181dc9e57888b9875560fe34accc59713833d8d8bf1",
    "visual-assets/v10_1/crests/CREST_IMG_SOUTHAMPTON_V1_256.webp":"1634bfc16876798ec8086448aaaf555004e6668d366b32451d4466a48db9b993",
    "visual-assets/v10_1/crests/CREST_IMG_SOUTHAMPTON_V1_64.webp":"b1c82f35a96390cb12b6815b46ccccba1b90106a22a35adee1b893d06d237107",
    "visual-assets/v10_1/crests/CREST_IMG_STOKE_V1_256.webp":"7181552c884940903fecc0f1e364bdc34b51cc27b0371aea1c2c45488fe79e50",
    "visual-assets/v10_1/crests/CREST_IMG_STOKE_V1_64.webp":"52649ebb905f80796e732430c38fba71f544a469d3808295c9fa18323cafab92",
    // HO-087 (Team V, claude/project-thread-vraiao 652da8f80 project-documents/hc-art/ho087/): image crests Everton, 1. FC Köln, Borussia Mönchengladbach, Napoli, Pescara, Atalanta, Bastia, Watford, Swansea City, West Bromwich Albion.
    "visual-assets/v10_1/crests/CREST_IMG_ATALANTA_V1_256.webp":"5ffa599ca09d112f94b3fb4977672c5bd9f7e350af9d5a9a5b951bb191b5cdf5",
    "visual-assets/v10_1/crests/CREST_IMG_ATALANTA_V1_64.webp":"c1030a67e51de616cbffc443126f175a9e7c1cf657b3c2ea5787e33591ca3086",
    "visual-assets/v10_1/crests/CREST_IMG_BASTIA_V1_256.webp":"9cbb7ef91c08e9b6cb166a5be3876d56089951612f4b6a2189dcac056a9690da",
    "visual-assets/v10_1/crests/CREST_IMG_BASTIA_V1_64.webp":"98963af483d1fc42cca60f9504ea18997143a6859b2b4cfc6cbee00a0b49aaa4",
    "visual-assets/v10_1/crests/CREST_IMG_EVERTON_V1_256.webp":"6dbb32dabf277eab86ea66c95bd6a65c897ea82b8f003a49e2dc2678d62fbe36",
    "visual-assets/v10_1/crests/CREST_IMG_EVERTON_V1_64.webp":"755ce955e97ff31005c92dc388536f81a6f909717d264e6b36d3b35219276e59",
    "visual-assets/v10_1/crests/CREST_IMG_GLADBACH_V1_256.webp":"df4a9d87d9e3662dea695c42a8e63f58d0e3372e9e3575b6a5a2abf0ae0bab9b",
    "visual-assets/v10_1/crests/CREST_IMG_GLADBACH_V1_64.webp":"87ddbe16189ec06ee3b23b6a99f50c84fdd7258932f5bb3cc586c9f5f9ed2d21",
    "visual-assets/v10_1/crests/CREST_IMG_KOELN_V1_256.webp":"29aa4642ba29a6229d63a12082ed08fea75eb1a96cb5f748daa2710c4f5f5358",
    "visual-assets/v10_1/crests/CREST_IMG_KOELN_V1_64.webp":"15b67f5e431a8443bd4733234037769b07ee9fc820d17b7cf7da60346953bf6c",
    "visual-assets/v10_1/crests/CREST_IMG_NAPOLI_V1_256.webp":"6d39290d04c619e74c51aeda7eb0355e756077059dfa02ee486397747859936a",
    "visual-assets/v10_1/crests/CREST_IMG_NAPOLI_V1_64.webp":"503b18329d6bb0a6d66c965b8e997a1ec564987f931285a249ee89ee91d3da5e",
    "visual-assets/v10_1/crests/CREST_IMG_PESCARA_V1_256.webp":"8fee8d04a9df5a577edf71007bdd2e809e534c01a20a85e6c102e5df693b089d",
    "visual-assets/v10_1/crests/CREST_IMG_PESCARA_V1_64.webp":"b7439d27e399dc9ea047839171d70e3f835f81690be146d47644942c288d1100",
    "visual-assets/v10_1/crests/CREST_IMG_SWANSEA_V1_256.webp":"bdf67dff25a5b5adf4d7aa22fec92db87aac27bd7ab58c4aec5b8581fb95597b",
    "visual-assets/v10_1/crests/CREST_IMG_SWANSEA_V1_64.webp":"2a3609b251ab056441f8ddba1badf4b65168fee0b851ba58cdc98c5952335721",
    "visual-assets/v10_1/crests/CREST_IMG_WATFORD_V1_256.webp":"f57c36a8790b73a2d6c4d530f9f5ce3dfee7fee4a804a877a061c9020ecdf9cf",
    "visual-assets/v10_1/crests/CREST_IMG_WATFORD_V1_64.webp":"db2ae8869a1744314575deef58a547aece49ee857bea558bd7f1a139173120de",
    "visual-assets/v10_1/crests/CREST_IMG_WBA_V1_256.webp":"119e9f2fccb97761b8381032ac7b92d5f9bb2ca632c07e490ee5af6e2c78e4c7",
    "visual-assets/v10_1/crests/CREST_IMG_WBA_V1_64.webp":"4997866b9ca0c3dfd4f723500af005579de30787fd85d8b06ba92985b1165ec6",
    // HO-086 (Team V, claude/project-thread-vraiao a311c234a project-documents/hc-art/ho086/): image crests Palermo, Nice, Crystal Palace, FC Ingolstadt, Bournemouth, Caen, Leicester City, Hull City, Wolfsburg, Lille.
    "visual-assets/v10_1/crests/CREST_IMG_BOURNEMOUTH_V1_256.webp":"7d4fdd3a9a4fb509cb60c85a9a821200b94dab7f80b2c0277d6a987331b282df",
    "visual-assets/v10_1/crests/CREST_IMG_BOURNEMOUTH_V1_64.webp":"c3b7991451a51d2270989105f9ac348106e12d723f65a09df4dbb969c14356df",
    "visual-assets/v10_1/crests/CREST_IMG_CAEN_V1_256.webp":"5c457c1e2ca5a95c77c954c66b11cca7957037f22fded2f7aa498c7d37fc100f",
    "visual-assets/v10_1/crests/CREST_IMG_CAEN_V1_64.webp":"88eca2b3b8dcb0517f02e960bede58810015fc605c835684c7ede5e7175ab1a1",
    "visual-assets/v10_1/crests/CREST_IMG_HULL_V1_256.webp":"005825d01655ba3cb0a77850a1b416f779f7ee2b9b9f2a78eb62b631ba34b393",
    "visual-assets/v10_1/crests/CREST_IMG_HULL_V1_64.webp":"89e273a555247a531b86d6281d550ccc28c2d30b3b2ef90a3686ae5e2294d023",
    "visual-assets/v10_1/crests/CREST_IMG_INGOLSTADT_V1_256.webp":"d54f46af20f54d97c0db73264d963e19cc596527959b7f0c0ef6516559354b20",
    "visual-assets/v10_1/crests/CREST_IMG_INGOLSTADT_V1_64.webp":"638eab6b368f97b635056b5802560e4feeccf7d635682a8e97ba8af854a1fbed",
    "visual-assets/v10_1/crests/CREST_IMG_LEICESTER_V1_256.webp":"a852944ac339cec80c9d40e176db7498cc2d523eadc9a328f8c540c06c766081",
    "visual-assets/v10_1/crests/CREST_IMG_LEICESTER_V1_64.webp":"4106238effce17466fdd7abeea34b5bd3196646c315c78b3f27aba0c4f083ea0",
    "visual-assets/v10_1/crests/CREST_IMG_LILLE_V1_256.webp":"cfd5abf62e277228ca22c6c4243f6864604569dc8ab68728750bcbf6d83539e0",
    "visual-assets/v10_1/crests/CREST_IMG_LILLE_V1_64.webp":"37ff68da1fdd01cde21763d92b3671297e772be9a6c36e5d7563197436eae0ae",
    "visual-assets/v10_1/crests/CREST_IMG_NICE_V1_256.webp":"94da6637bfeeec84565b1015047e3eaeb2cdf6963d55b03493ef5cb98f19028d",
    "visual-assets/v10_1/crests/CREST_IMG_NICE_V1_64.webp":"8172eb4a807b6adce716f9de6be69ffd3d6c3504e0762f1753669e477c1583ba",
    "visual-assets/v10_1/crests/CREST_IMG_PALACE_V1_256.webp":"6600b4cf3b96b42659f2f5a3be861a55f2471d2f9d63b2b83e8aaa4d748376e4",
    "visual-assets/v10_1/crests/CREST_IMG_PALACE_V1_64.webp":"f30e04e8af81394a2b80af27ace1f52b7fd48e4c37425b663e5596ee4d86d0f1",
    "visual-assets/v10_1/crests/CREST_IMG_PALERMO_V1_256.webp":"31030e6d9d70479211e0651464470502f844ca36e1bb15f34558b4acd29ce2b0",
    "visual-assets/v10_1/crests/CREST_IMG_PALERMO_V1_64.webp":"39825c00574cacc5a578544c32270b44529d0297e71b974b28480c9d991bf1ea",
    "visual-assets/v10_1/crests/CREST_IMG_WOLFSBURG_V1_256.webp":"7466a318f3b886b35ae9249229b856edaf01dd6af006aac877b0cdbd892fcb0e",
    "visual-assets/v10_1/crests/CREST_IMG_WOLFSBURG_V1_64.webp":"1966bef7f67f9452253209937c4f9cf6dba7f60a3763582627903c0755e74c0a",
    // HO-085 (Team V, claude/project-thread-vraiao 27cf5daf8 project-documents/hc-art/ho085/): image crests Manchester United, Liverpool, Tottenham Hotspur, Roma, Lyon, Bayer Leverkusen, Lazio, Eintracht Frankfurt, Genoa, Middlesbrough.
    "visual-assets/v10_1/crests/CREST_IMG_BORO_V1_256.webp":"141c4869c50e8cf5ef50d7b584add10259e830b8631258433227a4310958bb13",
    "visual-assets/v10_1/crests/CREST_IMG_BORO_V1_64.webp":"7591da62279ed2131d74fd2946d80a4d1d1ca4ef11888f86cc5388465e8bb1d8",
    "visual-assets/v10_1/crests/CREST_IMG_FRANKFURT_V1_256.webp":"04de775e1e75e214afb9d02451e0b8ad5e0563a3da18eb8a5a0086ea85a06403",
    "visual-assets/v10_1/crests/CREST_IMG_FRANKFURT_V1_64.webp":"49ab3ae40c05c47c769c5365ae9eba388ceb3067b23f6e41dd223a94278e4c94",
    "visual-assets/v10_1/crests/CREST_IMG_GENOA_V1_256.webp":"d81861fab314544cd3513e58f4c526802a1d3973fed9a2df25f0d991f588e3c4",
    "visual-assets/v10_1/crests/CREST_IMG_GENOA_V1_64.webp":"1cf0a36d65eb1601276c1f5eeb21f9ed75a137fb14984f965d951d97d2124881",
    "visual-assets/v10_1/crests/CREST_IMG_LAZIO_V1_256.webp":"706cf52a05e7b991f0518f0089b4b8b2b5eb200f76753702287a1bed5ed76792",
    "visual-assets/v10_1/crests/CREST_IMG_LAZIO_V1_64.webp":"4c6e54c76ce5a7d438eaac2a480261baca89226fcf5b0bca478fb39f444307c8",
    "visual-assets/v10_1/crests/CREST_IMG_LEVERKUSEN_V1_256.webp":"ced63daad428bae8c1b99e7f5276b1498713446c358c51ef46f10b70d7b7865e",
    "visual-assets/v10_1/crests/CREST_IMG_LEVERKUSEN_V1_64.webp":"a6bf68d8882a7e0c385a617a891ee1c83455510dc8b6a228a2565e4ed876cb6b",
    "visual-assets/v10_1/crests/CREST_IMG_LIVERPOOL_V1_256.webp":"0b09412a4d6a1b2026d3f757984352f2e7f5567af903bf0eb21a405064d11b07",
    "visual-assets/v10_1/crests/CREST_IMG_LIVERPOOL_V1_64.webp":"fc23301ea9ddfd461fe644f76a5fc43bc378cff325d49894315e20d9c1714304",
    "visual-assets/v10_1/crests/CREST_IMG_LYON_V1_256.webp":"36740d82dcdf06cdadc721af32a5bd6f6113916392c2e28488f840a03e5e01f6",
    "visual-assets/v10_1/crests/CREST_IMG_LYON_V1_64.webp":"55b5d4c12e02c755f7d6a004476a7cfd9fa52ae7dc441a174ce8a0068b8ce5f3",
    "visual-assets/v10_1/crests/CREST_IMG_MANUTD_V1_256.webp":"900b66a8fa1f47f7b1be2d6a4ca35805a0d216b5a51e35646faeb5d960cc188f",
    "visual-assets/v10_1/crests/CREST_IMG_MANUTD_V1_64.webp":"a147c6deb061258aba099d0de6cda07f42c69d273015e6c0d30edd9fe3ceac7b",
    "visual-assets/v10_1/crests/CREST_IMG_ROMA_V1_256.webp":"16e8d62d15b827ec50beca8d5c87976734ba95dc59a12cddbe5aa2ff7b24b630",
    "visual-assets/v10_1/crests/CREST_IMG_ROMA_V1_64.webp":"c3e08eceee8cbc98abac283a75e13c1dc996a450a49916934612c95a6b41a49d",
    "visual-assets/v10_1/crests/CREST_IMG_SPURS_V1_256.webp":"417729674d6a122c14956155cf60afb0eabd368f284a6aadf7a434a41fb3dc8f",
    "visual-assets/v10_1/crests/CREST_IMG_SPURS_V1_64.webp":"903372e834cf1c9151c01e2b0749045b23212f1abc85715e1e0e41619f4a6d98",
    // HO-094 (Team V, Nik OK 2026-11-16): the empty handcrafted club lounge behind the Club Assignment draw. Loaded on demand.
    "visual-assets/v10_1/plates-hc/ENV_CLUB_PLATE_HC_V3_1X.webp":"94ede8cb779c0145d0fdd34366532d7f694a26d244a344d3fd40dea1c3c3d98b",
    "visual-assets/v10_1/plates-hc/ENV_CLUB_PLATE_HC_V3_2X.webp":"e13f759d41020906dc9b1e41604defdf81982b322333d28943e177c49fb74e53",
    // HO-095 (Team V, Nik OK 2026-11-17): the phone crops of the same room, upright and sideways. Loaded on demand.
    "visual-assets/v10_1/plates-hc/ENV_CLUB_PHONE_HC_V4.webp":"068c48aa2dec2b11e482aa7e76549ecdd94b96ba71d7cc31f7954da028cb71f0",
    "visual-assets/v10_1/plates-hc/ENV_CLUB_SIDEWAYS_HC_V4.webp":"488bf0e1cef4a27b5171f71504fd1e15ea48c7f9561ee1e6587e845e54c80280",
};
const V10_UNVERSIONED_FIRST_GENERATION=new Set([
  "visual-assets/v10_1/chamber-men/assets/concrete_512.webp",
  "visual-assets/v10_1/chamber-men/assets/crowd_atlas_1k.webp",
  "visual-assets/v10_1/chamber-men/assets/crowd_atlas_2k.webp",
  "visual-assets/v10_1/chamber-men/assets/crowd_tint_1k.webp",
  "visual-assets/v10_1/chamber-men/assets/flare_256.webp",
  "visual-assets/v10_1/chamber-men/assets/net_cell_512.webp",
  "visual-assets/v10_1/chamber-men/assets/seats_512.webp",
  "visual-assets/v10_1/chamber-men/players/kitmap/ch38.webp",
  "visual-assets/v10_1/chamber-men/players/kitmap/ch42.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_Boots.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_Shirt.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_Shorts.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_Socks.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Body.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Boots.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Shirt.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Shorts.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch38_Socks.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Body.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Boots.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Shirt.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Shorts.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_ch42_Socks.webp",
  "visual-assets/v10_1/chamber-men/players/uv/uv_remy_Body.webp",
  "visual-assets/v10_1/content/gazette/GZ_LEAD_DRAW.webp",
  "visual-assets/v10_1/content/gazette/GZ_LEAD_FINAL.webp",
  "visual-assets/v10_1/content/gazette/GZ_LEAD_GOLD.webp",
  "visual-assets/v10_1/content/gazette/GZ_LEAD_PRESS.webp",
  "visual-assets/v10_1/content/gazette/GZ_LEAD_SEASON.webp",
  "visual-assets/v10_1/content/gazette/GZ_THINK_DANIEL.webp",
  "visual-assets/v10_1/content/gazette/GZ_THINK_NIK.webp",
  "visual-assets/v10_1/content/gazette/GZ_WIN_DANIEL.webp",
  "visual-assets/v10_1/content/gazette/GZ_WIN_NIK.webp",
  "visual-assets/v10_1/roulette/assets/RR_HAND.webp",
  "visual-assets/v10_1/roulette/assets/RR_ROOM_V2_1080.webp",
  "visual-assets/v10_1/roulette/assets/RR_ROOM_V2_4K.webp",
  "visual-assets/v10_1/special-player/assets/board.jpg",
  "visual-assets/v10_1/special-player/assets/card_black.jpg",
  "visual-assets/v10_1/special-player/assets/card_blue.jpg",
  "visual-assets/v10_1/special-player/assets/card_bronze.jpg",
  "visual-assets/v10_1/special-player/assets/card_gold.jpg",
  "visual-assets/v10_1/special-player/assets/card_silver.jpg",
  "visual-assets/v10_1/special-player/assets/grass.jpg",
  "visual-assets/v10_1/special-player/assets/pack.webp",
  "visual-assets/v10_1/icon-guess/assets/card_frame.webp",
  "visual-assets/v10_1/icon-guess/assets/pack_opening.webp",
  "visual-assets/v10_1/icon-guess/assets/pack_sealed.webp",
  "visual-assets/v10_1/icon-guess/assets/token_full.webp",
  "visual-assets/v10_1/icon-guess/assets/token_spent.webp"
]);
// r89 3D engine (2.2.0): every 3D scene (roulette, Special Player, the Chamber Men goal) loads one vendored three.js r187 build
// (tools/three-vendor; the Chamber Men goal loads it into the app page, js/chamberMenScene3d.js) and
// the roulette lights its metal with one CC0 HDRI. Both are fetched without ?v, so both are shell-cached and unversioned-served,
// and their bytes are pinned: a change ships under a new name (three-r<N>.min.js, ENV_LOUNGE_V<n>.exr), never over these.
check("F9d r89 3D engine files: one pinned three.js build and one pinned CC0 lounge HDRI, both shell-cached for offline play",()=>{
  const pins={"visual-assets/v10_1/roulette/vendor/three-r187.min.js":"360929ee240c045d7ed3363da089a2786ea96933015809cd442f08fc1e203c87",
    "visual-assets/v10_1/roulette/assets/ENV_LOUNGE_V1.exr":"205a84e0108d40fb207e077db9bc68a15f329a8af8ee1f82c28524e967963b81"};
  const sw=fs.readFileSync(path.join(ROOT,"service-worker.js"),"utf8");
  const unversioned=sw.slice(sw.indexOf("const UNVERSIONED_SHELL_ASSET_PATHS"),sw.indexOf("]);",sw.indexOf("const UNVERSIONED_SHELL_ASSET_PATHS")));
  const shell=sw.slice(sw.indexOf("const SHELL_PATHS = Object.freeze(["),sw.indexOf("]);",sw.indexOf("const SHELL_PATHS = Object.freeze([")));
  for(const [file,hash] of Object.entries(pins)){
    assert.equal(sha256(file),hash,`${file} bytes changed: ship it under a new name instead`);
    assert.ok(shell.includes(`"${file}"`),`${file} is precached`);
    assert.ok(unversioned.includes(`"${file}"`),`${file} is served from the shell without ?v`);
  }
  const vendor=fs.readdirSync(path.join(ROOT,"visual-assets/v10_1/roulette/vendor")).filter(f=>/^three-.*\.js$/.test(f));
  assert.deepEqual(vendor,["three-r187.min.js"],"one three.js build ships");
  for(const page of ["visual-assets/v10_1/roulette/index.html","visual-assets/v10_1/special-player/index.html"]){
    const html=fs.readFileSync(path.join(ROOT,page),"utf8");
    assert.ok(/<script src="(?:\.\.\/roulette\/)?vendor\/three-r187\.min\.js"><\/script>/.test(html),`${page} loads the vendored r187 build`);
    assert.ok(html.includes("T.cmsLegacyLights()"),`${page} keeps the lights it was tuned with`);
  }
  assert.ok(fs.readFileSync(path.join(ROOT,"visual-assets/v10_1/roulette/vendor/THREE_LICENSE.txt"),"utf8").includes("MIT License"));
});
check("F9c every shipped Team V image path names one generation (versioned name, pinned bytes)",()=>{
  const found=[];
  const walk=dir=>{for(const entry of fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true})){const rel=dir+"/"+entry.name;if(entry.isDirectory())walk(rel);else if(/\.(?:webp|png|jpe?g|avif|gif|svg)$/i.test(entry.name))found.push(rel);}};
  walk("visual-assets/v10_1");
  assert.deepEqual(found.sort(),Object.keys(V10_IMAGES).sort(),"every shipped Team V image is listed with its hash");
  for(const [file,hash] of Object.entries(V10_IMAGES)){
    if(!V10_UNVERSIONED_FIRST_GENERATION.has(file))assert.match(path.basename(file),/_V\d+(?:_[^.]+)?\./,`${file} carries a _V<n> generation in its name`);
    assert.equal(sha256(file),hash,`${file} bytes changed: ship changed art under a new _V<n> name instead`);
  }
});

check("F10 index.html is unchanged and the startup line is not higher",()=>{
  // Re-pinned 2026-11-02 by the 2.0.0 release PR to the shipped index.html (2.0.0-r87 pins on gameplay/r87 bd67147a, after
  // the Transfer War wording #1190). This check had not run since r78 (#1115).
  // Re-pinned 2026-11-03 by the 2.1.0 release PR: the 2.0.0 file with its 2.1.0-r88 pins and v2.1.0 footer, nothing else.
  // Re-pinned 2026-11-06 at the r89 freeze by the 2.2.0 release PR: gameplay/r89 94438bee's file (2.1.0 plus r89's Sacked
  // ticks and the other r89 feature changes) with its 2.2.0-r89 pins and v2.2.0 footer, nothing else.
  // Re-pinned 2026-11-09 by the 2.3.0 release PR: gameplay/r90 ff70b7e's file with its 2.3.0-r90 pins and v2.3.0 footer, nothing
  // else (r90's own index.html changes were already pinned as a384fe22 by their feature PRs).
  // Re-pinned 2026-11-13 by r91 HO-072 (loading cover): the 2.3.0 file with the layered Reus cover in place of the single
  // picture (four first-paint preloads, the room and Reus pictures with their sharp layers, the logo lettering), nothing else.
  // Re-pinned 2026-11-13 by the r91 hunt fixes (B1, PR #1439): the HO-072 file plus the inline boot-fail guard before js/storage.js
  // (one reload by itself, then the marble error screen with RELOAD), nothing else. The guard names three stylesheets, one of them
  // visual-assets/v10_1/shared/showdown-tokens.css, that it loads only after a failed start; the start-up shell loads none of them.
  // Re-pinned 2026-11-13 by the 2.4.0 release PR: gameplay/r91 47cdb505's file (02e01adb above) with its 2.4.0-r91 pins and v2.4.0
  // footer, nothing else.
  // Re-pinned 2026-11-14 by the 2.5.0 release PR: gameplay/r92's file (the 2.4.0 file, which r92 never changed) with its 2.5.0-r92
  // pins and v2.5.0 footer, nothing else.
  // Re-pinned 2026-11-15 by the 2.5.1 hotfix PR (R93-07, LOCK MY SIGNINGS Rules budget), then by the merge of 2.5.1 into r93:
  // r93's file (HO-079 V4 loading logo) with the 2.5.1-r92 pins and v2.5.1 footer.
  // Re-pinned 2026-11-15 by the 2.6.0 release bump: the same r93 file with its 2.6.0-r93 pins and v2.6.0 footer, nothing else.
  // Re-pinned 2026-11-17 by the 2.7.0 release bump: the 2.6.0 file (r94 never changed it) with its 2.7.0-r94 pins and v2.7.0
  // footer, nothing else.
  // Re-pinned 2026-11-17 by r95: the local Barlow sheet link is gone (the one family, Instrument Sans); nothing else changed.
  // Re-pinned 2026-11-17 by r95 hunt F7 (the tagline with the script's single spaces), then by the 2.8.0 release bump: the
  // 2.8.0-r95 pins and v2.8.0 footer, nothing else.
  // Re-pinned 2026-11-17 by the 2.9.0 release bump: the 2.8.0 file (r96 never changed it) with its 2.9.0-r96 pins and v2.9.0
  // footer, nothing else.
  // Re-pinned 2026-11-20 by the 2.10.0 release bump: the 2.9.0 file (r97 never changed it) with its 2.10.0-r97 pins and v2.10.0
  // footer, nothing else.
  // Re-pinned 2026-11-22 by R98-01 look round 2: the league screen title reads LEAGUE ROULETTE (Nik), nothing else.
  // Re-pinned 2026-11-22 by the 2.11.0 release bump: that file with its 2.11.0-r98 pins and v2.11.0 footer, nothing else.
  // R99-01 re-pin (Nik 2026-11-23, clubhouse themes): the inline theme script and the Silver ink style in the head; nothing else changed.
  // Re-pinned 2026-11-24 by the 2.12.0 release bump: that file with its 2.12.0-r99 pins and v2.12.0 footer, nothing else.
  // Re-pinned 2026-11-25 by r100 B7 (Nik: only the premium versions): each premium clubhouse draws its own panel marble
  // (r78-marble-tile-<theme>.webp) instead of the shared metal one; the theme script's comment and marble line, nothing else.
  // Then (lead 2026-11-25): the loading room's preloads and pictures are written by script through the theme's fix(), so a
  // premium clubhouse never downloads the Wooden tunnel; the markup itself is unchanged.
  // And Nik's naming card (2026-11-25): the head comments name Black Steel and Graphite; no code changed.
  // Re-pinned 2026-11-30 by the 3.0.0 release bump: that file with its 3.0.0-r100 pins and v3.0.0 footer, nothing else.
  // Re-pinned 2026-12-01 by the 3.1.0 release bump: that file with its 3.1.0-r101 pins and v3.1.0 footer, nothing else.
  // Re-pinned 2026-12-02 by the 3.1.1 music hotfix bump: that file with its 3.1.1-r101 pins and v3.1.1 footer, nothing else.
  assert.equal(sha256("index.html"),"3cb77cd23e1e6d45a7753ca01c43520e38b9274aa8a783884505bf8eb1c348fc","index.html is 3.1.1 (HO-072 loading cover, HO-079 V4 logo, B1 boot-fail guard (r100 B7: its sheets wait for the clubhouse rewrite, r87 E10), one type family, hunt F7 tagline, LEAGUE ROULETTE title, R99-01 clubhouse themes (Emerald startup lines, A-29; Lapis startup lines, N-34; Rose Quartz startup lines, P3; Amethyst startup lines, P3; Turquoise startup lines, P3), r100 per-clubhouse panel marble and loading room (its 2x rooms found by picture~picture), r100 League Roulette words: the roulette line and a resting WAITING… button by default, 3.0.0-r100 pins)");
  const html=read("index.html").replace(/<script>(?:(?!<\/script>)[^])*?w\.cmsBootFail=function[^]*?<\/script>/,"");
  assert.notEqual(html,read("index.html"),"the B1 boot-fail guard is there");
  for(const banned of ["v10Screens","navbar","visual-assets/v10_1","startJoinViewModel"])assert.ok(!html.includes(banned),banned);
  const refs=[...html.matchAll(/(?:src|href)="((?:js|css|data)\/[^"?#]+)(?:\?v=([^"#]+))?/g)].map(m=>m[1]);
  const gzip=refs.reduce((total,ref)=>total+zlib.gzipSync(fs.readFileSync(path.join(ROOT,ref)),{level:9}).length,0);
  assert.ok(gzip<=34000,`startup gzip ${gzip} must stay <= 34000 (r90 W8 +87 on js/menuExperience.js: the hidden Reus cover photo (89 KB) is no longer downloaded on every start, lead brief W8 2026-11-07; 2.2.0 version pins +3: the same-length 2.2.0-r89 strings gzip 3 bytes larger, no code change; r88 STORY route +12 on js/screens.js, lead OK 2026-11-02; 2.4.0 version pins +1 (33,998), no code change; everything else STORY needs stays lazy-loaded; r87 2.0.0 candidate 9a9667fb 33900; was 37495 before #1176 removed the Home strip)`);
  const ssjr=read("js/ssjr.js");
  assert.match(ssjr,/load\("v10-screens","js\/v10Screens\.js",\(\)=>root\.CareerModeV10Screens\)/,"loader starts lazily after start-up");
  assert.match(ssjr,/requestIdleCallback/);
  assert.doesNotMatch(ssjr,/localStorage/);
});

check("F11 Team V files are copied unchanged; no docs, previews or images are copied for the bar",()=>{
  const pinned={
    "visual-assets/v10_1/shared/navbar/navbar.css":"19e3aec81f0de27d2a893c1019587c3157952c9ea8801c19276ce942938c208b",
    "visual-assets/v10_1/shared/navbar/navbar.js":"7fbfebd85f7739e32557b4b903e8139b7ec59d28f51abdb0a615d6dfb3295b1c",
    // Re-copied from the final Team V pin (phone layout); job 13's only file that changed upstream. Gameplay has edited it
    // since r78 (r78 look, r84 release, r87 red-team fits D-04/D-05, e3df0019); re-pinned 2026-11-01 to gameplay/r87 45c01a72.
    "visual-assets/v10_1/career-statistics/career-statistics.css":"dc51d50a294bf5c98e183a3d883b4230568695daacf6de710d69892064095a2a"
  };
  for(const [file,hash] of Object.entries(pinned))assert.equal(sha256(file),hash,`${file} equals its pinned copy`);
  assert.deepEqual(fs.readdirSync(path.join(ROOT,"visual-assets/v10_1/shared/navbar")).sort(),["navbar.css","navbar.js"]);
  const src=read("js/v10Screens.js");
  assert.ok(!src.includes("fixtures.json")&&!src.includes("Preview data"),"no fixtures in production");
  assert.ok(!/fetch\(/.test(src),"the loader makes no data requests");
});

check("F12 the screen registry keeps no browser storage of its own (r90: the unused UI preference API is gone)",async()=>{
  const src=read("js/v10Screens.js");
  assert.doesNotMatch(src,/\blocalStorage\b/,"storage.js owns browser storage");
  assert.doesNotMatch(src,/root\.(readStorageValue|writeStorageValue|removeStorageValue)\(/,"no UI preference reads or writes");
  const root=await installed();
  assert.equal("getUiPreference" in root.CareerModeV10Screens,false);
});

check("F13 job 13's Career Statistics and Trophy Room run on the registry and show the same frames",async()=>{
  const binder=read("js/careerScreensV10.js");
  assert.match(binder,/CareerModeV10Screens/);
  assert.match(binder,/\.register\(screen,/);
  assert.doesNotMatch(binder,/MutationObserver/,"style switching moved to the registry");
  const root=await installed();
  root.run("js/careerScreenSeam.js");
  // Like the app's renderers, the old renderers rewrite the screen's host.
  const legacy=(id,value)=>function(){const host=root.document.getElementById(id);if(host)host.innerHTML="<p>legacy</p>";return value;};
  root.renderCareerStatistics=legacy("careerStatistics","cs");root.renderTrophyRoom=legacy("trophyRoom","tr");
  root.CareerModeOnlinePlayerIdentity={getState:()=>({registered:true,managerId:"daniel"})};
  await root.loadRuntimeScript("career-screens-v10","js/careerScreensV10.js",()=>Boolean(root.CareerModeCareerScreensV10));
  const CS=root.CareerModeCareerScreensV10,V=root.CareerModeV10Screens;
  const Node10=require(path.join(ROOT,"js/careerScreensV10.js"));
  const model=JSON.parse(read("tests/fixtures/data-contract-v1/finished-three-seasons.json")).career;
  root.showScreen("careerStatistics");await flush();
  assert.equal(await CS.mount("careerStatistics",()=>model),true);
  await flush();
  assert.deepEqual(root.boots,[["careerStatistics",JSON.stringify(Node10.toV10Frame(model,"careerStatistics"))]]);
  assert.equal(root.document.getElementById("careerStatistics").dataset.careerV10,"1");
  assert.equal(V.isMounted("careerStatistics"),true);
  assert.equal(await CS.mount("careerStatistics",()=>model),true);
  assert.equal(root.boots.length,1,"same model and untouched host: no second draw");
  assert.equal(root.renderCareerStatistics(),"cs","the old renderer's result is kept");
  root.showScreen("careerStatistics");await flush();
  assert.equal(root.boots.length,2,"the old renderer rewrote the host: V10 draws once again, even with the same model");
  assert.equal(root.boots[1][1],root.boots[0][1],"same frame");
  assert.notEqual(root.document.getElementById("careerStatistics").innerHTML,"<p>legacy</p>","no legacy markup left in a V10 host");
  assert.equal(V.isMounted("careerStatistics"),true);
  assert.equal(sheetOff(linkFor(root,V10.BASE+"career-statistics/career-statistics.css")),false);
  root.showScreen("trophyRoom");await flush();
  assert.equal(V.isMounted("careerStatistics"),false);
  assert.equal(sheetOff(linkFor(root,V10.BASE+"career-statistics/career-statistics.css")),true);
  assert.equal(await CS.mount("trophyRoom",()=>model),true);
  assert.deepEqual(root.boots.at(-1),["trophyRoom",JSON.stringify(Node10.toV10Frame(model,"trophyRoom"))]);
  assert.equal(root.document.getElementById("careerStatistics"),null,"one Team V stage at a time, as in job 13");
  assert.equal(typeof root.renderTrophyRoom,"function");assert.equal(root.renderTrophyRoom.careerScreensV10,true);
  root.showScreen("mainMenu");await flush();
  assert.equal(V.isMounted("trophyRoom"),false);
  for(const file of [...KIT_STYLES.slice(1),V10.BASE+"trophy-room/trophy-room.css"])assert.equal(sheetOff(linkFor(root,file)),true,file);
  root.showScreen("trophyRoom");await flush();
  assert.equal(root.boots.length,4,"returning to the screen draws it again");
  const loads=root.scripts.filter(s=>/career-v10-trophy-room|career-v10-career-statistics/.test(s));
  assert.equal(loads.length,2,"each screen's JS loaded once");
  assert.deepEqual(root.errors,[]);
  const run=spawnSync(process.execPath,[path.join(ROOT,"tests/contracts/career-screens-v10-contracts.cjs")],{cwd:ROOT,encoding:"utf8"});
  assert.equal(run.status,0,run.stdout+run.stderr);
  assert.match(run.stdout,/PASS career screens V10 contracts/);
});

check("F15 a screen switched without showScreen (Shared Setup's ssjpForceScreen) still updates the bar and mounts",async()=>{
  const root=await installed();
  const V=root.CareerModeV10Screens,doc=root.document,main=doc.querySelector("main");
  const mounts=[];V.register("leagueWheelScreen",{frame:()=>({id:1}),mount:(f,host)=>mounts.push(host.id)});
  const watcher=root.observers.find(o=>o.el===main);
  assert.ok(watcher,"the loader watches the screen sections' class changes");
  const fire=target=>watcher.cb([{type:"attributes",attributeName:"class",target}]);
  fire(doc.getElementById("mainMenu"));await flush();
  assert.equal(mounts.length,0,"no screen change, nothing happens");
  doc.getElementById("mainMenu").classList.add("hidden");
  const wheel=doc.getElementById("leagueWheelScreen");wheel.classList.remove("hidden");
  fire(doc.createElement("div"));await flush();
  assert.equal(mounts.length,0,"class changes outside the .screen sections are ignored");
  fire(wheel);await flush();
  assert.deepEqual(mounts,["leagueWheelScreen"],"mounted after a direct hidden-class switch");
  fire(wheel);await flush();
  assert.equal(mounts.length,1,"repeated class changes on the same screen do not remount");
  assert.deepEqual(root.errors,[]);
});

check("F14 guards: no Rules, scoring, provider or index change; only lazy files load the loader",()=>{
  const src=read("js/v10Screens.js");
  for(const banned of ["firestore","firebase","Firestore","collection(","RUNTIME_REVISION","scoring.js","Scoring"])assert.ok(!src.includes(banned),banned);
  assert.ok(!/console\.(error)/.test(src));
  for(const file of ["js/app.js","js/screens.js","js/storage.js","js/showdown.js","js/scoring.js","js/menuExperience.js","js/optionalModules.js"])assert.ok(!read(file).includes("v10Screens"),`${file} untouched`);
});

// r87 test gaps: the fake page's timers are unref'd, so a check waiting on one let node exit 0 in the middle of F2 and
// F2-F14 never ran (found 2026-10-17, contract-test-gap-r78). A keep-alive holds the process open, every check gets a
// time limit so a hang is a failure, and the run must report every check before it can pass.
(async()=>{
  const keepAlive=setInterval(()=>{},1000);
  let n=0;
  try{
    for(const [name,fn] of checks){
      n+=1;let limit;
      await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{limit=setTimeout(()=>reject(new Error(`${name}: no result in 20 s`)),20000);})]).finally(()=>clearTimeout(limit));
      console.log(`ok ${n} ${name}`);
    }
  }finally{clearInterval(keepAlive);}
  assert.equal(n,checks.length,'every check ran');
  console.log(`PASS v10 foundation contracts: ${n} checks.`);
})().catch(error=>{console.error(error);process.exit(1);});

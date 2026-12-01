"use strict";
// H1 F8 (r100, 2026-11-28): in a 10-season Showdown on a slow network the reload's resume was still reading when js/app.js's
// 15 s startup cap let the loading screen go. Nik had Home, opened STANDINGS, and ~4 s later the resume landed on SHOWDOWN
// HOME (js/productionSharedJourneyEntry.js resumeAcceptedSeason -> navigateTo("dashboard")), closing Standings under him.
// The rule (openSharedExperience's land()): an entry that started on Home does not land while the loading screen is gone,
// the player has tapped since the entry started, and the active screen is no longer Home. Its landing runs, unchanged, the
// next time Home shows (no read, no tap); a newer entry or a dropped live-game flag drops it. Otherwise it lands as before.
//   S1 the H1 repro: the resume finishes while the player is on Standings: Standings stays; back on Home it lands, once,
//      with no second resume read.
//   S2 the player is still on Home: it lands at once, as before.
//   S3 the loading screen is still up: it lands as before (nothing the player did moved the page).
//   S4 the screen changed without a tap (the game itself): it lands as before.
//   S5 a newer entry (the player's own CONTINUE) drops the held landing: one landing, never two.
//   S6 the Showdown left this tab (live-game flag dropped) before Home: the held landing is dropped; Home shows.
//   S7 Career Start (no season accepted yet) is held the same way.
//   S8 a held landing waits for Home itself: the player moving on to another screen (Standings, then History) never
//      fires it there (Verify #1658: without landDeferred's Home check it landed on top of the next screen).
//   S9 the season's results route (H2's FIJ repro, seed 2811301: the late resume pulled Nik to Season Results) is held
//      the same way, and opens when Home shows.
//   S10 a held results landing keeps its fallback (Codex #1658): when Results cannot open on Home (false, or a throw), the
//      held season is released and the dashboard opens, exactly as when it could not open at once.
//   S12 H2 #1658: a CONTINUE CAREER retap while the entry runs, or a tap on no navigation control, then a screen the game
//      itself shows, does not hold the landing (it lands as before); nor does a screen the game shows after the player's own.
//   S11 with no season accepted yet, the held step's fallback is the rest of the entry: Career Start opens on Home; and
//      when that rest fails, the entry's own failure handling runs: GET READY opens, one error reported (Verify #1658).
//      Codex #1658: so does every held landing that fails on Home (Career Start held directly, the dashboard, the Champion
//      screen, League Roulette): GET READY opens with one error, exactly as when it failed at once.
// And why the reload got ~1 s slower per season (F8 part B): js/sparkSharedHistoryConvergence.js, which the Multi Season read
// runs on every resume, read the accepted seasons one after another (~4 round trips each on a fresh page).
//   H1 the seasons are read side by side; each season's Scoring read follows its own commit read; History gets them in order.
//   H2 the same failure is reported as before: the first failing season in season order, whatever lands first.
// Run: node tests/contracts/r100-resume-stays-contracts.cjs
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ROOT=path.resolve(__dirname,"../..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const ENTRY=process.env.F8_ENTRY_FILE?fs.readFileSync(process.env.F8_ENTRY_FILE,"utf8"):read("js/productionSharedJourneyEntry.js");
const RIVALRY="pair_3"+"7".repeat(63),SESSION="session_"+"6".repeat(64),DEVICE="device_"+"1".repeat(32);
let passed=0;
// A tapped element as Element.closest sees it: itself and its ancestors as simple selectors (#id, .class, [attr]).
function control(...selectors){const attrs=typeof selectors[selectors.length-1]==="object"?selectors.pop():{},own=new Set(selectors);
  const element={disabled:attrs.disabled===true,getAttribute:key=>Object.hasOwn(attrs,key)?String(attrs[key]):null};
  return {closest:list=>String(list).split(",").map(x=>x.trim()).some(x=>own.has(x))?element:null};}
const TARGETS={
  nav:control("[data-nav-key]","button"),                                           // a nav tab (top bar or bottom bar)
  historyTile:control(".menuTile",".menuTileLegacy","#legacyButton"),                // Home's HISTORY tile
  statsTile:control(".menuTile",".menuTileTrophy","#careerStatisticsButton"),         // Home's STATS tile
  entry:control(".menuTile",".menuTilePrimary","#continueCareer"),                   // CONTINUE CAREER (its label span too)
  join:control(".menuTile",".menuTileNew","#newShowdown"),                           // START / JOIN / NEW SHOWDOWN
  signIn:control("button",".onlineIdentityGateAction"),                              // the sign-in card's buttons
  music:control("button",".sd-nav-tab",".cmsMusicTab","#cmsMusicTab"),               // the phone MUSIC tab (no nav key)
  other:control("button",".rivalryStatisticsButton"),                                // any other control
  homeOnHome:control("[data-nav-key]",'[data-nav-key="home"]',{"aria-current":"page"}),  // HOME retapped while on Home
  lockedTab:control("[data-nav-key]",{"aria-disabled":"true"}),                       // a locked bar's tab (a notice only)
  careerTab:control("[data-nav-key]",'[data-nav-key="career"]')};                     // CAREER: the Showdown's live step                               // any other control
async function check(name,f){await f();passed+=1;console.log(`ok ${passed} ${name}`);}
async function settle(){for(let pass=0;pass<3;pass+=1){await new Promise(resolve=>setTimeout(resolve,5));for(let i=0;i<40;i+=1)await new Promise(resolve=>setImmediate(resolve));}}

// The small DOM of tests/contracts/r100-ended-entry-contracts.cjs, with document listeners (taps, screen-shown).
function createDom(){
  const byId=new Map();
  class El{
    constructor(tag){this.tagName=String(tag).toUpperCase();this.children=[];this.parent=null;this._id="";this.className="";this.textContent="";this.dataset={};this.attributes={};this.listeners={};this.disabled=false;this.type="";this.style={};
      const self=this;this.classList={add:(...c)=>{const s=new Set(self.className.split(/\s+/).filter(Boolean));c.forEach(x=>s.add(x));self.className=[...s].join(" ");},remove:(...c)=>{self.className=self.className.split(/\s+/).filter(x=>x&&!c.includes(x)).join(" ");},contains:c=>self.className.split(/\s+/).includes(c)};}
    get id(){return this._id;}set id(v){this._id=String(v);if(this.connected())byId.set(this._id,this);}
    connected(){let n=this;while(n){if(n===body)return true;n=n.parent;}return false;}
    register(){if(this._id)byId.set(this._id,this);for(const c of this.children)c.register();}
    append(...nodes){for(const n of nodes){if(typeof n==="string")continue;n.parent=this;this.children.push(n);if(this.connected())n.register();}}
    replaceChildren(...nodes){this.children=[];this.append(...nodes);}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;if(byId.get(this._id)===this)byId.delete(this._id);}
    insertBefore(n){this.append(n);return n;}
    addEventListener(type,fn){(this.listeners[type]||(this.listeners[type]=[])).push(fn);}
    setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return Object.hasOwn(this.attributes,k)?this.attributes[k]:null;}
    removeAttribute(k){delete this.attributes[k];}hasAttribute(k){return Object.hasOwn(this.attributes,k);}
    querySelector(selector){const m=/^([.#])([\w-]+)$/.exec(selector);if(!m)return null;const hit=n=>m[1]==="."?n.classList.contains(m[2]):n._id===m[2];const walk=n=>{for(const c of n.children){if(hit(c))return c;const deep=walk(c);if(deep)return deep;}return null;};return walk(this);}
    get innerText(){return [this.textContent,...this.children.map(c=>c.innerText)].filter(Boolean).join(" ");}
  }
  const body=new El("body");
  const docListeners=new Map();
  const document={visibilityState:"visible",body,documentElement:body,createElement:tag=>new El(tag),getElementById:id=>byId.get(id)||null,querySelector:selector=>body.querySelector(selector),
    addEventListener(type,fn){if(!docListeners.has(type))docListeners.set(type,[]);docListeners.get(type).push(fn);},
    dispatch(type,detail,target){for(const fn of [...(docListeners.get(type)||[])])fn({type,detail,target});}};
  return {document,El,body,shown:id=>{const n=byId.get(id);return Boolean(n&&n.connected()&&!n.classList.contains("hidden"));}};
}

// js/productionSharedJourneyEntry.js entered through openSharedExperience (the reload resume and Home's CONTINUE with an ACTIVE
// session both end there: openPanel({resumeActive:true})). The season resume waits on `gate` (its reads, slow at 300 ms).
function page({accepted=6,cover="gone",live=true,results=false,route="opens",held=false,resumedZero=false,careerStart="opens",dashboard="opens"}={}){
  const dom=createDom();
  const calls={navigate:[],resume:0,decorate:0,careerStart:0,routeOpen:0,release:0,errors:[]};
  const loading=new dom.El("div");loading.id="loadingScreen";dom.body.append(loading);
  const setCover=state=>{loading.hidden=state==="gone";if(state==="gone")loading.classList.add("hidden");else loading.classList.remove("hidden");};setCover(cover);
  let active="mainMenu",liveFlag=live?"1":null,gate=null,ended=false;
  const show=name=>{active=name;dom.document.dispatch("career-mode-screen-shown",{screen:name});};
  const remoteState={sessionState:"active",sessionId:SESSION,pendingAction:null,rivalryId:RIVALRY,accountId:"uid_nik",deviceId:DEVICE,expiresAtEpochMs:Date.now()+3_600_000};
  const setupState={ready:true,rivalryId:RIVALRY,managerRole:"playerTwo",setup:{phase:"SHOWDOWN_CONFIRMED",revision:6}};
  const sandbox={console,setTimeout,clearTimeout,Promise,Date,document:dom.document,MutationObserver:class{observe(){}disconnect(){}},
    sessionStorage:{getItem:key=>key==="careerModeShowdown.liveGame.v1"?liveFlag:null,setItem(){},removeItem:key=>{if(key==="careerModeShowdown.liveGame.v1")liveFlag=null;}},
    loadRuntimeStyle:async()=>true,loadRuntimeScript:async key=>{throw new Error(`unexpected load ${key}`);},
    ensureSaveLibraryRuntimeAuthority:async()=>true,ensureGameplayModules:async()=>true,
    getActiveScreenName:()=>active,
    navigateTo:async name=>{calls.navigate.push(name);if(name==="dashboard"&&dashboard==="throw")throw new Error("dashboard lost");show(name);return true;},
    CareerModeSaveLibraryRuntime:{isReady:()=>true,getLibrarySnapshot:()=>({activeSaveId:null,saves:[]}),saveCurrentShowdown:()=>true,clearActiveShowdown(){}},
    CareerModeOnlinePlayerIdentity:{getState:()=>({status:"ready",managerId:"nik",registered:true}),subscribe:()=>()=>{}},
    CareerModeProductionFirebaseRuntime:{ensureAccountServices:async()=>({ok:true})},
    CareerModeSparkConnectedAccount:{initialize:async()=>true,getState:()=>({connected:true,accountId:"uid_nik"})},
    CareerModeSparkPrivatePairing:{initialize:async()=>true,getState:()=>({registered:true,deviceId:DEVICE})},
    CareerModeSparkConnectedRivalry:{initialize:async()=>true,getState:()=>({attached:true,rivalryId:RIVALRY})},
    CareerModeSparkRemoteJoining:{getState:()=>remoteState,openPanel:async()=>true,closePanel(){},subscribe:()=>()=>{}},
    CareerModeProductionSharedShowdownSetup:{refresh:async()=>setupState,getState:()=>setupState},
    CareerModeProductionSharedMultiSeasonProgression:{install(){},lastError:()=>null,decorateDashboard(){calls.decorate+=1;},releaseHeldSeason(){calls.release+=1;},
      resumeFromAuthority:async()=>{calls.resume+=1;if(gate)await gate.promise;return accepted>0||resumedZero?{rivalryId:RIVALRY,season:accepted+1,acceptedSeasons:accepted,totalSeasons:10,terminal:false,heldForReview:held}:null;}},
    CareerModeProductionSharedCareerStart:{openPanel:async()=>{calls.careerStart+=1;if(careerStart==="throw")throw new Error("Career Start lost");return true;},closePanel(){}},
    CareerModeProductionSharedTerminalClose:{install(){},getState:()=>ended?{phase:"DELETED",rivalryId:RIVALRY}:null,refresh:async()=>null},
    CareerModeProductionSharedSeasonResults:{install(){}},
    CareerModeProductionSharedShowdownPresentation:{activate:async()=>true,isPresentationActive:()=>false},
    reportApplicationError:context=>{calls.errors.push(context);},
    // The season's results route (resumeSeasonResults): this phone's Transfer War view hint for the resumed season.
    readStorageValue:key=>results&&key===`cms.transferViews.v1:${RIVALRY}:${accepted+1}:playerTwo`?"1":null,
    CareerModeProductionSharedTransferChallenge:{refresh:async()=>true,canResumeResults:()=>true,install(){}},
    CareerModeProductionSharedSeasonResultsRoute:{install(){},open:async()=>{calls.routeOpen+=1;if(route==="throw")throw new Error("results lost");if(route==="false")return false;return sandbox.navigateTo("seasonEntry");}}};
  sandbox.globalThis=sandbox;sandbox.currentShowdown={rounds:accepted>0?[{round:1}]:[],currentRound:accepted+1};
  vm.createContext(sandbox);vm.runInContext(ENTRY,sandbox,{filename:"productionSharedJourneyEntry.js"});
  const api=sandbox.CareerModeProductionSharedJourneyEntry;api.install();
  return {api,calls,
    screen:()=>active,show,end:()=>{ended=true;},getReady:()=>dom.shown("productionSharedJourneyEntryOverlay"),setCover,dropLive:()=>{liveFlag=null;},
    // A tap on a control: "nav" a nav tab (the desktop top bar and the phone bottom bar both carry data-nav-key), or a
    // control described by its own and its ancestors' ids, classes and attributes (control()).
    tap:(on="nav")=>dom.document.dispatch("pointerdown",undefined,typeof on==="string"?TARGETS[on]:on),
    holdResume(){let release;gate={promise:new Promise(resolve=>{release=resolve;})};return ()=>{const r=release;gate=null;r();};},
    async enter(){const run=api.openPanel({resumeActive:true});await settle();return run;}};
}

async function main(){
  await check("S1 the resume finishes while the player is on Standings: Standings stays; back on Home it lands once, no second read",async()=>{
    const p=page();const release=p.holdResume();
    const run=p.enter();await settle();
    assert.equal(p.calls.resume,1,"the resume is reading");
    p.tap();p.show("standings");
    release();await run;await settle();
    assert.equal(p.screen(),"standings","the player stays on Standings");
    assert.deepEqual(p.calls.navigate,[],"nothing navigated under him");
    p.tap();p.show("mainMenu");await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"],"back on Home the resume lands where it would have (SHOWDOWN HOME)");
    assert.equal(p.calls.decorate,1,"decorated as before");
    assert.equal(p.calls.resume,1,"no second resume read");
    p.show("history");p.show("mainMenu");await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"],"it lands once");
    assert.deepEqual(p.calls.errors,[]);
  });
  await check("S2 the player is still on Home: it lands at once, as before",async()=>{
    const p=page();const release=p.holdResume();const run=p.enter();await settle();
    p.tap();release();await run;await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"]);assert.equal(p.calls.decorate,1);
  });
  await check("S3 the loading screen is still up: it lands as before",async()=>{
    const p=page({cover:"up"});const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"],"nothing the player did moved the page under the cover");
  });
  await check("S4 the screen changed without a tap (the game itself): it lands as before",async()=>{
    const p=page();const release=p.holdResume();const run=p.enter();await settle();
    p.show("standings");release();await run;await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"]);
  });
  await check("S5 a newer entry drops the held landing: one landing, never two",async()=>{
    // A newer entry started before Home showed again drops the held one.
    const q=page();const releaseQ=q.holdResume();const runQ=q.enter();await settle();
    q.tap();q.show("standings");releaseQ();await runQ;await settle();
    q.tap();await q.api.openPanel({resumeActive:true});await settle();// from Standings: not a Home entry, lands as before
    assert.deepEqual(q.calls.navigate,["dashboard"],"the newer entry lands");
    q.show("mainMenu");await settle();
    assert.deepEqual(q.calls.navigate,["dashboard"],"the older held landing never runs after it");
  });
  await check("S6 the Showdown left this tab before Home (live-game flag dropped): the held landing is dropped",async()=>{
    const p=page();const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    p.dropLive();p.show("mainMenu");await settle();
    assert.deepEqual(p.calls.navigate,[],"Home stays");
  });
  await check("S7 Career Start (no season accepted yet) is held the same way",async()=>{
    const p=page({accepted:0});const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    assert.equal(p.calls.careerStart,0,"Career Start does not open over Standings");
    p.show("mainMenu");await settle();
    assert.equal(p.calls.careerStart,1,"it opens when Home shows");
  });
  await check("S8 a held landing waits for Home itself: moving on to another screen never fires it there",async()=>{
    const p=page();const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    p.tap();p.show("history");await settle();
    p.tap();p.show("careerStats");await settle();
    assert.deepEqual(p.calls.navigate,[],"no landing on History or Career: only Home runs it");
    assert.equal(p.screen(),"careerStats","the player stays where he went");
    p.tap();p.show("mainMenu");await settle();
    assert.deepEqual(p.calls.navigate,["dashboard"],"Home runs it, once");
  });
  await check("S9 the season's results route is held the same way (H2 FIJ seed 2811301), and opens when Home shows",async()=>{
    const p=page({results:true});const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    assert.equal(p.calls.routeOpen,0,"Season Results does not open over Standings");
    assert.deepEqual(p.calls.navigate,[]);assert.equal(p.screen(),"standings");
    p.tap();p.show("mainMenu");await settle();
    assert.equal(p.calls.routeOpen,1,"Home opens the results route, once");assert.deepEqual(p.calls.navigate,["seasonEntry"]);
    const still=page({results:true});const go=still.holdResume();const runStill=still.enter();await settle();
    still.tap();go();await runStill;await settle();
    assert.deepEqual([still.calls.routeOpen,still.calls.navigate],[1,["seasonEntry"]],"still on Home: it opens at once, as before");
  });
  await check("S10 a held results landing keeps its fallback: Results cannot open on Home (false or a throw), the dashboard opens",async()=>{
    for(const route of ["false","throw"]){
      const p=page({results:true,route,held:true});const release=p.holdResume();const run=p.enter();await settle();
      p.tap();p.show("standings");release();await run;await settle();
      assert.deepEqual([p.calls.routeOpen,p.calls.navigate,p.calls.release],[0,[],0],`${route}: nothing lands over Standings, the season stays held`);
      p.tap();p.show("mainMenu");await settle();
      assert.equal(p.calls.routeOpen,1,`${route}: Home tries Results, once`);
      assert.deepEqual(p.calls.navigate,["dashboard"],`${route}: Results could not open: the dashboard opens (it used to stay on Home)`);
      assert.deepEqual([p.calls.release,p.calls.decorate,p.calls.errors.length],[1,1,0],`${route}: the held season is released and the dashboard decorated, no error`);
      assert.equal(p.calls.resume,1,`${route}: no second resume read`);
      const now=page({results:true,route,held:true});const go=now.holdResume();const runNow=now.enter();await settle();
      now.tap();go();await runNow;await settle();
      assert.deepEqual([now.calls.routeOpen,now.calls.navigate,now.calls.release,now.calls.decorate],[1,["dashboard"],1,1],`${route}: still on Home it falls back at once, the same way`);
    }
  });
  await check("S11 no season accepted: a held Results landing that cannot open runs the rest of the entry, with its own failure handling",async()=>{
    const p=page({accepted:0,resumedZero:true,results:true,route:"false"});const release=p.holdResume();const run=p.enter();await settle();
    p.tap();p.show("standings");release();await run;await settle();
    assert.deepEqual([p.calls.routeOpen,p.calls.careerStart],[0,0],"nothing lands over Standings");
    p.tap();p.show("mainMenu");await settle();
    assert.deepEqual([p.calls.routeOpen,p.calls.careerStart,p.calls.navigate,p.calls.errors.length],[1,1,[],0],"Results could not open: Career Start opens on Home (the rest of the entry)");
    const f=page({accepted:0,resumedZero:true,results:true,route:"throw",careerStart:"throw"});const go=f.holdResume();const runF=f.enter();await settle();
    f.tap();f.show("standings");go();await runF;await settle();
    assert.equal(f.getReady(),false,"no GET READY over Standings");
    f.tap();f.show("mainMenu");await settle();
    assert.equal(f.calls.careerStart,1,"Career Start was tried");
    assert.equal(f.getReady(),true,"its failure opens GET READY, as the immediate entry does");
    assert.deepEqual(f.calls.errors.length,1,"one error reported");
  });
  await check("S12 only the screen a navigation tap opened holds the landing: entry retaps and the game's own screens do not",async()=>{
    // Each Standings/History opener family holds it: nav tab (top bar / bottom bar), Home tiles, and a control on a screen
    // the player opened that way (Rivalry Statistics from STATS).
    for(const [on,screen] of [["nav","standings"],["historyTile","legacy"],["statsTile","careerStatistics"]]){
      const p=page();const release=p.holdResume();const run=p.enter();await settle();
      p.tap(on);p.show(screen);release();await run;await settle();
      assert.deepEqual(p.calls.navigate,[],`${on}: the player's ${screen} stays`);
      p.tap("nav");p.show("mainMenu");await settle();assert.deepEqual(p.calls.navigate,["dashboard"],`${on}: Home lands it`);
    }
    const chain=page();const goChain=chain.holdResume();const runChain=chain.enter();await settle();
    chain.tap("statsTile");chain.show("careerStatistics");chain.tap("other");chain.show("statistics");goChain();await runChain;await settle();
    assert.deepEqual(chain.calls.navigate,[],"Rivalry Statistics opened from the player's STATS stays");
    // No entry control (nor the sign-in card, the MUSIC tab, a stray tap) counts: the game's own next screen lands as before.
    for(const on of ["entry","join","signIn","music","other","homeOnHome","lockedTab","careerTab"]){
      const p=page();const release=p.holdResume();const run=p.enter();await settle();
      p.tap(on);p.tap(on);p.show("leagueWheelScreen");release();await run;await settle();
      assert.deepEqual(p.calls.navigate,["dashboard"],`${on}: the game's own screen after a ${on} tap: it lands at once, as before`);
    }
    const g=page();const go=g.holdResume();const runG=g.enter();await settle();
    g.tap();g.show("standings");g.show("leagueWheelScreen");go();await runG;await settle();
    assert.deepEqual(g.calls.navigate,["dashboard"],"the game moved on from the player's Standings: it lands as before");
    // Only a browse screen is ever the player's: a nav tap whose route opened a game screen (the STANDINGS tab before the
    // results view is ready opens SHOWDOWN HOME), or the CAREER tab's live step, lands as before.
    for(const [on,screen] of [["nav","dashboard"],["careerTab","seasonEntry"]]){
      const p=page();const release=p.holdResume();const run=p.enter();await settle();
      p.tap(on);p.show(screen);release();await run;await settle();
      assert.deepEqual(p.calls.navigate,["dashboard"],`${on} -> ${screen}: a game screen never holds it`);
    }
    for(const screen of ["trophyRoom","statistics","ruleBook","settings","story"]){
      const p=page();const release=p.holdResume();const run=p.enter();await settle();
      p.tap("nav");p.show(screen);release();await run;await settle();
      assert.deepEqual(p.calls.navigate,[],`${screen}: a browse screen the player opened holds it`);
    }
  });
  await check("S11b a held landing that fails on Home opens GET READY, as when it fails at once (Career Start held directly, the dashboard)",async()=>{
    const c=page({accepted:0,careerStart:"throw"});const release=c.holdResume();const run=c.enter();await settle();
    c.tap();c.show("standings");release();await run;await settle();
    assert.deepEqual([c.calls.careerStart,c.getReady()],[0,false],"held over Standings");
    c.tap("nav");c.show("mainMenu");await settle();
    assert.deepEqual([c.calls.careerStart,c.getReady(),c.calls.errors.length],[1,true,1],"Career Start failed on Home: GET READY opens, one error");
    const now=page({accepted:0,careerStart:"throw"});const go=now.holdResume();const runNow=now.enter();await settle();go();await runNow;await settle();
    assert.deepEqual([now.getReady(),now.calls.errors.length],[true,1],"the same failure at once: GET READY, one error (as before)");
    const d=page({dashboard:"throw"});const goD=d.holdResume();const runD=d.enter();await settle();
    d.tap();d.show("standings");goD();await runD;await settle();
    d.tap("nav");d.show("mainMenu");await settle();
    assert.deepEqual([d.getReady(),d.calls.errors.length],[true,1],"the dashboard failed on Home: GET READY opens, one error");
    // Its failure handling knows the entry's Showdown: one ended meanwhile goes Home, never GET READY over it.
    const e=page({accepted:0,careerStart:"throw"});const goE=e.holdResume();const runE=e.enter();await settle();
    e.tap();e.show("standings");goE();await runE;await settle();
    e.end();e.tap("nav");e.show("mainMenu");await settle();
    assert.deepEqual([e.calls.careerStart,e.getReady(),e.calls.errors.length,e.screen()],[1,false,0,"mainMenu"],"the Showdown ended meanwhile: Home, no GET READY, no error");
  });
  const History=require(path.join(ROOT,"js","sparkSharedHistoryConvergence.js"));
  const history=({delays={},bad={}}={})=>{
    const seen={inFlight:0,max:0,order:[],built:null};
    const answer=async(kind,options)=>{seen.inFlight+=1;seen.max=Math.max(seen.max,seen.inFlight);seen.order.push(`${kind}${options.seasonNumber}`);
      await new Promise(resolve=>setTimeout(resolve,delays[options.seasonNumber]||5));seen.inFlight-=1;
      const fault=bad[`${kind}${options.seasonNumber}`];if(fault==="throw")throw Object.assign(new Error("lost"),{code:`THROWN_${kind}${options.seasonNumber}`});
      if(fault)return {ok:false,code:fault};
      return kind==="commit"?{ok:true,committed:true,phase:"ACKNOWLEDGED",revision:3,seasonNumber:options.seasonNumber}:{ok:true,authoritative:true,phase:"SCORING_RECONCILED",seasonNumber:options.seasonNumber};};
    const provider=History.createProvider({
      historyModule:{buildProjection:({seasons})=>{seen.built=seasons.map(item=>[item.commit.seasonNumber,item.scoring.seasonNumber]);return {acceptedRevisionKey:"k"};},verifyProjection(){}},
      commitProvider:{read:options=>answer("commit",options)},scoringProvider:{read:options=>answer("scoring",options)},
      catalogModule:{catalog:{league:[{id:1},{id:2}]}},
      authorityReader:async()=>({managerSlots:[{accountId:"uid_nik",slotId:"playerTwo"}],setup:{leagueId:"league"}})});
    return {seen,read:through=>provider.read({rivalryId:RIVALRY,sessionId:SESSION,deviceId:DEVICE,user:{uid:"uid_nik"},firestore:{},firebaseSdk:{doc(){},runTransaction(){}},throughSeason:through})};
  };
  await check("H1 History reads the accepted seasons side by side; each Scoring read follows its own commit read; History gets them in order",async()=>{
    const h=history({delays:{1:30,2:5,3:20}});
    const out=await h.read(7);
    assert.equal(out.ok,true,out.code);
    assert.equal(h.seen.max,7,"all seven seasons' reads are in flight together (one after another took ~4 round trips a season)");
    for(let n=1;n<=7;n+=1)assert.ok(h.seen.order.indexOf(`commit${n}`)<h.seen.order.indexOf(`scoring${n}`),`season ${n}: Scoring after its commit`);
    assert.deepEqual(h.seen.built,[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7]],"History gets the seasons in season order");
  });
  await check("H2 the same failure as before: the first failing season in season order, whatever answers first",async()=>{
    const h=history({delays:{2:40,4:1},bad:{commit2:"SEASON_COMMIT_NOT_FOUND",scoring4:"SCORING_PENDING"}});
    const out=await h.read(6);
    assert.deepEqual([out.ok,out.code],[false,"SEASON_COMMIT_NOT_FOUND"],"season 2's answer, though season 4's came first");
    assert.equal(h.seen.order.includes("scoring2"),false,"no Scoring read for a season whose commit is not acknowledged (as before)");
    const t=history({delays:{3:30,5:1},bad:{commit3:"throw",commit5:"SEASON_COMMIT_NOT_FOUND"}});
    const thrown=await t.read(5);
    assert.equal(thrown.ok,false);assert.equal(thrown.code,"THROWN_commit3","a read that throws is reported in season order too");
    const fine=history({bad:{scoring1:"SCORING_PENDING"}});
    assert.equal((await fine.read(1)).code,"SCORING_PENDING","a one-season read is unchanged");
  });
  console.log(`PASS r100 resume stays contracts: ${passed} checks`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});

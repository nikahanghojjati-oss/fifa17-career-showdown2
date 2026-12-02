"use strict";
// r101 hunt H1 lead (Nik's card 2026-12-01 19:21 UTC: "Add the backup check"). The #1596 class, for the results wait: once this
// phone has confirmed its season result and waits on the rival's, Season Results' 15 s check runs only while Season Commit's
// waitingListenerHealthy() is false, and that counts the seasonResults wait listener as "waited"; the 3 s check stops on
// pssrWaitHealthy(). "Healthy" has no confirm window of its own (a cached copy ends it at once, silence never does), so one late
// or lost delivery of the rival's confirm held "CONFIRMED · WAITING FOR ..." until the screen was touched.
// Fix: while this phone waits, the 15 s check keeps running and reads the season's shared results from the server
// (readServerNext), every 15 s for 3 minutes, then every 60 s; the 3 s check stays held back.
// Live proof: FIJ_FAULT=silentresults FIJ_ONLY=season-results (tests/browser/support/fij-silent-results.js).
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ROOT=path.resolve(__dirname,"../..");
const source=fs.readFileSync(path.join(ROOT,"js/productionSharedSeasonResults.js"),"utf8");
let passed=0;const ok=label=>{passed+=1;console.log(`ok ${passed} ${label}`);};

// W1: the 15 s check runs the wait check while the wait looks healthy; the 3 s check is unchanged.
assert.match(source,/pollTimer=root\.setInterval\(\(\)=>\{if\(!root\.CareerModeProductionSharedSeasonCommit\?\.waitingListenerHealthy\?\.\(\)\)void pssrTick\(\);else pssrWaitCheck\(\);\},POLL_MS\);/,"the 15 s check runs the wait check while the wait looks healthy");
assert.match(source,/function pssrFastTick\(\)\{pssrWatchWait\(\);if\(pssrWaitHealthy\(\)\|\|/,"the 3 s check still stops while the wait looks healthy");
assert.match(source,/const POLL_MS=15000;/,"the slow check is 15 s");
assert.match(source,/const FAST_POLL_MS=3000,FAST_POLL_WINDOW_MS=180000;/,"the fast window is 3 minutes");
const check=source.match(/  function pssrWaitCheck\(\)\{[^\n]*\n/);assert.ok(check,"pssrWaitCheck is defined on its own line");
assert.match(check[0],/if\(busy\|\|root\.document\?\.visibilityState==="hidden"\|\|root\.navigator\?\.onLine===false\)return;/,"nothing while busy, hidden or offline");
assert.match(source,/  const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;\n/,"after the first 3 minutes the wait check runs once a minute");
assert.match(check[0],/readServerNext\?\.\(path\);[^\n]*void pssrTick\(true\);/,"the results read goes to the server, then a light check runs (a failed light read keeps the view)");
assert.match(source,/\["season-results"\]=\(\)=>\{[^\n]*waitCheckKey="";waitCheckSince=0;waitCheckLast=0;\};/,"a new Showdown starts the wait check afresh");
ok("Season Results: during the results wait the 15 s check reads the shared results from the server even while the listener looks healthy; the 3 s check stays held back");

// W2: pssrWaitCheckPath and pssrWaitCheck, run on their own.
const line=source.match(/  function pssrWaitCheckPath\(\)\{[^\n]*\n/);assert.ok(line,"pssrWaitCheckPath is defined on its own line");
assert.doesNotMatch(line[0]+check[0],/runTransaction|getDoc|setDoc|wantFresh|onSnapshot/,"the wait check makes no read of its own");
const slow=source.match(/  const WAIT_CHECK_SLOW_MS=60000;[^\n]*\n/)[0],steady=source.match(/  const pssrSteadyNow=[^\n]*\n/);assert.ok(steady,"the wait check's steady clock (FC3-03)");
const world=()=>{
  const state={waiting:true,hidden:false,offline:false,busy:false,request:{rivalryId:"pair_x",seasonNumber:2},key:"pair_x|2|publish",throwKey:false,now:0,wall:1_900_000_000_000,asked:[],ticks:0,light:[]};
  const sandbox={FAST_POLL_WINDOW_MS:180000,Date:{now:()=>state.wall},get busy(){return state.busy;},
    root:{get document(){return {visibilityState:state.hidden?"hidden":"visible"};},get navigator(){return {onLine:!state.offline};},performance:{now:()=>state.now},CareerModeFirestoreBudget:{readServerNext:p=>state.asked.push(p)}},
    pssrWaitingKey:()=>{if(state.throwKey)throw new Error("x");return state.waiting?state.key:"";},pssrRequestContext:()=>state.request,pssrTick:light=>{state.ticks+=1;state.light.push(light===true);}};
  vm.createContext(sandbox);vm.runInContext(`${steady[0]}${line[0]}${slow}${check[0]}`,sandbox);
  return {state,tick:()=>vm.runInContext("pssrWaitCheck()",sandbox)};
};
const run=options=>{const w=world();Object.assign(w.state,options);w.tick();return {asked:w.state.asked,ticks:w.state.ticks};};
const results="rivalries/pair_x/seasonResults/season_2";
assert.deepEqual(run({waiting:false}),{asked:[],ticks:0},"not confirmed yet (or both confirmed): nothing extra");
assert.deepEqual(run({waiting:true}),{asked:[results],ticks:1},"waiting: this season's shared results go to the server, then one check");
assert.deepEqual(run({waiting:true,hidden:true}),{asked:[],ticks:0},"hidden: nothing");
assert.deepEqual(run({waiting:true,busy:true}),{asked:[],ticks:0},"busy: nothing");
assert.deepEqual(run({waiting:true,offline:true}),{asked:[],ticks:0},"offline: nothing (the read would only fail; the check runs again once online)");
assert.deepEqual(run({waiting:true,request:{rivalryId:"",seasonNumber:2}}),{asked:[],ticks:0},"no rivalry: nothing");
assert.deepEqual(run({waiting:true,throwKey:true}),{asked:[],ticks:0},"a throw changes nothing");
{const w=world();w.tick();assert.deepEqual(w.state.light,[true],"the wait check runs a light check");}
// Cost in checks: the 15 s timer over one wait: every 15 s for 3 minutes (12), then every 60 s: 19 in 10 minutes, 39 in 30.
{const w=world();for(let t=15000;t<=600000;t+=15000){w.state.now=t;w.tick();}
  assert.equal(w.state.ticks,19,`a 10-minute wait costs ${w.state.ticks} wait checks`);
  for(let t=615000;t<=1800000;t+=15000){w.state.now=t;w.tick();}
  assert.equal(w.state.ticks,39,`a 30-minute wait costs ${w.state.ticks} wait checks (Nik's card: about 40)`);
  // r101 Fable FC3-01: leaving the waiting screens and coming back is the same wait: no new 3-minute run of 15 s checks.
  w.state.waiting=false;w.state.now+=15000;w.tick();w.state.waiting=true;w.state.now+=15000;w.tick();
  assert.equal(w.state.ticks,39,"back from another screen within the minute: still the 60 s pace");
  w.state.now+=30000;w.tick();assert.equal(w.state.ticks,40,"the next check comes on the 60 s pace");
  for(let n=0;n<20;n+=1){w.state.waiting=n%2===0;w.state.now+=15000;w.tick();}
  assert.equal(w.state.ticks,44,"browsing back and forth for 5 minutes still costs at most one check a minute (4 here)");
  // A new wait (another season) gets its own fast window.
  w.state.key="pair_x|3|publish";w.state.waiting=true;w.state.now+=15000;w.tick();assert.equal(w.state.ticks,45,"a new wait checks at once");
  w.state.now+=15000;w.tick();assert.equal(w.state.ticks,46,"and keeps 15 s during its first 3 minutes");}
// r101 Fable FC3-03: the wait's clock is steady; a phone clock set back an hour neither pauses the check nor stretches the window.
{const w=world();for(let t=15000;t<=600000;t+=15000){w.state.now=t;if(t===300000)w.state.wall-=3600000;w.tick();}
  assert.equal(w.state.ticks,19,`a wall clock set back an hour mid-wait changes nothing (${w.state.ticks} checks in 10 minutes)`);}
assert.doesNotMatch(check[0],/Date\.now\(\)/,"the wait check never reads the wall clock");
ok("pssrWaitCheck: one server read of this season's shared results per 15 s for 3 minutes, then per 60 s (19 in 10 minutes, 39 in 30), only while this phone waits, visible, online and not busy");

// W3: the wait check fires only on the waiting phone: pssrWaitingKey needs this manager's own confirmed result, a season not yet
// RESULTS_READY and a game screen on (not the entry screen before this manager confirms).
{const key=source.match(/  function pssrWaitingKey\(\)\{[^\n]*\n/);assert.ok(key,"pssrWaitingKey is where it was");
  assert.match(key[0],/!view\.ownResult\|\|view\.state\?\.phase==="RESULTS_READY"/,"waiting means: own result confirmed, rival's not yet");}
ok("only the phone that has confirmed and waits pays for the wait check");

// W4: the live fault point exists and is wired only for its own run.
const fij=fs.readFileSync(path.join(ROOT,"tests/browser/fault-injection-journey.cjs"),"utf8"),hook=fs.readFileSync(path.join(ROOT,"tests/browser/support/fij-silent-results.js"),"utf8");
assert.match(fij,/const POINT_FAULTS=\[[^\]]*"silentresults"/,"silentresults is a point fault (run by hand, not a Gate leg)");
assert.match(fij,/if\(FAULT==="silentresults"\)\{[^]*?await context\.addInitScript\(\{path:SILENT_RESULTS\}\);\n  \}/,"the silent-listener hook loads only for FIJ_FAULT=silentresults");
assert.match(fij,/case "silentresults":\{[^]*?limit=holdS\*1000>=180000\?65000:20000;[^]*?pass:shown&&waited<=limit/,"the fault point fails when BOTH MANAGERS CONFIRMED takes over 20 s (65 s after a hold past the 3-minute fast window)");
assert.match(fij,/X=FAULT==="silentresults"\?\(F===daniel\?nik:daniel\):F/,"the fault sits on the phone that confirmed first and waits");
assert.match(hook,/\/\\\/seasonResults\\\/season_\\d\+\$\//,"only the season's shared results listeners go silent");
assert.match(hook,/if\(served&&window\.__fijSilentResults===true\)/,"silent only after the listener's first server copy");
ok("FIJ_FAULT=silentresults: every results listener on the waiting phone goes silent after its first server copy; BOTH MANAGERS CONFIRMED must show within 20 s (65 s after a FIJ_SILENT_HOLD_S hold past 3 minutes)");

console.log(`PASS r101 Season Results wait check contracts: ${passed} checks.`);

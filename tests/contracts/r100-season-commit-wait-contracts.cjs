"use strict";
// Phoenix r100, B6's one-off stall (lead thread): in 1 of 5 CE2PG runs, Daniel's LOCK & CONFIRM landed but Nik's button did not
// turn into CONFIRM SEASON within 45 s. Both Season Commit timers stop while psscWaitHealthy() is true, and that needs only the
// budget layer's wait listener to look healthy (stats().watchHealthy = fsbWaitLive(): a cached copy ends it at once, silence
// never does). In a normal run that listener watches the commit itself, so one late or lost delivery held Nik until a touch.
// Fix: while this phone waits on the rival, the 15 s check keeps running and reads the commit from the server (readServerNext),
// every 15 s for 3 minutes, then every 60 s; the 3 s check stays held back. Live proof: FIJ_FAULT=silentcommit FIJ_PHONE=nik (tests/browser/support/fij-silent-commit.js).
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ROOT=path.resolve(__dirname,"../..");
const source=fs.readFileSync(path.join(ROOT,"js/productionSharedSeasonCommit.js"),"utf8");
let passed=0;const ok=label=>{passed+=1;console.log(`ok ${passed} ${label}`);};

// S1: the 15 s check runs the wait check while the wait looks healthy; the 3 s check is unchanged.
assert.match(source,/root\.setInterval\(\(\)=>\{if\(!psscWaitHealthy\(\)\|\|psscReadErrorHeld\(\)\)void psscTick\(\);else psscWaitCheck\(\);\},POLL_MS\);/,"the 15 s check runs the wait check while the wait looks healthy (and the full check while a failed read is shown: S4)");
assert.match(source,/function psscFastTick\(\)\{psscWatchWait\(\);if\(psscWaitHealthy\(\)\|\|/,"the 3 s check still stops while the wait looks healthy");
assert.match(source,/const POLL_MS=15000\b|POLL_MS=15000/,"the slow check is 15 s");
const check=source.match(/  function psscWaitCheck\(\)\{[^\n]*\n/);assert.ok(check,"psscWaitCheck is where it was");
assert.match(check[0],/if\(busy\|\|root\.document\?\.visibilityState==="hidden"\|\|root\.navigator\?\.onLine===false\)return;/,"nothing while busy, hidden or offline");
assert.match(source,/const WAIT_CHECK_SLOW_MS=60000;/,"after the first 3 minutes the wait check runs once a minute");
assert.match(check[0],/readServerNext\?\.\(path\);[^\n]*void psscTick\(true\);/,"the commit read goes to the server, then a light check runs (a failure keeps the view: S4)");
ok("Season Commit: during the wait the 15 s check reads the commit from the server even while the listener looks healthy; the 3 s check stays held back");

// S2: psscWaitCheckPath and psscWaitCheck, run on their own.
const line=source.match(/  function psscWaitCheckPath\(\)\{[^\n]*\n/);assert.ok(line,"psscWaitCheckPath is where it was");
assert.doesNotMatch(line[0]+check[0],/runTransaction|getDoc|setDoc|wantFresh|onSnapshot/,"the wait check makes no read of its own");
const slow=source.match(/  const WAIT_CHECK_SLOW_MS=60000;[^\n]*\n/)[0],steady=source.match(/  const psscSteadyNow=[^\n]*\n/);assert.ok(steady,"the wait check's steady clock (r101 Fable FC3-03)");
assert.doesNotMatch(check[0],/Date\.now\(\)/,"the wait check never reads the wall clock (r101 Fable FC3-03: a clock set back paused it or stretched its fast window)");
const world=()=>{
  const state={waiting:true,hidden:false,offline:false,busy:false,request:{rivalryId:"pair_x",seasonNumber:2},throwKey:false,now:0,asked:[],ticks:0,light:[]};
  const sandbox={FAST_POLL_WINDOW_MS:180000,Date:{now:()=>state.now},get busy(){return state.busy;},
    root:{get document(){return {visibilityState:state.hidden?"hidden":"visible"};},get navigator(){return {onLine:!state.offline};},CareerModeFirestoreBudget:{readServerNext:path=>state.asked.push(path)}},
    psscWaitingKey:()=>{if(state.throwKey)throw new Error("x");return state.waiting?"pair_x|2|commit":"";},psscRequestContext:()=>state.request,psscTick:light=>{state.ticks+=1;state.light.push(light===true);}};
  vm.createContext(sandbox);vm.runInContext(`${steady[0]}${line[0]}${slow}${check[0]}`,sandbox);
  return {state,tick:()=>vm.runInContext("psscWaitCheck()",sandbox)};
};
const run=options=>{const w=world();Object.assign(w.state,options);w.tick();return {asked:w.state.asked,ticks:w.state.ticks};};
const commit="rivalries/pair_x/seasonCommits/season_2";
assert.deepEqual(run({waiting:false}),{asked:[],ticks:0},"not waiting: nothing extra");
assert.deepEqual(run({waiting:true}),{asked:[commit],ticks:1},"waiting: this season's commit goes to the server, then one check");
assert.deepEqual(run({waiting:true,hidden:true}),{asked:[],ticks:0},"hidden: nothing");
assert.deepEqual(run({waiting:true,busy:true}),{asked:[],ticks:0},"busy: nothing");
assert.deepEqual(run({waiting:true,offline:true}),{asked:[],ticks:0},"offline: nothing (the read would only fail; the check runs again once online)");
assert.deepEqual(run({waiting:true,request:{rivalryId:"",seasonNumber:2}}),{asked:[],ticks:0},"no rivalry: nothing");
assert.deepEqual(run({waiting:true,throwKey:true}),{asked:[],ticks:0},"a throw changes nothing");
// Cost: the 15 s timer for 10 minutes of one wait: every 15 s for 3 minutes (12), then every 60 s (7): 19 reads.
{const w=world();for(let t=15000;t<=600000;t+=15000){w.state.now=t;w.tick();}
  assert.equal(w.state.ticks,19,`a 10-minute wait costs ${w.state.ticks} wait checks; the lead's budget is about 19`);
  w.state.waiting=false;w.state.now+=15000;w.tick();w.state.waiting=true;w.state.now+=15000;w.tick();
  assert.equal(w.state.ticks,20,"a new wait starts at 15 s again");
  w.state.now+=15000;w.tick();assert.equal(w.state.ticks,21,"and keeps 15 s during its first 3 minutes");}
ok("psscWaitCheck: one server read of this season's commit per 15 s for 3 minutes, then per 60 s (19 in 10 minutes), only while this phone waits, visible, online and not busy");

// S4 (Fable FR1-01, r100): one failed wait-check read must not end the wait backstop. The full check's failure path clears the
// view (it shows SEASON CHECK FAILED); with no view psscWaitingKey() is "" so psscWaitCheck() reads nothing, while the wait
// listener (path from view?.phase, still set) keeps psscWaitHealthy() true, so neither timer read again: a silent listener held
// the phone until a tap. Now the wait check is a light check (a failed light read keeps the view and the next wait check reads
// again), and while a failed read of this season is shown the 15 s timer runs the full check, whatever the listener says.
{const w=world();w.tick();assert.deepEqual(w.state.light,[true],"the wait check runs a light check");}
{
  const held=source.match(/  function psscReadErrorHeld\(\)\{[^\n]*\n/);assert.ok(held,"psscReadErrorHeld is defined on its own line");
  assert.doesNotMatch(held[0],/runTransaction|getDoc|setDoc|wantFresh|onSnapshot|readServerNext/,"psscReadErrorHeld reads nothing");
  const timer=source.match(/root\.setInterval\((\(\)=>\{if\(!psscWaitHealthy\(\)\|\|psscReadErrorHeld\(\)\)void psscTick\(\);else psscWaitCheck\(\);\}),POLL_MS\);/);assert.ok(timer,"the 15 s timer body");
  const world4=({healthy,view,readErrorKey,key="k2"})=>{
    const st={full:0,waitChecks:0};
    const sandbox={get view(){return view;},get readErrorKey(){return readErrorKey;},psscRequestContext:()=>key?{key}:null,
      psscWaitHealthy:()=>healthy,psscTick:light=>{if(light!==true)st.full+=1;},psscWaitCheck:()=>{st.waitChecks+=1;}};
    vm.createContext(sandbox);vm.runInContext(`${held[0]}\nconst slowTick=${timer[1]};`,sandbox);vm.runInContext("slowTick()",sandbox);return st;
  };
  assert.deepEqual(world4({healthy:true,view:{phase:"COMMITTED"},readErrorKey:""}),{full:0,waitChecks:1},"healthy wait with a view: the wait check");
  assert.deepEqual(world4({healthy:true,view:null,readErrorKey:"k2"}),{full:1,waitChecks:0},"healthy listener but a failed read of this season shown: the full check runs");
  assert.deepEqual(world4({healthy:true,view:null,readErrorKey:"k1"}),{full:0,waitChecks:1},"a failed read of another season does not count");
  assert.deepEqual(world4({healthy:true,view:null,readErrorKey:"k2",key:null}),{full:0,waitChecks:1},"no request: nothing held");
  assert.deepEqual(world4({healthy:false,view:null,readErrorKey:""}),{full:1,waitChecks:0},"unhealthy: the full check, as before");
}
ok("FR1-01: a failed wait-check read keeps the view (light check), and a failed read shown on this season keeps the 15 s full check running while the listener looks healthy");

// S3: the live fault point exists and is wired only for its own run.
const fij=fs.readFileSync(path.join(ROOT,"tests/browser/fault-injection-journey.cjs"),"utf8"),hook=fs.readFileSync(path.join(ROOT,"tests/browser/support/fij-silent-commit.js"),"utf8");
assert.match(fij,/if\(FAULT==="silentcommit"\)\{[^]*?await context\.addInitScript\(\{path:SILENT_COMMIT\}\);\n  \}/,"the silent-listener hook loads only for FIJ_FAULT=silentcommit");
assert.match(fij,/case "silentcommit":\{[^]*?pass:shown&&waited<=20000/,"the fault point fails when CONFIRM SEASON takes over 20 s");
assert.match(hook,/\/\\\/seasonCommits\\\/season_\\d\+\$\//,"only the commit listeners go silent");
assert.match(hook,/if\(served&&window\.__fijSilentCommits===true\)/,"silent only after the listener's first server copy");
assert.match(fij,/globalThis\.__fijWrapListen\(R\.onSnapshot,out,target\)/,"the hook sits in the served Firestore module, so the budget layer's wait listener goes silent too");
ok("FIJ_FAULT=silentcommit: every commit listener on the waiting phone goes silent after its first server copy; CONFIRM SEASON must show within 20 s");

console.log(`PASS r100 Season Commit wait contracts: ${passed} checks.`);

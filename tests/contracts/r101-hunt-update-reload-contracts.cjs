'use strict';
// r101 hunts H3-01 / H3-02 (Fable H3, verified at gameplay/r101 832607b0). FR8-02 was closed on "the reload at controllerchange
// is what keeps one version per device" (pre-launch: no mixed versions). Two paths skipped that reload, so an old page ran on
// under the new build's worker (whose fetch answers an old ?v= file it does not keep with Response.error()):
//   H3-01 the page asked for the update, but the worker's answer took longer than the 4.5 s message wait (it walks the whole
//         shell first): the page cleared its reload intent, the worker still activated and took the page over, no reload.
//   H3-02 a second tab of the same browser: the first tab applied the update, the new worker took this tab over too, and only
//         the tab that asked reloads.
// Now a page that had a worker when it started and is taken over by a new one reloads at its next safe moment on Home (the
// auto-update's own test), at once when it asked itself, never twice, never on a first install. Run on the real listener (node:vm).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../../js/offlineApp.js'),'utf8');
let checks=0;const ok=(id,label)=>{checks+=1;console.log(`ok ${checks} ${id} ${label}`);};
const balanced=(s,start,open,close)=>{let d=0;for(let i=start;i<s.length;i+=1){if(s[i]===open)d+=1;else if(s[i]===close){d-=1;if(d===0)return i;}}throw new Error('unbalanced');};
const fnBody=name=>{const m=new RegExp(`\\nfunction ${name}\\([^)]*\\)\\{`).exec(src);if(!m)return '';const end=balanced(src,m.index+m[0].length-1,'{','}');return src.slice(m.index+1,end+1);};
function listener(){
  const at=src.indexOf('navigator.serviceWorker.addEventListener("controllerchange",');assert.ok(at>=0,'the controllerchange listener');
  const open=src.indexOf('(',at),close=balanced(src,open,'(',')');
  return src.slice(open+1,close).replace(/^"controllerchange",/,'');
}
function world({controlledAtStart=true}={}){
  const st={reloads:0,verifies:0,safe:true,hidden:false,timers:[]};
  const sandbox={console,AUTO_UPDATE_DELAY_MS:1200,
    navigator:{serviceWorker:{controller:controlledAtStart?{id:'old'}:null}},
    document:{get visibilityState(){return st.hidden?'hidden':'visible';}},
    location:{reload(){st.reloads+=1;}},
    setTimeout:(fn,ms)=>{const t={fn,ms};st.timers.push(t);return t;},clearTimeout:t=>{const i=st.timers.indexOf(t);if(i>=0)st.timers.splice(i,1);},
    autoUpdateSafe:()=>st.safe,verifyOfflineReadiness:async()=>{st.verifies+=1;}};
  vm.createContext(sandbox);
  const lets=['let activationRequested=false;','let controllerReloaded=false;'];
  const had=/let pageHadController=[^\n]*\n/.exec(src);if(had)lets.push(had[0]);
  if(/let controllerReloadTimer=null;/.test(src))lets.push('let controllerReloadTimer=null;');
  const fns=['onWorkerControllerChange','scheduleControllerReload','onReloadTabShown'].map(fnBody).join('\n');
  vm.runInContext(`${lets.join('\n')}\n${fns}\nconst handler=${listener()};\nglobalThis.fire=()=>{navigator.serviceWorker.controller={id:'new'};handler();};globalThis.ask=v=>{activationRequested=v;};globalThis.shown=()=>{if(typeof onReloadTabShown==="function")onReloadTabShown();};`,sandbox);
  const run=async()=>{for(let i=0;i<50&&st.timers.length;i+=1){const t=st.timers.shift();t.fn();await new Promise(r=>setImmediate(r));}};
  return {st,fire:()=>sandbox.fire(),ask:v=>sandbox.ask(v),shown:()=>sandbox.shown(),run};
}

(async()=>{
  // The page that asked and got its answer in time reloads at once (FR8-02's designed path, unchanged).
  {const w=world();w.ask(true);w.fire();assert.equal(w.st.reloads,1,'reloads at once');w.fire();await w.run();assert.equal(w.st.reloads,1,'never twice');}
  ok('U0','a page that asked for the update reloads at once when the new worker takes it, once');

  // H3-01: the answer came after the 4.5 s wait (reload intent cleared), the worker activated anyway. The page is on Home.
  {const w=world();w.ask(false);w.fire();await w.run();assert.equal(w.st.reloads,1,'the late activation still reloads the page (it is on Home, safe)');
   await w.run();assert.equal(w.st.reloads,1,'once');}
  ok('U1','H3-01: an activation whose answer came too late still reloads the page that asked (at its safe moment on Home)');

  // H3-02: the second tab is in a game screen when the first tab updates. It waits for a safe moment, never mid-step.
  {const w=world();w.st.safe=false;w.fire();await w.run();assert.equal(w.st.reloads,0,'never in the middle of a step');
   assert.ok(w.st.verifies>=1,'the offline check still runs');
   // still busy: it keeps checking every 15 s and does nothing
   w.st.timers.length||assert.fail('a later check is due');assert.equal(w.st.timers[0].ms,15000,'checks again every 15 s');
   w.st.safe=true;await w.run();assert.equal(w.st.reloads,1,'back on Home and safe: the old tab reloads onto the new build');}
  {const w=world();w.st.hidden=true;w.fire();const first=w.st.timers.shift();first.fn();assert.equal(w.st.reloads,0,'a hidden tab waits until it is shown');
   w.st.hidden=false;await w.run();assert.equal(w.st.reloads,1);}
  ok('U2','H3-02: a second tab taken over by the new worker reloads at its next safe, visible moment on Home, never mid-step');

  // A first install: the page came from the network, so the first worker taking it over serves the same build.
  {const w=world({controlledAtStart:false});w.fire();await w.run();assert.equal(w.st.reloads,0,'a first install never reloads');
   w.fire();await w.run();assert.equal(w.st.reloads,1,'a later release taking it over does');}
  ok('U3','a first install is never reloaded; a later new worker on that page is');
  // r101 Fable FC3-02: the old tab sits hidden on Home (its re-test due in 15 s). Shown again, it re-tests at once, so a quick
  // tap after switching back cannot carry the old page into the next step.
  {const w=world();w.st.hidden=true;w.fire();w.st.timers.shift().fn();assert.equal(w.st.timers.length,1);assert.equal(w.st.timers[0].ms,15000,'hidden: re-test in 15 s');
   w.st.hidden=false;w.shown();assert.equal(w.st.timers.length,1,'one timer, never two');assert.equal(w.st.timers[0].ms,0,'shown again: re-test at once');
   await w.run();assert.equal(w.st.reloads,1,'reloads on Home the moment the tab is back');
   w.shown();await w.run();assert.equal(w.st.reloads,1,'never twice');}
  {const w=world();w.shown();assert.equal(w.st.timers.length,0,'no pending reload: a tab return does nothing');}
  assert.match(src,/navigator\.serviceWorker\.addEventListener\("controllerchange",onWorkerControllerChange\);\n\s*document\.addEventListener\("visibilitychange",onReloadTabShown\);/,'the tab-return re-test is wired next to the controllerchange listener');
  ok('U4','FC3-02: an old page waiting for Home re-tests the moment its tab is shown, not up to 15 s later');
  console.log(`PASS r101 hunt update reload contracts: ${checks} checks.`);
})().catch(error=>{console.error(error);process.exit(1);});

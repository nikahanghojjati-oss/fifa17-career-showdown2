#!/usr/bin/env node
'use strict';
// r101 P3 fixes (after-3.0 list, /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md), Chamber Men sends: the real step
// (js/chamberMen.js, js/chamberMenStep.js) on the real app page, fed an in-memory round record and an SDK the test drives, as
// tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs. Each check fails on 36785b5 (the r101 tip before these fixes).
//   C1 (OR-1) a side chosen but not locked in when the clock runs out, and the clock's '-' fails (offline): no side stays
//      pressed and the words say time is up (never "Tap LOCK IN again", whose LOCK IN would send the '-'); the '-' goes next.
//   C2 (OR-4) every write refused for write authority (permission): the clock's '-' is tried again on a growing wait (1.5 s
//      doubling to 12 s), not a 2-read transaction round every 1.5 s; once the writes are taken again the '-' goes.
//   C3 (OR-5) a server time check let go after 15 s that then lands: a screen opened after it was let go sets its clock again
//      from the corrected time, so the corrected time never sends an instant '-'.
const assert=require('node:assert/strict');
const net=require('node:net');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
function freePort(){return new Promise((resolve,reject)=>{const server=net.createServer();server.unref();server.on('error',reject);server.listen(0,'127.0.0.1',()=>{const {port}=server.address();server.close(()=>resolve(port));});});}
async function waitForServer(port){for(let i=0;i<100;i+=1){const ok=await new Promise(resolve=>{const s=net.connect(port,'127.0.0.1',()=>{s.end();resolve(true);});s.on('error',()=>resolve(false));});if(ok)return;await new Promise(r=>setTimeout(r,100));}throw new Error('static server did not start');}
let checks=0;const ok=(id,text)=>{checks+=1;console.log(`ok ${checks} ${id} ${text}`);};

// Runs in the page: mounts the step as Daniel (playerOne) in season 2, kick 7, and plays one scenario.
async function scenario(name){
  const load=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error(src));document.head.append(s);});
  await load('js/chamberMen.js');await load('js/chamberMenStep.js');
  const step=window.CareerModeChamberMenStep;
  try{localStorage.clear();}catch(_error){}
  if(!await step.ensure())throw new Error('step did not load');
  const realNow=Date.now.bind(Date),wait=ms=>new Promise(r=>setTimeout(r,ms));
  const rid=`pair_${'cd'.repeat(32)}`;
  const mk=(p1,p2,at=realNow(),revision=p1.length+p2.length)=>({schemaVersion:2,objectType:'sharedChamberMenRound',rivalryId:rid,seasonNumber:2,kicks:{playerOne:p1,playerTwo:p2},revision,updatedAt:{seconds:at/1000,nanoseconds:0}});
  const H={doc:null,cb:null,writes:[],txReads:0,failNext:0,failed:0,refuseAll:false,refused:0,skew:0,resync:()=>Promise.resolve()};
  const snap=(fromCache,data,pending=false)=>({metadata:{fromCache,hasPendingWrites:pending},exists:()=>Boolean(data),data:()=>data});
  // No updateDoc: every send goes by the transaction (one read each), so the reads count the tries.
  const sdk={doc:()=>({}),serverTimestamp:()=>'ts',
    runTransaction:async(_f,fn)=>{let wrote=false;
      const out=await fn({get:async()=>{H.txReads+=1;return {exists:()=>Boolean(H.doc),data:()=>H.doc};},set(){},update(_r,d){wrote=d;}});
      if(wrote&&H.failNext>0){H.failNext-=1;H.failed+=1;throw Object.assign(new Error('offline'),{code:'unavailable'});}
      if(wrote&&H.refuseAll){H.refused+=1;throw Object.assign(new Error('denied'),{code:'permission-denied'});}
      if(wrote){H.writes.push(wrote['kicks.playerOne']);H.doc=mk(wrote['kicks.playerOne'],H.doc.kicks.playerTwo);setTimeout(()=>H.cb(snap(false,H.doc)),30);}
      return out;},
    onSnapshot:(_r,_o,cb)=>{H.cb=cb;setTimeout(()=>cb(snap(false,H.doc)),50);return ()=>{};}};
  const io={firestore:{},sdk,rivalryId:rid,sessionId:'s',deviceId:'d',now:()=>realNow()-H.skew,resync:()=>H.resync()};
  // Nik locked in 12 s ago (C1, C2: about 2.6 s left on the clock); C3: neither has sent kick 7 yet.
  H.doc=name==='late-check'?mk('LRMMRL','RLLMRR'):mk('LRMMRL','RLLMRRM',realNow()-12000);
  const ctx={rivalryId:rid,managerRole:'playerOne',season:2,confirmedAtMs:Date.parse('2026-11-05T00:00:00Z')};
  void step.run(ctx,io);
  const shownStage=(not)=>new Promise((resolve,reject)=>{const t0=realNow();const tick=()=>{const s=document.getElementById('cmStage');if(s&&s!==not&&s.style.visibility!=='hidden'&&H.cb)return resolve(s);if(realNow()-t0>8000)return reject(new Error('stage did not show'));setTimeout(tick,50);};tick();});
  const stage=await shownStage(null);
  await wait(150);
  const q=sel=>stage.querySelector(sel);
  const side=s=>q(`.cmChoice[data-kind="shot"][data-side="${s}"]`);
  const pressed=root=>[...root.querySelectorAll('.cmChoice[data-kind="shot"][aria-pressed="true"]')].map(b=>b.dataset.side);
  const out={name};
  if(name==='time-up'){
    // LEFT chosen, never locked in; the clock runs out and its '-' fails once (offline).
    H.failNext=1;side('L').click();const t0=realNow();
    while(!H.failed&&realNow()-t0<8000)await wait(20);out.failed=H.failed;await wait(250);
    out.after={pressed:pressed(stage),status:q('.cmStatus').textContent};
    await wait(2500);
  }
  if(name==='refused'){
    // Every write refused (write authority): the clock runs out at about 2.6 s; watch 14 s, then the writes are taken again.
    H.refuseAll=true;await wait(14000);out.readsWhileRefused=H.txReads;out.refusedWhileRefused=H.refused;
    H.refuseAll=false;await wait(13000);
  }
  if(name==='late-check'){
    // The phone slept (its server time 30 s behind); the return's check takes 20 s, so it is let go at 15 s. BACK; at 16 s
    // Chamber Men again; Nik locks in on the new screen; at 20 s the check lands and corrects the time.
    H.skew=30000;H.resync=()=>new Promise(r=>setTimeout(()=>{H.skew=0;r();},20000));const t0=realNow();
    document.dispatchEvent(new Event('visibilitychange'));await wait(200);
    q('.cmBack').click();await wait(16000-(realNow()-t0));
    void step.run(ctx,io);const again=await shownStage(stage);await wait(300);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(21500-(realNow()-t0));
    out.clock=again.querySelector('.cmClock').textContent;out.status=again.querySelector('.cmStatus').textContent;
  }
  out.writes=H.writes;out.txReads=H.txReads;out.refused=H.refused;
  return out;
}

(async()=>{
  const {chromium}=require('playwright');
  const {resolveChromiumRuntime}=require('../support/chromium-runtime.cjs');
  const port=await freePort();
  const server=spawn(process.execPath,[path.join(ROOT,'tests/support/static-server.cjs')],{cwd:ROOT,stdio:'ignore',env:{...process.env,CMS_TEST_PORT:String(port)}});
  let browser=null;
  try{
    await waitForServer(port);
    const runtime=await resolveChromiumRuntime();
    browser=await chromium.launch({executablePath:runtime.executablePath,headless:true,args:runtime.args.filter(arg=>arg!=='--single-process')});
    const base=`http://127.0.0.1:${port}/`;
    const run=async name=>{
      const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
      const page=await context.newPage();
      await page.route(url=>!String(url).startsWith(base),route=>route.abort());
      await page.goto(`${base}index.html`,{waitUntil:'load'});
      await page.waitForFunction(()=>typeof window.loadRuntimeScript==='function',null,{timeout:20000});
      try{return await page.evaluate(scenario,name);}finally{await context.close();}
    };
    const results=await Promise.all(['time-up','refused','late-check'].map(run));
    const by=Object.fromEntries(results.map(r=>[r.name,r]));
    console.log(JSON.stringify(results));
    {const r=by['time-up'];assert.equal(r.failed,1,"the clock's '-' failed once");
      assert.deepEqual(r.after.pressed,[],'no side stays pressed once the clock locked the kick on "-"');
      assert.match(r.after.status,/^Time is up\./,`the words say time is up (${r.after.status})`);assert.doesNotMatch(r.after.status,/LOCK IN/);
      assert.deepEqual(r.writes,['LRMMRL-'],"the '-' goes next");}
    ok('C1','OR-1: a side chosen when the clock locks "-" is no longer shown pressed, and a failed "-" says time is up');
    {const r=by.refused;
      // Each try is the transaction and its one retry on a permission refusal (2 refused commits, 2 reads).
      assert.ok(r.refusedWhileRefused>=6&&r.refusedWhileRefused<=10,`refused writes back off (${r.refusedWhileRefused/2} tries in 14 s; 8 at a flat 1.5 s)`);
      assert.ok(r.readsWhileRefused<=10,`at most 10 transaction reads in 14 s of refusals (${r.readsWhileRefused}; 16 at a flat 1.5 s)`);
      assert.deepEqual(r.writes,['LRMMRL-'],"once the writes are taken again, the '-' goes");}
    ok('C2','OR-4: refused writes back off to 12 s; the "-" still goes once the writes are taken');
    {const r=by['late-check'];assert.deepEqual(r.writes,[],'no instant "-" when a check let go before this screen opened lands');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=3&&left<=10,`the clock comes from the corrected time (${r.clock})`);}
    ok('C3','OR-5: a screen opened after a slow check was let go still sets its clock again when that check lands');
  }finally{
    if(browser)await browser.close();
    server.kill();
  }
  console.log(`PASS r101 P3 Chamber Men sends (${checks} checks)`);
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

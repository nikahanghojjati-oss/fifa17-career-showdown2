#!/usr/bin/env node
'use strict';
// r100 FR7 (Fable red team on the RC, Chamber Men): the real step (js/chamberMen.js, js/chamberMenStep.js) on the real app page,
// fed an in-memory round record and an SDK whose calls the test holds, fails or answers late. Each check fails on 97ebbf98.
//   S1 (FR7-01) a plain update the write stream never acknowledges: the letter still goes by the transaction within 4.5 s of
//      LOCK IN (it waited for good before, with the pick locked and the clock unable to send '-').
//   S2 (FR7-01) the listener is bridged (its copy from cache): the letter goes by the transaction at once; no plain update.
//   S3 (FR7-02) a send answer that lands after the listener brought the rival's next lock-in never steps the record back: the
//      next kick's clock runs ("No clock until ..." for good before).
//   S4 (FR7-03) the page comes back after the phone slept (the server time 30 s behind until the check lands) and the rival
//      locks in during that check: no instant '-'; the kick gets its full clock from the corrected time.
//   S5 (FR7-03) a server time check that never answers holds the clock for at most 3 s.
//   S6 (FR7-04) a failed timeout send, then the phone's wall clock goes back an hour: the '-' is tried again within 1.5 s
//      (held for the hour before); S7 LOCK IN tapped again after a failure goes at once, whatever the wall clock says.
// No look change: the page, its boxes and the 3D scene are as they were (the fold contract checks the layout).
const assert=require('node:assert/strict');
const net=require('node:net');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
function freePort(){return new Promise((resolve,reject)=>{const server=net.createServer();server.unref();server.on('error',reject);server.listen(0,'127.0.0.1',()=>{const {port}=server.address();server.close(()=>resolve(port));});});}
async function waitForServer(port){for(let i=0;i<100;i+=1){const ok=await new Promise(resolve=>{const s=net.connect(port,'127.0.0.1',()=>{s.end();resolve(true);});s.on('error',()=>resolve(false));});if(ok)return;await new Promise(r=>setTimeout(r,100));}throw new Error('static server did not start');}
let checks=0;const ok=(id,text)=>{checks+=1;console.log(`ok ${checks} ${id} ${text}`);};

// Runs in the page: mounts the step as Daniel (playerOne) in season 2 and plays one scenario.
async function scenario(name){
  const load=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error(src));document.head.append(s);});
  await load('js/chamberMen.js');await load('js/chamberMenStep.js');
  const step=window.CareerModeChamberMenStep;
  try{localStorage.clear();}catch(_error){}
  if(!await step.ensure())throw new Error('step did not load');
  const realNow=Date.now.bind(Date),wait=ms=>new Promise(r=>setTimeout(r,ms));
  const rid=`pair_${'cd'.repeat(32)}`;
  const mk=(p1,p2,at=realNow(),revision=p1.length+p2.length)=>({schemaVersion:2,objectType:'sharedChamberMenRound',rivalryId:rid,seasonNumber:2,kicks:{playerOne:p1,playerTwo:p2},revision,updatedAt:{seconds:at/1000,nanoseconds:0}});
  const H={doc:null,cb:null,writes:[],writeAt:[],updateCalls:0,failNext:0,failed:0,gate:null,skew:0,resync:()=>Promise.resolve()};
  const snap=(fromCache,data)=>({metadata:{fromCache,hasPendingWrites:false},exists:()=>Boolean(data),data:()=>data});
  const sdk={doc:()=>({}),serverTimestamp:()=>'ts',
    runTransaction:async(_f,fn)=>{let wrote=false;
      const out=await fn({get:async()=>({exists:()=>Boolean(H.doc),data:()=>H.doc}),set(){},update(_r,d){wrote=d;}});
      if(wrote&&H.failNext>0){H.failNext-=1;H.failed+=1;throw Object.assign(new Error('offline'),{code:'unavailable'});}
      if(wrote){H.writes.push(wrote['kicks.playerOne']);H.writeAt.push(realNow());}
      if(wrote&&H.gate)await H.gate;
      return out;},
    onSnapshot:(_r,_o,cb)=>{H.cb=cb;setTimeout(()=>cb(snap(false,H.doc)),50);return ()=>{};}};
  // S1/S2: the write stream never acknowledges a plain update.
  if(name==='stall'||name==='bridged')sdk.updateDoc=()=>{H.updateCalls+=1;return new Promise(()=>{});};
  const io={firestore:{},sdk,rivalryId:rid,sessionId:'s',deviceId:'d',now:()=>realNow()-H.skew,resync:()=>H.resync()};
  const fresh=name!=='wallback';
  H.doc=name==='resync'||name==='resync-hang'?mk('LRMMRL','RLLMRR'):mk('LRMMRL','RLLMRRM',fresh?realNow():realNow()-30000);
  if(name==='wallback')H.failNext=1;
  void step.run({rivalryId:rid,managerRole:'playerOne',season:2,confirmedAtMs:Date.parse('2026-11-05T00:00:00Z')},io);
  const stage=await new Promise((resolve,reject)=>{const t0=realNow();const tick=()=>{const s=document.getElementById('cmStage');if(s&&s.style.visibility!=='hidden'&&H.cb)return resolve(s);if(realNow()-t0>8000)return reject(new Error('stage did not show'));setTimeout(tick,50);};tick();});
  await wait(150);
  const q=sel=>stage.querySelector(sel);
  const view=()=>({status:q('.cmStatus').textContent,clock:q('.cmClock').textContent});
  const lockIn=()=>{q('.cmChoice[data-kind="shot"]').click();q('.cmLock').click();};
  const out={name};
  if(name==='stall'){const t=realNow();lockIn();await wait(5500);out.tapToWrite=H.writeAt.length?H.writeAt[0]-t:null;}
  if(name==='bridged'){H.cb(snap(true,H.doc));await wait(50);const t=realNow();lockIn();await wait(1500);out.tapToWrite=H.writeAt.length?H.writeAt[0]-t:null;}
  if(name==='late'){
    let release;H.gate=new Promise(r=>{release=r;});lockIn();await wait(300);
    // The listener brings both kick-7 letters and Nik's kick-8 shot before this phone's own send answer lands.
    H.doc=mk('LRMMRLR','RLLMRRML');H.cb(snap(false,H.doc));await wait(200);release();
    await wait(6000);Object.assign(out,view());
  }
  if(name==='resync'){
    out.before=view();
    // The phone slept: until the server time check lands (1 s), its server time is 30 s behind.
    H.skew=30000;H.resync=()=>new Promise(r=>setTimeout(()=>{H.skew=0;r();},1000));
    document.dispatchEvent(new Event('visibilitychange'));await wait(200);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(2500);Object.assign(out,view());
  }
  if(name==='resync-hang'){
    H.resync=()=>new Promise(()=>{});document.dispatchEvent(new Event('visibilitychange'));await wait(100);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(1200);out.during=view();await wait(2500);out.after=view();
  }
  if(name==='wallback'){
    const t0=realNow();while(!H.failed&&realNow()-t0<4000)await wait(20);out.failed=H.failed;
    Date.now=()=>realNow()-3600e3;
    await wait(2500);
  }
  if(name==='tapback'){
    H.failNext=1;lockIn();const t0=realNow();while(!H.failed&&realNow()-t0<4000)await wait(20);out.failed=H.failed;
    Date.now=()=>realNow()-3600e3;await wait(100);q('.cmLock').click();await wait(800);
  }
  out.writes=H.writes;out.updateCalls=H.updateCalls;
  Date.now=realNow;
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
    const results=await Promise.all(['stall','bridged','late','resync','resync-hang','wallback','tapback'].map(run));
    const by=Object.fromEntries(results.map(r=>[r.name,r]));
    console.log(JSON.stringify(results));
    {const r=by.stall;assert.equal(r.updateCalls,1,'the plain update is tried first');assert.deepEqual(r.writes.map(w=>w.length),[7],'the letter goes by the transaction');
      assert.ok(r.tapToWrite!==null&&r.tapToWrite<=4500,`within 4.5 s of LOCK IN (${r.tapToWrite} ms)`);}
    ok('S1','FR7-01: a plain update never acknowledged: the letter goes by the transaction within 4.5 s');
    {const r=by.bridged;assert.equal(r.updateCalls,0,'no plain update while the listener is bridged');assert.deepEqual(r.writes.map(w=>w.length),[7]);
      assert.ok(r.tapToWrite!==null&&r.tapToWrite<=1000,`at once (${r.tapToWrite} ms)`);}
    ok('S2','FR7-01: while the listener is bridged the letter goes by the transaction at once');
    {const r=by.late;assert.deepEqual(r.writes.map(w=>w.length),[7],'one letter sent');
      assert.equal(r.status,"Nik has picked his shot. Lock in your dive.",'kick 8 keeps Nik\'s lock-in (the late answer stepped the record back)');
      assert.match(r.clock,/^0:\d\d$/,'kick 8\'s clock runs');}
    ok('S3','FR7-02: a late send answer never steps the record back; the next kick\'s clock runs');
    {const r=by.resync;assert.match(r.before.status,/No clock until Nik locks in/);assert.deepEqual(r.writes,[],'no instant "-" after the server time check lands');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=7&&left<=10,`the kick gets its clock from the corrected time (${r.clock})`);}
    ok('S4','FR7-03: a clock never set on a stale server time; no instant "-" after the phone slept');
    {const r=by['resync-hang'];assert.equal(r.during.clock,'','no clock while the check is on its way');
      assert.match(r.after.clock,/^0:\d\d$/,'a check that never answers holds the clock at most 3 s');assert.deepEqual(r.writes,[]);}
    ok('S5','FR7-03: the server time check holds the clock for at most 3 s');
    {const r=by.wallback;assert.equal(r.failed,1,'the first timeout send failed');assert.deepEqual(r.writes,['LRMMRL-'],'the "-" is tried again on the steady clock');}
    ok('S6','FR7-04: a wall clock set back never holds the timeout retry');
    {const r=by.tapback;assert.equal(r.failed,1);assert.equal(r.writes.length,1,'LOCK IN tapped again goes at once');assert.equal(r.writes[0].length,7);}
    ok('S7','FR7-04: LOCK IN tapped again after a failure goes at once');
  }finally{
    if(browser)await browser.close();
    server.kill();
  }
  console.log(`PASS r100 FR7 Chamber Men sends and clock (${checks} checks)`);
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

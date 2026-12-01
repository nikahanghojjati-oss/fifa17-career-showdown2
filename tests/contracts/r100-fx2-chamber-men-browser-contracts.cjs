#!/usr/bin/env node
'use strict';
// r100 FX2 (Fable fix-check of #1673, Chamber Men sends): the real step (js/chamberMen.js, js/chamberMenStep.js) on the real
// app page, fed an in-memory round record and an SDK whose calls the test holds, fails or answers late. Each check fails on
// 64cca407 (the r100 tip before this fix).
//   X1 (FX2-01) the page comes back after the phone slept and the server time check lands after the 3 s cap (3.5 s), with the
//      rival locking in during the check: no instant '-' once the time is corrected; the kick gets its clock again from it.
//   X2 (FX2-02) a plain update the write stream never answers while the listener keeps serving copies that carry it: the letter
//      goes by the transaction and the rival's next lock-in still reaches the screen (the bridge reads the server copy).
//   X3 (FX2-03) offline, the plain update stays queued and the transaction fails: the side stays locked on the queued letter
//      (the other sides cannot be picked) and LOCK IN sends that same letter again, never a different one.
//   X4 (reads) a healthy line: the plain update is answered in 0.3 s; its copies carry it until then and no read is made
//      (the bridge's first wait is 2.5 s), as before this fix.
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
  const H={doc:null,cb:null,writes:[],writeAt:[],updateCalls:0,txReads:0,failNext:0,failed:0,skew:0,pending:null,resync:()=>Promise.resolve()};
  const snap=(fromCache,data,pending=false)=>({metadata:{fromCache,hasPendingWrites:pending},exists:()=>Boolean(data),data:()=>data});
  const sdk={doc:()=>({}),serverTimestamp:()=>'ts',
    runTransaction:async(_f,fn)=>{let wrote=false;
      const out=await fn({get:async()=>{H.txReads+=1;return {exists:()=>Boolean(H.doc),data:()=>H.doc};},set(){},update(_r,d){wrote=d;}});
      if(wrote&&H.failNext>0){H.failNext-=1;H.failed+=1;throw Object.assign(new Error('offline'),{code:'unavailable'});}
      if(wrote){H.writes.push(wrote['kicks.playerOne']);H.writeAt.push(realNow());if(H.afterWrite)H.afterWrite();}
      return out;},
    onSnapshot:(_r,_o,cb)=>{H.cb=cb;setTimeout(()=>cb(snap(false,H.doc)),50);return ()=>{};}};
  // X2/X3: the write stream never answers a plain update; the SDK's copies carry it from then on (hasPendingWrites).
  if(name==='pending'||name==='held')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;H.pending=d['kicks.playerOne'];setTimeout(()=>H.cb(snap(false,{...H.doc,kicks:{...H.doc.kicks,playerOne:H.pending}},true)),30);return new Promise(()=>{});};
  // X4: a healthy line answers the plain update in 0.3 s (the server copy then has the letter, no pending write).
  if(name==='healthy')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;const letters=d['kicks.playerOne'];setTimeout(()=>H.cb(snap(false,{...H.doc,kicks:{...H.doc.kicks,playerOne:letters}},true)),30);
    return new Promise(r=>setTimeout(()=>{H.doc=mk(letters,H.doc.kicks.playerTwo);H.cb(snap(false,H.doc));r();},300));};
  const io={firestore:{},sdk,rivalryId:rid,sessionId:'s',deviceId:'d',now:()=>realNow()-H.skew,resync:()=>H.resync()};
  H.doc=name==='resync-late'?mk('LRMMRL','RLLMRR'):mk('LRMMRL','RLLMRRM');
  void step.run({rivalryId:rid,managerRole:'playerOne',season:2,confirmedAtMs:Date.parse('2026-11-05T00:00:00Z')},io);
  const stage=await new Promise((resolve,reject)=>{const t0=realNow();const tick=()=>{const s=document.getElementById('cmStage');if(s&&s.style.visibility!=='hidden'&&H.cb)return resolve(s);if(realNow()-t0>8000)return reject(new Error('stage did not show'));setTimeout(tick,50);};tick();});
  await wait(150);
  const q=sel=>stage.querySelector(sel);
  const view=()=>({status:q('.cmStatus').textContent,clock:q('.cmClock').textContent});
  const side=s=>q(`.cmChoice[data-kind="shot"][data-side="${s}"]`);
  const out={name};
  if(name==='resync-late'){
    out.before=view();
    // The phone slept: until the server time check lands (3.5 s, after the 3 s cap), its server time is 30 s behind.
    H.skew=30000;H.resync=()=>new Promise(r=>setTimeout(()=>{H.skew=0;r();},3500));
    document.dispatchEvent(new Event('visibilitychange'));await wait(200);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(4500);Object.assign(out,view());
  }
  if(name==='pending'){
    // Once the letter is in by the transaction, the server copy has it and Nik's kick-8 shot; the listener's copies still
    // carry the unanswered plain update.
    H.afterWrite=()=>{H.doc=mk('LRMMRLL','RLLMRRML');H.cb(snap(false,{...H.doc,kicks:{...H.doc.kicks,playerOne:H.pending}},true));};
    side('L').click();q('.cmLock').click();await wait(9000);Object.assign(out,view());
  }
  if(name==='held'){
    H.failNext=1;side('L').click();q('.cmLock').click();
    const t0=realNow();while(!H.failed&&realNow()-t0<6000)await wait(20);out.failed=H.failed;await wait(100);
    out.after={L:side('L').disabled,M:side('M').disabled,R:side('R').disabled,lock:q('.cmLock').disabled,pressed:[...stage.querySelectorAll('.cmChoice[data-kind="shot"][aria-pressed="true"]')].map(b=>b.dataset.side)};
    side('R').click();q('.cmLock').click();await wait(5500);
  }
  if(name==='healthy'){side('L').click();q('.cmLock').click();await wait(4000);Object.assign(out,view());}
  out.writes=H.writes;out.updateCalls=H.updateCalls;out.txReads=H.txReads;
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
    const results=await Promise.all(['resync-late','pending','held','healthy'].map(run));
    const by=Object.fromEntries(results.map(r=>[r.name,r]));
    console.log(JSON.stringify(results));
    {const r=by['resync-late'];assert.match(r.before.status,/No clock until Nik locks in/);assert.deepEqual(r.writes,[],'no instant "-" once the late check corrects the time');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=8&&left<=10,`the kick gets its clock again from the corrected time (${r.clock})`);}
    ok('X1','FX2-01: a server time check landing after the 3 s cap sets the clock again; no instant "-"');
    {const r=by.pending;assert.equal(r.updateCalls,1,'the plain update is tried once');assert.deepEqual(r.writes,['LRMMRLL'],'the letter goes by the transaction');
      assert.equal(r.status,"Nik has picked his shot. Lock in your dive.",'Nik\'s kick-8 lock-in reaches the screen');assert.match(r.clock,/^0:\d\d$/,'kick 8\'s clock runs');}
    ok('X2','FX2-02: copies carrying an unanswered write are bridged; the rival\'s next lock-in still shows');
    {const r=by.held;assert.equal(r.failed,1,'the transaction failed with the plain update still queued');
      assert.deepEqual(r.after,{L:true,M:true,R:true,lock:false,pressed:['L']},'the side stays on the queued letter; LOCK IN stays on');
      assert.deepEqual(r.writes,['LRMMRLL'],'LOCK IN sends the queued letter again, never another side');}
    ok('X3','FX2-03: a letter still queued is held for the kick and sent again; no other side can race it');
    {const r=by.healthy;assert.equal(r.updateCalls,1,'the letter goes as the plain update');assert.equal(r.txReads,0,'no read on a healthy line');assert.deepEqual(r.writes,[]);}
    ok('X4','reads: a healthy line still sends by the plain update with no read');
  }finally{
    if(browser)await browser.close();
    server.kill();
  }
  console.log(`PASS r100 FX2 Chamber Men sends (${checks} checks)`);
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

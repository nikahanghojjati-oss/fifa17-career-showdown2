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
//   Y1 (FY2-01) two returns inside one slow time check: the first return's check lands (correcting the time) after the second
//      return's 3 s cap set the clock on the stale time: the clock is set again; no instant '-' (fails on 9a494719).
//   Y2 (FY2-02) a held letter whose queued plain update is then refused (the line came back late) is let go: with the phone's
//      time stale, the clock's '-' goes instead of the held letter the Rules refuse as late, again and again (fails on 9a494719).
//   Y3 (FY2-03) BACK TO SHOWDOWN HOME and Chamber Men opened again while the plain update is still queued: the side is still
//      held and LOCK IN sends the same letter (fails on 9a494719).
//   Z1 (FZ1-01) LOCK IN offline; the rival's letter crosses the queued plain update, which is then refused (revision): the
//      kick's locked letter is still the one the clock sends at 0:00, never '-' (fails on dcbde15e).
//   Z2 (FZ1-03) the phone's time is stale; LOCK IN's plain update hangs on a stalled write stream and the transaction is refused
//      as late (permission): the lock ends, the clock's '-' goes, one refused round only (fails on dcbde15e).
//   Z3 (FZ1-02) BACK and Chamber Men opened again while the return's server time check is on its way: the new screen follows
//      that check; no instant '-' once it corrects the time (fails on dcbde15e).
//   Z4 (FZ1-04) BACK and Chamber Men opened again while LOCK IN's first send is still on its way: the side is already locked on
//      that letter and LOCK IN sends it, never another side (fails on dcbde15e).
//   Z5 (FZ2, the could-not-check P1) a locked letter the phone itself sees as late (LOCK IN 'L' failed offline; the clock tries
//      again past the rival's lock-in + 16.6 s): the send writes '-' (cmsSendOnce's own late switch), never stuck at 0:00. A pin:
//      it holds on fedc326d too.
//   Z6 (FZ2-02) a letter the server took, then the Showdown is left before the screen moves on, and a new Showdown in the same
//      page reaches the same season and kick: its sides are open, nothing pre-pressed (fails on fedc326d).
//   Z7 (FZ2-02) as Z6, with the letter still failing (offline): the new Showdown's key differs, so its sides are open (fails on
//      fedc326d).
//   Z8 (FZ2-01) two returns (the first check slow and the one that corrects the time, the second fails at once), then BACK and
//      Chamber Men again: the new screen follows the older check too; no instant '-' (fails on fedc326d).
//   Z9 (FZ2-03) the phone sleeps and wakes on Showdown Home (no screen up): the next Chamber Men screen checks the time before
//      its clock (fails on fedc326d: no check, the clock runs on the stale time).
//   Z10 (FZ2-04) a check that never answers is let go after 15 s: a screen opened later sets its clock at once (fails on
//      fedc326d: a 3 s hold on every screen opened later).
//   Z11 (FZ3-01) the page is hidden, a Chamber Men screen opens and closes while it is still hidden (its check clears the mark),
//      the phone sleeps on and wakes on Showdown Home: the next screen still checks the time before its clock (fails on
//      aca42f30).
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
  const H={doc:null,cb:null,writes:[],writeAt:[],updateCalls:0,txReads:0,failNext:0,failed:0,refused:0,skew:0,pending:null,lateRule:false,resync:()=>Promise.resolve()};
  const snap=(fromCache,data,pending=false)=>({metadata:{fromCache,hasPendingWrites:pending},exists:()=>Boolean(data),data:()=>data});
  const sdk={doc:()=>({}),serverTimestamp:()=>'ts',
    runTransaction:async(_f,fn)=>{let wrote=false;
      const out=await fn({get:async()=>{H.txReads+=1;return {exists:()=>Boolean(H.doc),data:()=>H.doc};},set(){},update(_r,d){wrote=d;}});
      if(wrote&&H.failNext>0){H.failNext-=1;H.failed+=1;throw Object.assign(new Error('offline'),{code:'unavailable'});}
      // Y2: the Rules' late rule: past the rival's lock-in + 16.6 s only '-' is taken.
      if(wrote&&H.lateRule){const letters=wrote['kicks.playerOne'],at=H.doc.updatedAt.seconds*1000;if(letters.slice(-1)!=='-'&&realNow()>at+16600){H.refused+=1;throw Object.assign(new Error('denied'),{code:'permission-denied'});}}
      if(wrote){H.writes.push(wrote['kicks.playerOne']);H.writeAt.push(realNow());if(H.afterWrite)H.afterWrite();}
      return out;},
    onSnapshot:(_r,_o,cb)=>{H.cb=cb;setTimeout(()=>cb(snap(false,H.doc)),50);return ()=>{};}};
  // X2/X3: the write stream never answers a plain update; the SDK's copies carry it from then on (hasPendingWrites).
  if(name==='pending'||name==='held')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;H.pending=d['kicks.playerOne'];setTimeout(()=>H.cb(snap(false,{...H.doc,kicks:{...H.doc.kicks,playerOne:H.pending}},true)),30);return new Promise(()=>{});};
  // X4: a healthy line answers the plain update in 0.3 s (the server copy then has the letter, no pending write).
  if(name==='healthy')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;const letters=d['kicks.playerOne'];setTimeout(()=>H.cb(snap(false,{...H.doc,kicks:{...H.doc.kicks,playerOne:letters}},true)),30);
    return new Promise(r=>setTimeout(()=>{H.doc=mk(letters,H.doc.kicks.playerTwo);H.cb(snap(false,H.doc));r();},300));};
  // Y2/Y3: the plain update stays queued until the test answers it (Y2: refused, the record having moved on the server).
  if(['reopen','inflight','stalled','late-locked','showdown-failing'].includes(name))sdk.updateDoc=()=>{H.updateCalls+=1;return new Promise(()=>{});};
  // Z6: the server takes the plain update in 0.8 s; no copy reaches the listener before the screen is left.
  if(name==='showdown-ok')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;const letters=d['kicks.playerOne'];return new Promise(r=>setTimeout(()=>{H.writes.push(letters);r();},800));};
  // Z1: the first plain update stays queued until the test refuses it (the rival's letter crossed it); later ones land.
  if(name==='crossed')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;if(H.updateCalls===1)return new Promise((_ok,no)=>{H.refusePlain=()=>no(Object.assign(new Error('denied'),{code:'permission-denied'}));});
    const letters=d['kicks.playerOne'];H.writes.push(letters);H.doc=mk(letters,H.doc.kicks.playerTwo);setTimeout(()=>H.cb(snap(false,H.doc)),30);return Promise.resolve();};
  // Y2: the first plain update stays queued until the test refuses it; later ones meet the Rules at once (the late rule).
  if(name==='late-held')sdk.updateDoc=(_r,d)=>{H.updateCalls+=1;if(H.updateCalls===1)return new Promise((_ok,no)=>{H.refusePlain=()=>no(Object.assign(new Error('denied'),{code:'permission-denied'}));});
    const letters=d['kicks.playerOne'],at=H.doc.updatedAt.seconds*1000;if(letters.slice(-1)!=='-'&&realNow()>at+16600){H.refused+=1;return Promise.reject(Object.assign(new Error('denied'),{code:'permission-denied'}));}
    H.writes.push(letters);return Promise.resolve();};
  const io={firestore:{},sdk,rivalryId:rid,sessionId:'s',deviceId:'d',now:()=>realNow()-H.skew,resync:()=>H.resync()};
  H.doc=['resync-late','two-returns','crossed','reopen-check','three-checks','wake-home','dead-check','hidden-open'].includes(name)?mk('LRMMRL','RLLMRR'):name==='late-locked'?mk('LRMMRL','RLLMRRM',realNow()-12000):['resync-late','two-returns','crossed','reopen-check'].includes(name)?mk('LRMMRL','RLLMRR'):name==='late-held'?mk('LRMMRL','RLLMRRM',realNow()-12000):name==='stalled'?mk('LRMMRL','RLLMRRM',realNow()-20000):mk('LRMMRL','RLLMRRM');
  // Z2: the phone's time is a minute behind (a failed check) before the screen opens.
  if(name==='stalled')H.skew=60000;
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
  if(name==='two-returns'){
    // The phone slept: its server time is 30 s behind until the first check lands (4 s). A second return at 0.5 s starts its own
    // check (8 s); the rival locks in during both.
    let calls=0;H.skew=30000;H.resync=()=>{calls+=1;return calls===1?new Promise(r=>setTimeout(()=>{H.skew=0;r();},4000)):new Promise(r=>setTimeout(r,8000));};
    document.dispatchEvent(new Event('visibilitychange'));await wait(500);document.dispatchEvent(new Event('visibilitychange'));await wait(200);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(4800);Object.assign(out,view());
  }
  if(name==='late-held'){
    // Nik locked in 12 s ago. LOCK IN on a dead line: the plain update queues, the transaction fails 4 s later (held). The phone
    // slept and comes back with its time a minute behind (the time check fails at once, offline); at 6 s the line is back and
    // the queued update is refused (late). The clock set on the stale time runs out about 10 s after the return.
    H.lateRule=true;H.failNext=1;side('L').click();q('.cmLock').click();const t0=realNow();
    while(!H.failed&&realNow()-t0<6000)await wait(20);out.failed=H.failed;
    H.skew=60000;H.resync=()=>Promise.reject(Object.assign(new Error('offline'),{code:'unavailable'}));document.dispatchEvent(new Event('visibilitychange'));
    await wait(6000-(realNow()-t0));H.refusePlain();await wait(13000);Object.assign(out,view());
  }
  if(name==='reopen'){
    H.failNext=1;side('L').click();q('.cmLock').click();const t0=realNow();
    while(!H.failed&&realNow()-t0<6000)await wait(20);out.failed=H.failed;await wait(100);
    q('.cmBack').click();await wait(300);
    void step.run({rivalryId:rid,managerRole:'playerOne',season:2,confirmedAtMs:Date.parse('2026-11-05T00:00:00Z')},io);
    const again=await new Promise((resolve,reject)=>{const t1=realNow();const tick=()=>{const s=document.getElementById('cmStage');if(s&&s!==stage&&s.style.visibility!=='hidden')return resolve(s);if(realNow()-t1>8000)return reject(new Error('stage did not show again'));setTimeout(tick,50);};tick();});
    await wait(300);const q2=sel=>again.querySelector(sel),side2=s=>q2(`.cmChoice[data-kind="shot"][data-side="${s}"]`);
    out.after={L:side2('L').disabled,M:side2('M').disabled,R:side2('R').disabled,lock:q2('.cmLock').disabled,pressed:[...again.querySelectorAll('.cmChoice[data-kind="shot"][aria-pressed="true"]')].map(b=>b.dataset.side)};
    side2('R').click();q2('.cmLock').click();await wait(5500);
  }
  // BACK TO SHOWDOWN HOME, then Chamber Men opened again: the new screen.
  const reopen=async(confirmedAtMs=Date.parse('2026-11-05T00:00:00Z'),back=true)=>{
    if(back){q('.cmBack').click();await wait(300);}
    void step.run({rivalryId:rid,managerRole:'playerOne',season:2,confirmedAtMs},io);
    return new Promise((resolve,reject)=>{const t1=realNow();const tick=()=>{const s=document.getElementById('cmStage');if(s&&s!==stage&&s.style.visibility!=='hidden')return resolve(s);if(realNow()-t1>8000)return reject(new Error('stage did not show again'));setTimeout(tick,50);};tick();});
  };
  if(name==='crossed'){
    // Neither manager has sent kick 7. LOCK IN on a dead line: the plain update queues, the transaction fails 4 s later. Nik's
    // letter then lands (revision + 1), and when the line comes back the queued update is refused for the revision.
    H.failNext=1;side('L').click();q('.cmLock').click();const t0=realNow();
    while(!H.failed&&realNow()-t0<6000)await wait(20);out.failed=H.failed;await wait(300);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(500);H.refusePlain();await wait(12500);Object.assign(out,view());
  }
  if(name==='stalled'){
    // Nik locked in 20 s ago (the Rules now take only '-'); the phone thinks it is 40 s earlier, so its clock runs and LOCK IN
    // sends 'L'. Every plain update hangs (stalled write stream); transactions reach the server.
    H.lateRule=true;side('L').click();q('.cmLock').click();await wait(16000);Object.assign(out,view());
  }
  if(name==='reopen-check'){
    // The phone slept (its server time 30 s behind) and comes back on Chamber Men; the check takes 6 s. BACK and Chamber Men
    // again at once; Nik locks in on the new screen before the check lands.
    H.skew=30000;H.resync=()=>new Promise(r=>setTimeout(()=>{H.skew=0;r();},6000));const t0=realNow();
    document.dispatchEvent(new Event('visibilitychange'));await wait(100);
    const again=await reopen();await wait(200);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(7500-(realNow()-t0));
    out.status=again.querySelector('.cmStatus').textContent;out.clock=again.querySelector('.cmClock').textContent;
  }
  if(name==='inflight'){
    // LOCK IN on a dead line, then BACK and Chamber Men again while the plain update still waits (inside its 4 s).
    H.failNext=1;side('L').click();q('.cmLock').click();await wait(500);
    const again=await reopen();await wait(300);const q2=sel=>again.querySelector(sel),side2=s=>q2(`.cmChoice[data-kind="shot"][data-side="${s}"]`);
    out.after={L:side2('L').disabled,M:side2('M').disabled,R:side2('R').disabled,lock:q2('.cmLock').disabled,pressed:[...again.querySelectorAll('.cmChoice[data-kind="shot"][aria-pressed="true"]')].map(b=>b.dataset.side)};
    side2('R').click();q2('.cmLock').click();await wait(6500);
  }
  const sides=root=>{const g=s=>root.querySelector(`.cmChoice[data-kind="shot"][data-side="${s}"]`);return {L:g('L').disabled,M:g('M').disabled,R:g('R').disabled,lock:root.querySelector('.cmLock').disabled,pressed:[...root.querySelectorAll('.cmChoice[data-kind="shot"][aria-pressed="true"]')].map(b=>b.dataset.side)};};
  if(name==='late-locked'){
    // Nik locked in 12 s ago. LOCK IN on a dead line: the plain update hangs, the transaction fails 4 s later (16 s). The clock
    // is past 0:00; its next try, with the line back, is past 16.6 s.
    H.lateRule=true;H.failNext=1;side('L').click();q('.cmLock').click();await wait(11000);Object.assign(out,view());
  }
  if(name==='showdown-ok'||name==='showdown-failing'){
    // LOCK IN, then BACK before the screen moves on (Z6: the server takes the letter at 0.8 s; Z7: the plain hangs and the
    // transaction fails, offline). The Showdown is ended; a new one (a later confirmation) reaches season 2, kick 7 again.
    if(name==='showdown-failing')H.failNext=1;
    side('L').click();q('.cmLock').click();await wait(200);q('.cmBack').click();await wait(name==='showdown-ok'?1500:5000);
    H.doc=mk('LRMMRL','RLLMRRM');
    const again=await reopen(Date.parse('2026-11-30T00:00:00Z'),false);await wait(400);out.after=sides(again);
  }
  if(name==='three-checks'){
    // The phone slept (30 s behind). Return 1's check takes 6 s and corrects the time; return 2's check fails at once (offline).
    // BACK and Chamber Men again; Nik locks in on the new screen.
    let calls=0;H.skew=30000;H.resync=()=>{calls+=1;return calls===1?new Promise(r=>setTimeout(()=>{H.skew=0;r();},6000)):Promise.reject(Object.assign(new Error('offline'),{code:'unavailable'}));};
    const t0=realNow();document.dispatchEvent(new Event('visibilitychange'));await wait(300);document.dispatchEvent(new Event('visibilitychange'));await wait(300);
    const again=await reopen();await wait(200);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(7500-(realNow()-t0));
    out.status=again.querySelector('.cmStatus').textContent;out.clock=again.querySelector('.cmClock').textContent;
  }
  if(name==='wake-home'){
    // BACK to Showdown Home; the phone sleeps there (30 s behind) and wakes. Nik locked in 20 s ago: the Rules take only '-'.
    // Chamber Men again: its server time check (0.3 s) comes first, then the clock from the corrected time.
    q('.cmBack').click();await wait(300);
    let vis='visible';Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>vis});
    vis='hidden';document.dispatchEvent(new Event('visibilitychange'));H.skew=30000;await wait(200);
    vis='visible';document.dispatchEvent(new Event('visibilitychange'));
    let calls=0;H.resync=()=>{calls+=1;return new Promise(r=>setTimeout(()=>{H.skew=0;r();},300));};
    H.doc=mk('LRMMRL','RLLMRRM',realNow()-20000);
    const again=await reopen(undefined,false);await wait(2000);
    out.checks=calls;out.status=again.querySelector('.cmStatus').textContent;
  }
  if(name==='hidden-open'){
    // BACK to Home; the page is hidden; Chamber Men opens and is left while it is still hidden (its quick check lands). The phone
    // sleeps on (30 s behind) and wakes on Home. Nik locked in 20 s ago. Chamber Men again.
    q('.cmBack').click();await wait(300);
    let vis='visible';Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>vis});
    vis='hidden';document.dispatchEvent(new Event('visibilitychange'));H.resync=()=>new Promise(r=>setTimeout(r,100));
    const hidden=await reopen(undefined,false);await wait(400);hidden.querySelector('.cmBack').click();await wait(300);
    H.skew=30000;vis='visible';document.dispatchEvent(new Event('visibilitychange'));
    let calls=0;H.resync=()=>{calls+=1;return new Promise(r=>setTimeout(()=>{H.skew=0;r();},300));};
    H.doc=mk('LRMMRL','RLLMRRM',realNow()-20000);
    const again=await reopen(undefined,false);await wait(2000);
    out.checks=calls;out.status=again.querySelector('.cmStatus').textContent;
  }
  if(name==='dead-check'){
    // A return whose check never answers; BACK; Chamber Men again 16 s later and Nik locks in: the clock is set at once.
    H.resync=()=>new Promise(()=>{});document.dispatchEvent(new Event('visibilitychange'));await wait(300);
    q('.cmBack').click();await wait(16000);
    const again=await reopen(undefined,false);await wait(300);
    H.doc=mk('LRMMRL','RLLMRRM');H.cb(snap(false,H.doc));await wait(600);
    out.clock=again.querySelector('.cmClock').textContent;
  }
  if(name==='healthy'){side('L').click();q('.cmLock').click();await wait(4000);Object.assign(out,view());}
  out.writes=H.writes;out.updateCalls=H.updateCalls;out.txReads=H.txReads;out.refused=H.refused;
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
    const results=await Promise.all(['resync-late','pending','held','healthy','two-returns','late-held','reopen','crossed','stalled','reopen-check','inflight','late-locked','showdown-ok','showdown-failing','three-checks','wake-home','dead-check','hidden-open'].map(run));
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
    {const r=by['two-returns'];assert.deepEqual(r.writes,[],'no instant "-" when an older return\'s check corrects the time');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=7&&left<=10,`the kick gets its clock again from the corrected time (${r.clock})`);}
    ok('Y1','FY2-01: two returns inside one slow check: the check that corrects the time sets the clock again; no instant "-"');
    {const r=by['late-held'];assert.equal(r.failed,1,'the transaction failed with the plain update queued');
      assert.deepEqual(r.writes,['LRMMRL-'],`once the queued update is refused the hold ends and the clock's "-" goes (refused late letters: ${r.refused})`);}
    ok('Y2','FY2-02: a held letter is let go once its queued update is answered; a stale time never keeps the kick stuck');
    {const r=by.reopen;assert.equal(r.failed,1);
      assert.deepEqual(r.after,{L:true,M:true,R:true,lock:false,pressed:['L']},'opened again, the side is still held on the queued letter');
      assert.deepEqual(r.writes,['LRMMRLL'],'LOCK IN sends the queued letter, never another side');}
    ok('Y3','FY2-03: BACK and Chamber Men opened again keep the held letter while its update is queued');
    {const r=by.crossed;assert.equal(r.failed,1,'the transaction failed with the plain update queued');
      assert.deepEqual(r.writes,['LRMMRLL'],'the locked letter goes at 0:00 after its queued update was refused, never "-"');}
    ok('Z1','FZ1-01: a queued update refused because the rival\'s letter crossed it: the clock still sends the locked letter');
    {const r=by.stalled;assert.deepEqual(r.writes,['LRMMRL-'],'the late letter is refused once, then the clock\'s "-" goes');
      assert.equal(r.refused,2,'one refused round (the transaction and its one retry), no loop');}
    ok('Z2','FZ1-03: a late letter refused by the server while its plain update hangs: one refused round, then "-"');
    {const r=by['reopen-check'];assert.deepEqual(r.writes,[],'no instant "-" once the first screen\'s check corrects the time');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=6&&left<=10,`the kick's clock comes from the corrected time (${r.clock})`);}
    ok('Z3','FZ1-02: a screen opened again while the return\'s time check is on its way follows it; no instant "-"');
    {const r=by.inflight;assert.deepEqual(r.after,{L:true,M:true,R:true,lock:false,pressed:['L']},'opened again mid-send, the side is already locked');
      assert.deepEqual(r.writes,['LRMMRLL'],'LOCK IN sends the locked letter, never another side');}
    ok('Z4','FZ1-04: a screen opened again while the first send is on its way keeps that letter locked');
    {const r=by['late-locked'];assert.deepEqual(r.writes,['LRMMRL-'],'the locked letter, late by the phone\'s own time, goes as "-"');assert.equal(r.refused,0,'never refused, never stuck');
      assert.match(r.status,/ran out of time/);}
    ok('Z5','FZ2 P1 question: a locked letter the phone sees as late is sent as "-" (no stuck 0:00)');
    {const r=by['showdown-ok'];assert.deepEqual(r.writes,['LRMMRLL'],'the first Showdown\'s letter went in');
      assert.deepEqual(r.after,{L:false,M:false,R:false,lock:true,pressed:[]},'the new Showdown\'s kick is open');}
    ok('Z6','FZ2-02: the lock ends when the server takes the letter; a new Showdown never inherits it');
    {const r=by['showdown-failing'];assert.deepEqual(r.after,{L:false,M:false,R:false,lock:true,pressed:[]},'a new Showdown is another key');}
    ok('Z7','FZ2-02: a lock still failing belongs to its Showdown only');
    {const r=by['three-checks'];assert.deepEqual(r.writes,[],'no instant "-" when the older return\'s check corrects the time');
      const left=Number(/^0:(\d\d)$/.exec(r.clock)?.[1]);assert.ok(left>=6&&left<=10,`the clock comes from the corrected time (${r.clock})`);}
    ok('Z8','FZ2-01: a screen opened again follows every check still on its way, not only the newest');
    {const r=by['wake-home'];assert.equal(r.checks,1,'the screen checks the time once, before its clock');
      assert.deepEqual(r.writes,['LRMMRL-'],'on the corrected time the kick is already past the Rules\' limit: "-" goes, no clock on the stale time');}
    ok('Z9','FZ2-03: a wake with no screen up: the next screen checks the time first');
    {const r=by['dead-check'];assert.match(r.clock,/^0:\d\d$/,`the clock is set at once (${r.clock})`);}
    {const r=by['hidden-open'];assert.equal(r.checks,1,'the screen after the wake checks the time once, before its clock');
      assert.deepEqual(r.writes,['LRMMRL-'],'on the corrected time the kick is past the Rules\' limit: "-" goes, no clock on the stale time');}
    ok('Z11','FZ3-01: a screen opened and left while hidden never hides the wake from the next screen');
    ok('Z10','FZ2-04: a check that never answers is let go; later screens do not wait on it');
  }finally{
    if(browser)await browser.close();
    server.kill();
  }
  console.log(`PASS r100 FX2 Chamber Men sends (${checks} checks)`);
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});

"use strict";
// r101 P3 fixes (after-3.0 list, /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md), Prime Pack guesses
// (js/iconGuessStep.js). Each check fails on 36785b5 (the r101 tip before these fixes).
//   G1 FR5-03: two tabs of the SAME manager on one phone guess at the same moment. Their transactions overlapped: tab B's write
//      landed between tab A's read and A's commit, A's commit was refused for the conflict, and A's retry read the chip count it
//      meant to write and took it as its own landed write (the W12 shortcut), so one wrong guess was forgiven. Now one guess at a
//      time per browser (Web Locks): both guesses spend a chip. Without Web Locks a guess goes as before.
//   G2 FR5-04: a wrong guess's answer that arrives after the rival's winning snapshot (the server took the wrong guess first,
//      the answer came late) no longer steps the screen back to the older record or puts a "wrong" toast over the result.
//   G3 r101 hunt H4-02: the rival's WRONG guess (a newer record, no result) reaches the screen before this manager's own wrong
//      guess's answer. The older record is still skipped, but the answer is not: the page gets its "Not him." (G2's skip went too far).
// Two-devices-of-one-manager (PP-01) stays on the after-3.0 list: it needs per-guess evidence on the record (a Rules change).
const assert=require("node:assert/strict");
const path=require("node:path");
let checks=0;const ok=(id,label)=>{checks+=1;console.log(`ok ${checks} ${id} ${label}`);};

global.window=globalThis;
const Icons=require("../../data/icons.js");
globalThis.CareerModeIcons=globalThis.CareerModeIcons||Icons;
const Guess=require("../../js/iconGuess.js");globalThis.CareerModeIconGuess=Guess;
const Names=require("../../js/iconNames.js");globalThis.CareerModeIconNames=globalThis.CareerModeIconNames||Names;
const RID=`pair_${"7".repeat(64)}`;
const ts=ms=>({toMillis:()=>ms});
const flush=async(n=12)=>{for(let i=0;i<n;i+=1)await new Promise(resolve=>setImmediate(resolve));};
const STEP=path.join(__dirname,"../../js/iconGuessStep.js");
// A fresh copy of the module: a tab of its own (its own guess order and memory).
function freshStep(){delete require.cache[require.resolve(STEP)];return require(STEP);}
// A browser's Web Locks, shared by the tabs of one site (as tests/contracts/r100-b6-join-speed-contracts.cjs): one holder per
// name, the rest queue; a signal abort drops a queued ask.
function webLocks(){
  const held=new Map();
  return {request(name,options,callback){
    return new Promise((resolve,reject)=>{
      const queue=held.get(name)||[];held.set(name,queue);
      const entry={start(){Promise.resolve().then(callback).then(resolve,reject).finally(()=>{queue.shift();if(queue[0])queue[0].start();});}};
      options?.signal?.addEventListener?.("abort",()=>{const at=queue.indexOf(entry);if(at>0){queue.splice(at,1);reject(Object.assign(new Error("aborted"),{name:"AbortError"}));}});
      queue.push(entry);if(queue.length===1)entry.start();
    });
  }};
}
function setNavigator(value){Object.defineProperty(globalThis,"navigator",{value,configurable:true,writable:true});}

// G1: one round record behind an SDK with Firestore's optimistic transactions: a commit whose read is no longer current is
// refused before it lands and the body runs again on the record as it is now.
async function g1(){
  const T=1_900_000_000_000,later=T+4000;
  const ctx={rivalryId:RID,managerRole:"playerOne",season:1,confirmedAtMs:T};
  function world(){
    let data={schemaVersion:1,objectType:"sharedPrimePackRound",rivalryId:RID,seasonNumber:1,arrived:{playerOne:ts(T),playerTwo:ts(later)},chipsUsed:{playerOne:0,playerTwo:0},namedBy:null,revision:2,updatedAt:ts(later)};
    let version=0,hold=null;const commits=[];
    const sdk={doc:()=>({path:"round"}),serverTimestamp:()=>ts(later+6000),
      runTransaction:async(_db,body)=>{
        for(let attempt=1;attempt<=5;attempt+=1){
          const seen=version;let pending=null;
          const result=await body({get:async()=>({exists:()=>true,data:()=>data}),update:(_ref,patch)=>{pending=patch;}});
          if(hold){const gate=hold;hold=null;await gate;}
          if(!pending)return result;
          if(version!==seen)continue;
          const next={...data,chipsUsed:{...data.chipsUsed}};for(const [k,v] of Object.entries(pending)){if(k.startsWith("chipsUsed."))next.chipsUsed[k.slice(10)]=v;else next[k]=v;}
          data=next;version+=1;commits.push(pending);return result;
        }
        throw Object.assign(new Error("gave up"),{code:"aborted"});
      }};
    const io=()=>({firestore:{},sdk,rivalryId:RID,sessionId:"s",deviceId:"d",now:()=>later+6000});
    return {io,get data(){return data;},commits,holdNextCommit(){let open;hold=new Promise(resolve=>{open=resolve;});return ()=>open();}};
  }
  // Two tabs of Daniel's phone, both wrong, at the same moment: tab A's commit waits on the line while tab B guesses.
  async function race(){
    const w=world(),tabA=freshStep(),tabB=freshStep();
    const release=w.holdNextCommit();
    const a=tabA.guessInTurn(w.io(),ctx,false);await flush();
    const b=tabB.guessInTurn(w.io(),ctx,false);await flush();
    release();const [ra,rb]=await Promise.all([a,b]);
    return {w,ra,rb};
  }
  setNavigator({locks:webLocks()});
  {const {w,ra,rb}=await race();
   assert.equal(ra.ok,true);assert.equal(rb.ok,true);
   assert.deepEqual(w.data.chipsUsed,{playerOne:2,playerTwo:0},"two wrong guesses from two tabs spend two chips (none forgiven)");
   assert.equal(w.commits.length,2,"each guess is written once");}
  // Without Web Locks (an older browser) a guess still goes, once.
  setNavigator({});
  {const w=world(),tab=freshStep();const r=await tab.guessInTurn(w.io(),ctx,false);
   assert.equal(r.ok,true);assert.deepEqual(w.data.chipsUsed,{playerOne:1,playerTwo:0},"without Web Locks a guess spends one chip as before");}
  ok("G1","FR5-03: two tabs of one manager guessing at once each spend a chip (one guess at a time per browser)");
}

// G2: the step itself on a fake page (as tests/contracts/r87-prime-pack-f13-contracts.cjs), a fake record and a fake clock.
const realSetTimeout=globalThis.setTimeout,realSetInterval=globalThis.setInterval,realClearInterval=globalThis.clearInterval,realClearTimeout=globalThis.clearTimeout,realNow=Date.now;
function harness(){
  const timers=[];let wall=1_900_000_000_000;
  globalThis.setTimeout=(fn,ms)=>{const t={fn,at:wall+ms,done:false};timers.push(t);return t;};
  globalThis.setInterval=(fn,ms)=>{const t={fn,every:ms,next:wall+ms,interval:true,done:false};timers.push(t);return t;};
  globalThis.clearInterval=t=>{if(t)t.done=true;};globalThis.clearTimeout=t=>{if(t)t.done=true;};
  Date.now=()=>wall;
  const advance=async ms=>{const until=wall+ms;for(;;){await flush(4);const due=timers.filter(t=>!t.done&&(t.interval?t.next:t.at)<=until).sort((a,b)=>(a.interval?a.next:a.at)-(b.interval?b.next:b.at))[0];if(!due)break;wall=due.interval?due.next:due.at;if(due.interval)due.next+=due.every;else due.done=true;due.fn();await flush(4);}wall=until;await flush();};
  const created=[],docListeners={},winListeners={};
  const el=tag=>{const node={tag,id:"",className:"",textContent:"",hidden:false,type:"",style:{},children:[],attached:false,listeners:{},
    setAttribute(){},append(...c){for(const child of c){this.children.push(child);child.parent=this;}},remove(){this.attached=false;},
    addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);},click(){for(const f of this.listeners.click||[])f();},focus(){},
    querySelector(){return this.children.flatMap(function walk(n){return [n,...n.children.flatMap(walk)];}).find(n=>n.tag==="button")||null;}};
    if(tag==="iframe")node.contentWindow={posts:[],postMessage(msg){this.posts.push(msg);}};
    created.push(node);return node;};
  const attach=node=>{node.attached=true;for(const c of node.children)attach(c);};
  const document={visibilityState:"visible",createElement:el,body:{append(...c){for(const n of c)attach(n);}},
    getElementById:id=>created.find(n=>n.attached&&n.id===id)||null,
    addEventListener(t,f){(docListeners[t]=docListeners[t]||[]).push(f);},removeEventListener(t,f){docListeners[t]=(docListeners[t]||[]).filter(g=>g!==f);}};
  globalThis.document=document;
  globalThis.addEventListener=(t,f)=>{(winListeners[t]=winListeners[t]||[]).push(f);};
  globalThis.removeEventListener=(t,f)=>{winListeners[t]=(winListeners[t]||[]).filter(g=>g!==f);};
  globalThis.CareerModeRosterRouletteStep={close(){}};
  let stored=null,serverNow=wall;const listeners=[];const SERVER_TS={sentinel:"serverTimestamp"};
  const stamp=value=>value===SERVER_TS?ts(serverNow):value;
  const snapOf=()=>({exists:()=>stored!==null,data:()=>stored&&JSON.parse(JSON.stringify(stored,(k,v)=>v&&typeof v.toMillis==="function"?{__ms:v.toMillis()}:v),(k,v)=>v&&typeof v==="object"&&"__ms" in v?ts(v.__ms):v),metadata:{}});
  const notify=()=>{for(const l of listeners)if(!l.stopped)l.next(snapOf());};
  const write=data=>{stored=data;notify();};
  const sdk={doc:(_fs,...parts)=>parts.join("/"),serverTimestamp:()=>SERVER_TS,
    runTransaction:async(_fs,fn)=>{let pending=null;const tx={get:async()=>snapOf(),set:(_ref,data)=>{pending={set:data};},update:(_ref,data)=>{pending={update:data};}};
      const out=await fn(tx);
      if(pending&&pending.set){const d=JSON.parse(JSON.stringify(pending.set));d.arrived={playerOne:stamp(pending.set.arrived.playerOne),playerTwo:stamp(pending.set.arrived.playerTwo)};d.updatedAt=ts(serverNow);write(d);}
      if(pending&&pending.update){const d={...stored,arrived:{...stored.arrived},chipsUsed:{...stored.chipsUsed}};for(const [k,v] of Object.entries(pending.update)){const [a,b]=k.split(".");if(b)d[a][b]=stamp(v);else d[a]=stamp(v);}d.updatedAt=ts(serverNow);write(d);}
      return out;},
    onSnapshot:(_ref,_opts,next,error)=>{const l={next,error,stopped:false};listeners.push(l);if(stored!==null)Promise.resolve().then(()=>next(snapOf()));return ()=>{l.stopped=true;};}};
  const io={firestore:{},sdk,rivalryId:RID,sessionId:"s1",deviceId:"d1",now:()=>serverNow,resync:async()=>{}};
  const frame=()=>created.find(n=>n.tag==="iframe"&&n.attached);
  const fromPage=data=>{const f=frame();for(const l of winListeners.message||[])l({source:f.contentWindow,data});};
  const posts=()=>frame().contentWindow.posts;
  return {advance,io,fromPage,posts,get stored(){return stored;},set stored(v){write(v);},tick:ms=>{serverNow+=ms;wall+=0;}};
}
function restore(){globalThis.setTimeout=realSetTimeout;globalThis.setInterval=realSetInterval;globalThis.clearInterval=realClearInterval;globalThis.clearTimeout=realClearTimeout;Date.now=realNow;}

async function g2(){
  const ELIGIBLE_MS=Date.parse("2026-11-02T05:00:00Z")+3600000;
  const ctx={rivalryId:RID,managerRole:"playerOne",season:1,confirmedAtMs:Math.max(realNow(),ELIGIBLE_MS)};
  const Step=freshStep(),index=Names.defaultIndex(),answer=Step.round(ctx).answerId;
  const wrong=index.entries.find(e=>e.id!==answer&&Names.check(index,e.name,answer).status==="match"&&Names.check(index,e.name,answer).correct===false);
  assert.ok(wrong,"a wrong name to guess");
  const h=harness();
  try{
    const run=Step.run(ctx,h.io);await h.advance(50);
    h.fromPage({type:"cms-ig-ready"});await h.advance(50);
    // Nik arrives; the round starts 3 s after the later arrival.
    h.stored={...h.stored,arrived:{...h.stored.arrived,playerTwo:ts(h.io.now())},revision:h.stored.revision+1};
    h.tick(5000);await h.advance(500);
    // Daniel's wrong guess: the server takes it, but its answer reaches the phone late.
    const real=h.io.sdk.runTransaction;let open;const late=new Promise(resolve=>{open=resolve;});let armed=true;
    h.io.sdk.runTransaction=async(db,fn)=>{const out=await real(db,fn);if(armed&&out&&out.ok===true&&out.correct===false){armed=false;await late;}return out;};
    h.fromPage({type:"cms-ig-guess",text:wrong.name});await h.advance(50);
    assert.equal(h.stored.chipsUsed.playerOne,1,"the server took the wrong guess");
    // Then Nik names the icon; his winning snapshot reaches Daniel's screen before the wrong guess's answer.
    h.tick(1000);h.stored={...h.stored,chipsUsed:{...h.stored.chipsUsed,playerTwo:1},namedBy:"playerTwo",revision:h.stored.revision+1,updatedAt:ts(h.io.now())};
    await h.advance(250);
    const shownAt=h.posts().length;
    assert.ok(h.posts().some(p=>p.type==="cms-ig-result"),"Nik's win is shown");
    open();await h.advance(600);
    const after=h.posts().slice(shownAt);
    assert.deepEqual(after.filter(p=>p.type==="cms-ig-feedback").map(p=>p.kind),[],"no \"wrong\" toast over the result");
    assert.deepEqual(after.filter(p=>p.type==="cms-ig-reveal"||p.type==="cms-ig-waiting").length,0,"the screen never steps back into the round");
    h.fromPage({type:"cms-ig-continue"});await h.advance(50);
    assert.equal(await run,true,"CONTINUE leaves the shown result");
  }finally{restore();}
  ok("G2","FR5-04: a wrong guess's late answer never steps the screen back or toasts over the shown result");
}


// G3 (r101 hunt H4-02): both guesses wrong, the rival's lands second and its snapshot arrives first. The older record never
// steps the screen back, and this manager's own guess still gets its "Not him." answer.
async function g3(){
  const ELIGIBLE_MS=Date.parse("2026-11-02T05:00:00Z")+3600000;
  const ctx={rivalryId:RID,managerRole:"playerOne",season:1,confirmedAtMs:Math.max(realNow(),ELIGIBLE_MS)};
  const Step=freshStep(),index=Names.defaultIndex(),answer=Step.round(ctx).answerId;
  const wrong=index.entries.find(e=>e.id!==answer&&Names.check(index,e.name,answer).status==="match"&&Names.check(index,e.name,answer).correct===false);
  assert.ok(wrong,"a wrong name to guess");
  const h=harness();
  try{
    const run=Step.run(ctx,h.io);await h.advance(50);
    h.fromPage({type:"cms-ig-ready"});await h.advance(50);
    h.stored={...h.stored,arrived:{...h.stored.arrived,playerTwo:ts(h.io.now())},revision:h.stored.revision+1};
    h.tick(5000);await h.advance(500);
    const real=h.io.sdk.runTransaction;let open;const late=new Promise(resolve=>{open=resolve;});let armed=true;
    h.io.sdk.runTransaction=async(db,fn)=>{const out=await real(db,fn);if(armed&&out&&out.ok===true&&out.correct===false){armed=false;await late;}return out;};
    h.fromPage({type:"cms-ig-guess",text:wrong.name});await h.advance(50);
    assert.equal(h.stored.chipsUsed.playerOne,1,"the server took Daniel's wrong guess");
    // Nik's wrong guess lands after Daniel's (a newer revision, nobody named) and reaches Daniel's screen first.
    h.tick(1000);h.stored={...h.stored,chipsUsed:{...h.stored.chipsUsed,playerTwo:1},revision:h.stored.revision+1,updatedAt:ts(h.io.now())};
    await h.advance(250);
    const before=h.posts().length;
    assert.ok(!h.posts().some(p=>p.type==="cms-ig-result"),"no result: both guesses were wrong");
    open();await h.advance(600);
    const after=h.posts().slice(before);
    assert.deepEqual(after.filter(p=>p.type==="cms-ig-feedback").map(p=>p.kind),["wrong"],"Daniel's own guess gets its \"Not him.\"");
    assert.deepEqual(after.filter(p=>p.type==="cms-ig-chips").filter(p=>p.role==="playerTwo"&&p.count!==1),[],"the older record never takes Nik's spent token back");
    h.fromPage({type:"cms-ig-guess",text:wrong.name});await h.advance(600);
    assert.equal(h.stored.chipsUsed.playerOne,2,"the second guess goes: the page was not left waiting");
    run.catch(()=>{});
  }finally{restore();}
  ok("G3","H4-02: a wrong guess's late answer after the rival's newer wrong-guess record still says \"Not him.\" and never steps back");
}

(async()=>{
  await g1();await g2();await g3();
  console.log(`PASS r101 P3 Prime Pack contracts: ${checks} checks.`);
})().catch(error=>{restore();console.error(error);process.exit(1);});

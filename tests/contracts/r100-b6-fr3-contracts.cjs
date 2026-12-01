"use strict";
// r100 B6, Fable FR3 (Pairing and sign-in), verified on gameplay/r100 97ebbf98. Client-only fixes, no Rules change.
// FR3-01: Daniel's one last look at a code whose end is known used its 3-minute window up while his tab was hidden (or he was
//   on another screen), and marked the look used before its read answered; past the code's end no listener watches the
//   rivalry, so he sat on CODE EXPIRED after Nik had joined. Now the window runs only while a waiting screen is shown
//   (checked every 15 s with no read while it is not, for at most 30 min), and a read that fails is tried again in it.
// FR3-03: a listener wake that came while a refresh of Daniel's pair was running was dropped, and the timed checks then stood
//   down for up to the 30 s backstop. Now such a wake lets no timed check stand down: the next 4 s check reads.
//   (Remote Joining's side of FR3-03 is JS-16 in r100-b6-join-speed-contracts.cjs; FR3-02 is L7 in r100-live-tile-ended.)
// FR3-04 (not a bug, pinned): when the network drops during the JOIN tap's own fresh note read the note memo is wiped, but
//   the tap's resend already holds the note it was tapped for, and a second tap while offline goes to the offline gate
//   (Home's click handler), never to START or the paste-a-code box. The JOIN lands once when the network is back.
// Real modules (sparkPrivatePairing, persistentNikDanielPair, whichShowdownIsLive, onlinePlayerIdentity) on the Home JOIN
// fixture; only Firestore, storage, clock and the network are fakes.
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {world,MINUTE,INBOX,settle}=require("../support/home-join-window-fixture.cjs");
const PAIR_LINK="accounts/daniel/pairLinks/current";
const OFFLINE=()=>Object.assign(new Error("Failed to get document because the client is offline."),{code:"unavailable",name:"FirebaseError"});
const realPause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Bounded wait: the page's hashing (webcrypto) resolves on real time, so each step yields 10 ms of real time and moves the fake
// clock 100 ms; at most 300 steps (3 s real, 30 s on the page's clock).
async function until(w,ok,label){for(let i=0;i<300&&!ok();i++){await realPause(10);await w.advance(100);await settle();}assert.ok(ok(),`${label} (within 30 s)`);}
async function quiet(page){for(let i=0;i<200&&(page.pair.getState().busy||page.identity.getState().busy);i++)await settle();await settle();}
// Every transaction's reads pass through one hook (the test arms it for one path); the rest is the fixture's Firestore.
function hookReads(w){
  const real=w.sdk.runTransaction,hook={path:null,run:null};
  w.sdk.runTransaction=(db,fn)=>real(db,tx=>fn({...tx,get:async ref=>{if(hook.path&&ref.path===hook.path){const run=hook.run;hook.path=null;hook.run=null;return run(()=>tx.get(ref));}return tx.get(ref);}}));
  return (path,run)=>{hook.path=path;hook.run=run;};
}
// The network of a phone: every Firestore call fails "unavailable" while it is down; the browser's offline/online events fire.
function cutNetwork(w,page){
  const real=w.sdk.runTransaction;w.offline=false;
  w.sdk.runTransaction=async(...args)=>{if(w.offline)throw OFFLINE();return real(...args);};
  return {
    async down(){w.offline=true;page.s.navigator.onLine=false;page.s.dispatchEvent(new page.s.CustomEvent("offline"));await settle();},
    async up(){w.offline=false;page.s.navigator.onLine=true;page.s.dispatchEvent(new page.s.CustomEvent("online"));await settle();}
  };
}
// Daniel reloads (a fresh page of the same phone) and Nik's JOIN lands between his pair-link read and his code read: the
// reload sees "pending" with a closed code, so the poll's one last look is what takes him into the Showdown (r100 B6-11).
async function danielReloadsAsNikJoins(){
  const w=world(),rid=await w.start(),nik=w.page("nik");await nik.init();
  assert.equal(nik.label(),"JOIN DANIEL'S SHOWDOWN");
  const arm=hookReads(w);let joined=false;
  arm(`rivalries/${rid}/invites/${rid}`,async read=>{await nik.tap();joined=nik.pair.getState().connectionState==="active";return read();});
  const daniel=w.page("daniel");await daniel.init();
  await until(w,()=>{const s=daniel.pair.getState();return s.initialized===true&&s.busy!==true&&Boolean(s.connectionState);},"Daniel's reload settled its pair check");
  assert.equal(joined,true,"Nik's join came between Daniel's pair-link read and his code read");
  assert.equal(daniel.pair.getState().connectionState,"pending-pair","the reload itself still saw the code waiting");
  return {w,rid,nik,daniel,arm};
}
// A snapshot as Firestore gives it: what the document held when it was read (the fixture's own snapshot reads it later; its
// writes replace a document, so holding the read's object is enough).
const frozen=snapshot=>{const exists=snapshot.exists(),data=exists?snapshot.data():undefined;return {metadata:snapshot.metadata,exists:()=>exists,data:()=>data};};
const linkReads=(w,from)=>w.reads.slice(from).filter(path=>path===PAIR_LINK).length;

test("FR3-01a: Daniel's tab is hidden through the last look's window: shown again later, he still goes on into the Showdown, once",async()=>{
  const {w,rid,daniel}=await danielReloadsAsNikJoins();
  await daniel.visibility(false);const from=w.reads.length;
  await w.advance(5*MINUTE);
  assert.equal(linkReads(w,from),0,"hidden: the look reads nothing");
  assert.notEqual(daniel.pair.getState().connectionState,"active");
  await daniel.visibility(true);
  await until(w,()=>daniel.pair.getState().connectionState==="active"&&daniel.entered===1,"shown again, the one last look finds Nik's join");await quiet(daniel);
  assert.equal(daniel.pair.getState().rivalryId,rid);assert.equal(daniel.entered,1,"Daniel goes on into the Showdown once");
  const after=w.reads.length;await w.advance(10*MINUTE);
  assert.equal(linkReads(w,after),0,"no waiting poll is left running");
});

test("FR3-01b: Daniel is on another screen through the window: back on Home he still goes on; a look kept hidden stops after 30 min",async()=>{
  const {w,daniel}=await danielReloadsAsNikJoins();
  await daniel.screen("settings");await w.advance(4*MINUTE);
  assert.notEqual(daniel.pair.getState().connectionState,"active");
  await daniel.screen("mainMenu");
  await until(w,()=>daniel.pair.getState().connectionState==="active"&&daniel.entered===1,"back on Home, the last look finds Nik's join");
  // A look never shown is let go 30 min after it came due (FX4-02; here the reload, the code already closed): no timer runs for good.
  const g=await danielReloadsAsNikJoins();
  await g.daniel.visibility(false);await g.w.advance(31*MINUTE);
  const from=g.w.reads.length;await g.daniel.visibility(true);await g.w.advance(2*MINUTE);await quiet(g.daniel);
  assert.equal(linkReads(g.w,from),0,"30 min after it came due the look is used up (no read when shown)");
  assert.equal(g.daniel.entered,0);
});

// FX4-02 (Fable FX4, a): the page that made the code counted the 30 min from when it began waiting, so the look was used up
// about 14 min after the code ended: Daniel, back 35 min after making it (Nik joined meanwhile), sat on CODE EXPIRED.
test("FX4-02: Daniel's own page hides through Nik's join and the code's end: back 35 min after making it, he still goes on, once",async()=>{
  const w=world(),daniel=w.page("daniel");await daniel.init();
  const waiting=await daniel.pair.startPairing({managerRole:"playerOne"});assert.equal(waiting.connectionState,"pending-pair",waiting.message);
  await daniel.visibility(false);
  const nik=w.page("nik");await nik.init();assert.equal(nik.label(),"JOIN DANIEL'S SHOWDOWN");await nik.tap();
  assert.equal(nik.pair.getState().connectionState,"active","Nik joined while Daniel's tab was hidden");
  await w.advance(35*MINUTE);
  assert.notEqual(daniel.pair.getState().connectionState,"active","hidden, Daniel's page has not read the join");
  await daniel.visibility(true);
  await until(w,()=>daniel.pair.getState().connectionState==="active"&&daniel.entered===1,"shown again, the one last look finds Nik's join");await quiet(daniel);
  assert.equal(daniel.pair.getState().rivalryId,waiting.rivalryId);assert.equal(daniel.entered,1,"Daniel goes on into the Showdown once");
});

test("FR3-01c: the last look's read fails once: the next check in its window reads again and Daniel goes on, once",async()=>{
  const {w,rid,daniel,arm}=await danielReloadsAsNikJoins();
  let failed=0;arm(PAIR_LINK,async()=>{failed++;throw OFFLINE();});
  await until(w,()=>failed===1,"the last look's first read failed");
  await until(w,()=>daniel.pair.getState().connectionState==="active"&&daniel.entered===1,"the look is tried again and finds Nik's join");await quiet(daniel);
  assert.equal(daniel.pair.getState().rivalryId,rid);assert.equal(daniel.entered,1);
  const after=w.reads.length;await w.advance(10*MINUTE);assert.equal(linkReads(w,after),0,"then nothing more is read");
});

// FR3-03, pair side: in this fixture a refresh's reads are served the listener's fresh copy, so the dropped wake cannot be
// staged end to end here; the rule is pinned on the code (Remote Joining's side runs end to end in JS-16).
test("FR3-03 (pair side, pinned): a woken check that a running refresh skips lets no timed check stand down",()=>{
  const source=require("node:fs").readFileSync(require("node:path").resolve(__dirname,"../../js/persistentNikDanielPair.js"),"utf8");
  const tick=source.slice(source.indexOf("const standDown=!woken&&"),source.indexOf("pairWaitCheckedAt=Date.now();",source.indexOf("const standDown=!woken&&")));
  // FX4-03: any wake clears it (also one skipped because the waiting screen is not shown); a wake that reads stamps it again.
  assert.match(tick,/if\(woken\)pairWaitCheckedAt=0;/,"a skipped wake clears the stand-down clock");
  assert.ok(tick.indexOf("pairWaitCheckedAt=0")<tick.indexOf("if(key&&!standDown&&!state.busy&&!pairInitializePromise"),"before the check that the refresh skips");
});

test("FR3-04 (not a bug, pinned): the network drops during the JOIN tap's own note read; a second tap offline opens the offline sign-in gate (no paste box) and the JOIN lands once",async()=>{
  const w=world(),rid=await w.start(),nik=w.page("nik");await nik.init();
  assert.equal(nik.label(),"JOIN DANIEL'S SHOWDOWN");assert.equal(nik.pair.getJoinNoteState().note?.rivalryId,rid);
  const net=cutNetwork(w,nik),arm=hookReads(w);let cut=false;
  arm(INBOX,async()=>{cut=true;await net.down();throw OFFLINE();});
  await nik.tap();
  assert.equal(cut,true,"the network dropped during the tap's own note read");assert.equal(nik.fallbacks,0,"no paste-a-code box");
  assert.equal(nik.identity.getState().status,"offline","the offline event leaves the player not ready");
  // A real second tap while offline: the tile's click only (Home's click handler sends it to the offline gate, never to START).
  const identity=nik.identity;let started=0;nik.identity={openStart:async()=>{started++;}};
  try{await nik.tap();}finally{nik.identity=identity;}
  assert.equal(nik.fallbacks,0,"a second tap while offline opens no paste box either");assert.equal(nik.redeems,0);
  assert.equal(nik.label(),"JOIN DANIEL'S SHOWDOWN","Home still offers the JOIN");
  await net.up();await w.advance(10*1000);await quiet(nik);
  assert.equal(nik.pair.getState().connectionState,"active","the JOIN lands by itself once the network is back");
  assert.equal(nik.pair.getState().rivalryId,rid);assert.equal(nik.redeems,1,"exactly one join");assert.equal(nik.entered,1);
  assert.equal(nik.fallbacks,0);
});

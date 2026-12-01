"use strict";
// r101 P3 fixes (after-3.0 list, /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md), Daniel's waiting code (Home JOIN):
//   W1 FY3-02: the cap used the look up and cleared the timer with no redraw, so a page hidden past it still showed the code as
//      waiting. Now one more 15 s check (no read) redraws it as expired, and then nothing more runs. Fails on 36785b5.
//   (FR3-01b-P3 no longer reproduces: #1684 FX4-02 counts the 30 min from when the look came due, the code's end, so the page
//   that made the code keeps the full 30 min; pinned by FX4-02 in r100-b6-fr3-contracts.cjs.)
// Real modules (sparkPrivatePairing, persistentNikDanielPair, whichShowdownIsLive, onlinePlayerIdentity) on the Home JOIN
// fixture; only Firestore, storage, clock and the network are fakes.
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {world,MINUTE,settle}=require("../support/home-join-window-fixture.cjs");
const PAIR_LINK="accounts/daniel/pairLinks/current";
const realPause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(w,ok,label){for(let i=0;i<300&&!ok();i++){await realPause(10);await w.advance(100);await settle();}assert.ok(ok(),`${label} (within 30 s)`);}
function hookReads(w){
  const real=w.sdk.runTransaction,hook={path:null,run:null};
  w.sdk.runTransaction=(db,fn)=>real(db,tx=>fn({...tx,get:async ref=>{if(hook.path&&ref.path===hook.path){const run=hook.run;hook.path=null;hook.run=null;return run(()=>tx.get(ref));}return tx.get(ref);}}));
  return (path,run)=>{hook.path=path;hook.run=run;};
}
// As r100-b6-fr3: Daniel reloads and Nik's JOIN lands between his pair-link read and his code read, so the poll's one last look
// is what takes him into the Showdown.
async function danielReloadsAsNikJoins(){
  const w=world(),rid=await w.start(),nik=w.page("nik");await nik.init();
  assert.equal(nik.label(),"JOIN DANIEL'S SHOWDOWN");
  const arm=hookReads(w);let joined=false;
  arm(`rivalries/${rid}/invites/${rid}`,async read=>{await nik.tap();joined=nik.pair.getState().connectionState==="active";return read();});
  const daniel=w.page("daniel");await daniel.init();
  await until(w,()=>{const s=daniel.pair.getState();return s.initialized===true&&s.busy!==true&&Boolean(s.connectionState);},"Daniel's reload settled its pair check");
  assert.equal(joined,true,"Nik's join came between Daniel's pair-link read and his code read");
  assert.equal(daniel.pair.getState().connectionState,"pending-pair","the reload itself still saw the code waiting");
  return {w,rid,nik,daniel};
}
const linkReads=(w,from)=>w.reads.slice(from).filter(path=>path===PAIR_LINK).length;

test("W1 (FY3-02): a page hidden past the cap redraws the code as expired once, with no read, and then stops",async()=>{
  const {w,daniel}=await danielReloadsAsNikJoins();
  await daniel.visibility(false);
  await w.advance(29*MINUTE);
  let redraws=0;const off=daniel.pair.subscribe(()=>{redraws++;});
  const from=w.reads.length;
  await w.advance(2*MINUTE);
  assert.equal(linkReads(w,from),0,"hidden: nothing read");
  assert.ok(redraws>=1,"once the look is used up, the waiting code is drawn again (as expired) while still hidden");
  const settled=redraws;await w.advance(30*MINUTE);
  assert.equal(redraws,settled,"then nothing more runs");assert.equal(linkReads(w,from),0);
  off?.();
});

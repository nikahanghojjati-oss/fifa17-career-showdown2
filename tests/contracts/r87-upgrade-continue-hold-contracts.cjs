"use strict";
// r87 upgrade (R4): a Showdown that was live on 1.9.10 must keep going after the 2.0.0 update. #1164 (F1) holds a phone on
// the last accepted season's results when its "continued into" note (cms.seasonContinued.v1:<rivalry>) is behind the
// server. 1.9.10 never wrote that note, so without this guard every upgraded phone was sent back to Season 1's results
// instead of the season-2 transfer (CE2PG upgrade run, bisected to 76e60a1b). The hold now applies only when this phone has a note,
// and 2.0.0 writes season 1's note as soon as it sees a Showdown with nothing accepted, so 2.0.0 Showdowns keep F1 exactly.
// Run: node tests/contracts/r87-upgrade-continue-hold-contracts.cjs
const assert=require("node:assert/strict");
const path=require("node:path");
const store=new Map();
globalThis.readStorageValue=key=>store.has(key)?store.get(key):null;
globalThis.writeStorageValue=(key,value)=>{store.set(key,String(value));};
const api=require(path.resolve(__dirname,"../../js/productionSharedMultiSeasonProgression.js"));
const hold=api.upgradeHold;
const R="pair_"+"a".repeat(64),R2="pair_"+"b".repeat(64);
let passed=0;
function test(name,fn){store.clear();fn();passed+=1;console.log(`ok ${name}`);}

test("UH1 the progression module exposes its upgrade-hold decision",()=>{
  assert.ok(hold&&typeof hold.holds==="function"&&typeof hold.note==="function","upgradeHold.holds/note missing: the hold cannot tell a 1.9.10 Showdown from a 2.0.0 one");
});
test("UH2 a Showdown carried over from 1.9.10 (no note) is never held: CONTINUE SHOWDOWN goes on to the next season",()=>{
  for(const [accepted,total] of [[1,3],[2,3],[1,10],[5,10],[9,10]])assert.equal(hold.holds(R,accepted,total,false),false,`held at ${accepted}/${total} with no note`);
});
test("UH3 a 2.0.0 Showdown notes season 1 while nothing is accepted, and keeps F1's hold after season 1 is accepted",()=>{
  hold.note(R,0);assert.equal(hold.continuedInto(R),1);
  assert.equal(hold.holds(R,1,3,false),true,"accepted season 1 but never tapped CONTINUE: must reopen its results");
  hold.markContinued(R,2);assert.equal(hold.holds(R,1,3,false),false);
  assert.equal(hold.holds(R,2,3,false),true);hold.markContinued(R,3);assert.equal(hold.holds(R,2,3,false),false);
});
test("UH4 the note is per Showdown pairing; a phone that first sees a later season notes that live season (r101 H1-02)",()=>{
  hold.note(R,0);hold.note(R2,1);hold.note(R2,2);
  // r101 hunt H1-02 (pre-launch: no 1.9.10 Showdown is left to protect): a swapped or fresh browser that first sees season 1
  // accepted is in season 2. Season 1 (never seen here) is not held; season 2, finished on this phone, keeps F1's hold.
  assert.equal(hold.continuedInto(R2),2,"noted on first sight, never moved by a later note");assert.equal(hold.holds(R2,1,3,false),false);
  assert.equal(hold.holds(R2,2,3,false),true,"the season this phone finished keeps its review after a reload");assert.equal(hold.holds(R,1,3,false),true);
  hold.markContinued(R2,3);assert.equal(hold.holds(R2,2,3,false),false,"CONTINUE moves it on as before");
  store.clear();hold.note(R2,3);assert.equal(hold.continuedInto(R2),4);hold.note(R2,10);assert.equal(hold.continuedInto(R2),4,"a finished ten-season Showdown writes nothing more");
});
test("UH4b a device whose note is behind the accepted count (the manager played on elsewhere) is moved to the live season (r101 Fable FC2-02)",()=>{
  // Opened once on a Chromebook in season 3 (accepted 2: note 3); seasons 3-5 played on the phone; Chromebook opened at accepted 5.
  hold.note(R,2);assert.equal(hold.continuedInto(R),3);
  hold.note(R,5);assert.equal(hold.continuedInto(R),6,"a stale note is moved to the live season like a missing one");
  assert.equal(hold.holds(R,5,10,false),false,"no old review and no second CONTINUE on the device that did not play it");
  // F1's own hold is untouched: this device finished season 6 (note 6) and was reloaded before CONTINUE.
  hold.note(R,6);assert.equal(hold.continuedInto(R),6,"into===accepted is F1's hold, never moved");assert.equal(hold.holds(R,6,10,false),true);
  // A season-1 note left behind (the old 3.0 case) is moved on too.
  store.clear();hold.note(R2,0);hold.note(R2,4);assert.equal(hold.continuedInto(R2),5);assert.equal(hold.holds(R2,4,10,false),false);
});
test("UH5 a 1.9.10 Showdown upgraded during season 1 behaves like a 2.0.0 one",()=>{
  hold.note(R,0);assert.equal(hold.holds(R,1,5,false),true);
});
test("UH6 the final season and a closed Showdown are never held (F1's own limits stay)",()=>{
  hold.note(R,0);assert.equal(hold.holds(R,3,3,false),false);assert.equal(hold.holds(R,1,3,true),false);assert.equal(hold.holds(R,0,3,false),false);
});
console.log(`r87 upgrade continue-hold contracts: ${passed} passed`);

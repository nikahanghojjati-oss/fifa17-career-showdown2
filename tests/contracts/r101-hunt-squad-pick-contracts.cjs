'use strict';
// r101 hunt H2-01 (Fable H2, verified at gameplay/r101 832607b0): two men of one name kept in one Transfer War window, the
// roulette shoots one. The hit names him by name and window only, so js/squadSheetStep.js sqsShotPids reads that season's
// locked "pre" document (the board both phones spun on) to name the exact man. A FAILED read of it was taken as "no document":
// the chain then fell back to the engine's own rule, and a phone holding only a later locked document rebuilt it with the
// wrong man gone (the shot man back, his namesake away). Now a failed read fails the screen into TRY AGAIN (reason READ), like
// every other read on this path; a document that is truly absent still leaves it to the engine's rule. No new read.
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.join(__dirname,'../..'),get=p=>require(path.join(root,p));
const S=get('js/squadSheet.js'),Step=get('js/squadSheetStep.js');
let checks=0;const ok=(id,label)=>{checks+=1;console.log(`ok ${checks} ${id} ${label}`);};
const RID=`pair_${'a'.repeat(64)}`;
const ev=(rows,hit)=>Step.events({verdicts:{playerOne:rows,playerTwo:[]},hits:{playerOne:hit||{fired:false}}},'playerOne');
const all=p=>[...p.xi,...p.bench,...p.reserves].filter(Boolean);
const men=(p,name)=>all(p).filter(x=>x.name===name).map(x=>x.id);
const docOf=sheet=>({...S.toDoc(sheet),rivalryId:RID,role:'playerOne'});
const row=(slot,name,overall,position,playerId)=>({slot,name,overall,position,release:false,...(playerId?{playerId}:{})});
const T='M. Dembélé',club='Crotone',A=row(1,T,85,'CM',162240),B=row(2,T,85,'CM',211591);

(async()=>{
  // The board: the manager swapped the two namesakes, so the automatic chain stands them the other way round (as r94 N4).
  const events=[null,ev([A,B])];
  let pre=S.replay({club,special:null,season:2,stage:'pre',events,docs:{}}).proposal;
  const slots=pre.xi.map((p,i)=>p&&p.name===T?i:-1).filter(i=>i>=0);assert.equal(slots.length,2,'both start');
  pre=S.swap(pre,{zone:'xi',index:slots[0]},{zone:'xi',index:slots[1]}).sheet;
  const preDoc=docOf(pre),hit={fired:true,hitName:T,hitNumber:null,hitSlot:slots[0],hitSignedSeason:1,version:'v'};
  assert.equal(pre.xi[slots[0]].id,'s|m. dembele#211591','the shot man is the ST-id man');
  const withPid=events.concat([ev([],{...hit,pid:211591})]),noPid=events.concat([ev([],hit)]);
  const post=S.replay({club,special:null,season:2,stage:'post',events:withPid,docs:{'2_pre':preDoc}}).proposal;
  assert.deepEqual(men(post,T),['s|m. dembele'],'the man the roulette hit is out');
  const postDoc=docOf(post);
  // Why it matters: a phone holding only the season 2 "post" document rebuilds it right with the board's pick, wrong without.
  const reload=pick=>S.replay({club,special:null,season:2,stage:'post',events:pick?withPid:noPid,docs:{'2_post':postDoc}}).sheet;
  assert.deepEqual(men(reload(true),T),['s|m. dembele'],'with the pick: the same squad');
  assert.deepEqual(men(reload(false),T),['s|m. dembele#211591'],'without it: the shot man is back and his namesake is gone');
  const next=pick=>S.replay({club,special:null,season:3,stage:'pre',events:(pick?withPid:noPid).concat([null]),docs:{'2_post':postDoc}}).proposal;
  assert.deepEqual(men(next(false),T),['s|m. dembele#211591'],'and the next screen proposes the wrong man (create-only once locked)');
  ok('H2-01a','without the board\'s pick a phone holding only a later document rebuilds the squad with the wrong namesake gone');

  // The step: season 3 "pre", this phone keeps no copy of the season 2 "pre" document.
  const results={1:{ok:true,verdicts:{playerOne:[A,B],playerTwo:[]},hits:{playerOne:{fired:false},playerTwo:{fired:false}}},
    2:{ok:true,verdicts:{playerOne:[],playerTwo:[]},hits:{playerOne:hit,playerTwo:{fired:false}}}};
  const ctx={rivalryId:RID,managerRole:'playerOne',season:3,stage:'pre',clubs:{playerOne:club,playerTwo:'Arsenal'},special:null,verdicts:async k=>results[k]};
  const io=answer=>{const asked=[];return {asked,rivalryId:RID,firestore:{},sdk:{doc:(_db,...parts)=>parts.join('/'),runTransaction:async(_db,fn)=>{
    return fn({get:async ref=>{asked.push(ref);const out=answer(ref);if(out instanceof Error)throw out;return {exists:()=>out!==null,data:()=>out};}});}}};};
  const preRef=`rivalries/${RID}/squadSheets/season_2_pre_playerOne`;
  {const w=io(ref=>{if(ref===preRef)return Object.assign(new Error('Connection failed.'),{code:'unavailable'});return null;});
    const h=await Step.history(ctx,w);
    assert.deepEqual(w.asked,[preRef],'one read of the shot season\'s locked board');
    assert.equal(h.ok,false,'a failed read of the board is not "no document": the screen does not build on a guess');
    assert.equal(h.reason,'READ','it is the TRY AGAIN of a failed read');assert.equal(h.error?.code,'unavailable');}
  {const w=io(ref=>ref===preRef?preDoc:null);const h=await Step.history(ctx,w);
    assert.equal(h.ok,true);assert.equal(h.results[2].hits.playerOne.pid,211591,'the board names the exact man');}
  {const w=io(()=>null);const h=await Step.history(ctx,w);
    assert.equal(h.ok,true,'a document that is truly absent still builds');assert.equal('pid' in h.results[2].hits.playerOne,false,'the engine\'s own rule then');}
  {const w=io(()=>null);const h=await Step.history({...ctx,season:1},w);assert.equal(h.ok,true);assert.deepEqual(w.asked,[],'no namesake shot before: no read');}
  ok('H2-01b','a failed read of the shot season\'s board is TRY AGAIN (READ); a read board names the man; an absent one keeps the engine\'s rule; no extra read');
  console.log(`PASS r101 hunt squad pick contracts: ${checks} checks.`);
})().catch(error=>{console.error(error);process.exit(1);});

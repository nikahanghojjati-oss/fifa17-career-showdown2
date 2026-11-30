"use strict";
// Phoenix 3.0 Fable FR6-03 (B3 verify, 2026-11-30). A season whose spin mark lost its outcome (a bare mark: the mark is there,
// the shot is not; js/sparkSharedTransferChallenge.js reads it as null) left LOCK MY SIGNINGS with no shot bar for that
// season, so the man the roulette shot could be signed again, while the squad step replays that shot (js/squadSheetStep.js
// sqsHistory, "spin mark lost its outcome") and keeps him out. LOCK now asks the very same replay (pstcSquadReplayHits).
//   FR1 a bare mark this season: the replayed shot is barred; a whole outcome asks no replay (nothing more read)
//   FR2 a bare mark in an earlier season: replayed for that season only, barred too
//   FR3 a replay that cannot run (no squad step, no special draw, no provider, no answer, a throw): LOCK refuses with the
//       TRY AGAIN words, never a lock accepted unchecked
//   FR4 the wiring: pstcLoadBlocked asks pstcReplayMissingHits after the hits load, the replay is the squad step's own, and
//       its own board read can replay earlier lost shots (ctx.replayHits, as pstcSquadFirst wires it; Codex P2 on #1676)
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ROOT=path.resolve(__dirname,"../..");
const FILE=path.join(ROOT,"js/productionSharedTransferChallenge.js");
const source=fs.readFileSync(FILE,"utf8");
const Real=require(path.join(ROOT,"js/sparkSharedTransferChallenge.js"));
let checks=0;const ok=(id,label)=>{checks+=1;console.log(`ok ${checks} ${id} ${label}`);};

const ID=`pair_${"e".repeat(64)}`;
const safe={fired:false,hitName:null,hitNumber:null,hitSlot:null,hitSignedSeason:null,version:"v"};
const shot=(name,slot,signed=null)=>({fired:true,hitName:name,hitNumber:null,hitSlot:slot,hitSignedSeason:signed,version:"replay"});
const V={1:{playerOne:[{slot:1,name:"Kept Mid",overall:78,position:"CM",release:false}],playerTwo:[]},2:{playerOne:[],playerTwo:[]}};

const marker='  return Object.freeze({contractVersion:1,feature:"ssjr-production-shared-transfer-challenge"';
assert.equal(source.split(marker).length,2,"one injection point");
// The module's own code in a sandbox; the squad-step seams are stubbed (the replay itself is the squad step's, covered by
// tests/contracts/r91-squad-sheet-contracts.cjs), so this pins that LOCK asks it and uses its answer.
function sandbox({hits,replay,steps=true,special={playerOne:null,playerTwo:null},provided=true,seasonNumber=3}){
  const store=new Map(),asked=[],wired=[];
  const provider={gets:0,rouletteEligible:Real.rouletteEligible,outcomeValid:v=>Boolean(v&&typeof v.fired==="boolean"&&typeof v.version==="string"),
    async readRouletteSeason(o){provider.gets+=o.verdicts===false?1:3;return o.verdicts===false?{ok:true,hits:hits[o.seasonNumber]}:{ok:true,verdicts:V[o.seasonNumber],hits:hits[o.seasonNumber]};},
    read(){},startWindow(){},requestEndWindow(){},advanceExpiredWindow(){},lockGuesses(){},lockSignings(){}};
  const ctx={console,Date,Promise,Map,Set,JSON,Math,Object,Array,String,Number,Boolean,Error,setTimeout,clearTimeout,
    document:{getElementById:()=>null,querySelector:()=>null},
    currentShowdown:{managers:{playerOne:"Daniel",playerTwo:"Nik"},clubs:{playerOne:"Arsenal",playerTwo:"Chelsea"},totalRounds:5},
    readStorageValue:k=>store.has(k)?store.get(k):null,writeStorageValue:(k,v)=>{store.set(k,v);},
    CareerModeProductionSharedShowdownSetup:{refresh(){},getState:()=>({rivalryId:ID,setupUpdatedAtMs:Date.parse("2026-11-29T10:00:00Z"),managerRole:"playerOne"})},
    CareerModeProductionSharedCareerStart:{refresh(){},getState:()=>null},CareerModeSharedTransferChallenge:{},CareerModeSparkSharedTransferChallenge:provider,
    CareerModeProductionFirebaseRuntime:{ensureAccountServices:async()=>({ok:true,auth:{currentUser:{uid:"u"}},firestore:{},firestoreSdk:{getDoc(){}}})},
    __stub:{asked,wired,replay,steps,special,provided}};
  ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
  const inject=`  pstcSquadSteps=async()=>__stub.steps?{step:{applies:()=>true},rr:{}}:null;
  pstcSquadSpecial=async()=>__stub.special==="none"?undefined:__stub.special;
  pstcProviderOptions=async()=>__stub.provided?{options:{firestore:{},firebaseSdk:{},rivalryId:"${ID}",sessionId:"s",deviceId:"d"}}:null;
  pstcSquadReplayHits=async(request,ctx,io,steps,at,k)=>{__stub.asked.push(k);__stub.wired.push(typeof ctx.replayHits==="function"&&ctx.replayHits.length===1);return __stub.replay(k);};
  globalThis.__lr={load:pstcLoadBlocked,use:(p,v)=>{provider=p;view=v;}};
`;
  vm.runInContext(source.replace(marker,inject+marker),ctx,{filename:"productionSharedTransferChallenge.js"});
  ctx.__lr.use(provider,{managerRole:"playerOne",rivalryId:ID,seasonNumber});
  return {lr:ctx.__lr,provider,asked,wired,request:{key:`${ID}|${seasonNumber}|k`,rivalryId:ID,seasonNumber}};
}
const refusesTryAgain=e=>e&&e.code==="TRANSFER_ROULETTE_CHECK_FAILED"&&/tap LOCK again/.test(e.message);

(async()=>{
  {
    // This season's mark is bare for Daniel: the replay names the man it shot (a club player) and LOCK bars him.
    const hits={1:{playerOne:safe,playerTwo:safe},2:{playerOne:safe,playerTwo:safe},3:{playerOne:null,playerTwo:safe}};
    const {lr,asked,wired,request}=sandbox({hits,replay:k=>({playerOne:shot("T. Walcott",7),playerTwo:safe})});
    const blocked=await lr.load(request,"playerOne");
    assert.deepEqual(asked,[3],"replayed for that season only");
    assert.deepEqual(wired,[true],"the replay's own board read can replay earlier lost shots (ctx.replayHits, Codex P2 on #1676)");
    assert.equal(blocked.get("t. walcott")?.reason,"shot","the replayed shot is barred, as the squad step keeps him out");
    assert.equal(blocked.get("t. walcott")?.season,3);
    // A whole outcome everywhere: no replay asked, nothing more read than before.
    const whole={...hits,3:{playerOne:safe,playerTwo:safe}};
    const w=sandbox({hits:whole,replay:()=>{throw new Error("must not replay");}});
    const none=await w.lr.load(w.request,"playerOne");assert.deepEqual(w.asked,[]);assert.equal(none.size,0);
    assert.equal(w.provider.gets,7,"3 gets per earlier season + this season's record, as before");
    ok("FR1","a bare mark this season: its replayed shot is barred; a whole outcome asks no replay");
  }
  {
    // Season 1's mark is bare for Daniel and its replay shot his kept signing "Kept Mid" (signed in season 1 window).
    const hits={1:{playerOne:null,playerTwo:safe},2:{playerOne:safe,playerTwo:safe},3:{playerOne:safe,playerTwo:safe}};
    const {lr,asked,request}=sandbox({hits,replay:k=>k===1?{playerOne:shot("Kept Mid",12,1),playerTwo:safe}:null});
    const blocked=await lr.load(request,"playerOne");
    assert.deepEqual(asked,[1]);assert.equal(blocked.get("kept mid")?.reason,"shot");assert.equal(blocked.get("kept mid")?.season,1);
    // The rival's bare mark is not this LOCK's business (LOCK bars his own board only): nothing replayed for it.
    const rival={1:{playerOne:safe,playerTwo:null},2:{playerOne:safe,playerTwo:safe},3:{playerOne:safe,playerTwo:null}};
    const r=sandbox({hits:rival,replay:()=>{throw new Error("must not replay");}});await r.lr.load(r.request,"playerOne");assert.deepEqual(r.asked,[]);
    ok("FR2","a bare mark in an earlier season is replayed for that season only and barred; the rival's is left alone");
  }
  {
    const hits={1:{playerOne:safe,playerTwo:safe},2:{playerOne:safe,playerTwo:safe},3:{playerOne:null,playerTwo:safe}};
    const cases=[
      ["no answer",{replay:()=>null}],
      ["an answer without his turn",{replay:()=>({playerOne:null,playerTwo:safe})}],
      ["a throw",{replay:()=>{throw new Error("offline");}}],
      ["no squad step",{steps:false,replay:()=>({playerOne:safe,playerTwo:safe})}],
      ["no special draw",{special:"none",replay:()=>({playerOne:safe,playerTwo:safe})}],
      ["no provider",{provided:false,replay:()=>({playerOne:safe,playerTwo:safe})}]];
    for(const [label,opts] of cases){
      const {lr,request}=sandbox({hits,...opts});
      await assert.rejects(lr.load(request,"playerOne"),refusesTryAgain,`${label} must refuse`);
    }
    ok("FR3","a replay that cannot run refuses LOCK with the TRY AGAIN words, never accepts unchecked");
  }
  {
    const fn=source.slice(source.indexOf("async function pstcLoadBlocked("),source.indexOf("function pstcBlockedNow("));
    assert.match(fn,/hits\[request\.seasonNumber\]=await pstcCurrentHits\(request,role\);\n\s*await pstcReplayMissingHits\(request,role,hits\);\n\s*return pstcRouletteBlocked\(earlier,hits,request\.seasonNumber,role\);/);
    assert.match(fn,/replayed=await pstcSquadReplayHits\(request,ctx,io,steps,confirmedAtMs,k\)/,"the squad step's own replay");
    assert.match(fn,/ctx\.replayHits=k=>pstcSquadReplayHits\(request,ctx,io,steps,confirmedAtMs,k\);/,"wired as pstcSquadFirst wires it");
    assert.equal((source.match(/ctx\.replayHits=k=>pstcSquadReplayHits\(request,ctx,io,steps,confirmedAtMs,k\);/g)||[]).length,3,"the same wiring in all three callers");
    // Why the wiring: season k's boards run the earlier seasons' history, which replays a lost shot through ctx.replayHits.
    assert.match(fs.readFileSync(path.join(ROOT,"js/squadSheetStep.js"),"utf8"),/const pre=\{\.\.\.ctx,stage:"pre"\},history=await sqsHistory\(pre,io\);/);
    assert.match(fs.readFileSync(path.join(ROOT,"js/squadSheetStep.js"),"utf8"),/replayed=typeof ctx\.replayHits==="function"\?await ctx\.replayHits\(k\):null;/);
    // The squad step replays the same seasons the same way (its "spin mark lost its outcome" path).
    assert.match(fs.readFileSync(path.join(ROOT,"js/squadSheetStep.js"),"utf8"),/const missing=ROLES\.filter\(role=>!result\.hits\|\|!result\.hits\[role\]\);/);
    // The provider still reads a bare mark as null (what this answers).
    assert.match(fs.readFileSync(path.join(ROOT,"js/sparkSharedTransferChallenge.js"),"utf8"),/entries\[item\]&&entries\[item\]!==true\?entries\[item\]:null/);
    assert.doesNotMatch(fn,/onSnapshot|getDocs|setInterval/);
    ok("FR4","LOCK asks the squad step's own replay for a season with a bare mark; no listener or query");
  }
  console.log(`PASS r100 FR6 LOCK replay contracts: ${checks} checks.`);
})().catch(error=>{console.error(error);process.exit(1);});

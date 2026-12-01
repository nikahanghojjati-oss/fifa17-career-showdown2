# Fable 5.2 fix check FC2: A failed squad board read is TRY AGAIN, not a wrong board; "Not him." kept; tap notes keep their role; a swapped phone keeps the season hold (H2-01, H4-02, H1-01, H1-02)

You are an independent red-team reviewer checking a FIX. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 6 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo), each on his own phone or Chromebook, sharing one Firebase Firestore database (Spark free tier: every read counts; the Firestore cache is memory-only). Google popup sign-in, remembered on the device; permanent pairing (Daniel's code, Nik's JOIN).
- Each season, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette -> Prime Pack -> Transfer War -> Season Results (private until both publish) -> the ONE shared Season Commit -> next season, or Terminal Close and Final Winner. END SHOWDOWN ends early (never counts). Equal points = DRAW.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is dimmed or covered; one phone never invents the other's action; private values never show early; no new confirm dialogs, warnings or extra taps.
- "Phoenix" (3.0.0): no FAIR, NORMAL-PLAY sequence may break a Showdown: reloads, killed tabs, offline, sleep, a swapped phone, two tabs, clock jumps, a listener stream that dies silently, a service-worker update of this build.

## Threat model
- **Out of scope:** a modified app, the console, hand-made requests, a third person, "an attacker"; old saves, old versions, mixed versions and upgrade paths (pre-launch: both phones run this build). The one finished Arsenal v Burnley Showdown in History must keep its numbers.
- **In scope:** anything the two managers can hit in normal play on the real app.

## Your job
Fable 5.2 found the bug(s) below (in the read-only r101 hunts H1-H4 at gameplay/r101 832607b0); an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the squad board rebuild and its namesakes (R94-04), Transfer War verdicts, Prime Pack points and its one-answer rule, LOCK & CONFIRM SEASON / CONFIRM SEASON tap memory (resend at most once), CONTINUE and the next season, reads per season.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FC2-01, FC2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r101 at 832607b0 (the first update after 3.0.0 Phoenix, which is live on main).
- PR #1692 "r101: fix the confirmed hunt findings (Terminal Close, squad pick, updates, Prime Pack, P3s)", head `5e9861f68c4c9179ac54c50518064b3731e4bd93`, into `gameplay/r101`.
  (Also changes tests only, not shown: tests/contracts/r100-tap-memory-wiring-contracts.cjs, tests/contracts/r101-hunt-squad-pick-contracts.cjs, tests/contracts/r101-hunt-steady-clock-contracts.cjs, tests/contracts/r101-hunt-update-reload-contracts.cjs, tests/contracts/r101-p3-prime-pack-contracts.cjs, tests/contracts/r83-terminal-close-replacement-contracts.cjs, tests/contracts/r87-upgrade-continue-hold-contracts.cjs, tests/contracts/r94-namesake-signings-contracts.cjs, tests/pos20-registry/r101-hunt-squad-pick-contracts.json, tests/pos20-registry/r101-hunt-steady-clock-contracts.json, tests/pos20-registry/r101-hunt-update-reload-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| H4-02 | P2/P3 UNSURE | REAL, P3 | js/iconGuessStep.js:399 (#1691 FR5-04) returned before posting "wrong" when a newer record was already shown. Replayed: Daniel's wrong guess answer arrives after Nik's newer wrong-guess record: no feedback at all. The page (visual-assets/v10_1/icon-guess/index.html:556 setChips) clears its pending lock on the token-count drop, so the second guess was never blocked; only "Not him." was lost. | Only the record is skipped, the answer is posted. Contract G3 in r101-p3-prime-pack-contracts. |
| H2-01 | P1 by effect UNSURE | REAL, P2 (rare: two same-name signings in one window + the roulette shot one + a failed read) | js/squadSheetStep.js:207/:227 took a failed read of the shot season's locked "pre" board as "no document". Proven with the engine (r94 N4 board): a phone holding only the season-k "post" document then rebuilds it with the shot man back and his namesake gone, and proposes the next screen that way (create-only once locked). | A failed read returns READ (TRY AGAIN, like every other read on that path); an absent document still uses the engine's rule; no new read. Contract r101-hunt-squad-pick (a/b); r94 N4 pin updated. |
| H1-01 | P3 UNSURE | REAL, P3 | CONFIRM SEASON / LOCK & CONFIRM are enabled during a check (psscDisable(ui.action,busy)); a tap queued behind a failing full check: the failure sets view=null, the tap's finally psscTapClear took the role from view, so the note stayed and a later page replayed a tap whose failure was shown. | psscTapScope falls back to the Setup role. Contract W8 in r100-tap-memory-wiring. |
| H1-02 | P3 | REAL, P3 | productionSharedMultiSeasonProgression.js:63 noted only at accepted 0 (the r87 1.9.10 upgrade guard): a phone first seeing a later season never got a note, so the season it finished there lost F1's hold after a reload. | Pre-launch: a phone with no note notes the live season (accepted+1). r87 UH4 rewritten to the new rule (UH2 kept). |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1692 DIFF: js/iconGuessStep.js (+3 -1)
```diff
@@ -394,9 +394,11 @@
             if(check.correct)return readBack();
             // r101 FR5-04: a wrong guess's answer that comes after a newer record (the rival's winning guess) never steps the
             // screen back, and once the result is shown no "wrong" toast goes over it. Season points never came from here.
+            // r101 H4-02: a newer record already on screen (the rival's wrong guess, delivered first) still gets this guess's
+            // "Not him.": only the older record is skipped, never the answer.
             if(finished||resultShown)return;
             const revision=Number(next.revision);
-            if(Number.isFinite(revision)){if(revision<seenRevision)return;seenRevision=revision;}
+            if(Number.isFinite(revision)){if(revision<seenRevision)return igsPost(frame,"cms-ig-feedback",{kind:"wrong"});seenRevision=revision;}
             record=next.record;igsPost(frame,"cms-ig-feedback",{kind:"wrong"});render();
           },error=>{root.CareerModeFirestoreBudget?.noteError?.(error);igsPost(frame,"cms-ig-feedback",{kind:/permission/.test(String(error&&error.code))?"late":"error"});});
         }else if(m.type==="cms-ig-continue"){
```

## PR #1692 DIFF: js/productionSharedMultiSeasonProgression.js (+4 -1)
```diff
@@ -60,7 +60,10 @@
   // there, and with no note they would be sent back to the last season's results after the 2.0.0 update. So the hold applies
   // only where this phone has a note. 2.0.0 notes season 1 the moment it sees a Showdown with no season accepted yet,
   // so every Showdown played on 2.0.0 keeps F1's hold exactly. Storage only, no read.
-  function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);}
+  // r101 hunt H1-02 (pre-launch, no 1.9.10 Showdowns left): a phone that first sees a Showdown in a later season (a swapped or
+  // fresh browser) notes that live season, so the season it finishes there keeps F1's hold (its review, CONTINUE and Gazette
+  // after a reload) like every other phone.
+  function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);else if(Number.isInteger(accepted)&&accepted>=1&&accepted<10&&pmspContinuedInto(rivalryId)===0)pmspMarkContinued(rivalryId,accepted+1);}
   // r100 H2-1: the last authoritative view this phone read, for Standings after an app reopen (js/seasonFinalV10.js shows it
   // only after one read proves no later season was accepted). One key: the newest Showdown's view replaces the one before, and
   // a copy naming another Showdown is never used. Written only when the view changes (not on every 15 s poll). Storage only, no read.
```

## PR #1692 DIFF: js/productionSharedSeasonCommit.js (+3 -1)
```diff
@@ -196,7 +196,9 @@
   // Loaded beside the other dependencies, never waited for by a tap: without it every tap works exactly as before.
   let tapMemoryLoading=null;
   function psscTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=psscLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>psscTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
-  function psscTapScope(kind,request,role=view?.managerRole){return request&&PSSC_TAP_STEP[kind]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSSC_TAP_STEP[kind],role}:null;}
+  // r101 hunt H1-01: a failed full check drops the view while a tap waits behind it; that tap's answer must still clear its note,
+  // so the role falls back to this phone's Setup role (never replayed on a later page after its failure was shown).
+  function psscTapScope(kind,request,given){const role=given||view?.managerRole||psscSetupState()?.managerRole;return request&&PSSC_TAP_STEP[kind]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSSC_TAP_STEP[kind],role}:null;}
   function psscTapNote(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.note?.(scope,{operationId:psscRandomOperationId().replace(/^season_commit_op_/,"tap_")});}catch(_error){}}
   function psscTapClear(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.clear?.(scope);}catch(_error){}}
   // Codex #1592: LOCK & CONFIRM SEASON is one tap with two writes, so its note stays open until his own acknowledgement is there.
```

## PR #1692 DIFF: js/squadSheetStep.js (+9 -4)
```diff
@@ -203,11 +203,15 @@
       if(!hit||hit.fired!==true||typeof hit.hitName!=="string"||!isInt(hit.hitSlot)||!isInt(hit.hitSignedSeason)||hit.hitSignedSeason>k)continue;
       const win=results[hit.hitSignedSeason],rows=win&&win.verdicts&&win.verdicts[role];
       if(!S.namesakesIn(rows,hit.hitName))continue;
+      // r101 hunt H2-01: a failed read is not a missing document. Without the board's pick a phone holding only a later
+      // document rebuilds it with the other namesake gone, so a failed read fails the screen into TRY AGAIN, as every other
+      // read on this path does. A document that is truly absent still leaves it to the engine's own rule.
       let data=sqsKept(sqsPointKey(ctx,role,k,"pre"))||null;
-      if(!data&&io){const read=await sqsGet(io,ctx,role,k,"pre",true);data=read.ok?read.data:null;}
+      if(!data&&io){const read=await sqsGet(io,ctx,role,k,"pre",true);if(!read.ok)return {ok:false,error:read.error};data=read.data;}
       const pid=data?S.docShotPid(data,hit):null;
       if(pid!==null)results[k]={...result,hits:{...result.hits,[role]:{...hit,pid}}};
     }
+    return {ok:true};
   }
   async function sqsHistory(ctx,io){
     const last=ctx.stage==="post"?ctx.season:ctx.season-1,results=[null];
@@ -224,7 +228,8 @@
       }
       results.push(result);
     }
-    try{await sqsShotPids(ctx,io,results);}catch(_error){}// (never holds up a screen: the engine's own rule then)
+    let picks={ok:true};try{picks=await sqsShotPids(ctx,io,results)||{ok:true};}catch(_error){}// (an engine fault never holds up a screen: the engine's own rule then)
+    if(!picks.ok)return {ok:false,reason:"READ",error:picks.error};
     return {ok:true,results};
   }
   // The screens before (season, stage), latest first.
@@ -427,7 +432,7 @@
       else if(ended())return false;
       else{
         const history=await sqsHistory(ctx,io);
-        const built=ended()?null:history.ok?await sqsBuild(ctx,io,ctx.managerRole,history):{ok:false,reason:history.reason==="SHOT"?"SHOT":"VERDICTS",season:history.season};
+        const built=ended()?null:history.ok?await sqsBuild(ctx,io,ctx.managerRole,history):{ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",season:history.season,error:history.error};
         if(ended())return false;
         if(!built.ok)answer={retry:true,text:sqsReadText(built),error:built.error};
         // After the Transfer War nobody waits for anyone: a squad already locked (on another device) is simply kept.
@@ -460,7 +465,7 @@
     const memo=boardsMemo.get(`${ctx.rivalryId}|${ctx.season}`);if(memo)return {ok:true,sheets:memo};
     if(!await sqsEnsure())return {ok:false,reason:"NOT_LOADED"};
     const pre={...ctx,stage:"pre"},history=await sqsHistory(pre,io);
-    if(!history.ok)return {ok:false,reason:history.reason==="SHOT"?"SHOT":"VERDICTS"};
+    if(!history.ok)return {ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",...(history.error?{error:history.error}:{})};
     const sheets={};
     for(const role of ROLES){
       const read=await sqsGet(io,pre,role,ctx.season,"pre",false);
```

## PR #1692 FILE AT HEAD 5e9861f6: js/iconGuessStep.js (433 lines in total), the functions around each change and their callers
### lines 303-425
```javascript
303:   // One screen session: "continue", "back", or an error object.
304:   function igsPlay(ctx,io,{index,pick,guess}){
305:     return new Promise(resolve=>{
306:       const me=ctx.managerRole,other=igsOther(me);
307:       const {frame,back}=igsStage();
308:       // resultShown: the result on screen as "winner:points" (or "draw:0"); it follows the server's record, so a winner that
309:       // lands after a shown draw (the Rules' 2 s slack) replaces it (Fable F12-03).
310:       let seenRevision=-Infinity,record=null,ready=false,stop=null,timer=null,shownBeat=-2,finished=false,resultShown="",sentChips={playerOne:null,playerTwo:null};
311:       // After this phone's right guess: the round record as the server stamped it (its updatedAt gives the stage and points).
312:       const readBack=()=>io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(igsRef(io,ctx.season));return snap.exists()?snap.data():null;}).then(data=>onData(data),()=>{});
313:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.removeEventListener("message",onMessage);igsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
314:       const endNow=()=>end("ended");playEnd=endNow;
315:       // Away while the other manager has not arrived: withdraw (igsLeave); back on screen: arrive again.
316:       // rejoinedAt: when this phone last sent its arrival again (Fable F13-02), at most once every REJOIN_MS.
317:       let away=false,rejoinedAt=-Infinity;
318:       const leave=()=>igsPresence(()=>igsLeave(io,ctx)).catch(error=>{root.CareerModeFirestoreBudget?.noteError?.(error);});
319:       const closeRoulette=()=>{try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
320:       // Fable F13-03: back on screen after a lock, the phone's clock may have stood still: take a fresh server time and send
321:       // the current stage and chips again, so the page never shows stage 2 while the server scores stage 3.
322:       const resend=()=>{shownBeat=-2;sentChips={playerOne:null,playerTwo:null};render();};
323:       // Sol r5 R5-01: hidden before this phone has seen the round record (its first arrival may still be on its way) counts as
324:       // away too. The withdraw runs on the presence chain, after that arrival, and an arrival that lands while hidden is
325:       // withdrawn when its record arrives (onData), so the other manager can never start the round alone.
326:       const onVisibility=()=>{
327:         if(finished)return;
328:         if(igsDoc().visibilityState==="hidden"){if(ready&&(record?!record.winner&&record.arrived[other]===null:true)){away=true;leave();}return;}
329:         resend();
330:         Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{if(!finished)resend();});
331:         if(away){away=false;rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
332:       };
333:       // Fable F13-01: a fault withdraws this manager's arrival (if the other has not arrived), so nobody plays alone for 4.
334:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);closeRoulette();if(ready&&!(record&&record.arrived[other]!==null))leave();end(error||{code:"PRIME_PACK_FAILED"});};
335:       const render=()=>{
336:         if(!ready||!record||finished)return;
337:         let now;try{now=io.now();}catch(error){return fail(error);}
338:         const out=guess.outcome(record,now);if(!out)return;
339:         for(const role of ROLES){if(sentChips[role]!==out.chips[role]){sentChips[role]=out.chips[role];igsPost(frame,"cms-ig-chips",{role,count:out.chips[role]});}}
340:         if(out.state==="won"||out.state==="draw"){
341:           const points=out.winner?guess.points(record)[out.winner]:0,shown=`${out.winner||"draw"}:${points}`;
342:           if(resultShown!==shown&&!(out.state==="draw"&&resultShown)){
343:             resultShown=shown;back.hidden=true;
344:             igsPost(frame,"cms-ig-result",{winner:out.winner||"draw",points});
345:             if(out.winner)for(const role of ROLES)wonMemo.set(igsKey({...ctx,managerRole:role}),role===out.winner?points:0);
346:           }
347:           return;
348:         }
349:         if(out.state==="waiting"){
350:           // Fable F13-02: BACK always shows while waiting. This phone is on screen but its arrival is missing (a withdraw that
351:           // landed late, a lost write): it arrives again, at most once every REJOIN_MS.
352:           const waitingFor=record.arrived[other]===null?other:me;back.hidden=false;
353:           if(record.arrived[me]===null&&!away&&igsDoc().visibilityState!=="hidden"&&Date.now()-rejoinedAt>=REJOIN_MS){rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
354:           if(shownBeat!==-1){shownBeat=-1;igsPost(frame,"cms-ig-waiting",{role:waitingFor});}
355:           return;
356:         }
357:         back.hidden=false;
358:         const at=guess.beatAt(guess.startMs(record),now);
359:         if(at.phase==="waiting"){if(shownBeat!==-1.5){shownBeat=-1.5;igsPost(frame,"cms-ig-waiting",{role:null});}return;}
360:         if(at.beat!==shownBeat){shownBeat=at.beat;igsPost(frame,"cms-ig-reveal",{index:at.beat,phase:at.phase,remainingMs:at.stageMsLeft,revealMsLeft:at.phase==="reveal"?at.msLeft:0});}
361:       };
362:       const onData=data=>{
363:         if(finished)return;
364:         const next=igsRecord(data,ctx.season);
365:         if(!next)return;
366:         // Phoenix W8 (r100): never step back. A read that left before a newer server copy can land after it (the bridge while
367:         // the listener comes back): an older revision is ignored.
368:         const revision=Number(data&&data.revision);if(Number.isFinite(revision)){if(revision<seenRevision)return;seenRevision=revision;}
369:         record=next;
370:         if(away&&igsDoc().visibilityState==="hidden"&&!record.winner&&record.arrived[me]!==null&&record.arrived[other]===null)leave();
371:         render();
372:       };
373:       const onMessage=event=>{
374:         if(event.source!==frame.contentWindow||!event.data||typeof event.data.type!=="string")return;
375:         const m=event.data;
376:         if(m.type==="cms-ig-ready"){
377:           if(ready)return;ready=true;
378:           igsPost(frame,"cms-ig-start",{round:pick.round,waitingFor:other});shownBeat=-2;sentChips={playerOne:null,playerTwo:null};
379:           // The page is up: the roulette panel goes (F13-07), and only now does this manager arrive, so a slow page never
380:           // spends its own stage 1 (Fable F13-01).
381:           closeRoulette();join();
382:           render();
383:         }else if(m.type==="cms-ig-input"){
384:           igsPost(frame,"cms-ig-suggestions",{names:igsSuggestions(index,String(m.text||""))});
385:         }else if(m.type==="cms-ig-guess"){
386:           const check=root.CareerModeIconNames.check(index,String(m.text||""),pick.answerId);
387:           if(check.status==="empty"||check.status==="not-in-list")return igsPost(frame,"cms-ig-feedback",{kind:"not-in-list"});
388:           if(check.status==="ambiguous")return igsPost(frame,"cms-ig-feedback",{kind:"ambiguous"});
389:           igsGuessInTurn(io,ctx,check.correct).then(next=>{
390:             if(!next.ok)return igsPost(frame,"cms-ig-feedback",{kind:next.reason==="NO_CHIPS"?"used":"late"});
391:             // A right guess: its stage, and so its points, is the SERVER time of the write (updatedAt), never this phone's clock
392:             // when the transaction read ran (Fable F12-01: a commit landing past a stage edge scores the later stage). Only the
393:             // stamped record is shown or remembered, so both phones and the season result agree with the Rules.
394:             if(check.correct)return readBack();
395:             // r101 FR5-04: a wrong guess's answer that comes after a newer record (the rival's winning guess) never steps the
396:             // screen back, and once the result is shown no "wrong" toast goes over it. Season points never came from here.
397:             // r101 H4-02: a newer record already on screen (the rival's wrong guess, delivered first) still gets this guess's
398:             // "Not him.": only the older record is skipped, never the answer.
399:             if(finished||resultShown)return;
400:             const revision=Number(next.revision);
401:             if(Number.isFinite(revision)){if(revision<seenRevision)return igsPost(frame,"cms-ig-feedback",{kind:"wrong"});seenRevision=revision;}
402:             record=next.record;igsPost(frame,"cms-ig-feedback",{kind:"wrong"});render();
403:           },error=>{root.CareerModeFirestoreBudget?.noteError?.(error);igsPost(frame,"cms-ig-feedback",{kind:/permission/.test(String(error&&error.code))?"late":"error"});});
404:         }else if(m.type==="cms-ig-continue"){
405:           if(resultShown)end("continue");
406:         }else if(m.type==="cms-ig-error"){
407:           // A page fault never decides the round: it is reported and the round carries on with the server's record.
408:           root.CareerModeFirestoreBudget?.noteError?.({code:"PRIME_PACK_PAGE",message:String(m.message||"")});
409:         }
410:       };
411:       back.addEventListener("click",()=>{if(finished)return;leave();end("back");});
412:       igsDoc().addEventListener?.("visibilitychange",onVisibility);
413:       root.addEventListener("message",onMessage);
414:       timer=root.setInterval(render,TICK_MS);
415:       root.setTimeout(()=>{if(!ready&&!finished)fail({code:"PRIME_PACK_PAGE_TIMEOUT"});},READY_WAIT_MS);
416:       const join=()=>Promise.resolve().then(async()=>{
417:         rejoinedAt=Date.now();
418:         await igsPresence(()=>igsArrive(io,ctx));
419:         if(finished)return;
420:         const unsubscribe=await igsWatch(io,ctx,onData,fail);
421:         if(finished){try{unsubscribe();}catch(_error){}return;}
422:         stop=unsubscribe;
423:       }).catch(fail);
424:     });
425:   }
```

## PR #1692 FILE AT HEAD 5e9861f6: js/productionSharedMultiSeasonProgression.js (291 lines in total), the functions around each change and their callers
### lines 51-77
```javascript
51:   }
52:   // F1 (fault suite, reload after the season acknowledgement): CONTINUE TO SEASON N+1 only moves this page's cursor, so a reload
53:   // after the acknowledgement but before CONTINUE resumed straight into season N+1 and skipped season N's Shared History, its
54:   // CONTINUE and the Gazette. The page notes here the season its CONTINUE moved into; the entry's resume holds a season that
55:   // this phone accepted but never continued from on its results. Storage only, no read.
56:   function pmspContinuedKey(rivalryId){return `cms.seasonContinued.v1:${rivalryId}`;}
57:   function pmspContinuedInto(rivalryId){try{const n=Number(typeof root.readStorageValue==="function"?root.readStorageValue(pmspContinuedKey(rivalryId)):null);return Number.isInteger(n)&&n>=1&&n<=10?n:0;}catch(_error){return 0;}}
58:   function pmspMarkContinued(rivalryId,season){try{if(season>pmspContinuedInto(rivalryId)&&typeof root.writeStorageValue==="function")root.writeStorageValue(pmspContinuedKey(rivalryId),String(season));}catch(_error){}}
59:   // r87 upgrade (R4): a Showdown carried over from 1.9.10 has no note, because 1.9.10 never wrote one. Its phones tapped CONTINUE
60:   // there, and with no note they would be sent back to the last season's results after the 2.0.0 update. So the hold applies
61:   // only where this phone has a note. 2.0.0 notes season 1 the moment it sees a Showdown with no season accepted yet,
62:   // so every Showdown played on 2.0.0 keeps F1's hold exactly. Storage only, no read.
63:   // r101 hunt H1-02 (pre-launch, no 1.9.10 Showdowns left): a phone that first sees a Showdown in a later season (a swapped or
64:   // fresh browser) notes that live season, so the season it finishes there keeps F1's hold (its review, CONTINUE and Gazette
65:   // after a reload) like every other phone.
66:   function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);else if(Number.isInteger(accepted)&&accepted>=1&&accepted<10&&pmspContinuedInto(rivalryId)===0)pmspMarkContinued(rivalryId,accepted+1);}
67:   // r100 H2-1: the last authoritative view this phone read, for Standings after an app reopen (js/seasonFinalV10.js shows it
68:   // only after one read proves no later season was accepted). One key: the newest Showdown's view replaces the one before, and
69:   // a copy naming another Showdown is never used. Written only when the view changes (not on every 15 s poll). Storage only, no read.
70:   const PMSP_STANDINGS_KEY="cms.liveStandings.v1";
71:   let pmspKeptKey="";
72:   function pmspKeepForStandings(rivalryId,result){try{const key=`${rivalryId}|${result.phase}|${result.state.acceptedSeasons}|${result.state.acceptedRevisionKey||""}|${result.state.terminal===true}`;if(key===pmspKeptKey||typeof root.writeStorageValue!=="function")return;if(root.writeStorageValue(PMSP_STANDINGS_KEY,JSON.stringify({schemaVersion:1,rivalryId,view:result}),true)!==false)pmspKeptKey=key;}catch(_error){}}
73:   function pmspHoldsForReview(rivalryId,accepted,total,terminal){const into=pmspContinuedInto(rivalryId);return terminal!==true&&Number.isInteger(accepted)&&accepted>=1&&accepted<total&&into>=1&&into<accepted+1;}
74:   function pmspFallbackSeason(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=10?n:null;}
75:   function pmspResolveSeason(fallback=null){
76:     const local=pmspFallbackSeason(fallback??pmspShowdown()?.currentRound);if(!pmspSharedMarker())return local;
77:     const rivalryId=pmspRivalryId();pmspEnsureCursor();const authoritative=Boolean(view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);
```

## PR #1692 FILE AT HEAD 5e9861f6: js/productionSharedSeasonCommit.js (367 lines in total), the functions around each change and their callers
### lines 187-212
```javascript
187:       return true;
188:     }catch(_error){return false;}
189:   }
190:   // Phoenix W3 (one shared tap memory, js/sharedTapMemory.js): LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on this
191:   // phone before they are sent. If the tab dies before the write is known to have landed, the reopened screen sends the same
192:   // tap once by itself, after its own read, and only while that read still shows this manager's step open (psscMutate reads
193:   // first and never writes a step that is already done, so a repeat is a replay). A note never outlives its season.
194:   const PSSC_TAP_STEP=Object.freeze({commit:"seasonCommit",acknowledge:"seasonAck"});
195:   function psscTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
196:   // Loaded beside the other dependencies, never waited for by a tap: without it every tap works exactly as before.
197:   let tapMemoryLoading=null;
198:   function psscTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=psscLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>psscTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
199:   // r101 hunt H1-01: a failed full check drops the view while a tap waits behind it; that tap's answer must still clear its note,
200:   // so the role falls back to this phone's Setup role (never replayed on a later page after its failure was shown).
201:   function psscTapScope(kind,request,given){const role=given||view?.managerRole||psscSetupState()?.managerRole;return request&&PSSC_TAP_STEP[kind]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSSC_TAP_STEP[kind],role}:null;}
202:   function psscTapNote(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.note?.(scope,{operationId:psscRandomOperationId().replace(/^season_commit_op_/,"tap_")});}catch(_error){}}
203:   function psscTapClear(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.clear?.(scope);}catch(_error){}}
204:   // Codex #1592: LOCK & CONFIRM SEASON is one tap with two writes, so its note stays open until his own acknowledgement is there.
205:   function psscTapPending(kind,current){if(!current||current.phase==="ACKNOWLEDGED")return false;if(kind==="commit")return current.managerRole===current.coordinatorRole&&(!current.committed||!current.ownAcknowledged);return Boolean(current.committed)&&!current.ownAcknowledged;}
206:   let tapResendKey="";
207:   function psscTapResend(request){
208:     if(!request||!view||contextKey!==request.key||busy)return false;
209:     const memory=psscTapMemory();if(!memory){void psscTapMemoryLoad().then(loaded=>{if(loaded&&psscContextMatches(request))psscTapResend(request);});return false;}
210:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
211:     for(const kind of ["commit","acknowledge"]){
212:       const scope=psscTapScope(kind,request);if(!scope||!memory.peek?.(scope))continue;
```

## PR #1692 FILE AT HEAD 5e9861f6: js/squadSheetStep.js (547 lines in total), the functions around each change and their callers
### lines 195-234
```javascript
195:   // Every season's events this screen's chain passes through: seasons before this one, and this one for "post".
196:   // R94-04: the roulette hit names a signing by name and window only. When that manager may have kept two men of that name in
197:   // that window, the season's locked "pre" document (the board both phones spun on: kept here, else one read) says which one
198:   // stood at the hit slot, so every phone and every reload takes out the same man. Anything missing: the engine's own rule.
199:   async function sqsShotPids(ctx,io,results){
200:     const S=sqsEngine();if(!S||typeof S.namesakesIn!=="function")return;
201:     for(let k=1;k<results.length;k+=1)for(const role of ROLES){
202:       const result=results[k],hit=result&&result.hits&&result.hits[role];
203:       if(!hit||hit.fired!==true||typeof hit.hitName!=="string"||!isInt(hit.hitSlot)||!isInt(hit.hitSignedSeason)||hit.hitSignedSeason>k)continue;
204:       const win=results[hit.hitSignedSeason],rows=win&&win.verdicts&&win.verdicts[role];
205:       if(!S.namesakesIn(rows,hit.hitName))continue;
206:       // r101 hunt H2-01: a failed read is not a missing document. Without the board's pick a phone holding only a later
207:       // document rebuilds it with the other namesake gone, so a failed read fails the screen into TRY AGAIN, as every other
208:       // read on this path does. A document that is truly absent still leaves it to the engine's own rule.
209:       let data=sqsKept(sqsPointKey(ctx,role,k,"pre"))||null;
210:       if(!data&&io){const read=await sqsGet(io,ctx,role,k,"pre",true);if(!read.ok)return {ok:false,error:read.error};data=read.data;}
211:       const pid=data?S.docShotPid(data,hit):null;
212:       if(pid!==null)results[k]={...result,hits:{...result.hits,[role]:{...hit,pid}}};
213:     }
214:     return {ok:true};
215:   }
216:   async function sqsHistory(ctx,io){
217:     const last=ctx.stage==="post"?ctx.season:ctx.season-1,results=[null];
218:     for(let k=1;k<=last;k+=1){
219:       let result=null;try{result=await ctx.verdicts(k);}catch(_error){result=null;}
220:       if(!result||result.ok!==true||!result.verdicts)return {ok:false,season:k};
221:       // A season whose spin mark lost its outcome (the mark is there, the shot is not): the shot is replayed from that
222:       // season's two locked squads and its Chamber Men cylinders (ctx.replayHits, the roulette engine), never guessed.
223:       const missing=ROLES.filter(role=>!result.hits||!result.hits[role]);
224:       if(missing.length){
225:         let replayed=null;try{replayed=typeof ctx.replayHits==="function"?await ctx.replayHits(k):null;}catch(_error){replayed=null;}
226:         if(!replayed||missing.some(role=>!replayed[role]))return {ok:false,season:k,reason:"SHOT"};
227:         result={...result,hits:{...(result.hits||{}),...Object.fromEntries(missing.map(role=>[role,replayed[role]]))}};
228:       }
229:       results.push(result);
230:     }
231:     let picks={ok:true};try{picks=await sqsShotPids(ctx,io,results)||{ok:true};}catch(_error){}// (an engine fault never holds up a screen: the engine's own rule then)
232:     if(!picks.ok)return {ok:false,reason:"READ",error:picks.error};
233:     return {ok:true,results};
234:   }
```
### lines 422-450
```javascript
422:   async function sqsRunNow(ctx,io){
423:     if(!sqsApplies(ctx))return true;
424:     // Seen to the end on this phone (locked, and before the Roulette both locked): straight on. The Roulette still gets both
425:     // boards from the kept documents (boards()).
426:     if(sqsIsDone(ctx))return true;
427:     const gen=endGen,ended=()=>gen!==endGen;stageRivalry=String(ctx.rivalryId||"");
428:     for(;;){
429:       sqsLoadingOn();
430:       let answer;
431:       if(!await sqsEnsure())answer={retry:true,text:"The squad screen could not load. Check the connection and try again."};
432:       else if(ended())return false;
433:       else{
434:         const history=await sqsHistory(ctx,io);
435:         const built=ended()?null:history.ok?await sqsBuild(ctx,io,ctx.managerRole,history):{ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",season:history.season,error:history.error};
436:         if(ended())return false;
437:         if(!built.ok)answer={retry:true,text:sqsReadText(built),error:built.error};
438:         // After the Transfer War nobody waits for anyone: a squad already locked (on another device) is simply kept.
439:         else if(built.sheet&&ctx.stage==="post"){sqsMarkDone(ctx);return true;}
440:         else{if(ctx.stage==="pre")sqsWarmPlayerList();answer=await sqsScreen(ctx,io,history,built);}
441:       }
442:       if(answer==="end"||ended())return false;
443:       if(answer==="next"){sqsMarkDone(ctx);return true;}
444:       if(answer==="back"){wentHome=true;return false;}
445:       if(answer&&answer.reload)continue;
446:       const choice=await sqsAsk(ctx,answer||{text:"Something went wrong. Try again."});
447:       if(choice==="end"||ended())return false;
448:       if(choice==="back"){wentHome=true;return false;}
449:     }
450:   }
```
### lines 462-480
```javascript
462:   // Both locked "pre" boards for this season's Roulette: {ok:true, sheets} from this phone's memory or kept documents, else
463:   // reads; {ok:false, reason} when either manager has not locked yet (the Roulette never spins on a guessed board).
464:   async function sqsBoards(ctx,io){
465:     const memo=boardsMemo.get(`${ctx.rivalryId}|${ctx.season}`);if(memo)return {ok:true,sheets:memo};
466:     if(!await sqsEnsure())return {ok:false,reason:"NOT_LOADED"};
467:     const pre={...ctx,stage:"pre"},history=await sqsHistory(pre,io);
468:     if(!history.ok)return {ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",...(history.error?{error:history.error}:{})};
469:     const sheets={};
470:     for(const role of ROLES){
471:       const read=await sqsGet(io,pre,role,ctx.season,"pre",false);
472:       if(!read.ok)return {ok:false,reason:"READ",error:read.error};
473:       if(!read.data)return {ok:false,reason:"NOT_LOCKED",role};
474:       const board=role===ctx.managerRole?sqsBuildLocked(pre,history,read.data):sqsRivalBoard(pre,history,read.data);
475:       if(!board)return {ok:false,reason:"BAD_DOCUMENT",role};
476:       sheets[role]=board;
477:     }
478:     boardsMemo.set(`${ctx.rivalryId}|${ctx.season}`,sheets);
479:     return {ok:true,sheets};
480:   }
```

(End of packet FC2. Answer with the report only.)

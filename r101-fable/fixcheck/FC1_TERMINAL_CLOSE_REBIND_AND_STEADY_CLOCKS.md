# Fable 5.2 fix check FC1: Terminal Close retry rebinds to the live session; resume and Final Winner timers on a steady clock (H4-01, H3-05, H4-04)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and Terminal Close exactly once (RECOVERY_PENDING, the held intent, a rival's close, END SHOWDOWN, START of a new Showdown), the Final Winner screen, the resume holds (F8) and the session-expiry checks that must stay on the wall clock.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FC1-01, FC1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r101 at 832607b0 (the first update after 3.0.0 Phoenix, which is live on main).
- PR #1692 "r101: fix the confirmed hunt findings (Terminal Close, squad pick, updates, Prime Pack, P3s)", head `5e9861f68c4c9179ac54c50518064b3731e4bd93`, into `gameplay/r101`.
  (Also changes tests only, not shown: tests/contracts/r100-tap-memory-wiring-contracts.cjs, tests/contracts/r101-hunt-squad-pick-contracts.cjs, tests/contracts/r101-hunt-steady-clock-contracts.cjs, tests/contracts/r101-hunt-update-reload-contracts.cjs, tests/contracts/r101-p3-prime-pack-contracts.cjs, tests/contracts/r83-terminal-close-replacement-contracts.cjs, tests/contracts/r87-upgrade-continue-hold-contracts.cjs, tests/contracts/r94-namesake-signings-contracts.cjs, tests/pos20-registry/r101-hunt-squad-pick-contracts.json, tests/pos20-registry/r101-hunt-steady-clock-contracts.json, tests/pos20-registry/r101-hunt-update-reload-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| H4-01 | P2 UNSURE | REAL, P2 | Replayed with the real provider (r83 harness): close not confirmed (RECOVERY_PENDING), then the held session ended (StandardSessions.closeSession, as the replacement HOST/JOIN does, sparkRemoteJoining.js:168-178) and a new one joined, rival not closed: every TRY CLOSING AGAIN answered TERMINAL_CLOSE_SESSION_NOT_ACTIVE (sparkTerminalClose.js:86) until a reload; START (productionSharedJourneyEntry.js:248) the same. A session that only expired by clock still closes (the atomic close checks state, not expiry). | ptcRetry still sends the held close first; only when it is refused for its session and the re-read says open is it bound once to the live session with the same final facts (sameWitness with the session swapped). Contracts r83 "H4-01 ..." (both managers) + "never rebound while its own session is still the live one". |
| H3-05 | P3 | REAL, P3 | productionSharedJourneyEntry.js:589/590/651/655/736/742/781 on Date.now(): a clock stepped back mid-resume made the player's own tap look older than the resume (F8 hold lost). | jeNow() = performance.now() (FR8-01 class). Contract r101-hunt-steady-clock C1. |
| H4-04 | P3 | REAL, P3 | seasonFinalV10.js:3357/:3369/:3388 retryAt on Date.now(). | sfSteadyNow() (performance.now()). Contract C2. |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).
- Session expiry comparisons in productionSharedJourneyEntry.js stay on Date.now() by design (they compare with stored epoch-ms expiry times); only page-local waits moved to performance.now().

## PR #1692 DIFF: js/productionSharedJourneyEntry.js (+11 -7)
```diff
@@ -572,6 +572,10 @@
   // ENTRY_CLOSE_WINDOW_MS of it, once per Showdown on this page. One Terminal Close read on this path only (none when already
   // CLOSED here); ended early (DELETED) or any failure keeps Home. Nothing is written, nothing of the other phone is assumed.
   const ENTRY_CLOSE_WINDOW_MS=180000;
+  // r101 hunt H3-05: the entry's own windows (the 3-minute entry close, the F8 "a screen the player opened" hold) run on the
+  // page's steady clock, as FR8-01 moved js/v10Screens.js: a phone clock stepped back or forward never takes the player off a
+  // screen he opened or drops the Champion follow. The wall clock only where performance.now() is missing (old browsers, tests).
+  const jeNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return Math.max(1,p.now());}catch(_error){}return Date.now();};
   let enteringRivalryId="",enteringAt=0,entryPairUnsubscribe=null,entryChampionRun=null;const entryCloseTried=new Set();
   function watchEntryPair(){
     if(entryPairUnsubscribe)return;const pair=root.CareerModePersistentNikDanielPair;if(!pair||typeof pair.subscribe!=="function")return;
@@ -586,8 +590,8 @@
   let pageLeftHome=false;
   function followEntryPair(next){
     if(!next)return;
-    if(next.status==="continuing"&&validRivalry(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=Date.now();return;}
-    if(!enteringRivalryId&&!pageLeftHome&&next.connectionState==="active"&&validRivalry(next.rivalryId)&&next.rivalryId===championPending()&&!entryCloseTried.has(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=Date.now();return;}
+    if(next.status==="continuing"&&validRivalry(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=jeNow();return;}
+    if(!enteringRivalryId&&!pageLeftHome&&next.connectionState==="active"&&validRivalry(next.rivalryId)&&next.rivalryId===championPending()&&!entryCloseTried.has(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=jeNow();return;}
     if(pairSaysClosed(next,enteringRivalryId)){championAfterEntryClosed(enteringRivalryId,next);return;}
     championOnFreshDevice(next);
   }
@@ -648,11 +652,11 @@
     const id=enteringRivalryId||(!pageLeftHome?championPending():"");
     if(!validRivalry(id)||!pairSaysClosed(pair,id))return null;
     if(entryChampionRun&&entryChampionRun.rivalryId===id)return entryChampionRun.promise;
-    if(!enteringRivalryId){enteringRivalryId=id;enteringAt=Date.now();}
+    if(!enteringRivalryId){enteringRivalryId=id;enteringAt=jeNow();}
     return championAfterEntryClosed(id,pair)&&entryChampionRun?entryChampionRun.promise:null;
   }
   function championAfterEntryClosed(rivalryId,pair){
-    if(!validRivalry(rivalryId)||rivalryId!==enteringRivalryId||Date.now()-enteringAt>ENTRY_CLOSE_WINDOW_MS||entryCloseTried.has(rivalryId))return false;
+    if(!validRivalry(rivalryId)||rivalryId!==enteringRivalryId||jeNow()-enteringAt>ENTRY_CLOSE_WINDOW_MS||entryCloseTried.has(rivalryId))return false;
     if(root.getActiveScreenName?.()!=="mainMenu")return false;
     entryCloseTried.add(rivalryId);enteringRivalryId="";
     // The entry's own layers over Home (GET READY, Remote Joining waiting for a session that is now closed) go first.
@@ -733,13 +737,13 @@
       const target=event&&event.target;if(!target||typeof target.closest!=="function"||target.closest(ENTRY_CONTROLS))return;
       const nav=target.closest(NAV_CONTROLS);
       if(nav&&(nav.disabled===true||nav.getAttribute?.("aria-current")==="page"||nav.getAttribute?.("aria-disabled")==="true"))return;
-      if(nav||playerScreen&&activeScreen()===playerScreen.screen)navInputAt=Date.now();
+      if(nav||playerScreen&&activeScreen()===playerScreen.screen)navInputAt=jeNow();
     }catch(_error){}
   }
   function noteScreen(event){
     const screen=String(event?.detail?.screen||activeScreen()),input=navInputAt;navInputAt=0;
     if(!BROWSE_SCREENS.includes(screen)){playerScreen=null;return;}
-    if(input&&Date.now()-input<=NAV_INPUT_MS)playerScreen={screen,at:Date.now()};else if(!playerScreen||playerScreen.screen!==screen)playerScreen=null;
+    if(input&&jeNow()-input<=NAV_INPUT_MS)playerScreen={screen,at:jeNow()};else if(!playerScreen||playerScreen.screen!==screen)playerScreen=null;
   }
   function playerLeftHome(entry){const left=playerScreen;return Boolean(left&&left.at>=entry.startedAt&&BROWSE_SCREENS.includes(left.screen)&&activeScreen()===left.screen);}
   function activeScreen(){try{return String(root.getActiveScreenName?.()||"");}catch(_error){return "";}}
@@ -778,7 +782,7 @@
   }
   async function openSharedExperience(){
     closePanel();let confirmed=null;
-    const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:Date.now()};deferredLanding=null;
+    const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:jeNow()};deferredLanding=null;
     try{
       await ensureSaveAuthority();
       confirmed=await confirmedSetupSnapshot();entry.confirmed=confirmed;
```

## PR #1692 DIFF: js/productionSharedTerminalClose.js (+28 -8)
```diff
@@ -353,11 +353,23 @@
       }
     })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
   }
+  // r101 hunt H4-01: only when a different private session is live for this exact Showdown, account and device, and the final
+  // facts are the same ones the held close carries (only the session differs). Uses the final result this page already holds
+  // (Final Reconciliation refreshes it only if it is not held). null keeps the held close exactly as it was.
+  async function ptcRebindToLiveSession(context,intent){
+    const live=ptcRemoteActive(context);if(!live||live.sessionId===intent.sessionId)return null;
+    try{
+      let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==context.request.rivalryId)final=await finalApi.refresh();
+      if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==context.request.rivalryId)return null;
+      const next=protocol.verifyIntent(protocol.prepare(final,{sessionId:live.sessionId}));
+      return protocol.sameWitness({...next,sessionId:intent.sessionId},intent)&&ptcRemoteActive(context,next.sessionId)?next:null;
+    }catch(_error){return null;}
+  }
   function ptcDeletedState(request,terminalRead){return {phase:"DELETED",rivalryId:request.rivalryId,rivalryRevision:terminalRead.rivalryRevision,terminal:false,deleted:true,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
   async function ptcRetry(){
     if(closePromise)return closePromise;
     const current=ptcCurrentState();if(!current||current.phase!=="RECOVERY_PENDING"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_RECOVERY_REQUIRED",message:"There is nothing to retry."};
-    const request=ptcRequest(),intent=protocol.verifyIntent(current.intent),generation=stateGeneration;busy=true;ptcPublish(request,{...current,automaticSaving:true});
+    const request=ptcRequest(),generation=stateGeneration;let intent=protocol.verifyIntent(current.intent),held=current;busy=true;ptcPublish(request,{...current,automaticSaving:true});
     // H1017-2: the request and state generation are re-checked after every await, before any close call or session cleanup.
     const changed={ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
     const run=(async()=>{
@@ -368,13 +380,21 @@
         // Codex #910: the other phone deleted the rivalry before this RETRY: DELETED at once, no close sent against it.
         if(terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
         if(terminalRead?.ok===true&&terminalRead.terminal===true){if(!ptcSameFinalResult(terminalRead,intent))ptcFail("TERMINAL_CLOSE_REPLAY_CONFLICT");try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcClosedState(request,terminalRead));return {ok:true,status:"replayed",replayed:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};}
-        const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return changed;const result=await provider.close(options);
-        if(!ptcStillCurrent(request,generation))return changed;
-        if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
-        if(ptcAmbiguous(result)){ptcPublish(request,current);return {...result,recoverable:true};}
-        const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
-        ptcPublish(request,{...current,message:result?.message||"Closing again did not work. Your final results are kept."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
-      }catch(error){if(ptcAmbiguous(error)){ptcPublish(request,current);return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}if(ptcStillCurrent(request,generation))ptcPublish(request,current);ptcReport("Closing the Showdown failed again.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};}
+        for(let attempt=0;;attempt+=1){
+          const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return changed;const result=await provider.close(options);
+          if(!ptcStillCurrent(request,generation))return changed;
+          if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
+          if(ptcAmbiguous(result)){ptcPublish(request,held);return {...result,recoverable:true};}
+          const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
+          // r101 hunt H4-01: the held close was refused because its private session is no longer active (it was ended and a new
+          // one joined), and the re-read says the Showdown is still open, so that close never landed and never can. Once, it is
+          // bound to the live session with the same final facts and sent, so TRY CLOSING AGAIN (and START) close without a reload.
+          const rebound=attempt===0&&ptcCode(result)==="terminal_close_session_not_active"?await ptcRebindToLiveSession(context,intent):null;
+          if(!ptcStillCurrent(request,generation))return changed;
+          if(rebound){intent=rebound;held={...current,sessionId:intent.sessionId,intent:ptcClone(intent)};ptcPublish(request,{...held,automaticSaving:true});continue;}
+          ptcPublish(request,{...held,message:result?.message||"Closing again did not work. Your final results are kept."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
+        }
+      }catch(error){if(ptcAmbiguous(error)){ptcPublish(request,held);return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}if(ptcStillCurrent(request,generation))ptcPublish(request,held);ptcReport("Closing the Showdown failed again.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};}
     })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
   }
   // BH-7: the one-shot wake below never asks again when an initialize left Connected Rivalry unattached and "unavailable".
```

## PR #1692 DIFF: js/seasonFinalV10.js (+6 -3)
```diff
@@ -3349,12 +3349,15 @@ html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonE
   const closedHistoryReads=new Map(),CLOSED_HISTORY_MAX_ATTEMPTS=6;
   // JOB-1811: previous-season convergence must not suppress the completed read after the rival closes.
   const sfConverged=(history,closed)=>history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.rivalryId===closed.rivalryId&&history.projection&&closed.terminalWitness&&closedHistoryBound(history.projection,closed.terminalWitness);
+  // r101 hunt H4-04: the finished-history read's backoff runs on the page's steady clock (FR8-01's class): a phone clock stepped
+  // back never holds Final Winner's trophy read for as long as it went back. The wall clock only without performance.now().
+  const sfSteadyNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
   function sfClosedHistory(rivalryId){
     if(!closedHistoryReads.has(rivalryId))closedHistoryReads.set(rivalryId,{history:null,promise:null,retryAt:0,attempts:0,retryTimer:null});
     const entry=closedHistoryReads.get(rivalryId);
     // r86 (red team #7): a failure stored in the game itself stops the retries, and the rest stop after six attempts (about a
     // minute of backoff); the partial Final Winner stays on screen either way.
-    if(!entry.history&&!entry.promise&&!entry.stopped&&Date.now()>=entry.retryAt&&(!entry.attempts||sfDetailsVisible())){
+    if(!entry.history&&!entry.promise&&!entry.stopped&&sfSteadyNow()>=entry.retryAt&&(!entry.attempts||sfDetailsVisible())){
       entry.attempts++;
       entry.promise=Promise.resolve().then(async()=>{
         if(!root.CareerModeSparkCompletedShowdownReader)await root.loadRuntimeScript("career-completed-reader","js/sparkCompletedShowdownReader.js",()=>Boolean(root.CareerModeSparkCompletedShowdownReader));
@@ -3366,7 +3369,7 @@ html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonE
         const result=await root.CareerModeSparkCompletedShowdownReader.readCompletedShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user,rivalryId});
         if(result?.status==="completed"&&result.rivalryId===rivalryId&&result.projection)entry.history={authoritative:true,phase:"HISTORY_CONVERGED",rivalryId,projection:result.projection,setupConfirmedAt:Number.isFinite(result.setupConfirmedAt)?result.setupConfirmedAt:null};
         else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true){entry.stopped=true;entry.permanent=true;}
-      }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=Date.now()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
+      }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=sfSteadyNow()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
     }
     return closedHistoryReads.get(rivalryId).history;
   }
@@ -3385,7 +3388,7 @@ html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonE
     // game itself (permanent) stays stopped.
     if(entry.stopped&&!entry.history&&!entry.permanent&&!entry.promise&&entry.retryTimer===null){entry.stopped=false;entry.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry.retryAt=0;}
     if(entry.history||entry.stopped||entry.retryTimer!==null||!sfDetailsVisible())return;
-    entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,entry.retryAt-Date.now()));
+    entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,entry.retryAt-sfSteadyNow()));
   }
   let sfGazetteHistory=null;
   function seasonSource(){
```

## PR #1692 FILE AT HEAD 5e9861f6: js/productionSharedJourneyEntry.js (923 lines in total), the functions around each change and their callers
### lines 563-597
```javascript
563:       return await openClosedShowdown();
564:     }catch(error){report("Could not open the Showdown Champion",error);return false;}
565:   }
566:   // r96 F3 (hunt 2.8.0, also 2.7.0): a phone opened again right after its final CONFIRM SEASON resumes into the still-live
567:   // Showdown (the reload resume or Home's CONTINUE SHOWDOWN: the pair's "continuing"). When the other phone's automatic close
568:   // lands during that entry, the entry's session is gone under it, so the page stayed on Home (WAITING FOR DANIEL) or on Remote
569:   // Joining's "Waiting for Daniel" for good: the close was only followed on game screens. Once this page learns the Showdown it
570:   // was entering has closed (the pair lets it go, or Terminal Close holds it CLOSED), it opens the Showdown Champion instead,
571:   // exactly as a reload after the close does. Only while that entry never got past Home (any game screen shown ends it), within
572:   // ENTRY_CLOSE_WINDOW_MS of it, once per Showdown on this page. One Terminal Close read on this path only (none when already
573:   // CLOSED here); ended early (DELETED) or any failure keeps Home. Nothing is written, nothing of the other phone is assumed.
574:   const ENTRY_CLOSE_WINDOW_MS=180000;
575:   // r101 hunt H3-05: the entry's own windows (the 3-minute entry close, the F8 "a screen the player opened" hold) run on the
576:   // page's steady clock, as FR8-01 moved js/v10Screens.js: a phone clock stepped back or forward never takes the player off a
577:   // screen he opened or drops the Champion follow. The wall clock only where performance.now() is missing (old browsers, tests).
578:   const jeNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return Math.max(1,p.now());}catch(_error){}return Date.now();};
579:   let enteringRivalryId="",enteringAt=0,entryPairUnsubscribe=null,entryChampionRun=null;const entryCloseTried=new Set();
580:   function watchEntryPair(){
581:     if(entryPairUnsubscribe)return;const pair=root.CareerModePersistentNikDanielPair;if(!pair||typeof pair.subscribe!=="function")return;
582:     entryPairUnsubscribe=pair.subscribe(followEntryPair);followEntryPair(pair.getState?.());
583:   }
584:   // r96 F3b (Sol 6.2 SS-01): a same-tab refresh right after the final CONFIRM SEASON can read the pair as still live and then
585:   // see it close straight away, with no "continuing" between (the reload resume's own pair read already came back closed, or
586:   // the pair's listener let it go first), so the entry above was never armed. On a fresh page that has not left Home yet, a
587:   // live pair naming the Showdown this phone is due to crown (cms.championPending.v1, written at its final tap) arms the same
588:   // follow. Nothing else changes: the same window, once per Showdown, Home only, the same CLOSED-with-witness check (DELETED
589:   // or another save keeps Home). No read here.
590:   let pageLeftHome=false;
591:   function followEntryPair(next){
592:     if(!next)return;
593:     if(next.status==="continuing"&&validRivalry(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=jeNow();return;}
594:     if(!enteringRivalryId&&!pageLeftHome&&next.connectionState==="active"&&validRivalry(next.rivalryId)&&next.rivalryId===championPending()&&!entryCloseTried.has(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=jeNow();return;}
595:     if(pairSaysClosed(next,enteringRivalryId)){championAfterEntryClosed(enteringRivalryId,next);return;}
596:     championOnFreshDevice(next);
597:   }
```
### lines 647-669
```javascript
647:   // r96 F3b: the reload resume (js/onlinePlayerIdentity.js openCanonicalCareerContinue) asks here before its START decision
648:   // when its fresh pair read says the Showdown is no longer live: true means the Champion screen of the Showdown this page
649:   // was entering, or due to crown, takes over (so START's "Waiting for Daniel" never opens over it).
650:   // It answers with that Champion run (a promise of whether Final Winner opened), or null when nothing takes over.
651:   function championTakingOver(pair){
652:     const id=enteringRivalryId||(!pageLeftHome?championPending():"");
653:     if(!validRivalry(id)||!pairSaysClosed(pair,id))return null;
654:     if(entryChampionRun&&entryChampionRun.rivalryId===id)return entryChampionRun.promise;
655:     if(!enteringRivalryId){enteringRivalryId=id;enteringAt=jeNow();}
656:     return championAfterEntryClosed(id,pair)&&entryChampionRun?entryChampionRun.promise:null;
657:   }
658:   function championAfterEntryClosed(rivalryId,pair){
659:     if(!validRivalry(rivalryId)||rivalryId!==enteringRivalryId||jeNow()-enteringAt>ENTRY_CLOSE_WINDOW_MS||entryCloseTried.has(rivalryId))return false;
660:     if(root.getActiveScreenName?.()!=="mainMenu")return false;
661:     entryCloseTried.add(rivalryId);enteringRivalryId="";
662:     // The entry's own layers over Home (GET READY, Remote Joining waiting for a session that is now closed) go first.
663:     disarmRemoteReturn();closePanel();try{root.CareerModeSparkRemoteJoining?.closePanel?.();}catch(_error){}try{root.CareerModeConnectPlayersScreenV10?.close?.({restoreFocus:false});}catch(_error){}
664:     // As after a reload at the close (championAfterClose): the live-game flag, and with it js/ssjr.js's loading screen, stays
665:     // until the Champion screen is up; when it cannot open, the resume lets go and Home shows.
666:     const promise=championForClosedRivalry(rivalryId,pair).catch(()=>false).then(shown=>{if(!shown)root.careerModeTabResumeLetGo=true;try{root.sessionStorage?.removeItem(LIVE_GAME_KEY);}catch(_error){}return shown;});
667:     entryChampionRun={rivalryId,promise};
668:     return true;
669:   }
```
### lines 735-747
```javascript
735:   function noteInput(event){
736:     try{
737:       const target=event&&event.target;if(!target||typeof target.closest!=="function"||target.closest(ENTRY_CONTROLS))return;
738:       const nav=target.closest(NAV_CONTROLS);
739:       if(nav&&(nav.disabled===true||nav.getAttribute?.("aria-current")==="page"||nav.getAttribute?.("aria-disabled")==="true"))return;
740:       if(nav||playerScreen&&activeScreen()===playerScreen.screen)navInputAt=jeNow();
741:     }catch(_error){}
742:   }
743:   function noteScreen(event){
744:     const screen=String(event?.detail?.screen||activeScreen()),input=navInputAt;navInputAt=0;
745:     if(!BROWSE_SCREENS.includes(screen)){playerScreen=null;return;}
746:     if(input&&jeNow()-input<=NAV_INPUT_MS)playerScreen={screen,at:jeNow()};else if(!playerScreen||playerScreen.screen!==screen)playerScreen=null;
747:   }
```
### lines 783-792
```javascript
783:   async function openSharedExperience(){
784:     closePanel();let confirmed=null;
785:     const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:jeNow()};deferredLanding=null;
786:     try{
787:       await ensureSaveAuthority();
788:       confirmed=await confirmedSetupSnapshot();entry.confirmed=confirmed;
789:       if(confirmed&&await resumeAcceptedSeason(entry,confirmed)){applyLocalDrawLock();return true;}
790:       return await enterAfterResume(entry,confirmed);
791:     }catch(error){return enterFailed(entry,confirmed,error);}
792:   }
```

## PR #1692 FILE AT HEAD 5e9861f6: js/productionSharedTerminalClose.js (482 lines in total), the functions around each change and their callers
### lines 109-113
```javascript
109:   function ptcRemoteActive(context,exactSessionId=null){
110:     const remote=remoteApi?.getState?.();
111:     const expiry=Number(remote?.expiresAtEpochMs);
112:     return Boolean(remote&&remote.sessionState==="active"&&/^session_[0-9a-f]{64}$/.test(String(remote.sessionId||""))&&remote.rivalryId===context.request.rivalryId&&remote.accountId===context.accountId&&remote.deviceId===context.deviceId&&remote.pendingAction==null&&Number.isFinite(expiry)&&(!exactSessionId||remote.sessionId===exactSessionId))?remote:null;
113:   }
```
### lines 323-333
```javascript
323:   async function ptcClosedByRival(request,context,intent,result,generation){
324:     if(!PTC_RACE_CODES.has(ptcCode(result)))return null;
325:     try{
326:       const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
327:       if(ptcStillCurrent(request,generation)&&terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
328:       if(!ptcStillCurrent(request,generation)||terminalRead?.ok!==true||terminalRead.terminal!==true||!ptcSameFinalResult(terminalRead,intent))return null;
329:       try{remoteApi?.forgetSession?.();}catch(_error){}
330:       ptcPublish(request,ptcClosedState(request,terminalRead));
331:       return {ok:true,status:"replayed",replayed:true,closedByRival:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};
332:     }catch(_error){return null;}
333:   }
```
### lines 344-399
```javascript
344:         if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
345:         if(ptcAmbiguous(result)){ptcPublish(request,{phase:"RECOVERY_PENDING",rivalryId:request.rivalryId,sessionId:intent.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:false,automaticCloseFailed:true,message:"The close is not confirmed yet. Tap TRY CLOSING AGAIN. Nothing new is started.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});return {...result,recoverable:true};}
346:         const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
347:         ptcPublish(request,{...current,automaticSaving:false,automaticCloseFailed:true,message:result?.message||"The Showdown could not be closed. Nothing was changed."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
348:       }catch(error){
349:         if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
350:         if(ptcAmbiguous(error)){ptcPublish(request,{phase:"RECOVERY_PENDING",rivalryId:request.rivalryId,sessionId:intent.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:false,automaticCloseFailed:true,message:"The close was not confirmed. Tap TRY CLOSING AGAIN.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}
351:         ptcPublish(request,{...current,automaticSaving:false,automaticCloseFailed:true,message:error.message});
352:         ptcReport("Closing the Showdown failed.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};
353:       }
354:     })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
355:   }
356:   // r101 hunt H4-01: only when a different private session is live for this exact Showdown, account and device, and the final
357:   // facts are the same ones the held close carries (only the session differs). Uses the final result this page already holds
358:   // (Final Reconciliation refreshes it only if it is not held). null keeps the held close exactly as it was.
359:   async function ptcRebindToLiveSession(context,intent){
360:     const live=ptcRemoteActive(context);if(!live||live.sessionId===intent.sessionId)return null;
361:     try{
362:       let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==context.request.rivalryId)final=await finalApi.refresh();
363:       if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==context.request.rivalryId)return null;
364:       const next=protocol.verifyIntent(protocol.prepare(final,{sessionId:live.sessionId}));
365:       return protocol.sameWitness({...next,sessionId:intent.sessionId},intent)&&ptcRemoteActive(context,next.sessionId)?next:null;
366:     }catch(_error){return null;}
367:   }
368:   function ptcDeletedState(request,terminalRead){return {phase:"DELETED",rivalryId:request.rivalryId,rivalryRevision:terminalRead.rivalryRevision,terminal:false,deleted:true,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
369:   async function ptcRetry(){
370:     if(closePromise)return closePromise;
371:     const current=ptcCurrentState();if(!current||current.phase!=="RECOVERY_PENDING"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_RECOVERY_REQUIRED",message:"There is nothing to retry."};
372:     const request=ptcRequest(),generation=stateGeneration;let intent=protocol.verifyIntent(current.intent),held=current;busy=true;ptcPublish(request,{...current,automaticSaving:true});
373:     // H1017-2: the request and state generation are re-checked after every await, before any close call or session cleanup.
374:     const changed={ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
375:     const run=(async()=>{
376:       try{
377:         const context=await ptcResolveContext(request);if(!ptcStillCurrent(request,generation))return changed;
378:         const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
379:         if(!ptcStillCurrent(request,generation))return changed;
380:         // Codex #910: the other phone deleted the rivalry before this RETRY: DELETED at once, no close sent against it.
381:         if(terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
382:         if(terminalRead?.ok===true&&terminalRead.terminal===true){if(!ptcSameFinalResult(terminalRead,intent))ptcFail("TERMINAL_CLOSE_REPLAY_CONFLICT");try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcClosedState(request,terminalRead));return {ok:true,status:"replayed",replayed:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};}
383:         for(let attempt=0;;attempt+=1){
384:           const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return changed;const result=await provider.close(options);
385:           if(!ptcStillCurrent(request,generation))return changed;
386:           if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
387:           if(ptcAmbiguous(result)){ptcPublish(request,held);return {...result,recoverable:true};}
388:           const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
389:           // r101 hunt H4-01: the held close was refused because its private session is no longer active (it was ended and a new
390:           // one joined), and the re-read says the Showdown is still open, so that close never landed and never can. Once, it is
391:           // bound to the live session with the same final facts and sent, so TRY CLOSING AGAIN (and START) close without a reload.
392:           const rebound=attempt===0&&ptcCode(result)==="terminal_close_session_not_active"?await ptcRebindToLiveSession(context,intent):null;
393:           if(!ptcStillCurrent(request,generation))return changed;
394:           if(rebound){intent=rebound;held={...current,sessionId:intent.sessionId,intent:ptcClone(intent)};ptcPublish(request,{...held,automaticSaving:true});continue;}
395:           ptcPublish(request,{...held,message:result?.message||"Closing again did not work. Your final results are kept."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
396:         }
397:       }catch(error){if(ptcAmbiguous(error)){ptcPublish(request,held);return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}if(ptcStillCurrent(request,generation))ptcPublish(request,held);ptcReport("Closing the Showdown failed again.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};}
398:     })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
399:   }
```

## PR #1692 FILE AT HEAD 5e9861f6: js/seasonFinalV10.js (3468 lines in total), the functions around each change and their callers
### lines 3339-3375
```javascript
3339:     // r93: the Golden Showdown screen comes before Final Winner in the same final mode, so its back is the same.
3340:     const wrapped=function(id){const list=id==="seasonEntry"?app.document?.getElementById("seasonEntry")?.classList:null;return list&&(list.contains("v10FinalMode")||list.contains("v10GoldenMode"))?["mainMenu"]:legal.apply(this,arguments);};
3341:     wrapped.v10Champion=true;wrapped.original=legal;app.getLegalBackTargets=wrapped;return true;
3342:   }
3343:   // JOB-1038: Terminal Close forgets the session, which clears the live history view. The last converged view of the same
3344:   // rivalry is kept so the closed Final Winner still shows the final season and trophies; finalFrame re-verifies it.
3345:   let retainedHistory=null;
3346:   function sfRetainHistory(history){if(history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.projection)retainedHistory=history;return history;}
3347:   // JOB-1042: the rival can close before this phone's live history converges. Reuse the session-free,
3348:   // completed-only reader per closed rivalry; the partial Final Winner stays visible during the read.
3349:   const closedHistoryReads=new Map(),CLOSED_HISTORY_MAX_ATTEMPTS=6;
3350:   // JOB-1811: previous-season convergence must not suppress the completed read after the rival closes.
3351:   const sfConverged=(history,closed)=>history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.rivalryId===closed.rivalryId&&history.projection&&closed.terminalWitness&&closedHistoryBound(history.projection,closed.terminalWitness);
3352:   // r101 hunt H4-04: the finished-history read's backoff runs on the page's steady clock (FR8-01's class): a phone clock stepped
3353:   // back never holds Final Winner's trophy read for as long as it went back. The wall clock only without performance.now().
3354:   const sfSteadyNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
3355:   function sfClosedHistory(rivalryId){
3356:     if(!closedHistoryReads.has(rivalryId))closedHistoryReads.set(rivalryId,{history:null,promise:null,retryAt:0,attempts:0,retryTimer:null});
3357:     const entry=closedHistoryReads.get(rivalryId);
3358:     // r86 (red team #7): a failure stored in the game itself stops the retries, and the rest stop after six attempts (about a
3359:     // minute of backoff); the partial Final Winner stays on screen either way.
3360:     if(!entry.history&&!entry.promise&&!entry.stopped&&sfSteadyNow()>=entry.retryAt&&(!entry.attempts||sfDetailsVisible())){
3361:       entry.attempts++;
3362:       entry.promise=Promise.resolve().then(async()=>{
3363:         if(!root.CareerModeSparkCompletedShowdownReader)await root.loadRuntimeScript("career-completed-reader","js/sparkCompletedShowdownReader.js",()=>Boolean(root.CareerModeSparkCompletedShowdownReader));
3364:         const runtime=root.CareerModeProductionFirebaseRuntime,account=state("CareerModeSparkConnectedAccount");
3365:         if(!account?.connected||!runtime)return;
3366:         const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices()),user=services?.auth?.currentUser;
3367:         if(!services?.ok||!user||user.uid!==account.accountId)return;
3368:         const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
3369:         const result=await root.CareerModeSparkCompletedShowdownReader.readCompletedShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user,rivalryId});
3370:         if(result?.status==="completed"&&result.rivalryId===rivalryId&&result.projection)entry.history={authoritative:true,phase:"HISTORY_CONVERGED",rivalryId,projection:result.projection,setupConfirmedAt:Number.isFinite(result.setupConfirmedAt)?result.setupConfirmedAt:null};
3371:         else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true){entry.stopped=true;entry.permanent=true;}
3372:       }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=sfSteadyNow()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
3373:     }
3374:     return closedHistoryReads.get(rivalryId).history;
3375:   }
```
### lines 3379-3392
```javascript
3379:   async function sfRetryClosedHistory(){
3380:     if(!sfDetailsVisible())return;
3381:     const closed=state("CareerModeProductionSharedTerminalClose"),entry=closedHistoryReads.get(closed?.rivalryId);
3382:     if(closed?.phase!=="CLOSED"||!entry)return;
3383:     await entry.promise;
3384:     // Phoenix r100 FR4-01 (Fable FR4): six failed reads in a row (Wi-Fi with no internet: the browser still says online, so all
3385:     // six run) used to stop them for the life of the page, and Final Winner kept "Trophy credits are unavailable" after the
3386:     // connection came back. The cap still ends the automatic retries, but a reconnect or the player coming back to the tab
3387:     // allows one more read each time (attempts stays at the cap, so a failure stops again at once). A failure stored in the
3388:     // game itself (permanent) stays stopped.
3389:     if(entry.stopped&&!entry.history&&!entry.permanent&&!entry.promise&&entry.retryTimer===null){entry.stopped=false;entry.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry.retryAt=0;}
3390:     if(entry.history||entry.stopped||entry.retryTimer!==null||!sfDetailsVisible())return;
3391:     entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,entry.retryAt-sfSteadyNow()));
3392:   }
```

(End of packet FC1. Answer with the report only.)

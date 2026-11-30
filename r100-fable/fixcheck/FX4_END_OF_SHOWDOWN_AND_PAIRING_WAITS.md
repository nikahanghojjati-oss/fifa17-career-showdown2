# Fable 5.2 fix check FX4: End of Showdown and pairing-wait fixes (FR4-01..04, FR3-01..03)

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
Fable 5.2 found the bug(s) below in the 3.0.0 release candidate; an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and Terminal Close once and its published state, START after an early end, Final Winner, Daniel's code wait, Nik's JOIN, Remote Joining's join/offer waits, CONTINUE CAREER.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FX4-01, FX4-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1674 "r100 FR4: END SHOWDOWN on Career Start, START after an early end, late refresh over CLOSED, Final Winner after an outage", head `630a8fe9d743af32bbbacf0214d60b7e282e11d0`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/browser/r100-fr4-end-on-career-start-audit.cjs, tests/browser/shared-terminal-close-audit.cjs, tests/contracts/hunt-1017-terminal-close-recovery-contracts.cjs, tests/contracts/r100-fr4-end-of-showdown-contracts.cjs, tests/pos20-registry/r100-fr4-end-of-showdown-contracts.json.)
- PR #1678 "r100 B6: Fable FR3 fixes (pairing and sign-in), client only", head `2858818955896349acb5d542b1513f2d508b300d`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/r100-b6-fr3-contracts.cjs, tests/contracts/r100-b6-join-speed-contracts.cjs, tests/contracts/r100-live-tile-ended-contracts.cjs, tests/contracts/r80-real-vs-test-contracts.cjs, tests/contracts/r96-final-resume-contracts.cjs, tests/pos20-registry/r100-b6-fr3-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier, at RC tip 97ebbf98) | Fix PR |
|---|---|---|---|---|
| FR3-01 | P2 TRACED | CONFIRMED, P2 | :151 uses up the last-look window while the page is hidden or off its waiting screens, and :175 marks the look used before the read. After the stop no listener is attached (pairWaitPath needs now<stopAt), so Daniel's Home says CODE EXPIRED until he taps. | #1678 |
| FR3-03 | P2 TRACED | CONFIRMED, P2 | A join or offer check blocked by `busy` still counts as settled (js/sparkRemoteJoining.js:271, :519), wakes while busy return unanswered (:419, :426), and a woken pair tick skipped by busy/initialize leaves pairWaitCheckedAt fresh (:172). The healthy listener's stand-down then holds up to the 30 s backstop. Self-recovers. | #1678 |
| FR3-02 | P2 TRACED | CONFIRMED, P2 | openCanonicalCareerContinue (js/onlinePlayerIdentity.js:162) calls openCanonicalStart() with no liveTap, so the #1614 stay-on-Home guard (:155) is skipped and Daniel lands on the seasons screen. | #1678 |
| FR3-04 | P2 UNSURE | NOT A BUG (re-checked on the real tap path, 2026-11-30) | The note memo is wiped (js/persistentNikDanielPair.js:566) when the network drops during the tap's own note read, but the tap's resend already holds the note it was tapped for (onlinePlayerIdentity.js:155 tappedNote), and a second tap while offline goes to the offline gate (Home's click handler, onlinePlayerIdentity.js:184, onlineIdentityReady false), never to START or the paste box. The JOIN lands once when the network is back. Pinned by tests/contracts/r100-b6-fr3-contracts.cjs FR3-04; no code change. | none (pin in #1678) |
| FR4-02 | P2 (P1 if no way out) UNSURE | CONFIRMED, P2 (narrower) | Home is not under Career Start: pcstClubBackdrop shows clubWheelScreen and hides the rest, so ptcLeaveEndedShowdown does go Home with the notice. But it never closed Career Start. The panel stayed open in the hidden Club screen, so the next Showdown's Ball Game on the same page showed it. On the marble fallback it stayed over Home. Proven in a real browser before and after. | #1674 |
| FR4-03 | P2 UNSURE | CONFIRMED, P2 | closeEndedThenNew (journeyEntry:249) refused DELETED while ptcClosedByRival answers it ok. Reproduced with Fable's exact message. A second START worked (the pair had let it go), so not P1. | #1674 |
| FR4-04 | P2 UNSURE | CONFIRMED, P2 (no stale cache needed) | ptcRefresh is not serialised with ptcClose. A read answered "open" before the close landed published BLOCKED over CLOSED (proven in the two-context audit); it recovered on the next wake. | #1674 |
| FR4-01 | P2 TRACED | CONFIRMED, P2 | entry.stopped was never cleared. Now each online or visibilitychange allows one more read; the six-attempt cap and backoff are unchanged and permanent failures stay stopped. | #1674 |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1674 DIFF: js/productionSharedJourneyEntry.js (+6 -1)
```diff
@@ -246,7 +246,12 @@
         if(!state||state.phase!=="CLOSED")state=await close.refresh();
         if(state&&state.phase==="READY")result=await close.close();
         else if(state&&state.phase==="RECOVERY_PENDING"&&typeof close.retry==="function")result=await close.retry();
-        if(close.getState?.()?.phase!=="CLOSED"&&result?.ok!==true){
+        // Phoenix r100 FR4-03 (Fable FR4): the close was pending (BLOCKED, or a failed save) and a manager ended the Showdown
+        // early (END SHOWDOWN) before this START: the read above finds it DELETED. It has ended for both players and is closed
+        // for good, exactly what ptcClosedByRival answers as {ok:true,status:"deleted"} when the same END lands during the
+        // close, so START goes on to the seasons screen instead of saying it could not be closed.
+        const endedPhase=close.getState?.()?.phase;
+        if(endedPhase!=="CLOSED"&&endedPhase!=="DELETED"&&result?.ok!==true){
           throw new Error(state&&state.phase==="BLOCKED"
             ?"This Showdown has ended. It closes when Daniel and Nik are both connected; nothing new was started."
             :(result&&result.message)||"This Showdown has ended but could not be closed. Nothing new was started.");
```

## PR #1674 DIFF: js/productionSharedTerminalClose.js (+23 -1)
```diff
@@ -171,14 +171,28 @@
   const endedNoticeShown=new Set();
   function ptcEndedNotice(rivalryId){const id=String(rivalryId||"");if(endedNoticeShown.has(id))return;endedNoticeShown.add(id);root.showAppNotice?.("This Showdown was ended for both players. Legacy keeps it as Ended early.","info",8000);}
   function ptcLeaveEnded(rivalryId){const held=ptcCurrentState();if(!held||held.phase!=="DELETED"||!rivalryId||held.rivalryId!==rivalryId)return false;ptcLeaveEndedShowdown(rivalryId,true);return true;}
+  // Phoenix r100 FR4-02 (Fable FR4): the other phone's END SHOWDOWN can land while this phone has that Showdown's Career Start
+  // open. Leaving for Home used to leave the panel itself open: hidden inside the Club screen (the next Showdown's Ball Game on
+  // this page then showed the ended Showdown's Career Start) or, when the Club visuals had failed, still over Home on its
+  // marble plate. It is closed here, with no read and no write, only while it belongs to this Showdown (the confirmed Setup's
+  // rivalry, or none held any more). true when a Career Start was open.
+  function ptcCloseCareerStart(rivalryId){
+    try{
+      const overlay=root.document?.getElementById("productionSharedCareerStartOverlay");if(!overlay||overlay.classList.contains("hidden"))return false;
+      const setupRivalry=String(root.CareerModeProductionSharedShowdownSetup?.getState?.()?.rivalryId||"");if(setupRivalry&&rivalryId&&setupRivalry!==rivalryId)return false;
+      const career=root.CareerModeProductionSharedCareerStart;if(typeof career?.closePanel==="function")career.closePanel();else overlay.classList.add("hidden");
+      return true;
+    }catch(_error){return false;}
+  }
   function ptcLeaveEndedShowdown(rivalryId,fromEntry=false){
     // #1449 the Squad stage; E1 (2.4.0, Fable re-check 2) the Chamber Men stage, the roulette's panel and stage and the Prime
     // Pack takeover: each run on screen for this Showdown ends at once (no write after it) and its stage goes, so the notice
     // below and Home are never covered.
     for(const step of ["CareerModeSquadSheetStep","CareerModeChamberMenStep","CareerModeRosterRouletteStep","CareerModeIconGuessStep"])try{root[step]?.end?.(rivalryId);}catch(_error){}
     try{
       const home=root.document?.getElementById("mainMenu");
-      if(home&&!home.classList.contains("hidden")&&!fromEntry)return;
+      const careerStartClosed=ptcCloseCareerStart(rivalryId);
+      if(home&&!home.classList.contains("hidden")&&!fromEntry){if(careerStartClosed)ptcEndedNotice(rivalryId);return;}
       root.stopTransferTimerLoop?.();root.resetTransientSelectionOperations?.();root.resetNavigationState?.();
       if(typeof root.showScreen==="function")root.showScreen("mainMenu",false);else void root.navigateTo?.("mainMenu",{addToHistory:false});
       root.refreshMainMenuExperience?.();
@@ -207,6 +221,11 @@
   function ptcNoteEnded(rivalryId){const id=String(rivalryId||"").trim().toLowerCase();if(/^pair_[0-9a-f]{64}$/.test(id))endedRivalryIds.add(id);}
   function ptcWatchPair(){try{const pair=root.CareerModePersistentNikDanielPair;if(!pair)return;if(!unsubscribePair&&typeof pair.subscribe==="function")unsubscribePair=pair.subscribe(next=>ptcNoteEnded(next?.closedRivalryId));ptcNoteEnded(pair.getState?.()?.closedRivalryId);}catch(_error){}}
   function ptcShellHasNoRivalry(request){try{ptcWatchPair();const s=ptcRivalryApi()?.getState?.(),b=s?.binding;return request.fromSetup===true&&endedRivalryIds.has(request.rivalryId)&&s?.connected===true&&s.attached!==true&&!s.rivalryId&&b?.saveId===request.saveId;}catch(_error){return false;}}
+  // Phoenix r100 FR4-04 (Fable FR4): ptcRefresh is not serialised with a close (ptcReportUnlessClosed calls it directly while
+  // ptcClose or ptcRetry runs). A refresh whose terminal read was answered before that close landed could then publish
+  // BLOCKED, READY or nothing over the verified CLOSED (or DELETED) the close had just published, for a moment, until the next
+  // wake read it again. After each await the refresh first keeps an end this page already holds for the same rivalry.
+  function ptcEndedHeld(request){const held=ptcCurrentState();return held&&held.rivalryId===request.rivalryId&&(held.phase==="DELETED"||(held.phase==="CLOSED"&&held.terminal===true))?held:null;}
   async function ptcRefreshNow(){
     const request=ptcRequest();if(!request)return ptcClear();
     // r79: a Showdown ended by the other manager (END SHOWDOWN) stays ended (a closed rivalry never reopens): no further read for it.
@@ -218,8 +237,10 @@
     // (the save or rivalry change) refreshes the new one. A held RECOVERY_PENDING close keeps its witness.
     let context;try{context=await ptcResolveContext(request);}catch(error){if(error?.code==="TERMINAL_CLOSE_RIVALRY_REQUIRED"&&(ptcOnOtherRivalry(request)||ptcShellHasNoRivalry(request))){const held=ptcCurrentState();return held?.phase==="RECOVERY_PENDING"?held:ptcClear();}throw error;}
     if(ptcRequest()?.key!==request.key)return null;
+    const endedBeforeRead=ptcEndedHeld(request);if(endedBeforeRead)return endedBeforeRead;
     const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
     if(ptcRequest()?.key!==request.key)return null;
+    const endedDuringRead=ptcEndedHeld(request);if(endedDuringRead)return endedDuringRead;
     // H1017-1: an unresolved close holds its exact witness. A verified closed read of the same final facts resolves it here;
     // an open, mismatched or failed read keeps RECOVERY_PENDING so TRY CLOSING AGAIN stays bound to that witness.
     const held=ptcCurrentState();
@@ -240,6 +261,7 @@
     if(!terminalRead||terminalRead.ok!==true)ptcFail(terminalRead?.code||"TERMINAL_CLOSE_READ_FAILED",terminalRead?.message||"The Showdown's closed status could not be checked.");
     let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==request.rivalryId)final=await finalApi.refresh();
     if(ptcRequest()?.key!==request.key)return null;
+    const endedDuringFinal=ptcEndedHeld(request);if(endedDuringFinal)return endedDuringFinal;
     if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==request.rivalryId)return ptcClear();
     const remote=ptcRemoteActive(context);
     if(!remote)return ptcPublish(request,{phase:"BLOCKED",rivalryId:request.rivalryId,terminal:false,finalReconciliation:ptcClone(final),message:"Final results are safe. Reconnect both players to close the Showdown.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
```

## PR #1674 DIFF: js/seasonFinalV10.js (+7 -1)
```diff
@@ -3365,7 +3365,7 @@ html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonE
         const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
         const result=await root.CareerModeSparkCompletedShowdownReader.readCompletedShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user,rivalryId});
         if(result?.status==="completed"&&result.rivalryId===rivalryId&&result.projection)entry.history={authoritative:true,phase:"HISTORY_CONVERGED",rivalryId,projection:result.projection,setupConfirmedAt:Number.isFinite(result.setupConfirmedAt)?result.setupConfirmedAt:null};
-        else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true)entry.stopped=true;
+        else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true){entry.stopped=true;entry.permanent=true;}
       }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=Date.now()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
     }
     return closedHistoryReads.get(rivalryId).history;
@@ -3378,6 +3378,12 @@ html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonE
     const closed=state("CareerModeProductionSharedTerminalClose"),entry=closedHistoryReads.get(closed?.rivalryId);
     if(closed?.phase!=="CLOSED"||!entry)return;
     await entry.promise;
+    // Phoenix r100 FR4-01 (Fable FR4): six failed reads in a row (Wi-Fi with no internet: the browser still says online, so all
+    // six run) used to stop them for the life of the page, and Final Winner kept "Trophy credits are unavailable" after the
+    // connection came back. The cap still ends the automatic retries, but a reconnect or the player coming back to the tab
+    // allows one more read each time (attempts stays at the cap, so a failure stops again at once). A failure stored in the
+    // game itself (permanent) stays stopped.
+    if(entry.stopped&&!entry.history&&!entry.permanent&&!entry.promise&&entry.retryTimer===null){entry.stopped=false;entry.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry.retryAt=0;}
     if(entry.history||entry.stopped||entry.retryTimer!==null||!sfDetailsVisible())return;
     entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,entry.retryAt-Date.now()));
   }
```

## PR #1674 FILE AT HEAD 630a8fe9: js/productionSharedJourneyEntry.js (906 lines in total), the functions around each change and their callers
### lines 234-268
```javascript
234:   function closeEndedThenNew(){
235:     if(closeEndedPromise)return closeEndedPromise;
236:     closeEndedPromise=(async()=>{
237:       let state=null,result=null;
238:       let pair=null;
239:       try{
240:         // Loaded first so its CLOSED listener hears this close (Codex #904: it is let go right after, below).
241:         pair=await loadScript("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);
242:         const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);
243:         if(!close||typeof close.refresh!=="function"||typeof close.close!=="function")throw new Error("Showdown close is unavailable.");
244:         close.install?.();
245:         state=close.getState?.()||null;
246:         if(!state||state.phase!=="CLOSED")state=await close.refresh();
247:         if(state&&state.phase==="READY")result=await close.close();
248:         else if(state&&state.phase==="RECOVERY_PENDING"&&typeof close.retry==="function")result=await close.retry();
249:         // Phoenix r100 FR4-03 (Fable FR4): the close was pending (BLOCKED, or a failed save) and a manager ended the Showdown
250:         // early (END SHOWDOWN) before this START: the read above finds it DELETED. It has ended for both players and is closed
251:         // for good, exactly what ptcClosedByRival answers as {ok:true,status:"deleted"} when the same END lands during the
252:         // close, so START goes on to the seasons screen instead of saying it could not be closed.
253:         const endedPhase=close.getState?.()?.phase;
254:         if(endedPhase!=="CLOSED"&&endedPhase!=="DELETED"&&result?.ok!==true){
255:           throw new Error(state&&state.phase==="BLOCKED"
256:             ?"This Showdown has ended. It closes when Daniel and Nik are both connected; nothing new was started."
257:             :(result&&result.message)||"This Showdown has ended but could not be closed. Nothing new was started.");
258:         }
259:       }catch(error){report("Could not close the ended Showdown",error);await openPersistentPairControls();return false;}
260:       // Codex #904 (P2): the pair keeps a CLOSED rivalry until Home is shown (the final screen still runs on it). This path leaves
261:       // for the seasons screen instead, so it lets the closed Showdown go now; otherwise START there would find it live again and
262:       // reopen the same screen. No read, no write.
263:       try{pair?.settleOnHome?.();}catch(_error){}
264:       const opened=seasonsHandOff?"seasons":typeof root.navigateTo==="function"?await root.navigateTo("createShowdown"):root.showScreen?.("createShowdown");
265:       return opened==="seasons"?opened:opened!==false;
266:     })().finally(()=>{closeEndedPromise=null;});
267:     return closeEndedPromise;
268:   }
```

## PR #1674 FILE AT HEAD 630a8fe9: js/productionSharedTerminalClose.js (462 lines in total), the functions around each change and their callers
### lines 162-201
```javascript
162:   }
163:   // r80 END SHOWDOWN: the Showdown was ended (this page's own terminal read saw it closed with no finish witness). This phone
164:   // leaves it for Home once and says so; History keeps it as Ended early. Phase names stay (DELETED).
165:   // 2.4.0: the Squad Management stage (#sqStage) sits over the game screens, so it is taken down first, also when Home already
166:   // shows under it; its open screen ends with no write (js/squadSheetStep.js end()).
167:   // Phoenix r100 (B2, twotabs end-showdown): the notice shows once per ended Showdown on this page, whichever path leaves it.
168:   // leaveEnded(rivalryId) is Journey Entry's path: a CONTINUE tapped on Home as END SHOWDOWN landed had found Home showing at
169:   // that moment (so nothing left it), then opened the ended Showdown's Career Start. Journey Entry calls it only after Terminal
170:   // Close itself holds the rivalry DELETED (a server read); it leaves for Home even when Home shows under the entry's layers.
171:   const endedNoticeShown=new Set();
172:   function ptcEndedNotice(rivalryId){const id=String(rivalryId||"");if(endedNoticeShown.has(id))return;endedNoticeShown.add(id);root.showAppNotice?.("This Showdown was ended for both players. Legacy keeps it as Ended early.","info",8000);}
173:   function ptcLeaveEnded(rivalryId){const held=ptcCurrentState();if(!held||held.phase!=="DELETED"||!rivalryId||held.rivalryId!==rivalryId)return false;ptcLeaveEndedShowdown(rivalryId,true);return true;}
174:   // Phoenix r100 FR4-02 (Fable FR4): the other phone's END SHOWDOWN can land while this phone has that Showdown's Career Start
175:   // open. Leaving for Home used to leave the panel itself open: hidden inside the Club screen (the next Showdown's Ball Game on
176:   // this page then showed the ended Showdown's Career Start) or, when the Club visuals had failed, still over Home on its
177:   // marble plate. It is closed here, with no read and no write, only while it belongs to this Showdown (the confirmed Setup's
178:   // rivalry, or none held any more). true when a Career Start was open.
179:   function ptcCloseCareerStart(rivalryId){
180:     try{
181:       const overlay=root.document?.getElementById("productionSharedCareerStartOverlay");if(!overlay||overlay.classList.contains("hidden"))return false;
182:       const setupRivalry=String(root.CareerModeProductionSharedShowdownSetup?.getState?.()?.rivalryId||"");if(setupRivalry&&rivalryId&&setupRivalry!==rivalryId)return false;
183:       const career=root.CareerModeProductionSharedCareerStart;if(typeof career?.closePanel==="function")career.closePanel();else overlay.classList.add("hidden");
184:       return true;
185:     }catch(_error){return false;}
186:   }
187:   function ptcLeaveEndedShowdown(rivalryId,fromEntry=false){
188:     // #1449 the Squad stage; E1 (2.4.0, Fable re-check 2) the Chamber Men stage, the roulette's panel and stage and the Prime
189:     // Pack takeover: each run on screen for this Showdown ends at once (no write after it) and its stage goes, so the notice
190:     // below and Home are never covered.
191:     for(const step of ["CareerModeSquadSheetStep","CareerModeChamberMenStep","CareerModeRosterRouletteStep","CareerModeIconGuessStep"])try{root[step]?.end?.(rivalryId);}catch(_error){}
192:     try{
193:       const home=root.document?.getElementById("mainMenu");
194:       const careerStartClosed=ptcCloseCareerStart(rivalryId);
195:       if(home&&!home.classList.contains("hidden")&&!fromEntry){if(careerStartClosed)ptcEndedNotice(rivalryId);return;}
196:       root.stopTransferTimerLoop?.();root.resetTransientSelectionOperations?.();root.resetNavigationState?.();
197:       if(typeof root.showScreen==="function")root.showScreen("mainMenu",false);else void root.navigateTo?.("mainMenu",{addToHistory:false});
198:       root.refreshMainMenuExperience?.();
199:       ptcEndedNotice(rivalryId);
200:     }catch(_error){}
201:   }
```
### lines 212-273
```javascript
212:   function ptcOnOtherRivalry(request){try{const s=ptcRivalryApi()?.getState?.(),id=String(s?.rivalryId||"").trim().toLowerCase();return s?.attached===true&&/^pair_[0-9a-f]{64}$/.test(id)&&id!==request.rivalryId;}catch(_error){return false;}}
213:   // r80: right after END SHOWDOWN on this phone, START (or Nik's JOIN) opens a new save shell before its rivalry is attached.
214:   // The shell's marker names no rivalry, so the request borrows the ended Showdown's Shared Setup still held in page memory,
215:   // and Connected Rivalry, now read for the new shell, has no rivalry attached at all. That ended rivalry is not this shell's
216:   // Showdown, so there is nothing to close here and nothing to report. Quiet only when all of these hold: the rivalry was
217:   // borrowed from that Setup, this page saw that exact rivalry end (it held it CLOSED or DELETED, or the pair let it go as
218:   // closed: END on this phone or on the other one), and Connected Rivalry answered for this exact save with nothing attached.
219:   // A live Showdown whose pointer is missing on this device (a new browser continuing) has not ended, so it still reports.
220:   const endedRivalryIds=new Set();let unsubscribePair=null;
221:   function ptcNoteEnded(rivalryId){const id=String(rivalryId||"").trim().toLowerCase();if(/^pair_[0-9a-f]{64}$/.test(id))endedRivalryIds.add(id);}
222:   function ptcWatchPair(){try{const pair=root.CareerModePersistentNikDanielPair;if(!pair)return;if(!unsubscribePair&&typeof pair.subscribe==="function")unsubscribePair=pair.subscribe(next=>ptcNoteEnded(next?.closedRivalryId));ptcNoteEnded(pair.getState?.()?.closedRivalryId);}catch(_error){}}
223:   function ptcShellHasNoRivalry(request){try{ptcWatchPair();const s=ptcRivalryApi()?.getState?.(),b=s?.binding;return request.fromSetup===true&&endedRivalryIds.has(request.rivalryId)&&s?.connected===true&&s.attached!==true&&!s.rivalryId&&b?.saveId===request.saveId;}catch(_error){return false;}}
224:   // Phoenix r100 FR4-04 (Fable FR4): ptcRefresh is not serialised with a close (ptcReportUnlessClosed calls it directly while
225:   // ptcClose or ptcRetry runs). A refresh whose terminal read was answered before that close landed could then publish
226:   // BLOCKED, READY or nothing over the verified CLOSED (or DELETED) the close had just published, for a moment, until the next
227:   // wake read it again. After each await the refresh first keeps an end this page already holds for the same rivalry.
228:   function ptcEndedHeld(request){const held=ptcCurrentState();return held&&held.rivalryId===request.rivalryId&&(held.phase==="DELETED"||(held.phase==="CLOSED"&&held.terminal===true))?held:null;}
229:   async function ptcRefreshNow(){
230:     const request=ptcRequest();if(!request)return ptcClear();
231:     // r79: a Showdown ended by the other manager (END SHOWDOWN) stays ended (a closed rivalry never reopens): no further read for it.
232:     // r86 (red team #6): the same holds for a verified CLOSED one. The Champion screen's 45 s timer wake re-read it (~320 billed/hour).
233:     const ended=ptcCurrentState();if(ended?.phase==="DELETED"||(ended?.phase==="CLOSED"&&ended.terminal===true&&ended.rivalryId===request.rivalryId))return ended;
234:     await ptcBootstrap();
235:     // r79: right after a delete and a new JOIN, the page's rivalry can already be the new Showdown while this Showdown's request
236:     // (the old one) is still on screen for a moment. That is not a failure to report: this page has moved on, and the next wake
237:     // (the save or rivalry change) refreshes the new one. A held RECOVERY_PENDING close keeps its witness.
238:     let context;try{context=await ptcResolveContext(request);}catch(error){if(error?.code==="TERMINAL_CLOSE_RIVALRY_REQUIRED"&&(ptcOnOtherRivalry(request)||ptcShellHasNoRivalry(request))){const held=ptcCurrentState();return held?.phase==="RECOVERY_PENDING"?held:ptcClear();}throw error;}
239:     if(ptcRequest()?.key!==request.key)return null;
240:     const endedBeforeRead=ptcEndedHeld(request);if(endedBeforeRead)return endedBeforeRead;
241:     const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
242:     if(ptcRequest()?.key!==request.key)return null;
243:     const endedDuringRead=ptcEndedHeld(request);if(endedDuringRead)return endedDuringRead;
244:     // H1017-1: an unresolved close holds its exact witness. A verified closed read of the same final facts resolves it here;
245:     // an open, mismatched or failed read keeps RECOVERY_PENDING so TRY CLOSING AGAIN stays bound to that witness.
246:     const held=ptcCurrentState();
247:     const deletedRead=terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed";
248:     const publishDeleted=()=>{try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcDeletedState(request,terminalRead));};
249:     if(held?.phase==="RECOVERY_PENDING"&&held.intent){
250:       // Codex #910: a pending close whose rivalry the other phone has since deleted (closed, no witness, so this close never
251:       // landed) is resolved as DELETED instead of being held and retried against a closed rivalry.
252:       if(deletedRead)return publishDeleted();
253:       if(terminalRead?.ok===true&&terminalRead.terminal===true&&ptcSameFinalResult(terminalRead,held.intent)){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
254:       return held;
255:     }
256:     if(terminalRead?.ok===true&&terminalRead.terminal===true){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
257:     // r79: DELETE CURRENT SHOWDOWN on the other phone closed this rivalry without a terminal witness. This same read (no extra one)
258:     // says so; this page then lets the dead Showdown go like the CLOSE path does (session forgotten, drafts swept) and announces
259:     // DELETED, so the pair holds the rivalry as closed and the next JOIN is not blocked by the deleted Showdown.
260:     if(deletedRead)return publishDeleted();
261:     if(!terminalRead||terminalRead.ok!==true)ptcFail(terminalRead?.code||"TERMINAL_CLOSE_READ_FAILED",terminalRead?.message||"The Showdown's closed status could not be checked.");
262:     let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==request.rivalryId)final=await finalApi.refresh();
263:     if(ptcRequest()?.key!==request.key)return null;
264:     const endedDuringFinal=ptcEndedHeld(request);if(endedDuringFinal)return endedDuringFinal;
265:     if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==request.rivalryId)return ptcClear();
266:     const remote=ptcRemoteActive(context);
267:     if(!remote)return ptcPublish(request,{phase:"BLOCKED",rivalryId:request.rivalryId,terminal:false,finalReconciliation:ptcClone(final),message:"Final results are safe. Reconnect both players to close the Showdown.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
268:     const intent=protocol.prepare(final,{sessionId:remote.sessionId});
269:     const failed=automaticAttempts.get(ptcAutomaticKey(context))?.failed===true;
270:     const ready=ptcPublish(request,{phase:"READY",rivalryId:request.rivalryId,sessionId:remote.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:!failed,automaticCloseFailed:failed,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
271:     ptcScheduleAutomaticClose(context);
272:     return ready;
273:   }
```

## PR #1674 FILE AT HEAD 630a8fe9: js/seasonFinalV10.js (3465 lines in total), the functions around each change and their callers
### lines 3352-3372
```javascript
3352:   function sfClosedHistory(rivalryId){
3353:     if(!closedHistoryReads.has(rivalryId))closedHistoryReads.set(rivalryId,{history:null,promise:null,retryAt:0,attempts:0,retryTimer:null});
3354:     const entry=closedHistoryReads.get(rivalryId);
3355:     // r86 (red team #7): a failure stored in the game itself stops the retries, and the rest stop after six attempts (about a
3356:     // minute of backoff); the partial Final Winner stays on screen either way.
3357:     if(!entry.history&&!entry.promise&&!entry.stopped&&Date.now()>=entry.retryAt&&(!entry.attempts||sfDetailsVisible())){
3358:       entry.attempts++;
3359:       entry.promise=Promise.resolve().then(async()=>{
3360:         if(!root.CareerModeSparkCompletedShowdownReader)await root.loadRuntimeScript("career-completed-reader","js/sparkCompletedShowdownReader.js",()=>Boolean(root.CareerModeSparkCompletedShowdownReader));
3361:         const runtime=root.CareerModeProductionFirebaseRuntime,account=state("CareerModeSparkConnectedAccount");
3362:         if(!account?.connected||!runtime)return;
3363:         const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices()),user=services?.auth?.currentUser;
3364:         if(!services?.ok||!user||user.uid!==account.accountId)return;
3365:         const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
3366:         const result=await root.CareerModeSparkCompletedShowdownReader.readCompletedShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user,rivalryId});
3367:         if(result?.status==="completed"&&result.rivalryId===rivalryId&&result.projection)entry.history={authoritative:true,phase:"HISTORY_CONVERGED",rivalryId,projection:result.projection,setupConfirmedAt:Number.isFinite(result.setupConfirmedAt)?result.setupConfirmedAt:null};
3368:         else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true){entry.stopped=true;entry.permanent=true;}
3369:       }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=Date.now()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
3370:     }
3371:     return closedHistoryReads.get(rivalryId).history;
3372:   }
```
### lines 3376-3389
```javascript
3376:   async function sfRetryClosedHistory(){
3377:     if(!sfDetailsVisible())return;
3378:     const closed=state("CareerModeProductionSharedTerminalClose"),entry=closedHistoryReads.get(closed?.rivalryId);
3379:     if(closed?.phase!=="CLOSED"||!entry)return;
3380:     await entry.promise;
3381:     // Phoenix r100 FR4-01 (Fable FR4): six failed reads in a row (Wi-Fi with no internet: the browser still says online, so all
3382:     // six run) used to stop them for the life of the page, and Final Winner kept "Trophy credits are unavailable" after the
3383:     // connection came back. The cap still ends the automatic retries, but a reconnect or the player coming back to the tab
3384:     // allows one more read each time (attempts stays at the cap, so a failure stops again at once). A failure stored in the
3385:     // game itself (permanent) stays stopped.
3386:     if(entry.stopped&&!entry.history&&!entry.permanent&&!entry.promise&&entry.retryTimer===null){entry.stopped=false;entry.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry.retryAt=0;}
3387:     if(entry.history||entry.stopped||entry.retryTimer!==null||!sfDetailsVisible())return;
3388:     entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,entry.retryAt-Date.now()));
3389:   }
```

## PR #1678 DIFF: js/onlinePlayerIdentity.js (+1 -1)
```diff
@@ -159,7 +159,7 @@ async function openCanonicalStart(options={}){if(canonicalStartFlowPromise)retur
 async function openCanonicalNoteJoin(decision,tap=null){await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair;if(tap&&tap.resend&&tap.leftHomeSeq!==joinTapLeftHomeSeq){configureOnlineProductSurface();return null;}noteJoinBusy=true;configureOnlineProductSurface();let joined=null;try{joined=await pair.joinPairing(pair.buildPlayerJoinCode(decision.rivalryId),{managerRole:"playerTwo"});}finally{noteJoinBusy=false;configureOnlineProductSurface();}if(!joined||joined.connectionState!=="active"){/* r100 B6: a JOIN tap the network cut (unanswered: never a refusal the provider answered, joinRefused) stays on Home and is made once more when the network is back */if(tap&&state.managerId==="nik"&&joinTapOffline(tap.tapSeq)&&(!joined||joined.status==="error"&&joined.joinRefused!==true||joined.status==="unavailable")){/* Codex #1598: a tap whose checks were still running when Nik left Home is forgotten too (never armed later) */if(!tap.resend&&tap.leftHomeSeq===joinTapLeftHomeSeq)armJoinTapResend(decision.rivalryId);configureOnlineProductSurface();return joined;}await openCanonicalShowdownJoin({pair:joined&&joined.status!=="unavailable"?joined:null});}return joined;}
 async function pairAgainFirst(){const modes=await loadShowdownModes();const result=modes&&typeof modes.unpairForPairAgain==="function"?await modes.unpairForPairAgain():null;if(!result||result.ok!==true)throw new Error(result?.message||"The pairing could not be reset right now. Try again.");return result;}
 async function openCanonicalShowdownJoin(options={}){/* r79 PR3: a JOIN decision that names Daniel's note (reload recovery, locked-wheel CONTINUE) joins it like the Home tile. */if(options&&options.decision&&options.decision.action==="join"&&options.decision.rivalryId)return openCanonicalNoteJoin(options.decision);/* r79 PR4: the partner unpaired; reset this side and pair again. */if(options&&options.decision&&options.decision.action==="pair-again"){await pairAgainFirst().catch(error=>root.reportApplicationError?.("Could not pair again",error));return openCanonicalStart();}if(canonicalJoinPromise)return canonicalJoinPromise;canonicalJoinPromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const layer=await loadOnlineDependency("connect-players-screen","js/connectPlayersScreenV10.js",()=>root.CareerModeConnectPlayersScreenV10);await layer.open({sync:false});/* r79: a pair state START has just read is reused, so opening JOIN costs no second read. */const known=options&&options.pair&&options.pair.status!=="unavailable"?options.pair:null;const pair=root.CareerModePersistentNikDanielPair,first=known||await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(!next||next.status==="unavailable")throw new Error("Player connection is temporarily unavailable.");pair.render?.();const panel=root.document?.getElementById("persistentNikDanielPairPanel");panel?.scrollIntoView?.({block:"center"});panel?.querySelector("#persistentNikDanielPairCode,button")?.focus?.();return next;})().catch(error=>{root.reportApplicationError?.("Could not join Daniel's Showdown",error);return null;}).finally(()=>{canonicalJoinPromise=null;});return canonicalJoinPromise;}
-async function openCanonicalCareerContinue(){if(canonicalContinuePromise)return canonicalContinuePromise;canonicalContinuePromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair,first=await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(next?.connectionState==="active"&&next.rivalryId)return pair.continuePair();/* r96 F3b (Sol 6.2 SS-01): a refresh right after the final CONFIRM SEASON can find the Showdown closed by this read; the Showdown Champion this page was entering or is due to show takes over (js/productionSharedJourneyEntry.js, CLOSED with its witness only), never START's "Waiting for Daniel" */const champion=root.CareerModeProductionSharedJourneyEntry?.championTakingOver?.(next);if(champion)return Promise.resolve(champion).then(()=>next,()=>next);/* With nothing live, both managers follow the same START decision as Home (r87 Fable F4-07: Nik too, so his CONTINUE after the other phone ENDED joins Daniel's note or waits, never a bare paste box). */return openCanonicalStart();})().catch(error=>{root.reportApplicationError?.("Could not continue the career",error);return null;}).finally(()=>{canonicalContinuePromise=null;applyHomeContinueChecking();});applyHomeContinueChecking();return canonicalContinuePromise;}
+async function openCanonicalCareerContinue(){if(canonicalContinuePromise)return canonicalContinuePromise;canonicalContinuePromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair,before=pair.getState?.(),wasLive=Boolean(before&&before.rivalryId&&before.connectionState==="active"),first=await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(next?.connectionState==="active"&&next.rivalryId)return pair.continuePair();/* r96 F3b (Sol 6.2 SS-01): a refresh right after the final CONFIRM SEASON can find the Showdown closed by this read; the Showdown Champion this page was entering or is due to show takes over (js/productionSharedJourneyEntry.js, CLOSED with its witness only), never START's "Waiting for Daniel" */const champion=root.CareerModeProductionSharedJourneyEntry?.championTakingOver?.(next);if(champion)return Promise.resolve(champion).then(()=>next,()=>next);/* With nothing live, both managers follow the same START decision as Home (r87 Fable F4-07: Nik too, so his CONTINUE after the other phone ENDED joins Daniel's note or waits, never a bare paste box). FR3-02 (Fable FR3): a CONTINUE of a Showdown this page still held as live is a LIVE tap (Phoenix B2, #1614): if it has ended it stays on Home, which now reads as having none, instead of opening the seasons screen. */return openCanonicalStart({liveTap:wasLive});})().catch(error=>{root.reportApplicationError?.("Could not continue the career",error);return null;}).finally(()=>{canonicalContinuePromise=null;applyHomeContinueChecking();});applyHomeContinueChecking();return canonicalContinuePromise;}
 function subscribeOnlineIdentity(fn){if(typeof fn!=="function")return()=>{};listeners.add(fn);return()=>listeners.delete(fn);}
 // Codex #904 (P2): Home's START / JOIN tile answers the tap at once. While START works out what to do (Nik's fresh partner and
 // note check, which can wait for the note listener's first delivery, then the pair read) the tile reads "Checking…" and is
```

## PR #1678 DIFF: js/persistentNikDanielPair.js (+13 -5)
```diff
@@ -147,10 +147,14 @@
          poll stops, because Nik's JOIN closes the code: a reload (or any refresh) that read the pair link just before his join
          landed and the code just after it saw "pending" with a closed code and stopped for good, so Daniel sat on WAITING. */
       if(!pairWaitLastLookDue(key)){pairClearWaitingTimer();return;}
-      if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
-      if(Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
+      /* FR3-01 (Fable FR3): the look's window runs only while a waiting screen is shown. Off it (tab hidden, another screen)
+         the window starts again when it is shown, checked every 15 s with no read, for at most 30 min of waiting. */
+      const shown=pairWaitScreenShown();
+      if(!shown){pairWaitLastLookUntil=0;if(Date.now()-pairWaitSince>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}}
+      else if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
+      if(shown&&Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
-      pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},PAIR_WAIT_FAST_MS);pairWaitTimer?.unref?.();return;
+      pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},shown?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS);pairWaitTimer?.unref?.();return;
     }
     if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
     const delay=Math.max(0,Math.min(Date.now()-pairWaitSince<PAIR_WAIT_WINDOW_MS?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS,pairWaitStopAt()-Date.now()));
@@ -169,14 +173,18 @@
       const key=pairWaitingKey();
       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
+      /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads */
+      if(woken&&(state.busy||pairInitializePromise))pairWaitCheckedAt=0;
       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
         pairWaitCheckedAt=Date.now();
-        /* r100 B6: past the code's end this is the one last look; it is used up even if the read fails */
-        if(Date.now()>=pairWaitStopAt()){pairWaitLastLookKey=key;lastLook=true;}
+        /* r100 B6: past the code's end this is the one last look. FR3-01: it is used up once its read has answered; a read that
+           fails is tried again on the next check while the look's window lasts */
+        if(Date.now()>=pairWaitStopAt())lastLook=true;
         // Same read as CHECK STATUS (pair link + rivalry); the panel is only re-rendered when the connection changed.
         // r87 Fable F3-04: only these two documents are read fresh, never every read of the page.
         const context=await pairResolveContext(),budget=root.CareerModeFirestoreBudget;if(typeof budget?.wantFresh==="function"){for(const ref of [pairLinkReference(context),pairRivalryReference(context,state.rivalryId)])if(typeof ref?.path==="string"&&ref.path)budget.wantFresh(ref.path);}
         const link=await pairReadPairLink(context);
+        if(lastLook)pairWaitLastLookKey=key;
         if(pairWaitingKey()===key&&(!link||link.rivalryId!==state.rivalryId||link.connectionState!==state.connectionState)){
           await pairInitialize({force:true});
           // r79: Nik joined the very rivalry this device was waiting on, so Daniel goes on into the Showdown by himself.
```

## PR #1678 DIFF: js/sparkRemoteJoining.js (+11 -4)
```diff
@@ -268,8 +268,10 @@
       const context=await srjResolveContext();
       if(generation!==srjWaitGeneration||!srjPendingContextMatches(context)||!srjHostWaitingForJoin(sessionId))return;
       const result=await context.protocol.readSession(srjOperationOptions(context,sessionId));
-      settled=Boolean(result&&result.ok===true);
-      if(generation===srjWaitGeneration&&srjHostWaitingForJoin(sessionId)&&!srjState.busy&&result&&result.ok===true&&result.state!=="open")srjAcceptResult(result,context,"host",result.state==="active"?"The other manager joined. Private session is active with exactly the two paired rivalry accounts.":`Private session refreshed at revision ${result.revision}.`);
+      /* FR3-03 (Fable FR3): a join it read but could not take now (busy) is not settled: the next 4 s check reads again */
+      const read=Boolean(result&&result.ok===true),take=read&&result.state!=="open"&&generation===srjWaitGeneration&&srjHostWaitingForJoin(sessionId)&&!srjState.busy;
+      settled=read&&(result.state==="open"||take);
+      if(take)srjAcceptResult(result,context,"host",result.state==="active"?"The other manager joined. Private session is active with exactly the two paired rivalry accounts.":`Private session refreshed at revision ${result.revision}.`);
     }catch(_error){}
     finally{srjJoinCheckedAt=settled?Date.now():0;}
   }
@@ -416,13 +418,16 @@
   function srjOfferWaitPath(generation){return srjOfferWaitRivalryId&&generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjHasNonterminalSession()&&root.document?.visibilityState!=="hidden"?`rivalries/${srjOfferWaitRivalryId}/sessionOffers/current`:null;}
   function srjWatchOfferWait(generation){const budget=srjBudget();if(!budget)return null;let path=null;try{path=srjOfferWaitPath(generation);}catch(_error){path=null;}try{budget.watchWaitPoint("remote-join-offer",path,()=>srjOfferWake(generation));}catch(_error){}return path;}
   function srjOfferWake(generation){
+    /* FR3-03: a wake while busy cannot check now; it lets no timed check stand down, so the next 3 s check reads */
+    if(generation===srjWaitGeneration&&srjState.busy)srjOfferCheckedAt=0;
     if(generation!==srjWaitGeneration||srjState.busy||srjState.auto!=="waiting"||srjState.waitRetry||srjHasNonterminalSession())return;
     srjOfferWaking=generation;
     void srjCheckForOffer(generation).finally(()=>{if(srjOfferWaking===generation)srjOfferWaking=null;if(generation===srjWaitGeneration)srjWatchOfferWait(generation);});
   }
   function srjJoinWaitPath(sessionId){return srjHostWaitingForJoin(sessionId)&&!srjState.waitRetry&&srjState.rivalryId&&root.document?.visibilityState!=="hidden"?`rivalries/${srjState.rivalryId}/sessions/${sessionId}`:null;}
   function srjWatchJoinWait(sessionId,generation){const budget=srjBudget();if(!budget)return null;let path=null;try{path=generation===srjWaitGeneration?srjJoinWaitPath(sessionId):null;}catch(_error){path=null;}try{budget.watchWaitPoint("remote-join-session",path,()=>srjJoinWake(sessionId,generation));}catch(_error){}return path;}
   function srjJoinWake(sessionId,generation){
+    if(generation===srjWaitGeneration&&srjState.busy)srjJoinCheckedAt=0;
     if(generation!==srjWaitGeneration||srjState.busy||srjState.waitRetry||!srjHostWaitingForJoin(sessionId))return;
     srjJoinWaking=generation;
     void srjCheckForJoin(sessionId,generation).finally(()=>{if(srjJoinWaking===generation)srjJoinWaking=null;if(generation===srjWaitGeneration)srjWatchJoinWait(sessionId,generation);});
@@ -515,10 +520,12 @@
     let settled=false;
     try{
       const context=await srjResolveContext(),offer=await srjReadOffer(context);
-      if(generation===srjWaitGeneration&&offer&&offer.hostAccountId!==context.accountId&&offer.expiresAtEpochMs>srjClockNow()+SRJ_OFFER_MIN_LIFE_MS&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession()){
+      /* FR3-03 (Fable FR3): only "no offer to join" settles; an offer this wait could not take now (busy) is checked again */
+      const joinable=Boolean(offer&&offer.hostAccountId!==context.accountId&&offer.expiresAtEpochMs>srjClockNow()+SRJ_OFFER_MIN_LIFE_MS);
+      if(generation===srjWaitGeneration&&joinable&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession()){
         const adopted=await srjAdopt(context,offer.sessionId,"peer",true,generation);
         if(adopted){settled=true;srjSetState({auto:null,waitRetry:false});return;}
-      }else settled=true;
+      }else settled=!joinable;
     }catch(_error){}
     finally{srjOfferCheckedAt=settled?Date.now():0;}
   }
```

## PR #1678 FILE AT HEAD 28588189: js/onlinePlayerIdentity.js (199 lines in total), the functions around each change and their callers
### lines 162-162
```javascript
162: async function openCanonicalCareerContinue(){if(canonicalContinuePromise)return canonicalContinuePromise;canonicalContinuePromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair,before=pair.getState?.(),wasLive=Boolean(before&&before.rivalryId&&before.connectionState==="active"),first=await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(next?.connectionState==="active"&&next.rivalryId)return pair.continuePair();/* r96 F3b (Sol 6.2 SS-01): a refresh right after the final CONFIRM SEASON can find the Showdown closed by this read; the Showdown Champion this page was entering or is due to show takes over (js/productionSharedJourneyEntry.js, CLOSED with its witness only), never START's "Waiting for Daniel" */const champion=root.CareerModeProductionSharedJourneyEntry?.championTakingOver?.(next);if(champion)return Promise.resolve(champion).then(()=>next,()=>next);/* With nothing live, both managers follow the same START decision as Home (r87 Fable F4-07: Nik too, so his CONTINUE after the other phone ENDED joins Daniel's note or waits, never a bare paste box). FR3-02 (Fable FR3): a CONTINUE of a Showdown this page still held as live is a LIVE tap (Phoenix B2, #1614): if it has ended it stays on Home, which now reads as having none, instead of opening the seasons screen. */return openCanonicalStart({liveTap:wasLive});})().catch(error=>{root.reportApplicationError?.("Could not continue the career",error);return null;}).finally(()=>{canonicalContinuePromise=null;applyHomeContinueChecking();});applyHomeContinueChecking();return canonicalContinuePromise;}
```

## PR #1678 FILE AT HEAD 28588189: js/persistentNikDanielPair.js (750 lines in total), the functions around each change and their callers
### lines 141-162
```javascript
141:   function pairSyncWaitingPoll(){
142:     pairWaitWatch();
143:     const key=pairWaitingKey();if(!key){if(pairWaitKey)pairWaitEndedKey=pairWaitKey;pairWaitKey="";pairWaitSince=0;pairWaitLastLookKey="";pairWaitLastLookUntil=0;pairClearWaitingTimer();return;}
144:     if(key!==pairWaitKey){pairWaitKey=key;pairWaitSince=Date.now();pairWaitLastLookKey="";pairWaitLastLookUntil=0;}
145:     if(Date.now()>=pairWaitStopAt()){
146:       /* r100 B6 (Ironman reload at home-join): a code seen closed or expired gets ONE last look (the same two reads) before the
147:          poll stops, because Nik's JOIN closes the code: a reload (or any refresh) that read the pair link just before his join
148:          landed and the code just after it saw "pending" with a closed code and stopped for good, so Daniel sat on WAITING. */
149:       if(!pairWaitLastLookDue(key)){pairClearWaitingTimer();return;}
150:       /* FR3-01 (Fable FR3): the look's window runs only while a waiting screen is shown. Off it (tab hidden, another screen)
151:          the window starts again when it is shown, checked every 15 s with no read, for at most 30 min of waiting. */
152:       const shown=pairWaitScreenShown();
153:       if(!shown){pairWaitLastLookUntil=0;if(Date.now()-pairWaitSince>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}}
154:       else if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
155:       if(shown&&Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
156:       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
157:       pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},shown?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS);pairWaitTimer?.unref?.();return;
158:     }
159:     if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
160:     const delay=Math.max(0,Math.min(Date.now()-pairWaitSince<PAIR_WAIT_WINDOW_MS?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS,pairWaitStopAt()-Date.now()));
161:     pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},delay);pairWaitTimer?.unref?.();
162:   }
```
### lines 167-201
```javascript
167:   async function pairWaitingPollTick(woken=false){
168:     if(pairWaitTicking){if(woken)pairWaitWokenAgain=true;return;}
169:     /* r87 Fable F4-04: the code just expired: redraw once (Home tile and panel say so), no read; the poll then stays stopped */
170:     if(pairWaitingKey()&&Date.now()>=pairWaitStopAt()&&!pairWaitLastLookDue(pairWaitingKey())){pairSetState({});return;}
171:     let lastLook=false;pairWaitTicking=true;
172:     try{
173:       const key=pairWaitingKey();
174:       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
175:       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
176:       /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads */
177:       if(woken&&(state.busy||pairInitializePromise))pairWaitCheckedAt=0;
178:       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
179:         pairWaitCheckedAt=Date.now();
180:         /* r100 B6: past the code's end this is the one last look. FR3-01: it is used up once its read has answered; a read that
181:            fails is tried again on the next check while the look's window lasts */
182:         if(Date.now()>=pairWaitStopAt())lastLook=true;
183:         // Same read as CHECK STATUS (pair link + rivalry); the panel is only re-rendered when the connection changed.
184:         // r87 Fable F3-04: only these two documents are read fresh, never every read of the page.
185:         const context=await pairResolveContext(),budget=root.CareerModeFirestoreBudget;if(typeof budget?.wantFresh==="function"){for(const ref of [pairLinkReference(context),pairRivalryReference(context,state.rivalryId)])if(typeof ref?.path==="string"&&ref.path)budget.wantFresh(ref.path);}
186:         const link=await pairReadPairLink(context);
187:         if(lastLook)pairWaitLastLookKey=key;
188:         if(pairWaitingKey()===key&&(!link||link.rivalryId!==state.rivalryId||link.connectionState!==state.connectionState)){
189:           await pairInitialize({force:true});
190:           // r79: Nik joined the very rivalry this device was waiting on, so Daniel goes on into the Showdown by himself.
191:           if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key){/* r79 PR3: a real first pairing: Daniel writes his partner record (this read just saw the rivalry ACTIVE with Nik in playerTwo; the write re-reads it) alongside the auto-continue, so the continue is never delayed by it. */const recording=pairRecordRealPairing(state.rivalryId,"playerOne");await pairAutoContinueAfterConnect();await recording;}
192:         }
193:       }
194:     }catch(_error){/* r100 B6 JOIN speed: a check that failed lets no timed check stand down */pairWaitCheckedAt=0;}
195:     finally{pairWaitTicking=false;}
196:     /* r100 B6: after the last look a code still waiting is drawn as expired (as the stop's redraw did) */
197:     if(lastLook&&pairWaitingKey()){pairSetState({});return;}
198:     /* r100 B6 JOIN speed: a wake that came while this check ran is answered now, not on the next timed check */
199:     if(pairWaitWokenAgain){pairWaitWokenAgain=false;if(pairWaitingKey()){pairClearWaitingTimer();void pairWaitingPollTick(true);return;}}
200:     pairSyncWaitingPoll();
201:   }
```

## PR #1678 FILE AT HEAD 28588189: js/sparkRemoteJoining.js (836 lines in total), the functions around each change and their callers
### lines 263-277
```javascript
263:   async function srjCheckForJoinOnce(sessionId,generation){
264:     /* r100 B6 JOIN speed: only a check that read the session lets the timed checks stand down (a failed read checks again on the next 4 s check) */
265:     let settled=false;
266:     try{
267:       root.CareerModeFirestoreBudget?.wantFresh?.();
268:       const context=await srjResolveContext();
269:       if(generation!==srjWaitGeneration||!srjPendingContextMatches(context)||!srjHostWaitingForJoin(sessionId))return;
270:       const result=await context.protocol.readSession(srjOperationOptions(context,sessionId));
271:       /* FR3-03 (Fable FR3): a join it read but could not take now (busy) is not settled: the next 4 s check reads again */
272:       const read=Boolean(result&&result.ok===true),take=read&&result.state!=="open"&&generation===srjWaitGeneration&&srjHostWaitingForJoin(sessionId)&&!srjState.busy;
273:       settled=read&&(result.state==="open"||take);
274:       if(take)srjAcceptResult(result,context,"host",result.state==="active"?"The other manager joined. Private session is active with exactly the two paired rivalry accounts.":`Private session refreshed at revision ${result.revision}.`);
275:     }catch(_error){}
276:     finally{srjJoinCheckedAt=settled?Date.now():0;}
277:   }
```
### lines 420-434
```javascript
420:   function srjOfferWake(generation){
421:     /* FR3-03: a wake while busy cannot check now; it lets no timed check stand down, so the next 3 s check reads */
422:     if(generation===srjWaitGeneration&&srjState.busy)srjOfferCheckedAt=0;
423:     if(generation!==srjWaitGeneration||srjState.busy||srjState.auto!=="waiting"||srjState.waitRetry||srjHasNonterminalSession())return;
424:     srjOfferWaking=generation;
425:     void srjCheckForOffer(generation).finally(()=>{if(srjOfferWaking===generation)srjOfferWaking=null;if(generation===srjWaitGeneration)srjWatchOfferWait(generation);});
426:   }
427:   function srjJoinWaitPath(sessionId){return srjHostWaitingForJoin(sessionId)&&!srjState.waitRetry&&srjState.rivalryId&&root.document?.visibilityState!=="hidden"?`rivalries/${srjState.rivalryId}/sessions/${sessionId}`:null;}
428:   function srjWatchJoinWait(sessionId,generation){const budget=srjBudget();if(!budget)return null;let path=null;try{path=generation===srjWaitGeneration?srjJoinWaitPath(sessionId):null;}catch(_error){path=null;}try{budget.watchWaitPoint("remote-join-session",path,()=>srjJoinWake(sessionId,generation));}catch(_error){}return path;}
429:   function srjJoinWake(sessionId,generation){
430:     if(generation===srjWaitGeneration&&srjState.busy)srjJoinCheckedAt=0;
431:     if(generation!==srjWaitGeneration||srjState.busy||srjState.waitRetry||!srjHostWaitingForJoin(sessionId))return;
432:     srjJoinWaking=generation;
433:     void srjCheckForJoin(sessionId,generation).finally(()=>{if(srjJoinWaking===generation)srjJoinWaking=null;if(generation===srjWaitGeneration)srjWatchJoinWait(sessionId,generation);});
434:   }
```
### lines 516-531
```javascript
516:   async function srjCheckForOfferOnce(generation){
517:     /* r100 B6 JOIN speed: only a check that found nothing to do lets the timed checks stand down. A failed read, or an offer it
518:        could not join (another tab of this phone joined it a moment earlier), is checked again on the next 3 s check as before:
519:        the listener wakes only on a change, and none may come. */
520:     let settled=false;
521:     try{
522:       const context=await srjResolveContext(),offer=await srjReadOffer(context);
523:       /* FR3-03 (Fable FR3): only "no offer to join" settles; an offer this wait could not take now (busy) is checked again */
524:       const joinable=Boolean(offer&&offer.hostAccountId!==context.accountId&&offer.expiresAtEpochMs>srjClockNow()+SRJ_OFFER_MIN_LIFE_MS);
525:       if(generation===srjWaitGeneration&&joinable&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession()){
526:         const adopted=await srjAdopt(context,offer.sessionId,"peer",true,generation);
527:         if(adopted){settled=true;srjSetState({auto:null,waitRetry:false});return;}
528:       }else settled=!joinable;
529:     }catch(_error){}
530:     finally{srjOfferCheckedAt=settled?Date.now():0;}
531:   }
```

(End of packet FX4. Answer with the report only.)

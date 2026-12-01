# Fable 5.2 bounded hunt G12: End of a Showdown: Terminal Close once, Sacked end, Final Winner shown, History and career at once

You are an independent red-team reviewer on a BOUNDED hunt: one narrow area of the game. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 10 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo). Each plays on his own phone or Chromebook, and both share one Firebase Firestore database (Spark free tier, billing off: every read and write counts; the Firestore cache is memory-only).
- Sign-in is a Google popup (Firebase Auth). Permanent pairing: Daniel's phone shows a code, Nik taps JOIN on Home; UNPAIR in Settings. Only Daniel starts a Showdown and picks 1, 3, 5 or 10 seasons.
- Setup (once per Showdown): League Roulette picks the league (balls dropped turn by turn), then Ball Game (club assignment) deals each manager his club, then Career Start (each taps I STARTED AT).
- Each season runs in this order, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette (RRR: each goal loads one bullet into the opponent's gun, ONE trigger pull per season) -> Squad Management board -> Prime Pack (guess a masked player: 4/3/2/1 points or nothing, never both managers) -> Transfer War (a shared 15-minute window on the server clock, then private guesses and signings, LOCK) -> the season is played in FIFA -> Season Results (each manager enters and publishes his own result; private until both publish) -> the ONE shared Season Commit (Daniel's LOCK & CONFIRM SEASON, Nik's CONFIRM SEASON, both acknowledgements) -> CONTINUE to the next season, or after the last season Terminal Close and the Final Winner / Showdown Champion screen.
- Sacked: either manager ticks it on Season Results, and the Showdown ends after that season; points so far decide. END SHOWDOWN (either manager) ends it early; ended-early Showdowns never count.
- Scoring: Europa League +3 or Champions League +5, never both. Perfect season 15, Golden Showdown 150 (10 seasons). No tiebreak anywhere: equal points = DRAW.
- Finished Showdowns feed History, Standings CAREER and career totals at once.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is ever dimmed or covered; one manager's phone must never invent the other's action; a private pick, guess, signing or score never shows before the game reveals it.

## The bar ("Phoenix")
No FAIR, NORMAL-PLAY sequence may block or visibly glitch a Showdown. Any phone can reload, be killed, go offline, sleep, be swapped for another device (fresh browser, same manager signs in), run two tabs, or have its clock jump mid-season, and the Showdown must resume exactly where the shared record says, with nothing lost, repeated or invented, and every tap landing at most once. Safety stays in the background: no new confirm dialogs, warnings or extra taps.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 5ad31fb7ff58140aa6532e14cb6d7f083c46eb26 (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Files are cut to the functions that decide THIS area. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).

## Threat model (important)
This is a private two-player tool.
- **Out of scope:** anything that needs a modified app, the console, hand-made Firestore requests, a third person, a stolen account, or "an attacker". Also out: old saves, old app versions, mixed versions, upgrade paths and in-progress games from older builds. The game has not launched, so there is no backward compatibility; both phones always run this build. The ONE old thing that must keep working is the finished Arsenal v Burnley Showdown in History (same numbers everywhere).
- **In scope:** anything that can happen in NORMAL play on the real app:
  - two phones acting at the same instant, double taps, retries after a network error;
  - a phone offline, asleep or hidden, a tab killed or reloaded at any moment, two tabs of one manager;
  - a phone swapped for a fresh browser mid-season, a phone joining late;
  - a phone clock minutes off or jumping, a slow network or a slow phone;
  - a listener stream that dies silently (the SDK serves cached copies and calls no error callback);
  - a service-worker update of this same build.

## This area
How a Showdown ends:
- **Terminal Close** runs once after the last season's commit is ACKNOWLEDGED (or after a season with a Sacked tick): it finalizes the rivalry, scores and close record (js/sparkTerminalClose.js `stcFinalize`), and both phones show Final Winner / Showdown Champion (Golden Showdown first when a manager has 150 over 10 seasons). Equal points are a DRAW. r101 (#1692 H4-01): a retry refused for its session (TERMINAL_CLOSE_SESSION_NOT_ACTIVE) is bound once to the live session with the same final facts (`ptcRebindToLiveSession`).
- **END SHOWDOWN** (either manager, any time) ends it early: both phones go Home with a notice (`ptcLeaveEndedShowdown`); it never counts.
- **Sacked:** either manager's tick ends the Showdown after that season; points so far decide.
- **Final Winner (js/seasonFinalV10.js):** `finalFrame`, `closedHistoryBound`, `sfClosedHistory` and its retries (`sfRetryClosedHistory`, on `online` / `visibilitychange` only, no timer; r101: `sfSteadyNow`).
- **History at once:** a finished Showdown must count at once in History, Standings CAREER and career totals on both phones (js/productionSharedHistoryConvergence.js).

## What counts as a finding
Only something that BLOCKS or VISIBLY GLITCHES normal play in this area: a stuck screen, the wrong screen, a lost or doubled tap, a wrong number, private information shown early, a step skipped or repeated. A finding must give:
1. what the player sees;
2. an exact sequence of normal actions (and timings, if any) that causes it;
3. the file:line(s) in THIS packet that cause it, with a short quote;
4. its severity;
5. the smallest fix idea (one line).

You cannot run the code, so label each finding:
- **TRACED:** you followed every step through the quoted code and are sure;
- **UNSURE:** it depends on code not in this packet, or on timing you could not settle. Say exactly what.

Never present a guess as a bug. Before reporting, try to refute each finding yourself by looking for the guard that would stop it, and drop it if you find one. "NO BUG FOUND" is a good answer when it is true.

**Severity:**
- **P0:** a Showdown can't continue for good, data is lost or corrupted, or a wrong winner or wrong points stick;
- **P1:** a step is blocked until a reload or worse, a tap lands twice or never, a wrong result sticks, or a private value shows early;
- **P2:** wrong or stuck but recovers by itself within about a minute or with one tap;
- **P3:** cosmetic or wording.

## Do not report
- style, naming, refactors, tests or comments;
- looks, fonts or layout;
- performance, unless it costs Firebase reads in normal play (then give the count per season);
- fixes that add a confirm dialog, a warning or an extra tap;
- anything under "Known" below (it is already verified, fixed or decided).

Report at most 5 findings, and stop when you have 2 TRACED P0/P1s.

## Report format (plain words, one markdown answer)
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (5ad31fb7).
- Then one block per finding: ID (G12-01, G12-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Close once, never zero.** Can Terminal Close run twice (two phones, two tabs, the automatic close racing a reload, `ptcRetry` with the H4-01 rebind), never run (stuck on the last season's review or WAITING for good), or finalize before both acknowledgements of the last (or Sacked) season?
2. **The right result.** Can the two phones name a different winner, a winner where points are equal (DRAW), wrong totals, or a wrong Golden / perfect-season call? Check Sacked in season 1, a middle season and the last season, by either manager or both, and that points stop at the Sacked season.
3. **Final Winner shown and kept.** Can Final Winner / Champion / Golden fail to appear when due, stay "unavailable" or "partial" for good, flash past, or be replaced by Home, the dashboard or Season 1 without the player's tap?
4. **END SHOWDOWN races.** END SHOWDOWN at the same instant as the rival's last CONFIRM, during the close, or on an offline phone: can a Showdown end up both ended-early and finished, count in History when ended early, or leave one phone in the game and one on Home?
5. **History and career at once.** After a normal close, can History, Standings CAREER or career totals miss the just-finished Showdown for longer than one refresh, count it twice, or show "Could not bring History up to date" while the read would succeed (`phcAckHeld`, `phcCachedTerminal`, `phcRefreshNow`, `sparkSharedHistoryConvergence`)?

## Known (do not report)
- FR4-01..04 FIXED #1674; H4-01 FIXED #1692 (rebind); H4-04 FIXED #1692 (sfSteadyNow).
- FC1-01: the trophy read's retry timer can fire under 1 ms early (fractional setTimeout); it re-arms a 0 ms timer, no extra read (P3; Math.ceil in the r101 follow-up).
- FR4-01 own case and FX4-01: retries ride only on `online` / visible events, no read on a timer (r83 design); NOT A BUG.
- H4-03: the automatic close dropped while busy re-arms on the next check; worst case "Saving..." for up to 15 s (P3, self-heals).
- H3-04: the Champion noted as shown when navigateTo failed after a CLOSED read (P3, listed).
- END SHOWDOWN by the partner takes both phones Home with a notice; ended-early Showdowns never count anywhere (by design).
- Turning Points is read-only text on Final Winner; its wording is out of scope unless it states something that did not happen.
- A phone swapped right after the last CONFIRM opens the Champion only within 10 minutes of the close (F3, by design).
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedTerminalClose.js (482 lines in total)
### lines 19-38
```javascript
19:   function ptcScheduleAutomaticClose(context){
20:     if(!installed||typeof root.setTimeout!=="function")return;
21:     const key=ptcAutomaticKey(context);if(automaticAttempts.has(key))return;
22:     const request=context.request,generation=stateGeneration;let polls=0;
23:     const attempt=()=>{
24:       if(!ptcStillCurrent(request,generation)||busy||closePromise||ptcCurrentState()?.phase!=="READY"||automaticAttempts.has(key)||!ptcRemoteActive(context,ptcCurrentState().intent.sessionId))return;
25:       // Close forgets the session, which clears Shared History, so the close waits (bounded) for the converged history the
26:       // Final Winner shows as the final season and trophies. Without the history module it closes at once.
27:       if(!ptcHistoryConverged(request.rivalryId)&&polls<HISTORY_WAIT_POLLS){polls++;root.setTimeout(attempt,HISTORY_POLL_MS);return;}
28:       automaticAttempts.set(key,{failed:false});
29:       ptcPublish(request,{...ptcCurrentState(),automaticSaving:true,automaticCloseFailed:false});
30:       // r87 arch S-05: a throw before the close's own try (intent check) is a failed save too, never "Saving..." forever.
31:       void ptcClose(key).catch(error=>{ptcReport("Closing the Showdown failed.",error);return null;}).then(result=>{
32:         if(result?.ok===true)return;
33:         automaticAttempts.set(key,{failed:true});
34:         if(ptcStillCurrent(request,generation)&&ptcCurrentState()?.phase!=="CLOSED")ptcPublish(request,{...ptcCurrentState(),automaticSaving:false,automaticCloseFailed:true});
35:       });
36:     };
37:     root.setTimeout(attempt,0);
38:   }
```
### lines 147-201
```javascript
147:   function ptcPublish(request,next){
148:     if(!request||!next){stateGeneration+=1;state=null;stateContextKey="";ptcRender();return null;}
149:     const current=ptcRequest();if(!current||current.key!==request.key)return null;
150:     const previousPhase=stateContextKey===request.key?state?.phase:null;
151:     state=ptcFreeze(next);stateContextKey=request.key;ptcRender();
152:     // QoL 3+6: the Showdown has ended, so no unsent season result or guess draft for this rivalry stays on this device.
153:     // Swept here through the generic js/storage.js remove helper (a Showdown has at most 10 seasons) so the startup budget stays put.
154:     if(state.phase==="CLOSED")ptcClearDrafts(state.rivalryId||request.rivalryId);
155:     if(state.phase==="DELETED")ptcClearDrafts(state.rivalryId||request.rivalryId);
156:     if(state.phase==="CLOSED"||state.phase==="DELETED")ptcNoteEnded(state.rivalryId||request.rivalryId);
157:     // Phoenix W3: a closed or ended Showdown never sends a noted tap again (js/sharedTapMemory.js); nothing to load for it.
158:     if(state.phase==="CLOSED"||state.phase==="DELETED")try{root.CareerModeSharedTapMemory?.forgetShowdown?.(state.rivalryId||request.rivalryId);}catch(_error){}
159:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-terminal-close-state-change",{detail:{phase:state.phase,rivalryId:state.rivalryId||request.rivalryId,terminal:state.phase==="CLOSED"}}));}catch(_error){}
160:     if(state.phase==="DELETED"&&previousPhase!=="DELETED")ptcLeaveEndedShowdown(state.rivalryId||request.rivalryId);
161:     return state;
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
### lines 229-273
```javascript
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
### lines 313-399
```javascript
313:   function ptcAccepted(request,intent,result){
314:     const closed=protocol.closeResult(intent,result);if(ptcRequest()?.key!==request.key)return null;try{remoteApi?.forgetSession?.();}catch(_error){}
315:     return ptcPublish(request,{phase:"CLOSED",rivalryId:request.rivalryId,sessionId:intent.sessionId,rivalryRevision:closed.rivalryRevision,sessionRevision:closed.sessionRevision,terminal:true,terminalWitness:ptcClone(intent),replayed:closed.replayed,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
316:   }
317:   // BH-7: when both managers tap CLOSE together the loser's write is refused (permission-denied once the winner closed the
318:   // session/rivalry). Re-read once, like Season Results does; if the rivalry is already CLOSED with these final facts, show
319:   // CLOSED quietly. Anything else keeps the existing rejection path.
320:   // Codex #910: a rivalry the other phone deleted after READY rejects the close as a replay conflict (closed, no matching
321:   // witness); the same one re-read then shows DELETED instead of a rejected close.
322:   const PTC_RACE_CODES=new Set(["permission-denied","permission_denied","terminal_close_session_not_active","terminal_close_rivalry_not_active","terminal_close_replay_conflict"]);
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
334:   async function ptcClose(automaticKey=null){
335:     if(closePromise)return closePromise;
336:     const current=ptcCurrentState();if(!current||current.phase!=="READY"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_NOT_READY",message:"This Showdown is not ready to close yet."};
337:     const request=ptcRequest(),intent=protocol.verifyIntent(current.intent),generation=stateGeneration;busy=true;ptcPublish(request,{...current,automaticSaving:true,automaticCloseFailed:false});
338:     const run=(async()=>{
339:       try{
340:         const context=await ptcResolveContext(request);if(!ptcStillCurrent(request,generation)||(automaticKey&&ptcAutomaticKey(context)!==automaticKey))ptcFail("TERMINAL_CLOSE_CONTEXT_CHANGED");
341:         if(!ptcRemoteActive(context,intent.sessionId))ptcFail("TERMINAL_CLOSE_ACTIVE_SESSION_REQUIRED","The connection ended. Reconnect both players, then close the Showdown.");
342:         const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};const result=await provider.close(options);
343:         if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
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
### lines 435-460
```javascript
435:   function ptcWake(event){
436:     ptcWatchPair();
437:     if(event?.type==="career-mode-save-library-authority-invalidated")return ptcClear();
438:     const request=ptcRequest();
439:     ptcWatchContext(request);
440:     if(!request){
441:       ptcClear();
442:       // After a reload the durable rivalry binding is only known once Connected Rivalry initializes; its state-change event wakes this module again.
443:       const api=ptcRivalryApi();if(!rivalryWakeRequested&&ptcShowdown()?.sharedJourney?.mode==="shared"&&api&&typeof api.initialize==="function"&&api.getState?.()?.initialized!==true){rivalryWakeRequested=true;rivalryRetryAt=Date.now();void Promise.resolve().then(()=>api.initialize()).catch(()=>{});}
444:       else ptcRetryUnavailableRivalry(api);
445:       return;
446:     }
447:     if(stateContextKey&&stateContextKey!==request.key)ptcClear();
448:     if(root.document?.visibilityState==="hidden")return;if(busy){if(event?.type==="career-mode-shared-wait-context-change")wakePending=true;return;}
449:     // r75: while the close is pending (FINAL RESULT READY TO CLOSE and the pending/blocked states) the partner may close at
450:     // any moment, so this check reads the rivalry root fresh instead of from the budget layer's quiet reuse.
451:     // r84 trim: a healthy context listener on the rivalry root (ptcWatchContext) delivers the partner's close at once, so the
452:     // fresh reads below run only while it is not confirmed (no listener, hidden page, dropped connection).
453:     const rootPath=`rivalries/${request.rivalryId}`,watched=Boolean(root.CareerModeFirestoreBudget?.contextHealthy?.(rootPath));
454:     if(["READY","RECOVERY_PENDING","BLOCKED"].includes(ptcCurrentState()?.phase)){if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
455:     // r84: between seasons nothing else re-reads the rivalry now that Final Reconciliation no longer loops, so the 60 s quiet reuse
456:     // could hold a partner's END SHOWDOWN for up to 75 s. A timer wake (no event) reads the rivalry root fresh at most every 45 s:
457:     // one extra read per 3 min per device, and the idle phone goes Home within ~45 s.
458:     else if(!event&&Date.now()-pollFreshAt>=POLL_FRESH_MS){pollFreshAt=Date.now();if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
459:     void ptcRefresh();
460:   }
```

## FILE: js/sparkTerminalClose.js (106 lines in total)
### lines 37-39
```javascript
37:   function stcScoreResult(value){const europaLeague=stcEuropaLeague(value);for(const key of ["leaguePosition","leaguePoints","leagueGoals"]){if(!Number.isInteger(value[key]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}if(value.leaguePosition<1||value.leaguePosition>20||value.leaguePoints<0||value.leaguePoints>114||value.leagueGoals<0||value.leagueGoals>300)stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}return (value.championsLeague?5:0)+(europaLeague?3:0)+(Number.isInteger(value.primePack)?value.primePack:0)+(value.leaguePosition===1?3:0)+(value.domesticCup?1:0)+((value.leaguePoints>=100||value.leagueGoals>=100)?1:0)+((value.topScorer||value.topAssist)?1:0);}
38:   function stcCommit(value,rivalryId,season){const scores=stcCommitScores(value,rivalryId,season);const sacked=stcSackedOf(value);return Object.freeze({...scores,sacked});}
39:   function stcCommitScores(value,rivalryId,season){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==season||value.runtimeRevision!=="1.9.1-r10"||value.phase!=="ACKNOWLEDGED"||value.revision!==3||!stcExactObject(value.results,["playerOne","playerTwo"]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return Object.freeze({playerOne:stcScoreResult(value.results.playerOne),playerTwo:stcScoreResult(value.results.playerTwo)});}
```
### lines 81-88
```javascript
81:   async function stcFinalize(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
82:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
83:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);const authorized=stcEntitledRivalry(rivalryValue,operation.accountId);const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);
84:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return stcAccepted(operation,rivalryValue,progress.closedSessionRevision,true);}
85:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");const progressSacked=stcProgressSacked(progress),intentSacked=operation.intent.endedBy==="sacked"?operation.intent.sacked:null;if(progress.acceptedThroughSeason!==stcIntentEnd(operation.intent)||Boolean(progressSacked)!==Boolean(intentSacked)||(progressSacked&&(progressSacked.playerOne!==intentSacked.playerOne||progressSacked.playerTwo!==intentSacked.playerTwo))||progress.closedSessionRevision!==null||progress.managerTotals.playerOne!==operation.intent.managerTotals.playerOne||progress.managerTotals.playerTwo!==operation.intent.managerTotals.playerTwo)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");
86:     const sessionValue=stcSnapshotValue(await transaction.get(references.session));if(!sessionValue)stpFail("TERMINAL_CLOSE_SESSION_NOT_FOUND");const session=await sessionProtocol.verifySession(sessionValue,operation.rivalryId,operation.sessionId,operation.cryptoImpl);if(!session.members.includes(operation.accountId))stpFail("TERMINAL_CLOSE_SESSION_MEMBER_REQUIRED");if(session.data.state!=="active"||session.members.length!==2||authorized.some(id=>!session.members.includes(id)))stpFail("TERMINAL_CLOSE_SESSION_NOT_ACTIVE");
87:     const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),sessionData={...session.data,state:"closed",lastActivityAt:now,revokedAt:null};const nextSession=await sessionProtocol.buildEnvelope({sessionId:operation.sessionId,revision:sessionValue.revision+1,parentRevision:sessionValue.revision,priorContentHash:sessionValue.contentHash,updatedAt:now,accountId:operation.accountId,deviceId:operation.deviceId,data:sessionData,cryptoImpl:operation.cryptoImpl});const nextProgress={...stpClone(progress),closedSessionRevision:nextSession.revision};const rivalryData={...rivalryValue.data,connectionState:"closed",terminalProgress:nextProgress,terminalClose:stpClone(operation.intent)},nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,rivalryData,now);transaction.set(references.session,nextSession);transaction.set(references.rivalry,nextRivalry);return stcAccepted(operation,nextRivalry,nextSession.revision,false);
88:   });}
```

## FILE: js/productionSharedMultiSeasonProgression.js (296 lines in total)
### lines 117-119
```javascript
117:   // r89 Sacked: the final season is the sacked one when a manager was sacked (state.sackedSeason), else the planned length.
118:   function pmspFinalSeason(state){return Number.isInteger(state?.sackedSeason)?state.sackedSeason:Number(state?.totalSeasons);}
119:   function pmspSackedNames(){const last=view?.projection?.seasonHistory?.[view.projection.seasonHistory.length-1];return ["playerOne","playerTwo"].filter(role=>last?.[role]?.sacked===true).map(role=>pmspManagerName(role).toUpperCase());}
```
### lines 170-170
```javascript
170:   function pmspTerminalWitnessed(){const season=pmspEnsureCursor(),state=view?.state;return Boolean(season&&state?.terminal===true&&state.acceptedSeasons===pmspFinalSeason(state)&&season===pmspFinalSeason(state)&&pmspHistoryWitnessed());}
```
### lines 184-184
```javascript
184:   function pmspMarkChampionDue(rivalryId){try{if(rivalryId&&typeof root.writeStorageValue==="function"&&root.readStorageValue?.(PMSP_CHAMPION_KEY)!==rivalryId)root.writeStorageValue(PMSP_CHAMPION_KEY,rivalryId);}catch(_error){}}
```

## FILE: js/seasonFinalV10.js (3468 lines in total)
### lines 13-47
```javascript
13:   // H1017-3: the terminal witness schema is frozen and carries no acceptedRevisionKey, so after close the history binding is
14:   // re-established from the history itself: the history protocol must rebuild the projection exactly (tamper check), and it must
15:   // be the complete accepted history (every season of the witness's fixed length) of the same rivalry. Accepted seasons are
16:   // immutable, so a complete verified history is the one the closed reconciliation was built from. Unavailable protocol fails closed.
17:   function closedHistoryBound(p,r){
18:     // r89 Sacked: a sacked Showdown's witness says endedBy 'sacked' and completedSeason = the seasons played (<= totalSeasons).
19:     const played=r.endedBy==="sacked"?r.completedSeason:r.totalSeasons;
20:     if(typeof p.acceptedRevisionKey!=="string"||!p.acceptedRevisionKey||p.rivalryId!==r.rivalryId||p.totalSeasons!==r.totalSeasons||r.completedSeason!==played||p.acceptedSeasons!==played||!Array.isArray(p.seasonHistory)||p.seasonHistory.length!==played)return false;
21:     const api=root.CareerModeSharedHistoryConvergence||(typeof module!=="undefined"&&module.exports&&typeof require==="function"?require("./sharedHistoryConvergence.js"):null);
22:     try{return typeof api?.verifyProjection==="function"&&api.verifyProjection(p)===p;}catch(_){return false;}
23:   }
24:   // Reads an already-authorized reconciliation snapshot. The view never computes a winner.
25:   // After close, its verified terminal witness retains that exact reconciliation winner.
26:   function finalFrame(reconciliation,terminal=null,history=null){
27:     const closed=terminal?.phase==="CLOSED"&&terminal.terminal===true;
28:     const r=reconciliation?.phase==="FINAL_SEASON_RECONCILED"&&reconciliation.finalSeasonReconciled===true?reconciliation:closed?terminal.terminalWitness:null;
29:     if(!r||!ROLES[r.winner]||!number(r.managerTotals?.playerOne)||!number(r.managerTotals?.playerTwo))return freeze({status:"unavailable"});
30:     const completed=closed&&terminal.rivalryId===r.rivalryId&&terminal.terminalWitness?.winner===r.winner;
31:     const frame={status:"partial",state:completed?"completed":"completion-pending",winner:ROLES[r.winner],totals:{daniel:r.managerTotals.playerOne,nik:r.managerTotals.playerTwo},margin:Math.abs(r.managerTotals.playerOne-r.managerTotals.playerTwo),seasonsPlayed:r.acceptedSeasons??r.completedSeason??r.totalSeasons,...(r.endedBy==="sacked"&&r.sacked?{sacked:{season:r.completedSeason,totalSeasons:r.totalSeasons,daniel:r.sacked.playerOne===true,nik:r.sacked.playerTwo===true}}:{}),completionMark:completed?"":terminal?.automaticCloseFailed&&!terminal?.automaticSaving?"Saving failed. Tap CLOSE SHOWDOWN again.":"Saving this Showdown to your career…",presentation:{spotlight:r.winner==="draw"?"neutral":ROLES[r.winner]},heading:completed?"SHOWDOWN CLOSED":"SHOWDOWN FINAL RESULT",outcomeHeadline:r.winner==="draw"?"DRAW":(r.winner==="playerOne"?"Daniel":"Nik")+" WINS",resultText:r.winner==="draw"?"The Showdown is a draw":"",previewLabel:"",message:"Trophy credits are unavailable right now."};
32:     const golden=goldenFrame(r,frame);if(golden)frame.golden=golden;
33:     const p=history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.rivalryId===r.rivalryId?history.projection:null;
34:     if(p&&(r===reconciliation?p.acceptedRevisionKey===r.acceptedRevisionKey:closedHistoryBound(p,r))&&p.acceptedSeasons===frame.seasonsPlayed&&p.managerRecords?.playerOne?.totalPoints===frame.totals.daniel&&p.managerRecords?.playerTwo?.totalPoints===frame.totals.nik){
35:       // r93 Golden Showdown: the verified history draws the season strip, and must agree (every season 15) or the screen is not shown.
36:       if(frame.golden){const strip=goldenStrip(p,frame.golden);if(strip)frame.golden.seasons=strip;else delete frame.golden;}
37:       // JOB-1005: the last accepted season of the verified history. Points and winner are read as the record stores them; nothing is computed.
38:       const last=p.seasonHistory[p.seasonHistory.length-1],lp=last?.playerOne?.scoring?.total,ln=last?.playerTwo?.scoring?.total;
39:       if(last&&last.roundNumber===frame.seasonsPlayed&&number(lp)&&number(ln)&&lp>=0&&lp<=15&&ln>=0&&ln<=15&&ROLES[last.winner])frame.lastSeason={season:last.roundNumber,daniel:lp,nik:ln,winner:ROLES[last.winner]};
40:       const trophies={};
41:       for(const [role,m] of [["playerOne","daniel"],["playerTwo","nik"]]){const rec=p.managerRecords[role];if(!["championsLeagues","europaLeagues","leagueTitles","domesticCups","totalTrophies"].every(k=>number(rec[k])))return freeze(frame);trophies[m]={championsLeague:rec.championsLeagues,europaLeague:rec.europaLeagues,leagueTitles:rec.leagueTitles,domesticCups:rec.domesticCups,total:rec.totalTrophies};}
42:       frame.trophies=trophies;frame.status="ready";frame.message="";
43:       // r100 Phoenix: Turning Points read the same verified history (no read, no write). Any failure leaves them out.
44:       const turning=sfTurningPoints(p,frame);if(turning)frame.turningPoints=turning;
45:     }
46:     return freeze(frame);
47:   }
```
### lines 3355-3392
```javascript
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
3376:   // A failed detail read is retryable. Coalesce reconnect/visible events, respect backoff even
3377:   // when recovery arrives during the read, and keep successful immutable history for this page.
3378:   const sfDetailsVisible=()=>root.document?.visibilityState!=="hidden"&&root.navigator?.onLine!==false&&root.getActiveScreenName?.()==="seasonEntry";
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
3391:     entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,Math.ceil(entry.retryAt-sfSteadyNow())));
3392:   }
```

## FILE: js/productionSharedHistoryConvergence.js (128 lines in total)
### lines 20-24
```javascript
20:   function phcAckHeld(request,error){
21:     if(!/COMMIT_NOT_ACKNOWLEDGED$/.test(String(error?.code||""))||!phcCachedTerminal(request))return false;
22:     if(ackHoldKey!==request.key){ackHoldKey=request.key;ackHoldSince=Date.now();}
23:     return Date.now()-ackHoldSince<FAST_POLL_WINDOW_MS;
24:   }
```
### lines 64-78
```javascript
64:   // r80: the Commit and Scoring views outlive their Showdown on a page that finished one and started the next without a
65:   // reload, so the cached terminal authority must belong to this request's rivalry as well as its season (a finished
66:   // Showdown's season 1 is not the next Showdown's season 1).
67:   function phcCachedTerminal(request){
68:     const setup=phcSetup(),commit=phcCommit(),scoring=phcScoring();
69:     return Boolean(request&&setup&&setup.ready===true&&setup.setup?.phase==="SHOWDOWN_CONFIRMED"&&setup.setup?.revision===6&&Number(setup.setup?.totalSeasons)>=request.throughSeason&&String(setup.rivalryId||"")===request.rivalryId&&commit&&String(commit.rivalryId||"")===request.rivalryId&&commit.committed===true&&commit.phase==="ACKNOWLEDGED"&&commit.revision===3&&Number(commit.seasonNumber)===request.throughSeason&&scoring&&String(scoring.rivalryId||"")===request.rivalryId&&scoring.authoritative===true&&scoring.phase==="SCORING_RECONCILED"&&scoring.revision===1&&Number(scoring.seasonNumber)===request.throughSeason&&Number(scoring.seasonCommitRevision)===3&&Number(scoring.resultsRevision)===Number(commit.resultsRevision)&&String(scoring.resultsContentHash||"")===String(commit.resultsContentHash||""));
70:   }
71:   async function phcProviderOptions(request){
72:     const setup=phcSetup();if(!request||!setup||!phcContextMatches(request))phcFail("HISTORY_CONVERGENCE_CONTEXT_STALE");
73:     if(!setup.sessionId||!setup.deviceId||!setup.accountId||!setup.managerRole)phcFail("HISTORY_CONVERGENCE_SETUP_AUTHORITY_INVALID");
74:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await root.CareerModeProductionFirebaseRuntime.ensureAccountServices());
75:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)phcFail("HISTORY_CONVERGENCE_PROVIDER_UNAVAILABLE");
76:     if(setup.accountId&&services.auth.currentUser.uid!==setup.accountId)phcFail("HISTORY_CONVERGENCE_AUTHORITY_MISMATCH");
77:     return Object.freeze({user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:setup.rivalryId,sessionId:setup.sessionId,deviceId:setup.deviceId,throughSeason:request.throughSeason,nowEpochMs:Date.now()});
78:   }
```
### lines 102-119
```javascript
102:   // Job 33 (R1): a fast waiting read (light) reuses the already-reconciled Commit and Scoring authority (immutable once terminal).
103:   async function phcRefreshNow(request,light=false){
104:     if(!request||!phcSharedMarker())return phcClear(request);await phcEnsureDependencies();if(!phcContextMatches(request))return null;
105:     if(!phcCachedTerminal(request))return phcClear(request);
106:     if(light!==true){
107:       await setupApi.refresh();if(!phcContextMatches(request)||!phcCachedTerminal(request))return phcClear(request);
108:       await commitApi.refresh();if(!phcContextMatches(request)||!phcCachedTerminal(request))return phcClear(request);
109:       await scoringApi.refresh();if(!phcContextMatches(request)||!phcCachedTerminal(request))return phcClear(request);
110:     }
111:     const result=await provider.read(await phcProviderOptions(request));if(!phcContextMatches(request))return null;
112:     if(!result||result.ok!==true||result.authoritative!==true||result.phase!=="HISTORY_CONVERGED"||result.revision!==1||result.throughSeason!==request.throughSeason||String(result.rivalryId||"")!==request.rivalryId||!result.projection||result.projection.phase!=="HISTORY_CONVERGED"||result.projection.acceptedSeasons!==request.throughSeason)phcFail(result?.code||"HISTORY_CONVERGENCE_PROVIDER_INVALID");
113:     view=result;contextKey=request.key;ackHoldKey="";phcRender();try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-history-convergence-state-change",{detail:{phase:view.phase,throughSeason:view.throughSeason,acceptedRevisionKey:view.acceptedRevisionKey||view.projection.acceptedRevisionKey}}));}catch(_error){}return view;
114:   }
115:   function phcRefresh(light=false){
116:     const request=phcRequest();if(!request||!phcSharedMarker())return Promise.resolve(phcClear(request));if(refreshPromise)return refreshPromise;busy=true;const current=phcRefreshNow(request,light===true).then(value=>{heldErrorKey="";return value;},error=>{if(/_CONTEXT_STALE$/.test(String(error?.code||"")))return view&&contextKey===request.key?view:null;if(phcContextMatches(request)){const key=`${request.key}|${String(error?.code||error?.message||"HISTORY_FAILED").slice(0,80)}`;if(key!==heldErrorKey){heldErrorKey=phcAckHeld(request,error)?"":key;if(view&&contextKey===request.key)return view;phcClear(request);return null;}heldErrorKey="";phcClear(request);phcReport("Could not bring History up to date",error);}return null;}).finally(()=>{busy=false;if(refreshPromise===current)refreshPromise=null;});refreshPromise=current;return current;
117:   }
118:   function phcWaitingKey(){const request=phcRequest();if(!request||!phcSharedMarker()||!phcCachedTerminal(request))return "";if(contextKey===request.key&&view&&view.phase==="HISTORY_CONVERGED")return "";return `${request.key}|history`;}
119:   function phcFastPollDue(){const key=phcWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}const due=now-fastWaitSince<FAST_POLL_WINDOW_MS;if(due&&root.document?.visibilityState!=="hidden")root.CareerModeFirestoreBudget?.wantFresh?.();return due;}
```

## FILE: js/sparkSharedHistoryConvergence.js (97 lines in total)
### lines 1-97
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSparkSharedHistoryConvergence=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r12";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const RIVALRY_ID=/^pair_[0-9a-f]{64}$/;
11:   const DEVICE_ID=/^device_[0-9a-f]{32}$/;
12:   const PROFILE_ID=/^profile_[0-9a-f]{24}$/;
13:   const SAVE_ID=/^save_[0-9a-f]{24}$/;
14:   const defaultHistoryModule=typeof require==="function"?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence;
15:   const defaultCommitProvider=typeof require==="function"?require("./sparkSharedSeasonCommit.js"):root.CareerModeSparkSharedSeasonCommit;
16:   const defaultScoringProvider=typeof require==="function"?require("./sparkSharedCanonicalScoring.js"):root.CareerModeSparkSharedCanonicalScoring;
17:   const defaultCatalogModule=typeof require==="function"?require("./sharedShowdownCatalog.js"):root.CareerModeSharedShowdownCatalog;
18:   function hcpSetupProvider(){return typeof require==="function"?require("./sparkSharedShowdownSetup.js"):root.CareerModeSparkSharedShowdownSetup;}
19: 
20:   function hcpFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
21:   function hcpFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(hcpFreeze);Object.freeze(value);}return value;}
22:   function hcpError(error){return hcpFreeze({ok:false,code:error&&typeof error.code==="string"?error.code:"HISTORY_CONVERGENCE_PROVIDER_FAILED"});}
23:   function hcpRivalry(value){const id=String(value||"").trim().toLowerCase();if(!RIVALRY_ID.test(id))hcpFail("HISTORY_CONVERGENCE_RIVALRY_INVALID");return id;}
24:   function hcpDevice(value){const id=String(value||"").trim().toLowerCase();if(!DEVICE_ID.test(id))hcpFail("HISTORY_CONVERGENCE_DEVICE_INVALID");return id;}
25:   function hcpSession(value){const id=String(value||"").trim().toLowerCase();if(!/^session_[0-9a-f]{64}$/.test(id))hcpFail("HISTORY_CONVERGENCE_SESSION_INVALID");return id;}
26:   function hcpUid(user){const uid=user&&typeof user.uid==="string"?user.uid.trim():"";if(!uid)hcpFail("HISTORY_CONVERGENCE_AUTH_REQUIRED");return uid;}
27:   function hcpThroughSeason(value){const n=Number(value);if(!Number.isInteger(n)||n<1||n>10)hcpFail("HISTORY_CONVERGENCE_SEASON_INVALID");return n;}
28:   function hcpTeamCount(setup,catalogModule){const clubs=catalogModule?.catalog?.[setup?.leagueId];if(!Array.isArray(clubs)||clubs.length<2||clubs.length>20)hcpFail("HISTORY_CONVERGENCE_LEAGUE_INVALID");return clubs.length;}
29:   function hcpSdk(options){if(!options.firestore)hcpFail("HISTORY_CONVERGENCE_PROVIDER_UNAVAILABLE");for(const name of ["doc","runTransaction"]){if(!options.firebaseSdk||typeof options.firebaseSdk[name]!=="function")hcpFail("HISTORY_CONVERGENCE_PROVIDER_UNAVAILABLE");}return options.firebaseSdk;}
30:   function hcpSnapshot(snapshot){return snapshot&&typeof snapshot.exists==="function"&&snapshot.exists()?snapshot.data():null;}
31:   function hcpPath(sdk,db,...parts){return sdk.doc(db,...parts);}
32:   function hcpValidSlots(value,uid){
33:     const slots=value?.data?.managerSlots,authorized=value?.data?.authorizedAccountIds;
34:     if(!value||value.objectType!=="rivalry"||value.lifecycleState!=="live"||value.data?.connectionState!=="active"||!Array.isArray(slots)||slots.length!==2||!Array.isArray(authorized)||authorized.length!==2||new Set(authorized).size!==2||!authorized.includes(uid))hcpFail("HISTORY_CONVERGENCE_RIVALRY_INACTIVE");
35:     const ordered=ROLES.map(role=>slots.find(slot=>slot&&slot.slotId===role));
36:     if(ordered.some(slot=>!slot||slot.entitlementState!=="active"||typeof slot.accountId!=="string"||!slot.accountId.trim()||!PROFILE_ID.test(String(slot.profileId||""))||!SAVE_ID.test(String(slot.saveId||"")))||ordered[0].accountId===ordered[1].accountId||ordered[0].profileId===ordered[1].profileId||!ordered.every(slot=>authorized.includes(slot.accountId)))hcpFail("HISTORY_CONVERGENCE_BINDING_INVALID");
37:     return ordered.map(slot=>({slotId:slot.slotId,accountId:slot.accountId,profileId:slot.profileId,saveId:slot.saveId,entitlementState:"active"}));
38:   }
39:   function hcpValidSetup(value,rivalryId,throughSeason){
40:     if(!value||value.schemaVersion!==1||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6||!ROLES.includes(value.coordinatorRole)||![1,3,5,10].includes(value.totalSeasons)||throughSeason>value.totalSeasons||typeof value.leagueId!=="string"||!value.leagueId.trim()||!value.clubs||typeof value.clubs.playerOne!=="string"||typeof value.clubs.playerTwo!=="string"||!value.clubs.playerOne.trim()||!value.clubs.playerTwo.trim()||value.clubs.playerOne===value.clubs.playerTwo)hcpFail("HISTORY_CONVERGENCE_SETUP_INVALID");
41:     return value;
42:   }
43:   async function hcpReadAuthority(options,uid,rivalryId,throughSeason){
44:     const setupProvider=hcpSetupProvider();
45:     if(!setupProvider||typeof setupProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_SETUP_PROVIDER_UNAVAILABLE");
46:     const setupResult=await setupProvider.read(options);
47:     if(!setupResult||setupResult.ok!==true||!setupResult.state)hcpFail(setupResult?.code||"HISTORY_CONVERGENCE_SETUP_INVALID");
48:     const setup=hcpValidSetup(setupResult.state,rivalryId,throughSeason),sdk=hcpSdk(options),db=options.firestore;
49:     return sdk.runTransaction(db,async tx=>{
50:       const rivalry=hcpSnapshot(await tx.get(hcpPath(sdk,db,"rivalries",rivalryId)));
51:       return hcpFreeze({managerSlots:hcpValidSlots(rivalry,uid),setup});
52:     });
53:   }
54:   function hcpCreateProvider({historyModule=defaultHistoryModule,commitProvider=defaultCommitProvider,scoringProvider=defaultScoringProvider,catalogModule=defaultCatalogModule,authorityReader=hcpReadAuthority}={}){
55:     if(!historyModule||typeof historyModule.buildProjection!=="function"||typeof historyModule.verifyProjection!=="function")hcpFail("HISTORY_CONVERGENCE_PROTOCOL_UNAVAILABLE");
56:     if(!commitProvider||typeof commitProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_COMMIT_PROVIDER_UNAVAILABLE");
57:     if(!scoringProvider||typeof scoringProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_SCORING_PROVIDER_UNAVAILABLE");
58:     if(!catalogModule||!catalogModule.catalog)hcpFail("HISTORY_CONVERGENCE_CATALOG_UNAVAILABLE");
59:     if(typeof authorityReader!=="function")hcpFail("HISTORY_CONVERGENCE_AUTHORITY_READER_UNAVAILABLE");
60:     async function hcpRead(options={}){
61:       try{
62:         const rivalryId=hcpRivalry(options.rivalryId),sessionId=hcpSession(options.sessionId),deviceId=hcpDevice(options.deviceId),uid=hcpUid(options.user),throughSeason=hcpThroughSeason(options.throughSeason);
63:         hcpSdk(options);
64:         const authority=await authorityReader(options,uid,rivalryId,throughSeason);
65:         if(!authority||!Array.isArray(authority.managerSlots)||!authority.setup)hcpFail("HISTORY_CONVERGENCE_AUTHORITY_INVALID");
66:         const actor=authority.managerSlots.find(slot=>slot.accountId===uid);if(!actor)hcpFail("HISTORY_CONVERGENCE_ACTOR_NOT_ENTITLED");
67:         const teamCount=hcpTeamCount(authority.setup,catalogModule),seasons=[];
68:         // H1 F8 (r100): the seasons are read side by side, not one after another. Each season's reads are its own (its commit,
69:         // results and the two private results), so on a fresh page (a reload) one after another cost ~4 round trips more for
70:         // every accepted season: at 300 ms a request the reload's resume grew ~1 s a season and outlasted the 15 s startup
71:         // cap from season 7. The same documents are read (the documents every season shares are read once: the budget layer
72:         // shares a read in flight), and each season's answer is still checked in season order, so the same failure is reported (a
73:         // failing season no longer stops the later seasons' reads: those are paid only when a read fails).
74:         // Fully parallel on purpose (lead, 2026-11-28): reading season 1 alone first (to warm the shared documents) saved 20-70
75:         // billed reads a 9k-read 10-season game (~1%), but put one season's round trips back on every reload: 15.8 s at 450 ms
76:         // in season 9, the startup cap again. The boot under the cap (Reus Gate, smoothness) outranks that 1%. Post-3.0 idea.
77:         const reads=[];
78:         for(let seasonNumber=1;seasonNumber<=throughSeason;seasonNumber+=1){
79:           const shared={...options,rivalryId,sessionId,deviceId,seasonNumber,teamCount};delete shared.throughSeason;
80:           reads.push((async()=>{const commit=await commitProvider.read(shared);if(!commit||commit.ok!==true||commit.committed!==true||commit.phase!=="ACKNOWLEDGED"||commit.revision!==3)return {commit};return {commit,scoring:await scoringProvider.read(shared)};})().catch(thrown=>({thrown})));
81:         }
82:         for(const {commit,scoring,thrown} of await Promise.all(reads)){
83:           if(thrown)throw thrown;
84:           if(!commit||commit.ok!==true||commit.committed!==true||commit.phase!=="ACKNOWLEDGED"||commit.revision!==3)hcpFail(commit?.code||"HISTORY_CONVERGENCE_COMMIT_NOT_ACKNOWLEDGED");
85:           if(!scoring||scoring.ok!==true||scoring.authoritative!==true||scoring.phase!=="SCORING_RECONCILED")hcpFail(scoring?.code||"HISTORY_CONVERGENCE_SCORING_INVALID");
86:           seasons.push({commit:{...commit,rivalryId},scoring:{...scoring,rivalryId}});
87:         }
88:         const projection=historyModule.buildProjection({rivalryId,setup:authority.setup,managerSlots:authority.managerSlots,seasons});historyModule.verifyProjection(projection);
89:         return hcpFreeze({ok:true,authoritative:true,runtimeRevision:RUNTIME_REVISION,phase:"HISTORY_CONVERGED",revision:1,rivalryId,managerRole:actor.slotId,throughSeason,acceptedRevisionKey:projection.acceptedRevisionKey,projection});
90:       }catch(error){return hcpError(error);}
91:     }
92:     return hcpFreeze({contractVersion:1,feature:"ssjr-spark-shared-history-convergence",runtimeRevision:RUNTIME_REVISION,read:hcpRead,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,requiresCanonicalScoring:true,sourceAuthorityPaths:Object.freeze(["rivalries/{rivalryId}","rivalries/{rivalryId}/sharedSetup/authoritative","rivalries/{rivalryId}/seasonCommits/season_{N}"])});
93:   }
94: 
95:   const provider=hcpCreateProvider();
96:   return Object.freeze({...provider,createProvider:hcpCreateProvider});
97: });
```

(End of packet G12. Answer with the report only.)

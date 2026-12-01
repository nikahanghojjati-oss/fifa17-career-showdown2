# Fable 5.2 red-team job FR4: End of a Showdown: Terminal Close once, the right winner, Final Winner always shown, History at once

You are an independent red-team reviewer. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 10 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo). Each plays on his own phone or Chromebook, and both share one Firebase Firestore database (Spark free tier, billing off: every read and write counts; the Firestore cache is memory-only).
- Sign-in is a Google popup (Firebase Auth). Permanent pairing: Daniel's phone shows a code, Nik taps JOIN on Home; UNPAIR in Settings. Only Daniel starts a Showdown and picks 1, 3, 5 or 10 seasons.
- Each season runs in this order, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette (RRR: each goal loads one bullet into the opponent's gun, ONE trigger pull per season) -> Prime Pack (guess a masked player: 4/3/2/1 points or nothing, never both managers) -> Transfer War (a shared 15-minute window on the server clock, then private guesses and signings, LOCK) -> the season is played in FIFA -> Season Results (each manager enters and publishes his own result; private until both publish) -> the ONE shared Season Commit (Daniel's LOCK & CONFIRM SEASON, Nik's CONFIRM SEASON, both acknowledgements) -> CONTINUE to the next season, or after the last season Terminal Close and the Final Winner / Showdown Champion screen.
- Sacked: either manager ticks it on Season Results, and the Showdown ends after that season; points so far decide. END SHOWDOWN (either manager) ends it early; ended-early Showdowns never count.
- Scoring: Europa League +3 or Champions League +5, never both. Perfect season 15, Golden Showdown 150 (10 seasons). No tiebreak anywhere: equal points = DRAW.
- Finished Showdowns feed History, Standings CAREER and career totals at once.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is ever dimmed or covered; one manager's phone must never invent the other's action; a private pick, guess, signing or score never shows before the game reveals it.

## "Phoenix" = the 3.0.0 bar
No FAIR, NORMAL-PLAY sequence may break a Showdown. Any phone can reload, be killed, go offline, sleep, be swapped for another device (fresh browser, same manager signs in), run two tabs, or have its clock jump mid-season, and the Showdown must resume exactly where the shared record says, with nothing lost, repeated or invented, and every tap landing at most once. Safety stays in the background: no new confirm dialogs, warnings or extra taps.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 832607b088efae308ecd6648177a35a988d397fe (gameplay/r101, the first update after 3.0.0 Phoenix, which is live on main).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Large files are cut to the functions that decide these paths. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).

## Threat model (important)
This is a private two-player tool.
- **Out of scope:** anything that needs a modified app, the console, hand-made Firestore requests, a third person, a stolen account, or "an attacker". Also out: old saves, old app versions, mixed versions, upgrade paths and in-progress games from older builds. The game has not launched, so there is no backward compatibility; both phones always run this build. The ONE old thing that must keep working is the finished Arsenal v Burnley Showdown in History (same numbers everywhere).
- **In scope:** anything that can happen in NORMAL play on the real app:
  - two phones acting at the same instant, double taps, retries after a network error;
  - a phone offline, asleep or hidden, a tab killed or reloaded at any moment, two tabs of one manager;
  - a phone swapped for a fresh browser mid-season, a phone joining late;
  - a phone clock minutes off or jumping, a slow network or a slow phone;
  - a listener stream that dies silently (the SDK serves cached copies and calls no error callback);
  - a service-worker update of this same 3.0.0 build.

## Why this job
How a Showdown ends, and what 3.0 changed there:
- **Terminal Close** runs once after the last season's commit is ACKNOWLEDGED (or after a season with a Sacked tick): it finalizes the rivalry, scores and close record (js/sparkTerminalClose.js `stcFinalize`, Rules fragment below), and both phones show Final Winner / Showdown Champion (Golden Showdown first when a manager has 150 over 10 seasons). Equal points are a DRAW.
- **END SHOWDOWN** (either manager, any time) ends it early: both phones go Home with a notice (`ptcLeaveEndedShowdown`) and it never counts. **#1603:** a Showdown ended while the other tab or phone sits under CONTINUE goes Home, never back to its Career Start.
- **Sacked (r89):** either manager's tick on Season Results ends the Showdown after that season; points so far decide.
- **Turning Points (#1576, js/turningPoints.js):** a read-only story block on Final Winner built from the shared records; zero writes. The rule for every new feature: it never sits between two game steps, and if it fails the game goes on.
- **History at once:** a finished Showdown must count at once in History, Standings CAREER and career totals on both phones (#1655: no false "Could not bring History up to date" right after the commit).
- **Cut A (#1608):** Terminal Close reaches its reads through Final Reconciliation, which stands down on quiet screens; a terminal season is always due.

## What counts as a finding
A finding must give:
1. what the player sees;
2. an exact sequence of normal actions (and timings, if any) that causes it;
3. the file:line(s) in THIS packet that cause it, with a short quote;
4. its severity;
5. the smallest fix idea (one line).

You cannot run the code, so label each finding:
- **TRACED:** you followed every step through the quoted code and are sure;
- **UNSURE:** it depends on code not in this packet, or on timing you could not settle. Say exactly what.

Never present a guess as a bug. Before reporting, try to refute each finding yourself by looking for the guard that would stop it, and drop it if you find one.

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
- anything under "Known" below.

Report at most 8 findings, and stop when you have 3 TRACED P0/P1s.

## Report format (plain words, one markdown answer)
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (832607b0).
- Then one block per finding: ID (FR4-01, FR4-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Close once, never zero.** Can Terminal Close run twice (two phones, two tabs, the automatic close racing a reload, `ptcRetry`), never run (stuck on the last season's Review or WAITING for good), or finalize before both acknowledgements of the last (or Sacked) season? Cover a tab killed mid-close and the rival closing first (`ptcClosedByRival`).
2. **The right result.** Can the two phones name a different winner, a winner where points are equal (no tiebreak: DRAW), wrong totals, or a wrong Golden (150 over 10 seasons) / perfect-season call? Check Sacked in season 1, a middle season and the last season, by either manager or both, and that points stop at the Sacked season.
3. **Final Winner shown and kept.** Can Final Winner / Champion / Golden fail to appear when due, stay "unavailable"/"partial" for good (`finalFrame`, `closedHistoryBound`, `sfClosedHistory` and its retries), flash past, or be replaced by Home, the dashboard or a Season 1 screen without the player's tap (`openClosedShowdown`, `ptcLeaveEndedShowdown`, Home auto-JOIN, the journey entry)? Can Turning Points throw, block or delay it?
4. **END SHOWDOWN races.** END SHOWDOWN at the same instant as the rival's last CONFIRM, during the close, under CONTINUE (#1603), or on a phone that is offline: can a Showdown end up both ended-early and finished, count in History when ended early, leave one phone in the game and one on Home, or reopen its Career Start?
5. **History and career at once.** After a normal close, can History, Standings CAREER or career totals miss the just-finished Showdown for longer than one refresh, count it twice, or show "Could not bring History up to date" while the read would succeed? Do the Rules refuse any normal close write, or come near 1,000 expressions at season 10?

## Known (do not report)
- END SHOWDOWN by the partner takes both phones Home with a notice, by design; ended-early Showdowns never count anywhere.
- Only finished Showdowns count in History and career totals (those finished before r79 stay hidden).
- The Reus Gate cover is capped at 15 s, by design.
- Turning Points is read-only and text-only on Final Winner; its wording is out of scope unless it states something that did not happen.
- A phone swapped right after the last CONFIRM opens the Champion only within 10 minutes of the close (F3); that path is checked in FR2.
- The finished Arsenal v Burnley Showdown must keep its numbers; old saves, older builds and mixed versions are out of scope (pre-launch).

## Files

## FILE: js/productionSharedTerminalClose.js (462 lines in total)
### lines 19-42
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
39:   const HISTORY_POLL_MS=250,HISTORY_WAIT_POLLS=60;
40:   function ptcHistoryConverged(rivalryId){
41:     try{const api=root.CareerModeProductionSharedHistoryConvergence;if(typeof api?.getState!=="function")return true;const h=api.getState();return h?.authoritative===true&&h.phase==="HISTORY_CONVERGED"&&h.rivalryId===rivalryId;}catch(_){return true;}
42:   }
```
### lines 60-72
```javascript
60:   function ptcRequest(){
61:     const showdown=ptcShowdown();
62:     if(!showdown||showdown.sharedJourney?.mode!=="shared")return null;
63:     const saveId=String(showdown.identity?.saveId||"").trim();
64:     const playerOneProfileId=String(showdown.identity?.managerProfileIds?.playerOne||"").trim();
65:     const playerTwoProfileId=String(showdown.identity?.managerProfileIds?.playerTwo||"").trim();
66:     // Shared Setup stops being ready once the session closes, so fall back to the durable Connected Rivalry binding of this exact save and manager (it survives reloads).
67:     const rivalryId=String(showdown.sharedJourney?.rivalryId||ptcConfirmedSetupRivalry()||ptcAttachedRivalry(saveId,playerOneProfileId,playerTwoProfileId)||"").trim().toLowerCase();
68:     if(!/^pair_[0-9a-f]{64}$/.test(rivalryId)||!/^save_[0-9a-f]{24}$/.test(saveId)||!/^profile_[0-9a-f]{24}$/.test(playerOneProfileId)||!/^profile_[0-9a-f]{24}$/.test(playerTwoProfileId))return null;
69:     // r80: fromSetup marks a rivalry borrowed from the Shared Setup held in page memory (the shell's marker names none).
70:     const fromSetup=!showdown.sharedJourney?.rivalryId&&Boolean(ptcConfirmedSetupRivalry());
71:     return Object.freeze({rivalryId,saveId,playerOneProfileId,playerTwoProfileId,fromSetup,key:`${saveId}|${rivalryId}|${playerOneProfileId}|${playerTwoProfileId}|terminal-close`});
72:   }
```
### lines 92-113
```javascript
92:   async function ptcResolveContext(request=ptcRequest()){
93:     if(!request)ptcFail("TERMINAL_CLOSE_SHARED_CONTEXT_REQUIRED","No Showdown is open.");
94:     if(typeof accountApi?.initialize==="function")await accountApi.initialize();
95:     if(typeof pairingApi?.initialize==="function")await pairingApi.initialize();
96:     if(typeof rivalryApi?.initialize==="function")await rivalryApi.initialize();
97:     const account=accountApi?.getState?.(),device=pairingApi?.getState?.(),rivalry=rivalryApi?.getState?.();
98:     const accountId=String(account?.accountId||"").trim(),deviceId=String(device?.deviceId||"").trim(),attachedRivalry=String(rivalry?.rivalryId||"").trim().toLowerCase();
99:     if(account?.connected!==true||!accountId)ptcFail("TERMINAL_CLOSE_AUTH_REQUIRED","Sign in with the same account before closing this Showdown.");
100:     if(device?.registered!==true||!/^device_[0-9a-f]{32}$/.test(deviceId))ptcFail("TERMINAL_CLOSE_DEVICE_REQUIRED","This device must stay registered to this Showdown.");
101:     if(rivalry?.attached!==true||attachedRivalry!==request.rivalryId)ptcFail("TERMINAL_CLOSE_RIVALRY_REQUIRED","Reconnect this Showdown before closing it.");
102:     if(rivalry.accountId&&rivalry.accountId!==accountId)ptcFail("TERMINAL_CLOSE_RIVALRY_ACCOUNT_MISMATCH");
103:     if(rivalry.deviceId&&rivalry.deviceId!==deviceId)ptcFail("TERMINAL_CLOSE_RIVALRY_DEVICE_MISMATCH");
104:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtimeApi.ensureAccountServices());
105:     if(!services||services.ok!==true||!services.auth||!services.firestore||!services.firestoreSdk)ptcFail("TERMINAL_CLOSE_PROVIDER_UNAVAILABLE","The online service is unavailable. Nothing was closed or changed.");
106:     const user=services.auth.currentUser;if(!user||user.uid!==accountId)ptcFail("TERMINAL_CLOSE_AUTH_MISMATCH","The signed-in account no longer matches the one connected to this Showdown.");
107:     return Object.freeze({request,accountId,deviceId,user,services});
108:   }
109:   function ptcRemoteActive(context,exactSessionId=null){
110:     const remote=remoteApi?.getState?.();
111:     const expiry=Number(remote?.expiresAtEpochMs);
112:     return Boolean(remote&&remote.sessionState==="active"&&/^session_[0-9a-f]{64}$/.test(String(remote.sessionId||""))&&remote.rivalryId===context.request.rivalryId&&remote.accountId===context.accountId&&remote.deviceId===context.deviceId&&remote.pendingAction==null&&Number.isFinite(expiry)&&(!exactSessionId||remote.sessionId===exactSessionId))?remote:null;
113:   }
```
### lines 147-452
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
202:   function ptcClear(){stateGeneration+=1;state=null;stateContextKey="";ptcRender();return null;}
203:   function ptcStillCurrent(request,generation){return ptcRequest()?.key===request.key&&stateGeneration===generation;}
204:   // A verified stored closure can finish the same gameplay through a replacement session. This comparison is read-only;
205:   // unresolved writes still resend the original intent, and the protocol/provider keep exact session-bound idempotency.
206:   function ptcSameFinalResult(terminalRead,intent){
207:     if(protocol.sameWitness(terminalRead.terminalWitness,intent))return true;
208:     try{const witness=protocol.verifyIntent(terminalRead.terminalWitness),held=protocol.verifyIntent(intent);return protocol.sameWitness({...witness,sessionId:held.sessionId},held);}catch(_error){return false;}
209:   }
210:   function ptcClosedState(request,terminalRead){const witness=protocol.verifyIntent(terminalRead.terminalWitness);return {phase:"CLOSED",rivalryId:request.rivalryId,sessionId:witness.sessionId,rivalryRevision:terminalRead.rivalryRevision,terminal:true,terminalWitness:ptcClone(witness),closedAtMs:Number.isFinite(terminalRead.closedAtMs)?terminalRead.closedAtMs:null,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
211:   function ptcBootstrap(){return ptcEnsureDependencies().then(()=>{if(!unsubscribeRemote&&typeof remoteApi?.subscribe==="function")unsubscribeRemote=remoteApi.subscribe(()=>ptcWake());});}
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
274:   function ptcRefresh(){
275:     if(refreshPromise)return refreshPromise;busy=true;ptcRender();
276:     // r88: a dropped connection (the SDK's UNAVAILABLE "Connection failed.", e.g. a phone offline for a few seconds) is held once,
277:     // like the other shared refreshers: nothing changes (the state stays exactly as it was, never a made-up result) and the next
278:     // wake reads again. While the browser itself says it is offline the hold lasts (the offline notice owns that); once online, the
279:     // same ambiguous failure on the next refresh too is reported. Any other failure is reported at once.
280:     const request=ptcRequest();
281:     const run=ptcRefreshNow().then(value=>{heldRefreshFailure="";return value;},error=>{const key=ptcAmbiguous(error)&&request?`${request.key}|${ptcCode(error)}`:"";if(key&&(key!==heldRefreshFailure||root.navigator?.onLine===false)){heldRefreshFailure=key;root.console?.warn?.("[Career Mode Showdown] Shared Showdown Terminal Close is waiting for the connection.",ptcCode(error));return ptcCurrentState();}heldRefreshFailure="";ptcReport("Could not refresh the close status",error);return ptcCurrentState();}).finally(()=>{if(refreshPromise===run)refreshPromise=null;busy=false;ptcRender();ptcWatchContext(ptcRequest());if(wakePending){wakePending=false;ptcWake();}});refreshPromise=run;return run;
282:   }
283:   // Job 31: when the 4-hour private session ends (or a reload drops it) every shared refresher fails at once. The RECONNECT
284:   // SESSION banner owns that state, so those failures wake the banner instead of stacking red error toasts.
285:   function ptcSessionRecoveryOwnsFailure(){
286:     try{
287:       if(ptcShowdown()?.sharedJourney?.mode!=="shared")return false;
288:       const remote=root.CareerModeSparkRemoteJoining?.getState?.();
289:       // r75: Remote Joining now loads with Journey Reconnect's first shared refresh instead of at startup. Its session lives in
290:       // page memory only, so where Journey Reconnect runs, a Remote Joining not loaded yet holds no session, exactly as a freshly
291:       // loaded one did before: the banner owns the failure and Reconnect's refresh loads it.
292:       if(!remote){if(!root.CareerModeProductionSharedJourneyReconnect)return false;}
293:       else{const expiry=Number(remote.expiresAtEpochMs);
294:       if(remote.sessionState==="active"&&remote.sessionId&&remote.pendingAction==null&&Number.isFinite(expiry)&&Date.now()<expiry)return false;}
295:       root.console?.warn?.("[Career Mode Showdown] Shared refresh paused until the private session is reconnected.");
296:       void root.CareerModeProductionSharedJourneyReconnect?.refresh?.();
297:       return true;
298:     }catch(_error){return false;}
299:   }
300:   async function ptcReportUnlessClosed(context,error){
301:     if(ptcSessionRecoveryOwnsFailure())return false;
302:     // Active-journey refreshers lose read access once the rivalry closes; a verified CLOSED state makes their failure expected, anything else is still reported.
303:     try{let current=ptcCurrentState();if(current?.phase!=="CLOSED"&&ptcRequest())current=await ptcRefresh();if(current&&current.phase==="CLOSED")return false;if(current&&current.phase==="DELETED")return false;}catch(_error){}
304:     ptcReport(context,error);return true;
305:   }
306:   // r87 W3-6: the atomic session close is checked against server time (freshSessionActivity: server - 5 min .. + 1 min), so it
307:   // uses the connection's server-anchored clock (js/sparkRemoteJoining.js clockNow); the phone clock only if that is missing.
308:   function ptcNow(){try{const now=Number(root.CareerModeSparkRemoteJoining?.clockNow?.());if(Number.isFinite(now)&&now>0)return now;}catch(_error){}return Date.now();}
309:   // Phoenix W7 (r100): the close stamps the session with the server-anchored time measured for this write (measured again when
310:   // the phone clock jumped or the page slept), as the session's other writes do; the running clock only if that is missing.
311:   async function ptcServerNow(context){try{const now=Number(await root.CareerModeSparkRemoteJoining?.serverNow?.(context.user));if(Number.isFinite(now)&&now>0)return now;}catch(_error){}return ptcNow();}
312:   async function ptcCloseOptions(context,intent){return {user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:context.request.rivalryId,sessionId:intent.sessionId,deviceId:context.deviceId,intent,nowEpochMs:await ptcServerNow(context),cryptoImpl:root.crypto};}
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
356:   function ptcDeletedState(request,terminalRead){return {phase:"DELETED",rivalryId:request.rivalryId,rivalryRevision:terminalRead.rivalryRevision,terminal:false,deleted:true,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
357:   async function ptcRetry(){
358:     if(closePromise)return closePromise;
359:     const current=ptcCurrentState();if(!current||current.phase!=="RECOVERY_PENDING"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_RECOVERY_REQUIRED",message:"There is nothing to retry."};
360:     const request=ptcRequest(),intent=protocol.verifyIntent(current.intent),generation=stateGeneration;busy=true;ptcPublish(request,{...current,automaticSaving:true});
361:     // H1017-2: the request and state generation are re-checked after every await, before any close call or session cleanup.
362:     const changed={ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
363:     const run=(async()=>{
364:       try{
365:         const context=await ptcResolveContext(request);if(!ptcStillCurrent(request,generation))return changed;
366:         const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
367:         if(!ptcStillCurrent(request,generation))return changed;
368:         // Codex #910: the other phone deleted the rivalry before this RETRY: DELETED at once, no close sent against it.
369:         if(terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
370:         if(terminalRead?.ok===true&&terminalRead.terminal===true){if(!ptcSameFinalResult(terminalRead,intent))ptcFail("TERMINAL_CLOSE_REPLAY_CONFLICT");try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcClosedState(request,terminalRead));return {ok:true,status:"replayed",replayed:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};}
371:         const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return changed;const result=await provider.close(options);
372:         if(!ptcStillCurrent(request,generation))return changed;
373:         if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
374:         if(ptcAmbiguous(result)){ptcPublish(request,current);return {...result,recoverable:true};}
375:         const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
376:         ptcPublish(request,{...current,message:result?.message||"Closing again did not work. Your final results are kept."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
377:       }catch(error){if(ptcAmbiguous(error)){ptcPublish(request,current);return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}if(ptcStillCurrent(request,generation))ptcPublish(request,current);ptcReport("Closing the Showdown failed again.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};}
378:     })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
379:   }
380:   // BH-7: the one-shot wake below never asks again when an initialize left Connected Rivalry unattached and "unavailable".
381:   // Re-ask at most once per 30 s, one attempt at a time (flag cleared in finally), only while no request exists and the page is
382:   // visible. r52's unthrottled retry re-ran initialize on every wake; each initialize emits a rivalry state-change event that
383:   // wakes this module again, so it looped and stalled the season-3 publish. The 30 s clock starts before the attempt, so the
384:   // attempt's own state-change event cannot start another one; it is fire-and-forget and nothing else waits on it.
385:   function ptcRivalryRetryDue(api){
386:     if(rivalryRetryInFlight||root.document?.visibilityState==="hidden")return false;
387:     if(ptcShowdown()?.sharedJourney?.mode!=="shared"||!api||typeof api.initialize!=="function")return false;
388:     const s=api.getState?.();if(!s||s.initialized!==true||s.attached===true||s.status!=="unavailable"||s.busy===true)return false;
389:     return !rivalryRetryAt||Date.now()-rivalryRetryAt>=RIVALRY_RETRY_MS;
390:   }
391:   function ptcRetryUnavailableRivalry(api){
392:     if(!ptcRivalryRetryDue(api))return false;
393:     rivalryRetryAt=Date.now();rivalryRetryInFlight=true;
394:     void Promise.resolve().then(()=>{const s=api.getState?.();if(s&&s.attached!==true&&s.status==="unavailable"&&!ptcRequest())return api.initialize();return null;}).catch(()=>{}).finally(()=>{rivalryRetryInFlight=false;});
395:     return true;
396:   }
397:   // r84 trim: while a shared Showdown is open, the budget layer keeps one listener on the rivalry root and one on the Session
398:   // (see CareerModeFirestoreBudget.watchContext); a change to either wakes this module at once.
399:   let contextWatchKey="";
400:   function ptcContextWake(){ptcWake({type:"career-mode-shared-wait-context-change"});}
401:   // r100 B6 JOIN speed: the shared setup screen (League Roulette, Ball Game) asks for this watch on each of its checks, so the
402:   // listener is there as soon as this Showdown's rivalry binding is known instead of on the next 15 s wake: with the faster
403:   // JOIN, League Roulette now opens before that wake, and its checks read the rivalry and Session from the server until then.
404:   // Only the watch is attached here; no check runs and nothing loads.
405:   function ptcWatchEarly(){if(contextWatchKey||root.document?.visibilityState==="hidden")return false;let request=null;try{request=ptcRequest();}catch(_error){request=null;}if(!request)return false;ptcWatchContext(request);return Boolean(contextWatchKey);}
406:   function ptcWatchContext(request){
407:     const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchContext!=="function")return;
408:     // A verified CLOSED (or deleted) Showdown never changes again: no context watch for it, so a phone unlock on the Champion
409:     // screen restores nothing for it (red team r87 A-03). The watch stays while the close can still be finished.
410:     const ended=request?ptcCurrentState():null,settled=ended?.phase==="DELETED"||(ended?.phase==="CLOSED"&&ended.terminal===true&&ended.rivalryId===request?.rivalryId);
411:     const id=request&&!settled&&root.document?.visibilityState!=="hidden"?request.rivalryId:"";
412:     if(id===contextWatchKey&&!id)return;
413:     contextWatchKey=id;try{budget.watchContext(id||null,ptcContextWake);}catch(_error){}
414:   }
415:   function ptcWake(event){
416:     ptcWatchPair();
417:     if(event?.type==="career-mode-save-library-authority-invalidated")return ptcClear();
418:     const request=ptcRequest();
419:     ptcWatchContext(request);
420:     if(!request){
421:       ptcClear();
422:       // After a reload the durable rivalry binding is only known once Connected Rivalry initializes; its state-change event wakes this module again.
423:       const api=ptcRivalryApi();if(!rivalryWakeRequested&&ptcShowdown()?.sharedJourney?.mode==="shared"&&api&&typeof api.initialize==="function"&&api.getState?.()?.initialized!==true){rivalryWakeRequested=true;rivalryRetryAt=Date.now();void Promise.resolve().then(()=>api.initialize()).catch(()=>{});}
424:       else ptcRetryUnavailableRivalry(api);
425:       return;
426:     }
427:     if(stateContextKey&&stateContextKey!==request.key)ptcClear();
428:     if(root.document?.visibilityState==="hidden")return;if(busy){if(event?.type==="career-mode-shared-wait-context-change")wakePending=true;return;}
429:     // r75: while the close is pending (FINAL RESULT READY TO CLOSE and the pending/blocked states) the partner may close at
430:     // any moment, so this check reads the rivalry root fresh instead of from the budget layer's quiet reuse.
431:     // r84 trim: a healthy context listener on the rivalry root (ptcWatchContext) delivers the partner's close at once, so the
432:     // fresh reads below run only while it is not confirmed (no listener, hidden page, dropped connection).
433:     const rootPath=`rivalries/${request.rivalryId}`,watched=Boolean(root.CareerModeFirestoreBudget?.contextHealthy?.(rootPath));
434:     if(["READY","RECOVERY_PENDING","BLOCKED"].includes(ptcCurrentState()?.phase)){if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
435:     // r84: between seasons nothing else re-reads the rivalry now that Final Reconciliation no longer loops, so the 60 s quiet reuse
436:     // could hold a partner's END SHOWDOWN for up to 75 s. A timer wake (no event) reads the rivalry root fresh at most every 45 s:
437:     // one extra read per 3 min per device, and the idle phone goes Home within ~45 s.
438:     else if(!event&&Date.now()-pollFreshAt>=POLL_FRESH_MS){pollFreshAt=Date.now();if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
439:     void ptcRefresh();
440:   }
441:   function ptcInstall(){
442:     if(installed)return true;installed=true;
443:     // r75: an ordinary startup with no shared Showdown loads none of the close runtime (Remote Joining stays unloaded);
444:     // the first wake that finds a shared Showdown loads it through ptcRefreshNow.
445:     if(ptcShowdown()?.sharedJourney?.mode==="shared")void ptcBootstrap().then(()=>ptcWake()).catch(error=>ptcReport("Closing the Showdown is unavailable right now.",error));
446:     for(const event of ["career-mode-shared-wait-context-change","career-mode-shared-final-reconciliation-state-change","career-mode-connected-account-state-change","career-mode-connected-rivalry-state-change","career-mode-active-save-changed","career-mode-save-library-authority-invalidated","career-mode-showdown-state-change"]){root.addEventListener?.(event,ptcWake);}
447:     root.document?.addEventListener?.("visibilitychange",ptcWake);
448:     root.addEventListener?.("career-mode-permanent-pair-ended",event=>ptcNoteEnded(event?.detail?.closedRivalryId));
449:     if(typeof root.setInterval==="function")root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())ptcWake();},POLL_MS);
450:     if(typeof root.setTimeout==="function")root.setTimeout(ptcWake,0);
451:     return true;
452:   }
```

## FILE: js/sparkTerminalClose.js (106 lines in total)
### lines 34-104
```javascript
34:   function stcEntitledRivalry(rivalry,accountId){const ids=Array.isArray(rivalry.data.authorizedAccountIds)?rivalry.data.authorizedAccountIds:[],slots=Array.isArray(rivalry.data.managerSlots)?rivalry.data.managerSlots:[];if(ids.length!==2||new Set(ids).size!==2||!ids.includes(accountId)||slots.length!==2||slots.some(slot=>!slot||slot.entitlementState!=="active"||typeof slot.accountId!=="string")||!ids.every(id=>slots.some(slot=>slot.accountId===id)))stpFail("TERMINAL_CLOSE_RIVALRY_AUTHORITY_INVALID");return ids;}
35:   function stcExactObject(value,keys){return Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key)));}
36:   function stcEuropaLeague(value){const won=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"europaLeague"));const icon=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"primePack"));const sacked=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"sacked"));if(!stcExactObject(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(icon?["primePack"]:[]),...(sacked?["sacked"]:[])])||(won&&(value.europaLeague!==true||value.championsLeague!==false))||(icon&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))||(sacked&&value.sacked!==true))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return won;}
37:   function stcScoreResult(value){const europaLeague=stcEuropaLeague(value);for(const key of ["leaguePosition","leaguePoints","leagueGoals"]){if(!Number.isInteger(value[key]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}if(value.leaguePosition<1||value.leaguePosition>20||value.leaguePoints<0||value.leaguePoints>114||value.leagueGoals<0||value.leagueGoals>300)stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}return (value.championsLeague?5:0)+(europaLeague?3:0)+(Number.isInteger(value.primePack)?value.primePack:0)+(value.leaguePosition===1?3:0)+(value.domesticCup?1:0)+((value.leaguePoints>=100||value.leagueGoals>=100)?1:0)+((value.topScorer||value.topAssist)?1:0);}
38:   function stcCommit(value,rivalryId,season){const scores=stcCommitScores(value,rivalryId,season);const sacked=stcSackedOf(value);return Object.freeze({...scores,sacked});}
39:   function stcCommitScores(value,rivalryId,season){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==season||value.runtimeRevision!=="1.9.1-r10"||value.phase!=="ACKNOWLEDGED"||value.revision!==3||!stcExactObject(value.results,["playerOne","playerTwo"]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return Object.freeze({playerOne:stcScoreResult(value.results.playerOne),playerTwo:stcScoreResult(value.results.playerTwo)});}
40:   function stcSetup(value,rivalryId,totalSeasons){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSetupLedger"||value.rivalryId!==rivalryId||value.revision!==6||value.phase!=="SHOWDOWN_CONFIRMED"||value.totalSeasons!==totalSeasons)stpFail("TERMINAL_CLOSE_SETUP_INVALID");return value;}
41:   // r89 Sacked: the progress carries sacked:{playerOne,playerTwo} exactly when the season it accepted had a sacked result;
42:   // no season is accepted after it and the close then needs the witness's endedBy:'sacked' and the same map (the Rules agree).
43:   function stcSackedOf(commit){const p1=commit.results.playerOne.sacked===true,p2=commit.results.playerTwo.sacked===true;return p1||p2?{playerOne:p1,playerTwo:p2}:null;}
44:   function stcProgressSacked(value){if(!Object.hasOwn(value,"sacked"))return null;const s=value.sacked;if(!stcExactObject(s,["playerOne","playerTwo"])||typeof s.playerOne!=="boolean"||typeof s.playerTwo!=="boolean"||!(s.playerOne||s.playerTwo))stpFail("TERMINAL_CLOSE_PROGRESS_INVALID");return s;}
45:   function stcIntentEnd(intent){return intent.endedBy==="sacked"?intent.completedSeason:intent.totalSeasons;}
46:   function stcProgress(value,totalSeasons){if(!stcExactObject(value,value&&typeof value==="object"&&Object.hasOwn(value,"sacked")?[...PROGRESS_KEYS,"sacked"]:PROGRESS_KEYS)||value.schemaVersion!==1||value.runtimeRevision!=="1.9.1-r18"||value.totalSeasons!==totalSeasons||!Number.isInteger(value.acceptedThroughSeason)||value.acceptedThroughSeason<1||value.acceptedThroughSeason>totalSeasons||!stcExactObject(value.managerTotals,["playerOne","playerTwo"])||!Number.isInteger(value.managerTotals.playerOne)||value.managerTotals.playerOne<0||!Number.isInteger(value.managerTotals.playerTwo)||value.managerTotals.playerTwo<0||(value.closedSessionRevision!==null&&(!Number.isInteger(value.closedSessionRevision)||value.closedSessionRevision<1)))stpFail("TERMINAL_CLOSE_PROGRESS_INVALID");stcProgressSacked(value);return value;}
47:   async function stcBuildRivalryEnvelope(operation,prior,data,now){const revision=prior.revision+1;return {schemaVersion:1,objectType:"rivalry",objectId:operation.rivalryId,revision,parentRevision:prior.revision,lifecycleState:"live",contentHash:await stcHashEnvelopeValue({objectType:"rivalry",objectId:operation.rivalryId,revision,data},operation.cryptoImpl),priorContentHash:prior.contentHash,updatedAt:now,updatedByAccountId:operation.accountId,updatedByDeviceId:operation.deviceId,data,tombstone:null};}
48:   function stcAccepted(operation,rivalry,sessionRevision,replayed){return stpFreeze({ok:true,status:replayed?"replayed":"accepted",replayed:Boolean(replayed),rivalryId:operation.rivalryId,sessionId:operation.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:rivalry.revision,sessionRevision,terminalWitness:stpClone(operation.intent),canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});}
49:   async function stcPrepareProgress(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
50:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
51:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);stcEntitledRivalry(rivalryValue,operation.accountId);
52:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return {closed:true,done:true,rivalry:rivalryValue,sessionRevision:progress.closedSessionRevision};}
53:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");
54:     const prior=rivalryValue.data.terminalProgress===undefined?null:stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);if(prior&&prior.closedSessionRevision!==null)stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");const endSeason=stcIntentEnd(operation.intent);if(prior&&(prior.acceptedThroughSeason===endSeason||stcProgressSacked(prior))){if(prior.acceptedThroughSeason!==endSeason)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");return {closed:false,done:true,rivalry:rivalryValue,progress:prior};}
55:     const season=prior?prior.acceptedThroughSeason+1:1;if(!prior)stcSetup(stcSnapshotValue(await transaction.get(references.setup)),operation.rivalryId,operation.intent.totalSeasons);const scores=stcCommit(stcSnapshotValue(await transaction.get(references.commit(season))),operation.rivalryId,season);const nextProgress={schemaVersion:1,runtimeRevision:"1.9.1-r18",totalSeasons:operation.intent.totalSeasons,acceptedThroughSeason:season,managerTotals:{playerOne:(prior?prior.managerTotals.playerOne:0)+scores.playerOne,playerTwo:(prior?prior.managerTotals.playerTwo:0)+scores.playerTwo},closedSessionRevision:null,...(scores.sacked?{sacked:{...scores.sacked}}:{})};if(scores.sacked&&season!==endSeason)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,{...rivalryValue.data,terminalProgress:nextProgress},now);return {closed:false,done:season===endSeason,rivalry:nextRivalry,progress:nextProgress,priorRivalry:rivalryValue};
56:   });}
57:   // Both managers close together: the partner's identical progress write can land between this write's read and its
58:   // commit, and the Rules then refuse the stale base (permission-denied, not an SDK-retried abort). Like r52's season
59:   // commit, treat it as a lost race only when a fresh read shows the rivalry moved past the revision this attempt read;
60:   // the next preflight re-checks everything. Any other denial is returned unchanged.
61:   async function stcConcurrentAdvance(error,prior,operation,references){
62:     if(!["permission-denied","firestore/permission-denied","permission_denied"].includes(error?.code))return false;
63:     try{const fresh=await operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>stcSnapshotValue(await transaction.get(references.rivalry)));return Boolean(fresh&&Number.isInteger(fresh.revision)&&fresh.revision>prior.revision);}catch(_error){return false;}
64:   }
65:   async function stcAdvanceProgress(operation,references){
66:     // The r75 budget layer serves this read-only preflight as cached document reads without a commit.
67:     // Keep its account/device/setup/commit reads out of the writing transaction's Rules expression budget.
68:     for(let attempt=0;attempt<=operation.intent.totalSeasons;attempt++){
69:       const prepared=await stcPrepareProgress(operation,references);if(!prepared.priorRivalry)return prepared;
70:       let accepted;
71:       try{accepted=await operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
72:         const current=stcSnapshotValue(await transaction.get(references.rivalry));
73:         if(!current||current.revision!==prepared.priorRivalry.revision||current.contentHash!==prepared.priorRivalry.contentHash)return false;
74:         transaction.set(references.rivalry,prepared.rivalry);return true;
75:       });}catch(error){if(!await stcConcurrentAdvance(error,prepared.priorRivalry,operation,references))throw error;accepted=false;}
76:       // A concurrent progress write requires a new preflight for the next season, including SDK callback retries.
77:       if(accepted){const {priorRivalry,...progress}=prepared;return progress;}
78:     }
79:     stpFail("TERMINAL_CLOSE_PROGRESS_STALLED");
80:   }
81:   async function stcFinalize(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
82:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
83:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);const authorized=stcEntitledRivalry(rivalryValue,operation.accountId);const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);
84:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return stcAccepted(operation,rivalryValue,progress.closedSessionRevision,true);}
85:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");const progressSacked=stcProgressSacked(progress),intentSacked=operation.intent.endedBy==="sacked"?operation.intent.sacked:null;if(progress.acceptedThroughSeason!==stcIntentEnd(operation.intent)||Boolean(progressSacked)!==Boolean(intentSacked)||(progressSacked&&(progressSacked.playerOne!==intentSacked.playerOne||progressSacked.playerTwo!==intentSacked.playerTwo))||progress.closedSessionRevision!==null||progress.managerTotals.playerOne!==operation.intent.managerTotals.playerOne||progress.managerTotals.playerTwo!==operation.intent.managerTotals.playerTwo)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");
86:     const sessionValue=stcSnapshotValue(await transaction.get(references.session));if(!sessionValue)stpFail("TERMINAL_CLOSE_SESSION_NOT_FOUND");const session=await sessionProtocol.verifySession(sessionValue,operation.rivalryId,operation.sessionId,operation.cryptoImpl);if(!session.members.includes(operation.accountId))stpFail("TERMINAL_CLOSE_SESSION_MEMBER_REQUIRED");if(session.data.state!=="active"||session.members.length!==2||authorized.some(id=>!session.members.includes(id)))stpFail("TERMINAL_CLOSE_SESSION_NOT_ACTIVE");
87:     const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),sessionData={...session.data,state:"closed",lastActivityAt:now,revokedAt:null};const nextSession=await sessionProtocol.buildEnvelope({sessionId:operation.sessionId,revision:sessionValue.revision+1,parentRevision:sessionValue.revision,priorContentHash:sessionValue.contentHash,updatedAt:now,accountId:operation.accountId,deviceId:operation.deviceId,data:sessionData,cryptoImpl:operation.cryptoImpl});const nextProgress={...stpClone(progress),closedSessionRevision:nextSession.revision};const rivalryData={...rivalryValue.data,connectionState:"closed",terminalProgress:nextProgress,terminalClose:stpClone(operation.intent)},nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,rivalryData,now);transaction.set(references.session,nextSession);transaction.set(references.rivalry,nextRivalry);return stcAccepted(operation,nextRivalry,nextSession.revision,false);
88:   });}
89:   // The same race at the last step: both managers finalize at once and the partner's atomic close lands between this
90:   // attempt's rivalry read and its session read, so the Rules refuse the read of the now-closed session (permission-denied,
91:   // not an SDK-retried abort). A fresh preflight that finds the rivalry closed with this exact witness means the partner
92:   // closed this same Showdown: answer as a replay. Any other denial, or a different witness, is returned unchanged.
93:   async function stcConcurrentFinalize(error,operation,references){
94:     if(!["permission-denied","firestore/permission-denied","permission_denied"].includes(error?.code))return null;
95:     let fresh;try{fresh=await stcPrepareProgress(operation,references);}catch(_error){return null;}
96:     return fresh&&fresh.closed===true?stcAccepted(operation,fresh.rivalry,fresh.sessionRevision,true):null;
97:   }
98:   async function stcClose(options={}){try{const operation=stcNormalizeOptions(options),references=stcRefs(operation);for(let step=0;step<=operation.intent.totalSeasons;step++){const progress=await stcAdvanceProgress(operation,references);if(progress.closed)return stcAccepted(operation,progress.rivalry,progress.sessionRevision,true);if(progress.done)break;if(step===operation.intent.totalSeasons)stpFail("TERMINAL_CLOSE_PROGRESS_STALLED");}try{return await stcFinalize(operation,references);}catch(error){const replay=await stcConcurrentFinalize(error,operation,references);if(replay)return replay;throw error;}}catch(error){return stcResultError(error,"TERMINAL_CLOSE_FAILED");}}
99:   // r79: a rivalry closed with no terminal witness was closed by DELETE CURRENT SHOWDOWN (the pair's abandon closure), not by a
100:   // finished Showdown. The read says so ("deleted") instead of failing as an invalid witness, so the other manager's page knows.
101:   // Phoenix W2 F3: the close's time from the same read (no new read). The closing write's rivalry updatedAt equals the closed
102:   // session's lastActivityAt, which the Rules hold to the server's request.time (freshSessionActivity: -5 min..+1 min).
103:   function stcMillis(value){try{const ms=value&&typeof value.toMillis==="function"?value.toMillis():Number.NaN;return Number.isFinite(ms)&&ms>0?ms:null;}catch(_error){return null;}}
104:   async function stcRead(options={}){try{stcValidateSdk(options.firestore,options.firebaseSdk);if(!protocol||typeof protocol.verifyIntent!=="function")stpFail("TERMINAL_CLOSE_DEPENDENCY_UNAVAILABLE");const accountId=stcNormalizeAccount(options.user),deviceId=stcNormalizeId(options.deviceId,/^device_[0-9a-f]{32}$/,"TERMINAL_CLOSE_DEVICE_INVALID"),rivalryId=stcNormalizeId(options.rivalryId,/^pair_[0-9a-f]{64}$/,"TERMINAL_CLOSE_RIVALRY_INVALID"),cryptoImpl=options.cryptoImpl||root.crypto,sdk=options.firebaseSdk,db=options.firestore;return await sdk.runTransaction(db,async transaction=>{stcAssertActiveAccount(stcSnapshotValue(await transaction.get(sdk.doc(db,"accounts",accountId))),accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(sdk.doc(db,"accounts",accountId,"devices",deviceId))),deviceId);const rivalry=await stcVerifyEnvelope(stcSnapshotValue(await transaction.get(sdk.doc(db,"rivalries",rivalryId))),"rivalry",rivalryId,cryptoImpl);stcEntitledRivalry(rivalry,accountId);if(rivalry.data.connectionState!=="closed")return stpFreeze({ok:true,status:"open",rivalryId,rivalryState:rivalry.data.connectionState,terminal:false});if(rivalry.data.terminalClose===undefined||rivalry.data.terminalClose===null)return stpFreeze({ok:true,status:"deleted",rivalryId,rivalryState:"closed",rivalryRevision:rivalry.revision,terminal:false,deleted:true,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});const intent=protocol.verifyIntent(rivalry.data.terminalClose),progress=stcProgress(rivalry.data.terminalProgress,intent.totalSeasons);if(intent.rivalryId!==rivalryId||progress.acceptedThroughSeason!==stcIntentEnd(intent)||Boolean(stcProgressSacked(progress))!==(intent.endedBy==="sacked")||progress.managerTotals.playerOne!==intent.managerTotals.playerOne||progress.managerTotals.playerTwo!==intent.managerTotals.playerTwo||!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_RIVALRY_MISMATCH");return stpFreeze({ok:true,status:"closed",rivalryId,rivalryState:"closed",rivalryRevision:rivalry.revision,sessionRevision:progress.closedSessionRevision,terminal:true,terminalWitness:stpClone(intent),closedAtMs:stcMillis(rivalry.updatedAt),canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});});}catch(error){return stcResultError(error,"TERMINAL_CLOSE_READ_FAILED");}}
```

## FILE: js/sharedTerminalClose.js (47 lines in total)
### lines 1-47
```javascript
1: (function(root,factory){
2:   const finalModule=typeof module!=="undefined"&&module.exports?require("./sharedFinalReconciliation.js"):root.CareerModeSharedFinalReconciliation;
3:   const api=factory(finalModule);
4:   if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CareerModeSharedTerminalClose=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(finalModule){
6:   "use strict";
7:   const RUNTIME_REVISION="1.9.1-r18",READY_PHASE="TERMINAL_CLOSE_READY",CLOSED_PHASE="TERMINAL_CLOSED";
8:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
9:   const INTENT_KEYS=Object.freeze(["schemaVersion","runtimeRevision","phase","rivalryId","sessionId","totalSeasons","completedSeason","managerTotals","winner","terminal","finalSeasonReconciled","nextSeason","extraSeasonAllowed","rivalryConnectionState","sessionTargetState","terminalReadAllowed","canonicalStorageMutation","providerWriteRequired","listPermissionRequired","billingRequired"]);
10:   function tcFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
11:   function tcPlain(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value);}
12:   function tcClone(value){return JSON.parse(JSON.stringify(value));}
13:   function tcFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(tcFreeze);Object.freeze(value);}return value;}
14:   function tcStable(value){if(value===null||typeof value!=="object")return JSON.stringify(value);if(Array.isArray(value))return `[${value.map(tcStable).join(",")}]`;return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${tcStable(value[key])}`).join(",")}}`;}
15:   function tcVerifyIntent(value){
16:     // r89 Sacked: optional endedBy:'sacked' + sacked:{playerOne,playerTwo} (at least one true); completedSeason is then the
17:     // sacked season, at most totalSeasons. A witness without them is the unchanged full-length shape (old witnesses verify).
18:     const sacked=tcPlain(value)&&(Object.hasOwn(value,"endedBy")||Object.hasOwn(value,"sacked")),keys=sacked?[...INTENT_KEYS,"endedBy","sacked"]:INTENT_KEYS;
19:     if(!tcPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))tcFail("TERMINAL_CLOSE_INTENT_INVALID");
20:     if(sacked&&(value.endedBy!=="sacked"||!tcPlain(value.sacked)||Object.keys(value.sacked).length!==2||typeof value.sacked.playerOne!=="boolean"||typeof value.sacked.playerTwo!=="boolean"||!(value.sacked.playerOne||value.sacked.playerTwo)))tcFail("TERMINAL_CLOSE_INTENT_INVALID");
21:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||value.phase!==READY_PHASE)tcFail("TERMINAL_CLOSE_INTENT_INVALID");
22:     if(!/^pair_[0-9a-f]{64}$/.test(String(value.rivalryId||"")))tcFail("TERMINAL_CLOSE_RIVALRY_INVALID");
23:     if(!/^session_[0-9a-f]{64}$/.test(String(value.sessionId||"")))tcFail("TERMINAL_CLOSE_SESSION_INVALID");
24:     if(![1,3,5,10].includes(value.totalSeasons)||(sacked?!(Number.isInteger(value.completedSeason)&&value.completedSeason>=1&&value.completedSeason<=value.totalSeasons):value.completedSeason!==value.totalSeasons))tcFail("TERMINAL_CLOSE_SEASON_BOUNDARY_INVALID");
25:     if(!tcPlain(value.managerTotals)||!Number.isInteger(value.managerTotals.playerOne)||value.managerTotals.playerOne<0||!Number.isInteger(value.managerTotals.playerTwo)||value.managerTotals.playerTwo<0)tcFail("TERMINAL_CLOSE_SCORE_AUTHORITY_INVALID");
26:     const winner=value.managerTotals.playerOne>value.managerTotals.playerTwo?"playerOne":value.managerTotals.playerTwo>value.managerTotals.playerOne?"playerTwo":"draw";
27:     if(value.winner!==winner||(!ROLES.includes(value.winner)&&value.winner!=="draw"))tcFail("TERMINAL_CLOSE_WINNER_MISMATCH");
28:     if(value.terminal!==true||value.finalSeasonReconciled!==true||value.nextSeason!==null||value.extraSeasonAllowed!==false)tcFail("TERMINAL_CLOSE_FINAL_AUTHORITY_INVALID");
29:     if(value.rivalryConnectionState!=="closed"||value.sessionTargetState!=="closed"||value.terminalReadAllowed!==true)tcFail("TERMINAL_CLOSE_STATE_INVALID");
30:     if(value.canonicalStorageMutation!==false||value.providerWriteRequired!==true||value.listPermissionRequired!==false||value.billingRequired!==false)tcFail("TERMINAL_CLOSE_SAFETY_INVALID");
31:     return tcFreeze(tcClone(value));
32:   }
33:   function tcPrepare(finalReconciliation,{sessionId}={}){
34:     if(!finalModule||typeof finalModule.verifyProjection!=="function")tcFail("TERMINAL_CLOSE_FINAL_PROTOCOL_UNAVAILABLE");
35:     let final;try{final=finalModule.verifyProjection(finalReconciliation);}catch(_error){tcFail("TERMINAL_CLOSE_FINAL_RECONCILIATION_REQUIRED");}
36:     return tcVerifyIntent({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase:READY_PHASE,rivalryId:final.rivalryId,sessionId:String(sessionId||"").trim().toLowerCase(),totalSeasons:final.totalSeasons,completedSeason:final.completedSeason,managerTotals:tcClone(final.managerTotals),winner:final.winner,terminal:true,finalSeasonReconciled:true,nextSeason:null,extraSeasonAllowed:false,rivalryConnectionState:"closed",sessionTargetState:"closed",terminalReadAllowed:true,canonicalStorageMutation:false,providerWriteRequired:true,listPermissionRequired:false,billingRequired:false,...(final.endedBy==="sacked"?{endedBy:"sacked",sacked:tcClone(final.sacked)}:{})});
37:   }
38:   function tcWitnessKey(value){return tcStable(tcVerifyIntent(value));}
39:   function tcSameWitness(left,right){try{return tcWitnessKey(left)===tcWitnessKey(right);}catch(_error){return false;}}
40:   function tcClosed(intent,providerResult){
41:     const verified=tcVerifyIntent(intent);
42:     if(!tcPlain(providerResult)||providerResult.ok!==true||!Number.isInteger(providerResult.rivalryRevision)||providerResult.rivalryRevision<1||!Number.isInteger(providerResult.sessionRevision)||providerResult.sessionRevision<1)tcFail("TERMINAL_CLOSE_PROVIDER_RESULT_INVALID");
43:     if(String(providerResult.rivalryId||"")!==verified.rivalryId||String(providerResult.sessionId||"")!==verified.sessionId||providerResult.sessionState!=="closed"||providerResult.rivalryState!=="closed")tcFail("TERMINAL_CLOSE_PROVIDER_RESULT_INVALID");
44:     return tcFreeze({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase:CLOSED_PHASE,rivalryId:verified.rivalryId,sessionId:verified.sessionId,totalSeasons:verified.totalSeasons,...(verified.endedBy==="sacked"?{completedSeason:verified.completedSeason,endedBy:"sacked",sacked:tcClone(verified.sacked)}:{}),winner:verified.winner,managerTotals:tcClone(verified.managerTotals),rivalryRevision:providerResult.rivalryRevision,sessionRevision:providerResult.sessionRevision,replayed:providerResult.replayed===true,terminal:true,nextSeason:null,extraSeasonAllowed:false,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
45:   }
46:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-terminal-close",runtimeRevision:RUNTIME_REVISION,readyPhase:READY_PHASE,closedPhase:CLOSED_PHASE,prepare:tcPrepare,verifyIntent:tcVerifyIntent,witnessKey:tcWitnessKey,sameWitness:tcSameWitness,closeResult:tcClosed,createsAdditionalSeason:false,preservesAccumulatedScoring:true,terminalReadAllowed:true,persistedWitnessProviderVerifiableOnly:true,canonicalStorageMutation:false,providerWriteRequired:true,listPermissionRequired:false,billingRequired:false});
47: });
```

## FILE: firestore.terminal-close-production.fragment.rules (274 lines in total)
### lines 1-274
```
1: // SSJR_TERMINAL_CLOSE_FUNCTIONS_BEGIN
2:     function ssjrTerminalValidWinner(intent) {
3:       return (intent.managerTotals.playerOne > intent.managerTotals.playerTwo && intent.winner == 'playerOne')
4:         || (intent.managerTotals.playerTwo > intent.managerTotals.playerOne && intent.winner == 'playerTwo')
5:         || (intent.managerTotals.playerOne == intent.managerTotals.playerTwo && intent.winner == 'draw');
6:     }
7:     function ssjrTerminalValidIntent(rivalryId, intent) {
8:       return intent is map
9:         && intent.keys().hasOnly([
10:           'schemaVersion','runtimeRevision','phase','rivalryId','sessionId','totalSeasons','completedSeason',
11:           'managerTotals','winner','terminal','finalSeasonReconciled','nextSeason','extraSeasonAllowed',
12:           'rivalryConnectionState','sessionTargetState','terminalReadAllowed','canonicalStorageMutation','providerWriteRequired',
13:           'endedBy','sacked',
14:           'listPermissionRequired','billingRequired'
15:         ])
16:         && intent.schemaVersion == 1
17:         && intent.runtimeRevision == '1.9.1-r18'
18:         && intent.phase == 'TERMINAL_CLOSE_READY'
19:         && intent.rivalryId == rivalryId
20:         && validSessionId(intent.sessionId)
21:         && intent.totalSeasons in [1,3,5,10]
22:         // r89 Sacked: a Showdown with a sacking ends after that season (endedBy 'sacked', completedSeason <= totalSeasons);
23:         // the close below ties completedSeason and the sacked map to the Terminal Progress. Without endedBy it is full length.
24:         && intent.completedSeason is int
25:         && (intent.completedSeason == intent.totalSeasons
26:           || (intent.get('endedBy', null) == 'sacked' && intent.completedSeason >= 1 && intent.completedSeason < intent.totalSeasons))
27:         && (!('endedBy' in intent) || (intent.endedBy == 'sacked' && 'sacked' in intent))
28:         && intent.managerTotals is map
29:         && intent.managerTotals.keys().hasOnly(['playerOne','playerTwo'])
30:         && intent.managerTotals.playerOne is int
31:         && intent.managerTotals.playerOne >= 0
32:         && intent.managerTotals.playerTwo is int
33:         && intent.managerTotals.playerTwo >= 0
34:         && ssjrTerminalValidWinner(intent)
35:         && intent.terminal == true
36:         && intent.finalSeasonReconciled == true
37:         && intent.nextSeason == null
38:         && intent.extraSeasonAllowed == false
39:         && intent.rivalryConnectionState == 'closed'
40:         && intent.sessionTargetState == 'closed'
41:         && intent.terminalReadAllowed == true
42:         && intent.canonicalStorageMutation == false
43:         && intent.providerWriteRequired == true
44:         && intent.listPermissionRequired == false
45:         && intent.billingRequired == false;
46:     }
47:     // Canonical season score: CL +5, EL +3 (r80; the key exists only when won), league title +3, cup +1,
48:     // 100 points or 100 goals +1, top scorer or top assist +1, Prime Pack 4, 3, 2 or 1 (the key exists only when won). A season is at most 15.
49:     function ssjrTerminalScore(result) {
50:       return (result.championsLeague == true ? 5 : 0)
51:         + (result.get('europaLeague', false) == true ? 3 : 0)
52:         + result.get('primePack', 0)
53:         + (result.leaguePosition == 1 ? 3 : 0)
54:         + (result.domesticCup == true ? 1 : 0)
55:         + ((result.leaguePoints >= 100 || result.leagueGoals >= 100) ? 1 : 0)
56:         + ((result.topScorer == true || result.topAssist == true) ? 1 : 0);
57:     }
58:     function ssjrTerminalCommitAccepted(root, rivalryId, seasonNumber) {
59:       return root is map
60:         && root.schemaVersion == 1
61:         && root.objectType == 'sharedSeasonCommit'
62:         && root.rivalryId == rivalryId
63:         && root.seasonNumber == seasonNumber
64:         && root.runtimeRevision == '1.9.1-r10'
65:         && root.phase == 'ACKNOWLEDGED'
66:         && root.revision == 3
67:         && root.results is map
68:         && root.results.keys().hasOnly(['playerOne','playerTwo'])
69:         && root.results.playerOne is map
70:         && root.results.playerTwo is map;
71:     }
72:     // r89 Sacked: the Terminal Progress carries sacked:{playerOne,playerTwo} exactly when the season it accepts has a
73:     // sacked result (either manager); its bools equal the commit's. No further season is accepted after it. No extra read:
74:     // the commit is the one the progress step already gets. A committed result holds 'sacked' only as true (the commit
75:     // rules), so 'sacked' in a result is the tick. The progress record's own key is the guard: a Showdown nobody was
76:     // sacked in pays only the two key tests (the 1,000-expression budget of the last progress write).
77:     function ssjrTerminalSackedMatches(progress, commit) {
78:       return ('sacked' in progress)
79:         ? progress.sacked == {'playerOne': 'sacked' in commit.results.playerOne, 'playerTwo': 'sacked' in commit.results.playerTwo}
80:           && progress.sacked != {'playerOne': false, 'playerTwo': false}
81:         : !('sacked' in commit.results.playerOne) && !('sacked' in commit.results.playerTwo);
82:     }
83:     function ssjrTerminalSeasonId(seasonNumber) {
84:       return 'season_' + string(seasonNumber);
85:     }
86:     // The shape of a Terminal Progress record (the new record of every progress write and the closing check in the pair
87:     // fragment both name the seven keys it may hold).
88:     function ssjrTerminalProgressShape(progress, keys) {
89:       return progress is map
90:         && progress.keys().hasOnly(keys)
91:         && progress.schemaVersion == 1
92:         && progress.runtimeRevision == '1.9.1-r18'
93:         && progress.totalSeasons in [1,3,5,10]
94:         && progress.acceptedThroughSeason is int
95:         && progress.acceptedThroughSeason >= 1
96:         && progress.acceptedThroughSeason <= progress.totalSeasons
97:         && progress.managerTotals is map
98:         && progress.managerTotals.keys().hasOnly(['playerOne','playerTwo'])
99:         && progress.managerTotals.playerOne is int
100:         && progress.managerTotals.playerOne >= 0
101:         && progress.managerTotals.playerOne <= progress.acceptedThroughSeason * 15
102:         && progress.managerTotals.playerTwo is int
103:         && progress.managerTotals.playerTwo >= 0
104:         && progress.managerTotals.playerTwo <= progress.acceptedThroughSeason * 15
105:         && (progress.closedSessionRevision == null || (progress.closedSessionRevision is int && progress.closedSessionRevision >= 1));
106:     }
107:     function ssjrTerminalBaseRivalryPreserved(before, after) {
108:       return after.data.connectionStateBeforeDeletion == before.data.connectionStateBeforeDeletion
109:         && after.data.managerSlots == before.data.managerSlots
110:         && after.data.authorizedAccountIds == before.data.authorizedAccountIds
111:         && after.data.createdByAccountId == before.data.createdByAccountId
112:         && after.data.createdAt == before.data.createdAt;
113:     }
114:     function ssjrTerminalProgressActorValid(before, after) {
115:       return signedIn()
116:         && activeDevice(after.updatedByDeviceId)
117:         && after.updatedByAccountId == request.auth.uid
118:         && before.data.authorizedAccountIds is list
119:         && before.data.authorizedAccountIds.size() == 2
120:         && before.data.authorizedAccountIds[0] != before.data.authorizedAccountIds[1]
121:         && request.auth.uid in before.data.authorizedAccountIds;
122:     }
123:     function ssjrTerminalInitialProgress(rivalryId, before, after) {
124:       let progress = after.data.terminalProgress;
125:       let setup = get(/databases/$(database)/documents/rivalries/$(rivalryId)/sharedSetup/authoritative).data;
126:       let commit = get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/season_1).data;
127:       return progress.acceptedThroughSeason == 1
128:         && progress.closedSessionRevision == null
129:         && setup.schemaVersion == 1
130:         && setup.objectType == 'sharedSetupLedger'
131:         && setup.rivalryId == rivalryId
132:         && setup.revision == 6
133:         && setup.phase == 'SHOWDOWN_CONFIRMED'
134:         && setup.totalSeasons == progress.totalSeasons
135:         // r89 Sacked: checked before the commit and score terms, so a wrong or missing map is refused early (a refusal
136:         // at the end of this path runs into the 1,000-expression limit; measured on the emulator).
137:         && (('sacked' in progress) ? ssjrTerminalSackedMatches(progress, commit) : (!('sacked' in commit.results.playerOne) && !('sacked' in commit.results.playerTwo)))
138:         && ssjrTerminalCommitAccepted(commit, rivalryId, 1)
139:         && progress.managerTotals.playerOne == ssjrTerminalScore(commit.results.playerOne)
140:         && progress.managerTotals.playerTwo == ssjrTerminalScore(commit.results.playerTwo);
141:     }
142:     function ssjrTerminalAdvanceProgress(rivalryId, before, after) {
143:       let prior = before.data.terminalProgress;
144:       let progress = after.data.terminalProgress;
145:       let nextSeason = prior.acceptedThroughSeason + 1;
146:       let seasonId = ssjrTerminalSeasonId(nextSeason);
147:       let commit = get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$(seasonId)).data;
148:       // Rules headroom (r89): the prior record is the stored Terminal Progress, which these Rules (and every earlier r18 version)
149:       // only ever accept through the full shape check below (ValidProgressUpdate), so its shape is not proven again here.
150:       // What the advance needs from it is tested directly: no season after a sacked one, no close yet, and its numbers
151:       // carry into the new record, whose own shape is checked in full.
152:       return !('sacked' in prior)
153:         && prior.closedSessionRevision == null
154:         && progress.closedSessionRevision == null
155:         && progress.totalSeasons == prior.totalSeasons
156:         && nextSeason <= prior.totalSeasons
157:         && progress.acceptedThroughSeason == nextSeason
158:         && (('sacked' in progress) ? ssjrTerminalSackedMatches(progress, commit) : (!('sacked' in commit.results.playerOne) && !('sacked' in commit.results.playerTwo)))
159:         && ssjrTerminalCommitAccepted(commit, rivalryId, nextSeason)
160:         && progress.managerTotals.playerOne == prior.managerTotals.playerOne + ssjrTerminalScore(commit.results.playerOne)
161:         && progress.managerTotals.playerTwo == prior.managerTotals.playerTwo + ssjrTerminalScore(commit.results.playerTwo);
162:     }
163:     // Stale-write gate (both managers save the same Terminal Close step at once). After the cheap checks that every
164:     // other write path already fails on, the CAS revision step is the condition of a ternary: a write built on a
165:     // revision the document already left is refused right there, and an evaluation pass that cannot read the stored
166:     // document stops there too instead of running the whole check into the 1,000-expression limit. The step stays
167:     // required inside ssjrTerminalFinalEnvelopeCas, so no outcome changes; only the refusal comes sooner.
168:     function ssjrTerminalValidProgressUpdate(rivalryId) {
169:       let before = resource.data;
170:       let after = request.resource.data;
171:       return rivalryId.matches('^pair_[0-9a-f]{64}$')
172:         && before.data.connectionState == 'active'
173:         && after.data.connectionState == 'active'
174:         && ((after.revision == before.revision + 1) ? (ssjrTerminalFinalEnvelopeCas(before, after, 'rivalry', rivalryId)
175:         && after.data.diff(before.data).affectedKeys().hasOnly(['terminalProgress'])
176:         && ssjrTerminalProgressActorValid(before, after)
177:         // r88 Rules slimming: the new progress record's shape is checked once here for both branches (it was the first
178:         // conjunct of each); same conjunction per branch, same writes allowed and denied, one expansion fewer per branch.
179:         && ssjrTerminalProgressShape(after.data.terminalProgress, ['schemaVersion','runtimeRevision','totalSeasons','acceptedThroughSeason','managerTotals','closedSessionRevision','sacked'])
180:         && (
181:           (!('terminalProgress' in before.data) && ssjrTerminalInitialProgress(rivalryId, before, after))
182:           || ('terminalProgress' in before.data && ssjrTerminalAdvanceProgress(rivalryId, before, after))
183:         )) : false);
184:     }
185:     function ssjrTerminalFinalEnvelopeCas(before, after, objectType, objectId) {
186:       return before.objectType == objectType
187:         && before.objectId == objectId
188:         && before.lifecycleState == 'live'
189:         && after.schemaVersion == before.schemaVersion
190:         && after.objectType == objectType
191:         && after.objectId == objectId
192:         && after.lifecycleState == 'live'
193:         && after.revision == before.revision + 1
194:         && after.parentRevision == before.revision
195:         && after.priorContentHash == before.contentHash
196:         && validHash(after.contentHash)
197:         && after.tombstone == null
198:         && after.diff(before).affectedKeys().hasOnly([
199:           'revision','parentRevision','contentHash','priorContentHash','updatedAt','updatedByAccountId','updatedByDeviceId','data'
200:         ]);
201:     }
202:     function ssjrTerminalParentCloseRequested(rivalryId, sessionId) {
203:       let parentAfter = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
204:       return parentAfter.data.connectionState == 'closed'
205:         && parentAfter.data.terminalClose.runtimeRevision == '1.9.1-r18'
206:         && parentAfter.data.terminalClose.sessionId == sessionId;
207:     }
208:     function ssjrTerminalValidAtomicSessionClose(rivalryId, sessionId) {
209:       let before = resource.data;
210:       let after = request.resource.data;
211:       let parentBefore = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
212:       let parentAfter = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
213:       return after.data.state == 'closed'
214:         && ssjrTerminalParentCloseRequested(rivalryId, sessionId)
215:         && ((after.revision == before.revision + 1) ? (signedIn()
216:         && validSessionId(sessionId)
217:         && before.data.rivalryId == rivalryId
218:         && before.data.state == 'active'
219:         && request.auth.uid in before.data.memberAccountIds
220:         && ssjrTerminalFinalEnvelopeCas(before, after, 'session', sessionId)
221:         && after.updatedByAccountId == request.auth.uid
222:         && after.data.diff(before.data).affectedKeys().hasOnly(['state','lastActivityAt'])
223:         && after.data.state == 'closed'
224:         && after.data.lastActivityAt == after.updatedAt
225:         && freshSessionActivity(after.data.lastActivityAt)
226:         && parentBefore.data.connectionState == 'active'
227:         && parentAfter.data.connectionState == 'closed'
228:         && parentAfter.data.terminalClose.sessionId == sessionId
229:         && parentAfter.data.terminalProgress.closedSessionRevision == after.revision
230:         && parentAfter.updatedByAccountId == request.auth.uid
231:         && parentAfter.updatedByDeviceId == after.updatedByDeviceId) : false);
232:     }
233:     function ssjrTerminalValidCloseUpdate(rivalryId) {
234:       let before = resource.data;
235:       let after = request.resource.data;
236:       let priorProgress = before.data.terminalProgress;
237:       let progress = after.data.terminalProgress;
238:       let intent = after.data.terminalClose;
239:       let sessionAfter = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/sessions/$(intent.sessionId)).data;
240:       return rivalryId.matches('^pair_[0-9a-f]{64}$')
241:         && signedIn()
242:         && before.data.connectionState == 'active'
243:         && after.data.connectionState == 'closed'
244:         && ((after.revision == before.revision + 1) ? (ssjrTerminalFinalEnvelopeCas(before, after, 'rivalry', rivalryId)
245:         && after.data.diff(before.data).affectedKeys().hasOnly(['connectionState','terminalProgress','terminalClose'])
246:         && before.data.authorizedAccountIds is list
247:         && before.data.authorizedAccountIds.size() == 2
248:         && before.data.authorizedAccountIds[0] != before.data.authorizedAccountIds[1]
249:         && request.auth.uid in before.data.authorizedAccountIds
250:         && activeDevice(after.updatedByDeviceId)
251:         && after.updatedByAccountId == request.auth.uid
252:         && priorProgress.runtimeRevision == '1.9.1-r18'
253:         && (('sacked' in priorProgress)
254:           ? (intent.get('endedBy', null) == 'sacked' && intent.get('sacked', null) == priorProgress.sacked && intent.completedSeason == priorProgress.acceptedThroughSeason)
255:           : (priorProgress.acceptedThroughSeason == priorProgress.totalSeasons && !('endedBy' in intent) && !('sacked' in intent)))
256:         && priorProgress.closedSessionRevision == null
257:         && progress.diff(priorProgress).affectedKeys().hasOnly(['closedSessionRevision'])
258:         && progress.closedSessionRevision is int
259:         && progress.closedSessionRevision == sessionAfter.revision
260:         && ssjrTerminalValidIntent(rivalryId, intent)
261:         && intent.totalSeasons == priorProgress.totalSeasons
262:         && intent.managerTotals == priorProgress.managerTotals
263:         && sessionAfter.objectType == 'session'
264:         && sessionAfter.objectId == intent.sessionId
265:         && sessionAfter.data.rivalryId == rivalryId
266:         && sessionAfter.data.state == 'closed'
267:         && sessionAfter.updatedByAccountId == request.auth.uid
268:         && sessionAfter.updatedByDeviceId == after.updatedByDeviceId) : false);
269:     }
270:     function ssjrTerminalValidRivalryUpdate(rivalryId) {
271:       return (request.resource.data.data.connectionState == 'active' && ssjrTerminalValidProgressUpdate(rivalryId))
272:         || (request.resource.data.data.connectionState == 'closed' && ssjrTerminalValidCloseUpdate(rivalryId));
273:     }
274: // SSJR_TERMINAL_CLOSE_FUNCTIONS_END
```

## FILE: js/productionSharedJourneyEntry.js (919 lines in total)
### lines 234-276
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
269:   // Markerless waiting codes belong to the retired path. A real START closes them before writing the boundary.
270:   async function needsCareerStart(decision){
271:     if(!decision||decision.action!=="resume-waiting"||entryIdentityState()?.managerId!=="daniel")return false;
272:     try{
273:       const modes=await loadScript("showdown-modes","js/showdownModes.js",()=>root.CareerModeShowdownModes);
274:       modes?.install?.();return (await modes?.resolve?.())?.careerStarted===false;
275:     }catch(_error){return false;}
276:   }
```
### lines 470-499
```javascript
470:   function closedHere(){
471:     try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();if(t&&t.phase==="CLOSED"&&t.terminal===true&&validRivalry(t.rivalryId))return t.rivalryId;}catch(_error){}
472:     return "";
473:   }
474:   async function showdownClosedNow(){
475:     if(closedHere())return true;
476:     let setupReady=false;try{setupReady=root.CareerModeProductionSharedShowdownSetup?.getState?.()?.ready===true;}catch(_error){}
477:     const unread=Boolean(root.CareerModeProductionSharedMultiSeasonProgression?.lastError?.());
478:     if(setupReady&&!unread)return false;
479:     try{
480:       const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);
481:       close.install?.();const state=close.getState?.()?.phase==="CLOSED"?close.getState():await close.refresh();
482:       return Boolean(state&&state.phase==="CLOSED"&&state.terminal===true);
483:     }catch(_error){return false;}
484:   }
485:   // The Showdown Champion screen of a closed Showdown: Season Results' host draws Final Winner from Terminal Close's verified
486:   // witness (js/seasonFinalV10.js) and fetches the finished history itself. When it cannot be shown, Home (the pair lets the
487:   // closed Showdown go there). Never a Season 1 screen.
488:   let championPromise=null;
489:   function openClosedShowdown(){
490:     if(championPromise)return championPromise;
491:     championPromise=(async()=>{
492:       closePanel();try{root.CareerModeProductionSharedCareerStart?.closePanel?.();}catch(_error){}
493:       let shown=false;
494:       try{if(closedHere()&&typeof root.navigateTo==="function"){await loadScript("ssjr-production-season-results","js/productionSharedSeasonResults.js",()=>root.CareerModeProductionSharedSeasonResults);shown=await root.navigateTo("seasonEntry",{addToHistory:false,allowCanonicalFallback:false})===true;if(shown)noteChampionShown(closedHere());}}catch(_error){shown=false;}
495:       if(!shown&&typeof root.navigateTo==="function")await root.navigateTo("mainMenu",{addToHistory:false});
496:       return shown;
497:     })().finally(()=>{championPromise=null;});
498:     return championPromise;
499:   }
```
### lines 681-708
```javascript
681:   function followClose(){
682:     watchEntryPair();const closed=closedHere();if(!closed)return;
683:     const careerStart=root.document?.getElementById("productionSharedCareerStartOverlay");
684:     if(NOT_CHAMPION_SCREENS.has(root.getActiveScreenName?.())||(careerStart&&!careerStart.classList.contains("hidden")))void openClosedShowdown();
685:     else if(closed===enteringRivalryId)championAfterEntryClosed(closed,root.CareerModePersistentNikDanielPair?.getState?.()||null);
686:   }
687:   // Phoenix r100 (B2, twotabs end-showdown, Gate seed 2540913475): CONTINUE tapped on Home just as the other phone's END
688:   // SHOWDOWN landed. Terminal Close had seen the Showdown DELETED (ended early) while Home showed, so it left nothing; the
689:   // resume found no season to continue, showdownClosedNow counts only a finished (CLOSED) Showdown, and Career Start opened for
690:   // the ended Showdown with nothing to take it away. Before (and right after) Career Start, an ended-early Showdown goes Home:
691:   // only when Terminal Close holds this Setup's rivalry DELETED from its own read. That read is made here only when Career Start
692:   // would be wrong or doubtful: this save already played a season, or the pair says this rivalry closed (the pair is never the
693:   // answer, only the reason to ask). A fresh Showdown's first Career Start reads nothing more. A finished (CLOSED) Showdown
694:   // keeps its Champion path above; History, Legacy and the totals are untouched (routing only).
695:   function endedHere(rivalryId){try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();return Boolean(validRivalry(rivalryId)&&t&&t.phase==="DELETED"&&t.rivalryId===rivalryId);}catch(_error){return false;}}
696:   async function leaveIfEnded(confirmed,mayRead){
697:     const rivalryId=String(confirmed?.rivalryId||"");if(!validRivalry(rivalryId))return false;
698:     let ended=endedHere(rivalryId);
699:     if(!ended&&mayRead){
700:       let doubt=localSeasonPlayed();try{doubt=doubt||pairSaysClosed(root.CareerModePersistentNikDanielPair?.getState?.(),rivalryId);}catch(_error){}
701:       if(doubt){try{const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);close.install?.();await close.refresh();}catch(_error){}ended=endedHere(rivalryId);}
702:     }
703:     if(!ended)return false;
704:     closePanel();try{root.CareerModeProductionSharedCareerStart?.closePanel?.();}catch(_error){}
705:     try{if(root.CareerModeProductionSharedTerminalClose?.leaveEnded?.(rivalryId))return true;}catch(_error){}
706:     if(typeof root.navigateTo==="function")await root.navigateTo("mainMenu",{addToHistory:false});
707:     return true;
708:   }
```

## FILE: js/productionSharedMultiSeasonProgression.js (288 lines in total)
### lines 109-111
```javascript
109:   // r89 Sacked: the final season is the sacked one when a manager was sacked (state.sackedSeason), else the planned length.
110:   function pmspFinalSeason(state){return Number.isInteger(state?.sackedSeason)?state.sackedSeason:Number(state?.totalSeasons);}
111:   function pmspSackedNames(){const last=view?.projection?.seasonHistory?.[view.projection.seasonHistory.length-1];return ["playerOne","playerTwo"].filter(role=>last?.[role]?.sacked===true).map(role=>pmspManagerName(role).toUpperCase());}
```
### lines 162-162
```javascript
162:   function pmspTerminalWitnessed(){const season=pmspEnsureCursor(),state=view?.state;return Boolean(season&&state?.terminal===true&&state.acceptedSeasons===pmspFinalSeason(state)&&season===pmspFinalSeason(state)&&pmspHistoryWitnessed());}
```
### lines 176-176
```javascript
176:   function pmspMarkChampionDue(rivalryId){try{if(rivalryId&&typeof root.writeStorageValue==="function"&&root.readStorageValue?.(PMSP_CHAMPION_KEY)!==rivalryId)root.writeStorageValue(PMSP_CHAMPION_KEY,rivalryId);}catch(_error){}}
```

## FILE: js/turningPoints.js (199 lines in total)
### lines 1-199
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeTurningPoints=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7:   // r100 Phoenix (B5, Turning Points): the three moments that decided a finished Showdown, shown on Final Winner.
8:   // A pure function over the verified shared history the Final Winner already holds (js/seasonFinalV10.js finalFrame):
9:   // no read, no write, no clock, no randomness. Both phones hold the same history, so both print the same lines.
10:   // Every line carries its facts, and tests/contracts/r100-turning-points-contracts.cjs recomputes each fact from the
11:   // record on its own (commentary rule: every line matches what happened). Equal points is a draw: a level Showdown is
12:   // told as level, and no line names a winner of it (no tiebreak anywhere). If anything does not add up, the answer is
13:   // null and Final Winner is drawn exactly as before.
14:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
15:   const NAMES=Object.freeze({playerOne:"Daniel",playerTwo:"Nik"});
16:   const OTHER=Object.freeze({playerOne:"playerTwo",playerTwo:"playerOne"});
17:   // The season items a manager can score, largest first where values tie (canonical breakdown keys, js/sharedCanonicalScoring.js).
18:   const ITEMS=Object.freeze([
19:     ["championsLeague","Champions League"],["europaLeague","Europa League"],["primePack","Prime Pack"],["leagueTitle","league title"],
20:     ["domesticCup","domestic cup"],["performanceBonus","performance bonus"],["individualAwardsBonus","awards bonus"]
21:   ]);
22:   const MAX_LINES=3;
23:   const int=x=>Number.isInteger(x);
24:   const plural=(n,word)=>`${n} ${word}${n===1?"":"s"}`;
25:   const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
26: 
27:   // The finished record, read only. Returns null for anything that is not a complete, consistent history.
28:   function readRecord(projection){
29:     const list=projection?.seasonHistory;
30:     if(!Array.isArray(list)||!list.length||!int(projection.totalSeasons)||list.length>projection.totalSeasons)return null;
31:     const seasons=[];
32:     for(let i=0;i<list.length;i+=1){
33:       const s=list[i];if(!s||s.roundNumber!==i+1)return null;
34:       const row={season:i+1,points:{},items:{},sacked:{}};
35:       for(const role of ROLES){
36:         const sc=s[role]?.scoring;if(!sc||!int(sc.total)||sc.total<0||sc.total>15)return null;
37:         let sum=0;const items={};
38:         for(const [key] of ITEMS){const v=sc[key]===undefined?0:sc[key];if(!int(v)||v<0)return null;items[key]=v;sum+=v;}
39:         if(sum!==sc.total)return null;
40:         row.points[role]=sc.total;row.items[role]=items;row.sacked[role]=s[role].sacked===true;
41:       }
42:       const a=row.points.playerOne,b=row.points.playerTwo,expected=a>b?"playerOne":b>a?"playerTwo":"draw";
43:       if(s.winner!==expected)return null;
44:       row.winner=expected;seasons.push(row);
45:     }
46:     // A sacked season is always the last one (js/sharedHistoryConvergence.js sackedBeforeLast).
47:     if(seasons.slice(0,-1).some(r=>r.sacked.playerOne||r.sacked.playerTwo))return null;
48:     const totals={playerOne:0,playerTwo:0};
49:     for(const r of seasons){totals.playerOne+=r.points.playerOne;totals.playerTwo+=r.points.playerTwo;}
50:     const last=seasons[seasons.length-1],sackedEnd=last.sacked.playerOne||last.sacked.playerTwo;
51:     // Finished means every planned season was played, or a sacking ended it.
52:     if(!sackedEnd&&seasons.length!==projection.totalSeasons)return null;
53:     return {seasons,totals,totalSeasons:projection.totalSeasons,played:seasons.length,sackedEnd,
54:       winner:totals.playerOne>totals.playerTwo?"playerOne":totals.playerTwo>totals.playerOne?"playerTwo":"draw",
55:       margin:Math.abs(totals.playerOne-totals.playerTwo)};
56:   }
57: 
58:   // Running lead after each season, seen from one manager (positive = that manager ahead).
59:   function runningLead(rec,role){let lead=0;return rec.seasons.map(r=>(lead+=r.points[role]-r.points[OTHER[role]]));}
60:   function leaderAfter(lead){return lead>0?1:lead<0?-1:0;}
61: 
62:   // ---- candidate lines, each with the facts it was printed from ----
63:   function sackedLine(rec){
64:     if(!rec.sackedEnd)return null;
65:     const last=rec.seasons[rec.played-1],who=ROLES.filter(r=>last.sacked[r]);
66:     const names=who.length===2?"Daniel and Nik were both":`${NAMES[who[0]]} was`;
67:     const tail=rec.winner==="draw"?`with the points level at ${rec.totals.playerOne} each`:`with ${NAMES[rec.winner]} ${plural(rec.margin,"point")} ahead`;
68:     return {kind:"sacked-end",season:last.season,facts:{sacked:who,winner:rec.winner,margin:rec.margin,level:rec.winner==="draw"?rec.totals.playerOne:null},
69:       text:`${names} sacked, so the Showdown ended there, ${tail}.`};
70:   }
71:   function goldenLine(rec){
72:     if(rec.totalSeasons!==10||rec.played!==10)return null;
73:     const who=ROLES.filter(r=>rec.seasons.every(s=>s.points[r]===15));if(!who.length)return null;
74:     const names=who.length===2?"Daniel and Nik both":NAMES[who[0]];
75:     return {kind:"golden",season:null,facts:{managers:who},text:`${names} scored 15 in all 10 seasons: a Golden Showdown.`};
76:   }
77:   const rank=(x,margin)=>[x.value===margin?1:0,x.value,x.season];
78:   // true when rank a sorts before rank b (b is the better pick)
79:   function before(a,b){for(let i=0;i<a.length;i+=1){if(a[i]!==b[i])return a[i]<b[i];}return false;}
80:   // One item the winner scored in one season that the other manager did not, worth at least the whole final margin.
81:   function marginItemLine(rec){
82:     if(rec.winner==="draw")return null;
83:     const w=rec.winner,l=OTHER[w];let best=null;
84:     for(const r of rec.seasons){
85:       for(const [key,label] of ITEMS){
86:         const v=r.items[w][key];if(!(v>0)||r.items[l][key]>0||v<rec.margin)continue;
87:         const c={season:r.season,key,label,value:v};
88:         // the exact margin first, then the bigger item, then the later season
89:         if(!best||before(rank(best,rec.margin),rank(c,rec.margin)))best=c;
90:       }
91:     }
92:     if(!best)return null;
93:     const whole=best.value===rec.margin;
94:     return {kind:"margin-item",season:best.season,facts:{manager:w,item:best.key,value:best.value,margin:rec.margin,whole},
95:       text:whole?`${NAMES[w]}'s ${best.label} +${best.value} was the whole margin.`:`${NAMES[w]}'s ${best.label} +${best.value} was more than the ${rec.margin}-point margin.`};
96:   }
97:   // When no single item covers the margin: the two biggest items the winner scored in one season that the other did not,
98:   // together worth at least the whole margin.
99:   function marginPairLine(rec){
100:     if(rec.winner==="draw"||marginItemLine(rec))return null;
101:     const w=rec.winner,l=OTHER[w];let best=null;
102:     for(const r of rec.seasons){
103:       const own=ITEMS.filter(([key])=>r.items[w][key]>0&&!(r.items[l][key]>0)).map(([key,label])=>({key,label,value:r.items[w][key]}))
104:         .sort((a,b)=>b.value-a.value).slice(0,2);
105:       if(own.length!==2||own[0].value+own[1].value<rec.margin)continue;
106:       const c={season:r.season,items:own,value:own[0].value+own[1].value};
107:       if(!best||before(rank(best,rec.margin),rank(c,rec.margin)))best=c;
108:     }
109:     if(!best)return null;
110:     const whole=best.value===rec.margin,[a,b]=best.items;
111:     return {kind:"margin-pair",season:best.season,facts:{manager:w,items:[a.key,b.key],values:[a.value,b.value],margin:rec.margin,whole},
112:       text:`${NAMES[w]}'s ${a.label} +${a.value} and ${b.label} +${b.value} were ${whole?"the whole margin":`more than the ${rec.margin}-point margin`}.`};
113:   }
114:   // Prime Pack points across the Showdown, when the winner's extra Prime Pack points cover the whole margin.
115:   function primePackLine(rec){
116:     if(rec.winner==="draw")return null;
117:     const w=rec.winner,l=OTHER[w],pw=rec.seasons.reduce((n,r)=>n+r.items[w].primePack,0),pl=rec.seasons.reduce((n,r)=>n+r.items[l].primePack,0);
118:     if(pw-pl<rec.margin||pw<=pl)return null;
119:     return {kind:"prime-pack",season:null,facts:{manager:w,own:pw,other:pl,margin:rec.margin},
120:       text:`Prime Pack points made the difference: ${NAMES[w]} ${pw}, ${NAMES[l]} ${pl}.`};
121:   }
122:   // The season the winner went ahead for good (multi-season Showdowns only).
123:   function leadLine(rec){
124:     if(rec.winner==="draw"||rec.played<2)return null;
125:     const w=rec.winner,lead=runningLead(rec,w);let from=rec.played;
126:     while(from>1&&lead[from-2]>0)from-=1;
127:     const before=from>1?lead[from-2]:0,worst=Math.min(0,...lead);
128:     if(from===1)return {kind:"led-throughout",season:1,facts:{manager:w,from:1},text:`${NAMES[w]} led from Season 1 to the end.`};
129:     if(before<0)return {kind:"comeback",season:from,facts:{manager:w,from,behind:-before,worst:-worst},
130:       text:`${NAMES[w]} came from ${plural(-before,"point")} down and led from there to the end.`};
131:     return {kind:"went-ahead",season:from,facts:{manager:w,from},text:`Level going in, ${NAMES[w]} went ahead and stayed there.`};
132:   }
133:   // The biggest season gap (only when one season stands alone as the biggest).
134:   function swingLine(rec){
135:     const gaps=rec.seasons.map(r=>Math.abs(r.points.playerOne-r.points.playerTwo)),top=Math.max(...gaps);
136:     if(top<=0||gaps.filter(g=>g===top).length!==1)return null;
137:     const r=rec.seasons[gaps.indexOf(top)],w=r.winner,score=`${r.points[w]}-${r.points[OTHER[w]]}`;
138:     if(rec.played===1)return {kind:"season-score",season:r.season,facts:{manager:w,own:r.points[w],other:r.points[OTHER[w]]},text:`${NAMES[w]} took it ${score}.`};
139:     return {kind:"biggest-swing",season:r.season,facts:{manager:w,own:r.points[w],other:r.points[OTHER[w]],gap:top},
140:       text:`${NAMES[w]}'s ${score} was the biggest gap of any season.`};
141:   }
142:   // A level Showdown: the season that made it level at the end.
143:   function levellerLine(rec){
144:     if(rec.winner!=="draw"||rec.played<2)return null;
145:     const lead=runningLead(rec,"playerOne"),before=lead[rec.played-2];if(before===0)return null;
146:     const behind=before<0?"playerOne":"playerTwo",r=rec.seasons[rec.played-1];
147:     return {kind:"leveller",season:r.season,facts:{manager:behind,behind:Math.abs(before),own:r.points[behind],other:r.points[OTHER[behind]]},
148:       text:`${NAMES[behind]}'s ${r.points[behind]}-${r.points[OTHER[behind]]} closed the ${Math.abs(before)}-point gap to level it.`};
149:   }
150:   function levelLine(rec){
151:     if(rec.winner!=="draw")return null;
152:     return {kind:"level",season:null,facts:{points:rec.totals.playerOne,played:rec.played},
153:       text:`Level at ${plural(rec.totals.playerOne,"point")} each after ${plural(rec.played,"season")}: a draw.`};
154:   }
155:   // How often the lead changed hands (from one manager straight or through level to the other).
156:   function leadChangesLine(rec){
157:     if(rec.played<3)return null;
158:     let last=0,changes=0;for(const lead of runningLead(rec,"playerOne")){const now=leaderAfter(lead);if(now!==0){if(last!==0&&now!==last)changes+=1;last=now;}}
159:     if(changes<2)return null;
160:     return {kind:"lead-changes",season:null,facts:{changes},text:`The lead changed hands ${changes} times.`};
161:   }
162:   // The winner won fewer seasons than the loser but more points (never for a draw: no "seasons won" on a drawn result).
163:   function seasonsLine(rec){
164:     if(rec.winner==="draw"||rec.played<2)return null;
165:     const w=rec.winner,l=OTHER[w],ww=rec.seasons.filter(r=>r.winner===w).length,lw=rec.seasons.filter(r=>r.winner===l).length;
166:     if(lw>ww)return {kind:"fewer-seasons",season:null,facts:{manager:w,own:ww,other:lw},text:`${NAMES[l]} won more seasons, ${lw} to ${ww}, but ${NAMES[w]} scored more points.`};
167:     if(ww>=2)return {kind:"season-wins",season:null,facts:{manager:w,own:ww,played:rec.played},text:`${NAMES[w]} won ${ww} of the ${rec.played} seasons.`};
168:     return null;
169:   }
170:   function trophiesLine(rec){
171:     const count=role=>rec.seasons.reduce((n,r)=>n+(r.items[role].championsLeague>0?1:0)+(r.items[role].europaLeague>0?1:0)+(r.items[role].leagueTitle>0?1:0)+(r.items[role].domesticCup>0?1:0),0);
172:     const a=count("playerOne"),b=count("playerTwo");if(a===0&&b===0)return null;
173:     return {kind:"trophies",season:null,facts:{playerOne:a,playerTwo:b},text:`Trophies: Daniel ${a}, Nik ${b}.`};
174:   }
175: 
176:   const ORDER_DECIDED=[sackedLine,goldenLine,marginItemLine,marginPairLine,primePackLine,leadLine,swingLine,seasonsLine,leadChangesLine,trophiesLine];
177:   const ORDER_LEVEL=[levelLine,sackedLine,goldenLine,levellerLine,swingLine,leadChangesLine,trophiesLine];
178: 
179:   // projection: the verified shared history (HISTORY_CONVERGED projection). final (optional): {totals:{daniel,nik}} as the
180:   // Final Winner frame holds them; when given, the record must add up to exactly those totals or nothing is printed.
181:   function turningPoints(projection,final=null){
182:     const rec=readRecord(projection);if(!rec)return null;
183:     if(final&&(final.totals?.daniel!==rec.totals.playerOne||final.totals?.nik!==rec.totals.playerTwo))return null;
184:     const picked=[],seen=new Set(),spare=[];
185:     for(const make of rec.winner==="draw"?ORDER_LEVEL:ORDER_DECIDED){
186:       const line=make(rec);if(!line)continue;
187:       // A season gap line about a season another line already told waits as a spare (three different moments first).
188:       if((line.kind==="biggest-swing"||line.kind==="season-score")&&seen.has(line.season)){spare.push(line);continue;}
189:       if(picked.length<MAX_LINES){picked.push(line);if(line.season!==null)seen.add(line.season);}
190:     }
191:     for(const line of spare){if(picked.length>=MAX_LINES)break;picked.push(line);}
192:     if(!picked.length)return null;
193:     return freeze({winner:rec.winner==="draw"?"draw":NAMES[rec.winner].toLowerCase(),margin:rec.margin,played:rec.played,
194:       lines:picked.map(l=>({kind:l.kind,season:l.season,kicker:l.season===null?"THE SHOWDOWN":`SEASON ${l.season}`,text:l.text,facts:l.facts}))});
195:   }
196: 
197:   return Object.freeze({contractVersion:1,feature:"r100-turning-points",maxLines:MAX_LINES,turningPoints,readRecord,
198:     providerReadRequired:false,providerWriteRequired:false});
199: });
```

## FILE: js/seasonFinalV10.js (3465 lines in total)
### lines 13-57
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
48:   // r100 Phoenix (B5): the three moments that decided the Showdown (js/turningPoints.js, a pure function over the verified
49:   // history this frame was checked against). It sits beside the screen, never between two steps: if the module is missing or
50:   // throws, or its record does not add up to the frame's totals, the Final Winner is drawn exactly as before.
51:   function sfTurningPoints(p,frame){
52:     try{
53:       const api=root.CareerModeTurningPoints||(typeof module!=="undefined"&&module.exports&&typeof require==="function"?require("./turningPoints.js"):null);
54:       const tp=typeof api?.turningPoints==="function"?api.turningPoints(p,{totals:frame.totals}):null;
55:       return tp&&Array.isArray(tp.lines)&&tp.lines.length?tp:null;
56:     }catch(_){return null;}
57:   }
```
### lines 350-351
```javascript
350:   // r100 Turning Points: loaded with the Final Winner's other files, behind the loading screen; a failed load only leaves them out.
351:   function sfEnsureTurning(){if(root.CareerModeTurningPoints||typeof root.loadRuntimeScript!=="function")return Promise.resolve(Boolean(root.CareerModeTurningPoints));return Promise.resolve().then(()=>root.loadRuntimeScript("turning-points","js/turningPoints.js",()=>Boolean(root.CareerModeTurningPoints))).then(()=>true,()=>false);}
```
### lines 677-765
```javascript
677:   function restoreFinal(host){
678:     host.querySelector(".v10GoldenStage")?.remove();host.classList.remove("v10GoldenMode");
679:     const final=host.querySelector(".v10FinalStage"),review=root.document.getElementById("seasonReviewPanel"),season=host.querySelector(".v10SeasonStage");
680:     if(final){root.document.getElementById(REMATCH_ID)?.remove();for(const id of ["sharedTerminalClosePanel","sharedFinalReconciliationPanel"]){const n=root.document.getElementById(id);if(n&&review)review.appendChild(n);}const actions=root.document.getElementById("completeSeason")?.closest(".seasonEntryActions");if(actions&&season)season.querySelector(".season-layout").appendChild(actions);final.v10StageHandle?.destroy();final.remove();}
681:     if(season)season.hidden=false;
682:     host.classList.remove("v10FinalMode");
683:   }
684:   // JOB-1807: return to the existing published-results review without changing provider or Save state.
685:   function reviewFinalSeason(){
686:     const host=root.document?.getElementById("seasonEntry");
687:     if(!host?.querySelector(".v10FinalStage"))return false;
688:     finalSeasonReview=true;restoreFinal(host);return true;
689:   }
690:   // r87 Rematch: one more button in the Final Winner's own exit row (same kit, same row, nothing moves or hides). Daniel's
691:   // runs the normal START (js/onlinePlayerIdentity.js openRematch: the same reads and writes as Home START) and opens the seasons
692:   // screen with the closed length picked; its START leads to the usual league wheel with WAITING, then clubs. Nik's goes Home.
693:   const REMATCH_ID="finalWinnerRematch";let rematchBusy=false;
694:   function sfRematchLabel(button,rematch){
695:     const length=`${rematch.seasons} SEASON${rematch.seasons===1?"":"S"}`,sub=rematch.starter?(rematchBusy?"STARTING…":length):"DANIEL STARTS IT";
696:     if(button.dataset.rematchLabel!==sub){
697:       const doc=root.document,main=doc.createElement("span"),small=doc.createElement("small");
698:       main.className="finalWinnerRematchMain";main.textContent="REMATCH";small.className="finalWinnerRematchSub";small.textContent=sub;
699:       button.replaceChildren(main,small);button.dataset.rematchLabel=sub;
700:     }
701:     button.setAttribute("aria-label",rematch.starter?`Rematch: a new Showdown with Nik, ${rematch.seasons} season${rematch.seasons===1?"":"s"} picked`:"Rematch: Daniel starts it. Go to Showdown Home to join his code");
702:     button.disabled=rematch.starter&&rematchBusy;if(rematchBusy&&rematch.starter)button.setAttribute("aria-busy","true");else button.removeAttribute("aria-busy");
703:   }
704:   function sfRematchButton(actions,rematch){
705:     root.document.getElementById(REMATCH_ID)?.remove();
706:     if(!actions||!rematch)return null;
707:     const button=root.document.createElement("button");button.type="button";button.id=REMATCH_ID;button.className="menuButton finalWinnerRematch";
708:     button.dataset.rematchSeasons=String(rematch.seasons);button.dataset.rematchStarter=rematch.starter?"true":"false";
709:     sfRematchLabel(button,rematch);
710:     button.addEventListener("click",event=>{
711:       event.preventDefault();
712:       if(!rematch.starter){if(typeof root.navigateTo==="function")void Promise.resolve(root.navigateTo("mainMenu")).catch(fail);return;}
713:       const identity=root.CareerModeOnlinePlayerIdentity;
714:       if(rematchBusy||typeof identity?.openRematch!=="function")return;
715:       rematchBusy=true;sfRematchLabel(button,rematch);
716:       Promise.resolve().then(()=>identity.openRematch(rematch.seasons)).catch(fail).finally(()=>{rematchBusy=false;if(button.isConnected)sfRematchLabel(button,rematch);});
717:     });
718:     const back=actions.querySelector(":scope > .backButton");actions.insertBefore(button,back||null);
719:     return button;
720:   }
721:   function renderFinal(host,frame,rematch=null){
722:     if(!frame.winner){restoreFinal(host);return;}
723:     if(frame.golden&&!goldenPassed.has(frame.golden.key)){renderGolden(host,frame,rematch);return;}
724:     let final=host.querySelector(".v10FinalStage");
725:     // A changed frame rebuilds supplementary art only. Live protocol panels move intact. r93: a Golden Showdown screen in
726:     // front of it (SEE FINAL WINNER) goes the same way.
727:     if(final||host.querySelector(".v10GoldenStage"))restoreFinal(host);
728:     final=stageElement("final-winner");final.classList.add("v10FinalStage");host.appendChild(final);
729:     for(const [id,slot] of [["sharedTerminalClosePanel","v10TerminalSlot"],["sharedFinalReconciliationPanel","v10ReconciliationSlot"]]){const live=root.document.getElementById(id);if(live)final.querySelector("#"+slot).appendChild(live);}
730:     const actions=root.document.getElementById("completeSeason")?.closest(".seasonEntryActions");if(actions)final.querySelector("#v10ExitSlot").appendChild(actions);
731:     sfRematchButton(actions,rematch);
732:     const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;host.classList.add("v10FinalMode");
733:     root.FINAL_WINNER_ROOT=final;root.FINAL_WINNER_FIXTURES={strings:strings["final-winner"],frames:{LIVE:frame}};root.ShowdownFinalWinnerBoot();
734:     sfSackedMarks(final,frame);
735:     sfTurningMount(final,frame);
736:   }
737:   // r100 Turning Points on the Final Winner's own results panel: a third column on desktop, a third tab (TURNING POINTS) next to
738:   // SUMMARY and HONOURS on phones, a full-width row on the upright tablet. Words only from the frame's lines; nothing is added
739:   // when there are none, and a failure takes back what it added.
740:   function sfTurningMount(final,frame){
741:     const tp=frame?.turningPoints,panel=final?.querySelector?.(".finalWinnerResultsPanel");
742:     if(!tp||!Array.isArray(tp.lines)||!tp.lines.length||!panel)return;
743:     const doc=root.document,added=[];
744:     try{
745:       const honoursTab=panel.querySelector("#finalWinnerTabHonours"),tabs=panel.querySelector(".finalWinnerPhoneTabs");
746:       if(honoursTab&&tabs){
747:         const input=doc.createElement("input");input.type="radio";input.name=honoursTab.name;input.id="finalWinnerTabTurning";input.className="finalWinnerTabInput";
748:         honoursTab.after(input);added.push(input);
749:         const label=doc.createElement("label");label.htmlFor="finalWinnerTabTurning";label.setAttribute("role","tab");label.setAttribute("aria-controls","finalWinnerTurningPoints");label.textContent="TURNING POINTS";
750:         tabs.appendChild(label);added.push(label);
751:       }
752:       const section=doc.createElement("section");section.id="finalWinnerTurningPoints";section.className="finalWinnerTurning";section.setAttribute("aria-label","Turning points");
753:       const head=doc.createElement("h3");head.className="finalWinnerTurningHead";head.textContent="TURNING POINTS";
754:       const list=doc.createElement("ol");list.className="finalWinnerTurningList";
755:       for(const line of tp.lines.slice(0,3)){
756:         const item=doc.createElement("li");item.className="finalWinnerTurningLine";item.dataset.kind=String(line.kind||"");
757:         const kicker=doc.createElement("b");kicker.className="finalWinnerTurningKicker";kicker.textContent=String(line.kicker||"");
758:         const text=doc.createElement("span");text.className="finalWinnerTurningText";text.textContent=String(line.text||"");
759:         item.append(kicker,text);list.appendChild(item);
760:       }
761:       section.append(head,list);(panel.querySelector(".finalWinnerHonours")||panel.lastElementChild)?.after(section);added.push(section);
762:       panel.classList.add("v10HasTurning");
763:       sfTurningWatchFit(panel,section);
764:     }catch(error){for(const node of added)node.remove();panel.classList.remove("v10HasTurning","v10TurningNoRoom");fail(error);}
765:   }
```
### lines 971-988
```javascript
971:   function renderGolden(host,frame,rematch){
972:     sfGoldenRule(root.document);
973:     const g=frame.golden,markup=goldenMarkup(frame),kept=host.querySelector(".v10GoldenStage"),was=kept?goldenDrawn.get(kept):null;
974:     if(kept&&was&&host.classList.contains("v10GoldenMode")&&kept.dataset.goldenKey===g.key&&was.markup===markup){
975:       was.frame=frame;was.rematch=rematch;const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;return;
976:     }
977:     restoreFinal(host);
978:     const stage=root.document.createElement("section"),drawn={markup,frame,rematch};goldenDrawn.set(stage,drawn);
979:     stage.className="v10GoldenStage";stage.setAttribute("role","region");stage.setAttribute("aria-labelledby","goldenShowdownTitle");
980:     stage.dataset.goldenKey=g.key;stage.dataset.golden=g.draw?"draw":g.managers[0];
981:     // The entrance plays once per Showdown on a device; after a reload or a re-render the screen is simply there.
982:     const animate=!goldenAnimated.has(g.key)&&!goldenReduced();
983:     goldenAnimated.add(g.key);if(animate)stage.classList.add("goldenEnter");
984:     stage.innerHTML=markup;
985:     stage.querySelector("#goldenSeeFinalWinner").addEventListener("click",event=>{event?.preventDefault?.();goldenPassed.add(g.key);renderFinal(host,drawn.frame,drawn.rematch);});
986:     const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;
987:     host.appendChild(stage);host.classList.add("v10GoldenMode");
988:   }
```
### lines 3332-3389
```javascript
3332:   // r76: BACK TO SHOWDOWN HOME on the Showdown Champion screen is the shared smart back of #seasonEntry, whose legal
3333:   // targets are dashboard then mainMenu. Once a season was entered from the dashboard (after a reload or a CONTINUE CAREER
3334:   // from Home), the history walk found the dashboard first. In final mode the only target is Showdown Home. The other
3335:   // #seasonEntry modes keep their targets; the startup screens.js stays unchanged (startup byte budget).
3336:   function installChampionBack(app=root){
3337:     const legal=app.getLegalBackTargets;
3338:     if(typeof legal!=="function"||legal.v10Champion)return false;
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
3373:   // A failed detail read is retryable. Coalesce reconnect/visible events, respect backoff even
3374:   // when recovery arrives during the read, and keep successful immutable history for this page.
3375:   const sfDetailsVisible=()=>root.document?.visibilityState!=="hidden"&&root.navigator?.onLine!==false&&root.getActiveScreenName?.()==="seasonEntry";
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

## FILE: js/sharedFinalReconciliation.js (70 lines in total)
### lines 1-70
```javascript
1: (function(root,factory){
2:   const api=factory(typeof require==="function"?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedFinalReconciliation=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(historyModule){
6:   "use strict";
7:   const RUNTIME_REVISION="1.9.1-r17";
8:   const FINAL_PHASE="FINAL_SEASON_RECONCILED";
9:   const RIVALRY=/^pair_[0-9a-f]{64}$/;
10:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
11:   const SAFE_LOCAL_PHASES=new Set(["REMOTE_OBSERVED","PREVIEW_READY","APPLIED"]);
12:   const FINAL_KEYS=Object.freeze(["schemaVersion","runtimeRevision","phase","rivalryId","leagueId","totalSeasons","acceptedSeasons","completedSeason","acceptedRevisionKey","fixedClubs","managerTotals","winner","terminal","finalSeasonReconciled","nextSeason","extraSeasonAllowed","terminalCloseRequired","canonicalStorageMutation","providerWriteRequired","listPermissionRequired","billingRequired"]);
13:   function frFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
14:   function frPlain(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value);}
15:   function frClone(value){return JSON.parse(JSON.stringify(value));}
16:   function frFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(frFreeze);Object.freeze(value);}return value;}
17:   function frRivalry(value){const id=String(value||"").trim().toLowerCase();if(!RIVALRY.test(id))frFail("FINAL_RECONCILIATION_RIVALRY_INVALID");return id;}
18:   function frBase(phase,extra={}){return frFreeze({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,...extra});}
19:   function frBlocked(reason){return frBase("BLOCKED",{reason:String(reason||"authority-incomplete"),terminal:false,finalSeasonReconciled:false,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:false});}
20:   function frManagerTotal(record,role){if(!frPlain(record)||record.role!==role||!Number.isInteger(record.seasons)||record.seasons<1||!Number.isInteger(record.totalPoints)||record.totalPoints<0)frFail("FINAL_RECONCILIATION_MANAGER_RECORD_INVALID");return record.totalPoints;}
21:   // r89 Sacked: a Showdown with a sacking ends after that season. The final projection then has completedSeason ==
22:   // acceptedSeasons == the sacked season (at most totalSeasons) and the optional keys endedBy:'sacked' and sacked:{playerOne,
23:   // playerTwo}; a projection without them is the unchanged full-length shape.
24:   function frEnd(projection){return historyModule.showdownEnd.ofProjection(projection);}
25:   function frSackedKeys(value){const sacked=frPlain(value)&&(Object.hasOwn(value,"endedBy")||Object.hasOwn(value,"sacked"));return sacked?[...FINAL_KEYS,"endedBy","sacked"]:FINAL_KEYS;}
26:   function frVerifyHistory(history,rivalryId,totalSeasons,finalSeason=totalSeasons){
27:     if(!history||history.authoritative!==true||history.phase!=="HISTORY_CONVERGED"||String(history.rivalryId||"")!==rivalryId||!history.projection)frFail("FINAL_RECONCILIATION_HISTORY_INVALID");
28:     let projection;
29:     try{projection=historyModule.verifyProjection(history.projection);}catch(_error){frFail("FINAL_RECONCILIATION_HISTORY_INVALID");}
30:     if(projection.rivalryId!==rivalryId||projection.acceptedSeasons!==finalSeason||projection.totalSeasons!==totalSeasons||projection.seasonHistory.length!==finalSeason||frEnd(projection).finalSeason!==finalSeason)frFail("FINAL_RECONCILIATION_HISTORY_INCOMPLETE");
31:     return projection;
32:   }
33:   function frVerifyLocal(localReconciliation,projection){
34:     if(!localReconciliation||!SAFE_LOCAL_PHASES.has(localReconciliation.phase))return false;
35:     if(localReconciliation.canonicalStorageMutation!==false||localReconciliation.providerWriteRequired!==false||localReconciliation.automaticLocalApply!==false||localReconciliation.candidateCOnly!==true)frFail("FINAL_RECONCILIATION_LOCAL_SAFETY_INVALID");
36:     const binding=localReconciliation.binding;
37:     if(!frPlain(binding)||!ROLES.includes(binding.managerRole))frFail("FINAL_RECONCILIATION_LOCAL_BINDING_INVALID");
38:     const slot=Array.isArray(projection.managerSlots)?projection.managerSlots.find(item=>item&&item.slotId===binding.managerRole):null;
39:     const record=projection.managerRecords?.[binding.managerRole];
40:     if(!slot||!record||slot.profileId!==binding.profileId||slot.saveId!==binding.saveId||record.role!==binding.managerRole||record.profileId!==binding.profileId||record.saveId!==binding.saveId)frFail("FINAL_RECONCILIATION_LOCAL_BINDING_MISMATCH");
41:     return true;
42:   }
43:   function frReconcile({sharedActive=false,multiSeason=null,history=null,localReconciliation=null}={}){
44:     if(!sharedActive)return frBase("INACTIVE",{reason:"local-journey",terminal:false,finalSeasonReconciled:false,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:false});
45:     if(!multiSeason||multiSeason.ok!==true||multiSeason.authoritative!==true||multiSeason.phase!=="SHOWDOWN_COMPLETE"||!frPlain(multiSeason.state))return frBlocked("multi-season-not-terminal");
46:     const rivalryId=frRivalry(multiSeason.rivalryId),state=multiSeason.state,totalSeasons=Number(state.totalSeasons);
47:     const finalSeason=Number.isInteger(state.sackedSeason)?state.sackedSeason:totalSeasons;
48:     if(state.rivalryId!==rivalryId||state.phase!=="SHOWDOWN_COMPLETE"||state.terminal!==true||![1,3,5,10].includes(totalSeasons)||finalSeason<1||finalSeason>totalSeasons||state.acceptedSeasons!==finalSeason||state.completedSeason!==finalSeason||state.activeSeason!==null||typeof state.acceptedRevisionKey!=="string"||!state.acceptedRevisionKey)frFail("FINAL_RECONCILIATION_MULTI_SEASON_INVALID");
49:     if(!localReconciliation||!SAFE_LOCAL_PHASES.has(localReconciliation.phase))return frBlocked("local-reconciliation-not-ready");
50:     const projection=frVerifyHistory(history,rivalryId,totalSeasons,finalSeason),end=frEnd(projection);
51:     frVerifyLocal(localReconciliation,projection);
52:     if(projection.acceptedRevisionKey!==state.acceptedRevisionKey||projection.leagueId!==state.leagueId||projection.managerRecords?.playerOne?.club!==state.fixedClubs?.playerOne||projection.managerRecords?.playerTwo?.club!==state.fixedClubs?.playerTwo)frFail("FINAL_RECONCILIATION_AUTHORITY_MISMATCH");
53:     const playerOne=frManagerTotal(projection.managerRecords.playerOne,"playerOne"),playerTwo=frManagerTotal(projection.managerRecords.playerTwo,"playerTwo");
54:     const winner=playerOne>playerTwo?"playerOne":playerTwo>playerOne?"playerTwo":"draw";
55:     return frFreeze({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase:FINAL_PHASE,rivalryId,leagueId:projection.leagueId,totalSeasons,acceptedSeasons:finalSeason,completedSeason:finalSeason,acceptedRevisionKey:projection.acceptedRevisionKey,fixedClubs:frClone(state.fixedClubs),managerTotals:{playerOne,playerTwo},winner,terminal:true,finalSeasonReconciled:true,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,...(end.endedBy==="sacked"?{endedBy:"sacked",sacked:{playerOne:end.sacked.playerOne,playerTwo:end.sacked.playerTwo}}:{})});
56:   }
57:   function frVerifyFinal(value){
58:     const keys=frSackedKeys(value);
59:     if(!frPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
60:     const sacked=keys!==FINAL_KEYS;
61:     if(sacked&&(value.endedBy!=="sacked"||!frPlain(value.sacked)||Object.keys(value.sacked).length!==2||typeof value.sacked.playerOne!=="boolean"||typeof value.sacked.playerTwo!=="boolean"||!(value.sacked.playerOne||value.sacked.playerTwo)))frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
62:     frRivalry(value.rivalryId);
63:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||value.phase!==FINAL_PHASE||![1,3,5,10].includes(value.totalSeasons)||(sacked?!(Number.isInteger(value.completedSeason)&&value.completedSeason>=1&&value.completedSeason<=value.totalSeasons):value.completedSeason!==value.totalSeasons)||value.acceptedSeasons!==value.completedSeason||typeof value.acceptedRevisionKey!=="string"||!value.acceptedRevisionKey||!frPlain(value.fixedClubs)||typeof value.fixedClubs.playerOne!=="string"||!value.fixedClubs.playerOne||typeof value.fixedClubs.playerTwo!=="string"||!value.fixedClubs.playerTwo||value.fixedClubs.playerOne===value.fixedClubs.playerTwo||!frPlain(value.managerTotals)||!Number.isInteger(value.managerTotals.playerOne)||value.managerTotals.playerOne<0||!Number.isInteger(value.managerTotals.playerTwo)||value.managerTotals.playerTwo<0||!ROLES.includes(value.winner)&&value.winner!=="draw"||value.terminal!==true||value.finalSeasonReconciled!==true||value.nextSeason!==null||value.extraSeasonAllowed!==false||value.terminalCloseRequired!==true||value.canonicalStorageMutation!==false||value.providerWriteRequired!==false||value.listPermissionRequired!==false||value.billingRequired!==false)frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
64:     const expected=value.managerTotals.playerOne>value.managerTotals.playerTwo?"playerOne":value.managerTotals.playerTwo>value.managerTotals.playerOne?"playerTwo":"draw";
65:     if(value.winner!==expected)frFail("FINAL_RECONCILIATION_WINNER_MISMATCH");
66:     return frFreeze(frClone(value));
67:   }
68:   if(!historyModule||typeof historyModule.verifyProjection!=="function")frFail("FINAL_RECONCILIATION_HISTORY_PROTOCOL_UNAVAILABLE");
69:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-final-reconciliation",runtimeRevision:RUNTIME_REVISION,phase:FINAL_PHASE,reconcile:frReconcile,verifyProjection:frVerifyFinal,usesAccumulatedCanonicalPoints:true,createsAdditionalSeason:false,terminalCloseSeparate:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false});
70: });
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

(End of packet FR4. Answer with the report only.)

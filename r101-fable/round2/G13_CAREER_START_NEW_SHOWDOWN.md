# Fable 5.2 bounded hunt G13: New Showdown and Career Start: only Daniel starts, 1/3/5/10, both phones enter season 1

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 811169525b1267979d63d467cf06c942898affc9 (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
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
How a Showdown begins:
- **START (Daniel only):** Daniel taps START on Home and picks 1, 3, 5 or 10 seasons; a leftover ended Showdown is closed first (`closeEndedThenNew`); Nik joins from the JOIN note (`followStartDecision`, `startShared`, `provisionJoinerShell`). The season count is committed once in the shared setup (`ssjpCommitPreparedSeasonLength`).
- **Setup:** League Roulette and Ball Game (hunted in G9), then **Career Start**: each manager taps I STARTED AT (his own acknowledgement in `careerStart`), Daniel's and Nik's in any order; when both are in, Career Start is READY and season 1 opens (Special Player first, then Chamber Men) through `pcstOpenTransferChallenge`.
- **Tap memory (W3):** I STARTED AT is noted before it is sent and resent ONCE after a reload while the record shows it open (`pcstTapResend`); `pcstAcknowledge` re-reads Career Start and stops if it is already READY or acknowledged before any write.
- **Fixes in this area:** #1614 a stale LIVE tile never opens a new Showdown's setup; #1662 CONTINUE CAREER shows CHECKING... while its entry runs; FR3-02 (#1678) CONTINUE CAREER keeps the stay-on-Home guard; FR4-03 (#1674) START after a rival's END closes the DELETED Showdown first.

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (81116952).
- Then one block per finding: ID (G13-01, G13-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Only Daniel starts, once.** Can Nik's phone ever start a Showdown or pick the season count, can two Showdowns start (Daniel double-taps START, START on two of his devices, START racing a reload), or can the count stored differ from the one Daniel picked or between the phones?
2. **Both phones enter.** After Daniel starts, can Nik's phone fail to enter (JOIN note never seen, `provisionJoinerShell` refusing a clean phone, a leftover shell from an ended Showdown), enter the OLD Showdown, or enter before the setup exists? Can Daniel sit on the waiting screen (`openWaiting`) for good after Nik entered?
3. **Career Start once and in step.** Can I STARTED AT land twice, never land, or land for the wrong manager or Showdown (double tap, W3 resend racing a manual tap, two tabs)? Can one phone open season 1 while the other stays on Career Start for good (`pcstRefresh`, `pcstTick`, the waiting read), or can season 1 open before both acknowledged?
4. **First-season entry.** From READY, does each phone open season 1's first step exactly once (`pcstOpenTransferChallenge`, `pcstSpecialPlayerFirst`) and never skip to the dashboard, Transfer War or season 2? What does a phone reloaded on Career Start, after one acknowledgement or after both, land on?
5. **Rules.** Do the career-start Rules refuse a normal acknowledgement (either order, a resend of the same operation), or accept one before the setup is confirmed?

## Known (do not report)
- Only Daniel starts a Showdown and picks the season count (1/3/5/10); Nik joins (by design).
- FR2-06: `pcstAcknowledge` re-reads Career Start and stops if already READY or acknowledged before any write; a stale captured result costs at most one extra read (NOT A BUG).
- FR4-02 (Career Start panel left open in the hidden Club screen) and FR4-03 (START refused DELETED) FIXED #1674; FR3-02 FIXED #1678.
- FR2-01: a failed progression read fails into the retryable entry, never Career Start of a live Showdown (FIXED #1671).
- League Roulette and Ball Game are hunted in G9; pairing and JOIN mechanics in G10.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedJourneyEntry.js (923 lines in total)
### lines 113-164
```javascript
113:   async function provisionJoinerShell(totalRounds){
114:     const rounds=Number(totalRounds);
115:     if(![1,3,5,10].includes(rounds))throw new Error("Daniel's connection code does not contain a valid season length.");
116:     await ensureSaveAuthority();
117:     const runtime=root.CareerModeSaveLibraryRuntime;
118:     if(!runtime?.isReady?.())throw new Error("Career storage is unavailable.");
119: 
120:     const existing=activeSavedShowdown();
121:     const existingIsEmptyShared=Boolean(
122:       existing
123:       && existing.sharedJourney?.mode==="shared"
124:       && existing.sharedJourney?.setupPending===true
125:       && !existing.selectedLeague
126:       && !existing.clubs?.playerOne
127:       && !existing.clubs?.playerTwo
128:       && (!Array.isArray(existing.rounds)||existing.rounds.length===0)
129:     );
130:     if(existingIsEmptyShared&&Number(existing.totalRounds)===rounds){
131:       setPending(true);
132:       applyLocalDrawLock();
133:       return true;
134:     }
135:     // r79: the save of a Showdown that is already closed (the pair names it: finished, or deleted on Daniel's phone) never blocks
136:     // Nik's next JOIN. The new shell is made beside it, exactly as Daniel's next START does; that save is kept, never rewritten.
137:     if(existing&&!activeSaveIsClosedShowdown(runtime)){
138:       throw new Error("You already have a different current Showdown. End it in Settings (END SHOWDOWN), then paste Daniel's code again.");
139:     }
140: 
141:     const round=root.document?.getElementById("roundAmount");
142:     if(!round)throw new Error("Season setup is unavailable.");
143:     const prior=round.value;
144:     let created=false,marked=false;
145:     try{
146:       round.value=String(rounds);
147:       setPending(true);
148:       if(typeof root.createShowdown!=="function")throw new Error("Showdown preparation is unavailable.");
149:       created=Boolean(await root.createShowdown());
150:       if(!created)throw new Error("Nik's career could not be prepared.");
151:       normalizeCanonicalPlayers();
152:       persistPendingMarker();
153:       marked=true;
154:       if(typeof root.showScreen==="function")root.showScreen("mainMenu",false);
155:       applyLocalDrawLock();
156:       return true;
157:     }catch(error){
158:       if(created&&!marked)discardUnmarkedShell();
159:       setPending(false);
160:       throw error;
161:     }finally{
162:       round.value=prior;
163:     }
164:   }
```
### lines 196-214
```javascript
196:   // WAITING: the Connect Players layer over the locked league wheel (no trip back to Home). With createCode the pair code is made
197:   // here, once, from the shell START just prepared; Daniel no longer taps CREATE CODE FOR NIK. A layer that cannot open falls back
198:   // to GET READY.
199:   async function openWaiting(options={}){
200:     closePanel();
201:     try{
202:       const pair=await loadScript("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);
203:       const layer=await loadScript("connect-players-screen","js/connectPlayersScreenV10.js",()=>root.CareerModeConnectPlayersScreenV10);
204:       if(!pair||typeof pair.startPairing!=="function"||!layer||typeof layer.open!=="function")throw new Error("Player connection is unavailable.");
205:       // A new code that replaces an older open one is begun while the layer
206:       // opens, so WAITING shows "Preparing your Showdown…" and then the new code, never the old code in between.
207:       const opening=layer.open({sync:false,stayOnScreen:true});Promise.resolve(opening).catch(()=>{});
208:       if(!(options.createCode===true&&pair.getState?.()?.connectionState==="pending-pair"))await opening;
209:       if(options.createCode===true)await pair.startPairing({managerRole:"playerOne"});
210:       await opening;
211:       pair.render?.();
212:       return true;
213:     }catch(error){report("Could not open the waiting screen",error);await openPanel({routeToRemote:false});return false;}
214:   }
```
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
### lines 282-328
```javascript
282:   async function followStartDecision(decision,options){
283:     if(options&&options.openSeasons===false){seasonsHandOff=true;try{return await followStartDecision(decision);}finally{seasonsHandOff=false;}}
284:     if(!decision)return false;
285:     if(decision.action==="resume-waiting"&&await needsCareerStart(decision))return openSeasonsForRealStart();
286:     if(decision.action==="close-then-new")return closeEndedThenNew();
287:     if(decision.action==="continue"){
288:       const pair=await loadScript("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);
289:       if(!pair||typeof pair.continuePair!=="function")throw new Error("Career continue is unavailable.");
290:       // PR #901: continuePair() reports a failure in its returned state (error / recovery-required) instead of rejecting, so a
291:       // failed continue reopens Connect Players with that state (TRY CONTINUE AGAIN) like the auto-continue
292:       // fallback does, instead of rendering into a hidden panel. Nothing is created.
293:       const next=await pair.continuePair();
294:       if(next&&next.busy!==true&&next.status!=="paired"){
295:         report("Could not continue the Showdown",Object.assign(new Error(next.message||"The career could not be opened."),{code:next.status}));
296:         try{const layer=await loadScript("connect-players-screen","js/connectPlayersScreenV10.js",()=>root.CareerModeConnectPlayersScreenV10);await layer?.open?.({sync:false,stayOnScreen:true});pair.render?.();}
297:         catch(_error){await openPersistentPairControls();}
298:         return false;
299:       }
300:       return true;
301:     }
302:     if(decision.action==="resume-waiting")return openWaiting({createCode:!decision.rivalryId});
303:     const identity=entryIdentity();
304:     if(identity&&typeof identity.openJoin==="function"){await identity.openJoin({pair:decision.pair||null,decision});return true;}
305:     await openPersistentPairControls();return true;
306:   }
307:   async function startShared(options={}){
308:     if(busy)return false;
309:     if(!entryIdentityReady()){
310:       const identity=entryIdentity();syncStartButtonIdentity();
311:       if(identity&&typeof identity.openGate==="function"){identity.openGate();return false;}
312:       root.showAppNotice?.("Sign in and choose Daniel or Nik before starting a Showdown.","error",6000);return false;
313:     }
314:     busy=true;const button=root.document.getElementById(SHARED_START_ID)||root.document.getElementById("startShowdown");if(button)button.disabled=true;
315:     const round=root.document.getElementById("roundAmount"),priorRound=round?round.value:null;let shellCreated=false,markerPersisted=false;
316:     try{
317:       const waitingReady=prepareWaiting();await ensureSaveAuthority();
318:       const decision=await whichShowdownIsLive(),realStart=await needsCareerStart(decision);
319:       if(decision.action!=="new"&&!realStart){await followStartDecision(decision);return false;}
320:       // Persist the career boundary before a new Showdown; a refusal creates nothing.
321:       if(options&&typeof options.beforeCreate==="function"&&await options.beforeCreate()!==true)return false;
322:       setPending(true);
323:       if(typeof root.createShowdown!=="function")throw new Error("Showdown preparation is unavailable.");
324:       await waitingReady;const created=await root.createShowdown();shellCreated=Boolean(created);if(!created)throw new Error("The Showdown could not be prepared.");
325:       normalizeCanonicalPlayers();persistPendingMarker();markerPersisted=true;applyLocalDrawLock();await openWaiting({createCode:true});return true;
326:     }catch(error){if(shellCreated&&!markerPersisted)discardUnmarkedShell();setPending(false);report("Could not prepare the Showdown",error);return false;}
327:     finally{if(round&&priorRound!==null)round.value=priorRound;if(button)button.disabled=false;busy=false;syncStartButtonIdentity();}
328:   }
```

## FILE: js/productionSharedShowdownPresentation.js (570 lines in total)
### lines 336-357
```javascript
336:   function ssjpRenderSeasonControls(setup){
337:     const panel=ssjpEnsureSeasonPanel();if(!panel)return;
338:     const copy=panel.querySelector("[data-shared-season-copy]"),choices=Array.from(panel.querySelectorAll("[data-shared-season]")),prepared=ssjpPreparedSeasonLength();
339:     for(const button of choices)button.classList.add("hidden");
340:     if(!clubRevealComplete){panel.classList.add("hidden");return;}
341:     if(setup.phase==="CLUB_ASSIGNMENTS_COMMITTED"){
342:       panel.classList.remove("hidden");
343:       const local=ssjpLocalSeasonLength(),bound=ssjpBoundSeasonLength(),mismatch=Boolean(local&&bound&&local!==bound);
344:       ssjpText(panel.querySelector("h3"),prepared?`${prepared} SEASON${prepared===1?"":"S"} SELECTED`:mismatch?"SEASON PLAN MISMATCH":"SEASON PLAN UNAVAILABLE");
345:       ssjpText(copy,prepared?(ssjpCoordinator()?"Using the season length Daniel picked at the start. Locking it for both managers.":`Using Daniel's season choice. Waiting for ${ssjpHostName()} to lock it.`):mismatch?"This Showdown's season count does not match Daniel's code. Use Showdown recovery before you continue.":"Daniel's season choice could not be found. Go back to Showdown recovery; do not pick a new length.");
346:       return;
347:     }
348:     if(ssjpPhaseAtLeast("SEASON_LENGTH_COMMITTED")){
349:       panel.classList.remove("hidden");
350:       const matches=ssjpSeasonMatchesPrepared(setup);
351:       ssjpText(panel.querySelector("h3"),matches?`${setup.totalSeasons} SEASON${setup.totalSeasons===1?"":"S"} LOCKED`:"SEASON PLAN MISMATCH");
352:       ssjpText(copy,matches?"Daniel's season choice is locked.":"This Showdown's season count does not match. Use Showdown recovery before you confirm.");
353:       return;
354:     }
355:     panel.classList.add("hidden");
356:   }
357:   function ssjpRenderConfirmButton(setup){const button=root.document.getElementById("continueClubAssignment");if(!button)return;if(!clubRevealComplete){ssjpSetControl(button,{label:"WATCH BOTH PACK REVEALS",disabled:true,hidden:true});return;}if(setup.phase==="SEASON_LENGTH_COMMITTED"){if(!ssjpSeasonMatchesPrepared(setup)){ssjpSetControl(button,{label:"SEASON PLAN MISMATCH · RECOVERY REQUIRED",disabled:true,hidden:false});return;}const confirmed=setup.confirmedRoles.includes(state.managerRole);ssjpSetControl(button,{label:confirmed?"CONFIRMED · WAITING FOR RIVAL":"CONFIRM SHOWDOWN",disabled:confirmed||ssjpActionBusy(),hidden:false});return;}if(setup.phase==="SHOWDOWN_CONFIRMED"){const matches=ssjpSeasonMatchesPrepared(setup),authorityReady=state?.ready===true;ssjpSetControl(button,{label:!matches?"SEASON PLAN MISMATCH · RECOVERY REQUIRED":authorityReady?"CONTINUE TO CAREER START":"RECONNECT PLAYERS TO CONTINUE",disabled:!matches||!authorityReady||ssjpActionBusy(),hidden:false});return;}ssjpSetControl(button,{label:"CONFIRM SHOWDOWN",disabled:true,hidden:true});}
```
### lines 467-491
```javascript
467:   async function ssjpCommitPreparedSeasonLength(){
468:     if(preparedSeasonCommitPromise)return preparedSeasonCommitPromise;
469:     const seasons=ssjpPreparedSeasonLength();
470:     if(!active||!ssjpPending()||!ssjpCoordinator()||!state?.setup||state.setup.phase!=="CLUB_ASSIGNMENTS_COMMITTED"||!seasons)return false;
471:     preparedSeasonCommitPromise=ssjpMutate("commit-length",{totalSeasons:seasons}).finally(()=>{preparedSeasonCommitPromise=null;});
472:     return preparedSeasonCommitPromise;
473:   }
474:   async function ssjpChooseSeason(seasons){if(Number(seasons)!==ssjpPreparedSeasonLength())return false;return ssjpCommitPreparedSeasonLength();}
475:   async function ssjpOpenCareerStart(){
476:     if(!active||!ssjpPending()||busy||state?.ready!==true||!state?.setup||state.setup.phase!=="SHOWDOWN_CONFIRMED"||!ssjpSeasonMatchesPrepared(state.setup))return false;
477:     autoCareerStartKey=`${presentationContextKey}|${state.setup.revision}`;busy=true;
478:     try{
479:       await ssjpLoadScript("ssjr-production-career-start","js/productionSharedCareerStart.js",()=>root.CareerModeProductionSharedCareerStart);
480:       const career=root.CareerModeProductionSharedCareerStart;
481:       if(!career||typeof career.openPanel!=="function")throw new Error("Career Start is unavailable.");
482:       if(typeof career.install==="function")career.install();
483:       await career.openPanel();
484:       // R94-02: Career Start covers the club draw now; its balls give their graphics memory back.
485:       if(drawStep&&ssjpIsDraw(state?.setup)){drawClosedKey=`${presentationContextKey}|${state.setup.revision}`;drawStep.dispose();}
486:       return true;
487:     }finally{
488:       busy=false;
489:       await ssjpRenderCurrent();
490:     }
491:   }
```

## FILE: js/productionSharedCareerStart.js (628 lines in total)
### lines 105-119
```javascript
105:   // CAREER_START_READY is final for one confirmed Shared Setup, and the Transfer and Season Result providers re-check it inside
106:   // their own transactions. Transfer and Season Results call this before every read and publish, so re-reading it there only
107:   // added a request that could fail ("Career Start could not be read.") and block a publish. Reuse it for the same Setup.
108:   function pcstRefresh(light=false,request){
109:     pcstForgetOtherShowdown();
110:     if(pcstReady()&&readyKey&&pcstConfirmed()&&readyKey===pcstSetupKey(pcstSetupState()))return Promise.resolve(view);
111:     if(refreshPromise)return refreshPromise;
112:     const run=pcstSerialize(()=>pcstWithTimeout(async request=>{const ctx=await pcstProviderOptions(light===true,request),result=await request.wait(provider.read(ctx.options));if(!result||result.ok!==true)throw Object.assign(new Error("Career Start could not be read."),{code:result&&result.code});const applied=pcstApplyView(result,ctx.state);pcstTapResend(result,ctx.state);return applied;},request));
113:     // Fable FJ12-04 (r98): the 15 s check re-reads the confirmed Setup only after a Career Start read that failed (the Setup is
114:     // final once confirmed, and the Career Start read itself checks the session, device, rivalry and confirmed ledger).
115:     run.catch(()=>{lastReadOk=false;});
116:     refreshPromise=run.finally(()=>{if(refreshPromise===wrapped)refreshPromise=null;});
117:     const wrapped=refreshPromise;
118:     return wrapped;
119:   }
```
### lines 130-215
```javascript
130:   function pcstTapResend(result,state){
131:     if(busy||!result||result.ok!==true)return false;
132:     const memory=pcstTapMemory();if(!memory){void pcstTapMemoryLoad().then(loaded=>{if(loaded)pcstTapResend(result,state);});return false;}
133:     const scope=pcstTapScope(state);if(!scope||!memory.peek?.(scope))return false;
134:     const pending=result.state?.phase!=="CAREER_START_READY"&&!pcstOwnAcknowledged(result);
135:     const note=memory.takeForResend(scope,{pending,live:{rivalryId:scope.rivalryId,season:1}});
136:     if(!note)return false;
137:     const once=`${scope.rivalryId}|${scope.role}`;if(tapResendKey===once)return false;tapResendKey=once;
138:     if(typeof root.setTimeout==="function")root.setTimeout(()=>{void pcstAcknowledge({resendOperationId:note.operationId});},0);
139:     return true;
140:   }
141:   async function pcstAcknowledge({resendOperationId=""}={}){
142:     if(busy)return false;
143:     busy=true;lastError="";pcstRender();
144:     const operationId=resendOperationId||pcstRandomOperationId();
145:     if(!resendOperationId)pcstTapNote(operationId);
146:     try{
147:       return await pcstSerialize(async()=>{
148:         return pcstWithTimeout(async request=>{
149:         const ctx=await pcstProviderOptions(false,request);
150:         let current=await request.wait(provider.read(ctx.options));
151:         if(!current||current.ok!==true)throw Object.assign(new Error("Career Start could not be read."),{code:current&&current.code});
152:         if(current?.state?.phase==="CAREER_START_READY"||pcstOwnAcknowledged(current)){pcstTapClear(ctx.state);pcstApplyView(current,ctx.state);return true;}
153:         for(let attempt=0;attempt<2;attempt+=1){
154:           const result=await request.wait(provider.acknowledge({...ctx.options,operationId,baseRevision:current.revision||0}));
155:           if(result&&result.ok===true){pcstTapClear(ctx.state);pcstApplyView(result,ctx.state);return true;}
156:           const code=result&&result.code||"CAREER_START_PROVIDER_FAILED";
157:           // Job 21: two managers acknowledging at once -> the loser is rejected by the Rules (permission-denied); treat it like a stale revision (re-read, retry once).
158:           if(["CAREER_START_STALE_BASE_REVISION","CAREER_START_ROLE_ALREADY_ACKNOWLEDGED","CAREER_START_ALREADY_READY","permission-denied","firestore/permission-denied","permission_denied"].includes(code)){
159:             const refreshed=await request.wait(provider.read(ctx.options));
160:             if(!refreshed||refreshed.ok!==true)throw Object.assign(new Error("Career Start could not be reconciled after another acknowledgement."),{code:refreshed&&refreshed.code||code});
161:             current=refreshed;
162:             if(current?.state?.phase==="CAREER_START_READY"||pcstOwnAcknowledged(current)){pcstTapClear(ctx.state);pcstApplyView(current,ctx.state);return true;}
163:             if((code==="CAREER_START_STALE_BASE_REVISION"||code==="permission-denied"||code==="firestore/permission-denied"||code==="permission_denied")&&attempt===0)continue;
164:           }
165:           throw Object.assign(new Error("Career Start acknowledgement was rejected."),{code});
166:         }
167:         throw Object.assign(new Error("Career Start acknowledgement could not be reconciled."),{code:"CAREER_START_ACK_RETRY_EXHAUSTED"});
168:         });
169:       });
170:     }catch(error){
171:       lastError=pcstErrorText(error,"Your Career Start was not recorded.");
172:       pcstReport("Could not confirm Career Start",error);
173:       return false;
174:     }finally{
175:       // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
176:       pcstTapClear(pcstSetupState());
177:       busy=false;pcstRender();if(pcstReady())pcstScheduleAutoContinue();
178:     }
179:   }
180:   async function pcstOpenTransferChallenge(){
181:     pcstForgetOtherShowdown();
182:     if(busy||!pcstReady())return false;
183:     busy=true;pcstRender();
184:     try{
185:       await pcstEnsureDependencies();
186:       const transfer=root.CareerModeProductionSharedTransferChallenge;
187:       if(!transfer||typeof transfer.install!=="function"||typeof transfer.open!=="function")throw new Error("Shared Transfer Challenge is unavailable.");
188:       transfer.install();
189:       transferOpening=true;
190:       const opened=await transfer.open();
191:       transferOpening=false;
192:       // r87: the manager left the Russian Roster Roulette or the Prime Pack for Showdown Home; it opens again from there. Not a failure.
193:       if(opened!==true&&(root.CareerModeRosterRouletteStep?.wentHome?.()||root.CareerModeIconGuessStep?.wentHome?.()||root.CareerModeChamberMenStep?.wentHome?.()||root.CareerModeSquadSheetStep?.wentHome?.())){pcstClosePanel();return false;}
194:       // The roulette or the Prime Pack could not start (Setup not read, its files not loaded): its own reason, not a generic one (Fable F2-05).
195:       const reason=opened!==true&&typeof transfer.rouletteError==="function"?transfer.rouletteError():"";
196:       if(reason){lastError=reason;return false;}
197:       if(opened!==true)throw new Error("Shared Transfer Challenge could not be opened from this Career Start state.");
198:       pcstClosePanel();
199:       return true;
200:     }catch(error){
201:       lastError=pcstErrorText(error,"The Transfer War could not be opened.");
202:       pcstReport("Could not continue to the Transfer War",error);
203:       return false;
204:     }finally{
205:       busy=false;transferOpening=false;pcstRender();
206:     }
207:   }
208:   // Keep provider codes in diagnostics, not in the sentence shown beneath the Career Start button.
209:   function pcstErrorText(error,fallback){
210:     if(error?.code==="CAREER_START_TIMEOUT")return error.message;
211:     const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);if(quota)return quota;
212:     const code=String(error?.code||""),message=String(error?.message||"");
213:     const plain=error&&error.providerResult!==true&&message&&message!==code&&!/\b\w+(?:[-_/]\w+)+\b/.test(message)?message:fallback;
214:     return `${plain} Please try again.`;
215:   }
```
### lines 546-586
```javascript
546:   // r50: opening Career Start loads its protocol, provider and styles on first use. The tapped control
547:   // shows OPENING… and stays disabled until the panel is up, and overlapping opens share one attempt,
548:   // so a slow first load never looks like a tap that did nothing.
549:   // r86: a Showdown confirmed on r86 or later first shows this manager's Special Player reveal (js/specialPlayerReveal.js),
550:   // outside the 25 s Career Start timeout. Its full-screen stage stays until Career Start (or the Transfer Challenge) is up
551:   // under it, so nothing in between shows. Any failure means no reveal.
552:   async function pcstSpecialPlayerFirst(){
553:     try{
554:       // The confirmed Setup is already loaded (it is what offers this control), so the reveal waits on no Career Start dependency.
555:       const api=setupApi||root.CareerModeProductionSharedShowdownSetup;
556:       if(!api||!pcstConfirmed()||pcstReadyHere())return null;
557:       let timer;const loaded=await Promise.race([pcstLoadScript("special-player-reveal","js/specialPlayerReveal.js",()=>root.CareerModeSpecialPlayerReveal),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
558:       if(!loaded)return null;
559:       return await root.CareerModeSpecialPlayerReveal.runBeforeCareerStart(api);
560:     }catch(_error){return null;}
561:   }
562:   function pcstCloseReveal(){const stage=revealStage;revealStage=null;if(stage)try{stage.close();}catch(_error){}return true;}
563:   // F1 (fault suite): a stale tab or a reload must never open Career Start for a Showdown this page already holds CLOSED; it
564:   // goes to that Showdown's Champion screen (or Home) instead. In-memory only, no read.
565:   function pcstShowdownClosed(){try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();return Boolean(t&&t.phase==="CLOSED"&&t.terminal===true);}catch(_error){return false;}}
566:   function pcstOpenPanel(){
567:     if(openPromise)return openPromise;
568:     if(pcstShowdownClosed()){const entry=root.CareerModeProductionSharedJourneyEntry;return Promise.resolve(typeof entry?.openClosedShowdown==="function"?entry.openClosedShowdown():false);}
569:     const run=pcstSpecialPlayerFirst().then(stage=>{revealStage=stage;return pcstWithTimeout(pcstOpenPanelNow);}).finally(pcstCloseReveal);openPromise=run;
570:     run.finally(()=>{if(openPromise===run)openPromise=null;pcstDecorateControl();}).catch(()=>{});
571:     try{pcstDecorateControl();}catch(_error){}
572:     return run;
573:   }
574:   function pcstEnsurePanel(){let overlay=root.document.getElementById(PANEL_ID);if(!overlay){overlay=pcstCreate("div","remoteJoiningOverlay");overlay.id=PANEL_ID;overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Shared Career Start");const shell=pcstCreate("div","remoteJoiningShell"),header=pcstCreate("div","remoteJoiningHeader");header.append(pcstCreate("strong","","CAREER MODE SHOWDOWN // 17"));const close=pcstCreate("button","remoteJoiningDismiss","×");close.type="button";close.setAttribute("aria-label","Close Career Start");close.addEventListener("click",pcstClosePanel);header.append(close);const body=pcstCreate("div","remoteJoiningBody");shell.append(header,body);overlay.append(shell);root.document.body.append(overlay);}return overlay;}
575:   // r80 resume (G7): a Career Start this page already holds as READY for the current Setup (both managers started) is not
576:   // shown again: it goes straight on to the Transfer Challenge, as its automatic continue does, with no read and no frame of
577:   // this panel. The automatic continue fires once per page, so re-entering the game from Home used to stop here.
578:   function pcstReadyHere(){return Boolean(pcstReady()&&readyKey&&pcstConfirmed()&&readyKey===pcstSetupKey(pcstSetupState()));}
579:   async function pcstOpenPanelNow(request){
580:     pcstDeactivateSetupPresentation();await request.wait(pcstEnsureDependencies());
581:     // Fable F6-01: a BACK TO SHOWDOWN HOME from the roulette opened here (CONTINUE CAREER from Home) stays on Home, as it does
582:     // from the panel; only a roulette that could not start (its own reason) or a failed open shows Career Start below.
583:     if(!pcstPanelOpen()&&pcstReadyHere()&&await request.wait(pcstOpenTransferChallenge()))return pcstCloseReveal();
584:     if(!pcstPanelOpen()&&pcstReadyHere()&&(root.CareerModeRosterRouletteStep?.wentHome?.()||root.CareerModeIconGuessStep?.wentHome?.()||root.CareerModeChamberMenStep?.wentHome?.()||root.CareerModeSquadSheetStep?.wentHome?.()))return pcstCloseReveal();
585:     const overlay=pcstEnsurePanel();stageRetries=0;stageFailed=false;retryFailed=false;stageFailed=!(await request.wait(pcstClubBackdrop()));overlay.classList.remove("hidden");pcstRender();pcstCloseReveal();await request.wait(pcstRefresh(false,request));return true;
586:   }
```
### lines 617-623
```javascript
617:   async function pcstTick(light=false){
618:     if(root.document&&root.document.visibilityState==="hidden")return false;
619:     pcstForgetOtherShowdown();
620:     if(pcstReady()){pcstStopPolling();return false;}
621:     try{if(!setupApi&&root.CareerModeProductionSharedShowdownSetup)setupApi=root.CareerModeProductionSharedShowdownSetup;pcstDecorateControl();const overlay=root.document&&root.document.getElementById(PANEL_ID);if(overlay&&!overlay.classList.contains("hidden")&&pcstConfirmed()&&!busy)await pcstRefresh(light===true);return true;}catch(_error){return false;}
622:   }
623:   function pcstInstall(){if(installed)return true;installed=true;/* Phoenix B2: the connection came back after a Prime Pack that could not load: the panel continues once by itself, the same path as its button (which stays) */if(typeof root.addEventListener==="function")root.addEventListener("career-mode-shared-prime-pack-retry",()=>{const overlay=root.document&&root.document.getElementById(PANEL_ID);if(!overlay||overlay.classList.contains("hidden")||busy||!pcstReady())return;void pcstOpenTransferChallenge();});if(root.document){root.document.addEventListener("click",pcstCapture,true);const observer=new MutationObserver(()=>pcstDecorateControl());observer.observe(root.document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["disabled","class"]});}if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>void pcstTick(lastReadOk),POLL_MS);root.setInterval(pcstFastTick,FAST_POLL_MS);}void pcstEnsureDependencies().then(()=>pcstTick()).catch(()=>{});return true;}
```

## FILE: js/sharedCareerStart.js (70 lines in total)
### lines 1-70
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedCareerStart=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const SCHEMA_VERSION=1;
9:   const RUNTIME_REVISION="1.9.1-r7";
10:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
11:   const PHASE_ONE="ONE_MANAGER_ACKNOWLEDGED";
12:   const PHASE_READY="CAREER_START_READY";
13:   const OPERATION=/^career_start_op_[0-9a-f]{32}$/;
14:   const SEASONS=new Set([1,3,5,10]);
15: 
16:   function scsFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
17:   function scsClone(value){return JSON.parse(JSON.stringify(value));}
18:   function scsExact(value,keys){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));}
19:   function scsValidRole(value){return ROLES.includes(value);}
20:   function scsValidateConfirmedSetup(setup){
21:     if(!setup||setup.phase!=="SHOWDOWN_CONFIRMED"||setup.revision!==6)scsFail("CAREER_START_SETUP_NOT_CONFIRMED","Shared Setup must be fully confirmed before Career Start.");
22:     if(!scsValidRole(setup.coordinatorRole))scsFail("CAREER_START_SETUP_INVALID");
23:     if(typeof setup.leagueId!=="string"||!setup.leagueId)scsFail("CAREER_START_SETUP_INVALID");
24:     if(!setup.clubs||typeof setup.clubs.playerOne!=="string"||typeof setup.clubs.playerTwo!=="string"||!setup.clubs.playerOne||!setup.clubs.playerTwo||setup.clubs.playerOne===setup.clubs.playerTwo)scsFail("CAREER_START_SETUP_INVALID");
25:     if(!SEASONS.has(setup.totalSeasons))scsFail("CAREER_START_SETUP_INVALID");
26:     if(!Array.isArray(setup.confirmedRoles)||setup.confirmedRoles.length!==2||new Set(setup.confirmedRoles).size!==2||!ROLES.every(role=>setup.confirmedRoles.includes(role)))scsFail("CAREER_START_SETUP_INVALID");
27:     return setup;
28:   }
29:   function scsValidateState(value){
30:     const keys=["schemaVersion","runtimeRevision","revision","phase","acknowledgedRoles","operationIds","baseRevisions","actorRoles"];
31:     if(!scsExact(value,keys)||value.schemaVersion!==SCHEMA_VERSION||value.runtimeRevision!==RUNTIME_REVISION)scsFail("CAREER_START_STATE_INVALID");
32:     if(!Number.isInteger(value.revision)||value.revision<1||value.revision>2)scsFail("CAREER_START_STATE_INVALID");
33:     if(!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==value.revision||new Set(value.acknowledgedRoles).size!==value.acknowledgedRoles.length||value.acknowledgedRoles.some(role=>!scsValidRole(role)))scsFail("CAREER_START_STATE_INVALID");
34:     for(const key of ["operationIds","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==value.revision)scsFail("CAREER_START_STATE_INVALID");}
35:     if(new Set(value.operationIds).size!==value.operationIds.length||value.operationIds.some(id=>!OPERATION.test(id)))scsFail("CAREER_START_STATE_INVALID");
36:     if(value.baseRevisions.some((base,index)=>base!==index))scsFail("CAREER_START_STATE_INVALID");
37:     if(value.actorRoles.some((role,index)=>!scsValidRole(role)||role!==value.acknowledgedRoles[index]))scsFail("CAREER_START_STATE_INVALID");
38:     if(value.revision===1&&value.phase!==PHASE_ONE)scsFail("CAREER_START_STATE_INVALID");
39:     if(value.revision===2&&value.phase!==PHASE_READY)scsFail("CAREER_START_STATE_INVALID");
40:     return value;
41:   }
42:   function scsNormalizeCommand(command){
43:     if(!command||command.type!=="acknowledge-career-start"||!OPERATION.test(String(command.operationId||""))||!Number.isInteger(command.baseRevision)||command.baseRevision<0||command.baseRevision>2)scsFail("CAREER_START_COMMAND_INVALID");
44:     return {type:"acknowledge-career-start",operationId:command.operationId,baseRevision:command.baseRevision};
45:   }
46:   function scsLocalAssignment(setup,managerRole){scsValidateConfirmedSetup(setup);if(!scsValidRole(managerRole))scsFail("CAREER_START_ROLE_INVALID");return Object.freeze({managerRole,club:setup.clubs[managerRole],leagueId:setup.leagueId,totalSeasons:setup.totalSeasons});}
47:   function scsApply({state=null,setup,actorRole,command}){
48:     scsValidateConfirmedSetup(setup);if(!scsValidRole(actorRole))scsFail("CAREER_START_ROLE_INVALID");const normalized=scsNormalizeCommand(command);const current=state?scsValidateState(scsClone(state)):null;
49:     if(current){
50:       const existing=current.operationIds.indexOf(normalized.operationId);
51:       if(existing>=0){
52:         if(current.actorRoles[existing]!==actorRole||current.baseRevisions[existing]!==normalized.baseRevision)scsFail("CAREER_START_IDEMPOTENCY_CONFLICT");
53:         return Object.freeze({ok:true,idempotent:true,state:Object.freeze(scsClone(current))});
54:       }
55:     }
56:     const revision=current?current.revision:0;
57:     if(normalized.baseRevision!==revision)scsFail("CAREER_START_STALE_BASE_REVISION");
58:     if(current&&current.phase===PHASE_READY)scsFail("CAREER_START_ALREADY_READY");
59:     if(current&&current.acknowledgedRoles.includes(actorRole))scsFail("CAREER_START_ROLE_ALREADY_ACKNOWLEDGED");
60:     const acknowledgedRoles=current?[...current.acknowledgedRoles,actorRole]:[actorRole];
61:     const operationIds=current?[...current.operationIds,normalized.operationId]:[normalized.operationId];
62:     const baseRevisions=current?[...current.baseRevisions,normalized.baseRevision]:[normalized.baseRevision];
63:     const actorRoles=current?[...current.actorRoles,actorRole]:[actorRole];
64:     const next={schemaVersion:SCHEMA_VERSION,runtimeRevision:RUNTIME_REVISION,revision:revision+1,phase:revision+1===2?PHASE_READY:PHASE_ONE,acknowledgedRoles,operationIds,baseRevisions,actorRoles};
65:     scsValidateState(next);
66:     return Object.freeze({ok:true,idempotent:false,state:Object.freeze(scsClone(next))});
67:   }
68: 
69:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-career-start",runtimeRevision:RUNTIME_REVISION,roles:ROLES,phases:Object.freeze([PHASE_ONE,PHASE_READY]),validateConfirmedSetup:scsValidateConfirmedSetup,validateState:scsValidateState,localAssignment:scsLocalAssignment,apply:scsApply,billingRequired:false,canonicalStorageMutation:false});
70: });
```

## FILE: js/sparkSharedCareerStart.js (76 lines in total)
### lines 47-73
```javascript
47:   function scspStateFromLedger(value,rivalryId,setupLedger){
48:     if(!value)return null;
49:     if(!scspExact(value,LEDGER_KEYS)||value.schemaVersion!==1||value.objectType!=="sharedCareerStart"||value.rivalryId!==rivalryId||value.setupRevision!==6||JSON.stringify(value.setupOperationIds)!==JSON.stringify(setupLedger.operationIds)||value.totalSeasons!==setupLedger.totalSeasons)scspFail("CAREER_START_PROVIDER_STATE_INVALID");
50:     const state={schemaVersion:1,runtimeRevision:protocol.runtimeRevision,revision:value.revision,phase:value.phase,acknowledgedRoles:value.acknowledgedRoles,operationIds:value.operationIds,baseRevisions:value.baseRevisions,actorRoles:value.actorRoles};
51:     protocol.validateState(state);
52:     if(!/^session_[0-9a-f]{64}$/.test(value.activeSessionId||"")||!/^device_[0-9a-f]{32}$/.test(value.updatedByDeviceId||""))scspFail("CAREER_START_PROVIDER_STATE_INVALID");
53:     return state;
54:   }
55:   function scspLedgerFrom({state,rivalryId,setupLedger,sessionId,deviceId,updatedAtValue}){return {schemaVersion:1,objectType:"sharedCareerStart",rivalryId,revision:state.revision,phase:state.phase,setupRevision:6,setupOperationIds:[...setupLedger.operationIds],totalSeasons:setupLedger.totalSeasons,acknowledgedRoles:[...state.acknowledgedRoles],operationIds:[...state.operationIds],baseRevisions:[...state.baseRevisions],actorRoles:[...state.actorRoles],activeSessionId:sessionId,updatedAt:updatedAtValue,updatedByDeviceId:deviceId};}
56:   async function scspConfirmedSetup(options){
57:     const setupProvider=scspSetupProvider();
58:     const result=await setupProvider.read(options);if(!result||result.ok!==true||!result.state)scspFail(result&&result.code||"CAREER_START_SETUP_NOT_CONFIRMED");protocol.validateConfirmedSetup(result.state);return result.state;
59:   }
60:   async function scspContext(options,transaction){
61:     const uid=scspAccountId(options.user),rivalryId=scspNormalizeRivalryId(options.rivalryId),sessionId=scspNormalizeSessionId(options.sessionId),deviceId=scspNormalizeDeviceId(options.deviceId),now=scspEpoch(options.nowEpochMs),sdk=options.firebaseSdk,db=options.firestore;
62:     const refs={account:sdk.doc(db,"accounts",uid),device:sdk.doc(db,"accounts",uid,"devices",deviceId),rivalry:sdk.doc(db,"rivalries",rivalryId),session:sdk.doc(db,"rivalries",rivalryId,"sessions",sessionId),setup:sdk.doc(db,"rivalries",rivalryId,"sharedSetup","authoritative"),career:sdk.doc(db,"rivalries",rivalryId,"careerStart","authoritative")};
63:     scspAssertAccount(scspSnapshot(await transaction.get(refs.account)),uid);scspAssertDevice(scspSnapshot(await transaction.get(refs.device)),deviceId);const rivalry=scspAssertRivalry(scspSnapshot(await transaction.get(refs.rivalry)),rivalryId,uid);scspAssertSession(scspSnapshot(await transaction.get(refs.session)),rivalryId,sessionId,rivalry.authorized,now);const setupLedger=scspAssertConfirmedSetupLedger(scspSnapshot(await transaction.get(refs.setup)),rivalryId);const careerValue=scspSnapshot(await transaction.get(refs.career));const state=scspStateFromLedger(careerValue,rivalryId,setupLedger);return Object.freeze({uid,rivalryId,sessionId,deviceId,now,rivalry,setupLedger,state,refs});
64:   }
65:   async function scspRead(options={}){
66:     try{scspValidateSdk(options);const setup=await scspConfirmedSetup(options);return await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{const ctx=await scspContext(options,transaction);return Object.freeze({ok:true,revision:ctx.state?ctx.state.revision:0,state:ctx.state?Object.freeze({...ctx.state}):null,setup:Object.freeze(JSON.parse(JSON.stringify(setup))),managerRole:ctx.rivalry.actor.slotId,assignment:protocol.localAssignment(setup,ctx.rivalry.actor.slotId)});});}catch(error){return scspResultError(error);}
67:   }
68:   async function scspAcknowledge(options={}){
69:     try{
70:       scspValidateSdk(options);const operationId=scspNormalizeOperationId(options.operationId),baseRevision=Number(options.baseRevision);if(!Number.isInteger(baseRevision)||baseRevision<0||baseRevision>2)scspFail("CAREER_START_COMMAND_INVALID");const setup=await scspConfirmedSetup(options);
71:       return await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{const ctx=await scspContext(options,transaction),actorRole=ctx.rivalry.actor.slotId;const applied=protocol.apply({state:ctx.state,setup,actorRole,command:{type:"acknowledge-career-start",operationId,baseRevision}});if(applied.idempotent)return Object.freeze({ok:true,status:"accepted",replayed:true,revision:applied.state.revision,state:applied.state,setup,managerRole:actorRole,assignment:protocol.localAssignment(setup,actorRole)});transaction.set(ctx.refs.career,scspLedgerFrom({state:applied.state,rivalryId:ctx.rivalryId,setupLedger:ctx.setupLedger,sessionId:ctx.sessionId,deviceId:ctx.deviceId,updatedAtValue:scspUpdatedAt(options.firebaseSdk,ctx.now)}));return Object.freeze({ok:true,status:"accepted",replayed:false,revision:applied.state.revision,state:applied.state,setup,managerRole:actorRole,assignment:protocol.localAssignment(setup,actorRole)});});
72:     }catch(error){return scspResultError(error);}
73:   }
```

## FILE: firestore.career-start-production.fragment.rules (98 lines in total)
### lines 1-98
```
1: // SSJR_CAREER_START_FUNCTIONS_BEGIN
2:     function ssjrCareerValidOperationId(value) { return value is string && value.matches('^career_start_op_[0-9a-f]{32}$'); }
3:     function ssjrCareerSetup(rivalryId) { return get(/databases/$(database)/documents/rivalries/$(rivalryId)/sharedSetup/authoritative); }
4:     function ssjrCareerSetupConfirmed(rivalryId) {
5:       let setup = ssjrCareerSetup(rivalryId).data;
6:       return setup.schemaVersion == 1
7:         && setup.objectType == 'sharedSetupLedger'
8:         && setup.rivalryId == rivalryId
9:         && setup.revision == 6
10:         && setup.phase == 'SHOWDOWN_CONFIRMED'
11:         && setup.operationIds is list
12:         && setup.operationIds.size() == 6
13:         && setup.confirmedRoles is list
14:         && setup.confirmedRoles.size() == 2
15:         && 'playerOne' in setup.confirmedRoles
16:         && 'playerTwo' in setup.confirmedRoles
17:         && setup.totalSeasons in [1,3,5,10];
18:     }
19:     function ssjrCareerExactKeys(root) {
20:       return root.keys().hasOnly([
21:         'schemaVersion','objectType','rivalryId','revision','phase','setupRevision',
22:         'setupOperationIds','totalSeasons','acknowledgedRoles','operationIds',
23:         'baseRevisions','actorRoles','activeSessionId','updatedAt','updatedByDeviceId'
24:       ]);
25:     }
26:     function ssjrCareerShapeValid(root, rivalryId) {
27:       let setup = ssjrCareerSetup(rivalryId).data;
28:       return ssjrCareerExactKeys(root)
29:         && ssjrCareerSetupConfirmed(rivalryId)
30:         && root.schemaVersion == 1
31:         && root.objectType == 'sharedCareerStart'
32:         && root.rivalryId == rivalryId
33:         && root.revision is int
34:         && root.revision >= 1
35:         && root.revision <= 2
36:         && root.setupRevision == 6
37:         && root.setupOperationIds == setup.operationIds
38:         && root.totalSeasons == setup.totalSeasons
39:         && root.acknowledgedRoles is list
40:         && root.acknowledgedRoles.size() == root.revision
41:         && root.operationIds is list
42:         && root.operationIds.size() == root.revision
43:         && root.baseRevisions is list
44:         && root.baseRevisions.size() == root.revision
45:         && root.actorRoles is list
46:         && root.actorRoles.size() == root.revision;
47:     }
48:     function ssjrCareerWriteValid(root, rivalryId) {
49:       return ssjrCareerShapeValid(root, rivalryId)
50:         && root.updatedAt == request.time
51:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
52:     }
53:     function ssjrCareerValidCreate(rivalryId) {
54:       let after = request.resource.data;
55:       let actorRole = ssjrActorRole(rivalryId);
56:       return ssjrCareerWriteValid(after, rivalryId)
57:         && after.revision == 1
58:         && after.phase == 'ONE_MANAGER_ACKNOWLEDGED'
59:         && after.acknowledgedRoles[0] == actorRole
60:         && after.actorRoles[0] == actorRole
61:         && after.baseRevisions[0] == 0
62:         && ssjrCareerValidOperationId(after.operationIds[0]);
63:     }
64:     function ssjrCareerValidUpdate(rivalryId) {
65:       let before = resource.data;
66:       let after = request.resource.data;
67:       let actorRole = ssjrActorRole(rivalryId);
68:       return ssjrCareerExactKeys(after)
69:         && after.schemaVersion == before.schemaVersion
70:         && after.objectType == before.objectType
71:         && after.rivalryId == before.rivalryId
72:         && before.revision == 1
73:         && before.phase == 'ONE_MANAGER_ACKNOWLEDGED'
74:         && after.revision == 2
75:         && after.phase == 'CAREER_START_READY'
76:         && after.setupRevision == before.setupRevision
77:         && after.setupOperationIds == before.setupOperationIds
78:         && after.totalSeasons == before.totalSeasons
79:         && after.acknowledgedRoles == before.acknowledgedRoles.concat([actorRole])
80:         && after.actorRoles == before.actorRoles.concat([actorRole])
81:         && after.operationIds == before.operationIds.concat([after.operationIds[1]])
82:         && after.baseRevisions == before.baseRevisions.concat([1])
83:         && actorRole != before.acknowledgedRoles[0]
84:         && ssjrCareerValidOperationId(after.operationIds[1])
85:         && after.operationIds[1] != before.operationIds[0]
86:         && after.updatedAt == request.time
87:         && ssjrWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId);
88:     }
89: // SSJR_CAREER_START_FUNCTIONS_END
90: 
91: // SSJR_CAREER_START_MATCH_BEGIN
92:       match /careerStart/authoritative {
93:         allow get: if ssjrEntitled(rivalryId);
94:         allow list, delete: if false;
95:         allow create: if ssjrCareerValidCreate(rivalryId);
96:         allow update: if ssjrCareerValidUpdate(rivalryId);
97:       }
98: // SSJR_CAREER_START_MATCH_END
```

(End of packet G13. Answer with the report only.)

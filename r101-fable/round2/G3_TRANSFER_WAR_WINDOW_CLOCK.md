# Fable 5.2 bounded hunt G3: Transfer War window and server clock: open, 15-minute close, END, sleeping or skewed phones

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit c22611de60a00590d124efb8853a5793b1684a6f (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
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
Transfer War opens each season after Prime Pack: a shared 15-minute window (`WINDOW_MS`) measured on the SERVER clock, started once for both (`startedAtEpochMs`), then GUESS_ENTRY and SIGNING_ENTRY. Either manager can END the window early: both must request it (`endRequestedRoles`), or the window expires (the Rules' expiry transition).
- The phone measures the server clock (`pstcEnsureServerClock`, an auth token refresh, no Firestore read) and runs its countdown on a steady clock (`pstcMonotonicNow`, `pstcAuthoritativeNow`); after the page sleeps or returns, `pstcVisibilityChange` clears the clock and refreshes, so it is measured again (W7).
- `pstcTick` / `pstcTimerTick` move the screen on when the window ends; `pstcWaitingKey` / `pstcWatchWait` wait on the rival with one listener (Cut B, #1611: after 3 minutes of waiting a healthy listener is trusted, with a server confirmation every 2 minutes).
- The window opens only through `pstcOpenNow` after Chamber Men, the roulette and Prime Pack are done (`pstcChamberMenFirst`, `pstcRouletteFirst`, `pstcPrimePackFirst`).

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (c22611de).
- Then one block per finding: ID (G3-01, G3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **The window closes once, on time, on both phones.** Can one phone show the window open (or the countdown at 0:00) while the other has moved to GUESS ENTRY, for good or past a minute? Trace `pstcAuthoritativeNow`, `pstcClockReady`, `pstcRenderTimer`, `pstcTimerTick`, `pstcTick` and the Rules' expiry transition: who writes the expiry, what if neither phone is on the screen at 15:00, and what if the writer's clock is minutes off.
2. **Sleeping, hidden or skewed phones.** A phone that sleeps through the window's end, a phone whose clock jumps (manually or by sync) mid-window, a phone that returns after `pstcVisibilityChange` while `pstcEnsureServerClock` is slow or fails: can the countdown run fast or slow, freeze, show NaN, or end the window early for both? Can a failed clock measure leave the screen with no way forward?
3. **END together.** END by both managers at the same instant, END by one plus expiry at the same instant, a double tap on END, END then a reload: can the window end twice, never end, or end for one phone only? Can END be refused by the Rules in a normal sequence (`ssjrTransferEndRequestTransition`, `ssjrTransferExpiryTransition`)?
4. **Opening.** Can the window open twice (two different `startedAtEpochMs`), open before both have finished Prime Pack, or never open after both finished (each phone waiting for the other)? Cover a reload on the Prime Pack screen and a phone joining the Transfer War late.
5. **Waiting reads.** While a phone waits on the window or the rival in this area, can the wait read without end (give reads per minute) or stop reading while its listener is silent?

## Known (do not report)
- H2 grep: `pstcVisibilityChange` clears the clock and refreshes on return during WINDOW_OPEN, so the server clock is measured again (NOT A BUG).
- The 15-minute clock is the server clock; a phone with a wrong clock is measured again (W7, by design).
- FR6-02: the window opens only through `pstcOpenNow`, whose roulette-first check keeps it shut if the Special Player draw fails (NOT A BUG).
- Cut B (#1611): after 3 minutes the waiting phone trusts a healthy listener with a server confirmation every 2 minutes, by design.
- Guesses, signings and LOCK are hunted in G4; this packet is the window and its clock only.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 87-93
```javascript
87:   function pstcExpiryPaused(){return root.document?.visibilityState==="hidden"||expiryNeedsAuthority;}
88:   function pstcExpiryPermissionRefused(error,request){if(["permission-denied","firestore/permission-denied","permission_denied"].includes(error?.code)&&pstcRequestMatches(request)&&view?.state?.phase==="WINDOW_OPEN"){expiryAttemptContextKey=request.key;expiryAttemptRevision=Number(view.revision);expiryPermissionDenied=true;}}
89:   function pstcClearClock(){clockContextKey="";clockServerEpochMs=0;clockPerformanceMs=0;clockRefreshPerformanceMs=0;}
90:   function pstcClearCachedContext(){view=null;viewContextKey="";openedKey="";replayContextKey="";replayQueue=[];pstcResetExpiryAttempts();expiryNeedsAuthority=false;pstcClearClock();}
91:   function pstcMonotonicNow(){const value=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);if(!Number.isFinite(value)||value<0)pstcFail("TRANSFER_CLOCK_UNAVAILABLE","A steady clock is not available here, and the Transfer War needs one.");return value;}
92:   function pstcClockReady(request){return Boolean(request&&clockContextKey===request.key&&Number.isFinite(clockServerEpochMs)&&clockServerEpochMs>0&&Number.isFinite(clockPerformanceMs));}
93:   function pstcAuthoritativeNow(request=pstcRequestContext()){if(!pstcClockReady(request))pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The Transfer War has no server time yet. Try again in a moment.");return Math.floor(clockServerEpochMs+Math.max(0,pstcMonotonicNow()-clockPerformanceMs));}
```
### lines 97-118
```javascript
97:   function pstcPageShown(limitMs=HIDDEN_WAIT_MS){const doc=root.document;if(!doc||doc.visibilityState!=="hidden"||typeof doc.addEventListener!=="function")return Promise.resolve(true);return new Promise(resolve=>{let timer=null;const finish=shown=>{if(timer!==null)root.clearTimeout?.(timer);timer=null;doc.removeEventListener("visibilitychange",done);root.removeEventListener?.("pageshow",done);resolve(shown);};const done=()=>{if(doc.visibilityState!=="hidden")finish(true);};doc.addEventListener("visibilitychange",done);root.addEventListener?.("pageshow",done);timer=root.setTimeout?.(()=>finish(false),limitMs)??null;});}
98:   async function pstcEnsureServerClock(user,request){
99:     if(!request||!pstcRequestMatches(request))return false;
100:     const monotonicNow=pstcMonotonicNow();
101:     if(pstcClockReady(request)&&Number.isFinite(clockRefreshPerformanceMs)&&monotonicNow-clockRefreshPerformanceMs<CLOCK_REFRESH_MS)return true;
102:     if(!user||typeof user.getIdTokenResult!=="function")pstcFail("TRANSFER_CLOCK_UNAVAILABLE","Server time is not available right now.");
103:     let requestPerformanceMs=pstcMonotonicNow(),token;
104:     // r100 W4: the remembered sign-in lives in Firebase's IndexedDB store, which Firebase closes while the page is hidden (a
105:     // locked phone), so a fresh token cannot be stored then ("Database is closing/hidden"). Ask once more when the page is shown; a page
106:     // that stays hidden, or a second failure, surfaces the error as before.
107:     try{token=await user.getIdTokenResult(true);}
108:     catch(error){if(!pstcAuthStoreHidden(error)||!await pstcPageShown())throw error;if(!pstcRequestMatches(request))return false;requestPerformanceMs=pstcMonotonicNow();token=await user.getIdTokenResult(true);}
109:     if(!pstcRequestMatches(request))return false;
110:     const issuedAtEpochMs=Date.parse(String(token?.issuedAtTime||""));
111:     if(!Number.isFinite(issuedAtEpochMs)||issuedAtEpochMs<=0)pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The server sent a time the game cannot use.");
112:     const receiptPerformanceMs=pstcMonotonicNow();
113:     clockContextKey=request.key;
114:     clockServerEpochMs=issuedAtEpochMs+(issuedAtEpochMs%1000===0?500:0);
115:     clockPerformanceMs=(requestPerformanceMs+receiptPerformanceMs)/2;
116:     clockRefreshPerformanceMs=receiptPerformanceMs;
117:     return true;
118:   }
```
### lines 169-217
```javascript
169:   // Job 33 (R1): a fast waiting read (light) reuses the already-confirmed Setup and Career Start instead of re-reading them.
170:   async function pstcProviderOptions(request=pstcRequestContext(),light=false,expiryOnly=false){
171:     if(!pstcSharedMarker())pstcFail("TRANSFER_SHARED_MODE_REQUIRED");
172:     if(!request||!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
173:     await pstcEnsureDependencies();
174:     if(expiryOnly&&pstcExpiryPaused())return null;
175:     const reuse=light===true&&pstcConfirmedShared()&&pstcCareerReady();
176:     if(!reuse)await setupApi.refresh();
177:     if(expiryOnly&&pstcExpiryPaused())return null;
178:     if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
179:     const state=setupApi.getState();
180:     if(!state||state.ready!==true||!state.setup||state.setup.phase!=="SHOWDOWN_CONFIRMED"||state.setup.revision!==6)pstcFail("TRANSFER_SETUP_NOT_CONFIRMED","Both managers must finish setup before the Transfer War.");
181:     if(!reuse)await careerApi.refresh();
182:     if(expiryOnly&&pstcExpiryPaused())return null;
183:     if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
184:     const career=careerApi.getState();
185:     if(!career||!career.state||career.state.phase!=="CAREER_START_READY"||career.state.revision!==2)pstcFail("TRANSFER_CAREER_START_NOT_READY","Both managers must finish Career Start before the Transfer War.");
186:     const runtime=root.CareerModeProductionFirebaseRuntime,services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
187:     if(expiryOnly&&pstcExpiryPaused())return null;
188:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE","The online service is unavailable.");
189:     if(!await pstcEnsureServerClock(services.auth.currentUser,request))pstcFail("TRANSFER_CONTEXT_STALE");
190:     if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
191:     return {state,options:{user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:state.rivalryId,sessionId:state.sessionId,deviceId:state.deviceId,seasonNumber:request.seasonNumber,cryptoImpl:root.crypto,nowEpochMs:pstcAuthoritativeNow(request)}};
192:   }
193:   function pstcResultError(result,message){if(result&&result.ok===true)return result;const error=new Error(message||"The Transfer War request was rejected.");error.code=result&&result.code||"TRANSFER_PROVIDER_FAILED";error.providerResult=true;throw error;}
194:   function pstcQueueProvider(task){const queued=providerChain.then(task,task);providerChain=queued.catch(()=>{});return queued;}
195:   async function pstcRefreshNow(request=pstcRequestContext(),light=false,expiryOnly=false){
196:     if(!request)return null;
197:     const ctx=await pstcProviderOptions(request,light,expiryOnly);if(!ctx||!pstcRequestMatches(request,ctx)||(expiryOnly&&pstcExpiryPaused()))return null;
198:     const result=pstcResultError(await provider.read(ctx.options),"The Transfer War could not load.");if(!pstcRequestMatches(request,ctx))return null;
199:     if(!pstcBindView(result,ctx,request))return null;if(pstcTransferScreenVisible())pstcPrepareReplay();pstcSetError("");pstcRender();pstcDecorateDashboard();pstcTapResend(request);return view;
200:   }
201:   // Routine polls and concurrent-expiry reconciliation must not replenish the automatic retry budget. A poll that lands while
202:   // a wake refresh failed still counts as the fresh authority that wake was waiting for, so expiry cannot stay paused forever.
203:   function pstcRefresh(light=false,rearmExpiry=true){
204:     const request=pstcRequestContext();if(!request)return Promise.resolve(null);
205:     if(viewContextKey&&viewContextKey!==request.key)pstcClearCachedContext();
206:     if(rearmExpiry)expiryNeedsAuthority=true;
207:     if(refreshPromise&&refreshContextKey===request.key){refreshExpiryRequest.rearm=refreshExpiryRequest.rearm||rearmExpiry;return refreshPromise;}
208:     const expiryRefresh={rearm:rearmExpiry};refreshExpiryRequest=expiryRefresh;
209:     const current=pstcQueueProvider(async()=>{
210:       const fresh=await pstcRefreshNow(request,light===true);
211:       if(fresh&&pstcRequestMatches(request)&&(expiryRefresh.rearm||expiryNeedsAuthority)){pstcResetExpiryAttempts();expiryNeedsAuthority=false;pstcRender();}
212:       return fresh;
213:     });
214:     refreshPromise=current;refreshContextKey=request.key;
215:     const clear=()=>{if(refreshPromise===current){refreshPromise=null;refreshContextKey="";refreshExpiryRequest=null;}};
216:     current.then(clear,clear);return current;
217:   }
```
### lines 619-631
```javascript
619:   function pstcRenderTimer(){
620:     if(pstcExpiryPaused())return;
621:     const timer=pstcField("transferTimerDisplay"),state=view?.state;if(!timer)return;
622:     if(pstcReplayPhase()){timer.textContent="REPLAY";return;}
623:     if(!state||state.phase!=="WINDOW_OPEN"){timer.textContent=state?"00:00":"15:00";return;}
624:     const request=pstcRequestContext();
625:     if(!request||!pstcClockReady(request)){timer.textContent="SYNC";return;}
626:     const now=pstcAuthoritativeNow(request),deadline=Number(state.startedAtEpochMs)+15*60*1000,remaining=Math.max(0,Math.ceil((deadline-now)/1000)),minutes=Math.floor(remaining/60),seconds=remaining%60;timer.textContent=`${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}`;
627:     const revision=Number(view.revision);
628:     if(expiryAttemptContextKey!==request.key||expiryAttemptRevision!==revision){pstcResetExpiryAttempts();expiryAttemptContextKey=request.key;expiryAttemptRevision=revision;}
629:     const retryAllowed=!expiryPermissionDenied&&expiryAttemptCount<EXPIRY_MAX_ATTEMPTS&&(expiryAttemptCount===0||now-expiryAttemptAt>=EXPIRY_RETRY_MS);
630:     if(remaining===0&&!busy&&retryAllowed){expiryAttemptCount+=1;expiryAttemptAt=now;void pstcMutate("advanceExpiredWindow");}
631:   }
```
### lines 917-928
```javascript
917:   // Phoenix B2 (r100, B1's network leg, seed 4181106201): a Prime Pack that could not load (the network went as he tapped I HAVE
918:   // RELEASED HIM) left him on Career Start or the dashboard until he tapped again, while his rival waited on "Not here yet". The
919:   // stop is remembered for this season (primePackStopKey), the button names the Prime Pack (primePackIsNext), and the phone tries
920:   // the same path again by itself once each time the connection comes back (pstcPrimePackOnline). Nothing is read while offline.
921:   async function pstcPrimePackFirst(request){
922:     const netSeq=primePackNetSeq,go=await pstcPrimePackFirstNow(request);
923:     if(go===true||!primePackLoadError){if(primePackStopKey&&primePackStopKey===request?.key)primePackStopKey="";return go;}
924:     primePackStopKey=request?.key||"";
925:     // The connection went and came back while this attempt was failing (its online event found the attempt still running): one try now.
926:     if(netSeq!==primePackNetSeq&&root.navigator?.onLine!==false&&typeof root.setTimeout==="function")root.setTimeout(()=>{pstcPrimePackOnline();},0);
927:     return go;
928:   }
```
### lines 1080-1095
```javascript
1080:   // Fable F2-11: an earlier BACK from the roulette is forgotten first. Fable F2-14: the replay of phases this phone did not see
1081:   // is set before the screen shows, so it never mounts the live phase first. Fable F2-01: the roulette's card and stage come
1082:   // down on every way out, a navigation that fails included.
1083:   async function pstcOpenNow(){if(!pstcSharedMarker())return false;try{root.CareerModeRosterRouletteStep?.forgetHome?.();}catch(_error){}await pstcEnsureDependencies();const request=pstcRequestContext(),result=await pstcRefresh();if(!request||!result||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;if(typeof root.navigateTo!=="function")pstcFail("TRANSFER_NAVIGATION_UNAVAILABLE");if(!await pstcChamberMenFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcSquadFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}const rouletteGo=await pstcRouletteFirst(request);try{root.CareerModeChamberMenStep?.close?.();}catch(_error){}try{root.CareerModeSquadSheetStep?.close?.();}catch(_error){}if(!rouletteGo||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcPrimePackFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}let shown=false;try{pstcPrepareReplay();pstcRender();shown=await root.navigateTo("transferChallenge");}finally{pstcCloseRoulette();}if(shown===false||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;pstcPrepareReplay();pstcRender();return true;}
1084:   async function pstcHandleAction(id){
1085:     if(id==="seasonPrimaryAction")return pstcOpen();
1086:     if(id==="continueFromTransfers"&&pstcReplayPhase())return pstcAdvanceReplay();
1087:     if(pstcReplayPhase())return false;
1088:     if(id==="startTransferTimer"){if(pstcSpinsMissing().length)return false;return pstcMutate("startWindow");}
1089:     if(id==="endTransferTimer")return pstcMutate("requestEndWindow");
1090:     if(id==="completeTransferChallenge"){
1091:       const phase=view?.state?.phase,role=view?.managerRole;if(phase==="GUESS_ENTRY"){const guesses=pstcBuildGuesses(role);if(!await pstcConfirmPartialLock(guesses.length,"guesses"))return false;return pstcMutate("lockGuesses",{guesses});}if(phase==="SIGNING_ENTRY"){const signings=pstcBuildSignings(role,await pstcBlockedNow(pstcRequestContext(),role));if(!await pstcConfirmPartialLock(signings.length,"signings"))return false;return pstcMutate("lockSignings",{signings});}pstcFail("TRANSFER_PHASE_INVALID");
1092:     }
1093:     if(id==="continueFromTransfers"){pstcSetError("Season results are not open yet. Tap REFRESH, then try again.");return false;}
1094:     return false;
1095:   }
```
### lines 1138-1198
```javascript
1138:   async function pstcTick(light=false){
1139:     if(!pstcSharedMarker()||root.document?.visibilityState==="hidden")return;
1140:     const currentKey=pstcCurrentContextKey();if(viewContextKey&&(!currentKey||viewContextKey!==currentKey))pstcClearCachedContext();
1141:     // RS-04 (r87): a COMPLETED view is final, except while this page has neither its verdicts nor a kept copy (a post-lock refresh
1142:     // that failed): then the next check reads it once more, while both managers are still on this screen, instead of the roulette
1143:     // paying a slower read of it next season on one phone only.
1144:     if(view?.state?.phase==="COMPLETED"&&viewContextKey&&currentKey&&viewContextKey===currentKey&&(view.verdicts||pstcKeptVerdicts(view.rivalryId,view.seasonNumber))){pstcDecorateDashboard();return;}
1145:     try{if(!pstcConfirmedShared()||!pstcCareerReady()){await pstcEnsureDependencies();await setupApi.refresh();await careerApi.refresh();}if(pstcConfirmedShared()&&pstcCareerReady()&&!busy){const active=root.document&&root.document.getElementById("transferChallenge");if(active&&!active.classList.contains("hidden")){if(light!==true)pstcScreenFresh();await pstcRefresh(light===true,false);}else if(!view)await pstcRefresh(false,false);else pstcDecorateDashboard();}
1146:       // RT5-FLOW-02: a mark that did not reach the server is written again (one write, no read) while the window is still shut.
1147:       // Once this phone's own roulette is finished or does not apply (rouletteClearedKey, never the partner's mark alone), a
1148:       // partner's mark arriving while his own is missing arms his own one write, unless the server refused it on this page.
1149:       const request=pstcRequestContext();if(request&&rouletteClearedKey===request.key&&!busy&&view&&!view.state&&viewContextKey===request.key&&spinPendingKey!==request.key&&spinRefusedKey!==request.key&&view.managerRole&&pstcSpunRoles().length&&!pstcSpunRoles().includes(view.managerRole))spinPendingKey=request.key;
1150:       if(request&&spinPendingKey===request.key&&!busy&&view&&!view.state)void pstcMarkSpun(request);
1151:     }catch(_error){}
1152:   }
1153:   // Read-only: the fast lane only calls pstcTick (the same provider read as REFRESH), never a write.
1154:   function pstcWaitingKey(){
1155:     if(!view||!view.managerRole||!pstcTransferScreenVisible()||pstcReplayPhase())return "";
1156:     const state=view.state||{phase:"NOT_STARTED"},role=view.managerRole,other=role==="playerOne"?"playerTwo":"playerOne",has=(list,item)=>Array.isArray(list)&&list.includes(item);
1157:     if((state.phase||"NOT_STARTED")==="NOT_STARTED"&&view.setup?.coordinatorRole&&role!==view.setup.coordinatorRole)return `${viewContextKey}|start`;
1158:     if(state.phase==="WINDOW_OPEN"&&has(state.endRequestedRoles,role)&&!has(state.endRequestedRoles,other))return `${viewContextKey}|end`;
1159:     if(state.phase==="GUESS_ENTRY"&&has(state.guessLockedRoles,role))return `${viewContextKey}|guesses`;
1160:     if(state.phase==="SIGNING_ENTRY"&&has(state.signingLockedRoles,role))return `${viewContextKey}|signings`;
1161:     return "";
1162:   }
1163:   function pstcFastPollDue(){const key=pstcWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
1164:   // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
1165:   // the 3 s check below keeps running as the fallback and reads from the listener while it is healthy.
1166:   // r100 read cut B (B4): after the first 3 minutes of waiting on the partner's lock (the fast lane's window), the waiting
1167:   // phone's listener is trusted like the open screen's (a server confirmation every 2 min, not every 30 s). The partner's
1168:   // lock still arrives through the listener at once; a listener that drops or goes to cache is unhealthy at once and the
1169:   // 15 s check reads fresh again. Measured: the 30 s re-confirm was ~2.7 billed reads a minute for as long as the wait lasted.
1170:   function pstcWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(pstcWaitingKey()||pstcLiveScreen()?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`:null)(pstcRequestContext()):null);}catch(_error){path=null;}let relaxed=false;try{relaxed=Boolean(path&&(pstcWaitingKey()?!pstcFastPollDue():pstcLiveScreen()));}catch(_error){relaxed=false;}budget.watchWaitPoint("transfer",path,pstcWaitWake,{relaxed});}
1171:   // r75: the 15 s check of the visible Transfer screen always reads the shared challenge from the server, so a partner's
1172:   // lock still shows within one poll on the screen the manager is looking at; checks from other screens reuse recent reads.
1173:   // r84: the listener also watches while the window, guesses or signings are open on screen (not only after this manager's own
1174:   // move): 15 s fresh reads of this document were ~32 billed reads/min for both phones over a 25-40 minute transfer window.
1175:   // r84 trim: also before the window starts (no challenge yet), the most expensive idle: the coordinator's own START screen
1176:   // re-read the context every 15 s; the listener now watches the (still missing) challenge document instead.
1177:   function pstcLiveScreen(){try{return Boolean(view&&view.managerRole&&pstcTransferScreenVisible()&&!pstcReplayPhase()&&(!view.state||["WINDOW_OPEN","GUESS_ENTRY","SIGNING_ENTRY"].includes(view.state.phase)));}catch(_error){return false;}}
1178:   function pstcScreenFresh(){try{const request=pstcRequestContext();if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)){const path=`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}catch(_error){}}
1179:   function pstcWaitWake(){if(!busy){void pstcTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void pstcTick(true);},400);}
1180:   // r84 trim: like Results and Commit, the 3 s fallback check stands down while the wait listener on this exact challenge is
1181:   // healthy; the listener's delivery wakes pstcTick at once and the 15 s check still runs. Each fallback check re-ran the
1182:   // read-only transaction (challenge, rivalry, session, own role) about 20 times a minute on the waiting phone.
1183:   function pstcWaitHealthy(){const request=pstcRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(request&&live?.watchHealthy&&live.watching===`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`);}
1184:   function pstcFastTick(){pstcWatchWait();if(pstcWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!pstcFastPollDue())return;void pstcTick(true);}
1185:   // Listen during bubbling so selector target handlers normalize the ID before the synchronous draft save.
1186:   // Red team R87-B-04: a second tab of the same signing entry saved a newer draft. This tab takes it over before its next
1187:   // autosave, so a stale form never writes over the newer signings (the browser sends this event only to the other tabs).
1188:   function pstcSigningDraftStorage(event){const role=view?.managerRole,key=role&&pstcSigningDraftKey(role);if(!key||event?.key!==key||!event.newValue)return;if(view?.state?.phase!=="SIGNING_ENTRY"||view.state.signingLockedRoles?.includes(role)||pstcReplayPhase())return;pstcRestoreSigningDraft(role,view.ownInputs||null,true);}
1189:   function pstcSigningDraftChange(event){const target=event?.target,role=view?.managerRole;if(!target?.id||!role||!target.id.startsWith(`${pstcRolePrefix(role)}Signing`))return;if(view?.state?.phase==="SIGNING_ENTRY"&&!view.state.signingLockedRoles?.includes(role)){pstcTapClear("lockSignings",pstcRequestContext(),role);pstcSaveSigningDraft(role);}}
1190:   function pstcTimerTick(){if(!pstcSharedMarker()||pstcReplayPhase()||pstcExpiryPaused())return;const active=root.document&&root.document.getElementById("transferChallenge");if(active&&!active.classList.contains("hidden"))pstcRenderTimer();}
1191:   function pstcVisibilityChange(){
1192:     if(!pstcSharedMarker())return;
1193:     if(root.document?.visibilityState==="hidden"){if(view?.state?.phase==="WINDOW_OPEN")expiryNeedsAuthority=true;return;}
1194:     if(view?.state?.phase!=="WINDOW_OPEN"||pstcReplayPhase()){expiryNeedsAuthority=false;void pstcTick();return;}
1195:     // Keep the shared deadline; refresh its clock and authority before expiry may act again.
1196:     pstcClearClock();expiryNeedsAuthority=true;pstcScreenFresh();void pstcRefresh().catch(()=>{});
1197:   }
1198:   function pstcInstall(){if(installed)return true;installed=true;if(typeof root.addEventListener==="function"){root.addEventListener("offline",()=>{primePackNetSeq+=1;});root.addEventListener("online",()=>{primePackNetSeq+=1;pstcPrimePackOnline();});}if(root.document?.addEventListener)root.document.addEventListener("visibilitychange",()=>{if(primePackOnlineHeld&&root.document.visibilityState!=="hidden")pstcPrimePackOnline();});if(root.document){root.document.addEventListener("click",pstcCapture,true);root.document.addEventListener("change",pstcGuessTypeChange,true);root.document.addEventListener("transfer-player-pick",pstcPlayerPick);root.document.addEventListener("focusin",pstcPlayerFocus);root.document.addEventListener("input",pstcSigningDraftChange);root.document.addEventListener("change",pstcSigningDraftChange);if(typeof root.addEventListener==="function")root.addEventListener("storage",pstcSigningDraftStorage);root.document.addEventListener("input",pstcGuessDraftChange,true);root.document.addEventListener("change",pstcGuessDraftChange,true);root.document.addEventListener("visibilitychange",pstcVisibilityChange);}root.addEventListener?.("online",pstcVisibilityChange);root.addEventListener?.("career-mode-shared-season-cursor-change",()=>{pstcClearCachedContext();void pstcTick();});if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>void pstcTick(),POLL_MS);timerLoop=root.setInterval(pstcTimerTick,TIMER_MS);root.setInterval(pstcFastTick,FAST_POLL_MS);}if(pstcSharedMarker())void pstcTick();return true;}
```

## FILE: js/sharedTransferChallenge.js (228 lines in total)
### lines 9-11
```javascript
9:   const WINDOW_MS=15*60*1000;
10:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
11:   const PHASES=Object.freeze(["WINDOW_OPEN","GUESS_ENTRY","SIGNING_ENTRY","COMPLETED"]);
```
### lines 110-135
```javascript
110:   async function stcVerifyState(value,leagueIds,nationalityIds,cryptoImpl){
111:     stcExact(value,STATE_KEYS,"TRANSFER_STATE_INVALID");
112:     const state=stcClone(value),hash=state.contentHash;delete state.contentHash;
113:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||!Number.isInteger(value.seasonNumber)||value.seasonNumber<1||!ROLES.includes(value.coordinatorRole)||!PHASES.includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||!HASH.test(hash))stcFail("TRANSFER_STATE_INVALID");
114:     stcEpoch(value.startedAtEpochMs);
115:     if(value.endedAtEpochMs!==null)stcEpoch(value.endedAtEpochMs);
116:     stcRoleList(value.endRequestedRoles,"TRANSFER_STATE_INVALID");stcRoleList(value.guessLockedRoles,"TRANSFER_STATE_INVALID");stcRoleList(value.signingLockedRoles,"TRANSFER_STATE_INVALID");
117:     stcInputs(value.inputs);
118:     if(!Array.isArray(value.receipts)||value.receipts.length!==value.revision)stcFail("TRANSFER_STATE_INVALID");
119:     value.receipts.forEach(stcReceipt);
120:     if(new Set(value.receipts.map(receipt=>receipt.operationId)).size!==value.receipts.length)stcFail("TRANSFER_STATE_INVALID");
121:     if(value.receipts.some((receipt,index)=>receipt.baseRevision!==index))stcFail("TRANSFER_STATE_INVALID");
122:     for(const role of ROLES){
123:       const roleInput=value.inputs[role];
124:       if(roleInput.guesses!==null)stcNormalizeGuesses(roleInput.guesses,leagueIds,nationalityIds);
125:       if(roleInput.signings!==null)stcNormalizeSignings(roleInput.signings,leagueIds,nationalityIds);
126:       if(value.guessLockedRoles.includes(role)!==(roleInput.guesses!==null))stcFail("TRANSFER_STATE_INVALID");
127:       if(value.signingLockedRoles.includes(role)!==(roleInput.signings!==null))stcFail("TRANSFER_STATE_INVALID");
128:     }
129:     if(value.phase==="WINDOW_OPEN"&&(value.guessLockedRoles.length||value.signingLockedRoles.length||value.endedAtEpochMs!==null))stcFail("TRANSFER_STATE_INVALID");
130:     if(value.phase==="GUESS_ENTRY"&&(value.signingLockedRoles.length||value.endedAtEpochMs===null))stcFail("TRANSFER_STATE_INVALID");
131:     if(value.phase==="SIGNING_ENTRY"&&(value.guessLockedRoles.length!==2||value.signingLockedRoles.length>1||value.endedAtEpochMs===null))stcFail("TRANSFER_STATE_INVALID");
132:     if(value.phase==="COMPLETED"&&(value.guessLockedRoles.length!==2||value.signingLockedRoles.length!==2||value.endedAtEpochMs===null))stcFail("TRANSFER_STATE_INVALID");
133:     if(await stcHash(state,cryptoImpl)!==hash)stcFail("TRANSFER_STATE_HASH_MISMATCH");
134:     return stcFreeze(stcClone(value));
135:   }
```
### lines 160-212
```javascript
160:     async function stcApply({state=null,setup,careerStart,seasonNumber,actorRole,command,nowEpochMs}){
161:       const confirmed=stcConfirmedSetup(setup);stcCareerReady(careerStart);const role=stcRole(actorRole),now=stcEpoch(nowEpochMs),cmd=stcCommand(command,leagues,nationalities);
162:       if(!Number.isInteger(seasonNumber)||seasonNumber<1||seasonNumber>confirmed.totalSeasons)stcFail("TRANSFER_SEASON_INVALID");
163:       const current=state?await stcVerifyProtocolState(state):null;
164:       if(current&&current.seasonNumber!==seasonNumber)stcFail("TRANSFER_SEASON_MISMATCH");
165:       if(current&&current.coordinatorRole!==confirmed.coordinatorRole)stcFail("TRANSFER_COORDINATOR_MISMATCH");
166:       const commandHash=await stcHash({actorRole:role,...cmd},cryptoImpl);
167:       if(current){
168:         const prior=current.receipts.find(receipt=>receipt.operationId===cmd.operationId);
169:         if(prior){
170:           if(prior.actorRole!==role||prior.baseRevision!==cmd.baseRevision||prior.type!==cmd.type||prior.commandHash!==commandHash)stcFail("TRANSFER_IDEMPOTENCY_CONFLICT");
171:           return stcFreeze({ok:true,idempotent:true,state:current});
172:         }
173:       }
174:       const revision=current?current.revision:0;
175:       if(cmd.baseRevision!==revision)stcFail("TRANSFER_STALE_BASE_REVISION");
176:       if(!current&&cmd.type!=="start-window")stcFail("TRANSFER_NOT_STARTED");
177:       if(current&&cmd.type==="start-window")stcFail("TRANSFER_ALREADY_STARTED");
178:       if(current&&current.phase==="COMPLETED")stcFail("TRANSFER_ALREADY_COMPLETED");
179:       let core=current?stcClone(current):{
180:         schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber,coordinatorRole:confirmed.coordinatorRole,
181:         phase:"WINDOW_OPEN",revision:0,startedAtEpochMs:now,endedAtEpochMs:null,endRequestedRoles:[],guessLockedRoles:[],signingLockedRoles:[],
182:         inputs:{playerOne:{guesses:null,signings:null},playerTwo:{guesses:null,signings:null}},receipts:[]
183:       };
184:       delete core.contentHash;
185:       if(cmd.type==="start-window"){
186:         if(role!==confirmed.coordinatorRole)stcFail("TRANSFER_COORDINATOR_REQUIRED");
187:         core.startedAtEpochMs=now;
188:       }else if(cmd.type==="request-end-window"){
189:         if(core.phase!=="WINDOW_OPEN")stcFail("TRANSFER_PHASE_INVALID");
190:         if(core.endRequestedRoles.includes(role))stcFail("TRANSFER_END_ALREADY_REQUESTED");
191:         core.endRequestedRoles.push(role);
192:         if(core.endRequestedRoles.length===2){core.phase="GUESS_ENTRY";core.endedAtEpochMs=now;}
193:       }else if(cmd.type==="advance-expired-window"){
194:         if(core.phase!=="WINDOW_OPEN")stcFail("TRANSFER_PHASE_INVALID");
195:         if(now<core.startedAtEpochMs+WINDOW_MS)stcFail("TRANSFER_WINDOW_STILL_OPEN");
196:         core.phase="GUESS_ENTRY";core.endedAtEpochMs=now;
197:       }else if(cmd.type==="lock-guesses"){
198:         if(core.phase!=="GUESS_ENTRY")stcFail("TRANSFER_PHASE_INVALID");
199:         if(core.guessLockedRoles.includes(role))stcFail("TRANSFER_GUESSES_ALREADY_LOCKED");
200:         core.inputs[role].guesses=cmd.guesses;core.guessLockedRoles.push(role);
201:         if(core.guessLockedRoles.length===2)core.phase="SIGNING_ENTRY";
202:       }else if(cmd.type==="lock-signings"){
203:         if(core.phase!=="SIGNING_ENTRY")stcFail("TRANSFER_PHASE_INVALID");
204:         if(core.signingLockedRoles.includes(role))stcFail("TRANSFER_SIGNINGS_ALREADY_LOCKED");
205:         core.inputs[role].signings=cmd.signings;core.signingLockedRoles.push(role);
206:         if(core.signingLockedRoles.length===2)core.phase="COMPLETED";
207:       }
208:       core.receipts.push({operationId:cmd.operationId,baseRevision:revision,actorRole:role,type:cmd.type,commandHash});
209:       core.revision=revision+1;
210:       const next=await stcSeal(core);await stcVerifyProtocolState(next);
211:       return stcFreeze({ok:true,idempotent:false,state:next});
212:     }
```

## FILE: js/sparkSharedTransferChallenge.js (302 lines in total)
### lines 130-143
```javascript
130:   function stspPublicState(value,rivalryId,seasonNumber,setup){
131:     if(!value||stspIsPreWindow(value))return null;stspExact(value,PUBLIC_KEYS);
132:     if(value.schemaVersion!==1||value.objectType!=="sharedTransferChallenge"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.runtimeRevision!==protocol.runtimeRevision||value.coordinatorRole!==setup.coordinatorRole||!protocol.phases.includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>7)stspFail("TRANSFER_PROVIDER_STATE_INVALID");
133:     const startedAtEpochMs=stspTimestampMillis(value.startedAt),endedAtEpochMs=value.endedAt===null?null:stspTimestampMillis(value.endedAt);if(!Number.isFinite(startedAtEpochMs)||(value.endedAt!==null&&!Number.isFinite(endedAtEpochMs)))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
134:     stspRoleList(value.endRequestedRoles);stspRoleList(value.guessLockedRoles);stspRoleList(value.signingLockedRoles);
135:     for(const key of ["operationIds","operationTypes","operationHashes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==value.revision)stspFail("TRANSFER_PROVIDER_STATE_INVALID");}
136:     if(new Set(value.operationIds).size!==value.operationIds.length||value.operationIds.some(id=>!OPERATION.test(id))||value.operationTypes.some(type=>!COMMAND_TYPES.includes(type))||value.operationHashes.some(hash=>!HASH.test(hash))||value.baseRevisions.some((base,index)=>base!==index)||value.actorRoles.some(role=>!ROLES.includes(role)))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
137:     if(value.phase==="WINDOW_OPEN"&&(value.endedAt!==null||value.guessLockedRoles.length||value.signingLockedRoles.length))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
138:     if(value.phase==="GUESS_ENTRY"&&(value.endedAt===null||value.signingLockedRoles.length))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
139:     if(value.phase==="SIGNING_ENTRY"&&(value.endedAt===null||value.guessLockedRoles.length!==2||value.signingLockedRoles.length>1))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
140:     if(value.phase==="COMPLETED"&&(value.endedAt===null||value.guessLockedRoles.length!==2||value.signingLockedRoles.length!==2))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
141:     if(!/^session_[0-9a-f]{64}$/.test(value.activeSessionId||"")||!/^device_[0-9a-f]{32}$/.test(value.updatedByDeviceId||""))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
142:     return stspFreeze({seasonNumber,coordinatorRole:value.coordinatorRole,phase:value.phase,revision:value.revision,startedAtEpochMs,endedAtEpochMs,endRequestedRoles:[...value.endRequestedRoles],guessLockedRoles:[...value.guessLockedRoles],signingLockedRoles:[...value.signingLockedRoles],operationIds:[...value.operationIds],operationTypes:[...value.operationTypes],operationHashes:[...value.operationHashes],baseRevisions:[...value.baseRevisions],actorRoles:[...value.actorRoles]});
143:   }
```
### lines 198-235
```javascript
198:   async function stspMutate(options,type,payload){
199:     try{
200:       stspValidateSdk(options);const operationId=stspNormalizeOperationId(options.operationId),baseRevision=Number(options.baseRevision);if(!Number.isInteger(baseRevision)||baseRevision<0||baseRevision>7)stspFail("TRANSFER_COMMAND_INVALID");const cryptoImpl=options.cryptoImpl||root.crypto;
201:       return await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{
202:         const ctx=await stspContext(options,transaction),current=ctx.state,revision=current?current.revision:0;let normalizedPayload={};
203:         if(type==="lock-guesses")normalizedPayload={guesses:stspNormalizeGuesses(payload.guesses,ctx.catalog)};else if(type==="lock-signings")normalizedPayload={signings:stspNormalizeSignings(payload.signings,ctx.catalog)};
204:         // JOB-1051: a lock's hash commits to the private payload AND a fresh random salt that only the actor's own private role document holds.
205:         // The rival can read the public ledger but not the role document before COMPLETED, so it cannot brute-force the small guess space.
206:         const privateType=type==="lock-guesses"||type==="lock-signings",saltKey=type==="lock-guesses"?"guessSalt":"signingSalt";
207:         const commit=salt=>stspHash({actorRole:ctx.role,type,operationId,baseRevision,...normalizedPayload,...(salt?{salt}:{})},cryptoImpl);
208:         if(current){const index=current.operationIds.indexOf(operationId);if(index>=0){
209:           // Replays recompute with the salt already stored in the actor's own document; a role document without a salt (written by r66) uses the old unsalted payload hash.
210:           const storedSalt=privateType&&ctx.own?ctx.own[saltKey]:null;
211:           if(current.operationTypes[index]!==type||current.operationHashes[index]!==await commit(storedSalt)||current.baseRevisions[index]!==baseRevision||current.actorRoles[index]!==ctx.role)stspFail("TRANSFER_IDEMPOTENCY_CONFLICT");return stspFreeze({ok:true,status:"accepted",replayed:true,revision:current.revision,state:stspClone(current),managerRole:ctx.role,seasonNumber:ctx.seasonNumber,needsRefresh:current.phase==="COMPLETED"});}}
212:         const salt=privateType?stspNewSalt(cryptoImpl):null,operationHash=await commit(salt);
213:         if(baseRevision!==revision)stspFail("TRANSFER_STALE_BASE_REVISION");if(!current&&type!=="start-window")stspFail("TRANSFER_NOT_STARTED");if(current&&type==="start-window")stspFail("TRANSFER_ALREADY_STARTED");if(current&&current.phase==="COMPLETED")stspFail("TRANSFER_ALREADY_COMPLETED");
214:         let next=current?stspClone(current):{seasonNumber:ctx.seasonNumber,coordinatorRole:ctx.setup.coordinatorRole,phase:"WINDOW_OPEN",revision:0,startedAtEpochMs:ctx.now,endedAtEpochMs:null,endRequestedRoles:[],guessLockedRoles:[],signingLockedRoles:[],operationIds:[],operationTypes:[],operationHashes:[],baseRevisions:[],actorRoles:[]};
215:         let own=ctx.own?stspClone(ctx.own):{guesses:null,signings:null,guessLockedAtEpochMs:null,signingLockedAtEpochMs:null,guessSalt:null,signingSalt:null};let writePrivate=false;
216:         if(type==="start-window"){if(ctx.role!==ctx.setup.coordinatorRole)stspFail("TRANSFER_COORDINATOR_REQUIRED");
217:           // RT5-FLOW-02: START needs both marks whenever this Showdown is roulette-eligible (decided here from the Setup ledger
218:           // this transaction already read, the same rule as the UI and the roulette step: no caller opt-in), and whenever any
219:           // mark exists. A Setup with no readable confirm time has no marks and passes.
220:           const spun=ctx.spunRoles||[];if((spun.length||stspRouletteEligible(stspTimestampMillis(ctx.setup.updatedAt)))&&!ROLES.every(role=>spun.includes(role)))stspFail("TRANSFER_ROULETTE_PENDING");
221:           next.startedAtEpochMs=ctx.now;}
222:         else if(type==="request-end-window"){if(next.phase!=="WINDOW_OPEN")stspFail("TRANSFER_PHASE_INVALID");if(next.endRequestedRoles.includes(ctx.role))stspFail("TRANSFER_END_ALREADY_REQUESTED");next.endRequestedRoles.push(ctx.role);if(next.endRequestedRoles.length===2){next.phase="GUESS_ENTRY";next.endedAtEpochMs=ctx.now;}}
223:         else if(type==="advance-expired-window"){if(next.phase!=="WINDOW_OPEN")stspFail("TRANSFER_PHASE_INVALID");if(ctx.now<next.startedAtEpochMs+protocol.windowMs)stspFail("TRANSFER_WINDOW_STILL_OPEN");next.phase="GUESS_ENTRY";next.endedAtEpochMs=ctx.now;}
224:         else if(type==="lock-guesses"){if(next.phase!=="GUESS_ENTRY")stspFail("TRANSFER_PHASE_INVALID");if(next.guessLockedRoles.includes(ctx.role)||own.guesses!==null)stspFail("TRANSFER_GUESSES_ALREADY_LOCKED");own.guesses=normalizedPayload.guesses;own.guessSalt=salt;next.guessLockedRoles.push(ctx.role);if(next.guessLockedRoles.length===2)next.phase="SIGNING_ENTRY";writePrivate=true;}
225:         else if(type==="lock-signings"){if(next.phase!=="SIGNING_ENTRY")stspFail("TRANSFER_PHASE_INVALID");if(!next.guessLockedRoles.includes(ctx.role)||!own.guesses)stspFail("TRANSFER_GUESSES_REQUIRED");if(next.signingLockedRoles.includes(ctx.role)||own.signings!==null)stspFail("TRANSFER_SIGNINGS_ALREADY_LOCKED");own.signings=normalizedPayload.signings;own.signingSalt=salt;next.signingLockedRoles.push(ctx.role);if(next.signingLockedRoles.length===2)next.phase="COMPLETED";writePrivate=true;}
226:         else stspFail("TRANSFER_COMMAND_INVALID");
227:         next.operationIds.push(operationId);next.operationTypes.push(type);next.operationHashes.push(operationHash);next.baseRevisions.push(revision);next.actorRoles.push(ctx.role);next.revision=revision+1;
228:         const serverNow=stspServerTimestamp(ctx.sdk);transaction.set(ctx.refs.public,stspPublicLedger(next,ctx,serverNow,type));if(writePrivate)transaction.set(ctx.refs.own,stspPrivateLedger(own,ctx,ctx.role,serverNow,type));
229:         // F2-02: START from a document holding both marks keeps them: one durable record, an exact copy (the Rules compare it with
230:         // the marks being replaced), so later seasons replay each saved shot instead of recomputing it.
231:         if(type==="start-window"&&ctx.spinMarks&&ROLES.every(role=>ctx.spinMarks[role]!==null))transaction.set(ctx.refs.roulette,{schemaVersion:1,objectType:"sharedTransferRouletteSpins",rivalryId:ctx.rivalryId,seasonNumber:ctx.seasonNumber,spins:stspClone(ctx.publicValue.spins)});
232:         return stspFreeze({ok:true,status:"accepted",replayed:false,revision:next.revision,state:stspClone(next),managerRole:ctx.role,seasonNumber:ctx.seasonNumber,needsRefresh:type==="start-window"||next.phase==="COMPLETED"});
233:       });
234:     }catch(error){return stspResultError(error);}
235:   }
```

## FILE: firestore.transfer-challenge-production.fragment.rules (475 lines in total)
### lines 54-87
```
54:     // R93-08 (Rules budget sweep): START is the costliest ledger write of a season (~975 of the 1,000 expressions for one
55:     // document, from the two roulette marks). This shape is checked only at START (ssjrTransferValidCreate), where the
56:     // ledger is revision 1 with one operation, WINDOW_OPEN, started now, not ended, and every role list empty. Those exact
57:     // values are tested once here instead of a general range check (revision 1..7, any of four phases, a timestamp or null,
58:     // a valid role list) followed by the exact value in ssjrTransferValidCreate. Same documents pass and fail.
59:     function ssjrTransferPublicShape(root, rivalryId, transferId) {
60:       let setup = ssjrTransferSetup(rivalryId);
61:       return ssjrTransferPublicExactKeys(root)
62:         && root.schemaVersion == 1
63:         && root.objectType == 'sharedTransferChallenge'
64:         && root.rivalryId == rivalryId
65:         && ssjrTransferSeasonMatches(transferId, root.seasonNumber)
66:         && ssjrTransferPrerequisites(rivalryId, root.seasonNumber)
67:         && root.runtimeRevision == '1.9.1-r8'
68:         && root.coordinatorRole == setup.coordinatorRole
69:         && root.revision == 1
70:         && root.startedAt == request.time
71:         && root.endedAt == null
72:         && root.endRequestedRoles == []
73:         && root.guessLockedRoles == []
74:         && root.signingLockedRoles == []
75:         && root.operationIds is list
76:         && root.operationTypes is list
77:         && root.operationHashes is list
78:         && root.baseRevisions is list
79:         && root.actorRoles is list
80:         && root.operationIds.size() == 1
81:         && root.operationTypes.size() == 1
82:         && root.operationHashes.size() == 1
83:         && root.baseRevisions.size() == 1
84:         && root.actorRoles.size() == 1
85:         && root.updatedAt == request.time
86:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
87:     }
```
### lines 120-141
```
120:     function ssjrTransferEndRequestTransition(before, after, actorRole) {
121:       let priorSize = before.endRequestedRoles.size();
122:       return before.phase == 'WINDOW_OPEN'
123:         && priorSize <= 1
124:         && !(actorRole in before.endRequestedRoles)
125:         && after.endRequestedRoles == before.endRequestedRoles.concat([actorRole])
126:         && after.guessLockedRoles == before.guessLockedRoles
127:         && after.signingLockedRoles == before.signingLockedRoles
128:         && (
129:           (priorSize == 0 && after.phase == 'WINDOW_OPEN' && after.endedAt == null)
130:           || (priorSize == 1 && after.phase == 'GUESS_ENTRY' && after.endedAt == request.time)
131:         );
132:     }
133:     function ssjrTransferExpiryTransition(before, after) {
134:       return before.phase == 'WINDOW_OPEN'
135:         && request.time >= before.startedAt + duration.value(15, 'm')
136:         && after.phase == 'GUESS_ENTRY'
137:         && after.endedAt == request.time
138:         && after.endRequestedRoles == before.endRequestedRoles
139:         && after.guessLockedRoles == before.guessLockedRoles
140:         && after.signingLockedRoles == before.signingLockedRoles;
141:     }
```
### lines 190-216
```
190:     // Updates preserve the secured creation envelope and validate only the append-only transition delta.
191:     function ssjrTransferValidLedgerUpdate(rivalryId, transferId) {
192:       let before = resource.data;
193:       let after = request.resource.data;
194:       let i = before.revision;
195:       let type = after.operationTypes[i];
196:       let role = ssjrActorRole(rivalryId);
197:       return ssjrTransferPublicExactKeys(after)
198:         && after.schemaVersion == before.schemaVersion
199:         && after.objectType == before.objectType
200:         && after.rivalryId == before.rivalryId
201:         && after.seasonNumber == before.seasonNumber
202:         && after.runtimeRevision == before.runtimeRevision
203:         && after.coordinatorRole == before.coordinatorRole
204:         && after.startedAt == before.startedAt
205:         && after.revision == before.revision + 1
206:         && after.updatedAt == request.time
207:         && ssjrWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId)
208:         && ssjrTransferPublicPrefixPreserved(before, after)
209:         && ssjrTransferNewOperationValid(before, after)
210:         && (
211:           (type == 'request-end-window' && ssjrTransferEndRequestTransition(before, after, role))
212:           || (type == 'advance-expired-window' && ssjrTransferExpiryTransition(before, after))
213:           || (type == 'lock-guesses' && ssjrTransferGuessLockTransition(rivalryId, transferId, before, after, role))
214:           || (type == 'lock-signings' && ssjrTransferSigningLockTransition(rivalryId, transferId, before, after, role))
215:         );
216:     }
```

(End of packet G3. Answer with the report only.)

# Fable 5.2 red-team job FR6: Transfer War and Squad lock races: one window, private until reveal, locks land once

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
Transfer War each season: a shared 15-minute window on the server clock, then each manager's private guesses (LOCK MY GUESSES) and signings (LOCK MY SIGNINGS), then the verdicts. Squad Management locks each manager's squad twice a season ("pre" after Chamber Men, which is his RRR board; "post" after the Transfer War), one create-only document per manager per stage. A player shot in this season's RRR (guessed) never joins a board and can NOT be signed again; the Special Player never comes from the manager's own club.
What 3.0 changed here:
- **Read cut B (#1611):** a manager's private Transfer War document, once it holds both locks, is treated as immutable and its copy is kept (`fsbImmutable`); after the first 3 minutes of waiting on the partner's lock, the waiting phone trusts a healthy listener (a server confirmation every 2 minutes, not every 30 s). A listener that drops or serves cache is unhealthy at once and the 15 s check reads fresh again.
- **W2 (#1590)** counts his own locked guesses/signings as seen on a fresh phone (no replay); **W3 (#1592)** resends a lock tap once after a reload, only in the same phase with his lock still open; **#1626** retries by itself when the connection comes back; **W8 (#1588)** bridges the Squad rival-lock listener (`sqsWatch`) with server reads while it serves cached copies.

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
- Then one block per finding: ID (FR6-01, FR6-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Locks land once.** Can LOCK MY GUESSES or LOCK MY SIGNINGS land twice, never land, or land in the wrong phase: a double tap, the W3 resend after a reload, the #1626 automatic retry, both managers locking at the same instant, a lock sent as the window expires, a phone clock minutes off? Can a server refusal (late or out of phase) leave a phone stuck with no way forward, or show success that did not happen?
2. **Cut B stale copies.** Can the kept copy of a private role document (`fsbImmutable`), or the trusted listener after 3 minutes, make a phone keep showing WAITING after the partner's lock landed, or show the partner's verdicts / the next phase from a stale copy? Is the "never changes again" claim true for every normal write path in the Rules fragment below?
3. **Privacy.** Can either manager's private guesses or signings be shown, read or inferred by the other before the game reveals them (verdict rows, outcome cards, drafts in storage, a fresh phone's replay, the squad board), in normal play?
4. **Blocked players.** Can a player shot in this season's RRR, or one already signed, be signed again? Can namesakes (two players with the same name) block or admit the wrong man? Can the Special Player come from the manager's own club, or appear on a squad board?
5. **Squad locks.** Can a "pre" or "post" squad lock be written twice, never be written, or be built from the wrong season or pool (11 starters + 4 bench from his own club, the shot player out, kept signings in)? Can the W8 bridge (`sqsWatch`) step backwards, read without end, or leave Nik on "Squad locked" for good after Daniel locked? Do the Rules refuse any normal lock?

## Known (do not report)
- The 15-minute clock is the server clock; a phone with a wrong clock is measured again (W7).
- The verdicts show once on a fresh phone, by design (W2).
- Squads may shrink to 14 by season 10 when a club runs out, by design.
- Prime Pack and Chamber Men have their own packets; look and layout are out of scope.
- Old saves, older builds and mixed versions are out of scope (pre-launch).

## Files

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 98-118
```javascript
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
### lines 242-242
```javascript
242:   function pstcErrorText(error,fallback){const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);if(quota)return quota;if(error&&error.repeatedRefusal===true)return PSTC_REFUSED_TEXT;const code=String(error?.code||""),message=String(error?.message||"");if(error&&error.plain===true&&message)return message;if(error&&error.providerResult!==true&&message&&message!==code&&!/\b\w+(?:[-_/]\w+)+\b|[(){}]|undefined|null/.test(message))return message;if(PLAIN_PROVIDER_CODES[code])return PLAIN_PROVIDER_CODES[code];if(/unavailable|deadline|offline|network|aborted/i.test(code))return PSTC_CONNECTION_TEXT;if(/permission/i.test(code))return PSTC_SESSION_TEXT;/* r87: never a raw code on screen */return fallback;}
```
### lines 271-326
```javascript
271:   async function pstcMutate(method,payload={},{resend=false}={}){
272:     const request=pstcRequestContext();if(!request||busy||pstcReplayPhase()||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;if(!resend)pstcTapNote(method,request,payload);const tapRole=view?.managerRole;busy=true;pstcSetError("");pstcRender();
273:     try{
274:       return await pstcQueueProvider(async()=>{
275:         for(let attempt=0;;attempt+=1){
276:           if(!pstcRequestMatches(request)||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;
277:           const ctx=await pstcProviderOptions(request,false,method==="advanceExpiredWindow");if(!ctx||!pstcRequestMatches(request,ctx)||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;
278:           const current=pstcResultError(await provider.read(ctx.options),"The Transfer War did not refresh. Try again.");if(!pstcRequestMatches(request,ctx))return false;
279:           if(method==="advanceExpiredWindow"&&pstcExpiryPaused())return false;
280:           if(pstcTapScope(method,request,tapRole)&&pstcOutcomeShown(method,current))pstcTapClear(method,request,tapRole);
281:           if(attempt>0&&pstcOutcomeShown(method,current)){if(pstcBindView(current,ctx,request)){pstcSetError("");if(pstcTransferScreenVisible())pstcPrepareReplay();pstcRender();pstcDecorateDashboard();}return true;}
282:           const options={...ctx.options,nowEpochMs:pstcAuthoritativeNow(request),operationId:pstcRandomOperationId(),baseRevision:Number(current.revision||0),...payload};
283:           let result;
284:           try{result=pstcResultError(await provider[method](options),"The Transfer War update was rejected.");}
285:           catch(error){
286:             if(attempt>0&&/permission/i.test(String(error&&error.code||"")))throw pstcRepeatedRefusal(error);
287:             if(!PSTC_RACE_CODES.includes(error&&error.code)||attempt>0)throw error;
288:             if(method==="advanceExpiredWindow"){try{if(!pstcExpiryPaused())await pstcRefreshNow(request,false,true);}catch(_refreshError){}pstcExpiryPermissionRefused(error,request);return true;}
289:             continue;
290:           }
291:           pstcTapClear(method,request,tapRole);
292:           if(!pstcRequestMatches(request,ctx))return true;
293:           // F2-08 (Fable job 2): the write result carries the public state only. Keep this manager's own inputs (the read at the
294:           // top plus what was just locked) so the sealed rows stay on screen, and the rival's as last read.
295:           if(!pstcBindView(pstcLockedView(result,current,method,payload),ctx,request))return true;if(method==="lockSignings")pstcClearSigningDraft(view.managerRole);if(method==="lockGuesses")pstcClearGuessDraft(view.managerRole);pstcSetError("");
296:           if(result.needsRefresh||result.state?.phase==="COMPLETED"){
297:             // F2-08: the lock is saved. A failed follow-up read is not an error and never shows an empty verdict screen or "did
298:             // it save?": the screen says saved, loading verdicts, and reads again by itself.
299:             if(method==="lockSignings"||method==="lockGuesses")pstcSavedPending(request);
300:             try{await pstcRefreshNow(request);}catch(_error){if(pstcSavedPendingFor(request)){pstcRender();pstcDecorateDashboard();pstcSavedRetry(request);}else throw _error;}
301:           }else{if(pstcTransferScreenVisible())pstcPrepareReplay();pstcRender();pstcDecorateDashboard();}
302:           return true;
303:         }
304:       });
305:     }catch(error){if(method==="advanceExpiredWindow")pstcExpiryPermissionRefused(error,request);if(pstcRequestMatches(request)){pstcSetError(pstcErrorText(error,"The Transfer War did not update. Try again."));pstcReport("Could not update the Transfer War",error);}return false;}
306:     // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
307:     finally{if(PSTC_TAP_STEP[method])pstcTapClear(method,request,tapRole);busy=false;if(pstcRequestMatches(request))pstcRender();}
308:   }
309:   // ---- F2-08: a lock that is saved while its verdicts are still loading ----
310:   let savedPendingKey="",savedRetryTimer=null,savedRetryCount=0;
311:   const SAVED_RETRY_MS=Object.freeze([1500,4000,8000,15000]);
312:   function pstcLockedView(result,current,method,payload){
313:     const own=current&&current.ownInputs?{guesses:current.ownInputs.guesses??null,signings:current.ownInputs.signings??null}:{guesses:null,signings:null};
314:     if(method==="lockGuesses"&&Array.isArray(payload?.guesses))own.guesses=JSON.parse(JSON.stringify(payload.guesses));
315:     if(method==="lockSignings"&&Array.isArray(payload?.signings))own.signings=JSON.parse(JSON.stringify(payload.signings));
316:     return {...result,ownInputs:own,opponentInputs:current?.opponentInputs||null,verdicts:null,spinMarks:null,spunRoles:null};
317:   }
318:   function pstcSavedPending(request){savedPendingKey=request.key;savedRetryCount=0;}
319:   function pstcSavedPendingFor(request){return Boolean(request&&savedPendingKey===request.key&&view&&viewContextKey===request.key&&!view.verdicts);}
320:   function pstcSavedClear(key){if(!key||savedPendingKey===key){savedPendingKey="";savedRetryCount=0;if(savedRetryTimer){root.clearTimeout?.(savedRetryTimer);savedRetryTimer=null;}}}
321:   function pstcSavedRetry(request){
322:     if(savedRetryTimer||typeof root.setTimeout!=="function")return;
323:     const wait=SAVED_RETRY_MS[Math.min(savedRetryCount,SAVED_RETRY_MS.length-1)];savedRetryCount+=1;
324:     savedRetryTimer=root.setTimeout(()=>{savedRetryTimer=null;if(!pstcSavedPendingFor(request)||!pstcRequestMatches(request))return;
325:       pstcRefresh(false,false).then(fresh=>{if(!fresh&&pstcSavedPendingFor(request))pstcSavedRetry(request);},()=>{if(pstcSavedPendingFor(request))pstcSavedRetry(request);});},wait);
326:   }
```
### lines 340-347
```javascript
340:   function pstcClearRole(role){
341:     const signing=pstcRolePrefix(role),guess=pstcGuessPrefix(role);
342:     for(let i=1;i<=3;i+=1){
343:       const name=pstcField(`${signing}Signing${i}Name`),overall=pstcField(`${signing}Signing${i}Overall`),position=pstcField(`${signing}Signing${i}Position`),league=pstcField(`${signing}Signing${i}League`),nationality=pstcField(`${signing}Signing${i}Nationality`),type=pstcField(`${guess}Guess${i}Type`),value=pstcField(`${guess}Guess${i}Value`);
344:       if(name){name.value="";delete name.dataset.playerId;}if(overall)overall.value="";if(position)position.value="";pstcSetSelector(league,"league","");pstcSetSelector(nationality,"nationality","");if(type)type.value="";if(value){value.value="";delete value.dataset.canonicalId;delete value.dataset.canonicalLabel;value.disabled=true;}
345:     }
346:   }
347:   function pstcResetForContext(key,role){const guessRef=pstcGuessDraftRef(role);if(guessDraftRef&&guessRef&&!pstcSameGuessDraftRef(guessDraftRef,guessRef))pstcRemoveGuessDraft(guessDraftRef);if(guessRef)guessDraftRef=guessRef;const draftKey=pstcSigningDraftKey(role);if(signingDraftKey&&draftKey&&signingDraftKey!==draftKey)pstcRemoveSigningDraft(signingDraftKey);if(draftKey)signingDraftKey=draftKey;if(openedKey===key)return;openedKey=key;for(const prefix of ["p1","p2"])for(let i=1;i<=3;i+=1){const name=pstcField(`${prefix}Signing${i}Name`);if(name&&typeof name.setAttribute==="function")name.setAttribute("maxlength","80");}pstcResetExpiryAttempts();pstcClearRole("playerOne");pstcClearRole("playerTwo");pstcSetError("");}
```
### lines 357-508
```javascript
357:   function pstcBuildGuesses(role){
358:     const prefix=pstcGuessPrefix(role),rows=[];
359:     for(let i=1;i<=3;i+=1){const type=pstcField(`${prefix}Guess${i}Type`),value=pstcField(`${prefix}Guess${i}Value`),kind=String(type?.value||""),id=pstcCanonical(value),display=String(value?.value||"").trim();if(!kind&&!display)continue;if((kind!=="league"&&kind!=="nationality")||!display||!id)pstcFail("TRANSFER_GUESSES_INVALID",`Complete guess ${i} with a FIFA 17 league or nationality.`);rows.push({slot:i,type:kind,valueId:id});}
360:     return rows;
361:   }
362:   // Red team R87-SP-02 (Rule Book cards 03 and 06): the manager's own Special Player is a free extra signing that a rival's
363:   // guess can never release, so he is refused as one of the three Transfer War signings. Asked of the season step (which
364:   // loaded the draw before the window opened), with the Setup confirm time this page already holds: no read, nothing in
365:   // any protocol document. Without them (older Showdown, draw not loaded) nothing is refused.
366:   function pstcIsOwnSpecial(role,name){
367:     try{const step=root.CareerModeRosterRouletteStep,request=pstcRequestContext(),setup=pstcSetupState(),at=setup?.setupUpdatedAtMs;
368:       return Boolean(step&&typeof step.isOwnSpecial==="function"&&request&&Number.isFinite(at)&&step.isOwnSpecial(request.rivalryId,at,role,name,setup?.setup?.clubs));}
369:     catch(_error){return false;}
370:   }
371:   // Hunt C3 (2.4.0): the rival's Special Player is never on any squad board either (#1173, R87-C-01: js/squadSheet.js keeps
372:   // both draws out of both squads), so LOCK refuses him too instead of letting him be scored and then vanish from the
373:   // Squad screen. The same draw both phones hold: no read, nothing stored.
374:   const pstcOtherRole=role=>role==="playerOne"?"playerTwo":"playerOne";
375:   function pstcIsRivalSpecial(role,name){return (role==="playerOne"||role==="playerTwo")&&pstcIsOwnSpecial(pstcOtherRole(role),name);}
376:   function pstcRivalSpecialText(role,name){return `${name} is ${pstcManagerName(pstcOtherRole(role))}'s Special Player. He cannot join your squad.`;}
377:   // r88 LOCK refusals (Nik 2026-11-03): LOCK refuses every signing the squad engine (js/squadSheet.js barred) keeps out of
378:   // this manager's later squads because of the Transfer War or the roulette, so a refusal is exactly an engine bar:
379:   //  - guessed: his own signing the rival guessed in an earlier season (release:true). Only that manager: the rival may sign him,
380:   //    and a club player with the same name is not blocked (the engine's guess exclusion is the signing's only).
381:   //  - shot: anyone the roulette shot on this manager's board in any season up to this one, club player or signing.
382:   // R92-01 (Nik 2026-11-13 19:26 UTC, "Yes, check the exact player"): the man is matched by his SoFIFA playerId first, the
383:   // folded name (rrKey) only when an id is missing on either side. A guessed row with an id bars that id; a shot signing bars
384:   // the ids of every kept signing of his name this manager had before that season (the board names a signing by name only).
385:   // A shot club player, or any row of the name without an id, bars the whole name too, as before. So the man himself is
386:   // refused under any spelling, and a different man who only shares the name may come in.
387:   // Pure: earlier[k] = {playerOne, playerTwo} verdict rows of season k (1..season-1); hits[k] = {playerOne, playerTwo} saved
388:   // spin outcomes (or null) of season k (1..season), as the engine replays them. Returns Map nameKey -> {name,
389:   // reason:"shot"|"guessed", season, ids, whole}: ids = the barred playerIds (sorted, under any name), whole = the whole name
390:   // is barred too. Shot wins the reason when both apply (the engine's own order); ids join and are never forgotten.
391:   function pstcNameKey(name){return String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();}
392:   const pstcPlayerId=value=>Number.isInteger(value)&&value>=1&&value<=999999?value:null;
393:   function pstcSavedShot(hits,k,role){const h=hits&&hits[k]&&hits[k][role];if(!h||typeof h!=="object"||h.fired!==true||typeof h.hitName!=="string"||!h.hitName.trim()||!Number.isInteger(h.hitSlot)||h.hitSlot<0||h.hitSlot>14)return null;const signing=Number.isInteger(h.hitSignedSeason)&&h.hitSignedSeason>=1&&h.hitSignedSeason<=10;return {name:h.hitName.trim(),signing,window:signing?h.hitSignedSeason:null};}
394:   // A shot signing's bar: the ids of this manager's kept signings named key in seasons 1..last, and the whole name when one
395:   // of them has no id (or none is found).
396:   // R96 (Nik 2026-11-17, item 6): only the man the roulette shot. The hit names him by name and window, so when every kept row
397:   // of the name has an id and the rows of that window name one man, only his id is barred: a namesake kept in another window
398:   // can be signed again. Two men of the name in that window: every kept id of the name, as before. The squad engine reads
399:   // the same rows the same way (js/squadSheet.js shotBar).
400:   function pstcSignedIds(earlier,last,role,key,window){
401:     const ids=[],inWindow=new Set();let found=false,whole=false;
402:     for(let j=1;j<=last;j+=1){const rows=Array.isArray(earlier)&&earlier[j]&&earlier[j][role];if(Array.isArray(rows))for(const row of rows){if(!row||row.release===true||typeof row.name!=="string"||pstcNameKey(row.name)!==key)continue;found=true;const id=pstcPlayerId(row.playerId);if(id===null)whole=true;else ids.push(id);if(j===window)inWindow.add(id);}}
403:     if(whole||!found)return {ids,whole:true};
404:     return inWindow.size===1&&!inWindow.has(null)?{ids:[...inWindow],whole:false}:{ids,whole:false};
405:   }
406:   function pstcRouletteBlocked(earlier,hits,season,role){
407:     const out=new Map();if((role!=="playerOne"&&role!=="playerTwo")||!Number.isInteger(season)||season<1)return out;
408:     const bars=new Map();
409:     const bar=(name,reason,k,{ids,whole})=>{const key=pstcNameKey(name);if(!key)return;const was=bars.get(key)||{name,reason,season:k,ids:new Set(),whole:false};
410:       for(const id of ids)was.ids.add(id);was.whole=was.whole||whole;bars.set(key,was);};
411:     for(let k=1;k<=season;k+=1){const shot=pstcSavedShot(hits,k,role);if(shot)bar(shot.name,"shot",k,shot.signing?pstcSignedIds(earlier,k-1,role,pstcNameKey(shot.name),shot.window):{ids:[],whole:true});}
412:     for(let k=1;k<season;k+=1){const rows=Array.isArray(earlier)&&earlier[k]&&earlier[k][role];if(Array.isArray(rows))for(const row of rows){const name=row&&row.release===true&&typeof row.name==="string"?row.name.trim():"";if(name){const id=pstcPlayerId(row.playerId);bar(name,"guessed",k,id===null?{ids:[],whole:true}:{ids:[id],whole:false});}}}
413:     for(const [key,b] of bars)out.set(key,Object.freeze({name:b.name,reason:b.reason,season:b.season,ids:Object.freeze([...b.ids].sort((x,y)=>x-y)),whole:b.whole}));
414:     return out;
415:   }
416:   // The bar a signing (name, optional playerId) meets, or null: an id barred under any name first, then his name when it is
417:   // barred as a whole or he has no id. The squad engine asks the same question (js/squadSheet.js barFor).
418:   function pstcBlockedFor(map,name,playerId){
419:     if(!(map instanceof Map))return null;const id=pstcPlayerId(playerId),key=pstcNameKey(name);
420:     if(id!==null)for(const entry of map.values())if(Array.isArray(entry.ids)&&entry.ids.includes(id))return entry;
421:     const entry=key?map.get(key):null;
422:     return entry&&(entry.whole!==false||id===null)?entry:null;
423:   }
424:   // The data for it, from this phone first: the verdicts and saved spins the roulette kept here, and this manager's own outcome
425:   // of this season's spin. A phone that never ran this Showdown's roulette (a fresh browser after the window opened) reads what
426:   // it misses with the roulette's own plain gets (pstcRouletteVerdicts; for this season the spin record only) and keeps it, so
427:   // the next LOCK reads nothing. A Showdown from before Roster Roulette refuses nothing and reads nothing.
428:   const PSTC_BLOCKED_CHECK_TEXT="Your signings could not be checked against the roulette. Check the connection and tap LOCK again.";
429:   let blockedMemo=null;
430:   async function pstcCurrentHits(request,role){
431:     const kept=pstcKeptHits(request.rivalryId,request.seasonNumber);if(kept)return kept;
432:     const own=pstcPendingOutcome(request,role);if(own)return {[role]:own};
433:     if(typeof provider?.readRouletteSeason!=="function")pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
434:     const result=await provider.readRouletteSeason({...await pstcRouletteServices(),rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,managerRole:role,verdicts:false});
435:     if(!result||result.ok!==true)pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
436:     return pstcKeepHits(request.rivalryId,request.seasonNumber,result.hits);
437:   }
438:   async function pstcLoadBlocked(request,role){
439:     const earlier=[null],hits=[null];
440:     const results=await Promise.all(Array.from({length:request.seasonNumber-1},(_,i)=>pstcRouletteVerdicts(request,i+1)));
441:     for(const result of results){if(!result||result.ok!==true)pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);earlier.push(result.verdicts);hits.push(result.hits||null);}
442:     hits[request.seasonNumber]=await pstcCurrentHits(request,role);
443:     await pstcReplayMissingHits(request,role,hits);
444:     return pstcRouletteBlocked(earlier,hits,request.seasonNumber,role);
445:   }
446:   // FR6-03 (Fable FR6, 3.0 RC): a season whose spin mark lost its outcome (a bare mark: the mark is there, the shot is not;
447:   // js/sparkSharedTransferChallenge.js reads it as null) left LOCK with no shot bar for it, while the squad step replays that
448:   // shot (js/squadSheetStep.js sqsHistory, "spin mark lost its outcome") and keeps the man out. LOCK now asks the very same
449:   // replay (pstcSquadReplayHits: the roulette engine on that season's two locked squads and its Chamber Men cylinders), so
450:   // a refusal is still exactly an engine bar. Only for such a season (a whole outcome reads nothing more); a replay that
451:   // cannot run refuses with the TRY AGAIN words, as the squad step does, never a lock accepted unchecked.
452:   async function pstcReplayMissingHits(request,role,hits){
453:     const missing=[];for(let k=1;k<=request.seasonNumber;k+=1)if(!(hits[k]&&hits[k][role]))missing.push(k);
454:     if(!missing.length)return hits;
455:     const fail=()=>pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
456:     const confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;if(!Number.isFinite(confirmedAtMs)||!view?.managerRole)fail();
457:     const steps=await pstcSquadSteps();if(!steps)fail();
458:     const ctx=pstcSquadContext(request,"pre",null);
459:     // A Showdown the squad step does not play (none in 3.0) replays nothing there either: the engine's own rule, as before.
460:     if(typeof steps.step.applies==="function"&&!steps.step.applies(ctx))return hits;
461:     ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,ctx.clubs);if(ctx.special===undefined)fail();
462:     const provided=await pstcProviderOptions(request,true);if(!provided?.options)fail();
463:     const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
464:     // Codex P2 on #1676: a replay reads season k's boards, which replay earlier seasons' lost shots (either manager's) through
465:     // ctx.replayHits on a board-cache miss, exactly as pstcSquadFirst and pstcSquadAfterTransfers wire it.
466:     ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
467:     for(const k of missing){
468:       let replayed=null;try{replayed=await pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);}catch(_error){replayed=null;}
469:       if(!replayed||!replayed[role])fail();
470:       hits[k]={...(hits[k]||{}),[role]:replayed[role]};
471:     }
472:     return hits;
473:   }
474:   function pstcBlockedNow(request=pstcRequestContext(),role=view?.managerRole){
475:     // r91 cut fix: every Showdown with a readable confirm time plays the roulette (step 2 removed the provider's old
476:     // rouletteFromMs boundary, which left this check always empty, so LOCK let a shot or guessed player be signed again).
477:     const at=pstcSetupState()?.setupUpdatedAtMs;
478:     if(!request||!role||!Number.isInteger(request.seasonNumber)||!Number.isFinite(at)||!provider?.rouletteEligible?.(at))return Promise.resolve(new Map());
479:     const key=`${request.key}|${role}`;if(blockedMemo&&blockedMemo.key===key)return blockedMemo.run;
480:     const run=pstcLoadBlocked(request,role);blockedMemo={key,run};
481:     run.catch(()=>{if(blockedMemo&&blockedMemo.run===run)blockedMemo=null;});
482:     return run;
483:   }
484:   // r91 (2.4.0) Transfer War name autocomplete (js/playerSearch.js + the "player" kind of js/transferSelector.js).
485:   // - The list file is fetched at idle once the Transfer War screen shows, never on Home, and no screen waits on it.
486:   // - A pick fills POS (his first FIFA position) and nationality in every season, and OVR and previous league in season 1
487:   //   only: ratings and clubs move in every save from season 2 (Nik 2026-11-11 00:07 UTC). Every field stays editable.
488:   // - The list marks a player LOCK would refuse (guessed before, shot, own Special Player) with LOCK's own words. It asks
489:   //   only what this page already holds: the blocked map once LOCK's check has run here (warmed on the first name-box focus,
490:   //   the same reads LOCK would make, memoised so LOCK then reads nothing). LOCK stays the authority either way.
491:   // - The SoFIFA id of a picked player rides on the box, in this phone's draft and, from the r91 Rules deploy, on the locked
492:   //   signing row as the optional playerId (1..999999). A typed name, or a picked name edited afterwards, has none.
493:   let playerListAsked=false,blockedSeen=null;
494:   function pstcWarmPlayerList(){
495:     if(playerListAsked||!pstcTransferScreenVisible()||typeof root.ensureTransferPlayerList!=="function")return;playerListAsked=true;root.ensureTransferPlayerList(null);
496:   }
497:   function pstcEnhancePlayerNames(role,enabled){
498:     if(typeof root.enhanceTransferSelector!=="function")return;const prefix=pstcRolePrefix(role);
499:     for(let i=1;i<=3;i+=1){const input=pstcField(`${prefix}Signing${i}Name`);if(!input)continue;if(enabled)root.enhanceTransferSelector(input,"player");}
500:   }
501:   function pstcPlayerSlot(input){const match=/^(p1|p2)Signing([1-3])Name$/.exec(input?.id||"");return match?{prefix:match[1],slot:Number(match[2]),role:match[1]==="p1"?"playerOne":"playerTwo"}:null;}
502:   function pstcBlockedText(role,name,playerId){
503:     const out=blockedSeen&&blockedSeen.key===`${pstcRequestContext()?.key}|${role}`?pstcBlockedFor(blockedSeen.map,name,playerId):null;
504:     if(out)return out.reason==="shot"?`${name} was shot in the roulette. He cannot come back.`:`${name} was guessed by ${pstcManagerName(role==="playerOne"?"playerTwo":"playerOne")}. You cannot sign him again.`;
505:     if(pstcIsOwnSpecial(role,name))return `${name} is your Special Player. He is a free extra signing, so do not enter him here.`;
506:     if(pstcIsRivalSpecial(role,name))return pstcRivalSpecialText(role,name);
507:     return "";
508:   }
```
### lines 527-531
```javascript
527:   function pstcBuildSignings(role,blocked=null){
528:     const prefix=pstcRolePrefix(role),rows=[];
529:     for(let i=1;i<=3;i+=1){const name=pstcField(`${prefix}Signing${i}Name`),ovr=pstcField(`${prefix}Signing${i}Overall`),pos=pstcField(`${prefix}Signing${i}Position`),league=pstcField(`${prefix}Signing${i}League`),nationality=pstcField(`${prefix}Signing${i}Nationality`),player=String(name?.value||"").trim(),ovrText=String(ovr?.value||"").trim(),posText=String(pos?.value||"").trim(),leagueId=pstcCanonical(league),nationalityId=pstcCanonical(nationality),hasAny=Boolean(player||ovrText||posText||String(league?.value||"").trim()||String(nationality?.value||"").trim());if(!hasAny)continue;const pickedId=/^[1-9][0-9]{0,5}$/.test(String(name?.dataset?.playerId||""))?Number(name.dataset.playerId):null,out=player&&blocked&&pstcBlockedFor(blocked,player,pickedId);if(out)pstcRefuse(out.reason==="shot"?"TRANSFER_SIGNING_SHOT":"TRANSFER_SIGNING_GUESSED_BEFORE",out.reason==="shot"?`${player} was shot in the roulette. He cannot come back.`:`${player} was guessed by ${pstcManagerName(role==="playerOne"?"playerTwo":"playerOne")}. You cannot sign him again.`);if(!player||!leagueId||!nationalityId||(ovr&&!/^[3-9][0-9]$/.test(ovrText))||(pos&&!SIGNING_POSITIONS.includes(posText)))pstcFail("TRANSFER_SIGNINGS_INVALID",`Complete signing ${i} with player name, position, overall (30-99), previous league and nationality.`);if(pstcIsOwnSpecial(role,player))pstcFail("TRANSFER_SIGNING_SPECIAL_PLAYER",`Signing ${i} is your Special Player, a free extra signing that no guess can release. Do not enter him here.`);if(pstcIsRivalSpecial(role,player))pstcRefuse("TRANSFER_SIGNING_RIVAL_SPECIAL_PLAYER",pstcRivalSpecialText(role,player));const row={slot:i,name:player,leagueId,nationalityId};if(ovr)row.overall=Number(ovrText);if(pos)row.position=posText;const playerId=String(name?.dataset?.playerId||"");if(/^[1-9][0-9]{0,5}$/.test(playerId))row.playerId=Number(playerId);rows.push(row);}
530:     return rows;
531:   }
```
### lines 1138-1170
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
```

## FILE: js/sparkSharedTransferChallenge.js (302 lines in total)
### lines 72-79
```javascript
72:   function stspNormalizeGuesses(value,catalog){
73:     if(!Array.isArray(value)||value.length>3)stspFail("TRANSFER_GUESSES_INVALID");const slots=new Set();
74:     return value.map(item=>{stspExact(item,["slot","type","valueId"],"TRANSFER_GUESSES_INVALID");if(!Number.isInteger(item.slot)||item.slot<1||item.slot>3||slots.has(item.slot))stspFail("TRANSFER_GUESSES_INVALID");slots.add(item.slot);if(item.type!=="league"&&item.type!=="nationality")stspFail("TRANSFER_GUESSES_INVALID");const allowed=item.type==="league"?catalog.leagueIds:catalog.nationalityIds;if(!allowed.has(item.valueId))stspFail("TRANSFER_GUESSES_INVALID");return {slot:item.slot,type:item.type,valueId:item.valueId};}).sort((a,b)=>a.slot-b.slot);
75:   }
76:   function stspNormalizeSignings(value,catalog){
77:     if(!Array.isArray(value)||value.length>3)stspFail("TRANSFER_SIGNINGS_INVALID");const slots=new Set();
78:     return value.map(item=>{const hasOverall=Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"overall")),hasPosition=Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"position")),hasPlayerId=Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"playerId"));/* r87: optional FIFA 17 overall (30-99) and position; r91: optional SoFIFA playerId (1..999999) */stspExact(item,["slot","name","leagueId","nationalityId",...(hasOverall?["overall"]:[]),...(hasPosition?["position"]:[]),...(hasPlayerId?["playerId"]:[])],"TRANSFER_SIGNINGS_INVALID");if(hasPlayerId&&!(Number.isInteger(item.playerId)&&item.playerId>=1&&item.playerId<=999999))stspFail("TRANSFER_SIGNINGS_INVALID");if(hasPosition&&!["GK","RB","RWB","CB","LB","LWB","CDM","CM","CAM","RM","LM","RW","LW","CF","ST"].includes(item.position))stspFail("TRANSFER_SIGNINGS_INVALID");if(hasOverall&&!(Number.isInteger(item.overall)&&item.overall>=30&&item.overall<=99))stspFail("TRANSFER_SIGNINGS_INVALID");if(!Number.isInteger(item.slot)||item.slot<1||item.slot>3||slots.has(item.slot))stspFail("TRANSFER_SIGNINGS_INVALID");slots.add(item.slot);if(typeof item.name!=="string"||!item.name||item.name!==item.name.trim()||item.name.length>80||!catalog.leagueIds.has(item.leagueId)||!catalog.nationalityIds.has(item.nationalityId))stspFail("TRANSFER_SIGNINGS_INVALID");const row={slot:item.slot,name:item.name,leagueId:item.leagueId,nationalityId:item.nationalityId};if(hasOverall)row.overall=item.overall;if(hasPosition)row.position=item.position;if(hasPlayerId)row.playerId=item.playerId;return row;}).sort((a,b)=>a.slot-b.slot);
79:   }
```
### lines 105-235
```javascript
105:   // A valid outcome (frozen copy), or null.
106:   function stspOutcome(value){
107:     if(!stspPlain(value)||Object.keys(value).length!==OUTCOME_KEYS.length||OUTCOME_KEYS.some(key=>!Object.hasOwn(value,key)))return null;
108:     if(typeof value.fired!=="boolean"||typeof value.version!=="string"||!OUTCOME_VERSION.test(value.version))return null;
109:     if(value.fired){
110:       if(typeof value.hitName!=="string"||!value.hitName||value.hitName!==value.hitName.trim()||value.hitName.length>80||!Number.isInteger(value.hitSlot)||value.hitSlot<0||value.hitSlot>14||!(value.hitNumber===null||(Number.isInteger(value.hitNumber)&&value.hitNumber>=0&&value.hitNumber<=99))||!(value.hitSignedSeason===null||(Number.isInteger(value.hitSignedSeason)&&value.hitSignedSeason>=1&&value.hitSignedSeason<=10)))return null;
111:     }else if(value.hitName!==null||value.hitNumber!==null||value.hitSlot!==null||value.hitSignedSeason!==null)return null;
112:     return Object.freeze({fired:value.fired,hitName:value.hitName,hitNumber:value.hitNumber,hitSlot:value.hitSlot,hitSignedSeason:value.hitSignedSeason,version:value.version});
113:   }
114:   // {playerOne, playerTwo}: each manager's stored entry (true, or his outcome), or null when he has none.
115:   function stspSpinEntries(spins){
116:     if(!stspPlain(spins)||Object.keys(spins).some(role=>!ROLES.includes(role)))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
117:     const entries={};
118:     for(const role of ROLES){
119:       if(!Object.hasOwn(spins,role)){entries[role]=null;continue;}
120:       const entry=spins[role]===true?true:stspOutcome(spins[role]);
121:       if(!entry)stspFail("TRANSFER_PROVIDER_STATE_INVALID");entries[role]=entry;
122:     }
123:     return Object.freeze(entries);
124:   }
125:   function stspSpinMarks(value,rivalryId,seasonNumber){
126:     if(!stspIsPreWindow(value))return null;stspExact(value,SPIN_KEYS);
127:     if(value.schemaVersion!==1||value.objectType!=="sharedTransferChallenge"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber)stspFail("TRANSFER_PROVIDER_STATE_INVALID");
128:     return stspSpinEntries(value.spins);
129:   }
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
144:   function stspPrivateState(value,rivalryId,seasonNumber,role,catalog){
145:     if(!value)return null;
146:     const salted=stspPlain(value)&&Object.hasOwn(value,SALT_KEYS[0]);stspExact(value,salted?[...PRIVATE_KEYS,...SALT_KEYS]:PRIVATE_KEYS);
147:     if(value.schemaVersion!==1||value.objectType!=="sharedTransferChallengeRole"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.managerRole!==role)stspFail("TRANSFER_PRIVATE_STATE_INVALID");
148:     const guesses=value.guesses===null?null:stspNormalizeGuesses(value.guesses,catalog),signings=value.signings===null?null:stspNormalizeSignings(value.signings,catalog),guessLockedAtEpochMs=value.guessLockedAt===null?null:stspTimestampMillis(value.guessLockedAt),signingLockedAtEpochMs=value.signingLockedAt===null?null:stspTimestampMillis(value.signingLockedAt);
149:     if((guesses===null)!==(guessLockedAtEpochMs===null)||(signings===null)!==(signingLockedAtEpochMs===null)||(guessLockedAtEpochMs!==null&&!Number.isFinite(guessLockedAtEpochMs))||(signingLockedAtEpochMs!==null&&!Number.isFinite(signingLockedAtEpochMs))||!/^session_[0-9a-f]{64}$/.test(value.activeSessionId||"")||!/^device_[0-9a-f]{32}$/.test(value.updatedByDeviceId||""))stspFail("TRANSFER_PRIVATE_STATE_INVALID");
150:     const guessSalt=salted?value.guessSalt:null,signingSalt=salted?value.signingSalt:null;
151:     // A salt exists only together with the lock it belongs to, and is exactly 64 lowercase hex characters.
152:     for(const [salt,locked] of [[guessSalt,guesses],[signingSalt,signings]])if(salt!==null&&(typeof salt!=="string"||!SALT.test(salt)||locked===null))stspFail("TRANSFER_PRIVATE_STATE_INVALID");
153:     return stspFreeze({guesses,signings,guessLockedAtEpochMs,signingLockedAtEpochMs,guessSalt,signingSalt});
154:   }
155:   function stspPublicLedger(state,ctx,serverNow,type){
156:     const prior=ctx.publicValue||null,startedAt=type==="start-window"?serverNow:(prior?.startedAt||stspTimestamp(ctx.sdk,state.startedAtEpochMs));let endedAt=null;
157:     if(state.endedAtEpochMs!==null){
158:       const earlyEnd=type==="request-end-window"&&state.phase==="GUESS_ENTRY"&&state.endRequestedRoles.length===2;
159:       if(earlyEnd||type==="advance-expired-window")endedAt=serverNow;
160:       else endedAt=prior?.endedAt||stspTimestamp(ctx.sdk,state.endedAtEpochMs);
161:     }
162:     return {schemaVersion:1,objectType:"sharedTransferChallenge",rivalryId:ctx.rivalryId,seasonNumber:ctx.seasonNumber,runtimeRevision:protocol.runtimeRevision,coordinatorRole:state.coordinatorRole,phase:state.phase,revision:state.revision,startedAt,endedAt,endRequestedRoles:[...state.endRequestedRoles],guessLockedRoles:[...state.guessLockedRoles],signingLockedRoles:[...state.signingLockedRoles],operationIds:[...state.operationIds],operationTypes:[...state.operationTypes],operationHashes:[...state.operationHashes],baseRevisions:[...state.baseRevisions],actorRoles:[...state.actorRoles],activeSessionId:ctx.sessionId,updatedAt:serverNow,updatedByDeviceId:ctx.deviceId};
163:   }
164:   function stspPrivateLedger(privateState,ctx,role,serverNow,type){
165:     const prior=ctx.ownValue||null;
166:     const guessLockedAt=type==="lock-guesses"?serverNow:(prior?.guessLockedAt||(privateState.guessLockedAtEpochMs===null||privateState.guessLockedAtEpochMs===undefined?null:stspTimestamp(ctx.sdk,privateState.guessLockedAtEpochMs)));
167:     const signingLockedAt=type==="lock-signings"?serverNow:(prior?.signingLockedAt||(privateState.signingLockedAtEpochMs===null||privateState.signingLockedAtEpochMs===undefined?null:stspTimestamp(ctx.sdk,privateState.signingLockedAtEpochMs)));
168:     return {schemaVersion:1,objectType:"sharedTransferChallengeRole",rivalryId:ctx.rivalryId,seasonNumber:ctx.seasonNumber,managerRole:role,guesses:privateState.guesses?stspClone(privateState.guesses):null,signings:privateState.signings?stspClone(privateState.signings):null,guessLockedAt,signingLockedAt,activeSessionId:ctx.sessionId,updatedAt:serverNow,updatedByDeviceId:ctx.deviceId,guessSalt:privateState.guessSalt||null,signingSalt:privateState.signingSalt||null};
169:   }
170:   async function stspContext(options,transaction,{readOpponent=false}={}){
171:     stspValidateSdk(options);const catalog=stspCatalog(),uid=stspAccountId(options.user),rivalryId=stspNormalizeRivalryId(options.rivalryId),sessionId=stspNormalizeSessionId(options.sessionId),deviceId=stspNormalizeDeviceId(options.deviceId),now=stspEpoch(options.nowEpochMs),sdk=options.firebaseSdk,db=options.firestore;
172:     const baseRefs={account:sdk.doc(db,"accounts",uid),device:sdk.doc(db,"accounts",uid,"devices",deviceId),rivalry:sdk.doc(db,"rivalries",rivalryId),session:sdk.doc(db,"rivalries",rivalryId,"sessions",sessionId),setup:sdk.doc(db,"rivalries",rivalryId,"sharedSetup","authoritative"),career:sdk.doc(db,"rivalries",rivalryId,"careerStart","authoritative")};
173:     stspAssertAccount(stspSnapshot(await transaction.get(baseRefs.account)),uid);stspAssertDevice(stspSnapshot(await transaction.get(baseRefs.device)),deviceId);const rivalry=stspAssertRivalry(stspSnapshot(await transaction.get(baseRefs.rivalry)),rivalryId,uid);stspAssertSession(stspSnapshot(await transaction.get(baseRefs.session)),rivalryId,sessionId,rivalry.authorized,now);const setup=stspAssertSetup(stspSnapshot(await transaction.get(baseRefs.setup)),rivalryId);stspAssertCareer(stspSnapshot(await transaction.get(baseRefs.career)),rivalryId,setup);const seasonNumber=stspSeason(options.seasonNumber,setup.totalSeasons),role=rivalry.actor.slotId,opponentRole=role==="playerOne"?"playerTwo":"playerOne",transferId=`season_${seasonNumber}`;
174:     const refs={...baseRefs,public:sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId),own:sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId,"roles",role),opponent:sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId,"roles",opponentRole)};
175:     const publicValue=stspSnapshot(await transaction.get(refs.public)),state=stspPublicState(publicValue,rivalryId,seasonNumber,setup),spinMarks=state?null:(stspSpinMarks(publicValue,rivalryId,seasonNumber)||Object.freeze({playerOne:null,playerTwo:null})),spunRoles=spinMarks?ROLES.filter(item=>spinMarks[item]!==null):null,ownValue=stspSnapshot(await transaction.get(refs.own)),own=stspPrivateState(ownValue,rivalryId,seasonNumber,role,catalog);let opponent=null;
176:     if(readOpponent==="ifCompleted"&&!(state&&state.phase==="COMPLETED"))readOpponent=false;if(readOpponent){if(!state||state.phase!=="COMPLETED")stspFail("TRANSFER_PRIVATE_READ_BLOCKED");opponent=stspPrivateState(stspSnapshot(await transaction.get(refs.opponent)),rivalryId,seasonNumber,opponentRole,catalog);if(!opponent)stspFail("TRANSFER_PRIVATE_STATE_INVALID");}
177:     refs.roulette=sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId,"roulette","spins");
178:     return Object.freeze({catalog,uid,rivalryId,sessionId,deviceId,now,sdk,db,rivalry,setup,seasonNumber,role,opponentRole,state,spunRoles,spinMarks,own,publicValue,ownValue,opponent,refs});
179:   }
180:   function stspProjection(ctx){
181:     const state=ctx.state;if(!state)return Object.freeze({ok:true,revision:0,state:null,managerRole:ctx.role,seasonNumber:ctx.seasonNumber,spunRoles:Object.freeze([...(ctx.spunRoles||[])]),spinMarks:ctx.spinMarks||Object.freeze({playerOne:null,playerTwo:null}),ownInputs:null,opponentInputs:null,verdicts:null});
182:     const ownInputs=ctx.own?{guesses:stspClone(ctx.own.guesses),signings:stspClone(ctx.own.signings)}:{guesses:null,signings:null};
183:     const opponentInputs=state.phase==="COMPLETED"&&ctx.opponent?{guesses:stspClone(ctx.opponent.guesses),signings:stspClone(ctx.opponent.signings)}:null;let verdicts=null;
184:     if(state.phase==="COMPLETED"){
185:       if(!ctx.own||!ctx.opponent||!ctx.own.guesses||!ctx.own.signings||!ctx.opponent.guesses||!ctx.opponent.signings)stspFail("TRANSFER_PRIVATE_STATE_INVALID");
186:       const inputs={};inputs[ctx.role]=ctx.own;inputs[ctx.opponentRole]=ctx.opponent;const evalState={phase:"COMPLETED",inputs};
187:       verdicts={playerOne:stspProtocolVerdict("playerOne",evalState),playerTwo:stspProtocolVerdict("playerTwo",evalState)};
188:     }
189:     return stspFreeze({ok:true,revision:state.revision,state:stspClone(state),managerRole:ctx.role,seasonNumber:ctx.seasonNumber,spunRoles:null,spinMarks:null,ownInputs,opponentInputs,verdicts});
190:   }
191:   function stspProtocolVerdict(role,state){
192:     const opponent=role==="playerOne"?"playerTwo":"playerOne",guesses=state.inputs[opponent].guesses||[];
193:     return (state.inputs[role].signings||[]).map(signing=>{const matchedBy=guesses.filter(guess=>(guess.type==="league"&&guess.valueId===signing.leagueId)||(guess.type==="nationality"&&guess.valueId===signing.nationalityId));return {...signing,release:matchedBy.length>0,matchedBy:matchedBy.map(guess=>({type:guess.type,valueId:guess.valueId}))};});
194:   }
195:   // RS-02 (r87): one pass. The opponent's private document is read only after this same pass has seen the public document
196:   // COMPLETED (the Rules allow it only then); before, a COMPLETED season read the whole context twice (17 gets in one transaction).
197:   async function stspRead(options={}){try{return await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{return stspProjection(await stspContext(options,transaction,{readOpponent:"ifCompleted"}));});}catch(error){return stspResultError(error);}}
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
### lines 264-294
```javascript
264:   // F2-12 (Fable job 2): an earlier season for the roulette boards, with plain document gets and no prerequisite transaction:
265:   // this manager's own role document, the partner's (the Rules allow it only once the season's window is COMPLETED) and the
266:   // durable spin record. Verdicts are computed as stspProtocolVerdict does. options.verdicts false reads the record only (the
267:   // verdicts are already kept on this phone). hits is {playerOne, playerTwo} (an outcome or null), or null without a record.
268:   async function stspReadRouletteSeason(options={}){
269:     try{
270:       const sdk=options.firebaseSdk,db=options.firestore;
271:       if(!db||!sdk||typeof sdk.doc!=="function"||typeof sdk.getDoc!=="function")stspFail("TRANSFER_PROVIDER_UNAVAILABLE");
272:       stspAccountId(options.user);const rivalryId=stspNormalizeRivalryId(options.rivalryId),season=stspSeason(options.seasonNumber,10),role=options.managerRole;if(!ROLES.includes(role))stspFail("TRANSFER_ROLE_INVALID");
273:       const opponentRole=role==="playerOne"?"playerTwo":"playerOne",transferId=`season_${season}`,wantVerdicts=options.verdicts!==false;
274:       const get=parts=>sdk.getDoc(sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId,...parts)).then(stspSnapshot);
275:       const settled=await Promise.allSettled([get(["roulette","spins"]),...(wantVerdicts?[get(["roles",role]),get(["roles",opponentRole])]:[])]);
276:       if(settled[0].status==="rejected")throw settled[0].reason;
277:       let hits=null;const record=settled[0].value;
278:       if(record){
279:         stspExact(record,RECORD_KEYS);
280:         if(record.schemaVersion!==1||record.objectType!=="sharedTransferRouletteSpins"||record.rivalryId!==rivalryId||record.seasonNumber!==season)stspFail("TRANSFER_PROVIDER_STATE_INVALID");
281:         const entries=stspSpinEntries(record.spins);hits=Object.freeze(Object.fromEntries(ROLES.map(item=>[item,entries[item]&&entries[item]!==true?entries[item]:null])));
282:       }
283:       if(!wantVerdicts)return Object.freeze({ok:true,seasonNumber:season,verdicts:null,hits});
284:       const catalog=stspCatalog();
285:       if(settled[1].status==="rejected")throw settled[1].reason;
286:       const own=stspPrivateState(settled[1].value,rivalryId,season,role,catalog);
287:       if(!own||!own.guesses||!own.signings)stspFail("TRANSFER_NOT_COMPLETED");
288:       if(settled[2].status==="rejected")throw settled[2].reason;
289:       const opponent=stspPrivateState(settled[2].value,rivalryId,season,opponentRole,catalog);
290:       if(!opponent||!opponent.guesses||!opponent.signings)stspFail("TRANSFER_NOT_COMPLETED");
291:       const inputs={[role]:own,[opponentRole]:opponent},evalState={phase:"COMPLETED",inputs};
292:       return stspFreeze({ok:true,seasonNumber:season,verdicts:{playerOne:stspProtocolVerdict("playerOne",evalState),playerTwo:stspProtocolVerdict("playerTwo",evalState)},hits});
293:     }catch(error){return stspResultError(error);}
294:   }
```

## FILE: js/sharedTransferChallenge.js (228 lines in total)
### lines 1-228
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedTransferChallenge=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r8";
9:   const WINDOW_MS=15*60*1000;
10:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
11:   const PHASES=Object.freeze(["WINDOW_OPEN","GUESS_ENTRY","SIGNING_ENTRY","COMPLETED"]);
12:   const OPERATION=/^transfer_op_[0-9a-f]{32}$/;
13:   const HASH=/^sha256:[0-9a-f]{64}$/;
14:   const STATE_KEYS=Object.freeze([
15:     "schemaVersion","runtimeRevision","seasonNumber","coordinatorRole","phase","revision",
16:     "startedAtEpochMs","endedAtEpochMs","endRequestedRoles","guessLockedRoles","signingLockedRoles",
17:     "inputs","receipts","contentHash"
18:   ]);
19: 
20:   function stcFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
21:   function stcPlain(value){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
22:   function stcExact(value,keys,code="TRANSFER_VALUE_INVALID"){
23:     if(!stcPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))stcFail(code);
24:   }
25:   function stcClone(value){return JSON.parse(JSON.stringify(value));}
26:   function stcFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(stcFreeze);Object.freeze(value);}return value;}
27:   function stcCanonical(value){
28:     if(Array.isArray(value))return `[${value.map(stcCanonical).join(",")}]`;
29:     if(stcPlain(value))return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stcCanonical(value[key])}`).join(",")}}`;
30:     return JSON.stringify(value);
31:   }
32:   async function stcHash(value,cryptoImpl){
33:     if(!cryptoImpl?.subtle||typeof TextEncoder==="undefined")stcFail("TRANSFER_CRYPTO_UNAVAILABLE");
34:     const digest=await cryptoImpl.subtle.digest("SHA-256",new TextEncoder().encode(stcCanonical(value)));
35:     return `sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}`;
36:   }
37:   function stcRole(value){if(!ROLES.includes(value))stcFail("TRANSFER_ROLE_INVALID");return value;}
38:   function stcEpoch(value){if(!Number.isSafeInteger(value)||value<0)stcFail("TRANSFER_CLOCK_INVALID");return value;}
39:   function stcRoleList(value,code){if(!Array.isArray(value)||value.length>2||new Set(value).size!==value.length||value.some(role=>!ROLES.includes(role)))stcFail(code);return value;}
40:   function stcCatalogIds(values,code){
41:     if(!Array.isArray(values)||!values.length||new Set(values).size!==values.length||values.some(value=>typeof value!=="string"||!value||value!==value.trim()))stcFail(code);
42:     return new Set(values);
43:   }
44:   function stcConfirmedSetup(value){
45:     if(!stcPlain(value)||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6)stcFail("TRANSFER_SETUP_NOT_CONFIRMED");
46:     if(!ROLES.includes(value.coordinatorRole)||![1,3,5,10].includes(value.totalSeasons))stcFail("TRANSFER_SETUP_INVALID");
47:     if(!Array.isArray(value.confirmedRoles)||value.confirmedRoles.length!==2||!ROLES.every(role=>value.confirmedRoles.includes(role)))stcFail("TRANSFER_SETUP_INVALID");
48:     if(!value.clubs||typeof value.clubs.playerOne!=="string"||typeof value.clubs.playerTwo!=="string"||!value.clubs.playerOne||!value.clubs.playerTwo||value.clubs.playerOne===value.clubs.playerTwo)stcFail("TRANSFER_SETUP_INVALID");
49:     return value;
50:   }
51:   function stcCareerReady(value){
52:     if(!stcPlain(value)||value.phase!=="CAREER_START_READY"||value.revision!==2)stcFail("TRANSFER_CAREER_START_NOT_READY");
53:     if(!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==2||!ROLES.every(role=>value.acknowledgedRoles.includes(role)))stcFail("TRANSFER_CAREER_START_NOT_READY");
54:     return value;
55:   }
56:   function stcNormalizeGuesses(value,leagueIds,nationalityIds){
57:     if(!Array.isArray(value)||value.length>3)stcFail("TRANSFER_GUESSES_INVALID");
58:     const seen=new Set();
59:     return value.map(item=>{
60:       stcExact(item,["slot","type","valueId"],"TRANSFER_GUESSES_INVALID");
61:       if(!Number.isInteger(item.slot)||item.slot<1||item.slot>3||seen.has(item.slot))stcFail("TRANSFER_GUESSES_INVALID");
62:       seen.add(item.slot);
63:       if(item.type!=="league"&&item.type!=="nationality")stcFail("TRANSFER_GUESSES_INVALID");
64:       const catalog=item.type==="league"?leagueIds:nationalityIds;
65:       if(!catalog.has(item.valueId))stcFail("TRANSFER_GUESSES_INVALID");
66:       return {slot:item.slot,type:item.type,valueId:item.valueId};
67:     }).sort((a,b)=>a.slot-b.slot);
68:   }
69:   const OVERALL_MIN=30,OVERALL_MAX=99;
70:   function stcPlainHasOverall(item){return Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"overall"));}
71:   function stcOverallValid(value){return Number.isInteger(value)&&value>=OVERALL_MIN&&value<=OVERALL_MAX;}
72:   const POSITIONS=Object.freeze(["GK","RB","RWB","CB","LB","LWB","CDM","CM","CAM","RM","LM","RW","LW","CF","ST"]);
73:   function stcNormalizeSignings(value,leagueIds,nationalityIds){
74:     if(!Array.isArray(value)||value.length>3)stcFail("TRANSFER_SIGNINGS_INVALID");
75:     const seen=new Set();
76:     return value.map(item=>{
77:       // r87 (Nik 2026-10-30): a signing also carries the player's FIFA 17 overall (30-99), entered by his own manager and never
78:       // guessed; Russian Roster Roulette uses it for the board from season 2. Rows locked before r87 have none.
79:       // r87 (Nik 2026-10-30 16:53 UTC): and his FIFA 17 position (own only, never guessed), so the board can place him.
80:       // r91 (2.4.0): and the SoFIFA id of a player picked from the autocomplete (optional, 1..999999).
81:       const hasOverall=stcPlainHasOverall(item),hasPosition=Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"position")),hasPlayerId=Boolean(item&&typeof item==="object"&&Object.hasOwn(item,"playerId"));
82:       stcExact(item,["slot","name","leagueId","nationalityId",...(hasOverall?["overall"]:[]),...(hasPosition?["position"]:[]),...(hasPlayerId?["playerId"]:[])],"TRANSFER_SIGNINGS_INVALID");
83:       if(hasOverall&&!stcOverallValid(item.overall))stcFail("TRANSFER_SIGNINGS_INVALID");
84:       if(hasPlayerId&&!(Number.isInteger(item.playerId)&&item.playerId>=1&&item.playerId<=999999))stcFail("TRANSFER_SIGNINGS_INVALID");
85:       if(hasPosition&&!POSITIONS.includes(item.position))stcFail("TRANSFER_SIGNINGS_INVALID");
86:       if(!Number.isInteger(item.slot)||item.slot<1||item.slot>3||seen.has(item.slot))stcFail("TRANSFER_SIGNINGS_INVALID");
87:       seen.add(item.slot);
88:       const name=String(item.name||"").trim();
89:       if(!name||name.length>80||name!==item.name)stcFail("TRANSFER_SIGNINGS_INVALID");
90:       if(!leagueIds.has(item.leagueId)||!nationalityIds.has(item.nationalityId))stcFail("TRANSFER_SIGNINGS_INVALID");
91:       const row={slot:item.slot,name,leagueId:item.leagueId,nationalityId:item.nationalityId};
92:       if(hasOverall)row.overall=item.overall;if(hasPosition)row.position=item.position;if(hasPlayerId)row.playerId=item.playerId;
93:       return row;
94:     }).sort((a,b)=>a.slot-b.slot);
95:   }
96:   function stcInputs(value){
97:     stcExact(value,ROLES,"TRANSFER_STATE_INVALID");
98:     for(const role of ROLES){
99:       stcExact(value[role],["guesses","signings"],"TRANSFER_STATE_INVALID");
100:       if(value[role].guesses!==null&&!Array.isArray(value[role].guesses))stcFail("TRANSFER_STATE_INVALID");
101:       if(value[role].signings!==null&&!Array.isArray(value[role].signings))stcFail("TRANSFER_STATE_INVALID");
102:     }
103:     return value;
104:   }
105:   function stcReceipt(value){
106:     stcExact(value,["operationId","baseRevision","actorRole","type","commandHash"],"TRANSFER_STATE_INVALID");
107:     if(!OPERATION.test(value.operationId)||!Number.isInteger(value.baseRevision)||value.baseRevision<0||!ROLES.includes(value.actorRole)||typeof value.type!=="string"||!HASH.test(value.commandHash))stcFail("TRANSFER_STATE_INVALID");
108:     return value;
109:   }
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
136:   function stcCommand(value,leagueIds,nationalityIds){
137:     if(!stcPlain(value)||!OPERATION.test(String(value.operationId||""))||!Number.isInteger(value.baseRevision)||value.baseRevision<0||typeof value.type!=="string")stcFail("TRANSFER_COMMAND_INVALID");
138:     const common=["type","operationId","baseRevision"];
139:     if(value.type==="start-window"||value.type==="request-end-window"||value.type==="advance-expired-window")stcExact(value,common,"TRANSFER_COMMAND_INVALID");
140:     else if(value.type==="lock-guesses"){stcExact(value,[...common,"guesses"],"TRANSFER_COMMAND_INVALID");return {...value,guesses:stcNormalizeGuesses(value.guesses,leagueIds,nationalityIds)};}
141:     else if(value.type==="lock-signings"){stcExact(value,[...common,"signings"],"TRANSFER_COMMAND_INVALID");return {...value,signings:stcNormalizeSignings(value.signings,leagueIds,nationalityIds)};}
142:     else stcFail("TRANSFER_COMMAND_INVALID");
143:     return {...value};
144:   }
145:   function stcEvaluateRole(role,state){
146:     stcRole(role);
147:     if(state.phase!=="COMPLETED")stcFail("TRANSFER_VERDICT_NOT_READY");
148:     const opponent=role==="playerOne"?"playerTwo":"playerOne";
149:     const guesses=state.inputs[opponent].guesses||[];
150:     return (state.inputs[role].signings||[]).map(signing=>{
151:       const matchedBy=guesses.filter(guess=>(guess.type==="league"&&guess.valueId===signing.leagueId)||(guess.type==="nationality"&&guess.valueId===signing.nationalityId));
152:       return {...signing,release:matchedBy.length>0,matchedBy:matchedBy.map(guess=>({type:guess.type,valueId:guess.valueId}))};
153:     });
154:   }
155: 
156:   async function stcCreateProtocol({leagueIds,nationalityIds,cryptoImpl=root.crypto}={}){
157:     const leagues=stcCatalogIds(leagueIds,"TRANSFER_LEAGUE_CATALOG_INVALID"),nationalities=stcCatalogIds(nationalityIds,"TRANSFER_NATIONALITY_CATALOG_INVALID");
158:     async function stcSeal(core){return stcFreeze({...stcClone(core),contentHash:await stcHash(core,cryptoImpl)});}
159:     async function stcVerifyProtocolState(value){return stcVerifyState(value,leagues,nationalities,cryptoImpl);}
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
213:     function stcProjectForRole(state,role){
214:       stcRole(role);const current=stcClone(state),opponent=role==="playerOne"?"playerTwo":"playerOne";
215:       if(current.phase!=="COMPLETED")current.inputs[opponent]={guesses:null,signings:null};
216:       const projection={
217:         schemaVersion:current.schemaVersion,runtimeRevision:current.runtimeRevision,seasonNumber:current.seasonNumber,coordinatorRole:current.coordinatorRole,
218:         phase:current.phase,revision:current.revision,startedAtEpochMs:current.startedAtEpochMs,endedAtEpochMs:current.endedAtEpochMs,
219:         endRequestedRoles:[...current.endRequestedRoles],guessLockedRoles:[...current.guessLockedRoles],signingLockedRoles:[...current.signingLockedRoles],
220:         managerRole:role,inputs:current.inputs,verdicts:current.phase==="COMPLETED"?{playerOne:stcEvaluateRole("playerOne",current),playerTwo:stcEvaluateRole("playerTwo",current)}:null
221:       };
222:       return stcFreeze(projection);
223:     }
224:     return stcFreeze({contractVersion:1,feature:"ssjr-shared-transfer-challenge",runtimeRevision:RUNTIME_REVISION,windowMs:WINDOW_MS,roles:ROLES,phases:PHASES,apply:stcApply,verifyState:stcVerifyProtocolState,projectForRole:stcProjectForRole,evaluateRole:(role,state)=>stcFreeze(stcEvaluateRole(role,state)),billingRequired:false,canonicalStorageMutation:false});
225:   }
226: 
227:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-transfer-challenge-protocol-factory",runtimeRevision:RUNTIME_REVISION,windowMs:WINDOW_MS,roles:ROLES,phases:PHASES,createProtocol:stcCreateProtocol,billingRequired:false,canonicalStorageMutation:false});
228: });
```

## FILE: firestore.transfer-challenge-production.fragment.rules (475 lines in total)
### lines 96-216
```
96:     function ssjrTransferNewOperationValid(before, after) {
97:       let i = before.revision;
98:       return ssjrTransferValidOperationId(after.operationIds[i])
99:         && !(after.operationIds[i] in before.operationIds)
100:         && ssjrTransferValidHash(after.operationHashes[i])
101:         && after.baseRevisions[i] == before.revision
102:         && after.actorRoles[i] == ssjrActorRole(after.rivalryId);
103:     }
104:     function ssjrTransferOwnRoleAfter(rivalryId, transferId) {
105:       let role = ssjrActorRole(rivalryId);
106:       return getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)/roles/$(role)).data;
107:     }
108:     function ssjrTransferPrivatePayloadLinked(rivalryId, transferId, after, operationType) {
109:       let role = ssjrActorRole(rivalryId);
110:       let own = ssjrTransferOwnRoleAfter(rivalryId, transferId);
111:       return own.managerRole == role
112:         && own.activeSessionId == after.activeSessionId
113:         && own.updatedByDeviceId == after.updatedByDeviceId
114:         && own.updatedAt == request.time
115:         && (
116:           (operationType == 'lock-guesses' && own.guessLockedAt == request.time && own.signingLockedAt == null)
117:           || (operationType == 'lock-signings' && own.signingLockedAt == request.time)
118:         );
119:     }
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
142:     function ssjrTransferGuessLockTransition(rivalryId, transferId, before, after, actorRole) {
143:       let priorSize = before.guessLockedRoles.size();
144:       return before.phase == 'GUESS_ENTRY'
145:         && priorSize <= 1
146:         && !(actorRole in before.guessLockedRoles)
147:         && after.guessLockedRoles == before.guessLockedRoles.concat([actorRole])
148:         && after.endRequestedRoles == before.endRequestedRoles
149:         && after.signingLockedRoles == before.signingLockedRoles
150:         && after.endedAt == before.endedAt
151:         && ((priorSize == 0 && after.phase == 'GUESS_ENTRY') || (priorSize == 1 && after.phase == 'SIGNING_ENTRY'))
152:         && ssjrTransferPrivatePayloadLinked(rivalryId, transferId, after, 'lock-guesses');
153:     }
154:     function ssjrTransferSigningLockTransition(rivalryId, transferId, before, after, actorRole) {
155:       let priorSize = before.signingLockedRoles.size();
156:       return before.phase == 'SIGNING_ENTRY'
157:         && priorSize <= 1
158:         && actorRole in before.guessLockedRoles
159:         && !(actorRole in before.signingLockedRoles)
160:         && after.signingLockedRoles == before.signingLockedRoles.concat([actorRole])
161:         && after.endRequestedRoles == before.endRequestedRoles
162:         && after.guessLockedRoles == before.guessLockedRoles
163:         && after.endedAt == before.endedAt
164:         && ((priorSize == 0 && after.phase == 'SIGNING_ENTRY') || (priorSize == 1 && after.phase == 'COMPLETED'))
165:         && ssjrTransferPrivatePayloadLinked(rivalryId, transferId, after, 'lock-signings');
166:     }
167:     function ssjrTransferValidCreate(rivalryId, transferId) {
168:       let after = request.resource.data;
169:       return after.phase == 'WINDOW_OPEN'
170:         && ssjrTransferPublicShape(after, rivalryId, transferId)
171:         && ssjrValidOperationId(after.operationIds[0]) == false
172:         && ssjrTransferValidOperationId(after.operationIds[0])
173:         && after.operationTypes[0] == 'start-window'
174:         && ssjrTransferValidHash(after.operationHashes[0])
175:         && after.baseRevisions[0] == 0
176:         && after.actorRoles[0] == after.coordinatorRole
177:         && after.coordinatorRole == ssjrActorRole(rivalryId)
178:         // Codex R87-E-01: a season's window opens only after the previous season was committed and acknowledged by both
179:         // phones, so a wrong season number from a buggy caller can never create a future season. One lookup per START
180:         // (seasons 2 to 10), never on later ledger writes or listener deliveries.
181:         && (after.seasonNumber == 1
182:           || get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.seasonNumber - 1))).data.phase == 'ACKNOWLEDGED');
183:     }
184:     // R87 roulette marks: a pre-window mark document (phase NOT_STARTED) is never a ledger to update (START from it is
185:     // ssjrTransferStartAfterSpins). The phase is tested before the ledger function's let bindings run: measured on the emulator,
186:     // START from a two-mark document was refused while those bindings ran against it.
187:     function ssjrTransferValidUpdate(rivalryId, transferId) {
188:       return resource.data.phase != 'NOT_STARTED' && ssjrTransferValidLedgerUpdate(rivalryId, transferId);
189:     }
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
### lines 264-340
```
264:     // JOB-1051: a role document written by r66 has no salt keys; a salted one has both (each null or 64 lowercase hex). Never only one.
265:     function ssjrTransferPrivateExactKeys(root) {
266:       return root.keys().hasOnly([
267:         'schemaVersion','objectType','rivalryId','seasonNumber','managerRole','guesses','signings',
268:         'guessLockedAt','signingLockedAt','activeSessionId','updatedAt','updatedByDeviceId',
269:         'guessSalt','signingSalt'
270:       ])
271:         && (root.keys().hasAll(['guessSalt','signingSalt']) || !root.keys().hasAny(['guessSalt','signingSalt']));
272:     }
273:     function ssjrTransferPrivateBase(root, rivalryId, transferId, managerRole) {
274:       return ssjrTransferPrivateExactKeys(root)
275:         && root.schemaVersion == 1
276:         && root.objectType == 'sharedTransferChallengeRole'
277:         && root.rivalryId == rivalryId
278:         && ssjrTransferSeasonMatches(transferId, root.seasonNumber)
279:         && root.managerRole == managerRole
280:         && managerRole == ssjrActorRole(rivalryId)
281:         && ssjrTransferGuessesValid(root.guesses)
282:         && (root.signings == null || ssjrTransferSigningsValid(root.signings))
283:         && root.guessLockedAt is timestamp
284:         && (root.signingLockedAt == null || root.signingLockedAt is timestamp)
285:         && root.updatedAt == request.time
286:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
287:     }
288:     function ssjrTransferPublicAfter(rivalryId, transferId) {
289:       return getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
290:     }
291:     function ssjrTransferPrivateCreateValid(rivalryId, transferId, managerRole) {
292:       let after = request.resource.data;
293:       let public = ssjrTransferPublicAfter(rivalryId, transferId);
294:       let i = public.revision - 1;
295:       return ssjrTransferPrivateBase(after, rivalryId, transferId, managerRole)
296:         && after.signings == null
297:         && after.signingLockedAt == null
298:         && ssjrTransferValidSalt(after.get('guessSalt', null))
299:         && after.get('signingSalt', null) == null
300:         && after.guessLockedAt == request.time
301:         && public.operationTypes[i] == 'lock-guesses'
302:         && public.actorRoles[i] == managerRole
303:         && managerRole in public.guessLockedRoles
304:         && public.activeSessionId == after.activeSessionId
305:         && public.updatedByDeviceId == after.updatedByDeviceId
306:         && public.updatedAt == request.time;
307:     }
308:     // R93-07: one diff instead of an exact key list plus seven equalities. The stored document was created with exact keys
309:     // (ssjrTransferPrivateBase), so a lock may change or add only these keys; schemaVersion, objectType, rivalryId,
310:     // seasonNumber, managerRole, guesses and guessLockedAt stay exactly as stored. guessSalt may only appear as null on an
311:     // r66 document (the equality below), and the salt keys stay both-or-neither.
312:     function ssjrTransferPrivateUpdateValid(rivalryId, transferId, managerRole) {
313:       let before = resource.data;
314:       let after = request.resource.data;
315:       let public = ssjrTransferPublicAfter(rivalryId, transferId);
316:       let i = public.revision - 1;
317:       return after.diff(before).affectedKeys().hasOnly(['signings','signingLockedAt','signingSalt','guessSalt','updatedAt','updatedByDeviceId','activeSessionId'])
318:         && (after.keys().hasAll(['guessSalt','signingSalt']) || !after.keys().hasAny(['guessSalt','signingSalt']))
319:         && managerRole == before.managerRole
320:         && managerRole == ssjrActorRole(rivalryId)
321:         && after.get('guessSalt', null) == before.get('guessSalt', null)
322:         && before.get('signingSalt', null) == null
323:         && ssjrTransferValidSalt(after.get('signingSalt', null))
324:         && before.signings == null
325:         && before.signingLockedAt == null
326:         && ssjrTransferSigningsValid(after.signings)
327:         && after.signingLockedAt == request.time
328:         && after.updatedAt == request.time
329:         // Codex R87-E-04: three r87 signing rows (overall + position) took the full check past the 1,000-expression limit,
330:         // so a normal three-signing lock was denied. The linked public ledger write in the same transaction (updatedAt ==
331:         // request.time, same session and device, this role as the actor) already runs the full ssjrWriteAuthorityValid pair
332:         // envelope; this private half keeps the actor, account, device and ACTIVE-session checks, as season commits do.
333:         && ssjrActorWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId)
334:         && public.operationTypes[i] == 'lock-signings'
335:         && public.actorRoles[i] == managerRole
336:         && managerRole in public.signingLockedRoles
337:         && public.activeSessionId == after.activeSessionId
338:         && public.updatedByDeviceId == after.updatedByDeviceId
339:         && public.updatedAt == request.time;
340:     }
```
### lines 444-474
```
444:     function ssjrTransferPrivateReadable(rivalryId, transferId, managerRole) {
445:       let public = get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
446:       return ssjrEntitled(rivalryId)
447:         && (managerRole == ssjrActorRole(rivalryId) || public.phase == 'COMPLETED');
448:     }
449: // SSJR_TRANSFER_CHALLENGE_FUNCTIONS_END
450: 
451: // SSJR_TRANSFER_CHALLENGE_MATCH_BEGIN
452:       match /transferChallenges/{transferId} {
453:         allow get: if ssjrEntitled(rivalryId);
454:         allow list, delete: if false;
455:         allow create: if ssjrTransferValidCreate(rivalryId, transferId);
456:         allow update: if ssjrTransferValidUpdate(rivalryId, transferId);
457:         // R87 roulette marks (RT5-FLOW-02): a member's own pre-window mark, and START from a document holding both marks.
458:         allow create: if ssjrTransferSpinCreate(rivalryId, transferId);
459:         allow update: if ssjrTransferSpinUpdate(rivalryId, transferId) || ssjrTransferStartAfterSpins(rivalryId, transferId);
460: 
461:         // F2-02: the durable record of both marks, written once by START.
462:         match /roulette/{docId} {
463:           allow get: if ssjrEntitled(rivalryId);
464:           allow list, update, delete: if false;
465:           allow create: if ssjrTransferRouletteRecordCreate(rivalryId, transferId, docId);
466:         }
467: 
468:         match /roles/{managerRole} {
469:           allow get: if ssjrTransferPrivateReadable(rivalryId, transferId, managerRole);
470:           allow list, delete: if false;
471:           allow create: if ssjrTransferPrivateCreateValid(rivalryId, transferId, managerRole);
472:           allow update: if ssjrTransferPrivateUpdateValid(rivalryId, transferId, managerRole);
473:         }
474:       }
```

## FILE: js/sparkPrivatePairing.js (1821 lines in total)
### lines 1246-1269
```javascript
1246:   // Documents the Rules make immutable once settled are kept: a season's published results (revision 2) and each manager's
1247:   // published result (create-only), and a season commit once ACKNOWLEDGED (revision 3). None of them can be updated or
1248:   // deleted again, so the history of past seasons is read once per page instead of on every check.
1249:   function fsbImmutable(path,snapshot){
1250:     try{
1251:       if(!snapshot||typeof snapshot.exists!=="function"||!snapshot.exists())return false;
1252:       if(/^rivalries\/[^/]+\/seasonResults\/[^/]+\/roles\/[^/]+$/.test(path))return true;
1253:       const value=snapshot.data();
1254:       if(/^rivalries\/[^/]+\/seasonResults\/[^/]+$/.test(path))return Boolean(value&&value.revision===2);
1255:       if(/^rivalries\/[^/]+\/seasonCommits\/[^/]+$/.test(path))return Boolean(value&&value.phase==="ACKNOWLEDGED"&&value.revision===3);
1256:       // r84: a confirmed setup (revision 6 is the last) and a ready Career Start (revision 2 is the last) never change again.
1257:       if(/^rivalries\/[^/]+\/sharedSetup\/authoritative$/.test(path))return Boolean(value&&value.schemaVersion===1&&value.objectType==="sharedSetupLedger"&&value.revision===6&&value.phase==="SHOWDOWN_CONFIRMED");
1258:       if(/^rivalries\/[^/]+\/careerStart\/authoritative$/.test(path))return Boolean(value&&value.schemaVersion===1&&value.objectType==="sharedCareerStart"&&value.revision===2&&value.phase==="CAREER_START_READY");
1259:       // r86 red team #18: the league projection is create-only, and a COMPLETED season transfer has no further transition
1260:       // (every update needs WINDOW_OPEN, GUESS_ENTRY or SIGNING_ENTRY before it) and cannot be deleted.
1261:       if(/^rivalries\/[^/]+\/sharedSetup\/leagueProjection$/.test(path))return true;
1262:       if(/^rivalries\/[^/]+\/transferChallenges\/[^/]+$/.test(path))return Boolean(value&&value.phase==="COMPLETED");
1263:       // r100 read cut B (B4): a manager's private Transfer War document is created by LOCK MY GUESSES and updated once, by LOCK
1264:       // MY SIGNINGS (the Rules allow an update only while signings and signingLockedAt are still empty, and no delete); once
1265:       // it holds both, it never changes again, so its copy is kept like the COMPLETED season document above.
1266:       if(/^rivalries\/[^/]+\/transferChallenges\/[^/]+\/roles\/(playerOne|playerTwo)$/.test(path))return Boolean(value&&value.objectType==="sharedTransferChallengeRole"&&value.signingLockedAt!==null&&value.signingLockedAt!==undefined&&Array.isArray(value.signings));
1267:     }catch(_error){}
1268:     return false;
1269:   }
```

## FILE: js/squadSheetStep.js (542 lines in total)
### lines 137-257
```javascript
137:   // Waits for the rival's locked "pre" document: a listener (a timed read when none is available), stopped while the page is
138:   // hidden and as soon as the document is in. onDoc(data) once; onError(error) on a refused or failed read.
139:   async function sqsWatch(io,ctx,onDoc,onError){
140:     const role=sqsOther(ctx.managerRole),key=sqsPointKey(ctx,role,ctx.season,"pre"),kept=sqsKept(key);
141:     if(kept){onDoc(kept);return ()=>{};}
142:     let stopped=false,stop=()=>{};
143:     const take=raw=>{if(stopped||!raw)return;const data=sqsParse(raw,ctx.season,"pre",role);if(!data){onError({code:"SQUAD_BAD_DOCUMENT"});return;}sqsKeep(key,data);stopped=true;try{stop();}catch(_error){}onDoc(data);};
144:     const api=await sqsSnapshotApi(io);
145:     if(api){
146:       const ref=api===io.sdk?sqsRef(io,ctx.season,"pre",role):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,sqsDocId(ctx.season,"pre",role));
147:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (its copy only turns fromCache): B1's listener fault (#1579)
148:       // left Squad Management waiting on the rival's lock for good. While the copy is from cache the rival's document is read
149:       // (one billed read each): every 4 s for the first minute, then every 8 s; none while the page is hidden or the phone is
150:       // offline, and 30 s after a failed read. Worst case, a stream dead for 5 minutes on a visible page: 15 + 30 = 45 reads.
151:       let live=true,bridging=false,served=false;
152:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?POLL_MS:BRIDGE_FIRST_MS;
153:         try{while(!stopped&&!live){await sqsWait(next);if(stopped||live)break;
154:           if(doc0?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
155:           sqsServerNext(io,ctx.season,"pre",role);const read=await sqsGet(io,ctx,role,ctx.season,"pre",false);if(stopped||live)break;
156:           if(!read.ok){next=BRIDGE_FAILED_MS;continue;}if(read.data){take(read.data);break;}
157:           next=Date.now()-since<BRIDGE_FAST_FOR_MS?POLL_MS:BRIDGE_SLOW_MS;}}finally{bridging=false;}};
158:       const doc0=sqsDoc();
159:       stop=api.onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.exists())take(snap.data());},error=>{if(!stopped)onError(error);});
160:       return ()=>{stopped=true;try{stop();}catch(_error){}};
161:     }
162:     const doc=sqsDoc();
163:     void (async()=>{
164:       while(!stopped){
165:         if(!doc||doc.visibilityState!=="hidden"){
166:           const read=await sqsGet(io,ctx,role,ctx.season,"pre",false);
167:           if(stopped)return;
168:           if(!read.ok){onError(read.error);return;}
169:           if(read.data){take(read.data);return;}
170:         }
171:         await sqsWait(POLL_MS);
172:       }
173:     })();
174:     return ()=>{stopped=true;};
175:   }
176: 
177:   // ---------- the chain: events from the Transfer War history, then js/squadSheet.js replay ----------
178:   // Season k's events for one manager: his Roulette shot (the saved spin outcome), his signings the rival guessed, his kept
179:   // signings ({name, overall, position}).
180:   const sqsPlayerId=row=>isInt(row.playerId)&&row.playerId>=1&&row.playerId<=999999?{playerId:row.playerId}:{};
181:   function sqsEvents(result,role){
182:     const rows=result&&result.verdicts&&Array.isArray(result.verdicts[role])?result.verdicts[role]:null;
183:     if(!rows)return null;
184:     const hit=result.hits&&result.hits[role];
185:     // R94-04: the hit slot, and (pid) which of two namesakes of one window that season's locked board named there (sqsShotPids).
186:     const shot=hit&&hit.fired===true&&typeof hit.hitName==="string"&&hit.hitName.trim()?{name:hit.hitName.trim(),number:isInt(hit.hitNumber)?hit.hitNumber:null,signedSeason:isInt(hit.hitSignedSeason)&&hit.hitSignedSeason>=1&&hit.hitSignedSeason<=10?hit.hitSignedSeason:null,slot:isInt(hit.hitSlot)?hit.hitSlot:null,...(isInt(hit.pid)&&hit.pid>=0?{pid:hit.pid}:{})}:null;
187:     return {
188:       shot,
189:       // R92-01: each row's SoFIFA playerId rides along, so the squad engine bars the exact man as the Transfer War LOCK does.
190:       released:rows.filter(r=>r&&r.release===true&&typeof r.name==="string"&&r.name.trim()).map(r=>({name:r.name.trim(),...sqsPlayerId(r)})),
191:       kept:rows.filter(r=>r&&r.release===false&&typeof r.name==="string"&&r.name.trim()&&isInt(r.overall)).map(r=>({name:r.name.trim(),overall:r.overall,position:typeof r.position==="string"?r.position:null,...sqsPlayerId(r)})),
192:       signed:rows.filter(r=>r&&r.release===false&&typeof r.name==="string"&&r.name.trim()).map(r=>({name:r.name.trim(),...sqsPlayerId(r)}))
193:     };
194:   }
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
206:       let data=sqsKept(sqsPointKey(ctx,role,k,"pre"))||null;
207:       if(!data&&io){const read=await sqsGet(io,ctx,role,k,"pre",true);data=read.ok?read.data:null;}
208:       const pid=data?S.docShotPid(data,hit):null;
209:       if(pid!==null)results[k]={...result,hits:{...result.hits,[role]:{...hit,pid}}};
210:     }
211:   }
212:   async function sqsHistory(ctx,io){
213:     const last=ctx.stage==="post"?ctx.season:ctx.season-1,results=[null];
214:     for(let k=1;k<=last;k+=1){
215:       let result=null;try{result=await ctx.verdicts(k);}catch(_error){result=null;}
216:       if(!result||result.ok!==true||!result.verdicts)return {ok:false,season:k};
217:       // A season whose spin mark lost its outcome (the mark is there, the shot is not): the shot is replayed from that
218:       // season's two locked squads and its Chamber Men cylinders (ctx.replayHits, the roulette engine), never guessed.
219:       const missing=ROLES.filter(role=>!result.hits||!result.hits[role]);
220:       if(missing.length){
221:         let replayed=null;try{replayed=typeof ctx.replayHits==="function"?await ctx.replayHits(k):null;}catch(_error){replayed=null;}
222:         if(!replayed||missing.some(role=>!replayed[role]))return {ok:false,season:k,reason:"SHOT"};
223:         result={...result,hits:{...(result.hits||{}),...Object.fromEntries(missing.map(role=>[role,replayed[role]]))}};
224:       }
225:       results.push(result);
226:     }
227:     try{await sqsShotPids(ctx,io,results);}catch(_error){}// (never holds up a screen: the engine's own rule then)
228:     return {ok:true,results};
229:   }
230:   // The screens before (season, stage), latest first.
231:   function sqsEarlier(season,stage){
232:     const out=[];
233:     let k=season,s=stage;
234:     for(;;){
235:       if(s==="post")s="pre";else{k-=1;s="post";}
236:       if(k<1)return out;
237:       out.push([k,s]);
238:     }
239:   }
240:   // One manager's sheet for one screen: the latest of his stored documents at or before it (kept or read), then the replay.
241:   // {ok:true, proposal, sheet, auto} (sheet: the locked one, else null) or {ok:false, reason, season}.
242:   async function sqsBuild(ctx,io,role,history){
243:     const S=sqsEngine(),events=history.results.map(r=>r?sqsEvents(r,role):null);
244:     if(events.slice(1).some(e=>!e))return {ok:false,reason:"VERDICTS"};
245:     const docs={};
246:     const here=await sqsGet(io,ctx,role,ctx.season,ctx.stage,false);
247:     if(!here.ok)return {ok:false,reason:"READ",error:here.error};
248:     if(here.data)docs[`${ctx.season}_${ctx.stage}`]=here.data;
249:     else for(const [k,s] of sqsEarlier(ctx.season,ctx.stage)){
250:       const read=await sqsGet(io,ctx,role,k,s,true);
251:       if(!read.ok)return {ok:false,reason:"READ",error:read.error};
252:       if(read.data){docs[`${k}_${s}`]=read.data;break;}
253:     }
254:     const out=S.replay({club:ctx.clubs[role],special:ctx.special,season:ctx.season,stage:ctx.stage,events,docs});
255:     if(out.error)return {ok:false,reason:out.error,season:out.season};
256:     return {ok:true,proposal:out.proposal,sheet:out.sheet,doc:here.data||null,auto:out.auto};
257:   }
```
### lines 345-456
```javascript
345:   // The screen: editable until LOCK, then (before the Roulette) waiting for the rival's lock; NEXT goes on.
346:   // Resolves "next", "back" or {retry, text, error} (a fault after the screen showed: the caller asks TRY AGAIN).
347:   function sqsScreen(ctx,io,history,built){
348:     return new Promise(resolve=>{
349:       const S=sqsEngine(),Screen=root.CareerModeSquadScreen,rival=sqsOther(ctx.managerRole),rivalName=NAMES[rival];
350:       const {stage,shell,status}=sqsShell(ctx,"Squad Management");
351:       const host=sqsEl("div","sqHost"),actions=sqsEl("div","sqActions");
352:       const next=sqsEl("button","menuButton sqNext",NEXT_WORD[ctx.stage]);next.type="button";next.hidden=true;next.disabled=true;
353:       const back=sqsEl("button","sqBack","BACK TO SHOWDOWN HOME");back.type="button";
354:       actions.append(next,back);shell.append(host,actions);
355:       let stopWatch=null,done=false;
356:       const finish=answer=>{if(done)return;done=true;if(pending===finish)pending=null;try{stopWatch?.();}catch(_error){}resolve(answer);};
357:       pending=finish;
358:       back.addEventListener("click",()=>{back.disabled=true;finish("back");});
359:       // After NEXT the stage stays up (no flash) until the next screen is on top of it; it says so to assistive tech and tests.
360:       next.addEventListener("click",()=>{if(next.disabled)return;next.disabled=true;stage.dataset.state="leaving";stage.setAttribute("aria-hidden","true");finish("next");});
361:       const say=text=>{status.textContent=text;};
362:       const ready=sheets=>{
363:         if(sheets)boardsMemo.set(`${ctx.rivalryId}|${ctx.season}`,sheets);
364:         next.hidden=false;next.disabled=false;
365:         // The way on sits under the squad: bring it into view (the page scrolls; nothing is hidden).
366:         try{next.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(_error){}
367:         say(ctx.stage==="pre"?`Both squads are locked. ${rivalName}'s squad shows on the Russian Roulette board.`:"Your squad is locked for next season.");
368:       };
369:       const afterLock=data=>{
370:         sqsDropDraft(ctx);
371:         if(ctx.stage!=="pre"){ready(null);return;}
372:         // M1 (2.4.0 hunt): the rival's phone spun this season's roulette on an older version (ctx.rivalBehind, the version on his
373:         // spin mark, the roulette's own signal), so it shows him no squad screen: the wait says to update it, in the roulette's words.
374:         say(`Your squad is locked. Waiting for ${rivalName} to lock his squad.${ctx.rivalBehind===true?` Update the game on ${rivalName}'s phone: close it fully and open it again.`:""}`);
375:         void sqsWatch(io,ctx,rivalData=>{
376:           if(done)return;
377:           const own=sqsBuildLocked(ctx,history,data),theirs=sqsRivalBoard(ctx,history,rivalData);
378:           if(!own||!theirs){finish({retry:true,text:"The two squads could not be put on the Roulette board. Nothing was spun. Try again."});return;}
379:           ready({[ctx.managerRole]:own,[rival]:theirs});
380:         },error=>{if(!done)finish({retry:true,text:`${rivalName}'s squad could not be read. Check the connection and try again.`,error});}).then(stop=>{if(done)stop();else stopWatch=stop;});
381:       };
382:       const sheet=built.sheet||built.proposal;
383:       const mounted=Screen.mount(host,{sheet,club:ctx.clubs[ctx.managerRole],rival:ctx.clubs[rival],locked:Boolean(built.sheet),draft:built.sheet?null:sqsDraft(ctx),
384:         onLock:async locked=>{
385:           if(done)return {ok:false,reason:"This Showdown has ended. Nothing was saved."};
386:           const doc={...S.toDoc(locked),schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:ctx.rivalryId,seasonNumber:ctx.season,stage:ctx.stage,role:ctx.managerRole};
387:           // Sol S-SQ-01: a squad the store refuses whatever the connection (a document past a save limit) is never sent, and the
388:           // screen says so: never "check the connection". The store's own refusal says it is not the connection either.
389:           if(!sqsParse(doc,ctx.season,ctx.stage,ctx.managerRole))return {ok:false,reason:LOCK_TOO_BIG};
390:           let result;
391:           try{result=await sqsCreate(io,ctx,doc,()=>!done);}catch(error){result={ok:false,error};}
392:           if(done)return {ok:false,reason:"This Showdown has ended."};
393:           if(!result.ok){const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(result.error);return {ok:false,reason:quota||(sqsRefused(result.error)?LOCK_REFUSED:"Could not save your squad. Check the connection and try again.")};}
394:           // Locked on another device first: that squad stands, and the screen shows it.
395:           if(result.existing){finish({reload:true});return {ok:true,reason:"Your squad was already locked on another device."};}
396:           afterLock(result.data);
397:           return {ok:true,reason:"Squad locked."};
398:         }});
399:       if(!mounted){finish({retry:true,text:"The squad screen could not load. Try again."});return;}
400:       sqsDoc().body.append(stage);sqsChamberDown();sqsLoadingOff();
401:       if(built.sheet)afterLock(built.doc);
402:       else say(ctx.stage==="pre"?`Set your squad for Season ${ctx.season}, then lock it. Your XI and subs 1-4 go on the Russian Roulette board. ${rivalName} cannot see it here.`:"Your kept signings are in and the Roulette's shot has left. Set your squad, then lock it.");
403:     });
404:   }
405:   // This manager's own Roulette board from his locked document (the same rebuild the rival's phone makes of it).
406:   function sqsBuildLocked(ctx,history,data){
407:     const S=sqsEngine(),role=ctx.managerRole,events=history.results.map(r=>r?sqsEvents(r,role):null);
408:     const out=S.replay({club:ctx.clubs[role],special:ctx.special,season:ctx.season,stage:ctx.stage,events,docs:{[`${ctx.season}_${ctx.stage}`]:data}});
409:     if(out.sheet)return sqsBoardOf(out.sheet);
410:     const rows=S.boardFromDoc(data,out.auto||null);
411:     return rows?{formation:data.formation,board:rows.map(row=>({...row,positions:row.positions.slice()}))}:null;
412:   }
413: 
414:   // r91: the Transfer War's player list (js/playerSearch.js fetches and parses it at idle, the worker keeps it) starts loading
415:   // while the managers set their squads, so the name search is ready when the Transfer War opens. Nothing waits on it.
416:   function sqsWarmPlayerList(){try{if(typeof root.ensureTransferPlayerList==="function")root.ensureTransferPlayerList(null);}catch(error){}}
417:   async function sqsRunNow(ctx,io){
418:     if(!sqsApplies(ctx))return true;
419:     // Seen to the end on this phone (locked, and before the Roulette both locked): straight on. The Roulette still gets both
420:     // boards from the kept documents (boards()).
421:     if(sqsIsDone(ctx))return true;
422:     const gen=endGen,ended=()=>gen!==endGen;stageRivalry=String(ctx.rivalryId||"");
423:     for(;;){
424:       sqsLoadingOn();
425:       let answer;
426:       if(!await sqsEnsure())answer={retry:true,text:"The squad screen could not load. Check the connection and try again."};
427:       else if(ended())return false;
428:       else{
429:         const history=await sqsHistory(ctx,io);
430:         const built=ended()?null:history.ok?await sqsBuild(ctx,io,ctx.managerRole,history):{ok:false,reason:history.reason==="SHOT"?"SHOT":"VERDICTS",season:history.season};
431:         if(ended())return false;
432:         if(!built.ok)answer={retry:true,text:sqsReadText(built),error:built.error};
433:         // After the Transfer War nobody waits for anyone: a squad already locked (on another device) is simply kept.
434:         else if(built.sheet&&ctx.stage==="post"){sqsMarkDone(ctx);return true;}
435:         else{if(ctx.stage==="pre")sqsWarmPlayerList();answer=await sqsScreen(ctx,io,history,built);}
436:       }
437:       if(answer==="end"||ended())return false;
438:       if(answer==="next"){sqsMarkDone(ctx);return true;}
439:       if(answer==="back"){wentHome=true;return false;}
440:       if(answer&&answer.reload)continue;
441:       const choice=await sqsAsk(ctx,answer||{text:"Something went wrong. Try again."});
442:       if(choice==="end"||ended())return false;
443:       if(choice==="back"){wentHome=true;return false;}
444:     }
445:   }
446:   // Resolves true when the next screen may open, false when the manager went back to Showdown Home (the caller then keeps the
447:   // next screen shut). Never rejects. The stage stays up until close(), so nothing flashes between it and the next screen.
448:   function sqsRun(ctx,io){
449:     if(running)return running;
450:     wentHome=false;
451:     running=sqsRunNow(ctx,io).catch(()=>false).then(go=>{
452:       if(!go){sqsClose();if(wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);}
453:       return go;
454:     }).finally(()=>{running=null;});
455:     return running;
456:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 384-418
```
384:     // r91 Squad Management (2.4.0, Nik 2026-11-11; js/squadSheet.js, js/squadSheetStep.js): twice a season each manager locks
385:     // his squad, "pre" after Chamber Men (its XI and subs 1-4 are his Russian Roulette board) and "post" after the Transfer
386:     // War. One create-only document per manager per screen, rivalries/{rid}/squadSheets/season_N_<stage>_<role>, written
387:     // only by that manager: his 18 (XI in slot order, then 7 subs) as flat lists, and his cumulative departures and reported
388:     // overalls (flat lists: a map hit the expression ceiling in r87). The squad rules (lines, flex, nobody better hidden) are
389:     // checked on both phones; the Rules hold the shape, the owner and the season. Lookups: the rivalry only.
390:     function ssjrSquadSheetCreateValid(rivalryId, sheetId) {
391:       let after = request.resource.data;
392:       return after.keys().size() == 21
393:         && after.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','stage','role','formation','names','numbers','signed','outNames','outNumbers','outSigned','outReasons','outSeasons','ovNames','ovNumbers','ovSigned','ovValues','engine','lockedAt'])
394:         && after.schemaVersion == 1
395:         && after.objectType == 'sharedSquadSheet'
396:         && after.rivalryId == rivalryId
397:         && after.seasonNumber is int && after.seasonNumber >= 1 && after.seasonNumber <= 10
398:         && after.stage in ['pre', 'post']
399:         && after.role in ['playerOne', 'playerTwo']
400:         && sheetId == 'season_' + string(after.seasonNumber) + '_' + after.stage + '_' + after.role
401:         && after.formation is string && after.formation.size() >= 3 && after.formation.size() <= 24
402:         && after.names is list && after.names.size() == 18
403:         && after.numbers is list && after.numbers.size() == 18
404:         && after.signed is list && after.signed.size() == 18
405:         && after.outNames is list && after.outNames.size() <= 100
406:         && after.outNumbers is list && after.outNumbers.size() == after.outNames.size()
407:         && after.outSigned is list && after.outSigned.size() == after.outNames.size()
408:         && after.outReasons is list && after.outReasons.size() == after.outNames.size()
409:         && after.outSeasons is list && after.outSeasons.size() == after.outNames.size()
410:         && after.ovNames is list && after.ovNames.size() <= 150
411:         && after.ovNumbers is list && after.ovNumbers.size() == after.ovNames.size()
412:         && after.ovSigned is list && after.ovSigned.size() == after.ovNames.size()
413:         && after.ovValues is list && after.ovValues.size() == after.ovNames.size()
414:         && after.engine is string && after.engine.size() <= 16
415:         && after.lockedAt == request.time
416:         && ssjrEntitled(rivalryId)
417:         && after.role == ssjrActorRole(rivalryId);
418:     }
```
### lines 446-450
```
446:       match /squadSheets/{sheetId} {
447:         allow get: if ssjrEntitled(rivalryId);
448:         allow list, update, delete: if false;
449:         allow create: if ssjrSquadSheetCreateValid(rivalryId, sheetId);
450:       }
```

(End of packet FR6. Answer with the report only.)

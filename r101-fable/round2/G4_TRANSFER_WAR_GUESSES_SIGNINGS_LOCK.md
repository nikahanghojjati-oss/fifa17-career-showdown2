# Fable 5.2 bounded hunt G4: Transfer War guesses, signings and LOCK: private, refused rightly, each lock once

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
After the window, each manager privately guesses the rival's signings (LOCK MY GUESSES) and enters his own signings (LOCK MY SIGNINGS) into his private document `transferChallenges/season_N/roles/{role}`. The verdicts show once both have locked. Refusals keep the rules: a player shot in this season's RRR (`pstcRouletteBlocked`, `pstcBlockedNow`) or already at the club can NOT be signed; the Special Player never comes from the manager's own club; Special Player namesakes can't be signed (Transfer War RULE, #1689).
- Drafts of guesses and signings are kept on the device (`pstcSave*Draft`, `pstcRestore*Draft`).
- **Locks:** W3 tap memory resends a lock once after a reload, only in the same phase with his lock still open (`pstcTapResend`); #1626 retries by itself when the connection is back; `PSTC_RACE_CODES` turn an ALREADY_LOCKED refusal into a re-read (`pstcOutcomeShown`).
- **Cut B (#1611):** a private document holding both locks is treated as immutable and its copy is kept (`fsbImmutable`).
- **FR6-03 (#1676):** LOCK asks the squad step's own replay (`pstcSquadReplayHits`) when a season's shot mark is bare; it refuses with TRY AGAIN if it cannot run.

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
- Then one block per finding: ID (G4-01, G4-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Each lock once.** Can LOCK MY GUESSES or LOCK MY SIGNINGS land twice, never land, or land in the wrong phase (a double tap, the W3 resend, the #1626 retry, both managers locking at once, a lock sent as the phase changes)? Can a refusal leave the screen with no way forward, or show success that did not happen (`pstcMutate`, `pstcSavedRetry`, `pstcErrorText`)?
2. **Privacy.** Can either manager's guesses or signings be shown, read or inferred by the other before both locked (verdict rows, `pstcRenderVerdictCard`, drafts in storage, a fresh phone's replay, the Rules' `ssjrTransferPrivateReadable`)?
3. **Refused rightly.** Can a shot player, a player already at the club, his own-club Special Player or a Special Player namesake be signed? Can a normal, allowed signing be refused (a namesake of a shot player who is a different man, a player shot in an EARLIER season, a reload that lost the shot list, `pstcReplayMissingHits`)? Do the client lists and the Rules' signing rows agree?
4. **Drafts.** Can a restored draft fill another season's or another role's guesses or signings, or a lock send something other than what the screen shows?
5. **Verdicts.** Once both locked, can a phone keep WAITING, show the verdicts twice, or show the wrong verdict (guesses matched against the wrong signings, `stcEvaluateRole`)?

## Known (do not report)
- FR6-01: Special Player namesakes can't be signed is now a Transfer War RULE (#1689); not a bug.
- FR6-03 (bare shot mark) FIXED #1676; FR6-04 ALREADY_LOCKED race codes: NOT A BUG (one refused write, no false error).
- FR6-05: a man signed again while at the club shows twice in the verdict rows (P3, by design SQ-2-03).
- The verdicts show once on a fresh phone, by design (W2).
- H2-01 (failed squad board read) FIXED #1692; FC2-01: sqsGet never throws (NOT A BUG).
- The window and its clock are hunted in G3.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 222-230
```javascript
222:   function pstcOutcomeShown(method,fresh){
223:     const state=fresh&&fresh.state,role=fresh&&fresh.managerRole;if(!state)return false;
224:     if(method==="startWindow")return state.phase!=="NOT_STARTED";
225:     if(method==="requestEndWindow")return state.phase!=="WINDOW_OPEN"||Boolean(state.endRequestedRoles?.includes(role));
226:     if(method==="advanceExpiredWindow")return state.phase!=="WINDOW_OPEN";
227:     if(method==="lockGuesses")return state.phase!=="GUESS_ENTRY"||Boolean(state.guessLockedRoles?.includes(role));
228:     if(method==="lockSignings")return state.phase==="COMPLETED"||Boolean(state.signingLockedRoles?.includes(role));
229:     return false;
230:   }
```
### lines 242-242
```javascript
242:   function pstcErrorText(error,fallback){const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);if(quota)return quota;if(error&&error.repeatedRefusal===true)return PSTC_REFUSED_TEXT;const code=String(error?.code||""),message=String(error?.message||"");if(error&&error.plain===true&&message)return message;if(error&&error.providerResult!==true&&message&&message!==code&&!/\b\w+(?:[-_/]\w+)+\b|[(){}]|undefined|null/.test(message))return message;if(PLAIN_PROVIDER_CODES[code])return PLAIN_PROVIDER_CODES[code];if(/unavailable|deadline|offline|network|aborted/i.test(code))return PSTC_CONNECTION_TEXT;if(/permission/i.test(code))return PSTC_SESSION_TEXT;/* r87: never a raw code on screen */return fallback;}
```
### lines 256-326
```javascript
256:   function pstcTapResend(request){
257:     if(!request||!view||viewContextKey!==request.key||!view.managerRole||busy||pstcReplayPhase())return false;
258:     const memory=pstcTapMemory();if(!memory){void pstcTapMemoryLoad().then(loaded=>{if(loaded&&pstcRequestMatches(request))pstcTapResend(request);});return false;}
259:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
260:     for(const method of ["lockGuesses","lockSignings"]){
261:       const scope=pstcTapScope(method,request);if(!scope||!memory.peek?.(scope))continue;
262:       const note=memory.takeForResend(scope,{pending:pstcTapPending(method),live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
263:       const key=method==="lockGuesses"?"guesses":"signings";
264:       if(!note||!note.payload||!Array.isArray(note.payload[key]))continue;
265:       const once=`${request.key}|${method}`;if(tapResendKey===once)return false;tapResendKey=once;
266:       if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(pstcRequestMatches(request))void pstcMutate(method,{[key]:note.payload[key]},{resend:true});},0);
267:       return true;
268:     }
269:     return false;
270:   }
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
### lines 357-370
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
```
### lines 394-483
```javascript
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
```
### lines 502-508
```javascript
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
### lines 552-569
```javascript
552:   function pstcSaveSigningDraft(role){
553:     const request=pstcRequestContext(),state=view?.state;
554:     if(!request||!state||state.phase!=="SIGNING_ENTRY"||state.signingLockedRoles?.includes(role)||view.managerRole!==role||pstcReplayPhase())return false;
555:     const prefix=pstcRolePrefix(role),rows=[];
556:     for(let slot=1;slot<=3;slot+=1){const name=pstcField(`${prefix}Signing${slot}Name`),ovr=pstcField(`${prefix}Signing${slot}Overall`),pos=pstcField(`${prefix}Signing${slot}Position`),league=pstcField(`${prefix}Signing${slot}League`),nationality=pstcField(`${prefix}Signing${slot}Nationality`);rows.push({slot,name:String(name?.value||""),...(/^[1-9][0-9]{0,5}$/.test(name?.dataset?.playerId||"")?{playerId:Number(name.dataset.playerId)}:{}),overall:String(ovr?.value||""),position:String(pos?.value||""),leagueId:pstcCanonical(league),league:String(league?.value||""),nationalityId:pstcCanonical(nationality),nationality:String(nationality?.value||"")});}
557:     const key=pstcSigningDraftKey(role);if(!key||typeof root.writeStorageValue!=="function")return false;if(!root.writeStorageValue(key,JSON.stringify({version:1,rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role,rows})))return false;signingDraftKey=key;return true;
558:   }
559:   function pstcRestoreSigningDraft(role,own,force=false){
560:     const key=pstcSigningDraftKey(role),request=pstcRequestContext(),state=view?.state;
561:     if(!key||!request||!state||state.phase!=="SIGNING_ENTRY")return false;
562:     const shared=Array.isArray(own?.signings)?own.signings:[];
563:     if(state.signingLockedRoles?.includes(role)||shared.length){pstcRemoveSigningDraft(key);return false;}
564:     let draft;try{draft=JSON.parse((typeof root.readStorageValue==="function"?root.readStorageValue(key):null)||"null");}catch(_error){return false;}
565:     if(!draft||draft.version!==1||draft.rivalryId!==request.rivalryId||Number(draft.seasonNumber)!==request.seasonNumber||draft.role!==role||!Array.isArray(draft.rows))return false;
566:     const prefix=pstcRolePrefix(role);
567:     for(let slot=1;slot<=3;slot+=1){if(shared.some(row=>Number(row.slot)===slot))continue;const row=draft.rows.find(item=>Number(item.slot)===slot);if(!row)continue;const name=pstcField(`${prefix}Signing${slot}Name`),ovr=pstcField(`${prefix}Signing${slot}Overall`),pos=pstcField(`${prefix}Signing${slot}Position`),league=pstcField(`${prefix}Signing${slot}League`),nationality=pstcField(`${prefix}Signing${slot}Nationality`);const fill=node=>node&&(force||!String(node.value||""));if(fill(name)){name.value=String(row.name||"");if(Number.isInteger(row.playerId)&&row.playerId>0)name.dataset.playerId=String(row.playerId);else delete name.dataset.playerId;}if(fill(ovr))ovr.value=String(row.overall||"").replace(/\D/g,"").slice(0,2);if(fill(pos)&&(force||SIGNING_POSITIONS.includes(row.position)))pos.value=SIGNING_POSITIONS.includes(row.position)?row.position:"";if(fill(league)){if(row.leagueId)pstcSetSelector(league,"league",row.leagueId);else{league.value=String(row.league||"");delete league.dataset.canonicalId;delete league.dataset.canonicalLabel;}}if(fill(nationality)){if(row.nationalityId)pstcSetSelector(nationality,"nationality",row.nationalityId);else{nationality.value=String(row.nationality||"");delete nationality.dataset.canonicalId;delete nationality.dataset.canonicalLabel;}}}
568:     signingDraftKey=key;return true;
569:   }
```
### lines 577-600
```javascript
577:   function pstcSaveGuessDraft(role){
578:     const request=pstcRequestContext(),state=view?.state;
579:     if(!request||!state||state.phase!=="GUESS_ENTRY"||state.guessLockedRoles?.includes(role)||view.managerRole!==role||pstcReplayPhase()||typeof root.writeStorageValue!=="function")return false;
580:     const prefix=pstcGuessPrefix(role),rows=[];
581:     for(let slot=1;slot<=3;slot+=1){const type=pstcField(`${prefix}Guess${slot}Type`),value=pstcField(`${prefix}Guess${slot}Value`),kind=String(type?.value||""),text=String(value?.value||"");if(!kind&&!text)continue;rows.push({slot,type:kind,valueId:pstcCanonical(value),value:text});}
582:     if(!rows.length){pstcClearGuessDraft(role);return true;}
583:     const ref=pstcGuessDraftRef(role);if(root.writeStorageValue(pstcGuessDraftKey(ref),JSON.stringify({version:1,rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role,rows}))!==true)return false;guessDraftRef=ref;return true;
584:   }
585:   function pstcRestoreGuessDraft(role,own){
586:     const request=pstcRequestContext(),state=view?.state;
587:     if(!request||!state||state.phase!=="GUESS_ENTRY"||typeof root.readStorageValue!=="function")return false;
588:     if(state.guessLockedRoles?.includes(role)||(Array.isArray(own?.guesses)&&own.guesses.length)){pstcClearGuessDraft(role);return false;}
589:     let saved;try{saved=JSON.parse(root.readStorageValue(pstcGuessDraftKey(pstcGuessDraftRef(role)))||"null");}catch(_error){return false;}
590:     if(!saved||saved.version!==1||saved.rivalryId!==request.rivalryId||Number(saved.seasonNumber)!==request.seasonNumber||saved.role!==role||!Array.isArray(saved.rows))return false;
591:     const prefix=pstcGuessPrefix(role);
592:     for(let slot=1;slot<=3;slot+=1){
593:       const row=saved.rows.find(item=>Number(item?.slot)===slot),type=pstcField(`${prefix}Guess${slot}Type`),value=pstcField(`${prefix}Guess${slot}Value`);
594:       if(!row||!type||!value||String(type.value||"")||String(value.value||""))continue;
595:       const kind=String(row.type||"");if(kind!=="league"&&kind!=="nationality")continue;
596:       type.value=kind;pstcSyncGuessValue(type,value,true);
597:       const text=String(row.value||"").slice(0,120);if(row.valueId||text)pstcSetSelector(value,kind,String(row.valueId||text));
598:     }
599:     guessDraftRef=pstcGuessDraftRef(role);return true;
600:   }
```
### lines 610-610
```javascript
610:   function pstcRenderVerdictCard(role,rows){const target=pstcField(role==="playerOne"?"transferResultsOne":"transferResultsTwo");if(!target)return;target.replaceChildren();const heading=root.document.createElement("h4");heading.textContent=`${pstcManagerName(role)} · ${pstcClubName(role)}`;target.append(heading);if(!rows||!rows.length){const empty=root.document.createElement("p");empty.textContent="No signings were entered.";target.append(empty);return;}rows.forEach(row=>{const item=root.document.createElement("p"),name=root.document.createElement("strong"),status=root.document.createElement("span");name.textContent=row.name;status.textContent=row.release?"RELEASE · MATCHED BY RIVAL GUESS":"KEEP · NO RIVAL GUESS MATCH";item.append(name,root.document.createTextNode(" — "),status);target.append(item);});}
```

## FILE: js/sharedTransferChallenge.js (228 lines in total)
### lines 56-68
```javascript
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
```
### lines 73-95
```javascript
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
```
### lines 145-154
```javascript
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
```
### lines 213-223
```javascript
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
### lines 144-154
```javascript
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
### lines 11-18
```
11:     // JOB-1052: a signing name the reader accepts: 1 to 80 characters and unchanged by JavaScript String.trim() (no leading or trailing
12:     // white space or line terminator: TAB..CR, space, U+00A0, U+1680, U+2000..U+200A, U+2028, U+2029, U+202F, U+205F, U+3000, U+FEFF).
13:     function ssjrTransferValidSigningName(value) {
14:       return value is string
15:         && value.size() >= 1
16:         && value.size() <= 80
17:         && value.matches('^[^\\t-\\r \\x{00A0}\\x{1680}\\x{2000}-\\x{200A}\\x{2028}\\x{2029}\\x{202F}\\x{205F}\\x{3000}\\x{FEFF}]([\\s\\S]*[^\\t-\\r \\x{00A0}\\x{1680}\\x{2000}-\\x{200A}\\x{2028}\\x{2029}\\x{202F}\\x{205F}\\x{3000}\\x{FEFF}])?$');
18:     }
```
### lines 142-166
```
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
```
### lines 217-340
```
217:     function ssjrTransferGuessRowValid(value) {
218:       return value is map
219:         && value.keys().hasOnly(['slot','type','valueId'])
220:         && value.slot is int
221:         && value.slot >= 1
222:         && value.slot <= 3
223:         && (value.type == 'league' || value.type == 'nationality')
224:         && ssjrTransferValidOptionId(value.valueId)
225:         && ((value.type == 'league' && ssjrTransferCatalogLeagueId(value.valueId))
226:           || (value.type == 'nationality' && ssjrTransferCatalogNationalityId(value.valueId)));
227:     }
228:     // R93-07 (hunt T2-1): three rows picked from the name list (overall + position + playerId each) took LOCK MY SIGNINGS past the
229:     // 1,000-expression limit. Same checks, cheaper form: an absent optional key reads as an in-range default (one lookup, one let),
230:     // a key that is present still has to be an int in range (overall 30..99, playerId 1..999999) or one of the 15 positions;
231:     // null, a float, a string or an unknown position is refused as before. The position list is one anchored regex (a list
232:     // literal costs one expression per item); the catalog regexes alone check the ids (they are a subset of the option ids).
233:     function ssjrTransferSigningRowValid(value) {
234:       let overall = value.get('overall', 30);
235:       // r91 (2.4.0): the SoFIFA id of a player picked from the Transfer War autocomplete (optional; a typed name has none).
236:       let playerId = value.get('playerId', 1);
237:       let position = value.get('position', 'GK');
238:       return value is map
239:         && value.keys().hasOnly(['slot','name','leagueId','nationalityId','overall','position','playerId'])
240:         && overall is int && overall >= 30 && overall <= 99
241:         && playerId is int && playerId >= 1 && playerId <= 999999
242:         && position.matches('^(GK|RB|RWB|CB|LB|LWB|CDM|CM|CAM|RM|LM|RW|LW|CF|ST)$')
243:         && value.slot is int
244:         && value.slot >= 1
245:         && value.slot <= 3
246:         && ssjrTransferValidSigningName(value.name)
247:         && ssjrTransferCatalogLeagueId(value.leagueId)
248:         && ssjrTransferCatalogNationalityId(value.nationalityId);
249:     }
250:     function ssjrTransferGuessesValid(value) {
251:       return value is list
252:         && value.size() <= 3
253:         && (value.size() < 1 || ssjrTransferGuessRowValid(value[0]))
254:         && (value.size() < 2 || (ssjrTransferGuessRowValid(value[1]) && value[1].slot != value[0].slot))
255:         && (value.size() < 3 || (ssjrTransferGuessRowValid(value[2]) && value[2].slot != value[0].slot && value[2].slot != value[1].slot));
256:     }
257:     function ssjrTransferSigningsValid(value) {
258:       return value is list
259:         && value.size() <= 3
260:         && (value.size() < 1 || ssjrTransferSigningRowValid(value[0]))
261:         && (value.size() < 2 || (ssjrTransferSigningRowValid(value[1]) && value[1].slot != value[0].slot))
262:         && (value.size() < 3 || (ssjrTransferSigningRowValid(value[2]) && value[2].slot != value[0].slot && value[2].slot != value[1].slot));
263:     }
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
### lines 444-448
```
444:     function ssjrTransferPrivateReadable(rivalryId, transferId, managerRole) {
445:       let public = get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
446:       return ssjrEntitled(rivalryId)
447:         && (managerRole == ssjrActorRole(rivalryId) || public.phase == 'COMPLETED');
448:     }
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

(End of packet G4. Answer with the report only.)

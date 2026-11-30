# Fable 5.2 fix check FX1: Resume never opens Career Start after a failed season read (FR2-01)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the reload / CONTINUE SHOWDOWN / fresh-phone resume paths, `leaveIfEnded`, the Champion paths, the season-1 entry.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FX1-01, FX1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1671 "Resume: an unread season count never opens Career Start (Fable FR2-01)", head `85ac86e9fc0c619a9f33a604dfd7a0b04846d3db`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/shared-journey-reload-resume-contracts.cjs.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier, at RC tip 97ebbf98) | Fix PR |
|---|---|---|---|---|
| FR2-01 | P1 TRACED | CONFIRMED, P1, wider than reported | `localSeasonPlayed()` (js/productionSharedJourneyEntry.js:405) reads the local save, but a shared Showdown's save never records seasons on ANY phone: `rounds` stays [] (pssrCapture takes the confirm) and `currentRound` 1 (js/productionSharedMultiSeasonProgression.js:78). So the r87 S-01 guard (:415) never fired in shared mode: two failed progression reads (resumeFromAuthority retries once, :232) in season 2+ opened Career Start. Contract C3 passed only on an unrealistic `rounds:[{}]` fixture. Fix: a failed read always fails into the retryable entry; a read that did not fail keeps the Career Start fallback. | #1671 |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1671 DIFF: js/productionSharedJourneyEntry.js (+5 -3)
```diff
@@ -410,9 +410,11 @@
     progression.install?.();
     // F1: a season this phone accepted but never continued from reopens on its results (Shared History, CONTINUE, Gazette).
     const resumed=await progression.resumeFromAuthority({holdForReview:true});
-    // r87 arch S-01: an unread season count is not "no season played". When the reads failed and this phone's own save
-    // already holds a played season, Career Start (season 1) is the wrong landing: fail into the retryable entry instead.
-    if(!resumed&&progression.lastError?.()&&localSeasonPlayed()){const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;}
+    // r87 arch S-01: an unread season count is not "no season played": when the reads failed, Career Start (season 1) may be
+    // the wrong landing, so the entry fails into the retryable one instead. Fable FR2-01 (r100): this no longer also asks the
+    // local save, because a shared Showdown's save never records its seasons (rounds stay [] and currentRound 1 on every
+    // phone, a fresh device's rebuilt shell too), so that check never held and a failed read in season 2+ opened Career Start.
+    if(!resumed&&progression.lastError?.()){const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;}
     if(!resumed||!Number.isInteger(resumed.acceptedSeasons)||resumed.acceptedSeasons<0)return false;
     // The Results route is a nicer landing, never a new way to fail: any error here keeps the existing fallback.
     let route=null;try{route=await seasonResultsRoute(resumed);}catch(_error){}
```

## PR #1671 FILE AT HEAD 85ac86e9: js/productionSharedJourneyEntry.js (903 lines in total), the functions around each change and their callers
### lines 386-444
```javascript
386:   // Job 19: a fresh runtime (reload) re-establishes the exact ACTIVE session and then resumes at the
387:   // provider-authoritative active season instead of replaying Career Start and season 1.
388:   // Returns the Season Results route ready to open (or null): opening it is the entry's landing (resumeAcceptedSeason).
389:   async function seasonResultsRoute(resumed){
390:     const confirmed=root.CareerModeProductionSharedShowdownSetup?.getState?.();if(!confirmed||confirmed.ready!==true)return null;
391:     const season=Number(resumed.season),role=confirmed.managerRole,rivalryId=confirmed.rivalryId;
392:     // F1: a Showdown whose seasons are all accepted resumes on its final season's results too: Final Winner and the automatic
393:     // close follow there, as on a phone that never reloaded (it used to land on a SHOWDOWN COMPLETE dashboard with a dead button).
394:     if(!rivalryId||!role||!Number.isInteger(season)||season<1)return null;
395:     // A hint selects a possible route, never gameplay authority. Missing/unavailable storage keeps the full-screen fallback.
396:     let hint=null;try{hint=root.readStorageValue?.(`cms.transferViews.v1:${rivalryId}:${season}:${role}`);}catch(_error){}
397:     if(!hint)return null;
398:     await loadScript("ssjr-production-transfer-challenge","js/productionSharedTransferChallenge.js",()=>root.CareerModeProductionSharedTransferChallenge);
399:     const transfer=root.CareerModeProductionSharedTransferChallenge;await transfer.refresh();
400:     if(!transfer.canResumeResults())return null;
401:     transfer.install();
402:     await loadScript("ssjr-production-season-results-route","js/productionSharedSeasonResultsRoute.js",()=>root.CareerModeProductionSharedSeasonResultsRoute);
403:     const route=root.CareerModeProductionSharedSeasonResultsRoute;route.install();return route;
404:   }
405:   function localSeasonPlayed(){try{const showdown=typeof currentShowdown!=="undefined"?currentShowdown:null;return Boolean(showdown&&(Array.isArray(showdown.rounds)&&showdown.rounds.length>0||Number(showdown.currentRound)>1));}catch(_error){return false;}}
406:   async function resumeAcceptedSeason(entry,confirmed){
407:     await loadScript("ssjr-production-multi-season","js/productionSharedMultiSeasonProgression.js",()=>root.CareerModeProductionSharedMultiSeasonProgression);
408:     const progression=root.CareerModeProductionSharedMultiSeasonProgression;
409:     if(!progression||typeof progression.resumeFromAuthority!=="function")return false;
410:     progression.install?.();
411:     // F1: a season this phone accepted but never continued from reopens on its results (Shared History, CONTINUE, Gazette).
412:     const resumed=await progression.resumeFromAuthority({holdForReview:true});
413:     // r87 arch S-01: an unread season count is not "no season played": when the reads failed, Career Start (season 1) may be
414:     // the wrong landing, so the entry fails into the retryable one instead. Fable FR2-01 (r100): this no longer also asks the
415:     // local save, because a shared Showdown's save never records its seasons (rounds stay [] and currentRound 1 on every
416:     // phone, a fresh device's rebuilt shell too), so that check never held and a failed read in season 2+ opened Career Start.
417:     if(!resumed&&progression.lastError?.()){const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;}
418:     if(!resumed||!Number.isInteger(resumed.acceptedSeasons)||resumed.acceptedSeasons<0)return false;
419:     // The Results route is a nicer landing, never a new way to fail: any error here keeps the existing fallback.
420:     let route=null;try{route=await seasonResultsRoute(resumed);}catch(_error){}
421:     if(!route)return afterSeasonResults(entry,progression,resumed);
422:     // Codex #1658: a held Results landing keeps its fallback. When it runs later (deferred) and Results cannot open, the
423:     // rest of this entry runs then, exactly as it would have now: the dashboard (or the Champion screen), or, with no
424:     // season accepted, the rest of openSharedExperience, with its own failure handling.
425:     return land(entry,async deferred=>{
426:       let routed=false;try{routed=await route.open();}catch(_error){}
427:       if(routed)return true;
428:       if(!deferred)return afterSeasonResults(entry,progression,resumed);
429:       try{if(await afterSeasonResults(entry,progression,resumed)){applyLocalDrawLock();return true;}return await enterAfterResume(entry,confirmed);}
430:       catch(error){return enterFailed(entry,confirmed,error);}
431:     });
432:   }
433:   async function afterSeasonResults(entry,progression,resumed){
434:     if(resumed.heldForReview===true)progression.releaseHeldSeason?.();
435:     // F1: every season accepted and the final results could not open: a closed Showdown shows its Champion screen (or Home),
436:     // never the SHOWDOWN COMPLETE dashboard.
437:     if(resumed.terminal===true&&await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
438:     if(resumed.acceptedSeasons<1)return false;
439:     await land(entry,async()=>{
440:       if(typeof root.navigateTo==="function")await root.navigateTo("dashboard",{addToHistory:false,allowCanonicalFallback:true});else if(typeof root.showScreen==="function")await root.showScreen("dashboard",false);
441:       progression.decorateDashboard?.();
442:     });
443:     return true;
444:   }
```
### lines 684-696
```javascript
684:   async function leaveIfEnded(confirmed,mayRead){
685:     const rivalryId=String(confirmed?.rivalryId||"");if(!validRivalry(rivalryId))return false;
686:     let ended=endedHere(rivalryId);
687:     if(!ended&&mayRead){
688:       let doubt=localSeasonPlayed();try{doubt=doubt||pairSaysClosed(root.CareerModePersistentNikDanielPair?.getState?.(),rivalryId);}catch(_error){}
689:       if(doubt){try{const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);close.install?.();await close.refresh();}catch(_error){}ended=endedHere(rivalryId);}
690:     }
691:     if(!ended)return false;
692:     closePanel();try{root.CareerModeProductionSharedCareerStart?.closePanel?.();}catch(_error){}
693:     try{if(root.CareerModeProductionSharedTerminalClose?.leaveEnded?.(rivalryId))return true;}catch(_error){}
694:     if(typeof root.navigateTo==="function")await root.navigateTo("mainMenu",{addToHistory:false});
695:     return true;
696:   }
```
### lines 736-772
```javascript
736:   async function land(entry,step){
737:     if(entry&&entry.fromHome&&startupCoverGone()&&playerLeftHome(entry)){if(entry.seq===entrySeq)deferredLanding={seq:entry.seq,step,entry};return true;}
738:     return step(false);
739:   }
740:   function landDeferred(){
741:     const due=deferredLanding;if(!due||activeScreen()!=="mainMenu")return;
742:     deferredLanding=null;if(due.seq!==entrySeq||!liveGameKept())return;
743:     // Codex #1658: a held landing that fails on Home (Career Start, the dashboard, the Champion screen, League Roulette) gets the
744:     // entry's own failure handling, as when it failed at once inside openSharedExperience: an ended Showdown goes Home,
745:     // anything else opens GET READY with the error reported once. Never a silent report over a bare Home.
746:     void Promise.resolve().then(()=>due.step(true)).then(()=>applyLocalDrawLock(),error=>enterFailed(due.entry,due.entry.confirmed||null,error)).catch(error=>report("Could not enter the Showdown",error));
747:   }
748:   // What openSharedExperience does once no accepted season resumed (also a held Results landing that could not open).
749:   async function enterAfterResume(entry,confirmed){
750:     if(await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
751:     if(confirmed&&await leaveIfEnded(confirmed,true))return true;
752:     if(confirmed){await land(entry,async()=>{await openCareerStart();if(await leaveIfEnded(confirmed,false))return;applyLocalDrawLock();});return true;}
753:     await loadScript("ssjr-polished-presentation","js/productionSharedShowdownPresentation.js",()=>root.CareerModeProductionSharedShowdownPresentation);
754:     const presentation=root.CareerModeProductionSharedShowdownPresentation;if(!presentation||typeof presentation.activate!=="function")throw new Error("Showdown presentation is unavailable.");
755:     await land(entry,async()=>{await presentation.activate();applyLocalDrawLock();});return true;
756:   }
757:   async function enterFailed(entry,confirmed,error){
758:     // An entry that failed because its Showdown was ended under it (the resume's reads or Career Start's own read hit the
759:     // closed rivalry) goes Home too, instead of GET READY over the ended Showdown's Career Start.
760:     try{if(confirmed&&await leaveIfEnded(confirmed,true))return true;}catch(_error){}
761:     report("Could not enter the Showdown",error);await land(entry,()=>openPanel({routeToRemote:false}));return false;
762:   }
763:   async function openSharedExperience(){
764:     closePanel();let confirmed=null;
765:     const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:Date.now()};deferredLanding=null;
766:     try{
767:       await ensureSaveAuthority();
768:       confirmed=await confirmedSetupSnapshot();entry.confirmed=confirmed;
769:       if(confirmed&&await resumeAcceptedSeason(entry,confirmed)){applyLocalDrawLock();return true;}
770:       return await enterAfterResume(entry,confirmed);
771:     }catch(error){return enterFailed(entry,confirmed,error);}
772:   }
```

## PR #1671 FILE AT HEAD 85ac86e9: js/productionSharedMultiSeasonProgression.js (288 lines in total), context (not changed by the PR)
### lines 10-16
```javascript
10:   const STATUS_ID="sharedMultiSeasonProgressionStatus";
11:   let installed=false,busy=false,provider=null,setupApi=null,historyApi=null,view=null,contextKey="",refreshPromise=null,exposedKey="",exposedSeason=0,dashboardObserver=null,wakePending=false,announcedKey="";
12:   let lastErrorCode="",lastErrorKey="",heldErrorKey="";
13: 
14:   function pmspFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
15:   function pmspShowdown(){try{return typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){return null;}}
16:   function pmspSharedMarker(){const showdown=pmspShowdown();return Boolean(showdown&&showdown.sharedJourney&&showdown.sharedJourney.mode==="shared");}
```
### lines 85-88
```javascript
85:   function pmspRequest(){
86:     const rivalryId=pmspRivalryId();
87:     if(!pmspSharedMarker()||!rivalryId)return null;pmspEnsureCursor();return Object.freeze({rivalryId,key:pmspContextKey(rivalryId)});
88:   }
```
### lines 194-200
```javascript
194:   async function pmspRefreshNow(request=pmspRequest()){
195:     if(!request||!pmspSharedMarker())return null;await pmspEnsureDependencies();if(!pmspContextMatches(request))return null;
196:     await setupApi.refresh();if(!pmspContextMatches(request))return null;
197:     const result=pmspResult(await provider.read(await pmspProviderOptions(request)));if(!pmspContextMatches(request))return null;
198:     if(result.runtimeRevision!=="1.9.1-r13"||String(result.rivalryId)!==request.rivalryId||!["SEASON_READY","SHOWDOWN_COMPLETE"].includes(result.phase)||result.state.runtimeRevision!=="1.9.1-r13"||result.state.rivalryId!==request.rivalryId)pmspFail("MULTI_SEASON_PROJECTION_INVALID");
199:     view=result;contextKey=request.key;pmspNoteLiveSeason(request.rivalryId,Number(result.state.acceptedSeasons));pmspKeepForStandings(request.rivalryId,result);const cursor=pmspEnsureCursor();if(cursor>result.state.acceptedSeasons+1)pmspFail("MULTI_SEASON_CURSOR_AHEAD_OF_AUTHORITY");pmspRender();pmspDecorateDashboard();pmspAnnounce(request);return view;
200:   }
```
### lines 212-212
```javascript
212:   function pmspRefresh(){const request=pmspRequest();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;contextKey=request.key;busy=true;const current=pmspRefreshNow(request).then(value=>{if(pmspContextMatches(request)){lastErrorCode="";lastErrorKey="";heldErrorKey="";}return value;},error=>{const code=String(error?.code||"MULTI_SEASON_REFRESH_FAILED").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);if(!pmspContextMatches(request))return null;const key=`${request.key}|${code}`;lastErrorCode=code;if(key!==lastErrorKey&&key!==heldErrorKey){heldErrorKey=key;return null;}heldErrorKey="";if(key!==lastErrorKey)pmspReport("Could not refresh season progress",error);lastErrorCode=code;lastErrorKey=key;return null;}).finally(()=>{busy=false;if(refreshPromise===current)refreshPromise=null;pmspRender();if(wakePending){wakePending=false;root.setTimeout?.(pmspWake,0);}});refreshPromise=current;return current;}
```
### lines 230-247
```javascript
230:   async function pmspResumeFromAuthority(options={}){
231:     if(!pmspSharedMarker())return null;
232:     let result=await pmspRefresh();if(!result)result=await pmspRefresh();
233:     const request=pmspRequest(),state=view?.state;
234:     if(!result||!request||!view||view.authoritative!==true||!state||String(view.rivalryId||"")!==request.rivalryId)return null;
235:     const total=Number(state.totalSeasons),accepted=Number(state.acceptedSeasons);
236:     const held=options?.holdForReview===true&&pmspHoldsForReview(request.rivalryId,accepted,total,state.terminal);
237:     const target=state.terminal===true?pmspFinalSeason(state):held?accepted:accepted+1;
238:     heldSeason=held?Object.freeze({key:request.key,rivalryId:request.rivalryId,season:accepted}):null;
239:     if(!Number.isInteger(total)||!Number.isInteger(accepted)||accepted<0||!Number.isInteger(target)||target<1||target>total)return null;
240:     const previous=pmspEnsureCursor();
241:     if(target>previous){
242:       exposedSeason=target;
243:       try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:accepted,resumed:true}}));}catch(_error){}
244:     }
245:     pmspRender();pmspDecorateDashboard();
246:     return Object.freeze({rivalryId:request.rivalryId,season:exposedSeason,acceptedSeasons:accepted,totalSeasons:total,terminal:state.terminal===true,heldForReview:held&&exposedSeason===accepted});
247:   }
```
### lines 285-287
```javascript
285:   // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
286:   try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["multi-season"]=()=>{view=null;contextKey="";exposedKey="";exposedSeason=0;announcedKey="";lastErrorCode="";lastErrorKey="";heldErrorKey="";heldSeason=null;};}catch(_error){}
287:   return Object.freeze({quietNow:()=>{try{return !pmspPollDue();}catch(_error){return false;}},upgradeHold:Object.freeze({note:pmspNoteLiveSeason,holds:pmspHoldsForReview,continuedInto:pmspContinuedInto,markContinued:pmspMarkContinued}),lastError:()=>lastErrorCode,contractVersion:1,feature:"ssjr-production-shared-multi-season-progression",productionEnabled:true,runtimeRevision:"1.9.1-r13",supportedLengths:Object.freeze([1,3,5,10]),requiresHistoryConvergence:true,requiresVisibleHistoryWitnessBeforeAdvance:true,exactOnceLocalCursor:true,replaysAcceptedSeasonsFromOneOnFreshRuntime:true,resumesAuthoritativeSeasonAfterFreshSession:true,fixedClubs:true,continueOpensNextTransferChallenge:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,install:pmspInstall,refresh:pmspRefresh,getState:()=>view,resolveSeason:pmspResolveSeason,seasonUnknown:pmspSeasonUnknown,nameSeason:pmspNameSeason,decorateDashboard:pmspDecorateDashboard,canContinue:pmspCanContinue,continueToNextSeason:pmspAdvance,resumeFromAuthority:pmspResumeFromAuthority,releaseHeldSeason:pmspReleaseHeldSeason,isActive:pmspSharedMarker});
```

(End of packet FX1. Answer with the report only.)

# Fable 5.2 fix check FY1: A Showdown closed under a failed season read opens its Champion screen, not GET READY (FX1-02)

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
Fable 5.2 found the bug(s) below (in the 3.0.0 release candidate, or in its check of an earlier fix); an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the FR2-01 fix it sits on (a failed read in season 2+ still never opens Career Start), `leaveIfEnded`, `enterAfterResume`, an ended-early Showdown going Home.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FY1-01, FY1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1682 "r100 FX1-02: a Showdown closed under a failed season read opens its Champion screen", head `2d67011e451154125e79489d1bea392f2d38d2d2`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/shared-journey-reload-resume-contracts.cjs.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| FX1-02 | P2 UNSURE | CONFIRMED, P2, regression from #1671 | The provider refuses a closed rivalry (sparkSharedMultiSeasonProgression.js:33, MULTI_SEASON_RIVALRY_INACTIVE). Since #1671 the unread count threw into enterFailed, whose leaveIfEnded only knows DELETED, so a finished Showdown showed GET READY "Check your internet" on every START. Before #1671, showdownClosedNow opened the Champion screen. Reached by VIEW FINAL RESULT, or a CONTINUE or reload racing the other phone's automatic close. | #1682 (showdownClosedNow before the throw; +0 reads in normal play) |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1682 DIFF: js/productionSharedJourneyEntry.js (+8 -1)
```diff
@@ -419,7 +419,14 @@
     // the wrong landing, so the entry fails into the retryable one instead. Fable FR2-01 (r100): this no longer also asks the
     // local save, because a shared Showdown's save never records its seasons (rounds stay [] and currentRound 1 on every
     // phone, a fresh device's rebuilt shell too), so that check never held and a failed read in season 2+ opened Career Start.
-    if(!resumed&&progression.lastError?.()){const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;}
+    // Fable FX1-02 (r100): the season reads also fail once the Showdown has closed under this entry (the other phone's final
+    // close: the provider refuses a rivalry that is no longer ACTIVE). As before FR2-01, a closed Showdown still gets its
+    // Champion screen (Terminal Close's own read, made only here, after a failed read; +0 reads in normal play) before the
+    // retryable "could not be checked" entry. An ended-early Showdown goes Home through enterFailed's leaveIfEnded.
+    if(!resumed&&progression.lastError?.()){
+      if(await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
+      const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;
+    }
     if(!resumed||!Number.isInteger(resumed.acceptedSeasons)||resumed.acceptedSeasons<0)return false;
     // The Results route is a nicer landing, never a new way to fail: any error here keeps the existing fallback.
     let route=null;try{route=await seasonResultsRoute(resumed);}catch(_error){}
```

## PR #1682 FILE AT HEAD 2d67011e: js/productionSharedJourneyEntry.js (915 lines in total), the functions around each change and their callers
### lines 411-444
```javascript
411:   async function resumeAcceptedSeason(entry,confirmed){
412:     await loadScript("ssjr-production-multi-season","js/productionSharedMultiSeasonProgression.js",()=>root.CareerModeProductionSharedMultiSeasonProgression);
413:     const progression=root.CareerModeProductionSharedMultiSeasonProgression;
414:     if(!progression||typeof progression.resumeFromAuthority!=="function")return false;
415:     progression.install?.();
416:     // F1: a season this phone accepted but never continued from reopens on its results (Shared History, CONTINUE, Gazette).
417:     const resumed=await progression.resumeFromAuthority({holdForReview:true});
418:     // r87 arch S-01: an unread season count is not "no season played": when the reads failed, Career Start (season 1) may be
419:     // the wrong landing, so the entry fails into the retryable one instead. Fable FR2-01 (r100): this no longer also asks the
420:     // local save, because a shared Showdown's save never records its seasons (rounds stay [] and currentRound 1 on every
421:     // phone, a fresh device's rebuilt shell too), so that check never held and a failed read in season 2+ opened Career Start.
422:     // Fable FX1-02 (r100): the season reads also fail once the Showdown has closed under this entry (the other phone's final
423:     // close: the provider refuses a rivalry that is no longer ACTIVE). As before FR2-01, a closed Showdown still gets its
424:     // Champion screen (Terminal Close's own read, made only here, after a failed read; +0 reads in normal play) before the
425:     // retryable "could not be checked" entry. An ended-early Showdown goes Home through enterFailed's leaveIfEnded.
426:     if(!resumed&&progression.lastError?.()){
427:       if(await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
428:       const error=new Error("Your season could not be checked. Check your internet, then press START again.");error.code="MULTI_SEASON_RESUME_UNREAD";throw error;
429:     }
430:     if(!resumed||!Number.isInteger(resumed.acceptedSeasons)||resumed.acceptedSeasons<0)return false;
431:     // The Results route is a nicer landing, never a new way to fail: any error here keeps the existing fallback.
432:     let route=null;try{route=await seasonResultsRoute(resumed);}catch(_error){}
433:     if(!route)return afterSeasonResults(entry,progression,resumed);
434:     // Codex #1658: a held Results landing keeps its fallback. When it runs later (deferred) and Results cannot open, the
435:     // rest of this entry runs then, exactly as it would have now: the dashboard (or the Champion screen), or, with no
436:     // season accepted, the rest of openSharedExperience, with its own failure handling.
437:     return land(entry,async deferred=>{
438:       let routed=false;try{routed=await route.open();}catch(_error){}
439:       if(routed)return true;
440:       if(!deferred)return afterSeasonResults(entry,progression,resumed);
441:       try{if(await afterSeasonResults(entry,progression,resumed)){applyLocalDrawLock();return true;}return await enterAfterResume(entry,confirmed);}
442:       catch(error){return enterFailed(entry,confirmed,error);}
443:     });
444:   }
```
### lines 474-484
```javascript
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
```
### lines 489-499
```javascript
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
### lines 696-708
```javascript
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
### lines 760-784
```javascript
760:   // What openSharedExperience does once no accepted season resumed (also a held Results landing that could not open).
761:   async function enterAfterResume(entry,confirmed){
762:     if(await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
763:     if(confirmed&&await leaveIfEnded(confirmed,true))return true;
764:     if(confirmed){await land(entry,async()=>{await openCareerStart();if(await leaveIfEnded(confirmed,false))return;applyLocalDrawLock();});return true;}
765:     await loadScript("ssjr-polished-presentation","js/productionSharedShowdownPresentation.js",()=>root.CareerModeProductionSharedShowdownPresentation);
766:     const presentation=root.CareerModeProductionSharedShowdownPresentation;if(!presentation||typeof presentation.activate!=="function")throw new Error("Showdown presentation is unavailable.");
767:     await land(entry,async()=>{await presentation.activate();applyLocalDrawLock();});return true;
768:   }
769:   async function enterFailed(entry,confirmed,error){
770:     // An entry that failed because its Showdown was ended under it (the resume's reads or Career Start's own read hit the
771:     // closed rivalry) goes Home too, instead of GET READY over the ended Showdown's Career Start.
772:     try{if(confirmed&&await leaveIfEnded(confirmed,true))return true;}catch(_error){}
773:     report("Could not enter the Showdown",error);await land(entry,()=>openPanel({routeToRemote:false}));return false;
774:   }
775:   async function openSharedExperience(){
776:     closePanel();let confirmed=null;
777:     const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:Date.now()};deferredLanding=null;
778:     try{
779:       await ensureSaveAuthority();
780:       confirmed=await confirmedSetupSnapshot();entry.confirmed=confirmed;
781:       if(confirmed&&await resumeAcceptedSeason(entry,confirmed)){applyLocalDrawLock();return true;}
782:       return await enterAfterResume(entry,confirmed);
783:     }catch(error){return enterFailed(entry,confirmed,error);}
784:   }
```

(End of packet FY1. Answer with the report only.)

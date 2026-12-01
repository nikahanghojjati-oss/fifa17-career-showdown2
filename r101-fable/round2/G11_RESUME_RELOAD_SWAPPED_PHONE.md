# Fable 5.2 bounded hunt G11: Resume, reload and a swapped phone at each step: journey entry, reconnect, tap memory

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
A phone that reloads, dies, goes offline or is replaced must resume from the shared record:
- **Journey entry (js/productionSharedJourneyEntry.js):** on START, CONTINUE CAREER or a reload it reads the shared progression and lands on the step the record says (`resumeAcceptedSeason`, `seasonResultsRoute`, `afterSeasonResults`, `enterAfterResume`, `enterFailed`); a failed read always fails into a retryable entry (#1671); a finished Showdown opens the Champion (`showdownClosedNow`, #1682). F8 (#1658): a resume that lands after the player tapped away from Home is held (`noteInput`, `land`, `landDeferred`) and runs the next time Home shows. r101 (#1692 H3-05): those times are on a steady clock (`jeNow`).
- **Reconnect (js/productionSharedJourneyReconnect.js):** offline holds, recovery returns, the session's write authority (`pjrOfflineHold`, `pjrRefreshNow`, `pjrArmRecoveryReturn`).
- **Tap memory (js/sharedTapMemory.js, W3):** I STARTED AT, LOCK MY GUESSES / signings, CONFIRM MY RESULT, LOCK & CONFIRM SEASON and CONFIRM SEASON are noted before they are sent; a tab killed before the answer resends the same tap ONCE after its own read, only while the record still shows the step open for this manager. Never handed out on the page that made the tap; expires after 4 hours; dropped in the next season or a closed Showdown.
- **W2 fresh device (#1590):** a manager signing in on another device mid-season lands on the step the record says; his own spin mark means Chamber Men, the pre-squad step and RRR are done; his locked guesses and signings count as seen.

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
- Then one block per finding: ID (G11-01, G11-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Wrong step after a reload or swap.** Reload or swap a phone at each step (Chamber Men, RRR, Squad, Prime Pack, each Transfer War phase, Season Results before/after publish, between the two CONFIRMs, after CONTINUE). Can the page land on an earlier step (replay a finished one), a later step (skip one still owed), Career Start of a live Showdown, or another Showdown's step?
2. **A tap twice or never.** Through `sharedTapMemory.js` (`note`, `takeForResend`, `moveOn`) and the resend paths: can a noted tap land twice (reload loop, two tabs, the resend racing his manual tap or the rival's move), land in the wrong season, role or Showdown, or never land while the record still shows the step open? Can a stale note block a later edit or tap?
3. **Held landing (F8).** Can `landDeferred` strand the player: a held landing that never runs, runs on an unrelated later Home visit (another Showdown, after UNPAIR or END), or overrides a newer entry? Can it hold back Season Results or the Champion for good?
4. **Offline and reconnect.** Going offline and back at each step: can `pjrOfflineHold` / `pjrRefreshNow` leave a CONNECTION REQUIRED or recovery screen up after the network is back, drop the write authority of a live session, or send the player Home mid-step?
5. **Entry never sticks.** Can START / CONTINUE CAREER sit on CHECKING... or GET READY for good while the record is readable, or open GET READY "Check your internet" on a finished or ended Showdown (`enterFailed`, `leaveIfEnded`, `autoOpenAfterLoad`, `startStartupResume`)?

## Known (do not report)
- FR2-01 FIXED #1671; FX1-02 FIXED #1682; H3-05 FIXED #1692 (steady clock); H1-02 FIXED #1692.
- FR2-02, FR2-03, FR2-06, FX1-01: NOT A BUG. FR2-04 (seeded RRR replay) and FR2-05 (leftover shell after a DELETED fresh-device read) are P3, listed.
- FY1-01 (one healing GET READY when a land step throws on a just-closed rivalry) and FY1-02 (a failed START awaits one Terminal Close refresh before GET READY): P3, listed.
- H3-03 (Home not held for the pair read on a boot without a live flag) and H3-04 (Champion noted as shown when navigateTo failed after a CLOSED read): P3, NOT FIXED, listed.
- FC2-02: a device opened once early and not again until later seasons holds the last finished season's review until one CONTINUE (P3).
- CONTINUE is page-only; the Transfer War verdicts show once on a new phone (W2); offline before a tap shows CONNECTION REQUIRED (no offline queue), all by design.
- Kept apart from the tap memory, by design: the Champion due note `cms.championPending.v1` and Terminal Close's in-page intent resend.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/sharedTapMemory.js (92 lines in total)
### lines 1-92
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedTapMemory=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   // Phoenix 3.0 W3 (B3): one shared tap memory. A manager's shared tap (publish, LOCK & CONFIRM, CONFIRM, I STARTED AT, LOCK MY
9:   // GUESSES, LOCK MY SIGNINGS) is noted on this phone before it is sent, with the Showdown, the season, the step, his role and
10:   // a note id. If the tab is reloaded or killed before the write is answered, the reopened screen asks here once, after it has
11:   // read the shared record: when that record still shows the step pending for this manager, the same tap is made again, once.
12:   // Season Results and Career Start send it with the same operationId (a landed write is bound to it); Season Commit and the
13:   // Transfer War locks read first and never write a step already done, so their repeat is a replay (their note id is only the
14:   // note's own id, never carried by the write). A note is cleared as soon as its tap gets any answer on the page that made it
15:   // (landed, refused or failed) and when the manager edits what he tapped: it only ever serves a tab that died mid-write.
16:   // A note dies when its Showdown or its season moves on: a note from season N is never handed out in season N+1, nor once its
17:   // Showdown is closed. Storage only (js/storage.js helpers), no read, no write to Firebase. Firestore stays memory-only.
18:   // If this file fails to load, every screen works exactly as before (the manager taps again): nothing waits on it.
19:   const KEY="cms.tapMemory.v1",MAX=12,MAX_AGE_MS=4*60*60*1000;// a play session lives 4 hours at most (js/sparkPrivateSession.js)
20:   const STEPS=Object.freeze(["careerStart","transferGuess","transferSigning","seasonPublish","seasonCommit","seasonAck"]);
21:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
22:   const RIVALRY=/^pair_[0-9a-f]{64}$/,OPERATION=/^[A-Za-z0-9_-]{8,96}$/;
23:   // This page load. A note is handed out only on a later page (after a reload or a killed tab): on the page that made the tap,
24:   // its own answer (success, or the error it shows) stands and the manager's button still works, so nothing is sent behind it.
25:   const PAGE=`${Date.now().toString(36)}_${Math.random().toString(36).slice(2,12)}`;
26: 
27:   function now(){return Date.now();}
28:   function scopeOk(scope){
29:     return Boolean(scope)&&RIVALRY.test(String(scope.rivalryId||""))&&Number.isInteger(scope.season)&&scope.season>=1&&scope.season<=10&&STEPS.includes(scope.step)&&ROLES.includes(scope.role);
30:   }
31:   function same(a,b){return a.rivalryId===b.rivalryId&&a.season===b.season&&a.step===b.step&&a.role===b.role;}
32:   function readAll(){
33:     try{
34:       const raw=typeof root.readStorageValue==="function"?root.readStorageValue(KEY):null;if(!raw)return [];
35:       const list=JSON.parse(raw);if(!Array.isArray(list))return [];
36:       const t=now();
37:       return list.filter(item=>item&&typeof item==="object"&&scopeOk(item)&&OPERATION.test(String(item.operationId||""))&&Number.isFinite(item.notedAtMs)&&t-item.notedAtMs<=MAX_AGE_MS&&item.notedAtMs<=t+60000);
38:     }catch(_error){return [];}
39:   }
40:   function writeAll(list){
41:     try{
42:       if(!list.length){if(typeof root.removeStorageValue==="function")root.removeStorageValue(KEY);return true;}
43:       if(typeof root.writeStorageValue!=="function")return false;
44:       return root.writeStorageValue(KEY,JSON.stringify(list.slice(-MAX)))!==false;
45:     }catch(_error){return false;}
46:   }
47:   function tapScopeOf(scope){return {rivalryId:String(scope.rivalryId),season:Number(scope.season),step:String(scope.step),role:String(scope.role)};}
48: 
49:   // Before the write: note the tap. Notes of any other Showdown, and of earlier seasons of this one, are dropped here.
50:   function note(scope,{operationId,payload=null}={}){
51:     if(!scopeOk(scope)||!OPERATION.test(String(operationId||"")))return false;
52:     let text;try{text=payload===null?null:JSON.parse(JSON.stringify(payload));}catch(_error){return false;}
53:     const s=tapScopeOf(scope);
54:     const list=readAll().filter(item=>item.rivalryId===s.rivalryId&&item.season>=s.season&&!same(item,s));
55:     list.push({...s,operationId:String(operationId),payload:text,notedAtMs:now(),resent:false,page:PAGE});
56:     return writeAll(list);
57:   }
58:   // The note for exactly this tap, or null (any other season or Showdown never matches).
59:   function peek(scope){if(!scopeOk(scope))return null;const s=tapScopeOf(scope);const found=readAll().find(item=>same(item,s));return found?JSON.parse(JSON.stringify(found)):null;}
60:   // The write is known to have landed (or was refused for good): forget it.
61:   function clear(scope){if(!scopeOk(scope))return false;const s=tapScopeOf(scope);const list=readAll();const kept=list.filter(item=>!same(item,s));return kept.length===list.length?true:writeAll(kept);}
62:   // After a reload: the screen read the shared record. pending = that record still shows this step open for this manager. Hands
63:   // the note out once (it is marked resent first, so a second reload does not send it a third time) and only while the record
64:   // still says pending; otherwise the note is dropped. live = {rivalryId, season} the shared record is on now; closed = the
65:   // Showdown is over. A note from an earlier season or another Showdown is never handed out and is dropped.
66:   function takeForResend(scope,{pending,live=null,closed=false}={}){
67:     if(!scopeOk(scope))return null;
68:     const s=tapScopeOf(scope);
69:     if(closed===true){forgetShowdown(s.rivalryId);return null;}
70:     if(live&&(String(live.rivalryId||"")!==s.rivalryId||Number(live.season)!==s.season)){moveOn(live);clear(s);return null;}
71:     const list=readAll(),index=list.findIndex(item=>same(item,s));if(index<0)return null;
72:     const found=list[index];
73:     if(pending!==true||found.resent===true){list.splice(index,1);writeAll(list);return null;}
74:     if(found.page===PAGE)return null;// the tap was made on this page: its own answer stands, the note waits for a reload
75:     list[index]={...found,resent:true};
76:     if(!writeAll(list))return null;// unable to mark it: never risk sending it twice from here
77:     return JSON.parse(JSON.stringify(found));
78:   }
79:   // The shared record moved on: keep only notes of this Showdown's live season (or later).
80:   function moveOn(live){
81:     if(!live||!RIVALRY.test(String(live.rivalryId||"")))return false;
82:     const season=Number(live.season),list=readAll();
83:     const kept=list.filter(item=>item.rivalryId===live.rivalryId&&Number.isInteger(season)&&item.season>=season);
84:     return kept.length===list.length?true:writeAll(kept);
85:   }
86:   function forgetShowdown(rivalryId){const list=readAll();const kept=list.filter(item=>item.rivalryId!==rivalryId);return kept.length===list.length?true:writeAll(kept);}
87:   function forgetAll(){return writeAll([]);}
88: 
89:   return Object.freeze({contractVersion:1,feature:"cms-shared-tap-memory",storageKey:KEY,steps:STEPS,maxAgeMs:MAX_AGE_MS,
90:     note,peek,clear,takeForResend,moveOn,forgetShowdown,forgetAll,
91:     firestoreWrites:false,firestoreReads:false,offlineQueue:false});
92: });
```

## FILE: js/productionSharedJourneyEntry.js (923 lines in total)
### lines 391-456
```javascript
391:   // Job 19: a fresh runtime (reload) re-establishes the exact ACTIVE session and then resumes at the
392:   // provider-authoritative active season instead of replaying Career Start and season 1.
393:   // Returns the Season Results route ready to open (or null): opening it is the entry's landing (resumeAcceptedSeason).
394:   async function seasonResultsRoute(resumed){
395:     const confirmed=root.CareerModeProductionSharedShowdownSetup?.getState?.();if(!confirmed||confirmed.ready!==true)return null;
396:     const season=Number(resumed.season),role=confirmed.managerRole,rivalryId=confirmed.rivalryId;
397:     // F1: a Showdown whose seasons are all accepted resumes on its final season's results too: Final Winner and the automatic
398:     // close follow there, as on a phone that never reloaded (it used to land on a SHOWDOWN COMPLETE dashboard with a dead button).
399:     if(!rivalryId||!role||!Number.isInteger(season)||season<1)return null;
400:     // A hint selects a possible route, never gameplay authority. Missing/unavailable storage keeps the full-screen fallback.
401:     let hint=null;try{hint=root.readStorageValue?.(`cms.transferViews.v1:${rivalryId}:${season}:${role}`);}catch(_error){}
402:     if(!hint)return null;
403:     await loadScript("ssjr-production-transfer-challenge","js/productionSharedTransferChallenge.js",()=>root.CareerModeProductionSharedTransferChallenge);
404:     const transfer=root.CareerModeProductionSharedTransferChallenge;await transfer.refresh();
405:     if(!transfer.canResumeResults())return null;
406:     transfer.install();
407:     await loadScript("ssjr-production-season-results-route","js/productionSharedSeasonResultsRoute.js",()=>root.CareerModeProductionSharedSeasonResultsRoute);
408:     const route=root.CareerModeProductionSharedSeasonResultsRoute;route.install();return route;
409:   }
410:   function localSeasonPlayed(){try{const showdown=typeof currentShowdown!=="undefined"?currentShowdown:null;return Boolean(showdown&&(Array.isArray(showdown.rounds)&&showdown.rounds.length>0||Number(showdown.currentRound)>1));}catch(_error){return false;}}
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
445:   async function afterSeasonResults(entry,progression,resumed){
446:     if(resumed.heldForReview===true)progression.releaseHeldSeason?.();
447:     // F1: every season accepted and the final results could not open: a closed Showdown shows its Champion screen (or Home),
448:     // never the SHOWDOWN COMPLETE dashboard.
449:     if(resumed.terminal===true&&await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
450:     if(resumed.acceptedSeasons<1)return false;
451:     await land(entry,async()=>{
452:       if(typeof root.navigateTo==="function")await root.navigateTo("dashboard",{addToHistory:false,allowCanonicalFallback:true});else if(typeof root.showScreen==="function")await root.showScreen("dashboard",false);
453:       progression.decorateDashboard?.();
454:     });
455:     return true;
456:   }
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
### lines 685-712
```javascript
685:   function followClose(){
686:     watchEntryPair();const closed=closedHere();if(!closed)return;
687:     const careerStart=root.document?.getElementById("productionSharedCareerStartOverlay");
688:     if(NOT_CHAMPION_SCREENS.has(root.getActiveScreenName?.())||(careerStart&&!careerStart.classList.contains("hidden")))void openClosedShowdown();
689:     else if(closed===enteringRivalryId)championAfterEntryClosed(closed,root.CareerModePersistentNikDanielPair?.getState?.()||null);
690:   }
691:   // Phoenix r100 (B2, twotabs end-showdown, Gate seed 2540913475): CONTINUE tapped on Home just as the other phone's END
692:   // SHOWDOWN landed. Terminal Close had seen the Showdown DELETED (ended early) while Home showed, so it left nothing; the
693:   // resume found no season to continue, showdownClosedNow counts only a finished (CLOSED) Showdown, and Career Start opened for
694:   // the ended Showdown with nothing to take it away. Before (and right after) Career Start, an ended-early Showdown goes Home:
695:   // only when Terminal Close holds this Setup's rivalry DELETED from its own read. That read is made here only when Career Start
696:   // would be wrong or doubtful: this save already played a season, or the pair says this rivalry closed (the pair is never the
697:   // answer, only the reason to ask). A fresh Showdown's first Career Start reads nothing more. A finished (CLOSED) Showdown
698:   // keeps its Champion path above; History, Legacy and the totals are untouched (routing only).
699:   function endedHere(rivalryId){try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();return Boolean(validRivalry(rivalryId)&&t&&t.phase==="DELETED"&&t.rivalryId===rivalryId);}catch(_error){return false;}}
700:   async function leaveIfEnded(confirmed,mayRead){
701:     const rivalryId=String(confirmed?.rivalryId||"");if(!validRivalry(rivalryId))return false;
702:     let ended=endedHere(rivalryId);
703:     if(!ended&&mayRead){
704:       let doubt=localSeasonPlayed();try{doubt=doubt||pairSaysClosed(root.CareerModePersistentNikDanielPair?.getState?.(),rivalryId);}catch(_error){}
705:       if(doubt){try{const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);close.install?.();await close.refresh();}catch(_error){}ended=endedHere(rivalryId);}
706:     }
707:     if(!ended)return false;
708:     closePanel();try{root.CareerModeProductionSharedCareerStart?.closePanel?.();}catch(_error){}
709:     try{if(root.CareerModeProductionSharedTerminalClose?.leaveEnded?.(rivalryId))return true;}catch(_error){}
710:     if(typeof root.navigateTo==="function")await root.navigateTo("mainMenu",{addToHistory:false});
711:     return true;
712:   }
```
### lines 735-792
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
748:   function playerLeftHome(entry){const left=playerScreen;return Boolean(left&&left.at>=entry.startedAt&&BROWSE_SCREENS.includes(left.screen)&&activeScreen()===left.screen);}
749:   function activeScreen(){try{return String(root.getActiveScreenName?.()||"");}catch(_error){return "";}}
750:   function startupCoverGone(){const cover=root.document?.getElementById?.("loadingScreen");return !cover||cover.hidden===true||Boolean(cover.classList?.contains?.("hidden"));}
751:   function liveGameKept(){try{return root.sessionStorage?.getItem(LIVE_GAME_KEY)==="1";}catch(_error){return false;}}
752:   async function land(entry,step){
753:     if(entry&&entry.fromHome&&startupCoverGone()&&playerLeftHome(entry)){if(entry.seq===entrySeq)deferredLanding={seq:entry.seq,step,entry};return true;}
754:     return step(false);
755:   }
756:   function landDeferred(){
757:     const due=deferredLanding;if(!due||activeScreen()!=="mainMenu")return;
758:     deferredLanding=null;if(due.seq!==entrySeq||!liveGameKept())return;
759:     // Codex #1658: a held landing that fails on Home (Career Start, the dashboard, the Champion screen, League Roulette) gets the
760:     // entry's own failure handling, as when it failed at once inside openSharedExperience: an ended Showdown goes Home,
761:     // anything else opens GET READY with the error reported once. Never a silent report over a bare Home.
762:     void Promise.resolve().then(()=>due.step(true)).then(()=>applyLocalDrawLock(),error=>enterFailed(due.entry,due.entry.confirmed||null,error)).catch(error=>report("Could not enter the Showdown",error));
763:   }
764:   // What openSharedExperience does once no accepted season resumed (also a held Results landing that could not open).
765:   async function enterAfterResume(entry,confirmed){
766:     if(await showdownClosedNow()){await land(entry,openClosedShowdown);return true;}
767:     if(confirmed&&await leaveIfEnded(confirmed,true))return true;
768:     if(confirmed){await land(entry,async()=>{await openCareerStart();if(await leaveIfEnded(confirmed,false))return;applyLocalDrawLock();});return true;}
769:     await loadScript("ssjr-polished-presentation","js/productionSharedShowdownPresentation.js",()=>root.CareerModeProductionSharedShowdownPresentation);
770:     const presentation=root.CareerModeProductionSharedShowdownPresentation;if(!presentation||typeof presentation.activate!=="function")throw new Error("Showdown presentation is unavailable.");
771:     await land(entry,async()=>{await presentation.activate();applyLocalDrawLock();});return true;
772:   }
773:   async function enterFailed(entry,confirmed,error){
774:     // An entry that failed because its Showdown was ended under it (the resume's reads or Career Start's own read hit the
775:     // closed rivalry) goes Home too, instead of GET READY over the ended Showdown's Career Start.
776:     try{if(confirmed&&await leaveIfEnded(confirmed,true))return true;}catch(_error){}
777:     // r101 FY1-01 (Fable FY1): a later step of this entry (the dashboard landing) threw after the resume read saw the Showdown
778:     // ACTIVE, and Terminal Close now holds this entry's own rivalry CLOSED (the other phone's final close): its Champion
779:     // screen, never GET READY over the finished Showdown. What the page already holds answers (no read).
780:     try{if(confirmed&&validRivalry(confirmed.rivalryId)&&closedHere()===confirmed.rivalryId){await land(entry,openClosedShowdown);return true;}}catch(_error){}
781:     report("Could not enter the Showdown",error);await land(entry,()=>openPanel({routeToRemote:false}));return false;
782:   }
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
### lines 880-899
```javascript
880:   async function autoOpenAfterLoad(){
881:     if(!pending())return false;
882:     let pairState=null;
883:     try{if(await settledIdentity()){const known=root.CareerModePersistentNikDanielPair?.getState?.();pairState=known&&known.initialized===true&&known.busy!==true&&(known.rivalryId||known.closedRivalryId)?known:await currentPairStateForFreshStart();}}catch(_error){pairState=null;}
884:     // Only a positively observed pre-pair state reopens anything; unresolved authority (offline, timeout, error) keeps it closed.
885:     if(!pairState||!["unpaired","waiting"].includes(pairState.status)||pairAlreadyEstablished(pairState))return false;
886:     if(!pending())return false;
887:     // r79: a pending pre-pair shell reopens WAITING for Daniel (his code, or the code made now from his chosen seasons) and JOIN
888:     // for Nik. GET READY stays only as the fallback when neither applies or the decision cannot be made.
889:     let decision=null;try{decision=await whichShowdownIsLive(pairState);}catch(_error){decision=null;}
890:     // An older closed Showdown is remembered: only Daniel's fresh code-less shell (resume-waiting) reopens; nothing else (no GET READY).
891:     if(/^pair_[0-9a-f]{64}$/.test(String(pairState.closedRivalryId||""))&&!pairState.rivalryId&&!(decision&&decision.action==="resume-waiting"))return false;
892:     // PR #901: reload recovery puts Daniel's WAITING back over the locked league wheel (startup leaves Home active), so closing it
893:     // shows the wheel and its CONTINUE CAREER, not Home. The loading screen is held until this settles (js/ssjr.js, Reus Gate).
894:     // A markerless old code waits for an explicit real START.
895:     if(decision&&decision.action==="resume-waiting"&&await needsCareerStart(decision))return false;
896:     if(decision&&decision.action==="resume-waiting")await showLockedWheel();
897:     if(decision&&["resume-waiting","join","wait-for-daniel"].includes(decision.action))return followStartDecision(decision);
898:     return openPanel();
899:   }
```
### lines 914-919
```javascript
914:   function startStartupResume(){
915:     startupResumePromise=new Promise(resolve=>{releaseStartupHold=()=>resolve(true);});
916:     const identity=entryIdentity();let unsubscribe=null;const watch=()=>{if(!startupHoldWorthKeeping())releaseStartupHold();};
917:     try{unsubscribe=typeof identity?.subscribe==="function"?identity.subscribe(watch):null;}catch(_error){unsubscribe=null;}watch();
918:     setTimeout(()=>void autoOpenAfterLoad().catch(error=>report("Could not open career entry",error)).finally(()=>{releaseStartupHold();try{unsubscribe?.();}catch(_error){}}),0);
919:   }
```

## FILE: js/productionSharedJourneyReconnect.js (239 lines in total)
### lines 113-140
```javascript
113:   function pjrArmRecoveryReturn(exceptSessionId=null,authority=pjrCurrentIdentity()){
114:     if(typeof recoveryReturnUnsubscribe==="function")recoveryReturnUnsubscribe();recoveryReturnUnsubscribe=null;
115:     if(typeof remoteApi?.subscribe!=="function")return false;
116:     const onState=next=>{
117:       if(!pjrSharedMarker()||pjrShowdownEnded()||!pjrExactActive(next,authority,Date.now())||(exceptSessionId&&next.sessionId===exceptSessionId))return;
118:       try{if(!pjrSameAuthority(pjrCurrentIdentity(),authority))return;}catch(_error){return;}
119:       const stop=recoveryReturnUnsubscribe;recoveryReturnUnsubscribe=null;if(typeof stop==="function")stop();
120:       try{remoteApi.closePanel?.();}catch(_error){}
121:       void pjrRefresh();
122:     };
123:     recoveryReturnUnsubscribe=remoteApi.subscribe(onState);
124:     // Adoption can finish while openPanel awaits; include that already-delivered ACTIVE result.
125:     onState(pjrRemoteSnapshot());
126:     return true;
127:   }
128:   async function pjrOpenRecovery(fresh=false){
129:     try{
130:       await pjrEnsureDependencies();
131:       if(typeof remoteApi?.openPanel!=="function")pjrFail("JOURNEY_RECONNECT_SESSION_UI_UNAVAILABLE","Reconnecting is unavailable right now.");
132:       const authority=pjrCurrentIdentity(),held=pjrRemoteSnapshot(),automatic=pjrPermanentlyPaired();
133:       if(automatic&&typeof remoteApi.autoConnect!=="function")pjrFail("JOURNEY_RECONNECT_SESSION_UI_UNAVAILABLE","Reconnecting is unavailable right now.");
134:       const auto=automatic?remoteApi.autoConnect():null;
135:       await remoteApi.openPanel();
136:       if(automatic||fresh||!pjrRemoteExactActive(held))pjrArmRecoveryReturn(!automatic&&fresh&&pjrRemoteExactActive(held)?held.sessionId:null,authority);
137:       if(auto)void auto;
138:       return true;
139:     }catch(error){pjrReport("Could not open connection recovery",error);return false;}
140:   }
```
### lines 153-205
```javascript
153:   function pjrOfflineHold(){
154:     pjrGeneration+=1;
155:     if(!state||!protocol)return pjrPublish(null);
156:     try{
157:       const authority={rivalryId:state.rivalryId,accountId:state.accountId,deviceId:state.deviceId,managerRole:state.managerRole};
158:       return pjrPublish(protocol.observe({authority,previous:state,nowEpochMs:Date.now(),networkOnline:false,remote:null}));
159:     }catch(error){pjrReport("Could not hold the Showdown while offline",error);return pjrPublish(null);}
160:   }
161:   // Hunt 1018 (H1018-3): losing account, device or rivalry authority after recovery keeps the durable plan and history but
162:   // publishes a non-authoritative state (recovered and activeAuthorization false) until the identity is verified again.
163:   function pjrDropAuthority(){
164:     if(!state?.activeAuthorization||!protocol)return state;
165:     try{return pjrPublish(protocol.observe({authority:{rivalryId:state.rivalryId,accountId:state.accountId,deviceId:state.deviceId,managerRole:state.managerRole},previous:state,nowEpochMs:Date.now(),networkOnline:pjrOnline(),remote:null}));}
166:     catch(error){pjrReport("Could not drop the Showdown connection",error);return pjrPublish(null);}
167:   }
168:   function pjrBootstrap(){return pjrEnsureDependencies().then(()=>{if(!unsubscribeRemote&&typeof remoteApi?.subscribe==="function")unsubscribeRemote=remoteApi.subscribe(()=>pjrWake());});}
169:   async function pjrRefreshNow(){
170:     const generation=pjrGeneration;
171:     // Codex #942: a refresh superseded while it awaited (END landed: DELETED, or offline) never publishes a banner state over the newer one.
172:     const publish=next=>generation===pjrGeneration?pjrPublish(next):state;
173:     if(!pjrSharedMarker()||pjrShowdownEnded())return pjrPublish(null);
174:     if(pjrSetupPending()&&pjrSetupPresentationActive())return pjrPublish(null);
175:     await pjrBootstrap();
176:     if(!pjrOnline())return pjrOfflineHold();
177:     const authority=await pjrResolveIdentity();if(!authority)return pjrPublish(null);const previous=pjrPreviousFor(authority),remote=pjrRemoteSnapshot();
178:     const now=Date.now(),base={authority,previous,nowEpochMs:now,networkOnline:true,remote};
179:     const remoteExpiry=Number(remote?.expiresAtEpochMs);
180:     const exactActive=Boolean(remote&&remote.sessionState==="active"&&remote.sessionId&&remote.rivalryId===authority.rivalryId&&remote.accountId===authority.accountId&&remote.deviceId===authority.deviceId&&remote.pendingAction==null&&Number.isFinite(remoteExpiry)&&now<remoteExpiry);
181:     if(!exactActive)return publish(protocol.observe(base));
182:     if(!previous)return pjrPublish(null);
183:     const setupResult=await setupApi.refresh(),setupState=setupApi.getState();
184:     pjrAssertCurrent(generation,authority);
185:     const sameSetupContext=Boolean(setupResult&&setupState&&setupState.ready===true&&setupState.rivalryId===authority.rivalryId&&setupState.sessionId===remote.sessionId);
186:     if(sameSetupContext&&pjrSetupPending()&&(!setupState.setup||setupState.setup.phase!=="SHOWDOWN_CONFIRMED"))return pjrPublish(null);
187:     if(!sameSetupContext||!setupState.setup||setupState.setup.phase!=="SHOWDOWN_CONFIRMED"||setupState.setup.revision!==6)pjrFail("JOURNEY_RECONNECT_SETUP_NOT_CONFIRMED");
188:     const progressionResult=await multiApi.refresh(),progressionView=multiApi.getState();
189:     pjrAssertCurrent(generation,authority);
190:     if(!progressionResult||!progressionView||progressionView.authoritative!==true||progressionView.rivalryId!==authority.rivalryId||!progressionView.state){const latestRemote=pjrRemoteSnapshot(),latestNow=Date.now(),latestExpiry=Number(latestRemote?.expiresAtEpochMs),latestExactActive=Boolean(latestRemote&&latestRemote.sessionState==="active"&&latestRemote.sessionId&&latestRemote.rivalryId===authority.rivalryId&&latestRemote.accountId===authority.accountId&&latestRemote.deviceId===authority.deviceId&&latestRemote.pendingAction==null&&Number.isFinite(latestExpiry)&&latestNow<latestExpiry);if(!latestExactActive)return publish(protocol.observe({authority,previous,nowEpochMs:latestNow,networkOnline:true,remote:latestRemote}));pjrFail("JOURNEY_RECONNECT_PROGRESSION_NOT_AUTHORITATIVE",`Season progress could not be checked (${String(multiApi?.lastError?.()||"NO_PROGRESSION_VIEW")}). You are connected; this retries by itself.`);}
191:     // Hunt 1018 (H1018-5): recovered authority is claimed only for the same exact session, still unexpired after the reads.
192:     const latestRemote=pjrRemoteSnapshot(),latestNow=Date.now();
193:     if(!pjrExactActive(latestRemote,authority,latestNow))return publish(protocol.observe({authority,previous,nowEpochMs:latestNow,networkOnline:true,remote:latestRemote}));
194:     if(latestRemote.sessionId!==remote.sessionId)return state;
195:     return publish(protocol.observe({...base,nowEpochMs:latestNow,remote:latestRemote,setup:setupState.setup,progression:progressionView.state}));
196:   }
197:   // A new Showdown setup or a lagging progression read can fail for one poll; report only when the same failure repeats.
198:   const PJR_HELD_CODES=Object.freeze(["JOURNEY_RECONNECT_PROGRESSION_NOT_AUTHORITATIVE","JOURNEY_RECONNECT_SETUP_NOT_CONFIRMED"]);
199:   // Account, device or rivalry authority not resolved yet (reload, startup, provider transition) is a quiet pending state:
200:   // the banner cannot speak for an unresolved identity, and the next poll or wake re-checks. Role/rivalry mismatches still report.
201:   const PJR_PENDING_AUTHORITY_CODES=Object.freeze(["JOURNEY_RECONNECT_AUTH_REQUIRED","JOURNEY_RECONNECT_DEVICE_REQUIRED","JOURNEY_RECONNECT_RIVALRY_REQUIRED"]);
202:   function pjrRefresh(){
203:     if(refreshPromise)return refreshPromise;busy=true;
204:     const run=pjrRefreshNow().then(value=>{lastReportedCode="";heldTransientCode="";return value;},error=>{if(pjrShowdownEnded()){heldTransientCode="";return state;}if(error?.code==="JOURNEY_RECONNECT_SUPERSEDED"){heldTransientCode="";return pjrOnline()?state:pjrOfflineHold();}if(PJR_PENDING_AUTHORITY_CODES.includes(error?.code)||error?.code==="JOURNEY_RECONNECT_CONTEXT_CHANGED"){heldTransientCode="";return pjrDropAuthority();}const code=`${String(accountApi?.getState?.()?.accountId||"")}|${String(pairingApi?.getState?.()?.deviceId||"")}|${String(pjrMarkerRivalry()||"")}|${String(error?.code||"JOURNEY_RECONNECT_FAILED")}|${String(multiApi?.lastError?.()||"")}`;if(PJR_HELD_CODES.includes(error?.code)&&code!==heldTransientCode&&code!==lastReportedCode){heldTransientCode=code;return state;}heldTransientCode="";if(code!==lastReportedCode)pjrReport("Could not refresh connection recovery",error);lastReportedCode=code;return state;}).finally(()=>{busy=false;if(refreshPromise===run)refreshPromise=null;pjrRender();if(wakePending){wakePending=false;pjrWake();}});refreshPromise=run;return run;
205:   }
```

## FILE: js/productionSharedMultiSeasonProgression.js (296 lines in total)
### lines 238-264
```javascript
238:   async function pmspResumeFromAuthority(options={}){
239:     if(!pmspSharedMarker())return null;
240:     let result=await pmspRefresh();if(!result)result=await pmspRefresh();
241:     const request=pmspRequest(),state=view?.state;
242:     if(!result||!request||!view||view.authoritative!==true||!state||String(view.rivalryId||"")!==request.rivalryId)return null;
243:     const total=Number(state.totalSeasons),accepted=Number(state.acceptedSeasons);
244:     const held=options?.holdForReview===true&&pmspHoldsForReview(request.rivalryId,accepted,total,state.terminal);
245:     const target=state.terminal===true?pmspFinalSeason(state):held?accepted:accepted+1;
246:     heldSeason=held?Object.freeze({key:request.key,rivalryId:request.rivalryId,season:accepted}):null;
247:     if(!Number.isInteger(total)||!Number.isInteger(accepted)||accepted<0||!Number.isInteger(target)||target<1||target>total)return null;
248:     const previous=pmspEnsureCursor();
249:     if(target>previous){
250:       exposedSeason=target;
251:       try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:accepted,resumed:true}}));}catch(_error){}
252:     }
253:     pmspRender();pmspDecorateDashboard();
254:     return Object.freeze({rivalryId:request.rivalryId,season:exposedSeason,acceptedSeasons:accepted,totalSeasons:total,terminal:state.terminal===true,heldForReview:held&&exposedSeason===accepted});
255:   }
256:   // F1: the held season's results could not be opened: move on to the active season exactly as an unheld resume does.
257:   function pmspReleaseHeldSeason(){
258:     const held=heldSeason;heldSeason=null;const request=pmspRequest(),state=view?.state;
259:     if(!held||!request||request.key!==held.key||!state||state.terminal===true)return false;
260:     const previous=pmspEnsureCursor(),target=held.season+1;if(previous!==held.season||target>Number(state.totalSeasons)||Number(state.acceptedSeasons)<held.season)return false;
261:     exposedSeason=target;
262:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons,resumed:true}}));}catch(_error){}
263:     pmspRender();pmspDecorateDashboard();return true;
264:   }
```

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 122-166
```javascript
122:   function pstcWitnessSet(key){
123:     const scope=`${key}|${view?.managerRole||""}`;
124:     if(!witnessedByContext.has(scope)){
125:       let saved=null;try{const storageKey=pstcViewingStorageKey();if(storageKey)saved=JSON.parse(root.readStorageValue?.(storageKey)||"null");}catch(_error){}
126:       witnessedByContext.set(scope,new Set(Array.isArray(saved)?saved.filter(phase=>REPLAY_PHASES.includes(phase)||phase==="RESULTS_VIEWED"):[]));
127:     }
128:     // Phoenix W2 (fresh device): a phase this manager acted in, by the shared record, was on his screen, whichever device it
129:     // was: his own locked guesses mean he saw the window and the guesses, his own locked signings mean he saw the signings.
130:     // So a phone swapped in later never replays them; the device note stays only a speed-up. The verdicts still show once here.
131:     const witnessed=witnessedByContext.get(scope),role=view?.managerRole,state=view?.state;
132:     if(state&&(role==="playerOne"||role==="playerTwo")&&key===viewContextKey){
133:       if(Array.isArray(state.guessLockedRoles)&&state.guessLockedRoles.includes(role)){witnessed.add("WINDOW_OPEN");witnessed.add("GUESS_ENTRY");}
134:       if(Array.isArray(state.signingLockedRoles)&&state.signingLockedRoles.includes(role)){witnessed.add("WINDOW_OPEN");witnessed.add("GUESS_ENTRY");witnessed.add("SIGNING_ENTRY");}
135:     }
136:     return witnessed;
137:   }
138:   function pstcCanResumeResults(){return Boolean(pstcCanRoute()&&view.state?.phase==="COMPLETED"&&!pstcReplayPhase()&&REPLAY_PHASES.every(phase=>pstcWitnessSet(viewContextKey).has(phase))&&pstcWitnessSet(viewContextKey).has("RESULTS_VIEWED"));}
139:   // r93 O1 (HUNT_AREAS_1_2, Nik's pick 2026-11-15): this phone has not shown this manager the completed Transfer War yet (a
140:   // reload or app reopen right after the lock that completed it, or a tab away when the rival locked). Its dashboard then
141:   // offers VIEW TRANSFER VERDICTS first, and the Season Results route takes the button only once the verdicts were on screen.
142:   // The same browser-only viewing hint as the replay (pstcMarkWitness): no read, no write, nothing shared with the rival.
143:   function pstcVerdictsUnseen(){return Boolean(pstcCanRoute()&&view.state?.phase==="COMPLETED"&&!pstcWitnessSet(viewContextKey).has("COMPLETED"));}
144:   // Seeing completed verdicts does not mean Results was opened. Keep that navigation hint separate so a
145:   // reload before the Results tap still follows the normal season dashboard / transfer recovery route.
146:   function pstcRememberResultsView(){
147:     if(!pstcCanRoute()||view.state?.phase!=="COMPLETED"||pstcReplayPhase())return false;
148:     const witnessed=pstcWitnessSet(viewContextKey);if(!REPLAY_PHASES.every(phase=>witnessed.has(phase)))return false;
149:     if(witnessed.has("RESULTS_VIEWED"))return true;witnessed.add("RESULTS_VIEWED");
150:     try{const key=pstcViewingStorageKey();if(key)root.writeStorageValue?.(key,JSON.stringify([...witnessed]));}catch(_error){}
151:     return true;
152:   }
153:   function pstcTransferScreenVisible(){const screen=root.document&&root.document.getElementById("transferChallenge");return Boolean(screen&&!screen.classList.contains("hidden"));}
154:   function pstcReplayPhase(key=viewContextKey){return replayContextKey===key&&replayQueue.length?replayQueue[0]:null;}
155:   function pstcPrepareReplay(){
156:     const key=viewContextKey,actual=view?.state?.phase;
157:     if(!key||!REPLAY_PHASES.includes(actual)){replayContextKey="";replayQueue=[];return false;}
158:     if(replayContextKey===key&&replayQueue.length)return true;
159:     const actualIndex=REPLAY_PHASES.indexOf(actual),witnessed=pstcWitnessSet(key),missing=REPLAY_PHASES.slice(0,actualIndex).filter(phase=>!witnessed.has(phase));
160:     replayContextKey=missing.length?key:"";replayQueue=missing;return missing.length>0;
161:   }
162:   function pstcMarkWitness(key,phase){
163:     if(!key||!REPLAY_PHASES.includes(phase)||!pstcTransferScreenVisible())return;
164:     const witnessed=pstcWitnessSet(key);if(witnessed.has(phase))return;witnessed.add(phase);
165:     try{const storageKey=pstcViewingStorageKey();if(storageKey)root.writeStorageValue?.(storageKey,JSON.stringify([...witnessed]));}catch(_error){}
166:   }
```
### lines 744-746
```javascript
744:   // Phoenix W2: this manager's own spin mark for this season, from the Transfer Challenge read just made for this request (no
745:   // new read). Only before the window starts (once it has, view.state already says both spun).
746:   function pstcOwnSpinSaved(request){const role=view?.managerRole;return Boolean(view&&request&&viewContextKey===request.key&&!view.state&&(role==="playerOne"||role==="playerTwo")&&view.spinMarks&&view.spinMarks[role]);}
```

(End of packet G11. Answer with the report only.)

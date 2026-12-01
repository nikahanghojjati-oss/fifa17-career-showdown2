# Fable 5.2 bounded hunt G19: Screen order and navigation locks: no step skipped, "Finish this step first", the Reus Gate holds until ready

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
The season's steps open in a fixed order, never skipped or reordered: Chamber Men -> RRR -> the squad board -> Prime Pack -> Transfer War -> Season Results -> Commit. Each step opens the next only after its own record says it is done: `pstcChamberMenFirst`, `pstcSquadFirst`, `pstcRouletteFirst`, `pstcPrimePackFirst` / `pstcPrimePackFirstNow`, then `pstcOpenNow`; after the Transfer War `pstcSquadAfterTransfers`. Career Start opens season 1 (`pcstOpenTransferChallenge`).
- **Nav locks:** while a locked screen is up (`LOCKED_SCREENS`: Transfer War, Season Results, Select League, the club screen) the nav bar shows "Finish this step first" (`navLockState`, `vsNavLock`, `vsNavFor`, `vsMountNav`).
- **Reus Gate:** the loading screen stays until the next screen is really ready (`vsGateHold`, `vsGateRaise`, `vsGateWatch`, `vsGateRelease`, `vsShow`, `vsExpect`), capped at 15 s (`LOAD_HOLD_MAX_MS`); FR8-04 (#1675): any held game screen keeps the splash.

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
- Then one block per finding: ID (G19-01, G19-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Never skipped.** Can a phone open Prime Pack before RRR is done, the Transfer War before Prime Pack is done, Season Results before the Transfer War is done, or a step of season N+1 before season N is committed (a reload between steps, a fresh phone, a step whose record write failed, a slow read)? Name the gate that would let it through.
2. **Never repeated or stuck.** Can a step open twice in a row (two gates firing, a reload during the hand-over), or can the hand-over stall between two steps (the old step closed, the next never opens) with no button?
3. **Nav locks.** Can the player leave a locked screen through the nav bar, the Home tile or the back button mid-step and lose the step (`LOCKED_SCREENS` covers only four screens: can Chamber Men, RRR, the squad board or Prime Pack be left mid-step, and does coming back resume it)? Can a lock stay on after its screen closed, so the nav is dead on Home?
4. **Reus Gate.** Can the gate release onto an empty or half-drawn screen, hold past its cap, or wait for an element that never appears (`vsExpect`, `vsGateWatch`)? Can a screen shown while the cover is up be covered or dimmed after the cover drops?
5. **Order on both phones.** Can the two phones be on different steps for good (one in Prime Pack, one already in the Transfer War waiting), with neither able to move on?

## Known (do not report)
- FR8-04 (any held game screen keeps the splash) and FR8-01 (steady clock for the cover) FIXED #1675.
- FR6-02: the window opens only through `pstcOpenNow`, whose roulette-first check keeps it shut if the Special Player draw fails (NOT A BUG).
- The Reus Gate and screen holds are capped at 15 s by design; after the cap the cover drops.
- FR2-04: the RRR pull is seeded, so a fresh phone replays the same pull (P3, by design).
- Each step's own internals are hunted in G5-G8 and G3/G4; this packet is the order and the hand-overs.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/startJoinViewModel.js (146 lines in total)
### lines 16-18
```javascript
16:   const NAV_LOCK_TEXT="Finish this step first";
17:   const LOCKED_SCREENS=Object.freeze({transferChallenge:"transfer-window",seasonEntry:"season-entry",leagueWheelScreen:"setup",clubWheelScreen:"setup"});
18:   const sjScreenIds=Object.freeze(["mainMenu","createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary","statistics","careerStatistics","trophyRoom","legacy","ruleBook","story"]);
```
### lines 137-143
```javascript
137:   function navLockState(activeScreen){
138:     if(activeScreen===null||sjScreenIds.includes(activeScreen)){
139:       const reason=activeScreen===null?null:LOCKED_SCREENS[activeScreen]||null;
140:       return sjFreeze({locked:reason!==null,reason});
141:     }
142:     throw new TypeError("NAV_SCREEN_UNKNOWN");
143:   }
```

## FILE: js/v10Screens.js (713 lines in total)
### lines 18-21
```javascript
18:   const STYLE_TIMEOUT_MS=4000;
19:   // r87 (lead, 2026-11-01): a shown screen whose Team V files are still arriving when STYLE_TIMEOUT_MS ends stays held (under
20:   // the in-app Reus) until they land or fail, up to this cap; only then does the app's own screen show.
21:   const LOAD_HOLD_MAX_MS=15000;
```
### lines 98-109
```javascript
98:   // ---- pure nav model ----
99:   function vsNavLock(screen){
100:     const model=vsStartJoin();
101:     if(!screen||!model||typeof model.navLockState!=="function")return {locked:false,reason:null};
102:     try{const state=model.navLockState(screen);return {locked:state.locked===true,reason:state.locked===true?state.reason:null};}
103:     catch(error){return {locked:false,reason:null};}
104:   }
105:   function vsNavFor(screen,loading=false){
106:     const entry=Object.prototype.hasOwnProperty.call(NAV_SCREENS,screen)?NAV_SCREENS[screen]:null;
107:     const lock=vsNavLock(screen);
108:     return vsFreeze({active:entry?entry[0]:"home",locked:lock.locked,reason:lock.reason,mode:loading?"none":entry?entry[1]:"hidden"});
109:   }
```
### lines 358-422
```javascript
358:   function vsGateHold(now=false){
359:     if(now===true&&gate.lowering===null&&!gate.raisedAt){if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}vsGateRaise(true);return;}
360:     if(gate.lowering!==null){root.clearTimeout(gate.lowering);gate.lowering=null;const el=vsGateEl();if(vsGateOwns(el)){el.classList.remove("is-exiting");el.setAttribute("aria-busy","true");el.removeAttribute("aria-hidden");vsSetNavMode("none");}else{gate.raisedAt=0;vsGateForget(el);}}
361:     if(gate.timer!==null||gate.raisedAt)return;
362:     gate.timer=root.setTimeout(vsGateRaise,GATE_GRACE_MS);
363:   }
364:   function vsGateRaise(now=false){
365:     gate.timer=null;
366:     const el=vsGateEl();
367:     // Another owner already shows it (or it is on its way out from startup): leave it alone.
368:     if(!el||!vsGateHeld())return;
369:     // (Verify on #1633) a slow screen is never faded in: it is up whole however it came to be raised.
370:     const slow=vsGateSlow();if(slow){now=true;vsGateWatch(el);}
371:     if(!el.hidden&&!el.classList.contains("hidden")){if(slow)gate.timer=root.setTimeout(()=>vsGateRaise(true),50);return;}
372:     const text=vsHost("loadingText");
373:     el.dataset.v10Gate="1";el.dataset.v10GateText=text?text.textContent:"";el.dataset.v10GateLabel=el.getAttribute("aria-label")||"";
374:     if(text)text.textContent="LOADING";
375:     el.setAttribute("aria-label","Loading");el.setAttribute("aria-busy","true");el.removeAttribute("aria-hidden");
376:     // Fades in over the dark page with the splash's own opacity transition (is-exiting is its 0 state); a slow hold shows it whole.
377:     if(now===true){const was=el.style.transition;el.style.transition="none";el.classList.remove("is-exiting","hidden");el.hidden=false;void el.offsetWidth;el.style.transition=was;}
378:     else{el.classList.add("is-exiting");el.classList.remove("hidden");el.hidden=false;void el.offsetWidth;el.classList.remove("is-exiting");}
379:     // raisedAt is also the "cover is up" flag: never 0, even when a coarse timer (resistFingerprinting) reads 0 at the start.
380:     gate.raisedAt=Math.max(1,vsNow());
381:     vsSetNavMode("none");
382:   }
383:   // (Verify on #1633: Nik's first entry, once in 12, showed the empty held screen for 1.1 s) another owner's loading screen
384:   // leaving while a slow screen is held (the startup splash at its 15 s cap, its 240 ms fade, a timer a busy page runs late)
385:   // no longer uncovers it: its fade is called off (it stays whole), and the moment it is hidden the gate puts it back up, in the
386:   // same task (a MutationObserver runs before the next frame is painted). The 50 ms look above stays as the fallback.
387:   let gateWatch=null;
388:   function vsGateWatch(el){
389:     if(gateWatch||!el||typeof root.MutationObserver!=="function")return;
390:     gateWatch=new root.MutationObserver(()=>{
391:       if(vsGateOwns(el)||gate.lowering!==null||!vsGateSlow())return;
392:       if(!el.hidden&&!el.classList.contains("hidden")){if(el.classList.contains("is-exiting"))el.classList.remove("is-exiting");return;}
393:       if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}
394:       if(!gate.raisedAt)vsGateRaise(true);
395:     });
396:     try{gateWatch.observe(el,{attributes:true,attributeFilter:["class","hidden"]});}catch(_error){gateWatch=null;}
397:   }
398:   // Roster Roulette or the Special Player reveal may take the loading screen over while it is up (they relabel it): from then
399:   // on it is theirs to hide.
400:   const vsGateOwns=el=>Boolean(el&&el.dataset.v10Gate==="1"&&el.getAttribute("aria-label")==="Loading");
401:   function vsGateForget(el){if(el&&el.dataset){delete el.dataset.v10Gate;delete el.dataset.v10GateText;delete el.dataset.v10GateLabel;}}
402:   function vsGateRelease(){
403:     if(vsGateHeld())return;
404:     if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}
405:     if(!gate.raisedAt||gate.lowering!==null)return;
406:     gate.lowering=root.setTimeout(()=>{
407:       const el=vsGateEl();
408:       if(!el||!vsGateOwns(el)){gate.lowering=null;gate.raisedAt=0;vsGateForget(el);return;}
409:       el.setAttribute("aria-hidden","true");el.setAttribute("aria-busy","false");el.classList.add("is-exiting");
410:       // The bar comes back with the screen, as it does when the startup splash leaves.
411:       vsPaintNav(vsActiveScreen());
412:       gate.lowering=root.setTimeout(()=>{
413:         gate.lowering=null;gate.raisedAt=0;
414:         if(!vsGateOwns(el)){vsGateForget(el);return;}
415:         const text=vsHost("loadingText");
416:         if(text)text.textContent=el.dataset.v10GateText||"";
417:         if(el.dataset.v10GateLabel)el.setAttribute("aria-label",el.dataset.v10GateLabel);
418:         delete el.dataset.v10Gate;delete el.dataset.v10GateText;delete el.dataset.v10GateLabel;
419:         el.hidden=true;el.classList.add("hidden");
420:       },GATE_EXIT_MS);
421:     },Math.min(GATE_MIN_MS,Math.max(0,GATE_MIN_MS-(vsNow()-gate.raisedAt))));
422:   }
```
### lines 489-543
```javascript
489:   function vsExpect(id){
490:     const host=vsHost(id);
491:     if(!host||!host.dataset||mounted.has(id))return false;
492:     vsSettle(id);
493:     host.dataset.v10Pending="1";
494:     pending.set(id,{host,since:vsNow(),timer:vsPendingTimer(id)});
495:     // (Verify on #1633) a slow screen whose frame will hold (Select League while its board is built) is covered from its first
496:     // frame: drawing it waits for Team V's file, and the grace before the cover was the gap a busy page stretched to a second.
497:     // r100 L10 on #1676 (Nik's JOIN at 390x844): Select League can open before the shared entry or the board says it will hold
498:     // (the pair is not active yet), and until its look mounts (data-v10-setup) the page under it is the flat dark base with no
499:     // room. A slow screen is therefore covered from its first frame whatever its frame will say; one that turns out not to hold
500:     // is revealed as soon as it is drawn, as any screen is.
501:     vsGateHold(registry.get(id)?.slowHold===true||vsSlowDeferred(id));
502:     vsSyncStyles();
503:     return true;
504:   }
505:   // Draws a registered screen if the app is showing it. A null frame keeps the app's own screen.
506:   // r75: the show() whose pictures and plate are still decoding owns the cover. Another show() of the same screen meanwhile (a
507:   // module re-showing on a data change with the same frame) used to settle it at once and reveal the screen before its plate.
508:   const decoding=new Map();
509:   async function vsShow(id){
510:     let revealed=false,held=false;const token={};
511:     try{
512:       const def=registry.get(id);
513:       if(!def)return false;
514:       await vsLoadScreen(id);
515:       if(!vsIsShown(id))return false;
516:       const host=vsHost(id),frame=def.frame();
517:       if(frame===null||frame===undefined){vsUnmount(id);vsSyncStyles();return false;}
518:       const current=mounted.get(id);
519:       // HOLD: nothing to draw yet. A drawn screen keeps its frame; a covered one stays covered (its module shows it later).
520:       if(frame===HOLD){
521:         if(current)return true;// a drawn screen keeps its frame; finally leaves it pending while vsHeld (held by its module)
522:         held=true;
523:         if(!pending.has(id)&&host.dataset){host.dataset.v10Pending="1";pending.set(id,{host,since:vsNow(),timer:vsPendingTimer(id)});vsGateHold(def.slowHold);vsSyncStyles();}
524:         else if(def.slowHold)vsGateHold(true);
525:         return false;
526:       }
527:       if(current&&current.frame===frame&&current.host===host&&host.isConnected!==false){if(pending.has(id)&&slowNow.has(id)&&!decoding.has(id))revealed=true;return true;}
528:       // A screen drawn for the first time (or drawn again) keeps its content invisible until its pictures are decoded, then
529:       // reveals once; a screen the app did not expect() gets that pending state here.
530:       if(!current&&!pending.has(id)&&host.dataset){host.dataset.v10Pending="1";pending.set(id,{host,since:vsNow(),timer:vsPendingTimer(id)});vsGateHold();}
531:       // Styles first, then mount: Team V's layout code measures a container its own CSS already sizes.
532:       mounted.set(id,{frame,host});
533:       vsSyncStyles();
534:       // The picture watcher is on before mount, so every picture Team V's mount or boot adds (now or later) is held until decoded.
535:       vsWatchImages(id,host);
536:       try{def.mount(frame,host);}
537:       catch(error){if(mounted.get(id)?.frame===frame){mounted.delete(id);vsUnwatchImages(id);}vsSyncStyles();throw error;}
538:       vsSyncStyles();
539:       // Still pending (content invisible) while the pictures decode; the reveal below starts only once they are ready.
540:       if(pending.has(id)){decoding.set(id,token);try{await vsDecodeImages(host,id);}finally{if(decoding.get(id)===token)decoding.delete(id);}if(vsIsShown(id)&&mounted.get(id)?.frame===frame)revealed=true;}
541:       return true;
542:     }finally{if(!held&&!decoding.has(id)&&!vsHeld(id))vsSettleDrawn(id,revealed);}
543:   }
```
### lines 582-597
```javascript
582:   function vsMountNav(){
583:     if(!navPromise)navPromise=(async()=>{
584:       const css=ALWAYS_ON.map(vsStyle);
585:       await vsScript(...NAV.model);
586:       await vsScript(NAV.script[0],BASE+NAV.script[1],NAV.script[2]);
587:       await Promise.all(css);
588:       const state=vsNavFor(vsActiveScreen(),vsLoadingVisible());
589:       root.SDNav.mount({nav:{active:state.active,locked:state.locked,reason:state.reason},routes:ROUTES,onNavigate:vsGo,adopt:false,bottomHost:"body"});
590:       vsLandmarks();
591:       navMounted=true;
592:       vsPaintNav(vsActiveScreen());
593:       vsSyncStyles();
594:       return true;
595:     })().catch(error=>{navPromise=null;throw error;});
596:     return navPromise;
597:   }
```

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 698-731
```javascript
698:   // r88 Chamber Men (Nik 2026-11-02): before this season's roulette, both managers play a 7-round shootout; each goal loads one
699:   // live round in the rival's cylinder (js/chamberMen.js). false keeps the window shut: he went back to Showdown Home, or the step or its result could
700:   // not load (the dashboard says so; tapping again comes back). On true, chamberGate holds this season's two cylinders.
701:   async function pstcChamberMenFirst(request){
702:     chamberGate=null;rouletteError="";
703:     try{
704:       if(!view||!view.managerRole||!request)return true;
705:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
706:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
707:       if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
708:       let timer;const step=await Promise.race([pstcLoadScript("chamber-men-step","js/chamberMenStep.js",()=>root.CareerModeChamberMenStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
709:       if(!step||!await step.ensure()){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
710:       const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,confirmedAtMs,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")}};
711:       if(!step.applies(ctx))return true;
712:       const provided=await pstcProviderOptions(request,true);
713:       if(!provided){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
714:       if(!pstcRequestMatches(request))return false;
715:       const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
716:         resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}};
717:       // The Transfer War started, so both managers spun with this season's cylinders already (their marks hold the outcome):
718:       // nothing finished is shown again and the roulette is passed too.
719:       // Phoenix W2 (fresh device): this manager's own spin mark for this season is on the server, so he finished this season's
720:       // Chamber Men and roulette (the mark is written by the roulette's last tap). A phone swapped in after that goes straight
721:       // on; nothing finished is shown again. The shared record decides, this phone's done note is only a speed-up.
722:       if(view.state||pstcOwnSpinSaved(request)){step.markDone(ctx);return true;}
723:       const go=await step.run(ctx,io);
724:       if(go!==true){if(!step.wentHome?.())rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
725:       const cylinders=await step.cylinders(ctx,io);
726:       if(!cylinders||cylinders.ok!==true){rouletteError=PSTC_ROULETTE_TEXT.chamberCylinders;return false;}
727:       // Fable F17-01: an earlier season's cylinders, only for a season whose spin marks lost an outcome (kept copy, else one read).
728:       chamberGate={key:request.key,season:request.seasonNumber,chambers:cylinders.chambers,score:cylinders.score,earlier:k=>step.cylinders({...ctx,season:k},io)};
729:       return true;
730:     }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
731:   }
```
### lines 770-807
```javascript
770:   async function pstcSquadFirst(request){
771:     squadGate=null;rouletteError="";
772:     try{
773:       if(!view||!view.managerRole||!request)return true;
774:       // The Transfer War started: both squads were locked and the roulette spun on them (nothing finished is shown again).
775:       if(view.state)return true;
776:       // Phoenix W2: his own spin mark is saved, so both squads were locked before it (the roulette waits for both): straight on.
777:       if(pstcOwnSpinSaved(request))return true;
778:       // M1 (2.4.0 hunt): both managers already spun this season's roulette on a version before squads (an update in the middle
779:       // of the Showdown): that roulette is settled without squads, so no squad is asked for it. From the marks the Transfer
780:       // Challenge read just made; a season spun on squads (or not spun yet) still asks as before.
781:       const marks=view.spinMarks;
782:       if(marks&&["playerOne","playerTwo"].every(role=>pstcSpunBeforeSquads(marks[role])))return true;
783:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
784:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
785:       if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
786:       const steps=await pstcSquadSteps();
787:       if(!steps){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
788:       const clubs={playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")};
789:       const ctx=pstcSquadContext(request,"pre",null);
790:       if(!steps.step.applies(ctx))return true;
791:       ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,clubs);
792:       if(ctx.special===undefined){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
793:       const provided=await pstcProviderOptions(request,true);
794:       if(!provided){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
795:       if(!pstcRequestMatches(request))return false;
796:       const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
797:       ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
798:       const go=await steps.step.run(ctx,io);
799:       if(go!==true){if(!steps.step.wentHome?.())rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
800:       const boards=await steps.step.boards(ctx,io);
801:       if(!boards||boards.ok!==true){rouletteError=PSTC_ROULETTE_TEXT.squadBoards;return false;}
802:       squadGate={key:request.key,season:request.seasonNumber,sheets:boards.sheets};
803:       // the Touchline Gazette's squad news: last season's two "pre" sheets kept too (no read when this phone has them)
804:       Promise.resolve(steps.step.gazetteWarm?.(ctx,io)).catch(()=>null);
805:       return true;
806:     }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
807:   }
```
### lines 818-841
```javascript
818:   async function pstcSquadAfterTransfers(){
819:     squadError="";
820:     let steps=null;
821:     try{
822:       const request=pstcRequestContext();
823:       if(!view||!view.managerRole||!request||view.state?.phase!=="COMPLETED"||viewContextKey!==request.key)return true;
824:       const confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
825:       if(!Number.isFinite(confirmedAtMs))return pstcSquadFail(null);
826:       steps=await pstcSquadSteps();if(!steps)return pstcSquadFail(null);
827:       const clubs={playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")};
828:       const ctx=pstcSquadContext(request,"post",null);
829:       if(!steps.step.applies(ctx)||steps.step.isDone(ctx))return true;
830:       ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,clubs);
831:       if(ctx.special===undefined)return pstcSquadFail(steps);
832:       const provided=await pstcProviderOptions(request,true);
833:       if(!provided)return pstcSquadFail(steps);
834:       if(!pstcRequestMatches(request))return false;
835:       const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
836:       ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
837:       Promise.resolve(steps.step.gazetteWarm?.(ctx,io)).catch(()=>null);
838:       const go=await steps.step.run(ctx,io);
839:       return go===true?true:pstcSquadFail(steps);
840:     }catch(_error){return pstcSquadFail(steps);}
841:   }
```
### lines 861-904
```javascript
861:   // r50: the first open loads the Transfer runtime and reads authority; show it and share one attempt.
862:   // r87 Russian Roster Roulette (js/rosterRouletteStep.js): before this season's Transfer Challenge opens, this manager does
863:   // the season's roulette once (board from season 2, both spins, the release). It decides for itself whether it applies (a
864:   // Showdown confirmed on r87 or later, not done yet on this browser) and never rejects. false = he went back to Home, or the
865:   // step itself could not load: the window then stays shut with a TRY AGAIN line on the dashboard (red team R87-B-02).
866:   // The confirm time comes with the Setup read; only a manager whose Setup state came from his own confirm tap reads it once.
867:   async function pstcRouletteFirst(request){
868:     rouletteError="";
869:     try{
870:       if(!view||!view.managerRole||!request)return true;
871:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
872:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
873:       // Every Setup read carries the confirm time (the ledger's updatedAt is a required field), so a missing one means the
874:       // Setup could not be read just now: the window stays shut with the reason, never opened without the roulette (Fable F2-05).
875:       if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
876:       // F2-02 / F2-10: this season's marks from the read just made (no new read), whether the window already opened (both
877:       // managers spun), where this manager's outcome goes, and a fresh look at the marks for the version stop's TRY AGAIN.
878:       const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")},confirmedAtMs,phase:view.state?.phase||"NOT_STARTED",
879:         marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state),
880:         remember:outcome=>pstcRememberOutcome(request,view?.managerRole,outcome),
881:         refreshMarks:async()=>{const fresh=await pstcRefresh(true,false);return fresh&&viewContextKey===request.key?{marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state)}:null;},
882:         verdicts:season=>pstcRouletteVerdicts(request,season),
883:         // Nik 2026-11-02: the roulette's button names the next screen; and once the Transfer War has started after a Prime Pack,
884:         // this season's roulette and Prime Pack are both finished (nothing finished is shown again).
885:         primePackNext:()=>pstcPrimePackNext(request,confirmedAtMs),passed:Boolean(view.state)&&pstcPrimePackApplies(request,confirmedAtMs),
886:         // r88 Chamber Men: this season's cylinders (a Showdown that plays it never spins one bullet; earlier seasons replay
887:         // their saved spin marks).
888:         chamberMen:chamberGate&&chamberGate.key===request.key?{active:true,chambers:{[chamberGate.season]:chamberGate.chambers},score:chamberGate.score,earlier:chamberGate.earlier}:null,
889:         // r91 Squad Management: the two locked squads are this season's boards.
890:         squads:squadGate&&squadGate.key===request.key?squadGate.sheets:null};
891:       let timer;const step=await Promise.race([pstcLoadScript("roster-roulette-step","js/rosterRouletteStep.js",()=>root.CareerModeRosterRouletteStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
892:       if(!step){rouletteError=PSTC_ROULETTE_TEXT.load;return false;}
893:       // The Special Player draw for the signing form (R87-SP-02), also when the roulette is already done here (Fable F2-06).
894:       if(typeof step.ensureDraw==="function"&&!await step.ensureDraw()){rouletteError=PSTC_ROULETTE_TEXT.draw;return false;}
895:       rouletteGate={key:request.key,applies:pstcRouletteAppliesTo(confirmedAtMs,step)};
896:       // Done on this browser before (or the step does not run for this manager): his mark still goes to the server once.
897:       // Phoenix W2: his own spin mark is saved (another device, or cleared storage): the roulette is finished for him, its
898:       // result card was read before that mark was written. Only the rival's spin can still be waited for (the dashboard says so).
899:       if(pstcOwnSpinSaved(request)||!step.decide(ctx)){rouletteClearedKey=request.key;await pstcAfterSpin(request);return true;}
900:       const go=await step.runBeforeTransfers(ctx);
901:       if(go){rouletteClearedKey=request.key;await pstcAfterSpin(request);}
902:       return go;
903:     }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.error;return false;}
904:   }
```
### lines 913-957
```javascript
913:   function pstcPrimePackNext(request,confirmedAtMs){
914:     if(!pstcPrimePackApplies(request,confirmedAtMs)||view?.state)return false;
915:     try{const list=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PRIME_PACK_DONE_KEY)||"[]");return !(Array.isArray(list)&&list.includes(`${request.rivalryId}|${request.seasonNumber}|${view?.managerRole}`));}catch(_error){return true;}
916:   }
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
929:   async function pstcPrimePackFirstNow(request){
930:     primePackLoadError=false;
931:     try{
932:       if(!view||!view.managerRole||!request)return true;
933:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
934:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
935:       // Fable F13-04: an unknown confirm time keeps the window shut (TRY AGAIN) instead of skipping a Prime Pack that may apply.
936:       if(!Number.isFinite(confirmedAtMs)){primePackLoadError=true;return false;}
937:       let timer;const step=await Promise.race([pstcLoadScript("prime-pack-step","js/iconGuessStep.js",()=>root.CareerModeIconGuessStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
938:       if(!step){primePackLoadError=true;return false;}
939:       // applies() needs the round engine (js/iconGuess.js): load it first, or an r87 Showdown would skip the Prime Pack.
940:       if(!await step.ensure()){primePackLoadError=true;return false;}
941:       const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,confirmedAtMs};
942:       if(!step.applies(ctx))return true;
943:       // Nik 2026-11-02 (order audit): the Transfer War started, so this round is over (a manager starts it only after his
944:       // Prime Pack result): a fresh browser goes on without showing the finished round again.
945:       if(view.state){step.markDone?.(ctx);return true;}
946:       const provided=await pstcProviderOptions(request,true);
947:       if(!provided){primePackLoadError=true;return false;}
948:       if(!pstcRequestMatches(request))return false;
949:       const options=provided.options;
950:       const go=await step.run(ctx,{firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
951:         // Fable F13-03: back from a locked screen the monotonic clock may have stood still; take a fresh server anchor.
952:         resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}});
953:       // false without the manager choosing Showdown Home is a fault: the caller says so instead of a generic error.
954:       if(go!==true&&!step.wentHome?.())primePackLoadError=true;
955:       return go===true;
956:     }catch(_error){primePackLoadError=true;return false;}
957:   }
```
### lines 1080-1083
```javascript
1080:   // Fable F2-11: an earlier BACK from the roulette is forgotten first. Fable F2-14: the replay of phases this phone did not see
1081:   // is set before the screen shows, so it never mounts the live phase first. Fable F2-01: the roulette's card and stage come
1082:   // down on every way out, a navigation that fails included.
1083:   async function pstcOpenNow(){if(!pstcSharedMarker())return false;try{root.CareerModeRosterRouletteStep?.forgetHome?.();}catch(_error){}await pstcEnsureDependencies();const request=pstcRequestContext(),result=await pstcRefresh();if(!request||!result||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;if(typeof root.navigateTo!=="function")pstcFail("TRANSFER_NAVIGATION_UNAVAILABLE");if(!await pstcChamberMenFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcSquadFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}const rouletteGo=await pstcRouletteFirst(request);try{root.CareerModeChamberMenStep?.close?.();}catch(_error){}try{root.CareerModeSquadSheetStep?.close?.();}catch(_error){}if(!rouletteGo||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcPrimePackFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}let shown=false;try{pstcPrepareReplay();pstcRender();shown=await root.navigateTo("transferChallenge");}finally{pstcCloseRoulette();}if(shown===false||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;pstcPrepareReplay();pstcRender();return true;}
```

## FILE: js/productionSharedCareerStart.js (628 lines in total)
### lines 180-207
```javascript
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
```

(End of packet G19. Answer with the report only.)

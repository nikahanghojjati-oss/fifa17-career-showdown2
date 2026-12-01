# Fable 5.2 fix check FC3: An updated page reloads at the next safe Home moment; the Season Results wait reads the rival's confirm when the listener goes silent (H3-01, H3-02, H1 lead)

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
Fable 5.2 found the bug(s) below (in the read-only r101 hunts H1-H4 at gameplay/r101 832607b0); an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the service-worker update path (CMS_ACTIVATE_UPDATE, controllerchange, two tabs, a reload in the middle of a step), Season Results publish and BOTH MANAGERS CONFIRMED, the #1596 Season Commit wait check it copies, and reads per season (state the count).

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FC3-01, FC3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r101 at 832607b0 (the first update after 3.0.0 Phoenix, which is live on main).
- PR #1692 "r101: fix the confirmed hunt findings (Terminal Close, squad pick, updates, Prime Pack, P3s)", head `5e9861f68c4c9179ac54c50518064b3731e4bd93`, into `gameplay/r101`.
  (Also changes tests only, not shown: tests/contracts/r100-tap-memory-wiring-contracts.cjs, tests/contracts/r101-hunt-squad-pick-contracts.cjs, tests/contracts/r101-hunt-steady-clock-contracts.cjs, tests/contracts/r101-hunt-update-reload-contracts.cjs, tests/contracts/r101-p3-prime-pack-contracts.cjs, tests/contracts/r83-terminal-close-replacement-contracts.cjs, tests/contracts/r87-upgrade-continue-hold-contracts.cjs, tests/contracts/r94-namesake-signings-contracts.cjs, tests/pos20-registry/r101-hunt-squad-pick-contracts.json, tests/pos20-registry/r101-hunt-steady-clock-contracts.json, tests/pos20-registry/r101-hunt-update-reload-contracts.json.)
- PR #1693 "r101: Season Results backup check when the wait listener goes silent (hunt H1 lead)", head `6d889362a7ccb9d3ed13fb73bb808b4127e01eaa`, into `gameplay/r101`.
  (Also changes tests only, not shown: tests/browser/fault-injection-journey.cjs, tests/browser/support/fij-silent-results.js, tests/contracts/r101-results-wait-check-contracts.cjs, tests/contracts/waiting-continuity-contracts.cjs, tests/contracts/waiting-reads-contracts.cjs, tests/pos20-registry/r101-results-wait-check-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| H3-01 | P2 UNSURE | REAL by code, P2 | offlineApp.js: 4.5 s message wait (OFFLINE_MESSAGE_TIMEOUT_MS); the worker walks ~275 shell paths before skipWaiting (service-worker.js:600) and activates anyway; the catch cleared activationRequested so controllerchange skipped the reload FR8-02 relies on. | A page that had a worker at start and is taken over by a new one reloads at its next safe moment on Home (autoUpdateSafe), at once when it asked; never twice; never on a first install. Contract r101-hunt-update-reload U1. |
| H3-02 | P2 | REAL, P2 | Same handler: a second tab (activationRequested false) never reloaded after the first tab's update; old ?v= files not in the kept cache answer Response.error() (service-worker.js:639). Mixed versions on one device, which pre-launch forbids. | Same fix (reload at the next safe, visible Home moment, never mid-step). Contract U2/U3. |
| H1 lead (Season Results silent listener) | verifier lead | REAL by reading, P2, FIXED in PR #1693 (Nik's card 2026-12-01 19:21 UTC "Add the backup check") | productionSharedSeasonResults.js: the 15 s timer ran only when SeasonCommit.waitingListenerHealthy() was false (it counts the seasonResults watch) and the 3 s tick stopped on pssrWaitHealthy, so a silent listener held CONFIRMED · WAITING FOR ... until a touch. FIJ_FAULT=silentresults on 832607b0: stuck 90 s+, no path out. | #1693 head 3de2e33a: pssrWaitCheck (copy of #1596 psscWaitCheck: readServerNext on seasonResults/season_N + light check, 15 s for 3 min then 60 s, only while this phone confirmed and waits). Contracts r101-results-wait-check (fails on 832607b0) + waiting-reads (21 reads per 10-min healthy wait, as the commit). FIJ silentresults: 7 s (no hold), 49 s after a 240 s hold. Reads: 240 s silent wait = 15 doc / 28 billed; about 2.1 billed per wait check: 1 min ~9, 3 min ~26, 10 min ~41, 30 min ~84 billed on the waiting phone. |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).
- The wait check's cost was Nik's choice (2026-12-01 card): one light check per 15 s for the first 3 minutes of a results wait, then per 60 s, only on the phone that confirmed and waits (about 2.1 billed reads per check). Report reads only beyond that, or outside that wait.
- The Season Commit wait check (#1596, psscWaitCheck) is the model copied here and is already proven; the 3 s check standing down on a healthy listener is by design.
- Pre-launch: an update that lands mid-step on a page that is not on Home waits for the next safe Home moment by design (no reload in the middle of a step).

## PR #1692 DIFF: js/offlineApp.js (+29 -8)
```diff
@@ -9,6 +9,12 @@ let deferredInstallPrompt=window.__cmsDeferredInstallPrompt||null;
 let activationRequested=false;
 let lastActivationMessage="";
 let controllerReloaded=false;
+// r101 hunt H3-01/H3-02: the worker that served this page. A new worker taking it over (controllerchange) means this page runs
+// old files under the new build's worker, which pre-launch forbids (one version per device): it reloads at once when this page
+// asked for the update, else at its next safe moment on Home (the auto-update's own test). A first install (no worker at start,
+// the page came from the network) is taken over by the worker of this same build, so only a later change reloads it.
+let pageHadController=Boolean(navigator.serviceWorker?.controller);
+let controllerReloadTimer=null;
 let installPromptCaptured=Boolean(deferredInstallPrompt);
 let installedStandalone=false;
 let offlineReady=false;
@@ -270,6 +276,28 @@ function scheduleAutoApplyUpdate(){
         await activateWaitingUpdate({quiet:true});
     },AUTO_UPDATE_DELAY_MS);
 }
+function onWorkerControllerChange(){
+    if(activationRequested&&!controllerReloaded){
+        controllerReloaded=true;
+        location.reload();
+        return;
+    }
+    // H3-01: this page asked, but the worker's answer came after the 4.5 s wait (activationRequested was cleared) and it
+    // activated anyway. H3-02: another tab of this browser applied the update. Either way this page is old: reload when safe.
+    if(pageHadController&&!controllerReloaded)scheduleControllerReload(AUTO_UPDATE_DELAY_MS);
+    pageHadController=true;
+    void verifyOfflineReadiness(navigator.serviceWorker.controller);
+}
+function scheduleControllerReload(delayMs){
+    if(controllerReloadTimer||controllerReloaded)return;
+    controllerReloadTimer=setTimeout(()=>{
+        controllerReloadTimer=null;
+        if(controllerReloaded)return;
+        if(document.visibilityState==="hidden"||!autoUpdateSafe()){scheduleControllerReload(15000);return;}
+        controllerReloaded=true;
+        location.reload();
+    },delayMs);
+}
 // r90 W8: the install holds only the essential shell; the later screens' offline pack downloads once the worker is active, at
 // idle and a little after Home, two files at a time (service-worker.js CMS_FILL_OFFLINE_PACK). One ask per page.
 const OFFLINE_PACK_DELAY_MS=8000;
@@ -592,14 +620,7 @@ function initializeOfflineApplication(){
         return;
     }
 
-    navigator.serviceWorker.addEventListener("controllerchange",()=>{
-        if(activationRequested&&!controllerReloaded){
-            controllerReloaded=true;
-            location.reload();
-            return;
-        }
-        void verifyOfflineReadiness(navigator.serviceWorker.controller);
-    });
+    navigator.serviceWorker.addEventListener("controllerchange",onWorkerControllerChange);
 
     // r87 first load: the worker's install precaches the whole shell (about 4 MB, and again on every release), which shared
     // the phone's link with Home and held the Reus loading screen about 4 s longer on a slow phone. Registration and the update
```

## PR #1692 FILE AT HEAD 5e9861f6: js/offlineApp.js (663 lines in total), the functions around each change and their callers
### lines 1-29
```javascript
1: const OFFLINE_APP_REVISION=(()=>{
2:     const meta=document.querySelector('meta[name="app-asset-revision"]');
3:     return meta?.content?.trim()||"1.4.0-r1";
4: })();
5: const OFFLINE_MESSAGE_TIMEOUT_MS=4500;
6: const SAFE_UPDATE_SCREENS=new Set(["mainMenu","dashboard"]);
7: let offlineRegistration=null;
8: let deferredInstallPrompt=window.__cmsDeferredInstallPrompt||null;
9: let activationRequested=false;
10: let lastActivationMessage="";
11: let controllerReloaded=false;
12: // r101 hunt H3-01/H3-02: the worker that served this page. A new worker taking it over (controllerchange) means this page runs
13: // old files under the new build's worker, which pre-launch forbids (one version per device): it reloads at once when this page
14: // asked for the update, else at its next safe moment on Home (the auto-update's own test). A first install (no worker at start,
15: // the page came from the network) is taken over by the worker of this same build, so only a later change reloads it.
16: let pageHadController=Boolean(navigator.serviceWorker?.controller);
17: let controllerReloadTimer=null;
18: let installPromptCaptured=Boolean(deferredInstallPrompt);
19: let installedStandalone=false;
20: let offlineReady=false;
21: let offlineRecoveryReady=false;
22: let lastCacheStatus=null;
23: let verifiedConnectivity=navigator.onLine===false?"offline":"online";
24: let connectivityVerified=navigator.onLine===false;
25: let connectivityProbeGeneration=0;
26: 
27: function isStandaloneDisplay(){
28:     return Boolean(
29:         (typeof matchMedia==="function"&&matchMedia("(display-mode: standalone)").matches)
```
### lines 279-300
```javascript
279: function onWorkerControllerChange(){
280:     if(activationRequested&&!controllerReloaded){
281:         controllerReloaded=true;
282:         location.reload();
283:         return;
284:     }
285:     // H3-01: this page asked, but the worker's answer came after the 4.5 s wait (activationRequested was cleared) and it
286:     // activated anyway. H3-02: another tab of this browser applied the update. Either way this page is old: reload when safe.
287:     if(pageHadController&&!controllerReloaded)scheduleControllerReload(AUTO_UPDATE_DELAY_MS);
288:     pageHadController=true;
289:     void verifyOfflineReadiness(navigator.serviceWorker.controller);
290: }
291: function scheduleControllerReload(delayMs){
292:     if(controllerReloadTimer||controllerReloaded)return;
293:     controllerReloadTimer=setTimeout(()=>{
294:         controllerReloadTimer=null;
295:         if(controllerReloaded)return;
296:         if(document.visibilityState==="hidden"||!autoUpdateSafe()){scheduleControllerReload(15000);return;}
297:         controllerReloaded=true;
298:         location.reload();
299:     },delayMs);
300: }
```
### lines 590-639
```javascript
590: function initializeOfflineApplication(){
591:     ensureOfflineStyles();
592:     consumeEarlyInstallPrompt();
593:     installedStandalone=isStandaloneDisplay();
594:     renderConnectivity();
595: 
596:     window.addEventListener("offline",()=>setConnectivityState("offline",true));
597:     window.addEventListener("online",()=>{
598:         connectivityVerified=false;
599:         void verifyNetworkConnectivity();
600:     });
601:     window.addEventListener("beforeinstallprompt",event=>{
602:         event.preventDefault();
603:         deferredInstallPrompt=event;
604:         installPromptCaptured=true;
605:         dispatchOfflineState();
606:     });
607:     window.addEventListener("appinstalled",()=>{
608:         deferredInstallPrompt=null;
609:         installedStandalone=true;
610:         dispatchOfflineState();
611:         window.showAppNotice?.(
612:             "Career Mode Showdown is installed and opens like an app.",
613:             "success",
614:             5500
615:         );
616:     });
617: 
618:     if(!isServiceWorkerSupported()){
619:         setConnectivityState(navigator.onLine===false?"offline":"online",true);
620:         return;
621:     }
622: 
623:     navigator.serviceWorker.addEventListener("controllerchange",onWorkerControllerChange);
624: 
625:     // r87 first load: the worker's install precaches the whole shell (about 4 MB, and again on every release), which shared
626:     // the phone's link with Home and held the Reus loading screen about 4 s longer on a slow phone. Registration and the update
627:     // check now start once the loading screen has handed over to the first screen (bounded at 20 s), on idle. A page the
628:     // worker already controls is served by it either way; an update check from Settings registers at once.
629:     afterStartupHandover().then(registerOfflineApplication).catch(error=>{
630:         offlineReady=false;
631:         offlineRecoveryReady=false;
632:         connectivityVerified=false;
633:         renderConnectivity();
634:         // r87 first load: this now settles after Home is up, where a 10 s error toast would sit over Home's buttons
635:         // (Reus Gate: nothing covers anything). The player can't act on it and play doesn't need the worker, so it is
636:         // logged and shown in Settings' offline diagnostics (renderConnectivity above) instead.
637:         console.warn("[Career Mode Showdown] Offline application support could not be prepared:",error);
638:     });
639: }
```

## PR #1693 DIFF: js/productionSharedSeasonResults.js (+14 -2)
```diff
@@ -339,9 +339,21 @@
   function pssrLiveScreen(){const active=pssrField("seasonEntry");return Boolean(view&&contextKey===pssrRequestContext()?.key&&view.state?.phase!=="RESULTS_READY"&&active&&!active.classList.contains("hidden"));}
   function pssrScreenFresh(request){if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)){const path=`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}
   async function pssrTick(light=false){if(!pssrSharedMarker()||root.document?.visibilityState==="hidden"||busy)return;const request=pssrRequestContext();if(!request)return;if(contextKey&&contextKey!==request.key){view=null;draft=null;contextKey="";renderedContextKey="";}if(view?.state?.phase==="RESULTS_READY"&&view.allResults?.playerOne&&view.allResults?.playerTwo)return;const active=pssrField("seasonEntry");if(view||active&&!active.classList.contains("hidden")){if(light!==true&&active&&!active.classList.contains("hidden"))pssrScreenFresh(request);try{await pssrRefresh(light===true);}catch(_error){}}}
-  function pssrInstall(){if(installed)return true;installed=true;if(root.document){root.document.addEventListener("click",pssrCapture,true);root.document.addEventListener("input",pssrDraftChange,true);root.document.addEventListener("change",pssrDraftChange,true);}root.addEventListener?.("career-mode-shared-season-cursor-change",()=>void pssrTick());if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())void pssrTick();},POLL_MS);root.setInterval(pssrFastTick,FAST_POLL_MS);}return true;}
+  // r101 (hunt H1 lead; Nik's card 2026-12-01 19:21 UTC "Add the backup check"): the #1596 wait check, for the results wait.
+  // While this phone has confirmed its result and waits on the rival's, both timed checks stop as long as the wait listener
+  // looks healthy (Season Commit's waitingListenerHealthy counts the seasonResults watch, and pssrWaitHealthy holds the 3 s
+  // check), and "healthy" has no confirm window of its own (a cached copy ends it at once, silence never does). So one late or
+  // lost delivery of the rival's confirm held "CONFIRMED · WAITING FOR ..." until the screen was touched. During that wait the
+  // 15 s check keeps running and reads the season's shared results from the server (readServerNext, so no copy the listener
+  // left behind is reused); the 3 s check stays held back. One light check per 15 s on the waiting phone for the first 3
+  // minutes of the wait (FAST_POLL_WINDOW_MS), then one per 60 s; a delivery still wakes the screen at once. A failed light
+  // read keeps the view, so the next wait check reads again. Nothing extra while this phone has not confirmed yet.
+  function pssrWaitCheckPath(){try{if(!pssrWaitingKey())return "";const request=pssrRequestContext();return request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`:"";}catch(_error){return "";}}
+  const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;
+  function pssrWaitCheck(){const path=pssrWaitCheckPath();if(!path){waitCheckKey="";return;}if(busy||root.document?.visibilityState==="hidden"||root.navigator?.onLine===false)return;const key=pssrWaitingKey(),now=Date.now();if(key!==waitCheckKey){waitCheckKey=key;waitCheckSince=now;waitCheckLast=0;}if(now-waitCheckSince>=FAST_POLL_WINDOW_MS&&now-waitCheckLast<WAIT_CHECK_SLOW_MS-1000)return;waitCheckLast=now;try{root.CareerModeFirestoreBudget?.readServerNext?.(path);}catch(_error){}void pssrTick(true);}
+  function pssrInstall(){if(installed)return true;installed=true;if(root.document){root.document.addEventListener("click",pssrCapture,true);root.document.addEventListener("input",pssrDraftChange,true);root.document.addEventListener("change",pssrDraftChange,true);}root.addEventListener?.("career-mode-shared-season-cursor-change",()=>void pssrTick());if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())void pssrTick();else pssrWaitCheck();},POLL_MS);root.setInterval(pssrFastTick,FAST_POLL_MS);}return true;}
 
   // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
-  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["season-results"]=()=>{view=null;draft=null;contextKey="";renderedContextKey="";formContextKey="";errorMessage="";fastWaitKey="";fastWaitSince=0;};}catch(_error){}
+  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["season-results"]=()=>{view=null;draft=null;contextKey="";renderedContextKey="";formContextKey="";errorMessage="";fastWaitKey="";fastWaitSince=0;waitCheckKey="";waitCheckSince=0;waitCheckLast=0;};}catch(_error){}
   return Object.freeze({contractVersion:1,feature:"ssjr-production-shared-season-results",productionEnabled:true,requiresCompletedSharedTransfer:true,privateUntilBothPublished:true,reusesSeasonEntry:true,interceptsLocalSeasonPersistence:true,authoritativeScoring:false,canonicalStorageMutation:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,fastPollIntervalMs:FAST_POLL_MS,fastPollWindowMs:FAST_POLL_WINDOW_MS,isWaitingForRival:()=>Boolean(pssrWaitingKey()),install:pssrInstall,open:pssrOpen,refresh:pssrRefresh,getState:()=>view,isActive:pssrSharedMarker,canRoute:pssrCanRoute});
 });
```

## PR #1693 FILE AT HEAD 6d889362: js/productionSharedSeasonResults.js (359 lines in total), the functions around each change and their callers
### lines 325-325
```javascript
325:   function pssrWaitingKey(){const active=["seasonEntry","mainMenu","standings"].some(id=>{const node=pssrField(id);return node&&!node.classList.contains("hidden");});if(!view||contextKey!==pssrRequestContext()?.key||!view.ownResult||view.state?.phase==="RESULTS_READY"||!active)return "";return `${contextKey}|publish`;}
```
### lines 330-359
```javascript
330:   function pssrWaitWake(){if(!busy){void pssrTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void pssrTick(true);},400);}
331:   function pssrWaitHealthy(){const request=pssrRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(request&&live?.watchHealthy&&live.watching===`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`);}
332:   // Phoenix W8 (r100): the wait line names the rival. (Nik 2026-11-24 15:35 UTC: the W8 "· LIVE" / "· CHECKED h:mm PM" words
333:   // are dropped; Phoenix stays in the background. The W8 listener rebuild is unchanged.)
334:   function pssrWaitLine(role){const rival=String(pssrManagerName(role==="playerOne"?"playerTwo":"playerOne")).toUpperCase();return `CONFIRMED · WAITING FOR ${rival}`;}
335:   function pssrFastTick(){pssrWatchWait();if(pssrWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!pssrFastPollDue())return;void pssrTick(true);}
336:   // r75: the 15 s check of the visible Season Results screen reads the shared results from the server (see Transfer).
337:   // r84: the listener also watches while Season Results is open and not yet RESULTS_READY (not only after this manager publishes):
338:   // 15 s fresh reads here were ~32 billed reads/min for both phones over a 30-90 minute results wait.
339:   function pssrLiveScreen(){const active=pssrField("seasonEntry");return Boolean(view&&contextKey===pssrRequestContext()?.key&&view.state?.phase!=="RESULTS_READY"&&active&&!active.classList.contains("hidden"));}
340:   function pssrScreenFresh(request){if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)){const path=`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}
341:   async function pssrTick(light=false){if(!pssrSharedMarker()||root.document?.visibilityState==="hidden"||busy)return;const request=pssrRequestContext();if(!request)return;if(contextKey&&contextKey!==request.key){view=null;draft=null;contextKey="";renderedContextKey="";}if(view?.state?.phase==="RESULTS_READY"&&view.allResults?.playerOne&&view.allResults?.playerTwo)return;const active=pssrField("seasonEntry");if(view||active&&!active.classList.contains("hidden")){if(light!==true&&active&&!active.classList.contains("hidden"))pssrScreenFresh(request);try{await pssrRefresh(light===true);}catch(_error){}}}
342:   // r101 (hunt H1 lead; Nik's card 2026-12-01 19:21 UTC "Add the backup check"): the #1596 wait check, for the results wait.
343:   // While this phone has confirmed its result and waits on the rival's, both timed checks stop as long as the wait listener
344:   // looks healthy (Season Commit's waitingListenerHealthy counts the seasonResults watch, and pssrWaitHealthy holds the 3 s
345:   // check), and "healthy" has no confirm window of its own (a cached copy ends it at once, silence never does). So one late or
346:   // lost delivery of the rival's confirm held "CONFIRMED · WAITING FOR ..." until the screen was touched. During that wait the
347:   // 15 s check keeps running and reads the season's shared results from the server (readServerNext, so no copy the listener
348:   // left behind is reused); the 3 s check stays held back. One light check per 15 s on the waiting phone for the first 3
349:   // minutes of the wait (FAST_POLL_WINDOW_MS), then one per 60 s; a delivery still wakes the screen at once. A failed light
350:   // read keeps the view, so the next wait check reads again. Nothing extra while this phone has not confirmed yet.
351:   function pssrWaitCheckPath(){try{if(!pssrWaitingKey())return "";const request=pssrRequestContext();return request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`:"";}catch(_error){return "";}}
352:   const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;
353:   function pssrWaitCheck(){const path=pssrWaitCheckPath();if(!path){waitCheckKey="";return;}if(busy||root.document?.visibilityState==="hidden"||root.navigator?.onLine===false)return;const key=pssrWaitingKey(),now=Date.now();if(key!==waitCheckKey){waitCheckKey=key;waitCheckSince=now;waitCheckLast=0;}if(now-waitCheckSince>=FAST_POLL_WINDOW_MS&&now-waitCheckLast<WAIT_CHECK_SLOW_MS-1000)return;waitCheckLast=now;try{root.CareerModeFirestoreBudget?.readServerNext?.(path);}catch(_error){}void pssrTick(true);}
354:   function pssrInstall(){if(installed)return true;installed=true;if(root.document){root.document.addEventListener("click",pssrCapture,true);root.document.addEventListener("input",pssrDraftChange,true);root.document.addEventListener("change",pssrDraftChange,true);}root.addEventListener?.("career-mode-shared-season-cursor-change",()=>void pssrTick());if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())void pssrTick();else pssrWaitCheck();},POLL_MS);root.setInterval(pssrFastTick,FAST_POLL_MS);}return true;}
355: 
356:   // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
357:   try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["season-results"]=()=>{view=null;draft=null;contextKey="";renderedContextKey="";formContextKey="";errorMessage="";fastWaitKey="";fastWaitSince=0;waitCheckKey="";waitCheckSince=0;waitCheckLast=0;};}catch(_error){}
358:   return Object.freeze({contractVersion:1,feature:"ssjr-production-shared-season-results",productionEnabled:true,requiresCompletedSharedTransfer:true,privateUntilBothPublished:true,reusesSeasonEntry:true,interceptsLocalSeasonPersistence:true,authoritativeScoring:false,canonicalStorageMutation:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,fastPollIntervalMs:FAST_POLL_MS,fastPollWindowMs:FAST_POLL_WINDOW_MS,isWaitingForRival:()=>Boolean(pssrWaitingKey()),install:pssrInstall,open:pssrOpen,refresh:pssrRefresh,getState:()=>view,isActive:pssrSharedMarker,canRoute:pssrCanRoute});
359: });
```

(End of packet FC3. Answer with the report only.)

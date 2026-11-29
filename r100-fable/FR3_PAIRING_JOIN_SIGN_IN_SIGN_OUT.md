# Fable 5.2 red-team job FR3: Pairing, JOIN, remembered sign-in and SIGN OUT: one join, never stuck, never the wrong manager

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit c62b429fe966f92d8e4d0b8b0964f84508b255c1 (gameplay/r100, the 3.0.0 release candidate; live is still 2.12.0 on main).
- Later commits on gameplay/r100 before release change tests and CI only.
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
3.0 changed how the two phones find each other and how a phone stays signed in:
- **JOIN with the network cut (#1591):** when Nik taps JOIN on Home and the network drops during the tap, Home stays (no empty paste-a-code panel) and the same START tap is resent ONCE by itself when the network is back, only for the Showdown the tap named, through `joinPairing`'s own guards.
- **Daniel's wait gets one last look (#1598):** a code whose end the page knows (expired, or seen closed) gets one last read of the pair link and rivalry before Daniel's waiting poll stops, so a reload as Nik joins still continues Daniel.
- **JOIN waits wake from the wait listener (#1620):** Daniel's code wait (`rivalries/{r}`), Nik's offer wait (`sessionOffers/current`) and Daniel's session wait (`sessions/{s}`) wake from the budget layer's one wait listener; the 3-4 s timed checks stand down only while that exact listener is healthy and the last settled check is under 30 s old. Nik's Home JOIN note is bridged by a 30 s memoised read while its listener serves only cached copies (#1588).
- **W4 remembered sign-in (#1599):** the Firebase SDK's own remembered persistence (`indexedDBLocalPersistence`, or `browserLocalPersistence` without IndexedDB), set before any popup, failing closed (no popup, local mode) if it cannot be set. New SIGN OUT in Settings > ACCOUNT: Firebase `signOut`, drop the live-game resume marker, restart signed out on Home. Firestore stays memory-only, the 4-hour play session is unchanged.
- **Stale LIVE tile (#1614)** never opens a new Showdown's setup; **CONTINUE CAREER answers with CHECKING...** while its entry runs (#1662); the sign-in card stays up while a fresh browser's Champion run decides (#1657).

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (c62b429f).
- Then one block per finding: ID (FR3-01, FR3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **One join, the right pair.** Can a JOIN land twice, never land, or leave the two phones disagreeing (one paired and one not, paired to different Showdowns, Nik joined but Daniel still WAITING) after: a double tap, the #1591 resend racing Nik's own tap or the 20 s Home auto-JOIN poll, Daniel's reload as Nik joins (#1598), the code expiring at the same instant, or one phone offline? Can Nik's phone ever start a Showdown, or both phones start two?
2. **Waits that end too early or never.** Can Daniel's code wait, Nik's offer wait or Daniel's session wait stop for good while the other side's move has landed (the #1598 last look, `pairWaitStopAt`, `pairSyncWaitingPoll`, the #1620 stand-down while the listener looks healthy, the 30 s backstop, a hidden page, a refused listener)? Can any of them read without end (give reads per minute)?
3. **Remembered sign-in.** With the SDK's remembered persistence: can a phone open signed in as the wrong manager, or keep the previous manager after SIGN OUT then sign-in as the other manager on the same device? Does SIGN OUT always clear the remembered user AND the live-game resume marker, even if `signOut` fails or the page is offline? Can `setPersistence` failing leave a half-signed-in state? Can an expired 4-hour play session with a remembered Auth user loop or stall on Home?
4. **UNPAIR and END.** Can UNPAIR on one phone leave the other stuck (tile, JOIN note, waits, resume marker), or let a stale LIVE tile / CONTINUE CAREER open a new Showdown's setup or an ended Showdown (#1614, #1662)? Can a pairing left over from an ended Showdown block the next START?
5. **Rules.** Does the persistent-pair Rules fragment refuse any normal step here (JOIN, the join note, the partner record, UNPAIR, a resent JOIN) with permission-denied, or accept a write that pairs the wrong accounts? Does any write come near the 1,000-expression limit?

## Known (do not report)
- Home auto-JOIN polls every 20 s for at most 10 minutes, by design.
- Only Daniel starts a Showdown and picks the season count; Nik joins.
- A phone on 2.12.0 signs in once more after 3.0 (no migration, pre-launch).
- Anyone holding an unlocked, signed-in device plays as that manager, by design (Nik's choice for this private game); SIGN OUT ends it.
- iPhone Safari may clear the remembered sign-in after about a week unless the game is on the Home Screen (release note).
- Old saves, older builds and mixed versions are out of scope (pre-launch).

## Files

## FILE: js/onlinePlayerIdentity.js (199 lines in total)
### lines 53-62
```javascript
53: function liveHomeTile(){watchHomeTilePair();const pair=root.CareerModePersistentNikDanielPair;const p=pair?.getState?.();if(!p||!p.rivalryId)return null;/* r80 resume (item 3): while a continue runs (status "continuing") the live Showdown keeps the tile it had (never START or JOIN for a moment) */if(p.connectionState==="active"&&p.status==="continuing"&&lastLiveTile&&lastLiveTile.rivalryId===p.rivalryId&&lastLiveTile.status==="recovery-required")return["LIVE","LOAD SHOWDOWN","It could not be loaded here. Tap to try again."];/* r83 Job 7: a failed continue keeps the acknowledged live rivalry and its retry reason on Home; the next tap still reauthorizes. */if(p.connectionState==="active"&&p.status==="error")return["LIVE","CONTINUE SHOWDOWN",p.message||"It could not be loaded here. Tap to try again."];if(p.connectionState==="active"&&(p.status==="paired"||p.status==="continuing")){lastLiveTile={rivalryId:p.rivalryId,status:"paired"};return["LIVE","CONTINUE SHOWDOWN","Your Showdown is live. Tap to continue."];}/* r80 gallery: a live Showdown this page could not rebuild is still this page's Showdown (never JOIN or START); the tap re-reads the pair, which rebuilds it again, and opens the recovery choices only if that fails too. */if(p.connectionState==="active"&&p.status==="recovery-required"){lastLiveTile={rivalryId:p.rivalryId,status:"recovery-required"};return["LIVE","LOAD SHOWDOWN","It could not be loaded here. Tap to try again."];}/* Waiting is reopened only once the historic career boundary is known. */if(state.managerId==="daniel"&&p.connectionState==="pending-pair"&&p.managerRole==="playerOne"&&homeModeLoading())return["NEW","CHECKING…","Checking…"];if(state.managerId==="daniel"&&p.connectionState==="pending-pair"&&p.managerRole==="playerOne"&&root.CareerModeShowdownModes?.getView?.()?.careerStarted!==false){/* r87 Fable F4-04: an expired code is not "waiting" */if(pair.getCodeExpiry?.()?.expired===true)return["WAIT","CODE EXPIRED","Your code expired. Tap to make a new one."];return["WAIT","WAITING FOR NIK","Tap to see your code"];}return null;}
54: /* The mode question (js/showdownModes.js resolve: the same memoised partner record / marker read as after the pair read) is
55:    asked once per account here when the tile needs it; answered or not, the tile is then drawn from it (an unknown mode keeps
56:    WAITING, as the tap reopens the code then). A mode learnt later redraws Home (smRefresh -> refreshHome). */
57: let homeModeAsk=null;
58: function homeModeLoading(){const mode=root.CareerModeShowdownModes?.getView?.()?.mode;if(mode==="real"||homeModeAskedFor===state.accountId)return false;const accountId=state.accountId;if(!homeModeAsk||homeModeAsk.accountId!==accountId){const promise=(async()=>{try{await (await loadShowdownModes())?.resolve?.();}catch(_){}})().finally(()=>{if(homeModeAsk&&homeModeAsk.promise===promise)homeModeAsk=null;homeModeAskedFor=accountId;configureOnlineProductSurface();});homeModeAsk={accountId,promise};}return true;}
59: /* r80 resume (Home item 6): Home's season chip describes a current Showdown only: a live one, or Daniel's open real code (css/homeV10.css hides it otherwise, also before the pair is read). */
60: function homeShowdownCurrent(){if(state.status!=="ready")return false;const p=root.CareerModePersistentNikDanielPair?.getState?.();if(!p||!p.rivalryId)return false;if(p.connectionState==="active")return true;return state.managerId==="daniel"&&p.connectionState==="pending-pair"&&p.managerRole==="playerOne"&&root.CareerModeShowdownModes?.getView?.()?.careerStarted===true;}
61: let nikNothingYet=false;
62: function nikHomeTile(){const liveTile=liveHomeTile();if(liveTile)return liveTile;const again=pairAgainTile();if(again)return again;const pair=root.CareerModePersistentNikDanielPair,p=pair?.getState?.(),live=Boolean(p&&p.rivalryId&&(p.connectionState==="active"||p.connectionState==="pending-pair")),view=!live&&typeof pair?.getJoinNoteState==="function"?pair.getJoinNoteState():null;if(view&&view.note){const n=view.note.totalSeasons;return["JOIN","JOIN DANIEL'S SHOWDOWN",noteJoinBusy?"Joining Daniel's Showdown…":`Daniel started ${n} season${n===1?"":"s"}. Tap to join.`];}if(view&&view.checked&&view.partnerActive)return view.watchPaused?["WAIT","CHECK STATUS","Tap to try again."]:nikNothingYet?["WAIT","WAITING FOR DANIEL","Nothing to join yet. Checking again."]:["WAIT","WAITING FOR DANIEL","PASTE A CODE"];return["JOIN","JOIN DANIEL'S SHOWDOWN","Paste Daniel's code"];}
```
### lines 91-92
```javascript
91: function championCardHeld(){let pending=false;try{pending=root.CareerModeProductionSharedJourneyEntry?.championFreshPending?.()===true;}catch(_){pending=false;}if(!pending||!root.document?.getElementById(OVERLAY))return false;if(!championCardSince)championCardSince=Date.now();return Date.now()-championCardSince<CHAMPION_CARD_HOLD_MS;}
92: function holdChampionCard(){const el=root.document.getElementById(OVERLAY);for(const b of el?.querySelectorAll?.("button")||[])b.disabled=true;if(!championCardTimer)championCardTimer=root.setTimeout(()=>{championCardTimer=null;if(state.status==="ready")renderOnlineIdentityOverlay();},50);return el;}
```
### lines 104-116
```javascript
104: function watchAccountSignOut(account){if(accountSignOutWatched||typeof account?.subscribe!=='function')return;accountSignOutWatched=true;const seen=a=>a&&a.initialized===true&&a.signedIn===true&&a.accountId?a.accountId:null;accountSeenId=seen(account.getState?.());account.subscribe(next=>{if(!next||next.initialized!==true)return;const before=accountSeenId;accountSeenId=seen(next);/* only a change of the account this tab was playing as: it signed out, or another one signed in */if(accountSignOutReloading||!state.accountId||!before||before!==state.accountId||accountSeenId===before)return;accountSignOutReloading=true;try{root.sessionStorage?.removeItem("careerModeShowdown.liveGame.v1");}catch(_){}root.location?.reload?.();});}
105: async function resolveSignedInOnlineIdentity(){const deps=await resolveOnlineDependencies();await deps.account.initialize();watchAccountSignOut(deps.account);const accountState=deps.account.getState();if(!accountState?.connected||!accountState.accountId)return{deps,accountState:null};await deps.pairing.initialize();return{deps,accountState,pairingState:deps.pairing.getState()};}
106: async function initializeOnlineIdentity(force=false){if(initPromise&&!force)return initPromise;configureOnlineProductSurface();prepareOnlineSettingsSurface();initPromise=(async()=>{if(!onlineConnectivityAvailable())return setOnlineIdentityState({status:"offline",initialized:true,busy:false,online:false,accountId:null,managerId:null,managerLabel:null,registered:false,message:"You are offline. Turn on Wi-Fi or mobile data, then tap TRY AGAIN. Your career is safe."});setOnlineIdentityState({status:"connecting",busy:true,online:true,message:"Connecting…"});try{const {accountState,pairingState}=await resolveSignedInOnlineIdentity();if(!accountState)return setOnlineIdentityState({status:"signed-out",initialized:true,busy:false,online:true,accountId:null,managerId:null,managerLabel:null,deviceId:null,registered:false,message:"Your Showdowns and History are kept with your Google account."});if(!pairingState?.registered)return setOnlineIdentityState({status:"device-error",initialized:true,busy:false,accountId:accountState.accountId,registered:false,message:pairingState?.message||"This browser could not be prepared."});const stored=await readRole(),selected=stored?.accountId===accountState.accountId?resolveOnlineManager(stored.managerId):null;if(!selected){gateOpen=true;return setOnlineIdentityState({status:"choose-manager",initialized:true,busy:false,accountId:accountState.accountId,deviceId:pairingState.deviceId,registered:true,message:"Choose your player."});}return setOnlineIdentityState({status:"ready",initialized:true,busy:false,accountId:accountState.accountId,managerId:selected.id,managerLabel:selected.label,deviceId:pairingState.deviceId,registered:true,message:`Welcome ${selected.label}.`});}catch(error){return setOnlineIdentityState({status:"error",initialized:true,busy:false,message:error?.message||"Your player could not be prepared."});}})().finally(()=>{initPromise=null;});return initPromise;}
107: // Studio Z6: a sign-in that never settles (popup closed elsewhere, blocked, or a slow start) left the gate on "Opening Google
108: // sign-in…" with no button. After SIGN_IN_WAIT_MS the gate offers SIGN IN again; a late result still lands. A failed or
109: // cancelled popup now shows its own reason instead of being dropped.
110: const SIGN_IN_WAIT_MS=20000;let signInAttempt=0;
111: // r100 W4 (Nik 2026-11-24: "The phone remembers sign in", SIGN OUT must still end it): Firebase's own signOut clears the remembered
112: // sign-in on this device; then the page starts again signed out, so no listener, cache or Showdown memory of the account is left
113: // (the live-game resume marker is dropped first, so the fresh start lands on Home). Pairing, History and Showdowns stay with the
114: // Google account; signing in again is one tap. A sign-out that fails keeps the page as it is, with the account's own message.
115: async function signOutOnlineIdentity(){if(state.busy||!state.accountId)return state;setOnlineIdentityState({busy:true,message:"Signing out…"});let out=null;accountSignOutReloading=true;try{const d=await resolveOnlineDependencies();out=await d.account.signOut();}catch(_error){out=null;}if(out&&out.signedIn===false&&out.status==="signed-out"){try{root.sessionStorage?.removeItem("careerModeShowdown.liveGame.v1");}catch(_){}root.location?.reload?.();return setOnlineIdentityState({status:"signed-out",busy:true,accountId:null,managerId:null,managerLabel:null,registered:false,message:out.message});}accountSignOutReloading=false;return setOnlineIdentityState({busy:false,message:out?.message||"Sign-out could not be completed."});}
116: async function signInOnlineIdentity(){gateOpen=true;const attempt=++signInAttempt;setOnlineIdentityState({status:"signing-in",busy:true,message:"Opening Google sign-in…"});const watchdog=root.setTimeout?.(()=>{if(attempt===signInAttempt&&state.status==="signing-in")setOnlineIdentityState({status:"signed-out",busy:false,message:"Google sign-in did not finish. Tap SIGN IN WITH GOOGLE to try again."});},SIGN_IN_WAIT_MS);try{const d=await resolveOnlineDependencies();const result=await d.account.signIn();if(result&&(result.status==="sign-in-cancelled"||result.status==="sign-in-failed")&&!result.connected){if(attempt!==signInAttempt)return state;return setOnlineIdentityState({status:"signed-out",busy:false,message:result.status==="sign-in-cancelled"?"Google sign-in was cancelled. Tap SIGN IN WITH GOOGLE to try again.":"Google sign-in could not be completed. Tap SIGN IN WITH GOOGLE to try again."});}return initializeOnlineIdentity(true);}catch(error){return setOnlineIdentityState({status:"signed-out",busy:false,message:error?.message||"Google sign-in could not be completed."});}finally{root.clearTimeout?.(watchdog);}}
```
### lines 127-162
```javascript
127: async function openCanonicalShowdownStart(){if(canonicalStartPromise)return canonicalStartPromise;canonicalStartPromise=(async()=>{await loadOnlineDependency("showdown-entry","js/productionSharedJourneyEntry.js",()=>root.CareerModeProductionSharedJourneyEntry);const entry=root.CareerModeProductionSharedJourneyEntry;if(!entry||typeof entry.preparePairingShell!=="function")throw new Error("Showdown start is unavailable.");entry.install?.();/* New starts persist the career boundary first. */const modes=await loadShowdownModes();/* Codex #908: a mode gate that could not load refuses to create (never a Showdown that skipped it); continuing a live one still works. */const prepared=await entry.preparePairingShell({beforeCreate:modes&&typeof modes.beforeSeasonsStart==="function"?()=>modes.beforeSeasonsStart():()=>{root.reportApplicationError?.("Could not start the Showdown",new Error("Your career could not be checked, so nothing was started. Check your internet, then press START again."));return false;}});configureOnlineProductSurface();return prepared;})().catch(error=>{root.reportApplicationError?.("Could not start the Showdown",error);return false;}).finally(()=>{canonicalStartPromise=null;});return canonicalStartPromise;}
128: // r79: the one START. whichShowdownIsLive reads the pair once (the sidecar's own read) and START follows it: a live game
129: // continues, Daniel's code already out reopens WAITING, Daniel with nothing live chooses seasons, Nik JOINs (never seasons),
130: // and a connection needing attention opens Connect Players. Home tile, completed hub NEW SHOWDOWN and START OVER all come here.
131: let canonicalStartFlowPromise=null;
132: // r100 B6 (Phoenix Ironman, network fault at home-join): Nik taps JOIN and the network drops at once. The tap's pair check (or
133: // the join itself) goes unanswered, and that opened Connect Players' paste-a-code box over Home: its code field is empty, so it
134: // can never finish a JOIN from Daniel's note, and it covers the Home tile that can. The tap never landed. Now a JOIN tap that the
135: // network cut keeps Home (the tile still offers JOIN, tap again works) and is made once more by itself when the network is back,
136: // for the same Showdown only: the same START flow, its fresh reads and the join's own guards (single flight, busy, already
137: // active, the provider's transaction). Page memory only; at most one resend per tap. It is forgotten as soon as another screen
138: // than Home is shown, and it expires with Daniel's note or 10 minutes after the tap, whichever is first. It is not made when
139: // another START is running or the fresh answer names another Showdown. A join the provider refused (dead code, Rules refusal)
140: // is never treated as cut, even if the network blinked meanwhile: Connect Players shows why, as before.
141: let joinTapOfflineSeq=0,joinTapLeftHomeSeq=0,joinTapResend=null,joinTapResendTimer=null,startResendFor=null;
142: const JOIN_TAP_RESEND_DELAY_MS=1500,JOIN_TAP_RESEND_WAITS=20,JOIN_TAP_RESEND_MAX_MS=10*60*1000;
143: function joinTapOffline(sinceSeq){return root.navigator?.onLine===false||joinTapOfflineSeq>sinceSeq;}
144: function armJoinTapResend(rivalryId){const note=root.CareerModePersistentNikDanielPair?.getJoinNoteState?.()?.note,noteEnds=note&&note.rivalryId===rivalryId&&Number.isFinite(note.expiresAtEpochMs)?note.expiresAtEpochMs:Infinity;joinTapResend={rivalryId,waits:0,until:Math.min(Date.now()+JOIN_TAP_RESEND_MAX_MS,noteEnds)};if(root.navigator?.onLine!==false)scheduleJoinTapResend();}
145: function scheduleJoinTapResend(){if(!joinTapResend||joinTapResendTimer!==null||typeof root.setTimeout!=="function")return;joinTapResendTimer=root.setTimeout(()=>{joinTapResendTimer=null;void fireJoinTapResend();},JOIN_TAP_RESEND_DELAY_MS);}
146: async function fireJoinTapResend(){const r=joinTapResend;if(!r)return;if(!(Date.now()<r.until)){joinTapResend=null;return;}if(root.navigator?.onLine===false)return;const pair=root.CareerModePersistentNikDanielPair,p=pair?.getState?.();/* the sign-in check and the pair's own reconnect check (their "online" listeners) settle first */if(p?.busy===true||state.busy===true||state.status!=="ready"&&state.managerId==="nik"&&["idle","offline","connecting","signing-in"].includes(state.status)){r.waits+=1;if(r.waits<=JOIN_TAP_RESEND_WAITS)scheduleJoinTapResend();else joinTapResend=null;return;}/* Codex #1591: a hidden tab keeps the resend; it is scheduled again when the page is shown */if(root.document?.visibilityState==="hidden")return;joinTapResend=null;if(canonicalStartFlowPromise||state.status!=="ready"||state.managerId!=="nik"||!onlineHomeShown())return;/* Codex #1598: the tapped Showdown already active (the cut join landed, only its answer was lost) still goes through START, which CONTINUEs it; another Showdown never */if(p&&p.rivalryId&&p.rivalryId!==r.rivalryId&&(p.connectionState==="active"||p.connectionState==="pending-pair"))return;startResendFor=r.rivalryId;await openHomeStart();}
147: // r87 one-tap Rematch (Final Winner, Daniel only): this same START, told the closed Showdown's length. Where START would open
148: // the seasons screen (a new Showdown, or right after the ended one is closed), that screen opens with the length already picked
149: // on #roundAmount (Nik 2026-10-29: "Show it, preset"); Daniel can change it and taps the screen's own START as usual. Every
150: // other START answer (continue, a waiting code, Connect Players) is followed exactly as from Home. The length is handed over
151: // once, only to the flow this tap starts. Nik never starts one.
152: const REMATCH_LENGTHS=Object.freeze([1,3,5,10]);let rematchSeasonsNext=null;
153: async function showSeasonsPreset(seasons){const opened=typeof root.navigateTo==="function"?await root.navigateTo("createShowdown"):root.showScreen?.("createShowdown");configureOnlineProductSurface();if(opened===false)return false;const round=root.document?.getElementById("roundAmount");if(!round)throw new Error("Season setup is unavailable.");round.value=String(seasons);if(round.value!==String(seasons))throw new Error("Season setup is unavailable.");return true;}
154: function openRematch(totalSeasons){const seasons=Number(totalSeasons);if(!REMATCH_LENGTHS.includes(seasons)||!onlineIdentityReady()||state.managerId!=="daniel")return Promise.resolve(null);if(canonicalStartFlowPromise)return canonicalStartFlowPromise;rematchSeasonsNext=seasons;return openCanonicalStart();}
155: async function openCanonicalStart(options={}){if(canonicalStartFlowPromise)return canonicalStartFlowPromise;const rematch=rematchSeasonsNext;rematchSeasonsNext=null;const resendFor=startResendFor;startResendFor=null;/* Phoenix B2: only a person's own tap on a LIVE tile counts as a CONTINUE (never a Rematch or a B6 resend) */const liveTap=options&&options.liveTap===true&&!rematch&&!resendFor;/* r100 B6: a tap of his own replaces a pending resend (if it is cut too, it is armed again) */if(!resendFor)joinTapResend=null;const tapSeq=joinTapOfflineSeq,leftHomeSeq=joinTapLeftHomeSeq,tappedNote=state.managerId==="nik"?root.CareerModePersistentNikDanielPair?.getJoinNoteState?.()?.note?.rivalryId||null:null;canonicalStartFlowPromise=(async()=>{const which=await loadOnlineDependency("which-showdown","js/whichShowdownIsLive.js",()=>root.CareerModeWhichShowdownIsLive);/* r79 PR3: Nik's tap on Home is a Home-shown moment: the memoised partner record and note (no read when fresh). */nikNothingYet=false;const nikCheckTap=state.managerId==="nik"&&root.CareerModePersistentNikDanielPair?.getJoinNoteState?.()?.watchPaused===true;if(state.managerId==="nik"&&root.CareerModePersistentNikDanielPair?.readPartnerRecord){await root.CareerModePersistentNikDanielPair.readPartnerRecord();/* Codex #903: an explicit tap reads the note fresh unless the live listener holds it */await refreshJoinNoteOnHome({fresh:true});/* r87: with no JOIN note to follow, the tap also asks once whether Daniel still names Nik (as Daniel's START does, Codex #904), so an UNPAIR Daniel made after this page loaded leads to PAIR AGAIN instead of a wait that can never end. One read, only on this tap and only while Nik's own record is active. */const pair=root.CareerModePersistentNikDanielPair;if(!pair.getJoinNoteState?.()?.note&&typeof pair.readPartnerSide==="function")await pair.readPartnerSide({fresh:true});}/* Codex #904: Daniel's START tap re-reads whether Nik's record still names him (one read, only while his own record is active), so an UNPAIR Nik made after this page loaded leads to PAIR AGAIN instead of a plain code Nik can no longer join. */if(state.managerId==="daniel"&&typeof root.CareerModePersistentNikDanielPair?.readPartnerSide==="function"){const pair=root.CareerModePersistentNikDanielPair;await pair.readPartnerRecord?.();await pair.readPartnerSide({fresh:true});}let decision=await which.read(root);/* r79 PR4 one-sided UNPAIR: this account's stale record goes inactive (fail-closed unpair), then START asks again and leads into the first real pairing. */if(decision.action==="pair-again"){await pairAgainFirst();decision=await which.read(root);}/* r100 B6: the resend follows only a fresh answer for the Showdown Nik tapped (JOIN it, or CONTINUE it if the cut join landed); anything else leaves Home as it is *//* Codex #1598: a resend whose Home was left while its checks ran does nothing */if(resendFor&&(leftHomeSeq!==joinTapLeftHomeSeq||!(decision.rivalryId===resendFor&&(decision.action==="join"||decision.action==="continue")))){configureOnlineProductSurface();return decision;}if(decision.action==="join"&&decision.rivalryId){await openCanonicalNoteJoin(decision,{tapSeq,leftHomeSeq,resend:Boolean(resendFor)});return decision;}/* Phoenix B2 (r100, B1 twotabs finding): a tap on Home's LIVE tile means CONTINUE. If the fresh read finds nothing live any more (the Showdown was ended or closed in another tab or on the other phone), it stays on Home, which now reads as having no live Showdown, instead of opening the seasons screen or Connect Players as a fresh START would. The next tap is a normal START. */if(liveTap&&(decision.action==="new"||decision.action==="wait-for-daniel"||decision.action==="join"&&!decision.rivalryId)){configureOnlineProductSurface();return decision;}/* r87 Fable F4-10: Nik's CHECK STATUS with still no note stays on Home (the tap already restarted the 10-minute check) and says so; the paste box stays one tap away on WAITING FOR DANIEL. */if(decision.action==="wait-for-daniel"&&nikCheckTap){nikNothingYet=true;configureOnlineProductSurface();return decision;}/* Codex #915: Daniel never starts a code (new Showdown, or a code-less shell resumed) on an unanswered pairing check (offline or quota); he taps START again once it can be read. */if((decision.action==="new"||decision.action==="resume-waiting"&&!decision.rivalryId)&&state.managerId==="daniel"&&typeof root.CareerModePersistentNikDanielPair?.getPartnerSideState==="function"&&!["mutual","not-paired"].includes(root.CareerModePersistentNikDanielPair.getPartnerSideState()?.status))throw new Error("Could not check the pairing with Nik. Check the connection and tap START again.");if(decision.action==="new"&&rematch){const shown=await showSeasonsPreset(rematch);return shown?decision:null;}if(decision.action==="new"){const opened=typeof root.navigateTo==="function"?await root.navigateTo("createShowdown"):root.showScreen?.("createShowdown");configureOnlineProductSurface();return opened===false?null:decision;}/* r100 B6: Nik's JOIN tap whose sign-in or pair check the network cut (the offline event turns the sign-in to "offline", so the answer is no-player or pair-unknown) stays on Home (no paste box) and is made again once the network is back */if(state.managerId==="nik"&&tappedNote&&decision.action==="pair-first"&&(decision.reason==="no-player"||decision.reason==="pair-unknown")&&joinTapOffline(tapSeq)){if(leftHomeSeq===joinTapLeftHomeSeq)armJoinTapResend(tappedNote);configureOnlineProductSurface();return decision;}if(decision.action!=="continue"&&decision.action!=="resume-waiting"&&decision.action!=="close-then-new"){await openCanonicalShowdownJoin({pair:decision.reason==="pair-unknown"?null:decision.pair});return decision;}await loadOnlineDependency("showdown-entry","js/productionSharedJourneyEntry.js",()=>root.CareerModeProductionSharedJourneyEntry);const entry=root.CareerModeProductionSharedJourneyEntry;if(!entry||typeof entry.followStartDecision!=="function")throw new Error("Showdown start is unavailable.");entry.install?.();const followed=await entry.followStartDecision(decision,rematch?{openSeasons:false}:undefined);if(rematch&&followed==="seasons"){const shown=await showSeasonsPreset(rematch);return shown?decision:null;}return decision;})().catch(error=>{root.reportApplicationError?.("Could not start the Showdown",error);return null;}).finally(()=>{canonicalStartFlowPromise=null;});return canonicalStartFlowPromise;}
156: // r79 PR3: JOIN from Nik's Home with Daniel's note. The note carries the rivalry (the invite code itself); the redeem is the
157: // existing joinPairing, which continues into the Showdown by itself. A refused or failed join opens Connect Players, where
158: // the reason and the PASTE A CODE box are shown.
159: async function openCanonicalNoteJoin(decision,tap=null){await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair;if(tap&&tap.resend&&tap.leftHomeSeq!==joinTapLeftHomeSeq){configureOnlineProductSurface();return null;}noteJoinBusy=true;configureOnlineProductSurface();let joined=null;try{joined=await pair.joinPairing(pair.buildPlayerJoinCode(decision.rivalryId),{managerRole:"playerTwo"});}finally{noteJoinBusy=false;configureOnlineProductSurface();}if(!joined||joined.connectionState!=="active"){/* r100 B6: a JOIN tap the network cut (unanswered: never a refusal the provider answered, joinRefused) stays on Home and is made once more when the network is back */if(tap&&state.managerId==="nik"&&joinTapOffline(tap.tapSeq)&&(!joined||joined.status==="error"&&joined.joinRefused!==true||joined.status==="unavailable")){/* Codex #1598: a tap whose checks were still running when Nik left Home is forgotten too (never armed later) */if(!tap.resend&&tap.leftHomeSeq===joinTapLeftHomeSeq)armJoinTapResend(decision.rivalryId);configureOnlineProductSurface();return joined;}await openCanonicalShowdownJoin({pair:joined&&joined.status!=="unavailable"?joined:null});}return joined;}
160: async function pairAgainFirst(){const modes=await loadShowdownModes();const result=modes&&typeof modes.unpairForPairAgain==="function"?await modes.unpairForPairAgain():null;if(!result||result.ok!==true)throw new Error(result?.message||"The pairing could not be reset right now. Try again.");return result;}
161: async function openCanonicalShowdownJoin(options={}){/* r79 PR3: a JOIN decision that names Daniel's note (reload recovery, locked-wheel CONTINUE) joins it like the Home tile. */if(options&&options.decision&&options.decision.action==="join"&&options.decision.rivalryId)return openCanonicalNoteJoin(options.decision);/* r79 PR4: the partner unpaired; reset this side and pair again. */if(options&&options.decision&&options.decision.action==="pair-again"){await pairAgainFirst().catch(error=>root.reportApplicationError?.("Could not pair again",error));return openCanonicalStart();}if(canonicalJoinPromise)return canonicalJoinPromise;canonicalJoinPromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const layer=await loadOnlineDependency("connect-players-screen","js/connectPlayersScreenV10.js",()=>root.CareerModeConnectPlayersScreenV10);await layer.open({sync:false});/* r79: a pair state START has just read is reused, so opening JOIN costs no second read. */const known=options&&options.pair&&options.pair.status!=="unavailable"?options.pair:null;const pair=root.CareerModePersistentNikDanielPair,first=known||await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(!next||next.status==="unavailable")throw new Error("Player connection is temporarily unavailable.");pair.render?.();const panel=root.document?.getElementById("persistentNikDanielPairPanel");panel?.scrollIntoView?.({block:"center"});panel?.querySelector("#persistentNikDanielPairCode,button")?.focus?.();return next;})().catch(error=>{root.reportApplicationError?.("Could not join Daniel's Showdown",error);return null;}).finally(()=>{canonicalJoinPromise=null;});return canonicalJoinPromise;}
162: async function openCanonicalCareerContinue(){if(canonicalContinuePromise)return canonicalContinuePromise;canonicalContinuePromise=(async()=>{await loadOnlineDependency("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);const pair=root.CareerModePersistentNikDanielPair,first=await syncPersistentPairSidecar(),next=!first||first.status==="unavailable"?await syncPersistentPairSidecar():first;if(next?.connectionState==="active"&&next.rivalryId)return pair.continuePair();/* r96 F3b (Sol 6.2 SS-01): a refresh right after the final CONFIRM SEASON can find the Showdown closed by this read; the Showdown Champion this page was entering or is due to show takes over (js/productionSharedJourneyEntry.js, CLOSED with its witness only), never START's "Waiting for Daniel" */const champion=root.CareerModeProductionSharedJourneyEntry?.championTakingOver?.(next);if(champion)return Promise.resolve(champion).then(()=>next,()=>next);/* With nothing live, both managers follow the same START decision as Home (r87 Fable F4-07: Nik too, so his CONTINUE after the other phone ENDED joins Daniel's note or waits, never a bare paste box). */return openCanonicalStart();})().catch(error=>{root.reportApplicationError?.("Could not continue the career",error);return null;}).finally(()=>{canonicalContinuePromise=null;applyHomeContinueChecking();});applyHomeContinueChecking();return canonicalContinuePromise;}
```
### lines 169-183
```javascript
169: // r83 Job 8: the bounded startup cover can leave before a live tab has restored its authority.
170: // The local hint only holds Home's existing checking state; it never authorizes gameplay.
171: /* Only pair states still on their way somewhere hold it; a settled failure (offline, signed out, save needed) shows its own Home tile. */
172: function homeReloadPairSettling(status){return ["idle","loading","continuing","joining","starting","retrying-link","pair-link-retry","abandoning"].includes(status);}
173: function homeReloadChecking(){let held=false;try{held=root.sessionStorage?.getItem("careerModeShowdown.liveGame.v1")==="1";}catch(_){}if(!held)return false;const identity=currentPublishedState()?.status;if(identity!=="ready")return ["idle","connecting","signing-in","saving-manager"].includes(identity);const p=root.CareerModePersistentNikDanielPair?.getState?.();if(!p||p.initialized!==true)return true;if(p.rivalryId&&p.connectionState==="active"&&["paired","continuing","error","recovery-required"].includes(p.status))return false;return p.busy===true||homeReloadPairSettling(p.status);}
174: function applyHomeStartChecking(){const tile=root.document?.getElementById("newShowdown");if(!tile)return;if(homeStartChecking||homeReloadChecking()){tile.dataset.homeStartChecking="true";if(tile.getAttribute("aria-busy")!=="true")tile.setAttribute("aria-busy","true");onlineSurfaceText(tile.querySelector(".menuTileMeta"),noteJoinBusy?"Joining Daniel's Showdown…":"Checking…");/* r79 gallery: the r78 Home clips .menuTileMeta to 1 px (visual-assets/v10_1/home/home.css, css/homeV10.css), so the label, the one line shown on desktop and phone, says it too; configureOnlineProductSurface draws it back */onlineSurfaceText(tile.querySelector(".menuTileLabel"),noteJoinBusy?"JOINING…":"CHECKING…");}else if(tile.dataset.homeStartChecking==="true"){delete tile.dataset.homeStartChecking;tile.removeAttribute("aria-busy");}}
175: // H2 (F8 epilogue, 500 ms): CONTINUE CAREER answers the tap the same way. The whole entry runs inside one tap (the pair's
176: // continue, then the Showdown's own entry, up to ~16 s on a slow line) and a repeat tap was already ignored, but the tile showed
177: // nothing, so it looked dead. While this tap's continue runs, or the pair is continuing, the tile reads START's "Checking…" and
178: // is aria-busy (repeat taps ignored, here and in js/v10Screens.js). Only the words change: nothing moves or resizes, and the
179: // tile stays as bright as ever. The words it showed come back the moment the continue settles (landed, failed or thrown: the
180: // finally above), and on any redraw after that. Home's own redraws (Home shown, the pair sync) keep a busy tile busy.
181: function homeContinueBusy(){if(canonicalContinuePromise)return true;try{const p=root.CareerModePersistentNikDanielPair?.getState?.();return Boolean(p&&p.status==="continuing"&&p.busy===true);}catch(_){return false;}}
182: function applyHomeContinueChecking(){try{const tile=root.document?.getElementById("continueCareer");if(!tile)return;const label=tile.querySelector(".menuTileLabel"),meta=tile.querySelector(".menuTileMeta");if(homeContinueBusy()){if(tile.dataset.homeContinueChecking!=="true"){tile.dataset.homeContinueChecking="true";tile.dataset.homeContinueLabel=label?.textContent||"";tile.dataset.homeContinueMeta=meta?.textContent||"";}if(tile.getAttribute("aria-busy")!=="true")tile.setAttribute("aria-busy","true");onlineSurfaceText(meta,"Checking…");onlineSurfaceText(label,"CHECKING…");}else if(tile.dataset.homeContinueChecking==="true"){onlineSurfaceText(label,tile.dataset.homeContinueLabel||"CONTINUE CAREER");onlineSurfaceText(meta,tile.dataset.homeContinueMeta||"");delete tile.dataset.homeContinueChecking;delete tile.dataset.homeContinueLabel;delete tile.dataset.homeContinueMeta;tile.removeAttribute("aria-busy");/* then Home's own words for it now */root.refreshMainMenuExperience?.();}}catch(_){}}
183: function openHomeStart(){if(canonicalStartFlowPromise)return canonicalStartFlowPromise;/* the tile as Home showed it at the tap (Phoenix B2: a LIVE tile is a CONTINUE) */let liveTap=false;try{liveTap=root.document?.getElementById("newShowdown")?.querySelector(".menuTileCode")?.textContent==="LIVE";}catch(_){}homeStartChecking=true;applyHomeStartChecking();const flow=openCanonicalStart({liveTap});Promise.resolve(flow).catch(()=>null).then(()=>{homeStartChecking=false;configureOnlineProductSurface();});return flow;}
```

## FILE: js/persistentNikDanielPair.js (742 lines in total)
### lines 92-108
```javascript
92:   function pairWaitWatch(){const budget=root.CareerModeFirestoreBudget;if(typeof budget?.watchWaitPoint!=="function")return;let path=null;try{path=pairWaitPath();}catch(_error){path=null;}try{budget.watchWaitPoint("pair-wait",path,pairWaitWake);}catch(_error){}}
93:   function pairWaitHealthy(){let path=null;try{path=pairWaitPath();}catch(_error){return false;}const live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(path&&live?.watchHealthy===true&&live.watching===path);}
94:   function pairWaitWake(){if(!pairWaitingKey())return;if(pairWaitTicking){pairWaitWokenAgain=true;return;}pairClearWaitingTimer();void pairWaitingPollTick(true);}
95:   // r87 Fable F4-03/F3-04/F4-04: the waiting code's own expiry (from createPairing, or after a reload from ONE invite read per
96:   // code and page) bounds the wait: the poll reads only while Home or Connect Players is on screen and stops a minute after the
97:   // code expired (30 minutes after the wait began when the expiry could not be read: no invite lives longer). An expired code
98:   // is said to be expired instead of "waiting".
99:   const PAIR_WAIT_EXPIRY_GRACE_MS=60000,PAIR_WAIT_UNKNOWN_CAP_MS=30*60*1000;
100:   let pairCodeExpiry={rivalryId:null,expiresAtEpochMs:null};
101:   function pairRememberCodeExpiry(rivalryId,expiresAtEpochMs){if(typeof rivalryId==="string"&&rivalryId&&Number.isFinite(expiresAtEpochMs))pairCodeExpiry={rivalryId,expiresAtEpochMs};}
102:   function pairCodeExpiresAt(){return state.connectionState==="pending-pair"&&state.rivalryId&&pairCodeExpiry.rivalryId===state.rivalryId?pairCodeExpiry.expiresAtEpochMs:null;}
103:   function pairCodeExpired(now=Date.now()){const at=pairCodeExpiresAt();return Number.isFinite(at)&&now>=at+PAIR_WAIT_EXPIRY_GRACE_MS;}
104:   function pairCodeOpen(now=Date.now()){const at=pairCodeExpiresAt();return Number.isFinite(at)&&now<at+PAIR_WAIT_EXPIRY_GRACE_MS;}
105:   function pairWaitStopAt(){const at=pairCodeExpiresAt();return Number.isFinite(at)?at+PAIR_WAIT_EXPIRY_GRACE_MS:pairWaitSince+PAIR_WAIT_UNKNOWN_CAP_MS;}
106:   function pairWaitScreenShown(){const d=root.document;if(!d||d.visibilityState==="hidden")return false;try{const layer=typeof d.getElementById==="function"?d.getElementById("connectPlayersScreen"):null;if(layer&&layer.classList&&typeof layer.classList.contains==="function"&&!layer.classList.contains("hidden"))return true;if(typeof root.getActiveScreenName!=="function")return true;const screen=root.getActiveScreenName();return !screen||screen==="mainMenu";}catch(_error){return true;}}
107:   const pairCodeExpiryTried=new Set();
108:   async function pairReadCodeExpiry(context,rivalryId){if(pairCodeExpiry.rivalryId===rivalryId||pairCodeExpiryTried.has(rivalryId))return;pairCodeExpiryTried.add(rivalryId);try{const sdk=context.services.firestoreSdk,ref=sdk.doc(context.services.firestore,"rivalries",rivalryId,"invites",rivalryId),value=await sdk.runTransaction(context.services.firestore,async transaction=>{const snapshot=await transaction.get(ref);return snapshot.exists()?snapshot.data():null;});if(!pairIsEnvelopeValue(value,"invite",rivalryId)||value.data?.createdByAccountId!==context.accountId)return;/* a code that is no longer open counts as expired */pairRememberCodeExpiry(rivalryId,value.data?.state==="open"?pairTimestampMillis(value.data.expiresAt):0);}catch(_error){}}
```
### lines 137-193
```javascript
137:   function pairWaitingKey(){const staleNikPending=state.managerRole==="playerTwo"&&pairCurrentIdentityRole()==="playerTwo";return state.connectionState==="pending-pair"&&state.capability&&state.rivalryId&&state.accountId&&!staleNikPending?`${state.accountId}|${state.rivalryId}`:"";}
138:   function pairClearWaitingTimer(){if(pairWaitTimer!==null){root.clearTimeout?.(pairWaitTimer);pairWaitTimer=null;}}
139:   /* r100 B6: the one last look is owed only for a code whose end this page knows (an open code expired, or one seen closed) */
140:   function pairWaitLastLookDue(key){return Boolean(key)&&pairWaitLastLookKey!==key&&Number.isFinite(pairCodeExpiresAt());}
141:   function pairSyncWaitingPoll(){
142:     pairWaitWatch();
143:     const key=pairWaitingKey();if(!key){if(pairWaitKey)pairWaitEndedKey=pairWaitKey;pairWaitKey="";pairWaitSince=0;pairWaitLastLookKey="";pairWaitLastLookUntil=0;pairClearWaitingTimer();return;}
144:     if(key!==pairWaitKey){pairWaitKey=key;pairWaitSince=Date.now();pairWaitLastLookKey="";pairWaitLastLookUntil=0;}
145:     if(Date.now()>=pairWaitStopAt()){
146:       /* r100 B6 (Ironman reload at home-join): a code seen closed or expired gets ONE last look (the same two reads) before the
147:          poll stops, because Nik's JOIN closes the code: a reload (or any refresh) that read the pair link just before his join
148:          landed and the code just after it saw "pending" with a closed code and stopped for good, so Daniel sat on WAITING. */
149:       if(!pairWaitLastLookDue(key)){pairClearWaitingTimer();return;}
150:       if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
151:       if(Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
152:       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
153:       pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},PAIR_WAIT_FAST_MS);pairWaitTimer?.unref?.();return;
154:     }
155:     if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
156:     const delay=Math.max(0,Math.min(Date.now()-pairWaitSince<PAIR_WAIT_WINDOW_MS?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS,pairWaitStopAt()-Date.now()));
157:     pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},delay);pairWaitTimer?.unref?.();
158:   }
159:   // r79 (Codex #901): however this device learns that Nik joined the rivalry it was waiting on (the poll, CHECK STATUS,
160:   // an identity or online refresh), Daniel goes on into the Showdown by himself once the refresh settles. Any other
161:   // settled state (a different rivalry, an error, still pending) drops the remembered wait.
162:   function pairContinueAfterWaitEnded(){if(!pairWaitEndedKey||state.busy)return;const key=pairWaitEndedKey;pairWaitEndedKey="";if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key)void Promise.resolve().then(pairAutoContinueAfterConnect).catch(()=>{});}
163:   async function pairWaitingPollTick(woken=false){
164:     if(pairWaitTicking){if(woken)pairWaitWokenAgain=true;return;}
165:     /* r87 Fable F4-04: the code just expired: redraw once (Home tile and panel say so), no read; the poll then stays stopped */
166:     if(pairWaitingKey()&&Date.now()>=pairWaitStopAt()&&!pairWaitLastLookDue(pairWaitingKey())){pairSetState({});return;}
167:     let lastLook=false;pairWaitTicking=true;
168:     try{
169:       const key=pairWaitingKey();
170:       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
171:       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
172:       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
173:         pairWaitCheckedAt=Date.now();
174:         /* r100 B6: past the code's end this is the one last look; it is used up even if the read fails */
175:         if(Date.now()>=pairWaitStopAt()){pairWaitLastLookKey=key;lastLook=true;}
176:         // Same read as CHECK STATUS (pair link + rivalry); the panel is only re-rendered when the connection changed.
177:         // r87 Fable F3-04: only these two documents are read fresh, never every read of the page.
178:         const context=await pairResolveContext(),budget=root.CareerModeFirestoreBudget;if(typeof budget?.wantFresh==="function"){for(const ref of [pairLinkReference(context),pairRivalryReference(context,state.rivalryId)])if(typeof ref?.path==="string"&&ref.path)budget.wantFresh(ref.path);}
179:         const link=await pairReadPairLink(context);
180:         if(pairWaitingKey()===key&&(!link||link.rivalryId!==state.rivalryId||link.connectionState!==state.connectionState)){
181:           await pairInitialize({force:true});
182:           // r79: Nik joined the very rivalry this device was waiting on, so Daniel goes on into the Showdown by himself.
183:           if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key){/* r79 PR3: a real first pairing: Daniel writes his partner record (this read just saw the rivalry ACTIVE with Nik in playerTwo; the write re-reads it) alongside the auto-continue, so the continue is never delayed by it. */const recording=pairRecordRealPairing(state.rivalryId,"playerOne");await pairAutoContinueAfterConnect();await recording;}
184:         }
185:       }
186:     }catch(_error){/* r100 B6 JOIN speed: a check that failed lets no timed check stand down */pairWaitCheckedAt=0;}
187:     finally{pairWaitTicking=false;}
188:     /* r100 B6: after the last look a code still waiting is drawn as expired (as the stop's redraw did) */
189:     if(lastLook&&pairWaitingKey()){pairSetState({});return;}
190:     /* r100 B6 JOIN speed: a wake that came while this check ran is answered now, not on the next timed check */
191:     if(pairWaitWokenAgain){pairWaitWokenAgain=false;if(pairWaitingKey()){pairClearWaitingTimer();void pairWaitingPollTick(true);return;}}
192:     pairSyncWaitingPoll();
193:   }
```
### lines 408-424
```javascript
408:   // BH-11 (#3): read-only re-check after a failed join. checked=false means the outcome is unknown (keep everything).
409:   async function pairReadCommittedJoin(context,parsed,role){if(!context||!parsed||!role)return{checked:false,link:null};try{const link=await pairReadPairLink(context);return{checked:true,link:link&&link.rivalryId===parsed.rivalryId&&link.managerRole===role&&link.connectionState==="active"?link:null};}catch(_error){return{checked:false,link:null};}}
410:   async function pairJoinPairing(capability,options={}){if(state.busy)return state;const active=pairAlreadyActiveState();if(active)return active;const action=pairBeginBusyAction();pairSetState({status:"joining",busy:true,message:"Joining Daniel's Showdown…"});let parsed=null,context=null,role=null,manager=null,binding=null,createdShell=null;const unpairedHere={seen:false,record:null};try{parsed=pairParsePlayerJoinCode(capability);context=await pairResolveContext();role=pairNormalizeManagerRole(options.managerRole||pairSelectedRole());manager=pairRequireCurrentIdentity(role);/* r79 PR3: a CMS17R- code is Daniel's first real pairing. Nik starts his real career (his marker) BEFORE redeeming, because the marker must name exactly his career index as it is now; afterwards the new Showdown is already in it. */if(role==="playerTwo")await pairRequireJoinAllowed(context,parsed,role);if(parsed.real&&role==="playerTwo"){/* Codex #903: the R prefix is only text, so the code is first checked joinable (the same capability read the redeem makes); a code that cannot be joined writes nothing, not even the marker. */await pairCheckJoinableBeforeMarker(context,parsed.rivalryId,role);await pairEnsureOwnMarkerBeforeRealJoin();}const knownSaveIds=role==="playerTwo"?await pairKnownSaveIds():null;binding=await pairProvisionJoinerBinding(context,role,parsed.totalRounds);if(knownSaveIds&&binding&&!knownSaveIds.has(binding.saveId))createdShell={saveId:binding.saveId,profileId:binding.profileId};const rivalryId=parsed.rivalryId,durableWitness=pairRedeemWhilePaired(context,role,parsed,pairCreateDurableRedemptionWitness(context,role,manager,rivalryId),unpairedHere);const result=await context.pairing.redeemPairing({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,identity:await context.pairing.getOrCreateDeviceIdentity({indexedDBImpl:root.indexedDB,cryptoImpl:root.crypto}),binding,capability:rivalryId,cryptoImpl:root.crypto,durableWitness});if(!result?.ok&&unpairedHere.seen)pairAdoptUnpairedHere(context,unpairedHere.record);if(!result?.ok)throw pairErrorWithCode(result?.code||"PERSISTENT_PAIR_JOIN_FAILED",result?.message||"The code could not be joined.");const link=result.durableWitness;if(!link?.ok||link.rivalryId!==result.rivalryId)throw pairErrorWithCode("PERSISTENT_PAIR_RECOVERY_FAILED","The players could not be connected with a lasting recovery link.");try{await pairAttachRecoveryPointer(context,binding,link.rivalryId);}catch(_error){}if(parsed.real&&role==="playerTwo"){pairRealRivalryId=link.rivalryId;await pairRecordRealPairing(link.rivalryId,role,context);}pairRequestDurableStorage();return pairSetState({status:"paired",initialized:true,busy:false,accountId:context.accountId,deviceId:context.deviceId,managerRole:role,managerId:manager.id,rivalryId:link.rivalryId,connectionState:"active",providerSaveId:link.providerSaveId,providerProfileId:link.providerProfileId,capability:null,message:`${manager.label} joined Daniel's Showdown. Continue Career when both players are ready.`});}catch(error){
411:     // BH-11 (#3): a lost acknowledgement can hide a join that did commit, and the retry then reads as "already used".
412:     const committed=await pairReadCommittedJoin(context,parsed,role);
413:     if(committed.link){const link=committed.link;if(manager&&binding&&binding.saveId===link.providerSaveId&&binding.profileId===link.providerProfileId){try{await pairAttachRecoveryPointer(context,binding,link.rivalryId);}catch(_error){}if(parsed.real&&role==="playerTwo"){pairRealRivalryId=link.rivalryId;await pairRecordRealPairing(link.rivalryId,role,context);}pairRequestDurableStorage();return pairSetState({status:"paired",initialized:true,busy:false,accountId:context.accountId,deviceId:context.deviceId,managerRole:role,managerId:manager.id,rivalryId:link.rivalryId,connectionState:"active",providerSaveId:link.providerSaveId,providerProfileId:link.providerProfileId,capability:null,message:`${manager.label} joined Daniel's Showdown. Continue Career when both players are ready.`});}action.refreshing=true;return await pairInitialize({force:true});}
414:     if(pairProviderConflictNeedsRefresh(error)){action.refreshing=true;return await pairInitialize({force:true});}
415:     // r87 Fable F4-08: a code the provider refused as no longer joinable (closed, used, expired, not found) is remembered on this
416:     // page, so Nik's JOIN tile stops pointing at it (no read).
417:     if(parsed&&committed.checked&&pairJoinRefusedCode(error)){pairRefusedJoinRivalryIds.add(parsed.rivalryId);pairNotifyPartner();}
418:     // BH-11 (#7): remove only the empty local copy this attempt created, and only when the join was definitely refused.
419:     if(createdShell&&committed.checked&&pairJoinFailureIsDefinitive(error)){try{await pairDeleteExactPreparedShell(context,role,createdShell.saveId,createdShell.profileId);}catch(_error){}}
420:     const failed=pairSetState({status:error?.code?.includes("SHARED_SHELL")?"save-required":"error",busy:false,message:pairContextualJoinMessage(error)});
421:     // r100 B6: the caller is told whether the provider answered with a refusal (dead code, Rules refusal) or the join was only
422:     // cut (network); the page state itself is unchanged, so a later state never carries it.
423:     return pairFreezeDeep({...failed,joinRefused:pairJoinRefusedCode(error)});
424:   }finally{action.release();}}
```
### lines 554-606
```javascript
554:   // Daniel's START for the permanent pair: the note names his own open pending rivalry with the invite's exact expiry. Its own
555:   // transaction (no reads when createPairing handed the expiry over). Rules refuse a same-rivalry rewrite inside 60 s.
556:   async function pairWriteJoinNote(options={}){const context=options.context||await pairResolveContext(),sdk=context.services.firestoreSdk,partner=pairPartnerRecordFor(context.accountId);if(!partner||partner.active!==true||partner.myRole!=="playerOne")return{ok:false,status:"not-paired"};const rivalryId=pairNormalizeRivalryId(options.rivalryId),totalSeasons=pairSeasonFromCapability(rivalryId),ref=pairInboxReference(context,partner.partnerAccountId);await sdk.runTransaction(context.services.firestore,async transaction=>{let expiresAt=Number.isFinite(options.expiresAtEpochMs)?sdk.Timestamp.fromMillis(options.expiresAtEpochMs):null;if(!expiresAt){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",rivalryId,"invites",rivalryId)),value=invite.exists()?invite.data():null;if(!pairIsEnvelopeValue(value,"invite",rivalryId)||value.data?.state!=="open"||value.data?.createdByAccountId!==context.accountId)throw pairErrorWithCode("JOIN_NOTE_INVITE_UNAVAILABLE","This connection code is no longer open.");expiresAt=value.data.expiresAt;}if(!(pairTimestampMillis(expiresAt)>Date.now()))throw pairErrorWithCode("JOIN_NOTE_EXPIRED","This connection code has already expired.");transaction.set(ref,{schemaVersion:1,rivalryId,totalSeasons,fromAccountId:context.accountId,createdAt:pairServerTime(sdk),expiresAt});});return{ok:true,status:"written",rivalryId,totalSeasons,partnerAccountId:partner.partnerAccountId};}
557:   // r87 Fable F4-09: a START whose note never got written (a reload or an ambiguous create in between) leaves Nik no JOIN.
558:   // Once per code and page, Daniel's page with that code still open (more than a minute left) writes the note again: one
559:   // partner-record read (page memo, usually already made) and one note write. The Rules allow the same-rivalry rewrite.
560:   const pairJoinNoteWrittenFor=new Set();
561:   function pairRewriteJoinNoteOnce(context){const id=state.rivalryId,at=pairCodeExpiresAt();if(!context||state.connectionState!=="pending-pair"||state.managerRole!=="playerOne"||!id||!state.capability||pairRealRivalryId===id||pairJoinNoteWrittenFor.has(id)||!Number.isFinite(at)||!(at>Date.now()+60000))return false;pairJoinNoteWrittenFor.add(id);void(async()=>{const partner=await pairReadPartnerRecord({context});if(partner.status!=="ready"||partner.record?.active!==true||partner.record.myRole!=="playerOne"||state.rivalryId!==id||state.connectionState!=="pending-pair")return;await pairWriteJoinNoteSafely({context,rivalryId:id,expiresAtEpochMs:at});})().catch(()=>{});return true;}
562:   async function pairWriteJoinNoteSafely(options){try{return await pairWriteJoinNote(options);}catch(error){const code=error?.code||"JOIN_NOTE_FAILED";/* Codex #903: diagnosable, no UI (the code still works) */root.console?.warn?.(`[Career Mode Showdown] JOIN note for Nik could not be written (${code}); the code still works.`);return{ok:false,status:"failed",code};}}
563:   function pairScheduleJoinNoteExpiry(){if(joinNoteExpiryTimer!==null){root.clearTimeout?.(joinNoteExpiryTimer);joinNoteExpiryTimer=null;}const note=joinNoteState.note,wait=note?note.expiresAtEpochMs-Date.now():-1;if(wait>0&&typeof root.setTimeout==="function"){/* re-render only (no read): an expired JOIN offers CHECK STATUS on Home */joinNoteExpiryTimer=root.setTimeout(()=>{joinNoteExpiryTimer=null;pairNotifyPartner();},Math.min(wait+50,2147483000));joinNoteExpiryTimer?.unref?.();}}
564:   // Nik's note read: only for an active playerTwo partner record, only while visible, at most once per 30 s (a failed read
565:   // counts too). Never throws; the result is page memory that render and whichShowdownIsLive read without another read.
566:   async function pairReadJoinNote(options={}){let context;try{context=options.context||await pairResolveContext();}catch(_error){return joinNoteState;}const accountId=context.accountId,partner=pairPartnerRecordFor(accountId);if(!partner||partner.active!==true||partner.myRole!=="playerTwo"){if(joinNoteState.status!=="not-paired"||joinNoteState.accountId!==accountId){joinNoteState=pairFreezeDeep({status:"not-paired",accountId,note:null,code:null,checkedAt:0});pairScheduleJoinNoteExpiry();}return joinNoteState;}if(pairJoinNoteListening(accountId))return joinNoteState;/* the live listener already holds the server's copy */if(options.fresh!==true&&joinNoteState.accountId===accountId&&joinNoteState.checkedAt>0&&Date.now()-joinNoteState.checkedAt<JOIN_NOTE_MEMO_MS)return joinNoteState;/* Codex #903: an explicit tap (fresh) bypasses the memo; still one read in flight */if(joinNotePromise)return joinNotePromise;if(root.document?.visibilityState==="hidden")return joinNoteState;joinNotePromise=(async()=>{const ref=pairInboxReference(context,accountId),deliveries=joinNoteDeliveries;noteLastReadAt=Date.now();try{root.CareerModeFirestoreBudget?.wantFresh?.(ref.path);const note=await context.services.firestoreSdk.runTransaction(context.services.firestore,async transaction=>{const snapshot=await transaction.get(ref);return snapshot.exists()?pairParseJoinNote(snapshot.data(),partner.partnerAccountId):null;});/* Codex #1588: a listener delivery that landed while this read was out is newer: the read is dropped */if(joinNoteDeliveries!==deliveries)return joinNoteState;joinNoteState=pairFreezeDeep({status:"ready",accountId,note,code:null,checkedAt:Date.now()});}catch(error){if(joinNoteDeliveries!==deliveries)return joinNoteState;joinNoteState=pairFreezeDeep({status:"unavailable",accountId,note:null,code:error?.code||"JOIN_NOTE_UNAVAILABLE",checkedAt:Date.now()});}pairScheduleJoinNoteExpiry();pairNotifyPartner();return joinNoteState;})().finally(()=>{joinNotePromise=null;});return joinNotePromise;}
567:   // Nik's call (2026-10-18, "check by itself"): while Nik's Home is shown and the tab is visible, ONE onSnapshot listener watches
568:   // accounts/{nikUid}/partnerInbox/current, so reads happen only on attach and when the note changes. It detaches when JOIN shows,
569:   // Home is left, the tab is hidden, or 10 minutes after the Home visit began; a new Home visit or the tab becoming visible
570:   // re-attaches it. Never more than one listener, never from render. A listener that errors falls back to the memoised read
571:   // (at most once per 30 s) with the same stop rules.
572:   const JOIN_NOTE_FIRST_DELIVERY_MS=5000;
573:   let noteWatch={mode:null,unsubscribe:null,timer:null,attachTimer:null,until:0,isHomeShown:null,accountId:null,delivered:false,first:null,seq:0};
574:   // Codex #904: app switching (tab hidden -> visible) never costs more than one note read per 30 s and never restarts the
575:   // 10-minute Home visit; a new Home visit (navigation) attaches at once.
576:   let noteLastReadAt=0,noteVisitUntil=0;
577:   function pairJoinNoteWatchStop(){const w=noteWatch;/* Codex #903: what the listener delivered is never served as the 30 s memo after it detaches */if(w.mode==="listen"&&joinNoteState.via==="listener")joinNoteState=pairFreezeDeep({...joinNoteState,via:null,checkedAt:0});if(w.timer!==null)root.clearTimeout?.(w.timer);if(w.attachTimer!==null)root.clearTimeout?.(w.attachTimer);if(typeof w.unsubscribe==="function"){try{w.unsubscribe();}catch(_error){}}w.first?.(false);noteWatch={mode:null,unsubscribe:null,timer:null,attachTimer:null,until:0,isHomeShown:null,accountId:null,delivered:false,first:null,seq:w.seq+1};/* Job 12: a bounded wait that stops must redraw Home with its existing CHECK STATUS action. */if(pairJoinNoteView().watchPaused)pairNotifyPartner();return false;}
578:   function pairJoinNoteWatchWanted(){const shown=noteWatch.isHomeShown;if(typeof shown!=="function"||root.document?.visibilityState==="hidden")return false;try{if(shown()!==true)return false;}catch(_error){return false;}if(state.rivalryId&&(state.connectionState==="active"||state.connectionState==="pending-pair"))return false;if(!pairPartnerActiveFor("playerTwo"))return false;if(root.CareerModeFirestoreBudget?.paused?.()===true)return false;return !pairJoinNoteView().note&&Date.now()<noteWatch.until;}
579:   function pairJoinNoteWatchTimer(ms,fn){if(noteWatch.timer!==null)root.clearTimeout?.(noteWatch.timer);noteWatch.timer=typeof root.setTimeout==="function"?root.setTimeout(()=>{noteWatch.timer=null;fn();},Math.max(0,ms)):null;noteWatch.timer?.unref?.();}
580:   // listener mode: the only timer is the end of the 10-minute window
581:   function pairJoinNoteWindowTimer(){pairJoinNoteWatchTimer(noteWatch.until-Date.now(),()=>{if(!pairJoinNoteWatchWanted())pairJoinNoteWatchStop();else pairJoinNoteWindowTimer();});}
582:   // fallback mode: the memoised read, at most once per 30 s, same stop rules
583:   function pairJoinNoteFallbackTick(){if(!pairJoinNoteWatchWanted())return pairJoinNoteWatchStop();const seq=noteWatch.seq;void pairReadJoinNote().finally(()=>{if(noteWatch.seq!==seq)return;if(!pairJoinNoteWatchWanted())return pairJoinNoteWatchStop();pairJoinNoteWatchTimer(Math.min(JOIN_NOTE_MEMO_MS,noteWatch.until-Date.now()),pairJoinNoteFallbackTick);});}
584:   function pairJoinNoteFallback(){if(typeof noteWatch.unsubscribe==="function"){try{noteWatch.unsubscribe();}catch(_error){}}noteWatch.unsubscribe=null;noteWatch.mode="fallback";noteWatch.delivered=false;noteWatch.first?.(false);noteWatch.first=null;pairJoinNoteWatchTimer(Math.max(0,JOIN_NOTE_MEMO_MS-(Date.now()-(joinNoteState.checkedAt||0))),pairJoinNoteFallbackTick);}
585:   async function pairJoinNoteSnapshotApi(context){/* r85: deliveries are counted by the budget layer's read meter */const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);const sdk=context.services.firestoreSdk;if(typeof sdk.onSnapshot==="function"&&typeof sdk.doc==="function")return meter(sdk);const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;if(typeof url!=="string"||!url)return null;try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}}
586:   function pairJoinNoteDelivery(seq,accountId,partnerAccountId,snapshot){if(noteWatch.seq!==seq||noteWatch.mode!=="listen")return;if(snapshot?.metadata?.fromCache){noteWatch.live=false;pairJoinNoteBridge(seq);return;}noteWatch.live=true;joinNoteDeliveries+=1;let note=null;try{note=snapshot&&snapshot.exists()?pairParseJoinNote(snapshot.data(),partnerAccountId):null;}catch(_error){note=null;}joinNoteState=pairFreezeDeep({status:"ready",accountId,note,code:null,checkedAt:Date.now(),via:"listener"});noteWatch.delivered=true;noteWatch.first?.(true);noteWatch.first=null;pairScheduleJoinNoteExpiry();pairNotifyPartner();if(!pairJoinNoteWatchWanted())pairJoinNoteWatchStop();}
587:   // Phoenix W8 (r100) listener census: a note listener whose stream is down goes quiet (the SDK only marks its copy fromCache),
588:   // so Daniel's JOIN note would never reach Nik's Home. While it is not live, the memoised read runs at its own pace (once per
589:   // 30 s, JOIN_NOTE_MEMO_MS), only while the watch is still wanted, the tab visible and the browser online; a server delivery
590:   // or the watch stopping ends it. Worst case 20 reads in the 10-minute Home window.
591:   function pairJoinNoteBridge(seq){if(noteWatch.bridging===seq)return;noteWatch.bridging=seq;const end=()=>{if(noteWatch.seq===seq)noteWatch.bridging=null;},schedule=ms=>{if(typeof root.setTimeout!=="function")return end();const timer=root.setTimeout(tick,ms);timer?.unref?.();},tick=()=>{if(noteWatch.seq!==seq||noteWatch.mode!=="listen"||noteWatch.live!==false)return end();if(!pairJoinNoteWatchWanted()){end();return pairJoinNoteWatchStop();}if(root.navigator?.onLine===false)return schedule(1000);void pairReadJoinNote({fresh:true}).finally(()=>{if(noteWatch.seq!==seq||noteWatch.live!==false)return end();if(!pairJoinNoteWatchWanted()){end();return pairJoinNoteWatchStop();}schedule(JOIN_NOTE_MEMO_MS);});};schedule(Math.max(0,JOIN_NOTE_MEMO_MS-(Date.now()-noteLastReadAt)));}
592:   async function pairJoinNoteAttach(){const seq=noteWatch.seq;let context;try{context=await pairResolveContext();}catch(_error){if(noteWatch.seq===seq)pairJoinNoteFallback();return;}const partner=pairPartnerRecordFor(context.accountId),api=await pairJoinNoteSnapshotApi(context);if(noteWatch.seq!==seq)return;if(!partner||!pairJoinNoteWatchWanted())return pairJoinNoteWatchStop();if(!api)return pairJoinNoteFallback();try{const ref=api.doc(context.services.firestore,"accounts",context.accountId,"partnerInbox",PARTNER_DOC_ID);noteWatch.accountId=context.accountId;noteLastReadAt=Date.now();/* r79 PR5: a listener re-attached once the cache holds the note gets a first snapshot from the cache (ignored); metadata changes deliver the identical server copy */noteWatch.unsubscribe=api.onSnapshot(ref,{includeMetadataChanges:true},snapshot=>pairJoinNoteDelivery(seq,context.accountId,partner.partnerAccountId,snapshot),()=>{if(noteWatch.seq===seq&&noteWatch.mode==="listen")pairJoinNoteFallback();});}catch(_error){pairJoinNoteFallback();}}
593:   // Resolves true once the listener has delivered the note from the server (page memory is then current), false otherwise.
594:   function pairWatchJoinNote(options={}){if(typeof options.isHomeShown!=="function")return Promise.resolve(pairJoinNoteWatchStop());try{if(options.isHomeShown()===true)pairEndClosedOnHome();}catch(_error){}const now=Date.now(),resume=options.resume===true;if(!resume||!(noteVisitUntil>now))noteVisitUntil=now+JOIN_NOTE_WATCH_WINDOW_MS;noteWatch.isHomeShown=options.isHomeShown;noteWatch.until=noteVisitUntil;if(!pairJoinNoteWatchWanted())return Promise.resolve(pairJoinNoteWatchStop());
595:     if(noteWatch.mode==="listen"){pairJoinNoteWindowTimer();if(noteWatch.delivered)return Promise.resolve(true);if(noteWatch.attachTimer!==null){if(resume)return Promise.resolve("deferred");/* a tap or a new Home visit never waits for the deferred attach (Codex #907) */root.clearTimeout?.(noteWatch.attachTimer);noteWatch.attachTimer=null;void pairJoinNoteAttach();}}
596:     else if(noteWatch.mode==="fallback"){if(noteWatch.timer===null)pairJoinNoteFallbackTick();return Promise.resolve(false);}
597:     else{noteWatch.mode="listen";pairJoinNoteWindowTimer();const wait=resume?noteLastReadAt+JOIN_NOTE_MEMO_MS-now:0;
598:       // a tab return within 30 s of the last note read keeps page memory and attaches at the 30 s mark (if still wanted)
599:       if(wait>0&&typeof root.setTimeout==="function"){const seq=noteWatch.seq;noteWatch.attachTimer=root.setTimeout(()=>{if(noteWatch.seq!==seq)return;noteWatch.attachTimer=null;if(pairJoinNoteWatchWanted())void pairJoinNoteAttach();else pairJoinNoteWatchStop();},wait);noteWatch.attachTimer?.unref?.();return Promise.resolve("deferred");}
600:       void pairJoinNoteAttach();}
601:     if(!noteWatch.firstPromise||noteWatch.firstSeq!==noteWatch.seq){noteWatch.firstSeq=noteWatch.seq;noteWatch.firstPromise=new Promise(resolve=>{let done=false;const finish=value=>{if(done)return;done=true;resolve(value);};noteWatch.first=finish;if(typeof root.setTimeout==="function")root.setTimeout(()=>finish(false),JOIN_NOTE_FIRST_DELIVERY_MS);});}
602:     return noteWatch.firstPromise;}
603:   function pairJoinNoteListening(accountId){return noteWatch.mode==="listen"&&noteWatch.delivered===true&&noteWatch.live!==false&&noteWatch.accountId===accountId&&joinNoteState.accountId===accountId;}
604:   if(root.document?.addEventListener)root.document.addEventListener("visibilitychange",()=>{if(root.document.visibilityState==="hidden")pairJoinNoteWatchStop();});
605:   // Pure view of the memo: the note only while unexpired and not the Showdown this account already joined or closed.
606:   function pairJoinNoteView(nowEpochMs=Date.now()){const note=joinNoteState.status==="ready"&&joinNoteState.accountId===state.accountId?joinNoteState.note:null,valid=Boolean(note&&note.expiresAtEpochMs>nowEpochMs&&note.rivalryId!==state.rivalryId&&note.rivalryId!==state.closedRivalryId&&!pairRefusedJoinRivalryIds.has(note.rivalryId));return pairFreezeDeep({status:joinNoteState.status,checked:joinNoteState.status==="ready"&&joinNoteState.accountId===state.accountId,partnerActive:pairPartnerActiveFor("playerTwo"),watchPaused:!valid&&!noteWatch.mode&&Boolean(note&&note.expiresAtEpochMs<=nowEpochMs||noteVisitUntil>0&&nowEpochMs>=noteVisitUntil),note:valid?note:null});}
```
### lines 617-635
```javascript
617:   // UNPAIR (Settings, r79 PR4: UNPAIR and PAIR AGAIN): active:false and updatedAt only. Blocked while a Showdown is in progress (Q2): an ACTIVE
618:   // rivalry, or a pending one whose code is still open, must be finished or deleted first.
619:   async function pairUnpair(){if(state.busy)throw pairErrorWithCode("PERSISTENT_PAIR_BUSY","The current Showdown connection is busy. Try again when the current action finishes.");const context=await pairResolveContext(),sdk=context.services.firestoreSdk;const result=await sdk.runTransaction(context.services.firestore,async transaction=>{
620:     const link=await transaction.get(pairLinkReference(context)),linked=link.exists()?link.data()?.data?.rivalryId:null;
621:     if(typeof linked==="string"&&/^pair_[0-9a-f]{64}$/.test(linked)){let connection=null,open=false;/* Codex #903: fail closed. If the linked Showdown cannot be read, nothing is unpaired. */try{const rivalry=await transaction.get(pairRivalryReference(context,linked));connection=rivalry.exists()?rivalry.data()?.data?.connectionState??null:null;if(connection==="pending-pair"){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",linked,"invites",linked)),value=invite.exists()?invite.data():null,expires=pairTimestampMillis(value?.data?.expiresAt);/* Codex #908: this clock may be ahead of the server */open=value?.data?.state==="open"&&Number.isFinite(expires)&&expires>Date.now()-PAIR_CLOCK_MARGIN_MS;}}catch(_error){throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_UNVERIFIED","The current Showdown could not be checked, so nothing was unpaired. Try again when you are online.");}
622:       if(connection==="active"||(connection==="pending-pair"&&open))throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_BLOCKED","Finish or end the current Showdown before you unpair.");}
623:     const ref=pairPartnerReference(context),snapshot=await transaction.get(ref);
624:     if(!snapshot.exists())return{ok:true,status:"not-paired",record:null};
625:     const raw=snapshot.data(),record=pairParsePartnerRecord(raw,context.accountId);
626:     if(record.active!==true)return{ok:true,status:"already-unpaired",record};
627:     /* Codex #904 pairing audit: Nik's own link still names the last Showdown while Daniel's next code waits in his mailbox, and a
628:        second Nik browser could redeem it meanwhile. UNPAIR waits for that code too (only here: up to three reads, only on UNPAIR). */
629:     if(record.myRole==="playerTwo"){let waiting=false;try{const inbox=await transaction.get(pairInboxReference(context,context.accountId)),note=inbox.exists()?pairParseJoinNote(inbox.data(),record.partnerAccountId):null;
630:       if(note&&note.rivalryId!==linked&&note.expiresAtEpochMs>Date.now()-PAIR_CLOCK_MARGIN_MS){const rivalry=await transaction.get(pairRivalryReference(context,note.rivalryId));if(rivalry.exists()&&rivalry.data()?.data?.connectionState==="pending-pair"){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",note.rivalryId,"invites",note.rivalryId)),value=invite.exists()?invite.data():null,expires=pairTimestampMillis(value?.data?.expiresAt);waiting=value?.data?.state==="open"&&Number.isFinite(expires)&&expires>Date.now()-PAIR_CLOCK_MARGIN_MS;}}}
631:       catch(_error){throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_UNVERIFIED","The current Showdown could not be checked, so nothing was unpaired. Try again when you are online.");}
632:       if(waiting)throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_BLOCKED","Daniel's next Showdown is waiting for you. Join it, or wait until its code expires, before you unpair.");}
633:     transaction.set(ref,{...raw,active:false,updatedAt:pairServerTime(sdk)});
634:     return{ok:true,status:"unpaired",record:pairFreezeDeep({...record,active:false})};});
635:     partnerState=pairFreezeDeep({status:result.record?"ready":"none",accountId:context.accountId,record:result.record,code:null,checkedAt:Date.now()});joinNoteState=pairFreezeDeep({status:"not-paired",accountId:context.accountId,note:null,code:null,checkedAt:0});pairSetPartnerSide("not-paired",context.accountId,null);pairRealRivalryId=null;pairScheduleJoinNoteExpiry();pairNotifyPartner();return{ok:true,status:result.status};}
```
### lines 733-739
```javascript
733:   function pairHeldIfEnded(next){if(!next.busy&&next.rivalryId&&!endedRivalryIds.has(next.rivalryId)&&pairTerminalClosedId()===next.rivalryId&&pairHomeShownNow())endedRivalryIds.add(next.rivalryId);if(next.busy||!next.rivalryId||!endedRivalryIds.has(next.rivalryId)||!["active","pending-pair"].includes(next.connectionState))return next;endedHeldNow=true;return {...next,status:"unpaired",initialized:true,busy:false,managerRole:null,managerId:null,rivalryId:null,connectionState:null,providerSaveId:null,providerProfileId:null,capability:null,closedRivalryId:next.rivalryId,closedProviderSaveId:pairValidSaveId(next.providerSaveId)?next.providerSaveId:null,closedProviderProfileId:pairValidProfileId(next.providerProfileId)?next.providerProfileId:null,closedManagerRole:next.managerRole||null,closedAtMs:null,message:"Daniel and Nik need to connect before the first Showdown."};}
734:   // Codex #910: Home may already be showing (its JOIN note watch stopped while the Showdown was live), so the page is told once
735:   // the ended Showdown is let go; Nik's Home then redraws and watches Daniel's next JOIN note without a tap.
736:   function pairAnnounceEnded(){endedHeldNow=false;const closedRivalryId=state.closedRivalryId;/* after this state change has finished, never inside it */void Promise.resolve().then(()=>{try{if(typeof root.dispatchEvent==="function"&&typeof root.CustomEvent==="function")root.dispatchEvent(new root.CustomEvent("career-mode-permanent-pair-ended",{detail:{closedRivalryId}}));}catch(_error){}});}
737:   function pairEndRivalry(rivalryId){endedRivalryIds.add(rivalryId);if(!state.busy&&state.rivalryId===rivalryId)pairSetState({});}
738:   function pairEndClosedOnHome(){const closedNow=pairTerminalClosedId(),rivalryId=closedOnHomeRivalryId||(closedNow&&closedNow===state.rivalryId&&!endedRivalryIds.has(closedNow)?closedNow:null);if(!rivalryId)return;closedOnHomeRivalryId=null;pairEndRivalry(rivalryId);}
739:   function pairOnShowdownDeleted(event){const detail=event?.detail;if(!detail||!/^pair_[0-9a-f]{64}$/.test(String(detail.rivalryId||"")))return;if(detail.phase==="DELETED")pairEndRivalry(detail.rivalryId);else if(detail.phase==="CLOSED"&&!endedRivalryIds.has(detail.rivalryId)){closedOnHomeRivalryId=detail.rivalryId;if(pairHomeShownNow())pairEndClosedOnHome();}}
```

## FILE: js/sparkRemoteJoining.js (829 lines in total)
### lines 131-153
```javascript
131:   function srjClockDrifted(){if(!srjClock.known)return false;const steady=srjSteadyNow();if(steady===null||!srjClock.steadyAt)return false;return Math.abs((Date.now()-srjClock.at)-(steady-srjClock.steadyAt))>SRJ_CLOCK_DRIFT_MS;}
132:   function srjClockNow(){if(srjClockDrifted()&&srjClockUser&&!srjClockMeasure&&!srjClockHeldOff())void srjServerNow(srjClockUser).catch(()=>{});return Date.now()+(srjClock.known?srjClock.offsetMs:0);}
133:   async function srjMeasureClock(user){
134:     srjClockTriedAt=srjSteadyNow()??Date.now();let measured=false;
135:     try{
136:       const sent=Date.now(),token=await user.getIdTokenResult(true),got=Date.now();
137:       const issued=Date.parse(String(token&&token.issuedAtTime||""));
138:       if(Number.isFinite(issued)&&issued>0&&got>=sent&&got-sent<30000){
139:         const server=issued+(issued%1000===0?500:0);
140:         srjClock={known:true,offsetMs:server-Math.round((sent+got)/2),at:got,steadyAt:srjSteadyNow()||0};measured=true;
141:       }
142:     }catch(_error){}
143:     srjClockFailed=!measured;
144:   }
145:   async function srjServerNow(user){
146:     if(user)srjClockUser=user;
147:     if(srjClock.known&&Math.abs(Date.now()-srjClock.at)<SRJ_CLOCK_REFRESH_MS&&!srjClockDrifted())return Date.now()+srjClock.offsetMs;
148:     if(!srjClockMeasure&&!srjClockHeldOff()&&user&&typeof user.getIdTokenResult==="function"){const run=srjMeasureClock(user);srjClockMeasure=run;run.finally(()=>{if(srjClockMeasure===run)srjClockMeasure=null;}).catch(()=>{});}
149:     // A write waits at most 8 s for the measure (Auth's own timeout is ~30 s and would end on the old offset anyway); a measure
150:     // that lands later still updates the offset for the writes after it.
151:     if(srjClockMeasure){const measure=srjClockMeasure.catch(()=>{});if(typeof root.setTimeout==="function"){let timer=null;await Promise.race([measure,new Promise(resolve=>{timer=root.setTimeout(resolve,SRJ_CLOCK_WAIT_MS);})]);try{root.clearTimeout?.(timer);}catch(_error){}}else await measure;}
152:     return Date.now()+(srjClock.known?srjClock.offsetMs:0);
153:   }
```
### lines 233-275
```javascript
233:   function srjWatchForJoin(sessionId,startedAt=Date.now(),generation=srjWaitGeneration){
234:     if(!root.document||typeof root.setTimeout!=="function"||!srjHostWaitingForJoin(sessionId))return false;
235:     if(srjJoinWatchTimer!==null){if(srjJoinWatchSessionId===sessionId)return false;if(typeof root.clearTimeout==="function")root.clearTimeout(srjJoinWatchTimer);}
236:     srjJoinWatchSessionId=sessionId;
237:     const timer=root.setTimeout(async()=>{
238:       if(srjJoinWatchTimer!==timer)return;
239:       srjJoinWatchTimer=null;srjJoinWatchSessionId=null;
240:       if(generation!==srjWaitGeneration||!srjHostWaitingForJoin(sessionId)){srjWatchJoinWait(sessionId,generation);return;}
241:       if(Date.now()-startedAt>SRJ_JOIN_WATCH_LIMIT_MS){srjPauseWait();srjWatchJoinWait(sessionId,-1);return;}
242:       const watched=srjWatchJoinWait(sessionId,generation),standDown=Date.now()-srjJoinCheckedAt<SRJ_WAIT_BACKSTOP_MS&&srjWatchHealthy(watched);
243:       if(!standDown&&!srjState.busy&&srjJoinWaking!==generation&&root.document.visibilityState!=="hidden"){
244:         await srjCheckForJoin(sessionId,generation);
245:       }
246:       if(generation===srjWaitGeneration&&srjWatchForJoin(sessionId,startedAt,generation))return;
247:       srjWatchJoinWait(sessionId,generation);
248:     },SRJ_JOIN_WATCH_MS);
249:     srjJoinWatchTimer=timer;
250:     srjWatchJoinWait(sessionId,generation);
251:     return true;
252:   }
253:   /* r100 B6 JOIN speed: one join check at a time for the same wait (a wake during a check runs one more right after it). A check
254:      of a retired wait (the page woke, a new window began) is never waited for: the new wait checks at once, as before. */
255:   let srjJoinCheck=null;
256:   function srjCheckForJoin(sessionId,generation){
257:     const running=srjJoinCheck;
258:     if(running&&running.generation===generation&&running.sessionId===sessionId){running.again=true;return running.promise;}
259:     const run={sessionId,generation,again:false,promise:null};srjJoinCheck=run;
260:     run.promise=(async()=>{try{do{run.again=false;await srjCheckForJoinOnce(sessionId,generation);}while(run.again&&srjJoinCheck===run&&generation===srjWaitGeneration&&!srjState.busy&&!srjState.waitRetry&&srjHostWaitingForJoin(sessionId));}finally{if(srjJoinCheck===run)srjJoinCheck=null;}})();
261:     return run.promise;
262:   }
263:   async function srjCheckForJoinOnce(sessionId,generation){
264:     /* r100 B6 JOIN speed: only a check that read the session lets the timed checks stand down (a failed read checks again on the next 4 s check) */
265:     let settled=false;
266:     try{
267:       root.CareerModeFirestoreBudget?.wantFresh?.();
268:       const context=await srjResolveContext();
269:       if(generation!==srjWaitGeneration||!srjPendingContextMatches(context)||!srjHostWaitingForJoin(sessionId))return;
270:       const result=await context.protocol.readSession(srjOperationOptions(context,sessionId));
271:       settled=Boolean(result&&result.ok===true);
272:       if(generation===srjWaitGeneration&&srjHostWaitingForJoin(sessionId)&&!srjState.busy&&result&&result.ok===true&&result.state!=="open")srjAcceptResult(result,context,"host",result.state==="active"?"The other manager joined. Private session is active with exactly the two paired rivalry accounts.":`Private session refreshed at revision ${result.revision}.`);
273:     }catch(_error){}
274:     finally{srjJoinCheckedAt=settled?Date.now():0;}
275:   }
```
### lines 416-429
```javascript
416:   function srjOfferWaitPath(generation){return srjOfferWaitRivalryId&&generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjHasNonterminalSession()&&root.document?.visibilityState!=="hidden"?`rivalries/${srjOfferWaitRivalryId}/sessionOffers/current`:null;}
417:   function srjWatchOfferWait(generation){const budget=srjBudget();if(!budget)return null;let path=null;try{path=srjOfferWaitPath(generation);}catch(_error){path=null;}try{budget.watchWaitPoint("remote-join-offer",path,()=>srjOfferWake(generation));}catch(_error){}return path;}
418:   function srjOfferWake(generation){
419:     if(generation!==srjWaitGeneration||srjState.busy||srjState.auto!=="waiting"||srjState.waitRetry||srjHasNonterminalSession())return;
420:     srjOfferWaking=generation;
421:     void srjCheckForOffer(generation).finally(()=>{if(srjOfferWaking===generation)srjOfferWaking=null;if(generation===srjWaitGeneration)srjWatchOfferWait(generation);});
422:   }
423:   function srjJoinWaitPath(sessionId){return srjHostWaitingForJoin(sessionId)&&!srjState.waitRetry&&srjState.rivalryId&&root.document?.visibilityState!=="hidden"?`rivalries/${srjState.rivalryId}/sessions/${sessionId}`:null;}
424:   function srjWatchJoinWait(sessionId,generation){const budget=srjBudget();if(!budget)return null;let path=null;try{path=generation===srjWaitGeneration?srjJoinWaitPath(sessionId):null;}catch(_error){path=null;}try{budget.watchWaitPoint("remote-join-session",path,()=>srjJoinWake(sessionId,generation));}catch(_error){}return path;}
425:   function srjJoinWake(sessionId,generation){
426:     if(generation!==srjWaitGeneration||srjState.busy||srjState.waitRetry||!srjHostWaitingForJoin(sessionId))return;
427:     srjJoinWaking=generation;
428:     void srjCheckForJoin(sessionId,generation).finally(()=>{if(srjJoinWaking===generation)srjJoinWaking=null;if(generation===srjWaitGeneration)srjWatchJoinWait(sessionId,generation);});
429:   }
```
### lines 504-565
```javascript
504:   function srjCheckForOffer(generation){
505:     const running=srjOfferCheck;
506:     if(running&&running.generation===generation){running.again=true;return running.promise;}
507:     const run={generation,again:false,promise:null};srjOfferCheck=run;
508:     run.promise=(async()=>{try{do{run.again=false;await srjCheckForOfferOnce(generation);}while(run.again&&srjOfferCheck===run&&generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession());}finally{if(srjOfferCheck===run)srjOfferCheck=null;}})();
509:     return run.promise;
510:   }
511:   async function srjCheckForOfferOnce(generation){
512:     /* r100 B6 JOIN speed: only a check that found nothing to do lets the timed checks stand down. A failed read, or an offer it
513:        could not join (another tab of this phone joined it a moment earlier), is checked again on the next 3 s check as before:
514:        the listener wakes only on a change, and none may come. */
515:     let settled=false;
516:     try{
517:       const context=await srjResolveContext(),offer=await srjReadOffer(context);
518:       if(generation===srjWaitGeneration&&offer&&offer.hostAccountId!==context.accountId&&offer.expiresAtEpochMs>srjClockNow()+SRJ_OFFER_MIN_LIFE_MS&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession()){
519:         const adopted=await srjAdopt(context,offer.sessionId,"peer",true,generation);
520:         if(adopted){settled=true;srjSetState({auto:null,waitRetry:false});return;}
521:       }else settled=true;
522:     }catch(_error){}
523:     finally{srjOfferCheckedAt=settled?Date.now():0;}
524:   }
525:   function srjWaitForOffer(startedAt=Date.now(),generation=srjWaitGeneration){
526:     srjStopOfferWait();
527:     if(typeof root.setTimeout!=="function")return;
528:     const timer=root.setTimeout(async()=>{
529:       if(srjOfferTimer!==timer)return;
530:       srjOfferTimer=null;
531:       if(generation!==srjWaitGeneration||srjHasNonterminalSession()||srjState.auto!=="waiting"){srjWatchOfferWait(generation);return;}
532:       if(Date.now()-startedAt>SRJ_OFFER_POLL_LIMIT_MS){srjPauseWait();srjWatchOfferWait(generation);return;}
533:       const watched=srjWatchOfferWait(generation),standDown=Date.now()-srjOfferCheckedAt<SRJ_WAIT_BACKSTOP_MS&&srjWatchHealthy(watched);
534:       if(!standDown&&!srjState.busy&&srjOfferWaking!==generation&&(!root.document||root.document.visibilityState!=="hidden"))await srjCheckForOffer(generation);
535:       if(generation===srjWaitGeneration&&!srjHasNonterminalSession()&&srjState.auto==="waiting")srjWaitForOffer(startedAt,generation);
536:       else srjWatchOfferWait(generation);
537:     },SRJ_OFFER_POLL_MS);
538:     srjOfferTimer=timer;
539:     srjWatchOfferWait(generation);
540:   }
541:   // JOB-1 F2: a wake or retry owns one immediate read and a new ten-minute window. Retired callbacks cannot re-arm it.
542:   // Codex #974: an offer publish retry whose own window ran out while asleep gets a fresh window too.
543:   function srjResumeWait(){
544:     if(srjResumePromise)return srjResumePromise;
545:     if(root.document?.visibilityState==="hidden"||srjState.busy||srjState.pendingAction||srjAutoPromise)return Promise.resolve(false);
546:     if(srjConnectReadPending)return srjAutoConnect();
547:     const sessionId=srjHostWaitingForJoin(srjState.sessionId)?srjState.sessionId:null;
548:     if(!sessionId&&(srjState.auto!=="waiting"||srjHasNonterminalSession()))return Promise.resolve(false);
549:     const generation=++srjWaitGeneration,startedAt=Date.now();
550:     srjStopOfferWait();
551:     if(srjJoinWatchTimer!==null&&typeof root.clearTimeout==="function")root.clearTimeout(srjJoinWatchTimer);
552:     srjJoinWatchTimer=null;srjJoinWatchSessionId=null;
553:     srjSetState({waitRetry:false});
554:     srjResumePromise=(async()=>{
555:       if(sessionId){
556:         await srjCheckForJoin(sessionId,generation);
557:         if(generation===srjWaitGeneration){srjWatchForJoin(sessionId,startedAt,generation);if(srjHostWaitingForJoin(sessionId)&&srjOfferConfirmed!==sessionId&&(!srjPublishRetry||Date.now()-srjPublishRetry.startedAt>SRJ_OFFER_POLL_LIMIT_MS)&&srjPermanentlyPaired())srjRetryOfferPublish(sessionId);}
558:       }else{
559:         await srjCheckForOffer(generation);
560:         if(generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjHasNonterminalSession())srjWaitForOffer(startedAt,generation);
561:       }
562:       return true;
563:     })().finally(()=>{srjResumePromise=null;});
564:     return srjResumePromise;
565:   }
```
### lines 795-796
```javascript
795:     // Phoenix F3 (Codex on #1617): whether serverNow/clockNow carry a measured server offset (false: the device clock alone).
796:     serverClockKnown:()=>srjClock.known===true,
```

## FILE: js/whichShowdownIsLive.js (38 lines in total)
### lines 1-38
```javascript
1: (function(root,factory){const api=factory(root);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CareerModeWhichShowdownIsLive=api;})(typeof globalThis!=="undefined"?globalThis:this,function(root){"use strict";
2: // r79: the one answer to "what does START do on this device?". decide() is pure; read() only gathers what the identity sidecar
3: // (syncPair, the same pair-link read as today; the memoised partner record and JOIN note), the remembered pair and the local
4: // Save Library already know. No new reads.
5: // Actions: continue (live game: open it) · resume-waiting (Daniel's code is out, or his seasons were chosen but no code yet) ·
6: // close-then-new (Daniel: this device's Showdown has ENDED but was never CLOSED; Nik's call 2026-10-17: close it through the
7: // final-screen terminal close, then choose seasons) · new (Daniel: choose seasons) · join (Nik: JOIN, a note's rivalry when one is known) · wait-for-daniel (Nik: an active partner, no unexpired note) ·
8: // pair-first (the connection itself needs attention first: no player, unreadable pair, recovery, stale code, link retry) ·
9: // pair-again (r79 PR4: partner unpaired).
10: // One device never decides the other's action: Nik never gets new or resume-waiting, Daniel never gets join.
11: const ACTIONS=Object.freeze(["continue","close-then-new","resume-waiting","new","join","wait-for-daniel","pair-first","pair-again"]),SEASONS=Object.freeze({1:1,3:3,5:5,a:10}),ROLE_BY_MANAGER=Object.freeze({daniel:"playerOne",nik:"playerTwo"});
12: const wslSave=v=>typeof v==="string"&&/^save_[0-9a-f]{24}$/.test(v);
13: const rid=v=>typeof v==="string"&&/^pair_[0-9a-f]{64}$/.test(v)?v:null;
14: function wslSeasonsOf(rivalryId){const id=rid(rivalryId);return id?SEASONS[id.charAt(5)]||null:null;}
15: function wslOut(action,rivalryId=null,totalSeasons=null,reason=action){return Object.freeze({action,rivalryId:rid(rivalryId),totalSeasons:[1,3,5,10].includes(Number(totalSeasons))?Number(totalSeasons):null,reason});}
16: function wslDecide(inputs={}){const role=inputs&&inputs.role,pair=inputs&&inputs.pair,shell=inputs&&inputs.shell||{},note=inputs&&inputs.note;
17:   if(role!=="playerOne"&&role!=="playerTwo")return wslOut("pair-first",null,null,"no-player");
18:   if(!pair||pair.initialized!==true||["idle","unavailable","signed-out"].includes(pair.status))return wslOut("pair-first",null,null,"pair-unknown");
19:   if(pair.status==="pair-link-retry")return wslOut("pair-first",pair.rivalryId,wslSeasonsOf(pair.rivalryId),"link-retry");
20:   const live=rid(pair.rivalryId);
21:   if(live&&pair.connectionState==="active"){if(pair.managerRole&&pair.managerRole!==role)return wslOut("pair-first",live,wslSeasonsOf(live),"identity-mismatch");if(pair.status==="paired"&&role==="playerOne"&&(inputs.ended===true||shell.completed===true&&wslSave(shell.saveId)&&shell.saveId===pair.providerSaveId))return wslOut("close-then-new",live,wslSeasonsOf(live),"ended-not-closed");return pair.status==="paired"?wslOut("continue",live,wslSeasonsOf(live)):wslOut("pair-first",live,wslSeasonsOf(live),"recovery");}
22:   if(live&&pair.connectionState==="pending-pair"){if(pair.managerRole==="playerOne"&&role==="playerOne"){/* r87 F4-02: Nik unpaired, so this code is dead: PAIR AGAIN closes it */if(inputs.partnerSide==="unpaired")return wslOut("pair-again",live,wslSeasonsOf(live),"partner-unpaired");return wslOut("resume-waiting",live,wslSeasonsOf(live));}return wslOut("pair-first",live,wslSeasonsOf(live),pair.managerRole==="playerTwo"?"stale-join":"identity-mismatch");}
23:   if(inputs.partnerSide==="unpaired")return wslOut("pair-again");
24:   // r79 PR3: Daniel's JOIN note counts only while unexpired and not the Showdown this account already joined or closed.
25:   if(role==="playerTwo"){const n=note&&rid(note.rivalryId)&&Number(note.expiresAtEpochMs)>Number(inputs.nowEpochMs)&&note.rivalryId!==pair.closedRivalryId&&note.rivalryId!==pair.rivalryId?note:null;if(n)return wslOut("join",n.rivalryId,n.totalSeasons||wslSeasonsOf(n.rivalryId),"note");return inputs.noteChecked===true?wslOut("wait-for-daniel"):wslOut("join",null,null,"paste-code");}
26:   // Daniel, nothing live: seasons already chosen on this browser (START tapped, no code yet) resume instead of a second shell,
27:   // unless THAT shell belonged to a Showdown that has since closed. A closed rivalry only counts against the save it was bound to
28:   // (PR #901 P1): an older closed Showdown must not turn a fresh, code-less shell into "new" and a second shell.
29:   const closedHere=Boolean(rid(pair.closedRivalryId)&&wslSave(pair.closedProviderSaveId)&&pair.closedProviderSaveId===shell.saveId);
30:   if(shell.pending===true&&shell.untouched===true&&[1,3,5,10].includes(Number(shell.totalSeasons))&&!closedHere)return wslOut("resume-waiting",null,shell.totalSeasons,"shell-without-code");
31:   return wslOut("new");}
32: function wslCachedShell(r=root){try{const runtime=r.CareerModeSaveLibraryRuntime;if(!runtime||typeof runtime.isReady!=="function"||runtime.isReady()!==true)return{pending:false};const lib=runtime.getLibrarySnapshot?.(),s=lib&&Array.isArray(lib.saves)?lib.saves.find(e=>e&&e.saveId===lib.activeSaveId)?.showdown:null;if(!s)return{pending:false};const saveId=wslSave(lib.activeSaveId)?lib.activeSaveId:null,completed=s.status==="Completed"||(Array.isArray(s.rounds)&&[1,3,5,10].includes(Number(s.totalRounds))&&s.rounds.length>=Number(s.totalRounds)),pending=s.sharedJourney?.mode==="shared"&&s.sharedJourney?.setupPending===true,untouched=!s.selectedLeague&&!s.clubs?.playerOne&&!s.clubs?.playerTwo&&!(Array.isArray(s.rounds)&&s.rounds.length);return{pending,untouched,totalSeasons:Number(s.totalRounds)||null,saveId,completed};}catch(_){return{pending:false};}}
33: // Ended: a shared Showdown's local save stays "Created" (the seasons live in the shared modules), so "ended" is what this page's
34: // own final reconciliation / terminal close already hold for the live rivalry. No read is made for it.
35: function wslEnded(r,id){if(!rid(id))return false;try{const t=r.CareerModeProductionSharedTerminalClose?.getState?.(),f=r.CareerModeProductionSharedFinalReconciliation?.getState?.();return Boolean(t&&t.rivalryId===id&&["READY","RECOVERY_PENDING","BLOCKED","CLOSED"].includes(t.phase)||f&&f.rivalryId===id&&f.phase==="FINAL_SEASON_RECONCILED");}catch(_){return false;}}
36: async function wslRead(r=root,options={}){await r.CareerModeSharedJourneyReady?.();// r90: Terminal Close's state decides "ended" (js/ssjr.js may load it after Home)
37: const identity=r.CareerModeOnlinePlayerIdentity,id=identity?.getState?.(),role=id&&id.status==="ready"?ROLE_BY_MANAGER[id.managerId]||null:null;let pair=options.pair||null;if(!pair&&role&&typeof identity.syncPair==="function"){const first=await identity.syncPair();pair=!first||first.status==="unavailable"?await identity.syncPair():first;}const j=role==="playerTwo"&&r.CareerModePersistentNikDanielPair?.getJoinNoteState?.()||null;return Object.freeze({...wslDecide({role,pair,shell:wslCachedShell(r),ended:wslEnded(r,pair&&pair.rivalryId),note:j&&j.note,noteChecked:Boolean(j&&j.checked&&j.partnerActive),partnerSide:r.CareerModePersistentNikDanielPair?.getPartnerSideState?.()?.status,nowEpochMs:Date.now()}),pair:pair||null});}
38: return Object.freeze({contractVersion:1,actions:ACTIONS,decide:wslDecide,read:wslRead,cachedShell:wslCachedShell,seasonsOf:wslSeasonsOf});});
```

## FILE: js/sparkConnectedAccount.js (292 lines in total)
### lines 154-208
```javascript
154:   async function sparkConnectedInitialize(options={}){
155:     if(sparkConnectedInitializePromise)return sparkConnectedInitializePromise;
156:     if(sparkConnectedState.initialized&&sparkConnectedServices)return sparkConnectedState;
157:     sparkConnectedInitializePromise=(async()=>{
158:       sparkConnectedSetState({status:"connecting",busy:true,message:"Checking private account availability…"});
159:       const runtime=options.runtime||root.CareerModeProductionFirebaseRuntime;
160:       if(!runtime||typeof runtime.ensureAccountServices!=="function")return sparkConnectedSetState({status:"runtime-unavailable",initialized:true,busy:false,message:sparkConnectedLocalModeMessage("Connected account services are unavailable.")});
161:       const resolved=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices(options.runtimeOptions||{}));
162:       if(!resolved||resolved.ok!==true)return sparkConnectedSetState({status:"runtime-unavailable",initialized:true,busy:false,message:sparkConnectedLocalModeMessage("Connected account services are unavailable.")});
163:       sparkConnectedServices=resolved;
164:       const authSdk=sparkConnectedServices.authSdk;
165:       /* r100 W4 (Nik 2026-11-24 13:31 UTC, "The phone remembers sign in"): Firebase Auth keeps the sign-in on this device with the
166:          SDK's own remembered persistence, chosen by js/productionFirebaseRuntime.js (rememberedPersistence). Firebase keeps its
167:          own key; game code never stores it. SIGN OUT ends it on this device (signOut clears the remembered user). Popup
168:          only, no extra scopes, Firestore memory-only: unchanged. A policy that cannot be set fails closed as before. */
169:       const rememberedPersistence=authSdk?.rememberedPersistence;
170:       if(!authSdk||typeof authSdk.setPersistence!=="function"||!rememberedPersistence)return sparkConnectedSetState({status:"persistence-policy-unavailable",initialized:true,busy:false,message:sparkConnectedLocalModeMessage("Required sign-in policy is unavailable.")});
171:       try{await authSdk.setPersistence(sparkConnectedServices.auth,rememberedPersistence);}catch(_error){return sparkConnectedSetState({status:"persistence-policy-failed",initialized:true,busy:false,message:sparkConnectedLocalModeMessage("Sign-in could not be prepared.")});}
172:       await sparkConnectedLoadBootstrapScript();
173:       if(!sparkConnectedAuthUnsubscribe){
174:         sparkConnectedAuthUnsubscribe=authSdk.onAuthStateChanged(sparkConnectedServices.auth,user=>{void sparkConnectedActivateUser(user);},()=>sparkConnectedSetState({status:"auth-state-error",initialized:true,busy:false,connected:false,message:sparkConnectedLocalModeMessage("Authentication state could not be read.")}));
175:       }
176:       if(sparkConnectedServices.auth.currentUser)return sparkConnectedActivateUser(sparkConnectedServices.auth.currentUser);
177:       return sparkConnectedSetState({status:"signed-out",initialized:true,signedIn:false,connected:false,busy:false,accountId:null,displayName:null,email:null,accountStatus:null,message:"Sign in with Google only when you want private connected features. Local play stays available without an account."});
178:     })().finally(()=>{sparkConnectedInitializePromise=null;});
179:     return sparkConnectedInitializePromise;
180:   }
181: 
182:   async function sparkConnectedSignIn(){
183:     await sparkConnectedInitialize();
184:     if(!sparkConnectedServices||["runtime-unavailable","persistence-policy-unavailable","persistence-policy-failed"].includes(sparkConnectedState.status))return sparkConnectedState;
185:     sparkConnectedSetState({status:"signing-in",busy:true,message:"Opening Google sign-in…"});
186:     try{
187:       const provider=new sparkConnectedServices.authSdk.GoogleAuthProvider();
188:       const result=await sparkConnectedServices.authSdk.signInWithPopup(sparkConnectedServices.auth,provider);
189:       if(!result||!result.user)return sparkConnectedSetState({status:"sign-in-failed",busy:false,connected:false,message:sparkConnectedLocalModeMessage("Google sign-in did not return an authenticated account.")});
190:       return sparkConnectedActivateUser(result.user);
191:     }catch(error){
192:       const code=error&&typeof error.code==="string"?error.code:"auth/unknown";
193:       const cancelled=code==="auth/popup-closed-by-user"||code==="auth/cancelled-popup-request";
194:       return sparkConnectedSetState({status:cancelled?"sign-in-cancelled":"sign-in-failed",busy:false,connected:false,message:cancelled?"Google sign-in was cancelled.":sparkConnectedLocalModeMessage("Google sign-in could not be completed.")});
195:     }
196:   }
197: 
198:   async function sparkConnectedSignOut(){
199:     await sparkConnectedInitialize();
200:     if(!sparkConnectedServices)return sparkConnectedState;
201:     sparkConnectedSetState({status:"signing-out",busy:true,message:"Signing out…"});
202:     try{
203:       await sparkConnectedServices.authSdk.signOut(sparkConnectedServices.auth);
204:       return sparkConnectedSetState({status:"signed-out",initialized:true,signedIn:false,connected:false,busy:false,accountId:null,displayName:null,email:null,accountStatus:null,message:"Signed out. Your Showdowns are not deleted."});
205:     }catch(_error){
206:       return sparkConnectedSetState({status:"sign-out-failed",busy:false,message:sparkConnectedLocalModeMessage("Sign-out could not be completed.")});
207:     }
208:   }
```

## FILE: js/productionFirebaseRuntime.js (353 lines in total)
### lines 203-262
```javascript
203:   async function ensureSparkAccountServices(options={}){
204:     if(accountServices)return accountServices;
205:     if(accountServicesPromise)return accountServicesPromise;
206:     accountServicesPromise=(async()=>{
207:       const contextCode=classifyRuntimeContext(options.context||getRuntimeContext());
208:       if(contextCode!=="eligible")return Object.freeze({ok:false,code:contextCode});
209: 
210:       if(!productionApp){
211:         const base=await initializeProductionFirebaseRuntime(options.baseRuntimeOptions||options);
212:         if(!base||base.connected!==true||!productionApp){
213:           return Object.freeze({ok:false,code:base&&base.status?base.status:"firebase-runtime-unavailable"});
214:         }
215:       }
216: 
217:       try{
218:         const sdk=options.accountSdk||await loadAccountFirebaseSdk(options.importImpl);
219:         for(const name of ["getAuth","GoogleAuthProvider","signInWithPopup","signOut","onAuthStateChanged","setPersistence","initializeFirestore","memoryLocalCache","serverTimestamp","doc","runTransaction"]){
220:           if(typeof sdk[name]!=="function")throw new Error(`Firebase account SDK method unavailable: ${name}`);
221:         }
222:         if(!sdk.indexedDBLocalPersistence||!sdk.browserLocalPersistence)throw new Error("Firebase remembered sign-in persistence is unavailable.");
223:         if(!sdk.Timestamp)throw new Error("Firebase Timestamp support is unavailable.");
224:         const auth=sdk.getAuth(productionApp);
225:         const firestore=sdk.initializeFirestore(productionApp,{localCache:sdk.memoryLocalCache()});
226:         accountServices=Object.freeze({
227:           ok:true,
228:           auth,
229:           firestore,
230:           authSdk:Object.freeze({
231:             GoogleAuthProvider:sdk.GoogleAuthProvider,
232:             signInWithPopup:sdk.signInWithPopup,
233:             signOut:sdk.signOut,
234:             onAuthStateChanged:sdk.onAuthStateChanged,
235:             setPersistence:sdk.setPersistence,
236:             /* r100 W4: sign-in is remembered on this device with the SDK's own persistence: IndexedDB, or the browser's local
237:                storage only where there is no IndexedDB. js/sparkConnectedAccount.js sets it (and fails closed if it cannot). */
238:             rememberedPersistence:typeof root.indexedDB?.open==="function"?sdk.indexedDBLocalPersistence:sdk.browserLocalPersistence
239:           }),
240:           firestoreSdk:Object.freeze({Timestamp:sdk.Timestamp,serverTimestamp:sdk.serverTimestamp,doc:sdk.doc,runTransaction:sdk.runTransaction}),
241:           billingRequired:false,
242:           blazeRequired:false,
243:           cloudRunRequired:false,
244:           cloudFunctionsRequired:false,
245:           persistentFirestoreCache:false,
246:           authPersistence:"remembered-on-device",
247:           provider:"google",
248:           signInFlow:"popup",
249:           additionalGoogleScopes:0,
250:           writeScope:BROWSER_FIRESTORE_WRITE_SCOPE
251:         });
252:         setRuntimeState({...runtimeState,authInitialized:true,firestoreInitialized:true,persistentFirestoreCache:false,authPersistence:"remembered-on-device",browserFirestoreWrites:BROWSER_FIRESTORE_WRITE_SCOPE});
253:         return accountServices;
254:       }catch(error){
255:         if(root.console&&typeof root.console.warn==="function"){
256:           root.console.warn("[Career Mode Showdown] Optional connected account services are unavailable; local mode remains active.",error);
257:         }
258:         return Object.freeze({ok:false,code:"spark-account-services-unavailable"});
259:       }
260:     })().finally(()=>{accountServicesPromise=null;});
261:     return accountServicesPromise;
262:   }
```

## FILE: js/sparkStandardAuthPrivateSession.js (65 lines in total)
### lines 1-65
```javascript
1: (function(root,factory){
2:   const base=typeof module!=="undefined"&&module.exports
3:     ?require("./sparkPrivateSession.js")
4:     :root.CareerModeSparkPrivateSession;
5:   const api=factory(base);
6:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
7:   else root.CareerModeSparkStandardAuthPrivateSession=api;
8: })(typeof globalThis!=="undefined"?globalThis:this,function(base){
9:   "use strict";
10: 
11:   if(!base||typeof base.openSession!=="function"||!base.standardAuthDeviceMetadataMode){
12:     throw new Error("The private-session protocol dependency is unavailable.");
13:   }
14: 
15:   const DEVICE_AUTHORITY_MODE=base.standardAuthDeviceMetadataMode;
16: 
17:   function standardAuthOptions(options={}){
18:     return {...options,deviceAuthorityMode:DEVICE_AUTHORITY_MODE};
19:   }
20: 
21:   const api={
22:     contractVersion:1,
23:     feature:"stage5c-zero-billing-standard-auth-session-adapter",
24:     protocolState:"candidate-emulator-boundary",
25:     providerIdentity:"standard-firebase-request-auth-uid",
26:     productionAuthProviderPolicy:"existing-google-popup-only",
27:     authPersistence:"remembered-on-device",
28:     additionalOAuthScopes:false,
29:     customTokenRequired:false,
30:     customDeviceClaimsRequired:false,
31:     deviceAuthority:"account-owned-registered-device-mutation-metadata",
32:     deviceProviderBound:false,
33:     deviceCryptographicIdentity:false,
34:     memoryOnly:true,
35:     persistentFirestoreCache:false,
36:     localFirstFallback:true,
37:     quotaFailureMode:"fail-closed-local-play-remains-available",
38:     billingRequired:false,
39:     billingUpgradeAllowed:false,
40:     publicDiscovery:false,
41:     collectionListing:false,
42:     exactlyTwoAccounts:true,
43:     productionRulesPublished:false,
44:     hostJoinUxExposed:false,
45:     gameplayMutation:false,
46:     canonicalStorageMutation:false,
47:     candidateCInvolved:false,
48:     exactCapabilityBits:base.exactCapabilityBits,
49:     sessionStates:base.sessionStates,
50:     generateSessionId:base.generateSessionId,
51:     normalizeSessionId:base.normalizeSessionId,
52:     normalizeRivalryId:base.normalizeRivalryId,
53:     buildEnvelope:base.buildEnvelope,
54:     verifySession:base.verifySession,
55:     openSession:options=>base.openSession(standardAuthOptions(options)),
56:     joinSession:options=>base.joinSession(standardAuthOptions(options)),
57:     readSession:options=>base.readSession(standardAuthOptions(options)),
58:     revokeSession:options=>base.revokeSession(standardAuthOptions(options)),
59:     expireSession:options=>base.expireSession(standardAuthOptions(options)),
60:     closeSession:options=>base.closeSession(standardAuthOptions(options))
61:   };
62: 
63:   Object.freeze(api.sessionStates);
64:   return Object.freeze(api);
65: });
```

## FILE: firestore.persistent-pair-production.fragment.rules (672 lines in total)
### lines 1-672
```
1: // r41 production redeploy: authority unchanged; adversarial role-switch fixture corrected.
2: // CMS_PERSISTENT_PAIR_FUNCTIONS_BEGIN
3:     function cmsPersistentPairManagerValid(role, managerId) {
4:       return (role == 'playerOne' && managerId == 'daniel')
5:         || (role == 'playerTwo' && managerId == 'nik');
6:     }
7: 
8:     function cmsPersistentPairRivalryMembership(accountId, rivalryId, role) {
9:       let rivalry = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId));
10:       let data = rivalry.data.data;
11:       return rivalryId is string
12:         && rivalryId.matches('^pair_[0-9a-f]{64}$')
13:         && rivalry.data.objectType == 'rivalry'
14:         && rivalry.data.objectId == rivalryId
15:         && rivalry.data.lifecycleState == 'live'
16:         && (data.connectionState == 'pending-pair' || data.connectionState == 'active')
17:         && data.managerSlots is list
18:         && data.managerSlots.size() == 2
19:         && (
20:           (
21:             data.managerSlots[0].slotId == role
22:             && data.managerSlots[0].accountId == accountId
23:             && data.managerSlots[0].entitlementState == 'active'
24:           )
25:           ||
26:           (
27:             data.managerSlots[1].slotId == role
28:             && data.managerSlots[1].accountId == accountId
29:             && data.managerSlots[1].entitlementState == 'active'
30:           )
31:         );
32:     }
33: 
34:     function cmsPersistentPairCreationWitnessValid(rivalryId) {
35:       let pair = getAfter(/databases/$(database)/documents/accounts/$(request.auth.uid)/pairLinks/current);
36:       let pairData = pair.data.data;
37:       return pair.data.objectType == 'pairLink'
38:         && pair.data.objectId == 'current'
39:         && pair.data.lifecycleState == 'live'
40:         && pair.data.updatedByAccountId == request.auth.uid
41:         && pairData.rivalryId == rivalryId
42:         && cmsPersistentPairManagerValid(pairData.managerRole, pairData.managerId);
43:     }
44: 
45:     function cmsPersistentPairRedemptionWitnessValid(rivalryId, role) {
46:       let pairData = getAfter(/databases/$(database)/documents/accounts/$(request.auth.uid)/pairLinks/current).data.data;
47:       return pairData.rivalryId == rivalryId
48:         && pairData.managerRole == role
49:         && cmsPersistentPairManagerValid(role, pairData.managerId);
50:     }
51: 
52:     function cmsPersistentPairDataValid(accountId, pairData) {
53:       return pairData.keys().hasOnly([
54:           'rivalryId',
55:           'managerRole',
56:           'managerId',
57:           'linkedAt',
58:           'lastConfirmedAt'
59:         ])
60:         && pairData.rivalryId is string
61:         && pairData.rivalryId.matches('^pair_[0-9a-f]{64}$')
62:         && cmsPersistentPairManagerValid(pairData.managerRole, pairData.managerId)
63:         && pairData.linkedAt is timestamp
64:         && pairData.lastConfirmedAt is timestamp
65:         && pairData.lastConfirmedAt >= pairData.linkedAt
66:         && cmsPersistentPairRivalryMembership(accountId, pairData.rivalryId, pairData.managerRole);
67:     }
68: 
69:     function cmsPersistentPairCanReplace(before, after) {
70:       let priorRivalry = get(/databases/$(database)/documents/rivalries/$(before.data.rivalryId));
71:       let priorInvite = get(/databases/$(database)/documents/rivalries/$(before.data.rivalryId)/invites/$(before.data.rivalryId));
72:       let sameManager = after.data.managerRole == before.data.managerRole
73:         && after.data.managerId == before.data.managerId;
74:       return (
75:           after.data.rivalryId == before.data.rivalryId
76:           && sameManager
77:         )
78:         || (
79:           priorRivalry.data.objectType == 'rivalry'
80:           && priorRivalry.data.data.connectionState == 'closed'
81:         )
82:         || (
83:           sameManager
84:           && priorRivalry.data.objectType == 'rivalry'
85:           && priorRivalry.data.data.connectionState == 'pending-pair'
86:           && priorInvite.data.objectType == 'invite'
87:           && (
88:             priorInvite.data.data.state != 'open'
89:             || priorInvite.data.data.expiresAt <= request.time
90:           )
91:         );
92:     }
93: 
94:     function cmsPersistentPairAbandonActorValid(before, rivalryId) {
95:       let pair = get(/databases/$(database)/documents/accounts/$(request.auth.uid)/pairLinks/current);
96:       let pairData = pair.data.data;
97:       let slots = before.data.managerSlots;
98:       return pair.data.objectType == 'pairLink'
99:         && pair.data.objectId == 'current'
100:         && pair.data.lifecycleState == 'live'
101:         && pairData.rivalryId == rivalryId
102:         && cmsPersistentPairManagerValid(pairData.managerRole, pairData.managerId)
103:         && slots is list
104:         && slots.size() == 2
105:         && (
106:           (
107:             slots[0].slotId == pairData.managerRole
108:             && slots[0].accountId == request.auth.uid
109:             && slots[0].entitlementState == 'active'
110:           )
111:           ||
112:           (
113:             slots[1].slotId == pairData.managerRole
114:             && slots[1].accountId == request.auth.uid
115:             && slots[1].entitlementState == 'active'
116:           )
117:         );
118:     }
119: 
120:     function cmsPersistentPairAbandonValid(rivalryId) {
121:       let before = resource.data;
122:       let after = request.resource.data;
123:       return signedIn()
124:         && rivalryId is string
125:         && rivalryId.matches('^pair_[0-9a-f]{64}$')
126:         && before.objectType == 'rivalry'
127:         && before.objectId == rivalryId
128:         && before.lifecycleState == 'live'
129:         && (before.data.connectionState == 'pending-pair' || before.data.connectionState == 'active')
130:         // r89 Sacked (Codex C3 + re-check): a Showdown whose last accepted season has a sacking has finished. It closes only
131:         // through the proven Terminal Close (completed, sacked), never as Ended early, whether or not Terminal Progress has
132:         // recorded that season yet. Checked early, so a refusal stays far from the 1,000-expression limit. An active Showdown's END names the accepted seasons (seasonsPlayed = k): commit k is
133:         // ACKNOWLEDGED with nobody sacked (k = 0: none), and commit k + 1 is not ACKNOWLEDGED, so k is exactly the accepted
134:         // prefix. Two lookups on this rare write; the season writes are untouched.
135:         && (!('terminalProgress' in before.data) || !('sacked' in before.data.terminalProgress))
136:         && (before.data.connectionState == 'pending-pair'
137:           || (after.data.get('endedEarly', null) is map
138:             && after.data.endedEarly.get('seasonsPlayed', null) is int
139:             && (after.data.endedEarly.seasonsPlayed == 0
140:               || (get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.data.endedEarly.seasonsPlayed))).data.phase == 'ACKNOWLEDGED'
141:                 && !('sacked' in get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.data.endedEarly.seasonsPlayed))).data.results.playerOne)
142:                 && !('sacked' in get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.data.endedEarly.seasonsPlayed))).data.results.playerTwo)))
143:             && (!exists(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.data.endedEarly.seasonsPlayed + 1)))
144:               || get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.data.endedEarly.seasonsPlayed + 1))).data.phase != 'ACKNOWLEDGED')))
145:         && activeDevice(after.updatedByDeviceId)
146:         && validCasEnvelope(before, after, 'rivalry', rivalryId)
147:         && after.updatedByAccountId == request.auth.uid
148:         && cmsPersistentPairAbandonActorValid(before, rivalryId)
149:         && before.data.authorizedAccountIds is list
150:         && request.auth.uid in before.data.authorizedAccountIds
151:         && after.data.connectionState == 'closed'
152:         && after.data.diff(before.data).affectedKeys().hasOnly(['connectionState', 'endedEarly'])
153:         && (!('endedEarly' in after.data) || cmsPersistentPairEndedEarlyValid(after.data.endedEarly));
154:     }
155: 
156:     // r80 END SHOWDOWN: the abandon write may carry the ended-early mark. seasonsPlayed is the
157:     // number of finished seasons (0..10), or null when the count could not be read.
158:     function cmsPersistentPairEndedEarlyValid(mark) {
159:       return mark is map
160:         && mark.keys().hasOnly(['seasonsPlayed'])
161:         && mark.keys().hasAll(['seasonsPlayed'])
162:         && (
163:           mark.seasonsPlayed == null
164:           || (mark.seasonsPlayed is int && mark.seasonsPlayed >= 0 && mark.seasonsPlayed <= 10)
165:         );
166:     }
167: 
168:     function cmsPersistentPairCreateValid(accountId, pairId) {
169:       let root = request.resource.data;
170:       return activeDevice(root.updatedByDeviceId)
171:         && request.auth.uid == accountId
172:         && pairId == 'current'
173:         && validCreateEnvelope(root, 'pairLink', pairId)
174:         && root.updatedByAccountId == accountId
175:         && cmsPersistentPairDataValid(accountId, root.data)
176:         && (!cmsCareerIndexEnforced() || cmsCareerIndexPairLinkCoupled(accountId, root.data.rivalryId));
177:     }
178: 
179:     function cmsPersistentPairUpdateValid(accountId, pairId) {
180:       let before = resource.data;
181:       let after = request.resource.data;
182:       return activeDevice(after.updatedByDeviceId)
183:         && request.auth.uid == accountId
184:         && pairId == 'current'
185:         && validCasEnvelope(before, after, 'pairLink', pairId)
186:         && after.updatedByAccountId == accountId
187:         && cmsPersistentPairDataValid(accountId, after.data)
188:         && after.data.linkedAt == before.data.linkedAt
189:         && cmsPersistentPairCanReplace(before, after)
190:         && (!cmsCareerIndexEnforced() || cmsCareerIndexPairLinkCoupled(accountId, after.data.rivalryId));
191:     }
192:     // CMS_CAREER_INDEX (D1, JOB-07): own-account, append-only, forward-only career index.
193:     function cmsCareerIndexPageCapacity() {
194:       return 500;
195:     }
196: 
197:     // Phase A admits legacy clients. Enable only after both managers receive the new shell.
198:     function cmsCareerIndexEnforced() {
199:       return false;
200:     }
201: 
202:     function cmsCareerIndexRecordsNewRivalry(accountId, rivalryId) {
203:       let ids = getAfter(/databases/$(database)/documents/accounts/$(accountId)/careerIndex/current).data.data.rivalryIds;
204:       return ids is list
205:         && ids.size() >= 1
206:         && ids[ids.size() - 1] == rivalryId;
207:     }
208: 
209:     // Pair-link coupling (first creation AND replacement): when this commit makes the account a member of
210:     // the linked rivalry (creation by Daniel, redemption by Nik), the same commit must end the account's
211:     // career index with that rivalry. A link to a rivalry the account already belonged to before this
212:     // commit (reconfirm, Continue, recovery of a pre-deployment link) needs no index write and can never
213:     // add one.
214:     function cmsCareerIndexPairLinkCoupled(accountId, rivalryId) {
215:       let rivalryPath = /databases/$(database)/documents/rivalries/$(rivalryId);
216:       return (exists(rivalryPath) && accountId in get(rivalryPath).data.data.authorizedAccountIds)
217:         || cmsCareerIndexRecordsNewRivalry(accountId, rivalryId);
218:     }
219: 
220:     function cmsCareerIndexHeadDataValid(data) {
221:       return data.keys().hasOnly(['rivalryIds', 'sealedPageCount'])
222:         && data.keys().hasAll(['rivalryIds', 'sealedPageCount'])
223:         && data.rivalryIds is list
224:         && data.rivalryIds.size() >= 1
225:         && data.rivalryIds.size() <= cmsCareerIndexPageCapacity()
226:         && data.sealedPageCount is int
227:         && data.sealedPageCount >= 0;
228:     }
229: 
230:     function cmsCareerIndexCreationEligible(accountId, rivalryId) {
231:       let after = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
232:       return !exists(/databases/$(database)/documents/rivalries/$(rivalryId))
233:         && after.connectionState == 'pending-pair'
234:         && after.createdByAccountId == accountId
235:         && after.authorizedAccountIds == [accountId];
236:     }
237: 
238:     function cmsCareerIndexRedemptionEligible(accountId, rivalryId) {
239:       let before = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
240:       let after = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
241:       return before.connectionState == 'pending-pair'
242:         && after.connectionState == 'active'
243:         && before.authorizedAccountIds.size() == 1
244:         && !(accountId in before.authorizedAccountIds)
245:         && after.authorizedAccountIds == [before.createdByAccountId, accountId]
246:         && rivalryId in get(/databases/$(database)/documents/accounts/$(before.createdByAccountId)/careerIndex/current).data.data.rivalryIds;
247:     }
248: 
249:     function cmsCareerIndexAppendEligible(accountId, rivalryId) {
250:       let pair = getAfter(/databases/$(database)/documents/accounts/$(accountId)/pairLinks/current);
251:       return rivalryId is string
252:         && rivalryId.matches('^pair_[0-9a-f]{64}$')
253:         && pair != null
254:         && pair.data is map
255:         && pair.data.data is map
256:         && pair.data.data.rivalryId == rivalryId
257:         && cmsPersistentPairManagerValid(pair.data.data.managerRole, pair.data.data.managerId)
258:         && cmsPersistentPairRivalryMembership(accountId, rivalryId, pair.data.data.managerRole)
259:         && (
260:           cmsCareerIndexCreationEligible(accountId, rivalryId)
261:           || (
262:             exists(/databases/$(database)/documents/rivalries/$(rivalryId))
263:             && cmsCareerIndexRedemptionEligible(accountId, rivalryId)
264:           )
265:         );
266:     }
267: 
268:     function cmsCareerIndexPageSealedFrom(accountId, pageNumber, ids) {
269:       let page = getAfter(/databases/$(database)/documents/accounts/$(accountId)/careerIndex/$('page_' + string(pageNumber))).data;
270:       return page.objectType == 'careerIndexPage'
271:         && page.data.pageNumber == pageNumber
272:         && page.data.rivalryIds == ids;
273:     }
274: 
275:     function cmsCareerIndexHeadCreateValid(accountId) {
276:       let root = request.resource.data;
277:       return signedIn()
278:         && request.auth.uid == accountId
279:         && activeDevice(root.updatedByDeviceId)
280:         && validCreateEnvelope(root, 'careerIndex', 'current')
281:         && root.updatedByAccountId == accountId
282:         && cmsCareerIndexHeadDataValid(root.data)
283:         && root.data.sealedPageCount == 0
284:         && root.data.rivalryIds.size() == 1
285:         && cmsCareerIndexAppendEligible(accountId, root.data.rivalryIds[0]);
286:     }
287: 
288:     function cmsCareerIndexHeadUpdateValid(accountId) {
289:       let before = resource.data;
290:       let after = request.resource.data;
291:       let prior = before.data.rivalryIds;
292:       let next = after.data.rivalryIds;
293:       return signedIn()
294:         && request.auth.uid == accountId
295:         && activeDevice(after.updatedByDeviceId)
296:         && validCasEnvelope(before, after, 'careerIndex', 'current')
297:         && after.updatedByAccountId == accountId
298:         && cmsCareerIndexHeadDataValid(after.data)
299:         && (
300:           (
301:             prior.size() < cmsCareerIndexPageCapacity()
302:             && after.data.sealedPageCount == before.data.sealedPageCount
303:             && next.size() == prior.size() + 1
304:             && next[0:prior.size()] == prior
305:             && !(next[prior.size()] in prior)
306:             && cmsCareerIndexAppendEligible(accountId, next[prior.size()])
307:           )
308:           ||
309:           (
310:             prior.size() == cmsCareerIndexPageCapacity()
311:             && after.data.sealedPageCount == before.data.sealedPageCount + 1
312:             && next.size() == 1
313:             && !(next[0] in prior)
314:             && cmsCareerIndexPageSealedFrom(accountId, after.data.sealedPageCount, prior)
315:             && cmsCareerIndexAppendEligible(accountId, next[0])
316:           )
317:         );
318:     }
319: 
320:     function cmsCareerIndexPageCreateValid(accountId, pageId) {
321:       let root = request.resource.data;
322:       let headBefore = get(/databases/$(database)/documents/accounts/$(accountId)/careerIndex/current).data;
323:       let headAfter = getAfter(/databases/$(database)/documents/accounts/$(accountId)/careerIndex/current).data;
324:       return signedIn()
325:         && request.auth.uid == accountId
326:         && activeDevice(root.updatedByDeviceId)
327:         && validCreateEnvelope(root, 'careerIndexPage', pageId)
328:         && root.updatedByAccountId == accountId
329:         && root.data.keys().hasOnly(['pageNumber', 'rivalryIds'])
330:         && root.data.keys().hasAll(['pageNumber', 'rivalryIds'])
331:         && root.data.pageNumber is int
332:         && root.data.pageNumber == headBefore.data.sealedPageCount + 1
333:         && pageId == 'page_' + string(root.data.pageNumber)
334:         && headBefore.data.rivalryIds.size() == cmsCareerIndexPageCapacity()
335:         && root.data.rivalryIds == headBefore.data.rivalryIds
336:         && headAfter.revision == headBefore.revision + 1
337:         && headAfter.data.sealedPageCount == root.data.pageNumber;
338:     }
339: 
340:     // CMS_CAREER_START (owner decision): own-account "real career starts here" marker. Created once, active,
341:     // naming exactly the account's career index head ids (none when no index exists; never over sealed pages).
342:     // startedAt is the server time of the press. Afterwards only `active` may change, by CAS (so startedAt and the
343:     // list stay as written). Get, create and update only; no list, no delete.
344:     function cmsCareerStartDataValid(data) {
345:       return data.keys().hasOnly(['hiddenRivalryIds', 'active', 'startedAt'])
346:         && data.keys().hasAll(['hiddenRivalryIds', 'active', 'startedAt'])
347:         && data.hiddenRivalryIds is list
348:         && data.hiddenRivalryIds.size() <= cmsCareerIndexPageCapacity()
349:         && data.active is bool
350:         && data.startedAt is timestamp;
351:     }
352: 
353:     function cmsCareerStartMatchesIndex(accountId, ids) {
354:       let indexPath = /databases/$(database)/documents/accounts/$(accountId)/careerIndex/current;
355:       return (!exists(indexPath) && ids.size() == 0)
356:         || (exists(indexPath)
357:           && get(indexPath).data.data.sealedPageCount == 0
358:           && ids == get(indexPath).data.data.rivalryIds);
359:     }
360: 
361:     function cmsCareerStartCreateValid(accountId, startId) {
362:       let root = request.resource.data;
363:       return signedIn()
364:         && request.auth.uid == accountId
365:         && startId == 'current'
366:         && activeDevice(root.updatedByDeviceId)
367:         && validCreateEnvelope(root, 'careerStart', 'current')
368:         && root.updatedByAccountId == accountId
369:         && cmsCareerStartDataValid(root.data)
370:         && root.data.active == true
371:         && root.data.startedAt == request.time
372:         && cmsCareerStartMatchesIndex(accountId, root.data.hiddenRivalryIds);
373:     }
374: 
375:     function cmsCareerStartUpdateValid(accountId, startId) {
376:       let before = resource.data;
377:       let after = request.resource.data;
378:       return signedIn()
379:         && request.auth.uid == accountId
380:         && startId == 'current'
381:         && activeDevice(after.updatedByDeviceId)
382:         && validCasEnvelope(before, after, 'careerStart', 'current')
383:         && after.updatedByAccountId == accountId
384:         && cmsCareerStartDataValid(after.data)
385:         && after.data.diff(before.data).affectedKeys().hasOnly(['active']);
386:     }
387: 
388:     // CMS_PERMANENT_PARTNER (r79, owner decision 2026-10-17): each real account keeps one partner record naming the
389:     // account it paired with through a real (marker-holding) pairing. Written only by its owner, only while the named
390:     // rivalry has the owner and the partner in their slots. UNPAIR sets active false; re-pair needs active false.
391:     function cmsPartnerDataValid(data) {
392:       return data.keys().hasOnly(['schemaVersion', 'partnerAccountId', 'myRole', 'pairedViaRivalryId', 'pairedAt', 'active', 'updatedAt'])
393:         && data.keys().hasAll(['schemaVersion', 'partnerAccountId', 'myRole', 'pairedViaRivalryId', 'pairedAt', 'active', 'updatedAt'])
394:         && data.schemaVersion == 1
395:         && data.partnerAccountId is string
396:         && data.partnerAccountId != request.auth.uid
397:         && data.myRole in ['playerOne', 'playerTwo']
398:         && data.pairedViaRivalryId is string
399:         && data.pairedViaRivalryId.matches('^pair_[0-9a-f]{64}$')
400:         && data.pairedAt is timestamp
401:         && data.active is bool
402:         && data.updatedAt == request.time;
403:     }
404: 
405:     function cmsPartnerSlotsMatch(slots, myRole, partnerAccountId) {
406:       return slots is list
407:         && slots.size() == 2
408:         && slots[0].slotId == 'playerOne'
409:         && slots[1].slotId == 'playerTwo'
410:         && slots[0].entitlementState == 'active'
411:         && slots[1].entitlementState == 'active'
412:         && (
413:           (myRole == 'playerOne' && slots[0].accountId == request.auth.uid && slots[1].accountId == partnerAccountId)
414:           || (myRole == 'playerTwo' && slots[1].accountId == request.auth.uid && slots[0].accountId == partnerAccountId)
415:         );
416:     }
417: 
418:     // The pairing rivalry must belong to the real career: never one the account's career-start marker hid
419:     // (pre-career test games), and created after the marker (playerOne made it after pressing START REAL
420:     // CAREER; playerTwo writes its marker just before redeeming, so the rivalry is at most one invite
421:     // window, 30 min, older than that marker). rivalry.createdAt is the creating device's clock, so both
422:     // windows allow 5 min of clock skew. The marker's `active` flag only chooses whether test Showdowns are shown,
423:     // so it never affects pairing.
424:     function cmsPartnerPairingValid(accountId, data) {
425:       let rivalry = get(/databases/$(database)/documents/rivalries/$(data.pairedViaRivalryId)).data;
426:       let start = get(/databases/$(database)/documents/accounts/$(accountId)/careerStart/current).data.data;
427:       return cmsPartnerDataValid(data)
428:         && data.active == true
429:         && data.pairedAt == request.time
430:         && rivalry.objectType == 'rivalry'
431:         && rivalry.objectId == data.pairedViaRivalryId
432:         && rivalry.lifecycleState == 'live'
433:         && rivalry.data.connectionState in ['active', 'closed']
434:         && rivalry.data.authorizedAccountIds is list
435:         && rivalry.data.authorizedAccountIds.size() == 2
436:         && cmsPartnerSlotsMatch(rivalry.data.managerSlots, data.myRole, data.partnerAccountId)
437:         && !(data.pairedViaRivalryId in start.hiddenRivalryIds)
438:         && (
439:           (data.myRole == 'playerOne' && rivalry.data.createdAt >= start.startedAt - duration.value(5, 'm'))
440:           || (data.myRole == 'playerTwo' && rivalry.data.createdAt >= start.startedAt - duration.value(35, 'm'))
441:         );
442:     }
443: 
444:     function cmsPartnerCreateValid(accountId, partnerId) {
445:       return signedIn()
446:         && request.auth.uid == accountId
447:         && partnerId == 'current'
448:         && activeActor()
449:         && cmsPartnerPairingValid(accountId, request.resource.data);
450:     }
451: 
452:     function cmsPartnerUpdateValid(accountId, partnerId) {
453:       let before = resource.data;
454:       let after = request.resource.data;
455:       return signedIn()
456:         && request.auth.uid == accountId
457:         && partnerId == 'current'
458:         && activeActor()
459:         && (
460:           (
461:             before.active == true
462:             && cmsPartnerDataValid(after)
463:             && after.active == false
464:             && after.diff(before).affectedKeys().hasOnly(['active', 'updatedAt'])
465:           )
466:           || (
467:             before.active == false
468:             && cmsPartnerPairingValid(accountId, after)
469:           )
470:         );
471:     }
472: 
473:     // CMS_PARTNER_INBOX (r79): the private JOIN note. Daniel's START writes it into Nik's account; only Nik reads it.
474:     // Both partner records must be active and point at each other, the writer must be playerOne, and the note must
475:     // name the writer's own open pending rivalry with the invite's exact expiry and the season count in the id.
476:     // One doc, overwritten on each START, never listed or deleted; an expired note is useless because redeem checks
477:     // the invite's expiry. Re-writing the same rivalry is allowed only after 60 s (a safe client retry), so a retry loop
478:     // cannot burn the Spark quota.
479:     function cmsPartnerInboxSeasonsMatch(rivalryId, totalSeasons) {
480:       return (totalSeasons == 1 && rivalryId.matches('^pair_1[0-9a-f]{63}$'))
481:         || (totalSeasons == 3 && rivalryId.matches('^pair_3[0-9a-f]{63}$'))
482:         || (totalSeasons == 5 && rivalryId.matches('^pair_5[0-9a-f]{63}$'))
483:         || (totalSeasons == 10 && rivalryId.matches('^pair_a[0-9a-f]{63}$'));
484:     }
485: 
486:     function cmsPartnerInboxWriteValid(accountId, noteId) {
487:       let note = request.resource.data;
488:       let mine = get(/databases/$(database)/documents/accounts/$(request.auth.uid)/partner/current).data;
489:       let theirs = get(/databases/$(database)/documents/accounts/$(accountId)/partner/current).data;
490:       let rivalry = get(/databases/$(database)/documents/rivalries/$(note.rivalryId)).data;
491:       let invite = get(/databases/$(database)/documents/rivalries/$(note.rivalryId)/invites/$(note.rivalryId)).data;
492:       return signedIn()
493:         && noteId == 'current'
494:         && accountId != request.auth.uid
495:         && activeActor()
496:         && note.keys().hasOnly(['schemaVersion', 'rivalryId', 'totalSeasons', 'fromAccountId', 'createdAt', 'expiresAt'])
497:         && note.keys().hasAll(['schemaVersion', 'rivalryId', 'totalSeasons', 'fromAccountId', 'createdAt', 'expiresAt'])
498:         && note.schemaVersion == 1
499:         && note.fromAccountId == request.auth.uid
500:         && note.createdAt == request.time
501:         && note.rivalryId is string
502:         && note.rivalryId.matches('^pair_[0-9a-f]{64}$')
503:         && cmsPartnerInboxSeasonsMatch(note.rivalryId, note.totalSeasons)
504:         && mine.active == true
505:         && mine.myRole == 'playerOne'
506:         && mine.partnerAccountId == accountId
507:         && theirs.active == true
508:         && theirs.myRole == 'playerTwo'
509:         && theirs.partnerAccountId == request.auth.uid
510:         && rivalry.objectType == 'rivalry'
511:         && rivalry.lifecycleState == 'live'
512:         && rivalry.data.connectionState == 'pending-pair'
513:         && rivalry.data.createdByAccountId == request.auth.uid
514:         && invite.objectType == 'invite'
515:         && invite.data.purpose == 'rivalry-pairing'
516:         && invite.data.slotId == 'playerTwo'
517:         && invite.data.state == 'open'
518:         && invite.data.createdByAccountId == request.auth.uid
519:         && invite.data.expiresAt == note.expiresAt
520:         && note.expiresAt > request.time
521:         && (
522:           resource == null
523:           || resource.data.rivalryId != note.rivalryId
524:           || request.time > resource.data.createdAt + duration.value(60, 's')
525:         );
526:     }
527:     // r86 reads at scale (Nik 2026-10-27): one create-only career summary per finished Showdown under the reading
528:     // account. Reads are owner-only exact gets (no lookup); the one create checks the closed root and, for a completed
529:     // Showdown, that the summary's totals, winner and length equal the Terminal Close witness. Never updated or deleted.
530:     function cmsCareerSummaryCreateValid(accountId, rivalryId) {
531:       let s = request.resource.data;
532:       let root = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
533:       return signedIn()
534:         && request.auth.uid == accountId
535:         && activeAccount(request.auth.uid)
536:         && rivalryId.matches('^pair_[0-9a-f]{64}$')
537:         && s.keys().hasOnly(['schemaVersion', 'objectType', 'rivalryId', 'status', 'totalSeasons', 'managerTotals', 'winner', 'payload', 'payloadHash'])
538:         && s.keys().hasAll(['schemaVersion', 'objectType', 'rivalryId', 'status', 'totalSeasons', 'managerTotals', 'winner', 'payload', 'payloadHash'])
539:         && s.schemaVersion == 1
540:         && s.objectType == 'careerSummary'
541:         && s.rivalryId == rivalryId
542:         && s.payload is string
543:         && s.payload.size() > 0
544:         && s.payload.size() <= 262144
545:         && s.payloadHash is string
546:         && s.payloadHash.matches('^sha256:[0-9a-f]{64}$')
547:         && root.connectionState == 'closed'
548:         && accountId in root.authorizedAccountIds
549:         && ((s.status == 'completed'
550:               && 'terminalClose' in root
551:               && root.terminalClose.rivalryId == rivalryId
552:               && s.totalSeasons == root.terminalClose.totalSeasons
553:               && s.managerTotals == root.terminalClose.managerTotals
554:               && s.winner == root.terminalClose.winner)
555:           || ((s.status == 'abandoned' || s.status == 'never-started')
556:               && !('terminalClose' in root)
557:               && s.totalSeasons == null
558:               && s.managerTotals == null
559:               && s.winner == null));
560:     }
561: 
562:     // CMS_COMPLETED_READ (D2, JOB-08): read-only grant for a Showdown closed by a verified
563:     // Terminal Close. Get only; no write, list or delete rule refers to these functions.
564:     function cmsCompletedShowdownReadable(rivalryId) {
565:       let root = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
566:       let data = root.data;
567:       let slots = data.managerSlots;
568:       let progress = data.terminalProgress;
569:       return signedIn()
570:         && rivalryId.matches('^pair_[0-9a-f]{64}$')
571:         && root.objectType == 'rivalry'
572:         && root.objectId == rivalryId
573:         && root.lifecycleState == 'live'
574:         && data.connectionState == 'closed'
575:         && data.authorizedAccountIds is list
576:         && data.authorizedAccountIds.size() == 2
577:         && data.authorizedAccountIds[0] != data.authorizedAccountIds[1]
578:         && request.auth.uid in data.authorizedAccountIds
579:         && slots is list
580:         && slots.size() == 2
581:         && slots[0].slotId == 'playerOne'
582:         && slots[1].slotId == 'playerTwo'
583:         && (slots[0].accountId == request.auth.uid || slots[1].accountId == request.auth.uid)
584:         && activeAccount(request.auth.uid)
585:         && 'terminalClose' in data
586:         && ssjrTerminalValidIntent(rivalryId, data.terminalClose)
587:         && ssjrTerminalProgressShape(progress, ['schemaVersion','runtimeRevision','totalSeasons','acceptedThroughSeason','managerTotals','closedSessionRevision','sacked'])
588:         && (progress.acceptedThroughSeason == progress.totalSeasons || 'sacked' in progress)
589:         && progress.closedSessionRevision is int
590:         && data.terminalClose.totalSeasons == progress.totalSeasons
591:         && data.terminalClose.managerTotals == progress.managerTotals;
592:     }
593: 
594:     function cmsCompletedSeasonReadable(rivalryId, seasonId) {
595:       // r89 Sacked: the seasons actually played (equal to totalSeasons for a full-length Showdown).
596:       let total = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data.terminalProgress.acceptedThroughSeason;
597:       return cmsCompletedShowdownReadable(rivalryId)
598:         && seasonId in ['season_1','season_2','season_3','season_4','season_5','season_6','season_7','season_8','season_9','season_10'][0:total];
599:     }
600: 
601:     // CMS_COMPLETED_TRANSFER_READ (JOB-10): a transfer role of a Terminal-Closed Showdown, for season_1..season_N,
602:     // only when that season's challenge is publicly COMPLETED (both guesses and both signings locked).
603:     // Keeps the existing role/phase condition of ssjrTransferPrivateReadable. Get only.
604:     function cmsCompletedTransferRoleReadable(rivalryId, transferId) {
605:       let challenge = get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
606:       return cmsCompletedSeasonReadable(rivalryId, transferId)
607:         && challenge.schemaVersion == 1
608:         && challenge.objectType == 'sharedTransferChallenge'
609:         && challenge.rivalryId == rivalryId
610:         && ssjrTransferSeasonMatches(transferId, challenge.seasonNumber)
611:         && challenge.phase == 'COMPLETED'
612:         && challenge.guessLockedRoles is list
613:         && challenge.guessLockedRoles.size() == 2
614:         && 'playerOne' in challenge.guessLockedRoles
615:         && 'playerTwo' in challenge.guessLockedRoles
616:         && challenge.signingLockedRoles is list
617:         && challenge.signingLockedRoles.size() == 2
618:         && 'playerOne' in challenge.signingLockedRoles
619:         && 'playerTwo' in challenge.signingLockedRoles;
620:     }
621: 
622: // CMS_PERSISTENT_PAIR_FUNCTIONS_END
623: 
624: // CMS_PERSISTENT_PAIR_MATCH_BEGIN
625:     match /accounts/{accountId}/pairLinks/{pairId} {
626:       allow get: if signedIn() && request.auth.uid == accountId && pairId == 'current';
627:       allow create: if cmsPersistentPairCreateValid(accountId, pairId);
628:       allow update: if cmsPersistentPairUpdateValid(accountId, pairId);
629:       allow list, delete: if false;
630:     }
631: 
632:     match /accounts/{accountId}/careerIndex/{indexId} {
633:       allow get: if signedIn()
634:         && request.auth.uid == accountId
635:         && (indexId == 'current' || indexId.matches('^page_[1-9][0-9]*$'));
636:       allow create: if (indexId == 'current' && cmsCareerIndexHeadCreateValid(accountId))
637:         || (indexId.matches('^page_[1-9][0-9]*$') && cmsCareerIndexPageCreateValid(accountId, indexId));
638:       allow update: if indexId == 'current' && cmsCareerIndexHeadUpdateValid(accountId);
639:       allow list, delete: if false;
640:     }
641: 
642:     match /accounts/{accountId}/careerStart/{startId} {
643:       allow get: if signedIn()
644:         && request.auth.uid == accountId
645:         && startId == 'current'
646:         && activeActor();
647:       allow create: if cmsCareerStartCreateValid(accountId, startId);
648:       allow update: if cmsCareerStartUpdateValid(accountId, startId);
649:       allow list, delete: if false;
650:     }
651:     match /accounts/{accountId}/partner/{partnerId} {
652:       allow get: if signedIn()
653:         && partnerId == 'current'
654:         && (request.auth.uid == accountId || resource.data.partnerAccountId == request.auth.uid);
655:       allow create: if cmsPartnerCreateValid(accountId, partnerId);
656:       allow update: if cmsPartnerUpdateValid(accountId, partnerId);
657:       allow list, delete: if false;
658:     }
659: 
660:     match /accounts/{accountId}/partnerInbox/{noteId} {
661:       allow get: if signedIn() && request.auth.uid == accountId && noteId == 'current';
662:       allow create, update: if cmsPartnerInboxWriteValid(accountId, noteId);
663:       allow list, delete: if false;
664:     }
665:     match /accounts/{accountId}/careerSummary/{rivalryId} {
666:       // A disabled or tombstoned account loses its summaries with the rest of the shared history (same boundary as
667:       // cmsCompletedShowdownReadable).
668:       allow get: if signedIn() && request.auth.uid == accountId && activeAccount(request.auth.uid);
669:       allow create: if cmsCareerSummaryCreateValid(accountId, rivalryId);
670:       allow update, list, delete: if false;
671:     }
672: // CMS_PERSISTENT_PAIR_MATCH_END
```

(End of packet FR3. Answer with the report only.)

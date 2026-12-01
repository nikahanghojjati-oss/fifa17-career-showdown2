# Fable 5.2 bounded hunt G2: Season Commit, acknowledgements and CONTINUE: exactly once, never held back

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
After both results are published, the ONE shared Season Commit: Daniel taps LOCK & CONFIRM SEASON (one tap, two writes: the commit, then his acknowledgement), Nik taps CONFIRM SEASON (his acknowledgement). A season is accepted (revision 3, never changes again) only with both acknowledgements. Then each phone shows CONTINUE TO SEASON N+1 (or, after the last or a Sacked season, Terminal Close and the Champion).
- **Waiting:** one wait listener per phone; the 3 s check stands down while it looks healthy. The #1596 wait check (`psscWaitCheck`) keeps a server read every 15 s for 3 minutes, then every 60 s, while this phone waits on the rival's LOCK or CONFIRM. W8: a dead listener is rebuilt after 2 s, 8 s, 30 s, then every 60 s (`psscWaitRetryMs`).
- **Quiet screens (Cut A, #1608):** Multi Season's 15 s timer stands down on quiet screens (`quietNow()`), waking from events; a terminal season is always due.
- **Tap memory (W3):** both taps are noted before they are sent and resent ONCE after a reload while the record still shows the step open. r101 (#1692 H1-01): `psscTapScope` falls back to the Setup role, so a tap queued behind a failed check clears its own note.
- **CONTINUE notes (r101 #1692 H1-02):** a phone with no "continued into" note notes the live season (accepted+1) at first sight; the note holds the last finished season's review after a reload until CONTINUE (`pmspNoteLiveSeason`, `pmspHoldsForReview`).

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
- Then one block per finding: ID (G2-01, G2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Zero or two commits.** Can a season get no commit (stuck for good), a second commit, or a second acknowledgement? Cover both phones tapping at the same instant, a double tap, a retry after `SEASON_COMMIT_STALE_BASE_REVISION`, a tap-memory resend racing a manual tap, Daniel's one-tap LOCK & CONFIRM where the commit lands but his acknowledgement write fails or the tab dies between them, and two tabs of one manager.
2. **Held back for good.** Can a phone keep WAITING FOR DANIEL / WAITING FOR NIK, or keep CONFIRM SEASON hidden, after the rival's move landed? Trace `psscWaitHealthy`, `psscFastPollDue`, `psscWaitCheck` and its pace, `psscWaitRetryMs`, `psscWaitReturn` after the page was hidden, a dropped view (`psscReadErrorHeld`), and the daily-limit / permission branch.
3. **CONTINUE and the next season.** After both acknowledgements, do both phones reach CONTINUE TO SEASON N+1 (or the end) exactly once with the right season number? Can the H1-02 note (`pmspNoteLiveSeason`, `pmspContinuedInto`, `pmspHoldsForReview`, `pmspResolveSeason`) hold a phone on an old season's review it already continued past, skip a review it still owes, or point at a season that does not exist? Can `pmspAdvance` / `pmspReleaseHeldSeason` run twice?
4. **Quiet screens.** With `quietNow()` true (dashboard, Transfer War of the NEXT season), can the next season fail to start on one phone because no event arrives, or can Final Reconciliation keep a stale view? Is a terminal (last or Sacked) season always due?
5. **Rules.** Do the season-commit Rules ever refuse a normal commit or acknowledgement (season 10, revision 3, a resend of the same operationId), or accept one out of order?

## Known (do not report)
- FR1-01 (wait check after a dropped view) FIXED #1672; H1-01 (tap note role) FIXED #1692; H1-02 (CONTINUE note) FIXED #1692.
- FC2-02: a device opened once early in the Showdown and not again until later seasons holds the last finished season's review and needs one CONTINUE (P3, fix in the r101 follow-up).
- FC2-03: `acceptedSeasons` counts only ACKNOWLEDGED (both acks) seasons; NOT A BUG.
- FR1-03: the dashboard is a quiet screen and Season Commit does not watch there; the display catches up on Home, Standings or Season Results (P3 by design).
- FR1-x: `psscWrite` keeps one operationId across its single stale retry; the conflict guard allows exactly that (NOT A BUG).
- The 3 s check stands down while the wait listener looks healthy, by design; the 15 s wait check is the backstop (#1596).
- An ACKNOWLEDGED commit (revision 3) never changes again (Rules), so later callers reuse it without a read.
- The Champion due note `cms.championPending.v1` is written on the final season's tap before any write, by design.
- CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season (no second Gazette).
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedSeasonCommit.js (370 lines in total)
### lines 55-71
```javascript
55:   // Job 33 (R1): a fast waiting read (light) reuses the already-confirmed Setup and the RESULTS_READY Season Results.
56:   async function psscProviderContext(request=psscRequestContext(),light=false){
57:     if(!psscSharedMarker())psscFail("SEASON_COMMIT_SHARED_MODE_REQUIRED");
58:     if(!request||!psscContextMatches(request))psscFail("SEASON_COMMIT_CONTEXT_STALE");
59:     await psscEnsureDependencies();
60:     if(!psscResultsPublished(request))psscFail("SEASON_COMMIT_RESULTS_NOT_READY","Both managers must confirm their Season Results first.");
61:     if(!(light===true&&psscSetupState()?.ready===true&&psscResultsReady(request))){
62:       await setupApi.refresh();if(!psscContextMatches(request))psscFail("SEASON_COMMIT_CONTEXT_STALE");
63:       await resultsApi.refresh();if(!psscContextMatches(request))psscFail("SEASON_COMMIT_CONTEXT_STALE");
64:     }
65:     if(!psscResultsReady(request))psscFail("SEASON_COMMIT_RESULTS_NOT_READY","Both managers must confirm their Season Results first.");
66:     const setup=psscSetupState();
67:     if(!setup||setup.ready!==true||!setup.setup||setup.setup.phase!=="SHOWDOWN_CONFIRMED"||setup.setup.revision!==6||!setup.managerRole||!setup.rivalryId||!setup.sessionId||!setup.deviceId)psscFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");
68:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await root.CareerModeProductionFirebaseRuntime.ensureAccountServices());
69:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)psscFail("SEASON_COMMIT_PROVIDER_UNAVAILABLE","The online service is unavailable.");
70:     return Object.freeze({setup,options:{user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:setup.rivalryId,sessionId:setup.sessionId,deviceId:setup.deviceId,seasonNumber:request.seasonNumber,cryptoImpl:root.crypto,nowEpochMs:Date.now()}});
71:   }
```
### lines 99-241
```javascript
99:   function psscRender(){psscWatchSync();
100:     const ui=psscEnsureUi();if(!ui)return false;
101:     const request=psscRequestContext(),ready=Boolean(psscSharedMarker()&&request&&psscResultsPublished(request)),eligible=Boolean(ready&&psscResultsReady(request)&&contextKey===request.key&&view);
102:     psscHidden(ui.status,!ready);psscHidden(ui.action,!ready);if(!ready)return false;
103:     if(!eligible){
104:       psscText(ui.status,readError?`SEASON CHECK FAILED · ${readError} · YOUR RESULTS ARE SAVED`:'CHECKING THE SEASON · YOUR RESULTS ARE SAVED');
105:       psscText(ui.action,readError?'CHECK AGAIN':'CHECK SEASON');psscDisable(ui.action,busy||Boolean(refreshPromise));return false;
106:     }
107:     const role=view.managerRole,coordinator=view.coordinatorRole,phase=view.phase||"RESULTS_READY";
108:     // r89 Sacked (Codex C3): while this phone's own sacked result waits on the rival, the wait line says how a 2.1.0 rival phone
109:     // (which cannot read a sacked result) gets going again. Only a 2.2.0 phone can publish a sacking.
110:     const rivalName=String(psscManagerName(role==="playerOne"?"playerTwo":"playerOne")).toUpperCase(),sackedHint=psscResultsState()?.ownResult?.sacked===true?` · IF ${rivalName}'S PHONE SHOWS AN ERROR: SETTINGS › UPDATE TO LATEST VERSION`:"";
111:     if(phase==="ACKNOWLEDGED"){
112:       psscText(ui.status,"SEASON CONFIRMED BY BOTH MANAGERS");psscText(ui.action,"SEASON CONFIRMED ✓");psscDisable(ui.action,true);return true;
113:     }
114:     if(view.committed){
115:       if(view.ownAcknowledged){psscText(ui.status,`YOU CONFIRMED THIS SEASON · WAITING FOR ${rivalName}${sackedHint}`);psscText(ui.action,"CONFIRMED ✓ · WAITING FOR RIVAL");psscDisable(ui.action,true);}
116:       else{psscText(ui.status,"SEASON RESULT LOCKED · BOTH MANAGERS CONFIRM TO SCORE IT");psscText(ui.action,"CONFIRM SEASON");psscDisable(ui.action,busy);}
117:       return true;
118:     }
119:     if(role===coordinator){psscText(ui.status,`BOTH RESULTS ARE IN · LOCK THE SEASON${psscClashWarning("You")}`);psscText(ui.action,"LOCK & CONFIRM SEASON");psscDisable(ui.action,busy);}
120:     else{psscText(ui.status,`BOTH RESULTS ARE IN · WAITING FOR ${String(psscManagerName(coordinator)).toUpperCase()} TO LOCK THE SEASON${psscClashWarning(psscManagerName(coordinator))}${sackedHint}`);psscText(ui.action,`WAITING FOR ${String(psscManagerName(coordinator)).toUpperCase()}`);psscDisable(ui.action,true);}
121:     return true;
122:   }
123:   // r87 shared reads meter: the season's ACKNOWLEDGED also tells the reads meter this phone's role and Firestore, so it writes this
124:   // phone's meter document once and reads the partner's (js/sparkPrivatePairing.js, fsbShareSeason). Season 1 is measured from
125:   // its Career Start (noteSeasonStart), never from the setup before it.
126:   function psscBind(result,ctx,request){if(!psscContextMatches(request))return false;const before=view&&contextKey===request.key?view.phase:null;view={...result,rivalryId:ctx.setup.rivalryId,coordinatorRole:result.coordinatorRole||ctx.setup.setup.coordinatorRole};contextKey=request.key;readError="";readErrorKey="";psscRender();if(before&&before!=="ACKNOWLEDGED"&&view.phase==="ACKNOWLEDGED")psscNudgeHistory();if(view.phase==="ACKNOWLEDGED"){try{root.CareerModeFirestoreBudget?.noteSeasonDone?.(`${view.rivalryId}|${request.seasonNumber}`,Boolean(before&&before!=="ACKNOWLEDGED"),{role:ctx.setup.managerRole,season:request.seasonNumber,rivalryId:view.rivalryId,firestore:ctx.options?.firestore||null});}catch(_error){}}return true;}
127:   // r75: the moment this page sees the season commit become ACKNOWLEDGED, Canonical Scoring and then Shared History check
128:   // once, in that order (History needs the reconciled score), instead of each waiting for its next 3 s check: nothing else
129:   // announces the commit change to them. The next season, the history screens and Final Winner follow from History's event.
130:   function psscNudgeHistory(){if(typeof root.setTimeout!=="function"||root.document?.visibilityState==="hidden")return;root.setTimeout(()=>{void (async()=>{
131:     const scoring=root.CareerModeProductionSharedCanonicalScoring,history=root.CareerModeProductionSharedHistoryConvergence;
132:     try{if(scoring&&typeof scoring.refresh==="function"){let state=await scoring.refresh(true);if(state?.phase!=="SCORING_RECONCILED")state=await scoring.refresh(true);}}catch(_error){}
133:     try{if(history&&typeof history.refresh==="function"){const state=await history.refresh(true);if(state?.phase!=="HISTORY_CONVERGED")await history.refresh(true);}}catch(_error){}
134:   })();},0);}
135:   async function psscRefreshNow(request=psscRequestContext(),generation=0,light=false){
136:     if(!request)return null;
137:     if(contextKey&&contextKey!==request.key){psscSetError("");pendingErrorKind="";}
138:     const ctx=await psscProviderContext(request,light);if(!psscContextMatches(request))return null;const result=psscResultError(await provider.read(ctx.options),"The season could not be checked.");if(!psscContextMatches(request))return null;
139:     if(generation&&generation!==readGeneration)return null;
140:     if(pendingErrorKind&&psscSatisfied(pendingErrorKind,result)){psscSetError("");pendingErrorKind="";}
141:     psscBind(result,ctx,request);psscTapResend(request);return view;
142:   }
143:   function psscRefresh(light=false){
144:     const request=psscRequestContext();if(!request)return Promise.resolve(null);
145:     // Job 33: an ACKNOWLEDGED commit is immutable (Rules cap it at revision 3), so later callers reuse it instead of re-reading it.
146:     if(view&&contextKey===request.key&&view.phase==="ACKNOWLEDGED"&&!refreshPromise)return Promise.resolve(view);
147:     if(refreshPromise&&refreshRequestKey===request.key)return refreshPromise;
148:     if(contextKey!==request.key){view=null;contextKey="";if(readErrorKey!==request.key){readError="";readErrorKey="";}}
149:     refreshRequestKey=request.key;
150:     const generation=++readGeneration;
151:     const current=psscQueue(()=>psscWithTimeout(psscRefreshNow(request,generation,light===true),psscReadTimeoutMs(),"SEASON_COMMIT_CHECK_TIMEOUT"));refreshPromise=current;psscRender();
152:     // Job 33: the check failure shows at once (CHECK AGAIN), but it is reported only when the same failure repeats on the
153:     // next poll, like Shared History and Multi Season; a single aborted read under contention is not an application error.
154:     current.then(()=>{heldReportKey="";if(refreshPromise===current){refreshPromise=null;psscRender();}},error=>{
155:       if(error?.code==="SEASON_COMMIT_CHECK_TIMEOUT"&&readGeneration===generation)readGeneration+=1;
156:       // Job 33: a failed fast (3 s) read keeps the current view and is retried by the next poll; the 15 s poll still reports a real failure.
157:       if(light===true&&refreshPromise===current&&view&&contextKey===request.key){refreshPromise=null;psscRender();return;}
158:       if(refreshPromise===current){refreshPromise=null;if(psscContextMatches(request)&&psscResultsPublished(request)&&!/_CONTEXT_STALE$/.test(String(error?.code||""))){const previous=readErrorKey===request.key?readError:"";view=null;contextKey="";readErrorKey=request.key;readError=String(error?.code||"SEASON_COMMIT_CHECK_FAILED").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);psscRender();const reportKey=request.key+"|"+readError;if(readError!==previous)heldReportKey=reportKey;else if(heldReportKey===reportKey){heldReportKey="";psscReport("Could not check the season",error);}}}
159:     });
160:     return current;
161:   }
162:   function psscSatisfied(kind,current){if(kind==="commit")return Boolean(current.committed);return Boolean(current.ownAcknowledged||current.phase==="ACKNOWLEDGED");}
163:   async function psscWrite(kind,ctx,request,current){
164:     const operationId=psscRandomOperationId(),method=kind==="commit"?"commitSeason":"acknowledgeSeason";
165:     if(kind==="commit"&&current.managerRole!==current.coordinatorRole)psscFail("SEASON_COMMIT_COORDINATOR_REQUIRED",`Only ${psscManagerName(current.coordinatorRole)} can lock the season.`);
166:     for(let attempt=0;attempt<2;attempt+=1){
167:       const baseRevision=Number(current.revision||0);
168:       const providerRequest={...ctx.options,operationId,baseRevision};
169:       const result=await conflictGuard.execute({surface:"season-commit",action:kind==="commit"?"commit-season":"acknowledge-season",operationId,baseRevision,authority:{accountId:ctx.options.user.uid,deviceId:ctx.setup.deviceId,rivalryId:ctx.setup.rivalryId,sessionId:ctx.setup.sessionId,managerRole:ctx.setup.managerRole},intent:{seasonNumber:request.seasonNumber}},()=>provider[method](providerRequest));
170:       if(result&&result.ok===true)return true;
171:       if(result?.code==="SEASON_COMMIT_STALE_BASE_REVISION"&&attempt===0){current=psscResultError(await provider.read(ctx.options));if(psscSatisfied(kind,current))return true;continue;}
172:       psscResultError(result,kind==="commit"?"The season could not be locked.":"Your season confirmation could not be saved.");
173:     }
174:     return false;
175:   }
176:   // r96 F3: the final season's own LOCK & CONFIRM / CONFIRM SEASON tap notes, before any write, that this phone is due its
177:   // Showdown Champion (the same storage note js/productionSharedMultiSeasonProgression.js writes once the season is accepted).
178:   // A tab killed right after the tap often died before that later note, so the reopened tab never looked for the Champion
179:   // screen and stayed on Home. The note only steers the reopened tab's resume (js/productionSharedJourneyEntry.js); it is
180:   // forgotten when the Champion screen is left or the Showdown was ended early. Final = the last season, or a sacking in it.
181:   function psscMarkChampionDueIfFinal(request){
182:     try{
183:       const total=Number(psscSetupState()?.setup?.totalSeasons),results=psscResultsState(),sacked=results?.ownResult?.sacked===true||results?.opponentResult?.sacked===true;
184:       if(request.seasonNumber!==total&&!sacked)return false;
185:       if(!/^pair_[0-9a-f]{64}$/.test(String(request.rivalryId||""))||typeof root.writeStorageValue!=="function")return false;
186:       if(root.readStorageValue?.("cms.championPending.v1")!==request.rivalryId)root.writeStorageValue("cms.championPending.v1",request.rivalryId);
187:       return true;
188:     }catch(_error){return false;}
189:   }
190:   // Phoenix W3 (one shared tap memory, js/sharedTapMemory.js): LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on this
191:   // phone before they are sent. If the tab dies before the write is known to have landed, the reopened screen sends the same
192:   // tap once by itself, after its own read, and only while that read still shows this manager's step open (psscMutate reads
193:   // first and never writes a step that is already done, so a repeat is a replay). A note never outlives its season.
194:   const PSSC_TAP_STEP=Object.freeze({commit:"seasonCommit",acknowledge:"seasonAck"});
195:   function psscTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
196:   // Loaded beside the other dependencies, never waited for by a tap: without it every tap works exactly as before.
197:   let tapMemoryLoading=null;
198:   function psscTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=psscLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>psscTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
199:   // r101 hunt H1-01: a failed full check drops the view while a tap waits behind it; that tap's answer must still clear its note,
200:   // so the role falls back to this phone's Setup role (never replayed on a later page after its failure was shown).
201:   function psscTapScope(kind,request,given){const role=given||view?.managerRole||psscSetupState()?.managerRole;return request&&PSSC_TAP_STEP[kind]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSSC_TAP_STEP[kind],role}:null;}
202:   function psscTapNote(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.note?.(scope,{operationId:psscRandomOperationId().replace(/^season_commit_op_/,"tap_")});}catch(_error){}}
203:   function psscTapClear(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.clear?.(scope);}catch(_error){}}
204:   // Codex #1592: LOCK & CONFIRM SEASON is one tap with two writes, so its note stays open until his own acknowledgement is there.
205:   function psscTapPending(kind,current){if(!current||current.phase==="ACKNOWLEDGED")return false;if(kind==="commit")return current.managerRole===current.coordinatorRole&&(!current.committed||!current.ownAcknowledged);return Boolean(current.committed)&&!current.ownAcknowledged;}
206:   let tapResendKey="";
207:   function psscTapResend(request){
208:     if(!request||!view||contextKey!==request.key||busy)return false;
209:     const memory=psscTapMemory();if(!memory){void psscTapMemoryLoad().then(loaded=>{if(loaded&&psscContextMatches(request))psscTapResend(request);});return false;}
210:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
211:     for(const kind of ["commit","acknowledge"]){
212:       const scope=psscTapScope(kind,request);if(!scope||!memory.peek?.(scope))continue;
213:       const note=memory.takeForResend(scope,{pending:psscTapPending(kind,view)&&psscResultsReady(request),live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
214:       if(!note)continue;
215:       const once=`${request.key}|${kind}`;if(tapResendKey===once)return false;tapResendKey=once;
216:       if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(psscContextMatches(request))void psscMutate(kind,{resend:true});},0);
217:       return true;
218:     }
219:     return false;
220:   }
221:   async function psscMutate(kind,{resend=false}={}){
222:     if(busy)return false;const request=psscRequestContext();if(!request)return false;psscMarkChampionDueIfFinal(request);if(!resend)psscTapNote(kind,request);busy=true;readGeneration+=1;psscSetError("");pendingErrorKind="";psscRender();
223:     let stage=kind;
224:     try{
225:       return await psscQueue(async()=>{
226:         const ctx=await psscProviderContext(request);if(!psscContextMatches(request))return false;let current=psscResultError(await provider.read(ctx.options));
227:         if(!psscContextMatches(request))return false;
228:         if(!psscSatisfied(kind,current)){if(!await psscWrite(kind,ctx,request,current))return false;if(kind==="commit")stage="acknowledge";current=psscResultError(await provider.read(ctx.options));if(!psscContextMatches(request))return false;}
229:         psscBind(current,ctx,request);if(kind!=="commit"||psscSatisfied("acknowledge",current))psscTapClear(kind,request);
230:         // One tap for the coordinator: COMMIT & ACKNOWLEDGE records his own acknowledgement right after the commit (each write keeps its own operationId and stale retry).
231:         // If this second half fails, the committed view shows the existing CONFIRM SEASON button (only this R7 case re-reads
232:         // at once; a manager's own ACKNOWLEDGE failure keeps its error until the next read, exactly as before).
233:         if(kind!=="commit"||current.managerRole!==current.coordinatorRole||psscSatisfied("acknowledge",current))return true;
234:         stage="acknowledge";
235:         if(!await psscWrite("acknowledge",ctx,request,current))return false;
236:         try{await psscRefreshNow(request);}catch(_error){psscRefresh().catch(()=>{});}return true;
237:       });
238:     }catch(error){if(psscContextMatches(request)){pendingErrorKind=stage;if(stage==="acknowledge"&&view&&contextKey===request.key&&!view.committed)view={...view,committed:true};psscSetError(error.message||error.code||"Confirming the season failed.");psscReport("Could not confirm the season",error);if(kind==="commit"&&stage==="acknowledge")void psscRefresh().catch(()=>{});}return false;}
239:     // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
240:     finally{psscTapClear(kind,request);busy=false;if(psscContextMatches(request))psscRender();}
241:   }
```
### lines 258-260
```javascript
258:   function psscWaitRetryMs(key,error){const code=String(error?.code||"").toLowerCase();if(waitFailures.key!==key)waitFailures={key,count:0};waitFailures.count+=1;if(root.CareerModeFirestoreBudget?.isQuotaError?.(error)||/permission|unauthenticated|resource-exhausted/.test(code))return 60000;return WAIT_BACKOFF_MS[waitFailures.count-1]??60000;}
259:   function psscDropWaitContext(keep=false){const held=waitContext,budget=root.CareerModeFirestoreBudget;waitContext=null;if(keep===true&&held&&!held.failed)waitReturn={key:held.key,watching:held.watching};else if(keep!==true||held){waitReturn=null;budget?.returnListen?.([]);}if(!held)return;for(const stop of held.stops.values())try{stop();}catch(_error){}held.stops.clear();budget?.listened?.();}
260:   function psscWaitReturn(){const back=waitReturn,request=psscRequestContext();waitReturn=null;if(back&&request&&psscWaitScreen()&&!root.CareerModeFirestoreBudget?.paused?.())psscWaitContext(request,back.watching,back.key);else root.CareerModeFirestoreBudget?.returnListen?.([]);}
```
### lines 318-359
```javascript
318:   // Fable job 3 F3-12: this phone's own write of the watched document leaves the same wait listener attached but not live
319:   // (pending writes, dirty) until the server's copy arrives. For up to WAIT_PENDING_GRACE_MS the authority listeners are kept
320:   // (the wait still reports not healthy, so every fallback check runs as before); a lost or replaced wait listener drops them at once.
321:   function psscWaitHealthy(){const request=psscRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();const waited=Boolean(request&&["seasonResults","seasonCommits"].some(collection=>live?.watching===`rivalries/${request.rivalryId}/${collection}/season_${request.seasonNumber}`));const healthy=Boolean(request&&root.document?.visibilityState!=="hidden"&&!root.CareerModeFirestoreBudget?.paused?.()&&live?.watchHealthy&&waited);if(!healthy){const hidden=root.document?.visibilityState==="hidden",now=Date.now(),held=waitContext,usable=Boolean(request&&!hidden&&!root.CareerModeFirestoreBudget?.paused?.());if(held&&usable&&waited&&held.watching===live.watching&&!held.failed&&!held.pendingSince)held.pendingSince=now;if(!(usable&&held&&(held.returnUntil>now||waited&&held.watching===live.watching&&!held.failed&&now-held.pendingSince<WAIT_PENDING_GRACE_MS)))psscDropWaitContext(hidden);return false;}if(waitContext)waitContext.pendingSince=0;return ![root.CareerModeProductionSharedMultiSeasonProgression,root.CareerModeProductionSharedFinalReconciliation,root.CareerModeProductionSharedJourneyReconnect,root.CareerModeProductionSharedTerminalClose].some(api=>api?.productionEnabled===true)||psscWaitContext(request,live.watching);}
322: 
323:   function psscWaitingKey(){
324:     const screen=psscField("seasonEntry"),request=psscRequestContext();if(!psscWaitScreen()||!view||!request||contextKey!==request.key||!psscResultsReady(request))return "";
325:     if(!view.committed&&view.managerRole!==view.coordinatorRole)return `${contextKey}|commit`;
326:     if(view.committed&&view.ownAcknowledged&&view.phase!=="ACKNOWLEDGED")return `${contextKey}|acknowledge`;
327:     return "";
328:   }
329:   function psscFastPollDue(){const key=psscWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
330:   // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
331:   // timer checks stop while that listener is healthy; deliveries still wake the provider immediately.
332:   function psscWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(psscWaitScreen()&&psscResultsReady()&&view?.phase!=="ACKNOWLEDGED"?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`:null)(psscRequestContext()):null);}catch(_error){path=null;}return budget.watchWaitPoint("season-commit",path,psscWaitWake);}
333:   function psscWaitWake(){const inflight=refreshPromise;if(inflight){const again=()=>{if(!busy)void psscTick(true);};inflight.then(again,again);return;}if(!busy){void psscTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void psscTick(true);},400);}
334:   // Phoenix r100 (B6's one-off stall, lead thread): while this phone waits on the rival's lock or confirm, both timed checks
335:   // stop as long as the wait listener looks healthy, and "healthy" has no confirm window of its own (a cached copy ends it at
336:   // once, silence never does). So one late or lost delivery of the commit could hold CONFIRM SEASON back until the screen was
337:   // touched. During that wait the 15 s check keeps running and reads the commit from the server (readServerNext, so no copy the
338:   // listener left behind is reused); the 3 s check stays held back. One light commit read per 15 s on the waiting phone for the
339:   // first 3 minutes of the wait (FAST_POLL_WINDOW_MS), then one per 60 s (lead: ~19 reads in a 10-minute wait); a delivery still
340:   // wakes the screen at once.
341:   function psscWaitCheckPath(){try{if(!psscWaitingKey())return "";const request=psscRequestContext();return request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`:"";}catch(_error){return "";}}
342:   // r101 Fable FC3-03: the wait's own clock is steady (performance.now(); only compared with itself), so a phone clock set
343:   // back neither pauses the check nor stretches the fast window.
344:   const psscSteadyNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
345:   const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;
346:   function psscWaitCheck(){const path=psscWaitCheckPath();if(!path){waitCheckKey="";return;}if(busy||root.document?.visibilityState==="hidden"||root.navigator?.onLine===false)return;const key=psscWaitingKey(),now=psscSteadyNow();if(key!==waitCheckKey){waitCheckKey=key;waitCheckSince=now;waitCheckLast=0;}if(now-waitCheckSince>=FAST_POLL_WINDOW_MS&&now-waitCheckLast<WAIT_CHECK_SLOW_MS-1000)return;waitCheckLast=now;try{root.CareerModeFirestoreBudget?.readServerNext?.(path);}catch(_error){}void psscTick(true);}
347:   // Fable FR1-01 (r100): a failed full check drops the view (SEASON CHECK FAILED), and with no view the wait check reads
348:   // nothing while the wait listener can still look healthy, so a silent listener held the phone until a tap. The wait check
349:   // above is light (a failed light read keeps the view, and the next wait check reads again); and while a failed read of this
350:   // season is shown, the 15 s timer runs the full check whatever the listener says, until a read lands. Page memory only.
351:   function psscReadErrorHeld(){const request=psscRequestContext();return Boolean(request&&!view&&readErrorKey&&readErrorKey===request.key);}
352:   // Phoenix (r100, Nik 2026-11-24 15:35 UTC): the W8 "· LIVE" / "· CHECKED h:mm PM" wait-line words are dropped; Phoenix stays in
353:   // the background. The W8 listener rebuild (back-off) is unchanged.
354:   function psscFastTick(){psscWatchWait();if(psscWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!psscFastPollDue())return;void psscTick(true);}
355:   // r75: the 15 s check of the visible Season Commit screen reads the shared commit from the server (see Transfer).
356:   // r84: no commit exists before both results are published, so the fresh read starts then (before, it ran every check of the
357:   // results wait: ~37 billed reads/min for both phones); a healthy listener on the commit replaces it.
358:   function psscScreenFresh(){try{const request=psscRequestContext();if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)&&psscResultsReady(request)){const path=`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}catch(_error){}}
359:   async function psscTick(light=false){if(!psscSharedMarker()||busy||root.document?.visibilityState==="hidden")return;const screen=psscField("seasonEntry");if(!psscWaitScreen())return;psscRender();if(view?.phase==="ACKNOWLEDGED"&&contextKey===psscRequestContext()?.key)return;if(light!==true)psscScreenFresh();try{await psscRefresh(light===true);}catch(_error){}}
```

## FILE: js/sparkSharedSeasonCommit.js (140 lines in total)
### lines 72-80
```javascript
72:   async function scpReadyState(publicResult,privateResults,teamCount,cryptoImpl){
73:     const receipts=publicResult.actorRoles.map((role,index)=>{const own=privateResults[role];if(!own||own.operationId!==publicResult.operationIds[index]||publicResult.publishedRoles[index]!==role)scpFail("SEASON_COMMIT_RESULTS_NOT_READY");return {operationId:publicResult.operationIds[index],baseRevision:publicResult.baseRevisions[index],actorRole:role,type:"publish-result",commandHash:own.commandHash};});
74:     const core={schemaVersion:1,runtimeRevision:"1.9.1-r9",seasonNumber:publicResult.seasonNumber,phase:"RESULTS_READY",revision:2,publishedRoles:[...publicResult.publishedRoles],results:{playerOne:scpResult(privateResults.playerOne.result,teamCount),playerTwo:scpResult(privateResults.playerTwo.result,teamCount)},receipts};
75:     const contentHash=await scpHash(core,cryptoImpl),state={...core,contentHash};
76:     if(!scpModules.resultsModule||typeof scpModules.resultsModule.createProtocol!=="function")scpFail("SEASON_COMMIT_RESULTS_PROTOCOL_UNAVAILABLE");
77:     const protocol=await scpModules.resultsModule.createProtocol({teamCount,cryptoImpl});
78:     try{await protocol.verifyState(state);}catch(_error){scpFail("SEASON_COMMIT_RESULTS_NOT_READY");}
79:     return scpFreeze(state);
80:   }
```
### lines 100-137
```javascript
100:   // r52: Rules evaluate a transactional write against the document as it is at commit time. When the
101:   // rival's acknowledgement lands between this transaction's read and its commit, the server answers
102:   // permission-denied (the revision+1 transition no longer holds) instead of an SDK-retried abort.
103:   // Map that one case to the existing STALE_BASE_REVISION contract only after a fresh, fully
104:   // authority-checked read proves the stored commit advanced past the revision this attempt read.
105:   async function scpConcurrentAdvance(error,seenRevision,options){
106:     if((error?.code!=="permission-denied"&&error?.code!=="firestore/permission-denied"&&error?.code!=="permission_denied")||!Number.isInteger(seenRevision))return false;
107:     const advanced=fresh=>Boolean(fresh&&fresh.ok===true&&Number.isInteger(fresh.revision)&&fresh.revision>seenRevision);
108:     if(advanced(await scpRead(options)))return true;
109:     // r85: the rival's write can land a moment after this denial (or the check read itself can fail under the same
110:     // contention), so look once more after a short pause before calling the denial unproven.
111:     await new Promise(resolve=>setTimeout(resolve,400));
112:     return advanced(await scpRead(options));
113:   }
114:   async function scpRun(type,options){
115:     let seenRevision=null;
116:     try{
117:       const sdk=scpSdk(options),operationId=scpOperation(options.operationId),baseRevision=scpBase(options.baseRevision),cryptoImpl=options.cryptoImpl||root.crypto;
118:       return await sdk.runTransaction(options.firestore,async tx=>{
119:         seenRevision=null;
120:         const ctx=await scpContext(tx,options),protocol=await scpModules.commitModule.createProtocol({teamCount:ctx.teamCount,cryptoImpl,seasonResultsModule:scpModules.resultsModule});
121:         const storedRevision=ctx.stored?ctx.stored.revision:0;
122:         let current=null;if(ctx.stored){current=await scpCoreFromStorage(ctx.stored,ctx.ready,ctx.teamCount,cryptoImpl);try{current=await protocol.verifyState(current);}catch(_error){scpFail("SEASON_COMMIT_PROVIDER_STATE_INVALID");}}
123:         const applied=await protocol.apply({state:current,setup:ctx.setup,seasonResults:ctx.ready,seasonNumber:ctx.seasonNumber,actorRole:ctx.actorRole,command:{type,operationId,baseRevision}});
124:         if(!applied.idempotent){seenRevision=storedRevision;tx.set(ctx.commitRef,scpStorageFromCore(applied.state,{rivalryId:ctx.rivalryId,sessionId:ctx.sessionId,deviceId:ctx.deviceId,serverTimestamp:sdk.serverTimestamp()}));}
125:         return scpFreeze({ok:true,replayed:Boolean(applied.idempotent),revision:applied.state.revision,phase:applied.state.phase,state:protocol.projectForRole(applied.state,ctx.actorRole)});
126:       });
127:     }catch(error){
128:       try{if(await scpConcurrentAdvance(error,seenRevision,options))return scpResultError({code:"SEASON_COMMIT_STALE_BASE_REVISION"});}catch(_readError){}
129:       return scpResultError(error);
130:     }
131:   }
132:   async function scpRead(options){
133:     try{
134:       const sdk=scpSdk(options),cryptoImpl=options.cryptoImpl||root.crypto;
135:       return await sdk.runTransaction(options.firestore,async tx=>{const ctx=await scpContext(tx,options);if(!ctx.stored)return scpFreeze({ok:true,committed:false,ready:true,managerRole:ctx.actorRole,seasonNumber:ctx.seasonNumber,phase:"RESULTS_READY",revision:0,results:scpClone(ctx.ready.results),coordinatorRole:ctx.setup.coordinatorRole});const protocol=await scpModules.commitModule.createProtocol({teamCount:ctx.teamCount,cryptoImpl,seasonResultsModule:scpModules.resultsModule});let current=await scpCoreFromStorage(ctx.stored,ctx.ready,ctx.teamCount,cryptoImpl);current=await protocol.verifyState(current);return scpFreeze({ok:true,committed:true,ready:true,coordinatorRole:ctx.setup.coordinatorRole,...protocol.projectForRole(current,ctx.actorRole)});});
136:     }catch(error){return scpResultError(error);}
137:   }
```

## FILE: js/sharedSeasonCommit.js (81 lines in total)
### lines 57-75
```javascript
57:     async function sscApply({state=null,setup,seasonResults,seasonNumber,actorRole,command}){
58:       const confirmed=sscSetup(setup),role=sscRole(actorRole),ready=await readyResults(seasonResults,seasonNumber,confirmed.totalSeasons),cmd=sscCommand(command),current=state?await sscVerifyState(state):null;
59:       if(current&&current.seasonNumber!==seasonNumber)sscFail("SEASON_COMMIT_SEASON_MISMATCH");
60:       if(current&&(current.resultsContentHash!==ready.contentHash||current.resultsRevision!==ready.revision))sscFail("SEASON_COMMIT_RESULTS_REVISION_MISMATCH");
61:       const commandHash=await sscHash({actorRole:role,...cmd},cryptoImpl);
62:       if(current){const prior=current.receipts.find(receipt=>receipt.operationId===cmd.operationId);if(prior){if(prior.actorRole!==role||prior.baseRevision!==cmd.baseRevision||prior.type!==cmd.type||prior.commandHash!==commandHash)sscFail("SEASON_COMMIT_IDEMPOTENCY_CONFLICT");return sscFreeze({ok:true,idempotent:true,state:current});}}
63:       const revision=current?current.revision:0;if(cmd.baseRevision!==revision)sscFail("SEASON_COMMIT_STALE_BASE_REVISION");
64:       if(cmd.type==="commit-season"){
65:         if(current)sscFail("SEASON_COMMIT_ALREADY_COMMITTED");
66:         if(role!==confirmed.coordinatorRole)sscFail("SEASON_COMMIT_COORDINATOR_REQUIRED");
67:         const core={schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber,phase:"COMMITTED",revision:1,resultsRevision:ready.revision,resultsContentHash:ready.contentHash,results:{playerOne:sscResult(ready.results.playerOne,teams),playerTwo:sscResult(ready.results.playerTwo,teams)},acknowledgedRoles:[],receipts:[{operationId:cmd.operationId,baseRevision:0,actorRole:role,type:cmd.type,commandHash}]};
68:         const next=await seal(core);await sscVerifyState(next);return sscFreeze({ok:true,idempotent:false,state:next});
69:       }
70:       if(!current)sscFail("SEASON_COMMIT_NOT_COMMITTED");
71:       if(current.phase==="ACKNOWLEDGED")sscFail("SEASON_COMMIT_ALREADY_ACKNOWLEDGED");
72:       if(current.acknowledgedRoles.includes(role))sscFail("SEASON_COMMIT_ROLE_ALREADY_ACKNOWLEDGED");
73:       const core=sscClone(current);delete core.contentHash;core.acknowledgedRoles.push(role);core.receipts.push({operationId:cmd.operationId,baseRevision:revision,actorRole:role,type:cmd.type,commandHash});core.revision=revision+1;if(core.acknowledgedRoles.length===2)core.phase="ACKNOWLEDGED";
74:       const next=await seal(core);await sscVerifyState(next);return sscFreeze({ok:true,idempotent:false,state:next});
75:     }
```

## FILE: firestore.season-commit-production.fragment.rules (210 lines in total)
### lines 51-162
```
51:     // Audit R84 F02 (r85): create and acknowledge both require the shared actor write authority (rivalry live and active
52:     // with the actor as a member, the named Session in this rivalry, state 'active' with both members, the acting account
53:     // active, the acting device registered to that account and active). It replaces ssjrEntitled here (same rivalry
54:     // document) to stay under the 1,000-expression ceiling. A Session still 'active' past its old expiresAt stays allowed:
55:     // ten-season play keeps one ACTIVE Session. The never-called ssjrCommitShape and its three helpers were removed.
56:     function ssjrCommitValidCreate(rivalryId, seasonId) {
57:       let after = request.resource.data;
58:       let setup = ssjrCommitSetup(rivalryId);
59:       let public = ssjrCommitPublicResults(rivalryId, seasonId);
60:       let p1 = ssjrCommitPrivateResult(rivalryId, seasonId, 'playerOne');
61:       let p2 = ssjrCommitPrivateResult(rivalryId, seasonId, 'playerTwo');
62:       let role = ssjrActorRole(rivalryId);
63:       return ssjrCommitExactKeys(after)
64:         && after.schemaVersion == 1
65:         && after.objectType == 'sharedSeasonCommit'
66:         && after.rivalryId == rivalryId
67:         && ssjrCommitSeasonMatches(seasonId, after.seasonNumber)
68:         && setup.schemaVersion == 1
69:         && setup.objectType == 'sharedSetupLedger'
70:         && setup.rivalryId == rivalryId
71:         && setup.revision == 6
72:         && setup.phase == 'SHOWDOWN_CONFIRMED'
73:         && after.seasonNumber <= setup.totalSeasons
74:         && public.schemaVersion == 1
75:         && public.objectType == 'sharedSeasonResults'
76:         && public.rivalryId == rivalryId
77:         && public.seasonNumber == after.seasonNumber
78:         && public.runtimeRevision == '1.9.1-r9'
79:         && public.phase == 'RESULTS_READY'
80:         && public.revision == 2
81:         && public.teamCount in [18,20]
82:         && after.runtimeRevision == '1.9.1-r10'
83:         && after.revision == 1
84:         && after.phase == 'COMMITTED'
85:         && after.resultsRevision == 2
86:         && after.results.keys().hasOnly(['playerOne','playerTwo'])
87:         && ssjrCommitResultShape(after.results.playerOne, public.teamCount)
88:         && ssjrCommitResultShape(after.results.playerTwo, public.teamCount)
89:         && after.results.playerOne == p1.result
90:         && after.results.playerTwo == p2.result
91:         && after.acknowledgedRoles == []
92:         && after.operationIds is list
93:         && after.operationIds.size() == 1
94:         && after.operationHashes is list
95:         && after.operationHashes.size() == 1
96:         && after.baseRevisions is list
97:         && after.baseRevisions.size() == 1
98:         && after.actorRoles is list
99:         && after.actorRoles.size() == 1
100:         && ssjrCommitValidOperationId(after.operationIds[0])
101:         && ssjrCommitValidHash(after.operationHashes[0])
102:         && after.baseRevisions[0] == 0
103:         && role == setup.coordinatorRole
104:         && after.actorRoles[0] == role
105:         && after.updatedAt == request.time
106:         && ssjrActorWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId);
107:     }
108:     function ssjrCommitPrefixPreserved(before, after) {
109:       let i = before.revision;
110:       return after.operationIds == before.operationIds.concat([after.operationIds[i]])
111:         && after.operationHashes == before.operationHashes.concat([after.operationHashes[i]])
112:         && after.baseRevisions == before.baseRevisions.concat([after.baseRevisions[i]])
113:         && after.actorRoles == before.actorRoles.concat([after.actorRoles[i]])
114:         && after.acknowledgedRoles == before.acknowledgedRoles.concat([after.acknowledgedRoles[i - 1]]);
115:     }
116:     function ssjrCommitValidUpdate(rivalryId, seasonId) {
117:       let before = resource.data;
118:       let after = request.resource.data;
119:       let role = ssjrActorRole(rivalryId);
120:       let i = before.revision;
121:       return ssjrCommitExactKeys(after)
122:         && before.schemaVersion == 1
123:         && before.objectType == 'sharedSeasonCommit'
124:         && before.rivalryId == rivalryId
125:         && before.runtimeRevision == '1.9.1-r10'
126:         && before.phase == 'COMMITTED'
127:         && before.revision >= 1
128:         && before.revision <= 2
129:         && after.schemaVersion == 1
130:         && after.objectType == 'sharedSeasonCommit'
131:         && after.rivalryId == rivalryId
132:         && after.runtimeRevision == '1.9.1-r10'
133:         && after.seasonNumber == before.seasonNumber
134:         && ssjrCommitSeasonMatches(seasonId, after.seasonNumber)
135:         && after.resultsRevision == before.resultsRevision
136:         && after.results == before.results
137:         && after.revision == before.revision + 1
138:         && ((after.revision < 3 && after.phase == 'COMMITTED') || (after.revision == 3 && after.phase == 'ACKNOWLEDGED'))
139:         && after.operationIds is list
140:         && after.operationIds.size() == after.revision
141:         && after.operationHashes is list
142:         && after.operationHashes.size() == after.revision
143:         && after.baseRevisions is list
144:         && after.baseRevisions.size() == after.revision
145:         && after.actorRoles is list
146:         && after.actorRoles.size() == after.revision
147:         && after.acknowledgedRoles is list
148:         && after.acknowledgedRoles.size() == after.revision - 1
149:         && ssjrCommitPrefixPreserved(before, after)
150:         && !(role in before.acknowledgedRoles)
151:         && ssjrCommitValidOperationId(after.operationIds[i])
152:         && after.operationIds[i] != before.operationIds[0]
153:         && (i < 2 || after.operationIds[i] != before.operationIds[1])
154:         && ssjrCommitValidHash(after.operationHashes[i])
155:         && after.baseRevisions[i] == before.revision
156:         && after.actorRoles[i] == role
157:         && after.acknowledgedRoles[i - 1] == role
158:         && after.acknowledgedRoles.toSet().size() == after.acknowledgedRoles.size()
159:         && after.acknowledgedRoles.toSet().hasOnly(['playerOne','playerTwo'])
160:         && after.updatedAt == request.time
161:         && ssjrActorWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId);
162:     }
```
### lines 198-204
```
198: // SSJR_SEASON_COMMIT_MATCH_BEGIN
199:       match /seasonCommits/{seasonId} {
200:         allow get: if ssjrEntitled(rivalryId);
201:         allow list, delete: if false;
202:         allow create: if ssjrCommitValidCreate(rivalryId, seasonId);
203:         allow update: if ssjrCommitValidUpdate(rivalryId, seasonId);
204:       }
```

## FILE: js/productionSharedMultiSeasonProgression.js (296 lines in total)
### lines 40-92
```javascript
40:   // r80: the season cursor and the provider view belong to one save shell AND one rivalry. Keyed by the rivalry alone, a new
41:   // Showdown's shell (its marker has no rivalry id yet) read the rivalry of the Setup still held in memory: on the phone that
42:   // tapped END SHOWDOWN that is the ended Showdown's confirmed Setup (nothing refreshes it), so the new Showdown got the ended
43:   // one's cursor and view and read "Season 2 / 3" before its first season. A new shell now always starts at season 1.
44:   function pmspEnsureCursor(){
45:     if(!pmspSharedMarker())return null;
46:     const rivalryId=pmspRivalryId();if(!rivalryId)return null;
47:     const key=pmspContextKey(rivalryId);
48:     if(exposedKey!==key){exposedKey=key;exposedSeason=1;view=null;contextKey="";}
49:     if(!Number.isInteger(exposedSeason)||exposedSeason<1)exposedSeason=1;
50:     return exposedSeason;
51:   }
52:   // F1 (fault suite, reload after the season acknowledgement): CONTINUE TO SEASON N+1 only moves this page's cursor, so a reload
53:   // after the acknowledgement but before CONTINUE resumed straight into season N+1 and skipped season N's Shared History, its
54:   // CONTINUE and the Gazette. The page notes here the season its CONTINUE moved into; the entry's resume holds a season that
55:   // this phone accepted but never continued from on its results. Storage only, no read.
56:   function pmspContinuedKey(rivalryId){return `cms.seasonContinued.v1:${rivalryId}`;}
57:   function pmspContinuedInto(rivalryId){try{const n=Number(typeof root.readStorageValue==="function"?root.readStorageValue(pmspContinuedKey(rivalryId)):null);return Number.isInteger(n)&&n>=1&&n<=10?n:0;}catch(_error){return 0;}}
58:   function pmspMarkContinued(rivalryId,season){try{if(season>pmspContinuedInto(rivalryId)&&typeof root.writeStorageValue==="function")root.writeStorageValue(pmspContinuedKey(rivalryId),String(season));}catch(_error){}}
59:   // r87 upgrade (R4): a Showdown carried over from 1.9.10 has no note, because 1.9.10 never wrote one. Its phones tapped CONTINUE
60:   // there, and with no note they would be sent back to the last season's results after the 2.0.0 update. So the hold applies
61:   // only where this phone has a note. 2.0.0 notes season 1 the moment it sees a Showdown with no season accepted yet,
62:   // so every Showdown played on 2.0.0 keeps F1's hold exactly. Storage only, no read.
63:   // r101 hunt H1-02 (pre-launch, no 1.9.10 Showdowns left): a phone that first sees a Showdown in a later season (a swapped or
64:   // fresh browser) notes that live season, so the season it finishes there keeps F1's hold (its review, CONTINUE and Gazette
65:   // after a reload) like every other phone.
66:   // r101 Fable FC2-02: a note BEHIND the accepted count (into<accepted) means this manager played on elsewhere (a season is
67:   // accepted only once both managers acknowledged it, so this device missed at least one CONTINUE). It is moved to the live
68:   // season like a missing note, so a device opened once in an earlier season does not reopen on an old review and ask for a
69:   // CONTINUE the manager already made on his other device. F1's own hold (into===accepted: this device finished the season
70:   // and has not tapped CONTINUE) is untouched.
71:   function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);else if(Number.isInteger(accepted)&&accepted>=1&&accepted<10&&pmspContinuedInto(rivalryId)<accepted)pmspMarkContinued(rivalryId,accepted+1);}
72:   // r100 H2-1: the last authoritative view this phone read, for Standings after an app reopen (js/seasonFinalV10.js shows it
73:   // only after one read proves no later season was accepted). One key: the newest Showdown's view replaces the one before, and
74:   // a copy naming another Showdown is never used. Written only when the view changes (not on every 15 s poll). Storage only, no read.
75:   const PMSP_STANDINGS_KEY="cms.liveStandings.v1";
76:   let pmspKeptKey="";
77:   function pmspKeepForStandings(rivalryId,result){try{const key=`${rivalryId}|${result.phase}|${result.state.acceptedSeasons}|${result.state.acceptedRevisionKey||""}|${result.state.terminal===true}`;if(key===pmspKeptKey||typeof root.writeStorageValue!=="function")return;if(root.writeStorageValue(PMSP_STANDINGS_KEY,JSON.stringify({schemaVersion:1,rivalryId,view:result}),true)!==false)pmspKeptKey=key;}catch(_error){}}
78:   function pmspHoldsForReview(rivalryId,accepted,total,terminal){const into=pmspContinuedInto(rivalryId);return terminal!==true&&Number.isInteger(accepted)&&accepted>=1&&accepted<total&&into>=1&&into<accepted+1;}
79:   function pmspFallbackSeason(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=10?n:null;}
80:   function pmspResolveSeason(fallback=null){
81:     const local=pmspFallbackSeason(fallback??pmspShowdown()?.currentRound);if(!pmspSharedMarker())return local;
82:     const rivalryId=pmspRivalryId();pmspEnsureCursor();const authoritative=Boolean(view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);
83:     return authoritative?(pmspEnsureCursor()||local):local;
84:   }
85:   // r87 (lane C C-08): true while a live Showdown's season is unknown on this page. A shared Showdown's local save stays at
86:   // currentRound 1 (its seasons live in the shared modules), so a browser that had not entered the game read "SEASON 1 / 3"
87:   // during season 3. While the pair is active and this page has no authoritative view of that rivalry, js/menuExperience.js
88:   // reads "3-Season Showdown" instead of a season. A code still waiting to be joined (pending-pair) is season 1 for certain,
89:   // and so is a game screen: a page only reaches one by playing this Showdown from its START or by resuming from authority.
90:   const PMSP_GAME_SCREENS=new Set(["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary"]);
91:   function pmspSeasonUnknown(){if(!pmspSharedMarker())return false;const pair=root.CareerModePersistentNikDanielPair?.getState?.();if(!pair||pair.connectionState!=="active")return false;
92:     const screen=typeof root.getActiveScreenName==="function"?root.getActiveScreenName():null;if(PMSP_GAME_SCREENS.has(screen))return false;const rivalryId=pmspRivalryId();return !(rivalryId&&view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);}
```
### lines 166-170
```javascript
166:   function pmspCanContinue(){
167:     const season=pmspEnsureCursor(),state=view?.state;if(!season||!state||state.terminal||!pmspHistoryWitnessed())return false;
168:     return Number.isInteger(state.acceptedSeasons)&&state.acceptedSeasons>=season&&season<pmspFinalSeason(state);
169:   }
170:   function pmspTerminalWitnessed(){const season=pmspEnsureCursor(),state=view?.state;return Boolean(season&&state?.terminal===true&&state.acceptedSeasons===pmspFinalSeason(state)&&season===pmspFinalSeason(state)&&pmspHistoryWitnessed());}
```
### lines 202-208
```javascript
202:   async function pmspRefreshNow(request=pmspRequest()){
203:     if(!request||!pmspSharedMarker())return null;await pmspEnsureDependencies();if(!pmspContextMatches(request))return null;
204:     await setupApi.refresh();if(!pmspContextMatches(request))return null;
205:     const result=pmspResult(await provider.read(await pmspProviderOptions(request)));if(!pmspContextMatches(request))return null;
206:     if(result.runtimeRevision!=="1.9.1-r13"||String(result.rivalryId)!==request.rivalryId||!["SEASON_READY","SHOWDOWN_COMPLETE"].includes(result.phase)||result.state.runtimeRevision!=="1.9.1-r13"||result.state.rivalryId!==request.rivalryId)pmspFail("MULTI_SEASON_PROJECTION_INVALID");
207:     view=result;contextKey=request.key;pmspNoteLiveSeason(request.rivalryId,Number(result.state.acceptedSeasons));pmspKeepForStandings(request.rivalryId,result);const cursor=pmspEnsureCursor();if(cursor>result.state.acceptedSeasons+1)pmspFail("MULTI_SEASON_CURSOR_AHEAD_OF_AUTHORITY");pmspRender();pmspDecorateDashboard();pmspAnnounce(request);return view;
208:   }
```
### lines 220-231
```javascript
220:   function pmspRefresh(){const request=pmspRequest();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;contextKey=request.key;busy=true;const current=pmspRefreshNow(request).then(value=>{if(pmspContextMatches(request)){lastErrorCode="";lastErrorKey="";heldErrorKey="";}return value;},error=>{const code=String(error?.code||"MULTI_SEASON_REFRESH_FAILED").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);if(!pmspContextMatches(request))return null;const key=`${request.key}|${code}`;lastErrorCode=code;if(key!==lastErrorKey&&key!==heldErrorKey){heldErrorKey=key;return null;}heldErrorKey="";if(key!==lastErrorKey)pmspReport("Could not refresh season progress",error);lastErrorCode=code;lastErrorKey=key;return null;}).finally(()=>{busy=false;if(refreshPromise===current)refreshPromise=null;pmspRender();if(wakePending){wakePending=false;root.setTimeout?.(pmspWake,0);}});refreshPromise=current;return current;}
221:   async function pmspAdvance(){
222:     if(busy&&refreshPromise){try{await refreshPromise;}catch(_error){}}
223:     if(busy||!pmspCanContinue())return false;const request=pmspRequest();if(!request)return false;const state=view.state,season=pmspEnsureCursor();
224:     if(season>=pmspFinalSeason(state))return false;exposedSeason=season+1;pmspMarkContinued(request.rivalryId,exposedSeason);pmspRender();
225:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:season,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons}}));}catch(_error){}
226:     if(typeof root.navigateTo==="function")await root.navigateTo("dashboard",{addToHistory:false});pmspDecorateDashboard();
227:     // Job 33 (R2): go straight on to the new season's Shared Transfer Challenge (the same open() the dashboard button runs).
228:     // Opening is a read plus navigation; Daniel still taps START SHARED 15-MINUTE WINDOW. On failure the dashboard button stays.
229:     try{const transfer=root.CareerModeProductionSharedTransferChallenge;if(transfer&&typeof transfer.open==="function"){if(typeof transfer.install==="function")transfer.install();await transfer.open();}}catch(_error){}
230:     return true;
231:   }
```
### lines 256-264
```javascript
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
### lines 269-284
```javascript
269:   // asks this module) re-read this season's commit (1 document + 1 Rules lookup per phone) on every screen, ~100 billed
270:   // reads a season. A season already known to be terminal is always due. The accepted count only moves when both managers commit and acknowledge a season,
271:   // on the Season Results and Review screens, and that move also arrives as an event (wait context, history convergence,
272:   // setup, visibility), which still wakes a read at once. So while this page already holds the season for this context and
273:   // shows only a setup, Career Start, season-start (dashboard: Chamber Men, Prime Pack, Russian Roulette, squads) or Transfer
274:   // War screen, the timed check stands down; on Season Results / Review, the summary and every other screen it runs as before.
275:   const PMSP_QUIET_SCREENS=["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge"],PMSP_DUE_SCREENS=["seasonEntry","seasonSummary"];
276:   function pmspShown(id){const el=pmspField(id);return Boolean(el&&!el.classList.contains("hidden"));}
277:   function pmspPollDue(){
278:     const request=pmspRequest();if(!request)return false;
279:     if(!view?.state||contextKey!==request.key||String(view.rivalryId||"")!==request.rivalryId)return true;
280:     if(view.state.terminal===true)return true;
281:     if(PMSP_DUE_SCREENS.some(pmspShown))return true;
282:     return !PMSP_QUIET_SCREENS.some(pmspShown);
283:   }
284:   function pmspWake(){if(busy){wakePending=true;return;}if(!pmspSharedMarker()||root.document?.visibilityState==="hidden")return;void pmspRefresh();}
```
### lines 295-295
```javascript
295:   return Object.freeze({quietNow:()=>{try{return !pmspPollDue();}catch(_error){return false;}},upgradeHold:Object.freeze({note:pmspNoteLiveSeason,holds:pmspHoldsForReview,continuedInto:pmspContinuedInto,markContinued:pmspMarkContinued}),lastError:()=>lastErrorCode,contractVersion:1,feature:"ssjr-production-shared-multi-season-progression",productionEnabled:true,runtimeRevision:"1.9.1-r13",supportedLengths:Object.freeze([1,3,5,10]),requiresHistoryConvergence:true,requiresVisibleHistoryWitnessBeforeAdvance:true,exactOnceLocalCursor:true,replaysAcceptedSeasonsFromOneOnFreshRuntime:true,resumesAuthoritativeSeasonAfterFreshSession:true,fixedClubs:true,continueOpensNextTransferChallenge:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,install:pmspInstall,refresh:pmspRefresh,getState:()=>view,resolveSeason:pmspResolveSeason,seasonUnknown:pmspSeasonUnknown,nameSeason:pmspNameSeason,decorateDashboard:pmspDecorateDashboard,canContinue:pmspCanContinue,continueToNextSeason:pmspAdvance,resumeFromAuthority:pmspResumeFromAuthority,releaseHeldSeason:pmspReleaseHeldSeason,isActive:pmspSharedMarker});
```

(End of packet G2. Answer with the report only.)

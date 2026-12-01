# Fable 5.2 red-team job FR1: Season commit and next season: exactly once, never held back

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
3.0 changed how each phone waits for the rival during the one shared Season Commit and how it moves on:
- **W8 listener rebuild (#1582, #1588):** a wait listener that dies on a passing network error is rebuilt after 2 s, 8 s, 30 s, then every 60 s (a Rules refusal or the daily limit keeps 60 s). A cached (`fromCache`) copy marks the listener not live.
- **Commit wait check (#1596):** while a phone waits on the rival's LOCK or CONFIRM, its 15 s check keeps running even when the wait listener looks healthy (it asks `readServerNext(commit)` first): every 15 s for 3 minutes, then every 60 s. The 3 s check still stands down while the listener looks healthy.
- **Read cut A (#1608):** Multi Season's 15 s timer and Final Reconciliation stand down on "quiet" screens (`quietNow()`: New Showdown, Career Start, the season-start dashboard, Transfer War), and wake from events instead.
- **W3 tap memory (#1592):** LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on the device before they are sent; a tab that died before the answer resends the same tap once after its own read, only while that read shows the step still open.
- **W5 reset (#1577, #1584):** a new Showdown on the same page clears every module's page memory, including the W8 back-off count.
Nik's bar: a season commits exactly once, both phones reach CONFIRM SEASON and then the next season (or the end) without a tap they didn't make, and no wait sits for good on a silent listener.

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
- Then one block per finding: ID (FR1-01, FR1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Zero or two commits.** Can a season get no commit (stuck for good) or a second commit/acknowledgement (double count)? Cover: both phones tapping at the same instant, a double tap, a retry after `SEASON_COMMIT_STALE_BASE_REVISION`, a tap-memory resend racing a manual tap on a reopened tab, Daniel's one-tap LOCK & CONFIRM where the commit lands but the acknowledgement write fails or the tab dies between them, and two tabs of the same manager.
2. **Held back for good.** Can a phone sit on WAITING FOR DANIEL / WAITING FOR NIK (or keep CONFIRM SEASON hidden) for good after the rival's move landed? Trace `psscWaitHealthy`, `psscFastPollDue`, `psscWaitCheck` and its 15 s / 60 s pace, the W8 back-off (`psscWaitRetryMs`, `fsbWaitFail`), `waitReturn` after the page was hidden and shown again, the phone going offline and back, and the daily-limit / permission branch that keeps 60 s.
3. **Quiet screens (Cut A).** With `quietNow()` true, can the next season never start, or start on one phone only, because no event arrives (for example the rival acknowledged while this phone sat on Transfer War or the dashboard of the NEXT season, or the page was hidden)? Is a terminal season (last season or Sacked) always due? Can Final Reconciliation keep a stale held view?
4. **Tap memory.** Can a tap note be resent in the wrong season, the wrong role or a new Showdown, resent twice (reload loop, two tabs), or block the manager's own later tap? Can the coordinator's note be cleared after the commit but before his own acknowledgement, leaving him without CONFIRM SEASON? Does a resend ever write a step that is already done?
5. **Next season or the end.** After both acknowledgements, do both phones reach CONTINUE TO SEASON N+1 (or Final Winner) exactly once, from the shared record, with the right season number, including when one phone continued and the other reloaded, and on a fresh page after a W5 reset? Do the Rules ever refuse a normal commit or acknowledgement (at season 10, or with revision 3), or accept one out of order?

## Known (do not report)
- A season is accepted only when Daniel commits and both acknowledge; Daniel's LOCK & CONFIRM SEASON is one tap with two writes (commit, then his acknowledgement).
- An ACKNOWLEDGED commit (revision 3) never changes again (Rules), so later callers reuse it without a read (Job 33).
- The 3 s check stands down while the wait listener looks healthy, by design; the 15 s wait check is the backstop (#1596).
- The Champion due note `cms.championPending.v1` is written on the final season's tap before any write, by design (r96 F3).
- CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season (no second Gazette).
- Old saves, older builds and mixed versions are out of scope (pre-launch).

## Files

## FILE: js/productionSharedSeasonCommit.js (365 lines in total)
### lines 47-52
```javascript
47:   function psscRequestContext(){const showdown=psscShowdown(),setup=psscSetupState(),rivalryId=String(showdown?.sharedJourney?.rivalryId||setup?.rivalryId||"").trim();let seasonNumber;try{seasonNumber=psscSeason();}catch(_error){return null;}const saveId=String(showdown?.id||showdown?.saveId||"").trim(),key=rivalryId?`${saveId||"shared"}|${rivalryId}:season_${seasonNumber}`:"";return key?Object.freeze({key,rivalryId,seasonNumber}):null;}
48:   function psscContextMatches(request){const current=psscRequestContext();return Boolean(request&&current&&request.key===current.key);}
49:   function psscResultsPublished(request=psscRequestContext()){const results=psscResultsState();return Boolean(request&&results&&results.state?.phase==="RESULTS_READY"&&results.state?.revision===2&&Number(results.seasonNumber)===request.seasonNumber&&String(results.rivalryId||"")===request.rivalryId);}
50:   function psscResultsReady(request=psscRequestContext()){const results=psscResultsState();return Boolean(psscResultsPublished(request)&&results.allResults?.playerOne&&results.allResults?.playerTwo);}
51:   function psscResultError(result,message){if(result&&result.ok===true)return result;const error=new Error(message||"The season request was rejected.");error.code=result&&result.code||"SEASON_COMMIT_PROVIDER_FAILED";throw error;}
52:   function psscWithTimeout(promise,ms,code){let timer=null;const timeout=new Promise((_,reject)=>{timer=root.setTimeout?.(()=>{const error=new Error("The Shared Season Commit check took too long. Check your connection and retry.");error.code=code;reject(error);},ms);});return Promise.race([promise,timeout]).finally(()=>{if(timer!==null)root.clearTimeout?.(timer);});}
```
### lines 123-363
```javascript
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
199:   function psscTapScope(kind,request,role=view?.managerRole){return request&&PSSC_TAP_STEP[kind]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSSC_TAP_STEP[kind],role}:null;}
200:   function psscTapNote(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.note?.(scope,{operationId:psscRandomOperationId().replace(/^season_commit_op_/,"tap_")});}catch(_error){}}
201:   function psscTapClear(kind,request){try{const scope=psscTapScope(kind,request);if(scope)psscTapMemory()?.clear?.(scope);}catch(_error){}}
202:   // Codex #1592: LOCK & CONFIRM SEASON is one tap with two writes, so its note stays open until his own acknowledgement is there.
203:   function psscTapPending(kind,current){if(!current||current.phase==="ACKNOWLEDGED")return false;if(kind==="commit")return current.managerRole===current.coordinatorRole&&(!current.committed||!current.ownAcknowledged);return Boolean(current.committed)&&!current.ownAcknowledged;}
204:   let tapResendKey="";
205:   function psscTapResend(request){
206:     if(!request||!view||contextKey!==request.key||busy)return false;
207:     const memory=psscTapMemory();if(!memory){void psscTapMemoryLoad().then(loaded=>{if(loaded&&psscContextMatches(request))psscTapResend(request);});return false;}
208:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
209:     for(const kind of ["commit","acknowledge"]){
210:       const scope=psscTapScope(kind,request);if(!scope||!memory.peek?.(scope))continue;
211:       const note=memory.takeForResend(scope,{pending:psscTapPending(kind,view)&&psscResultsReady(request),live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
212:       if(!note)continue;
213:       const once=`${request.key}|${kind}`;if(tapResendKey===once)return false;tapResendKey=once;
214:       if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(psscContextMatches(request))void psscMutate(kind,{resend:true});},0);
215:       return true;
216:     }
217:     return false;
218:   }
219:   async function psscMutate(kind,{resend=false}={}){
220:     if(busy)return false;const request=psscRequestContext();if(!request)return false;psscMarkChampionDueIfFinal(request);if(!resend)psscTapNote(kind,request);busy=true;readGeneration+=1;psscSetError("");pendingErrorKind="";psscRender();
221:     let stage=kind;
222:     try{
223:       return await psscQueue(async()=>{
224:         const ctx=await psscProviderContext(request);if(!psscContextMatches(request))return false;let current=psscResultError(await provider.read(ctx.options));
225:         if(!psscContextMatches(request))return false;
226:         if(!psscSatisfied(kind,current)){if(!await psscWrite(kind,ctx,request,current))return false;if(kind==="commit")stage="acknowledge";current=psscResultError(await provider.read(ctx.options));if(!psscContextMatches(request))return false;}
227:         psscBind(current,ctx,request);if(kind!=="commit"||psscSatisfied("acknowledge",current))psscTapClear(kind,request);
228:         // One tap for the coordinator: COMMIT & ACKNOWLEDGE records his own acknowledgement right after the commit (each write keeps its own operationId and stale retry).
229:         // If this second half fails, the committed view shows the existing CONFIRM SEASON button (only this R7 case re-reads
230:         // at once; a manager's own ACKNOWLEDGE failure keeps its error until the next read, exactly as before).
231:         if(kind!=="commit"||current.managerRole!==current.coordinatorRole||psscSatisfied("acknowledge",current))return true;
232:         stage="acknowledge";
233:         if(!await psscWrite("acknowledge",ctx,request,current))return false;
234:         try{await psscRefreshNow(request);}catch(_error){psscRefresh().catch(()=>{});}return true;
235:       });
236:     }catch(error){if(psscContextMatches(request)){pendingErrorKind=stage;if(stage==="acknowledge"&&view&&contextKey===request.key&&!view.committed)view={...view,committed:true};psscSetError(error.message||error.code||"Confirming the season failed.");psscReport("Could not confirm the season",error);if(kind==="commit"&&stage==="acknowledge")void psscRefresh().catch(()=>{});}return false;}
237:     // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
238:     finally{psscTapClear(kind,request);busy=false;if(psscContextMatches(request))psscRender();}
239:   }
240:   function psscCapture(event){const target=event.target&&event.target.closest&&event.target.closest("button");if(!target||target.id!==ACTION_ID||!psscSharedMarker())return;const screen=psscField("seasonEntry");if(!screen||screen.classList.contains("hidden"))return;event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();if(target.disabled)return;const request=psscRequestContext();if(!request||contextKey!==request.key||!view||!psscResultsReady(request)){void psscRefresh().catch(()=>{});return;}void psscMutate(view.committed?"acknowledge":"commit");}
241:   // All three waiting screens share the same season authority; navigation does not end the partner wait.
242:   function psscWaitScreen(){return ["seasonEntry","mainMenu","standings"].some(id=>{const node=psscField(id);return node&&!node.classList.contains("hidden");});}
243:   // A Results/Commit listener alone cannot cover Setup, session, later commits or terminal authority.
244:   // These listeners live only for the wait, share its existing health/fallback cadence, and never poll.
245:   // A hidden page stops them (keep=true) and the same wait attaches them again when it returns (psscWaitReturn); their first
246:   // server delivery is the new baseline and answers the return check's reads of the same documents (one read each).
247:   // An ACKNOWLEDGED revision-3 commit can never change again (Rules), so the next attach leaves it out.
248:   // Fable job 3 F3-02: only the waited season's commit and the next one are watched. An earlier season is ACKNOWLEDGED before
249:   // this one starts, and a commit after the next cannot exist before the next is ACKNOWLEDGED, which needs this phone. Before,
250:   // a 10-season Showdown attached one listener per season on each new wait (measured on season 1: 58 billed to 42).
251:   // The season is part of the key, so a wait on the next season attaches its own pair.
252:   let waitContext=null,waitReturn=null;const waitSettled=new Set(),WAIT_PENDING_GRACE_MS=10000;
253:   // Phoenix W8 (r100): authority listeners that die on a passing network error are built again after 2 s, then 8 s, then 30 s
254:   // (a Rules refusal or the daily limit keeps the full minute); a healthy set starts the count again.
255:   const WAIT_BACKOFF_MS=Object.freeze([2000,8000,30000]);let waitFailures={key:"",count:0};
256:   function psscWaitRetryMs(key,error){const code=String(error?.code||"").toLowerCase();if(waitFailures.key!==key)waitFailures={key,count:0};waitFailures.count+=1;if(root.CareerModeFirestoreBudget?.isQuotaError?.(error)||/permission|unauthenticated|resource-exhausted/.test(code))return 60000;return WAIT_BACKOFF_MS[waitFailures.count-1]??60000;}
257:   function psscDropWaitContext(keep=false){const held=waitContext,budget=root.CareerModeFirestoreBudget;waitContext=null;if(keep===true&&held&&!held.failed)waitReturn={key:held.key,watching:held.watching};else if(keep!==true||held){waitReturn=null;budget?.returnListen?.([]);}if(!held)return;for(const stop of held.stops.values())try{stop();}catch(_error){}held.stops.clear();budget?.listened?.();}
258:   function psscWaitReturn(){const back=waitReturn,request=psscRequestContext();waitReturn=null;if(back&&request&&psscWaitScreen()&&!root.CareerModeFirestoreBudget?.paused?.())psscWaitContext(request,back.watching,back.key);else root.CareerModeFirestoreBudget?.returnListen?.([]);}
259:   function psscContextWake(){try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-wait-context-change"));}catch(_error){}}
260:   function psscWaitContext(request,watching,returnKey){
261:     const setup=psscSetupState(),runtime=root.CareerModeProductionFirebaseRuntime,budget=root.CareerModeFirestoreBudget;
262:     const key=`${request.rivalryId}|${setup?.accountId}|${setup?.deviceId}|${setup?.sessionId}|season_${request.seasonNumber}`;
263:     if(returnKey!==undefined&&returnKey!==key){budget?.returnListen?.([]);return false;}
264:     if(waitContext?.key===key){
265:       const held=waitContext;
266:       if(held.failed&&Date.now()>=held.retryAt)psscDropWaitContext();
267:       else if(watching!==held.watching){
268:         // One listener per document: the wait listener now watches this one, so its authority listener stops. A document
269:         // the wait listener stops watching gets its authority listener back (rebuild).
270:         const old=held.watching;held.watching=watching;
271:         if(held.paths?.includes(old)&&!waitSettled.has(old))psscDropWaitContext();
272:         else{const stop=held.stops.get(watching);held.stops.delete(watching);if(stop)try{stop();}catch(_error){}if(held.pending?.delete(watching))held.ready=!held.failed&&held.pending.size===0;return held.ready&&!held.failed;}
273:       }else return held.ready&&!held.failed;
274:     }
275:     if(waitContext)psscDropWaitContext();
276:     const held={key,watching,stops:new Map(),ready:false,failed:false,retryAt:0,returnUntil:returnKey===undefined?0:Date.now()+10000};waitContext=held;
277:     const fail=error=>{if(waitContext!==held)return;held.failed=true;held.ready=false;held.retryAt=Date.now()+psscWaitRetryMs(key,error);for(const stop of held.stops.values())try{stop();}catch(_error){}held.stops.clear();/* r86 red team #19: the context listeners take the rivalry and Session back while these wait to retry. */budget?.returnListen?.([]);budget?.listened?.();budget?.noteError?.(error);};
278:     Promise.resolve().then(async()=>{
279:       const services=await runtime?.ensureAccountServices?.();if(waitContext!==held)return;
280:       if(!services?.ok||!setup?.sessionId||services.auth?.currentUser?.uid!==setup.accountId)throw new Error("Waiting context is unresolved.");
281:       let sdk=services.firestoreSdk;
282:       if(typeof sdk?.onSnapshot!=="function"){
283:         const url=runtime?.firebaseFirestoreModule;
284:         if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))throw new Error("Waiting listener SDK is unavailable.");
285:         sdk=await import(url);
286:       }
287:       // r85: every delivery of these listeners is counted once by the budget layer's read meter.
288:       sdk=(budget?.meterSdk||(s=>s))(sdk);
289:       if(waitContext!==held)return;
290:       const base=`rivalries/${request.rivalryId}`,paths=[base,`${base}/sharedSetup/authoritative`,`${base}/sessions/${setup.sessionId}`];
291:       const total=Number(setup.setup?.totalSeasons);
292:       if([1,3,5,10].includes(total))for(let n=request.seasonNumber;n<=Math.min(total,request.seasonNumber+1);n++)paths.push(`${base}/seasonCommits/season_${n}`);
293:       held.paths=paths;
294:       const pending=held.pending=new Set(paths.filter(path=>path!==held.watching&&!waitSettled.has(path)));let queued=false,sessionChanged=false,dirty=false,notified=false;
295:       budget?.returnListen?.([...pending]);
296:       const wake=(changed=false)=>{dirty=dirty||changed;if(queued)return;queued=true;Promise.resolve().then(async()=>{queued=false;if(waitContext!==held||held.failed)return;if(dirty){dirty=false;root.CareerModeFirestoreBudget?.forgetContext?.();}if(sessionChanged){sessionChanged=false;try{await root.CareerModeSparkRemoteJoining?.refreshSession?.();}catch(_error){}}if(waitContext===held&&!held.failed)psscContextWake();});};
297:       for(const path of pending){
298:         let serial;
299:         const stop=sdk.onSnapshot(sdk.doc(services.firestore,path),{includeMetadataChanges:true},snapshot=>{
300:           if(waitContext!==held||held.failed)return;
301:           /* r86 red team #18: a cached copy (the SDK delivers one first on a return) no longer hands the waiting reads back to the server: they wait for this listener's server copy (the budget layer gives up after 5 s). */if(snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites){held.ready=false;pending.add(path);return;}
302:           const value=snapshot.exists()?snapshot.data():null,next=JSON.stringify(value),changed=serial!==undefined&&serial!==next;
303:           if(serial===undefined)budget?.listened?.(path,snapshot);
304:           if(/\/seasonCommits\/season_\d+$/.test(path)&&value?.phase==="ACKNOWLEDGED"&&value.revision===3)waitSettled.add(path);/* r86: a confirmed Setup (revision 6) never changes again either, and the budget layer keeps it. */if(/\/sharedSetup\/authoritative$/.test(path)&&value?.revision===6&&value?.phase==="SHOWDOWN_CONFIRMED")waitSettled.add(path);
305:           if(serial!==undefined&&changed&&(path===base||path===`${base}/sessions/${setup.sessionId}`))sessionChanged=true;
306:           serial=next;pending.delete(path);held.ready=pending.size===0;
307:           if(changed)wake(true);
308:           if(held.ready&&!notified){notified=true;if(waitFailures.key===key)waitFailures.count=0;wake();}
309:         },fail);
310:         if(held.failed)stop();else held.stops.set(path,stop);
311:       }
312:       held.ready=pending.size===0;
313:     }).catch(fail);
314:     return false;
315:   }
316:   // Fable job 3 F3-12: this phone's own write of the watched document leaves the same wait listener attached but not live
317:   // (pending writes, dirty) until the server's copy arrives. For up to WAIT_PENDING_GRACE_MS the authority listeners are kept
318:   // (the wait still reports not healthy, so every fallback check runs as before); a lost or replaced wait listener drops them at once.
319:   function psscWaitHealthy(){const request=psscRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();const waited=Boolean(request&&["seasonResults","seasonCommits"].some(collection=>live?.watching===`rivalries/${request.rivalryId}/${collection}/season_${request.seasonNumber}`));const healthy=Boolean(request&&root.document?.visibilityState!=="hidden"&&!root.CareerModeFirestoreBudget?.paused?.()&&live?.watchHealthy&&waited);if(!healthy){const hidden=root.document?.visibilityState==="hidden",now=Date.now(),held=waitContext,usable=Boolean(request&&!hidden&&!root.CareerModeFirestoreBudget?.paused?.());if(held&&usable&&waited&&held.watching===live.watching&&!held.failed&&!held.pendingSince)held.pendingSince=now;if(!(usable&&held&&(held.returnUntil>now||waited&&held.watching===live.watching&&!held.failed&&now-held.pendingSince<WAIT_PENDING_GRACE_MS)))psscDropWaitContext(hidden);return false;}if(waitContext)waitContext.pendingSince=0;return ![root.CareerModeProductionSharedMultiSeasonProgression,root.CareerModeProductionSharedFinalReconciliation,root.CareerModeProductionSharedJourneyReconnect,root.CareerModeProductionSharedTerminalClose].some(api=>api?.productionEnabled===true)||psscWaitContext(request,live.watching);}
320: 
321:   function psscWaitingKey(){
322:     const screen=psscField("seasonEntry"),request=psscRequestContext();if(!psscWaitScreen()||!view||!request||contextKey!==request.key||!psscResultsReady(request))return "";
323:     if(!view.committed&&view.managerRole!==view.coordinatorRole)return `${contextKey}|commit`;
324:     if(view.committed&&view.ownAcknowledged&&view.phase!=="ACKNOWLEDGED")return `${contextKey}|acknowledge`;
325:     return "";
326:   }
327:   function psscFastPollDue(){const key=psscWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
328:   // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
329:   // timer checks stop while that listener is healthy; deliveries still wake the provider immediately.
330:   function psscWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(psscWaitScreen()&&psscResultsReady()&&view?.phase!=="ACKNOWLEDGED"?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`:null)(psscRequestContext()):null);}catch(_error){path=null;}return budget.watchWaitPoint("season-commit",path,psscWaitWake);}
331:   function psscWaitWake(){const inflight=refreshPromise;if(inflight){const again=()=>{if(!busy)void psscTick(true);};inflight.then(again,again);return;}if(!busy){void psscTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void psscTick(true);},400);}
332:   // Phoenix r100 (B6's one-off stall, lead thread): while this phone waits on the rival's lock or confirm, both timed checks
333:   // stop as long as the wait listener looks healthy, and "healthy" has no confirm window of its own (a cached copy ends it at
334:   // once, silence never does). So one late or lost delivery of the commit could hold CONFIRM SEASON back until the screen was
335:   // touched. During that wait the 15 s check keeps running and reads the commit from the server (readServerNext, so no copy the
336:   // listener left behind is reused); the 3 s check stays held back. One light commit read per 15 s on the waiting phone for the
337:   // first 3 minutes of the wait (FAST_POLL_WINDOW_MS), then one per 60 s (lead: ~19 reads in a 10-minute wait); a delivery still
338:   // wakes the screen at once.
339:   function psscWaitCheckPath(){try{if(!psscWaitingKey())return "";const request=psscRequestContext();return request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`:"";}catch(_error){return "";}}
340:   const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;
341:   function psscWaitCheck(){const path=psscWaitCheckPath();if(!path){waitCheckKey="";return;}if(busy||root.document?.visibilityState==="hidden"||root.navigator?.onLine===false)return;const key=psscWaitingKey(),now=Date.now();if(key!==waitCheckKey){waitCheckKey=key;waitCheckSince=now;waitCheckLast=0;}if(now-waitCheckSince>=FAST_POLL_WINDOW_MS&&now-waitCheckLast<WAIT_CHECK_SLOW_MS-1000)return;waitCheckLast=now;try{root.CareerModeFirestoreBudget?.readServerNext?.(path);}catch(_error){}void psscTick(true);}
342:   // Fable FR1-01 (r100): a failed full check drops the view (SEASON CHECK FAILED), and with no view the wait check reads
343:   // nothing while the wait listener can still look healthy, so a silent listener held the phone until a tap. The wait check
344:   // above is light (a failed light read keeps the view, and the next wait check reads again); and while a failed read of this
345:   // season is shown, the 15 s timer runs the full check whatever the listener says, until a read lands. Page memory only.
346:   function psscReadErrorHeld(){const request=psscRequestContext();return Boolean(request&&!view&&readErrorKey&&readErrorKey===request.key);}
347:   // Phoenix (r100, Nik 2026-11-24 15:35 UTC): the W8 "· LIVE" / "· CHECKED h:mm PM" wait-line words are dropped; Phoenix stays in
348:   // the background. The W8 listener rebuild (back-off) is unchanged.
349:   function psscFastTick(){psscWatchWait();if(psscWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!psscFastPollDue())return;void psscTick(true);}
350:   // r75: the 15 s check of the visible Season Commit screen reads the shared commit from the server (see Transfer).
351:   // r84: no commit exists before both results are published, so the fresh read starts then (before, it ran every check of the
352:   // results wait: ~37 billed reads/min for both phones); a healthy listener on the commit replaces it.
353:   function psscScreenFresh(){try{const request=psscRequestContext();if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)&&psscResultsReady(request)){const path=`rivalries/${request.rivalryId}/seasonCommits/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}catch(_error){}}
354:   async function psscTick(light=false){if(!psscSharedMarker()||busy||root.document?.visibilityState==="hidden")return;const screen=psscField("seasonEntry");if(!psscWaitScreen())return;psscRender();if(view?.phase==="ACKNOWLEDGED"&&contextKey===psscRequestContext()?.key)return;if(light!==true)psscScreenFresh();try{await psscRefresh(light===true);}catch(_error){}}
355:   function psscAttachHeadingObserver(){
356:     if(!root.MutationObserver||!root.document)return false;const heading=psscField("seasonReviewHeading");if(!heading)return false;if(headingObserver)return true;
357:     headingObserver=new root.MutationObserver(()=>void psscTick());headingObserver.observe(heading,{childList:true,characterData:true,subtree:true});return true;
358:   }
359:   function psscInstallObservers(){if(psscAttachHeadingObserver()||!root.MutationObserver||!root.document?.documentElement)return;bootstrapObserver=new root.MutationObserver(()=>{if(psscAttachHeadingObserver()){bootstrapObserver.disconnect();bootstrapObserver=null;}});bootstrapObserver.observe(root.document.documentElement,{childList:true,subtree:true});}
360:   function psscInstall(){if(installed)return true;installed=true;for(const event of ["career-mode-connected-account-state-change","career-mode-firestore-quota"])root.addEventListener?.(event,()=>psscDropWaitContext());root.addEventListener?.("career-mode-shared-wait-context-change",()=>void psscTick());root.document?.addEventListener?.("visibilitychange",()=>{if(root.document.visibilityState==="hidden")psscDropWaitContext(true);else psscWaitReturn();});if(root.document)root.document.addEventListener("click",psscCapture,true);psscInstallObservers();root.addEventListener?.("career-mode-shared-season-cursor-change",()=>void psscTick());if(typeof root.setInterval==="function"){root.setInterval(()=>{if(!psscWaitHealthy()||psscReadErrorHeld())void psscTick();else psscWaitCheck();},POLL_MS);root.setInterval(psscFastTick,FAST_POLL_MS);}if(typeof root.setTimeout==="function")root.setTimeout(()=>void psscTick(),0);return true;}
361: 
362:   // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
363:   try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["season-commit"]=()=>{psscDropWaitContext();waitSettled.clear();view=null;contextKey="";refreshRequestKey="";errorMessage="";pendingErrorKind="";readError="";readErrorKey="";readGeneration+=1;heldReportKey="";fastWaitKey="";fastWaitSince=0;waitFailures={key:"",count:0};};}catch(_error){}
```

## FILE: js/sparkSharedSeasonCommit.js (140 lines in total)
### lines 60-137
```javascript
60:   // R94-02: a draw 2 Showdown also stores `stops`; older ones keep the exact 15 keys (protocol module owns both lists).
61:   function scpAssertSetup(value,rivalryId,seasonNumber){const setup=scpModules.setupModule;scpExact(value,setup&&typeof setup.ledgerKeys==="function"?setup.ledgerKeys(value):SETUP_LEDGER_KEYS,"SEASON_COMMIT_SETUP_NOT_CONFIRMED");if(setup&&typeof setup.ledgerStopsValid==="function"&&!setup.ledgerStopsValid(value))scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");if(value.schemaVersion!==1||value.objectType!=="sharedSetupLedger"||value.rivalryId!==rivalryId||value.revision!==6||value.phase!=="SHOWDOWN_CONFIRMED"||!ROLES.includes(value.coordinatorRole)||![1,3,5,10].includes(value.totalSeasons)||seasonNumber>value.totalSeasons||!Array.isArray(value.confirmedRoles)||value.confirmedRoles.length!==2||!ROLES.every(role=>value.confirmedRoles.includes(role)))scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");for(const key of ["operationIds","operationTypes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==6)scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");}if(JSON.stringify(value.operationTypes)!==JSON.stringify(["open","commit-league","commit-clubs","commit-length","confirm","confirm"])||value.baseRevisions.some((base,index)=>base!==index)||value.actorRoles.slice(0,4).some(role=>role!==value.coordinatorRole))scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");return value;}
62:   function scpAuthority({rivalryId,rivalry,role,sessionId,deviceId,hostRole}){const slot=rivalry.slots.find(item=>item.slotId===role),host=rivalry.slots.find(item=>item.slotId===hostRole);if(!slot||!host)scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");return {rivalryId,connectionState:"active",managerSlots:rivalry.slots.map(item=>({slotId:item.slotId,accountId:item.accountId,profileId:item.profileId,saveId:item.saveId,accountState:"active",entitlementState:"active"})),actor:{accountId:slot.accountId,deviceId,deviceState:"active",managerRole:role,profileId:slot.profileId,saveId:slot.saveId},session:{sessionId,rivalryId,state:"active",hostAccountId:host.accountId,memberAccountIds:[...rivalry.authorized],expiresAtEpochMs:Number.MAX_SAFE_INTEGER},nowEpochMs:0};}
63:   async function scpRebuildSetup(ledger,rivalry,rivalryId,sessionId,deviceId,cryptoImpl){
64:     if(!scpModules.setupModule||typeof scpModules.setupModule.createProtocol!=="function"||!scpModules.catalogModule||!scpModules.catalogModule.catalog)scpFail("SEASON_COMMIT_SETUP_PROTOCOL_UNAVAILABLE");
65:     const protocol=await scpModules.setupModule.createProtocol({catalog:scpModules.catalogModule.catalog,cryptoImpl});let state=null;
66:     for(let index=0;index<ledger.revision;index+=1){const role=ledger.actorRoles[index],authority=scpAuthority({rivalryId,rivalry,role,sessionId,deviceId,hostRole:ledger.coordinatorRole});let command;try{command=await protocol.ledgerCommand({state,ledger,index});}catch(_error){scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");}const applied=await protocol.apply({state,authority,command});if(!applied.ok)scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");state=applied.state;}
67:     if(!state||state.phase!=="SHOWDOWN_CONFIRMED"||state.revision!==6)scpFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");return state;
68:   }
69:   function scpAssertPublicResults(value,rivalryId,seasonNumber){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonResults"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.runtimeRevision!=="1.9.1-r9"||value.phase!=="RESULTS_READY"||value.revision!==2)scpFail("SEASON_COMMIT_RESULTS_NOT_READY");for(const key of ["publishedRoles","operationIds","operationHashes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==2)scpFail("SEASON_COMMIT_RESULTS_NOT_READY");}if(new Set(value.publishedRoles).size!==2||!ROLES.every(role=>value.publishedRoles.includes(role))||new Set(value.operationIds).size!==2||value.operationIds.some(id=>!RESULT_OPERATION.test(id))||value.operationHashes.some(hash=>!HASH.test(hash))||value.baseRevisions.some((base,index)=>base!==index)||value.actorRoles.some(role=>!ROLES.includes(role)))scpFail("SEASON_COMMIT_RESULTS_NOT_READY");return value;}
70:   function scpAssertPrivateResult(value,rivalryId,seasonNumber,role,teamCount){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonResultRole"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.managerRole!==role||!RESULT_OPERATION.test(value.operationId||"")||!HASH.test(value.commandHash||""))scpFail("SEASON_COMMIT_RESULTS_NOT_READY");return {...value,result:scpResult(value.result,teamCount)};}
71: 
72:   async function scpReadyState(publicResult,privateResults,teamCount,cryptoImpl){
73:     const receipts=publicResult.actorRoles.map((role,index)=>{const own=privateResults[role];if(!own||own.operationId!==publicResult.operationIds[index]||publicResult.publishedRoles[index]!==role)scpFail("SEASON_COMMIT_RESULTS_NOT_READY");return {operationId:publicResult.operationIds[index],baseRevision:publicResult.baseRevisions[index],actorRole:role,type:"publish-result",commandHash:own.commandHash};});
74:     const core={schemaVersion:1,runtimeRevision:"1.9.1-r9",seasonNumber:publicResult.seasonNumber,phase:"RESULTS_READY",revision:2,publishedRoles:[...publicResult.publishedRoles],results:{playerOne:scpResult(privateResults.playerOne.result,teamCount),playerTwo:scpResult(privateResults.playerTwo.result,teamCount)},receipts};
75:     const contentHash=await scpHash(core,cryptoImpl),state={...core,contentHash};
76:     if(!scpModules.resultsModule||typeof scpModules.resultsModule.createProtocol!=="function")scpFail("SEASON_COMMIT_RESULTS_PROTOCOL_UNAVAILABLE");
77:     const protocol=await scpModules.resultsModule.createProtocol({teamCount,cryptoImpl});
78:     try{await protocol.verifyState(state);}catch(_error){scpFail("SEASON_COMMIT_RESULTS_NOT_READY");}
79:     return scpFreeze(state);
80:   }
81:   async function scpCoreFromStorage(value,ready,teamCount,cryptoImpl){
82:     scpExact(value,COMMIT_KEYS,"SEASON_COMMIT_PROVIDER_STATE_INVALID");
83:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.runtimeRevision!==RUNTIME_REVISION||value.seasonNumber!==ready.seasonNumber||!["COMMITTED","ACKNOWLEDGED"].includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>3||value.resultsRevision!==2)scpFail("SEASON_COMMIT_PROVIDER_STATE_INVALID");
84:     scpExact(value.results,ROLES,"SEASON_COMMIT_PROVIDER_STATE_INVALID");for(const role of ROLES)scpResult(value.results[role],teamCount);
85:     if(scpCanonical(value.results)!==scpCanonical(ready.results))scpFail("SEASON_COMMIT_RESULTS_REVISION_MISMATCH");
86:     for(const key of ["operationIds","operationHashes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==value.revision)scpFail("SEASON_COMMIT_PROVIDER_STATE_INVALID");}
87:     if(!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==value.revision-1)scpFail("SEASON_COMMIT_PROVIDER_STATE_INVALID");
88:     const receipts=value.operationIds.map((operationId,index)=>({operationId,baseRevision:value.baseRevisions[index],actorRole:value.actorRoles[index],type:index===0?"commit-season":"acknowledge-season",commandHash:value.operationHashes[index]}));
89:     const core={schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber:value.seasonNumber,phase:value.phase,revision:value.revision,resultsRevision:2,resultsContentHash:ready.contentHash,results:scpClone(value.results),acknowledgedRoles:[...value.acknowledgedRoles],receipts};
90:     const contentHash=await scpHash(core,cryptoImpl);return {...core,contentHash};
91:   }
92:   function scpStorageFromCore(state,{rivalryId,sessionId,deviceId,serverTimestamp}){return {schemaVersion:1,objectType:"sharedSeasonCommit",rivalryId,seasonNumber:state.seasonNumber,runtimeRevision:RUNTIME_REVISION,phase:state.phase,revision:state.revision,resultsRevision:state.resultsRevision,results:scpClone(state.results),acknowledgedRoles:[...state.acknowledgedRoles],operationIds:state.receipts.map(r=>r.operationId),operationHashes:state.receipts.map(r=>r.commandHash),baseRevisions:state.receipts.map(r=>r.baseRevision),actorRoles:state.receipts.map(r=>r.actorRole),activeSessionId:sessionId,updatedAt:serverTimestamp,updatedByDeviceId:deviceId};}
93: 
94:   async function scpContext(tx,options){
95:     const sdk=scpSdk(options),db=options.firestore,uid=scpUid(options.user),rivalryId=scpNormalizeRivalryId(options.rivalryId),sessionId=scpNormalizeSessionId(options.sessionId),deviceId=scpNormalizeDeviceId(options.deviceId),seasonNumber=scpSeason(options.seasonNumber),now=scpNow(options.nowEpochMs),seasonId=`season_${seasonNumber}`;
96:     const accountRef=scpPath(sdk,db,"accounts",uid),deviceRef=scpPath(sdk,db,"accounts",uid,"devices",deviceId),rivalryRef=scpPath(sdk,db,"rivalries",rivalryId),sessionRef=scpPath(sdk,db,"rivalries",rivalryId,"sessions",sessionId),setupRef=scpPath(sdk,db,"rivalries",rivalryId,"sharedSetup","authoritative"),publicRef=scpPath(sdk,db,"rivalries",rivalryId,"seasonResults",seasonId),p1Ref=scpPath(sdk,db,"rivalries",rivalryId,"seasonResults",seasonId,"roles","playerOne"),p2Ref=scpPath(sdk,db,"rivalries",rivalryId,"seasonResults",seasonId,"roles","playerTwo"),commitRef=scpPath(sdk,db,"rivalries",rivalryId,"seasonCommits",seasonId);
97:     scpAssertAccount(await scpGet(tx,accountRef),uid);scpAssertDevice(await scpGet(tx,deviceRef),deviceId);const rivalry=scpAssertRivalry(await scpGet(tx,rivalryRef),rivalryId,uid);scpAssertSession(await scpGet(tx,sessionRef),rivalryId,sessionId,rivalry.authorized,now);const ledger=scpAssertSetup(await scpGet(tx,setupRef),rivalryId,seasonNumber),cryptoImpl=options.cryptoImpl||root.crypto,setup=await scpRebuildSetup(ledger,rivalry,rivalryId,sessionId,deviceId,cryptoImpl),teamCount=scpTeamCount(setup);const publicResult=scpAssertPublicResults(await scpGet(tx,publicRef),rivalryId,seasonNumber);const p1=scpAssertPrivateResult(await scpGet(tx,p1Ref),rivalryId,seasonNumber,"playerOne",teamCount),p2=scpAssertPrivateResult(await scpGet(tx,p2Ref),rivalryId,seasonNumber,"playerTwo",teamCount);const ready=await scpReadyState(publicResult,{playerOne:p1,playerTwo:p2},teamCount,cryptoImpl);const stored=await scpGet(tx,commitRef);
98:     return {sdk,db,uid,rivalryId,sessionId,deviceId,seasonNumber,seasonId,actorRole:rivalry.actorRole,setup,teamCount,ready,stored,commitRef};
99:   }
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
### lines 1-81
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedSeasonCommit=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r10";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const PHASES=Object.freeze(["COMMITTED","ACKNOWLEDGED"]);
11:   const OPERATION=/^season_commit_op_[0-9a-f]{32}$/;
12:   const HASH=/^sha256:[0-9a-f]{64}$/;
13:   const RESULT_KEYS=Object.freeze(["leaguePosition","leaguePoints","leagueGoals","domesticCup","championsLeague","topScorer","topAssist"]);
14:   // r80 Europa League: optional 8th key, present only as exactly true for a manager who won it, never with championsLeague true
15:   // (checked per manager only). A result without it keeps the r79 7-key shape, and the key is copied only when present, so old hashes never change.
16:   const STATE_KEYS=Object.freeze(["schemaVersion","runtimeRevision","seasonNumber","phase","revision","resultsRevision","resultsContentHash","results","acknowledgedRoles","receipts","contentHash"]);
17: 
18:   function sscFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
19:   function sscPlain(value){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
20:   function sscExact(value,keys,code="SEASON_COMMIT_VALUE_INVALID"){if(!sscPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))sscFail(code);return value;}
21:   function sscEuropaLeague(value,code){if(!sscPlain(value))sscFail(code);const won=Object.hasOwn(value,"europaLeague");sscExact(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(Object.hasOwn(value,"primePack")?["primePack"]:[]),...(Object.hasOwn(value,"sacked")?["sacked"]:[])],code);if(won&&(value.europaLeague!==true||value.championsLeague!==false))sscFail(code);if(Object.hasOwn(value,"primePack")&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))sscFail(code);if(Object.hasOwn(value,"sacked")&&value.sacked!==true)sscFail(code);return won;}
22:   function sscClone(value){return JSON.parse(JSON.stringify(value));}
23:   function sscFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(sscFreeze);Object.freeze(value);}return value;}
24:   function sscCanonical(value){if(Array.isArray(value))return `[${value.map(sscCanonical).join(",")}]`;if(sscPlain(value))return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${sscCanonical(value[key])}`).join(",")}}`;return JSON.stringify(value);}
25:   async function sscHash(value,cryptoImpl){if(!cryptoImpl?.subtle||typeof TextEncoder==="undefined")sscFail("SEASON_COMMIT_CRYPTO_UNAVAILABLE");const digest=await cryptoImpl.subtle.digest("SHA-256",new TextEncoder().encode(sscCanonical(value)));return `sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}`;}
26:   function sscRole(value){if(!ROLES.includes(value))sscFail("SEASON_COMMIT_ROLE_INVALID");return value;}
27:   function sscTeamCount(value){if(!Number.isInteger(value)||value<2||value>20)sscFail("SEASON_COMMIT_TEAM_COUNT_INVALID");return value;}
28:   function sscSetup(value){if(!sscPlain(value)||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6||!ROLES.includes(value.coordinatorRole)||![1,3,5,10].includes(value.totalSeasons))sscFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");if(!Array.isArray(value.confirmedRoles)||value.confirmedRoles.length!==2||!ROLES.every(role=>value.confirmedRoles.includes(role)))sscFail("SEASON_COMMIT_SETUP_NOT_CONFIRMED");return value;}
29:   function sscResult(value,teamCount){const europaLeague=sscEuropaLeague(value,"SEASON_COMMIT_RESULTS_INVALID");const position=Number(value.leaguePosition),points=Number(value.leaguePoints),goals=Number(value.leagueGoals),maxPoints=(teamCount-1)*2*3;if(!Number.isInteger(position)||position<1||position>teamCount||!Number.isInteger(points)||points<0||points>maxPoints||!Number.isInteger(goals)||goals<0||goals>300)sscFail("SEASON_COMMIT_RESULTS_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")sscFail("SEASON_COMMIT_RESULTS_INVALID");}return {leaguePosition:position,leaguePoints:points,leagueGoals:goals,domesticCup:value.domesticCup,championsLeague:value.championsLeague,topScorer:value.topScorer,topAssist:value.topAssist,...(europaLeague?{europaLeague:true}:{}),...(Object.hasOwn(value,"primePack")?{primePack:value.primePack}:{}),...(value.sacked===true?{sacked:true}:{})};}
30:   function sscReceipt(value){sscExact(value,["operationId","baseRevision","actorRole","type","commandHash"],"SEASON_COMMIT_STATE_INVALID");if(!OPERATION.test(value.operationId)||!Number.isInteger(value.baseRevision)||value.baseRevision<0||!ROLES.includes(value.actorRole)||!["commit-season","acknowledge-season"].includes(value.type)||!HASH.test(value.commandHash))sscFail("SEASON_COMMIT_STATE_INVALID");return value;}
31:   function sscCommand(value){if(!sscPlain(value))sscFail("SEASON_COMMIT_COMMAND_INVALID");sscExact(value,["type","operationId","baseRevision"],"SEASON_COMMIT_COMMAND_INVALID");if(!["commit-season","acknowledge-season"].includes(value.type)||!OPERATION.test(String(value.operationId||""))||!Number.isInteger(value.baseRevision)||value.baseRevision<0||value.baseRevision>3)sscFail("SEASON_COMMIT_COMMAND_INVALID");return {type:value.type,operationId:value.operationId,baseRevision:value.baseRevision};}
32: 
33:   async function sscCreateProtocol({teamCount,cryptoImpl=root.crypto,seasonResultsModule=(typeof require==="function"?require("./sharedSeasonResults.js"):root.CareerModeSharedSeasonResults)}={}){
34:     const teams=sscTeamCount(teamCount);
35:     if(!seasonResultsModule||typeof seasonResultsModule.createProtocol!=="function")sscFail("SEASON_COMMIT_RESULTS_PROTOCOL_UNAVAILABLE");
36:     const resultsProtocol=await seasonResultsModule.createProtocol({teamCount:teams,cryptoImpl});
37:     async function seal(core){return sscFreeze({...sscClone(core),contentHash:await sscHash(core,cryptoImpl)});}
38:     async function readyResults(value,seasonNumber,totalSeasons){
39:       if(!Number.isInteger(seasonNumber)||seasonNumber<1||seasonNumber>totalSeasons)sscFail("SEASON_COMMIT_SEASON_INVALID");
40:       let ready;try{ready=await resultsProtocol.verifyState(value);}catch(_error){sscFail("SEASON_COMMIT_RESULTS_NOT_READY");}
41:       if(ready.phase!=="RESULTS_READY"||ready.revision!==2||ready.seasonNumber!==seasonNumber||!ready.results||!ready.results.playerOne||!ready.results.playerTwo)sscFail("SEASON_COMMIT_RESULTS_NOT_READY");
42:       return ready;
43:     }
44:     async function sscVerifyState(value){
45:       sscExact(value,STATE_KEYS,"SEASON_COMMIT_STATE_INVALID");const core=sscClone(value),hash=core.contentHash;delete core.contentHash;
46:       if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||!Number.isInteger(value.seasonNumber)||value.seasonNumber<1||!PHASES.includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>3||value.resultsRevision!==2||!HASH.test(value.resultsContentHash)||!HASH.test(hash))sscFail("SEASON_COMMIT_STATE_INVALID");
47:       sscExact(value.results,ROLES,"SEASON_COMMIT_STATE_INVALID");for(const role of ROLES)sscResult(value.results[role],teams);
48:       if(!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==value.revision-1||value.acknowledgedRoles.length>2||new Set(value.acknowledgedRoles).size!==value.acknowledgedRoles.length||value.acknowledgedRoles.some(role=>!ROLES.includes(role)))sscFail("SEASON_COMMIT_STATE_INVALID");
49:       if(!Array.isArray(value.receipts)||value.receipts.length!==value.revision)sscFail("SEASON_COMMIT_STATE_INVALID");value.receipts.forEach(sscReceipt);
50:       if(new Set(value.receipts.map(receipt=>receipt.operationId)).size!==value.receipts.length||value.receipts.some((receipt,index)=>receipt.baseRevision!==index))sscFail("SEASON_COMMIT_STATE_INVALID");
51:       if(value.receipts[0].type!=="commit-season"||value.receipts.slice(1).some(receipt=>receipt.type!=="acknowledge-season"))sscFail("SEASON_COMMIT_STATE_INVALID");
52:       if(JSON.stringify(value.acknowledgedRoles)!==JSON.stringify(value.receipts.slice(1).map(receipt=>receipt.actorRole)))sscFail("SEASON_COMMIT_STATE_INVALID");
53:       if((value.phase==="COMMITTED"&&value.revision===3)||(value.phase==="ACKNOWLEDGED"&&value.revision!==3))sscFail("SEASON_COMMIT_STATE_INVALID");
54:       if(await sscHash(core,cryptoImpl)!==hash)sscFail("SEASON_COMMIT_STATE_HASH_MISMATCH");
55:       return sscFreeze(sscClone(value));
56:     }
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
76:     function projectForRole(state,role){sscRole(role);return sscFreeze({schemaVersion:state.schemaVersion,runtimeRevision:state.runtimeRevision,seasonNumber:state.seasonNumber,phase:state.phase,revision:state.revision,resultsRevision:state.resultsRevision,resultsContentHash:state.resultsContentHash,results:sscClone(state.results),managerRole:role,ownAcknowledged:state.acknowledgedRoles.includes(role),acknowledgedRoles:[...state.acknowledgedRoles]});}
77:     return sscFreeze({contractVersion:1,feature:"ssjr-shared-season-commit",runtimeRevision:RUNTIME_REVISION,roles:ROLES,phases:PHASES,apply:sscApply,verifyState:sscVerifyState,projectForRole,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:false,requiresResultsReady:true,requiresBothAcknowledgements:true});
78:   }
79: 
80:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-season-commit-protocol-factory",runtimeRevision:RUNTIME_REVISION,roles:ROLES,phases:PHASES,createProtocol:sscCreateProtocol,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:false,requiresResultsReady:true,requiresBothAcknowledgements:true});
81: });
```

## FILE: firestore.season-commit-production.fragment.rules (210 lines in total)
### lines 1-210
```
1: // SSJR_SEASON_COMMIT_FUNCTIONS_BEGIN
2:     function ssjrCommitValidOperationId(value) { return value is string && value.matches('^season_commit_op_[0-9a-f]{32}$'); }
3:     function ssjrCommitValidHash(value) { return value is string && value.matches('^sha256:[0-9a-f]{64}$'); }
4:     function ssjrCommitValidRole(value) { return value == 'playerOne' || value == 'playerTwo'; }
5:     function ssjrCommitSeasonMatches(seasonId, seasonNumber) {
6:       return seasonNumber is int
7:         && seasonNumber >= 1
8:         && seasonNumber <= 10
9:         && seasonId == 'season_' + string(seasonNumber);
10:     }
11:     function ssjrCommitSetup(rivalryId) {
12:       return get(/databases/$(database)/documents/rivalries/$(rivalryId)/sharedSetup/authoritative).data;
13:     }
14:     function ssjrCommitPublicResults(rivalryId, seasonId) {
15:       return get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonResults/$(seasonId)).data;
16:     }
17:     function ssjrCommitPrivateResult(rivalryId, seasonId, managerRole) {
18:       return get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonResults/$(seasonId)/roles/$(managerRole)).data;
19:     }
20:     // r80 Europa League: 'europaLeague' is present only when that manager won the EL, and then it is exactly true
21:     // (false is refused, so there is one encoding per fact and old 7-key results are unchanged). One manager's season
22:     // never has CL and EL both true. Nothing compares the two managers' results: both may win the same trophy.
23:     function ssjrCommitResultShape(value, teamCount) {
24:       return teamCount >= 2
25:         && value is map
26:         && value.keys().hasOnly(['leaguePosition','leaguePoints','leagueGoals','domesticCup','championsLeague','topScorer','topAssist','europaLeague','primePack','sacked'])
27:         && value.leaguePosition is int
28:         && value.leaguePosition >= 1
29:         && value.leaguePosition <= teamCount
30:         && value.leaguePoints is int
31:         && value.leaguePoints >= 0
32:         && value.leaguePoints <= (teamCount - 1) * 6
33:         && value.leagueGoals is int
34:         && value.leagueGoals >= 0
35:         && value.leagueGoals <= 300
36:         && value.domesticCup is bool
37:         && value.championsLeague is bool
38:         && value.topScorer is bool
39:         && value.topAssist is bool
40:         && (!('europaLeague' in value) || (value.europaLeague == true && value.championsLeague == false))
41:         && (!('primePack' in value) || (value.primePack is int && value.primePack >= 1 && value.primePack <= 4))
42:         // r89 Sacked: present only when that manager was sacked this season, and then exactly true (one encoding).
43:         && (!('sacked' in value) || value.sacked == true);
44:     }
45:     function ssjrCommitExactKeys(root) {
46:       return root.keys().hasOnly([
47:         'schemaVersion','objectType','rivalryId','seasonNumber','runtimeRevision','phase','revision','resultsRevision','results',
48:         'acknowledgedRoles','operationIds','operationHashes','baseRevisions','actorRoles','activeSessionId','updatedAt','updatedByDeviceId'
49:       ]);
50:     }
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
163:     // R87 shared reads meter (B2): each phone keeps ONE small document per rivalry, rivalries/{rid}/meters/{its role}, with the
164:     // Firebase reads it was billed today (documents + Rules lookups), written once a season when it sees the season commit
165:     // ACKNOWLEDGED; the partner phone reads it once, so both phones show the same "both phones" total and seasons left.
166:     // Members of the live paired rivalry only (one lookup: the rivalry, the same as every shared read), each phone writes only
167:     // its own role's document, exact keys, bounded whole numbers (at most three season costs), no list and no delete.
168:     // A phone on an older build never writes it; nothing else reads it.
169:     function ssjrMeterCount(value, max) { return value is int && value >= 0 && value <= max; }
170:     function ssjrMeterCost(costs, index) { return costs.size() <= index || (costs[index] is int && costs[index] > 0 && costs[index] <= 100000); }
171:     function ssjrMeterValidWrite(rivalryId, managerRole) {
172:       let meter = request.resource.data;
173:       return ssjrEntitled(rivalryId)
174:         && managerRole in ['playerOne', 'playerTwo']
175:         && ssjrRivalryData(rivalryId).managerSlots[managerRole == 'playerOne' ? 0 : 1].accountId == request.auth.uid
176:         && meter.keys().hasAll(['schemaVersion','objectType','rivalryId','role','day','season','game','career','costs','updatedAt'])
177:         && meter.keys().hasOnly(['schemaVersion','objectType','rivalryId','role','day','season','game','career','costs','updatedAt'])
178:         && meter.schemaVersion == 1
179:         && meter.objectType == 'readsMeter'
180:         && meter.rivalryId == rivalryId
181:         && meter.role == managerRole
182:         && meter.day is string
183:         && meter.day.matches('^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$')
184:         && meter.season is int
185:         && meter.season >= 1
186:         && meter.season <= 10
187:         && ssjrMeterCount(meter.game, 1000000)
188:         && ssjrMeterCount(meter.career, 1000000)
189:         && meter.costs is list
190:         && meter.costs.size() <= 3
191:         && ssjrMeterCost(meter.costs, 0)
192:         && ssjrMeterCost(meter.costs, 1)
193:         && ssjrMeterCost(meter.costs, 2)
194:         && meter.updatedAt == request.time;
195:     }
196: // SSJR_SEASON_COMMIT_FUNCTIONS_END
197: 
198: // SSJR_SEASON_COMMIT_MATCH_BEGIN
199:       match /seasonCommits/{seasonId} {
200:         allow get: if ssjrEntitled(rivalryId);
201:         allow list, delete: if false;
202:         allow create: if ssjrCommitValidCreate(rivalryId, seasonId);
203:         allow update: if ssjrCommitValidUpdate(rivalryId, seasonId);
204:       }
205:       match /meters/{managerRole} {
206:         allow get: if ssjrEntitled(rivalryId);
207:         allow list, delete: if false;
208:         allow create, update: if ssjrMeterValidWrite(rivalryId, managerRole);
209:       }
210: // SSJR_SEASON_COMMIT_MATCH_END
```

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

## FILE: js/productionSharedMultiSeasonProgression.js (288 lines in total)
### lines 40-84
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
63:   function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);}
64:   // r100 H2-1: the last authoritative view this phone read, for Standings after an app reopen (js/seasonFinalV10.js shows it
65:   // only after one read proves no later season was accepted). One key: the newest Showdown's view replaces the one before, and
66:   // a copy naming another Showdown is never used. Written only when the view changes (not on every 15 s poll). Storage only, no read.
67:   const PMSP_STANDINGS_KEY="cms.liveStandings.v1";
68:   let pmspKeptKey="";
69:   function pmspKeepForStandings(rivalryId,result){try{const key=`${rivalryId}|${result.phase}|${result.state.acceptedSeasons}|${result.state.acceptedRevisionKey||""}|${result.state.terminal===true}`;if(key===pmspKeptKey||typeof root.writeStorageValue!=="function")return;if(root.writeStorageValue(PMSP_STANDINGS_KEY,JSON.stringify({schemaVersion:1,rivalryId,view:result}),true)!==false)pmspKeptKey=key;}catch(_error){}}
70:   function pmspHoldsForReview(rivalryId,accepted,total,terminal){const into=pmspContinuedInto(rivalryId);return terminal!==true&&Number.isInteger(accepted)&&accepted>=1&&accepted<total&&into>=1&&into<accepted+1;}
71:   function pmspFallbackSeason(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=10?n:null;}
72:   function pmspResolveSeason(fallback=null){
73:     const local=pmspFallbackSeason(fallback??pmspShowdown()?.currentRound);if(!pmspSharedMarker())return local;
74:     const rivalryId=pmspRivalryId();pmspEnsureCursor();const authoritative=Boolean(view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);
75:     return authoritative?(pmspEnsureCursor()||local):local;
76:   }
77:   // r87 (lane C C-08): true while a live Showdown's season is unknown on this page. A shared Showdown's local save stays at
78:   // currentRound 1 (its seasons live in the shared modules), so a browser that had not entered the game read "SEASON 1 / 3"
79:   // during season 3. While the pair is active and this page has no authoritative view of that rivalry, js/menuExperience.js
80:   // reads "3-Season Showdown" instead of a season. A code still waiting to be joined (pending-pair) is season 1 for certain,
81:   // and so is a game screen: a page only reaches one by playing this Showdown from its START or by resuming from authority.
82:   const PMSP_GAME_SCREENS=new Set(["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary"]);
83:   function pmspSeasonUnknown(){if(!pmspSharedMarker())return false;const pair=root.CareerModePersistentNikDanielPair?.getState?.();if(!pair||pair.connectionState!=="active")return false;
84:     const screen=typeof root.getActiveScreenName==="function"?root.getActiveScreenName():null;if(PMSP_GAME_SCREENS.has(screen))return false;const rivalryId=pmspRivalryId();return !(rivalryId&&view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);}
```
### lines 158-283
```javascript
158:   function pmspCanContinue(){
159:     const season=pmspEnsureCursor(),state=view?.state;if(!season||!state||state.terminal||!pmspHistoryWitnessed())return false;
160:     return Number.isInteger(state.acceptedSeasons)&&state.acceptedSeasons>=season&&season<pmspFinalSeason(state);
161:   }
162:   function pmspTerminalWitnessed(){const season=pmspEnsureCursor(),state=view?.state;return Boolean(season&&state?.terminal===true&&state.acceptedSeasons===pmspFinalSeason(state)&&season===pmspFinalSeason(state)&&pmspHistoryWitnessed());}
163:   function pmspEnsureUi(){
164:     const review=pmspField("seasonReviewPanel"),actions=review?.querySelector?.(".seasonReviewActions");if(!review||!actions)return null;
165:     // r80: the status line belongs to CONTINUE, so it sits inside the action row, first: on phones and at 1920x1080 that row
166:     // is the docked band, and a line just above the band was under it wherever the page scrolled. Moved only once.
167:     let status=pmspField(STATUS_ID);if(!status){status=root.document.createElement("p");status.id=STATUS_ID;status.className="seasonReviewWarning sharedMultiSeasonProgressionStatus hidden";}
168:     let action=pmspField(ACTION_ID);if(!action){action=root.document.createElement("button");action.id=ACTION_ID;action.className="menuButton hidden";action.type="button";actions.prepend(action);}
169:     if(status.parentNode!==actions)actions.prepend(status);
170:     return {status,action};
171:   }
172:   // F1: this phone reached its final season's results (or saw every season accepted), so the Champion screen is due here. A
173:   // reload, a closed tab or a cold start at the close opens it again (js/productionSharedJourneyEntry.js championAfterClose)
174:   // until the player leaves it. Storage only, written once.
175:   const PMSP_CHAMPION_KEY="cms.championPending.v1";
176:   function pmspMarkChampionDue(rivalryId){try{if(rivalryId&&typeof root.writeStorageValue==="function"&&root.readStorageValue?.(PMSP_CHAMPION_KEY)!==rivalryId)root.writeStorageValue(PMSP_CHAMPION_KEY,rivalryId);}catch(_error){}}
177:   function pmspRender(){
178:     {const season=pmspEnsureCursor(),state=view?.state,rivalryId=pmspRivalryId();if(season&&state&&rivalryId&&String(view.rivalryId||"")===rivalryId&&season===pmspFinalSeason(state)&&pmspScreenVisible())pmspMarkChampionDue(rivalryId);}
179:     const ui=pmspEnsureUi();if(!ui)return false;const season=pmspEnsureCursor(),state=view?.state,visible=Boolean(pmspSharedMarker()&&season&&state&&pmspScreenVisible()&&Number.isInteger(state.acceptedSeasons)&&state.acceptedSeasons>=season);
180:     pmspHidden(ui.status,!visible);pmspHidden(ui.action,!visible);if(!visible)return false;
181:     if(pmspTerminalWitnessed()&&Number.isInteger(state.sackedSeason)){
182:       const names=pmspSackedNames();pmspText(ui.status,`SEASON ${state.sackedSeason} PLAYED · ${names.length?names.join(" AND "):"A MANAGER"} SACKED · FINAL RESULT NEXT`);pmspText(ui.action,"SHOWDOWN OVER ✓");pmspDisable(ui.action,true);return true;
183:     }
184:     if(pmspTerminalWitnessed()){
185:       pmspText(ui.status,Number(state.totalSeasons)===1?"SEASON PLAYED · FINAL RESULT NEXT":`ALL ${state.totalSeasons} SEASONS PLAYED · FINAL RESULT NEXT`);pmspText(ui.action,"ALL SEASONS PLAYED ✓");pmspDisable(ui.action,true);return true;
186:     }
187:     if(pmspHistoryWitnessed()){
188:       const next=season+1;pmspText(ui.status,`SEASON ${season} SAVED · CONTINUE TO SEASON ${next}`);pmspText(ui.action,`CONTINUE TO SEASON ${next}`);pmspDisable(ui.action,!pmspCanContinue());return true;
189:     }
190:     // Job 33 (R8): the Shared Season Commit status already says SEASON CONFIRMED BY BOTH MANAGERS; do not repeat it.
191:     const commitStatus=pmspField("sharedSeasonCommitStatus"),duplicate=Boolean(commitStatus&&!commitStatus.classList.contains("hidden")&&commitStatus.textContent==="SEASON CONFIRMED BY BOTH MANAGERS");pmspHidden(ui.status,duplicate);
192:     pmspText(ui.status,`SEASON ${season} LOCKED · REVIEW IT BEFORE MOVING ON`);pmspText(ui.action,"WAITING FOR SEASON REVIEW");pmspDisable(ui.action,true);return true;
193:   }
194:   async function pmspRefreshNow(request=pmspRequest()){
195:     if(!request||!pmspSharedMarker())return null;await pmspEnsureDependencies();if(!pmspContextMatches(request))return null;
196:     await setupApi.refresh();if(!pmspContextMatches(request))return null;
197:     const result=pmspResult(await provider.read(await pmspProviderOptions(request)));if(!pmspContextMatches(request))return null;
198:     if(result.runtimeRevision!=="1.9.1-r13"||String(result.rivalryId)!==request.rivalryId||!["SEASON_READY","SHOWDOWN_COMPLETE"].includes(result.phase)||result.state.runtimeRevision!=="1.9.1-r13"||result.state.rivalryId!==request.rivalryId)pmspFail("MULTI_SEASON_PROJECTION_INVALID");
199:     view=result;contextKey=request.key;pmspNoteLiveSeason(request.rivalryId,Number(result.state.acceptedSeasons));pmspKeepForStandings(request.rivalryId,result);const cursor=pmspEnsureCursor();if(cursor>result.state.acceptedSeasons+1)pmspFail("MULTI_SEASON_CURSOR_AHEAD_OF_AUTHORITY");pmspRender();pmspDecorateDashboard();pmspAnnounce(request);return view;
200:   }
201:   // r75: once the accepted count or terminal state changes, ask Local Reconciliation to run its automatic final check now. It
202:   // used to learn about the last accepted season only from unrelated repeated events, which stopped once those cascades
203:   // were cut, so Final Winner waited for the next 15 s poll. Called once per change, never for an unchanged refresh.
204:   function pmspAnnounce(request){
205:     const state=view?.state;if(!state)return;
206:     const key=`${request.key}|${view.phase}|${state.acceptedSeasons}|${state.totalSeasons}|${state.terminal===true}`;
207:     if(key===announcedKey)return;announcedKey=key;
208:     if(state.terminal===true)pmspMarkChampionDue(request.rivalryId);
209:     const local=root.CareerModeProductionSharedLocalReconciliation;
210:     if(state.terminal===true&&local&&typeof local.autoCheck==="function"&&typeof root.setTimeout==="function")root.setTimeout(()=>{try{void local.autoCheck();}catch(_error){}},0);
211:   }
212:   function pmspRefresh(){const request=pmspRequest();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;contextKey=request.key;busy=true;const current=pmspRefreshNow(request).then(value=>{if(pmspContextMatches(request)){lastErrorCode="";lastErrorKey="";heldErrorKey="";}return value;},error=>{const code=String(error?.code||"MULTI_SEASON_REFRESH_FAILED").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);if(!pmspContextMatches(request))return null;const key=`${request.key}|${code}`;lastErrorCode=code;if(key!==lastErrorKey&&key!==heldErrorKey){heldErrorKey=key;return null;}heldErrorKey="";if(key!==lastErrorKey)pmspReport("Could not refresh season progress",error);lastErrorCode=code;lastErrorKey=key;return null;}).finally(()=>{busy=false;if(refreshPromise===current)refreshPromise=null;pmspRender();if(wakePending){wakePending=false;root.setTimeout?.(pmspWake,0);}});refreshPromise=current;return current;}
213:   async function pmspAdvance(){
214:     if(busy&&refreshPromise){try{await refreshPromise;}catch(_error){}}
215:     if(busy||!pmspCanContinue())return false;const request=pmspRequest();if(!request)return false;const state=view.state,season=pmspEnsureCursor();
216:     if(season>=pmspFinalSeason(state))return false;exposedSeason=season+1;pmspMarkContinued(request.rivalryId,exposedSeason);pmspRender();
217:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:season,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons}}));}catch(_error){}
218:     if(typeof root.navigateTo==="function")await root.navigateTo("dashboard",{addToHistory:false});pmspDecorateDashboard();
219:     // Job 33 (R2): go straight on to the new season's Shared Transfer Challenge (the same open() the dashboard button runs).
220:     // Opening is a read plus navigation; Daniel still taps START SHARED 15-MINUTE WINDOW. On failure the dashboard button stays.
221:     try{const transfer=root.CareerModeProductionSharedTransferChallenge;if(transfer&&typeof transfer.open==="function"){if(typeof transfer.install==="function")transfer.install();await transfer.open();}}catch(_error){}
222:     return true;
223:   }
224:   // Job 19: a fresh runtime starts its page-memory cursor at season 1. After the exact ACTIVE session is
225:   // re-established, the entry resumes at the provider-authoritative active season (acceptedSeasons+1, or the
226:   // final season once all are accepted). The cursor only moves forward and never past provider authority.
227:   // F1: options.holdForReview resumes at the last accepted season instead when this phone never tapped its CONTINUE (see
228:   // pmspContinuedInto); the entry then opens that season's results, or calls releaseHeldSeason when it cannot.
229:   let heldSeason=null;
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
248:   // F1: the held season's results could not be opened: move on to the active season exactly as an unheld resume does.
249:   function pmspReleaseHeldSeason(){
250:     const held=heldSeason;heldSeason=null;const request=pmspRequest(),state=view?.state;
251:     if(!held||!request||request.key!==held.key||!state||state.terminal===true)return false;
252:     const previous=pmspEnsureCursor(),target=held.season+1;if(previous!==held.season||target>Number(state.totalSeasons)||Number(state.acceptedSeasons)<held.season)return false;
253:     exposedSeason=target;
254:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons,resumed:true}}));}catch(_error){}
255:     pmspRender();pmspDecorateDashboard();return true;
256:   }
257:   function pmspCapture(event){const target=event.target&&event.target.closest&&event.target.closest("button");if(!target||target.id!==ACTION_ID||!pmspSharedMarker())return;event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();if(target.disabled)return;void pmspAdvance();}
258:   // r75: a wake that arrives while a refresh is running (Shared History converging, setup changing) runs once more right
259:   // after it instead of being dropped until the 15 s poll; the final season reached Final Winner up to 10 s late without it.
260:   // r100 read cut (B4): the 15 s checks (this one, Final Reconciliation's and Terminal Close's, which both ask Final, which
261:   // asks this module) re-read this season's commit (1 document + 1 Rules lookup per phone) on every screen, ~100 billed
262:   // reads a season. A season already known to be terminal is always due. The accepted count only moves when both managers commit and acknowledge a season,
263:   // on the Season Results and Review screens, and that move also arrives as an event (wait context, history convergence,
264:   // setup, visibility), which still wakes a read at once. So while this page already holds the season for this context and
265:   // shows only a setup, Career Start, season-start (dashboard: Chamber Men, Prime Pack, Russian Roulette, squads) or Transfer
266:   // War screen, the timed check stands down; on Season Results / Review, the summary and every other screen it runs as before.
267:   const PMSP_QUIET_SCREENS=["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge"],PMSP_DUE_SCREENS=["seasonEntry","seasonSummary"];
268:   function pmspShown(id){const el=pmspField(id);return Boolean(el&&!el.classList.contains("hidden"));}
269:   function pmspPollDue(){
270:     const request=pmspRequest();if(!request)return false;
271:     if(!view?.state||contextKey!==request.key||String(view.rivalryId||"")!==request.rivalryId)return true;
272:     if(view.state.terminal===true)return true;
273:     if(PMSP_DUE_SCREENS.some(pmspShown))return true;
274:     return !PMSP_QUIET_SCREENS.some(pmspShown);
275:   }
276:   function pmspWake(){if(busy){wakePending=true;return;}if(!pmspSharedMarker()||root.document?.visibilityState==="hidden")return;void pmspRefresh();}
277:   // Phoenix B2 (r100, Ironman twotabs terminal-close): Terminal Close (with Final Reconciliation) draws the Showdown Champion
278:   // screen on its own reads, so a tab that opened through CONTINUE while the last acknowledgement was landing could show the
279:   // Champion screen while this module still held the season read just before it (season 3 / 3, not terminal), with no event
280:   // or timed check left to read it again (the timer stands down while the commit listener is healthy). The closed Showdown
281:   // now wakes one read here, only while the season held for this Showdown is not yet terminal (so at most once per tab).
282:   function pmspTerminalWake(event){const detail=event&&event.detail;if(!detail||detail.terminal!==true)return;const request=pmspRequest();if(!request||String(detail.rivalryId||"")!==request.rivalryId)return;if(view?.state?.terminal===true&&String(view.rivalryId||"")===request.rivalryId&&contextKey===request.key)return;pmspWake();}
283:   function pmspInstall(){if(installed)return true;installed=true;if(root.document)root.document.addEventListener("click",pmspCapture,true);pmspObserveDashboard();for(const event of ["career-mode-shared-wait-context-change","career-mode-shared-history-convergence-state-change","career-mode-shared-setup-state-change","career-mode-connected-account-state-change","career-mode-app-check-state-change"]){root.addEventListener?.(event,pmspWake);}root.document?.addEventListener?.("visibilitychange",pmspWake);root.addEventListener?.("career-mode-shared-terminal-close-state-change",pmspTerminalWake);if(typeof root.setInterval==="function")root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.()&&pmspPollDue())pmspWake();},POLL_MS);if(typeof root.setTimeout==="function")root.setTimeout(pmspWake,0);return true;}
```
### lines 287-287
```javascript
287:   return Object.freeze({quietNow:()=>{try{return !pmspPollDue();}catch(_error){return false;}},upgradeHold:Object.freeze({note:pmspNoteLiveSeason,holds:pmspHoldsForReview,continuedInto:pmspContinuedInto,markContinued:pmspMarkContinued}),lastError:()=>lastErrorCode,contractVersion:1,feature:"ssjr-production-shared-multi-season-progression",productionEnabled:true,runtimeRevision:"1.9.1-r13",supportedLengths:Object.freeze([1,3,5,10]),requiresHistoryConvergence:true,requiresVisibleHistoryWitnessBeforeAdvance:true,exactOnceLocalCursor:true,replaysAcceptedSeasonsFromOneOnFreshRuntime:true,resumesAuthoritativeSeasonAfterFreshSession:true,fixedClubs:true,continueOpensNextTransferChallenge:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,install:pmspInstall,refresh:pmspRefresh,getState:()=>view,resolveSeason:pmspResolveSeason,seasonUnknown:pmspSeasonUnknown,nameSeason:pmspNameSeason,decorateDashboard:pmspDecorateDashboard,canContinue:pmspCanContinue,continueToNextSeason:pmspAdvance,resumeFromAuthority:pmspResumeFromAuthority,releaseHeldSeason:pmspReleaseHeldSeason,isActive:pmspSharedMarker});
```

## FILE: js/sparkSharedMultiSeasonProgression.js (111 lines in total)
### lines 42-105
```javascript
42:   function msp13CommitPhase(value,rivalryId,seasonNumber){
43:     if(!value)return "missing";
44:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.runtimeRevision!=="1.9.1-r10"||!["COMMITTED","ACKNOWLEDGED"].includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>3||value.resultsRevision!==2)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
45:     if(value.phase==="ACKNOWLEDGED"&&value.revision!==3)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
46:     if(value.phase==="COMMITTED"&&value.revision===3)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
47:     return value.phase==="ACKNOWLEDGED"?"accepted":"pending";
48:   }
49:   async function msp13ReadAuthority(options,uid,rivalryId,sessionId,deviceId,now){
50:     const setupProvider=msp13SetupProvider();
51:     if(!setupProvider||typeof setupProvider.read!=="function")msp13Fail("MULTI_SEASON_SETUP_PROVIDER_UNAVAILABLE");
52:     const setupResult=await setupProvider.read(options);
53:     if(!setupResult||setupResult.ok!==true||!setupResult.state)msp13Fail(setupResult?.code||"MULTI_SEASON_SETUP_INVALID");
54:     const setup=msp13Setup(setupResult.state,rivalryId),sdk=msp13Sdk(options),db=options.firestore;
55:     return sdk.runTransaction(db,async tx=>{
56:       const account=await msp13Get(tx,msp13Path(sdk,db,"accounts",uid));msp13Account(account,uid);
57:       const device=await msp13Get(tx,msp13Path(sdk,db,"accounts",uid,"devices",deviceId));msp13DeviceState(device,deviceId);
58:       const rivalry=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId));const actor=msp13RivalryState(rivalry,rivalryId,uid);
59:       const session=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId,"sessions",sessionId));msp13SessionState(session,rivalryId,sessionId,actor.authorized,now);
60:       const phases=[];
61:       for(let seasonNumber=1;seasonNumber<=setup.totalSeasons;seasonNumber+=1){const stored=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId,"seasonCommits",`season_${seasonNumber}`));phases.push(msp13CommitPhase(stored,rivalryId,seasonNumber));}
62:       let acceptedSeasons=0,gapSeen=false;
63:       for(const phase of phases){
64:         if(!gapSeen&&phase==="accepted"){acceptedSeasons+=1;continue;}
65:         if(phase!=="accepted")gapSeen=true;
66:         else msp13Fail("MULTI_SEASON_HISTORY_GAP");
67:       }
68:       return msp13Freeze({setup,managerRole:actor.managerRole,acceptedSeasons,commitPhases:phases});
69:     });
70:   }
71:   function msp13CreateProvider({progressionModule=null,historyProvider=null,authorityReader=msp13ReadAuthority}={}){
72:     const resolvedProgression=progressionModule||msp13ProgressionModule();
73:     if(!resolvedProgression||typeof resolvedProgression.createProtocol!=="function")msp13Fail("MULTI_SEASON_PROTOCOL_UNAVAILABLE");
74:     if(typeof authorityReader!=="function")msp13Fail("MULTI_SEASON_AUTHORITY_READER_UNAVAILABLE");
75:     const protocol=resolvedProgression.createProtocol();
76:     async function msp13Read(options={}){
77:       try{
78:         const rivalryId=msp13Rivalry(options.rivalryId),sessionId=msp13Session(options.sessionId),deviceId=msp13Device(options.deviceId),uid=msp13Uid(options.user),now=msp13Now(options.nowEpochMs);msp13Sdk(options);
79:         const authority=await authorityReader(options,uid,rivalryId,sessionId,deviceId,now);
80:         if(!authority||!authority.setup||!ROLES.includes(authority.managerRole)||!Number.isInteger(authority.acceptedSeasons)||authority.acceptedSeasons<0||authority.acceptedSeasons>authority.setup.totalSeasons)msp13Fail("MULTI_SEASON_AUTHORITY_INVALID");
81:         let history=null;
82:         if(authority.acceptedSeasons>0){
83:           const resolvedHistory=historyProvider||msp13HistoryProvider();if(!resolvedHistory||typeof resolvedHistory.read!=="function")msp13Fail("MULTI_SEASON_HISTORY_PROVIDER_UNAVAILABLE");
84:           const historyResult=await resolvedHistory.read({...options,rivalryId,sessionId,deviceId,throughSeason:authority.acceptedSeasons});
85:           if(!historyResult||historyResult.ok!==true||historyResult.authoritative!==true||historyResult.phase!=="HISTORY_CONVERGED"||!historyResult.projection)msp13Fail(historyResult?.code||"MULTI_SEASON_HISTORY_UNAVAILABLE");
86:           history=historyResult.projection;
87:         }
88:         const state=protocol.derive({rivalryId,setup:authority.setup,history});
89:         if(state.acceptedSeasons!==authority.acceptedSeasons)msp13Fail("MULTI_SEASON_ACCEPTED_PREFIX_MISMATCH");
90:         const latest=history?.seasonHistory?.[history.seasonHistory.length-1]||null;
91:         const dashboard=history?{
92:           acceptedSeasons:history.acceptedSeasons,
93:           managerTotals:{playerOne:Number(history.managerRecords?.playerOne?.totalPoints)||0,playerTwo:Number(history.managerRecords?.playerTwo?.totalPoints)||0},
94:           lastSeason:latest?{
95:             seasonNumber:latest.roundNumber,
96:             winner:latest.winner,
97:             playerOne:{leaguePosition:latest.playerOne.leaguePosition,score:latest.playerOne.scoring.total},
98:             playerTwo:{leaguePosition:latest.playerTwo.leaguePosition,score:latest.playerTwo.scoring.total}
99:           }:null
100:         }:{acceptedSeasons:0,managerTotals:{playerOne:0,playerTwo:0},lastSeason:null};
101:         // Retain the committed history this read already verified. Screen-local History
102:         // can still point at the previous season after the active cursor advances.
103:         return msp13Freeze({ok:true,authoritative:true,runtimeRevision:RUNTIME_REVISION,phase:state.phase,revision:state.revision,rivalryId,managerRole:authority.managerRole,state,dashboard,projection:history});
104:       }catch(error){return msp13Error(error);}
105:     }
```

## FILE: js/sharedMultiSeasonProgression.js (85 lines in total)
### lines 1-85
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedMultiSeasonProgression=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r13";
9:   const SUPPORTED_LENGTHS=Object.freeze([1,3,5,10]);
10:   const PHASES=Object.freeze(["SEASON_READY","SHOWDOWN_COMPLETE"]);
11:   const RIVALRY_ID=/^pair_[0-9a-f]{64}$/;
12:   const HASH=/^sha256:[0-9a-f]{64}$/;
13:   const STATE_KEYS=Object.freeze(["schemaVersion","runtimeRevision","phase","revision","rivalryId","setupRevision","leagueId","totalSeasons","acceptedSeasons","activeSeason","completedSeason","fixedClubs","acceptedRevisionKey","terminal","canonicalStorageMutation","providerWriteRequired","listPermissionRequired"]);
14:   const defaultHistoryModule=typeof require==="function"?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence;
15: 
16:   function mspFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
17:   function mspPlain(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value);}
18:   function mspClone(value){return JSON.parse(JSON.stringify(value));}
19:   function mspFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(mspFreeze);Object.freeze(value);}return value;}
20:   function mspExact(value,keys,code){if(!mspPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))mspFail(code);return value;}
21:   function mspRivalry(value){const id=String(value||"").trim().toLowerCase();if(!RIVALRY_ID.test(id))mspFail("MULTI_SEASON_RIVALRY_INVALID");return id;}
22:   function mspSetup(value,rivalryId){
23:     if(!mspPlain(value)||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6||!SUPPORTED_LENGTHS.includes(value.totalSeasons)||typeof value.leagueId!=="string"||!value.leagueId.trim()||!mspPlain(value.clubs)||typeof value.clubs.playerOne!=="string"||!value.clubs.playerOne.trim()||typeof value.clubs.playerTwo!=="string"||!value.clubs.playerTwo.trim()||value.clubs.playerOne===value.clubs.playerTwo)mspFail("MULTI_SEASON_SETUP_INVALID");
24:     if(value.rivalryId!==undefined&&String(value.rivalryId)!==rivalryId)mspFail("MULTI_SEASON_RIVALRY_MISMATCH");
25:     return value;
26:   }
27:   function mspHistory(value,{historyModule,rivalryId,setup}){
28:     if(value===null||value===undefined)return null;
29:     let history;
30:     try{history=historyModule.verifyProjection(value);}catch(_error){mspFail("MULTI_SEASON_HISTORY_INVALID");}
31:     if(!history||history.phase!=="HISTORY_CONVERGED"||history.revision!==1||String(history.rivalryId||"")!==rivalryId||history.setupRevision!==6||history.totalSeasons!==setup.totalSeasons||history.leagueId!==setup.leagueId||!Number.isInteger(history.acceptedSeasons)||history.acceptedSeasons<1||history.acceptedSeasons>setup.totalSeasons||!Array.isArray(history.seasonHistory)||history.seasonHistory.length!==history.acceptedSeasons)mspFail("MULTI_SEASON_HISTORY_INVALID");
32:     if(history.managerRecords?.playerOne?.club!==setup.clubs.playerOne||history.managerRecords?.playerTwo?.club!==setup.clubs.playerTwo)mspFail("MULTI_SEASON_CLUB_DRIFT");
33:     for(let index=0;index<history.seasonHistory.length;index+=1){
34:       const season=history.seasonHistory[index];
35:       if(!season||season.roundNumber!==index+1||season.acceptedResultRevision!==2||season.seasonCommitRevision!==3||season.canonicalScoringRevision!==1||!HASH.test(String(season.acceptedResultContentHash||"")))mspFail("MULTI_SEASON_HISTORY_GAP");
36:     }
37:     const expectedKey=history.seasonHistory.map(season=>`${season.roundNumber}:${season.acceptedResultRevision}:${season.acceptedResultContentHash}`).join("|");
38:     if(history.acceptedRevisionKey!==expectedKey)mspFail("MULTI_SEASON_HISTORY_REVISION_MISMATCH");
39:     return history;
40:   }
41:   function mspBuildState({rivalryId,setup,history=null}={},historyModule){
42:     const id=mspRivalry(rivalryId),confirmed=mspSetup(setup,id),accepted=mspHistory(history,{historyModule,rivalryId:id,setup:confirmed});
43:     // r89 Sacked: a season with a sacked result is the last one (the history refuses any season after it). The state then
44:     // carries the optional sackedSeason key; a state without it is the unchanged pre-r89 shape.
45:     const sackedSeason=accepted&&historyModule.showdownEnd?historyModule.showdownEnd.ofProjection(accepted).sackedSeason:null;
46:     const acceptedSeasons=accepted?accepted.acceptedSeasons:0,totalSeasons=confirmed.totalSeasons,terminal=acceptedSeasons===totalSeasons||sackedSeason===acceptedSeasons;
47:     const state={schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase:terminal?"SHOWDOWN_COMPLETE":"SEASON_READY",revision:acceptedSeasons,rivalryId:id,setupRevision:6,leagueId:confirmed.leagueId,totalSeasons,acceptedSeasons,activeSeason:terminal?null:acceptedSeasons+1,completedSeason:acceptedSeasons||null,fixedClubs:{playerOne:confirmed.clubs.playerOne,playerTwo:confirmed.clubs.playerTwo},acceptedRevisionKey:accepted?accepted.acceptedRevisionKey:"",terminal,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,...(sackedSeason?{sackedSeason}:{})};
48:     return mspFreeze(state);
49:   }
50:   function mspVerifyState(value){
51:     const sacked=mspPlain(value)&&Object.hasOwn(value,"sackedSeason");
52:     mspExact(value,sacked?[...STATE_KEYS,"sackedSeason"]:STATE_KEYS,"MULTI_SEASON_STATE_INVALID");
53:     if(sacked&&(!Number.isInteger(value.sackedSeason)||value.sackedSeason<1||value.sackedSeason!==value.acceptedSeasons))mspFail("MULTI_SEASON_STATE_INVALID");
54:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||!PHASES.includes(value.phase)||!SUPPORTED_LENGTHS.includes(value.totalSeasons)||value.setupRevision!==6||typeof value.leagueId!=="string"||!value.leagueId.trim()||!Number.isInteger(value.revision)||value.revision<0||value.revision>value.totalSeasons||value.acceptedSeasons!==value.revision||!mspPlain(value.fixedClubs)||typeof value.fixedClubs.playerOne!=="string"||!value.fixedClubs.playerOne||typeof value.fixedClubs.playerTwo!=="string"||!value.fixedClubs.playerTwo||value.fixedClubs.playerOne===value.fixedClubs.playerTwo||value.canonicalStorageMutation!==false||value.providerWriteRequired!==false||value.listPermissionRequired!==false)mspFail("MULTI_SEASON_STATE_INVALID");
55:     mspRivalry(value.rivalryId);
56:     const terminal=value.acceptedSeasons===value.totalSeasons||sacked;
57:     if(value.terminal!==terminal||value.phase!==(terminal?"SHOWDOWN_COMPLETE":"SEASON_READY")||value.activeSeason!==(terminal?null:value.acceptedSeasons+1)||value.completedSeason!==(value.acceptedSeasons||null))mspFail("MULTI_SEASON_STATE_INVALID");
58:     if(value.acceptedSeasons===0&&value.acceptedRevisionKey!=="")mspFail("MULTI_SEASON_STATE_INVALID");
59:     if(value.acceptedSeasons>0){const parts=String(value.acceptedRevisionKey||"").split("|");if(parts.length!==value.acceptedSeasons||parts.some((part,index)=>!new RegExp(`^${index+1}:2:sha256:[0-9a-f]{64}$`).test(part)))mspFail("MULTI_SEASON_STATE_INVALID");}
60:     return mspFreeze(mspClone(value));
61:   }
62:   function mspSamePlan(a,b){return a.rivalryId===b.rivalryId&&a.setupRevision===b.setupRevision&&a.leagueId===b.leagueId&&a.totalSeasons===b.totalSeasons&&a.fixedClubs.playerOne===b.fixedClubs.playerOne&&a.fixedClubs.playerTwo===b.fixedClubs.playerTwo;}
63:   function mspObserve({previous=null,rivalryId,setup,history=null}={},historyModule){
64:     const next=mspBuildState({rivalryId,setup,history},historyModule);
65:     if(!previous)return next;
66:     const prior=mspVerifyState(previous);
67:     if(!mspSamePlan(prior,next))mspFail("MULTI_SEASON_PLAN_DRIFT");
68:     if(prior.terminal){if(next.acceptedSeasons!==prior.acceptedSeasons||next.acceptedRevisionKey!==prior.acceptedRevisionKey)mspFail("MULTI_SEASON_TERMINAL_RESURRECTION");return next;}
69:     const delta=next.acceptedSeasons-prior.acceptedSeasons;
70:     if(delta<0)mspFail("MULTI_SEASON_REGRESSION");
71:     if(delta>1)mspFail("MULTI_SEASON_SKIPPED_ADVANCE");
72:     if(delta===0&&next.acceptedRevisionKey!==prior.acceptedRevisionKey)mspFail("MULTI_SEASON_REPLAY_ALTERED");
73:     if(delta===1){
74:       const prefix=prior.acceptedRevisionKey?`${prior.acceptedRevisionKey}|`:"";
75:       if(!next.acceptedRevisionKey.startsWith(prefix)||next.completedSeason!==prior.acceptedSeasons+1)mspFail("MULTI_SEASON_ADVANCE_INVALID");
76:     }
77:     return next;
78:   }
79:   function mspCreateProtocol({historyModule=defaultHistoryModule}={}){
80:     if(!historyModule||typeof historyModule.verifyProjection!=="function")mspFail("MULTI_SEASON_HISTORY_PROTOCOL_UNAVAILABLE");
81:     return mspFreeze({contractVersion:1,feature:"ssjr-shared-multi-season-progression",runtimeRevision:RUNTIME_REVISION,supportedLengths:SUPPORTED_LENGTHS,phases:PHASES,derive:options=>mspBuildState(options,historyModule),observe:options=>mspObserve(options,historyModule),verifyState:mspVerifyState,fixedClubs:true,exactOnceProgression:true,resumableFromContiguousHistory:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false});
82:   }
83: 
84:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-multi-season-progression-factory",runtimeRevision:RUNTIME_REVISION,supportedLengths:SUPPORTED_LENGTHS,phases:PHASES,createProtocol:mspCreateProtocol,fixedClubs:true,exactOnceProgression:true,resumableFromContiguousHistory:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false});
85: });
```

## FILE: js/sparkPrivatePairing.js (1821 lines in total)
### lines 1332-1333
```javascript
1332:   // Returns {snapshot,old} or null. old: the copy is older than the 2 s burst window (see fsbProbe's fresh re-run).
1333:   function fsbWaitAskedPath(path,at){for(const ask of fsbWaitAsks.values())if(ask.path===path&&at-ask.at<FSB_ASK_MS)return true;return false;}
```
### lines 1495-1607
```javascript
1495:   function fsbWaitLive(){
1496:     const wait=fsbWait;
1497:     if(!wait||!wait.healthy||wait.dirty)return false;
1498:     if(wait.lagUntil&&fsbNow()>wait.lagUntil){fsbWaitFail(wait.path);return false;}
1499:     return true;
1500:   }
1501:   // The watched document itself is served from the listener only if the server confirmed it in the last 30 s.
1502:   function fsbWaitHealthy(){return fsbWaitLive()&&fsbNow()-fsbWait.confirmedAt<=(fsbWaitRelaxed()?FSB_RELAXED_CONFIRM_MS:FSB_WAIT_CONFIRM_MS);}
1503:   function fsbWaitRelaxed(){return Boolean(fsbWait&&fsbWait.owners.size&&[...fsbWait.owners.values()].every(info=>info.relaxed===true));}
1504:   function fsbWaitServerRead(snapshot){
1505:     const wait=fsbWait;
1506:     if(!wait||!wait.healthy)return;
1507:     const version=fsbVersion(snapshot),serial=fsbSerial(snapshot);
1508:     // RS-03 (r87): a server read that returns exactly the listener's copy proves the listener is current, so it may serve again
1509:     // even when this page's own write (or a write that threw) left it dirty without a new delivery.
1510:     if(serial===wait.serial||fsbVersionCompare(version,wait.version)<0){wait.confirmedAt=fsbNow();if(serial===wait.serial)wait.dirty=false;return;}
1511:     // The server has a newer copy than the listener: give the listener a moment to deliver it, otherwise drop it.
1512:     if(!wait.lagUntil){wait.lagUntil=fsbNow()+FSB_WAIT_LAG_MS;wait.lagVersion=version;wait.lagSerial=serial;}
1513:   }
1514:   function fsbDetachWait(){const wait=fsbWait;fsbWait=null;if(wait&&typeof wait.unsubscribe==="function"){try{wait.unsubscribe();}catch(_error){}}if(wait&&wait.returning)fsbListened(wait.path,null);}
1515:   function fsbWaitFail(path,error){
1516:     const wait=fsbWait&&fsbWait.path===path?fsbWait:null;fsbDetachWait();fsbStats.listenerFallbacks+=1;
1517:     const code=String(error&&error.code||"").toLowerCase(),lasting=Boolean(error)&&(fsbIsQuotaError(error)||/permission|unauthenticated/.test(code));
1518:     // A listener that stayed up a minute starts the count again; one that keeps dying right after it is built backs off.
1519:     const count=(wait&&wait.attachedAt&&fsbNow()-wait.attachedAt>=FSB_WAIT_RETRY_MS?0:(fsbWaitFailures.get(path)||0))+1;fsbWaitFailures.set(path,count);
1520:     const delay=lasting?FSB_WAIT_RETRY_MS:(FSB_WAIT_BACKOFF_MS[count-1]??FSB_WAIT_RETRY_MS);
1521:     fsbWaitFailed.set(path,fsbNow()+delay);fsbStats.listenerRebuildWaitMs=delay;
1522:     // The screens that were waiting on it check once now (their own timers pick up the rebuilt listener after the delay).
1523:     if(wait&&!lasting)fsbWakeOwners(wait);
1524:   }
1525:   // Forgotten copies are never reused, but their content is kept for change detection: a document that is merely forgotten
1526:   // (not changed) must not count as changed, or every later check would re-run on fresh reads and forget again.
1527:   function fsbForgetContext(){fsbDenied.clear();for(const [path,entry] of fsbEntries)if(!fsbOwnAccountPath(path))entry.forgotten=true;}
1528:   function fsbWakeOwners(wait){
1529:     for(const info of wait.owners.values()){
1530:       const wake=info.wake;
1531:       if(typeof wake!=="function")continue;
1532:       if(typeof root.setTimeout==="function")root.setTimeout(()=>{try{wake();}catch(_error){}},0);
1533:       else{try{wake();}catch(_error){}}
1534:     }
1535:   }
1536:   function fsbWakeReturning(){
1537:     for(const wake of fsbReturnWakes.values()){if(typeof root.setTimeout==="function")root.setTimeout(()=>{try{wake();}catch(_error){}},0);}
1538:   }
1539:   function fsbRouletteMarkOnly(path,snapshot){
1540:     try{return /^rivalries\/[^/]+\/transferChallenges\/season_\d+$/.test(String(path||""))&&Boolean(snapshot&&snapshot.exists&&snapshot.exists())&&snapshot.data().phase==="NOT_STARTED";}catch(_error){return false;}
1541:   }
1542:   function fsbWaitDelivery(wait,snapshot){
1543:     if(fsbWait!==wait)return;
1544:     if(!snapshot||!snapshot.metadata||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){wait.healthy=false;return;}
1545:     fsbTap(wait.path,snapshot);
1546:     const serial=fsbSerial(snapshot),version=fsbVersion(snapshot);
1547:     const before=wait.serial!==null?wait.serial:fsbSerial(fsbEntries.get(wait.path)&&fsbEntries.get(wait.path).snapshot);
1548:     const changed=before!==null&&before!==serial;
1549:     wait.snapshot=snapshot;wait.serial=serial;wait.version=version;wait.healthy=true;wait.dirty=false;wait.confirmedAt=fsbNow();
1550:     if(wait.lagUntil&&(fsbVersionCompare(version,wait.lagVersion)>=0&&version!==null||serial===wait.lagSerial)){wait.lagUntil=0;wait.lagVersion=null;wait.lagSerial=null;}
1551:     fsbStats.listenerDeliveries+=1;fsbCountRead(fsbMeterUnits(snapshot,true),true,fsbReadLookups(wait.path));wait.priced=true;
1552:     if(wait.returning){wait.returning=false;const listen=fsbListens.get(wait.path);if(listen){fsbListens.delete(wait.path);fsbStats.listenerServed+=1;listen.resolve(snapshot);}}
1553:     // r84 trim: the delivered server copy also becomes this page's copy. Before, a copy marked dirty by this page's own save
1554:     // stayed behind the listener, so the next 30 s server check of the waited document always looked "changed" and re-ran
1555:     // the whole check on fresh reads (about 9 documents) after every lock.
1556:     fsbEntries.delete(wait.path);fsbEntries.set(wait.path,{snapshot,at:fsbNow(),dirty:false,immutable:fsbImmutable(wait.path,snapshot)});
1557:     // r87 RT5-FLOW-02: a partner's roulette mark only adds a role to the season's pre-window Transfer document; no other
1558:     // document can have changed with it, so the waiting screen wakes on the listener's copy without forgetting (and re-reading)
1559:     // the rest of its context. Anything else, including the window opening, forgets as before.
1560:     if(changed){if(!fsbRouletteMarkOnly(wait.path,snapshot)){fsbForgetContext();fsbChainAt=fsbNow();}fsbWakeOwners(wait);}
1561:   }
1562:   // r86 red team #18: back from hidden, the wait listener the page had is attached again at once for the same screens, and a
1563:   // read of its document waits up to 5 s for its first server delivery, instead of the screen reading it from the server and
1564:   // its next 3 s check attaching the listener (a second read).
1565:   function fsbWaitReturning(){
1566:     const back=fsbWaitReturn;fsbWaitReturn=null;
1567:     if(!back||fsbReturnPaths.includes(back.path)||fsbListens.has(back.path))return;
1568:     for(const info of back.owners)fsbWatchWaitPoint(info.owner,back.path,info.wake,{relaxed:info.relaxed});
1569:     if(!fsbWait||fsbWait.path!==back.path||fsbWait.snapshot)return;
1570:     fsbWait.returning=true;
1571:     const listen={};listen.promise=new Promise(resolve=>{listen.resolve=resolve;});fsbListens.set(back.path,listen);
1572:     if(typeof root.setTimeout==="function")root.setTimeout(()=>fsbListened(back.path,null),5000);
1573:   }
1574:   function fsbWatchWaitPoint(owner,path,wake,options){
1575:     const at=fsbNow(),relaxed=Boolean(options&&options.relaxed===true);
1576:     if(fsbWait){for(const [key,info] of [...fsbWait.owners])if(key!==owner&&at-info.seen>FSB_WAIT_OWNER_MS)fsbWait.owners.delete(key);if(!fsbWait.owners.size)fsbDetachWait();}
1577:     const release=()=>{if(fsbWait&&fsbWait.owners.delete(owner)&&!fsbWait.owners.size)fsbDetachWait();return false;};
1578:     // r100 B6 JOIN speed: the rivalry document itself may be watched too (Daniel waiting on Nik's JOIN).
1579:     if(typeof path!=="string"||!/^rivalries\/[^/]+(?:\/[^/]+\/[^/]+)*$/.test(path)){fsbWaitAsks.delete(owner);if(!fsbHidden())fsbReturnWakes.delete(owner);return release();}
1580:     fsbWaitAsks.set(owner,{path,at});if(typeof wake==="function")fsbReturnWakes.set(owner,wake);
1581:     if(fsbPaused()||fsbHidden()||!fsbFirestore||(fsbWaitFailed.get(path)||0)>at)return release();
1582:     if(fsbWait&&fsbWait.path===path){fsbWait.owners.set(owner,{wake,seen:at,relaxed});return fsbWaitLive();}
1583:     if(fsbWait&&!(fsbWait.owners.size===1&&fsbWait.owners.has(owner)))return false;
1584:     const api=fsbSnapshotApi;
1585:     // r100 B6 JOIN speed: the first wait of a page loads the listener module; once it is loaded the same ask attaches at once
1586:     // (if the screen still asks for it), instead of on that screen's next timed check (3-4 s later on the JOIN waits).
1587:     // Line comments only below the generated Rules table: its "/*" path strings would pair with a block comment's end.
1588:     if(!api){const loading=fsbLoadSnapshotApi();if(loading&&typeof loading.then==="function")loading.then(()=>{const ask=fsbWaitAsks.get(owner);if(fsbSnapshotApi&&ask&&ask.path===path&&fsbNow()-ask.at<FSB_WAIT_OWNER_MS)fsbWatchWaitPoint(owner,path,wake,options);},()=>{});return release();}
1589:     fsbDetachWait();
1590:     const wait={path,attachedAt:at,owners:new Map([[owner,{wake,seen:at,relaxed}]]),snapshot:null,serial:null,version:null,healthy:false,dirty:false,confirmedAt:0,lagUntil:0,lagVersion:null,lagSerial:null,unsubscribe:null};
1591:     fsbWait=wait;fsbStats.listenersAttached+=1;
1592:     try{
1593:       wait.unsubscribe=api.onSnapshot(api.doc(fsbFirestore,path),{includeMetadataChanges:true},snapshot=>fsbWaitDelivery(wait,snapshot),error=>{fsbCountRead(fsbMeterFailureUnits(error),true,wait.priced?0:fsbReadLookups(path));if(fsbWait!==wait)return;fsbWaitFail(path,error);if(fsbIsQuotaError(error))fsbTrip();fsbAuthorityDenied(error,path);});
1594:     }catch(_error){if(fsbWait===wait)fsbWaitFail(path);}
1595:     return false;
1596:   }
1597: 
1598:   // One document, read on the server inside a transaction that ends before commit (one BatchGetDocuments, no write).
1599:   // r76: the waiting screen's authority listeners stop while the page is hidden and start again when it returns. A read
1600:   // of one of their documents that starts before that listener's first server delivery waits for it instead of reading the
1601:   // same document again, so a return costs one read per document. A listener that cannot deliver, or has not delivered within 5 s, hands the read back.
1602:   let fsbReturnPaths=[],fsbWasHidden=false;const fsbListens=new Map();
1603:   function fsbListenReturning(){for(const path of fsbReturnPaths)if(!fsbListens.has(path)){const listen={};listen.promise=new Promise(resolve=>{listen.resolve=resolve;});fsbListens.set(path,listen);if(typeof root.setTimeout==="function")root.setTimeout(()=>fsbListened(path,null),5000);}}
1604:   // Called by Season Commit's authority listeners: their first server delivery of a path (snapshot), or none (no path) when
1605:   // they stop. While they deliver a path, the context listener leaves it to them (fsbExternal).
1606:   function fsbListened(path,snapshot){if(path===undefined){fsbExternal.clear();for(const key of [...fsbListens.keys()])fsbListened(key,null);return;}if(snapshot)fsbExternal.add(path);const listen=fsbListens.get(path);if(!listen)return;fsbListens.delete(path);if(snapshot){fsbStats.listenerServed+=1;fsbRemember(fsbFirestore,{path},snapshot);}listen.resolve(snapshot||null);}
1607:   function fsbReturnListen(paths){fsbReturnPaths=Array.isArray(paths)?paths.filter(path=>typeof path==="string"):[];if(!fsbReturnPaths.length)fsbExternal.clear();for(const path of fsbReturnPaths){const watch=fsbCtxWatches.get(path);if(watch){watch.returning=false;fsbCtxDrop(path,false);}}for(const path of [...fsbListens.keys()])if(!fsbReturnPaths.includes(path))fsbListened(path,null);}
```
### lines 1798-1799
```javascript
1798:     // readServerNext(path): the next read of that document goes to the server, even inside the 2 s window (revocation checks).
1799:     readServerNext(path){if(typeof path==="string"&&path){fsbServerNext.set(path,fsbNow()+FSB_ASK_MS);if(fsbServerNext.size>FSB_MAX_ENTRIES)fsbServerNext.delete(fsbServerNext.keys().next().value);}},
```

## FILE: js/productionSharedFinalReconciliation.js (119 lines in total)
### lines 74-95
```javascript
74:   async function pfrRefreshNow(request=pfrRequest(),generation=authorityGeneration){
75:     if(!request||!pfrAuthorityMatches(request,generation))return pfrDiscard(request,generation);
76:     await pfrEnsureDependencies();if(!pfrAuthorityMatches(request,generation))return pfrDiscard(request,generation);
77:     // r100 read cut (B4): while Multi Season holds a season that is not terminal and only a setup, Career Start, season-start or
78:     // Transfer War screen shows, no final can be due (a season is accepted only on Season Results / Review): keep what is held, read nothing.
79:     if(typeof multiApi.quietNow==="function"&&multiApi.quietNow())return pfrCurrentView();
80:     const multiState=await multiApi.refresh();if(!pfrAuthorityMatches(request,generation))return pfrDiscard(request,generation);
81:     const historyState=await historyApi.refresh();if(!pfrAuthorityMatches(request,generation))return pfrDiscard(request,generation);
82:     const localState=localApi.refresh();if(!pfrAuthorityMatches(request,generation)||!pfrSnapshotsMatch(request,multiState,historyState,localState))return pfrDiscard(request,generation);
83:     const next=protocol.reconcile({sharedActive:true,multiSeason:multiState,history:historyState,localReconciliation:localState});
84:     if(!pfrAuthorityMatches(request,generation)||!pfrSnapshotsMatch(request,multiState,historyState,localState)||pfrTerminalClosed())return pfrDiscard(request,generation);
85:     view=next;viewContextKey=request.key;viewGeneration=generation;pfrRender();
86:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-final-reconciliation-state-change",{detail:view}));}catch(_error){}
87:     return view;
88:   }
89:   function pfrRefresh(){
90:     const request=pfrRequest();pfrTrackRequest(request);const generation=authorityGeneration;if(pfrTerminalClosed())return Promise.resolve(pfrClearView({bump:true}));if(!request)return Promise.resolve(pfrClearView());
91:     if(viewContextKey&&(viewContextKey!==request.key||viewGeneration!==generation))pfrClearView();
92:     if(refreshPromise&&refreshContextKey===request.key&&refreshGeneration===generation)return refreshPromise;
93:     busy=true;const current=pfrRefreshNow(request,generation).catch(error=>{if(pfrAuthorityMatches(request,generation)){pfrDiscard(request,generation);pfrReport("Could not confirm the final result",error);}return null;}).finally(()=>{if(refreshPromise===current){refreshPromise=null;refreshContextKey="";refreshGeneration=-1;busy=false;}if(wakePending&&!busy){wakePending=false;root.setTimeout?.(()=>pfrWake(),0);}});
94:     refreshPromise=current;refreshContextKey=request.key;refreshGeneration=generation;return current;
95:   }
```

## FILE: js/productionSharedSeasonResults.js (347 lines in total)
### lines 325-341
```javascript
325:   function pssrWaitingKey(){const active=["seasonEntry","mainMenu","standings"].some(id=>{const node=pssrField(id);return node&&!node.classList.contains("hidden");});if(!view||contextKey!==pssrRequestContext()?.key||!view.ownResult||view.state?.phase==="RESULTS_READY"||!active)return "";return `${contextKey}|publish`;}
326:   function pssrFastPollDue(){const key=pssrWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
327:   // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
328:   // timer checks stop while that listener is healthy; deliveries still wake the provider immediately.
329:   function pssrWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(pssrWaitingKey()||pssrLiveScreen()?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`:null)(pssrRequestContext()):null);}catch(_error){path=null;}let relaxed=false;try{relaxed=Boolean(path&&!pssrWaitingKey()&&pssrLiveScreen());}catch(_error){relaxed=false;}return budget.watchWaitPoint("season-results",path,pssrWaitWake,{relaxed});}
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
```

(End of packet FR1. Answer with the report only.)

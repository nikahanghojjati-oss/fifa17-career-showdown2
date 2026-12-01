# Fable 5.2 bounded hunt G16: Two tabs of one manager, or one manager on two devices: every tap and lock still lands once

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
A manager may have the game open twice: two tabs of one browser (they share localStorage, not sessionStorage), or two devices signed in as him (they share only the Firestore record). The game must still land every tap once, never let one copy undo the other, and keep both on the step the shared record says.
- **Tap memory (js/sharedTapMemory.js, W3):** notes live in localStorage, so a second tab sees the first tab's notes; a note is never handed out on the page that made the tap (`takeForResend`), expires after 4 hours, and is dropped in the next season or a closed Showdown.
- **Local saves:** the shell and drafts are in localStorage (js/storage.js `saveCurrentShowdown`, the `storage` event; Transfer War signing drafts sync across tabs with `pstcSigningDraftStorage`).
- **Ended tabs:** a BroadcastChannel tells other tabs a Showdown ended (`endedTabsChannel`); `resumeTabSessionAfterReload` restores the tab's play session.
- **Writes:** each write carries the device's play session; the Rules' write authority (`ssjrActorWriteAuthorityValid`, `ssjrWriteAuthorityValid`) checks it. A second device's sign-in can replace the held session (`srjEndHeldSession`).
- Per-step guards: Prime Pack's guess lock (`igsWithGuessLock`), Chamber Men's send (`cmsSend`), the Transfer War's lock resend (`pstcTapResend`), Career Start's acknowledgement (`pcstAcknowledge`).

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
- Then one block per finding: ID (G16-01, G16-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **One tap, one landing.** With two tabs (or two devices) of the same manager on the same step, can a tap in one and a resend or a tap in the other land twice, land the older value over the newer one, or block each other for good? Cover I STARTED AT, a Chamber Men kick, a Prime Pack guess, LOCK MY GUESSES / SIGNINGS, and CONFIRM MY RESULT.
2. **Notes across tabs.** Can tab B resend tab A's note (A is alive and its own write is still in flight), resend it twice (B and C), or clear A's note so a real resend never happens? Can a note written in tab A for Showdown X be resent by tab B after X ended and Y started?
3. **Local state clobbered.** Can one tab's local save, draft or tap note overwrite the other's newer state (last write wins in localStorage) so a tab shows an older step, an older draft or another season after a reload?
4. **Two devices, one session.** When the same manager signs in on a second device mid-season, can the first device keep writing with a session the Rules now refuse (each write failing with no way forward), or can the second device's session takeover end the rival's live session? Does the ended-Showdown broadcast reach only tabs of the same Showdown?
5. **Rules.** Do the write-authority rules refuse a normal write from the manager's live tab or device in any of these cases?

## Known (do not report)
- FR5-03 / PP-01: two live Prime Pack screens of the SAME manager whose guess transactions overlap can skip or forgive one WRONG guess chip (P3; points stay server-bound).
- H3-02: a second tab now reloads at its next safe Home moment after the first tab's update (FIXED #1692).
- H1-01: a tap queued behind a failed check clears its own note (FIXED #1692).
- Anyone holding an unlocked, signed-in device plays as that manager (by design).
- OR-2: a failed LOCK IN keeps the Chamber Men side locked for the kick (P3, listed).
- PR #1694 (FC follow-up, not yet merged) fixes exactly these, so they are KNOWN: FC1-01 trophy retry delay rounding, FC2-02 stale "continued into" note opening an old season's review, FC3-01 browsing restarting the results wait's fast 15 s window, FC3-02 the old-page reload test sampled only every 15 s, FC3-03 Date.now() in the results/commit wait checks.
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

## FILE: js/onlinePlayerIdentity.js (199 lines in total)
### lines 14-14
```javascript
14: function resumeTabSessionAfterReload(){if(tabResumeTried||state.status!=="ready"||!state.managerId)return;tabResumeTried=true;let held=null;try{held=root.sessionStorage?.getItem("careerModeShowdown.liveGame.v1");}catch(_){}if(!held)return;let tries=0;const go=()=>{const pair=root.CareerModePersistentNikDanielPair?.getState?.();if(!pair||pair.initialized!==true||pair.busy){if(tries++<30)root.setTimeout?.(go,500);else root.careerModeTabResumeLetGo=true;return;}const screen=typeof root.getActiveScreenName==="function"?root.getActiveScreenName():"mainMenu";if(pair.status!=="paired"){if(!homeReloadPairSettling(pair.status)){if(root.CareerModeProductionSharedJourneyEntry?.championAfterClose?.(pair))return;try{root.sessionStorage?.removeItem("careerModeShowdown.liveGame.v1");}catch(_){}}return;}if(screen&&screen!=="mainMenu")return;/* r79 gallery: js/ssjr.js keeps the loading screen up for this resume unless it fails */void openCanonicalCareerContinue().then(next=>{if(!next||next.status!=="paired")root.careerModeTabResumeLetGo=true;});};root.setTimeout?.(go,0);}
```
### lines 50-50
```javascript
50: function endedTabsChannel(){if(endedChannel!==null)return endedChannel||null;endedChannel=false;try{if(typeof root.BroadcastChannel==="function"){endedChannel=new root.BroadcastChannel(ENDED_CHANNEL);endedChannel.onmessage=event=>{const id=event&&event.data&&event.data.rivalryId;const p=root.CareerModePersistentNikDanielPair?.getState?.();if(!id||!p||p.rivalryId!==id||p.busy===true||root.getActiveScreenName?.()!=="mainMenu")return;void Promise.resolve(syncPersistentPairSidecar()).catch(()=>null).then(()=>configureOnlineProductSurface());};}}catch(_){endedChannel=false;}return endedChannel||null;}
```

## FILE: js/storage.js (80 lines in total)
### lines 38-42
```javascript
38: function saveCurrentShowdown(){cancelScheduledCurrentShowdownSave();return Boolean(window.CareerModeSaveLibraryRuntime?.isReady()&&window.CareerModeSaveLibraryRuntime.saveCurrentShowdown());}
39: function scheduleCurrentShowdownSave(delay=DEFAULT_DRAFT_SAVE_DELAY){if(!currentShowdown)return false;cancelScheduledCurrentShowdownSave();pendingCurrentSaveTimer=window.setTimeout(()=>{pendingCurrentSaveTimer=null;saveCurrentShowdown();},Math.max(0,Number(delay)||0));return true;}
40: function flushScheduledCurrentShowdownSave(){if(!pendingCurrentSaveTimer)return true;cancelScheduledCurrentShowdownSave();return saveCurrentShowdown();}
41: function flushPendingApplicationWrites(){const transferFlushed=typeof window.flushTransferDraftSave==="function"?window.flushTransferDraftSave():true;const currentFlushed=flushScheduledCurrentShowdownSave();return transferFlushed!==false&&currentFlushed!==false;}
42: function initializeStorageLifecycle(){if(storageLifecycleBound)return;storageLifecycleBound=true;initializeMotionPreferenceLifecycle();window.addEventListener("pagehide",flushPendingApplicationWrites);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flushPendingApplicationWrites();});window.addEventListener("storage",event=>{if(event.key===LEGACY_STORAGE_KEY)invalidateLegacyCache();if(event.key===APPLICATION_PREFERENCES_KEY){applicationPreferencesCache=null;applyApplicationMotionPreference();notifyApplicationPreferencesChanged("storage");}});}
```

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 256-308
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
```
### lines 1185-1188
```javascript
1185:   // Listen during bubbling so selector target handlers normalize the ID before the synchronous draft save.
1186:   // Red team R87-B-04: a second tab of the same signing entry saved a newer draft. This tab takes it over before its next
1187:   // autosave, so a stale form never writes over the newer signings (the browser sends this event only to the other tabs).
1188:   function pstcSigningDraftStorage(event){const role=view?.managerRole,key=role&&pstcSigningDraftKey(role);if(!key||event?.key!==key||!event.newValue)return;if(view?.state?.phase!=="SIGNING_ENTRY"||view.state.signingLockedRoles?.includes(role)||pstcReplayPhase())return;pstcRestoreSigningDraft(role,view.ownInputs||null,true);}
```

## FILE: js/productionSharedCareerStart.js (628 lines in total)
### lines 130-179
```javascript
130:   function pcstTapResend(result,state){
131:     if(busy||!result||result.ok!==true)return false;
132:     const memory=pcstTapMemory();if(!memory){void pcstTapMemoryLoad().then(loaded=>{if(loaded)pcstTapResend(result,state);});return false;}
133:     const scope=pcstTapScope(state);if(!scope||!memory.peek?.(scope))return false;
134:     const pending=result.state?.phase!=="CAREER_START_READY"&&!pcstOwnAcknowledged(result);
135:     const note=memory.takeForResend(scope,{pending,live:{rivalryId:scope.rivalryId,season:1}});
136:     if(!note)return false;
137:     const once=`${scope.rivalryId}|${scope.role}`;if(tapResendKey===once)return false;tapResendKey=once;
138:     if(typeof root.setTimeout==="function")root.setTimeout(()=>{void pcstAcknowledge({resendOperationId:note.operationId});},0);
139:     return true;
140:   }
141:   async function pcstAcknowledge({resendOperationId=""}={}){
142:     if(busy)return false;
143:     busy=true;lastError="";pcstRender();
144:     const operationId=resendOperationId||pcstRandomOperationId();
145:     if(!resendOperationId)pcstTapNote(operationId);
146:     try{
147:       return await pcstSerialize(async()=>{
148:         return pcstWithTimeout(async request=>{
149:         const ctx=await pcstProviderOptions(false,request);
150:         let current=await request.wait(provider.read(ctx.options));
151:         if(!current||current.ok!==true)throw Object.assign(new Error("Career Start could not be read."),{code:current&&current.code});
152:         if(current?.state?.phase==="CAREER_START_READY"||pcstOwnAcknowledged(current)){pcstTapClear(ctx.state);pcstApplyView(current,ctx.state);return true;}
153:         for(let attempt=0;attempt<2;attempt+=1){
154:           const result=await request.wait(provider.acknowledge({...ctx.options,operationId,baseRevision:current.revision||0}));
155:           if(result&&result.ok===true){pcstTapClear(ctx.state);pcstApplyView(result,ctx.state);return true;}
156:           const code=result&&result.code||"CAREER_START_PROVIDER_FAILED";
157:           // Job 21: two managers acknowledging at once -> the loser is rejected by the Rules (permission-denied); treat it like a stale revision (re-read, retry once).
158:           if(["CAREER_START_STALE_BASE_REVISION","CAREER_START_ROLE_ALREADY_ACKNOWLEDGED","CAREER_START_ALREADY_READY","permission-denied","firestore/permission-denied","permission_denied"].includes(code)){
159:             const refreshed=await request.wait(provider.read(ctx.options));
160:             if(!refreshed||refreshed.ok!==true)throw Object.assign(new Error("Career Start could not be reconciled after another acknowledgement."),{code:refreshed&&refreshed.code||code});
161:             current=refreshed;
162:             if(current?.state?.phase==="CAREER_START_READY"||pcstOwnAcknowledged(current)){pcstTapClear(ctx.state);pcstApplyView(current,ctx.state);return true;}
163:             if((code==="CAREER_START_STALE_BASE_REVISION"||code==="permission-denied"||code==="firestore/permission-denied"||code==="permission_denied")&&attempt===0)continue;
164:           }
165:           throw Object.assign(new Error("Career Start acknowledgement was rejected."),{code});
166:         }
167:         throw Object.assign(new Error("Career Start acknowledgement could not be reconciled."),{code:"CAREER_START_ACK_RETRY_EXHAUSTED"});
168:         });
169:       });
170:     }catch(error){
171:       lastError=pcstErrorText(error,"Your Career Start was not recorded.");
172:       pcstReport("Could not confirm Career Start",error);
173:       return false;
174:     }finally{
175:       // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
176:       pcstTapClear(pcstSetupState());
177:       busy=false;pcstRender();if(pcstReady())pcstScheduleAutoContinue();
178:     }
179:   }
```

## FILE: js/iconGuessStep.js (433 lines in total)
### lines 113-148
```javascript
113:   // One matched guess: this manager's used guesses +1, and the winner when it is right, on the latest record.
114:   // Phoenix W12 (r100): one tap spends one guess. The SDK runs this transaction again when a commit's answer is lost
115:   // (unavailable, deadline-exceeded) even though the write may have landed. The attempt that wrote remembers the count it
116:   // wrote; a later attempt of the same tap that reads exactly that count (only this manager moves his own count, and this
117:   // phone sends one guess at a time) knows its write landed and returns the stored round instead of spending again.
118:   // No new field: the Rules keep the round's 11 keys.
119:   async function igsApplyGuess(io,ctx,correct){
120:     const ref=igsRef(io,ctx.season),guess=igsGuess(),me=ctx.managerRole;let wrote=null;
121:     return io.sdk.runTransaction(io.firestore,async tx=>{
122:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null,record=igsRecord(data,ctx.season);
123:       if(!record)return {ok:false,reason:"BAD_RECORD"};
124:       // r101 FR5-04: each answer carries the revision of the record it read or wrote, so the screen never steps back to it.
125:       if(wrote&&record.chipsUsed[me]===wrote.chips&&(!correct||record.winner?.role===me))return {ok:true,correct,record,landed:true,revision:data.revision};
126:       const next=guess.applyGuess(record,{role:me,correct,atMs:io.now()});
127:       if(!next.ok)return next;
128:       wrote={chips:next.record.chipsUsed[me]};
129:       tx.update(ref,{[`chipsUsed.${me}`]:next.record.chipsUsed[me],namedBy:correct?me:null,revision:data.revision+1,...igsStamp(io)});
130:       return {...next,revision:data.revision+1};
131:     });
132:   }
133:   // This phone sends one guess at a time, in the order they were typed (a second tap waits for the first's answer).
134:   // r101 FR5-03 (Fable FR5): two tabs of the same manager on one phone each kept their own order, so their guess transactions
135:   // could overlap and the W12 landed check above could take the other tab's write for its own (one wrong guess forgiven). One
136:   // guess at a time per browser (Web Locks, shared by the tabs of this site, as Remote Joining's connect lock): the second tab's
137:   // transaction reads after the first tab's write. The wait for the other tab is bounded (10 s, then it sends as before);
138:   // without Web Locks or a timed abort nothing changes. No read, no new field: the Rules keep the round's 11 keys. (Two devices
139:   // of one manager stay PP-01, which needs per-guess evidence on the record.)
140:   const IGS_GUESS_LOCK="cms-prime-pack-guess",IGS_GUESS_LOCK_WAIT_MS=10000;
141:   function igsWithGuessLock(run){
142:     const locks=root.navigator&&root.navigator.locks;
143:     let signal=null;
144:     try{signal=locks&&typeof locks.request==="function"&&root.AbortSignal&&typeof root.AbortSignal.timeout==="function"?root.AbortSignal.timeout(IGS_GUESS_LOCK_WAIT_MS):null;}catch(_error){signal=null;}
145:     if(!signal)return run();
146:     let ran=false;
147:     return Promise.resolve().then(()=>locks.request(IGS_GUESS_LOCK,{signal},()=>{ran=true;return run();})).catch(error=>{if(ran)throw error;return run();});
148:   }
```

## FILE: js/chamberMenStep.js (732 lines in total)
### lines 111-168
```javascript
111:   // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
112:   // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
113:   // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
114:   // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
115:   // r100 FZ1: a plain update that does not answer may still be queued in the SDK when the transaction fails (offline); the
116:   // screen's locked letter (cmsPlay) keeps every later send of that kick on the same letter, so nothing can race it.
117:   async function cmsSend(io,ctx,letter,kick,confirmed){
118:     if(confirmed){
119:       let plain=null;
120:       const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
121:       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
122:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
123:       if(plain)return plain;
124:     }
125:     try{return await cmsSendOnce(io,ctx,letter,kick);}
126:     catch(error){
127:       if(!/permission/i.test(String(error&&error.code||"")))throw error;
128:       return cmsSendOnce(io,ctx,letter,kick);
129:     }
130:   }
131:   async function cmsSendOnce(io,ctx,letter,kick){
132:     const ref=cmsRef(io,ctx.season),me=ctx.managerRole,engine=cmsEngine();
133:     return io.sdk.runTransaction(io.firestore,async tx=>{
134:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
135:       if(!data){
136:         if(kick!==1)return {ok:false,reason:"NOT_THIS_KICK"};
137:         const next=engine.send({playerOne:"",playerTwo:""},me,letter);
138:         if(!next)return {ok:false,reason:"BAD_PICK"};
139:         tx.set(ref,{schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:io.rivalryId,seasonNumber:ctx.season,kicks:{playerOne:next.playerOne,playerTwo:next.playerTwo},revision:1,...cmsStamp(io)});
140:         return {ok:true,record:next};
141:       }
142:       const record=cmsRecord(data,ctx.season);
143:       if(!record)return {ok:false,reason:"BAD_RECORD"};
144:       if(!Number.isInteger(kick)||record[me].length!==kick-1)return {ok:false,reason:"NOT_THIS_KICK",record};
145:       // Codex C2: checked on every try of the transaction (a retry can run long after LOCK IN). Once the rival has locked in,
146:       // a letter that lands past his lock-in + LATE_MS is the timeout '-', as the Rules require.
147:       const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
148:       const next=engine.send(record,me,late?engine.timeout:letter);
149:       if(!next)return {ok:false,reason:"NOT_YOUR_KICK",record};
150:       tx.update(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
151:       return {ok:true,record:next};
152:     });
153:   }
154:   // The plain update for proposal A, or null when the confirmed copy does not allow it (not this kick on that copy, no
155:   // update in the SDK at hand): the transaction then decides on the record as it is now.
156:   async function cmsSendPlain(io,ctx,letter,kick,data){
157:     const me=ctx.managerRole,engine=cmsEngine(),record=cmsRecord(data,ctx.season);
158:     if(!record||!Number.isInteger(data.revision)||!Number.isInteger(kick)||record[me].length!==kick-1)return null;
159:     const api=await cmsSnapshotApi(io);
160:     if(!api||typeof api.updateDoc!=="function")return null;
161:     // Codex C2, as in the transaction: once the rival has locked in, a letter past his lock-in + LATE_MS is the timeout '-'.
162:     const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
163:     const next=engine.send(record,me,late?engine.timeout:letter);
164:     if(!next)return null;
165:     const ref=api===io.sdk?cmsRef(io,ctx.season):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
166:     await api.updateDoc(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
167:     return {ok:true,record:next};
168:   }
```

## FILE: js/sparkRemoteJoining.js (843 lines in total)
### lines 170-179
```javascript
170:   async function srjEndHeldSession(){
171:     if(!srjHeldSessionReplaceable())return {ok:false,code:"REMOTE_JOINING_SESSION_ALREADY_HELD",message:"The current connection cannot be replaced right now."};
172:     let context;
173:     try{context=await srjResolveContext();}
174:     catch(error){const message=`${srjPlain(error,"Could not check the connection.")} Your current connection was kept.`;srjSetState({status:"error",busy:false,message});return {ok:false,code:error&&error.code||"REMOTE_JOINING_REPLACE_FAILED",message};}
175:     if(!srjPendingContextMatches(context)){const message="The current private session belongs to a different Google account, browser or Showdown, so it was not replaced.";srjSetState({status:"error",busy:false,message});return {ok:false,code:"REMOTE_JOINING_REPLACE_CONTEXT_CHANGED",message};}
176:     const result=srjState.sessionState==="active"?await srjCloseSession():await srjRevokeSession();
177:     if(!result||result.ok!==true)return result||{ok:false,code:"REMOTE_JOINING_REPLACE_FAILED",message:"Could not end the connection. Try again."};
178:     return srjSessionBlocksStart()?{ok:false,code:"REMOTE_JOINING_SESSION_ALREADY_HELD",message:"Could not end the connection. Try again."}:{ok:true};
179:   }
```

## FILE: firestore.shared-setup-production.fragment.rules (338 lines in total)
### lines 49-99
```
49:     // client can change account status and the app ships no deletion flow; both accounts are checked at Session start and
50:     // Shared Setup open). Reads stay membership-only (ssjrEntitled), by decision: a lookup on every listener read would cost
51:     // hundreds of billed reads a season on the Spark limit.
52:     // ssjrActorWriteAuthorityValid holds the actor/Session/device/account facts. Season Commit calls it directly because its
53:     // create validator already sits near the 1,000-expression ceiling; every other shared write calls ssjrWriteAuthorityValid,
54:     // which adds the manager-pair shape checks on the same rivalry document (no extra lookup).
55:     function ssjrActorWriteAuthorityValid(rivalryId, deviceId, sessionId) {
56:       let actor = request.auth.uid;
57:       let rivalryRoot = get(/databases/$(database)/documents/rivalries/$(rivalryId));
58:       let rivalry = rivalryRoot.data.data;
59:       let actorAccount = get(/databases/$(database)/documents/accounts/$(actor));
60:       let device = get(/databases/$(database)/documents/accounts/$(actor)/devices/$(deviceId));
61:       let session = get(/databases/$(database)/documents/rivalries/$(rivalryId)/sessions/$(sessionId));
62:       let sessionData = session.data.data;
63:       return signedIn()
64:         && ssjrValidRivalryId(rivalryId)
65:         && ssjrValidDeviceId(deviceId)
66:         && validSessionId(sessionId)
67:         && rivalryRoot.data.lifecycleState == 'live'
68:         && rivalry.connectionState == 'active'
69:         && actor in rivalry.authorizedAccountIds
70:         && actorAccount.data.data.status == 'active'
71:         && device.data.objectId == deviceId
72:         && device.data.data.state == 'active'
73:         && session.data.objectId == sessionId
74:         && sessionData.rivalryId == rivalryId
75:         && sessionData.state == 'active'
76:         && sessionData.memberAccountIds is list
77:         && sessionData.memberAccountIds.size() == 2
78:         && rivalry.authorizedAccountIds[0] in sessionData.memberAccountIds
79:         && rivalry.authorizedAccountIds[1] in sessionData.memberAccountIds
80:         && sessionData.expiresAt is timestamp;
81:     }
82:     function ssjrWriteAuthorityValid(rivalryId, deviceId, sessionId) {
83:       let rivalry = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
84:       let slot0AccountId = rivalry.managerSlots[0].accountId;
85:       let slot1AccountId = rivalry.managerSlots[1].accountId;
86:       return ssjrActorWriteAuthorityValid(rivalryId, deviceId, sessionId)
87:         && rivalry.authorizedAccountIds is list
88:         && rivalry.authorizedAccountIds.size() == 2
89:         && rivalry.authorizedAccountIds[0] != rivalry.authorizedAccountIds[1]
90:         && rivalry.managerSlots is list
91:         && rivalry.managerSlots.size() == 2
92:         && rivalry.managerSlots[0].slotId == 'playerOne'
93:         && rivalry.managerSlots[1].slotId == 'playerTwo'
94:         && slot0AccountId != slot1AccountId
95:         && rivalry.managerSlots[0].entitlementState == 'active'
96:         && rivalry.managerSlots[1].entitlementState == 'active'
97:         && slot0AccountId in rivalry.authorizedAccountIds
98:         && slot1AccountId in rivalry.authorizedAccountIds;
99:     }
```

(End of packet G16. Answer with the report only.)

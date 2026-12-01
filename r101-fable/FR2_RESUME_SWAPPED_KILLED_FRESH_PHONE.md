# Fable 5.2 red-team job FR2: Resume on a swapped, killed or fresh phone: land where the shared record says, every tap once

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
3.0 made a phone that dies, reloads or is replaced resume from the shared record:
- **W2 fresh device (#1590):** a manager who signs in on another device mid-season lands on the step the shared record says. His own saved spin mark (`pstcOwnSpinSaved`) means Chamber Men, the pre-roulette squad step and RRR are done for him; his own locked guesses and signings count as seen (`pstcWitnessSet`), so no Transfer War phase is replayed.
- **W3 one shared tap memory (#1592, js/sharedTapMemory.js):** I STARTED AT (Career Start), Transfer War LOCK MY GUESSES / signings, CONFIRM MY RESULT (publish), LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on the device before they are sent. A tab killed or reloaded before the answer resends the same tap ONCE after its own read, only while the shared record still shows that step open for this manager. A note is never handed out on the page that made the tap, expires after 4 hours, and is dropped in the next season or a closed Showdown.
- **F3 Champion on a fresh phone (#1617, #1656, #1657):** a phone swapped right after the last CONFIRM opens on the Showdown Champion: the pair keeps the closed slot's ids, `adoptClosedShowdownShell()` rebuilds the shell, `attachRivalry({allowClosed:true})` attaches the closed rivalry (read-only), only when the close is at most 10 minutes old on a server-measured clock. The loading screen holds while that run decides (`championFreshPending`).
- **F8 resume never takes the player off a screen he opened (#1658):** a reload's resume that lands after the player tapped away from Home is held (`land`, `landDeferred`) and runs the next time Home shows. History reads the seasons side by side.
- **W5 (#1577):** a new Showdown on the same page clears every module's page memory (`CareerModeShowdownReset`).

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
- Then one block per finding: ID (FR2-01, FR2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Wrong step after a swap or kill.** Kill or swap a phone at each step (Chamber Men, RRR, Prime Pack, each Transfer War phase, Season Results before/after publish, between the two CONFIRMs, after the last CONFIRM). Can the new or reopened page land on an earlier step (replay a finished step, eat Prime Pack time), a later step (skip one the manager still owes), or another Showdown's step? Is `pstcOwnSpinSaved` ever true for a spin that did not finish, or false after it did?
2. **A tap twice or never.** Through `sharedTapMemory.js` and each module's `*TapResend`: can a noted tap land twice (reload loop, two tabs, the resend racing his own manual tap, the resend racing the rival's move that closed the step), land in the wrong season/role/Showdown, or never land while the record still shows it open? Can a note block or undo a later edit (EDIT MY RESULT, a changed guess)?
3. **Champion on a fresh phone.** Can the F3 path show the Champion for the wrong Showdown, show it for an ended-early (DELETED) Showdown, attach a closed rivalry so that a NEW Showdown later fails to start or JOIN, fire twice, or leave the loading screen up (or Home flashing) past the 15 s cap? Is the 10-minute window measured only on the server clock, and what happens when the clock is unknown?
4. **Held landing (F8).** Can `landDeferred` strand the player: a held landing that never runs, runs on a later, unrelated Home visit (another Showdown or after UNPAIR), or overrides a newer entry? Can it hold back a landing the player needs (Season Results, the Champion) for good?
5. **Page memory between Showdowns.** After a Showdown ends and a new one starts on the same page (no reload), can any state named in these files (tap notes, spin marks, witness sets, champion notes, held landings, W5 clears) carry the old Showdown into the new one, or clear something the live Showdown still needs?

## Known (do not report)
- CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season.
- The Transfer War verdicts still show once on a new phone, by design (W2 F2).
- Offline before a tap shows CONNECTION REQUIRED, by design; the tap memory is storage only, with no offline queue and no Firestore offline cache.
- A Champion on a fresh phone is shown only within 10 minutes of the close; after that Home shows and History holds the finished Showdown.
- Kept apart from the tap memory, by design: the Champion due note `cms.championPending.v1` and Terminal Close's in-page intent resend.
- Old saves, older builds and mixed versions are out of scope (pre-launch).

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

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 122-167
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
167:   function pstcAdvanceReplay(){if(!pstcReplayPhase())return false;replayQueue.shift();if(!replayQueue.length){replayContextKey="";pstcPrepareReplay();}pstcRender();return true;}
```
### lines 249-270
```javascript
249:   function pstcTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
250:   let tapMemoryLoading=null,tapResendKey="";
251:   function pstcTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=pstcLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>pstcTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
252:   function pstcTapScope(method,request,role=view?.managerRole){return request&&PSTC_TAP_STEP[method]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSTC_TAP_STEP[method],role}:null;}
253:   function pstcTapNote(method,request,payload){try{const scope=pstcTapScope(method,request);if(scope)pstcTapMemory()?.note?.(scope,{operationId:pstcRandomOperationId().replace(/^transfer_op_/,"tap_"),payload});}catch(_error){}}
254:   function pstcTapClear(method,request,role){try{const scope=pstcTapScope(method,request,role);if(scope)pstcTapMemory()?.clear?.(scope);}catch(_error){}}
255:   function pstcTapPending(method){const state=view?.state,role=view?.managerRole;if(!state||!role)return false;if(method==="lockGuesses")return state.phase==="GUESS_ENTRY"&&!state.guessLockedRoles?.includes(role);if(method==="lockSignings")return state.phase==="SIGNING_ENTRY"&&!state.signingLockedRoles?.includes(role);return false;}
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
```
### lines 744-746
```javascript
744:   // Phoenix W2: this manager's own spin mark for this season, from the Transfer Challenge read just made for this request (no
745:   // new read). Only before the window starts (once it has, view.state already says both spun).
746:   function pstcOwnSpinSaved(request){const role=view?.managerRole;return Boolean(view&&request&&viewContextKey===request.key&&!view.state&&(role==="playerOne"||role==="playerTwo")&&view.spinMarks&&view.spinMarks[role]);}
```
### lines 1043-1053
```javascript
1043:   // The roles whose mark is still missing for this season's window (empty once it opened, or when the roulette does not apply).
1044:   function pstcSpinsMissing(){
1045:     const request=pstcRequestContext();if(!view||view.state||!request||viewContextKey!==request.key||!pstcRouletteApplies(request))return [];
1046:     const spun=pstcSpunRoles();return ["playerOne","playerTwo"].filter(role=>!spun.includes(role));
1047:   }
1048:   const SPIN_WRITE_WAIT_MS=8000;
1049:   async function pstcAfterSpin(request){
1050:     if(!request||rouletteClearedKey!==request.key||!pstcRouletteApplies(request)||view?.state)return;
1051:     spinPendingKey=request.key;
1052:     let timer;await Promise.race([pstcMarkSpun(request),new Promise(resolve=>{timer=root.setTimeout(resolve,SPIN_WRITE_WAIT_MS);})]).finally(()=>root.clearTimeout(timer));
1053:   }
```

## FILE: js/productionSharedSeasonResults.js (347 lines in total)
### lines 112-134
```javascript
112:   // Phoenix W3 (one shared tap memory, js/sharedTapMemory.js): CONFIRM MY RESULT (publish) is noted on this phone before it is
113:   // sent, with its operationId and the reviewed result. If the tab dies before the write is known to have landed, the reopened
114:   // screen sends it once by itself after its own read, only while that read shows no result of this manager for this season.
115:   // A note never outlives its season or its Showdown. Without the helper every tap works exactly as before.
116:   function pssrTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
117:   let tapMemoryLoading=null,tapResendKey="";
118:   function pssrTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=pssrLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>pssrTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
119:   function pssrTapScope(request,role){return request&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:"seasonPublish",role}:null;}
120:   function pssrTapNote(request,role,operationId,result){try{const scope=pssrTapScope(request,role);if(scope)pssrTapMemory()?.note?.(scope,{operationId,payload:result});}catch(_error){}}
121:   function pssrTapClear(request,role){try{const scope=pssrTapScope(request,role);if(scope)pssrTapMemory()?.clear?.(scope);}catch(_error){}}
122:   function pssrTapResend(request){
123:     if(!request||!view||contextKey!==request.key||busy||!view.managerRole)return false;
124:     const memory=pssrTapMemory();if(!memory){void pssrTapMemoryLoad().then(loaded=>{if(loaded&&pssrContextMatches(request))pssrTapResend(request);});return false;}
125:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
126:     const scope=pssrTapScope(request,view.managerRole);if(!scope||!memory.peek?.(scope))return false;
127:     const pending=!view.ownResult&&view.state?.phase!=="RESULTS_READY";
128:     const note=memory.takeForResend(scope,{pending,live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
129:     if(!note||!note.payload||typeof note.payload!=="object")return false;
130:     const once=`${request.key}|${view.managerRole}`;if(tapResendKey===once)return false;tapResendKey=once;
131:     if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(pssrContextMatches(request))void pssrPublish(note);},0);
132:     return true;
133:   }
134:   function pssrRefresh(light=false){const request=pssrRequestContext();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;const current=pssrQueueProvider(()=>pssrRefreshNow(request,light===true));refreshPromise=current;current.then(()=>{if(refreshPromise===current)refreshPromise=null;},()=>{if(refreshPromise===current)refreshPromise=null;});return current;}
```
### lines 241-284
```javascript
241:   async function pssrPublish(resend=null){
242:     if(busy||!view?.managerRole)return false;
243:     // Phoenix W3: the noted tap sent again after a reload: the same result and the same operationId (a publish that did land
244:     // is bound to it, never written twice). It skips the form checks: the form was reviewed and confirmed before the note.
245:     if(resend)draft={contextKey,seasonNumber:view.seasonNumber,managerRole:view.managerRole,result:resend.payload,fingerprint:"",operationId:resend.operationId,baseRevision:null,sackedConfirmed:true};
246:     if(!draft)return false;
247:     // r89 Sacked: the confirm step. A sacked result ends the Showdown and is final, so the first PUBLISH tap only asks again.
248:     if(draft.result?.sacked===true&&draft.sackedConfirmed!==true){draft.sackedConfirmed=true;pssrSetError("");pssrRenderReview(draft.result);return false;}
249:     if(draft.contextKey!==contextKey||draft.seasonNumber!==view.seasonNumber||draft.managerRole!==view.managerRole){pssrSetError("This Showdown's season changed while you were reviewing. Review your result again.");draft=null;return false;}
250:     if(!resend){
251:       let currentResult;try{currentResult=pssrReadForm(view.managerRole);}catch(error){pssrSetError(error.message||error.code);return false;}
252:       if(pssrFingerprint(currentResult)!==draft.fingerprint){pssrSetError("Your result changed after you reviewed it. Tap EDIT MY RESULT, review it again, then publish.");return false;}
253:     }
254:     const request=pssrRequestContext();if(!request||!pssrContextMatches(request))return false;backGen+=1;if(backTimer!==null){try{root.clearTimeout?.(backTimer);}catch(_error){}backTimer=null;}busy=true;pssrSetError("");const publishRole=view.managerRole;let failed="";pssrRender();
255:     try{
256:       return await pssrQueueProvider(async()=>{
257:         const ctx=await pssrProviderContext(request);if(!pssrContextMatches(request))return false;
258:         let current=await pssrPublishRead(ctx,request);if(!pssrContextMatches(request))return false;
259:         let staleRetried=false,contentionRetries=0;
260:         for(;;){
261:           if(current.ownResult){pssrTapClear(request,publishRole);pssrDraftClear(publishRole,request);view={...current,setup:ctx.setup.setup,rivalryId:ctx.setup.rivalryId};contextKey=request.key;draft=null;pssrRender();return true;}
262:           draft.operationId=draft.operationId||pssrRandomOperationId();draft.baseRevision=Number(current.revision||0);
263:           // Codex #1592: a resend keeps the note it took (marked resent), so a reload during it never earns another resend.
264:           if(!resend)pssrTapNote(request,publishRole,draft.operationId,draft.result);
265:           const publishedResult=await pssrWithPrimePack(ctx,request,draft.result);if(!pssrContextMatches(request))return false;
266:           const published=await provider.publishResult({...ctx.options,operationId:draft.operationId,baseRevision:draft.baseRevision,result:publishedResult});
267:           if(published?.code==="SEASON_RESULTS_STALE_BASE_REVISION"&&!staleRetried){staleRetried=true;current=await pssrPublishRead(ctx,request);if(!pssrContextMatches(request))return false;continue;}
268:           // JOB-1611: two same-moment publishes can both lose to lock contention instead of one losing to the other's write.
269:           // One manager then gets aborted (SDK retries spent) or permission-denied (the rival's retried write had not landed
270:           // by the provider's last re-read) while the rival quietly retries and wins. Wait, re-read and publish again with
271:           // the same operationId (an own write that did land is bound, never written twice); bounded, then surfaced as before.
272:           // Fable job 3 F3-11: a denied publish whose re-read is refused outright (the partner ENDed the Showdown: RIVALRY_INACTIVE;
273:           // the Session closed) is a refusal, not contention: it stops at once with the same message instead of three more
274:           // publishes and re-reads. A re-read that is itself contended, denied or offline keeps the bounded JOB-1611 retry.
275:           if(PSSR_CONTENTION_CODES.includes(published?.code)&&contentionRetries<PSSR_CONTENTION_RETRY_MS.length){await pssrWait(PSSR_CONTENTION_RETRY_MS[contentionRetries]);contentionRetries+=1;if(!pssrContextMatches(request))return false;const fresh=await provider.read(ctx.options);if(!pssrContextMatches(request))return false;if(!(fresh?.ok!==true&&PSSR_DENIED_CODES.includes(published.code)&&!PSSR_READ_RETRY_CODES.includes(fresh?.code))){if(fresh?.ok===true)current=fresh;continue;}}
276:           const result=pssrResultError(published,"Your season result could not be confirmed.");if(!pssrContextMatches(request))return true;
277:           pssrTapClear(request,publishRole);pssrDraftClear(publishRole,request);view={...result,setup:ctx.setup.setup,rivalryId:ctx.setup.rivalryId};contextKey=request.key;draft=null;try{await pssrRefreshNow(request);}catch(_error){pssrRefresh().catch(()=>{});}return true;
278:         }
279:       });
280:     }catch(error){if(pssrContextMatches(request)){pssrSetError(error.message||error.code||"Confirming your season result failed.");pssrReport("Could not confirm your season result",error);}else failed=PSSR_BACK_FAILED;return false;}
281:     // Phoenix W3: this attempt got its answer on this page (landed, refused or failed): the note is done. It only ever serves a
282:     // tab that died before the answer, so an edit after a failed publish can never be replaced by the old result.
283:     finally{pssrTapClear(request,publishRole);busy=false;if(pssrContextMatches(request))pssrRender();else pssrRenderWhenBack(request,failed);}
284:   }
```

## FILE: js/productionSharedCareerStart.js (628 lines in total)
### lines 120-140
```javascript
120:   // Phoenix W3 (one shared tap memory, js/sharedTapMemory.js): I STARTED AT is noted on this phone before it is sent, with its
121:   // operationId. If the tab dies before it is known to have landed, the reopened Career Start sends it once by itself after its
122:   // own read, only while that read shows this manager not acknowledged and Career Start not ready. Without the helper every
123:   // tap works exactly as before.
124:   function pcstTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
125:   let tapMemoryLoading=null,tapResendKey="";
126:   function pcstTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=pcstLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>pcstTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
127:   function pcstTapScope(state){const role=state?.managerRole;return state&&/^pair_[0-9a-f]{64}$/.test(String(state.rivalryId||""))&&(role==="playerOne"||role==="playerTwo")?{rivalryId:state.rivalryId,season:1,step:"careerStart",role}:null;}
128:   function pcstTapNote(operationId){try{const scope=pcstTapScope(pcstSetupState());if(scope)pcstTapMemory()?.note?.(scope,{operationId});}catch(_error){}}
129:   function pcstTapClear(state){try{const scope=pcstTapScope(state);if(scope)pcstTapMemory()?.clear?.(scope);}catch(_error){}}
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
```

## FILE: js/productionSharedJourneyEntry.js (919 lines in total)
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
### lines 462-665
```javascript
462:   function validRivalry(id){return /^pair_[0-9a-f]{64}$/.test(String(id||""));}
463:   function championPending(){try{const id=String(root.readStorageValue?.(CHAMPION_KEY)||"");return validRivalry(id)?id:"";}catch(_error){return "";}}
464:   function clearChampionPending(rivalryId){try{if(rivalryId&&championPending()===rivalryId)root.removeStorageValue?.(CHAMPION_KEY);}catch(_error){}}
465:   // Phoenix W2 F3: the closed Showdown this phone has shown (or settled) its Champion screen for. Only a phone without it, and
466:   // without the due note above, takes the fresh-device path below; a phone that played the Showdown to its end never does.
467:   const CHAMPION_SHOWN_KEY="cms.championShown.v1";
468:   function championShown(){try{const id=String(root.readStorageValue?.(CHAMPION_SHOWN_KEY)||"");return validRivalry(id)?id:"";}catch(_error){return "";}}
469:   function noteChampionShown(rivalryId){try{if(validRivalry(rivalryId)&&championShown()!==rivalryId)root.writeStorageValue?.(CHAMPION_SHOWN_KEY,rivalryId);}catch(_error){}}
470:   function closedHere(){
471:     try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();if(t&&t.phase==="CLOSED"&&t.terminal===true&&validRivalry(t.rivalryId))return t.rivalryId;}catch(_error){}
472:     return "";
473:   }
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
485:   // The Showdown Champion screen of a closed Showdown: Season Results' host draws Final Winner from Terminal Close's verified
486:   // witness (js/seasonFinalV10.js) and fetches the finished history itself. When it cannot be shown, Home (the pair lets the
487:   // closed Showdown go there). Never a Season 1 screen.
488:   let championPromise=null;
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
500:   // F1: VIEW FINAL RESULT on a complete Showdown's dashboard: the Champion screen once closed, else the final season's results.
501:   function openFinalResult(){return closedHere()?openClosedShowdown():openSharedExperience();}
502:   // F1 item 3: a reload at the close found the pair already let the Showdown go, so Home opened instead of the Champion screen
503:   // this phone was due to show (js/onlinePlayerIdentity.js asks here instead of dropping the live-game flag; true means this
504:   // takes it over). Only the closed Showdown this phone saw finish (cms.championPending.v1), on its own save; one Terminal
505:   // Close read, then Season Results' host draws Final Winner. The flag, and with it js/ssjr.js's loading screen, stays until
506:   // the Champion screen (or Home) is up. Any other pair state forgets the note.
507:   function championAfterClose(pair){
508:     const run=championAfterCloseRun(pair);if(!run)return false;
509:     void run.catch(()=>false).then(shown=>{if(!shown)root.careerModeTabResumeLetGo=true;try{root.sessionStorage?.removeItem(LIVE_GAME_KEY);}catch(_error){}});
510:     return true;
511:   }
512:   function championAfterCloseRun(pair){
513:     const rivalryId=championPending();if(!rivalryId||!pair)return null;
514:     if(pair.rivalryId&&pair.rivalryId!==rivalryId){clearChampionPending(rivalryId);return null;}
515:     if(!pairSaysClosed(pair,rivalryId))return null;
516:     return championForClosedRivalry(rivalryId,pair);
517:   }
518:   function pairSaysClosed(pair,rivalryId){return Boolean(pair&&validRivalry(rivalryId)&&((!pair.rivalryId&&pair.closedRivalryId===rivalryId)||(pair.rivalryId===rivalryId&&pair.connectionState==="closed")));}
519:   // The Champion screen of one closed Showdown on this phone's own save: one Terminal Close read (none when this page already
520:   // holds it CLOSED), then Season Results' host draws Final Winner. False (Home stays) when it is not this save's, not CLOSED
521:   // with its finish witness (DELETED: ended early), or anything fails.
522:   // Codex on #1617: the closed Showdown's own save may already be active here (an earlier page rebuilt it, then its attach or
523:   // read failed), so that exact save goes on to the attach too; any other active save never does.
524:   async function adoptClosedShell(rivalryId,pair){
525:     const api=root.CareerModePersistentNikDanielPair;if(!api||typeof api.adoptClosedShowdownShell!=="function"||pair?.closedRivalryId!==rivalryId)return false;
526:     const before=root.CareerModeSaveLibraryRuntime?.getLibrarySnapshot?.();if(before?.activeSaveId&&before.activeSaveId!==pair.closedProviderSaveId)return false;
527:     try{return await api.adoptClosedShowdownShell()===true;}catch(_error){return false;}
528:   }
529:   async function championForClosedRivalry(rivalryId,pair,{recentOnly=false,outcome=null}={}){
530:     // outcome.settle=false: the answer may change on a later page (the server clock was not known, or the page left Home), so
531:     // the fresh-device caller does not note it as settled.
532:     const unsettled=()=>{if(outcome)outcome.settle=false;return false;};
533:     try{
534:       await ensureSaveAuthority();
535:       // Codex on #1617: the fresh-device window is judged by a server-measured clock only (a fresh device has no offset yet).
536:       // Unknown: nothing rebuilt, nothing read, nothing settled.
537:       const clock=recentOnly?await freshServerClock():null;
538:       if(recentOnly&&!clock)return unsettled();
539:       // Verify on #1617: the pair's own close time (the closed rivalry's updatedAt, from the pair read already made) gates the
540:       // rebuild, so a pair that names an old closed Showdown (a new browser long after) builds, points at and reads nothing.
541:       const pairAge=recentOnly?closeAge(pair?.closedAtMs,clock):null;
542:       if(recentOnly&&pairAge!==null&&pairAge>FRESH_CHAMPION_MS){if(outcome)outcome.old=true;return false;}
543:       if(recentOnly&&pairAge===null&&Number.isFinite(Number(pair?.closedAtMs))&&Number(pair.closedAtMs)>0)return unsettled();
544:       // Phoenix F3: a phone swapped right after the last CONFIRM has no save of this Showdown: its shell is rebuilt from the
545:       // closed pair's exact slot and pointed at the closed rivalry (only on a device with no other active save, and only for a
546:       // close the pair itself dates within the window; nothing written remotely).
547:       if(recentOnly&&pairAge!==null)await adoptClosedShell(rivalryId,pair);
548:       const library=root.CareerModeSaveLibraryRuntime?.getLibrarySnapshot?.();
549:       if(pair?.closedProviderSaveId&&library?.activeSaveId!==pair.closedProviderSaveId){clearChampionPending(rivalryId);return false;}
550:       // The closed Showdown's own save is put back in memory (as Home's CONTINUE does, without its navigation): Terminal Close
551:       // and Season Results work on the loaded save.
552:       if(!loadedShowdown()&&typeof root.loadSavedShowdown==="function"){const saved=root.loadSavedShowdown();if(!saved)return false;currentShowdown=typeof normalizeShowdown==="function"?normalizeShowdown(saved):saved;}
553:       // Terminal Close names the rivalry from this save's Connected Rivalry binding, which a fresh page has not read yet.
554:       const rivalry=await loadScript("rivalry","js/sparkConnectedRivalry.js",()=>root.CareerModeSparkConnectedRivalry);await rivalry?.initialize?.();
555:       const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);
556:       close.install?.();const state=close.getState?.()?.phase==="CLOSED"?close.getState():await close.refresh();
557:       if(!state||state.phase!=="CLOSED"||state.terminal!==true||state.rivalryId!==rivalryId){if(state?.phase==="DELETED")clearChampionPending(rivalryId);return false;}
558:       // Phoenix W2 F3: the fresh-device path shows the Champion only for a Showdown that closed moments ago by server time
559:       // (Terminal Close's own close time, the second gate).
560:       if(recentOnly){const age=closeAge(state.closedAtMs,clock);if(age===null)return unsettled();if(age>FRESH_CHAMPION_MS)return false;}
561:       // Codex on #1617: the manager may have left Home while this read ran; the Champion never takes over another screen.
562:       if(recentOnly&&(pageLeftHome||root.getActiveScreenName?.()!=="mainMenu"))return unsettled();
563:       return await openClosedShowdown();
564:     }catch(error){report("Could not open the Showdown Champion",error);return false;}
565:   }
566:   // r96 F3 (hunt 2.8.0, also 2.7.0): a phone opened again right after its final CONFIRM SEASON resumes into the still-live
567:   // Showdown (the reload resume or Home's CONTINUE SHOWDOWN: the pair's "continuing"). When the other phone's automatic close
568:   // lands during that entry, the entry's session is gone under it, so the page stayed on Home (WAITING FOR DANIEL) or on Remote
569:   // Joining's "Waiting for Daniel" for good: the close was only followed on game screens. Once this page learns the Showdown it
570:   // was entering has closed (the pair lets it go, or Terminal Close holds it CLOSED), it opens the Showdown Champion instead,
571:   // exactly as a reload after the close does. Only while that entry never got past Home (any game screen shown ends it), within
572:   // ENTRY_CLOSE_WINDOW_MS of it, once per Showdown on this page. One Terminal Close read on this path only (none when already
573:   // CLOSED here); ended early (DELETED) or any failure keeps Home. Nothing is written, nothing of the other phone is assumed.
574:   const ENTRY_CLOSE_WINDOW_MS=180000;
575:   let enteringRivalryId="",enteringAt=0,entryPairUnsubscribe=null,entryChampionRun=null;const entryCloseTried=new Set();
576:   function watchEntryPair(){
577:     if(entryPairUnsubscribe)return;const pair=root.CareerModePersistentNikDanielPair;if(!pair||typeof pair.subscribe!=="function")return;
578:     entryPairUnsubscribe=pair.subscribe(followEntryPair);followEntryPair(pair.getState?.());
579:   }
580:   // r96 F3b (Sol 6.2 SS-01): a same-tab refresh right after the final CONFIRM SEASON can read the pair as still live and then
581:   // see it close straight away, with no "continuing" between (the reload resume's own pair read already came back closed, or
582:   // the pair's listener let it go first), so the entry above was never armed. On a fresh page that has not left Home yet, a
583:   // live pair naming the Showdown this phone is due to crown (cms.championPending.v1, written at its final tap) arms the same
584:   // follow. Nothing else changes: the same window, once per Showdown, Home only, the same CLOSED-with-witness check (DELETED
585:   // or another save keeps Home). No read here.
586:   let pageLeftHome=false;
587:   function followEntryPair(next){
588:     if(!next)return;
589:     if(next.status==="continuing"&&validRivalry(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=Date.now();return;}
590:     if(!enteringRivalryId&&!pageLeftHome&&next.connectionState==="active"&&validRivalry(next.rivalryId)&&next.rivalryId===championPending()&&!entryCloseTried.has(next.rivalryId)){enteringRivalryId=next.rivalryId;enteringAt=Date.now();return;}
591:     if(pairSaysClosed(next,enteringRivalryId)){championAfterEntryClosed(enteringRivalryId,next);return;}
592:     championOnFreshDevice(next);
593:   }
594:   // Phoenix W2 F3 (swap fault, the lead's option 2): a manager whose phone died at the last CONFIRM SEASON signs in on another
595:   // device. That device has no due note (cms.championPending.v1 lives on the old phone) and has shown no Champion for this
596:   // Showdown, so Home showed and the Showdown Champion never appeared for him. Here, on such a device only (no due note, this
597:   // Showdown's Champion never shown or settled here, the page never left Home, the pair names the closed Showdown), once per
598:   // page: the same path a reload at the close takes (championForClosedRivalry: this save, one Terminal Close read, Season
599:   // Results' host draws Final Winner as today) but only when that close is FRESH_CHAMPION_MS old or less by the server-checked
600:   // close time. Older closes, ended early (DELETED), another save or any failure keep Home. A device that played to the end
601:   // notes its Champion as shown, so it never reads here; a settled answer is noted too, so a device reads here once at most.
602:   const FRESH_CHAMPION_MS=10*60*1000;let freshChampionTried=false,freshChampionRunning=false;
603:   // r100 B2 (Reus Gate, chase seeds 1078-1081 at 300 ms): js/ssjr.js keeps the loading screen up while this page's fresh-device
604:   // run is still deciding on Home, so the cover drops straight onto the Champion screen (or onto Home once it settles there)
605:   // and Home never shows under a Champion that lands a moment later. Bounded by js/ssjr.js's 15 s startup cap. No read here.
606:   function championFreshPending(){return freshChampionRunning&&root.getActiveScreenName?.()==="mainMenu";}
607:   function closedShowdownOf(pair){
608:     if(!pair)return "";
609:     if(!pair.rivalryId&&validRivalry(pair.closedRivalryId))return pair.closedRivalryId;
610:     return pair.connectionState==="closed"&&validRivalry(pair.rivalryId)?pair.rivalryId:"";
611:   }
612:   // The server clock, measured (Remote Joining's ID-token measure; no Firestore read), or null when it is not known: then
613:   // the device clock is never trusted for the window. clock() is the server time now.
614:   async function freshServerClock(){
615:     try{
616:       const [runtime,remote]=await Promise.all([loadScript("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime),loadScript("rj","js/sparkRemoteJoining.js",()=>root.CareerModeSparkRemoteJoining)]);
617:       if(!runtime||typeof runtime.ensureAccountServices!=="function"||!remote||typeof remote.serverNow!=="function"||typeof remote.serverClockKnown!=="function")return null;
618:       const user=(await runtime.ensureAccountServices())?.auth?.currentUser;if(!user)return null;
619:       const now=Number(await remote.serverNow(user));if(!Number.isFinite(now)||now<=0||remote.serverClockKnown()!==true)return null;
620:       return ()=>{const at=Number(remote.clockNow?.());return Number.isFinite(at)&&at>0&&remote.serverClockKnown()===true?at:null;};
621:     }catch(_error){return null;}
622:   }
623:   // How long ago (server time) a close landed, or null when either time is missing or the close looks more than a minute
624:   // ahead of the server clock (never judged then).
625:   function closeAge(atMs,clock){const at=Number(atMs),now=typeof clock==="function"?clock():null;if(!Number.isFinite(at)||at<=0||!Number.isFinite(now))return null;const age=now-at;return age>=-60000?Math.max(0,age):null;}
626:   function championOnFreshDevice(pair){
627:     if(freshChampionTried||pageLeftHome||enteringRivalryId||championPending())return;
628:     const rivalryId=closedShowdownOf(pair);if(!rivalryId||championShown()===rivalryId||entryCloseTried.has(rivalryId))return;
629:     if(root.getActiveScreenName?.()!=="mainMenu")return;
630:     freshChampionTried=true;entryCloseTried.add(rivalryId);freshChampionRunning=true;
631:     const outcome={settle:true};
632:     void championForClosedRivalry(rivalryId,pair,{recentOnly:true,outcome}).finally(()=>{freshChampionRunning=false;}).then(shown=>{
633:       // Shown (noted by openClosedShowdown), too old by the server clock, ended early or another save: settled, never read here
634:       // again. Codex on #1617: an answer that may change (clock not known, the page left Home) is never settled.
635:       if(shown){noteChampionShown(rivalryId);return;}
636:       if(!outcome.settle)return;
637:       const t=root.CareerModeProductionSharedTerminalClose?.getState?.();
638:       if(outcome.old){noteChampionShown(rivalryId);return;}
639:       if(t&&t.rivalryId===rivalryId&&(t.phase==="CLOSED"||t.phase==="DELETED"))noteChampionShown(rivalryId);
640:       else{const library=root.CareerModeSaveLibraryRuntime?.getLibrarySnapshot?.();if(pair.closedProviderSaveId&&library?.activeSaveId&&library.activeSaveId!==pair.closedProviderSaveId)noteChampionShown(rivalryId);}
641:     },()=>false);
642:   }
643:   // r96 F3b: the reload resume (js/onlinePlayerIdentity.js openCanonicalCareerContinue) asks here before its START decision
644:   // when its fresh pair read says the Showdown is no longer live: true means the Champion screen of the Showdown this page
645:   // was entering, or due to crown, takes over (so START's "Waiting for Daniel" never opens over it).
646:   // It answers with that Champion run (a promise of whether Final Winner opened), or null when nothing takes over.
647:   function championTakingOver(pair){
648:     const id=enteringRivalryId||(!pageLeftHome?championPending():"");
649:     if(!validRivalry(id)||!pairSaysClosed(pair,id))return null;
650:     if(entryChampionRun&&entryChampionRun.rivalryId===id)return entryChampionRun.promise;
651:     if(!enteringRivalryId){enteringRivalryId=id;enteringAt=Date.now();}
652:     return championAfterEntryClosed(id,pair)&&entryChampionRun?entryChampionRun.promise:null;
653:   }
654:   function championAfterEntryClosed(rivalryId,pair){
655:     if(!validRivalry(rivalryId)||rivalryId!==enteringRivalryId||Date.now()-enteringAt>ENTRY_CLOSE_WINDOW_MS||entryCloseTried.has(rivalryId))return false;
656:     if(root.getActiveScreenName?.()!=="mainMenu")return false;
657:     entryCloseTried.add(rivalryId);enteringRivalryId="";
658:     // The entry's own layers over Home (GET READY, Remote Joining waiting for a session that is now closed) go first.
659:     disarmRemoteReturn();closePanel();try{root.CareerModeSparkRemoteJoining?.closePanel?.();}catch(_error){}try{root.CareerModeConnectPlayersScreenV10?.close?.({restoreFocus:false});}catch(_error){}
660:     // As after a reload at the close (championAfterClose): the live-game flag, and with it js/ssjr.js's loading screen, stays
661:     // until the Champion screen is up; when it cannot open, the resume lets go and Home shows.
662:     const promise=championForClosedRivalry(rivalryId,pair).catch(()=>false).then(shown=>{if(!shown)root.careerModeTabResumeLetGo=true;try{root.sessionStorage?.removeItem(LIVE_GAME_KEY);}catch(_error){}return shown;});
663:     entryChampionRun={rivalryId,promise};
664:     return true;
665:   }
```
### lines 731-788
```javascript
731:   function noteInput(event){
732:     try{
733:       const target=event&&event.target;if(!target||typeof target.closest!=="function"||target.closest(ENTRY_CONTROLS))return;
734:       const nav=target.closest(NAV_CONTROLS);
735:       if(nav&&(nav.disabled===true||nav.getAttribute?.("aria-current")==="page"||nav.getAttribute?.("aria-disabled")==="true"))return;
736:       if(nav||playerScreen&&activeScreen()===playerScreen.screen)navInputAt=Date.now();
737:     }catch(_error){}
738:   }
739:   function noteScreen(event){
740:     const screen=String(event?.detail?.screen||activeScreen()),input=navInputAt;navInputAt=0;
741:     if(!BROWSE_SCREENS.includes(screen)){playerScreen=null;return;}
742:     if(input&&Date.now()-input<=NAV_INPUT_MS)playerScreen={screen,at:Date.now()};else if(!playerScreen||playerScreen.screen!==screen)playerScreen=null;
743:   }
744:   function playerLeftHome(entry){const left=playerScreen;return Boolean(left&&left.at>=entry.startedAt&&BROWSE_SCREENS.includes(left.screen)&&activeScreen()===left.screen);}
745:   function activeScreen(){try{return String(root.getActiveScreenName?.()||"");}catch(_error){return "";}}
746:   function startupCoverGone(){const cover=root.document?.getElementById?.("loadingScreen");return !cover||cover.hidden===true||Boolean(cover.classList?.contains?.("hidden"));}
747:   function liveGameKept(){try{return root.sessionStorage?.getItem(LIVE_GAME_KEY)==="1";}catch(_error){return false;}}
748:   async function land(entry,step){
749:     if(entry&&entry.fromHome&&startupCoverGone()&&playerLeftHome(entry)){if(entry.seq===entrySeq)deferredLanding={seq:entry.seq,step,entry};return true;}
750:     return step(false);
751:   }
752:   function landDeferred(){
753:     const due=deferredLanding;if(!due||activeScreen()!=="mainMenu")return;
754:     deferredLanding=null;if(due.seq!==entrySeq||!liveGameKept())return;
755:     // Codex #1658: a held landing that fails on Home (Career Start, the dashboard, the Champion screen, League Roulette) gets the
756:     // entry's own failure handling, as when it failed at once inside openSharedExperience: an ended Showdown goes Home,
757:     // anything else opens GET READY with the error reported once. Never a silent report over a bare Home.
758:     void Promise.resolve().then(()=>due.step(true)).then(()=>applyLocalDrawLock(),error=>enterFailed(due.entry,due.entry.confirmed||null,error)).catch(error=>report("Could not enter the Showdown",error));
759:   }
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
773:     // r101 FY1-01 (Fable FY1): a later step of this entry (the dashboard landing) threw after the resume read saw the Showdown
774:     // ACTIVE, and Terminal Close now holds this entry's own rivalry CLOSED (the other phone's final close): its Champion
775:     // screen, never GET READY over the finished Showdown. What the page already holds answers (no read).
776:     try{if(confirmed&&validRivalry(confirmed.rivalryId)&&closedHere()===confirmed.rivalryId){await land(entry,openClosedShowdown);return true;}}catch(_error){}
777:     report("Could not enter the Showdown",error);await land(entry,()=>openPanel({routeToRemote:false}));return false;
778:   }
779:   async function openSharedExperience(){
780:     closePanel();let confirmed=null;
781:     const entry={seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:Date.now()};deferredLanding=null;
782:     try{
783:       await ensureSaveAuthority();
784:       confirmed=await confirmedSetupSnapshot();entry.confirmed=confirmed;
785:       if(confirmed&&await resumeAcceptedSeason(entry,confirmed)){applyLocalDrawLock();return true;}
786:       return await enterAfterResume(entry,confirmed);
787:     }catch(error){return enterFailed(entry,confirmed,error);}
788:   }
```
### lines 876-895
```javascript
876:   async function autoOpenAfterLoad(){
877:     if(!pending())return false;
878:     let pairState=null;
879:     try{if(await settledIdentity()){const known=root.CareerModePersistentNikDanielPair?.getState?.();pairState=known&&known.initialized===true&&known.busy!==true&&(known.rivalryId||known.closedRivalryId)?known:await currentPairStateForFreshStart();}}catch(_error){pairState=null;}
880:     // Only a positively observed pre-pair state reopens anything; unresolved authority (offline, timeout, error) keeps it closed.
881:     if(!pairState||!["unpaired","waiting"].includes(pairState.status)||pairAlreadyEstablished(pairState))return false;
882:     if(!pending())return false;
883:     // r79: a pending pre-pair shell reopens WAITING for Daniel (his code, or the code made now from his chosen seasons) and JOIN
884:     // for Nik. GET READY stays only as the fallback when neither applies or the decision cannot be made.
885:     let decision=null;try{decision=await whichShowdownIsLive(pairState);}catch(_error){decision=null;}
886:     // An older closed Showdown is remembered: only Daniel's fresh code-less shell (resume-waiting) reopens; nothing else (no GET READY).
887:     if(/^pair_[0-9a-f]{64}$/.test(String(pairState.closedRivalryId||""))&&!pairState.rivalryId&&!(decision&&decision.action==="resume-waiting"))return false;
888:     // PR #901: reload recovery puts Daniel's WAITING back over the locked league wheel (startup leaves Home active), so closing it
889:     // shows the wheel and its CONTINUE CAREER, not Home. The loading screen is held until this settles (js/ssjr.js, Reus Gate).
890:     // A markerless old code waits for an explicit real START.
891:     if(decision&&decision.action==="resume-waiting"&&await needsCareerStart(decision))return false;
892:     if(decision&&decision.action==="resume-waiting")await showLockedWheel();
893:     if(decision&&["resume-waiting","join","wait-for-daniel"].includes(decision.action))return followStartDecision(decision);
894:     return openPanel();
895:   }
```
### lines 909-915
```javascript
909:   function startupHoldWorthKeeping(){const current=entryIdentityState();return !current||entryIdentityReady()||["idle","connecting","signing-in","saving-manager"].includes(current.status);}
910:   function startStartupResume(){
911:     startupResumePromise=new Promise(resolve=>{releaseStartupHold=()=>resolve(true);});
912:     const identity=entryIdentity();let unsubscribe=null;const watch=()=>{if(!startupHoldWorthKeeping())releaseStartupHold();};
913:     try{unsubscribe=typeof identity?.subscribe==="function"?identity.subscribe(watch):null;}catch(_error){unsubscribe=null;}watch();
914:     setTimeout(()=>void autoOpenAfterLoad().catch(error=>report("Could not open career entry",error)).finally(()=>{releaseStartupHold();try{unsubscribe?.();}catch(_error){}}),0);
915:   }
```

## FILE: js/persistentNikDanielPair.js (756 lines in total)
### lines 19-37
```javascript
19:   function showdownResetClears(){const clears=root.CareerModeShowdownClears;return clears&&typeof clears==="object"?clears:(root.CareerModeShowdownClears={});}
20:   function showdownResetRun(reason){
21:     if(running)return null;
22:     running=true;const cleared=[],skipped=[],failed=[];
23:     try{for(const [name,clear] of Object.entries(showdownResetClears())){if(typeof clear!=="function")continue;try{(clear(reason)==="skip"?skipped:cleared).push(name);}catch(_error){failed.push(name);}}}
24:     finally{running=false;}
25:     runs+=1;last=Object.freeze({reason:String(reason||""),at:Date.now(),cleared:Object.freeze(cleared),skipped:Object.freeze(skipped),failed:Object.freeze(failed)});
26:     return last;
27:   }
28:   // Only a rivalry never seen on this page resets; the first one does not (the page has nothing earlier to forget), and a
29:   // rivalry seen before never resets again (no flapping).
30:   function showdownResetNoteRivalry(rivalryId){
31:     const id=String(rivalryId||"").trim().toLowerCase();if(!RIVALRY.test(id)||seen.has(id))return false;
32:     const earlier=seen.size>0;seen.add(id);if(!earlier)return false;
33:     showdownResetRun("new-showdown");return true;
34:   }
35:   showdownResetClears();
36:   root.CareerModeShowdownReset=Object.freeze({contractVersion:1,feature:"cms-showdown-reset",noteRivalry:showdownResetNoteRivalry,reset:showdownResetRun,
37:     registered:()=>Object.freeze(Object.keys(showdownResetClears())),runs:()=>runs,lastRun:()=>last,providerReadRequired:false,providerWriteRequired:false});
```
### lines 136-136
```javascript
136:   function pairRememberActiveShell(){if(state.status!=="paired"||state.connectionState!=="active"||!pairValidSaveId(state.providerSaveId))return;try{if(typeof root.readStorageValue==="function"&&typeof root.writeStorageValue==="function"&&root.readStorageValue(PAIRED_SHELL_KEY)!==state.providerSaveId)root.writeStorageValue(PAIRED_SHELL_KEY,state.providerSaveId);}catch(_error){}}
```
### lines 348-348
```javascript
348:   async function pairAttachRecoveryPointer(context,binding,rivalryId,{allowClosed=false}={}){const connected=await pairLoadConnectedRivalry();if(!connected?.attachRivalry)return{ok:false,connected:null,result:null};const result=await connected.attachRivalry({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,deviceId:context.deviceId,binding,rivalryId,indexedDBImpl:root.indexedDB,allowClosed:allowClosed===true});if(result?.ok&&typeof connected.initialize==="function")await connected.initialize();return{ok:Boolean(result?.ok),connected,result};}
```
### lines 365-387
```javascript
365:   // r80: this browser's Save Library is a cache of the live Showdown. When the pair read says one is live here (ACTIVE, or Daniel's
366:   // own code still PENDING) and the exact shell is missing, it is rebuilt from the pair link's exact ids and the seasons in the
367:   // rivalry id (js/saveLibraryRuntime.js adoptOnlineEntry). No read or write; an exact shell is reused, another save never touched.
368:   async function pairAdoptOnlineShell(role,connectionState,rivalryId,saveId,profileId){const normalized=pairNormalizeManagerRole(role);if(connectionState!=="active"&&!(connectionState==="pending-pair"&&normalized==="playerOne"))return false;const runtime=await pairEnsureSaveLibraryAuthority();if(pairHasExactShowdownShell(normalized,saveId,profileId))return true;if(typeof runtime.adoptOnlineEntry!=="function")return false;return(await runtime.adoptOnlineEntry({saveId,profileId,role:normalized,totalRounds:pairSeasonFromCapability(rivalryId)}))?.ok===true;}
369:   async function pairDeleteExactPreparedShell(context,role,saveId,profileId){
370:     const normalizedRole=pairNormalizeManagerRole(role);
371:     if(!pairValidSaveId(saveId)||!pairValidProfileId(profileId))throw pairErrorWithCode("PERSISTENT_PAIR_BINDING_INVALID","The old Showdown's details are not valid.");
372:     const runtime=await pairEnsureSaveLibraryAuthority(),binding=pairPreparedBindingForRole(context.pairing,normalizedRole);
373:     if(!binding)return{ok:true,status:"absent"};
374:     if(binding.saveId!==saveId||binding.profileId!==profileId)throw pairErrorWithCode("PERSISTENT_PAIR_LOCAL_CLEANUP_CONTEXT_CHANGED","The Showdown changed while the old connection was being removed. It was not deleted.");
375:     if(typeof runtime.deleteSave!=="function")throw pairErrorWithCode("PERSISTENT_PAIR_STORAGE_UNAVAILABLE","Safe Showdown removal is unavailable.");
376:     const result=runtime.deleteSave(saveId);
377:     if(!result||result.ok!==true||result.deletedSaveId!==saveId)throw pairErrorWithCode("PERSISTENT_PAIR_LOCAL_CLEANUP_FAILED","The old online connection was closed, but its unfinished Showdown could not be cleared.");
378:     try{root.sessionStorage?.removeItem("careerModeShowdown.sharedJourneyPending.v1");}catch(_error){}
379:     return{ok:true,status:"deleted",saveId};
380:   }
381: 
382:   // Phoenix F3 (Nik 2026-11-24, in 3.0): a phone swapped right after the last CONFIRM holds no save of the Showdown that just
383:   // closed. Its shell is rebuilt from the closed pair's exact slot ids (as pairAdoptOnlineShell does for a live one) so the
384:   // Champion can be shown once. Only on a device with no active save; an exact shell is reused. Then this device points at the
385:   // closed rivalry (Connected Rivalry attach: one read-only transaction of the device and the rivalry, a local pointer, nothing
386:   // written to Firebase), which Terminal Close needs before its own read.
387:   async function pairAdoptClosedShowdownShell(){const rivalryId=state.closedRivalryId,saveId=state.closedProviderSaveId,profileId=state.closedProviderProfileId,role=state.closedManagerRole;if(state.rivalryId||state.busy||!/^pair_[0-9a-f]{64}$/.test(String(rivalryId||""))||!pairValidSaveId(saveId)||!pairValidProfileId(profileId)||(role!=="playerOne"&&role!=="playerTwo"))return false;const runtime=await pairEnsureSaveLibraryAuthority();if(!pairHasExactShowdownShell(role,saveId,profileId)){if(runtime.getLibrarySnapshot?.()?.activeSaveId||typeof runtime.adoptOnlineEntry!=="function")return false;let totalRounds;try{totalRounds=pairSeasonFromCapability(rivalryId);}catch(_error){return false;}if((await runtime.adoptOnlineEntry({saveId,profileId,role,totalRounds}))?.ok!==true)return false;}const context=await pairResolveContext();const binding=await pairExactLocalBindingForProviderSlot(context.pairing,role,saveId,profileId);if(!binding)return false;const attached=root.CareerModeSparkConnectedRivalry?.getState?.();if(attached?.initialized===true&&attached.attached===true&&attached.rivalryId===rivalryId&&attached.accountId===context.accountId&&attached.binding?.saveId===saveId&&attached.binding?.profileId===profileId&&attached.binding?.managerRole===role)return true;return(await pairAttachRecoveryPointer(context,binding,rivalryId,{allowClosed:true})).ok===true;}
```

## FILE: js/sparkConnectedRivalry.js (1449 lines in total)
### lines 440-471
```javascript
440:   async function crAttachRivalry(options={}){
441:     try{
442:       const binding=crNormalizeBinding(options.binding);
443:       const rivalryId=crNormalizeRivalryId(options.rivalryId);
444:       const accountId=crNormalizeAccountId(options.user);
445:       const deviceId=String(options.deviceId||"");
446:       if(!/^device_[0-9a-f]{32}$/.test(deviceId))throw crError("CONNECTED_RIVALRY_DEVICE_NOT_REGISTERED","A registered private device is required.");
447:       crValidateSdk(options.firestore,options.firebaseSdk);
448:       const deviceRef=options.firebaseSdk.doc(options.firestore,"accounts",accountId,"devices",deviceId);
449:       const rivalryRef=options.firebaseSdk.doc(options.firestore,"rivalries",rivalryId);
450:       await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{
451:         const deviceSnapshot=await transaction.get(deviceRef);
452:         const rivalrySnapshot=await transaction.get(rivalryRef);
453:         crAssertActiveDeviceValue(deviceSnapshot.exists()?deviceSnapshot.data():null,deviceId);
454:         crAssertActiveRivalryValue(rivalrySnapshot.exists()?rivalrySnapshot.data():null,rivalryId,accountId,binding,{allowClosed:options.allowClosed===true});
455:       });
456:       const pointer=Object.freeze({
457:         schemaVersion:CR_POINTER_SCHEMA_VERSION,
458:         accountId,
459:         rivalryId,
460:         saveId:binding.saveId,
461:         profileId:binding.profileId,
462:         managerRole:binding.managerRole,
463:         deviceId,
464:         attachedAtEpochMs:Number(options.nowEpochMs===undefined?Date.now():options.nowEpochMs)
465:       });
466:       if(options.persistPointer!==false)await crStorePointer(pointer,options.indexedDBImpl||root.indexedDB);
467:       return {ok:true,status:"attached",rivalryId,pointer};
468:     }catch(error){
469:       return crResultError(error,"CONNECTED_RIVALRY_ATTACH_FAILED");
470:     }
471:   }
```

## FILE: js/ssjr.js (289 lines in total)
### lines 85-130
```javascript
85:   const STARTUP_CAP_MS=15e3,startupCapLeft=()=>{let now=0;try{now=root.performance&&typeof root.performance.now==="function"?root.performance.now():0;}catch(_error){now=0;}return Math.max(0,STARTUP_CAP_MS-now);};
86:   const resumeGate=async()=>{if(!pendingShell())return;const deadline=new Promise(resolve=>root.setTimeout(resolve,startupCapLeft()));const entry=await Promise.race([entryReady,deadline]);const resume=entry&&typeof entry.startupResume==="function"?entry.startupResume():null;if(resume)await Promise.race([Promise.resolve(resume).catch(()=>null),deadline]);};
87:   // r79 gallery: a reload in a live Showdown (this tab's careerModeShowdown.liveGame.v1 flag, js/productionSharedJourneyEntry.js)
88:   // is taken back into the game by js/onlinePlayerIdentity.js (Studio Z3) once the identity and the pair are ready. The hold above
89:   // let go first (that shell is already paired), so Home showed for 0.7-1.0 s, with a Remote Joining flicker, before the league
90:   // wheel; only the 2.7 s splash minimum hid it without reduced motion. The loading screen now stays until that resume has left
91:   // Home, the flag is dropped (pair no longer playing), the resume let go (careerModeTabResumeLetGo: failed or gave up), the
92:   // identity cannot resume (signed out, offline, choosing), or a screen that needs the player is up (GET READY, the identity card,
93:   // or a Remote Joining card settled on a session that is not active, e.g. hosting for the partner
94:   // again after the 4-hour session ended; its first, unresolved frame is part of the resume), bounded by js/app.js's 15 s startup cap.
95:   const liveGameHeld=()=>{try{return root.sessionStorage?.getItem("careerModeShowdown.liveGame.v1")==="1";}catch(_error){return false;}};
96:   const shownLayer=id=>{const el=root.document&&root.document.getElementById(id);return Boolean(el&&!el.hidden&&!el.classList.contains("hidden"));};
97:   const liveGameResumeOpen=()=>{
98:     if(!liveGameHeld()||startupCapLeft()<=0||root.careerModeTabResumeLetGo===true)return false;
99:     if(typeof root.getActiveScreenName==="function"&&root.getActiveScreenName()!=="mainMenu")return false;
100:     let current=null;try{current=root.CareerModeOnlinePlayerIdentity?.getState?.()||null;}catch(_error){current=null;}
101:     if(current&&!["idle","connecting","signing-in","saving-manager","ready"].includes(current.status))return false;
102:     if(shownLayer("productionSharedJourneyEntryOverlay")||shownLayer("onlinePlayerIdentityOverlay"))return false;
103:     if(shownLayer("sparkRemoteJoiningOverlay")){let remote=null;try{remote=root.CareerModeSparkRemoteJoining?.getState?.()||null;}catch(_error){remote=null;}if(remote&&remote.busy!==true&&typeof remote.sessionState==="string"&&!["active","unresolved"].includes(remote.sessionState))return false;}
104:     return true;
105:   };
106:   const liveGameGate=async()=>{while(liveGameResumeOpen())await new Promise(resolve=>root.setTimeout(resolve,50));};
107:   // r100 audit F2 (Nik 2026-11-26): a reload, a resume or a late join that lands on League Roulette kept the loading screen only
108:   // until it had left Home; it then faded over an empty screen while the 3D board was still being built (its engine, pictures
109:   // and shaders: seconds on a phone), and a frozen fade showed the empty screen for up to 4 s. It now stays until Select League
110:   // is really drawn: js/v10Screens.js clears data-v10-pending once the board has drawn its first frame and its V4 room is
111:   // decoded (or where 3D cannot run, once the plain wheel is). Bounded by the same 15 s startup cap.
112:   // Phoenix r100 FR8-04 (Fable FR8): the same holds for every game screen a reload lands on (Chamber Men, Prime Pack, Transfer
113:   // War, Season Results, the Champion screen...): js/v10Screens.js holds a screen (data-v10-pending) until it is drawn, and its
114:   // own cover cannot come up while this loading screen is still up (vsGateRaise), so letting go on "left Home" showed the held,
115:   // empty screen with no cover. The loading screen now stays while the screen the resume landed on is held, whichever it is,
116:   // bounded by the same 15 s startup cap. Home itself is not waited on here (the Reus Gate above already did).
117:   const leagueHeld=()=>{
118:     if(startupCapLeft()<=0||typeof root.getActiveScreenName!=="function")return false;
119:     const id=root.getActiveScreenName();if(!id||id==="mainMenu")return false;
120:     const el=root.document&&root.document.getElementById(id);return Boolean(el&&el.hasAttribute("data-v10-pending"));
121:   };
122:   const leagueGate=async()=>{while(leagueHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
123:   // r100 B2 (Reus Gate, chase seed 1078 at 300 ms): on a signed-in device whose storage was lost (no Champion note) right
124:   // after a close, js/productionSharedJourneyEntry.js opens the Showdown Champion after its own checks; the cover dropped onto
125:   // Home first and the Champion took Home over ~0.2 s later. (A brand-new browser is covered by B2's sign-in card hold.) The loading screen now stays while that run is deciding on Home
126:   // (championFreshPending), bounded by the same 15 s startup cap. Any other boot has no such run and does not wait.
127:   const championHeld=()=>{if(startupCapLeft()<=0)return false;try{return root.CareerModeProductionSharedJourneyEntry?.championFreshPending?.()===true;}catch(_error){return false;}};
128:   const championGate=async()=>{while(championHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
129:   root.careerModeHomeHold=1;
130:   const home=v10().then(reusGate).catch(error=>root.console?.warn?.("[Career Mode Showdown] Reus Gate could not check Home.",error)).then(resumeGate).catch(()=>null).then(liveGameGate).catch(()=>null).then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});
```

## FILE: js/productionSharedJourneyReconnect.js (239 lines in total)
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

## FILE: js/sparkSharedHistoryConvergence.js (97 lines in total)
### lines 1-97
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSparkSharedHistoryConvergence=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r12";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const RIVALRY_ID=/^pair_[0-9a-f]{64}$/;
11:   const DEVICE_ID=/^device_[0-9a-f]{32}$/;
12:   const PROFILE_ID=/^profile_[0-9a-f]{24}$/;
13:   const SAVE_ID=/^save_[0-9a-f]{24}$/;
14:   const defaultHistoryModule=typeof require==="function"?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence;
15:   const defaultCommitProvider=typeof require==="function"?require("./sparkSharedSeasonCommit.js"):root.CareerModeSparkSharedSeasonCommit;
16:   const defaultScoringProvider=typeof require==="function"?require("./sparkSharedCanonicalScoring.js"):root.CareerModeSparkSharedCanonicalScoring;
17:   const defaultCatalogModule=typeof require==="function"?require("./sharedShowdownCatalog.js"):root.CareerModeSharedShowdownCatalog;
18:   function hcpSetupProvider(){return typeof require==="function"?require("./sparkSharedShowdownSetup.js"):root.CareerModeSparkSharedShowdownSetup;}
19: 
20:   function hcpFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
21:   function hcpFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(hcpFreeze);Object.freeze(value);}return value;}
22:   function hcpError(error){return hcpFreeze({ok:false,code:error&&typeof error.code==="string"?error.code:"HISTORY_CONVERGENCE_PROVIDER_FAILED"});}
23:   function hcpRivalry(value){const id=String(value||"").trim().toLowerCase();if(!RIVALRY_ID.test(id))hcpFail("HISTORY_CONVERGENCE_RIVALRY_INVALID");return id;}
24:   function hcpDevice(value){const id=String(value||"").trim().toLowerCase();if(!DEVICE_ID.test(id))hcpFail("HISTORY_CONVERGENCE_DEVICE_INVALID");return id;}
25:   function hcpSession(value){const id=String(value||"").trim().toLowerCase();if(!/^session_[0-9a-f]{64}$/.test(id))hcpFail("HISTORY_CONVERGENCE_SESSION_INVALID");return id;}
26:   function hcpUid(user){const uid=user&&typeof user.uid==="string"?user.uid.trim():"";if(!uid)hcpFail("HISTORY_CONVERGENCE_AUTH_REQUIRED");return uid;}
27:   function hcpThroughSeason(value){const n=Number(value);if(!Number.isInteger(n)||n<1||n>10)hcpFail("HISTORY_CONVERGENCE_SEASON_INVALID");return n;}
28:   function hcpTeamCount(setup,catalogModule){const clubs=catalogModule?.catalog?.[setup?.leagueId];if(!Array.isArray(clubs)||clubs.length<2||clubs.length>20)hcpFail("HISTORY_CONVERGENCE_LEAGUE_INVALID");return clubs.length;}
29:   function hcpSdk(options){if(!options.firestore)hcpFail("HISTORY_CONVERGENCE_PROVIDER_UNAVAILABLE");for(const name of ["doc","runTransaction"]){if(!options.firebaseSdk||typeof options.firebaseSdk[name]!=="function")hcpFail("HISTORY_CONVERGENCE_PROVIDER_UNAVAILABLE");}return options.firebaseSdk;}
30:   function hcpSnapshot(snapshot){return snapshot&&typeof snapshot.exists==="function"&&snapshot.exists()?snapshot.data():null;}
31:   function hcpPath(sdk,db,...parts){return sdk.doc(db,...parts);}
32:   function hcpValidSlots(value,uid){
33:     const slots=value?.data?.managerSlots,authorized=value?.data?.authorizedAccountIds;
34:     if(!value||value.objectType!=="rivalry"||value.lifecycleState!=="live"||value.data?.connectionState!=="active"||!Array.isArray(slots)||slots.length!==2||!Array.isArray(authorized)||authorized.length!==2||new Set(authorized).size!==2||!authorized.includes(uid))hcpFail("HISTORY_CONVERGENCE_RIVALRY_INACTIVE");
35:     const ordered=ROLES.map(role=>slots.find(slot=>slot&&slot.slotId===role));
36:     if(ordered.some(slot=>!slot||slot.entitlementState!=="active"||typeof slot.accountId!=="string"||!slot.accountId.trim()||!PROFILE_ID.test(String(slot.profileId||""))||!SAVE_ID.test(String(slot.saveId||"")))||ordered[0].accountId===ordered[1].accountId||ordered[0].profileId===ordered[1].profileId||!ordered.every(slot=>authorized.includes(slot.accountId)))hcpFail("HISTORY_CONVERGENCE_BINDING_INVALID");
37:     return ordered.map(slot=>({slotId:slot.slotId,accountId:slot.accountId,profileId:slot.profileId,saveId:slot.saveId,entitlementState:"active"}));
38:   }
39:   function hcpValidSetup(value,rivalryId,throughSeason){
40:     if(!value||value.schemaVersion!==1||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6||!ROLES.includes(value.coordinatorRole)||![1,3,5,10].includes(value.totalSeasons)||throughSeason>value.totalSeasons||typeof value.leagueId!=="string"||!value.leagueId.trim()||!value.clubs||typeof value.clubs.playerOne!=="string"||typeof value.clubs.playerTwo!=="string"||!value.clubs.playerOne.trim()||!value.clubs.playerTwo.trim()||value.clubs.playerOne===value.clubs.playerTwo)hcpFail("HISTORY_CONVERGENCE_SETUP_INVALID");
41:     return value;
42:   }
43:   async function hcpReadAuthority(options,uid,rivalryId,throughSeason){
44:     const setupProvider=hcpSetupProvider();
45:     if(!setupProvider||typeof setupProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_SETUP_PROVIDER_UNAVAILABLE");
46:     const setupResult=await setupProvider.read(options);
47:     if(!setupResult||setupResult.ok!==true||!setupResult.state)hcpFail(setupResult?.code||"HISTORY_CONVERGENCE_SETUP_INVALID");
48:     const setup=hcpValidSetup(setupResult.state,rivalryId,throughSeason),sdk=hcpSdk(options),db=options.firestore;
49:     return sdk.runTransaction(db,async tx=>{
50:       const rivalry=hcpSnapshot(await tx.get(hcpPath(sdk,db,"rivalries",rivalryId)));
51:       return hcpFreeze({managerSlots:hcpValidSlots(rivalry,uid),setup});
52:     });
53:   }
54:   function hcpCreateProvider({historyModule=defaultHistoryModule,commitProvider=defaultCommitProvider,scoringProvider=defaultScoringProvider,catalogModule=defaultCatalogModule,authorityReader=hcpReadAuthority}={}){
55:     if(!historyModule||typeof historyModule.buildProjection!=="function"||typeof historyModule.verifyProjection!=="function")hcpFail("HISTORY_CONVERGENCE_PROTOCOL_UNAVAILABLE");
56:     if(!commitProvider||typeof commitProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_COMMIT_PROVIDER_UNAVAILABLE");
57:     if(!scoringProvider||typeof scoringProvider.read!=="function")hcpFail("HISTORY_CONVERGENCE_SCORING_PROVIDER_UNAVAILABLE");
58:     if(!catalogModule||!catalogModule.catalog)hcpFail("HISTORY_CONVERGENCE_CATALOG_UNAVAILABLE");
59:     if(typeof authorityReader!=="function")hcpFail("HISTORY_CONVERGENCE_AUTHORITY_READER_UNAVAILABLE");
60:     async function hcpRead(options={}){
61:       try{
62:         const rivalryId=hcpRivalry(options.rivalryId),sessionId=hcpSession(options.sessionId),deviceId=hcpDevice(options.deviceId),uid=hcpUid(options.user),throughSeason=hcpThroughSeason(options.throughSeason);
63:         hcpSdk(options);
64:         const authority=await authorityReader(options,uid,rivalryId,throughSeason);
65:         if(!authority||!Array.isArray(authority.managerSlots)||!authority.setup)hcpFail("HISTORY_CONVERGENCE_AUTHORITY_INVALID");
66:         const actor=authority.managerSlots.find(slot=>slot.accountId===uid);if(!actor)hcpFail("HISTORY_CONVERGENCE_ACTOR_NOT_ENTITLED");
67:         const teamCount=hcpTeamCount(authority.setup,catalogModule),seasons=[];
68:         // H1 F8 (r100): the seasons are read side by side, not one after another. Each season's reads are its own (its commit,
69:         // results and the two private results), so on a fresh page (a reload) one after another cost ~4 round trips more for
70:         // every accepted season: at 300 ms a request the reload's resume grew ~1 s a season and outlasted the 15 s startup
71:         // cap from season 7. The same documents are read (the documents every season shares are read once: the budget layer
72:         // shares a read in flight), and each season's answer is still checked in season order, so the same failure is reported (a
73:         // failing season no longer stops the later seasons' reads: those are paid only when a read fails).
74:         // Fully parallel on purpose (lead, 2026-11-28): reading season 1 alone first (to warm the shared documents) saved 20-70
75:         // billed reads a 9k-read 10-season game (~1%), but put one season's round trips back on every reload: 15.8 s at 450 ms
76:         // in season 9, the startup cap again. The boot under the cap (Reus Gate, smoothness) outranks that 1%. Post-3.0 idea.
77:         const reads=[];
78:         for(let seasonNumber=1;seasonNumber<=throughSeason;seasonNumber+=1){
79:           const shared={...options,rivalryId,sessionId,deviceId,seasonNumber,teamCount};delete shared.throughSeason;
80:           reads.push((async()=>{const commit=await commitProvider.read(shared);if(!commit||commit.ok!==true||commit.committed!==true||commit.phase!=="ACKNOWLEDGED"||commit.revision!==3)return {commit};return {commit,scoring:await scoringProvider.read(shared)};})().catch(thrown=>({thrown})));
81:         }
82:         for(const {commit,scoring,thrown} of await Promise.all(reads)){
83:           if(thrown)throw thrown;
84:           if(!commit||commit.ok!==true||commit.committed!==true||commit.phase!=="ACKNOWLEDGED"||commit.revision!==3)hcpFail(commit?.code||"HISTORY_CONVERGENCE_COMMIT_NOT_ACKNOWLEDGED");
85:           if(!scoring||scoring.ok!==true||scoring.authoritative!==true||scoring.phase!=="SCORING_RECONCILED")hcpFail(scoring?.code||"HISTORY_CONVERGENCE_SCORING_INVALID");
86:           seasons.push({commit:{...commit,rivalryId},scoring:{...scoring,rivalryId}});
87:         }
88:         const projection=historyModule.buildProjection({rivalryId,setup:authority.setup,managerSlots:authority.managerSlots,seasons});historyModule.verifyProjection(projection);
89:         return hcpFreeze({ok:true,authoritative:true,runtimeRevision:RUNTIME_REVISION,phase:"HISTORY_CONVERGED",revision:1,rivalryId,managerRole:actor.slotId,throughSeason,acceptedRevisionKey:projection.acceptedRevisionKey,projection});
90:       }catch(error){return hcpError(error);}
91:     }
92:     return hcpFreeze({contractVersion:1,feature:"ssjr-spark-shared-history-convergence",runtimeRevision:RUNTIME_REVISION,read:hcpRead,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,requiresCanonicalScoring:true,sourceAuthorityPaths:Object.freeze(["rivalries/{rivalryId}","rivalries/{rivalryId}/sharedSetup/authoritative","rivalries/{rivalryId}/seasonCommits/season_{N}"])});
93:   }
94: 
95:   const provider=hcpCreateProvider();
96:   return Object.freeze({...provider,createProvider:hcpCreateProvider});
97: });
```

(End of packet FR2. Answer with the report only.)

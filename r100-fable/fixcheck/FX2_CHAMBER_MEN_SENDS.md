# Fable 5.2 fix check FX2: Chamber Men sends never hang, never step back, keep their clock (FR7-01..04)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and turn order, one letter per kick, the 14.6 s miss deadline, the W8 bridge reads, the visibility resync, LOCK IN taps.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FX2-01, FX2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1673 "r100 FR7: Chamber Men sends never hang, never step back, keep their clock", head `1fab2aa12a5228ec24a399a278d444e9e410200b`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/r100-fr7-chamber-men-browser-contracts.cjs, tests/contracts/r88-chamber-men-contracts.cjs, tests/contracts/r88-fable17-fixes-contracts.cjs, tests/pos20-registry/r100-fr7-chamber-men-browser-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier, at RC tip 97ebbf98) | Fix PR |
|---|---|---|---|---|
| FR7-01 | P1 UNSURE | CONFIRMED, P1 (under a stream fault) | onData sets `confirmed` from bridge reads too (js/chamberMenStep.js:617), so cmsSend takes the plain updateDoc (:150), which is acknowledged on the write stream. A stream fault holds it back with no timeout, so `sending` stays true and neither LOCK IN nor the '-' timeout can send. Proven in the browser: no write after 5.5 s on 97ebbf98. | #1673 (no plain update while bridged; transaction past 4 s) |
| FR7-03 | P1 UNSURE | CONFIRMED in part, P1 (narrow: sleep, then the rival locks in during the resync) | pstcAuthoritativeNow checks clockServerEpochMs/clockPerformanceMs, not clockRefreshPerformanceMs, so the resync gives no NaN, no throw and no "0:NaN". But after the phone slept the estimate is stale (performance.now stalls), and a clock latched during the resync gets an early deadline, so an instant '-' is sent when the corrected time lands (proven on 97ebbf98). | #1673 (no latch/timeout while resyncing, at most 3 s; clock rebuilt after) |
| FR7-02 | P1 kick 14 / P2 UNSURE | CONFIRMED, P1 on kick 14, P2 on kicks 1-13 | Both send answers set `record=result.record` (:596/:597) without onData's never-step-back test. A late answer drops the rival's next lock-in, so that kick shows "No clock until ..." for good (proven on 97ebbf98). | #1673 (same test on send answers) |
| FR7-04 | P2 TRACED | CONFIRMED, P2 | The retry gate and notice use Date.now() (:589/:600), and a tap inside the 1.5 s window did nothing; a wall clock set back holds the timeout retry and LOCK IN for as long as it went back (proven: no write on 97ebbf98). | #1673 (steady clock; manual tap bypasses the gate) |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1673 DIFF: js/chamberMenStep.js (+31 -14)
```diff
@@ -19,6 +19,12 @@
   // Lead on #1588: a new listener often delivers a cached copy before its first server copy. Until the stream has delivered a
   // server copy once, the first bridge read waits BRIDGE_FIRST_MS, so a healthy (slow) start never pays a bridge read.
   const BRIDGE_FIRST_MS=5000;
+  // r100 FR7-01: a plain update is acknowledged on the SDK's write stream, which a stream fault can hold back for as long as it
+  // lasts. Past PLAIN_WAIT_MS the send goes on by the transaction (separate calls, as the bridge's reads), on the record as it is
+  // now; the Rules' revision check keeps it to one letter whichever of the two lands first.
+  const PLAIN_WAIT_MS=4000;
+  // r100 FR7-03: the server time check after the page was hidden holds the pick clock for at most RESYNC_WAIT_MS.
+  const RESYNC_WAIT_MS=3000;
   // Codex C2: past the rival's lock-in by the pick clock, the last kick's reveal and 2 s for the network, a pick lands as the
   // timeout '-'. The Rules hold 16.6 s (the 2.2.0 reveal); this phone's own limit is never longer.
   const LATE_MS=PICK_MS+KICK_MS+2000;
@@ -102,7 +108,8 @@
   async function cmsSend(io,ctx,letter,kick,confirmed){
     if(confirmed){
       let plain=null;
-      try{plain=await cmsSendPlain(io,ctx,letter,kick,confirmed);}
+      const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
+      try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
       if(plain)return plain;
     }
@@ -180,7 +187,8 @@
           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
-      return ()=>{stopped=true;try{off();}catch(_error){}};
+      // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
+      const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
     }
     let stopped=false;
     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
@@ -448,8 +456,13 @@
       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
       // screen stops being shown.
-      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=0,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0;
+      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false;
       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
+      // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
+      // set back would hold LOCK IN and the timeout for as long as it went back).
+      const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
+      // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
+      const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
       const endNow=()=>end("ended");playEnd=endNow;
       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
@@ -571,35 +584,37 @@
         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
         // still gets its time, never more than KICK_MS on top of the shared deadline.
-        if(!clock&&theirsSent>=n){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
+        // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
+        // holds a stale time until then); the clock is set from the corrected time once it lands.
+        if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
         setChoices(!sending,sel);
         ui.status.className="cmStatus";
         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
         // F17-03: no clock until the rival locks in, and it says so.
         const theirPart=shooting?"dive":"shot";
-        ui.status.textContent=notice&&Date.now()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
+        ui.status.textContent=notice&&steady()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
         if(clock){
           const left=Math.max(0,clock.deadline-now());
           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
-          if(left<=0)send(true);
+          if(left<=0&&!resyncing)send(true);
         }else ui.clock.textContent="";
       };
       const send=timedOut=>{
-        if(sending||finished||Date.now()-lastSendFail<SEND_RETRY_MS)return;
+        if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
         const kick=engine.progress(record).done+1;
         if(engine.nextKick(record,me)!==kick)return;
         if(!timedOut&&!sel)return;
         sending=true;setChoices(false,sel);
-        cmsSend(io,ctx,engine.pick(timedOut?null:sel),kick,confirmed).then(result=>{
+        cmsSend(io,ctx,engine.pick(timedOut?null:sel),kick,stop?.live?.()===false?null:confirmed).then(result=>{
           sending=false;
-          if(result&&result.ok){notice=null;record=result.record;render();return;}
-          if(result&&result.record){record=result.record;}
+          if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
+          if(result&&result.record&&!behind(result.record)){record=result.record;}
           render();
         },error=>{
-          sending=false;lastSendFail=Date.now();root.CareerModeFirestoreBudget?.noteError?.(error);
+          sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
-          if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:Date.now()+NOTICE_MS};
+          if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
           render();
         });
       };
@@ -613,13 +628,15 @@
         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
         // Never step back: a late delivery older than what this phone already wrote is ignored.
-        if(record&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length))return;
+        if(behind(next))return;
         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
         render();
       };
-      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{if(!finished)render();});};
+      // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
+      // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
+      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;resyncing=true;Promise.race([Promise.resolve().then(()=>io.resync?.()),cmsWait(RESYNC_WAIT_MS)]).catch(()=>{}).then(()=>{resyncing=false;if(finished)return;clock=null;render();});};
       // ---- input ----
       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
       ui.lock.addEventListener("click",()=>send(false));
```

## PR #1673 FILE AT HEAD 1fab2aa1: js/chamberMenStep.js (662 lines in total), the functions around each change and their callers
### lines 8-39
```javascript
8:   // Chamber Men season step (r88; rules js/chamberMen.js; design https://claude.ai/artifact/KzN1uypy5EZhLx8C4AiQMK). Before Roster Russian Roulette both phones play 7 rounds turn by turn: kick A Daniel shoots and Nik keeps, kick B the reverse. Each phone shows only its own role (YOU SHOOT / YOU KEEP), and a kick is revealed once both picks are in. A manager's k-th shot fills chamber k of the rival's cylinder (goal = live round).
9:   // Shared record rivalries/{rid}/chamberMenRounds/season_N (Rules: season-results fragment): one pick letter per kick per manager, appended only by its owner, only for the kick on now and never ahead of the rival. A phone never sends the rival's pick; on its own timeout it sends "-" (the shot misses, the dive stays in the middle), even when a side was chosen but not locked in (Codex #1232).
10:   // Clock: 10 s on the Transfer Challenge server clock, started on a phone once the rival has locked in for that kick and this phone has finished showing the last kick; the deadline hangs on the rival's server lock-in time, so reopening the screen never resets it.
11:   // Reads: one listener while the screen is open (each of the 28 letters is one delivery per phone) plus one transaction read per letter this phone sends (14 a season); a finished shootout is kept on this phone, so the roulette needs no read for it.
12:   const ROLES=Object.freeze(["playerOne","playerTwo"]),NAMES=Object.freeze({playerOne:"Daniel",playerTwo:"Nik"});
13:   const STAGE_ID="cmStage",COLLECTION="chamberMenRounds",OBJECT_TYPE="sharedChamberMenRound";
14:   const DONE_KEY="careerModeShowdown.chamberMenDone.v2",KEPT_KEY="careerModeShowdown.chamberMenKicks.v2",KEYS_MAX=60,SCHEMA=2;
15:   const PICK_MS=10000,KICK_MS=4600,TICK_MS=200,POLL_MS=2500,LOAD_WAIT_MS=10000,SEND_RETRY_MS=1500,NOTICE_MS=2500;
16:   // Chamber Men keeps the 2.5 s pace (a kick's deadline is 14.6 s after the rival's kick, so a slower bridge would let the timer
17:   // decide a turn) and waits 5 s after a failed read.
18:   const BRIDGE_FAST_MS=2500,BRIDGE_FAST_FOR_MS=Infinity,BRIDGE_SLOW_MS=2500,BRIDGE_FAILED_MS=5000;
19:   // Lead on #1588: a new listener often delivers a cached copy before its first server copy. Until the stream has delivered a
20:   // server copy once, the first bridge read waits BRIDGE_FIRST_MS, so a healthy (slow) start never pays a bridge read.
21:   const BRIDGE_FIRST_MS=5000;
22:   // r100 FR7-01: a plain update is acknowledged on the SDK's write stream, which a stream fault can hold back for as long as it
23:   // lasts. Past PLAIN_WAIT_MS the send goes on by the transaction (separate calls, as the bridge's reads), on the record as it is
24:   // now; the Rules' revision check keeps it to one letter whichever of the two lands first.
25:   const PLAIN_WAIT_MS=4000;
26:   // r100 FR7-03: the server time check after the page was hidden holds the pick clock for at most RESYNC_WAIT_MS.
27:   const RESYNC_WAIT_MS=3000;
28:   // Codex C2: past the rival's lock-in by the pick clock, the last kick's reveal and 2 s for the network, a pick lands as the
29:   // timeout '-'. The Rules hold 16.6 s (the 2.2.0 reveal); this phone's own limit is never longer.
30:   const LATE_MS=PICK_MS+KICK_MS+2000;
31:   const SIDE_WORD=Object.freeze({L:"LEFT",M:"MIDDLE",R:"RIGHT"});
32:   const memo=new Map();// `${rid}|${season}` -> finished {playerOne, playerTwo} pick strings
33:   let running=null,wentHome=false;
34:   // E1 (2.4.0, Fable re-check 2): the partner's END SHOWDOWN (js/productionSharedTerminalClose.js) ends the shootout on screen at
35:   // once (end()): the screen session stops (its timer and record watch), no pick is sent after it, the TRY AGAIN card answers by
36:   // itself, and nothing more is drawn or navigated by this run.
37:   let endGen=0,runGen=0,runRivalry="",playEnd=null,askEnd=null;
38:   function cmsEnded(){return runGen!==endGen;}
39: 
```
### lines 94-121
```javascript
94:   // This manager's letter for kick n, on the latest record: created with the first letter of all, or his string grown by
95:   // one letter. {ok:true, record} once written; {ok:false, reason} when the record does not allow it (already sent, waiting
96:   // for the rival: the listener then shows the true state). kick: the kick this letter was picked for (Codex #1205): a send
97:   // that reaches the server after that kick is already in (a second tab, a transaction retry) is refused, never stored as
98:   // the next kick, so a shot never lands as a dive or the other way round.
99:   // Both managers locking in at the same moment write the same record at once. The Rules see the second write against the
100:   // record the first one just changed (kick 1: both create it; later kicks: a stale revision) and refuse it before the
101:   // transaction can retry, so a refused send is tried once more, on the record as it is now (one more transaction read,
102:   // only in that race). A second refusal is passed on (the clock or LOCK IN tries again).
103:   // r90 reads (proposal A): with the listener's last confirmed record in hand, the letter goes as a plain update built from
104:   // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
105:   // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
106:   // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
107:   // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
108:   async function cmsSend(io,ctx,letter,kick,confirmed){
109:     if(confirmed){
110:       let plain=null;
111:       const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
112:       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
113:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
114:       if(plain)return plain;
115:     }
116:     try{return await cmsSendOnce(io,ctx,letter,kick);}
117:     catch(error){
118:       if(!/permission/i.test(String(error&&error.code||"")))throw error;
119:       return cmsSendOnce(io,ctx,letter,kick);
120:     }
121:   }
```
### lines 173-197
```javascript
173:   // The listener on the round record; a timed transaction read when no listener is available. onData(null) = no record yet.
174:   async function cmsWatch(io,ctx,onData,onError){
175:     const api=await cmsSnapshotApi(io),ref=cmsRef(io,ctx.season);
176:     if(api){
177:       const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
178:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
179:       // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
180:       // server (one billed read each) every 2.5 s, as the kick clock needs; none while the page is hidden or the phone is offline,
181:       // and 5 s after a failed read. The reads stop as soon as a server copy is back. Worst case, a stream dead for 5 minutes on a
182:       // visible page: 120 reads on that phone (only during such a fault; a shootout lasts about 2-3 minutes).
183:       let stopped=false,live=true,bridging=false,served=false;
184:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
185:         try{while(!stopped&&!live){await cmsWait(next);if(stopped||live)break;
186:           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
187:           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
188:           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
189:       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
190:       // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
191:       const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
192:     }
193:     let stopped=false;
194:     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
195:     void poll();
196:     return ()=>{stopped=true;};
197:   }
```
### lines 450-654
```javascript
450:   // One screen session: "continue", "back", or an error object.
451:   function cmsPlay(ctx,io){
452:     return new Promise(resolve=>{
453:       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
454:       cmsLoadingOn();
455:       const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
456:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
457:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
458:       // screen stops being shown.
459:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false;
460:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
461:       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
462:       // set back would hold LOCK IN and the timeout for as long as it went back).
463:       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
464:       // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
465:       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
466:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
467:       const endNow=()=>end("ended");playEnd=endNow;
468:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
469:       // ---- drawing ----
470:       // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
471:       const drawBoard=upTo=>{
472:         const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
473:         for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
474:         for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
475:         for(const role of ROLES){
476:           ui.sides[role].goals.textContent=String(score[role]);
477:           // A manager's own cylinder is loaded by the rival's goals.
478:           const live=score[cmsOther(role)];
479:           ui.sides[role].label.textContent=cmsCylText(role,live);
480:         }
481:         return score;
482:       };
483:       const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
484:       const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
485:       const kickWords=kick=>{
486:         const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
487:         const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
488:         const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
489:         return {line:`${where} · ${keeperWords}`,result};
490:       };
491:       const showKick=(kick,animate)=>{
492:         const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
493:         const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
494:         // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
495:         const strike=()=>{
496:           if(finished)return;
497:           g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
498:           g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
499:           g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
500:           g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
501:           // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
502:           // shows the kick's end pose, as the words already say.
503:           const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
504:           g.scene?.kick({...k3,animate:animate&&sceneAtStart});
505:         };
506:         const sceneAtStart=Boolean(g.scene);
507:         cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
508:         if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
509:         const words=kickWords(kick);
510:         // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
511:         const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
512:         ui.round.textContent=counter(kick.kick);
513:         const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
514:         const tell=()=>{
515:           if(finished||token!==kickToken)return;
516:           setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
517:           ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
518:         };
519:         if(wait){
520:           setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
521:           ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
522:           root.setTimeout(tell,wait);
523:         }else tell();
524:         // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
525:         showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
526:       };
527:       // Shows the newly finished kicks one after the other, then carries on.
528:       const revealFrom=(from,kicks)=>{
529:         // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
530:         clock=null;ui.clock.textContent="";
531:         if(from>=kicks.length){revealing=null;render();return;}
532:         drawBoard(from+1);showKick(kicks[from],true);
533:         revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
534:       };
535:       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
536:       const setChoices=(enabled,picked)=>{
537:         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
538:           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled;
539:         }
540:         ui.lock.disabled=!enabled||!sel;
541:       };
542:       const showResult=()=>{
543:         if(resultShown)return;resultShown=true;
544:         const score=drawBoard(KICKS),chambers=engine.cylinders(record);
545:         cmsKeep(ctx,record);
546:         ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
547:         setTurn("done","FULL TIME","7 shots each","");
548:         // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
549:         const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
550:         ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
551:         ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
552:         ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
553:       };
554:       // ---- the state machine ----
555:       const render=()=>{
556:         if(finished||!record||revealing)return;
557:         const progress=engine.progress(record),kicks=engine.kicksOf(record);
558:         if(shown<progress.done){
559:           // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
560:           if(first){shown=progress.done;}
561:           else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
562:         }
563:         first=false;
564:         drawBoard(shown);
565:         if(progress.complete){showResult();return;}
566:         const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
567:         const mineSent=progress.sent[me],theirsSent=progress.sent[other];
568:         ui.round.textContent=counter(n);
569:         if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
570:         setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
571:         showRow(part);
572:         if(mineSent>=n){
573:           // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
574:           clock=null;ui.clock.textContent="";
575:           const letter=record[me][n-1];
576:           setChoices(false,letter);
577:           ui.status.className="cmStatus";
578:           ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
579:           return;
580:         }
581:         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
582:         // been shown on this phone); a screen opened mid-kick starts its clock now.
583:         if(selKick!==n){selKick=n;sel=null;clock=null;}
584:         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
585:         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
586:         // still gets its time, never more than KICK_MS on top of the shared deadline.
587:         // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
588:         // holds a stale time until then); the clock is set from the corrected time once it lands.
589:         if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
590:         setChoices(!sending,sel);
591:         ui.status.className="cmStatus";
592:         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
593:         // F17-03: no clock until the rival locks in, and it says so.
594:         const theirPart=shooting?"dive":"shot";
595:         ui.status.textContent=notice&&steady()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
596:         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
597:         if(clock){
598:           const left=Math.max(0,clock.deadline-now());
599:           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
600:           if(left<=0&&!resyncing)send(true);
601:         }else ui.clock.textContent="";
602:       };
603:       const send=timedOut=>{
604:         if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
605:         const kick=engine.progress(record).done+1;
606:         if(engine.nextKick(record,me)!==kick)return;
607:         if(!timedOut&&!sel)return;
608:         sending=true;setChoices(false,sel);
609:         cmsSend(io,ctx,engine.pick(timedOut?null:sel),kick,stop?.live?.()===false?null:confirmed).then(result=>{
610:           sending=false;
611:           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
612:           if(result&&result.record&&!behind(result.record)){record=result.record;}
613:           render();
614:         },error=>{
615:           sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
616:           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
617:           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
618:           render();
619:         });
620:       };
621:       // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
622:       // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
623:       // stays the shared one.
624:       let stageShown=false;
625:       const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
626:       const onData=data=>{
627:         if(finished)return;
628:         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
629:         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
630:         // Never step back: a late delivery older than what this phone already wrote is ignored.
631:         if(behind(next))return;
632:         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
633:         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
634:         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
635:         render();
636:       };
637:       // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
638:       // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
639:       const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;resyncing=true;Promise.race([Promise.resolve().then(()=>io.resync?.()),cmsWait(RESYNC_WAIT_MS)]).catch(()=>{}).then(()=>{resyncing=false;if(finished)return;clock=null;render();});};
640:       // ---- input ----
641:       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
642:       ui.lock.addEventListener("click",()=>send(false));
643:       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
644:       ui.back.addEventListener("click",()=>end("back"));
645:       cmsDoc().addEventListener?.("visibilitychange",onVisibility);
646:       const timer=root.setInterval(render,TICK_MS);
647:       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
648:       Promise.resolve().then(async()=>{
649:         const unsubscribe=await cmsWatch(io,ctx,onData,fail);
650:         if(finished){try{unsubscribe();}catch(_error){}return;}
651:         stop=unsubscribe;
652:       }).catch(fail);
653:     });
654:   }
```

(End of packet FX2. Answer with the report only.)

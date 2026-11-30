# Fable 5.2 fix check FY2: Chamber Men sends: the late resync rebuilds the clock, the bridge runs under a pending write, one letter per kick (FX2-01..03)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the FR7-01..04 fixes (#1673) these sit on, turn order, the 14.6 s miss deadline, the W8 bridge reads, LOCK IN taps.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FY2-01, FY2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1683 "r100 FX2: Chamber Men sends hold after a late time check, an unanswered write and a queued letter", head `50b4d63919031bf16f35c0b8cc621155d1afca92`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs, tests/contracts/r100-listener-census-contracts.cjs, tests/contracts/r100-w8-step-listener-contracts.cjs, tests/contracts/r88-chamber-men-contracts.cjs, tests/pos20-registry/r100-fx2-chamber-men-browser-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| FX2-01 | P1 TRACED | CONFIRMED, P1 | onVisibility rebuilt the clock only once, at the 3 s cap. io.resync is getIdTokenResult(true), a network call that can take longer; at the cap the clock was built on the stale server time (local = stale now + 10 s, under the rival cap), and once the check corrected the time the deadline was already past, so the '-' went at once. Contract X1 sends 'LRMMRL-' on 64cca407. Fix: when the check lands after the cap, the clock is set again from the corrected time (a sequence token lets a newer return take over). P3 left: a correction arriving by another route (the provider's 5-minute refresh) after a check that failed fast. | #1683 |
| FX2-02 | P2 UNSURE | CONFIRMED, P2 | A server copy with hasPendingWrites set live=true and returned, which stopped the bridge. While a plain update the write stream never answers is queued, every later copy carries it, so onData never ran and the rival's next lock-in never reached the screen (X2 stays on "No clock until Nik locks in" on 64cca407). Fix (Fable's): such a copy is not live; the bridge runs until the write is answered. Reads: the bridge's first wait is 2.5 s, so a healthy line (answer well inside it) makes no read (X4: 0 reads). | #1683 |
| FX2-03 | P2 UNSURE | CONFIRMED, P2, new in #1673 | After the 4 s fallback the transaction failed offline and the sides opened again; a second side went by the transaction while the first letter's plain update stayed queued (X3 writes 'LRMMRLR' on 64cca407). Fix: cmsSend marks a failure with the plain update unsettled (plainPending); the screen holds {kick, letter}: the sides stay on it, LOCK IN and the clock send that same letter, and the hold clears when the kick moves on. | #1683 |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1683 DIFF: js/chamberMenStep.js (+34 -13)
```diff
@@ -105,18 +105,26 @@
   // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
   // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
   // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
+  // r100 FX2-03: a failure while the plain update is still queued (offline: it may yet land when the line comes back) is marked
+  // plainPending, so the screen holds that letter for the kick instead of letting another side race it.
   async function cmsSend(io,ctx,letter,kick,confirmed){
+    let settled=true;
     if(confirmed){
-      let plain=null;
-      const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
+      let plain=null;settled=false;
+      const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
       if(plain)return plain;
     }
-    try{return await cmsSendOnce(io,ctx,letter,kick);}
-    catch(error){
-      if(!/permission/i.test(String(error&&error.code||"")))throw error;
-      return cmsSendOnce(io,ctx,letter,kick);
+    try{
+      try{return await cmsSendOnce(io,ctx,letter,kick);}
+      catch(error){
+        if(!/permission/i.test(String(error&&error.code||"")))throw error;
+        return await cmsSendOnce(io,ctx,letter,kick);
+      }
+    }catch(error){
+      if(!settled&&error&&typeof error==="object")try{error.plainPending=true;}catch(_error){}
+      throw error;
     }
   }
   async function cmsSendOnce(io,ctx,letter,kick){
@@ -186,7 +194,10 @@
           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
-      const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
+      const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}served=true;if(snap.metadata?.hasPendingWrites){live=false;void bridge();return;}live=true;onData(snap.exists()?snap.data():null);},onError);
+      // r100 FX2-02: a server copy that still carries this phone's own unanswered write is not live either (a plain update the write
+      // stream never answers hides every later copy): the bridge runs until the write is answered. On a healthy line the answer
+      // comes well inside the bridge's first 2.5 s wait, so no read is made.
       // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
       const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
     }
@@ -456,7 +467,7 @@
       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
       // screen stops being shown.
-      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false;
+      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0,held=null;
       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
       // set back would hold LOCK IN and the timeout for as long as it went back).
@@ -535,9 +546,9 @@
       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
       const setChoices=(enabled,picked)=>{
         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
-          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled;
+          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(held);
         }
-        ui.lock.disabled=!enabled||!sel;
+        ui.lock.disabled=!enabled||!(sel||held);
       };
       const showResult=()=>{
         if(resultShown)return;resultShown=true;
@@ -580,6 +591,7 @@
         }
         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
         // been shown on this phone); a screen opened mid-kick starts its clock now.
+        if(held&&held.kick!==n)held=null;
         if(selKick!==n){selKick=n;sel=null;clock=null;}
         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
@@ -604,15 +616,19 @@
         if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
         const kick=engine.progress(record).done+1;
         if(engine.nextKick(record,me)!==kick)return;
-        if(!timedOut&&!sel)return;
+        // r100 FX2-03: a letter whose plain update may still land is the one sent again for this kick (LOCK IN or the clock).
+        const keep=held&&held.kick===kick?held.letter:null;
+        if(!timedOut&&!sel&&!keep)return;
+        const letter=keep||engine.pick(timedOut?null:sel);
         sending=true;setChoices(false,sel);
-        cmsSend(io,ctx,engine.pick(timedOut?null:sel),kick,stop?.live?.()===false?null:confirmed).then(result=>{
+        cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
           sending=false;
           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
           if(result&&result.record&&!behind(result.record)){record=result.record;}
           render();
         },error=>{
           sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
+          if(error&&error.plainPending){held={kick,letter};if(letter!==engine.timeout)sel=letter;}
           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
           render();
@@ -636,7 +652,12 @@
       };
       // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
       // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
-      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;resyncing=true;Promise.race([Promise.resolve().then(()=>io.resync?.()),cmsWait(RESYNC_WAIT_MS)]).catch(()=>{}).then(()=>{resyncing=false;if(finished)return;clock=null;render();});};
+      // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
+      // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
+      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;const seq=++resyncSeq;resyncing=true;let checked=false;
+        const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{checked=true;});
+        const rebuild=()=>{if(seq!==resyncSeq)return;resyncing=false;if(finished)return;clock=null;render();};
+        Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
       // ---- input ----
       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
       ui.lock.addEventListener("click",()=>send(false));
```

## PR #1683 FILE AT HEAD 50b4d639: js/chamberMenStep.js (683 lines in total), the functions around each change and their callers
### lines 88-88
```javascript
88:   function cmsNow(io){try{return io.now();}catch(_error){return Date.now();}}
```
### lines 94-167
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
108:   // r100 FX2-03: a failure while the plain update is still queued (offline: it may yet land when the line comes back) is marked
109:   // plainPending, so the screen holds that letter for the kick instead of letting another side race it.
110:   async function cmsSend(io,ctx,letter,kick,confirmed){
111:     let settled=true;
112:     if(confirmed){
113:       let plain=null;settled=false;
114:       const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
115:       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
116:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
117:       if(plain)return plain;
118:     }
119:     try{
120:       try{return await cmsSendOnce(io,ctx,letter,kick);}
121:       catch(error){
122:         if(!/permission/i.test(String(error&&error.code||"")))throw error;
123:         return await cmsSendOnce(io,ctx,letter,kick);
124:       }
125:     }catch(error){
126:       if(!settled&&error&&typeof error==="object")try{error.plainPending=true;}catch(_error){}
127:       throw error;
128:     }
129:   }
130:   async function cmsSendOnce(io,ctx,letter,kick){
131:     const ref=cmsRef(io,ctx.season),me=ctx.managerRole,engine=cmsEngine();
132:     return io.sdk.runTransaction(io.firestore,async tx=>{
133:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
134:       if(!data){
135:         if(kick!==1)return {ok:false,reason:"NOT_THIS_KICK"};
136:         const next=engine.send({playerOne:"",playerTwo:""},me,letter);
137:         if(!next)return {ok:false,reason:"BAD_PICK"};
138:         tx.set(ref,{schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:io.rivalryId,seasonNumber:ctx.season,kicks:{playerOne:next.playerOne,playerTwo:next.playerTwo},revision:1,...cmsStamp(io)});
139:         return {ok:true,record:next};
140:       }
141:       const record=cmsRecord(data,ctx.season);
142:       if(!record)return {ok:false,reason:"BAD_RECORD"};
143:       if(!Number.isInteger(kick)||record[me].length!==kick-1)return {ok:false,reason:"NOT_THIS_KICK",record};
144:       // Codex C2: checked on every try of the transaction (a retry can run long after LOCK IN). Once the rival has locked in,
145:       // a letter that lands past his lock-in + LATE_MS is the timeout '-', as the Rules require.
146:       const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
147:       const next=engine.send(record,me,late?engine.timeout:letter);
148:       if(!next)return {ok:false,reason:"NOT_YOUR_KICK",record};
149:       tx.update(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
150:       return {ok:true,record:next};
151:     });
152:   }
153:   // The plain update for proposal A, or null when the confirmed copy does not allow it (not this kick on that copy, no
154:   // update in the SDK at hand): the transaction then decides on the record as it is now.
155:   async function cmsSendPlain(io,ctx,letter,kick,data){
156:     const me=ctx.managerRole,engine=cmsEngine(),record=cmsRecord(data,ctx.season);
157:     if(!record||!Number.isInteger(data.revision)||!Number.isInteger(kick)||record[me].length!==kick-1)return null;
158:     const api=await cmsSnapshotApi(io);
159:     if(!api||typeof api.updateDoc!=="function")return null;
160:     // Codex C2, as in the transaction: once the rival has locked in, a letter past his lock-in + LATE_MS is the timeout '-'.
161:     const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
162:     const next=engine.send(record,me,late?engine.timeout:letter);
163:     if(!next)return null;
164:     const ref=api===io.sdk?cmsRef(io,ctx.season):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
165:     await api.updateDoc(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
166:     return {ok:true,record:next};
167:   }
```
### lines 181-208
```javascript
181:   // The listener on the round record; a timed transaction read when no listener is available. onData(null) = no record yet.
182:   async function cmsWatch(io,ctx,onData,onError){
183:     const api=await cmsSnapshotApi(io),ref=cmsRef(io,ctx.season);
184:     if(api){
185:       const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
186:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
187:       // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
188:       // server (one billed read each) every 2.5 s, as the kick clock needs; none while the page is hidden or the phone is offline,
189:       // and 5 s after a failed read. The reads stop as soon as a server copy is back. Worst case, a stream dead for 5 minutes on a
190:       // visible page: 120 reads on that phone (only during such a fault; a shootout lasts about 2-3 minutes).
191:       let stopped=false,live=true,bridging=false,served=false;
192:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
193:         try{while(!stopped&&!live){await cmsWait(next);if(stopped||live)break;
194:           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
195:           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
196:           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
197:       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}served=true;if(snap.metadata?.hasPendingWrites){live=false;void bridge();return;}live=true;onData(snap.exists()?snap.data():null);},onError);
198:       // r100 FX2-02: a server copy that still carries this phone's own unanswered write is not live either (a plain update the write
199:       // stream never answers hides every later copy): the bridge runs until the write is answered. On a healthy line the answer
200:       // comes well inside the bridge's first 2.5 s wait, so no read is made.
201:       // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
202:       const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
203:     }
204:     let stopped=false;
205:     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
206:     void poll();
207:     return ()=>{stopped=true;};
208:   }
```
### lines 461-675
```javascript
461:   // One screen session: "continue", "back", or an error object.
462:   function cmsPlay(ctx,io){
463:     return new Promise(resolve=>{
464:       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
465:       cmsLoadingOn();
466:       const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
467:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
468:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
469:       // screen stops being shown.
470:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0,held=null;
471:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
472:       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
473:       // set back would hold LOCK IN and the timeout for as long as it went back).
474:       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
475:       // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
476:       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
477:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
478:       const endNow=()=>end("ended");playEnd=endNow;
479:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
480:       // ---- drawing ----
481:       // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
482:       const drawBoard=upTo=>{
483:         const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
484:         for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
485:         for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
486:         for(const role of ROLES){
487:           ui.sides[role].goals.textContent=String(score[role]);
488:           // A manager's own cylinder is loaded by the rival's goals.
489:           const live=score[cmsOther(role)];
490:           ui.sides[role].label.textContent=cmsCylText(role,live);
491:         }
492:         return score;
493:       };
494:       const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
495:       const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
496:       const kickWords=kick=>{
497:         const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
498:         const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
499:         const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
500:         return {line:`${where} · ${keeperWords}`,result};
501:       };
502:       const showKick=(kick,animate)=>{
503:         const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
504:         const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
505:         // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
506:         const strike=()=>{
507:           if(finished)return;
508:           g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
509:           g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
510:           g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
511:           g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
512:           // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
513:           // shows the kick's end pose, as the words already say.
514:           const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
515:           g.scene?.kick({...k3,animate:animate&&sceneAtStart});
516:         };
517:         const sceneAtStart=Boolean(g.scene);
518:         cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
519:         if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
520:         const words=kickWords(kick);
521:         // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
522:         const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
523:         ui.round.textContent=counter(kick.kick);
524:         const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
525:         const tell=()=>{
526:           if(finished||token!==kickToken)return;
527:           setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
528:           ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
529:         };
530:         if(wait){
531:           setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
532:           ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
533:           root.setTimeout(tell,wait);
534:         }else tell();
535:         // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
536:         showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
537:       };
538:       // Shows the newly finished kicks one after the other, then carries on.
539:       const revealFrom=(from,kicks)=>{
540:         // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
541:         clock=null;ui.clock.textContent="";
542:         if(from>=kicks.length){revealing=null;render();return;}
543:         drawBoard(from+1);showKick(kicks[from],true);
544:         revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
545:       };
546:       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
547:       const setChoices=(enabled,picked)=>{
548:         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
549:           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(held);
550:         }
551:         ui.lock.disabled=!enabled||!(sel||held);
552:       };
553:       const showResult=()=>{
554:         if(resultShown)return;resultShown=true;
555:         const score=drawBoard(KICKS),chambers=engine.cylinders(record);
556:         cmsKeep(ctx,record);
557:         ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
558:         setTurn("done","FULL TIME","7 shots each","");
559:         // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
560:         const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
561:         ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
562:         ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
563:         ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
564:       };
565:       // ---- the state machine ----
566:       const render=()=>{
567:         if(finished||!record||revealing)return;
568:         const progress=engine.progress(record),kicks=engine.kicksOf(record);
569:         if(shown<progress.done){
570:           // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
571:           if(first){shown=progress.done;}
572:           else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
573:         }
574:         first=false;
575:         drawBoard(shown);
576:         if(progress.complete){showResult();return;}
577:         const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
578:         const mineSent=progress.sent[me],theirsSent=progress.sent[other];
579:         ui.round.textContent=counter(n);
580:         if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
581:         setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
582:         showRow(part);
583:         if(mineSent>=n){
584:           // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
585:           clock=null;ui.clock.textContent="";
586:           const letter=record[me][n-1];
587:           setChoices(false,letter);
588:           ui.status.className="cmStatus";
589:           ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
590:           return;
591:         }
592:         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
593:         // been shown on this phone); a screen opened mid-kick starts its clock now.
594:         if(held&&held.kick!==n)held=null;
595:         if(selKick!==n){selKick=n;sel=null;clock=null;}
596:         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
597:         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
598:         // still gets its time, never more than KICK_MS on top of the shared deadline.
599:         // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
600:         // holds a stale time until then); the clock is set from the corrected time once it lands.
601:         if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
602:         setChoices(!sending,sel);
603:         ui.status.className="cmStatus";
604:         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
605:         // F17-03: no clock until the rival locks in, and it says so.
606:         const theirPart=shooting?"dive":"shot";
607:         ui.status.textContent=notice&&steady()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
608:         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
609:         if(clock){
610:           const left=Math.max(0,clock.deadline-now());
611:           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
612:           if(left<=0&&!resyncing)send(true);
613:         }else ui.clock.textContent="";
614:       };
615:       const send=timedOut=>{
616:         if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
617:         const kick=engine.progress(record).done+1;
618:         if(engine.nextKick(record,me)!==kick)return;
619:         // r100 FX2-03: a letter whose plain update may still land is the one sent again for this kick (LOCK IN or the clock).
620:         const keep=held&&held.kick===kick?held.letter:null;
621:         if(!timedOut&&!sel&&!keep)return;
622:         const letter=keep||engine.pick(timedOut?null:sel);
623:         sending=true;setChoices(false,sel);
624:         cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
625:           sending=false;
626:           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
627:           if(result&&result.record&&!behind(result.record)){record=result.record;}
628:           render();
629:         },error=>{
630:           sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
631:           if(error&&error.plainPending){held={kick,letter};if(letter!==engine.timeout)sel=letter;}
632:           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
633:           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
634:           render();
635:         });
636:       };
637:       // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
638:       // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
639:       // stays the shared one.
640:       let stageShown=false;
641:       const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
642:       const onData=data=>{
643:         if(finished)return;
644:         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
645:         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
646:         // Never step back: a late delivery older than what this phone already wrote is ignored.
647:         if(behind(next))return;
648:         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
649:         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
650:         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
651:         render();
652:       };
653:       // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
654:       // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
655:       // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
656:       // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
657:       const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;const seq=++resyncSeq;resyncing=true;let checked=false;
658:         const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{checked=true;});
659:         const rebuild=()=>{if(seq!==resyncSeq)return;resyncing=false;if(finished)return;clock=null;render();};
660:         Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
661:       // ---- input ----
662:       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
663:       ui.lock.addEventListener("click",()=>send(false));
664:       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
665:       ui.back.addEventListener("click",()=>end("back"));
666:       cmsDoc().addEventListener?.("visibilitychange",onVisibility);
667:       const timer=root.setInterval(render,TICK_MS);
668:       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
669:       Promise.resolve().then(async()=>{
670:         const unsubscribe=await cmsWatch(io,ctx,onData,fail);
671:         if(finished){try{unsubscribe();}catch(_error){}return;}
672:         stop=unsubscribe;
673:       }).catch(fail);
674:     });
675:   }
```

## PR #1683 FILE AT HEAD 50b4d639: js/productionSharedTransferChallenge.js (1203 lines in total), context (not changed by the PR)
### lines 93-93
```javascript
93:   function pstcAuthoritativeNow(request=pstcRequestContext()){if(!pstcClockReady(request))pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The Transfer War has no server time yet. Try again in a moment.");return Math.floor(clockServerEpochMs+Math.max(0,pstcMonotonicNow()-clockPerformanceMs));}
```
### lines 98-118
```javascript
98:   async function pstcEnsureServerClock(user,request){
99:     if(!request||!pstcRequestMatches(request))return false;
100:     const monotonicNow=pstcMonotonicNow();
101:     if(pstcClockReady(request)&&Number.isFinite(clockRefreshPerformanceMs)&&monotonicNow-clockRefreshPerformanceMs<CLOCK_REFRESH_MS)return true;
102:     if(!user||typeof user.getIdTokenResult!=="function")pstcFail("TRANSFER_CLOCK_UNAVAILABLE","Server time is not available right now.");
103:     let requestPerformanceMs=pstcMonotonicNow(),token;
104:     // r100 W4: the remembered sign-in lives in Firebase's IndexedDB store, which Firebase closes while the page is hidden (a
105:     // locked phone), so a fresh token cannot be stored then ("Database is closing/hidden"). Ask once more when the page is shown; a page
106:     // that stays hidden, or a second failure, surfaces the error as before.
107:     try{token=await user.getIdTokenResult(true);}
108:     catch(error){if(!pstcAuthStoreHidden(error)||!await pstcPageShown())throw error;if(!pstcRequestMatches(request))return false;requestPerformanceMs=pstcMonotonicNow();token=await user.getIdTokenResult(true);}
109:     if(!pstcRequestMatches(request))return false;
110:     const issuedAtEpochMs=Date.parse(String(token?.issuedAtTime||""));
111:     if(!Number.isFinite(issuedAtEpochMs)||issuedAtEpochMs<=0)pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The server sent a time the game cannot use.");
112:     const receiptPerformanceMs=pstcMonotonicNow();
113:     clockContextKey=request.key;
114:     clockServerEpochMs=issuedAtEpochMs+(issuedAtEpochMs%1000===0?500:0);
115:     clockPerformanceMs=(requestPerformanceMs+receiptPerformanceMs)/2;
116:     clockRefreshPerformanceMs=receiptPerformanceMs;
117:     return true;
118:   }
```
### lines 714-716
```javascript
714:       if(!pstcRequestMatches(request))return false;
715:       const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
716:         resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}};
```

(End of packet FY2. Answer with the report only.)

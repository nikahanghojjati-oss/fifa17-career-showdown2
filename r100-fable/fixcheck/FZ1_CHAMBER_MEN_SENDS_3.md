# Fable 5.2 fix check FZ1: Chamber Men: the clock after two returns, the held letter let go once answered and kept across BACK (FY2-01..03)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the FR7 / FX2 fixes (#1673, #1683) these sit on, turn order, one letter per kick and the Rules' late '-' rule, the 14.6 s miss deadline, the W8 bridge reads, LOCK IN taps, BACK and running the step again.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FZ1-01, FZ1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1685 "r100 FY2: Chamber Men clock after two returns; held letter let go once answered and kept across BACK", head `dcbde15e9b12663db21176979ff7e4dec1766d66`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| FY2-01 | P1 TRACED | CONFIRMED, P1 | Two returns inside one slow check: return #2's cap (3 s) builds the clock on the stale time; check #1 lands and corrects it, but its rebuild was a no-op (seq!==resyncSeq), so :612 sent '-'. Contract Y1 writes 'LRMMRL-' on 9a494719. | #1685: any landed check drops the clock; only the newest return clears resyncing. |
| FY2-02 | P2 UNSURE | CONFIRMED, P2 | Held 'L' + phone time stale after a failed check + queued plain refused late: the clock and LOCK IN resend 'L' (the phone's own late test says not late), the Rules refuse it (permission, no notice) every SEND_RETRY_MS=1500 ms. Y2 on 9a494719: clock 0:00, 9 refused sends, 7 reads, the kick never moves. | #1685: cmsSend's plainDone; the hold ends once the queued update is answered, so the '-' goes. |
| FY2-03 | P3 UNSURE | CONFIRMED, P3 | cmsRunNow's loop returns on "back" and the step can be run again in the same page load; the hold lived in one cmsPlay while the queued update lives in the SDK. Y3 on 9a494719: sides open, 'LRMMRLR' sent. | #1685: the hold is kept for the page (rivalry, season, role). |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1685 DIFF: js/chamberMenStep.js (+20 -11) (changed lines only; the full new code is in the excerpts below)
```diff
@@ -106,12 +106,13 @@
-  // plainPending, so the screen holds that letter for the kick instead of letting another side race it.
+  // plainPending, so the screen holds that letter for the kick instead of letting another side race it. r100 FY2-02: plainDone
+  // settles once that queued update is answered (landed or refused); the hold then ends, since nothing can race it any more.
-    let settled=true;
+    let settled=true,attempt=null;
-      const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
+      attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
@@ -123,7 +124,7 @@
-      if(!settled&&error&&typeof error==="object")try{error.plainPending=true;}catch(_error){}
+      if(!settled&&attempt&&error&&typeof error==="object")try{error.plainPending=true;error.plainDone=attempt.then(()=>{},()=>{});}catch(_error){}
@@ -458,6 +459,9 @@
+  // r100 FY2-03: the held letter (FX2-03) is kept for this page, not one screen session: the queued plain update lives in the
+  // SDK, so BACK TO SHOWDOWN HOME and Chamber Men opened again still hold it ({rivalryId, season, role, kick, letter}).
+  let cmsHeld=null;
@@ -467,8 +471,9 @@
-      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0,held=null;
+      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
+      const holding=()=>cmsHeld&&cmsHeld.rivalryId===ctx.rivalryId&&cmsHeld.season===ctx.season&&cmsHeld.role===me?cmsHeld:null;
@@ -546,9 +551,9 @@
-          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(held);
+          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(holding());
-        ui.lock.disabled=!enabled||!(sel||held);
+        ui.lock.disabled=!enabled||!(sel||holding());
@@ -591,8 +596,9 @@
-        if(held&&held.kick!==n)held=null;
+        const held=holding();if(held&&held.kick!==n)cmsHeld=null;
+        if(held&&held.kick===n&&!sel&&held.letter!==engine.timeout)sel=held.letter;
@@ -617,7 +623,7 @@
-        const keep=held&&held.kick===kick?held.letter:null;
+        const held=holding(),keep=held&&held.kick===kick?held.letter:null;
@@ -628,7 +634,8 @@
-          if(error&&error.plainPending){held={kick,letter};if(letter!==engine.timeout)sel=letter;}
+          if(error&&error.plainPending&&error.plainDone){const hold={rivalryId:ctx.rivalryId,season:ctx.season,role:me,kick,letter};cmsHeld=hold;if(letter!==engine.timeout)sel=letter;
+            Promise.resolve(error.plainDone).then(()=>{if(cmsHeld!==hold)return;cmsHeld=null;if(!finished)render();});}
@@ -656,7 +663,9 @@
-        const rebuild=()=>{if(seq!==resyncSeq)return;resyncing=false;if(finished)return;clock=null;render();};
+        // r100 FY2-01: any check that lands drops the clock (an older return's check can correct the time after a newer return's
+        // cap set the clock on the stale one); only the newest return ends the hold, so while it still checks no clock is set.
+        const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
```

## PR #1685 FILE AT HEAD dcbde15e: js/chamberMenStep.js (692 lines in total), the functions around each change and their callers
### lines 8-31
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
```
### lines 88-88
```javascript
88:   function cmsNow(io){try{return io.now();}catch(_error){return Date.now();}}
```
### lines 94-168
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
109:   // plainPending, so the screen holds that letter for the kick instead of letting another side race it. r100 FY2-02: plainDone
110:   // settles once that queued update is answered (landed or refused); the hold then ends, since nothing can race it any more.
111:   async function cmsSend(io,ctx,letter,kick,confirmed){
112:     let settled=true,attempt=null;
113:     if(confirmed){
114:       let plain=null;settled=false;
115:       attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
116:       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
117:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
118:       if(plain)return plain;
119:     }
120:     try{
121:       try{return await cmsSendOnce(io,ctx,letter,kick);}
122:       catch(error){
123:         if(!/permission/i.test(String(error&&error.code||"")))throw error;
124:         return await cmsSendOnce(io,ctx,letter,kick);
125:       }
126:     }catch(error){
127:       if(!settled&&attempt&&error&&typeof error==="object")try{error.plainPending=true;error.plainDone=attempt.then(()=>{},()=>{});}catch(_error){}
128:       throw error;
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
### lines 431-446
```javascript
431:   async function cmsRunNow(ctx,io){
432:     if(!cmsApplies(ctx))return true;
433:     if(!await cmsEnsure()||cmsEnded())return false;
434:     // This phone already saw this season's result and went on: straight to the roulette.
435:     if(cmsIsDone(ctx))return true;
436:     for(;;){
437:       if(cmsEnded())return false;
438:       const result=await cmsPlay(ctx,io);
439:       if(result==="ended"||cmsEnded())return false;
440:       if(result==="continue"){cmsMarkDone(ctx);return true;}
441:       if(result==="back"){wentHome=true;return false;}
442:       const go=await cmsAskRetry(result);
443:       if(cmsEnded())return false;
444:       if(!go){wentHome=true;return false;}
445:     }
446:   }
```
### lines 450-684
```javascript
450:     return new Promise(resolve=>{
451:       askEnd=()=>{askEnd=null;cmsRemove();resolve(false);};
452:       const doc=cmsDoc();cmsRemove();cmsLoadingOff();
453:       const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Chamber Men could not load");
454:       const shell=cmsEl("div","cmShell"),actions=cmsEl("div","cmActions");
455:       const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);
456:       shell.append(cmsEl("div","cmHeader","Chamber Men"),cmsEl("h2","cmTitle","Chamber Men could not load"),cmsEl("p","cmStatus",quota||"Check the connection and try again. Every pick already sent is kept."));
457:       const retry=cmsEl("button","menuButton","TRY AGAIN");retry.type="button";retry.addEventListener("click",()=>{askEnd=null;retry.disabled=true;resolve(true);});
458:       const back=cmsEl("button","cmBack","BACK TO SHOWDOWN HOME");back.type="button";back.addEventListener("click",()=>{askEnd=null;back.disabled=true;resolve(false);});
459:       actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
460:     });
461:   }
462:   // r100 FY2-03: the held letter (FX2-03) is kept for this page, not one screen session: the queued plain update lives in the
463:   // SDK, so BACK TO SHOWDOWN HOME and Chamber Men opened again still hold it ({rivalryId, season, role, kick, letter}).
464:   let cmsHeld=null;
465:   // One screen session: "continue", "back", or an error object.
466:   function cmsPlay(ctx,io){
467:     return new Promise(resolve=>{
468:       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
469:       cmsLoadingOn();
470:       const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
471:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
472:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
473:       // screen stops being shown.
474:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
475:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
476:       const holding=()=>cmsHeld&&cmsHeld.rivalryId===ctx.rivalryId&&cmsHeld.season===ctx.season&&cmsHeld.role===me?cmsHeld:null;
477:       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
478:       // set back would hold LOCK IN and the timeout for as long as it went back).
479:       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
480:       // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
481:       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
482:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
483:       const endNow=()=>end("ended");playEnd=endNow;
484:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
485:       // ---- drawing ----
486:       // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
487:       const drawBoard=upTo=>{
488:         const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
489:         for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
490:         for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
491:         for(const role of ROLES){
492:           ui.sides[role].goals.textContent=String(score[role]);
493:           // A manager's own cylinder is loaded by the rival's goals.
494:           const live=score[cmsOther(role)];
495:           ui.sides[role].label.textContent=cmsCylText(role,live);
496:         }
497:         return score;
498:       };
499:       const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
500:       const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
501:       const kickWords=kick=>{
502:         const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
503:         const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
504:         const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
505:         return {line:`${where} · ${keeperWords}`,result};
506:       };
507:       const showKick=(kick,animate)=>{
508:         const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
509:         const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
510:         // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
511:         const strike=()=>{
512:           if(finished)return;
513:           g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
514:           g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
515:           g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
516:           g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
517:           // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
518:           // shows the kick's end pose, as the words already say.
519:           const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
520:           g.scene?.kick({...k3,animate:animate&&sceneAtStart});
521:         };
522:         const sceneAtStart=Boolean(g.scene);
523:         cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
524:         if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
525:         const words=kickWords(kick);
526:         // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
527:         const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
528:         ui.round.textContent=counter(kick.kick);
529:         const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
530:         const tell=()=>{
531:           if(finished||token!==kickToken)return;
532:           setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
533:           ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
534:         };
535:         if(wait){
536:           setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
537:           ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
538:           root.setTimeout(tell,wait);
539:         }else tell();
540:         // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
541:         showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
542:       };
543:       // Shows the newly finished kicks one after the other, then carries on.
544:       const revealFrom=(from,kicks)=>{
545:         // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
546:         clock=null;ui.clock.textContent="";
547:         if(from>=kicks.length){revealing=null;render();return;}
548:         drawBoard(from+1);showKick(kicks[from],true);
549:         revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
550:       };
551:       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
552:       const setChoices=(enabled,picked)=>{
553:         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
554:           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(holding());
555:         }
556:         ui.lock.disabled=!enabled||!(sel||holding());
557:       };
558:       const showResult=()=>{
559:         if(resultShown)return;resultShown=true;
560:         const score=drawBoard(KICKS),chambers=engine.cylinders(record);
561:         cmsKeep(ctx,record);
562:         ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
563:         setTurn("done","FULL TIME","7 shots each","");
564:         // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
565:         const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
566:         ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
567:         ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
568:         ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
569:       };
570:       // ---- the state machine ----
571:       const render=()=>{
572:         if(finished||!record||revealing)return;
573:         const progress=engine.progress(record),kicks=engine.kicksOf(record);
574:         if(shown<progress.done){
575:           // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
576:           if(first){shown=progress.done;}
577:           else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
578:         }
579:         first=false;
580:         drawBoard(shown);
581:         if(progress.complete){showResult();return;}
582:         const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
583:         const mineSent=progress.sent[me],theirsSent=progress.sent[other];
584:         ui.round.textContent=counter(n);
585:         if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
586:         setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
587:         showRow(part);
588:         if(mineSent>=n){
589:           // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
590:           clock=null;ui.clock.textContent="";
591:           const letter=record[me][n-1];
592:           setChoices(false,letter);
593:           ui.status.className="cmStatus";
594:           ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
595:           return;
596:         }
597:         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
598:         // been shown on this phone); a screen opened mid-kick starts its clock now.
599:         const held=holding();if(held&&held.kick!==n)cmsHeld=null;
600:         if(selKick!==n){selKick=n;sel=null;clock=null;}
601:         if(held&&held.kick===n&&!sel&&held.letter!==engine.timeout)sel=held.letter;
602:         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
603:         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
604:         // still gets its time, never more than KICK_MS on top of the shared deadline.
605:         // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
606:         // holds a stale time until then); the clock is set from the corrected time once it lands.
607:         if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
608:         setChoices(!sending,sel);
609:         ui.status.className="cmStatus";
610:         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
611:         // F17-03: no clock until the rival locks in, and it says so.
612:         const theirPart=shooting?"dive":"shot";
613:         ui.status.textContent=notice&&steady()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
614:         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
615:         if(clock){
616:           const left=Math.max(0,clock.deadline-now());
617:           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
618:           if(left<=0&&!resyncing)send(true);
619:         }else ui.clock.textContent="";
620:       };
621:       const send=timedOut=>{
622:         if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
623:         const kick=engine.progress(record).done+1;
624:         if(engine.nextKick(record,me)!==kick)return;
625:         // r100 FX2-03: a letter whose plain update may still land is the one sent again for this kick (LOCK IN or the clock).
626:         const held=holding(),keep=held&&held.kick===kick?held.letter:null;
627:         if(!timedOut&&!sel&&!keep)return;
628:         const letter=keep||engine.pick(timedOut?null:sel);
629:         sending=true;setChoices(false,sel);
630:         cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
631:           sending=false;
632:           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
633:           if(result&&result.record&&!behind(result.record)){record=result.record;}
634:           render();
635:         },error=>{
636:           sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
637:           if(error&&error.plainPending&&error.plainDone){const hold={rivalryId:ctx.rivalryId,season:ctx.season,role:me,kick,letter};cmsHeld=hold;if(letter!==engine.timeout)sel=letter;
638:             Promise.resolve(error.plainDone).then(()=>{if(cmsHeld!==hold)return;cmsHeld=null;if(!finished)render();});}
639:           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
640:           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
641:           render();
642:         });
643:       };
644:       // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
645:       // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
646:       // stays the shared one.
647:       let stageShown=false;
648:       const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
649:       const onData=data=>{
650:         if(finished)return;
651:         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
652:         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
653:         // Never step back: a late delivery older than what this phone already wrote is ignored.
654:         if(behind(next))return;
655:         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
656:         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
657:         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
658:         render();
659:       };
660:       // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
661:       // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
662:       // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
663:       // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
664:       const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;const seq=++resyncSeq;resyncing=true;let checked=false;
665:         const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{checked=true;});
666:         // r100 FY2-01: any check that lands drops the clock (an older return's check can correct the time after a newer return's
667:         // cap set the clock on the stale one); only the newest return ends the hold, so while it still checks no clock is set.
668:         const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
669:         Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
670:       // ---- input ----
671:       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
672:       ui.lock.addEventListener("click",()=>send(false));
673:       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
674:       ui.back.addEventListener("click",()=>end("back"));
675:       cmsDoc().addEventListener?.("visibilitychange",onVisibility);
676:       const timer=root.setInterval(render,TICK_MS);
677:       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
678:       Promise.resolve().then(async()=>{
679:         const unsubscribe=await cmsWatch(io,ctx,onData,fail);
680:         if(finished){try{unsubscribe();}catch(_error){}return;}
681:         stop=unsubscribe;
682:       }).catch(fail);
683:     });
684:   }
```

## PR #1685 FILE AT HEAD dcbde15e: firestore.season-results-production.fragment.rules (451 lines in total), context (not changed by the PR)
### lines 333-358
```
333:     // r88 Chamber Men (Nik 2026-11-02, turn by turn 2026-11-03; js/chamberMen.js, js/chamberMenStep.js): once a season,
334:     // before Roster Russian Roulette, a 7-round penalty shootout of 14 kicks: Daniel shoots and Nik keeps, then Nik shoots and
335:     // Daniel keeps, and so on. The round record is rivalries/{rid}/chamberMenRounds/season_N. Each manager owns only his own
336:     // pick string kicks[role]: one letter per kick (his shot on a kick he takes, his dive on a kick he keeps: L, M, R, or -
337:     // when his own clock ran out), 14 at most (7 shots and 7 dives). A write adds exactly one letter to his own string and
338:     // never changes what is there, and only while he is not ahead of the other manager (he sends kick n+1 only once the
339:     // other has sent kick n), so nobody runs ahead, nothing is taken back, and the letter at place n is always his part on
340:     // kick n. The other manager's string never moves. Scoring and the cylinders are worked out on both phones from the two
341:     // strings; no lookup beyond the shared write authority, no list, no delete.
342:     // Codex C2 (2.2.0): a kick's clock runs from the rival's lock-in (the record's updatedAt while the rival is one letter
343:     // ahead): 10 s to pick plus the 4.6 s the last kick is shown, plus 2 s for the network. A letter that lands after that is
344:     // the timeout '-' (a shot misses, a dive stays in the middle), never a side picked late.
345:     function ssjrChamberShape(root, rivalryId, seasonId) {
346:       return root.keys().size() == 9
347:         && root.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','kicks','revision','activeSessionId','updatedByDeviceId','updatedAt'])
348:         && root.schemaVersion == 2
349:         && root.objectType == 'sharedChamberMenRound'
350:         && root.rivalryId == rivalryId
351:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
352:         && ssjrPackRoleMap(root.kicks)
353:         && root.kicks.playerOne is string && root.kicks.playerOne.size() <= 14
354:         && root.kicks.playerTwo is string && root.kicks.playerTwo.size() <= 14
355:         && root.revision is int
356:         && root.updatedAt == request.time
357:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
358:     }
```
### lines 367-383
```
367:     function ssjrChamberUpdateValid(rivalryId, seasonId) {
368:       let before = resource.data;
369:       let after = request.resource.data;
370:       let role = ssjrActorRole(rivalryId);
371:       let other = ssjrPackOther(role);
372:       return ssjrChamberShape(after, rivalryId, seasonId)
373:         && after.seasonNumber == before.seasonNumber
374:         && after.revision == before.revision + 1
375:         && after.kicks[other] == before.kicks[other]
376:         && before.kicks[role].size() <= before.kicks[other].size()
377:         && after.kicks[role].size() == before.kicks[role].size() + 1
378:         && (before.kicks[role] == '' || after.kicks[role][0:before.kicks[role].size()] == before.kicks[role])
379:         && after.kicks[role][before.kicks[role].size():after.kicks[role].size()].matches('[LMR-]')
380:         && (before.kicks[role].size() == before.kicks[other].size()
381:           || request.time <= before.updatedAt + duration.value(16600, 'ms')
382:           || after.kicks[role][before.kicks[role].size():after.kicks[role].size()] == '-');
383:     }
```

## PR #1685 FILE AT HEAD dcbde15e: js/productionSharedTransferChallenge.js (1203 lines in total), context (not changed by the PR)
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

(End of packet FZ1. Answer with the report only.)

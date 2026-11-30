# Fable 5.2 fix check FZ2: Chamber Men: one locked letter per kick and one page-level time check (cmsTimeCheck) close FZ1-01..04; FY2-01..03 must stay closed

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and turn order, one letter per kick, the 14.6 s miss deadline and the Rules' 16.6 s late '-', the W8 bridge reads, the visibility resync, LOCK IN taps, BACK.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FZ2-01, FZ2-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1685 "r100 FY2: Chamber Men clock after two returns; held letter let go once answered and kept across BACK", head `fedc326dc60b591500f5a813deba6814d23a8a9a`, into `gameplay/r100`.
- Only the change from `dcbde15e9b12663db21176979ff7e4dec1766d66` (the head checked last time) to `fedc326dc60b591500f5a813deba6814d23a8a9a` is shown: that diff, and the changed functions in full at the new head. Everything else was checked last round.
  (Also changes tests only, not shown: tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs, tests/contracts/r88-chamber-men-contracts.cjs.)
- Excerpts are exact lines of the file at the new head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| FY2-01 | P1 TRACED | CONFIRMED, P1 | Two returns inside one slow check: return #2's cap (3 s) builds the clock on the stale time; check #1 lands and corrects it, but its rebuild was a no-op (seq!==resyncSeq), so :612 sent '-'. Contract Y1 writes 'LRMMRL-' on 9a494719. | #1685: any landed check drops the clock; only the newest return clears resyncing. |
| FY2-02 | P2 UNSURE | CONFIRMED, P2 | Held 'L' + phone time stale after a failed check + queued plain refused late: the clock and LOCK IN resend 'L' (the phone's own late test says not late), the Rules refuse it (permission, no notice) every SEND_RETRY_MS=1500 ms. Y2 on 9a494719: clock 0:00, 9 refused sends, 7 reads, the kick never moves. | #1685: cmsSend's plainDone; the hold ends once the queued update is answered, so the '-' goes. |
| FY2-03 | P3 UNSURE | CONFIRMED, P3 | cmsRunNow's loop returns on "back" and the step can be run again in the same page load; the hold lived in one cmsPlay while the queued update lives in the SDK. Y3 on 9a494719: sides open, 'LRMMRLR' sent. | #1685: the hold is kept for the page (rivalry, season, role). |

### From the ledger: FZ1 (Fable fix-check of #1685 @ dcbde15e, verdict FIX BREAKS SOMETHING) — Opus high, 2026-11-30
(This is the fix author's own account and tests; check it, do not trust it.)
Redesign instead of a fifth patch: the hold-on-failure (cmsHeld + plainPending/plainDone) is gone. One page-level locked letter per kick (cmsLocked {rivalryId, season, role, kick, letter}) is set when a send STARTS (LOCK IN, or the clock's '-'); every later send of that kick, in this screen or one opened again, sends that letter. It ends only when the kick moves on, or when the transaction itself is refused with permission (the server judged the letter on the record as it is now: late), so the clock's '-' goes next. cmsSend is back to plain-race-then-transaction with no flags. FY2-01's rebuild logic stays; the time check is also kept page-level (cmsTimeCheck) and a new screen follows it.
- FZ1-01 P2 TRACED — REAL, FIXED. A queued plain refused for the revision no longer touches the lock; the clock sends the locked 'L' at 0:00. Contract Z1 (fails on dcbde15e: '-' goes).
- FZ1-03 P2 UNSURE — REAL, FIXED. A permission refusal of the transaction ends the lock: one refused round (2 tx reads), then '-'. Contract Z2 (fails on dcbde15e: stuck at 0:00, 4+ refusals and counting).
- FZ1-02 P1 UNSURE — REAL (BACK/TRY AGAIN can beat a slow check; reproduced), FIXED small: page-level cmsTimeCheck, a new screen follows it (same 3 s cap, rebuild on landing). Contract Z3 (fails on dcbde15e: instant '-').
- FZ1-04 P3 UNSURE — listed; also closed by the design (lock set at the tap). Contract Z4 (fails on dcbde15e: 'R' goes).
- FY2-01/02/03 stay closed: Y1-Y3 pass on the new head; X1-X4 pass. Reads: X4 healthy line 0 reads; +0 per season.

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1685 DIFF: js/chamberMenStep.js (+37 -32) (REMOVED lines only, with each hunk header; every added line is marked `+` in the excerpts below)
```diff
@@ -105,27 +105,20 @@
-    let settled=true,attempt=null;
-      let plain=null;settled=false;
-      attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.then(()=>{settled=true;},()=>{settled=true;});
-    try{
-      try{return await cmsSendOnce(io,ctx,letter,kick);}
-      catch(error){
-        if(!/permission/i.test(String(error&&error.code||"")))throw error;
-        return await cmsSendOnce(io,ctx,letter,kick);
-      }
-    }catch(error){
-      if(!settled&&attempt&&error&&typeof error==="object")try{error.plainPending=true;error.plainDone=attempt.then(()=>{},()=>{});}catch(_error){}
-      throw error;
@@ -459,9 +452,16 @@
-  let cmsHeld=null;
@@ -473,7 +473,7 @@
-      const holding=()=>cmsHeld&&cmsHeld.rivalryId===ctx.rivalryId&&cmsHeld.season===ctx.season&&cmsHeld.role===me?cmsHeld:null;
@@ -551,9 +551,9 @@
-          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(holding());
-        ui.lock.disabled=!enabled||!(sel||holding());
@@ -596,9 +596,9 @@
-        const held=holding();if(held&&held.kick!==n)cmsHeld=null;
-        if(held&&held.kick===n&&!sel&&held.letter!==engine.timeout)sel=held.letter;
@@ -622,10 +622,11 @@
-        const held=holding(),keep=held&&held.kick===kick?held.letter:null;
-        const letter=keep||engine.pick(timedOut?null:sel);
@@ -634,8 +635,9 @@
-          if(error&&error.plainPending&&error.plainDone){const hold={rivalryId:ctx.rivalryId,season:ctx.season,role:me,kick,letter};cmsHeld=hold;if(letter!==engine.timeout)sel=letter;
-            Promise.resolve(error.plainDone).then(()=>{if(cmsHeld!==hold)return;cmsHeld=null;if(!finished)render();});}
@@ -661,12 +663,15 @@
-      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;const seq=++resyncSeq;resyncing=true;let checked=false;
-        const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{checked=true;});
```

## PR #1685 FILE AT HEAD fedc326d: js/chamberMenStep.js (697 lines in total), the functions around each change and their callers
### lines 103-123
```javascript
103:    // r90 reads (proposal A): with the listener's last confirmed record in hand, the letter goes as a plain update built from
104:    // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
105:    // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
106:    // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
107:    // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
108:+   // r100 FZ1: a plain update that does not answer may still be queued in the SDK when the transaction fails (offline); the
109:+   // screen's locked letter (cmsPlay) keeps every later send of that kick on the same letter, so nothing can race it.
110:    async function cmsSend(io,ctx,letter,kick,confirmed){
111:      if(confirmed){
112:+       let plain=null;
113:+       const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
114:        try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
115:        catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
116:        if(plain)return plain;
117:      }
118:+     try{return await cmsSendOnce(io,ctx,letter,kick);}
119:+     catch(error){
120:+       if(!/permission/i.test(String(error&&error.code||"")))throw error;
121:+       return cmsSendOnce(io,ctx,letter,kick);
122:      }
123:    }
```
### lines 452-467
```javascript
452:        actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
453:      });
454:    }
455:+   // r100 FZ1 (Fable FX2-03, FY2, FZ1): one locked letter per kick for this page ({rivalryId, season, role, kick, letter}). It is
456:+   // set when a send starts (LOCK IN, or the clock's '-'), and every later send of that kick, LOCK IN or the clock, in this
457:+   // screen or one opened again after BACK or TRY AGAIN, sends the same letter: a plain update still queued in the SDK can
458:+   // never be raced by another side. It ends only when the kick moves on, or when the server refuses the letter itself (a
459:+   // permission refusal of the transaction, made on the record as it is now: the late rule), so the clock's '-' then goes; the
460:+   // queued copy is refused by the same rule. A failure that is no answer (offline) keeps it.
461:+   let cmsLocked=null;
462:+   // r100 FZ1-02: the server time check of the last return to the page, while it is on its way. A screen opened again (BACK,
463:+   // TRY AGAIN) before it lands follows it, as the screen that started it does.
464:+   let cmsTimeCheck=null;
465:    // One screen session: "continue", "back", or an error object.
466:    function cmsPlay(ctx,io){
467:      return new Promise(resolve=>{
```
### lines 471-479
```javascript
471:        // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
472:        // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
473:        // screen stops being shown.
474:        let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
475:        const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
476:+       const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
477:        // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
478:        // set back would hold LOCK IN and the timeout for as long as it went back).
479:        const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
```
### lines 551-559
```javascript
551:        const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
552:        const setChoices=(enabled,picked)=>{
553:          for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
554:+           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(locked());
555:          }
556:+         ui.lock.disabled=!enabled||!(sel||locked());
557:        };
558:        const showResult=()=>{
559:          if(resultShown)return;resultShown=true;
```
### lines 596-604
```javascript
596:          }
597:          // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
598:          // been shown on this phone); a screen opened mid-kick starts its clock now.
599:+         const lock=locked();if(lock&&lock.kick!==n)cmsLocked=null;
600:          if(selKick!==n){selKick=n;sel=null;clock=null;}
601:+         if(lock&&lock.kick===n&&!sel&&lock.letter!==engine.timeout)sel=lock.letter;
602:          // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
603:          // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
604:          // still gets its time, never more than KICK_MS on top of the shared deadline.
```
### lines 622-643
```javascript
622:          if(sending||finished||timedOut&&steady()-lastSendFail<SEND_RETRY_MS)return;
623:          const kick=engine.progress(record).done+1;
624:          if(engine.nextKick(record,me)!==kick)return;
625:+         // r100 FZ1: the kick's locked letter, if any, is the one sent (LOCK IN or the clock); otherwise this send locks it.
626:+         const lock=locked(),keep=lock&&lock.kick===kick?lock.letter:null;
627:          if(!timedOut&&!sel&&!keep)return;
628:+         const letter=keep||engine.pick(timedOut?null:sel),mine=keep?lock:{rivalryId:ctx.rivalryId,season:ctx.season,role:me,kick,letter};
629:+         cmsLocked=mine;if(letter!==engine.timeout)sel=letter;
630:          sending=true;setChoices(false,sel);
631:          cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
632:            sending=false;
633:            if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
634:            if(result&&result.record&&!behind(result.record)){record=result.record;}
635:            render();
636:          },error=>{
637:            sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
638:+           // r100 FZ1: the server refused the letter itself (the transaction's permission refusal, on the record as it is now): the
639:+           // lock ends and the clock's '-' goes next. Any other failure keeps it.
640:+           if(/permission/i.test(String(error&&error.code||""))&&cmsLocked===mine)cmsLocked=null;
641:            // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
642:            if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
643:            render();
```
### lines 662-677
```javascript
662:        // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
663:        // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
664:        // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
665:        // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
666:+       // r100 FY2-01: any check that lands drops the clock (an older return's check can correct the time after a newer return's
667:+       // cap set the clock on the stale one); only the newest return ends the hold, so while it still checks no clock is set.
668:+       const follow=check=>{const seq=++resyncSeq;resyncing=true;let checked=false;check.then(()=>{checked=true;});
669:          const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
670:          Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
671:+       const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;
672:+         const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{});cmsTimeCheck=check;check.then(()=>{if(cmsTimeCheck===check)cmsTimeCheck=null;});follow(check);};
673:+       // r100 FZ1-02: opened while the last return's check is on its way: the same hold, then the clock from the corrected time.
674:+       if(cmsTimeCheck)follow(cmsTimeCheck);
675:        // ---- input ----
676:        for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
677:        ui.lock.addEventListener("click",()=>send(false));
```

(End of packet FZ2. Answer with the report only.)

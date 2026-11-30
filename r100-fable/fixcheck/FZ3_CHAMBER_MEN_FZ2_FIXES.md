# Fable 5.2 fix check FZ3: Chamber Men: page-level time checks, one visibility listener, the lock released on the server's yes (FZ2-01..04)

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the FZ1 / FY2 fixes this delta sits on, LOCK IN taps, BACK and TRY AGAIN, END SHOWDOWN and a new Showdown.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FZ3-01, FZ3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1685 "r100 FY2: Chamber Men clock after two returns; held letter let go once answered and kept across BACK", head `aca42f30d181a3a7ddd2c724f772b6219e4d03af`, into `gameplay/r100`.
- Only the change since `fedc326d` (checked last round) is shown: its diff with 3 lines of context, numbered as in the file at the new head.
  (Also changes tests only, not shown: tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs.)

## The original finding(s), as confirmed

### From the ledger: FZ2 (Fable fix-check of #1685 @ fedc326d, verdict FIX INCOMPLETE, last Fable round) — Opus high, 2026-11-30
(This is the fix author's own account and tests; check it, do not trust it.)
FZ1-01/03/04 and FY2-01/02/03 confirmed closed by Fable.
- Could-not-check P1 (a late locked letter returns not-ok and sticks at 0:00) — NOT A BUG. cmsSendOnce (:144-146) and cmsSendPlain (:161-162) judge late on io.now() and write '-' in place of the letter (ok:true), lock or not; the lock then ends on the yes. Pinned by contract Z5 (holds on fedc326d too).
- FZ2-02 P2 — REAL (rivalryId is the permanent pair id; the page lives on through END SHOWDOWN), FIXED: the lock ends on the server's yes; the key carries the Showdown (ctx.confirmedAtMs); the W5 chamber-men clear drops it. Contracts Z6 (taken letter) and Z7 (still failing), both fail on fedc326d.
- FZ2-01 P1 narrow — REAL, FIXED: every pending check is kept (page-level Set) and a new screen follows each, oldest first, so the newest ends the hold and any landing rebuilds the clock. Contract Z8 (fails on fedc326d: instant '-').
- FZ2-03 P2 — REAL, FIXED small: one page-level visibility listener; a hide sets cmsSlept, a return with a screen up starts the check there, and with none up (TRY AGAIN card, Home, cover) the next screen starts the check before its clock (one token refresh, no Firestore read). Contract Z9 (fails on fedc326d: no check, clock on the stale time).
- FZ2-04 P3 — FIXED: a check is let go after 15 s (CHECK_KEEP_MS). Contract Z10 (fails on fedc326d: 3 s hold on every later screen).

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).
- Ask only: are FZ2-01..04 closed, and does this delta break anything nearby.
- Listed for after 3.0: a check let go after CHECK_KEEP_MS that lands later is not followed by a screen opened after the drop (OR-5); sel stays null when the clock locks '-' (OR-1).

## PR #1685 DIFF: js/chamberMenStep.js (+37 -18) (each kept or added line carries its real line number at the head; `+` added, `-` removed; removed comments and unchanged comment lines left out)
```diff
@@ -25,6 +25,9 @@
  25   const PLAIN_WAIT_MS=4000;
  27   const RESYNC_WAIT_MS=3000;
  28+  // r100 FZ2-04: a server time check still unanswered after CHECK_KEEP_MS is let go (a dead line): a screen opened later no
  29+  // longer waits on it.
  30+  const CHECK_KEEP_MS=15000;
  33   const LATE_MS=PICK_MS+KICK_MS+2000;
@@ -452,16 +455,29 @@
 455       actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
 456     });
 457   }
 458+  // r100 FZ1 (Fable FX2-03, FY2, FZ1): one locked letter per kick for this page ({rivalryId, showdown, season, role, kick,
 459+  // letter}; showdown: the Showdown's confirmedAtMs, r100 FZ2-02). It is set when a send starts (LOCK IN, or the clock's '-'),
 460+  // and every later send of that kick, LOCK IN or the clock, in this screen or one opened again after BACK or TRY AGAIN, sends
 461+  // the same letter: a plain update still queued in the SDK can never be raced by another side. It ends when the server takes
 462+  // the letter (r100 FZ2-02: any queued copy is then refused for the revision), when the kick moves on, or when the server
 463+  // refuses the letter itself (a permission refusal of the transaction, made on the record as it is now: the late rule), so
 464+  // the clock's '-' then goes; the queued copy is refused by the same rule. A failure that is no answer (offline) keeps it.
 465+  // (A letter the phone itself sees as late goes as '-' in cmsSendPlain and cmsSendOnce, the lock's letter or not.)
 466   let cmsLocked=null;
     -  let cmsTimeCheck=null;
 467+  // r100 FZ1-02 / FZ2-01 / FZ2-03: the server time checks of returns to the page, while they are on their way (each let go
 468+  // after CHECK_KEEP_MS, FZ2-04). Kept for the page, not one screen: a screen opened again (BACK, TRY AGAIN) follows every
 469+  // one still on its way, as the screen that started it does. cmsSlept: the page was hidden since the last check started; a
 470+  // return while no screen is up (the TRY AGAIN card, Showdown Home, the loading cover) starts no check, so the next screen
 471+  // starts it. cmsOnReturn: the screen up now starts a check when the page is shown again.
 472+  const cmsTimeChecks=new Set();
 473+  let cmsSlept=false,cmsOnReturn=null;
 474+  function cmsCheckTime(io){
 475+    cmsSlept=false;
 476+    const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}),drop=()=>{cmsTimeChecks.delete(check);};
 477+    cmsTimeChecks.add(check);check.then(drop);cmsWait(CHECK_KEEP_MS).then(drop);
 478+    return check;
 479+  }
 480+  try{const doc=cmsDoc();doc&&doc.addEventListener?.("visibilitychange",()=>{if(doc.visibilityState==="hidden"){cmsSlept=true;return;}if(cmsOnReturn)cmsOnReturn();});}catch(_error){}
 482   function cmsPlay(ctx,io){
 483     return new Promise(resolve=>{
@@ -473,13 +489,13 @@
 490       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
 491       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
     -      const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
 492+      const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.showdown===ctx.confirmedAtMs&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
 495       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
 497       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
     -      const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
 498+      const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);if(cmsOnReturn===onReturn)cmsOnReturn=null;try{stop&&stop();}catch(_error){}resolve(value);};
 499       const endNow=()=>end("ended");playEnd=endNow;
 500       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
@@ -625,11 +641,13 @@
 642         const lock=locked(),keep=lock&&lock.kick===kick?lock.letter:null;
 643         if(!timedOut&&!sel&&!keep)return;
     -        const letter=keep||engine.pick(timedOut?null:sel),mine=keep?lock:{rivalryId:ctx.rivalryId,season:ctx.season,role:me,kick,letter};
 644+        const letter=keep||engine.pick(timedOut?null:sel),mine=keep?lock:{rivalryId:ctx.rivalryId,showdown:ctx.confirmedAtMs,season:ctx.season,role:me,kick,letter};
 645         cmsLocked=mine;if(letter!==engine.timeout)sel=letter;
 646         sending=true;setChoices(false,sel);
 647         cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
 648           sending=false;
 649+          // r100 FZ2-02: the letter is on the record: the lock has done its work.
 650+          if(result&&result.ok&&cmsLocked===mine)cmsLocked=null;
 651           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
 652           if(result&&result.record&&!behind(result.record)){record=result.record;}
 653           render();
@@ -668,16 +686,17 @@
 686       const follow=check=>{const seq=++resyncSeq;resyncing=true;let checked=false;check.then(()=>{checked=true;});
 687         const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
 688         Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
     -      const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;
     -        const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{});cmsTimeCheck=check;check.then(()=>{if(cmsTimeCheck===check)cmsTimeCheck=null;});follow(check);};
     -      if(cmsTimeCheck)follow(cmsTimeCheck);
 689+      const onReturn=()=>{if(!finished)follow(cmsCheckTime(io));};
 690+      cmsOnReturn=onReturn;
 691+      // r100 FZ1-02 / FZ2-01 / FZ2-03: opened after a return that no screen checked, or while returns' checks are on their way:
 692+      // the same hold for each (oldest first, so the newest ends it), then the clock from the corrected time.
 693+      if(cmsSlept)cmsCheckTime(io);
 694+      for(const check of cmsTimeChecks)follow(check);
 696       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
 697       ui.lock.addEventListener("click",()=>send(false));
 698       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
 699       ui.back.addEventListener("click",()=>end("back"));
     -      cmsDoc().addEventListener?.("visibilitychange",onVisibility);
 700       const timer=root.setInterval(render,TICK_MS);
 701       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
 702       Promise.resolve().then(async()=>{
@@ -690,7 +709,7 @@
 709   function cmsActive(){return Boolean(running);}
 710 
     -  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["chamber-men"]=()=>{memo.clear();};}catch(_error){}
 712+  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["chamber-men"]=()=>{memo.clear();cmsLocked=null;};}catch(_error){}
 713   return Object.freeze({contractVersion:1,feature:"cms-chamber-men-step",stageId:STAGE_ID,collection:COLLECTION,objectType:OBJECT_TYPE,doneKey:DONE_KEY,keptKey:KEPT_KEY,
 714     pickMs:PICK_MS,kickMs:KICK_MS,applies:cmsApplies,ensure:cmsEnsure,record:cmsRecord,send:cmsSend,readRecord:cmsReadRecord,cylinders:cmsCylinders,
 715     run:cmsRun,close:cmsClose,end:cmsEnd,active:cmsActive,wentHome:()=>wentHome,markDone:cmsMarkDone,isDone:cmsIsDone});
```

(End of packet FZ3. Answer with the report only.)

# Fable 5.2 fix check FZ4: Chamber Men: cmsSlept after a hidden load or return (FZ3-01)

You are an independent red-team reviewer checking a one-line FIX. Read only the code below; change nothing.

Game: a private two-player FIFA 17 career "Showdown" (Daniel and Nik, one phone each, one Firestore on the Spark free tier: every read counts). Chamber Men is a turn-by-turn penalty shootout: each kick has a server-time clock; a letter that misses it is the timeout '-'. Phoenix bar: reloads, sleep, hidden tabs, offline, BACK / TRY AGAIN must never break a Showdown, send an instant '-', or add a tap or dialog. Out of scope: modified apps, old saves or versions.

Answer exactly: (1) Is FZ3-01 closed on every path, including a page that loads hidden (the tab opened in the background)? (2) Does the change break anything nearby (an instant '-', a stuck hold, an extra check or read, BACK / TRY AGAIN)?
Label any new finding TRACED or UNSURE (say what you could not see) with severity P0-P3, what the player sees, the sequence, file:line + quote, and a one-line fix idea. At most 3. Try to refute each first.

Report: first line VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head. Then one line per finding ID (CLOSED/OPEN + one-sentence reason), then new findings (FZ4-01...), then what you could not check.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1685 "r100 FY2: Chamber Men clock after two returns; held letter let go once answered and kept across BACK", head `9074c0efdac3a7cd54cffa3e5870dfa2ff646724`, into `gameplay/r100`.
- Only the change since `aca42f30` (checked last round) is shown: its diff with 5 lines of context, numbered as in the file at the new head.
  (Also changes tests only, not shown: tests/contracts/r100-fx2-chamber-men-browser-contracts.cjs.)

## The original finding(s), as confirmed

### From the ledger: FZ3 (Fable fix-check of #1685 @ aca42f30, FIX INCOMPLETE, the last round) — Opus high, 2026-12-01
(This is the fix author's own account and tests; check it, do not trust it.)
FZ2-01/02/04 CLOSED by Fable.
- FZ3-01 P2 TRACED — REAL, FIXED (one line): the page listener marks cmsSlept on any return no screen checks (`if(cmsOnReturn)cmsOnReturn();else cmsSlept=true;`), closing both the hidden-open/close path and a page born hidden. Contract Z11 (fails on aca42f30).
- Confirmed: ctx.confirmedAtMs is the setup's setupUpdatedAtMs, required finite before Chamber Men opens (productionSharedTransferChallenge.js:705-707), the same Showdown identity the Special Player and Chamber eligibility use.
- Confirmed: the chamber-men W5 clear runs only from showdownResetNoteRivalry on a rivalry the page has not seen (persistentNikDanielPair.js:30-34), never on BACK or Home mid-Showdown.
- Confirmed: io.resync is pstcEnsureServerClock: user.getIdTokenResult(true), an auth token refresh with no Firestore read.

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1685 DIFF: js/chamberMenStep.js (+4 -2) (each kept or added line carries its real line number at the head; `+` added, `-` removed; removed comments and unchanged comment lines left out)
```diff
@@ -466,20 +466,22 @@
 466   let cmsLocked=null;
 471+  // starts it. cmsOnReturn: the screen up now starts a check when the page is shown again. r100 FZ3-01: a return that no screen
 472+  // checked marks cmsSlept itself (a screen opened and closed while the page was hidden had cleared it; a page born hidden had
 473+  // no hide to mark).
 474   const cmsTimeChecks=new Set();
 475   let cmsSlept=false,cmsOnReturn=null;
 476   function cmsCheckTime(io){
 477     cmsSlept=false;
 478     const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{}),drop=()=>{cmsTimeChecks.delete(check);};
 479     cmsTimeChecks.add(check);check.then(drop);cmsWait(CHECK_KEEP_MS).then(drop);
 480     return check;
 481   }
     -  try{const doc=cmsDoc();doc&&doc.addEventListener?.("visibilitychange",()=>{if(doc.visibilityState==="hidden"){cmsSlept=true;return;}if(cmsOnReturn)cmsOnReturn();});}catch(_error){}
 482+  try{const doc=cmsDoc();doc&&doc.addEventListener?.("visibilitychange",()=>{if(doc.visibilityState==="hidden"){cmsSlept=true;return;}if(cmsOnReturn)cmsOnReturn();else cmsSlept=true;});}catch(_error){}
 484   function cmsPlay(ctx,io){
 485     return new Promise(resolve=>{
 486       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
 487       cmsLoadingOn();
 488
```

## PR #1685 FILE AT HEAD 9074c0ef: js/chamberMenStep.js (718 lines in total), the functions around each change and their callers
### lines 489-500
```javascript
489:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
490:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
491:       // screen stops being shown.
492:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
493:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
494:       const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.showdown===ctx.confirmedAtMs&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
495:       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
496:       // set back would hold LOCK IN and the timeout for as long as it went back).
497:       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
498:       // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
499:       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
500:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);if(cmsOnReturn===onReturn)cmsOnReturn=null;try{stop&&stop();}catch(_error){}resolve(value);};
```
### lines 690-695
```javascript
690:         Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
691:       const onReturn=()=>{if(!finished)follow(cmsCheckTime(io));};
692:       cmsOnReturn=onReturn;
693:       // r100 FZ1-02 / FZ2-01 / FZ2-03: opened after a return that no screen checked, or while returns' checks are on their way:
694:       // the same hold for each (oldest first, so the newest ends it), then the clock from the corrected time.
695:       if(cmsSlept)cmsCheckTime(io);
```

(End of packet FZ4. Answer with the report only.)

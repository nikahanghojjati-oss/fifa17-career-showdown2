"""Specs for the r101 round-2 bounded Fable hunts G1-G12 (see build_g.py).
files: (path, None) = whole file; (path, [names]) = those functions; "a..b" = from a's first line to
b's last line; "/regex/" = from the match to the brace that closes it; "line:/regex/" = only that line;
"?name" = optional (skipped with a NOTE when the pin does not have it yet).
Known lists come from /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md (FR, FX, FY, FZ, PP, the
"r101 hunts H1-H4" section) and the r101 fix-check reports FC1-FC3, cut to each area."""

JOBS = []

# ---------------------------------------------------------------- G1
JOBS.append(dict(code="G1", slug="SEASON_RESULTS_ENTRY_PUBLISH",
 title="Season Results: entry, edits, Sacked tick and publish, private until both publish",
 why="""
Season Results, every season: each manager types his own season (league position, trophies, Europa League or Champions League, bonuses, the Sacked tick), sees a review card, and taps CONFIRM MY RESULT, which publishes his private result (`seasonResults/season_N/roles/{role}`) and adds his role to the public `publishedRoles`. Before he confirms he can EDIT MY RESULT. The rival's numbers stay hidden until BOTH have published (phase RESULTS_READY), then Season Commit takes over.
- The form keeps a local draft per season (`pssrDraft*`), restored after a reload.
- **Prime Pack points** are added to the published result from the server (`pssrWithPrimePack`); an unknown confirm time or a missing step fails closed (TRY AGAIN, nothing published).
- **Tap memory (W3, #1592):** CONFIRM MY RESULT is noted on the device before it is sent; a tab killed before the answer resends the same tap ONCE after its own read, only while the shared record still shows his result unpublished (`pssrTapResend`).
- **Waiting:** while this phone has confirmed and waits for the rival, one wait listener watches `seasonResults/season_N`; the 3 s check stands down while it looks healthy. r101 (#1693) adds a backup check (`pssrWaitCheck`, a copy of Season Commit's #1596 check): a server read every 15 s for 3 minutes, then every 60 s, only while this phone confirmed and waits, so a listener that goes silent can no longer hold CONFIRMED · WAITING FOR ... for good.
- **W1/W1b (`pssrRenderWhenBack`):** a publish that failed offline redraws CONFIRM MY RESULT when the context is back.
- **Sacked (r89):** the tick shows once the Showdown's confirm time is known (`pssrSackedApplies`); a published Sacked tick ends the Showdown after this season.""",
 questions=[
 """**Publish lands once, or says it failed.** Can CONFIRM MY RESULT publish twice, publish a result other than the one on the review card (an edit typed after review, a draft restored from another season, the other role's fields), or show CONFIRMED while nothing landed? Cover a double tap, the W3 resend racing his own tap on a reopened tab, a retry after a network error, `pssrWithPrimePack` failing after the private write, and two tabs of the same manager.""",
 """**Never stuck after confirming.** After he confirms, can his screen stay on CONFIRMED · WAITING FOR ... (or keep the form or review card) for good after the rival published, or move to RESULTS_READY on one phone only? Trace `pssrWaitHealthy`, `pssrFastPollDue`, the #1693 backup check (`pssrWaitCheck`, when present at this pin), `pssrScreenFresh`, `pssrTick`, a hidden page and a context switch to the next season (`contextKey`).""",
 """**Private until both publish.** Can either manager's typed numbers, Sacked tick or Prime Pack points be shown, cached or inferred on the rival's phone before RESULTS_READY (review card, `pssrRenderReview`, a public field, a draft key, the Rules' `ssjrResultsPrivateReadable`)?""",
 """**Edit and draft.** Can EDIT MY RESULT, a reload mid-edit, or a draft restore bring back stale numbers (an older season's draft, the other manager's prefix p1/p2, a value already published) so the review card and the published result differ, or lock the form (CONFIRM never enabled again)?""",
 """**Sacked tick.** Can the Sacked tick be hidden when it should show (confirm time known), shown and then silently cleared before publish, or published for the wrong manager? Do the Rules refuse a normal publish (with or without a Sacked tick, Europa League false or missing, season 10)?""",
 ],
 known=[
 "H1 lead (silent Season Results listener) is FIXED by #1693's backup check; reads about 2.1 billed per check while waiting (by design, Nik's card).",
 "FR5-02: `pssrWithPrimePack` fails closed on an unknown confirm time or a missing step (TRY AGAIN, no publish); NOT A BUG. An omitted primePack accepted by the Rules needs a modified app (out of scope).",
 "FR1-02: the commit bind's tap resend runs only once results are ready; NOT A BUG.",
 "FR5-01: js/scoring.js runs only on the local path; shared points come from the shared canonical scoring (NOT A BUG).",
 "Offline before a tap shows CONNECTION REQUIRED, by design; the tap memory is storage only, with no offline queue and no Firestore offline cache.",
 "The Sacked update hint (UPDATE TO LATEST VERSION) wording is old text; mixed versions are out of scope.",
 ],
 files=[
  ("js/productionSharedSeasonResults.js", ["pssrSackedApplies", "pssrShowSackedChecks", "pssrRequestContext", "pssrProviderContext..pssrRefreshNow", "pssrTapScope..pssrRefresh", "pssrReadForm", "pssrDraftKey..pssrDraftRestore", "pssrRenderReview..pssrRenderEntry", "pssrRender..pssrPublish", "pssrRenderWhenBack..pssrInstall", "?pssrWaitCheck"]),
  ("js/sharedSeasonResults.js", ["ssrNormalizeResult", "ssrVerifyState", "apply..projectForRole"]),
  ("js/sparkSharedSeasonResults.js", ["ssrpPublicState", "ssrpPrivateState", "ssrpProjection..ssrpRead", "ssrpPublishResult"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrResultsPublicUpdateShape..ssjrResultsPublicPrefixPreserved", "ssjrResultsValidUpdate..ssjrResultsPrivateReadable", "match /seasonResults/{seasonId}"]),
 ]))

# ---------------------------------------------------------------- G2
JOBS.append(dict(code="G2", slug="SEASON_COMMIT_ACK_CONTINUE",
 title="Season Commit, acknowledgements and CONTINUE: exactly once, never held back",
 why="""
After both results are published, the ONE shared Season Commit: Daniel taps LOCK & CONFIRM SEASON (one tap, two writes: the commit, then his acknowledgement), Nik taps CONFIRM SEASON (his acknowledgement). A season is accepted (revision 3, never changes again) only with both acknowledgements. Then each phone shows CONTINUE TO SEASON N+1 (or, after the last or a Sacked season, Terminal Close and the Champion).
- **Waiting:** one wait listener per phone; the 3 s check stands down while it looks healthy. The #1596 wait check (`psscWaitCheck`) keeps a server read every 15 s for 3 minutes, then every 60 s, while this phone waits on the rival's LOCK or CONFIRM. W8: a dead listener is rebuilt after 2 s, 8 s, 30 s, then every 60 s (`psscWaitRetryMs`).
- **Quiet screens (Cut A, #1608):** Multi Season's 15 s timer stands down on quiet screens (`quietNow()`), waking from events; a terminal season is always due.
- **Tap memory (W3):** both taps are noted before they are sent and resent ONCE after a reload while the record still shows the step open. r101 (#1692 H1-01): `psscTapScope` falls back to the Setup role, so a tap queued behind a failed check clears its own note.
- **CONTINUE notes (r101 #1692 H1-02):** a phone with no "continued into" note notes the live season (accepted+1) at first sight; the note holds the last finished season's review after a reload until CONTINUE (`pmspNoteLiveSeason`, `pmspHoldsForReview`).""",
 questions=[
 """**Zero or two commits.** Can a season get no commit (stuck for good), a second commit, or a second acknowledgement? Cover both phones tapping at the same instant, a double tap, a retry after `SEASON_COMMIT_STALE_BASE_REVISION`, a tap-memory resend racing a manual tap, Daniel's one-tap LOCK & CONFIRM where the commit lands but his acknowledgement write fails or the tab dies between them, and two tabs of one manager.""",
 """**Held back for good.** Can a phone keep WAITING FOR DANIEL / WAITING FOR NIK, or keep CONFIRM SEASON hidden, after the rival's move landed? Trace `psscWaitHealthy`, `psscFastPollDue`, `psscWaitCheck` and its pace, `psscWaitRetryMs`, `psscWaitReturn` after the page was hidden, a dropped view (`psscReadErrorHeld`), and the daily-limit / permission branch.""",
 """**CONTINUE and the next season.** After both acknowledgements, do both phones reach CONTINUE TO SEASON N+1 (or the end) exactly once with the right season number? Can the H1-02 note (`pmspNoteLiveSeason`, `pmspContinuedInto`, `pmspHoldsForReview`, `pmspResolveSeason`) hold a phone on an old season's review it already continued past, skip a review it still owes, or point at a season that does not exist? Can `pmspAdvance` / `pmspReleaseHeldSeason` run twice?""",
 """**Quiet screens.** With `quietNow()` true (dashboard, Transfer War of the NEXT season), can the next season fail to start on one phone because no event arrives, or can Final Reconciliation keep a stale view? Is a terminal (last or Sacked) season always due?""",
 """**Rules.** Do the season-commit Rules ever refuse a normal commit or acknowledgement (season 10, revision 3, a resend of the same operationId), or accept one out of order?""",
 ],
 known=[
 "FR1-01 (wait check after a dropped view) FIXED #1672; H1-01 (tap note role) FIXED #1692; H1-02 (CONTINUE note) FIXED #1692.",
 "FC2-02: a device opened once early in the Showdown and not again until later seasons holds the last finished season's review and needs one CONTINUE (P3, fix in the r101 follow-up).",
 "FC2-03: `acceptedSeasons` counts only ACKNOWLEDGED (both acks) seasons; NOT A BUG.",
 "FR1-03: the dashboard is a quiet screen and Season Commit does not watch there; the display catches up on Home, Standings or Season Results (P3 by design).",
 "FR1-x: `psscWrite` keeps one operationId across its single stale retry; the conflict guard allows exactly that (NOT A BUG).",
 "The 3 s check stands down while the wait listener looks healthy, by design; the 15 s wait check is the backstop (#1596).",
 "An ACKNOWLEDGED commit (revision 3) never changes again (Rules), so later callers reuse it without a read.",
 "The Champion due note `cms.championPending.v1` is written on the final season's tap before any write, by design.",
 "CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season (no second Gazette).",
 ],
 files=[
  ("js/productionSharedSeasonCommit.js", ["psscProviderContext", "psscRender", "psscBind..psscMutate", "psscWaitRetryMs..psscWaitReturn", "psscWaitHealthy..psscTick"]),
  ("js/sparkSharedSeasonCommit.js", ["scpReadyState", "scpConcurrentAdvance..scpRead"]),
  ("js/sharedSeasonCommit.js", ["sscApply"]),
  ("firestore.season-commit-production.fragment.rules", ["ssjrCommitValidCreate..ssjrCommitValidUpdate", "match /seasonCommits/{seasonId}"]),
  ("js/productionSharedMultiSeasonProgression.js", ["pmspEnsureCursor..pmspSeasonUnknown", "pmspCanContinue..pmspTerminalWitnessed", "pmspRefreshNow", "pmspRefresh..pmspAdvance", "pmspReleaseHeldSeason", "line:/const PMSP_QUIET_SCREENS/ .. pmspWake", "line:/return Object\\.freeze\\(\\{quietNow/"]),
 ]))

# ---------------------------------------------------------------- G3
JOBS.append(dict(code="G3", slug="TRANSFER_WAR_WINDOW_CLOCK",
 title="Transfer War window and server clock: open, 15-minute close, END, sleeping or skewed phones",
 why="""
Transfer War opens each season after Prime Pack: a shared 15-minute window (`WINDOW_MS`) measured on the SERVER clock, started once for both (`startedAtEpochMs`), then GUESS_ENTRY and SIGNING_ENTRY. Either manager can END the window early: both must request it (`endRequestedRoles`), or the window expires (the Rules' expiry transition).
- The phone measures the server clock (`pstcEnsureServerClock`, an auth token refresh, no Firestore read) and runs its countdown on a steady clock (`pstcMonotonicNow`, `pstcAuthoritativeNow`); after the page sleeps or returns, `pstcVisibilityChange` clears the clock and refreshes, so it is measured again (W7).
- `pstcTick` / `pstcTimerTick` move the screen on when the window ends; `pstcWaitingKey` / `pstcWatchWait` wait on the rival with one listener (Cut B, #1611: after 3 minutes of waiting a healthy listener is trusted, with a server confirmation every 2 minutes).
- The window opens only through `pstcOpenNow` after Chamber Men, the roulette and Prime Pack are done (`pstcChamberMenFirst`, `pstcRouletteFirst`, `pstcPrimePackFirst`).""",
 questions=[
 """**The window closes once, on time, on both phones.** Can one phone show the window open (or the countdown at 0:00) while the other has moved to GUESS ENTRY, for good or past a minute? Trace `pstcAuthoritativeNow`, `pstcClockReady`, `pstcRenderTimer`, `pstcTimerTick`, `pstcTick` and the Rules' expiry transition: who writes the expiry, what if neither phone is on the screen at 15:00, and what if the writer's clock is minutes off.""",
 """**Sleeping, hidden or skewed phones.** A phone that sleeps through the window's end, a phone whose clock jumps (manually or by sync) mid-window, a phone that returns after `pstcVisibilityChange` while `pstcEnsureServerClock` is slow or fails: can the countdown run fast or slow, freeze, show NaN, or end the window early for both? Can a failed clock measure leave the screen with no way forward?""",
 """**END together.** END by both managers at the same instant, END by one plus expiry at the same instant, a double tap on END, END then a reload: can the window end twice, never end, or end for one phone only? Can END be refused by the Rules in a normal sequence (`ssjrTransferEndRequestTransition`, `ssjrTransferExpiryTransition`)?""",
 """**Opening.** Can the window open twice (two different `startedAtEpochMs`), open before both have finished Prime Pack, or never open after both finished (each phone waiting for the other)? Cover a reload on the Prime Pack screen and a phone joining the Transfer War late.""",
 """**Waiting reads.** While a phone waits on the window or the rival in this area, can the wait read without end (give reads per minute) or stop reading while its listener is silent?""",
 ],
 known=[
 "H2 grep: `pstcVisibilityChange` clears the clock and refreshes on return during WINDOW_OPEN, so the server clock is measured again (NOT A BUG).",
 "The 15-minute clock is the server clock; a phone with a wrong clock is measured again (W7, by design).",
 "FR6-02: the window opens only through `pstcOpenNow`, whose roulette-first check keeps it shut if the Special Player draw fails (NOT A BUG).",
 "Cut B (#1611): after 3 minutes the waiting phone trusts a healthy listener with a server confirmation every 2 minutes, by design.",
 "Guesses, signings and LOCK are hunted in G4; this packet is the window and its clock only.",
 ],
 files=[
  ("js/productionSharedTransferChallenge.js", ["pstcPageShown..pstcEnsureServerClock", "line:/function pstcMonotonicNow/", "line:/function pstcAuthoritativeNow/", "line:/function pstcClockReady/", "line:/function pstcClearClock/", "pstcProviderOptions..pstcRefresh", "pstcRenderTimer", "line:/function pstcTimerTick/", "line:/function pstcExpiryPaused/", "pstcPrimePackFirst", "pstcOpenNow..pstcHandleAction", "pstcTick..pstcInstall"]),
  ("js/sharedTransferChallenge.js", ["line:/const WINDOW_MS/ .. line:/const PHASES/", "stcVerifyState", "stcApply"]),
  ("js/sparkSharedTransferChallenge.js", ["stspPublicState", "stspMutate"]),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferPublicShape", "ssjrTransferEndRequestTransition..ssjrTransferExpiryTransition", "ssjrTransferValidLedgerUpdate"]),
 ]))

# ---------------------------------------------------------------- G4
JOBS.append(dict(code="G4", slug="TRANSFER_WAR_GUESSES_SIGNINGS_LOCK",
 title="Transfer War guesses, signings and LOCK: private, refused rightly, each lock once",
 why="""
After the window, each manager privately guesses the rival's signings (LOCK MY GUESSES) and enters his own signings (LOCK MY SIGNINGS) into his private document `transferChallenges/season_N/roles/{role}`. The verdicts show once both have locked. Refusals keep the rules: a player shot in this season's RRR (`pstcRouletteBlocked`, `pstcBlockedNow`) or already at the club can NOT be signed; the Special Player never comes from the manager's own club; Special Player namesakes can't be signed (Transfer War RULE, #1689).
- Drafts of guesses and signings are kept on the device (`pstcSave*Draft`, `pstcRestore*Draft`).
- **Locks:** W3 tap memory resends a lock once after a reload, only in the same phase with his lock still open (`pstcTapResend`); #1626 retries by itself when the connection is back; `PSTC_RACE_CODES` turn an ALREADY_LOCKED refusal into a re-read (`pstcOutcomeShown`).
- **Cut B (#1611):** a private document holding both locks is treated as immutable and its copy is kept (`fsbImmutable`).
- **FR6-03 (#1676):** LOCK asks the squad step's own replay (`pstcSquadReplayHits`) when a season's shot mark is bare; it refuses with TRY AGAIN if it cannot run.""",
 questions=[
 """**Each lock once.** Can LOCK MY GUESSES or LOCK MY SIGNINGS land twice, never land, or land in the wrong phase (a double tap, the W3 resend, the #1626 retry, both managers locking at once, a lock sent as the phase changes)? Can a refusal leave the screen with no way forward, or show success that did not happen (`pstcMutate`, `pstcSavedRetry`, `pstcErrorText`)?""",
 """**Privacy.** Can either manager's guesses or signings be shown, read or inferred by the other before both locked (verdict rows, `pstcRenderVerdictCard`, drafts in storage, a fresh phone's replay, the Rules' `ssjrTransferPrivateReadable`)?""",
 """**Refused rightly.** Can a shot player, a player already at the club, his own-club Special Player or a Special Player namesake be signed? Can a normal, allowed signing be refused (a namesake of a shot player who is a different man, a player shot in an EARLIER season, a reload that lost the shot list, `pstcReplayMissingHits`)? Do the client lists and the Rules' signing rows agree?""",
 """**Drafts.** Can a restored draft fill another season's or another role's guesses or signings, or a lock send something other than what the screen shows?""",
 """**Verdicts.** Once both locked, can a phone keep WAITING, show the verdicts twice, or show the wrong verdict (guesses matched against the wrong signings, `stcEvaluateRole`)?""",
 ],
 known=[
 "FR6-01: Special Player namesakes can't be signed is now a Transfer War RULE (#1689); not a bug.",
 "FR6-03 (bare shot mark) FIXED #1676; FR6-04 ALREADY_LOCKED race codes: NOT A BUG (one refused write, no false error).",
 "FR6-05: a man signed again while at the club shows twice in the verdict rows (P3, by design SQ-2-03).",
 "The verdicts show once on a fresh phone, by design (W2).",
 "H2-01 (failed squad board read) FIXED #1692; FC2-01: sqsGet never throws (NOT A BUG).",
 "The window and its clock are hunted in G3.",
 ],
 files=[
  ("js/productionSharedTransferChallenge.js", ["pstcOutcomeShown", "pstcErrorText", "pstcTapResend..pstcSavedRetry", "pstcBuildGuesses", "pstcIsOwnSpecial", "pstcSignedIds..pstcBlockedNow", "pstcBlockedText", "pstcBuildSignings", "pstcSaveSigningDraft..pstcRestoreSigningDraft", "pstcSaveGuessDraft..pstcRestoreGuessDraft", "pstcRenderVerdictCard"]),
  ("js/sharedTransferChallenge.js", ["stcNormalizeGuesses", "stcNormalizeSignings", "stcEvaluateRole", "stcProjectForRole"]),
  ("js/sparkSharedTransferChallenge.js", ["stspNormalizeGuesses..stspNormalizeSignings", "stspPrivateState", "stspMutate"]),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferValidSigningName", "ssjrTransferGuessLockTransition..ssjrTransferSigningLockTransition", "ssjrTransferGuessRowValid..ssjrTransferPrivateUpdateValid", "ssjrTransferPrivateReadable"]),
  ("js/sparkPrivatePairing.js", ["fsbImmutable"]),
 ]))

# ---------------------------------------------------------------- G5
JOBS.append(dict(code="G5", slug="SQUAD_MANAGEMENT_BOARD",
 title="Squad Management board engine: 11 + 4, drops, roulette removals, Special Player never on the board",
 why="""
Each manager's squad board (11 starters + 4 bench, from his own club's pool only) is built by the engine js/squadSheet.js and locked twice a season by js/squadSheetStep.js: "pre" (after Chamber Men, the board RRR shoots at) and "post" (after the Transfer War, with kept signings). One create-only document per manager per stage (`squadSheets/{sheetId}`); a phone without the documents replays the history (`sqsHistory`, `replay`, `fromDoc`).
- A player shot in this season's RRR leaves this season's boards and can never be signed again; the Special Player is never on any board; dropping to 14 by season 10 is fine when a club runs out.
- r101 (#1692 H2-01): a failed read of the shot season's locked "pre" board is TRY AGAIN (READ), never "no document".
- W8 (#1588): the rival-lock listener (`sqsWatch`) is bridged with server reads while it serves cached copies.""",
 questions=[
 """**The board is legal.** Can any normal season produce a board with fewer than 11 starters while players remain, more than 15, a duplicate player, a player from another club, the Special Player, or a player shot this season (`launch`, `refillXi`, `advance`, `join`, `leave`, `enforceBest`, `validate`)? Consider namesakes (same name, different SoFIFA id) and a club running out.""",
 """**Both phones build the same board.** Does the same history give the same board on both phones and on a fresh phone (`replay`, `fromDoc`, `boardFromDoc`, `sqsHistory`, `sqsBuild`)? Can a sort, a Set order or a missing field make a replay differ from the locked document, so the next season starts from another board?""",
 """**Locks once, never stuck.** Can a "pre" or "post" lock be written twice, never be written, or be written from the wrong season? Can `sqsRunNow` / `sqsScreen` loop on TRY AGAIN, or leave a manager on "Squad locked" for good after the rival locked (`sqsWatch` bridge)?""",
 """**Signings and shots join right.** Do kept signings join in the right place and window, and does a shot player leave this season's boards only (`shotIdOf`, `shotBar`, `excludeSpecial`, `addBar`)? Can a shot from an earlier season still block a player in a later season or the reverse?""",
 """**Rules.** Does `ssjrSquadSheetCreateValid` ever refuse a normal lock (14 players, 15 players, season 10), or accept a second?""",
 ],
 known=[
 "Squads may shrink to 14 by season 10 when a club runs out, by design.",
 "H2-01 FIXED #1692 (failed pre read is READ); FC2-01: sqsGet never throws (all fallible work inside its try), NOT A BUG.",
 "FR6-05: the same man twice in one window keeps one entry (R94-04); a man signed again while at the club keeps his first window (SQ-2-03, by design).",
 "Special Player namesakes are barred by name in the engine (`excludeSpecial`), matching the Transfer War RULE (#1689), by design.",
 "Layout, formation pictures and drag-and-drop looks are out of scope.",
 ],
 files=[
  ("js/squadSheet.js", ["specialsOf..excludeSpecial", "launch..refillXi", "benchOrReserve..repairStopgaps", "enforceBest", "shotIdOf..advance", "join", "leave", "validate", "toDoc..fromDoc", "replay..boardFromDoc"]),
  ("js/squadSheetStep.js", ["sqsGet..sqsCreate", "sqsWatch", "sqsShotPids..sqsBuild", "sqsBuildLocked..sqsBoards"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrSquadSheetCreateValid", "match /squadSheets/{sheetId}"]),
 ]))

# ---------------------------------------------------------------- G6
JOBS.append(dict(code="G6", slug="PRIME_PACK",
 title="Prime Pack: server timers, 2 tokens, 4/3/2/1 once, stage reveals, two tabs",
 why="""
Prime Pack each season: a masked player; both managers race to name him. Stage 1 shows the position and one stat, each later stage adds ONE stat and is worth one point less (4/3/2/1); stage 5 is the full reveal and takes no guess. Stage times 25/20/20/20 s, measured on the SERVER clock from the later manager's arrival + 3 s. Each manager has 2 tokens (guesses). At most ONE manager scores, and never both; nobody may score.
- One shared record `primePackRounds/season_N` (`igsRecord`, `igsArrive`, `igsLeave`, `igsApplyGuess`); points come from `namedBy` + the server `updatedAt` (`igsPointsFor`, `ssjrPackPoints`).
- **W12 (#1583):** one tap spends exactly one guess even when the answer is lost (`igsWithGuessLock`, the "landed" shortcut); #1626 retries when the connection is back. r101 (#1692 H4-02): a late wrong answer still posts "Not him." and skips only the old record.
- W8 (#1588): the round listener (`igsWatch`) is bridged with server reads every 2.5 s while it serves cached copies.""",
 questions=[
 """**Points once and right.** Can both managers score, the wrong manager score, the right guess score the wrong stage, or a guess at stage 5 count? Cover both right at the same instant, a guess sent as a stage ends, a phone clock minutes off, and the client's `igBeatAt` / `igPoints` against the Rules' `ssjrPackStagePoints` / `ssjrPackPoints`.""",
 """**Tokens.** Can a manager spend a third guess, lose a guess he never sent, or be blocked from a guess he still has (a double tap, a lost answer, the #1626 retry, a reload mid-guess)?""",
 """**Never stuck.** Can the screen freeze on a stage (no timer, no reveal), wait for good on "waiting for Daniel/Nik" to arrive, or end on one phone only? Cover a manager who arrives late, leaves and comes back (`igsLeave`, `igsArrive`), reloads mid-round, or whose listener goes silent (`igsWatch` bridge).""",
 """**Reveals in step.** Do both phones show the same stage at the same server moment, and never reveal a stat early (before its stage) or the name before the round ends (`igRevealed`, `igsStage`)?""",
 """**Result and handover.** After the round, does each phone show the same result (who scored, how many points, or nobody) and move on to the Transfer War exactly once, with the points that Season Results later adds (Season Results reads them through `igsPointsFor`; that module is outside this packet)?""",
 ],
 known=[
 "FR5-03 / PP-01: two live Prime Pack screens of the SAME manager whose guess transactions overlap can skip or forgive one WRONG guess chip (P3; Rules cap chips at 2; points stay server-bound).",
 "FR5-04: a wrong-guess answer that resolves after the rival's winning snapshot can show a stray toast over the result (P3); H4-02 (no \"Not him.\" on a late answer) FIXED #1692.",
 "FR5-x stage edges: client and Rules use the same edges (start = later arrival + 3 s; stage starts 0/27.5/49/70.5 s; Rules cuts 30.5/52/73.5 s); NOT A BUG.",
 "Points use the server clock only; stage times are fixed in the Rules fragment.",
 "Look, the card picture and stat wording are out of scope.",
 ],
 files=[
  ("js/iconGuess.js", None),
  ("js/iconGuessStep.js", ["igsRecord..igsPointsFor", "igsAsk..igsStage", "igsRunNow", "igsPlay"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrPackShape..ssjrPackPoints", "match /primePackRounds/{seasonId}"]),
 ]))

# ---------------------------------------------------------------- G7
JOBS.append(dict(code="G7", slug="CHAMBER_MEN",
 title="Chamber Men: 7 kicks turn by turn, misses on the clock, LOCK IN once, reload mid-kick",
 why="""
Chamber Men, the first step of every season: a 7-kick shootout each, turn by turn on one shared record (`chamberMenRounds/season_N`, one pick letter per kick per manager, appended only by its owner). A kick not picked in time is a MISS ('-', 14.6 s after the rival's kick; the Rules allow until +16.6 s); a tab crash or a lost 3D context is a miss too, never a re-take (Nik's choice, W6). Each goal loads one bullet into the OPPONENT's RRR gun.
3.0 and its fix rounds rebuilt the send path (FR7, FX2, FY2, FZ1-FZ4):
- `cmsSend`: a plain update raced with a transaction after 4 s; one page-level locked letter per kick (`cmsLocked`, set when a send STARTS, ends when the kick moves on or the transaction is refused for permission (late), so the clock's '-' goes next).
- The clock after sleep: a page-level time check (`cmsTimeCheck`, `cmsCheckTime`, `cmsSlept`): a return from hidden re-measures the server clock (a token refresh, no Firestore read) before the clock latches.
- W8 (#1588): the round listener (`cmsWatch`) is bridged with server reads every 2.5 s while it serves cached copies; a copy with pending writes is not live; the screen never steps back.""",
 questions=[
 """**Turn order.** Can a manager kick twice in a row, kick out of turn, lose a kick he made, or have a kick recorded he never made? Can both phones freeze ("kick 3 · waiting for Daniel" while Daniel waits for Nik)? Cover simultaneous taps, a double tap on LOCK IN, a retry after a network error, a reload or kill mid-kick, and the bridge read racing a listener delivery.""",
 """**Misses on the clock.** Is a kick not picked in time always a miss, judged the same on both phones from the shared record and the server clock? After the fix rounds, can the clock still send '-' early (sleep, a slow or failed `cmsCheckTime`, a screen opened after a check was let go) or never (stuck at 0:00)?""",
 """**LOCK IN once.** With `cmsLocked`, can the letter that lands differ from the one tapped, can a letter be locked for the wrong kick, season or Showdown, or can the lock stay after the kick moved on so the next kick sends the old letter?""",
 """**Goals = bullets.** Can the goals counted for a manager (`cmGoal`, `cmsGoal`, `cmsCylinders`) differ between the two phones, between a reload and before it, or from the shared record, so the RRR gun gets the wrong bullet count?""",
 """**Rules.** Do `ssjrChamberCreateValid` / `ssjrChamberUpdateValid` refuse any normal kick (the 7th kick, a '-' at the edge, the coordinator's first kick), or accept a second letter for one kick?""",
 ],
 known=[
 "A crash or lost 3D context is a missed kick, by design (W6); no grace re-take.",
 "FR7-01..04, FX2-01..03, FY2-01..03, FZ1-01..04, FZ2-01..04, FZ3-01 FIXED (#1673, #1683, #1685).",
 "Listed P3, after 3.0 (do not report again): OR-1 (a failed '-' shows the side pressed), OR-2 (a failed LOCK IN keeps the side locked for the kick), OR-4 (refused for write authority: '-' retried every 1.5 s), OR-5 (a check let go after 15 s that then lands), FZ4-01 (a failed return check counts as checked), FZ4-02 (listener attaches only when the module loads).",
 "FR7-cc1: rivalryId is a fresh random capability per Showdown, so rounds never repeat across Showdowns (NOT A BUG).",
 "Look, camera, kits and animation are out of scope.",
 ],
 files=[
  ("js/chamberMen.js", None),
  ("js/chamberMenStep.js", ["cmsKept..cmsApplies", "cmsSend..cmsWatch", "cmsCylinders", "cmsGoal", "cmsRun..cmsAskRetry", "/let cmsLocked|const cmsLocked|cmsLocked=/ .. cmsPlay"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrChamberShape..ssjrChamberUpdateValid", "match /chamberMenRounds/{seasonId}"]),
 ]))

# ---------------------------------------------------------------- G8
JOBS.append(dict(code="G8", slug="ROSTER_RUSSIAN_ROULETTE",
 title="Roster Russian Roulette: bullets = goals, one pull a season, 7-hole spin, fresh-phone replay",
 why="""
Roster Russian Roulette (RRR), after Chamber Men each season: each manager's "pre" board (XI and subs 1-4) is loaded into a 7-hole cylinder; the OPPONENT's Chamber Men goals are the bullets. ONE trigger pull per season; the cylinder lands uniformly at random on 7 holes, seeded from rivalry id + season + role + the chamber results, so a fresh phone replays the same pull with the same outcome. A shot player is out for that season's boards and can never be signed in the Transfer War.
- The roulette's last tap writes the manager's spin mark (`pstcMarkSpun`, `stspMarkSpun`), which a fresh phone uses (`pstcOwnSpinSaved`) to skip Chamber Men, the pre-squad step and RRR (W2).
- `rrsRunBeforeTransfers` runs the step; `rrsVersionStop` stops on a version mismatch; `rrsListen` waits on the rival's mark; `rrForSeason` replays every earlier season.
- Without WebGL the roulette shows its no-3D path.""",
 questions=[
 """**Bullets = goals.** Can the gun get a different number of bullets than the opponent's goals (counted twice after a reload, missed on a fresh phone, taken from the wrong season or the wrong role)? Is the 7-hole layout the same on both phones?""",
 """**One pull.** Can a manager pull twice in a season (reload, two tabs, retry, fresh phone), never get to pull, or see the result change after a reload? Can the spin mark be written before the result is fixed, so a fresh phone skips a pull that never happened, or never be written, so the next step never opens?""",
 """**Who is shot.** Can the shot player be the wrong one (namesakes, the Special Player, a player already gone, a bench player outside subs 1-4), stay on a later board, or the shot be applied in the wrong season (`rrReplace`, `rrSavedHit`, `rrOutcome`, `rrForSeason`)?""",
 """**Never stuck.** Can `rrsRun` / `rrsListen` leave a phone waiting for good on the rival's spin, loop on TRY AGAIN (`rrsReadError`), or stop on a version mismatch in normal play (both phones on this build)?""",
 """**Rules.** Do `ssjrTransferSpinCreate` / `ssjrTransferSpinUpdate` / `ssjrTransferRouletteRecordCreate` refuse any normal spin or record, or accept a second?""",
 ],
 known=[
 "FR2-04: the pull is seeded, so a fresh phone replays the same pull with the same outcome (P3, by design).",
 "FR7-cc2: `rrTurn` draws uniform on 7; \"never back to the start hole\" is the animation rule (whole turns plus the true angle), NOT A BUG.",
 "FR6-03 (bare spin mark) FIXED #1676.",
 "Without WebGL the roulette shows its no-3D path; a lost context hands over to the result card (by design).",
 "Look, camera and animation are out of scope.",
 ],
 files=[
  ("js/rosterRoulette.js", ["rrBoard", "rrStream..rrTurn", "rrReplace", "rrSpecial..rrForSeason"]),
  ("js/rosterRouletteStep.js", ["rrsDecide", "rrsReadError", "rrsListen", "rrsResult", "rrsVersionStop..rrsRunBeforeTransfers"]),
  ("js/productionSharedTransferChallenge.js", ["pstcRouletteServices..pstcRememberOutcome", "line:/function pstcOwnSpinSaved/", "pstcMarkSpun"]),
  ("js/sparkSharedTransferChallenge.js", ["stspSpinEntries", "stspMarkSpun..stspReadRouletteSeason"]),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferSpinShape..ssjrTransferRouletteRecordCreate"]),
 ]))

# ---------------------------------------------------------------- G9
JOBS.append(dict(code="G9", slug="LEAGUE_ROULETTE_BALL_GAME",
 title="League Roulette and Ball Game: order, both phones see the same result, reload mid-reveal",
 why="""
Showdown setup, once per Showdown, from one shared ledger (`sharedSetup/authoritative`, js/sharedShowdownSetup.js):
- **League Roulette:** the league is decided by the shared setup (Daniel's first ball commits the league); four balls drop turn by turn, each written by the manager whose turn it is (the ledger's `drops`). js/leagueRouletteStep.js only shows it: a ball the ledger gained while the screen is up rolls; a ball dropped before the screen opened (reload, late join, back from Home) shows at once and never rolls again. The Reus Gate holds Select League until the board's first frame; no WebGL opens the plain wheel.
- **Ball Game (club assignment):** each manager's club is drawn from the ledger (`boundIndex`, `boundDraw`, a seed both phones share); js/clubDrawStep.js shows the draw, js/productionSharedShowdownPresentation.js drives the screens (`ssjpRenderLeague`, `ssjpRenderDraw`, `ssjpDecideDraw`, `ssjpDecideControl`) and opens Career Start.
- Writes go through js/productionSharedShowdownSetup.js (`mutateNow`, `stepAlreadyShown`) and js/sparkSharedShowdownSetup.js (`mutate`, `drop`).""",
 questions=[
 """**Same result on both phones.** Can the two phones show a different league, a different club for a manager, or a ball count that differs from the ledger (`lrsSync`, `lrsCatchUp`, `cdsStoredStops`, `cdsSync`, `boundDraw`)? Can a reload mid-reveal show a different club than the one already revealed?""",
 """**Order and turns.** Can a ball be dropped out of turn, twice, or by the wrong manager; can the Ball Game open before the league is committed, or Career Start before both clubs are dealt? Cover a double tap, both phones tapping at once, and a stale ledger copy (`stepAlreadyShown`, `ssjpDecideControl`, the Rules' drops checks).""",
 """**Never stuck.** Can a phone sit on Select League, the roulette or the Ball Game for good: the Reus Gate holding past its cap (`lrsHolding`, `lrsArm`, `BUILD_CAP_MS`), a ball the ledger has that never shows, a draw waiting on the rival who already acted (`ssjpWatchWait`), or `ssjpAutoForwardToClubs` / `ssjpMaybeAutoOpenCareerStart` never firing?""",
 """**Reload and late join.** A phone reloaded or joined late at each point (balls 0-4, mid-draw, after the draw, on Career Start): does it land on the right screen with the right state, without replaying a roll as new or re-asking for a tap already made?""",
 """**Rules.** Do the shared-setup Rules refuse a normal drop, draw or season-length commit, or accept one out of turn?""",
 ],
 known=[
 "FR4-02 (Career Start panel left open in the hidden Club screen after END SHOWDOWN) FIXED #1674.",
 "#1670 (League Roulette cover) is merged; League Roulette has no Firestore read, write or listener of its own (by design).",
 "Without WebGL the screen opens on the plain wheel and the text steps (by design).",
 "Look, camera, the 3D bowl and animation timing are out of scope; only a wrong, missing or out-of-order result counts.",
 ],
 files=[
  ("js/leagueRouletteStep.js", ["lrsFreshSync..lrsTeardown", "lrsArm..lrsEnsure", "lrsWatchContext..lrsOn"]),
  ("js/clubDrawStep.js", ["cdsStoredStops", "cdsPending", "cdsPrepare..cdsSync"]),
  ("js/productionSharedShowdownPresentation.js", ["ssjpRenderLeague", "ssjpRouletteSync..ssjpMaybeAutoOpenCareerStart", "ssjpRenderDraw", "ssjpDecideDraw..ssjpWatchWait", "ssjpDecideControl", "ssjpHandleControlClickNow..ssjpHandleControlClick"]),
  ("js/productionSharedShowdownSetup.js", ["refreshNow", "stepAlreadyShown..mutateNow"]),
  ("js/sharedShowdownSetup.js", ["boundIndex..boundDraw", "apply"]),
  ("firestore.shared-setup-production.fragment.rules", ["ssjrTransitionShapeValid..ssjrValidUpdateLedger", "match /sharedSetup/authoritative"]),
 ]))

# ---------------------------------------------------------------- G10
JOBS.append(dict(code="G10", slug="PAIRING_JOIN_SIGN_IN",
 title="Pairing, JOIN, sign-in/out and Remote Joining: one join, the right pair, never stuck",
 why="""
How the two phones find each other:
- **Permanent pairing:** Daniel's phone shows a code, Nik taps JOIN on Home (Home auto-JOIN polls every 20 s for at most 10 minutes); UNPAIR in Settings. Each account keeps a partner record and a pair link (js/persistentNikDanielPair.js).
- **A new Showdown:** Daniel taps START; Nik joins from the JOIN note (`pairWriteJoinNote`, `pairWatchJoinNote`). Remote Joining (js/sparkRemoteJoining.js) hosts and joins the private play session (`sessionOffers/current`, `sessions/{s}`) on a server-measured clock.
- **Waits:** Daniel's code wait, Nik's offer wait and Daniel's session wait wake from one wait listener; the timed checks stand down only while that listener is healthy and the last settled check is under 30 s old (#1620; FX4/FY3 fixes on the last look and the wake stamp).
- **JOIN with the network cut (#1591):** the same START tap is resent ONCE when the network is back, only for the Showdown the tap named.
- **Sign-in (W4, #1599):** the Firebase SDK's remembered persistence, set before any popup, failing closed; SIGN OUT in Settings > ACCOUNT drops the user and the live-game resume marker.""",
 questions=[
 """**One join, the right pair.** Can a JOIN land twice, never land, or leave the two phones disagreeing (one paired and one not, joined to different Showdowns, Nik joined but Daniel still WAITING) after a double tap, the #1591 resend racing Nik's tap or the 20 s auto-JOIN, Daniel's reload as Nik joins, the code expiring at the same instant, or one phone offline?""",
 """**Waits end, never early, never never.** Can Daniel's code wait, Nik's offer wait or Daniel's session wait stop for good after the other side's move landed, or read without end (give reads per minute)? Trace `pairSyncWaitingPoll`, `pairWaitingPollTick`, `srjWatchForJoin`, `srjCheckForOffer`, `srjResumeWait` and the stand-down.""",
 """**Sessions.** Can the play session be ended under a live game (`srjEndHeldSession`, `srjCloseSession`, `srjRevokeSession`), left pending so every write is refused, or taken over by a stale offer? Is the session clock (`srjMeasureClock`, `srjServerNow`) used so a skewed phone still joins?""",
 """**Sign-in, SIGN OUT, UNPAIR.** Can a phone open signed in as the wrong manager, keep the old manager after SIGN OUT then sign-in as the other on the same device, or loop on Home with an expired 4-hour session and a remembered user? Can UNPAIR on one phone leave the other stuck (tile, JOIN note, waits, resume marker), or a leftover pairing block the next START?""",
 """**Rules.** Does the persistent-pair Rules fragment refuse a normal JOIN, join note, partner record, resent JOIN or UNPAIR?""",
 ],
 known=[
 "FR3-01, FR3-02, FR3-03 FIXED #1678; FX4-02(a), FX4-03 (pair) FIXED #1684.",
 "Listed P3, after launch (do not report again): FR3-01b (hidden last-look cap counts from the start of the wait), FR3-05 (a tab kill between the first redeem and Nik's record write: PAIR AGAIN heals), FR3-06 (no SIGN OUT until online after an offline start), FR3-07 (rivalry.createdAt on the device clock), FY3-01 (first copy after a forgotten kept copy does not wake), FY3-02 (off-screen cap spends the look with no redraw), FX4-03 Remote Joining (a wake during a busy check recovers at the 30 s backstop), H3-03 (Home not held for the pair read on a boot without a live flag).",
 "FR3-04 and FR3-08: NOT A BUG (the tap's resend holds its note; pair-link-retry is unreachable).",
 "Home auto-JOIN polls every 20 s for at most 10 minutes; only Daniel starts a Showdown; anyone holding an unlocked, signed-in device plays as that manager (by design).",
 "iPhone Safari may clear the remembered sign-in after about a week unless the game is on the Home Screen (release note).",
 ],
 files=[
  ("js/persistentNikDanielPair.js", ["pairSyncWaitingPoll..pairWaitingPollTick", "pairJoinPairing", "pairWriteJoinNote", "pairReadJoinNote", "pairWatchJoinNote", "pairUnpair"]),
  ("js/sparkRemoteJoining.js", ["srjMeasureClock..srjServerNow", "srjEndHeldSession", "srjAttemptPending..srjCheckForJoinOnce", "srjJoinSession", "srjCloseSession", "srjOfferWake", "srjCheckForOffer..srjResumeWait"]),
  ("js/onlinePlayerIdentity.js", ["watchAccountSignOut..signInOnlineIdentity", "fireJoinTapResend", "openCanonicalStart"]),
  ("firestore.persistent-pair-production.fragment.rules", ["match /accounts/{accountId}/partner/{partnerId}", "match /accounts/{accountId}/partnerInbox/{noteId}"]),
 ]))

# ---------------------------------------------------------------- G11
JOBS.append(dict(code="G11", slug="RESUME_RELOAD_SWAPPED_PHONE",
 title="Resume, reload and a swapped phone at each step: journey entry, reconnect, tap memory",
 why="""
A phone that reloads, dies, goes offline or is replaced must resume from the shared record:
- **Journey entry (js/productionSharedJourneyEntry.js):** on START, CONTINUE CAREER or a reload it reads the shared progression and lands on the step the record says (`resumeAcceptedSeason`, `seasonResultsRoute`, `afterSeasonResults`, `enterAfterResume`, `enterFailed`); a failed read always fails into a retryable entry (#1671); a finished Showdown opens the Champion (`showdownClosedNow`, #1682). F8 (#1658): a resume that lands after the player tapped away from Home is held (`noteInput`, `land`, `landDeferred`) and runs the next time Home shows. r101 (#1692 H3-05): those times are on a steady clock (`jeNow`).
- **Reconnect (js/productionSharedJourneyReconnect.js):** offline holds, recovery returns, the session's write authority (`pjrOfflineHold`, `pjrRefreshNow`, `pjrArmRecoveryReturn`).
- **Tap memory (js/sharedTapMemory.js, W3):** I STARTED AT, LOCK MY GUESSES / signings, CONFIRM MY RESULT, LOCK & CONFIRM SEASON and CONFIRM SEASON are noted before they are sent; a tab killed before the answer resends the same tap ONCE after its own read, only while the record still shows the step open for this manager. Never handed out on the page that made the tap; expires after 4 hours; dropped in the next season or a closed Showdown.
- **W2 fresh device (#1590):** a manager signing in on another device mid-season lands on the step the record says; his own spin mark means Chamber Men, the pre-squad step and RRR are done; his locked guesses and signings count as seen.""",
 questions=[
 """**Wrong step after a reload or swap.** Reload or swap a phone at each step (Chamber Men, RRR, Squad, Prime Pack, each Transfer War phase, Season Results before/after publish, between the two CONFIRMs, after CONTINUE). Can the page land on an earlier step (replay a finished one), a later step (skip one still owed), Career Start of a live Showdown, or another Showdown's step?""",
 """**A tap twice or never.** Through `sharedTapMemory.js` (`note`, `takeForResend`, `moveOn`) and the resend paths: can a noted tap land twice (reload loop, two tabs, the resend racing his manual tap or the rival's move), land in the wrong season, role or Showdown, or never land while the record still shows the step open? Can a stale note block a later edit or tap?""",
 """**Held landing (F8).** Can `landDeferred` strand the player: a held landing that never runs, runs on an unrelated later Home visit (another Showdown, after UNPAIR or END), or overrides a newer entry? Can it hold back Season Results or the Champion for good?""",
 """**Offline and reconnect.** Going offline and back at each step: can `pjrOfflineHold` / `pjrRefreshNow` leave a CONNECTION REQUIRED or recovery screen up after the network is back, drop the write authority of a live session, or send the player Home mid-step?""",
 """**Entry never sticks.** Can START / CONTINUE CAREER sit on CHECKING... or GET READY for good while the record is readable, or open GET READY "Check your internet" on a finished or ended Showdown (`enterFailed`, `leaveIfEnded`, `autoOpenAfterLoad`, `startStartupResume`)?""",
 ],
 known=[
 "FR2-01 FIXED #1671; FX1-02 FIXED #1682; H3-05 FIXED #1692 (steady clock); H1-02 FIXED #1692.",
 "FR2-02, FR2-03, FR2-06, FX1-01: NOT A BUG. FR2-04 (seeded RRR replay) and FR2-05 (leftover shell after a DELETED fresh-device read) are P3, listed.",
 "FY1-01 (one healing GET READY when a land step throws on a just-closed rivalry) and FY1-02 (a failed START awaits one Terminal Close refresh before GET READY): P3, listed.",
 "H3-03 (Home not held for the pair read on a boot without a live flag) and H3-04 (Champion noted as shown when navigateTo failed after a CLOSED read): P3, NOT FIXED, listed.",
 "FC2-02: a device opened once early and not again until later seasons holds the last finished season's review until one CONTINUE (P3).",
 "CONTINUE is page-only; the Transfer War verdicts show once on a new phone (W2); offline before a tap shows CONNECTION REQUIRED (no offline queue), all by design.",
 "Kept apart from the tap memory, by design: the Champion due note `cms.championPending.v1` and Terminal Close's in-page intent resend.",
 ],
 files=[
  ("js/sharedTapMemory.js", None),
  ("js/productionSharedJourneyEntry.js", ["seasonResultsRoute..afterSeasonResults", "showdownClosedNow", "followClose..leaveIfEnded", "noteInput..openSharedExperience", "autoOpenAfterLoad", "startStartupResume"]),
  ("js/productionSharedJourneyReconnect.js", ["pjrArmRecoveryReturn..pjrOpenRecovery", "pjrOfflineHold..pjrRefresh"]),
  ("js/productionSharedMultiSeasonProgression.js", ["pmspResumeFromAuthority..pmspReleaseHeldSeason"]),
  ("js/productionSharedTransferChallenge.js", ["pstcWitnessSet..pstcMarkWitness", "line:/function pstcOwnSpinSaved/"]),
 ]))

# ---------------------------------------------------------------- G12
JOBS.append(dict(code="G12", slug="END_OF_SHOWDOWN",
 title="End of a Showdown: Terminal Close once, Sacked end, Final Winner shown, History and career at once",
 why="""
How a Showdown ends:
- **Terminal Close** runs once after the last season's commit is ACKNOWLEDGED (or after a season with a Sacked tick): it finalizes the rivalry, scores and close record (js/sparkTerminalClose.js `stcFinalize`), and both phones show Final Winner / Showdown Champion (Golden Showdown first when a manager has 150 over 10 seasons). Equal points are a DRAW. r101 (#1692 H4-01): a retry refused for its session (TERMINAL_CLOSE_SESSION_NOT_ACTIVE) is bound once to the live session with the same final facts (`ptcRebindToLiveSession`).
- **END SHOWDOWN** (either manager, any time) ends it early: both phones go Home with a notice (`ptcLeaveEndedShowdown`); it never counts.
- **Sacked:** either manager's tick ends the Showdown after that season; points so far decide.
- **Final Winner (js/seasonFinalV10.js):** `finalFrame`, `closedHistoryBound`, `sfClosedHistory` and its retries (`sfRetryClosedHistory`, on `online` / `visibilitychange` only, no timer; r101: `sfSteadyNow`).
- **History at once:** a finished Showdown must count at once in History, Standings CAREER and career totals on both phones (js/productionSharedHistoryConvergence.js).""",
 questions=[
 """**Close once, never zero.** Can Terminal Close run twice (two phones, two tabs, the automatic close racing a reload, `ptcRetry` with the H4-01 rebind), never run (stuck on the last season's review or WAITING for good), or finalize before both acknowledgements of the last (or Sacked) season?""",
 """**The right result.** Can the two phones name a different winner, a winner where points are equal (DRAW), wrong totals, or a wrong Golden / perfect-season call? Check Sacked in season 1, a middle season and the last season, by either manager or both, and that points stop at the Sacked season.""",
 """**Final Winner shown and kept.** Can Final Winner / Champion / Golden fail to appear when due, stay "unavailable" or "partial" for good, flash past, or be replaced by Home, the dashboard or Season 1 without the player's tap?""",
 """**END SHOWDOWN races.** END SHOWDOWN at the same instant as the rival's last CONFIRM, during the close, or on an offline phone: can a Showdown end up both ended-early and finished, count in History when ended early, or leave one phone in the game and one on Home?""",
 """**History and career at once.** After a normal close, can History, Standings CAREER or career totals miss the just-finished Showdown for longer than one refresh, count it twice, or show "Could not bring History up to date" while the read would succeed (`phcAckHeld`, `phcCachedTerminal`, `phcRefreshNow`, `sparkSharedHistoryConvergence`)?""",
 ],
 known=[
 "FR4-01..04 FIXED #1674; H4-01 FIXED #1692 (rebind); H4-04 FIXED #1692 (sfSteadyNow).",
 "FC1-01: the trophy read's retry timer can fire under 1 ms early (fractional setTimeout); it re-arms a 0 ms timer, no extra read (P3; Math.ceil in the r101 follow-up).",
 "FR4-01 own case and FX4-01: retries ride only on `online` / visible events, no read on a timer (r83 design); NOT A BUG.",
 "H4-03: the automatic close dropped while busy re-arms on the next check; worst case \"Saving...\" for up to 15 s (P3, self-heals).",
 "H3-04: the Champion noted as shown when navigateTo failed after a CLOSED read (P3, listed).",
 "END SHOWDOWN by the partner takes both phones Home with a notice; ended-early Showdowns never count anywhere (by design).",
 "Turning Points is read-only text on Final Winner; its wording is out of scope unless it states something that did not happen.",
 "A phone swapped right after the last CONFIRM opens the Champion only within 10 minutes of the close (F3, by design).",
 ],
 files=[
  ("js/productionSharedTerminalClose.js", ["ptcScheduleAutomaticClose", "ptcPublish..ptcLeaveEndedShowdown", "ptcRefreshNow", "ptcAccepted..ptcRetry", "ptcWake"]),
  ("js/sparkTerminalClose.js", ["stcScoreResult..stcCommitScores", "stcFinalize"]),
  ("js/productionSharedMultiSeasonProgression.js", ["pmspFinalSeason..pmspSackedNames", "pmspTerminalWitnessed", "pmspMarkChampionDue"]),
  ("js/seasonFinalV10.js", ["closedHistoryBound..finalFrame", "sfClosedHistory..sfRetryClosedHistory"]),
  ("js/productionSharedHistoryConvergence.js", ["phcAckHeld", "phcCachedTerminal..phcProviderOptions", "phcRefreshNow..phcFastPollDue"]),
  ("js/sparkSharedHistoryConvergence.js", None),
 ]))

# ================================================================ G13-G20 (lead 2026-12-01 23:28 UTC, Nik: more
# simultaneous hunts, bounded like the Playground jobs but meaningful). Pinned at gameplay/r101 81116952 where no
# #1694 file is cut, or where the cut is byte-identical before and after #1694 (checked by building at both).
FC1694 = "PR #1694 (FC follow-up, not yet merged) fixes exactly these, so they are KNOWN: FC1-01 trophy retry delay rounding, FC2-02 stale \"continued into\" note opening an old season's review, FC3-01 browsing restarting the results wait's fast 15 s window, FC3-02 the old-page reload test sampled only every 15 s, FC3-03 Date.now() in the results/commit wait checks."

# ---------------------------------------------------------------- G13
JOBS.append(dict(code="G13", slug="CAREER_START_NEW_SHOWDOWN",
 title="New Showdown and Career Start: only Daniel starts, 1/3/5/10, both phones enter season 1",
 why="""
How a Showdown begins:
- **START (Daniel only):** Daniel taps START on Home and picks 1, 3, 5 or 10 seasons; a leftover ended Showdown is closed first (`closeEndedThenNew`); Nik joins from the JOIN note (`followStartDecision`, `startShared`, `provisionJoinerShell`). The season count is committed once in the shared setup (`ssjpCommitPreparedSeasonLength`).
- **Setup:** League Roulette and Ball Game (hunted in G9), then **Career Start**: each manager taps I STARTED AT (his own acknowledgement in `careerStart`), Daniel's and Nik's in any order; when both are in, Career Start is READY and season 1 opens (Special Player first, then Chamber Men) through `pcstOpenTransferChallenge`.
- **Tap memory (W3):** I STARTED AT is noted before it is sent and resent ONCE after a reload while the record shows it open (`pcstTapResend`); `pcstAcknowledge` re-reads Career Start and stops if it is already READY or acknowledged before any write.
- **Fixes in this area:** #1614 a stale LIVE tile never opens a new Showdown's setup; #1662 CONTINUE CAREER shows CHECKING... while its entry runs; FR3-02 (#1678) CONTINUE CAREER keeps the stay-on-Home guard; FR4-03 (#1674) START after a rival's END closes the DELETED Showdown first.""",
 questions=[
 """**Only Daniel starts, once.** Can Nik's phone ever start a Showdown or pick the season count, can two Showdowns start (Daniel double-taps START, START on two of his devices, START racing a reload), or can the count stored differ from the one Daniel picked or between the phones?""",
 """**Both phones enter.** After Daniel starts, can Nik's phone fail to enter (JOIN note never seen, `provisionJoinerShell` refusing a clean phone, a leftover shell from an ended Showdown), enter the OLD Showdown, or enter before the setup exists? Can Daniel sit on the waiting screen (`openWaiting`) for good after Nik entered?""",
 """**Career Start once and in step.** Can I STARTED AT land twice, never land, or land for the wrong manager or Showdown (double tap, W3 resend racing a manual tap, two tabs)? Can one phone open season 1 while the other stays on Career Start for good (`pcstRefresh`, `pcstTick`, the waiting read), or can season 1 open before both acknowledged?""",
 """**First-season entry.** From READY, does each phone open season 1's first step exactly once (`pcstOpenTransferChallenge`, `pcstSpecialPlayerFirst`) and never skip to the dashboard, Transfer War or season 2? What does a phone reloaded on Career Start, after one acknowledgement or after both, land on?""",
 """**Rules.** Do the career-start Rules refuse a normal acknowledgement (either order, a resend of the same operation), or accept one before the setup is confirmed?""",
 ],
 known=[
 "Only Daniel starts a Showdown and picks the season count (1/3/5/10); Nik joins (by design).",
 "FR2-06: `pcstAcknowledge` re-reads Career Start and stops if already READY or acknowledged before any write; a stale captured result costs at most one extra read (NOT A BUG).",
 "FR4-02 (Career Start panel left open in the hidden Club screen) and FR4-03 (START refused DELETED) FIXED #1674; FR3-02 FIXED #1678.",
 "FR2-01: a failed progression read fails into the retryable entry, never Career Start of a live Showdown (FIXED #1671).",
 "League Roulette and Ball Game are hunted in G9; pairing and JOIN mechanics in G10.",
 ],
 files=[
  ("js/productionSharedJourneyEntry.js", ["provisionJoinerShell", "openWaiting", "closeEndedThenNew", "followStartDecision..startShared"]),
  ("js/productionSharedShowdownPresentation.js", ["ssjpRenderSeasonControls..ssjpRenderConfirmButton", "ssjpCommitPreparedSeasonLength..ssjpOpenCareerStart"]),
  ("js/productionSharedCareerStart.js", ["pcstRefresh", "pcstTapResend..pcstErrorText", "pcstSpecialPlayerFirst..pcstOpenPanelNow", "pcstTick..pcstInstall"]),
  ("js/sharedCareerStart.js", None),
  ("js/sparkSharedCareerStart.js", ["scspStateFromLedger..scspAcknowledge"]),
  ("firestore.career-start-production.fragment.rules", None),
 ]))

# ---------------------------------------------------------------- G14
JOBS.append(dict(code="G14", slug="SACKED_AND_END_SHOWDOWN_MID_STEP",
 title="END SHOWDOWN and Sacked fired in the middle of a step: both phones leave cleanly, nothing counts twice",
 why="""
Two ways a Showdown ends before its last season:
- **END SHOWDOWN** (either manager, Settings, any time): `pairAbandonCurrentShowdown` marks the rivalry DELETED. The rival's phone sees it through Terminal Close (`ptcRefreshNow`, `ptcLeaveEndedShowdown`): both phones go Home with a notice, and an ended-early Showdown never counts. Every step screen has its own `end()` (E1, 2.4.0): Chamber Men (`cmsEnd`), Prime Pack (`igsEnd`), RRR (`rrsEnd`), the squad board (`sqsEnd`) take their stage down when the partner ends the Showdown; #1603: a phone under CONTINUE goes Home, never back to Career Start. `pairOnShowdownDeleted` / `pairHeldIfEnded` keep the pair from offering the ended Showdown again.
- **Sacked:** a published Sacked tick ends the Showdown after that season: Terminal Close finalizes with points so far (`stcFinalize`, the Rules' `ssjrTerminalSackedMatches`).
This packet hunts the moment of ending: END fired while the OTHER phone is mid-kick, mid-Prime Pack, in the Transfer War, on Season Results, during the commit or the close; and the Sacked season's close.""",
 questions=[
 """**Both phones leave.** END SHOWDOWN on one phone while the other is in each step (Chamber Men mid-kick, RRR mid-spin, the squad board, Prime Pack mid-stage, Transfer War window or LOCK, Season Results, the commit wait): does the other phone always reach Home with the notice, without a reload? Can a step's `end()` miss, leave its stage, a timer, a listener or a loading cover up, or keep sending (a queued kick, a guess, a lock)?""",
 """**Ended means ended.** Can an ended Showdown be resumed, counted in History or career totals, offered again by the pair (JOIN note, LIVE tile, CONTINUE CAREER), or reopen at Career Start (#1603)? Can a write that was in flight when END landed still change the shared record, or be retried by tap memory after END?""",
 """**END racing the end.** END at the same instant as the rival's last CONFIRM or the automatic Terminal Close, or END on an offline phone: can a Showdown end up both DELETED and CLOSED, leave one phone on the Champion and one on Home, or block the next START?""",
 """**Sacked season close.** With a Sacked tick in season 1, a middle season or the last season, by either manager or both: does the close run once, after both acknowledgements of THAT season, with points stopping there, and no next season opening on either phone (CONTINUE, `pstcShowdownComplete`)?""",
 """**Rules.** Do the Rules refuse a normal END (`pairAbandonCurrentShowdown`'s writes) or a normal Sacked close, or accept a close of an already DELETED rivalry?""",
 ],
 known=[
 "END SHOWDOWN by the partner takes both phones Home with a notice; ended-early Showdowns never count anywhere (by design).",
 "FR4-02, FR4-03, FR4-04 FIXED #1674; #1603 (under CONTINUE goes Home) is in; H4-01 (close rebound to the live session) FIXED #1692.",
 "FR4-02 side note: a step stage ended over a visible Home shows no notice (P3, listed).",
 "FX4: Nik's CONTINUE after Daniel's END joins the note in one tap, or stays on Home with no note yet (NOT A BUG).",
 "FZ2-02: the Chamber Men locked letter is keyed by the Showdown and cleared by the W5 reset (FIXED #1685).",
 "Sacked: either manager's tick ends the Showdown after that season, points so far decide (by design); the Sacked tick on the Season Results form is hunted in G1.",
 ],
 files=[
  ("js/persistentNikDanielPair.js", ["pairAbandonCurrentShowdown", "pairHeldIfEnded..pairOnShowdownDeleted"]),
  ("js/productionSharedTerminalClose.js", ["ptcPublish..ptcLeaveEndedShowdown", "ptcRefreshNow", "ptcClosedByRival", "ptcWake"]),
  ("js/productionSharedJourneyEntry.js", ["closeEndedThenNew", "followClose..leaveIfEnded"]),
  ("js/chamberMenStep.js", ["cmsEnded", "cmsEnd"]),
  ("js/iconGuessStep.js", ["igsEnded", "igsEnd"]),
  ("js/rosterRouletteStep.js", ["rrsEnded", "rrsEnd"]),
  ("js/squadSheetStep.js", ["sqsEnd"]),
  ("js/productionSharedTransferChallenge.js", ["pstcShowdownComplete"]),
  ("js/sparkTerminalClose.js", ["stcFinalize"]),
  ("firestore.terminal-close-production.fragment.rules", ["ssjrTerminalSackedMatches", "ssjrTerminalValidCloseUpdate..ssjrTerminalValidRivalryUpdate"]),
 ]))

# ---------------------------------------------------------------- G15
JOBS.append(dict(code="G15", slug="STANDINGS_HISTORY_CAREER",
 title="Standings, History and career screens: the shared record's numbers, newest first, Arsenal v Burnley unchanged",
 why="""
After a Showdown finishes, its numbers show on History (Rivalry Legacy), Standings CAREER, the career statistics and the trophy room, on both phones:
- Finished Showdowns are found and read from the shared record (js/sparkCompletedShowdownReader.js `csrRead`, the acknowledged commits `csrAcknowledgedCommit`), loaded per account (js/sparkClosedShowdownCareerLoader.js `cclRead`, `cclLoad`), kept in a per-device summary store (js/careerSummaryStore.js), and added up by js/sharedCareerAnalytics.js (`buildCareerModel`, `accumulate`, `bestRecord`, `trophyRoom`); the career screens draw the model (js/careerScreenSeam.js, js/careerScreensV10.js, js/rivalryLegacyV10.js).
- Only finished Showdowns count (from r79 on); ended-early, never-joined and pre-r79 ones stay hidden. The one finished Arsenal v Burnley Showdown must keep exactly its numbers. History opens on the newest Showdown, and moving through hundreds must be fast.
- A read that fails gives "partial" ("Showing X of Y"), never a wrong total; it is not cached for the page and is read again next time.
- No tiebreak anywhere: equal points are a DRAW; Europa League +3 only without Champions League.""",
 questions=[
 """**The right numbers.** Can any career screen show a total, a season row, a trophy count, a best record or a head-to-head that differs from the shared record (acknowledged commits): Europa League and Champions League both counted, Prime Pack points missing or doubled, a Sacked Showdown's later seasons counted, a DRAW shown as a win (`bestRecord`, sorting)? Do both phones show the same numbers?""",
 """**Counted once.** Can a finished Showdown be missing, counted twice (two loaders, the summary store and a fresh read, the same rivalry under two ids), or can an ended-early, never-joined or pre-r79 Showdown be counted (`csrNeverStarted`, `verified`, `uniqueEntries`)? Is the Arsenal v Burnley Showdown read the same way as the others and kept exactly?""",
 """**Order and speed.** Does History open on the newest Showdown on both phones, with a stable order (equal finish times, a summary from another device)? Can a career screen read every Showdown again on every open (give reads per open with N finished Showdowns)?""",
 """**Failures stay honest.** Can a failed or partial read be cached and shown as final, show a total built from fewer Showdowns without saying "Showing X of Y", or leave a screen on loading for good (`cclLoad`, `rlLoadCareerModelOnce`, `v10LoadOnline`)?""",
 """**Just finished.** Right after a close, can the just-finished Showdown show on one phone's History but not the other's, or show with partial numbers that never update?""",
 ],
 known=[
 "FR5-05: a transport failure gives `unavailable`, not cached; the model is `partial` and the screen says \"Showing X of Y\" (by design).",
 "Showdowns finished before r79, ended early or never joined stay out of career totals and History (by design).",
 "FR5-01: js/scoring.js runs only on the local path; shared screens read the authoritative projection (NOT A BUG). FR5-x teamCount: NOT A BUG.",
 "History convergence right after the close and the Final Winner screen are hunted in G12.",
 "Look and layout of the career screens are out of scope.",
 ],
 files=[
  ("js/sharedCareerAnalytics.js", None),
  ("js/sparkCompletedShowdownReader.js", ["csrNeverStarted", "csrAcknowledgedCommit", "csrRead"]),
  ("js/sparkClosedShowdownCareerLoader.js", ["cclRead..cclLoad"]),
  ("js/careerSummaryStore.js", ["cssLocalFor..cssPutLocal", "cssLoad..cssSave"]),
  ("js/careerScreenSeam.js", ["endedEarlyText", "goldenShowdownPoints..goldenShowdownCounts", "csModelValid", "careerScreenView"]),
  ("js/rivalryLegacyV10.js", ["historyFrame", "rlLoadCareerModelOnce"]),
  ("js/careerScreensV10.js", ["v10CareerStatistics..toV10Frame", "v10LoadOnline"]),
 ]))

# ---------------------------------------------------------------- G16
JOBS.append(dict(code="G16", slug="TWO_TABS_TWO_DEVICES",
 title="Two tabs of one manager, or one manager on two devices: every tap and lock still lands once",
 why="""
A manager may have the game open twice: two tabs of one browser (they share localStorage, not sessionStorage), or two devices signed in as him (they share only the Firestore record). The game must still land every tap once, never let one copy undo the other, and keep both on the step the shared record says.
- **Tap memory (js/sharedTapMemory.js, W3):** notes live in localStorage, so a second tab sees the first tab's notes; a note is never handed out on the page that made the tap (`takeForResend`), expires after 4 hours, and is dropped in the next season or a closed Showdown.
- **Local saves:** the shell and drafts are in localStorage (js/storage.js `saveCurrentShowdown`, the `storage` event; Transfer War signing drafts sync across tabs with `pstcSigningDraftStorage`).
- **Ended tabs:** a BroadcastChannel tells other tabs a Showdown ended (`endedTabsChannel`); `resumeTabSessionAfterReload` restores the tab's play session.
- **Writes:** each write carries the device's play session; the Rules' write authority (`ssjrActorWriteAuthorityValid`, `ssjrWriteAuthorityValid`) checks it. A second device's sign-in can replace the held session (`srjEndHeldSession`).
- Per-step guards: Prime Pack's guess lock (`igsWithGuessLock`), Chamber Men's send (`cmsSend`), the Transfer War's lock resend (`pstcTapResend`), Career Start's acknowledgement (`pcstAcknowledge`).""",
 questions=[
 """**One tap, one landing.** With two tabs (or two devices) of the same manager on the same step, can a tap in one and a resend or a tap in the other land twice, land the older value over the newer one, or block each other for good? Cover I STARTED AT, a Chamber Men kick, a Prime Pack guess, LOCK MY GUESSES / SIGNINGS, and CONFIRM MY RESULT.""",
 """**Notes across tabs.** Can tab B resend tab A's note (A is alive and its own write is still in flight), resend it twice (B and C), or clear A's note so a real resend never happens? Can a note written in tab A for Showdown X be resent by tab B after X ended and Y started?""",
 """**Local state clobbered.** Can one tab's local save, draft or tap note overwrite the other's newer state (last write wins in localStorage) so a tab shows an older step, an older draft or another season after a reload?""",
 """**Two devices, one session.** When the same manager signs in on a second device mid-season, can the first device keep writing with a session the Rules now refuse (each write failing with no way forward), or can the second device's session takeover end the rival's live session? Does the ended-Showdown broadcast reach only tabs of the same Showdown?""",
 """**Rules.** Do the write-authority rules refuse a normal write from the manager's live tab or device in any of these cases?""",
 ],
 known=[
 "FR5-03 / PP-01: two live Prime Pack screens of the SAME manager whose guess transactions overlap can skip or forgive one WRONG guess chip (P3; points stay server-bound).",
 "H3-02: a second tab now reloads at its next safe Home moment after the first tab's update (FIXED #1692).",
 "H1-01: a tap queued behind a failed check clears its own note (FIXED #1692).",
 "Anyone holding an unlocked, signed-in device plays as that manager (by design).",
 "OR-2: a failed LOCK IN keeps the Chamber Men side locked for the kick (P3, listed).",
 FC1694,
 ],
 files=[
  ("js/sharedTapMemory.js", None),
  ("js/onlinePlayerIdentity.js", ["resumeTabSessionAfterReload", "endedTabsChannel"]),
  ("js/storage.js", ["saveCurrentShowdown..flushPendingApplicationWrites", "initializeStorageLifecycle"]),
  ("js/productionSharedTransferChallenge.js", ["pstcTapResend..pstcMutate", "/function pstcSigningDraftStorage/"]),
  ("js/productionSharedCareerStart.js", ["pcstTapResend..pcstAcknowledge"]),
  ("js/iconGuessStep.js", ["igsApplyGuess..igsWithGuessLock"]),
  ("js/chamberMenStep.js", ["cmsSend..cmsSendPlain"]),
  ("js/sparkRemoteJoining.js", ["srjEndHeldSession"]),
  ("firestore.shared-setup-production.fragment.rules", ["ssjrActorWriteAuthorityValid..ssjrWriteAuthorityValid"]),
 ]))

# ---------------------------------------------------------------- G17
JOBS.append(dict(code="G17", slug="LISTENER_DEATH_OFFLINE_ONLINE",
 title="Silent listeners and offline-online: no screen waits for good on a dead stream",
 why="""
Every wait in the game rests on one shared helper in js/sparkPrivatePairing.js (the Firestore budget layer, `CareerModeFirestoreBudget`):
- **One wait listener** per page (`fsbWatchWaitPoint`, `fsbWaitDelivery`, `fsbWaitLive`, `fsbWaitFail`, `fsbReturnListen`): screens ask `watchesHealthy(path)` / `stats().watchHealthy` and stand their timed checks down while it is healthy. A cached (`fromCache`) copy marks it not live; a failed listener is rebuilt after 2 s, 8 s, 30 s, then every 60 s (W8).
- **Reads:** `readServerNext(path)` forces the next read of a path to the server; kept copies (`fsbRemember`, `fsbReusable`, `fsbImmutable`) are reused within limits; context listeners (`fsbWatchContext`) wake their owners.
- **The silent failure:** the SDK can serve cached copies and call no error callback while the stream is dead; the backstops are the #1596 / #1693 wait checks (15 s for 3 minutes, then 60 s).
- Step screens bridge their own round listeners with server reads every 2.5 s while they serve cache (`cmsWatch`, `igsWatch`); a copy with pending writes is not live.
- Reconnect (js/productionSharedJourneyReconnect.js): offline holds and the return (`pjrOfflineHold`, `pjrRefreshNow`).""",
 questions=[
 """**Healthy that isn't.** Can `fsbWaitLive` / `watchesHealthy` report healthy while the stream delivers nothing new (no cache flag, no error), so a screen whose only backstop is the stand-down waits for good? Name every screen in this packet that has no server-read backstop during such a wait.""",
 """**Offline and back.** Phone offline for 10 s, 2 minutes, 30 minutes, then back (with and without an `online` event, page visible or hidden): does every wait reattach and read at least once, or can the W8 back-off, a kept copy (`fsbReusable`, `fsbImmutable`) or `readServerNext` bookkeeping hold an old answer past a minute?""",
 """**Wrong path.** The one wait listener watches one path at a time: can a screen switch (Season Results to Commit, a new season, a new Showdown) leave it on the old path while the screen trusts it (`watching` vs the path the screen asks about), or wake the wrong owner?""",
 """**Bridges.** In `cmsWatch` / `igsWatch`: can a bridge read and a listener delivery arrive out of order and step the screen back, or the bridge stop while the listener still serves cache, or keep reading after the listener is healthy again (give reads per minute)?""",
 """**Read cost.** In normal play with healthy listeners, can any loop here read without end or faster than its design (2.5 s bridge, 15 s / 60 s checks)? Give billed reads per minute where you find one.""",
 ],
 known=[
 "W8 rebuild back-off (2 s, 8 s, 30 s, then 60 s; a Rules refusal or the daily limit keeps 60 s) and Cut B (#1611) trusted listeners are by design.",
 "FX2-02: a server copy with pending writes is not live; the bridge runs until the write is answered (FIXED #1683).",
 "H1 lead: the Season Results silent-listener backstop is FIXED by #1693 (reads about 2.1 billed per check while waiting).",
 "FR1-01 FIXED #1672; FR3-03 FIXED #1678.",
 "FY3-01 (a fresh attach compares its first copy with the kept copy; with no kept copy the first copy does not wake) and FX4-03 Remote Joining (a wake during a busy check recovers at the 30 s backstop): P3, listed.",
 FC1694,
 ],
 files=[
  ("js/sparkPrivatePairing.js", ["fsbImmutable", "fsbNoteAsk..fsbRemember", "fsbCtxDrop..fsbWatchContext", "fsbStable..fsbReturnListen", "fsbReadOne", "line:/watchWaitPoint:fsbWatchWaitPoint/ .. line:/watchesHealthy:path=>/", "line:/readServerNext\\(path\\)\\{/", "line:/stats:\\(\\)=>Object\\.freeze/"]),
  ("js/chamberMenStep.js", ["cmsSnapshotApi..cmsWatch"]),
  ("js/iconGuessStep.js", ["igsSnapshotApi..igsWatch"]),
  ("js/productionSharedJourneyReconnect.js", ["pjrOfflineHold..pjrRefresh"]),
 ]))

# ---------------------------------------------------------------- G18
JOBS.append(dict(code="G18", slug="COMPOSED_RULES_NORMAL_WRITES",
 title="Composed Firestore Rules: every normal write is accepted, well under the limits",
 why="""
The deployed Rules are firestore.spark.rules with the production fragments composed in (scripts/build-production-firestore-rules.mjs, then the persistent-pair injection). A write is refused when any rule fails, when it evaluates more than 1,000 expressions, or when it needs more than 10 document reads (get/exists; 20 for a transaction or batch). A refusal in normal play blocks a step for good: the phone retries and is refused again ("three-row LOCK"-style traps: a write that passes with 1-2 rows and fails with 3 because of a list check, a size bound or the expression count).
This packet holds the shared helpers every game write runs (write authority, entitlement, the paired rivalry) and the heaviest update rules of each step. It is a Rules-only hunt: judge each rule against what a normal phone writes (described in the questions).""",
 questions=[
 """**Limits.** For the heaviest normal writes here (a Transfer War private update with 3 guesses and 3 signings, a squad sheet create with 15 players, a season commit acknowledgement, the Terminal Close atomic close at season 10), count the document reads (get/exists, including those inside the shared write-authority helpers) and estimate the expressions. Can any normal write pass 10 reads or come near 1,000 expressions?""",
 """**Row-count traps.** Is there any list, map or count check that accepts the first rows and refuses a later one a normal player can reach (3 signings, 3 guesses, signings with the same name, 7 Chamber Men kicks, 2 Prime Pack chips, 15 squad players, season 10 of 10)?""",
 """**Order traps.** Can a normal sequence write a document the Rules expect to be written later (or the reverse): a lock before the phase moves, an acknowledgement before the commit, a squad sheet before the spin mark, a resend of a write that already landed (same operationId)?""",
 """**Write authority.** Can `ssjrActorWriteAuthorityValid` / `ssjrWriteAuthorityValid` refuse the manager's live device in normal play (session rotated by a reconnect, the 4-hour session near its end, a phone clock minutes off against `request.time`)?""",
 """**Exact keys.** Do the exact-key checks (`*ExactKeys`) match every field a normal write sends, including optional ones (Europa League false or missing, a Sacked tick, an empty signing list)?""",
 ],
 known=[
 "FR5-02: an omitted primePack is accepted only from a modified app (out of scope); closing it would add a billed get per publish (not wanted).",
 "FR5-x teamCount: pinned to the create-only league projection and checked in [18,20] (NOT A BUG). FR4-cc1: the score bounds match everywhere (NOT A BUG).",
 "FR3-07: rivalry.createdAt is the device clock; a phone more than 5 minutes slow is refused at session create (design limit, P3).",
 "PP-01: per-guess evidence on the Prime Pack record would need a Rules change (P3, after launch).",
 "FZ1-03: a Chamber Men transaction refused for permission (late) ends the locked letter so the '-' goes next (FIXED #1685).",
 "Pairing Rules (persistent-pair fragment) are hunted in G10.",
 ],
 files=[
  ("firestore.shared-setup-production.fragment.rules", ["ssjrExactPairedRivalry..ssjrSessionHostIsActor"]),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferPrerequisites", "ssjrTransferGuessRowValid..ssjrTransferPrivateUpdateValid", "match /transferChallenges/{transferId}"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrResultsPrerequisites", "ssjrPackShape", "ssjrChamberShape", "ssjrSquadSheetCreateValid", "match /seasonResults/{seasonId} .. match /squadSheets/{sheetId}"]),
  ("firestore.season-commit-production.fragment.rules", ["ssjrCommitValidUpdate", "ssjrMeterCount..ssjrMeterValidWrite"]),
  ("firestore.terminal-close-production.fragment.rules", ["ssjrTerminalValidAtomicSessionClose"]),
 ]))

# ---------------------------------------------------------------- G19
JOBS.append(dict(code="G19", slug="SCREEN_ORDER_NAV_LOCKS",
 title="Screen order and navigation locks: no step skipped, \"Finish this step first\", the Reus Gate holds until ready",
 why="""
The season's steps open in a fixed order, never skipped or reordered: Chamber Men -> RRR -> the squad board -> Prime Pack -> Transfer War -> Season Results -> Commit. Each step opens the next only after its own record says it is done: `pstcChamberMenFirst`, `pstcSquadFirst`, `pstcRouletteFirst`, `pstcPrimePackFirst` / `pstcPrimePackFirstNow`, then `pstcOpenNow`; after the Transfer War `pstcSquadAfterTransfers`. Career Start opens season 1 (`pcstOpenTransferChallenge`).
- **Nav locks:** while a locked screen is up (`LOCKED_SCREENS`: Transfer War, Season Results, Select League, the club screen) the nav bar shows "Finish this step first" (`navLockState`, `vsNavLock`, `vsNavFor`, `vsMountNav`).
- **Reus Gate:** the loading screen stays until the next screen is really ready (`vsGateHold`, `vsGateRaise`, `vsGateWatch`, `vsGateRelease`, `vsShow`, `vsExpect`), capped at 15 s (`LOAD_HOLD_MAX_MS`); FR8-04 (#1675): any held game screen keeps the splash.""",
 questions=[
 """**Never skipped.** Can a phone open Prime Pack before RRR is done, the Transfer War before Prime Pack is done, Season Results before the Transfer War is done, or a step of season N+1 before season N is committed (a reload between steps, a fresh phone, a step whose record write failed, a slow read)? Name the gate that would let it through.""",
 """**Never repeated or stuck.** Can a step open twice in a row (two gates firing, a reload during the hand-over), or can the hand-over stall between two steps (the old step closed, the next never opens) with no button?""",
 """**Nav locks.** Can the player leave a locked screen through the nav bar, the Home tile or the back button mid-step and lose the step (`LOCKED_SCREENS` covers only four screens: can Chamber Men, RRR, the squad board or Prime Pack be left mid-step, and does coming back resume it)? Can a lock stay on after its screen closed, so the nav is dead on Home?""",
 """**Reus Gate.** Can the gate release onto an empty or half-drawn screen, hold past its cap, or wait for an element that never appears (`vsExpect`, `vsGateWatch`)? Can a screen shown while the cover is up be covered or dimmed after the cover drops?""",
 """**Order on both phones.** Can the two phones be on different steps for good (one in Prime Pack, one already in the Transfer War waiting), with neither able to move on?""",
 ],
 known=[
 "FR8-04 (any held game screen keeps the splash) and FR8-01 (steady clock for the cover) FIXED #1675.",
 "FR6-02: the window opens only through `pstcOpenNow`, whose roulette-first check keeps it shut if the Special Player draw fails (NOT A BUG).",
 "The Reus Gate and screen holds are capped at 15 s by design; after the cap the cover drops.",
 "FR2-04: the RRR pull is seeded, so a fresh phone replays the same pull (P3, by design).",
 "Each step's own internals are hunted in G5-G8 and G3/G4; this packet is the order and the hand-overs.",
 ],
 files=[
  ("js/startJoinViewModel.js", ["line:/const NAV_LOCK_TEXT/ .. line:/const sjScreenIds/", "navLockState"]),
  ("js/v10Screens.js", ["line:/STYLE_TIMEOUT_MS=/ .. line:/LOAD_HOLD_MAX_MS=/", "vsNavLock..vsNavFor", "vsGateHold..vsGateRelease", "vsExpect..vsShow", "vsMountNav"]),
  ("js/productionSharedTransferChallenge.js", ["pstcChamberMenFirst", "pstcSquadFirst", "pstcSquadAfterTransfers", "pstcRouletteFirst", "pstcPrimePackNext..pstcPrimePackFirstNow", "pstcOpenNow"]),
  ("js/productionSharedCareerStart.js", ["pcstOpenTransferChallenge"]),
 ]))

# ---------------------------------------------------------------- G20
JOBS.append(dict(code="G20", slug="LONG_SHOWDOWNS_TEN_SEASONS",
 title="Long Showdowns: 10 seasons, season counters, perfect 15, Golden 150, the season-10 close",
 why="""
A 10-season Showdown is the longest run and the top goal ("smooth for 10 seasons"):
- **Counters:** each season's commit advances the season number once (js/sharedSeasonCommit.js `sscApply`; js/sparkSharedMultiSeasonProgression.js `msp13CommitPhase`, `msp13Read`); the last season (season = season count) or a Sacked season makes the Showdown terminal; Terminal Close then finalizes (`stcPrepareProgress`, `stcAdvanceProgress`, `stcFinalize`) with the score per season (`stcScoreResult`, `stcCommitScores`).
- **Points:** per season at most 15 (a perfect season); Champions League 5 or Europa League 3 (never both), league 3, cup 1, bonus 1, awards 1, Prime Pack 4/3/2/1. The shared scoring is js/sharedCanonicalScoring.js; Final Reconciliation (js/sharedFinalReconciliation.js) checks the final view.
- **Golden Showdown:** a finished 10-season Showdown, all 10 seasons played (Sacked in season 10 still counts), and a manager on 150. Each manager is judged alone, so 150-150 is a DRAW and Golden for both (`goldenShowdownManagers`; the Final Winner frame `goldenFrame`). No 11 or 110 anywhere.
- Reads matter over 10 seasons (Spark free tier): Nik's minimum is 14 seasons a day.""",
 questions=[
 """**Counters.** Over 10 seasons, can the season number skip, repeat or pass the season count (season 11), can the Showdown go terminal early (season 9 of 10) or never (season 10 committed but not terminal), or can a 1/3/5-season Showdown run on?""",
 """**Points over 10 seasons.** Can the running total, the per-season rows or the final total differ between the scoring, Terminal Close's scores and Final Reconciliation (a season counted twice, a Prime Pack award lost, Europa League and Champions League both counted in one season)? Can a season score more than 15?""",
 """**Golden and perfect.** Is Golden given exactly for 150 over 10 played seasons (Sacked in season 10 counts, Sacked earlier does not), to each manager alone, and never for 1/3/5 seasons, an ended-early Showdown or a total of 149/151? Do `goldenShowdownManagers` and `goldenFrame` agree?""",
 """**The season-10 close.** Does Terminal Close at season 10 run once with all 10 season scores, and do the Rules accept it (the progress shape, the per-season score list at its longest)?""",
 """**Drift over time.** Is there any counter, list or note here that grows each season and can hit a bound, a size limit or a slow path by season 10 (per-season lists in the shared record, kept copies, progress arrays)?""",
 ],
 known=[
 "Scoring constants and the published result shape are frozen; a change of points is out of scope unless a code path disagrees with the rules above.",
 "No tiebreak anywhere: 150-150 is a DRAW and Golden for both (G2 rule, by design).",
 "FR5-x stage edges and FR5-x teamCount: NOT A BUG; FR4-cc1 score bounds: NOT A BUG; FR4-cc3 draw mapping: NOT A BUG.",
 "FC1-01 (the Final Winner trophy read's retry delay rounding) is fixed in PR #1694 (KNOWN); #1694 does not change any function in this packet.",
 "Final Winner display and History after the close are hunted in G12 and G15.",
 ],
 files=[
  ("js/sharedSeasonCommit.js", ["sscApply"]),
  ("js/sparkSharedMultiSeasonProgression.js", ["msp13CommitPhase..msp13Read"]),
  ("js/sharedCanonicalScoring.js", None),
  ("js/sparkTerminalClose.js", ["stcEuropaLeague..stcCommitScores", "stcPrepareProgress..stcFinalize"]),
  ("js/sharedFinalReconciliation.js", None),
  ("js/careerScreenSeam.js", ["goldenShowdownPoints..goldenShowdownCounts"]),
  ("js/seasonFinalV10.js", ["line:/const GOLDEN=Object\\.freeze/", "goldenFrame..goldenCourse"]),
  ("firestore.terminal-close-production.fragment.rules", ["ssjrTerminalScore..ssjrTerminalCommitAccepted", "ssjrTerminalProgressShape", "ssjrTerminalAdvanceProgress"]),
 ]))

"""Specs for the r100 Fable final check packets FR1-FR8 (see build_fr.py).
files: (path, None) = whole file; (path, [names]) = those functions; "a..b" = from a's
first line to b's last line; "/regex/" = from the match to the brace that closes it."""

JOBS = []

JOBS.append(dict(code="FR1", slug="SEASON_COMMIT_NEXT_SEASON",
 title="Season commit and next season: exactly once, never held back",
 why="""
3.0 changed how each phone waits for the rival during the one shared Season Commit and how it moves on:
- **W8 listener rebuild (#1582, #1588):** a wait listener that dies on a passing network error is rebuilt after 2 s, 8 s, 30 s, then every 60 s (a Rules refusal or the daily limit keeps 60 s). A cached (`fromCache`) copy marks the listener not live.
- **Commit wait check (#1596):** while a phone waits on the rival's LOCK or CONFIRM, its 15 s check keeps running even when the wait listener looks healthy (it asks `readServerNext(commit)` first): every 15 s for 3 minutes, then every 60 s. The 3 s check still stands down while the listener looks healthy.
- **Read cut A (#1608):** Multi Season's 15 s timer and Final Reconciliation stand down on "quiet" screens (`quietNow()`: New Showdown, Career Start, the season-start dashboard, Transfer War), and wake from events instead.
- **W3 tap memory (#1592):** LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on the device before they are sent; a tab that died before the answer resends the same tap once after its own read, only while that read shows the step still open.
- **W5 reset (#1577, #1584):** a new Showdown on the same page clears every module's page memory, including the W8 back-off count.
Nik's bar: a season commits exactly once, both phones reach CONFIRM SEASON and then the next season (or the end) without a tap they didn't make, and no wait sits for good on a silent listener.""",
 questions=[
 """**Zero or two commits.** Can a season get no commit (stuck for good) or a second commit/acknowledgement (double count)? Cover: both phones tapping at the same instant, a double tap, a retry after `SEASON_COMMIT_STALE_BASE_REVISION`, a tap-memory resend racing a manual tap on a reopened tab, Daniel's one-tap LOCK & CONFIRM where the commit lands but the acknowledgement write fails or the tab dies between them, and two tabs of the same manager.""",
 """**Held back for good.** Can a phone sit on WAITING FOR DANIEL / WAITING FOR NIK (or keep CONFIRM SEASON hidden) for good after the rival's move landed? Trace `psscWaitHealthy`, `psscFastPollDue`, `psscWaitCheck` and its 15 s / 60 s pace, the W8 back-off (`psscWaitRetryMs`, `fsbWaitFail`), `waitReturn` after the page was hidden and shown again, the phone going offline and back, and the daily-limit / permission branch that keeps 60 s.""",
 """**Quiet screens (Cut A).** With `quietNow()` true, can the next season never start, or start on one phone only, because no event arrives (for example the rival acknowledged while this phone sat on Transfer War or the dashboard of the NEXT season, or the page was hidden)? Is a terminal season (last season or Sacked) always due? Can Final Reconciliation keep a stale held view?""",
 """**Tap memory.** Can a tap note be resent in the wrong season, the wrong role or a new Showdown, resent twice (reload loop, two tabs), or block the manager's own later tap? Can the coordinator's note be cleared after the commit but before his own acknowledgement, leaving him without CONFIRM SEASON? Does a resend ever write a step that is already done?""",
 """**Next season or the end.** After both acknowledgements, do both phones reach CONTINUE TO SEASON N+1 (or Final Winner) exactly once, from the shared record, with the right season number, including when one phone continued and the other reloaded, and on a fresh page after a W5 reset? Do the Rules ever refuse a normal commit or acknowledgement (at season 10, or with revision 3), or accept one out of order?""",
 ],
 known=[
 "A season is accepted only when Daniel commits and both acknowledge; Daniel's LOCK & CONFIRM SEASON is one tap with two writes (commit, then his acknowledgement).",
 "An ACKNOWLEDGED commit (revision 3) never changes again (Rules), so later callers reuse it without a read (Job 33).",
 "The 3 s check stands down while the wait listener looks healthy, by design; the 15 s wait check is the backstop (#1596).",
 "The Champion due note `cms.championPending.v1` is written on the final season's tap before any write, by design (r96 F3).",
 "CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season (no second Gazette).",
 "Old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/productionSharedSeasonCommit.js", ["psscRequestContext..psscWithTimeout", "psscBind..psscInstall", "line:/\\[\"season-commit\"\\]=/"]),
  ("js/sparkSharedSeasonCommit.js", ["scpAssertSetup..scpRead"]),
  ("js/sharedSeasonCommit.js", None),
  ("firestore.season-commit-production.fragment.rules", None),
  ("js/sharedTapMemory.js", None),
  ("js/productionSharedMultiSeasonProgression.js", ["pmspEnsureCursor..pmspSeasonUnknown", "pmspCanContinue..pmspInstall", "/return Object\\.freeze\\(\\{quietNow/"]),
  ("js/sparkSharedMultiSeasonProgression.js", ["msp13CommitPhase..msp13Read"]),
  ("js/sharedMultiSeasonProgression.js", None),
  ("js/sparkPrivatePairing.js", ["fsbWaitAskedPath", "fsbWaitLive..fsbReturnListen", "/readServerNext\\(path\\)\\{/"]),
  ("js/productionSharedFinalReconciliation.js", ["pfrRefreshNow..pfrRefresh"]),
  ("js/productionSharedSeasonResults.js", ["pssrWaitingKey..pssrTick"]),
 ]))

JOBS.append(dict(code="FR2", slug="RESUME_SWAPPED_KILLED_FRESH_PHONE",
 title="Resume on a swapped, killed or fresh phone: land where the shared record says, every tap once",
 why="""
3.0 made a phone that dies, reloads or is replaced resume from the shared record:
- **W2 fresh device (#1590):** a manager who signs in on another device mid-season lands on the step the shared record says. His own saved spin mark (`pstcOwnSpinSaved`) means Chamber Men, the pre-roulette squad step and RRR are done for him; his own locked guesses and signings count as seen (`pstcWitnessSet`), so no Transfer War phase is replayed.
- **W3 one shared tap memory (#1592, js/sharedTapMemory.js):** I STARTED AT (Career Start), Transfer War LOCK MY GUESSES / signings, CONFIRM MY RESULT (publish), LOCK & CONFIRM SEASON and CONFIRM SEASON are noted on the device before they are sent. A tab killed or reloaded before the answer resends the same tap ONCE after its own read, only while the shared record still shows that step open for this manager. A note is never handed out on the page that made the tap, expires after 4 hours, and is dropped in the next season or a closed Showdown.
- **F3 Champion on a fresh phone (#1617, #1656, #1657):** a phone swapped right after the last CONFIRM opens on the Showdown Champion: the pair keeps the closed slot's ids, `adoptClosedShowdownShell()` rebuilds the shell, `attachRivalry({allowClosed:true})` attaches the closed rivalry (read-only), only when the close is at most 10 minutes old on a server-measured clock. The loading screen holds while that run decides (`championFreshPending`).
- **F8 resume never takes the player off a screen he opened (#1658):** a reload's resume that lands after the player tapped away from Home is held (`land`, `landDeferred`) and runs the next time Home shows. History reads the seasons side by side.
- **W5 (#1577):** a new Showdown on the same page clears every module's page memory (`CareerModeShowdownReset`).""",
 questions=[
 """**Wrong step after a swap or kill.** Kill or swap a phone at each step (Chamber Men, RRR, Prime Pack, each Transfer War phase, Season Results before/after publish, between the two CONFIRMs, after the last CONFIRM). Can the new or reopened page land on an earlier step (replay a finished step, eat Prime Pack time), a later step (skip one the manager still owes), or another Showdown's step? Is `pstcOwnSpinSaved` ever true for a spin that did not finish, or false after it did?""",
 """**A tap twice or never.** Through `sharedTapMemory.js` and each module's `*TapResend`: can a noted tap land twice (reload loop, two tabs, the resend racing his own manual tap, the resend racing the rival's move that closed the step), land in the wrong season/role/Showdown, or never land while the record still shows it open? Can a note block or undo a later edit (EDIT MY RESULT, a changed guess)?""",
 """**Champion on a fresh phone.** Can the F3 path show the Champion for the wrong Showdown, show it for an ended-early (DELETED) Showdown, attach a closed rivalry so that a NEW Showdown later fails to start or JOIN, fire twice, or leave the loading screen up (or Home flashing) past the 15 s cap? Is the 10-minute window measured only on the server clock, and what happens when the clock is unknown?""",
 """**Held landing (F8).** Can `landDeferred` strand the player: a held landing that never runs, runs on a later, unrelated Home visit (another Showdown or after UNPAIR), or overrides a newer entry? Can it hold back a landing the player needs (Season Results, the Champion) for good?""",
 """**Page memory between Showdowns.** After a Showdown ends and a new one starts on the same page (no reload), can any state named in these files (tap notes, spin marks, witness sets, champion notes, held landings, W5 clears) carry the old Showdown into the new one, or clear something the live Showdown still needs?""",
 ],
 known=[
 "CONTINUE is page-only: a phone swapped between a landed CONFIRM and CONTINUE goes straight to the next season.",
 "The Transfer War verdicts still show once on a new phone, by design (W2 F2).",
 "Offline before a tap shows CONNECTION REQUIRED, by design; the tap memory is storage only, with no offline queue and no Firestore offline cache.",
 "A Champion on a fresh phone is shown only within 10 minutes of the close; after that Home shows and History holds the finished Showdown.",
 "Kept apart from the tap memory, by design: the Champion due note `cms.championPending.v1` and Terminal Close's in-page intent resend.",
 "Old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/sharedTapMemory.js", None),
  ("js/productionSharedTransferChallenge.js", ["pstcWitnessSet..pstcAdvanceReplay", "pstcTapMemory..pstcTapResend", "pstcOwnSpinSaved", "pstcSpinsMissing..pstcAfterSpin"]),
  ("js/productionSharedSeasonResults.js", ["pssrTapMemory..pssrRefresh", "pssrPublish"]),
  ("js/productionSharedCareerStart.js", ["pcstTapMemory..pcstTapResend"]),
  ("js/productionSharedJourneyEntry.js", ["seasonResultsRoute..afterSeasonResults", "validRivalry..championAfterEntryClosed", "noteInput..openSharedExperience", "autoOpenAfterLoad", "startupHoldWorthKeeping..startStartupResume"]),
  ("js/persistentNikDanielPair.js", ["showdownResetClears..showdownResetNoteRivalry", "line:/root\\.CareerModeShowdownReset=Object\\.freeze/ .. line:/registered:\\(\\)=>/", "pairRememberActiveShell", "pairAttachRecoveryPointer", "pairAdoptOnlineShell..pairAdoptClosedShowdownShell"]),
  ("js/sparkConnectedRivalry.js", ["crAttachRivalry"]),
  ("js/ssjr.js", ["line:/const STARTUP_CAP_MS=/ .. line:/const home=v10\\(\\)/"]),
  ("js/sparkSharedHistoryConvergence.js", None),
 ]))

# FR2 extras (resume module)
JOBS[-1]['files'].insert(8, ("js/productionSharedJourneyReconnect.js", ["pjrOfflineHold..pjrRefresh"]))
JOBS[-1]['files'][1] = ("js/productionSharedTransferChallenge.js", ["pstcWitnessSet..pstcAdvanceReplay", "pstcTapMemory..pstcTapResend", "pstcOwnSpinSaved", "pstcSpinsMissing..pstcAfterSpin"])

JOBS.append(dict(code="FR3", slug="PAIRING_JOIN_SIGN_IN_SIGN_OUT",
 title="Pairing, JOIN, remembered sign-in and SIGN OUT: one join, never stuck, never the wrong manager",
 why="""
3.0 changed how the two phones find each other and how a phone stays signed in:
- **JOIN with the network cut (#1591):** when Nik taps JOIN on Home and the network drops during the tap, Home stays (no empty paste-a-code panel) and the same START tap is resent ONCE by itself when the network is back, only for the Showdown the tap named, through `joinPairing`'s own guards.
- **Daniel's wait gets one last look (#1598):** a code whose end the page knows (expired, or seen closed) gets one last read of the pair link and rivalry before Daniel's waiting poll stops, so a reload as Nik joins still continues Daniel.
- **JOIN waits wake from the wait listener (#1620):** Daniel's code wait (`rivalries/{r}`), Nik's offer wait (`sessionOffers/current`) and Daniel's session wait (`sessions/{s}`) wake from the budget layer's one wait listener; the 3-4 s timed checks stand down only while that exact listener is healthy and the last settled check is under 30 s old. Nik's Home JOIN note is bridged by a 30 s memoised read while its listener serves only cached copies (#1588).
- **W4 remembered sign-in (#1599):** the Firebase SDK's own remembered persistence (`indexedDBLocalPersistence`, or `browserLocalPersistence` without IndexedDB), set before any popup, failing closed (no popup, local mode) if it cannot be set. New SIGN OUT in Settings > ACCOUNT: Firebase `signOut`, drop the live-game resume marker, restart signed out on Home. Firestore stays memory-only, the 4-hour play session is unchanged.
- **Stale LIVE tile (#1614)** never opens a new Showdown's setup; **CONTINUE CAREER answers with CHECKING...** while its entry runs (#1662); the sign-in card stays up while a fresh browser's Champion run decides (#1657).""",
 questions=[
 """**One join, the right pair.** Can a JOIN land twice, never land, or leave the two phones disagreeing (one paired and one not, paired to different Showdowns, Nik joined but Daniel still WAITING) after: a double tap, the #1591 resend racing Nik's own tap or the 20 s Home auto-JOIN poll, Daniel's reload as Nik joins (#1598), the code expiring at the same instant, or one phone offline? Can Nik's phone ever start a Showdown, or both phones start two?""",
 """**Waits that end too early or never.** Can Daniel's code wait, Nik's offer wait or Daniel's session wait stop for good while the other side's move has landed (the #1598 last look, `pairWaitStopAt`, `pairSyncWaitingPoll`, the #1620 stand-down while the listener looks healthy, the 30 s backstop, a hidden page, a refused listener)? Can any of them read without end (give reads per minute)?""",
 """**Remembered sign-in.** With the SDK's remembered persistence: can a phone open signed in as the wrong manager, or keep the previous manager after SIGN OUT then sign-in as the other manager on the same device? Does SIGN OUT always clear the remembered user AND the live-game resume marker, even if `signOut` fails or the page is offline? Can `setPersistence` failing leave a half-signed-in state? Can an expired 4-hour play session with a remembered Auth user loop or stall on Home?""",
 """**UNPAIR and END.** Can UNPAIR on one phone leave the other stuck (tile, JOIN note, waits, resume marker), or let a stale LIVE tile / CONTINUE CAREER open a new Showdown's setup or an ended Showdown (#1614, #1662)? Can a pairing left over from an ended Showdown block the next START?""",
 """**Rules.** Does the persistent-pair Rules fragment refuse any normal step here (JOIN, the join note, the partner record, UNPAIR, a resent JOIN) with permission-denied, or accept a write that pairs the wrong accounts? Does any write come near the 1,000-expression limit?""",
 ],
 known=[
 "Home auto-JOIN polls every 20 s for at most 10 minutes, by design.",
 "Only Daniel starts a Showdown and picks the season count; Nik joins.",
 "A phone on 2.12.0 signs in once more after 3.0 (no migration, pre-launch).",
 "Anyone holding an unlocked, signed-in device plays as that manager, by design (Nik's choice for this private game); SIGN OUT ends it.",
 "iPhone Safari may clear the remembered sign-in after about a week unless the game is on the Home Screen (release note).",
 "Old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/onlinePlayerIdentity.js", ["liveHomeTile..nikHomeTile", "championCardHeld..holdChampionCard", "watchAccountSignOut..signInOnlineIdentity", "openCanonicalShowdownStart..openCanonicalCareerContinue", "homeReloadPairSettling..openHomeStart"]),
  ("js/persistentNikDanielPair.js", ["pairWaitWatch..pairReadCodeExpiry", "pairWaitingKey..pairWaitingPollTick", "pairReadCommittedJoin..pairJoinPairing", "pairWriteJoinNote..pairJoinNoteView", "pairUnpair", "pairHeldIfEnded..pairOnShowdownDeleted"]),
  ("js/sparkRemoteJoining.js", ["srjClockDrifted..srjServerNow", "srjWatchForJoin..srjCheckForJoinOnce", "srjOfferWaitPath..srjJoinWake", "srjCheckForOffer..srjResumeWait", "line:/serverClockKnown/"]),
  ("js/whichShowdownIsLive.js", None),
  ("js/sparkConnectedAccount.js", ["sparkConnectedInitialize..sparkConnectedSignOut"]),
  ("js/productionFirebaseRuntime.js", ["ensureSparkAccountServices"]),
  ("js/sparkStandardAuthPrivateSession.js", None),
  ("firestore.persistent-pair-production.fragment.rules", None),
 ]))

JOBS.append(dict(code="FR4", slug="END_OF_A_SHOWDOWN",
 title="End of a Showdown: Terminal Close once, the right winner, Final Winner always shown, History at once",
 why="""
How a Showdown ends, and what 3.0 changed there:
- **Terminal Close** runs once after the last season's commit is ACKNOWLEDGED (or after a season with a Sacked tick): it finalizes the rivalry, scores and close record (js/sparkTerminalClose.js `stcFinalize`, Rules fragment below), and both phones show Final Winner / Showdown Champion (Golden Showdown first when a manager has 150 over 10 seasons). Equal points are a DRAW.
- **END SHOWDOWN** (either manager, any time) ends it early: both phones go Home with a notice (`ptcLeaveEndedShowdown`) and it never counts. **#1603:** a Showdown ended while the other tab or phone sits under CONTINUE goes Home, never back to its Career Start.
- **Sacked (r89):** either manager's tick on Season Results ends the Showdown after that season; points so far decide.
- **Turning Points (#1576, js/turningPoints.js):** a read-only story block on Final Winner built from the shared records; zero writes. The rule for every new feature: it never sits between two game steps, and if it fails the game goes on.
- **History at once:** a finished Showdown must count at once in History, Standings CAREER and career totals on both phones (#1655: no false "Could not bring History up to date" right after the commit).
- **Cut A (#1608):** Terminal Close reaches its reads through Final Reconciliation, which stands down on quiet screens; a terminal season is always due.""",
 questions=[
 """**Close once, never zero.** Can Terminal Close run twice (two phones, two tabs, the automatic close racing a reload, `ptcRetry`), never run (stuck on the last season's Review or WAITING for good), or finalize before both acknowledgements of the last (or Sacked) season? Cover a tab killed mid-close and the rival closing first (`ptcClosedByRival`).""",
 """**The right result.** Can the two phones name a different winner, a winner where points are equal (no tiebreak: DRAW), wrong totals, or a wrong Golden (150 over 10 seasons) / perfect-season call? Check Sacked in season 1, a middle season and the last season, by either manager or both, and that points stop at the Sacked season.""",
 """**Final Winner shown and kept.** Can Final Winner / Champion / Golden fail to appear when due, stay "unavailable"/"partial" for good (`finalFrame`, `closedHistoryBound`, `sfClosedHistory` and its retries), flash past, or be replaced by Home, the dashboard or a Season 1 screen without the player's tap (`openClosedShowdown`, `ptcLeaveEndedShowdown`, Home auto-JOIN, the journey entry)? Can Turning Points throw, block or delay it?""",
 """**END SHOWDOWN races.** END SHOWDOWN at the same instant as the rival's last CONFIRM, during the close, under CONTINUE (#1603), or on a phone that is offline: can a Showdown end up both ended-early and finished, count in History when ended early, leave one phone in the game and one on Home, or reopen its Career Start?""",
 """**History and career at once.** After a normal close, can History, Standings CAREER or career totals miss the just-finished Showdown for longer than one refresh, count it twice, or show "Could not bring History up to date" while the read would succeed? Do the Rules refuse any normal close write, or come near 1,000 expressions at season 10?""",
 ],
 known=[
 "END SHOWDOWN by the partner takes both phones Home with a notice, by design; ended-early Showdowns never count anywhere.",
 "Only finished Showdowns count in History and career totals (those finished before r79 stay hidden).",
 "The Reus Gate cover is capped at 15 s, by design.",
 "Turning Points is read-only and text-only on Final Winner; its wording is out of scope unless it states something that did not happen.",
 "A phone swapped right after the last CONFIRM opens the Champion only within 10 minutes of the close (F3); that path is checked in FR2.",
 "The finished Arsenal v Burnley Showdown must keep its numbers; old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/productionSharedTerminalClose.js", ["ptcScheduleAutomaticClose..ptcHistoryConverged", "ptcRequest", "ptcResolveContext..ptcRemoteActive", "ptcPublish..ptcLeaveEndedShowdown", "ptcSameFinalResult..ptcInstall"]),
  ("js/sparkTerminalClose.js", ["stcEntitledRivalry..stcRead"]),
  ("js/sharedTerminalClose.js", None),
  ("firestore.terminal-close-production.fragment.rules", None),
  ("js/productionSharedJourneyEntry.js", ["closeEndedThenNew..needsCareerStart", "closedHere..openClosedShowdown", "followClose..leaveIfEnded"]),
  ("js/productionSharedMultiSeasonProgression.js", ["pmspFinalSeason..pmspSackedNames", "pmspTerminalWitnessed", "pmspMarkChampionDue"]),
  ("js/turningPoints.js", None),
  ("js/seasonFinalV10.js", ["closedHistoryBound..sfTurningPoints", "sfEnsureTurning", "restoreFinal..renderFinal", "sfTurningMount", "renderGolden", "installChampionBack..sfRetryClosedHistory"]),
  ("js/sharedFinalReconciliation.js", None),
  ("js/productionSharedHistoryConvergence.js", ["phcAckHeld", "phcCachedTerminal..phcProviderOptions", "phcRefreshNow..phcFastPollDue"]),
 ]))

JOBS.append(dict(code="FR5", slug="POINTS_TRUTH",
 title="Points truth: every season, total, winner and career number exactly right on both phones",
 why="""
The scoring rules (unchanged in 3.0, and they must stay exactly so):
- Per season: Champions League 5, league title 3, domestic cup 1, performance bonus 1 (100 league points or 100 league goals), individual awards 1 (top scorer or top assist); **Europa League +3 only without the Champions League, never both**; **Prime Pack 4/3/2/1** by stage for at most ONE manager per season, or nobody. A perfect season is 15; a Golden Showdown is 150 over 10 seasons. There is NO 11 or 110 anywhere.
- No tiebreak anywhere: equal season or Showdown points are a DRAW.
- Sacked: points so far decide; the Sacked season still scores.
- Career totals, records and History add finished Showdowns only. The one finished Arsenal v Burnley Showdown must keep exactly the numbers it has today on History, totals, records and Legacy.
- **3.0 change W12 (#1583):** one Prime Pack tap spends exactly one guess, even when the answer is lost. Prime Pack also retries by itself when the connection comes back (#1626).
This job checks that the same published results give the same numbers on both phones, every time, from the season result form to the career screens.""",
 questions=[
 """**Season points.** From a published result, can any path give the wrong season points: Europa League and Champions League both counted, EL counted with CL, a performance or awards bonus applied twice, a Prime Pack award to both managers, to the wrong stage (4/3/2/1), or to a manager who did not guess right first? Do the client scoring, the canonical scoring, the Terminal Close scores and the Rules agree on every field, including a missing or `false` `europaLeague` and a Sacked season?""",
 """**Prime Pack award (W12, #1626).** Both managers right at the same instant, a guess sent as a stage ends, a lost answer, a retry after the connection comes back, a double tap, a phone clock minutes off: can a manager spend more than 2 guesses, lose a guess he never sent, get points from the wrong stage, or both get points? Can stage 5 (full reveal) still accept a guess? Points use the server clock only.""",
 """**Totals and winner.** Can the Showdown total, the winner or the DRAW come out differently on the two phones, or differ between Final Winner, Standings, History and career totals? Is there any tiebreak hidden in sorting or "best record" code (look at `seasonTiebreak` and `bestRecord` in sharedCareerAnalytics.js) that can turn equal points into a win anywhere a player sees it?""",
 """**Golden and perfect.** Is a perfect season exactly 15 and Golden exactly 150 over 10 seasons, never for 1/3/5 seasons, never 11/110, and never for a Sacked or ended-early Showdown? Can the Golden screen show for the wrong manager or for both?""",
 """**Career and the one finished game.** Can career totals, records or History count an unfinished, ended-early, never-joined or pre-r79 Showdown, miss or double-count a finished one, or change the numbers of the finished Arsenal v Burnley Showdown? Can a missing or unreadable season (network error) silently give a wrong total instead of a recoverable error?""",
 ],
 known=[
 "Scoring constants and the published result shape are frozen; a change of points is out of scope unless a code path disagrees with the rules above.",
 "Showdowns finished before r79, ended early, or never joined stay out of career totals and History, by design.",
 "The Prime Pack award uses the server clock; stage times are fixed in the Rules fragment.",
 "Old saves, older builds and mixed versions are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is IN scope.",
 ],
 files=[
  ("js/scoring.js", None),
  ("js/sharedCanonicalScoring.js", None),
  ("js/sparkSharedCanonicalScoring.js", None),
  ("js/productionSharedCanonicalScoring.js", ["pcscRequestContext..pcscRefresh"]),
  ("js/sharedSeasonResults.js", None),
  ("js/iconGuess.js", None),
  ("js/iconGuessStep.js", ["igsRecord..igsArrive", "igsApplyGuess", "igsPointsFor", "igsAsk..igsStage", "igsPlay"]),
  ("firestore.season-results-production.fragment.rules", None),
  ("js/sparkTerminalClose.js", ["stcEuropaLeague..stcCommitScores", "stcFinalize"]),
  ("js/sharedCareerAnalytics.js", None),
  ("js/sparkCompletedShowdownReader.js", ["csrEuropaLeague..csrResult", "csrAcknowledgedCommit..csrRead"]),
 ]))

JOBS.append(dict(code="FR6", slug="TRANSFER_WAR_SQUAD_LOCK_RACES",
 title="Transfer War and Squad lock races: one window, private until reveal, locks land once",
 why="""
Transfer War each season: a shared 15-minute window on the server clock, then each manager's private guesses (LOCK MY GUESSES) and signings (LOCK MY SIGNINGS), then the verdicts. Squad Management locks each manager's squad twice a season ("pre" after Chamber Men, which is his RRR board; "post" after the Transfer War), one create-only document per manager per stage. A player shot in this season's RRR (guessed) never joins a board and can NOT be signed again; the Special Player never comes from the manager's own club.
What 3.0 changed here:
- **Read cut B (#1611):** a manager's private Transfer War document, once it holds both locks, is treated as immutable and its copy is kept (`fsbImmutable`); after the first 3 minutes of waiting on the partner's lock, the waiting phone trusts a healthy listener (a server confirmation every 2 minutes, not every 30 s). A listener that drops or serves cache is unhealthy at once and the 15 s check reads fresh again.
- **W2 (#1590)** counts his own locked guesses/signings as seen on a fresh phone (no replay); **W3 (#1592)** resends a lock tap once after a reload, only in the same phase with his lock still open; **#1626** retries by itself when the connection comes back; **W8 (#1588)** bridges the Squad rival-lock listener (`sqsWatch`) with server reads while it serves cached copies.""",
 questions=[
 """**Locks land once.** Can LOCK MY GUESSES or LOCK MY SIGNINGS land twice, never land, or land in the wrong phase: a double tap, the W3 resend after a reload, the #1626 automatic retry, both managers locking at the same instant, a lock sent as the window expires, a phone clock minutes off? Can a server refusal (late or out of phase) leave a phone stuck with no way forward, or show success that did not happen?""",
 """**Cut B stale copies.** Can the kept copy of a private role document (`fsbImmutable`), or the trusted listener after 3 minutes, make a phone keep showing WAITING after the partner's lock landed, or show the partner's verdicts / the next phase from a stale copy? Is the "never changes again" claim true for every normal write path in the Rules fragment below?""",
 """**Privacy.** Can either manager's private guesses or signings be shown, read or inferred by the other before the game reveals them (verdict rows, outcome cards, drafts in storage, a fresh phone's replay, the squad board), in normal play?""",
 """**Blocked players.** Can a player shot in this season's RRR, or one already signed, be signed again? Can namesakes (two players with the same name) block or admit the wrong man? Can the Special Player come from the manager's own club, or appear on a squad board?""",
 """**Squad locks.** Can a "pre" or "post" squad lock be written twice, never be written, or be built from the wrong season or pool (11 starters + 4 bench from his own club, the shot player out, kept signings in)? Can the W8 bridge (`sqsWatch`) step backwards, read without end, or leave Nik on "Squad locked" for good after Daniel locked? Do the Rules refuse any normal lock?""",
 ],
 known=[
 "The 15-minute clock is the server clock; a phone with a wrong clock is measured again (W7).",
 "The verdicts show once on a fresh phone, by design (W2).",
 "Squads may shrink to 14 by season 10 when a club runs out, by design.",
 "Prime Pack and Chamber Men have their own packets; look and layout are out of scope.",
 "Old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/productionSharedTransferChallenge.js", ["pstcEnsureServerClock", "pstcProviderOptions..pstcRefresh", "pstcErrorText", "pstcMutate..pstcSavedRetry", "pstcClearRole..pstcResetForContext", "pstcBuildGuesses..pstcBlockedText", "pstcBuildSignings", "pstcTick..pstcWatchWait"]),
  ("js/sparkSharedTransferChallenge.js", ["stspNormalizeGuesses..stspNormalizeSignings", "stspOutcome..stspMutate", "stspReadRouletteSeason"]),
  ("js/sharedTransferChallenge.js", None),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferNewOperationValid..ssjrTransferValidLedgerUpdate", "ssjrTransferPrivateExactKeys..ssjrTransferPrivateUpdateValid", "ssjrTransferPrivateReadable", "match /transferChallenges/{transferId}"]),
  ("js/sparkPrivatePairing.js", ["fsbImmutable"]),
  ("js/squadSheetStep.js", ["sqsWatch..sqsEvents", "sqsShotPids..sqsBuild", "sqsScreen..sqsRun"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrSquadSheetCreateValid", "match /squadSheets/{sheetId}"]),
 ]))

JOBS.append(dict(code="FR7", slug="CHAMBER_MEN_RUSSIAN_ROULETTE",
 title="Chamber Men and Roster Russian Roulette: turn by turn, bullets = goals, one pull a season",
 why="""
The first two steps of every season, and their rules:
- **Chamber Men:** a 7-kick shootout each, turn by turn on one shared record (`rivalries/{rid}/chamberMenRounds/season_N`, one pick letter per kick per manager, appended only by its owner). A kick not picked in time is a MISS (14.6 s after the rival's kick); a tab crash or a lost 3D context is a miss too, never a re-take (Nik's choice, W6). Each goal loads one bullet into the OPPONENT's RRR gun.
- **Roster Russian Roulette (RRR):** each manager's "pre" squad (XI and subs 1-4) is his board; ONE trigger pull per season, and the cylinder lands uniformly at random on 7 holes, never back on the start hole. A shot player is out for that season's boards and can never be signed in the Transfer War. The roulette's last tap writes the manager's spin mark, which W2 uses on a fresh phone to skip Chamber Men, the pre-squad step and RRR (#1590).
- **3.0 changes:** W8 (#1588) bridges the Chamber Men and Prime Pack round listeners (`cmsWatch`, `igsWatch`) with server reads every 2.5 s while their stream serves only cached copies (a read in flight when the listener comes back is dropped; the screen never steps back). W5 (#1577) clears page memory between Showdowns.""",
 questions=[
 """**Turn order and kicks.** Can a manager kick twice in a row, kick out of turn, lose a kick he made, get a kick recorded that he never made, or see the shootout freeze on both phones ("kick 3 · waiting for Daniel" while Daniel waits for Nik)? Cover both phones tapping at the same instant, a double tap on LOCK IN, a retry after a network error, a reload or kill mid-kick, the W8 bridge read racing a listener delivery, and a phone clock minutes off.""",
 """**Misses and the deadline.** Is a kick not picked in time ALWAYS a miss, decided from the shared record and the server clock, the same on both phones? Can a crash or lost graphics context ever become a re-take, a goal, or a stall? Can the deadline be judged from one phone's local clock so the two phones disagree?""",
 """**Bullets = goals.** Can the opponent's gun get a different number of bullets than the goals scored (counted twice after a reload, missed after a fresh phone, taken from the wrong season)? Are the 7 holes, the cylinder and the result the same on both phones?""",
 """**One pull, uniform, never the start hole.** Can a manager pull twice in a season (reload, two tabs, retry, fresh phone), never get to pull, or have the pull's result change after a reload? Is the landing uniformly random over the 7 holes and never the start hole, from a seed both phones share? Can the spin mark be written before the pull's result is fixed (so a fresh phone skips a pull that never happened)?""",
 """**Who is shot, and what follows.** Can the shot player be the wrong one (namesakes, the Special Player, a player already gone), stay on a later board, or be signable in the Transfer War? Do the Rules refuse any normal kick, spin or roulette record, or accept a second one?""",
 ],
 known=[
 "A crash or lost context in Chamber Men is a missed kick, by design (Nik's choice, W6); no grace re-take.",
 "Without WebGL the roulette shows its no-3D path; phones free painted canvases after upload, and a lost context there hands over to the result card instead of rebuilding (by design).",
 "Look, camera, kits and animation are out of scope.",
 "Old saves, older builds and mixed versions are out of scope (pre-launch).",
 ],
 files=[
  ("js/chamberMen.js", None),
  ("js/chamberMenStep.js", ["cmsKeep..cmsWatch", "cmsCylinders", "cmsGoal", "cmsRun..cmsAskRetry", "cmsPlay"]),
  ("firestore.season-results-production.fragment.rules", ["ssjrChamberShape..ssjrChamberUpdateValid", "match /chamberMenRounds/{seasonId}"]),
  ("js/rosterRoulette.js", ["rrStream..rrTurn", "rrSavedHit..rrOutcome", "rrForSeason"]),
  ("js/rosterRouletteStep.js", ["rrsDecide", "rrsAsk..rrsReadError", "rrsListen", "rrsResult", "rrsVersionStop..rrsRunBeforeTransfers"]),
  ("js/productionSharedTransferChallenge.js", ["pstcChamberMenFirst", "pstcRouletteFirst", "pstcRouletteServices..pstcRememberOutcome", "pstcOwnSpinSaved", "pstcMarkSpun"]),
  ("js/sparkSharedTransferChallenge.js", ["stspSpinEntries..stspSpinMarks", "stspMarkSpun"]),
  ("firestore.transfer-challenge-production.fragment.rules", ["ssjrTransferSpinShape..ssjrTransferRouletteRecordCreate"]),
 ]))

JOBS.append(dict(code="FR8", slug="START_UP_AND_UPDATES",
 title="Start-up and updates: the right build, the right clubhouse, no flash, nothing blocks a step",
 why="""
How the game starts and updates, and what 3.0 adds:
- **Service worker:** the static site runs from a versioned shell cache (`RUNTIME_REVISION`); Team V pictures load on first view into a per-revision image cache; an update is installed in the background and applied by js/offlineApp.js when it is safe (`autoUpdateSafe`), never in the middle of a step. A forced revision (rollback) can pick a retained runtime. 3.0.0 bumps the revision; both phones must end up on the same build, but mixed versions are out of scope (pre-launch).
- **Reus Gate:** the loading screen stays until the next screen is really ready (Home's sheets, fonts, plates and top bar; a pending resume; a live game's resume; a fresh device's Champion run; League Roulette's first drawn frame), and every hold is bounded by the 15 s startup cap (js/ssjr.js) or the 15 s screen hold (`LOAD_HOLD_MAX_MS`, js/v10Screens.js).
- **Clubhouses (premium only):** 11 material clubhouses (Wooden, Platinum (key `silver`), Black Steel (`black`), Graphite (`matte`), Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise). Each device keeps its pick in localStorage (`cmsClubhouseTheme`); an inline script in index.html sets it before any sheet or picture is asked for and rewrites `plates-hc/` and `r78-marble-tile` urls to that clubhouse, so no room ever paints in the wrong clubhouse or in an old low-quality version, and nothing flashes. The picked clubhouse's loading room is preloaded first.
- **Phoenix rise (#1581, js/flightRecorder.js):** after a reload or crash recovery, players see only a 1-second phoenix rise over the loading status; the Flight Recorder behind it is silent (no page, no plaque). The rule for every new feature: it never sits between two game steps, and if it fails the game goes on.""",
 questions=[
 """**Stuck or skipped start.** Can any gate in js/ssjr.js or js/v10Screens.js (Reus Gate, resume gate, live-game gate, champion gate, league gate, the screen pending hold) hold the loading screen longer than its 15 s cap, never release it, or release it onto an empty, half-drawn or wrong screen (Home flashing before the resume lands)? Can a gate wait on a promise that never settles, or on an element that never appears?""",
 """**Updates mid-game.** Can a service-worker update of this same build apply in the middle of a step (a kick, a Prime Pack stage, the Transfer War window, Season Results, the commit), reload a page with a tap in flight, leave the shell and its pictures or data on different revisions, or loop (reload after reload)? Can `chooseNavigationRuntime` or a forced revision serve a stale shell after the new one is active?""",
 """**Clubhouse and no flash.** With each of the 11 clubhouses picked: can any room, plate, marble tile or loading room paint first in Wooden or in another clubhouse, or load an old low-quality picture (premium only)? Check that every clubhouse key in the index.html script, the service worker (`THEMED_LOADING_PATH`, `UNVERSIONED_SHELL_ASSET_PATHS`) and Settings agrees (a clubhouse missing from one list falls back silently). Can a picture that fails to load hold a screen for good?""",
 """**Phoenix rise.** Can the rise or the Flight Recorder delay, cover or block a step (a button, a timer, the loading screen's release), write to Firebase, throw into the boot, or show on a normal cold start? Does it cost any Firebase read?""",
 """**Offline and first visit.** On a first visit, offline, or with the image cache evicted: does every start path land on a usable Home or a clear error screen within the cap, with no screen covered or dimmed?""",
 ],
 known=[
 "The Reus Gate and screen holds are capped at 15 s by design; after the cap the cover drops as it does today.",
 "Pictures are cache-first per revision; the first view of a screen in a new revision fetches its pictures (by design).",
 "The Story site (chronicle/) and the Device check pages always come from the network, by design.",
 "Look, colour and layout are out of scope; only wrong-clubhouse, old-version or missing pictures and flashes count.",
 "Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); both phones run this build.",
 ],
 files=[
  ("service-worker.js", ["line:/^const RUNTIME_REVISION/ .. line:/^const UNVERSIONED_SHELL_ASSET_PATHS/", "line:/^const UNVERSIONED_SHELL_ASSET_PATHS/ .. line:/^\\]\\);/", "compareRuntimeRevisions..unversionedShellResponse", "line:/self\\.addEventListener\\(\"install\"/ .. line:/self\\.addEventListener\\(\"activate\"/", "/self\\.addEventListener\\(\"fetch\"/"]),
  ("js/offlineApp.js", ["autoUpdateSafe..scheduleAutoApplyUpdate", "waitForUpdateInstallation..activateWaitingUpdate", "observeRegistration..registerOfflineApplication", "initializeOfflineApplication"]),
  ("js/ssjr.js", ["line:/const checkHome=/ .. line:/const home=v10\\(\\)/"]),
  ("js/v10Screens.js", ["line:/STYLE_TIMEOUT_MS=/ .. line:/LOAD_HOLD_MAX_MS=/", "vsImagePending..vsPlates", "vsOnScreenShown"]),
  ("index.html", ["line:/R99-01 clubhouse themes/ .. line:/^\\}\\)\\(window,document\\);/"]),
  ("js/settings.js", ["settingsClubhouseHintText..createClubhouseControl"]),
  ("js/flightRecorder.js", ["observe..steps", "statusLine..rise"]),
 ]))

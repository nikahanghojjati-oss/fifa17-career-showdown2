# r101 hunt round 2: bounded Fable hunts G1-G12 (read-only)

Nik 2026-12-01 21:25 UTC: "after Opus high verifies any fix-check finding run dozen more bounded fable jobs in most bug prone sections of game to see if there are any real gameplay bug that would block or glitch the game".
Lead: "Team G lead: r101" (cmsg_01Ff3pP27ri7Tiri5zxvNHhKWpkGVmvVUrb2HY6KvdNd8G). Build brief: /mnt/project-files/gameplay/r101/hunts2/BUILD_BRIEF.md.

Each hunt is ONE read-only Fable 5.2 HIGH thread on ONE narrow area. Its packet (52-68 KB) carries the house rules, threat model, 5 questions, the Known list for that area (from /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md incl. "r101 hunts H1-H4", and the FC1-FC3 fix-check reports) and line-numbered excerpts of 3-6 files at the pin.

## Pin (lead, 2026-12-01 23:30 UTC)
- FINAL PIN: gameplay/r101 **81116952** (Nik asked to start sooner, as accurate as possible; #1693 is in). PR #1694 (FC follow-up) is still in its checks and is NOT in this pin. It fixes exactly these five, so treat them as KNOWN and do not report them: FC1-01 trophy retry delay rounding (seasonFinalV10), FC2-02 stale "continued into" note opening an old season's review, FC3-01 browsing restarting the results wait's fast 15 s window, FC3-02 the old-page reload test sampled only every 15 s, FC3-03 Date.now() in the results/commit wait checks.
- **G1, G2, G11, G12 are pinned at PR #1694's head 5ad31fb7** (lead, 23:36 UTC): that is the exact code that merges into r101 once its checks finish, so these four read the final code. The #1694 five are FIXED in this pin; do not report them.

- The packets must be pinned at the final gameplay/r101 head AFTER the fix-check follow-up merges (#1693 backup check, the FC follow-up PR). The lead gives the SHA; rebuild with ONE command:
  `git -C <gameplay checkout> checkout <SHA> && python3 r101-fable/round2/build_g.py <gameplay checkout> r101-fable/round2 <SHA>`
- The build stops if a named function is gone (rename noticed, not silently dropped). `?name` entries are optional (G1's `pssrWaitCheck` arrives with #1693). Any packet over 70 KB is flagged OVER.
- The first line of each packet's "Code" section names the commit it was cut at. Do not run a hunt on a packet whose commit is not the lead's final pin.

| Hunt | Area | Packet (audit-packets r101-fable/round2/) | Report file |
|---|---|---|---|
| G1 | Season Results entry, edits, Sacked, publish, privacy | G1_SEASON_RESULTS_ENTRY_PUBLISH.md | /mnt/project-files/gameplay/r101/hunts2/G1_REPORT.md |
| G2 | Season Commit, acknowledgements, CONTINUE (#1596 wait check) | G2_SEASON_COMMIT_ACK_CONTINUE.md | .../G2_REPORT.md |
| G3 | Transfer War window and server clock | G3_TRANSFER_WAR_WINDOW_CLOCK.md | .../G3_REPORT.md |
| G4 | Transfer War guesses, signings, LOCK, privacy, refusals | G4_TRANSFER_WAR_GUESSES_SIGNINGS_LOCK.md | .../G4_REPORT.md |
| G5 | Squad Management board engine | G5_SQUAD_MANAGEMENT_BOARD.md | .../G5_REPORT.md |
| G6 | Prime Pack | G6_PRIME_PACK.md | .../G6_REPORT.md |
| G7 | Chamber Men | G7_CHAMBER_MEN.md | .../G7_REPORT.md |
| G8 | Roster Russian Roulette | G8_ROSTER_RUSSIAN_ROULETTE.md | .../G8_REPORT.md |
| G9 | League Roulette and Ball Game | G9_LEAGUE_ROULETTE_BALL_GAME.md | .../G9_REPORT.md |
| G10 | Pairing, JOIN, sign-in/out, Remote Joining | G10_PAIRING_JOIN_SIGN_IN.md | .../G10_REPORT.md |
| G11 | Resume, reload, swapped phone, tap memory | G11_RESUME_RELOAD_SWAPPED_PHONE.md | .../G11_REPORT.md |
| G12 | End of Showdown, Final Winner, History | G12_END_OF_SHOWDOWN.md | .../G12_REPORT.md |
| G13 | New Showdown and Career Start | G13_CAREER_START_NEW_SHOWDOWN.md | .../G13_REPORT.md |
| G14 | END SHOWDOWN and Sacked fired mid-step | G14_SACKED_AND_END_SHOWDOWN_MID_STEP.md | .../G14_REPORT.md |
| G15 | Standings, History and career screens | G15_STANDINGS_HISTORY_CAREER.md | .../G15_REPORT.md |
| G16 | Two tabs / two devices of one manager | G16_TWO_TABS_TWO_DEVICES.md | .../G16_REPORT.md |
| G17 | Silent listeners, offline-online | G17_LISTENER_DEATH_OFFLINE_ONLINE.md | .../G17_REPORT.md |
| G18 | Composed Firestore Rules vs normal writes | G18_COMPOSED_RULES_NORMAL_WRITES.md | .../G18_REPORT.md |
| G19 | Screen order, nav locks, Reus Gate | G19_SCREEN_ORDER_NAV_LOCKS.md | .../G19_REPORT.md |
| G20 | Long Showdowns: 10 seasons, Golden, season-10 close | G20_LONG_SHOWDOWNS_TEN_SEASONS.md | .../G20_REPORT.md |

## G13-G20 (lead 2026-12-01 23:28 UTC; Nik: more simultaneous hunts, bounded like Playground jobs)
- Pinned at gameplay/r101 81116952 (42-67 KB each). G13-G19 cut no #1694 file. G20 cuts js/seasonFinalV10.js (GOLDEN + goldenFrame..goldenCourse only); built again at #1694 head 5ad31fb7, its packet is byte-identical apart from the commit line, so it does not need to wait. Rebuild only these: `python3 r101-fable/round2/build_g.py <checkout> r101-fable/round2 <SHA> G13 G14 G15 G16 G17 G18 G19 G20`.

## Thread instructions (the same for each hunt)
1. `git fetch origin audit-packets` and read your packet in full with `git show origin/audit-packets:r101-fable/round2/<file>`. The packet text is your whole task.
2. Do not open any other file (not even the ledger: the packet's Known list already holds it), run tests, browse the repo, or write code. The excerpts carry real line numbers at the pin; cite them.
3. Name findings G<n>-NN (G1-01 ...). Only real, normal-play breaks that block or visibly glitch the game, with an exact sequence, each marked TRACED or UNSURE. At most 5 findings; stop after 2 TRACED P0/P1. "NO BUG FOUND" is a valid answer.
4. Write the report to your report file. Then send the r101 lead thread (cmsg_01Ff3pP27ri7Tiri5zxvNHhKWpkGVmvVUrb2HY6KvdNd8G) one short message: verdict, finding count by severity, report path. Then stop.
The lead routes each finding to Opus high to verify against the code (emulator replay where the code alone can't settle it) and fix.

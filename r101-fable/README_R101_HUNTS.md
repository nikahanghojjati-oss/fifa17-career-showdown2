# r101 Fable hunts H1-H4 (read-only), pinned at gameplay/r101 832607b0

Nik 2026-12-01 16:29 UTC: "go", run after the P3 fixes merged (#1691 merged 18:3x UTC as 832607b0).
Each hunt is ONE read-only Fable 5.2 HIGH thread. It reads only its packet file(s) below, plus the ledger of
already-known findings, and writes one report. No repo browsing, no test runs, no code changes, no PRs.

| Hunt | Area | Packet(s) on audit-packets r101-fable/ | Report file |
|---|---|---|---|
| H1 | Season end and next season | FR1_SEASON_COMMIT_NEXT_SEASON.md | /mnt/project-files/gameplay/r101/hunts/H1_REPORT.md |
| H2 | Transfer War and squad lock | FR6_TRANSFER_WAR_SQUAD_LOCK_RACES.md | /mnt/project-files/gameplay/r101/hunts/H2_REPORT.md |
| H3 | Resume, reload and updates | FR2_RESUME_SWAPPED_KILLED_FRESH_PHONE.md + FR8_START_UP_AND_UPDATES.md | .../H3_REPORT.md |
| H4 | End of a Showdown and points | FR4_END_OF_A_SHOWDOWN.md + FR5_POINTS_TRUTH.md | .../H4_REPORT.md |

## Thread instructions (the same for each hunt)
1. `git fetch origin audit-packets` and read your packet file(s) in full with `git show origin/audit-packets:r101-fable/<file>`. Treat the packet text as your whole task: house rules, threat model, questions, Known list, finding format.
2. Also read /mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md once: anything listed there (fixed, closed, P3 or not a bug) is KNOWN; do not report it again unless the r101 code shows it is back.
3. Do not open any other file, run tests, browse the repo, or write code. The excerpts carry real line numbers at the pin; cite them.
4. Name findings H<n>-NN (H1-01 ...). Only real, normal-play breaks with an exact sequence; mark each CONFIRMED-BY-READING or UNSURE. No findings is a valid answer.
5. Write the report to your report file, then send the r101 lead thread (cmsg_01Ff3pP27ri7Tiri5zxvNHhKWpkGVmvVUrb2HY6KvdNd8G) one short message: finding count by severity + the report path. Then stop.
The lead routes each finding to Opus high to verify (emulator replay where the code alone can't settle it) and fix.

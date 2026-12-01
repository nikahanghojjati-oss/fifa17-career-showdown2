# r101 Fable fix check FC1-FC3 (read-only, bounded)

Nik 2026-12-01 19:23 UTC: "after you finished the fixes run another round of bounded fable jobs on fixes to make sure they hold up and won't break anything else".
The fixes: PR #1692 (hunt findings H1-H4) and PR #1693 (the Season Results backup check, hunt H1 lead), both into gameplay/r101.
Run this round ONLY once both PRs are final: Gate green and Codex clean. If a head moves, rebuild first:
`FC_RESULTS_PR=1693 python3 r101-fable/fixcheck/build_fc.py <gameplay checkout> r101-fable/fixcheck` (it pins each PR's head; heads.json records them).

Each check is ONE read-only Fable 5.2 HIGH thread. It reads only its packet (29-45 KB, under a third of a hunt packet). It does not browse the repo, run tests, write code or open PRs.

| Check | Fixes checked | Packet (audit-packets r101-fable/fixcheck/) | Report file |
|---|---|---|---|
| FC1 | H4-01 Terminal Close rebind, H3-05 / H4-04 steady clocks | FC1_TERMINAL_CLOSE_REBIND_AND_STEADY_CLOCKS.md | /mnt/project-files/gameplay/r101/hunts/FC1_REPORT.md |
| FC2 | H2-01 squad board read, H4-02 "Not him.", H1-01 tap note role, H1-02 swapped phone hold | FC2_SQUAD_READ_PRIME_PACK_TAP_NOTES.md | .../FC2_REPORT.md |
| FC3 | H3-01 / H3-02 update reload, H1 lead Season Results backup check (#1693) | FC3_UPDATE_RELOAD_AND_RESULTS_WAIT_CHECK.md | .../FC3_REPORT.md |

## Thread instructions (the same for each check)
1. `git fetch origin audit-packets` and read your packet in full with `git show origin/audit-packets:r101-fable/fixcheck/<file>`. The packet text is your whole task: house rules, threat model, the two questions, the Known list, and the report format.
2. Do not open any other file, run tests, browse the repo, or write code. The excerpts carry real line numbers at the pinned heads; cite them.
3. Name new findings FC<n>-NN. Report only real, normal-play breaks with an exact sequence, each marked TRACED or UNSURE. At most 5 findings; stop after 2 TRACED P0/P1. "FIX HOLDS" with no findings is a valid answer.
4. Write the report to your report file. Then send the r101 lead thread (cmsg_01Ff3pP27ri7Tiri5zxvNHhKWpkGVmvVUrb2HY6KvdNd8G) one short message with the verdict, the finding count by severity and the report path. Then stop.
Opus high ("Verify and fix the hunt findings" thread) verifies each finding against the code and fixes the confirmed ones.

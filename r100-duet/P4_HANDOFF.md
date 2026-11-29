# P4 hero faces: handoff (Duet, 2026-11-28 22:15 UTC; states updated 2026-11-29 02:40 UTC)

**Status: done. Every picked fix is merged into gameplay/r100 for 3.0; no P4 PR is open.**

Study board: https://claude.ai/artifact/3EnYcCsfvWzgCuuCPSdpid (Nik's private page; the crops behind it are in Nik's project folder under p4/).
Nik says the job is in 3.0 (2026-11-28 21:46 UTC). Nothing below was merged by Duet; the lead merges.

| F-id | What | State | PR / branch, head |
| --- | --- | --- | --- |
| F-1 | Legacy Nik | merged (Nik, 2026-11-27) | #1639, claude-duet/p4-faces-legacy-nik 9da81104d |
| F-2 | Transfer Nik | dropped by Nik (no try beat today's) | #1646 closed, claude-duet/p4-faces-transfer-nik e9ac5197d |
| F-3 | League Roulette hair cut-off | merged (lead, 9424133f) | #1634, claude-duet/p4-faces-league-hair 4e5b00f91 |
| F-4 | Transfer Daniel | left as today (code did not improve likeness) | none |
| F-5 | Squad Nik, eyes and skin | merged (c18847c8a, 2026-11-29 01:54 UTC) | #1661, claude-duet/p4-faces-squad 03315f8c4 |
| F-6 | Squad Daniel face | merged (same as F-5) | #1661, claude-duet/p4-faces-squad 03315f8c4 |
| F-7 | Golden bust cracked skin | merged (ab5ad2123, 2026-11-29 00:06 UTC) | #1659, claude-duet/p4-faces-skin 72e0fc5eb |
| F-8 | Gazette Nik | not picked by Nik | none |
| F-9 | Board room Nik skin | merged (same as F-7) | #1659, claude-duet/p4-faces-skin 72e0fc5eb |
| F-10 | League Roulette hair edge | merged (7d92db41e, 2026-11-29 00:42 UTC) | #1660, claude-duet/p4-faces-league-hair-edge f932d0e3e |
| F-11 | Archive Daniel | Nik's ChatGPT face, in 3.0 on Nik's word; merged into gameplay/r100 06:44 UTC as eba7e2a14 | #1666, claude-duet/p4-faces-archive-daniel acb3969db (merged) |
| F-12 | Gazette Daniel | left as today (code did not improve likeness) | none |
| F-13 | Statistics Daniel | Nik's ChatGPT face with a smooth cheek fix, in 3.0 on Nik's word; base-merged after F-11 (N-54), ready, Codex asked; waits on Gate and the lead | #1668, claude-duet/p4-faces-statistics-daniel ff10d5558 |

All three open PRs pass npm run test:contracts 426/426 locally on their heads, over gameplay/r100 212333a1b (Lapis), and cover all six clubhouses (black, emerald, lapis, matte, ruby, silver).

## What the next lead needs to finish

- #1659, #1660, #1661: merge each on a green Gate (N-11). #1661 must be ready, green and Codex-clean by 03:00 UTC to make 3.0, else post-3.0.
- All three regenerate tools/clubhouse-themes/PREMIUM_FILES.json and the pins in tests/contracts/v10-foundation-contracts.cjs, so the second and third to merge will conflict there. Fix: merge gameplay/r100 into the branch, re-run `python3 tools/clubhouse-themes/pin.py` and `manifest.py`, keep both sides' sha256 lines in the foundation contract, run `npm run test:contracts`, push once.
- If a new clubhouse lands before a PR merges, that PR re-runs paint.py for its room (BOARD for #1659, BOX V4 for #1660, COACHES for #1661), then pin.py and manifest.py (N-3, N-10).
- Themed copies must stay paint.py's own build and must not be listed in P4_*_NEVER_SLIMMER.json (contract N3, lead A-41); fixtures list Wooden files only.
- If a Wooden file in #1661 is ever rebuilt, re-run tools/hero-faces/never_slimmer.py for both P4_F5_SQUAD_NIK (side right) and P4_F6_SQUAD_DANIEL (side left) with --before 212333a1b, since both fixtures pin the same files.
- Note for B7: paint.py, the masks and PREMIUM_FILES.json's rules are unchanged by P4; only regenerated outputs.
- Lessons: every Home-anchored try drew Nik heavier and older; Nik's own ChatGPT chat-mode edit of the room crop, one picture in one go with a strict likeness lock, worked first time for F-5 and F-6.

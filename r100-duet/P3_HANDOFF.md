# P3 clubhouse handoff (N-52)

One section per clubhouse window.

## Viola (#1667), written 2026-11-29 08:25 UTC by the Viola window

- **PR:** #1667 `claude-duet/p3-viola` → `gameplay/r100`. **DRAFT.** Queue slot 5 (N-48), after #1668 F-13 and #1664 Amethyst.
- **Exact head:** `b2d5b37840582ee0bb8b362ffdcdd82a309e157f` (b2d5b378). Last base merge in it: r100 `c18847c8` (commit 09cf2054e). Nothing pushed after Q-52.
- **Gate:** `seal` red only because the PR is a draft; every lane is skipped ("Showdown Gate does not run on draft pull requests"). The Gate has never run on this PR.
- **Codex:** "Didn't find any major issues" on `866f38b430` (03:43 UTC). Commits 09cf2054e and b2d5b378 are not yet Codex-reviewed.
- **Open FIXes:** none naming #1667 (checked to 08:22 UTC).
- **Mergeable:** GitHub says `dirty` against tip `eba7e2a1`. A dry merge conflicts only in `tests/contracts/v10-foundation-contracts.cjs` (pins), `tests/fixtures/team-v/P4_F1_LEGACY_NIK_NEVER_SLIMMER.json` and `tests/fixtures/team-v/P4_F3_LEAGUE_HAIR.json`. Keep both sides, then let pin.py rewrite the pins.
- **Local checks on b2d5b378 (all green):** v10-foundation 20/20, r99 12/12, r100-p4-hero-faces 290, own-art viola + amethyst + rosequartz, Archive A-41 exact rebuild 45/45, planted FAILs 6/6 caught. Board shots prove `#leagueWheel.lr3d-on`, `html.lr3d-room` and a WebGL canvas in `.lr3dHost` (DROP BALL board).
- **Coverage table (N-49):** NOT built on the new tip yet. It must be built after the base merge below.
- **Art:** all Viola art locked (8/10 bar). Board approved by Nik 03:35 UTC. Nothing waits on Nik.

### Next steps when the desk posts Viola's tip (after #1664 merges), ONE push

1. `git fetch origin +refs/heads/gameplay/r100:refs/remotes/origin/gameplay/r100 +refs/heads/claude-duet/p3-viola:refs/remotes/origin/claude-duet/p3-viola` (a plain `git fetch origin gameplay/r100` does not move the tracking ref in this clone).
2. `git checkout claude-duet/p3-viola && git merge --no-ff origin/gameplay/r100`. Resolve the three files above keeping both sides.
3. `python3 tools/clubhouse-themes/paint.py` (needs cv2, about 10 to 15 min). It repaints every clubhouse: keep only `viola/` changes (Archive Daniel F-11, Board F-13, Box V4, Coaches). `git checkout -- <other clubhouses' plate paths>` for the rest. Never commit `visual-assets/v10_1/plates-v2/ENV_SETTINGS_PLATE_V2_2X.webp` or `ENV_SETTINGS_PHONE_V2.webp`.
4. Add the `viola` key to the r100-p4-hero-faces contract (same place the rosequartz and amethyst keys sit).
5. `python3 tools/clubhouse-themes/panel_tiles.py`, `finish.py`, then `pin.py` and `manifest.py` (PREMIUM_FILES.json).
6. Checks: `npm run test:contracts`, own-art for viola, r100-p4-hero-faces, League 3D board shot, `reproduce_archive.py` (A-41 rebuild) and `reproduce_archive.py --prove-plants viola`.
7. Build the N-49 coverage table: per plates-hc folder (Archive, Board, Box V4, Coaches), throwaway worktree, re-run paint.py, compare hashes; every cell must be "same".
8. `git -c push.negotiate=true push origin claude-duet/p3-viola`, mark #1667 ready (REST `POST /repos/{owner}/{repo}/pulls/1667/ccr/ready_for_review`; GraphQL is blocked), comment `@codex review`, post REPORT here with head + table. Never merge; the lead merges.

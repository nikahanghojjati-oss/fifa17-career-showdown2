# Career Mode Showdown 3.1.0 (r101): fixes after Phoenix; the clubhouse at the top of Settings, every surface in its clubhouse (v3.1.0 runtime r101)

Application version: `v3.1.0`  
Runtime asset revision: `3.1.0-r101` (Nik picked "3.1.0" on the r101 lead's card, 2026-12-01 23:32 UTC)  
Previous known-good runtime: `3.0.0-r100`

r101 is the first release after 3.0.0 "Phoenix", which went live on 1 December 2026 at 03:24 UTC (10:24 PM Boston on
30 November, main 540258f0). It is a fixes release: what Nik asked for on 3.0.0, and what the after-3.0 list and the r101 hunts
found. This file is the release record. The list below is every pull request merged into gameplay/r101 since 540258f0
(#1687 to #1694, the last merging as 16a74957), and this release's version bump (the PR that adds this file).

## Release day: both footers first

The game has not launched yet (Nik, 2026-11-24, and again 2026-12-01: 3.0 going live does not count as launched): no backward
compatibility, no mixed versions, no migration of old saves or in-progress games. The one finished Showdown in History (Arsenal
v Burnley) stays. So:

1. Nik types "merge r101"; the release merges into main; the site deploys. **The Rules do not change** (see below).
2. **Both phones show v3.1.0 in the footer before the first Showdown**, and so does the Chromebook. A phone that still says
   v3.0.0: open Home and wait a few seconds; it updates by itself. Do not start a Showdown with one phone on 3.0.0.

## What changed for the players

### Settings and the clubhouses

- **#1687 Settings: the clubhouse at the top** (merged 36428595): Settings opens on a slim clubhouse bar. Each of the eleven
  clubhouses is shown in its own colours with its lounge, its slab and a description before you choose; tapping one only
  previews it, and CHOOSE (name) is the one button that changes the clubhouse on this phone or laptop.
- **#1690 Settings: Account under the clubhouse** (9a917636): Account is the row right after the clubhouse bar; on desktop and
  tablet the cards of a row line up at the top and the bottom.
- **#1688 Every surface matches its clubhouse** (0006ff27): Wooden's panel marble was still the old black-and-gold marble on
  the music player, error and sign-in screens, the confirm box, notices, Legacy and the Trophy Room; it is now cut from the
  Wooden slab. About thirty panels that kept Wooden's black and gold in the other ten clubhouses (Career Statistics, Transfer
  War's glass boards, second buttons on Career Statistics and Squad Management, and more) take each clubhouse's own finish.
  The Story's marble follows the clubhouse too. The Russian Roulette room stays dark and untouched.

### Fixes

- **#1689** (36785b56): the Rule Book names the Special Player namesake rule (a manager cannot sign a player who shares the
  name of either Special Player). Behind the scenes, the billed-reads budget check gets time to finish.
- **#1691 After-3.0 fixes** (832607b0): one Prime Pack guess at a time when a manager has two tabs open, and a wrong guess never
  steps the Prime Pack back; the pairing code wait shows an expired code and stops; Remote Joining no longer stands down
  after a change it missed; an entry to a Showdown that has already closed opens the Champion screen; Chamber Men says
  "Time is up." and backs off its clock retries after a refusal.
- **#1692 Hunt fixes** (c22611de): TRY CLOSING AGAIN and START work again after an unconfirmed close whose session was replaced;
  a failed read can no longer bring a shot player back on a squad with two same-name signings; an old page (an update that
  answered late, or a second tab) reloads into the new version at its next safe moment on Home; a wrong Prime Pack guess
  after the rival's newer one says "Not him."; a swapped or fresh phone no longer skips the review, CONTINUE and Gazette of
  the season it finished; a phone clock set back no longer breaks the resume hold or the Final Winner trophy read.
- **#1693 Season Results backup check** (81116952): a phone that has confirmed its result and waits for the rival's now
  checks the shared result itself if the live listener goes silent, so "CONFIRMED · WAITING FOR ..." can no longer hang until
  a touch (Nik chose "Add the backup check", 2026-12-01 19:21 UTC).
- **#1694 Fix-check follow-ups** (FC1 to FC3, merged 16a74957): an old page waiting for its moment on Home re-checks as
  soon as its tab is shown again; the Season Results backup check keeps its wait when a manager browses away and back, and it
  and the season-commit backup check time themselves on the steady clock, so a phone clock set back neither pauses nor
  stretches them; a manager who played on elsewhere has his season note moved to the live season; the Final Winner trophy
  retry rounds its delay up.

### Rule Book and Story (this PR)

- No Rule Book change in this PR (#1689 added the namesake line).
- Story: Volume 29, one chapter, for 3.1.0; Edition 26.

## Firestore Rules: NO change this release

Composed on this head with `scripts/build-production-firestore-rules-with-persistent-pair.mjs --stdout`: sha256 8eb56137...,
the same as main 540258f0 (live 3.0.0, which composed the same file as 2.12.0). `firestore.spark.rules` is byte-identical too.
Nothing to deploy for the Rules.

## Reads and writes

CE2PG, 3 seasons, both managers on two browsers against the Firebase emulator, this head (296/296 checks, 0 problems):
**2,678 billed reads and 206 writes** (seasons 1,399 / 757 / 522; writes 120 / 58 / 28). 3.0.0 in the same harness (measured by
the r100 bump on its candidate d5f89552): 2,718 and 206 (1,434 / 742 / 542). Same writes; reads within the run-to-run spread (-40).
The one stated change is #1693's Season Results backup check. It runs only on a phone that has confirmed its result and waits
for the rival's, only while it waits: about 2 billed reads a check, every 15 s for the first 3 minutes, then every 60 s. In
#1693's measure that is about 9 billed reads for a 1-minute wait, 26 for 3 minutes, 41 for 10 and 84 for 30. In CE2PG both
managers confirm within seconds, so it barely shows. #1694 FC3-01 stops a browsing manager from restarting the 15 s window, so
it only lowers that. No other r101 change adds a read in normal play. Chrome 158 (the only Chrome in this container); the
local firebase pin 12.17.0.

## Update safety

A real service-worker update, 3.0.0 (main 540258f0) to 3.1.0 (this head), on a 390x844 phone, measured locally on a static
server that serves a picture asked for at its plain address with the 3.0.0 bytes (a stale CDN edge or HTTP cache, max-age=600
like GitHub Pages). No Firebase. Five clubhouses: Wooden, Platinum, Black Steel, Graphite and Ruby.

- **An open page takes the update by itself.** Two 3.0.0 tabs open on Home, 3.1.0 deployed, nobody reloads; tab A's update
  check finds it. Both tabs were on 3.1.0 after 3.4 to 4.2 s in all five runs. This is 3.0.0's own code doing it: each 3.0.0
  tab sees the waiting worker and applies it itself on Home (the Studio Z5 auto-update), so each one asked and each one
  reloads. #1692 H3-01/H3-02 and #1694 FC3-02 (a page taken over by a worker it did not ask for reloads at its next safe Home
  moment, and re-tests when its tab is shown) are 3.1.0 code, so they guard the update after this one; their contracts
  (r101-hunt-update-reload) prove them.
- **Retained cache:** the 3.1.0 worker keeps 3.0.0's shell and verifies it against 3.0.0's own list: 275 of 275, recovery
  target 3.0.0-r100. Offline pack 107 of 107.
- **Only the new pictures (Nik's rule):** 3.1.0 re-cuts one picture under the same name, Wooden's panel marble
  (css/r78-marble-tile.webp, #1688). Each 3.0.0 phone first held the old bytes; on 3.1.0, with the stale edge on, it got the
  new bytes in all five runs (old 0), and an audit of every picture in the 3.1.0 caches found no old one.
- **First frame:** the clubhouse attribute is set on the first frame of the 3.1.0 page in every clubhouse (no Wooden flash);
  the loading room is the clubhouse's own; no picture from another clubhouse loads.
- **Offline:** an offline reopen reaches Home on 3.1.0 in all five.
- **Rollback, stated truthfully:** no player screen reaches it (window.requestPreviousOfflineRuntime only). A rollback to
  3.0.0 shows 3.0.0 as it shipped, including its old Wooden panel marble (the one #1688 replaced); every clubhouse pick is kept,
  because 3.0.0 has all eleven. Clearing the rollback returns to 3.1.0 with the new marble.

## Version bump

- `3.1.0-r101` in service-worker.js (RUNTIME_REVISION), index.html (asset revision, every ?v= pin, footer v3.1.0),
  js/app.js (APP_VERSION 3.1.0), js/gfxTier.js (BUILD), js/menuExperience.js, manifest.webmanifest, package.json and
  package-lock.json.
- PREVIOUS_RUNTIME_REVISION `3.0.0-r100`. New fixture tests/fixtures/shell-paths/3.0.0-r100.json: the 275 SHELL_PATHS of main
  540258f0. service-worker.js is byte-identical between 540258f0 and gameplay/r101, so SHELL_PATHS_ADDED_SINCE_PREVIOUS and
  SHELL_PATHS_REMOVED_SINCE_PREVIOUS are both empty (275 paths). No clubhouse picture is precached.
- Contracts moved on: r78 R4c (previous list sha 207faddb, 275 paths), r86 RR3/RR4, r87 UR3/UR5 and new UR20, r79, v10-club,
  v10-rules-settings, v10-foundation F9/F9b/F10 (index.html sha e6fc45fd).
- Startup gzip 33,993 of 34,000 (3.0.0: 33,992; the version strings only).

## Tests on this branch

- Full product contracts (`run-selected-product-contracts --all`) on the bump tree with #1694 merged in: 453 of 457 passed. The
  four failures were fixed or re-checked on this head: two contracts need the record's "What did not change" and SSJR lines
  (added); `r100-sw-no-stale-rooms` lost a race to #1692's new self-reload (a page taken over by a new worker reloads itself
  after 1.2 s and aborted the audit's own navigation; it failed 1 of 2 runs on gameplay/r101 16a74957 too) and now waits for that
  reload and opens Home again, every check unchanged (3 of 3 passes); `r87-career-load-gate-edges` passed when run alone.
- The bump's own contracts, the Story contracts and `r101-hunt-update-reload` pass on the final head.

## Gallery (screens whose visible text this PR changes)

- The footer on Home and the loading screen: v3.1.0 (was v3.0.0). Settings shows the app version 3.1.0 too.
- The Story (/chronicle/): Volume 29, Edition 26, the 3.1.0 banner and counts.

## What did not change

- No tiebreak anywhere. Scoring, season order, the League Roulette's draw, the Ball Game, Chamber Men, Russian Roulette, Prime Pack
  and the Transfer War rules are unchanged. The phases still run in order, never skipped or reordered.
- Pairing, joining and the Remote Joining protocol keep their rules; the fixes above change how a phone waits and recovers,
  not what it sends.
- The Firestore Rules (above). Firebase remains Spark-only, billing remains OFF and App Check enforcement remains OFF.
- The no-flash rules and the Reus Gate (the clubhouse is set before first paint).

## Red team

- Fable hunts H1 to H4 on gameplay/r101 832607b0: the confirmed findings are fixed in #1692 and #1693; Fable's fix check FC1 to
  FC3 is answered in #1694. **The merge to main waits for the lead's check and Nik's "merge r101".**
- This bump gets `@codex review`, or a Claude high review on the exact head if Codex is out of usage.

## SSJR status

SSJR-1.1 remains frozen at `0/100`. SSJR-2.1 is `100/100`, earned on r85 (`1.9.9-r85`). No SSJR credit comes from this source,
CI or deployment, and no new physical acceptance is claimed for 3.1.0. Its real-device proof is Nik and Daniel opening 3.1.0
on their own phones.

# Career Mode Showdown 3.1.0 (r101): fixes after Phoenix; the clubhouse at the top of Settings, every surface in its clubhouse (v3.1.0 runtime r101)

Application version: `v3.1.0`  
Runtime asset revision: `3.1.0-r101` (Nik picked "3.1.0" on the r101 lead's card, 2026-12-01 23:32 UTC)  
Previous known-good runtime: `3.0.0-r100`

r101 is the first release after 3.0.0 "Phoenix", which went live on 1 December 2026 at 03:24 UTC (10:24 PM Boston on
30 November, main 540258f0). It is a fixes release: what Nik asked for on 3.0.0, and what the after-3.0 list and the r101 hunts
found. This file is the release record. The list below is every pull request merged into gameplay/r101 since 540258f0
(#1687 to #1694), and this release's version bump (the PR that adds this file).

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
- **#1694 Fix-check follow-ups** (FC1 to FC3): BASE_MERGE_PENDING

### Rule Book and Story (this PR)

- No Rule Book change in this PR (#1689 added the namesake line).
- Story: Volume 29, one chapter, for 3.1.0; Edition 26.

## Firestore Rules: NO change this release

Composed on this head with `scripts/build-production-firestore-rules-with-persistent-pair.mjs --stdout`: sha256 8eb56137...,
the same as main 540258f0 (live 3.0.0, which composed the same file as 2.12.0). `firestore.spark.rules` is byte-identical too.
Nothing to deploy for the Rules.

## Reads and writes

READS_PENDING

## Update safety

SW_PENDING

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

## Gallery (screens whose visible text this PR changes)

- The footer on Home and the loading screen: v3.1.0 (was v3.0.0). Settings shows the app version 3.1.0 too.
- The Story (/chronicle/): Volume 29, Edition 26, the 3.1.0 banner and counts.

## SSJR status

No physical acceptance is claimed for 3.1.0. The physical 100/100 credit was earned on r85.

# Career Mode Showdown 3.0.0 (r100): Phoenix, a Showdown that can't break; eleven clubhouses (v3.0.0 runtime r100)

Application version: `v3.0.0`  
Runtime asset revision: `3.0.0-r100` (Nik's "Ok 3.0.0", 2026-11-30 14:08 UTC)  
Previous known-good runtime: `2.12.0-r99`

r100 is 3.0.0, "Phoenix". Nik named it on 24 November (02:54 UTC): a Showdown that can't break, under any fair circumstance of
normal play, proven by aggressive, fair red teams. 2.12.0 went live on 24 November at 13:26 UTC (8:26 AM Boston, main
7dc0d48e). This file is the release record. The list below is every pull request merged into gameplay/r100 since then (105 of
them, from #1574 to #1685, including the Platinum Settings title #1680 and the Fable fix-check fixes #1682 to #1685, the last
of them merging into gameplay/r100 just before this PR), and this release's version bump (the PR that adds this file). 3.0 is the final release of this run: everything Nik
asked for in it lands in it.

## Release day: both footers first

The game has not launched yet (Nik, 2026-11-24): no backward compatibility, no mixed versions, no migration of old saves or
in-progress games. The one finished Showdown in History (Arsenal v Burnley) stays. So:

1. Nik types "merge r100"; the release merges into main; the site deploys. **The Rules do not change** (see below).
2. **Both phones show v3.0.0 in the footer before the first Showdown**, and so does the Chromebook. A phone that still says
   v2.12.0: open Home and take the update. Do not start a Showdown with one phone on 2.12.0.
3. On iPhone, add the game to the Home Screen (Share > Add to Home Screen) and open it from there.
4. Optional: pick a clubhouse in Settings (CLUBHOUSE). Each phone or laptop keeps its own.

## What changed for the players

### Phoenix: a Showdown that can't break

- **#1576 Turning Points** (merged 5a8c17fb): Final Winner shows the three moments that decided the Showdown, as a third column
  on desktop and a third tab (TURNING POINTS) on phones. Every line is read from the confirmed seasons; a level Showdown is told
  as level, never with a winner.
- **#1581 Phoenix Rebirth** (230a2a08): when a reloaded or reopened phone picks a live Showdown back up, a small gold phoenix
  rises once over the status line for about a second. A first open shows nothing. (Nik, 24 Nov 15:35 UTC: this second is all
  players see of Phoenix; the rest stays in the background. The same PR keeps a private step journal on the device for
  diagnosis; it has no page, button or text.)
- **#1590 W2** (b7d2bacd): a swapped phone lands on the step the shared record says, not where the old phone was.
- **#1592 W3** (4929e7e0): one shared tap memory, so a tap lost to a reload lands by itself afterwards, once.
- **#1577 W5** (bb67efb5) and **#1584** (55754c27): a new Showdown starts with clean page memory and a fresh wait state.
- **#1586 W7** (51a22c1b): a phone clock that jumps mid-Showdown is measured again before it is trusted.
- **#1582 W8** (2cfef031), **#1588** (ca130a7a) and **#1606** (aea03d8b): a dead wait listener is rebuilt within seconds, no
  listener waits for good when its stream is down, and the wait line carries no technical words (no LIVE or CHECKED time).
- **#1583 W12** (043d9ef4): one Prime Pack tap spends one guess, even when the answer is lost on the way.
- **#1596** (18869f00): a silent season-commit listener can no longer hold CONFIRM SEASON back.
- **#1603** (384b2a6d): a Showdown ended under CONTINUE goes Home, never back to its Career Start.
- **#1614** (8128c4d0): a stale LIVE tile never opens a new Showdown's setup after the other phone ended one.
- **#1617 F3** (ef88ec03) and **#1656** (66aac16f), **#1657** (8bdd1137): a phone swapped after the last CONFIRM opens on the
  Showdown Champion; the loading screen and the sign-in card stay up while a fresh device decides that.
- **#1626** (cd0973ed): Prime Pack retries by itself when the connection comes back.
- **#1628** (c5a595bd): a phone clock put back never brings a free-limit pause back.
- **#1658 F8** (87e1dac8): a reload's resume never takes a manager off a screen he opened himself.
- **#1662** (c7d234dd): CONTINUE CAREER answers the tap with CHECKING… while it finds the way back in.
- **#1621** (f4d92cf6): the club draw forgets its saved STOP once Firebase holds it.

### Pairing, joining and sign-in

- **#1599 W4** (8776431d): each phone remembers its sign-in; SIGN OUT in Settings ends it on that device.
- **#1591** (ae8e2302): a JOIN tap the network cut keeps Home and lands once when the network is back.
- **#1598** (ac696099): Daniel's wait takes one last look when Nik joins during a reload.
- **#1620** (4b4afef9): JOIN wakes from the wait listener: the measured join went from 7.9 s to 2.0 s, with the same reads.
- **#1679** (merged 30 Nov, 5af3cb6b, last Fable fix): Select League opened on Nik's JOIN is covered by the loading screen from its first frame.

### History, Standings and statistics

- **#1648** (492bec3a): History never looks broken or stale while it loads.
- **#1649** (161b309f), **#1650** (27fec619): Standings show this Showdown's numbers after an app reopen and on a phone with no
  kept copy; the CAREER deadline is honoured.
- **#1651** (dc45f26d): Rivalry Statistics show this Showdown's numbers after an app reopen.
- **#1654** (4180959e): CURRENT RIVALRY STATISTICS on Career Statistics works after an app reopen mid-Showdown.
- **#1655** (e192e9e6): no false "Could not bring History up to date" right after the season commit.

### League Roulette

- **#1633** (a29f062c): the 3D board always, on the waiting screen, after a reload, on a late join and after a lost graphics
  context (the 2D wheel stays only for a device with no WebGL).
- **#1641** (b07fca62): the screen says drop the ball, never spin the wheel, waiting screen included.
- **#1643** (618d4190): CONTINUE CAREER joins the buttons under the board on the waiting screen.
- **#1645** (c61a5137) and **#1670** (97ebbf98): the loading screen keeps Select League covered until its board is really there.
- **#1642** (47a53090): no player screen can reach a one-device League Roulette.

### Eleven clubhouses

Settings > CLUBHOUSE now offers eleven: **Wooden, Platinum, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz,
Amethyst, Viola and Turquoise**. Every room was repainted for 3.0, and only the new paintings load, in every clubhouse, at
every quality and on every device (Nik, 25 Nov: "very important"). Each phone or laptop keeps its own pick; it is never written
to Firebase.

- **#1600** (e9d14ba4), **#1618** (d43a8f3d): each clubhouse's own buttons, panels and lettering; Graphite in graphite and
  satin titanium (Nik's pick).
- **#1607** (b9249359): the clubhouse with key `silver` is called the Platinum Clubhouse everywhere a player reads it.
- **#1604** (e24a120a), **#1610** (e0130365), **#1609** (581bb88b): the new desktop and phone rooms for Platinum, Black Steel
  and Graphite, the phone slab and the sideways Club screen.
- **#1623** (8e784584): only the new rooms load; each clubhouse draws its own panel marble; the Black Steel and Graphite names.
- **#1624** (e2a51c5e): no download of pictures no screen draws; a sharp loading tunnel on 2x and 3x screens.
- **#1625** (842242d9), **#1631** (c3f99139): Season Results, Final Winner and every short landscape window keep the room and
  the men.
- **#1632** (85f7671b): each clubhouse's own sign-in lounge behind the sign-in and error screens.
- **#1636** (eb5048ac): the sign-in lounge waits correctly when the start times out early.
- **#1637 Ruby** (dd70fc7a), **#1638 Emerald** (785f78d4), **#1640 Lapis** (212333a1), **#1663 Rose Quartz** (5d85b990),
  **#1664 Amethyst** (3051083f), **#1667 Viola** (8d35c67b, a Persepolis palace in Calacatta Viola marble), **#1665 Turquoise**
  (c62b429f): the seven new clubhouses, each with its rooms, phone rooms, League Roulette and sign-in lounge.
- **#1647** (d77c2251): the Wooden Archive rebuilt to the exact check.
- **#1652** (b9a16258): the Champion and Golden rooms fill wide windows; League Roulette wording.
- **#1680** (merged 30 Nov, 18062450): on Platinum, the Settings title takes dark ink on the bright marble.
- **#1677** (f70976fc): the service worker never keeps an old room from the browser's HTTP cache or a CDN edge (see "Update
  safety": a phone coming from 2.12.0 gets none of the 220 re-cut pictures in its old version).

### Hero faces

- **#1639** (347f462c): Legacy heroes, Nik with the leaner face in every clubhouse.
- **#1634** (9424133f), **#1660** (7d92db41): League Roulette keeps both managers' hair, and Nik's hair edge reads against the
  window.
- **#1659** (ab5ad212): Nik's skin cleaned, golden bust and Board.
- **#1661** (c18847c8): Squad faces of Nik and Daniel from Nik's pictures.
- **#1666** (eba7e2a1): the Archive Daniel face in every clubhouse.
- **#1668** (933b1fbf): the Statistics Daniel face in every clubhouse.
- **#1669** (709d5c90): proof that every clubhouse carries every face fix, byte for byte.

### Music

- **#1619** (03511acd): 32 more Audius songs; the tracklist is 71 songs, streamed one at a time.

### Fable's final round (FR1 to FR8) fixes

- **#1671** (225c8877): an unread season count never opens Career Start on resume (FR2-01).
- **#1672** (c7ba78da): one failed wait-check read no longer ends the season-commit backstop (FR1-01).
- **#1673** (c04b3658): Chamber Men sends never hang, never step back and keep their clock (FR7).
- **#1674** (3291ef33): END SHOWDOWN on Career Start, START after an early end, a late refresh over CLOSED (FR4).
- **#1675** (7571c2c3): loading cover and screen holds run on the steady clock; the startup splash waits for any held screen
  (FR8).
- **#1676** (ce11bd65): LOCK bars a shot man whose spin mark lost its outcome (FR6-03).
- **#1678** (c67d57cf): pairing and sign-in fixes, client only (FR3).
- **#1679**: see Pairing, joining and sign-in.

### Fable's fix-check (FX1 to FX4) fixes

- **#1682** (64cca407): a Showdown closed while a season read failed opens its closed (Champion) screen, never a stale step (FX1).
- **#1683** (9a494719): Chamber Men picks survive a slow line: a late time check, an unanswered send or a queued pick still
  lands, and the clock holds (FX2).
- **#1684** (dff57130): pair-wait fixes: Daniel's last look counts its 30 minutes from when it came due, and a wake-up the
  phone skipped reads on the next one (FX4).
- **#1685** (final head 9074c0ef, the last PR into gameplay/r100 before this bump): Chamber Men picks and the clock survive
  wake-ups: the clock stays right after two returns, and a held pick is let go once answered and kept across BACK (FY2).

### Rule Book (this PR)

- END OF THE SHOWDOWN: "Final Winner also shows the Showdown's Turning Points: the moments that decided it, read from the
  seasons both managers confirmed."
- CONNECTION & RECOVERY: "Each phone or laptop remembers its sign-in. SIGN OUT in Settings ends it on that device." (The
  clubhouse line already names all eleven.)

### Story (this PR)

Volume 28, **"Phoenix"** (`chronicle/volume28-data.js` + `volume28.js`, chapters 224 to 228), the 3.0.0 dispatch at
`#latest/r100` (R100 SPOT filled, R101 SPOT left), Edition 25, the Story home's latest section and volume list. Five chapters:
Phoenix; Every way a phone can die; Eleven rooms; Breaking it fairly; Both footers, one last time. Builder
gameplay/r100/threads/bump/v28.py (project files). Counts in "Tests on this branch".

## Behind the scenes (nothing changes on screen)

- Showdown Gate and proof lanes: **#1574** L7 Ironman lane (f223f2ed), **#1587** L8 POS1M lane (5523edb3), **#1589** Ironman
  full matrix at most 4 runner slots (7b798d3b), **#1627** L9 POS1M Ring 2 lane (efdadc76), **#1635** L10 real 3D League
  Roulette with WebGL (c8c1cf88), **#1644** L10 sampler starts at the loading screen (e631e516).
- POS1M, the proof engine: **#1578** Ring 1 (3d683132), **#1585** replays, shrinker and seal (a0859416), **#1593** Ring 2
  (f3eb4605), **#1595** Ring 3 budgets (ead44786), **#1653** Multi Season reads through the budget layer (1758b305).
- Fault injection and harness: **#1579** W9 write points and faults (3b54cd66), **#1597** Prime Pack past its moment
  (71b4dc79), **#1613** Transfer War lock-wait sampling (2cf4307a), **#1622** listener census (349e4a2b), **#1629** epilogue
  Settings actor goes Home (5485f7f4).
- Reads cut with no change on screen: **#1608** season-commit re-reads stand down on quiet screens (1497165f), **#1611** the
  Transfer War keeps locked private documents and trusts a healthy wait listener (0781bb18).
- Workflows: **#1602** one POS20 registry file per contract (677009de), **#1605** live-site check without production Firestore
  (6ede84a6), **#1612** one Physio queue (1ba5d60b), **#1615** four duplicate main-push suites manual only (895f5928), **#1616**
  a push to main runs only the L5 Rules check (b89530cd).

## Firestore Rules: NO change this release

- Composed production Rules on the bump commit d5f89552: `8eb561370649c928bf3560bc5523bf772203f1eaa2eb81c308d137a59671c2cf`
  (197,267 bytes), byte for byte what main 7dc0d48e (2.12.0) composes and deploys (`scripts/build-production-firestore-rules-with-persistent-pair.mjs --stdout`
  on both trees).
- The main merge runs the usual deploy path; it publishes the same Rules again. No rules-first step is needed.

## Reads and writes

CE2PG single plan, 3 seasons, waits off, Firebase emulator only (no production reads), firebase@12.17.0, both managers and both
phones, run side by side on the same cloud container on 2026-11-30 (about 14:25 to 15:05 UTC). 2.12.0 = main 7dc0d48e (live);
3.0.0 = this branch's bump commit d5f89552 (gameplay/r100 c67d57cf + the bump). Both compose the same Rules (`8eb56137…`). Billed
= the CE2PG meter's own definition (document reads plus Rules lookups on reads and on writes). The harness Chromium has no WebGL,
so the 3D screens play their flat stand-ins. **Both runs pass 296/296.**

| Season | 2.12.0 billed / writes | 3.0.0 billed / writes | Change |
|---|---|---|---|
| 1 (START, pairing, setup) | 1,633 / 120 | 1,434 / 120 | -199 |
| 2 | 810 / 58 | 742 / 58 | -68 |
| 3 (final) | 586 / 28 | 542 / 28 | -44 |
| **Total** | **3,029 / 206** | **2,718 / 206** | **-311 (-10.3 %), writes equal** |

Detail (doc reads + Rules on reads + Rules on writes): 2.12.0 545+575+513, 258+305+247, 203+232+151; 3.0.0 457+464+513,
231+264+247, 189+202+151. Writes are identical season by season (120 / 58 / 28), and so are the Rules lookups on writes (513 /
247 / 151): the same writes under the same Rules. The fall in reads is larger than the run-to-run spread seen before (about ±120
over three seasons) and matches r100's two read cuts (#1608, #1611) and the listener wake-ups that replaced polling (#1620):
3.0.0 adds no Firestore read or write and saves about 100 billed reads a season. **The clubhouses add 0 reads and 0 writes**: the
pick lives only in the browser (`cmsClubhouseTheme`), the theme script and the pictures never touch Firebase. Nik's minimum of 14
seasons a day stays far inside Spark.

Browser note: this container has Chrome 158 only (no 153). 3.0.0 carries #1574, which keeps the tab's sessionStorage across the
harness's storage wipe, so its `end.wiped.*` checks are honest on 158; the 2.12.0 run used the same five lines of #1574 as a
local, uncommitted patch of its harness. Logs: gameplay/r100/threads/bump/m212-3s.log and b300-3s.log (project files).

## Update safety

- The shell and service worker advance to 3.0.0-r100 in a fresh `career-mode-showdown-shell-3.0.0-r100` cache, and 2.12.0-r99 is
  retained for rollback, verified against its own **263** paths (`tests/fixtures/shell-paths/2.12.0-r99.json`, from main
  7dc0d48e; new contract r87 UR19: 2.11.0's 262 plus the shared metal marble). r78 R4c's sorted-list sha moves from `0940986d…`
  to `02415fa7…` and the counts in r86 RR3 / r78 R4c move from 262 to 263.
- **Added since 2.12.0** (13): `js/sharedTapMemory.js`, `js/turningPoints.js`, `js/flightRecorder.js` and one panel marble per
  clubhouse, `css/r78-marble-tile-{silver,black,matte,ruby,emerald,lapis,rosequartz,amethyst,viola,turquoise}.webp` (39,056
  bytes together). **Removed** (1): `css/r78-marble-tile-metal.webp`, 2.12.0's shared marble, which every clubhouse replaced with
  its own. `SHELL_PATHS` holds 275 paths. **No clubhouse room, loading room or sign-in lounge is precached**: they are
  runtime-cached pictures, fetched by the phone that picked that clubhouse. UR19 checks that no clubhouse folder is in
  `SHELL_PATHS` and that the only new pictures in it are the panel marbles. Offline pack still 107.
- **Real service-worker update, five phones** (local only, no Firebase; probe gameplay/r100/threads/bump/probe100.cjs with the
  switchable server hunt-server100.cjs, 390x844). Each phone is installed on 2.12.0 (main 7dc0d48e, offline pack 107/107) with
  its pick, and then **views every one of the 220 pictures 3.0.0 re-cut under the same name**, so its 2.12.0 image cache holds
  all 220 old versions. The server then serves 3.0.0, in a "stale edge" mode: a picture asked for at its plain address still gets
  the 2.12.0 bytes with `max-age=600`, as a CDN edge or the browser's HTTP cache could.

  | Phone | Update | Retained 2.12.0 | First 3.0.0 frame | Re-cut pictures on 3.0.0 (old / new) | Offline reopen |
  |---|---|---|---|---|---|
  | Wooden | 4,723 ms | 263/263 | Wooden loading room | 0 / 220 | Home, 0 failed |
  | Platinum (`silver`) | 4,763 ms | 263/263 | `data-clubhouse=silver`, Platinum loading room | 0 / 220 | Home, Platinum, 0 failed |
  | Black Steel (`black`) | 4,879 ms | 263/263 | `black`, its loading room | 0 / 220 | Home, Black Steel, 0 failed |
  | Graphite (`matte`) | 4,768 ms | 263/263 | `matte`, its loading room | 0 / 220 | Home, Graphite, 0 failed |
  | Ruby (`ruby`) | 4,876 ms | 263/263 | `ruby`, its loading room | 0 / 220 | Home, Ruby, 0 failed |

  Every byte was hashed against both trees. On 3.0.0 every one of the 220 came back new on all five phones, the pictures each
  first 3.0.0 load drew were 0 old, and an audit of every picture in the 3.0.0 caches found **0 old versions** (222 to 227
  pictures in the 3.0.0 image cache). No picture from another clubhouse was asked for. The first 3.0.0 frame already carries the
  pick and draws that clubhouse's loading room, so there is no Wooden flash. Logs: gameplay/r100/threads/bump/probe-*.log.
- **Rollback to 2.12.0, stated truthfully.** The game has no rollback button: `window.requestPreviousOfflineRuntime` is the only
  way in, so a player cannot reach it. If we ever used it:
  - The rolled-back page is the 2.12.0 game, and it shows the 2.12.0 paintings: the probe read all 220 re-cut pictures back in
    their **old** versions from the retained 2.12.0 image cache. That is the old game by definition, and it lasts until the
    rollback is cleared.
  - **Platinum, Black Steel and Graphite** phones show their 2.12.0 clubhouse (2.12.0 knew silver, black and matte).
  - **Ruby and the six other new clubhouses** (Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise): 2.12.0 has never heard
    of them, so the phone shows the **Wooden** clubhouse. The pick stays in the browser (`cmsClubhouseTheme` = `ruby` throughout),
    and the phone is back in Ruby on the first frame once the rollback is cleared (proven).
  - Clearing the rollback brings 3.0.0 back with 0 old pictures (audited again on all five phones).
  - Showdowns: no mixed versions are supported before launch, so a rollback would be both phones together.
- `js/gfxTier.js` BUILD moves with RUNTIME_REVISION, so a hold written by 2.12.0 is dropped once on the first 3.0.0 load.
- An installed phone takes the update on Home, never in the middle of a game screen.
- Pre-launch rule (Nik, 2026-11-24): no backward compatibility and no migration. The only finished Showdown, Arsenal v Burnley
  in History, is kept; it is not rewritten.

## Version bump

- `3.0.0-r100` everywhere it is pinned (this PR): package files, `APP_VERSION` (Settings and backups), the footer `v3.0.0`,
  `app-asset-revision` and every `?v=` on Home's own files and the manifest icons, `js/menuExperience.js`, the service worker's
  `RUNTIME_REVISION` (PREVIOUS `2.12.0-r99`), and `js/gfxTier.js` BUILD. `index.html` differs from gameplay/r100's only in those
  version strings. The startup budget still passes: **33,992 of 34,000** gzip bytes (gameplay/r100 tip with 2.12.0 pins: 33,994;
  2.12.0 live: 33,981).
- Contracts moved on: r86 RR3/RR4, r87 UR3/UR5 and new UR19 (UR18 keeps the 2.11.0 fixture check), r78 R4c (sha and 263), r79 M,
  v10-club 4, v10-rules-settings RS9, v10-foundation F9/F9b and F10 (index.html `2c88661d…` with its 3.0.0-r100 pins and footer).
- Version comparison: no code compares versions as strings, so 3.0.0 parses.

## Tests on this branch

- Full product contracts on 24fd2a73 (`node tests/support/run-selected-product-contracts.cjs --all`, 39 min, this record
  included): **445/446 pass**. The one miss was this PR's own Story text: `r99-clubhouse-themes` caught Volume 28 using two old
  clubhouse names and the Story home not naming Platinum. Fixed in the next commit and re-run: PASS (12 checks). Every contract that
  reads `chronicle/` or a release record was re-run on the fix; the two that fail (`r2-production-proof-publication`,
  `release-authority-coherence`) fail identically on gameplay/r100 c67d57cf and are not in the selected suite. Log:
  gameplay/r100/threads/bump/full-contracts.log (project files).
- Bump contracts on the bump commit: r86-release (6), r87-upgrade-rollback-list (19), r78-marble-confirm (8), r79-modes-settings,
  v10-club, v10-foundation (20), v10-rules-settings, r98-league-roulette-wiring, r99-clubhouse-themes, static-app-release,
  release-shell-coherence, stability: all pass.
- CE2PG 3 seasons on both builds (296/296 each) and the real service-worker update probe on five phones (above).
- Story pages checked in Chromium (story-check100.cjs: Story home, `#latest`, `#latest/r100`, `#latest/r99`, `#volume/phoenix`,
  `#read/r100-phoenix` at desktop and phone, `#read/r100-live`, `#contents`; no page errors). Counts measured there:
  **228 chapters, 100,734 words, 1,139 cited source URLs** (Volume 28: 5 chapters, 2,114 words). The Studio Small Axe
  dedication is unchanged.

## Gallery (screens whose visible text this PR changes)

- Rule Book: END OF THE SHOWDOWN (10) and CONNECTION & RECOVERY (11), desktop and phone.
- Home footer: v3.0.0.
- Story: home, the 3.0.0 dispatch, Volume 28 and its first chapter.

## What did not change

- No tiebreak anywhere. Scoring, season order, the League Roulette's draw, the Ball Game, Chamber Men, Russian Roulette, Prime Pack
  and the Transfer War rules are unchanged. The phases still run in order, never skipped or reordered.
- Pairing, joining and the Remote Joining protocol keep their rules; the fixes above change how a phone waits and recovers,
  not what it sends.
- The Firestore Rules (above). Firebase remains Spark-only, billing remains OFF and App Check enforcement remains OFF.
- The no-flash rules and the Reus Gate (the clubhouse is set before first paint).

## Red team

- Fable 5.2 final round FR1 to FR8 on the RC: the real findings are fixed in #1671 to #1679 above. Fable fix-check FX1 to FX4
  (packets r100-fable/fixcheck, audit-packets 762d1b2d) came back from Nik; the lead checked them, and the real findings are fixed
  in #1682 to #1685 above (the last fix held on Fable's re-check). **The merge to main waits for the lead's check and Nik's
  "merge r100".**
- This bump gets `@codex review`, or a Claude high review on the exact head if Codex is out of usage.

## SSJR status

SSJR-1.1 remains frozen at `0/100`. SSJR-2.1 is `100/100`, earned on r85 (`1.9.9-r85`). No SSJR credit comes from this source,
CI or deployment, and no new physical acceptance is claimed for 3.0.0. Phoenix and the eleven clubhouses have been proven on test
browsers only; their real-device proof is Nik and Daniel opening 3.0.0 on their own phones.

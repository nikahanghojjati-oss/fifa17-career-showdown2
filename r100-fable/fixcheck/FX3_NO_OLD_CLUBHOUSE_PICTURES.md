# Fable 5.2 fix check FX3: The service worker never keeps an old clubhouse picture after an update (premium only)

You are an independent red-team reviewer checking a FIX. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 6 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo), each on his own phone or Chromebook, sharing one Firebase Firestore database (Spark free tier: every read counts; the Firestore cache is memory-only). Google popup sign-in, remembered on the device; permanent pairing (Daniel's code, Nik's JOIN).
- Each season, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette -> Prime Pack -> Transfer War -> Season Results (private until both publish) -> the ONE shared Season Commit -> next season, or Terminal Close and Final Winner. END SHOWDOWN ends early (never counts). Equal points = DRAW.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is dimmed or covered; one phone never invents the other's action; private values never show early; no new confirm dialogs, warnings or extra taps.
- "Phoenix" (3.0.0): no FAIR, NORMAL-PLAY sequence may break a Showdown: reloads, killed tabs, offline, sleep, a swapped phone, two tabs, clock jumps, a listener stream that dies silently, a service-worker update of this build.

## Threat model
- **Out of scope:** a modified app, the console, hand-made requests, a third person, "an attacker"; old saves, old versions, mixed versions and upgrade paths (pre-launch: both phones run this build). The one finished Arsenal v Burnley Showdown in History must keep its numbers.
- **In scope:** anything the two managers can hit in normal play on the real app.

## Your job
Fable 5.2 found the bug(s) below in the 3.0.0 release candidate; an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and offline play and the offline pack, rollback (forced revision), navigations, the shell install, every cache lookup key.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FX3-01, FX3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1677 "r100 premium-only: the service worker never keeps an old room from the HTTP cache", head `2e83e5b7d6ddf5be93fbdb877e8cdf3cb582f90b`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/browser/r100-sw-no-stale-rooms-audit.cjs, tests/contracts/r100-sw-no-stale-rooms-contracts.cjs, tests/pos20-registry/r100-sw-no-stale-rooms-contracts.json.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier, at RC tip 97ebbf98) | Fix PR |
|---|---|---|---|---|
| FR8-03 | REAL P2 (Verify) | FIXED in PR #1677 (own PR, not in the bump; lead 2026-11-30) | The bump renames the image cache (keyed by RUNTIME_REVISION), but a miss is fetched with the default cache mode, so a copy of an old room from the HTTP cache (GitHub Pages about 10 min) is stored cache-first for all of 3.0. 220 rooms are re-cut under the same names (Wooden archive, board, box V4 plate, coaches; silver, black and matte all rooms; silver, black and matte loading rooms; golden trophy). | the bump commit |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).
- The runtime revision strings (2.12.0-r99 / 2.11.0-r98) are bumped to the 3.0.0 values in the release commit.
- The long SHELL_PATHS and OFFLINE_PACK_PATHS file lists (lines 125-401 and 411-442) are not shown: they are plain path strings.

## PR #1677 DIFF: service-worker.js (+8 -2)
```diff
@@ -468,6 +468,12 @@ function versionedShellUrl(path, revision = RUNTIME_REVISION){
     const url = scopeUrl(path); url.searchParams.set("v", revision); return url.href;
 }
 function networkOnlyRequest(request){ return new Request(request,{cache:"reload"}); }
+// Phoenix r100 premium-only (Nik 2026-11-25: the game must never load the old pictures again): a picture this release has
+// not kept yet is fetched at this release's own URL (?v=<RUNTIME_REVISION>, as the shell is) with "no-cache", and stored under
+// its plain URL. A release re-cuts rooms under the same names; neither the browser's HTTP cache (GitHub Pages: max-age=600)
+// nor a CDN edge that still holds the previous release's bytes for the plain URL can hand an old room to the cache-first
+// image cache below. Every network fetch of a picture or an unversioned shell file in this worker goes through it.
+function revalidatedRequest(path){ return requestForShellPath(path); }
 function cacheNameForRevision(revision){ return revision ? `${CACHE_PREFIX}${revision}` : ""; }
 function revisionFromCacheName(cacheName){ return cacheName&&cacheName.startsWith(CACHE_PREFIX)?cacheName.slice(CACHE_PREFIX.length):""; }
 function compareRuntimeRevisions(a,b){
@@ -609,13 +615,13 @@ async function v10ImageResponse(event,request,path){
     const revision=await v10ImageRevision(); const cache=await caches.open(v10ImageCacheName(revision)); const key=scopeUrl(path).href;
     const cached=await cache.match(key); if(cached){ return cached; }
     if(revision!==RUNTIME_REVISION){ const retained=await cachedShellResponse(path,revision); if(retained){ return retained; } }
-    const response=await fetch(request);
+    const response=await fetch(revalidatedRequest(path));
     if(response&&response.ok&&response.type==="basic"){ event.waitUntil(cache.put(key,response.clone()).catch(()=>{})); }
     return response;
 }
 async function unversionedShellResponse(event,request,path){
     const revision=await v10ImageRevision(); const cached=await cachedShellResponse(path,revision)||(revision!==RUNTIME_REVISION?await cachedShellResponse(path,RUNTIME_REVISION):null);
-    return cached||(revision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(request));
+    return cached||(revision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(revalidatedRequest(path)));
 }
 self.addEventListener("fetch",event=>{
     const request=event.request; if(request.method!=="GET"){return;} const url=new URL(request.url); const scope=scopeUrl(); if(url.origin!==scope.origin){return;}
```

## PR #1677 FILE AT HEAD 2e83e5b7: service-worker.js (640 lines in total), the functions around each change and their callers
### lines 1-124
```javascript
1: const RUNTIME_REVISION = "2.12.0-r99";
2: const PREVIOUS_RUNTIME_REVISION = "2.11.0-r98";
3: const CACHE_PREFIX = "career-mode-showdown-shell-";
4: const MODE_CACHE_PREFIX = "career-mode-showdown-runtime-mode-";
5: const CACHE_NAME = `${CACHE_PREFIX}${RUNTIME_REVISION}`;
6: const PREVIOUS_CACHE_NAME = PREVIOUS_RUNTIME_REVISION ? `${CACHE_PREFIX}${PREVIOUS_RUNTIME_REVISION}` : "";
7: const MODE_CACHE_NAME = `${MODE_CACHE_PREFIX}${RUNTIME_REVISION}`;
8: // JOB-24: Team V images are not precached on install (about 20 MB in all). They load on first view into
9: // this cache-first runtime cache, keyed by RUNTIME_REVISION. Activate keeps it and the retained recovery
10: // revision's image cache (for rollback) and clears the others.
11: const V10_IMAGE_CACHE_PREFIX = "career-mode-showdown-v10-images-";
12: const V10_IMAGE_CACHE_NAME = `${V10_IMAGE_CACHE_PREFIX}${RUNTIME_REVISION}`;
13: function v10ImageCacheName(revision){ return revision ? `${V10_IMAGE_CACHE_PREFIX}${revision}` : ""; }
14: // r87: the Russian Roster Roulette sounds (r90 M13: assets/sfx/*.ogg, 238 KB Opus; the .wav originals are the fallback
15: // where Ogg Opus does not decode) follow the same cache-first
16: // runtime rule as Team V's images instead of the install precache.
17: const V10_IMAGE_PATH = /^visual-assets\/v10_1\/.+\.(?:webp|png|jpe?g|avif|gif|svg|wav|ogg|glb)$/i;
18: // r91 (2.4.0): the full FIFA 17 player list for Transfer War autocomplete (scripts/build-fifa17-database.py). It is never
19: // precached and never in the idle offline pack: the first Transfer War of a revision fetches it (about 300 KB gzipped) and
20: // keeps it in that revision's image cache, the same cache-first path as Team V images. Its name carries its content hash, so a
21: // kept copy is never stale and a new list is a new name.
22: const ON_DEMAND_DATA_PATH = /^data\/fifa17\/players-\d+\.[0-9a-f]{8}\.json$/;
23: const NETWORK_PROBE_TIMEOUT_MS = 1800;
24: const RUNTIME_CONFIG_PATH = "firebase.runtime-config.json";
25: const CHRONICLE_PATH = /^chronicle(?:\/|$)/;
26: // r91 (Sol 6.1 review of 2.3.0): the Device check (Settings > 3D QUALITY > Device check…) and its Chamber Men frame are
27: // pages of their own at the root. 2.3.0 answered a navigation to them with the shell's index.html, so the check showed
28: // Home. They always come from the network (the check plays the 3D screens, which need their files anyway) and never from
29: // the shell's index.html; without a connection the answer is a short page that says so, with the way back to the game.
30: const STANDALONE_PAGE_NAVIGATION_PATHS = new Set([
31:     "device-check.html",
32:     "device-check-chamber.html",
33:     // r96: the Device check's Ball Game frame.
34:     "device-check-ball.html"
35: ]);
36: function standalonePageOffline(){ return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Device check · Career Mode Showdown</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#050505;color:#f5f1e8;font:400 16px/1.5 system-ui,sans-serif;text-align:center"><main style="padding:24px"><h1 style="margin:0 0 8px;font-size:28px;letter-spacing:.06em;color:#f5c518">DEVICE CHECK</h1><p style="margin:0 0 16px">The Device check needs a connection. Try again when you are online.</p><a href="./" style="color:#f5c518">Back to the game</a></main></body></html>',{status:503,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}}); }
37: // r86: the Special Player page is its own document in a frame (js/specialPlayerReveal.js). A frame load is a navigation:
38: // it gets that page from the shell the app runs (then the network), never the shell's index.html. Its images follow the
39: // Team V cache-first image rule.
40: const SHELL_FRAME_NAVIGATION_PATHS = new Set([
41:     "visual-assets/v10_1/special-player/index.html",
42:     "visual-assets/v10_1/roulette/index.html",
43:     // r87 Prime Pack: its page in the #igStage frame (js/iconGuessStep.js), same rule.
44:     "visual-assets/v10_1/icon-guess/index.html"
45: ]);
46: // Precached shell files that a stylesheet asks for by a relative url(), so the request has no ?v=: css/r78-marble-surfaces.css
47: // draws its panels with url("r78-marble-tile.webp"). They come from the shell the page runs (the precached copy), then the network.
48: // r87: the Roulette page in its frame asks for its 3D library and data the same way (no ?v=), so offline it still gets the
49: // precached copies of the shell it runs (red team R87-B-03).
50: const UNVERSIONED_SHELL_ASSET_PATHS = new Set([
51:     "css/r78-marble-tile.webp",
52:     // R99-01: every themed clubhouse (Silver, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise) draws the panels with its metal-black copy (index.html rewrites the url).
53:     "css/r78-marble-tile-silver.webp",
54:     "css/r78-marble-tile-black.webp",
55:     "css/r78-marble-tile-matte.webp",
56:     "css/r78-marble-tile-ruby.webp",
57:     "css/r78-marble-tile-emerald.webp",
58:     "css/r78-marble-tile-lapis.webp",
59:     "css/r78-marble-tile-rosequartz.webp",
60:     "css/r78-marble-tile-amethyst.webp",
61:     "css/r78-marble-tile-viola.webp",
62:     "css/r78-marble-tile-turquoise.webp",
63:     "css/r95-type.css",
64:     // r95: the Instrument Sans variable faces the r95 type sheet asks for by a relative url(), so the request has no ?v=
65:     "visual-assets/v10_1/shared/fonts/instrument-sans-latin-wdth-normal.woff2",
66:     "visual-assets/v10_1/shared/fonts/instrument-sans-latin-ext-wdth-normal.woff2",
67:     "visual-assets/v10_1/shared/fonts/instrument-sans-latin-wght-italic.woff2",
68:     "visual-assets/v10_1/shared/fonts/OFL_InstrumentSans.txt",
69:     "visual-assets/v10_1/roulette/vendor/three-r187.min.js",
70:     // r90 (Codex #1348 P1): the roulette and Special Player pages load the shared quality module without ?v=; without this
71:     // entry an offline open falls through to the network and GFXT.profile() throws, so the scene cannot play.
72:     "js/gfxTier.js",
73:     "visual-assets/v10_1/roulette/platemap.json",
74:     "visual-assets/v10_1/roulette/assets/squads.json",
75:     "visual-assets/v10_1/roulette/assets/ENV_LOUNGE_V1.exr",
76:     // r90: no longer precached (the sheet loads the shared copies), but a page rolled back to 2.2.0 still asks for these
77:     // without ?v=, so they stay here and are answered from that build's retained shell offline.
78:     // r87: the rest of the local faces, so the offline and error screens keep the brush title and body type offline
79:     // r90 M8: the Special Player page's own faces (was Google Fonts),
80:     "visual-assets/v10_1/shared/fonts/rye-latin-400-normal.woff2",
81:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-600-normal.woff2",
82:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-700-normal.woff2",
83:     "assets/fonts/barlow-condensed-vietnamese-600-normal.woff2",
84:     "assets/fonts/barlow-condensed-vietnamese-700-normal.woff2",
85:     "assets/fonts/barlow-condensed-vietnamese-800-normal.woff2",
86:     "assets/fonts/barlow-condensed-latin-ext-600-normal.woff2",
87:     "assets/fonts/barlow-condensed-latin-ext-700-normal.woff2",
88:     "assets/fonts/barlow-condensed-latin-ext-800-normal.woff2",
89:     "assets/fonts/barlow-condensed-latin-800-normal.woff2",
90:     "visual-assets/v10_1/shared/fonts/barlow-latin-400-normal.woff2",
91:     "visual-assets/v10_1/shared/fonts/barlow-latin-600-normal.woff2",
92:     "visual-assets/v10_1/shared/fonts/kaushan-script-latin-400-normal.woff2",
93:     "visual-assets/v10_1/shared/fonts/CormorantSC-Bold-latin.woff2",
94:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-500-normal.woff2",
95:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-800-normal.woff2",
96:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-600-italic.woff2",
97:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-ext-500-normal.woff2",
98:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-ext-600-normal.woff2",
99:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-ext-700-normal.woff2",
100:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-ext-800-normal.woff2",
101:     "visual-assets/v10_1/shared/fonts/barlow-condensed-latin-ext-600-italic.woff2",
102:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-700-normal.woff2",
103:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-ext-700-normal.woff2",
104:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-800-normal.woff2",
105:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-ext-800-normal.woff2",
106:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-900-normal.woff2",
107:     "visual-assets/v10_1/shared/fonts/big-shoulders-display-latin-ext-900-normal.woff2",
108:     // r95 hunt F1: removed in 2.8.0, but a page rolled back to 2.7.0 still asks for them by a relative url() with no ?v=
109:     // (the old Club / Career Start plate sheets and the Gazette sheet); answered from that build's retained shell.
110:     "visual-assets/v10_1/tr2/slice-02-plate/assets/fonts/barlow-condensed-latin-600-normal.woff2",
111:     "visual-assets/v10_1/tr2/slice-02-plate/assets/fonts/barlow-condensed-latin-700-normal.woff2",
112:     "visual-assets/v10_1/tr2/slice-02-plate/assets/fonts/barlow-latin-400-normal.woff2",
113:     "visual-assets/v10_1/tr2/slice-02-plate/assets/fonts/barlow-latin-600-normal.woff2",
114:     "visual-assets/v10_1/tr2/slice-02-plate/assets/fonts/kaushan-script-latin-400-normal.woff2",
115:     "visual-assets/v10_1/content/gazette/fonts/playfair-display-latin-700-normal.woff2",
116:     "visual-assets/v10_1/content/gazette/fonts/playfair-display-latin-900-normal.woff2",
117:     "visual-assets/v10_1/content/gazette/fonts/playfair-display-latin-400-italic.woff2",
118:     "visual-assets/v10_1/content/gazette/fonts/old-standard-tt-latin-400-normal.woff2",
119:     "visual-assets/v10_1/content/gazette/fonts/old-standard-tt-latin-400-italic.woff2",
120:     "visual-assets/v10_1/content/gazette/fonts/old-standard-tt-latin-700-normal.woff2",
121:     // r95 hunt F8: the Gazette blackletter face is precached, but its sheet asks without ?v=, so offline it needs this entry too.
122:     "visual-assets/v10_1/content/gazette/fonts/unifrakturmaguntia-latin-400-normal.woff2"
123: ]);
124: 
```
### lines 402-640
```javascript
402: const SHELL_PATH_SET = new Set(SHELL_PATHS);
403: // r90 W8: the install precaches only the ESSENTIAL shell (INSTALL_PATHS): Home, Settings with backup and restore, sign-in and
404: // pairing, History with its recovery tools (offline-boundary-audit opens it offline), the offline and error screens. The rest of SHELL_PATHS, the files of the screens a Showdown opens later, is this
405: // revision's OFFLINE PACK: once the worker is active the page asks for it at idle (CMS_FILL_OFFLINE_PACK, two files at a time),
406: // and a pack file a screen asks for first is fetched and kept on the spot. Both land in this revision's shell cache, so a page
407: // still reads one revision, and a pack file is kept only while the deployed worker is still this revision. Activation and
408: // updates check the essential shell; a RETAINED revision is a rollback target only with its full SHELL_PATHS list, because the
409: // network can no longer supply an older build's files. SHELL_PATHS stays the full list (tests/fixtures/shell-paths), so the
410: // next release's PREVIOUS_SHELL_PATHS asks for this build's pack too. A 2.2.0 Chromebook fetched all 276 files at once.
411: const OFFLINE_PACK_PATHS = new Set([
412:     "css/analytics.css","css/rulebook.css","css/season.css","css/transfer.css","data/clubs.js","data/leagues.js","data/transferOptions.js",
413:     "js/careerScreensV10.js","visual-assets/v10_1/rivalry-statistics/rivalry-statistics.css",
414:     "visual-assets/v10_1/rivalry-statistics/rivalry-statistics.js","visual-assets/v10_1/rivalry-statistics/strings.json",
415:     "visual-assets/v10_1/rivalry-statistics/assets/platemap.json","js/specialPlayerReveal.js","visual-assets/v10_1/special-player/index.html",
416:     "data/deadlineDayLines.js","js/rosterRouletteStep.js","js/rosterRoulette.js","data/rosterSquads.js","data/fifa17Players.js","css/v10Roulette.css",
417:     "visual-assets/v10_1/roulette/index.html","visual-assets/v10_1/roulette/platemap.json","visual-assets/v10_1/roulette/vendor/three-r187.min.js",
418:     "visual-assets/v10_1/roulette/vendor/THREE_LICENSE.txt","visual-assets/v10_1/roulette/assets/squads.json",
419:     "visual-assets/v10_1/roulette/assets/ENV_LOUNGE_V1.exr","js/kits17.js","js/commentaryEngine.js","data/commentaryLines.js","data/gazetteCopy.js",
420:     "data/gazetteSacked.js","data/frontPages.js","css/v10Gazette.css","visual-assets/v10_1/content/content.css",
421:     "visual-assets/v10_1/content/frontpage.js","visual-assets/v10_1/content/gazette/fonts/unifrakturmaguntia-latin-400-normal.woff2",
422:     "visual-assets/v10_1/content/gazette/fonts/LICENSE-unifrakturmaguntia.txt",
423:     "js/iconGuessStep.js","js/iconGuess.js","js/iconNames.js","data/icons.js","visual-assets/v10_1/icon-guess/index.html","js/chamberMenStep.js",
424:     "js/chamberMenScene3d.js","visual-assets/v10_1/chamber-men/vendor/meshopt_decoder-0.22.0.js","js/chamberMenStadium3d.js","js/chamberMen.js","css/chamberMen.css","js/squadSheetStep.js","js/squadSheet.js","js/squadScreen.js","css/squadScreen.css","js/clubAssignment.js","js/clubDrawStep.js","js/clubDrawScene3d.js","js/leagueRouletteStep.js","js/leagueRouletteScene3d.js","css/clubDraw.css","js/dataEngine.js",
425:     "js/leagueWheel.js","js/productionSharedShowdownPresentation.js","js/sharedTransferChallenge.js","js/sparkSharedTransferChallenge.js",
426:     "js/sparkSharedSeasonResults.js","js/ruleBook.js","js/seasonEngine.js","js/showdownUI.js","js/statistics.js","js/transferChallenge.js",
427:     "js/transferSelector.js","js/playerSearch.js","js/trophyRoom.js","js/visualIdentity.js","assets/marco-reus-2015-cc-by.webp",
428:     "assets/football/anthony-martial-cska-2017-v113.webp","assets/football/antoine-griezmann-atletico-2016-v113.webp",
429:     "assets/football/cristiano-ronaldo-euro-2016-v113.webp","assets/football/james-rodriguez-world-cup-2014-v113.webp",
430:     "assets/football/lionel-messi-barcelona-2016-subject-r4.webp","assets/football/marcus-rashford-chelsea-2017-v113.webp",
431:     "assets/football/mario-balotelli-euro-2012-celebration-v113.webp","assets/football/neymar-brazil-olympic-gold-2016-v113.webp",
432:     "assets/football/paul-pogba-man-utd-2016-v113.webp","assets/football/philipp-lahm-world-cup-2014-focus-r4.webp",
433:     "assets/football/radamel-falcao-europa-league-2012-v113.webp","assets/football/zlatan-ibrahimovic-man-utd-2016-v113.webp",
434:     "visual-assets/v10_1/career-statistics/assets/platemap.json","visual-assets/v10_1/career-statistics/career-statistics.css",
435:     "visual-assets/v10_1/career-statistics/career-statistics.js","visual-assets/v10_1/trophy-room/assets/platemap.json",
436:     "visual-assets/v10_1/trophy-room/trophy-room.css","visual-assets/v10_1/trophy-room/trophy-room.js","visual-assets/v10_1/standings/standings.css",
437:     "visual-assets/v10_1/standings/standings.js","visual-assets/v10_1/standings/app-shell.html","visual-assets/v10_1/standings/app-strings.json",
438:     "visual-assets/v10_1/rule-book/rule-book.css","js/showdownConfirm.js","css/v10Transfer.css","visual-assets/v10_1/tr2/slice-02-plate/plate.css",
439:     "visual-assets/v10_1/tr2/slice-02-plate/plate.js","visual-assets/v10_1/tr2/slice-02-plate/platemap.json",
440:     "css/v10Club.css","visual-assets/v10_1/club/club.css",
441:     "visual-assets/v10_1/club/club.js","visual-assets/v10_1/club/assets/platemap.json","visual-assets/v10_1/club/assets/handmap.json"
442: ]);
443: const INSTALL_PATHS = Object.freeze(SHELL_PATHS.filter(path=>!OFFLINE_PACK_PATHS.has(path)));
444: const INSTALL_LANES = 4, OFFLINE_PACK_LANES = 2, DEPLOYED_CHECK_MS = 60000;
445: // The retained previous shell was installed by its own worker with its own list, so it is verified against that list, not
446: // this one: checked against SHELL_PATHS it would lack this release's new files, fail, and be deleted on activation, leaving
447: // nothing to roll back to. Each release lists here the shell paths it added since PREVIOUS_RUNTIME_REVISION and the ones it
448: // removed, so PREVIOUS_SHELL_PATHS is exactly the list that build precached (tests/fixtures/shell-paths/<revision>.json).
449: // A release that moves PREVIOUS_RUNTIME_REVISION again resets BOTH sets to what it adds and removes since that revision.
450: // 2.12.0 (r99): PREVIOUS is the live 2.11.0-r98 (262 paths, tests/fixtures/shell-paths/2.11.0-r98.json, main fec8af69). The STORY
451: // site is never precached.
452: // r99/r100 add the panel marble of each premium clubhouse (css/r78-marble-tile-<theme>.webp, 19 KB together); r100 adds the Turning Points engine and the Flight Recorder (B5). It removes no shell path; the themed room
453: // plates and themed loading rooms are images, runtime-cached like every other plate (never precached).
454: // r100 (Phoenix W3) adds the shared tap memory (js/sharedTapMemory.js); B5 adds the Turning Points engine (js/turningPoints.js) and the Flight Recorder (js/flightRecorder.js).
455: const SHELL_PATHS_ADDED_SINCE_PREVIOUS = new Set(["js/sharedTapMemory.js","js/turningPoints.js","js/flightRecorder.js","css/r78-marble-tile-silver.webp","css/r78-marble-tile-black.webp","css/r78-marble-tile-matte.webp","css/r78-marble-tile-ruby.webp","css/r78-marble-tile-emerald.webp","css/r78-marble-tile-lapis.webp","css/r78-marble-tile-rosequartz.webp","css/r78-marble-tile-amethyst.webp","css/r78-marble-tile-viola.webp","css/r78-marble-tile-turquoise.webp"]);
456: const SHELL_PATHS_REMOVED_SINCE_PREVIOUS = new Set([]);
457: // Arch audit D1 (2.0.0): acceptance-only scripts are not precached (no release since 2.0.0 lists them). After the r91 cut
458: // one is left, loaded only behind ?ssjr-acceptance (js/ssjr.js). A request for it comes from the shell of the revision that asks
459: // for it (a page rolled back to an older build keeps its own copy), else the network, never a hard miss.
460: const ACCEPTANCE_ONLY_SCRIPT_PATHS = new Set(["js/ssjrPhysicalJourneyAcceptance.js"]);
461: const PREVIOUS_SHELL_PATHS = Object.freeze([...SHELL_PATHS.filter(path=>!SHELL_PATHS_ADDED_SINCE_PREVIOUS.has(path)),...SHELL_PATHS_REMOVED_SINCE_PREVIOUS]);
462: function shellPathsForRevision(revision){ return revision&&revision!==RUNTIME_REVISION&&revision===PREVIOUS_RUNTIME_REVISION?PREVIOUS_SHELL_PATHS:INSTALL_PATHS; }
463: 
464: function scopeUrl(path = ""){
465:     return new URL(path, self.registration.scope);
466: }
467: function versionedShellUrl(path, revision = RUNTIME_REVISION){
468:     const url = scopeUrl(path); url.searchParams.set("v", revision); return url.href;
469: }
470: function networkOnlyRequest(request){ return new Request(request,{cache:"reload"}); }
471: // Phoenix r100 premium-only (Nik 2026-11-25: the game must never load the old pictures again): a picture this release has
472: // not kept yet is fetched at this release's own URL (?v=<RUNTIME_REVISION>, as the shell is) with "no-cache", and stored under
473: // its plain URL. A release re-cuts rooms under the same names; neither the browser's HTTP cache (GitHub Pages: max-age=600)
474: // nor a CDN edge that still holds the previous release's bytes for the plain URL can hand an old room to the cache-first
475: // image cache below. Every network fetch of a picture or an unversioned shell file in this worker goes through it.
476: function revalidatedRequest(path){ return requestForShellPath(path); }
477: function cacheNameForRevision(revision){ return revision ? `${CACHE_PREFIX}${revision}` : ""; }
478: function revisionFromCacheName(cacheName){ return cacheName&&cacheName.startsWith(CACHE_PREFIX)?cacheName.slice(CACHE_PREFIX.length):""; }
479: function compareRuntimeRevisions(a,b){
480:     const parse=value=>{const match=/^(\d+)\.(\d+)\.(\d+)-r(\d+)$/.exec(value||"");return match?match.slice(1).map(Number):null;};
481:     const left=parse(a),right=parse(b); if(!left&&!right)return 0;if(!left)return-1;if(!right)return 1;
482:     for(let index=0;index<left.length;index+=1){if(left[index]!==right[index])return left[index]-right[index];}return 0;
483: }
484: async function verifyRetainedRuntime(revision){
485:     if(!revision)return {ok:false,available:false,cacheName:"",revision:"",expected:0,missing:[]};
486:     if(revision===RUNTIME_REVISION||revision===PREVIOUS_RUNTIME_REVISION)return verifyCache(revision);
487:     const cacheName=cacheNameForRevision(revision); if(!(await cacheExists(cacheName)))return {ok:false,available:false,cacheName,revision,expected:0,missing:["index.html"]};
488:     const cache=await caches.open(cacheName); const index=await cache.match(versionedShellUrl("index.html",revision));
489:     return {ok:Boolean(index&&index.ok),available:true,cacheName,revision,expected:null,missing:index&&index.ok?[]:["index.html"]};
490: }
491: async function findRecoveryRuntime(){
492:     const names=(await caches.keys()).filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME);
493:     const revisions=names.map(revisionFromCacheName).filter(Boolean).sort((a,b)=>compareRuntimeRevisions(b,a));
494:     if(PREVIOUS_RUNTIME_REVISION){
495:         const preferred=await verifyRetainedRuntime(PREVIOUS_RUNTIME_REVISION); if(preferred.ok)return preferred;
496:     }
497:     for(const revision of revisions){
498:         if(revision===PREVIOUS_RUNTIME_REVISION)continue;
499:         const candidate=await verifyRetainedRuntime(revision); if(candidate.ok)return candidate;
500:     }
501:     return {ok:false,available:false,cacheName:"",revision:"",expected:0,missing:[]};
502: }
503: // "no-cache" asks the server every time, like "reload" did, but a file the page has just loaded comes back as a 304, not twice.
504: function requestForShellPath(path){ return new Request(versionedShellUrl(path), { cache: "no-cache", credentials:"same-origin" }); }
505: function relativeScopePath(url){
506:     const scope = scopeUrl();
507:     if(url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)){ return ""; }
508:     return url.pathname.slice(scope.pathname.length).replace(/^\/+/, "") || "index.html";
509: }
510: async function cacheExists(cacheName){ if(!cacheName){ return false; } return (await caches.keys()).includes(cacheName); }
511: async function verifyCache(revision = RUNTIME_REVISION){
512:     const cacheName = cacheNameForRevision(revision); const paths=shellPathsForRevision(revision);
513:     if(!revision || !(await cacheExists(cacheName))){ return { ok:false, available:false, cacheName, revision, expected:paths.length, missing:paths.slice() }; }
514:     const cache=await caches.open(cacheName); const missing=[];
515:     for(const path of paths){ const response=await cache.match(versionedShellUrl(path,revision)); if(!response||!response.ok){ missing.push(path); } }
516:     return { ok:missing.length===0, available:true, cacheName, revision,expected:paths.length, missing };
517: }
518: // A few files at a time, not cache.addAll's all-at-once burst. strict: any failure fails the install (as addAll did); otherwise a
519: // file that fails is left for the next try, and the run stops once the deployed worker is no longer this revision.
520: async function cacheShellPaths(cache,paths,lanes,strict){
521:     let next=0,stopped=false;
522:     const lane=async()=>{ while(!stopped&&next<paths.length){ const path=paths[next++];
523:         if(!strict&&!(await deployedRevisionIsCurrent())){ stopped=true; return; }
524:         try{ const response=await fetch(requestForShellPath(path)); if(!response.ok){ throw new Error(`${path} answered ${response.status}`); } await cache.put(versionedShellUrl(path),response); }
525:         catch(error){ if(strict){ stopped=true; throw error; } } } };
526:     await Promise.all(Array.from({length:Math.min(lanes,paths.length)},lane));
527: }
528: async function populateCurrentCache(){
529:     const cache=await caches.open(CACHE_NAME);
530:     try{ await cacheShellPaths(cache,INSTALL_PATHS,INSTALL_LANES,true); const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){ throw new Error(`Application shell cache is incomplete: ${status.missing.join(", ")}`); } return status; }
531:     catch(error){ await caches.delete(CACHE_NAME); throw error; }
532: }
533: let deployedRevisionCheck=null;
534: // fresh skips the memo: the end-of-fill check and every on-demand pack write ask the network again.
535: function deployedRevisionIsCurrent(fresh=false){
536:     const now=Date.now(); if(deployedRevisionCheck&&!fresh&&now-deployedRevisionCheck.at<DEPLOYED_CHECK_MS){ return deployedRevisionCheck.result; }
537:     const result=deployedRevisionProbe(now).then(state=>state===true);
538:     deployedRevisionCheck={at:now,result}; return result;
539: }
540: // true: the deployed worker is this revision; false: it names another one; null: the probe could not tell (offline, error).
541: function deployedRevisionProbe(now=Date.now()){
542:     const url=scopeUrl("service-worker.js"); url.searchParams.set("pack-check",String(now));
543:     return fetch(new Request(url.href,{cache:"no-store",credentials:"same-origin"})).then(async response=>response.ok?(await response.text()).includes(`const RUNTIME_REVISION = "${RUNTIME_REVISION}";`):null).catch(()=>null);
544: }
545: async function verifyOfflinePack(){
546:     const expected=SHELL_PATHS.filter(path=>OFFLINE_PACK_PATHS.has(path)); if(!(await cacheExists(CACHE_NAME))){ return { ok:false, expected:expected.length, missing:expected }; }
547:     const cache=await caches.open(CACHE_NAME); const missing=[];
548:     for(const path of expected){ const response=await cache.match(versionedShellUrl(path)); if(!response||!response.ok){ missing.push(path); } }
549:     return { ok:missing.length===0, expected:expected.length, missing };
550: }
551: let offlinePackFill=null;
552: function fillOfflinePack(){
553:     return offlinePackFill||(offlinePackFill=(async()=>{ try{
554:         const status=await verifyOfflinePack(); if(status.ok||!(await cacheExists(CACHE_NAME))||!(await deployedRevisionIsCurrent())){ return status; }
555:         const cache=await caches.open(CACHE_NAME); await cacheShellPaths(cache,status.missing,OFFLINE_PACK_LANES,false);
556:         // The deployed check is memoised for DEPLOYED_CHECK_MS, so a release published mid-fill could slip newer bytes in under
557:         // this revision's URLs. Re-check fresh at the end; if another release is now deployed, drop what this run kept, so the
558:         // pack stays incomplete and this revision is never treated as a full rollback target with mixed files.
559:         // A probe that cannot tell is asked once more; only a confirmed current revision keeps this run's files.
560:         let state=await deployedRevisionProbe(); if(state===null){ state=await deployedRevisionProbe(); }
561:         if(state!==true){ await Promise.all(status.missing.map(path=>cache.delete(versionedShellUrl(path)))); }
562:         return verifyOfflinePack();
563:     } finally { offlinePackFill=null; } })());
564: }
565: // Checked fresh AFTER the fetch: if this revision is still the deployed one now, the bytes fetched before are this revision's.
566: async function keepOfflinePackFile(path,response){ if(await cacheExists(CACHE_NAME)&&await deployedRevisionIsCurrent(true)){ await (await caches.open(CACHE_NAME)).put(versionedShellUrl(path),response); } }
567: // A pack file this revision's page asks for before the pack is in: the same request the install makes, kept for next time.
568: async function offlinePackResponse(event,path){
569:     try{ const response=await fetch(requestForShellPath(path)); if(response.ok&&!response.redirected){ event.waitUntil(keepOfflinePackFile(path,response.clone()).catch(()=>{})); } return response; }
570:     catch(error){ return Response.error(); }
571: }
572: async function readForcedRevision(){
573:     if(!(await cacheExists(MODE_CACHE_NAME))){ return ""; }
574:     const cache=await caches.open(MODE_CACHE_NAME); const response=await cache.match(scopeUrl("__cms_runtime_mode__").href); if(!response){ return ""; }
575:     try{return(await response.text()).trim();}catch(error){return"";}
576: }
577: async function writeForcedRevision(revision){ const cache=await caches.open(MODE_CACHE_NAME); await cache.put(scopeUrl("__cms_runtime_mode__").href,new Response(String(revision||""),{headers:{"content-type":"text/plain; charset=utf-8"}})); }
578: async function clearForcedRevision(){ await caches.delete(MODE_CACHE_NAME); }
579: async function chooseNavigationRuntime(){
580:     const forcedRevision=await readForcedRevision();
581:     if(forcedRevision){ const forcedStatus=await verifyRetainedRuntime(forcedRevision); if(forcedStatus.ok){return forcedStatus;} await clearForcedRevision(); }
582:     const currentStatus=await verifyCache(RUNTIME_REVISION); if(currentStatus.ok){return currentStatus;}
583:     const recovery=await findRecoveryRuntime(); if(recovery.ok)return recovery;
584:     return null;
585: }
586: async function getStatusBundle(){ const current=await verifyCache(RUNTIME_REVISION); const pack=await verifyOfflinePack(); const previous=PREVIOUS_RUNTIME_REVISION?await verifyCache(PREVIOUS_RUNTIME_REVISION):{ok:false,available:false,cacheName:"",revision:"",expected:SHELL_PATHS.length,missing:SHELL_PATHS.slice()}; const recovery=await findRecoveryRuntime(); return{current,pack:{ok:pack.ok,expected:pack.expected,missing:pack.missing.length},previous,recovery,forcedRevision:await readForcedRevision(),cacheNames:await caches.keys()}; }
587: async function probeNetwork(){
588:     const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),NETWORK_PROBE_TIMEOUT_MS); const url=scopeUrl("service-worker.js"); url.searchParams.set("network-probe",`${Date.now()}-${Math.random().toString(36).slice(2)}`);
589:     try{ const response=await fetch(new Request(url.href,{cache:"no-store",credentials:"same-origin",signal:controller.signal})); return{online:response.ok,status:response.status}; }
590:     catch(error){ return{online:false,status:0,error:error?.name||error?.message||String(error)}; }
591:     finally{ clearTimeout(timeout); }
592: }
593: function replyToClient(event,payload){ const port=event.ports&&event.ports[0]; if(port){port.postMessage(payload);} }
594: self.addEventListener("install",event=>{ event.waitUntil(populateCurrentCache()); });
595: self.addEventListener("message",event=>{
596:     const type=event.data&&event.data.type;
597:     if(type==="CMS_PROBE_NETWORK"){ event.waitUntil((async()=>{ const status=await probeNetwork(); replyToClient(event,{type:"CMS_NETWORK_STATUS",ok:true,...status}); })()); return; }
598:     if(type==="CMS_GET_CACHE_STATUS"){ event.waitUntil((async()=>{ try{ const status=await getStatusBundle(); replyToClient(event,{type:"CMS_CACHE_STATUS",ok:status.current.ok,revision:RUNTIME_REVISION,previousRevision:PREVIOUS_RUNTIME_REVISION,...status}); }catch(error){ replyToClient(event,{type:"CMS_CACHE_STATUS",ok:false,revision:RUNTIME_REVISION,error:error?.message||String(error)}); } })()); return; }
599:     if(type==="CMS_ACTIVATE_UPDATE"){ event.waitUntil((async()=>{ try{ const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){ replyToClient(event,{type:"CMS_ACTIVATION_REJECTED",ok:false,revision:RUNTIME_REVISION,missing:status.missing}); return; } await self.skipWaiting(); replyToClient(event,{type:"CMS_ACTIVATION_ACCEPTED",ok:true,revision:RUNTIME_REVISION}); }catch(error){ replyToClient(event,{type:"CMS_ACTIVATION_REJECTED",ok:false,revision:RUNTIME_REVISION,error:error?.message||String(error)}); } })()); return; }
600:     if(type==="CMS_ROLLBACK_TO_PREVIOUS"){ event.waitUntil((async()=>{ try{ const recovery=await findRecoveryRuntime(); if(!recovery.ok){throw new Error("No verified previous application shell is available for rollback.");} await writeForcedRevision(recovery.revision); replyToClient(event,{type:"CMS_ROLLBACK_ACCEPTED",ok:true,revision:recovery.revision}); }catch(error){ replyToClient(event,{type:"CMS_ROLLBACK_REJECTED",ok:false,error:error?.message||String(error)}); } })()); return; }
601:     if(type==="CMS_FILL_OFFLINE_PACK"){ event.waitUntil(fillOfflinePack().then(status=>replyToClient(event,{type:"CMS_OFFLINE_PACK_STATUS",ok:status.ok,revision:RUNTIME_REVISION,expected:status.expected,missing:status.missing.length})).catch(()=>{})); return; }
602:     if(type==="CMS_CLEAR_ROLLBACK"){ event.waitUntil((async()=>{ await clearForcedRevision(); replyToClient(event,{type:"CMS_ROLLBACK_CLEARED",ok:true,revision:RUNTIME_REVISION}); })()); }
603: });
604: self.addEventListener("activate",event=>{ event.waitUntil((async()=>{ const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){throw new Error(`Refusing activation with incomplete application shell: ${status.missing.join(", ")}`);} await clearForcedRevision(); const recovery=await findRecoveryRuntime(); const keepShellCaches=new Set([CACHE_NAME,recovery.ok?recovery.cacheName:""] .filter(Boolean)); const keepImageCaches=new Set([V10_IMAGE_CACHE_NAME,recovery.ok?v10ImageCacheName(recovery.revision):""].filter(Boolean)); const cacheNames=await caches.keys(); await Promise.all(cacheNames.map(name=>{if(name.startsWith(CACHE_PREFIX)&&!keepShellCaches.has(name)){return caches.delete(name);}if(name.startsWith(MODE_CACHE_PREFIX)&&name!==MODE_CACHE_NAME){return caches.delete(name);}if(name.startsWith(V10_IMAGE_CACHE_PREFIX)&&!keepImageCaches.has(name)){return caches.delete(name);}return Promise.resolve(false);})); await self.clients.claim(); })()); });
605: async function cachedShellResponse(path,revision){ const cacheName=cacheNameForRevision(revision); if(!cacheName||!(await cacheExists(cacheName))){return null;} const cache=await caches.open(cacheName); return cache.match(versionedShellUrl(path,revision)); }
606: // r99 (R99-01): the themed (Silver, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise) loading rooms are kept like the rooms (cache-first once seen), so a themed phone opens
607: // offline in its own clubhouse; the Wooden loading room stays in the shell.
608: const THEMED_LOADING_PATH = /^assets\/loading\/(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/ENV_LOADING_[A-Z0-9_]+\.webp$/;
609: function isV10ImagePath(path){ return V10_IMAGE_PATH.test(path)||ON_DEMAND_DATA_PATH.test(path)||THEMED_LOADING_PATH.test(path); }
610: // Images follow the shell the page runs: after a rollback they come from the retained revision's own image cache
611: // (or its shell cache, for revisions that precached them), so an offline rollback keeps the art it had viewed. A miss is
612: // fetched by path: each Team V image path names one generation (_V<n> name, bytes pinned by v10-foundation F9c).
613: async function v10ImageRevision(){ const forced=await readForcedRevision(); return forced&&forced!==RUNTIME_REVISION&&await cacheExists(cacheNameForRevision(forced))?forced:RUNTIME_REVISION; }
614: async function v10ImageResponse(event,request,path){
615:     const revision=await v10ImageRevision(); const cache=await caches.open(v10ImageCacheName(revision)); const key=scopeUrl(path).href;
616:     const cached=await cache.match(key); if(cached){ return cached; }
617:     if(revision!==RUNTIME_REVISION){ const retained=await cachedShellResponse(path,revision); if(retained){ return retained; } }
618:     const response=await fetch(revalidatedRequest(path));
619:     if(response&&response.ok&&response.type==="basic"){ event.waitUntil(cache.put(key,response.clone()).catch(()=>{})); }
620:     return response;
621: }
622: async function unversionedShellResponse(event,request,path){
623:     const revision=await v10ImageRevision(); const cached=await cachedShellResponse(path,revision)||(revision!==RUNTIME_REVISION?await cachedShellResponse(path,RUNTIME_REVISION):null);
624:     return cached||(revision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(revalidatedRequest(path)));
625: }
626: self.addEventListener("fetch",event=>{
627:     const request=event.request; if(request.method!=="GET"){return;} const url=new URL(request.url); const scope=scopeUrl(); if(url.origin!==scope.origin){return;}
628:     // r88 STORY: the full history site (chronicle/) is its own static site. The worker never answers for it (no shell index.html
629:     // in place of its pages, nothing cached), so it always comes from the network and the game's caches stay the game's.
630:     if(CHRONICLE_PATH.test(relativeScopePath(url))){return;}
631:     if(request.mode==="navigate"){
632:         const path=relativeScopePath(url);
633:         if(STANDALONE_PAGE_NAVIGATION_PATHS.has(path)){ event.respondWith(fetch(networkOnlyRequest(request)).catch(()=>standalonePageOffline())); return; }
634:         if(SHELL_FRAME_NAVIGATION_PATHS.has(path)){ event.respondWith((async()=>{ const selected=await chooseNavigationRuntime(); const cached=selected?await cachedShellResponse(path,selected.revision):null; return cached||((!selected||selected.revision===RUNTIME_REVISION)&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(request)); })()); return; }
635:         event.respondWith((async()=>{ const selected=await chooseNavigationRuntime(); if(selected){const cached=await cachedShellResponse("index.html",selected.revision);if(cached){return cached;}} return fetch(request); })()); return;
636:     }
637:     const path=relativeScopePath(url); if(!path){return;} if(isV10ImagePath(path)){ event.respondWith(v10ImageResponse(event,request,path)); return; } if(ACCEPTANCE_ONLY_SCRIPT_PATHS.has(path)){ const asked=url.searchParams.get("v")||""; event.respondWith((async()=>{ const cached=asked&&asked!==RUNTIME_REVISION?await cachedShellResponse(path,asked):null; return cached||fetch(networkOnlyRequest(request)); })()); return; } if(path===RUNTIME_CONFIG_PATH){return;} if(UNVERSIONED_SHELL_ASSET_PATHS.has(path)&&!url.searchParams.get("v")){ event.respondWith(unversionedShellResponse(event,request,path)); return; } const requestedRevision=url.searchParams.get("v")||""; if(!requestedRevision){return;}
638:     event.respondWith((async()=>{const cached=await cachedShellResponse(path,requestedRevision);return cached||(requestedRevision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):Response.error());})());
639: });
640: self.__CMS_SERVICE_WORKER_DIAGNOSTICS__=Object.freeze({revision:RUNTIME_REVISION,previousRevision:PREVIOUS_RUNTIME_REVISION,cacheName:CACHE_NAME,previousCacheName:PREVIOUS_CACHE_NAME,modeCacheName:MODE_CACHE_NAME,shellPaths:SHELL_PATHS,previousShellPaths:PREVIOUS_SHELL_PATHS});
```

(End of packet FX3. Answer with the report only.)

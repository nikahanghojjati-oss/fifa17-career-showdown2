# Fable 5.2 red-team job FR8: Start-up and updates: the right build, the right clubhouse, no flash, nothing blocks a step

You are an independent red-team reviewer. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 10 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo). Each plays on his own phone or Chromebook, and both share one Firebase Firestore database (Spark free tier, billing off: every read and write counts; the Firestore cache is memory-only).
- Sign-in is a Google popup (Firebase Auth). Permanent pairing: Daniel's phone shows a code, Nik taps JOIN on Home; UNPAIR in Settings. Only Daniel starts a Showdown and picks 1, 3, 5 or 10 seasons.
- Each season runs in this order, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette (RRR: each goal loads one bullet into the opponent's gun, ONE trigger pull per season) -> Prime Pack (guess a masked player: 4/3/2/1 points or nothing, never both managers) -> Transfer War (a shared 15-minute window on the server clock, then private guesses and signings, LOCK) -> the season is played in FIFA -> Season Results (each manager enters and publishes his own result; private until both publish) -> the ONE shared Season Commit (Daniel's LOCK & CONFIRM SEASON, Nik's CONFIRM SEASON, both acknowledgements) -> CONTINUE to the next season, or after the last season Terminal Close and the Final Winner / Showdown Champion screen.
- Sacked: either manager ticks it on Season Results, and the Showdown ends after that season; points so far decide. END SHOWDOWN (either manager) ends it early; ended-early Showdowns never count.
- Scoring: Europa League +3 or Champions League +5, never both. Perfect season 15, Golden Showdown 150 (10 seasons). No tiebreak anywhere: equal points = DRAW.
- Finished Showdowns feed History, Standings CAREER and career totals at once.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is ever dimmed or covered; one manager's phone must never invent the other's action; a private pick, guess, signing or score never shows before the game reveals it.

## "Phoenix" = the 3.0.0 bar
No FAIR, NORMAL-PLAY sequence may break a Showdown. Any phone can reload, be killed, go offline, sleep, be swapped for another device (fresh browser, same manager signs in), run two tabs, or have its clock jump mid-season, and the Showdown must resume exactly where the shared record says, with nothing lost, repeated or invented, and every tap landing at most once. Safety stays in the background: no new confirm dialogs, warnings or extra taps.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 832607b088efae308ecd6648177a35a988d397fe (gameplay/r101, the first update after 3.0.0 Phoenix, which is live on main).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Large files are cut to the functions that decide these paths. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).

## Threat model (important)
This is a private two-player tool.
- **Out of scope:** anything that needs a modified app, the console, hand-made Firestore requests, a third person, a stolen account, or "an attacker". Also out: old saves, old app versions, mixed versions, upgrade paths and in-progress games from older builds. The game has not launched, so there is no backward compatibility; both phones always run this build. The ONE old thing that must keep working is the finished Arsenal v Burnley Showdown in History (same numbers everywhere).
- **In scope:** anything that can happen in NORMAL play on the real app:
  - two phones acting at the same instant, double taps, retries after a network error;
  - a phone offline, asleep or hidden, a tab killed or reloaded at any moment, two tabs of one manager;
  - a phone swapped for a fresh browser mid-season, a phone joining late;
  - a phone clock minutes off or jumping, a slow network or a slow phone;
  - a listener stream that dies silently (the SDK serves cached copies and calls no error callback);
  - a service-worker update of this same 3.0.0 build.

## Why this job
How the game starts and updates, and what 3.0 adds:
- **Service worker:** the static site runs from a versioned shell cache (`RUNTIME_REVISION`); Team V pictures load on first view into a per-revision image cache; an update is installed in the background and applied by js/offlineApp.js when it is safe (`autoUpdateSafe`), never in the middle of a step. A forced revision (rollback) can pick a retained runtime. 3.0.0 bumps the revision; both phones must end up on the same build, but mixed versions are out of scope (pre-launch).
- **Reus Gate:** the loading screen stays until the next screen is really ready (Home's sheets, fonts, plates and top bar; a pending resume; a live game's resume; a fresh device's Champion run; League Roulette's first drawn frame), and every hold is bounded by the 15 s startup cap (js/ssjr.js) or the 15 s screen hold (`LOAD_HOLD_MAX_MS`, js/v10Screens.js).
- **Clubhouses (premium only):** 11 material clubhouses (Wooden, Platinum (key `silver`), Black Steel (`black`), Graphite (`matte`), Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise). Each device keeps its pick in localStorage (`cmsClubhouseTheme`); an inline script in index.html sets it before any sheet or picture is asked for and rewrites `plates-hc/` and `r78-marble-tile` urls to that clubhouse, so no room ever paints in the wrong clubhouse or in an old low-quality version, and nothing flashes. The picked clubhouse's loading room is preloaded first.
- **Phoenix rise (#1581, js/flightRecorder.js):** after a reload or crash recovery, players see only a 1-second phoenix rise over the loading status; the Flight Recorder behind it is silent (no page, no plaque). The rule for every new feature: it never sits between two game steps, and if it fails the game goes on.

## What counts as a finding
A finding must give:
1. what the player sees;
2. an exact sequence of normal actions (and timings, if any) that causes it;
3. the file:line(s) in THIS packet that cause it, with a short quote;
4. its severity;
5. the smallest fix idea (one line).

You cannot run the code, so label each finding:
- **TRACED:** you followed every step through the quoted code and are sure;
- **UNSURE:** it depends on code not in this packet, or on timing you could not settle. Say exactly what.

Never present a guess as a bug. Before reporting, try to refute each finding yourself by looking for the guard that would stop it, and drop it if you find one.

**Severity:**
- **P0:** a Showdown can't continue for good, data is lost or corrupted, or a wrong winner or wrong points stick;
- **P1:** a step is blocked until a reload or worse, a tap lands twice or never, a wrong result sticks, or a private value shows early;
- **P2:** wrong or stuck but recovers by itself within about a minute or with one tap;
- **P3:** cosmetic or wording.

## Do not report
- style, naming, refactors, tests or comments;
- looks, fonts or layout;
- performance, unless it costs Firebase reads in normal play (then give the count per season);
- fixes that add a confirm dialog, a warning or an extra tap;
- anything under "Known" below.

Report at most 8 findings, and stop when you have 3 TRACED P0/P1s.

## Report format (plain words, one markdown answer)
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (832607b0).
- Then one block per finding: ID (FR8-01, FR8-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Stuck or skipped start.** Can any gate in js/ssjr.js or js/v10Screens.js (Reus Gate, resume gate, live-game gate, champion gate, league gate, the screen pending hold) hold the loading screen longer than its 15 s cap, never release it, or release it onto an empty, half-drawn or wrong screen (Home flashing before the resume lands)? Can a gate wait on a promise that never settles, or on an element that never appears?
2. **Updates mid-game.** Can a service-worker update of this same build apply in the middle of a step (a kick, a Prime Pack stage, the Transfer War window, Season Results, the commit), reload a page with a tap in flight, leave the shell and its pictures or data on different revisions, or loop (reload after reload)? Can `chooseNavigationRuntime` or a forced revision serve a stale shell after the new one is active?
3. **Clubhouse and no flash.** With each of the 11 clubhouses picked: can any room, plate, marble tile or loading room paint first in Wooden or in another clubhouse, or load an old low-quality picture (premium only)? Check that every clubhouse key in the index.html script, the service worker (`THEMED_LOADING_PATH`, `UNVERSIONED_SHELL_ASSET_PATHS`) and Settings agrees (a clubhouse missing from one list falls back silently). Can a picture that fails to load hold a screen for good?
4. **Phoenix rise.** Can the rise or the Flight Recorder delay, cover or block a step (a button, a timer, the loading screen's release), write to Firebase, throw into the boot, or show on a normal cold start? Does it cost any Firebase read?
5. **Offline and first visit.** On a first visit, offline, or with the image cache evicted: does every start path land on a usable Home or a clear error screen within the cap, with no screen covered or dimmed?

## Known (do not report)
- The Reus Gate and screen holds are capped at 15 s by design; after the cap the cover drops as it does today.
- Pictures are cache-first per revision; the first view of a screen in a new revision fetches its pictures (by design).
- The Story site (chronicle/) and the Device check pages always come from the network, by design.
- Look, colour and layout are out of scope; only wrong-clubhouse, old-version or missing pictures and flashes count.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); both phones run this build.

## Files

## FILE: service-worker.js (641 lines in total)
### lines 1-123
```javascript
1: const RUNTIME_REVISION = "3.0.0-r100";
2: const PREVIOUS_RUNTIME_REVISION = "2.12.0-r99";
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
```
### lines 480-640
```javascript
480: function compareRuntimeRevisions(a,b){
481:     const parse=value=>{const match=/^(\d+)\.(\d+)\.(\d+)-r(\d+)$/.exec(value||"");return match?match.slice(1).map(Number):null;};
482:     const left=parse(a),right=parse(b); if(!left&&!right)return 0;if(!left)return-1;if(!right)return 1;
483:     for(let index=0;index<left.length;index+=1){if(left[index]!==right[index])return left[index]-right[index];}return 0;
484: }
485: async function verifyRetainedRuntime(revision){
486:     if(!revision)return {ok:false,available:false,cacheName:"",revision:"",expected:0,missing:[]};
487:     if(revision===RUNTIME_REVISION||revision===PREVIOUS_RUNTIME_REVISION)return verifyCache(revision);
488:     const cacheName=cacheNameForRevision(revision); if(!(await cacheExists(cacheName)))return {ok:false,available:false,cacheName,revision,expected:0,missing:["index.html"]};
489:     const cache=await caches.open(cacheName); const index=await cache.match(versionedShellUrl("index.html",revision));
490:     return {ok:Boolean(index&&index.ok),available:true,cacheName,revision,expected:null,missing:index&&index.ok?[]:["index.html"]};
491: }
492: async function findRecoveryRuntime(){
493:     const names=(await caches.keys()).filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME);
494:     const revisions=names.map(revisionFromCacheName).filter(Boolean).sort((a,b)=>compareRuntimeRevisions(b,a));
495:     if(PREVIOUS_RUNTIME_REVISION){
496:         const preferred=await verifyRetainedRuntime(PREVIOUS_RUNTIME_REVISION); if(preferred.ok)return preferred;
497:     }
498:     for(const revision of revisions){
499:         if(revision===PREVIOUS_RUNTIME_REVISION)continue;
500:         const candidate=await verifyRetainedRuntime(revision); if(candidate.ok)return candidate;
501:     }
502:     return {ok:false,available:false,cacheName:"",revision:"",expected:0,missing:[]};
503: }
504: // "no-cache" asks the server every time, like "reload" did, but a file the page has just loaded comes back as a 304, not twice.
505: function requestForShellPath(path){ return new Request(versionedShellUrl(path), { cache: "no-cache", credentials:"same-origin" }); }
506: function relativeScopePath(url){
507:     const scope = scopeUrl();
508:     if(url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)){ return ""; }
509:     return url.pathname.slice(scope.pathname.length).replace(/^\/+/, "") || "index.html";
510: }
511: async function cacheExists(cacheName){ if(!cacheName){ return false; } return (await caches.keys()).includes(cacheName); }
512: async function verifyCache(revision = RUNTIME_REVISION){
513:     const cacheName = cacheNameForRevision(revision); const paths=shellPathsForRevision(revision);
514:     if(!revision || !(await cacheExists(cacheName))){ return { ok:false, available:false, cacheName, revision, expected:paths.length, missing:paths.slice() }; }
515:     const cache=await caches.open(cacheName); const missing=[];
516:     for(const path of paths){ const response=await cache.match(versionedShellUrl(path,revision)); if(!response||!response.ok){ missing.push(path); } }
517:     return { ok:missing.length===0, available:true, cacheName, revision,expected:paths.length, missing };
518: }
519: // A few files at a time, not cache.addAll's all-at-once burst. strict: any failure fails the install (as addAll did); otherwise a
520: // file that fails is left for the next try, and the run stops once the deployed worker is no longer this revision.
521: async function cacheShellPaths(cache,paths,lanes,strict){
522:     let next=0,stopped=false;
523:     const lane=async()=>{ while(!stopped&&next<paths.length){ const path=paths[next++];
524:         if(!strict&&!(await deployedRevisionIsCurrent())){ stopped=true; return; }
525:         try{ const response=await fetch(requestForShellPath(path)); if(!response.ok){ throw new Error(`${path} answered ${response.status}`); } await cache.put(versionedShellUrl(path),response); }
526:         catch(error){ if(strict){ stopped=true; throw error; } } } };
527:     await Promise.all(Array.from({length:Math.min(lanes,paths.length)},lane));
528: }
529: async function populateCurrentCache(){
530:     const cache=await caches.open(CACHE_NAME);
531:     try{ await cacheShellPaths(cache,INSTALL_PATHS,INSTALL_LANES,true); const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){ throw new Error(`Application shell cache is incomplete: ${status.missing.join(", ")}`); } return status; }
532:     catch(error){ await caches.delete(CACHE_NAME); throw error; }
533: }
534: let deployedRevisionCheck=null;
535: // fresh skips the memo: the end-of-fill check and every on-demand pack write ask the network again.
536: function deployedRevisionIsCurrent(fresh=false){
537:     const now=Date.now(); if(deployedRevisionCheck&&!fresh&&now-deployedRevisionCheck.at<DEPLOYED_CHECK_MS){ return deployedRevisionCheck.result; }
538:     const result=deployedRevisionProbe(now).then(state=>state===true);
539:     deployedRevisionCheck={at:now,result}; return result;
540: }
541: // true: the deployed worker is this revision; false: it names another one; null: the probe could not tell (offline, error).
542: function deployedRevisionProbe(now=Date.now()){
543:     const url=scopeUrl("service-worker.js"); url.searchParams.set("pack-check",String(now));
544:     return fetch(new Request(url.href,{cache:"no-store",credentials:"same-origin"})).then(async response=>response.ok?(await response.text()).includes(`const RUNTIME_REVISION = "${RUNTIME_REVISION}";`):null).catch(()=>null);
545: }
546: async function verifyOfflinePack(){
547:     const expected=SHELL_PATHS.filter(path=>OFFLINE_PACK_PATHS.has(path)); if(!(await cacheExists(CACHE_NAME))){ return { ok:false, expected:expected.length, missing:expected }; }
548:     const cache=await caches.open(CACHE_NAME); const missing=[];
549:     for(const path of expected){ const response=await cache.match(versionedShellUrl(path)); if(!response||!response.ok){ missing.push(path); } }
550:     return { ok:missing.length===0, expected:expected.length, missing };
551: }
552: let offlinePackFill=null;
553: function fillOfflinePack(){
554:     return offlinePackFill||(offlinePackFill=(async()=>{ try{
555:         const status=await verifyOfflinePack(); if(status.ok||!(await cacheExists(CACHE_NAME))||!(await deployedRevisionIsCurrent())){ return status; }
556:         const cache=await caches.open(CACHE_NAME); await cacheShellPaths(cache,status.missing,OFFLINE_PACK_LANES,false);
557:         // The deployed check is memoised for DEPLOYED_CHECK_MS, so a release published mid-fill could slip newer bytes in under
558:         // this revision's URLs. Re-check fresh at the end; if another release is now deployed, drop what this run kept, so the
559:         // pack stays incomplete and this revision is never treated as a full rollback target with mixed files.
560:         // A probe that cannot tell is asked once more; only a confirmed current revision keeps this run's files.
561:         let state=await deployedRevisionProbe(); if(state===null){ state=await deployedRevisionProbe(); }
562:         if(state!==true){ await Promise.all(status.missing.map(path=>cache.delete(versionedShellUrl(path)))); }
563:         return verifyOfflinePack();
564:     } finally { offlinePackFill=null; } })());
565: }
566: // Checked fresh AFTER the fetch: if this revision is still the deployed one now, the bytes fetched before are this revision's.
567: async function keepOfflinePackFile(path,response){ if(await cacheExists(CACHE_NAME)&&await deployedRevisionIsCurrent(true)){ await (await caches.open(CACHE_NAME)).put(versionedShellUrl(path),response); } }
568: // A pack file this revision's page asks for before the pack is in: the same request the install makes, kept for next time.
569: async function offlinePackResponse(event,path){
570:     try{ const response=await fetch(requestForShellPath(path)); if(response.ok&&!response.redirected){ event.waitUntil(keepOfflinePackFile(path,response.clone()).catch(()=>{})); } return response; }
571:     catch(error){ return Response.error(); }
572: }
573: async function readForcedRevision(){
574:     if(!(await cacheExists(MODE_CACHE_NAME))){ return ""; }
575:     const cache=await caches.open(MODE_CACHE_NAME); const response=await cache.match(scopeUrl("__cms_runtime_mode__").href); if(!response){ return ""; }
576:     try{return(await response.text()).trim();}catch(error){return"";}
577: }
578: async function writeForcedRevision(revision){ const cache=await caches.open(MODE_CACHE_NAME); await cache.put(scopeUrl("__cms_runtime_mode__").href,new Response(String(revision||""),{headers:{"content-type":"text/plain; charset=utf-8"}})); }
579: async function clearForcedRevision(){ await caches.delete(MODE_CACHE_NAME); }
580: async function chooseNavigationRuntime(){
581:     const forcedRevision=await readForcedRevision();
582:     if(forcedRevision){ const forcedStatus=await verifyRetainedRuntime(forcedRevision); if(forcedStatus.ok){return forcedStatus;} await clearForcedRevision(); }
583:     const currentStatus=await verifyCache(RUNTIME_REVISION); if(currentStatus.ok){return currentStatus;}
584:     const recovery=await findRecoveryRuntime(); if(recovery.ok)return recovery;
585:     return null;
586: }
587: async function getStatusBundle(){ const current=await verifyCache(RUNTIME_REVISION); const pack=await verifyOfflinePack(); const previous=PREVIOUS_RUNTIME_REVISION?await verifyCache(PREVIOUS_RUNTIME_REVISION):{ok:false,available:false,cacheName:"",revision:"",expected:SHELL_PATHS.length,missing:SHELL_PATHS.slice()}; const recovery=await findRecoveryRuntime(); return{current,pack:{ok:pack.ok,expected:pack.expected,missing:pack.missing.length},previous,recovery,forcedRevision:await readForcedRevision(),cacheNames:await caches.keys()}; }
588: async function probeNetwork(){
589:     const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),NETWORK_PROBE_TIMEOUT_MS); const url=scopeUrl("service-worker.js"); url.searchParams.set("network-probe",`${Date.now()}-${Math.random().toString(36).slice(2)}`);
590:     try{ const response=await fetch(new Request(url.href,{cache:"no-store",credentials:"same-origin",signal:controller.signal})); return{online:response.ok,status:response.status}; }
591:     catch(error){ return{online:false,status:0,error:error?.name||error?.message||String(error)}; }
592:     finally{ clearTimeout(timeout); }
593: }
594: function replyToClient(event,payload){ const port=event.ports&&event.ports[0]; if(port){port.postMessage(payload);} }
595: self.addEventListener("install",event=>{ event.waitUntil(populateCurrentCache()); });
596: self.addEventListener("message",event=>{
597:     const type=event.data&&event.data.type;
598:     if(type==="CMS_PROBE_NETWORK"){ event.waitUntil((async()=>{ const status=await probeNetwork(); replyToClient(event,{type:"CMS_NETWORK_STATUS",ok:true,...status}); })()); return; }
599:     if(type==="CMS_GET_CACHE_STATUS"){ event.waitUntil((async()=>{ try{ const status=await getStatusBundle(); replyToClient(event,{type:"CMS_CACHE_STATUS",ok:status.current.ok,revision:RUNTIME_REVISION,previousRevision:PREVIOUS_RUNTIME_REVISION,...status}); }catch(error){ replyToClient(event,{type:"CMS_CACHE_STATUS",ok:false,revision:RUNTIME_REVISION,error:error?.message||String(error)}); } })()); return; }
600:     if(type==="CMS_ACTIVATE_UPDATE"){ event.waitUntil((async()=>{ try{ const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){ replyToClient(event,{type:"CMS_ACTIVATION_REJECTED",ok:false,revision:RUNTIME_REVISION,missing:status.missing}); return; } await self.skipWaiting(); replyToClient(event,{type:"CMS_ACTIVATION_ACCEPTED",ok:true,revision:RUNTIME_REVISION}); }catch(error){ replyToClient(event,{type:"CMS_ACTIVATION_REJECTED",ok:false,revision:RUNTIME_REVISION,error:error?.message||String(error)}); } })()); return; }
601:     if(type==="CMS_ROLLBACK_TO_PREVIOUS"){ event.waitUntil((async()=>{ try{ const recovery=await findRecoveryRuntime(); if(!recovery.ok){throw new Error("No verified previous application shell is available for rollback.");} await writeForcedRevision(recovery.revision); replyToClient(event,{type:"CMS_ROLLBACK_ACCEPTED",ok:true,revision:recovery.revision}); }catch(error){ replyToClient(event,{type:"CMS_ROLLBACK_REJECTED",ok:false,error:error?.message||String(error)}); } })()); return; }
602:     if(type==="CMS_FILL_OFFLINE_PACK"){ event.waitUntil(fillOfflinePack().then(status=>replyToClient(event,{type:"CMS_OFFLINE_PACK_STATUS",ok:status.ok,revision:RUNTIME_REVISION,expected:status.expected,missing:status.missing.length})).catch(()=>{})); return; }
603:     if(type==="CMS_CLEAR_ROLLBACK"){ event.waitUntil((async()=>{ await clearForcedRevision(); replyToClient(event,{type:"CMS_ROLLBACK_CLEARED",ok:true,revision:RUNTIME_REVISION}); })()); }
604: });
605: self.addEventListener("activate",event=>{ event.waitUntil((async()=>{ const status=await verifyCache(RUNTIME_REVISION); if(!status.ok){throw new Error(`Refusing activation with incomplete application shell: ${status.missing.join(", ")}`);} await clearForcedRevision(); const recovery=await findRecoveryRuntime(); const keepShellCaches=new Set([CACHE_NAME,recovery.ok?recovery.cacheName:""] .filter(Boolean)); const keepImageCaches=new Set([V10_IMAGE_CACHE_NAME,recovery.ok?v10ImageCacheName(recovery.revision):""].filter(Boolean)); const cacheNames=await caches.keys(); await Promise.all(cacheNames.map(name=>{if(name.startsWith(CACHE_PREFIX)&&!keepShellCaches.has(name)){return caches.delete(name);}if(name.startsWith(MODE_CACHE_PREFIX)&&name!==MODE_CACHE_NAME){return caches.delete(name);}if(name.startsWith(V10_IMAGE_CACHE_PREFIX)&&!keepImageCaches.has(name)){return caches.delete(name);}return Promise.resolve(false);})); await self.clients.claim(); })()); });
606: async function cachedShellResponse(path,revision){ const cacheName=cacheNameForRevision(revision); if(!cacheName||!(await cacheExists(cacheName))){return null;} const cache=await caches.open(cacheName); return cache.match(versionedShellUrl(path,revision)); }
607: // r99 (R99-01): the themed (Silver, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola, Turquoise) loading rooms are kept like the rooms (cache-first once seen), so a themed phone opens
608: // offline in its own clubhouse; the Wooden loading room stays in the shell.
609: const THEMED_LOADING_PATH = /^assets\/loading\/(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/ENV_LOADING_[A-Z0-9_]+\.webp$/;
610: function isV10ImagePath(path){ return V10_IMAGE_PATH.test(path)||ON_DEMAND_DATA_PATH.test(path)||THEMED_LOADING_PATH.test(path); }
611: // Images follow the shell the page runs: after a rollback they come from the retained revision's own image cache
612: // (or its shell cache, for revisions that precached them), so an offline rollback keeps the art it had viewed. A miss is
613: // fetched by path: each Team V image path names one generation (_V<n> name, bytes pinned by v10-foundation F9c).
614: async function v10ImageRevision(){ const forced=await readForcedRevision(); return forced&&forced!==RUNTIME_REVISION&&await cacheExists(cacheNameForRevision(forced))?forced:RUNTIME_REVISION; }
615: async function v10ImageResponse(event,request,path){
616:     const revision=await v10ImageRevision(); const cache=await caches.open(v10ImageCacheName(revision)); const key=scopeUrl(path).href;
617:     const cached=await cache.match(key); if(cached){ return cached; }
618:     if(revision!==RUNTIME_REVISION){ const retained=await cachedShellResponse(path,revision); if(retained){ return retained; } }
619:     const response=await fetch(revalidatedRequest(path));
620:     if(response&&response.ok&&response.type==="basic"){ event.waitUntil(cache.put(key,response.clone()).catch(()=>{})); }
621:     return response;
622: }
623: async function unversionedShellResponse(event,request,path){
624:     const revision=await v10ImageRevision(); const cached=await cachedShellResponse(path,revision)||(revision!==RUNTIME_REVISION?await cachedShellResponse(path,RUNTIME_REVISION):null);
625:     return cached||(revision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(revalidatedRequest(path)));
626: }
627: self.addEventListener("fetch",event=>{
628:     const request=event.request; if(request.method!=="GET"){return;} const url=new URL(request.url); const scope=scopeUrl(); if(url.origin!==scope.origin){return;}
629:     // r88 STORY: the full history site (chronicle/) is its own static site. The worker never answers for it (no shell index.html
630:     // in place of its pages, nothing cached), so it always comes from the network and the game's caches stay the game's.
631:     if(CHRONICLE_PATH.test(relativeScopePath(url))){return;}
632:     if(request.mode==="navigate"){
633:         const path=relativeScopePath(url);
634:         if(STANDALONE_PAGE_NAVIGATION_PATHS.has(path)){ event.respondWith(fetch(networkOnlyRequest(request)).catch(()=>standalonePageOffline())); return; }
635:         if(SHELL_FRAME_NAVIGATION_PATHS.has(path)){ event.respondWith((async()=>{ const selected=await chooseNavigationRuntime(); const cached=selected?await cachedShellResponse(path,selected.revision):null; return cached||((!selected||selected.revision===RUNTIME_REVISION)&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):fetch(request)); })()); return; }
636:         event.respondWith((async()=>{ const selected=await chooseNavigationRuntime(); if(selected){const cached=await cachedShellResponse("index.html",selected.revision);if(cached){return cached;}} return fetch(request); })()); return;
637:     }
638:     const path=relativeScopePath(url); if(!path){return;} if(isV10ImagePath(path)){ event.respondWith(v10ImageResponse(event,request,path)); return; } if(ACCEPTANCE_ONLY_SCRIPT_PATHS.has(path)){ const asked=url.searchParams.get("v")||""; event.respondWith((async()=>{ const cached=asked&&asked!==RUNTIME_REVISION?await cachedShellResponse(path,asked):null; return cached||fetch(networkOnlyRequest(request)); })()); return; } if(path===RUNTIME_CONFIG_PATH){return;} if(UNVERSIONED_SHELL_ASSET_PATHS.has(path)&&!url.searchParams.get("v")){ event.respondWith(unversionedShellResponse(event,request,path)); return; } const requestedRevision=url.searchParams.get("v")||""; if(!requestedRevision){return;}
639:     event.respondWith((async()=>{const cached=await cachedShellResponse(path,requestedRevision);return cached||(requestedRevision===RUNTIME_REVISION&&OFFLINE_PACK_PATHS.has(path)?offlinePackResponse(event,path):Response.error());})());
640: });
```

## FILE: js/offlineApp.js (642 lines in total)
### lines 251-272
```javascript
251: function autoUpdateSafe(){
252:     if(getActiveApplicationScreen()!=="mainMenu"||!getUpdateBoundaryStatus().safe)return false;
253:     if(document.getElementById("onlinePlayerIdentityOverlay"))return false;
254:     // Fable F3-08: Home is also where a phone waits for the partner's Season Results, Commit or Transfer step (the wait screens
255:     // include mainMenu). A reload then would drop the session, the wait listener and the read-budget copies (RECONNECT, 20-40
256:     // billed reads), so the update waits, re-checking every 15 s, until no shared wait or Reconnect is under way.
257:     const shared=[window.CareerModeProductionSharedSeasonResults,window.CareerModeProductionSharedSeasonCommit,window.CareerModeProductionSharedTransferChallenge];
258:     try{ if(shared.some(m=>typeof m?.isWaitingForRival==="function"&&m.isWaitingForRival()))return false; }catch(_error){ return false; }
259:     try{ if(window.CareerModeProductionSharedJourneyReconnect?.isBusy?.())return false; }catch(_error){ return false; }
260:     return ![...document.querySelectorAll('[id$="Overlay"]')].some(o=>!o.classList.contains("hidden")&&!o.hidden&&getComputedStyle(o).display!=="none");
261: }
262: function scheduleAutoApplyUpdate(){
263:     if(autoUpdateTried||autoUpdateTimer||!offlineRegistration?.waiting||!navigator.serviceWorker?.controller)return;
264:     autoUpdateTimer=setTimeout(async()=>{
265:         autoUpdateTimer=null;
266:         if(autoUpdateTried||!offlineRegistration?.waiting)return;
267:         if(document.visibilityState==="hidden"||!autoUpdateSafe()){setTimeout(scheduleAutoApplyUpdate,15000);return;}
268:         autoUpdateTried=true;
269:         window.showAppNotice?.("Updating Career Mode Showdown to the latest version…","info",6000);
270:         await activateWaitingUpdate({quiet:true});
271:     },AUTO_UPDATE_DELAY_MS);
272: }
```
### lines 315-465
```javascript
315: function waitForUpdateInstallation(registration,timeoutMs=30000){
316:     const worker=registration?.installing;
317:     const failed=()=>new Error("The downloaded update could not be installed completely. Try Update to Latest Version again.");
318:     if(!worker){
319:         return Promise.resolve(registration?.waiting||null);
320:     }
321:     if(worker.state==="redundant"){
322:         return Promise.reject(failed());
323:     }
324:     if(worker.state==="installed"||worker.state==="activated"){
325:         return Promise.resolve(worker);
326:     }
327:     return new Promise((resolve,reject)=>{
328:         let settled=false;
329:         const cleanup=()=>{
330:             clearTimeout(timeout);
331:             worker.removeEventListener("statechange",onStateChange);
332:         };
333:         const finish=value=>{
334:             if(settled)return;
335:             settled=true;
336:             cleanup();
337:             resolve(value);
338:         };
339:         const fail=error=>{
340:             if(settled)return;
341:             settled=true;
342:             cleanup();
343:             reject(error);
344:         };
345:         const onStateChange=()=>{
346:             if(worker.state==="redundant"){
347:                 fail(failed());
348:                 return;
349:             }
350:             if(worker.state==="installed"||worker.state==="activated"){
351:                 finish(worker);
352:             }
353:         };
354:         const timeout=setTimeout(()=>finish(worker),timeoutMs);
355:         worker.addEventListener("statechange",onStateChange);
356:     });
357: }
358: 
359: async function requestLatestOfflineUpdate(options={}){
360:     // Settings shows the result in its own status box (options.quiet), so it skips the Home toast.
361:     const notice=options?.quiet?()=>{}:(...args)=>window.showAppNotice?.(...args);
362:     if(!isServiceWorkerSupported()){
363:         const message="This browser does not support the update service.";
364:         notice(message,"error",6500);
365:         return{ok:false,kind:"unsupported",message};
366:     }
367:     if(isOffline()){
368:         const message="Go online to check for the latest version.";
369:         notice(message,"error",6500);
370:         return{ok:false,kind:"offline",message};
371:     }
372: 
373:     try{
374:         let registration=offlineRegistration||await navigator.serviceWorker.getRegistration("./");
375:         if(!registration){
376:             registration=await registerOfflineApplication();
377:         }
378:         if(!registration){
379:             throw new Error("The application update service could not be prepared.");
380:         }
381: 
382:         offlineRegistration=registration;
383:         if(registration.waiting){
384:             const applied=await activateWaitingUpdate(options);
385:             return{
386:                 ok:Boolean(applied),
387:                 kind:applied?"activated":"ready",
388:                 message:applied?"Updating now. The app reloads into the new version in a moment.":(lastActivationMessage||"A verified update is ready to apply.")
389:             };
390:         }
391: 
392:         notice("Checking for the latest Career Mode Showdown version…","info",3500);
393:         await registration.update();
394:         await waitForUpdateInstallation(registration);
395:         markUpdateReady();
396: 
397:         if(registration.waiting){
398:             const applied=await activateWaitingUpdate(options);
399:             return{
400:                 ok:Boolean(applied),
401:                 kind:applied?"activated":"ready",
402:                 message:applied?"Updating now. The app reloads into the new version in a moment.":(lastActivationMessage||"A verified update is ready to apply.")
403:             };
404:         }
405: 
406:         if(registration.installing){
407:             const message="The update is still downloading. Keep this page open and tap Update to Latest Version again in a moment.";
408:             notice(message,"info",8000);
409:             return{ok:true,kind:"downloading",message};
410:         }
411: 
412:         const message="You already have the latest version.";
413:         notice(message,"success",5000);
414:         return{ok:true,kind:"current",message};
415:     }catch(error){
416:         const message=error?.message||"The latest version could not be checked right now.";
417:         if(options?.quiet)console.error("[Career Mode Showdown] The latest application version could not be checked:",error);
418:         else window.reportApplicationError?.("The latest application version could not be checked",error);
419:         return{ok:false,kind:"error",message};
420:     }
421: }
422: 
423: async function activateWaitingUpdate(options={}){
424:     lastActivationMessage="";
425:     const waiting=offlineRegistration?.waiting;
426:     if(!waiting){
427:         activationRequested=false;
428:         markUpdateReady();
429:         return false;
430:     }
431:     const boundary=getUpdateBoundaryStatus();
432:     if(!boundary.safe){
433:         const message=boundary.recoveryBusy||boundary.uiBusy
434:             ? "Update is ready, but an application operation is still in progress. Finish it and return to Home or Showdown Home before updating."
435:             : "The update is ready. Return to Home or Showdown Home before applying it, so nothing unsaved is lost.";
436:         lastActivationMessage=message;
437:         if(!options?.quiet)window.showAppNotice?.(message,"error",8000);
438:         return false;
439:     }
440:     activationRequested=true;
441:     try{
442:         const response=await sendWorkerMessage(waiting,"CMS_ACTIVATE_UPDATE",{
443:             pageRevision:OFFLINE_APP_REVISION,
444:             screen:boundary.screen
445:         });
446:         if(!response.ok||response.type!=="CMS_ACTIVATION_ACCEPTED"){
447:             const missing=Array.isArray(response.missing)&&response.missing.length
448:                 ? `: ${response.missing.join(", ")}`
449:                 : ".";
450:             throw new Error(response.error||`Cached update is incomplete${missing}`);
451:         }
452:         dispatchOfflineState();
453:         return true;
454:     }catch(error){
455:         activationRequested=false;
456:         dispatchOfflineState();
457:         lastActivationMessage=`The update was not applied because its offline files could not be verified. ${error?.message||""}`.trim();
458:         if(options?.quiet)console.error("[Career Mode Showdown] Update activation failed:",error);
459:         else window.reportApplicationError?.(
460:             "The update was not activated because its offline files could not be verified",
461:             error
462:         );
463:         return false;
464:     }
465: }
```
### lines 491-552
```javascript
491: function observeRegistration(registration){
492:     offlineRegistration=registration;
493:     markUpdateReady();
494:     registration.addEventListener("updatefound",()=>{
495:         const installing=registration.installing;
496:         if(!installing){ return; }
497:         installing.addEventListener("statechange",()=>{
498:             if(installing.state==="installed"){
499:                 if(navigator.serviceWorker.controller){ markUpdateReady(); }
500:                 else{ void verifyOfflineReadiness(registration.active||installing); }
501:             }
502:         });
503:     });
504: }
505: 
506: function afterStartupHandover(){
507:     return new Promise(resolve=>{
508:         const started=Date.now();
509:         const idle=()=>typeof requestIdleCallback==="function"?requestIdleCallback(()=>resolve(),{timeout:3000}):setTimeout(resolve,300);
510:         const check=()=>{
511:             const loading=document.getElementById("loadingScreen");
512:             if(!loading||loading.hidden||Date.now()-started>=20000){ idle(); return; }
513:             setTimeout(check,250);
514:         };
515:         check();
516:     });
517: }
518: 
519: async function registerOfflineApplication(){
520:     if(!isServiceWorkerSupported()){
521:         renderConnectivity();
522:         return null;
523:     }
524:     const existing=await navigator.serviceWorker.getRegistration("./");
525:     if(existing){
526:         observeRegistration(existing);
527:         const readyRegistration=await navigator.serviceWorker.ready;
528:         offlineRegistration=readyRegistration;
529:         await verifyOfflineReadiness(readyRegistration.active||navigator.serviceWorker.controller);
530:         if(!isOffline()){
531:             try{ await existing.update(); }
532:             catch(error){
533:                 console.warn("[Career Mode Showdown] Service worker update check could not complete:",error);
534:                 void verifyNetworkConnectivity();
535:             }
536:         }
537:         markUpdateReady();
538:         return existing;
539:     }
540:     const workerUrl=new URL("service-worker.js",location.href);
541:     workerUrl.searchParams.set("v",OFFLINE_APP_REVISION);
542:     const registration=await navigator.serviceWorker.register(workerUrl.href,{
543:         scope:"./",
544:         updateViaCache:"none"
545:     });
546:     observeRegistration(registration);
547:     const readyRegistration=await navigator.serviceWorker.ready;
548:     offlineRegistration=readyRegistration;
549:     await verifyOfflineReadiness(readyRegistration.active||navigator.serviceWorker.controller);
550:     markUpdateReady();
551:     return registration;
552: }
```
### lines 562-618
```javascript
562: function initializeOfflineApplication(){
563:     ensureOfflineStyles();
564:     consumeEarlyInstallPrompt();
565:     installedStandalone=isStandaloneDisplay();
566:     renderConnectivity();
567: 
568:     window.addEventListener("offline",()=>setConnectivityState("offline",true));
569:     window.addEventListener("online",()=>{
570:         connectivityVerified=false;
571:         void verifyNetworkConnectivity();
572:     });
573:     window.addEventListener("beforeinstallprompt",event=>{
574:         event.preventDefault();
575:         deferredInstallPrompt=event;
576:         installPromptCaptured=true;
577:         dispatchOfflineState();
578:     });
579:     window.addEventListener("appinstalled",()=>{
580:         deferredInstallPrompt=null;
581:         installedStandalone=true;
582:         dispatchOfflineState();
583:         window.showAppNotice?.(
584:             "Career Mode Showdown is installed and opens like an app.",
585:             "success",
586:             5500
587:         );
588:     });
589: 
590:     if(!isServiceWorkerSupported()){
591:         setConnectivityState(navigator.onLine===false?"offline":"online",true);
592:         return;
593:     }
594: 
595:     navigator.serviceWorker.addEventListener("controllerchange",()=>{
596:         if(activationRequested&&!controllerReloaded){
597:             controllerReloaded=true;
598:             location.reload();
599:             return;
600:         }
601:         void verifyOfflineReadiness(navigator.serviceWorker.controller);
602:     });
603: 
604:     // r87 first load: the worker's install precaches the whole shell (about 4 MB, and again on every release), which shared
605:     // the phone's link with Home and held the Reus loading screen about 4 s longer on a slow phone. Registration and the update
606:     // check now start once the loading screen has handed over to the first screen (bounded at 20 s), on idle. A page the
607:     // worker already controls is served by it either way; an update check from Settings registers at once.
608:     afterStartupHandover().then(registerOfflineApplication).catch(error=>{
609:         offlineReady=false;
610:         offlineRecoveryReady=false;
611:         connectivityVerified=false;
612:         renderConnectivity();
613:         // r87 first load: this now settles after Home is up, where a 10 s error toast would sit over Home's buttons
614:         // (Reus Gate: nothing covers anything). The player can't act on it and play doesn't need the worker, so it is
615:         // logged and shown in Settings' offline diagnostics (renderConnectivity above) instead.
616:         console.warn("[Career Mode Showdown] Offline application support could not be prepared:",error);
617:     });
618: }
```

## FILE: js/ssjr.js (289 lines in total)
### lines 31-130
```javascript
31:   // The Reus Gate (r75; owner, 2026-10-13: the old or half-loaded Home flashed for seconds as the Reus loading screen left on a slow
32:   // or cold start). Home is the first screen, so its Team V look starts loading at once instead of on idle, and js/app.js keeps the
33:   // loading screen up until Home is really ready, judged by ready signals and never by a fixed time: the Team V Home has mounted
34:   // (its stylesheets loaded first, js/v10Screens.js), the fonts are ready, every Home picture is decoded and data-v10-pending has
35:   // cleared. careerModeHomeHold: 1 = Home on its way (set by js/app.js when it requests this file), 0 = ready, or failed (the app's
36:   // own Home is then never lost). js/app.js keeps its minimum display time and hands over anyway at its safety cap (15 s).
37:   const checkHome=async()=>{
38:     const doc=root.document,host=doc&&doc.getElementById("mainMenu"),V=root.CareerModeV10Screens;
39:     if(!host||typeof root.getActiveScreenName!=="function"||root.getActiveScreenName()!=="mainMenu"||!V||!V.isMounted("mainMenu"))return;
40:     const settled=node=>new Promise(resolve=>{node.addEventListener("load",resolve,{once:true});node.addEventListener("error",resolve,{once:true});});
41:     // Home's own sheets (the kit and Home's CSS): one still on its way is waited for; one whose request already ended has nothing to wait for.
42:     const sheets=[...V.KIT.styles,...(root.CareerModeHomeScreensV10?.HOME_CSS||[])].map(file=>V.BASE+file);
43:     const done=link=>Boolean(link.sheet)||(typeof root.performance?.getEntriesByName==="function"&&root.performance.getEntriesByName(link.href).length>0);
44:     await Promise.all([...doc.querySelectorAll("link[data-v10-style]")].filter(link=>sheets.includes(link.getAttribute("data-v10-style"))&&!done(link)).map(settled));
45:     if(doc.fonts&&doc.fonts.ready)await doc.fonts.ready;
46:     // Home's plate and phone heroes are CSS backgrounds: each one a shown Home element paints (from an image-set, the one this
47:     // screen's density picks; Chromium reports its densities as dppx) is decoded too, with the <img> pictures.
48:     const dpr=root.devicePixelRatio||1,plates=new Set();
49:     for(const el of [host,...host.querySelectorAll("*")]){
50:       if(!el.getClientRects().length)continue;
51:       const bg=root.getComputedStyle(el).backgroundImage;
52:       if(!bg||!bg.includes("url("))continue;
53:       const urls=[...bg.matchAll(/url\("?([^")]+)"?\)\s*(?:([\d.]+)(?:x|dppx))?/g)].map(m=>({url:m[1],x:Number(m[2]||0)})).filter(e=>!e.url.startsWith("data:"));
54:       if(/image-set\(/.test(bg)&&urls.length>1){const set=urls.slice().sort((a,b)=>a.x-b.x);plates.add((set.find(e=>e.x>=dpr)||set[set.length-1]).url);}
55:       else urls.forEach(e=>plates.add(e.url));
56:     }
57:     const decode=img=>typeof img.decode==="function"?img.decode().catch(()=>img.complete?null:settled(img)):null;
58:     await Promise.all([...[...plates].map(url=>{const img=new root.Image();img.src=url;return decode(img);}),...[...host.querySelectorAll("img")].map(decode)]);
59:     while(host.hasAttribute("data-v10-pending")&&root.getActiveScreenName()==="mainMenu")await new Promise(resolve=>root.setTimeout(resolve,50));
60:     // r87: Home's top bar (navigation, account chips and, once the soundtrack has started, its music dock) is part of Home. The
61:     // bar mounts behind the loading screen (js/v10Screens.js); Home is handed over only once it is there, so it no longer pops in
62:     // during the crossfade.
63:     if(typeof V.mountNav==="function")await V.mountNav().catch(()=>null);
64:     await Promise.resolve(load("v10-music-dock","js/musicDockV10.js",()=>Boolean(root.CareerModeMusicDockV10))).catch(()=>null);
65:     while(root.CareerModeMusicDockV10?.state?.().started&&!doc.getElementById("cmsMusicDockTop")&&root.getActiveScreenName()==="mainMenu")await new Promise(resolve=>root.setTimeout(resolve,50));
66:   };
67:   // The checks are bounded by the same 15 s as js/app.js, so a picture request that never ends cannot hold back what follows Home.
68:   const reusGate=async()=>Promise.race([checkHome(),new Promise(resolve=>root.setTimeout(resolve,15e3))]);
69:   // r79 (PR #901): a reload with Daniel's unfinished pre-pair shell keeps the loading screen up until the entry has put WAITING
70:   // back over the locked league wheel, so neither Home nor the bare wheel flashes first. No pending pre-pair shell: no wait.
71:   // Codex #904 (P1): the wait lasts until that recovery settles (the entry itself lets go at once for a player who is signed
72:   // out, offline or still choosing), bounded only by js/app.js's overall startup cap (15 s from the start of the page load). A
73:   // shorter deadline of its own (it was 3 s) let Home show while the identity was still restoring and then jump to the wheel.
74:   let entryInstalled=null;const entryReady=new Promise(resolve=>{entryInstalled=resolve;});
75:   // PR #901: the marker is read first, synchronously and locally (no Firebase read), so a startup with nothing pending never waits
76:   // for the entry to load. Only a pre-pair shell can resume onto the wheel: the active shared shell's setupPending marker with no
77:   // league, clubs or seasons on it, and not a shell this device already saw paired (careerModeShowdown.pairedShell.v1, written by
78:   // js/persistentNikDanielPair.js when the pair went ACTIVE), so a reload mid-Showdown gets no extra time. Before the shell is
79:   // known, this tab's pending flag reads the active save locally (js/storage.js). One deadline bounds the whole wait.
80:   const pendingShell=()=>{let s=null;try{s=typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){s=null;}
81:     if(!s){let flag=false;try{flag=root.sessionStorage?.getItem("careerModeShowdown.sharedJourneyPending.v1")==="1";}catch(_error){flag=false;}if(!flag)return false;try{s=typeof root.readSaveLibraryActive==="function"?root.readSaveLibraryActive():null;}catch(_error){s=null;}if(!s)return false;}
82:     if(!(s.sharedJourney&&s.sharedJourney.mode==="shared"&&s.sharedJourney.setupPending===true)||s.selectedLeague||(s.clubs&&(s.clubs.playerOne||s.clubs.playerTwo))||(Array.isArray(s.rounds)&&s.rounds.length))return false;
83:     let paired=null;try{paired=typeof root.readStorageValue==="function"?root.readStorageValue("careerModeShowdown.pairedShell.v1"):null;}catch(_error){paired=null;}
84:     return !(paired&&s.identity&&paired===s.identity.saveId);};
85:   const STARTUP_CAP_MS=15e3,startupCapLeft=()=>{let now=0;try{now=root.performance&&typeof root.performance.now==="function"?root.performance.now():0;}catch(_error){now=0;}return Math.max(0,STARTUP_CAP_MS-now);};
86:   const resumeGate=async()=>{if(!pendingShell())return;const deadline=new Promise(resolve=>root.setTimeout(resolve,startupCapLeft()));const entry=await Promise.race([entryReady,deadline]);const resume=entry&&typeof entry.startupResume==="function"?entry.startupResume():null;if(resume)await Promise.race([Promise.resolve(resume).catch(()=>null),deadline]);};
87:   // r79 gallery: a reload in a live Showdown (this tab's careerModeShowdown.liveGame.v1 flag, js/productionSharedJourneyEntry.js)
88:   // is taken back into the game by js/onlinePlayerIdentity.js (Studio Z3) once the identity and the pair are ready. The hold above
89:   // let go first (that shell is already paired), so Home showed for 0.7-1.0 s, with a Remote Joining flicker, before the league
90:   // wheel; only the 2.7 s splash minimum hid it without reduced motion. The loading screen now stays until that resume has left
91:   // Home, the flag is dropped (pair no longer playing), the resume let go (careerModeTabResumeLetGo: failed or gave up), the
92:   // identity cannot resume (signed out, offline, choosing), or a screen that needs the player is up (GET READY, the identity card,
93:   // or a Remote Joining card settled on a session that is not active, e.g. hosting for the partner
94:   // again after the 4-hour session ended; its first, unresolved frame is part of the resume), bounded by js/app.js's 15 s startup cap.
95:   const liveGameHeld=()=>{try{return root.sessionStorage?.getItem("careerModeShowdown.liveGame.v1")==="1";}catch(_error){return false;}};
96:   const shownLayer=id=>{const el=root.document&&root.document.getElementById(id);return Boolean(el&&!el.hidden&&!el.classList.contains("hidden"));};
97:   const liveGameResumeOpen=()=>{
98:     if(!liveGameHeld()||startupCapLeft()<=0||root.careerModeTabResumeLetGo===true)return false;
99:     if(typeof root.getActiveScreenName==="function"&&root.getActiveScreenName()!=="mainMenu")return false;
100:     let current=null;try{current=root.CareerModeOnlinePlayerIdentity?.getState?.()||null;}catch(_error){current=null;}
101:     if(current&&!["idle","connecting","signing-in","saving-manager","ready"].includes(current.status))return false;
102:     if(shownLayer("productionSharedJourneyEntryOverlay")||shownLayer("onlinePlayerIdentityOverlay"))return false;
103:     if(shownLayer("sparkRemoteJoiningOverlay")){let remote=null;try{remote=root.CareerModeSparkRemoteJoining?.getState?.()||null;}catch(_error){remote=null;}if(remote&&remote.busy!==true&&typeof remote.sessionState==="string"&&!["active","unresolved"].includes(remote.sessionState))return false;}
104:     return true;
105:   };
106:   const liveGameGate=async()=>{while(liveGameResumeOpen())await new Promise(resolve=>root.setTimeout(resolve,50));};
107:   // r100 audit F2 (Nik 2026-11-26): a reload, a resume or a late join that lands on League Roulette kept the loading screen only
108:   // until it had left Home; it then faded over an empty screen while the 3D board was still being built (its engine, pictures
109:   // and shaders: seconds on a phone), and a frozen fade showed the empty screen for up to 4 s. It now stays until Select League
110:   // is really drawn: js/v10Screens.js clears data-v10-pending once the board has drawn its first frame and its V4 room is
111:   // decoded (or where 3D cannot run, once the plain wheel is). Bounded by the same 15 s startup cap.
112:   // Phoenix r100 FR8-04 (Fable FR8): the same holds for every game screen a reload lands on (Chamber Men, Prime Pack, Transfer
113:   // War, Season Results, the Champion screen...): js/v10Screens.js holds a screen (data-v10-pending) until it is drawn, and its
114:   // own cover cannot come up while this loading screen is still up (vsGateRaise), so letting go on "left Home" showed the held,
115:   // empty screen with no cover. The loading screen now stays while the screen the resume landed on is held, whichever it is,
116:   // bounded by the same 15 s startup cap. Home itself is not waited on here (the Reus Gate above already did).
117:   const leagueHeld=()=>{
118:     if(startupCapLeft()<=0||typeof root.getActiveScreenName!=="function")return false;
119:     const id=root.getActiveScreenName();if(!id||id==="mainMenu")return false;
120:     const el=root.document&&root.document.getElementById(id);return Boolean(el&&el.hasAttribute("data-v10-pending"));
121:   };
122:   const leagueGate=async()=>{while(leagueHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
123:   // r100 B2 (Reus Gate, chase seed 1078 at 300 ms): on a signed-in device whose storage was lost (no Champion note) right
124:   // after a close, js/productionSharedJourneyEntry.js opens the Showdown Champion after its own checks; the cover dropped onto
125:   // Home first and the Champion took Home over ~0.2 s later. (A brand-new browser is covered by B2's sign-in card hold.) The loading screen now stays while that run is deciding on Home
126:   // (championFreshPending), bounded by the same 15 s startup cap. Any other boot has no such run and does not wait.
127:   const championHeld=()=>{if(startupCapLeft()<=0)return false;try{return root.CareerModeProductionSharedJourneyEntry?.championFreshPending?.()===true;}catch(_error){return false;}};
128:   const championGate=async()=>{while(championHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
129:   root.careerModeHomeHold=1;
130:   const home=v10().then(reusGate).catch(error=>root.console?.warn?.("[Career Mode Showdown] Reus Gate could not check Home.",error)).then(resumeGate).catch(()=>null).then(liveGameGate).catch(()=>null).then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});
```

## FILE: js/v10Screens.js (713 lines in total)
### lines 18-21
```javascript
18:   const STYLE_TIMEOUT_MS=4000;
19:   // r87 (lead, 2026-11-01): a shown screen whose Team V files are still arriving when STYLE_TIMEOUT_MS ends stays held (under
20:   // the in-app Reus) until they land or fail, up to this cap; only then does the app's own screen show.
21:   const LOAD_HOLD_MAX_MS=15000;
```
### lines 211-464
```javascript
211:   function vsImagePending(img){
212:     if(!img||(img.complete&&img.naturalWidth>0))return false;
213:     if(img.currentSrc||img.src||(typeof img.getAttribute==="function"&&img.getAttribute("srcset")))return true;
214:     return !img.complete&&vsPictureSource(img);
215:   }
216:   // Settles once the picture is decoded (or failed). decode() rejects at once before a <picture> has picked its source, and also when
217:   // the browser swaps the request it was waiting on; a picture that is still loading then waits for its load event and decodes again.
218:   // r87 (transitions, P-05): only a picture that paints on this reveal is waited for. A picture inside a part of the screen that
219:   // is not shown (display:none: Final Winner's trophy while Season Results shows) or a lazy one below the fold is not fetched
220:   // until it is needed, so its decode never settled and every Season Results / Final Winner open sat black for the whole
221:   // DECODE_TIMEOUT_MS. Such a picture is still held by the watcher (data-v10-decoding) until it is decoded once it shows.
222:   function vsImageWillPaint(img){
223:     if(typeof img.getClientRects!=="function")return true;
224:     const rects=img.getClientRects();
225:     if(!rects.length)return false;
226:     if(img.loading!=="lazy"||typeof img.getBoundingClientRect!=="function")return true;
227:     const r=img.getBoundingClientRect(),h=root.innerHeight||0,w=root.innerWidth||0;
228:     return !(h&&w)||(r.bottom>=-h&&r.top<=2*h&&r.right>=-w&&r.left<=2*w);
229:   }
230:   function vsImageSettled(img){
231:     const loaded=()=>new Promise(resolve=>{if(img.complete){resolve(img.naturalWidth>0);return;}img.addEventListener("load",()=>resolve(true),{once:true});img.addEventListener("error",()=>resolve(false),{once:true});});
232:     if(typeof img.decode!=="function")return loaded();
233:     const decode=()=>img.decode().then(()=>true,()=>false);
234:     const retry=ok=>ok||img.complete?ok:loaded().then(again=>again?decode():false);
235:     if(img.currentSrc||img.src)return decode().then(retry);
236:     return loaded().then(ok=>ok?decode():false);
237:   }
238:   // cap: how long a picture may stay held. A longer hold replaces a shorter one (a picture still loading when the screen's own
239:   // decode wait ran out stays hidden until it is ready instead of painting half-decoded).
240:   const imageHolds=new WeakMap();
241:   function vsHoldImage(img,cap=DECODE_TIMEOUT_MS){
242:     if(!img||!img.dataset||!vsImagePending(img))return;
243:     const held=imageHolds.get(img);
244:     if(held&&held.cap>=cap)return;
245:     const token={cap};imageHolds.set(img,token);
246:     img.dataset.v10Decoding="1";
247:     const release=()=>{if(imageHolds.get(img)!==token)return;imageHolds.delete(img);if(img.dataset)delete img.dataset.v10Decoding;};
248:     Promise.race([vsImageSettled(img),new Promise(resolve=>root.setTimeout(resolve,cap))]).then(release,release);
249:   }
250:   function vsWatchImages(id,host){
251:     if(imageWatchers.has(id)||typeof root.MutationObserver!=="function"||!host||typeof host.querySelectorAll!=="function")return;
252:     const observer=new root.MutationObserver(records=>{
253:       for(const record of records){
254:         if(record.type==="attributes"){if(record.target.tagName==="IMG")vsHoldImage(record.target);continue;}
255:         for(const node of record.addedNodes){
256:           if(!node||node.nodeType!==1)continue;
257:           if(node.tagName==="IMG")vsHoldImage(node);
258:           else if(typeof node.querySelectorAll==="function")node.querySelectorAll("img").forEach(img=>vsHoldImage(img));
259:         }
260:       }
261:     });
262:     observer.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:["src","srcset"]});
263:     imageWatchers.set(id,observer);
264:   }
265:   function vsUnwatchImages(id){const observer=imageWatchers.get(id);if(observer){observer.disconnect();imageWatchers.delete(id);}}
266: 
267:   // ---- screens ----
268:   const vsActiveScreen=()=>typeof root.getActiveScreenName==="function"?root.getActiveScreenName()||null:null;
269:   function vsHost(id){const doc=vsDoc();return doc?doc.getElementById(id):null;}
270:   function vsIsShown(id){const host=vsHost(id);return Boolean(host&&!host.classList.contains("hidden")&&(registry.get(id)?.overlay===true||vsActiveScreen()===id));}
271:   // Team V stylesheets style more than their own markup, so they are on only while a mounted Team V screen shows.
272:   function vsSyncStyles(){
273:     // A shown screen that is still loading (expect()ed, not yet mounted) counts as live too: dropping its look for
274:     // that gap showed the old header, background and footer, and disabled Team V's sheets (Chromium then refetches them).
275:     // (Some screens expect() before their Team V file has registered them: they keep the attribute but add no sheets yet.)
276:     const liveIds=[...new Set([...mounted.keys(),...pending.keys()])].filter(vsIsShown),live=liveIds.map(id=>registry.get(id)).filter(Boolean);
277:     // html[data-v10-screen] names the Team V screen on show, so css/v10Shell.css can restyle the app's own header around it.
278:     const doc=vsDoc(),html=doc&&doc.documentElement,screen=liveIds.find(id=>registry.get(id)?.overlay!==true)||null;
279:     if(html&&html.dataset&&(html.dataset.v10Screen||null)!==screen){if(screen)html.dataset.v10Screen=screen;else delete html.dataset.v10Screen;}
280:     for(const [file,entry] of styles){
281:       const link=entry.link;
282:       if(!entry.settled)continue;
283:       let on=ALWAYS_ON.includes(file);
284:       // r90 W8 (Club CLS): a screen's own sheets switch on together, once all of them have settled (or it has mounted), so a
285:       // Team V sheet never applies a frame ahead of the app glue loaded before it (club.css moved the app's main for that frame).
286:       if(!on&&live.length)on=KIT.styles.some(kit=>BASE+kit===file)||liveIds.some(id=>{const def=registry.get(id);return Boolean(def&&def.css.some(css=>BASE+css===file)&&(mounted.has(id)||def.css.every(css=>styles.get(BASE+css)?.settled===true)));});
287:       // JOB-1635 C-1: only the loaded CSSStyleSheet is toggled, never link.disabled. Chromium drops a disabled link's sheet and
288:       // fetches it again on enable, which blanked Home's tile and tab labels for about 100 ms on every return. A link that
289:       // errored has no sheet and nothing to toggle (js/rulesSettingsV10.js does the same for its own glue sheet).
290:       if(link.sheet&&link.sheet.disabled!==!on)link.sheet.disabled=!on;
291:     }
292:   }
293:   function vsRegister(id,definition){
294:     if(typeof id!=="string"||!id)throw new TypeError("V10_SCREEN_ID");
295:     if(!definition||typeof definition.frame!=="function"||typeof definition.mount!=="function")throw new TypeError("V10_SCREEN_DEFINITION");
296:     if(registry.has(id))throw new Error("V10_SCREEN_DUPLICATE");
297:     deferred.delete(id);
298:     registry.set(id,Object.freeze({
299:       css:Object.freeze((definition.css||[]).slice()),
300:       js:Object.freeze((definition.js||[]).map(entry=>Object.freeze(entry.slice()))),
301:       prepare:typeof definition.prepare==="function"?definition.prepare:null,
302:       frame:definition.frame,mount:definition.mount,
303:       unmount:typeof definition.unmount==="function"?definition.unmount:null,
304:       overlay:definition.overlay===true,
305:       slowHold:definition.slowHold===true,
306:       auto:definition.auto!==false,
307:       // hold: a screen its own module shows (auto:false) is still expect()ed on the frame the app shows it (JOB-1651).
308:       hold:definition.hold===true
309:     }));
310:     return api;
311:   }
312:   function vsUnmount(id){
313:     const state=mounted.get(id);
314:     if(!state)return;
315:     mounted.delete(id);
316:     vsUnwatchImages(id);
317:     const def=registry.get(id);
318:     if(def&&def.unmount){try{def.unmount(state.host);}catch(error){vsReport("This screen could not close properly",error);}}
319:   }
320:   // The app draws its own screen at once and Team V's look mounts only after its files load. expect(id) keeps the
321:   // host's own content invisible meanwhile (css/v10Shell.css [data-v10-pending]); show() ends it on every outcome
322:   // (mounted, null frame, not shown, load error) and STYLE_TIMEOUT_MS ends it anyway, so the app's screen is never lost.
323:   // ---- in-app Reus Gate ----
324:   // The gate owns the loading screen only when it raised it (data-v10-gate): the startup splash, Roster Roulette and the Special
325:   // Player reveal raise it themselves and are never touched. Only full screens count; an overlay (Settings) never raises it.
326:   const gate={timer:null,raisedAt:0,lowering:null};
327:   // Phoenix r100 FR8-01 (Fable FR8): every hold, cover and tap guard here is timed on the page's own steady clock
328:   // (performance.now(), as js/ssjr.js's startup cap is), never the wall clock. A phone clock stepped back while LOADING was up
329:   // (network time correcting a fast clock) used to keep it over a ready screen, the 15 s hold cap and the Home tile guards,
330:   // for as long as the clock went back. Without performance.now() (very old browsers, test worlds) the wall clock, as before.
331:   const vsNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
332:   const vsGateHeld=()=>[...pending.keys()].some(id=>registry.get(id)?.overlay!==true&&vsIsShown(id));
333:   function vsGateEl(){const el=vsHost("loadingScreen");return el&&el.dataset&&el.classList&&typeof el.getAttribute==="function"&&typeof el.setAttribute==="function"&&typeof el.removeAttribute==="function"?el:null;}
334:   // r100 audit F2: a screen registered with slowHold (Select League while its League Roulette board is built: the engine, its
335:   // pictures and its shaders, seconds on a slow phone) is known to wait long once its frame answers HOLD, so the loading
336:   // screen comes up at once and whole, instead of after GATE_GRACE_MS of an empty page and a fade-in the board's shader
337:   // compile could freeze half-way. A slow screen held while another owner's loading screen is up or leaving (the startup
338:   // splash) takes it over as soon as that one has gone.
339:   const slowNow=new Set();
340:   // r100 L10 (#1644, 2 cores): Select League opened before its Team V file has registered (a reload into the waiting screen, Nik
341:   // joining on a slow phone: js/ssjr.js defers js/v10Setup.js until Home) was held only after the grace, and not at all while
342:   // the startup splash was up, so the splash left over a bare pending screen (no room picture, the plain wheel) and the cover
343:   // rose again once the board had shown. A deferred screen known to hold that long is slow from its first frame, as if registered.
344:   const SLOW_DEFERRED=Object.freeze(["leagueWheelScreen"]);
345:   const vsSlowDeferred=id=>!registry.has(id)&&deferred.has(id)&&SLOW_DEFERRED.includes(id);
346:   const vsGateSlow=()=>[...pending.keys()].some(id=>(registry.get(id)?.slowHold===true||slowNow.has(id)||vsSlowDeferred(id))&&vsIsShown(id));
347:   // holdNow(id): a module about to start a long build for a shown screen that is not drawn yet (js/leagueRouletteStep.js, the
348:   // board, which the shared presentation may start before Team V's file for the screen has even registered) holds the screen
349:   // and brings the loading screen up whole at once. A drawn screen is never covered again; one drawn but still covered (pending,
350:   // not revealed) may be held, so the cover stays until the module shows it (r100 L10 on #1678).
351:   function vsHoldNow(id){
352:     if(!vsIsShown(id)||(mounted.has(id)&&!pending.has(id)))return false;
353:     slowNow.add(id);
354:     if(!pending.has(id)){const host=vsHost(id);if(!host||!host.dataset)return false;host.dataset.v10Pending="1";pending.set(id,{host,since:vsNow(),timer:vsPendingTimer(id)});vsSyncStyles();}
355:     vsGateHold(true);
356:     return true;
357:   }
358:   function vsGateHold(now=false){
359:     if(now===true&&gate.lowering===null&&!gate.raisedAt){if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}vsGateRaise(true);return;}
360:     if(gate.lowering!==null){root.clearTimeout(gate.lowering);gate.lowering=null;const el=vsGateEl();if(vsGateOwns(el)){el.classList.remove("is-exiting");el.setAttribute("aria-busy","true");el.removeAttribute("aria-hidden");vsSetNavMode("none");}else{gate.raisedAt=0;vsGateForget(el);}}
361:     if(gate.timer!==null||gate.raisedAt)return;
362:     gate.timer=root.setTimeout(vsGateRaise,GATE_GRACE_MS);
363:   }
364:   function vsGateRaise(now=false){
365:     gate.timer=null;
366:     const el=vsGateEl();
367:     // Another owner already shows it (or it is on its way out from startup): leave it alone.
368:     if(!el||!vsGateHeld())return;
369:     // (Verify on #1633) a slow screen is never faded in: it is up whole however it came to be raised.
370:     const slow=vsGateSlow();if(slow){now=true;vsGateWatch(el);}
371:     if(!el.hidden&&!el.classList.contains("hidden")){if(slow)gate.timer=root.setTimeout(()=>vsGateRaise(true),50);return;}
372:     const text=vsHost("loadingText");
373:     el.dataset.v10Gate="1";el.dataset.v10GateText=text?text.textContent:"";el.dataset.v10GateLabel=el.getAttribute("aria-label")||"";
374:     if(text)text.textContent="LOADING";
375:     el.setAttribute("aria-label","Loading");el.setAttribute("aria-busy","true");el.removeAttribute("aria-hidden");
376:     // Fades in over the dark page with the splash's own opacity transition (is-exiting is its 0 state); a slow hold shows it whole.
377:     if(now===true){const was=el.style.transition;el.style.transition="none";el.classList.remove("is-exiting","hidden");el.hidden=false;void el.offsetWidth;el.style.transition=was;}
378:     else{el.classList.add("is-exiting");el.classList.remove("hidden");el.hidden=false;void el.offsetWidth;el.classList.remove("is-exiting");}
379:     // raisedAt is also the "cover is up" flag: never 0, even when a coarse timer (resistFingerprinting) reads 0 at the start.
380:     gate.raisedAt=Math.max(1,vsNow());
381:     vsSetNavMode("none");
382:   }
383:   // (Verify on #1633: Nik's first entry, once in 12, showed the empty held screen for 1.1 s) another owner's loading screen
384:   // leaving while a slow screen is held (the startup splash at its 15 s cap, its 240 ms fade, a timer a busy page runs late)
385:   // no longer uncovers it: its fade is called off (it stays whole), and the moment it is hidden the gate puts it back up, in the
386:   // same task (a MutationObserver runs before the next frame is painted). The 50 ms look above stays as the fallback.
387:   let gateWatch=null;
388:   function vsGateWatch(el){
389:     if(gateWatch||!el||typeof root.MutationObserver!=="function")return;
390:     gateWatch=new root.MutationObserver(()=>{
391:       if(vsGateOwns(el)||gate.lowering!==null||!vsGateSlow())return;
392:       if(!el.hidden&&!el.classList.contains("hidden")){if(el.classList.contains("is-exiting"))el.classList.remove("is-exiting");return;}
393:       if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}
394:       if(!gate.raisedAt)vsGateRaise(true);
395:     });
396:     try{gateWatch.observe(el,{attributes:true,attributeFilter:["class","hidden"]});}catch(_error){gateWatch=null;}
397:   }
398:   // Roster Roulette or the Special Player reveal may take the loading screen over while it is up (they relabel it): from then
399:   // on it is theirs to hide.
400:   const vsGateOwns=el=>Boolean(el&&el.dataset.v10Gate==="1"&&el.getAttribute("aria-label")==="Loading");
401:   function vsGateForget(el){if(el&&el.dataset){delete el.dataset.v10Gate;delete el.dataset.v10GateText;delete el.dataset.v10GateLabel;}}
402:   function vsGateRelease(){
403:     if(vsGateHeld())return;
404:     if(gate.timer!==null){root.clearTimeout(gate.timer);gate.timer=null;}
405:     if(!gate.raisedAt||gate.lowering!==null)return;
406:     gate.lowering=root.setTimeout(()=>{
407:       const el=vsGateEl();
408:       if(!el||!vsGateOwns(el)){gate.lowering=null;gate.raisedAt=0;vsGateForget(el);return;}
409:       el.setAttribute("aria-hidden","true");el.setAttribute("aria-busy","false");el.classList.add("is-exiting");
410:       // The bar comes back with the screen, as it does when the startup splash leaves.
411:       vsPaintNav(vsActiveScreen());
412:       gate.lowering=root.setTimeout(()=>{
413:         gate.lowering=null;gate.raisedAt=0;
414:         if(!vsGateOwns(el)){vsGateForget(el);return;}
415:         const text=vsHost("loadingText");
416:         if(text)text.textContent=el.dataset.v10GateText||"";
417:         if(el.dataset.v10GateLabel)el.setAttribute("aria-label",el.dataset.v10GateLabel);
418:         delete el.dataset.v10Gate;delete el.dataset.v10GateText;delete el.dataset.v10GateLabel;
419:         el.hidden=true;el.classList.add("hidden");
420:       },GATE_EXIT_MS);
421:     },Math.min(GATE_MIN_MS,Math.max(0,GATE_MIN_MS-(vsNow()-gate.raisedAt))));
422:   }
423:   // The cover's own timer: at STYLE_TIMEOUT_MS it ends the hold, unless the screen is shown and its files are still loading.
424:   function vsPendingTimer(id){return root.setTimeout(()=>vsPendingTimeout(id),STYLE_TIMEOUT_MS);}
425:   function vsPendingTimeout(id){
426:     const entry=pending.get(id);
427:     if(!entry)return;
428:     if((loadingNow.has(id)||lateLoading.has(id)||vsHeld(id))&&vsIsShown(id)&&vsNow()-entry.since<LOAD_HOLD_MAX_MS){entry.timer=root.setTimeout(()=>vsPendingTimeout(id),250);return;}
429:     vsSettle(id);
430:   }
431:   // Held: a screen whose frame answers HOLD and that is not drawn yet, or (r100 L10 on #1678) one drawn but not yet revealed that
432:   // its module held with holdNow() (Select League's look mounted on Nik's JOIN before the board was armed): it stays covered
433:   // until the module shows it, capped like every hold. A revealed screen is never held again.
434:   function vsHeld(id){try{return (!mounted.has(id)||(pending.has(id)&&slowNow.has(id)))&&registry.get(id)?.frame?.()===HOLD;}catch(_error){return false;}}
435:   function vsSettle(id,reveal=false){
436:     const entry=pending.get(id);
437:     if(!entry)return;
438:     pending.delete(id);root.clearTimeout(entry.timer);slowNow.delete(id);
439:     vsGateRelease();
440:     if(entry.host.dataset){
441:       delete entry.host.dataset.v10Pending;
442:       // One short reveal for every Team V screen (css/v10Shell.css [data-v10-reveal]); reduced motion makes it instant.
443:       if(reveal){entry.host.dataset.v10Reveal="1";root.setTimeout(()=>{if(entry.host.dataset&&entry.host.dataset.v10Reveal==="1"&&!pending.has(id))delete entry.host.dataset.v10Reveal;},REVEAL_MS+60);}
444:     }
445:     vsSyncStyles();
446:   }
447:   // r75 ready gate (owner, 2026-10-13: on a slow link a screen was revealed as a dark stage and its plate or title art painted in
448:   // seconds later). A Team V screen's plate, title wordmarks and backdrops are mostly CSS backgrounds, which the <img> wait below
449:   // never covered: each background a shown element of the screen paints (from an image-set, the density this screen picks;
450:   // Chromium reports densities as dppx) is decoded before the reveal too. Capped at PLATE_TIMEOUT_MS, and the cover's own timer is
451:   // moved to match, so a plate that never arrives never holds the screen longer. <img> pictures keep DECODE_TIMEOUT_MS and their hold.
452:   function vsPlates(host){
453:     if(typeof root.getComputedStyle!=="function"||typeof root.Image!=="function"||typeof host.querySelectorAll!=="function")return [];
454:     const dpr=root.devicePixelRatio||1,urls=new Set();
455:     for(const el of [host,...host.querySelectorAll("*")]){
456:       if(typeof el.getClientRects!=="function"||!el.getClientRects().length)continue;
457:       const bg=root.getComputedStyle(el).backgroundImage;
458:       if(!bg||bg.indexOf("url(")<0)continue;
459:       const list=[...bg.matchAll(/url\("?([^")]+)"?\)\s*(?:([\d.]+)(?:x|dppx))?/g)].map(m=>({url:m[1],x:Number(m[2]||0)})).filter(e=>!e.url.startsWith("data:"));
460:       if(/image-set\(/.test(bg)&&list.length>1){const set=list.sort((a,b)=>a.x-b.x);urls.add((set.find(e=>e.x>=dpr)||set[set.length-1]).url);}
461:       else list.forEach(e=>urls.add(e.url));
462:     }
463:     return [...urls].map(url=>{const img=new root.Image();img.src=url;return img;});
464:   }
```
### lines 611-629
```javascript
611:   // ---- screen-change hook ----
612:   function vsOnScreenShown(){
613:     try{
614:       const screen=vsActiveScreen();lastScreen=screen;
615:       for(const id of [...mounted.keys()])if(!vsIsShown(id))vsUnmount(id);
616:       const def=screen?registry.get(screen):null;
617:       // expect() before the style sync, so the screen keeps Team V's look while it loads (also for a screen whose Team V
618:       // file has not registered yet: its module's show() or the style timeout settles it).
619:       const late=screen&&!def?deferred.get(screen)||null:null;
620:       const lazy=Boolean(late)||screen&&LAZY_V10_SCREENS.includes(screen);
621:       // A screen its own module shows (auto:false) but registered with hold (Season Results / Final Winner) is held the same way:
622:       // without it html[data-v10-screen] and the dark page waited for the module's next tick and the old design painted first.
623:       const expected=def?(def.auto||def.hold)&&vsExpect(screen):lazy&&vsExpect(screen);
624:       if(!expected)vsSyncStyles();
625:       vsPaintNav(screen);
626:       if(def&&def.auto)vsShow(screen).catch(error=>vsReport("This screen could not load",error));
627:       if(late){lateLoading.add(screen);Promise.resolve().then(late).catch(error=>vsReport("This screen could not load",error)).finally(()=>{lateLoading.delete(screen);if(!registry.has(screen))vsSettle(screen);});}
628:     }catch(error){vsReport("This screen could not update",error);}
629:   }
```

## FILE: index.html (538 lines in total)
### lines 9-57
```html
9: /* R99-01 clubhouse themes (Nik 2026-11-23): the clubhouse is Wooden (no attribute), Silver, Black Steel, Graphite (key matte), Ruby, Emerald, Lapis, Rose Quartz (key rosequartz), Amethyst (key amethyst), Viola (key viola) or Turquoise, picked in Settings and
10:    kept by each phone or laptop for itself (localStorage; never Firestore, never sent to the other phone). A theme draws each room plate from
11:    plates-hc/<theme>/ (the premium painting of the room; Daniel and Nik untouched, tools/clubhouse-themes) and the panel marble
12:    from css/r78-marble-tile-<theme>.webp (cut from that clubhouse's painted slab). It is set here, before any sheet or picture is asked for, so no room paints in the wrong
13:    colours. Sheets are rewritten as they load (capture phase, before their own load handlers), pictures as they are added.
14:    The current look runs none of it: no observer, nothing rewritten. */
15: (function(w,d){var K="cmsClubhouseTheme",cur=null,mo=null,P=/plates-hc\/(?:(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/)?((?:ENV|TILE)_)/g,M=/r78-marble-tile(?:-[a-z]+)?\.webp/g,LR=/assets\/loading\/(?:(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/)?(ENV_LOADING_)/g;var BASE={silver:"#61656c",black:"#111314",matte:"#141312",ruby:"#1a0608",emerald:"#0a1a12",lapis:"#08163a",rosequartz:"#2e1230",amethyst:"#1a1230",viola:"#1f1829",turquoise:"#082228"},bg=new WeakMap();
16: function fix(v){return v.replace(P,"plates-hc/"+(cur?cur+"/":"")+"$1").replace(M,cur?"r78-marble-tile-"+cur+".webp":"r78-marble-tile.webp").replace(LR,"assets/loading/"+(cur?cur+"/":"")+"$1");}
17: function hit(v){return v&&(v.indexOf("plates-hc/")>=0||v.indexOf("r78-marble-tile")>=0||v.indexOf("assets/loading/")>=0&&v.indexOf("ENV_LOADING_")>=0);}
18: function rules(list){for(var i=0;i<list.length;i++){var r=list[i];if(r.styleSheet)sheet(r.styleSheet);if(r.cssRules)rules(r.cssRules);var s=r.style;if(!s||!hit(s.cssText))continue;
19: var ps=["background","mask","-webkit-mask"];for(var j=0;j<s.length;j++)ps.push(s[j]);
20: var room=false;for(j=0;j<ps.length;j++){var p=ps[j],v=s.getPropertyValue(p);if(hit(v)){if(v.search(P)>=0)room=true;var f=fix(v);if(f!==v)s.setProperty(p,f,s.getPropertyPriority(p));}}
21: if(room)base(s);}}
22: /* the colour round a room (where the picture does not reach, e.g. beside Final Winner's board room) follows the clubhouse too */
23: function base(s){var bc=s.getPropertyValue("background-color"),o=bg.get(s);if(o===undefined){if(!bc||bc==="transparent"||/^rgba\(.*,\s*0\)$/.test(bc))return;bg.set(s,o={v:bc,p:s.getPropertyPriority("background-color")});}
24: var want=cur?BASE[cur]:o.v;if(bc!==want)s.setProperty("background-color",want,o.p);}
25: function sheet(x){var l;try{l=x.cssRules;}catch(e){return;}if(l)rules(l);}
26: function at(n,a){var v=n.getAttribute(a);if(hit(v)){var f=fix(v);if(f!==v)n.setAttribute(a,f);}}
27: /* A screen's own sheet (loaded while that screen may already show) waits unapplied until it is rewritten, so it never asks for
28:    the plain room in the frame before its load event; then it applies at once. Only in a theme. */
29: function hold(n){if(n.tagName==="LINK"&&n.rel==="stylesheet"&&n.getAttribute("data-optional-style")!==null&&!n.sheet&&!("cmsMedia" in n)){n.cmsMedia=n.media;n.media="not all";}}
30: function free(t){if(t&&"cmsMedia" in t){var m=t.cmsMedia;delete t.cmsMedia;t.media=m||"";}}
31: function el(n){if(n.nodeType!==1)return;hold(n);var all=[n].concat([].slice.call(n.querySelectorAll("img,source,style,[style]")));
32: for(var i=0;i<all.length;i++){var e=all[i];if(e.tagName==="STYLE"&&e.sheet)sheet(e.sheet);if(e.tagName==="IMG"||e.tagName==="SOURCE"){at(e,"srcset");at(e,"src");}at(e,"style");}}
33: function all(){for(var i=0;i<d.styleSheets.length;i++)sheet(d.styleSheets[i]);el(d.documentElement);}
34: function watch(){if(mo||!w.MutationObserver)return;mo=new MutationObserver(function(list){if(!cur)return;for(var i=0;i<list.length;i++){var m=list[i];
35: if(m.type==="attributes")at(m.target,m.attributeName);else for(var j=0;j<m.addedNodes.length;j++)el(m.addedNodes[j]);}});
36: mo.observe(d.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["src","srcset"]});}
37: /* A screen that builds its own <style>, or its pictures from markup, would ask for the plain room before the observer runs (a
38:    picture starts loading as its markup is parsed), so that text is rewritten as it is set. Only in a theme; strings with no room
39:    in them pass untouched. */
40: function set(o,k,f){var D=Object.getOwnPropertyDescriptor(o,k);if(D&&D.set)Object.defineProperty(o,k,{configurable:true,enumerable:D.enumerable,get:D.get,set:function(v){D.set.call(this,f(this,v));}});}
41: function hook(){var E=w.Element&&w.Element.prototype,S=w.HTMLStyleElement,T=Object.getOwnPropertyDescriptor(w.Node.prototype,"textContent");if(!E||E.__cmsClubhouse)return;E.__cmsClubhouse=1;
42: var g=function(_n,v){return cur&&typeof v==="string"&&hit(v)?fix(v):v;},A=E.insertAdjacentHTML;set(E,"innerHTML",g);
43: E.insertAdjacentHTML=function(where,v){return A.call(this,where,g(this,v));};
44: var SA=E.setAttribute;E.setAttribute=function(k,v){return SA.call(this,k,k==="srcset"||k==="src"?g(this,v):v);};
45: var C=w.CSSStyleDeclaration&&w.CSSStyleDeclaration.prototype,SP=C&&C.setProperty;if(SP)C.setProperty=function(k,v,p){return SP.call(this,k,g(this,v),p);};
46: if(w.HTMLImageElement){set(w.HTMLImageElement.prototype,"src",g);set(w.HTMLImageElement.prototype,"srcset",g);}if(w.HTMLSourceElement)set(w.HTMLSourceElement.prototype,"srcset",g);
47: if(S&&T)Object.defineProperty(S.prototype,"textContent",{configurable:true,enumerable:T.enumerable,get:T.get,set:function(v){T.set.call(this,typeof v==="string"&&hit(v)?fix(v):v);}});}
48: function use(t){cur=t==="silver"||t==="black"||t==="matte"||t==="ruby"||t==="emerald"||t==="lapis"||t==="rosequartz"||t==="amethyst"||t==="viola"||t==="turquoise"?t:null;if(cur){d.documentElement.setAttribute("data-clubhouse",cur);hook();watch();}else d.documentElement.removeAttribute("data-clubhouse");}
49: d.addEventListener("load",function(e){var t=e.target;if(cur&&t&&t.tagName==="LINK"&&t.sheet)sheet(t.sheet);free(t);},true);
50: d.addEventListener("error",function(e){free(e.target);},true);
51: /* The loading room (assets/loading, never visual-assets) of the picked clubhouse is asked for first, like the Wooden one below. */
52: function pre(){if(!cur||!d.head)return;var B="assets/loading/",L=[["PHONE_HC_590W","(orientation: portrait)"],["PLATE_HC_1X","(orientation: landscape)"]];
53: for(var i=0;i<L.length;i++){var l=d.createElement("link");l.rel="preload";l.as="image";l.href=B+cur+"/ENV_LOADING_"+L[i][0]+".webp";l.media=L[i][1];l.setAttribute("fetchpriority","high");d.head.appendChild(l);}}
54: try{use(w.localStorage.getItem(K));pre();}catch(e){}
55: w.cmsClubhouse={theme:function(){return cur||"current";},fix:function(v){return typeof v==="string"&&hit(v)?fix(v):v;},set:function(t){var was=cur;use(t);try{cur?w.localStorage.setItem(K,cur):w.localStorage.removeItem(K);}catch(e){}
56: if(was!==cur)all();if(!cur&&mo){mo.disconnect();mo=null;}return cur||"current";}};
57: })(window,document);
```

## FILE: js/settings.js (1523 lines in total)
### lines 1114-1229
```javascript
1114: function settingsClubhouseArtUrl(key, file){
1115:     return `visual-assets/v10_1/plates-hc/${key === "current" ? "" : `${key}/`}${file}`;
1116: }
1117: function loadSettingsClubhouseArt(key, file){
1118:     const url = settingsClubhouseArtUrl(key, file);
1119:     if(!settingsClubhouseArt.has(url)){
1120:         const read = typeof window.fetch === "function" && typeof URL.createObjectURL === "function"
1121:             ? window.fetch(url, { cache: "force-cache" })
1122:                 .then(response => { if(!response.ok){ throw new Error(String(response.status)); } return response.blob(); })
1123:                 .then(blob => URL.createObjectURL(blob))
1124:             : Promise.reject(new Error("no fetch"));
1125:         settingsClubhouseArt.set(url, read.catch(() => { settingsClubhouseArt.delete(url); return ""; }));
1126:     }
1127:     return settingsClubhouseArt.get(url);
1128: }
1129: function paintSettingsClubhouseArt(node, key, file, apply){
1130:     if(!node.dataset){ node.dataset = {}; }
1131:     node.dataset.art = `${key}/${file}`;
1132:     void loadSettingsClubhouseArt(key, file).then(src => {
1133:         if(src && node.dataset.art === `${key}/${file}`){ apply(src); }
1134:     });
1135: }
1136: 
1137: function setSettingsClubhouseColours(node, look){
1138:     if(!node.style || typeof node.style.setProperty !== "function"){ return; }
1139:     node.style.setProperty("--ch-panel", look.panel);
1140:     node.style.setProperty("--ch-metal", look.metal);
1141:     node.style.setProperty("--ch-stone", look.stone);
1142: }
1143: 
1144: let settingsClubhouseLooking = "";
1145: function settingsClubhouseInUse(){
1146:     return window.cmsClubhouse ? window.cmsClubhouse.theme() : "current";
1147: }
1148: function createClubhouseShowcase(){
1149:     const panel = createSettingsPanel("CLUBHOUSE", "CHOOSE YOUR CLUBHOUSE", "");
1150:     panel.classList.add("settingsClubhouseShowcase");
1151:     const inUse = settingsClubhouseInUse();
1152:     if(!SETTINGS_CLUBHOUSE_SHOWCASE[settingsClubhouseLooking]){ settingsClubhouseLooking = inUse; }
1153: 
1154:     const picker = createSettingsElement("div", "settingsClubhousePicker");
1155:     picker.setAttribute("role", "group");
1156:     picker.setAttribute("aria-label", "The eleven clubhouses");
1157:     // Under the slabs: the chosen one's name, one brief line and CHOOSE (or IN USE), on its own room slab and colours.
1158:     const stage = createSettingsElement("div", "settingsClubhouseStage");
1159:     stage.setAttribute("aria-live", "polite");
1160:     const info = createSettingsElement("div", "settingsClubhouseInfo");
1161:     const name = createSettingsElement("h4", "settingsClubhouseName");
1162:     name.id = "settingsClubhouseName";
1163:     const line = createSettingsElement("p", "settingsClubhouseLine");
1164:     info.append(name, line);
1165:     const action = createSettingsElement("div", "settingsClubhouseAction");
1166:     stage.append(info, action);
1167: 
1168:     const choices = SETTINGS_CLUBHOUSE_THEMES.map(([key, label]) => {
1169:         const look = SETTINGS_CLUBHOUSE_SHOWCASE[key];
1170:         const choice = createSettingsElement("button", "settingsClubhouseChoice");
1171:         choice.type = "button";
1172:         choice.dataset.clubhouseChoice = key;
1173:         setSettingsClubhouseColours(choice, look);
1174:         const swatch = createSettingsElement("span", "settingsClubhouseSwatch");
1175:         swatch.setAttribute("aria-hidden", "true");
1176:         paintSettingsClubhouseArt(swatch, key, "TILE_SLAB_HC_V1_512.webp", src => { swatch.style.backgroundImage = `url("${src}")`; });
1177:         const word = createSettingsElement("span", "settingsClubhouseChoiceName", label.replace(/ Clubhouse$/, ""));
1178:         choice.append(swatch, word);
1179:         choice.addEventListener("click", () => {
1180:             settingsClubhouseLooking = key;
1181:             show();
1182:         });
1183:         picker.append(choice);
1184:         return choice;
1185:     });
1186: 
1187:     function show(){
1188:         const key = settingsClubhouseLooking;
1189:         const theme = SETTINGS_CLUBHOUSE_THEMES.find(([k]) => k === key) || SETTINGS_CLUBHOUSE_THEMES[0];
1190:         const look = SETTINGS_CLUBHOUSE_SHOWCASE[theme[0]];
1191:         const current = settingsClubhouseInUse();
1192:         setSettingsClubhouseColours(stage, look);
1193:         stage.dataset.clubhouse = theme[0];
1194:         stage.style.removeProperty?.("--ch-slab");
1195:         paintSettingsClubhouseArt(stage, theme[0], "ENV_SLAB_HC_V1_1X.webp", src => { stage.style.setProperty("--ch-slab", `url("${src}")`); });
1196:         name.textContent = theme[1];
1197:         line.textContent = theme[2];
1198:         action.replaceChildren();
1199:         if(theme[0] === current){
1200:             action.append(createSettingsElement("span", "settingsClubhouseInUse", "IN USE"));
1201:         }else{
1202:             const choose = createSettingsElement("button", "menuButton primaryButton settingsClubhouseChoose", "CHOOSE");
1203:             choose.type = "button";
1204:             choose.setAttribute("aria-label", `Choose the ${theme[1]}`);
1205:             choose.disabled = !window.cmsClubhouse;
1206:             choose.addEventListener("click", () => {
1207:                 if(!window.cmsClubhouse){ return; }
1208:                 const now = window.cmsClubhouse.set(theme[0]);
1209:                 settingsClubhouseLooking = now;
1210:                 show();
1211:                 // The CHOOSE button is gone now: keep focus inside Settings on this clubhouse's own choice (Codex #1687).
1212:                 choices.find(choice => choice.dataset.clubhouseChoice === now)?.focus?.({ preventScroll: true });
1213:                 if(typeof window.showAppNotice === "function"){
1214:                     window.showAppNotice(`${theme[1]} is on.`, "success", 2500);
1215:                 }
1216:             });
1217:             action.append(choose);
1218:         }
1219:         for(const choice of choices){
1220:             const k = choice.dataset.clubhouseChoice;
1221:             choice.setAttribute("aria-pressed", String(k === theme[0]));
1222:             if(k === current){ choice.setAttribute("data-in-use", ""); }else{ choice.removeAttribute?.("data-in-use"); }
1223:             choice.setAttribute("aria-label", `${SETTINGS_CLUBHOUSE_THEMES.find(([x]) => x === k)[1]}${k === current ? ", in use" : ""}`);
1224:         }
1225:     }
1226:     show();
1227:     panel.append(picker, stage);
1228:     return panel;
1229: }
```

## FILE: js/flightRecorder.js (275 lines in total)
### lines 155-174
```javascript
155: // The budget layer's tap: a Firestore DocumentSnapshot (exists(), data(), metadata). A copy with this phone's own unsent
156: // write in it is skipped: only what the server holds is recorded.
157: function observe(path,snapshot){
158:   try{
159:     if(!route(path)||!snapshot||typeof snapshot!=="object")return false;
160:     if(snapshot.metadata&&snapshot.metadata.hasPendingWrites===true)return false;
161:     if(typeof snapshot.exists==="function"&&!snapshot.exists()){if(!seenRevision.has(path)&&route(path).kind!=="rivalry")seenRevision.set(path,0);return false;}
162:     const data=typeof snapshot.data==="function"?snapshot.data():null;
163:     return observeData(path,data);
164:   }catch(_error){return false;}
165: }
166: 
167: function steps(){
168:   loadJournal();
169:   if(!journal)return Object.freeze({rivalryId:null,steps:Object.freeze([])});
170:   const rank=step=>step.kind==="close"?99:step.season||0;
171:   const list=journal.steps.slice().sort((a,b)=>rank(a)-rank(b)||KIND_ORDER[a.kind]-KIND_ORDER[b.kind]||a.index-b.index).map(step=>Object.freeze({...step,
172:     who:step.actor?ROLES[step.actor]:"",text:STEP_TEXT[`${step.kind}:${step.type}`]}));
173:   return Object.freeze({rivalryId:journal.rivalryId,steps:Object.freeze(list)});
174: }
```
### lines 187-269
```javascript
187: function statusLine(){
188:   const document=root.document;if(!document)return null;
189:   const chip=document.getElementById("seasonIndicator");
190:   if(!chip||!chip.isConnected||!/^(Season \d+ \/ \d+|Showdown Complete)$/.test((chip.textContent||"").trim()))return null;
191:   const box=chip.getBoundingClientRect();
192:   if(!(box.width>0&&box.height>0)||box.bottom<=0||box.top>=(root.innerHeight||0))return null;
193:   for(let node=chip;node&&node.nodeType===1;node=node.parentElement){const style=root.getComputedStyle(node);if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity)===0)return null;}
194:   if(document.visibilityState==="hidden")return null;
195:   if(!onTop(chip,box))return null;
196:   return {chip,box};
197: }
198: // Nothing may be over the chip: no open overlay (Settings, a confirm, a reveal), and the chip itself is what is painted at its
199: // centre. The phoenix never draws over anything that is open.
200: function onTop(chip,box){
201:   const document=root.document;
202:   for(const open of document.querySelectorAll('#settingsOverlay:not(.hidden), dialog[open], [role="dialog"]:not([hidden]):not(.hidden), [aria-modal="true"]:not([hidden]):not(.hidden)')){
203:     const r=open.getBoundingClientRect();if(r.width>0&&r.height>0&&root.getComputedStyle(open).visibility!=="hidden")return false;  // drawn, so open
204:   }
205:   if(typeof document.elementFromPoint!=="function")return false;
206:   const hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
207:   return Boolean(hit&&(hit===chip||chip.contains(hit)));
208: }
209: // The 15 s window starts when the loading screen has gone (a slow resume still gets its phoenix): while it shows, the clock waits.
210: function loadingShown(){
211:   const el=root.document&&root.document.getElementById("loadingScreen");
212:   if(!el||!el.isConnected||el.hidden||el.classList.contains("hidden"))return false;
213:   const style=root.getComputedStyle(el),box=el.getBoundingClientRect();
214:   return style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)>0&&box.width>0&&box.height>0;
215: }
216: function watchStatusLine(){
217:   if(!phoenix.armed||phoenix.rose)return;
218:   let loading=false;try{loading=loadingShown();}catch(_error){loading=false;}
219:   if(loading)phoenix.armedAt=Date.now();
220:   if(Date.now()-phoenix.armedAt>ARM_MS){disarm();return;}
221:   let line=null;try{line=statusLine();}catch(_error){line=null;}
222:   if(line){phoenix.armed=false;phoenix.timer=null;rise(line);return;}
223:   if(typeof root.setTimeout==="function")phoenix.timer=root.setTimeout(watchStatusLine,250);
224: }
225: // A phoenix in flight: raised wings with flight feathers, a crested head in profile, five flame plumes for a tail; gold that
226: // burns brightest at the heart. One small inline SVG (no file, no font).
227: const PHOENIX_SVG='<svg viewBox="0 0 96 72" width="100%" height="100%" aria-hidden="true" focusable="false"><defs><radialGradient id="phoenixRiseGold" gradientUnits="userSpaceOnUse" cx="48" cy="28" r="52"><stop offset="0" stop-color="#fff6cf"/><stop offset=".3" stop-color="#f6d777"/><stop offset=".62" stop-color="#e2a83c"/><stop offset="1" stop-color="#b8661c"/></radialGradient></defs><g fill="url(#phoenixRiseGold)"><path d="M46 36C40 25 27 13 3 3c6 4 10 8 12 12-5-1-8-2-11-4 4 5 9 8 14 10-5 1-9 0-12-1 5 5 11 7 17 8-4 1-8 1-11 1 7 4 14 5 20 5-3 1-5 2-8 2 7 3 14 3 19 1-3 0-5 1-6 2 4 1 8 0 12-3z"/><path d="M50 36C56 25 69 13 93 3c-6 4-10 8-12 12 5-1 8-2 11-4-4 5-9 8-14 10 5 1 9 0 12-1-5 5-11 7-17 8 4 1 8 1 11 1-7 4-14 5-20 5 3 1 5 2 8 2-7 3-14 3-19 1 3 0 5 1 6 2-4 1-8 0-12-3z"/><path d="M48 49c-5-3-6-10-5-16 1-6 4-10 4-14 0-3-2-5-2-8 0-4 3-6 7-5 2 0 4 2 5 3l5 1-5 2c-1 3-3 5-4 8-1 4 0 9 1 13 1 6 0 12-6 16z"/><path d="M47 8c-3-3-7-4-11-3 3 1 5 2 6 4-3-1-7 0-9 2 3-1 7-1 9 1-2 0-4 1-5 3 3-2 7-2 10-1z"/><path d="M47 44c-1 8 0 14 3 20 1 3 0 5-2 8 6-3 7-8 5-13-2-5-3-10-2-16z"/><path d="M46 44c-5 6-12 9-15 16-2 4 0 8 3 9-1-4 0-7 3-9 5-3 9-8 11-14z"/><path d="M50 44c5 6 12 9 15 16 2 4 0 8-3 9 1-4 0-7-3-9-5-3-9-8-11-14z"/><path d="M45 44c-6 6-13 9-20 10-3 0-5 2-5 5 2-2 4-3 7-3 8-1 14-6 18-12z"/><path d="M51 44c6 6 13 9 20 10 3 0 5 2 5 5-2-2-4-3-7-3-8-1-14-6-18-12z"/></g><circle cx="51.5" cy="10" r=".9" fill="#5a3208"/></svg>';
228: // How far the bird may travel: its whole path (glow included) stays inside the window and clear of every button, link, field
229: // and the music player around the chip. With no room it rises in place (a fade and a small grow).
230: const RISE_CLEAR=["button","a[href]","[role=\"button\"]","input","select","textarea","audio","video","[class*=\"music\" i]"].join(",");
231: function riseRoom(chip,box,size){
232:   const document=root.document,pad=Math.ceil(size*.03)+7,left=box.left-pad,right=box.right+pad,mid=box.top+box.height/2;
233:   let ceiling=2,floor=(root.innerHeight||0)-2;
234:   for(const el of document.querySelectorAll(RISE_CLEAR)){
235:     if(el===chip||el.contains(chip)||chip.contains(el))continue;
236:     const r=el.getBoundingClientRect();if(!(r.width>0&&r.height>0)||r.right<=left||r.left>=right)continue;
237:     const style=root.getComputedStyle(el);if(style.visibility==="hidden"||style.display==="none")continue;
238:     if(r.bottom<=mid)ceiling=Math.max(ceiling,r.bottom);else if(r.top>=mid)floor=Math.min(floor,r.top);else return {up:0,down:0};
239:   }
240:   const up=Math.max(0,Math.min(Math.round(size*.7),Math.floor(box.top-pad-ceiling)));
241:   const down=Math.max(0,Math.min(Math.round(size*.45),Math.floor(floor-(box.bottom+pad))));
242:   return {up,down};
243: }
244: function rise(line){
245:   const document=root.document;
246:   phoenix.rose+=1;
247:   try{document.documentElement.dataset.phoenixRose=String(phoenix.rose);}catch(_error){}
248:   try{
249:     const reduced=typeof root.isReducedMotionPreferred==="function"?Boolean(root.isReducedMotionPreferred()):Boolean(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches);
250:     const size=Math.round(Math.max(24,Math.min(44,line.box.height*1.3))),wide=Math.round(size*4/3);  // the drawing is 4:3, wings spread
251:     const bird=document.createElement("span");
252:     bird.className="phoenixRise";bird.setAttribute("aria-hidden","true");bird.innerHTML=PHOENIX_SVG;
253:     Object.assign(bird.style,{position:"fixed",left:`${Math.round(line.box.left+line.box.width/2-wide/2)}px`,top:`${Math.round(line.box.top+line.box.height/2-size/2)}px`,
254:       width:`${wide}px`,height:`${size}px`,pointerEvents:"none",zIndex:"2147483000",opacity:"0",filter:"drop-shadow(0 0 6px rgba(240,200,90,.75))",contain:"strict"});
255:     document.body.appendChild(bird);
256:     const room=riseRoom(line.chip,bird.getBoundingClientRect(),size);
257:     const frames=reduced?[{opacity:0},{opacity:1,offset:.3},{opacity:1,offset:.7},{opacity:0}]:
258:       [{opacity:0,transform:`translateY(${room.down}px) scale(.8)`},{opacity:1,transform:"translateY(0) scale(1)",offset:.35},{opacity:1,transform:`translateY(${-Math.round(room.up*.45)}px) scale(1.03)`,offset:.7},{opacity:0,transform:`translateY(${-room.up}px) scale(1.03)`}];
259:     const done=()=>{bird.remove();try{delete document.documentElement.dataset.phoenixRising;}catch(_error){}};
260:     document.documentElement.dataset.phoenixRising="1";
261:     if(typeof bird.animate==="function"){const run=bird.animate(frames,{duration:1000,easing:"ease-out",fill:"forwards"});run.onfinish=done;run.oncancel=done;}
262:     // anything opened over the chip while it rises (Settings, a confirm, a reveal) takes the phoenix away at once (the bird
263:     // itself takes no pointer, so elementFromPoint looks through it)
264:     const guard=()=>{if(!bird.isConnected)return;let clear=false;try{clear=onTop(line.chip,line.chip.getBoundingClientRect());}catch(_error){clear=false;}
265:       if(!clear){done();return;}if(typeof root.requestAnimationFrame==="function")root.requestAnimationFrame(guard);};
266:     if(typeof root.requestAnimationFrame==="function")root.requestAnimationFrame(guard);
267:     if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(bird.isConnected)done();},1300);
268:   }catch(_error){}
269: }
```

(End of packet FR8. Answer with the report only.)

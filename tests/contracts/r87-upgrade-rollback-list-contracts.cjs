"use strict";
// r87 upgrade: the service worker's rollback list must be the real shell of the revision it rolls back to.
// The worker keeps PREVIOUS_RUNTIME_REVISION's cache and verifies it against PREVIOUS_SHELL_PATHS (SHELL_PATHS minus
// SHELL_PATHS_ADDED_SINCE_PREVIOUS). If that list differs from the files the previous build really precached, a rollback
// either refuses a whole cache (a path the old build never had) or serves a shell with holes (a path the old build needs
// but the check skips). tests/fixtures/shell-paths/<revision>.json holds the exact SHELL_PATHS each live build shipped
// (1.9.10-r86 = main 5b4337fd, the build live since 2026-10-30; 2.0.0-r87 = main 00ae2b72, live since 2026-11-02; 2.1.0-r88 =
// main e6485d7d, live since 2026-11-04; 2.2.0-r89 = main 2fe8d2f5, live since 2026-11-06; 2.3.0-r90 = main a85d286a, live since
// 2026-11-11; 2.4.0-r91 = main ac0a1338, live since 2026-11-14; 2.5.0-r92 = main 36b648ad, live since 2026-11-14; 2.5.1-r92 = main
// 23bdd439, live since 2026-11-15; 2.6.0-r93 = main 5c5472f6, live since 2026-11-16; 2.7.0-r94 = main 5f22a328, live since
// 2026-11-17; 2.8.0-r95 = main 30b79695, live since 2026-11-17; 2.9.0-r96 = main 56642b8f, live since 2026-11-18; 2.10.0-r97 =
// main 4353ab5a, live since 2026-11-20; 2.11.0-r98 = main fec8af69, live since 2026-11-23; 2.12.0-r99 = main 7dc0d48e, live since
// 2026-11-24; 3.0.0-r100 = main 540258f0, live since 2026-12-01; 3.1.0-r101 = main 1d2ce718, live since 2026-12-02). The 3.1.1 music
// hotfix moves PREVIOUS to 3.1.0-r101: 3.1.1 adds and removes no shell path, so the rollback list is exactly 3.1.0's 275 (the same
// list as 3.0.0's); this test names any drift.
// Run: node tests/contracts/r87-upgrade-rollback-list-contracts.cjs
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"../..");
const FIXTURES=path.join(ROOT,"tests/fixtures/shell-paths");
function worker(){
  const source=fs.readFileSync(path.join(ROOT,"service-worker.js"),"utf8");
  const sandbox={self:{addEventListener(){},location:{href:"https://example.test/"},registration:{scope:"https://example.test/"}},URL,console,Response:function(){},caches:{},fetch(){},setTimeout,clearTimeout};
  vm.createContext(sandbox);
  vm.runInContext(`${source}\n;globalThis.__w={revision:RUNTIME_REVISION,previous:PREVIOUS_RUNTIME_REVISION,shell:[...SHELL_PATHS],added:[...SHELL_PATHS_ADDED_SINCE_PREVIOUS],removed:typeof SHELL_PATHS_REMOVED_SINCE_PREVIOUS==="undefined"?[]:[...SHELL_PATHS_REMOVED_SINCE_PREVIOUS],previousShell:[...PREVIOUS_SHELL_PATHS]};`,sandbox);
  return JSON.parse(JSON.stringify(sandbox.__w));
}
function fixture(revision){
  const file=path.join(FIXTURES,`${revision}.json`);
  assert.ok(fs.existsSync(file),`no shell-path fixture for the rollback revision ${revision}: add tests/fixtures/shell-paths/${revision}.json from that build's SHELL_PATHS`);
  const value=JSON.parse(fs.readFileSync(file,"utf8"));
  assert.equal(value.revision,revision);assert.ok(Array.isArray(value.paths)&&value.paths.length>200);
  return value.paths;
}
const w=worker();
let passed=0;
function test(name,fn){fn();passed+=1;console.log(`ok ${name}`);}

test("UR1 the fixtures are the live builds' lists (r86 = r85's 222 + its six)",()=>{
  const r86=fixture("1.9.10-r86"),r85=fixture("1.9.9-r85");
  assert.equal(r86.length,228);assert.equal(r85.length,222);
  assert.deepEqual(r86.filter(p=>!r85.includes(p)),["js/careerSummaryStore.js","js/specialPlayerReveal.js","visual-assets/v10_1/special-player/index.html","js/marqueePlayer.js","data/marqueePlayers.js","js/specialPlayerChip.js"].filter(p=>r86.includes(p)).sort((a,b)=>r86.indexOf(a)-r86.indexOf(b)));
  assert.equal(r85.filter(p=>!r86.includes(p)).length,0);
});

test("UR2 the rollback list equals the previous revision's real shell, path for path",()=>{
  assert.ok(w.previous,"PREVIOUS_RUNTIME_REVISION is empty: nothing to roll back to");
  const real=fixture(w.previous),listed=new Set(w.previousShell);
  const missing=real.filter(p=>!listed.has(p)),extra=w.previousShell.filter(p=>!real.includes(p));
  assert.deepEqual({missing,extra},{missing:[],extra:[]},`rollback list for ${w.previous} is wrong; SHELL_PATHS_ADDED_SINCE_PREVIOUS should be exactly: ${JSON.stringify(w.shell.filter(p=>!real.includes(p)))}`);
});

test("UR3 the previous build's paths are all still precached, except the ones listed as removed (3.1.1: none)",()=>{
  const real=fixture(w.previous),shell=new Set(w.shell);
  assert.deepEqual(real.filter(p=>!shell.has(p)),w.removed,"a path the previous build precached left SHELL_PATHS without being listed in SHELL_PATHS_REMOVED_SINCE_PREVIOUS");
  assert.deepEqual(w.removed.filter(p=>shell.has(p)),[],"a removed path is still in SHELL_PATHS");
});

test("UR4 every added path is a current shell path, listed once",()=>{
  const shell=new Set(w.shell);
  assert.deepEqual(w.added.filter(p=>!shell.has(p)),[]);
  assert.equal(new Set(w.added).size,w.added.length);
  assert.equal(new Set(w.shell).size,w.shell.length,"SHELL_PATHS lists a path twice");
});

test("UR5 a 3.1.1 worker rolls back to the live 3.1.0 build",()=>{
  assert.equal(w.revision,"3.1.1-r101");
  assert.equal(w.previous,"3.1.0-r101");
  assert.deepEqual(fixture("3.1.0-r101"),fixture("3.0.0-r100"),"3.1.0 shipped the same 275 shell paths as 3.0.0");
});

test("UR6 the r87 fixture is r86's list plus what 2.0.0 added, minus the seven acceptance-only scripts",()=>{
  const r87=fixture("2.0.0-r87"),r86=fixture("1.9.10-r86");
  assert.equal(r87.length,267);
  assert.deepEqual(r86.filter(p=>!r87.includes(p)),["js/ssjrProductionAcceptanceRecorder.js","js/ssjrProductionNegativeProbeRunner.js","js/ssjrProductionNegativeEvidence.js","js/stage5fProductionAuthenticatedNegatives.js","js/ssjrAcceptancePolishedBridge.js","js/ssjrPhysicalJourneyAcceptance.js","js/remoteJoiningAcceptance.js"]);
  assert.ok(["js/rosterRouletteStep.js","js/touchlineGazette.js","js/iconGuessStep.js"].every(p=>r87.includes(p)&&!r86.includes(p)));
});

test("UR7 the r88 fixture is r87's list plus Chamber Men's step, rules and styles, removing none",()=>{
  const r88=fixture("2.1.0-r88"),r87=fixture("2.0.0-r87");
  assert.equal(r88.length,270);
  assert.deepEqual(r87.filter(p=>!r88.includes(p)),[]);
  assert.deepEqual(r88.filter(p=>!r87.includes(p)),["js/chamberMenStep.js","js/chamberMen.js","css/chamberMen.css"]);
});

test("UR8 the r89 fixture is r88's list plus r89's 3D engine, Kits 17, Sacked lines and Chamber Men 3D, minus three.js r128",()=>{
  const r89=fixture("2.2.0-r89"),r88=fixture("2.1.0-r88");
  assert.equal(r89.length,275);
  assert.deepEqual(r88.filter(p=>!r89.includes(p)),["visual-assets/v10_1/roulette/vendor/three-r128.min.js"]);
  assert.deepEqual(r89.filter(p=>!r88.includes(p)).sort(),["data/gazetteSacked.js","js/chamberMenScene3d.js","js/chamberMenStadium3d.js","js/kits17.js","visual-assets/v10_1/roulette/assets/ENV_LOUNGE_V1.exr","visual-assets/v10_1/roulette/vendor/three-r187.min.js"]);
});

test("UR9 the r90 fixture is r89's list plus r90's quality module, shared faces and meshopt decoder, minus the old Barlow copies and analytics",()=>{
  const r90=fixture("2.3.0-r90"),r89=fixture("2.2.0-r89");
  assert.equal(r90.length,289);
  assert.deepEqual(r89.filter(p=>!r90.includes(p)),["assets/fonts/barlow-condensed-latin-600-normal.woff2","assets/fonts/barlow-condensed-latin-700-normal.woff2","js/analytics.js"]);
  const added=r90.filter(p=>!r89.includes(p));
  assert.equal(added.length,17);assert.ok(added.includes("js/gfxTier.js")&&added.includes("visual-assets/v10_1/chamber-men/vendor/meshopt_decoder-0.22.0.js"));
  assert.deepEqual(added.filter(p=>p!=="js/gfxTier.js"&&p!=="visual-assets/v10_1/chamber-men/vendor/meshopt_decoder-0.22.0.js"&&!p.startsWith("visual-assets/v10_1/shared/fonts/")),[]);
});

test("UR10 the r91 fixture is r90's list plus r91's Squad Management, name search and layered loading cover, minus the History & Backup and Save Library files and the flat Reus loading pictures",()=>{
  const r91=fixture("2.4.0-r91"),r90=fixture("2.3.0-r90");
  assert.equal(r91.length,293);
  assert.deepEqual(r90.filter(p=>!r91.includes(p)),["css/restore.css","css/saveLibrary.css","js/restoreUI.js","js/saveLibraryUI.js","assets/LOADING_REUS_DESKTOP.webp","assets/LOADING_REUS_PHONE.webp"]);
  assert.deepEqual(r91.filter(p=>!r90.includes(p)).sort(),["assets/loading/ENV_LOADING_PHONE_HC_590W.webp","assets/loading/ENV_LOADING_PLATE_HC_1X.webp","assets/loading/LOGO_CM17_WORDMARK_V3_640.webp","assets/loading/REUS_D_1X.webp","assets/loading/REUS_P_590W.webp","css/squadScreen.css","js/playerSearch.js","js/squadScreen.js","js/squadSheet.js","js/squadSheetStep.js"]);
});

test("UR11 the r92 fixture (2.5.0) is exactly r91's list: 2.5.0 added and removed no shell path",()=>{
  const r92=fixture("2.5.0-r92"),r91=fixture("2.4.0-r91");
  assert.equal(r92.length,293);
  assert.deepEqual(r92,r91);
});

test("UR12 the 2.5.1 fixture is exactly 2.5.0's list: the hotfix added and removed no shell path",()=>{
  const r92h=fixture("2.5.1-r92"),r92=fixture("2.5.0-r92");
  assert.equal(r92h.length,293);
  assert.deepEqual(r92h,r92);
});

test("UR13 the 2.6.0 fixture is 2.5.1's list plus the V4 loading logo, the title font and its licence, minus the V3 loading logo",()=>{
  const r93=fixture("2.6.0-r93"),r92h=fixture("2.5.1-r92");
  assert.equal(r93.length,295);
  assert.deepEqual(r92h.filter(p=>!r93.includes(p)),["assets/loading/LOGO_CM17_WORDMARK_V3_640.webp"]);
  assert.deepEqual(r93.filter(p=>!r92h.includes(p)),["assets/loading/LOGO_CM17_WORDMARK_V4_640.webp","visual-assets/v10_1/shared/fonts/CormorantSC-Bold-latin.woff2","visual-assets/v10_1/shared/fonts/OFL_CormorantSC.txt"]);
});

test("UR14 the 2.7.0 fixture is 2.6.0's list plus the club draw step, its 3D scene and its CSS, removing none",()=>{
  const r94=fixture("2.7.0-r94"),r93=fixture("2.6.0-r93");
  assert.equal(r94.length,298);
  assert.deepEqual(r93.filter(p=>!r94.includes(p)),[]);
  assert.deepEqual(r94.filter(p=>!r93.includes(p)),["js/clubDrawStep.js","js/clubDrawScene3d.js","css/clubDraw.css"]);
});

test("UR15 the 2.8.0 fixture is 2.7.0's list plus Instrument Sans (sheet, three faces, licence), minus the 43 old font files",()=>{
  const r95=fixture("2.8.0-r95"),r94=fixture("2.7.0-r94");
  assert.equal(r95.length,260);
  assert.deepEqual(r95.filter(p=>!r94.includes(p)),["css/r95-type.css","visual-assets/v10_1/shared/fonts/instrument-sans-latin-wdth-normal.woff2","visual-assets/v10_1/shared/fonts/instrument-sans-latin-ext-wdth-normal.woff2","visual-assets/v10_1/shared/fonts/instrument-sans-latin-wght-italic.woff2","visual-assets/v10_1/shared/fonts/OFL_InstrumentSans.txt"]);
  const removed=r94.filter(p=>!r95.includes(p));
  assert.equal(removed.length,43);
  assert.deepEqual(removed.filter(p=>!/\/fonts\/[^/]+\.(woff2|txt|css)$/.test(p)),[],"2.8.0 removed only font files and their licences");
});

test("UR16 the 2.9.0 fixture is 2.8.0's list, path for path (r96 added and removed no shell path)",()=>{
  const r96=fixture("2.9.0-r96"),r95=fixture("2.8.0-r95");
  assert.equal(r96.length,260);
  assert.deepEqual(r96,r95);
});

test("UR17 the 2.10.0 fixture is 2.9.0's list, path for path (r97 added and removed no shell path)",()=>{
  const r97=fixture("2.10.0-r97"),r96=fixture("2.9.0-r96");
  assert.equal(r97.length,260);
  assert.deepEqual(r97,r96);
});

test("UR18 the 2.11.0 fixture is 2.10.0's list plus the two League Roulette files (r98 removed no shell path)",()=>{
  const r98=fixture("2.11.0-r98"),r97=fixture("2.10.0-r97");
  assert.equal(r98.length,262);
  assert.deepEqual(r98.filter(p=>!r97.includes(p)),["js/leagueRouletteStep.js","js/leagueRouletteScene3d.js"],"r98 added the League Roulette board and its step");
  assert.deepEqual(r97.filter(p=>!r98.includes(p)),[],"r98 removed no shell path");
});

test("UR19 the 2.12.0 fixture is 2.11.0's list plus the shared metal marble (r99 removed no shell path)",()=>{
  const r99=fixture("2.12.0-r99"),r98=fixture("2.11.0-r98");
  assert.equal(r99.length,263);
  assert.deepEqual(r99.filter(p=>!r98.includes(p)),["css/r78-marble-tile-metal.webp"],"r99 added the themed clubhouses' shared metal marble");
  assert.deepEqual(r98.filter(p=>!r99.includes(p)),[],"r99 removed no shell path");
});

test("UR20 the 3.0.0 fixture is 2.12.0's list plus Phoenix's three scripts and one marble per clubhouse, minus the shared one; 3.1.0 and 3.1.1 add and remove nothing",()=>{
  const r100=fixture("3.0.0-r100"),r99=fixture("2.12.0-r99");
  assert.equal(r100.length,275);
  assert.deepEqual(r100.filter(p=>!r99.includes(p)),["js/sharedTapMemory.js","js/turningPoints.js","js/flightRecorder.js","css/r78-marble-tile-silver.webp","css/r78-marble-tile-black.webp","css/r78-marble-tile-matte.webp","css/r78-marble-tile-ruby.webp","css/r78-marble-tile-emerald.webp","css/r78-marble-tile-lapis.webp","css/r78-marble-tile-rosequartz.webp","css/r78-marble-tile-amethyst.webp","css/r78-marble-tile-viola.webp","css/r78-marble-tile-turquoise.webp"],"r100 added the shared tap memory, the Turning Points engine, the Flight Recorder and each clubhouse's panel marble");
  assert.deepEqual(r99.filter(p=>!r100.includes(p)),["css/r78-marble-tile-metal.webp"],"r100 removed only the shared metal marble");
  assert.deepEqual(w.added,[],"r101 and the 3.1.1 hotfix add no shell path");
  assert.deepEqual(w.removed,[],"r101 and the 3.1.1 hotfix remove no shell path");
  assert.ok(!w.shell.some(p=>/(?:^|\/)(?:wooden|silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\//.test(p)),"clubhouse room plates and loading rooms are runtime-cached, never precached");
  assert.deepEqual(w.shell.filter(p=>/\.(?:webp|png|jpe?g|avif|svg|gif)$/i.test(p)&&!r100.includes(p)),[],"3.1.0 precaches no new picture");
});

console.log(`r87 upgrade rollback-list contracts: ${passed} passed (revision ${w.revision}, previous ${w.previous}, ${w.added.length} added since it)`);

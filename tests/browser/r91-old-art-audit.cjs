"use strict";
// r91 old art (Sol's r90 review, Nik 2026-11-11): at some window shapes a screen fell back to a retired picture (Legacy and
// Trophy Room showed the old floodlit room at 1363x936). Every screen's scenery must be the current handcrafted room
// (visual-assets/v10_1/plates-hc/) at every window shape: desktop, tall windows, tablets both ways, phones both ways.
// This audit opens each screen and lists every scenery picture actually drawn on screen (backgrounds of every visible element
// and its ::before/::after, and every visible <img>), then fails when:
//   A1 a scenery picture (ENV_*, OVL_*, *_PLATE_*, PACK_* under visual-assets/) that is not a current room is drawn;
//   A2 the screen's own room is not drawn at all (a blank or missing backdrop).
// A screen still waiting for Team V art is LISTED below with its ticket; the list may only shrink.
// Retired files the page downloads without drawing are printed as notes (wasted bytes, not old art on screen).
// Window shapes: every size below. Touch sizes (narrower than 900 or shorter than 500) open fresh in a phone context, as a
// real phone or tablet lays the page out (js/onlinePlayerIdentity.js narrows the viewport of big tablets); desktop sizes open
// once per screen and the window is resized through them, as a person drags a desktop window.
// Usage: node tests/browser/r91-old-art-audit.cjs [SCREEN ...]
//   CMS_BASE_URL (default http://127.0.0.1:4173/), CMS_OLD_ART_GROUP = desk | touch-up | touch-side | full (default desk),
//   CMS_OLD_ART_SIZES="1363x936,390x844" (overrides the group), CMS_OLD_ART_SHOTS=<dir>, CMS_OLD_ART_REPORT=<file>.
// The Gate runs desk, touch-up and touch-side (one test:browser audit each, inside the per-audit time limit);
// `npm run test:old-art` is the full grid (the lead's 39 named sizes plus the aspect sweep 0.40-2.60 in 0.05 steps at 900px
// tall and 1.40-2.60 at 400px tall), run by hand.
process.env.CMS_CHROMIUM_MULTI_CONTEXT = process.env.CMS_CHROMIUM_MULTI_CONTEXT || "1";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");
const Short = require("./r80-short-screens-audit.cjs");
const Face = require("./phone-marble-facecheck-audit.cjs");

const baseUrl = new URL(process.env.CMS_BASE_URL || "http://127.0.0.1:4173/");
const shotDir = process.env.CMS_OLD_ART_SHOTS || "";
const reportFile = process.env.CMS_OLD_ART_REPORT || "";
const touchSize = (w, h, pointer) => pointer ? pointer === "touch" : w < 900 || h < 500;
// R99-01 clubhouse themes: CMS_CLUBHOUSE=silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise opens every screen in that clubhouse (this device's pick, localStorage).
// Every room drawn must then be that theme's copy (plates-hc/<theme>/), and no plain room may even be downloaded: a plain room
// fetched first could paint for a moment before the themed one (A3, A4).
// No clubhouse draws or downloads another clubhouse's room or loading room, on any screen (A5; Wooden included).
const THEME = /^(silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)$/.test(process.env.CMS_CLUBHOUSE || "") ? process.env.CMS_CLUBHOUSE : "";
const PLAIN_ROOM = /visual-assets\/v10_1\/plates-hc\/(?:ENV|TILE)_/;

// ---------- window shapes ----------
const NAMED = {
    desktop: ["1920x866", "1920x1035", "1363x936", "1366x768", "1366x640", "1440x900", "1440x1000", "1536x864", "1280x800", "1280x1024", "1680x1050", "2560x1440", "2560x1080", "3440x1440", "3840x2160"],
    tablet: ["820x1180", "1180x820", "834x1194", "1194x834", "1024x1366", "1366x1024", "744x1133", "1133x744", "800x1280", "1280x800", "912x1368", "1368x912", "1024x768", "768x1024"],
    phoneUp: ["390x844", "393x852", "430x932", "360x640", "360x800", "412x915"],
    phoneSide: ["844x390", "852x393", "932x430", "640x360", "800x360", "915x412"],
    // windows between the bands: a small desktop window, a square one, a portrait monitor
    between: ["900x900", "900x700", "800x600", "1080x1920", "1440x2560"]
};
const sweep = (h, from, to, step) => { const out = []; for(let a = from; a <= to + 1e-9; a += step) out.push(`${Math.round(h * a)}x${h}`); return out; };
const GROUPS = {
    // the Gate's groups (each one test:browser audit inside the per-audit time limit): both Chromebook windows, Sol's
    // 1363x936, a 4:3 and a 5:4 window, an ultrawide, a portrait monitor and a small window under 900 wide
    desk: ["1920x866", "1920x1035", "1363x936", "1024x768", "1280x1024", "3440x1440", "1080x1920", "900x700"],
    "touch-up": ["390x844", "820x1180"],
    "touch-side": ["844x390", "640x360"],
    // r100 B7 (lead 2026-11-25): the short windows where Season Results lost its room (901-1000 x up to 520 with a mouse,
    // 560-639 x 340-410) and Final Winner fell between layouts (touch screens so wide and short that the 880px big-phone
    // zoom left them under 340 tall). "m" forces a mouse window and "t" a touch screen. The Gate runs it on Season Results
    // and Final Winner only: CMS_OLD_ART_GROUP=short node tests/browser/r91-old-art-audit.cjs SEASON_ENTRY SEASON_REVIEW FINAL_WINNER TROPHY_ROOM
    // 4th pass: every other landscape window under 901 wide and up to 500 tall (Season Results had no room there: mouse 640-900 x
    // 411-500, phones under 560 wide or under 340 tall, a touch screen zoomed to 880 x 411-500), and Trophy Room at 761-900 x
    // 481-500, where the old stadium picture showed between its sideways and desktop layouts.
    short: ["901x340m", "960x450m", "1000x520m", "560x400", "639x340", "639x410", "1040x400", "1366x500t",
        "480x300", "534x320", "700x450m", "900x420m", "800x490m", "960x480t", "900x500t"],
    full: [...new Set([...Object.values(NAMED).flat(), ...sweep(900, 0.4, 2.6, 0.05), ...sweep(400, 1.4, 2.6, 0.1)])]
};
const group = process.env.CMS_OLD_ART_GROUP || "desk";
if(!process.env.CMS_OLD_ART_SIZES && !GROUPS[group]) throw new Error(`Unknown CMS_OLD_ART_GROUP ${group}`);
const SIZES = [...new Set(process.env.CMS_OLD_ART_SIZES ? process.env.CMS_OLD_ART_SIZES.split(",") : GROUPS[group])].map(s => { const [w, h] = s.split("x").map(parseFloat); const size = [w, h]; if(/m$/.test(s)) size.pointer = "mouse"; else if(/t$/.test(s)) size.pointer = "touch"; return size; });

// ---------- screens ----------
const onHome = async page => {
    await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
    await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 30000 });
    await page.evaluate(() => window.CareerModeSharedJourneyReady?.());
    await page.waitForFunction(() => window.getActiveScreenName && window.getActiveScreenName() === "mainMenu", null, { timeout: 30000 });
};
const settle = async (page, host) => {
    await page.waitForFunction(id => { const el = document.getElementById(id); return el && !el.classList.contains("hidden") && !el.hasAttribute("data-v10-pending"); }, host, { timeout: 20000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(2500);
};
const EXTRA = {
    START: { host: "createShowdown", open: page => page.evaluate(() => window.navigateTo("createShowdown")) },
    LEAGUE: Face.SCREENS.LEAGUE,
    CLUB: { host: "clubWheelScreen", open: page => page.evaluate(async () => {
        await window.ensureGameplayModules();
        if(window.CareerModeClubScreenV10) await window.CareerModeClubScreenV10.install();
        currentShowdown = { id: "old-art-club", name: "Daniel vs Nik", managers: { playerOne: "Daniel", playerTwo: "Nik" }, selectedLeague: { id: "premier_league", name: "Premier League" }, clubs: { playerOne: null, playerTwo: null }, totalRounds: 3, status: "League Confirmed", rounds: [] };
        initializeClubAssignment(); showScreen("clubWheelScreen"); populateClubAssignmentBase(); renderReadyAssignmentState();
    }) },
    TRANSFER: Face.SCREENS.TRANSFER,
    // Squad Management (2.4.0): the stage js/squadSheetStep.js builds, with a season-1 squad for Arsenal (no Firestore).
    SQUAD: { host: "sqStage", open: page => page.evaluate(async () => {
        const need = [["squad-sheet", "js/squadSheet.js", () => window.CareerModeSquadSheet], ["squad-screen", "js/squadScreen.js", () => window.CareerModeSquadScreen],
            ["fifa17-players", "data/fifa17Players.js", () => window.CareerModeFifa17Players], ["roster-squads", "data/rosterSquads.js", () => window.CareerModeRosterSquads]];
        for(const [key, file, ready] of need) if(!ready()) await window.loadRuntimeScript(key, file, ready);
        await window.loadRuntimeStyle("squad-screen", "css/squadScreen.css");
        const built = window.CareerModeSquadSheet.replay({ club: "Arsenal", special: null, season: 1, stage: "pre", events: [], docs: {} });
        const stage = document.createElement("div"); stage.id = "sqStage"; stage.dataset.stage = "pre";
        stage.innerHTML = '<div class="sqShell"><div class="sqHeader"><span>Season 1</span><h2 class="sqTitle">Squad Management</h2><span class="sqWhen">Before the Russian Roulette</span></div><p class="sqStatus"></p><div class="sqHost"></div><div class="sqActions"><button class="sqBack" type="button">BACK TO SHOWDOWN HOME</button></div></div>';
        document.body.append(stage);
        window.CareerModeSquadScreen.mount(stage.querySelector(".sqHost"), { sheet: built.sheet || built.proposal, club: "Arsenal", rival: "Chelsea", locked: false, draft: { read: () => [], write(){} } });
    }) },
    // r100 B7 (HO-174..181): the sign-in gate on its own clubhouse lounge. The gate opens through the module's own render path
    // (the r87 error-screens contract's test hook), signed out, over Home.
    SIGNIN: { host: "onlinePlayerIdentityOverlay", open: async page => {
        await page.route("**/js/onlinePlayerIdentity.js*", async route => { const res = await route.fetch(); const body = (await res.text()).replace('"use strict";', '"use strict";root.__r91SetGate=s=>{gateOpen=true;setOnlineIdentityState(s);renderOnlineIdentityOverlay();};'); await route.fulfill({ response: res, body }); });
        await onHome(page);
        await page.evaluate(() => window.__r91SetGate({ status: "signed-out", online: true, busy: false, message: "" }));
    } }
};
const SCREENS = { ...Short.SCREENS, ...EXTRA };
delete SCREENS.HISTORY; // History is a view of Legacy: same room
async function openScreen(page, key){
    if(!EXTRA[key]) return Short.openScreen(page, key);
    await onHome(page); await EXTRA[key].open(page); await settle(page, EXTRA[key].host);
}

// Each screen's own room (HO-068, Nik's picks). A screen may also show Home's room behind an overlay.
const ROOM = {
    HOME: "HOME", SETTINGS: "SLAB|HOME", RULE_BOOK: "SLAB|HOME", CONNECT_PLAYERS: "TUNNEL", LEGACY: "ARCHIVE", CAREER_STATISTICS: "BOARD", TROPHY_ROOM: "ARCHIVE",
    RIVALRY: "TUNNEL", STANDINGS: "TUNNEL", FINAL_WINNER: "BOARD", SEASON_ENTRY: "BOARD", SEASON_REVIEW: "BOARD", START: "HALL", LEAGUE: "BOX", CLUB: "BOX", TRANSFER: "OFFICE", SQUAD: "COACHES",
    SIGNIN: "SIGNIN"
};
// LISTED: screens still waiting for new Team V art. May only shrink.
// Empty since Team V's front hall (HO-069) came in for Start.
const LISTED = {};

// KNOWN_SHAPES: window shapes still waiting for a layout of their own. Findings there are printed as KNOWN and do not fail;
// the list may only shrink. Empty since the r91 old-art follow-up gave small landscape windows (under 901 wide, over 500
// tall) the current rooms too.
const KNOWN_SHAPES = [];
const SCENERY = /(ENV_|OVL_|_PLATE_|PACK_)/;
const KNOWN_PLAIN_FETCH = /^$/;
// The clubhouse's own loading room is current too: the loading screen draws it at startup, before the screen under test shows.
const CURRENT = new RegExp(`visual-assets/v10_1/plates-hc/|assets/loading/${THEME ? THEME + "/" : ""}ENV_LOADING_`);
// Lead 2026-11-25 (Nik: never load what we don't show): a clubhouse downloads only its own loading room, never another's.
// Lead 2026-11-25: retired pictures that no screen draws any more in any frame, tier or fallback; a download fails (A6).
// Legacy, Trophy Room and Rivalry phone pictures; then Season Results hands and phone room, Final Winner near arms, the
// Start and League phone heroes, the held-pack Club lounge (desktop and phone), and the Transfer TR2 locked plate and Nik's fingertip.
const RETIRED_NEVER = new RegExp([
  "plates-v2/ENV_LEGACY_PHONE_V2", "trophy-room/assets/(?:ENV_TR_PHONE_V1|OVL_TR_(?:DANIEL|NIK)_PHONE_V1)",
  "rivalry-statistics/assets/(?:ENV_RV_PHONE_V1|OVL_RV_(?:DANIEL|NIK)_PHONE_V1)",
  "season-results/assets/(?:OVL_SR_(?:DANIEL|NIK)_HAND_V1_|ENV_SR_PHONE_V1|OVL_SR_(?:DANIEL|NIK)_PHONE_V1)",
  "final-winner/assets/OVL_FW_(?:DANIEL|NIK)_NEAR_ARM_V1_[12]X",
  "start-join/assets/OVL_SJ_(?:DANIEL|NIK)_PHONE_V1", "league/assets/OVL_LEAGUE_(?:DANIEL|NIK)_PHONE_V1",
  "plates-v2/ENV_CLUB_PLATE_V2_", "plates-v2/ENV_CLUB_PHONE_V2", "/ENV_TR2_PLATE_G_LOCKED_V1_", "/OVL_NIK_FINGERTIP_V1_",
  // r100 B7: the old marble Settings room that sat behind the sign-in and error screens (now each clubhouse's own lounge)
  "plates-v2/ENV_SETTINGS_(?:PLATE|PHONE)_V2"
].join("|"));
// r100 B7 (Verify nit on #1632): premium only also means one clubhouse never draws or downloads another clubhouse's room, on
// any screen (A5), not only the loading room.
const otherRoom = theme => theme ? new RegExp(`plates-hc/(?!${theme}/)(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)/`) : /plates-hc\/(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\//;
const OTHER_ROOM = otherRoom(THEME);
// r101 (Nik 2026-12-01, "a picture and a slab that really showcases each clubhouse before any of them chooses it"): Settings'
// clubhouse showcase is the one place that shows the other clubhouses, on purpose. It may fetch their own premium tile (the
// eleven choices), Home lounge and slab (the clubhouse being looked at), and nothing else; every other screen keeps A5 as it was.
// Wooden's are the plain files, so in another clubhouse they are not A4 either: the showcase paints them only inside its own card
// (from blob copies), never as the room behind the screen, so they cannot flash in before the themed room.
const SHOWCASE_PREVIEW = /plates-hc\/(?:(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/)?(?:TILE_SLAB_HC_V1_512|ENV_SLAB_HC_V1_1X|ENV_HOME_PLATE_HC_V3_1X)\.webp$/;
const OTHER_LOADING = THEME ? new RegExp(`assets/loading/(?:(?!${THEME}/)(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)/)?ENV_LOADING_`) : /assets\/loading\/(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\/ENV_LOADING_/;
function drawnPictures(){
    const vw = innerWidth, vh = innerHeight, out = [];
    const urls = s => [...String(s || "").matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1]);
    const name = el => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
    for(const el of document.querySelectorAll("body, body *")){
        if(!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const r = el.getBoundingClientRect();
        if(!(r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw)) continue;
        for(const pseudo of [null, "::before", "::after"]){
            const s = getComputedStyle(el, pseudo);
            if(pseudo && (s.content === "none" || s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0)) continue;
            for(const u of urls(s.backgroundImage)) out.push({ el: name(el) + (pseudo || ""), url: u.replace(location.origin + "/", "") });
            for(const u of urls(s.maskImage || s.webkitMaskImage)) out.push({ el: name(el) + (pseudo || "") + " mask", url: u.replace(location.origin + "/", "") });
        }
        if(el.tagName === "IMG" && (el.currentSrc || el.src)) out.push({ el: name(el), url: (el.currentSrc || el.src).replace(location.origin + "/", "") });
    }
    return out;
}
// theme: the clubhouse the page was opened in. Callers that pick the clubhouse themselves (the Season Results reach audit opens
// all four in one run) pass it; this audit's own runs take CMS_CLUBHOUSE.
function judge(key, drawn, theme = THEME){
    const scenery = drawn.filter(d => /visual-assets\//.test(d.url) && SCENERY.test(d.url));
    const listed = LISTED[key];
    const old = scenery.filter(d => !CURRENT.test(d.url) && !(listed && listed.allow.test(d.url)));
    const findings = old.map(d => `A1 old picture ${d.url.replace(/^.*visual-assets\/v10_1\//, "")} on ${d.el}`);
    if(theme) for(const d of scenery) if(PLAIN_ROOM.test(d.url)) findings.push(`A3 plain room ${d.url.replace(/^.*plates-hc\//, "")} drawn in the ${theme} clubhouse on ${d.el}`);
    const other = otherRoom(theme);
    for(const d of drawn) if(other.test(d.url)) findings.push(`A5 another clubhouse's room ${d.url.replace(/^.*plates-hc\//, "")} drawn in the ${theme || "Wooden"} clubhouse on ${d.el}`);
    const room = ROOM[key];
    if(room && !scenery.some(d => CURRENT.test(d.url) && new RegExp(`ENV_(${room})_`).test(d.url))) findings.push(`A2 the ${room.replace("|", " or ")} room is not drawn`);
    return [...new Set(findings)];
}

module.exports = { NAMED, GROUPS, SCREENS, ROOM, LISTED, KNOWN_SHAPES, drawnPictures, judge, openScreen };

if(require.main === module){
    (async () => {
        const started = Date.now();
        const report = [], notes = new Map();
        const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCREENS);
        for(const key of keys) if(!SCREENS[key]) throw new Error(`Unknown screen ${key}`);
        const browser = await chromium.launch({ headless: true, ...await resolveChromiumRuntime() });
        const check = async (page, key, w, h, requested) => {
            const drawn = await page.evaluate(drawnPictures);
            const findings = judge(key, drawn), known = KNOWN_SHAPES.find(k => k.match(w, h));
            if(THEME && requested) for(const u of requested) if(PLAIN_ROOM.test(u) && !KNOWN_PLAIN_FETCH.test(u) && !(key === "SETTINGS" && SHOWCASE_PREVIEW.test(u))) findings.push(`A4 plain room ${u.replace(/^.*plates-hc\//, "")} downloaded in the ${THEME} clubhouse`);
            if(requested) for(const u of requested) if(RETIRED_NEVER.test(u)) findings.push(`A6 retired picture ${u.replace(/^.*v10_1\//, "")} downloaded (no screen draws it)`);
            if(requested) for(const u of requested) if(OTHER_ROOM.test(u) && !(key === "SETTINGS" && SHOWCASE_PREVIEW.test(u))) findings.push(`A5 another clubhouse's room ${u.replace(/^.*plates-hc\//, "")} downloaded in the ${THEME || "Wooden"} clubhouse`);
            if(requested) for(const u of requested) if(OTHER_LOADING.test(u)) findings.push(`A5 another clubhouse's loading room ${u.replace(/^.*assets\/loading\//, "")} downloaded in the ${THEME || "Wooden"} clubhouse`);
            if(known && findings.length){ console.log(`KNOWN ${key} ${w}x${h} (${known.name}; ${known.follow})${findings.map(f => "\n   " + f).join("")}`); return; }
            for(const what of findings) report.push({ screen: key, size: `${w}x${h}`, what });
            if(requested) for(const u of requested){ const shortName = u.replace(/^.*visual-assets\/v10_1\//, ""); if(SCENERY.test(u) && !CURRENT.test(u) && !(LISTED[key] && LISTED[key].allow.test(u)) && !drawn.some(d => d.url === u)) notes.set(`${key} ${shortName}`, (notes.get(`${key} ${shortName}`) || 0) + 1); }
            if(shotDir){ fs.mkdirSync(shotDir, { recursive: true }); await page.screenshot({ path: path.join(shotDir, `${key}-${w}x${h}.png`) }); }
            console.log(`${findings.length ? "FINDING" : "ok"} ${key} ${w}x${h}${findings.map(f => "\n   " + f).join("")}`);
        };
        const watch = page => { const seen = new Set(); page.on("request", r => { const u = r.url(); if(u.startsWith(baseUrl.origin) && /\.(webp|png|jpe?g|avif)(\?|$)/.test(u)) seen.add(u.replace(baseUrl.origin + "/", "").replace(/\?.*$/, "")); }); return seen; };
        try{
            const desk = SIZES.filter(size => !touchSize(size[0], size[1], size.pointer)), touch = SIZES.filter(size => touchSize(size[0], size[1], size.pointer));
            // desktop: open once per screen, then drag the window through every desktop size
            if(desk.length){
                const context = await browser.newContext({ viewport: { width: desk[0][0], height: desk[0][1] }, serviceWorkers: "block" });
                await context.route("**/*", route => new URL(route.request().url()).origin === baseUrl.origin ? route.continue() : route.abort());
                if(THEME) await context.addInitScript(t => { try{ localStorage.setItem("cmsClubhouseTheme", t); }catch(_error){} }, THEME);
                const page = await context.newPage(); const seen = watch(page);
                for(const key of keys){
                    await page.setViewportSize({ width: desk[0][0], height: desk[0][1] }); seen.clear();
                    await openScreen(page, key);
                    for(const [w, h] of desk){ await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300); await check(page, key, w, h, seen); }
                }
                await context.close();
            }
            // touch: a fresh phone or tablet context per size
            for(const [w, h] of touch){
                const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
                await context.route("**/*", route => new URL(route.request().url()).origin === baseUrl.origin ? route.continue() : route.abort());
                if(THEME) await context.addInitScript(t => { try{ localStorage.setItem("cmsClubhouseTheme", t); }catch(_error){} }, THEME);
                const page = await context.newPage(); const seen = watch(page);
                for(const key of keys){ seen.clear(); await openScreen(page, key); await check(page, key, w, h, seen); }
                await context.close();
            }
        } finally {
            await browser.close();
        }
        if(notes.size) console.log(`NOTE retired pictures downloaded but not drawn (wasted bytes, not old art on screen):\n${[...notes].map(([k, n]) => `   ${k} (${n} sizes)`).join("\n")}`);
        if(reportFile) fs.writeFileSync(reportFile, JSON.stringify({ report, notes: Object.fromEntries(notes) }, null, 1));
        const secs = Math.round((Date.now() - started) / 1000);
        if(report.length){ console.error(`FAIL r91 old art: ${report.length} finding(s) across ${keys.length} screens x ${SIZES.length} sizes (${secs}s).`); process.exitCode = 1; }
        else console.log(`PASS r91 old art: ${keys.length} screens x ${SIZES.length} sizes draw only current rooms${THEME ? ` of the ${THEME} clubhouse` : ""} (${secs}s).`);
    })().catch(error => { console.error(error); process.exitCode = 1; });
}

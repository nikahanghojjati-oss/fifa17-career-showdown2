"use strict";
process.env.CMS_CHROMIUM_MULTI_CONTEXT = process.env.CMS_CHROMIUM_MULTI_CONTEXT || "1";
// r100 L10 on #1676 (lead 2026-11-30, Nik 390x844, Wooden, waiting beat): Select League showed on the flat dark page with no room
// (no-background) 53 ms before Nik's pair was active. On his JOIN the screen can open before the shared entry reports pending or
// starting and before the League Roulette board is armed, so its frame does not hold yet; js/v10Screens.js vsExpect then gave it
// the normal 250 ms grace instead of the cover, and until Team V's look mounts (data-v10-setup, js/v10Setup.js v26Mount)
// css/v10Shell.css paints #background flat #060709. Any frame in that gap is Select League with no room and no loading screen.
// This opens the real game at Home (no pair, so neither the entry nor the board holds: the JOIN path's first frame) and shows
// Select League. At the moment it shows, the loading screen must already be up whole (the Reus Gate); it must then come down
// once the screen is drawn (never stuck), and no animation frame may show Select League uncovered with no room behind it.
// r100 L10 on #1678 (lead 2026-11-30): the board armed once the pair is active, about 120 ms after Select League opened, found the
// screen already drawn (its look mounted with nothing holding it) and could not hold it, so the cover lowered onto lr3d-on with no
// canvas (empty-board). Cases, each in a fresh page, with a stand-in 3D scene (the real step, a scene whose build takes a set time):
//   join   nothing ever holds: covered whole at the first frame, the cover down once drawn, with its room;
//   board  the board is armed 120 ms after the screen opens and draws 2.5 s later: the cover stays until the board's canvas is in;
//   throw  the board is armed at 120 ms and its build throws 1 s later: the cover lowers onto the plain wheel, never an empty board;
//   hang   the board is armed at 120 ms and never draws: the cover lowers at the hold's cap (LOAD_HOLD_MAX_MS, 15 s) as on
//          gameplay/r100 while the board goes on building (a slow board stays 3D), and at the board's own build cap (45 s after
//          its build started) the plain wheel takes its place, so a Showdown never stalls on a board that will not draw.
// No case may show a frame of Select League uncovered with no room, or with lr3d-on and no canvas (hang: before its cap).
// Usage: node tests/browser/r100-join-league-cover-audit.cjs   (CMS_CHROMIUM_PATH; R100_JL_VIEW=390x844 default;
// R100_JL_CASES=join,board,throw,hang default all)
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");

const ROOT = path.resolve(__dirname, "../..");
const [W, H] = (process.env.R100_JL_VIEW || "390x844").split("x").map(Number);
const PORT = Number(process.env.R100_JL_PORT || 4391);
const CASES = (process.env.R100_JL_CASES || "join,board,throw,hang").split(",").map(c => c.trim()).filter(Boolean);

(async () => {
    const server = spawn(process.execPath, [path.join(ROOT, "tests/support/static-server.cjs")], { cwd: ROOT, env: { ...process.env, CMS_TEST_PORT: String(PORT) }, stdio: "ignore" });
    const runtime = await resolveChromiumRuntime();
    const browser = await chromium.launch({ executablePath: runtime.executablePath, headless: true, args: runtime.args });
    const failures = [];
    try{
        for(const name of CASES){
            const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: "block" });
            const page = await context.newPage();
            const errors = [];page.on("pageerror", error => errors.push(String(error && error.message || error)));
            for(let i = 0; ; i++){
                try{ await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "domcontentloaded" }); break; }
                catch(error){ if(i >= 20) throw error; await new Promise(ok => setTimeout(ok, 250)); }
            }
            await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 60000 });
            await page.waitForFunction(() => window.getActiveScreenName?.() === "mainMenu", null, { timeout: 30000 });
            await page.waitForTimeout(500);
            const out = await page.evaluate(async name => {
                const shown = el => { if(!el || el.classList.contains("hidden")) return false; const cs = getComputedStyle(el); if(cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false; return el.getClientRects().length > 0; };
                const $ = id => document.getElementById(id), bg = () => getComputedStyle($("background")).backgroundImage || "none";
                const wheel = () => $("leagueWheel"), lr3d = () => Boolean(wheel() && wheel().classList.contains("lr3d-on")), canvas = () => Boolean(wheel() && wheel().querySelector("canvas"));
                // The real League Roulette step, with a stand-in scene whose build takes a set time (or throws, or never ends).
                let step = null;
                if(name !== "join"){
                    await window.loadRuntimeScript("league-roulette-step", "js/leagueRouletteStep.js", () => window.CareerModeLeagueRouletteStep);
                    step = window.CareerModeLeagueRouletteStep;
                    window.CareerModeLeagueRoulette3d = { mount(box){
                        if(name === "hang") return new Promise(() => {});
                        return new Promise((ok, no) => setTimeout(() => {
                            if(name === "throw"){ no(new Error("stand-in build error")); return; }
                            const c = document.createElement("canvas");c.width = 64;c.height = 64;box.appendChild(c);
                            ok({ alive: true, stage: 0, on(){}, dispose(){ c.remove(); this.alive = false; } });
                        }, name === "throw" ? 1000 : 2500));
                    } };
                }
                const t0 = performance.now(), bad = [];let frames = 0, coverDownAt = 0, drawnAt = 0, canvasAt = 0, armedAt = 0;
                const held = () => { const entry = window.CareerModeProductionSharedJourneyEntry, s = window.CareerModeLeagueRouletteStep; return { pending: entry?.isPending?.() === true, starting: entry?.isStarting?.() === true, boardHolding: s?.holding?.() === true }; };
                const before = held();
                const LIMIT = name === "hang" ? 47500 : 5000;let wheelAt = 0;
                const tick = () => {
                    frames++;
                    const league = shown($("leagueWheelScreen")), loading = shown($("loadingScreen")), now = Math.round(performance.now() - t0);
                    if(league && !loading && bg() === "none") bad.push(`${now} no-room`);
                    if(league && !loading && lr3d() && !canvas() && !(name === "hang" && now >= 15000)) bad.push(`${now} empty-board`);
                    if(league && !loading && !coverDownAt) coverDownAt = now;
                    if(canvas() && !canvasAt) canvasAt = now;
                    if(step && step.failed() && !lr3d() && !wheelAt) wheelAt = now;
                    if(document.documentElement.dataset.v10Setup === "league" && !drawnAt) drawnAt = now;
                    if(performance.now() - t0 < LIMIT) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
                // The JOIN path's first frame: a Showdown in setup, no pair, so nothing says Select League will hold yet.
                currentShowdown = { id: "sd_r100_join_cover", status: "Active", totalSeasons: 1, rounds: [] };
                const routed = window.showScreen("leagueWheelScreen");
                const first = { routed, active: window.getActiveScreenName?.(), loading: shown($("loadingScreen")), whole: !$("loadingScreen").classList.contains("is-exiting"), background: bg().slice(0, 12), setup: document.documentElement.dataset.v10Setup || "" };
                // The pair goes active 120 ms later: the shared presentation arms the board and asks for it.
                if(step) setTimeout(() => { armedAt = Math.round(performance.now() - t0); step.arm(true); step.sync({ seed: "", winner: null, drops: 0 }); void step.ensure(); }, 120);
                await new Promise(ok => setTimeout(ok, LIMIT + 100));
                return { name, before, first, frames, bad: bad.slice(0, 5), badCount: bad.length, armedAt, wheelAt, coverDownAt, drawnAt, canvasAt, failed: step ? step.failed() : null, lr3dEnd: lr3d(), endBackground: bg().slice(0, 40), endLoading: shown($("loadingScreen")) };
            }, name);
            console.log(JSON.stringify({ view: `${W}x${H}`, ...out }));
            const fail = text => failures.push(`[${name}] ${text}`);
            if(!(out.first.routed !== false && out.first.active === "leagueWheelScreen")) fail("Select League did not open");
            if(out.before.pending || out.before.starting || out.before.boardHolding) fail(`something already held Select League (${JSON.stringify(out.before)})`);
            if(!out.first.loading) fail(`Select League showed with no loading screen over it (background ${out.first.background}, data-v10-setup "${out.first.setup}"): the dark page with no room`);
            else if(!out.first.whole) fail("the loading screen over Select League's first frame was fading in, not whole");
            if(out.badCount) fail(`${out.badCount} frame(s) showed Select League uncovered without its room or board (${out.bad.join(", ")} ms)`);
            if(out.endLoading || !out.coverDownAt) fail("the loading screen never came down (a stuck cover)");
            if(!/url\(/.test(out.endBackground)) fail(`Select League's room never showed (#background ${out.endBackground})`);
            if(out.coverDownAt && out.drawnAt && out.coverDownAt < out.drawnAt) fail(`the cover came down at ${out.coverDownAt} ms, before the look mounted at ${out.drawnAt} ms`);
            if(name === "board"){
                if(!out.canvasAt) fail("the board never drew");
                else if(out.coverDownAt < out.canvasAt) fail(`the cover came down at ${out.coverDownAt} ms, before the board's canvas at ${out.canvasAt} ms`);
                if(!out.lr3dEnd) fail("the board is not on at the end");
            }
            if(name === "throw"){
                if(out.lr3dEnd || out.failed !== true) fail(`the plain wheel did not take the failed board's place (lr3d-on ${out.lr3dEnd}, failed ${out.failed})`);
                if(out.coverDownAt > 4000) fail(`the cover stayed ${out.coverDownAt} ms after a build that failed at about 1.1 s`);
            }
            if(name === "hang"){
                if(out.coverDownAt < 15000 || out.coverDownAt > 17500) fail(`the cover came down at ${out.coverDownAt} ms, not at the 15 s cap`);
                if(out.wheelAt && out.wheelAt < 44000) fail(`the board was given up at ${out.wheelAt} ms, before its 45 s build cap (a slow board must stay 3D)`);
                if(!out.wheelAt || out.wheelAt > 47000 || out.lr3dEnd || out.failed !== true) fail(`the plain wheel did not take the hung board's place at its 45 s build cap (at ${out.wheelAt} ms, failed ${out.failed}, lr3d-on ${out.lr3dEnd})`);
            }
            if(errors.length) fail(`page errors: ${errors.slice(0, 3).join(" | ")}`);
            await context.close();
        }
    }finally{ await browser.close(); server.kill(); }
    if(failures.length){ console.error("FAIL " + failures.join("\n")); process.exitCode = 1; }
    else console.log(`PASS r100 JOIN league cover (${CASES.join(", ")}): Select League opened before anything holds it is under the loading screen, whole, from its first frame; a board armed after it opened keeps the cover until it draws; a build that fails gives the plain wheel, and one that never ends never keeps the cover past the 15 s cap and gives the plain wheel at its 45 s build cap.`);
})().catch(error => { console.error(error); process.exitCode = 1; });

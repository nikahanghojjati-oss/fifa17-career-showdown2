"use strict";
// r100 L10 on #1676 (lead 2026-11-30, Nik 390x844, Wooden, waiting beat): Select League showed on the flat dark page with no room
// (no-background) 53 ms before Nik's pair was active. On his JOIN the screen can open before the shared entry reports pending or
// starting and before the League Roulette board is armed, so its frame does not hold yet; js/v10Screens.js vsExpect then gave it
// the normal 250 ms grace instead of the cover, and until Team V's look mounts (data-v10-setup, js/v10Setup.js v26Mount)
// css/v10Shell.css paints #background flat #060709. Any frame in that gap is Select League with no room and no loading screen.
// This opens the real game at Home (no pair, so neither the entry nor the board holds: the JOIN path's first frame) and shows
// Select League. At the moment it shows, the loading screen must already be up whole (the Reus Gate); it must then come down
// once the screen is drawn (never stuck), and no animation frame may show Select League uncovered with no room behind it.
// Usage: node tests/browser/r100-join-league-cover-audit.cjs   (CMS_CHROMIUM_PATH; R100_JL_VIEW=390x844 default)
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");

const ROOT = path.resolve(__dirname, "../..");
const [W, H] = (process.env.R100_JL_VIEW || "390x844").split("x").map(Number);
const PORT = Number(process.env.R100_JL_PORT || 4391);

(async () => {
    const server = spawn(process.execPath, [path.join(ROOT, "tests/support/static-server.cjs")], { cwd: ROOT, env: { ...process.env, CMS_TEST_PORT: String(PORT) }, stdio: "ignore" });
    const runtime = await resolveChromiumRuntime();
    const browser = await chromium.launch({ executablePath: runtime.executablePath, headless: true, args: runtime.args });
    const failures = [];
    try{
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
        const out = await page.evaluate(async () => {
            const shown = el => { if(!el || el.classList.contains("hidden")) return false; const cs = getComputedStyle(el); if(cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false; return el.getClientRects().length > 0; };
            const $ = id => document.getElementById(id), bg = () => getComputedStyle($("background")).backgroundImage || "none";
            const t0 = performance.now(), bad = [];let frames = 0, coverDownAt = 0, drawnAt = 0;
            const held = () => { const entry = window.CareerModeProductionSharedJourneyEntry, step = window.CareerModeLeagueRouletteStep; return { pending: entry?.isPending?.() === true, starting: entry?.isStarting?.() === true, boardHolding: step?.holding?.() === true }; };
            const before = held();
            const tick = () => {
                frames++;
                const league = shown($("leagueWheelScreen")), loading = shown($("loadingScreen")), now = Math.round(performance.now() - t0);
                if(league && !loading && bg() === "none") bad.push(now);
                if(league && !loading && !coverDownAt) coverDownAt = now;
                if(document.documentElement.dataset.v10Setup === "league" && !drawnAt) drawnAt = now;
                if(performance.now() - t0 < 4000) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            // The JOIN path's first frame: a Showdown in setup, no pair, so nothing says Select League will hold yet.
            currentShowdown = { id: "sd_r100_join_cover", status: "Active", totalSeasons: 1, rounds: [] };
            const routed = window.showScreen("leagueWheelScreen");
            const first = { routed, active: window.getActiveScreenName?.(), loading: shown($("loadingScreen")), whole: !$("loadingScreen").classList.contains("is-exiting"), background: bg().slice(0, 12), setup: document.documentElement.dataset.v10Setup || "" };
            await new Promise(ok => setTimeout(ok, 4100));
            return { before, first, frames, bad: bad.slice(0, 5), badCount: bad.length, coverDownAt, drawnAt, endBackground: bg().slice(0, 60), endLoading: shown($("loadingScreen")) };
        });
        console.log(JSON.stringify({ view: `${W}x${H}`, ...out }));
        assert.equal(out.first.routed !== false && out.first.active === "leagueWheelScreen", true, "Select League opened");
        assert.deepEqual(out.before, { pending: false, starting: false, boardHolding: false }, "nothing says Select League will hold (the JOIN path before the pair is active)");
        if(!(out.first.background === "none" && out.first.setup === "") ) console.log("note: the look was already mounted when Select League showed");
        if(!out.first.loading) failures.push(`Select League showed with no loading screen over it (background ${out.first.background}, data-v10-setup "${out.first.setup}"): the dark page with no room`);
        else if(!out.first.whole) failures.push("the loading screen over Select League's first frame was fading in, not whole");
        if(out.badCount) failures.push(`${out.badCount} frame(s) showed Select League uncovered with no room (first at ${out.bad.join(", ")} ms)`);
        if(out.endLoading || !out.coverDownAt) failures.push("the loading screen never came down once Select League was drawn (a stuck cover)");
        if(!/url\(/.test(out.endBackground)) failures.push(`Select League's room never showed (#background ${out.endBackground})`);
        if(out.coverDownAt && out.drawnAt && out.coverDownAt < out.drawnAt) failures.push(`the cover came down at ${out.coverDownAt} ms, before the look mounted at ${out.drawnAt} ms`);
        if(errors.length) failures.push(`page errors: ${errors.slice(0, 3).join(" | ")}`);
        await context.close();
    }finally{ await browser.close(); server.kill(); }
    if(failures.length){ console.error("FAIL " + failures.join("\n")); process.exitCode = 1; }
    else console.log("PASS r100 JOIN league cover: Select League opened before anything says it will hold is under the loading screen, whole, from its first frame; the cover comes down once it is drawn with its room.");
})().catch(error => { console.error(error); process.exitCode = 1; });

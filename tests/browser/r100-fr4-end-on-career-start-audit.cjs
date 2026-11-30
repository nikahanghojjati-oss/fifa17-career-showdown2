// Phoenix r100 FR4-02 (Fable FR4, RC c62b429f): the other phone's END SHOWDOWN lands while this phone has Career Start open.
// Opens the real Career Start (js/productionSharedCareerStart.js, the in-page provider fakes of career-start-b-fits-audit) on the
// real Club screen, in the stage and in the marble fallback, then runs Terminal Close's own leave code for a Showdown ended
// early (ptcLeaveEndedShowdown and its helpers, taken from js/productionSharedTerminalClose.js as written, so this proves
// the shipped lines). The phone must land on Home with the "ended for both players" notice, Career Start must be closed
// (no panel left over Home, none left inside the Club screen, no stage marker on <html>), and the next Club screen opened on
// the same page (the next Showdown's Ball Game) must not show the ended Showdown's Career Start.
// Usage: node tests/browser/r100-fr4-end-on-career-start-audit.cjs   (CMS_BASE_URL)
"use strict";
process.env.CMS_CHROMIUM_MULTI_CONTEXT = process.env.CMS_CHROMIUM_MULTI_CONTEXT || "1";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");
const Career = require("../../js/sharedCareerStart.js");

const baseUrl = new URL(process.env.CMS_BASE_URL || "http://127.0.0.1:4173/");
const rivalryId = "pair_" + "a".repeat(64), sessionId = "session_" + "b".repeat(64);

// The leave code exactly as Terminal Close ships it: every top-level function the leave path names, by its own source.
function terminalLeaveSource(){
    const source = fs.readFileSync(path.join(__dirname, "../../js/productionSharedTerminalClose.js"), "utf8");
    const take = name => {
        const start = source.indexOf(`function ${name}(`);
        assert.ok(start >= 0, `Terminal Close names ${name}`);
        let depth = 0, i = source.indexOf("{", start);
        for(; i < source.length; i++){ if(source[i] === "{") depth++; else if(source[i] === "}" && --depth === 0) break; }
        return source.slice(start, i + 1);
    };
    const names = ["ptcEndedNotice", "ptcLeaveEndedShowdown"];
    for(const extra of ["ptcCloseCareerStart"]) if(source.includes(`function ${extra}(`)) names.push(extra);
    return `(()=>{const root=window;const endedNoticeShown=new Set();${names.map(take).join("\n")}\nwindow.__ptcLeave=ptcLeaveEndedShowdown;})();`;
}

async function openCareerStart(page, kase){
    const setup = { schemaVersion: 1, runtimeRevision: "1.9.1-r7", rivalryId, revision: 6, phase: "SHOWDOWN_CONFIRMED", coordinatorRole: "playerOne", leagueId: "serie_a", clubs: { playerOne: kase.clubs[0], playerTwo: kase.clubs[1] }, totalSeasons: 3, confirmedRoles: ["playerOne", "playerTwo"] };
    const shared = { state: kase.state };
    await page.exposeFunction("__careerReadBridge", async role => ({ ok: true, revision: shared.state?.revision || 0, state: shared.state, setup, managerRole: role, assignment: Career.localAssignment(setup, role) }));
    await page.exposeFunction("__careerAckBridge", async (role, operationId, baseRevision) => {
        try{ shared.state = JSON.parse(JSON.stringify(Career.apply({ state: shared.state, setup, actorRole: role, command: { type: "acknowledge-career-start", operationId, baseRevision } }).state)); return { ok: true, status: "accepted", revision: shared.state.revision, state: shared.state, setup, managerRole: role, assignment: Career.localAssignment(setup, role) }; }
        catch(error){ return { ok: false, code: error.code || "CAREER_START_PROVIDER_FAILED" }; }
    });
    if(kase.failMaps) await page.route("**/platemap.json*", route => route.abort());
    await page.route("**/js/offlineApp.js*", route => route.fulfill({ contentType: "application/javascript", body: "window.getOfflineAppDiagnostics=()=>({isolatedGateScreenshot:true});" }));
    await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
    await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 30000 });
    await page.evaluate(() => document.getElementById("onlinePlayerIdentityOverlay")?.remove());
    await page.waitForFunction(() => window.CareerModeClubScreenV10 && typeof window.ensureGameplayModules === "function", null, { timeout: 30000 });
    // r90 W8 (js/ssjr.js): the shared chain, the real transfer module included, can load after Home; let it land before the stand-in below (#1336).
    await page.evaluate(()=>window.CareerModeSharedJourneyReady?.());await page.waitForFunction(()=>Boolean(window.CareerModeProductionSharedTransferChallenge),null,{timeout:30000});
    await page.evaluate(async ({ setup, rivalryId, sessionId, fromHome }) => {
        window.setApplicationReducedMotionPreference(true);
        if(!fromHome){ await window.ensureGameplayModules(); await window.CareerModeClubScreenV10.install(); }
        currentShowdown = { id: "career-start-b", name: "Daniel vs Nik", managers: { playerOne: "Daniel", playerTwo: "Nik" }, selectedLeague: { id: "serie_a", name: "Serie A" }, clubs: { playerOne: null, playerTwo: null }, totalRounds: 3, currentRound: 1, status: "League Confirmed", rounds: [], transferChallenges: [], sharedJourney: { mode: "shared", rivalryId } };
        if(!fromHome){
            initializeClubAssignment(); showScreen("clubWheelScreen"); populateClubAssignmentBase(); renderReadyAssignmentState();
            currentShowdown.clubs = { ...setup.clubs }; renderClubConfirmationState();
        }
        const state = { ready: true, status: "ready", open: false, busy: false, rivalryId, sessionId, accountId: "account_daniel", deviceId: "device_" + "1".repeat(32), managerRole: "playerOne", remoteRole: "host", setupUpdatedAtMs: Date.now(), setup };
        window.CareerModeProductionSharedShowdownSetup = { getState: () => state, async refresh(){ return { ok: true }; } };
        window.CareerModeSharedShowdownSetup = { feature: "career-start-b-audit" };
        window.CareerModeSparkSharedShowdownSetup = { async read(){ return { ok: true, state: setup }; } };
        window.CareerModeSparkSharedCareerStart = { async read(){ return window.__careerReadBridge("playerOne"); }, async acknowledge(options){ return window.__careerAckBridge("playerOne", options.operationId, options.baseRevision); } };
        window.CareerModeProductionSharedTransferChallenge = { install(){ return true; }, async open(){ return true; } };
        window.CareerModeProductionFirebaseRuntime = { async ensureAccountServices(){ return { ok: true, auth: { currentUser: { uid: "account_daniel" } }, firestore: {}, firestoreSdk: {} }; } };
        // Two Special Players, so the original-club lines (Nik 2026-10-29) are part of every layout checked.
        window.CareerModeSpecialPlayerChip = { forShowdown: () => ({ daniel: { name: "T. Courtois", club: "Chelsea" }, nik: { name: "J. Oblak", club: "Atlético Madrid" } }), clubLine: sp => sp ? `${sp.name} · ${sp.club}` : "", ensure: async () => true };
    }, { setup, rivalryId, sessionId, fromHome: kase.from === "home" });
    if(kase.from === "home") await page.waitForFunction(() => window.getActiveScreenName() === "mainMenu" && !document.getElementById("mainMenu").hasAttribute("data-v10-pending"), null, { timeout: 20000 });
    else await page.waitForFunction(() => window.CareerModeClubScreenV10.isMounted() && !document.getElementById("clubWheelScreen").hasAttribute("data-v10-pending"), null, { timeout: 20000 });
    await page.evaluate(() => loadRuntimeScript("ssjr-production-career-start", "js/productionSharedCareerStart.js", () => window.CareerModeProductionSharedCareerStart));
    // Every painted frame from the open on: the old card must never be visible, and the Club screen's wheel, packs, panels
    // or buttons must never be visible without the stage in front of them.
    await page.evaluate(oldCardOnly => {
        window.__careerStartFrames = { frames: 0, bad: [] };
        const seen = node => { if(!node) return false; const r = node.getBoundingClientRect(); if(r.width < 1 || r.height < 1) return false; for(let n = node; n && n.nodeType === 1; n = n.parentElement){ const s = getComputedStyle(n); if(s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false; } return true; };
        // Opened from the Club screen, the Club screen is rightly up until Career Start opens; from Home it never shows bare.
        const startedOnClub = !document.getElementById("clubWheelScreen").classList.contains("hidden");
        const tick = () => {
            const log = window.__careerStartFrames; log.frames += 1;
            const overlay = document.getElementById("productionSharedCareerStartOverlay");
            const careerStartUp = !startedOnClub || Boolean(overlay && !overlay.classList.contains("hidden"));
            if(overlay && !overlay.classList.contains("pcstStage") && seen(overlay.querySelector(".remoteJoiningShell"))) log.bad.push(`frame ${log.frames}: old card visible`);
            if(!oldCardOnly) for(const sel of ["#clubWheelScreen .clubAssignmentHeader", "#clubWheelScreen .clubRevealProgress", "#clubWheelScreen .clubVs", "#clubRivalryConfirmation", "#openClubPack", "#continueClubAssignment", "#clubWheelScreen #world .reveal"]) if(careerStartUp && seen(document.querySelector(sel))) log.bad.push(`frame ${log.frames}: ${sel} visible`);
            if(log.frames < 600) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }, Boolean(kase.failMaps));
    await page.evaluate(async () => { window.CareerModeProductionSharedCareerStart.install(); await window.CareerModeProductionSharedCareerStart.openPanel(); });
    await page.locator("#productionSharedCareerStartOverlay").waitFor({ state: "visible", timeout: 10000 });
    await page.waitForTimeout(500); // fonts and the Club layout settle
}

async function endedOnCareerStart(page, label, errors){
    await page.evaluate(() => { window.__notices = []; const show = window.showAppNotice; window.showAppNotice = (text, ...rest) => { window.__notices.push(String(text)); return show?.(text, ...rest); }; });
    const before = await page.evaluate(() => ({ screen: window.getActiveScreenName(), homeHidden: document.getElementById("mainMenu").classList.contains("hidden"), mode: document.getElementById("productionSharedCareerStartOverlay").dataset.stageMode || "" }));
    await page.addScriptTag({ content: terminalLeaveSource() });
    await page.evaluate(id => window.__ptcLeave(id), rivalryId);
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => {
        const overlay = document.getElementById("productionSharedCareerStartOverlay"), r = overlay ? overlay.getBoundingClientRect() : null;
        const shown = node => { if(!node) return false; const b = node.getBoundingClientRect(); if(b.width < 1 || b.height < 1) return false; for(let n = node; n && n.nodeType === 1; n = n.parentElement){ const s = getComputedStyle(n); if(s.display === "none" || s.visibility === "hidden") return false; } return true; };
        return { screen: window.getActiveScreenName(), notices: window.__notices.slice(), panelHidden: !overlay || overlay.classList.contains("hidden"), panelShown: shown(overlay), stage: document.documentElement.dataset.careerStartStage || "", open: Boolean(r) && !overlay.classList.contains("hidden") };
    });
    // The next Showdown's Ball Game on this same page.
    await page.evaluate(() => window.showScreen("clubWheelScreen", false));
    await page.waitForTimeout(400);
    const next = await page.evaluate(() => { const overlay = document.getElementById("productionSharedCareerStartOverlay"); const shown = node => { if(!node) return false; const b = node.getBoundingClientRect(); if(b.width < 1 || b.height < 1) return false; for(let n = node; n && n.nodeType === 1; n = n.parentElement){ const s = getComputedStyle(n); if(s.display === "none" || s.visibility === "hidden") return false; } return true; }; return { panelShown: shown(overlay), stage: document.documentElement.dataset.careerStartStage || "" }; });
    const result = { label, before, after, next };
    console.log(JSON.stringify(result));
    const problems = [];
    if(before.homeHidden !== true) problems.push("Home was showing under Career Start before the end");
    if(after.screen !== "mainMenu") problems.push(`landed on ${after.screen}, not Home`);
    if(!after.notices.some(text => /ended for both players/.test(text))) problems.push("no ended notice");
    if(!after.panelHidden) problems.push("Career Start panel left open");
    if(after.panelShown) problems.push("Career Start panel visible over Home");
    if(after.stage) problems.push(`stage marker left on <html> (${after.stage})`);
    if(next.panelShown) problems.push("the next Club screen shows the ended Showdown's Career Start");
    if(next.stage) problems.push("the next Club screen keeps the Career Start stage marker");
    if(errors.length) problems.push(`page errors: ${errors.join(" | ")}`);
    return problems;
}

// FR4-03: Daniel taps START on a Showdown whose close was pending (BLOCKED) and that a manager then ended early (END SHOWDOWN):
// Terminal Close's read finds it DELETED. START must go on to the seasons screen (the Showdown is closed for good), as the
// same END answered during the close already does, instead of "This Showdown has ended but could not be closed".
async function startAfterEndedEarly(page){
    await page.route("**/js/offlineApp.js*", route => route.fulfill({ contentType: "application/javascript", body: "window.getOfflineAppDiagnostics=()=>({isolatedGateScreenshot:true});" }));
    await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
    await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 30000 });
    await page.evaluate(() => window.CareerModeSharedJourneyReady?.());
    await page.waitForFunction(() => typeof window.CareerModeProductionSharedJourneyEntry?.closeEndedThenNew === "function", null, { timeout: 30000 });
    return page.evaluate(async rivalryId => {
        let held = { phase: "BLOCKED", rivalryId, terminal: false }, closes = 0;
        const reports = [], navigations = [];
        window.CareerModeProductionSharedTerminalClose = { install(){ return true; }, getState: () => held, async refresh(){ held = { phase: "DELETED", rivalryId, terminal: false, deleted: true }; return held; }, async close(){ closes++; return { ok: false, code: "TERMINAL_CLOSE_NOT_READY" }; }, async retry(){ closes++; return { ok: false }; } };
        window.CareerModePersistentNikDanielPair = { ...(window.CareerModePersistentNikDanielPair || {}), settleOnHome(){ return true; } };
        const report = window.reportApplicationError; window.reportApplicationError = (context, error) => { reports.push(`${context}: ${error && error.message}`); };
        const navigate = window.navigateTo; window.navigateTo = async (screen) => { navigations.push(screen); return true; };
        let result;
        try{ result = await window.CareerModeProductionSharedJourneyEntry.closeEndedThenNew(); }
        finally{ window.reportApplicationError = report; window.navigateTo = navigate; }
        return { result, reports, navigations, closes };
    }, rivalryId);
}

(async () => {
    const runtime = await resolveChromiumRuntime();
    const browser = await chromium.launch({ executablePath: runtime.executablePath, headless: true, args: runtime.args });
    const failures = [];
    try{
        for(const kase of [
            { name: "stage", clubs: ["Fiorentina", "Bologna"], state: null },
            { name: "stage-waiting", clubs: ["Fiorentina", "Bologna"], state: { revision: 1, phase: "WAITING_FOR_ACKNOWLEDGEMENTS", acknowledgedRoles: ["playerOne"] } },
            { name: "resume-from-home", from: "home", clubs: ["Fiorentina", "Bologna"], state: null },
            { name: "club-visuals-fail", from: "home", failMaps: true, clubs: ["Fiorentina", "Bologna"], state: null }
        ]){
            for(const [width, height] of [[1366, 768], [393, 660]]){
                const phone = width < 700;
                const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
                const page = await context.newPage(), errors = [];
                page.on("pageerror", error => errors.push(String(error && error.message || error)));
                try{
                    await openCareerStart(page, kase);
                    const problems = await endedOnCareerStart(page, `${kase.name} ${width}x${height}`, errors);
                    if(problems.length) failures.push(`${kase.name} ${width}x${height}: ${problems.join("; ")}`);
                }finally{ await context.close(); }
            }
        }
        const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: "block" });
        try{
            const started = await startAfterEndedEarly(await context.newPage());
            console.log(JSON.stringify({ label: "FR4-03 START after an ended-early close", ...started }));
            if(started.result !== true || !started.navigations.includes("createShowdown")) failures.push(`FR4-03: START did not go on to the seasons screen (${JSON.stringify(started)})`);
            if(started.reports.length) failures.push(`FR4-03: START reported ${started.reports.join(" | ")}`);
            if(started.closes) failures.push("FR4-03: a close was sent for an ended Showdown");
        }finally{ await context.close(); }
    }finally{ await browser.close(); }
    if(failures.length){ console.error(failures.join("\n")); process.exitCode = 1; }
    else console.log("PASS r100 FR4-02/FR4-03: END SHOWDOWN on Career Start closes it and goes Home with the notice (stage, waiting, resume from Home, marble fallback; desktop and phone); START after an ended-early close goes on to the seasons screen");
})().catch(error => { console.error(error); process.exitCode = 1; });

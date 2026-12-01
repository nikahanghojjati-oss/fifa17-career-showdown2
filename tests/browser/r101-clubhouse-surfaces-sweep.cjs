#!/usr/bin/env node
"use strict";
// r101 clubhouse surfaces sweep (Nik 2026-12-01: "the music player and all other, error screen, all other on Wooden and also on
// other clubhouses. Their slab and their background should match the clubhouse"). Opens every screen and every shared surface
// (music player, confirm dialog, error notice, sign-in error, boot-fail screen, loading screen) in every clubhouse at the two
// Chromebook sizes (1920x866 windowed, 1920x1035 full screen) and a phone (390x844), takes a screenshot of each, and lists
// every visible panel marble it draws. A by-hand sweep (screenshots for a person to look at), not a Gate check.
// Usage: node tests/browser/r101-clubhouse-surfaces-sweep.cjs [SURFACE ...]
//   CMS_SWEEP_OUT=<dir> (default /tmp/cms-surfaces), CMS_SWEEP_CLUBHOUSES="wooden,ruby" (default all 11),
//   CMS_SWEEP_SIZES="1920x1035,1920x866,390x844", CMS_SWEEP_WORKERS=4.
process.env.CMS_CHROMIUM_MULTI_CONTEXT = process.env.CMS_CHROMIUM_MULTI_CONTEXT || "1";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");
const Art = require("./r91-old-art-audit.cjs");

const baseUrl = new URL(process.env.CMS_BASE_URL || "http://127.0.0.1:4173/");
const OUT = process.env.CMS_SWEEP_OUT || "/tmp/cms-surfaces";
const ALL = ["wooden", "silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"];
const CLUBHOUSES = (process.env.CMS_SWEEP_CLUBHOUSES || ALL.join(",")).split(",").filter(Boolean);
const SIZES = (process.env.CMS_SWEEP_SIZES || "1920x1035,1920x866,390x844").split(",").map(s => s.split("x").map(Number));
const WORKERS = Number(process.env.CMS_SWEEP_WORKERS || 4);

const onHome = async page => {
    await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
    await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 30000 });
    await page.evaluate(() => window.CareerModeSharedJourneyReady?.());
    await page.waitForFunction(() => window.getActiveScreenName && window.getActiveScreenName() === "mainMenu", null, { timeout: 30000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(1500);
};
const gateHook = page => page.route("**/js/onlinePlayerIdentity.js*", async route => { const res = await route.fetch(); const body = (await res.text()).replace('"use strict";', '"use strict";root.__r91SetGate=s=>{gateOpen=true;setOnlineIdentityState(s);renderOnlineIdentityOverlay();};'); await route.fulfill({ response: res, body }); });

// The shared surfaces that are not a screen of their own.
const SURFACES = {
    MUSIC: async page => {
        await onHome(page);
        await page.waitForFunction(() => document.getElementById("cmsMusicDockTop") || document.getElementById("cmsMusicTab"), null, { timeout: 15000 });
        const opener = await page.evaluate(() => { const tab = document.getElementById("cmsMusicTab"); const dock = document.getElementById("cmsMusicDockTop");
            const shown = el => el && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
            if(shown(tab)) return "#cmsMusicTab";
            const b = dock && [...dock.querySelectorAll("button")].filter(shown).pop(); if(b){ b.setAttribute("data-sweep-open", "1"); return "[data-sweep-open]"; } return null; });
        if(opener){ await page.locator(opener).first().click({ force: true }); await page.waitForTimeout(900); }
    },
    CONFIRM: async page => {
        await onHome(page);
        await page.evaluate(async () => {
            if(!window.askShowdownConfirm) await window.loadRuntimeScript("showdown-confirm", "js/showdownConfirm.js", () => Boolean(window.askShowdownConfirm));
            window.askShowdownConfirm("Leave this Showdown?\nYour career is safe.", { tone: "danger" });
        });
        await page.waitForTimeout(1200);
    },
    NOTICE: async page => {
        await onHome(page);
        await page.evaluate(() => { const reason = new Error("First-party sweep");
            Object.defineProperty(reason, "stack", { configurable: true, value: `Error: First-party sweep\n    at ${location.origin}${location.pathname}js/app.js:42:7` });
            const e = new Event("unhandledrejection"); Object.defineProperty(e, "reason", { value: reason }); window.dispatchEvent(e); });
        await page.waitForTimeout(1200);
    },
    SIGNIN_ERROR: async page => {
        await gateHook(page); await onHome(page);
        await page.evaluate(() => window.__r91SetGate({ status: "error", online: true, busy: false, message: "The free daily limit is used up. Try again tomorrow.", errorCode: "quota-exceeded" }));
        await page.waitForTimeout(1500);
    },
    BOOT_FAIL: async page => {
        await page.route("**/js/app.js*", route => route.abort());
        await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
        await page.evaluate(() => { try{ sessionStorage.setItem("cmsBootRetry", "1"); }catch(_e){} });
        await page.goto(baseUrl.href, { waitUntil: "domcontentloaded" });
        await page.locator("#bootFailScreen").waitFor({ state: "visible", timeout: 20000 });
        await page.waitForTimeout(2500);
        await page.unroute("**/js/app.js*");
    },
    // The Story (chronicle/), its own page: its marble panels and its book.
    STORY: async page => { await page.goto(new URL("chronicle/", baseUrl).href, { waitUntil: "load" }); await page.waitForTimeout(2500); },
    STORY_BOOK: async page => { await page.goto(new URL("chronicle/book.html", baseUrl).href, { waitUntil: "load" }); await page.waitForTimeout(2500); },
    LOADING: async page => {
        // app.js held back 8 s (a deferred script holds DOMContentLoaded, so the page is only waited on until it starts)
        await page.route("**/js/app.js*", async route => { await new Promise(r => setTimeout(r, 8000)); await route.continue(); });
        await page.goto(baseUrl.href, { waitUntil: "commit" });
        await page.locator("#loadingScreen").waitFor({ state: "visible", timeout: 10000 });
        await page.waitForTimeout(4000);
        await page.unroute("**/js/app.js*");
    }
};
const SCREENS = Object.keys(Art.SCREENS);
const ORDER = [...Object.keys(SURFACES), ...SCREENS];

// Every visible element (and ::before/::after) that draws a panel marble tile, and every solid panel's colours.
function probe(){
    const vw = innerWidth, vh = innerHeight, tiles = [], panels = [];
    const name = el => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
    for(const el of document.querySelectorAll("body, body *")){
        if(!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const r = el.getBoundingClientRect();
        if(!(r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw)) continue;
        for(const pseudo of [null, "::before", "::after"]){
            const s = getComputedStyle(el, pseudo);
            if(pseudo && (s.content === "none" || s.display === "none")) continue;
            const m = String(s.backgroundImage).match(/r78-marble-tile[^"')]*/g);
            if(m) tiles.push({ el: name(el) + (pseudo || ""), tile: [...new Set(m)].join(" "), w: Math.round(r.width), h: Math.round(r.height) });
            // every box that paints something of its own (a colour, a gradient or picture, or an edge): its look, to compare
            // clubhouse against clubhouse (a box that looks the same in Wooden and in another clubhouse was never given its finish)
            if(r.width * r.height > 1500){
                const bg = s.backgroundColor, a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(bg), solid = bg !== "rgba(0, 0, 0, 0)" && (!a || Number(a[1]) > 0.25);
                const img = s.backgroundImage !== "none" ? s.backgroundImage.replace(/url\("?[^")]*?([^/")]+\/[^/")]+)"?\)/g, "url($1)").slice(0, 400) : "";
                const edge = parseFloat(s.borderTopWidth) > 0 && !/,\s*0\)$/.test(s.borderTopColor) ? s.borderTopColor : "";
                if(solid || img || edge) panels.push({ el: name(el) + (pseudo || ""), bg: solid ? bg : "", img, edge, shadow: s.boxShadow === "none" ? "" : s.boxShadow.slice(0, 200), filter: s.filter === "none" ? "" : s.filter,
                    x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
            }
        }
    }
    return { tiles, panels };
}

async function shoot(browser, clubhouse, size, key, report){
    const [w, h] = size; const touch = w < 900;
    const context = await browser.newContext({ viewport: { width: w, height: h }, ...(touch ? { isMobile: true, hasTouch: true } : {}), serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === baseUrl.origin ? route.continue() : route.abort());
    await context.addInitScript(t => { try{ if(t === "wooden") localStorage.removeItem("cmsClubhouseTheme"); else localStorage.setItem("cmsClubhouseTheme", t); }catch(_error){} }, clubhouse);
    const page = await context.newPage();
    const file = path.join(OUT, clubhouse, `${key}-${w}x${h}.png`);
    try{
        if(SURFACES[key]) await SURFACES[key](page); else await Art.openScreen(page, key);
        await page.screenshot({ path: file });
        const p = await page.evaluate(probe);
        report.push({ clubhouse, key, size: `${w}x${h}`, file, ...p });
        console.log(`ok ${clubhouse} ${key} ${w}x${h} tiles=${p.tiles.length}`);
    }catch(error){
        report.push({ clubhouse, key, size: `${w}x${h}`, error: String(error.message || error).slice(0, 300) });
        console.log(`FAIL ${clubhouse} ${key} ${w}x${h}: ${String(error.message || error).split("\n")[0]}`);
        try{ await page.screenshot({ path: file }); }catch(_e){}
    }finally{ await context.close(); }
}

(async () => {
    const keys = process.argv.slice(2).length ? process.argv.slice(2) : ORDER;
    for(const c of CLUBHOUSES) fs.mkdirSync(path.join(OUT, c), { recursive: true });
    const browser = await chromium.launch({ headless: true, ...await resolveChromiumRuntime() });
    const jobs = []; for(const clubhouse of CLUBHOUSES) for(const key of keys) for(const size of SIZES) jobs.push([clubhouse, size, key]);
    const report = []; let next = 0;
    await Promise.all(Array.from({ length: WORKERS }, async () => { while(next < jobs.length){ const [c, s, k] = jobs[next++]; await shoot(browser, c, s, k, report); } }));
    await browser.close();
    fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
    console.log(`done ${report.length} shots, ${report.filter(r => r.error).length} failed -> ${OUT}`);
})();

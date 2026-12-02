// Phoenix r100 premium-only (Nik 2026-11-25: "the game must never be able to load the old low-quality versions again"), lead
// brief 2026-11-30: a phone on one release that updates must never keep a picture re-cut under the same name. Each release's
// image cache is new (career-mode-showdown-v10-images-<RUNTIME_REVISION>), but a miss used to be fetched with the page's own
// cache mode, so the copy the browser's HTTP cache still held from the old release (GitHub Pages: max-age=600) was stored
// cache-first for the whole new release.
// This runs the real game and the real service worker from a server that behaves like Pages (Cache-Control max-age=600, an
// ETag per file, 304 on If-None-Match). Release A shows Home with the OLD bytes of a Home room; the server then deploys
// release B (every runtime revision string bumped, as the version bump does) with NEW bytes under the same name; the phone
// takes the update and reloads. Release B must show the NEW bytes, keep them in its own image cache, and still open Home
// offline from that cache. It also counts the conditional requests (304) release B's first boot costs.
// R100_SW_STAGE=edge (Verify, 2026-11-30): a CDN edge still holds the OLD bytes for the plain URL after the deploy, and only a
// URL it has not seen (this release's ?v=) reaches the NEW file. "no-cache" alone revalidates against that edge and gets the
// old room back; the worker must ask for this release's own URL.
// Usage: node tests/browser/r100-sw-no-stale-rooms-audit.cjs   (CMS_CHROMIUM_PATH; R100_SW_ROOM=<path> picks the room;
// R100_SW_STAGE=browser|edge, default browser)
"use strict";
process.env.CMS_CHROMIUM_MULTI_CONTEXT = process.env.CMS_CHROMIUM_MULTI_CONTEXT || "1";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const { resolveChromiumRuntime } = require("../support/chromium-runtime.cjs");

const ROOT = path.resolve(__dirname, "../..");
const SW = fs.readFileSync(path.join(ROOT, "service-worker.js"), "utf8");
const REV_A = /const RUNTIME_REVISION = "([^"]+)";/.exec(SW)[1], PREV_A = /const PREVIOUS_RUNTIME_REVISION = "([^"]*)";/.exec(SW)[1];
const REV_B = "9.9.9-r999";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg", ".wav": "audio/wav", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const TEXT = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest"]);
const sha = buf => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);

// The room under test: the Wooden Home room Home draws at this size (found from release A's own requests), unless named.
const ROOM_HINT = process.env.R100_SW_ROOM || "";
// R100_SW_VIEW=393x660 runs it as an upright phone (default: a 1366x768 laptop).
const [VIEW_W, VIEW_H] = (process.env.R100_SW_VIEW || "1366x768").split("x").map(Number), PHONE = VIEW_W < 700;
const VIEW = { viewport: { width: VIEW_W, height: VIEW_H }, isMobile: PHONE, hasTouch: PHONE };
const STAGE = process.env.R100_SW_STAGE === "edge" ? "edge" : "browser";
const state = { release: "A", room: "", old: null, fresh: null, log: [] };
function body(rel, versioned){
    const file = path.join(ROOT, rel);
    if(!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
    let buf = fs.readFileSync(file);
    const ext = path.extname(rel).toLowerCase();
    if(rel === state.room){
        if(state.release === "A") return state.old;
        // The edge stage: the plain URL still answers with the previous release's bytes (and their ETag); ?v= reaches the new file.
        return STAGE === "edge" && !versioned ? state.old : state.fresh;
    }
    if(state.release === "B" && TEXT.has(ext)){
        // The version bump: this release's revision everywhere, the old one as the previous.
        let text = buf.toString("utf8");
        text = text.split(REV_A).join("\u0000REV_B\u0000");
        if(PREV_A) text = text.split(PREV_A).join(REV_A);
        text = text.split("\u0000REV_B\u0000").join(REV_B);
        buf = Buffer.from(text, "utf8");
    }
    return buf;
}
const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x"), rel = decodeURIComponent(url.pathname.replace(/^\/+/, "")) || "index.html";
    const versioned = url.searchParams.has("v"), buf = body(rel.endsWith("/") ? rel + "index.html" : rel, versioned);
    if(!buf){ res.writeHead(404); res.end(); state.log.push({ release: state.release, rel, status: 404 }); return; }
    const etag = `"${sha(buf)}"`, ext = path.extname(rel).toLowerCase();
    // As GitHub Pages: every file max-age=600 with an ETag. The worker script itself is fetched with updateViaCache "imports"
    // by default (the browser revalidates it), as on Pages.
    const headers = { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "max-age=600", "ETag": etag, "Last-Modified": "Mon, 30 Nov 2026 00:00:00 GMT" };
    if(req.headers["if-none-match"] === etag){ res.writeHead(304, headers); res.end(); state.log.push({ release: state.release, rel, versioned, status: 304, bytes: 0 }); return; }
    res.writeHead(200, { ...headers, "Content-Length": buf.length }); res.end(buf); state.log.push({ release: state.release, rel, versioned, status: 200, bytes: buf.length, conditional: Boolean(req.headers["if-none-match"]) });
});

// The app's own update path may reload the page under a step (its auto-update on Home): a step that lost its page is run again.
async function steady(page, step){
    for(let i = 0; ; i++){
        try{ return await step(); }
        catch(error){ if(i >= 4 || !/destroyed|navigation|Target closed|frame was detached/i.test(String(error && error.message || error))) throw error; await page.waitForLoadState("domcontentloaded").catch(() => {}); }
    }
}
async function homeUp(page){
    await page.locator("#loadingScreen").waitFor({ state: "hidden", timeout: 60000 });
    await page.waitForFunction(() => window.getActiveScreenName?.() === "mainMenu", null, { timeout: 30000 });
}
async function controlled(page, rev){
    await page.waitForFunction(async r => { const reg = await navigator.serviceWorker.getRegistration(); if(!reg || !reg.active || !navigator.serviceWorker.controller) return false; const c = new MessageChannel(); const out = await new Promise(ok => { c.port1.onmessage = e => ok(e.data); reg.active.postMessage({ type: "CMS_GET_CACHE_STATUS" }, [c.port2]); setTimeout(() => ok(null), 3000); }); return out && out.revision === r && out.current && out.current.ok === true; }, rev, { timeout: 180000, polling: 1000 });
}
async function cachedRoom(page, rev){
    return page.evaluate(async ({ rev, room }) => { const c = await caches.open(`career-mode-showdown-v10-images-${rev}`); const r = await c.match(new URL(room, location.href).href); if(!r) return null; const b = new Uint8Array(await r.arrayBuffer()); const d = await crypto.subtle.digest("SHA-256", b); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 16); }, { rev, room: state.room });
}
async function shownRoom(page){
    // What the page itself gets for the room now (an <img> load through the worker, as Home's CSS does).
    return page.evaluate(async room => { const r = await fetch(room); const b = new Uint8Array(await r.arrayBuffer()); const d = await crypto.subtle.digest("SHA-256", b); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 16); }, state.room);
}

(async () => {
    await new Promise(ok => server.listen(0, "127.0.0.1", ok));
    const base = `http://127.0.0.1:${server.address().port}/`;
    const runtime = await resolveChromiumRuntime();
    const browser = await chromium.launch({ executablePath: runtime.executablePath, headless: true, args: runtime.args });
    const failures = [];
    try{
        // Which Home room Home draws at this size: a throwaway look first (its own browser cache), so the real phone below sees
        // only the old bytes during release A.
        state.release = "A";
        {
            const look = await browser.newContext({ ...VIEW, serviceWorkers: "block" }), p = await look.newPage();
            await p.goto(base, { waitUntil: "domcontentloaded" });await homeUp(p);await look.close();
        }
        const homeRooms = [...new Set(state.log.filter(e => /^visual-assets\/v10_1\/plates-hc\/ENV_HOME_[A-Z0-9_]+\.webp$/.test(e.rel)).map(e => e.rel))];
        state.room = ROOM_HINT || homeRooms[0] || "";
        assert.ok(state.room, `Home drew a Wooden Home room (${homeRooms.join(", ") || "none seen"})`);
        // OLD bytes = another clubhouse's Home room under the same name (a re-cut), NEW bytes = today's file.
        state.fresh = fs.readFileSync(path.join(ROOT, state.room));
        state.old = fs.readFileSync(path.join(ROOT, state.room.replace("plates-hc/", "plates-hc/black/")));
        assert.notEqual(sha(state.old), sha(state.fresh), "the old and new rooms differ");
        state.log.length = 0;
        const context = await browser.newContext({ ...VIEW, serviceWorkers: "allow" });
        const page = await context.newPage();
        // Release A, first visit (its worker installs).
        await page.goto(base, { waitUntil: "domcontentloaded" });
        await steady(page, () => homeUp(page));
        // Release A again, now under its worker: Home draws the OLD room, which the browser's HTTP cache keeps (max-age=600).
        await steady(page, () => controlled(page, REV_A));
        state.log.length = 0;
        await page.reload({ waitUntil: "domcontentloaded" });await steady(page, () => homeUp(page));
        assert.equal(await steady(page, () => shownRoom(page)), sha(state.old), "release A shows the old room");
        assert.equal(await steady(page, () => cachedRoom(page, REV_A)), sha(state.old), "release A keeps the old room in its image cache");
        // Release B is deployed: same name, new bytes. The phone takes the update (the app's own auto-update or the same message).
        state.release = "B";state.log.length = 0;
        await steady(page, () => page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); }));
        // Release B's worker has installed (waiting), or the app's own auto-update has already put it in charge.
        const revisionOf = which => page.evaluate(async which => { const reg = await navigator.serviceWorker.getRegistration(); const w = reg && reg[which]; if(!w) return ""; const c = new MessageChannel(); return new Promise(ok => { c.port1.onmessage = e => ok(e.data && e.data.revision || ""); w.postMessage({ type: "CMS_GET_CACHE_STATUS" }, [c.port2]); setTimeout(() => ok(""), 3000); }); }, which);
        for(let i = 0; i < 360; i++){ const [waiting, active] = await steady(page, async () => [await revisionOf("waiting"), await revisionOf("active")]); if(waiting === REV_B || active === REV_B) break; await page.waitForTimeout(500); }
        state.log.length = 0;  // from the activation on: release B's first boot
        await steady(page, () => page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); if(!reg.waiting) return; const c = new MessageChannel(); await new Promise(ok => { c.port1.onmessage = ok; reg.waiting.postMessage({ type: "CMS_ACTIVATE_UPDATE" }, [c.port2]); setTimeout(ok, 15000); }); })).catch(() => {});
        await steady(page, () => page.waitForFunction(async r => { const reg = await navigator.serviceWorker.getRegistration(); return Boolean(reg && reg.active && !reg.waiting); }, REV_B, { timeout: 60000, polling: 500 }));
        // r101 H3-01/H3-02 (#1692): a page taken over by a worker it did not ask for reloads itself at its next safe Home moment
        // (1.2 s), so that reload can abort this navigation. Then the page is already on its way to release B: wait for it and
        // open Home once more. Every check below still runs on release B.
        try { await page.goto(base, { waitUntil: "domcontentloaded" }); }
        catch(error){
          if(!/ERR_ABORTED/.test(String(error && error.message))) throw error;
          await page.waitForLoadState("domcontentloaded").catch(() => {});
          await page.goto(base, { waitUntil: "domcontentloaded" });
        }
        await steady(page, () => controlled(page, REV_B));
        await steady(page, () => homeUp(page));
        await page.waitForTimeout(2500);
        const bootLog = state.log.slice();
        const shown = await steady(page, () => shownRoom(page)), kept = await steady(page, () => cachedRoom(page, REV_B));
        console.log(JSON.stringify({ stage: STAGE, room: state.room, old: sha(state.old), fresh: sha(state.fresh), shown, kept }));
        if(shown !== sha(state.fresh)) failures.push(`after the update the page shows the ${shown === sha(state.old) ? "OLD" : "unknown"} room (${shown})`);
        if(kept !== sha(state.fresh)) failures.push(`release B's image cache holds the ${kept === sha(state.old) ? "OLD" : kept ? "unknown" : "no"} room (${kept})`);
        // The cost of release B's first boot: conditional requests for pictures the browser already had.
        const images = bootLog.filter(e => /\.(webp|png|jpe?g|avif|svg|ogg|wav|glb)$/.test(e.rel));
        const cost = { requests: bootLog.length, imageRequests: images.length, image304: images.filter(e => e.status === 304).length, image200: images.filter(e => e.status === 200).length, image200Conditional: images.filter(e => e.status === 200 && e.conditional).length, imageVersioned: images.filter(e => e.versioned).length, imageBytes: images.reduce((n, e) => n + (e.bytes || 0), 0), all304: bootLog.filter(e => e.status === 304).length };
        console.log(JSON.stringify({ stage: STAGE, view: `${VIEW_W}x${VIEW_H}`, firstBootOfNewRelease: cost }));
        if(process.env.R100_SW_LOG) for(const e of images) console.log(`  ${e.status}${e.conditional ? " (conditional)" : ""}${e.versioned ? " ?v=" : ""} ${e.bytes || 0} B ${e.rel}`);
        if(!images.some(e => e.rel === state.room && e.status === 200)) failures.push("the re-cut room's new bytes never came from the server on release B's first boot");
        // Offline with the cache warm: Home opens from release B's caches and the room is still the new one.
        await context.setOffline(true);
        await page.reload({ waitUntil: "domcontentloaded" });await steady(page, () => homeUp(page));
        const offline = await steady(page, () => shownRoom(page)).catch(() => "unavailable");
        if(offline !== sha(state.fresh)) failures.push(`offline Home shows ${offline}, not the new room`);
        await context.setOffline(false);
        await context.close();
    }finally{ await browser.close(); server.close(); }
    if(failures.length){ console.error("FAIL " + failures.join("\n")); process.exitCode = 1; }
    else console.log(`PASS r100 no stale rooms (${STAGE} stage): after an update the new release shows and keeps the re-cut room (never the HTTP-cached old one), and still opens Home offline from its cache.`);
})().catch(error => { console.error(error); process.exitCode = 1; try{ server.close(); }catch(_e){} });

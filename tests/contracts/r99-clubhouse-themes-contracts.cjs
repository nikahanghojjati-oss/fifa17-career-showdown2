#!/usr/bin/env node
"use strict";
// R99-01 clubhouse themes (Nik 2026-11-23): "3 club house themes: current one, silver one and black metallic one" (23:21 UTC: a fourth,
// Premium Matte Black; Metal Black renamed Metallic Black; 2026-11-25 renamed Black Steel and Graphite), switched in Settings, keeping every element of every screen including the heroes. The pick lives on this device only (localStorage).
// A theme draws each room plate from plates-hc/<theme>/ (the premium painting of the room, Daniel and Nik held out by a mask,
// tools/clubhouse-themes/paint.py, listed in PREMIUM_FILES.json) and the panel marble from css/r78-marble-tile-<theme>.webp; index.html sets it before anything
// loads. The browser half (every screen draws and downloads only its themed room, desktop and phones) is
// CMS_CLUBHOUSE=silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise node tests/browser/r91-old-art-audit.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { stripComments, stripJs } = require("../support/strip-comments.cjs");
const ROOT = path.resolve(__dirname, "../..");
const read = file => fs.readFileSync(path.join(ROOT, file), "utf8");
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok ${name}`); };

// WebP width and height from the file header (VP8, VP8L, VP8X).
function webpSize(file){
  const b = fs.readFileSync(file);
  assert.equal(b.toString("ascii", 0, 4), "RIFF", `${file} is a RIFF file`);
  const kind = b.toString("ascii", 12, 16);
  if(kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if(kind === "VP8L"){ const bits = b.readUInt32LE(21); return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)]; }
  if(kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error(`${file}: unknown WebP chunk ${kind}`);
}

const PLATES = path.join(ROOT, "visual-assets/v10_1/plates-hc");
const plain = fs.readdirSync(PLATES).filter(f => /^(ENV|TILE)_.*\.webp$/.test(f) && !/_HC_V2/.test(f));

check("every room plate in use has a Silver, a Black Steel, a Graphite, a Ruby, an Emerald, a Lapis, a Rose Quartz, an Amethyst and a Turquoise copy of the same size", () => {
  assert.ok(plain.length >= 60, `the room plates are found (${plain.length})`);
  for(const theme of ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"]){
    const dir = path.join(PLATES, theme);
    const copies = fs.readdirSync(dir).filter(f => f.endsWith(".webp"));
    assert.deepEqual(copies.sort(), plain.slice().sort(), `plates-hc/${theme}/ holds exactly the plain rooms`);
    for(const f of plain) assert.deepEqual(webpSize(path.join(dir, f)), webpSize(path.join(PLATES, f)), `${theme}/${f} keeps the plate's size (every layout and anchor still fits)`);
  }
  // Every room a screen names (css, js, Team V kits) is one of them, so a theme never asks for a missing picture.
  const named = new Set();
  const walk = dir => { for(const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })){ const rel = `${dir}/${e.name}`; if(e.isDirectory()) walk(rel); else if(/\.(css|js|html)$/.test(e.name)) for(const m of read(rel).matchAll(/plates-hc\/((?:ENV|TILE)_[A-Z0-9_]+\.webp)/g)) named.add(m[1]); } };
  ["css", "js", "visual-assets/v10_1"].forEach(walk);
  for(const f of named) assert.ok(plain.includes(f), `${f} (named by a screen) has themed copies`);
  for(const theme of ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"]){
    assert.ok(fs.existsSync(path.join(ROOT, `css/r78-marble-tile-${theme}.webp`)), `the ${theme} panel marble is there`);
    assert.deepEqual(webpSize(path.join(ROOT, `css/r78-marble-tile-${theme}.webp`)), webpSize(path.join(ROOT, "css/r78-marble-tile.webp")), `the ${theme} marble tiles like the Wooden one`);
  }
  assert.ok(!fs.existsSync(path.join(ROOT, "css/r78-marble-tile-metal.webp")), "the old shared metal marble is gone, so no clubhouse can draw it");
});

const html = read("index.html");
const start = html.indexOf("R99-01 clubhouse themes");
const scriptOpen = html.lastIndexOf("<script>", start), scriptClose = html.indexOf("</script>", start);
const code = html.slice(scriptOpen + 8, scriptClose);
const BASE = JSON.parse((code.match(/BASE=(\{[^}]*\})/) || [])[1].replace(/(\w+):/g, '"$1":'));

check("index.html sets the theme before any sheet or picture is asked for, from this device only", () => {
  assert.ok(scriptOpen > 0 && start > scriptOpen, "the theme script is inline in index.html");
  assert.ok(scriptClose < html.indexOf("<link"), "it runs before the first preload and before css/app.css");
  assert.match(code, /localStorage\.getItem\(K\)/, "the pick is read from this device");
  assert.match(code, /K="cmsClubhouseTheme"/, "one key");
  const bare = stripJs(code);
  for(const banned of [/firestore/i, /fetch\(/, /XMLHttpRequest/, /sessionStorage/, /opacity|[^A-Za-z]filter:|backdrop/]) assert.doesNotMatch(bare, banned, `the theme script has no ${banned}`);
  assert.doesNotMatch(code, /visual-assets\/v10_1/, "the start-up shell still names nothing in visual-assets/v10_1");
  const refs = [...html.matchAll(/(?:src|href)="((?:js|css|data)\/[^"?#]+)/g)].map(m => m[1]);
  assert.deepEqual(refs, ["css/app.css", "js/storage.js", "js/showdown.js", "js/scoring.js", "js/screens.js", "js/menuExperience.js", "js/optionalModules.js", "js/app.js"], "no start-up file added (the start-up budget is unchanged)");
  const style = html.slice(html.indexOf("\n<style>") + 8, html.indexOf("</style>"));
  for(const line of style.split("\n").filter(l => l.includes("{"))) assert.match(line, /^(?:@media [^{]+\{)?html\[data-clubhouse="(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)"\]/, "the inline style only touches the Silver, Black Steel, Graphite, Ruby, Emerald, Rose Quartz and Turquoise clubhouses (Wooden stays as it is)");
  // the loading room: drawn from assets/loading/<theme>/ at every size the Wooden one comes in, its files there, never in the shell
  for(const t of ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"]) for(const f of ["ENV_LOADING_PLATE_HC_1X", "ENV_LOADING_PLATE_HC_2X", "ENV_LOADING_PHONE_HC_590W", "ENV_LOADING_PHONE_HC"]){
    assert.ok(style.includes(`url("assets/loading/${t}/${f}.webp")`), `${t} ${f} drawn`);
    assert.ok(fs.existsSync(path.join(ROOT, "assets/loading", t, f + ".webp")), `${t} ${f} exists`);
  }
  assert.deepEqual(Object.keys(BASE), ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"], "a ground colour for every clubhouse");
  for(const v of Object.values(BASE)) assert.match(v, /^#[0-9a-f]{6}$/);
  assert.match(code, /function pre\(\)\{if\(!cur/, "the themed loading room is preloaded only in a theme");
  assert.match(code, /function hold\(n\)/, "a screen's own sheet waits unapplied until it is rewritten");
  assert.doesNotMatch(style, /opacity|backdrop|rgba\(0,\s*0,\s*0,\s*\.[4-9]\)\s*!important;?\s*background/, "no dimming");
});

// A small DOM, enough to run the inline script and read what it changes.
function runtime(saved){
  const store = new Map(saved ? [["cmsClubhouseTheme", saved]] : []);
  class Node {}
  Object.defineProperty(Node.prototype, "textContent", { configurable: true, enumerable: true, get(){ return this._text || ""; }, set(v){ this._text = v; } });
  class Element extends Node { constructor(tag){ super(); this.tagName = tag; this.attrs = {}; this.nodeType = 1; } getAttribute(k){ return k in this.attrs ? this.attrs[k] : null; } setAttribute(k, v){ this.attrs[k] = String(v); } removeAttribute(k){ delete this.attrs[k]; } querySelectorAll(){ return []; } insertAdjacentHTML(_w, v){ this._html = v; } }
  Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, enumerable: true, get(){ return this._html || ""; }, set(v){ this._html = v; } });
  class HTMLStyleElement extends Element {}
  class HTMLImageElement extends Element {}
  Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, enumerable: true, get(){ return this.getAttribute("src"); }, set(v){ this.setAttribute("src", v); } });
  Object.defineProperty(HTMLImageElement.prototype, "srcset", { configurable: true, enumerable: true, get(){ return this.getAttribute("srcset"); }, set(v){ this.setAttribute("srcset", v); } });
  class CSSStyleDeclaration { setProperty(k, v){ this[k] = v; } }
  class HTMLSourceElement extends Element {}
  Object.defineProperty(HTMLSourceElement.prototype, "srcset", { configurable: true, enumerable: true, get(){ return this.getAttribute("srcset"); }, set(v){ this.setAttribute("srcset", v); } });
  const docEl = new Element("HTML");
  const listeners = [];
  let observers = 0;
  const rule = { style: Object.assign(["background-image"], { cssText: "background-image: url(\"../visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_1X.webp\");", _v: { "background-image": "url(\"../visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_1X.webp\")" }, getPropertyValue(p){ return this._v[p] || ""; }, getPropertyPriority(){ return ""; }, setProperty(p, v){ this._v[p] = v; this.cssText = `${p}: ${v};`; } }) };
  // a room with a warm colour round it (Final Winner's #1d1a16), and a marble panel with one (not a room: its colour stays)
  const decl = (props, v) => ({ style: Object.assign(props, { _v: v, get cssText(){ return Object.entries(this._v).map(([k, x]) => `${k}: ${x};`).join(" "); }, getPropertyValue(p){ return this._v[p] || ""; }, getPropertyPriority(p){ return p === "background-color" ? "important" : ""; }, setProperty(p, x, prio){ this._v[p] = x; this._prio = prio; } }) });
  const framed = decl(["background-color", "background-image"], { "background-color": "rgb(29, 26, 22)", "background-image": "url(\"../visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp\")" });
  const panel = decl(["background-color", "background-image"], { "background-color": "rgb(40, 33, 24)", "background-image": "url(\"r78-marble-tile.webp\")" });
  const pack = decl(["background-color", "background-image"], { "background-color": "rgb(13, 11, 9)", "background-image": "url(\"../visual-assets/v10_1/plates-hc/PACK_CLUB_HC_V1_1X.webp\")" });
  const document = { documentElement: docEl, styleSheets: [{ cssRules: [rule, framed, panel, pack] }], addEventListener(type, fn, capture){ listeners.push({ type, fn, capture }); } };
  const window = { document, Node, Element, HTMLStyleElement, HTMLImageElement, HTMLSourceElement, CSSStyleDeclaration,
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    MutationObserver: class { constructor(){ observers++; } observe(){} disconnect(){} } };
  const innerHTMLBefore = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  window.window = window; vm.runInNewContext(code, window);
  return { window, document, docEl, store, rule, framed, panel, pack, listeners, observers: () => observers, Element, HTMLImageElement, CSSStyleDeclaration, innerHTMLBefore };
}

check("the current clubhouse runs nothing: no attribute, no observer, no DOM hook", () => {
  const r = runtime(null);
  assert.equal(r.window.cmsClubhouse.theme(), "current");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), null);
  assert.equal(r.observers(), 0, "no observer");
  assert.equal(Object.getOwnPropertyDescriptor(r.Element.prototype, "innerHTML").set, r.innerHTMLBefore.set, "innerHTML untouched");
  const u = "url(visual-assets/v10_1/plates-hc/ENV_HOME_PLATE_HC_V3_1X.webp)";
  assert.equal(r.window.cmsClubhouse.fix(u), u);
  assert.equal(runtime("purple").window.cmsClubhouse.theme(), "current", "an unknown saved value is the current clubhouse");
});

// Nik 2026-11-25: "the game never accidentally load a, those low quality versions again". Every file in a premium clubhouse
// folder is a premium painting's output, listed with its hash in tools/clubhouse-themes/PREMIUM_FILES.json (manifest.py).
check("every Platinum, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst and Turquoise room file is a listed premium painting, unchanged", () => {
  const crypto = require("node:crypto");
  const sha = rel => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
  const man = JSON.parse(read("tools/clubhouse-themes/PREMIUM_FILES.json"));
  const LOOK = { silver: "SILVER", black: "BLACK", matte: "MATTE", ruby: "RUBY", emerald: "EMERALD", lapis: "LAPIS", rosequartz: "ROSEQUARTZ", amethyst: "AMETHYST", viola: "VIOLA", turquoise: "TURQUOISE" };
  const found = [];
  for(const theme of Object.keys(LOOK))
    for(const dir of [`visual-assets/v10_1/plates-hc/${theme}`, `assets/loading/${theme}`])
      for(const f of fs.readdirSync(path.join(ROOT, dir))) found.push(`${dir}/${f}`);
  for(const f of fs.readdirSync(path.join(ROOT, "css"))) if(/^r78-marble-tile-.+\.webp$/.test(f)) found.push(`css/${f}`); // the panel marble
  assert.ok(found.length >= 190, `the premium folders are found (${found.length})`);
  assert.deepEqual(found.slice().sort(), Object.keys(man.files).sort(), "the premium folders hold exactly the listed premium files, nothing older or extra");
  for(const [rel, e] of Object.entries(man.files)){
    assert.equal(sha(rel), e.sha256, `${rel} is the premium file that was painted (re-run paint.py, pin.py, manifest.py)`);
    const theme = rel.startsWith("css/") ? rel.match(/tile-(\w+)\.webp$/)[1] : rel.split("/").slice(-2)[0];
    assert.ok(path.basename(e.painting).includes(`_${LOOK[theme]}_`), `${rel} comes from a ${LOOK[theme]} painting (${e.painting})`);
    assert.ok(e.painting in man.paintings, `${e.painting} is listed`);
  }
  for(const [rel, h] of Object.entries(man.paintings)){
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} (a premium painting) is in the repo`);
    assert.equal(sha(rel), h, `${rel} is the approved painting`);
  }
});

check("Silver, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst and Turquoise draw the themed rooms and their own panel marble, and switching back restores the plain rooms", () => {
  const r = runtime("silver"), api = r.window.cmsClubhouse;
  assert.equal(api.theme(), "silver");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "silver");
  assert.equal(r.observers(), 1);
  assert.ok(r.listeners.some(l => l.type === "load" && l.capture === true), "sheets are rewritten in the capture phase of their load, before their own handlers");
  const plate = "image-set(url('visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V4_1920.webp') 1.25x)";
  assert.equal(api.fix(plate), "image-set(url('visual-assets/v10_1/plates-hc/silver/ENV_BOX_PLATE_HC_V4_1920.webp') 1.25x)");
  assert.equal(api.fix('url("r78-marble-tile.webp")'), 'url("r78-marble-tile-silver.webp")');
  const pack = "url(visual-assets/v10_1/plates-hc/PACK_CLUB_HC_V1_1X.webp)";
  assert.equal(api.fix(pack), pack, "the club pack is not a room");
  // markup and pictures are themed as they are set (before the picture starts to load)
  const host = new r.Element("DIV"); host.innerHTML = '<img src="visual-assets/v10_1/plates-hc/ENV_ARCHIVE_PHONE_HC_V3.webp">';
  assert.match(host.innerHTML, /plates-hc\/silver\/ENV_ARCHIVE_PHONE_HC_V3/);
  const img = new r.HTMLImageElement("IMG"); img.srcset = "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PHONE_HC_V3_590W.webp";
  assert.match(img.getAttribute("srcset"), /plates-hc\/silver\/ENV_TUNNEL_PHONE_HC_V3_590W/);
  const src = new r.Element("SOURCE"); src.setAttribute("srcset", "visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1X.webp"); src.setAttribute("class", "plates-hc/ENV_X");
  assert.match(src.getAttribute("srcset"), /plates-hc\/silver\//); assert.equal(src.getAttribute("class"), "plates-hc/ENV_X", "only src and srcset are touched");
  // a room set through style.setProperty (the Touchline Gazette's --tgz-plate-desktop) is themed too
  const decl = new r.CSSStyleDeclaration(); decl.setProperty("--tgz-plate-phone", 'url("https://x/visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V3.webp")');
  assert.match(decl["--tgz-plate-phone"], /plates-hc\/silver\/ENV_BOARD_PHONE_HC_V3\.webp/);
  // switching: Black Steel, then the current clubhouse; the pick is saved on this device
  assert.equal(api.set("black"), "black"); assert.equal(r.store.get("cmsClubhouseTheme"), "black");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/black\/ENV_HOME_PLATE_HC_V3_1X/, "a loaded sheet follows the switch");
  // the colour round a room follows the clubhouse (no brown bars beside a silver or black room), with its own priority
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.black); assert.equal(r.framed.style._prio, "important");
  assert.match(r.framed.style.getPropertyValue("background-image"), /plates-hc\/black\/ENV_BOARD/);
  assert.equal(r.panel.style.getPropertyValue("background-color"), "rgb(40, 33, 24)", "a marble panel keeps its colour");
  assert.equal(r.pack.style.getPropertyValue("background-color"), "rgb(13, 11, 9)", "a club pack is not a room: its colour stays");
  assert.equal(api.set("silver"), "silver"); assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.silver);
  assert.equal(api.set("matte"), "matte"); assert.equal(r.store.get("cmsClubhouseTheme"), "matte");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "matte");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/matte\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.matte);
  assert.equal(api.fix('url("r78-marble-tile.webp")'), 'url("r78-marble-tile-matte.webp")');
  assert.equal(api.fix('url("r78-marble-tile-silver.webp")'), 'url("r78-marble-tile-matte.webp")', "a sheet themed earlier follows the switch");
  assert.equal(api.set("black"), "black");
  assert.equal(api.fix('url("r78-marble-tile-matte.webp")'), 'url("r78-marble-tile-black.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/matte/")), plate.replace("plates-hc/", "plates-hc/black/"));
  // Ruby (P3, Nik's name 2026-11-25): its own painted rooms, its oxblood marble and its own ground colour
  assert.equal(api.set("ruby"), "ruby"); assert.equal(r.store.get("cmsClubhouseTheme"), "ruby");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "ruby");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/ruby\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.ruby);
  assert.equal(api.fix('url("r78-marble-tile-black.webp")'), 'url("r78-marble-tile-ruby.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/black/")), plate.replace("plates-hc/", "plates-hc/ruby/"));
  assert.equal(api.fix("assets/loading/matte/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/ruby/ENV_LOADING_PLATE_HC_1X.webp");
  // Emerald (P3, 2026-11-26): its own painted rooms, its malachite marble and its own ground colour
  assert.equal(api.set("emerald"), "emerald"); assert.equal(r.store.get("cmsClubhouseTheme"), "emerald");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "emerald");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/emerald\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.emerald);
  assert.equal(api.fix('url("r78-marble-tile-ruby.webp")'), 'url("r78-marble-tile-emerald.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/ruby/")), plate.replace("plates-hc/", "plates-hc/emerald/"));
  assert.equal(api.fix("assets/loading/ruby/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/emerald/ENV_LOADING_PLATE_HC_1X.webp");
  // Lapis (P3, 2026-11-26): its own painted rooms, its lapis lazuli marble and its own ground colour
  assert.equal(api.set("lapis"), "lapis"); assert.equal(r.store.get("cmsClubhouseTheme"), "lapis");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "lapis");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/lapis\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.lapis);
  assert.equal(api.fix('url("r78-marble-tile-emerald.webp")'), 'url("r78-marble-tile-lapis.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/emerald/")), plate.replace("plates-hc/", "plates-hc/lapis/"));
  assert.equal(api.fix("assets/loading/emerald/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/lapis/ENV_LOADING_PLATE_HC_1X.webp");
  // Rose Quartz (P3, 2026-11-27): its own painted rooms, its rose quartz marble and its own plum ground colour
  assert.equal(api.set("rosequartz"), "rosequartz"); assert.equal(r.store.get("cmsClubhouseTheme"), "rosequartz");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "rosequartz");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/rosequartz\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.rosequartz);
  assert.equal(api.fix('url("r78-marble-tile-lapis.webp")'), 'url("r78-marble-tile-rosequartz.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/lapis/")), plate.replace("plates-hc/", "plates-hc/rosequartz/"));
  assert.equal(api.fix("assets/loading/lapis/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/rosequartz/ENV_LOADING_PLATE_HC_1X.webp");
  // Amethyst (P3, 2026-11-29): its own painted rooms, its amethyst marble and its own deep violet ground colour
  assert.equal(api.set("amethyst"), "amethyst"); assert.equal(r.store.get("cmsClubhouseTheme"), "amethyst");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "amethyst");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/amethyst\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.amethyst);
  assert.equal(api.fix('url("r78-marble-tile-rosequartz.webp")'), 'url("r78-marble-tile-amethyst.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/rosequartz/")), plate.replace("plates-hc/", "plates-hc/amethyst/"));
  assert.equal(api.fix("assets/loading/rosequartz/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/amethyst/ENV_LOADING_PLATE_HC_1X.webp");
  // Viola (P3, 2026-11-29): its own painted rooms, its Calacatta Viola marble and its own greyed-violet ground colour
  assert.equal(api.set("viola"), "viola"); assert.equal(r.store.get("cmsClubhouseTheme"), "viola");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "viola");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/viola\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.viola);
  assert.equal(api.fix('url("r78-marble-tile-amethyst.webp")'), 'url("r78-marble-tile-viola.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/amethyst/")), plate.replace("plates-hc/", "plates-hc/viola/"));
  assert.equal(api.fix("assets/loading/amethyst/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/viola/ENV_LOADING_PLATE_HC_1X.webp");
  // Turquoise (P3, 2026-11-28): its own painted rooms, its turquoise marble and its own deep teal ground colour
  assert.equal(api.set("turquoise"), "turquoise"); assert.equal(r.store.get("cmsClubhouseTheme"), "turquoise");
  assert.equal(r.docEl.getAttribute("data-clubhouse"), "turquoise");
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/turquoise\/ENV_HOME_PLATE_HC_V3_1X/);
  assert.equal(r.framed.style.getPropertyValue("background-color"), BASE.turquoise);
  assert.equal(api.fix('url("r78-marble-tile-lapis.webp")'), 'url("r78-marble-tile-turquoise.webp")');
  assert.equal(api.fix(plate.replace("plates-hc/", "plates-hc/lapis/")), plate.replace("plates-hc/", "plates-hc/turquoise/"));
  assert.equal(api.fix("assets/loading/lapis/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/turquoise/ENV_LOADING_PLATE_HC_1X.webp");
  assert.equal(api.set("current"), "current"); assert.equal(r.store.has("cmsClubhouseTheme"), false);
  assert.equal(r.docEl.getAttribute("data-clubhouse"), null);
  assert.match(r.rule.style.getPropertyValue("background-image"), /plates-hc\/ENV_HOME_PLATE_HC_V3_1X/, "back to the plain room");
  assert.equal(r.framed.style.getPropertyValue("background-color"), "rgb(29, 26, 22)", "and its own colour round it");
});

// Lead 2026-11-25 (Nik: never load what we don't show): the loading room's markup is written by script through the theme's fix(),
// so the preload scanner never sees the Wooden tunnel and a premium clubhouse downloads only its own.
check("the loading room is written in the stored clubhouse's look, so a premium clubhouse never downloads the Wooden tunnel", () => {
  const html = read("index.html");
  const outside = html.replace(/<script>[^]*?<\/script>/g, "").replace(/<!--[^]*?-->/g, "");
  assert.doesNotMatch(outside, /assets\/loading\/ENV_LOADING_/, "no loading room url sits in plain markup (the preload scanner would fetch it)");
  const writes = [...html.matchAll(/<script>(?:\(window\.cmsRoomWrite=[^`]*\)\(|cmsRoomWrite\()`([^`]*)`\);<\/script>/g)].map(m => m[1]);
  assert.equal(writes.length, 3, "the two room preloads and the two room pictures are written by script");
  assert.match(writes[0], /<link rel="preload" as="image" href="assets\/loading\/ENV_LOADING_PHONE_HC_590W[^>]*>\n<link rel="preload" as="image" href="assets\/loading\/ENV_LOADING_PLATE_HC_1X/);
  for(const w of writes.slice(1)) assert.match(w, /^<picture>\n[^]*<img class="startupRoom"[^]*<\/picture>$/);
  assert.match(html, /window\.cmsRoomWrite=function\(h\)\{var c=window\.cmsClubhouse;document\.write\(c&&c\.fix\?c\.fix\(h\):h\);\}/, "Wooden (or no theme script) writes the markup unchanged");
  const r = runtime("matte"), api = r.window.cmsClubhouse;
  assert.equal(api.fix(writes[0]), writes[0].replace(/assets\/loading\/ENV_LOADING_/g, "assets/loading/matte/ENV_LOADING_"));
  assert.equal(api.fix('srcset="assets/loading/REUS_P_590W.webp"'), 'srcset="assets/loading/REUS_P_590W.webp"', "Reus is the same in every clubhouse");
  api.set("current");
  assert.equal(api.fix("assets/loading/matte/ENV_LOADING_PLATE_HC_1X.webp"), "assets/loading/ENV_LOADING_PLATE_HC_1X.webp", "switching back to Wooden puts the Wooden room back");
});

// r101 (Nik 2026-12-01): the clubhouse is the first thing in Settings, at the top. Nik, 8:41 AM Boston: a slim bar, only the
// slabs: eleven choices each in its own slab and colours, then the chosen one's name, one brief line and CHOOSE. No Home picture,
// no long text, no "each phone or laptop keeps its own" line. Choosing still only calls window.cmsClubhouse.set (this device).
check("Settings opens on a slim clubhouse bar: eleven slab choices in their own colours, then a brief line and CHOOSE, no Home picture", () => {
  const s = read("js/settings.js");
  const fn = (s.match(/function createClubhouseShowcase\(\)\{[^]*?\n\}/) || [])[0] || "";
  assert.ok(fn, "the clubhouse showcase");
  assert.doesNotMatch(s, /function createClubhouseControl\(|settingsClubhouseHintText|keeps its own pick/, "the old drop-down row and its device line are gone");
  assert.doesNotMatch(read("js/ruleBook.js"), /Each phone or laptop keeps its own/, "the Rule Book does not repeat the device line either");
  const names = [...s.slice(s.indexOf("const SETTINGS_CLUBHOUSE_THEMES"), s.indexOf("];", s.indexOf("const SETTINGS_CLUBHOUSE_THEMES"))).matchAll(/\["(\w+)", "([^"]+)", "([^"]+)"\]/g)];
  assert.deepEqual(names.map(m => [m[1], m[2]]), [["current", "Wooden Clubhouse"], ["silver", "Platinum Clubhouse"], ["black", "Black Steel Clubhouse"], ["matte", "Graphite Clubhouse"], ["ruby", "Ruby Clubhouse"], ["emerald", "Emerald Clubhouse"], ["lapis", "Lapis Clubhouse"], ["rosequartz", "Rose Quartz Clubhouse"], ["amethyst", "Amethyst Clubhouse"], ["viola", "Viola Clubhouse"], ["turquoise", "Turquoise Clubhouse"]], "Nik's names, the Wooden Clubhouse (as painted) first; key silver is the Platinum Clubhouse (HO-161)");
  for(const m of names){
    assert.ok(m[3].length > 40 && m[3].length < 100, `${m[2]} has one brief line (${m[3].length} characters)`);
    assert.doesNotMatch(m[3], /phone|laptop|device|Premium|silver/i, `${m[1]}: the line is about the room only`);
  }
  const show = s.slice(s.indexOf("const SETTINGS_CLUBHOUSE_SHOWCASE"), s.indexOf("\n};", s.indexOf("const SETTINGS_CLUBHOUSE_SHOWCASE")));
  const looks = [...show.matchAll(/\n    (\w+): \{ panel: "(#[0-9a-f]{6})", metal: "(#[0-9a-f]{6})", stone: "(#[0-9a-f]{6})" \}/g)];
  assert.deepEqual(looks.map(m => m[1]), names.map(m => m[1]), "every clubhouse has its colours, in the same order");
  assert.doesNotMatch(show, /about:/, "no long description");
  assert.equal(new Set(looks.map(m => m[2])).size, 11, "eleven different panel colours");
  // The only art is each clubhouse's own premium slab tile and room slab, read past the clubhouse rewrite (blob:), never Firestore.
  assert.doesNotMatch(s, /ENV_HOME_PLATE_HC_V3_1X|settingsClubhousePicture|scrollIntoView/, "no Home lounge picture, nothing to scroll back to");
  for(const file of ["TILE_SLAB_HC_V1_512.webp", "ENV_SLAB_HC_V1_1X.webp"]){
    assert.match(s, new RegExp(`"${file.replace(/\./g, "\\.")}"`), `${file} is shown`);
    for(const m of names){
      const rel = `visual-assets/v10_1/plates-hc/${m[1] === "current" ? "" : `${m[1]}/`}${file}`;
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} exists`);
    }
  }
  assert.match(s, /return `visual-assets\/v10_1\/plates-hc\/\$\{key === "current" \? "" : `\$\{key\}\/`\}\$\{file\}`;/, "Wooden is the plates-hc root, the others their own folder");
  assert.match(s, /URL\.createObjectURL\(blob\)/, "shown from a blob, so the clubhouse in use never swaps the picture");
  assert.doesNotMatch(fn + s.slice(s.indexOf("function loadSettingsClubhouseArt"), s.indexOf("let settingsClubhouseLooking")), /firestore|Firestore|onSnapshot|getDoc/, "no Firestore");
  // Looking is free; only CHOOSE changes the clubhouse, through the one device-only switch.
  assert.match(fn, /choice\.addEventListener\("click", \(\) => \{\n\s+settingsClubhouseLooking = key;\n\s+show\(\);/, "a choice only shows that clubhouse");
  assert.equal((fn.match(/window\.cmsClubhouse\.set\(/g) || []).length, 1, "one place changes the clubhouse");
  assert.match(fn, /const now = window\.cmsClubhouse\.set\(theme\[0\]\);/, "CHOOSE sets the clubhouse being looked at");
  assert.match(fn, /settingsClubhouseChoose", "CHOOSE"\);/, "one short CHOOSE; the name is right beside it");
  assert.match(fn, /choose\.setAttribute\("aria-label", `Choose the \$\{theme\[1\]\}`\);/, "a screen reader still hears which one");
  assert.match(fn, /panel\.append\(picker, stage\);/, "the slabs first, the chosen one's line under them");
  assert.match(fn, /"IN USE"/, "the clubhouse in use says so instead of offering CHOOSE");
  assert.match(fn, /choices\.find\(choice => choice\.dataset\.clubhouseChoice === now\)\?\.focus\?\.\(\{ preventScroll: true \}\);/, "after CHOOSE, focus stays in Settings on the chosen clubhouse");
  assert.doesNotMatch(fn, /settingsClubhouseInUse"\)\?\.focus/, "focus never goes to the IN USE tag, which cannot hold it");
  // First in Settings, and no longer inside the Showdown data card.
  assert.match(s, /fragment\.append\(\n\s+createClubhouseShowcase\(\),\n\s+createApplicationPanel\(\),/, "the showcase is the first card");
  assert.match(s, /if\(active\)\{ panel\.append\(info, actions, note\); \}else\{ panel\.append\(info, note\); \}\n    return panel;/, "the Showdown data card no longer carries it");
  const css = read("css/rulesSettingsV10.css");
  assert.match(css, /#settingsContent:not\(#cms1\):not\(#cms2\) > \.settingsPanel\.settingsClubhouseShowcase \{ grid-column:1 \/ -1 !important; grid-row:1 !important; order:-1;/, "a full-width first row in every grid layout, and first on phones too (Nik: on top)");
  for(const [media, rows] of [["(min-width: 1200px) and (min-height: 600px) and (min-aspect-ratio: 4/3) and (orientation: landscape)", 3], ["(min-width:700px) and (max-width:1199px) and (min-height:501px)", 2], ["(max-width:1199px) and (max-height:500px) and (orientation:landscape)", 4]]){
    const at = css.indexOf(`@media ${media} {\n  #settingsOverlay.v10Settings #settingsDialog #settingsContent:has(> .settingsClubhouseShowcase)`);
    assert.ok(at > 0, `${media}: the other cards move one row down`);
    assert.ok((css.slice(at, css.indexOf("\n}", at)).match(/grid-row:/g) || []).length >= rows, `${media}: every pinned card moves`);
  }
  // Nik 2026-12-01: Account is the row right under the clubhouse on desktop (tablet and phone already had it first), and the
  // cards in a row stretch so each pair lines up at the top and the bottom.
  const deskAt = css.indexOf("@media (min-width: 1200px) and (min-height: 600px) and (min-aspect-ratio: 4/3) and (orientation: landscape) {\n  #settingsOverlay.v10Settings #settingsDialog #settingsContent:has(> .settingsClubhouseShowcase)");
  const deskBlock = css.slice(deskAt, css.indexOf("\n}", deskAt));
  assert.match(deskBlock, /> :is\(\.settingsPanel--account, \.settingsConnectedAccountPanel, \.settingsPanel--data\) \{ grid-row:2 !important; \}/, "desktop: Account (with Data) is the row under the clubhouse");
  assert.match(deskBlock, /> :is\(\.settingsPanel--application, \.settingsPanel--motion\) \{ grid-row:3 !important; \}/, "desktop: Application and Motion come after Account");
  const tabAt = css.indexOf("@media (min-width:700px) and (max-width:1199px) and (min-height:501px) {\n  #settingsOverlay.v10Settings #settingsDialog #settingsContent:has(> .settingsClubhouseShowcase)");
  const tabBlock = css.slice(tabAt, css.indexOf("\n}", tabAt));
  assert.match(tabBlock, /> :is\(\.settingsConnectedAccountPanel, \.settingsPanel--motion\) \{ grid-row:2 !important; \}/, "tablet: Account is in the row under the clubhouse");
  for(const block of [deskBlock, tabBlock]) assert.match(block, /:is\(\.settingsConnectedAccountPanel, \.settingsPanel--data, \.settingsPanel--application, \.settingsPanel--motion\) \{ align-self:stretch !important; margin-top:0 !important; margin-bottom:0 !important; \}/, "the cards of a row share their top and bottom edge");
  // Short landscape keeps the Settings title in a rail at the top left: the showcase, now the first row, starts below it (Codex #1687).
  const shortAt = css.indexOf("@media (max-width:1199px) and (max-height:500px) and (orientation:landscape) {\n  #settingsOverlay.v10Settings #settingsDialog #settingsContent:has(> .settingsClubhouseShowcase)");
  const shortBlock = css.slice(shortAt, css.indexOf("\n}", shortAt));
  assert.match(shortBlock, /\.settingsPanel\.settingsClubhouseShowcase \{ margin-top:var\(--settings-touch-rail\) !important; \}/, "short landscape: the showcase clears the title rail");
  assert.match(shortBlock, /\.settingsConnectedAccountPanel \{ grid-row:2 \/ 5 !important; margin-top:0 !important; \}/, "short landscape: Account under the showcase drops the rail gap");
  // Desktop: the showcase makes the cards taller than one window, and main stays the only scroller there too (r80 short screens).
  const rs = read("js/rulesSettingsV10.js");
  const wrap = rs.slice(rs.indexOf("function settingsTouchScroller("), rs.indexOf("function mountSettings("));
  assert.doesNotMatch(wrap, /matchMedia/, "the Settings main wraps the cards at every width, not only on touch widths");
  assert.match(wrap, /main=element\("main","settingsTouchMain"\);\n\s+content\.before\(main\);main\.append\(content\);/);
  assert.match(css, /@media \(min-width:1200px\) \{\n  #settingsOverlay\.v10Settings #settingsDialog > main\.settingsTouchMain \{ position:absolute; top:34%; left:7\.6%; width:84\.8%; height:56%;[^}]*overflow-y:auto;/, "desktop main takes the card box and scrolls");
  assert.match(css, /> main\.settingsTouchMain > #settingsContent \{ position:relative !important; inset:auto !important; width:100% !important; height:auto !important; min-height:0 !important; max-height:none !important; overflow:visible !important; \}/, "the desktop card box no longer scrolls by itself");
});

// HO-161 (Nik 2026-11-24, 11:35 AM Boston): "we are going to call it platinum from now on". Only the words a player reads change:
// the key stays "silver" (localStorage, data-clubhouse, CSS hooks) and so do the *_SILVER_* files and the silver/ art folders.
check("the clubhouse with key silver is called Platinum everywhere a player reads it, never Silver", () => {
  const s = read("js/settings.js");
  const list = s.slice(s.indexOf("const SETTINGS_CLUBHOUSE_THEMES"), s.indexOf("];", s.indexOf("const SETTINGS_CLUBHOUSE_THEMES")));
  const rows = [...list.matchAll(/\["(\w+)", "([^"]+)", "([^"]+)"\]/g)];
  assert.equal(rows.length, 11, "eleven clubhouses");
  assert.deepEqual(rows.find(m => m[1] === "silver").slice(2, 3), ["Platinum Clubhouse"], "key silver is shown as the Platinum Clubhouse");
  for(const m of rows) assert.doesNotMatch(`${m[2]} ${m[3]}`, /silver/i, `${m[1]}: no Silver in its name or its line`);
  assert.match(read("js/ruleBook.js"), /Settings also picks your clubhouse: Wooden, Platinum, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola or Turquoise\./, "the Rule Book names Platinum");
  // Every file a player can read: the game, its data, its styles and the Story. Comments are not read, so they are left out.
  const files = [];
  const walk = dir => { for(const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })){
    const rel = `${dir}/${e.name}`;
    if(e.isDirectory()){ if(dir === "chronicle" && e.name === "assets") continue; walk(rel); }
    else if(/\.(?:js|html|css|json|md)$/.test(e.name)) files.push(rel);
  } };
  for(const dir of ["js", "data", "css", "chronicle"]) walk(dir);
  files.push("index.html", "app.js", "manifest.webmanifest");
  const NAME = [
    /\bSilver Clubhouse\b/i,
    /\bSilver\s*[,;]\s*(?:Metallic Black|Black Steel|Platinum|Premium Matte Black|Graphite)/,
    /\bWooden\b[^.]{0,40}?[,;]\s*Silver\b/,
    /\bpicked Silver\b/,
    /\bsit in silver\b/i,
    /\bwood, silver, black metal\b/i
  ];
  let seen = 0;
  for(const file of files){
    if(!fs.existsSync(path.join(ROOT, file))) continue;
    const text = stripComments(file, read(file));
    seen++;
    for(const re of NAME) assert.doesNotMatch(text, re, `${file} still calls the clubhouse Silver`);
  }
  assert.ok(seen > 50, `read the player-facing files (${seen})`);
  for(const file of ["chronicle/volume27-data.js", "chronicle/november.js", "chronicle/index.html", "chronicle/book.js"]) assert.match(read(file), /Platinum/, `${file}: the Story names Platinum`);
});

// r100 B7 (Verify nit on #1623): the names checks read files with their comments taken out, and a "/*" or "//" inside a string
// must never hide the code after it (the trap the listener census hit). A planted old name after such a string still fails.
check("the comment stripper keeps every string, so a /* or // inside one never hides an old clubhouse name", () => {
  const OLD = /\bMetallic Black\b/i;
  const planted = {
    "js/planted.js": 'const open = "/*";\nconst label = "Metallic Black Clubhouse";\nconst shut = "*/";\n',
    "js/planted-template.js": 'const a = `${"/*"} x`;\nconst label = `Metallic Black Clubhouse`;\nconst b = `*/`;\n',
    "js/planted-regex.js": 'const re = /[/*]/;\nconst label = "Metallic Black Clubhouse";\nconst re2 = /[*/]/;\n',
    "js/planted-url.js": 'const u = "https://example.test/";\nconst label = "Metallic Black Clubhouse";\n',
    "css/planted.css": '.a::after { content: "/*"; }\n.b::after { content: "Metallic Black Clubhouse"; }\n.c::after { content: "*/"; }\n',
    "chronicle/planted.html": '<script>const a = "/*";</script>\n<p>Metallic Black Clubhouse</p>\n<script>const b = "*/";</script>\n'
  };
  const naive = text => text.replace(/\/\*[^]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/<!--[^]*?-->/g, "");
  for(const [file, text] of Object.entries(planted)){
    assert.match(stripComments(file, text), OLD, `${file}: the planted name after a "/*" string is still read`);
    if(file !== "js/planted-url.js") assert.doesNotMatch(naive(text), OLD, `${file}: (the old regex strip hid it, which is the trap)`);
  }
  for(const [file, text] of Object.entries({
    "js/real.js": "/* Metallic Black */\n// Metallic Black\nconst x = 1; // Metallic Black\n",
    "css/real.css": "/* Metallic Black */ .a{}\n",
    "chronicle/real.html": "<!-- Metallic Black --><style>/* Metallic Black */</style><script>/* Metallic Black */</script>\n",
    "chronicle/real.md": "<!-- Metallic Black -->\n"
  })) assert.doesNotMatch(stripComments(file, text), OLD, `${file}: a real comment is still taken out`);
  assert.equal(stripJs('const s = "a/*b"; /* c */ const t = `d//e`;'), 'const s = "a/*b";   const t = `d//e`;', "strings come through byte for byte");
});

// Nik 2026-11-25 (naming card): Wooden, Platinum, Black Steel and Graphite Clubhouse. "Premium" is gone from every name a player
// reads, and so are Metallic Black and Matte Black. Keys, CSS hooks, files and folders stay (black, matte).
check("the clubhouses are Wooden, Platinum, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst and Turquoise wherever a player reads them, never Premium or Metallic/Matte Black", () => {
  const s = read("js/settings.js");
  const list = s.slice(s.indexOf("const SETTINGS_CLUBHOUSE_THEMES"), s.indexOf("];", s.indexOf("const SETTINGS_CLUBHOUSE_THEMES")));
  assert.deepEqual([...list.matchAll(/\["(\w+)", "([^"]+)"/g)].map(m => [m[1], m[2]]), [["current", "Wooden Clubhouse"], ["silver", "Platinum Clubhouse"], ["black", "Black Steel Clubhouse"], ["matte", "Graphite Clubhouse"], ["ruby", "Ruby Clubhouse"], ["emerald", "Emerald Clubhouse"], ["lapis", "Lapis Clubhouse"], ["rosequartz", "Rose Quartz Clubhouse"], ["amethyst", "Amethyst Clubhouse"], ["viola", "Viola Clubhouse"], ["turquoise", "Turquoise Clubhouse"]]);
  const files = [];
  const walk = dir => { for(const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })){
    const rel = `${dir}/${e.name}`;
    if(e.isDirectory()){ if(dir === "chronicle" && e.name === "assets") continue; walk(rel); }
    else if(/\.(?:js|html|css|json|md)$/.test(e.name)) files.push(rel);
  } };
  for(const dir of ["js", "data", "css", "chronicle"]) walk(dir);
  files.push("index.html", "app.js", "manifest.webmanifest");
  const OLD = [/\bMetallic Black\b/i, /\bMatte Black\b/i, /\bPremium (?:Matte|Clubhouse|clubhouse)/, /\bpremium clubhouses?\b/i];
  let seen = 0;
  for(const file of files){
    if(!fs.existsSync(path.join(ROOT, file))) continue;
    const text = stripComments(file, read(file));
    seen++;
    for(const re of OLD) assert.doesNotMatch(text, re, `${file}: a player reads an old clubhouse name (${re})`);
  }
  assert.ok(seen > 50, `read the player-facing files (${seen})`);
});

check("the service worker precaches each clubhouse's panel marble the panels ask for by a relative url", () => {
  const sw = read("service-worker.js");
  const list = name => (sw.match(new RegExp(`const ${name} = (?:Object\\.freeze\\(\\[|new Set\\(\\[)([^]*?)\\]\\)`)) || [])[1] || "";
  // 3.1.1 (music hotfix): the marbles were added by 3.0.0 and kept by 3.1.0, so they are in the retained 3.1.0 shell (its fixture), not in the
  // added-since-previous list; a rollback to 3.0.0 still has every one of them.
  const previous = JSON.parse(read("tests/fixtures/shell-paths/3.1.0-r101.json")).paths;
  for(const theme of ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"]) assert.ok(previous.includes(`css/r78-marble-tile-${theme}.webp`), `the retained 3.1.0 shell has the ${theme} marble`);
  for(const name of ["SHELL_PATHS", "UNVERSIONED_SHELL_ASSET_PATHS"]){
    for(const theme of ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"]) assert.match(list(name), new RegExp(`"css/r78-marble-tile-${theme}\\.webp"`), `${name} names the ${theme} marble`);
    assert.doesNotMatch(list(name), /r78-marble-tile-metal/, `${name} no longer names the old metal marble`);
  }
  assert.doesNotMatch(list("SHELL_PATHS_ADDED_SINCE_PREVIOUS"), /r78-marble-tile-metal/, "the added list never brings the old metal marble back");
  assert.match(sw, /THEMED_LOADING_PATH = \/\^assets\\\/loading\\\/\(\?:silver\|black\|matte\|ruby\|emerald\|lapis\|rosequartz\|amethyst\|viola\|turquoise\)/, "the themed loading rooms are runtime-cached");
  assert.ok(!/"assets\/loading\/(?:silver|black|matte|ruby|emerald|lapis|rosequartz|amethyst|viola|turquoise)\//.test(sw), "and never precached");
  assert.match(sw, /V10_IMAGE_PATH = \/\^visual-assets\\\/v10_1\\\/\.\+\\\./, "the themed rooms are runtime-cached like every plate");
});

// Duet P4 F-3 (Nik 2026-11-26: League Roulette hair cut off outside the Wooden clubhouse). The V4 Box room is painted empty,
// so the men's whole hair is laid back from the Wooden V4 plate through a matte against Team V's Wooden empty room
// (paint.py hair_over_empty), never through the pulled-in cut alone. Pixel proof: paint.py asserts it per file as it paints.
check("the League Roulette rooms keep the men's whole hair in every clubhouse (paint.py hair_over_empty)", () => {
  const crypto = require("node:crypto");
  const P = read("tools/clubhouse-themes/paint.py");
  const want = (P.match(/WOOD_EMPTY_V4_SHA = "([0-9a-f]{64})"/) || [])[1];
  assert.ok(want, "paint.py pins the Wooden empty V4 room");
  const empty = "tools/clubhouse-themes/paintings/ENV_BOX_PLATE_EMPTY_HC_V4_2X.webp";
  assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, empty))).digest("hex"), want, `${empty} is Team V's Wooden empty room`);
  assert.match(P, /if mask == HAIR_MASK:[^\n]*\n\s+laid, hair = hair_over_empty\(wood, src, wood\.size\)/, "the V4 Box desktop files take the hair matte");
  assert.match(P, /HAIR_MASK = "ENV_BOX_PLATE_HC_V4_1920"/);
  assert.match(P, /assert kept == 0, f"\{theme\}\/\{name\}: \{kept\} room pixels outside the men changed"/, "the room outside the men stays the painting");
  const man = JSON.parse(read("tools/clubhouse-themes/PREMIUM_FILES.json")).files;
  const themes = fs.readdirSync(path.join(ROOT, "visual-assets/v10_1/plates-hc"), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  assert.ok(themes.length >= 3);
  for(const theme of themes) for(const size of ["1920", "1X", "2X"])
    assert.ok(`visual-assets/v10_1/plates-hc/${theme}/ENV_BOX_PLATE_HC_V4_${size}.webp` in man, `${theme} ${size} League Roulette room is a listed premium file`);
});

// r100 (gallery find, Platinum Settings title; sweep of every Platinum screen on 2026-11-30): Settings and Rule Book have no room behind their text, so the
// Settings title, the Rule Book title and the Rule Book one-line summary sit straight on the bright Platinum marble, where the white room-title ink was
// unreadable (1.5:1). Platinum (key silver) alone takes a near-black ink for exactly those three: at least WCAG AA 4.5:1 against the DARKEST marble
// vein measured behind them (relative luminance 0.20 at 1920x866, 1920x1035, 1366x768, 1024x768, 820x1180, 844x390, 393x852, 360x640 and 430x932; the
// median is 0.54), no box, border or outline, and no other clubhouse gets the rule (Wooden keeps its gold, the dark clubhouses their own inks).
check("Platinum Settings and Rule Book text on the bare marble is dark ink, AA 4.5:1, no box, Platinum only", () => {
  const css = require("../support/strip-comments.cjs").stripCss(read("css/r78-marble-surfaces.css"));
  const rules = [...css.matchAll(/(html\[data-clubhouse="([a-z]+)"\][^{]*?\.(?:settingsWordmark|ruleBookWordmark|ruleBookSummary)[^{]*)\{([^}]*)\}/g)];
  assert.equal(rules.length, 1, "exactly one clubhouse rule targets the marble text");
  const [, selector, key, body] = rules[0];
  assert.equal(key, "silver", "only Platinum (internal key silver) takes it");
  for(const want of [".settingsWordmark.hc-live-title > span", ".ruleBookWordmark.hc-live-title > span", ".ruleBookSummary"])
    assert.ok(selector.includes(want), `the rule covers ${want}`);
  const hex = (body.match(/(?<![-\w])color:\s*#([0-9a-f]{6})\s*!important/i) || [])[1];
  assert.ok(hex, "the rule sets the text colour");
  assert.ok(new RegExp(`-webkit-text-fill-color:\\s*#${hex}\\s*!important`, "i").test(body), "text-fill follows the colour");
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = h => 0.2126 * lin(parseInt(h.slice(0, 2), 16)) + 0.7152 * lin(parseInt(h.slice(2, 4), 16)) + 0.0722 * lin(parseInt(h.slice(4, 6), 16));
  const DARKEST_VEIN = 0.20;
  const ratio = (DARKEST_VEIN + 0.05) / (lum(hex) + 0.05);
  assert.ok(ratio >= 4.5, `#${hex} on the darkest marble vein is ${ratio.toFixed(2)}:1, AA needs 4.5:1`);
  assert.doesNotMatch(body, /\b(border|outline|background|box-shadow)\b/i, "no box, border, outline or plate around the text");
  assert.doesNotMatch(css, /html\[data-clubhouse="(?!silver)[a-z]+"\][^{]*\.(?:settingsWordmark|ruleBookWordmark|ruleBookSummary)/, "no other clubhouse restyles that text");
  assert.match(read("tools/clubhouse-themes/finish.py"), new RegExp(`marbletext="color: #${hex} !important`), "finish.py (the generator) carries the same ink");
});

// r100 (lead, 2026-11-30): the lines that keep their white or gold ink but sit, depending on window height, on the bright marble band under the hero
// (Legacy title, Final Winner heading/winner/names/scores, Ball Game league and pack lines and RIVALRY, Squad Management header) get a soft near-black
// halo in Platinum's own ink instead of an ink swap, so they read on the bright band and on a dark room alike. Platinum only; the halo is shadow only: no
// colour change, no box, border, outline, stroke or plate, nothing for the other clubhouses. Measured in the browser (see the PR): behind the glyph strokes
// the ring of pixels within 2px of the glyph strokes drops from marble (0.3-0.6) to a median of 0.03-0.06 relative luminance, and every fill ink is at least 11:1 against the halo ink.
check("Platinum halo lines: shadow-only near-black halo, Platinum only, no box", () => {
  const css = require("../support/strip-comments.cjs").stripCss(read("css/r78-marble-surfaces.css"));
  const HALO = [".legacyWordmark.hc-live-title > span", "#finalWinnerHeading", "#outcomeHeadline", "#danielName", "#nikName", "#danielTotal", "#nikTotal",
    ".clubAssignmentEyebrow", "#clubAssignmentLeague", "#clubPackStatus", ".clubVs > span", ".clubVs > strong", "#sqStage .sqHeader > span", "#sqStage .sqHeader > .sqTitle::after"];
  const rules = [...css.matchAll(/(html\[data-clubhouse="([a-z]+)"\][^{]*?(?:\.legacyWordmark\.hc-live-title > span|\.clubAssignmentEyebrow|\.sqHeader > \.sqTitle::after)[^{]*)\{([^}]*)\}/g)];
  assert.equal(rules.length, 2, "the halo is one :is() rule plus one pseudo-element rule");
  const all = rules.map(r => r[1]).join(" ");
  for(const sel of HALO) assert.ok(all.includes(sel), `the halo covers ${sel}`);
  for(const [, , key, body] of rules){
    assert.equal(key, "silver", "only Platinum takes the halo");
    assert.match(body, /text-shadow:\s*0 0 1px #0e0f11, 0 0 2px #0e0f11, 0 0 3px #0e0f11, 0 1px 3px rgba\(14, 15, 17, \.95\), 0 0 6px rgba\(14, 15, 17, \.9\), 0 0 10px rgba\(14, 15, 17, \.75\), 0 0 16px rgba\(14, 15, 17, \.5\) !important;/, "tight plus soft layers from the Platinum ink #0e0f11");
    assert.doesNotMatch(body.replace(/text-shadow:[^;]*;/, ""), /\S/, "nothing but the shadow: no colour, box, border, outline or stroke");
  }
  assert.equal(css.split("0 0 3px #0e0f11, 0 1px 3px rgba(14, 15, 17, .95)").length - 1, 2, "the halo shadow appears in those two Platinum rules and nowhere else (no other clubhouse gets it)");
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = h => 0.2126 * lin(parseInt(h.slice(0, 2), 16)) + 0.7152 * lin(parseInt(h.slice(2, 4), 16)) + 0.0722 * lin(parseInt(h.slice(4, 6), 16));
  for(const ink of ["f1f2f3", "e9ebed", "ffd34d", "f2c45b", "f4ecd8", "e6dcc4", "d7dade"])   // the inks these lines draw in Platinum
    assert.ok((lum(ink) + 0.05) / (lum("0e0f11") + 0.05) >= 11, `#${ink} against the halo ink`);
  const fin = read("tools/clubhouse-themes/finish.py");
  for(const sel of HALO) assert.ok(fin.includes(`"${sel}"`), `finish.py (the generator) lists ${sel}`);
});

console.log(`PASS R99-01 clubhouse themes: ${passed} checks.`);

#!/usr/bin/env node
"use strict";
// r101 (Nik 2026-12-01): "the music player and all other, error screen, all other on Wooden and also on other clubhouses. Their
// slab and their background should match the clubhouse. I saw in Wooden clubhouse they still uses the old black and gold marble."
// S1  Wooden's panel marble (css/r78-marble-tile.webp: music player, error screens, confirm box, notices, Legacy, Trophy Room,
//     Chamber Men and every other panel in the Wooden Clubhouse) is cut from the Wooden lounge's own painted slab
//     (visual-assets/v10_1/plates-hc/TILE_SLAB_HC_V1_512.webp) by tools/clubhouse-themes/panel_tiles.py, like every other
//     clubhouse's, and is never the old black-and-gold marble again.
// S2  The Story (chronicle/) wears the same marble: Wooden's is the same file, and in every other clubhouse its panels take that
//     clubhouse's panel marble (this device's pick, the key index.html reads).
// S3  The panels and cards the r101 sweep found still painted in Wooden's black and gold in every clubhouse (Career Statistics,
//     Trophy Room, New Showdown, Connect Players, Legacy, Squad Management, Season Results, Transfer War, Rivalry, Ball Game,
//     the music player's track list) take each clubhouse's own panel finish (tools/clubhouse-themes/finish.py), and Transfer War's
//     glass boards (clock sign, both managers' panels, rules card) take the clubhouse glass inside their bevel frame; Wooden matches
//     none of it, and gold that means something (the golden trophy, a picked squad card, main buttons) keeps its gold.
// The browser half (screenshots of every surface in every clubhouse) is tests/browser/r101-clubhouse-surfaces-sweep.cjs, by hand.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.resolve(__dirname, "../..");
const read = file => fs.readFileSync(path.join(ROOT, file), "utf8");
const sha = file => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, file))).digest("hex");
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok ${name}`); };

const THEMES = ["silver", "black", "matte", "ruby", "emerald", "lapis", "rosequartz", "amethyst", "viola", "turquoise"];
// The old black-and-gold marble tile (main 540258f0, 3.0.0): never drawn again, anywhere.
const OLD_BLACK_GOLD = "83c99c26f5c5acc71403c301765363dc876b3bf8ee1d2a9a65441dc8ef35fd32";
// panel_tiles.py's Wooden output from the Wooden slab below (re-run it and update both when Team V repaints the Wooden slab).
const WOODEN_SLAB = "76cf5166df341e532ae707615c2daddd49ad8fa83b0db2ca018640658f083e71";
const WOODEN_TILE = "80aabc5756b642e96ddfb1c8ea04ad6b684d45822814221c25322beac760910a";

check("S1 Wooden's panel marble is cut from the Wooden lounge's own painted slab, never the old black-and-gold marble", () => {
  const tile = "css/r78-marble-tile.webp";
  assert.notEqual(sha(tile), OLD_BLACK_GOLD, "the old black-and-gold marble is gone");
  assert.equal(sha("visual-assets/v10_1/plates-hc/TILE_SLAB_HC_V1_512.webp"), WOODEN_SLAB, "the Wooden slab is the painted one the tile was cut from");
  assert.equal(sha(tile), WOODEN_TILE, "css/r78-marble-tile.webp is panel_tiles.py's Wooden cut (re-run tools/clubhouse-themes/panel_tiles.py)");
  const tool = read("tools/clubhouse-themes/panel_tiles.py");
  assert.match(tool, /"wooden": None/, "panel_tiles.py builds the Wooden tile, kept as painted");
  assert.match(tool, /"r78-marble-tile\.webp" if theme == "wooden"/, "the Wooden tile is written to the plain name every sheet asks for");
  for(const t of THEMES) assert.notEqual(sha(`css/r78-marble-tile-${t}.webp`), OLD_BLACK_GOLD, `${t} is not the old marble`);
});

check("S2 the Story's marble is the clubhouse's: Wooden's file, and each other clubhouse's own panel marble", () => {
  assert.equal(sha("chronicle/assets/marble.webp"), sha("css/r78-marble-tile.webp"), "the Story's Wooden marble is the Wooden panel marble");
  const css = read("chronicle/edition.css");
  for(const t of THEMES){
    assert.ok(css.includes(`html[data-clubhouse="${t}"]{--ed-marble:url("../css/r78-marble-tile-${t}.webp")}`), `the Story in ${t} uses ${t}'s panel marble`);
    assert.ok(fs.existsSync(path.join(ROOT, `css/r78-marble-tile-${t}.webp`)), `${t}'s panel marble is in the repo`);
  }
  // the same key and the same clubhouses as the game's own early script (index.html)
  const game = read("index.html").match(/K="(\w+)"/)[1];
  for(const page of ["chronicle/index.html", "chronicle/book.html"]){
    const html = read(page), line = html.match(/<script>\/\* r101: the Story wears[^<]*<\/script>/);
    assert.ok(line, `${page} reads the clubhouse pick before its sheets`);
    assert.ok(html.indexOf(line[0]) < html.indexOf('rel="stylesheet"'), `${page} sets the clubhouse before any sheet loads (no wrong-marble frame)`);
    assert.ok(line[0].includes(`localStorage.getItem("${game}")`), `${page} reads the game's key ${game}`);
    assert.ok(line[0].includes(`/^(${THEMES.join("|")})$/`), `${page} knows every clubhouse`);
  }
});

check("S3 every panel the sweep found unthemed takes each clubhouse's panel finish; Wooden none; meaningful gold stays", () => {
  const css = read("css/r78-marble-surfaces.css");
  const block = css.slice(css.indexOf("r100 B7 clubhouse finish: start"), css.indexOf("r100 B7 clubhouse finish: end"));
  assert.ok(block.length > 1000, "the generated clubhouse finish block is there");
  const tool = read("tools/clubhouse-themes/finish.py");
  const panels = ["#careerStatistics .glassPanel", "#trophyRoom .recordRibbon", "#trophyRoom .trophyTabs", "#trophyRoom .careerRank",
    "#trophyRoom .shelfGlass", ".setupBox", "#persistentNikDanielPairPanel", ".connectPlayersRole", ".legacyCard", ".sqmShelf",
    ".seasonReviewAchievements", ".sqmPanel", ".sqmSide"];
  const inner = ["#careerStatistics .headlineTile", "#careerStatistics .leaderCard", "#trophyRoom .trophyCard:not(.trophyCard--golden)", ".sqmTabs",
    ".sqmShelfCard:not(.is-picked, .is-target, .is-cursor, .is-board)", ".cmsMusicSheetList", "#onlineShowdownSetupNote", ".legacyViewToggle",
    ".connectPlayersTabs", ".rv-tabs", ".clubRevealCard"];
  for(const t of THEMES){
    const rules = block.split("\n").filter(l => l.startsWith(`html[data-clubhouse="${t}"]`));
    const panelRule = rules.find(l => l.includes(".sd-panel:not(.menuTile)") && /background:/.test(l));
    assert.ok(panelRule, `${t} has its panel finish`);
    for(const sel of panels) assert.ok(panelRule.includes(sel), `${t}: ${sel} takes the clubhouse panel finish`);
    const innerRule = rules.find(l => l.includes("#careerStatistics .headlineTile"));
    assert.ok(innerRule && /background:[^;]*!important/.test(innerRule), `${t}: the inner cards take the clubhouse panel colour`);
    for(const sel of inner) assert.ok(innerRule.includes(sel), `${t}: ${sel} takes the clubhouse card finish`);
    assert.doesNotMatch(innerRule.split("{")[1], /0 1\d+px [34]\dpx/, `${t}: inner cards carry no floating drop shadow`);
    if(t !== "black") assert.ok(rules.some(l => l.includes("#careerStatistics .actionButton.secondary") && l.includes("button.sqmBtn:not(.is-primary)") && l.includes("button.sqBack")), `${t}: the second buttons are re-metalled (Black Steel keeps its sharp gold)`);
    const fillRule = rules.find(l => l.includes(".sqmStage") && l.includes(".sqmShelfCard.is-board"));
    assert.ok(fillRule && /^[^{]*\{ background:[^;]*!important; \}$/.test(fillRule), `${t}: the Squad stage, hint and on-board cards take the panel colour and nothing else (the gold on-board line stays)`);
    // Transfer War's boards are glass on pseudo-elements: the glass is the clubhouse's, the frame stays the bevel frame
    const glass = block.split("\n").filter(l => l.startsWith(`html[data-clubhouse="${t}"]`) && /#transferChallenge \.tw-host/.test(l));
    for(const sel of [".sign-screen::before", ".world > .panel::before", ".rules-inner.reg::before", ".tw-desktop-content .panel", ".tw-desktop-content .rules-card"])
      assert.ok(glass.some(l => l.includes(sel)), `${t}: Transfer War ${sel} takes the clubhouse glass`);
    const glassBody = glass.find(l => l.includes("{")).split("{")[1];
    assert.match(glassBody, /padding-box, var\(--tp-bevel, var\(--h95-bevel\)\) border-box !important/, `${t}: the Transfer War board keeps its bevel frame`);
  }
  // zero-size shells (Transfer War's window-phase sections) never take a panel finish: a ring on a 1920x0 box would draw a line
  assert.doesNotMatch(block, /\.world > section\.panel[,)]/, "no panel finish on Transfer War's zero-size shells");
  assert.doesNotMatch(block.replace(/html\[data-clubhouse="\w+"\]/g, ""), /(^|\n)\s*:is\(/, "every rule is scoped to a picked clubhouse: Wooden matches none of them");
  assert.ok(!/trophyCard--golden[^)]*\)\s*\{/.test(block.replace(/:not\(\.trophyCard--golden\)/g, "")), "the golden trophy card keeps its gold");
  assert.match(tool, /INNER = \[/, "finish.py holds the card list");
});

console.log(`PASS r101 clubhouse surfaces contracts: ${passed} checks.`);

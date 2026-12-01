/* =====================================================
   Career Mode Showdown v1.2.1
   Lightweight application Settings
===================================================== */

let settingsOverlay = null;

// r78 (HO-029): the shared marble confirm box (js/showdownConfirm.js, loaded on first use) replaces the native confirm().
// It resolves true only for OK; Cancel, Esc or a box that cannot load resolve false (undefined when no loader exists).
function settingsAskConfirm(message,tone){return typeof window.askShowdownConfirm==="function"?window.askShowdownConfirm(message,{tone}):typeof window.loadRuntimeScript==="function"?window.loadRuntimeScript("showdown-confirm","js/showdownConfirm.js",()=>typeof window.askShowdownConfirm==="function").then(()=>window.askShowdownConfirm(message,{tone}),()=>false):Promise.resolve(undefined);}

let settingsDialog = null;
let settingsContent = null;
let settingsPreviousFocus = null;
let settingsPreferenceListenerBound = false;
let settingsOfflineListenerBound = false;
let settingsOfflineGuidance = "";
let settingsUpdatePending = false;

function getSettingsAssetRevision(){
    const meta = document.querySelector('meta[name="app-asset-revision"]');
    return meta && meta.content ? meta.content.trim() : "Unknown build";
}

function getSettingsVersionText(){
    const version = getSettingsApplicationVersion();
    const build = getSettingsAssetRevision();
    const suffix = build.startsWith(`${version}-`) ? build.slice(version.length + 1) : build;
    return suffix && suffix !== "Unknown build" ? `v${version} · ${suffix}` : `v${version}`;
}

function getSettingsApplicationVersion(){
    return typeof APP_VERSION === "string" ? APP_VERSION : "1.2.1";
}

function getSettingsActiveShowdown(){
    if(typeof currentShowdown !== "undefined" && currentShowdown){
        return currentShowdown;
    }
    return typeof loadSavedShowdown === "function" ? loadSavedShowdown() : null;
}

function getSettingsLegacyHistory(){
    if(typeof loadLegacyShowdowns !== "function"){
        return [];
    }
    try{
        return loadLegacyShowdowns();
    }catch(error){
        return [];
    }
}

/* CE2PG (r80): online, the local save outlives its Showdown (it still reads "Created" after the Final Winner, or after the
   other phone ended it) and the local history list is never written. Home's LIVE tile reads the pair state, so Settings
   reads it too: CURRENT SHOWDOWN and END SHOWDOWN only while the pair holds a live (active or waiting) Showdown. With no
   pair state yet (module not loaded or not initialized) the local save decides, as before. */
function getSettingsPairState(){
    try{
        const pair = window.CareerModePersistentNikDanielPair;
        const pairState = pair && typeof pair.getState === "function" ? pair.getState() : null;
        // Codex #935: a transient "unavailable" (or idle/signed-out) pair state is unknown, as in js/whichShowdownIsLive.js, so
        // the local save decides; only an authoritative pair state can hide the current Showdown and its END SHOWDOWN.
        return pairState && pairState.initialized === true && !["idle", "unavailable", "signed-out"].includes(pairState.status) ? pairState : null;
    }catch(_error){
        return null;
    }
}

function getSettingsLiveShowdown(){
    const active = getSettingsActiveShowdown();
    if(!active){ return null; }
    const pairState = getSettingsPairState();
    if(!pairState){ return { showdown: active, status: active.status || "Saved" }; }
    if(!pairState.rivalryId){ return null; }
    if(pairState.connectionState === "active"){ return { showdown: active, status: "Live" }; }
    if(pairState.connectionState === "pending-pair"){ return { showdown: active, status: "Waiting to join" }; }
    return null;
}

/* CE2PG (r80): online, HISTORY counts the completed Showdowns of the shared career model that History, Career Statistics
   and Trophy Room show (the same exact gets Career Statistics makes when it opens, once per Settings open). The local list
   is still used when this browser is not a registered Daniel or Nik. */
function isSettingsOnlineCareer(){
    try{
        const identity = window.CareerModeOnlinePlayerIdentity && typeof window.CareerModeOnlinePlayerIdentity.getState === "function"
            ? window.CareerModeOnlinePlayerIdentity.getState()
            : null;
        return Boolean(identity && identity.registered === true && (identity.managerId === "daniel" || identity.managerId === "nik"));
    }catch(_error){
        return false;
    }
}

function settingsCompletedCountText(count){
    return `${count} completed showdown${count === 1 ? "" : "s"}`;
}

function getSettingsOnlineHistoryText(){
    try{
        const legacy = window.CareerModeRivalryLegacyV10;
        const model = legacy && typeof legacy.cachedCareerModel === "function" ? legacy.cachedCareerModel() : null;
        if(model && ["ready", "partial", "empty"].includes(model.status)){
            const showdowns = model.history && Array.isArray(model.history.showdowns) ? model.history.showdowns : [];
            const completed = showdowns.filter(row => row && row.status === "completed").length;
            // Codex #935: a partial career could not read every indexed Showdown, so its count is a floor, not the total.
            return model.status === "partial" ? `At least ${settingsCompletedCountText(completed)}` : settingsCompletedCountText(completed);
        }
        return settingsHistoryLoad ? "Loading…" : "Unavailable right now";
    }catch(_error){
        return "Unavailable right now";
    }
}

let settingsHistoryLoad = null;
function refreshSettingsOnlineHistory(){
    if(settingsHistoryLoad || typeof window.loadRuntimeScript !== "function"){ return; }
    const load = settingsHistoryLoad = Promise.resolve().then(async () => {
        if(!window.CareerModeRivalryLegacyV10){
            await window.loadRuntimeScript("rivalry-legacy-v10", "js/rivalryLegacyV10.js", () => Boolean(window.CareerModeRivalryLegacyV10));
        }
        await window.CareerModeRivalryLegacyV10.loadCareerModel();
    }).catch(() => {}).then(() => {
        if(settingsHistoryLoad === load){ settingsHistoryLoad = null; }
        const value = settingsContent ? settingsContent.querySelector(".settingsHistoryCount") : null;
        if(value){ value.textContent = getSettingsOnlineHistoryText(); }
    });
}

// Fable job 3 F3-03: a phone that missed the partner's meter document for the last season (locked or offline through the four
// timed reads) shows "estimated" while the partner shows the shared total. Opening Settings reads the partner's document once (2
// billed, counted in the meter; at most 3 such reads a season, 60 s apart, and none when it already matches) and updates the two
// lines in place when it now matches.
function refreshSettingsPartnerMeter(){
    let pending = null;
    try{ pending = window.CareerModeFirestoreBudget?.refreshPartnerMeter?.(); }catch(_error){ pending = null; }
    if(!pending || typeof pending.then !== "function"){ return; }
    pending.then((matched) => {
        if(!matched || !settingsContent || !settingsOverlay || settingsOverlay.classList.contains("hidden")){ return; }
        const reads = settingsContent.querySelector(".settingsReadsToday");
        const seasons = settingsContent.querySelector(".settingsSeasonsLeft");
        if(reads){ reads.textContent = getSettingsReadsTodayText(); }
        if(seasons){ seasons.textContent = getSettingsSeasonsLeftText(); }
        const plain = settingsContent.querySelector(".settingsOnlinePlay");
        if(plain){ plain.textContent = getSettingsOnlinePlayText(); }
    }, () => {});
}

function createSettingsElement(tagName, className = "", text = ""){
    const element = document.createElement(tagName);
    if(className){ element.className = className; }
    if(text !== ""){ element.textContent = text; }
    return element;
}

function createSettingsInfoRow(label, value, valueClass = ""){
    const row = createSettingsElement("div", "settingsInfoRow");
    const labelElement = createSettingsElement("span", "", label);
    const valueElement = createSettingsElement("strong", valueClass, value);
    row.append(labelElement, valueElement);
    return row;
}

function createSettingsPanel(eyebrow, title, description){
    const panel = createSettingsElement("section", "settingsPanel");
    const heading = createSettingsElement("div", "settingsPanelHeading");
    heading.append(
        createSettingsElement("span", "settingsPanelEyebrow", eyebrow),
        createSettingsElement("h3", "", title)
    );
    if(description){
        heading.appendChild(createSettingsElement("p", "", description));
    }
    panel.appendChild(heading);
    return panel;
}

function getSettingsMotionState(){
    if(typeof window.getApplicationMotionPreferenceState === "function"){
        return window.getApplicationMotionPreferenceState();
    }
    const systemReduced = typeof window.matchMedia === "function"
        && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return {
        motionPreference: "follow",
        reducedMotionOverride: false,
        systemReduced,
        effectiveReduced: systemReduced
    };
}

function focusSettingsControl(selector){
    window.requestAnimationFrame(() => {
        if(!settingsOverlay || settingsOverlay.classList.contains("hidden") || !settingsContent){
            return;
        }
        const selected = settingsContent.querySelector(selector);
        if(selected){
            selected.focus({ preventScroll: true });
        }
    });
}

function focusSelectedSettingsMotionChoice(){
    focusSettingsControl(".settingsMotionChoice.selected");
}

function setSettingsMotionPreference(choice){
    if(typeof window.setApplicationMotionPreference !== "function"){
        if(typeof window.showAppNotice === "function"){
            window.showAppNotice("Motion preferences are unavailable right now.", "error");
        }
        return;
    }

    if(!window.setApplicationMotionPreference(choice)){
        return;
    }

    if(typeof window.showAppNotice === "function"){
        window.showAppNotice(
            choice === "reduce" ? "Reduced motion is enabled."
                : choice === "full" ? "Full motion is enabled."
                : "Motion now follows your device preference.",
            "success",
            3000
        );
    }
}

function setSettingsMenuFeedbackPreference(enabled){
    if(typeof window.setApplicationMenuFeedbackPreference !== "function"){
        if(typeof window.showAppNotice === "function"){
            window.showAppNotice("Menu feedback preferences are unavailable right now.", "error");
        }
        return;
    }

    if(!window.setApplicationMenuFeedbackPreference(Boolean(enabled))){
        return;
    }

    if(typeof window.showAppNotice === "function"){
        window.showAppNotice(
            enabled ? "Menu click feedback is on." : "Menu click feedback is off.",
            "success",
            3000
        );
    }
}

function handleMotionChoiceKeydown(event){
    if(!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)){
        return;
    }

    const group = event.currentTarget.closest("[role='radiogroup']");
    if(!group){ return; }
    const choices = Array.from(group.querySelectorAll(".settingsMotionChoice"));
    if(!choices.length){ return; }

    event.preventDefault();
    const currentIndex = Math.max(0, choices.indexOf(event.currentTarget));
    let nextIndex = currentIndex;
    if(event.key === "Home"){
        nextIndex = 0;
    }else if(event.key === "End"){
        nextIndex = choices.length - 1;
    }else{
        const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
        nextIndex = (currentIndex + direction + choices.length) % choices.length;
    }

    choices[nextIndex].click();
}

function createMotionChoice(label, description, selected, choice){
    const button = createSettingsElement("button", "settingsMotionChoice");
    button.type = "button";
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", selected ? "true" : "false");
    button.tabIndex = selected ? 0 : -1;
    button.dataset.motionChoice = choice;
    button.dataset.motionReduced = choice === "reduce" ? "true" : "false";
    button.classList.toggle("selected", selected);

    const marker = createSettingsElement("span", "settingsMotionMarker");
    marker.setAttribute("aria-hidden", "true");
    const copy = createSettingsElement("span", "settingsMotionCopy");
    copy.append(
        createSettingsElement("strong", "", label),
        createSettingsElement("small", "", description)
    );
    button.append(marker, copy);
    button.addEventListener("click", () => setSettingsMotionPreference(choice));
    button.addEventListener("keydown", handleMotionChoiceKeydown);
    return button;
}

function createMenuFeedbackControl(){
    const enabled = typeof window.isMenuFeedbackEnabled === "function"
        ? window.isMenuFeedbackEnabled()
        : true;
    const row = createSettingsElement("div", "settingsAudioRow");
    const copy = createSettingsElement("div", "settingsAudioCopy");
    copy.append(
        createSettingsElement("strong", "", "MENU CLICK FEEDBACK"),
        createSettingsElement(
            "small",
            "",
            "A short click on menu taps. Silent while Home music plays."
        )
    );

    const toggle = createSettingsElement("button", `settingsAudioToggle ${enabled ? "enabled" : "muted"}`);
    toggle.type = "button";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", String(enabled));
    toggle.setAttribute("aria-label", `Menu click feedback ${enabled ? "on" : "off"}`);
    toggle.append(
        createSettingsElement("span", "settingsAudioToggleTrack"),
        createSettingsElement("strong", "", enabled ? "ON" : "OFF")
    );
    toggle.addEventListener("click", () => setSettingsMenuFeedbackPreference(!enabled));
    row.append(copy, toggle);
    return row;
}

// r90 W4 (Nik 2026-11-07: "the player can pick a level ... 8K"): one 3D quality pick for this device, shared by every 3D
// screen through js/gfxTier.js. Auto names the level it suggests here; a new pick applies from the next 3D screen (a
// screen never changes quality mid-scene).
// r90 (Nik 2026-11-08: "auto, medium, high, ultra, 4K ... let us know what was the automatic option for the device ... in the
// setting"): the names Nik uses, and one quiet line under the pick that says what Auto chose here. Settings only, never on a
// game screen.
// The level names come from js/gfxTier.js (CareerModeGfxTier.labels), the one list every screen uses; Settings has none of
// its own. Until the module is in, the pick shows Auto alone and stays disabled.
const SETTINGS_GFX_CHECK = "device-check";
function getSettingsGfxAutoText(tier){
    try{
        const s = tier.suggested();
        const onAuto = tier.choice() === "auto";
        const name = tier.label(onAuto ? s.now : s.level);
        if(!name){ return ""; }
        if(!onAuto){
            // A picked level that a graphics error or a closed tab lowered (js/gfxTier.js crash cap): say what is drawn.
            let drawn = "";
            try{ const p = tier.profile(); if(p && p.fellBack){ drawn = ` ${tier.label(p.level)} is drawn for now (lowered after a graphics error).`; } }catch(_error){ drawn = ""; }
            return `Auto would pick ${name} here.${drawn}${getSettingsGfxCheckText(tier)}`;
        }
        // On Auto the pick itself reads "Auto · Light" in the select (Nik 2026-11-12: "the auto pick ... very visible"), so
        // the line only adds what the select cannot say: where the level came from, and which levels wait for the check.
        const from = s.lowered ? "Lowered after a graphics error." : s.measured && s.now === s.level ? (getSettingsGfxSceneSpan(tier, s.now) || "Measured by the Device check.") : "";
        return `${from}${getSettingsGfxCheckText(tier)}`.trim();
    }catch(_error){
        return "";
    }
}
// r96 (Nik 2026-11-17: lighter screens draw higher): after a Device check each 3D screen draws its own level on Auto. When
// they differ the line says the span, "Auto: Balanced to High by screen." (each screen as drawn, the crash cap included);
// when every screen draws the same level it stays "Measured by the Device check.".
function getSettingsGfxSceneSpan(tier, now){
    try{
        if(!Array.isArray(tier.sceneKeys) || !tier.sceneKeys.length){ return ""; }
        const top = Math.max(...tier.sceneKeys.map(key => tier.profile(key).level));
        return Number.isInteger(top) && top > now && tier.label(top) ? `Auto: ${tier.label(now)} to ${tier.label(top)} by screen.` : "";
    }catch(_error){
        return "";
    }
}
// The levels a weak device is not offered until its Device check passes them, as one sentence (empty everywhere else).
function getSettingsGfxCheckText(tier){
    try{
        const held = tier.needsCheck ? tier.needsCheck() : [];
        if(!held.length){ return ""; }
        const p = tier.profile();
        const drawn = p && Number.isInteger(p.gated) ? ` ${tier.label(p.level)} is drawn until then.` : "";
        return ` ${held.join(" and ")} ${held.length > 1 ? "need" : "needs"} a passed Device check.${drawn}`;
    }catch(_error){
        return "";
    }
}
// What the Auto entry reads: "Auto · Light", the level Auto draws on this device right now (its guess, a Device check
// result, or a level lowered after a graphics error). Plain "Auto" until the quality module has answered.
function getSettingsGfxAutoLabel(tier){
    try{
        const name = tier.label(tier.suggested().now);
        return name ? `Auto · ${name}` : "Auto";
    }catch(_error){
        return "Auto";
    }
}
function fillSettingsGfxSelect(select, note){
    const tier = window.CareerModeGfxTier;
    if(!tier || !select.isConnected){ return; }
    if(note){
        note.textContent = getSettingsGfxAutoText(tier);
        note.hidden = !note.textContent;
    }
    // Auto, then every level by its shared name. 8K is only offered where the GPU can hold a 7680 px picture (never a phone,
    // never software GL); Auto never picks it.
    let can8k = false;
    try{ can8k = Boolean(tier.can8k && tier.can8k()); }catch(_error){ can8k = false; }
    const check = select.querySelector(`option[value="${SETTINGS_GFX_CHECK}"]`);
    for(const old of [...select.options]){ if(old !== check){ old.remove(); } }
    tier.choices.forEach((value, index) => {
        if(value === "8k" && !can8k && tier.choice() !== "8k"){ return; }
        // r91 (Nik 2026-11-12): on a weak device (2 threads or 4 GB) Ultra (4K) and 8K are listed only once the Device
        // check has passed them there. A pick saved earlier stays listed so the row shows what is saved.
        if((value === "ultra" || value === "8k") && tier.offers && !tier.offers(value) && tier.choice() !== value){ return; }
        const option = createSettingsElement("option", "", value === "auto" ? getSettingsGfxAutoLabel(tier) : tier.labels[index - 1]);
        option.value = value;
        select.insertBefore(option, check);
    });
    select.value = tier.choice();
    select.disabled = false;
}
function setSettingsGfxChoice(select){
    const tier = window.CareerModeGfxTier;
    if(!tier){ return; }
    // The last entry opens the Device check page (device-check.html); the pick itself stays as it was.
    if(select.value === SETTINGS_GFX_CHECK){
        select.value = tier.choice();
        window.location.assign("device-check.html");
        return;
    }
    const saved = tier.setChoice(select.value);
    select.value = saved;
    const note = select.parentElement?.querySelector(".settingsGfxAuto");
    if(note){ note.textContent = getSettingsGfxAutoText(tier); note.hidden = !note.textContent; }
    if(typeof window.showAppNotice === "function"){
        window.showAppNotice(`3D quality: ${select.options[select.selectedIndex].textContent}. Applies from the next 3D screen.`, "success", 3000);
    }
}
function createGfxQualityControl(){
    const row = createSettingsElement("div", "settingsAudioRow settingsGfxRow");
    const copy = createSettingsElement("div", "settingsAudioCopy");
    const label = createSettingsElement("strong", "", "3D QUALITY");
    label.id = "settingsGfxLabel";
    copy.append(label, createSettingsElement("small", "", "Applies from the next 3D screen."));
    // Nik 2026-11-12 ("the link to that page ... very visible in the 3D menu"): the Device check page, with what this
    // device's chip, processor and memory suggest and the level guide, one gold link under the row's name. The list's
    // last entry opens the same page, as before.
    const guideLine = createSettingsElement("small", "settingsGfxGuideLine");
    const guide = createSettingsElement("a", "settingsGfxGuide", "Device check and guide ›");
    guide.href = "device-check.html";
    guideLine.append(guide);
    copy.append(guideLine);
    const select = createSettingsElement("select", "settingsGfxSelect");
    select.setAttribute("aria-labelledby", "settingsGfxLabel");
    select.disabled = true;
    const auto = createSettingsElement("option", "", "Auto");
    auto.value = "auto";
    select.append(auto);
    const check = createSettingsElement("option", "", "Device check…");
    check.value = SETTINGS_GFX_CHECK;
    select.append(check);
    select.addEventListener("change", () => setSettingsGfxChoice(select));
    // The Auto line sits under the row's name, beside the pick: the landscape Settings plate has no height to spare.
    const note = createSettingsElement("small", "settingsGfxAuto", "");
    note.setAttribute("aria-live", "polite");
    note.hidden = true;
    copy.append(note);
    // Part of the select's name (axe label-title-only fails a select described with no <label>): "3D QUALITY, Measured by
    // the Device check." The pick itself is the select's value ("Auto · High").
    select.setAttribute("aria-labelledby", "settingsGfxLabel settingsGfxAuto");
    note.id = "settingsGfxAuto";
    row.append(copy, select);
    const ready = () => Boolean(window.CareerModeGfxTier);
    const load = ready() ? Promise.resolve(true)
        : typeof window.loadRuntimeScript === "function" ? Promise.resolve(window.loadRuntimeScript("gfx-tier", "js/gfxTier.js", ready)) : Promise.resolve(false);
    load.then(() => fillSettingsGfxSelect(select, note), () => {});
    // A crash cap or a Device check result can move Auto; the line reads the saved state again while Settings is open.
    // r93 (Nik's iPhone 17, 2026-11-15: the Device check kept High shut while this row read "Auto · High"): the row also reads
    // it again when the page comes back from the browser's back-forward cache, and when another tab (the Device check) saves.
    const onLevel = () => {
        if(!select.isConnected){ for(const type of ["cms-gfx-level", "pageshow", "storage"]){ window.removeEventListener(type, onLevel); } return; }
        if(window.CareerModeGfxTier){
            note.textContent = getSettingsGfxAutoText(window.CareerModeGfxTier); note.hidden = !note.textContent;
            const auto = select.querySelector('option[value="auto"]');
            if(auto){ auto.textContent = getSettingsGfxAutoLabel(window.CareerModeGfxTier); }
        }
    };
    window.addEventListener("cms-gfx-level", onLevel);
    window.addEventListener("pageshow", onLevel);
    window.addEventListener("storage", onLevel);
    return row;
}

// r86: today's free Firebase reads as Google bills them (documents plus the security-check lookups, priced per document).
// r87 shared reads meter: once both phones have confirmed a season today, the total is the two phones' own meters added up, the same
// number on both phones ("both phones after season N"), with this phone's part ("here"), the partner's and what this phone has
// read since. Before that (or with a partner phone on an older build) it is an estimate from this phone's reads and its role's share
// of a season, marked "estimated". Resets at 3 am Boston.
function getSettingsRoundedReads(value){
    return (Math.round(value / 10) * 10).toLocaleString("en-US");
}
function getSettingsReadsTodayText(){
    try{
        const today = window.CareerModeFirestoreBudget?.readsToday?.();
        if(!today || !Number.isFinite(today.billedEstimate)){ return ""; }
        const limit = today.freeReadsPerDay.toLocaleString("en-US");
        const shared = today.shared;
        if(shared && Number.isFinite(shared.used)){
            const since = shared.sinceThisPhone >= 5 ? ` · +${getSettingsRoundedReads(shared.sinceThisPhone)} here since` : "";
            return `${getSettingsRoundedReads(shared.used)} of ${limit} · both phones after season ${shared.season} · ${getSettingsRoundedReads(shared.thisPhone)} here · partner ${getSettingsRoundedReads(shared.partner)}${since}`;
        }
        const total = `About ${getSettingsRoundedReads(today.billedEstimate)} of ${limit} · estimated for both phones`;
        if(!Number.isFinite(today.thisPhone)){ return total; }
        return `${total} · ${getSettingsRoundedReads(today.thisPhone)} here`;
    }catch(_error){
        return "";
    }
}

// r84: how many more seasons today's free reads allow at the pace played. r87: from both phones' meters (the same on both
// phones), or estimated from this phone's own season costs and its role's share.
function getSettingsSeasonsLeftText(){
    try{
        const left = window.CareerModeFirestoreBudget?.seasonsLeftToday?.();
        if(!left || !Number.isFinite(left.seasons)){ return ""; }
        const count = `${left.seasons} ${left.seasons === 1 ? "season" : "seasons"}`;
        const cost = Number.isFinite(left.billedPerSeason) ? ` · ${getSettingsRoundedReads(left.billedPerSeason)} per season` : "";
        if(left.basis === "shared"){ return `About ${count}${cost}, both phones`; }
        if(left.basis === "today"){ return `About ${count}${cost} · estimated at today's pace`; }
        return `About ${count} · estimate until a season is played today`;
    }catch(_error){
        return "";
    }
}

// r90 W9 (LOOK hunt L14): the free daily quota in the player's words. The count comes from the same seasons-left estimate as
// the DETAILS line; "plenty" is ten seasons or more, the longest Showdown.
function getSettingsOnlinePlayText(){
    try{
        const budget = window.CareerModeFirestoreBudget;
        const left = budget?.seasonsLeftToday?.();
        if(!left || !Number.isFinite(left.seasons)){ return ""; }
        const n = Math.max(0, Math.floor(left.seasons));
        if(n >= 10){ return "Plenty left"; }
        if(n >= 3){ return `Enough for about ${n} more seasons`; }
        if(n >= 1){ return `Running low: about ${n} more ${n === 1 ? "season" : "seasons"}`; }
        // Zero whole seasons is not "used up" while some free use is left and play is not paused: the count rounds down.
        const paused = Boolean(budget?.paused?.());
        if(!paused && Number(left.billedLeft) > 0){ return "Running low: less than one season left"; }
        return "Used up for today, back at 3 a.m. Boston time";
    }catch(_error){
        return "";
    }
}

function createApplicationPanel(){
    const panel = createSettingsPanel(
        "APPLICATION",
        "CAREER MODE SHOWDOWN",
        "Daniel and Nik's FIFA 17 Career Mode companion for two managers."
    );
    const info = createSettingsElement("div", "settingsInfoGrid");
    info.append(
        // r90 W9 (LOOK hunt L45): one VERSION row; the build suffix (r89, r90...) rides on it for support, no separate BUILD row.
        createSettingsInfoRow("VERSION", getSettingsVersionText()),
        createSettingsInfoRow("CAREER DATA", "Automatic Showdown storage"),
        createSettingsInfoRow("PLAY MODE", "Daniel vs Nik · two devices")
    );
    // r90 W9 (LOOK hunt L14): one plain line for the player; the free-quota numbers stay one tap away under DETAILS.
    const onlinePlay = getSettingsOnlinePlayText();
    if(onlinePlay){ info.appendChild(createSettingsInfoRow("ONLINE PLAY TODAY", onlinePlay, "settingsOnlinePlay")); }
    panel.appendChild(info);
    const readsToday = getSettingsReadsTodayText();
    const seasonsLeft = getSettingsSeasonsLeftText();
    if(readsToday || seasonsLeft){
        const details = createSettingsElement("details", "settingsUsageDetails");
        const summary = createSettingsElement("summary", "", "DETAILS");
        const grid = createSettingsElement("div", "settingsInfoGrid");
        if(readsToday){ grid.appendChild(createSettingsInfoRow("FREE ONLINE USE TODAY", readsToday, "settingsReadsToday")); }
        if(seasonsLeft){ grid.appendChild(createSettingsInfoRow("SEASONS LEFT TODAY", seasonsLeft, "settingsSeasonsLeft")); }
        details.append(summary, grid);
        panel.appendChild(details);
    }
    const updateState = getSettingsOfflineState();
    const update = createSettingsElement("button", "menuButton settingsApplicationUpdateButton", updateState.updateActionLabel || "UPDATE TO LATEST VERSION");
    update.type = "button";
    update.disabled = settingsUpdatePending || Boolean(updateState.updateActionDisabled);
    update.addEventListener("click", handleSettingsOfflineUpdate);
    const status = createSettingsElement("p", "settingsOfflineNote settingsApplicationUpdateStatus", settingsOfflineGuidance || "Updating keeps your Showdown and player.");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    panel.append(update, status);
    return panel;
}

function createMotionPanel(){
    const state = getSettingsMotionState();
    const panel = createSettingsPanel(
        "ACCESSIBILITY",
        "MOTION & FEEDBACK",
        "Follow your device, cut motion, set 3D quality, or turn the menu click on or off."
    );

    const summary = createSettingsElement("div", "settingsMotionSummary");
    const effective = createSettingsElement(
        "strong",
        `settingsStatus ${state.effectiveReduced ? "reduced" : "standard"}`,
        state.effectiveReduced ? "REDUCED" : "STANDARD"
    );
    summary.append(
        createSettingsInfoRow("DEVICE PREFERENCE", state.systemReduced ? "Reduced motion" : "Standard motion"),
        createSettingsInfoRow("EFFECTIVE APP MOTION", state.effectiveReduced ? "Reduced motion" : "Standard motion")
    );
    summary.prepend(effective);

    const choices = createSettingsElement("div", "settingsMotionChoices");
    choices.setAttribute("role", "radiogroup");
    choices.setAttribute("aria-label", "Application motion preference");
    choices.append(
        createMotionChoice(
            "FOLLOW DEVICE",
            "Match your device's accessibility setting.",
            state.motionPreference === "follow",
            "follow"
        ),
        createMotionChoice(
            "FULL MOTION",
            "Always play transitions and reveals.",
            state.motionPreference === "full",
            "full"
        ),
        createMotionChoice(
            "REDUCE MOTION",
            "Cut menu transitions, the long League Roulette ball drop and club reveal effects.",
            state.motionPreference === "reduce",
            "reduce"
        )
    );

    panel.append(summary, choices, createMenuFeedbackControl(), createGfxQualityControl());
    return panel;
}

function getSettingsOfflineState(){
    if(typeof window.getOfflineAppSettingsState === "function"){
        return window.getOfflineAppSettingsState();
    }
    return {
        supported:false,
        standalone:false,
        connectivity:"online",
        connectivityVerified:false,
        connectivityLabel:"Checking",
        offlineReady:false,
        offlineRecoveryReady:false,
        shellLabel:"Preparing offline support",
        waitingUpdate:false,
        installPromptAvailable:false,
        installationLabel:"Preparing install support",
        installActionLabel:"PREPARING OFFLINE SUPPORT",
        installActionDisabled:true,
        updateActionLabel:"UPDATE TO LATEST VERSION",
        updateActionDisabled:true,
        installGuidance:"Offline support is still starting. Reopen Settings in a moment if this status does not update."
    };
}

async function handleSettingsOfflineInstall(){
    if(typeof window.requestOfflineAppInstall !== "function"){
        settingsOfflineGuidance = "Offline installation support is still starting. Try again in a moment.";
        renderSettings();
        focusSettingsControl(".settingsOfflineInstallButton");
        return;
    }

    const result = await window.requestOfflineAppInstall();
    settingsOfflineGuidance = result?.message || "";
    renderSettings();
    focusSettingsControl(".settingsOfflineInstallButton");
}

async function handleSettingsOfflineUpdate(event){
    if(settingsUpdatePending){ return; }
    const button = event?.currentTarget || null;
    const focusSelector = button?.classList.contains("settingsApplicationUpdateButton") ? ".settingsApplicationUpdateButton" : ".settingsOfflineUpdateButton";
    const state = getSettingsOfflineState();
    const action = state.waitingUpdate
        ? window.activateWaitingOfflineUpdate
        : window.requestLatestOfflineUpdate;

    if(typeof action !== "function"){
        if(typeof window.showAppNotice === "function"){
            window.showAppNotice("Updates are not available offline right now.", "error", 6000);
        }
        return;
    }

    settingsUpdatePending = true;
    if(button){
        button.disabled = true;
    }
    // Nik 2026-10-05: the result belongs in the status box under the button, not in a toast behind Settings.
    showSettingsUpdateStatus(state.waitingUpdate ? "Applying the downloaded update…" : "Checking for the latest version…");

    try{
        const result = await action({ quiet:true });
        settingsOfflineGuidance = typeof result === "boolean"
            ? (result ? "Updating now. The app reloads into the new version in a moment." : "The update could not be applied yet. Return to Home and try again.")
            : (result?.message || "");
    }catch(error){
        settingsOfflineGuidance = error?.message || "The latest version could not be checked right now.";
    }finally{
        settingsUpdatePending = false;
        renderSettings();
        focusSettingsControl(focusSelector);
    }
}

function showSettingsUpdateStatus(message){
    settingsOfflineGuidance = message;
    settingsContent?.querySelectorAll(".settingsOfflineNote").forEach(note => { note.textContent = message; });
}

function createOfflinePanel(){
    const state = getSettingsOfflineState();
    const panel = createSettingsPanel(
        "DEVICE",
        "OFFLINE APP",
        "Install Career Mode Showdown to open it like an app and play offline."
    );
    panel.classList.add("settingsOfflinePanel");

    const info = createSettingsElement("div", "settingsInfoGrid settingsOfflineInfo");
    info.append(
        createSettingsInfoRow("INSTALLATION", state.installationLabel),
        createSettingsInfoRow("OFFLINE SHELL", state.shellLabel),
        createSettingsInfoRow(
            "CONNECTIVITY",
            state.connectivityVerified ? state.connectivityLabel : "Checking connection"
        )
    );

    const actions = createSettingsElement("div", "settingsOfflineActions");
    const install = createSettingsElement(
        "button",
        "menuButton settingsOfflineInstallButton",
        state.installActionLabel
    );
    install.type = "button";
    install.disabled = Boolean(state.installActionDisabled);
    install.addEventListener("click", handleSettingsOfflineInstall);
    actions.appendChild(install);

    const update = createSettingsElement(
        "button",
        "menuButton settingsOfflineUpdateButton",
        state.updateActionLabel || (state.waitingUpdate ? "APPLY READY UPDATE" : "UPDATE TO LATEST VERSION")
    );
    update.type = "button";
    update.disabled = Boolean(state.updateActionDisabled);
    update.addEventListener("click", handleSettingsOfflineUpdate);
    actions.appendChild(update);

    const note = createSettingsElement(
        "p",
        "settingsOfflineNote",
        settingsOfflineGuidance || (
            state.standalone
                ? "Installed. Your Showdown save is not affected."
                : "Tap install for your browser's install steps."
        )
    );
    note.setAttribute("role", "status");
    note.setAttribute("aria-live", "polite");

    panel.append(info, actions, note);
    return panel;
}

function refreshSettingsOfflinePanel(){
    if(!settingsContent){ return false; }
    const applicationUpdate = settingsContent.querySelector(".settingsApplicationUpdateButton");
    if(applicationUpdate){
        const state = getSettingsOfflineState();
        applicationUpdate.textContent = state.updateActionLabel || "UPDATE TO LATEST VERSION";
        applicationUpdate.disabled = settingsUpdatePending || Boolean(state.updateActionDisabled);
    }
    const existing = settingsContent.querySelector(".settingsOfflinePanel");
    if(!existing){
        renderSettings();
        return false;
    }
    existing.replaceWith(createOfflinePanel());
    return true;
}

async function ensureSettingsShowdownStorageAuthority(){
    if(window.CareerModeSaveLibraryRuntime?.isReady?.()){
        return true;
    }

    if(typeof window.ensureSaveLibraryRuntimeAuthority !== "function"){
        if(typeof window.loadRuntimeScript !== "function"){
            throw new Error("Showdown storage is unavailable in this session.");
        }
        await window.loadRuntimeScript(
            "save-library-cutover",
            "js/saveLibraryCutover.js",
            () => typeof window.ensureSaveLibraryRuntimeAuthority === "function"
        );
    }

    await window.ensureSaveLibraryRuntimeAuthority();
    if(!window.CareerModeSaveLibraryRuntime?.isReady?.()){
        throw new Error("Showdown storage could not be verified.");
    }
    return true;
}

async function ensureSettingsPersistentPairAuthority(){
    const identity = window.CareerModeOnlinePlayerIdentity;
    if(identity && typeof identity.syncPair === "function"){
        await identity.syncPair();
    }

    if(!window.CareerModePersistentNikDanielPair){
        if(typeof window.loadRuntimeScript !== "function"){
            throw new Error("The Showdown connection service is unavailable.");
        }
        await window.loadRuntimeScript(
            "online-persistent-pair",
            "js/persistentNikDanielPair.js",
            () => Boolean(window.CareerModePersistentNikDanielPair)
        );
    }

    const pair = window.CareerModePersistentNikDanielPair;
    if(!pair || typeof pair.initialize !== "function" || typeof pair.getState !== "function"){
        throw new Error("The Showdown connection service is unavailable.");
    }
    await pair.initialize({ force: true });
    return pair;
}

/* r80 END SHOWDOWN: the seasons count rides on the closing write (History shows "Ended early after N seasons"). r89 (Codex C3
   re-check): the pair provider counts the accepted Season Commits inside its own closing transaction (the Rules check that
   count against the same commits, and a sacked last season is finished through Terminal Close instead), so Settings no longer
   reads them first. */
async function releaseSettingsCurrentShowdownConnection(showdown){
    const expectedRivalryId = showdown && showdown.sharedJourney && showdown.sharedJourney.rivalryId
        ? showdown.sharedJourney.rivalryId
        : null;
    const expectedSaveId = showdown && showdown.identity && showdown.identity.saveId
        ? showdown.identity.saveId
        : null;

    const pair = await ensureSettingsPersistentPairAuthority();
    const pairState = pair.getState();
    const hasCurrentPair = Boolean(
        pairState
        && pairState.rivalryId
        && (pairState.connectionState === "active" || pairState.connectionState === "pending-pair")
    );

    if(!expectedRivalryId && !hasCurrentPair){
        // Codex #937: only a refresh that read the pair link ("paired" or "unpaired") may end locally; an outage or error
        // state must not turn END for both players into a local-only delete.
        if(!pairState || !["paired", "unpaired"].includes(pairState.status)){
            throw new Error("The online Showdown could not be checked, so nothing was changed. Try again.");
        }
        return { ok: true, status: "unpaired" };
    }

    if(typeof pair.abandonCurrentShowdown !== "function"){
        throw new Error("Safe Showdown restart is unavailable in this build.");
    }

    const rivalryId = expectedRivalryId || pairState.rivalryId;
    // Codex #933: a code Nik has not joined yet (pending-pair) has no season commits, and the Rules deny reading them before
    // ACTIVE, so its count is 0 without a read (a denied read would record "-" seasons).
    const waiting = pairState && pairState.rivalryId === rivalryId && pairState.connectionState === "pending-pair";
    // A rivalry already closed (the other phone ended it, or a retry after this one landed) answers "already-closed": success.
    const result = await pair.abandonCurrentShowdown({
        expectedRivalryId: rivalryId,
        expectedSaveId,
        ...(waiting ? { seasonsPlayed: 0 } : {})
    });
    if(!result || result.ok !== true){
        throw new Error("The online Showdown was not ended, so nothing was changed.");
    }
    return { ...result, endedRivalryId: rivalryId };
}

// After END has closed the Showdown here too, its private session leaves page memory, as it does on the other phone
// (Terminal Close). Only that rivalry's session; a later Showdown's session is never touched.
function forgetSettingsEndedSession(rivalryId){
    const remote = window.CareerModeSparkRemoteJoining;
    try{
        const session = rivalryId && remote && typeof remote.getState === "function" ? remote.getState() : null;
        if(session && session.rivalryId === rivalryId && typeof remote.forgetSession === "function"){ remote.forgetSession(); }
    }catch(_error){}
}

function finishSettingsCurrentShowdownDeletion(){
    if(typeof window.stopTransferTimerLoop === "function"){
        window.stopTransferTimerLoop();
    }
    if(typeof window.resetTransientSelectionOperations === "function"){
        window.resetTransientSelectionOperations();
    }
    if(typeof currentShowdown !== "undefined"){
        currentShowdown = null;
    }
    if(typeof window.resetNavigationState === "function"){
        window.resetNavigationState();
    }

    closeSettings(false);
    const navigated = typeof showScreen === "function"
        ? showScreen("mainMenu", false)
        : (typeof window.navigateTo === "function"
            ? window.navigateTo("mainMenu", { addToHistory: false })
            : false);

    if(typeof window.refreshMainMenuExperience === "function"){
        window.refreshMainMenuExperience();
    }
    return navigated;
}

/* Ending the Showdown also removes every unsent private draft on this device (Season Results, Transfer Challenge, signing), for every rivalry, including orphans.
   The sweep lives in diagnostics.js (the only non-startup file allowed to touch browser storage directly) and loads on demand; it needs no rivalry id, so it also works offline or before the pair module loads. */
function sweepSettingsShowdownDrafts(){
    try{
        return Promise.resolve(window.ensureDiagnosticsModule()).then(() => window.clearAllShowdownDraftKeys() === true).catch(() => false);
    }catch(_error){
        return Promise.resolve(false);
    }
}

/* r89 Sacked (Codex C3): a Showdown with an accepted sacked season has finished, so END SHOWDOWN never ends it early (the Rules
   refuse that too). Settings closes and hands it to Terminal Close, the same proven close the Champion screen runs: it saves the
   Showdown as completed (sacked) for both players. When this phone has no live session for it, the Champion screen's own
   close panel says what to do (reconnect, then it saves). The active Showdown and its drafts stay until that close lands. */
async function finishSettingsSackedShowdown(name){
    closeSettings(false);
    await window.CareerModeSharedJourneyReady?.();
    const close = window.CareerModeProductionSharedTerminalClose;
    let phase = null;
    try{
        if(close && typeof close.refresh === "function"){
            const current = await close.refresh();
            phase = current && current.phase ? current.phase : null;
            if(phase === "RECOVERY_PENDING" && typeof close.retry === "function"){
                const retried = await close.retry();
                phase = retried && retried.ok === true ? "CLOSED" : phase;
            }
        }
    }catch(_error){
        phase = null;
    }
    if(typeof window.showAppNotice === "function"){
        window.showAppNotice(
            phase === "CLOSED"
                ? `The "${name}" Showdown is saved to Legacy as completed (sacked).`
                : `The "${name}" Showdown has already finished: a manager was sacked. It is not ended early. It saves to Legacy as completed when it closes; open it with CONTINUE CAREER on Home if it has not.`,
            "success",
            8000
        );
    }
    return false;
}

/* r80: a double tap (or a second tap while the first END is still running) joins the END already in flight. */
let settingsEndShowdownInFlight = null;
function endSettingsCurrentShowdown(button){
    if(!settingsEndShowdownInFlight){
        settingsEndShowdownInFlight = runSettingsEndShowdown(button).finally(() => { settingsEndShowdownInFlight = null; });
    }
    return settingsEndShowdownInFlight;
}

async function runSettingsEndShowdown(button){
    const active = getSettingsActiveShowdown();
    if(!active){
        renderSettings();
        return false;
    }

    const name = active.name || "Daniel vs Nik";
    const confirmedSaveId = active && active.identity && active.identity.saveId ? String(active.identity.saveId) : null;
    const confirmedLocalId = active && active.id !== undefined && active.id !== null ? String(active.id) : null;
    const confirmed = await settingsAskConfirm(
        `End the "${name}" Showdown? Ends this Showdown for both players. Legacy keeps it as Ended early. This cannot be undone.`,
        "danger"
    );
    if(confirmed !== true){ return false; }

    if(button){
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
    }

    try{
        await ensureSettingsShowdownStorageAuthority();
        const runtime = window.CareerModeSaveLibraryRuntime;
        const authoritative = runtime && typeof runtime.loadActiveShowdown === "function"
            ? runtime.loadActiveShowdown()
            : null;
        if(!runtime || !authoritative || typeof runtime.clearActiveShowdown !== "function"){
            throw new Error("The current Showdown could not be verified safely.");
        }
        const authoritativeSaveId = authoritative && authoritative.identity && authoritative.identity.saveId
            ? String(authoritative.identity.saveId)
            : null;
        const authoritativeLocalId = authoritative && authoritative.id !== undefined && authoritative.id !== null
            ? String(authoritative.id)
            : null;
        if(
            (confirmedSaveId && authoritativeSaveId !== confirmedSaveId)
            || (!confirmedSaveId && confirmedLocalId !== authoritativeLocalId)
        ){
            throw new Error("The active Showdown changed after you confirmed. Nothing was ended. Review the current Showdown and confirm again.");
        }

        let released;
        try{
            released = await releaseSettingsCurrentShowdownConnection(authoritative);
        }catch(error){
            if(error && error.code === "PERSISTENT_PAIR_SACKED_FINISHED"){ return finishSettingsSackedShowdown(name); }
            throw error;
        }

        if(!runtime.clearActiveShowdown()){
            throw new Error("The Showdown was ended, but it could not be closed here. Tap END SHOWDOWN again; nothing new will be created.");
        }

        await sweepSettingsShowdownDrafts();
        finishSettingsCurrentShowdownDeletion();
        forgetSettingsEndedSession(released && released.endedRivalryId);
        if(typeof window.showAppNotice === "function"){
            window.showAppNotice(
                `Ended the "${name}" Showdown for both players. Legacy keeps it as Ended early.`,
                "success",
                6200
            );
        }
        return true;
    }catch(error){
        if(typeof window.showAppNotice === "function"){
            window.showAppNotice(
                `The Showdown was not ended. ${error && error.message ? error.message : "No saved data was changed."}`,
                "error",
                10000
            );
        }
        return false;
    }finally{
        if(button && button.isConnected){
            button.disabled = false;
            button.removeAttribute("aria-busy");
        }
    }
}

/* r79 PR4 (Nik, 2026-10-17): the START REAL CAREER row and the SHOW TEST SHOWDOWNS AGAIN switch are gone from Settings.
   The first real START (the one-time checkmark on the seasons screen) writes the career start marker; old test games stay
   stored and are never shown. The ACCOUNT panel's pairing rows (Paired with ..., UNPAIR)
   are js/showdownModes.js. */

// R99-01 (Nik 2026-11-23): the clubhouse look, on this device only. Wooden is the brown wood and marble the rooms were painted
// in; Platinum (key "silver"), Black Steel and Graphite are the same rooms recoloured, with Daniel and Nik untouched. index.html
// applies the pick before anything paints (window.cmsClubhouse) and keeps it in this browser; nothing is read from or written
// to Firestore. Names Nik gave them (2026-11-23): Wooden Clubhouse (the rooms as painted), Platinum Clubhouse (key "silver"; Nik renamed
// it from Silver on 2026-11-24, HO-161), Black Steel
// Clubhouse (key "black") and Graphite Clubhouse (key "matte"); Ruby Clubhouse (key "ruby", Nik's name 2026-11-25) is its own painting
// in red marble and oxblood leather; Emerald Clubhouse (key "emerald", 2026-11-26) is its own painting in malachite and
// bottle-green leather; Lapis Clubhouse (key "lapis", 2026-11-26) is its own painting in lapis lazuli and hand-tooled lapis-blue
// leather in the spirit of a Persian carpet; Rose Quartz Clubhouse (key "rosequartz", 2026-11-27) is its own painting in book-matched
// rose quartz, plum velvet and plum-black fluted wood, with brushed rose gold; Turquoise Clubhouse (key "turquoise", 2026-11-28) is its own painting in book-matched
// Persian turquoise, black volcanic stone with fiery veins, near-black walnut and deep teal velvet, with brushed platinum. Each has one line on what the room is made of.
const SETTINGS_CLUBHOUSE_THEMES = [
    ["current", "Wooden Clubhouse", "Walnut panels and marble under warm lamplight, as the rooms were painted."],
    ["silver", "Platinum Clubhouse", "Bright brushed platinum panels under cool night light."],
    ["black", "Black Steel Clubhouse", "Brushed gunmetal and black marble, caught by gold lamplight."],
    ["matte", "Graphite Clubhouse", "Velvet matte graphite with satin titanium, quiet and deep under warm lamps."],
    ["ruby", "Ruby Clubhouse", "Red Rosso Levanto marble, oxblood leather and antique gold."],
    ["emerald", "Emerald Clubhouse", "Polished malachite, bottle-green leather and dark walnut, with satin brass."],
    ["lapis", "Lapis Clubhouse", "Honed lapis lazuli and hand-tooled blue leather, with ebony and satin gold."],
    ["rosequartz", "Rose Quartz Clubhouse", "Book-matched rose quartz slabs, plum-black fluted wood and brushed rose gold."],
    ["amethyst", "Amethyst Clubhouse", "Amethyst slabs, woven carbon fibre and cool brushed platinum, crest in stone."],
    ["viola", "Viola Clubhouse", "Calacatta Viola marble, carved bull columns and brushed platinum with diamonds."],
    ["turquoise", "Turquoise Clubhouse", "Book-matched Persian turquoise, black volcanic stone and brushed platinum."]
];

// r101 (Nik 2026-12-01, 10:43 PM Boston): the clubhouse is the main thing in Settings, at the top. A showcase shows the Home
// lounge and the slab of whichever clubhouse is being looked at, before it is chosen; each of the eleven choices is painted in
// its own slab and colours; each clubhouse has a real description (the old line about every device having its own pick is gone). Nik:
// keep it clean. Colours come from each clubhouse's own palette (tools/clubhouse-themes/finish.py): panel, metal edge, stone.
const SETTINGS_CLUBHOUSE_SHOWCASE = {
    current: { panel: "#1c130c", metal: "#d9b15f", stone: "#4a3220",
        about: "The original lounge, exactly as it was first painted. Dark walnut walls, a black marble desk and brown leather armchairs, with brass lamps glowing low beside the stadium glass. Warm, lived-in and familiar: a manager's office after the final whistle." },
    silver: { panel: "#25282d", metal: "#d6d9de", stone: "#cfd1d4",
        about: "The brightest room in the collection. Brushed platinum panels and white veined marble catch the cool night light from the pitch, while warm lamps keep the corners soft. Crisp and clean, with gold saved for what matters: winners, trophies and the leading score." },
    black: { panel: "#0a0b0d", metal: "#f0c457", stone: "#17181a",
        about: "A lounge built for night matches. Brushed gunmetal walls and polished black marble are so dark the room almost disappears, until small, sharp gold lamps pick out every edge. Sleek, serious and cinematic." },
    matte: { panel: "#202124", metal: "#c6cace", stone: "#3d3e41",
        about: "Quiet, deep and modern. Matte graphite with a soft velvet finish, trimmed in satin titanium. Nothing glints and nothing shouts: a calm lounge in shades of charcoal, lit only by warm lamps." },
    ruby: { panel: "#2a0a10", metal: "#c9a054", stone: "#7a1626",
        about: "The boldest room in the collection. Red Rosso Levanto marble, struck with white veins like lightning, runs from the walls to the desk. Oxblood leather armchairs and antique gold lamps make it warm, rich and impossible to miss." },
    emerald: { panel: "#0f2e20", metal: "#c9a95c", stone: "#17603f",
        about: "A private members' club in green stone. Polished malachite, banded like the rings of a tree, frames the windows and lines the desk. Bottle-green leather, dark walnut and satin brass give it an old-money calm." },
    lapis: { panel: "#10265a", metal: "#dfc074", stone: "#1f3a93",
        about: "The richest blue in the game. Honed lapis lazuli, deep ultramarine flecked with gold, beside hand-tooled blue leather patterned like a Persian carpet. Ebony and satin gold finish a room that feels royal and still." },
    rosequartz: { panel: "#44203e", metal: "#e2aca6", stone: "#b9718e",
        about: "Soft stone with a dark edge. Book-matched slabs of rose quartz glow pink under the lamps, set against plum-black fluted wood and plum velvet armchairs. Brushed rose gold replaces brass everywhere: romantic, but never sweet." },
    amethyst: { panel: "#2c2052", metal: "#d6d3e2", stone: "#4a368c",
        about: "A midnight members' lounge. Clear violet amethyst lines the walls, with woven carbon fibre and cool brushed platinum, and the club crest set in stone. Sharp, modern and made for late nights." },
    viola: { panel: "#352c46", metal: "#d8d6e0", stone: "#d9d3dc",
        about: "A palace hotel in white marble. Calacatta Viola, cool white with wine-coloured veins, rises into carved columns crowned with bulls in the spirit of Persepolis. Aubergine velvet, ebony and brushed platinum set with diamonds: the most regal room of all." },
    turquoise: { panel: "#0e3640", metal: "#d8dade", stone: "#2f8796",
        about: "Cool stone, hot veins. Book-matched Persian turquoise walls meet black volcanic stone shot through with fiery red. Deep teal velvet, near-black walnut and brushed platinum make it the most striking contrast in the collection." }
};

// The showcase art is the clubhouse's own Home lounge and slab, read with fetch and shown from a blob: URL, because the
// clubhouse script (index.html) rewrites every plates-hc address it sees to the clubhouse in use, and here the player must see
// the one they are looking at. Same-origin pictures only; nothing touches Firestore. A failed read leaves the colours showing.
const settingsClubhouseArt = new Map();
function settingsClubhouseArtUrl(key, file){
    return `visual-assets/v10_1/plates-hc/${key === "current" ? "" : `${key}/`}${file}`;
}
function loadSettingsClubhouseArt(key, file){
    const url = settingsClubhouseArtUrl(key, file);
    if(!settingsClubhouseArt.has(url)){
        const read = typeof window.fetch === "function" && typeof URL.createObjectURL === "function"
            ? window.fetch(url, { cache: "force-cache" })
                .then(response => { if(!response.ok){ throw new Error(String(response.status)); } return response.blob(); })
                .then(blob => URL.createObjectURL(blob))
            : Promise.reject(new Error("no fetch"));
        settingsClubhouseArt.set(url, read.catch(() => { settingsClubhouseArt.delete(url); return ""; }));
    }
    return settingsClubhouseArt.get(url);
}
function paintSettingsClubhouseArt(node, key, file, apply){
    if(!node.dataset){ node.dataset = {}; }
    node.dataset.art = `${key}/${file}`;
    void loadSettingsClubhouseArt(key, file).then(src => {
        if(src && node.dataset.art === `${key}/${file}`){ apply(src); }
    });
}

function setSettingsClubhouseColours(node, look){
    if(!node.style || typeof node.style.setProperty !== "function"){ return; }
    node.style.setProperty("--ch-panel", look.panel);
    node.style.setProperty("--ch-metal", look.metal);
    node.style.setProperty("--ch-stone", look.stone);
}

let settingsClubhouseLooking = "";
function settingsClubhouseInUse(){
    return window.cmsClubhouse ? window.cmsClubhouse.theme() : "current";
}
function createClubhouseShowcase(){
    const panel = createSettingsPanel("CLUBHOUSE", "CHOOSE YOUR CLUBHOUSE", "");
    panel.classList.add("settingsClubhouseShowcase");
    const inUse = settingsClubhouseInUse();
    if(!SETTINGS_CLUBHOUSE_SHOWCASE[settingsClubhouseLooking]){ settingsClubhouseLooking = inUse; }

    const stage = createSettingsElement("div", "settingsClubhouseStage");
    const picture = createSettingsElement("div", "settingsClubhousePicture");
    const img = createSettingsElement("img", "");
    img.decoding = "async";
    picture.append(img);
    const info = createSettingsElement("div", "settingsClubhouseInfo");
    const name = createSettingsElement("h4", "settingsClubhouseName");
    name.id = "settingsClubhouseName";
    const line = createSettingsElement("p", "settingsClubhouseLine");
    const about = createSettingsElement("p", "settingsClubhouseAbout");
    const action = createSettingsElement("div", "settingsClubhouseAction");
    info.append(name, line, about, action);
    stage.append(picture, info);

    const picker = createSettingsElement("div", "settingsClubhousePicker");
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "The eleven clubhouses");
    const choices = SETTINGS_CLUBHOUSE_THEMES.map(([key, label]) => {
        const look = SETTINGS_CLUBHOUSE_SHOWCASE[key];
        const choice = createSettingsElement("button", "settingsClubhouseChoice");
        choice.type = "button";
        choice.dataset.clubhouseChoice = key;
        setSettingsClubhouseColours(choice, look);
        const swatch = createSettingsElement("span", "settingsClubhouseSwatch");
        swatch.setAttribute("aria-hidden", "true");
        paintSettingsClubhouseArt(swatch, key, "TILE_SLAB_HC_V1_512.webp", src => { swatch.style.backgroundImage = `url("${src}")`; });
        const word = createSettingsElement("span", "settingsClubhouseChoiceName", label.replace(/ Clubhouse$/, ""));
        choice.append(swatch, word);
        choice.addEventListener("click", () => {
            settingsClubhouseLooking = key;
            show();
            // On a phone the choices sit under the picture: bring the picture back into view so the pick is seen.
            const top = stage.getBoundingClientRect().top;
            if(top < 0 && typeof stage.scrollIntoView === "function"){
                // The app's own Reduce Motion choice wins over the device (Codex #1687).
                const calm = Boolean(getSettingsMotionState()?.effectiveReduced);
                stage.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
            }
        });
        picker.append(choice);
        return choice;
    });

    function show(){
        const key = settingsClubhouseLooking;
        const theme = SETTINGS_CLUBHOUSE_THEMES.find(([k]) => k === key) || SETTINGS_CLUBHOUSE_THEMES[0];
        const look = SETTINGS_CLUBHOUSE_SHOWCASE[theme[0]];
        const current = settingsClubhouseInUse();
        setSettingsClubhouseColours(stage, look);
        stage.dataset.clubhouse = theme[0];
        stage.style.backgroundImage = "";
        paintSettingsClubhouseArt(stage, theme[0], "ENV_SLAB_HC_V1_1X.webp", src => { stage.style.backgroundImage = `url("${src}")`; });
        img.removeAttribute?.("src");
        img.alt = `The Home lounge in the ${theme[1]}`;
        picture.classList.remove?.("isLoaded");
        paintSettingsClubhouseArt(img, theme[0], "ENV_HOME_PLATE_HC_V3_1X.webp", src => {
            img.onload = () => picture.classList.add("isLoaded");
            img.src = src;
        });
        name.textContent = theme[1];
        line.textContent = theme[2];
        about.textContent = look.about;
        action.replaceChildren();
        if(theme[0] === current){
            action.append(createSettingsElement("span", "settingsClubhouseInUse", "IN USE"));
        }else{
            const choose = createSettingsElement("button", "menuButton primaryButton settingsClubhouseChoose", `CHOOSE ${theme[1].toUpperCase()}`);
            choose.type = "button";
            choose.disabled = !window.cmsClubhouse;
            choose.addEventListener("click", () => {
                if(!window.cmsClubhouse){ return; }
                const now = window.cmsClubhouse.set(theme[0]);
                settingsClubhouseLooking = now;
                show();
                // The CHOOSE button is gone now: keep focus inside Settings on this clubhouse's own choice (Codex #1687).
                choices.find(choice => choice.dataset.clubhouseChoice === now)?.focus?.({ preventScroll: true });
                if(typeof window.showAppNotice === "function"){
                    window.showAppNotice(`${theme[1]} is on.`, "success", 2500);
                }
            });
            action.append(choose);
        }
        for(const choice of choices){
            const k = choice.dataset.clubhouseChoice;
            choice.setAttribute("aria-pressed", String(k === theme[0]));
            if(k === current){ choice.setAttribute("data-in-use", ""); }else{ choice.removeAttribute?.("data-in-use"); }
            choice.setAttribute("aria-label", `${SETTINGS_CLUBHOUSE_THEMES.find(([x]) => x === k)[1]}${k === current ? ", in use" : ""}`);
        }
    }
    show();
    panel.append(stage, picker);
    return panel;
}

function createDataPanel(){
    const live = getSettingsLiveShowdown();
    const active = live ? live.showdown : null;
    const online = isSettingsOnlineCareer();
    const historyText = online ? getSettingsOnlineHistoryText() : settingsCompletedCountText(getSettingsLegacyHistory().length);
    const panel = createSettingsPanel(
        "CAREER DATA",
        "SHOWDOWN DATA",
        "End the current Showdown. Your player and device stay set up."
    );
    panel.classList.add("settingsDataPanel");

    const info = createSettingsElement("div", "settingsInfoGrid");
    const historyRow = createSettingsInfoRow("HISTORY", historyText, "settingsHistoryCount");
    info.append(
        createSettingsInfoRow(
            "CURRENT SHOWDOWN",
            active ? `${active.name || "Unnamed Showdown"} · ${live.status}` : "None"
        ),
        historyRow
    );

    const actions = createSettingsElement("div", "settingsOfflineActions settingsDataActions");
    if(active){
        const endCurrent = createSettingsElement(
            "button",
            "menuButton dangerButton settingsDeleteCurrentShowdown",
            "END SHOWDOWN"
        );
        endCurrent.type = "button";
        endCurrent.addEventListener("click", () => void endSettingsCurrentShowdown(endCurrent));
        actions.appendChild(endCurrent);
    }

    const note = createSettingsElement(
        "p",
        "settingsDataNote",
        active
            ? "END SHOWDOWN ends it for both players. Legacy keeps it as Ended early. Your player, device, Legacy and settings stay."
            : "No Showdown in progress. Your finished Showdowns are on the History screen."
    );

    if(active){ panel.append(info, actions, note); }else{ panel.append(info, note); }
    return panel;
}

function renderSettings(){
    ensureSettingsDialog();
    if(!settingsContent){ return; }

    const fragment = document.createDocumentFragment();
    fragment.append(
        createClubhouseShowcase(),
        createApplicationPanel(),
        createMotionPanel(),
        createOfflinePanel(),
        createDataPanel()
    );
    // DONE may live in the content grid (placeSettingsFooter); hand it back to the dialog first so the rebuild keeps it.
    const keptFooter = settingsDialog?.querySelector?.(".settingsFooter");
    if(keptFooter && keptFooter.parentElement === settingsContent && typeof settingsDialog.append === "function"){ settingsDialog.append(keptFooter); }
    settingsContent.replaceChildren(fragment);
    window.CareerModeRulesSettingsV10?.refreshSettings();
    placeSettingsFooter();
}

// Studio Small Axe (Nik 2026-11-04, "Move both"): on the desktop Settings plate DONE sits in the panel grid's
// last row, right-aligned under the cards, instead of floating in the screen corner. Other layouts keep it in the dialog.
// Under 700px tall (1366x640, 1280x650) the extra grid row made the panels an inner scroller and squeezed the motion card,
// so short desktops keep DONE where it was.
const SETTINGS_FOOTER_IN_GRID_QUERY = "(min-width: 1200px) and (min-height: 700px) and (min-aspect-ratio: 3/2) and (orientation: landscape)";
let settingsFooterQuery = null;

function placeSettingsFooter(){
    if(!settingsDialog || !settingsContent){ return; }
    const footer = settingsDialog.querySelector(".settingsFooter");
    if(!footer){ return; }
    if(!settingsFooterQuery && typeof window.matchMedia === "function"){
        settingsFooterQuery = window.matchMedia(SETTINGS_FOOTER_IN_GRID_QUERY);
        const onChange = () => placeSettingsFooter();
        if(typeof settingsFooterQuery.addEventListener === "function"){ settingsFooterQuery.addEventListener("change", onChange); }
        else if(typeof settingsFooterQuery.addListener === "function"){ settingsFooterQuery.addListener(onChange); }
    }
    const inGrid = Boolean(settingsFooterQuery?.matches);
    footer.toggleAttribute?.("data-sa-in-grid", inGrid);
    if(typeof settingsContent.append !== "function" || typeof settingsDialog.append !== "function"){ return; }
    if(inGrid){
        if(footer.parentElement !== settingsContent || footer !== settingsContent.lastElementChild){ settingsContent.append(footer); }
    }else if(footer.parentElement !== settingsDialog || footer !== settingsDialog.lastElementChild){
        settingsDialog.append(footer);
    }
}

function getSettingsFocusRestoreSelector(){
    const active = document.activeElement;
    if(!settingsContent || !(active instanceof HTMLElement) || !settingsContent.contains(active)){
        return "";
    }
    if(active.matches(".settingsMotionChoice")){
        return `.settingsMotionChoice[data-motion-choice="${active.dataset.motionChoice}"]`;
    }
    for(const selector of [
        ".settingsAudioToggle",
        ".settingsOfflineInstallButton",
        ".settingsOfflineUpdateButton",
        ".settingsApplicationUpdateButton"
    ]){
        if(active.matches(selector)){ return selector; }
    }
    return "";
}

function getSettingsFocusableElements(){
    if(!settingsDialog){ return []; }
    return Array.from(settingsDialog.querySelectorAll(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
    )).filter(element => !element.classList.contains("hidden") && element.tabIndex !== -1);
}

function handleSettingsKeydown(event){
    if(!settingsOverlay || settingsOverlay.classList.contains("hidden")){
        return;
    }

    if(event.key === "Escape"){
        event.preventDefault();
        closeSettings();
        return;
    }

    if(event.key !== "Tab"){
        return;
    }

    const focusable = getSettingsFocusableElements();
    if(!focusable.length){
        event.preventDefault();
        settingsDialog.focus();
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if(event.shiftKey && document.activeElement === first){
        event.preventDefault();
        last.focus();
    }else if(!event.shiftKey && document.activeElement === last){
        event.preventDefault();
        first.focus();
    }
}

function ensureSettingsDialog(){
    if(settingsOverlay && settingsOverlay.isConnected){
        return settingsOverlay;
    }

    const overlay = createSettingsElement("div", "settingsOverlay hidden");
    overlay.id = "settingsOverlay";
    overlay.setAttribute("aria-hidden", "true");

    const dialog = createSettingsElement("section", "settingsDialog");
    dialog.id = "settingsDialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "settingsTitle");
    dialog.tabIndex = -1;

    const header = createSettingsElement("header", "settingsHeader");
    const heading = createSettingsElement("div", "settingsHeading");
    heading.append(
        createSettingsElement("span", "settingsEyebrow", "CAREER MODE SHOWDOWN"),
        createSettingsElement("h2", "", "SETTINGS")
    );
    heading.querySelector("h2").id = "settingsTitle";

    const close = createSettingsElement("button", "settingsClose", "×");
    close.id = "settingsClose";
    close.type = "button";
    close.setAttribute("aria-label", "Close Settings");
    close.addEventListener("click", () => closeSettings());
    header.append(heading, close);

    const content = createSettingsElement("div", "settingsContent");
    content.id = "settingsContent";

    const footer = createSettingsElement("footer", "settingsFooter");
    const done = createSettingsElement("button", "menuButton", "DONE");
    done.type = "button";
    done.addEventListener("click", () => closeSettings());
    footer.appendChild(done);

    dialog.append(header, content, footer);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    overlay.addEventListener("pointerdown", event => {
        if(event.target === overlay){
            closeSettings();
        }
    });
    overlay.addEventListener("keydown", handleSettingsKeydown);

    settingsOverlay = overlay;
    settingsDialog = dialog;
    settingsContent = content;
    return overlay;
}

function setSettingsBackgroundInert(inert){
    const app = document.getElementById("app");
    if(!app){ return; }
    if(inert){
        app.setAttribute("inert", "");
        app.setAttribute("aria-hidden", "true");
    }else{
        app.removeAttribute("inert");
        app.removeAttribute("aria-hidden");
    }
}

function openSettings(){
    ensureSettingsDialog();
    settingsOfflineGuidance = "";
    if(isSettingsOnlineCareer()){ refreshSettingsOnlineHistory(); }
    renderSettings();
    refreshSettingsPartnerMeter();

    settingsPreviousFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    settingsOverlay.classList.remove("hidden");
    settingsOverlay.setAttribute("aria-hidden", "false");
    setSettingsBackgroundInert(true);
    window.CareerModeV10Screens?.expect?.("settingsOverlay");
    window.CareerModeRulesSettingsV10?.openSettings();

    window.requestAnimationFrame(() => {
        if(settingsDialog && !settingsOverlay.classList.contains("hidden")){
            settingsDialog.focus();
        }
    });
}

function closeSettings(restoreFocus = true){
    if(!settingsOverlay){ return; }
    settingsOverlay.classList.add("hidden");
    settingsOverlay.setAttribute("aria-hidden", "true");
    setSettingsBackgroundInert(false);
    window.CareerModeRulesSettingsV10?.closeSettings();

    if(restoreFocus && settingsPreviousFocus && settingsPreviousFocus.isConnected){
        settingsPreviousFocus.focus();
    }
    settingsPreviousFocus = null;
    settingsOfflineGuidance = "";
}

function initializeSettings(){
    ensureSettingsDialog();
    window.loadRuntimeScript("rules-settings-v10", "js/rulesSettingsV10.js", () => Boolean(window.CareerModeRulesSettingsV10)).then(() => window.CareerModeRulesSettingsV10.install()).catch(() => { window.CareerModeV10Screens?.settle?.("settingsOverlay"); });

    if(!settingsPreferenceListenerBound){
        settingsPreferenceListenerBound = true;
        window.addEventListener("career-mode-preferences-change", event => {
            if(settingsOverlay && !settingsOverlay.classList.contains("hidden")){
                renderSettings();
                if(event && event.detail && event.detail.source === "user"){
                    focusSelectedSettingsMotionChoice();
                }else if(event && event.detail && event.detail.source === "menu-feedback"){
                    focusSettingsControl(".settingsAudioToggle");
                }
            }
        });
    }

    if(!settingsOfflineListenerBound){
        settingsOfflineListenerBound = true;
        window.addEventListener("career-mode-offline-state-change", () => {
            if(settingsOverlay && !settingsOverlay.classList.contains("hidden")){
                const focusSelector = getSettingsFocusRestoreSelector();
                refreshSettingsOfflinePanel();
                if(focusSelector){ focusSettingsControl(focusSelector); }
            }
        });
    }
}

window.initializeSettings = initializeSettings;
window.openSettings = openSettings;
window.closeSettings = closeSettings;
window.renderSettings = renderSettings;

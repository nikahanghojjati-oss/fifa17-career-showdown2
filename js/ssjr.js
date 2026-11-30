(function(root){
  "use strict";
  const load=root.loadRuntimeScript;
  if(typeof load!=="function")return;
  // R92-05: one install per module; a failed one is forgotten, so the Shared Journey chain below can ask for it again.
  const installs=new Map();
  const install=(id,path,key)=>{if(installs.has(id))return installs.get(id);
    const run=load(id,path,()=>root[key]).then(()=>{const api=root[key];if(!api||typeof api.install!=="function")throw new Error(`${path} loaded without an installable ${key} API.`);api.install();return api;});
    installs.set(id,run);run.catch(()=>{if(installs.get(id)===run)installs.delete(id);});return run;};
  const prepare=(items)=>items.reduce((chain,[id,path,key])=>chain.then(()=>load(id,path,()=>root[key]).then(()=>{const api=root[key];if(!api)throw new Error(`${path} loaded without its expected ${key} API.`);return api;})),Promise.resolve());
  // Settings > FULL MOTION must win over a device that asks for reduced motion (CSS media rules and direct matchMedia reads, frozen Team V scripts included). Requested before any screen module.
  load("full-motion-honor","js/fullMotionHonor.js",()=>root.CareerModeFullMotionHonor).then(()=>root.CareerModeFullMotionHonor.install()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Full motion preference honouring unavailable.",error));
  const params=root.location?new URLSearchParams(root.location.search):new URLSearchParams();
  const acceptanceEnabled=params.get("ssjr-acceptance")==="1";
  const witnessEnabled=acceptanceEnabled&&params.get("ssjr-witness")==="1";
  const physicalEnabled=acceptanceEnabled&&!witnessEnabled&&params.get("ssjr-physical")==="1";
  const ssjrTestEnabled=params.get("ssjr")==="1";
  // JOB-24: Team V's screen loader and navigation bar, once the browser is idle (independent of the chain below).
  const v10=()=>load("v10-screens","js/v10Screens.js",()=>root.CareerModeV10Screens).then(()=>{root.CareerModeV10Screens.install();deferSkins();}).then(()=>load("v10-home-screens","js/homeScreensV10.js",()=>root.CareerModeHomeScreensV10)).then(()=>root.CareerModeHomeScreensV10.install()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Team V screens unavailable.",error));
  // r90 W8 (Home first, Nik 2026-11-07: "speed up the loading time"): the Team V files of the screens Home does not show
  // (Start/League/Showdown Home, Club Assignment, Transfer War, Season Results/Final Winner/Standings) are asked for only once the
  // startup loading screen has handed Home over, then when the browser is idle, so they no longer share the first load with Home.
  // A screen opened before its file has arrived (a quick tap, or a reload resuming into a live game) is held under the loading
  // screen and asks for that file at once (js/v10Screens.js defer()). once(): one load each; a failed one may be asked for again.
  const once=fn=>{let p=null;return()=>p||(p=Promise.resolve().then(fn).then(ok=>{if(!ok)p=null;return ok;}));};
  let resultsReady=false;
  const resultsV10=once(()=>load("v10-season-final","js/seasonFinalV10.js",()=>root.CareerModeSeasonFinalV10).then(()=>root.CareerModeSeasonFinalV10.install()).then(ok=>{resultsReady=ok===true;return ok;}).catch(error=>root.console?.warn?.("[Career Mode Showdown] Results visuals unavailable.",error)));
  // Bounded like the startup cap: after 20 s they load anyway.
  const handedOver=()=>new Promise(resolve=>{let n=0;const check=()=>{const el=root.document&&root.document.getElementById("loadingScreen");if(++n>200||root.careerModeHomeHold===0&&(!el||el.hidden))resolve();else root.setTimeout(check,100);};check();});
  const afterHome=fn=>handedOver().then(()=>typeof root.requestIdleCallback==="function"?root.requestIdleCallback(()=>fn(),{timeout:1500}):root.setTimeout(fn,200));
  // The Reus Gate (r75; owner, 2026-10-13: the old or half-loaded Home flashed for seconds as the Reus loading screen left on a slow
  // or cold start). Home is the first screen, so its Team V look starts loading at once instead of on idle, and js/app.js keeps the
  // loading screen up until Home is really ready, judged by ready signals and never by a fixed time: the Team V Home has mounted
  // (its stylesheets loaded first, js/v10Screens.js), the fonts are ready, every Home picture is decoded and data-v10-pending has
  // cleared. careerModeHomeHold: 1 = Home on its way (set by js/app.js when it requests this file), 0 = ready, or failed (the app's
  // own Home is then never lost). js/app.js keeps its minimum display time and hands over anyway at its safety cap (15 s).
  const checkHome=async()=>{
    const doc=root.document,host=doc&&doc.getElementById("mainMenu"),V=root.CareerModeV10Screens;
    if(!host||typeof root.getActiveScreenName!=="function"||root.getActiveScreenName()!=="mainMenu"||!V||!V.isMounted("mainMenu"))return;
    const settled=node=>new Promise(resolve=>{node.addEventListener("load",resolve,{once:true});node.addEventListener("error",resolve,{once:true});});
    // Home's own sheets (the kit and Home's CSS): one still on its way is waited for; one whose request already ended has nothing to wait for.
    const sheets=[...V.KIT.styles,...(root.CareerModeHomeScreensV10?.HOME_CSS||[])].map(file=>V.BASE+file);
    const done=link=>Boolean(link.sheet)||(typeof root.performance?.getEntriesByName==="function"&&root.performance.getEntriesByName(link.href).length>0);
    await Promise.all([...doc.querySelectorAll("link[data-v10-style]")].filter(link=>sheets.includes(link.getAttribute("data-v10-style"))&&!done(link)).map(settled));
    if(doc.fonts&&doc.fonts.ready)await doc.fonts.ready;
    // Home's plate and phone heroes are CSS backgrounds: each one a shown Home element paints (from an image-set, the one this
    // screen's density picks; Chromium reports its densities as dppx) is decoded too, with the <img> pictures.
    const dpr=root.devicePixelRatio||1,plates=new Set();
    for(const el of [host,...host.querySelectorAll("*")]){
      if(!el.getClientRects().length)continue;
      const bg=root.getComputedStyle(el).backgroundImage;
      if(!bg||!bg.includes("url("))continue;
      const urls=[...bg.matchAll(/url\("?([^")]+)"?\)\s*(?:([\d.]+)(?:x|dppx))?/g)].map(m=>({url:m[1],x:Number(m[2]||0)})).filter(e=>!e.url.startsWith("data:"));
      if(/image-set\(/.test(bg)&&urls.length>1){const set=urls.slice().sort((a,b)=>a.x-b.x);plates.add((set.find(e=>e.x>=dpr)||set[set.length-1]).url);}
      else urls.forEach(e=>plates.add(e.url));
    }
    const decode=img=>typeof img.decode==="function"?img.decode().catch(()=>img.complete?null:settled(img)):null;
    await Promise.all([...[...plates].map(url=>{const img=new root.Image();img.src=url;return decode(img);}),...[...host.querySelectorAll("img")].map(decode)]);
    while(host.hasAttribute("data-v10-pending")&&root.getActiveScreenName()==="mainMenu")await new Promise(resolve=>root.setTimeout(resolve,50));
    // r87: Home's top bar (navigation, account chips and, once the soundtrack has started, its music dock) is part of Home. The
    // bar mounts behind the loading screen (js/v10Screens.js); Home is handed over only once it is there, so it no longer pops in
    // during the crossfade.
    if(typeof V.mountNav==="function")await V.mountNav().catch(()=>null);
    await Promise.resolve(load("v10-music-dock","js/musicDockV10.js",()=>Boolean(root.CareerModeMusicDockV10))).catch(()=>null);
    while(root.CareerModeMusicDockV10?.state?.().started&&!doc.getElementById("cmsMusicDockTop")&&root.getActiveScreenName()==="mainMenu")await new Promise(resolve=>root.setTimeout(resolve,50));
  };
  // The checks are bounded by the same 15 s as js/app.js, so a picture request that never ends cannot hold back what follows Home.
  const reusGate=async()=>Promise.race([checkHome(),new Promise(resolve=>root.setTimeout(resolve,15e3))]);
  // r79 (PR #901): a reload with Daniel's unfinished pre-pair shell keeps the loading screen up until the entry has put WAITING
  // back over the locked league wheel, so neither Home nor the bare wheel flashes first. No pending pre-pair shell: no wait.
  // Codex #904 (P1): the wait lasts until that recovery settles (the entry itself lets go at once for a player who is signed
  // out, offline or still choosing), bounded only by js/app.js's overall startup cap (15 s from the start of the page load). A
  // shorter deadline of its own (it was 3 s) let Home show while the identity was still restoring and then jump to the wheel.
  let entryInstalled=null;const entryReady=new Promise(resolve=>{entryInstalled=resolve;});
  // PR #901: the marker is read first, synchronously and locally (no Firebase read), so a startup with nothing pending never waits
  // for the entry to load. Only a pre-pair shell can resume onto the wheel: the active shared shell's setupPending marker with no
  // league, clubs or seasons on it, and not a shell this device already saw paired (careerModeShowdown.pairedShell.v1, written by
  // js/persistentNikDanielPair.js when the pair went ACTIVE), so a reload mid-Showdown gets no extra time. Before the shell is
  // known, this tab's pending flag reads the active save locally (js/storage.js). One deadline bounds the whole wait.
  const pendingShell=()=>{let s=null;try{s=typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){s=null;}
    if(!s){let flag=false;try{flag=root.sessionStorage?.getItem("careerModeShowdown.sharedJourneyPending.v1")==="1";}catch(_error){flag=false;}if(!flag)return false;try{s=typeof root.readSaveLibraryActive==="function"?root.readSaveLibraryActive():null;}catch(_error){s=null;}if(!s)return false;}
    if(!(s.sharedJourney&&s.sharedJourney.mode==="shared"&&s.sharedJourney.setupPending===true)||s.selectedLeague||(s.clubs&&(s.clubs.playerOne||s.clubs.playerTwo))||(Array.isArray(s.rounds)&&s.rounds.length))return false;
    let paired=null;try{paired=typeof root.readStorageValue==="function"?root.readStorageValue("careerModeShowdown.pairedShell.v1"):null;}catch(_error){paired=null;}
    return !(paired&&s.identity&&paired===s.identity.saveId);};
  const STARTUP_CAP_MS=15e3,startupCapLeft=()=>{let now=0;try{now=root.performance&&typeof root.performance.now==="function"?root.performance.now():0;}catch(_error){now=0;}return Math.max(0,STARTUP_CAP_MS-now);};
  const resumeGate=async()=>{if(!pendingShell())return;const deadline=new Promise(resolve=>root.setTimeout(resolve,startupCapLeft()));const entry=await Promise.race([entryReady,deadline]);const resume=entry&&typeof entry.startupResume==="function"?entry.startupResume():null;if(resume)await Promise.race([Promise.resolve(resume).catch(()=>null),deadline]);};
  // r79 gallery: a reload in a live Showdown (this tab's careerModeShowdown.liveGame.v1 flag, js/productionSharedJourneyEntry.js)
  // is taken back into the game by js/onlinePlayerIdentity.js (Studio Z3) once the identity and the pair are ready. The hold above
  // let go first (that shell is already paired), so Home showed for 0.7-1.0 s, with a Remote Joining flicker, before the league
  // wheel; only the 2.7 s splash minimum hid it without reduced motion. The loading screen now stays until that resume has left
  // Home, the flag is dropped (pair no longer playing), the resume let go (careerModeTabResumeLetGo: failed or gave up), the
  // identity cannot resume (signed out, offline, choosing), or a screen that needs the player is up (GET READY, the identity card,
  // or a Remote Joining card settled on a session that is not active, e.g. hosting for the partner
  // again after the 4-hour session ended; its first, unresolved frame is part of the resume), bounded by js/app.js's 15 s startup cap.
  const liveGameHeld=()=>{try{return root.sessionStorage?.getItem("careerModeShowdown.liveGame.v1")==="1";}catch(_error){return false;}};
  const shownLayer=id=>{const el=root.document&&root.document.getElementById(id);return Boolean(el&&!el.hidden&&!el.classList.contains("hidden"));};
  const liveGameResumeOpen=()=>{
    if(!liveGameHeld()||startupCapLeft()<=0||root.careerModeTabResumeLetGo===true)return false;
    if(typeof root.getActiveScreenName==="function"&&root.getActiveScreenName()!=="mainMenu")return false;
    let current=null;try{current=root.CareerModeOnlinePlayerIdentity?.getState?.()||null;}catch(_error){current=null;}
    if(current&&!["idle","connecting","signing-in","saving-manager","ready"].includes(current.status))return false;
    if(shownLayer("productionSharedJourneyEntryOverlay")||shownLayer("onlinePlayerIdentityOverlay"))return false;
    if(shownLayer("sparkRemoteJoiningOverlay")){let remote=null;try{remote=root.CareerModeSparkRemoteJoining?.getState?.()||null;}catch(_error){remote=null;}if(remote&&remote.busy!==true&&typeof remote.sessionState==="string"&&!["active","unresolved"].includes(remote.sessionState))return false;}
    return true;
  };
  const liveGameGate=async()=>{while(liveGameResumeOpen())await new Promise(resolve=>root.setTimeout(resolve,50));};
  // r100 audit F2 (Nik 2026-11-26): a reload, a resume or a late join that lands on League Roulette kept the loading screen only
  // until it had left Home; it then faded over an empty screen while the 3D board was still being built (its engine, pictures
  // and shaders: seconds on a phone), and a frozen fade showed the empty screen for up to 4 s. It now stays until Select League
  // is really drawn: js/v10Screens.js clears data-v10-pending once the board has drawn its first frame and its V4 room is
  // decoded (or where 3D cannot run, once the plain wheel is). Bounded by the same 15 s startup cap.
  // Phoenix r100 FR8-04 (Fable FR8): the same holds for every game screen a reload lands on (Chamber Men, Prime Pack, Transfer
  // War, Season Results, the Champion screen...): js/v10Screens.js holds a screen (data-v10-pending) until it is drawn, and its
  // own cover cannot come up while this loading screen is still up (vsGateRaise), so letting go on "left Home" showed the held,
  // empty screen with no cover. The loading screen now stays while the screen the resume landed on is held, whichever it is,
  // bounded by the same 15 s startup cap. Home itself is not waited on here (the Reus Gate above already did).
  const leagueHeld=()=>{
    if(startupCapLeft()<=0||typeof root.getActiveScreenName!=="function")return false;
    const id=root.getActiveScreenName();if(!id||id==="mainMenu")return false;
    const el=root.document&&root.document.getElementById(id);return Boolean(el&&el.hasAttribute("data-v10-pending"));
  };
  const leagueGate=async()=>{while(leagueHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
  // r100 B2 (Reus Gate, chase seed 1078 at 300 ms): on a signed-in device whose storage was lost (no Champion note) right
  // after a close, js/productionSharedJourneyEntry.js opens the Showdown Champion after its own checks; the cover dropped onto
  // Home first and the Champion took Home over ~0.2 s later. (A brand-new browser is covered by B2's sign-in card hold.) The loading screen now stays while that run is deciding on Home
  // (championFreshPending), bounded by the same 15 s startup cap. Any other boot has no such run and does not wait.
  const championHeld=()=>{if(startupCapLeft()<=0)return false;try{return root.CareerModeProductionSharedJourneyEntry?.championFreshPending?.()===true;}catch(_error){return false;}};
  const championGate=async()=>{while(championHeld())await new Promise(resolve=>root.setTimeout(resolve,50));};
  root.careerModeHomeHold=1;
  const home=v10().then(reusGate).catch(error=>root.console?.warn?.("[Career Mode Showdown] Reus Gate could not check Home.",error)).then(resumeGate).catch(()=>null).then(liveGameGate).catch(()=>null).then(championGate).catch(()=>null).then(leagueGate).catch(()=>null).then(()=>{root.careerModeHomeHold=0;});
  // r90 (Nik 2026-11-08, "every screen adapts to the device"): js/gfxTier.js once Home is up and the page is idle, so
  // html[data-gfx] and html[data-assets] are set for the 2D screens too (a picked or measured level costs no GPU probe).
  const gfxTier=()=>load("gfx-tier","js/gfxTier.js",()=>root.CareerModeGfxTier).catch(()=>null);
  if(typeof root.requestIdleCallback==="function")root.requestIdleCallback(()=>home.then(gfxTier),{timeout:3000});else root.setTimeout?.(()=>home.then(gfxTier),700);
  // JOB-26: Team V's skin for Start/Join, the League wheel and the Club packs, registered with that loader.
  const v10Setup=once(()=>load("v10-screens","js/v10Screens.js",()=>root.CareerModeV10Screens).then(()=>load("v10-setup","js/v10Setup.js",()=>root.CareerModeV10Setup)).then(()=>root.loadRuntimeStyle?.(...root.CareerModeV10Setup.STYLE)?.catch(()=>null)).then(()=>root.CareerModeV10Setup.install()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Team V setup skin unavailable.",error)));
  // JOB-27: Team V's Transfer War skin for the shared Transfer Challenge (registers with the loader above).
  const v10Transfer=once(()=>load("v10-transfer","js/transferScreenV10.js",()=>root.CareerModeTransferScreenV10).then(()=>root.CareerModeTransferScreenV10.install()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Transfer War visuals unavailable.",error)));
  // JOB-34: Team V's Club Assignment for the club reveal (registers with the loader above; owns clubWheelScreen).
  const v10Club=once(()=>load("v10-club","js/clubScreenV10.js",()=>root.CareerModeClubScreenV10).then(()=>root.CareerModeClubScreenV10.install()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Ball Game visuals unavailable.",error)));
  function deferSkins(){
    const V=root.CareerModeV10Screens;
    if(!V||typeof V.defer!=="function")return;
    V.defer(["createShowdown","leagueWheelScreen","dashboard"],v10Setup);V.defer(["clubWheelScreen"],v10Club);
    V.defer(["transferChallenge"],v10Transfer);V.defer(["seasonEntry","standings"],resultsV10);
    // The Standings tab before Season Results' file (which owns that route) is in: load it, then take its route.
    V.setNavRoute("standings",app=>resultsV10().then(()=>resultsReady?V.navigate("standings",app):app.navigateTo("dashboard")));
  }
  for(const skin of [v10Setup,v10Club,v10Transfer,resultsV10])afterHome(skin);
  // r90 W8 (Home first): the sign-in entry, its local-draw guard and the Firebase runtime start at once, as before. The rest of
  // the Shared Journey chain (Career Start, Season Results, Transfer War, Season Commit, scoring, history, multi-season,
  // reconnect, conflicts, reconciliation, Terminal Close: about 30 files) serves the game screens, not Home, so a device with
  // no unfinished online Showdown asks for it only once Home has been handed over. Everything that needs it waits for it
  // (CareerModeSharedJourneyReady): the game screens (navigateTo), the START/JOIN decision (js/whichShowdownIsLive.js)
  // and Settings' sacked close. A pre-pair shell, a live game in this tab, an unfinished online Showdown on this device, an
  // unreadable save, or a test/acceptance page loads it at startup exactly as before.
  const firebaseRuntime=load("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime);
  const entry=install("ssjr-production-entry","js/productionSharedJourneyEntry.js","CareerModeProductionSharedJourneyEntry").then(api=>{entryInstalled(api);return api;},error=>{entryInstalled(null);throw error;});
  const guard=install("ssjr-production-guard","js/productionSharedJourneyGuard.js","CareerModeProductionSharedJourneyGuard");
  for(const started of [firebaseRuntime,entry,guard])started.catch(()=>null);// reported where the chain awaits them
  const unfinishedOnline=()=>{let s=null;try{s=typeof currentShowdown!=="undefined"&&currentShowdown?currentShowdown:typeof root.readSaveLibraryActive==="function"?root.readSaveLibraryActive():undefined;}catch(_error){return true;}
    if(s===undefined)return true;return Boolean(s&&s.sharedJourney&&s.sharedJourney.mode==="shared"&&s.status!=="Completed");};
  const chainNow=acceptanceEnabled||ssjrTestEnabled||pendingShell()||liveGameHeld()||unfinishedOnline();
  let chainRun=null,settled=false;const chainOnce=async()=>{
    // The same requests as above (in flight or done, so the first run waits on exactly those); on the second run a lost one is
    // asked for again (the loader and install() forget failures).
    const firebaseRuntime=load("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime);
    const entry=install("ssjr-production-entry","js/productionSharedJourneyEntry.js","CareerModeProductionSharedJourneyEntry");
    const guard=install("ssjr-production-guard","js/productionSharedJourneyGuard.js","CareerModeProductionSharedJourneyGuard");
    const seasonResultsRoute=install("ssjr-production-season-results-route","js/productionSharedSeasonResultsRoute.js","CareerModeProductionSharedSeasonResultsRoute");
    const seasonCommit=install("ssjr-production-season-commit","js/productionSharedSeasonCommit.js","CareerModeProductionSharedSeasonCommit");
    const canonicalScoring=(async()=>{
      await seasonCommit;
      await prepare([
        ["ssjr-shared-setup-catalog","js/sharedShowdownCatalog.js","CareerModeSharedShowdownCatalog"],
        ["ssjr-shared-setup-protocol","js/sharedShowdownSetup.js","CareerModeSharedShowdownSetup"],
        ["ssjr-season-results-protocol","js/sharedSeasonResults.js","CareerModeSharedSeasonResults"],
        ["ssjr-season-commit-protocol","js/sharedSeasonCommit.js","CareerModeSharedSeasonCommit"],
        ["ssjr-season-commit-provider","js/sparkSharedSeasonCommit.js","CareerModeSparkSharedSeasonCommit"],
        ["ssjr-canonical-scoring-protocol","js/sharedCanonicalScoring.js","CareerModeSharedCanonicalScoring"],
        ["ssjr-canonical-scoring-provider","js/sparkSharedCanonicalScoring.js","CareerModeSparkSharedCanonicalScoring"]
      ]);
      return install("ssjr-production-canonical-scoring","js/productionSharedCanonicalScoring.js","CareerModeProductionSharedCanonicalScoring");
    })();
    const historyConvergence=(async()=>{
      await canonicalScoring;
      await prepare([
        ["ssjr-history-convergence-protocol","js/sharedHistoryConvergence.js","CareerModeSharedHistoryConvergence"],
        ["ssjr-history-convergence-provider","js/sparkSharedHistoryConvergence.js","CareerModeSparkSharedHistoryConvergence"]
      ]);
      return install("ssjr-production-history-convergence","js/productionSharedHistoryConvergence.js","CareerModeProductionSharedHistoryConvergence");
    })();
    const multiSeason=(async()=>{
      await historyConvergence;
      await prepare([
        ["ssjr-multi-season-protocol","js/sharedMultiSeasonProgression.js","CareerModeSharedMultiSeasonProgression"],
        ["ssjr-multi-season-provider","js/sparkSharedMultiSeasonProgression.js","CareerModeSparkSharedMultiSeasonProgression"]
      ]);
      return install("ssjr-production-multi-season","js/productionSharedMultiSeasonProgression.js","CareerModeProductionSharedMultiSeasonProgression");
    })();
    const journeyReconnect=(async()=>{
      await multiSeason;
      await prepare([["ssjr-journey-reconnect-protocol","js/sharedJourneyReconnect.js","CareerModeSharedJourneyReconnect"]]);
      return install("ssjr-production-journey-reconnect","js/productionSharedJourneyReconnect.js","CareerModeProductionSharedJourneyReconnect");
    })();
    const journeyConflicts=(async()=>{
      await journeyReconnect;
      await prepare([["ssjr-journey-conflicts-protocol","js/sharedJourneyConflicts.js","CareerModeSharedJourneyConflicts"]]);
      return install("ssjr-production-journey-conflicts","js/productionSharedJourneyConflicts.js","CareerModeProductionSharedJourneyConflicts");
    })();
    const localReconciliation=(async()=>{
      await journeyConflicts;await historyConvergence;
      await prepare([["ssjr-local-reconciliation-protocol","js/sharedLocalReconciliation.js","CareerModeSharedLocalReconciliation"]]);
      return install("ssjr-production-local-reconciliation","js/productionSharedLocalReconciliation.js","CareerModeProductionSharedLocalReconciliation");
    })();
    const finalReconciliation=(async()=>{
      await localReconciliation;await multiSeason;await historyConvergence;
      await prepare([["ssjr-final-reconciliation-protocol","js/sharedFinalReconciliation.js","CareerModeSharedFinalReconciliation"]]);
      return install("ssjr-production-final-reconciliation","js/productionSharedFinalReconciliation.js","CareerModeProductionSharedFinalReconciliation");
    })();
    const terminalClose=(async()=>{
      await finalReconciliation;
      await prepare([
        ["ssjr-terminal-close-protocol","js/sharedTerminalClose.js","CareerModeSharedTerminalClose"],
        ["private-session","js/sparkPrivateSession.js","CareerModeSparkPrivateSession"],
        ["ssjr-terminal-close-provider","js/sparkTerminalClose.js","CareerModeSparkTerminalClose"]
      ]);
      return install("ssjr-production-terminal-close","js/productionSharedTerminalClose.js","CareerModeProductionSharedTerminalClose");
    })();
    await Promise.all([
      firebaseRuntime,entry,guard,
      install("ssjr-production-career-start","js/productionSharedCareerStart.js","CareerModeProductionSharedCareerStart"),
      install("ssjr-production-season-results","js/productionSharedSeasonResults.js","CareerModeProductionSharedSeasonResults"),
      seasonCommit,canonicalScoring,historyConvergence,multiSeason,journeyReconnect,journeyConflicts,localReconciliation,finalReconciliation,terminalClose,
      (async()=>{await seasonResultsRoute;return install("ssjr-production-transfer-challenge","js/productionSharedTransferChallenge.js","CareerModeProductionSharedTransferChallenge");})()
    ]);
    settled=true;chainMark(s=>s.removeItem(CHAIN_MARK));return true;
  };
  // R92-05 (L1, 2.4.0 re-check): a later game file that did not arrive (a dropped request at a reload) used to keep the failed
  // chain for the life of the page: Home looked normal but scoring, History, multi-season, reconnect, final reconciliation and
  // Terminal Close never loaded until a manual reload. Now the chain is run once more after a short pause (the loader has
  // forgotten the lost file; files that arrived are not asked for again). If it fails again the page goes to index.html's
  // cmsBootFail: one silent reload (the saved Showdown comes back from the server), then the marble RELOAD screen. Never a loop:
  // a tab mark (CHAIN_MARK) remembers that this tab already reloaded for a lost game file and is cleared once the chain loads.
  // Never in the middle of a tap that writes: the reload waits until no write is marked busy and no tap came in the last 8 s.
  const CHAIN_RETRY_MS=2000,CHAIN_MARK="cmsChainRetry",CHAIN_QUIET_MS=8000,CHAIN_WAIT_CAP_MS=60e3;
  const chainMark=f=>{try{return f(root.sessionStorage);}catch(_error){return null;}};
  const pause=ms=>new Promise(resolve=>root.setTimeout(resolve,ms));
  let lastTap=0;const tapSeen=()=>{lastTap=Date.now();};
  for(const type of ["pointerdown","keydown"])root.addEventListener?.(type,tapSeen,{capture:true,passive:true});
  const writeBusy=()=>{
    try{if(root.document?.querySelector?.('[data-transaction-busy="true"],[data-critical-recovery="true"],[aria-busy="true"]:not(#loadingScreen)'))return true;}catch(_error){return true;}
    try{return [root.CareerModeProductionSharedJourneyReconnect,root.CareerModeProductionSharedTerminalClose].some(api=>api?.isBusy?.()===true);}catch(_error){return true;}
  };
  let chainLost=false;
  const chainFailed=async error=>{
    root.console?.warn?.("[Career Mode Showdown] Shared Journey bootstrap unavailable.",error);
    if(chainLost||typeof root.cmsBootFail!=="function")return;chainLost=true;
    for(const start=Date.now();Date.now()-start<CHAIN_WAIT_CAP_MS&&(writeBusy()||Date.now()-lastTap<CHAIN_QUIET_MS);)await pause(250);
    if(settled)return;// a later ask (a game screen opened) loaded it meanwhile
    // First time in this tab: the one silent reload. Already reloaded once for it: straight to the RELOAD screen.
    if(chainMark(s=>s.getItem(CHAIN_MARK))==="1")chainMark(s=>s.setItem("cmsBootRetry","1"));else chainMark(s=>s.setItem(CHAIN_MARK,"1"));
    root.cmsBootFail("A game file did not load",error);
  };
  const sharedChain=()=>chainRun||(chainRun=chainOnce().catch(async error=>{
    root.console?.warn?.("[Career Mode Showdown] A game file did not load; asking again.",error);
    await pause(CHAIN_RETRY_MS);return chainOnce();
  }).catch(error=>{chainRun=null;void chainFailed(error);throw error;}));
  // Started at once, nothing waits on it (as before). Deferred: a game screen opened first (navigateTo), the START/JOIN decision
  // and Settings' sacked close wait for it, bounded like the startup cap so a stuck file can never lock the player out.
  const chainWarn=()=>null;// reported by chainFailed above
  if(chainNow){sharedChain().catch(chainWarn);root.CareerModeSharedJourneyReady=()=>Promise.resolve(true);}
  else{
    const ready=()=>settled?Promise.resolve(true):Promise.race([sharedChain().catch(()=>false),new Promise(resolve=>root.setTimeout(()=>resolve(false),15e3))]);
    afterHome(()=>sharedChain().catch(chainWarn));
    root.CareerModeSharedJourneyReady=ready;
    const GAME=new Set(["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary","standings"]);
    const nav=root.navigateTo;
    /* Codex #1283: every tap takes a turn; a game screen waiting for the chain opens only if no newer tap came meanwhile. */
    let navTurn=0;if(typeof nav==="function")root.navigateTo=function(screen,...args){const turn=++navTurn;return settled||!GAME.has(screen)?nav.call(this,screen,...args):ready().then(()=>turn===navTurn?nav.call(this,screen,...args):undefined);};
  }
  (async()=>{
    if(!acceptanceEnabled&&!ssjrTestEnabled)return;
    await sharedChain();
    // r85: ?ssjr=1 is the simple SSJR test. Only its panel loads: none of the older acceptance tooling or guided aside.
    if(ssjrTestEnabled&&!acceptanceEnabled)return install("ssjr-physical-journey-acceptance","js/ssjrPhysicalJourneyAcceptance.js","CareerModeSSJRPhysicalJourneyAcceptance");
    if(physicalEnabled)await install("ssjr-physical-journey-acceptance","js/ssjrPhysicalJourneyAcceptance.js","CareerModeSSJRPhysicalJourneyAcceptance");
  })().catch(error=>root.console?.warn?.("[Career Mode Showdown] Shared Journey bootstrap unavailable.",error));
})(typeof window!=="undefined"?window:globalThis);
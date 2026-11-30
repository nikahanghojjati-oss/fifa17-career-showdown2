(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeProductionSharedTransferChallenge=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  const POLL_MS=15000;
  // Job 33 (R1): while this manager waits on the rival, read every 3 s for at most 3 minutes, then the normal 15 s.
  const FAST_POLL_MS=3000,FAST_POLL_WINDOW_MS=180000;
  const TIMER_MS=1000;
  const EXPIRY_RETRY_MS=30000,EXPIRY_MAX_ATTEMPTS=3;
  const CLOCK_REFRESH_MS=5*60*1000;
  const CONTROL_IDS=Object.freeze(["seasonPrimaryAction","startTransferTimer","endTransferTimer","completeTransferChallenge","continueFromTransfers"]);
  const PHASE_PROGRESS=Object.freeze({NOT_STARTED:"window",WINDOW_OPEN:"window",GUESS_ENTRY:"guess_entry",SIGNING_ENTRY:"signing_entry",COMPLETED:"completed"});
  const REPLAY_PHASES=Object.freeze(["WINDOW_OPEN","GUESS_ENTRY","SIGNING_ENTRY","COMPLETED"]);
  // r87 (Nik 2026-10-30): each signing's FIFA 17 position, chosen by his own manager and never guessed (roulette boards).
  const SIGNING_POSITIONS=Object.freeze(["GK","RB","RWB","CB","LB","LWB","CDM","CM","CAM","RM","LM","RW","LW","CF","ST"]);
  let installed=false,busy=false,provider=null,setupApi=null,careerApi=null,view=null,pollTimer=null,timerLoop=null,openedKey="",expiryAttemptRevision=-1,expiryAttemptAt=0,providerChain=Promise.resolve(),refreshPromise=null,refreshContextKey="",viewContextKey="",replayContextKey="",replayQueue=[],openPromise=null;
  let expiryAttemptContextKey="",expiryAttemptCount=0,expiryPermissionDenied=false,expiryNeedsAuthority=false,refreshExpiryRequest=null;
  let clockContextKey="",clockServerEpochMs=0,clockPerformanceMs=0,clockRefreshPerformanceMs=0;
  const witnessedByContext=new Map();
  let fastWaitKey="",fastWaitSince=0;
  // The reason the roulette could not start on this phone (shown on the dashboard and on Career Start), or "" (Fable F2-05).
  let rouletteError="",primePackLoadError=false,primePackStopKey="",primePackNetSeq=0,primePackOnlineHeld=false;
  const PSTC_PRIME_PACK_TEXT="Prime Pack could not load. Check the connection and tap again.";
  const PSTC_ROULETTE_TEXT=Object.freeze({
    load:"The roulette could not load. Check the connection and tap again.",
    setup:"The roulette needs this Showdown's confirmed Setup, and it could not be read just now. Tap again.",
    draw:"The Special Player list could not load, so the Transfer War stays shut. Tap again to retry.",
    error:"The roulette hit an error before it could start. Nothing was spun or saved. Tap again to retry.",
    // r88 Chamber Men: the roulette's cylinders come from this season's shootout, so the roulette never runs without it.
    chamberLoad:"Chamber Men could not load. Check the connection and tap again. Every pick already sent is kept.",
    chamberCylinders:"This season's Chamber Men result could not be read, and the roulette's bullets come from it. Nothing was spun. Tap again to retry.",
    // r91 Squad Management: the roulette's boards are the two locked squads, so it never runs without them.
    squadLoad:"Squad Management could not load. Check the connection and tap again. A squad already locked is kept.",
    squadBoards:"The two locked squads could not be read for the roulette board. Nothing was spun. Tap again to retry."
  });
  // r88 Chamber Men (js/chamberMenStep.js): the request whose shootout is finished on this phone and its two cylinders, for
  // the roulette ({key, season, chambers}); null until then. (Every Showdown plays the step.)
  let chamberGate=null;
  // r91 Squad Management (js/squadSheetStep.js): this season's two locked "pre" squads for the roulette's boards
  // ({key, season, sheets}); null until both are locked.
  let squadGate=null;
  // r87 RT5-FLOW-02 (Nik 2026-10-31): the shared window waits until both managers have spun this season's roulette. The gate is
  // known where the roulette runs (pstcRouletteFirst): does the roulette apply to this Showdown (its confirm time is readable)? spinPendingKey: this manager has spun (or his roulette is done on this browser) and his own mark is not on the
  // server yet; the next check writes it again until it lands.
  // rouletteClearedKey (Codex P1 #1101): the request whose roulette this phone has finished, or that the roulette does not apply to
  // on this phone (no confirm time, decide() false). Only then may his own mark be written; a partner's mark never counts.
  let rouletteGate={key:"",applies:false},spinPendingKey="",spinRefusedKey="",spinWriting=null,rouletteClearedKey="";

  function pstcFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
  function pstcShowdown(){try{return typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){return null;}}
  function pstcSharedMarker(){const showdown=pstcShowdown();return Boolean(showdown&&showdown.sharedJourney&&showdown.sharedJourney.mode==="shared");}
  function pstcReport(context,error){const terminalClose=root.CareerModeProductionSharedTerminalClose;if(terminalClose&&typeof terminalClose.reportUnlessClosed==="function"){void terminalClose.reportUnlessClosed(context,error);return;}if(typeof root.reportApplicationError==="function")root.reportApplicationError(context,error);else root.console?.error?.(context,error);}
  function pstcText(id,value){const node=root.document&&root.document.getElementById(id);if(node)node.textContent=String(value??"");return node;}
  function pstcHidden(node,hidden){if(node)node.classList.toggle("hidden",Boolean(hidden));}
  function pstcDisable(node,disabled){if(!node)return;node.disabled=Boolean(disabled);node.setAttribute("aria-disabled",disabled?"true":"false");}
  function pstcLoadScript(key,path,ready){if(ready())return Promise.resolve(ready());if(typeof root.loadRuntimeScript!=="function")return Promise.reject(new Error("Release-owned runtime loader is unavailable."));return root.loadRuntimeScript(key,path,ready).then(()=>{const api=ready();if(!api)throw new Error(`${path} loaded without its expected API.`);return api;});}
  async function pstcEnsureDependencies(){
    if(typeof root.ensureGameplayModules==="function")await root.ensureGameplayModules();
    else if(typeof root.ensureGameplayRuntime==="function")await root.ensureGameplayRuntime();
    pstcTapMemoryLoad();
    await pstcLoadScript("ssjr-production-setup","js/productionSharedShowdownSetup.js",()=>root.CareerModeProductionSharedShowdownSetup);
    await pstcLoadScript("ssjr-production-career-start","js/productionSharedCareerStart.js",()=>root.CareerModeProductionSharedCareerStart);
    await pstcLoadScript("ssjr-transfer-protocol","js/sharedTransferChallenge.js",()=>root.CareerModeSharedTransferChallenge);
    await pstcLoadScript("ssjr-transfer-provider","js/sparkSharedTransferChallenge.js",()=>root.CareerModeSparkSharedTransferChallenge);
    await pstcLoadScript("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime);
    setupApi=root.CareerModeProductionSharedShowdownSetup;careerApi=root.CareerModeProductionSharedCareerStart;provider=root.CareerModeSparkSharedTransferChallenge;
    if(!setupApi||typeof setupApi.refresh!=="function"||typeof setupApi.getState!=="function")pstcFail("TRANSFER_SETUP_UNAVAILABLE");
    if(!careerApi||typeof careerApi.refresh!=="function"||typeof careerApi.getState!=="function")pstcFail("TRANSFER_CAREER_START_UNAVAILABLE");
    if(!provider||typeof provider.read!=="function"||typeof provider.startWindow!=="function"||typeof provider.requestEndWindow!=="function"||typeof provider.advanceExpiredWindow!=="function"||typeof provider.lockGuesses!=="function"||typeof provider.lockSignings!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
  }
  // A restored local shell may have no rivalry id. Shared Setup has already verified it before entry resumes;
  // use that snapshot while this module's dependencies are still cold so the first refresh can bind its request.
  function pstcSetupState(){try{return setupApi?.getState?.()||root.CareerModeProductionSharedShowdownSetup?.getState?.()||null;}catch(_error){return null;}}
  function pstcCareerReady(){try{const career=careerApi?.getState?.();return Boolean(career&&career.state&&career.state.phase==="CAREER_START_READY"&&career.state.revision===2);}catch(_error){return false;}}
  function pstcConfirmedShared(){const state=pstcSetupState();return Boolean(pstcSharedMarker()&&state&&state.ready===true&&state.setup&&state.setup.phase==="SHOWDOWN_CONFIRMED"&&state.setup.revision===6&&state.managerRole&&state.rivalryId&&state.sessionId&&state.deviceId);}
  function pstcSeason(){const progression=root.CareerModeProductionSharedMultiSeasonProgression,fallback=pstcShowdown()?.currentRound,season=Number(pstcSharedMarker()&&progression&&typeof progression.resolveSeason==="function"?progression.resolveSeason(fallback):fallback);if(!Number.isInteger(season)||season<1)pstcFail("TRANSFER_SEASON_INVALID");return season;}
  function pstcLocalContextKey(){const showdown=pstcShowdown(),id=String(showdown?.id||showdown?.saveId||"").trim();let season;try{season=pstcSeason();}catch(_error){return "";}return id&&Number.isInteger(season)&&season>0?`${id}:${season}`:"";}
  function pstcBoundContextKey(rivalryId,season,localContextKey=pstcLocalContextKey()){const local=String(localContextKey||"").trim(),remote=String(rivalryId||"").trim(),round=Number(season);return local&&remote&&Number.isInteger(round)&&round>0?`${local}|${remote}:${round}`:"";}
  function pstcCurrentContextKey(){const showdown=pstcShowdown(),setup=pstcSetupState(),rivalry=showdown?.sharedJourney?.rivalryId||setup?.rivalryId||"";let season;try{season=pstcSeason();}catch(_error){return "";}return pstcBoundContextKey(rivalry,season);}
  function pstcRequestContext(){const showdown=pstcShowdown(),localKey=pstcLocalContextKey(),rivalryId=String(showdown?.sharedJourney?.rivalryId||pstcSetupState()?.rivalryId||"").trim();let seasonNumber;try{seasonNumber=pstcSeason();}catch(_error){return null;}const key=pstcBoundContextKey(rivalryId,seasonNumber,localKey);return key?Object.freeze({key,localKey,rivalryId,seasonNumber}):null;}
  function pstcRequestMatches(request,ctx=null){if(!request||pstcCurrentContextKey()!==request.key)return false;if(!ctx)return true;return String(ctx.state?.rivalryId||"").trim()===request.rivalryId&&Number(ctx.options?.seasonNumber)===request.seasonNumber;}
  function pstcBindView(result,ctx,request){if(!pstcRequestMatches(request,ctx))return false;view={...result,setup:ctx.state.setup,rivalryId:ctx.state.rivalryId};viewContextKey=request.key;if(view.state?.phase==="COMPLETED"&&view.verdicts){pstcKeepVerdicts(request.rivalryId,request.seasonNumber,view.verdicts);pstcSavedClear(request.key);}if(!view.state&&view.spinMarks)pstcKeepMarks(request.rivalryId,request.seasonNumber,view.spinMarks);return true;}
  function pstcResetExpiryAttempts(){expiryAttemptContextKey="";expiryAttemptRevision=-1;expiryAttemptAt=0;expiryAttemptCount=0;expiryPermissionDenied=false;}
  function pstcExpiryPaused(){return root.document?.visibilityState==="hidden"||expiryNeedsAuthority;}
  function pstcExpiryPermissionRefused(error,request){if(["permission-denied","firestore/permission-denied","permission_denied"].includes(error?.code)&&pstcRequestMatches(request)&&view?.state?.phase==="WINDOW_OPEN"){expiryAttemptContextKey=request.key;expiryAttemptRevision=Number(view.revision);expiryPermissionDenied=true;}}
  function pstcClearClock(){clockContextKey="";clockServerEpochMs=0;clockPerformanceMs=0;clockRefreshPerformanceMs=0;}
  function pstcClearCachedContext(){view=null;viewContextKey="";openedKey="";replayContextKey="";replayQueue=[];pstcResetExpiryAttempts();expiryNeedsAuthority=false;pstcClearClock();}
  function pstcMonotonicNow(){const value=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);if(!Number.isFinite(value)||value<0)pstcFail("TRANSFER_CLOCK_UNAVAILABLE","A steady clock is not available here, and the Transfer War needs one.");return value;}
  function pstcClockReady(request){return Boolean(request&&clockContextKey===request.key&&Number.isFinite(clockServerEpochMs)&&clockServerEpochMs>0&&Number.isFinite(clockPerformanceMs));}
  function pstcAuthoritativeNow(request=pstcRequestContext()){if(!pstcClockReady(request))pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The Transfer War has no server time yet. Try again in a moment.");return Math.floor(clockServerEpochMs+Math.max(0,pstcMonotonicNow()-clockPerformanceMs));}
  function pstcAuthStoreHidden(error){return /Database is closing\/hidden/.test(String(error?.message||""))||root.document?.visibilityState==="hidden";}
  // One bounded wait: resolves true once the page is shown, false after HIDDEN_WAIT_MS still hidden (nothing is read meanwhile).
  const HIDDEN_WAIT_MS=15*60*1000;
  function pstcPageShown(limitMs=HIDDEN_WAIT_MS){const doc=root.document;if(!doc||doc.visibilityState!=="hidden"||typeof doc.addEventListener!=="function")return Promise.resolve(true);return new Promise(resolve=>{let timer=null;const finish=shown=>{if(timer!==null)root.clearTimeout?.(timer);timer=null;doc.removeEventListener("visibilitychange",done);root.removeEventListener?.("pageshow",done);resolve(shown);};const done=()=>{if(doc.visibilityState!=="hidden")finish(true);};doc.addEventListener("visibilitychange",done);root.addEventListener?.("pageshow",done);timer=root.setTimeout?.(()=>finish(false),limitMs)??null;});}
  async function pstcEnsureServerClock(user,request){
    if(!request||!pstcRequestMatches(request))return false;
    const monotonicNow=pstcMonotonicNow();
    if(pstcClockReady(request)&&Number.isFinite(clockRefreshPerformanceMs)&&monotonicNow-clockRefreshPerformanceMs<CLOCK_REFRESH_MS)return true;
    if(!user||typeof user.getIdTokenResult!=="function")pstcFail("TRANSFER_CLOCK_UNAVAILABLE","Server time is not available right now.");
    let requestPerformanceMs=pstcMonotonicNow(),token;
    // r100 W4: the remembered sign-in lives in Firebase's IndexedDB store, which Firebase closes while the page is hidden (a
    // locked phone), so a fresh token cannot be stored then ("Database is closing/hidden"). Ask once more when the page is shown; a page
    // that stays hidden, or a second failure, surfaces the error as before.
    try{token=await user.getIdTokenResult(true);}
    catch(error){if(!pstcAuthStoreHidden(error)||!await pstcPageShown())throw error;if(!pstcRequestMatches(request))return false;requestPerformanceMs=pstcMonotonicNow();token=await user.getIdTokenResult(true);}
    if(!pstcRequestMatches(request))return false;
    const issuedAtEpochMs=Date.parse(String(token?.issuedAtTime||""));
    if(!Number.isFinite(issuedAtEpochMs)||issuedAtEpochMs<=0)pstcFail("TRANSFER_CLOCK_UNAVAILABLE","The server sent a time the game cannot use.");
    const receiptPerformanceMs=pstcMonotonicNow();
    clockContextKey=request.key;
    clockServerEpochMs=issuedAtEpochMs+(issuedAtEpochMs%1000===0?500:0);
    clockPerformanceMs=(requestPerformanceMs+receiptPerformanceMs)/2;
    clockRefreshPerformanceMs=receiptPerformanceMs;
    return true;
  }
  function pstcCanRoute(){const request=pstcRequestContext();return Boolean(request&&view&&viewContextKey===request.key&&pstcRequestMatches(request)&&pstcConfirmedShared()&&pstcCareerReady()&&String(view.rivalryId||"")===request.rivalryId&&Number(view.seasonNumber)===request.seasonNumber);}
  // Browser-only viewing hints. Provider state still owns the phase, private inputs and every action.
  function pstcViewingStorageKey(){const request=pstcRequestContext(),role=view?.managerRole;return request&&viewContextKey===request.key&&role?`cms.transferViews.v1:${request.rivalryId}:${request.seasonNumber}:${role}`:"";}
  function pstcWitnessSet(key){
    const scope=`${key}|${view?.managerRole||""}`;
    if(!witnessedByContext.has(scope)){
      let saved=null;try{const storageKey=pstcViewingStorageKey();if(storageKey)saved=JSON.parse(root.readStorageValue?.(storageKey)||"null");}catch(_error){}
      witnessedByContext.set(scope,new Set(Array.isArray(saved)?saved.filter(phase=>REPLAY_PHASES.includes(phase)||phase==="RESULTS_VIEWED"):[]));
    }
    // Phoenix W2 (fresh device): a phase this manager acted in, by the shared record, was on his screen, whichever device it
    // was: his own locked guesses mean he saw the window and the guesses, his own locked signings mean he saw the signings.
    // So a phone swapped in later never replays them; the device note stays only a speed-up. The verdicts still show once here.
    const witnessed=witnessedByContext.get(scope),role=view?.managerRole,state=view?.state;
    if(state&&(role==="playerOne"||role==="playerTwo")&&key===viewContextKey){
      if(Array.isArray(state.guessLockedRoles)&&state.guessLockedRoles.includes(role)){witnessed.add("WINDOW_OPEN");witnessed.add("GUESS_ENTRY");}
      if(Array.isArray(state.signingLockedRoles)&&state.signingLockedRoles.includes(role)){witnessed.add("WINDOW_OPEN");witnessed.add("GUESS_ENTRY");witnessed.add("SIGNING_ENTRY");}
    }
    return witnessed;
  }
  function pstcCanResumeResults(){return Boolean(pstcCanRoute()&&view.state?.phase==="COMPLETED"&&!pstcReplayPhase()&&REPLAY_PHASES.every(phase=>pstcWitnessSet(viewContextKey).has(phase))&&pstcWitnessSet(viewContextKey).has("RESULTS_VIEWED"));}
  // r93 O1 (HUNT_AREAS_1_2, Nik's pick 2026-11-15): this phone has not shown this manager the completed Transfer War yet (a
  // reload or app reopen right after the lock that completed it, or a tab away when the rival locked). Its dashboard then
  // offers VIEW TRANSFER VERDICTS first, and the Season Results route takes the button only once the verdicts were on screen.
  // The same browser-only viewing hint as the replay (pstcMarkWitness): no read, no write, nothing shared with the rival.
  function pstcVerdictsUnseen(){return Boolean(pstcCanRoute()&&view.state?.phase==="COMPLETED"&&!pstcWitnessSet(viewContextKey).has("COMPLETED"));}
  // Seeing completed verdicts does not mean Results was opened. Keep that navigation hint separate so a
  // reload before the Results tap still follows the normal season dashboard / transfer recovery route.
  function pstcRememberResultsView(){
    if(!pstcCanRoute()||view.state?.phase!=="COMPLETED"||pstcReplayPhase())return false;
    const witnessed=pstcWitnessSet(viewContextKey);if(!REPLAY_PHASES.every(phase=>witnessed.has(phase)))return false;
    if(witnessed.has("RESULTS_VIEWED"))return true;witnessed.add("RESULTS_VIEWED");
    try{const key=pstcViewingStorageKey();if(key)root.writeStorageValue?.(key,JSON.stringify([...witnessed]));}catch(_error){}
    return true;
  }
  function pstcTransferScreenVisible(){const screen=root.document&&root.document.getElementById("transferChallenge");return Boolean(screen&&!screen.classList.contains("hidden"));}
  function pstcReplayPhase(key=viewContextKey){return replayContextKey===key&&replayQueue.length?replayQueue[0]:null;}
  function pstcPrepareReplay(){
    const key=viewContextKey,actual=view?.state?.phase;
    if(!key||!REPLAY_PHASES.includes(actual)){replayContextKey="";replayQueue=[];return false;}
    if(replayContextKey===key&&replayQueue.length)return true;
    const actualIndex=REPLAY_PHASES.indexOf(actual),witnessed=pstcWitnessSet(key),missing=REPLAY_PHASES.slice(0,actualIndex).filter(phase=>!witnessed.has(phase));
    replayContextKey=missing.length?key:"";replayQueue=missing;return missing.length>0;
  }
  function pstcMarkWitness(key,phase){
    if(!key||!REPLAY_PHASES.includes(phase)||!pstcTransferScreenVisible())return;
    const witnessed=pstcWitnessSet(key);if(witnessed.has(phase))return;witnessed.add(phase);
    try{const storageKey=pstcViewingStorageKey();if(storageKey)root.writeStorageValue?.(storageKey,JSON.stringify([...witnessed]));}catch(_error){}
  }
  function pstcAdvanceReplay(){if(!pstcReplayPhase())return false;replayQueue.shift();if(!replayQueue.length){replayContextKey="";pstcPrepareReplay();}pstcRender();return true;}
  function pstcRandomOperationId(){if(!root.crypto||typeof root.crypto.getRandomValues!=="function")pstcFail("TRANSFER_CRYPTO_UNAVAILABLE");const bytes=new Uint8Array(16);root.crypto.getRandomValues(bytes);return `transfer_op_${Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")}`;}
  // Job 33 (R1): a fast waiting read (light) reuses the already-confirmed Setup and Career Start instead of re-reading them.
  async function pstcProviderOptions(request=pstcRequestContext(),light=false,expiryOnly=false){
    if(!pstcSharedMarker())pstcFail("TRANSFER_SHARED_MODE_REQUIRED");
    if(!request||!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
    await pstcEnsureDependencies();
    if(expiryOnly&&pstcExpiryPaused())return null;
    const reuse=light===true&&pstcConfirmedShared()&&pstcCareerReady();
    if(!reuse)await setupApi.refresh();
    if(expiryOnly&&pstcExpiryPaused())return null;
    if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
    const state=setupApi.getState();
    if(!state||state.ready!==true||!state.setup||state.setup.phase!=="SHOWDOWN_CONFIRMED"||state.setup.revision!==6)pstcFail("TRANSFER_SETUP_NOT_CONFIRMED","Both managers must finish setup before the Transfer War.");
    if(!reuse)await careerApi.refresh();
    if(expiryOnly&&pstcExpiryPaused())return null;
    if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
    const career=careerApi.getState();
    if(!career||!career.state||career.state.phase!=="CAREER_START_READY"||career.state.revision!==2)pstcFail("TRANSFER_CAREER_START_NOT_READY","Both managers must finish Career Start before the Transfer War.");
    const runtime=root.CareerModeProductionFirebaseRuntime,services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
    if(expiryOnly&&pstcExpiryPaused())return null;
    if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE","The online service is unavailable.");
    if(!await pstcEnsureServerClock(services.auth.currentUser,request))pstcFail("TRANSFER_CONTEXT_STALE");
    if(!pstcRequestMatches(request))pstcFail("TRANSFER_CONTEXT_STALE");
    return {state,options:{user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:state.rivalryId,sessionId:state.sessionId,deviceId:state.deviceId,seasonNumber:request.seasonNumber,cryptoImpl:root.crypto,nowEpochMs:pstcAuthoritativeNow(request)}};
  }
  function pstcResultError(result,message){if(result&&result.ok===true)return result;const error=new Error(message||"The Transfer War request was rejected.");error.code=result&&result.code||"TRANSFER_PROVIDER_FAILED";error.providerResult=true;throw error;}
  function pstcQueueProvider(task){const queued=providerChain.then(task,task);providerChain=queued.catch(()=>{});return queued;}
  async function pstcRefreshNow(request=pstcRequestContext(),light=false,expiryOnly=false){
    if(!request)return null;
    const ctx=await pstcProviderOptions(request,light,expiryOnly);if(!ctx||!pstcRequestMatches(request,ctx)||(expiryOnly&&pstcExpiryPaused()))return null;
    const result=pstcResultError(await provider.read(ctx.options),"The Transfer War could not load.");if(!pstcRequestMatches(request,ctx))return null;
    if(!pstcBindView(result,ctx,request))return null;if(pstcTransferScreenVisible())pstcPrepareReplay();pstcSetError("");pstcRender();pstcDecorateDashboard();pstcTapResend(request);return view;
  }
  // Routine polls and concurrent-expiry reconciliation must not replenish the automatic retry budget. A poll that lands while
  // a wake refresh failed still counts as the fresh authority that wake was waiting for, so expiry cannot stay paused forever.
  function pstcRefresh(light=false,rearmExpiry=true){
    const request=pstcRequestContext();if(!request)return Promise.resolve(null);
    if(viewContextKey&&viewContextKey!==request.key)pstcClearCachedContext();
    if(rearmExpiry)expiryNeedsAuthority=true;
    if(refreshPromise&&refreshContextKey===request.key){refreshExpiryRequest.rearm=refreshExpiryRequest.rearm||rearmExpiry;return refreshPromise;}
    const expiryRefresh={rearm:rearmExpiry};refreshExpiryRequest=expiryRefresh;
    const current=pstcQueueProvider(async()=>{
      const fresh=await pstcRefreshNow(request,light===true);
      if(fresh&&pstcRequestMatches(request)&&(expiryRefresh.rearm||expiryNeedsAuthority)){pstcResetExpiryAttempts();expiryNeedsAuthority=false;pstcRender();}
      return fresh;
    });
    refreshPromise=current;refreshContextKey=request.key;
    const clear=()=>{if(refreshPromise===current){refreshPromise=null;refreshContextKey="";refreshExpiryRequest=null;}};
    current.then(clear,clear);return current;
  }
  // Job 21: when both managers tap at once the loser's write is rejected by the Rules (permission-denied) or by the provider
  // (stale revision / phase already moved). Re-read once; if the refreshed state already shows the outcome, finish silently,
  // otherwise retry the same method once with a fresh revision and operation id. A real denial surfaces after that one retry.
  const PSTC_RACE_CODES=Object.freeze(["permission-denied","firestore/permission-denied","permission_denied","TRANSFER_STALE_BASE_REVISION","TRANSFER_PHASE_INVALID","TRANSFER_END_ALREADY_REQUESTED","TRANSFER_ALREADY_STARTED","TRANSFER_GUESSES_ALREADY_LOCKED","TRANSFER_SIGNINGS_ALREADY_LOCKED"]);
  function pstcOutcomeShown(method,fresh){
    const state=fresh&&fresh.state,role=fresh&&fresh.managerRole;if(!state)return false;
    if(method==="startWindow")return state.phase!=="NOT_STARTED";
    if(method==="requestEndWindow")return state.phase!=="WINDOW_OPEN"||Boolean(state.endRequestedRoles?.includes(role));
    if(method==="advanceExpiredWindow")return state.phase!=="WINDOW_OPEN";
    if(method==="lockGuesses")return state.phase!=="GUESS_ENTRY"||Boolean(state.guessLockedRoles?.includes(role));
    if(method==="lockSignings")return state.phase==="COMPLETED"||Boolean(state.signingLockedRoles?.includes(role));
    return false;
  }
  // BUG-3: the provider rejects a signing name over 80 characters with only a code, so the inputs are capped to the same limit and the known codes read as plain sentences.
  const SIGNING_NAME_MAX=80;
  // Red team R87-B-05: a dropped connection or an expired session reads as what to do next, never as a raw code.
  const PSTC_CONNECTION_TEXT="That step did not confirm. Check the connection, tap REFRESH to see if it saved, then try again if it did not.";
  const PSTC_SESSION_TEXT="Your Showdown session expired. Go back to Showdown Home and open the Showdown again. Nothing saved is lost.";
  // R93-07 (hunt T2-1): a write the Rules refuse again after the one retry is not an expired session (the read just before it
  // worked), so the screen says what happened and what to do, never "session expired".
  const PSTC_REFUSED_TEXT="This step was refused twice, so nothing was saved. Tap REFRESH, check what you entered and try again.";
  function pstcRepeatedRefusal(error){const refused=new Error(PSTC_REFUSED_TEXT);refused.code=String(error?.code||"permission-denied");refused.repeatedRefusal=true;refused.cause=error;return refused;}
  const PLAIN_PROVIDER_CODES=Object.freeze({TRANSFER_ROULETTE_PENDING:"Both managers spin the roulette before the Transfer War opens.",TRANSFER_SIGNINGS_INVALID:"Check each signing: a player name (80 characters at most), a previous league and a nationality.",TRANSFER_GUESSES_INVALID:"Check each guess: choose a FIFA 17 league or nationality."});
  function pstcCapSigningNames(){if(!root.document)return;for(const prefix of ["p1","p2"])for(let i=1;i<=3;i+=1){const input=pstcField(`${prefix}Signing${i}Name`);if(input&&typeof input.setAttribute==="function")input.setAttribute("maxlength",String(SIGNING_NAME_MAX));}}
  function pstcErrorText(error,fallback){const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);if(quota)return quota;if(error&&error.repeatedRefusal===true)return PSTC_REFUSED_TEXT;const code=String(error?.code||""),message=String(error?.message||"");if(error&&error.plain===true&&message)return message;if(error&&error.providerResult!==true&&message&&message!==code&&!/\b\w+(?:[-_/]\w+)+\b|[(){}]|undefined|null/.test(message))return message;if(PLAIN_PROVIDER_CODES[code])return PLAIN_PROVIDER_CODES[code];if(/unavailable|deadline|offline|network|aborted/i.test(code))return PSTC_CONNECTION_TEXT;if(/permission/i.test(code))return PSTC_SESSION_TEXT;/* r87: never a raw code on screen */return fallback;}
  // Phoenix W3 (one shared tap memory, js/sharedTapMemory.js): LOCK MY GUESSES and LOCK MY SIGNINGS are noted on this phone
  // before they are sent, with what was locked. If the tab dies before the lock is known to have landed, the reopened screen
  // sends the same lock once by itself after its own read, only while that read shows this manager's lock still open in that
  // same phase (the Rules still judge it by server time, so a late lock is refused exactly as a tap would be). A note never
  // outlives its season or its Showdown. Without the helper every tap works exactly as before.
  const PSTC_TAP_STEP=Object.freeze({lockGuesses:"transferGuess",lockSignings:"transferSigning"});
  function pstcTapMemory(){try{return root.CareerModeSharedTapMemory||null;}catch(_error){return null;}}
  let tapMemoryLoading=null,tapResendKey="";
  function pstcTapMemoryLoad(){if(!tapMemoryLoading)tapMemoryLoading=pstcLoadScript("shared-tap-memory","js/sharedTapMemory.js",()=>root.CareerModeSharedTapMemory).then(()=>pstcTapMemory(),()=>{tapMemoryLoading=null;return null;});return tapMemoryLoading;}
  function pstcTapScope(method,request,role=view?.managerRole){return request&&PSTC_TAP_STEP[method]&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:PSTC_TAP_STEP[method],role}:null;}
  function pstcTapNote(method,request,payload){try{const scope=pstcTapScope(method,request);if(scope)pstcTapMemory()?.note?.(scope,{operationId:pstcRandomOperationId().replace(/^transfer_op_/,"tap_"),payload});}catch(_error){}}
  function pstcTapClear(method,request,role){try{const scope=pstcTapScope(method,request,role);if(scope)pstcTapMemory()?.clear?.(scope);}catch(_error){}}
  function pstcTapPending(method){const state=view?.state,role=view?.managerRole;if(!state||!role)return false;if(method==="lockGuesses")return state.phase==="GUESS_ENTRY"&&!state.guessLockedRoles?.includes(role);if(method==="lockSignings")return state.phase==="SIGNING_ENTRY"&&!state.signingLockedRoles?.includes(role);return false;}
  function pstcTapResend(request){
    if(!request||!view||viewContextKey!==request.key||!view.managerRole||busy||pstcReplayPhase())return false;
    const memory=pstcTapMemory();if(!memory){void pstcTapMemoryLoad().then(loaded=>{if(loaded&&pstcRequestMatches(request))pstcTapResend(request);});return false;}
    try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
    for(const method of ["lockGuesses","lockSignings"]){
      const scope=pstcTapScope(method,request);if(!scope||!memory.peek?.(scope))continue;
      const note=memory.takeForResend(scope,{pending:pstcTapPending(method),live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
      const key=method==="lockGuesses"?"guesses":"signings";
      if(!note||!note.payload||!Array.isArray(note.payload[key]))continue;
      const once=`${request.key}|${method}`;if(tapResendKey===once)return false;tapResendKey=once;
      if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(pstcRequestMatches(request))void pstcMutate(method,{[key]:note.payload[key]},{resend:true});},0);
      return true;
    }
    return false;
  }
  async function pstcMutate(method,payload={},{resend=false}={}){
    const request=pstcRequestContext();if(!request||busy||pstcReplayPhase()||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;if(!resend)pstcTapNote(method,request,payload);const tapRole=view?.managerRole;busy=true;pstcSetError("");pstcRender();
    try{
      return await pstcQueueProvider(async()=>{
        for(let attempt=0;;attempt+=1){
          if(!pstcRequestMatches(request)||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;
          const ctx=await pstcProviderOptions(request,false,method==="advanceExpiredWindow");if(!ctx||!pstcRequestMatches(request,ctx)||(method==="advanceExpiredWindow"&&pstcExpiryPaused()))return false;
          const current=pstcResultError(await provider.read(ctx.options),"The Transfer War did not refresh. Try again.");if(!pstcRequestMatches(request,ctx))return false;
          if(method==="advanceExpiredWindow"&&pstcExpiryPaused())return false;
          if(pstcTapScope(method,request,tapRole)&&pstcOutcomeShown(method,current))pstcTapClear(method,request,tapRole);
          if(attempt>0&&pstcOutcomeShown(method,current)){if(pstcBindView(current,ctx,request)){pstcSetError("");if(pstcTransferScreenVisible())pstcPrepareReplay();pstcRender();pstcDecorateDashboard();}return true;}
          const options={...ctx.options,nowEpochMs:pstcAuthoritativeNow(request),operationId:pstcRandomOperationId(),baseRevision:Number(current.revision||0),...payload};
          let result;
          try{result=pstcResultError(await provider[method](options),"The Transfer War update was rejected.");}
          catch(error){
            if(attempt>0&&/permission/i.test(String(error&&error.code||"")))throw pstcRepeatedRefusal(error);
            if(!PSTC_RACE_CODES.includes(error&&error.code)||attempt>0)throw error;
            if(method==="advanceExpiredWindow"){try{if(!pstcExpiryPaused())await pstcRefreshNow(request,false,true);}catch(_refreshError){}pstcExpiryPermissionRefused(error,request);return true;}
            continue;
          }
          pstcTapClear(method,request,tapRole);
          if(!pstcRequestMatches(request,ctx))return true;
          // F2-08 (Fable job 2): the write result carries the public state only. Keep this manager's own inputs (the read at the
          // top plus what was just locked) so the sealed rows stay on screen, and the rival's as last read.
          if(!pstcBindView(pstcLockedView(result,current,method,payload),ctx,request))return true;if(method==="lockSignings")pstcClearSigningDraft(view.managerRole);if(method==="lockGuesses")pstcClearGuessDraft(view.managerRole);pstcSetError("");
          if(result.needsRefresh||result.state?.phase==="COMPLETED"){
            // F2-08: the lock is saved. A failed follow-up read is not an error and never shows an empty verdict screen or "did
            // it save?": the screen says saved, loading verdicts, and reads again by itself.
            if(method==="lockSignings"||method==="lockGuesses")pstcSavedPending(request);
            try{await pstcRefreshNow(request);}catch(_error){if(pstcSavedPendingFor(request)){pstcRender();pstcDecorateDashboard();pstcSavedRetry(request);}else throw _error;}
          }else{if(pstcTransferScreenVisible())pstcPrepareReplay();pstcRender();pstcDecorateDashboard();}
          return true;
        }
      });
    }catch(error){if(method==="advanceExpiredWindow")pstcExpiryPermissionRefused(error,request);if(pstcRequestMatches(request)){pstcSetError(pstcErrorText(error,"The Transfer War did not update. Try again."));pstcReport("Could not update the Transfer War",error);}return false;}
    // Phoenix W3: the attempt got its answer on this page, so the note is done (it only serves a tab that died before it).
    finally{if(PSTC_TAP_STEP[method])pstcTapClear(method,request,tapRole);busy=false;if(pstcRequestMatches(request))pstcRender();}
  }
  // ---- F2-08: a lock that is saved while its verdicts are still loading ----
  let savedPendingKey="",savedRetryTimer=null,savedRetryCount=0;
  const SAVED_RETRY_MS=Object.freeze([1500,4000,8000,15000]);
  function pstcLockedView(result,current,method,payload){
    const own=current&&current.ownInputs?{guesses:current.ownInputs.guesses??null,signings:current.ownInputs.signings??null}:{guesses:null,signings:null};
    if(method==="lockGuesses"&&Array.isArray(payload?.guesses))own.guesses=JSON.parse(JSON.stringify(payload.guesses));
    if(method==="lockSignings"&&Array.isArray(payload?.signings))own.signings=JSON.parse(JSON.stringify(payload.signings));
    return {...result,ownInputs:own,opponentInputs:current?.opponentInputs||null,verdicts:null,spinMarks:null,spunRoles:null};
  }
  function pstcSavedPending(request){savedPendingKey=request.key;savedRetryCount=0;}
  function pstcSavedPendingFor(request){return Boolean(request&&savedPendingKey===request.key&&view&&viewContextKey===request.key&&!view.verdicts);}
  function pstcSavedClear(key){if(!key||savedPendingKey===key){savedPendingKey="";savedRetryCount=0;if(savedRetryTimer){root.clearTimeout?.(savedRetryTimer);savedRetryTimer=null;}}}
  function pstcSavedRetry(request){
    if(savedRetryTimer||typeof root.setTimeout!=="function")return;
    const wait=SAVED_RETRY_MS[Math.min(savedRetryCount,SAVED_RETRY_MS.length-1)];savedRetryCount+=1;
    savedRetryTimer=root.setTimeout(()=>{savedRetryTimer=null;if(!pstcSavedPendingFor(request)||!pstcRequestMatches(request))return;
      pstcRefresh(false,false).then(fresh=>{if(!fresh&&pstcSavedPendingFor(request))pstcSavedRetry(request);},()=>{if(pstcSavedPendingFor(request))pstcSavedRetry(request);});},wait);
  }
  function pstcSetError(message=""){const node=root.document&&root.document.getElementById("transferChallengeError");if(node)node.textContent=String(message||"");}
  function pstcRolePrefix(role){return role==="playerOne"?"p1":"p2";}
  function pstcGuessPrefix(role){return role==="playerOne"?"p2":"p1";}
  function pstcManagerName(role){const showdown=pstcShowdown();return showdown?.managers?.[role]|| (role==="playerOne"?"Manager 1":"Manager 2");}
  function pstcClubName(role){const showdown=pstcShowdown();return showdown?.clubs?.[role]||view?.setup?.clubs?.[role]||"Club";}
  function pstcCardFor(id,selector){const node=root.document&&root.document.getElementById(id);return node&&node.closest?node.closest(selector):null;}
  function pstcOwnGuessCard(role){return pstcCardFor(`${pstcGuessPrefix(role)}Guess1Type`,".transferGuessCard");}
  function pstcOtherGuessCard(role){const other=role==="playerOne"?"playerTwo":"playerOne";return pstcOwnGuessCard(other);}
  function pstcOwnSigningCard(role){return pstcCardFor(`${pstcRolePrefix(role)}Signing1Name`,".transferManagerCard");}
  function pstcOtherSigningCard(role){const other=role==="playerOne"?"playerTwo":"playerOne";return pstcOwnSigningCard(other);}
  function pstcField(id){return root.document&&root.document.getElementById(id);}
  function pstcSetSelector(input,kind,id){if(!input)return;if(typeof root.setTransferSelectorValue==="function")root.setTransferSelectorValue(input,kind,id||"");else input.value=String(id||"");}
  function pstcCanonical(input){return typeof root.getTransferSelectorCanonicalValue==="function"?root.getTransferSelectorCanonicalValue(input):String(input?.dataset?.canonicalId||"");}
  function pstcClearRole(role){
    const signing=pstcRolePrefix(role),guess=pstcGuessPrefix(role);
    for(let i=1;i<=3;i+=1){
      const name=pstcField(`${signing}Signing${i}Name`),overall=pstcField(`${signing}Signing${i}Overall`),position=pstcField(`${signing}Signing${i}Position`),league=pstcField(`${signing}Signing${i}League`),nationality=pstcField(`${signing}Signing${i}Nationality`),type=pstcField(`${guess}Guess${i}Type`),value=pstcField(`${guess}Guess${i}Value`);
      if(name){name.value="";delete name.dataset.playerId;}if(overall)overall.value="";if(position)position.value="";pstcSetSelector(league,"league","");pstcSetSelector(nationality,"nationality","");if(type)type.value="";if(value){value.value="";delete value.dataset.canonicalId;delete value.dataset.canonicalLabel;value.disabled=true;}
    }
  }
  function pstcResetForContext(key,role){const guessRef=pstcGuessDraftRef(role);if(guessDraftRef&&guessRef&&!pstcSameGuessDraftRef(guessDraftRef,guessRef))pstcRemoveGuessDraft(guessDraftRef);if(guessRef)guessDraftRef=guessRef;const draftKey=pstcSigningDraftKey(role);if(signingDraftKey&&draftKey&&signingDraftKey!==draftKey)pstcRemoveSigningDraft(signingDraftKey);if(draftKey)signingDraftKey=draftKey;if(openedKey===key)return;openedKey=key;for(const prefix of ["p1","p2"])for(let i=1;i<=3;i+=1){const name=pstcField(`${prefix}Signing${i}Name`);if(name&&typeof name.setAttribute==="function")name.setAttribute("maxlength","80");}pstcResetExpiryAttempts();pstcClearRole("playerOne");pstcClearRole("playerTwo");pstcSetError("");}
  const PSTC_MAX_ROWS=3;
  // r78 (HO-029): the shared marble confirm box (js/showdownConfirm.js, loaded on first use) replaces the native confirm().
  // It resolves true only for OK; Cancel, Esc or a box that cannot load resolve false (undefined when no loader exists).
  function pstcAskConfirm(message,tone){return typeof root.askShowdownConfirm==="function"?root.askShowdownConfirm(message,{tone}):typeof root.loadRuntimeScript==="function"?root.loadRuntimeScript("showdown-confirm","js/showdownConfirm.js",()=>typeof root.askShowdownConfirm==="function").then(()=>root.askShowdownConfirm(message,{tone}),()=>false):Promise.resolve(undefined);}
  // A lock cannot be undone, so a partly filled form asks first. Cancel (or any confirm failure) means do nothing; no confirm box at all means lock as before.
  async function pstcConfirmPartialLock(filled,noun){
    if(filled>=PSTC_MAX_ROWS)return true;
    return (await pstcAskConfirm(`Lock ${filled} of ${PSTC_MAX_ROWS} ${noun}? You cannot change them after locking.`,"primary"))!==false;
  }
  function pstcBuildGuesses(role){
    const prefix=pstcGuessPrefix(role),rows=[];
    for(let i=1;i<=3;i+=1){const type=pstcField(`${prefix}Guess${i}Type`),value=pstcField(`${prefix}Guess${i}Value`),kind=String(type?.value||""),id=pstcCanonical(value),display=String(value?.value||"").trim();if(!kind&&!display)continue;if((kind!=="league"&&kind!=="nationality")||!display||!id)pstcFail("TRANSFER_GUESSES_INVALID",`Complete guess ${i} with a FIFA 17 league or nationality.`);rows.push({slot:i,type:kind,valueId:id});}
    return rows;
  }
  // Red team R87-SP-02 (Rule Book cards 03 and 06): the manager's own Special Player is a free extra signing that a rival's
  // guess can never release, so he is refused as one of the three Transfer War signings. Asked of the season step (which
  // loaded the draw before the window opened), with the Setup confirm time this page already holds: no read, nothing in
  // any protocol document. Without them (older Showdown, draw not loaded) nothing is refused.
  function pstcIsOwnSpecial(role,name){
    try{const step=root.CareerModeRosterRouletteStep,request=pstcRequestContext(),setup=pstcSetupState(),at=setup?.setupUpdatedAtMs;
      return Boolean(step&&typeof step.isOwnSpecial==="function"&&request&&Number.isFinite(at)&&step.isOwnSpecial(request.rivalryId,at,role,name,setup?.setup?.clubs));}
    catch(_error){return false;}
  }
  // Hunt C3 (2.4.0): the rival's Special Player is never on any squad board either (#1173, R87-C-01: js/squadSheet.js keeps
  // both draws out of both squads), so LOCK refuses him too instead of letting him be scored and then vanish from the
  // Squad screen. The same draw both phones hold: no read, nothing stored.
  const pstcOtherRole=role=>role==="playerOne"?"playerTwo":"playerOne";
  function pstcIsRivalSpecial(role,name){return (role==="playerOne"||role==="playerTwo")&&pstcIsOwnSpecial(pstcOtherRole(role),name);}
  function pstcRivalSpecialText(role,name){return `${name} is ${pstcManagerName(pstcOtherRole(role))}'s Special Player. He cannot join your squad.`;}
  // r88 LOCK refusals (Nik 2026-11-03): LOCK refuses every signing the squad engine (js/squadSheet.js barred) keeps out of
  // this manager's later squads because of the Transfer War or the roulette, so a refusal is exactly an engine bar:
  //  - guessed: his own signing the rival guessed in an earlier season (release:true). Only that manager: the rival may sign him,
  //    and a club player with the same name is not blocked (the engine's guess exclusion is the signing's only).
  //  - shot: anyone the roulette shot on this manager's board in any season up to this one, club player or signing.
  // R92-01 (Nik 2026-11-13 19:26 UTC, "Yes, check the exact player"): the man is matched by his SoFIFA playerId first, the
  // folded name (rrKey) only when an id is missing on either side. A guessed row with an id bars that id; a shot signing bars
  // the ids of every kept signing of his name this manager had before that season (the board names a signing by name only).
  // A shot club player, or any row of the name without an id, bars the whole name too, as before. So the man himself is
  // refused under any spelling, and a different man who only shares the name may come in.
  // Pure: earlier[k] = {playerOne, playerTwo} verdict rows of season k (1..season-1); hits[k] = {playerOne, playerTwo} saved
  // spin outcomes (or null) of season k (1..season), as the engine replays them. Returns Map nameKey -> {name,
  // reason:"shot"|"guessed", season, ids, whole}: ids = the barred playerIds (sorted, under any name), whole = the whole name
  // is barred too. Shot wins the reason when both apply (the engine's own order); ids join and are never forgotten.
  function pstcNameKey(name){return String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();}
  const pstcPlayerId=value=>Number.isInteger(value)&&value>=1&&value<=999999?value:null;
  function pstcSavedShot(hits,k,role){const h=hits&&hits[k]&&hits[k][role];if(!h||typeof h!=="object"||h.fired!==true||typeof h.hitName!=="string"||!h.hitName.trim()||!Number.isInteger(h.hitSlot)||h.hitSlot<0||h.hitSlot>14)return null;const signing=Number.isInteger(h.hitSignedSeason)&&h.hitSignedSeason>=1&&h.hitSignedSeason<=10;return {name:h.hitName.trim(),signing,window:signing?h.hitSignedSeason:null};}
  // A shot signing's bar: the ids of this manager's kept signings named key in seasons 1..last, and the whole name when one
  // of them has no id (or none is found).
  // R96 (Nik 2026-11-17, item 6): only the man the roulette shot. The hit names him by name and window, so when every kept row
  // of the name has an id and the rows of that window name one man, only his id is barred: a namesake kept in another window
  // can be signed again. Two men of the name in that window: every kept id of the name, as before. The squad engine reads
  // the same rows the same way (js/squadSheet.js shotBar).
  function pstcSignedIds(earlier,last,role,key,window){
    const ids=[],inWindow=new Set();let found=false,whole=false;
    for(let j=1;j<=last;j+=1){const rows=Array.isArray(earlier)&&earlier[j]&&earlier[j][role];if(Array.isArray(rows))for(const row of rows){if(!row||row.release===true||typeof row.name!=="string"||pstcNameKey(row.name)!==key)continue;found=true;const id=pstcPlayerId(row.playerId);if(id===null)whole=true;else ids.push(id);if(j===window)inWindow.add(id);}}
    if(whole||!found)return {ids,whole:true};
    return inWindow.size===1&&!inWindow.has(null)?{ids:[...inWindow],whole:false}:{ids,whole:false};
  }
  function pstcRouletteBlocked(earlier,hits,season,role){
    const out=new Map();if((role!=="playerOne"&&role!=="playerTwo")||!Number.isInteger(season)||season<1)return out;
    const bars=new Map();
    const bar=(name,reason,k,{ids,whole})=>{const key=pstcNameKey(name);if(!key)return;const was=bars.get(key)||{name,reason,season:k,ids:new Set(),whole:false};
      for(const id of ids)was.ids.add(id);was.whole=was.whole||whole;bars.set(key,was);};
    for(let k=1;k<=season;k+=1){const shot=pstcSavedShot(hits,k,role);if(shot)bar(shot.name,"shot",k,shot.signing?pstcSignedIds(earlier,k-1,role,pstcNameKey(shot.name),shot.window):{ids:[],whole:true});}
    for(let k=1;k<season;k+=1){const rows=Array.isArray(earlier)&&earlier[k]&&earlier[k][role];if(Array.isArray(rows))for(const row of rows){const name=row&&row.release===true&&typeof row.name==="string"?row.name.trim():"";if(name){const id=pstcPlayerId(row.playerId);bar(name,"guessed",k,id===null?{ids:[],whole:true}:{ids:[id],whole:false});}}}
    for(const [key,b] of bars)out.set(key,Object.freeze({name:b.name,reason:b.reason,season:b.season,ids:Object.freeze([...b.ids].sort((x,y)=>x-y)),whole:b.whole}));
    return out;
  }
  // The bar a signing (name, optional playerId) meets, or null: an id barred under any name first, then his name when it is
  // barred as a whole or he has no id. The squad engine asks the same question (js/squadSheet.js barFor).
  function pstcBlockedFor(map,name,playerId){
    if(!(map instanceof Map))return null;const id=pstcPlayerId(playerId),key=pstcNameKey(name);
    if(id!==null)for(const entry of map.values())if(Array.isArray(entry.ids)&&entry.ids.includes(id))return entry;
    const entry=key?map.get(key):null;
    return entry&&(entry.whole!==false||id===null)?entry:null;
  }
  // The data for it, from this phone first: the verdicts and saved spins the roulette kept here, and this manager's own outcome
  // of this season's spin. A phone that never ran this Showdown's roulette (a fresh browser after the window opened) reads what
  // it misses with the roulette's own plain gets (pstcRouletteVerdicts; for this season the spin record only) and keeps it, so
  // the next LOCK reads nothing. A Showdown from before Roster Roulette refuses nothing and reads nothing.
  const PSTC_BLOCKED_CHECK_TEXT="Your signings could not be checked against the roulette. Check the connection and tap LOCK again.";
  let blockedMemo=null;
  async function pstcCurrentHits(request,role){
    const kept=pstcKeptHits(request.rivalryId,request.seasonNumber);if(kept)return kept;
    const own=pstcPendingOutcome(request,role);if(own)return {[role]:own};
    if(typeof provider?.readRouletteSeason!=="function")pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
    const result=await provider.readRouletteSeason({...await pstcRouletteServices(),rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,managerRole:role,verdicts:false});
    if(!result||result.ok!==true)pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
    return pstcKeepHits(request.rivalryId,request.seasonNumber,result.hits);
  }
  async function pstcLoadBlocked(request,role){
    const earlier=[null],hits=[null];
    const results=await Promise.all(Array.from({length:request.seasonNumber-1},(_,i)=>pstcRouletteVerdicts(request,i+1)));
    for(const result of results){if(!result||result.ok!==true)pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);earlier.push(result.verdicts);hits.push(result.hits||null);}
    hits[request.seasonNumber]=await pstcCurrentHits(request,role);
    await pstcReplayMissingHits(request,role,hits);
    return pstcRouletteBlocked(earlier,hits,request.seasonNumber,role);
  }
  // FR6-03 (Fable FR6, 3.0 RC): a season whose spin mark lost its outcome (a bare mark: the mark is there, the shot is not;
  // js/sparkSharedTransferChallenge.js reads it as null) left LOCK with no shot bar for it, while the squad step replays that
  // shot (js/squadSheetStep.js sqsHistory, "spin mark lost its outcome") and keeps the man out. LOCK now asks the very same
  // replay (pstcSquadReplayHits: the roulette engine on that season's two locked squads and its Chamber Men cylinders), so
  // a refusal is still exactly an engine bar. Only for such a season (a whole outcome reads nothing more); a replay that
  // cannot run refuses with the TRY AGAIN words, as the squad step does, never a lock accepted unchecked.
  async function pstcReplayMissingHits(request,role,hits){
    const missing=[];for(let k=1;k<=request.seasonNumber;k+=1)if(!(hits[k]&&hits[k][role]))missing.push(k);
    if(!missing.length)return hits;
    const fail=()=>pstcFail("TRANSFER_ROULETTE_CHECK_FAILED",PSTC_BLOCKED_CHECK_TEXT);
    const confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;if(!Number.isFinite(confirmedAtMs)||!view?.managerRole)fail();
    const steps=await pstcSquadSteps();if(!steps)fail();
    const ctx=pstcSquadContext(request,"pre",null);
    // A Showdown the squad step does not play (none in 3.0) replays nothing there either: the engine's own rule, as before.
    if(typeof steps.step.applies==="function"&&!steps.step.applies(ctx))return hits;
    ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,ctx.clubs);if(ctx.special===undefined)fail();
    const provided=await pstcProviderOptions(request,true);if(!provided?.options)fail();
    const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
    // Codex P2 on #1676: a replay reads season k's boards, which replay earlier seasons' lost shots (either manager's) through
    // ctx.replayHits on a board-cache miss, exactly as pstcSquadFirst and pstcSquadAfterTransfers wire it.
    ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
    for(const k of missing){
      let replayed=null;try{replayed=await pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);}catch(_error){replayed=null;}
      if(!replayed||!replayed[role])fail();
      hits[k]={...(hits[k]||{}),[role]:replayed[role]};
    }
    return hits;
  }
  function pstcBlockedNow(request=pstcRequestContext(),role=view?.managerRole){
    // r91 cut fix: every Showdown with a readable confirm time plays the roulette (step 2 removed the provider's old
    // rouletteFromMs boundary, which left this check always empty, so LOCK let a shot or guessed player be signed again).
    const at=pstcSetupState()?.setupUpdatedAtMs;
    if(!request||!role||!Number.isInteger(request.seasonNumber)||!Number.isFinite(at)||!provider?.rouletteEligible?.(at))return Promise.resolve(new Map());
    const key=`${request.key}|${role}`;if(blockedMemo&&blockedMemo.key===key)return blockedMemo.run;
    const run=pstcLoadBlocked(request,role);blockedMemo={key,run};
    run.catch(()=>{if(blockedMemo&&blockedMemo.run===run)blockedMemo=null;});
    return run;
  }
  // r91 (2.4.0) Transfer War name autocomplete (js/playerSearch.js + the "player" kind of js/transferSelector.js).
  // - The list file is fetched at idle once the Transfer War screen shows, never on Home, and no screen waits on it.
  // - A pick fills POS (his first FIFA position) and nationality in every season, and OVR and previous league in season 1
  //   only: ratings and clubs move in every save from season 2 (Nik 2026-11-11 00:07 UTC). Every field stays editable.
  // - The list marks a player LOCK would refuse (guessed before, shot, own Special Player) with LOCK's own words. It asks
  //   only what this page already holds: the blocked map once LOCK's check has run here (warmed on the first name-box focus,
  //   the same reads LOCK would make, memoised so LOCK then reads nothing). LOCK stays the authority either way.
  // - The SoFIFA id of a picked player rides on the box, in this phone's draft and, from the r91 Rules deploy, on the locked
  //   signing row as the optional playerId (1..999999). A typed name, or a picked name edited afterwards, has none.
  let playerListAsked=false,blockedSeen=null;
  function pstcWarmPlayerList(){
    if(playerListAsked||!pstcTransferScreenVisible()||typeof root.ensureTransferPlayerList!=="function")return;playerListAsked=true;root.ensureTransferPlayerList(null);
  }
  function pstcEnhancePlayerNames(role,enabled){
    if(typeof root.enhanceTransferSelector!=="function")return;const prefix=pstcRolePrefix(role);
    for(let i=1;i<=3;i+=1){const input=pstcField(`${prefix}Signing${i}Name`);if(!input)continue;if(enabled)root.enhanceTransferSelector(input,"player");}
  }
  function pstcPlayerSlot(input){const match=/^(p1|p2)Signing([1-3])Name$/.exec(input?.id||"");return match?{prefix:match[1],slot:Number(match[2]),role:match[1]==="p1"?"playerOne":"playerTwo"}:null;}
  function pstcBlockedText(role,name,playerId){
    const out=blockedSeen&&blockedSeen.key===`${pstcRequestContext()?.key}|${role}`?pstcBlockedFor(blockedSeen.map,name,playerId):null;
    if(out)return out.reason==="shot"?`${name} was shot in the roulette. He cannot come back.`:`${name} was guessed by ${pstcManagerName(role==="playerOne"?"playerTwo":"playerOne")}. You cannot sign him again.`;
    if(pstcIsOwnSpecial(role,name))return `${name} is your Special Player. He is a free extra signing, so do not enter him here.`;
    if(pstcIsRivalSpecial(role,name))return pstcRivalSpecialText(role,name);
    return "";
  }
  root.CareerModeTransferPlayerBlocked=(input,name,playerId)=>{const where=pstcPlayerSlot(input);return where&&where.role===view?.managerRole?pstcBlockedText(where.role,name,playerId):"";};
  function pstcPlayerFocus(event){
    const where=pstcPlayerSlot(event?.target);if(!where||where.role!==view?.managerRole||view?.state?.phase!=="SIGNING_ENTRY"||pstcReplayPhase())return;
    const request=pstcRequestContext(),role=where.role,key=request?`${request.key}|${role}`:"";if(!key||(blockedSeen&&blockedSeen.key===key))return;
    pstcBlockedNow(request,role).then(map=>{if(map instanceof Map)blockedSeen={key,map};},()=>{});
  }
  function pstcPlayerPick(event){
    const where=pstcPlayerSlot(event?.target),player=event?.detail?.player;if(!where||!player||where.role!==view?.managerRole)return;
    const base=`${where.prefix}Signing${where.slot}`,pos=pstcField(`${base}Position`),ovr=pstcField(`${base}Overall`),league=pstcField(`${base}League`),nationality=pstcField(`${base}Nationality`);
    const season=Number(view?.seasonNumber||pstcRequestContext()?.seasonNumber||0);
    if(pos&&SIGNING_POSITIONS.includes(player.position))pos.value=player.position;
    const nationalityId=player.nationalityId||(typeof root.resolveFifa17TransferOption==="function"?root.resolveFifa17TransferOption("nationality",player.nationality)?.id:"")||"";
    if(nationality&&nationalityId)pstcSetSelector(nationality,"nationality",nationalityId);
    if(season===1){if(ovr&&Number.isInteger(player.overall))ovr.value=String(player.overall);if(league&&player.leagueId)pstcSetSelector(league,"league",player.leagueId);}
    // No save here: the selector sends "change" on the name box right after this event, and the draft save reads every field.
  }
  // A refusal the manager can act on: shown word for word (a hyphenated name never turns it into the generic error).
  function pstcRefuse(code,message){const error=new Error(message);error.code=code;error.plain=true;throw error;}
  function pstcBuildSignings(role,blocked=null){
    const prefix=pstcRolePrefix(role),rows=[];
    for(let i=1;i<=3;i+=1){const name=pstcField(`${prefix}Signing${i}Name`),ovr=pstcField(`${prefix}Signing${i}Overall`),pos=pstcField(`${prefix}Signing${i}Position`),league=pstcField(`${prefix}Signing${i}League`),nationality=pstcField(`${prefix}Signing${i}Nationality`),player=String(name?.value||"").trim(),ovrText=String(ovr?.value||"").trim(),posText=String(pos?.value||"").trim(),leagueId=pstcCanonical(league),nationalityId=pstcCanonical(nationality),hasAny=Boolean(player||ovrText||posText||String(league?.value||"").trim()||String(nationality?.value||"").trim());if(!hasAny)continue;const pickedId=/^[1-9][0-9]{0,5}$/.test(String(name?.dataset?.playerId||""))?Number(name.dataset.playerId):null,out=player&&blocked&&pstcBlockedFor(blocked,player,pickedId);if(out)pstcRefuse(out.reason==="shot"?"TRANSFER_SIGNING_SHOT":"TRANSFER_SIGNING_GUESSED_BEFORE",out.reason==="shot"?`${player} was shot in the roulette. He cannot come back.`:`${player} was guessed by ${pstcManagerName(role==="playerOne"?"playerTwo":"playerOne")}. You cannot sign him again.`);if(!player||!leagueId||!nationalityId||(ovr&&!/^[3-9][0-9]$/.test(ovrText))||(pos&&!SIGNING_POSITIONS.includes(posText)))pstcFail("TRANSFER_SIGNINGS_INVALID",`Complete signing ${i} with player name, position, overall (30-99), previous league and nationality.`);if(pstcIsOwnSpecial(role,player))pstcFail("TRANSFER_SIGNING_SPECIAL_PLAYER",`Signing ${i} is your Special Player, a free extra signing that no guess can release. Do not enter him here.`);if(pstcIsRivalSpecial(role,player))pstcRefuse("TRANSFER_SIGNING_RIVAL_SPECIAL_PLAYER",pstcRivalSpecialText(role,player));const row={slot:i,name:player,leagueId,nationalityId};if(ovr)row.overall=Number(ovrText);if(pos)row.position=posText;const playerId=String(name?.dataset?.playerId||"");if(/^[1-9][0-9]{0,5}$/.test(playerId))row.playerId=Number(playerId);rows.push(row);}
    return rows;
  }
  function pstcSyncGuessValue(type,value,editable){
    if(!value)return;const kind=String(type?.value||""),valid=kind==="league"||kind==="nationality";
    if(valid){if(typeof root.updateTransferSelectorKind==="function")root.updateTransferSelectorKind(value,kind);value.placeholder=kind==="league"?"Search FIFA 17 league":"Search nationality";pstcDisable(value,!editable);return;}
    value.value="";delete value.dataset.canonicalId;delete value.dataset.canonicalLabel;value.placeholder="Pick League or Nationality first";pstcDisable(value,true);
  }
  function pstcSyncOwnGuessControls(role,editable){
    const prefix=pstcGuessPrefix(role);for(let i=1;i<=3;i+=1)pstcSyncGuessValue(pstcField(`${prefix}Guess${i}Type`),pstcField(`${prefix}Guess${i}Value`),editable);
  }
  function pstcGuessTypeChange(event){
    if(!pstcSharedMarker()||view?.state?.phase!=="GUESS_ENTRY")return;const role=view?.managerRole,target=event.target;if(!role||!target?.id)return;
    const prefix=pstcGuessPrefix(role),match=target.id.match(new RegExp(`^${prefix}Guess([1-3])Type$`));if(!match)return;
    pstcSyncGuessValue(target,pstcField(`${prefix}Guess${match[1]}Value`),!busy&&!view?.state?.guessLockedRoles?.includes(role));
  }
  function pstcPopulateGuesses(role,guesses){const prefix=pstcGuessPrefix(role);for(let i=1;i<=3;i+=1){const row=(guesses||[]).find(item=>item.slot===i),type=pstcField(`${prefix}Guess${i}Type`),value=pstcField(`${prefix}Guess${i}Value`);if(type)type.value=row?.type||"";if(value&&row){if(typeof root.updateTransferSelectorKind==="function")root.updateTransferSelectorKind(value,row.type);pstcSetSelector(value,row.type,row.valueId);}else if(value){value.value="";delete value.dataset.canonicalId;delete value.dataset.canonicalLabel;}}}
  function pstcPopulateSignings(role,signings){const prefix=pstcRolePrefix(role);for(let i=1;i<=3;i+=1){const row=(signings||[]).find(item=>item.slot===i),name=pstcField(`${prefix}Signing${i}Name`),ovr=pstcField(`${prefix}Signing${i}Overall`),pos=pstcField(`${prefix}Signing${i}Position`);if(name){name.value=row?.name||"";if(Number.isInteger(row?.playerId)&&row.playerId>0)name.dataset.playerId=String(row.playerId);else delete name.dataset.playerId;}if(ovr)ovr.value=Number.isInteger(row?.overall)?String(row.overall):"";if(pos)pos.value=SIGNING_POSITIONS.includes(row?.position)?row.position:"";pstcSetSelector(pstcField(`${prefix}Signing${i}League`),"league",row?.leagueId||"");pstcSetSelector(pstcField(`${prefix}Signing${i}Nationality`),"nationality",row?.nationalityId||"");}}
  function pstcPopulateRole(role,inputs){if(!inputs)return;if(inputs.guesses)pstcPopulateGuesses(role,inputs.guesses);if(inputs.signings)pstcPopulateSignings(role,inputs.signings);}
  let signingDraftKey="";
  function pstcSigningDraftKey(role){const request=pstcRequestContext();return request&&role?(`cms.signingDraft.v1:${request.rivalryId}:${request.seasonNumber}:${role}`):"";}
  function pstcRemoveSigningDraft(key){if(key&&typeof root.removeStorageValue==="function")root.removeStorageValue(key);}
  function pstcClearSigningDraft(role){const key=pstcSigningDraftKey(role);pstcRemoveSigningDraft(key);if(signingDraftKey===key)signingDraftKey="";}
  function pstcSaveSigningDraft(role){
    const request=pstcRequestContext(),state=view?.state;
    if(!request||!state||state.phase!=="SIGNING_ENTRY"||state.signingLockedRoles?.includes(role)||view.managerRole!==role||pstcReplayPhase())return false;
    const prefix=pstcRolePrefix(role),rows=[];
    for(let slot=1;slot<=3;slot+=1){const name=pstcField(`${prefix}Signing${slot}Name`),ovr=pstcField(`${prefix}Signing${slot}Overall`),pos=pstcField(`${prefix}Signing${slot}Position`),league=pstcField(`${prefix}Signing${slot}League`),nationality=pstcField(`${prefix}Signing${slot}Nationality`);rows.push({slot,name:String(name?.value||""),...(/^[1-9][0-9]{0,5}$/.test(name?.dataset?.playerId||"")?{playerId:Number(name.dataset.playerId)}:{}),overall:String(ovr?.value||""),position:String(pos?.value||""),leagueId:pstcCanonical(league),league:String(league?.value||""),nationalityId:pstcCanonical(nationality),nationality:String(nationality?.value||"")});}
    const key=pstcSigningDraftKey(role);if(!key||typeof root.writeStorageValue!=="function")return false;if(!root.writeStorageValue(key,JSON.stringify({version:1,rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role,rows})))return false;signingDraftKey=key;return true;
  }
  function pstcRestoreSigningDraft(role,own,force=false){
    const key=pstcSigningDraftKey(role),request=pstcRequestContext(),state=view?.state;
    if(!key||!request||!state||state.phase!=="SIGNING_ENTRY")return false;
    const shared=Array.isArray(own?.signings)?own.signings:[];
    if(state.signingLockedRoles?.includes(role)||shared.length){pstcRemoveSigningDraft(key);return false;}
    let draft;try{draft=JSON.parse((typeof root.readStorageValue==="function"?root.readStorageValue(key):null)||"null");}catch(_error){return false;}
    if(!draft||draft.version!==1||draft.rivalryId!==request.rivalryId||Number(draft.seasonNumber)!==request.seasonNumber||draft.role!==role||!Array.isArray(draft.rows))return false;
    const prefix=pstcRolePrefix(role);
    for(let slot=1;slot<=3;slot+=1){if(shared.some(row=>Number(row.slot)===slot))continue;const row=draft.rows.find(item=>Number(item.slot)===slot);if(!row)continue;const name=pstcField(`${prefix}Signing${slot}Name`),ovr=pstcField(`${prefix}Signing${slot}Overall`),pos=pstcField(`${prefix}Signing${slot}Position`),league=pstcField(`${prefix}Signing${slot}League`),nationality=pstcField(`${prefix}Signing${slot}Nationality`);const fill=node=>node&&(force||!String(node.value||""));if(fill(name)){name.value=String(row.name||"");if(Number.isInteger(row.playerId)&&row.playerId>0)name.dataset.playerId=String(row.playerId);else delete name.dataset.playerId;}if(fill(ovr))ovr.value=String(row.overall||"").replace(/\D/g,"").slice(0,2);if(fill(pos)&&(force||SIGNING_POSITIONS.includes(row.position)))pos.value=SIGNING_POSITIONS.includes(row.position)?row.position:"";if(fill(league)){if(row.leagueId)pstcSetSelector(league,"league",row.leagueId);else{league.value=String(row.league||"");delete league.dataset.canonicalId;delete league.dataset.canonicalLabel;}}if(fill(nationality)){if(row.nationalityId)pstcSetSelector(nationality,"nationality",row.nationalityId);else{nationality.value=String(row.nationality||"");delete nationality.dataset.canonicalId;delete nationality.dataset.canonicalLabel;}}}
    signingDraftKey=key;return true;
  }
  // QoL 6: half-typed guesses against the rival survive a reload. Own manager only, this device only, through the js/storage.js draft helpers; removed on lock.
  let guessDraftRef=null;
  function pstcGuessDraftRef(role){const request=pstcRequestContext();return request&&role?{rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role}:null;}
  function pstcSameGuessDraftRef(a,b){return Boolean(a&&b&&a.rivalryId===b.rivalryId&&a.seasonNumber===b.seasonNumber&&a.role===b.role);}
  function pstcGuessDraftKey(ref){return ref?`cms.draft.v1:${ref.rivalryId}:${ref.seasonNumber}:${ref.role}:transferGuess`:"";}
  function pstcRemoveGuessDraft(ref){const key=pstcGuessDraftKey(ref);if(key&&typeof root.removeStorageValue==="function")root.removeStorageValue(key);}
  function pstcClearGuessDraft(role){const ref=pstcGuessDraftRef(role);pstcRemoveGuessDraft(ref);if(pstcSameGuessDraftRef(guessDraftRef,ref))guessDraftRef=null;}
  function pstcSaveGuessDraft(role){
    const request=pstcRequestContext(),state=view?.state;
    if(!request||!state||state.phase!=="GUESS_ENTRY"||state.guessLockedRoles?.includes(role)||view.managerRole!==role||pstcReplayPhase()||typeof root.writeStorageValue!=="function")return false;
    const prefix=pstcGuessPrefix(role),rows=[];
    for(let slot=1;slot<=3;slot+=1){const type=pstcField(`${prefix}Guess${slot}Type`),value=pstcField(`${prefix}Guess${slot}Value`),kind=String(type?.value||""),text=String(value?.value||"");if(!kind&&!text)continue;rows.push({slot,type:kind,valueId:pstcCanonical(value),value:text});}
    if(!rows.length){pstcClearGuessDraft(role);return true;}
    const ref=pstcGuessDraftRef(role);if(root.writeStorageValue(pstcGuessDraftKey(ref),JSON.stringify({version:1,rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role,rows}))!==true)return false;guessDraftRef=ref;return true;
  }
  function pstcRestoreGuessDraft(role,own){
    const request=pstcRequestContext(),state=view?.state;
    if(!request||!state||state.phase!=="GUESS_ENTRY"||typeof root.readStorageValue!=="function")return false;
    if(state.guessLockedRoles?.includes(role)||(Array.isArray(own?.guesses)&&own.guesses.length)){pstcClearGuessDraft(role);return false;}
    let saved;try{saved=JSON.parse(root.readStorageValue(pstcGuessDraftKey(pstcGuessDraftRef(role)))||"null");}catch(_error){return false;}
    if(!saved||saved.version!==1||saved.rivalryId!==request.rivalryId||Number(saved.seasonNumber)!==request.seasonNumber||saved.role!==role||!Array.isArray(saved.rows))return false;
    const prefix=pstcGuessPrefix(role);
    for(let slot=1;slot<=3;slot+=1){
      const row=saved.rows.find(item=>Number(item?.slot)===slot),type=pstcField(`${prefix}Guess${slot}Type`),value=pstcField(`${prefix}Guess${slot}Value`);
      if(!row||!type||!value||String(type.value||"")||String(value.value||""))continue;
      const kind=String(row.type||"");if(kind!=="league"&&kind!=="nationality")continue;
      type.value=kind;pstcSyncGuessValue(type,value,true);
      const text=String(row.value||"").slice(0,120);if(row.valueId||text)pstcSetSelector(value,kind,String(row.valueId||text));
    }
    guessDraftRef=pstcGuessDraftRef(role);return true;
  }
  function pstcGuessDraftChange(event){
    const target=event?.target,role=view?.managerRole;if(!target?.id||!role||!pstcSharedMarker())return;
    const prefix=pstcGuessPrefix(role);if(!new RegExp(`^${prefix}Guess[1-3](Type|Value)$`).test(target.id))return;
    if(view?.state?.phase!=="GUESS_ENTRY"||view.state.guessLockedRoles?.includes(role))return;
    pstcTapClear("lockGuesses",pstcRequestContext(),role);pstcSaveGuessDraft(role);
    // The selector fills its canonical id in its own input handler, which runs after this capture handler; save once more when it has.
    if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(view?.managerRole===role)pstcSaveGuessDraft(role);},0);
  }
  function pstcDisableRole(role,disabled){const signing=pstcRolePrefix(role),guess=pstcGuessPrefix(role);for(let i=1;i<=3;i+=1){[`${signing}Signing${i}Name`,`${signing}Signing${i}Overall`,`${signing}Signing${i}Position`,`${signing}Signing${i}League`,`${signing}Signing${i}Nationality`,`${guess}Guess${i}Type`,`${guess}Guess${i}Value`].forEach(id=>pstcDisable(pstcField(id),disabled));}}
  function pstcRenderVerdictCard(role,rows){const target=pstcField(role==="playerOne"?"transferResultsOne":"transferResultsTwo");if(!target)return;target.replaceChildren();const heading=root.document.createElement("h4");heading.textContent=`${pstcManagerName(role)} · ${pstcClubName(role)}`;target.append(heading);if(!rows||!rows.length){const empty=root.document.createElement("p");empty.textContent="No signings were entered.";target.append(empty);return;}rows.forEach(row=>{const item=root.document.createElement("p"),name=root.document.createElement("strong"),status=root.document.createElement("span");name.textContent=row.name;status.textContent=row.release?"RELEASE · MATCHED BY RIVAL GUESS":"KEEP · NO RIVAL GUESS MATCH";item.append(name,root.document.createTextNode(" — "),status);target.append(item);});}
  function pstcRenderVerdictLoading(role){const target=pstcField(role==="playerOne"?"transferResultsOne":"transferResultsTwo");if(!target)return;target.replaceChildren();const heading=root.document.createElement("h4");heading.textContent=`${pstcManagerName(role)} · ${pstcClubName(role)}`;const line=root.document.createElement("p");line.textContent="Saved. Loading the verdicts…";target.append(heading,line);}
  function pstcRenderProgress(phase){
    const localPhase=PHASE_PROGRESS[phase]||"window",order=["window","guess_entry","signing_entry","completed"],index=order.indexOf(localPhase),screen=pstcField("transferChallenge");
    if(screen)screen.dataset.transferPhase=localPhase;
    root.document?.querySelectorAll?.("#transferPhaseNavigator [data-transfer-phase-step]").forEach(step=>{const stepIndex=order.indexOf(step.dataset.transferPhaseStep);step.classList.toggle("active",stepIndex===index);step.classList.toggle("done",stepIndex>=0&&stepIndex<index);});
    const copy={NOT_STARTED:`Transfer Window · ${pstcManagerName(view?.setup?.coordinatorRole||"playerOne")} starts the 15-minute window.`,WINDOW_OPEN:"Transfer Window · you both see the same clock and can agree to end it early.",GUESS_ENTRY:"Guesses · enter your guesses. Your rival cannot see them yet.",SIGNING_ENTRY:"Signings · guesses are locked. Enter the signings you made in FIFA 17.",COMPLETED:"Verdicts · both sides are revealed and checked the same way."};
    pstcText("transferPhaseIntro",copy[phase]||copy.NOT_STARTED);
  }
  function pstcRenderTimer(){
    if(pstcExpiryPaused())return;
    const timer=pstcField("transferTimerDisplay"),state=view?.state;if(!timer)return;
    if(pstcReplayPhase()){timer.textContent="REPLAY";return;}
    if(!state||state.phase!=="WINDOW_OPEN"){timer.textContent=state?"00:00":"15:00";return;}
    const request=pstcRequestContext();
    if(!request||!pstcClockReady(request)){timer.textContent="SYNC";return;}
    const now=pstcAuthoritativeNow(request),deadline=Number(state.startedAtEpochMs)+15*60*1000,remaining=Math.max(0,Math.ceil((deadline-now)/1000)),minutes=Math.floor(remaining/60),seconds=remaining%60;timer.textContent=`${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}`;
    const revision=Number(view.revision);
    if(expiryAttemptContextKey!==request.key||expiryAttemptRevision!==revision){pstcResetExpiryAttempts();expiryAttemptContextKey=request.key;expiryAttemptRevision=revision;}
    const retryAllowed=!expiryPermissionDenied&&expiryAttemptCount<EXPIRY_MAX_ATTEMPTS&&(expiryAttemptCount===0||now-expiryAttemptAt>=EXPIRY_RETRY_MS);
    if(remaining===0&&!busy&&retryAllowed){expiryAttemptCount+=1;expiryAttemptAt=now;void pstcMutate("advanceExpiredWindow");}
  }
  // r75: a screen that starts or stops waiting on the partner registers its live listener at once (on the render that
  // shows the new state) instead of on the next 3 s check, so the partner's move is seen as soon as it lands.
  let pstcWatchedKey=null;
  function pstcWatchSync(){let key="";try{key=pstcWaitingKey()+"|"+(root.document?.visibilityState||"");}catch(_error){key="";}if(key===pstcWatchedKey)return;pstcWatchedKey=key;try{pstcWatchWait();}catch(_error){}}
  // r91: every render disables both cards' fields and enables this manager's own again, and disabling a focused box blurs it.
  // A render comes on every poll and every rival move, so the box being typed in gets its focus, caret and list back when it
  // is still enabled after the render (a lock or phase change leaves it disabled, and then it stays blurred).
  function pstcRender(){
    const doc=root.document,node=doc&&doc.activeElement,screen=pstcField("transferChallenge");
    const keep=node&&screen&&screen.contains(node)&&/^(INPUT|SELECT|TEXTAREA)$/.test(node.tagName)?node:null;
    let sel=null,listOpen=false;if(keep){try{if(typeof keep.selectionStart==="number")sel=[keep.selectionStart,keep.selectionEnd,keep.selectionDirection||"none"];}catch(_error){sel=null;}listOpen=keep.getAttribute("aria-expanded")==="true";}
    try{return pstcRenderNow();}
    finally{
      if(keep&&keep.isConnected&&!keep.disabled&&doc.activeElement!==keep){
        try{keep.focus({preventScroll:true});if(sel)keep.setSelectionRange(sel[0],sel[1],sel[2]);}catch(_error){}
        if(!listOpen&&keep.getAttribute("aria-expanded")==="true"&&typeof root.closeAllTransferSelectors==="function")root.closeAllTransferSelectors();
      }
    }
  }
  function pstcRenderNow(){
    if(!root.document||!pstcSharedMarker())return false;
    pstcCapSigningNames();pstcWatchSync();pstcWarmPlayerList();
    const state=view?.state||null,role=view?.managerRole||pstcSetupState()?.managerRole||null;
    if(!role)return false;
    const key=viewContextKey||pstcBoundContextKey(view?.rivalryId||pstcSetupState()?.rivalryId||"",view?.seasonNumber||pstcSeason());pstcResetForContext(key,role);
    const other=role==="playerOne"?"playerTwo":"playerOne",actualPhase=state?.phase||"NOT_STARTED",replayPhase=pstcReplayPhase(key),phase=replayPhase||actualPhase,isReplay=Boolean(replayPhase),own=view?.ownInputs||null,opponent=view?.opponentInputs||null,screen=pstcField("transferChallenge");
    if(screen){if(isReplay)screen.dataset.sharedTransferReplay=phase;else delete screen.dataset.sharedTransferReplay;}
    pstcRenderProgress(phase);
    pstcText("transferChallengeTitle",`SEASON ${view?.seasonNumber||pstcSeason()} TRANSFER WAR`);pstcText("transferManagerOne",pstcManagerName("playerOne"));pstcText("transferManagerTwo",pstcManagerName("playerTwo"));pstcText("transferClubOne",pstcClubName("playerOne"));pstcText("transferClubTwo",pstcClubName("playerTwo"));pstcText("guessAgainstOneHeading",`${pstcManagerName("playerTwo")} guesses ${pstcManagerName("playerOne")}'s signings`);pstcText("guessAgainstTwoHeading",`${pstcManagerName("playerOne")} guesses ${pstcManagerName("playerTwo")}'s signings`);
    const start=pstcField("startTransferTimer"),end=pstcField("endTransferTimer"),complete=pstcField("completeTransferChallenge"),continueButton=pstcField("continueFromTransfers"),results=pstcField("transferChallengeResults"),actionBar=pstcField("transferPhaseActionBar"),signingGrid=root.document.querySelector("#transferChallenge .transferManagersGrid"),guessGrid=root.document.querySelector("#transferChallenge .transferGuessesGrid"),privacy=pstcField("transferGuessPrivacyNote"),summary=pstcField("transferPhaseLockSummary");
    if(start)delete start.dataset.rouletteWait;pstcHidden(start,true);pstcHidden(end,true);pstcHidden(complete,true);pstcHidden(actionBar,true);pstcHidden(continueButton,true);pstcHidden(results,true);pstcHidden(signingGrid,true);pstcHidden(guessGrid,true);pstcHidden(privacy,true);pstcHidden(summary,true);pstcHidden(pstcOwnSigningCard(role),false);pstcHidden(pstcOtherSigningCard(role),true);pstcHidden(pstcOwnGuessCard(role),false);pstcHidden(pstcOtherGuessCard(role),true);pstcDisableRole("playerOne",true);pstcDisableRole("playerTwo",true);
    if(own)pstcPopulateRole(role,own);if(actualPhase==="SIGNING_ENTRY"&&state?.signingLockedRoles?.includes(role))pstcClearSigningDraft(role);if(actualPhase==="SIGNING_ENTRY"&&!isReplay&&!state?.signingLockedRoles?.includes(role))pstcRestoreSigningDraft(role,own);
    if(actualPhase==="SIGNING_ENTRY"||actualPhase==="COMPLETED"||(actualPhase==="GUESS_ENTRY"&&state?.guessLockedRoles?.includes(role)))pstcClearGuessDraft(role);else if(actualPhase==="GUESS_ENTRY"&&!isReplay)pstcRestoreGuessDraft(role,own);
    if(phase==="NOT_STARTED"){
      // Codex C2-02: this manager's own refused spin mark (the window cannot open without it) is shown on either phone, never
      // hidden behind the partner's "waiting for Daniel" line.
      // Fable F6-03: the missing marks are worked out for both roles (no read), so the partner whose own mark is still being
      // saved sees that, not "waiting for the coordinator to start" while the coordinator's phone waits for his spin.
      const missing=isReplay?[]:pstcSpinsMissing(),ownMissing=missing.includes(role);
      const ownRefused=!isReplay&&Boolean(spinRefusedKey&&spinRefusedKey===pstcRequestContext()?.key&&ownMissing);
      pstcText("transferPhaseStatus",ownRefused?"READY · YOUR SPIN WAS NOT SAVED · RELOAD TO RETRY":role===view?.setup?.coordinatorRole?"READY · YOU START THE WINDOW":ownMissing?"READY · SAVING YOUR ROULETTE SPIN…":`READY · WAITING FOR ${String(pstcManagerName(view?.setup?.coordinatorRole||"playerOne")).toUpperCase()} TO START`);
      if(role===view?.setup?.coordinatorRole){
        pstcHidden(start,false);
        // RT5-FLOW-02: until both marks are on the server the button is the waiting line: full gold edge and words (HO-027,
        // never dimmed; css/transfer.css), not tappable, and it turns into START by itself when the partner's mark arrives.
        if(missing.length){const refusedHere=Boolean(spinRefusedKey&&spinRefusedKey===pstcRequestContext()?.key&&missing.includes(view.managerRole));const label=refusedHere?"YOUR SPIN WAS NOT SAVED · RELOAD TO RETRY":missing.includes(other)?`WAITING FOR ${String(pstcManagerName(other)).toUpperCase()} TO SPIN THE ROULETTE`:"SAVING YOUR ROULETTE SPIN…";start.textContent=label;start.dataset.rouletteWait="true";pstcDisable(start,true);pstcText("transferPhaseStatus",`READY · ${label}`);}
        else{delete start.dataset.rouletteWait;start.textContent="START 15-MINUTE WINDOW";pstcDisable(start,busy);}
      }
    }else if(phase==="WINDOW_OPEN"){
      if(isReplay){pstcText("transferPhaseStatus","REPLAY · TRANSFER WINDOW");pstcText("transferTimerDisplay","REPLAY");}
      else{const requested=state.endRequestedRoles?.includes(role);pstcText("transferPhaseStatus",requested?"TRANSFER WINDOW LIVE · YOU ASKED TO END EARLY":"TRANSFER WINDOW LIVE · BUILD YOUR FIFA 17 SQUAD");pstcHidden(end,false);end.textContent=requested?"EARLY END REQUESTED ✓":"REQUEST EARLY END";pstcDisable(end,busy||requested);pstcRenderTimer();}
    }else if(phase==="GUESS_ENTRY"){
      const locked=state.guessLockedRoles?.includes(role);pstcText("transferPhaseStatus",isReplay?"REPLAY · GUESSES":locked?"GUESSES LOCKED · WAITING FOR YOUR RIVAL":"GUESSES · HIDDEN FROM YOUR RIVAL UNTIL YOU BOTH LOCK");pstcHidden(guessGrid,false);pstcHidden(privacy,false);if(privacy)privacy.textContent=isReplay?"Replay: read-only. Nothing new about your rival is shown.":"Enter your guesses. Your rival cannot see them until you both lock.";if(!isReplay&&!locked){const card=pstcOwnGuessCard(role);card?.querySelectorAll("input,select").forEach(node=>pstcDisable(node,false));pstcSyncOwnGuessControls(role,true);pstcHidden(actionBar,false);pstcHidden(complete,false);complete.textContent="LOCK MY GUESSES";pstcDisable(complete,busy);}
    }else if(phase==="SIGNING_ENTRY"){
      const locked=state.signingLockedRoles?.includes(role);pstcText("transferPhaseStatus",isReplay?"REPLAY · SIGNINGS":locked?"SIGNINGS LOCKED · WAITING FOR YOUR RIVAL":"SIGNINGS · ENTER YOUR FIFA 17 TRANSFERS");pstcHidden(signingGrid,false);pstcHidden(summary,false);if(summary)summary.textContent=isReplay?"Replay: your signings are read-only. Nothing here changes the game or your save.":locked?"Your signings are locked. They stay hidden from your rival until they lock theirs.":"Both sets of guesses are locked. Enter your own signings; your rival still cannot see them.";if(!isReplay&&!locked){pstcEnhancePlayerNames(role,true);const card=pstcOwnSigningCard(role);card?.querySelectorAll("input,select").forEach(node=>pstcDisable(node,false));pstcHidden(actionBar,false);pstcHidden(complete,false);complete.textContent="LOCK MY SIGNINGS";pstcDisable(complete,busy);}
    }else if(phase==="COMPLETED"){
      // F2-08: COMPLETED without its verdicts yet (the follow-up read after the lock failed): saved, loading, never "No signings".
      const loadingVerdicts=!view?.verdicts;
      pstcText("transferPhaseStatus",loadingVerdicts?"SAVED · LOADING VERDICTS":"TRANSFER WAR COMPLETE · VERDICTS REVEALED");pstcHidden(signingGrid,false);pstcHidden(guessGrid,false);pstcHidden(results,false);pstcHidden(pstcOtherSigningCard(role),false);pstcHidden(pstcOtherGuessCard(role),false);pstcPopulateRole(role,own);pstcPopulateRole(other,opponent);pstcDisableRole("playerOne",true);pstcDisableRole("playerTwo",true);if(loadingVerdicts){pstcRenderVerdictLoading("playerOne");pstcRenderVerdictLoading("playerTwo");}else{pstcRenderVerdictCard("playerOne",view.verdicts.playerOne||[]);pstcRenderVerdictCard("playerTwo",view.verdicts.playerTwo||[]);}if(continueButton){continueButton.textContent="SEASON RESULTS NEXT";pstcHidden(continueButton,false);pstcDisable(continueButton,true);}
    }
    if(isReplay&&continueButton){continueButton.textContent=`CONTINUE REPLAY · ${phase.replaceAll("_"," ")}`;pstcHidden(actionBar,false);pstcHidden(continueButton,false);pstcDisable(continueButton,false);}
    pstcMarkWitness(key,phase);
    const refresh=pstcEnsureRefreshButton();pstcDisable(refresh,busy||isReplay);return true;
  }
  function pstcEnsureRefreshButton(){let button=pstcField("refreshSharedTransferChallenge");if(button)return button;const actions=root.document&&root.document.querySelector("#transferChallenge .transferTimerActions");if(!actions)return null;button=root.document.createElement("button");button.id="refreshSharedTransferChallenge";button.className="menuButton";button.type="button";button.textContent="REFRESH";button.addEventListener("click",event=>{event.preventDefault();if(pstcReplayPhase())return;void pstcRefresh().catch(error=>{pstcSetError(pstcErrorText(error,"The Transfer War did not refresh. Try again."));pstcReport("Unable to refresh Shared Transfer Challenge",error);});});actions.append(button);return button;}
  function pstcDecorateDashboard(){if(!root.document||!pstcSharedMarker())return false;const currentKey=pstcCurrentContextKey();if(viewContextKey&&currentKey&&viewContextKey!==currentKey)return false;const button=pstcField("seasonPrimaryAction"),status=pstcField("dashboardTransferStatus"),state=view?.state||null;if(!button||!status)return false;button.dataset.sharedTransferChallenge="true";button.disabled=Boolean(openPromise);if(openPromise){button.setAttribute("aria-busy","true");button.textContent="OPENING TRANSFER WAR…";return true;}if(button.hasAttribute("aria-busy"))button.removeAttribute("aria-busy");const season=view?.seasonNumber||(()=>{try{return pstcSeason();}catch(_error){return 1;}})();if(!state){button.textContent=pstcPrimePackIsNext()?"CONTINUE TO THE PRIME PACK":`START SEASON ${season} TRANSFER WAR`;status.textContent="Transfer War: ready";}else if(state.phase==="WINDOW_OPEN"){button.textContent="OPEN TRANSFER WAR";status.textContent="Transfer War: window live";}else if(state.phase==="GUESS_ENTRY"){button.textContent="ENTER GUESSES";status.textContent="Transfer War: guesses";}else if(state.phase==="SIGNING_ENTRY"){button.textContent="ENTER SIGNINGS";status.textContent="Transfer War: signings";}else{button.textContent="VIEW TRANSFER VERDICTS";status.textContent="Transfer War: complete";}if(rouletteError)status.textContent=rouletteError;else if(primePackLoadError)status.textContent=PSTC_PRIME_PACK_TEXT;return true;}
  // r88 Chamber Men (Nik 2026-11-02): before this season's roulette, both managers play a 7-round shootout; each goal loads one
  // live round in the rival's cylinder (js/chamberMen.js). false keeps the window shut: he went back to Showdown Home, or the step or its result could
  // not load (the dashboard says so; tapping again comes back). On true, chamberGate holds this season's two cylinders.
  async function pstcChamberMenFirst(request){
    chamberGate=null;rouletteError="";
    try{
      if(!view||!view.managerRole||!request)return true;
      let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
      if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
      let timer;const step=await Promise.race([pstcLoadScript("chamber-men-step","js/chamberMenStep.js",()=>root.CareerModeChamberMenStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
      if(!step||!await step.ensure()){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
      const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,confirmedAtMs,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")}};
      if(!step.applies(ctx))return true;
      const provided=await pstcProviderOptions(request,true);
      if(!provided){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
      if(!pstcRequestMatches(request))return false;
      const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
        resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}};
      // The Transfer War started, so both managers spun with this season's cylinders already (their marks hold the outcome):
      // nothing finished is shown again and the roulette is passed too.
      // Phoenix W2 (fresh device): this manager's own spin mark for this season is on the server, so he finished this season's
      // Chamber Men and roulette (the mark is written by the roulette's last tap). A phone swapped in after that goes straight
      // on; nothing finished is shown again. The shared record decides, this phone's done note is only a speed-up.
      if(view.state||pstcOwnSpinSaved(request)){step.markDone(ctx);return true;}
      const go=await step.run(ctx,io);
      if(go!==true){if(!step.wentHome?.())rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
      const cylinders=await step.cylinders(ctx,io);
      if(!cylinders||cylinders.ok!==true){rouletteError=PSTC_ROULETTE_TEXT.chamberCylinders;return false;}
      // Fable F17-01: an earlier season's cylinders, only for a season whose spin marks lost an outcome (kept copy, else one read).
      chamberGate={key:request.key,season:request.seasonNumber,chambers:cylinders.chambers,score:cylinders.score,earlier:k=>step.cylinders({...ctx,season:k},io)};
      return true;
    }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
  }
  // r91 Squad Management (Nik 2026-11-11): after Chamber Men and before the roulette, each manager sets and locks his squad
  // for the season; his XI and subs 1-4 are his roulette board. The roulette waits until both are locked. false keeps the
  // window shut: he went back to Showdown Home, or the step or a squad could not load (the dashboard says so; tapping again
  // comes back, and a locked squad is never asked again). The same screen runs after the Transfer War (pstcSquadAfterTransfers).
  function pstcSquadContext(request,stage,special){
    const seasons=Number(pstcShowdown()?.totalRounds),rival=view.managerRole==="playerOne"?"playerTwo":"playerOne";
    return {rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,stage,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")},special,seasons:Number.isInteger(seasons)?seasons:null,
      verdicts:season=>pstcRouletteVerdicts(request,season),
      // M1 (2.4.0 hunt): the rival's phone spun this season's roulette on a version before squads, so it never shows him a
      // squad screen: the wait says to update that phone (the roulette's own signal, the version on his spin mark).
      rivalBehind:stage==="pre"&&!view.state&&pstcSpunBeforeSquads(view.spinMarks?.[rival])};
  }
  // Phoenix W2: this manager's own spin mark for this season, from the Transfer Challenge read just made for this request (no
  // new read). Only before the window starts (once it has, view.state already says both spun).
  function pstcOwnSpinSaved(request){const role=view?.managerRole;return Boolean(view&&request&&viewContextKey===request.key&&!view.state&&(role==="playerOne"||role==="playerTwo")&&view.spinMarks&&view.spinMarks[role]);}
  // M1 (2.4.0 hunt): a spin mark saved by a roulette engine before squad sheets (js/rosterRoulette.js ENGINE_REVISION 3 is the
  // first that spins on the two locked "pre" squads; a version reads rr4.<revision>.<hash>). Only a whole outcome counts; a
  // bare mark (true) or anything unreadable is not taken as "before squads".
  const PSTC_SQUAD_ROULETTE_REVISION=3;
  function pstcSpunBeforeSquads(mark){
    const revision=mark&&typeof mark==="object"&&typeof mark.fired==="boolean"&&typeof mark.version==="string"?/^rr\d+\.(\d+)\./.exec(mark.version):null;
    return Boolean(revision)&&Number(revision[1])<PSTC_SQUAD_ROULETTE_REVISION;
  }
  // The roulette step (the Special Player draw lives there) and the squad step, loaded; null when either cannot load.
  async function pstcSquadSteps(){
    let timer;const loaded=await Promise.race([Promise.all([
      pstcLoadScript("squad-sheet-step","js/squadSheetStep.js",()=>root.CareerModeSquadSheetStep),
      pstcLoadScript("roster-roulette-step","js/rosterRouletteStep.js",()=>root.CareerModeRosterRouletteStep)
    ]).then(()=>true,()=>false),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(false),10000);})]).finally(()=>root.clearTimeout(timer));
    const step=root.CareerModeSquadSheetStep,rr=root.CareerModeRosterRouletteStep;
    if(!loaded||!step||!rr)return null;
    return {step,rr};
  }
  // The season's Special Player (never on a squad), drawn once the screen applies; undefined when the draw cannot load.
  async function pstcSquadSpecial(steps,request,confirmedAtMs,clubs){
    if(typeof steps.rr.ensureDraw==="function"&&!await steps.rr.ensureDraw())return undefined;
    return typeof steps.rr.special==="function"?steps.rr.special({rivalryId:request.rivalryId,confirmedAtMs,clubs}):null;
  }
  async function pstcSquadFirst(request){
    squadGate=null;rouletteError="";
    try{
      if(!view||!view.managerRole||!request)return true;
      // The Transfer War started: both squads were locked and the roulette spun on them (nothing finished is shown again).
      if(view.state)return true;
      // Phoenix W2: his own spin mark is saved, so both squads were locked before it (the roulette waits for both): straight on.
      if(pstcOwnSpinSaved(request))return true;
      // M1 (2.4.0 hunt): both managers already spun this season's roulette on a version before squads (an update in the middle
      // of the Showdown): that roulette is settled without squads, so no squad is asked for it. From the marks the Transfer
      // Challenge read just made; a season spun on squads (or not spun yet) still asks as before.
      const marks=view.spinMarks;
      if(marks&&["playerOne","playerTwo"].every(role=>pstcSpunBeforeSquads(marks[role])))return true;
      let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
      if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
      const steps=await pstcSquadSteps();
      if(!steps){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
      const clubs={playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")};
      const ctx=pstcSquadContext(request,"pre",null);
      if(!steps.step.applies(ctx))return true;
      ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,clubs);
      if(ctx.special===undefined){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
      const provided=await pstcProviderOptions(request,true);
      if(!provided){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
      if(!pstcRequestMatches(request))return false;
      const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
      ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
      const go=await steps.step.run(ctx,io);
      if(go!==true){if(!steps.step.wentHome?.())rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
      const boards=await steps.step.boards(ctx,io);
      if(!boards||boards.ok!==true){rouletteError=PSTC_ROULETTE_TEXT.squadBoards;return false;}
      squadGate={key:request.key,season:request.seasonNumber,sheets:boards.sheets};
      // the Touchline Gazette's squad news: last season's two "pre" sheets kept too (no read when this phone has them)
      Promise.resolve(steps.step.gazetteWarm?.(ctx,io)).catch(()=>null);
      return true;
    }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.squadLoad;return false;}
  }
  // After the Transfer War (verdicts revealed) and before Season Results: this manager's squad with his kept signings in and
  // the roulette's shot gone. He does not wait for the rival here. true = Season Results may open; false = he went back to
  // Showdown Home, or the screen could not load (he taps again; nothing is lost). Not in the Showdown's last season.
  // P3 (review of #1358): a screen that cannot load says why, on the Transfer War screen and on the dashboard; never a silent tap.
  let squadError="";
  function pstcSquadFail(steps){
    if(steps?.step?.wentHome?.())return false;
    squadError=PSTC_ROULETTE_TEXT.squadLoad;pstcSetError(squadError);try{pstcDecorateDashboard();}catch(_error){}
    return false;
  }
  async function pstcSquadAfterTransfers(){
    squadError="";
    let steps=null;
    try{
      const request=pstcRequestContext();
      if(!view||!view.managerRole||!request||view.state?.phase!=="COMPLETED"||viewContextKey!==request.key)return true;
      const confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!Number.isFinite(confirmedAtMs))return pstcSquadFail(null);
      steps=await pstcSquadSteps();if(!steps)return pstcSquadFail(null);
      const clubs={playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")};
      const ctx=pstcSquadContext(request,"post",null);
      if(!steps.step.applies(ctx)||steps.step.isDone(ctx))return true;
      ctx.special=await pstcSquadSpecial(steps,request,confirmedAtMs,clubs);
      if(ctx.special===undefined)return pstcSquadFail(steps);
      const provided=await pstcProviderOptions(request,true);
      if(!provided)return pstcSquadFail(steps);
      if(!pstcRequestMatches(request))return false;
      const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId};
      ctx.replayHits=k=>pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k);
      Promise.resolve(steps.step.gazetteWarm?.(ctx,io)).catch(()=>null);
      const go=await steps.step.run(ctx,io);
      return go===true?true:pstcSquadFail(steps);
    }catch(_error){return pstcSquadFail(steps);}
  }
  // A season whose spin mark lost its outcome: both managers' shots replayed with the roulette engine from that season's two
  // locked squads and its Chamber Men cylinders (as the roulette did before squads, Fable F17-01). {playerOne, playerTwo} or null.
  async function pstcSquadReplayHits(request,ctx,io,steps,confirmedAtMs,k){
    const loaded=await Promise.all([
      pstcLoadScript("roster-roulette","js/rosterRoulette.js",()=>root.CareerModeRosterRoulette),
      pstcLoadScript("chamber-men-step","js/chamberMenStep.js",()=>root.CareerModeChamberMenStep)
    ]).then(()=>true,()=>false);
    const engine=root.CareerModeRosterRoulette,chamber=root.CareerModeChamberMenStep;
    if(!loaded||!engine||typeof engine.forSeason!=="function"||typeof engine.outcome!=="function"||!chamber||!await chamber.ensure())return null;
    const cyl=await chamber.cylinders({rivalryId:ctx.rivalryId,managerRole:ctx.managerRole,season:k,confirmedAtMs,clubs:ctx.clubs},io);
    const chambers=cyl&&cyl.ok===true&&cyl.chambers?cyl.chambers:cyl&&cyl.reason==="NOT_FINISHED"?Object.freeze({oneBullet:true}):null;
    if(!chambers)return null;
    const boards=await steps.step.boards({...ctx,season:k,stage:"pre"},io);
    if(!boards||boards.ok!==true)return null;
    const plan=engine.forSeason(ctx.rivalryId,ctx.clubs,k,{special:ctx.special,history:[null],hits:{},chamberMen:true,chambers:{[k]:chambers},sheets:boards.sheets});
    if(!plan)return null;
    const out={playerOne:engine.outcome(plan,"playerOne","replay"),playerTwo:engine.outcome(plan,"playerTwo","replay")};
    return out.playerOne&&out.playerTwo?out:null;
  }
  // r50: the first open loads the Transfer runtime and reads authority; show it and share one attempt.
  // r87 Russian Roster Roulette (js/rosterRouletteStep.js): before this season's Transfer Challenge opens, this manager does
  // the season's roulette once (board from season 2, both spins, the release). It decides for itself whether it applies (a
  // Showdown confirmed on r87 or later, not done yet on this browser) and never rejects. false = he went back to Home, or the
  // step itself could not load: the window then stays shut with a TRY AGAIN line on the dashboard (red team R87-B-02).
  // The confirm time comes with the Setup read; only a manager whose Setup state came from his own confirm tap reads it once.
  async function pstcRouletteFirst(request){
    rouletteError="";
    try{
      if(!view||!view.managerRole||!request)return true;
      let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
      // Every Setup read carries the confirm time (the ledger's updatedAt is a required field), so a missing one means the
      // Setup could not be read just now: the window stays shut with the reason, never opened without the roulette (Fable F2-05).
      if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
      // F2-02 / F2-10: this season's marks from the read just made (no new read), whether the window already opened (both
      // managers spun), where this manager's outcome goes, and a fresh look at the marks for the version stop's TRY AGAIN.
      const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")},confirmedAtMs,phase:view.state?.phase||"NOT_STARTED",
        marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state),
        remember:outcome=>pstcRememberOutcome(request,view?.managerRole,outcome),
        refreshMarks:async()=>{const fresh=await pstcRefresh(true,false);return fresh&&viewContextKey===request.key?{marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state)}:null;},
        verdicts:season=>pstcRouletteVerdicts(request,season),
        // Nik 2026-11-02: the roulette's button names the next screen; and once the Transfer War has started after a Prime Pack,
        // this season's roulette and Prime Pack are both finished (nothing finished is shown again).
        primePackNext:()=>pstcPrimePackNext(request,confirmedAtMs),passed:Boolean(view.state)&&pstcPrimePackApplies(request,confirmedAtMs),
        // r88 Chamber Men: this season's cylinders (a Showdown that plays it never spins one bullet; earlier seasons replay
        // their saved spin marks).
        chamberMen:chamberGate&&chamberGate.key===request.key?{active:true,chambers:{[chamberGate.season]:chamberGate.chambers},score:chamberGate.score,earlier:chamberGate.earlier}:null,
        // r91 Squad Management: the two locked squads are this season's boards.
        squads:squadGate&&squadGate.key===request.key?squadGate.sheets:null};
      let timer;const step=await Promise.race([pstcLoadScript("roster-roulette-step","js/rosterRouletteStep.js",()=>root.CareerModeRosterRouletteStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
      if(!step){rouletteError=PSTC_ROULETTE_TEXT.load;return false;}
      // The Special Player draw for the signing form (R87-SP-02), also when the roulette is already done here (Fable F2-06).
      if(typeof step.ensureDraw==="function"&&!await step.ensureDraw()){rouletteError=PSTC_ROULETTE_TEXT.draw;return false;}
      rouletteGate={key:request.key,applies:pstcRouletteAppliesTo(confirmedAtMs,step)};
      // Done on this browser before (or the step does not run for this manager): his mark still goes to the server once.
      // Phoenix W2: his own spin mark is saved (another device, or cleared storage): the roulette is finished for him, its
      // result card was read before that mark was written. Only the rival's spin can still be waited for (the dashboard says so).
      if(pstcOwnSpinSaved(request)||!step.decide(ctx)){rouletteClearedKey=request.key;await pstcAfterSpin(request);return true;}
      const go=await step.runBeforeTransfers(ctx);
      if(go){rouletteClearedKey=request.key;await pstcAfterSpin(request);}
      return go;
    }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.error;return false;}
  }
  // r87 Prime Pack (Nik 2026-10-31/11-01): after the roulette and before the window, both managers name one masked Icon
  // (js/iconGuessStep.js). Only Showdowns confirmed on r87 or later play it (the same boundary as the roulette); for the
  // rest nothing is loaded. false keeps the window shut: he went back to Showdown Home, or the step could not load (the
  // dashboard then says so and tapping again retries). The round runs on the Transfer Challenge's server clock.
  // The Prime Pack's own gate (pstcPrimePackFirst + js/iconGuess.js eligible), without loading it: seasons 1 to 10 with a
  // readable confirm time. Next: also not yet passed on this phone (its done key) and the Transfer War not started.
  const PRIME_PACK_DONE_KEY="careerModeShowdown.primePackDone.v1";
  function pstcPrimePackApplies(request,confirmedAtMs){return Number.isFinite(confirmedAtMs)&&Number.isInteger(request?.seasonNumber)&&request.seasonNumber>=1&&request.seasonNumber<=10;}
  function pstcPrimePackNext(request,confirmedAtMs){
    if(!pstcPrimePackApplies(request,confirmedAtMs)||view?.state)return false;
    try{const list=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PRIME_PACK_DONE_KEY)||"[]");return !(Array.isArray(list)&&list.includes(`${request.rivalryId}|${request.seasonNumber}|${view?.managerRole}`));}catch(_error){return true;}
  }
  // Phoenix B2 (r100, B1's network leg, seed 4181106201): a Prime Pack that could not load (the network went as he tapped I HAVE
  // RELEASED HIM) left him on Career Start or the dashboard until he tapped again, while his rival waited on "Not here yet". The
  // stop is remembered for this season (primePackStopKey), the button names the Prime Pack (primePackIsNext), and the phone tries
  // the same path again by itself once each time the connection comes back (pstcPrimePackOnline). Nothing is read while offline.
  async function pstcPrimePackFirst(request){
    const netSeq=primePackNetSeq,go=await pstcPrimePackFirstNow(request);
    if(go===true||!primePackLoadError){if(primePackStopKey&&primePackStopKey===request?.key)primePackStopKey="";return go;}
    primePackStopKey=request?.key||"";
    // The connection went and came back while this attempt was failing (its online event found the attempt still running): one try now.
    if(netSeq!==primePackNetSeq&&root.navigator?.onLine!==false&&typeof root.setTimeout==="function")root.setTimeout(()=>{pstcPrimePackOnline();},0);
    return go;
  }
  async function pstcPrimePackFirstNow(request){
    primePackLoadError=false;
    try{
      if(!view||!view.managerRole||!request)return true;
      let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
      // Fable F13-04: an unknown confirm time keeps the window shut (TRY AGAIN) instead of skipping a Prime Pack that may apply.
      if(!Number.isFinite(confirmedAtMs)){primePackLoadError=true;return false;}
      let timer;const step=await Promise.race([pstcLoadScript("prime-pack-step","js/iconGuessStep.js",()=>root.CareerModeIconGuessStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
      if(!step){primePackLoadError=true;return false;}
      // applies() needs the round engine (js/iconGuess.js): load it first, or an r87 Showdown would skip the Prime Pack.
      if(!await step.ensure()){primePackLoadError=true;return false;}
      const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,confirmedAtMs};
      if(!step.applies(ctx))return true;
      // Nik 2026-11-02 (order audit): the Transfer War started, so this round is over (a manager starts it only after his
      // Prime Pack result): a fresh browser goes on without showing the finished round again.
      if(view.state){step.markDone?.(ctx);return true;}
      const provided=await pstcProviderOptions(request,true);
      if(!provided){primePackLoadError=true;return false;}
      if(!pstcRequestMatches(request))return false;
      const options=provided.options;
      const go=await step.run(ctx,{firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
        // Fable F13-03: back from a locked screen the monotonic clock may have stood still; take a fresh server anchor.
        resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}});
      // false without the manager choosing Showdown Home is a fault: the caller says so instead of a generic error.
      if(go!==true&&!step.wentHome?.())primePackLoadError=true;
      return go===true;
    }catch(_error){primePackLoadError=true;return false;}
  }
  function pstcPrimePackIsNext(){const request=pstcRequestContext();return Boolean(request&&primePackStopKey&&primePackStopKey===request.key&&!view?.state);}
  function pstcPrimePackOnline(){
    const request=pstcRequestContext();primePackOnlineHeld=false;
    if(!request||!pstcPrimePackIsNext()||openPromise||root.navigator?.onLine===false)return false;
    if(root.document?.visibilityState==="hidden"){primePackOnlineHeld=true;return false;}
    // Career Start's own panel continues through its own button path (js/productionSharedCareerStart.js listens for this).
    const panel=pstcField("productionSharedCareerStartOverlay");
    if(panel&&!panel.classList.contains("hidden")){try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-prime-pack-retry",{detail:{key:request.key}}));}catch(_error){return false;}return true;}
    const dashboard=pstcField("dashboard");
    if(dashboard&&!dashboard.classList.contains("hidden")){void pstcOpen().catch(()=>false);return true;}
    return false;
  }
  // r87 roulette boards: each finished season's verdicts (both managers' signings, overall and release) are kept on this
  // phone when the Transfer Challenge shows them, so the next spins build their boards with no read. A season not kept
  // here (another phone, cleared storage) costs one Transfer Challenge read, once.
  // R92-01: v2 keeps each row's playerId (the LOCK refusals and the squad engine match the exact man by it), so a v1 row,
  // which never kept one, is not trusted: that season is read again once.
  const PSTC_ROULETTE_VERDICTS_KEY="careerModeShowdown.rouletteVerdicts.v2",PSTC_ROULETTE_VERDICTS_MAX=40;
  function pstcVerdictRows(rows){return Array.isArray(rows)?rows.map(row=>{const out={slot:row.slot,name:row.name,overall:Number.isInteger(row.overall)?row.overall:null,position:SIGNING_POSITIONS.includes(row.position)?row.position:null,release:row.release===true};if(Number.isInteger(row.playerId)&&row.playerId>=1&&row.playerId<=999999)out.playerId=row.playerId;return out;}):null;}
  function pstcVerdictList(){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PSTC_ROULETTE_VERDICTS_KEY)||"[]");return Array.isArray(value)?value.filter(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==="string"):[];}catch(_error){return [];}}
  function pstcKeptVerdicts(rivalryId,season){const found=pstcVerdictList().find(item=>item[0]===`${rivalryId}|${season}`),value=found&&found[1];return value&&Array.isArray(value.playerOne)&&Array.isArray(value.playerTwo)?value:null;}
  function pstcKeepVerdicts(rivalryId,season,verdicts){
    const value={playerOne:pstcVerdictRows(verdicts?.playerOne),playerTwo:pstcVerdictRows(verdicts?.playerTwo)};if(!rivalryId||!value.playerOne||!value.playerTwo)return null;
    try{const key=`${rivalryId}|${season}`,list=pstcVerdictList().filter(item=>item[0]!==key);list.push([key,value]);if(typeof root.writeStorageValue==="function")root.writeStorageValue(PSTC_ROULETTE_VERDICTS_KEY,JSON.stringify(list.slice(-PSTC_ROULETTE_VERDICTS_MAX)));}catch(_error){}
    return value;
  }
  // F2-02: each season's saved outcomes ({playerOne, playerTwo}: an outcome or null) once both are known for good: from the
  // durable record, or from the pre-window marks once both managers have one (the record START writes is their exact copy).
  const PSTC_ROULETTE_HITS_KEY="careerModeShowdown.rouletteHits.v1";
  function pstcHitList(){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PSTC_ROULETTE_HITS_KEY)||"[]");return Array.isArray(value)?value.filter(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==="string"):[];}catch(_error){return [];}}
  function pstcOutcomeCopy(entry){return entry&&typeof entry==="object"&&provider?.outcomeValid?.(entry)?{fired:entry.fired,hitName:entry.hitName,hitNumber:entry.hitNumber,hitSlot:entry.hitSlot,hitSignedSeason:entry.hitSignedSeason,version:entry.version}:null;}
  function pstcKeptHits(rivalryId,season){const found=pstcHitList().find(item=>item[0]===`${rivalryId}|${season}`),value=found&&found[1];return value&&typeof value==="object"&&Object.hasOwn(value,"playerOne")&&Object.hasOwn(value,"playerTwo")?value:null;}
  function pstcKeepHits(rivalryId,season,hits){
    const value={playerOne:pstcOutcomeCopy(hits?.playerOne),playerTwo:pstcOutcomeCopy(hits?.playerTwo)};if(!rivalryId)return value;
    try{const key=`${rivalryId}|${season}`,list=pstcHitList().filter(item=>item[0]!==key);list.push([key,value]);if(typeof root.writeStorageValue==="function")root.writeStorageValue(PSTC_ROULETTE_HITS_KEY,JSON.stringify(list.slice(-PSTC_ROULETTE_VERDICTS_MAX)));}catch(_error){}
    return value;
  }
  function pstcKeepMarks(rivalryId,season,marks){if(marks&&marks.playerOne&&marks.playerTwo)pstcKeepHits(rivalryId,season,marks);}
  // F2-12 (Fable job 2): a season missing here is read with plain document gets (both role documents and the spin record; one
  // record get when the verdicts are already kept), not the full prerequisite transaction with a forced token refresh.
  async function pstcRouletteServices(){
    const runtime=root.CareerModeProductionFirebaseRuntime;if(!runtime||typeof runtime.ensureAccountServices!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
    const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
    if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
    const base=services.firestoreSdk;
    const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(typeof base.getDoc==="function"?base:{...base,getDoc:(await import(runtime.firebaseFirestoreModule)).getDoc});
    return {user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:sdk};
  }
  async function pstcRouletteVerdicts(request,season){
    try{
      const kept=pstcKeptVerdicts(request.rivalryId,season),keptHits=pstcKeptHits(request.rivalryId,season);
      if(kept&&keptHits)return {ok:true,verdicts:kept,hits:keptHits};
      await pstcEnsureDependencies();
      const role=view?.managerRole||pstcSetupState()?.managerRole;if(!role)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
      if(typeof provider.readRouletteSeason!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
      const result=await provider.readRouletteSeason({...await pstcRouletteServices(),rivalryId:request.rivalryId,seasonNumber:season,managerRole:role,verdicts:!kept});
      if(!result||result.ok!==true)return {ok:false,code:result?.code||"TRANSFER_PROVIDER_FAILED"};
      const value=kept||pstcKeepVerdicts(request.rivalryId,season,result.verdicts);
      if(!value)return {ok:false,code:"TRANSFER_PROVIDER_STATE_INVALID"};
      return {ok:true,verdicts:value,hits:pstcKeepHits(request.rivalryId,season,result.hits)};
    }catch(error){return {ok:false,code:error?.code||"TRANSFER_PROVIDER_FAILED"};}
  }
  // F2-02: the outcome this manager's own mark records, kept on this phone until the mark is on the server (a reload re-sends
  // exactly the same one; the Rules accept one write per role and season).
  const PSTC_ROULETTE_OUTCOME_KEY="careerModeShowdown.rouletteOutcome.v1";
  function pstcOutcomeList(){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PSTC_ROULETTE_OUTCOME_KEY)||"[]");return Array.isArray(value)?value.filter(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==="string"):[];}catch(_error){return [];}}
  const pstcOutcomeKey=(request,role)=>`${request.rivalryId}|${request.seasonNumber}|${role}`;
  function pstcRememberOutcome(request,role,outcome){
    const copy=pstcOutcomeCopy(outcome);if(!request||!role||!copy)return false;
    try{const key=pstcOutcomeKey(request,role),list=pstcOutcomeList().filter(item=>item[0]!==key);list.push([key,copy]);if(typeof root.writeStorageValue==="function")root.writeStorageValue(PSTC_ROULETTE_OUTCOME_KEY,JSON.stringify(list.slice(-PSTC_ROULETTE_VERDICTS_MAX)));}catch(_error){}
    pendingOutcome={key:pstcOutcomeKey(request,role),outcome:copy};return true;
  }
  let pendingOutcome=null;
  function pstcPendingOutcome(request,role){const key=pstcOutcomeKey(request,role);if(pendingOutcome&&pendingOutcome.key===key)return pendingOutcome.outcome;const found=pstcOutcomeList().find(item=>item[0]===key);return found?pstcOutcomeCopy(found[1]):null;}
  // ---- RT5-FLOW-02: both spins before the shared window ----
  // The roulette applies to every Showdown whose confirm time is readable; any other season passes by itself and never
  // writes or waits for a mark.
  // The provider's own eligibility rule (it enforces START with it), so the screen and the provider can never disagree.
  function pstcRouletteAppliesTo(confirmedAtMs,step){return Boolean(step&&typeof provider?.rouletteEligible==="function"&&provider.rouletteEligible(confirmedAtMs));}
  // The same answer START gets from the provider: the season is roulette-eligible, or any mark is already stored. The second
  // case covers the roulette being switched off (or the season otherwise turning ineligible) after one manager's mark was
  // saved: the provider still waits for both, so the missing manager's phone writes his own mark when it reaches this step,
  // with no roulette shown (pstcAfterSpin), and the coordinator's START flips through the listener as usual (Codex P2 #1101).
  function pstcRouletteApplies(request=pstcRequestContext()){if(pstcSpunRoles().length>0)return true;if(request&&rouletteGate.key===request.key)return rouletteGate.applies;return Boolean(typeof provider?.rouletteEligible==="function"&&provider.rouletteEligible(pstcSetupState()?.setupUpdatedAtMs));}
  function pstcSpunRoles(){return Array.isArray(view?.spunRoles)?view.spunRoles.filter(role=>role==="playerOne"||role==="playerTwo"):[];}
  // The roles whose mark is still missing for this season's window (empty once it opened, or when the roulette does not apply).
  function pstcSpinsMissing(){
    const request=pstcRequestContext();if(!view||view.state||!request||viewContextKey!==request.key||!pstcRouletteApplies(request))return [];
    const spun=pstcSpunRoles();return ["playerOne","playerTwo"].filter(role=>!spun.includes(role));
  }
  const SPIN_WRITE_WAIT_MS=8000;
  async function pstcAfterSpin(request){
    if(!request||rouletteClearedKey!==request.key||!pstcRouletteApplies(request)||view?.state)return;
    spinPendingKey=request.key;
    let timer;await Promise.race([pstcMarkSpun(request),new Promise(resolve=>{timer=root.setTimeout(resolve,SPIN_WRITE_WAIT_MS);})]).finally(()=>root.clearTimeout(timer));
  }
  // One merge write of this manager's own mark (no read); idempotent. On success the view shows it at once. A refused write
  // (Rules on the server that do not know the marks: they must be deployed with or before this client) is not retried on every
  // check; the screen keeps waiting and says to reload, which writes it once more. Any other failure stays pending.
  function pstcMarkSpun(request){
    if(spinWriting)return spinWriting;
    const role=view?.managerRole;
    if(!request||spinPendingKey!==request.key||!role||viewContextKey!==request.key||view.state||pstcSpunRoles().includes(role)){if(view?.state||pstcSpunRoles().includes(role))spinPendingKey="";return Promise.resolve(false);}
    const run=(async()=>{
      const provided=await pstcProviderOptions(request,true);if(!provided?.options||!pstcRequestMatches(request))return false;
      const outcome=pstcPendingOutcome(request,role);
      let result=await provider.markSpun({...provided.options,managerRole:role,...(outcome?{outcome}:{})});
      if(!pstcRequestMatches(request))return false;
      // F2-02: a mark is written once. A refusal after an earlier write whose answer was lost: the server already holds it.
      if(/permission/i.test(String(result?.code||""))){try{const fresh=await pstcRefreshNow(request,true);if(fresh&&!fresh.state&&pstcSpunRoles().includes(role))result={ok:true};}catch(_error){}}
      if(result&&result.ok===true){
        spinPendingKey="";spinRefusedKey="";
        if(view&&viewContextKey===request.key&&!view.state){const spun=pstcSpunRoles();view={...view,spunRoles:["playerOne","playerTwo"].filter(item=>item===role||spun.includes(item))};}
        pstcRender();return true;
      }
      if(/permission/i.test(String(result?.code||""))&&view&&!view.state){spinPendingKey="";spinRefusedKey=request.key;pstcRender();}
      return false;
    })().catch(()=>false).finally(()=>{if(spinWriting===run)spinWriting=null;});
    spinWriting=run;return run;
  }
  function pstcCloseRoulette(){try{root.CareerModeChamberMenStep?.close?.();}catch(_error){}try{root.CareerModeSquadSheetStep?.close?.();}catch(_error){}try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}try{root.CareerModeIconGuessStep?.close?.();}catch(_error){}}
  function pstcOpen(){if(openPromise)return openPromise;const run=Promise.resolve().then(pstcOpenNow);openPromise=run;run.finally(()=>{if(openPromise===run)openPromise=null;pstcDecorateDashboard();}).catch(()=>{});try{pstcDecorateDashboard();}catch(_error){}return run;}
  // Fable F2-11: an earlier BACK from the roulette is forgotten first. Fable F2-14: the replay of phases this phone did not see
  // is set before the screen shows, so it never mounts the live phase first. Fable F2-01: the roulette's card and stage come
  // down on every way out, a navigation that fails included.
  async function pstcOpenNow(){if(!pstcSharedMarker())return false;try{root.CareerModeRosterRouletteStep?.forgetHome?.();}catch(_error){}await pstcEnsureDependencies();const request=pstcRequestContext(),result=await pstcRefresh();if(!request||!result||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;if(typeof root.navigateTo!=="function")pstcFail("TRANSFER_NAVIGATION_UNAVAILABLE");if(!await pstcChamberMenFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcSquadFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}const rouletteGo=await pstcRouletteFirst(request);try{root.CareerModeChamberMenStep?.close?.();}catch(_error){}try{root.CareerModeSquadSheetStep?.close?.();}catch(_error){}if(!rouletteGo||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}if(!await pstcPrimePackFirst(request)||!pstcRequestMatches(request)||viewContextKey!==request.key){pstcCloseRoulette();return false;}let shown=false;try{pstcPrepareReplay();pstcRender();shown=await root.navigateTo("transferChallenge");}finally{pstcCloseRoulette();}if(shown===false||!pstcRequestMatches(request)||viewContextKey!==request.key)return false;pstcPrepareReplay();pstcRender();return true;}
  async function pstcHandleAction(id){
    if(id==="seasonPrimaryAction")return pstcOpen();
    if(id==="continueFromTransfers"&&pstcReplayPhase())return pstcAdvanceReplay();
    if(pstcReplayPhase())return false;
    if(id==="startTransferTimer"){if(pstcSpinsMissing().length)return false;return pstcMutate("startWindow");}
    if(id==="endTransferTimer")return pstcMutate("requestEndWindow");
    if(id==="completeTransferChallenge"){
      const phase=view?.state?.phase,role=view?.managerRole;if(phase==="GUESS_ENTRY"){const guesses=pstcBuildGuesses(role);if(!await pstcConfirmPartialLock(guesses.length,"guesses"))return false;return pstcMutate("lockGuesses",{guesses});}if(phase==="SIGNING_ENTRY"){const signings=pstcBuildSignings(role,await pstcBlockedNow(pstcRequestContext(),role));if(!await pstcConfirmPartialLock(signings.length,"signings"))return false;return pstcMutate("lockSignings",{signings});}pstcFail("TRANSFER_PHASE_INVALID");
    }
    if(id==="continueFromTransfers"){pstcSetError("Season results are not open yet. Tap REFRESH, then try again.");return false;}
    return false;
  }
  function pstcCapture(event){const target=event.target&&event.target.closest&&event.target.closest("button");if(!target||!CONTROL_IDS.includes(target.id)||!pstcSharedMarker())return;event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();if(target.id==="seasonPrimaryAction"&&pstcShowdownComplete()){void pstcOpenFinalResult();return;}void pstcHandleAction(target.id).catch(error=>{pstcSetError(pstcErrorText(error,"The Transfer War did not load. Try again."));if(!pstcFormMistake(error))pstcReport("Could not complete that Transfer War action",error);});}
  // F1 (fault suite): every season of this Showdown is accepted (or it is closed), so there is no Transfer Challenge left to
  // start. With no view of its own the dashboard fell back to "START SEASON 1 TRANSFER CHALLENGE", a button that did nothing.
  // It now says VIEW FINAL RESULT and opens the final season's results (Final Winner follows there), or the closed Showdown's
  // Champion screen. Decided from what this page already holds (the season count, Terminal Close); no read.
  function pstcShowdownComplete(){
    try{
      const closed=root.CareerModeProductionSharedTerminalClose?.getState?.();if(closed&&closed.phase==="CLOSED"&&closed.terminal===true)return true;
      const rivalryId=String(pstcShowdown()?.sharedJourney?.rivalryId||pstcSetupState()?.rivalryId||""),progression=root.CareerModeProductionSharedMultiSeasonProgression?.getState?.();
      return Boolean(rivalryId&&progression?.authoritative===true&&String(progression.rivalryId||"")===rivalryId&&progression.state?.terminal===true);
    }catch(_error){return false;}
  }
  function pstcOpenFinalResult(){const entry=root.CareerModeProductionSharedJourneyEntry;return typeof entry?.openFinalResult==="function"?Promise.resolve(entry.openFinalResult()).catch(error=>{pstcReport("Could not open the final result",error);return false;}):Promise.resolve(false);}
  // r90 M1 (MOTION hunt): this season's Chamber Men opens on the next tap, so its 3D files (players, clips, stadium) come
  // down now, 1.5 s after the season page shows and at an idle moment (js/chamberMenScene3d.js warm(): fetched only,
  // nothing parsed or drawn). The browser and the app's worker keep them, so a first open on a slow line mounts the 3D pitch
  // inside its wait instead of the drawn goal. Once per season on this page; a fault only skips it.
  let chamberWarmKey="";
  function pstcWarmChamberMen(){
    try{
      if(!view||view.state||!view.managerRole||root.CMS_CHAMBER_MEN_3D==="off"||!root.WebGL2RenderingContext)return;
      const key=pstcCurrentContextKey(),confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
      if(!key||chamberWarmKey===key||!Number.isFinite(confirmedAtMs))return;
      chamberWarmKey=key;
      const clubs={playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")};
      const go=()=>{if(chamberWarmKey!==key||root.document?.visibilityState==="hidden")return;
        pstcLoadScript("chamber-men-3d","js/chamberMenScene3d.js",()=>Boolean(root.CareerModeChamberMen3d)).then(()=>root.CareerModeChamberMen3d?.warm?.({clubs})).catch(()=>{});};
      root.setTimeout(()=>{if(typeof root.requestIdleCallback==="function")root.requestIdleCallback(go,{timeout:2500});else go();},1500);
    }catch(_error){}
  }
  const pstcDecorateLiveDashboard=pstcDecorateDashboard;
  // The live decoration stays exactly as it is; only a complete Showdown's button and status are replaced after it.
  pstcDecorateDashboard=function(){
    const decorated=pstcDecorateLiveDashboard();if(decorated&&!openPromise&&!pstcShowdownComplete())pstcWarmChamberMen();
    if(!decorated||openPromise||!pstcShowdownComplete())return decorated;
    const button=pstcField("seasonPrimaryAction"),status=pstcField("dashboardTransferStatus");
    if(button){button.textContent="VIEW FINAL RESULT";button.disabled=false;}
    if(status)status.textContent="Showdown complete";
    return true;
  };
  // r87: a form mistake caught on this phone is shown on the card only; a second toast covered the signing rows on phones.
  function pstcFormMistake(error){return Boolean(error)&&error.providerResult!==true&&(error.code==="TRANSFER_SIGNINGS_INVALID"||error.code==="TRANSFER_GUESSES_INVALID"||error.plain===true);}
  async function pstcTick(light=false){
    if(!pstcSharedMarker()||root.document?.visibilityState==="hidden")return;
    const currentKey=pstcCurrentContextKey();if(viewContextKey&&(!currentKey||viewContextKey!==currentKey))pstcClearCachedContext();
    // RS-04 (r87): a COMPLETED view is final, except while this page has neither its verdicts nor a kept copy (a post-lock refresh
    // that failed): then the next check reads it once more, while both managers are still on this screen, instead of the roulette
    // paying a slower read of it next season on one phone only.
    if(view?.state?.phase==="COMPLETED"&&viewContextKey&&currentKey&&viewContextKey===currentKey&&(view.verdicts||pstcKeptVerdicts(view.rivalryId,view.seasonNumber))){pstcDecorateDashboard();return;}
    try{if(!pstcConfirmedShared()||!pstcCareerReady()){await pstcEnsureDependencies();await setupApi.refresh();await careerApi.refresh();}if(pstcConfirmedShared()&&pstcCareerReady()&&!busy){const active=root.document&&root.document.getElementById("transferChallenge");if(active&&!active.classList.contains("hidden")){if(light!==true)pstcScreenFresh();await pstcRefresh(light===true,false);}else if(!view)await pstcRefresh(false,false);else pstcDecorateDashboard();}
      // RT5-FLOW-02: a mark that did not reach the server is written again (one write, no read) while the window is still shut.
      // Once this phone's own roulette is finished or does not apply (rouletteClearedKey, never the partner's mark alone), a
      // partner's mark arriving while his own is missing arms his own one write, unless the server refused it on this page.
      const request=pstcRequestContext();if(request&&rouletteClearedKey===request.key&&!busy&&view&&!view.state&&viewContextKey===request.key&&spinPendingKey!==request.key&&spinRefusedKey!==request.key&&view.managerRole&&pstcSpunRoles().length&&!pstcSpunRoles().includes(view.managerRole))spinPendingKey=request.key;
      if(request&&spinPendingKey===request.key&&!busy&&view&&!view.state)void pstcMarkSpun(request);
    }catch(_error){}
  }
  // Read-only: the fast lane only calls pstcTick (the same provider read as REFRESH), never a write.
  function pstcWaitingKey(){
    if(!view||!view.managerRole||!pstcTransferScreenVisible()||pstcReplayPhase())return "";
    const state=view.state||{phase:"NOT_STARTED"},role=view.managerRole,other=role==="playerOne"?"playerTwo":"playerOne",has=(list,item)=>Array.isArray(list)&&list.includes(item);
    if((state.phase||"NOT_STARTED")==="NOT_STARTED"&&view.setup?.coordinatorRole&&role!==view.setup.coordinatorRole)return `${viewContextKey}|start`;
    if(state.phase==="WINDOW_OPEN"&&has(state.endRequestedRoles,role)&&!has(state.endRequestedRoles,other))return `${viewContextKey}|end`;
    if(state.phase==="GUESS_ENTRY"&&has(state.guessLockedRoles,role))return `${viewContextKey}|guesses`;
    if(state.phase==="SIGNING_ENTRY"&&has(state.signingLockedRoles,role))return `${viewContextKey}|signings`;
    return "";
  }
  function pstcFastPollDue(){const key=pstcWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
  // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
  // the 3 s check below keeps running as the fallback and reads from the listener while it is healthy.
  // r100 read cut B (B4): after the first 3 minutes of waiting on the partner's lock (the fast lane's window), the waiting
  // phone's listener is trusted like the open screen's (a server confirmation every 2 min, not every 30 s). The partner's
  // lock still arrives through the listener at once; a listener that drops or goes to cache is unhealthy at once and the
  // 15 s check reads fresh again. Measured: the 30 s re-confirm was ~2.7 billed reads a minute for as long as the wait lasted.
  function pstcWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(pstcWaitingKey()||pstcLiveScreen()?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`:null)(pstcRequestContext()):null);}catch(_error){path=null;}let relaxed=false;try{relaxed=Boolean(path&&(pstcWaitingKey()?!pstcFastPollDue():pstcLiveScreen()));}catch(_error){relaxed=false;}budget.watchWaitPoint("transfer",path,pstcWaitWake,{relaxed});}
  // r75: the 15 s check of the visible Transfer screen always reads the shared challenge from the server, so a partner's
  // lock still shows within one poll on the screen the manager is looking at; checks from other screens reuse recent reads.
  // r84: the listener also watches while the window, guesses or signings are open on screen (not only after this manager's own
  // move): 15 s fresh reads of this document were ~32 billed reads/min for both phones over a 25-40 minute transfer window.
  // r84 trim: also before the window starts (no challenge yet), the most expensive idle: the coordinator's own START screen
  // re-read the context every 15 s; the listener now watches the (still missing) challenge document instead.
  function pstcLiveScreen(){try{return Boolean(view&&view.managerRole&&pstcTransferScreenVisible()&&!pstcReplayPhase()&&(!view.state||["WINDOW_OPEN","GUESS_ENTRY","SIGNING_ENTRY"].includes(view.state.phase)));}catch(_error){return false;}}
  function pstcScreenFresh(){try{const request=pstcRequestContext();if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)){const path=`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}catch(_error){}}
  function pstcWaitWake(){if(!busy){void pstcTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void pstcTick(true);},400);}
  // r84 trim: like Results and Commit, the 3 s fallback check stands down while the wait listener on this exact challenge is
  // healthy; the listener's delivery wakes pstcTick at once and the 15 s check still runs. Each fallback check re-ran the
  // read-only transaction (challenge, rivalry, session, own role) about 20 times a minute on the waiting phone.
  function pstcWaitHealthy(){const request=pstcRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(request&&live?.watchHealthy&&live.watching===`rivalries/${request.rivalryId}/transferChallenges/season_${request.seasonNumber}`);}
  function pstcFastTick(){pstcWatchWait();if(pstcWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!pstcFastPollDue())return;void pstcTick(true);}
  // Listen during bubbling so selector target handlers normalize the ID before the synchronous draft save.
  // Red team R87-B-04: a second tab of the same signing entry saved a newer draft. This tab takes it over before its next
  // autosave, so a stale form never writes over the newer signings (the browser sends this event only to the other tabs).
  function pstcSigningDraftStorage(event){const role=view?.managerRole,key=role&&pstcSigningDraftKey(role);if(!key||event?.key!==key||!event.newValue)return;if(view?.state?.phase!=="SIGNING_ENTRY"||view.state.signingLockedRoles?.includes(role)||pstcReplayPhase())return;pstcRestoreSigningDraft(role,view.ownInputs||null,true);}
  function pstcSigningDraftChange(event){const target=event?.target,role=view?.managerRole;if(!target?.id||!role||!target.id.startsWith(`${pstcRolePrefix(role)}Signing`))return;if(view?.state?.phase==="SIGNING_ENTRY"&&!view.state.signingLockedRoles?.includes(role)){pstcTapClear("lockSignings",pstcRequestContext(),role);pstcSaveSigningDraft(role);}}
  function pstcTimerTick(){if(!pstcSharedMarker()||pstcReplayPhase()||pstcExpiryPaused())return;const active=root.document&&root.document.getElementById("transferChallenge");if(active&&!active.classList.contains("hidden"))pstcRenderTimer();}
  function pstcVisibilityChange(){
    if(!pstcSharedMarker())return;
    if(root.document?.visibilityState==="hidden"){if(view?.state?.phase==="WINDOW_OPEN")expiryNeedsAuthority=true;return;}
    if(view?.state?.phase!=="WINDOW_OPEN"||pstcReplayPhase()){expiryNeedsAuthority=false;void pstcTick();return;}
    // Keep the shared deadline; refresh its clock and authority before expiry may act again.
    pstcClearClock();expiryNeedsAuthority=true;pstcScreenFresh();void pstcRefresh().catch(()=>{});
  }
  function pstcInstall(){if(installed)return true;installed=true;if(typeof root.addEventListener==="function"){root.addEventListener("offline",()=>{primePackNetSeq+=1;});root.addEventListener("online",()=>{primePackNetSeq+=1;pstcPrimePackOnline();});}if(root.document?.addEventListener)root.document.addEventListener("visibilitychange",()=>{if(primePackOnlineHeld&&root.document.visibilityState!=="hidden")pstcPrimePackOnline();});if(root.document){root.document.addEventListener("click",pstcCapture,true);root.document.addEventListener("change",pstcGuessTypeChange,true);root.document.addEventListener("transfer-player-pick",pstcPlayerPick);root.document.addEventListener("focusin",pstcPlayerFocus);root.document.addEventListener("input",pstcSigningDraftChange);root.document.addEventListener("change",pstcSigningDraftChange);if(typeof root.addEventListener==="function")root.addEventListener("storage",pstcSigningDraftStorage);root.document.addEventListener("input",pstcGuessDraftChange,true);root.document.addEventListener("change",pstcGuessDraftChange,true);root.document.addEventListener("visibilitychange",pstcVisibilityChange);}root.addEventListener?.("online",pstcVisibilityChange);root.addEventListener?.("career-mode-shared-season-cursor-change",()=>{pstcClearCachedContext();void pstcTick();});if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>void pstcTick(),POLL_MS);timerLoop=root.setInterval(pstcTimerTick,TIMER_MS);root.setInterval(pstcFastTick,FAST_POLL_MS);}if(pstcSharedMarker())void pstcTick();return true;}

  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["transfer-war"]=()=>{pstcClearCachedContext();refreshContextKey="";witnessedByContext.clear();fastWaitKey="";fastWaitSince=0;rouletteError="";primePackLoadError=false;primePackStopKey="";primePackOnlineHeld=false;chamberGate=null;squadGate=null;rouletteGate={key:"",applies:false};spinPendingKey="";spinRefusedKey="";rouletteClearedKey="";savedPendingKey="";savedRetryCount=0;blockedMemo=null;blockedSeen=null;signingDraftKey="";guessDraftRef=null;squadError="";pendingOutcome=null;chamberWarmKey="";};}catch(_error){}
  return Object.freeze({contractVersion:1,feature:"ssjr-production-shared-transfer-challenge",rouletteBlocked:pstcRouletteBlocked,blockedFor:pstcBlockedFor,nameKey:pstcNameKey,blockedSignings:async()=>[...(await pstcBlockedNow()).values()],productionEnabled:true,requiresCareerStartReady:true,requiresExactActiveSession:true,privateUntilCompleted:true,serverClockAuthoritative:true,canonicalStorageMutation:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,orderedFullScreenReplay:true,inMemoryWitnessOnly:false,pollIntervalMs:POLL_MS,fastPollIntervalMs:FAST_POLL_MS,fastPollWindowMs:FAST_POLL_WINDOW_MS,isWaitingForRival:()=>Boolean(pstcWaitingKey()),spinsMissing:()=>[...pstcSpinsMissing()],rouletteError:()=>rouletteError||(primePackLoadError?PSTC_PRIME_PACK_TEXT:""),primePackIsNext:pstcPrimePackIsNext,rouletteAppliesTo:pstcRouletteAppliesTo,install:pstcInstall,open:pstcOpen,refresh:pstcRefresh,getState:()=>view,isActive:pstcSharedMarker,canRoute:pstcCanRoute,canResumeResults:pstcCanResumeResults,rememberResultsView:pstcRememberResultsView,verdictsUnseen:pstcVerdictsUnseen,squadError:()=>squadError,squadAfterTransfers:pstcSquadAfterTransfers});
});

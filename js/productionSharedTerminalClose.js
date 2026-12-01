(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeProductionSharedTerminalClose=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  const POLL_MS=15000;
  const PANEL_ID="sharedTerminalClosePanel";
  const AMBIGUOUS_CODES=new Set(["unavailable","deadline-exceeded","aborted","internal","unknown","network-request-failed"]);
  let installed=false,busy=false,state=null,stateContextKey="",refreshPromise=null,closePromise=null,unsubscribeRemote=null,wakePending=false;
  let heldRefreshFailure="";
  let rivalryWakeRequested=false;
  // JOB-1038: one automatic attempt per exact Showdown, account and device in this runtime.
  // Reloads first read the durable terminal witness; provider idempotency remains the authority.
  const automaticAttempts=new Map();
  function ptcClearDrafts(id){if(!id||typeof root.removeStorageValue!=="function")return false;for(let season=1;season<=10;season++)for(const role of ["playerOne","playerTwo"])for(const kind of ["seasonResult","transferGuess"])root.removeStorageValue(`cms.draft.v1:${id}:${season}:${role}:${kind}`);return true;}
  function ptcAutomaticKey(context){return `${context.request.key}|${context.accountId}|${context.deviceId}`;}
  function ptcScheduleAutomaticClose(context){
    if(!installed||typeof root.setTimeout!=="function")return;
    const key=ptcAutomaticKey(context);if(automaticAttempts.has(key))return;
    const request=context.request,generation=stateGeneration;let polls=0;
    const attempt=()=>{
      if(!ptcStillCurrent(request,generation)||busy||closePromise||ptcCurrentState()?.phase!=="READY"||automaticAttempts.has(key)||!ptcRemoteActive(context,ptcCurrentState().intent.sessionId))return;
      // Close forgets the session, which clears Shared History, so the close waits (bounded) for the converged history the
      // Final Winner shows as the final season and trophies. Without the history module it closes at once.
      if(!ptcHistoryConverged(request.rivalryId)&&polls<HISTORY_WAIT_POLLS){polls++;root.setTimeout(attempt,HISTORY_POLL_MS);return;}
      automaticAttempts.set(key,{failed:false});
      ptcPublish(request,{...ptcCurrentState(),automaticSaving:true,automaticCloseFailed:false});
      // r87 arch S-05: a throw before the close's own try (intent check) is a failed save too, never "Saving..." forever.
      void ptcClose(key).catch(error=>{ptcReport("Closing the Showdown failed.",error);return null;}).then(result=>{
        if(result?.ok===true)return;
        automaticAttempts.set(key,{failed:true});
        if(ptcStillCurrent(request,generation)&&ptcCurrentState()?.phase!=="CLOSED")ptcPublish(request,{...ptcCurrentState(),automaticSaving:false,automaticCloseFailed:true});
      });
    };
    root.setTimeout(attempt,0);
  }
  const HISTORY_POLL_MS=250,HISTORY_WAIT_POLLS=60;
  function ptcHistoryConverged(rivalryId){
    try{const api=root.CareerModeProductionSharedHistoryConvergence;if(typeof api?.getState!=="function")return true;const h=api.getState();return h?.authoritative===true&&h.phase==="HISTORY_CONVERGED"&&h.rivalryId===rivalryId;}catch(_){return true;}
  }
  // H1017-2: bumped whenever the held state is dropped, so an awaited retry can tell its context was cleared under it.
  let stateGeneration=0;
  // BH-7: throttled, single-flight re-ask of Connected Rivalry (see ptcRetryUnavailableRivalry).
  const RIVALRY_RETRY_MS=30000;
  let rivalryRetryAt=0,rivalryRetryInFlight=false;
  const POLL_FRESH_MS=45000;let pollFreshAt=Date.now();
  let protocol=null,provider=null,finalApi=null,runtimeApi=null,accountApi=null,pairingApi=null,rivalryApi=null,remoteApi=null;

  function ptcFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
  function ptcFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(ptcFreeze);Object.freeze(value);}return value;}
  function ptcClone(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));}
  function ptcCode(value){return String(value&&value.code||"").split("/").pop().trim().toLowerCase();}
  function ptcAmbiguous(value){return AMBIGUOUS_CODES.has(ptcCode(value));}
  function ptcShowdown(){try{return typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){return null;}}
  function ptcConfirmedSetupRivalry(){try{const s=root.CareerModeProductionSharedShowdownSetup?.getState?.();return s&&s.ready===true&&s.setup&&s.setup.phase==="SHOWDOWN_CONFIRMED"&&s.setup.revision===6&&s.rivalryId?String(s.rivalryId):"";}catch(_error){return "";}}
  function ptcRivalryApi(){return rivalryApi||root.CareerModeSparkConnectedRivalry||null;}
  function ptcAttachedRivalry(saveId,playerOneProfileId,playerTwoProfileId){try{const s=ptcRivalryApi()?.getState?.(),b=s&&s.binding;return s&&s.attached===true&&b&&b.saveId===saveId&&((b.managerRole==="playerOne"&&b.profileId===playerOneProfileId)||(b.managerRole==="playerTwo"&&b.profileId===playerTwoProfileId))&&s.rivalryId?String(s.rivalryId):"";}catch(_error){return "";}}
  function ptcRequest(){
    const showdown=ptcShowdown();
    if(!showdown||showdown.sharedJourney?.mode!=="shared")return null;
    const saveId=String(showdown.identity?.saveId||"").trim();
    const playerOneProfileId=String(showdown.identity?.managerProfileIds?.playerOne||"").trim();
    const playerTwoProfileId=String(showdown.identity?.managerProfileIds?.playerTwo||"").trim();
    // Shared Setup stops being ready once the session closes, so fall back to the durable Connected Rivalry binding of this exact save and manager (it survives reloads).
    const rivalryId=String(showdown.sharedJourney?.rivalryId||ptcConfirmedSetupRivalry()||ptcAttachedRivalry(saveId,playerOneProfileId,playerTwoProfileId)||"").trim().toLowerCase();
    if(!/^pair_[0-9a-f]{64}$/.test(rivalryId)||!/^save_[0-9a-f]{24}$/.test(saveId)||!/^profile_[0-9a-f]{24}$/.test(playerOneProfileId)||!/^profile_[0-9a-f]{24}$/.test(playerTwoProfileId))return null;
    // r80: fromSetup marks a rivalry borrowed from the Shared Setup held in page memory (the shell's marker names none).
    const fromSetup=!showdown.sharedJourney?.rivalryId&&Boolean(ptcConfirmedSetupRivalry());
    return Object.freeze({rivalryId,saveId,playerOneProfileId,playerTwoProfileId,fromSetup,key:`${saveId}|${rivalryId}|${playerOneProfileId}|${playerTwoProfileId}|terminal-close`});
  }
  function ptcCurrentState(){const request=ptcRequest();return request&&state&&stateContextKey===request.key?state:null;}
  function ptcReport(context,error){if(typeof root.reportApplicationError==="function")root.reportApplicationError(context,error);else root.console?.error?.(context,error);}
  function ptcLoad(key,path,ready){if(ready())return Promise.resolve(ready());if(typeof root.loadRuntimeScript!=="function")return Promise.reject(Object.assign(new Error("Release-owned runtime loader is unavailable."),{code:"TERMINAL_CLOSE_DEPENDENCY_UNAVAILABLE"}));return root.loadRuntimeScript(key,path,ready).then(()=>{const api=ready();if(!api)ptcFail("TERMINAL_CLOSE_DEPENDENCY_UNAVAILABLE",`${path} loaded without its expected API.`);return api;});}
  async function ptcEnsureDependencies(){
    const resolved={};
    for(const [key,path,ready] of [
      ["ssjr-terminal-close-protocol","js/sharedTerminalClose.js",()=>root.CareerModeSharedTerminalClose],
      ["ssjr-terminal-close-provider","js/sparkTerminalClose.js",()=>root.CareerModeSparkTerminalClose],
      ["ssjr-production-final-reconciliation","js/productionSharedFinalReconciliation.js",()=>root.CareerModeProductionSharedFinalReconciliation],
      ["firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime],
      ["spark-account","js/sparkConnectedAccount.js",()=>root.CareerModeSparkConnectedAccount],
      ["pairing","js/sparkPrivatePairing.js",()=>root.CareerModeSparkPrivatePairing],
      ["rivalry","js/sparkConnectedRivalry.js",()=>root.CareerModeSparkConnectedRivalry],
      ["rj","js/sparkRemoteJoining.js",()=>root.CareerModeSparkRemoteJoining]
    ])resolved[key]=await ptcLoad(key,path,ready);
    protocol=resolved["ssjr-terminal-close-protocol"];provider=resolved["ssjr-terminal-close-provider"];finalApi=resolved["ssjr-production-final-reconciliation"];runtimeApi=resolved["firebase-runtime"];accountApi=resolved["spark-account"];pairingApi=resolved.pairing;rivalryApi=resolved.rivalry;remoteApi=resolved.rj;
    if(typeof protocol?.prepare!=="function"||typeof protocol?.closeResult!=="function"||typeof provider?.close!=="function"||typeof provider?.read!=="function"||typeof finalApi?.refresh!=="function"||typeof finalApi?.getState!=="function"||typeof runtimeApi?.ensureAccountServices!=="function")ptcFail("TERMINAL_CLOSE_DEPENDENCY_UNAVAILABLE");
    return true;
  }
  async function ptcResolveContext(request=ptcRequest()){
    if(!request)ptcFail("TERMINAL_CLOSE_SHARED_CONTEXT_REQUIRED","No Showdown is open.");
    if(typeof accountApi?.initialize==="function")await accountApi.initialize();
    if(typeof pairingApi?.initialize==="function")await pairingApi.initialize();
    if(typeof rivalryApi?.initialize==="function")await rivalryApi.initialize();
    const account=accountApi?.getState?.(),device=pairingApi?.getState?.(),rivalry=rivalryApi?.getState?.();
    const accountId=String(account?.accountId||"").trim(),deviceId=String(device?.deviceId||"").trim(),attachedRivalry=String(rivalry?.rivalryId||"").trim().toLowerCase();
    if(account?.connected!==true||!accountId)ptcFail("TERMINAL_CLOSE_AUTH_REQUIRED","Sign in with the same account before closing this Showdown.");
    if(device?.registered!==true||!/^device_[0-9a-f]{32}$/.test(deviceId))ptcFail("TERMINAL_CLOSE_DEVICE_REQUIRED","This device must stay registered to this Showdown.");
    if(rivalry?.attached!==true||attachedRivalry!==request.rivalryId)ptcFail("TERMINAL_CLOSE_RIVALRY_REQUIRED","Reconnect this Showdown before closing it.");
    if(rivalry.accountId&&rivalry.accountId!==accountId)ptcFail("TERMINAL_CLOSE_RIVALRY_ACCOUNT_MISMATCH");
    if(rivalry.deviceId&&rivalry.deviceId!==deviceId)ptcFail("TERMINAL_CLOSE_RIVALRY_DEVICE_MISMATCH");
    const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtimeApi.ensureAccountServices());
    if(!services||services.ok!==true||!services.auth||!services.firestore||!services.firestoreSdk)ptcFail("TERMINAL_CLOSE_PROVIDER_UNAVAILABLE","The online service is unavailable. Nothing was closed or changed.");
    const user=services.auth.currentUser;if(!user||user.uid!==accountId)ptcFail("TERMINAL_CLOSE_AUTH_MISMATCH","The signed-in account no longer matches the one connected to this Showdown.");
    return Object.freeze({request,accountId,deviceId,user,services});
  }
  function ptcRemoteActive(context,exactSessionId=null){
    const remote=remoteApi?.getState?.();
    const expiry=Number(remote?.expiresAtEpochMs);
    return Boolean(remote&&remote.sessionState==="active"&&/^session_[0-9a-f]{64}$/.test(String(remote.sessionId||""))&&remote.rivalryId===context.request.rivalryId&&remote.accountId===context.accountId&&remote.deviceId===context.deviceId&&remote.pendingAction==null&&Number.isFinite(expiry)&&(!exactSessionId||remote.sessionId===exactSessionId))?remote:null;
  }
  function ptcField(id){return root.document&&root.document.getElementById(id);}
  function ptcText(node,value){if(node&&node.textContent!==String(value??""))node.textContent=String(value??"");}
  function ptcHidden(node,hidden){if(node)node.classList.toggle("hidden",Boolean(hidden));}
  function ptcManagerName(role){return String(ptcShowdown()?.managers?.[role]||(role==="playerOne"?"Manager 1":"Manager 2"));}
  function ptcEnsureUi(){
    if(!root.document)return null;const review=ptcField("seasonReviewPanel");if(!review)return null;
    let panel=ptcField(PANEL_ID);if(!panel){panel=root.document.createElement("section");panel.id=PANEL_ID;panel.className="seasonReviewSummary sharedTerminalClosePanel hidden";panel.dataset.sharedTerminalClose="true";review.appendChild(panel);}
    const ensure=(id,tag,className="")=>{let node=ptcField(id);if(!node){node=root.document.createElement(tag);node.id=id;if(className)node.className=className;panel.appendChild(node);}return node;};
    const heading=ensure("sharedTerminalCloseHeading","h3");
    const summary=ensure("sharedTerminalCloseSummary","p");
    const status=ensure("sharedTerminalCloseStatus","p","stateNote");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
    const actions=ensure("sharedTerminalCloseActions","div","seasonReviewActions");
    let close=ptcField("sharedTerminalCloseAction");if(!close){close=root.document.createElement("button");close.id="sharedTerminalCloseAction";close.className="menuButton";close.type="button";close.addEventListener("click",()=>{void (ptcCurrentState()?.phase==="RECOVERY_PENDING"?ptcRetry():ptcClose());});actions.appendChild(close);}
    let retry=ptcField("sharedTerminalCloseRetry");if(!retry){retry=root.document.createElement("button");retry.id="sharedTerminalCloseRetry";retry.className="compactButton hidden";retry.type="button";retry.addEventListener("click",()=>{void ptcRetry();});actions.appendChild(retry);}
    return {panel,heading,summary,status,actions,close,retry};
  }
  function ptcWinnerText(witness){if(!witness)return "";const winner=witness.winner==="draw"?"DRAW":`${ptcManagerName(witness.winner)} WINS`;return `${ptcManagerName("playerOne")} ${witness.managerTotals.playerOne} · ${ptcManagerName("playerTwo")} ${witness.managerTotals.playerTwo} · ${winner}`;}
  function ptcRender(){
    const ui=ptcEnsureUi();if(!ui)return false;const current=ptcCurrentState();
    const visible=Boolean(current&&["READY","RECOVERY_PENDING","CLOSED","BLOCKED"].includes(current.phase));ptcHidden(ui.panel,!visible);if(!visible)return false;
    const witness=current.terminalWitness||current.intent||current.finalReconciliation||null;
    if(current.phase==="CLOSED"){
      ptcText(ui.heading,"SHOWDOWN CLOSED");ptcText(ui.summary,ptcWinnerText(witness));ptcText(ui.status,"CLOSED · FINAL RESULTS ARE LOCKED");ptcHidden(ui.close,true);ptcHidden(ui.retry,true);ui.panel.dataset.terminal="true";return true;
    }
    ui.panel.dataset.terminal="false";
    if(current.phase==="RECOVERY_PENDING"){
      ptcText(ui.heading,"SHOWDOWN NOT CLOSED YET");ptcText(ui.summary,ptcWinnerText(witness));ptcText(ui.status,current.automaticSaving?"Saving this Showdown to your career…":current.message||"It may have closed already. TRY CLOSING AGAIN will check.");ptcHidden(ui.close,!current.automaticCloseFailed);ui.close.disabled=busy;ptcText(ui.close,"CLOSE SHOWDOWN");ptcHidden(ui.retry,false);ui.retry.disabled=busy;ptcText(ui.retry,"TRY CLOSING AGAIN");return true;
    }
    if(current.phase==="BLOCKED"){
      ptcText(ui.heading,"BOTH PLAYERS MUST RECONNECT TO CLOSE");ptcText(ui.summary,ptcWinnerText(witness));ptcText(ui.status,current.message||"Final results are safe. Reconnect both players to this Showdown, then refresh.");ptcHidden(ui.close,true);ptcHidden(ui.retry,true);return true;
    }
    ptcText(ui.heading,"FINAL RESULT READY TO CLOSE");ptcText(ui.summary,ptcWinnerText(witness));ptcText(ui.status,current.automaticCloseFailed?"This Showdown could not be saved. Tap CLOSE SHOWDOWN to try again.":"Saving this Showdown to your career…");ptcHidden(ui.close,!current.automaticCloseFailed);ui.close.disabled=busy;ptcText(ui.close,"CLOSE SHOWDOWN");ptcHidden(ui.retry,true);return true;
  }
  function ptcPublish(request,next){
    if(!request||!next){stateGeneration+=1;state=null;stateContextKey="";ptcRender();return null;}
    const current=ptcRequest();if(!current||current.key!==request.key)return null;
    const previousPhase=stateContextKey===request.key?state?.phase:null;
    state=ptcFreeze(next);stateContextKey=request.key;ptcRender();
    // QoL 3+6: the Showdown has ended, so no unsent season result or guess draft for this rivalry stays on this device.
    // Swept here through the generic js/storage.js remove helper (a Showdown has at most 10 seasons) so the startup budget stays put.
    if(state.phase==="CLOSED")ptcClearDrafts(state.rivalryId||request.rivalryId);
    if(state.phase==="DELETED")ptcClearDrafts(state.rivalryId||request.rivalryId);
    if(state.phase==="CLOSED"||state.phase==="DELETED")ptcNoteEnded(state.rivalryId||request.rivalryId);
    // Phoenix W3: a closed or ended Showdown never sends a noted tap again (js/sharedTapMemory.js); nothing to load for it.
    if(state.phase==="CLOSED"||state.phase==="DELETED")try{root.CareerModeSharedTapMemory?.forgetShowdown?.(state.rivalryId||request.rivalryId);}catch(_error){}
    try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-terminal-close-state-change",{detail:{phase:state.phase,rivalryId:state.rivalryId||request.rivalryId,terminal:state.phase==="CLOSED"}}));}catch(_error){}
    if(state.phase==="DELETED"&&previousPhase!=="DELETED")ptcLeaveEndedShowdown(state.rivalryId||request.rivalryId);
    return state;
  }
  // r80 END SHOWDOWN: the Showdown was ended (this page's own terminal read saw it closed with no finish witness). This phone
  // leaves it for Home once and says so; History keeps it as Ended early. Phase names stay (DELETED).
  // 2.4.0: the Squad Management stage (#sqStage) sits over the game screens, so it is taken down first, also when Home already
  // shows under it; its open screen ends with no write (js/squadSheetStep.js end()).
  // Phoenix r100 (B2, twotabs end-showdown): the notice shows once per ended Showdown on this page, whichever path leaves it.
  // leaveEnded(rivalryId) is Journey Entry's path: a CONTINUE tapped on Home as END SHOWDOWN landed had found Home showing at
  // that moment (so nothing left it), then opened the ended Showdown's Career Start. Journey Entry calls it only after Terminal
  // Close itself holds the rivalry DELETED (a server read); it leaves for Home even when Home shows under the entry's layers.
  const endedNoticeShown=new Set();
  function ptcEndedNotice(rivalryId){const id=String(rivalryId||"");if(endedNoticeShown.has(id))return;endedNoticeShown.add(id);root.showAppNotice?.("This Showdown was ended for both players. Legacy keeps it as Ended early.","info",8000);}
  function ptcLeaveEnded(rivalryId){const held=ptcCurrentState();if(!held||held.phase!=="DELETED"||!rivalryId||held.rivalryId!==rivalryId)return false;ptcLeaveEndedShowdown(rivalryId,true);return true;}
  // Phoenix r100 FR4-02 (Fable FR4): the other phone's END SHOWDOWN can land while this phone has that Showdown's Career Start
  // open. Leaving for Home used to leave the panel itself open: hidden inside the Club screen (the next Showdown's Ball Game on
  // this page then showed the ended Showdown's Career Start) or, when the Club visuals had failed, still over Home on its
  // marble plate. It is closed here, with no read and no write, only while it belongs to this Showdown (the confirmed Setup's
  // rivalry, or none held any more). true when a Career Start was open.
  function ptcCloseCareerStart(rivalryId){
    try{
      const overlay=root.document?.getElementById("productionSharedCareerStartOverlay");if(!overlay||overlay.classList.contains("hidden"))return false;
      const setupRivalry=String(root.CareerModeProductionSharedShowdownSetup?.getState?.()?.rivalryId||"");if(setupRivalry&&rivalryId&&setupRivalry!==rivalryId)return false;
      const career=root.CareerModeProductionSharedCareerStart;if(typeof career?.closePanel==="function")career.closePanel();else overlay.classList.add("hidden");
      return true;
    }catch(_error){return false;}
  }
  function ptcLeaveEndedShowdown(rivalryId,fromEntry=false){
    // #1449 the Squad stage; E1 (2.4.0, Fable re-check 2) the Chamber Men stage, the roulette's panel and stage and the Prime
    // Pack takeover: each run on screen for this Showdown ends at once (no write after it) and its stage goes, so the notice
    // below and Home are never covered.
    for(const step of ["CareerModeSquadSheetStep","CareerModeChamberMenStep","CareerModeRosterRouletteStep","CareerModeIconGuessStep"])try{root[step]?.end?.(rivalryId);}catch(_error){}
    try{
      const home=root.document?.getElementById("mainMenu");
      const careerStartClosed=ptcCloseCareerStart(rivalryId);
      if(home&&!home.classList.contains("hidden")&&!fromEntry){if(careerStartClosed)ptcEndedNotice(rivalryId);return;}
      root.stopTransferTimerLoop?.();root.resetTransientSelectionOperations?.();root.resetNavigationState?.();
      if(typeof root.showScreen==="function")root.showScreen("mainMenu",false);else void root.navigateTo?.("mainMenu",{addToHistory:false});
      root.refreshMainMenuExperience?.();
      ptcEndedNotice(rivalryId);
    }catch(_error){}
  }
  function ptcClear(){stateGeneration+=1;state=null;stateContextKey="";ptcRender();return null;}
  function ptcStillCurrent(request,generation){return ptcRequest()?.key===request.key&&stateGeneration===generation;}
  // A verified stored closure can finish the same gameplay through a replacement session. This comparison is read-only;
  // unresolved writes still resend the original intent, and the protocol/provider keep exact session-bound idempotency.
  function ptcSameFinalResult(terminalRead,intent){
    if(protocol.sameWitness(terminalRead.terminalWitness,intent))return true;
    try{const witness=protocol.verifyIntent(terminalRead.terminalWitness),held=protocol.verifyIntent(intent);return protocol.sameWitness({...witness,sessionId:held.sessionId},held);}catch(_error){return false;}
  }
  function ptcClosedState(request,terminalRead){const witness=protocol.verifyIntent(terminalRead.terminalWitness);return {phase:"CLOSED",rivalryId:request.rivalryId,sessionId:witness.sessionId,rivalryRevision:terminalRead.rivalryRevision,terminal:true,terminalWitness:ptcClone(witness),closedAtMs:Number.isFinite(terminalRead.closedAtMs)?terminalRead.closedAtMs:null,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
  function ptcBootstrap(){return ptcEnsureDependencies().then(()=>{if(!unsubscribeRemote&&typeof remoteApi?.subscribe==="function")unsubscribeRemote=remoteApi.subscribe(()=>ptcWake());});}
  function ptcOnOtherRivalry(request){try{const s=ptcRivalryApi()?.getState?.(),id=String(s?.rivalryId||"").trim().toLowerCase();return s?.attached===true&&/^pair_[0-9a-f]{64}$/.test(id)&&id!==request.rivalryId;}catch(_error){return false;}}
  // r80: right after END SHOWDOWN on this phone, START (or Nik's JOIN) opens a new save shell before its rivalry is attached.
  // The shell's marker names no rivalry, so the request borrows the ended Showdown's Shared Setup still held in page memory,
  // and Connected Rivalry, now read for the new shell, has no rivalry attached at all. That ended rivalry is not this shell's
  // Showdown, so there is nothing to close here and nothing to report. Quiet only when all of these hold: the rivalry was
  // borrowed from that Setup, this page saw that exact rivalry end (it held it CLOSED or DELETED, or the pair let it go as
  // closed: END on this phone or on the other one), and Connected Rivalry answered for this exact save with nothing attached.
  // A live Showdown whose pointer is missing on this device (a new browser continuing) has not ended, so it still reports.
  const endedRivalryIds=new Set();let unsubscribePair=null;
  function ptcNoteEnded(rivalryId){const id=String(rivalryId||"").trim().toLowerCase();if(/^pair_[0-9a-f]{64}$/.test(id))endedRivalryIds.add(id);}
  function ptcWatchPair(){try{const pair=root.CareerModePersistentNikDanielPair;if(!pair)return;if(!unsubscribePair&&typeof pair.subscribe==="function")unsubscribePair=pair.subscribe(next=>ptcNoteEnded(next?.closedRivalryId));ptcNoteEnded(pair.getState?.()?.closedRivalryId);}catch(_error){}}
  function ptcShellHasNoRivalry(request){try{ptcWatchPair();const s=ptcRivalryApi()?.getState?.(),b=s?.binding;return request.fromSetup===true&&endedRivalryIds.has(request.rivalryId)&&s?.connected===true&&s.attached!==true&&!s.rivalryId&&b?.saveId===request.saveId;}catch(_error){return false;}}
  // Phoenix r100 FR4-04 (Fable FR4): ptcRefresh is not serialised with a close (ptcReportUnlessClosed calls it directly while
  // ptcClose or ptcRetry runs). A refresh whose terminal read was answered before that close landed could then publish
  // BLOCKED, READY or nothing over the verified CLOSED (or DELETED) the close had just published, for a moment, until the next
  // wake read it again. After each await the refresh first keeps an end this page already holds for the same rivalry.
  function ptcEndedHeld(request){const held=ptcCurrentState();return held&&held.rivalryId===request.rivalryId&&(held.phase==="DELETED"||(held.phase==="CLOSED"&&held.terminal===true))?held:null;}
  async function ptcRefreshNow(){
    const request=ptcRequest();if(!request)return ptcClear();
    // r79: a Showdown ended by the other manager (END SHOWDOWN) stays ended (a closed rivalry never reopens): no further read for it.
    // r86 (red team #6): the same holds for a verified CLOSED one. The Champion screen's 45 s timer wake re-read it (~320 billed/hour).
    const ended=ptcCurrentState();if(ended?.phase==="DELETED"||(ended?.phase==="CLOSED"&&ended.terminal===true&&ended.rivalryId===request.rivalryId))return ended;
    await ptcBootstrap();
    // r79: right after a delete and a new JOIN, the page's rivalry can already be the new Showdown while this Showdown's request
    // (the old one) is still on screen for a moment. That is not a failure to report: this page has moved on, and the next wake
    // (the save or rivalry change) refreshes the new one. A held RECOVERY_PENDING close keeps its witness.
    let context;try{context=await ptcResolveContext(request);}catch(error){if(error?.code==="TERMINAL_CLOSE_RIVALRY_REQUIRED"&&(ptcOnOtherRivalry(request)||ptcShellHasNoRivalry(request))){const held=ptcCurrentState();return held?.phase==="RECOVERY_PENDING"?held:ptcClear();}throw error;}
    if(ptcRequest()?.key!==request.key)return null;
    const endedBeforeRead=ptcEndedHeld(request);if(endedBeforeRead)return endedBeforeRead;
    const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
    if(ptcRequest()?.key!==request.key)return null;
    const endedDuringRead=ptcEndedHeld(request);if(endedDuringRead)return endedDuringRead;
    // H1017-1: an unresolved close holds its exact witness. A verified closed read of the same final facts resolves it here;
    // an open, mismatched or failed read keeps RECOVERY_PENDING so TRY CLOSING AGAIN stays bound to that witness.
    const held=ptcCurrentState();
    const deletedRead=terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed";
    const publishDeleted=()=>{try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcDeletedState(request,terminalRead));};
    if(held?.phase==="RECOVERY_PENDING"&&held.intent){
      // Codex #910: a pending close whose rivalry the other phone has since deleted (closed, no witness, so this close never
      // landed) is resolved as DELETED instead of being held and retried against a closed rivalry.
      if(deletedRead)return publishDeleted();
      if(terminalRead?.ok===true&&terminalRead.terminal===true&&ptcSameFinalResult(terminalRead,held.intent)){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
      return held;
    }
    if(terminalRead?.ok===true&&terminalRead.terminal===true){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
    // r79: DELETE CURRENT SHOWDOWN on the other phone closed this rivalry without a terminal witness. This same read (no extra one)
    // says so; this page then lets the dead Showdown go like the CLOSE path does (session forgotten, drafts swept) and announces
    // DELETED, so the pair holds the rivalry as closed and the next JOIN is not blocked by the deleted Showdown.
    if(deletedRead)return publishDeleted();
    if(!terminalRead||terminalRead.ok!==true)ptcFail(terminalRead?.code||"TERMINAL_CLOSE_READ_FAILED",terminalRead?.message||"The Showdown's closed status could not be checked.");
    let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==request.rivalryId)final=await finalApi.refresh();
    if(ptcRequest()?.key!==request.key)return null;
    const endedDuringFinal=ptcEndedHeld(request);if(endedDuringFinal)return endedDuringFinal;
    if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==request.rivalryId)return ptcClear();
    const remote=ptcRemoteActive(context);
    if(!remote)return ptcPublish(request,{phase:"BLOCKED",rivalryId:request.rivalryId,terminal:false,finalReconciliation:ptcClone(final),message:"Final results are safe. Reconnect both players to close the Showdown.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
    const intent=protocol.prepare(final,{sessionId:remote.sessionId});
    const failed=automaticAttempts.get(ptcAutomaticKey(context))?.failed===true;
    const ready=ptcPublish(request,{phase:"READY",rivalryId:request.rivalryId,sessionId:remote.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:!failed,automaticCloseFailed:failed,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
    ptcScheduleAutomaticClose(context);
    return ready;
  }
  function ptcRefresh(){
    if(refreshPromise)return refreshPromise;busy=true;ptcRender();
    // r88: a dropped connection (the SDK's UNAVAILABLE "Connection failed.", e.g. a phone offline for a few seconds) is held once,
    // like the other shared refreshers: nothing changes (the state stays exactly as it was, never a made-up result) and the next
    // wake reads again. While the browser itself says it is offline the hold lasts (the offline notice owns that); once online, the
    // same ambiguous failure on the next refresh too is reported. Any other failure is reported at once.
    const request=ptcRequest();
    const run=ptcRefreshNow().then(value=>{heldRefreshFailure="";return value;},error=>{const key=ptcAmbiguous(error)&&request?`${request.key}|${ptcCode(error)}`:"";if(key&&(key!==heldRefreshFailure||root.navigator?.onLine===false)){heldRefreshFailure=key;root.console?.warn?.("[Career Mode Showdown] Shared Showdown Terminal Close is waiting for the connection.",ptcCode(error));return ptcCurrentState();}heldRefreshFailure="";ptcReport("Could not refresh the close status",error);return ptcCurrentState();}).finally(()=>{if(refreshPromise===run)refreshPromise=null;busy=false;ptcRender();ptcWatchContext(ptcRequest());if(wakePending){wakePending=false;ptcWake();}});refreshPromise=run;return run;
  }
  // Job 31: when the 4-hour private session ends (or a reload drops it) every shared refresher fails at once. The RECONNECT
  // SESSION banner owns that state, so those failures wake the banner instead of stacking red error toasts.
  function ptcSessionRecoveryOwnsFailure(){
    try{
      if(ptcShowdown()?.sharedJourney?.mode!=="shared")return false;
      const remote=root.CareerModeSparkRemoteJoining?.getState?.();
      // r75: Remote Joining now loads with Journey Reconnect's first shared refresh instead of at startup. Its session lives in
      // page memory only, so where Journey Reconnect runs, a Remote Joining not loaded yet holds no session, exactly as a freshly
      // loaded one did before: the banner owns the failure and Reconnect's refresh loads it.
      if(!remote){if(!root.CareerModeProductionSharedJourneyReconnect)return false;}
      else{const expiry=Number(remote.expiresAtEpochMs);
      if(remote.sessionState==="active"&&remote.sessionId&&remote.pendingAction==null&&Number.isFinite(expiry)&&Date.now()<expiry)return false;}
      root.console?.warn?.("[Career Mode Showdown] Shared refresh paused until the private session is reconnected.");
      void root.CareerModeProductionSharedJourneyReconnect?.refresh?.();
      return true;
    }catch(_error){return false;}
  }
  async function ptcReportUnlessClosed(context,error){
    if(ptcSessionRecoveryOwnsFailure())return false;
    // Active-journey refreshers lose read access once the rivalry closes; a verified CLOSED state makes their failure expected, anything else is still reported.
    try{let current=ptcCurrentState();if(current?.phase!=="CLOSED"&&ptcRequest())current=await ptcRefresh();if(current&&current.phase==="CLOSED")return false;if(current&&current.phase==="DELETED")return false;}catch(_error){}
    ptcReport(context,error);return true;
  }
  // r87 W3-6: the atomic session close is checked against server time (freshSessionActivity: server - 5 min .. + 1 min), so it
  // uses the connection's server-anchored clock (js/sparkRemoteJoining.js clockNow); the phone clock only if that is missing.
  function ptcNow(){try{const now=Number(root.CareerModeSparkRemoteJoining?.clockNow?.());if(Number.isFinite(now)&&now>0)return now;}catch(_error){}return Date.now();}
  // Phoenix W7 (r100): the close stamps the session with the server-anchored time measured for this write (measured again when
  // the phone clock jumped or the page slept), as the session's other writes do; the running clock only if that is missing.
  async function ptcServerNow(context){try{const now=Number(await root.CareerModeSparkRemoteJoining?.serverNow?.(context.user));if(Number.isFinite(now)&&now>0)return now;}catch(_error){}return ptcNow();}
  async function ptcCloseOptions(context,intent){return {user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:context.request.rivalryId,sessionId:intent.sessionId,deviceId:context.deviceId,intent,nowEpochMs:await ptcServerNow(context),cryptoImpl:root.crypto};}
  function ptcAccepted(request,intent,result){
    const closed=protocol.closeResult(intent,result);if(ptcRequest()?.key!==request.key)return null;try{remoteApi?.forgetSession?.();}catch(_error){}
    return ptcPublish(request,{phase:"CLOSED",rivalryId:request.rivalryId,sessionId:intent.sessionId,rivalryRevision:closed.rivalryRevision,sessionRevision:closed.sessionRevision,terminal:true,terminalWitness:ptcClone(intent),replayed:closed.replayed,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
  }
  // BH-7: when both managers tap CLOSE together the loser's write is refused (permission-denied once the winner closed the
  // session/rivalry). Re-read once, like Season Results does; if the rivalry is already CLOSED with these final facts, show
  // CLOSED quietly. Anything else keeps the existing rejection path.
  // Codex #910: a rivalry the other phone deleted after READY rejects the close as a replay conflict (closed, no matching
  // witness); the same one re-read then shows DELETED instead of a rejected close.
  const PTC_RACE_CODES=new Set(["permission-denied","permission_denied","terminal_close_session_not_active","terminal_close_rivalry_not_active","terminal_close_replay_conflict"]);
  async function ptcClosedByRival(request,context,intent,result,generation){
    if(!PTC_RACE_CODES.has(ptcCode(result)))return null;
    try{
      const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
      if(ptcStillCurrent(request,generation)&&terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
      if(!ptcStillCurrent(request,generation)||terminalRead?.ok!==true||terminalRead.terminal!==true||!ptcSameFinalResult(terminalRead,intent))return null;
      try{remoteApi?.forgetSession?.();}catch(_error){}
      ptcPublish(request,ptcClosedState(request,terminalRead));
      return {ok:true,status:"replayed",replayed:true,closedByRival:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};
    }catch(_error){return null;}
  }
  async function ptcClose(automaticKey=null){
    if(closePromise)return closePromise;
    const current=ptcCurrentState();if(!current||current.phase!=="READY"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_NOT_READY",message:"This Showdown is not ready to close yet."};
    const request=ptcRequest(),intent=protocol.verifyIntent(current.intent),generation=stateGeneration;busy=true;ptcPublish(request,{...current,automaticSaving:true,automaticCloseFailed:false});
    const run=(async()=>{
      try{
        const context=await ptcResolveContext(request);if(!ptcStillCurrent(request,generation)||(automaticKey&&ptcAutomaticKey(context)!==automaticKey))ptcFail("TERMINAL_CLOSE_CONTEXT_CHANGED");
        if(!ptcRemoteActive(context,intent.sessionId))ptcFail("TERMINAL_CLOSE_ACTIVE_SESSION_REQUIRED","The connection ended. Reconnect both players, then close the Showdown.");
        const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};const result=await provider.close(options);
        if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
        if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
        if(ptcAmbiguous(result)){ptcPublish(request,{phase:"RECOVERY_PENDING",rivalryId:request.rivalryId,sessionId:intent.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:false,automaticCloseFailed:true,message:"The close is not confirmed yet. Tap TRY CLOSING AGAIN. Nothing new is started.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});return {...result,recoverable:true};}
        const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
        ptcPublish(request,{...current,automaticSaving:false,automaticCloseFailed:true,message:result?.message||"The Showdown could not be closed. Nothing was changed."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
      }catch(error){
        if(!ptcStillCurrent(request,generation))return {ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
        if(ptcAmbiguous(error)){ptcPublish(request,{phase:"RECOVERY_PENDING",rivalryId:request.rivalryId,sessionId:intent.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:false,automaticCloseFailed:true,message:"The close was not confirmed. Tap TRY CLOSING AGAIN.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}
        ptcPublish(request,{...current,automaticSaving:false,automaticCloseFailed:true,message:error.message});
        ptcReport("Closing the Showdown failed.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};
      }
    })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
  }
  // r101 hunt H4-01: only when a different private session is live for this exact Showdown, account and device, and the final
  // facts are the same ones the held close carries (only the session differs). Uses the final result this page already holds
  // (Final Reconciliation refreshes it only if it is not held). null keeps the held close exactly as it was.
  async function ptcRebindToLiveSession(context,intent){
    const live=ptcRemoteActive(context);if(!live||live.sessionId===intent.sessionId)return null;
    try{
      let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==context.request.rivalryId)final=await finalApi.refresh();
      if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==context.request.rivalryId)return null;
      const next=protocol.verifyIntent(protocol.prepare(final,{sessionId:live.sessionId}));
      return protocol.sameWitness({...next,sessionId:intent.sessionId},intent)&&ptcRemoteActive(context,next.sessionId)?next:null;
    }catch(_error){return null;}
  }
  function ptcDeletedState(request,terminalRead){return {phase:"DELETED",rivalryId:request.rivalryId,rivalryRevision:terminalRead.rivalryRevision,terminal:false,deleted:true,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false};}
  async function ptcRetry(){
    if(closePromise)return closePromise;
    const current=ptcCurrentState();if(!current||current.phase!=="RECOVERY_PENDING"||!current.intent)return {ok:false,code:"TERMINAL_CLOSE_RECOVERY_REQUIRED",message:"There is nothing to retry."};
    const request=ptcRequest(),generation=stateGeneration;let intent=protocol.verifyIntent(current.intent),held=current;busy=true;ptcPublish(request,{...current,automaticSaving:true});
    // H1017-2: the request and state generation are re-checked after every await, before any close call or session cleanup.
    const changed={ok:false,code:"TERMINAL_CLOSE_CONTEXT_CHANGED"};
    const run=(async()=>{
      try{
        const context=await ptcResolveContext(request);if(!ptcStillCurrent(request,generation))return changed;
        const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
        if(!ptcStillCurrent(request,generation))return changed;
        // Codex #910: the other phone deleted the rivalry before this RETRY: DELETED at once, no close sent against it.
        if(terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
        if(terminalRead?.ok===true&&terminalRead.terminal===true){if(!ptcSameFinalResult(terminalRead,intent))ptcFail("TERMINAL_CLOSE_REPLAY_CONFLICT");try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcClosedState(request,terminalRead));return {ok:true,status:"replayed",replayed:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};}
        for(let attempt=0;;attempt+=1){
          const options=await ptcCloseOptions(context,intent);if(!ptcStillCurrent(request,generation))return changed;const result=await provider.close(options);
          if(!ptcStillCurrent(request,generation))return changed;
          if(result?.ok===true){ptcAccepted(request,intent,result);return result;}
          if(ptcAmbiguous(result)){ptcPublish(request,held);return {...result,recoverable:true};}
          const rivalClosed=await ptcClosedByRival(request,context,intent,result,generation);if(rivalClosed)return rivalClosed;
          // r101 hunt H4-01: the held close was refused because its private session is no longer active (it was ended and a new
          // one joined), and the re-read says the Showdown is still open, so that close never landed and never can. Once, it is
          // bound to the live session with the same final facts and sent, so TRY CLOSING AGAIN (and START) close without a reload.
          const rebound=attempt===0&&ptcCode(result)==="terminal_close_session_not_active"?await ptcRebindToLiveSession(context,intent):null;
          if(!ptcStillCurrent(request,generation))return changed;
          if(rebound){intent=rebound;held={...current,sessionId:intent.sessionId,intent:ptcClone(intent)};ptcPublish(request,{...held,automaticSaving:true});continue;}
          ptcPublish(request,{...held,message:result?.message||"Closing again did not work. Your final results are kept."});return result||{ok:false,code:"TERMINAL_CLOSE_FAILED"};
        }
      }catch(error){if(ptcAmbiguous(error)){ptcPublish(request,held);return {ok:false,code:error.code||"TERMINAL_CLOSE_RECOVERY_PENDING",message:error.message,recoverable:true};}if(ptcStillCurrent(request,generation))ptcPublish(request,held);ptcReport("Closing the Showdown failed again.",error);return {ok:false,code:error.code||"TERMINAL_CLOSE_FAILED",message:error.message};}
    })().finally(()=>{if(closePromise===run)closePromise=null;busy=false;ptcRender();if(wakePending){wakePending=false;ptcWake();}});closePromise=run;return run;
  }
  // BH-7: the one-shot wake below never asks again when an initialize left Connected Rivalry unattached and "unavailable".
  // Re-ask at most once per 30 s, one attempt at a time (flag cleared in finally), only while no request exists and the page is
  // visible. r52's unthrottled retry re-ran initialize on every wake; each initialize emits a rivalry state-change event that
  // wakes this module again, so it looped and stalled the season-3 publish. The 30 s clock starts before the attempt, so the
  // attempt's own state-change event cannot start another one; it is fire-and-forget and nothing else waits on it.
  function ptcRivalryRetryDue(api){
    if(rivalryRetryInFlight||root.document?.visibilityState==="hidden")return false;
    if(ptcShowdown()?.sharedJourney?.mode!=="shared"||!api||typeof api.initialize!=="function")return false;
    const s=api.getState?.();if(!s||s.initialized!==true||s.attached===true||s.status!=="unavailable"||s.busy===true)return false;
    return !rivalryRetryAt||Date.now()-rivalryRetryAt>=RIVALRY_RETRY_MS;
  }
  function ptcRetryUnavailableRivalry(api){
    if(!ptcRivalryRetryDue(api))return false;
    rivalryRetryAt=Date.now();rivalryRetryInFlight=true;
    void Promise.resolve().then(()=>{const s=api.getState?.();if(s&&s.attached!==true&&s.status==="unavailable"&&!ptcRequest())return api.initialize();return null;}).catch(()=>{}).finally(()=>{rivalryRetryInFlight=false;});
    return true;
  }
  // r84 trim: while a shared Showdown is open, the budget layer keeps one listener on the rivalry root and one on the Session
  // (see CareerModeFirestoreBudget.watchContext); a change to either wakes this module at once.
  let contextWatchKey="";
  function ptcContextWake(){ptcWake({type:"career-mode-shared-wait-context-change"});}
  // r100 B6 JOIN speed: the shared setup screen (League Roulette, Ball Game) asks for this watch on each of its checks, so the
  // listener is there as soon as this Showdown's rivalry binding is known instead of on the next 15 s wake: with the faster
  // JOIN, League Roulette now opens before that wake, and its checks read the rivalry and Session from the server until then.
  // Only the watch is attached here; no check runs and nothing loads.
  function ptcWatchEarly(){if(contextWatchKey||root.document?.visibilityState==="hidden")return false;let request=null;try{request=ptcRequest();}catch(_error){request=null;}if(!request)return false;ptcWatchContext(request);return Boolean(contextWatchKey);}
  function ptcWatchContext(request){
    const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchContext!=="function")return;
    // A verified CLOSED (or deleted) Showdown never changes again: no context watch for it, so a phone unlock on the Champion
    // screen restores nothing for it (red team r87 A-03). The watch stays while the close can still be finished.
    const ended=request?ptcCurrentState():null,settled=ended?.phase==="DELETED"||(ended?.phase==="CLOSED"&&ended.terminal===true&&ended.rivalryId===request?.rivalryId);
    const id=request&&!settled&&root.document?.visibilityState!=="hidden"?request.rivalryId:"";
    if(id===contextWatchKey&&!id)return;
    contextWatchKey=id;try{budget.watchContext(id||null,ptcContextWake);}catch(_error){}
  }
  function ptcWake(event){
    ptcWatchPair();
    if(event?.type==="career-mode-save-library-authority-invalidated")return ptcClear();
    const request=ptcRequest();
    ptcWatchContext(request);
    if(!request){
      ptcClear();
      // After a reload the durable rivalry binding is only known once Connected Rivalry initializes; its state-change event wakes this module again.
      const api=ptcRivalryApi();if(!rivalryWakeRequested&&ptcShowdown()?.sharedJourney?.mode==="shared"&&api&&typeof api.initialize==="function"&&api.getState?.()?.initialized!==true){rivalryWakeRequested=true;rivalryRetryAt=Date.now();void Promise.resolve().then(()=>api.initialize()).catch(()=>{});}
      else ptcRetryUnavailableRivalry(api);
      return;
    }
    if(stateContextKey&&stateContextKey!==request.key)ptcClear();
    if(root.document?.visibilityState==="hidden")return;if(busy){if(event?.type==="career-mode-shared-wait-context-change")wakePending=true;return;}
    // r75: while the close is pending (FINAL RESULT READY TO CLOSE and the pending/blocked states) the partner may close at
    // any moment, so this check reads the rivalry root fresh instead of from the budget layer's quiet reuse.
    // r84 trim: a healthy context listener on the rivalry root (ptcWatchContext) delivers the partner's close at once, so the
    // fresh reads below run only while it is not confirmed (no listener, hidden page, dropped connection).
    const rootPath=`rivalries/${request.rivalryId}`,watched=Boolean(root.CareerModeFirestoreBudget?.contextHealthy?.(rootPath));
    if(["READY","RECOVERY_PENDING","BLOCKED"].includes(ptcCurrentState()?.phase)){if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
    // r84: between seasons nothing else re-reads the rivalry now that Final Reconciliation no longer loops, so the 60 s quiet reuse
    // could hold a partner's END SHOWDOWN for up to 75 s. A timer wake (no event) reads the rivalry root fresh at most every 45 s:
    // one extra read per 3 min per device, and the idle phone goes Home within ~45 s.
    else if(!event&&Date.now()-pollFreshAt>=POLL_FRESH_MS){pollFreshAt=Date.now();if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
    void ptcRefresh();
  }
  function ptcInstall(){
    if(installed)return true;installed=true;
    // r75: an ordinary startup with no shared Showdown loads none of the close runtime (Remote Joining stays unloaded);
    // the first wake that finds a shared Showdown loads it through ptcRefreshNow.
    if(ptcShowdown()?.sharedJourney?.mode==="shared")void ptcBootstrap().then(()=>ptcWake()).catch(error=>ptcReport("Closing the Showdown is unavailable right now.",error));
    for(const event of ["career-mode-shared-wait-context-change","career-mode-shared-final-reconciliation-state-change","career-mode-connected-account-state-change","career-mode-connected-rivalry-state-change","career-mode-active-save-changed","career-mode-save-library-authority-invalidated","career-mode-showdown-state-change"]){root.addEventListener?.(event,ptcWake);}
    root.document?.addEventListener?.("visibilitychange",ptcWake);
    root.addEventListener?.("career-mode-permanent-pair-ended",event=>ptcNoteEnded(event?.detail?.closedRivalryId));
    if(typeof root.setInterval==="function")root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())ptcWake();},POLL_MS);
    if(typeof root.setTimeout==="function")root.setTimeout(ptcWake,0);
    return true;
  }

  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["terminal-close"]=()=>{stateGeneration+=1;state=null;stateContextKey="";heldRefreshFailure="";rivalryWakeRequested=false;};}catch(_error){}
  return Object.freeze({
    contractVersion:1,feature:"ssjr-production-shared-terminal-close",productionEnabled:true,runtimeRevision:"1.9.1-r18",pollIntervalMs:POLL_MS,
    requiresFinalReconciliation:true,requiresExactActiveSessionToClose:true,sameWitnessRetry:true,terminalReadAfterReload:true,terminalSessionResurrection:false,
    canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,
    install:ptcInstall,watchContextEarly:ptcWatchEarly,refresh:ptcRefresh,reportUnlessClosed:ptcReportUnlessClosed,close:ptcClose,retry:ptcRetry,getState:ptcCurrentState,isBusy:()=>busy,leaveEnded:ptcLeaveEnded
  });
});

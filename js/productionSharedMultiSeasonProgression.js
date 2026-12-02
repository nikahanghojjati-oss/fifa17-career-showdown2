(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeProductionSharedMultiSeasonProgression=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  const POLL_MS=15000;
  const ACTION_ID="sharedMultiSeasonContinueAction";
  const STATUS_ID="sharedMultiSeasonProgressionStatus";
  let installed=false,busy=false,provider=null,setupApi=null,historyApi=null,view=null,contextKey="",refreshPromise=null,exposedKey="",exposedSeason=0,dashboardObserver=null,wakePending=false,announcedKey="";
  let lastErrorCode="",lastErrorKey="",heldErrorKey="";

  function pmspFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
  function pmspShowdown(){try{return typeof currentShowdown!=="undefined"?currentShowdown:null;}catch(_error){return null;}}
  function pmspSharedMarker(){const showdown=pmspShowdown();return Boolean(showdown&&showdown.sharedJourney&&showdown.sharedJourney.mode==="shared");}
  function pmspField(id){return root.document&&root.document.getElementById(id);}
  function pmspEmpty(empty){["dashboardPositionOne","dashboardPositionTwo"].forEach(id=>{const node=pmspField(id);node?.toggleAttribute?.("data-sd-empty",empty);});}
  function pmspText(node,value){if(node&&node.textContent!==String(value??""))node.textContent=String(value??"");}
  function pmspHidden(node,hidden){if(node)node.classList.toggle("hidden",Boolean(hidden));}
  function pmspDisable(node,disabled){if(!node)return;node.disabled=Boolean(disabled);node.setAttribute("aria-disabled",disabled?"true":"false");}
  function pmspReport(context,error){const terminalClose=root.CareerModeProductionSharedTerminalClose;if(terminalClose&&typeof terminalClose.reportUnlessClosed==="function"){void terminalClose.reportUnlessClosed(context,error);return;}if(typeof root.reportApplicationError==="function")root.reportApplicationError(context,error);else root.console?.error?.(context,error);}
  function pmspLoadScript(key,path,ready){if(ready())return Promise.resolve(ready());if(typeof root.loadRuntimeScript!=="function")return Promise.reject(new Error("Release-owned runtime loader is unavailable."));return root.loadRuntimeScript(key,path,ready).then(()=>{const api=ready();if(!api)throw new Error(`${path} loaded without its expected API.`);return api;});}
  async function pmspEnsureDependencies(){
    if(typeof root.ensureGameplayModules==="function")await root.ensureGameplayModules();else if(typeof root.ensureGameplayRuntime==="function")await root.ensureGameplayRuntime();
    await pmspLoadScript("ssjr-production-setup","js/productionSharedShowdownSetup.js",()=>root.CareerModeProductionSharedShowdownSetup);
    await pmspLoadScript("ssjr-production-history-convergence","js/productionSharedHistoryConvergence.js",()=>root.CareerModeProductionSharedHistoryConvergence);
    await pmspLoadScript("ssjr-multi-season-protocol","js/sharedMultiSeasonProgression.js",()=>root.CareerModeSharedMultiSeasonProgression);
    await pmspLoadScript("ssjr-multi-season-provider","js/sparkSharedMultiSeasonProgression.js",()=>root.CareerModeSparkSharedMultiSeasonProgression);
    await pmspLoadScript("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime);
    setupApi=root.CareerModeProductionSharedShowdownSetup;historyApi=root.CareerModeProductionSharedHistoryConvergence;provider=root.CareerModeSparkSharedMultiSeasonProgression;
    if(!setupApi||typeof setupApi.refresh!=="function"||typeof setupApi.getState!=="function")pmspFail("MULTI_SEASON_SETUP_UNAVAILABLE");
    if(!historyApi||typeof historyApi.refresh!=="function"||typeof historyApi.getState!=="function")pmspFail("MULTI_SEASON_HISTORY_UNAVAILABLE");
    if(!provider||typeof provider.read!=="function")pmspFail("MULTI_SEASON_PROVIDER_UNAVAILABLE");
  }
  function pmspSetupState(){try{return (setupApi||root.CareerModeProductionSharedShowdownSetup)?.getState?.()||null;}catch(_error){return null;}}
  function pmspConfirmedSetupRivalry(s){return s&&s.ready===true&&s.setup&&s.setup.phase==="SHOWDOWN_CONFIRMED"&&s.setup.revision===6&&s.rivalryId?String(s.rivalryId):"";}
  function pmspRivalryId(){const showdown=pmspShowdown(),setup=pmspSetupState();return String(showdown?.sharedJourney?.rivalryId||pmspConfirmedSetupRivalry(setup)||"").trim();}
  function pmspContextKey(rivalryId){const showdown=pmspShowdown(),saveId=String(showdown?.id||showdown?.saveId||"").trim();return `${saveId||"shared"}|${rivalryId}|multi-season`;}
  // r80: the season cursor and the provider view belong to one save shell AND one rivalry. Keyed by the rivalry alone, a new
  // Showdown's shell (its marker has no rivalry id yet) read the rivalry of the Setup still held in memory: on the phone that
  // tapped END SHOWDOWN that is the ended Showdown's confirmed Setup (nothing refreshes it), so the new Showdown got the ended
  // one's cursor and view and read "Season 2 / 3" before its first season. A new shell now always starts at season 1.
  function pmspEnsureCursor(){
    if(!pmspSharedMarker())return null;
    const rivalryId=pmspRivalryId();if(!rivalryId)return null;
    const key=pmspContextKey(rivalryId);
    if(exposedKey!==key){exposedKey=key;exposedSeason=1;view=null;contextKey="";}
    if(!Number.isInteger(exposedSeason)||exposedSeason<1)exposedSeason=1;
    return exposedSeason;
  }
  // F1 (fault suite, reload after the season acknowledgement): CONTINUE TO SEASON N+1 only moves this page's cursor, so a reload
  // after the acknowledgement but before CONTINUE resumed straight into season N+1 and skipped season N's Shared History, its
  // CONTINUE and the Gazette. The page notes here the season its CONTINUE moved into; the entry's resume holds a season that
  // this phone accepted but never continued from on its results. Storage only, no read.
  function pmspContinuedKey(rivalryId){return `cms.seasonContinued.v1:${rivalryId}`;}
  function pmspContinuedInto(rivalryId){try{const n=Number(typeof root.readStorageValue==="function"?root.readStorageValue(pmspContinuedKey(rivalryId)):null);return Number.isInteger(n)&&n>=1&&n<=10?n:0;}catch(_error){return 0;}}
  function pmspMarkContinued(rivalryId,season){try{if(season>pmspContinuedInto(rivalryId)&&typeof root.writeStorageValue==="function")root.writeStorageValue(pmspContinuedKey(rivalryId),String(season));}catch(_error){}}
  // r87 upgrade (R4): a Showdown carried over from 1.9.10 has no note, because 1.9.10 never wrote one. Its phones tapped CONTINUE
  // there, and with no note they would be sent back to the last season's results after the 2.0.0 update. So the hold applies
  // only where this phone has a note. 2.0.0 notes season 1 the moment it sees a Showdown with no season accepted yet,
  // so every Showdown played on 2.0.0 keeps F1's hold exactly. Storage only, no read.
  // r101 hunt H1-02 (pre-launch, no 1.9.10 Showdowns left): a phone that first sees a Showdown in a later season (a swapped or
  // fresh browser) notes that live season, so the season it finishes there keeps F1's hold (its review, CONTINUE and Gazette
  // after a reload) like every other phone.
  // r101 Fable FC2-02: a note BEHIND the accepted count (into<accepted) means this manager played on elsewhere (a season is
  // accepted only once both managers acknowledged it, so this device missed at least one CONTINUE). It is moved to the live
  // season like a missing note, so a device opened once in an earlier season does not reopen on an old review and ask for a
  // CONTINUE the manager already made on his other device. F1's own hold (into===accepted: this device finished the season
  // and has not tapped CONTINUE) is untouched.
  function pmspNoteLiveSeason(rivalryId,accepted){if(accepted===0)pmspMarkContinued(rivalryId,1);else if(Number.isInteger(accepted)&&accepted>=1&&accepted<10&&pmspContinuedInto(rivalryId)<accepted)pmspMarkContinued(rivalryId,accepted+1);}
  // r100 H2-1: the last authoritative view this phone read, for Standings after an app reopen (js/seasonFinalV10.js shows it
  // only after one read proves no later season was accepted). One key: the newest Showdown's view replaces the one before, and
  // a copy naming another Showdown is never used. Written only when the view changes (not on every 15 s poll). Storage only, no read.
  const PMSP_STANDINGS_KEY="cms.liveStandings.v1";
  let pmspKeptKey="";
  function pmspKeepForStandings(rivalryId,result){try{const key=`${rivalryId}|${result.phase}|${result.state.acceptedSeasons}|${result.state.acceptedRevisionKey||""}|${result.state.terminal===true}`;if(key===pmspKeptKey||typeof root.writeStorageValue!=="function")return;if(root.writeStorageValue(PMSP_STANDINGS_KEY,JSON.stringify({schemaVersion:1,rivalryId,view:result}),true)!==false)pmspKeptKey=key;}catch(_error){}}
  function pmspHoldsForReview(rivalryId,accepted,total,terminal){const into=pmspContinuedInto(rivalryId);return terminal!==true&&Number.isInteger(accepted)&&accepted>=1&&accepted<total&&into>=1&&into<accepted+1;}
  function pmspFallbackSeason(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=10?n:null;}
  function pmspResolveSeason(fallback=null){
    const local=pmspFallbackSeason(fallback??pmspShowdown()?.currentRound);if(!pmspSharedMarker())return local;
    const rivalryId=pmspRivalryId();pmspEnsureCursor();const authoritative=Boolean(view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);
    return authoritative?(pmspEnsureCursor()||local):local;
  }
  // r87 (lane C C-08): true while a live Showdown's season is unknown on this page. A shared Showdown's local save stays at
  // currentRound 1 (its seasons live in the shared modules), so a browser that had not entered the game read "SEASON 1 / 3"
  // during season 3. While the pair is active and this page has no authoritative view of that rivalry, js/menuExperience.js
  // reads "3-Season Showdown" instead of a season. A code still waiting to be joined (pending-pair) is season 1 for certain,
  // and so is a game screen: a page only reaches one by playing this Showdown from its START or by resuming from authority.
  const PMSP_GAME_SCREENS=new Set(["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge","seasonEntry","seasonSummary"]);
  function pmspSeasonUnknown(){if(!pmspSharedMarker())return false;const pair=root.CareerModePersistentNikDanielPair?.getState?.();if(!pair||pair.connectionState!=="active")return false;
    const screen=typeof root.getActiveScreenName==="function"?root.getActiveScreenName():null;if(PMSP_GAME_SCREENS.has(screen))return false;const rivalryId=pmspRivalryId();return !(rivalryId&&view&&view.ok===true&&view.authoritative===true&&view.state&&String(view.rivalryId||"")===rivalryId);}
  function pmspRequest(){
    const rivalryId=pmspRivalryId();
    if(!pmspSharedMarker()||!rivalryId)return null;pmspEnsureCursor();return Object.freeze({rivalryId,key:pmspContextKey(rivalryId)});
  }
  function pmspContextMatches(request){const current=pmspRequest();return Boolean(request&&current&&request.key===current.key);}
  async function pmspProviderOptions(request){
    if(!request||!pmspContextMatches(request))pmspFail("MULTI_SEASON_CONTEXT_STALE");
    const setup=pmspSetupState();if(!setup||setup.ready!==true||!setup.setup||setup.setup.phase!=="SHOWDOWN_CONFIRMED"||setup.setup.revision!==6||!setup.rivalryId||!setup.sessionId||!setup.deviceId||!setup.accountId||!setup.managerRole)pmspFail("MULTI_SEASON_SETUP_NOT_CONFIRMED");
    if(String(setup.rivalryId)!==request.rivalryId)pmspFail("MULTI_SEASON_RIVALRY_MISMATCH");
    const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await root.CareerModeProductionFirebaseRuntime.ensureAccountServices());
    if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pmspFail("MULTI_SEASON_PROVIDER_UNAVAILABLE","The online service is unavailable.");
    if(services.auth.currentUser.uid!==setup.accountId)pmspFail("MULTI_SEASON_AUTHORITY_MISMATCH");
    return Object.freeze({user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:setup.rivalryId,sessionId:setup.sessionId,deviceId:setup.deviceId,nowEpochMs:Date.now()});
  }
  function pmspResult(result){if(result&&result.ok===true&&result.authoritative===true&&result.state)return result;const error=new Error("Shared Multi Season progression could not be verified.");error.code=result?.code||"MULTI_SEASON_PROVIDER_FAILED";throw error;}
  function pmspManagerName(role){const value=pmspShowdown()?.managers?.[role];return String(value||(role==="playerOne"?"Manager 1":"Manager 2"));}
  function pmspLeagueName(id){try{const league=typeof root.getLeagueById==="function"?root.getLeagueById(id):null;if(league?.name)return league.name;}catch(_error){}return String(id||"League").replaceAll("_"," ").replaceAll("-"," ").replace(/\b\w/g,char=>char.toUpperCase());}
  function pmspDashboardProjection(){
    const state=view?.state,dashboard=view?.dashboard;if(!state||!dashboard||!Number.isInteger(dashboard.acceptedSeasons)||dashboard.acceptedSeasons!==state.acceptedSeasons||!dashboard.managerTotals)return null;
    const p1=Number(dashboard.managerTotals.playerOne),p2=Number(dashboard.managerTotals.playerTwo);if(!Number.isInteger(p1)||p1<0||!Number.isInteger(p2)||p2<0)return null;
    if(dashboard.acceptedSeasons===0&&dashboard.lastSeason!==null)return null;
    if(dashboard.acceptedSeasons>0&&Number(dashboard.lastSeason?.seasonNumber)!==dashboard.acceptedSeasons)return null;
    return dashboard;
  }
  // r89 Sacked: the final season is the sacked one when a manager was sacked (state.sackedSeason), else the planned length.
  function pmspFinalSeason(state){return Number.isInteger(state?.sackedSeason)?state.sackedSeason:Number(state?.totalSeasons);}
  function pmspSackedNames(){const last=view?.projection?.seasonHistory?.[view.projection.seasonHistory.length-1];return ["playerOne","playerTwo"].filter(role=>last?.[role]?.sacked===true).map(role=>pmspManagerName(role).toUpperCase());}
  function pmspDecorateDashboard(){
    if(!pmspSharedMarker()||!pmspEnsureCursor()||!view?.authoritative||!view?.state)return false;
    const setup=pmspSetupState()?.setup,dashboard=pmspDashboardProjection(),state=view.state,screen=pmspField("dashboard");if(!setup||setup.phase!=="SHOWDOWN_CONFIRMED"||!dashboard||!screen)return false;
    const total=Number(state.totalSeasons),accepted=Number(state.acceptedSeasons),cursor=pmspEnsureCursor(),n1=pmspManagerName("playerOne"),n2=pmspManagerName("playerTwo"),p1=dashboard.managerTotals.playerOne,p2=dashboard.managerTotals.playerTwo;
    screen.dataset.sharedDashboardAuthority="true";
    pmspText(pmspField("dashboardShowdownName"),pmspShowdown()?.name||"Showdown");
    pmspText(pmspField("dashboardLeague"),pmspLeagueName(setup.leagueId));
    const sackedEnd=state.terminal&&Number.isInteger(state.sackedSeason)&&state.sackedSeason<total;
    pmspText(pmspField("dashboardRound"),state.terminal?(sackedEnd?`Ended after season ${state.sackedSeason} of ${total}`:Number(total)===1?"Season complete":`All ${total} seasons complete`):`Season ${cursor} of ${total}`);
    pmspText(pmspField("seasonIndicator"),state.terminal?"Showdown Complete":`Season ${cursor} / ${total}`);
    pmspText(pmspField("dashboardStatus"),state.terminal?"SHOWDOWN COMPLETE":`${accepted} OF ${total} SEASONS PLAYED`);
    pmspText(pmspField("dashboardManagerOne"),n1);pmspText(pmspField("dashboardManagerTwo"),n2);
    pmspText(pmspField("dashboardClubOne"),setup.clubs?.playerOne||"Club");pmspText(pmspField("dashboardClubTwo"),setup.clubs?.playerTwo||"Club");
    try{if(typeof root.applyClubIdentity==="function"){root.applyClubIdentity(pmspField("dashboardClubOne"),setup.clubs?.playerOne);root.applyClubIdentity(pmspField("dashboardClubTwo"),setup.clubs?.playerTwo);}}catch(_error){}
    pmspText(pmspField("dashboardScoreOne"),p1);pmspText(pmspField("dashboardScoreTwo"),p2);
    const series=pmspField("dashboardSeriesStatus");if(series){series.classList.remove("series-lead-one","series-lead-two");const lead=p1===p2?"LEVEL":p1>p2?`${n1.toUpperCase()} +${p1-p2}`:`${n2.toUpperCase()} +${p2-p1}`;pmspText(series,lead);if(p1>p2)series.classList.add("series-lead-one");else if(p2>p1)series.classList.add("series-lead-two");}
    const summary=pmspField("dashboardLastSeasonSummary"),last=dashboard.lastSeason;
    if(last&&accepted>0){
      const winner=last.winner==="draw"?"DRAW":`${pmspManagerName(last.winner).toUpperCase()} WON`;
      pmspText(pmspField("dashboardLastSeasonLabel"),accepted===1?"LAST SEASON":`AFTER ${accepted} SEASONS`);
      pmspText(pmspField("dashboardLastSeasonResult"),`Season ${last.seasonNumber} · ${n1} ${last.playerOne.score} - ${n2} ${last.playerTwo.score} · ${winner}`);
      pmspText(pmspField("dashboardPositionOne"),`Last league finish: ${last.playerOne.leaguePosition}`);
      pmspText(pmspField("dashboardPositionTwo"),`Last league finish: ${last.playerTwo.leaguePosition}`);pmspEmpty(false);
      pmspHidden(summary,false);
    }else{
      pmspText(pmspField("dashboardPositionOne"),"No season completed");pmspText(pmspField("dashboardPositionTwo"),"No season completed");pmspEmpty(true);pmspText(pmspField("dashboardLastSeasonResult"),"—");pmspHidden(summary,true);
    }
    return true;
  }
  function pmspObserveDashboard(){
    if(dashboardObserver||!root.MutationObserver)return;const dashboard=pmspField("dashboard");if(!dashboard)return;
    dashboardObserver=new root.MutationObserver(()=>{if(!dashboard.classList.contains("hidden"))pmspDecorateDashboard();});dashboardObserver.observe(dashboard,{attributes:true,attributeFilter:["class"]});
    // r87 C-08: Home leaves the header on "3-Season Showdown" when this page has not read the season. Entering a game screen
    // (nothing else rewrites the header there before the dashboard) names the season again: this page is playing it.
    const games=new root.MutationObserver(pmspNameSeason);for(const id of PMSP_GAME_SCREENS){const el=pmspField(id);if(el)games.observe(el,{attributes:true,attributeFilter:["class"]});}pmspNameSeason();
  }
  function pmspNameSeason(){
    const chip=pmspField("seasonIndicator"),showdown=pmspShowdown();if(!chip||!showdown||!/-Season Showdown$/.test(chip.textContent||""))return false;
    if(![...PMSP_GAME_SCREENS].some(id=>{const el=pmspField(id);return el&&!el.classList.contains("hidden");}))return false;
    chip.textContent=`Season ${pmspResolveSeason()} / ${Number(showdown.totalRounds)||1}`;return true;
  }
  function pmspScreenVisible(){const screen=pmspField("seasonEntry"),review=pmspField("seasonReviewPanel");return Boolean(screen&&!screen.classList.contains("hidden")&&review&&!review.classList.contains("hidden"));}
  function pmspHistoryWitnessed(){
    if(!pmspScreenVisible())return false;const season=pmspEnsureCursor(),history=historyApi?.getState?.(),panel=pmspField("sharedHistoryConvergencePanel");
    return Boolean(season&&history&&history.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&Number(history.throughSeason)===season&&history.projection?.acceptedSeasons===season&&panel&&!panel.classList.contains("hidden"));
  }
  function pmspCanContinue(){
    const season=pmspEnsureCursor(),state=view?.state;if(!season||!state||state.terminal||!pmspHistoryWitnessed())return false;
    return Number.isInteger(state.acceptedSeasons)&&state.acceptedSeasons>=season&&season<pmspFinalSeason(state);
  }
  function pmspTerminalWitnessed(){const season=pmspEnsureCursor(),state=view?.state;return Boolean(season&&state?.terminal===true&&state.acceptedSeasons===pmspFinalSeason(state)&&season===pmspFinalSeason(state)&&pmspHistoryWitnessed());}
  function pmspEnsureUi(){
    const review=pmspField("seasonReviewPanel"),actions=review?.querySelector?.(".seasonReviewActions");if(!review||!actions)return null;
    // r80: the status line belongs to CONTINUE, so it sits inside the action row, first: on phones and at 1920x1080 that row
    // is the docked band, and a line just above the band was under it wherever the page scrolled. Moved only once.
    let status=pmspField(STATUS_ID);if(!status){status=root.document.createElement("p");status.id=STATUS_ID;status.className="seasonReviewWarning sharedMultiSeasonProgressionStatus hidden";}
    let action=pmspField(ACTION_ID);if(!action){action=root.document.createElement("button");action.id=ACTION_ID;action.className="menuButton hidden";action.type="button";actions.prepend(action);}
    if(status.parentNode!==actions)actions.prepend(status);
    return {status,action};
  }
  // F1: this phone reached its final season's results (or saw every season accepted), so the Champion screen is due here. A
  // reload, a closed tab or a cold start at the close opens it again (js/productionSharedJourneyEntry.js championAfterClose)
  // until the player leaves it. Storage only, written once.
  const PMSP_CHAMPION_KEY="cms.championPending.v1";
  function pmspMarkChampionDue(rivalryId){try{if(rivalryId&&typeof root.writeStorageValue==="function"&&root.readStorageValue?.(PMSP_CHAMPION_KEY)!==rivalryId)root.writeStorageValue(PMSP_CHAMPION_KEY,rivalryId);}catch(_error){}}
  function pmspRender(){
    {const season=pmspEnsureCursor(),state=view?.state,rivalryId=pmspRivalryId();if(season&&state&&rivalryId&&String(view.rivalryId||"")===rivalryId&&season===pmspFinalSeason(state)&&pmspScreenVisible())pmspMarkChampionDue(rivalryId);}
    const ui=pmspEnsureUi();if(!ui)return false;const season=pmspEnsureCursor(),state=view?.state,visible=Boolean(pmspSharedMarker()&&season&&state&&pmspScreenVisible()&&Number.isInteger(state.acceptedSeasons)&&state.acceptedSeasons>=season);
    pmspHidden(ui.status,!visible);pmspHidden(ui.action,!visible);if(!visible)return false;
    if(pmspTerminalWitnessed()&&Number.isInteger(state.sackedSeason)){
      const names=pmspSackedNames();pmspText(ui.status,`SEASON ${state.sackedSeason} PLAYED · ${names.length?names.join(" AND "):"A MANAGER"} SACKED · FINAL RESULT NEXT`);pmspText(ui.action,"SHOWDOWN OVER ✓");pmspDisable(ui.action,true);return true;
    }
    if(pmspTerminalWitnessed()){
      pmspText(ui.status,Number(state.totalSeasons)===1?"SEASON PLAYED · FINAL RESULT NEXT":`ALL ${state.totalSeasons} SEASONS PLAYED · FINAL RESULT NEXT`);pmspText(ui.action,"ALL SEASONS PLAYED ✓");pmspDisable(ui.action,true);return true;
    }
    if(pmspHistoryWitnessed()){
      const next=season+1;pmspText(ui.status,`SEASON ${season} SAVED · CONTINUE TO SEASON ${next}`);pmspText(ui.action,`CONTINUE TO SEASON ${next}`);pmspDisable(ui.action,!pmspCanContinue());return true;
    }
    // Job 33 (R8): the Shared Season Commit status already says SEASON CONFIRMED BY BOTH MANAGERS; do not repeat it.
    const commitStatus=pmspField("sharedSeasonCommitStatus"),duplicate=Boolean(commitStatus&&!commitStatus.classList.contains("hidden")&&commitStatus.textContent==="SEASON CONFIRMED BY BOTH MANAGERS");pmspHidden(ui.status,duplicate);
    pmspText(ui.status,`SEASON ${season} LOCKED · REVIEW IT BEFORE MOVING ON`);pmspText(ui.action,"WAITING FOR SEASON REVIEW");pmspDisable(ui.action,true);return true;
  }
  async function pmspRefreshNow(request=pmspRequest()){
    if(!request||!pmspSharedMarker())return null;await pmspEnsureDependencies();if(!pmspContextMatches(request))return null;
    await setupApi.refresh();if(!pmspContextMatches(request))return null;
    const result=pmspResult(await provider.read(await pmspProviderOptions(request)));if(!pmspContextMatches(request))return null;
    if(result.runtimeRevision!=="1.9.1-r13"||String(result.rivalryId)!==request.rivalryId||!["SEASON_READY","SHOWDOWN_COMPLETE"].includes(result.phase)||result.state.runtimeRevision!=="1.9.1-r13"||result.state.rivalryId!==request.rivalryId)pmspFail("MULTI_SEASON_PROJECTION_INVALID");
    view=result;contextKey=request.key;pmspNoteLiveSeason(request.rivalryId,Number(result.state.acceptedSeasons));pmspKeepForStandings(request.rivalryId,result);const cursor=pmspEnsureCursor();if(cursor>result.state.acceptedSeasons+1)pmspFail("MULTI_SEASON_CURSOR_AHEAD_OF_AUTHORITY");pmspRender();pmspDecorateDashboard();pmspAnnounce(request);return view;
  }
  // r75: once the accepted count or terminal state changes, ask Local Reconciliation to run its automatic final check now. It
  // used to learn about the last accepted season only from unrelated repeated events, which stopped once those cascades
  // were cut, so Final Winner waited for the next 15 s poll. Called once per change, never for an unchanged refresh.
  function pmspAnnounce(request){
    const state=view?.state;if(!state)return;
    const key=`${request.key}|${view.phase}|${state.acceptedSeasons}|${state.totalSeasons}|${state.terminal===true}`;
    if(key===announcedKey)return;announcedKey=key;
    if(state.terminal===true)pmspMarkChampionDue(request.rivalryId);
    const local=root.CareerModeProductionSharedLocalReconciliation;
    if(state.terminal===true&&local&&typeof local.autoCheck==="function"&&typeof root.setTimeout==="function")root.setTimeout(()=>{try{void local.autoCheck();}catch(_error){}},0);
  }
  function pmspRefresh(){const request=pmspRequest();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;contextKey=request.key;busy=true;const current=pmspRefreshNow(request).then(value=>{if(pmspContextMatches(request)){lastErrorCode="";lastErrorKey="";heldErrorKey="";}return value;},error=>{const code=String(error?.code||"MULTI_SEASON_REFRESH_FAILED").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);if(!pmspContextMatches(request))return null;const key=`${request.key}|${code}`;lastErrorCode=code;if(key!==lastErrorKey&&key!==heldErrorKey){heldErrorKey=key;return null;}heldErrorKey="";if(key!==lastErrorKey)pmspReport("Could not refresh season progress",error);lastErrorCode=code;lastErrorKey=key;return null;}).finally(()=>{busy=false;if(refreshPromise===current)refreshPromise=null;pmspRender();if(wakePending){wakePending=false;root.setTimeout?.(pmspWake,0);}});refreshPromise=current;return current;}
  async function pmspAdvance(){
    if(busy&&refreshPromise){try{await refreshPromise;}catch(_error){}}
    if(busy||!pmspCanContinue())return false;const request=pmspRequest();if(!request)return false;const state=view.state,season=pmspEnsureCursor();
    if(season>=pmspFinalSeason(state))return false;exposedSeason=season+1;pmspMarkContinued(request.rivalryId,exposedSeason);pmspRender();
    try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:season,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons}}));}catch(_error){}
    if(typeof root.navigateTo==="function")await root.navigateTo("dashboard",{addToHistory:false});pmspDecorateDashboard();
    // Job 33 (R2): go straight on to the new season's Shared Transfer Challenge (the same open() the dashboard button runs).
    // Opening is a read plus navigation; Daniel still taps START SHARED 15-MINUTE WINDOW. On failure the dashboard button stays.
    try{const transfer=root.CareerModeProductionSharedTransferChallenge;if(transfer&&typeof transfer.open==="function"){if(typeof transfer.install==="function")transfer.install();await transfer.open();}}catch(_error){}
    return true;
  }
  // Job 19: a fresh runtime starts its page-memory cursor at season 1. After the exact ACTIVE session is
  // re-established, the entry resumes at the provider-authoritative active season (acceptedSeasons+1, or the
  // final season once all are accepted). The cursor only moves forward and never past provider authority.
  // F1: options.holdForReview resumes at the last accepted season instead when this phone never tapped its CONTINUE (see
  // pmspContinuedInto); the entry then opens that season's results, or calls releaseHeldSeason when it cannot.
  let heldSeason=null;
  async function pmspResumeFromAuthority(options={}){
    if(!pmspSharedMarker())return null;
    let result=await pmspRefresh();if(!result)result=await pmspRefresh();
    const request=pmspRequest(),state=view?.state;
    if(!result||!request||!view||view.authoritative!==true||!state||String(view.rivalryId||"")!==request.rivalryId)return null;
    const total=Number(state.totalSeasons),accepted=Number(state.acceptedSeasons);
    const held=options?.holdForReview===true&&pmspHoldsForReview(request.rivalryId,accepted,total,state.terminal);
    const target=state.terminal===true?pmspFinalSeason(state):held?accepted:accepted+1;
    heldSeason=held?Object.freeze({key:request.key,rivalryId:request.rivalryId,season:accepted}):null;
    if(!Number.isInteger(total)||!Number.isInteger(accepted)||accepted<0||!Number.isInteger(target)||target<1||target>total)return null;
    const previous=pmspEnsureCursor();
    if(target>previous){
      exposedSeason=target;
      try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:accepted,resumed:true}}));}catch(_error){}
    }
    pmspRender();pmspDecorateDashboard();
    return Object.freeze({rivalryId:request.rivalryId,season:exposedSeason,acceptedSeasons:accepted,totalSeasons:total,terminal:state.terminal===true,heldForReview:held&&exposedSeason===accepted});
  }
  // F1: the held season's results could not be opened: move on to the active season exactly as an unheld resume does.
  function pmspReleaseHeldSeason(){
    const held=heldSeason;heldSeason=null;const request=pmspRequest(),state=view?.state;
    if(!held||!request||request.key!==held.key||!state||state.terminal===true)return false;
    const previous=pmspEnsureCursor(),target=held.season+1;if(previous!==held.season||target>Number(state.totalSeasons)||Number(state.acceptedSeasons)<held.season)return false;
    exposedSeason=target;
    try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-season-cursor-change",{detail:{rivalryId:request.rivalryId,previousSeason:previous,activeSeason:exposedSeason,acceptedSeasons:state.acceptedSeasons,resumed:true}}));}catch(_error){}
    pmspRender();pmspDecorateDashboard();return true;
  }
  function pmspCapture(event){const target=event.target&&event.target.closest&&event.target.closest("button");if(!target||target.id!==ACTION_ID||!pmspSharedMarker())return;event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();if(target.disabled)return;void pmspAdvance();}
  // r75: a wake that arrives while a refresh is running (Shared History converging, setup changing) runs once more right
  // after it instead of being dropped until the 15 s poll; the final season reached Final Winner up to 10 s late without it.
  // r100 read cut (B4): the 15 s checks (this one, Final Reconciliation's and Terminal Close's, which both ask Final, which
  // asks this module) re-read this season's commit (1 document + 1 Rules lookup per phone) on every screen, ~100 billed
  // reads a season. A season already known to be terminal is always due. The accepted count only moves when both managers commit and acknowledge a season,
  // on the Season Results and Review screens, and that move also arrives as an event (wait context, history convergence,
  // setup, visibility), which still wakes a read at once. So while this page already holds the season for this context and
  // shows only a setup, Career Start, season-start (dashboard: Chamber Men, Prime Pack, Russian Roulette, squads) or Transfer
  // War screen, the timed check stands down; on Season Results / Review, the summary and every other screen it runs as before.
  const PMSP_QUIET_SCREENS=["createShowdown","leagueWheelScreen","clubWheelScreen","dashboard","transferChallenge"],PMSP_DUE_SCREENS=["seasonEntry","seasonSummary"];
  function pmspShown(id){const el=pmspField(id);return Boolean(el&&!el.classList.contains("hidden"));}
  function pmspPollDue(){
    const request=pmspRequest();if(!request)return false;
    if(!view?.state||contextKey!==request.key||String(view.rivalryId||"")!==request.rivalryId)return true;
    if(view.state.terminal===true)return true;
    if(PMSP_DUE_SCREENS.some(pmspShown))return true;
    return !PMSP_QUIET_SCREENS.some(pmspShown);
  }
  function pmspWake(){if(busy){wakePending=true;return;}if(!pmspSharedMarker()||root.document?.visibilityState==="hidden")return;void pmspRefresh();}
  // Phoenix B2 (r100, Ironman twotabs terminal-close): Terminal Close (with Final Reconciliation) draws the Showdown Champion
  // screen on its own reads, so a tab that opened through CONTINUE while the last acknowledgement was landing could show the
  // Champion screen while this module still held the season read just before it (season 3 / 3, not terminal), with no event
  // or timed check left to read it again (the timer stands down while the commit listener is healthy). The closed Showdown
  // now wakes one read here, only while the season held for this Showdown is not yet terminal (so at most once per tab).
  function pmspTerminalWake(event){const detail=event&&event.detail;if(!detail||detail.terminal!==true)return;const request=pmspRequest();if(!request||String(detail.rivalryId||"")!==request.rivalryId)return;if(view?.state?.terminal===true&&String(view.rivalryId||"")===request.rivalryId&&contextKey===request.key)return;pmspWake();}
  function pmspInstall(){if(installed)return true;installed=true;if(root.document)root.document.addEventListener("click",pmspCapture,true);pmspObserveDashboard();for(const event of ["career-mode-shared-wait-context-change","career-mode-shared-history-convergence-state-change","career-mode-shared-setup-state-change","career-mode-connected-account-state-change","career-mode-app-check-state-change"]){root.addEventListener?.(event,pmspWake);}root.document?.addEventListener?.("visibilitychange",pmspWake);root.addEventListener?.("career-mode-shared-terminal-close-state-change",pmspTerminalWake);if(typeof root.setInterval==="function")root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.()&&pmspPollDue())pmspWake();},POLL_MS);if(typeof root.setTimeout==="function")root.setTimeout(pmspWake,0);return true;}

  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["multi-season"]=()=>{view=null;contextKey="";exposedKey="";exposedSeason=0;announcedKey="";lastErrorCode="";lastErrorKey="";heldErrorKey="";heldSeason=null;};}catch(_error){}
  return Object.freeze({quietNow:()=>{try{return !pmspPollDue();}catch(_error){return false;}},upgradeHold:Object.freeze({note:pmspNoteLiveSeason,holds:pmspHoldsForReview,continuedInto:pmspContinuedInto,markContinued:pmspMarkContinued}),lastError:()=>lastErrorCode,contractVersion:1,feature:"ssjr-production-shared-multi-season-progression",productionEnabled:true,runtimeRevision:"1.9.1-r13",supportedLengths:Object.freeze([1,3,5,10]),requiresHistoryConvergence:true,requiresVisibleHistoryWitnessBeforeAdvance:true,exactOnceLocalCursor:true,replaysAcceptedSeasonsFromOneOnFreshRuntime:true,resumesAuthoritativeSeasonAfterFreshSession:true,fixedClubs:true,continueOpensNextTransferChallenge:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,pollIntervalMs:POLL_MS,install:pmspInstall,refresh:pmspRefresh,getState:()=>view,resolveSeason:pmspResolveSeason,seasonUnknown:pmspSeasonUnknown,nameSeason:pmspNameSeason,decorateDashboard:pmspDecorateDashboard,canContinue:pmspCanContinue,continueToNextSeason:pmspAdvance,resumeFromAuthority:pmspResumeFromAuthority,releaseHeldSeason:pmspReleaseHeldSeason,isActive:pmspSharedMarker});
});

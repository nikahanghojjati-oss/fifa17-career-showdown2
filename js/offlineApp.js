const OFFLINE_APP_REVISION=(()=>{
    const meta=document.querySelector('meta[name="app-asset-revision"]');
    return meta?.content?.trim()||"1.4.0-r1";
})();
const OFFLINE_MESSAGE_TIMEOUT_MS=4500;
const SAFE_UPDATE_SCREENS=new Set(["mainMenu","dashboard"]);
let offlineRegistration=null;
let deferredInstallPrompt=window.__cmsDeferredInstallPrompt||null;
let activationRequested=false;
let lastActivationMessage="";
let controllerReloaded=false;
// r101 hunt H3-01/H3-02: the worker that served this page. A new worker taking it over (controllerchange) means this page runs
// old files under the new build's worker, which pre-launch forbids (one version per device): it reloads at once when this page
// asked for the update, else at its next safe moment on Home (the auto-update's own test). A first install (no worker at start,
// the page came from the network) is taken over by the worker of this same build, so only a later change reloads it.
let pageHadController=Boolean(navigator.serviceWorker?.controller);
let controllerReloadTimer=null;
let installPromptCaptured=Boolean(deferredInstallPrompt);
let installedStandalone=false;
let offlineReady=false;
let offlineRecoveryReady=false;
let lastCacheStatus=null;
let verifiedConnectivity=navigator.onLine===false?"offline":"online";
let connectivityVerified=navigator.onLine===false;
let connectivityProbeGeneration=0;

function isStandaloneDisplay(){
    return Boolean(
        (typeof matchMedia==="function"&&matchMedia("(display-mode: standalone)").matches)
        || navigator.standalone===true
    );
}

function isServiceWorkerSupported(){ return "serviceWorker" in navigator; }
function isOffline(){ return verifiedConnectivity==="offline"; }
function getActiveApplicationScreen(){
    return typeof window.getActiveScreenName==="function"
        ? window.getActiveScreenName()
        : document.querySelector(".screen:not(.hidden)")?.id||"";
}

function getUpdateBoundaryStatus(){
    const screen=getActiveApplicationScreen();
    const recoveryBusy=Boolean(document.querySelector('[data-transaction-busy="true"],[data-critical-recovery="true"]'));
    const uiBusy=Boolean(document.querySelector('[aria-busy="true"]:not(#loadingScreen)'));
    return{
        safe:SAFE_UPDATE_SCREENS.has(screen)&&!recoveryBusy&&!uiBusy,
        screen,
        recoveryBusy,
        uiBusy
    };
}

function getInstallGuidance(){
    const ua=navigator.userAgent||"";
    const isiOS=/iPad|iPhone|iPod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
    if(isiOS){
        return "In Safari, open Share and choose Add to Home Screen. Career Mode Showdown then opens like an app.";
    }
    if(/Android|CrOS/i.test(ua)){
        return "Use Install app from the browser address bar or menu when offered.";
    }
    return "Use your browser's Install app or Add to Home Screen command if it has one. Support and wording vary by browser.";
}

function getOfflineAppSettingsState(){
    installedStandalone=isStandaloneDisplay();
    const supported=isServiceWorkerSupported();
    const offline=isOffline();
    const waitingUpdate=Boolean(offlineRegistration?.waiting);
    const installPromptAvailable=Boolean(deferredInstallPrompt&&!offline);

    let installationLabel="Browser install";
    let installActionLabel="SHOW INSTALL INSTRUCTIONS";
    let installActionDisabled=false;
    if(installedStandalone){
        installationLabel="Installed";
        installActionLabel="INSTALLED ON THIS DEVICE";
        installActionDisabled=true;
    }else if(installPromptAvailable){
        installationLabel="Ready to install";
        installActionLabel="INSTALL OFFLINE APP";
    }else if(!supported){
        installationLabel="Install support varies";
    }else if(offline){
        installationLabel="Install from your browser menu";
    }

    let shellLabel="Preparing offline files";
    if(!supported){ shellLabel="Offline support unavailable"; }
    else if(offlineReady&&offlineRecoveryReady){ shellLabel="Recovery files ready"; }
    else if(offlineReady){ shellLabel="Offline files ready"; }

    return{
        supported,
        standalone:installedStandalone,
        connectivity:verifiedConnectivity,
        connectivityVerified,
        connectivityLabel:offline?"Offline":"Online",
        offlineReady:offlineReady&&connectivityVerified,
        offlineRecoveryReady,
        shellLabel,
        waitingUpdate,
        installPromptAvailable,
        installPromptCaptured,
        installationLabel,
        installActionLabel,
        installActionDisabled,
        updateActionLabel:waitingUpdate?"APPLY UPDATE":"UPDATE TO LATEST VERSION",
        updateActionDisabled:!supported||(offline&&!waitingUpdate),
        installGuidance:getInstallGuidance(),
        cacheStatus:lastCacheStatus
    };
}

function dispatchOfflineState(){
    window.dispatchEvent(new CustomEvent("career-mode-offline-state-change",{
        detail:getOfflineAppSettingsState()
    }));
}

function setMenuMediaOfflineState(offline){
    // r87: Home has no music strip; the soundtrack (Audius) needs a connection, so it pauses on going offline.
    if(!offline){ return; }
    try{ window.HomeSoundtrack?.pause?.(); }
    catch(error){ console.warn("[Career Mode Showdown] The soundtrack could not be paused while entering offline mode:",error); }
}

function renderConnectivity(){
    setMenuMediaOfflineState(isOffline());
    dispatchOfflineState();
}

function setConnectivityState(state,verified=true){
    verifiedConnectivity=state==="offline"?"offline":"online";
    connectivityVerified=Boolean(verified);
    renderConnectivity();
    return verifiedConnectivity;
}

function versionedLocalUrl(path){
    const url=new URL(path,location.href);
    url.searchParams.set("v",OFFLINE_APP_REVISION);
    return url.href;
}

function ensureOfflineStyles(){
    if(document.querySelector('link[data-offline-app-style]')){ return; }
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href=versionedLocalUrl("css/offline.css");
    link.dataset.offlineAppStyle=OFFLINE_APP_REVISION;
    link.addEventListener("error",()=>{
        console.warn("[Career Mode Showdown] Offline/installed presentation stylesheet could not be loaded.");
    },{once:true});
    document.head.appendChild(link);
}

function sendWorkerMessage(worker,type,payload={}){
    return new Promise((resolve,reject)=>{
        if(!worker){
            reject(new Error("No service worker is available for this request."));
            return;
        }
        const channel=new MessageChannel();
        const timeout=setTimeout(()=>{
            channel.port1.close();
            reject(new Error(`Service worker message timed out: ${type}`));
        },OFFLINE_MESSAGE_TIMEOUT_MS);
        channel.port1.onmessage=event=>{
            clearTimeout(timeout);
            channel.port1.close();
            resolve(event.data||{});
        };
        worker.postMessage({type,...payload},[channel.port2]);
    });
}

// Studio Z2: one slow or failed probe used to mark the game offline for the rest of the visit (nothing probed again
// until the browser fired "online", which never happens when the device never lost its connection), so the identity gate
// stayed on CONNECTION REQUIRED and TRY AGAIN re-read the same stale flag. Only the browser's own offline signal is final
// at once; a failed probe counts as offline only after a second failure in a row, and while offline the probe repeats.
const PROBE_RETRY_MS=3000,OFFLINE_RECHECK_MS=15000;
let probeFailures=0,probeRetryTimer=null;
function scheduleConnectivityProbe(delay){
    if(probeRetryTimer)clearTimeout(probeRetryTimer);
    probeRetryTimer=setTimeout(()=>{probeRetryTimer=null;if(document.visibilityState==="hidden"){scheduleConnectivityProbe(delay);return;}void verifyNetworkConnectivity();},delay);
}
async function verifyNetworkConnectivity(){
    const generation=++connectivityProbeGeneration;
    if(navigator.onLine===false){
        probeFailures=0;
        setConnectivityState("offline",true);
        return false;
    }
    const worker=navigator.serviceWorker?.controller||offlineRegistration?.active;
    if(!worker){
        connectivityVerified=false;
        renderConnectivity();
        return false;
    }
    let online=false,slow=false;
    try{
        const response=await sendWorkerMessage(worker,"CMS_PROBE_NETWORK");
        online=response?.type==="CMS_NETWORK_STATUS"&&response.online===true;
        slow=!online&&response?.error==="AbortError";
    }catch(error){ online=false; slow=true; }
    if(generation!==connectivityProbeGeneration)return online;
    if(online){
        probeFailures=0;
        if(probeRetryTimer){clearTimeout(probeRetryTimer);probeRetryTimer=null;}
        setConnectivityState("online",true);
        return true;
    }
    // r87 first load (harden-faults 7): a probe that only ran out of time (the worker's 1.8 s fetch, or this page's
    // 4.5 s message wait) is a slow network, not a lost one, and two of them showed CONNECTION REQUIRED on slow but
    // online phones. A timeout counts half: two real failures (or four timeouts in a row, about 15 s of no answer)
    // still mean offline, and the browser's own offline signal above is still final at once.
    probeFailures+=slow?0.5:1;
    if(probeFailures>=2)setConnectivityState("offline",true);
    scheduleConnectivityProbe(probeFailures>=2?OFFLINE_RECHECK_MS:PROBE_RETRY_MS);
    return false;
}

async function verifyOfflineReadiness(worker=offlineRegistration?.active||navigator.serviceWorker?.controller){
    if(!worker){
        offlineReady=false;
        offlineRecoveryReady=false;
        connectivityVerified=false;
        renderConnectivity();
        return false;
    }
    try{
        const response=await sendWorkerMessage(worker,"CMS_GET_CACHE_STATUS");
        lastCacheStatus=response;
        const currentReady=Boolean(response.current?.ok??response.ok);
        const previousReady=Boolean(response.previous?.ok);
        offlineReady=currentReady||previousReady;
        offlineRecoveryReady=!currentReady&&previousReady;
    }catch(error){
        offlineReady=false;
        offlineRecoveryReady=false;
        if(!isOffline()){
            console.warn("[Career Mode Showdown] Offline shell verification could not complete:",error);
        }
    }
    await verifyNetworkConnectivity();
    renderConnectivity();
    return offlineReady;
}

// Studio Z5: a downloaded update used to wait for an UPDATE tap in Settings, so phones and tablets kept running an old
// build (old Settings panels, old screens) for days. A ready update now applies by itself on Home, between games, once
// nothing is busy and no sign-in or connection step is open. One try per page; a refused activation keeps the old build.
const AUTO_UPDATE_DELAY_MS=1200;
let autoUpdateTried=false,autoUpdateTimer=null;
function autoUpdateSafe(){
    if(getActiveApplicationScreen()!=="mainMenu"||!getUpdateBoundaryStatus().safe)return false;
    if(document.getElementById("onlinePlayerIdentityOverlay"))return false;
    // Fable F3-08: Home is also where a phone waits for the partner's Season Results, Commit or Transfer step (the wait screens
    // include mainMenu). A reload then would drop the session, the wait listener and the read-budget copies (RECONNECT, 20-40
    // billed reads), so the update waits, re-checking every 15 s, until no shared wait or Reconnect is under way.
    const shared=[window.CareerModeProductionSharedSeasonResults,window.CareerModeProductionSharedSeasonCommit,window.CareerModeProductionSharedTransferChallenge];
    try{ if(shared.some(m=>typeof m?.isWaitingForRival==="function"&&m.isWaitingForRival()))return false; }catch(_error){ return false; }
    try{ if(window.CareerModeProductionSharedJourneyReconnect?.isBusy?.())return false; }catch(_error){ return false; }
    return ![...document.querySelectorAll('[id$="Overlay"]')].some(o=>!o.classList.contains("hidden")&&!o.hidden&&getComputedStyle(o).display!=="none");
}
function scheduleAutoApplyUpdate(){
    if(autoUpdateTried||autoUpdateTimer||!offlineRegistration?.waiting||!navigator.serviceWorker?.controller)return;
    autoUpdateTimer=setTimeout(async()=>{
        autoUpdateTimer=null;
        if(autoUpdateTried||!offlineRegistration?.waiting)return;
        if(document.visibilityState==="hidden"||!autoUpdateSafe()){setTimeout(scheduleAutoApplyUpdate,15000);return;}
        autoUpdateTried=true;
        window.showAppNotice?.("Updating Career Mode Showdown to the latest version…","info",6000);
        await activateWaitingUpdate({quiet:true});
    },AUTO_UPDATE_DELAY_MS);
}
function onWorkerControllerChange(){
    if(activationRequested&&!controllerReloaded){
        controllerReloaded=true;
        location.reload();
        return;
    }
    // H3-01: this page asked, but the worker's answer came after the 4.5 s wait (activationRequested was cleared) and it
    // activated anyway. H3-02: another tab of this browser applied the update. Either way this page is old: reload when safe.
    if(pageHadController&&!controllerReloaded)scheduleControllerReload(AUTO_UPDATE_DELAY_MS);
    pageHadController=true;
    void verifyOfflineReadiness(navigator.serviceWorker.controller);
}
// r101 Fable FC3-02: an old page waiting for its Home moment re-tests the moment its tab is shown again, not up to 15 s
// later, so a quick tap after switching back cannot carry the old page into the next step.
function onReloadTabShown(){
    if(document.visibilityState!=="visible"||!controllerReloadTimer||controllerReloaded)return;
    clearTimeout(controllerReloadTimer);controllerReloadTimer=null;
    scheduleControllerReload(0);
}
function scheduleControllerReload(delayMs){
    if(controllerReloadTimer||controllerReloaded)return;
    controllerReloadTimer=setTimeout(()=>{
        controllerReloadTimer=null;
        if(controllerReloaded)return;
        if(document.visibilityState==="hidden"||!autoUpdateSafe()){scheduleControllerReload(15000);return;}
        controllerReloaded=true;
        location.reload();
    },delayMs);
}
// r90 W8: the install holds only the essential shell; the later screens' offline pack downloads once the worker is active, at
// idle and a little after Home, two files at a time (service-worker.js CMS_FILL_OFFLINE_PACK). One ask per page.
const OFFLINE_PACK_DELAY_MS=8000;
let offlinePackAsked=false;
function scheduleOfflinePack(){
    if(offlinePackAsked)return; offlinePackAsked=true;
    const ask=()=>{ const worker=offlineRegistration?.active; if(!worker||isOffline()||typeof MessageChannel!=="function"){ offlinePackAsked=false; return; }
        const channel=new MessageChannel(); channel.port1.onmessage=()=>{ channel.port1.close(); void verifyOfflineReadiness(worker); };
        worker.postMessage({type:"CMS_FILL_OFFLINE_PACK"},[channel.port2]); };
    setTimeout(()=>typeof requestIdleCallback==="function"?requestIdleCallback(ask,{timeout:10000}):ask(),OFFLINE_PACK_DELAY_MS);
}
function markUpdateReady(){ dispatchOfflineState(); scheduleAutoApplyUpdate(); scheduleOfflinePack(); }

async function requestOfflineAppInstall(){
    installedStandalone=isStandaloneDisplay();
    if(installedStandalone){
        return{kind:"installed",message:"Career Mode Showdown is already installed on this device."};
    }
    if(deferredInstallPrompt&&!isOffline()){
        const prompt=deferredInstallPrompt;
        deferredInstallPrompt=null;
        dispatchOfflineState();
        try{
            await prompt.prompt();
            const choice=await prompt.userChoice;
            dispatchOfflineState();
            return{
                kind:choice?.outcome==="accepted"?"accepted":"dismissed",
                message:choice?.outcome==="accepted"
                    ? "Installation was accepted. Your browser will finish adding Career Mode Showdown."
                    : "Installation was not completed. You can try again from Settings when your browser offers it."
            };
        }catch(error){
            deferredInstallPrompt=prompt;
            dispatchOfflineState();
            window.reportApplicationError?.("The browser install prompt could not be opened",error);
            return{kind:"error",message:"The browser's install prompt would not open. Try the install option in your browser menu."};
        }
    }
    return{kind:"guidance",message:getInstallGuidance()};
}

function waitForUpdateInstallation(registration,timeoutMs=30000){
    const worker=registration?.installing;
    const failed=()=>new Error("The downloaded update could not be installed completely. Try Update to Latest Version again.");
    if(!worker){
        return Promise.resolve(registration?.waiting||null);
    }
    if(worker.state==="redundant"){
        return Promise.reject(failed());
    }
    if(worker.state==="installed"||worker.state==="activated"){
        return Promise.resolve(worker);
    }
    return new Promise((resolve,reject)=>{
        let settled=false;
        const cleanup=()=>{
            clearTimeout(timeout);
            worker.removeEventListener("statechange",onStateChange);
        };
        const finish=value=>{
            if(settled)return;
            settled=true;
            cleanup();
            resolve(value);
        };
        const fail=error=>{
            if(settled)return;
            settled=true;
            cleanup();
            reject(error);
        };
        const onStateChange=()=>{
            if(worker.state==="redundant"){
                fail(failed());
                return;
            }
            if(worker.state==="installed"||worker.state==="activated"){
                finish(worker);
            }
        };
        const timeout=setTimeout(()=>finish(worker),timeoutMs);
        worker.addEventListener("statechange",onStateChange);
    });
}

async function requestLatestOfflineUpdate(options={}){
    // Settings shows the result in its own status box (options.quiet), so it skips the Home toast.
    const notice=options?.quiet?()=>{}:(...args)=>window.showAppNotice?.(...args);
    if(!isServiceWorkerSupported()){
        const message="This browser does not support the update service.";
        notice(message,"error",6500);
        return{ok:false,kind:"unsupported",message};
    }
    if(isOffline()){
        const message="Go online to check for the latest version.";
        notice(message,"error",6500);
        return{ok:false,kind:"offline",message};
    }

    try{
        let registration=offlineRegistration||await navigator.serviceWorker.getRegistration("./");
        if(!registration){
            registration=await registerOfflineApplication();
        }
        if(!registration){
            throw new Error("The application update service could not be prepared.");
        }

        offlineRegistration=registration;
        if(registration.waiting){
            const applied=await activateWaitingUpdate(options);
            return{
                ok:Boolean(applied),
                kind:applied?"activated":"ready",
                message:applied?"Updating now. The app reloads into the new version in a moment.":(lastActivationMessage||"A verified update is ready to apply.")
            };
        }

        notice("Checking for the latest Career Mode Showdown version…","info",3500);
        await registration.update();
        await waitForUpdateInstallation(registration);
        markUpdateReady();

        if(registration.waiting){
            const applied=await activateWaitingUpdate(options);
            return{
                ok:Boolean(applied),
                kind:applied?"activated":"ready",
                message:applied?"Updating now. The app reloads into the new version in a moment.":(lastActivationMessage||"A verified update is ready to apply.")
            };
        }

        if(registration.installing){
            const message="The update is still downloading. Keep this page open and tap Update to Latest Version again in a moment.";
            notice(message,"info",8000);
            return{ok:true,kind:"downloading",message};
        }

        const message="You already have the latest version.";
        notice(message,"success",5000);
        return{ok:true,kind:"current",message};
    }catch(error){
        const message=error?.message||"The latest version could not be checked right now.";
        if(options?.quiet)console.error("[Career Mode Showdown] The latest application version could not be checked:",error);
        else window.reportApplicationError?.("The latest application version could not be checked",error);
        return{ok:false,kind:"error",message};
    }
}

async function activateWaitingUpdate(options={}){
    lastActivationMessage="";
    const waiting=offlineRegistration?.waiting;
    if(!waiting){
        activationRequested=false;
        markUpdateReady();
        return false;
    }
    const boundary=getUpdateBoundaryStatus();
    if(!boundary.safe){
        const message=boundary.recoveryBusy||boundary.uiBusy
            ? "Update is ready, but an application operation is still in progress. Finish it and return to Home or Showdown Home before updating."
            : "The update is ready. Return to Home or Showdown Home before applying it, so nothing unsaved is lost.";
        lastActivationMessage=message;
        if(!options?.quiet)window.showAppNotice?.(message,"error",8000);
        return false;
    }
    activationRequested=true;
    try{
        const response=await sendWorkerMessage(waiting,"CMS_ACTIVATE_UPDATE",{
            pageRevision:OFFLINE_APP_REVISION,
            screen:boundary.screen
        });
        if(!response.ok||response.type!=="CMS_ACTIVATION_ACCEPTED"){
            const missing=Array.isArray(response.missing)&&response.missing.length
                ? `: ${response.missing.join(", ")}`
                : ".";
            throw new Error(response.error||`Cached update is incomplete${missing}`);
        }
        dispatchOfflineState();
        return true;
    }catch(error){
        activationRequested=false;
        dispatchOfflineState();
        lastActivationMessage=`The update was not applied because its offline files could not be verified. ${error?.message||""}`.trim();
        if(options?.quiet)console.error("[Career Mode Showdown] Update activation failed:",error);
        else window.reportApplicationError?.(
            "The update was not activated because its offline files could not be verified",
            error
        );
        return false;
    }
}

async function requestPreviousRuntimeRollback(){
    const boundary=getUpdateBoundaryStatus();
    if(!boundary.safe){
        window.showAppNotice?.(
            "Return to Home or Showdown Home before reloading a previous offline version.",
            "error",
            7000
        );
        return false;
    }
    const worker=navigator.serviceWorker?.controller||offlineRegistration?.active;
    try{
        const response=await sendWorkerMessage(worker,"CMS_ROLLBACK_TO_PREVIOUS");
        if(!response.ok||response.type!=="CMS_ROLLBACK_ACCEPTED"){
            throw new Error(response.error||"No complete previous offline shell is available.");
        }
        location.reload();
        return true;
    }catch(error){
        window.reportApplicationError?.("A previous offline version could not be selected",error);
        return false;
    }
}

function observeRegistration(registration){
    offlineRegistration=registration;
    markUpdateReady();
    registration.addEventListener("updatefound",()=>{
        const installing=registration.installing;
        if(!installing){ return; }
        installing.addEventListener("statechange",()=>{
            if(installing.state==="installed"){
                if(navigator.serviceWorker.controller){ markUpdateReady(); }
                else{ void verifyOfflineReadiness(registration.active||installing); }
            }
        });
    });
}

function afterStartupHandover(){
    return new Promise(resolve=>{
        const started=Date.now();
        const idle=()=>typeof requestIdleCallback==="function"?requestIdleCallback(()=>resolve(),{timeout:3000}):setTimeout(resolve,300);
        const check=()=>{
            const loading=document.getElementById("loadingScreen");
            if(!loading||loading.hidden||Date.now()-started>=20000){ idle(); return; }
            setTimeout(check,250);
        };
        check();
    });
}

async function registerOfflineApplication(){
    if(!isServiceWorkerSupported()){
        renderConnectivity();
        return null;
    }
    const existing=await navigator.serviceWorker.getRegistration("./");
    if(existing){
        observeRegistration(existing);
        const readyRegistration=await navigator.serviceWorker.ready;
        offlineRegistration=readyRegistration;
        await verifyOfflineReadiness(readyRegistration.active||navigator.serviceWorker.controller);
        if(!isOffline()){
            try{ await existing.update(); }
            catch(error){
                console.warn("[Career Mode Showdown] Service worker update check could not complete:",error);
                void verifyNetworkConnectivity();
            }
        }
        markUpdateReady();
        return existing;
    }
    const workerUrl=new URL("service-worker.js",location.href);
    workerUrl.searchParams.set("v",OFFLINE_APP_REVISION);
    const registration=await navigator.serviceWorker.register(workerUrl.href,{
        scope:"./",
        updateViaCache:"none"
    });
    observeRegistration(registration);
    const readyRegistration=await navigator.serviceWorker.ready;
    offlineRegistration=readyRegistration;
    await verifyOfflineReadiness(readyRegistration.active||navigator.serviceWorker.controller);
    markUpdateReady();
    return registration;
}

function consumeEarlyInstallPrompt(){
    if(window.__cmsDeferredInstallPrompt){
        deferredInstallPrompt=window.__cmsDeferredInstallPrompt;
        window.__cmsDeferredInstallPrompt=null;
        installPromptCaptured=true;
    }
}

function initializeOfflineApplication(){
    ensureOfflineStyles();
    consumeEarlyInstallPrompt();
    installedStandalone=isStandaloneDisplay();
    renderConnectivity();

    window.addEventListener("offline",()=>setConnectivityState("offline",true));
    window.addEventListener("online",()=>{
        connectivityVerified=false;
        void verifyNetworkConnectivity();
    });
    window.addEventListener("beforeinstallprompt",event=>{
        event.preventDefault();
        deferredInstallPrompt=event;
        installPromptCaptured=true;
        dispatchOfflineState();
    });
    window.addEventListener("appinstalled",()=>{
        deferredInstallPrompt=null;
        installedStandalone=true;
        dispatchOfflineState();
        window.showAppNotice?.(
            "Career Mode Showdown is installed and opens like an app.",
            "success",
            5500
        );
    });

    if(!isServiceWorkerSupported()){
        setConnectivityState(navigator.onLine===false?"offline":"online",true);
        return;
    }

    navigator.serviceWorker.addEventListener("controllerchange",onWorkerControllerChange);
    document.addEventListener("visibilitychange",onReloadTabShown);

    // r87 first load: the worker's install precaches the whole shell (about 4 MB, and again on every release), which shared
    // the phone's link with Home and held the Reus loading screen about 4 s longer on a slow phone. Registration and the update
    // check now start once the loading screen has handed over to the first screen (bounded at 20 s), on idle. A page the
    // worker already controls is served by it either way; an update check from Settings registers at once.
    afterStartupHandover().then(registerOfflineApplication).catch(error=>{
        offlineReady=false;
        offlineRecoveryReady=false;
        connectivityVerified=false;
        renderConnectivity();
        // r87 first load: this now settles after Home is up, where a 10 s error toast would sit over Home's buttons
        // (Reus Gate: nothing covers anything). The player can't act on it and play doesn't need the worker, so it is
        // logged and shown in Settings' offline diagnostics (renderConnectivity above) instead.
        console.warn("[Career Mode Showdown] Offline application support could not be prepared:",error);
    });
}

window.recheckOfflineConnectivity=verifyNetworkConnectivity;
window.getOfflineAppDiagnostics=()=>({
    revision:OFFLINE_APP_REVISION,
    supported:isServiceWorkerSupported(),
    registration:Boolean(offlineRegistration),
    waiting:Boolean(offlineRegistration?.waiting),
    connectivity:verifiedConnectivity,
    connectivityVerified,
    standalone:isStandaloneDisplay(),
    installPromptCaptured,
    installGuidance:getInstallGuidance(),
    offlineReady:offlineReady&&connectivityVerified,
    offlineRecoveryReady,
    cacheStatus:lastCacheStatus,
    safeUpdateBoundary:getUpdateBoundaryStatus()
});
window.getOfflineAppSettingsState=getOfflineAppSettingsState;
window.requestOfflineAppInstall=requestOfflineAppInstall;
window.requestLatestOfflineUpdate=requestLatestOfflineUpdate;
window.getOfflineUpdateBoundaryStatus=getUpdateBoundaryStatus;
window.activateWaitingOfflineUpdate=activateWaitingUpdate;
window.requestPreviousOfflineRuntime=requestPreviousRuntimeRollback;
initializeOfflineApplication();
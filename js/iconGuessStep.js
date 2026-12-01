(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeIconGuessStep=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  // Prime Pack season step (r87; spec project-documents/r88-icon-guess/R88_ICON_GUESS_FEATURE_SPEC.md). Once a season, after Roster Roulette and before the Transfer Challenge, both phones reveal one masked Icon card in four stages (position + one seeded stat, then one more stat per stage). Two guesses each; the first right one the server records wins 4, 3, 2 or 1 by stage (sparse primePack result key, season maximum 15); nobody by stage 4 is a draw and the whole card shows. Old Showdowns never play it (js/iconGuess.js eligible, the same boundary as Roster Roulette).
  // Shared record rivalries/{rid}/primePackRounds/season_N (Rules: season-results fragment): arrivals (server time), each manager's used guesses, namedBy. The start is the later arrival + 3 s and every stage follows the Transfer Challenge server clock, so a reload lands on the current stage. Guesses are transactions on this record: the first right commit sets namedBy, every later write is refused, and its stage (so its points) comes from that write's server updatedAt, never a phone clock; the Rules check it.
  // The icon comes from the Showdown id (no read, never stored); rightness is decided here and the record only says who won. Wrong guesses are never stored: the other phone sees only the chip count drop. Reads: one listener while open (two arrivals, up to four guesses) plus one transaction read per write; a Showdown the game does not apply to costs nothing.
  // File names keep the working name (iconGuess*, icon-guess) so the reviewed parts stay where they were reviewed; everything a player sees says Prime Pack.
  const PAGE="visual-assets/v10_1/icon-guess/index.html";
  const STAGE_ID="igStage",PANEL_ID="igStepPanel",COLLECTION="primePackRounds";
  const DONE_KEY="careerModeShowdown.primePackDone.v1",KEYS_MAX=60;
  const LOAD_WAIT_MS=10000,READY_WAIT_MS=10000,TICK_MS=200,POLL_MS=2500,REJOIN_MS=3000;
  const BRIDGE_FAST_MS=2500,BRIDGE_FAST_FOR_MS=60000,BRIDGE_SLOW_MS=8000,BRIDGE_FAILED_MS=30000;
  // Lead on #1588: a new listener often delivers a cached copy before its first server copy. Until the stream has delivered a
  // server copy once, the first bridge read waits BRIDGE_FIRST_MS, so a healthy (slow) start never pays a bridge read.
  const BRIDGE_FIRST_MS=5000;
  const ROLES=Object.freeze(["playerOne","playerTwo"]),NAMES=Object.freeze({playerOne:"Daniel",playerTwo:"Nik"});
  const wonMemo=new Map();
  // wentHome: the last run ended because the manager chose Showdown Home (not a fault), so the caller shows no error.
  let running=null,wentHome=false;
  // E1 (2.4.0, Fable re-check 2): the partner's END SHOWDOWN (js/productionSharedTerminalClose.js) ends the round on screen at
  // once (end()): the screen session stops (its listener, timer and record watch), no arrival or withdraw is sent after it, a
  // card answers by itself, and nothing more is drawn or navigated by this run.
  let endGen=0,runGen=0,runRivalry="",playEnd=null,askEnd=null;
  // Phoenix B2 (r100, B1's network leg, seed 4181106201): network changes seen by this page (offline and online events), so a round
  // that could not load is tried again by itself once each time the connection comes back (TRY AGAIN stays as the fallback).
  let igsNetSeq=0;
  if(typeof root.addEventListener==="function"){root.addEventListener("offline",()=>{igsNetSeq+=1;});root.addEventListener("online",()=>{igsNetSeq+=1;});}
  function igsEnded(){return runGen!==endGen;}

  function igsDoc(){return root.document||null;}
  function igsWait(ms){return new Promise(resolve=>root.setTimeout(resolve,ms));}
  function igsOther(role){return role==="playerOne"?"playerTwo":"playerOne";}
  function igsKey(ctx){return `${ctx.rivalryId}|${ctx.season}|${ctx.managerRole}`;}
  function igsSeasonId(season){return `season_${season}`;}
  function igsList(key){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(key)||"[]");return Array.isArray(value)?value.filter(item=>typeof item==="string"):[];}catch(_error){return [];}}
  function igsMark(key,item){try{const list=igsList(key).filter(value=>value!==item);list.push(item);if(typeof root.writeStorageValue==="function")root.writeStorageValue(key,JSON.stringify(list.slice(-KEYS_MAX)));}catch(_error){}}
  async function igsLoad(key,path,ready){if(ready())return true;if(typeof root.loadRuntimeScript!=="function")return false;await root.loadRuntimeScript(key,path,ready);return Boolean(ready());}
  // The round logic, the matcher and the list. false when any of them cannot load in time.
  async function igsEnsure(){
    const loads=Promise.all([
      igsLoad("icon-guess","js/iconGuess.js",()=>Boolean(root.CareerModeIconGuess)),
      igsLoad("icon-list","data/icons.js",()=>Boolean(root.CareerModeIcons)),
      igsLoad("icon-names","js/iconNames.js",()=>Boolean(root.CareerModeIconNames))
    ]).then(list=>list.every(Boolean),()=>false);
    return Promise.race([loads,igsWait(LOAD_WAIT_MS).then(()=>false)]);
  }
  function igsGuess(){return root.CareerModeIconGuess||(typeof require==="function"?require("./iconGuess.js"):null);}

  // ctx = {rivalryId, managerRole, season, confirmedAtMs}. Does this Showdown play Prime Pack this season? It needs
  // js/iconGuess.js: a browser caller awaits ensure() first (before it, the answer is always false).
  function igsApplies(ctx){
    if(!ctx)return false;
    if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
    if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
    const guess=igsGuess();
    return Boolean(guess&&guess.eligible(ctx.rivalryId,ctx.confirmedAtMs));
  }

  // ---------- the record: Firestore <-> js/iconGuess.js ----------
  function igsMillis(value){if(value&&typeof value.toMillis==="function"){const ms=value.toMillis();return Number.isFinite(ms)?ms:null;}return null;}
  // The stored document as the round logic's record. The winner's beat and time come from the winning write (no later write
  // is allowed once there is a winner, so updatedAt is that write's server time).
  function igsRecord(data,season){
    const guess=igsGuess();
    if(!data||data.objectType!=="sharedPrimePackRound"||data.seasonNumber!==season)return null;
    const arrived={playerOne:igsMillis(data.arrived?.playerOne),playerTwo:igsMillis(data.arrived?.playerTwo)};
    let winner=null;
    if(ROLES.includes(data.namedBy)){
      const atMs=igsMillis(data.updatedAt),startMs=arrived.playerOne&&arrived.playerTwo?Math.max(arrived.playerOne,arrived.playerTwo)+guess.leadMs:null;
      const at=startMs&&atMs?guess.beatAt(startMs,atMs):null;
      winner={role:data.namedBy,beat:at&&at.beat>=0?Math.min(at.beat,guess.lastBeat):0,atMs:atMs||1};
    }
    const record={v:1,season,arrived,chipsUsed:{playerOne:data.chipsUsed?.playerOne,playerTwo:data.chipsUsed?.playerTwo},winner};
    return guess.outcome(record,0)?record:null;
  }
  // Codex #1588: a bridge read must reach the server. Through the budget layer a read-only transaction may otherwise reuse a
  // copy for up to 60 s (or 15 s under the read brake), so the rival's move could wait that long after the bridge read.
  function igsServerNext(io,season){try{root.CareerModeFirestoreBudget?.readServerNext?.(`rivalries/${io.rivalryId}/${COLLECTION}/${igsSeasonId(season)}`);}catch(_error){}}
  function igsRef(io,season){return io.sdk.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,igsSeasonId(season));}
  function igsStamp(io){return {activeSessionId:io.sessionId,updatedByDeviceId:io.deviceId,updatedAt:io.sdk.serverTimestamp()};}
  // This manager is on the screen: his arrival is written once (the first one stands; a reload never moves the start).
  async function igsArrive(io,ctx){
    const ref=igsRef(io,ctx.season),me=ctx.managerRole;
    return io.sdk.runTransaction(io.firestore,async tx=>{
      const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
      if(!data){
        tx.set(ref,{schemaVersion:1,objectType:"sharedPrimePackRound",rivalryId:io.rivalryId,seasonNumber:ctx.season,
          arrived:{[me]:io.sdk.serverTimestamp(),[igsOther(me)]:null},chipsUsed:{playerOne:0,playerTwo:0},namedBy:null,revision:1,...igsStamp(io)});
        return "created";
      }
      if(data.arrived&&data.arrived[me]===null&&data.namedBy===null){tx.update(ref,{[`arrived.${me}`]:io.sdk.serverTimestamp(),revision:data.revision+1,...igsStamp(io)});return "arrived";}
      return "already";
    });
  }
  // Leaving (BACK, or the phone hidden) before the other manager has arrived withdraws this arrival (Fable F12-02), so the
  // round can never start while this manager is away; coming back arrives again. Once both have arrived it stays.
  async function igsLeave(io,ctx){
    const ref=igsRef(io,ctx.season),me=ctx.managerRole;
    return io.sdk.runTransaction(io.firestore,async tx=>{
      const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
      if(data&&data.arrived&&data.arrived[me]!=null&&data.arrived[igsOther(me)]===null&&data.namedBy===null){tx.update(ref,{[`arrived.${me}`]:null,revision:data.revision+1,...igsStamp(io)});return "left";}
      return "stays";
    });
  }
  // Arrive and leave run one after the other, in the order they were asked for (a quick hide and show never leaves a
  // withdrawn arrival behind).
  let igsPresenceChain=Promise.resolve();
  function igsPresence(task){const run=igsPresenceChain.then(task,task);igsPresenceChain=run.catch(()=>{});return run;}
  // One matched guess: this manager's used guesses +1, and the winner when it is right, on the latest record.
  // Phoenix W12 (r100): one tap spends one guess. The SDK runs this transaction again when a commit's answer is lost
  // (unavailable, deadline-exceeded) even though the write may have landed. The attempt that wrote remembers the count it
  // wrote; a later attempt of the same tap that reads exactly that count (only this manager moves his own count, and this
  // phone sends one guess at a time) knows its write landed and returns the stored round instead of spending again.
  // No new field: the Rules keep the round's 11 keys.
  async function igsApplyGuess(io,ctx,correct){
    const ref=igsRef(io,ctx.season),guess=igsGuess(),me=ctx.managerRole;let wrote=null;
    return io.sdk.runTransaction(io.firestore,async tx=>{
      const snap=await tx.get(ref),data=snap.exists()?snap.data():null,record=igsRecord(data,ctx.season);
      if(!record)return {ok:false,reason:"BAD_RECORD"};
      // r101 FR5-04: each answer carries the revision of the record it read or wrote, so the screen never steps back to it.
      if(wrote&&record.chipsUsed[me]===wrote.chips&&(!correct||record.winner?.role===me))return {ok:true,correct,record,landed:true,revision:data.revision};
      const next=guess.applyGuess(record,{role:me,correct,atMs:io.now()});
      if(!next.ok)return next;
      wrote={chips:next.record.chipsUsed[me]};
      tx.update(ref,{[`chipsUsed.${me}`]:next.record.chipsUsed[me],namedBy:correct?me:null,revision:data.revision+1,...igsStamp(io)});
      return {...next,revision:data.revision+1};
    });
  }
  // This phone sends one guess at a time, in the order they were typed (a second tap waits for the first's answer).
  // r101 FR5-03 (Fable FR5): two tabs of the same manager on one phone each kept their own order, so their guess transactions
  // could overlap and the W12 landed check above could take the other tab's write for its own (one wrong guess forgiven). One
  // guess at a time per browser (Web Locks, shared by the tabs of this site, as Remote Joining's connect lock): the second tab's
  // transaction reads after the first tab's write. The wait for the other tab is bounded (10 s, then it sends as before);
  // without Web Locks or a timed abort nothing changes. No read, no new field: the Rules keep the round's 11 keys. (Two devices
  // of one manager stay PP-01, which needs per-guess evidence on the record.)
  const IGS_GUESS_LOCK="cms-prime-pack-guess",IGS_GUESS_LOCK_WAIT_MS=10000;
  function igsWithGuessLock(run){
    const locks=root.navigator&&root.navigator.locks;
    let signal=null;
    try{signal=locks&&typeof locks.request==="function"&&root.AbortSignal&&typeof root.AbortSignal.timeout==="function"?root.AbortSignal.timeout(IGS_GUESS_LOCK_WAIT_MS):null;}catch(_error){signal=null;}
    if(!signal)return run();
    let ran=false;
    return Promise.resolve().then(()=>locks.request(IGS_GUESS_LOCK,{signal},()=>{ran=true;return run();})).catch(error=>{if(ran)throw error;return run();});
  }
  let igsGuessChain=Promise.resolve();
  function igsGuessInTurn(io,ctx,correct){const run=igsGuessChain.then(()=>igsWithGuessLock(()=>igsApplyGuess(io,ctx,correct)));igsGuessChain=run.catch(()=>{});return run;}
  // The listener on the round record (counted by the read meter); a timed transaction read when no listener is available.
  async function igsSnapshotApi(io){
    const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);
    if(typeof io.sdk.onSnapshot==="function")return meter(io.sdk);
    const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;
    if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))return null;
    try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}
  }
  async function igsWatch(io,ctx,onData,onError){
    const api=await igsSnapshotApi(io),ref=igsRef(io,ctx.season);
    if(api){
      const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,igsSeasonId(ctx.season));
      // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
      // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
      // server (one billed read each): every 2.5 s for the first minute (live turns stay smooth), then every 8 s; none while the
      // page is hidden or the phone is offline, and 30 s after a failed read. The reads stop as soon as a server copy is back.
      // Worst case, a stream dead for 5 minutes on a visible page: 24 + 30 = 54 reads on that phone.
      let stopped=false,live=true,bridging=false,served=false;
      const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
        try{while(!stopped&&!live){await igsWait(next);if(stopped||live)break;
          if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
          try{igsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
          catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
      const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
      return ()=>{stopped=true;try{off();}catch(_error){}};
    }
    let stopped=false;
    const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await igsWait(POLL_MS);}};
    void poll();
    return ()=>{stopped=true;};
  }

  // How many Prime Pack points this manager won this season (0, or 4 to 1 by stage). Read by the season results before they
  // are published, so the points go in as primePack:N (the Rules check N against the round record). io = {firestore, sdk,
  // rivalryId}. One read, once per season, only for a Showdown the game applies to.
  async function igsPointsFor(io,ctx){
    if(!igsApplies(ctx))return 0;
    const key=igsKey(ctx);if(wonMemo.has(key))return wonMemo.get(key);
    const ref=igsRef(io,ctx.season);
    const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
    const record=igsRecord(data,ctx.season);
    const points=record&&record.winner?igsGuess().points(record)[ctx.managerRole]:0;
    if(record&&record.winner)wonMemo.set(key,points);
    return points;
  }

  // ---------- the screen ----------
  function igsEl(tag,className,text){const node=igsDoc().createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=String(text);return node;}
  function igsRemove(id){const node=igsDoc()?.getElementById(id);if(node)node.remove();}
  function igsClose(){igsRemove(PANEL_ID);igsRemove(STAGE_ID);}
  // E1: the partner ended this Showdown (Terminal Close). A run for another Showdown is left alone (false).
  function igsEnd(rivalryId){
    const id=String(rivalryId||"").trim().toLowerCase();if(running&&id&&runRivalry&&id!==runRivalry)return false;
    endGen+=1;const play=playEnd,ask=askEnd;playEnd=null;askEnd=null;
    try{play?.();}catch(_error){}try{ask?.();}catch(_error){}
    igsClose();return true;
  }
  // A plain choice card over the stage (the same look as the roulette's step panel when its styles are loaded).
  // onlineChoice: the button this card answers by itself when the connection comes back (once; a hidden page waits until it is shown).
  // returned: the connection already came back (during the failing try) while the page was hidden: shown again, it answers.
  function igsAsk({heading,lines=[],buttons,onlineChoice=null,returned=false}){
    if(igsEnded())return Promise.resolve("back");
    return new Promise(outer=>{
      let net=null;const resolve=value=>{if(net){root.removeEventListener?.("online",net);igsDoc()?.removeEventListener?.("visibilitychange",net);net=null;}outer(value);};
      if(onlineChoice&&typeof root.addEventListener==="function"){let back=returned===true;net=event=>{if(event?.type==="online")back=true;if(!back||igsDoc()?.visibilityState==="hidden"||root.navigator?.onLine===false||askEnd===null)return;askEnd=null;igsRemove(PANEL_ID);resolve(onlineChoice);};root.addEventListener("online",net);igsDoc()?.addEventListener?.("visibilitychange",net);}
      igsRemove(PANEL_ID);askEnd=()=>{askEnd=null;igsRemove(PANEL_ID);resolve("back");};
      const overlay=igsEl("div","remoteJoiningOverlay rrStepOverlay");overlay.id=PANEL_ID;overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",heading);
      overlay.style.cssText="position:fixed;inset:0;z-index:96;display:flex;align-items:center;justify-content:center;background:#050403;padding:16px";
      const shell=igsEl("div","remoteJoiningShell rrStepShell");shell.style.cssText="max-width:420px;width:100%;background:#15130f;color:#f3ead7;border:1px solid #6b5a33;border-radius:12px;padding:20px";
      shell.append(igsEl("strong","","PRIME PACK"),igsEl("h2","rrStepTitle",heading));
      for(const line of lines)shell.append(igsEl("p","rrStepLine",line));
      const row=igsEl("div","rrStepActions");row.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px";
      for(const b of buttons){const button=igsEl("button",b.primary?"menuButton rrStepPrimary":"compactButton rrStepBack",b.label);button.type="button";button.addEventListener("click",()=>{askEnd=null;igsRemove(PANEL_ID);resolve(b.id);});row.append(button);}
      shell.append(row);overlay.append(shell);igsDoc().body.append(overlay);row.querySelector("button")?.focus();
    });
  }
  function igsStage(){
    const doc=igsDoc();igsRemove(STAGE_ID);
    const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Prime Pack");
    stage.style.cssText="position:fixed;inset:0;z-index:95;background:#050403";
    const frame=doc.createElement("iframe");frame.title="Prime Pack";
    const base=typeof root.optionalAssetUrl==="function"?root.optionalAssetUrl(PAGE):PAGE;
    frame.src=`${base}${base.includes("?")?"&":"?"}embed=1`;
    frame.style.cssText="display:block;width:100%;height:100%;border:0;background:#050403";
    // Leaving: before the other manager has arrived it withdraws this arrival; during the round (r88 continue-career C) it
    // shows too, so a manager is never shut in. The round goes on by the server clock and START comes back to it; only the
    // result hides it (its CONTINUE is the way on).
    const back=doc.createElement("button");back.type="button";back.className="compactButton rrStepBack";back.textContent="BACK TO SHOWDOWN HOME";back.hidden=true;
    back.style.cssText="position:absolute;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2;"
      // black-and-gold marble like the roulette step panel's back button (css/v10Roulette.css .rrStepBack): the plain compactButton is white
      +"box-sizing:border-box;min-height:44px;padding:10px 22px;color:#ffd34d;background:linear-gradient(180deg,#17140e,#070605);border:1px solid #d4a017;border-radius:3px;"
      +"box-shadow:inset 0 1px 0 rgba(242,196,91,.25),0 0 0 1px #000,0 6px 16px rgba(0,0,0,.6);font:700 17px/1.1 var(--r95-font-narrow);letter-spacing:.12em;text-transform:uppercase;text-shadow:none;max-width:calc(100% - 24px);text-align:center";
    stage.append(frame,back);doc.body.append(stage);
    // The roulette's result panel (z-index 96) stays over this stage until the Prime Pack page is ready (Reus Gate, Fable
    // F13-07: a slow page never shows a plain dark screen); igsPlay closes it on cms-ig-ready, or when the step fails.
    return {stage,frame,back};
  }
  function igsPost(frame,type,data={}){try{frame.contentWindow?.postMessage({type,...data},root.location?.origin||"*");}catch(_error){}}
  // What the page needs for this season's card. The name and overall go with it (the page never shows them before the
  // result: N2); the manager names are fixed, Daniel is playerOne.
  function igsRound(ctx){
    const guess=igsGuess(),list=root.CareerModeIcons,players=list&&list.players;
    const draw=players&&guess.draw(ctx.rivalryId,ctx.season,players.length,list.listVersion);
    const icon=draw&&players[draw.index];
    if(!icon)return null;
    const source=`${String(icon.cardVersion||"").toUpperCase()} · ${icon.game}`;
    return {answerId:icon.id,round:{me:ctx.managerRole,names:{...NAMES},stages:guess.stages,position:icon.position,overall:icon.overall,name:icon.name,
      stats:{...icon.stats},statOrder:[...draw.statOrder],stagePoints:[...guess.stagePoints],nation:icon.nationCode,source}};
  }
  // A suggestion shows the card name, or the full name when two icons share that card name (typing it alone is ambiguous).
  function igsSuggestions(index,text){
    const names=root.CareerModeIconNames;
    return names.suggest(index,text).map(s=>{const m=names.match(index,s.name);return m.status==="ambiguous"?s.fullName:s.name;});
  }

  // Runs this season's Prime Pack for this manager. io = {firestore, sdk (doc, runTransaction, serverTimestamp, onSnapshot?),
  // rivalryId, sessionId, deviceId, now() (server time)}. Resolves true when the Transfer Challenge may open (the round is over
  // and this manager pressed Continue, or the game does not apply), false when he went back to Showdown Home or the step
  // could not run (the window then stays shut and the dashboard says why; tapping again retries).
  async function igsRun(ctx,io){
    if(running)return running;
    wentHome=false;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();const gen=runGen;
    // On true the stage stays up until the Transfer Challenge is on screen (the caller closes it), so nothing flashes between.
    // BACK TO SHOWDOWN HOME opens Showdown Home, as the roulette's and Chamber Men's do: closing the stage alone left the screen
    // underneath (Club Assignment in season 1, the season dashboard later) and the tap seemed to do nothing.
    running=igsRunNow(ctx,io).then(go=>{if(!go)igsClose();return go;},error=>{igsClose();throw error;}).then(go=>{if(gen!==endGen){wentHome=true;igsClose();return false;}if(!go&&wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);return go;}).finally(()=>{running=null;});
    return running;
  }
  async function igsRunNow(ctx,io){
    if(!igsApplies(ctx))return true;
    if(!await igsEnsure()||igsEnded())return false;
    // This phone already saw this season's result and pressed Continue: straight on to the Transfer Challenge.
    if(igsList(DONE_KEY).includes(igsKey(ctx)))return true;
    const index=root.CareerModeIconNames.defaultIndex(),pick=igsRound(ctx),guess=igsGuess();
    if(!index||!pick)return false;
    for(;;){
      if(igsEnded())return false;
      const netSeq=igsNetSeq;
      const result=await igsPlay(ctx,io,{index,pick,guess});
      if(result==="ended"||igsEnded())return false;
      if(result==="continue"){igsMark(DONE_KEY,igsKey(ctx));return true;}
      if(result==="back"){wentHome=true;return false;}
      // Phoenix B2: the connection went and came back while this try was failing: one more try at once (no card); otherwise the
      // card answers TRY AGAIN by itself when the connection comes back. A quota pause is not a network cut: it waits for a tap.
      const quota=Boolean(root.CareerModeFirestoreBudget?.quotaMessage?.(result));
      const returned=!quota&&netSeq!==igsNetSeq&&root.navigator?.onLine!==false;
      if(returned&&igsDoc()?.visibilityState!=="hidden")continue;
      const choice=await igsAsk({heading:"Prime Pack could not load",lines:[root.CareerModeFirestoreBudget?.quotaMessage?.(result)||"Check the connection and try again."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}],onlineChoice:quota?null:"retry",returned});
      if(igsEnded())return false;
      if(choice==="back"){wentHome=true;return false;}
    }
  }
  // One screen session: "continue", "back", or an error object.
  function igsPlay(ctx,io,{index,pick,guess}){
    return new Promise(resolve=>{
      const me=ctx.managerRole,other=igsOther(me);
      const {frame,back}=igsStage();
      // resultShown: the result on screen as "winner:points" (or "draw:0"); it follows the server's record, so a winner that
      // lands after a shown draw (the Rules' 2 s slack) replaces it (Fable F12-03).
      let seenRevision=-Infinity,record=null,ready=false,stop=null,timer=null,shownBeat=-2,finished=false,resultShown="",sentChips={playerOne:null,playerTwo:null};
      // After this phone's right guess: the round record as the server stamped it (its updatedAt gives the stage and points).
      const readBack=()=>io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(igsRef(io,ctx.season));return snap.exists()?snap.data():null;}).then(data=>onData(data),()=>{});
      const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.removeEventListener("message",onMessage);igsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
      const endNow=()=>end("ended");playEnd=endNow;
      // Away while the other manager has not arrived: withdraw (igsLeave); back on screen: arrive again.
      // rejoinedAt: when this phone last sent its arrival again (Fable F13-02), at most once every REJOIN_MS.
      let away=false,rejoinedAt=-Infinity;
      const leave=()=>igsPresence(()=>igsLeave(io,ctx)).catch(error=>{root.CareerModeFirestoreBudget?.noteError?.(error);});
      const closeRoulette=()=>{try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
      // Fable F13-03: back on screen after a lock, the phone's clock may have stood still: take a fresh server time and send
      // the current stage and chips again, so the page never shows stage 2 while the server scores stage 3.
      const resend=()=>{shownBeat=-2;sentChips={playerOne:null,playerTwo:null};render();};
      // Sol r5 R5-01: hidden before this phone has seen the round record (its first arrival may still be on its way) counts as
      // away too. The withdraw runs on the presence chain, after that arrival, and an arrival that lands while hidden is
      // withdrawn when its record arrives (onData), so the other manager can never start the round alone.
      const onVisibility=()=>{
        if(finished)return;
        if(igsDoc().visibilityState==="hidden"){if(ready&&(record?!record.winner&&record.arrived[other]===null:true)){away=true;leave();}return;}
        resend();
        Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{if(!finished)resend();});
        if(away){away=false;rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
      };
      // Fable F13-01: a fault withdraws this manager's arrival (if the other has not arrived), so nobody plays alone for 4.
      const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);closeRoulette();if(ready&&!(record&&record.arrived[other]!==null))leave();end(error||{code:"PRIME_PACK_FAILED"});};
      const render=()=>{
        if(!ready||!record||finished)return;
        let now;try{now=io.now();}catch(error){return fail(error);}
        const out=guess.outcome(record,now);if(!out)return;
        for(const role of ROLES){if(sentChips[role]!==out.chips[role]){sentChips[role]=out.chips[role];igsPost(frame,"cms-ig-chips",{role,count:out.chips[role]});}}
        if(out.state==="won"||out.state==="draw"){
          const points=out.winner?guess.points(record)[out.winner]:0,shown=`${out.winner||"draw"}:${points}`;
          if(resultShown!==shown&&!(out.state==="draw"&&resultShown)){
            resultShown=shown;back.hidden=true;
            igsPost(frame,"cms-ig-result",{winner:out.winner||"draw",points});
            if(out.winner)for(const role of ROLES)wonMemo.set(igsKey({...ctx,managerRole:role}),role===out.winner?points:0);
          }
          return;
        }
        if(out.state==="waiting"){
          // Fable F13-02: BACK always shows while waiting. This phone is on screen but its arrival is missing (a withdraw that
          // landed late, a lost write): it arrives again, at most once every REJOIN_MS.
          const waitingFor=record.arrived[other]===null?other:me;back.hidden=false;
          if(record.arrived[me]===null&&!away&&igsDoc().visibilityState!=="hidden"&&Date.now()-rejoinedAt>=REJOIN_MS){rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
          if(shownBeat!==-1){shownBeat=-1;igsPost(frame,"cms-ig-waiting",{role:waitingFor});}
          return;
        }
        back.hidden=false;
        const at=guess.beatAt(guess.startMs(record),now);
        if(at.phase==="waiting"){if(shownBeat!==-1.5){shownBeat=-1.5;igsPost(frame,"cms-ig-waiting",{role:null});}return;}
        if(at.beat!==shownBeat){shownBeat=at.beat;igsPost(frame,"cms-ig-reveal",{index:at.beat,phase:at.phase,remainingMs:at.stageMsLeft,revealMsLeft:at.phase==="reveal"?at.msLeft:0});}
      };
      const onData=data=>{
        if(finished)return;
        const next=igsRecord(data,ctx.season);
        if(!next)return;
        // Phoenix W8 (r100): never step back. A read that left before a newer server copy can land after it (the bridge while
        // the listener comes back): an older revision is ignored.
        const revision=Number(data&&data.revision);if(Number.isFinite(revision)){if(revision<seenRevision)return;seenRevision=revision;}
        record=next;
        if(away&&igsDoc().visibilityState==="hidden"&&!record.winner&&record.arrived[me]!==null&&record.arrived[other]===null)leave();
        render();
      };
      const onMessage=event=>{
        if(event.source!==frame.contentWindow||!event.data||typeof event.data.type!=="string")return;
        const m=event.data;
        if(m.type==="cms-ig-ready"){
          if(ready)return;ready=true;
          igsPost(frame,"cms-ig-start",{round:pick.round,waitingFor:other});shownBeat=-2;sentChips={playerOne:null,playerTwo:null};
          // The page is up: the roulette panel goes (F13-07), and only now does this manager arrive, so a slow page never
          // spends its own stage 1 (Fable F13-01).
          closeRoulette();join();
          render();
        }else if(m.type==="cms-ig-input"){
          igsPost(frame,"cms-ig-suggestions",{names:igsSuggestions(index,String(m.text||""))});
        }else if(m.type==="cms-ig-guess"){
          const check=root.CareerModeIconNames.check(index,String(m.text||""),pick.answerId);
          if(check.status==="empty"||check.status==="not-in-list")return igsPost(frame,"cms-ig-feedback",{kind:"not-in-list"});
          if(check.status==="ambiguous")return igsPost(frame,"cms-ig-feedback",{kind:"ambiguous"});
          igsGuessInTurn(io,ctx,check.correct).then(next=>{
            if(!next.ok)return igsPost(frame,"cms-ig-feedback",{kind:next.reason==="NO_CHIPS"?"used":"late"});
            // A right guess: its stage, and so its points, is the SERVER time of the write (updatedAt), never this phone's clock
            // when the transaction read ran (Fable F12-01: a commit landing past a stage edge scores the later stage). Only the
            // stamped record is shown or remembered, so both phones and the season result agree with the Rules.
            if(check.correct)return readBack();
            // r101 FR5-04: a wrong guess's answer that comes after a newer record (the rival's winning guess) never steps the
            // screen back, and once the result is shown no "wrong" toast goes over it. Season points never came from here.
            // r101 H4-02: a newer record already on screen (the rival's wrong guess, delivered first) still gets this guess's
            // "Not him.": only the older record is skipped, never the answer.
            if(finished||resultShown)return;
            const revision=Number(next.revision);
            if(Number.isFinite(revision)){if(revision<seenRevision)return igsPost(frame,"cms-ig-feedback",{kind:"wrong"});seenRevision=revision;}
            record=next.record;igsPost(frame,"cms-ig-feedback",{kind:"wrong"});render();
          },error=>{root.CareerModeFirestoreBudget?.noteError?.(error);igsPost(frame,"cms-ig-feedback",{kind:/permission/.test(String(error&&error.code))?"late":"error"});});
        }else if(m.type==="cms-ig-continue"){
          if(resultShown)end("continue");
        }else if(m.type==="cms-ig-error"){
          // A page fault never decides the round: it is reported and the round carries on with the server's record.
          root.CareerModeFirestoreBudget?.noteError?.({code:"PRIME_PACK_PAGE",message:String(m.message||"")});
        }
      };
      back.addEventListener("click",()=>{if(finished)return;leave();end("back");});
      igsDoc().addEventListener?.("visibilitychange",onVisibility);
      root.addEventListener("message",onMessage);
      timer=root.setInterval(render,TICK_MS);
      root.setTimeout(()=>{if(!ready&&!finished)fail({code:"PRIME_PACK_PAGE_TIMEOUT"});},READY_WAIT_MS);
      const join=()=>Promise.resolve().then(async()=>{
        rejoinedAt=Date.now();
        await igsPresence(()=>igsArrive(io,ctx));
        if(finished)return;
        const unsubscribe=await igsWatch(io,ctx,onData,fail);
        if(finished){try{unsubscribe();}catch(_error){}return;}
        stop=unsubscribe;
      }).catch(fail);
    });
  }

  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["prime-pack"]=()=>{wonMemo.clear();};}catch(_error){}
  return Object.freeze({contractVersion:1,feature:"cms-prime-pack-step",page:PAGE,stageId:STAGE_ID,panelId:PANEL_ID,collection:COLLECTION,doneKey:DONE_KEY,
    applies:igsApplies,wonPoints:ctx=>wonMemo.has(igsKey(ctx))?wonMemo.get(igsKey(ctx)):null,record:igsRecord,round:igsRound,suggestions:igsSuggestions,pointsFor:igsPointsFor,arrive:igsArrive,leave:igsLeave,applyGuess:igsApplyGuess,guessInTurn:igsGuessInTurn,run:igsRun,close:igsClose,end:igsEnd,markDone:ctx=>igsMark(DONE_KEY,igsKey(ctx)),wentHome:()=>wentHome,ensure:igsEnsure,
    // Fable FJ12-03 (r98): the Prime Pack is at the managers' pace; Career Start's open limit waits while it runs.
    active:()=>Boolean(running)});
});

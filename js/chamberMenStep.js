(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeChamberMenStep=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  // Chamber Men season step (r88; rules js/chamberMen.js; design https://claude.ai/artifact/KzN1uypy5EZhLx8C4AiQMK). Before Roster Russian Roulette both phones play 7 rounds turn by turn: kick A Daniel shoots and Nik keeps, kick B the reverse. Each phone shows only its own role (YOU SHOOT / YOU KEEP), and a kick is revealed once both picks are in. A manager's k-th shot fills chamber k of the rival's cylinder (goal = live round).
  // Shared record rivalries/{rid}/chamberMenRounds/season_N (Rules: season-results fragment): one pick letter per kick per manager, appended only by its owner, only for the kick on now and never ahead of the rival. A phone never sends the rival's pick; on its own timeout it sends "-" (the shot misses, the dive stays in the middle), even when a side was chosen but not locked in (Codex #1232).
  // Clock: 10 s on the Transfer Challenge server clock, started on a phone once the rival has locked in for that kick and this phone has finished showing the last kick; the deadline hangs on the rival's server lock-in time, so reopening the screen never resets it.
  // Reads: one listener while the screen is open (each of the 28 letters is one delivery per phone) plus one transaction read per letter this phone sends (14 a season); a finished shootout is kept on this phone, so the roulette needs no read for it.
  const ROLES=Object.freeze(["playerOne","playerTwo"]),NAMES=Object.freeze({playerOne:"Daniel",playerTwo:"Nik"});
  const STAGE_ID="cmStage",COLLECTION="chamberMenRounds",OBJECT_TYPE="sharedChamberMenRound";
  const DONE_KEY="careerModeShowdown.chamberMenDone.v2",KEPT_KEY="careerModeShowdown.chamberMenKicks.v2",KEYS_MAX=60,SCHEMA=2;
  const PICK_MS=10000,KICK_MS=4600,TICK_MS=200,POLL_MS=2500,LOAD_WAIT_MS=10000,SEND_RETRY_MS=1500,NOTICE_MS=2500;
  // Chamber Men keeps the 2.5 s pace (a kick's deadline is 14.6 s after the rival's kick, so a slower bridge would let the timer
  // decide a turn) and waits 5 s after a failed read.
  const BRIDGE_FAST_MS=2500,BRIDGE_FAST_FOR_MS=Infinity,BRIDGE_SLOW_MS=2500,BRIDGE_FAILED_MS=5000;
  // Lead on #1588: a new listener often delivers a cached copy before its first server copy. Until the stream has delivered a
  // server copy once, the first bridge read waits BRIDGE_FIRST_MS, so a healthy (slow) start never pays a bridge read.
  const BRIDGE_FIRST_MS=5000;
  // r100 FR7-01: a plain update is acknowledged on the SDK's write stream, which a stream fault can hold back for as long as it
  // lasts. Past PLAIN_WAIT_MS the send goes on by the transaction (separate calls, as the bridge's reads), on the record as it is
  // now; the Rules' revision check keeps it to one letter whichever of the two lands first.
  const PLAIN_WAIT_MS=4000;
  // r100 FR7-03: the server time check after the page was hidden holds the pick clock for at most RESYNC_WAIT_MS.
  const RESYNC_WAIT_MS=3000;
  // r100 FZ2-04: a server time check still unanswered after CHECK_KEEP_MS is let go (a dead line): a screen opened later no
  // longer waits on it.
  const CHECK_KEEP_MS=15000;
  // r101 OR-4 (Opus review of #1685): the clock's retries after the server refused a send (permission: every write refused for
  // write authority, the session or device no longer valid) wait longer each time, 1.5 s doubling to 12 s, instead of a
  // transaction round (2 reads) every 1.5 s for as long as the refusals last. A send the server takes starts again at 1.5 s.
  const SEND_BACKOFF_MAX_MS=12000;
  // Codex C2: past the rival's lock-in by the pick clock, the last kick's reveal and 2 s for the network, a pick lands as the
  // timeout '-'. The Rules hold 16.6 s (the 2.2.0 reveal); this phone's own limit is never longer.
  const LATE_MS=PICK_MS+KICK_MS+2000;
  const SIDE_WORD=Object.freeze({L:"LEFT",M:"MIDDLE",R:"RIGHT"});
  const memo=new Map();// `${rid}|${season}` -> finished {playerOne, playerTwo} pick strings
  let running=null,wentHome=false;
  // E1 (2.4.0, Fable re-check 2): the partner's END SHOWDOWN (js/productionSharedTerminalClose.js) ends the shootout on screen at
  // once (end()): the screen session stops (its timer and record watch), no pick is sent after it, the TRY AGAIN card answers by
  // itself, and nothing more is drawn or navigated by this run.
  let endGen=0,runGen=0,runRivalry="",playEnd=null,askEnd=null;
  function cmsEnded(){return runGen!==endGen;}

  function cmsDoc(){return root.document||null;}
  function cmsOther(role){return role==="playerOne"?"playerTwo":"playerOne";}
  function cmsKey(ctx){return `${ctx.rivalryId}|${ctx.season}|${ctx.managerRole}`;}
  function cmsSeasonKey(ctx){return `${ctx.rivalryId}|${ctx.season}`;}
  function cmsSeasonId(season){return `season_${season}`;}
  function cmsEngine(){return root.CareerModeChamberMen||(typeof require==="function"?require("./chamberMen.js"):null);}
  function cmsRead(key){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(key)||"[]");return Array.isArray(value)?value:[];}catch(_error){return [];}}
  function cmsWrite(key,list){try{if(typeof root.writeStorageValue==="function")root.writeStorageValue(key,JSON.stringify(list.slice(-KEYS_MAX)));}catch(_error){}}
  function cmsIsDone(ctx){return cmsRead(DONE_KEY).includes(cmsKey(ctx));}
  function cmsMarkDone(ctx){cmsWrite(DONE_KEY,[...cmsRead(DONE_KEY).filter(item=>item!==cmsKey(ctx)),cmsKey(ctx)]);return true;}
  // A finished shootout (all 14 kicks) is kept here, so the roulette never reads it again on this phone.
  function cmsKeep(ctx,record){
    const key=cmsSeasonKey(ctx);memo.set(key,record);
    cmsWrite(KEPT_KEY,[...cmsRead(KEPT_KEY).filter(item=>!(Array.isArray(item)&&item[0]===key)),[key,{playerOne:record.playerOne,playerTwo:record.playerTwo}]]);
  }
  function cmsKept(ctx){
    const key=cmsSeasonKey(ctx),engine=cmsEngine();
    if(memo.has(key))return memo.get(key);
    const found=cmsRead(KEPT_KEY).find(item=>Array.isArray(item)&&item[0]===key),record=found&&engine?engine.record(found[1]):null;
    return record&&engine.progress(record).complete?record:null;
  }
  async function cmsLoad(key,path,ready){if(ready())return true;if(typeof root.loadRuntimeScript!=="function")return false;await root.loadRuntimeScript(key,path,ready);return Boolean(ready());}
  function cmsWait(ms){return new Promise(resolve=>root.setTimeout(resolve,ms));}
  // The rules file and the screen's styles. false when they cannot load in time.
  async function cmsEnsure(){
    const loads=Promise.all([
      cmsLoad("chamber-men","js/chamberMen.js",()=>Boolean(root.CareerModeChamberMen)),
      typeof root.loadRuntimeStyle==="function"?Promise.resolve(root.loadRuntimeStyle("chamber-men-step","css/chamberMen.css")).then(()=>true,()=>true):true
    ]).then(list=>list.every(Boolean),()=>false);
    return Promise.race([loads,cmsWait(LOAD_WAIT_MS).then(()=>false)]);
  }
  // ctx = {rivalryId, managerRole, season, confirmedAtMs}. Does this Showdown play Chamber Men this season? Needs
  // js/chamberMen.js (a browser caller awaits ensure() first). 
  function cmsApplies(ctx){
    if(!ctx)return false;
    if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
    if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
    const engine=cmsEngine();
    return Boolean(engine&&engine.eligible(ctx.rivalryId,ctx.confirmedAtMs));
  }

  // ---------- the record: Firestore <-> js/chamberMen.js ----------
  // Server time of a record's last write (Firestore Timestamp, {seconds,nanoseconds}, Date or millis), or null.
  function cmsMillis(value){if(!value)return null;if(typeof value==="number")return value;if(typeof value.toMillis==="function")return value.toMillis();if(value instanceof Date)return value.getTime();if(Number.isFinite(value.seconds))return value.seconds*1000+Math.floor((value.nanoseconds||0)/1e6);return null;}
  function cmsRecord(data,season){
    if(!data||data.schemaVersion!==SCHEMA||data.objectType!==OBJECT_TYPE||data.seasonNumber!==season||!data.kicks)return null;
    return cmsEngine().record({playerOne:data.kicks.playerOne,playerTwo:data.kicks.playerTwo});
  }
  function cmsNow(io){try{return io.now();}catch(_error){return Date.now();}}
  // Codex #1588: a bridge read must reach the server. Through the budget layer a read-only transaction may otherwise reuse a
  // copy for up to 60 s (or 15 s under the read brake), so the rival's move could wait that long after the bridge read.
  function cmsServerNext(io,season){try{root.CareerModeFirestoreBudget?.readServerNext?.(`rivalries/${io.rivalryId}/${COLLECTION}/${cmsSeasonId(season)}`);}catch(_error){}}
  function cmsRef(io,season){return io.sdk.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(season));}
  function cmsStamp(io){return {activeSessionId:io.sessionId,updatedByDeviceId:io.deviceId,updatedAt:io.sdk.serverTimestamp()};}
  // This manager's letter for kick n, on the latest record: created with the first letter of all, or his string grown by
  // one letter. {ok:true, record} once written; {ok:false, reason} when the record does not allow it (already sent, waiting
  // for the rival: the listener then shows the true state). kick: the kick this letter was picked for (Codex #1205): a send
  // that reaches the server after that kick is already in (a second tab, a transaction retry) is refused, never stored as
  // the next kick, so a shot never lands as a dive or the other way round.
  // Both managers locking in at the same moment write the same record at once. The Rules see the second write against the
  // record the first one just changed (kick 1: both create it; later kicks: a stale revision) and refuse it before the
  // transaction can retry, so a refused send is tried once more, on the record as it is now (one more transaction read,
  // only in that race). A second refusal is passed on (the clock or LOCK IN tries again).
  // r90 reads (proposal A): with the listener's last confirmed record in hand, the letter goes as a plain update built from
  // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
  // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
  // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
  // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
  // r100 FZ1: a plain update that does not answer may still be queued in the SDK when the transaction fails (offline); the
  // screen's locked letter (cmsPlay) keeps every later send of that kick on the same letter, so nothing can race it.
  async function cmsSend(io,ctx,letter,kick,confirmed){
    if(confirmed){
      let plain=null;
      const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
      try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
      catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
      if(plain)return plain;
    }
    try{return await cmsSendOnce(io,ctx,letter,kick);}
    catch(error){
      if(!/permission/i.test(String(error&&error.code||"")))throw error;
      return cmsSendOnce(io,ctx,letter,kick);
    }
  }
  async function cmsSendOnce(io,ctx,letter,kick){
    const ref=cmsRef(io,ctx.season),me=ctx.managerRole,engine=cmsEngine();
    return io.sdk.runTransaction(io.firestore,async tx=>{
      const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
      if(!data){
        if(kick!==1)return {ok:false,reason:"NOT_THIS_KICK"};
        const next=engine.send({playerOne:"",playerTwo:""},me,letter);
        if(!next)return {ok:false,reason:"BAD_PICK"};
        tx.set(ref,{schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:io.rivalryId,seasonNumber:ctx.season,kicks:{playerOne:next.playerOne,playerTwo:next.playerTwo},revision:1,...cmsStamp(io)});
        return {ok:true,record:next};
      }
      const record=cmsRecord(data,ctx.season);
      if(!record)return {ok:false,reason:"BAD_RECORD"};
      if(!Number.isInteger(kick)||record[me].length!==kick-1)return {ok:false,reason:"NOT_THIS_KICK",record};
      // Codex C2: checked on every try of the transaction (a retry can run long after LOCK IN). Once the rival has locked in,
      // a letter that lands past his lock-in + LATE_MS is the timeout '-', as the Rules require.
      const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
      const next=engine.send(record,me,late?engine.timeout:letter);
      if(!next)return {ok:false,reason:"NOT_YOUR_KICK",record};
      tx.update(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
      return {ok:true,record:next};
    });
  }
  // The plain update for proposal A, or null when the confirmed copy does not allow it (not this kick on that copy, no
  // update in the SDK at hand): the transaction then decides on the record as it is now.
  async function cmsSendPlain(io,ctx,letter,kick,data){
    const me=ctx.managerRole,engine=cmsEngine(),record=cmsRecord(data,ctx.season);
    if(!record||!Number.isInteger(data.revision)||!Number.isInteger(kick)||record[me].length!==kick-1)return null;
    const api=await cmsSnapshotApi(io);
    if(!api||typeof api.updateDoc!=="function")return null;
    // Codex C2, as in the transaction: once the rival has locked in, a letter past his lock-in + LATE_MS is the timeout '-'.
    const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
    const next=engine.send(record,me,late?engine.timeout:letter);
    if(!next)return null;
    const ref=api===io.sdk?cmsRef(io,ctx.season):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
    await api.updateDoc(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
    return {ok:true,record:next};
  }
  // One plain read of the record (the roulette on a phone that did not keep the finished shootout).
  async function cmsReadRecord(io,season){
    const ref=cmsRef(io,season);
    const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
    return data?cmsRecord(data,season):cmsEngine().record({playerOne:"",playerTwo:""});
  }
  async function cmsSnapshotApi(io){
    const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);
    if(typeof io.sdk.onSnapshot==="function")return meter(io.sdk);
    const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;
    if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))return null;
    try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}
  }
  // The listener on the round record; a timed transaction read when no listener is available. onData(null) = no record yet.
  async function cmsWatch(io,ctx,onData,onError){
    const api=await cmsSnapshotApi(io),ref=cmsRef(io,ctx.season);
    if(api){
      const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
      // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
      // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
      // server (one billed read each) every 2.5 s, as the kick clock needs; none while the page is hidden or the phone is offline,
      // and 5 s after a failed read. The reads stop as soon as a server copy is back. Worst case, a stream dead for 5 minutes on a
      // visible page: 120 reads on that phone (only during such a fault; a shootout lasts about 2-3 minutes).
      let stopped=false,live=true,bridging=false,served=false;
      const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
        try{while(!stopped&&!live){await cmsWait(next);if(stopped||live)break;
          if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
          try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
          catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
      const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}served=true;if(snap.metadata?.hasPendingWrites){live=false;void bridge();return;}live=true;onData(snap.exists()?snap.data():null);},onError);
      // r100 FX2-02: a server copy that still carries this phone's own unanswered write is not live either (a plain update the write
      // stream never answers hides every later copy): the bridge runs until the write is answered. On a healthy line the answer
      // comes well inside the bridge's first 2.5 s wait, so no read is made.
      // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
      const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
    }
    let stopped=false;
    const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
    void poll();
    return ()=>{stopped=true;};
  }
  // The two cylinders for the roulette: {ok:true, chambers:{playerOne, playerTwo}, score} once all 14 kicks are in, from this
  // phone's kept copy or one read; {ok:false, reason} otherwise (the roulette then stays shut: it never spins on a part).
  async function cmsCylinders(ctx,io){
    const engine=cmsEngine();if(!engine)return {ok:false,reason:"NOT_LOADED"};
    let record=cmsKept(ctx);
    if(!record){
      try{record=await cmsReadRecord(io,ctx.season);}catch(error){return {ok:false,reason:"READ_FAILED",error};}
      if(!record)return {ok:false,reason:"BAD_RECORD"};
      if(!engine.progress(record).complete)return {ok:false,reason:"NOT_FINISHED"};
      cmsKeep(ctx,record);
    }
    return {ok:true,chambers:engine.cylinders(record),score:engine.score(record),record};
  }

  // ---------- the screen ----------
  const SVG_NS="http://www.w3.org/2000/svg";
  const ZONE_X=Object.freeze({L:62,M:150,R:238});
  // r90 (Nik 2026-11-08, "less AI-made"): a small goal on each pick (posts, bar and the third it aims at), so the choice reads
  // without words; the LEFT / MIDDLE / RIGHT word stays for screen readers and clarity. Drawn in currentColor.
  function cmsAimMark(side){
    const NS="http://www.w3.org/2000/svg",doc=cmsDoc(),mk=(tag,attrs)=>{const n=doc.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,String(attrs[k]));return n;};
    const svg=mk("svg",{class:"cmAim",viewBox:"0 0 40 16","aria-hidden":"true",focusable:"false"});
    const x={L:2,M:14,R:26}[side]??14;
    // The goal's posts and bar, the third it aims at lightly filled, and the ball in that third.
    svg.append(mk("rect",{x:x+.75,y:2.75,width:10.5,height:12.5,fill:"currentColor","fill-opacity":".28"}),
      mk("path",{d:"M2 15.5V2h36v13.5",fill:"none",stroke:"currentColor","stroke-width":"1.5"}),
      mk("circle",{cx:x+6,cy:10,r:2.6,fill:"currentColor"}));
    return svg;
  }
  function cmsEl(tag,className,text){const node=cmsDoc().createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=String(text);return node;}
  function cmsSvg(tag,attrs){const node=cmsDoc().createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs||{}))node.setAttribute(k,String(v));return node;}
  function cmsRemove(){const node=cmsDoc()?.getElementById(STAGE_ID);if(node)node.remove();}
  function cmsClose(){cmsRemove();cmsLoadingOff();return true;}
  // E1: the partner ended this Showdown (Terminal Close). A run for another Showdown is left alone (false).
  function cmsEnd(rivalryId){
    const id=String(rivalryId||"").trim().toLowerCase();if(running&&id&&runRivalry&&id!==runRivalry)return false;
    endGen+=1;const play=playEnd,ask=askEnd;playEnd=null;askEnd=null;
    try{play?.();}catch(_error){}try{ask?.();}catch(_error){}
    cmsClose();return true;
  }
  // The app's loading screen (Reus Gate) until the first record arrives, so a dark half-built screen never shows.
  let loading=null;
  function cmsLoadingOn(){
    const doc=cmsDoc(),el=doc&&doc.getElementById("loadingScreen");if(!el||loading)return;
    const text=doc.getElementById("loadingText"),prior=text?text.textContent:"";
    el.classList.remove("is-exiting","hidden");el.hidden=false;el.removeAttribute("aria-hidden");el.setAttribute("aria-busy","true");
    if(text)text.textContent="LOADING CHAMBER MEN";
    loading={el,text,prior};
  }
  function cmsLoadingOff(){
    const shown=loading;loading=null;if(!shown)return;
    shown.el.setAttribute("aria-hidden","true");shown.el.setAttribute("aria-busy","false");shown.el.classList.add("is-exiting");
    root.setTimeout(()=>{if(loading)return;shown.el.hidden=true;shown.el.classList.add("hidden");if(shown.text)shown.text.textContent=shown.prior;},240);
  }
  // r88 Team V scene (Chamber Men art): a marble-and-gold goal mouth drawn in code (no picture, no face, no real crest).
  // The keeper is a faceless gold figure with four poses: ready, and a dive LEFT, MIDDLE or RIGHT (data-pose on .cmKeeper,
  // css/chamberMen.css shows one). .cmNet bulges where the ball hits on a goal (.cmGoal.is-goal, --cm-hit-x/--cm-hit-y).
  // Same coordinates as the stand-in: zones at ZONE_X, the keeper stands at y 92, the ball sits on the spot at y 132.
  const CM_GOAL_ART=`<defs>
<linearGradient id="cmGoldV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5612"/><stop offset=".28" stop-color="#ffe9a3"/><stop offset=".5" stop-color="#f2c45b"/><stop offset=".78" stop-color="#b8861f"/><stop offset="1" stop-color="#5c400d"/></linearGradient>
<linearGradient id="cmGoldH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5612"/><stop offset=".3" stop-color="#ffe9a3"/><stop offset=".55" stop-color="#f2c45b"/><stop offset="1" stop-color="#6b4a12"/></linearGradient>
<linearGradient id="cmMouth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14100a"/><stop offset="1" stop-color="#0b0906"/></linearGradient>
<linearGradient id="cmTurf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3a1f"/><stop offset="1" stop-color="#0d1d0f"/></linearGradient>
<linearGradient id="cmKit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".35" stop-color="#f2c45b"/><stop offset=".75" stop-color="#c8922f"/><stop offset="1" stop-color="#7a5612"/></linearGradient>
<radialGradient id="cmBallG" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2ebdd"/><stop offset="1" stop-color="#b9ae98"/></radialGradient>
<g id="cmFig"><path d="M-6 2 L-10 23 M6 2 L10 23" stroke="#d9a83a" stroke-width="6.5" stroke-linecap="round" fill="none"/><path d="M-14 24.5 h7 M7 24.5 h7" stroke="#14100a" stroke-width="3.4" stroke-linecap="round"/><rect x="-10.5" y="-24" width="21" height="29" rx="8" fill="url(#cmKit)" stroke="#5c400d" stroke-width=".9"/><path d="M-10 -7 H10" stroke="#14100a" stroke-width="2.2"/><circle cx="0" cy="-32" r="6.6" fill="url(#cmKit)" stroke="#5c400d" stroke-width=".9"/></g>
</defs>
<rect x="18" y="16" width="264" height="102" fill="url(#cmMouth)"/>
<g class="cmNet">
<path class="cmNetBack" d="M34 28 H266 V108 H34 Z"/>
<path class="cmNetMesh" d="M18 16 L34 28 M282 16 L266 28 M18 118 L34 108 M282 118 L266 108 M54 28 V108 M74 28 V108 M94 28 V108 M114 28 V108 M134 28 V108 M150 28 V108 M166 28 V108 M186 28 V108 M206 28 V108 M226 28 V108 M246 28 V108 M34 41 H266 M34 54 H266 M34 68 H266 M34 81 H266 M34 95 H266 M18 40 L34 49 M18 64 L34 70 M18 90 L34 89 M282 40 L266 49 M282 64 L266 70 M282 90 L266 89 M54 16 L54 28 M94 16 L94 28 M134 16 L134 28 M166 16 L166 28 M206 16 L206 28 M246 16 L246 28"/>
</g>
<rect x="0" y="118" width="300" height="20" fill="url(#cmTurf)"/>
<path d="M0 118.5 H300" stroke="#f2ebdd" stroke-width="1.6"/>
<path d="M60 138 Q150 126 240 138" fill="none" stroke="#f2ebdd" stroke-width="1.2"/>
<circle cx="150" cy="132" r="1.6" fill="#f2ebdd"/>
<g class="cmFrame">
<rect x="12" y="10" width="9" height="110" rx="2" fill="url(#cmGoldV)" stroke="#4a3309" stroke-width=".8"/>
<rect x="279" y="10" width="9" height="110" rx="2" fill="url(#cmGoldV)" stroke="#4a3309" stroke-width=".8"/>
<rect x="12" y="10" width="276" height="9" rx="2" fill="url(#cmGoldH)" stroke="#4a3309" stroke-width=".8"/>
<path d="M15 12.4 H285 M14.6 13 V117 M281.6 13 V117" stroke="#fff6d2" stroke-width=".9"/>
<rect x="9" y="117" width="15" height="5" rx="1.5" fill="#1a150d" stroke="#d4a017" stroke-width=".8"/>
<rect x="276" y="117" width="15" height="5" rx="1.5" fill="#1a150d" stroke="#d4a017" stroke-width=".8"/>
</g>
<circle class="cmHit" cx="0" cy="0" r="10"/>`;
  const CM_KEEPER_ART=`<ellipse class="cmShadow" cx="0" cy="26" rx="15" ry="2.6"/>
<g class="cmPose" data-for="ready"><path class="cmLimb" d="M-9 -18 L-23 -6 M9 -18 L23 -6"/><circle class="cmGlove" cx="-24" cy="-5" r="4.4"/><circle class="cmGlove" cx="24" cy="-5" r="4.4"/><use href="#cmFig"/></g>
<g class="cmPose" data-for="M" transform="translate(0 -9)"><path class="cmLimb" d="M-8 -20 L-17 -46 M8 -20 L17 -46"/><circle class="cmGlove" cx="-18" cy="-48" r="4.6"/><circle class="cmGlove" cx="18" cy="-48" r="4.6"/><use href="#cmFig"/></g>
<g class="cmPose" data-for="L" transform="translate(6 -4) rotate(-64)"><path class="cmLimb" d="M-5 -21 L-9 -50 M5 -21 L7 -50"/><circle class="cmGlove" cx="-9.5" cy="-52" r="4.6"/><circle class="cmGlove" cx="7.5" cy="-52" r="4.6"/><use href="#cmFig"/></g>
<g class="cmPose" data-for="R" transform="translate(-6 -4) rotate(64)"><path class="cmLimb" d="M5 -21 L9 -50 M-5 -21 L-7 -50"/><circle class="cmGlove" cx="9.5" cy="-52" r="4.6"/><circle class="cmGlove" cx="-7.5" cy="-52" r="4.6"/><use href="#cmFig"/></g>`;
  const CM_BALL_ART=`<g class="cmBallArt"><circle r="7.6" fill="url(#cmBallG)" stroke="#2a2418" stroke-width=".9"/><path d="M0 -2.8 L2.7 -.9 L1.7 2.3 H-1.7 L-2.7 -.9 Z" fill="#1a150d"/><path d="M0 -2.8 V-7.4 M2.7 -.9 L7.1 -2.2 M1.7 2.3 L4.4 6 M-1.7 2.3 L-4.4 6 M-2.7 -.9 L-7.1 -2.2" stroke="#1a150d" stroke-width=".9" fill="none"/><path d="M-1.6 -7.3 L1.6 -7.3 L0 -6 Z M6.4 -3.8 L7.5 -.6 L6 -1.4 Z M-6.4 -3.8 L-7.5 -.6 L-6 -1.4 Z M3.2 6.7 L5.6 4.6 L4 4.9 Z M-3.2 6.7 L-5.6 4.6 L-4 4.9 Z" fill="#1a150d"/></g>`;
  function cmsGoal(){
    const svg=cmsSvg("svg",{class:"cmGoal",viewBox:"0 0 300 160",role:"img","aria-label":"The goal: left, middle and right"});
    svg.innerHTML=CM_GOAL_ART;
    const keeper=cmsSvg("g",{class:"cmKeeper","data-pose":"ready"});keeper.innerHTML=CM_KEEPER_ART;
    const ball=cmsSvg("g",{class:"cmBall"});ball.innerHTML=CM_BALL_ART;
    svg.append(keeper,ball);
    // r89: the box the 3D goal (js/chamberMenScene3d.js) shares with the SVG; scene stays null when the SVG plays alone.
    const box=cmsEl("div","cmGoalBox");box.append(svg);
    return {box,svg,keeper,ball,hit:svg.querySelector(".cmHit"),scene:null};
  }
  // r89 Chamber Men in 3D: mounted under the loading screen (Reus Gate), so the stage shows with the 3D goal already drawn.
  // r90 Light (Nik 2026-11-08: "3D light for Chamber Men is a guarantee"): with WebGL2 a slow scene is never given up for
  // the drawn goal. The loading screen stays until the scene has drawn. If the rival's lock-in starts the pick clock first,
  // the stage shows with the picks live and the goal box holding a loading panel (cm3d-wait: never the drawn goal, never a
  // flat kick), and the scene takes the box when it lands, already at the lineup and any revealed kick's end pose (cmsSync).
  // The drawn goal plays only with no WebGL2, the kill switch CMS_CHAMBER_MEN_3D="off", a scene that failed (its files
  // are fetched once more first) or one still not in after SCENE_CAP_MS.
  const SCENE_CAP_MS=90000;
  // goal.dropScene() is kept for callers that give up on the scene outright (the drawn goal shows at once).
  function cmsScene(goal){
    if(root.CMS_CHAMBER_MEN_3D==="off")return Promise.resolve(null);
    // settled: the mount has answered (a scene or none); a box never waits after that (Codex #1325: no WebGL2 answers null
    // before the rival's pick arrives, and the panel would hide the drawn goal until the cap).
    let late=false,settled=false,cut=null;
    // BUGS hunt BUG-05: a scene given up is aborted, not only flagged: its downloads stop and the mount builds nothing more.
    const stop=typeof root.AbortController==="function"?new root.AbortController():null;
    const wait=on=>{goal.box.classList.toggle("cm3d-wait",Boolean(on));};
    const giveUp=()=>{late=true;wait(false);try{stop?.abort();}catch(_error){}};
    const dropped=new Promise(resolve=>{cut=resolve;});
    goal.dropScene=()=>{if(!goal.scene)giveUp();cut(null);};
    // The clock started before the scene: the box waits for it (the step calls this when it shows the stage early).
    goal.awaitScene=()=>{if(!goal.scene&&!late&&!settled)wait(true);};
    const script=()=>cmsLoad("chamber-men-3d","js/chamberMenScene3d.js",()=>Boolean(root.CareerModeChamberMen3d));
    const made=script().catch(()=>late?false:script()).then(ok=>ok&&!late?root.CareerModeChamberMen3d.mount(goal.svg,{clubs:goal.clubs,signal:stop?.signal}):null).then(scene=>{
      settled=true;
      if(!scene){wait(false);return null;}
      if(late){try{scene.dispose();}catch(_error){}return null;}
      goal.scene=scene;cmsSync(goal);wait(false);return scene;
    },()=>{settled=true;wait(false);return null;});
    return Promise.race([made,dropped,cmsWait(SCENE_CAP_MS).then(()=>{if(!goal.scene)giveUp();return null;})]);
  }
  // A scene that mounts late takes the lineup on screen and, when a kick was revealed while it loaded, that kick at its end
  // pose (its words are already up), never a fresh run-up.
  function cmsSync(goal){
    const st=goal.state||{},scene=goal.scene;if(!scene)return;
    try{
      if(st.lineup&&goal.clubs&&scene.lineup)scene.lineup({taker:goal.clubs[st.lineup.shooter],keeper:goal.clubs[cmsOther(st.lineup.shooter)],round:st.lineup.round});
      if(st.kick)scene.kick({...st.kick,animate:false});
    }catch(_error){}
  }
  // Before a kick: keeper back in the middle and ready, ball on the spot, the net still.
  function cmsReset(goal){
    goal.svg.classList.remove("is-goal","is-save","is-flying");goal.keeper.dataset.pose="ready";goal.scene?.reset();
    goal.state={...goal.state,kick:null};
    cmsPlace(goal.keeper,ZONE_X.M,92,false);cmsPlace(goal.ball,ZONE_X.M,132,false);
  }
  // r89 broadcast: who is on the pitch for kick n (the shooter's club takes it, the rival's keeper is in goal).
  function cmsLineup(goal,shooter,round){
    goal.state={...goal.state,lineup:{shooter,round}};
    const c=goal.clubs;if(!c||!goal.scene?.lineup)return;
    goal.scene.lineup({taker:c[shooter],keeper:c[cmsOther(shooter)],round});
  }
  const cmsCylText=(role,live)=>`${NAMES[role]}'s cylinder: ${live} live ${live===1?"round":"rounds"}`;
  function cmsPlace(node,x,y,animate){node.style.transition=animate?"transform 900ms cubic-bezier(.2,.8,.2,1)":"none";node.setAttribute("transform",`translate(${x} ${y})`);node.style.transform=`translate(${x}px, ${y}px)`;}
  // The back buttons are .cmBack, never .backButton: the app's smart back (js/screens.js) takes every .backButton click
  // before the button hears it, and this button must leave the step itself.
  function cmsBuild(ctx){
    const doc=cmsDoc();cmsRemove();
    const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Chamber Men");stage.style.visibility="hidden";
    const shell=cmsEl("div","cmShell");
    // The kick counter: "Round 3 of 7 · Daniel shoots".
    // r89 broadcast layout (Nik 2026-11-04, option A): the title sits in the header line, so the pitch gets the height.
    const header=cmsEl("div","cmHeader"),title=cmsEl("h2","cmTitle","Chamber Men");
    header.append(cmsEl("span","",`Season ${ctx.season}`),title,cmsEl("span","cmRound","Round 1 of 7 · Daniel shoots"));
    const board=cmsEl("div","cmBoard"),sides={};
    for(const role of ROLES){
      const side=cmsEl("div","cmSide"),goals=cmsEl("div","cmGoals","0"),cyl=cmsEl("div","cmCylinder"),chambers=[];
      for(let i=0;i<7;i+=1){const c=cmsEl("span","cmChamber");c.setAttribute("aria-hidden","true");chambers.push(c);cyl.append(c);}
      // r90 LOOK L24: the cylinder count is no longer under GOALS (it read as part of the shootout score); it sits in the
      // strip under the controls, named for its owner: "Nik's cylinder: 3 live rounds".
      const label=cmsEl("span","cmCylLabel",cmsCylText(role,0));
      side.append(cmsEl("div","cmName",NAMES[role]),goals,cyl);sides[role]={side,goals,chambers,label};
    }
    const cylStrip=cmsEl("p","cmCylStrip");cylStrip.append(sides.playerOne.label,sides.playerTwo.label);
    board.append(sides.playerOne.side,cmsEl("div","cmVs","GOALS"),sides.playerTwo.side);
    const goal=cmsGoal();goal.clubs=ctx.clubs||null;const status=cmsEl("p","cmStatus","");status.setAttribute("aria-live","polite");
    // Whose turn it is, in big letters: YOU SHOOT / YOU KEEP (GOAL, SAVED or MISSED while a kick is shown), the rival's part
    // and the kick counter. data-turn is shoot, keep, reveal or done.
    const turn=cmsEl("div","cmTurn"),turnHead=cmsEl("div","cmTurnHead","YOU SHOOT"),turnSub=cmsEl("div","cmTurnSub",""),turnCount=cmsEl("div","cmTurnCount","");
    turn.append(turnHead,turnSub,turnCount);turn.dataset.turn="shoot";
    // Only the row of this manager's part is shown: "Pick your shot" when he shoots, "Pick your dive" when he keeps.
    const picks=cmsEl("div","cmPicks"),rows={};
    for(const [kind,label] of [["shot","Pick your shot"],["dive","Pick your dive"]]){
      const row=cmsEl("div","cmRow"),choices=cmsEl("div","cmChoices"),buttons={};row.dataset.kind=kind;
      for(const side of ["L","M","R"]){const b=cmsEl("button","cmChoice",SIDE_WORD[side]);b.type="button";b.setAttribute("aria-pressed","false");b.dataset.kind=kind;b.dataset.side=side;
        b.prepend(cmsAimMark(side));buttons[side]=b;choices.append(b);}
      row.append(cmsEl("div","cmRowLabel",label),choices);rows[kind]={row,buttons};picks.append(row);
    }
    rows.dive.row.hidden=true;
    const clock=cmsEl("div","cmClock","");
    const actions=cmsEl("div","cmActions");
    const lock=cmsEl("button","menuButton cmLock","LOCK IN");lock.type="button";
    const next=cmsEl("button","menuButton cmNext","SPIN THE CYLINDER");next.type="button";next.hidden=true;
    const back=cmsEl("button","cmBack","BACK TO SHOWDOWN HOME");back.type="button";
    actions.append(lock,next,back);
    const lines=cmsEl("ul","cmLines");lines.hidden=true;
    // r89 broadcast layout (Nik 2026-11-04, option A): the score, then the pitch across the whole width, then the controls (turn,
    // status, clock, picks, LOCK IN) underneath, laid out so the clock and LOCK IN are on screen from the first view on a phone
    // with its browser bars and at 1280x800 and 1366x768 (Fable F17-07): nobody scrolls during a kick, and nothing covers anything.
    const play=cmsEl("div","cmPlay"),pitch=cmsEl("div","cmPitch"),controls=cmsEl("div","cmControls");
    pitch.append(board,goal.box);controls.append(turn,status,clock,picks,lines,actions,cylStrip);play.append(pitch,controls);
    shell.append(header,play);stage.append(shell);doc.body.append(stage);
    cmsReset(goal);
    return {stage,round:header.querySelector(".cmRound"),sides,goal,status,turn,turnHead,turnSub,turnCount,picks,rows,clock,lock,next,back,lines,cylStrip};
  }

  // On true the screen stays (SPIN THE CYLINDER held down) until the caller has the roulette on screen and closes it, so the
  // dashboard never shows in between; the roulette's loading screen and stage stand above it.
  // Runs this season's Chamber Men for this manager. io = {firestore, sdk (doc, runTransaction, serverTimestamp, onSnapshot?),
  // rivalryId, sessionId, deviceId, now() (server time), resync?}. Resolves true when the roulette may run (all 14 kicks are in
  // and this manager pressed SPIN THE CYLINDER, or the game does not apply), false when he went back to Showdown Home or the
  // step could not run (the window stays shut and the dashboard says why; tapping again comes back here).
  function cmsRun(ctx,io){
    if(running)return running;
    wentHome=false;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();const gen=runGen;
    // BACK TO SHOWDOWN HOME opens Showdown Home, as the roulette's does (rrsRunBeforeTransfers). Closing the stage alone left the
    // screen underneath (Club Assignment in season 1, from Career Start) with HOME locked, so CONTINUE CAREER was out of reach.
    running=cmsRunNow(ctx,io).then(go=>{if(!go)cmsClose();return go;},error=>{cmsClose();throw error;}).then(go=>{if(gen!==endGen){wentHome=true;cmsClose();return false;}if(!go&&wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);return go;}).finally(()=>{running=null;});
    return running;
  }
  async function cmsRunNow(ctx,io){
    if(!cmsApplies(ctx))return true;
    if(!await cmsEnsure()||cmsEnded())return false;
    // This phone already saw this season's result and went on: straight to the roulette.
    if(cmsIsDone(ctx))return true;
    for(;;){
      if(cmsEnded())return false;
      const result=await cmsPlay(ctx,io);
      if(result==="ended"||cmsEnded())return false;
      if(result==="continue"){cmsMarkDone(ctx);return true;}
      if(result==="back"){wentHome=true;return false;}
      const go=await cmsAskRetry(result);
      if(cmsEnded())return false;
      if(!go){wentHome=true;return false;}
    }
  }
  // A fault: TRY AGAIN or Showdown Home, on the stage itself (no card over anything).
  function cmsAskRetry(error){
    if(cmsEnded())return Promise.resolve(false);
    return new Promise(resolve=>{
      askEnd=()=>{askEnd=null;cmsRemove();resolve(false);};
      const doc=cmsDoc();cmsRemove();cmsLoadingOff();
      const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Chamber Men could not load");
      const shell=cmsEl("div","cmShell"),actions=cmsEl("div","cmActions");
      const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);
      shell.append(cmsEl("div","cmHeader","Chamber Men"),cmsEl("h2","cmTitle","Chamber Men could not load"),cmsEl("p","cmStatus",quota||"Check the connection and try again. Every pick already sent is kept."));
      const retry=cmsEl("button","menuButton","TRY AGAIN");retry.type="button";retry.addEventListener("click",()=>{askEnd=null;retry.disabled=true;resolve(true);});
      const back=cmsEl("button","cmBack","BACK TO SHOWDOWN HOME");back.type="button";back.addEventListener("click",()=>{askEnd=null;back.disabled=true;resolve(false);});
      actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
    });
  }
  // r100 FZ1 (Fable FX2-03, FY2, FZ1): one locked letter per kick for this page ({rivalryId, showdown, season, role, kick,
  // letter}; showdown: the Showdown's confirmedAtMs, r100 FZ2-02). It is set when a send starts (LOCK IN, or the clock's '-'),
  // and every later send of that kick, LOCK IN or the clock, in this screen or one opened again after BACK or TRY AGAIN, sends
  // the same letter: a plain update still queued in the SDK can never be raced by another side. It ends when the server takes
  // the letter (r100 FZ2-02: any queued copy is then refused for the revision), when the kick moves on, or when the server
  // refuses the letter itself (a permission refusal of the transaction, made on the record as it is now: the late rule), so
  // the clock's '-' then goes; the queued copy is refused by the same rule. A failure that is no answer (offline) keeps it.
  // (A letter the phone itself sees as late goes as '-' in cmsSendPlain and cmsSendOnce, the lock's letter or not.)
  let cmsLocked=null;
  // r100 FZ1-02 / FZ2-01 / FZ2-03: the server time checks of returns to the page, while they are on their way (each let go
  // after CHECK_KEEP_MS, FZ2-04). Kept for the page, not one screen: a screen opened again (BACK, TRY AGAIN) follows every
  // one still on its way, as the screen that started it does. cmsSlept: the page was hidden since the last check started; a
  // return while no screen is up (the TRY AGAIN card, Showdown Home, the loading cover) starts no check, so the next screen
  // starts it. cmsOnReturn: the screen up now starts a check when the page is shown again. r100 FZ3-01: a return that no screen
  // checked marks cmsSlept itself (a screen opened and closed while the page was hidden had cleared it; a page born hidden had
  // no hide to mark).
  // r101 OR-5 (Opus review of #1685): a check let go after CHECK_KEEP_MS that then lands (a token refresh slower than 15 s) still
  // corrects the time; a screen opened after it was let go set its clock on the stale time and never heard of it. Such checks
  // are kept as late checks until one lands: a screen opened meanwhile follows them for a rebuild only (no hold), as the screen
  // that started them does (FX2-01). Any check landing ends the late ones (the time has been corrected).
  const cmsTimeChecks=new Set(),cmsLateChecks=new Set();
  let cmsSlept=false,cmsOnReturn=null;
  function cmsCheckTime(io){
    cmsSlept=false;
    const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{});
    cmsTimeChecks.add(check);check.then(()=>{cmsTimeChecks.delete(check);cmsLateChecks.clear();});
    cmsWait(CHECK_KEEP_MS).then(()=>{if(cmsTimeChecks.delete(check))cmsLateChecks.add(check);});
    return check;
  }
  try{const doc=cmsDoc();doc&&doc.addEventListener?.("visibilitychange",()=>{if(doc.visibilityState==="hidden"){cmsSlept=true;return;}if(cmsOnReturn)cmsOnReturn();else cmsSlept=true;});}catch(_error){}
  // One screen session: "continue", "back", or an error object.
  function cmsPlay(ctx,io){
    return new Promise(resolve=>{
      const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
      cmsLoadingOn();
      const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
      // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
      // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
      // screen stops being shown.
      let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,refusedSends=0,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
      const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
      const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.showdown===ctx.confirmedAtMs&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
      // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
      // set back would hold LOCK IN and the timeout for as long as it went back).
      const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
      // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
      const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
      const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);if(cmsOnReturn===onReturn)cmsOnReturn=null;try{stop&&stop();}catch(_error){}resolve(value);};
      const endNow=()=>end("ended");playEnd=endNow;
      const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
      // ---- drawing ----
      // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
      const drawBoard=upTo=>{
        const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
        for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
        for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
        for(const role of ROLES){
          ui.sides[role].goals.textContent=String(score[role]);
          // A manager's own cylinder is loaded by the rival's goals.
          const live=score[cmsOther(role)];
          ui.sides[role].label.textContent=cmsCylText(role,live);
        }
        return score;
      };
      const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
      const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
      const kickWords=kick=>{
        const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
        const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
        const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
        return {line:`${where} · ${keeperWords}`,result};
      };
      const showKick=(kick,animate)=>{
        const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
        const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
        // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
        const strike=()=>{
          if(finished)return;
          g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
          g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
          g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
          g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
          // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
          // shows the kick's end pose, as the words already say.
          const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
          g.scene?.kick({...k3,animate:animate&&sceneAtStart});
        };
        const sceneAtStart=Boolean(g.scene);
        cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
        if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
        const words=kickWords(kick);
        // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
        const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
        ui.round.textContent=counter(kick.kick);
        const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
        const tell=()=>{
          if(finished||token!==kickToken)return;
          setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
          ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
        };
        if(wait){
          setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
          ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
          root.setTimeout(tell,wait);
        }else tell();
        // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
        showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
      };
      // Shows the newly finished kicks one after the other, then carries on.
      const revealFrom=(from,kicks)=>{
        // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
        clock=null;ui.clock.textContent="";
        if(from>=kicks.length){revealing=null;render();return;}
        drawBoard(from+1);showKick(kicks[from],true);
        revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
      };
      const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
      const setChoices=(enabled,picked)=>{
        for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
          b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(locked());
        }
        ui.lock.disabled=!enabled||!(sel||locked());
      };
      const showResult=()=>{
        if(resultShown)return;resultShown=true;
        const score=drawBoard(KICKS),chambers=engine.cylinders(record);
        cmsKeep(ctx,record);
        ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
        setTurn("done","FULL TIME","7 shots each","");
        // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
        const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
        ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
        ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
        ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
      };
      // ---- the state machine ----
      const render=()=>{
        if(finished||!record||revealing)return;
        const progress=engine.progress(record),kicks=engine.kicksOf(record);
        if(shown<progress.done){
          // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
          if(first){shown=progress.done;}
          else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
        }
        first=false;
        drawBoard(shown);
        if(progress.complete){showResult();return;}
        const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
        const mineSent=progress.sent[me],theirsSent=progress.sent[other];
        ui.round.textContent=counter(n);
        if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
        setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
        showRow(part);
        if(mineSent>=n){
          // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
          clock=null;ui.clock.textContent="";
          const letter=record[me][n-1];
          setChoices(false,letter);
          ui.status.className="cmStatus";
          ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
          return;
        }
        // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
        // been shown on this phone); a screen opened mid-kick starts its clock now.
        const lock=locked();if(lock&&lock.kick!==n)cmsLocked=null;
        if(selKick!==n){selKick=n;sel=null;clock=null;}
        if(lock&&lock.kick===n&&!sel&&lock.letter!==engine.timeout)sel=lock.letter;
        // r101 OR-1: the clock locked the kick on '-' (send() clears the chosen side): no side shows pressed; the words say time is up.
        const timeUp=Boolean(lock&&lock.kick===n&&lock.letter===engine.timeout);
        // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
        // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
        // still gets its time, never more than KICK_MS on top of the shared deadline.
        // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
        // holds a stale time until then); the clock is set from the corrected time once it lands.
        if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
        setChoices(!sending,sel);
        ui.status.className="cmStatus";
        // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
        // F17-03: no clock until the rival locks in, and it says so.
        const theirPart=shooting?"dive":"shot";
        ui.status.textContent=notice&&steady()<notice.until?notice.text:timeUp?"Time is up.":theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
        if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
        if(clock){
          const left=Math.max(0,clock.deadline-now());
          ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
          if(left<=0&&!resyncing)send(true);
        }else ui.clock.textContent="";
      };
      const send=timedOut=>{
        if(sending||finished||timedOut&&steady()-lastSendFail<Math.min(SEND_BACKOFF_MAX_MS,SEND_RETRY_MS*2**Math.max(0,refusedSends-1)))return;
        const kick=engine.progress(record).done+1;
        if(engine.nextKick(record,me)!==kick)return;
        // r100 FZ1: the kick's locked letter, if any, is the one sent (LOCK IN or the clock); otherwise this send locks it.
        const lock=locked(),keep=lock&&lock.kick===kick?lock.letter:null;
        if(!timedOut&&!sel&&!keep)return;
        const letter=keep||engine.pick(timedOut?null:sel),mine=keep?lock:{rivalryId:ctx.rivalryId,showdown:ctx.confirmedAtMs,season:ctx.season,role:me,kick,letter};
        cmsLocked=mine;sel=letter===engine.timeout?null:letter;
        sending=true;setChoices(false,sel);
        cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
          sending=false;refusedSends=0;
          // r100 FZ2-02: the letter is on the record: the lock has done its work.
          if(result&&result.ok&&cmsLocked===mine)cmsLocked=null;
          if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
          if(result&&result.record&&!behind(result.record)){record=result.record;}
          render();
        },error=>{
          sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
          // r100 FZ1: the server refused the letter itself (the transaction's permission refusal, on the record as it is now): the
          // lock ends and the clock's '-' goes next. Any other failure keeps it.
          if(/permission/i.test(String(error&&error.code||""))){if(cmsLocked===mine)cmsLocked=null;refusedSends+=1;}
          // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
          // r101 OR-1: a '-' is sent again by the clock, so its notice never asks for LOCK IN.
          if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:letter===engine.timeout?"Time is up. Trying again.":"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
          render();
        });
      };
      // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
      // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
      // stays the shared one.
      let stageShown=false;
      const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
      const onData=data=>{
        if(finished)return;
        const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
        if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
        // Never step back: a late delivery older than what this phone already wrote is ignored.
        if(behind(next))return;
        record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
        // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
        if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
        render();
      };
      // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
      // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
      // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
      // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
      // r100 FY2-01: any check that lands drops the clock (an older return's check can correct the time after a newer return's
      // cap set the clock on the stale one); only the newest return ends the hold, so while it still checks no clock is set.
      const follow=check=>{const seq=++resyncSeq;resyncing=true;let checked=false;check.then(()=>{checked=true;});
        const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
        Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
      const onReturn=()=>{if(!finished)follow(cmsCheckTime(io));};
      cmsOnReturn=onReturn;
      // r100 FZ1-02 / FZ2-01 / FZ2-03: opened after a return that no screen checked, or while returns' checks are on their way:
      // the same hold for each (oldest first, so the newest ends it), then the clock from the corrected time.
      if(cmsSlept)cmsCheckTime(io);
      for(const check of cmsTimeChecks)follow(check);
      // r101 OR-5: a check let go before this screen opened may still land: the clock is then set again from the corrected time.
      for(const check of cmsLateChecks)check.then(()=>{if(finished)return;clock=null;render();});
      // ---- input ----
      for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
      ui.lock.addEventListener("click",()=>send(false));
      ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
      ui.back.addEventListener("click",()=>end("back"));
      const timer=root.setInterval(render,TICK_MS);
      root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
      Promise.resolve().then(async()=>{
        const unsubscribe=await cmsWatch(io,ctx,onData,fail);
        if(finished){try{unsubscribe();}catch(_error){}return;}
        stop=unsubscribe;
      }).catch(fail);
    });
  }
  function cmsActive(){return Boolean(running);}

  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["chamber-men"]=()=>{memo.clear();cmsLocked=null;};}catch(_error){}
  return Object.freeze({contractVersion:1,feature:"cms-chamber-men-step",stageId:STAGE_ID,collection:COLLECTION,objectType:OBJECT_TYPE,doneKey:DONE_KEY,keptKey:KEPT_KEY,
    pickMs:PICK_MS,kickMs:KICK_MS,applies:cmsApplies,ensure:cmsEnsure,record:cmsRecord,send:cmsSend,readRecord:cmsReadRecord,cylinders:cmsCylinders,
    run:cmsRun,close:cmsClose,end:cmsEnd,active:cmsActive,wentHome:()=>wentHome,markDone:cmsMarkDone,isDone:cmsIsDone});
});

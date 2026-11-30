(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeV10Setup=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";

  // JOB-26 (G-13 part 2c): Team V's look (pinned 5e05a1f) on the most fragile screens: Start/Join (createShowdown)
  // and the League wheel (the Club packs moved to Team V's full Club Assignment in job 34: js/clubScreenV10.js).
  // SKIN ONLY. This file never writes product text, never sets disabled/hidden,
  // never adds click handlers to product controls and never removes or moves a product node. It adds one class to the
  // screen, one html data attribute, decorative aria-hidden art, and highlight classes that follow the result the
  // product code has already shown (which comes from the shared Setup provider). The animation shows, it never picks.
  const BASE="visual-assets/v10_1/";
  const EVENT="career-mode-screen-shown";
  const STYLE=Object.freeze(["v10-setup-ui","css/v10Setup.css"]);
  const SKIN_CLASS="v26Skin";
  const HTML_ATTR="v10Setup";
  // r61: Showdown Home (dashboard) has no Team V screen yet, so it wears the Start skin's stadium and kit meanwhile.
  const SCREENS=Object.freeze({createShowdown:"start",leagueWheelScreen:"league",dashboard:"start"});
  // r100 B7: the old phone heroes (OVL_SJ/OVL_LEAGUE_*_PHONE_V1) are gone. Their art layer was hidden at every phone size
  // (the clubhouse rooms paint both men) and its source never matched on desktop, so it only cost four downloads.
  // Every id start-join/TRUTH.md (5e05a1f) says must survive, plus the wheel and pack ids product code and the
  // two-manager browser journey read. The contract checks they still exist after a mount.
  const TRUTH_IDS=Object.freeze(["newShowdown","createShowdown","createShowdownScreenTitle","showdownName","managerOne","managerTwo","roundAmount","onlineShowdownSetupNote","onlinePlayerIdentityOverlay","onlinePlayerIdentityBadge","onlinePlayerIdentitySettingsPanel","startShowdown","productionSharedJourneyEntryOverlay","startSharedShowdown","continueSharedSetupGate","sharedJourneyLeagueLockNote","spinLeague","openClubPack","persistentNikDanielPairPanel","persistentNikDanielPairCode","sparkRemoteJoiningOverlay","settingsContent","settingsOverlay","sparkConnectedAccountPanel","sparkPrivatePairingPanel","sparkPrivatePairingCodeInput"]);
  const SETUP_IDS=Object.freeze(["leagueWheelScreen","leagueWheel","selectedLeague","leagueStateNote","spinLeague","clubWheelScreen","clubAssignmentLeague","clubPackStatus","clubCardOne","clubCardTwo","clubPlayerOne","clubPlayerTwo","clubNameOne","clubNameTwo","clubCardStateOne","clubCardStateTwo","clubRivalryConfirmation","openClubPack","continueClubAssignment","clubAssignmentBack","createShowdown","roundAmount","startShowdown"]);
  // data/leagues.js order and names; used only when the app's own leagues list is not in scope (Node contract).
  const LEAGUES=Object.freeze([["premier_league","Premier League"],["laliga","LaLiga"],["bundesliga","Bundesliga"],["serie_a","Serie A"],["ligue_1","Ligue 1"]].map(([id,name])=>Object.freeze({id,name})));
  const SPIN_FALLBACK_MS=4300;

  // ---- pure helpers (the contract runs these directly) ----
  function v26LeagueList(){
    try{if(typeof leagues!=="undefined"&&Array.isArray(leagues)&&leagues.length)return leagues;}catch(_error){}
    return LEAGUES;
  }
  const v26Norm=value=>String(value==null?"":value).replace(/\s+/g," ").trim().toLowerCase();
  // The league the product is showing in #selectedLeague, or null for any non-result text ("Spin to select league",
  // "SPINNING...", "Shared league wheel ready", ...). Never guesses: only an exact league name counts.
  function v26LeagueFromText(text,list=v26LeagueList()){
    const shown=v26Norm(text);
    if(!shown)return null;
    const hit=list.find(league=>league&&(v26Norm(league.name)===shown||v26Norm(league.id)===shown));
    return hit?hit.id:null;
  }
  function v26LeagueIdForItem(text,list=v26LeagueList()){return v26LeagueFromText(text,list);}
  // Index of the wheel item under the fixed pointer for an inline "rotate(Xdeg)" transform (items sit every 72deg,
  // item i at i*72deg, and the app rotates the track by -index*72 to bring a league to the top). Null when unknown.
  function v26TopIndex(transform,count=5){
    const match=/rotate\(\s*(-?\d+(?:\.\d+)?)deg\s*\)/.exec(String(transform||""));
    if(!match||!count)return null;
    const step=360/count,angle=((Number(match[1])%360)+360)%360;
    return ((count-Math.round(angle/step))%count+count)%count;
  }
  // ---- browser binding ----
  const v26Doc=()=>root.document||null;
  const v26Byid=id=>{const doc=v26Doc();return doc?doc.getElementById(id):null;};
  const v26Screens=()=>root.CareerModeV10Screens||null;
  const FRAMES=Object.freeze(Object.fromEntries(Object.entries(SCREENS).map(([id,skin])=>[id,Object.freeze({screen:id,skin})])));
  const live=new Map();
  let installed=false,lastShown=null,screenObserver=null;

  function v26Report(context,error){
    if(root.console&&typeof root.console.warn==="function")root.console.warn(`[Career Mode Showdown] ${context}`,error);
  }
  function v26Reduced(){
    try{
      if(root.ShowdownMotion&&typeof root.ShowdownMotion.isReducedMotion==="function")return root.ShowdownMotion.isReducedMotion();
      if(typeof root.isReducedMotionPreferred==="function")return root.isReducedMotionPreferred();
      return typeof root.matchMedia==="function"&&root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }catch(_error){return false;}
  }
  function v26Make(tag,className){const node=v26Doc().createElement(tag);if(className)node.className=className;node.setAttribute("aria-hidden","true");node.dataset.v26Decor="true";return node;}
  function v26Observe(state,target,options,fn){
    if(!target||typeof root.MutationObserver!=="function")return;
    const observer=new root.MutationObserver(()=>{try{fn();}catch(error){v26Report("The setup screen's look could not update.",error);}});
    observer.observe(target,options);state.observers.push(observer);
  }
  function v26Later(state,fn,ms){const timer=root.setTimeout(()=>{state.timers.delete(timer);fn();},ms);state.timers.add(timer);return timer;}

  // League wheel: original league marks on the items, the item under the pointer, and the winner payoff once the
  // product has shown the result and the wheel has stopped.
  function v26LeagueParts(){
    const wheel=v26Byid("leagueWheel"),track=wheel?wheel.querySelector(".wheelTrack"):null;
    return {wheel,track,items:track?Array.from(track.querySelectorAll(".wheelItem")):[],result:v26Byid("selectedLeague")};
  }
  const v26Animating=track=>Boolean(track&&track.dataset&&track.dataset.leagueWheelAnimating==="true");
  function v26Marks(items){
    if(typeof root.applyLeagueMark!=="function")return;
    for(const item of items){
      const id=v26LeagueIdForItem(item.textContent);
      if(id&&item.dataset.leagueMark!=="original")root.applyLeagueMark(item,id);
    }
  }
  function v26Payoff(state,wheel,winner){
    if(v26Reduced()||!wheel)return;
    let flash=wheel.querySelector(".v26Flash"),canvas=wheel.querySelector(".v26Burst");
    if(!flash){flash=v26Make("span","v26Flash");wheel.appendChild(flash);}
    if(!canvas){canvas=v26Make("canvas","v26Burst");wheel.appendChild(canvas);}
    flash.classList.remove("is-active");void flash.offsetWidth;flash.classList.add("is-active");
    if(winner)winner.classList.add("v26-payoff");
    v26Later(state,()=>{flash.classList.remove("is-active");if(winner)winner.classList.remove("v26-payoff");},620);
    if(typeof root.sdBurst==="function"&&typeof canvas.getBoundingClientRect==="function"){
      const box=canvas.getBoundingClientRect();
      if(box.width){canvas.width=Math.round(box.width);canvas.height=Math.round(box.height);root.sdBurst(canvas,box.width/2,box.height*.16,{count:42,duration:700,spread:Math.PI*1.35,speedMin:95,speedMax:270}).catch(()=>{});}
    }
  }
  function v26SyncLeague(state){
    const {wheel,track,items,result}=v26LeagueParts();
    if(!wheel||!track)return;
    v26Marks(items);
    const host=state.host,animating=v26Animating(track);
    host.classList.toggle("v26-spinning",animating);
    const top=animating?null:v26TopIndex(track.style.transform,items.length);
    items.forEach((item,index)=>item.classList.toggle("v26-top",index===top));
    const leagueId=v26LeagueFromText(result?result.textContent:"");
    if(!leagueId){
      state.shownLeague=null;state.sawSpin=state.sawSpin||animating||/SPINNING/i.test(result?result.textContent:"");
      items.forEach(item=>item.classList.remove("v26-selected"));
      delete host.dataset.v26League;
      return;
    }
    // Wait for the result: while the wheel still turns towards it, nothing is highlighted.
    if(animating){state.sawSpin=true;return;}
    const winner=items.find(item=>v26LeagueIdForItem(item.textContent)===leagueId)||null;
    items.forEach(item=>item.classList.toggle("v26-selected",item===winner));
    host.dataset.v26League=leagueId;
    if(state.shownLeague!==leagueId){
      const fresh=state.sawSpin;state.shownLeague=leagueId;state.sawSpin=false;
      if(fresh)v26Payoff(state,wheel,winner);
    }
  }
  function v26BindLeague(state){
    const {track,result}=v26LeagueParts(),sync=()=>v26SyncLeague(state);
    v26Observe(state,result,{childList:true,characterData:true,subtree:true},sync);
    v26Observe(state,track,{attributes:true,attributeFilter:["style","data-league-wheel-animating"]},sync);
    if(track){
      const ended=event=>{if(event.target===track)sync();};
      track.addEventListener("transitionend",ended);state.cleanups.push(()=>track.removeEventListener("transitionend",ended));
    }
    // The shared wheel turns for 4 s and the app then disarms it; this is only a safety net if transitionend is lost.
    v26Observe(state,track,{attributes:true,attributeFilter:["data-league-wheel-animating"]},()=>{if(v26Animating(track))v26Later(state,sync,SPIN_FALLBACK_MS);});
    sync();
  }

  // HO-068: the league wheel stands on the counter lip of Team V's box room. Outside the desktop picture range the wheel's
  // place comes from the live layout, so its bottom edge (viewport px) is published as --box-wb on <html>; css/v10Setup.css
  // places the plate so its lip line meets it. Looks only: nothing in the layout reads it back.
  function v26BoxLip(state){
    const doc=v26Doc(),wheel=v26Byid("leagueWheel"),html=doc&&doc.documentElement;
    if(!wheel||!html||typeof wheel.getBoundingClientRect!=="function"||!html.style)return;
    let frame=0;
    const measure=()=>{frame=0;const r=wheel.getBoundingClientRect();if(r&&r.height>0){html.style.setProperty("--box-wb",Math.round(r.bottom)+"px");html.style.setProperty("--box-wt",Math.round(r.top)+"px");}};
    const queue=()=>{if(frame)return;frame=typeof root.requestAnimationFrame==="function"?root.requestAnimationFrame(measure):(measure(),0);};
    measure();
    if(typeof root.ResizeObserver==="function"){const observer=new root.ResizeObserver(queue);observer.observe(wheel);if(state.host)observer.observe(state.host);state.observers.push(observer);}
    const main=wheel.closest?.("main");
    if(typeof root.addEventListener==="function"){root.addEventListener("resize",queue);state.cleanups.push(()=>root.removeEventListener("resize",queue));}
    if(main&&typeof main.addEventListener==="function"){main.addEventListener("scroll",queue,{passive:true});state.cleanups.push(()=>main.removeEventListener("scroll",queue));}
    state.cleanups.push(()=>{if(frame&&typeof root.cancelAnimationFrame==="function")root.cancelAnimationFrame(frame);html.style.removeProperty("--box-wb");html.style.removeProperty("--box-wt");});
  }

  // r87 HO-049: season chips. Four gold marble chips (1/3/5/10) drawn over the product's own #roundAmount, which stays
  // the value and the keyboard/screen-reader control (it is only visually tucked under the chips). A chip tap writes
  // the value into the select and fires its input/change events exactly as a pick in the list would; the chips then
  // follow whatever value the select holds, also when product code presets it. Each chip shows its option's own words
  // ("3" + "Seasons" from "3 Seasons").
  function v26Seasons(state){
    const select=v26Byid("roundAmount");
    const options=select&&select.options?Array.from(select.options):[];
    if(!options.length||typeof select.after!=="function"||state.host.querySelector(".v26Seasons"))return;
    const row=v26Make("div","v26Seasons"),chips=[];
    for(const option of options){
      const n=Number(option.value)||1,chip=v26Doc().createElement("button");
      chip.type="button";chip.tabIndex=-1;chip.className="v26Season";chip.dataset.value=option.value;
      const num=v26Doc().createElement("b"),word=v26Doc().createElement("span");num.append(String(n));word.append(String(option.text||"").replace(/^\s*\d+\s*/,""));chip.append(num,word);
      chip.addEventListener("click",()=>{
        if(select.disabled||select.value===option.value)return;
        select.value=option.value;
        select.dispatchEvent(new root.Event("input",{bubbles:true}));
        select.dispatchEvent(new root.Event("change",{bubbles:true}));
        sync();
      });
      chips.push(chip);row.appendChild(chip);
    }
    const sync=()=>{chips.forEach(chip=>chip.classList.toggle("is-on",chip.dataset.value===select.value));row.classList.toggle("is-locked",Boolean(select.disabled));};
    select.after(row);
    select.addEventListener("change",sync);state.cleanups.push(()=>select.removeEventListener("change",sync));
    // A preset sets select.value without an event; a light check keeps the chips true while the screen is up.
    const tick=()=>{sync();v26Later(state,tick,300);};
    tick();
  }

  function v26Mount(frame,host){
    const doc=v26Doc();
    if(!frame||!host||!doc)return;
    v26Unmount(host);
    const state={host,skin:frame.skin,observers:[],timers:new Set(),cleanups:[],shownLeague:null,sawSpin:false};
    live.set(host,state);
    host.classList.add(SKIN_CLASS);
    doc.documentElement.dataset[HTML_ATTR]=frame.skin;
    if(frame.skin==="league"){v26BindLeague(state);v26BoxLip(state);}
    if(host.id==="createShowdown"){try{v26Seasons(state);}catch(error){v26Report("The season chips could not load.",error);}}
  }
  function v26Unmount(host){
    const state=host?live.get(host):null;
    if(state){
      live.delete(host);
      state.observers.forEach(observer=>observer.disconnect());
      state.timers.forEach(timer=>root.clearTimeout(timer));
      state.cleanups.forEach(fn=>{try{fn();}catch(_error){}});
      const doc=v26Doc();
      if(doc&&doc.documentElement.dataset[HTML_ATTR]===state.skin)delete doc.documentElement.dataset[HTML_ATTR];
    }
    if(!host)return;
    host.classList.remove(SKIN_CLASS,"v26-spinning");
    delete host.dataset.v26League;
    Array.from(host.querySelectorAll("[data-v26-decor]")).forEach(node=>{if(node.parentNode)node.parentNode.removeChild(node);});
    Array.from(host.querySelectorAll(".v26-top,.v26-selected,.v26-payoff")).forEach(node=>node.classList.remove("v26-top","v26-selected","v26-payoff"));
  }

  // Some product paths show a screen by toggling classes directly (the shared presentation forces the wheels), which
  // skips showScreen and so the loader's screen event. One class observer on the screens repeats that event for them,
  // so the skin mounts and the top bar paints its "setup" lock exactly as after showScreen.
  function v26ActiveScreen(){
    try{if(typeof root.getActiveScreenName==="function")return root.getActiveScreenName()||null;}catch(_error){}
    return null;
  }
  function v26AnnounceScreen(){
    const doc=v26Doc(),screen=v26ActiveScreen();
    if(!doc||!screen||screen===lastShown||typeof root.CustomEvent!=="function")return false;
    doc.dispatchEvent(new root.CustomEvent(EVENT,{detail:{screen}}));
    return true;
  }
  function v26WatchScreens(){
    const doc=v26Doc();
    if(!doc||screenObserver||typeof root.MutationObserver!=="function")return;
    let queued=false;
    screenObserver=new root.MutationObserver(()=>{
      if(queued)return;queued=true;
      Promise.resolve().then(()=>{queued=false;try{v26AnnounceScreen();}catch(error){v26Report("The setup screen's look could not keep up with the screen.",error);}});
    });
    Array.from(doc.querySelectorAll("main > .screen")).forEach(section=>screenObserver.observe(section,{attributes:true,attributeFilter:["class"]}));
  }

  // R98-01 Reus Gate: Select League stays behind the loading screen while the League Roulette board is still being built.
  // Nik 2026-11-26 ("League Roulette always the 3D board, never the old wheel, in every clubhouse"): in a shared Showdown the
  // board is armed (idle, js/leagueRouletteStep.js) as the screen opens, connected or not, so Daniel's WAITING FOR NIK, a
  // reload while waiting and Nik waiting for Daniel open on the 3D board in the clubhouse's V4 room too, never on the plain
  // wheel in the V3 room. Its module is fetched first if this page has not loaded it yet (the screen stays held meanwhile; it
  // is the one the shared presentation loads, so it loads once). The plain wheel stays only where 3D cannot run (no WebGL2,
  // the scene's files fail, a crash), or where the module itself cannot load.
  let leagueStepLoad=null,leagueStepMissing=false;
  // A shared Showdown before its setup is done: the entry's marker, or Daniel's START under way (the new shell opens Select
  // League before the entry marks it).
  function v26SharedLeague(){
    try{const entry=root.CareerModeProductionSharedJourneyEntry;return Boolean(entry&&(entry.isPending?.()===true||entry.isStarting?.()===true));}catch(_error){return false;}
  }
  function v26LeagueHeld(){
    let step=root.CareerModeLeagueRouletteStep;
    if(!step&&!leagueStepMissing&&v26SharedLeague()){
      if(!leagueStepLoad&&typeof root.loadRuntimeScript==="function"){
        leagueStepLoad=Promise.resolve(root.loadRuntimeScript("league-roulette-step","js/leagueRouletteStep.js",()=>root.CareerModeLeagueRouletteStep))
          .catch(()=>null).then(()=>{if(!root.CareerModeLeagueRouletteStep)leagueStepMissing=true;const screens=v26Screens();if(screens)void screens.show("leagueWheelScreen").catch(()=>{});});
      }
      if(leagueStepLoad)return true;
    }
    if(step&&v26SharedLeague())step.idle();
    if(step&&step.holding()){void step.ensure();return true;}
    return false;
  }
  // r100 L10 on #1678: Select League still held for its board at the hold's cap (the board never drew: a build that hangs, a GPU
  // that never answers) gets the plain wheel, so the loading screen never lowers onto an empty board.
  function v26LeagueCap(){try{const step=root.CareerModeLeagueRouletteStep;if(step&&typeof step.abandon==="function")step.abandon();}catch(_error){}}
  function v26Install(){
    const screens=v26Screens(),doc=v26Doc();
    if(installed||!screens||!doc)return api;
    installed=true;
    if(typeof root.loadRuntimeStyle==="function")root.loadRuntimeStyle(STYLE[0],STYLE[1]).catch(error=>v26Report("The setup styles are unavailable.",error));
    doc.addEventListener(EVENT,event=>{lastShown=event&&event.detail?event.detail.screen||null:null;});
    for(const id of Object.keys(SCREENS)){
      // R98-01: Select League stays behind the loading screen while the League Roulette board is still being built (Reus Gate);
      // js/leagueRouletteStep.js shows it again once the board has drawn, or at once where 3D cannot run.
      screens.register(id,{css:[],js:[],slowHold:id==="leagueWheelScreen",frame:()=>id==="leagueWheelScreen"&&screens.HOLD&&v26LeagueHeld()?screens.HOLD:FRAMES[id],holdCap:id==="leagueWheelScreen"?v26LeagueCap:undefined,mount:(frame,host)=>v26Mount(frame,host),unmount:host=>v26Unmount(host)});
    }
    v26WatchScreens();
    const current=v26ActiveScreen();
    if(current){lastShown=null;v26AnnounceScreen();}
    return api;
  }

  const api=Object.freeze({
    contractVersion:1,BASE,EVENT,STYLE,SCREENS,TRUTH_IDS,SETUP_IDS,SKIN_CLASS,
    leagueFromText:v26LeagueFromText,topIndex:v26TopIndex,
    install:v26Install,mount:v26Mount,unmount:v26Unmount,syncLeague:host=>{const state=live.get(host);if(state)v26SyncLeague(state);},
    announceScreen:v26AnnounceScreen
  });
  return api;
});

(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CareerModeSeasonFinalV10=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
  "use strict";
  // Shell-cached Team V files live under the runtime ?v= URL, so fetch them the same way (offline first launch).
  const assetUrl=path=>typeof root.optionalAssetUrl==="function"?root.optionalAssetUrl(path):path;
  const BASE="visual-assets/v10_1/",ROLES={playerOne:"daniel",playerTwo:"nik",draw:"draw"};
  const COUNT_FIELDS=["seasonWins","seasonDraws","seasonLosses","championsLeagues","europaLeagues","leagueTitles","domesticCups","totalTrophies"];
  const number=x=>typeof x==="number"&&Number.isFinite(x);
  const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
  // H1017-3: the terminal witness schema is frozen and carries no acceptedRevisionKey, so after close the history binding is
  // re-established from the history itself: the history protocol must rebuild the projection exactly (tamper check), and it must
  // be the complete accepted history (every season of the witness's fixed length) of the same rivalry. Accepted seasons are
  // immutable, so a complete verified history is the one the closed reconciliation was built from. Unavailable protocol fails closed.
  function closedHistoryBound(p,r){
    // r89 Sacked: a sacked Showdown's witness says endedBy 'sacked' and completedSeason = the seasons played (<= totalSeasons).
    const played=r.endedBy==="sacked"?r.completedSeason:r.totalSeasons;
    if(typeof p.acceptedRevisionKey!=="string"||!p.acceptedRevisionKey||p.rivalryId!==r.rivalryId||p.totalSeasons!==r.totalSeasons||r.completedSeason!==played||p.acceptedSeasons!==played||!Array.isArray(p.seasonHistory)||p.seasonHistory.length!==played)return false;
    const api=root.CareerModeSharedHistoryConvergence||(typeof module!=="undefined"&&module.exports&&typeof require==="function"?require("./sharedHistoryConvergence.js"):null);
    try{return typeof api?.verifyProjection==="function"&&api.verifyProjection(p)===p;}catch(_){return false;}
  }
  // Reads an already-authorized reconciliation snapshot. The view never computes a winner.
  // After close, its verified terminal witness retains that exact reconciliation winner.
  function finalFrame(reconciliation,terminal=null,history=null){
    const closed=terminal?.phase==="CLOSED"&&terminal.terminal===true;
    const r=reconciliation?.phase==="FINAL_SEASON_RECONCILED"&&reconciliation.finalSeasonReconciled===true?reconciliation:closed?terminal.terminalWitness:null;
    if(!r||!ROLES[r.winner]||!number(r.managerTotals?.playerOne)||!number(r.managerTotals?.playerTwo))return freeze({status:"unavailable"});
    const completed=closed&&terminal.rivalryId===r.rivalryId&&terminal.terminalWitness?.winner===r.winner;
    const frame={status:"partial",state:completed?"completed":"completion-pending",winner:ROLES[r.winner],totals:{daniel:r.managerTotals.playerOne,nik:r.managerTotals.playerTwo},margin:Math.abs(r.managerTotals.playerOne-r.managerTotals.playerTwo),seasonsPlayed:r.acceptedSeasons??r.completedSeason??r.totalSeasons,...(r.endedBy==="sacked"&&r.sacked?{sacked:{season:r.completedSeason,totalSeasons:r.totalSeasons,daniel:r.sacked.playerOne===true,nik:r.sacked.playerTwo===true}}:{}),completionMark:completed?"":terminal?.automaticCloseFailed&&!terminal?.automaticSaving?"Saving failed. Tap CLOSE SHOWDOWN again.":"Saving this Showdown to your career…",presentation:{spotlight:r.winner==="draw"?"neutral":ROLES[r.winner]},heading:completed?"SHOWDOWN CLOSED":"SHOWDOWN FINAL RESULT",outcomeHeadline:r.winner==="draw"?"DRAW":(r.winner==="playerOne"?"Daniel":"Nik")+" WINS",resultText:r.winner==="draw"?"The Showdown is a draw":"",previewLabel:"",message:"Trophy credits are unavailable right now."};
    const golden=goldenFrame(r,frame);if(golden)frame.golden=golden;
    const p=history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.rivalryId===r.rivalryId?history.projection:null;
    if(p&&(r===reconciliation?p.acceptedRevisionKey===r.acceptedRevisionKey:closedHistoryBound(p,r))&&p.acceptedSeasons===frame.seasonsPlayed&&p.managerRecords?.playerOne?.totalPoints===frame.totals.daniel&&p.managerRecords?.playerTwo?.totalPoints===frame.totals.nik){
      // r93 Golden Showdown: the verified history draws the season strip, and must agree (every season 15) or the screen is not shown.
      if(frame.golden){const strip=goldenStrip(p,frame.golden);if(strip)frame.golden.seasons=strip;else delete frame.golden;}
      // JOB-1005: the last accepted season of the verified history. Points and winner are read as the record stores them; nothing is computed.
      const last=p.seasonHistory[p.seasonHistory.length-1],lp=last?.playerOne?.scoring?.total,ln=last?.playerTwo?.scoring?.total;
      if(last&&last.roundNumber===frame.seasonsPlayed&&number(lp)&&number(ln)&&lp>=0&&lp<=15&&ln>=0&&ln<=15&&ROLES[last.winner])frame.lastSeason={season:last.roundNumber,daniel:lp,nik:ln,winner:ROLES[last.winner]};
      const trophies={};
      for(const [role,m] of [["playerOne","daniel"],["playerTwo","nik"]]){const rec=p.managerRecords[role];if(!["championsLeagues","europaLeagues","leagueTitles","domesticCups","totalTrophies"].every(k=>number(rec[k])))return freeze(frame);trophies[m]={championsLeague:rec.championsLeagues,europaLeague:rec.europaLeagues,leagueTitles:rec.leagueTitles,domesticCups:rec.domesticCups,total:rec.totalTrophies};}
      frame.trophies=trophies;frame.status="ready";frame.message="";
      // r100 Phoenix: Turning Points read the same verified history (no read, no write). Any failure leaves them out.
      const turning=sfTurningPoints(p,frame);if(turning)frame.turningPoints=turning;
    }
    return freeze(frame);
  }
  // r100 Phoenix (B5): the three moments that decided the Showdown (js/turningPoints.js, a pure function over the verified
  // history this frame was checked against). It sits beside the screen, never between two steps: if the module is missing or
  // throws, or its record does not add up to the frame's totals, the Final Winner is drawn exactly as before.
  function sfTurningPoints(p,frame){
    try{
      const api=root.CareerModeTurningPoints||(typeof module!=="undefined"&&module.exports&&typeof require==="function"?require("./turningPoints.js"):null);
      const tp=typeof api?.turningPoints==="function"?api.turningPoints(p,{totals:frame.totals}):null;
      return tp&&Array.isArray(tp.lines)&&tp.lines.length?tp:null;
    }catch(_){return null;}
  }
  // r93 Golden Showdown screen (Nik 2026-11-14; R93-01 part A, plan gameplay/r93/GOLDEN_SHOWDOWN_PLAN.md). The rule is the one
  // the career screens use (js/careerScreenSeam.js goldenShowdownManagers, G1-G3): a finished 10-season Showdown, all 10
  // seasons played (sacked in season 10 still counts, Rule Book), and a manager on 150, the most 10 seasons can score
  // (15 each). Each manager is judged alone, so 150-150 is a DRAW and Golden for both (G2: no tiebreak, the screen never
  // names a winner then). It reads the same verified final result the Final Winner draws (the reconciliation, or after
  // close its terminal witness): nothing is stored, and no read or write is added (G5). Pinned against the seam in
  // tests/contracts/r93-golden-showdown-contracts.cjs (GS1).
  const GOLDEN=Object.freeze({seasons:10,points:150,seasonMax:15});
  function goldenFrame(r,frame){
    if(r.totalSeasons!==GOLDEN.seasons||frame.seasonsPlayed!==GOLDEN.seasons||typeof r.rivalryId!=="string"||!r.rivalryId)return null;
    const managers=["daniel","nik"].filter(m=>Number.isInteger(frame.totals[m])&&frame.totals[m]>=GOLDEN.points);
    if(!managers.length)return null;
    // 150 over 10 seasons of at most 15 is 15 in every season: the strip shows that until the verified history (below) draws it.
    return {key:r.rivalryId,managers,draw:managers.length===2,points:GOLDEN.points,seasons:null};
  }
  // The ten seasons as the verified history stores them. Any season of a Golden manager that is not 15 (or a history that is not
  // the ten seasons in order) means the two do not agree, and then no Golden screen is shown (fail closed).
  function goldenStrip(p,golden){
    const list=Array.isArray(p.seasonHistory)?p.seasonHistory:[];
    if(list.length!==GOLDEN.seasons)return null;
    const strip=list.map((s,i)=>({season:s?.roundNumber,daniel:s?.playerOne?.scoring?.total,nik:s?.playerTwo?.scoring?.total}));
    return strip.every((s,i)=>s.season===i+1&&golden.managers.every(m=>s[m]===GOLDEN.seasonMax))?strip:null;
  }
  // r93 part C (Nik 2026-11-14): "ON COURSE FOR GOLDEN" on Season Results while a manager has 15 in every season committed so
  // far of a 10-season Showdown. Read only from the verified shared history this page already holds (seasons both managers have
  // already seen), so it never tells anything early; it goes the moment a season is not 15. Seasons 1-9 only: after the tenth the
  // Golden screen itself takes over.
  function goldenCourse(history){
    const p=history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"?history.projection:null;
    if(!p||p.totalSeasons!==GOLDEN.seasons||(history.rivalryId&&p.rivalryId&&history.rivalryId!==p.rivalryId))return null;
    const n=Number(history.throughSeason),list=Array.isArray(p.seasonHistory)?p.seasonHistory:[];
    if(!Number.isInteger(n)||n<1||n>=GOLDEN.seasons||p.acceptedSeasons!==n||list.length<n)return null;
    const seasons=list.slice(0,n);if(!seasons.every((s,i)=>s?.roundNumber===i+1))return null;
    const managers=[["daniel","playerOne"],["nik","playerTwo"]].filter(([,role])=>seasons.every(s=>s?.[role]?.scoring?.total===GOLDEN.seasonMax)).map(([m])=>m);
    return managers.length?{managers,through:n}:null;
  }
  // r87 one-tap Rematch (Nik's ask): offered only on a CLOSED Showdown's Final Winner, with the length the closed terminal
  // witness carries (1, 3, 5 or 10). Daniel (playerOne) starts it; Nik's button takes him Home, where his JOIN tile picks up
  // Daniel's code. Pure: reads only states this page already holds (no read, no write, no scoring).
  const REMATCH_LENGTHS=Object.freeze([1,3,5,10]);
  function rematchFrame(final,terminal,identity){
    if(final?.state!=="completed"||terminal?.phase!=="CLOSED"||terminal.terminal!==true||terminal.terminalWitness?.rivalryId!==terminal.rivalryId)return null;
    const seasons=terminal.terminalWitness.totalSeasons,manager=identity?.status==="ready"?identity.managerId:null;
    if(!REMATCH_LENGTHS.includes(seasons)||!["daniel","nik"].includes(manager))return null;
    return freeze({seasons,starter:manager==="daniel"});
  }
  /*SG-START*/
  // JOB-1701: Standings presentation rules (Team V's stage CSS stays frozen). Added once, after Team V's sheet.
  function sfStandingsRule(doc){
    const parent=doc?.head||doc?.documentElement;if(!parent||typeof doc.createElement!=="function"||doc.getElementById?.("v10StandingsRule"))return;
    const style=doc.createElement("style");style.id="v10StandingsRule";
    style.textContent=`
/* JOB-1701 Standings adapter. Team V's stage CSS is frozen; these rules are scoped by media query and loaded after it. */
html[data-v10-screen="standings"] #app > main:has(> #standings.standingsScreenV10:not(.hidden)){position:fixed;inset:0;z-index:30;display:block;box-sizing:border-box;width:100%;height:100svh;max-height:100svh;margin:0;padding:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;background:#07080a}
html[data-v10-screen="standings"] #app #standings.standingsScreenV10{position:relative;inset:auto;z-index:auto;width:100%;height:auto;min-height:100svh;margin:0;padding:0;contain:none}
#app #standings.standingsScreenV10 .sdg-toggle button:active{filter:brightness(.82)}
#app #standings.standingsScreenV10 :is(.sdg-toggle button,.sdg-state):focus-visible{outline:2px solid #ffe36c;outline-offset:-3px}

/* Phones and tablets upright: the heroes take what the title, board and bottom bar leave; all eight rows stay in view. */
@media (max-width:900px) and (orientation:portrait){
  #app #standings.standingsScreenV10{
    --sg-nav:calc(56px + env(safe-area-inset-bottom));--sg-row:clamp(18px,3svh,28px);--sg-title:clamp(62px,10svh,84px);--sg-board:calc(205px + 8 * var(--sg-row));
    --sg-hero:max(48px,calc(100svh - var(--sg-nav) - var(--sg-title) - var(--sg-board) - 32px));
  }
  #app #standings.standingsScreenV10 .sdg-stage{position:relative;width:100%;height:auto;min-height:100svh;overflow:visible}
  #app #standings.standingsScreenV10 .sdg-phoneArt{inset:0}
  #app #standings.standingsScreenV10 .sdg-phoneBg img{object-position:50% 0}
  #app #standings.standingsScreenV10 .sdg-phoneArt::after{inset:calc(var(--sg-hero) * .5) 0 0}
  #app #standings.standingsScreenV10 .sdg-phoneHero{top:0;height:calc(var(--sg-hero) + 64px);max-height:none}
  #app #standings.standingsScreenV10 .sdg-phoneHero--daniel{left:-3%;right:auto}
  #app #standings.standingsScreenV10 .sdg-phoneHero--nik{left:auto;right:-3%}
  #app #standings.standingsScreenV10 .sdg-phoneHero img{height:100%;width:auto}
  #app #standings.standingsScreenV10 .sd-stage__layer--ui{position:relative;inset:auto!important;top:auto!important;min-height:100svh;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-start;gap:6px;padding:0 12px calc(var(--sg-nav) + 8px)}
  #app #standings.standingsScreenV10 .nav-reserve{display:none}
  #app #standings.standingsScreenV10 .sdg-header{margin-top:auto;min-height:var(--sg-title);display:flex;flex-direction:column;justify-content:center;gap:2px}
  #app #standings.standingsScreenV10 .sdg-header .sd-eyebrow{font-size:10px;letter-spacing:.25em;line-height:12px}
  #app #standings.standingsScreenV10 .sdg-wordmark{width:85%}
  #app #standings.standingsScreenV10 .sdg-wordmark .hc-live-title{--hcl-h:clamp(34px,6svh,52px);height:var(--hcl-h);width:calc(var(--hcl-h) * 4.305);max-width:100%;margin:0 auto}
  #app #standings.standingsScreenV10 .sdg-header .sd-tagline{font-size:10px;letter-spacing:.24em;line-height:12px}
  #app #standings.standingsScreenV10 .sdg-main{margin:0}
  #app #standings.standingsScreenV10 .sdg-board{height:auto;overflow:visible;padding:0 12px 8px;border-width:2px}
  #app #standings.standingsScreenV10 .sdg-toggle{margin-top:6px}
  #app #standings.standingsScreenV10 .sdg-toggle button{min-height:44px;font-size:clamp(13px,4.2vw,17px);letter-spacing:.03em}
  #app #standings.standingsScreenV10 .sdg-section{margin:6px 0 0;font-size:clamp(15px,5vw,20px);line-height:1.1;letter-spacing:.1em}
  #app #standings.standingsScreenV10 .sdg-progress{margin:2px 0 0;font-size:12px;line-height:15px}
  #app #standings.standingsScreenV10 .sdg-scoreboard{grid-template-columns:1fr 1.6fr 1fr;gap:4px;margin-top:6px}
  #app #standings.standingsScreenV10 .sdg-crest{width:32px;height:38px}
  #app #standings.standingsScreenV10 .sdg-side strong{font-size:clamp(15px,5vw,19px)}
  #app #standings.standingsScreenV10 .sdg-scoreLabel{font-size:11px;letter-spacing:.09em;white-space:nowrap}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers{gap:9px}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers b{font-size:clamp(34px,7.5svh,50px)}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers i{font-size:clamp(20px,4.4svh,29px)}
  #app #standings.standingsScreenV10 .sdg-leader{font-size:14px;min-height:16px;line-height:16px}
  #app #standings.standingsScreenV10 .sdg-rows{margin:4px 0 0;grid-template-rows:none;grid-auto-rows:var(--sg-row);height:auto;overflow:visible;background:none;flex:0 0 auto}
  #app #standings.standingsScreenV10 .sdg-val{font-size:clamp(15px,calc(var(--sg-row) * .85),20px);line-height:1}
  #app #standings.standingsScreenV10 .sdg-label{font-size:clamp(11px,calc(var(--sg-row) * .6),14px);line-height:1;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
  #app #standings.standingsScreenV10 .sdg-row{border-top-color:rgba(214,176,70,.6)}
  #app #standings.standingsScreenV10 .sdg-state{margin:8px 0;padding:10px;font-size:13px}
}

/* Upright tablets (adopted 1259): broad board, tablet type, 56px scope controls. */
@media (min-width:601px) and (max-width:900px) and (orientation:portrait){
  #app #standings.standingsScreenV10{--sg-row:clamp(34px,4.4svh,48px);--sg-title:clamp(104px,13svh,150px);--sg-board:calc(296px + 8 * var(--sg-row))}
  #app #standings.standingsScreenV10 .sdg-header .sd-eyebrow{font-size:15px;line-height:18px;letter-spacing:.29em}
  #app #standings.standingsScreenV10 .sdg-wordmark{width:min(78%,520px)}
  #app #standings.standingsScreenV10 .sdg-wordmark .hc-live-title{width:100%}
  #app #standings.standingsScreenV10 .sdg-header .sd-tagline{font-size:15px;line-height:18px;letter-spacing:.22em}
  #app #standings.standingsScreenV10 .sdg-board{padding:0 24px 12px}
  #app #standings.standingsScreenV10 .sdg-toggle{margin-top:10px}
  #app #standings.standingsScreenV10 .sdg-toggle button{min-height:56px;font-size:22px;letter-spacing:.08em}
  #app #standings.standingsScreenV10 .sdg-section{margin-top:10px;font-size:25px}
  #app #standings.standingsScreenV10 .sdg-progress{font-size:17px;line-height:20px;margin-top:3px}
  #app #standings.standingsScreenV10 .sdg-scoreboard{grid-template-columns:1fr 1.25fr 1fr;margin-top:12px;gap:10px}
  #app #standings.standingsScreenV10 .sdg-crest{width:50px;height:60px}
  #app #standings.standingsScreenV10 .sdg-side strong{font-size:25px}
  #app #standings.standingsScreenV10 .sdg-side span{display:block;font-size:15px}
  #app #standings.standingsScreenV10 .sdg-scoreLabel{font-size:15px}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers{gap:15px}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers b{font-size:clamp(52px,7.2svh,74px)}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers i{font-size:clamp(32px,4.4svh,45px)}
  #app #standings.standingsScreenV10 .sdg-leader{font-size:18px;min-height:22px;line-height:22px}
  #app #standings.standingsScreenV10 .sdg-rows{margin-top:10px}
  #app #standings.standingsScreenV10 .sdg-val{font-size:clamp(20px,2.4svh,25px)}
  #app #standings.standingsScreenV10 .sdg-label{font-size:clamp(14px,1.8svh,18px)}
  #app #standings.standingsScreenV10 .sdg-state{font-size:16px;padding:16px}
}

/* Sideways phones: nothing is cut or nested-scrolled. Heroes frame the title; the board follows and main scrolls once. */
@media (max-width:900px) and (orientation:landscape){
  #app #standings.standingsScreenV10{--sg-nav:calc(56px + env(safe-area-inset-bottom))}
  #app #standings.standingsScreenV10 .sdg-stage{position:relative;width:100%;height:auto;min-height:100svh;overflow:visible}
  #app #standings.standingsScreenV10 .sdg-phoneArt{inset:0}
  #app #standings.standingsScreenV10 .sdg-phoneBg img{object-position:50% 20%}
  #app #standings.standingsScreenV10 .sdg-phoneArt::after{inset:96px 0 0}
  #app #standings.standingsScreenV10 .sdg-phoneHero{top:0;height:150px;max-height:none}
  #app #standings.standingsScreenV10 .sdg-phoneHero--daniel{left:3%;right:auto}
  #app #standings.standingsScreenV10 .sdg-phoneHero--nik{left:auto;right:3%}
  #app #standings.standingsScreenV10 .sdg-phoneHero img{height:100%;width:auto}
  #app #standings.standingsScreenV10 .sd-stage__layer--ui{position:relative;inset:auto!important;top:auto!important;min-height:100svh;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-start;gap:6px;padding:6px 16px calc(var(--sg-nav) + 10px)}
  #app #standings.standingsScreenV10 .nav-reserve{display:none}
  #app #standings.standingsScreenV10 .sdg-header{width:min(46%,380px);margin:0 auto;display:flex;flex-direction:column;gap:2px}
  #app #standings.standingsScreenV10 .sdg-header .sd-eyebrow{font-size:9px;letter-spacing:.25em;line-height:11px}
  #app #standings.standingsScreenV10 .sdg-wordmark{width:70%}
  #app #standings.standingsScreenV10 .sdg-wordmark .hc-live-title{--hcl-h:40px;height:40px;width:calc(40px * 4.305);max-width:100%;margin:0 auto}
  #app #standings.standingsScreenV10 .sdg-header .sd-tagline{font-size:9px;letter-spacing:.24em;line-height:11px}
  #app #standings.standingsScreenV10 .sdg-main{width:min(100%,680px);margin:0 auto}
  #app #standings.standingsScreenV10 .sdg-board{width:100%;height:auto;overflow:visible;padding:0 14px 8px;border-width:2px}
  #app #standings.standingsScreenV10 .sdg-toggle{margin-top:6px}
  #app #standings.standingsScreenV10 .sdg-toggle button{min-height:44px;font-size:14px}
  #app #standings.standingsScreenV10 .sdg-section{margin:6px 0 0;font-size:15px}
  #app #standings.standingsScreenV10 .sdg-scoreboard{margin-top:6px}
  #app #standings.standingsScreenV10 .sdg-crest{width:32px;height:38px}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers b{font-size:44px}
  #app #standings.standingsScreenV10 .sdg-rows{margin:4px 0 0;grid-template-rows:none;grid-auto-rows:28px;height:auto;overflow:visible;background:none;flex:0 0 auto}
  #app #standings.standingsScreenV10 .sdg-val{font-size:17px;line-height:1}
  #app #standings.standingsScreenV10 .sdg-label{font-size:12px;line-height:1;text-transform:uppercase;letter-spacing:.05em}
}

/* r91 Special Player chips at 12px, upright phones: a manager's column is 83 to 92px wide, too narrow for a chip, so the
   two chips take their own line under the scoreboard, Daniel's from the left edge and Nik's from the right, each with up
   to half the board. The crest, the name and the score keep their places. Only where the chips are there. */
@media (max-width:600px) and (orientation:portrait){
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer){grid-template-columns:minmax(0,1fr) auto auto minmax(0,1fr);gap:2px 0}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side{display:contents}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side .sdg-crest{grid-row:1;justify-self:center;align-self:end}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side strong{grid-row:2;justify-self:center;align-self:start}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side--daniel :is(.sdg-crest,strong){grid-column:1}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side--nik :is(.sdg-crest,strong){grid-column:4}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-score{grid-area:1 / 2 / 3 / 4;padding:0 4px}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side--daniel span.sdgSpecialPlayer{grid-area:3 / 1 / auto / 3;justify-self:start;text-align:left}
  #app #standings.standingsScreenV10 .sdg-scoreboard:has(.sdgSpecialPlayer) .sdg-side--nik span.sdgSpecialPlayer{grid-area:3 / 3 / auto / 5;justify-self:end;text-align:right}
}

/* Desktop and laptops: NEXT_STANDINGS framing (full gold frame, filled active scope, gold row rules). Board geometry stays Team V's. */
@media (min-width:901px){
  #app #standings.standingsScreenV10 .sdg-board.sd-panel{border:2px solid #ddb747;box-shadow:inset 0 0 0 2px #6a4c13,inset 0 0 22px rgba(215,161,28,.12),0 12px 32px rgba(0,0,0,.5),0 0 10px rgba(231,185,67,.2)}
  /* r90 W9 (LOOK hunt L22): THIS SHOWDOWN | CAREER are flat underline tabs like the top nav (showdown-ui.css .sd-tabs), not a gold pill. */
  #app #standings.standingsScreenV10 .sdg-toggle button:not([aria-selected="true"]):hover{color:#f6efd8}
  #app #standings.standingsScreenV10 .sdg-row{border-top-color:rgba(214,176,70,.55)}
  #app #standings.standingsScreenV10 .sdg-label{font-size:clamp(13px,1.05vw,17px);color:#d9d4c6}
  #app #standings.standingsScreenV10 .sdg-rows{margin-bottom:14px}
}
/* r80 short screens: with the Europa League the board holds eight rows; at 1536x864 they no longer fit Team V's 52% board,
   so the board scrolled inside itself and TOTAL TROPHIES sat out of sight. On taller windows the board keeps 52% as its
   least height and grows down to fit every row (main stays the only scroller). */
@media (min-width:901px) and (min-height:861px){
  #app #standings.standingsScreenV10 .sdg-board{height:auto;min-height:52%}
}
/* 1366x768 and similar: the crest block, score and toggle pushed the last row onto the board edge. */
@media (min-width:901px) and (max-height:860px){
  #app #standings.standingsScreenV10 .sdg-board{overflow:hidden}
  #app #standings.standingsScreenV10 .sdg-toggle{margin-top:10px}
  #app #standings.standingsScreenV10 .sdg-toggle button{min-height:34px}
  #app #standings.standingsScreenV10 .sdg-section{margin-top:6px}
  #app #standings.standingsScreenV10 .sdg-scoreboard{margin-top:6px;gap:12px}
  #app #standings.standingsScreenV10 .sdg-crest{width:42px;height:50px}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers b{font-size:clamp(42px,6.6svh,76px)}
  #app #standings.standingsScreenV10 .sdg-scoreNumbers i{font-size:clamp(24px,3.4svh,40px)}
  #app #standings.standingsScreenV10 .sdg-rows{margin-top:6px;margin-bottom:10px}
  #app #standings.standingsScreenV10 .sdg-val{font-size:clamp(15px,2.2svh,20px);line-height:1}
}
/* STANDINGS-PLATE-V2 (ticket 1610P): desktop Standings on Team V's marble-suite plate (visual-assets/v10_1/plates-v2/), drawn
   to match NEXT_STANDINGS. Strictly the desktop picture range (wide landscape windows of at least 1200x600); phones, sideways
   phones and tablets keep their art. The plate carries Daniel, Nik, both banners and both name tags, so only the live title,
   board and rows are layered on it. It is the stage's own fixed plate layer, anchored to the top like the picture. The board
   keeps Team V's geometry and every word, id and tap order; only its frame and glass change. */
@media (min-width:901px){
  #app #standings.standingsScreenV10{--sg-bevel:linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%);--sgu:min(calc(100vw / 1536),calc(100svh / 864))}
  #app #standings.standingsScreenV10 .sd-stage__plate{background-image:image-set(url('visual-assets/v10_1/plates-v2/ENV_STANDINGS_PLATE_V2_1X.webp') 1x,url('visual-assets/v10_1/plates-v2/ENV_STANDINGS_PLATE_V2_2X.webp') 2x)}
  #app #standings.standingsScreenV10 .sd-stage__layer--plate .sd-stage__registered{top:0}
  #app #standings.standingsScreenV10 .sdg-board.sd-panel{
    clip-path:none;border:max(4px,calc(var(--sgu) * 8)) solid transparent;border-radius:calc(var(--sgu) * 22);
    /* HO-033 follow-up: the glow sits on opaque black-gold marble (HO-029 kit tile), not .96-.98 see-through glass (HO-027) */
    background:radial-gradient(ellipse 70% 40% at 50% 0,#ffe9a01c,transparent 70%) padding-box,linear-gradient(#110f0c,#110f0c) padding-box,var(--sg-bevel) border-box #110f0c;
    -webkit-backdrop-filter:none;backdrop-filter:none;
    box-shadow:inset 0 0 0 1px #050505,inset 0 0 0 calc(var(--sgu) * 3) #0a0907,inset 0 0 0 calc(var(--sgu) * 4) #d9aa3cb0,0 calc(var(--sgu) * 14) calc(var(--sgu) * 34) #000c;
  }
  #app #standings.standingsScreenV10 .sdg-row{border-top:1px solid #c9983a99}
  /* the plate paints its own crown above the title; the live crown would stack a second one (compact titles keep theirs) */
  @media (min-height:701px) and (max-aspect-ratio:2/1){#app #standings.standingsScreenV10 .sdg-header .sd-eyebrow::before{display:none}}
  #app #standings.standingsScreenV10 .sdg-label{color:#efe6cf}
  #app #standings.standingsScreenV10 .sdg-header .sd-eyebrow,#app #standings.standingsScreenV10 .sdg-header .sd-tagline{text-shadow:0 1px 3px #000,0 0 10px #000c}
}
/* r78 HO-031 v3 phone marble: upright phones up to 600px wide draw Team V's ENV_STANDINGS_PHONE_V3 (both managers painted
   in, moved down 35px so Nik clears the settings corner) in place of the old stadium and the two cut-outs (their picture
   sources no longer match there, standings/app-shell.html). The plate is sized as cover of the screen and pinned to the
   top; the managers' band keeps its height, so the title, board and rows stay where they were. No dark grade over the
   men. Upright tablets and sideways phones keep the old art: there the board or title would sit on the faces. */
@media (max-width:600px) and (orientation:portrait){
  #app #standings.standingsScreenV10 .sdg-phoneHero{display:none}
  #app #standings.standingsScreenV10 .sdg-phoneBg img{position:absolute;left:50%;top:0;width:max(100vw,calc(100svh * 1179 / 2096));height:auto;max-width:none;transform:translateX(-50%);object-fit:fill}
  #app #standings.standingsScreenV10 .sdg-phoneArt::after{content:none}
}
/* HO-068 (2026-11-09): Standings stands in Team V's handcrafted V2 tunnel room (plates-hc/ENV_TUNNEL_*, Nik picked it).
   Desktop: the wide plate (2X at High and up). Upright phones and tablets: the tall plate (590W on Light or Save-Data),
   pinned to its top and cut so x 15-85% shows on phones; sideways phones: the wide plate. The plate carries both men, so
   the two cut-outs and the old stadium are no longer drawn (sgRooms drops their sources, so they are not downloaded). The
   plates-v2/v3 Standings plates and the cut-outs stay in the repo as rollback. No dark grade, no slogan. */
@media (min-width:901px){
  #app #standings.standingsScreenV10 .sd-stage__plate{background-image:url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1X.webp')}
  html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #standings.standingsScreenV10 .sd-stage__plate{background-image:image-set(url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1X.webp') 1x,url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_2X.webp') 2x)}
  /* HO-068 (Nik: nothing may touch a face): the plate fills the window from its top, so the top bar covered both men's hair
     (heads start 1.74% down this plate). The room is lowered just enough for the hair to clear the bar by 6px; the floor it
     gives up is below the window's edge. */
  #app #standings.standingsScreenV10 .sd-stage__layer--plate>.sd-stage__registered{translate:0 max(0px,calc(var(--sd-nav-top-h,52px) + 6px - max(56.25vw,100svh) * .0174))}
}
/* r91 sharp rooms (R4): windows wider than 1536 or taller than 864 draw the 1920px cut, at 1.25x so every crop stays */
@media (min-width:1537px), (min-width:901px) and (min-height:865px){
  #app #standings.standingsScreenV10 .sd-stage__plate{background-image:image-set(url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1920.webp') 1.25x)}
  html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #standings.standingsScreenV10 .sd-stage__plate{background-image:image-set(url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_1920.webp') 1.25x,url('visual-assets/v10_1/plates-hc/ENV_TUNNEL_PLATE_HC_V3_2X.webp') 2x)}
}
@media (max-width:900px){
  #app #standings.standingsScreenV10 .sdg-phoneHero{display:none}
  #app #standings.standingsScreenV10 .sdg-phoneArt::after{content:none}
}
/* The tall plate's ceiling band (0-13.8%) is plain. The plate rises so the heads (from 13.8%) clear the settings corner
   and the chins (26%) stay above the title, without lifting the faces (from 18%) out of view. */
@media (max-width:900px) and (orientation:portrait){
  #app #standings.standingsScreenV10{--sg-pw:max(100vw,calc(100svh * 1179 / 2096));--sg-ph:calc(var(--sg-pw) * 2096 / 1179)}
  #app #standings.standingsScreenV10 .sdg-phoneBg img{position:absolute;left:50%;width:var(--sg-pw);height:auto;max-width:none;transform:translateX(-50%);object-fit:fill;
    top:max(calc(var(--sg-ph) * -.18),min(calc(56px - var(--sg-ph) * .138),calc(var(--sg-hero,0px) + 6px - var(--sg-ph) * .26)))}
  /* HO-068 (Nik: nothing may touch a face): on short phones (375x553) the band above the title was too short for the two
     faces, so the plate rose until their hair was cut and Nik's head ran under the settings button. The band is at least
     tall enough for both whole faces under the button (heads from 13.8%, chins at 26% of the plate) plus 8px; the page
     scrolls the rest. */
  #app #standings.standingsScreenV10{--sg-hero:max(48px,calc(64px + var(--sg-ph) * .122 - 6px),calc(100svh - var(--sg-nav) - var(--sg-title) - var(--sg-board) - 32px))}
}
@media (max-width:760px) and (orientation:portrait){
  #app #standings.standingsScreenV10{--sg-pw:max(143vw,calc(100svh * 1179 / 2096))}
}
/* HO-068 (Nik: the board covered both men's chins on sideways phones and their hair was cut at the top). The wide plate now
   starts at the top of the screen, so both heads are whole beside the title, and the board keeps to the room between the
   faces (Daniel's ends 25.72% across, Nik's starts at 74.87%), one 10px gap clear of each. The plate is drawn a little
   wider than the phone, as on Connect Players, until that room is 430px, but never so wide that Nik's face (to 87.24%)
   reaches the settings button. */
@media (max-width:900px) and (orientation:landscape){
  #app #standings.standingsScreenV10{--sg-lpw:max(100vw,calc(100svh * 1536 / 864),min(calc(450px / .4856),calc((50vw - 56px) / .3724)))}
  #app #standings.standingsScreenV10 .sdg-phoneBg img{position:absolute;left:50%;top:0;width:var(--sg-lpw);height:auto;max-width:none;transform:translateX(-50%);object-fit:fill}
  #app #standings.standingsScreenV10 .sdg-main{width:min(100%,680px,calc(var(--sg-lpw) * .4856 - 20px))}
}
#app #standings.standingsScreenV10 .sdg-tagline{visibility:hidden}
/* r93: the CAREER Golden Showdown row: a ninth row in the same grid, in gold. */
#standings .sdg-rows:has(> .sdg-row--golden){grid-template-rows:repeat(9,1fr)}
@media(max-width:900px){#standings .sdg-rows:has(> .sdg-row--golden){grid-template-rows:repeat(9,18px)}}
#app #standings .sdg-row--golden .sdg-label{color:#ffd34d;letter-spacing:.06em}
#app #standings .sdg-row--golden .sdg-val{color:#ffe7a3}
`;parent.appendChild(style);
  }
  /*SG-END*/
  // r86 Special Player chip (js/specialPlayerChip.js, loaded in each screen's prepare step so the chip is in the first frame).
  const sfChip=()=>typeof module!=="undefined"&&module.exports&&typeof require==="function"?require("./specialPlayerChip.js"):root.CareerModeSpecialPlayerChip;
  function sfSpecial(pick){try{const chip=sfChip(),sp=chip?pick(chip):null;return sp&&sp.daniel&&sp.nik?{daniel:sp.daniel,nik:sp.nik}:null;}catch(_){return null;}}
  // r100 Turning Points: loaded with the Final Winner's other files, behind the loading screen; a failed load only leaves them out.
  function sfEnsureTurning(){if(root.CareerModeTurningPoints||typeof root.loadRuntimeScript!=="function")return Promise.resolve(Boolean(root.CareerModeTurningPoints));return Promise.resolve().then(()=>root.loadRuntimeScript("turning-points","js/turningPoints.js",()=>Boolean(root.CareerModeTurningPoints))).then(()=>true,()=>false);}
  function sfEnsureChip(){return Promise.resolve().then(()=>root.loadRuntimeScript("special-player-chip","js/specialPlayerChip.js",()=>Boolean(root.CareerModeSpecialPlayerChip))).then(()=>root.CareerModeSpecialPlayerChip.ensure()).catch(()=>false);}
  function sfGoldenCounts(career){
    try{const seam=root.CareerModeCareerScreenSeam,rows=career?.history?.showdowns;if(typeof seam?.goldenShowdownCounts!=="function"||!Array.isArray(rows))return null;
      const c=seam.goldenShowdownCounts(rows);return Number.isInteger(c?.daniel)&&Number.isInteger(c?.nik)?{daniel:c.daniel,nik:c.nik}:null;}catch(_){return null;}
  }
  function standingsFrames(rivalry,career){
    const scope=rivalry&&["loading","empty","unavailable","partial","ready"].includes(rivalry.status)?rivalry:{status:"unavailable"};
    let current={status:scope.status};
    if(scope.status==="unavailable"&&["continue","onTheWay"].includes(scope.notice))current.notice=scope.notice;
    if(["ready","partial","empty"].includes(scope.status)&&scope.score&&scope.managers){
      if(!["daniel","nik"].every(m=>number(scope.score[m])&&scope.managers[m]&&COUNT_FIELDS.every(k=>number(scope.managers[m][k]))))current={status:"unavailable"};
      else {current.score={...scope.score};current.managerRecords=Object.fromEntries(["daniel","nik"].map(m=>[m,Object.fromEntries(COUNT_FIELDS.map(k=>[k,scope.managers[m][k]]))]));}
      for(const k of ["season","totalSeasons","clubs","coverage"])if(scope[k]!=null)current[k]=scope[k];
    }
    if(["ready","partial"].includes(current.status)&&!current.managerRecords)current={status:"unavailable"};
    let all={status:career&&["loading","empty","unavailable","partial","ready"].includes(career.status)&&!career.interimLabel?career.status:"unavailable"};
    // H2 (career truth hunt, as Career Statistics B4): with no finished Showdown nothing counts, so CAREER is the empty career
    // message, not LEVEL 0-0. A partial career may hold a finished Showdown it could not read: unavailable, never 0-0.
    if(["ready","partial"].includes(all.status)&&["daniel","nik"].every(m=>career.managers?.[m]?.showdowns?.completed===0))all={status:all.status==="ready"?"empty":"unavailable"};
    if(["ready","partial"].includes(all.status)&&career.managers&&Array.isArray(career.trophyRoom?.standings)){
      const standings={};
      for(const m of ["daniel","nik"]){const row=career.trophyRoom.standings.find(r=>r.manager===m),rec=career.managers[m];if(!row||!rec||!["careerPoints","seasonWins"].every(k=>number(row[k]))||!COUNT_FIELDS.every(k=>number(rec[k]))){all={status:"unavailable"};break;}standings[m]={...Object.fromEntries(COUNT_FIELDS.map(k=>[k,rec[k]])),careerPoints:row.careerPoints,seasonWins:row.seasonWins};}
      if(all.status!=="unavailable"){all.standings=standings;if(all.status==="partial")all.coverage=career.coverage;}
    }
    if(["ready","partial"].includes(all.status)&&!all.standings)all={status:"unavailable"};
    // r100 H1 F5: a career read past its wait: the kept numbers say they are still updating; none kept, TRY AGAIN
    if(all.status==="unavailable"&&career?.notice==="retry")all.notice="retry";
    if(career?.updating===true&&["ready","partial","empty"].includes(all.status))all.updating=true;
    // r86 Special Player chip: THIS SHOWDOWN shows the live Showdown's, CAREER the most recently confirmed one's (none before r86).
    if(current.score){const sp=sfSpecial(chip=>chip.live());if(sp)current.specialPlayers=sp;}
    if(all.standings){const sp=sfSpecial(chip=>chip.latest(career.history&&career.history.showdowns));if(sp)all.specialPlayers=sp;}
    // r93 (Nik 2026-11-14, Golden everywhere it belongs): CAREER gets a gold GOLDEN SHOWDOWNS row once either manager has one,
    // counted from the same History rows by the one rule (js/careerScreenSeam.js goldenShowdownCounts), as Career Statistics.
    if(all.standings){const counts=sfGoldenCounts(career);if(counts&&(counts.daniel||counts.nik))all.goldenShowdowns=counts;}
    return freeze({SHOWDOWN:{view:"this-showdown",previewLabel:"",model:current},CAREER:{view:"career",previewLabel:"",model:all}});
  }
  // Reparent original nodes, including the entire review shell. No clone, value write,
  // button label change, visibility reset or listener replacement happens here.
  function skinSeason(host,stage){
    if(host.querySelector(".v10SeasonStage"))return host.querySelector(".v10SeasonStage");
    const doc=host.ownerDocument,original=[...host.children];
    const title=doc.getElementById("seasonEntryTitle"),grid=host.querySelector(".seasonEntryGrid"),review=doc.getElementById("seasonReviewPanel"),actions=doc.getElementById("completeSeason")?.closest(".seasonEntryActions");
    if(!grid||!actions||!review)return null;
    stage.classList.add("v10SeasonStage");
    const cards=grid.querySelectorAll(".seasonResultCard");
    cards.forEach((card,i)=>{card.id=i===0?"daniel-entry-panel":"nik-entry-panel";card.classList.add("entry-panel",i===0?"entry-panel--daniel":"entry-panel--nik","sd-panel");card.dataset.manager=i===0?"daniel":"nik";card.querySelector(".seasonManagerHeader")?.classList.add("manager-card-header");card.querySelector(".achievementChecks")?.classList.add("achievement-fields");card.querySelectorAll("label").forEach(label=>label.classList.add("field-row"));});
    stage.querySelector("#v10EntrySlot").replaceWith(grid);stage.querySelector("#v10UnusedEntrySlot").remove();
    review.classList.add("season-review-panel","sd-panel");stage.querySelector("#v10ReviewSlot").replaceWith(review);
    actions.classList.add("season-action-row");stage.querySelector("#v10EntryActionsSlot").replaceWith(actions);
    if(title){title.classList.add("sd-visually-hidden");stage.querySelector("#season-semantic-title").replaceWith(title);}
    const layout=stage.querySelector(".season-layout");
    // Decorative phone composition only; the legacy form and its controls stay intact.
    const scene=doc.createElement("div");scene.className="v10SeasonPhoneScene";scene.setAttribute("aria-hidden","true");
    layout.prepend(scene);
    // JOB-1599: sealed presentation copies existing tab words, never rival fields.
    for(const manager of ["daniel","nik"]){
      const tab=stage.querySelector('label[for="season-phone-tab-'+manager+'"]');
      if(!tab)continue;
      const sealed=doc.createElement("div");sealed.className="v10SeasonTabletSealed v10SeasonTabletSealed--"+manager;
      sealed.setAttribute("aria-hidden","true");
      sealed.textContent=Array.from(tab.childNodes||tab.children||[]).map(node=>String(node.textContent||"").trim()).filter(Boolean).join("\n");
      grid.appendChild(sealed);
    }
    for(const node of original)if(node.parentNode===host)layout.appendChild(node);
    host.appendChild(stage);host.classList.add("seasonScreenV10");
    return stage;
  }
  const templates={},strings={};let installed=false,scheduled=false,signature="",finalSeasonReview=false;
  const state=name=>{try{return root[name]?.getState?.()||null;}catch(_){return null;}};
  function sfSnapshot(){return {identity:state("CareerModeOnlinePlayerIdentity"),pair:state("CareerModePersistentNikDanielPair"),multiSeason:state("CareerModeProductionSharedMultiSeasonProgression"),history:state("CareerModeProductionSharedHistoryConvergence"),finalReconciliation:state("CareerModeProductionSharedFinalReconciliation"),terminalClose:state("CareerModeProductionSharedTerminalClose")};}
  // CE2PG: once the pair has let a finished Showdown go (Home was shown), it is no longer "this Showdown": the closed Terminal
  // Close kept in memory for the Final Winner screen made THIS SHOWDOWN show it until a reload, while every reloaded or new
  // browser said "No active showdown". Rivalry Statistics keeps showing the newest finished Showdown on every browser.
  function currentRivalry(){
    const snapshot=sfSnapshot(),pair=snapshot.pair;
    if(pair?.initialized===true&&pair.status==="unpaired"&&!pair.rivalryId&&snapshot.terminalClose?.phase==="CLOSED")snapshot.terminalClose=null;
    const view=root.CareerModeSharedActiveShowdownAdapter?.rivalryView(snapshot)||{status:"unavailable"};
    if(view.status!=="loading"){sfLoadingSince=0;return view;}
    // r100 H2-1 (Nik: "Standings opened in the middle of a Showdown must always show the scores and everything, and never sit
    // stuck loading"). In the game the live providers bring the numbers; while they are still on their way Standings waits,
    // but at most SF_LIVE_WAIT_MS (a provider that is half up, or never answers, can no longer hold "Loading standings.").
    const rid=typeof pair?.rivalryId==="string"?pair.rivalryId:"",inGame=sfLiveCanArrive();
    if(inGame){
      if(!sfLoadingSince||sfLoadingRid!==rid){sfLoadingSince=Date.now();sfLoadingRid=rid;sfWakeAfter(SF_LIVE_WAIT_MS+50);}
      if(Date.now()-sfLoadingSince<SF_LIVE_WAIT_MS)return view;
    }
    // Out of the game (an app reopened on Home: the live providers only start with CONTINUE), or the live numbers did not
    // come: this phone's own last verified numbers for this Showdown, used only once one read has shown that no later season
    // has been accepted since (js/productionSharedMultiSeasonProgression.js keeps them). Never an older season.
    const kept=sfKeptView(snapshot,rid);
    if(kept)return kept;
    // r87 career fixes (lane C C-01): nothing this phone can show yet, so THIS SHOWDOWN says how to load it instead of
    // "Loading standings." forever. r100 Verify F2: a player already in the game is not sent to Home; the numbers are on
    // their way, and CHECK AGAIN (a tap, never a loop) waits for them once more.
    return {status:"unavailable",notice:inGame?"onTheWay":"continue"};
  }
  // ---- r100 H2-1: this Showdown's numbers on Standings after an app reopen ----
  // The copy is the last authoritative Multi Season view this phone read (state, dashboard and the History projection,
  // which the adapter verifies again as it always does). It is shown only when (1) the pair, read on Home, still names that
  // Showdown as active, and (2) one read of the next season's commit (rivalries/{id}/seasonCommits/season_{n+1}) shows it
  // is not ACKNOWLEDGED: so the copy holds every accepted season and no older standing is ever shown. A finished last season
  // needs no read. The read is made once per Standings open (no listener, no retry) and gives up after SF_COPY_READ_MS:
  // anything unread or failed keeps the "continue it from Home" notice; a copy found behind goes on to the verified read
  // below (PR B), never to an older standing. CAREER is not touched.
  const SF_LIVE_COPY_KEY="cms.liveStandings.v1",SF_LIVE_WAIT_MS=8000,SF_COPY_READ_MS=6000;
  let sfLoadingSince=0,sfLoadingRid="",sfCopyCheck=null,sfCopyOpen=0;
  function sfWakeAfter(ms){try{root.setTimeout(()=>{signature="";wake();},ms);}catch(_){}}
  // A kept copy is either a Multi Season view (kept by the progression on every authoritative read) or, on a phone that had
  // none, the verified read below (PR B): a History projection of the accepted seasons, or, before any season was accepted,
  // the verified setup as a zero Multi Season view. Normalised to {multi,history,accepted,total,terminal,revisionKey}.
  function sfKeptCopy(rid){
    if(!/^pair_[0-9a-f]{64}$/.test(rid))return null;
    let copy=null;try{copy=JSON.parse(String(root.readStorageValue?.(SF_LIVE_COPY_KEY,true)||"null"));}catch(_){return null;}
    if(!copy||copy.schemaVersion!==1||copy.rivalryId!==rid)return null;
    const total=n=>[1,3,5,10].includes(n);
    const v=copy.view,st=v&&v.state;
    if(v){
      if(v.ok!==true||v.authoritative!==true||v.rivalryId!==rid||!st||st.rivalryId!==rid||!Number.isInteger(st.acceptedSeasons)||st.acceptedSeasons<0||!total(st.totalSeasons)||st.acceptedSeasons>st.totalSeasons)return null;
      return {rivalryId:rid,multi:v,history:null,accepted:st.acceptedSeasons,total:st.totalSeasons,terminal:st.terminal===true,revisionKey:st.acceptedRevisionKey||""};
    }
    const h=copy.history,pr=h&&h.projection;
    if(!h||h.ok!==true||h.authoritative!==true||h.phase!=="HISTORY_CONVERGED"||h.rivalryId!==rid||!pr||pr.rivalryId!==rid||!Number.isInteger(pr.acceptedSeasons)||pr.acceptedSeasons<1||!total(pr.totalSeasons)||pr.acceptedSeasons>pr.totalSeasons)return null;
    return {rivalryId:rid,multi:null,history:h,accepted:pr.acceptedSeasons,total:pr.totalSeasons,terminal:false,revisionKey:pr.acceptedRevisionKey||""};
  }
  function sfCopyKey(c){return `${c.rivalryId}|${c.accepted}|${c.revisionKey}|${c.terminal===true}`;}
  function sfKeptView(snapshot,rid){
    const pair=snapshot.pair;
    if(!pair||pair.initialized!==true||pair.connectionState!=="active"||pair.rivalryId!==rid)return null;
    // this open's verified read (no copy, or a copy found behind) answers first: the read is its own freshness
    const done=sfFresh&&sfFresh.rid===rid&&sfFresh.open===sfCopyOpen&&sfFresh.status==="done"?sfFresh:null;
    if(done)return sfVerifiedView(snapshot,done.copy);
    const copy=sfKeptCopy(rid);if(!copy)return sfFreshView(snapshot,rid);
    // this open's check; one still in flight from a moment ago is taken over rather than read twice
    const key=sfCopyKey(copy);let check=sfCopyCheck&&sfCopyCheck.key===key?sfCopyCheck:null;
    if(check&&check.open!==sfCopyOpen){if(check.status==="checking")check.open=sfCopyOpen;else check=null;}
    if(!check)check=sfStartCopyCheck(copy,key);
    if(check.status==="checking")return {status:"loading"};
    // r100 Verify F1 on #1650: a copy BEHIND (this phone committed the next season and the app closed before the other phone
    // acknowledged it, so a newer season is accepted) is no worse than no copy: the same open makes the verified read.
    if(check.status==="behind")return sfFreshView(snapshot,rid);
    if(check.status!=="current")return null;
    return sfVerifiedView(snapshot,copy);
  }
  // The adapter verifies the copy exactly as it verifies live numbers (the History projection again, byte for byte).
  function sfVerifiedView(snapshot,copy){
    const view=root.CareerModeSharedActiveShowdownAdapter?.rivalryView({...snapshot,multiSeason:copy.multi,history:copy.history})||null;
    // "empty" is a Showdown with no season accepted yet (0 - 0, its league, clubs and season 1); a pending code never gets here
    return view&&["ready","empty"].includes(view.status)?view:null;
  }
  // One read per Standings open: the next season's commit. Resolves "current" (not accepted: the copy is up to date),
  // "behind" (accepted since: a newer season exists) or "unread" (no service, an error, or no answer in SF_COPY_READ_MS).
  async function sfServices(){
    const runtime=root.CareerModeProductionFirebaseRuntime||(typeof root.loadRuntimeScript==="function"?(await root.loadRuntimeScript("firebase-runtime","js/productionFirebaseRuntime.js",()=>root.CareerModeProductionFirebaseRuntime),root.CareerModeProductionFirebaseRuntime):null);
    const services=(root.CareerModeFirestoreBudget?.services||(x=>x))(await runtime.ensureAccountServices());
    if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||typeof services.firestoreSdk?.doc!=="function")throw new Error("STANDINGS_COPY_SERVICE");
    return {services,runtime};
  }
  function sfStartCopyCheck(copy,key){
    const check={key,open:sfCopyOpen,status:"checking"};sfCopyCheck=check;
    const done=status=>{if(check.status!=="checking")return;check.status=status;if(sfCopyCheck===check){signature="";wake();}};
    if(copy.terminal===true||copy.accepted>=copy.total){done("current");return check;}
    const next=copy.accepted+1;
    root.setTimeout?.(()=>done("unread"),SF_COPY_READ_MS);
    check.promise=Promise.resolve().then(async()=>{
      const {services}=await sfServices(),sdk=services.firestoreSdk;if(typeof sdk.runTransaction!=="function")throw new Error("STANDINGS_COPY_SERVICE");
      const commit=await sdk.runTransaction(services.firestore,async tx=>{const snap=await tx.get(sdk.doc(services.firestore,"rivalries",copy.rivalryId,"seasonCommits",`season_${next}`));return snap&&typeof snap.exists==="function"&&snap.exists()?snap.data():null;});
      done(commit&&commit.phase==="ACKNOWLEDGED"?"behind":"current");
    }).catch(()=>done("unread"));
    return check;
  }
  // ---- r100 H2-1 PR B: a phone with no kept copy (a new phone, or site data cleared) ----
  // Once per Standings open, the session-free verified read History and Final Winner use for finished Showdowns
  // (js/sparkCompletedShowdownReader.js readActiveShowdown: the rivalry, the setup ledger, then each accepted season's
  // commit, public results and both role results, stopping at the first commit not ACKNOWLEDGED; 3 + 4n documents for n
  // accepted seasons). Its result is verified there and again by the adapter, then kept (cms.liveStandings.v1), so the next
  // open is the one-read check above. No listener, no retry; THIS SHOWDOWN waits for it at most SF_COPY_READ_MS, then says
  // how to load it ("continue it from Home"); an answer that lands later still shows (and is kept). Any failure: the notice.
  let sfFresh=null;
  const SF_FRESH_MODULES=[["ssjr-shared-setup-catalog","js/sharedShowdownCatalog.js","CareerModeSharedShowdownCatalog"],["ssjr-shared-setup-protocol","js/sharedShowdownSetup.js","CareerModeSharedShowdownSetup"],["ssjr-season-results-protocol","js/sharedSeasonResults.js","CareerModeSharedSeasonResults"],["ssjr-season-commit-protocol","js/sharedSeasonCommit.js","CareerModeSharedSeasonCommit"],["ssjr-canonical-scoring-protocol","js/sharedCanonicalScoring.js","CareerModeSharedCanonicalScoring"],["ssjr-history-convergence-protocol","js/sharedHistoryConvergence.js","CareerModeSharedHistoryConvergence"],["career-completed-reader","js/sparkCompletedShowdownReader.js","CareerModeSparkCompletedShowdownReader"]];
  function sfFreshView(snapshot,rid){
    let fresh=sfFresh&&sfFresh.rid===rid?sfFresh:null;
    if(fresh&&fresh.open!==sfCopyOpen){if(fresh.status==="reading")fresh.open=sfCopyOpen;else fresh=null;}
    if(!fresh)fresh=sfStartFresh(snapshot,rid);
    if(fresh.status==="reading")return fresh.late?null:{status:"loading"};
    return fresh.status==="done"?sfVerifiedView(snapshot,fresh.copy):null;
  }
  function sfStartFresh(snapshot,rid){
    const fresh={rid,open:sfCopyOpen,status:"reading",late:false};sfFresh=fresh;
    const wakeIfMine=()=>{if(sfFresh===fresh){signature="";wake();}};
    root.setTimeout?.(()=>{if(fresh.status==="reading"){fresh.late=true;wakeIfMine();}},SF_COPY_READ_MS);
    fresh.promise=Promise.resolve().then(async()=>{
      const {services,runtime}=await sfServices();
      // the reader's protocols (the same files the live season providers load), then the reader
      if(typeof root.loadRuntimeScript==="function")for(const [key,file,name] of SF_FRESH_MODULES)await root.loadRuntimeScript(key,file,()=>Boolean(root[name]));
      const reader=root.CareerModeSparkCompletedShowdownReader;if(typeof reader?.readActiveShowdown!=="function")throw new Error("STANDINGS_FRESH_READER");
      const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(x=>x))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
      const read=await reader.readActiveShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user:services.auth.currentUser,rivalryId:rid});
      if(!read||read.status!=="active"||read.rivalryId!==rid)throw new Error(read?.code||"STANDINGS_FRESH_UNAVAILABLE");
      const copy=read.projection?sfFreshHistory(read,rid):sfFreshZero(read,rid);
      // kept only when the adapter takes it exactly as it would take live numbers
      if(!copy||!sfVerifiedView(sfSnapshot(),copy))throw new Error("STANDINGS_FRESH_UNVERIFIED");
      // r100 Verify F1: a late answer never replaces a newer copy kept meanwhile (the live progression's, with more seasons
      // accepted, or a finished last season); that copy is shown after its own check instead.
      const kept=sfKeptCopy(rid);if(kept&&(kept.accepted>copy.accepted||kept.terminal===true&&copy.terminal!==true))throw new Error("STANDINGS_FRESH_SUPERSEDED");
      fresh.copy=copy;fresh.status="done";
      // this open's freshness is the read itself: the kept copy is current for this open with no second read
      sfCopyCheck={key:sfCopyKey(copy),open:fresh.open,status:"current"};
      try{root.writeStorageValue?.(SF_LIVE_COPY_KEY,JSON.stringify(copy.history?{schemaVersion:1,rivalryId:rid,history:copy.history}:{schemaVersion:1,rivalryId:rid,view:copy.multi}),true);}catch(_){}
    }).catch(()=>{fresh.status="failed";}).then(wakeIfMine);
    return fresh;
  }
  function sfFreshHistory(read,rid){
    const p=read.projection;
    const history={ok:true,authoritative:true,runtimeRevision:"1.9.1-r12",phase:"HISTORY_CONVERGED",revision:1,rivalryId:rid,managerRole:read.managerRole,throughSeason:p.acceptedSeasons,acceptedRevisionKey:p.acceptedRevisionKey,projection:p};
    return {rivalryId:rid,multi:null,history:JSON.parse(JSON.stringify(history)),accepted:p.acceptedSeasons,total:p.totalSeasons,terminal:false,revisionKey:p.acceptedRevisionKey||""};
  }
  // No season accepted yet: 0 - 0, season 1 of the verified setup (the adapter's zero view; no projection exists yet).
  function sfFreshZero(read,rid){
    const st=read.setup;if(!st||![1,3,5,10].includes(st.totalSeasons)||typeof st.leagueId!=="string"||typeof st.clubs?.playerOne!=="string"||typeof st.clubs?.playerTwo!=="string")return null;
    const multi={ok:true,authoritative:true,rivalryId:rid,managerRole:read.managerRole,state:{rivalryId:rid,acceptedSeasons:0,totalSeasons:st.totalSeasons,activeSeason:1,leagueId:st.leagueId,fixedClubs:{playerOne:st.clubs.playerOne,playerTwo:st.clubs.playerTwo},terminal:false,acceptedRevisionKey:""}};
    return {rivalryId:rid,multi,history:null,accepted:0,total:st.totalSeasons,terminal:false,revisionKey:""};
  }
  // Standings opening (its loader's prepare): a fresh check for this open, waited for at most SF_COPY_READ_MS behind the
  // loading screen, and only when the live numbers cannot come (in the game nothing changes and nothing is read).
  // Each entry to Standings is one open (Codex P2 on #1649). The loader runs prepare on the first entry only (js/v10Screens.js
  // keeps it in screenLoads), so the open starts at whichever comes first, that prepare or career-mode-screen-shown for
  // Standings, and ends when another screen is shown; redraws and a second signal for the same entry add no read.
  let sfInStandings=false;
  function sfEnterStandings(){if(sfInStandings)return;sfInStandings=true;sfCopyOpen+=1;sfLoadingSince=0;}
  function sfStandingsShown(screen){if(screen!=="standings"){sfInStandings=false;return;}sfPrepareKeptStandings();}
  // CHECK AGAIN (in the game, live numbers late): a new open on the player's tap: the live wait once more, then the copy's check.
  function sfStandingsCheckAgain(){sfInStandings=false;sfPrepareKeptStandings();signature="";wake();}
  function sfPrepareKeptStandings(){
    sfEnterStandings();
    try{
      const snapshot=sfSnapshot(),view=root.CareerModeSharedActiveShowdownAdapter?.rivalryView(snapshot);
      if(!view||view.status!=="loading"||sfLiveCanArrive())return Promise.resolve();
      sfKeptView(snapshot,typeof snapshot.pair?.rivalryId==="string"?snapshot.pair.rivalryId:"");// starts this open's one read when a copy is kept
      const rid=typeof snapshot.pair?.rivalryId==="string"?snapshot.pair.rivalryId:"",open=sfCopyOpen;
      const freshPending=()=>{const f=sfFresh;return f&&f.open===open&&f.status==="reading"&&f.promise?f.promise:null;};
      const check=sfCopyCheck;
      // a copy found behind goes on to this open's verified read, still behind the loading screen (Verify F1)
      const pending=check&&check.open===open&&check.status==="checking"&&check.promise?check.promise.then(()=>{if(check.status!=="behind"||sfCopyOpen!==open)return null;sfKeptView(sfSnapshot(),rid);return freshPending();}):freshPending();
      return pending?Promise.race([pending,new Promise(r=>root.setTimeout(r,SF_COPY_READ_MS))]).catch(()=>{}):Promise.resolve();
    }catch(_){return Promise.resolve();}
  }
  // r100 H2-1 PR C: Rivalry Statistics out of the game asks for the same THIS SHOWDOWN view (js/rivalryLegacyV10.js): one
  // open of its own, so the same kept copy and one check (or, with no copy, the one verified read), waited for at most
  // SF_COPY_READ_MS; null when there is nothing verified to show (the notice stays).
  // Each Rivalry Statistics load is an open of its own, and leaves none behind (the next Standings entry starts its own).
  async function sfKeptShowdownView(){
    try{sfInStandings=false;await sfPrepareKeptStandings();const view=currentRivalry();return view&&["ready","empty"].includes(view.status)?view:null;}catch(_){return null;}
    finally{sfInStandings=false;}
  }
  function sfLiveCanArrive(){
    try{return Boolean(root.CareerModeProductionSharedHistoryConvergence?.isActive?.()&&root.CareerModeProductionSharedShowdownSetup?.getState?.()?.sessionId);}catch(_){return false;}
  }
  // A supplied model first, then the provider-backed career model shared with Stats, Trophy Room and History.
  // CE2PG: Standings only reused the model another screen last read, so opened first it said "unavailable" and
  // after a newer Showdown closed it kept the older career. Each Standings open now refreshes that model once
  // (the same exact gets Career Statistics makes when it opens); Career says Loading until it lands.
  // r100 H1 F5 (half-up connection: Firestore requests hang with no error while the phone says online): CAREER said
  // "Loading standings." for as long as the read hung. Now it waits at most SF_CAREER_WAIT_MS; after that it shows the last
  // career numbers this page loaded with a "still updating" line, or, with none, says so with TRY AGAIN. The read itself is
  // not cut: when its answer lands it still updates the screen. TRY AGAIN (the player's tap) is the only new read; there is
  // no automatic retry, and a career that loads in time makes no extra read.
  const SF_CAREER_WAIT_MS=12000;
  let standingsCareerLoad=null,standingsCareerSlow=false;
  function sfOnlineCareer(){const id=state("CareerModeOnlinePlayerIdentity");return id?.registered===true&&["daniel","nik"].includes(id.managerId);}
  function refreshStandingsCareer(){
    if(standingsCareerLoad||!sfOnlineCareer()||typeof root.loadRuntimeScript!=="function")return;
    standingsCareerSlow=false;
    const load=standingsCareerLoad=Promise.resolve().then(async()=>{
      if(!root.CareerModeRivalryLegacyV10)await root.loadRuntimeScript("rivalry-legacy-v10","js/rivalryLegacyV10.js",()=>Boolean(root.CareerModeRivalryLegacyV10));
      await root.CareerModeRivalryLegacyV10.loadCareerModel();
    }).catch(()=>{}).then(()=>{if(standingsCareerLoad===load){standingsCareerLoad=null;standingsCareerSlow=false;}signature="";wake();});
    try{root.setTimeout(()=>{if(standingsCareerLoad===load){standingsCareerSlow=true;signature="";wake();}},SF_CAREER_WAIT_MS);}catch(_){}
  }
  // TRY AGAIN on CAREER: a fresh read for this page (the one still hanging can no longer publish over it).
  function sfRetryStandingsCareer(){if(!standingsCareerSlow)return;standingsCareerLoad=null;standingsCareerSlow=false;refreshStandingsCareer();signature="";wake();}
  function currentCareer(){try{const supplied=typeof careerStatisticsModel!=="undefined"?careerStatisticsModel:null,kept=root.CareerModeRivalryLegacyV10?.cachedCareerModel?.()??null;if(supplied!=null)return supplied;
    if(!standingsCareerLoad)return kept;
    if(!standingsCareerSlow)return {status:"loading"};
    return kept&&["ready","partial","empty"].includes(kept.status)?{...kept,updating:true}:{status:"unavailable",notice:"retry"};
  }catch(_){return null;}}
  // HO-068: Team V's markup still names the plates-v2 phone plate; the Final Winner phone picture is the board room now
  // (its 590 px copy at the smallest download size, html[data-assets="0"]).
  // r100 B7: the old Season Results phone room, phone managers and desktop hands, and the Final Winner near arms, sit in
  // layers that are hidden at every size, tier and fallback (the clubhouse rooms paint both men), so their pictures are
  // taken out before the markup is used and the browser never downloads them.
  function sfRooms(text){
    const lean=root.document?.documentElement?.dataset?.assets==="0";
    return text.split("plates-v2/ENV_FINAL_WINNER_PHONE_V2.webp").join("plates-hc/ENV_BOARD_PHONE_HC_V3"+(lean?"_590W":"")+".webp")
      .replace(/[ \t]*<source[^>]*(?:OVL_SR_(?:DANIEL|NIK)_(?:HAND_V1_[12]X|PHONE_V1)|ENV_SR_PHONE_V1)\.webp[^>]*>\n?/g,"")
      .replace(/ (?:src|srcset)="[^"]*OVL_FW_(?:DANIEL|NIK)_NEAR_ARM_V1_[12]X\.webp[^"]*"/g,"");
  }
  function stageElement(folder){const holder=root.document.createElement("div");holder.innerHTML=templates[folder];return holder.firstElementChild;}
  const fail=error=>root.console?.warn?.("[Career Mode Showdown] Season visual unavailable",error);
  // r87 (CE2PG season 3: net::ERR_FAILED on TRO_SHOWDOWN_CHAMPION_V1_512.webp on both phones): Season Results and Final
  // Winner both draw the Showdown Champion trophy, and the last season swaps one stage for the other in the same host, so
  // the first <img> was removed while its load was still in the service worker and the load was cancelled. The trophy is
  // now loaded once into memory while the screen prepares (behind the loading screen, at most 2.5 s, never an error), and
  // both stages take it from there. Same URL as the stages use, so it is the same cache entry.
  const TROPHY_PATH="visual-assets/v10_1/shared/trophies-hc/TRO_HC_1_V2_512.webp";
  let trophyWarm=null,trophyImage=null;
  function sfWarmTrophy(){
    if(trophyWarm)return trophyWarm;
    if(typeof root.Image!=="function"||!root.document)return Promise.resolve(false);
    trophyWarm=new Promise(resolve=>{
      let settled=false;const finish=ok=>{if(settled)return;settled=true;if(!ok)trophyWarm=null;resolve(ok);};
      try{const img=trophyImage=new root.Image();img.decoding="async";img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src=new root.URL(TROPHY_PATH,root.document.baseURI).href;root.setTimeout(()=>finish(false),2500);}catch(_error){finish(false);}
    });
    return trophyWarm;
  }
  async function prepare(folder){
    if(folder==="season-results"||folder==="final-winner")await sfWarmTrophy();
    if(!templates[folder]){const r=await root.fetch(assetUrl(BASE+folder+"/app-shell.html"));if(!r.ok)throw new Error("V10_RESULTS_TEMPLATE");templates[folder]=sfRooms(await r.text());}
    if(folder!=="season-results"&&!strings[folder]){const r=await root.fetch(assetUrl(BASE+folder+"/app-strings.json"));if(!r.ok)throw new Error("V10_RESULTS_STRINGS");strings[folder]=(await r.json()).strings;strings[folder].previewLabel="";}
  }
  // The skin mounts after the legacy form is live and reparents it (and the action row). Moving a focused
  // field blurs it, so a value typed at that moment would land on <body>; put focus back on the same field.
  function sfKeepFocus(work){
    const doc=root.document,active=doc?.activeElement;
    try{return work();}finally{if(active&&active!==doc.body&&active.isConnected&&doc.activeElement!==active&&typeof active.focus==="function")active.focus({preventScroll:true});}
  }
  function restoreFinal(host){
    host.querySelector(".v10GoldenStage")?.remove();host.classList.remove("v10GoldenMode");
    const final=host.querySelector(".v10FinalStage"),review=root.document.getElementById("seasonReviewPanel"),season=host.querySelector(".v10SeasonStage");
    if(final){root.document.getElementById(REMATCH_ID)?.remove();for(const id of ["sharedTerminalClosePanel","sharedFinalReconciliationPanel"]){const n=root.document.getElementById(id);if(n&&review)review.appendChild(n);}const actions=root.document.getElementById("completeSeason")?.closest(".seasonEntryActions");if(actions&&season)season.querySelector(".season-layout").appendChild(actions);final.v10StageHandle?.destroy();final.remove();}
    if(season)season.hidden=false;
    host.classList.remove("v10FinalMode");
  }
  // JOB-1807: return to the existing published-results review without changing provider or Save state.
  function reviewFinalSeason(){
    const host=root.document?.getElementById("seasonEntry");
    if(!host?.querySelector(".v10FinalStage"))return false;
    finalSeasonReview=true;restoreFinal(host);return true;
  }
  // r87 Rematch: one more button in the Final Winner's own exit row (same kit, same row, nothing moves or hides). Daniel's
  // runs the normal START (js/onlinePlayerIdentity.js openRematch: the same reads and writes as Home START) and opens the seasons
  // screen with the closed length picked; its START leads to the usual league wheel with WAITING, then clubs. Nik's goes Home.
  const REMATCH_ID="finalWinnerRematch";let rematchBusy=false;
  function sfRematchLabel(button,rematch){
    const length=`${rematch.seasons} SEASON${rematch.seasons===1?"":"S"}`,sub=rematch.starter?(rematchBusy?"STARTING…":length):"DANIEL STARTS IT";
    if(button.dataset.rematchLabel!==sub){
      const doc=root.document,main=doc.createElement("span"),small=doc.createElement("small");
      main.className="finalWinnerRematchMain";main.textContent="REMATCH";small.className="finalWinnerRematchSub";small.textContent=sub;
      button.replaceChildren(main,small);button.dataset.rematchLabel=sub;
    }
    button.setAttribute("aria-label",rematch.starter?`Rematch: a new Showdown with Nik, ${rematch.seasons} season${rematch.seasons===1?"":"s"} picked`:"Rematch: Daniel starts it. Go to Showdown Home to join his code");
    button.disabled=rematch.starter&&rematchBusy;if(rematchBusy&&rematch.starter)button.setAttribute("aria-busy","true");else button.removeAttribute("aria-busy");
  }
  function sfRematchButton(actions,rematch){
    root.document.getElementById(REMATCH_ID)?.remove();
    if(!actions||!rematch)return null;
    const button=root.document.createElement("button");button.type="button";button.id=REMATCH_ID;button.className="menuButton finalWinnerRematch";
    button.dataset.rematchSeasons=String(rematch.seasons);button.dataset.rematchStarter=rematch.starter?"true":"false";
    sfRematchLabel(button,rematch);
    button.addEventListener("click",event=>{
      event.preventDefault();
      if(!rematch.starter){if(typeof root.navigateTo==="function")void Promise.resolve(root.navigateTo("mainMenu")).catch(fail);return;}
      const identity=root.CareerModeOnlinePlayerIdentity;
      if(rematchBusy||typeof identity?.openRematch!=="function")return;
      rematchBusy=true;sfRematchLabel(button,rematch);
      Promise.resolve().then(()=>identity.openRematch(rematch.seasons)).catch(fail).finally(()=>{rematchBusy=false;if(button.isConnected)sfRematchLabel(button,rematch);});
    });
    const back=actions.querySelector(":scope > .backButton");actions.insertBefore(button,back||null);
    return button;
  }
  function renderFinal(host,frame,rematch=null){
    if(!frame.winner){restoreFinal(host);return;}
    if(frame.golden&&!goldenPassed.has(frame.golden.key)){renderGolden(host,frame,rematch);return;}
    let final=host.querySelector(".v10FinalStage");
    // A changed frame rebuilds supplementary art only. Live protocol panels move intact. r93: a Golden Showdown screen in
    // front of it (SEE FINAL WINNER) goes the same way.
    if(final||host.querySelector(".v10GoldenStage"))restoreFinal(host);
    final=stageElement("final-winner");final.classList.add("v10FinalStage");host.appendChild(final);
    for(const [id,slot] of [["sharedTerminalClosePanel","v10TerminalSlot"],["sharedFinalReconciliationPanel","v10ReconciliationSlot"]]){const live=root.document.getElementById(id);if(live)final.querySelector("#"+slot).appendChild(live);}
    const actions=root.document.getElementById("completeSeason")?.closest(".seasonEntryActions");if(actions)final.querySelector("#v10ExitSlot").appendChild(actions);
    sfRematchButton(actions,rematch);
    const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;host.classList.add("v10FinalMode");
    root.FINAL_WINNER_ROOT=final;root.FINAL_WINNER_FIXTURES={strings:strings["final-winner"],frames:{LIVE:frame}};root.ShowdownFinalWinnerBoot();
    sfSackedMarks(final,frame);
    sfTurningMount(final,frame);
  }
  // r100 Turning Points on the Final Winner's own results panel: a third column on desktop, a third tab (TURNING POINTS) next to
  // SUMMARY and HONOURS on phones, a full-width row on the upright tablet. Words only from the frame's lines; nothing is added
  // when there are none, and a failure takes back what it added.
  function sfTurningMount(final,frame){
    const tp=frame?.turningPoints,panel=final?.querySelector?.(".finalWinnerResultsPanel");
    if(!tp||!Array.isArray(tp.lines)||!tp.lines.length||!panel)return;
    const doc=root.document,added=[];
    try{
      const honoursTab=panel.querySelector("#finalWinnerTabHonours"),tabs=panel.querySelector(".finalWinnerPhoneTabs");
      if(honoursTab&&tabs){
        const input=doc.createElement("input");input.type="radio";input.name=honoursTab.name;input.id="finalWinnerTabTurning";input.className="finalWinnerTabInput";
        honoursTab.after(input);added.push(input);
        const label=doc.createElement("label");label.htmlFor="finalWinnerTabTurning";label.setAttribute("role","tab");label.setAttribute("aria-controls","finalWinnerTurningPoints");label.textContent="TURNING POINTS";
        tabs.appendChild(label);added.push(label);
      }
      const section=doc.createElement("section");section.id="finalWinnerTurningPoints";section.className="finalWinnerTurning";section.setAttribute("aria-label","Turning points");
      const head=doc.createElement("h3");head.className="finalWinnerTurningHead";head.textContent="TURNING POINTS";
      const list=doc.createElement("ol");list.className="finalWinnerTurningList";
      for(const line of tp.lines.slice(0,3)){
        const item=doc.createElement("li");item.className="finalWinnerTurningLine";item.dataset.kind=String(line.kind||"");
        const kicker=doc.createElement("b");kicker.className="finalWinnerTurningKicker";kicker.textContent=String(line.kicker||"");
        const text=doc.createElement("span");text.className="finalWinnerTurningText";text.textContent=String(line.text||"");
        item.append(kicker,text);list.appendChild(item);
      }
      section.append(head,list);(panel.querySelector(".finalWinnerHonours")||panel.lastElementChild)?.after(section);added.push(section);
      panel.classList.add("v10HasTurning");
      sfTurningWatchFit(panel,section);
    }catch(error){for(const node of added)node.remove();panel.classList.remove("v10HasTurning","v10TurningNoRoom");fail(error);}
  }
  // The desktop third column stays only where it really fits: every line whole and inside the panel, and clear of every word of
  // the summary and the honours. A window too small for it keeps today's two-part panel (v10TurningNoRoom). Measured when the
  // column first shows, on every window resize and when the fonts settle. The tab layouts (phones, tablets) are left to their rules.
  function sfTurningFit(panel,section){
    if(!panel.isConnected)return;
    const view=root,shown=el=>Boolean(el)&&view.getComputedStyle(el).display!=="none",tabs=panel.querySelector(".finalWinnerPhoneTabs");
    panel.classList.remove("v10TurningNoRoom");
    if(shown(tabs)||!shown(section))return;
    const box=section.getBoundingClientRect();let room=section.scrollHeight<=section.clientHeight+1;
    for(const line of section.querySelectorAll(".finalWinnerTurningLine")){
      const r=line.getBoundingClientRect();
      if(line.scrollWidth>line.clientWidth+1||line.scrollHeight>line.clientHeight+1||r.top<box.top-1||r.bottom>box.bottom+1)room=false;
    }
    for(const cell of panel.querySelectorAll(".finalWinnerMetaStrip *, .finalWinnerHonours *")){
      if(!room)break;if(cell.children.length||!cell.textContent.trim())continue;
      const r=cell.getBoundingClientRect();
      if(r.width&&r.height&&r.right>box.left-4&&r.left<box.right+4&&r.bottom>box.top&&r.top<box.bottom)room=false;
    }
    if(!room)panel.classList.add("v10TurningNoRoom");
  }
  function sfTurningWatchFit(panel,section){
    const fit=()=>{try{sfTurningFit(panel,section);}catch(error){panel.classList.add("v10TurningNoRoom");}};
    let observer=null;
    const stop=()=>{root.removeEventListener?.("resize",onResize);observer?.disconnect();};
    function onResize(){if(!panel.isConnected){stop();return;}fit();}
    fit();root.addEventListener?.("resize",onResize);
    if(typeof root.ResizeObserver==="function"){observer=new root.ResizeObserver(onResize);observer.observe(section);}
    root.document?.fonts?.ready?.then(onResize,()=>{});
  }
  // r93 Golden Showdown screen (part A; Nik's card 2026-11-14 16:33 UTC: right BEFORE Final Winner). When the verified final
  // result is Golden it is drawn in place of the Final Winner, with one button, SEE FINAL WINNER, which draws the Final Winner
  // exactly as before (its ceremony, exits and live panels are untouched; they wait in the Season Results stage meanwhile, as
  // before a Final Winner is drawn). It shows again after a reload or a late join (the same CLOSED-terminal path as Final
  // Winner); this device's "seen" mark only skips its entrance motion, never the screen. Board room as Final Winner (the same
  // cached pictures), every word on the counter or between the two faces, nothing over a face or a button, no dimming.
  // The gold trophy (r93 HO-080, Nik 2026-11-14/15): the winner's own cast-gold bust, Team V's TRO_HC_6_GOLDEN (the hero
  // size here): the bust of the manager on 150, never the Champion trophy. Prime Pack points go to one manager a season, so two
  // managers cannot both close on 150 (Nik 2026-11-15); if a frame ever named both, the first in Daniel/Nik order stands alone.
  const GOLDEN_BUSTS=Object.freeze({daniel:"visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_DANIEL_V1_1024.webp",nik:"visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_1024.webp"});
  const goldenPassed=new Set(),goldenAnimated=new Set();
  const goldenNames={daniel:"DANIEL",nik:"NIK"};
  // The Golden screen's own rules, added once (Team V's sheets stay frozen). Desktop: the board room fitted to the screen's height
  // as on Final Winner (--gk is one plate pixel: the plate is 1536x864, the lip of the counter is at y 641, Daniel's face ends at
  // 29.3% of the width and Nik's starts at 67.06%, both faces end 32.6% down). The title and the name sit between the faces,
  // the gold trophy stands on the lip between the two men, and the season strip and the button stand on the counter.
  // Upright phones: the board phone plate (lip at 1098 of 2096); the title above both heads, everything else on the counter.
  function sfGoldenRule(doc){
    const parent=doc?.head||doc?.documentElement;if(!parent||typeof doc.createElement!=="function"||doc.getElementById?.("v10GoldenRule"))return;
    const style=doc.createElement("style");style.id="v10GoldenRule";const u=f=>assetUrl(BASE+"plates-hc/"+f);
    style.textContent=`
#app #seasonEntry.v10GoldenMode { position:relative;inset:auto;height:auto;min-height:0;margin:0;padding:0; }
#app #seasonEntry .v10GoldenStage {
 --g-gold:#ffd34d;--g-gold-hi:#fff1b8;--g-ink:#f5eacb;--g-line:#d9b64e;
 position:relative;box-sizing:border-box;width:100%;margin:0;padding:0;overflow:hidden;color:var(--g-ink);text-align:center;
 font-family:var(--sd-font-condensed,sans-serif);background-color:#1d1a16;
}
#app #seasonEntry .v10GoldenStage .goldenRoom { display:none; }
#app #seasonEntry .v10GoldenStage :is(.goldenTitleBlock,.goldenWho,.goldenTrophy,.goldenCounter) { position:absolute;left:50%;translate:-50% 0;margin:0;z-index:2; }
#app #seasonEntry .v10GoldenStage p { margin:0; }
#app #seasonEntry .v10GoldenStage .goldenEyebrow { font-size:12px;font-weight:700;line-height:16px;letter-spacing:.32em;padding-inline-start:.32em;color:var(--g-ink);text-shadow:0 1px 2px #000; }
#app #seasonEntry .v10GoldenStage .goldenTitle { margin:4px 0 0;font-size:40px;font-weight:800;line-height:1;letter-spacing:.14em;padding-inline-start:.14em;color:var(--g-gold);white-space:nowrap;text-shadow:0 1px 0 #6b4a12,0 2px 3px #000; }
#app #seasonEntry .v10GoldenStage .goldenWho { width:max-content;max-width:calc(100% - 32px); }
#app #seasonEntry .v10GoldenStage .goldenName { font-size:28px;font-weight:800;line-height:1.1;letter-spacing:.12em;padding-inline-start:.12em;color:var(--g-gold-hi);text-shadow:0 1px 2px #000; }
#app #seasonEntry .v10GoldenStage .goldenScore { margin-top:4px;font-size:16px;font-weight:700;line-height:20px;letter-spacing:.16em;padding-inline-start:.16em;text-shadow:0 1px 2px #000; }
#app #seasonEntry .v10GoldenStage .goldenScore b { font-size:20px;color:var(--g-gold); }
#app #seasonEntry .v10GoldenStage .goldenTrophy { display:block;pointer-events:none; }
#app #seasonEntry .v10GoldenStage .goldenTrophyImg { display:block;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 18px 24px rgb(0 0 0 / .66)); }
#app #seasonEntry .v10GoldenStage .goldenCounter { display:flex;flex-direction:column;align-items:center;gap:8px;width:min(calc(100% - 32px),680px); }
#app #seasonEntry .v10GoldenStage .goldenStripLabel { font-size:12px;font-weight:700;line-height:16px;letter-spacing:.24em;padding-inline-start:.24em;color:var(--g-ink); }
#app #seasonEntry .v10GoldenStage .goldenStrip { display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:8px;width:100%;margin:0;padding:0;list-style:none; }
#app #seasonEntry .v10GoldenStage .goldenSeason { display:grid;justify-items:center;gap:0;min-width:0;padding:4px 2px 6px;border:1px solid #e8c46599;background:linear-gradient(#141412f2,#070807ee);box-shadow:inset 0 0 0 2px #57411955; }
#app #seasonEntry .v10GoldenStage .goldenSeason small { font-size:12px;font-weight:700;line-height:16px;letter-spacing:.08em;color:var(--g-ink); }
#app #seasonEntry .v10GoldenStage .goldenSeason b { font-size:20px;font-weight:800;line-height:24px;color:var(--g-gold);white-space:nowrap; }
#app #seasonEntry .v10GoldenStage .goldenSeason b i { font-style:normal;margin:0 2px;color:var(--g-ink); }
#app #seasonEntry .v10GoldenStage .goldenActions { display:flex;justify-content:center;width:100%;margin-top:8px; }
#app #seasonEntry .v10GoldenStage .goldenSeeFinal {
 flex:0 0 auto;width:auto;min-width:min(100%,280px);max-width:100%;min-height:48px;margin:0;padding:0 24px;border:2px solid #e8c267;border-radius:0;
 background:linear-gradient(#fff0b0,#e4b94b 65%,#a47723);color:#17130a;box-shadow:none;cursor:pointer;
 font:700 15px/1 var(--sd-font-condensed,sans-serif);letter-spacing:.1em;
 clip-path:polygon(3% 0,97% 0,100% 13%,100% 87%,97% 100%,3% 100%,0 87%,0 13%);transition:filter 120ms ease-out;
}
#app #seasonEntry .v10GoldenStage .goldenSeeFinal:hover { filter:brightness(1.08); }
#app #seasonEntry .v10GoldenStage .goldenSeeFinal:active { filter:brightness(.88); }
#app #seasonEntry .v10GoldenStage .goldenSeeFinal:focus-visible { outline:3px solid #fff5c4;outline-offset:-6px; }
/* Desktop and wide windows, and any sideways window over 500px tall (800x600 too): the board room fitted to the screen's
   height, centred, the room's own wood colour either side. */
@media (min-width:901px) and (min-height:501px), (min-width:901px) and (orientation:portrait), (min-height:501px) and (orientation:landscape) {
 #app #seasonEntry .v10GoldenStage {
  --gh:max(600px,100svh);--gk:calc(var(--gh) / 864);
  /* the room sits exactly where Final Winner draws it (100svh tall, lowered just enough for the hair to clear the top bar by
     10px), so SEE FINAL WINNER changes the words, not the room */
  --gdrop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - var(--gh) * .0567));
  /* Codex on #1465: on a short window (1100x600) the counter under the lip ran past the room; the stage now grows to hold
     the strip and SEE FINAL WINNER, and main scrolls to them. The room keeps its size (background-size), it is not stretched. */
  height:max(var(--gh),calc(var(--gdrop) + 641 * var(--gk) + 12px + 176px));
  background-image:url("${u("ENV_BOARD_PLATE_HC_V3_1X.webp")}");background-repeat:no-repeat;background-position:50% var(--gdrop);background-size:auto var(--gh);
 }
 html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #seasonEntry .v10GoldenStage { background-image:image-set(url("${u("ENV_BOARD_PLATE_HC_V3_1X.webp")}") 1x,url("${u("ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x); }
 #app #seasonEntry .v10GoldenStage .goldenTitleBlock { top:calc(var(--sd-nav-top-h,52px) + 16px); }
 /* narrower windows (800x600): the title stays clear of the two faces */
 #app #seasonEntry .v10GoldenStage .goldenTitle { font-size:clamp(26px,min(4.2vw,calc(46 * var(--gk))),40px); }
 #app #seasonEntry .v10GoldenStage .goldenWho { top:calc(var(--sd-nav-top-h,52px) + 92px);max-width:calc(1536 * var(--gk) * .3776 - 32px); }
 #app #seasonEntry .v10GoldenStage .goldenTrophy { top:calc(var(--gdrop) + 641 * var(--gk) - 300 * var(--gk) * 744 / 768);height:calc(300 * var(--gk));width:calc(200 * var(--gk)); }
 #app #seasonEntry .v10GoldenStage .goldenCounter { top:calc(var(--gdrop) + 641 * var(--gk) + 12px); }
}
@media (min-width:1537px) and (min-height:501px), (min-width:901px) and (min-height:865px) {
 #app #seasonEntry .v10GoldenStage { background-image:image-set(url("${u("ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x); }
 html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #seasonEntry .v10GoldenStage { background-image:image-set(url("${u("ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x,url("${u("ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x); }
}
/* r100 H3 F1: a window wider than the room (16:9; 1920x866, 2560x1080) is covered edge to edge, with no flat side bands. The
   room is drawn the window's width there (one plate pixel = 100vw / 1536); its top stays where the hair clears the top bar by
   10px, so the extra height is cut from the counter at the bottom. When the counter's lip falls too low for the strip and
   SEE FINAL WINNER, they ride up just enough to stay on screen (as Final Winner's plaque does) and the trophy stands on them,
   kept under the title lines. At 16:9 and narrower nothing changes. */
@media (min-width:901px) and (min-height:501px) and (min-aspect-ratio:16/9) {
 #app #seasonEntry .v10GoldenStage {
  --gk:max(calc(var(--gh) / 864),min(calc(100vw / 1536),calc(var(--gh) / 864 * 1.4)));
  --gdrop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - 49 * var(--gk)));
  --glip:calc(var(--gdrop) + 641 * var(--gk));
  --gcount:min(calc(var(--glip) + 12px),calc(var(--gh) - 176px));
  --gcup-b:min(var(--glip),calc(var(--gcount) - 8px));
  --gcup-h:min(calc(300 * var(--gk)),calc((var(--gcup-b) - var(--sd-nav-top-h,52px) - 190px) * 768 / 744));
  height:max(var(--gh),calc(var(--gcount) + 176px));
  background-size:auto calc(864 * var(--gk));
 }
 #app #seasonEntry .v10GoldenStage .goldenTrophy { top:calc(var(--gcup-b) - var(--gcup-h) * 744 / 768);height:var(--gcup-h);width:calc(var(--gcup-h) * 2 / 3); }
 #app #seasonEntry .v10GoldenStage .goldenCounter { top:var(--gcount); }
}
/* Upright phones and tablets narrower than 901px: the phone plate from the top, the screen's own height or taller. */
@media (max-width:900px) and (orientation:portrait) {
 #app #seasonEntry .v10GoldenStage {
  --g-ph:max(100svh,calc(100vw * 2096 / 1179));--g-lip:calc(var(--g-ph) * 1098 / 2096);--g-cup:clamp(84px,14svh,140px);
  min-height:max(100svh,calc(var(--g-lip) + 360px));
 }
 #app #seasonEntry .v10GoldenStage .goldenRoom { display:block;position:absolute;top:0;left:50%;translate:-50% 0;width:calc(var(--g-ph) * 1179 / 2096);min-width:100%;height:var(--g-ph);z-index:1;pointer-events:none; }
 #app #seasonEntry .v10GoldenStage .goldenRoom img { display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0; }
 #app #seasonEntry .v10GoldenStage .goldenTitleBlock { top:calc(var(--g-ph) * .03);width:calc(100% - 32px); }
 #app #seasonEntry .v10GoldenStage .goldenTitle { font-size:clamp(28px,8.6vw,40px);letter-spacing:.1em;padding-inline-start:.1em; }
 #app #seasonEntry .v10GoldenStage .goldenTrophy { top:calc(var(--g-lip) - var(--g-cup) * 744 / 768);height:var(--g-cup);width:calc(var(--g-cup) * 2 / 3); }
 #app #seasonEntry .v10GoldenStage .goldenWho { top:calc(var(--g-lip) + 16px); }
 #app #seasonEntry .v10GoldenStage .goldenName { font-size:28px; }
 #app #seasonEntry .v10GoldenStage .goldenCounter { top:calc(var(--g-lip) + 96px);padding-bottom:16px; }
 #app #seasonEntry .v10GoldenStage .goldenStrip { grid-template-columns:repeat(5,minmax(0,1fr)); }
}
/* Sideways phones (any width, 568x320 too) and short windows: the desktop room fitted to the height, a little taller than
   the screen so the counter holds the strip and the button; main scrolls the rest. */
@media (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry .v10GoldenStage {
  --gtop:0px;--gk:calc(max(460px,100svh) / 864);height:calc(max(460px,100svh) + var(--gtop));
  background-image:url("${u("ENV_BOARD_PLATE_HC_V3_1X.webp")}");background-repeat:no-repeat;background-position:50% var(--gtop);background-size:auto calc(864 * var(--gk));
 }
 #app #seasonEntry .v10GoldenStage :is(.goldenTitleBlock,.goldenWho,.goldenTrophy,.goldenCounter) { translate:-50% var(--gtop); }
 #app #seasonEntry .v10GoldenStage .goldenTitleBlock { top:calc(16 * var(--gk)); }
 #app #seasonEntry .v10GoldenStage .goldenTitle { font-size:24px;letter-spacing:.1em;padding-inline-start:.1em; }
 #app #seasonEntry .v10GoldenStage .goldenWho { top:calc(16 * var(--gk) + 52px);max-width:calc(1536 * var(--gk) * .3776 - 16px); }
 #app #seasonEntry .v10GoldenStage .goldenName { font-size:20px; }
 #app #seasonEntry .v10GoldenStage .goldenScore { font-size:13px;line-height:16px; }
 #app #seasonEntry .v10GoldenStage .goldenScore b { font-size:16px; }
 #app #seasonEntry .v10GoldenStage .goldenTrophy { top:calc(641 * var(--gk) - 260 * var(--gk) * 744 / 768);height:calc(260 * var(--gk));width:calc(173 * var(--gk)); }
 #app #seasonEntry .v10GoldenStage .goldenCounter { top:calc(641 * var(--gk) + 6px);gap:4px; }
 #app #seasonEntry .v10GoldenStage .goldenStripLabel { display:none; }
 #app #seasonEntry .v10GoldenStage .goldenSeason { padding:2px 2px 4px; }
 #app #seasonEntry .v10GoldenStage .goldenSeason b { font-size:16px;line-height:20px; }
 #app #seasonEntry .v10GoldenStage .goldenActions { margin-top:4px; }
 #app #seasonEntry .v10GoldenStage .goldenSeeFinal { min-height:44px; }
}
/* A short desktop window (1200x499, mouse, the top bar showing): the whole room sits under the top bar. */
@media (max-height:500px) and (orientation:landscape) and (hover:hover) and (pointer:fine) {
 #app #seasonEntry .v10GoldenStage { --gtop:var(--sd-nav-top-h,52px); }
}
/* The entrance, once per Showdown on a device (calm, 120 / 200 / 320 ms, one ease-out); none under Reduce Motion. */
@keyframes goldenRise { from { opacity:0;transform:translateY(12px); } to { opacity:1;transform:none; } }
#app #seasonEntry .v10GoldenStage.goldenEnter :is(.goldenTitleBlock,.goldenWho,.goldenTrophy,.goldenStripLabel,.goldenSeason,.goldenActions) { animation:goldenRise 320ms cubic-bezier(.16,1,.3,1) both; }
#app #seasonEntry .v10GoldenStage.goldenEnter .goldenWho { animation-delay:120ms; }
#app #seasonEntry .v10GoldenStage.goldenEnter .goldenTrophy { animation-delay:200ms; }
#app #seasonEntry .v10GoldenStage.goldenEnter .goldenStripLabel { animation-delay:320ms; }
#app #seasonEntry .v10GoldenStage.goldenEnter .goldenSeason { animation-delay:calc(320ms + var(--gi,0) * 40ms); }
#app #seasonEntry .v10GoldenStage.goldenEnter .goldenActions { animation-delay:760ms; }
@media (prefers-reduced-motion: reduce) { #app #seasonEntry .v10GoldenStage.goldenEnter * { animation:none !important; } }
html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonEntry .v10GoldenStage.goldenEnter * { animation:none !important; }

/* r96 look 3: desktop caption floor (13px at 1024px and up) */
@media (min-width:1024px){#app #seasonEntry .v10GoldenStage .goldenEyebrow,#app #seasonEntry .v10GoldenStage .goldenStripLabel,#app #seasonEntry .v10GoldenStage .goldenSeason small{font-size: 13px}}

`;
    parent.appendChild(style);
  }
  function goldenReduced(){try{return root.ShowdownMotion?.isReducedMotion?.()===true||root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;}catch(_){return false;}}
  function goldenMarkup(frame){
    const g=frame.golden,who=g.managers.map(m=>goldenNames[m]).join(" AND "),bust=["daniel","nik"].find(m=>g.managers.includes(m));
    const seasons=Array.from({length:GOLDEN.seasons},(_,i)=>g.seasons?.[i]||{season:i+1,daniel:g.managers.includes("daniel")?GOLDEN.seasonMax:null,nik:g.managers.includes("nik")?GOLDEN.seasonMax:null});
    const cell=s=>`<li class="goldenSeason" style="--gi:${s.season-1}"><small>S${s.season}</small><b>${g.managers.map(m=>Number(s[m])).join("<i aria-hidden=\"true\">·</i>")}</b></li>`;
    const score=g.draw?`DRAW · <b>${g.points}</b> OF ${g.points} EACH`:`<b>${frame.totals[g.managers[0]]}</b> OF ${g.points}`;
    const strip=g.draw?"DANIEL · NIK, EVERY SEASON":"15 IN EVERY SEASON";
    return `<picture class="goldenRoom" aria-hidden="true"><img src="${BASE}plates-hc/ENV_BOARD_PHONE_HC_V3${root.document?.documentElement?.dataset?.assets==="0"?"_590W":""}.webp" alt="" decoding="async"></picture>`+
      `<header class="goldenTitleBlock"><p class="goldenEyebrow">CAREER MODE SHOWDOWN 17</p><h2 id="goldenShowdownTitle" class="goldenTitle">GOLDEN SHOWDOWN</h2></header>`+
      `<div class="goldenWho"><p class="goldenName">${who}</p><p class="goldenScore">${score}</p></div>`+
      `<div class="goldenTrophy" aria-hidden="true"><img class="goldenTrophyImg goldenTrophyImg--${bust}" src="${GOLDEN_BUSTS[bust]}" alt="" decoding="async"></div>`+
      `<div class="goldenCounter"><p class="goldenStripLabel">${strip}</p><ol class="goldenStrip" aria-label="Season by season, ${who}">${seasons.map(cell).join("")}</ol>`+
      `<div class="goldenActions"><button type="button" id="goldenSeeFinalWinner" class="menuButton goldenSeeFinal">SEE FINAL WINNER</button></div></div>`;
  }
  // r93 hunt G1: the screen's source changes after it first shows (the automatic close lands, a reload or late join settles),
  // which redrew a new stage mid-entrance. The same Showdown with the same words keeps its stage (and its entrance); the
  // button always takes the newest frame and rematch offer.
  const goldenDrawn=new WeakMap();
  function renderGolden(host,frame,rematch){
    sfGoldenRule(root.document);
    const g=frame.golden,markup=goldenMarkup(frame),kept=host.querySelector(".v10GoldenStage"),was=kept?goldenDrawn.get(kept):null;
    if(kept&&was&&host.classList.contains("v10GoldenMode")&&kept.dataset.goldenKey===g.key&&was.markup===markup){
      was.frame=frame;was.rematch=rematch;const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;return;
    }
    restoreFinal(host);
    const stage=root.document.createElement("section"),drawn={markup,frame,rematch};goldenDrawn.set(stage,drawn);
    stage.className="v10GoldenStage";stage.setAttribute("role","region");stage.setAttribute("aria-labelledby","goldenShowdownTitle");
    stage.dataset.goldenKey=g.key;stage.dataset.golden=g.draw?"draw":g.managers[0];
    // The entrance plays once per Showdown on a device; after a reload or a re-render the screen is simply there.
    const animate=!goldenAnimated.has(g.key)&&!goldenReduced();
    goldenAnimated.add(g.key);if(animate)stage.classList.add("goldenEnter");
    stage.innerHTML=markup;
    stage.querySelector("#goldenSeeFinalWinner").addEventListener("click",event=>{event?.preventDefault?.();goldenPassed.add(g.key);renderFinal(host,drawn.frame,drawn.rematch);});
    const season=host.querySelector(".v10SeasonStage");if(season)season.hidden=true;
    host.appendChild(stage);host.classList.add("v10GoldenMode");
  }
  // r89 Sacked: a small crimson SACKED stamp beside each sacked manager's name (in the totals band, never over a face or a
  // button) and "OF N · SACKED" under the seasons played. The winner still comes only from the totals.
  function sfSackedMarks(final,frame){
    const sacked=frame?.sacked;final.dataset.endedBy=sacked?"sacked":"full";
    final.querySelectorAll?.(".v10SackedStamp")?.forEach?.(node=>node.remove());final.querySelectorAll?.(".v10SackedManager")?.forEach?.(node=>node.classList.remove("v10SackedManager"));if(!sacked)return;
    for(const manager of ["daniel","nik"]){if(sacked[manager]!==true)continue;const host=final.querySelector(`.finalWinnerManager--${manager}`),name=final.querySelector(`#${manager}Name`);if(!host||!name)continue;const stamp=root.document.createElement("em");stamp.className="v10SackedStamp";stamp.textContent="SACKED";name.after(stamp);host.classList.add("v10SackedManager");}
    const played=final.querySelector("#panelSeasons")?.parentElement?.querySelector?.("small");if(played)played.textContent=`OF ${sacked.totalSeasons} · SACKED`;
  }
  // Open the phone tab on the signed-in manager's own card. The provider view can load after the skin mounts,
  // so fall back to the one card the provider left visible, and re-check whenever a card's class changes.
  function sfOwnerTab(stage){
    if(stage.dataset.ownerSet)return;
    let role=state("CareerModeProductionSharedSeasonResults")?.managerRole;
    if(!role){const open=[...stage.querySelectorAll("#daniel-entry-panel,#nik-entry-panel")].filter(card=>!card.classList.contains("hidden"));if(open.length===1)role=open[0].id==="nik-entry-panel"?"playerTwo":"playerOne";}
    if(role!=="playerOne"&&role!=="playerTwo")return;
    const tab=stage.querySelector(role==="playerTwo"?"#season-phone-tab-nik":"#season-phone-tab-daniel");if(tab){tab.checked=true;stage.dataset.ownerSet=role;}
  }
  // The loader stops waiting for a slow stylesheet after a timeout, and Team V's phone rules hide re-classed entry
  // cards. Keep the one rule that decides whether a manager's own card shows inline, so it never waits on a download.
  function sfCardRule(doc){
    const parent=doc?.head||doc?.documentElement;if(!parent||typeof doc.createElement!=="function"||doc.getElementById?.("v10SeasonCardRule"))return;
    const style=doc.createElement("style");style.id="v10SeasonCardRule";
    style.textContent="@media(max-width:900px){#app #seasonEntry.seasonScreenV10>.v10SeasonStage :is(#daniel-entry-panel,#nik-entry-panel):not(.hidden){display:grid!important}}" + `
/* r89 Sacked: a stamp on the manager's name row, beside the name, so it adds no height and the totals never move under
   the results panel (never over a face or a button; no dimming). The name and stamp sit in the two middle tracks and the
   outer 1fr tracks keep the column its full width, so the Special Player chip below keeps its room (gallery 2026-11-06:
   the chip had shrunk to the name row, clipped its rank and touched the trophy). */
#app .v10FinalStage .finalWinnerManager.v10SackedManager{grid-template-columns:minmax(0,1fr) auto auto minmax(0,1fr);column-gap:5px}
#app .v10FinalStage .finalWinnerManager.v10SackedManager>*{grid-column:1/-1}
#app .v10FinalStage .finalWinnerManager.v10SackedManager>small{grid-column:2;grid-row:1;justify-self:end;align-self:center}
#app .v10FinalStage .finalWinnerManager.v10SackedManager>.v10SackedStamp{grid-column:3;grid-row:1;justify-self:start;align-self:center}
#app .v10FinalStage .finalWinnerManager .v10SackedStamp{display:inline-block;margin:0;padding:1px 5px;font:800 9px/1 var(--sd-font-condensed,inherit);font-style:normal;letter-spacing:.18em;color:#fff4f1;background:#9b2530;border:1px solid #f2c45b;border-radius:2px;text-shadow:none;white-space:nowrap}
/* JOB-1206/1207/1208: upright 360x640, 390x844 and 430x932 entry + review; main remains the only scroll owner. */
@media (min-width:340px) and (max-width:370px) and (min-height:600px) and (max-height:680px) and (orientation:portrait),
       (min-width:380px) and (max-width:400px) and (min-height:810px) and (max-height:870px) and (orientation:portrait),
       (min-width:420px) and (max-width:440px) and (min-height:900px) and (max-height:960px) and (orientation:portrait) {
 /* Side-by-side fields + two honours columns squeeze labels at 360px. Stack the sections. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard {

  grid-template-areas:"head" "f1" "f2" "f3" "checks"; row-gap:4px;
 }
 /* A long club, warning or action label must wrap inside the phone, never widen it. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewGrid {
  min-width:0; grid-template-columns:minmax(0,1fr);
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonSummaryCard {
  min-width:0; overflow-wrap:anywhere;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(.season-review-panel .seasonReviewActions button,.season-action-row button) {
  min-width:0; min-height:44px; white-space:normal; overflow-wrap:anywhere;
 }
}
/* JOB-1210: the 932x430 landscape range also matches desktop entry controls.
   Keep the phone's single page scroll and restore 44px targets at this size only. */
@media (min-width:910px) and (max-width:950px) and (min-height:410px) and (max-height:450px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label,
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard .achievementChecks label {
  min-height:44px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label input[type=number] {
  min-height:44px; height:44px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard input[type=checkbox] {
  width:44px; height:44px; min-width:44px; min-height:44px; flex-basis:44px;
 }
}

/* JOB-1211: 768x1024 upright tablet falls above the existing 760px flow layout.
   Apply the same main-only scrolling and normal-flow panels in this tablet range. */
@media(min-width:750px) and (max-width:790px) and (min-height:1000px) and (max-height:1050px) and (orientation:portrait){
 /* 1. One scroll: the app's <main>. The screen grows with its content instead of clipping at 100%. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode){height:auto;overflow:visible}
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage{--sr-hero:min(28svh,180px);position:relative;inset:auto;height:auto;min-height:100%;max-height:none;overflow:visible}
 /* 2. Hero capped: art layers are a fixed band at the top; UI flows below it. */
 #app #seasonEntry .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light){height:var(--sr-hero)}
 #app #seasonEntry .v10SeasonStage .sd-stage__layer--ui{position:relative;inset:auto;padding-top:var(--sr-hero)}
 #app #seasonEntry .v10SeasonStage :is(#season-results-screen,.season-layout){position:static;inset:auto;overflow:visible}
 #app #seasonEntry .v10SeasonStage .season-layout{display:flex;flex-direction:column;gap:8px;padding:8px 12px 12px;pointer-events:auto}
 #app #seasonEntry .v10SeasonStage :is(.season-phone-toolbar,.entry-panel,.season-review-panel,.scoring-panel,.season-action-row,#seasonEntryError){position:relative;inset:auto;width:auto;height:auto;max-height:none;margin:0}
 #app #seasonEntry .v10SeasonStage :is(.season-phone-tab-input,.season-phone-sheet-toggle){top:var(--sr-hero)}
 /* 3. Panels show all their content; no inner scroll, no centring. */
 #app #seasonEntry.seasonScreenV10 :is(.seasonResultCard,.season-review-panel:not(.hidden)){overflow:visible;align-content:start}
 #app #seasonEntry.seasonScreenV10 .season-review-panel:not(.hidden){display:flex!important;flex-direction:column;gap:6px}
 /* 4. Result cards full width, stacked: Daniel (seasonReviewOne) then Nik (seasonReviewTwo). */
 #app #seasonEntry.seasonScreenV10 .season-review-panel .seasonReviewGrid{width:auto;grid-template-columns:1fr;margin:0}
 /* 5. Status lines sit together as one block just above the buttons; buttons last and not sticky. */
 #app #seasonEntry.seasonScreenV10 .season-review-panel>:is(.seasonReviewWarning,.seasonReviewError){order:8;margin:0}
 #app #seasonEntry.seasonScreenV10 .season-review-panel>.seasonReviewWarning:not(.hidden)~.seasonReviewWarning{margin-top:-6px;border-top:1px solid rgb(242 196 91 / .16)}
 #app #seasonEntry.seasonScreenV10 .season-review-panel>.seasonReviewActions{order:9}
 #app #seasonEntry.seasonScreenV10 .season-review-panel .seasonReviewActions{position:static;width:auto;margin:0;padding:0;background:none}
 /* 6. Shared result check in the black-and-gold kit, readable size. */
 #app #seasonEntry.seasonScreenV10 .sharedLocalReconciliationPanel h3{margin:0;color:#f2c45b;font:800 13px/1.2 var(--f17-display,inherit);letter-spacing:1.2px}
 #app #seasonEntry.seasonScreenV10 .sharedLocalReconciliationPanel p{margin:4px 0;font-size:12px;line-height:1.4;color:#c9c2b0}
 #app #seasonEntry.seasonScreenV10 .sharedLocalReconciliationPanel .stateNote{width:auto;color:#efe7d2;background:rgb(5 7 9 / .82);border-left:3px solid #f2c45b}
 /* 7. Entry actions (REVIEW / BACK) follow the results. */
 #app #seasonEntry .v10SeasonStage .season-action-row{position:relative;inset:auto;order:10}

 /* Keep the sole scroll owner as tall as Safari's viewport (r64 Signing Entry). */
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.v10FinalMode)){
  position:fixed;inset:0;height:100svh;height:100dvh;padding:0;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode){position:relative;inset:auto;height:auto;min-height:0;margin:0;z-index:0}
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage{min-height:100svh;min-height:100dvh}
 #app #seasonEntry .v10SeasonStage .sd-stage__registered{display:none}
 /* A normal-flow title gets its own row above the tabs, independent of the art camera's mode. */
 #app #seasonEntry .v10SeasonStage .season-phone-title{display:none}
 #app #seasonEntry .v10SeasonStage .season-title-block{position:relative;inset:auto;margin:8px 12px}
 #app #seasonEntry .v10SeasonStage #screen-title{position:relative;inset:auto;width:min(78vw,310px);height:auto;margin:0 auto;overflow:hidden;clip:auto;clip-path:none;white-space:normal}
 #app #seasonEntry .v10SeasonStage .season-title-wordmark{display:block}
 #app #seasonEntry .v10SeasonStage :is(.season-eyebrow,.season-tagline){display:none}
 /* Both photos have identical boxes, inset equally from the two sides. */
 #app #seasonEntry .v10SeasonStage .season-phone-hero{top:8px;width:34%;height:calc(var(--sr-hero) - 16px);object-fit:contain;object-position:center bottom}
 #app #seasonEntry .v10SeasonStage .season-phone-hero--daniel{left:8%;right:auto}
 #app #seasonEntry .v10SeasonStage .season-phone-hero--nik{left:auto;right:8%}
 #app #seasonEntry .v10SeasonStage .season-phone-toolbar{display:grid;grid-template-columns:1fr 1fr minmax(112px,auto);height:auto;min-height:46px;gap:2px;border:1px solid rgb(242 196 91 / .34);background:#090b0e}
 #app #seasonEntry .v10SeasonStage :is(.season-phone-tab,.season-phone-scoring-open){display:flex;align-items:center;justify-content:center;min-height:44px;padding:6px;color:#f2c45b;font:800 11px/1.2 var(--f17-display,inherit);cursor:pointer}
 #app #seasonEntry .v10SeasonStage :is(.season-phone-tab-input,.season-phone-sheet-toggle){position:absolute;display:block;width:1px;height:1px;opacity:0;pointer-events:none}
 #app #seasonEntry .v10SeasonStage .season-review-panel:not(.hidden){position:relative;inset:auto;width:auto;height:auto;max-height:none;padding:10px 12px;overflow:visible;overscroll-behavior:auto}
 #app #seasonEntry.seasonScreenV10 :is(#seasonReviewOne,#seasonReviewTwo){grid-column:auto}
 #app #seasonEntry.seasonScreenV10 .season-review-panel .seasonReviewActions{position:static;inset:auto;display:flex;flex-wrap:wrap}
 #app #seasonEntry.seasonScreenV10 .season-review-panel .seasonReviewActions button{max-width:100%;min-height:44px;white-space:normal}
 #app #seasonEntry .v10SeasonStage .season-action-row{position:relative;inset:auto;padding-bottom:max(8px,env(safe-area-inset-bottom))}
 #app #seasonEntry .v10SeasonStage .scoring-panel{display:none!important;min-height:0}
 #app #seasonEntry .v10SeasonStage #season-phone-scoring-toggle:checked~.scoring-panel{display:grid!important}
 #app #seasonEntry .v10SeasonStage .season-phone-sheet-close{position:absolute;top:6px;right:6px;display:flex;align-items:center;justify-content:center;width:44px;height:44px;color:#f2c45b;background:#090b0e;border:1px solid #f2c45b;cursor:pointer}
 #app #seasonEntry .v10SeasonStage #season-phone-tab-daniel:checked~.season-phone-toolbar .season-phone-tab--daniel,
 #app #seasonEntry .v10SeasonStage #season-phone-tab-nik:checked~.season-phone-toolbar .season-phone-tab--nik{color:#111;background:#f2c45b}
 #app #seasonEntry .v10SeasonStage :is(.season-phone-tab-input,.season-phone-sheet-toggle):focus-visible~.season-phone-toolbar{outline:3px solid #f2c45b;outline-offset:2px}
}
/* JOB-1212: 1280x650 laptop review grows into the main page scroll instead of
   an inner scroll box. Keep the existing desktop art/title registered to the viewport. */
@media(min-width:1240px) and (max-width:1320px) and (min-height:620px) and (max-height:680px) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.v10FinalMode)){
  position:fixed; inset:0; height:100dvh; padding:0; overflow-x:hidden; overflow-y:auto;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode){
  position:relative; inset:auto; height:auto; min-height:100dvh; overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage{
  position:relative; inset:auto; height:auto; min-height:100dvh; max-height:none; overflow:visible;
 }
 #app #seasonEntry .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light){
  height:100dvh;
 }
 #app #seasonEntry .v10SeasonStage .sd-stage__registered{
  left:0!important; width:100%!important; height:56.25vw!important; top:calc((100dvh - 56.25vw) / 2)!important;
 }
 #app #seasonEntry .v10SeasonStage .sd-stage__layer--ui,
 #app #seasonEntry .v10SeasonStage #season-results-screen{
  position:relative; inset:auto; min-height:100dvh; overflow:visible;
 }
 #app #seasonEntry .v10SeasonStage .season-title-block{height:100dvh; bottom:auto}
 #app #seasonEntry .v10SeasonStage .season-layout:has(.season-review-panel:not(.hidden)){
  position:relative; inset:auto; min-height:100dvh; box-sizing:border-box; padding:31.2dvh 0 16px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel:not(.hidden){
  position:relative; inset:auto; height:auto; max-height:none; margin:0 auto; overflow:visible; overscroll-behavior:auto;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewActions{
  position:static; inset:auto;
 }
 #app #seasonEntry.seasonScreenV10:has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-action-row{
  position:relative; inset:auto; margin:12px auto 0; height:auto;
 }
 #app #seasonEntry.seasonScreenV10:has(.season-review-panel:not(.hidden)) #seasonEntryError{
  position:relative; inset:auto; width:60%; margin:8px auto 0;
 }
}


#app #seasonEntry .v10SeasonPhoneScene { display:none; }
/* JOB-1597: adopted 1226 entry layout, limited to the upright phone range.
   Existing nodes, labels, badges, input values and event handlers remain authoritative.
   Review/error content may grow; main is the only scroll owner. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app main:has(#seasonEntry.seasonScreenV10:not(.hidden):not(.v10FinalMode)) { overflow-y:auto; overflow-x:hidden; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { min-width:0; padding:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage:not([hidden]) {
  min-width:0; min-height:100%; position:relative; box-sizing:border-box;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout {
  position:relative; min-width:0; width:100%; max-width:430px; margin:0 auto;
  min-height:100%; box-sizing:border-box; padding:0 max(16px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
  display:grid; grid-template-columns:minmax(0,1fr);
  grid-template-rows:auto 44px auto auto 56px; gap:6px;
  background:#090b0e;
 }


 /* Leave 430px for the live card, tabs, actions, gaps and bottom inset. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene {
  display:block; grid-column:1; grid-row:1; min-height:80px; height:clamp(80px,calc(100svh - 430px - env(safe-area-inset-bottom)),270px);
  position:relative; margin:0 -10px; overflow:hidden; pointer-events:none;
  background-position:center; background-size:cover;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before,
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after {
  content:""; position:absolute; pointer-events:none; background-repeat:no-repeat;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before {
  inset:0; background-position:left bottom 16%,right bottom 16%;
  background-size:55% 82%,55% 82%;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after {
  inset:68% 2% 0; background-position:center; background-size:contain;
 }
 /* FIX ROUND 1: remove the original hero from layout, regardless of asset filenames. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(img.season-phone-bg,.season-phone-hero--daniel,.season-phone-hero--nik,img.season-title-wordmark) { display:none!important; }
 /* Claude lane: the scene replaces the old hero band, so none of its reserved space stays in flow. */
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage.v10SeasonStage { --sr-hero:0px; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light,.sd-stage__layer--atmosphere) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(img.season-phone-bg,.season-phone-hero,.season-phone-title,.season-title-wordmark) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-title-block { margin:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .sd-stage__layer--ui { padding-top:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) {
  grid-column:1; grid-row:2; min-width:0; min-height:44px; margin:0;
  display:grid; grid-template-columns:1fr 1fr 1.1fr; border:1px solid #f2c45b;
  border-radius:5px; background:#07090deb;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage label:is([for="season-phone-tab-daniel"],[for="season-phone-tab-nik"]) {
  min-width:0; min-height:44px; box-sizing:border-box; padding:3px;
  display:flex; align-items:center; justify-content:center; flex-direction:column;
  font-size:11px; line-height:1.2; letter-spacing:.6px; border:1px solid #ad8739;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) :is(button,label):not([for="season-phone-tab-daniel"]):not([for="season-phone-tab-nik"]) {
  min-width:0; min-height:44px; white-space:normal; padding:3px; font-size:10px; line-height:1.2;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid {
  grid-column:1; grid-row:3; min-width:0; width:100%; margin:0;
  display:grid; grid-template-columns:minmax(0,1fr); gap:0;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard {
  box-sizing:border-box; min-width:0; width:100%; min-height:232px; margin:0; padding:10px;
  grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);
  grid-template-areas:"head head" "f1 checks" "f2 checks" "f3 checks";
  grid-template-rows:auto repeat(3,minmax(44px,auto)); gap:8px 12px;
  border:1px solid #f2c45b; border-radius:8px; overflow:visible;
  background:linear-gradient(125deg,#080b0df5 65%,#73552270);
  box-shadow:inset 0 0 0 3px #ad873922,0 6px 22px #0008;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader {
  grid-area:head; min-height:38px; margin:0; padding:0 0 6px;
  border-bottom:1px solid #f2c45b; gap:8px; flex-wrap:wrap;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader :is(h2,h3) { font-size:23px; margin:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader img { max-width:28px; max-height:28px; object-fit:contain; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label {
  display:flex; justify-content:space-between; align-items:center;
  min-height:44px; gap:6px; font-size:10px; line-height:1.2; letter-spacing:.5px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label input[type=number] {
  box-sizing:border-box; width:54px; min-width:44px; height:44px; min-height:44px;
  flex:0 0 54px; padding:6px; font-size:20px; border:1px solid #f2c45b; border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard .achievementChecks {
  grid-area:checks; min-width:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
  grid-template-rows:repeat(3,minmax(68px,auto)); gap:7px; padding-left:9px; border-left:1px solid #ad873955;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard .achievementChecks label {
  min-width:0; min-height:68px; display:flex; flex-direction:column;
  align-items:flex-start; justify-content:space-between; gap:3px; font-size:10px;
  line-height:1.3; white-space:normal; overflow-wrap:normal; word-break:normal;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard .achievementChecks input[type=checkbox] {
  width:44px; height:44px; min-width:44px; min-height:44px; margin:0; flex:0 0 44px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel {
  grid-column:1; grid-row:4; min-width:0; margin:0; overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row {
  grid-column:1; grid-row:5; min-width:0; margin:0; display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr)); align-items:center; gap:8px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row button {
  box-sizing:border-box; min-width:0; min-height:48px; width:100%; margin:0; padding:8px;
  font-size:10px; line-height:1.3;
  border:1px solid #f2c45b; border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(input,button,label):focus-visible {
  outline:2px solid white; outline-offset:2px;
 }
}

/* JOB-1598: adopted 1229 sideways composition only (740x360 and 844x390).
   Reuse the live form in document order. Review/errors expand in main's flow.
   r100 B7 4th pass: every landscape window under 901 wide and up to 500 tall uses it (it was 560-880 x 340-410; the rest, a
   mouse window at 640-900 x 411-500, phones under 560 wide or 340 tall, a touch screen zoomed to 880 x 411-500, got a black
   single column with no room). From 501 tall the existing layouts take over. */
@media (max-width:900px) and (max-height:500px) and (orientation:landscape) {
 #app main:has(#seasonEntry.seasonScreenV10:not(.hidden):not(.v10FinalMode)) {
  overflow-y:auto; overflow-x:hidden;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { min-width:0; padding:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage:not([hidden]) {
  min-width:0; min-height:100%; height:auto; position:relative; box-sizing:border-box; overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout {
  position:relative; box-sizing:border-box; width:100%; max-width:880px; margin:0 auto;
  min-width:0; min-height:max(100svh,356px); height:auto; padding:12px max(16px,env(safe-area-inset-right)) 12px max(16px,env(safe-area-inset-left));
  display:grid; grid-template-columns:minmax(240px,.8fr) minmax(340px,1.2fr);
  grid-template-rows:44px minmax(224px,1fr) auto 44px; gap:8px 14px;
  overflow:visible; background:#090b0e;
 }
  #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene {
  display:block; grid-column:1; grid-row:1/5; align-self:stretch;
  position:relative; z-index:1; min-width:0; min-height:0; margin:0;
  overflow:hidden; border-radius:5px; pointer-events:none;
  background:#05070955;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before,
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after {
  content:""; position:absolute; pointer-events:none; background-repeat:no-repeat;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before {
  inset:0; 
  background-position:left bottom 24%,right bottom 24%; background-size:55% 70%,55% 70%;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after {
  inset:73% 2% 4%;
 }
 /* Claude lane: the scene replaces the old hero band, so none of its reserved space stays in flow. */
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage.v10SeasonStage { --sr-hero:0px; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light,.sd-stage__layer--atmosphere) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(img.season-phone-bg,.season-phone-hero,.season-phone-title,.season-title-wordmark) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-title-block { margin:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .sd-stage__layer--ui { padding-top:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) {
  grid-column:2; grid-row:1; position:relative; z-index:2; min-width:0; min-height:44px; margin:0;
  display:grid; grid-template-columns:1fr 1fr 1.1fr; border:1px solid #f2c45b;
  border-radius:5px; background:#07090deb;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage label:is([for="season-phone-tab-daniel"],[for="season-phone-tab-nik"]) {
  box-sizing:border-box; min-width:0; min-height:44px; padding:3px;
  display:flex; align-items:center; justify-content:center; flex-direction:column;
  font-size:11px; line-height:1.2; letter-spacing:.6px; border:1px solid #ad8739;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) :is(button,label):not([for="season-phone-tab-daniel"]):not([for="season-phone-tab-nik"]) {
  min-width:0; min-height:44px; white-space:normal; padding:3px; font-size:10px; line-height:1.2;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid {
  grid-column:2; grid-row:2; position:relative; z-index:2;
  min-width:0; width:100%; margin:0; display:grid; grid-template-columns:minmax(0,1fr); gap:0;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard {
  box-sizing:border-box; min-width:0; width:100%; min-height:224px; margin:0; padding:9px;
  grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);
  grid-template-areas:"head head" "f1 checks" "f2 checks" "f3 checks";
  grid-template-rows:auto repeat(3,minmax(44px,auto)); gap:6px 12px; overflow:visible;
  border:1px solid #f2c45b; border-radius:5px;
  background:linear-gradient(125deg,#080b0dfc 65%,#292211f5);
  box-shadow:inset 0 0 0 3px #ad873922,0 6px 22px #0008;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader {
  grid-area:head; min-width:0; min-height:30px; margin:0; padding:0 0 6px;
  border-bottom:1px solid #f2c45b; gap:8px; flex-wrap:wrap;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader :is(h2,h3) { font-size:24px; margin:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader img { max-width:28px; max-height:28px; object-fit:contain; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label {
  display:flex; justify-content:space-between; align-items:center; min-width:0; min-height:44px;
  gap:6px; font-size:11px; line-height:1.2; letter-spacing:.5px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label input[type=number] {
  box-sizing:border-box; width:62px; min-width:44px; height:44px; min-height:44px;
  flex:0 0 62px; padding:6px; font-size:20px; border:1px solid #f2c45b; border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks {
  grid-area:checks; min-width:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
  grid-template-rows:repeat(3,minmax(68px,auto)); gap:7px;
  padding-left:9px; border-left:1px solid #ad873955;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks label {
  min-width:0; min-height:68px; display:flex; flex-direction:column;
  align-items:flex-start; justify-content:space-between; gap:3px; font-size:11px;
  line-height:1.3; white-space:normal; overflow-wrap:anywhere;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks input[type=checkbox] {
  width:44px; height:44px; min-width:44px; min-height:44px; margin:0; flex:0 0 44px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel {
  grid-column:2; grid-row:3; position:relative; z-index:2; min-width:0; margin:0; overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewGrid {
  min-width:0; grid-template-columns:minmax(0,1fr);
 }
 /* r91 layout hunt (740x360): this window stacks Daniel above Nik in one column, but the landscape rule that puts Nik in column 2
    (app.css, max-height 520) still applied, which opened a second, content-sized track: Daniel's card shrank to 87px, its trophy
    chips ran down it a letter at a time and sat under the CONFIRM bar. Both cards go back to the one column. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewGrid > :is(#seasonReviewOne,#seasonReviewTwo) {
  grid-column:1;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonSummaryCard {
  min-width:0; overflow-wrap:anywhere;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row {
  grid-column:2; grid-row:4; position:relative; z-index:2; min-width:0; margin:0;
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:center; gap:8px; background:#090b0e;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row button {
  box-sizing:border-box; min-width:0; min-height:44px; width:100%; margin:0; padding:6px;
  white-space:normal; overflow-wrap:anywhere; font-size:10px; line-height:1.3;
  border:1px solid #f2c45b; border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewActions button {
  min-width:0; min-height:44px; white-space:normal; overflow-wrap:anywhere;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(input,button,label):focus-visible {
  outline:2px solid white; outline-offset:2px;
 }
}
/* r100 B7: 560-639 px wide (no sideways phone layout before: a black page with no room) keeps the panels' own 340px and
   gives the room what is left, so nothing is cut off at the right edge. 640 px and wider are unchanged. */
@media (max-width:639px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout { grid-template-columns:minmax(0,.8fr) minmax(340px,1.2fr); }
}


/* Claude lane, JOB-1598 at 740x360: the empty error line keeps a 20px placeholder that pushed the actions
   16px below the fold. It collapses only while empty; an error still shows and scrolls in main. */
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:375px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage #seasonEntryError:empty { min-height:0; height:0; padding:0; margin:0; }
}

/* JOB-1599: adopted tablet 1230. Only upright 700-900px by 960-1240px.
   Live controls/words and DOM tap order stay intact; provider-hidden fields stay hidden. */
#app #seasonEntry .v10SeasonTabletSealed { display:none; }
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app main:has(#seasonEntry.seasonScreenV10:not(.hidden):not(.v10FinalMode)) { overflow-y:auto; overflow-x:hidden; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { min-width:0; padding:0; overflow:visible; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage:not([hidden]) { box-sizing:border-box; min-width:0; min-height:100%; height:auto; position:relative; overflow:visible; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout {
  box-sizing:border-box; position:relative; min-width:0; width:100%;
  max-width:1000px; min-height:100%; height:auto; margin:0 auto;
  padding:0 18px max(18px,env(safe-area-inset-bottom)); display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:minmax(var(--sr-hero-min,160px),1fr) 56px auto auto 64px;
  gap:12px; overflow:visible; background:#090b0e;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene {
  display:block; grid-column:1/-1; grid-row:1; position:relative;
  min-width:0; height:clamp(160px,calc(100svh - 740px),440px); min-height:160px; margin:0 -18px;
  overflow:hidden; pointer-events:none; background:#090b0e;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before { content:""; position:absolute; pointer-events:none; background-repeat:no-repeat; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after { content:""; position:absolute; pointer-events:none; background-repeat:no-repeat; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before {
  inset:0;  background-position:left bottom 13%,right bottom 13%; background-size:49% 85%,49% 85%;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after { inset:73% 5% 3%; }
 /* Claude lane: the scene replaces the old hero band, so none of its reserved space stays in flow. */
 #app #seasonEntry.seasonScreenV10>.v10SeasonStage.v10SeasonStage { --sr-hero:0px; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light,.sd-stage__layer--atmosphere) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(img.season-phone-bg,.season-phone-hero,.season-phone-title,.season-title-wordmark) { display:none!important; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-title-block { margin:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .sd-stage__layer--ui { padding-top:0; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) {
  grid-column:1/-1; grid-row:2; position:relative; min-width:0;
  min-height:56px; margin:0; display:grid; grid-template-columns:1fr 1fr 1.1fr;
  border:1px solid #f2c45b; border-radius:5px; background:#07090deb;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage label:is([for="season-phone-tab-daniel"],[for="season-phone-tab-nik"]) {
  box-sizing:border-box; min-width:0; min-height:56px; padding:4px;
  display:flex; align-items:center; justify-content:center; flex-direction:column;
  font-size:15px; line-height:1.2; letter-spacing:.6px; border:1px solid #ad8739;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage label:is([for="season-phone-tab-daniel"],[for="season-phone-tab-nik"]) small { font-size:11px; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout> :has(label[for="season-phone-tab-daniel"]) :is(button,label):not([for="season-phone-tab-daniel"]):not([for="season-phone-tab-nik"]) {
  box-sizing:border-box; min-width:0; min-height:56px; padding:4px;
  font-size:14px; line-height:1.2; white-space:normal;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid {
  grid-column:1/-1; grid-row:3; min-width:0; width:100%;
  margin:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px;
  overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard:not(.hidden) {
  display:grid!important; box-sizing:border-box; position:relative; min-width:0;
  width:100%; min-height:460px; height:auto; margin:0;
  padding:16px; overflow:visible; grid-template-columns:minmax(0,1fr); grid-template-areas:"head" "f1" "f2" "f3" "checks";
  grid-template-rows:auto repeat(3,minmax(52px,auto)) minmax(160px,auto); gap:10px; border:1px solid #f2c45b; border-radius:5px;
  background:linear-gradient(125deg,#080b0dfc 65%,#292211f5); box-shadow:inset 0 0 0 3px #ad873922,0 6px 22px #0008;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(#daniel-entry-panel,.v10SeasonTabletSealed--daniel) { grid-column:1; grid-row:1; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid:has(#daniel-entry-panel.hidden) .v10SeasonTabletSealed--daniel {
  display:flex; flex-direction:column; box-sizing:border-box; min-width:0; min-height:460px;
  padding:16px; align-items:center; justify-content:center; gap:4px; text-align:center;
  white-space:pre-line; overflow-wrap:normal; word-break:normal;
  font:800 34px/1.15 var(--f17-display,"Arial Narrow",sans-serif); letter-spacing:1.4px;
  color:#c9c2b0; border:1px solid #ad8739; border-radius:5px;
  background:linear-gradient(125deg,#080b0dfc 65%,#292211f5); box-shadow:inset 0 0 0 3px #ad873922,0 6px 22px #0008;
 }
 /* The screen's own sealed word (the tab's ::after for the same hidden-panel state); no new DOM text. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid:has(#daniel-entry-panel.hidden) .v10SeasonTabletSealed--daniel::after {
  content:"SEALED"; display:block; font:800 22px/1.2 var(--f17-display,"Arial Narrow",sans-serif); letter-spacing:2px; color:#ad8739;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage:has(#season-phone-tab-daniel:checked) .v10SeasonTabletSealed--daniel { color:#f2c45b; border-color:#f2c45b; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(#nik-entry-panel,.v10SeasonTabletSealed--nik) { grid-column:2; grid-row:1; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid:has(#nik-entry-panel.hidden) .v10SeasonTabletSealed--nik {
  display:flex; flex-direction:column; box-sizing:border-box; min-width:0; min-height:460px;
  padding:16px; align-items:center; justify-content:center; gap:4px; text-align:center;
  white-space:pre-line; overflow-wrap:normal; word-break:normal;
  font:800 34px/1.15 var(--f17-display,"Arial Narrow",sans-serif); letter-spacing:1.4px;
  color:#c9c2b0; border:1px solid #ad8739; border-radius:5px;
  background:linear-gradient(125deg,#080b0dfc 65%,#292211f5); box-shadow:inset 0 0 0 3px #ad873922,0 6px 22px #0008;
 }
 /* The screen's own sealed word (the tab's ::after for the same hidden-panel state); no new DOM text. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonEntryGrid:has(#nik-entry-panel.hidden) .v10SeasonTabletSealed--nik::after {
  content:"SEALED"; display:block; font:800 22px/1.2 var(--f17-display,"Arial Narrow",sans-serif); letter-spacing:2px; color:#ad8739;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage:has(#season-phone-tab-nik:checked) .v10SeasonTabletSealed--nik { color:#f2c45b; border-color:#f2c45b; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader {
  grid-area:head; min-width:0; min-height:48px; margin:0 0 4px;
  padding:0 0 10px; border-bottom:1px solid #f2c45b; gap:8px; flex-wrap:wrap;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader :is(h2,h3) { font-size:27px; margin:0; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader img { max-width:30px; max-height:30px; object-fit:contain; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label {
  display:flex; align-items:center; justify-content:space-between; min-width:0;
  min-height:52px; gap:8px; font-size:13px; line-height:1.3;
  letter-spacing:.5px; white-space:normal;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label input[type=number] {
  box-sizing:border-box; width:90px; min-width:44px; height:52px;
  min-height:52px; flex:0 0 90px; padding:6px; font-size:24px;
  border:1px solid #f2c45b; border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks {
  grid-area:checks; min-width:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px 14px; border-left:0; border-top:1px solid #ad873955; padding:12px 0 0;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks label {
  min-width:0; min-height:74px; display:flex; flex-direction:column;
  align-items:flex-start; justify-content:space-between; gap:4px; font-size:12px;
  line-height:1.3; white-space:normal; overflow-wrap:anywhere;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .achievementChecks input[type=checkbox] { width:44px; height:44px; min-width:44px; min-height:44px; margin:0; flex:0 0 44px; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel { grid-column:1/-1; grid-row:4; position:relative; min-width:0; margin:0; overflow:visible; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewGrid { min-width:0; grid-template-columns:repeat(2,minmax(0,1fr)); }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonSummaryCard { min-width:0; overflow-wrap:anywhere; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row {
  grid-column:1/-1; grid-row:5; position:sticky; bottom:0;
  z-index:3; min-width:0; margin:0; display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr)); align-items:center; gap:12px; background:#090b0e;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row button {
  box-sizing:border-box; min-width:0; min-height:56px; width:100%;
  margin:0; padding:8px; white-space:normal; overflow-wrap:anywhere;
  font-size:13px; line-height:1.3; border:1px solid #f2c45b; border-radius:4px;
 }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel .seasonReviewActions button { min-width:0; min-height:44px; white-space:normal; overflow-wrap:anywhere; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(input,button,label):focus-visible { outline:2px solid white; outline-offset:2px; }
}

/* JOB-1213: 1366x768 Chromebook Season Results.
   Keep Team V's art and title tied to the first viewport, but let the app's
   main element be the only vertical scroller. No changes at 1920 or phone. */
@media (min-width:1340px) and (max-width:1390px) and (min-height:740px) and (max-height:790px) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.v10FinalMode)) {
  position:fixed;inset:0;height:100dvh;padding:0;overflow-x:hidden;overflow-y:auto;
  overscroll-behavior-y:contain;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) {
  position:relative;inset:auto;height:auto;min-height:100dvh;margin:0;overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode)>.v10SeasonStage {
  position:relative;inset:auto;height:auto;min-height:100dvh;max-height:none;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light) {
  height:100dvh;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered {
  left:0!important;top:calc((100dvh - 56.25vw)/2)!important;
  width:100%!important;height:56.25vw!important;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--ui,#season-results-screen) {
  position:relative;inset:auto;min-height:100dvh;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-title-block {
  height:100dvh;bottom:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-layout {
  position:relative;inset:auto;display:flex;flex-direction:column;align-items:stretch;
  gap:10px;min-height:100dvh;box-sizing:border-box;padding:31.6dvh 0 16px;
  overflow:visible;pointer-events:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .scoring-panel {
  position:relative;inset:auto;width:44.47%;height:auto;min-height:19.44dvh;
  margin:0 auto;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;
  width:72.66%;margin:0 auto;min-width:0;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel {
  position:relative;inset:auto;left:auto!important;top:auto;
  width:100%!important;height:auto;min-height:31.94dvh;max-height:none;
  overflow:visible;box-sizing:border-box;
  grid-template-rows:auto repeat(3,minmax(44px,auto));
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:has(.entry-panel.hidden) .entry-panel:not(.hidden) {
  grid-column:1/-1;justify-self:center;max-width:500px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard>label,
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard .achievementChecks label {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard input[type=number] {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  position:relative;inset:auto;left:auto;top:auto;bottom:auto;
  width:44.47%;height:auto;max-height:none;margin:0 auto;
  padding:10px 14px;overflow:visible;overscroll-behavior:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewGrid {
  min-width:0;grid-template-columns:repeat(2,minmax(0,1fr));
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonSummaryCard {
  min-width:0;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions {
  position:static;inset:auto;max-width:100%;background:none;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions button {
  min-height:44px;max-width:100%;white-space:normal;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-action-row {
  position:relative;inset:auto;top:auto;height:auto;min-height:44px;
  width:72.66%;margin:2px auto 0;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage #seasonEntryError {
  position:relative;inset:auto;top:auto;width:60%;margin:0 auto;max-width:100%;
 }
 #app #seasonEntry:not(.v10FinalMode):has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-layout {
  padding-top:31.2dvh;
 }
}

/* JOB-1214: Full-HD Season Results. The registered first viewport still frames
   the artwork/title, while <main> owns the ONLY scroll. Review content and
   action rows must grow in normal flow, not inside fixed-height clipped cards. */
@media (min-width:1880px) and (max-width:1960px) and (min-height:1040px) and (max-height:1120px) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.v10FinalMode)) {
  position:fixed;inset:0;height:100dvh;padding:0;
  overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) {
  position:relative;inset:auto;height:auto;min-height:100dvh;
  margin:0;overflow:visible;background:#050605;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode)>.v10SeasonStage {
  position:relative;inset:auto;height:auto;min-height:100dvh;
  max-height:none;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light) {
  height:100dvh;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered {
  left:0!important;top:calc((100dvh - 56.25vw)/2)!important;
  width:100%!important;height:56.25vw!important;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--ui,#season-results-screen) {
  position:relative;inset:auto;height:auto;min-height:100dvh;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-title-block {
  height:100dvh;bottom:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-layout {
  position:relative;inset:auto;display:flex;flex-direction:column;
  align-items:stretch;gap:14px;min-height:100dvh;box-sizing:border-box;
  padding:31.6dvh 0 20px;overflow:visible;pointer-events:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .scoring-panel {
  position:relative;inset:auto;width:44.47%;height:auto;min-height:19.44dvh;
  margin:0 auto;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
  gap:14px;width:72.66%;min-width:0;margin:0 auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel {
  position:relative;inset:auto;left:auto!important;top:auto;
  width:100%!important;height:auto;min-height:31.94dvh;max-height:none;
  grid-template-rows:auto repeat(3,minmax(44px,auto));
  box-sizing:border-box;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:has(.entry-panel.hidden) .entry-panel:not(.hidden) {
  grid-column:1/-1;justify-self:center;max-width:640px;padding-left:20px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard>label,
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard .achievementChecks label {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard input[type=number] {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  position:relative;inset:auto;left:auto;top:auto;bottom:auto;
  width:72.66%;height:auto;max-height:none;margin:0 auto;
  padding:10px 1.8vw 12px 6.8vw;overflow:visible;overscroll-behavior:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewGrid {
  min-width:0;grid-template-columns:repeat(2,minmax(0,1fr));
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonSummaryCard {
  min-width:0;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions {
  position:static;inset:auto;max-width:100%;background:none;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions button {
  min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-action-row {
  position:relative;inset:auto;top:auto;height:auto;min-height:44px;
  width:72.66%;margin:2px auto 0;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage #seasonEntryError {
  position:relative;inset:auto;top:auto;width:60%;max-width:100%;
  margin:0 auto;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode):has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-layout {
  padding-top:31.2dvh;
 }
}

/* JOB-1215: Season Results at 2560x1080 only. Keep Team V's artwork and
   title in the first viewport; main alone scrolls the full live content. */
@media (min-width:2500px) and (max-width:2620px) and (min-height:1040px) and (max-height:1120px) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.v10FinalMode)) {
  position:fixed;inset:0;height:100dvh;padding:0;
  overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) {
  position:relative;inset:auto;width:100%;height:auto;min-height:100dvh;
  margin:0;overflow:visible;background:#050605;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode)>.v10SeasonStage {
  position:relative;inset:auto;height:auto;min-height:100dvh;
  max-height:none;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light) {
  height:100dvh;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--ui,#season-results-screen) {
  position:relative;inset:auto;height:auto;min-height:100dvh;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-title-block {
  height:100dvh;bottom:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-layout {
  position:relative;inset:auto;display:flex;flex-direction:column;align-items:stretch;
  gap:14px;min-height:100dvh;box-sizing:border-box;padding:31.6dvh 0 24px;
  overflow:visible;pointer-events:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .scoring-panel {
  position:relative;inset:auto;width:44.47%;height:auto;min-height:19.44dvh;
  margin:0 auto;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;width:72.66%;min-width:0;margin:0 auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel {
  position:relative;inset:auto;left:auto!important;top:auto;
  width:100%!important;height:auto;min-height:31.94dvh;max-height:none;
  grid-template-rows:auto repeat(3,minmax(44px,auto));
  box-sizing:border-box;overflow:visible;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:has(.entry-panel.hidden) .entry-panel:not(.hidden) {
  grid-column:1/-1;justify-self:center;max-width:780px;padding-left:20px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard>label,
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard .achievementChecks label {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard input[type=number] {
  min-height:44px;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  position:relative;inset:auto;left:auto;top:auto;bottom:auto;
  width:72.66%;height:auto;max-height:none;margin:0 auto;
  padding:12px 1.8vw 14px 6.8vw;overflow:visible;overscroll-behavior:auto;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewGrid {
  width:auto;min-width:0;grid-template-columns:repeat(2,minmax(0,1fr));
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonSummaryCard {
  min-width:0;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions {
  position:static;inset:auto;max-width:100%;background:none;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions button {
  min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-action-row {
  position:relative;inset:auto;top:auto;height:auto;min-height:44px;
  width:72.66%;max-width:100%;margin:2px auto 0;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage #seasonEntryError {
  position:relative;inset:auto;top:auto;width:60%;max-width:100%;
  margin:0 auto;overflow-wrap:anywhere;
 }
 #app #seasonEntry:not(.v10FinalMode):has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-layout {
  padding-top:31.2dvh;
 }
}
/* JOB-1216: Full-HD mockup typography and manager ink, adapter only.
   Keep the live form/review in normal flow; phones and Final Winner are excluded. */
@media (min-width:1880px) and (max-width:1960px) and (min-height:1040px) and (max-height:1120px) {
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-eyebrow {
  top:10.9dvh;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage #screen-title {
  top:16.78dvh;left:27.99%;width:43.49%;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .season-tagline {
  top:calc(16.78dvh + 6.44vw + 4px);
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage #scoring-heading {
  font-size:clamp(28px,1.95vw,30px);
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .scoring-rule {
  font-size:clamp(16px,.91vw,18px);line-height:1.2;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .scoring-trophy {
  max-height:16.2dvh;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) {
  gap:1.3vw;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonResultCard .seasonManagerHeader h3 {
  font-size:clamp(36px,2.6vw,40px);line-height:1;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .entry-panel--nik input[type=number] {
  border-color:rgb(216 221 229 / .55);
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .entry-panel--nik input[type=checkbox] {
  background:linear-gradient(#06080a 0 0) center/16px 16px no-repeat,
   linear-gradient(#d8dde5 0 0) center/20px 20px no-repeat;
 }
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .entry-panel--nik input[type=checkbox]:checked {
  background:linear-gradient(#f2c45b 0 0) center/20px 20px no-repeat;
 }
}


/* JOB-1217: long manager/club identities and three-digit values stay inside the
   existing Season Results cards; Team V's art, tap order and phone flow are unchanged. */
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .manager-card-header {
  min-width:0;
  grid-template-columns:auto minmax(0,1fr);
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .manager-card-header :is(.manager-name,.manager-club) {
  min-width:0; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader { min-width:0; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonManagerHeader :is(h2,h3) {
  min-width:0; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .seasonResultCard>label,
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .field-row { min-width:0; }
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .field-row :is(label,span) {
  min-width:0; overflow-wrap:anywhere;
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .field-row input[type=number] {
  box-sizing:border-box; max-width:100%;
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel :is(.seasonReviewGrid,.seasonSummaryCard,.summaryClub,.summaryLine) {
  min-width:0; overflow-wrap:anywhere;
}
#app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-action-row button {
  max-width:100%; white-space:normal; overflow-wrap:anywhere;
}


/* JOB-1218: Season Results touch hit boxes and neighbouring control spacing only.
   Fine-pointer desktop and Final Winner are unchanged; visual source stays frozen. */
@media (max-width:760px), (pointer:coarse) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(button,a[href],[role="button"],.season-phone-tab,.season-phone-scoring-open,.season-phone-sheet-close) {
  box-sizing:border-box;min-width:44px;min-height:44px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-phone-toolbar,
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout > :has(label[for="season-phone-tab-daniel"]) {
  column-gap:8px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.season-action-row,.seasonReviewActions) {
  gap:8px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.achievementChecks,.manager-fields) {
  gap:8px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .achievementChecks label {
  min-height:44px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .achievementChecks input[type=checkbox] {
  box-sizing:border-box;min-width:44px;min-height:44px;width:44px;height:44px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .field-row input[type=number] {
  box-sizing:border-box;min-width:44px;min-height:44px;
 }
}


/* JOB-1219: explicit keyboard ring for every live Season Results control.
   The hidden phone radio toggles show their focus on the matching visual label. */
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(button,a[href],input:not([type="hidden"]),select,textarea,summary,[role="button"],[tabindex]):focus-visible {
 outline:3px solid #fff3c2 !important;outline-offset:3px !important;
 box-shadow:0 0 0 2px #07080a;
}
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #season-phone-tab-daniel:focus-visible ~ .season-phone-toolbar .season-phone-tab--daniel,
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #season-phone-tab-nik:focus-visible ~ .season-phone-toolbar .season-phone-tab--nik,
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #season-phone-scoring-toggle:focus-visible ~ .season-phone-toolbar .season-phone-scoring-open {
 outline:3px solid #fff3c2 !important;outline-offset:3px !important;
}
/* Respect system and in-game reduced-motion preferences without clearing
   transform-based positioning. Native WAAPI feedback is already reduced in Team V JS. */
@media (prefers-reduced-motion: reduce) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage,
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *,
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *::before,
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *::after {
  animation-duration:.01ms !important;animation-delay:0ms !important;
  animation-iteration-count:1 !important;
  transition-duration:.01ms !important;transition-delay:0ms !important;
  scroll-behavior:auto !important;
 }
}
html[data-motion-reduced="true"] #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage,
html[data-motion-reduced="true"] #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *,
html[data-motion-reduced="true"] #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *::before,
html[data-motion-reduced="true"] #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage *::after {
 animation-duration:.01ms !important;animation-delay:0ms !important;
 animation-iteration-count:1 !important;
 transition-duration:.01ms !important;transition-delay:0ms !important;
 scroll-behavior:auto !important;
}


/* JOB-1700: finish the adopted entry compositions, using the live nodes only.
   Entry fits the first view; review, scoring and error states grow in main. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (max-width:900px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.hidden):not(.v10FinalMode)) {
  position:fixed;inset:0;height:100svh;padding:0;overflow-x:hidden;overflow-y:auto;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { position:relative;inset:auto;height:auto;min-height:100svh;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode)>.v10SeasonStage {
  --sr-hero:0px;position:relative;inset:auto;height:auto;min-height:100svh;max-height:none;overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--ui,#season-results-screen) {
  position:relative;inset:auto;height:auto;min-height:100svh;padding-top:0;overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-title-block { margin:0;height:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout {
  min-height:100svh;align-content:start;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader {
  display:flex;align-items:center;flex-wrap:nowrap;font-family:var(--sd-font-condensed,sans-serif);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader h3 { flex:0 0 auto;font-family:inherit; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader p { min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.field-row,.achievementChecks label,.season-action-row button,.season-phone-tab,.season-phone-scoring-open) {
  overflow-wrap:normal;word-break:normal;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonResultCard .achievementChecks { gap:8px; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row { position:relative;bottom:auto; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #seasonEntryError {
  position:relative;inset:auto;grid-column:1/-1;grid-row:6;min-width:0;width:auto;margin:0;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #seasonEntryError:empty {
  display:none;min-height:0;height:0;padding:0;margin:0;
 }
 /* Scoring is an in-flow disclosure: no clipped sheet or second scroll. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel {
  position:relative;inset:auto;grid-column:1/-1;grid-row:7;width:auto;height:auto;max-height:none;
  min-height:0;padding:52px 12px 12px;overflow:visible;box-shadow:none;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-grid { grid-template-columns:1fr; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-rule { font-size:12px;line-height:1.3; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  position:relative;inset:auto;width:auto;height:auto;max-height:none;overflow:visible;
 }
}
/* Remove the empty review track, rather than compressing fields or actions. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) {
  grid-template-rows:minmax(clamp(110px,30svh,200px),1fr) 44px auto 56px;gap:6px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:not(:has(.season-review-panel.hidden)) {
  grid-template-rows:clamp(110px,30svh,200px) 44px auto auto 56px;
 }
 /* The hero takes the slack; managers keep their own proportions instead of being stretched. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene { height:auto;max-height:none; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene::before {
  background-size:auto min(100%,80vw),auto min(100%,80vw);background-position:left bottom 14%,right bottom 14%;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) .season-action-row { grid-row:4;padding:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonResultCard { min-height:232px; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row button { letter-spacing:.5px;line-height:1.3; }
}
@media (max-width:900px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) {
  grid-template-rows:44px minmax(224px,1fr) auto;gap:8px 14px;
 }
 /* r100 B7: the title in the room's lower band was sized from the window width (css/r78-type.css), so below about 800 px
    it ran past the room column and lost its first and last letters. It now also stays inside the column it stands in;
    where it already fit (844 px and wider) the size is the same. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene { container-type:inline-size; }
 :root:not(#sa-f1):not(#sa-f2):not(#sa-f3):not(#sa-f4):not(#sa-f5) #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::after {
  font-size:min(calc(.9 * min(calc(var(--hc-title-h) * .88), calc((100vw - 28px) / var(--hcw)))), calc((100cqw - 8px) / var(--hcw)));
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) .season-action-row { grid-row:3;padding:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene { grid-row:1/4; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel { grid-column:2; }
 /* While reviewing, the hidden entry card must not keep its 224px track open. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:not(:has(.season-review-panel.hidden)) { grid-template-rows:44px auto auto; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:not(:has(.season-review-panel.hidden)) .season-review-panel { grid-row:2; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:not(:has(.season-review-panel.hidden)) .season-action-row { grid-row:3; }
 /* Expanded review, scoring and error content scrolls in main; the managers stay beside it. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene {
  align-self:start;position:sticky;top:10px;height:calc(100svh - 20px);min-height:0;
 }
}
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 /* r91 L1 (820x1180): the title picture stands in the hero's bottom 27% and the tabs follow it, so with the hero at its
    160px minimum both sat on the managers' faces and chins (Team V's room puts the chins at 14px + 21.3% of its width).
    The hero is now tall enough to put the title just under the chins; main scrolls for the rest. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout { --sr-hero-min:max(160px,calc((26px + var(--sr-hc-w) * .2134) / .73)); }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) {
  grid-template-rows:minmax(var(--sr-hero-min),1fr) 56px auto 64px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout:has(.season-review-panel.hidden) .season-action-row { grid-row:4;padding:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel { grid-template-columns:20% 1fr; }
 /* The hero takes the slack and the managers keep their own proportions. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene { height:auto;max-height:none; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .v10SeasonPhoneScene::before { background-size:auto min(100%,66vw),auto min(100%,66vw);background-position:left bottom 10%,right bottom 10%; }
 /* At 761px and wider the inherited registration offsets the cards; the tablet grid places them. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel { inset:auto;transform:none; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout> :is(:has(label[for="season-phone-tab-daniel"]),.season-action-row) { inset:auto auto auto auto;left:auto;top:auto;transform:none; }
}

/* Approved NEXT_SEASON_RESULTS: central scoring/card/actions, responsive to
   the viewport height. Retain the registered Team V plate, trophy and badge. */
/* r90: one rule for every landscape desktop window. The old list of exact size bands left gaps (1920x906 windowed
   Chromebook, 1280x900, 1366x900), where the board stayed absolute and an extra margin pushed it over Nik's face.
   r90 W9 (window sweep): no height cap either; above 1120px tall (1920x1200, 2560x1440, 3840x2160) the board stayed absolute
   and scrolled inside itself.
   r100 B7 (Verify F1): no height floor either. Below 501px tall (a Chromebook window dragged short) the board was squeezed
   into the fixed stage: inputs overlapped, labels printed over each other, the cards covered the scoring panel and League
   Position could not be clicked (1100x340). Every short window now uses this layout too, and main scrolls. */
@media (min-width:901px) and (orientation:landscape) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10:not(.hidden):not(.v10FinalMode)) {
  position:fixed;inset:0;height:100svh;padding:0;overflow-x:hidden;overflow-y:auto;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { position:relative;inset:auto;height:auto;min-height:100svh;overflow:visible; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode)>.v10SeasonStage {
  --sru:min(1vw,1.77778svh);position:relative;inset:auto;height:auto;min-height:100svh;max-height:none;overflow:visible;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.sd-stage__layer--plate,.sd-stage__layer--atmosphere,.sd-stage__layer--cutout,.sd-stage__layer--light) { height:100svh; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage { --sr-ptop:calc((100svh - min(56.25vw,100svh))/2); }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered {
  left:50%!important;top:var(--sr-ptop)!important;
  width:min(100vw,177.77778svh)!important;height:min(56.25vw,100svh)!important;transform:translateX(-50%);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__layer--ui {
  position:relative;inset:auto;width:min(100%,177.77778svh);height:auto;min-height:100svh;margin:0 auto;overflow:visible;
 }
 /* 2.3.0 strict pass (C5): on the stadium plate (tablets sideways, 1180x820 and 1366x1024) Daniel's raised-fist cut-out and
    its rim light were drawn over his own entry card and hid "D" of DANIEL and "LEAGUE" in its labels. The cards, words and
    buttons now stand in front of the cut-outs; the managers stay where they are, behind the cards. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__layer--ui { z-index:5; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #season-results-screen { position:relative;inset:auto;min-height:100svh;overflow:visible; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-title-block { position:absolute;inset:0;height:100svh;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-eyebrow { top:9%; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #screen-title { top:14%;left:27.99%;width:43.49%; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-tagline { top:26%; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout {
  position:relative;inset:auto;display:flex;flex-direction:column;gap:clamp(8px,1.3svh,14px);
  min-height:100svh;box-sizing:border-box;padding:30.5svh 0 16px;overflow:visible;pointer-events:auto;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel {
  position:relative;inset:auto;width:44.47%;height:auto;min-height:20svh;max-height:none;margin:0 auto;
  padding:clamp(8px,1svh,12px) 2.1%;overflow:visible;border:2px solid #e8c465;border-radius:7px;
  box-shadow:inset 0 0 0 2px #83602780,0 8px 22px #0008;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #scoring-heading { font-size:clamp(17px,calc(var(--sru)*1.6),30px);margin:0 0 6px; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-rule { font-size:clamp(13px,calc(var(--sru)*.9),17px);line-height:1.25; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-trophy { max-height:16svh; }
 /* r100 B7: under about 495px tall the room column (16:9 of the height) is too narrow for the rows, so the two cards keep
    at least 640px, and every score box stays clear of the trophies column. align-self (not auto margins) centres
    them, also when that floor is wider than the room column and when a later rule narrows them (ultrawide 14/5) */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.3%;width:max(72.66%,640px);min-width:0;margin:0;align-self:center;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel {
  position:relative;inset:auto;left:auto!important;width:100%!important;min-width:0;height:auto;min-height:max(220px,32svh);
  max-height:none;overflow:visible;box-sizing:border-box;padding:12px 18px;
  grid-template-rows:auto repeat(3,minmax(44px,1fr));gap:6px 16px;
  border:2px solid var(--manager-accent);border-radius:7px;
  box-shadow:inset 0 0 0 2px #83602780,0 8px 22px #0008;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:has(.entry-panel.hidden) .entry-panel:not(.hidden) {
  grid-column:1/-1;justify-self:center;width:50%!important;max-width:none;padding:12px 18px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader { display:flex;align-items:center;flex-wrap:nowrap;gap:12px;padding-bottom:8px;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader h3 { font:800 clamp(24px,calc(var(--sru)*2.1),40px)/1 var(--sd-font-condensed,sans-serif);flex:0 0 auto; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonManagerHeader p { min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonResultCard>label { min-height:44px;overflow-wrap:normal;word-break:normal; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .achievementChecks label { min-height:44px;overflow-wrap:normal;word-break:normal; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonResultCard input[type=number] { height:44px;min-height:44px; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row {
  position:relative;inset:auto;width:39%;height:auto;min-height:44px;margin:0 auto;gap:12px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row button {
  flex:1 1 0;min-width:0;min-height:clamp(44px,5.2svh,60px);padding:8px 12px;white-space:normal;
  overflow-wrap:normal;word-break:normal;line-height:1.3;border:2px solid #e8c465;border-radius:4px;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row #completeSeason { background:linear-gradient(115deg,#bf8527,#ffe69a,#d99e37);color:#12100b; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #seasonEntryError { position:relative;inset:auto;width:60%;margin:0 auto; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #seasonEntryError:empty { display:none;min-height:0;padding:0;margin:0; }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  position:relative;inset:auto;width:56%;height:auto;max-height:none;padding:12px 18px;margin:0 auto;overflow:visible;overscroll-behavior:auto;
 }
 /* 2.3.0 strict pass (B1/B1b/A1): the review board is two cards wide, wider than the room between the heads, so it starts
    below Nik's chin (32.64% down the plate, which is always drawn 100vw wide, beard included) plus one clear gap; on short windows main scrolls the rest. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode):has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-layout {
  padding-top:max(30.5svh,calc(var(--sr-ptop) + 56.25vw * .3264 + 14px));
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions {
  position:static;inset:auto;flex-wrap:wrap;max-width:100%;background:none;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions button { min-width:0;min-height:44px;max-width:100%;white-space:normal;overflow-wrap:normal; }
}
/* r91 (art thread, 1920x866): CONFIRM & SAVE SEASON sat 40px below the first view (the board started at 367px and is 610px
    tall). On wide windows up to 1000px tall the review card (the scoring card steps aside there) keeps to the room between the
    two faces, as the old 44% column did, so it can start one gap under the title (the title ends at 25.4% of the window height)
    and the whole card, with CONFIRM and EDIT, fits the first view. Narrower windows keep the chin rule above. */
@media (min-width:1880px) and (max-height:1000px) and (min-aspect-ratio:16/9) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode):has(.season-review-panel:not(.hidden)) .v10SeasonStage .season-layout {
  padding-top:calc(25.4svh + 14px);
 }
 :root:root:root #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) {
  width:min(56%,var(--sr-clear,56%));margin-inline:auto;
 }
}
/* r90 W9 (window sweep): from 2560px wide the Season Results boards keep the 1920x1080 look at the window's scale. Their type,
   paddings and buttons were fixed px (or capped), so at 3840x2160 they read at half size in a board twice as wide. Each board
   is zoomed by the window over 1920x1080 (never below 1); the svh and vw sizes inside are divided back so they do not grow twice. */
@media (min-width:2560px) and (min-height:501px) and (orientation:landscape) {
 @supports (zoom: calc(1px / 1px)) {
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) { --s4k-z:max(1,min(calc(100vw / 1920px),calc(100svh / 1080px))); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.scoring-panel,.seasonEntryGrid:not(.hidden),.season-action-row,#seasonEntryError,.season-review-panel:not(.hidden)) { zoom:var(--s4k-z); }
  /* 2.3.0 strict pass (E-a): the zoom grew the scoring card past the room between the heads (it reached Nik's beard at
     2560x1440); its width is divided back so the zoomed card keeps to that room. */
  html body #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel { width:calc(min(44.47%,var(--sr-clear,44.47%)) / var(--s4k-z)); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel { min-height:calc(20svh / var(--s4k-z));padding-block:clamp(8px,calc(1svh / var(--s4k-z)),12px); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-trophy { max-height:calc(16svh / var(--s4k-z)); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel { min-height:max(220px,calc(32svh / var(--s4k-z))); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row button { min-height:clamp(44px,calc(5.2svh / var(--s4k-z)),60px); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel :is(.seasonReviewIntro,.seasonReviewResult) { font-size:max(12px,calc(.7vw / var(--s4k-z))); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel :is(.seasonReviewAchievements span,.seasonReviewWarning) { font-size:max(12px,calc(.65vw / var(--s4k-z))); }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel .seasonReviewActions { width:auto; }
 }
}
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (max-width:900px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait),
       (min-width:901px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(button,.season-phone-tab,.season-phone-scoring-open,.season-phone-sheet-close):active {
  filter:brightness(.88);box-shadow:inset 0 2px 4px #0008;
 }
}

/* JOB-1289: desktop Final Winner, built from Team V's adopted study desktop-a-1289 and NEXT_FINAL_WINNER.
   Desktop only (1200x600 and up since FINAL-WINNER-PLATE-V2, it was 700); phone, sideways and tablet keep Team V's own rules. One unit (--fwu) is 1/100 of the
   stage width, shrunk on a short stage; positions are fractions of the stage so nothing scrolls. Words, taps and order are the live ones. */
@media (min-width:1200px) and (min-height:600px),
       (min-width:901px) {
 #app #seasonEntry .v10FinalStage { container-type:size; --fwu:min(1cqw,1.89cqh); --sd-z-ui:5; }
 #app #seasonEntry .v10FinalStage #finalWinnerScreen { inset:0; width:100%; max-width:none; margin:0; padding:0; }
 #app #seasonEntry .v10FinalStage .sd-stage__plate { filter:contrast(1.06) saturate(.92); }
 #app #seasonEntry .v10FinalStage .sd-stage__layer--plate::after { content:""; position:absolute; inset:0; pointer-events:none; background:linear-gradient(180deg,#03030370,transparent 24%,transparent 64%,#02020290),radial-gradient(ellipse at 50% 32%,transparent 15%,#05050520 62%); }
 #app #seasonEntry .v10FinalStage .finalWinnerTitleBlock { left:50%; top:7%; width:34%; transform:translateX(-50%); row-gap:0; }
 #app #seasonEntry .v10FinalStage .finalWinnerEyebrow { font-size:max(10px,calc(var(--fwu)*1.05)); line-height:1; letter-spacing:.38em; padding-inline-start:.38em; }
 #app #seasonEntry .v10FinalStage .finalWinnerWordmark { width:calc(var(--fwu)*29.2); max-width:100%; margin:calc(var(--fwu)*.7) auto 0; }
 #app #seasonEntry .v10FinalStage .finalWinnerTagline { margin:calc(var(--fwu)*.3) 0 0; font-size:max(10px,calc(var(--fwu)*1.1)); line-height:1; letter-spacing:.3em; padding-inline-start:.3em; }
 #app #seasonEntry .v10FinalStage .finalWinnerCrown--daniel,
 #app #seasonEntry .v10FinalStage .finalWinnerCrown--nik { left:50%; top:3.2%; width:calc(var(--fwu)*1.9); height:calc(var(--fwu)*1.5); }
 #app #seasonEntry .v10FinalStage .finalWinnerHeroCopySlot { left:50%; top:max(23.6%,calc(7% + var(--fwu)*9)); width:27.2%; height:auto; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:0; }
 #app #seasonEntry .v10FinalStage .finalWinnerStateHeading { font-size:max(9px,calc(var(--fwu)*.75)); line-height:1; letter-spacing:.36em; padding-inline-start:.36em; }
 #app #seasonEntry .v10FinalStage .finalWinnerOutcome { margin:calc(var(--fwu)*.8) 0 0; font-size:max(24px,calc(var(--fwu)*2.7)); line-height:1; letter-spacing:.075em; }
 #app #seasonEntry .v10FinalStage .finalWinnerTotals { width:100%; margin-top:calc(var(--fwu)*.8); grid-template-columns:1fr 0 1fr; align-items:center; }
 #app #seasonEntry .v10FinalStage .finalWinnerManager small { font-size:max(10px,calc(var(--fwu)*.8)); letter-spacing:.16em; }
 #app #seasonEntry .v10FinalStage .finalWinnerManager .sd-number { font-size:max(30px,calc(var(--fwu)*4.1)); line-height:1.05; }
 #app #seasonEntry .v10FinalStage .finalWinnerScoreDash { padding:0; }
 #app #seasonEntry .v10FinalStage .winnerTrophySlot { left:50%; top:32.5%; width:calc(var(--fwu)*16); height:44%; transform:translateX(-50%); translate:none; scale:none; overflow:visible; }
 /* r80: five honours rows with the Europa League. The panel keeps its old bottom edge (89.2%) and grows upward to at least 124px, so TOTAL TROPHIES clears the border at 1366x640. */
 #app #seasonEntry .v10FinalStage .finalWinnerResultsPanel { left:20.4%; width:59.3%; top:auto; bottom:10.8%; height:max(16.8%,124px); grid-template-columns:34% 1fr; border:2px solid #e8c465; background:linear-gradient(115deg,#111110f2,#060706ed); box-shadow:inset 0 0 0 3px #574119,inset 0 0 0 5px #e4c56a50; clip-path:polygon(1.2% 0,98.8% 0,100% 8%,100% 92%,98.8% 100%,1.2% 100%,0 92%,0 8%); }
 #app #seasonEntry .v10FinalStage .finalWinnerMetaStrip { grid-template-columns:1.5fr 1fr 1fr; background:none; border-right:1px solid #b38d414d; }
 #app #seasonEntry .v10FinalStage .finalWinnerMetaCell { padding:calc(var(--fwu)*.25); }
 #app #seasonEntry .v10FinalStage .finalWinnerMetaCell span,
 #app #seasonEntry .v10FinalStage .finalWinnerMetaCell small { font-size:max(8.5px,calc(var(--fwu)*.66)); letter-spacing:.06em; color:#eee7d4; }
 #app #seasonEntry .v10FinalStage .finalWinnerMetaCell strong { font-size:max(24px,calc(var(--fwu)*2.3)); line-height:1.1; }
 #app #seasonEntry .v10FinalStage .finalWinnerHonours { padding:calc(var(--fwu)*.5) calc(var(--fwu)*.65) calc(var(--fwu)*.25); grid-template-rows:auto repeat(5,1fr); }
 #app #seasonEntry .v10FinalStage .finalWinnerHonoursHead { padding-bottom:calc(var(--fwu)*.25); font-size:max(8.5px,calc(var(--fwu)*.73)); letter-spacing:.09em; }
 #app #seasonEntry .v10FinalStage .finalWinnerTrophyMetric { font-size:max(8.5px,calc(var(--fwu)*.75)); letter-spacing:.075em; border-bottom:0; border-top:1px solid #c49d4944; }
 #app #seasonEntry .v10FinalStage .finalWinnerTrophyMetric--total { border-top-color:#e1b65077; }
 #app #seasonEntry .v10FinalStage .finalWinnerTrophyMetric img { width:max(12px,calc(var(--fwu)*.95)); height:max(14px,calc(var(--fwu)*1.15)); }
 #app #seasonEntry .v10FinalStage .finalWinnerMetricValue { font-size:max(15px,calc(var(--fwu)*1.5)); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot { display:block; left:35.4%; width:29.2%; top:auto; bottom:3%; height:auto; max-height:28vh; padding:4px 6px; box-sizing:border-box; }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit { width:100%; }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions { width:100%; margin:0; gap:calc(var(--fwu)*1.6); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button { flex:1 1 0; min-width:0; min-height:max(44px,calc(var(--fwu)*2.9)); padding:0 6px; white-space:nowrap; border:2px solid #e8c267; border-radius:0; background:linear-gradient(#161616,#080908); color:#f5eacb; font:700 max(10.5px,calc(var(--fwu)*.85))/1 var(--sd-font-condensed); letter-spacing:.08em; box-shadow:inset 0 0 0 2px #88642b55; clip-path:polygon(3% 0,97% 0,100% 13%,100% 87%,97% 100%,3% 100%,0 87%,0 13%); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions .backButton { flex-grow:1.12; background:linear-gradient(#fff0b0,#e4b94b 65%,#a47723); color:#17130a; box-shadow:none; }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:hover { filter:brightness(1.15); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:focus-visible { outline:3px solid #fff5c4; outline-offset:-6px; }
}
/* JOB-1702: Final Winner at phone, sideways and tablet (adopted studies 1284, 1287, 1288 and PHONE_FINAL_WINNER).
   Desktop (the JOB-1289 block above) is untouched. main is the only scroll owner; the stage fits the first view,
   so Team V's 660px minimum and its inner stage scroll are reset here. Words, ids and tap order are the live ones. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  position:fixed;inset:0;height:100svh;padding:0;overflow-x:hidden;overflow-y:auto;
 }
 #app #seasonEntry.seasonScreenV10.v10FinalMode { position:relative;inset:auto;height:100svh;min-height:0;margin:0;padding:0; }
 #app #seasonEntry.v10FinalMode #stage-root.v10FinalStage { position:absolute;inset:0;width:100%;height:100%;overflow:hidden; }
 #app #seasonEntry.v10FinalMode #stage-root.v10FinalStage #finalWinnerScreen {
  position:absolute;inset:0;width:100%;height:100%;max-width:none;margin:0;padding:0;
 }
 /* Two exits in Team V's black-and-gold kit: secondary outline, gold primary (BACK TO SHOWDOWN HOME). */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit { width:100%;margin:0;padding:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions {
  display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0;padding:0;border:0;background:none;box-shadow:none;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button {
  box-sizing:border-box;width:100%;min-width:0;min-height:44px;margin:0;padding:6px 8px;
  border:1px solid #dfbd54;border-radius:0;background:linear-gradient(#141414,#070807);color:#f7cf60;
  font:800 11px/1.25 var(--sd-font-condensed,sans-serif);letter-spacing:.06em;text-transform:uppercase;
  white-space:normal;overflow-wrap:normal;word-break:normal;box-shadow:inset 0 0 0 2px #88642b44;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions .backButton {
  background:linear-gradient(#fff1a1,#e8b73e 70%,#b98a2c);color:#0b0a07;box-shadow:0 0 12px #dfad3555;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:active {
  filter:brightness(.86);box-shadow:inset 0 2px 5px #000a;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:focus-visible {
  outline:3px solid #fff5c4;outline-offset:2px;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel .finalWinnerPhoneTabs label:active { filter:brightness(1.2); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel .finalWinnerTabInput:focus-visible~.finalWinnerPhoneTabs {
  outline:3px solid #fff5c4;outline-offset:-3px;
 }
}
/* Phone upright: Team V's phone composition on the full screen; the panel ends just above the exits. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 /* The crown sat over the gap between SHOWDOWN and CHAMPION. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerCrown { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot {
  left:4%;right:auto;width:92%;top:auto;bottom:max(12px,env(safe-area-inset-bottom));height:auto;max-height:none;padding:0;overflow:visible;
 }
}
/* Sideways and tablet: one phone-art composition on the whole screen (Team V's phone background and the two phone
   portraits, Daniel on the left). The desktop plate, rims, shades and spotlights are hidden by class, not by src. */
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light,.finalWinnerManagerShade,.finalWinnerManagerSpotlight,.finalWinnerCrown,.finalWinnerTopbar) { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground { position:absolute;inset:0;z-index:1;display:block;overflow:hidden;pointer-events:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { display:block;width:100%;height:100%;object-fit:cover;object-position:50% 50%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneVeil { position:absolute;inset:0;z-index:6;display:block;pointer-events:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero { position:absolute;z-index:9;display:block;width:auto;right:auto;bottom:auto;pointer-events:none;transform:none;opacity:1; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero img { display:block;width:auto;height:100%;max-width:none;filter:drop-shadow(0 11px 12px rgb(0 0 0 / .7)); }
 #app #seasonEntry.v10FinalMode #stage-root[data-spotlight] .finalWinnerPhoneHero { opacity:1;filter:brightness(1.08) saturate(1.04); }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerTitleBlock,.finalWinnerHeroCopySlot,.winnerTrophySlot,.finalWinnerResultsPanel,.finalWinnerActionsSlot) {
  position:absolute;right:auto;bottom:auto;height:auto;max-height:none;margin:0;box-sizing:border-box;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock { z-index:13;display:grid;justify-items:center;row-gap:2px;transform:translateX(-50%);text-align:center; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerWordmark { width:100%;margin:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerWordmark .hc-live-title { display:block;width:100%; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { z-index:10;width:auto;aspect-ratio:1;transform:translateX(-50%); }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture { position:absolute;inset:0;display:block;width:100%;height:100%; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture img { display:block;width:100%;height:100%;object-fit:contain; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { z-index:13;display:flex;flex-direction:column;align-items:center;gap:0;transform:translateX(-50%);text-align:center; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerOutcome { margin:2px 0 0;line-height:1; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTotals { display:grid;grid-template-columns:1fr 1fr;width:100%;margin-top:2px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerScoreDash { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager { display:grid;justify-items:center;gap:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .sd-number { line-height:1; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel {
  z-index:11;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:44px minmax(0,1fr);overflow:hidden;
  border:1px solid #d9b64e;background:linear-gradient(115deg,#39271240,transparent 60%),#110f0c; /* r91 art ledger R3: flat dark slab, as on desktop (no vein tile behind the numbers) */
  clip-path:polygon(2% 0,98% 0,100% 3%,100% 97%,98% 100%,2% 100%,0 97%,0 3%);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel :is(.finalWinnerMetaStrip,.finalWinnerHonours) {
  position:relative;inset:auto;grid-column:1;grid-row:2;width:auto;height:auto;min-height:0;border:0;background:none;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaStrip { display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1.2fr 1fr; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell { display:grid;place-content:center;justify-items:center;gap:2px;min-width:0;padding:4px;border:0;text-align:center; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell--lastSeason { grid-column:1/-1;border-bottom:1px solid #d9b64e66; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell--lastSeason~.finalWinnerMetaCell~.finalWinnerMetaCell { border-left:1px solid #d9b64e66; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell :is(span,small) { white-space:nowrap; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHonours { display:grid;grid-template-rows:auto repeat(5,minmax(0,1fr));align-content:stretch; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerHonoursHead,.finalWinnerTrophyMetric) {
  display:grid;grid-template-columns:40px 22px minmax(0,1fr) 22px 40px;align-items:center;gap:4px;min-height:0;text-align:center;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHonoursHead>span { grid-column:2/5; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTrophyMetric { border-top:1px solid #c49d4944; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTrophyMetric img { width:100%;height:100%;max-height:30px;object-fit:contain; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot { z-index:14;display:block;padding:0;overflow:visible; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit { width:100%;margin:0;padding:0; }
}
/* Sideways (study 1287): managers, trophy and score on the left half; summary tabs and both exits on the right half. */
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneVeil {
  background:linear-gradient(90deg,transparent 0 48%,rgb(3 5 7 / .55) 54%,rgb(3 5 7 / .82) 100%),linear-gradient(180deg,transparent 0 52%,rgb(3 5 7 / .7) 74%,#050607 100%);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero { top:17%;height:66%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero--daniel { left:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero--nik { left:auto;right:51%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock { left:25%;top:3%;width:min(44%,330px); }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerEyebrow,.finalWinnerTagline) { display:block;visibility:visible;font-size:8px;letter-spacing:.24em;line-height:1.2; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerWordmark { width:86%; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { left:25%;top:25%;height:32%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { left:25%;top:59%;width:min(36%,280px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerStateHeading { font-size:9px;letter-spacing:.2em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerOutcome { font-size:clamp(22px,7svh,28px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager small { font-size:9px;letter-spacing:.14em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .sd-number { font-size:clamp(26px,8.5svh,34px); }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerResultText,.finalWinnerCompletion) { font-size:10px;margin-top:2px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel { left:52%;width:45%;top:5%;bottom:calc(4% + 58px);height:auto; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot { left:52%;width:45%;top:auto;bottom:4%; }
 #app #seasonEntry.v10FinalMode #stage-root .v10FinalProof { left:52%;width:45%;top:auto;bottom:calc(4% + 52px);max-height:none; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#v10ReconciliationSlot>:not(.hidden)) .finalWinnerResultsPanel { bottom:calc(4% + 96px); }
 /* Summary and Honours stay radio tabs here, also above 760px where Team V shows both. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTabInput { display:block;position:absolute;width:1px;height:1px;margin:0;opacity:0;clip-path:inset(50%);pointer-events:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneTabs {
  position:relative;z-index:3;display:grid;grid-row:1;grid-template-columns:1fr 1fr;height:44px;border-bottom:1px solid #d9b64e;background:rgb(6 8 11 / .9);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneTabs label {
  display:flex;align-items:center;justify-content:center;min-width:0;min-height:44px;color:var(--sd-text-secondary,#cfc6b0);
  font:700 11px/1 var(--sd-font-condensed,sans-serif);letter-spacing:.12em;border-bottom:2px solid transparent;cursor:pointer;user-select:none;
 }
 #app #seasonEntry.v10FinalMode #stage-root #finalWinnerTabSummary:checked~.finalWinnerPhoneTabs label[for="finalWinnerTabSummary"],
 #app #seasonEntry.v10FinalMode #stage-root #finalWinnerTabHonours:checked~.finalWinnerPhoneTabs label[for="finalWinnerTabHonours"] {
  color:var(--sd-gold-300,#f2c45b);border-bottom-color:var(--sd-gold-300,#f2c45b);background:linear-gradient(180deg,rgb(242 196 91 / .1),transparent);
 }
 #app #seasonEntry.v10FinalMode #stage-root #finalWinnerTabSummary:checked~.finalWinnerHonours,
 #app #seasonEntry.v10FinalMode #stage-root #finalWinnerTabHonours:checked~.finalWinnerMetaStrip { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root:is([data-status="loading"],[data-status="empty"],[data-status="unavailable"]) .finalWinnerPhoneTabs { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell :is(span,small) { font-size:9px;letter-spacing:.1em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell strong { margin:1px 0;font-size:clamp(22px,7svh,28px);line-height:1; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHonours { padding:2px 8px 4px; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerHonoursHead,.finalWinnerTrophyMetric) { font-size:9px;letter-spacing:.05em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHonoursHead { min-height:24px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetricValue { font-size:17px; }
}
/* Tablet upright (study 1288): the phone ceremony scaled up; Summary and Honours side by side; exits clear. */
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneVeil {
  background:linear-gradient(180deg,transparent 0 46%,rgb(3 5 7 / .72) 56%,rgb(3 5 7 / .96) 63%,#050607 100%);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero { top:6%;height:52%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero--daniel { left:-2%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneHero--nik { left:auto;right:-2%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock { left:50%;top:3%;width:min(70%,560px);row-gap:6px; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerEyebrow,.finalWinnerTagline) { font-size:13px;letter-spacing:.3em;line-height:1.2; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerWordmark { width:88%; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { left:50%;top:17%;height:27%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { left:50%;top:45%;width:min(64%,520px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerStateHeading { font-size:14px;letter-spacing:.24em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerOutcome { font-size:44px;margin-top:4px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager small { font-size:14px;letter-spacing:.16em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .sd-number { font-size:54px; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerResultText,.finalWinnerCompletion) { font-size:14px;margin-top:4px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel {
  left:5%;width:90%;top:63%;bottom:calc(4% + 72px);height:auto;grid-template-columns:36% minmax(0,1fr);grid-template-rows:minmax(0,1fr);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneTabs,
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTabInput { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel :is(.finalWinnerMetaStrip,.finalWinnerHonours) { display:grid;grid-row:1; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel .finalWinnerMetaStrip { grid-column:1;border-right:1px solid #d9b64e66; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel .finalWinnerHonours { grid-column:2;padding:8px 18px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell :is(span,small) { font-size:12px;letter-spacing:.12em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetaCell strong { margin:2px 0;font-size:40px;line-height:1; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerHonoursHead,.finalWinnerTrophyMetric) { grid-template-columns:52px 30px minmax(0,1fr) 30px 52px;gap:8px;font-size:13px;letter-spacing:.06em; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHonoursHead { min-height:34px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTrophyMetric img { max-height:34px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerMetricValue { font-size:26px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTotalMark { font-size:18px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot { left:8%;width:84%;top:auto;bottom:4%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions { gap:16px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button { min-height:56px;font-size:15px; }
 #app #seasonEntry.v10FinalMode #stage-root .v10FinalProof { left:5%;width:90%;top:auto;bottom:calc(4% + 64px);max-height:none; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#v10ReconciliationSlot>:not(.hidden)) .finalWinnerResultsPanel { bottom:calc(4% + 120px); }
}

/* SEASON-PLATE-V2 (ticket 1610P): desktop Season Results on Team V's approved stadium-stand plate
   (visual-assets/v10_1/plates-v2/ENV_SEASON_RESULTS_PLATE_V2_*), with the cards and buttons in the picture's gold-bevel
   and polished-gold finish (NEXT_SEASON_RESULTS). Strictly the desktop picture range: wide landscape windows of at
   least 1200x600; phone, sideways and tablet keep their art and rules. The plate is the same 1536x864 as the old
   one, so the stage keeps registering it exactly as before; it loads with this screen, never with the startup bundle.
   Both managers' fists are painted on the plate, so the old registered fist overlays are not drawn on top of it.
   Looks only: every word, id and tap order stays as it was. */
@media (min-width:901px) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage {
  --sr-bevel:linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__plate {
  background-image:image-set(url("${assetUrl(BASE+"plates-v2/ENV_SEASON_RESULTS_PLATE_V2_1X.webp")}") 1x,url("${assetUrl(BASE+"plates-v2/ENV_SEASON_RESULTS_PLATE_V2_2X.webp")}") 2x);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.season-depth-picture,.season-rim-picture) { display:none; }
 /* a soft dark pool behind the eyebrow, title and line, so they read over the arena lights */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-title-block::before {
  content:"";position:absolute;z-index:-1;left:26%;right:26%;top:7%;height:26%;pointer-events:none;
  background:radial-gradient(ellipse at 50% 50%,#050608a0,#05060860 48%,transparent 72%);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-eyebrow,#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-tagline { text-shadow:0 0 3px #000,0 1px 2px #000,0 0 12px #000,0 0 22px #000c; }
 /* the scoring card, the entry card and the review card: gold-bevel frame around a black face with a thin inner gold line */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.scoring-panel,.seasonEntryGrid .entry-panel,.season-review-panel) {
  clip-path:none;border:4px solid transparent;border-radius:9px;
  background:linear-gradient(180deg,#15130fF2 0,#0a0a0bF5 22%,#08080aF7 100%) padding-box,var(--sr-bevel) border-box;
  box-shadow:inset 0 0 0 2px #050505,inset 0 0 0 3px #d9aa3c99,inset 0 1px 0 4px #fff1b81c,0 14px 36px #000c;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonReviewCard { border-radius:6px; }
 /* REVIEW MY SEASON RESULT and COMMIT & ACKNOWLEDGE: polished gold */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.season-action-row #completeSeason,#sharedSeasonCommitAction,.seasonReviewActions .menuButton:not(:disabled)) {
  border:2px solid transparent;border-radius:4px;color:#17110a;
  background:linear-gradient(180deg,#fff0a6 0,#f8d764 20%,#e4b032 54%,#f4cf58 80%,#c98f1c 100%) padding-box,linear-gradient(135deg,#fff8d0,#d9a83a 40%,#fff1b8 70%,#a9781a) border-box;
  box-shadow:inset 0 1px 0 #fffbe0,inset 0 -3px 0 #a87a1288,0 0 0 1px #000a,0 0 22px #f5c51855,0 5px 18px #0009;
  text-shadow:0 1px 0 #fff2b588;
 }
 /* BACK TO SHOWDOWN HOME: black face, gold-bevel edge */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row .backButton {
  border:2px solid transparent;border-radius:4px;color:#fff1ae;
  background:linear-gradient(180deg,#141311,#070708) padding-box,var(--sr-bevel) border-box;
  box-shadow:inset 0 0 0 1px #050505,inset 0 1px 0 2px #fff1b81f,0 5px 16px #000a;
 }
}
/* short windows (1280x650): a slimmer frame and tighter card padding keep the whole screen, buttons included, on the page */
 @media (min-width:901px) and (max-height:700px) and (orientation:landscape) {
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage :is(.scoring-panel,.seasonEntryGrid .entry-panel,.season-review-panel) { border-width:3px; }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid .entry-panel { padding-top:6px;padding-bottom:6px; }
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-layout { padding-bottom:0;gap:6px; }
 }
 

/* FINAL-WINNER-PLATE-V2 (ticket 1610P): desktop Final Winner on Team V's black-marble champion-hall plate
   (visual-assets/v10_1/plates-v2/ENV_FINAL_WINNER_PLATE_V2_*), drawn to match NEXT_FINAL_WINNER. Strictly the desktop picture
   range: wide landscape windows of at least 1200x600 (r90 L41: and 1024-1199px wide windows at 3:2 or wider, such as a
   windowed 1180x620 Chromebook, where Team V's tablet fallback stood the honours board over the trophy); phones, sideways
   phones and tablets (iPad 1024x768 and 1180x820 are narrower than 3:2) keep their art and rules. The plate
   is the background of the screen's own scroller (so it fills the window under the top bar, as in the picture), fitted to the
   window height and centred, with a darkened soft side fill on windows wider than 16:9, and loads with this screen, never
   with the startup bundle. It carries both managers, every banner, the name tags and an empty marble pedestal with a flat
   top: the live champion trophy is seated on it. The old plate layer and manager cut-outs are not drawn. Every slot is placed
   in plate units (--fw-k is one plate pixel) so it stays registered on every window shape. Looks only: every word, id and tap
   order stays as it was. */
@media (min-width:901px) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  --fw-k:calc(100svh / 864); --fw-top:calc(var(--sd-nav-top-h,52px) + 14px);
  --fw-edge:linear-gradient(90deg,#000b,#0000);
  background-color:#07080a;
  background-image:
   linear-gradient(270deg,#000b,#0000),linear-gradient(90deg,#000b,#0000),
   image-set(url("${assetUrl(BASE+"plates-v2/ENV_FINAL_WINNER_PLATE_V2_1X.webp")}") 1x,url("${assetUrl(BASE+"plates-v2/ENV_FINAL_WINNER_PLATE_V2_2X.webp")}") 2x),
   linear-gradient(#000b,#000b),
   image-set(url("${assetUrl(BASE+"plates-v2/ENV_FINAL_WINNER_PLATE_V2_1X.webp")}") 1x,url("${assetUrl(BASE+"plates-v2/ENV_FINAL_WINNER_PLATE_V2_2X.webp")}") 2x);
  background-repeat:no-repeat;
  background-size:calc(80 * var(--fw-k)) 100%,calc(80 * var(--fw-k)) 100%,auto 100svh,auto,cover;
  background-position:calc(50% + 728 * var(--fw-k)) 0,calc(50% - 728 * var(--fw-k)) 0,50% calc(0px - var(--sd-nav-top-h,52px)),0 0,50% 50%;
 }
 #app #seasonEntry.v10FinalMode,
 #app #seasonEntry .v10FinalStage { background:none; }
 #app #seasonEntry .v10FinalStage :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light) { display:none; }
 /* a soft dark pool behind the title lines, so they read over the bright arena lights */
 #app #seasonEntry .v10FinalStage .finalWinnerTitleBlock::before { content:""; position:absolute; z-index:-1; left:-12%; right:-12%; top:-8%; bottom:-30%; pointer-events:none; background:radial-gradient(ellipse at 50% 52%,#050608a0,#05060860 48%,transparent 72%); }
 #app #seasonEntry .v10FinalStage .finalWinnerTitleBlock { top:calc(108 * var(--fw-k) - var(--fw-top)); width:calc(522 * var(--fw-k)); }
 /* r90 W9 (window sweep, 3840x2160): the title wipe clips to this block, and the eyebrow and tagline ink runs a few px past
    their line boxes once the stage scales up; a little room inside the block, taken back by the margin, keeps every line where it was. */
 #app #seasonEntry .v10FinalStage .finalWinnerTitleBlock { padding-block:calc(6 * var(--fw-k)); margin-block:calc(-6 * var(--fw-k)); box-sizing:border-box; }
 #app #seasonEntry .v10FinalStage :is(.finalWinnerCrown--daniel,.finalWinnerCrown--nik) { top:calc(80 * var(--fw-k) - var(--fw-top)); }
 #app #seasonEntry .v10FinalStage .finalWinnerHeroCopySlot { top:calc(238 * var(--fw-k) - var(--fw-top)); width:calc(418 * var(--fw-k)); }
 /* the champion trophy stands on the pedestal's flat top (plate y 575 to 600) */
 #app #seasonEntry .v10FinalStage .winnerTrophySlot { top:calc(291 * var(--fw-k) - var(--fw-top)); width:calc(210 * var(--fw-k)); }
 /* the summary plaque and the two buttons sit where the picture has them (r80: at least 124px for the five honours rows with the Europa League;
    r80 short screens: 148 picture px, not 138, as TOTAL TROPHIES ran into the plaque's bottom border at 1920x1080, 1536x864 and 1366x768) */
 #app #seasonEntry .v10FinalStage .finalWinnerResultsPanel {
  left:50%; translate:-50% 0; width:max(calc(913 * var(--fw-k)),59.3%); height:max(calc(148 * var(--fw-k)),124px);
  border:3px solid transparent;
  background:linear-gradient(115deg,#111110f2,#060706f0) padding-box,linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%) border-box;
  box-shadow:inset 0 0 0 2px #050505,inset 0 0 0 3px #e4c56a70;
 }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot { left:calc(50vw - 223 * var(--fw-k)); width:calc(448 * var(--fw-k)); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button {
  border:2px solid transparent;
  background:linear-gradient(#171512,#070708) padding-box,linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%) border-box;
 }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions .backButton {
  background:linear-gradient(180deg,#fff0a6 0,#f8d764 20%,#e4b032 54%,#f4cf58 80%,#c98f1c 100%) padding-box,linear-gradient(135deg,#fff8d0,#d9a83a 40%,#fff1b8 70%,#a9781a) border-box;
  box-shadow:inset 0 1px 0 #fffbe0,inset 0 -3px 0 #a87a1288,0 0 20px #f5c51840;
 }
}
/* short windows (1280x650, 1366x768): the plaque rides a little higher so it clears the two buttons */
/* r100 Phoenix (B5): Turning Points on the Final Winner's results panel. Added only when the lines exist (panel.v10HasTurning).
   Desktop: a third column beside SUMMARY and HONOURS inside the same gold frame (no new position, nothing over the faces or
   the exits). Phones upright and sideways, and the upright tablet: a third tab, TURNING POINTS, beside SUMMARY and HONOURS.
   Three ids, so these rules sit above the Final Winner's own phone and tablet rules. */
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurning { display:none; min-width:0; box-sizing:border-box; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurningHead { margin:0; padding:0; font:800 11px/1 var(--sd-font-condensed,sans-serif); letter-spacing:.16em; color:var(--sd-gold-300,#f2c45b); text-align:center; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurningList { display:grid; grid-auto-rows:minmax(0,1fr); margin:0; padding:0; list-style:none; min-height:0; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurningLine { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; column-gap:10px; min-width:0; margin:0; padding:0; border-top:1px solid #c49d4944; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurningKicker { font:800 10px/1.1 var(--sd-font-condensed,sans-serif); letter-spacing:.12em; color:var(--sd-gold-300,#f2c45b); white-space:nowrap; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerTurningText { min-width:0; font:600 12px/1.25 var(--sd-font-condensed,sans-serif); letter-spacing:.02em; color:#f3ead2; overflow-wrap:break-word; }
/* desktop, and the r91 in-between windows that keep the desktop panel with no tabs (761-900 wide and over 500 tall held sideways,
   900 wide held upright under 960 tall). The column is kept only where sfTurningFit finds it fits (else v10TurningNoRoom: the
   panel is exactly today's); the honours keep their natural width so no number runs into the column. */
@media (min-width:901px) and (min-height:501px),
       (min-width:761px) and (max-width:900px) and (min-height:501px) and (orientation:landscape),
       (min-width:900px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning:not(.v10TurningNoRoom) { grid-template-columns:minmax(0,31%) minmax(max-content,.9fr) minmax(0,1.1fr); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning:not(.v10TurningNoRoom) .finalWinnerTurning {
  display:grid; grid-template-rows:auto minmax(0,1fr); row-gap:calc(var(--fwu,10px)*.25); grid-row:1/-1; grid-column:3; overflow:hidden;
  padding:calc(var(--fwu,10px)*.5) calc(var(--fwu,10px)*.8) calc(var(--fwu,10px)*.3); border-left:1px solid #b38d414d;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerTurningHead { font-size:max(8.5px,calc(var(--fwu,10px)*.73)); letter-spacing:.09em; padding-bottom:calc(var(--fwu,10px)*.25); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerTurningKicker { font-size:max(9px,calc(var(--fwu,10px)*.66)); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerTurningText { font-size:max(12px,calc(var(--fwu,10px)*.9)); line-height:1.2; }
}
/* the upright tablet shows SUMMARY and HONOURS side by side; with Turning Points it takes the phone's three tabs instead */
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning { grid-template-columns:minmax(0,1fr); grid-template-rows:48px minmax(0,1fr); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerTabInput { display:block; position:absolute; width:1px; height:1px; margin:0; opacity:0; clip-path:inset(50%); pointer-events:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerPhoneTabs { position:relative; z-index:3; display:grid; grid-row:1; grid-column:1; height:48px; border-bottom:1px solid #d9b64e; background:rgb(6 8 11 / .9); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerPhoneTabs label { display:flex; align-items:center; justify-content:center; min-width:0; min-height:44px; color:var(--sd-text-secondary,#cfc6b0); font:700 13px/1 var(--sd-font-condensed,sans-serif); border-bottom:2px solid transparent; cursor:pointer; user-select:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning :is(.finalWinnerMetaStrip,.finalWinnerHonours,.finalWinnerTurning) { grid-row:2; grid-column:1; border-right:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning #finalWinnerTabSummary:checked~.finalWinnerPhoneTabs label[for="finalWinnerTabSummary"],
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning #finalWinnerTabHonours:checked~.finalWinnerPhoneTabs label[for="finalWinnerTabHonours"] {
  color:var(--sd-gold-300,#f2c45b); border-bottom-color:var(--sd-gold-300,#f2c45b); background:linear-gradient(180deg,rgb(242 196 91 / .1),transparent);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning #finalWinnerTabSummary:checked~:is(.finalWinnerHonours,.finalWinnerTurning),
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning #finalWinnerTabHonours:checked~:is(.finalWinnerMetaStrip,.finalWinnerTurning) { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerTurningText { font-size:16px !important; }
}
/* phones upright and sideways, and the tablet above: three tabs across; TURNING POINTS takes the panel like SUMMARY and HONOURS */
@media (max-width:760px), (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerPhoneTabs { grid-template-columns:repeat(3,minmax(0,1fr)); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel.v10HasTurning .finalWinnerPhoneTabs label { letter-spacing:.06em; text-align:center; line-height:1.1; padding:0 2px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerPhoneTabs label[for="finalWinnerTabTurning"] {
  color:var(--sd-gold-300,#f2c45b); border-bottom-color:var(--sd-gold-300,#f2c45b); background:linear-gradient(180deg,rgb(242 196 91 / .1),transparent);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~:is(.finalWinnerMetaStrip,.finalWinnerHonours) { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning {
  display:grid; grid-template-rows:minmax(0,1fr); grid-column:1/-1; min-height:0; overflow:auto; padding:2px 12px 6px;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningHead { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningLine { grid-template-columns:minmax(0,1fr); align-content:center; row-gap:2px; padding:6px 0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningLine:first-child { border-top:0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningText { font-size:13px; }
}
/* short upright phones (375x667): the panel under the totals is about 140px tall, so the season kicker runs in at the start of
   its line instead of taking a row of its own, and all three lines fit without a scroll */
@media (max-width:760px) and (max-height:720px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningLine { display:block; padding:5px 0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningKicker { display:inline; margin-right:7px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel #finalWinnerTabTurning:checked~.finalWinnerTurning .finalWinnerTurningText { display:inline; font-size:13px; line-height:1.25; }
}
/* r73 polish. Review: the projected overall bar is sized min(620px,92vw) by the old app sheet, wider than the review
   panel on phones, so it stops at the panel's inner edge; the review lines take the game's condensed face instead of the
   system font; the review heading is focused on open for screen readers only (tabindex -1), so it draws no ring. */
#app #seasonEntry.seasonScreenV10 .season-review-panel .overallScoreBox { max-width:100%; box-sizing:border-box; }
#app #seasonEntry.seasonScreenV10 .season-review-panel :is(.seasonReviewIntro,.summaryClub,.summaryLine) {
 font-family:var(--sd-font-condensed,"Arial Narrow",sans-serif);
}
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #seasonReviewHeading[tabindex="-1"]:focus { outline:none !important; box-shadow:none; }
/* r73 polish, Final Winner sideways: a little air between the DANIEL WINS line and the two manager labels under it. */
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTotals { margin-top:7px; }
}
/* Nik 2026-10-12 (live r73): after a real run the Shared Terminal Close panel sat in the actions slot above REVIEW SEASON
   and BACK TO SHOWDOWN HOME and pushed both buttons off the clipped stage, so the screen had no way out; on some windows
   the two buttons also covered the bottom row of the scoreboard. Rule now: the scoreboard, the close message and the two
   buttons stack and never overlap, on every window.
   CLOSED: the stage already says SHOWDOWN CLOSED, the winner and both totals, so the panel stays for screen readers
   only and takes no room. Any other phase (saving, CLOSE retry): the panel is a slim black-and-gold strip directly above
   the two buttons, and the scoreboard makes room for it (it moves up on desktop, it gives up height elsewhere). */
#app #seasonEntry.v10FinalMode #stage-root { --fw-th:0px; }
#app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) { --fw-th:64px; }
#app #seasonEntry.v10FinalMode #stage-root #v10TerminalSlot { position:absolute; left:0; right:0; bottom:calc(100% + 8px); z-index:2; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) { z-index:40; overflow:visible; clip-path:none; contain:none; max-height:none; }
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel[data-terminal="true"] {
 position:absolute !important; width:1px !important; height:1px !important; margin:-1px !important; padding:0 !important; border:0 !important;
 overflow:hidden !important; clip:rect(0 0 0 0) !important; clip-path:inset(50%) !important; white-space:nowrap !important;
}
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) {
 display:grid; grid-template-columns:minmax(0,1fr) auto; grid-template-rows:auto auto; align-items:center; column-gap:14px; row-gap:2px;
 height:56px; margin:0; padding:5px 6px 5px 14px; box-sizing:border-box; overflow:hidden;
 border:1px solid transparent; border-radius:0; color:#f5eacb; text-align:left;
 background:linear-gradient(115deg,#141210f5,#060706f2) padding-box,linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%) border-box;
 box-shadow:inset 0 0 0 1px #050505,0 6px 18px #000a;
 font:600 12px/1.25 var(--sd-font-condensed,sans-serif); letter-spacing:.04em;
}
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) :is(h3,p) { grid-column:1; min-width:0; margin:0; padding:0; border:0; background:none; box-shadow:none; font:inherit; color:inherit; }
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) h3 { grid-row:1; align-self:end; color:#f2c45b; font-weight:800; letter-spacing:.14em; }
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .stateNote { grid-row:2; align-self:start; color:#d9cfb4; }
/* the winner and both totals are already on the stage: the summary line stays for screen readers only */
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) #sharedTerminalCloseSummary {
 position:absolute; width:1px; height:1px; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); clip-path:inset(50%); white-space:nowrap;
}
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions {
 grid-column:2; grid-row:1/3; display:flex; gap:8px; margin:0; padding:0; border:0; background:none; box-shadow:none;
}
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions button:not(.hidden) {
 min-width:0; min-height:44px; margin:0; padding:0 18px; box-sizing:border-box; border:2px solid transparent; border-radius:0;
 background:linear-gradient(#171512,#070708) padding-box,linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%) border-box;
 box-shadow:inset 0 0 0 1px #050505; color:#f7cf60; text-shadow:none; white-space:nowrap;
 font:800 12px/1.15 var(--sd-font-condensed,sans-serif); letter-spacing:.1em; text-transform:uppercase;
}
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions button:not(.hidden):active { filter:brightness(.86); }
#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions button:focus-visible { outline:3px solid #fff5c4; outline-offset:-5px; }
/* desktop picture range: the plaque keeps its place in the picture unless the window is too short for plaque, strip and
   buttons; then it rides up just enough. The buttons always sit 6px under the plaque, never on it. */
@media (min-width:901px) {
 #app #seasonEntry .v10FinalStage {
  --fw-r0:calc(640 * var(--fw-k) - var(--fw-top)); --fw-rh:max(calc(148 * var(--fw-k)),124px); --fw-bh:calc(max(44px,var(--fwu) * 2.9) + 12px);
  --fw-rt:min(var(--fw-r0),calc(100% - var(--fw-rh) - var(--fw-bh) - var(--fw-th) - 6px));
 }
 #app #seasonEntry .v10FinalStage .finalWinnerResultsPanel { top:var(--fw-rt); }
 /* on a short window the trophy shrinks a little rather than stand behind the raised plaque */
 #app #seasonEntry .v10FinalStage .winnerTrophySlot { height:min(calc(306 * var(--fw-k)),calc(var(--fw-rt) - 291 * var(--fw-k) + var(--fw-top) - 4px)); }
 #app #seasonEntry .v10FinalStage .finalWinnerActionsSlot { top:calc(var(--fw-rt) + var(--fw-rh) + 6px + var(--fw-th)); bottom:auto; }
 #app #seasonEntry.v10FinalMode #stage-root #v10TerminalSlot { left:50%; right:auto; width:max(calc(913 * var(--fw-k)),59.3cqw); translate:-50% 0; }
}
@media (min-width:901px) and (max-height:800px) and (orientation:landscape) {
 #app #seasonEntry .v10FinalStage { --fw-r0:calc(598 * var(--fw-k) - var(--fw-top)); }
}
/* big sideways phones (iPhone Plus and Pro Max, 932x430) use the sideways layout; from 901px wide the game's top bar
   stays, so the screen starts under it */
@media (min-width:901px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 html[data-v10-screen="seasonEntry"] #app main:has(#seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) { top:var(--sd-nav-top-h,52px); height:auto; }
 /* r92-04: no desktop room behind this layout at any download level; :root lifts it over the data-assets rules that come later in the sheet */
 html[data-v10-screen="seasonEntry"]:root #app main:has(#seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) { background-image:none; }
 #app #seasonEntry.seasonScreenV10.v10FinalMode { height:calc(100svh - var(--sd-nav-top-h,52px)); }
}
/* phone upright, pending: one row of season facts so the summary fits the shorter panel */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerMetaStrip { grid-template-columns:1.4fr 1fr 1fr; grid-template-rows:1fr; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerMetaCell--lastSeason { grid-column:auto; border-bottom:0; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerMetaCell~.finalWinnerMetaCell { border-left:1px solid #d9b64e66; }
}
@media (min-width:901px) and (max-width:1023px) and (min-height:501px),
       (min-width:1024px) and (max-width:1199px) and (min-height:501px) and (max-height:599px),
       (min-width:1024px) and (max-width:1199px) and (min-height:600px) and (max-aspect-ratio:1499/1000),
       (min-width:761px) and (max-width:900px) and (min-height:501px) and (max-height:959px),
       (min-width:761px) and (max-width:900px) and (min-height:1241px) {
 /* small laptops and tablets on their side (1024x768, 1180x820): the two exits in the black-and-gold kit, not the old
    blue-and-white buttons; while the strip shows, the plaque moves up by its height */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions {
  display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0; padding:0; border:0; background:none; box-shadow:none;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button {
  box-sizing:border-box; width:100%; min-width:0; min-height:44px; margin:0; padding:6px 10px; border:2px solid transparent; border-radius:0;
  background:linear-gradient(#171512,#070708) padding-box,linear-gradient(135deg,#fff1b8 0%,#e8b94a 15%,#8a6a12 36%,#f2c45b 56%,#fff1b8 73%,#b8862a 100%) border-box;
  color:#f7cf60; text-shadow:none; box-shadow:inset 0 0 0 1px #050505;
  font:800 12px/1.2 var(--sd-font-condensed,sans-serif); letter-spacing:.08em; text-transform:uppercase; white-space:nowrap;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions .backButton {
  background:linear-gradient(180deg,#fff0a6 0,#f8d764 20%,#e4b032 54%,#f4cf58 80%,#c98f1c 100%) padding-box,linear-gradient(135deg,#fff8d0,#d9a83a 40%,#fff1b8 70%,#a9781a) border-box;
  color:#17130a; box-shadow:inset 0 1px 0 #fffbe0,0 0 16px #f5c51840;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:active { filter:brightness(.86); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button:focus-visible { outline:3px solid #fff5c4; outline-offset:2px; }
 #app #seasonEntry.v10FinalMode #stage-root #v10TerminalSlot { left:50%; right:auto; width:min(66vw,820px); translate:-50% 0; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerResultsPanel { translate:0 calc(0px - var(--fw-th)); }
}
/* r90 L41 (tablets and small laptops, 1024x768, 1180x820): Team V's tablet trophy seat ran its stem and base under the
   honours board. The slot now ends 8px above the board (and the close strip, while it shows), and the trophy keeps the crown
   line and the largest size it had: where the room is shorter it shrinks from the base up, so the crown still clears
   DANIEL WINS and the board covers nothing (on windows near 600px tall the cup gets small rather than sit under the board). --fw-cup-s mirrors Team V's per-width trophy scale, --fw-cup-y and --fw-cup-k
   its short-window drop and scale (1024px and wider, up to 700px tall); 150.15cqw is the trophy picture's height at full
   slot width (512/341). Looks only: no art change. */
@media (min-width:901px) and (max-width:1023px) and (min-height:501px),
       (min-width:1024px) and (max-width:1199px) and (min-height:501px) and (max-height:599px),
       (min-width:1024px) and (max-width:1199px) and (min-height:600px) and (max-aspect-ratio:1499/1000),
       (min-width:761px) and (max-width:900px) and (min-height:501px) and (max-height:959px),
       (min-width:761px) and (max-width:900px) and (min-height:1241px) {
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot {
  --fw-cup-s:.89; --fw-cup-y:0px; --fw-cup-k:1;
  container-type:inline-size; height:auto; bottom:calc(12.24% + max(12.5%,132px) + 8px + var(--fw-th));
  translate:none; scale:none; overflow:visible;
 }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture {
  position:absolute; left:0; right:0; width:auto; scale:none;
  top:calc(var(--fw-cup-y) + var(--fw-cup-k) * (1 - var(--fw-cup-s)) * 150.15cqw); bottom:0; height:auto;
  max-height:calc(var(--fw-cup-k) * var(--fw-cup-s) * 150.15cqw);
 }
}
/* the matching Team V trophy scale per width, and its short-window drop (read only by the tablet rule above) */
@media (max-width:999px) { #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { --fw-cup-s:.8; } }
@media (max-width:899px) { #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { --fw-cup-s:.68; } }
@media (max-width:819px) { #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { --fw-cup-s:.62; } }
@media (min-width:1024px) and (max-height:700px) { #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { --fw-cup-y:48px; --fw-cup-k:.82; } }
/* phone upright, sideways and tablet: the summary panel ends higher by the strip's height while the strip shows */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) { --fw-th:72px; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerResultsPanel { bottom:calc(max(12px,env(safe-area-inset-bottom)) + 74px + var(--fw-th)); }
}
@media (max-width:760px), (max-height:500px) {
 #app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) { height:64px; padding:4px 4px 4px 10px; column-gap:8px; font-size:11px; letter-spacing:.02em; }
 #app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) h3 { letter-spacing:.1em; }
 #app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions button:not(.hidden) { width:9.5em; padding:0 8px; white-space:normal; font-size:11px; letter-spacing:.06em; }
}
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) { --fw-th:72px; }
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerResultsPanel { bottom:calc(4% + 58px + var(--fw-th)); }
}
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root:has(#sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden)) .finalWinnerResultsPanel { bottom:calc(4% + 72px + var(--fw-th)); }
}/* r78 phone marble: below the desktop picture range the Season Results tab bar and the action row are no longer glass
   (no backdrop blur); the row wears desktop's black-marble face. Looks only: size, place and order are unchanged. */
@media not all and (min-width:901px) {
 #app #seasonEntry .v10SeasonStage .season-phone-toolbar { -webkit-backdrop-filter:none; backdrop-filter:none; }
 #app #seasonEntry .season-action-row { background:linear-gradient(180deg, rgba(26,24,20,.9) 0%, rgba(9,9,11,.94) 46%, rgba(4,4,6,.96) 100%); -webkit-backdrop-filter:none; backdrop-filter:none; }
}
/* r78 HO-031 phone marble: Season Results and Final Winner draw Team V's marble phone plates (both managers painted in)
   in place of the old phone backgrounds and the managers' cut-outs; no dark veils or spotlights over the men. Upright phones
   and tablets: the plate covers the whole screen from the top (the managers' band keeps its height, so every tab, card and
   button stays where it was). Sideways phones: Season Results keeps the plate in its left band. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout {
  background:#090b0e url("${assetUrl(BASE+"plates-v2/ENV_SEASON_RESULTS_PHONE_V2.webp")}") center top/max(100vw,calc(100svh * 1179 / 2096)) auto no-repeat;
 }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene { background:none; }
}
@media (max-width:900px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene {
  background:#090b0e url("${assetUrl(BASE+"plates-v2/ENV_SEASON_RESULTS_PHONE_V2.webp")}") center top/cover no-repeat;
 }
}
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (max-width:900px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene::before { content:none; }
}
@media (max-width:760px),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { object-position:center top; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerPhoneVeil,.finalWinnerManagerShade,.finalWinnerManagerSpotlight) { display:none; }
}
/* HO-033 item 5 · sideways phones (852x393): the upright phone plate ran the full width from its top, so both painted
   managers sat under the results panel with only their head tops showing. Here the plate fills the left half only (the
   panel and both exits own the right half), shown from just above the managers' heads, and the title, trophy and score
   form one narrow column between the two men, so no face is covered and nothing sits on the panel. */
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape),
       (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground { right:auto;width:50%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { object-fit:cover;object-position:50% 30%; }
 #app #seasonEntry.v10FinalMode #stage-root :is(.finalWinnerTitleBlock,.finalWinnerHeroCopySlot) { left:25%;width:min(19%,200px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock { top:2%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerWordmark { width:100%; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot { left:25%;top:25%;height:29%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { top:57%; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerOutcome { font-size:clamp(20px,6.4svh,26px); }
}
/* HO-033 item 4 · phones (393x660, 360x640 and sideways): REVIEW SEASON / BACK and, on the review stage, the review actions
   (CONFIRM & SAVE SEASON / EDIT RESULTS, or the shared commit) were 140-1300px down the page scroll. They now stay docked
   at the bottom of the screen on an opaque black-gold marble band (the same docked-action pattern as the Rule Book and
   Settings phones). The page still scrolls for the rest of the form and the review, and it ends with the band in its own
   place in the flow, so at the end of the scroll nothing sits under it. (:not(#seasonEntryError) only lifts the selector over
   the phone block's :is(...,#seasonEntryError) rule, which counts as an id.) */
@media (max-width:760px), (max-width:900px) and (orientation:landscape) and (max-height:520px) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row:not(.hidden):not(#seasonEntryError),
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel>.seasonReviewActions:has(>button:not(.hidden):not([hidden])) {
  position:sticky;bottom:0;z-index:8;align-self:stretch;box-sizing:border-box;
  margin-inline:calc(-1 * max(16px,env(safe-area-inset-left))) calc(-1 * max(16px,env(safe-area-inset-right)));padding:8px max(16px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
  background:var(--r78-panel,#110f0c) url("css/r78-marble-tile.webp") 0 0/256px 256px repeat;
  border-top:1px solid #d4a017;box-shadow:0 -1px 0 #000;
 }
}
/* r95 house (Lane B) sideways phone: the band sits in the right-hand column only; it runs to the window edge on the right and keeps
   the column's own left edge, with the same 16px gutter inside, and its track grows to fit so the buttons clear the bottom edge. */
@media (max-width:900px) and (orientation:landscape) and (max-height:520px) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row:not(.hidden):not(#seasonEntryError) {
  margin-left:0;padding-left:0;
 }
}
/* The upright phone grid (JOB-1597) keeps the entry action row in a fixed 56px track: the band's padding fits inside it. */
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-action-row:not(.hidden):not(#seasonEntryError) { padding-top:4px;padding-bottom:max(4px,env(safe-area-inset-bottom)); }
}
/* HO-033 item 4 · Full-HD desktop (JOB-1214 range, 1920x1080): the review grows in the page scroll, which left CONFIRM &
   SAVE SEASON and EDIT RESULTS at y 1163-1266. The review's action row now docks at the bottom edge of the window on the
   same opaque band while the box is on screen; the layout, the scoring card and the box width stay as approved. */
@media (min-width:1880px) and (max-width:1960px) and (min-height:1040px) and (max-height:1120px) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel>.seasonReviewActions:has(>button:not(.hidden):not([hidden])) {
  position:sticky;bottom:0;z-index:8;align-self:stretch;width:auto;max-width:none;margin:6px 0 0;padding:10px 0 12px;
  display:flex;flex-flow:row wrap;justify-content:center;gap:16px;
  background:var(--r78-panel,#110f0c) url("css/r78-marble-tile.webp") 0 0/256px 256px repeat;
  border-top:1px solid #d4a017;box-shadow:0 -1px 0 #000;
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel>.seasonReviewActions>button { flex:1 1 300px;width:auto;max-width:520px;margin:0; }
}
/* r83 gallery: keep the canonical score and both exits in flow. The docked row
   otherwise paints over the totals/result while the review is still at its top. */
#app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel:has(#sharedCanonicalScoringPanel:not(.hidden))>.seasonReviewActions {
 position:static;
}
/* Reclaim the card's generous row spacing at Full HD so the score and exits fit
   together on the first view. Other desktop sizes can grow in main's flow. */
@media (min-width:1880px) and (max-width:1960px) and (min-height:1040px) and (max-height:1120px) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-review-panel:has(#sharedCanonicalScoringPanel:not(.hidden))>.seasonReviewActions { gap:4px;padding-block:4px; }
 #app #seasonEntry.seasonScreenV10 #sharedCanonicalScoringPanel { padding:6px 14px; }
 #app #seasonEntry.seasonScreenV10 #sharedCanonicalScoringPanel p { margin:2px 0; }
 #app #seasonEntry.seasonScreenV10 .season-review-panel:has(.sharedCanonicalScoringPanel:not(.hidden)) .seasonSummaryCard { padding:4px 14px; }
 #app #seasonEntry.seasonScreenV10 .season-review-panel:has(.sharedCanonicalScoringPanel:not(.hidden)) .summaryLine { padding-block:1px; }
 #app #seasonEntry.seasonScreenV10 .season-review-panel:has(.sharedCanonicalScoringPanel:not(.hidden)) .seasonReviewAchievements { margin-block:2px;gap:3px; }
}
/* r80 gallery: the line that explains CONTINUE TO SEASON N ("SEASON 1 HISTORY IS READY · CONTINUE ONCE TO SEASON 2") is the
   first, full-width line of the action row, so it travels with the docked band on phones and at 1920x1080 and is never
   under it; on the other sizes it stays right above the buttons. */
#app #seasonEntry.seasonScreenV10 .season-review-panel .seasonReviewActions>.sharedMultiSeasonProgressionStatus:not(.hidden) {
 order:-1;flex:0 0 auto;width:100%;max-width:none;margin:0;box-sizing:border-box;
}
/* r80 short screens: Season Results at 901-1239px wide and up to 800px tall (1024x768, 1100x600, 1024x600) and at 1401-1879px
   wide (1536x864) used the fixed one-window stage, where the two forms ran under the scoring card and the action row (TOP
   SCORER and TOP ASSIST were cut, 1024x600 and 1100x600) and the review scrolled inside its own box, hiding CONFIRMATION IS
   FINAL (1024x768, 1536x864). Those windows now use the page-scroll layout 1366x768 and 1920x1080 already use (same cards,
   same order; main is the only scroller). Below 1240px the forms are wider than the gap between the two
   managers, so the cards stay in front of the cut-out and rim-light layers, as on the fixed stage. */
@media (min-width:901px) and (max-width:1239px) and (max-height:800px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__layer--ui { z-index:5; }
 /* the stadium plate fills the window from its top, as on the fixed stage (no black bands on 4:3 and 16:10 windows) */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered {
  top:0!important;width:max(100vw,177.77778svh)!important;height:max(56.25vw,100svh)!important;
 }
}
/* r90: windows wider than 16:9 (a windowed 1920x906 Chromebook, 2560x1080) fill the width with the stadium plate from its
   top instead of showing black bands at both sides; the faces keep their place across the width. */
@media (min-width:901px) and (min-aspect-ratio:16/9) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered {
  top:0!important;width:100vw!important;height:56.25vw!important;
 }
}
/* r80 short screens: the final season's result line ("DANIEL TAKES THE SEASON") wraps inside its own cell of the summary
   strip; it was kept on one line and ran into SEASONS PLAYED in the next cell (1024x768). */
#app #seasonEntry #finalWinnerLastSeason #panelLastSeasonResult { max-width:100%;white-space:normal;overflow-wrap:normal;text-align:center; }
/* r87 Rematch: a third exit in the same row and kit (black with a gold edge between REVIEW SEASON and the gold BACK TO
   SHOWDOWN HOME). Two short lines (REMATCH over the length, or DANIEL STARTS IT on Nik's phone) keep it as narrow as the
   others, so the row keeps its height and place at every size; phones split the row in three equal cells. */
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions:has(> #finalWinnerRematch) { grid-template-columns:repeat(3,minmax(0,1fr)); }
/* r88 S1: Season Results' review route sets every exit row to flex!important, which squeezed REMATCH to 18px on phones and
   tablets. Below 1280 the three equal cells win again; 1280+ keeps its approved flex row. */
@media (max-width:1279px) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions:has(> #finalWinnerRematch) { display:grid!important; }
}
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions > #finalWinnerRematch {
 display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;flex:.78 1 0;line-height:1.05;white-space:nowrap;
}
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions > #finalWinnerRematch .finalWinnerRematchSub {
 display:block;font-size:max(9px,.74em);letter-spacing:.1em;color:#f2d68c;opacity:.9;
}
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions > #finalWinnerRematch[aria-busy="true"] { cursor:progress; }
/* r87 polish: desktop exits are three equal cells (they were 1 / .78 / 1.12 of the row, and BACK TO SHOWDOWN HOME ran past its
   gold edge at 1366x768 and 1920x1080). A label too long for its cell breaks onto two balanced lines, as REMATCH does. */
@media (min-width:1200px) and (min-height:600px),
       (min-width:901px) {
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions > button {
  flex:1 1 0;min-width:0;padding:0 10px;white-space:normal;text-wrap:balance;overflow-wrap:normal;word-break:normal;line-height:1.1;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions > #finalWinnerRematch { flex:1 1 0;white-space:nowrap; }
}
/* HO-068 board room (Team V's handcrafted V2 room, Nik's pick): Season Results and Final Winner stand in the board room.
   visual-assets/v10_1/plates-hc/ENV_BOARD_*: the 1X plate at every level, the 2X plate at High and up (html[data-assets]
   2-4), the phone plate, and its 590 px copy at the smallest download size (html[data-assets="0"]). The managers stand
   behind the counter (desktop men cut line 641 of 864, phone 1098 of 2096); the plates-v2 pictures stay as rollback. */
@media (min-width:901px) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__plate {
  background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}");
 }
 html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__plate {
  background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}") 1x,url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-title-block::before { content:none; }
 /* HO-068 (Nik: boxes touching faces). On this plate Daniel's face ends at 29.3% of its width and Nik's starts at 67.06%
    and ends 32.6% down (beard included). The plate is 100vw wide here, so the scoring card is never wider than the room
    between the two faces less one layout gap each side; it stays centred and simply wraps a line where it must. */
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage {
  --sr-g:clamp(8px,1.3svh,14px); --sr-clear:calc(34.12vw - var(--sr-g) * 2);
 }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .scoring-panel { width:min(44.47%,var(--sr-clear)); }
}
/* r91 sharp rooms (R4): windows wider than 1536 or taller than 864 draw the 1920px cut, at 1.25x so every crop stays */
@media (min-width:1537px), (min-width:901px) and (min-height:865px){
  #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__plate{background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x)}
  html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__plate{background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x,url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x)}
}
/* HO-068: on windows wider than 16:9 the plate starts at the top of the window, so the nav bar covered the top of both
   men's hair. The plate is lowered just enough for the hair to clear the bar; the panelling it gives up at the bottom is
   below the fold. 2.3.0 strict pass (B2): Daniel's top curls start 5.67% down the plate (not 5.8%) and the clear gap is
   10px (Nik's 7px face halo plus rounding), so the bar no longer meets his hair at 1366x768, 1536x864 or 1600x900. */
@media (min-width:1200px) and (min-height:600px) and (min-aspect-ratio:16/9) and (orientation:landscape) {
 html #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage { --sr-ptop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - 3.1894vw)); }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .sd-stage__registered { top:var(--sr-ptop)!important; }
}
/* HO-068: ultrawide windows (3440x1080) draw the room across the whole width, so the two entry cards (72.66% of the
   centred 16:9 column) reached Nik's beard. They keep to the room between the faces, like the scoring card. */
@media (min-width:1200px) and (min-height:600px) and (min-aspect-ratio:14/5) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .seasonEntryGrid:not(.hidden) { width:min(72.66%,var(--sr-clear)); }
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage .season-review-panel:not(.hidden) { width:min(56%,var(--sr-clear)); }
}
/* HO-068: no slogans in the board room: the "TWO MANAGERS · ONE LEGACY" line under the Season Results and Final Winner
   titles keeps its place (nothing moves) but is not shown. */
#app #seasonEntry :is(.season-tagline,.finalWinnerTagline) { visibility:hidden !important; }
/* r91 art (face check row A1): the two warm ovals over the managers (.finalWinnerManagerSpotlight, Team V's
   final-winner.css) were lights for the old cut-out figures. In the board room both men are part of one painted picture
   that the wall lamp already lights, so an oval laid over it can only haze their faces (2.0% and 3.2% of the face pixels
   moved, the same oval on winner and loser). Phones and tablets already left it out; now every size does. */
#app #seasonEntry .finalWinnerManagerSpotlight { display:none; }
/* Art ledger S10-D1 (r91): the champion's cup had a 22 px gold shadow all round it that no lamp in the board room makes.
   It keeps only its dark contact shadow. */
#app #seasonEntry .winnerTrophyPicture img { filter:drop-shadow(0 18px 24px rgb(0 0 0 / .66)); }
/* Art ledger S10-D1, second half (r91, the lead's call 2026-11-13): the blurred gold disc behind the cup
   (.winnerTrophyGlow) is a light of the reveal, not of the room, so it is there for the reveal only. Team V's drum beat
   (fwAnticipate, 0 to 400 ms) and settle shine (fwSettled, 120 ms from 1080 ms) play on it untouched, with their own
   timing (M7). Between the two the disc holds at full, as it always did; the reveal is known by the winner's name
   carrying its wipe class, which only the ceremony sets, in the same task as the drum. After the shine the disc eases
   from the shine's own .75 to nothing in 700 ms and stays out: no cut on, no cut off, and no glow left at rest. A
   screen that opens without the ceremony (not finished, or reduced motion) never shows the disc. A transition cannot
   do the hold: Chromium starts none on a property a CSS animation has just let go of (measured: 0 from 400 ms). */
#app #seasonEntry .winnerTrophyGlow { opacity:0; }
#app #seasonEntry #stage-root:has(#outcomeHeadline.sd-title-wipe):not(.fwSettled) .winnerTrophyGlow { opacity:1; }
#app #seasonEntry .fwSettled .winnerTrophyGlow { animation:fwShine 120ms ease-in-out 1,cmsWinnerDiscOut 700ms ease-out 120ms 1 forwards; }
@keyframes cmsWinnerDiscOut { from { opacity:.75; } to { opacity:0; } }
@media (prefers-reduced-motion: reduce) { #app #seasonEntry .winnerTrophyGlow { opacity:0 !important; } }
html:is([data-motion-reduced="true"],[data-reduced-motion="true"]) #app #seasonEntry .winnerTrophyGlow { opacity:0 !important; }
/* Nik 2026-11-13 ("Remove the crown"): the small crown above SHOWDOWN CHAMPION goes at every size, as the crown and
   small line above every other title did (#1405; that change missed this one because it sits in the stage, not the
   title block). SHOWDOWN CHAMPION, the winner's name and the cup still name the champion. */
#app #seasonEntry .finalWinnerCrown { display:none; }
/* Final Winner, desktop picture range: the board room, fitted to the window height as the old plate was (--fw-k is one
   plate pixel). The champion trophy stands on the counter's lip (plate y 641) between the two managers, its foot on the
   lip (or on the honours plaque when a short window raises the plaque above it). Beside a plate narrower than the window
   the side bands take the room's own dark wood colour: no darkened copy of the picture, no shading. */
@media (min-width:901px) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  background-color:#1d1a16;
  background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}");
  background-size:auto 100svh; background-position:50% calc(0px - var(--sd-nav-top-h,52px)); background-repeat:no-repeat;
  /* HO-068 (Nik: nothing may touch a face): drawn from the window's top edge, the room put Daniel's hair under the top bar
     (1280x720) or touching it (1440x900; heads from 5.67% of the plate, Daniel's top curls). The room and every slot placed
     on it move down just enough for the hair to clear the bar by 10px (2.3.0 strict pass B2: 6px was under the 7px halo); the strip above stays behind the bar and main scrolls the rest. */
  --fw-drop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - 100svh * .0567));
  --fw-top:calc(var(--sd-nav-top-h,52px) + 14px - var(--fw-drop));
  background-position:50% calc(var(--fw-drop) - var(--sd-nav-top-h,52px));
 }
 html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}") 1x,url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x);
 }
 #app #seasonEntry .v10FinalStage .finalWinnerTitleBlock::before { content:none; }
 #app #seasonEntry .v10FinalStage {
  --fw-cup-b:min(calc(641 * var(--fw-k) - var(--fw-top)),var(--fw-rt));
  --fw-cup-h:min(calc(300 * var(--fw-k)),calc(var(--fw-cup-b) - 350 * var(--fw-k) + var(--fw-top)));
 }
 #app #seasonEntry .v10FinalStage .winnerTrophySlot {
  top:calc(var(--fw-cup-b) - var(--fw-cup-h) * 744 / 768); height:var(--fw-cup-h); width:calc(var(--fw-cup-h) * 2 / 3);
 }
 #app #seasonEntry.v10FinalMode .v10FinalStage .winnerTrophySlot .winnerTrophyPicture { position:absolute; inset:0; width:100%; height:100%; scale:none; }
 #app #seasonEntry.v10FinalMode .v10FinalStage .winnerTrophySlot .winnerTrophyPicture img { width:100%; height:100%; object-fit:contain; object-position:50% 100%; }
}
/* r91 sharp rooms (R4): windows wider than 1536 or taller than 864 draw the 1920px cut, at 1.25x so every crop stays */
@media (min-width:1537px), (min-width:901px) and (min-height:865px){
  #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)){background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x)}
  html:is([data-assets="2"],[data-assets="3"],[data-assets="4"]) #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)){background-image:image-set(url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp")}") 1.25x,url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp")}") 2x)}
}
/* r100 H3 F1: a window wider than the room (16:9; 1920x866, 2560x1080) is covered edge to edge, with no flat side bands: the
   room is drawn the window's width (one plate pixel = 100vw / 1536), its top where the hair clears the top bar by 10px, so the
   extra height is cut from the counter at the bottom. Every slot is placed in plate pixels, so it moves with the room; the
   plaque and the buttons ride up to stay on screen as on any short window. At 16:9 and narrower nothing changes. */
@media (min-width:901px) and (min-height:501px) and (min-aspect-ratio:16/9) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  --fw-k:max(calc(100svh / 864),min(calc(100vw / 1536),calc(100svh / 864 * 1.4)));
  --fw-drop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - 49 * var(--fw-k)));
  background-size:auto calc(864 * var(--fw-k));
 }
}
/* r91 old-art: upright windows wider than 900 keep this desktop layout; the room is drawn the window's width (one plate
   pixel = 100vw / 1536) instead of its height, so both men stay whole, and the wood colour carries on below. */
@media (min-width:901px) and (orientation:portrait) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) {
  --fw-k:calc(100vw / 1536); --fw-drop:max(0px,calc(var(--sd-nav-top-h,52px) + 10px - 56.25vw * .0567)); background-size:100vw auto;
 }
}
/* Final Winner, upright phones and tablets: the board phone plate is drawn from the top at the screen's width or height
   (whichever covers), and the champion trophy stands on the counter's brass lip (plate y 1098 of 2096), centred between
   the two score columns, under the winner line. Where a short phone leaves little room above the lip, the plate is drawn
   a little taller (the managers' faces stay above the winner line) so the cup keeps at least 76px. */
@media (max-width:760px) and (orientation:portrait),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root {
  --fw-win:304px;
  --fw-ph:max(100svh,calc(100vw * 2096 / 1179),calc((var(--fw-win) + 80px) / .5239));
  --fw-lip:calc(var(--fw-ph) * .5239);
  --fw-cup:min(150px,calc(var(--fw-lip) - var(--fw-win) - 4px));
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img {
  position:absolute; top:0; left:50%; translate:-50% 0; width:auto; height:var(--fw-ph); max-width:none; object-fit:fill;
 }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot {
  top:calc(var(--fw-lip) - var(--fw-cup) * 744 / 768); bottom:auto; height:var(--fw-cup); width:calc(var(--fw-cup) * 2 / 3);
  left:50%; transform:translateX(-50%); translate:none; scale:none; container-type:normal;
 }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture { position:absolute; inset:0; top:0; width:100%; height:100%; max-height:none; scale:none; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture img { width:100%; height:100%; object-fit:contain; object-position:50% 100%; }
}
/* short phones (iPhone SE 375x667, 393x660, 360x640): the plate is drawn tall enough to put the lip just above the
   summary panel's top (the screen height less 290px), so the cup has the room between the winner line and the panel */
@media (max-width:760px) and (max-height:720px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root { --fw-win:300px; --fw-ph:max(100svh,calc(100vw * 2096 / 1179),calc((100svh - 290px) / .5239)); }
}
/* upright tablets: the plate rises 28px so its lip stands just above the summary panel */
@media (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root { --fw-win:604px; --fw-ph:max(100svh,calc(100vw * 2096 / 1179)); --fw-lip:calc(var(--fw-ph) * .5239 - 28px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { top:-28px; }
}
@media (max-width:699px) and (orientation:portrait), (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait),
       (min-width:700px) and (max-width:900px) and (min-height:960px) and (orientation:portrait) {
 /* the board plate's ceiling band (0-20%) is plain wood; it rises so the managers' heads sit at the top of the hero band,
    above the title, as on the old plate, with the counter behind the tabs */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout {
  --sr-hc-w:max(100vw,calc(100svh * 1179 / 2096));
  background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PHONE_HC_V3.webp")}");
  background-position:50% calc(14px - var(--sr-hc-w) * 2096 / 1179 * .2);
 }
 html[data-assets="0"] #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout { background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PHONE_HC_V3_590W.webp")}"); }
}
/* r91 old-art follow-up (765x900): on upright windows 700-900 wide and under 960 tall Team V keeps its 430px phone column,
   centred, but the board room was drawn the window's width behind it, so Daniel was cut at the column's edge and the
   title stood on his chin. The room is drawn the column's width there, raised the same way. */
@media (min-width:700px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout { --sr-hc-w:430px; background-size:var(--sr-hc-w) auto; }
}
/* r91 old art: Final Winner on windows Team V gives neither its phone nor its desktop picture (small landscape windows
   761-900 wide and over 500 tall, and 900px-wide windows held upright under 960 tall) stood on a blank backdrop. The board
   room is drawn behind it at the window's height from the top, as on desktop; the men stand either side of the column. */
@media (min-width:761px) and (max-width:900px) and (min-height:501px) and (orientation:landscape),
       (min-width:900px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) { background:#1d1a16 url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}") 50% 0 / auto 100svh no-repeat; }
 #app #seasonEntry.v10FinalMode #stage-root, #app #seasonEntry .v10FinalStage { background:none; }
 #app #seasonEntry .v10FinalStage :is(.sd-stage__layer--plate,.sd-stage__layer--cutout,.sd-stage__layer--light,.finalWinnerRim,.finalWinnerManagerShade,.finalWinnerManagerSpotlight) { display:none; }
}
@media (min-width:900px) and (max-width:900px) and (max-height:959px) and (orientation:portrait) {
 #app main:has(> #seasonEntry.seasonScreenV10.v10FinalMode:not(.hidden)) { background-size:100% auto; }
}
/* r91 old art: small landscape windows (to 900 wide, over 500 tall, a desktop window dragged narrow) keep Team V's phone
   layout; it stands in the wide board room from its top (both men, heads to chins, above the title) instead of the
   retired stadium and the two cut-outs. */
@media (max-width:900px) and (min-height:501px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-layout { background:#1d1a16 url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp")}") 50% 0 / 100% auto no-repeat; }
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage :is(img.season-phone-bg,.season-phone-hero) { display:none!important; }
 /* Team V's title stands at 40.5% of the screen and the tab row at 44%, which only leaves it room on tall phone screens;
    here it sat across the tab row. Its foot now stands one 8px gap above the tabs. */
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .season-phone-title { top:auto; bottom:calc(56% + 8px); }
}
/* HO-068 (Nik 2026-11-09): on upright phones the result (SHOWDOWN CLOSED, the winner and both scores) sat on both men's chins
   and chests. It now stands on the counter face under the brass lip, as on sideways phones, and the plate rises so the
   heads sit one gap under the title: the lip is placed from the title's foot (--fw-tb) plus the head-to-lip height of the
   plate (32.59% of it), the cup stands on the lip between the two men below their chins, and the summary panel starts one
   gap under the result. Where the screen is too short for the panel it runs on below and main scrolls (nothing is hidden). */
@media (max-width:760px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root {
  --fw-tb:102px; --fw-gap:12px; --fw-copy:80px;
  /* tall enough that the raised plate still reaches the foot of the screen (head to foot is 80.2% of the plate) */
  --fw-ph:max(100svh,calc(100vw * 2096 / 1179),calc((100svh - var(--fw-tb) - 10px) / .802));
  --fw-lip:calc(var(--fw-tb) + 10px + var(--fw-ph) * .3259);
  --fw-cup:min(150px,calc(var(--fw-ph) * .155));
  --fw-panel:calc(var(--fw-lip) + var(--fw-gap) * 2 + var(--fw-copy));
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { top:calc(var(--fw-lip) - var(--fw-ph) * .5239); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { top:calc(var(--fw-lip) + var(--fw-gap)); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel { top:var(--fw-panel); bottom:auto; height:max(192px,calc(100svh - 86px - var(--fw-panel))); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerActionsSlot { top:calc(var(--fw-panel) + max(192px,calc(100svh - 86px - var(--fw-panel))) + 20px); bottom:auto; }
 /* the screen grows to the foot of the exits (54px row and a 12px margin), so on short phones REVIEW SEASON, REMATCH and BACK
    are reached by scrolling main (the stage clips at its own height); the same sums as on #stage-root above */
 #app #seasonEntry.seasonScreenV10.v10FinalMode {
  --fw-tb:102px; --fw-gap:12px; --fw-copy:80px;
  --fw-ph:max(100svh,calc(100vw * 2096 / 1179),calc((100svh - var(--fw-tb) - 10px) / .802));
  --fw-lip:calc(var(--fw-tb) + 10px + var(--fw-ph) * .3259);
  --fw-panel:calc(var(--fw-lip) + var(--fw-gap) * 2 + var(--fw-copy));
  height:max(100svh,calc(var(--fw-panel) + 192px + 20px + 54px + 12px));
 }
 #app #seasonEntry.v10FinalMode #stage-root.v10FinalStage { max-height:none; }
}
/* 2.3.0 strict pass (C4): on upright tablets (760px layout, 700-900px wide and 960px+ tall) the result keeps the tablet type
   (44px outcome, 54px totals), about 130px tall, so the 80px phone room let both totals run into the honours panel. There
   the room under the lip is the copy's real height and the panel starts one gap under it. */
@media (min-width:700px) and (max-width:760px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root { --fw-copy:134px; }
 #app #seasonEntry.seasonScreenV10.v10FinalMode { --fw-copy:134px; }
}
@media (max-width:760px) and (max-height:720px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root { --fw-tb:82px; }
 #app #seasonEntry.seasonScreenV10.v10FinalMode { --fw-tb:82px; }
}
/* Sideways phones: the board plate fills the left half (cover, 50% 30%). The cup stands on the counter lip (1098/2096)
   between the two managers, and the result (SHOWDOWN CLOSED, the winner and both scores) moves down onto the counter
   face under the lip, so the cup and the words never cross. */
@media (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root {
  --fw-h:calc(100svh - var(--sd-nav-top-h,52px)); --fw-p:.35;
  --fw-ph:max(50vw * 2096 / 1179,var(--fw-h));
  /* the lip never comes lower than the result's own height (about 98px) above the stage foot, so SHOWDOWN CLOSED, the winner
     and both scores always show: on a very wide, short window (1199x340, 1000x400) the plate rises further instead */
  --fw-lip:min(calc((var(--fw-h) - var(--fw-ph)) * var(--fw-p) + var(--fw-ph) * .5239),calc(var(--fw-h) - 102px));
  --fw-cup:min(72px,calc(var(--fw-lip) * .26));
 }
 /* 411-500px tall: the top bar shows, so the plate box is shorter; it rises a little more so the result fits on the counter.
    The plate is placed from the lip, so the painted lip and the cup's foot always meet. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img { object-position:50% calc(var(--fw-lip) - var(--fw-ph) * .5239); }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot {
  top:calc(var(--fw-lip) - var(--fw-cup) * 744 / 768); bottom:auto; height:var(--fw-cup); width:calc(var(--fw-cup) * 2 / 3); aspect-ratio:auto;
  left:25%; transform:translateX(-50%); translate:none; scale:none;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { top:calc(var(--fw-lip) + 4px); }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture { position:absolute; inset:0; width:100%; height:100%; max-height:none; scale:none; }
 #app #seasonEntry.v10FinalMode #stage-root .winnerTrophySlot .winnerTrophyPicture img { width:100%; height:100%; object-fit:contain; object-position:50% 100%; }
}
@media (min-width:640px) and (max-width:880px) and (min-height:340px) and (max-height:410px) and (orientation:landscape) {
 /* no top bar here: the plate box is the full height */
 #app #seasonEntry.v10FinalMode #stage-root { --fw-h:100svh; --fw-p:.3; }
}
/* HO-068 (Nik 2026-11-09): sideways, the two-line eyebrow and the wordmark ran over both men's hair. The title takes one line
   for the eyebrow and a 24px wordmark, the heads stand one gap under it (the lip is placed from the title's foot plus the
   plate's head-to-lip height, 32.59% of it), and the result keeps its place on the counter under the lip in a slightly
   smaller size. Where a wide phone's half is too wide for that (the plate would put the heads under the title), the plate
   is drawn a little narrower than the half and the side bands take the room's own dark wood colour. */
@media (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root {
  --fw-tb:46px; --fw-copy:80px;
  --fw-ph:min(max(50vw * 2096 / 1179,var(--fw-h)),calc((var(--fw-h) - var(--fw-copy) - 8px - var(--fw-tb) - 8px) / .3259));
  --fw-lip:min(calc(var(--fw-tb) + 8px + var(--fw-ph) * .3259),calc(var(--fw-h) - var(--fw-copy) - 8px));
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground { background-color:#1d1a16; overflow:hidden; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerPhoneBackground img {
  position:absolute; top:calc(var(--fw-lip) - var(--fw-ph) * .5239); left:50%; translate:-50% 0; height:var(--fw-ph); width:auto; max-width:none; object-fit:fill; object-position:50% 0;
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock { top:6px; width:min(44%,360px); row-gap:2px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock .finalWinnerEyebrow { white-space:nowrap; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock .finalWinnerWordmark { width:auto; height:24px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerTitleBlock .finalWinnerWordmark .hc-live-title { --hcl-h:24px; width:calc(24px * 5.854); height:24px; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot { top:calc(var(--fw-lip) + 4px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot .finalWinnerOutcome { font-size:20px; line-height:1.05; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerHeroCopySlot .finalWinnerTotals strong { font-size:26px; line-height:1; }
}
/* r91 L3 (1180x820, 1280x650, 1366x768): below 1500px the title picture is as wide as the gap between the two managers
   (they stand at 29.5% and 66.5% of the room), so its last letter stood on Nik's hair. It is centred between the faces
   (48% of the room) and narrowed to fit the gap; 1500px and wider keep the approved size. */
@media (min-width:901px) and (max-width:1499px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10:not(.v10FinalMode) .v10SeasonStage #screen-title { left:29.8%; width:36.4%; }
}
@media (max-width:900px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene { background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PHONE_HC_V3.webp")}"); }
 html[data-assets="0"] #app #seasonEntry.seasonScreenV10 .v10SeasonStage .v10SeasonPhoneScene { background-image:url("${assetUrl(BASE+"plates-hc/ENV_BOARD_PHONE_HC_V3_590W.webp")}"); }
}
/* Bug hunt F1 (r91): a real Showdown shows each manager's Special Player chip under his name, one more row in the result.
   The room kept for the result (--fw-copy) did not count that row, so on upright phones and tablets both totals slid under
   the summary panel (6 to 13 px under the SUMMARY / HONOURS tabs on phones, 10 px into the panel on tablets), and on
   sideways phones the chips fell off the foot of the screen (or, under 761 px wide, lay across each other). Where a chip
   is shown the room grows by the chip row, so the panel (upright) or the counter lip (sideways) moves with it and one
   gap stays between the totals and whatever comes next. Nothing moves when no chip is shown (a Showdown from before r86). */
@media (max-width:760px) and (orientation:portrait) {
 /* 116px: 80 and the chip row. At 12px the chip is 21px tall, or 33px when a long name ("Oxlade-Chamberlain") takes two lines. */
 #app #seasonEntry.v10FinalMode #stage-root:has(.fwSpecialPlayer),
 #app #seasonEntry.seasonScreenV10.v10FinalMode:has(.fwSpecialPlayer) { --fw-copy:116px; }
 /* The chip row is two lines tall for both managers, so one long name never drops one manager's name below the other's. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer { display:flex; align-items:center; justify-content:center; min-height:37px; }
}
@media (min-width:700px) and (max-width:760px) and (min-height:960px) and (orientation:portrait) {
 #app #seasonEntry.v10FinalMode #stage-root:has(.fwSpecialPlayer),
 #app #seasonEntry.seasonScreenV10.v10FinalMode:has(.fwSpecialPlayer) { --fw-copy:159px; }
 /* Tablets show the full chip on one line for both managers: no second line to keep room for. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer { min-height:0; }
}
/* r92-04 (Nik 2026-11-13: every r92 row into 2.4.0): a desktop window wider than 1199px and under 501px tall uses this same
   sideways layout (it used to keep the desktop plaque, which lay over both Special Player chips and ran the button words out of
   their boxes). So a very wide, short window does not spread the two halves across the whole screen, the screen keeps the
   width of a 1280px window, centred, with the screen's own dark side fill either side. */
@media (min-width:1300px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 #app #seasonEntry.v10FinalMode #stage-root.v10FinalStage { left:calc(50% - min(50%,640px)); right:auto; width:min(100%,1280px); }
}
/* Sideways phones: the chip is the short one of upright phones ("SP · name" in the tier's colour, the rank stays in its
   title), on its own row between the name and the total, and the result takes a wider column so both chips fit side by
   side. It stands on the counter face under the lip, below both men, so no face is near it. A sideways phone
   is never laid out wider than 880 px (js/onlinePlayerIdentity.js); a wider window at this height (881 to 1199 px) is a
   desktop window dragged short, which uses this same layout, so the chip row goes with it. */
@media (min-width:640px) and (min-height:340px) and (max-height:500px) and (orientation:landscape) {
 /* r91: from 901 px the desktop sheet centres the summary panel with translate:-50%. This layout places the panel by its
    left edge, so in a short desktop window the panel slid half its width to the left, over Nik's face. */
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerResultsPanel { translate:none; }
 /* 110px: the result with its chip row is 104 px tall under 761 px wide and 108 px above (the outcome is set larger there) */
 #app #seasonEntry.v10FinalMode #stage-root:has(.fwSpecialPlayer) { --fw-copy:110px; }
 #app #seasonEntry.v10FinalMode #stage-root:has(.fwSpecialPlayer) .finalWinnerHeroCopySlot { width:min(40%,320px); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer { order:0; justify-self:center; max-width:calc(100% - 8px); margin:2px 0 0; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChip {
  display:inline-flex; align-items:center; gap:.3em; max-width:100%; margin:0; padding:.1em .45em .1em .12em; font-size:12px; line-height:1.25; border-radius:12px;
  background:var(--sp-tier-bg); color:var(--sp-tier-ink);
 }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipRank { display:none; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipTag { grid-row:auto; background:rgba(5,6,8,.78); color:var(--sd-gold-300,#ffd34d); }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipTag::after { content:" ·"; }
 #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipName { color:inherit; }
}
/* r91, the chip at 12px on Final Winner (it was 10px here, with long names cut to "A. Oxlade-Cham..."). At every size the
   chip shows the surname ("Lewandowski", not "R. Lewandowski"; the title keeps the full name) and a name that is still too
   long takes a second line at its hyphen or space. On desktop the chip keeps Team V's two-line card beside the trophy (SP
   and the name, the rank under them) inside the same 112px, so it comes no nearer the trophy than before. */
/* r96 look 3: desktop caption floor (13px at 1024px and up) */
@media (min-width:1024px){#app .v10FinalStage .finalWinnerManager .v10SackedStamp,#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden),#app #seasonEntry.v10FinalMode #stage-root #sharedTerminalClosePanel:not([data-terminal="true"]):not(.hidden) .seasonReviewActions button:not(.hidden),#app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChip{font-size: 13px}}
@media (min-width:1200px) and (min-height:600px), (min-width:1024px){#app #seasonEntry .v10FinalStage .finalWinnerActionsSlot .v10FinalExit .seasonEntryActions button{font-size: 13px}}
@media (min-width:1024px){:root #app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChip{font-size:13px}}
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChip { font-size:12px; line-height:1.2; border-radius:10px; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipFirst { display:none; }
#app #seasonEntry.v10FinalMode #stage-root .finalWinnerManager .fwSpecialPlayer .spChipName { max-width:none; overflow:visible; text-overflow:clip; white-space:normal; }
`;
    parent.appendChild(style);
  }
  function renderSeason(frame,host){
    if(typeof root.ensureSeasonReviewUI==="function")root.ensureSeasonReviewUI();
    let stage=host.querySelector(".v10SeasonStage");
    if(!stage)sfCardRule(root.document);
    if(!stage){stage=skinSeason(host,stageElement("season-results"));if(stage){root.ShowdownSeasonResultsBoot(stage);if(typeof root.MutationObserver==="function"){const watch=new root.MutationObserver(()=>{if(stage.dataset.ownerSet)watch.disconnect();else sfOwnerTab(stage);});stage.querySelectorAll("#daniel-entry-panel,#nik-entry-panel").forEach(card=>watch.observe(card,{attributes:true,attributeFilter:["class"]}));}}}
    if(!stage)return;
    sfOwnerTab(stage);
    sfSeasonChips(stage,frame.specialPlayers);
    sfGoldenCourse(stage,frame.goldenCourse);
    renderFinal(host,frame.final,frame.rematch);
  }
  // r86: each entry card's manager header shows that manager's Special Player under the name (none before r86). Only the chip
  // slot is added or replaced; the header's own name and club nodes stay as they are.
  function sfSeasonChips(stage,sp){
    const api=root.CareerModeSpecialPlayerChip;
    for(const [manager,id] of [["daniel","daniel-entry-panel"],["nik","nik-entry-panel"]]){
      const header=stage.querySelector?.("#"+id+" .seasonManagerHeader");if(!header)continue;
      header.querySelectorAll(".seasonSpecialPlayer").forEach(node=>node.remove());
      const chip=api&&sp&&sp[manager]?api.element(root.document,sp[manager]):null;if(!chip)continue;
      const slot=root.document.createElement("span");slot.className="seasonSpecialPlayer";slot.appendChild(chip);
      const name=header.querySelector("h3");if(name)name.after(slot);else header.appendChild(slot);
    }
  }
  // r93 part C: on a desktop window the chip is one line under the SEASON RESULTS title, in the title's own (hidden) tagline
  // slot, so the page does not grow; on a phone or a short sideways window it is a line at the foot of each on-course manager's
  // card. Name, club and Special Player stay as they are.
  function sfGoldenCourse(stage,course){
    const doc=root.document,on=m=>Boolean(course?.managers?.includes(m)),label=`15 in every season so far (${course?.through} of ${GOLDEN.seasons})`;
    const make=(tag,cls,parts,aria)=>{const chip=doc.createElement(tag),mark=doc.createElement("span");chip.className=cls;chip.setAttribute("aria-label",aria);mark.className="seasonGoldenCourseMark";mark.setAttribute("aria-hidden","true");chip.appendChild(mark);
      for(const [t,text] of parts){const n=doc.createElement(t);n.textContent=text;chip.appendChild(n);}return chip;};
    stage.querySelectorAll?.(".seasonGoldenCourseLine").forEach(node=>node.remove());
    for(const [manager,id] of [["daniel","daniel-entry-panel"],["nik","nik-entry-panel"]]){
      const card=stage.querySelector?.("#"+id);if(!card)continue;
      card.querySelectorAll(".seasonGoldenCourse").forEach(node=>node.remove());
      const header=card.querySelector(".seasonManagerHeader");if(!header||!on(manager))continue;
      sfGoldenCourseRule(doc);
      header.after(make("p","seasonGoldenCourse",[["b","ON COURSE FOR GOLDEN"],["span","15 every season"]],`${manager==="daniel"?"Daniel":"Nik"} is on course for a Golden Showdown: ${label}`));
    }
    const slot=stage.querySelector?.(".season-tagline");
    if(slot&&course?.managers?.length){
      const names=course.managers.map(m=>m==="daniel"?"DANIEL":"NIK").join(" · ");
      sfGoldenCourseRule(doc);
      slot.appendChild(make("span","seasonGoldenCourseLine",[["b","ON COURSE FOR GOLDEN"],["i",names],["span","15 every season"]],`${names==="DANIEL · NIK"?"Daniel and Nik are":names==="DANIEL"?"Daniel is":"Nik is"} on course for a Golden Showdown: ${label}`));
    }
    // r93 hunt C1: on the review and BOTH MANAGERS CONFIRMED view the panel stands over the title (desktop) and the entry cards are
    // hidden (phones), so the line moves into the panel's own status bar, between FINAL CHECK and the season, where it is never
    // covered. The panel is built once (js/seasonEngine.js) and only its words change, so the line stays until the next render.
    const status=(stage.querySelector?.("#seasonReviewPanel")||doc?.getElementById?.("seasonReviewPanel"))?.querySelector?.(".seasonReviewStatus");
    status?.querySelectorAll(".seasonGoldenCourseReview").forEach(node=>node.remove());
    if(status&&course?.managers?.length){
      const names=course.managers.map(m=>m==="daniel"?"DANIEL":"NIK").join(" · ");
      sfGoldenCourseRule(doc);
      status.insertBefore(make("span","seasonGoldenCourseReview",[["b","ON COURSE FOR GOLDEN"],["i",names]],`${names==="DANIEL · NIK"?"Daniel and Nik are":names==="DANIEL"?"Daniel is":"Nik is"} on course for a Golden Showdown: ${label}`),status.lastElementChild);
    }
  }
  function sfGoldenCourseRule(doc){
    if(!doc?.head||doc.getElementById?.("v10GoldenCourseRule"))return;
    const style=doc.createElement("style");style.id="v10GoldenCourseRule";
    style.textContent=`
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.seasonGoldenCourse,.seasonGoldenCourseLine) { display:flex; align-items:center; gap:8px; box-sizing:border-box; padding:4px 12px 4px 8px; border:1px solid rgba(240,202,112,.78); border-radius:999px; background:linear-gradient(180deg,rgba(64,46,12,.94),rgba(30,22,6,.94)); color:#e9cf86; font:600 13px/1.15 var(--sd-font-condensed,sans-serif); letter-spacing:.04em; white-space:nowrap; text-shadow:none; }
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage :is(.seasonGoldenCourse,.seasonGoldenCourseLine) b { font-weight:800; letter-spacing:.07em; color:#ffe7a3; }
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourseLine i { font-style:normal; font-weight:800; letter-spacing:.07em; color:#fff3cf; }
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourseMark { flex:0 0 auto; width:10px; height:10px; border-radius:50%; background:radial-gradient(circle at 35% 35%,#fff4c6,#e2b448 55%,#8a6418); box-shadow:0 0 0 1px rgba(255,231,163,.5); }
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourse { grid-column:1 / -1; width:max-content; max-width:100%; margin:0 0 8px; }
#app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourseLine { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); visibility:visible !important; }
@media (min-width:901px) {
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourse { display:none; }
}
@media (max-width:900px) {
 #app #seasonEntry:not(.v10FinalMode) .v10SeasonStage .seasonGoldenCourseLine { display:none; }
}
#app #seasonEntry.v10FinalMode :is(.seasonGoldenCourse,.seasonGoldenCourseLine,.seasonGoldenCourseReview) { display:none; }
#app #seasonEntry:not(.v10FinalMode) .seasonReviewStatus .seasonGoldenCourseReview { display:inline-flex; align-items:center; gap:6px; margin:0 auto; padding:2px 10px 2px 6px; border:1px solid rgba(240,202,112,.78); border-radius:999px; background:linear-gradient(180deg,rgba(64,46,12,.94),rgba(30,22,6,.94)); font-size:12px; line-height:16px; white-space:nowrap; color:#ffe7a3; }
#app #seasonEntry:not(.v10FinalMode) .seasonReviewStatus .seasonGoldenCourseReview b { font-weight:800; letter-spacing:.07em; color:#ffe7a3; }
#app #seasonEntry:not(.v10FinalMode) .seasonReviewStatus .seasonGoldenCourseReview i { font-style:normal; font-weight:800; letter-spacing:.07em; color:#fff3cf; }
#app #seasonEntry:not(.v10FinalMode) .seasonReviewStatus .seasonGoldenCourseMark { flex:0 0 auto; width:8px; height:8px; border-radius:50%; background:radial-gradient(circle at 35% 35%,#fff4c6,#e2b448 55%,#8a6418); }
/* while the review panel is up, its status bar carries the line: the title line and the card chips step aside */
#app #seasonEntry:has(#seasonReviewPanel:not(.hidden)) :is(.seasonGoldenCourse,.seasonGoldenCourseLine) { display:none; }

/* r96 look 3: desktop caption floor (13px at 1024px and up) */
@media (min-width:1024px){#app #seasonEntry:not(.v10FinalMode) .seasonReviewStatus .seasonGoldenCourseReview{font-size: 13px}}

`;
    doc.head.appendChild(style);
  }
  // HO-068: the Standings phone art is the tunnel room. The tall plate for upright screens, the wide plate sideways, 590W on
  // Light or Save-Data; the two cut-outs lose their sources (the plate carries both men), so nothing extra is downloaded.
  function sgRooms(stage){
    const doc=root.document,lean=doc?.documentElement?.dataset?.assets==="0",hc=BASE+"plates-hc/";
    const sources=stage?.querySelectorAll?.(".sdg-phoneBg source")||[];
    if(sources[0]){sources[0].setAttribute("media","(max-width: 900px) and (orientation: portrait)");sources[0].setAttribute("srcset",hc+"ENV_TUNNEL_PHONE_HC_V3"+(lean?"_590W":"")+".webp");}
    if(sources[1])sources[1].setAttribute("srcset",hc+"ENV_TUNNEL_PLATE_HC_V3_1X.webp");
    stage?.querySelectorAll?.(".sdg-phoneHero source").forEach(source=>source.remove());
    return stage;
  }
  function renderStandings(frame,host){
    sfStandingsRule(root.document);
    const selected=host.querySelector('#sdgViewCareer')?.getAttribute("aria-selected")==="true"?"CAREER":"SHOWDOWN";
    host.firstElementChild?.v10StageHandle?.destroy();host.replaceChildren(sgRooms(stageElement("standings")));host.classList.add("standingsScreenV10");
    root.STANDINGS_ROOT=host.firstElementChild;root.STANDINGS_QS="frame="+selected;root.STANDINGS_FIXTURES={strings:strings.standings,frames:frame};root.ShowdownStandingsBoot();
  }
  // Register the new optional route lazily. Startup files and existing gameplay gates do not change.
  function installStandingsRoute(){
    try{if(typeof screens!=="undefined"&&!screens.includes("standings"))screens.push("standings");}catch(_){}
    const valid=root.isRouteStateValid;
    if(typeof valid==="function"&&!valid.v10Standings){const wrapped=function(id){return id==="standings"||valid.apply(this,arguments);};wrapped.v10Standings=true;wrapped.original=valid;root.isRouteStateValid=wrapped;}
    root.CareerModeV10Screens.setNavRoute("standings",async app=>{let host=root.document.getElementById("standings");if(!host){host=root.document.createElement("section");host.id="standings";host.className="screen hidden";host.setAttribute("aria-label","Standings");root.document.querySelector("#app main").appendChild(host);}return app.navigateTo("standings");});
  }
  // r76: BACK TO SHOWDOWN HOME on the Showdown Champion screen is the shared smart back of #seasonEntry, whose legal
  // targets are dashboard then mainMenu. Once a season was entered from the dashboard (after a reload or a CONTINUE CAREER
  // from Home), the history walk found the dashboard first. In final mode the only target is Showdown Home. The other
  // #seasonEntry modes keep their targets; the startup screens.js stays unchanged (startup byte budget).
  function installChampionBack(app=root){
    const legal=app.getLegalBackTargets;
    if(typeof legal!=="function"||legal.v10Champion)return false;
    // r93: the Golden Showdown screen comes before Final Winner in the same final mode, so its back is the same.
    const wrapped=function(id){const list=id==="seasonEntry"?app.document?.getElementById("seasonEntry")?.classList:null;return list&&(list.contains("v10FinalMode")||list.contains("v10GoldenMode"))?["mainMenu"]:legal.apply(this,arguments);};
    wrapped.v10Champion=true;wrapped.original=legal;app.getLegalBackTargets=wrapped;return true;
  }
  // JOB-1038: Terminal Close forgets the session, which clears the live history view. The last converged view of the same
  // rivalry is kept so the closed Final Winner still shows the final season and trophies; finalFrame re-verifies it.
  let retainedHistory=null;
  function sfRetainHistory(history){if(history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.projection)retainedHistory=history;return history;}
  // JOB-1042: the rival can close before this phone's live history converges. Reuse the session-free,
  // completed-only reader per closed rivalry; the partial Final Winner stays visible during the read.
  const closedHistoryReads=new Map(),CLOSED_HISTORY_MAX_ATTEMPTS=6;
  // JOB-1811: previous-season convergence must not suppress the completed read after the rival closes.
  const sfConverged=(history,closed)=>history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"&&history.rivalryId===closed.rivalryId&&history.projection&&closed.terminalWitness&&closedHistoryBound(history.projection,closed.terminalWitness);
  // r101 hunt H4-04: the finished-history read's backoff runs on the page's steady clock (FR8-01's class): a phone clock stepped
  // back never holds Final Winner's trophy read for as long as it went back. The wall clock only without performance.now().
  const sfSteadyNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
  function sfClosedHistory(rivalryId){
    if(!closedHistoryReads.has(rivalryId))closedHistoryReads.set(rivalryId,{history:null,promise:null,retryAt:0,attempts:0,retryTimer:null});
    const entry=closedHistoryReads.get(rivalryId);
    // r86 (red team #7): a failure stored in the game itself stops the retries, and the rest stop after six attempts (about a
    // minute of backoff); the partial Final Winner stays on screen either way.
    if(!entry.history&&!entry.promise&&!entry.stopped&&sfSteadyNow()>=entry.retryAt&&(!entry.attempts||sfDetailsVisible())){
      entry.attempts++;
      entry.promise=Promise.resolve().then(async()=>{
        if(!root.CareerModeSparkCompletedShowdownReader)await root.loadRuntimeScript("career-completed-reader","js/sparkCompletedShowdownReader.js",()=>Boolean(root.CareerModeSparkCompletedShowdownReader));
        const runtime=root.CareerModeProductionFirebaseRuntime,account=state("CareerModeSparkConnectedAccount");
        if(!account?.connected||!runtime)return;
        const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices()),user=services?.auth?.currentUser;
        if(!services?.ok||!user||user.uid!==account.accountId)return;
        const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
        const result=await root.CareerModeSparkCompletedShowdownReader.readCompletedShowdown({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc},user,rivalryId});
        if(result?.status==="completed"&&result.rivalryId===rivalryId&&result.projection)entry.history={authoritative:true,phase:"HISTORY_CONVERGED",rivalryId,projection:result.projection,setupConfirmedAt:Number.isFinite(result.setupConfirmedAt)?result.setupConfirmedAt:null};
        else if(root.CareerModeSparkCompletedShowdownReader.permanentFailure?.(result)===true){entry.stopped=true;entry.permanent=true;}
      }).catch(()=>{}).then(()=>{entry.promise=null;if(!entry.history&&entry.attempts>=CLOSED_HISTORY_MAX_ATTEMPTS)entry.stopped=true;entry.retryAt=sfSteadyNow()+Math.min(30000,1000*2**Math.min(entry.attempts-1,5));wake();});
    }
    return closedHistoryReads.get(rivalryId).history;
  }
  // A failed detail read is retryable. Coalesce reconnect/visible events, respect backoff even
  // when recovery arrives during the read, and keep successful immutable history for this page.
  const sfDetailsVisible=()=>root.document?.visibilityState!=="hidden"&&root.navigator?.onLine!==false&&root.getActiveScreenName?.()==="seasonEntry";
  async function sfRetryClosedHistory(){
    if(!sfDetailsVisible())return;
    const closed=state("CareerModeProductionSharedTerminalClose"),entry=closedHistoryReads.get(closed?.rivalryId);
    if(closed?.phase!=="CLOSED"||!entry)return;
    await entry.promise;
    // Phoenix r100 FR4-01 (Fable FR4): six failed reads in a row (Wi-Fi with no internet: the browser still says online, so all
    // six run) used to stop them for the life of the page, and Final Winner kept "Trophy credits are unavailable" after the
    // connection came back. The cap still ends the automatic retries, but a reconnect or the player coming back to the tab
    // allows one more read each time (attempts stays at the cap, so a failure stops again at once). A failure stored in the
    // game itself (permanent) stays stopped.
    if(entry.stopped&&!entry.history&&!entry.permanent&&!entry.promise&&entry.retryTimer===null){entry.stopped=false;entry.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry.retryAt=0;}
    if(entry.history||entry.stopped||entry.retryTimer!==null||!sfDetailsVisible())return;
    entry.retryTimer=root.setTimeout(()=>{entry.retryTimer=null;if(sfDetailsVisible()&&state("CareerModeProductionSharedTerminalClose")?.rivalryId===closed.rivalryId)wake();},Math.max(0,Math.ceil(entry.retryAt-sfSteadyNow())));
  }
  let sfGazetteHistory=null;
  function seasonSource(){
    const s=sfSnapshot(),live=sfRetainHistory(s.history),closed=s.terminalClose?.phase==="CLOSED"?s.terminalClose:null;
    const history=closed?.terminal===true?(sfConverged(live,closed)?live:sfConverged(retainedHistory,closed)?retainedHistory:sfClosedHistory(closed.rivalryId)):live;
    const final=finalSeasonReview?{status:"unavailable"}:finalFrame(s.finalReconciliation,s.terminalClose,history);
    // r87 Touchline Gazette: the FINAL edition prints from the same verified history this Final Winner was drawn from.
    sfGazetteHistory=final.status==="ready"?history:null;
    const rematch=rematchFrame(final,closed,s.identity);
    // r86 Special Player chip: the live Setup's confirm time, or after close the finished Showdown's own (kept by its read).
    const rid=s.finalReconciliation?.rivalryId||closed?.rivalryId||null,read=closed?closedHistoryReads.get(closed.rivalryId)?.history:null;
    const sp=sfSpecial(chip=>chip.liveFor(rid)||(rid&&read&&Number.isFinite(read.setupConfirmedAt)?chip.forShowdown(rid,read.setupConfirmedAt,{playerOne:read.projection?.managerRecords?.playerOne?.club,playerTwo:read.projection?.managerRecords?.playerTwo?.club}):null));
    if(!sp)return {final,rematch};
    return {final:final.winner?freeze({...final,specialPlayers:sp}):final,specialPlayers:sp,rematch};
  }
  // r93 part C: Season Results also carries the ON COURSE FOR GOLDEN chip, from the live Showdown's verified history only
  // (never a closed Showdown's; the kept one only for the same live Showdown at the same accepted season, below).
  // r93 hunt C1: once a season is saved the history view is cleared as the cursor moves on, so the next season's entry form
  // has no live history. It keeps the last converged history of the same Showdown (sfRetainHistory, this page's memory), but
  // only while the shared progression still counts exactly the seasons it covers: nothing new is told, nothing stale is kept.
  function sfCourseHistory(s){
    const live=s.history;if(live?.authoritative===true&&live.phase==="HISTORY_CONVERGED")return live;
    const kept=retainedHistory,multi=s.multiSeason,rid=String(multi?.rivalryId||"");
    if(!kept||!rid||multi?.authoritative!==true||multi.phase!=="SEASON_READY"||multi.state?.rivalryId!==rid||String(kept.rivalryId||"")!==rid)return null;
    return Number(multi.state.acceptedSeasons)===Number(kept.throughSeason)?kept:null;
  }
  function seasonScreenSource(){
    const source=seasonSource(),s=sfSnapshot(),course=s.terminalClose?.phase==="CLOSED"?null:goldenCourse(sfCourseHistory(s));
    return course?{...source,goldenCourse:course}:source;
  }
  // The pair module notifies only its own subscribers (no window event), so Standings follows pairing
  // and closure through it. It may load after this file, so each screen change retries once until bound.
  let pairBound=false;
  function followPair(){if(pairBound)return;try{const api=root.CareerModePersistentNikDanielPair;if(typeof api?.subscribe==="function"){api.subscribe(()=>wake());pairBound=true;}}catch(_){}}
  function wake(){
    if(scheduled)return;scheduled=true;root.setTimeout(()=>{scheduled=false;const screen=root.getActiveScreenName?.();if(!["seasonEntry","standings"].includes(screen))return;
      const source=screen==="seasonEntry"?seasonScreenSource():standingsFrames(currentRivalry(),currentCareer());
      const next=screen+JSON.stringify(source);if(next===signature)return;signature=next;root.CareerModeV10Screens.invalidate(screen);root.CareerModeV10Screens.show(screen).catch(fail);
    },0);
  }
  // Use the existing active adapter for acknowledged public counters. No provider read is added.
  // Loaded only when Standings opens: these files are not in the offline shell, and a failed load at
  // install would also leave Season Results without its listeners.
  // r93: the career seam too, so the CAREER Golden Showdowns row is there when Standings is the first career screen after a reload.
  async function standingsModules(){
    const load=root.loadRuntimeScript;
    for(const [key,p,api] of [["career-history","js/sharedHistoryConvergence.js","CareerModeSharedHistoryConvergence"],["career-analytics","js/sharedCareerAnalytics.js","CareerModeSharedCareerAnalytics"],["career-terminal","js/sharedTerminalClose.js","CareerModeSharedTerminalClose"],["career-final","js/sharedFinalReconciliation.js","CareerModeSharedFinalReconciliation"],["career-active-adapter","js/sharedActiveShowdownAdapter.js","CareerModeSharedActiveShowdownAdapter"],["visual-identity","js/visualIdentity.js","getClubCrestSvg"],["career-screen-seam","js/careerScreenSeam.js","CareerModeCareerScreenSeam"]])await load(key,p,()=>Boolean(root[api]));
  }
  async function installResults(){
    if(installed)return true;installed=true;
    root.SEASON_RESULTS_APP=true;root.FINAL_WINNER_APP=true;root.STANDINGS_APP=true;
    const loader=root.CareerModeV10Screens.install();
    loader.register("seasonEntry",{auto:false,hold:true,css:["season-results/season-results.css","final-winner/final-winner.css","season-results/app.css"],js:[["v10-season-results","season-results/season-results.js",()=>typeof root.ShowdownSeasonResultsBoot==="function"],["v10-final-winner","final-winner/final-winner.js",()=>typeof root.ShowdownFinalWinnerBoot==="function"]],prepare:()=>Promise.all([prepare("season-results"),prepare("final-winner"),sfEnsureChip(),sfEnsureTurning()]),frame:seasonScreenSource,mount:(frame,host)=>sfKeepFocus(()=>renderSeason(frame,host)),unmount:host=>sfKeepFocus(()=>{finalSeasonReview=false;restoreFinal(host);})});
    loader.register("standings",{auto:false,hold:true,css:["standings/standings.css","season-results/app.css"],js:[["v10-standings","standings/standings.js",()=>typeof root.ShowdownStandingsBoot==="function"]],prepare:()=>Promise.all([prepare("standings"),standingsModules(),sfEnsureChip(),sfPrepareKeptStandings()]),frame:()=>standingsFrames(currentRivalry(),currentCareer()),mount:renderStandings,unmount(host){host.firstElementChild?.v10StageHandle?.destroy();host.replaceChildren();}});
    installStandingsRoute();installChampionBack();
    // r87 Touchline Gazette: its own page after Season Results (CONTINUE TO SEASON N+1) and after Final Winner (its exits).
    // Small and loaded here with the screens it follows; its paper, sheet and copy load only when a paper is due.
    // r91: Commentary v3's lines print in the Touchline Gazette ("From the commentary box"), which loads the booth itself;
    // Season Results and Final Winner no longer carry a commentary bar (Nik 2026-11-11 picked the paper).
    Promise.resolve().then(()=>root.loadRuntimeScript("touchline-gazette","js/touchlineGazette.js",()=>Boolean(root.CareerModeTouchlineGazette))).then(()=>root.CareerModeTouchlineGazette?.install?.()).catch(error=>root.console?.warn?.("[Career Mode Showdown] Touchline Gazette unavailable.",error));
    // Warm Season Results' kit, scripts and templates now (show() loads, then returns false while the screen is hidden),
    // so the skin mounts in the same tick the screen opens instead of after the form is already being filled in.
    if(typeof loader.show==="function")Promise.resolve(loader.show("seasonEntry")).catch(fail);
    for(const e of ["career-mode-shared-final-reconciliation-state-change","career-mode-shared-terminal-close-state-change","career-mode-shared-history-convergence-state-change","career-mode-shared-multi-season-state-change","career-mode-online-identity-change","career-mode-active-save-changed","career-mode-showdown-state-change","career-mode-online-career-model-change"])root.addEventListener?.(e,wake);
    root.addEventListener?.("career-mode-shared-history-convergence-state-change",()=>sfRetainHistory(state("CareerModeProductionSharedHistoryConvergence")));
    root.addEventListener?.("online",sfRetryClosedHistory);
    root.document.addEventListener("visibilitychange",sfRetryClosedHistory);
    root.document.addEventListener("career-mode-screen-shown",()=>{signature="";followPair();if(root.getActiveScreenName?.()==="standings")refreshStandingsCareer();sfStandingsShown(root.getActiveScreenName?.());wake();});
    root.addEventListener?.("career-mode-standings-retry",sfRetryStandingsCareer);
    root.addEventListener?.("career-mode-standings-check-again",sfStandingsCheckAgain);
    followPair();
    wake();return true;
  }
  // Phoenix W5: a new Showdown (or the ended one let go on Home) puts this module's Showdown data back to a fresh page's (the reset in js/persistentNikDanielPair.js).
  try{(root.CareerModeShowdownClears||(root.CareerModeShowdownClears={}))["showdown-champion"]=()=>{retainedHistory=null;sfGazetteHistory=null;};}catch(_error){}
  return Object.freeze({keptShowdownView:sfKeptShowdownView,finalFrame,goldenCourse,goldenCourseChips:sfGoldenCourse,goldenScreenMarkup:goldenMarkup,seasonScreenSource,rematchFrame,standingsFrames,skinSeason,reviewFinalSeason,installChampionBack,gazetteHistory:()=>sfGazetteHistory,install:installResults});
});

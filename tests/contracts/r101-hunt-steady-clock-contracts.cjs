'use strict';
// r101 hunts H3-05 and H4-04 (Fable H3/H4, verified at gameplay/r101 832607b0), the FR8-01 class: page-local windows timed on
// the wall clock. A phone clock corrected backwards (or forwards) mid-window changed what the player saw:
//   H3-05 js/productionSharedJourneyEntry.js: the F8 hold ("never take the player off a screen he opened during a resume") and
//         the 3-minute entry close window. A clock stepped back after the resume started made his own tap on Standings look
//         older than the resume, so the landing took him off it.
//   H4-04 js/seasonFinalV10.js: Final Winner's finished-history (trophy) read backed off on the wall clock, so one failed read
//         followed by a clock stepped back M minutes held the next read for M minutes ("Trophy credits are unavailable").
// Both now run on the page's steady clock (performance.now()). Run on the real lines in node:vm, the wall clock stepped back 10 min.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ROOT=path.resolve(__dirname,'../..');
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const STEP_BACK_MS=10*60*1000;
let checks=0;const ok=(id,label)=>{checks+=1;console.log(`ok ${checks} ${id} ${label}`);};
const balanced=(s,start)=>{let d=0;for(let i=start;i<s.length;i+=1){if(s[i]==='{')d+=1;else if(s[i]==='}'){d-=1;if(d===0)return i;}}throw new Error('unbalanced');};
const fn=(src,name)=>{const m=new RegExp(`function ${name}\\([^)]*\\)\\{`).exec(src);assert.ok(m,`${name} exists`);return src.slice(m.index,balanced(src,m.index+m[0].length-1)+1);};
const line=(src,re)=>{const m=re.exec(src);return m?m[0]:'';};

(async()=>{
  // H3-05: Nik's phone resumes (an entry starts), the phone clock is corrected back 10 minutes, he taps STANDINGS.
  {
    const E=read('js/productionSharedJourneyEntry.js');
    const clock={wall:1_900_000_000_000,mono:50_000};
    const entryExpr=/const entry=\{seq:\+\+entrySeq,fromHome:activeScreen\(\)==="mainMenu",startedAt:([^}]+)\};/.exec(E);assert.ok(entryExpr,'the entry stamp');
    const sb={root:{performance:{now:()=>clock.mono},getActiveScreenName:()=>sb.screen},screen:'mainMenu',Date:class extends Date{static now(){return clock.wall;}}};
    vm.createContext(sb);
    vm.runInContext([line(E,/  const jeNow=[^\n]*\n/),line(E,/  const NAV_CONTROLS=[^\n]*\n/),line(E,/  const BROWSE_SCREENS=[^\n]*\n/),line(E,/  const NAV_INPUT_MS=[^\n]*\n/),line(E,/  let entrySeq=0,[^\n]*\n/),
      fn(E,'noteInput'),fn(E,'noteScreen'),fn(E,'playerLeftHome'),fn(E,'activeScreen'),
      `globalThis.start=()=>({seq:++entrySeq,fromHome:activeScreen()==="mainMenu",startedAt:${entryExpr[1]}});`].join('\n'),sb);
    const nav={disabled:false,getAttribute:()=>null};
    const target={closest:sel=>sel.includes('[data-nav-key],.menuTile')?nav:null};
    const entry=sb.start();
    clock.wall-=STEP_BACK_MS;clock.mono+=2000;
    sb.noteInput({target});sb.screen='standings';sb.noteScreen({detail:{screen:'standings'}});
    assert.equal(sb.playerLeftHome(entry),true,'his tap after the resume started still counts: the landing never takes him off Standings');
    // and a screen he opened BEFORE the resume started does not count (the hold is for this resume only)
    clock.mono+=500;const later=sb.start();assert.equal(sb.playerLeftHome(later),false,'a screen opened before this resume started is not held');
    const close=/Date\.now\(\)-enteringAt>ENTRY_CLOSE_WINDOW_MS|jeNow\(\)-enteringAt>ENTRY_CLOSE_WINDOW_MS/.exec(E);assert.ok(close&&close[0].startsWith('jeNow'),'the 3-minute entry close window runs on the steady clock');
    assert.equal((E.match(/enteringAt=Date\.now\(\)/g)||[]).length,0,'every entry window stamp is steady');
  }
  ok('C1','H3-05: a phone clock stepped back mid-resume never takes the player off a screen he opened; the entry window is steady');

  // H4-04: Final Winner's finished-history read fails once, then the phone clock is corrected back 10 minutes.
  {
    const F=read('js/seasonFinalV10.js');
    const clock={wall:1_900_000_000_000,mono:80_000};let reads=0,wakes=0;
    const sb={Date:class extends Date{static now(){return clock.wall;}},closedHistoryReads:new Map(),CLOSED_HISTORY_MAX_ATTEMPTS:6,sfDetailsVisible:()=>true,wake:()=>{wakes+=1;},
      state:()=>({connected:true,accountId:'u1'}),
      root:{performance:{now:()=>clock.mono},CareerModeSparkCompletedShowdownReader:{readCompletedShowdown:async()=>{reads+=1;return {status:'unavailable'};},permanentFailure:()=>false},
        CareerModeProductionFirebaseRuntime:{ensureAccountServices:async()=>({ok:true,auth:{currentUser:{uid:'u1'}},firestore:{},firestoreSdk:{getDoc:async()=>null}})}}};
    vm.createContext(sb);
    vm.runInContext([line(F,/  const sfSteadyNow=[^\n]*\n/),fn(F,'sfClosedHistory'),'globalThis.go=sfClosedHistory;globalThis.entryOf=id=>closedHistoryReads.get(id);'].join('\n'),sb);
    const R='pair_'+'c'.repeat(64);
    sb.go(R);await sb.entryOf(R).promise;assert.equal(reads,1,'the first read ran and failed');
    clock.wall-=STEP_BACK_MS;clock.mono+=1500;
    sb.go(R);await sb.entryOf(R).promise;
    assert.equal(reads,2,'1.5 s later the next read runs, however far the phone clock went back');
  }
  ok('C2','H4-04: Final Winner\'s trophy read retries on its 1 s backoff after a phone clock step back, not minutes later');
  // r101 Fable FC1-01: performance.now() is fractional and setTimeout truncates its delay, so the retry timer could fire up to
  // 1 ms before retryAt; the re-run then found the read not due and armed a 0 ms timer (one wasted wake). Whole milliseconds now.
  {
    const F=read('js/seasonFinalV10.js');
    assert.match(F,/root\.setTimeout\(\(\)=>\{entry\.retryTimer=null;[^\n]*?\},Math\.max\(0,Math\.ceil\(entry\.retryAt-sfSteadyNow\(\)\)\)\);/,'the trophy retry timer waits whole milliseconds, never less than retryAt');
  }
  ok('C3','FC1-01: the trophy retry timer never fires before its retry time');
  console.log(`PASS r101 hunt steady clock contracts: ${checks} checks.`);
})().catch(error=>{console.error(error);process.exit(1);});

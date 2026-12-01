"use strict";
// FIJ: fault-injection journey (r87 2.0.0 hardening). Daniel and Nik play one real 2-season Showdown in two Chromium contexts against
// the Firebase Auth + Firestore emulators with the composed production Rules (the CE2PG / L6 set-up: tests/browser/ce2pg-journey.cjs,
// the emulator switch, the read meter, the roulette and Gazette helpers). At every shared write of season 1, at the season-2
// boundary and at the terminal close, one fault hits one phone:
//   network      the phone taps, its network drops at once (the write in flight), stays offline 5-30 s, then comes back online
//                (going offline BEFORE the tap only shows CONNECTION REQUIRED over the button: the tap never happens)
//   lock         tap, then the page goes hidden and is frozen (a locked phone) for 8-20 s, then shown again
//   evict        tap, page hidden, then reloaded when shown again (iOS evicting a backgrounded page)
//   reload       tap, then an immediate reload (the write may still be in flight)
//   tabkill      tap, then the tab is closed at once and the app is opened again in a new tab (sign-in lives in sessionStorage)
//   twotabs      a second tab of the app opens on that phone (a new tab, signed in again); the write is tapped in one of the two tabs;
//                both tabs must show the same state; the second tab then closes
//   quota        Firestore answers RESOURCE_EXHAUSTED to every read and write of that phone (Listen/Write streams refused) until the
//                app's own pause trips; then the limit lifts and it is the next day: the player opens the app again (reload), or
//                at season-results the page stayed open and the clock jumps 11 minutes so the 10-minute pause ends by itself
//   coldoffline  tap, the tab closes, the phone opens the app again while offline (cold start), then comes back online
//   swap         tap, then that phone is replaced by a fresh browser (empty local and session storage, no tabs): the same
//                manager opens the app, signs in and carries on (a new phone or a wiped one; Phoenix W2's proof)
//   skew         that phone's clock runs 5 minutes fast or slow (the seed picks the sign per point) from before the tap until the
//                point's checks are done (Phoenix W7's proof)
//   double       both phones are hit at the same point by the same fault (the seed picks network, lock, evict, reload, tabkill or
//                coldoffline per point)
//   listener     only the live listener of that phone dies (its Firestore Listen stream is refused) from before the tap until
//                both phones settle; one-off reads and writes still work (Phoenix W8's proof)
//   lostreply    the tap's transaction commit lands in the database but its answer is lost on the way back; the SDK's retry
//                finds its own write (the replay path of every commit guard: an idempotent answer, never a refusal)
//   none         no fault (the baseline for the read counts)
// Write points: setup-confirm (STOP in the R94-02 club draw: the confirm that carries the stop), career-start (I STARTED AT), spin-mark (the roulette's last tap, which writes the
// manager's mark), tw-guess (LOCK MY GUESSES), tw-lock (first LOCK MY SIGNINGS), tw-verdict (the second LOCK MY SIGNINGS, which
// completes the Transfer War), season-results (the completing publish), season-commit (LOCK & CONFIRM SEASON), season-ack
// (CONFIRM SEASON), continue-s2 (CONTINUE TO SEASON 2 + Gazette), spin-mark-s2, the Prime Pack round (prime-mid in season 1,
// prime-guess in season 2, prime-reveal in season 3: see POINTS), terminal-close (season 2's acknowledgement, after
// which both phones close the Showdown by themselves).
// r100 Phoenix W9 points: league-ball (the fault phone's first ball of the League Roulette), chamber-kick (one of the fault
// phone's locked kicks in season 1's Chamber Men, the kick the seed picks), and after the Showdown an epilogue of two more short
// Showdowns of the same pair: home-join (Daniel STARTs a second Showdown from Home, Nik taps JOIN on his Home),
// end-showdown (that Showdown's season 1 is confirmed, then Daniel taps END SHOWDOWN in Settings), sacked (a third Showdown:
// the fault phone confirms its season 1 result with "I was sacked this season" ticked, so the Showdown ends after season 1)
// and unpair (Daniel taps UNPAIR in Settings; Nik's next tap on Home learns it). The phone alternates per point (FIJ_PHONE=alt starts with Daniel,
// alt-nik with Nik; daniel or nik pins it). When the fault phone is not the one writing, the fault hits it while the other writes.
// After each fault the phone takes the path a player would (CONTINUE SHOWDOWN, TRY AGAIN, sign in, the visible step button; a
// stuck screen is one with none of those for 90 s) and the suite checks, per point:
//   converge  both phones reach the same next state, and the database holds the write exactly once
//   stuck     no screen without a path out
//   roulette  each phone plays each season's roulette exactly once (never skipped, never replayed after it finished)
//   reads     10 s after recovery, a 20 s window: the faulted phone's document reads stay under FIJ_READS_PER_MIN (default 150/min);
//             the matrix compares every point and every run with the fault-free run (at most 3x+60 per point, 2.5x+100 per run)
// End checks: the database's season results, commits and terminal close match the typed plan (no lost or doubled season), both
// phones show the same Showdown Champion totals.
// Run: node tests/browser/fault-injection-journey.cjs                      every fault, 2 at a time (FIJ_PARALLEL), each in its
//                                                                          own emulators; prints the fault x point matrix
//      FIJ_FAULTS=network,reload FIJ_PHONE=alt-nik node tests/browser/fault-injection-journey.cjs
//      FIJ_FAULT=network node tests/browser/fault-injection-journey.cjs    one fault
// Seeds (r100 Phoenix W10): FIJ_SEED=<whole number> picks, from that seed alone, how long each point stays offline (5-30 s) or
// locked (8-20 s), which tab writes in twotabs, and (when FIJ_PHONE is not set) whether the faults start on Daniel or on Nik.
// The same seed replays the same fault timings; without FIJ_SEED the fixed tables below are used, as before.
// Seasons: FIJ_SEASONS=3 (default), 5 or 10. Seasons 1-3 carry the points above; seasons 4 to N-1 play without faults and the
// last season's acknowledgement is the terminal-close point (the Showdown Gate's L7 plays 3; the Ironman full matrix 10).
// Options: FIJ_AFTER_LAND=1 (reload/evict/tab kill wait until the acknowledgement is stored first), FIJ_ONLY=point,point (fault only there; the other points run fault-free), FIJ_PORT_BASE (default 19610; each parallel run adds 10), FIJ_APP_PORT (default 14711), FIJ_DEBUG=1.
// Output: test-results/fij-<fault>-<phone>.json and test-results/fij-matrix.json (+ screenshots of problems).
// Test database only (demo project on the local emulators). Never touches production Firebase.
const fs=require("node:fs");
const path=require("node:path");
const {spawn,spawnSync}=require("node:child_process");
const clubDraw=require("./support/club-draw.cjs");
const fijMatrix=require("./support/fij-matrix.cjs");

const ROOT=path.resolve(__dirname,"../..");
const OUT_DIR=path.join(ROOT,"test-results");
const ALL_FAULTS=["network","lock","evict","reload","tabkill","twotabs","quota","coldoffline","swap","skew","double","listener","lostreply","tapkill"];
const DEFAULT_JOBS=["none",...ALL_FAULTS];// "none" is the read baseline the matrix compares every fault run with
const POINTS=["league-ball","setup-confirm","career-start","chamber-kick","spin-mark","prime-mid","tw-guess","tw-lock","tw-verdict","season-results","season-commit","season-ack","continue-s2","spin-mark-s2","prime-guess","prime-reveal","terminal-close","home-join","end-showdown","sacked","unpair"];
// r87 Prime Pack (js/iconGuessStep.js) under faults: prime-mid (season 1, the fault in stage 2's guess window, nobody has guessed),
// prime-guess (season 2, the fault right after the fault phone names the masked Icon: its point must stand), prime-reveal
// (season 3, nobody guesses, the fault when the four stages have run out and the result shows). PRIME is how pathForward plays a
// round it meets: null = both phones spend their guesses on wrong names (a draw at once), "timeout" (outside a Prime Pack
// point, so nothing is decided before its fault) = nobody guesses.
let PRIME="timeout";const primeWon={daniel:0,nik:0};
const PROJECT="demo-cms-browser-journey";
// FIJ_SEED: a small seeded generator (mulberry32) for every fault choice the harness makes (see the header).
const SEED=/^\d+$/.test(process.env.FIJ_SEED||"")?Number(process.env.FIJ_SEED):null;
if(process.env.FIJ_SEED&&SEED===null){console.error(`FIJ_SEED must be a whole number (got ${process.env.FIJ_SEED})`);process.exit(2);}
function seededRandom(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const RAND=SEED===null?null:seededRandom(SEED);
const pickInt=(lo,hi)=>lo+Math.floor(RAND()*(hi-lo+1));
const PHONE_MODE=process.env.FIJ_PHONE||(SEED===null?"alt":(SEED%2?"alt-nik":"alt"));
const TOTAL=Number(process.env.FIJ_SEASONS||3);// the game offers 1, 3, 5 or 10 seasons; the points need at least 3
if(![3,5,10].includes(TOTAL)){console.error(`FIJ_SEASONS must be 3, 5 or 10 (got ${process.env.FIJ_SEASONS})`);process.exit(2);}
const FAULT=process.env.FIJ_FAULT||"";

// ---------------------------------------------------------------------------------------------------------------------------
// Orchestrator: several faults, each in its own process and emulators.
// ---------------------------------------------------------------------------------------------------------------------------
if(!process.env.FIRESTORE_EMULATOR_HOST&&!FAULT){
  const faults=(process.env.FIJ_FAULTS||DEFAULT_JOBS.join(",")).split(",").filter(Boolean);
  const phones=(process.env.FIJ_PHONES||PHONE_MODE).split(",");
  const jobs=[];for(const fault of faults)for(const phone of phones)jobs.push({fault,phone});
  const parallel=Math.max(1,Number(process.env.FIJ_PARALLEL||2));
  const base=Number(process.env.FIJ_PORT_BASE||19610),appBase=Number(process.env.FIJ_APP_PORT||14711);
  fs.mkdirSync(OUT_DIR,{recursive:true});
  const free=[...Array(parallel).keys()];const results=[];let next=0,running=0;
  const runJob=(job,slot)=>new Promise(resolve=>{
    const log=fs.createWriteStream(path.join(OUT_DIR,`fij-${job.fault}-${job.phone}.log`));
    const child=spawn(process.execPath,[__filename],{cwd:ROOT,env:{...process.env,FIJ_FAULT:job.fault,FIJ_PHONE:job.phone,FIJ_PORT_BASE:String(base+slot*10),FIJ_APP_PORT:String(appBase+slot)},stdio:["ignore","pipe","pipe"]});
    child.stdout.on("data",d=>{log.write(d);for(const line of String(d).split("\n"))if(/^(FAIL|PROBLEM|POINT|RESULT)/.test(line))console.log(`[${job.fault}/${job.phone}] ${line}`);});
    child.stderr.on("data",d=>log.write(d));
    child.on("exit",code=>{log.end();resolve({...job,code});});
  });
  (async()=>{
    await new Promise(done=>{
      const pump=()=>{
        if(next>=jobs.length&&running===0)return done();
        while(running<parallel&&next<jobs.length&&free.length){const job=jobs[next++],slot=free.shift();running+=1;runJob(job,slot).then(r=>{results.push(r);free.push(slot);running-=1;pump();});}
      };pump();
    });
    // The fault x point table and the reads-vs-baseline rule live in tests/browser/support/fij-matrix.cjs (the Ironman full
    // matrix workflow builds the same table from its jobs' reports).
    const {matrix,bad}=fijMatrix.buildMatrix({results,outDir:OUT_DIR,points:POINTS,log:console.log});
    process.exit(bad.length?1:0);
  })();
  return;
}

const PORT_BASE=Number(process.env.FIJ_PORT_BASE||19610);
const PORTS={auth:PORT_BASE,firestore:PORT_BASE+1,hub:PORT_BASE+2,logging:PORT_BASE+3,websocket:PORT_BASE+4};
const TAG=process.env.FIJ_TAG||`fij-${FAULT}-${PHONE_MODE}`;
const REPORT_PATH=path.join(OUT_DIR,`${TAG}.json`);
const SHOT_DIR=path.join(OUT_DIR,TAG);
// POINT_FAULTS: a fault for one point only, run by hand (FIJ_FAULT=silentcommit FIJ_PHONE=nik; FIJ_FAULT=silentresults); not a Gate leg.
const POINT_FAULTS=["silentcommit","silentresults"];
if(![...ALL_FAULTS,...POINT_FAULTS,"none"].includes(FAULT)){console.error(`FIJ_FAULT must be one of ${[...ALL_FAULTS,...POINT_FAULTS].join(", ")}, none (got ${FAULT})`);process.exit(2);}

// One fault: start this run's own emulators and run this file inside them.
if(!process.env.FIRESTORE_EMULATOR_HOST){
  fs.mkdirSync(OUT_DIR,{recursive:true});
  if(!fs.existsSync(path.join(ROOT,"firestore.spark.generated.rules"))){
    for(const script of ["build-production-firestore-rules.mjs","build-production-firestore-rules-with-persistent-pair.mjs"]){
      const built=spawnSync(process.execPath,[path.join(ROOT,"scripts",script)],{cwd:ROOT,stdio:"inherit"});
      if(built.status!==0)process.exit(built.status||1);
    }
  }
  const configPath=path.join(OUT_DIR,`${TAG}.emulators.json`);
  fs.writeFileSync(configPath,JSON.stringify({emulators:{auth:{host:"127.0.0.1",port:PORTS.auth},firestore:{host:"127.0.0.1",port:PORTS.firestore,websocketPort:PORTS.websocket},hub:{host:"127.0.0.1",port:PORTS.hub},logging:{host:"127.0.0.1",port:PORTS.logging},ui:{enabled:false},singleProjectMode:true}}));
  const child=spawn("npx",["--yes","firebase-tools@15.28.1","emulators:exec","--config",configPath,"--only","auth,firestore","--project",PROJECT,`node ${path.relative(ROOT,__filename)}`],{cwd:ROOT,stdio:"inherit",env:{...process.env,CMS_CHROMIUM_MULTI_CONTEXT:"1"}});
  child.on("exit",code=>process.exit(code===null?1:code));
  return;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Inside the emulators.
// ---------------------------------------------------------------------------------------------------------------------------
const {chromium}=require("playwright");
const {resolveChromiumRuntime}=require("../support/chromium-runtime.cjs");
const {installFirestoreMeter,createMeter}=require("./support/firestore-meter.cjs");
const {installMarbleConfirmAnswers}=require("./support/marble-confirm.cjs");
const rosterRoulette=require("./support/roster-roulette.cjs");
const gazette=require("./support/touchline-gazette.cjs");
const ICON_GUESS=require("../../js/iconGuess.js");

const APP_PORT=Number(process.env.FIJ_APP_PORT||14711);
const BASE=(process.env.CMS_BASE_URL||`http://127.0.0.1:${APP_PORT}/`).replace(/\/?$/,"/");
const FIRESTORE=`http://127.0.0.1:${PORTS.firestore}`;
const SWITCH=path.join(ROOT,"tests/browser/support/emulator-runtime-switch.js");
const SILENT_COMMIT=path.join(ROOT,"tests/browser/support/fij-silent-commit.js");
const SILENT_RESULTS=path.join(ROOT,"tests/browser/support/fij-silent-results.js");
const SDK_DIR=path.join(ROOT,"node_modules/firebase");
const DEBUG=process.env.FIJ_DEBUG==="1";
const deadTaps=[];// dead buttons seen (tapped five times with nothing happening), reported with the run
const READS_PER_MIN=Number(process.env.FIJ_READS_PER_MIN||150);
const BASELINE_READS=Number(process.env.FIJ_BASELINE_READS||Math.round(1200*TOTAL/3));
const STUCK_MS=Number(process.env.FIJ_STUCK_MS||90000);
const NAMES={daniel:"Daniel",nik:"Nik"},ROLE={daniel:"playerOne",nik:"playerTwo"};
const VIEWPORTS={daniel:{width:393,height:660},nik:{width:390,height:844}};
// Seconds offline (5-30 s) and locked (8-20 s) per point, and which tab writes in twotabs (true = the second tab): fixed tables
// without FIJ_SEED, drawn from the seed with it (drawn once, in this order, so a seed always gives the same tables).
const NETWORK_S=RAND?Array.from({length:13},()=>pickInt(5,30)):[5,30,8,12,20,6,15,10,25,7,9,18,11];
const LOCK_S=RAND?Array.from({length:12},()=>pickInt(8,20)):[8,20,12,15,9,18,10,14,11,16,8,13];
const SECOND_TAB_WRITES=RAND?Array.from({length:16},()=>RAND()<0.5):null;
// r100 W9 faults: the skew's sign per point (true = fast), the double fault's kind per point, and which of the fault phone's
// kicks (1-5) the chamber-kick point hits. Drawn after the tables above, so a seed's older tables stay the same.
const SKEW_MS=5*60*1000;
const SKEW_FAST=RAND?Array.from({length:22},()=>RAND()<0.5):Array.from({length:22},(_,i)=>i%2===0);
const DOUBLE_KINDS=["network","lock","evict","reload","tabkill","coldoffline"];
const DOUBLE_KIND=RAND?Array.from({length:22},()=>DOUBLE_KINDS[Math.floor(RAND()*DOUBLE_KINDS.length)]):Array.from({length:22},(_,i)=>DOUBLE_KINDS[i%DOUBLE_KINDS.length]);
const CHAMBER_KICK=RAND?pickInt(1,5):2;
const meter=createMeter();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const norm=s=>String(s||"").replace(/\s+/g," ").trim();

const report={tool:"FIJ",fault:FAULT,phone:PHONE_MODE,seed:SEED,seasons:TOTAL,startedAt:new Date().toISOString(),verdict:"RUNNING",points:[],endChecks:[],problems:[],roulette:{},readsTotal:0,fatal:null,notes:[],slowSettles:[]};
const SLOW_SETTLE_MS=20000;
const t0=Date.now();
let seasonNow=0,pointNow="boot";
function writeReport(){report.finishedAt=new Date().toISOString();report.deadTaps=deadTaps;report.totalMs=Date.now()-t0;fs.mkdirSync(OUT_DIR,{recursive:true});fs.writeFileSync(REPORT_PATH,JSON.stringify(report,null,2));}
async function shot(m,name,page=m.page){try{fs.mkdirSync(SHOT_DIR,{recursive:true});const file=path.join(SHOT_DIR,`${name}-${m.user}.png`.replace(/[^\w.\-]+/g,"_"));await page.screenshot({path:file,timeout:10000});return path.relative(ROOT,file);}catch(e){return `(no screenshot: ${String(e.message).split("\n")[0]})`;}}
async function problem(m,id,text,page){const s=m?await shot(m,`${pointNow}-${id}`,page||m.page):null;report.problems.push({point:pointNow,season:seasonNow,phone:m?m.user:"both",id,text:String(text).slice(0,1500),screenshot:s});console.log(`PROBLEM ${pointNow} ${id} [${m?m.user:"both"}]: ${String(text).slice(0,500)}`);}
const log=(...a)=>{if(DEBUG)console.log(...a);};

// ---------------------------------------------------------------------------------------------------------------------------
// Scoring (the game's rules; as CE2PG)
// ---------------------------------------------------------------------------------------------------------------------------
function scoreSeason(r){const cl=r.championsLeague?5:0,title=r.leaguePosition===1?3:0,cup=r.domesticCup?1:0,perf=(r.leaguePoints>=100||r.leagueGoals>=100)?1:0,indiv=(r.topScorer||r.topAssist)?1:0;return cl+title+cup+perf+indiv;}
const PLAN=[
  {daniel:{leaguePosition:1,leaguePoints:88,leagueGoals:79,domesticCup:true,championsLeague:false,topScorer:true,topAssist:false},nik:{leaguePosition:3,leaguePoints:71,leagueGoals:64,domesticCup:false,championsLeague:true,topScorer:false,topAssist:false}},
  {daniel:{leaguePosition:2,leaguePoints:80,leagueGoals:70,domesticCup:false,championsLeague:false,topScorer:false,topAssist:true},nik:{leaguePosition:1,leaguePoints:91,leagueGoals:102,domesticCup:true,championsLeague:false,topScorer:true,topAssist:false}}
,
  {daniel:{leaguePosition:2,leaguePoints:70,leagueGoals:60,domesticCup:false,championsLeague:false,topScorer:false,topAssist:false},nik:{leaguePosition:3,leaguePoints:65,leagueGoals:55,domesticCup:true,championsLeague:false,topScorer:false,topAssist:false}}
];// season 1: Daniel 5 (3+1+1) v Nik 5 (5): a draw; season 2: Daniel 1 v Nik 6 (3+1+1+1); season 3: Daniel 0 v Nik 1. Totals Daniel 6, Nik 12.
// Seasons 4-10 (FIJ_SEASONS 5 or 10): a fixed round of three more lines, Daniel's title, Nik's Champions League, a quiet season.
const EXTRA_PLAN=[
  {daniel:{leaguePosition:1,leaguePoints:90,leagueGoals:84,domesticCup:false,championsLeague:false,topScorer:false,topAssist:true},nik:{leaguePosition:2,leaguePoints:82,leagueGoals:75,domesticCup:false,championsLeague:false,topScorer:false,topAssist:false}},
  {daniel:{leaguePosition:4,leaguePoints:66,leagueGoals:58,domesticCup:true,championsLeague:false,topScorer:false,topAssist:false},nik:{leaguePosition:2,leaguePoints:79,leagueGoals:72,domesticCup:false,championsLeague:true,topScorer:false,topAssist:false}},
  {daniel:{leaguePosition:5,leaguePoints:60,leagueGoals:51,domesticCup:false,championsLeague:false,topScorer:false,topAssist:false},nik:{leaguePosition:6,leaguePoints:57,leagueGoals:49,domesticCup:false,championsLeague:false,topScorer:false,topAssist:false}}
];
while(PLAN.length<TOTAL)PLAN.push(EXTRA_PLAN[(PLAN.length-3)%EXTRA_PLAN.length]);

// ---------------------------------------------------------------------------------------------------------------------------
// Emulator admin reads (never the app's reads) and Rules
// ---------------------------------------------------------------------------------------------------------------------------
const docUrl=p=>`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${p}`;
async function admin(p){const r=await fetch(docUrl(p),{headers:{Authorization:"Bearer owner"}});return r.status===200?r.json():null;}
async function adminList(p){const r=await fetch(docUrl(p),{headers:{Authorization:"Bearer owner"}});if(r.status!==200)return [];const j=await r.json();return j.documents||[];}
const F=(doc,...keys)=>keys.reduce((v,k)=>v&&(v.mapValue?v.mapValue.fields?.[k]:v.fields?v.fields[k]:undefined),doc);
const plain=v=>{if(!v)return v;if("stringValue"in v)return v.stringValue;if("integerValue"in v)return Number(v.integerValue);if("booleanValue"in v)return v.booleanValue;if("nullValue"in v)return null;if("arrayValue"in v)return (v.arrayValue.values||[]).map(plain);if("mapValue"in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,plain(x)]));if("timestampValue"in v)return v.timestampValue;if("doubleValue"in v)return v.doubleValue;return v;};
const docData=doc=>doc?Object.fromEntries(Object.entries(doc.fields||{}).map(([k,v])=>[k,plain(v)])):null;
async function loadComposedRules(){
  const put=await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}:securityRules`,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({rules:{files:[{name:"firestore.rules",content:fs.readFileSync(path.join(ROOT,"firestore.spark.generated.rules"),"utf8")}]}})});
  const after=await fetch(docUrl("rivalries/probe"));
  if(put.status!==200||after.status!==403)throw new Error(`composed production Rules did not activate (PUT ${put.status}, open read ${after.status})`);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Phones and tabs
// ---------------------------------------------------------------------------------------------------------------------------
const urlFor=user=>`${BASE}?cmsEmulator=1&cmsEmulatorUser=${user}&cmsAuthPort=${PORTS.auth}&cmsFirestorePort=${PORTS.firestore}`;
function wirePage(m,page){
  page.on("pageerror",error=>{m.log.pageErrors.push(`${pointNow}: ${error.message.slice(0,300)}`);});
  page.on("console",msg=>{if(msg.type()==="error"&&!/Failed to load resource|net::ERR_INTERNET_DISCONNECTED|ERR_NETWORK|Could not reach Cloud Firestore|WebChannelConnection|RESOURCE_EXHAUSTED|Quota|offline/i.test(msg.text()))m.log.consoleErrors.push(`${pointNow}: ${msg.text().slice(0,300)}`);});
  page.on("request",request=>{const h=new URL(request.url()).hostname;if(/(^|\.)(firestore|identitytoolkit|securetoken)\.googleapis\.com$/.test(h))m.log.forbidden.push(h);});
  page.on("dialog",d=>{void d.accept().catch(()=>{});});
}
async function newContext(browser,account){
  const context=await browser.newContext({viewport:VIEWPORTS[account]});
  await context.route(/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z-]+\.js)$/,route=>{const name=route.request().url().match(/(firebase-[a-z-]+\.js)$/)[1];return route.fulfill({path:path.join(SDK_DIR,name),contentType:"text/javascript; charset=utf-8"});});
  await installFirestoreMeter(context,{sdkDir:SDK_DIR,user:account,sink:meter.events,firestoreOrigin:FIRESTORE});
  await context.addInitScript({path:SWITCH});
  if(FAULT==="silentcommit"){
    // Registered after the meter's route, so Playwright answers firebase-firestore.js with this one: the meter wrapper with its
    // onSnapshot return handed to the hook, which reaches every listener (the budget layer imports the module itself).
    const meterModule=require("./support/firestore-meter.cjs"),needle="  return R.onSnapshot(...out);\n}";
    if(!meterModule.WRAPPER_SOURCE.includes(needle))throw new Error("firestore-meter wrapper changed: onSnapshot return not found");
    const body=meterModule.WRAPPER_SOURCE.replace(needle,"  return typeof globalThis.__fijWrapListen===\"function\"?globalThis.__fijWrapListen(R.onSnapshot,out,target):R.onSnapshot(...out);\n}");
    await context.route(/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/,route=>route.fulfill({body,contentType:"text/javascript; charset=utf-8"}));
    await context.addInitScript({path:SILENT_COMMIT});
  }
  if(FAULT==="silentresults"){
    // The same served-module hook as silentcommit, for the season's shared results document.
    const meterModule=require("./support/firestore-meter.cjs"),needle="  return R.onSnapshot(...out);\n}";
    if(!meterModule.WRAPPER_SOURCE.includes(needle))throw new Error("firestore-meter wrapper changed: onSnapshot return not found");
    const body=meterModule.WRAPPER_SOURCE.replace(needle,"  return typeof globalThis.__fijWrapListen===\"function\"?globalThis.__fijWrapListen(R.onSnapshot,out,target):R.onSnapshot(...out);\n}");
    await context.route(/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/,route=>route.fulfill({body,contentType:"text/javascript; charset=utf-8"}));
    await context.addInitScript({path:SILENT_RESULTS});
  }
  return context;
}
// FIJ_CLICKLOG=1 (debugging only): every trusted click and every move to the seasons screen is printed with the tab it came from.
const CLICKLOG=process.env.FIJ_CLICKLOG==="1";
let tabSerial=0;
async function preparePage(m,page){wirePage(m,page);await installMarbleConfirmAnswers(page,{answer:true});
  if(CLICKLOG){const tab=`${m.account}#${++tabSerial}`;page.on("console",msg=>{const t=msg.text();if(t.startsWith("[fijclick]"))console.log(`--- ${new Date().toISOString().slice(11,23)} ${tab} [${pointNow}] ${t.slice(10)}`);});
    await page.addInitScript(()=>{addEventListener("click",e=>{const b=e.target&&e.target.closest?e.target.closest("button,.menuTile,[role=button]"):null;console.log(`[fijclick]click ${e.isTrusted?"trusted":"untrusted"} ${b?(b.id?"#"+b.id+" ":"")+(b.textContent||"").replace(/\s+/g," ").trim().slice(0,60):e.target&&e.target.tagName}`);},true);
      const wrap=()=>{for(const name of ["navigateTo","showScreen"]){const f=window[name];if(typeof f!=="function"||f.__fijWrapped)continue;const w=function(id){if(id==="createShowdown")console.log(`[fijclick]${name}(createShowdown) ${(new Error().stack||"").split("\n").slice(2,7).map(l=>l.trim().replace(/https?:\/\/[^/]+\//,"")).join(" < ")}`);return f.apply(this,arguments);};w.__fijWrapped=true;window[name]=w;}};
      setInterval(wrap,250);});}}
async function waitLoaded(page,timeout=40000){await page.locator("#loadingScreen").waitFor({state:"hidden",timeout}).catch(()=>{});}
async function openManager(browser,account){
  const context=await newContext(browser,account);
  const m={user:account,account,context,page:null,extra:[],log:{pageErrors:[],consoleErrors:[],forbidden:[]},roulette:{}};
  m.page=await context.newPage();await preparePage(m,m.page);
  await m.page.goto(urlFor(account),{waitUntil:"domcontentloaded"});await waitLoaded(m.page);
  return m;
}
async function describe(m,page=m.page){
  return page.evaluate(()=>{
    const vis=el=>el&&!el.classList.contains("hidden")&&getComputedStyle(el).display!=="none"&&el.getClientRects().length>0;
    const screens=[...document.querySelectorAll(".screen")].filter(vis).map(s=>s.id).join(",");
    const overlays=[...document.querySelectorAll("[id$='Overlay'],#rrStepPanel,#rrStage,#touchlineGazette,#showdownConfirm")].filter(vis).map(o=>`${o.id}: ${o.innerText.replace(/\s+/g," ").slice(0,160)}`);
    const buttons=[...document.querySelectorAll("button")].filter(b=>vis(b)&&!b.disabled).map(b=>b.textContent.replace(/\s+/g," ").trim()).filter(Boolean).slice(0,14);
    let sd="";try{const c=typeof currentShowdown!=="undefined"?currentShowdown:null;if(c)sd=` | showdown=${JSON.stringify({id:String(c.id||"").slice(0,24),status:c.status,round:c.currentRound,total:c.totalRounds,rounds:Array.isArray(c.rounds)?c.rounds.length:null,completedAt:c.completedAt||null,shared:c.sharedJourney?.mode||null,rivalry:String(c.sharedJourney?.rivalryId||"").slice(0,14)})}`;}catch(_e){}
    let tc=sd;try{const t=window.CareerModeProductionSharedTerminalClose?.getState?.();if(t)tc+=` | terminalClose=${JSON.stringify({phase:t.phase,auto:t.automaticSaving,autoFailed:t.automaticCloseFailed,error:t.error||t.message||t.code||null}).slice(0,300)}`;}catch(_e){}
    try{const p=window.CareerModePersistentNikDanielPair?.getState?.();if(p)tc+=` | pair=${JSON.stringify({status:p.status,live:p.rivalryId?String(p.rivalryId).slice(5,13):null,conn:p.connectionState,closed:p.closedRivalryId?String(p.closedRivalryId).slice(5,13):null})}`;}catch(_){}
    return `screens=${screens} | season=${document.getElementById("seasonIndicator")?.textContent||""} | overlays=${overlays.join(" ## ")} | buttons=${buttons.join(" / ")}${tc}`;
  }).catch(e=>`(page unavailable: ${String(e.message).split("\n")[0]})`);
}
const visible=(page,sel)=>page.locator(sel).first().isVisible().catch(()=>false);
// The connect box (#connectPlayersScreen): does its code field hold a code, and close it with its BACK.
const boxHasCode=box=>box.locator("#persistentNikDanielPairCode").inputValue({timeout:2000}).then(v=>Boolean(String(v||"").trim())).catch(()=>false);
async function closeBox(box){const back=box.locator("button:visible").filter({hasText:/^\s*BACK\s*$/}).first();if(!(await back.count().catch(()=>0)))return false;await back.click({timeout:5000}).catch(()=>{});await box.waitFor({state:"hidden",timeout:5000}).catch(()=>{});return true;}
async function clickIf(page,locator){if(await locator.first().isVisible().catch(()=>false)&&await locator.first().isEnabled().catch(()=>false)){await locator.first().click({timeout:5000}).catch(()=>{});return true;}return false;}
const btn=(page,name)=>page.getByRole("button",{name,exact:typeof name==="string"});

// ---------------------------------------------------------------------------------------------------------------------------
// The player's path forward from wherever a fault left the phone. Returns what it tapped (or "" when nothing applied).
// ---------------------------------------------------------------------------------------------------------------------------
async function pathForward(m,page=m.page){
  if(await visible(page,"#loadingScreen"))return "loading";
  // A browser error page (cold start offline, reload while offline): the player pulls to refresh.
  const url=page.url();
  if(url.startsWith("chrome-error:")||await page.evaluate(()=>!document.getElementById("mainMenu")&&!document.getElementById("loadingScreen")).catch(()=>false)){
    await page.goto(urlFor(m.account),{waitUntil:"domcontentloaded",timeout:20000}).catch(()=>{});m.manualReloads=(m.manualReloads||0)+1;return "browser-reload";
  }
  if(await gazette.tapGazetteIfShown(page))return "gazette";
  for(const name of ["SIGN IN WITH GOOGLE",new RegExp(`^${NAMES[m.account]} · PLAYER`,"i"),"TRY AGAIN"]){if(await clickIf(page,page.locator("#onlinePlayerIdentityOverlay button,[id^='onlinePlayerIdentity'] button").filter({hasText:name})))return `identity:${name}`;}
  // r100 W9 swap (B3's harness): a fresh device must take the shared record's step. Chamber Men shown again after this season's
  // shootout, or the Transfer War's read-only replay of phases he already played, is played through and counted against the
  // point (swap.straightBack); during the chamber-kick point itself the shootout is still the live step.
  // Chamber Men stays mounted under Squad Management, the roulette and Prime Pack until the roulette ends (Codex on #1579):
  // only Chamber Men in front counts, and only after his OWN spin mark landed (B3): before it, the shootout and roulette are still
  // his live step on the fresh device. A Transfer War record still at NOT_STARTED does not prove his mark landed.
  if(page.__fijSwapped&&pointNow!=="chamber-kick"&&await visible(page,"#cmStage")&&!(await page.locator("#sqStage:visible, #rrStage:visible, #rrStepPanel:visible, #igStage:visible, #igStepPanel:visible").count().catch(()=>0))){
    const did=await rosterRoulette.playChamberMen(page).catch(()=>"")||"";
    if(await ownMarkLanded(page,m)){const note=`Chamber Men shown again in season ${seasonNow} after his own spin mark landed`;if(!(m.swapSeen||(m.swapSeen=[])).includes(note))m.swapSeen.push(note);}
    else{const note=`${pointNow}: ${m.user}'s fresh device showed Chamber Men before his own spin mark landed (his live step)`;if(!report.notes.includes(note))report.notes.push(note);}
    return did&&did!=="wait"?did:"chamber-wait";
  }
  // B3: a fresh device that lands on the completed Transfer War goes on with the screen's own CONTINUE TO SEASON RESULTS.
  if(page.__fijSwapped){const cont=page.locator("#transferChallenge #continueFromTransfers:visible").filter({hasText:/^\s*CONTINUE TO SEASON RESULTS/}).first();if(await cont.count().catch(()=>0)&&await cont.isEnabled().catch(()=>false)&&await clickIf(page,cont))return "continue-to-results";}
  {const replay=page.locator("#transferChallenge button:visible").filter({hasText:/^\s*CONTINUE REPLAY/}).first();
    if(await replay.count().catch(()=>0)){
      // Only a phase his own lock proves he saw is a wrong replay (B3): with his guesses locked he saw the window and the
      // guesses. A lock that died with the old device never landed, so one replay of the window before the live step is by design.
      const ownGuesses=Boolean((await tcState(page))?.state?.guessLockedRoles?.includes(ROLE[m.account]));
      if(await clickIf(page,replay)){
        if(page.__fijSwapped&&ownGuesses)(m.swapSeen||(m.swapSeen=[])).push(`Transfer War replay step in season ${seasonNow} after his own guesses were locked`);
        else report.notes.push(`${pointNow}: ${m.user} tapped CONTINUE REPLAY (${page.__fijSwapped?"fresh device, ":""}own guesses ${ownGuesses?"locked":"not locked"})`);
        return "transfer-replay";
      }
    }}
  if(await atPrime(page)){const st=await rosterRoulette.playPrimePack(page,{primeGuesser:PRIME});return st&&st!=="wait"?st:"prime-wait";}
  // r91 Squad Management (#sqStage): before the roulette and before Season Results; Lock my squad, then the next button.
  {const squad=await rosterRoulette.playSquad(page).catch(()=>null);if(squad)return squad==="wait"?"squad-wait":squad;}
  if(await visible(page,"#rrStage")||await visible(page,"#rrStepPanel")){return await rouletteStep(m,page)||"roulette-wait";}
  // The roulette is off this tab's screen: one seen again in this tab for a finished season after this is a replay (a panel a
  // second tab still shows from before the finish is not).
  for(const [season,r] of Object.entries(m.roulette))if(r.finished)(page.__fijGone||(page.__fijGone=new Set())).add(Number(season));
  const getReady=page.locator("#productionSharedJourneyEntryOverlay");
  if(await getReady.isVisible().catch(()=>false)){if(await clickIf(page,getReady.getByRole("button",{name:/^(START CAREER|CONTINUE CAREER|TRY AGAIN|RETRY)$/})))return "get-ready";return "";}
  if(await visible(page,"#mainMenu")){
    // A new tab (tab kill, cold start, second tab) is signed out: sign-in lives in sessionStorage.
    if(await clickIf(page,page.locator("button:visible").filter({hasText:/^\s*SIGN IN\s*$/})))return "home:sign-in";
    // The live Showdown: the START tile reads CONTINUE SHOWDOWN / JOIN (what a player taps); else the CAREER tile when it names
    // the live season.
    // Nik's JOIN (B6 on #1579): Home's join check can open the connect box over the tile, and then the box takes the tap, so a
    // player taps the box's own JOIN DANIEL'S SHOWDOWN. The tile's label reads just JOIN. Both re-taps wait 8 s for the answer.
    const box=page.locator("#connectPlayersScreen");
    if(await box.isVisible().catch(()=>false)){
      const join=box.locator("button:visible").filter({hasText:/^\s*JOIN DANIEL'S SHOWDOWN\s*$/}).first();
      // B6: an EMPTY code field means the box only says "paste the code first": close it (BACK) and use the Home tile.
      if(await join.count().catch(()=>0)&&!(await boxHasCode(box))){if(await closeBox(box))return "home:join-box-back";}
      else if(await join.count().catch(()=>0)){if(Date.now()-(page.__fijJoinTap||0)<8000)return "partner-wait";page.__fijJoinTap=Date.now();await join.click({timeout:5000}).catch(()=>{});return "home:join-box";}
    }
    const start=page.locator("#newShowdown");
    const startLabel=norm(await start.locator(".menuTileLabel").textContent().catch(()=>""));
    if(/^JOIN$|CONTINUE SHOWDOWN|JOIN DANIEL/.test(startLabel)){if(/JOIN/.test(startLabel)){if(Date.now()-(page.__fijJoinTap||0)<8000)return "partner-wait";page.__fijJoinTap=Date.now();}await start.click({timeout:5000}).catch(()=>{});return `home:${startLabel}`;}
    // CONTINUE CAREER busy (aria-busy, "Checking…"): its continue is running, so the player waits. A wait, never a dead tap; the
    // drive's STUCK_MS still fails a tile that stays busy.
    if(await page.locator("#mainMenu #continueCareer[aria-busy=\"true\"]:visible").count().catch(()=>0))return "home-checking";
    const tile=page.locator("#mainMenu button:visible,#mainMenu .menuTile:visible").filter({hasText:/Daniel vs Nik · Season \d+ of/}).first();
    if(await tile.count()){const label=norm(await tile.textContent().catch(()=>""));await tile.click({timeout:5000}).catch(()=>{});return `home:${label.slice(0,40)}`;}
    return "";
  }
  if(await visible(page,"#dashboard")){if(await clickIf(page,page.locator("#seasonPrimaryAction")))return "dashboard";}
  return "";
}
// Retry buttons a screen offers after a failed write or read (tapped only when neither the path forward nor the step applies).
async function retryTap(m,page=m.page){
  for(const name of [/^\s*TRY AGAIN\s*$/,/^\s*RETRY\s*$/,/^\s*RELOAD\s*$/])if(await clickIf(page,page.locator("button:visible").filter({hasText:name})))return `retry:${name}`;
  // The Prime Pack could not load (offline at the last roulette tap): the app shows Career Start in its ready state with "Prime
  // Pack could not load. Check the connection and tap again.", and its gold CONTINUE TO THE TRANSFER WAR opens the Prime Pack
  // again. A player taps it once the connection is back (lead, #1579 network seed 4181106201). Only with the connection back,
  // only with that line showing, so it never hides a phone that is really stuck; every one is logged as a retry tap.
  // Phoenix B2 (#1626): the phone now tries again by itself when the connection returns and the button reads CONTINUE TO THE
  // PRIME PACK while it is next; at spin-mark under the network fault any such tap fails prime.noTap.
  {const card=page.locator("#productionSharedCareerStartOverlay");
    if(await card.isVisible().catch(()=>false)&&/Prime Pack could not load/i.test(await card.innerText().catch(()=>""))&&await page.evaluate(()=>navigator.onLine).catch(()=>false)){
      const cont=card.locator("button:visible").filter({hasText:/^\s*CONTINUE TO THE (PRIME PACK|TRANSFER WAR)\s*$/}).first();
      if(await clickIf(page,cont)){
        console.log(`--- ${new Date().toISOString().slice(11,23)} ${m.user} [${pointNow}] retry tap: Career Start CONTINUE after "Prime Pack could not load"`);
        const note=`${pointNow}: ${m.user} retry tap on Career Start (Prime Pack could not load)`;if(!report.notes.includes(note))report.notes.push(note);
        return "retry:prime-pack";
      }
    }}
  return "";
}
// The roulette on this phone, counted per season: a stage or panel seen after this season's roulette finished is a replay.
async function rouletteStep(m,page=m.page){
  const info=await page.evaluate(()=>{
    const head=document.querySelector("#rrStepPanel .remoteJoiningHeader")?.textContent||"";const mm=/SEASON (\d+)/.exec(head);
    let done=[];try{done=JSON.parse(localStorage.getItem("careerModeShowdown.rouletteDone.v1")||"[]");}catch(_e){}
    const s=window.CareerModeProductionSharedTransferChallenge?.getState?.();
    return {panelSeason:mm?Number(mm[1]):null,done,stateSeason:s?.seasonNumber||null,rivalryId:s?.rivalryId||null};
  }).catch(()=>({}));
  const season=info.panelSeason||seasonNow;
  const r=m.roulette[season]||(m.roulette[season]={steps:0,spins:0,finished:false,replays:0});
  // A fresh device (swap) has no "gone" memory: the roulette scene itself for a finished season is a replay there too.
  // After his own spin mark the new device goes straight on: the scene or the result card (#rrStepPanel) again is a replay (B3).
  if(r.finished&&page.__fijSwapped&&!page.__fijGone?.has(season)&&!r.replayCounted){r.replays+=1;r.replayCounted=true;await problem(m,"roulette.replay.swap",`season ${season} roulette ${await visible(page,"#rrStage")?"scene":"result card"} shows again on the fresh device: ${await describe(m,page)}`);}
  if(r.finished&&page.__fijGone?.has(season)&&!r.replayCounted){r.replays+=1;r.replayCounted=true;await problem(m,"roulette.replay",`season ${season} roulette shows again after it finished: ${await describe(m,page)}`);}
  const step=await rosterRoulette.playRoulette(page);
  if(step&&step!=="wait"){r.steps+=1;if(step==="spin")r.spins+=1;}
  return step||"";
}
function markRouletteFinished(m,season,tapped=false){const r=m.roulette[season]||(m.roulette[season]={steps:0,spins:0,finished:false,replays:0});if(tapped)r.steps+=1;r.finished=true;r.replayCounted=false;}

// Drive one phone (page) until goal() is true, tapping the path forward and the step's own buttons (stepTaps). Stuck = nothing to
// tap and no goal for STUCK_MS.
async function drive(m,goal,{page=null,stepTaps=null,firstTaps=null,timeout=180000,label=""}={}){
  const p=()=>page||m.page;
  const until=Date.now()+timeout;let idleSince=Date.now(),lastDesc="",lastDid="",repeats=0;
  for(;;){
    if(await goal(p()).catch(()=>false))return true;
    let did=firstTaps?await firstTaps(p()).catch(()=>"")||"":"";
    if(!did)did=await pathForward(m,p()).catch(()=>"");
    if(!did&&stepTaps)did=await stepTaps(p()).catch(()=>"")||"";
    if(!did)did=await retryTap(m,p()).catch(()=>"");
    // A tap that changes nothing (a dead button) is not progress: after five in a row a player gives up on it and goes Home.
    if(did&&did===lastDid&&!["loading","home-checking","roulette-wait","prime-wait","squad-wait","partner-wait","chamber-wait"].includes(did)){repeats+=1;if(repeats>=5){const home=p().locator("button:visible").filter({hasText:/^\s*(BACK TO HOME|BACK TO SHOWDOWN HOME|HOME)\s*$/}).first();if(await clickIf(p(),home)){deadTaps.push(`${pointNow}: ${m.user} ${did} x${repeats}`);{const note=`${pointNow}: ${m.user} tapped ${did} ${repeats} times with nothing happening (dead button), then went Home`;if(!report.notes.includes(note))report.notes.push(note);}log(`  ${m.user} ${label}: ${did} did nothing ${repeats} times -> BACK TO HOME`);did="home-after-dead-tap";}repeats=0;}}else repeats=0;
    lastDid=did;
    // A running Prime Pack round is progress (its stages run out in about 95 s, longer than STUCK_MS); a round that never ends
    // still fails on the drive's own timeout.
    if(did==="prime-wait"||did==="squad-wait"||did==="partner-wait"||did==="chamber-wait")idleSince=Date.now();
    if(did&&did!=="loading"&&did!=="home-checking"&&did!=="roulette-wait"&&did!=="prime-wait"&&did!=="squad-wait"&&did!=="partner-wait"&&did!=="chamber-wait"){idleSince=Date.now();log(`  ${m.user} ${label}: ${did}`);if(DEBUG){const d=await describe(m,p());if(d!==lastDesc){lastDesc=d;log(`    ${d.slice(0,600)}`);}}}
    const now=Date.now();
    if(now-idleSince>STUCK_MS||now>until){
      lastDesc=await describe(m,p());
      throw Object.assign(new Error(`${m.user} stuck on the way to ${label} (${now-idleSince>STUCK_MS?"no path out":"timeout"}): ${lastDesc}`),{stuck:true,page:p()});
    }
    await sleep(600);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// Faults
// ---------------------------------------------------------------------------------------------------------------------------
let pointIndex=0;
function faultPhone(ctx){
  if(PHONE_MODE==="daniel"||PHONE_MODE==="nik")return ctx[PHONE_MODE];
  const first=PHONE_MODE==="alt-nik"?"nik":"daniel",second=first==="daniel"?"nik":"daniel";
  return ctx[pointIndex%2===0?first:second];
}
async function setHidden(page,hidden){
  await page.evaluate(h=>{
    if(!window.__fijVis){window.__fijVis="visible";Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>window.__fijVis});Object.defineProperty(document,"hidden",{configurable:true,get:()=>window.__fijVis==="hidden"});}
    window.__fijVis=h?"hidden":"visible";document.dispatchEvent(new Event("visibilitychange"));
    if(h)window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));else window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
  },hidden).catch(()=>{});
}
async function reopenTab(m,{offline=false}={}){
  try{await m.page.close({runBeforeUnload:false});}catch(_e){}
  if(offline)await m.context.setOffline(true);
  m.page=await m.context.newPage();await preparePage(m,m.page);
  await m.page.goto(urlFor(m.account),{waitUntil:"domcontentloaded",timeout:20000}).catch(()=>{});
}
let quotaHandler=null;
async function quotaOn(m){
  quotaHandler=route=>{
    const u=route.request().url();
    if(/\/Firestore\/(Listen|Write)\/channel/.test(u))return route.abort("failed");
    return route.fulfill({status:429,contentType:"application/json",body:JSON.stringify({error:{code:429,message:"Quota exceeded.",status:"RESOURCE_EXHAUSTED"}})});
  };
  await m.context.route(new RegExp(`^${FIRESTORE.replace(/[.:/]/g,"\\$&")}/`),quotaHandler);
}
async function quotaOff(m){if(quotaHandler)await m.context.unroute(new RegExp(`^${FIRESTORE.replace(/[.:/]/g,"\\$&")}/`),quotaHandler).catch(()=>{});quotaHandler=null;}
// r100 W9 swap: the phone is replaced by a fresh browser (a new context: no local or session storage, no tabs), and the same
// manager opens the app there. The meter follows the new context (installFirestoreMeter tags it with the same manager).
async function swapDevice(ctx,X){
  for(const p of [X.page,...X.extra.splice(0)])await p.close({runBeforeUnload:false}).catch(()=>{});
  await X.context.close().catch(()=>{});
  X.context=await newContext(ctx.browser,X.account);X.clockInstalled=false;X.swaps=(X.swaps||0)+1;
  X.page=await X.context.newPage();X.page.__fijSwapped=true;await preparePage(X,X.page);
  await X.page.goto(urlFor(X.account),{waitUntil:"domcontentloaded",timeout:20000}).catch(()=>{});await waitLoaded(X.page);
  // The manager signs in on the new device first (Home's SIGN IN, then his player), as a real person would (B3's harness).
  return signInAgain(X);
}
// Sign-in lives in sessionStorage: a fresh device or a reopened tab signs in again (Home's SIGN IN, then his player).
async function signInAgain(X){
  const label=NAMES[X.account].toUpperCase(),until=Date.now()+60000;
  while(Date.now()<until&&!(await X.page.evaluate(t=>document.getElementById("onlinePlayerIdentityBadge")?.textContent===t,label).catch(()=>false))){
    if(!await clickIf(X.page,X.page.locator("#onlinePlayerIdentityOverlay button,[id^='onlinePlayerIdentity'] button").filter({hasText:"SIGN IN WITH GOOGLE"})))
      if(!await clickIf(X.page,X.page.getByRole("button",{name:new RegExp(`^${NAMES[X.account]} · PLAYER`,"i")})))
        await clickIf(X.page,X.page.locator("button:visible").filter({hasText:/^\s*SIGN IN\s*$/}));
    await sleep(700);
  }
  return X.page.evaluate(()=>document.getElementById("onlinePlayerIdentityBadge")?.textContent||"").catch(()=>"?");
}
// r100 W9 skew: the phone's own clock (Date) runs ms ahead (or behind); timers keep running at the normal speed. 0 = right again.
async function skewClock(X,ms){
  if(!X.clockInstalled){await X.context.clock.install();X.clockInstalled=true;}
  await X.context.clock.setSystemTime(Date.now()+ms);
}
// r100 W9 listener: the phone's Firestore Listen stream is refused (the live listener dies and keeps failing to reconnect);
// one-off reads, transactions and writes still reach the database.
const LISTEN_RE=new RegExp(`^${FIRESTORE.replace(/[.:/]/g,"\\$&")}/.*Firestore/Listen/channel`);
// r100 W9 lostreply: a transaction's commit call (REST commit, or the RPC name on older SDKs).
const COMMIT_RE=new RegExp(`^${FIRESTORE.replace(/[.:/]/g,"\\$&")}/.*(documents:commit|Firestore/Commit)`);
// One fault that hits a phone after the tap (the double fault runs it on both phones at once).
async function hitAfterTap(kind,P,i,rec){
  switch(kind){
    case "network":{const s=NETWORK_S[i%NETWORK_S.length];await P.context.setOffline(true);await sleep(s*1000);await P.context.setOffline(false);return `${P.user} offline ${s}s`;}
    case "lock":{
      const s=LOCK_S[i%LOCK_S.length];await setHidden(P.page,true);
      let cdp=null;try{cdp=await P.context.newCDPSession(P.page);await cdp.send("Page.setWebLifecycleState",{state:"frozen"});}catch(_e){cdp=null;}
      await sleep(s*1000);try{if(cdp){await cdp.send("Page.setWebLifecycleState",{state:"active"});await cdp.detach();}}catch(_e){}
      await setHidden(P.page,false);return `${P.user} locked ${s}s`;
    }
    case "evict":await setHidden(P.page,true);await sleep(4000);await P.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});return `${P.user} hidden, then reloaded`;
    case "reload":await P.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});return `${P.user} reloaded`;
    case "tabkill":await reopenTab(P);return `${P.user} tab closed, app reopened`;
    case "coldoffline":{const s=NETWORK_S[i%NETWORK_S.length];await reopenTab(P,{offline:true});await sleep(s*1000);await P.context.setOffline(false);return `${P.user} tab closed, cold start offline ${s}s`;}
  }
  throw new Error(`unknown fault ${kind}`);
}
// The fault on phone X. tap(page) is the write tapped on X (null when the other phone writes, then `other` runs during the fault).
const ONLY=(process.env.FIJ_ONLY||"").split(",").filter(Boolean);
let swapBeforeLand=false;
// The points whose write is a transaction commit from the writer's phone (lostreply must drop its answer there). Pinned from a
// lostreply run with FIJ_LOSTREPLY_PROBE=1 (seed 43, 3 seasons, epilogue: every point's dropped-answer count printed, 2026-11-25).
// Not listed: league-ball, chamber-kick, continue-s2 (plain writes or none from that phone) and the Prime Pack points, whose
// write depends on the round's stage when the seed's fault lands.
const LOSTREPLY_TXN=new Set(process.env.FIJ_LOSTREPLY_PROBE==="1"?[]:["setup-confirm","career-start","spin-mark","tw-guess","tw-lock","tw-verdict","season-results","season-commit","season-ack","spin-mark-s2","terminal-close","home-join","end-showdown","sacked","unpair"]);
const W3_TAPS=new Set(["career-start","tw-guess","tw-lock","season-results","season-commit","season-ack"]);
const TAPKILL_WRITE=/^(CONFIRM MY RESULT|LOCK & CONFIRM SEASON|CONFIRM SEASON|I STARTED AT|LOCK MY GUESSES|LOCK MY SIGNINGS|CONFIRM|PUBLISH)/i;
const TAPKILL_NAV=/^(SIGN IN WITH GOOGLE|SIGN IN|CONTINUE SHOWDOWN|CONTINUE CAREER|CONTINUE REPLAY|VIEW TRANSFER VERDICTS|ENTER SEASON RESULTS|VIEW MY CONFIRMED RESULT|VIEW SEASON RESULTS|CONTINUE TO SEASON RESULTS|OPEN TRANSFER WAR|ENTER GUESSES|ENTER SIGNINGS|VIEW FINAL RESULT|CONTINUE)/i;
// FIJ_EPILOGUE=0 (the Showdown Gate on a PR that changes no pairing, Home, Settings or sync file): the run stops after the
// Showdown it plays; the epilogue points run in the full matrix and on PRs that touch those files.
// FIJ_STANDINGS=1 adds the Standings probes (r100 H2-1, see the end of this file): Standings at each season point and after an app reopen.
// FIJ_STANDINGS_FRESH=1 removes the phone's kept copy before each reopen's STANDINGS (a new phone: r100 H2-1 PR B).
// FIJ_CAREER_BUTTON=1 then opens CAREER STATISTICS from Home and taps CURRENT RIVALRY STATISTICS (r100 H2-3).
const EPILOGUE=process.env.FIJ_EPILOGUE!=="0",EPILOGUE_POINTS=["home-join","end-showdown","sacked","unpair"];
const RUN_POINTS=EPILOGUE?POINTS:POINTS.filter(p=>!EPILOGUE_POINTS.includes(p));
report.epilogue=EPILOGUE;
async function inject(ctx,X,tap,other,rec){
  const i=pointIndex;
  if(ONLY.length&&!ONLY.includes(rec.point)){rec.detail="(no fault here: FIJ_ONLY)";if(tap)await tap(X.page);if(other)await other();return;}
  // A tap the fault blocks (an overlay over the button, a dead page) is what the player sees too: it is recorded, and the
  // settle step taps again once the path forward is back.
  const runTap=async page=>{if(!tap)return;try{await tap(page);}catch(e){rec.tapBlocked=String(e.message).split("\n")[0].slice(0,160);}
    // FIJ_AFTER_LAND=1: the fault waits until the write is in the database (the page has not moved on yet).
    if(process.env.FIJ_AFTER_LAND==="1"&&rec.landed){const until=Date.now()+15000;while(Date.now()<until&&!(await rec.landed().catch(()=>false)))await sleep(100);rec.detail+=" (after the write landed)";}};
  const runOther=async()=>{if(other)await other();};
  switch(FAULT){
    case "none":await runTap(X.page);await runOther();break;
    // r100 (B6's one-off stall): at season-commit the waiting phone's Season Commit authority listener goes silent (attached,
    // no error, nothing delivered) while the rival locks the season. CONFIRM SEASON must still show within 20 s, by a read.
    // Run with FIJ_PHONE=nik (the waiting phone). Every other point plays without a fault.
    case "silentcommit":{
      if(rec.point!=="season-commit"||tap){rec.detail="(no fault here: silentcommit hits the waiting phone at season-commit)";await runTap(X.page);await runOther();break;}
      // The stall B6 saw needs this state on the waiting phone: the budget layer's one wait listener is healthy (so Season Commit's
      // timers are held back; in a normal run it watches the commit itself) and a listener on the commit has delivered a server copy.
      const state=()=>X.page.evaluate(()=>{const s=window.CareerModeFirestoreBudget?.stats?.()||{};return {watching:String(s.watching||""),healthy:s.watchHealthy===true,served:window.__fijCommitServed||0};}).catch(()=>({watching:"",healthy:false,served:0}));
      let before=await state();const until=Date.now()+45000;
      while(Date.now()<until&&!(before.healthy&&before.served>0)){await sleep(500);before=await state();}
      rec.silentState=before;const reached=before.healthy&&before.served>0;rec.silentStateReached=reached;
      rec.checks.push({id:"silentcommit.state",phone:X.user,pass:reached,detail:reached?undefined:`state not reached in 45 s: ${JSON.stringify(before)}`});
      await X.page.evaluate(()=>{window.__fijSilenced=0;window.__fijSilentCommits=true;}).catch(()=>{});
      await runOther();const t0=Date.now();let label="";
      while(Date.now()-t0<90000){label=await X.page.evaluate(()=>document.getElementById("sharedSeasonCommitAction")?.textContent||"").catch(()=>"");if(label==="CONFIRM SEASON"||label==="SEASON CONFIRMED ✓")break;await sleep(250);}
      const waited=Date.now()-t0,held=await X.page.evaluate(()=>window.__fijSilenced||0).catch(()=>-1);
      await X.page.evaluate(()=>{window.__fijSilentCommits=false;}).catch(()=>{});
      rec.detail=`commit listeners silent (${reached?`wait listener healthy on ${before.watching}, ${before.served} commit listener(s) served`:`state not reached: ${JSON.stringify(before)}`}); "${label}" after ${Math.round(waited/1000)} s, ${held} deliveries held back`;rec.silentWaitMs=waited;rec.silenced=held;
      const shown=label==="CONFIRM SEASON"||label==="SEASON CONFIRMED ✓";
      rec.checks.push({id:"silentcommit.prompt",phone:X.user,pass:shown&&waited<=20000,detail:shown&&waited<=20000?undefined:`${X.user} saw "${label}" ${Math.round(waited/1000)} s after the rival's lock (limit 20 s), ${held} deliveries held back`});
      break;
    }
    // r101 (hunt H1 lead, Nik's card 2026-12-01 "Add the backup check"): at season-results the phone that confirmed first and
    // waits has its listeners on the season's shared results silenced (attached, no error, nothing delivered) while the rival
    // confirms. "BOTH MANAGERS CONFIRMED" must still show within 20 s, by a read. FIJ_SILENT_HOLD_S=<seconds> first holds the
    // silent wait that long before the rival confirms and records the waiting phone's reads in it (the backup check's cost).
    // The fault phone is the waiting one here (resultsWithFaults). Every other point plays without a fault.
    case "silentresults":{
      if(rec.point!=="season-results"||tap){rec.detail="(no fault here: silentresults hits the waiting phone at season-results)";await runTap(X.page);await runOther();break;}
      const state=()=>X.page.evaluate(()=>{const s=window.CareerModeFirestoreBudget?.stats?.()||{};return {watching:String(s.watching||""),healthy:s.watchHealthy===true,served:window.__fijResultsServed||0};}).catch(()=>({watching:"",healthy:false,served:0}));
      let before=await state();const until=Date.now()+45000;
      while(Date.now()<until&&!(before.healthy&&before.served>0&&/\/seasonResults\/season_\d+$/.test(before.watching))){await sleep(500);before=await state();}
      rec.silentState=before;const reached=before.healthy&&before.served>0&&/\/seasonResults\/season_\d+$/.test(before.watching);rec.silentStateReached=reached;
      rec.checks.push({id:"silentresults.state",phone:X.user,pass:reached,detail:reached?undefined:`state not reached in 45 s: ${JSON.stringify(before)}`});
      await X.page.evaluate(()=>{window.__fijSilenced=0;window.__fijSilentResults=true;}).catch(()=>{});
      const holdS=Number(process.env.FIJ_SILENT_HOLD_S||0);
      if(holdS>0){
        const from=meter.events.length;await sleep(holdS*1000);
        const ev=meter.events.slice(from).filter(e=>e.user===X.account||e.user===X.user);rec.holdS=holdS;rec.holdReads=readsOf(ev);
        try{const B=require("./support/billed-meter.cjs");const t=B.price(B.loadModel(),ev);rec.holdBilled=t.billed!=null?t.billed:t.docReads+t.rulesReads;}catch(e){rec.holdBilledError=String(e.message).slice(0,120);}
        console.log(`SILENT HOLD ${X.user}: ${holdS} s silent wait, ${rec.holdReads} document reads (billed ${rec.holdBilled??"?"})`);
      }
      await runOther();const t0=Date.now();let heading="";
      while(Date.now()-t0<90000){heading=await reviewHeading(X.page);if(heading==="BOTH MANAGERS CONFIRMED")break;await sleep(250);}
      const waited=Date.now()-t0,held=await X.page.evaluate(()=>window.__fijSilenced||0).catch(()=>-1);
      await X.page.evaluate(()=>{window.__fijSilentResults=false;}).catch(()=>{});
      rec.detail=`results listeners silent (${reached?`wait listener healthy on ${before.watching}, ${before.served} results listener(s) served`:`state not reached: ${JSON.stringify(before)}`}); "${heading}" after ${Math.round(waited/1000)} s, ${held} deliveries held back${holdS>0?`; ${holdS} s hold: ${rec.holdReads} reads, billed ${rec.holdBilled??"?"}`:""}`;rec.silentWaitMs=waited;rec.silenced=held;
      // Within the wait's first 3 minutes the wait check reads every 15 s (limit 20 s); after a hold past them, every 60 s (limit 65 s).
      const shown=heading==="BOTH MANAGERS CONFIRMED",limit=holdS*1000>=180000?65000:20000;
      rec.checks.push({id:"silentresults.prompt",phone:X.user,pass:shown&&waited<=limit,detail:shown&&waited<=limit?undefined:`${X.user} saw "${heading}" ${Math.round(waited/1000)} s after the rival's confirm (limit ${limit/1000} s), ${held} deliveries held back`});
      break;
    }
    case "network":{
      const s=NETWORK_S[i%NETWORK_S.length];rec.detail=`offline ${s}s`;
      // The tap first, then the network drops at once: the write is in flight (it may or may not reach the server).
      await runTap(X.page);await runOther();await X.context.setOffline(true);await sleep(s*1000);await X.context.setOffline(false);break;
    }
    case "lock":{
      const s=LOCK_S[i%LOCK_S.length];rec.detail=`locked ${s}s`;
      await runTap(X.page);await setHidden(X.page,true);
      let cdp=null;try{cdp=await X.context.newCDPSession(X.page);await cdp.send("Page.setWebLifecycleState",{state:"frozen"});}catch(e){rec.detail+=` (freeze unavailable: ${String(e.message).split("\n")[0]})`;}
      await runOther();await sleep(s*1000);
      try{if(cdp){await cdp.send("Page.setWebLifecycleState",{state:"active"});await cdp.detach();}}catch(_e){}
      await setHidden(X.page,false);break;
    }
    case "evict":rec.detail="hidden, then reloaded";await runTap(X.page);await setHidden(X.page,true);await runOther();await sleep(4000);await X.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});break;
    case "reload":rec.detail="reload right after the tap";await runTap(X.page);await X.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});await runOther();break;
    case "tabkill":rec.detail="tab closed, app reopened";await runTap(X.page);await runOther();await reopenTab(X);break;
    case "tapkill":{
      // B3 (W3 tap memory proof): at the six shared taps the write is held back (every commit of this phone fails), the tab is
      // killed right after the tap, the app reopened and the hold lifted. The manager never taps the write again, only
      // navigation (sign in, CONTINUE SHOWDOWN, replay steps): the noted tap must land by itself (check tapmemory.noRetap).
      // Elsewhere it is a plain tab kill. FIJ_TAPKILL_RELOAD=1 reloads the same tab instead.
      if(!rec.landed||!tap||!W3_TAPS.has(rec.point)){rec.detail="tab closed, app reopened (no W3 tap here)";await runTap(X.page);await runOther();await reopenTab(X);break;}
      const hold=route=>route.abort("failed");
      await X.context.route(COMMIT_RE,hold);
      await runTap(X.page);await runOther();await sleep(2000);
      rec.landedBeforeKill=await rec.landed().catch(()=>null);
      const noted=await X.page.evaluate(()=>localStorage.getItem("cms.tapMemory.v1")).catch(()=>null);
      const RELOAD=process.env.FIJ_TAPKILL_RELOAD==="1";
      if(RELOAD)await X.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});else await reopenTab(X);
      await X.context.unroute(COMMIT_RE,hold).catch(()=>{});
      rec.detail=`write held, ${RELOAD?"same tab reloaded":"tab killed, app reopened"} (landed before: ${rec.landedBeforeKill}; note: ${noted?"yes":"none"}), no re-tap`;
      await signInAgain(X);
      const until=Date.now()+90000;let landedAt=null;const taps=[];
      while(Date.now()<until){
        if(await rec.landed().catch(()=>false)){landedAt=Date.now();break;}
        const label=await X.page.evaluate(nav=>{const re=new RegExp(nav.src,"i"),bad=new RegExp(nav.bad,"i");const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden"&&!e.disabled;
          for(const b of document.querySelectorAll("button")){const t=(b.textContent||"").replace(/\s+/g," ").trim();if(!vis(b)||bad.test(t)||!re.test(t))continue;if(/PLAYER/i.test(t)&&!t.toUpperCase().includes(nav.me))continue;b.click();return t.slice(0,40);}
          return "";},{src:TAPKILL_NAV.source+"|^"+NAMES[X.account]+" · PLAYER|CONTINUE SHOWDOWN",bad:TAPKILL_WRITE.source,me:NAMES[X.account].toUpperCase()}).catch(()=>"");
        if(label&&taps[taps.length-1]!==label)taps.push(label);
        await sleep(1500);
      }
      rec.tapMemory={landedBeforeKill:rec.landedBeforeKill,landedWithoutRetap:Boolean(landedAt),navTaps:taps};
      console.log(`NOTE ${rec.point} tapkill: landed before kill ${rec.landedBeforeKill}, landed with no re-tap ${Boolean(landedAt)}; navigation ${JSON.stringify(taps)}`);
      break;
    }
    case "coldoffline":{
      const s=NETWORK_S[i%NETWORK_S.length];rec.detail=`tab closed, cold start offline ${s}s`;
      await runTap(X.page);await runOther();await reopenTab(X,{offline:true});await sleep(s*1000);await X.context.setOffline(false);break;
    }
    case "twotabs":{
      // The app opened again in a second tab on the same phone (same localStorage; a new tab signs in again). A window.open
      // tab never finished SIGN IN WITH GOOGLE in this harness (see the report), so the second tab is a plain new tab.
      const second=await X.context.newPage();await preparePage(X,second);
      await second.goto(urlFor(X.account),{waitUntil:"domcontentloaded",timeout:20000}).catch(()=>{});await waitLoaded(second);
      X.extra.push(second);
      const writeIn=(SECOND_TAB_WRITES?SECOND_TAB_WRITES[i%SECOND_TAB_WRITES.length]:i%2===0)?second:X.page;rec.detail=`second tab open; the write tapped in the ${writeIn===second?"second":"first"} tab`;
      // The tab that writes gets back into the game first (a new tab opens on Showdown Home).
      if(tap)await drive(X,tap.ready||(async()=>true),{page:writeIn,timeout:120000,label:`${rec.point} (tab ready)`,firstTaps:tap.prep||null});
      await runTap(writeIn);await runOther();
      break;
    }
    case "swap":rec.detail="tap, then a fresh browser (empty storage): the same manager signs in and carries on";await runTap(X.page);await runOther();rec.swapped=true;
      // B3: W2 is the swap AFTER the write landed (a write lost before it landed is W3's tap memory, proven by tapkill).
      swapBeforeLand=false;
      if(rec.landed){const until=Date.now()+15000;let ok=false;while(Date.now()<until&&!(ok=await rec.landed().catch(()=>false)))await sleep(100);swapBeforeLand=!ok;rec.detail+=ok?" (after the write landed)":" (the write had NOT landed after 15 s: a lost tap, W3's case)";}else await sleep(2500);rec.detail+=` (signed in as ${await swapDevice(ctx,X)})`;break;
    case "skew":{
      const ms=(SKEW_FAST[i%SKEW_FAST.length]?1:-1)*SKEW_MS;rec.detail=`the phone's clock ${ms>0?"5 min fast":"5 min slow"}`;
      try{await skewClock(X,ms);}catch(e){rec.detail+=` (clock: ${String(e.message).split("\n")[0]})`;}
      Object.defineProperty(rec,"release",{configurable:true,writable:true,value:async()=>{await skewClock(X,0).catch(()=>{});}});
      await runTap(X.page);await runOther();break;
    }
    case "lostreply":{
      // r100 W9 lostreply: the tap's transaction commit reaches the database and lands, but its answer never reaches the
      // phone (the connection drops on the way back). The SDK retries the transaction, which now finds its own write: the
      // replay path of every commit guard (an idempotent answer, never a refusal or a second write). Plain writes (the
      // Write stream) are not touched; a point with no transaction commit in 15 s says so.
      let hits=0;
      const drop=async route=>{if(hits>0)return route.continue();hits+=1;try{await route.fetch();}catch(_e){}await route.abort("connectionreset").catch(()=>{});};
      await X.context.route(COMMIT_RE,drop);
      // When the rival writes (the fault phone only follows), the rival's tap goes first and the window is the fault phone's own
      // follow-up commit, if any.
      try{await runTap(X.page);if(!tap)await runOther();const until=Date.now()+15000;while(!hits&&Date.now()<until)await sleep(250);}
      finally{await X.context.unroute(COMMIT_RE,drop).catch(()=>{});}
      if(process.env.FIJ_LOSTREPLY_PROBE==="1")console.log(`LOSTREPLY_PROBE ${rec.point} writer=${X.user} hits=${hits}`);
      rec.detail=hits?"the commit landed, its answer was lost":"no transaction commit from this phone in 15 s (plain write)";
      Object.defineProperty(rec,"lostReplyHits",{configurable:true,writable:true,enumerable:false,value:hits});
      if(tap)await runOther();break;
    }
    case "listener":{
      rec.detail="the live listener dies (Listen stream refused) until both phones settle";
      let refused=0;const refuse=route=>{refused+=1;return route.abort("failed");};await X.context.route(LISTEN_RE,refuse);
      // The stream already open would keep delivering (a route only sees new requests, Codex on #1579): a 300 ms network blip
      // cuts every open connection, and the Listen stream's reconnects then meet the refusal. The point fails if none did.
      await X.context.setOffline(true);await sleep(300);await X.context.setOffline(false);
      Object.defineProperty(rec,"listenRefused",{configurable:true,value:()=>refused});
      Object.defineProperty(rec,"release",{configurable:true,writable:true,value:async()=>{await X.context.unroute(LISTEN_RE,refuse).catch(()=>{});}});
      Object.defineProperty(rec,"releaseAfterSettle",{configurable:true,writable:true,value:true});
      await runTap(X.page);await runOther();break;
    }
    case "double":{
      const kind=DOUBLE_KIND[i%DOUBLE_KIND.length],Y=X===ctx.daniel?ctx.nik:ctx.daniel;
      await runTap(X.page);await runOther();
      const done=await Promise.all([hitAfterTap(kind,X,i,rec),hitAfterTap(kind,Y,i+1,rec)]);
      rec.detail=`both phones: ${kind} (${done.join("; ")})`;break;
    }
    case "quota":{
      rec.detail="RESOURCE_EXHAUSTED on reads and writes, then the next day (clock +11 min)";
      // The SDK retries a refused transaction a few times with back-off before it gives up with resource-exhausted, so the
      // limit stays on long enough for the app's own pause to trip (html[data-firestore-quota=paused]).
      await quotaOn(X);await runTap(X.page);await runOther();
      const quotaUntil=Date.now()+Number(process.env.FIJ_QUOTA_MS||30000);
      while(Date.now()<quotaUntil&&!rec.pausedShown){rec.pausedShown=await X.page.evaluate(()=>document.documentElement.dataset.firestoreQuota==="paused").catch(()=>false);if(!rec.pausedShown)await sleep(1000);}
      if(rec.pausedShown)await sleep(3000);
      await quotaOff(X);
      // The next day. Once per run (season-results) the page stays open overnight: the clock jumps 11 minutes, so the app's own
      // 10-minute pause ends by itself. Everywhere else the phone evicted the page overnight and the player opens the app again
      // (a reload; the pause lives in page memory). Only one jump per run: the emulator's clock cannot jump with it, and an
      // hour of skew would expire the Auth token on the phone only (a harness artefact, not the game).
      if(rec.point==="season-results"){
        rec.detail=rec.detail.replace("then the next day","then the next day with the page kept open");
        try{if(!X.clockInstalled){await X.context.clock.install();X.clockInstalled=true;}await X.context.clock.fastForward("11:00");X.clockBack=true;}catch(e){rec.detail+=` (clock: ${String(e.message).split("\n")[0]})`;}
        // Phoenix B2: the clock goes back to the real time right after this point's checks (writePoint, clock.back): a phone clock
        // corrected backwards with the page open. clockAhead stays as the epilogue's safety net (newShowdown puts it right).
        X.clockAhead=true;
      }else{rec.detail=rec.detail.replace("then the next day (clock +11 min)","then the next day (the app opened again)");await X.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});}
      break;
    }
  }
}
async function closeExtraTabs(X){for(const p of X.extra.splice(0))await p.close({runBeforeUnload:false}).catch(()=>{});}

// ---------------------------------------------------------------------------------------------------------------------------
// Reads in a window after recovery
// ---------------------------------------------------------------------------------------------------------------------------
const readsOf=(events,user)=>events.filter(e=>e.k==="read"&&(!user||e.user===user)).reduce((a,e)=>a+(Number(e.n)||0),0);

// ---------------------------------------------------------------------------------------------------------------------------
// One write point: the fault around the write, the path forward on both phones, then the convergence checks.
// ---------------------------------------------------------------------------------------------------------------------------
async function writePointCore(ctx,point,{writer,tap,ready,prep=null,other=null,settle,checks,landed=null}){
  pointNow=point;
  // tapkill proves W3 tap memory on the phone that writes, so at a W3 point it always faults the writer (any seed, any phone mode).
  // lostreply drops the answer of the writer's own commit, so it always faults the phone that waits on that answer (Codex on
  // #1579: with the alternating phone, an odd seed faulted the follower at season-commit and season-ack, and nothing was tested).
  const X=writer&&(FAULT==="tapkill"&&W3_TAPS.has(point)||FAULT==="lostreply")?writer:faultPhone(ctx),rec={point,phone:X.user,writer:writer?writer.user:"auto",fault:FAULT,pass:false,checks:[],detail:""};
  Object.defineProperty(rec,"landed",{value:landed,enumerable:false});
  console.log(`POINT ${point}: ${FAULT} on ${X.user}${writer?` (writer ${writer.user})`:""}`);
  const startIdx=meter.events.length,started=Date.now();X.swapSeen=[];
  const check=async(m,id,ok,detail,page)=>{rec.checks.push({id,phone:m?m.user:"both",pass:Boolean(ok),detail:ok?undefined:String(detail).slice(0,800)});if(!ok)await problem(m,id,detail,page);return Boolean(ok);};
  try{
    // The writer reaches the write's screen first (both phones are already there in the normal flow).
    // prep: the taps that bring a tab to the write's screen when the generic path forward cannot (Settings for END SHOWDOWN
    // and UNPAIR): the twotabs second tab is a fresh tab that has never had them (Codex on #1579). They run before the
    // generic path forward, which would otherwise tap CONTINUE SHOWDOWN on Home and take the tab back into the game.
    if(writer&&ready)await drive(writer,ready,{timeout:120000,label:`${point} (ready)`,firstTaps:prep});
    const tapFn=writer?Object.assign(page=>tap(page),{ready,prep}):null;
    if(writer&&writer!==X){
      // The fault hits the phone that does not write, while the other one writes.
      await inject(ctx,X,null,async()=>{try{await tap(writer.page);}catch(e){rec.tapBlocked=String(e.message).split("\n")[0].slice(0,160);}},rec);
    }else if(writer){await inject(ctx,X,tapFn,other,rec);}
    else{await inject(ctx,X,null,other,rec);}
    // lostreply proves nothing on the follower: the fault must sit on the writer, and at a point whose write is a transaction
    // commit the dropped answer must have happened (LOSTREPLY_TXN, measured on the fault-free journey).
    // FIJ_ONLY replays fault only the listed points; the others run fault-free, so neither check applies there (Codex on #1627).
    if(FAULT==="lostreply"&&writer&&(!ONLY.length||ONLY.includes(point))){
      await check(X,"lostreply.onWriter",X===writer,`the lost reply was injected on ${X.user}, but ${writer.user} writes ${point}`);
      if(LOSTREPLY_TXN.has(point))await check(X,"lostreply.dropped",rec.lostReplyHits>0,`${point} is a transaction commit, but no commit answer from ${X.user} was dropped (${rec.detail})`);
    }
    if(FAULT==="tapkill"&&rec.tapMemory)await check(X,"tapmemory.noRetap",rec.tapMemory.landedWithoutRetap||rec.tapMemory.landedBeforeKill===true,`the held ${point} tap did not land by itself after the tab was killed (navigation ${JSON.stringify(rec.tapMemory.navTaps)})`);
    // Both phones take their path forward and settle on the step's next state (re-tapping the write if it never landed). A
    // second tab (twotabs) settles at the same time: its next state can need the rival's move (B2 on #1579: league-ball).
    const recoveredAt=Date.now();
    const settleMs={};
    await Promise.all([...[ctx.daniel,ctx.nik].map(m=>settle(m,m.page).catch(async e=>{await check(m,e.stuck?"stuck":"settle",false,e.message,e.page);}).finally(()=>{settleMs[m.user]=Date.now()-recoveredAt;})),
      ...(FAULT==="twotabs"?X.extra.map(p=>settle(X,p).catch(async e=>{await check(X,"twotabs.second",false,`second tab: ${e.message}`,p);})):[])]);
    rec.recoverMs=Date.now()-recoveredAt;rec.settleMs=settleMs;
    if(rec.listenRefused)await check(X,"listener.cut",rec.listenRefused()>0,"no Listen request was refused: the fault never took the listener down");
    if(rec.swapped)await check(X,"swap.straightBack",!X.swapSeen.length,`the fresh device showed steps he already played: ${X.swapSeen.join("; ")}`);
    // listener: the stream comes back once both phones settled without it (their rival's move had to arrive another way).
    if(rec.releaseAfterSettle&&rec.release){const release=rec.release;rec.release=null;await release();}
    if(rec.recoverMs>SLOW_SETTLE_MS){const slow={point,fault:FAULT,ms:rec.recoverMs,settleMs};report.slowSettles.push(slow);
      console.log(`SLOW settle ${point}: ${Math.round(rec.recoverMs/1000)} s (${Object.entries(settleMs).map(([u,ms])=>`${u} ${Math.round(ms/1000)} s`).join(", ")})`);
      if(process.env.GITHUB_STEP_SUMMARY)try{fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,`- Slow settle (speed lead): ${point} under ${FAULT} took ${Math.round(rec.recoverMs/1000)} s (${Object.entries(settleMs).map(([u,ms])=>`${u} ${Math.round(ms/1000)} s`).join(", ")})\n`);}catch{}}
    if(FAULT==="twotabs"){
      // Both tabs converge: a tab that has not drawn the newest step yet gets up to 30 s, like a player glancing back at it.
      for(const p of X.extra){let a,b;const until=Date.now()+30000;do{a=await stepState(X,X.page);b=await stepState(X,p);if(sameShowdownState(a,b))break;await sleep(1000);}while(Date.now()<until);await check(X,"twotabs.same",sameShowdownState(a,b),`tab 1 ${JSON.stringify(a)} vs tab 2 ${JSON.stringify(b)}`,p);}
      await closeExtraTabs(X);
    }
    if(checks)await checks(check,X);
    // Phoenix B2 (B1's quota leg, seed 4181106201): right after this point the phone's clock is put back to the real time while the
    // page stays open (a phone clock corrected backwards). The page's own pause and windows must not come back with it: the
    // budget is not paused again, and the next step (Season Commit) goes on, which used to sit on a dead CHECK AGAIN.
    // The check counts only when the pause really ran and its end is still ahead of the clock put back (the case that stuck).
    if(X.clockBack){X.clockBack=false;rec.detail+=", then the clock put back";
      try{await X.context.clock.setSystemTime(Date.now());X.clockAhead=false;}catch(e){rec.detail+=` (clock back: ${String(e.message).split("\n")[0]})`;}
      await sleep(3000);const q=await X.page.evaluate(()=>{const st=window.CareerModeFirestoreBudget?.state?.();return {paused:document.documentElement.dataset.firestoreQuota==="paused"||st?.paused===true,mark:document.documentElement.dataset.firestoreQuota||null,state:st||null,now:Date.now(),perf:Math.round(performance.now())};}).catch(()=>null);
      await check(X,"clock.back",rec.pausedShown===true&&Boolean(q&&q.state&&q.state.until>q.now)&&q.paused===false,`${X.user}'s budget after the clock went back (pause shown: ${rec.pausedShown===true}): ${JSON.stringify(q)}`);}
    // skew: the clock is put right once the point's checks are done.
    if(rec.release){const release=rec.release;rec.release=null;await release();}
    // Reads: the 60 s after recovery on the faulted phone (both phones idle on the step's next screen).
    // Steady state: 10 s for the catch-up reads after recovery, then the window.
    await sleep(Number(process.env.FIJ_READ_SETTLE_MS||10000));
    const from=meter.events.length;await sleep(Number(process.env.FIJ_READ_WINDOW_MS||20000));
    const win=meter.events.slice(from),perMin=readsOf(win,X.account)/(Number(process.env.FIJ_READ_WINDOW_MS||20000)/60000);
    rec.readsAfter=Math.round(perMin);rec.readsPoint=readsOf(meter.events.slice(startIdx));
    await check(X,"reads",perMin<=READS_PER_MIN,`${Math.round(perMin)} document reads/min on ${X.user} after recovery (limit ${READS_PER_MIN})`);
  }catch(error){await check(X,error.stuck?"stuck":"fatal",false,error.message);}
  finally{if(rec.release){const release=rec.release;rec.release=null;await release().catch(()=>{});}}
  rec.ms=Date.now()-started;rec.pass=rec.checks.length>0&&rec.checks.every(c=>c.pass);
  report.points.push(rec);writeReport();
  console.log(`RESULT ${point}: ${rec.pass?"PASS":"FAIL"} (${FAULT} on ${X.user}${rec.detail?`, ${rec.detail}`:""}${rec.tapBlocked?", tap blocked":""}; recovered in ${Math.round((rec.recoverMs||0)/1000)} s, ${rec.readsPoint??"?"} reads, ${rec.readsAfter??"?"}/min after)`);
  pointIndex+=1;
  if(!rec.pass&&rec.checks.some(c=>!c.pass&&(c.id==="stuck"||c.id==="fatal"||c.id==="settle")))throw new Error(`journey cannot continue after ${point}`);
  return rec;
}
// Two tabs show the same Showdown state when they agree, or when one holds season N acknowledged (its CONTINUE screen) and the
// other already opened season N+1 (a tab opened after the acknowledgement resumes there).
function sameShowdownState(a,b){
  if(JSON.stringify(a)===JSON.stringify(b))return true;
  // After the terminal close both tabs agree the Showdown is over whether one sits on the Champion screen (Showdown complete)
  // and the other on Home (No Showdown live, its pair let go there). The Champion screen writes "Showdown Complete"
  // (productionSharedMultiSeasonProgression.js) and Home writes "Showdown complete" (menuExperience.js): both count.
  const over=s=>/^(Showdown complete|No Showdown live)$/i.test(String(s?.season||"").trim());
  // The same holds at every point once no Showdown is live (terminal close, END SHOWDOWN, sacked, UNPAIR): a tab that played the
  // ended Showdown may still hold its last transfer/commit phase in memory while a tab opened later holds none; neither is shown
  // with no Showdown live, and the next Showdown's start clears both (the home-join point checks that).
  if(over(a)&&over(b))return true;
  const n=s=>Number((/Season (\d+)/.exec(s?.season||"")||[])[1]||0);
  const [lo,hi]=n(a)<=n(b)?[a,b]:[b,a];
  return n(hi)===n(lo)+1&&lo?.commit==="ACKNOWLEDGED"&&(hi?.transfer===null||hi?.transfer==="NOT_STARTED");
}
async function stepState(m,page){
  return page.evaluate(()=>{
    const t=window.CareerModeProductionSharedTransferChallenge?.getState?.(),c=window.CareerModeProductionSharedSeasonCommit?.getState?.();
    return {season:document.getElementById("seasonIndicator")?.textContent||"",transfer:t?.state?.phase||null,commit:c?.phase||null};
  }).catch(()=>null);
}

// ---------------------------------------------------------------------------------------------------------------------------
// The journey
// ---------------------------------------------------------------------------------------------------------------------------
async function signIn(m,label){
  await m.page.locator("#newShowdown").click();
  await btn(m.page,"SIGN IN WITH GOOGLE").click({timeout:30000});
  await m.page.getByRole("button",{name:new RegExp(`^${label} · PLAYER`,"i")}).click({timeout:30000});
  await m.page.waitForFunction(text=>document.getElementById("onlinePlayerIdentityBadge")?.textContent===text,label.toUpperCase(),{timeout:30000});
  await m.page.waitForFunction(()=>{const s=window.CareerModePersistentNikDanielPair?.getState?.();return Boolean(s&&s.initialized===true&&s.busy===false);},null,{timeout:30000});
  await backHome(m);
}
async function backHome(m){
  const until=Date.now()+20000;
  while(Date.now()<until){
    if(await visible(m.page,"#mainMenu"))return true;
    if(await gazette.tapGazetteIfShown(m.page)){await sleep(500);continue;}
    for(const label of [/^\s*(SHOWDOWN HOME|BACK TO HOME|BACK TO MAIN MENU|BACK TO SHOWDOWN HOME)\s*$/i,/^\s*HOME\s*$/i,/^\s*BACK\s*$/i]){const b=m.page.locator("button:visible").filter({hasText:label}).first();if(await b.count()){await b.click({timeout:5000}).catch(()=>{});break;}}
    await sleep(500);
  }
  return false;
}
const pairPanel=m=>m.page.locator("#connectPlayersScreen #persistentNikDanielPairPanel");
async function startAndJoin(daniel,nik,length){
  await backHome(daniel);
  await daniel.page.locator("#newShowdown").click({timeout:30000});
  await daniel.page.locator("#createShowdown").waitFor({state:"visible",timeout:30000});
  await daniel.page.locator("#roundAmount").selectOption(String(length));
  await daniel.page.locator("#startShowdown").click({timeout:30000});
  await pairPanel(daniel).locator("code").waitFor({timeout:30000});
  const code=(await pairPanel(daniel).locator("code").innerText()).trim();
  await backHome(nik);
  await nik.page.locator("#newShowdown").click();
  await nik.page.waitForFunction(()=>{const s=window.CareerModePersistentNikDanielPair?.getState?.();return Boolean(s&&s.busy===false&&s.status==="unpaired");},null,{timeout:30000});
  await sleep(500);
  await pairPanel(nik).locator("#persistentNikDanielPairCode").fill(code);
  await pairPanel(nik).getByRole("button",{name:"JOIN DANIEL'S SHOWDOWN",exact:true}).click();
  const rivalryId=code.replace(/^CMS17R?-/,"");
  for(const m of [daniel,nik])await m.page.waitForFunction(id=>{const s=window.CareerModePersistentNikDanielPair?.getState?.();return Boolean(s&&s.connectionState==="active"&&s.rivalryId===id);},rivalryId,{timeout:45000});
  return rivalryId;
}
async function fillCombo(page,id,value,timeout){await page.locator(`#${id}`).fill(value,timeout?{timeout}:undefined);await page.waitForFunction(fieldId=>Boolean(document.getElementById(fieldId)?.dataset.canonicalId),id,{timeout:5000});}
const tcState=page=>page.evaluate(()=>window.CareerModeProductionSharedTransferChallenge?.getState?.()||null).catch(()=>null);
const onTransfer=async page=>await visible(page,"#transferChallenge")&&!(await page.locator("#sqStage, #rrStage, #rrStepPanel, #igStage, #igStepPanel").count());
const atPrime=async page=>await visible(page,"#igStage")||await visible(page,"#igStepPanel");
// Phoenix B2: the Prime Pack itself (or its waiting card), not its "could not load" card: after a network cut the phone gets
// there by itself.
const primeLoaded=async page=>await visible(page,"#igStage")||await visible(page,"#igStepPanel")&&!/could not load/i.test(await page.locator("#igStepPanel").innerText().catch(()=>""));
const primeState=async page=>{const f=page.frames().find(fr=>/\/icon-guess\//.test(fr.url()));return f?await f.evaluate(()=>window.__ig?.state?.()||null).catch(()=>null):null;};
const transferPhase=page=>page.evaluate(()=>document.getElementById("transferChallenge")?.dataset.transferPhase||"").catch(()=>"");
const seasonIs=(page,k,total)=>page.evaluate(v=>document.getElementById("seasonIndicator")?.textContent===v,`Season ${k} / ${total}`).catch(()=>false);

async function main(){
  fs.rmSync(SHOT_DIR,{recursive:true,force:true});
  await loadComposedRules();
  let server=null;
  if(!process.env.CMS_BASE_URL){server=spawn(process.execPath,[path.join(ROOT,"tests/support/static-server.cjs")],{stdio:"ignore",env:{...process.env,CMS_TEST_PORT:String(APP_PORT)}});await sleep(800);}
  const runtime=await resolveChromiumRuntime();
  const browser=await chromium.launch({executablePath:runtime.executablePath,headless:true,args:runtime.args});
  const ctx={};let rivalryId=null;
  try{
    ctx.browser=browser;ctx.daniel=await openManager(browser,"daniel");ctx.nik=await openManager(browser,"nik");
    const {daniel,nik}=ctx;const both=[daniel,nik];
    await signIn(daniel,"Daniel");await signIn(nik,"Nik");
    rivalryId=await startAndJoin(daniel,nik,TOTAL);report.rivalryId=rivalryId;ctx.rivalryId=rivalryId;
    const R=p=>`rivalries/${rivalryId}/${p}`;
    // League wheel and the club draw's deal (Daniel's device, by itself), no fault.
    for(const m of both)await m.page.locator("#leagueWheelScreen").waitFor({state:"visible",timeout:45000});
    seasonNow=1;
    await leagueBallPoint(ctx);
    for(const m of both)await m.page.locator("#clubWheelScreen").waitFor({state:"visible",timeout:120000});
    for(const m of both)await clubDraw.waitStop(m.page,120000);
    const careerOverlay=page=>visible(page,"#productionSharedCareerStartOverlay");
    // R94-02: each manager's confirm is his STOP (the stop is computed at the tap, saved on the phone, and sent again after a
    // fault until Firebase holds it; the ball never rests before that).
    const stopBtn=page=>page.locator("#continueClubAssignment").filter({hasText:/^\s*STOP\s*$/});
    const confirmTap=page=>clickIf(page,stopBtn(page));
    seasonNow=1;
    // --- setup-confirm: Daniel confirms (no fault), then the fault phone's confirm completes the setup (revision 6).
    {
      const X=faultPhone(ctx),first=X===daniel?nik:daniel;
      await confirmTap(first.page);await sleep(1500);
      // tabkill here is "the tab closed after STOP, before Firebase holds the stop" (limits study note 3): the confirm's commit
      // is held back on that phone, the stop must already be saved on the device (localStorage), the tab closes, and the
      // reopened app must send that same stop, never offer a new spin. The hold is lifted once the old tab is gone.
      const role=X===daniel?"playerOne":"playerTwo",slot=`careerModeShowdown.clubDrawStop.v1:${rivalryId}:${role}`;
      const COMMIT=new RegExp(`^${FIRESTORE.replace(/[.:/]/g,"\\$&")}/.*:commit`),holdCommits=route=>route.abort("failed");
      let heldBack=null;
      const tapStop=async page=>{
        if(FAULT!=="tabkill"||heldBack)return stopBtn(page).first().click({timeout:10000});
        heldBack={stop:null,landedBefore:null,released:false};await X.context.route(COMMIT,holdCommits);
        await stopBtn(page).first().click({timeout:10000});
        const until=Date.now()+10000;
        while(Date.now()<until&&heldBack.stop===null){const v=await page.evaluate(k=>localStorage.getItem(k),slot).catch(()=>null);try{const o=JSON.parse(v||"null");if(o&&Number.isInteger(o.stop))heldBack.stop=o.stop;}catch(_e){}if(heldBack.stop===null)await sleep(100);}
        const s=docData(await admin(R("sharedSetup/authoritative")));heldBack.landedBefore=Boolean(s&&Array.isArray(s.confirmedRoles)&&s.confirmedRoles.includes(role));
      };
      await writePoint(ctx,"setup-confirm",{writer:X,ready:async page=>await stopBtn(page).first().isVisible()&&await stopBtn(page).first().isEnabled(),tap:tapStop,
        settle:async(m,page)=>{if(heldBack&&!heldBack.released){heldBack.released=true;await X.context.unroute(COMMIT,holdCommits).catch(()=>{});}return drive(m,careerOverlay,{page,label:"Career Start",stepTaps:p=>confirmTap(p).then(x=>x?"confirm":"")});},
        checks:async(check)=>{const s=docData(await admin(R("sharedSetup/authoritative")));await check(null,"db.setup",s&&s.phase==="SHOWDOWN_CONFIRMED"&&s.revision===6&&Array.isArray(s.stops)&&s.stops.length===2,`sharedSetup ${JSON.stringify(s&&{phase:s.phase,revision:s.revision,stops:s.stops})}`);
          if(heldBack){
            const kept=s&&Array.isArray(s.stops)?s.stops[s.confirmedRoles.indexOf(role)]:null;
            await check(X,"draw.tabClosedBeforeAccept",heldBack.stop!==null&&heldBack.landedBefore===false&&kept===heldBack.stop,`saved on the device before the tab closed ${heldBack.stop}, in Firebase before the close ${heldBack.landedBefore}, held now ${kept}`);
            const left=await X.page.evaluate(k=>localStorage.getItem(k),slot).catch(()=>"(unreadable)");
            await check(X,"draw.savedStopCleared",left===null,`saved stop still on the device: ${left}`);
          }}});
    }
    // The clubs are known once both balls rest (both phones name the same two).
    for(const m of both)await clubDraw.waitBothRested(m.page,60000).catch(()=>{});
    const held=await clubDraw.setupState(daniel.page);
    const clubs=held&&held.clubs?[held.clubs.playerOne,held.clubs.playerTwo]:await clubDraw.names(daniel.page);
    report.clubs=clubs;
    // --- career-start: the other phone taps I STARTED AT first, then the fault phone (the completing write).
    const startBtn=(page,m)=>page.getByRole("button",{name:`I STARTED AT ${clubs[m===daniel?0:1].toUpperCase()}`,exact:true});
    const careerDone=async()=>{const c=docData(await admin(R("careerStart/authoritative")));return c;};
    {
      const X=faultPhone(ctx),first=X===daniel?nik:daniel;
      // tapkill seed 4: the phone faulted at setup-confirm reopened signed out; the sign-in box came up over a visible
      // I STARTED AT and took the click. Wait (path forward signs in) until nothing covers the button.
      await drive(first,async p=>await startBtn(p,first).isVisible()&&!(await visible(p,"#onlinePlayerIdentityOverlay")),{label:"I STARTED AT"});await startBtn(first.page,first).click({timeout:10000});await sleep(1500);
      // After Career Start each phone plays this season's roulette; the settle stops at the roulette (spin-mark is the next point).
      const atRoulette=async page=>await visible(page,"#cmStage")||await visible(page,"#rrStage")||await visible(page,"#rrStepPanel")||await onTransfer(page);
      await writePoint(ctx,"career-start",{writer:X,landed:async()=>{const c=await careerDone();return Boolean(c&&(c.revision===2||Array.isArray(c.acknowledgedRoles)&&c.acknowledgedRoles.includes(ROLE[X.account])));},ready:p=>startBtn(p,X).isVisible(),tap:p=>startBtn(p,X).click({timeout:10000}),
        settle:async(m,page)=>{
          // pathForward plays the roulette, so this settle only waits for Career Start to be gone from the screen.
          const until=Date.now()+STUCK_MS;
          for(;;){
            if(await atRoulette(page))return true;// the roulette panel opens over Career Start
            await pathForwardNoRoulette(m,page);
            if(await clickIf(page,startBtn(page,m)))log(`  ${m.user} re-tapped I STARTED AT`);
            if(Date.now()>until)throw Object.assign(new Error(`${m.user} stuck after Career Start: ${await describe(m,page)}`),{stuck:true});
            await sleep(600);
          }
        },
        checks:async(check)=>{const c=await careerDone();await check(null,"db.careerStart",c&&c.revision===2,`careerStart ${JSON.stringify(c&&{revision:c.revision,phase:c.phase})}`);}});
    }
    // --- spin-mark (season 1): the other phone plays its roulette first; the fault phone's last roulette tap writes its mark.
    const spinMarkPoint=async(point,season)=>{
      const X=faultPhone(ctx),first=X===daniel?nik:daniel;
      await playChamberMenBoth(ctx,season);
      await playRouletteToEnd(first,season);
      // Phoenix B2 (B1's network leg, seed 4181106201): a Prime Pack cut by the network is tried again by the phone itself once the
      // connection is back; a tap on Career Start's CONTINUE / REFRESH or the dashboard's button here would hide that, so they are counted.
      if(FAULT==="network")await X.page.evaluate(()=>{window.__fijPrimeRetryTaps=[];document.addEventListener("click",e=>{const b=e.target&&e.target.closest&&e.target.closest("button");if(!b)return;const t=(b.textContent||"").trim();if(b.id==="seasonPrimaryAction"||/^CONTINUE TO THE (PRIME PACK|TRANSFER WAR)$/.test(t)||t==="REFRESH"&&b.closest("#productionSharedCareerStartOverlay")||t==="TRY AGAIN"&&b.closest("#igStepPanel"))window.__fijPrimeRetryTaps.push(b.id||t);},true);}).catch(()=>{});
      await writePoint(ctx,point,{writer:X,landed:async()=>{const t=docData(await admin(R(`transferChallenges/season_${season}`)));return Boolean(t&&(t.phase&&t.phase!=="NOT_STARTED"||t.spins&&t.spins[ROLE[X.account]]));},ready:async page=>await rouletteFinalTapReady(page),tap:async page=>{await page.locator("#rrStepPanel .rrStepPrimary").click({timeout:10000});markRouletteFinished(X,season,true);},
        settle:(m,page)=>drive(m,async p=>(FAULT==="network"&&m===X?await primeLoaded(p):await atPrime(p))||await onTransfer(p)&&await spunBoth(p),{page,label:`season ${season} Prime Pack or transfer window with both marks`}),
        checks:async(check)=>{
          const t=docData(await admin(R(`transferChallenges/season_${season}`)));
          await check(null,"db.spinMarks",Boolean(t),`transferChallenges/season_${season} ${JSON.stringify(t).slice(0,300)}`);
          for(const m of both){const r=m.roulette[season]||{};if(FAULT==="swap"&&swapBeforeLand&&m===X&&r.replays&&!r.spins){report.notes.push(`${point}: the spin mark had not landed when ${m.user}'s phone was swapped; the new phone showed the result card again (no new spin)`);continue;}await check(m,"roulette.once",r.steps>0&&!r.replays,`season ${season} roulette on ${m.user}: ${JSON.stringify(r)}`);}
          const start=await daniel.page.evaluate(()=>{const b=document.getElementById("startTransferTimer");return b?{text:b.textContent,disabled:b.disabled,hidden:b.classList.contains("hidden")}:null;});
          // With the Prime Pack the phones stop at its round (the next point): START is checked after it, in primePoint.
          if(!await atPrime(daniel.page))await check(daniel,"start.enabled",start&&!start.disabled&&!start.hidden,`Daniel's START: ${JSON.stringify(start)}`);
          // Phoenix B2: the cut phone reached its Prime Pack (or went past it) with no tap on a retry button.
          if(FAULT==="network"){const taps=await X.page.evaluate(()=>window.__fijPrimeRetryTaps||null).catch(()=>null);await check(X,"prime.noTap",Array.isArray(taps)&&taps.length===0,`${X.user} needed ${JSON.stringify(taps)} to reach the Prime Pack after the network came back`);}
        }});
    };
    await chamberKickPoint(ctx,R,1);
    await spinMarkPoint("spin-mark",1);
    await primePoint(R,"prime-mid",1);
    await transfersWithFaults(ctx,R,1);
    await resultsWithFaults(ctx,R,1);
    await commitWithFaults(ctx,R,1,false);
    // --- continue-s2: both tap CONTINUE TO SEASON 2 (and the Gazette's CONTINUE); the fault phone's tap is faulted.
    {
      const X=faultPhone(ctx),first=X===daniel?nik:daniel;
      const contReady=p=>p.evaluate(()=>document.getElementById("sharedMultiSeasonContinueAction")?.textContent==="CONTINUE TO SEASON 2").catch(()=>false);
      const atS2=async p=>await seasonIs(p,2,TOTAL)&&(await visible(p,"#cmStage")||await visible(p,"#rrStage")||await visible(p,"#rrStepPanel")||await onTransfer(p));
      await drive(first,async p=>await contReady(p)||await atS2(p),{label:"CONTINUE TO SEASON 2"});
      let paper="(resumed in season 2)";
      if(await contReady(first.page)){await first.page.locator("#sharedMultiSeasonContinueAction").click({timeout:10000});paper=await gazette.passGazette(first.page,"season").catch(()=>null);}
      seasonNow=2;
      await writePoint(ctx,"continue-s2",{writer:X,ready:async p=>await contReady(p)||await atS2(p),tap:async p=>{if(!(await contReady(p))){report.notes.push(`continue-s2: ${X.user} was already in season 2 (no CONTINUE to tap)`);return;}await p.locator("#sharedMultiSeasonContinueAction").click({timeout:10000});await gazette.passGazette(p,"season").catch(()=>null);},
        settle:(m,page)=>drive(m,atS2,{page,label:"season 2",stepTaps:async p=>{if(await contReady(p)){await p.locator("#sharedMultiSeasonContinueAction").click({timeout:5000});return "continue";}return "";}}).then(()=>true),
        checks:async(check)=>{
          for(const m of both){const seen=await gazette.gazetteSeen(m.page);await check(m,"gazette.notTwice",seen.filter(k=>/\|season\|1$/.test(k)).length<=1,`season-1 Gazette papers on ${m.user}: ${JSON.stringify(seen)}`);}
          await check(null,"first.paper",Boolean(paper),"the first phone saw no season-1 Gazette");
          const c=docData(await admin(R("seasonCommits/season_1")));await check(null,"db.commit1",c&&c.phase==="ACKNOWLEDGED"&&c.revision===3,`season_1 commit ${JSON.stringify(c&&{phase:c.phase,revision:c.revision})}`);
        }});
    }
    await spinMarkPoint("spin-mark-s2",2);
    await primePoint(R,"prime-guess",2);
    // Seasons 2 and 3 play without faults until season 3's acknowledgement, which is the terminal-close point.
    await plainTransfers(ctx,2);await plainResults(ctx,R,2);await plainCommit(ctx,2);
    seasonNow=3;await plainContinue(ctx,3,TOTAL);
    await primePoint(R,"prime-reveal",3);
    await plainTransfers(ctx,3);await plainResults(ctx,R,3);
    // FIJ_SEASONS 5 or 10: season 3 is committed plainly, seasons 4 to N-1 play without faults, season N closes the Showdown.
    if(TOTAL>3){
      await plainCommit(ctx,3);
      for(let k=4;k<=TOTAL;k+=1){
        seasonNow=k;await plainContinue(ctx,k,TOTAL);await plainPrime(ctx,k);
        await plainTransfers(ctx,k);await plainResults(ctx,R,k);
        if(k<TOTAL)await plainCommit(ctx,k);
      }
    }
    await commitWithFaults(ctx,R,TOTAL,true);
    // --- end checks
    pointNow="end";
    const endCheck=(id,ok,detail)=>{report.endChecks.push({id,pass:Boolean(ok),detail:ok?undefined:String(detail).slice(0,1200)});console.log(`${ok?"ok  ":"FAIL"} end.${id}${ok?"":` -> ${String(detail).slice(0,400)}`}`);return ok;};
    // Prime Pack points from each season's round record, independent of the published results under test: the winner's stage
    // is the winning write's server time (updatedAt; no write follows a winner) against the later arrival + lead, as in
    // js/iconGuessStep.js igsRecord. A right guess retried after a fault lands in a later stage and this follows it.
    for(let k=1;k<=TOTAL;k+=1){
      const r=docData(await admin(R(`primePackRounds/season_${k}`)));if(!r||!["playerOne","playerTwo"].includes(r.namedBy))continue;
      const a1=Date.parse(r.arrived?.playerOne),a2=Date.parse(r.arrived?.playerTwo),at=Date.parse(r.updatedAt);
      const beat=Number.isFinite(a1)&&Number.isFinite(a2)&&Number.isFinite(at)?ICON_GUESS.beatAt(Math.max(a1,a2)+ICON_GUESS.leadMs,at):null;
      primeWon[r.namedBy==="playerOne"?"daniel":"nik"]+=ICON_GUESS.stagePointsAt(beat&&beat.beat>=0?Math.min(beat.beat,ICON_GUESS.lastBeat):0);
    }
    const totals={daniel:PLAN.reduce((a,s)=>a+scoreSeason(s.daniel),0)+primeWon.daniel,nik:PLAN.reduce((a,s)=>a+scoreSeason(s.nik),0)+primeWon.nik};
    const rivalry=await admin(`rivalries/${rivalryId}`),term=plain(F(rivalry,"data","terminalClose"));
    endCheck("db.closed",plain(F(rivalry,"data","connectionState"))==="closed"&&term&&term.managerTotals?.playerOne===totals.daniel&&term.managerTotals?.playerTwo===totals.nik,`connectionState ${plain(F(rivalry,"data","connectionState"))}, terminalClose ${JSON.stringify(term)}, expected totals ${JSON.stringify(totals)}`);
    const results=await adminList(R("seasonResults")),commits=await adminList(R("seasonCommits"));
    endCheck("db.seasons",results.length===TOTAL&&commits.length===TOTAL,`seasonResults ${results.map(d=>d.name.split("/").pop())}, seasonCommits ${commits.map(d=>d.name.split("/").pop())}`);
    for(let k=1;k<=TOTAL;k+=1){
      const roles=await adminList(R(`seasonResults/season_${k}/roles`));
      endCheck(`db.season${k}.roles`,roles.length===2,`season_${k} roles ${roles.map(d=>d.name.split("/").pop())}`);
      const c=docData(await admin(R(`seasonCommits/season_${k}`)));endCheck(`db.season${k}.commit`,c&&c.phase==="ACKNOWLEDGED"&&c.revision===3,JSON.stringify(c&&{phase:c.phase,revision:c.revision}));
    }
    // F1 items 1 and 2: a page holding the Showdown CLOSED never sat on a Season 1 screen or a dashboard, and no button was dead.
    endCheck("closed.noSeasonOneScreens",!report.notes.some(n=>/held the Showdown CLOSED but was on/.test(n)),report.notes.filter(n=>/held the Showdown CLOSED/.test(n)).join(" | "));
    endCheck("noDeadButtons",!deadTaps.length,deadTaps.join(" | "));
    // F1 item 3: reloading a phone on the Champion screen after the close brings the Champion screen back (not Home).
    {const m=nik;await m.page.reload({waitUntil:"domcontentloaded"}).catch(()=>{});
      const shown=await m.page.waitForFunction(()=>{const f=document.getElementById("finalWinnerScreen");return Boolean(f&&getComputedStyle(f).visibility!=="hidden"&&f.getClientRects().length>0&&!f.classList.contains("hidden"));},null,{timeout:45000}).then(()=>true,()=>false);
      const why=shown?"":await m.page.evaluate(()=>{const p=window.CareerModePersistentNikDanielPair?.getState?.();return JSON.stringify({marker:localStorage.getItem("cms.championPending.v1"),live:sessionStorage.getItem("careerModeShowdown.liveGame.v1"),entry:Boolean(window.CareerModeProductionSharedJourneyEntry),letGo:window.careerModeTabResumeLetGo===true,pair:p&&{status:p.status,rid:p.rivalryId,closed:p.closedRivalryId,conn:p.connectionState},term:window.CareerModeProductionSharedTerminalClose?.getState?.()?.phase||null,showdown:typeof currentShowdown!=="undefined"&&currentShowdown?{sj:currentShowdown.sharedJourney,save:currentShowdown.identity?.saveId}:null,lib:window.CareerModeSaveLibraryRuntime?.getLibrarySnapshot?.()?.activeSaveId||null,closedSave:p?.closedProviderSaveId||null,rivalry:(()=>{const r=window.CareerModeSparkConnectedRivalry?.getState?.();return r&&{attached:r.attached,rid:r.rivalryId,init:r.initialized,binding:r.binding};})()});}).catch(e=>String(e));
      // B3 / lead (2026-11-24): a fresh device (swap) holds no Champion marker; the fresh-device Champion (F3) is out of 3.0, so
      // Home is right there (Codex on #1579).
      if(!shown&&m.page.__fijSwapped&&await visible(m.page,"#mainMenu"))report.notes.push(`end: ${m.user}'s fresh device reloads to Home after the close (fresh-device Champion is out of 3.0)`);
      else endCheck("champion.reloadAfterClose",shown,`after a reload past the close ${m.user} is on ${await describe(m,m.page).catch(()=>"?")} ${why}`);}
    const screens=[];
    for(const m of both){
      const txt=await m.page.evaluate(()=>document.getElementById("finalWinnerScreen")?.innerText.replace(/\s+/g," ")||"").catch(()=>"");screens.push(txt);
      if(!txt&&await visible(m.page,"#mainMenu"))report.notes.push(`end: ${m.user} is on Showdown Home after the close (Final Winner not re-shown)`);
      else endCheck(`final.${m.user}`,txt.includes(String(totals.daniel))&&txt.includes(String(totals.nik))&&/NIK/i.test(txt),`Final Winner on ${m.user}: ${txt.slice(0,300)} (expected Nik ${totals.nik}, Daniel ${totals.daniel})`);
      for(let k=1;k<=TOTAL;k+=1){const r=m.roulette[k]||{};endCheck(`roulette.${m.user}.s${k}`,r.steps>0&&!r.replays,JSON.stringify(r));}
      endCheck(`errors.${m.user}`,m.log.pageErrors.length===0,JSON.stringify(m.log.pageErrors.slice(0,5)));
      endCheck(`production.${m.user}`,m.log.forbidden.length===0,JSON.stringify(m.log.forbidden.slice(0,3)));
      report.roulette[m.user]=m.roulette;report.consoleErrors=[...(report.consoleErrors||[]),...m.log.consoleErrors.slice(0,10)];
    }
    report.readsTotal=readsOf(meter.events);report.readsByPhone={daniel:readsOf(meter.events,"daniel"),nik:readsOf(meter.events,"nik")};
    endCheck("reads.total",FAULT==="none"||report.readsTotal<=BASELINE_READS*2.5,`${report.readsTotal} document reads in the run (fault-free run ~${BASELINE_READS}, limit x2.5)`);
    // --- r100 W9 epilogue: two more short Showdowns of the same pair (home-join, end-showdown, sacked, unpair).
    if(EPILOGUE){
    const errorsBefore={daniel:daniel.log.pageErrors.length,nik:nik.log.pageErrors.length},deadBefore=deadTaps.length;
    await epilogue(ctx,endCheck);
    for(const m of both){endCheck(`epilogue.errors.${m.user}`,m.log.pageErrors.length===errorsBefore[m.user],JSON.stringify(m.log.pageErrors.slice(errorsBefore[m.user],errorsBefore[m.user]+5)));endCheck(`epilogue.production.${m.user}`,m.log.forbidden.length===0,JSON.stringify(m.log.forbidden.slice(0,3)));}
    endCheck("epilogue.noDeadButtons",deadTaps.length===deadBefore,deadTaps.slice(deadBefore).join(" | "));
    }else report.notes.push(`epilogue off (FIJ_EPILOGUE=0): ${EPILOGUE_POINTS.join(", ")} not run`);
    report.readsTotal=readsOf(meter.events);report.readsByPhone={daniel:readsOf(meter.events,"daniel"),nik:readsOf(meter.events,"nik")};
  }catch(error){
    report.fatal={message:String(error&&error.message||error).slice(0,1500),point:pointNow,stack:String(error&&error.stack||"").split("\n").slice(0,6).join("\n")};
    for(const m of [ctx.daniel,ctx.nik].filter(Boolean))report.fatal[`state_${m.user}`]=await describe(m);
    console.log(`FAIL fatal at ${pointNow}: ${report.fatal.message}`);
    for(const m of [ctx.daniel,ctx.nik].filter(Boolean))await problem(m,"fatal",report.fatal[`state_${m.user}`]);
  }finally{
    report.readsTotal=report.readsTotal||readsOf(meter.events);
    const pass=!report.fatal&&report.points.length===RUN_POINTS.length&&report.points.every(p=>p.pass)&&report.endChecks.every(c=>c.pass);
    report.verdict=pass?"PASS":"FAIL";writeReport();
    await browser.close().catch(()=>{});if(server)server.kill();
    console.log(`${report.verdict} ${TAG}: ${report.points.filter(p=>p.pass).length}/${RUN_POINTS.length} points pass, ${report.endChecks.filter(c=>!c.pass).length} end check(s) failed, ${report.readsTotal} reads, ${Math.round((Date.now()-t0)/1000)} s -> ${path.relative(ROOT,REPORT_PATH)}`);
  }
  process.exitCode=report.verdict==="PASS"?0:1;

  // ----- step helpers that need ctx -----
  // One Prime Pack point: both phones play up to the fault's moment (they must both arrive for the round to start), the fault hits
  // X there, then both play on to the transfer window. Checks: one round record, both phones saw the same result, a right guess
  // keeps its point (namedBy + the stage's points on the season result), no guess = a draw for nobody.
  async function primePoint(R,point,season){
    const {daniel,nik}=ctx;const X=faultPhone(ctx),O=X===daniel?nik:daniel,xRole=X===daniel?"playerOne":"playerTwo";
    const moment={
      "prime-mid":s=>Boolean(s&&!s.result&&s.beat===1&&!s.revealing&&s.canGuess),
      "prime-guess":s=>Boolean(s&&!s.result&&s.beat>=0&&!s.revealing&&s.canGuess),
      "prime-reveal":s=>Boolean(s&&s.result)}[point];
    PRIME="timeout";
    let readyNow=false;
    await Promise.all([
      drive(X,async p=>(readyNow=moment(await primeState(p)))||await onTransfer(p),{label:`${point} (round)`,timeout:240000}),
      drive(O,async p=>readyNow||await onTransfer(p),{label:`${point} (partner)`,timeout:240000})]);
    // A slow settle at the point before (spin-mark) can let the round run past its moment, or end, before this point starts:
    // a phone already on the Transfer War with this season's round stored is past it, so the fault hits there (noted) and the
    // checks assert the round's end state (both arrived, nobody named, START) instead of waiting for a moment gone by.
    const pastMoment=async p=>await onTransfer(p)&&Boolean(docData(await admin(R(`primePackRounds/season_${season}`))));
    let missed=false;
    await writePoint(ctx,point,{writer:X,ready:async p=>{if(moment(await primeState(p)))return true;if(!(await pastMoment(p)))return false;
        if(!missed){missed=true;report.notes.push(`${point}: ${X.user} was already past the Prime Pack ${point==="prime-reveal"?"result":"moment"} (on the Transfer War); the fault hit right after the round`);}return true;},
      tap:async p=>{
        if(point!=="prime-guess"||missed)return;
        const names=await rosterRoulette.primeNames(p);const f=p.frames().find(fr=>/\/icon-guess\//.test(fr.url()));
        if(!names||!f)throw new Error("Prime Pack: no answer or frame to guess with");
        await f.locator("#guess").fill(names.answer,{timeout:5000});await f.locator("#guess").press("Enter",{timeout:5000});
      },
      settle:async(m,page)=>{
        // prime-guess: a guess cut off by the fault (tab closed, network gone at once) may never reach the server; the round is
        // still open, so the fault phone names the Icon again, as its player would. Its points are read from the stored results.
        PRIME=point==="prime-reveal"||missed?"timeout":point==="prime-guess"?xRole:null;return drive(m,async p=>await onTransfer(p)&&await spunBoth(p),{page,label:`season ${season} transfer window after the Prime Pack (both marks)`,timeout:240000});},
      checks:async(check)=>{
        const r=docData(await admin(R(`primePackRounds/season_${season}`)));
        await check(null,"db.primeRound",Boolean(r),`primePackRounds/season_${season} missing`);
        if(missed)await check(null,"db.primeArrived",Boolean(r&&r.arrived&&r.arrived.playerOne!=null&&r.arrived.playerTwo!=null),`round ended without both arrivals: ${JSON.stringify(r&&r.arrived)}`);
        const want=point==="prime-guess"&&!missed?xRole:null;
        await check(null,"db.primeNamedBy",r&&(r.namedBy??null)===want,`namedBy ${JSON.stringify(r&&r.namedBy)}, expected ${JSON.stringify(want)} (round ${JSON.stringify(r).slice(0,300)})`);
        // #1101: START waits for both spin marks. The partner's mark can reach Daniel's phone a few seconds after the window
        // shows, so START gets up to 30 s; WAITING FOR NIK TO SPIN THE ROULETTE until then is correct.
        const readStart=()=>daniel.page.evaluate(()=>{const b=document.getElementById("startTransferTimer");return b?{text:b.textContent,disabled:b.disabled,hidden:b.classList.contains("hidden")}:null;}).catch(()=>null);
        let start=await readStart();for(const until=Date.now()+30000;!(start&&!start.disabled&&!start.hidden)&&Date.now()<until;){await sleep(1000);start=await readStart();}
        await check(daniel,"start.enabled",start&&!start.disabled&&!start.hidden,`Daniel's START after the Prime Pack (30 s): ${JSON.stringify(start)}`);
      }});
    PRIME="timeout";
  }
  async function playRouletteToEnd(m,season){
    await drive(m,async p=>await rouletteFinalTapReady(p)||await onTransfer(p),{label:`season ${season} roulette`});
    if(await rouletteFinalTapReady(m.page)){await m.page.locator("#rrStepPanel .rrStepPrimary").click({timeout:10000});markRouletteFinished(m,season,true);}
    else markRouletteFinished(m,season);
  }

  // ----- r100 W9 epilogue: Showdown 2 (home-join, end-showdown after season 1) and Showdown 3 (sacked in season 1, unpair) -----
  async function epilogue(ctx,endCheck){
    await h2BeforeEpilogue(ctx);
    const {daniel,nik}=ctx;const both=[daniel,nik];
    const closedInDb=async rid=>plain(F(await admin(`rivalries/${rid}`),"data","connectionState"))==="closed";
    const settingsOpen=p=>visible(p,"#settingsOverlay");
    const openSettingsOn=async p=>{if(await clickIf(p,p.locator("#settingsButton")))return true;return clickIf(p,p.locator("#onlinePlayerIdentityBadge"));};
    const closeSettingsOn=p=>clickIf(p,p.locator("#settingsOverlay .settingsFooter .menuButton"));
    // A fresh second tab resumes the live Showdown on its own screen: back Home first (as the first tab did), then Settings.
    const settingsPrep=async p=>{
      // Signed out (a fresh tab still signing in): leave it to the path forward, as settingsActor does.
      if(!(await signedIn(p,daniel)))return await settingsOpen(p)&&await closeSettingsOn(p)?"close-settings":"";
      if(await settingsOpen(p))return "";
      if(!(await visible(p,"#mainMenu")))return await backHome({...daniel,page:p})?"back-home":"";
      return await openSettingsOn(p)?"open-settings":"";
    };
    // Home with no Showdown live: the season line says so (Nik's career tile still offers JOIN DANIEL'S SHOWDOWN for the next one).
    const noneLive=p=>p.evaluate(()=>(document.getElementById("seasonIndicator")?.textContent||"").trim()==="No Showdown live").catch(()=>false);
    const onQuietHome=async p=>await visible(p,"#mainMenu")&&!(await settingsOpen(p))&&await noneLive(p);
    const signedIn=(p,m)=>p.evaluate(t=>document.getElementById("onlinePlayerIdentityBadge")?.textContent===t,NAMES[m.account].toUpperCase()).catch(()=>false);
    // The manager who acts from Settings (END SHOWDOWN, UNPAIR) after a fault: a signed-out tab signs in first (pathForward),
    // a tab that went back into the Showdown goes Home, then Settings again, and the button is tapped again every 8 s until the
    // database shows it landed.
    const settingsActor=(m,{done,button})=>{let last=0;const taps=async p=>{
      // Landed: close Settings, or (a fresh device after a swap opens on the closed Showdown's Champion screen) go Home the way
      // a player does, with the screen's own BACK TO SHOWDOWN HOME (swap seed 1522882020 at unpair, #1626/#1628). Only from the
      // Champion screen, and noted: any other screen after the write landed is left to fail the point (Verify on #1629).
      if(await done()){
        if(await settingsOpen(p)&&await closeSettingsOn(p))return "close-settings";
        if(await signedIn(p,m)&&await finalShown(p)&&await backHome({...m,page:p})){
          const note=`${pointNow}: ${m.user} went Home from the closed Showdown's Champion screen after the write landed (fresh device)`;if(!report.notes.includes(note))report.notes.push(note);
          return "back-home";
        }
        return "";
      }
      if(!(await signedIn(p,m))){if(await settingsOpen(p)&&await closeSettingsOn(p))return "close-settings";return "";}
      if(await settingsOpen(p)){if(Date.now()-last>8000&&await clickIf(p,button(p))){last=Date.now();return "settings-again";}return "partner-wait";}
      if(await visible(p,"#mainMenu")&&await openSettingsOn(p))return "open-settings";
      if(await backHome({...m,page:p}))return "back-home";
      return "";
    };taps.tapped=()=>{last=Date.now();};return taps;};
    // The other manager waits on Home (signed in) for the change, without walking back into the Showdown it ends.
    const homeWaiter=m=>async p=>{
      if(await settingsOpen(p)&&await closeSettingsOn(p))return "close-settings";
      if(!(await signedIn(p,m)))return "";
      if(await visible(p,"#mainMenu"))return "partner-wait";
      if(await backHome({...m,page:p}))return "back-home";
      return "";
    };
    // A new Showdown of the same pair: Daniel STARTs from Home, the code shows; Nik's Home turns into JOIN by itself.
    const newShowdown=async length=>{
      for(const m of both){m.roulette={};for(const p of [m.page,...m.extra])p.__fijGone=new Set();}
      // quota (B6 on #1579, seed 4181106201): a phone left 11 minutes ahead by the season-results jump gets its clock put right
      // before the next Showdown (its last one is closed): the pair code's expiresAt (now + 25 min) would read as 36 min on the
      // server and the Rules refuse anything past 30 (CREATE CODE FOR NIK refused), a harness artefact, not the game.
      for(const m of both)if(m.clockAhead){m.clockAhead=false;await skewClock(m,0).catch(()=>{});}
      for(const m of both)await backHome(m);
      await daniel.page.locator("#newShowdown").click({timeout:30000});
      await daniel.page.locator("#createShowdown").waitFor({state:"visible",timeout:30000});
      await daniel.page.locator("#roundAmount").selectOption(String(length));
      await daniel.page.locator("#startShowdown").click({timeout:30000});
      await pairPanel(daniel).locator("code").waitFor({timeout:30000});
      const code=(await pairPanel(daniel).locator("code").innerText()).trim();
      const meta=`Daniel started ${length} seasons. Tap to join.`;
      await nik.page.waitForFunction(text=>(document.querySelector("#newShowdown .menuTileMeta")?.textContent||"").trim()===text,meta,{timeout:90000});
      return {rid:code.replace(/^CMS17R?-/,""),meta};
    };
    // Nik's JOIN: the Home tile, or the JOIN DANIEL'S SHOWDOWN button of the connect box when Home's own join check opened it
    // over the tile first (seen on the Gate: the box intercepts the tile's tap). A player taps the JOIN in front of him.
    const nikJoin=async p=>{
      const box=p.locator("#connectPlayersScreen");
      if(await box.isVisible().catch(()=>false)){
        if(await boxHasCode(box)){
          report.notes.push(`${pointNow}: Nik's connect box was open over Home (code filled) when he went to JOIN`);
          await box.locator("button:visible").filter({hasText:/^\s*JOIN DANIEL'S SHOWDOWN\s*$/}).first().click({timeout:10000});return;
        }
        // B6: an empty box (opened by an earlier tap on a stale tile) only asks for the code: BACK, then the tile.
        report.notes.push(`${pointNow}: Nik's connect box was open over Home with no code; he closed it and tapped JOIN on Home`);
        await closeBox(box);
      }
      await p.locator("#newShowdown").click({timeout:10000});
    };
    const bothActive=async rid=>{for(const m of both)await m.page.waitForFunction(id=>{const s=window.CareerModePersistentNikDanielPair?.getState?.();return Boolean(s&&s.connectionState==="active"&&s.rivalryId===id);},rid,{timeout:60000});};
    // The setup and season 1 without a fault, up to the given step.
    const plainSetup=async()=>{
      for(const m of both)await m.page.locator("#leagueWheelScreen").waitFor({state:"visible",timeout:60000});
      await clubDraw.playLeagueRoulette(daniel,nik);
      for(const m of both)await m.page.locator("#clubWheelScreen").waitFor({state:"visible",timeout:120000});
      const clubs=await clubDraw.playClubDraw(daniel,nik,{timeout:60000});
      for(const m of both)await m.page.locator("#productionSharedCareerStartOverlay").waitFor({state:"visible",timeout:60000});
      await daniel.page.getByRole("button",{name:`I STARTED AT ${clubs[0].toUpperCase()}`,exact:true}).click({timeout:30000});
      await nik.page.getByRole("button",{name:`I STARTED AT ${clubs[1].toUpperCase()}`,exact:true}).click({timeout:30000});
      await playChamberMenBoth(ctx,1);
      for(const m of both)await playRouletteToEnd(m,1);
      await plainPrime(ctx,1);await plainTransfers(ctx,1);
    };
    seasonNow=1;
    // --- home-join: Showdown 2 (3 seasons); Nik taps JOIN on his Home.
    const s2=await newShowdown(3),R2=p=>`rivalries/${s2.rid}/${p}`;
    await writePoint(ctx,"home-join",{writer:nik,ready:async p=>await visible(p,"#mainMenu")&&norm(await p.locator("#newShowdown .menuTileMeta").textContent().catch(()=>""))===s2.meta,tap:p=>nikJoin(p),
      settle:(m,page)=>drive(m,p=>visible(p,"#leagueWheelScreen"),{page,label:"Showdown 2's league screen",timeout:240000}),
      checks:async(check)=>{
        for(const m of both){const st=await m.page.evaluate(()=>{const s=window.CareerModePersistentNikDanielPair?.getState?.();return s?{conn:s.connectionState,rid:s.rivalryId}:null;}).catch(()=>null);await check(m,"pair.joined",st&&st.conn==="active"&&st.rid===s2.rid,`pair ${JSON.stringify(st)}, expected ${s2.rid}`);}
        await check(null,"db.joined",plain(F(await admin(`rivalries/${s2.rid}`),"data","connectionState"))==="active",`rivalry ${s2.rid} is not active`);
      }});
    await bothActive(s2.rid);
    await plainSetup();await plainResults(ctx,R2,1);await plainCommit(ctx,1);
    // --- end-showdown: Daniel taps END SHOWDOWN in Settings with season 1 confirmed.
    {
      for(const m of both)await backHome(m);
      await openSettingsOn(daniel.page);
      const endBtn=p=>p.locator("#settingsOverlay .settingsDeleteCurrentShowdown");
      await endBtn(daniel.page).waitFor({state:"visible",timeout:30000});
      const endTaps=settingsActor(daniel,{done:()=>closedInDb(s2.rid),button:endBtn}),nikWaits=homeWaiter(nik);
      await writePoint(ctx,"end-showdown",{writer:daniel,ready:p=>endBtn(p).isVisible(),prep:settingsPrep,tap:async p=>{endTaps.tapped();await endBtn(p).click({timeout:10000});},
        settle:(m,page)=>drive(m,async p=>await closedInDb(s2.rid)&&await onQuietHome(p)&&await signedIn(p,m),{page,label:"Home after END SHOWDOWN",firstTaps:m===daniel?endTaps:async p=>await closedInDb(s2.rid)?(await settingsOpen(p)&&await closeSettingsOn(p)?"close-settings":""):nikWaits(p),timeout:240000}),
        checks:async(check)=>{
          const doc=await admin(`rivalries/${s2.rid}`);
          await check(null,"db.ended",plain(F(doc,"data","connectionState"))==="closed"&&plain(F(doc,"data","endedEarly","seasonsPlayed"))===1&&F(doc,"data","terminalClose")===undefined,`rivalry ${JSON.stringify(plain(F(doc,"data","endedEarly")))} terminalClose ${JSON.stringify(plain(F(doc,"data","terminalClose")))}`);
        }});
    }
    // --- sacked: Showdown 3 (3 seasons); the fault phone confirms season 1 with "I was sacked this season" ticked.
    const s3=await newShowdown(3),R3=p=>`rivalries/${s3.rid}/${p}`;
    await nikJoin(nik.page);
    await bothActive(s3.rid);
    await plainSetup();
    {
      const X=faultPhone(ctx),first=X===daniel?nik:daniel,xRole=ROLE[X.account];
      await drive(first,async p=>/CONFIRMED/.test(await reviewHeading(p))&&Boolean(await admin(R3(`seasonResults/season_1/roles/${ROLE[first.account]}`))),{label:"first publish",stepTaps:p=>publishSteps(first,p,1,R3)});
      for(const m of both)await drive(m,p=>visible(p,"#seasonEntry"),{label:"results screen",stepTaps:p=>toResults(m,p).then(x=>x===true?"":x||"")});
      await writePoint(ctx,"sacked",{writer:X,ready:p=>p.locator("#completeSeason").isVisible(),
        tap:async p=>{
          const prefix=X.account==="daniel"?"p1":"p2";
          await fillSeasonResult(p,prefix,PLAN[0][X.account]);await p.locator(`#${prefix}Sacked`).setChecked(true);
          await p.locator("#completeSeason").click({timeout:10000});
          await p.waitForFunction(()=>document.getElementById("seasonReviewHeading")?.textContent==="REVIEW YOUR SEASON RESULT",null,{timeout:10000});
          await p.locator("#confirmSeasonCompletion").click({timeout:10000});
          await p.waitForFunction(()=>document.getElementById("confirmSeasonCompletion")?.textContent==="YES, I WAS SACKED · CONFIRM",null,{timeout:15000});
          await p.locator("#confirmSeasonCompletion").click({timeout:10000});
        },
        settle:(m,page)=>drive(m,async p=>await reviewHeading(p)==="BOTH MANAGERS CONFIRMED",{page,label:"both published (one sacked)",stepTaps:p=>publishSteps(m,p,1,R3,{sacked:m===X})}),
        checks:async(check)=>{
          const own=docData(await admin(R3(`seasonResults/season_1/roles/${xRole}`)));
          await check(null,"db.sackedResult",own&&/"sacked":true/.test(JSON.stringify(own)),`stored ${JSON.stringify(own).slice(0,300)}`);
        }});
      // The season is confirmed without a fault; the Showdown ends after it by itself (Sacked) on both phones.
      await drive(daniel,async p=>await commitLabel(p)==="LOCK & CONFIRM SEASON",{label:"commit ready"});
      await daniel.page.locator("#sharedSeasonCommitAction").click({timeout:10000});
      await drive(nik,async p=>await commitLabel(p)==="CONFIRM SEASON",{label:"ack ready"});
      await nik.page.locator("#sharedSeasonCommitAction").click({timeout:10000});
      for(const m of both)await drive(m,async p=>await finalShown(p)&&await closedPhase(p)==="CLOSED",{label:"Showdown 3 closed after the sacked season",timeout:240000});
      const rivalry=await admin(`rivalries/${s3.rid}`),term=plain(F(rivalry,"data","terminalClose"));
      endCheck("sacked.closed",plain(F(rivalry,"data","connectionState"))==="closed"&&term&&term.endedBy==="sacked"&&term.completedSeason===1&&term.sacked?.[xRole]===true,`terminalClose ${JSON.stringify(term).slice(0,400)}`);
      endCheck("sacked.noSeason2",!(await admin(R3("transferChallenges/season_2")))&&!(await admin(R3("seasonResults/season_2"))),"something exists for season 2 after the sacked season");
    }
    // --- unpair: Daniel taps UNPAIR in Settings; Nik's next tap on Home learns it and opens the code box.
    {
      for(const m of both)await backHome(m);
      const uid=async m=>m.page.evaluate(()=>window.CareerModeSparkConnectedAccount?.getState?.().accountId||null).catch(()=>null);
      const uids={daniel:await uid(daniel),nik:await uid(nik)};
      const partnerActive=async who=>{const d=await admin(`accounts/${uids[who]}/partner/current`);return plain(F(d,"active"));};
      await openSettingsOn(daniel.page);
      const unpairBtn=p=>p.locator("#onlinePlayerIdentitySettingsPanel .settingsUnpairButton");
      await unpairBtn(daniel.page).waitFor({state:"visible",timeout:30000});
      let nikTap=0;
      const danielTaps=settingsActor(daniel,{done:async()=>await partnerActive("daniel")===false,button:unpairBtn});
      const codeBox=p=>visible(p,"#connectPlayersScreen #persistentNikDanielPairCode");
      const nikTaps=async p=>{
        if(await settingsOpen(p)&&await closeSettingsOn(p))return "close-settings";
        if(!(await signedIn(p,nik)))return "";
        if(await partnerActive("daniel")!==false)return "partner-wait";
        if(await visible(p,"#mainMenu")&&Date.now()-nikTap>8000){nikTap=Date.now();await p.locator("#newShowdown").click({timeout:5000}).catch(()=>{});return "home-tap";}
        // A screen that waits for Daniel (opened before the UNPAIR landed): back Home and tap again, as a player would.
        if(!(await visible(p,"#mainMenu"))&&Date.now()-nikTap>15000&&await backHome({...nik,page:p}))return "back-home";
        return "";
      };
      await writePoint(ctx,"unpair",{writer:daniel,ready:p=>unpairBtn(p).isVisible(),prep:settingsPrep,tap:async p=>{danielTaps.tapped();await unpairBtn(p).click({timeout:10000});},
        settle:(m,page)=>m===daniel?drive(m,async p=>await partnerActive("daniel")===false&&await visible(p,"#mainMenu")&&!(await settingsOpen(p))&&await signedIn(p,m),{page,label:"Home after UNPAIR",firstTaps:danielTaps,timeout:240000})
          :drive(m,codeBox,{page,label:"Nik's code box after Daniel's UNPAIR",firstTaps:nikTaps,timeout:240000}),
        checks:async(check)=>{
          await check(null,"db.unpaired",await partnerActive("daniel")===false&&await partnerActive("nik")===false,`partner records: Daniel ${await partnerActive("daniel")}, Nik ${await partnerActive("nik")}`);
        }});
    }
  }
}
// Chamber Men (7 kicks each, turn by turn, 10 s clock) needs BOTH phones tapping at the same time, so both play it together and stop
// when it is over and the roulette shows (the roulette itself is played by the caller, phone by phone). Not drive(): its generic
// path-forward would tap the roulette's panels the moment they show, and "wait" (the rival's turn) is not a dead tap here.
// r100 W9 league-ball: the League Roulette's four balls (Daniel, Nik, Daniel, Nik), each from its own phone. The fault hits
// the fault phone's first ball: Daniel's ball 1 (it draws the league) or Nik's ball 2. Both phones then drop their own
// remaining balls and reach the Ball Game; both must show the same league and four landed balls.
async function leagueBallPoint(ctx){
  const {daniel,nik}=ctx;const X=faultPhone(ctx);
  const button=p=>p.locator("#spinLeague");
  const tappable=async p=>{const b=button(p);if(!(await b.isVisible().catch(()=>false))||!(await b.isEnabled().catch(()=>false)))return false;return !/WAITING/i.test(norm(await b.textContent().catch(()=>"")));};
  const dropReady=p=>p.evaluate(()=>{const b=document.getElementById("spinLeague");return Boolean(b&&!b.disabled&&(b.textContent||"").trim()==="DROP BALL");}).catch(()=>false);
  const view=p=>p.evaluate(()=>({league:document.getElementById("selectedLeague")?.textContent?.trim()||"",drops:window.CareerModeProductionSharedShowdownSetup?.getState?.()?.setupDrops??null})).catch(()=>({}));
  // Nik's first ball is ball 2: Daniel drops ball 1 first, without a fault (Codex on #1579).
  if(X===nik){
    await drive(daniel,tappable,{timeout:120000,label:"league-ball (Daniel's ball 1)"});
    await button(daniel.page).click({timeout:10000});
    await daniel.page.waitForFunction(()=>(window.CareerModeProductionSharedShowdownSetup?.getState?.()?.setupDrops||0)>=1,null,{timeout:30000});
  }
  await writePoint(ctx,"league-ball",{writer:X,ready:X===daniel?tappable:dropReady,tap:p=>button(p).click({timeout:10000}),
    other:null,
    settle:(m,page)=>drive(m,p=>visible(p,"#clubWheelScreen"),{page,label:"the Ball Game after the four balls",timeout:240000,stepTaps:async p=>{if(await tappable(p)){await button(p).click({timeout:5000}).catch(()=>{});return "league-tap";}return "";}}),
    checks:async(check)=>{
      const v=[await view(daniel.page),await view(nik.page)];
      await check(null,"league.same",v[0].league&&v[0].league===v[1].league,`leagues ${JSON.stringify(v)}`);
      for(const [i,m] of [daniel,nik].entries())await check(m,"league.fourBalls",v[i].drops===null||v[i].drops===4,`setupDrops on ${m.user}: ${v[i].drops}`);
    }});
}
// r100 W9 chamber-kick: season 1's shootout; the rival plays on by itself while the fault phone plays up to its kick number
// CHAMBER_KICK (seeded 1-5), locks it, and the fault hits right after the lock (the pick in flight). A kick a crash loses is a
// miss by the rules (W6, Nik's choice); the checks are that the shootout ends on both phones, once, and the roulette follows.
async function chamberKickPoint(ctx,R,season){
  const {daniel,nik}=ctx;const X=faultPhone(ctx),O=X===daniel?nik:daniel;
  const kickReady=async p=>{
    const st=p.locator("#cmStage");if(!(await st.isVisible().catch(()=>false)))return false;
    if(await st.locator(".cmTurn").getAttribute("data-turn").catch(()=>null)!=="shoot")return false;
    if(!(await st.locator(".cmLock").isVisible().catch(()=>false))||!(await st.locator('.cmChoice[data-kind="shot"]').first().isEnabled().catch(()=>false)))return false;
    const kick=Number(((await st.locator(".cmTurnCount").textContent().catch(()=>""))||"").replace(/\D+/g," ").trim().split(" ")[0])||1;
    return kick>=CHAMBER_KICK;
  };
  const partner=playChamberMenOne(O,season).then(()=>null,e=>e);
  await playChamberMenOne(X,season,{stopAt:kickReady});
  const settleOne=async(m,page)=>{
    if(m===O&&page===O.page){const e=await partner;if(e)throw e;return true;}
    return playChamberMenOne({...m,get page(){return page;}},season);
  };
  await writePoint(ctx,"chamber-kick",{writer:X,ready:async p=>await kickReady(p)||await chamberOver(p),
    tap:async p=>{if(await chamberOver(p)){report.notes.push(`chamber-kick: the shootout was over before ${X.user}'s kick ${CHAMBER_KICK}`);return;}const did=await rosterRoulette.playChamberMen(p);if(did!=="chamber-kick")throw new Error(`Chamber Men: no kick locked (${did})`);},
    settle:(m,page)=>m===X&&page===X.page?playChamberMenOne(X,season).then(()=>true):settleOne(m,page),
    checks:async(check)=>{
      const doc=docData(await admin(R(`chamberMenRounds/season_${season}`)));
      await check(null,"db.chamberRound",Boolean(doc),`chamberMenRounds/season_${season} missing`);
      for(const m of [daniel,nik])await check(m,"chamber.over",await chamberOver(m.page),`${m.user} is not past Chamber Men: ${await describe(m,m.page)}`);
    }});
}
// Chamber Men stays on screen underneath the roulette, so the roulette showing is what ends it.
const chamberOver=async p=>await visible(p,"#rrStage")||await visible(p,"#rrStepPanel")||await atPrime(p)||await onTransfer(p);
async function playChamberMenBoth(ctx,season){
  await Promise.all([ctx.daniel,ctx.nik].map(m=>playChamberMenOne(m,season)));
}
// One phone's part of the shootout (its kicks and dives, the Squad screen that comes over it), until the roulette shows.
// stopAt(page): an optional early stop (the chamber-kick point stops the fault phone at its kick).
async function playChamberMenOne(m,season,{stopAt=null}={}){
  const over=chamberOver;
  const one=async m=>{
    const until=Date.now()+240000;let idleSince=Date.now();
    for(;;){
      if(await over(m.page).catch(()=>false))return;
      if(stopAt&&await stopAt(m.page).catch(()=>false))return;
      let did="";
      // r91: the Squad Management screen comes up over Chamber Men before the roulette; both phones lock (the screen waits
      // for the rival's lock).
      const squad=await rosterRoulette.playSquad(m.page).catch(()=>null);
      if(squad){did=squad;if(did!=="wait"||DEBUG)log(`  ${m.user} season ${season} Squad Management: ${did}`);}
      else if(await visible(m.page,"#cmStage").catch(()=>false)){did=await rosterRoulette.playChamberMen(m.page).catch(()=>"")||"";if(did!=="wait"||DEBUG)log(`  ${m.user} season ${season} Chamber Men: ${did}`);idleSince=Date.now();}
      else did=await pathForwardNoRoulette(m,m.page).catch(()=>"");
      if(did&&did!=="wait")idleSince=Date.now();
      if(Date.now()-idleSince>STUCK_MS||Date.now()>until)throw Object.assign(new Error(`${m.user} stuck on the way to season ${season} Chamber Men: ${await describe(m,m.page)}`),{stuck:true,page:m.page});
      await sleep(600);
    }
  };
  await one(m);
}
// The last roulette tap: the result panel's GO TO THE PRIME PACK / GO TO THE TRANSFER WAR (or I HAVE RELEASED HIM when it is the last).
async function rouletteFinalTapReady(page){
  const b=page.locator("#rrStepPanel .rrStepPrimary");
  if(!(await b.isVisible().catch(()=>false)))return false;
  const t=norm(await b.textContent().catch(()=>""));
  return /TRANSFER WAR|PRIME PACK|RELEASED HIM/i.test(t);
}
// This manager's own spin mark for the season on this page landed (B3): his role in spunRoles, or a Transfer War past NOT_STARTED.
async function ownMarkLanded(page,m){const s=await tcState(page);if(!s)return false;if(s.state)return Boolean(s.state.phase&&s.state.phase!=="NOT_STARTED");return Array.isArray(s.spunRoles)&&s.spunRoles.includes(ROLE[m.account]);}
async function spunBoth(page){const s=await tcState(page);return Boolean(s&&(s.state||Array.isArray(s.spunRoles)&&s.spunRoles.includes("playerOne")&&s.spunRoles.includes("playerTwo")));}
// pathForward without playing the roulette (the Career Start settle stops at the roulette).
async function pathForwardNoRoulette(m,page){if(await visible(page,"#cmStage")||await visible(page,"#rrStage")||await visible(page,"#rrStepPanel")||await atPrime(page))return "";return pathForward(m,page);}

async function transfersWithFaults(ctx,R,season){
  const {daniel,nik}=ctx;const both=[daniel,nik];
  // START and the early end (no fault).
  await drive(daniel,p=>p.evaluate(()=>{const b=document.getElementById("startTransferTimer");return Boolean(b&&!b.classList.contains("hidden")&&!b.disabled);}),{label:"START"});
  await daniel.page.locator("#startTransferTimer").click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="window",{label:"window"});
  await daniel.page.locator("#endTransferTimer").click({timeout:30000});
  await daniel.page.waitForFunction(()=>window.CareerModeProductionSharedTransferChallenge?.getState?.()?.state?.endRequestedRoles?.includes("playerOne")===true,null,{timeout:30000});
  await nik.page.locator("#endTransferTimer").click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="guess_entry",{label:"guesses"});
  const fillGuess=async(m,page,timeout)=>{const o=timeout?{timeout}:undefined;if(m===daniel){await page.locator("#p2Guess1Type").selectOption("league",o);await fillCombo(page,"p2Guess1Value","Premier League",timeout);}else{await page.locator("#p1Guess1Type").selectOption("nationality",o);await fillCombo(page,"p1Guess1Value","Brazil",timeout);}};
  const lockBtn=(page,name)=>page.getByRole("button",{name,exact:true});
  // QA S2 (twotabs seed 3): #completeTransferChallenge turns from LOCK MY GUESSES into LOCK MY SIGNINGS in the same element,
  // so a click aimed at one label could land on the other (and the auto-accepted confirm then locked empty signings).
  // lockClick arms a capture-phase guard first: while armed, a click on a button whose label is not the expected one is
  // stopped before any app handler sees it. The check runs at dispatch time, so the label cannot change in between.
  // It looks only at trusted clicks on a LOCK MY ... button: the marble confirm answer (an untrusted OK click fired from
  // inside the same dispatch) and every other button pass untouched.
  const lockClick=async(page,name,timeout)=>{
    await page.evaluate(label=>{window.__fijExpectLabel=label;window.__fijLockBlocked=0;if(!window.__fijLockGuard){window.__fijLockGuard=true;window.addEventListener("click",e=>{const want=window.__fijExpectLabel;if(!want||!e.isTrusted)return;const b=e.target&&e.target.closest?e.target.closest("button"):null;if(!b||!/^LOCK MY /.test((b.textContent||"").replace(/\s+/g," ").trim()))return;if((b.textContent||"").replace(/\s+/g," ").trim()!==want){e.stopImmediatePropagation();e.preventDefault();window.__fijLockBlocked=(window.__fijLockBlocked||0)+1;}},true);}},name);
    let blocked=0;
    try{await lockBtn(page,name).click({timeout});}
    finally{blocked=await page.evaluate(()=>{const n=window.__fijLockBlocked||0;window.__fijExpectLabel=null;return n;}).catch(()=>0);}
    if(blocked)report.notes.push(`${pointNow}: a ${name} click found the button relabelled (now another LOCK MY label) and was stopped before the app saw it`);
    return !blocked;
  };
  const has=(s,key,role)=>Boolean(s?.state?.[key]?.includes(role));
  // tw-guess: the other phone locks first; the fault phone's lock moves the challenge to signings.
  {
    const X=faultPhone(ctx),first=X===daniel?nik:daniel;
    await fillGuess(first,first.page);await lockClick(first.page,"LOCK MY GUESSES",30000);
    await first.page.waitForFunction(r=>window.CareerModeProductionSharedTransferChallenge?.getState?.()?.state?.guessLockedRoles?.includes(r)===true,ROLE[first.account],{timeout:30000});
    const ready=async p=>await transferPhase(p)==="guess_entry"&&await lockBtn(p,"LOCK MY GUESSES").isVisible();
    await writePoint(ctx,"tw-guess",{writer:X,landed:async()=>{const t=docData(await admin(R(`transferChallenges/season_${season}`)));return Boolean(t&&Array.isArray(t.guessLockedRoles)&&t.guessLockedRoles.includes(ROLE[X.account]));},ready,tap:async p=>{await fillGuess(X,p);await lockClick(p,"LOCK MY GUESSES",10000);},
      settle:(m,page)=>drive(m,async p=>await transferPhase(p)==="signing_entry",{page,label:"signings",stepTaps:async p=>{
        // B4: the own lock is still in flight while the guess fields are disabled (the phone reaches the signings about 3 s
        // after the tap); a re-lock then waited out Playwright's 30 s on the disabled select. Re-lock only with the fields open.
        if(await transferPhase(p)==="guess_entry"&&!has(await tcState(p),"guessLockedRoles",ROLE[m.account])&&await lockBtn(p,"LOCK MY GUESSES").isVisible()&&await p.locator(m===daniel?"#p2Guess1Type":"#p1Guess1Type").isEnabled().catch(()=>false)){await fillGuess(m,p,3000).catch(()=>{});return await lockClick(p,"LOCK MY GUESSES",5000)?"re-lock guesses":"";}return "";}}),
      checks:async(check)=>{for(const m of both){const s=await tcState(m.page);await check(m,"guesses.both",has(s,"guessLockedRoles","playerOne")&&has(s,"guessLockedRoles","playerTwo"),JSON.stringify(s?.state?.guessLockedRoles));}}});
  }
  const fillSigning=async(m,page)=>{
    if(m===daniel){await page.locator("#p1Signing1Name").fill(`QW${season}X Daniel Signing`);await page.locator("#p1Signing1Overall").fill("71");await page.locator("#p1Signing1Position").selectOption("ST");await fillCombo(page,"p1Signing1League","Premier League");await fillCombo(page,"p1Signing1Nationality","England");}
    else{await page.locator("#p2Signing1Name").fill(`ZP${season}V Nik Signing`);await page.locator("#p2Signing1Overall").fill("71");await page.locator("#p2Signing1Position").selectOption("ST");await fillCombo(page,"p2Signing1League","Serie A TIM");await fillCombo(page,"p2Signing1Nationality","Brazil");}
  };
  const signReady=async p=>await transferPhase(p)==="signing_entry"&&await lockBtn(p,"LOCK MY SIGNINGS").isVisible();
  const relockSign=m=>async p=>{if(await transferPhase(p)==="signing_entry"&&!has(await tcState(p),"signingLockedRoles",ROLE[m.account])&&await lockBtn(p,"LOCK MY SIGNINGS").isVisible()){const filled=await p.locator(m===daniel?"#p1Signing1Name":"#p2Signing1Name").inputValue().catch(()=>"");if(!filled)await fillSigning(m,p).catch(()=>{});return await lockClick(p,"LOCK MY SIGNINGS",5000)?"re-lock signings":"";}return "";};
  // tw-lock: the fault phone locks its signings first.
  const XL=faultPhone(ctx),second=XL===daniel?nik:daniel;
  await writePoint(ctx,"tw-lock",{writer:XL,landed:async()=>{const t=docData(await admin(R(`transferChallenges/season_${season}`)));return Boolean(t&&(t.phase==="COMPLETED"||Array.isArray(t.signingLockedRoles)&&t.signingLockedRoles.includes(ROLE[XL.account])));},ready:signReady,tap:async p=>{await fillSigning(XL,p);await lockClick(p,"LOCK MY SIGNINGS",10000);},
    settle:(m,page)=>drive(m,async p=>has(await tcState(p),"signingLockedRoles",ROLE[XL.account])&&await transferPhase(p)==="signing_entry",{page,label:"first signings locked",stepTaps:m===XL?relockSign(m):null}),
    checks:async(check)=>{
      const own=docData(await admin(R(`transferChallenges/season_${season}/roles/${ROLE[XL.account]}`)));await check(null,"db.ownSignings",Boolean(own),"the locked signings are not in the database");
      const other=second.page;const leak=await other.evaluate(t=>(document.body.innerText||"").includes(t),XL===daniel?`QW${season}X`:`ZP${season}V`).catch(()=>false);
      await check(second,"privacy",!leak,"the locked signing shows on the other phone before the verdict");
    }});
  // tw-verdict: the other phone's lock completes the Transfer War (the verdict). Its phone is the next point's fault phone.
  {
    const writer=second;// the second locker writes the verdict; the fault phone alternates as usual
    await writePoint(ctx,"tw-verdict",{writer,ready:signReady,tap:async p=>{await fillSigning(writer,p);await lockClick(p,"LOCK MY SIGNINGS",10000);},
      settle:(m,page)=>drive(m,async p=>await transferPhase(p)==="completed",{page,label:"verdict",stepTaps:relockSign(m)}),
      checks:async(check)=>{
        const t=docData(await admin(R(`transferChallenges/season_${season}`)));await check(null,"db.verdict",t&&/COMPLETED/.test(JSON.stringify(t.state||t)),`transfer ${JSON.stringify(t).slice(0,300)}`);
        const v=[];for(const m of both){const s=await tcState(m.page);v.push(JSON.stringify(s?.verdicts||null));}
        await check(null,"verdicts.same",v[0]===v[1]&&v[0]!=="null",`verdicts differ or are missing: ${v.join(" vs ").slice(0,600)}`);
      }});
  }
}
async function plainTransfers(ctx,season){
  const {daniel,nik}=ctx;const both=[daniel,nik];
  await drive(daniel,p=>p.evaluate(()=>{const b=document.getElementById("startTransferTimer");return Boolean(b&&!b.classList.contains("hidden")&&!b.disabled);}),{label:"START"});
  await daniel.page.locator("#startTransferTimer").click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="window",{label:"window"});
  await daniel.page.locator("#endTransferTimer").click({timeout:30000});
  await daniel.page.waitForFunction(()=>window.CareerModeProductionSharedTransferChallenge?.getState?.()?.state?.endRequestedRoles?.includes("playerOne")===true,null,{timeout:30000});
  await nik.page.locator("#endTransferTimer").click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="guess_entry",{label:"guesses"});
  await daniel.page.locator("#p2Guess1Type").selectOption("league");await fillCombo(daniel.page,"p2Guess1Value","Premier League");
  await nik.page.locator("#p1Guess1Type").selectOption("nationality");await fillCombo(nik.page,"p1Guess1Value","Brazil");
  await daniel.page.getByRole("button",{name:"LOCK MY GUESSES",exact:true}).click({timeout:30000});
  await daniel.page.waitForFunction(()=>window.CareerModeProductionSharedTransferChallenge?.getState?.()?.state?.guessLockedRoles?.includes("playerOne")===true,null,{timeout:30000});
  await nik.page.getByRole("button",{name:"LOCK MY GUESSES",exact:true}).click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="signing_entry",{label:"signings"});
  await daniel.page.locator("#p1Signing1Name").fill(`QW${season}X Daniel Signing`);await daniel.page.locator("#p1Signing1Overall").fill("71");await daniel.page.locator("#p1Signing1Position").selectOption("ST");await fillCombo(daniel.page,"p1Signing1League","Premier League");await fillCombo(daniel.page,"p1Signing1Nationality","England");
  await daniel.page.getByRole("button",{name:"LOCK MY SIGNINGS",exact:true}).click({timeout:30000});
  await nik.page.waitForFunction(()=>window.CareerModeProductionSharedTransferChallenge?.getState?.()?.state?.signingLockedRoles?.includes("playerOne")===true,null,{timeout:45000});
  await nik.page.locator("#p2Signing1Name").fill(`ZP${season}V Nik Signing`);await nik.page.locator("#p2Signing1Overall").fill("71");await nik.page.locator("#p2Signing1Position").selectOption("ST");await fillCombo(nik.page,"p2Signing1League","Serie A TIM");await fillCombo(nik.page,"p2Signing1Nationality","Brazil");
  await nik.page.getByRole("button",{name:"LOCK MY SIGNINGS",exact:true}).click({timeout:30000});
  for(const m of both)await drive(m,async p=>await transferPhase(p)==="completed",{label:"verdict"});
}
async function plainCommit(ctx,season){
  const {daniel,nik}=ctx;
  await drive(daniel,async p=>await commitLabel(p)==="LOCK & CONFIRM SEASON",{label:"commit ready"});
  await daniel.page.locator("#sharedSeasonCommitAction").click({timeout:10000});
  await drive(nik,async p=>await commitLabel(p)==="CONFIRM SEASON",{label:"ack ready"});
  await nik.page.locator("#sharedSeasonCommitAction").click({timeout:10000});
  for(const m of [daniel,nik])await drive(m,async p=>await commitLabel(p)==="SEASON CONFIRMED ✓",{label:"season confirmed"});
}
async function plainContinue(ctx,next,total){
  for(const m of [ctx.daniel,ctx.nik]){
    await drive(m,p=>p.evaluate(n=>document.getElementById("sharedMultiSeasonContinueAction")?.textContent===`CONTINUE TO SEASON ${n}`,next).catch(()=>false),{label:`CONTINUE TO SEASON ${next}`});
    await m.page.locator("#sharedMultiSeasonContinueAction").click({timeout:10000});
    await gazette.passGazette(m.page,"season").catch(()=>null);
  }
  // Chamber Men opens the season on both phones at once (they play it together), then the roulette.
  await playChamberMenBoth(ctx,next);
  for(const m of [ctx.daniel,ctx.nik]){
    // The Prime Pack round needs both phones: each one stops at it here (or at the window), and the caller plays it.
    await drive(m,async p=>await seasonIs(p,next,total)&&(await atPrime(p)||await onTransfer(p)),{label:`season ${next} Prime Pack or transfer`});
    markRouletteFinished(m,next);
  }
}
// A season's Prime Pack round without a fault (FIJ_SEASONS 5 or 10): both phones play it together (it needs both), nobody names
// the Icon, and both go on to the transfer window with both roulette marks.
async function plainPrime(ctx,season){
  PRIME="timeout";
  await Promise.all([ctx.daniel,ctx.nik].map(m=>drive(m,async p=>await onTransfer(p)&&await spunBoth(p),{label:`season ${season} Prime Pack to the transfer window`,timeout:240000})));
}
async function fillSeasonResult(page,prefix,result){
  await page.locator(`#${prefix}LeaguePosition`).fill(String(result.leaguePosition));
  await page.locator(`#${prefix}LeaguePoints`).fill(String(result.leaguePoints));
  await page.locator(`#${prefix}LeagueGoals`).fill(String(result.leagueGoals));
  for(const [suffix,key] of [["DomesticCup","domesticCup"],["ChampionsLeague","championsLeague"],["TopScorer","topScorer"],["TopAssist","topAssist"]])await page.locator(`#${prefix}${suffix}`).setChecked(Boolean(result[key]));
}
// The review heading of the results screen on show (the element keeps last season's words while another screen is up).
const reviewHeading=page=>page.evaluate(()=>{const e=document.getElementById("seasonEntry");if(!e||e.classList.contains("hidden")||!e.getClientRects().length)return "";const h=document.getElementById("seasonReviewHeading");if(!h||!h.getClientRects().length)return "";return h.textContent||"";}).catch(()=>"");
async function toResults(m,page){
  if(await visible(page,"#seasonEntry"))return true;
  // r91 Squad Management comes between the Transfer War and Season Results (not in the last season).
  const squad=await rosterRoulette.playSquad(page);if(squad)return squad==="wait"?false:squad;
  const b=page.getByRole("button",{name:"CONTINUE TO SEASON RESULTS",exact:true});
  if(await clickIf(page,b))return "continue-to-results";
  return false;
}
// Publish this manager's result from wherever the results screen is (fill, REVIEW, CONFIRM). Returns what it did.
async function publishSteps(m,page,season,R,{sacked=false}={}){
  const prefix=m.account==="daniel"?"p1":"p2";
  const heading=await reviewHeading(page);
  if(/CONFIRMED/.test(heading))return "";
  // r100 W9 sacked: a sacked result asks once more (YES, I WAS SACKED · CONFIRM); nothing is published before that tap.
  if(await clickIf(page,page.locator("#confirmSeasonCompletion").filter({hasText:/^\s*YES, I WAS SACKED · CONFIRM\s*$/})))return "sacked-confirm";
  const own=await admin(R(`seasonResults/season_${season}/roles/${ROLE[m.account]}`));if(own)return "";
  const goto=await toResults(m,page);if(goto&&goto!==true)return goto;if(!goto)return "";
  if(heading==="REVIEW YOUR SEASON RESULT"&&await clickIf(page,page.locator("#confirmSeasonCompletion")))return "confirm";
  if(await page.locator("#completeSeason").isVisible().catch(()=>false)){
    const typed=await page.locator(`#${prefix}LeaguePoints`).inputValue().catch(()=>"");
    if(typed!==String(PLAN[season-1][m.account].leaguePoints))await fillSeasonResult(page,prefix,PLAN[season-1][m.account]);
    if(sacked)await page.locator(`#${prefix}Sacked`).setChecked(true).catch(()=>{});
    await page.locator("#completeSeason").click({timeout:5000});
    await page.waitForFunction(()=>document.getElementById("seasonReviewHeading")?.textContent==="REVIEW YOUR SEASON RESULT",null,{timeout:10000}).catch(()=>{});
    if(await clickIf(page,page.locator("#confirmSeasonCompletion")))return "fill+confirm";
    return "fill";
  }
  return "";
}
async function resultsWithFaults(ctx,R,season){
  const {daniel,nik}=ctx;const both=[daniel,nik];
  // silentresults faults the phone that waits, so there the fault phone publishes first and the other one completes.
  const F=faultPhone(ctx),X=FAULT==="silentresults"?(F===daniel?nik:daniel):F,first=X===daniel?nik:daniel;
  // The other phone publishes first (no fault); the fault phone's publish completes the season's results.
  await drive(first,async p=>/CONFIRMED/.test(await reviewHeading(p))&&Boolean(await admin(R(`seasonResults/season_${season}/roles/${ROLE[first.account]}`))),{label:"first publish",stepTaps:p=>publishSteps(first,p,season,R)});
  for(const m of both)await drive(m,p=>visible(p,"#seasonEntry"),{label:"results screen",stepTaps:p=>toResults(m,p).then(x=>x===true?"":x||"")});
  await writePoint(ctx,"season-results",{writer:X,landed:async()=>Boolean(await admin(R(`seasonResults/season_${season}/roles/${ROLE[X.account]}`))),ready:p=>p.locator("#completeSeason").isVisible(),
    tap:async p=>{await fillSeasonResult(p,X.account==="daniel"?"p1":"p2",PLAN[season-1][X.account]);await p.locator("#completeSeason").click({timeout:10000});await p.waitForFunction(()=>document.getElementById("seasonReviewHeading")?.textContent==="REVIEW YOUR SEASON RESULT",null,{timeout:10000});await p.locator("#confirmSeasonCompletion").click({timeout:10000});},
    settle:(m,page)=>drive(m,async p=>await reviewHeading(p)==="BOTH MANAGERS CONFIRMED",{page,label:"both published",stepTaps:p=>publishSteps(m,p,season,R)}),
    checks:async(check)=>{
      const roles=await adminList(R(`seasonResults/season_${season}/roles`));await check(null,"db.roles",roles.length===2,`roles ${roles.map(d=>d.name.split("/").pop())}`);
      for(const d of roles){const v=docData(d),who=d.name.endsWith("playerOne")?"daniel":"nik";const want=PLAN[season-1][who];await check(null,`db.${who}.result`,JSON.stringify(v).includes(`"leaguePoints":${want.leaguePoints}`),`stored ${JSON.stringify(v).slice(0,300)}`);}
    }});
}
async function plainResults(ctx,R,season){
  const {daniel,nik}=ctx;
  for(const m of [daniel,nik])await drive(m,async p=>/CONFIRMED/.test(await reviewHeading(p))&&Boolean(await admin(R(`seasonResults/season_${season}/roles/${ROLE[m.account]}`))),{label:"publish",stepTaps:p=>publishSteps(m,p,season,R)});
  for(const m of [daniel,nik])await drive(m,async p=>await reviewHeading(p)==="BOTH MANAGERS CONFIRMED",{label:"both published"});
}
const commitLabel=page=>page.evaluate(()=>document.getElementById("sharedSeasonCommitAction")?.textContent||"").catch(()=>"");
const finalShown=page=>page.evaluate(()=>{const f=document.getElementById("finalWinnerScreen");return Boolean(f&&getComputedStyle(f).visibility!=="hidden"&&f.getClientRects().length>0&&!f.classList.contains("hidden"));}).catch(()=>false);
const closedPhase=page=>page.evaluate(()=>window.CareerModeProductionSharedTerminalClose?.getState?.()?.phase||"").catch(()=>"");
async function commitWithFaults(ctx,R,season,final){
  const {daniel,nik}=ctx;const both=[daniel,nik];
  const commitDoc=async()=>docData(await admin(R(`seasonCommits/season_${season}`)));
  const closedInDb=async()=>{const r=await admin(`rivalries/${ctx.rivalryId}`);return plain(F(r,"data","connectionState"))==="closed";};
  const commitTaps=m=>async p=>{
    // The automatic close did not run: the Showdown Champion screen offers CLOSE SHOWDOWN (counted as a manual close).
    // A player taps it, then waits a few seconds for the answer before tapping again.
    if(final&&Date.now()-(m.lastCloseTap||0)>8000&&await clickIf(p,p.getByRole("button",{name:"CLOSE SHOWDOWN",exact:true}))){m.lastCloseTap=Date.now();ctx.manualClose=(ctx.manualClose||0)+1;if(!report.notes.includes(`${pointNow}: ${m.user} needed the CLOSE SHOWDOWN tap`))report.notes.push(`${pointNow}: ${m.user} needed the CLOSE SHOWDOWN tap`);return "close-tap";}
    const label=await commitLabel(p);
    if(m===daniel&&label==="LOCK & CONFIRM SEASON"&&await clickIf(p,p.locator("#sharedSeasonCommitAction")))return "commit";
    if(m===nik&&label==="CONFIRM SEASON"&&await clickIf(p,p.locator("#sharedSeasonCommitAction")))return "ack";
    // B3: Daniel's LOCK & CONFIRM landed but his own confirm half did not; his fresh device shows CONFIRM SEASON by design.
    if(m===daniel&&p.__fijSwapped&&label==="CONFIRM SEASON"&&await clickIf(p,p.locator("#sharedSeasonCommitAction"))){const note=`${pointNow}: Daniel's fresh device showed CONFIRM SEASON (his own confirm half had not landed) and he tapped it`;if(!report.notes.includes(note))report.notes.push(note);return "own-confirm";}
    // Back on the results screen after a reload: the commit panel lives on the review card.
    return toResults(m,p).then(x=>x===true?"":x||"");
  };
  // This page already holds the Showdown CLOSED but shows neither the Champion screen nor Home (a reload or a second tab that
  // continued into it): the app says "Open the Final Winner or History from Home", so a player goes back Home. Noted, since
  // the screen it landed on (a Season 1 wheel / Career Start, or a dashboard with a dead TRANSFER CHALLENGE button) is wrong.
  const closedTaps=m=>async p=>{
    if(await closedPhase(p)!=="CLOSED"||await finalShown(p)||await visible(p,"#mainMenu")){p.__fijClosedSince=0;return "";}
    // The normal flow moves on to the Champion screen by itself; only a page left there for 10 s counts.
    if(!p.__fijClosedSince)p.__fijClosedSince=Date.now();
    if(Date.now()-p.__fijClosedSince<10000)return "";
    const screen=await p.evaluate(()=>[...document.querySelectorAll(".screen")].filter(s=>!s.classList.contains("hidden")&&s.getClientRects().length).map(s=>s.id).join(",")).catch(()=>"");
    // The way out a player takes: BACK TO HOME when offered, else close the top overlay (its ×), else BACK. A tap that an
    // overlay swallows is not a way out, so each tap must really land.
    const tap=async loc=>{if(!(await loc.isVisible().catch(()=>false)))return false;try{await loc.click({timeout:3000});return true;}catch(_){return false;}};
    const home=p.locator("button:visible").filter({hasText:/^\s*(BACK TO HOME|BACK TO SHOWDOWN HOME)\s*$/}).first();
    const closers=p.locator("[id$='Overlay']:visible button:visible").filter({hasText:/^\s*×\s*$/});
    const back=p.locator("button:visible").filter({hasText:/^\s*BACK\s*$/});
    let landed=await tap(home);
    for(let i=(await closers.count().catch(()=>0))-1;!landed&&i>=0;i--)landed=await tap(closers.nth(i));
    for(let i=0,n=await back.count().catch(()=>0);!landed&&i<n;i++)landed=await tap(back.nth(i));
    if(!landed)return "";
    const note=`${pointNow}: ${m.user} held the Showdown CLOSED but was on ${screen||"another screen"} (not the Champion screen); went back Home`;
    if(!report.notes.includes(note))report.notes.push(note);
    return "closed-back-home";
  };
  if(!final){
    await writePoint(ctx,"season-commit",{writer:daniel,landed:async()=>{const c=await commitDoc();return Boolean(c&&c.phase&&c.phase!=="COLLECTING"&&c.phase!=="OPEN");},ready:async p=>await commitLabel(p)==="LOCK & CONFIRM SEASON",tap:p=>p.locator("#sharedSeasonCommitAction").click({timeout:10000}),
      settle:(m,page)=>drive(m,async p=>m===daniel?/^(CONFIRMED ✓ · WAITING FOR RIVAL|SEASON CONFIRMED ✓)$/.test(await commitLabel(p)):["CONFIRM SEASON","SEASON CONFIRMED ✓"].includes(await commitLabel(p)),{page,label:"committed",stepTaps:m===daniel?commitTaps(m):p=>toResults(m,p).then(x=>x===true?"":x||"")}),
      checks:async(check)=>{const c=await commitDoc();await check(null,"db.commit",c&&["COMMITTED","ACKNOWLEDGED"].includes(c.phase),`commit ${JSON.stringify(c&&{phase:c.phase,revision:c.revision})}`);}});
  }else{
    await drive(daniel,async p=>await commitLabel(p)==="LOCK & CONFIRM SEASON",{label:"commit ready"});
    await daniel.page.locator("#sharedSeasonCommitAction").click({timeout:10000});
  }
  const point=final?"terminal-close":"season-ack";
  const doneGoal=m=>async p=>{
    // Closed: the Showdown Champion screen, or (a phone that reloaded after the close) Showdown Home with no live Showdown.
    if(final)return (await finalShown(p)&&await closedPhase(p)==="CLOSED")||(await closedInDb()&&await visible(p,"#mainMenu")&&!(await p.locator("#mainMenu").filter({hasText:/CONTINUE SHOWDOWN|Daniel vs Nik · Season \d+ of/}).count()));
    // A phone that reloads after the acknowledgement resumes in the next season (its roulette or Transfer Challenge).
    if(await seasonIs(p,season+1,TOTAL)&&(await visible(p,"#cmStage")||await visible(p,"#rrStage")||await visible(p,"#rrStepPanel")||await onTransfer(p)))return true;
    return await commitLabel(p)==="SEASON CONFIRMED ✓"&&await p.evaluate(n=>{const s=window.CareerModeProductionSharedCanonicalScoring?.getState?.();return s?.phase==="SCORING_RECONCILED"&&s.seasonNumber===n;},season).catch(()=>false);
  };
  await writePoint(ctx,point,{writer:nik,landed:async()=>(await commitDoc())?.phase==="ACKNOWLEDGED",ready:async p=>await commitLabel(p)==="CONFIRM SEASON",tap:p=>p.locator("#sharedSeasonCommitAction").click({timeout:10000}),
    settle:(m,page)=>drive(m,doneGoal(m),{page,label:final?"Showdown closed":"season confirmed",stepTaps:commitTaps(m),firstTaps:final?closedTaps(m):null,timeout:240000}),
    checks:async(check)=>{
      const c=await commitDoc();await check(null,"db.ack",c&&c.phase==="ACKNOWLEDGED"&&c.revision===3,`commit ${JSON.stringify(c&&{phase:c.phase,revision:c.revision})}`);
      if(final){
        // The automatic close is one attempt by design (js/productionSharedTerminalClose.js); when the quota pause makes that
        // save fail, CLOSE SHOWDOWN is the designed path out the next day, so under quota it is a note. Elsewhere it is a failure.
        if(FAULT==="quota"&&ctx.manualClose)report.notes.push(`${pointNow}: the automatic close failed in the quota pause; CLOSE SHOWDOWN (the designed fallback) closed it the next day`);
        else await check(null,"autoClose",!ctx.manualClose,"the Showdown did not close by itself: CLOSE SHOWDOWN had to be tapped");
        // F1 item 3: a phone that reloaded at the close comes back to the Showdown Champion screen, not Showdown Home.
        // B3 / lead (2026-11-24): the fresh-device Champion (F3) is out of 3.0; a swapped device must land on Home instead.
        for(const m of both){if(m.page.__fijSwapped){const home=await m.page.locator("#mainMenu").waitFor({state:"visible",timeout:30000}).then(()=>true,()=>false)||await finalShown(m.page);await check(m,"home.afterSwapClose",home,`${m.user}'s fresh device ended on ${await describe(m,m.page).catch(()=>"?")} after the close (neither Home nor the Champion screen)`);continue;}
          const shown=await m.page.waitForFunction(()=>{const f=document.getElementById("finalWinnerScreen");return Boolean(f&&getComputedStyle(f).visibility!=="hidden"&&f.getClientRects().length>0&&!f.classList.contains("hidden"));},null,{timeout:30000}).then(()=>true,()=>false);await check(m,"champion.afterReload",shown,`${m.user} ended on ${await describe(m,m.page).catch(()=>"?")} after the close (no Showdown Champion screen)`);}
      }
      if(!final){
        for(const m of both)await m.page.waitForFunction(()=>Boolean((document.getElementById("sharedHistoryConvergenceSummary")?.textContent||"").trim())||/Season [2-9]/.test(document.getElementById("seasonIndicator")?.textContent||""),null,{timeout:45000}).catch(()=>{});
        const sums=[];for(const m of both){if(await seasonIs(m.page,season+1,TOTAL)){if(m.page.__fijSwapped){report.notes.push(`${pointNow}: ${m.user}'s fresh device resumed straight into season ${season+1} (the agreed Gazette gap, B3)`);continue;}await check(m,"history.notSkipped",false,`${m.user} resumed straight into season ${season+1} (no Shared History, CONTINUE or Gazette for season ${season})`);continue;}sums.push(norm(await m.page.locator("#sharedHistoryConvergenceSummary").textContent().catch(()=>"")));}
        const want=`Daniel ${scoreSeason(PLAN[0].daniel)} - ${scoreSeason(PLAN[0].nik)} Nik`;
        await check(null,"history.same",sums.every(x=>x===sums[0]&&new RegExp(`^1 of ${TOTAL} seasons? played`).test(x)&&x.includes(want)),`Shared History: ${JSON.stringify(sums)}`);
      }
    }});
}

// ===== r100 H2-1: Standings mid-Showdown (FIJ_STANDINGS=1; hunt H2's probes, Nik: "Standings opened in the middle of a
// Showdown must always show the scores and everything, and never sit stuck loading") =====
// At career-start, season-results, season-commit and season-ack (FIJ_STANDINGS_POINTS) each phone opens STANDINGS (from Home
// when the screen has no tab) and reads THIS SHOWDOWN and CAREER: never loading for 30 s (stuck), never unavailable, and
// THIS SHOWDOWN's score equal to the acknowledged seasons in the emulator database. After season-ack each phone is also
// reopened (tab closed, the app opened again, signed in on Home, STANDINGS at once): the r100 H2-1 case. Season Results after
// both confirmed and the Champion screen after the close are held 30 s with no tap (FIJ_STANDINGS_HOLD_MS): they must not move.
// Every finding is an end check, so the run FAILs on it. Also after the close (CAREER holds the finished Showdown).
const H2_PROBE_POINTS=new Set((process.env.FIJ_STANDINGS_POINTS||"career-start,season-results,season-commit,season-ack").split(","));
const H2_HOLD_MS=Number(process.env.FIJ_STANDINGS_HOLD_MS||30000);
report.h2=report.h2||{standings:[],holds:[],findings:[]};
function h2Find(kind,detail){const f={point:pointNow,kind,detail:String(detail).slice(0,900)};report.h2.findings.push(f);report.endChecks.push({id:`standings.${kind}@${pointNow}`,pass:false,detail:f.detail});console.log(`PROBLEM H2 ${kind} at ${pointNow}: ${f.detail.slice(0,300)}`);}
const h2Screens=page=>page.evaluate(()=>[...document.querySelectorAll(".screen")].filter(s=>!s.classList.contains("hidden")&&s.getClientRects().length&&getComputedStyle(s).display!=="none").map(s=>s.id).join(",")).catch(()=>"?");
async function h2Expected(ctx){
  const rid=ctx.rivalryId;if(!rid)return null;let acked=0;
  for(let k=1;k<=TOTAL;k++){const c=docData(await admin(`rivalries/${rid}/seasonCommits/season_${k}`));if(c&&c.phase==="ACKNOWLEDGED")acked=k;else break;}
  let d=0,n=0;for(let k=0;k<acked;k++){d+=scoreSeason(PLAN[k].daniel);n+=scoreSeason(PLAN[k].nik);}return {acked,daniel:d,nik:n};
}
async function h2ReadView(page,viewId){
  return page.evaluate(id=>{const st=document.getElementById("sdgState"),fx=window.STANDINGS_FIXTURES,stage=document.querySelector("#standings [data-view]");
    const key=id==="sdgViewCareer"?"CAREER":"SHOWDOWN",model=fx&&fx.frames&&fx.frames[key]?fx.frames[key].model:null;
    return {view:stage?.dataset?.view||null,domStatus:stage?.dataset?.status||null,stateText:st&&!st.hidden?st.textContent:"",model:model?{status:model.status,score:model.score||null,season:model.season??null,totalSeasons:model.totalSeasons??null,notice:model.notice||null,standings:model.standings?{daniel:{cp:model.standings.daniel?.careerPoints,w:model.standings.daniel?.seasonWins},nik:{cp:model.standings.nik?.careerPoints,w:model.standings.nik?.seasonWins}}:null}:null};},viewId).catch(e=>({error:String(e.message).split("\n")[0]}));
}
let h2Model=null;
async function h2StandingsProbe(ctx,label,closed=false){
  const exp=await h2Expected(ctx).catch(()=>null);
  for(const m of [ctx.daniel,ctx.nik]){
    if(m.__skip)continue;
    const page=m.page,before=await h2Screens(page);const rec={point:pointNow,label,user:m.user,before,exp,views:{},closed};
    let tab=page.locator("button.sd-nav-tab[data-nav-key=standings]:visible").first();
    if(!(await tab.count().catch(()=>0))){const home=page.locator("button.sd-nav-tab[data-nav-key=home]:visible").first();rec.via="no standings tab on screen";if(await home.count().catch(()=>0)){await home.click({timeout:5000}).catch(()=>{});await sleep(1500);}else{await backHome(m);}tab=page.locator("button.sd-nav-tab[data-nav-key=standings]:visible").first();}
    if(!(await tab.count().catch(()=>0))){rec.skipped="no Standings tab reachable";report.h2.standings.push(rec);h2Find("standings.noTab",`${m.user} on ${before}: no Standings tab`);continue;}
    const readFrom=meter.events.length;
    const t0s=Date.now();await tab.click({timeout:8000}).catch(e=>{rec.clickErr=String(e.message).split("\n")[0];});
    const shown=await page.locator("#standings").waitFor({state:"visible",timeout:20000}).then(()=>true,()=>false);rec.openMs=Date.now()-t0s;
    if(!shown){h2Find("standings.neverOpened",`${m.user} from ${before}: #standings not visible after 20 s (now ${await h2Screens(page)})`);await shot(m,`h2-${pointNow}-standings-noopen`);report.h2.standings.push(rec);continue;}
    for(const id of ["sdgViewShowdown","sdgViewCareer"]){
      const v0=Date.now();await page.locator(`#${id}`).click({timeout:5000}).catch(()=>{});
      let v=null;while(Date.now()-v0<30000){v=await h2ReadView(page,id);if(v&&v.model&&v.model.status!=="loading"&&v.domStatus!=="loading")break;await sleep(250);}
      v.ms=Date.now()-v0;rec.views[id]=v;const who=`${m.user} ${id==="sdgViewCareer"?"CAREER":"THIS SHOWDOWN"} (from ${before})`;
      if(!v.model||v.model.status==="loading")h2Find("standings.stuckLoading",`${who}: still loading after 30 s ${JSON.stringify(v)}`);
      else if(v.ms>3000)h2Find("standings.slow",`${who}: ${v.ms} ms to leave loading`);
      if(v.model&&v.model.status==="unavailable")h2Find("standings.unavailable",`${who}: ${JSON.stringify(v)}`);
      if(id==="sdgViewShowdown"&&exp&&!/finalWinnerScreen/.test(before)&&!rec.closed&&v.model&&["ready","partial","empty"].includes(v.model.status)){
        const sc=v.model.score;if(exp.acked>0&&(!sc||sc.daniel!==exp.daniel||sc.nik!==exp.nik))h2Find("standings.staleShowdown",`${who}: score ${JSON.stringify(sc)} but ${exp.acked} season(s) acknowledged in the database = Daniel ${exp.daniel} Nik ${exp.nik}`);
      }
      if(v.model&&(v.model.status==="loading"||v.model.status==="unavailable"||v.ms>3000))await shot(m,`h2-${pointNow}-${id}`);
    }
    // r100 H2-1 PR B: what this open cost (both views drawn): document reads, and billed with the Rules lookups
    // (tests/browser/support/billed-meter.cjs prices them from the composed production Rules)
    {const ev=meter.events.slice(readFrom).filter(e=>e.user===m.account||e.user===m.user);rec.reads=readsOf(ev);
      try{const B=require("./support/billed-meter.cjs");h2Model=h2Model||B.loadModel();const t=B.price(h2Model,ev);rec.billed=t.billed!=null?t.billed:t.docReads+t.rulesReads;rec.rulesReads=t.rulesReads;}catch(e){rec.billedError=String(e.message).slice(0,120);}
      console.log(`H2 STANDINGS ${label} ${m.user}: THIS SHOWDOWN ${rec.views.sdgViewShowdown?.model?.status} ${JSON.stringify(rec.views.sdgViewShowdown?.model?.score||null)} season ${rec.views.sdgViewShowdown?.model?.season??"-"} in ${rec.views.sdgViewShowdown?.ms} ms; reads ${rec.reads} (billed ${rec.billed??"?"}${rec.billedError?" "+rec.billedError:""})`);}
    report.h2.standings.push(rec);writeReport();
    // Back the way a player goes: the HOME tab, then the normal path forward (CONTINUE SHOWDOWN) brings the game back.
    const home=page.locator("button.sd-nav-tab[data-nav-key=home]:visible").first();if(await home.count().catch(()=>0))await home.click({timeout:5000}).catch(()=>{});else await backHome(m);
    await page.locator("#mainMenu").waitFor({state:"visible",timeout:15000}).catch(()=>{});
    rec.backOn=await h2Screens(page);
    // The live step comes back from Home: Season Results (seasonEntry) must reopen when it was the step.
    if(/seasonEntry/.test(before)&&!/finalWinnerScreen/.test(before)&&!rec.closed){const back=await drive(m,async p=>/seasonEntry/.test(await h2Screens(p)),{label:"H2 back to Season Results",timeout:60000}).then(()=>true,()=>false);rec.resultsBack=back;if(!back)h2Find("results.notBack",`${m.user}: Season Results did not come back from Home within 60 s (now ${await h2Screens(page)})`);}
  }
}

// App reopen: the tab is closed and the app opened again in a new tab (signed in again on Home), then STANDINGS straight away.
async function h2ReopenProbe(ctx,label,closed=false){
  for(const m of [ctx.daniel,ctx.nik]){
    if(m.page.__fijSwapped)continue;
    await reopenTab(m);const page=m.page;const t0r=Date.now();
    await page.locator("#loadingScreen").waitFor({state:"hidden",timeout:60000}).catch(()=>{});
    const until=Date.now()+90000;let ok=false;
    while(Date.now()<until){
      const signed=await page.evaluate(t=>document.getElementById("onlinePlayerIdentityBadge")?.textContent===t,NAMES[m.account].toUpperCase()).catch(()=>false);
      if(signed&&await visible(page,"#mainMenu")){ok=true;break;}
      let tapped=false;for(const name of ["SIGN IN WITH GOOGLE",new RegExp(`^${NAMES[m.account]} · PLAYER`,"i")]){if(await clickIf(page,page.locator("#onlinePlayerIdentityOverlay button,[id^='onlinePlayerIdentity'] button").filter({hasText:name}))){tapped=true;break;}}
      if(!tapped&&await visible(page,"#mainMenu"))await clickIf(page,page.locator("button:visible").filter({hasText:/^\s*SIGN IN\s*$/}));
      if(!tapped&&!(await visible(page,"#mainMenu"))){const home=page.locator("button.sd-nav-tab[data-nav-key=home]:visible").first();if(await home.count().catch(()=>0))await home.click({timeout:3000}).catch(()=>{});}
      await sleep(700);
    }
    if(!ok){report.notes.push(`H2 reopen ${label}: ${m.user} not signed in on Home within 90 s (${await h2Screens(page)})`);continue;}
    report.notes.push(`H2 reopen ${label}: ${m.user} signed in on Home ${Date.now()-t0r} ms after the reopen`);
    // FIJ_STANDINGS_FRESH=1 (r100 H2-1 PR B): the phone holds no kept copy of this Showdown's numbers (a new phone, or site
    // data cleared): the copy is removed before STANDINGS is opened.
    const fresh=process.env.FIJ_STANDINGS_FRESH==="1";
    if(fresh)await page.evaluate(()=>{try{localStorage.removeItem("cms.liveStandings.v1");}catch(_e){}}).catch(()=>{});
    await h2StandingsProbe({daniel:m===ctx.daniel?m:{...ctx.daniel,__skip:true},nik:m===ctx.nik?m:{...ctx.nik,__skip:true},rivalryId:ctx.rivalryId},`reopen ${label}${fresh?" (no kept copy)":""}`,closed);
    if(process.env.FIJ_CAREER_BUTTON==="1"&&!closed)await h2CareerButtonProbe(ctx,m,`reopen ${label}`);
  }
}
// FIJ_CAREER_BUTTON=1 (r100 H2-3): after the reopen, from Home, CAREER STATISTICS must offer CURRENT RIVALRY STATISTICS (the
// pair has an active Showdown even with no finished one), and its tap must show THIS SHOWDOWN's acknowledged score.
async function h2CareerButtonProbe(ctx,m,label){
  const page=m.page,rec={point:pointNow,label,user:m.user};report.h2.careerButton=report.h2.careerButton||[];
  try{
    rec.exp=await h2Expected(ctx).catch(()=>null);
    await page.locator("#careerStatisticsButton:visible").first().click({timeout:8000});
    await page.locator("#careerStatistics").waitFor({state:"visible",timeout:20000});
    await page.locator("#loadingScreen").waitFor({state:"hidden",timeout:30000}).catch(()=>{});
    await page.waitForFunction(()=>document.getElementById("careerStatistics")?.classList.contains("careerScreenV10")&&document.getElementById("careerStatisticsRivalryButton"),null,{timeout:20000}).catch(()=>{});
    await sleep(800);
    rec.buttonShown=await page.evaluate(()=>{const b=document.getElementById("careerStatisticsRivalryButton");return Boolean(b&&!b.classList.contains("hidden")&&b.getClientRects().length&&getComputedStyle(b).visibility!=="hidden");}).catch(()=>false);
    await shot(m,`h2-${pointNow}-career-button`);
    if(!rec.buttonShown){h2Find("career.rivalryButtonHidden",`${m.user} ${label}: CURRENT RIVALRY STATISTICS is not on Career Statistics`);}
    else{
      const t0=Date.now();await page.locator("#careerStatisticsRivalryButton").click({timeout:8000});
      await page.locator("#statistics").waitFor({state:"visible",timeout:20000});
      let f=null;while(Date.now()-t0<30000){f=await page.evaluate(()=>{const d=window.RivalryFixtures,fr=d&&d.frames?Object.values(d.frames)[0]:null;return fr?{status:fr.status||null,score:fr.score||null,lifecycle:fr.ui?.lifecycle||null,notice:fr.notice||null}:null;}).catch(()=>null);if(f&&f.status&&f.status!=="loading"&&await page.locator("#loadingScreen").isHidden().catch(()=>true))break;await sleep(250);}
      rec.rivalry=f;rec.ms=Date.now()-t0;await shot(m,`h2-${pointNow}-rivalry-from-career`);
      if(!f||f.status!=="ready")h2Find("career.rivalryNotReady",`${m.user} ${label}: Rivalry Statistics from Career Statistics ${JSON.stringify(f)}`);
      else if(rec.exp&&rec.exp.acked>0&&(f.score?.daniel!==rec.exp.daniel||f.score?.nik!==rec.exp.nik))h2Find("career.rivalryStale",`${m.user} ${label}: ${JSON.stringify(f.score)} but the database says Daniel ${rec.exp.daniel} Nik ${rec.exp.nik}`);
    }
    console.log(`H2 CAREER BUTTON ${label} ${m.user}: button ${rec.buttonShown?"shown":"HIDDEN"}; Rivalry Statistics ${rec.rivalry?`${rec.rivalry.status} ${JSON.stringify(rec.rivalry.score)} ${rec.rivalry.lifecycle} in ${rec.ms} ms`:"-"}`);
  }catch(e){h2Find("career.probeError",`${m.user} ${label}: ${String(e.message).split("\n")[0]}`);}
  report.h2.careerButton.push(rec);writeReport();
  const home=page.locator("button.sd-nav-tab[data-nav-key=home]:visible").first();if(await home.count().catch(()=>0))await home.click({timeout:5000}).catch(()=>{});else await backHome(m);
  await page.locator("#mainMenu").waitFor({state:"visible",timeout:15000}).catch(()=>{});
}
// Hold: no tap for H2_HOLD_MS; the screen must not move by itself.
async function h2Hold(ctx,want,label){
  const watch=[ctx.daniel,ctx.nik].filter(m=>!m.page.__fijSwapped);const start={};
  for(const m of watch)start[m.user]=await h2Screens(m.page);
  const moved={};const until=Date.now()+H2_HOLD_MS;
  while(Date.now()<until){for(const m of watch){if(moved[m.user])continue;const s=await h2Screens(m.page);if(want.test(start[m.user])&&!want.test(s)){moved[m.user]={from:start[m.user],to:s,afterMs:H2_HOLD_MS-(until-Date.now())};}}await sleep(1000);}
  const rec={point:pointNow,label,start,moved};report.h2.holds.push(rec);
  for(const [u,v] of Object.entries(moved)){h2Find("hold.leftWithoutTap",`${u}: ${label} left by itself after ${v.afterMs} ms (${v.from} -> ${v.to})`);await shot(ctx[u],`h2-${pointNow}-hold-${u}`);}
  for(const m of watch)if(!want.test(start[m.user]))report.notes.push(`H2 hold ${label}: ${m.user} was not on it at the start (${start[m.user]})`);
}
async function writePoint(ctx,point,opts){
  const rec=await writePointCore(ctx,point,opts);
  if(process.env.FIJ_STANDINGS!=="1")return rec;
  try{
    if(point==="season-ack")await h2Hold(ctx,/seasonEntry/,"Season Results after both confirmed");
    if(point==="terminal-close")await h2Hold(ctx,/seasonEntry/,"Showdown Champion after the close");
    if(H2_PROBE_POINTS.has(point))await h2StandingsProbe(ctx,point);
    if(point==="season-ack"&&process.env.FIJ_STANDINGS_REOPEN!=="0")await h2ReopenProbe(ctx,"after season ack");
  }catch(e){h2Find("probe.error",String(e.message));}
  writeReport();return rec;
}
async function h2BeforeEpilogue(ctx){
  if(process.env.FIJ_STANDINGS!=="1")return;
  try{pointNow="after-close";await h2StandingsProbe(ctx,"after the Showdown closed",true);if(process.env.FIJ_STANDINGS_REOPEN!=="0")await h2ReopenProbe(ctx,"after close",true);
    for(const r of report.h2.standings.filter(r=>r.label==="after the Showdown closed")){const c=r.views?.sdgViewCareer?.model;if(c&&c.status==="empty")h2Find("career.missingFinished",`${r.user}: CAREER still empty right after the finished Showdown ${JSON.stringify(c)}`);}
  }catch(e){h2Find("probe.error",String(e.message));}
}

main().catch(error=>{console.error(error);try{report.verdict="FAIL";report.fatal=report.fatal||{message:String(error&&error.message||error)};writeReport();}catch(_e){}process.exit(1);});

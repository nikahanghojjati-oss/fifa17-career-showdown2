'use strict';
// Phoenix r100 FR4 (Fable FR4, End of Showdown, RC c62b429f), verified at gameplay/r100 97ebbf98:
//   FR4-02 the other phone's END SHOWDOWN on Career Start: Terminal Close's leave closes that Showdown's Career Start.
//   FR4-03 START after a pending close that was ended early (DELETED) goes on to the seasons screen.
//   FR4-04 a refresh answered before a close landed never publishes over the verified CLOSED/DELETED.
//   FR4-01 the closed Final Winner's detail read is allowed one more try per reconnect or return to the tab after its cap.
// Behaviour is proved by tests/browser/r100-fr4-end-on-career-start-audit.cjs (FR4-02, FR4-03; run here against its own
// static server), tests/browser/shared-terminal-close-audit.cjs (FR4-04) and
// tests/contracts/hunt-1017-terminal-close-recovery-contracts.cjs (FR4-01). This file pins the wiring.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const net=require('node:net');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(ROOT,file),'utf8');

const close=read('js/productionSharedTerminalClose.js');
const leave=close.slice(close.indexOf('function ptcLeaveEndedShowdown('),close.indexOf('function ptcLeaveEndedShowdown(')+1400);
assert.match(close,/function ptcCloseCareerStart\(rivalryId\)\{[\s\S]*?getElementById\("productionSharedCareerStartOverlay"\)[\s\S]*?setupRivalry&&rivalryId&&setupRivalry!==rivalryId\)return false;[\s\S]*?career\.closePanel\(\)/,'FR4-02: Terminal Close closes only this Showdown\'s Career Start, through its own closePanel');
assert.match(leave,/const careerStartClosed=ptcCloseCareerStart\(rivalryId\);\s*if\(home&&!home\.classList\.contains\("hidden"\)&&!fromEntry\)\{if\(careerStartClosed\)ptcEndedNotice\(rivalryId\);return;\}/,'FR4-02: Career Start is closed before the Home check, and a closed one is announced even when Home already shows');
assert.doesNotMatch(close.slice(close.indexOf('function ptcCloseCareerStart('),close.indexOf('function ptcLeaveEndedShowdown(')),/provider\.|ptcRefresh|await /,'FR4-02: closing Career Start reads and writes nothing');

const entry=read('js/productionSharedJourneyEntry.js');
assert.match(entry,/const endedPhase=close\.getState\?\.\(\)\?\.phase;\s*if\(endedPhase!=="CLOSED"&&endedPhase!=="DELETED"&&result\?\.ok!==true\)\{/,'FR4-03: START accepts an ended-early (DELETED) Showdown as closed');
assert.match(close,/if\(ptcStillCurrent\(request,generation\)&&terminalRead\?\.ok===true&&terminalRead\.deleted===true&&terminalRead\.rivalryState==="closed"\)\{try\{remoteApi\?\.forgetSession\?\.\(\);\}catch\(_error\)\{\}ptcPublish\(request,ptcDeletedState\(request,terminalRead\)\);return \{ok:true,status:"deleted"/,'FR4-03: the close path answers the same DELETED as ok (the two paths agree)');

const now=close.slice(close.indexOf('async function ptcRefreshNow('),close.indexOf('function ptcRefresh(){'));
assert.match(close,/function ptcEndedHeld\(request\)\{const held=ptcCurrentState\(\);return held&&held\.rivalryId===request\.rivalryId&&\(held\.phase==="DELETED"\|\|\(held\.phase==="CLOSED"&&held\.terminal===true\)\)\?held:null;\}/,'FR4-04: one check for an end this page holds');
for(const [label,re] of [['before the terminal read',/const endedBeforeRead=ptcEndedHeld\(request\);if\(endedBeforeRead\)return endedBeforeRead;\s*const terminalRead=await provider\.read/],['after the terminal read',/const terminalRead=await provider\.read\([^;]*\);\s*if\(ptcRequest\(\)\?\.key!==request\.key\)return null;\s*const endedDuringRead=ptcEndedHeld\(request\);if\(endedDuringRead\)return endedDuringRead;/],['after the final reconciliation read',/final=await finalApi\.refresh\(\);\s*if\(ptcRequest\(\)\?\.key!==request\.key\)return null;\s*const endedDuringFinal=ptcEndedHeld\(request\);if\(endedDuringFinal\)return endedDuringFinal;/]])assert.match(now,re,`FR4-04: the held end is kept ${label}`);
const audit=read('tests/browser/shared-terminal-close-audit.cjs');
assert.match(audit,/FR4-04 \$\{where\}: the late refresh keeps CLOSED/,'FR4-04: the two-context audit races a refresh against the close');

const final=read('js/seasonFinalV10.js');
assert.match(final,/permanentFailure\?\.\(result\)===true\)\{entry\.stopped=true;entry\.permanent=true;\}/,'FR4-01: a failure stored in the game is marked permanent');
assert.match(final,/await entry\.promise;[\s\S]{0,700}?if\(entry\.stopped&&!entry\.history&&!entry\.permanent&&!entry\.promise&&entry\.retryTimer===null\)\{entry\.stopped=false;entry\.attempts=CLOSED_HISTORY_MAX_ATTEMPTS-1;entry\.retryAt=0;\}\s*if\(entry\.history\|\|entry\.stopped/,'FR4-01: a reconnect or return to the tab allows exactly one more read after the cap');
assert.match(final,/const closedHistoryReads=new Map\(\),CLOSED_HISTORY_MAX_ATTEMPTS=6;/,'FR4-01: the automatic cap stays six attempts');
assert.match(read('tests/contracts/hunt-1017-terminal-close-recovery-contracts.cjs'),/await closedReaderRetriesAfterOutage\(\);/,'FR4-01: the reader behaviour is exercised');

function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.unref();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>resolve(port));});});}
async function waitForServer(port){for(let i=0;i<100;i++){const up=await new Promise(r=>{const c=net.connect(port,'127.0.0.1',()=>{c.end();r(true);});c.on('error',()=>r(false));});if(up)return;await new Promise(r=>setTimeout(r,100));}throw new Error('static server did not start');}
(async()=>{
  const port=await freePort();
  const server=spawn(process.execPath,[path.join(ROOT,'tests/support/static-server.cjs')],{cwd:ROOT,stdio:'ignore',env:{...process.env,CMS_TEST_PORT:String(port)}});
  try{
    await waitForServer(port);
    const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-fr4-end-on-career-start-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env,CMS_BASE_URL:`http://127.0.0.1:${port}/`}});
    let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
    const code=await new Promise(resolve=>run.on('close',resolve));
    assert.equal(code,0,`FR4-02/FR4-03 browser audit failed:\n${out.slice(-4000)}`);
    assert.match(out,/PASS r100 FR4-02\/FR4-03/,'the browser audit reached its end');
  }finally{server.kill();}
  console.log('PASS r100 FR4 end of Showdown contracts: END SHOWDOWN on Career Start closes it (browser), START after an ended-early close goes on (browser), a late refresh keeps CLOSED, Final Winner details retry after an outage.');
})().catch(error=>{console.error(error);process.exit(1);});

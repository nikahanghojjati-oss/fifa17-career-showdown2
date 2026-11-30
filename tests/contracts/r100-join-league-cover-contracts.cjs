'use strict';
// r100 L10 on #1676 (lead 2026-11-30): Select League opened on Nik's JOIN before the shared entry or the League Roulette board
// says it will hold (the pair not active yet) is covered by the loading screen from its first frame, never the flat dark page
// with no room (css/v10Shell.css paints #background #060709 until js/v10Setup.js v26Mount sets data-v10-setup). This file pins
// the line in js/v10Screens.js vsExpect and runs the real-browser proof (tests/browser/r100-join-league-cover-audit.cjs: the real
// game at Home, Select League opened with nothing holding it; covered whole at once, never a frame with no room, the cover down
// once it is drawn). Both fail on gameplay/r100 97ebbf98. r100 L10 on #1678: the board armed after the screen was drawn (about
// 120 ms after it opened) keeps the cover until it draws; a build that throws or never ends gives the plain wheel (the hang
// case at the 15 s cap); the board, throw and hang cases fail on acaedfe0.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
const Vs=fs.readFileSync(path.join(ROOT,'js/v10Screens.js'),'utf8');
const expect=/  function vsExpect\(id\)\{[\s\S]*?\n  \}/.exec(Vs);assert.ok(expect,'vsExpect');
assert.match(expect[0],/vsGateHold\(registry\.get\(id\)\?\.slowHold===true\|\|vsSlowDeferred\(id\)\);/,'a slow screen is covered from its first frame whatever its frame will say');
assert.doesNotMatch(expect[0],/slowHold===true&&vsHeld\(id\)/,'the cover no longer waits for the frame to say it will hold');
assert.match(fs.readFileSync(path.join(ROOT,'js/v10Setup.js'),'utf8'),/slowHold:id==="leagueWheelScreen"/,'Select League is the slow screen');
console.log('ok 1 vsExpect covers Select League from its first frame');
// r100 L10 on #1678: a board armed after the screen was drawn (but not yet revealed) can hold it; never a revealed one; capped.
const St=fs.readFileSync(path.join(ROOT,'js/leagueRouletteStep.js'),'utf8'),Se=fs.readFileSync(path.join(ROOT,'js/v10Setup.js'),'utf8');
assert.match(Vs,/function vsHoldNow\(id\)\{\n    if\(!vsIsShown\(id\)\|\|\(mounted\.has\(id\)&&!pending\.has\(id\)\)\)return false;/,'holdNow refuses only a screen that is drawn and revealed');
assert.match(Vs,/function vsHeld\(id\)\{try\{return \(!mounted\.has\(id\)\|\|\(pending\.has\(id\)&&slowNow\.has\(id\)\)\)&&registry\.get\(id\)\?\.frame\?\.\(\)===HOLD;/,'a drawn screen its module held stays held while its frame answers HOLD');
assert.match(Vs,/\}finally\{if\(!held&&!decoding\.has\(id\)&&!vsHeld\(id\)\)vsSettleDrawn\(id,revealed\);\}/,'the reveal waits while the hold stands');
assert.match(Vs,/function vsSettleDrawn\(id,reveal\)\{[\s\S]*?slowHold===true&&gate\.raisedAt\?GATE_MIN_MS-\(vsNow\(\)-gate\.raisedAt\):0;/,'a slow screen stays covered until its cover\'s minimum, on the steady clock');
assert.match(Vs,/vsNow\(\)-entry\.since<LOAD_HOLD_MAX_MS\)\{entry\.timer=root\.setTimeout\(\(\)=>vsPendingTimeout\(id\),250\);return;\}\n[\s\S]{0,300}?if\(vsIsShown\(id\)&&vsNow\(\)-entry\.since>=LOAD_HOLD_MAX_MS&&vsHeld\(id\)\)try\{registry\.get\(id\)\?\.holdCap\?\.\(\);\}catch\(_error\)\{\}\n    vsSettle\(id\);/,'at the cap the module gives up its hold before the cover lowers');
assert.match(Vs,/holdCap:typeof definition\.holdCap==="function"\?definition\.holdCap:null,/);
assert.match(Se,/holdCap:id==="leagueWheelScreen"\?v26LeagueCap:undefined,/,'Select League gives up its board at the cap');
assert.match(Se,/function v26LeagueCap\(\)\{try\{const step=root\.CareerModeLeagueRouletteStep;if\(step&&typeof step\.abandon==="function"\)step\.abandon\(\);\}catch\(_error\)\{\}\}/);
assert.match(St,/function lrsAbandon\(\)\{if\(!armed\|\|failed\|\|lrsAlive\(\)\)return false;lrsTeardown\(\);failed=true;lrsSetOn\(false\);lrsRelease\(\);lrsEmit\("failed"\);return true;\}/,'the board given up is the plain wheel, shown');
assert.match(St,/abandon:lrsAbandon,/);
console.log('ok 2 a board armed after Select League was drawn holds it until it draws; never a revealed screen; given up at the cap');
(async()=>{
  const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-join-league-cover-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env}});
  let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
  const code=await new Promise(resolve=>run.on('close',resolve));
  const lines=out.split('\n').filter(l=>!/\[err\]/.test(l));
  assert.equal(code,0,`the real-browser proof failed:\n${lines.slice(-20).join('\n')}`);
  assert.ok(lines.some(l=>l.startsWith('PASS r100 JOIN league cover')),'the proof reached its end');
  console.log('ok 3 real browser (join, board, throw, hang): covered whole from the first frame, the cover kept until the board draws, the plain wheel after a failed or endless build');
  console.log('PASS r100 JOIN league cover contracts');
})().catch(error=>{console.error(error);process.exit(1);});

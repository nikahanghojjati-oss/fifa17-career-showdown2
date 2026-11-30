'use strict';
// r100 L10 on #1676 (lead 2026-11-30): Select League opened on Nik's JOIN before the shared entry or the League Roulette board
// says it will hold (the pair not active yet) is covered by the loading screen from its first frame, never the flat dark page
// with no room (css/v10Shell.css paints #background #060709 until js/v10Setup.js v26Mount sets data-v10-setup). This file pins
// the line in js/v10Screens.js vsExpect and runs the real-browser proof (tests/browser/r100-join-league-cover-audit.cjs: the real
// game at Home, Select League opened with nothing holding it; covered whole at once, never a frame with no room, the cover down
// once it is drawn). Both fail on gameplay/r100 97ebbf98.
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
(async()=>{
  const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-join-league-cover-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env}});
  let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
  const code=await new Promise(resolve=>run.on('close',resolve));
  const lines=out.split('\n').filter(l=>!/\[err\]/.test(l));
  assert.equal(code,0,`the real-browser proof failed:\n${lines.slice(-20).join('\n')}`);
  assert.ok(lines.some(l=>l.startsWith('PASS r100 JOIN league cover')),'the proof reached its end');
  console.log('ok 2 real browser: covered whole at its first frame, no frame without its room, the cover down once drawn');
  console.log('PASS r100 JOIN league cover contracts');
})().catch(error=>{console.error(error);process.exit(1);});

'use strict';
// r100 L10 on #1678 (lead 2026-11-30): the hang case of tests/browser/r100-join-league-cover-audit.cjs, apart from
// r100-join-league-cover-contracts for the census's per-file limit (it waits for the 45 s build cap). Select League opened on
// Nik's JOIN, its board armed 120 ms later with a build that never ends: the loading screen lowers at its 15 s cap as on
// gameplay/r100 (the board goes on building, a slow board stays 3D), and at the board's own 45 s build cap the plain wheel takes
// its place, so a Showdown never stalls on a board that will not draw.
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
(async()=>{
  const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-join-league-cover-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env,R100_JL_CASES:'hang',R100_JL_PORT:process.env.R100_JL_HANG_PORT||'4393'}});
  let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
  const code=await new Promise(resolve=>run.on('close',resolve));
  const lines=out.split('\n').filter(l=>!/\[err\]/.test(l));
  assert.equal(code,0,`the hang proof failed:\n${lines.slice(-20).join('\n')}`);
  assert.ok(lines.some(l=>l.startsWith('PASS r100 JOIN league cover (hang)')),'the hang proof reached its end');
  console.log(`ok 1 ${(lines.find(l=>l.includes('"name":"hang"'))||'').slice(0,400)}`);
  console.log('PASS r100 JOIN league hang contracts: a board build that never ends lets the cover down at 15 s and gives the plain wheel at its 45 s build cap.');
})().catch(error=>{console.error(error);process.exit(1);});

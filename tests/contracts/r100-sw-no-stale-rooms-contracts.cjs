'use strict';
// Phoenix r100 premium-only (Nik 2026-11-25: "the game must never be able to load the old low-quality versions again"):
// every network fetch the service worker makes for a picture or an unversioned shell file bypasses the browser's HTTP cache
// (cache "no-cache": a 304 for an unchanged file, the new bytes for a re-cut one), so a release can never keep the previous
// release's same-name room. This file fails if any fetch in the worker drops that rule, and runs the real-browser proof
// (tests/browser/r100-sw-no-stale-rooms-audit.cjs: the real game and worker, Pages-like caching, an update to a new
// revision, a re-cut Home room; the new room shows and is kept, and Home still opens offline).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
const sw=fs.readFileSync(path.join(ROOT,'service-worker.js'),'utf8');

assert.match(sw,/function revalidatedRequest\(request\)\{ return new Request\(request,\{cache:"no-cache"\}\); \}/,'one helper: the page\'s request, revalidated');
assert.match(sw,/function requestForShellPath\(path\)\{ return new Request\(versionedShellUrl\(path\), \{ cache: "no-cache", credentials:"same-origin" \}\); \}/,'the shell, install and offline pack: no-cache');
assert.match(sw,/function networkOnlyRequest\(request\)\{ return new Request\(request,\{cache:"reload"\}\); \}/,'network-only pages: reload');
const image=/async function v10ImageResponse[\s\S]*?\n\}/.exec(sw)[0];
assert.match(image,/const response=await fetch\(revalidatedRequest\(request\)\);/,'an image this release has not kept is asked of the server');
const unversioned=/async function unversionedShellResponse[\s\S]*?\n\}/.exec(sw)[0];
assert.match(unversioned,/fetch\(revalidatedRequest\(request\)\)/,'an unversioned shell file (marble tiles) missing from the shell cache is asked of the server');

// Every fetch( in the worker, by what it fetches. A bare fetch(request) is allowed only for a navigation (an HTML page, whose
// fallback is the network when no shell is cached), never for a picture or an asset.
const calls=[...sw.matchAll(/(?<![A-Za-z_.])fetch\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map(m=>({arg:m[1].trim(),at:m.index}));
const navigate=/if\(request\.mode==="navigate"\)\{[\s\S]*?\n    \}/.exec(sw);assert.ok(navigate,'the navigation block');
const inNavigation=at=>at>navigate.index&&at<navigate.index+navigate[0].length;
const allowed=[/^requestForShellPath\(path\)$/,/^revalidatedRequest\(request\)$/,/^networkOnlyRequest\(request\)$/,/^new Request\(url\.href,\{cache:"no-store",credentials:"same-origin"(,signal:controller\.signal)?\}\)$/];
assert.ok(calls.length>=8,`found the worker's fetches (${calls.length})`);
for(const call of calls){
  if(call.arg==='request'&&inNavigation(call.at))continue;
  assert.ok(allowed.some(re=>re.test(call.arg)),`fetch(${call.arg}) must bypass the HTTP cache (no-cache, no-store or reload)`);
}
console.log(`ok 1 every one of the worker's ${calls.length} fetches revalidates or bypasses the HTTP cache (bare fetch(request) only for navigations)`);

(async()=>{
  const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-sw-no-stale-rooms-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env}});
  let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
  const code=await new Promise(resolve=>run.on('close',resolve));
  const lines=out.split('\n').filter(l=>!/\[err\]/.test(l));
  assert.equal(code,0,`the real-browser proof failed:\n${lines.slice(-30).join('\n')}`);
  assert.ok(lines.some(l=>/^PASS r100 no stale rooms/.test(l)),'the proof reached its end');
  const cost=lines.find(l=>l.includes('firstBootOfNewRelease'));if(cost)console.log(`ok 2 ${cost}`);
  console.log('PASS r100 no stale rooms contracts: every picture and asset fetch in the worker revalidates, and after an update the re-cut room shows, is kept and works offline.');
})().catch(error=>{console.error(error);process.exit(1);});

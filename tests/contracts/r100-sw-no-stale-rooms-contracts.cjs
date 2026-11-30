'use strict';
// Phoenix r100 premium-only (Nik 2026-11-25: "the game must never be able to load the old low-quality versions again"):
// every network fetch the service worker makes for a picture or an unversioned shell file asks for this release's own URL
// (?v=<RUNTIME_REVISION>) with cache "no-cache", so neither the browser's HTTP cache nor a CDN edge still holding the previous
// release's bytes for the plain URL can hand the new release an old same-name room. This file fails if any fetch in the worker drops that rule, and runs the real-browser proof
// (tests/browser/r100-sw-no-stale-rooms-audit.cjs: the real game and worker, Pages-like caching, an update to a new
// revision, a re-cut Home room, once with the browser's HTTP cache holding the old room and once with a stale edge; the new
// room shows and is kept, and Home still opens offline).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
const sw=fs.readFileSync(path.join(ROOT,'service-worker.js'),'utf8');

assert.match(sw,/function revalidatedRequest\(path\)\{ return requestForShellPath\(path\); \}/,'one helper: this release\'s own URL, revalidated');
assert.match(sw,/function requestForShellPath\(path\)\{ return new Request\(versionedShellUrl\(path\), \{ cache: "no-cache", credentials:"same-origin" \}\); \}/,'the shell, install, offline pack and picture misses: ?v= and no-cache');
assert.match(sw,/function versionedShellUrl\(path, revision = RUNTIME_REVISION\)\{\s*const url = scopeUrl\(path\); url\.searchParams\.set\("v", revision\); return url\.href;/,'?v= is this release\'s revision');
assert.match(sw,/function networkOnlyRequest\(request\)\{ return new Request\(request,\{cache:"reload"\}\); \}/,'network-only pages: reload');
const image=/async function v10ImageResponse[\s\S]*?\n\}/.exec(sw)[0];
assert.match(image,/const response=await fetch\(revalidatedRequest\(path\)\);/,'an image this release has not kept is asked of the server at this release\'s URL');
assert.match(image,/const key=scopeUrl\(path\)\.href;/,'it is kept under its plain URL, so lookups and the offline pack still find it');assert.match(image,/cache\.put\(key,response\.clone\(\)\)/);
const unversioned=/async function unversionedShellResponse[\s\S]*?\n\}/.exec(sw)[0];
assert.match(unversioned,/fetch\(revalidatedRequest\(path\)\)/,'an unversioned shell file (marble tiles) missing from the shell cache is asked of the server');

// Every fetch( in the worker, by what it fetches. A bare fetch(request) is allowed only for a navigation (an HTML page, whose
// fallback is the network when no shell is cached), never for a picture or an asset.
const calls=[...sw.matchAll(/(?<![A-Za-z_.])fetch\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map(m=>({arg:m[1].trim(),at:m.index}));
const navigate=/if\(request\.mode==="navigate"\)\{[\s\S]*?\n    \}/.exec(sw);assert.ok(navigate,'the navigation block');
const inNavigation=at=>at>navigate.index&&at<navigate.index+navigate[0].length;
const allowed=[/^requestForShellPath\(path\)$/,/^revalidatedRequest\(path\)$/,/^networkOnlyRequest\(request\)$/,/^new Request\(url\.href,\{cache:"no-store",credentials:"same-origin"(,signal:controller\.signal)?\}\)$/];
assert.ok(calls.length>=8,`found the worker's fetches (${calls.length})`);
for(const call of calls){
  if(call.arg==='request'&&inNavigation(call.at))continue;
  assert.ok(allowed.some(re=>re.test(call.arg)),`fetch(${call.arg}) must bypass the HTTP cache (no-cache, no-store or reload)`);
}
console.log(`ok 1 every one of the worker's ${calls.length} fetches revalidates or bypasses the HTTP cache (bare fetch(request) only for navigations)`);

(async()=>{
  // Both stages: the browser's HTTP cache holds the old room, and a CDN edge holds it for the plain URL.
  for(const stage of ['browser','edge']){
    const run=spawn(process.execPath,[path.join(ROOT,'tests/browser/r100-sw-no-stale-rooms-audit.cjs')],{cwd:ROOT,stdio:['ignore','pipe','pipe'],env:{...process.env,R100_SW_STAGE:stage}});
    let out='';run.stdout.on('data',d=>{out+=d;});run.stderr.on('data',d=>{out+=d;});
    const code=await new Promise(resolve=>run.on('close',resolve));
    const lines=out.split('\n').filter(l=>!/\[err\]/.test(l));
    assert.equal(code,0,`the real-browser proof (${stage} stage) failed:\n${lines.slice(-30).join('\n')}`);
    assert.ok(lines.some(l=>l.startsWith(`PASS r100 no stale rooms (${stage} stage)`)),`the ${stage} proof reached its end`);
    const cost=lines.find(l=>l.includes('firstBootOfNewRelease'));console.log(`ok ${stage} ${cost||''}`);
  }
  console.log('PASS r100 no stale rooms contracts: every picture and asset fetch in the worker asks for this release\'s own URL and revalidates, and after an update the re-cut room shows, is kept and works offline, past a stale HTTP cache and a stale edge.');
})().catch(error=>{console.error(error);process.exit(1);});

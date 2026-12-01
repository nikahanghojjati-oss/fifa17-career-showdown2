# Fable 5.2 bounded hunt G9: League Roulette and Ball Game: order, both phones see the same result, reload mid-reveal

You are an independent red-team reviewer on a BOUNDED hunt: one narrow area of the game. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 10 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo). Each plays on his own phone or Chromebook, and both share one Firebase Firestore database (Spark free tier, billing off: every read and write counts; the Firestore cache is memory-only).
- Sign-in is a Google popup (Firebase Auth). Permanent pairing: Daniel's phone shows a code, Nik taps JOIN on Home; UNPAIR in Settings. Only Daniel starts a Showdown and picks 1, 3, 5 or 10 seasons.
- Setup (once per Showdown): League Roulette picks the league (balls dropped turn by turn), then Ball Game (club assignment) deals each manager his club, then Career Start (each taps I STARTED AT).
- Each season runs in this order, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette (RRR: each goal loads one bullet into the opponent's gun, ONE trigger pull per season) -> Squad Management board -> Prime Pack (guess a masked player: 4/3/2/1 points or nothing, never both managers) -> Transfer War (a shared 15-minute window on the server clock, then private guesses and signings, LOCK) -> the season is played in FIFA -> Season Results (each manager enters and publishes his own result; private until both publish) -> the ONE shared Season Commit (Daniel's LOCK & CONFIRM SEASON, Nik's CONFIRM SEASON, both acknowledgements) -> CONTINUE to the next season, or after the last season Terminal Close and the Final Winner / Showdown Champion screen.
- Sacked: either manager ticks it on Season Results, and the Showdown ends after that season; points so far decide. END SHOWDOWN (either manager) ends it early; ended-early Showdowns never count.
- Scoring: Europa League +3 or Champions League +5, never both. Perfect season 15, Golden Showdown 150 (10 seasons). No tiebreak anywhere: equal points = DRAW.
- Finished Showdowns feed History, Standings CAREER and career totals at once.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is ever dimmed or covered; one manager's phone must never invent the other's action; a private pick, guess, signing or score never shows before the game reveals it.

## The bar ("Phoenix")
No FAIR, NORMAL-PLAY sequence may block or visibly glitch a Showdown. Any phone can reload, be killed, go offline, sleep, be swapped for another device (fresh browser, same manager signs in), run two tabs, or have its clock jump mid-season, and the Showdown must resume exactly where the shared record says, with nothing lost, repeated or invented, and every tap landing at most once. Safety stays in the background: no new confirm dialogs, warnings or extra taps.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 811169525b1267979d63d467cf06c942898affc9 (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Files are cut to the functions that decide THIS area. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).

## Threat model (important)
This is a private two-player tool.
- **Out of scope:** anything that needs a modified app, the console, hand-made Firestore requests, a third person, a stolen account, or "an attacker". Also out: old saves, old app versions, mixed versions, upgrade paths and in-progress games from older builds. The game has not launched, so there is no backward compatibility; both phones always run this build. The ONE old thing that must keep working is the finished Arsenal v Burnley Showdown in History (same numbers everywhere).
- **In scope:** anything that can happen in NORMAL play on the real app:
  - two phones acting at the same instant, double taps, retries after a network error;
  - a phone offline, asleep or hidden, a tab killed or reloaded at any moment, two tabs of one manager;
  - a phone swapped for a fresh browser mid-season, a phone joining late;
  - a phone clock minutes off or jumping, a slow network or a slow phone;
  - a listener stream that dies silently (the SDK serves cached copies and calls no error callback);
  - a service-worker update of this same build.

## This area
Showdown setup, once per Showdown, from one shared ledger (`sharedSetup/authoritative`, js/sharedShowdownSetup.js):
- **League Roulette:** the league is decided by the shared setup (Daniel's first ball commits the league); four balls drop turn by turn, each written by the manager whose turn it is (the ledger's `drops`). js/leagueRouletteStep.js only shows it: a ball the ledger gained while the screen is up rolls; a ball dropped before the screen opened (reload, late join, back from Home) shows at once and never rolls again. The Reus Gate holds Select League until the board's first frame; no WebGL opens the plain wheel.
- **Ball Game (club assignment):** each manager's club is drawn from the ledger (`boundIndex`, `boundDraw`, a seed both phones share); js/clubDrawStep.js shows the draw, js/productionSharedShowdownPresentation.js drives the screens (`ssjpRenderLeague`, `ssjpRenderDraw`, `ssjpDecideDraw`, `ssjpDecideControl`) and opens Career Start.
- Writes go through js/productionSharedShowdownSetup.js (`mutateNow`, `stepAlreadyShown`) and js/sparkSharedShowdownSetup.js (`mutate`, `drop`).

## What counts as a finding
Only something that BLOCKS or VISIBLY GLITCHES normal play in this area: a stuck screen, the wrong screen, a lost or doubled tap, a wrong number, private information shown early, a step skipped or repeated. A finding must give:
1. what the player sees;
2. an exact sequence of normal actions (and timings, if any) that causes it;
3. the file:line(s) in THIS packet that cause it, with a short quote;
4. its severity;
5. the smallest fix idea (one line).

You cannot run the code, so label each finding:
- **TRACED:** you followed every step through the quoted code and are sure;
- **UNSURE:** it depends on code not in this packet, or on timing you could not settle. Say exactly what.

Never present a guess as a bug. Before reporting, try to refute each finding yourself by looking for the guard that would stop it, and drop it if you find one. "NO BUG FOUND" is a good answer when it is true.

**Severity:**
- **P0:** a Showdown can't continue for good, data is lost or corrupted, or a wrong winner or wrong points stick;
- **P1:** a step is blocked until a reload or worse, a tap lands twice or never, a wrong result sticks, or a private value shows early;
- **P2:** wrong or stuck but recovers by itself within about a minute or with one tap;
- **P3:** cosmetic or wording.

## Do not report
- style, naming, refactors, tests or comments;
- looks, fonts or layout;
- performance, unless it costs Firebase reads in normal play (then give the count per season);
- fixes that add a confirm dialog, a warning or an extra tap;
- anything under "Known" below (it is already verified, fixed or decided).

Report at most 5 findings, and stop when you have 2 TRACED P0/P1s.

## Report format (plain words, one markdown answer)
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (81116952).
- Then one block per finding: ID (G9-01, G9-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Same result on both phones.** Can the two phones show a different league, a different club for a manager, or a ball count that differs from the ledger (`lrsSync`, `lrsCatchUp`, `cdsStoredStops`, `cdsSync`, `boundDraw`)? Can a reload mid-reveal show a different club than the one already revealed?
2. **Order and turns.** Can a ball be dropped out of turn, twice, or by the wrong manager; can the Ball Game open before the league is committed, or Career Start before both clubs are dealt? Cover a double tap, both phones tapping at once, and a stale ledger copy (`stepAlreadyShown`, `ssjpDecideControl`, the Rules' drops checks).
3. **Never stuck.** Can a phone sit on Select League, the roulette or the Ball Game for good: the Reus Gate holding past its cap (`lrsHolding`, `lrsArm`, `BUILD_CAP_MS`), a ball the ledger has that never shows, a draw waiting on the rival who already acted (`ssjpWatchWait`), or `ssjpAutoForwardToClubs` / `ssjpMaybeAutoOpenCareerStart` never firing?
4. **Reload and late join.** A phone reloaded or joined late at each point (balls 0-4, mid-draw, after the draw, on Career Start): does it land on the right screen with the right state, without replaying a roll as new or re-asking for a tap already made?
5. **Rules.** Do the shared-setup Rules refuse a normal drop, draw or season-length commit, or accept one out of turn?

## Known (do not report)
- FR4-02 (Career Start panel left open in the hidden Club screen after END SHOWDOWN) FIXED #1674.
- #1670 (League Roulette cover) is merged; League Roulette has no Firestore read, write or listener of its own (by design).
- Without WebGL the screen opens on the plain wheel and the text steps (by design).
- Look, camera, the 3D bowl and animation timing are out of scope; only a wrong, missing or out-of-order result counts.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/leagueRouletteStep.js (365 lines in total)
### lines 84-121
```javascript
84:   function lrsFreshSync(){synced=new Promise(resolve=>{markSynced=resolve;});}
85:   lrsFreshSync();
86:   const listeners=new Set();
87: 
88:   function lrsEmit(type,data){for(const fn of [...listeners]){try{fn(type,data||{});}catch(_error){}}}
89:   function lrsDoc(){return root.document||null;}
90:   function lrsById(id){const d=lrsDoc();return d&&typeof d.getElementById==="function"?d.getElementById(id):null;}
91:   function lrsAlive(){return Boolean(scene&&scene.alive);}
92:   function lrsShown(){const el=lrsById(SCREEN_ID);return Boolean(el&&!el.classList.contains("hidden"));}
93:   function lrsStyle(){
94:     const d=lrsDoc();if(!d||lrsById(STYLE_ID))return;
95:     const el=d.createElement("style");el.id=STYLE_ID;el.textContent=CSS;(d.head||d.documentElement).appendChild(el);
96:   }
97:   async function lrsLoad(){
98:     const [key,path,ready]=SCENE;if(ready())return true;
99:     if(typeof root.loadRuntimeScript!=="function")return false;
100:     await root.loadRuntimeScript(key,path,ready);return ready();
101:   }
102:   function lrsCover(){try{const screens=root.CareerModeV10Screens;if(lrsShown()&&screens&&typeof screens.holdNow==="function")screens.holdNow(SCREEN_ID);}catch(_error){}}
103:   // The held screen opens: js/v10Screens.js draws it now that frame() no longer answers HOLD.
104:   function lrsRelease(){try{const screens=root.CareerModeV10Screens;if(screens&&typeof screens.show==="function")void screens.show(SCREEN_ID).catch(()=>{});}catch(_error){}}
105:   function lrsSetOn(on){
106:     const wheel=lrsById("leagueWheel"),screen=lrsById(SCREEN_ID);
107:     if(wheel)wheel.classList.toggle("lr3d-on",on);if(screen)screen.classList.toggle("lr3d-on",on);
108:     // phones and tablets: the room without the two men behind the big board (Nik 2026-11-22)
109:     const html=lrsDoc()&&lrsDoc().documentElement;if(html)html.classList.toggle("lr3d-room",on);
110:     if(!on)lrsLiftLine(false);
111:   }
112:   // rebuild: the board is built again in place (a lost WebGL context), so the screen keeps the 3D room and never shows the
113:   // plain wheel meanwhile.
114:   function lrsTeardown(rebuild=false){
115:     generation+=1;
116:     const was=scene;scene=null;mountPromise=null;playing=null;planKey="";
117:     if(lostTimer!==null){root.clearTimeout(lostTimer);lostTimer=null;}
118:     if(was){try{was.dispose();}catch(_error){}}
119:     if(host){host.remove();host=null;}lastBox="";
120:     if(!rebuild)lrsSetOn(false);
121:   }
```
### lines 231-296
```javascript
231:   function lrsArm(on){
232:     if(!on){lrsTeardown();failed=false;target={seed:"",winner:null,drops:0,instant:false};ledgerSeen=false;firstDrops=0;lrsFreshSync();}
233:     armed=Boolean(on);
234:     return armed;
235:   }
236:   // Nik 2026-11-26 ("League Roulette always the 3D board, never the old wheel, in every clubhouse"): a shared Showdown's League
237:   // Roulette is the 3D board also before both players are connected (Daniel's WAITING FOR NIK, a reload while waiting, Nik
238:   // waiting for Daniel). js/v10Setup.js arms it idle as the screen opens: the board is built with no plan and no ball (the same
239:   // five sections whatever the league), and takes the ledger once the shared presentation gives it. No read, no write.
240:   function lrsIdle(){
241:     armed=true;
242:     if(!ledgerSeen)markSynced();
243:     return armed;
244:   }
245:   // js/v10Setup.js: hold Select League (the loading screen stays) while the armed board is not drawn yet.
246:   function lrsHolding(){return armed&&!failed&&!lrsAlive();}
247: 
248:   function lrsEnsure(rebuild=false){
249:     if(!armed||failed)return Promise.resolve(null);
250:     const wheel=lrsById("leagueWheel");if(!wheel)return Promise.resolve(null);
251:     if(lrsAlive()&&host&&host.parentNode===wheel)return Promise.resolve(scene);
252:     // #1669 L10 (2026-11-29): a board already on its way (started while Select League was hidden, so with no cover) still asks for
253:     // the cover now the screen shows: before, this early return left the screen up with no board and no room behind it (the
254:     // loading screen gone, #background empty, then the loading screen back over the drawn board). A rebuild after a lost
255:     // context keeps its room on, uncovered, as before.
256:     if(mountPromise){if(!mountRebuild)lrsCover();return mountPromise;}
257:     lrsTeardown(rebuild===true);mountRebuild=rebuild===true;
258:     // r100 audit F2: the loading screen is up, whole, before the board starts building (its shader compile can hold the page
259:     // for seconds on a phone): js/v10Screens.js holds Select League from here until the board has drawn and its room is decoded.
260:     if(rebuild!==true)lrsCover();
261:     const gen=generation;
262:     lrsStyle();lrsWatchScreen();
263:     const box=lrsDoc().createElement("div");box.className="lr3dHost";box.setAttribute("aria-hidden","true");
264:     // a desktop board waits, unseen, for its place in the room (measured once the screen shows), so it never jumps
265:     if(typeof root.matchMedia==="function"&&root.matchMedia(DESKTOP_MQ).matches)box.style.visibility="hidden";
266:     host=box;wheel.classList.add("lr3d-on");wheel.appendChild(box);
267:     const run=(async()=>{
268:       let made=null;
269:       try{
270:         if(await lrsLoad()){
271:           await synced;if(gen!==generation||!armed)return null;
272:           const R=root.CareerModeLeagueRoulette3d,first=target;
273:           made=await R.mount(box,{seed:first.seed,winner:first.winner||undefined,stage:first.winner?first.drops:0});
274:           if(made&&first.winner)planKey=`${first.seed}|${first.winner}`;
275:         }
276:       }catch(_error){made=null;}
277:       if(gen!==generation||!armed){if(made){try{made.dispose();}catch(_error){}}return null;}
278:       if(!made){failed=true;box.remove();if(host===box)host=null;lrsSetOn(false);lrsRelease();lrsEmit("failed");return null;}
279:       scene=made;lrsSetOn(true);lrsWatchLayout();lrsLayout();lrsWatchContext(box,made);
280:       made.on((type,data)=>lrsEmit(type,data));
281:       lrsRelease();lrsEmit("ready",{stage:made.stage});
282:       void lrsCatchUp();
283:       return made;
284:     })();
285:     mountPromise=run;
286:     // r100 L10 on #1678 (lead 2026-11-30): a build that never ends (a GPU that never answers) is given up BUILD_CAP_MS after it
287:     // started, as a failed build is: the plain wheel, so a Showdown never stalls on a board that will not draw. Far past any slow
288:     // board (CI's four SwiftShader builds at once: 11-15 s; a phone compiling shaders: seconds), so a slow board stays 3D. The
289:     // loading screen itself lowers at its own 15 s cap (js/v10Screens.js LOAD_HOLD_MAX_MS), as before; the board goes on building.
290:     const capTimer=root.setTimeout(()=>{
291:       if(gen!==generation||mountPromise!==run||lrsAlive()||failed||!armed)return;
292:       lrsTeardown();failed=true;lrsSetOn(false);lrsRelease();lrsEmit("failed",{reason:"build-cap"});
293:     },BUILD_CAP_MS);
294:     run.finally(()=>{root.clearTimeout(capTimer);if(mountPromise===run)mountPromise=null;});
295:     return run;
296:   }
```
### lines 304-359
```javascript
304:   function lrsWatchContext(box,made){
305:     const canvas=typeof box.querySelector==="function"?box.querySelector("canvas"):null;if(!canvas||typeof canvas.addEventListener!=="function")return;
306:     const rebuild=()=>{lostTimer=null;if(scene!==made||!armed||failed)return;lrsEmit("lost",{stage:made.stage});lrsTeardown(true);if(lrsShown())void lrsEnsure(true);else lrsSetOn(false);};
307:     canvas.addEventListener("webglcontextlost",()=>{if(scene!==made||lostTimer!==null)return;lostTimer=root.setTimeout(rebuild,LOST_WAIT_MS);});
308:     canvas.addEventListener("webglcontextrestored",()=>{if(scene!==made||lostTimer===null)return;root.clearTimeout(lostTimer);lostTimer=null;});
309:   }
310:   // The board follows the ledger. instant: show it as it stands (a Showdown opened before the roulette).
311:   // The first ledger this board is given shows its balls at once: a board built idle before it (above) never rolls a ball
312:   // dropped before this page saw the ledger (a reload, a late join), exactly as a board built on that ledger.
313:   function lrsSync(next){
314:     // (Codex P2 on #1633) kept until the board has shown them: the screen syncs the same ledger again on every board event.
315:     const drops=Math.max(0,Math.min(4,Number(next&&next.drops)|0));
316:     if(!ledgerSeen){ledgerSeen=true;firstDrops=drops;}
317:     target={seed:String(next&&next.seed||""),winner:next&&next.winner||null,drops,instant:Boolean(next&&next.instant)};
318:     markSynced();
319:     if(lrsAlive())void lrsCatchUp();
320:   }
321:   // Something for the board to do: a plan to take (before the first ball) or a ball the ledger holds that it has not shown.
322:   function lrsBehind(){
323:     if(!lrsAlive()||!target.winner)return false;
324:     return planKey!==`${target.seed}|${target.winner}`||scene.stage<target.drops;
325:   }
326:   // "settled" is told only after the board has shown something, so a screen that answers it by syncing again (the
327:   // presentation re-renders on every event) never loops; and the run is the playback guard before any event goes out.
328:   function lrsCatchUp(){
329:     if(playing)return playing;
330:     if(!lrsBehind())return Promise.resolve();
331:     let shown=false;
332:     const run=(async()=>{
333:       await null;
334:       for(let guard=0;guard<8&&lrsAlive();guard+=1){
335:         const s=scene;
336:         if(!target.winner)return;
337:         const key=`${target.seed}|${target.winner}`;
338:         if(planKey!==key){if(s.stage!==0||s.busy||!s.setPlan(target.seed,target.winner))return;planKey=key;}
339:         if(s.stage>=target.drops)return;
340:         shown=true;
341:         const atOnce=target.instant?target.drops:Math.min(target.drops,firstDrops);
342:         if(s.stage<atOnce){s.showStage(atOnce);lrsEmit("merged",{stage:s.stage});continue;}
343:         const index=s.stage;lrsEmit("rolling",{index});
344:         await s.drop(index);
345:         if(scene!==s)return;
346:       }
347:     })();
348:     playing=run;
349:     run.catch(()=>{}).finally(()=>{if(playing===run)playing=null;if(shown)lrsEmit("settled",{stage:lrsStage()});});
350:     return run;
351:   }
352: 
353:   function lrsStage(){return lrsAlive()?scene.stage:0;}
354:   function lrsBusy(){return Boolean(playing)||Boolean(lrsAlive()&&scene.busy);}
355:   // Every ball the ledger holds has been shown (or there is no board to show it on).
356:   function lrsCaughtUp(){return failed||!armed||(lrsAlive()&&!lrsBusy()&&scene.stage>=target.drops);}
357:   // The league name for a ball already rested (the plan both phones share), for the screen's words.
358:   function lrsLeagueOut(index){const p=lrsAlive()?scene.plan:null;return p&&p.drops[index]?p.drops[index].league:null;}
359:   function lrsOn(fn){listeners.add(fn);return()=>listeners.delete(fn);}
```

## FILE: js/clubDrawStep.js (304 lines in total)
### lines 56-62
```javascript
56:   // The stop each manager has in Firebase (confirmedRoles and stops are in the same order).
57:   function cdsStoredStops(setup){
58:     const out={playerOne:null,playerTwo:null};
59:     if(!cdsIsDraw(setup)||!Array.isArray(setup.confirmedRoles)||!Array.isArray(setup.stops))return out;
60:     setup.confirmedRoles.forEach((role,index)=>{if(ROLES.includes(role)&&cdsValidStop(setup.stops[index]))out[role]=setup.stops[index];});
61:     return out;
62:   }
```
### lines 83-89
```javascript
83:   function cdsPending(ctx,setup){
84:     const key=cdsPendingKey(ctx,setup);
85:     if(memoryPending&&memoryPending.key===key)return memoryPending.stop;
86:     const store=cdsStore();if(!store)return null;
87:     try{const value=JSON.parse(store.read(cdsSlot(ctx))||"null");if(value&&value.key===key&&cdsValidStop(value.stop)){memoryPending={key,stop:value.stop,saved:true};return value.stop;}}catch(_error){}
88:     return null;
89:   }
```
### lines 219-265
```javascript
219:   // Builds the draw for this Setup (both phones build the same balls from the same candidates). Resolves true once the
220:   // scene (or the flat stand-in) is ready to show: the Club screen opens only then (Reus Gate).
221:   function cdsPrepare(setup,ctx){
222:     const digest=cdsDigest(setup),key=`${digest}|${ctx&&ctx.role}`;
223:     if(!digest)return Promise.resolve(false);
224:     if(scene&&sceneKey===key&&scene.alive!==false)return Promise.resolve(true);
225:     if(mounting&&mounting.key===key)return mounting.promise;
226:     cdsDispose();
227:     const c=cdsCandidates(setup),me=ROLES.indexOf(ctx&&ctx.role),stage=cdsStage();
228:     if(!stage)return Promise.resolve(false);
229:     const opts={balls:ROLES.map(role=>({clubs:c[role].slice()})),me:me<0?0:me,clubInfo:cdsClubInfo,sound:cdsSound,reducedMotion:cdsReduced(),size:cdsStageSize};
230:     const promise=(async()=>{
231:       const plate=cdsPlate();
232:       await cdsStyle();
233:       let built=null;
234:       try{if(await cdsLoad("club-draw-3d",SCENE_JS,()=>Boolean(root.CareerModeClubDraw3d)))built=await root.CareerModeClubDraw3d.mount(stage,opts);}catch(_error){built=null;}
235:       await plate;
236:       if(!mounting||mounting.key!==key){if(built)built.dispose();return false;}
237:       if(!built){built=cdsFlat(stage,opts);flat=true;}else flat=false;
238:       scene=built;sceneKey=key;landed=[false,false];started=false;lastState=["",""];
239:       stage.dataset.drawKind=flat?"flat":"3d";
240:       scene.on(event=>{if(event.type==="landed")landed[event.ball]=true;if(event.type==="state")lastState[event.ball]=event.state;for(const fn of listeners)try{fn(event);}catch(_error){}});
241:       return true;
242:     })().finally(()=>{if(mounting&&mounting.key===key)mounting=null;});
243:     mounting={key,promise};
244:     return promise;
245:   }
246:   function cdsIsReady(setup,ctx){return Boolean(scene&&scene.alive!==false&&sceneKey===`${cdsDigest(setup)}|${ctx&&ctx.role}`);}
247: 
248:   // ---- what the presentation reads and does ----
249:   // Called on every render of the draw: starts the balls once the screen shows, and puts each stored stop on its ball.
250:   // A stop Firebase holds rests the ball (rival: played out; own after a reload: played out too, or at rest when the
251:   // Setup is already confirmed). A stop only saved on this phone rolls the own ball toward it, never resting.
252:   function cdsSync(setup,ctx){
253:     if(!cdsIsReady(setup,ctx))return false;
254:     const me=ROLES.indexOf(ctx.role),stored=cdsStoredStops(setup),visible=Boolean(ctx.visible);
255:     if(visible&&!started){started=true;scene.start();}
256:     const done=setup.phase==="SHOWDOWN_CONFIRMED";
257:     ROLES.forEach((role,index)=>{
258:       const stop=stored[role];
259:       if(stop!==null){
260:         if(index===me){const at=scene.state(index);if(!started)scene.restOn(index,stop,{immediate:done});else if(["idle","rest","show","kick","spin","spin-still"].includes(at))scene.restOn(index,stop);else scene.accept(index,stop);}
261:         else scene.restOn(index,stop,{immediate:!started});
262:       }else if(index===me){const saved=cdsPending(ctx,setup);if(saved!==null&&started)scene.restOn(index,saved,{pending:true});}
263:     });
264:     return true;
265:   }
```

## FILE: js/productionSharedShowdownPresentation.js (570 lines in total)
### lines 191-218
```javascript
191:   function ssjpRenderLeague(){
192:     if(!root.document||!ssjpPending())return false;ssjpRemoveForeignStatus();
193:     const screen=root.document.getElementById("leagueWheelScreen"),result=root.document.getElementById("selectedLeague"),button=root.document.getElementById("spinLeague"),note=root.document.getElementById("leagueStateNote"),wheel=root.document.getElementById("leagueWheel"),track=wheel&&wheel.querySelector(".wheelTrack");
194:     if(!screen||!button||!result)return false;screen.dataset.sharedPresentationRole=state&&state.managerRole||"unresolved";
195:     const ready=Boolean(state&&state.ready);
196:     if(ssjpRouletteOn()){ssjpRouletteSync();if(ready)return ssjpRenderRoulette(screen,result,button,note);}
197:     else if(ssjpRouletteTextSteps())return ssjpRenderRoulette(screen,result,button,note);
198:     // r100 (Nik 2026-11-26: "Does it say drop the ball or spin the wheel? ... the right screen and the right button"): the League
199:     // Roulette is the 3D board also before both players are connected (#1633), so its words are the roulette's, never a spin:
200:     // the roulette line, WAITING FOR the other manager, and the first ball in the note. The plain wheel's words stay only where
201:     // the roulette is not armed (the 2D league wheel of an older Setup).
202:     if(!ready&&ssjpRouletteOn()){ssjpClearLeagueLock(null,track);ssjpText(result,ROULETTE_LINE);ssjpSetControl(button,{label:`WAITING FOR ${ssjpOtherUpper()}`,disabled:true});if(note){ssjpText(note,state&&state.status==="error"&&state.message||"Both players must be connected before the first ball drops.");note.classList.remove("hidden");}return true;}
203:     if(!ready){ssjpClearLeagueLock(null,track);ssjpText(result,"Connect both players to spin");ssjpSetControl(button,{label:"CONNECT BOTH PLAYERS FIRST",disabled:true});if(note){ssjpText(note,state&&state.message||"Both players must be connected before the wheel can spin.");note.classList.remove("hidden");}return true;}
204:     if(!state.setup){ssjpClearLeagueLock(note,track);ssjpText(result,"League wheel ready");ssjpSetControl(button,{label:state.remoteRole==="host"?"SPIN WHEEL":`WAITING FOR ${ssjpHostUpper()}`,disabled:state.remoteRole!=="host"||ssjpActionBusy()});ssjpSetSharedStatus(state.remoteRole==="host"?"BOTH PLAYERS CONNECTED · Spin the wheel.":`BOTH PLAYERS CONNECTED · Waiting for ${ssjpHostName()} to spin.`);return true;}
205:     if(state.setup.phase==="SHARED_SETUP_OPEN"){ssjpClearLeagueLock(note,track);ssjpText(result,"Spin to reveal the league");ssjpSetControl(button,{label:ssjpCoordinator()?"SPIN WHEEL":`WAITING FOR ${ssjpHostUpper()} TO SPIN`,disabled:!ssjpCoordinator()||ssjpActionBusy()});ssjpSetSharedStatus(ssjpCoordinator()?"SETUP OPEN · Spin the wheel.":`SETUP OPEN · Waiting for ${ssjpHostName()} to spin.`);return true;}
206:     const league=ssjpLeagueRecord(state.setup.leagueId);
207:     if(witnessedLeagueId!==state.setup.leagueId){
208:       witnessedLeagueId=state.setup.leagueId;screen.dataset.sharedLeagueWitnessed=state.setup.leagueId;
209:       if(track){leagueSpinUntil=Date.now()+LEAGUE_SPIN_MS;ssjpLater(()=>{leagueSpinUntil=0;void ssjpRenderLeague();},LEAGUE_SPIN_MS+20);}
210:       if(track){const rotation=typeof root.getLeagueRotation==="function"?root.getLeagueRotation(state.setup.leagueId,3):(typeof getLeagueRotation==="function"?getLeagueRotation(state.setup.leagueId,3):0);if(typeof root.setLeagueWheelTransition==="function")root.setLeagueWheelTransition(track,4000);else track.style.transition="transform 4000ms cubic-bezier(.2,.62,.18,1)";track.style.transform=`rotate(${rotation}deg)`;track.dataset.sharedLeagueId=state.setup.leagueId;ssjpLater(()=>{const finalRotation=typeof root.getLeagueRotation==="function"?root.getLeagueRotation(state.setup.leagueId,0):(typeof getLeagueRotation==="function"?getLeagueRotation(state.setup.leagueId,0):rotation);if(typeof root.setLeagueWheelTransition==="function")root.setLeagueWheelTransition(track,0);else track.style.transition="none";track.style.transform=`rotate(${finalRotation}deg)`;},4100);}
211:       ssjpLater(ssjpAutoForwardToClubs,LEAGUE_AUTO_FORWARD_MS);
212:     }
213:     if(ssjpIsDraw(state.setup)){ssjpDrawAdvance(state.setup);ssjpDrawPrepare(state.setup);}
214:     if(leagueSpinUntil&&Date.now()<leagueSpinUntil){ssjpText(result,"SPINNING…");ssjpSetControl(button,{label:"SPINNING…",disabled:true});if(note){ssjpText(note,"");note.classList.add("hidden");}ssjpSetSharedStatus("LEAGUE WHEEL · Spinning for both managers.");return true;}
215:     if(ssjpIsDraw(state.setup)){ssjpDrawAdvance(state.setup);ssjpDrawPrepare(state.setup);}
216:     ssjpText(result,league&&league.name||state.setup.leagueId);
217:     ssjpSetControl(button,{label:ssjpIsDraw(state.setup)?"CONTINUE TO BALL GAME":"CONTINUE TO CLUB PACKS",disabled:ssjpActionBusy()});if(note){ssjpText(note,`${league&&league.name||state.setup.leagueId} is locked for both managers. No reroll.`);note.classList.remove("hidden");}ssjpSetSharedStatus(ssjpIsDraw(state.setup)?"LEAGUE REVEALED · Next: the Ball Game.":"LEAGUE REVEALED · Next: the club packs.");return true;
218:   }
```
### lines 256-291
```javascript
256:   // The board follows the ledger as this phone holds it (also before both players are connected, so it never waits).
257:   function ssjpRouletteSync(){
258:     const setup=state&&state.setup,step=rouletteStep;
259:     if(!setup||!setup.leagueId||!ssjpPhaseAtLeast("LEAGUE_WHEEL_COMMITTED"))step.sync({seed:"",winner:null,drops:0});
260:     else step.sync({seed:ssjpRouletteSeed(setup),winner:setup.leagueId,drops:ssjpDrops(),instant:!ssjpRouletteLedger()});
261:     void step.ensure();
262:   }
263:   async function ssjpDrop(ball){
264:     if(busy){lastMutationCode="SHARED_SETUP_BUSY";lastMutationMessage="";return false;}
265:     busy=true;lastMutationCode="";lastMutationMessage="";
266:     const run=(async()=>{try{const api=await ssjpEnsureSetup();if(typeof api.drop!=="function"){lastMutationCode="SHARED_SETUP_PROVIDER_UNAVAILABLE";return false;}const result=await api.drop(ball),landed=Boolean(result&&result.ok===true),replayed=landed&&result.replayed===true;try{const b=root.document&&root.document.getElementById("spinLeague");if(b&&b.dataset)b.dataset.sharedDrop=`${ball}:${result&&result.ok===true?"ok":"refused"}:${result&&(result.code||(result.replayed?"replayed":result.drops))}`;}catch(_error){}ssjpAdoptState(api.getState());lastMutationCode=landed?"":String(result&&result.code||"SHARED_SETUP_MUTATION_FAILED");lastMutationMessage=landed?"":String(result&&result.message||"");return replayed?"replayed":landed;}finally{busy=false;await ssjpRenderCurrent();}})();
267:     mutationPromise=run;run.finally(()=>{if(mutationPromise===run)mutationPromise=null;}).catch(()=>{});return run;
268:   }
269: 
270:   function ssjpAutoForwardToClubs(){
271:     if(!active||!ssjpPending()||!state?.setup||!ssjpPhaseAtLeast("LEAGUE_WHEEL_COMMITTED")||witnessedLeagueId!==state.setup.leagueId||ssjpActiveScreen()!=="leagueWheelScreen")return false;
272:     // Codex P1 on #358: never move on (and start the pack reveals) while this tab is hidden; wait until the manager is back,
273:     // then show the revealed league for the full forward delay first.
274:     if(root.document?.visibilityState==="hidden"){ssjpDeferLeagueForward(state.setup.leagueId);return false;}
275:     // R94-02 Reus Gate: the club draw opens only once its balls are built (or the flat stand-in is); until then the
276:     // revealed league stays on screen.
277:     if(ssjpIsDraw(state.setup)&&!ssjpDrawReady(state.setup)){ssjpDrawAdvance(state.setup);ssjpDrawPrepare(state.setup);ssjpLater(ssjpAutoForwardToClubs,250);return false;}
278:     ssjpForceScreen("clubWheelScreen");void ssjpRenderClub();return true;
279:   }
280:   function ssjpClearLeagueForwardWaiter(){if(leagueForwardWaiter&&root.document?.removeEventListener)root.document.removeEventListener("visibilitychange",leagueForwardWaiter);leagueForwardWaiter=null;}
281:   function ssjpDeferLeagueForward(leagueId){
282:     if(leagueForwardWaiter||typeof root.document?.addEventListener!=="function")return false;
283:     leagueForwardWaiter=()=>{if(root.document.visibilityState==="hidden")return;ssjpClearLeagueForwardWaiter();if(active&&witnessedLeagueId===leagueId)ssjpLater(ssjpAutoForwardToClubs,LEAGUE_REVEAL_HOLD_MS);};
284:     root.document.addEventListener("visibilitychange",leagueForwardWaiter);return true;
285:   }
286:   function ssjpMaybeAutoOpenCareerStart(setup){
287:     if(!active||!ssjpPending()||busy||actionPromise||state?.ready!==true||!setup||setup.phase!=="SHOWDOWN_CONFIRMED"||!clubRevealComplete)return false;
288:     if(!Array.isArray(setup.confirmedRoles)||!setup.confirmedRoles.includes(state.managerRole)||!ssjpSeasonMatchesPrepared(setup))return false;
289:     const key=`${presentationContextKey}|${setup.revision}`;if(autoCareerStartKey===key)return false;autoCareerStartKey=key;
290:     void ssjpOpenCareerStart().catch(()=>{});return true;
291:   }
```
### lines 370-413
```javascript
370:   function ssjpRenderDraw(setup,screen,open){
371:     screen.dataset.clubDraw="spin";
372:     const panel=root.document.getElementById(SEASON_PANEL_ID);if(panel)panel.classList.add("hidden");
373:     ssjpSetControl(open,{label:"CLUB DRAW",disabled:true,hidden:true});
374:     const button=root.document.getElementById("continueClubAssignment"),confirmation=root.document.getElementById("clubRivalryConfirmation"),role=state?.managerRole||"";
375:     ssjpDrawAdvance(setup);
376:     const closed=drawClosedKey&&drawClosedKey===`${presentationContextKey}|${setup.revision}`;
377:     // Career Start has opened over this screen: the balls are let go and the two clubs stay named.
378:     if(closed&&setup.clubs){for(const [which,r] of [[1,"playerOne"],[2,"playerTwo"]])ssjpRevealCard(which,setup.clubs[r]);ssjpFillConfirmation(setup);ssjpRenderDrawButton(setup,button,role);return true;}
379:     if(!drawStep||!ssjpDrawReady(setup)){
380:       clubRevealComplete=false;ssjpDrawPrepare(setup);
381:       for(const which of [1,2])ssjpSealCard(which);if(confirmation)confirmation.classList.add("hidden");
382:       ssjpText(root.document.getElementById("clubPackStatus"),"");
383:       ssjpSetControl(button,{label:"STOP",disabled:true,hidden:false});
384:       ssjpSetSharedStatus(ssjpPhaseAtLeast("CLUB_ASSIGNMENTS_COMMITTED")?"Getting both balls ready.":`Waiting for ${ssjpHostName()}'s device to deal the clubs.`);
385:       ssjpPlaceDrawStatus(screen);
386:       return true;
387:     }
388:     const ctx=ssjpDrawContext(),stored=drawStep.storedStops(setup);
389:     drawStep.sync(setup,ctx);
390:     if(role&&stored[role]!==null)drawStep.accepted(setup,ctx);
391:     // A stop saved on this phone that Firebase does not hold yet (the reply was lost, the page reloaded): the same stop is
392:     // sent again, never a new one.
393:     // A stop storage refused is still sent (kept in memory); its save is tried again on each resend.
394:     const saved=role?drawStep.pending(ctx,setup):null;
395:     if(saved!==null&&stored[role]===null&&setup.phase==="SEASON_LENGTH_COMMITTED"&&ssjpSeasonMatchesPrepared(setup)&&!busy&&!actionPromise&&Date.now()>=drawResendAt){drawResendAt=Date.now()+POLL_MS;const sendable=drawStep.sendable(ctx,setup);if(sendable!==null)void ssjpMutate("confirm",{stop:sendable}).then(ok=>{if(ok&&state?.setup)drawStep.accepted(state.setup,ssjpDrawContext());});}
396:     const unsaved=Boolean(role&&stored[role]===null&&drawStep.unsaved(ctx,setup));
397:     for(const [which,r,index] of [[1,"playerOne",0],[2,"playerTwo",1]]){
398:       const name=drawStep.hasLanded(index)?(setup.clubs&&setup.clubs[r])||drawStep.clubFor(setup,r,stored[r]):null;
399:       if(name)ssjpRevealCard(which,name);else ssjpSealCard(which,drawStep.phaseOf(setup,ctx,index));
400:     }
401:     clubRevealComplete=setup.phase==="SHOWDOWN_CONFIRMED"&&drawStep.bothLanded();
402:     if(clubRevealComplete){screen.dataset.sharedClubPacksWitnessed=ssjpClubDigest(setup)||"true";ssjpFillConfirmation(setup);}else if(confirmation)confirmation.classList.add("hidden");
403:     ssjpText(root.document.getElementById("clubPackStatus"),clubRevealComplete?"CLUBS LOCKED":"");
404:     ssjpRenderDrawButton(setup,button,role);
405:     const mine=Boolean(role&&(stored[role]!==null||saved!==null)),theirs=Boolean(role&&stored[role==="playerOne"?"playerTwo":"playerOne"]!==null);
406:     if(setup.phase==="SHOWDOWN_CONFIRMED"){ssjpSetSharedStatus(state?.ready!==true?"CONNECTION NEEDED · Reconnect both players before Career Start.":clubRevealComplete?"SETUP COMPLETE · Both balls have stopped.":"BOTH STOPPED · Watch the balls come to rest.");ssjpMaybeAutoOpenCareerStart(setup);}
407:     else if(setup.phase==="SEASON_LENGTH_COMMITTED"&&!ssjpSeasonMatchesPrepared(setup))ssjpSetSharedStatus("This Showdown's season count does not match. Use Showdown recovery before you stop your ball.");
408:     else if(unsaved)ssjpSetSharedStatus("YOUR STOP COULD NOT BE SAVED · Keep this screen open until it lands.");
409:     else if(mine)ssjpSetSharedStatus(theirs?"BOTH STOPPED · Locking both clubs.":`YOUR BALL IS STOPPING · Waiting for ${ssjpRivalName()} to stop.`);
410:     else ssjpSetSharedStatus(theirs&&!drawStep.canStop(setup,ctx)?`${ssjpRivalName().toUpperCase()} HAS STOPPED · Your ball is next.`:"");
411:     ssjpPlaceDrawStatus(screen);
412:     return true;
413:   }
```
### lines 430-454
```javascript
430:   // STOP: the stop is computed once at the tap and saved on this phone, then sent inside this manager's confirm. A tap
431:   // that did not go through sends the same saved stop again (also after a reload), never a new one.
432:   async function ssjpDecideDraw(){
433:     const setup=state?.setup;if(!setup)return "stale";
434:     const role=state.managerRole,ctx=ssjpDrawContext();
435:     if(setup.phase==="SEASON_LENGTH_COMMITTED"&&role&&!setup.confirmedRoles.includes(role)){
436:       if(!ssjpSeasonMatchesPrepared(setup))return "stale";
437:       await ssjpEnsureDrawStep().catch(()=>null);if(!drawStep||!drawStep.isReady(setup,ctx))return "done";
438:       let stop=drawStep.pending(ctx,setup)===null?drawStep.tap(setup,ctx):drawStep.sendable(ctx,setup);
439:       if(stop===null){await ssjpRenderClub();return "done";}
440:       drawResendAt=Date.now()+POLL_MS;
441:       const ok=await ssjpMutate("confirm",{stop});
442:       if(ok&&state?.setup)drawStep.accepted(state.setup,ssjpDrawContext());
443:       await ssjpRenderClub();
444:       return ok?"done":"failed";
445:     }
446:     if(setup.phase==="SHOWDOWN_CONFIRMED"&&state.ready===true&&clubRevealComplete)return await ssjpOpenCareerStart()?"done":"stale";
447:     await ssjpRenderClub();return "done";
448:   }
449: 
450:   async function ssjpRenderCurrent(){if(!active||!ssjpPending())return false;const screen=ssjpActiveScreen();if(screen==="leagueWheelScreen")return ssjpRenderLeague();if(screen==="clubWheelScreen")return ssjpRenderClub();return false;}
451:   async function ssjpRefresh(){const api=await ssjpEnsureSetup(),result=await api.refresh();ssjpAdoptState(api.getState());await ssjpRenderCurrent();return result;}
452:   // r75: during the league and club-pack setup one live listener watches the shared setup document; the 2.5 s check
453:   // below keeps running as the fallback and reads from the listener while it is healthy.
454:   function ssjpWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{const rivalryId=String(state?.rivalryId||"").trim();if(active&&rivalryId&&ssjpPending()&&root.document?.visibilityState!=="hidden")path=`rivalries/${rivalryId}/sharedSetup/authoritative`;}catch(_error){path=null;}budget.watchWaitPoint("shared-setup",path,()=>{if(!busy&&!pollBusy)void ssjpPoll();});}
```
### lines 493-526
```javascript
493:   // r50: one tap must do one thing. A tap decides from the latest authoritative Setup state; when the
494:   // state was stale or the write was rejected, the tap re-reads authority once and acts on the fresh
495:   // state instead of silently needing a second tap. Phase-guarded provider transitions keep this from
496:   // ever duplicating a draw: a write that already landed is seen as the next phase on the re-read.
497:   async function ssjpDecideControl(id){
498:     if(!state)return "stale";
499:     if(id==="spinLeague"){
500:       if(!state.ready)return "stale";
501:       const roulette=ssjpRouletteOn();
502:       if(!state.setup){if(state.remoteRole!=="host")return "stale";if(!await ssjpMutate("open",roulette?{draw:3,roulette:true}:{draw:3}))return "failed";}
503:       if(state.setup&&state.setup.phase==="SHARED_SETUP_OPEN"){if(!ssjpCoordinator())return "stale";return await ssjpMutate("commit-league")?"done":"failed";}
504:       // R98-01: balls 2-4, each from the phone of the manager whose ball it is, once the last one has come to rest.
505:       if(ssjpRouletteBallsDue()){
506:         if(roulette&&!rouletteStep.caughtUp())return "done";
507:         const ball=state.setupDrops+1;if(ssjpBallRole(ball)!==state.managerRole)return "stale";
508:         // A ball this phone held as next had already dropped (its copy was behind): the tap re-reads and drops the real next one.
509:         const dropped=await ssjpDrop(ball);return dropped==="replayed"?"stale":dropped?"done":"failed";
510:       }
511:       if(state.setup&&ssjpPhaseAtLeast("LEAGUE_WHEEL_COMMITTED")){if(witnessedLeagueId!==state.setup.leagueId){await ssjpRenderLeague();return "done";}if(ssjpIsDraw(state.setup)&&!ssjpDrawReady(state.setup)){ssjpDrawAdvance(state.setup);ssjpDrawPrepare(state.setup);ssjpLater(ssjpAutoForwardToClubs,250);ssjpSetSharedStatus("LEAGUE REVEALED · Getting the Ball Game ready.");return "done";}ssjpForceScreen("clubWheelScreen");await ssjpRenderClub();return "done";}return "stale";
512:     }
513:     if(id==="openClubPack"){if(state.setup&&state.setup.phase==="LEAGUE_WHEEL_COMMITTED"&&ssjpCoordinator())return await ssjpMutate("commit-clubs")?"done":"failed";return "stale";}
514:     if(id==="continueClubAssignment"&&ssjpIsDraw(state.setup))return ssjpDecideDraw();
515:     if(id==="continueClubAssignment"){
516:       if(!clubRevealComplete){await ssjpRenderClub();return "done";}
517:       if(state.setup&&state.setup.phase==="SEASON_LENGTH_COMMITTED"&&!state.setup.confirmedRoles.includes(state.managerRole)){
518:         const confirmed=await ssjpMutate("confirm");
519:         if(confirmed&&state?.setup?.phase==="SHOWDOWN_CONFIRMED"&&state?.ready===true)await ssjpOpenCareerStart();
520:         return confirmed?"done":"failed";
521:       }
522:       if(state.setup&&state.setup.phase==="SHOWDOWN_CONFIRMED"&&state.ready===true)return await ssjpOpenCareerStart()?"done":"stale";
523:       return "stale";
524:     }
525:     return "done";
526:   }
```
### lines 535-562
```javascript
535:   async function ssjpHandleControlClickNow(id){
536:     if(!ssjpHandlesControl(id))return false;await ssjpEnsureSetup();await ssjpAwaitIdle();
537:     tapFailure="";tapFailureCode="";tapFailureSignature="";
538:     const first=await ssjpDecideControl(id);ssjpNoteTap(id,first);if(first==="done")return true;
539:     const before=ssjpStateSignature();
540:     try{await ssjpRefresh();}catch(_error){}
541:     if(first==="stale"&&ssjpStateSignature()===before)return true;
542:     const second=await ssjpDecideControl(id);ssjpNoteTap(id,`${first}/${second}`);
543:     if(second==="failed"){const failure=ssjpDescribeFailure(lastMutationCode,lastMutationMessage);tapFailure=`THAT TAP DID NOT GO THROUGH · ${failure.tapDetail}`;tapFailureCode=failure.code;tapFailureSignature=ssjpStateSignature();}
544:     return true;
545:   }
546:   // The last tap's outcome on the button itself (done, stale, failed): what a browser proof reads when a step does not move.
547:   function ssjpNoteTap(id,outcome){const button=root.document&&root.document.getElementById(id);if(button&&button.dataset)button.dataset.sharedTap=`${outcome}@${ssjpStateSignature()}`;}
548:   function ssjpHandleControlClick(id){
549:     if(!ssjpHandlesControl(id))return Promise.resolve(false);
550:     if(actionPromise)return actionPromise;
551:     const button=root.document&&root.document.getElementById(id);
552:     workingControlId=id;
553:     if(button){button.disabled=true;button.setAttribute("aria-disabled","true");button.setAttribute("aria-busy","true");ssjpText(button,"WORKING…");}
554:     const current=Promise.resolve().then(()=>ssjpHandleControlClickNow(id)).finally(async()=>{
555:       if(actionPromise===current)actionPromise=null;
556:       if(workingControlId===id&&!actionPromise)workingControlId="";
557:       if(button)button.removeAttribute("aria-busy");
558:       await ssjpRenderCurrent();
559:     });
560:     actionPromise=current;
561:     return current;
562:   }
```

## FILE: js/productionSharedShowdownSetup.js (373 lines in total)
### lines 181-205
```javascript
181:   async function refreshNow(generation=setupGeneration){
182:     const before=storageSnapshot();setState({status:"reading",busy:false,message:"Checking this Showdown's setup…"});
183:     let readReached=false;
184:     try{
185:       const context=await resolveContext();readReached=true;const result=await context.adapter.read(providerOptions(context));assertStorageUnchanged(before);
186:       if(generation!==setupGeneration)return currentState();
187:       if(!result||result.ok!==true)fail(result&&result.code||"SHARED_SETUP_READ_FAILED");
188:       const message=result.status==="empty"
189:         ? context.remoteRole==="host"?"Both players are here. Open the setup once for both.":"Both players are here. Waiting for Daniel to open the setup."
190:         : "Setup restored. Nothing was reset or redrawn.";
191:       heldReadFailure=false;return accept(result,context,message);
192:     }catch(error){
193:       try{assertStorageUnchanged(before);}catch(storageError){error=storageError;}
194:       if(generation!==setupGeneration)return currentState();
195:       // BH-7: a transient context failure (Connected Rivalry briefly unavailable, Firebase services not ready) is the one exception to "context failures never hold" below: it gets the same one-poll hold, only while the same private session is still exact-ACTIVE and unexpired.
196:       if(!readReached&&TRANSIENT_CONTEXT_CODES.includes(String(error&&error.code||""))&&!heldReadFailure&&state.ready===true&&state.setup&&state.setup.phase==="SHOWDOWN_CONFIRMED"&&heldSessionStillActive()){heldReadFailure=true;return setState({status:"ready",busy:false});}
197:       // A session that expired while the read was in flight is not held: marking the hold as already used makes the check below lock the Setup.
198:       if(readReached&&!heldSessionStillActive())heldReadFailure=true;
199:       // One failed provider read (network blip, a read racing the rival's write) keeps the confirmed Setup for one poll so every module gated on it does not go quiet; a repeat failure locks it.
200:       // Context failures (logout, detached pairing, expired session, account/device mismatch) and storage changes never hold: the exact ACTIVE prerequisite is gone.
201:       if(readReached&&!/^SHARED_SETUP_(LOCAL_SAVE_MUTATION|STORAGE_AUTHORITY_UNAVAILABLE)$/.test(String(error&&error.code||""))&&!heldReadFailure&&state.ready===true&&state.setup&&state.setup.phase==="SHOWDOWN_CONFIRMED"){heldReadFailure=true;return setState({status:"ready",busy:false});}
202:       heldReadFailure=false;
203:       return setState({status:"locked",busy:false,ready:false,...failureState(error,"SHARED_SETUP_UNAVAILABLE")});
204:     }
205:   }
```
### lines 217-251
```javascript
217:   function stepAlreadyShown(type,result,role,extra={}){
218:     const setup=result&&result.state;if(!setup)return false;
219:     if(type==="open")return true;
220:     if(type==="commit-league")return Boolean(setup.leagueId);
221:     if(type==="commit-clubs")return Boolean(setup.clubs);
222:     if(type==="commit-length")return Boolean(setup.totalSeasons)&&setup.totalSeasons===extra.totalSeasons;
223:     if(type==="confirm")return Array.isArray(setup.confirmedRoles)&&setup.confirmedRoles.includes(role);
224:     return false;
225:   }
226:   async function mutateNow(type,extra={}){
227:     const before=storageSnapshot();setState({status:`writing-${type}`,busy:true,message:"Saving this step…"});
228:     try{
229:       const context=await resolveContext();assertShellSave(context);
230:       if(type==="open"&&context.remoteRole!=="host")fail("SHARED_SETUP_HOST_REQUIRED","Only the host can open the setup.");
231:       for(let attempt=0;;attempt+=1){
232:         const current=await context.adapter.read(providerOptions(context));
233:         if(!current||current.ok!==true)fail(current&&current.code||"SHARED_SETUP_READ_FAILED");
234:         if(attempt>0&&stepAlreadyShown(type,current,context.managerRole,extra)){assertStorageUnchanged(before);return accept(current,context,"Both managers now have the same setup.");}
235:         const operationId=randomOperationId(),baseRevision=current.revision||0;
236:         assertShellSave(context);const providerRequest={...providerOptions(context),type,operationId,baseRevision,...extra};
237:         let result;
238:         try{result=await context.conflicts.execute({surface:"shared-setup",action:type,operationId,baseRevision,authority:{accountId:context.accountId,deviceId:context.deviceId,rivalryId:context.rivalryId,sessionId:context.sessionId,managerRole:context.managerRole},intent:type==="commit-length"?{totalSeasons:extra.totalSeasons}:{}},()=>{assertShellSave(context);return context.adapter.mutate(providerRequest);});}
239:         catch(error){if(attempt===0&&RACE_CODES.includes(safeError(error,""))){continue;}throw error;}
240:         assertStorageUnchanged(before);
241:         if(result&&result.ok!==true&&attempt===0&&RACE_CODES.includes(result.code))continue;
242:         if(!result||result.ok!==true)fail(result&&result.code||"SHARED_SETUP_MUTATION_FAILED");
243:         return accept(result,context,result.replayed?"Your last step was recovered. Nothing was drawn twice.":"Both managers now have the same setup.");
244:       }
245:     }catch(error){
246:       try{assertStorageUnchanged(before);}catch(storageError){error=storageError;}
247:       const failure=describeFailure(error,"SHARED_SETUP_MUTATION_FAILED");
248:       setState({status:"error",busy:false,errorCode:failure.code,message:failure.text});
249:       return Object.freeze({ok:false,code:failure.code,message:failure.kind==="message"?failure.text:""});
250:     }
251:   }
```

## FILE: js/sharedShowdownSetup.js (398 lines in total)
### lines 260-370
```javascript
260:     async function boundIndex(state, purpose, length){
261:       const bound = Math.floor(0x100000000 / length) * length;
262:       for(let counter = 0; counter < 128; counter++){
263:         // The seed is provider-bound state, not caller-selected operation data.
264:         // This makes every valid rivalry state map to one immutable draw outcome.
265:         const digest = await hash({domain:"shared-showdown-draw-v1", bindingHash:state.bindingHash, catalogHash:state.catalogHash, leagueId:state.leagueId, purpose, counter}, cryptoImpl);
266:         const value = Number.parseInt(digest.slice(7, 15), 16);
267:         if(value < bound) return value % length;
268:       }
269:       ssjFail("SETUP_RANDOMNESS_UNAVAILABLE");
270:     }
271:     async function boundDraw(state, type){
272:       if(type === "commit-league" && state.phase === "SHARED_SETUP_OPEN"){
273:         return {leagueId:LEAGUES[await boundIndex(state, "league", LEAGUES.length)]};
274:       }
275:       if(type === "commit-clubs" && state.phase === "LEAGUE_WHEEL_COMMITTED" && isDrawState(state)){
276:         // Six (draw 3: twelve) distinct candidates from the drawn league, dealt playerOne, playerTwo, playerOne, ...
277:         // Section k of a manager's ball carries his candidate k. Draw 3 continues the same purposes (candidate-6..11),
278:         // so its first six candidates are the ones a draw 2 setup of the same rivalry and league would get.
279:         const candidates = await dealCandidates(clubsByLeague[state.leagueId], candidatesFor(drawOf(state)), (index, length) => boundIndex(state, `candidate-${index}`, length));
280:         return {candidates};
281:       }
282:       if(type === "commit-clubs" && state.phase === "LEAGUE_WHEEL_COMMITTED"){
283:         const available = [...clubsByLeague[state.leagueId]];
284:         const playerOne = available.splice(await boundIndex(state, "club-player-one", available.length), 1)[0];
285:         const playerTwo = available[await boundIndex(state, "club-player-two", available.length)];
286:         return {clubs:{playerOne, playerTwo}};
287:       }
288:       ssjFail("SETUP_DRAW_NOT_AVAILABLE");
289:     }
290: 
291:     async function apply({state = null, authority, command} = {}){
292:       try{
293:         // All external snapshots are captured before any asynchronous boundary.
294:         const context = authoritySnapshot(authority);
295:         const request = commandSnapshot(command);
296:         const priorPromise = state === null ? Promise.resolve(null) : verifyState(state);
297:         const [bindingHash, prior] = await Promise.all([
298:           hash({rivalryId:context.rivalryId, managerSlots:context.slots.map(({slotId, accountId, profileId, saveId}) => ({slotId, accountId, profileId, saveId}))}, cryptoImpl),
299:           priorPromise
300:         ]);
301:         if(prior && prior.bindingHash !== bindingHash) ssjFail("SETUP_BINDING_CHANGED");
302:         const operationHash = await hash(request.operationId, cryptoImpl);
303:         const requestHash = await hash({bindingHash, actorRole:context.role, command:request}, cryptoImpl);
304:         const receipt = prior && prior.receipts.find(item => item.operationHash === operationHash);
305:         if(receipt){
306:           if(receipt.requestHash !== requestHash) ssjFail("SETUP_IDEMPOTENCY_CONFLICT");
307:           return freeze({ok:true, status:"replayed", acceptedRevision:receipt.acceptedRevision, state:prior});
308:         }
309:         if(request.baseRevision !== (prior ? prior.revision : 0)) ssjFail("SETUP_STALE_BASE_REVISION");
310:         if(prior && prior.phase === "SHOWDOWN_CONFIRMED") ssjFail("SETUP_ALREADY_CONFIRMED");
311:         if(request.type === "open"){
312:           if(prior) ssjFail("SETUP_ALREADY_OPEN");
313:           if(context.role !== context.hostRole) ssjFail("SETUP_COORDINATOR_REQUIRED");
314:         }else{
315:           if(!prior) ssjFail("SETUP_NOT_OPEN");
316:           if(request.type !== "confirm" && context.role !== prior.coordinatorRole) ssjFail("SETUP_COORDINATOR_REQUIRED");
317:         }
318:         const draw = request.type === "open" ? request.draw === 2 || request.draw === 3 : isDrawState(prior);
319:         const version = request.type === "open" ? (draw ? request.draw : 1) : drawOf(prior);
320:         // A command must use the shapes of the draw its setup was opened with.
321:         if(request.type === "commit-clubs" && Object.hasOwn(request, "candidates") !== draw) ssjFail("SETUP_DRAW_VERSION_MISMATCH");
322:         if(request.type === "confirm" && Object.hasOwn(request, "stop") !== draw) ssjFail("SETUP_DRAW_VERSION_MISMATCH");
323:         const next = prior ? JSON.parse(JSON.stringify(prior)) : {
324:           schemaVersion:1, bindingHash, catalogHash, coordinatorRole:context.role,
325:           phase:"SHARED_SETUP_OPEN", revision:0, leagueId:null, clubs:null,
326:           totalSeasons:null, confirmedRoles:[], receipts:[],
327:           ...(draw ? {candidates:null, stops:[]} : {}),
328:           ...(version === 3 ? {draw:3} : {})
329:         };
330:         if(request.type === "commit-league"){
331:           if(prior.phase !== "SHARED_SETUP_OPEN") ssjFail("SETUP_TRANSITION_INVALID");
332:           const expected = await boundDraw(prior, request.type);
333:           if(request.leagueId !== expected.leagueId) ssjFail("SETUP_DRAW_MISMATCH");
334:           next.leagueId = request.leagueId; next.phase = "LEAGUE_WHEEL_COMMITTED";
335:         }else if(request.type === "commit-clubs" && draw){
336:           if(prior.phase !== "LEAGUE_WHEEL_COMMITTED") ssjFail("SETUP_TRANSITION_INVALID");
337:           validCandidates(request.candidates, prior.leagueId, clubsByLeague, candidatesFor(version));
338:           const expected = await boundDraw(prior, request.type);
339:           if(ROLES.some(role => expected.candidates[role].some((club, index) => request.candidates[role][index] !== club))) ssjFail("SETUP_DRAW_MISMATCH");
340:           next.candidates = {playerOne:[...request.candidates.playerOne], playerTwo:[...request.candidates.playerTwo]};
341:           next.phase = "CLUB_ASSIGNMENTS_COMMITTED";
342:         }else if(request.type === "commit-clubs"){
343:           if(prior.phase !== "LEAGUE_WHEEL_COMMITTED") ssjFail("SETUP_TRANSITION_INVALID");
344:           validClubPair(request.clubs, prior.leagueId, clubsByLeague);
345:           const expected = await boundDraw(prior, request.type);
346:           if(ROLES.some(role => request.clubs[role] !== expected.clubs[role])) ssjFail("SETUP_DRAW_MISMATCH");
347:           next.clubs = {...request.clubs}; next.phase = "CLUB_ASSIGNMENTS_COMMITTED";
348:         }else if(request.type === "commit-length"){
349:           if(prior.phase !== "CLUB_ASSIGNMENTS_COMMITTED") ssjFail("SETUP_TRANSITION_INVALID");
350:           next.totalSeasons = request.totalSeasons; next.phase = "SEASON_LENGTH_COMMITTED";
351:         }else if(request.type === "confirm"){
352:           if(prior.phase !== "SEASON_LENGTH_COMMITTED" || prior.confirmedRoles.includes(context.role)) ssjFail("SETUP_CONFIRMATION_NOT_AVAILABLE");
353:           if(request.setupHash !== await hash(setupValue(prior), cryptoImpl)) ssjFail("SETUP_CONFIRMATION_CHANGED");
354:           next.confirmedRoles.push(context.role);
355:           if(draw) next.stops.push(request.stop);
356:           if(next.confirmedRoles.length === 2){
357:             next.phase = "SHOWDOWN_CONFIRMED";
358:             if(draw) next.clubs = drawnClubs(next);
359:           }
360:         }
361:         next.revision += 1;
362:         next.receipts.push({operationHash, requestHash, acceptedRevision:next.revision, actorRole:context.role, type:request.type});
363:         delete next.contentHash;
364:         next.contentHash = await hash(next, cryptoImpl);
365:         return freeze({ok:true, status:"accepted", acceptedRevision:next.revision, state:next});
366:       }catch(error){
367:         // Never echo provider authority, commands or private capabilities.
368:         return freeze({ok:false, code:typeof error.code === "string" && error.code.startsWith("SETUP_") ? error.code : "SETUP_INVALID_INPUT"});
369:       }
370:     }
```

## FILE: firestore.shared-setup-production.fragment.rules (338 lines in total)
### lines 250-331
```
250:     function ssjrTransitionShapeValid(before, after) {
251:       let i = before.revision;
252:       let nextTypes = ['unused','commit-league','commit-clubs','commit-length','confirm','confirm'];
253:       let nextPhases = ['unused','LEAGUE_WHEEL_COMMITTED','CLUB_ASSIGNMENTS_COMMITTED','SEASON_LENGTH_COMMITTED','SEASON_LENGTH_COMMITTED','SHOWDOWN_CONFIRMED'];
254:       return i >= 1
255:         && i <= 5
256:         && after.operationTypes[i] == nextTypes[i]
257:         && after.phase == nextPhases[i]
258:         && (i >= 4 || after.actorRoles[i] == before.coordinatorRole)
259:         && (
260:           (i <= 2 && before.totalSeasons == null && after.totalSeasons == null)
261:           || (i == 3 && before.totalSeasons == null && after.totalSeasons in [1,3,5,10])
262:           || (i >= 4 && after.totalSeasons == before.totalSeasons)
263:         )
264:         && (
265:           (i <= 3 && after.confirmedRoles.size() == 0)
266:           || (i == 4
267:             && before.confirmedRoles.size() == 0
268:             && after.confirmedRoles.size() == 1
269:             && after.confirmedRoles[0] == after.actorRoles[i])
270:           || (i == 5
271:             && before.confirmedRoles.size() == 1
272:             && after.confirmedRoles.size() == 2
273:             && after.confirmedRoles[0] == before.confirmedRoles[0]
274:             && after.confirmedRoles[1] == after.actorRoles[i]
275:             && after.confirmedRoles[1] != after.confirmedRoles[0])
276:         )
277:         // R94-02 stops: write-once per manager, only on his own confirm, the first one kept by the second confirm.
278:         && ('stops' in before) == ('stops' in after)
279:         // R95-01 + R98-01: 'draw' (always 3, checked at create) and 'drops' (the roulette balls) never appear, go or
280:         // change on a step, except that commit-league moves 'drops' from 0 to 1 (the coordinator's first ball is the league
281:         // draw): the key stays present or absent, and 0 * 2 + 1 makes it 1. commit-clubs needs all four balls.
282:         // One diff for both keys: the R98-01 sweep measured it cheaper than reading each key on both sides.
283:         && !after.diff(before).affectedKeys().hasAny(i == 1 ? ['draw'] : ['draw', 'drops'])
284:         && (i > 2 || (i == 1 ? ('drops' in after) == ('drops' in before) && after.get('drops', -1) == before.get('drops', -1) * 2 + 1 : before.get('drops', 4) == 4))
285:         && (
286:           !('stops' in after)
287:           || (i <= 3 && after.stops == [])
288:           || (i == 4 && after.stops.size() == 1
289:             && after.stops[0] is int && after.stops[0] >= 0 && after.stops[0] < 360)
290:           || (i == 5 && after.stops.size() == 2 && after.stops[0] == before.stops[0]
291:             && after.stops[1] is int && after.stops[1] >= 0 && after.stops[1] < 360)
292:         );
293:     }
294:     // R98-01 League Roulette: one ball (2, 3 or 4) dropped while the league is drawn and the clubs are not. Nothing but
295:     // 'drops' and the write stamp changes, the count moves by exactly one (so a ball never drops twice), and the ball is
296:     // the actor's: the coordinator drops the odd balls, his rival the even ones. The same authority as every ledger write.
297:     // ssjrValidUpdateLedger picks it by the revision alone (a ball keeps it, a step moves it by one), so a step never pays
298:     // for it, a ball never pays for the step checks, and a refused step costs what it cost in 2.10.0 (the qualified
299:     // 1,000-expression gate: a fall-back after the step checks pushed refused steps over the limit, PR #1562 Gate).
300:     function ssjrValidDropLedger(rivalryId) {
301:       let before = resource.data;
302:       let after = request.resource.data;
303:       return after.revision == before.revision
304:         && before.phase == 'LEAGUE_WHEEL_COMMITTED'
305:         && before.get('drops', 0) in [1, 2, 3]
306:         && after.drops == before.drops + 1
307:         && after.diff(before).affectedKeys().hasOnly(['drops', 'updatedAt', 'updatedByDeviceId', 'activeSessionId'])
308:         && (before.drops % 2 == 1) == (ssjrActorRole(rivalryId) != before.coordinatorRole)
309:         && ssjrValidLedgerBase(after, rivalryId);
310:     }
311:     function ssjrValidUpdateLedger(rivalryId) {
312:       let before = resource.data;
313:       let after = request.resource.data;
314:       // R98-01: the revision picks the branch: one more is a step, the same is a roulette ball (ssjrValidDropLedger).
315:       return after.revision == before.revision + 1
316:         ? ssjrValidLedgerBase(after, rivalryId)
317:           && after.coordinatorRole == before.coordinatorRole
318:           && ssjrPrefixPreserved(before, after)
319:           && ssjrNewOperationValid(before, after)
320:           && ssjrTransitionShapeValid(before, after)
321:         : ssjrValidDropLedger(rivalryId);
322:     }
323: // SSJR_SHARED_SETUP_FUNCTIONS_END
324: 
325: // SSJR_SHARED_SETUP_MATCH_BEGIN
326:       match /sharedSetup/authoritative {
327:         allow get: if ssjrEntitled(rivalryId);
328:         allow list, delete: if false;
329:         allow create: if ssjrValidCreateLedger(rivalryId);
330:         allow update: if ssjrValidUpdateLedger(rivalryId);
331:       }
```

(End of packet G9. Answer with the report only.)

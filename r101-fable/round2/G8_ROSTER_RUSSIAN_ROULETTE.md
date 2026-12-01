# Fable 5.2 bounded hunt G8: Roster Russian Roulette: bullets = goals, one pull a season, 7-hole spin, fresh-phone replay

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
Roster Russian Roulette (RRR), after Chamber Men each season: each manager's "pre" board (XI and subs 1-4) is loaded into a 7-hole cylinder; the OPPONENT's Chamber Men goals are the bullets. ONE trigger pull per season; the cylinder lands uniformly at random on 7 holes, seeded from rivalry id + season + role + the chamber results, so a fresh phone replays the same pull with the same outcome. A shot player is out for that season's boards and can never be signed in the Transfer War.
- The roulette's last tap writes the manager's spin mark (`pstcMarkSpun`, `stspMarkSpun`), which a fresh phone uses (`pstcOwnSpinSaved`) to skip Chamber Men, the pre-squad step and RRR (W2).
- `rrsRunBeforeTransfers` runs the step; `rrsVersionStop` stops on a version mismatch; `rrsListen` waits on the rival's mark; `rrForSeason` replays every earlier season.
- Without WebGL the roulette shows its no-3D path.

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
- Then one block per finding: ID (G8-01, G8-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Bullets = goals.** Can the gun get a different number of bullets than the opponent's goals (counted twice after a reload, missed on a fresh phone, taken from the wrong season or the wrong role)? Is the 7-hole layout the same on both phones?
2. **One pull.** Can a manager pull twice in a season (reload, two tabs, retry, fresh phone), never get to pull, or see the result change after a reload? Can the spin mark be written before the result is fixed, so a fresh phone skips a pull that never happened, or never be written, so the next step never opens?
3. **Who is shot.** Can the shot player be the wrong one (namesakes, the Special Player, a player already gone, a bench player outside subs 1-4), stay on a later board, or the shot be applied in the wrong season (`rrReplace`, `rrSavedHit`, `rrOutcome`, `rrForSeason`)?
4. **Never stuck.** Can `rrsRun` / `rrsListen` leave a phone waiting for good on the rival's spin, loop on TRY AGAIN (`rrsReadError`), or stop on a version mismatch in normal play (both phones on this build)?
5. **Rules.** Do `ssjrTransferSpinCreate` / `ssjrTransferSpinUpdate` / `ssjrTransferRouletteRecordCreate` refuse any normal spin or record, or accept a second?

## Known (do not report)
- FR2-04: the pull is seeded, so a fresh phone replays the same pull with the same outcome (P3, by design).
- FR7-cc2: `rrTurn` draws uniform on 7; "never back to the start hole" is the animation rule (whole turns plus the true angle), NOT A BUG.
- FR6-03 (bare spin mark) FIXED #1676.
- Without WebGL the roulette shows its no-3D path; a lost context hands over to the result card (by design).
- Look, camera and animation are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/rosterRoulette.js (511 lines in total)
### lines 39-44
```javascript
39:   // The launch board as the club's FIFA 17 squad lists it: XI first (slots 0-10), then the 4 subs (slots 11-14).
40:   function rrBoard(club){
41:     const data=rrSquads(),squad=data&&Object.prototype.hasOwnProperty.call(data.squads,club)?data.squads[club]:null;
42:     if(!squad||!rrPlayers())return null;
43:     return Object.freeze([...squad.xi,...squad.subs].map(([pos,name,number,rating],i)=>rrRow(i,i<XI_SIZE?pos:"SUB",name,{number,rating,positions:rrPlayerPositions(name,club,number),special:false,signedSeason:null})));
44:   }
```
### lines 68-94
```javascript
68:   // A 32-bit stream seeded from the id, the season and the role (xmur3 + mulberry32). Synchronous, so the screen
69:   // can show the result the moment the trigger is pulled; the id itself is the randomness.
70:   function rrStream(hex,season,role){
71:     const text=`rrr-v1|${hex}|${season}|${role}`;
72:     let h=1779033703^text.length;
73:     for(let i=0;i<text.length;i+=1){h=Math.imul(h^text.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
74:     let a=(()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^=h>>>16)>>>0;})();
75:     return ()=>{a=a+0x6D2B79F5|0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0);};
76:   }
77:   // Who can be hit: every filled slot except the Special Player, each with the same chance.
78:   const rrTargets=board=>board.filter(p=>p.name&&!p.special).map(p=>p.slot);
79:   // One manager's turn in one season. The bullet sits in one chamber, the cylinder stops on one chamber; it fires only
80:   // when they match (exactly 1 in 7). The animation must settle on stopChamber. A fired turn hits one target slot.
81:   // aimSlot is where the barrel points when it stops (red team R87-C-06): the hit slot, or for a safe turn the same
82:   // third draw on the same target list, so both phones aim at the same player with no extra randomness.
83:   // r88 Chamber Men (js/chamberMen.js): in a Showdown that plays it, loaded is this manager's own cylinder for the season,
84:   // 7 booleans (chamber k live when the rival's kick k went in). The stream is drawn exactly as before (so aimSlot never
85:   // changes); the bullet chamber is then unused and it fires when the cylinder stops on any live chamber: rival's goals
86:   // out of 7. loadedChambers lists the live chambers for the scene (null in a one-bullet Showdown).
87:   function rrTurn(hex,season,role,board,loaded=null){
88:     const next=rrStream(hex,season,role);
89:     const seededBullet=next()%CHAMBERS,stopChamber=next()%CHAMBERS,pick=next(),targets=rrTargets(board);
90:     const live=rrLoaded(loaded),loadedChambers=live?live.map((on,i)=>on?i:-1).filter(i=>i>=0):null;
91:     const bulletChamber=live?(live[stopChamber]?stopChamber:(loadedChambers.length?loadedChambers[0]:seededBullet)):seededBullet;
92:     const fired=(live?live[stopChamber]:seededBullet===stopChamber)&&targets.length>0,aimSlot=targets.length?targets[pick%targets.length]:null;
93:     return {role,season,bulletChamber,stopChamber,fired,hitSlot:fired?aimSlot:null,aimSlot,loadedChambers:loadedChambers?Object.freeze(loadedChambers):null};
94:   }
```
### lines 247-294
```javascript
247:   // the lost player's rating. Otherwise (red team R87-C-02) the best sub who FITS the slot moves up and the best reserve
248:   // refills the bench; with no fitting sub, the best fitting reserve or club database player goes straight into the slot.
249:   // Only when nobody left at the club fits does the best available player of the same kind (keeper / outfielder) take
250:   // it, and only a club that has run out entirely leaves the slot empty.
251:   // Only signings of the window being processed (season) get first refusal (red team R87-E-01): one from an earlier
252:   // window who never made the board is an ordinary reserve.
253:   function rrReplace(state,at,kept,season=null){
254:     const slot=state.board[at];
255:     const candidates=[...kept,...state.reserves.filter(p=>season!==null&&p.signedSeason===season)].filter(p=>
256:       !rrExcluded(state,p)&&!rrOnBoard(state,p)&&(slot.bench||rrFit(p,slot.pos)>0));
257:     candidates.sort(rrOrder);
258:     if(candidates.length){
259:       const player=candidates[0];state.board[at]=rrPlace(slot,player);
260:       state.reserves=state.reserves.filter(p=>!rrSame(p,player));
261:       return;
262:     }
263:     if(slot.bench){state.board[at]=rrPlace(slot,rrTakeReserve(state));return;}
264:     const keeper=slot.pos==='GK';
265:     const fits=p=>rrFit(p,slot.pos)>0;
266:     const sameKind=p=>p.positions.length>0&&(p.positions[0]==='GK')===keeper;
267:     const bestBench=predicate=>{
268:       let bench=-1;
269:       for(let i=XI_SIZE;i<BOARD_SIZE;i+=1){
270:         const player=state.board[i];
271:         if(!player.name||rrExcluded(state,player)||!predicate(player))continue;
272:         if(bench<0||rrRank(player,state.board[bench])<0)bench=i;
273:       }
274:       return bench;
275:     };
276:     const promote=bench=>{
277:       const player=state.board[bench],replacement=rrTakeReserve(state);// null = the bench slot stays empty
278:       state.board[at]=rrPlace(slot,player);state.board[bench]=rrPlace(state.board[bench],replacement);
279:     };
280:     let bench=bestBench(fits);
281:     if(bench>=0){promote(bench);return;}
282:     const direct=rrTakeReserve(state,fits);
283:     if(direct){state.board[at]=rrPlace(slot,direct);return;}
284:     bench=bestBench(sameKind);
285:     if(bench>=0){promote(bench);return;}
286:     // A club need not carry a keeper among its four subs; unknown-position signings remain bench-only.
287:     const last=rrTakeReserve(state,sameKind);
288:     if(last||!keeper){state.board[at]=rrPlace(slot,last);return;}
289:     // No keeper left at the club at all (red team R87-E-02, rare): the best remaining outfielder goes in goal; the slot is
290:     // empty only when the club has nobody left.
291:     bench=bestBench(p=>p.positions.length>0);
292:     if(bench>=0){promote(bench);return;}
293:     state.board[at]=rrPlace(slot,rrTakeReserve(state,p=>p.positions.length>0));
294:   }
```
### lines 315-508
```javascript
315:   // special = {playerOne:{name, overall, number?, sourceName?}, playerTwo:{...}} from the Special Player draw, or null for
316:   // an older Showdown. With his shirt number only his own database row is excluded (red team R87-C-05: Empoli's other
317:   // Matheus Pereira stays); sourceName is his squad database name when it differs (R87-D-01: "K. Mbappe Lottin").
318:   // Without a number, every row with his name.
319:   function rrSpecial(special,role){
320:     const p=special&&special[role];
321:     if(!(p&&typeof p.name==="string"&&p.name.trim()&&rrOverall(p.overall)))return null;
322:     const number=rrNumber(p),names=[p.name.trim()];
323:     if(typeof p.sourceName==="string"&&p.sourceName.trim())names.push(p.sourceName.trim());
324:     return names.map(name=>({name,rating:p.overall,number}));
325:   }
326:   // Kept signings of one season for one manager: Transfer War verdict rows with a valid overall that were not released
327:   // by the rival's guess, best overall first; equal overalls by identity (name, then position), never by entry slot.
328:   function rrKept(rows,season,club){
329:     if(!Array.isArray(rows))return null;
330:     return rows.filter(r=>r&&r.release===false&&typeof r.name==="string"&&r.name.trim()&&rrOverall(r.overall))
331:       .map(r=>({name:r.name.trim(),rating:r.overall,positions:Object.freeze(SIGNING_POSITIONS.has(r.position)?[r.position]:rrSigningPositions(r.name.trim(),club).slice(0,1)),signedSeason:season}))
332:       .sort(rrOrder);
333:   }
334:   // ---------- F2-02: persisted hits and the version pin ----------
335:   // A spin mark (js/sparkSharedTransferChallenge.js markSpun) records that season's outcome for that manager: fired, hitName,
336:   // hitNumber, hitSlot and this version. The version names the engine revision and a hash of exactly the data this Showdown's
337:   // boards are built from (both clubs' squad rows and database rows, and both Special Players), so a data fix for another club
338:   // never stops a running Showdown, and any change that can move a board or a shot here does.
339:   function rrHash(text){let h=0x811c9dc5;for(let i=0;i<text.length;i+=1){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,"0");}
340:   function rrVersion(clubs,options){
341:     const squads=rrSquads(),players=rrPlayers();
342:     if(!squads||!players||!clubs)return null;
343:     const parts=[];
344:     for(const role of ROLES){
345:       const club=clubs[role];
346:       if(!Object.prototype.hasOwnProperty.call(squads.squads,club)||!players.clubs||!Object.prototype.hasOwnProperty.call(players.clubs,club))return null;
347:       parts.push(club,squads.squads[club],players.clubs[club]);
348:     }
349:     const special=options&&options.special;
350:     parts.push(ROLES.map(role=>rrSpecial(special,role)));
351:     // r91: with squad sheets the boards are the sheets, so they are part of what both phones must agree on.
352:     const sheets=rrSheets(options&&options.sheets);
353:     if(sheets)parts.push(ROLES.map(role=>[sheets[role].formation,sheets[role].board.map(row=>[row.name,row.number,row.signedSeason])]));
354:     return `rr${4}.${ENGINE_REVISION}.${rrHash(JSON.stringify(parts))}`;
355:   }
356:   // A persisted outcome is used only when it is whole: fired true with a name and a board slot 0-14, or fired false with none.
357:   // hitSignedSeason names which kind of person was shot (Sol SQ-4-01 identities): the season a signing was signed, or null for
358:   // a club player, so the saved player is found by the same rrId the engine uses and never his namesake of the other kind.
359:   function rrSavedHit(hits,season,role){
360:     const h=hits&&hits[season]&&hits[season][role];
361:     if(!h||typeof h!=="object"||typeof h.fired!=="boolean")return null;
362:     if(!h.fired)return {fired:false};
363:     if(typeof h.hitName!=="string"||!h.hitName.trim()||!Number.isInteger(h.hitSlot)||h.hitSlot<0||h.hitSlot>=BOARD_SIZE)return null;
364:     const signedSeason=Number.isInteger(h.hitSignedSeason)&&h.hitSignedSeason>=1&&h.hitSignedSeason<=MAX_SEASONS?h.hitSignedSeason:null;
365:     return {fired:true,hitName:h.hitName.trim(),hitNumber:Number.isInteger(h.hitNumber)?h.hitNumber:null,hitSlot:h.hitSlot,signedSeason};
366:   }
367:   // Where the saved shot player stands on this phone's board: his saved slot when that slot still holds him, else wherever he
368:   // is (a later build may have moved him), else -1 (not on this board at all: he is still out, nobody else is).
369:   function rrSavedAt(board,saved){
370:     const shot={name:saved.hitName,number:saved.hitNumber,signedSeason:saved.signedSeason};
371:     const row=board[saved.hitSlot];
372:     if(row&&row.name&&rrSame(row,shot))return {shot,at:saved.hitSlot};
373:     return {shot,at:board.findIndex(p=>p.name&&rrSame(p,shot))};
374:   }
375:   // This season's turn with a saved outcome as the authority. The chambers stay the seeded ones (they never depend on a board);
376:   // the stop chamber follows the saved result so the animation agrees with it.
377:   // Chamber Men: a safe saved turn stops on the next empty chamber, a fired one on a live chamber (when the cylinder has none,
378:   // the saved result still stands and the drum stops where it was drawn).
379:   function rrSavedTurn(turn,saved,board){
380:     const live=turn.loadedChambers?new Set(turn.loadedChambers):null;
381:     if(!saved.fired){
382:       let stop=turn.stopChamber;
383:       if(live){for(let i=0;i<CHAMBERS&&live.has(stop);i+=1)stop=(stop+1)%CHAMBERS;}
384:       else if(turn.bulletChamber===stop)stop=(stop+1)%CHAMBERS;
385:       return {...turn,fired:false,hitSlot:null,stopChamber:stop,authority:"saved",shot:null};
386:     }
387:     const {shot,at}=rrSavedAt(board,saved),slot=at>=0?at:saved.hitSlot;
388:     const stop=live?(live.has(turn.stopChamber)||!live.size?turn.stopChamber:turn.loadedChambers[0]):turn.bulletChamber;
389:     return {...turn,fired:true,hitSlot:slot,aimSlot:slot,stopChamber:stop,bulletChamber:live&&live.size?stop:turn.bulletChamber,authority:"saved",shot:at>=0?null:shot};
390:   }
391:   // The outcome a manager's spin mark records for his own turn of this plan.
392:   function rrOutcome(plan,role,version){
393:     const turn=plan&&Array.isArray(plan.turns)?plan.turns.find(item=>item.role===role):null;
394:     if(!turn||typeof version!=="string"||!version)return null;
395:     if(!turn.fired||!turn.player||!turn.player.name)return Object.freeze({fired:false,hitName:null,hitNumber:null,hitSlot:null,hitSignedSeason:null,version});
396:     const signed=turn.player.signedSeason;
397:     return Object.freeze({fired:true,hitName:String(turn.player.name).trim(),hitNumber:Number.isInteger(turn.player.number)?turn.player.number:null,hitSlot:turn.hitSlot,hitSignedSeason:Number.isInteger(signed)&&signed>=1&&signed<=MAX_SEASONS?signed:null,version});
398:   }
399:   // options.sheets = {playerOne:{formation, board}, playerTwo:{...}}: each board 15 rows (11 XI slots, then 4 subs) as
400:   // js/squadSheet.js board() writes them. Anything else is null (the replay from launch is used).
401:   function rrSheets(value){
402:     if(!value||typeof value!=="object")return null;
403:     const out={};
404:     for(const role of ROLES){
405:       const s=value[role];
406:       if(!s||typeof s.formation!=="string"||!Array.isArray(s.board)||s.board.length!==BOARD_SIZE)return null;
407:       if(!s.board.every((row,i)=>row&&row.slot===i&&row.bench===(i>=XI_SIZE)&&typeof row.pos==="string"&&(row.name===null||typeof row.name==="string")&&Array.isArray(row.positions)))return null;
408:       out[role]=Object.freeze({formation:s.formation,board:Object.freeze(s.board.map(row=>Object.freeze({...row,special:false})))});
409:     }
410:     return Object.freeze(out);
411:   }
412:   function rrArgs(rivalryId,clubs,season){
413:     const match=RIVALRY_ID.exec(String(rivalryId||""));
414:     if(!match||!Number.isInteger(season)||season<1||season>MAX_SEASONS||!clubs)return null;
415:     const launch={};
416:     for(const role of ROLES){launch[role]=rrBoard(clubs[role]);if(!launch[role])return null;}
417:     return {hex:match[1],launch};
418:   }
419:   // What the screen shows for one season. clubs = {playerOne, playerTwo} club names; options.special = the Special
420:   // Players; options.history[k] = {playerOne:[verdict rows], playerTwo:[verdict rows]} for every season k before this
421:   // one (index 1..season-1). options.hits[k] = {playerOne:outcome|null, playerTwo:outcome|null}: the outcomes the spin marks
422:   // saved (F2-02). A saved outcome is the authority for that season and manager: the saved player is out even if this build's
423:   // board would have aimed elsewhere; a season or manager without one is computed as before. Returns null for a malformed id,
424:   // an unknown club, a season outside 1..10 or a missing season of history (the screen then shows no roulette).
425:   function rrForSeason(rivalryId,clubs,season,options){
426:     const args=rrArgs(rivalryId,clubs,season);
427:     if(!args)return null;
428:     const history=options&&options.history,special=options&&options.special,hits=options&&options.hits;
429:     // r88 Chamber Men: options.chamberMen marks a Showdown that plays it; options.chambers[k] = {playerOne, playerTwo} its
430:     // cylinders per season. Such a Showdown never falls back to one bullet: a season with neither a saved outcome nor its
431:     // cylinders gives no plan (the screen says so and nothing is spun).
432:     const chamberMen=Boolean(options&&options.chamberMen),chambers=options&&options.chambers;
433:     const boards={},turns={},skipped={};
434:     // r91 Squad Management (2.4.0): the board is each manager's locked squad sheet for this season (XI in his formation, then
435:     // subs 1-4), read from rivalries/{rid}/squadSheets on both phones, so nothing is replayed here. Both or neither.
436:     const sheets=rrSheets(options&&options.sheets);
437:     const formations=Object.freeze(Object.fromEntries(ROLES.map(role=>[role,sheets?sheets[role].formation:rrPlayers().clubs[clubs[role]].formation])));
438:     // The Special Player is never on any board, bench or reserve list anywhere: both managers' draws are excluded from
439:     // both clubs (red team R87-C-01). One in the club's launch board is skipped and the next player takes his place.
440:     const specials=ROLES.flatMap(role=>rrSpecial(special,role)||[]);
441:     for(const role of ROLES){
442:       if(sheets){
443:         boards[role]=sheets[role].board;skipped[role]=Object.freeze([]);
444:         const turn=rrTurn(args.hex,season,role,boards[role],chamberMen?rrCylinder(chambers,season,role):null),saved=rrSavedHit(hits,season,role);
445:         if(chamberMen&&!saved&&!turn.loadedChambers)return null;
446:         turns[role]=saved?rrSavedTurn(turn,saved,boards[role]):{...turn,authority:"computed",shot:null};
447:         continue;
448:       }
449:       const state={club:clubs[role],launch:args.launch[role],board:args.launch[role].slice(),reserves:[],vacant:null,excluded:new Set(),excludedClubNames:new Set()};
450:       for(const sp of specials)rrExcludeSpecial(state,sp);
451:       for(const [,name,number,rating] of rrSquads().squads[state.club].reserves)
452:         rrReserve(state,{name,number,rating,positions:rrPlayerPositions(name,state.club,number),signedSeason:null});
453:       for(let i=0;i<BOARD_SIZE;i+=1)if(rrExcluded(state,state.board[i]))rrReplace(state,i,[]);
454:       while(state.reserves.length<3&&rrNextReserve(state)){} // skip him in the hidden three too
455:       // F2-19 (Fable job 2): names the roulette shot, for saying why a kept signing of the same name stays off the board.
456:       const shotNames=new Set();skipped[role]=[];
457:       for(let k=1;k<season;k+=1){
458:         const allKept=rrKept(history&&history[k]&&history[k][role],k,state.club);
459:         if(!allKept)return null;
460:         const turn=rrTurn(args.hex,k,role,state.board,chamberMen?rrCylinder(chambers,k,role):null);
461:         // A guessed signing must not sneak in later through the club database refill. Applied after this season's turn
462:         // was drawn (the board it aimed at is the one the screen showed); a guessed player already on the board is
463:         // evicted below (Sol SQ-2-02).
464:         for(const row of history[k][role])if(row&&row.release===true&&typeof row.name==='string'&&row.name.trim())rrExclude(state,{name:row.name.trim(),number:null,signedSeason:k});
465:         state.reserves=state.reserves.filter(p=>!rrExcluded(state,p));
466:         // Sol SQ-2-03: a player this manager already signed in an earlier window is not a new signing when entered again;
467:         // he keeps his first window and his place (board or reserves).
468:         const kept=allKept.filter(p=>!state.reserves.some(r=>r.signedSeason!==null&&rrSame(r,p)));
469:         const saved=rrSavedHit(hits,k,role);
470:         if(chamberMen&&!saved&&!turn.loadedChambers&&!rrOneBullet(chambers,k))return null;
471:         let shot=null,at=-1;
472:         if(saved){if(saved.fired)({shot,at}=rrSavedAt(state.board,saved));}
473:         else if(turn.fired){shot=state.board[turn.hitSlot];at=turn.hitSlot;}
474:         if(shot){
475:           shotNames.add(rrKey(shot.name));
476:           rrExclude(state,at>=0?state.board[at]:shot);
477:           state.reserves=state.reserves.filter(p=>!rrExcluded(state,p));// F11-04: a shot person found in the reserves leaves them too
478:           // Keep the old row until it can be overwritten directly. Vacancy metadata lets
479:           // R87-2's XI/bench signing placement run first without ever writing a blank row.
480:           if(at>=0)state.vacant=at;
481:         }
482:         // F2-19: a kept signing the rules keep off (signings are known by name only, so his name is one the roulette shot, a
483:         // Special Player's, or a guessed and released signing's) is listed for the season right after his window, with why.
484:         if(k===season-1)for(const player of kept)if(rrExcluded(state,player)){
485:           const key=rrKey(player.name);
486:           skipped[role].push(Object.freeze({name:player.name,season:k,reason:specials.some(sp=>rrKey(sp.name)===key)?"special":shotNames.has(key)?"shot":"guessed"}));
487:         }
488:         for(const player of kept)rrJoin(state,player);
489:         if(state.vacant!==null){rrReplace(state,state.vacant,[],k);state.vacant=null;}
490:         rrEvictExcluded(state,k);
491:         rrRepairStopgaps(state,k);
492:         // Fable F11-07: a kept signing weaker than every fitting starter and every sub waits in the reserves; the card says so
493:         // instead of dropping him silently.
494:         if(k===season-1)for(const player of kept)if(!rrExcluded(state,player)&&!rrOnBoard(state,player))skipped[role].push(Object.freeze({name:player.name,season:k,reason:"reserve"}));
495:       }
496:       const board=state.board;
497:       boards[role]=Object.freeze(board);skipped[role]=Object.freeze(skipped[role]);
498:       const turn=rrTurn(args.hex,season,role,board,chamberMen?rrCylinder(chambers,season,role):null),saved=rrSavedHit(hits,season,role);
499:       if(chamberMen&&!saved&&!turn.loadedChambers)return null;
500:       turns[role]=saved?rrSavedTurn(turn,saved,board):{...turn,authority:"computed",shot:null};
501:     }
502:     const order=ROLES.map(role=>{
503:       const {shot,...turn}=turns[role],board=boards[role];
504:       const player=turn.hitSlot===null?null:shot?rrRow(turn.hitSlot,board[turn.hitSlot].pos,shot.name,{number:shot.number,rating:0,positions:Object.freeze([]),special:false,signedSeason:shot.signedSeason}):board[turn.hitSlot];
505:       return Object.freeze({...turn,player});
506:     });
507:     return Object.freeze({contractVersion:4,season,chambers:CHAMBERS,order:ROLES,formations,boards:Object.freeze(boards),turns:Object.freeze(order),skipped:Object.freeze(skipped)});
508:   }
```

## FILE: js/rosterRouletteStep.js (508 lines in total)
### lines 70-80
```javascript
70:   // ctx = {rivalryId, managerRole, season, clubs:{playerOne,playerTwo}, confirmedAtMs, phase, verdicts(k)} from the Transfer
71:   // Challenge. True when this manager still has this season's roulette to do on this browser.
72:   function rrsDecide(ctx){
73:     if(!ctx)return false;
74:     if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
75:     if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
76:     if(!ctx.clubs||!ctx.clubs.playerOne||!ctx.clubs.playerTwo||ctx.phase==="COMPLETED")return false;
77:     if(!Number.isFinite(ctx.confirmedAtMs))return false;
78:     const key=rrsKey(ctx);
79:     return !rrsHas(DONE_KEY,key);
80:   }
```
### lines 117-128
```javascript
117:   // ---------- season 2+: this manager's board ----------
118:   // The same rules as the engine and the Rules (js/rosterRoulette.js normalizeBoard), with a reason a person can act on.
119:   // Fable F2-09: the true reason for each answer; "the connection" only when it was the connection.
120:   function rrsReadError(result,season){
121:     const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(result);if(quota)return quota;
122:     const code=String(result&&result.code||"");
123:     if(/permission/i.test(code))return `Season ${season}'s Transfer War could not be read because this Showdown is not open here. Go back to Showdown Home and open it again.`;
124:     if(code==="TRANSFER_NOT_COMPLETED")return `Season ${season}'s Transfer War never reached its verdicts, and this season's boards are built from them. Nothing was spun or saved.`;
125:     if(/STALE|MISMATCH/.test(code))return `This Showdown moved on while this screen was open, so Season ${season}'s Transfer War no longer matches it. Go back to Showdown Home and open it again.`;
126:     if(!code||/unavailable|deadline|offline|network|aborted|timeout|PROVIDER_FAILED/i.test(code))return `Season ${season}'s Transfer War could not be reached because the connection dropped. Try again once it is back.`;
127:     return `Season ${season}'s Transfer War could not be read (${code}). Nothing was spun or saved.`;
128:   }
```
### lines 226-250
```javascript
226:   function rrsListen(frame,clock){
227:     const origin=root.location&&root.location.origin;let onReady,onDone,onArmed;
228:     const ready=new Promise(resolve=>{onReady=resolve;}),done=new Promise(resolve=>{onDone=resolve;}),armed=new Promise(resolve=>{onArmed=resolve;});
229:     const handler=event=>{
230:       if(event.source!==frame.contentWindow||event.origin!==origin||!event.data)return;
231:       if(event.data.type==="cms-rr-loading")renew();
232:       else if(event.data.type==="cms-rr-ready")onReady("ready");
233:       else if(event.data.type==="cms-rr-armed")onArmed("armed");
234:       else if(event.data.type==="cms-rr-error"){const why=event.data.webgl===false?"nowebgl":"error";onReady(why);onArmed(why);onDone(why);}
235:       else if(event.data.type==="cms-rr-continue")onDone("continue");
236:     };
237:     root.addEventListener("message",handler);
238:     // A page that loads without its 3D library, or not at all, is dropped at once instead of after the full wait.
239:     frame.addEventListener("load",()=>{try{const view=frame.contentWindow;if(view&&String(view.location.href)==="about:blank")return;if(!view||!view.THREE)onReady("error");}catch(_error){onReady("error");}});
240:     frame.addEventListener("error",()=>onReady("error"));
241:     let stopWait=rrsVisibleWait(MAX_LOADING_MS,()=>onReady("timeout")),started=false;
242:     const stopCap=rrsBudgetWait(clock,COLD_LOADING_MS,()=>onReady("timeout"));
243:     // r90 Light: the "still busy" pings also keep the wait for "armed" open (the page draws the boards and its first frame)
244:     let armedWait=null;
245:     function renew(){if(armedWait){armedWait.renew();return;}if(started)return;stopWait();stopWait=rrsVisibleWait(MAX_LOADING_MS,()=>onReady("timeout"));}
246:     const stopAll=()=>{started=true;stopWait();stopCap();};
247:     function waitArmed(){let stop=()=>{};const timedOut=new Promise(resolve=>{const arm=()=>{stop();stop=rrsVisibleWait(ARMED_WAIT_MS,()=>resolve("timeout"));};armedWait={renew:arm};arm();});
248:       return Promise.race([armed,timedOut]).finally(()=>{stop();armedWait=null;});}
249:     return {ready:ready.finally(stopAll),armed:waitArmed,done,stop(){root.removeEventListener("message",handler);stopAll();if(armedWait)armedWait.renew=()=>{};}};
250:   }
```
### lines 333-343
```javascript
333:   async function rrsResult(ctx,plan){
334:     const mine=plan.turns.find(turn=>turn.role===ctx.managerRole);
335:     const lines=[...plan.turns.map(rrsChamberLine).filter(Boolean),...plan.turns.map(rrsOutcomeLine),...rrsSkippedLines(plan,ctx.managerRole)];
336:     const choice=mine.fired
337:       ?await rrsAsk(ctx,{heading:`Release ${mine.player.name}${Number.isInteger(mine.player.number)?` #${mine.player.number}`:""}`,label:"Release your player",lines,
338:         note:`Release ${rrsPlayerLabel(mine.player)} in your FIFA 17 save now, before the Transfer War. The game cannot do it for you.`,
339:         buttons:[{id:"go",label:"I HAVE RELEASED HIM",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]})
340:       :await rrsAsk(ctx,{heading:"Your squad is safe",label:"Your squad is safe",lines,note:"Your squad stays as it is this season.",
341:         buttons:[{id:"go",label:rrsNextLabel(ctx),primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
342:     return choice==="go";
343:   }
```
### lines 355-484
```javascript
355:   // F2-02: the partner spun this season on a different version of the game (another build, or other squad data), so the two
356:   // phones could show different players. Said plainly, never a silent desync. TRY AGAIN reads the marks again (after either
357:   // phone was updated); the partner's saved spin stands for him either way, so CONTINUE goes on with it as the authority.
358:   async function rrsVersionStop(ctx,version){
359:     for(;;){
360:       const partner=rrsOutcomeOf(ctx.marks&&ctx.marks[rrsOther(ctx.managerRole)]);
361:       if(!version||!partner||partner.version===version||rrsSpunOnServer(ctx)&&ctx.marks&&ctx.marks[ctx.managerRole])return true;
362:       const name=NAMES[rrsOther(ctx.managerRole)];
363:       const choice=await rrsAsk(ctx,{heading:"Update the game on the other phone",label:"Update the game on the other phone",
364:         lines:[`${name} spun this season's roulette on a different version of the game, so the two phones could show different players.`,`Update the game on ${name}'s phone: close it fully and open it again. If yours is the one behind, do the same on yours. Then tap TRY AGAIN.`],
365:         note:`Your version: ${version} · ${name}'s spin: ${partner.version}. ${name}'s saved spin stands for him either way.`,
366:         buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"continue",label:`CONTINUE WITH ${name.toUpperCase()}'S SAVED SPIN`},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
367:       if(choice==="back")return false;
368:       if(choice==="continue")return true;
369:       if(typeof ctx.refreshMarks==="function"){try{const next=await ctx.refreshMarks();if(next&&typeof next==="object"){ctx.marks=next.marks===undefined?ctx.marks:next.marks;ctx.windowStarted=next.windowStarted===true;}}catch(_error){}}
370:     }
371:   }
372: 
373:   // Fable F17-01: an earlier season of a Chamber Men Showdown whose spin marks hold no saved outcome for a manager (the roulette
374:   // was switched off that day, or the outcome was lost before the mark went in) replays from that season's own shootout: its
375:   // cylinders (this phone's kept copy, else one read), or one bullet when that season has no finished shootout (Chamber Men was
376:   // switched off then, so its roulette spun one bullet). Seasons with both outcomes saved read nothing. Returns the chambers for
377:   // the engine; null when he went back to Showdown Home from a failed read.
378:   async function rrsEarlierChambers(ctx,engine,hits,chamber){
379:     const chambers={...(chamber.chambers||{})};
380:     for(let k=1;k<ctx.season;k+=1){
381:       if(chambers[k]||ROLES.every(role=>engine.savedHit(hits,k,role))||typeof chamber.earlier!=="function")continue;
382:       for(;;){
383:         let result=null;try{result=await chamber.earlier(k);}catch(_error){result=null;}
384:         if(result&&result.ok===true&&result.chambers){chambers[k]=result.chambers;break;}
385:         if(result&&result.reason==="NOT_FINISHED"){chambers[k]=Object.freeze({oneBullet:true});break;}
386:         if(result&&result.reason==="BAD_RECORD")break;// no plan: the card names the season
387:         const choice=await rrsAsk(ctx,{heading:"Building the boards",label:"Building the boards",lines:[`Season ${k}'s Chamber Men result could not be read, and this season's boards replay Season ${k}'s spin from it. Try again when the connection is back.`],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
388:         if(choice==="back")return null;
389:       }
390:     }
391:     return chambers;
392:   }
393:   // Fable F2-04: why no plan could be built, in words a manager can act on (the engine only answers null).
394:   function rrsNoPlanReason(ctx,engine,history,earlier){
395:     for(const role of ROLES){
396:       const club=ctx.clubs[role];
397:       if(!engine.board(club)||!root.CareerModeFifa17Players?.clubs?.[club])return `There is no FIFA 17 squad for ${club} in this version of the app, so this season's boards cannot be built. Nothing was spun or saved.`;
398:     }
399:     for(let k=1;k<ctx.season;k+=1)if(!history[k]||!ROLES.every(role=>Array.isArray(history[k][role])))return `Season ${k}'s Transfer War verdicts could not be used to build this season's boards. Nothing was spun or saved.`;
400:     // Fable F17-01: a Chamber Men season with neither a saved spin nor a usable shootout.
401:     if(earlier)for(let k=1;k<ctx.season;k+=1)if(!earlier.chambers[k]&&!ROLES.every(role=>engine.savedHit(earlier.hits,k,role)))return `Season ${k}'s roulette spin was not saved and its Chamber Men result could not be used to replay it, so this season's boards cannot be built. Nothing was spun or saved.`;
402:     return "This season's boards could not be built. Nothing was spun or saved.";
403:   }
404:   async function rrsRun(ctx){
405:     if(!rrsDecide(ctx)||!rrsDoc())return true;
406:     // Nik 2026-11-02 (order audit): the Transfer War already started after this season's Prime Pack, so this roulette was
407:     // finished before it (both phones pass it to reach the Prime Pack): a fresh browser never shows its finished card again.
408:     if(ctx.passed===true){rrsMark(DONE_KEY,rrsKey(ctx));return true;}
409:     rrsLoadingOn();
410:     while(!await rrsEnsure()){
411:       const choice=await rrsAsk(ctx,{heading:"Loading the roulette",label:"Loading the roulette",lines:["The roulette could not load. Check the connection and try again."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
412:       if(choice==="back")return false;
413:     }
414:     if(rrsEnded())return false;
415:     const engine=root.CareerModeRosterRoulette,key=rrsKey(ctx),special=rrsSpecial(ctx);
416:     const version=typeof engine.version==="function"?engine.version(ctx.clubs,{special,sheets:ctx.squads||null}):null;
417:     if(!await rrsVersionStop(ctx,version)||rrsEnded())return false;
418:     const hits={};
419:     // r91 Squad Management: with both locked squads as this season's boards, nothing earlier is replayed, so the earlier
420:     // seasons' verdicts and shootouts are not read.
421:     const squads=ctx.squads&&typeof ctx.squads==="object"?ctx.squads:null;
422:     const history=ctx.season>1&&!squads?await rrsHistory(ctx,hits):[null];if(!history||rrsEnded())return false;
423:     // This season: a saved mark (this manager's own on a second browser, the partner's always) is the authority for that turn.
424:     hits[ctx.season]=Object.fromEntries(ROLES.map(role=>[role,rrsOutcomeOf(ctx.marks&&ctx.marks[role])]));
425:     // Never skipped (Nik 2026-10-31): a short squad shows empty slots and the bullet only hits a real player. A club the data
426:     // does not know is named before the engine runs (Fable S4); no plan is never marked done (Fable F2-04): the window stays
427:     // shut and the card says why, with the way back to Showdown Home.
428:     const known=ROLES.every(role=>engine.board(ctx.clubs[role])&&root.CareerModeFifa17Players?.clubs?.[ctx.clubs[role]]);
429:     // r88 Chamber Men: this season's two cylinders from the shootout (ctx.chamberMen), never one bullet in such a Showdown.
430:     const chamber=ctx.chamberMen&&ctx.chamberMen.active===true?ctx.chamberMen:null;
431:     const chambers=chamber&&known?(squads?{...(chamber.chambers||{})}:await rrsEarlierChambers(ctx,engine,hits,chamber)):null;if(chamber&&known&&!chambers)return false;if(rrsEnded())return false;
432:     const plan=known?engine.forSeason(ctx.rivalryId,ctx.clubs,ctx.season,{special,history,hits,chamberMen:Boolean(chamber),chambers:chamber?chambers:null,sheets:squads}):null;
433:     if(!plan||plan.turns.some(turn=>turn.fired&&!turn.player)){
434:       const reason=plan?"This season's spin could not find the player it hit. Nothing was spun or saved.":rrsNoPlanReason(ctx,engine,history,chamber?{chambers,hits}:null);
435:       await rrsAsk(ctx,{heading:"No roulette board",label:"No roulette board",lines:[reason],note:"The Transfer War stays shut until this season's roulette can run.",buttons:[{id:"back",label:"BACK TO SHOWDOWN HOME",primary:true}]});
436:       return false;
437:     }
438:     // F2-10: the server already holds this manager's spin for this season (another browser or tab, or cleared storage): the
439:     // result card shows it at once, with no second spin.
440:     const spun=rrsSpunOnServer(ctx);
441:     if(spun)rrsMark(WATCHED_KEY,key);
442:     if(!spun&&!rrsHas(WATCHED_KEY,key)&&!sceneFailedHere.has(key)){
443:       const scene=await rrsScene(ctx,plan);
444:       if(rrsEnded())return false;
445:       if(scene==="watched")rrsMark(WATCHED_KEY,key);
446:     }
447:     const go=await rrsResult(ctx,plan);
448:     if(!go||rrsEnded())return false;
449:     // F2-02: the outcome this manager's mark records (only while the server has none for him this season).
450:     if(!spun&&typeof ctx.remember==="function"&&typeof engine.outcome==="function"){try{ctx.remember(engine.outcome(plan,ctx.managerRole,version));}catch(_error){}}
451:     rrsMark(DONE_KEY,key);
452:     return true;
453:   }
454:   // An unexpected error asks TRY AGAIN / BACK; the same seeded plan is rebuilt on retry and nothing is marked done.
455:   async function rrsRunGuarded(ctx){
456:     for(;;){
457:       try{return await rrsRun(ctx);}
458:       catch(_error){
459:         rrsRemoveStage();if(rrsEnded())return false;
460:         const choice=await rrsAsk(ctx,{heading:"The roulette hit a problem",label:"The roulette hit a problem",lines:["This season's spins could not be built. Nothing was spun or saved."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
461:         if(choice==="back")return false;
462:       }
463:     }
464:   }
465:   // Resolves true when the Transfer Challenge may open, false when the manager went back to Showdown Home (or the step could
466:   // not even show its panel). Never rejects, and never opens the Transfer Challenge without this season's result.
467:   // The panel and the stage stay up until close() so nothing shows between them and the next screen.
468:   function rrsRunBeforeTransfers(ctx){
469:     if(running)return running;
470:     leftForHome=false;holding=true;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();
471:     endSignal=new Promise(resolve=>{endWake=()=>resolve("ended");});
472:     const gen=runGen;
473:     const run=Promise.resolve().then(()=>rrsRunGuarded(ctx)).catch(()=>false).then(go=>{
474:       // E1: ended by the partner's END SHOWDOWN: end() already took the card and the stage down and Terminal Close shows Home
475:       // with its notice; nothing here navigates or shows the loading screen over it.
476:       if(gen!==endGen){leftForHome=true;holding=false;return false;}
477:       // Fable F11-08 (Reus Gate): the roulette and the loading screen stay up until Showdown Home is on screen, so Career Start
478:       // or the Club screen never flashes in between. A new run started meanwhile keeps its own panel and stage.
479:       if(go===false){leftForHome=true;holding=false;rrsLoadingOn();const tear=()=>{if((running&&running!==run)||holding)return;rrsRemovePanel();rrsRemoveStage();rrsLoadingOff();};
480:         if(typeof root.navigateTo==="function")void Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).finally(tear);else tear();}
481:       return go!==false;
482:     }).finally(()=>{if(running===run)running=null;});
483:     running=run;return run;
484:   }
```

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 744-746
```javascript
744:   // Phoenix W2: this manager's own spin mark for this season, from the Transfer Challenge read just made for this request (no
745:   // new read). Only before the window starts (once it has, view.state already says both spun).
746:   function pstcOwnSpinSaved(request){const role=view?.managerRole;return Boolean(view&&request&&viewContextKey===request.key&&!view.state&&(role==="playerOne"||role==="playerTwo")&&view.spinMarks&&view.spinMarks[role]);}
```
### lines 996-1029
```javascript
996:   // F2-12 (Fable job 2): a season missing here is read with plain document gets (both role documents and the spin record; one
997:   // record get when the verdicts are already kept), not the full prerequisite transaction with a forced token refresh.
998:   async function pstcRouletteServices(){
999:     const runtime=root.CareerModeProductionFirebaseRuntime;if(!runtime||typeof runtime.ensureAccountServices!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
1000:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
1001:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
1002:     const base=services.firestoreSdk;
1003:     const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(typeof base.getDoc==="function"?base:{...base,getDoc:(await import(runtime.firebaseFirestoreModule)).getDoc});
1004:     return {user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:sdk};
1005:   }
1006:   async function pstcRouletteVerdicts(request,season){
1007:     try{
1008:       const kept=pstcKeptVerdicts(request.rivalryId,season),keptHits=pstcKeptHits(request.rivalryId,season);
1009:       if(kept&&keptHits)return {ok:true,verdicts:kept,hits:keptHits};
1010:       await pstcEnsureDependencies();
1011:       const role=view?.managerRole||pstcSetupState()?.managerRole;if(!role)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
1012:       if(typeof provider.readRouletteSeason!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
1013:       const result=await provider.readRouletteSeason({...await pstcRouletteServices(),rivalryId:request.rivalryId,seasonNumber:season,managerRole:role,verdicts:!kept});
1014:       if(!result||result.ok!==true)return {ok:false,code:result?.code||"TRANSFER_PROVIDER_FAILED"};
1015:       const value=kept||pstcKeepVerdicts(request.rivalryId,season,result.verdicts);
1016:       if(!value)return {ok:false,code:"TRANSFER_PROVIDER_STATE_INVALID"};
1017:       return {ok:true,verdicts:value,hits:pstcKeepHits(request.rivalryId,season,result.hits)};
1018:     }catch(error){return {ok:false,code:error?.code||"TRANSFER_PROVIDER_FAILED"};}
1019:   }
1020:   // F2-02: the outcome this manager's own mark records, kept on this phone until the mark is on the server (a reload re-sends
1021:   // exactly the same one; the Rules accept one write per role and season).
1022:   const PSTC_ROULETTE_OUTCOME_KEY="careerModeShowdown.rouletteOutcome.v1";
1023:   function pstcOutcomeList(){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PSTC_ROULETTE_OUTCOME_KEY)||"[]");return Array.isArray(value)?value.filter(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==="string"):[];}catch(_error){return [];}}
1024:   const pstcOutcomeKey=(request,role)=>`${request.rivalryId}|${request.seasonNumber}|${role}`;
1025:   function pstcRememberOutcome(request,role,outcome){
1026:     const copy=pstcOutcomeCopy(outcome);if(!request||!role||!copy)return false;
1027:     try{const key=pstcOutcomeKey(request,role),list=pstcOutcomeList().filter(item=>item[0]!==key);list.push([key,copy]);if(typeof root.writeStorageValue==="function")root.writeStorageValue(PSTC_ROULETTE_OUTCOME_KEY,JSON.stringify(list.slice(-PSTC_ROULETTE_VERDICTS_MAX)));}catch(_error){}
1028:     pendingOutcome={key:pstcOutcomeKey(request,role),outcome:copy};return true;
1029:   }
```
### lines 1054-1077
```javascript
1054:   // One merge write of this manager's own mark (no read); idempotent. On success the view shows it at once. A refused write
1055:   // (Rules on the server that do not know the marks: they must be deployed with or before this client) is not retried on every
1056:   // check; the screen keeps waiting and says to reload, which writes it once more. Any other failure stays pending.
1057:   function pstcMarkSpun(request){
1058:     if(spinWriting)return spinWriting;
1059:     const role=view?.managerRole;
1060:     if(!request||spinPendingKey!==request.key||!role||viewContextKey!==request.key||view.state||pstcSpunRoles().includes(role)){if(view?.state||pstcSpunRoles().includes(role))spinPendingKey="";return Promise.resolve(false);}
1061:     const run=(async()=>{
1062:       const provided=await pstcProviderOptions(request,true);if(!provided?.options||!pstcRequestMatches(request))return false;
1063:       const outcome=pstcPendingOutcome(request,role);
1064:       let result=await provider.markSpun({...provided.options,managerRole:role,...(outcome?{outcome}:{})});
1065:       if(!pstcRequestMatches(request))return false;
1066:       // F2-02: a mark is written once. A refusal after an earlier write whose answer was lost: the server already holds it.
1067:       if(/permission/i.test(String(result?.code||""))){try{const fresh=await pstcRefreshNow(request,true);if(fresh&&!fresh.state&&pstcSpunRoles().includes(role))result={ok:true};}catch(_error){}}
1068:       if(result&&result.ok===true){
1069:         spinPendingKey="";spinRefusedKey="";
1070:         if(view&&viewContextKey===request.key&&!view.state){const spun=pstcSpunRoles();view={...view,spunRoles:["playerOne","playerTwo"].filter(item=>item===role||spun.includes(item))};}
1071:         pstcRender();return true;
1072:       }
1073:       if(/permission/i.test(String(result?.code||""))&&view&&!view.state){spinPendingKey="";spinRefusedKey=request.key;pstcRender();}
1074:       return false;
1075:     })().catch(()=>false).finally(()=>{if(spinWriting===run)spinWriting=null;});
1076:     spinWriting=run;return run;
1077:   }
```

## FILE: js/sparkSharedTransferChallenge.js (302 lines in total)
### lines 114-124
```javascript
114:   // {playerOne, playerTwo}: each manager's stored entry (true, or his outcome), or null when he has none.
115:   function stspSpinEntries(spins){
116:     if(!stspPlain(spins)||Object.keys(spins).some(role=>!ROLES.includes(role)))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
117:     const entries={};
118:     for(const role of ROLES){
119:       if(!Object.hasOwn(spins,role)){entries[role]=null;continue;}
120:       const entry=spins[role]===true?true:stspOutcome(spins[role]);
121:       if(!entry)stspFail("TRANSFER_PROVIDER_STATE_INVALID");entries[role]=entry;
122:     }
123:     return Object.freeze(entries);
124:   }
```
### lines 236-294
```javascript
236:   // RT5-FLOW-02: this manager's own "spun" mark for this season, one merge write and no read (the Rules check that the signed-in
237:   // member writes only his own role, never removes a mark, and only before the window opens). Writing it again changes nothing
238:   // but updatedAt, so a retry after a lost answer or a reload is safe. A window that already opened refuses it
239:   // (permission-denied): the mark is not needed any more, so the caller treats that as done.
240:   async function stspMarkSpun(options={}){
241:     try{
242:       if(!options.firestore||!options.firebaseSdk||typeof options.firebaseSdk.doc!=="function"||typeof options.firebaseSdk.runTransaction!=="function"||typeof options.firebaseSdk.serverTimestamp!=="function")stspFail("TRANSFER_PROVIDER_UNAVAILABLE");
243:       stspAccountId(options.user);const rivalryId=stspNormalizeRivalryId(options.rivalryId),season=stspSeason(options.seasonNumber,10),role=options.managerRole;if(!ROLES.includes(role))stspFail("TRANSFER_ROLE_INVALID");
244:       // F2-02: with options.outcome (this manager's own turn, js/rosterRoulette.js outcome) the entry records it; without one
245:       // (no roulette ran on this phone) it is true. A malformed outcome is refused here, before any write.
246:       let entry=true;if(options.outcome!==undefined&&options.outcome!==null){entry=stspOutcome(options.outcome);if(!entry)stspFail("TRANSFER_SPIN_OUTCOME_INVALID");entry={...entry};}
247:       const sdk=options.firebaseSdk,ref=sdk.doc(options.firestore,"rivalries",rivalryId,"transferChallenges",`season_${season}`);
248:       try{
249:         await sdk.runTransaction(options.firestore,async transaction=>{transaction.set(ref,{schemaVersion:1,objectType:"sharedTransferChallenge",rivalryId,seasonNumber:season,phase:"NOT_STARTED",spins:{[role]:entry},updatedAt:stspServerTimestamp(sdk)},{merge:true});});
250:       }catch(error){
251:         // The Rules accept one mark per manager and season (F2-02), so marking again (a retry after a lost ack, a reload, a
252:         // second tab, or a caller that marked before an earlier START was refused) is denied. Only then, one read: if this
253:         // manager's mark is already on the document, or the window already opened from both marks, he has spun. The stored
254:         // mark stands (the first outcome is the season's outcome); nothing is written.
255:         if(String(error&&error.code||"").replace(/^firestore\//,"")!=="permission-denied")throw error;
256:         const stored=await sdk.runTransaction(options.firestore,async transaction=>stspSnapshot(await transaction.get(ref)));
257:         const marked=stored&&(stored.phase!=="NOT_STARTED"||(stspPlain(stored.spins)&&Object.hasOwn(stored.spins,role)&&stored.spins[role]!==false));
258:         if(!marked)throw error;
259:         return Object.freeze({ok:true,managerRole:role,seasonNumber:season,alreadyMarked:true});
260:       }
261:       return Object.freeze({ok:true,managerRole:role,seasonNumber:season});
262:     }catch(error){return stspResultError(error);}
263:   }
264:   // F2-12 (Fable job 2): an earlier season for the roulette boards, with plain document gets and no prerequisite transaction:
265:   // this manager's own role document, the partner's (the Rules allow it only once the season's window is COMPLETED) and the
266:   // durable spin record. Verdicts are computed as stspProtocolVerdict does. options.verdicts false reads the record only (the
267:   // verdicts are already kept on this phone). hits is {playerOne, playerTwo} (an outcome or null), or null without a record.
268:   async function stspReadRouletteSeason(options={}){
269:     try{
270:       const sdk=options.firebaseSdk,db=options.firestore;
271:       if(!db||!sdk||typeof sdk.doc!=="function"||typeof sdk.getDoc!=="function")stspFail("TRANSFER_PROVIDER_UNAVAILABLE");
272:       stspAccountId(options.user);const rivalryId=stspNormalizeRivalryId(options.rivalryId),season=stspSeason(options.seasonNumber,10),role=options.managerRole;if(!ROLES.includes(role))stspFail("TRANSFER_ROLE_INVALID");
273:       const opponentRole=role==="playerOne"?"playerTwo":"playerOne",transferId=`season_${season}`,wantVerdicts=options.verdicts!==false;
274:       const get=parts=>sdk.getDoc(sdk.doc(db,"rivalries",rivalryId,"transferChallenges",transferId,...parts)).then(stspSnapshot);
275:       const settled=await Promise.allSettled([get(["roulette","spins"]),...(wantVerdicts?[get(["roles",role]),get(["roles",opponentRole])]:[])]);
276:       if(settled[0].status==="rejected")throw settled[0].reason;
277:       let hits=null;const record=settled[0].value;
278:       if(record){
279:         stspExact(record,RECORD_KEYS);
280:         if(record.schemaVersion!==1||record.objectType!=="sharedTransferRouletteSpins"||record.rivalryId!==rivalryId||record.seasonNumber!==season)stspFail("TRANSFER_PROVIDER_STATE_INVALID");
281:         const entries=stspSpinEntries(record.spins);hits=Object.freeze(Object.fromEntries(ROLES.map(item=>[item,entries[item]&&entries[item]!==true?entries[item]:null])));
282:       }
283:       if(!wantVerdicts)return Object.freeze({ok:true,seasonNumber:season,verdicts:null,hits});
284:       const catalog=stspCatalog();
285:       if(settled[1].status==="rejected")throw settled[1].reason;
286:       const own=stspPrivateState(settled[1].value,rivalryId,season,role,catalog);
287:       if(!own||!own.guesses||!own.signings)stspFail("TRANSFER_NOT_COMPLETED");
288:       if(settled[2].status==="rejected")throw settled[2].reason;
289:       const opponent=stspPrivateState(settled[2].value,rivalryId,season,opponentRole,catalog);
290:       if(!opponent||!opponent.guesses||!opponent.signings)stspFail("TRANSFER_NOT_COMPLETED");
291:       const inputs={[role]:own,[opponentRole]:opponent},evalState={phase:"COMPLETED",inputs};
292:       return stspFreeze({ok:true,seasonNumber:season,verdicts:{playerOne:stspProtocolVerdict("playerOne",evalState),playerTwo:stspProtocolVerdict("playerTwo",evalState)},hits});
293:     }catch(error){return stspResultError(error);}
294:   }
```

## FILE: firestore.transfer-challenge-production.fragment.rules (475 lines in total)
### lines 342-443
```
342:     // Russian Roster Roulette. Before the window opens, transferChallenges/season_N may hold a small pre-window document whose
343:     // spins map has a true entry per manager who has spun. Each member writes only his own entry (one merge write, one lookup: the
344:     // rivalry, like the reads meter), never removes or changes the partner's, never removes his own, and never once the ledger has
345:     // started. START from that document needs both entries and writes the normal ledger in its place (exact keys as before).
346:     // A season with no marks (a Showdown from before the roulette) still starts by the create rule. Every branch first tests the
347:     // phase of the stored or new document, so a normal ledger write never evaluates these and looks up nothing more.
348:     function ssjrTransferSpinShape(root, rivalryId, transferId) {
349:       return root.keys().hasAll(['schemaVersion','objectType','rivalryId','seasonNumber','phase','spins','updatedAt'])
350:         && root.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','phase','spins','updatedAt'])
351:         && root.schemaVersion == 1
352:         && root.objectType == 'sharedTransferChallenge'
353:         && root.rivalryId == rivalryId
354:         && ssjrTransferSeasonMatches(transferId, root.seasonNumber)
355:         && root.phase == 'NOT_STARTED'
356:         && root.spins is map
357:         && root.spins.keys().hasOnly(['playerOne','playerTwo'])
358:         && (root.spins.get('playerOne', true) == true || ssjrTransferSpinOutcomeValid(root.spins.playerOne))
359:         && (root.spins.get('playerTwo', true) == true || ssjrTransferSpinOutcomeValid(root.spins.playerTwo))
360:         && root.updatedAt == request.time;
361:     }
362:     // F2-02 (Fable job 2): a mark may record its manager's outcome for the season instead of plain true: fired, the shot player's
363:     // name (as a signing name: 1-80 characters, trimmed), shirt number (0-99 or null), board slot 0-14 and the season he was
364:     // signed (1-10, or null for a club player: the two are different people), and the engine and data version. A safe spin has
365:     // no name, number, slot or season. Exact keys; nothing else.
366:     function ssjrTransferSpinOutcomeValid(value) {
367:       return value is map
368:         && value.keys().hasAll(['fired','hitName','hitNumber','hitSlot','hitSignedSeason','version'])
369:         && value.keys().hasOnly(['fired','hitName','hitNumber','hitSlot','hitSignedSeason','version'])
370:         && value.version is string
371:         && value.version.size() <= 24
372:         && value.version.matches('^rr[0-9]{1,3}[.][0-9]{1,4}[.][0-9a-f]{8}$')
373:         && (
374:           (value.fired == true
375:             && ssjrTransferValidSigningName(value.hitName)
376:             && value.hitSlot is int && value.hitSlot >= 0 && value.hitSlot <= 14
377:             && (value.hitNumber == null || (value.hitNumber is int && value.hitNumber >= 0 && value.hitNumber <= 99))
378:             && (value.hitSignedSeason == null || (value.hitSignedSeason is int && value.hitSignedSeason >= 1 && value.hitSignedSeason <= 10)))
379:           || (value.fired == false && value.hitName == null && value.hitNumber == null && value.hitSlot == null && value.hitSignedSeason == null)
380:         );
381:     }
382:     function ssjrTransferSpinCreate(rivalryId, transferId) {
383:       let after = request.resource.data;
384:       return after.phase == 'NOT_STARTED'
385:         // r89 Sacked: no Transfer War after a season in which either manager was sacked. Checked here, on the first mark of
386:         // the next season (one lookup, seasons 2 to 10), because START from the marks has no expression headroom left
387:         // (measured on the emulator: one more term there hits the 1,000-expression limit). The second mark is an update
388:         // of this document and START needs both, so a refused first mark keeps the window shut. Early in the check, so the
389:         // refusal is an ordinary denial.
390:         && after.seasonNumber is int
391:         // A missing previous commit keeps the older behaviour (no sacking can exist without one); the existence check and
392:         // the read of the same document are one lookup.
393:         && (after.seasonNumber == 1
394:           || !exists(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.seasonNumber - 1)))
395:           || ssjrTransferPreviousSeasonOpen(get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.seasonNumber - 1))).data))
396:         && ssjrTransferSpinShape(after, rivalryId, transferId)
397:         && ssjrEntitled(rivalryId)
398:         && after.spins.keys().hasOnly([ssjrActorRole(rivalryId)])
399:         && after.spins[ssjrActorRole(rivalryId)] != false;
400:     }
401:     function ssjrTransferPreviousSeasonOpen(commit) {
402:       return commit.results.playerOne.get('sacked', false) == false
403:         && commit.results.playerTwo.get('sacked', false) == false;
404:     }
405:     function ssjrTransferSpinUpdate(rivalryId, transferId) {
406:       let before = resource.data;
407:       let after = request.resource.data;
408:       return before.phase == 'NOT_STARTED'
409:         && after.phase == 'NOT_STARTED'
410:         && ssjrTransferSpinShape(after, rivalryId, transferId)
411:         && after.seasonNumber == before.seasonNumber
412:         && ssjrEntitled(rivalryId)
413:         && !(ssjrActorRole(rivalryId) in before.spins)
414:         && after.spins.diff(before.spins).affectedKeys().hasOnly([ssjrActorRole(rivalryId)])
415:         && after.spins[ssjrActorRole(rivalryId)] != false;
416:     }
417:     function ssjrTransferStartAfterSpins(rivalryId, transferId) {
418:       let before = resource.data;
419:       return before.phase == 'NOT_STARTED'
420:         && before.spins.get('playerOne', false) != false
421:         && before.spins.get('playerTwo', false) != false
422:         && ssjrTransferValidCreate(rivalryId, transferId);
423:     }
424:     // F2-02 (Fable job 2): START replaces the mark document with the ledger, so it also writes one durable record of both marks:
425:     // transferChallenges/season_N/roulette/spins, an exact copy of the stored spins (both present, so final: each entry is written
426:     // once). Created once, never updated, listed or deleted; members read it to replay earlier seasons' saved shots. One lookup
427:     // more than START itself (the mark document as it stands before this request).
428:     function ssjrTransferRouletteRecordCreate(rivalryId, transferId, docId) {
429:       let after = request.resource.data;
430:       let marks = get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
431:       return docId == 'spins'
432:         && after.keys().hasAll(['schemaVersion','objectType','rivalryId','seasonNumber','spins'])
433:         && after.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','spins'])
434:         && after.schemaVersion == 1
435:         && after.objectType == 'sharedTransferRouletteSpins'
436:         && after.rivalryId == rivalryId
437:         && ssjrTransferSeasonMatches(transferId, after.seasonNumber)
438:         && ssjrEntitled(rivalryId)
439:         && marks.phase == 'NOT_STARTED'
440:         && marks.spins.get('playerOne', false) != false
441:         && marks.spins.get('playerTwo', false) != false
442:         && after.spins == marks.spins;
443:     }
```

(End of packet G8. Answer with the report only.)

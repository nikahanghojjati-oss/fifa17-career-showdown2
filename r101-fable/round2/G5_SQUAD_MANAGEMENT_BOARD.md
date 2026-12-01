# Fable 5.2 bounded hunt G5: Squad Management board engine: 11 + 4, drops, roulette removals, Special Player never on the board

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit c22611de60a00590d124efb8853a5793b1684a6f (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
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
Each manager's squad board (11 starters + 4 bench, from his own club's pool only) is built by the engine js/squadSheet.js and locked twice a season by js/squadSheetStep.js: "pre" (after Chamber Men, the board RRR shoots at) and "post" (after the Transfer War, with kept signings). One create-only document per manager per stage (`squadSheets/{sheetId}`); a phone without the documents replays the history (`sqsHistory`, `replay`, `fromDoc`).
- A player shot in this season's RRR leaves this season's boards and can never be signed again; the Special Player is never on any board; dropping to 14 by season 10 is fine when a club runs out.
- r101 (#1692 H2-01): a failed read of the shot season's locked "pre" board is TRY AGAIN (READ), never "no document".
- W8 (#1588): the rival-lock listener (`sqsWatch`) is bridged with server reads while it serves cached copies.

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (c22611de).
- Then one block per finding: ID (G5-01, G5-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **The board is legal.** Can any normal season produce a board with fewer than 11 starters while players remain, more than 15, a duplicate player, a player from another club, the Special Player, or a player shot this season (`launch`, `refillXi`, `advance`, `join`, `leave`, `enforceBest`, `validate`)? Consider namesakes (same name, different SoFIFA id) and a club running out.
2. **Both phones build the same board.** Does the same history give the same board on both phones and on a fresh phone (`replay`, `fromDoc`, `boardFromDoc`, `sqsHistory`, `sqsBuild`)? Can a sort, a Set order or a missing field make a replay differ from the locked document, so the next season starts from another board?
3. **Locks once, never stuck.** Can a "pre" or "post" lock be written twice, never be written, or be written from the wrong season? Can `sqsRunNow` / `sqsScreen` loop on TRY AGAIN, or leave a manager on "Squad locked" for good after the rival locked (`sqsWatch` bridge)?
4. **Signings and shots join right.** Do kept signings join in the right place and window, and does a shot player leave this season's boards only (`shotIdOf`, `shotBar`, `excludeSpecial`, `addBar`)? Can a shot from an earlier season still block a player in a later season or the reverse?
5. **Rules.** Does `ssjrSquadSheetCreateValid` ever refuse a normal lock (14 players, 15 players, season 10), or accept a second?

## Known (do not report)
- Squads may shrink to 14 by season 10 when a club runs out, by design.
- H2-01 FIXED #1692 (failed pre read is READ); FC2-01: sqsGet never throws (all fallible work inside its try), NOT A BUG.
- FR6-05: the same man twice in one window keeps one entry (R94-04); a man signed again while at the club keeps his first window (SQ-2-03, by design).
- Special Player namesakes are barred by name in the engine (`excludeSpecial`), matching the Transfer War RULE (#1689), by design.
- Layout, formation pictures and drag-and-drop looks are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/squadSheet.js (1114 lines in total)
### lines 299-387
```javascript
299:   function specialsOf(special){
300:     const out=[];
301:     for(const role of ["playerOne","playerTwo"]){
302:       const p=special&&special[role];
303:       if(!(p&&typeof p.name==="string"&&p.name.trim()&&validOverall(p.overall)))continue;
304:       const number=Number.isInteger(p.number)?p.number:null,names=[p.name.trim()];
305:       if(typeof p.sourceName==="string"&&p.sourceName.trim())names.push(p.sourceName.trim());
306:       for(const name of names)out.push({name,number});
307:     }
308:     return out;
309:   }
310:   // A Special Player is never anywhere in either squad (#1173, red team R87-C-01): his own club row (every row with his
311:   // name when the draw has no shirt number) and any signing with his name.
312:   function excludeSpecial(sheet,sp,pool){
313:     const k=sqKey(sp.name),ids=new Set(sheet.excluded);
314:     ids.add(`s|${k}`);sheet.barred[`s|${k}`]="special";
315:     for(const p of pool)if(!isSigning(p)&&sqKey(p.name)===k&&(sp.number===null||p.number===sp.number))ids.add(p.id);
316:     sheet.excluded=[...ids].sort();
317:   }
318: 
319:   // The season 1 "pre" sheet: the club's launch XI in its default formation, the original 4 subs, every other club player
320:   // in the reserves. Returns null for an unknown club.
321:   function launch(club,options){
322:     const d=data();
323:     if(!d||!Object.prototype.hasOwnProperty.call(d.squads.squads,club)||!Object.prototype.hasOwnProperty.call(d.players.clubs,club))return null;
324:     const squad=d.squads.squads[club],source=d.players.clubs[club];
325:     const slots=formationSlots(source.formation);
326:     if(!slots)return null;
327:     const pool=source.players.map(row=>person(row[0],row[4],row[1],row[2],null));
328:     const byIdent=(name,number)=>pool.find(p=>p.name===name&&p.number===number)||null;
329:     const sheet={v:VERSION,club,season:1,stage:"pre",formation:source.formation,slots,xi:new Array(XI_SIZE).fill(null),bench:new Array(BENCH_SIZE).fill(null),reserves:[],out:[],ratings:{},excluded:[],launchPos:{},stopgaps:[],notes:[],barred:{},alts:{},guessed:[]};
330:     const used=new Set();
331:     // Seat each launch starter in a slot of the same name (the club's slot list is the formation's, in another order).
332:     const free=slots.map((pos,i)=>({pos,i}));
333:     for(const [pos,name,number] of squad.xi){
334:       const p=byIdent(name,number);if(!p)return null;
335:       const s=free.findIndex(f=>f.pos===pos);if(s<0)return null;
336:       sheet.xi[free[s].i]=p;sheet.launchPos[p.id]=pos;used.add(p.id);free.splice(s,1);
337:     }
338:     // The original 4 subs, then the club's next 3 (the build script's hidden reserves: next highest overall, lower shirt).
339:     [...squad.subs,...squad.reserves].slice(0,BENCH_SIZE).forEach(([,name,number],i)=>{const p=byIdent(name,number);if(p){sheet.bench[i]=p;used.add(p.id);}});
340:     sheet.reserves=pool.filter(p=>!used.has(p.id));
341:     sortReserves(sheet);
342:     for(const sp of specialsOf(options&&options.special))excludeSpecial(sheet,sp,pool);
343:     const ex=excludedSet(sheet);
344:     sheet.reserves=sheet.reserves.filter(p=>!ex.has(p.id));
345:     for(let i=0;i<XI_SIZE;i+=1)if(sheet.xi[i]&&ex.has(sheet.xi[i].id)){const gone=sheet.xi[i];sheet.xi[i]=null;refillXi(sheet,i,[],gone);}
346:     for(let i=0;i<BENCH_SIZE;i+=1)if(sheet.bench[i]&&ex.has(sheet.bench[i].id)){const gone=sheet.bench[i];sheet.bench[i]=null;refillBench(sheet,i,gone);}
347:     for(let i=0;i<BENCH_SIZE;i+=1)if(!sheet.bench[i])refillBench(sheet,i,null);
348:     settleBench(sheet);
349:     return sheet;
350:   }
351: 
352:   // ---------- refills (within the line) ----------
353:   // An empty XI slot: a kept signing of this window who can play it first (today's first refusal), else the best bench or
354:   // reserve player who can play it (best overall; a bench player on equal overall), whose bench seat is then refilled
355:   // from his line. Only when nobody at the club can play the slot does a stopgap stand in: an outfielder for an
356:   // outfielder, a keeper for a keeper, and across that line only when the club has no one else.
357:   function refillXi(sheet,i,kept,gone){
358:     const slot=sheet.slots[i];
359:     const fresh=kept.filter(p=>!findPlayer(sheet,p.id)||findPlayer(sheet,p.id).zone==="res").filter(p=>allowed(sheet,p,slot)).sort(order);
360:     if(fresh.length){const p=fresh[0];takeReserve(sheet,p.id);sheet.xi[i]=p;setStopgap(sheet,i,false);return;}
361:     const cands=[];
362:     sheet.bench.forEach((p,b)=>{if(p&&allowed(sheet,p,slot))cands.push({p,b});});
363:     sheet.reserves.forEach(p=>{if(allowed(sheet,p,slot))cands.push({p,b:-1});});
364:     cands.sort((x,y)=>y.p.rating-x.p.rating||(x.b>=0?0:1)-(y.b>=0?0:1)||slotFit(sheet,y.p,slot)-slotFit(sheet,x.p,slot)||order(x.p,y.p));
365:     if(cands.length){
366:       const {p,b}=cands[0];
367:       if(b>=0){sheet.bench[b]=null;sheet.xi[i]=p;refillBench(sheet,b,p);}
368:       else{takeReserve(sheet,p.id);sheet.xi[i]=p;}
369:       setStopgap(sheet,i,false);return;
370:     }
371:     // Stopgap: nobody at the club can play this slot.
372:     const keeper=lineOf(slot)==="GK";
373:     const kind=p=>p.positions.length>0&&(p.positions[0]==="GK")===keeper;
374:     const pick=pred=>{
375:       const list=[];
376:       sheet.bench.forEach((p,b)=>{if(p&&pred(p))list.push({p,b});});
377:       sheet.reserves.forEach(p=>{if(pred(p))list.push({p,b:-1});});
378:       list.sort((x,y)=>y.p.rating-x.p.rating||(x.b>=0?0:1)-(y.b>=0?0:1)||order(x.p,y.p));
379:       return list[0]||null;
380:     };
381:     const c=pick(kind)||pick(p=>p.positions.length>0);
382:     if(!c){sheet.xi[i]=null;setStopgap(sheet,i,false);return;}
383:     if(c.b>=0){sheet.bench[c.b]=null;sheet.xi[i]=c.p;refillBench(sheet,c.b,c.p);}
384:     else{takeReserve(sheet,c.p.id);sheet.xi[i]=c.p;}
385:     setStopgap(sheet,i,true);
386:     void gone;
387:   }
```
### lines 397-426
```javascript
397:   // A player who has to leave the XI: an empty bench seat first, else in place of the weakest sub when he is better, else
398:   // the reserves. Then the bench settles.
399:   function benchOrReserve(sheet,player){
400:     const empty=sheet.bench.findIndex(p=>!p);
401:     if(empty>=0){sheet.bench[empty]=player;settleBench(sheet);return "bench";}
402:     let w=-1;
403:     for(let b=0;b<BENCH_SIZE;b+=1){const p=sheet.bench[b];if(p&&(w<0||order(sheet.bench[w],p)<0))w=b;}
404:     if(w>=0&&player.rating>sheet.bench[w].rating){sheet.reserves.push(sheet.bench[w]);sheet.bench[w]=player;sortReserves(sheet);settleBench(sheet);return "bench";}
405:     sheet.reserves.push(player);sortReserves(sheet);return "reserves";
406:   }
407:   // After any automatic change the 4 subs on the Roulette board are the best 4 of the 7 (as at launch: the original 4 subs
408:   // are the 4 best non-starters). Each group keeps its own seat order; empty seats go last. Manual moves never run this.
409:   function settleBench(sheet){
410:     const seated=sheet.bench.map((p,i)=>({p,i})).filter(x=>x.p);
411:     const top=new Set(seated.slice().sort((x,y)=>y.p.rating-x.p.rating||x.i-y.i).slice(0,FEATURED).map(x=>x.i));
412:     const next=[...seated.filter(x=>top.has(x.i)),...seated.filter(x=>!top.has(x.i))].map(x=>x.p);
413:     while(next.length<BENCH_SIZE)next.push(null);
414:     sheet.bench=next;
415:   }
416:   // Sol SQ-2-01, kept: a stopgap hands his slot back the moment someone of the line is available again.
417:   function repairStopgaps(sheet,kept){
418:     for(const i of sheet.stopgaps.slice()){
419:       const slot=sheet.slots[i],cur=sheet.xi[i];
420:       const free=[...sheet.bench.filter(Boolean),...sheet.reserves].some(p=>allowed(sheet,p,slot));
421:       if(!free)continue;
422:       sheet.xi[i]=null;setStopgap(sheet,i,false);
423:       refillXi(sheet,i,kept||[],cur);
424:       if(cur)benchOrReserve(sheet,cur);
425:     }
426:   }
```
### lines 463-486
```javascript
463:   // Puts every better player where the rule says. Each step raises the squad's total, so it always ends.
464:   function enforceBest(sheet){
465:     const moved=[];
466:     for(let guard=0;guard<200;guard+=1){
467:       const issue=hidingIssue(sheet);
468:       if(!issue){
469:         // A starter who dropped out may be able to play a slot a stopgap is holding: he takes it, and the check runs again.
470:         const spare=[...sheet.bench.filter(Boolean),...sheet.reserves];
471:         if(sheet.stopgaps.some(i=>spare.some(p=>allowed(sheet,p,sheet.slots[i])))){repairStopgaps(sheet,[]);continue;}
472:         break;
473:       }
474:       const {q,from}=issue;
475:       const target=issue.kind==="xi"?{zone:"xi",index:issue.index}:{zone:"bench",index:issue.index};
476:       const p=at(sheet,target);
477:       if(from.zone==="res"){takeReserve(sheet,q.id);if(p){sheet.reserves.push(p);sortReserves(sheet);}}
478:       else sheet.bench[from.index]=p||null;
479:       put(sheet,target,q);
480:       if(target.zone==="xi")setStopgap(sheet,target.index,false);
481:       moved.push({name:q.name,over:p?p.name:null});
482:     }
483:     for(let b=0;b<BENCH_SIZE;b+=1)if(!sheet.bench[b]&&sheet.reserves.length)refillBench(sheet,b,null);
484:     if(moved.length)sheet.notes=[...(sheet.notes||[]),...moved.map(m=>({name:m.name,reason:"promoted",over:m.over}))];
485:     return moved;
486:   }
```
### lines 500-677
```javascript
500:   // found as before. Among namesakes signed in the same window (the hit names him by name and window only): the one the saved
501:   // board names (shot.pid, read from that season's locked "pre" document by the step: 0 = the name's first man), else the
502:   // one standing at the hit slot of this sheet, else the name's first man, else the best of them.
503:   // (Codex on #1494: a man bought back after a sale was signed in that window on the locked board, while the automatic chain,
504:   // which never replays the sale, holds him under his first window with a repeat entry (alts) in it. So: the men signed in
505:   // that window; when none is here, the men with a repeat entry in it; when none either, the men of the name.)
506:   function shotIdOf(sheet,shot,raw){
507:     if(!isSigning(shot))return shot.id;
508:     const k=sqKey(shot.name),men=everyone(sheet).filter(p=>isSigning(p)&&sqKey(p.name)===k),w=shot.signedSeason;
509:     const own=men.filter(p=>p.signedSeason===w),again=men.filter(windowOf(sheet,w));
510:     const cands=own.length?own:again.length?again:men;
511:     // (the board's pick names the man whatever window this chain holds him under: a sale it never replays)
512:     const pid=raw&&Number.isInteger(raw.pid)&&raw.pid>=0?raw.pid:null;
513:     const named=pid===null?null:men.find(p=>(twinOf(p)??0)===pid)||null;
514:     if(named)return named.id;
515:     if(cands.length<2)return cands.length?cands[0].id:shot.id;
516:     const slot=raw&&Number.isInteger(raw.slot)?raw.slot:-1;
517:     const there=slot>=0&&slot<XI_SIZE?sheet.xi[slot]:slot>=XI_SIZE&&slot<XI_SIZE+FEATURED?sheet.bench[slot-XI_SIZE]:null;
518:     if(there&&cands.includes(there))return there.id;
519:     return (cands.find(p=>p.id===shot.id)||cands.slice().sort(order)[0]).id;
520:   }
521:   // Was this signing signed in window w: his own window, or a repeat entry of his in it (alts)?
522:   const windowOf=(sheet,w)=>p=>p.signedSeason===w||(altsOf(sheet)[p.id]||[]).some(a=>a.season===w);
523:   // Moves a locked sheet to the next screen's starting proposal.
524:   // - locked "pre" (season N) -> "post" (season N): events.shot = the player the RRR hit ({name, number, signedSeason}) or
525:   //   null; events.released = names (or {name, playerId}) of this window's signings the rival guessed (never join);
526:   //   events.kept = this window's kept signings [{name, overall, position, playerId?}] (Transfer War verdict rows, release
527:   //   false); events.signed = every one of those rows [{name, playerId?}] (R92-01; events.kept when absent).
528:   // - locked "post" (season N) -> "pre" (season N+1): nothing happens by itself; the manager reports departures there.
529:   function advance(locked,events){
530:     if(!locked||!STAGES.includes(locked.stage))return null;
531:     const sheet=clone(locked);sheet.notes=[];
532:     if(sheet.stage==="post"){
533:       if(sheet.season>=MAX_SEASONS)return null;
534:       sheet.season+=1;sheet.stage="pre";
535:       // Loans end: every player loaned out in an earlier season is back at the club, in the reserves.
536:       const ex=new Set(sheet.excluded);
537:       for(const o of sheet.out){
538:         if(o.reason!=="loaned"||o.returned||o.season>=sheet.season||!o.player)continue;
539:         if(sheet.out.some(x=>x.id===o.id&&x!==o&&x.reason!=="loaned"&&!x.returned))continue;// (a departure he was bought back after is over)
540:         if((sheet.guessed||[]).includes(o.id))continue;// entered again and guessed while away on loan: released (SQ-2-02)
541:         o.returned=sheet.season;
542:         if(findPlayer(sheet,o.id))continue;
543:         ex.delete(o.id);sheet.reserves.push(o.player);sheet.notes.push({name:o.name,reason:"loan-back"});
544:       }
545:       sheet.excluded=[...ex].sort();sortReserves(sheet);
546:       // A club that ran out of men left a seat empty: a man back from loan fills it.
547:       for(let i=0;i<XI_SIZE;i+=1)if(!sheet.xi[i]&&sheet.reserves.length)refillXi(sheet,i,[],null);
548:       for(let b=0;b<BENCH_SIZE;b+=1)if(!sheet.bench[b]&&sheet.reserves.length)refillBench(sheet,b,null);
549:       repairStopgaps(sheet,[]);// a keeper back from loan takes his place from an outfielder standing in
550:       enforceBest(sheet);
551:       return sheet;
552:     }
553:     sheet.stage="post";
554:     const ev=events||{},ex=new Set(sheet.excluded),bar={...barredOf(sheet)},alts=JSON.parse(JSON.stringify(altsOf(sheet))),guessed=(sheet.guessed||[]).slice();
555:     const barIds=JSON.parse(JSON.stringify(objectOf(sheet.barIds))),signedIds=JSON.parse(JSON.stringify(objectOf(sheet.signedIds))),fresh={...objectOf(sheet.fresh)};
556:     const winIds=JSON.parse(JSON.stringify(objectOf(sheet.winIds)));
557:     // R94-04: the first kept row of each signing name decides who keeps the name's id (verdict rows only, never the moves).
558:     const firstIds={...objectOf(sheet.firstIds)},signedRows=Array.isArray(ev.signed)?ev.signed:Array.isArray(ev.kept)?ev.kept:[];
559:     for(const row of signedRows){
560:       if(!row||typeof row.name!=="string"||!row.name.trim())continue;
561:       const id=nameId(row.name.trim());if(!Object.prototype.hasOwnProperty.call(firstIds,id))firstIds[id]=pidOf(row.playerId)??0;
562:     }
563:     // The places this window empties: the shot man first, then a signing at the club the rival guessed. Each is refilled
564:     // within his line below, the shot seat as before.
565:     const vacancies=[];
566:     const vacate=(id,name,reason)=>{
567:       const ref=findPlayer(sheet,id);
568:       if(ref){vacancies.push({...ref,gone:at(sheet,ref)});put(sheet,ref,null);if(ref.zone==="xi")setStopgap(sheet,ref.index,false);}
569:       if(ref)sheet.notes.push({name,reason});
570:     };
571:     if(ev.shot&&typeof ev.shot.name==="string"&&ev.shot.name.trim()){
572:       const shot=person(ev.shot.name.trim(),ev.shot.number,1,[],ev.shot.signedSeason??null),shotId=shotIdOf(sheet,shot,ev.shot);
573:       // Only the man the roulette hit is out. A shot man is never bought back: no signing with his name joins later (the
574:       // Transfer War LOCK refuses it by name too). A signing at the club with a shot club player's name is another man
575:       // (SQ-4-01) and stays (hunt C1a: Barcelona's L. Suárez shot while a signed L. Suárez is in the squad).
576:       // R92-01: a shot signing bars his own ids (every kept row of his name before this season); a shot club player, the whole name.
577:       // R96: only the shot man's id when the verdict rows of his window name one man (shotBar).
578:       const sid=`s|${sqKey(shot.name)}`;
579:       const sb=isSigning(shot)?shotBar(signedIds,winIds,sid,shot.signedSeason):{ids:[],whole:true};
580:       ex.add(shotId);addBar(bar,barIds,sid,"shot",sb.ids,sb.whole);
581:       vacate(shotId,shot.name,"shot");
582:     }
583:     // A guessed signing never joins and can't be signed again. When the guessed name is a signing already at the club (he
584:     // was entered again), he is the same signing and is released (Sol SQ-2-02, as the Transfer War and the r87 boards
585:     // treat it): he leaves and his place is refilled, so the sheet stays lockable (hunt C1b). A club player with that name
586:     // is another man and stays.
587:     // (a released entry is his name, or {name, playerId}: R92-01 bars that id only.)
588:     for(const raw of Array.isArray(ev.released)?ev.released:[]){
589:       const text=typeof raw==="string"?raw:raw&&typeof raw.name==="string"?raw.name:"";
590:       if(!text.trim())continue;
591:       const name=text.trim(),id=`s|${sqKey(name)}`,pid=raw&&typeof raw==="object"?pidOf(raw.playerId):null;
592:       addBar(bar,barIds,id,"guessed",pid===null?[]:[pid],pid===null);
593:       // R92-01 (Codex on #1448): a guess whose id was never on a kept row of this name is another man than any signing of
594:       // that name at the club: only his id is barred, the man at the club stays and a loan of his ends as usual. When the
595:       // id was kept before, or a kept row of the name had no id, the name decides (the same signing, as before). This reads
596:       // the verdict rows only (signedIds), never the manager's moves, so every phone and every reload decides the same.
597:       const keptIds=Array.isArray(signedIds[id])?signedIds[id]:[];
598:       if(pid!==null&&keptIds.length&&!keptIds.includes(0)&&!keptIds.includes(pid))continue;
599:       // R94-04: the man this row names: a later namesake by his own id, never the first man of the name.
600:       const who=signingId(firstIds,name,pid);
601:       if(!guessed.includes(who))guessed.push(who);
602:       ex.add(who);vacate(who,name,"guessed");
603:     }
604:     const kept=[];
605:     for(const row of Array.isArray(ev.kept)?ev.kept:[]){
606:       if(!row||typeof row.name!=="string"||!row.name.trim()||!validOverall(row.overall))continue;
607:       const positions=LINE_OF[row.position]?[row.position]:signingPositions(row.name.trim(),sheet.club);
608:       // R94-04: two men who share a name are two people (Astra: Tottenham's and Celtic's M. Dembélé, both KEEP). The same
609:       // man (same id) entered twice in one window is still one entry; signed again later, SQ-2-03 below.
610:       const pid=pidOf(row.playerId),id=signingId(firstIds,row.name.trim(),pid);
611:       const p=person(row.name.trim(),null,row.overall,positions,sheet.season,id===nameId(row.name.trim())?null:pid);
612:       const barred=barFor(bar,barIds,p,pid);
613:       if(barred){sheet.notes.push({name:p.name,reason:bar[barred]==="special"?"special":"excluded"});continue;}
614:       if(kept.some(k=>k.id===p.id))continue;
615:       // signed again while he is at the club: keeps his first window and place (SQ-2-03)
616:       if(findPlayer(sheet,p.id)){(alts[p.id]=alts[p.id]||[]).push({season:sheet.season,rating:p.rating,positions:p.positions.slice()});continue;}
617:       // Hunt C2: a signing who left the club (sold, contract, ...) and is signed again comes back, as a club player does
618:       // (BUY_BACK). Only a shot or guessed man never does (barred above).
619:       if(ex.has(p.id)){
620:         ex.delete(p.id);delete sheet.ratings[p.id];
621:         for(const o of sheet.out)if(o.id===p.id&&!o.returned)o.returned=sheet.season;
622:         // R92-01: past a bar of his name he is not the barred man (that one stays out by his id), so he comes in, and the
623:         // old man's guess no longer stops a loan of his name from ending. His window is kept (fresh), so a stored document's
624:         // earlier departures of his name are read as the old man's (fromDoc).
625:         if(bar[p.id]){const g=guessed.indexOf(p.id);if(g>=0)guessed.splice(g,1);fresh[p.id]=sheet.season;}
626:         else sheet.notes.push({name:p.name,reason:"bought-back"});
627:       }
628:       kept.push(p);
629:     }
630:     // R92-01: every kept row of this window, joined or not, by name (ev.signed lists them all; older callers pass ev.kept).
631:     for(const row of Array.isArray(ev.signed)?ev.signed:Array.isArray(ev.kept)?ev.kept:[]){
632:       if(!row||typeof row.name!=="string"||!row.name.trim())continue;
633:       const id=`s|${sqKey(row.name.trim())}`;signedIds[id]=idList([...(signedIds[id]||[]),pidOf(row.playerId)??0]);
634:       const w=winIds[id]=objectOf(winIds[id]);w[sheet.season]=idList([...(w[sheet.season]||[]),pidOf(row.playerId)??0]);// (R96: by window)
635:     }
636:     sheet.excluded=[...ex].sort();sheet.barred=sortedObject(bar);sheet.alts=sortedObject(alts);sheet.guessed=guessed.sort();
637:     sheet.barIds=sortedObject(barIds);sheet.signedIds=sortedObject(signedIds);sheet.fresh=sortedObject(fresh);sheet.firstIds=sortedObject(firstIds);
638:     sheet.winIds=sortedObject(winIds);
639:     kept.sort(order);
640:     // The shot player's seat (and a released signing's): a kept signing of his line first, then the normal refill.
641:     for(const v of vacancies)if(v.zone==="xi"&&!sheet.xi[v.index])refillXi(sheet,v.index,kept,v.gone);
642:     for(const p of kept){
643:       if(findPlayer(sheet,p.id))continue;
644:       if(p.positions.length===0){const v=vacancies.find(x=>x.zone==="bench"&&!sheet.bench[x.index]);if(v){sheet.bench[v.index]=p;}else{sheet.reserves.push(p);sortReserves(sheet);}sheet.notes.push({name:p.name,reason:"no-position"});continue;}
645:       join(sheet,p);
646:     }
647:     // A slot nobody could fill before the signings arrived (a club down to its last men): filled now, a stand-in if need be.
648:     for(let i=0;i<XI_SIZE;i+=1)if(!sheet.xi[i])refillXi(sheet,i,[],null);
649:     for(const v of vacancies)if(v.zone==="bench"&&!sheet.bench[v.index])refillBench(sheet,v.index,v.gone);
650:     for(let b=0;b<BENCH_SIZE;b+=1)if(!sheet.bench[b])refillBench(sheet,b,null);
651:     repairStopgaps(sheet,[]);
652:     settleBench(sheet);
653:     enforceBest(sheet);
654:     for(const p of kept){const r=findPlayer(sheet,p.id);if(r&&r.zone==="res")sheet.notes.push({name:p.name,reason:"reserve"});}
655:     return sheet;
656:   }
657:   // A kept signing starts in place of the weakest starter of a slot he can play when he is strictly better (a stopgap gives
658:   // way to him first); otherwise the bench rule.
659:   function join(sheet,p){
660:     let best=-1;
661:     for(let i=0;i<XI_SIZE;i+=1){
662:       const cur=sheet.xi[i],slot=sheet.slots[i];
663:       if(!allowed(sheet,p,slot))continue;
664:       if(!cur){best=i;break;}
665:       const gap=isStopgap(sheet,i);
666:       if(!gap&&!(p.rating>cur.rating))continue;
667:       if(best<0)best=i;
668:       else{
669:         const b=sheet.xi[best],bGap=isStopgap(sheet,best);
670:         if(gap&&!bGap)best=i;
671:         else if(gap===bGap&&(sqFit(p,slot)>sqFit(p,sheet.slots[best])||(sqFit(p,slot)===sqFit(p,sheet.slots[best])&&cur.rating<b.rating)))best=i;
672:       }
673:     }
674:     if(best<0){benchOrReserve(sheet,p);return;}
675:     const out=sheet.xi[best];sheet.xi[best]=p;setStopgap(sheet,best,false);
676:     if(out)benchOrReserve(sheet,out);
677:   }
```
### lines 775-792
```javascript
775:   function leave(sheet,id,reason){
776:     if(!sheet||sheet.season<2)return {ok:false,reason:"Players leave the club from season 2.",sheet};
777:     if(!LEAVE_REASONS.includes(reason))return {ok:false,reason:"Pick why he left.",sheet};
778:     const ref=findPlayer(sheet,id);
779:     if(!ref)return {ok:false,reason:"He is not at the club.",sheet};
780:     const next=clone(sheet),p=at(next,ref);
781:     put(next,ref,null);
782:     const ex=new Set(next.excluded);ex.add(p.id);if(!BUY_BACK&&!isSigning(p))ex.add(`s|${sqKey(p.name)}`);next.excluded=[...ex].sort();
783:     // A signing entered again while he was here (alts) is gone with him: the entry carries the latest of those windows, so a
784:     // stored document tells a buy-back (a window after it) from a repeat entry (C2).
785:     const lastWindow=isSigning(p)?Math.max(p.signedSeason,...(altsOf(next)[p.id]||[]).map(a=>a.season)):p.signedSeason;
786:     next.out.push({id:p.id,name:p.name,number:p.number,...(twinOf(p)?{pid:p.pid}:{}),signedSeason:lastWindow,reason,season:next.season,stage:next.stage,player:reason==="loaned"?clone(p):null});
787:     next.out=compactOut(next.out);
788:     if(ref.zone==="xi"){setStopgap(next,ref.index,false);refillXi(next,ref.index,[],p);}
789:     else if(ref.zone==="bench")refillBench(next,ref.index,p);
790:     next.notes=[];enforceBest(next);
791:     return {ok:true,sheet:next};
792:   }
```
### lines 903-928
```javascript
903:   // ---------- checks ----------
904:   // Structural rules every sheet must meet (also run on the rival's stored sheet before RRR uses it).
905:   function validate(sheet){
906:     const problems=[];
907:     if(!sheet||sheet.v!==VERSION)return {ok:false,problems:["Unknown squad version."]};
908:     const slots=formationSlots(sheet.formation);
909:     if(!slots||slots.join()!==sheet.slots.join())problems.push("Formation and slots do not match.");
910:     if(sheet.xi.length!==XI_SIZE||sheet.bench.length!==BENCH_SIZE)problems.push("Wrong squad size.");
911:     const all=everyone(sheet),ex=excludedSet(sheet),seen=new Set();
912:     // Each refusal names the man it means (hunt C1).
913:     const twice=all.find(p=>seen.has(p.id)||!seen.add(p.id));
914:     if(twice)problems.push(`${twice.name} is listed twice.`);
915:     const back=all.find(p=>ex.has(p.id));
916:     if(back)problems.push(`${back.name} has left the club, so he cannot be in the squad.`);
917:     const spare=[...sheet.bench.filter(Boolean),...sheet.reserves];
918:     sheet.xi.forEach((p,i)=>{
919:       const slot=sheet.slots[i];
920:       if(!p){if(spare.length)problems.push(`${slot} is empty.`);return;}
921:       if(allowed(sheet,p,slot))return;
922:       if(!sheet.stopgaps.includes(i)||spare.some(q=>allowed(sheet,q,slot)))problems.push(`${p.name} cannot play ${slot}.`);
923:     });
924:     if(sheet.bench.some(p=>!p)&&sheet.reserves.length)problems.push("A bench seat is empty.");
925:     const hidden=problems.length?null:hidingIssue(sheet);
926:     if(hidden)problems.push(hidingReason(hidden));
927:     return {ok:problems.length===0,problems};
928:   }
```
### lines 936-1045
```javascript
936:   // ---------- the stored document (rivalries/{rid}/squadSheets/season_N_stage_role, create-only) ----------
937:   // Flat lists only (a map of 15 hit the Rules expression ceiling in r87). Reserves are not stored: they are everyone else.
938:   function toDoc(sheet){
939:     const fifteen=[...sheet.xi,...sheet.bench];
940:     return {
941:       schemaVersion:VERSION,objectType:"sharedSquadSheet",seasonNumber:sheet.season,stage:sheet.stage,formation:sheet.formation,
942:       // (R94-04: a later namesake's number is his playerId; the Rules hold only the lists' lengths.)
943:       names:fifteen.map(p=>p?p.name:""),numbers:fifteen.map(p=>p?docNumber(p):-1),signed:fifteen.map(p=>p&&isSigning(p)?p.signedSeason:0),
944:       outNames:sheet.out.map(o=>o.name),outNumbers:sheet.out.map(o=>twinOf(o)!==null?pidCode(twinOf(o)):Number.isInteger(o.number)?o.number:-1),outSigned:sheet.out.map(o=>o.signedSeason||0),outReasons:sheet.out.map(o=>o.reason),outSeasons:sheet.out.map(o=>o.season),
945:       ovNames:Object.keys(sheet.ratings).map(id=>everyoneById(sheet,id).name),ovNumbers:Object.keys(sheet.ratings).map(id=>{const p=everyoneById(sheet,id);return twinOf(p)!==null?pidCode(twinOf(p)):Number.isInteger(p.number)?p.number:-1;}),ovSigned:Object.keys(sheet.ratings).map(id=>everyoneById(sheet,id).signedSeason||0),ovValues:Object.values(sheet.ratings),
946:       engine:`sq${VERSION}`
947:     };
948:   }
949:   function everyoneById(sheet,id){return everyone(sheet).find(p=>p.id===id)||sheet.out.find(o=>o.id===id)||{name:"",number:null,signedSeason:null};}
950:   // Rebuilds a locked sheet from its document and the proposal the same screen opened on (same season and stage), which
951:   // holds every person who could be in it. Returns null when the document names someone the proposal doesn't have.
952:   function fromDoc(doc,proposal,opts){
953:     if(!doc||doc.schemaVersion!==VERSION||!proposal||doc.seasonNumber!==proposal.season||doc.stage!==proposal.stage)return null;
954:     const slots=formationSlots(doc.formation);
955:     if(!slots||!Array.isArray(doc.names)||doc.names.length!==XI_SIZE+BENCH_SIZE)return null;
956:     const sheet=clone(proposal);
957:     const idFor=docId;
958:     // R94-04: a signing entry with no playerId (every document before R94-04) names the man of that name and window. When
959:     // the name's first man is of another window and a later namesake of this one is not named by his own id, it is him: an
960:     // earlier build held the two as one (bought back, or one entry for two KEEPs). Otherwise the name, exactly as before.
961:     // (Codex on #1494: departures too, and a man's windows count his repeat entries.)
962:     const byId=(names,numbers,signed)=>(names||[]).map((n,i)=>signed[i]>0&&docPid(numbers[i])!==null?idFor(n,numbers[i],signed[i]):null);
963:     const named=new Set([...byId(doc.names,doc.numbers,doc.signed),...byId(doc.ovNames,doc.ovNumbers,doc.ovSigned),...byId(doc.outNames,doc.outNumbers,doc.outSigned)].filter(Boolean));
964:     const inWindow=w=>windowOf(sheet,w);
965:     // (A man of the name's id who is away, shot or guessed here is that man: never another. The man of the name's id in that
966:     // window, by his own window or a repeat entry, is him; only otherwise a later namesake of that window not named by id.)
967:     const gone=new Set([...sheet.excluded,...sheet.out.map(o=>o.id)]);
968:     const pick=(list,name,number,signed)=>{
969:       const id=idFor(name,number,signed),exact=list.find(q=>q.id===id);
970:       if(!(signed>0)||docPid(number)!==null||(!exact&&gone.has(id))||(exact&&inWindow(signed)(exact)))return exact;
971:       const k=sqKey(name),others=list.filter(q=>isSigning(q)&&q.id!==id&&!named.has(q.id)&&sqKey(q.name)===k);
972:       return others.find(q=>q.signedSeason===signed)||others.find(inWindow(signed))||exact;
973:     };
974:     // (each overall by the man it was read as, so a buy-back below keeps it: Codex on #1494)
975:     const ovs={},raw={},ovOf=id=>ovs[id]??raw[id]??null;
976:     for(let i=0;i<(doc.ovNames||[]).length;i+=1){
977:       const p=pick(everyone(sheet),doc.ovNames[i],doc.ovNumbers[i],doc.ovSigned[i]);
978:       if(!validOverall(doc.ovValues[i]))continue;
979:       if(p){p.rating=doc.ovValues[i];sheet.ratings[p.id]=doc.ovValues[i];ovs[p.id]=doc.ovValues[i];}
980:       else raw[idFor(doc.ovNames[i],doc.ovNumbers[i],doc.ovSigned[i])]??=doc.ovValues[i];
981:     }
982:     // The departures list is cumulative, so the document alone says who is away: the proposal may be the screen's own (it
983:     // already holds the earlier departures) or the automatic chain from launch with no manager edits (the store rebuilds a
984:     // sheet from its one document that way, with no read of the earlier ones). A loan from an earlier season is over: he is
985:     // back at the club. A signing who left and was signed again in a later window (one the chain kept as a repeat entry,
986:     // after the window his departure names) is back as that signing (hunt C2). Anyone else listed is out for good.
987:     const outIds=(doc.outNames||[]).map((name,i)=>{const p=pick(everyone(sheet),name,doc.outNumbers[i],doc.outSigned[i]);return p?p.id:idFor(name,doc.outNumbers[i],doc.outSigned[i]);});
988:     const known=new Set(sheet.out.map(o=>o.id)),ex=new Set(sheet.excluded),alts=altsOf(sheet);
989:     for(let i=0;i<outIds.length;i+=1){
990:       const id=outIds[i],reason=doc.outReasons[i],season=doc.outSeasons[i];
991:       if(!LEAVE_REASONS.includes(reason)||!Number.isInteger(season)||season<2||season>doc.seasonNumber)return null;
992:       if(known.has(id))continue;
993:       known.add(id);
994:       const away=outIds.map((other,j)=>other===id?j:-1).filter(j=>j>=0);
995:       // His departures in order. Each one carries the latest window he had been signed (or entered again) in when he left,
996:       // so the first repeat entry of the automatic chain after it, and before his next departure, is him bought back.
997:       // Otherwise a loan from an earlier season is over and he is back as the same man; anything else keeps him away.
998:       let back=null,awayNow=false;const returned={};
999:       // R92-01: a departure from before the window a man came in past a bar of his name (fresh) is the old man's: over.
1000:       const since=objectOf(sheet.fresh)[id];
1001:       away.forEach((j,t)=>{
1002:         if(Number.isInteger(since)&&(doc.outSigned[j]>0?doc.outSigned[j]:0)<since){returned[j]=doc.outReasons[j]==="loaned"&&doc.outSeasons[j]<since?doc.outSeasons[j]+1:since;return;}
1003:         const w=doc.outSigned[j]>0?doc.outSigned[j]:0,next=away[t+1],until=next===undefined?Infinity:(doc.outSigned[next]>0?doc.outSigned[next]:0);
1004:         // (a loan ends before the next window, so only that season's window can buy him back from it)
1005:         const last=doc.outReasons[j]==="loaned"?Math.min(until,doc.outSeasons[j]):until;
1006:         // (a repeat entry is only kept when his name was not barred by then, so a later bar never undoes a buy-back)
1007:         const again=w>0?(alts[id]||[]).find(a=>a.season>w&&a.season<=last)||null:null;
1008:         if(again){back=again;returned[j]=again.season;awayNow=false;}
1009:         else if(doc.outReasons[j]==="loaned"&&doc.outSeasons[j]<doc.seasonNumber){returned[j]=doc.outSeasons[j]+1;awayNow=false;}
1010:         else awayNow=true;
1011:       });
1012:       if(back){
1013:         // R94-04: he keeps the id his departure was read as (an earlier build stored no playerId, -1, for a later namesake too).
1014:         const prev=everyone(sheet).find(q=>q.id===id),again=person(prev?prev.name:doc.outNames[i],null,ovOf(id)??back.rating,back.positions,back.season,prev?twinOf(prev):docPid(doc.outNumbers[i]));
1015:         const ref=prev?findPlayer(sheet,id):null;
1016:         if(ref)put(sheet,ref,again);else sheet.reserves.push(again);
1017:       }
1018:       for(const j of away){
1019:         const p=everyone(sheet).find(q=>q.id===id);
1020:         const signing=doc.outSigned[j]>0,pid=p?twinOf(p):signing?docPid(doc.outNumbers[j]):null;
1021:         sheet.out.push({id,name:p?p.name:doc.outNames[j],number:p?p.number:(!signing&&doc.outNumbers[j]>=0?doc.outNumbers[j]:null),...(pid?{pid}:{}),signedSeason:doc.outSigned[j]>0?doc.outSigned[j]:null,reason:doc.outReasons[j],season:doc.outSeasons[j],stage:doc.stage,player:doc.outReasons[j]==="loaned"&&p?clone(p):null,...(returned[j]?{returned:returned[j]}:{})});
1022:       }
1023:       if(awayNow)ex.add(id);
1024:     }
1025:     sheet.excluded=[...ex].sort();
1026:     const pool=everyone(sheet).filter(p=>!ex.has(p.id));
1027:     const take=(name,number,signed)=>{if(!name)return null;const p=pick(pool,name,number,signed);return p?pool.splice(pool.indexOf(p),1)[0]:undefined;};
1028:     const fifteen=doc.names.map((name,i)=>take(name,doc.numbers[i],doc.signed[i]));
1029:     // R94-04: a signing this chain knows under another of his name's ids (a document of an earlier build that held two men of
1030:     // one name as one, or a same-window namesake the roulette shot that the automatic chain could not tell apart) is the man of
1031:     // that name and window the document leaves over: never a refusal of a locked screen. Exact entries are taken first.
1032:     fifteen.forEach((p,i)=>{
1033:       if(p!==undefined||!(doc.signed[i]>0))return;
1034:       const k=sqKey(doc.names[i]),same=q=>isSigning(q)&&sqKey(q.name)===k;
1035:       const at=pool.findIndex(q=>same(q)&&q.signedSeason===doc.signed[i]);
1036:       if(at>=0)fifteen[i]=pool.splice(at,1)[0];
1037:     });
1038:     if(fifteen.includes(undefined))return null;
1039:     sheet.formation=doc.formation;sheet.slots=slots;sheet.xi=fifteen.slice(0,XI_SIZE);sheet.bench=fifteen.slice(XI_SIZE);
1040:     sheet.reserves=pool;sortReserves(sheet);
1041:     sheet.stopgaps=sheet.xi.map((p,i)=>p&&!allowed(sheet,p,slots[i])?i:-1).filter(i=>i>=0);
1042:     // opts.trust: a stored document is the manager's own lock, accepted by the Rules; it stands even if this build would
1043:     // judge it differently (the store and the Roulette board use it so). The screen's own check runs before LOCK.
1044:     return opts&&opts.trust||validate(sheet).ok?sheet:null;
1045:   }
```
### lines 1051-1094
```javascript
1051:   // - docs["k_pre"|"k_post"] = this manager's stored documents that this phone has (any subset: a missing one is the
1052:   //   proposal of that screen, as if he had locked it unchanged).
1053:   // Each stored document is rebuilt from itself and the automatic chain (launch + events, no manager edits), so two phones
1054:   // holding different subsets of the earlier documents get the same sheet from the latest one.
1055:   // Returns {proposal, sheet, auto} for the target screen (sheet: the locked one, or null when it has no document), or
1056:   // {error, season, stage} when an input is missing or a document names someone the club never had.
1057:   function replay(input){
1058:     const target=input||{},events=target.events||[],docs=target.docs||{};
1059:     if(!Number.isInteger(target.season)||target.season<1||target.season>MAX_SEASONS||!STAGES.includes(target.stage))return {error:"BAD_TARGET"};
1060:     let auto=launch(target.club,{special:target.special});
1061:     if(!auto)return {error:"NO_CLUB"};
1062:     let proposal=clone(auto);
1063:     for(let k=1;k<=target.season;k+=1){
1064:       for(const stage of STAGES){
1065:         if(stage==="post"){
1066:           const ev=events[k];if(!ev)return {error:"NO_EVENTS",season:k,stage};
1067:           const lockedPre=proposal;// the pre screen's locked sheet, carried over below
1068:           auto=advance(auto,ev);proposal=advance(lockedPre,ev);
1069:           if(!auto||!proposal)return {error:"NO_CHAIN",season:k,stage};
1070:         }
1071:         const doc=docs[`${k}_${stage}`],sheet=doc?fromDoc(doc,auto,{trust:true}):null;
1072:         if(doc&&!sheet)return {error:"BAD_DOC",season:k,stage};
1073:         if(k===target.season&&stage===target.stage)return {proposal,sheet,auto};
1074:         if(sheet)proposal=sheet;
1075:       }
1076:       if(k<target.season){auto=advance(auto);proposal=advance(proposal);if(!auto||!proposal)return {error:"NO_CHAIN",season:k+1,stage:"pre"};}
1077:     }
1078:     return {error:"BAD_TARGET"};
1079:   }
1080:   // The Russian Roulette rows straight from a stored "pre" document (the authority both phones read), for a document this build
1081:   // cannot rebuild in full: every named player stands where the document puts him, with what the club data knows of him.
1082:   function boardFromDoc(doc,auto){
1083:     if(!doc||doc.schemaVersion!==VERSION||!Array.isArray(doc.names)||doc.names.length!==XI_SIZE+BENCH_SIZE)return null;
1084:     const slots=formationSlots(doc.formation);if(!slots)return null;
1085:     const pool=auto?everyone(auto):[];
1086:     const rows=doc.names.slice(0,XI_SIZE+FEATURED).map((name,i)=>{
1087:       if(!name)return {slot:i,bench:i>=XI_SIZE,pos:i<XI_SIZE?slots[i]:"SUB",name:null,number:null,rating:0,positions:Object.freeze([]),special:false,signedSeason:null};
1088:       // (R94-04: a signing's number on the board is null; a later namesake's playerId only names him.)
1089:       const signedSeason=doc.signed[i]>0?doc.signed[i]:null,number=!signedSeason&&doc.numbers[i]>=0?doc.numbers[i]:null,id=docId(name,doc.numbers[i],doc.signed[i]);
1090:       const p=pool.find(q=>q.id===id),ov=(doc.ovNames||[]).findIndex((n,j)=>docId(n,doc.ovNumbers[j],doc.ovSigned[j])===id);
1091:       return {slot:i,bench:i>=XI_SIZE,pos:i<XI_SIZE?slots[i]:"SUB",name,number,rating:ov>=0&&validOverall(doc.ovValues[ov])?doc.ovValues[ov]:p?p.rating:0,positions:Object.freeze(p?p.positions.slice():[]),special:false,signedSeason};
1092:     });
1093:     return Object.freeze(rows.map(r=>Object.freeze(r)));
1094:   }
```

## FILE: js/squadSheetStep.js (547 lines in total)
### lines 97-129
```javascript
97:   // One manager's document for one screen: the kept copy, else one transaction read (the production SDK has no getDoc).
98:   // {ok:true, data|null} or {ok:false, error}. past: a screen before the one on now (an empty answer is kept, it can't change).
99:   async function sqsGet(io,ctx,role,season,stage,past){
100:     const key=sqsPointKey(ctx,role,season,stage),kept=sqsKept(key);
101:     if(kept)return {ok:true,data:kept};
102:     if(kept===0&&past)return {ok:true,data:null};
103:     try{
104:       const ref=sqsRef(io,season,stage,role);
105:       const raw=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
106:       if(!raw){if(past)sqsKeep(key,0);return {ok:true,data:null};}
107:       const data=sqsParse(raw,season,stage,role);
108:       if(!data)return {ok:false,error:{code:"SQUAD_BAD_DOCUMENT"}};
109:       sqsKeep(key,data);return {ok:true,data};
110:     }catch(error){return {ok:false,error};}
111:   }
112:   // LOCK: one create. A document already there (this manager locked on another device, or the answer to an earlier tap was
113:   // lost) is read back and used: the tap is idempotent and nothing is overwritten (the Rules refuse updates anyway).
114:   // open() (optional): false once the screen was ended while the read ran, and then nothing is set.
115:   async function sqsCreate(io,ctx,doc,open){
116:     const ref=sqsRef(io,ctx.season,ctx.stage,ctx.managerRole);
117:     const answer=await io.sdk.runTransaction(io.firestore,async tx=>{
118:       const snap=await tx.get(ref);
119:       if(typeof open==="function"&&!open())return {ended:true};
120:       if(snap.exists())return {existing:snap.data()};
121:       tx.set(ref,{...doc,lockedAt:io.sdk.serverTimestamp()});
122:       return {created:doc};
123:     });
124:     if(answer.ended)return {ok:false,code:"SQUAD_SCREEN_ENDED"};
125:     const data=answer.existing?sqsParse(answer.existing,ctx.season,ctx.stage,ctx.managerRole):answer.created;
126:     if(!data)return {ok:false,code:"SQUAD_BAD_DOCUMENT"};
127:     sqsKeep(sqsPointKey(ctx,ctx.managerRole,ctx.season,ctx.stage),data);
128:     return {ok:true,data,existing:Boolean(answer.existing)};
129:   }
```
### lines 137-175
```javascript
137:   // Waits for the rival's locked "pre" document: a listener (a timed read when none is available), stopped while the page is
138:   // hidden and as soon as the document is in. onDoc(data) once; onError(error) on a refused or failed read.
139:   async function sqsWatch(io,ctx,onDoc,onError){
140:     const role=sqsOther(ctx.managerRole),key=sqsPointKey(ctx,role,ctx.season,"pre"),kept=sqsKept(key);
141:     if(kept){onDoc(kept);return ()=>{};}
142:     let stopped=false,stop=()=>{};
143:     const take=raw=>{if(stopped||!raw)return;const data=sqsParse(raw,ctx.season,"pre",role);if(!data){onError({code:"SQUAD_BAD_DOCUMENT"});return;}sqsKeep(key,data);stopped=true;try{stop();}catch(_error){}onDoc(data);};
144:     const api=await sqsSnapshotApi(io);
145:     if(api){
146:       const ref=api===io.sdk?sqsRef(io,ctx.season,"pre",role):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,sqsDocId(ctx.season,"pre",role));
147:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (its copy only turns fromCache): B1's listener fault (#1579)
148:       // left Squad Management waiting on the rival's lock for good. While the copy is from cache the rival's document is read
149:       // (one billed read each): every 4 s for the first minute, then every 8 s; none while the page is hidden or the phone is
150:       // offline, and 30 s after a failed read. Worst case, a stream dead for 5 minutes on a visible page: 15 + 30 = 45 reads.
151:       let live=true,bridging=false,served=false;
152:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?POLL_MS:BRIDGE_FIRST_MS;
153:         try{while(!stopped&&!live){await sqsWait(next);if(stopped||live)break;
154:           if(doc0?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
155:           sqsServerNext(io,ctx.season,"pre",role);const read=await sqsGet(io,ctx,role,ctx.season,"pre",false);if(stopped||live)break;
156:           if(!read.ok){next=BRIDGE_FAILED_MS;continue;}if(read.data){take(read.data);break;}
157:           next=Date.now()-since<BRIDGE_FAST_FOR_MS?POLL_MS:BRIDGE_SLOW_MS;}}finally{bridging=false;}};
158:       const doc0=sqsDoc();
159:       stop=api.onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.exists())take(snap.data());},error=>{if(!stopped)onError(error);});
160:       return ()=>{stopped=true;try{stop();}catch(_error){}};
161:     }
162:     const doc=sqsDoc();
163:     void (async()=>{
164:       while(!stopped){
165:         if(!doc||doc.visibilityState!=="hidden"){
166:           const read=await sqsGet(io,ctx,role,ctx.season,"pre",false);
167:           if(stopped)return;
168:           if(!read.ok){onError(read.error);return;}
169:           if(read.data){take(read.data);return;}
170:         }
171:         await sqsWait(POLL_MS);
172:       }
173:     })();
174:     return ()=>{stopped=true;};
175:   }
```
### lines 195-262
```javascript
195:   // Every season's events this screen's chain passes through: seasons before this one, and this one for "post".
196:   // R94-04: the roulette hit names a signing by name and window only. When that manager may have kept two men of that name in
197:   // that window, the season's locked "pre" document (the board both phones spun on: kept here, else one read) says which one
198:   // stood at the hit slot, so every phone and every reload takes out the same man. Anything missing: the engine's own rule.
199:   async function sqsShotPids(ctx,io,results){
200:     const S=sqsEngine();if(!S||typeof S.namesakesIn!=="function")return;
201:     for(let k=1;k<results.length;k+=1)for(const role of ROLES){
202:       const result=results[k],hit=result&&result.hits&&result.hits[role];
203:       if(!hit||hit.fired!==true||typeof hit.hitName!=="string"||!isInt(hit.hitSlot)||!isInt(hit.hitSignedSeason)||hit.hitSignedSeason>k)continue;
204:       const win=results[hit.hitSignedSeason],rows=win&&win.verdicts&&win.verdicts[role];
205:       if(!S.namesakesIn(rows,hit.hitName))continue;
206:       // r101 hunt H2-01: a failed read is not a missing document. Without the board's pick a phone holding only a later
207:       // document rebuilds it with the other namesake gone, so a failed read fails the screen into TRY AGAIN, as every other
208:       // read on this path does. A document that is truly absent still leaves it to the engine's own rule.
209:       let data=sqsKept(sqsPointKey(ctx,role,k,"pre"))||null;
210:       if(!data&&io){const read=await sqsGet(io,ctx,role,k,"pre",true);if(!read.ok)return {ok:false,error:read.error};data=read.data;}
211:       const pid=data?S.docShotPid(data,hit):null;
212:       if(pid!==null)results[k]={...result,hits:{...result.hits,[role]:{...hit,pid}}};
213:     }
214:     return {ok:true};
215:   }
216:   async function sqsHistory(ctx,io){
217:     const last=ctx.stage==="post"?ctx.season:ctx.season-1,results=[null];
218:     for(let k=1;k<=last;k+=1){
219:       let result=null;try{result=await ctx.verdicts(k);}catch(_error){result=null;}
220:       if(!result||result.ok!==true||!result.verdicts)return {ok:false,season:k};
221:       // A season whose spin mark lost its outcome (the mark is there, the shot is not): the shot is replayed from that
222:       // season's two locked squads and its Chamber Men cylinders (ctx.replayHits, the roulette engine), never guessed.
223:       const missing=ROLES.filter(role=>!result.hits||!result.hits[role]);
224:       if(missing.length){
225:         let replayed=null;try{replayed=typeof ctx.replayHits==="function"?await ctx.replayHits(k):null;}catch(_error){replayed=null;}
226:         if(!replayed||missing.some(role=>!replayed[role]))return {ok:false,season:k,reason:"SHOT"};
227:         result={...result,hits:{...(result.hits||{}),...Object.fromEntries(missing.map(role=>[role,replayed[role]]))}};
228:       }
229:       results.push(result);
230:     }
231:     let picks={ok:true};try{picks=await sqsShotPids(ctx,io,results)||{ok:true};}catch(_error){}// (an engine fault never holds up a screen: the engine's own rule then)
232:     if(!picks.ok)return {ok:false,reason:"READ",error:picks.error};
233:     return {ok:true,results};
234:   }
235:   // The screens before (season, stage), latest first.
236:   function sqsEarlier(season,stage){
237:     const out=[];
238:     let k=season,s=stage;
239:     for(;;){
240:       if(s==="post")s="pre";else{k-=1;s="post";}
241:       if(k<1)return out;
242:       out.push([k,s]);
243:     }
244:   }
245:   // One manager's sheet for one screen: the latest of his stored documents at or before it (kept or read), then the replay.
246:   // {ok:true, proposal, sheet, auto} (sheet: the locked one, else null) or {ok:false, reason, season}.
247:   async function sqsBuild(ctx,io,role,history){
248:     const S=sqsEngine(),events=history.results.map(r=>r?sqsEvents(r,role):null);
249:     if(events.slice(1).some(e=>!e))return {ok:false,reason:"VERDICTS"};
250:     const docs={};
251:     const here=await sqsGet(io,ctx,role,ctx.season,ctx.stage,false);
252:     if(!here.ok)return {ok:false,reason:"READ",error:here.error};
253:     if(here.data)docs[`${ctx.season}_${ctx.stage}`]=here.data;
254:     else for(const [k,s] of sqsEarlier(ctx.season,ctx.stage)){
255:       const read=await sqsGet(io,ctx,role,k,s,true);
256:       if(!read.ok)return {ok:false,reason:"READ",error:read.error};
257:       if(read.data){docs[`${k}_${s}`]=read.data;break;}
258:     }
259:     const out=S.replay({club:ctx.clubs[role],special:ctx.special,season:ctx.season,stage:ctx.stage,events,docs});
260:     if(out.error)return {ok:false,reason:out.error,season:out.season};
261:     return {ok:true,proposal:out.proposal,sheet:out.sheet,doc:here.data||null,auto:out.auto};
262:   }
```
### lines 410-480
```javascript
410:   // This manager's own Roulette board from his locked document (the same rebuild the rival's phone makes of it).
411:   function sqsBuildLocked(ctx,history,data){
412:     const S=sqsEngine(),role=ctx.managerRole,events=history.results.map(r=>r?sqsEvents(r,role):null);
413:     const out=S.replay({club:ctx.clubs[role],special:ctx.special,season:ctx.season,stage:ctx.stage,events,docs:{[`${ctx.season}_${ctx.stage}`]:data}});
414:     if(out.sheet)return sqsBoardOf(out.sheet);
415:     const rows=S.boardFromDoc(data,out.auto||null);
416:     return rows?{formation:data.formation,board:rows.map(row=>({...row,positions:row.positions.slice()}))}:null;
417:   }
418: 
419:   // r91: the Transfer War's player list (js/playerSearch.js fetches and parses it at idle, the worker keeps it) starts loading
420:   // while the managers set their squads, so the name search is ready when the Transfer War opens. Nothing waits on it.
421:   function sqsWarmPlayerList(){try{if(typeof root.ensureTransferPlayerList==="function")root.ensureTransferPlayerList(null);}catch(error){}}
422:   async function sqsRunNow(ctx,io){
423:     if(!sqsApplies(ctx))return true;
424:     // Seen to the end on this phone (locked, and before the Roulette both locked): straight on. The Roulette still gets both
425:     // boards from the kept documents (boards()).
426:     if(sqsIsDone(ctx))return true;
427:     const gen=endGen,ended=()=>gen!==endGen;stageRivalry=String(ctx.rivalryId||"");
428:     for(;;){
429:       sqsLoadingOn();
430:       let answer;
431:       if(!await sqsEnsure())answer={retry:true,text:"The squad screen could not load. Check the connection and try again."};
432:       else if(ended())return false;
433:       else{
434:         const history=await sqsHistory(ctx,io);
435:         const built=ended()?null:history.ok?await sqsBuild(ctx,io,ctx.managerRole,history):{ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",season:history.season,error:history.error};
436:         if(ended())return false;
437:         if(!built.ok)answer={retry:true,text:sqsReadText(built),error:built.error};
438:         // After the Transfer War nobody waits for anyone: a squad already locked (on another device) is simply kept.
439:         else if(built.sheet&&ctx.stage==="post"){sqsMarkDone(ctx);return true;}
440:         else{if(ctx.stage==="pre")sqsWarmPlayerList();answer=await sqsScreen(ctx,io,history,built);}
441:       }
442:       if(answer==="end"||ended())return false;
443:       if(answer==="next"){sqsMarkDone(ctx);return true;}
444:       if(answer==="back"){wentHome=true;return false;}
445:       if(answer&&answer.reload)continue;
446:       const choice=await sqsAsk(ctx,answer||{text:"Something went wrong. Try again."});
447:       if(choice==="end"||ended())return false;
448:       if(choice==="back"){wentHome=true;return false;}
449:     }
450:   }
451:   // Resolves true when the next screen may open, false when the manager went back to Showdown Home (the caller then keeps the
452:   // next screen shut). Never rejects. The stage stays up until close(), so nothing flashes between it and the next screen.
453:   function sqsRun(ctx,io){
454:     if(running)return running;
455:     wentHome=false;
456:     running=sqsRunNow(ctx,io).catch(()=>false).then(go=>{
457:       if(!go){sqsClose();if(wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);}
458:       return go;
459:     }).finally(()=>{running=null;});
460:     return running;
461:   }
462:   // Both locked "pre" boards for this season's Roulette: {ok:true, sheets} from this phone's memory or kept documents, else
463:   // reads; {ok:false, reason} when either manager has not locked yet (the Roulette never spins on a guessed board).
464:   async function sqsBoards(ctx,io){
465:     const memo=boardsMemo.get(`${ctx.rivalryId}|${ctx.season}`);if(memo)return {ok:true,sheets:memo};
466:     if(!await sqsEnsure())return {ok:false,reason:"NOT_LOADED"};
467:     const pre={...ctx,stage:"pre"},history=await sqsHistory(pre,io);
468:     if(!history.ok)return {ok:false,reason:["SHOT","READ"].includes(history.reason)?history.reason:"VERDICTS",...(history.error?{error:history.error}:{})};
469:     const sheets={};
470:     for(const role of ROLES){
471:       const read=await sqsGet(io,pre,role,ctx.season,"pre",false);
472:       if(!read.ok)return {ok:false,reason:"READ",error:read.error};
473:       if(!read.data)return {ok:false,reason:"NOT_LOCKED",role};
474:       const board=role===ctx.managerRole?sqsBuildLocked(pre,history,read.data):sqsRivalBoard(pre,history,read.data);
475:       if(!board)return {ok:false,reason:"BAD_DOCUMENT",role};
476:       sheets[role]=board;
477:     }
478:     boardsMemo.set(`${ctx.rivalryId}|${ctx.season}`,sheets);
479:     return {ok:true,sheets};
480:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 384-418
```
384:     // r91 Squad Management (2.4.0, Nik 2026-11-11; js/squadSheet.js, js/squadSheetStep.js): twice a season each manager locks
385:     // his squad, "pre" after Chamber Men (its XI and subs 1-4 are his Russian Roulette board) and "post" after the Transfer
386:     // War. One create-only document per manager per screen, rivalries/{rid}/squadSheets/season_N_<stage>_<role>, written
387:     // only by that manager: his 18 (XI in slot order, then 7 subs) as flat lists, and his cumulative departures and reported
388:     // overalls (flat lists: a map hit the expression ceiling in r87). The squad rules (lines, flex, nobody better hidden) are
389:     // checked on both phones; the Rules hold the shape, the owner and the season. Lookups: the rivalry only.
390:     function ssjrSquadSheetCreateValid(rivalryId, sheetId) {
391:       let after = request.resource.data;
392:       return after.keys().size() == 21
393:         && after.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','stage','role','formation','names','numbers','signed','outNames','outNumbers','outSigned','outReasons','outSeasons','ovNames','ovNumbers','ovSigned','ovValues','engine','lockedAt'])
394:         && after.schemaVersion == 1
395:         && after.objectType == 'sharedSquadSheet'
396:         && after.rivalryId == rivalryId
397:         && after.seasonNumber is int && after.seasonNumber >= 1 && after.seasonNumber <= 10
398:         && after.stage in ['pre', 'post']
399:         && after.role in ['playerOne', 'playerTwo']
400:         && sheetId == 'season_' + string(after.seasonNumber) + '_' + after.stage + '_' + after.role
401:         && after.formation is string && after.formation.size() >= 3 && after.formation.size() <= 24
402:         && after.names is list && after.names.size() == 18
403:         && after.numbers is list && after.numbers.size() == 18
404:         && after.signed is list && after.signed.size() == 18
405:         && after.outNames is list && after.outNames.size() <= 100
406:         && after.outNumbers is list && after.outNumbers.size() == after.outNames.size()
407:         && after.outSigned is list && after.outSigned.size() == after.outNames.size()
408:         && after.outReasons is list && after.outReasons.size() == after.outNames.size()
409:         && after.outSeasons is list && after.outSeasons.size() == after.outNames.size()
410:         && after.ovNames is list && after.ovNames.size() <= 150
411:         && after.ovNumbers is list && after.ovNumbers.size() == after.ovNames.size()
412:         && after.ovSigned is list && after.ovSigned.size() == after.ovNames.size()
413:         && after.ovValues is list && after.ovValues.size() == after.ovNames.size()
414:         && after.engine is string && after.engine.size() <= 16
415:         && after.lockedAt == request.time
416:         && ssjrEntitled(rivalryId)
417:         && after.role == ssjrActorRole(rivalryId);
418:     }
```
### lines 446-450
```
446:       match /squadSheets/{sheetId} {
447:         allow get: if ssjrEntitled(rivalryId);
448:         allow list, update, delete: if false;
449:         allow create: if ssjrSquadSheetCreateValid(rivalryId, sheetId);
450:       }
```

(End of packet G5. Answer with the report only.)

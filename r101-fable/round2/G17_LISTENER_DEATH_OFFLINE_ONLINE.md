# Fable 5.2 bounded hunt G17: Silent listeners and offline-online: no screen waits for good on a dead stream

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
Every wait in the game rests on one shared helper in js/sparkPrivatePairing.js (the Firestore budget layer, `CareerModeFirestoreBudget`):
- **One wait listener** per page (`fsbWatchWaitPoint`, `fsbWaitDelivery`, `fsbWaitLive`, `fsbWaitFail`, `fsbReturnListen`): screens ask `watchesHealthy(path)` / `stats().watchHealthy` and stand their timed checks down while it is healthy. A cached (`fromCache`) copy marks it not live; a failed listener is rebuilt after 2 s, 8 s, 30 s, then every 60 s (W8).
- **Reads:** `readServerNext(path)` forces the next read of a path to the server; kept copies (`fsbRemember`, `fsbReusable`, `fsbImmutable`) are reused within limits; context listeners (`fsbWatchContext`) wake their owners.
- **The silent failure:** the SDK can serve cached copies and call no error callback while the stream is dead; the backstops are the #1596 / #1693 wait checks (15 s for 3 minutes, then 60 s).
- Step screens bridge their own round listeners with server reads every 2.5 s while they serve cache (`cmsWatch`, `igsWatch`); a copy with pending writes is not live.
- Reconnect (js/productionSharedJourneyReconnect.js): offline holds and the return (`pjrOfflineHold`, `pjrRefreshNow`).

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
- Then one block per finding: ID (G17-01, G17-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Healthy that isn't.** Can `fsbWaitLive` / `watchesHealthy` report healthy while the stream delivers nothing new (no cache flag, no error), so a screen whose only backstop is the stand-down waits for good? Name every screen in this packet that has no server-read backstop during such a wait.
2. **Offline and back.** Phone offline for 10 s, 2 minutes, 30 minutes, then back (with and without an `online` event, page visible or hidden): does every wait reattach and read at least once, or can the W8 back-off, a kept copy (`fsbReusable`, `fsbImmutable`) or `readServerNext` bookkeeping hold an old answer past a minute?
3. **Wrong path.** The one wait listener watches one path at a time: can a screen switch (Season Results to Commit, a new season, a new Showdown) leave it on the old path while the screen trusts it (`watching` vs the path the screen asks about), or wake the wrong owner?
4. **Bridges.** In `cmsWatch` / `igsWatch`: can a bridge read and a listener delivery arrive out of order and step the screen back, or the bridge stop while the listener still serves cache, or keep reading after the listener is healthy again (give reads per minute)?
5. **Read cost.** In normal play with healthy listeners, can any loop here read without end or faster than its design (2.5 s bridge, 15 s / 60 s checks)? Give billed reads per minute where you find one.

## Known (do not report)
- W8 rebuild back-off (2 s, 8 s, 30 s, then 60 s; a Rules refusal or the daily limit keeps 60 s) and Cut B (#1611) trusted listeners are by design.
- FX2-02: a server copy with pending writes is not live; the bridge runs until the write is answered (FIXED #1683).
- H1 lead: the Season Results silent-listener backstop is FIXED by #1693 (reads about 2.1 billed per check while waiting).
- FR1-01 FIXED #1672; FR3-03 FIXED #1678.
- FY3-01 (a fresh attach compares its first copy with the kept copy; with no kept copy the first copy does not wake) and FX4-03 Remote Joining (a wake during a busy check recovers at the 30 s backstop): P3, listed.
- PR #1694 (FC follow-up, not yet merged) fixes exactly these, so they are KNOWN: FC1-01 trophy retry delay rounding, FC2-02 stale "continued into" note opening an old season's review, FC3-01 browsing restarting the results wait's fast 15 s window, FC3-02 the old-page reload test sampled only every 15 s, FC3-03 Date.now() in the results/commit wait checks.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/sparkPrivatePairing.js (1821 lines in total)
### lines 1246-1269
```javascript
1246:   // Documents the Rules make immutable once settled are kept: a season's published results (revision 2) and each manager's
1247:   // published result (create-only), and a season commit once ACKNOWLEDGED (revision 3). None of them can be updated or
1248:   // deleted again, so the history of past seasons is read once per page instead of on every check.
1249:   function fsbImmutable(path,snapshot){
1250:     try{
1251:       if(!snapshot||typeof snapshot.exists!=="function"||!snapshot.exists())return false;
1252:       if(/^rivalries\/[^/]+\/seasonResults\/[^/]+\/roles\/[^/]+$/.test(path))return true;
1253:       const value=snapshot.data();
1254:       if(/^rivalries\/[^/]+\/seasonResults\/[^/]+$/.test(path))return Boolean(value&&value.revision===2);
1255:       if(/^rivalries\/[^/]+\/seasonCommits\/[^/]+$/.test(path))return Boolean(value&&value.phase==="ACKNOWLEDGED"&&value.revision===3);
1256:       // r84: a confirmed setup (revision 6 is the last) and a ready Career Start (revision 2 is the last) never change again.
1257:       if(/^rivalries\/[^/]+\/sharedSetup\/authoritative$/.test(path))return Boolean(value&&value.schemaVersion===1&&value.objectType==="sharedSetupLedger"&&value.revision===6&&value.phase==="SHOWDOWN_CONFIRMED");
1258:       if(/^rivalries\/[^/]+\/careerStart\/authoritative$/.test(path))return Boolean(value&&value.schemaVersion===1&&value.objectType==="sharedCareerStart"&&value.revision===2&&value.phase==="CAREER_START_READY");
1259:       // r86 red team #18: the league projection is create-only, and a COMPLETED season transfer has no further transition
1260:       // (every update needs WINDOW_OPEN, GUESS_ENTRY or SIGNING_ENTRY before it) and cannot be deleted.
1261:       if(/^rivalries\/[^/]+\/sharedSetup\/leagueProjection$/.test(path))return true;
1262:       if(/^rivalries\/[^/]+\/transferChallenges\/[^/]+$/.test(path))return Boolean(value&&value.phase==="COMPLETED");
1263:       // r100 read cut B (B4): a manager's private Transfer War document is created by LOCK MY GUESSES and updated once, by LOCK
1264:       // MY SIGNINGS (the Rules allow an update only while signings and signingLockedAt are still empty, and no delete); once
1265:       // it holds both, it never changes again, so its copy is kept like the COMPLETED season document above.
1266:       if(/^rivalries\/[^/]+\/transferChallenges\/[^/]+\/roles\/(playerOne|playerTwo)$/.test(path))return Boolean(value&&value.objectType==="sharedTransferChallengeRole"&&value.signingLockedAt!==null&&value.signingLockedAt!==undefined&&Array.isArray(value.signings));
1267:     }catch(_error){}
1268:     return false;
1269:   }
```
### lines 1293-1369
```javascript
1293:   // A document asked for again 2-6 s after the previous ask, twice in a row, belongs to a fast check (pairing, joining,
1294:   // history...): it reads fresh for the next 10 s even if that check never told the budget layer it is waiting.
1295:   function fsbNoteAsk(path,at){
1296:     const cadence=fsbCadence.get(path)||{last:0,run:0,fastUntil:0};
1297:     const gap=at-cadence.last;
1298:     if(gap>=FSB_COALESCE_MS){cadence.run=gap<=FSB_FAST_GAP_MS?cadence.run+1:0;cadence.last=at;}
1299:     if(cadence.run>=2)cadence.fastUntil=at+FSB_FAST_HOLD_MS;
1300:     fsbCadence.delete(path);fsbCadence.set(path,cadence);
1301:     if(fsbCadence.size>FSB_MAX_ENTRIES)fsbCadence.delete(fsbCadence.keys().next().value);
1302:     return cadence.fastUntil>at;
1303:   }
1304:   // Quiet reuse is for a settled pair only: a rivalry root that is still pending (or in any state other than active or
1305:   // closed) is read fresh, so a partner's pairing is seen as soon as the screen checks.
1306:   function fsbSettled(path,snapshot){
1307:     if(!/^rivalries\/[^/]+$/.test(path))return true;
1308:     try{const value=snapshot&&snapshot.exists()?snapshot.data():null;const state=value&&value.data&&value.data.connectionState;return state==="active"||state==="closed";}catch(_error){return false;}
1309:   }
1310:   function fsbReuseLimit(path,at,fast,snapshot){
1311:     const limit=fsbReuseLimitNormal(path,at,fast,snapshot);
1312:     return limit<FSB_BRAKE_REUSE_MS&&fsbBraking(at)?FSB_BRAKE_REUSE_MS:limit;
1313:   }
1314:   function fsbReuseLimitNormal(path,at,fast,snapshot){
1315:     if(fsbOwnAccountPath(path))return FSB_OWN_ACCOUNT_MS;
1316:     if(at-fsbInputAt<FSB_INPUT_FRESH_MS||at-fsbFreshAskAt<FSB_ASK_MS||(fsbFreshPaths.get(path)||0)>at||!fsbSettled(path,snapshot))return FSB_COALESCE_MS;
1317:     // A screen waiting on the partner reads its waited document fresh unless the healthy listener watches exactly it.
1318:     // r84: only that document. Every other document keeps the quiet reuse below; a fresh read that shows the waited
1319:     // document changed forgets them all (fsbRemember), as a listener delivery does. Before, a dead listener made every
1320:     // background check read fresh: ~60 reads/min per device for as long as the wait lasted.
1321:     const live=fsbWaitLive();
1322:     for(const [owner,ask] of fsbWaitAsks){
1323:       if(at-ask.at>=FSB_ASK_MS){fsbWaitAsks.delete(owner);continue;}
1324:       if(ask.path===path&&!(live&&fsbWait&&ask.path===fsbWait.path))return FSB_COALESCE_MS;
1325:     }
1326:     // r84: while a healthy listener watches the screen's document, a partner's move reaches this page through it and its
1327:     // delivery forgets every other copy (fsbRemember), so those copies are kept for 5 min instead of 1. Measured on the
1328:     // Transfer screen waiting on the partner, a 2 min reuse re-read the whole context every 2 min: ~40 billed reads/min.
1329:     if(live)return FSB_LIVE_QUIET_MS;
1330:     return fast?FSB_COALESCE_MS:FSB_QUIET_MS;
1331:   }
1332:   // Returns {snapshot,old} or null. old: the copy is older than the 2 s burst window (see fsbProbe's fresh re-run).
1333:   function fsbWaitAskedPath(path,at){for(const ask of fsbWaitAsks.values())if(ask.path===path&&at-ask.at<FSB_ASK_MS)return true;return false;}
1334:   function fsbReusable(path){
1335:     const at=fsbNow(),fast=path?fsbNoteAsk(path,at):false;
1336:     // r80: a listener known to be behind a server read this page already made (lagUntil) never answers: the newer
1337:     // server copy does (or the server). Otherwise a write's bounded stale retry re-read the older copy and failed again.
1338:     if(fsbWait&&path===fsbWait.path&&fsbWaitLive()&&!fsbWait.lagUntil){if(!fsbWaitHealthy())return null;fsbStats.listenerServed+=1;return {snapshot:fsbWait.snapshot,old:false};}
1339:     const watched=fsbCtxServe(path);if(watched){fsbStats.contextServed+=1;return {snapshot:watched,old:false};}
1340:     const entry=fsbEntries.get(path);
1341:     if(entry&&entry.immutable&&!entry.dirty){fsbStats.immutableReuses+=1;return {snapshot:entry.snapshot,old:false};}
1342:     if(!entry||entry.dirty||entry.forgotten)return null;
1343:     const age=at-entry.at;
1344:     // A hidden page renders nothing, so its background checks reuse what it already has; becoming visible forgets it all.
1345:     if(fsbHidden())return {snapshot:entry.snapshot,old:age>FSB_COALESCE_MS};
1346:     // Not for a rivalry that is still pending its pair or close, nor for a document a screen asked to read fresh.
1347:     const chained=fsbChainAt>0&&at-fsbChainAt<FSB_CHAIN_MS&&entry.at>=fsbChainAt&&!((fsbFreshPaths.get(path)||0)>at)&&fsbSettled(path,entry.snapshot);
1348:     if(!chained&&age>fsbReuseLimit(path,at,fast,entry.snapshot))return null;
1349:     const old=!chained&&age>FSB_COALESCE_MS&&!fsbOwnAccountPath(path);
1350:     if(old)fsbStats.quietReuses+=1;
1351:     return {snapshot:entry.snapshot,old};
1352:   }
1353:   function fsbRemember(db,ref,snapshot){
1354:     if(db!==fsbFirestore)return;
1355:     const path=fsbPathOf(ref);
1356:     if(!path)return;
1357:     fsbTap(path,snapshot);
1358:     const before=fsbEntries.get(path);
1359:     fsbEntries.delete(path);
1360:     const entry={snapshot,at:fsbNow(),dirty:false,immutable:fsbImmutable(path,snapshot)};
1361:     fsbEntries.set(path,entry);
1362:     if(before&&!fsbOwnAccountPath(path)&&fsbSerial(before.snapshot)!==fsbSerial(snapshot))fsbDenied.clear();
1363:     if(fsbWait&&path===fsbWait.path)fsbWaitServerRead(snapshot);
1364:     fsbCtxServerRead(path,snapshot);
1365:     // r84: a waited document read fresh (no healthy listener on it) that changed is the partner's move: forget the other
1366:     // copies and start the chain, exactly like fsbWaitDelivery, so no screen acts on a copy older than that move.
1367:     if(before&&!before.dirty&&!(fsbWait&&path===fsbWait.path&&fsbWaitLive())&&fsbWaitAskedPath(path,entry.at)&&fsbSerial(before.snapshot)!==fsbSerial(snapshot)){fsbForgetContext();entry.forgotten=false;fsbChainAt=entry.at;}
1368:     if(fsbEntries.size>FSB_MAX_ENTRIES)fsbEntries.delete(fsbEntries.keys().next().value);
1369:   }
```
### lines 1381-1465
```javascript
1381:   function fsbCtxDrop(path,failed){const watch=fsbCtxWatches.get(path);fsbCtxWatches.delete(path);if(watch&&typeof watch.unsubscribe==="function"){try{watch.unsubscribe();}catch(_error){}}if(watch&&watch.returning)fsbListened(path,null);if(failed){fsbStats.listenerFallbacks+=1;fsbCtxFailed.set(path,fsbNow()+FSB_CTX_RETRY_MS);}}
1382:   function fsbCtxDetach(){for(const path of [...fsbCtxWatches.keys()])fsbCtxDrop(path,false);}
1383:   function fsbCtxWanted(path){
1384:     const rivalryId=fsbCtxRivalry&&fsbCtxRivalry.rivalryId;
1385:     if(!rivalryId||typeof path!=="string")return false;
1386:     const parts=path.split("/");
1387:     return path===`rivalries/${rivalryId}`||(parts.length===4&&parts[0]==="rivalries"&&parts[1]===rivalryId&&parts[2]==="sessions"&&Boolean(parts[3]));
1388:   }
1389:   function fsbCtxServe(path){
1390:     const watch=fsbCtxWatches.get(path);
1391:     if(!watch||!watch.healthy||watch.dirty||!watch.snapshot)return null;
1392:     return fsbNow()-watch.confirmedAt<=FSB_CTX_CONFIRM_MS?watch.snapshot:null;
1393:   }
1394:   function fsbCtxServerRead(path,snapshot){
1395:     const watch=fsbCtxWatches.get(path);
1396:     if(watch){if(watch.healthy&&fsbSerial(snapshot)===watch.serial)watch.confirmedAt=fsbNow();else if(watch.healthy&&!watch.dirty)watch.healthy=false;return;}
1397:     // r86 red team #18: a document a screen's own authority listener already delivers (Season Commit's wait context) gets no
1398:     // second listener: that listener forgets the copies on any change. Before, each return paid for both listeners.
1399:     if(fsbExternal.has(path))return;
1400:     if(fsbCtxSessionPath(path)&&path!==fsbCtxCurrentSession())return;
1401:     fsbCtxAttach(path);
1402:   }
1403:   // The Session to watch is the one this page read most recently: an older Session still in the copies (a new Session was
1404:   // opened without a reload) is never re-attached, so the current Session listener is not dropped and re-made on each wake.
1405:   function fsbCtxSessionPath(path){return typeof path==="string"&&path.split("/").length===4;}
1406:   function fsbCtxCurrentSession(){
1407:     let best=null,at=-1;
1408:     for(const [path,entry] of fsbEntries)if(fsbCtxWanted(path)&&fsbCtxSessionPath(path)&&entry.at>at){best=path;at=entry.at;}
1409:     return best;
1410:   }
1411:   function fsbCtxDelivery(watch,snapshot){
1412:     if(fsbCtxWatches.get(watch.path)!==watch)return;
1413:     if(!snapshot||!snapshot.metadata||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){watch.healthy=false;return;}
1414:     fsbTap(watch.path,snapshot);
1415:     const serial=fsbSerial(snapshot),known=fsbEntries.get(watch.path);
1416:     const before=watch.serial!==null?watch.serial:(known?fsbSerial(known.snapshot):null);
1417:     watch.snapshot=snapshot;watch.serial=serial;watch.healthy=true;watch.dirty=false;watch.confirmedAt=fsbNow();
1418:     fsbStats.listenerDeliveries+=1;fsbCountRead(fsbMeterUnits(snapshot,true),true,fsbReadLookups(watch.path));watch.priced=true;
1419:     fsbEntries.delete(watch.path);fsbEntries.set(watch.path,{snapshot,at:fsbNow(),dirty:false,immutable:false});
1420:     if(watch.returning){watch.returning=false;const listen=fsbListens.get(watch.path);if(listen){fsbListens.delete(watch.path);fsbStats.listenerServed+=1;listen.resolve(snapshot);}}
1421:     if(before!==null&&before!==serial){fsbDenied.clear();fsbChainAt=fsbNow();const wake=fsbCtxRivalry&&fsbCtxRivalry.wake;if(typeof wake==="function"&&typeof root.setTimeout==="function")root.setTimeout(()=>{try{wake(watch.path);}catch(_error){}},0);}
1422:   }
1423:   function fsbCtxAttach(path){
1424:     // r86 red team #19: a document Season Commit's authority listeners watch (fsbReturnPaths) or deliver (fsbExternal) gets
1425:     // no second listener. Measured on a reload: both listened to the rivalry and the Session, 2 documents + 4 lookups more.
1426:     if(!fsbCtxWanted(path)||fsbCtxWatches.has(path)||fsbReturnPaths.includes(path)||fsbExternal.has(path))return;
1427:     const at=fsbNow();
1428:     if(fsbPaused()||fsbHidden()||!fsbFirestore||(fsbCtxFailed.get(path)||0)>at)return;
1429:     const api=fsbSnapshotApi;
1430:     if(!api){fsbLoadSnapshotApi();return;}
1431:     // One Session listener: a newer Session replaces the older one.
1432:     if(path.split("/").length===4)for(const other of [...fsbCtxWatches.keys()])if(other.split("/").length===4)fsbCtxDrop(other,false);
1433:     const watch={path,snapshot:null,serial:null,healthy:false,dirty:false,confirmedAt:0,unsubscribe:null};
1434:     fsbCtxWatches.set(path,watch);fsbStats.listenersAttached+=1;
1435:     try{
1436:       watch.unsubscribe=api.onSnapshot(api.doc(fsbFirestore,path),{includeMetadataChanges:true},snapshot=>fsbCtxDelivery(watch,snapshot),error=>{fsbCountRead(fsbMeterFailureUnits(error),true,watch.priced?0:fsbReadLookups(path));if(fsbCtxWatches.get(path)!==watch)return;fsbCtxDrop(path,true);if(fsbIsQuotaError(error))fsbTrip();});
1437:     }catch(_error){fsbCtxDrop(path,true);}
1438:   }
1439:   // r86 red team #18: back from hidden, the context listeners this page had are attached again at once, and a read of their
1440:   // documents waits up to 5 s for the first server delivery (one read each) instead of every module reading them from the
1441:   // server and the listener then reading them once more. A document an authority listener will deliver (fsbReturnPaths) is left to it.
1442:   // Terminal Close stops the context watch while the page is hidden and asks for it again on return, so the paths wait for
1443:   // that ask (fsbWatchContext) when the context is not set yet.
1444:   function fsbCtxReturning(){
1445:     if(!fsbCtxRivalry||fsbHidden())return;
1446:     const paths=fsbCtxReturn;fsbCtxReturn=[];
1447:     for(const path of paths){
1448:       if(!fsbCtxWanted(path)||fsbReturnPaths.includes(path)||fsbExternal.has(path)||fsbListens.has(path))continue;
1449:       fsbCtxAttach(path);
1450:       const watch=fsbCtxWatches.get(path);if(!watch)continue;
1451:       watch.returning=true;
1452:       const listen={};listen.promise=new Promise(resolve=>{listen.resolve=resolve;});fsbListens.set(path,listen);
1453:       if(typeof root.setTimeout==="function")root.setTimeout(()=>fsbListened(path,null),5000);
1454:     }
1455:   }
1456:   function fsbWatchContext(rivalryId,wake){
1457:     const id=typeof rivalryId==="string"&&/^pair_[0-9a-f]{64}$/.test(rivalryId)?rivalryId:null;
1458:     if(!id){if(!fsbHidden())fsbCtxReturn=[];else if(fsbCtxWatches.size)fsbCtxReturn=[...fsbCtxWatches.keys()];fsbCtxRivalry=null;fsbCtxDetach();return false;}
1459:     if(!fsbCtxRivalry||fsbCtxRivalry.rivalryId!==id){fsbCtxDetach();fsbCtxRivalry={rivalryId:id,wake};}
1460:     else fsbCtxRivalry.wake=wake;
1461:     if(fsbCtxReturn.length)fsbCtxReturning();
1462:     const rootPath=`rivalries/${id}`;if(fsbEntries.has(rootPath))fsbCtxAttach(rootPath);
1463:     const session=fsbCtxCurrentSession();if(session)fsbCtxAttach(session);
1464:     return Boolean(fsbCtxServe(`rivalries/${id}`));
1465:   }
```
### lines 1479-1628
```javascript
1479:   function fsbStable(value){
1480:     if(value===null||typeof value!=="object")return JSON.stringify(value);
1481:     if(typeof value.toJSON==="function")return fsbStable(value.toJSON());
1482:     if(Array.isArray(value))return `[${value.map(fsbStable).join(",")}]`;
1483:     return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${fsbStable(value[key])}`).join(",")}}`;
1484:   }
1485:   function fsbSerial(snapshot){try{return snapshot&&typeof snapshot.exists==="function"&&snapshot.exists()?fsbStable(snapshot.data()):"null";}catch(_error){return null;}}
1486:   function fsbVersion(snapshot){try{const time=snapshot&&snapshot._document&&snapshot._document.version&&snapshot._document.version.timestamp;return time&&Number.isFinite(time.seconds)&&Number.isFinite(time.nanoseconds)?[time.seconds,time.nanoseconds]:null;}catch(_error){return null;}}
1487:   function fsbVersionCompare(a,b){if(!a||!b)return 0;return a[0]!==b[0]?a[0]-b[0]:a[1]-b[1];}
1488:   function fsbLoadSnapshotApi(){
1489:     if(fsbSnapshotApi||fsbSnapshotApiPromise)return fsbSnapshotApiPromise;
1490:     const url=root.CareerModeProductionFirebaseRuntime&&root.CareerModeProductionFirebaseRuntime.firebaseFirestoreModule;
1491:     if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url)||!root.document)return null;
1492:     fsbSnapshotApiPromise=Promise.resolve().then(()=>import(url)).then(module=>{fsbSnapshotApi=module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?module:null;},()=>{fsbSnapshotApi=null;});
1493:     return fsbSnapshotApiPromise;
1494:   }
1495:   function fsbWaitLive(){
1496:     const wait=fsbWait;
1497:     if(!wait||!wait.healthy||wait.dirty)return false;
1498:     if(wait.lagUntil&&fsbNow()>wait.lagUntil){fsbWaitFail(wait.path);return false;}
1499:     return true;
1500:   }
1501:   // The watched document itself is served from the listener only if the server confirmed it in the last 30 s.
1502:   function fsbWaitHealthy(){return fsbWaitLive()&&fsbNow()-fsbWait.confirmedAt<=(fsbWaitRelaxed()?FSB_RELAXED_CONFIRM_MS:FSB_WAIT_CONFIRM_MS);}
1503:   function fsbWaitRelaxed(){return Boolean(fsbWait&&fsbWait.owners.size&&[...fsbWait.owners.values()].every(info=>info.relaxed===true));}
1504:   function fsbWaitServerRead(snapshot){
1505:     const wait=fsbWait;
1506:     if(!wait||!wait.healthy)return;
1507:     const version=fsbVersion(snapshot),serial=fsbSerial(snapshot);
1508:     // RS-03 (r87): a server read that returns exactly the listener's copy proves the listener is current, so it may serve again
1509:     // even when this page's own write (or a write that threw) left it dirty without a new delivery.
1510:     if(serial===wait.serial||fsbVersionCompare(version,wait.version)<0){wait.confirmedAt=fsbNow();if(serial===wait.serial)wait.dirty=false;return;}
1511:     // The server has a newer copy than the listener: give the listener a moment to deliver it, otherwise drop it.
1512:     if(!wait.lagUntil){wait.lagUntil=fsbNow()+FSB_WAIT_LAG_MS;wait.lagVersion=version;wait.lagSerial=serial;}
1513:   }
1514:   function fsbDetachWait(){const wait=fsbWait;fsbWait=null;if(wait&&typeof wait.unsubscribe==="function"){try{wait.unsubscribe();}catch(_error){}}if(wait&&wait.returning)fsbListened(wait.path,null);}
1515:   function fsbWaitFail(path,error){
1516:     const wait=fsbWait&&fsbWait.path===path?fsbWait:null;fsbDetachWait();fsbStats.listenerFallbacks+=1;
1517:     const code=String(error&&error.code||"").toLowerCase(),lasting=Boolean(error)&&(fsbIsQuotaError(error)||/permission|unauthenticated/.test(code));
1518:     // A listener that stayed up a minute starts the count again; one that keeps dying right after it is built backs off.
1519:     const count=(wait&&wait.attachedAt&&fsbNow()-wait.attachedAt>=FSB_WAIT_RETRY_MS?0:(fsbWaitFailures.get(path)||0))+1;fsbWaitFailures.set(path,count);
1520:     const delay=lasting?FSB_WAIT_RETRY_MS:(FSB_WAIT_BACKOFF_MS[count-1]??FSB_WAIT_RETRY_MS);
1521:     fsbWaitFailed.set(path,fsbNow()+delay);fsbStats.listenerRebuildWaitMs=delay;
1522:     // The screens that were waiting on it check once now (their own timers pick up the rebuilt listener after the delay).
1523:     if(wait&&!lasting)fsbWakeOwners(wait);
1524:   }
1525:   // Forgotten copies are never reused, but their content is kept for change detection: a document that is merely forgotten
1526:   // (not changed) must not count as changed, or every later check would re-run on fresh reads and forget again.
1527:   function fsbForgetContext(){fsbDenied.clear();for(const [path,entry] of fsbEntries)if(!fsbOwnAccountPath(path))entry.forgotten=true;}
1528:   function fsbWakeOwners(wait){
1529:     for(const info of wait.owners.values()){
1530:       const wake=info.wake;
1531:       if(typeof wake!=="function")continue;
1532:       if(typeof root.setTimeout==="function")root.setTimeout(()=>{try{wake();}catch(_error){}},0);
1533:       else{try{wake();}catch(_error){}}
1534:     }
1535:   }
1536:   function fsbWakeReturning(){
1537:     for(const wake of fsbReturnWakes.values()){if(typeof root.setTimeout==="function")root.setTimeout(()=>{try{wake();}catch(_error){}},0);}
1538:   }
1539:   function fsbRouletteMarkOnly(path,snapshot){
1540:     try{return /^rivalries\/[^/]+\/transferChallenges\/season_\d+$/.test(String(path||""))&&Boolean(snapshot&&snapshot.exists&&snapshot.exists())&&snapshot.data().phase==="NOT_STARTED";}catch(_error){return false;}
1541:   }
1542:   function fsbWaitDelivery(wait,snapshot){
1543:     if(fsbWait!==wait)return;
1544:     if(!snapshot||!snapshot.metadata||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){wait.healthy=false;return;}
1545:     fsbTap(wait.path,snapshot);
1546:     const serial=fsbSerial(snapshot),version=fsbVersion(snapshot);
1547:     const before=wait.serial!==null?wait.serial:fsbSerial(fsbEntries.get(wait.path)&&fsbEntries.get(wait.path).snapshot);
1548:     const changed=before!==null&&before!==serial;
1549:     wait.snapshot=snapshot;wait.serial=serial;wait.version=version;wait.healthy=true;wait.dirty=false;wait.confirmedAt=fsbNow();
1550:     if(wait.lagUntil&&(fsbVersionCompare(version,wait.lagVersion)>=0&&version!==null||serial===wait.lagSerial)){wait.lagUntil=0;wait.lagVersion=null;wait.lagSerial=null;}
1551:     fsbStats.listenerDeliveries+=1;fsbCountRead(fsbMeterUnits(snapshot,true),true,fsbReadLookups(wait.path));wait.priced=true;
1552:     if(wait.returning){wait.returning=false;const listen=fsbListens.get(wait.path);if(listen){fsbListens.delete(wait.path);fsbStats.listenerServed+=1;listen.resolve(snapshot);}}
1553:     // r84 trim: the delivered server copy also becomes this page's copy. Before, a copy marked dirty by this page's own save
1554:     // stayed behind the listener, so the next 30 s server check of the waited document always looked "changed" and re-ran
1555:     // the whole check on fresh reads (about 9 documents) after every lock.
1556:     fsbEntries.delete(wait.path);fsbEntries.set(wait.path,{snapshot,at:fsbNow(),dirty:false,immutable:fsbImmutable(wait.path,snapshot)});
1557:     // r87 RT5-FLOW-02: a partner's roulette mark only adds a role to the season's pre-window Transfer document; no other
1558:     // document can have changed with it, so the waiting screen wakes on the listener's copy without forgetting (and re-reading)
1559:     // the rest of its context. Anything else, including the window opening, forgets as before.
1560:     if(changed){if(!fsbRouletteMarkOnly(wait.path,snapshot)){fsbForgetContext();fsbChainAt=fsbNow();}fsbWakeOwners(wait);}
1561:   }
1562:   // r86 red team #18: back from hidden, the wait listener the page had is attached again at once for the same screens, and a
1563:   // read of its document waits up to 5 s for its first server delivery, instead of the screen reading it from the server and
1564:   // its next 3 s check attaching the listener (a second read).
1565:   function fsbWaitReturning(){
1566:     const back=fsbWaitReturn;fsbWaitReturn=null;
1567:     if(!back||fsbReturnPaths.includes(back.path)||fsbListens.has(back.path))return;
1568:     for(const info of back.owners)fsbWatchWaitPoint(info.owner,back.path,info.wake,{relaxed:info.relaxed});
1569:     if(!fsbWait||fsbWait.path!==back.path||fsbWait.snapshot)return;
1570:     fsbWait.returning=true;
1571:     const listen={};listen.promise=new Promise(resolve=>{listen.resolve=resolve;});fsbListens.set(back.path,listen);
1572:     if(typeof root.setTimeout==="function")root.setTimeout(()=>fsbListened(back.path,null),5000);
1573:   }
1574:   function fsbWatchWaitPoint(owner,path,wake,options){
1575:     const at=fsbNow(),relaxed=Boolean(options&&options.relaxed===true);
1576:     if(fsbWait){for(const [key,info] of [...fsbWait.owners])if(key!==owner&&at-info.seen>FSB_WAIT_OWNER_MS)fsbWait.owners.delete(key);if(!fsbWait.owners.size)fsbDetachWait();}
1577:     const release=()=>{if(fsbWait&&fsbWait.owners.delete(owner)&&!fsbWait.owners.size)fsbDetachWait();return false;};
1578:     // r100 B6 JOIN speed: the rivalry document itself may be watched too (Daniel waiting on Nik's JOIN).
1579:     if(typeof path!=="string"||!/^rivalries\/[^/]+(?:\/[^/]+\/[^/]+)*$/.test(path)){fsbWaitAsks.delete(owner);if(!fsbHidden())fsbReturnWakes.delete(owner);return release();}
1580:     fsbWaitAsks.set(owner,{path,at});if(typeof wake==="function")fsbReturnWakes.set(owner,wake);
1581:     if(fsbPaused()||fsbHidden()||!fsbFirestore||(fsbWaitFailed.get(path)||0)>at)return release();
1582:     if(fsbWait&&fsbWait.path===path){fsbWait.owners.set(owner,{wake,seen:at,relaxed});return fsbWaitLive();}
1583:     if(fsbWait&&!(fsbWait.owners.size===1&&fsbWait.owners.has(owner)))return false;
1584:     const api=fsbSnapshotApi;
1585:     // r100 B6 JOIN speed: the first wait of a page loads the listener module; once it is loaded the same ask attaches at once
1586:     // (if the screen still asks for it), instead of on that screen's next timed check (3-4 s later on the JOIN waits).
1587:     // Line comments only below the generated Rules table: its "/*" path strings would pair with a block comment's end.
1588:     if(!api){const loading=fsbLoadSnapshotApi();if(loading&&typeof loading.then==="function")loading.then(()=>{const ask=fsbWaitAsks.get(owner);if(fsbSnapshotApi&&ask&&ask.path===path&&fsbNow()-ask.at<FSB_WAIT_OWNER_MS)fsbWatchWaitPoint(owner,path,wake,options);},()=>{});return release();}
1589:     fsbDetachWait();
1590:     const wait={path,attachedAt:at,owners:new Map([[owner,{wake,seen:at,relaxed}]]),snapshot:null,serial:null,version:null,healthy:false,dirty:false,confirmedAt:0,lagUntil:0,lagVersion:null,lagSerial:null,unsubscribe:null};
1591:     fsbWait=wait;fsbStats.listenersAttached+=1;
1592:     try{
1593:       wait.unsubscribe=api.onSnapshot(api.doc(fsbFirestore,path),{includeMetadataChanges:true},snapshot=>fsbWaitDelivery(wait,snapshot),error=>{fsbCountRead(fsbMeterFailureUnits(error),true,wait.priced?0:fsbReadLookups(path));if(fsbWait!==wait)return;fsbWaitFail(path,error);if(fsbIsQuotaError(error))fsbTrip();fsbAuthorityDenied(error,path);});
1594:     }catch(_error){if(fsbWait===wait)fsbWaitFail(path);}
1595:     return false;
1596:   }
1597: 
1598:   // One document, read on the server inside a transaction that ends before commit (one BatchGetDocuments, no write).
1599:   // r76: the waiting screen's authority listeners stop while the page is hidden and start again when it returns. A read
1600:   // of one of their documents that starts before that listener's first server delivery waits for it instead of reading the
1601:   // same document again, so a return costs one read per document. A listener that cannot deliver, or has not delivered within 5 s, hands the read back.
1602:   let fsbReturnPaths=[],fsbWasHidden=false;const fsbListens=new Map();
1603:   function fsbListenReturning(){for(const path of fsbReturnPaths)if(!fsbListens.has(path)){const listen={};listen.promise=new Promise(resolve=>{listen.resolve=resolve;});fsbListens.set(path,listen);if(typeof root.setTimeout==="function")root.setTimeout(()=>fsbListened(path,null),5000);}}
1604:   // Called by Season Commit's authority listeners: their first server delivery of a path (snapshot), or none (no path) when
1605:   // they stop. While they deliver a path, the context listener leaves it to them (fsbExternal).
1606:   function fsbListened(path,snapshot){if(path===undefined){fsbExternal.clear();for(const key of [...fsbListens.keys()])fsbListened(key,null);return;}if(snapshot)fsbExternal.add(path);const listen=fsbListens.get(path);if(!listen)return;fsbListens.delete(path);if(snapshot){fsbStats.listenerServed+=1;fsbRemember(fsbFirestore,{path},snapshot);}listen.resolve(snapshot||null);}
1607:   function fsbReturnListen(paths){fsbReturnPaths=Array.isArray(paths)?paths.filter(path=>typeof path==="string"):[];if(!fsbReturnPaths.length)fsbExternal.clear();for(const path of fsbReturnPaths){const watch=fsbCtxWatches.get(path);if(watch){watch.returning=false;fsbCtxDrop(path,false);}}for(const path of [...fsbListens.keys()])if(!fsbReturnPaths.includes(path))fsbListened(path,null);}
1608:   function fsbTakeServerNext(path){const until=fsbServerNext.get(path)||0;if(until)fsbServerNext.delete(path);return until>fsbNow();}
1609:   function fsbReadOne(sdk,db,ref,serverOnly=false){
1610:     const listen=fsbListens.get(fsbPathOf(ref));if(listen)return listen.promise.then(snapshot=>snapshot||fsbReadOne(sdk,db,ref));
1611:     // A read in flight is shared only within the account that started it; one that lands after a sign-in change is not kept.
1612:     const path=fsbPathOf(ref),account=fsbAccountId,key=path?`${account||""}|${path}`:ref;
1613:     const denied=path?fsbDenied.get(path):null;
1614:     if(denied&&denied.until>fsbNow()&&fsbNow()-fsbInputAt>=FSB_INPUT_FRESH_MS){fsbStats.deniedRefusals+=1;return Promise.reject(denied.error);}
1615:     const running=serverOnly?null:fsbInflight.get(key);
1616:     if(running)return running;
1617:     const found={};
1618:     const request=Promise.resolve().then(()=>sdk.runTransaction(db,transaction=>Promise.resolve(transaction.get(ref)).then(snapshot=>{found.snapshot=snapshot;throw found;}))).then(()=>{throw new Error("Firestore read returned no snapshot.");},error=>{
1619:       if(error===found){fsbStats.serverReads+=1;fsbCountRead(1,true,fsbReadLookups(path));fsbDenied.delete(path);if(fsbAccountId===account)fsbRemember(db,ref,found.snapshot);return found.snapshot;}
1620:       // F3-09 (Fable job 3): an answered error (a Rules refusal) is billed like any other route here (1 + the lookups).
1621:       fsbCountRead(fsbMeterFailureUnits(error),true,fsbReadLookups(path));
1622:       if(fsbIsQuotaError(error))fsbTrip();
1623:       fsbAuthorityDenied(error,path);
1624:       throw error;
1625:     }).finally(()=>{if(fsbInflight.get(key)===request)fsbInflight.delete(key);});
1626:     fsbInflight.set(key,request);
1627:     return request;
1628:   }
```
### lines 1771-1780
```javascript
1771:     watchWaitPoint:fsbWatchWaitPoint,
1772:     forgetContext:fsbForgetContext,
1773:     returnListen:fsbReturnListen,
1774:     listened:fsbListened,
1775:     // watchContext(rivalryId, wake): watch this rivalry's root and current Session while a shared Showdown is open (null stops);
1776:     // wake(path) runs when either changes. contextHealthy(path): a confirmed context listener serves this document now.
1777:     watchContext:fsbWatchContext,
1778:     contextHealthy:path=>Boolean(fsbCtxServe(path)),
1779:     // watchesHealthy(path): a healthy wait listener watches exactly this document, so a 15 s screen check need not re-read it.
1780:     watchesHealthy:path=>Boolean(typeof path==="string"&&fsbWait&&fsbWait.path===path&&fsbWaitHealthy()),
```
### lines 1798-1799
```javascript
1798:     // readServerNext(path): the next read of that document goes to the server, even inside the 2 s window (revocation checks).
1799:     readServerNext(path){if(typeof path==="string"&&path){fsbServerNext.set(path,fsbNow()+FSB_ASK_MS);if(fsbServerNext.size>FSB_MAX_ENTRIES)fsbServerNext.delete(fsbServerNext.keys().next().value);}},
```
### lines 1818-1818
```javascript
1818:     stats:()=>Object.freeze({...fsbStats,remembered:fsbEntries.size,watching:fsbWait?fsbWait.path:null,watchHealthy:fsbWaitLive()}),
```

## FILE: js/chamberMenStep.js (732 lines in total)
### lines 175-209
```javascript
175:   async function cmsSnapshotApi(io){
176:     const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);
177:     if(typeof io.sdk.onSnapshot==="function")return meter(io.sdk);
178:     const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;
179:     if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))return null;
180:     try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}
181:   }
182:   // The listener on the round record; a timed transaction read when no listener is available. onData(null) = no record yet.
183:   async function cmsWatch(io,ctx,onData,onError){
184:     const api=await cmsSnapshotApi(io),ref=cmsRef(io,ctx.season);
185:     if(api){
186:       const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
187:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
188:       // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
189:       // server (one billed read each) every 2.5 s, as the kick clock needs; none while the page is hidden or the phone is offline,
190:       // and 5 s after a failed read. The reads stop as soon as a server copy is back. Worst case, a stream dead for 5 minutes on a
191:       // visible page: 120 reads on that phone (only during such a fault; a shootout lasts about 2-3 minutes).
192:       let stopped=false,live=true,bridging=false,served=false;
193:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
194:         try{while(!stopped&&!live){await cmsWait(next);if(stopped||live)break;
195:           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
196:           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
197:           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
198:       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}served=true;if(snap.metadata?.hasPendingWrites){live=false;void bridge();return;}live=true;onData(snap.exists()?snap.data():null);},onError);
199:       // r100 FX2-02: a server copy that still carries this phone's own unanswered write is not live either (a plain update the write
200:       // stream never answers hides every later copy): the bridge runs until the write is answered. On a healthy line the answer
201:       // comes well inside the bridge's first 2.5 s wait, so no read is made.
202:       // r100 FR7-01: the screen sends a plain update only while the stream is live (live() false: bridged, by the transaction).
203:       const unsubscribe=()=>{stopped=true;try{off();}catch(_error){}};unsubscribe.live=()=>live;return unsubscribe;
204:     }
205:     let stopped=false;
206:     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
207:     void poll();
208:     return ()=>{stopped=true;};
209:   }
```

## FILE: js/iconGuessStep.js (433 lines in total)
### lines 151-181
```javascript
151:   // The listener on the round record (counted by the read meter); a timed transaction read when no listener is available.
152:   async function igsSnapshotApi(io){
153:     const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);
154:     if(typeof io.sdk.onSnapshot==="function")return meter(io.sdk);
155:     const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;
156:     if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))return null;
157:     try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}
158:   }
159:   async function igsWatch(io,ctx,onData,onError){
160:     const api=await igsSnapshotApi(io),ref=igsRef(io,ctx.season);
161:     if(api){
162:       const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,igsSeasonId(ctx.season));
163:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
164:       // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
165:       // server (one billed read each): every 2.5 s for the first minute (live turns stay smooth), then every 8 s; none while the
166:       // page is hidden or the phone is offline, and 30 s after a failed read. The reads stop as soon as a server copy is back.
167:       // Worst case, a stream dead for 5 minutes on a visible page: 24 + 30 = 54 reads on that phone.
168:       let stopped=false,live=true,bridging=false,served=false;
169:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
170:         try{while(!stopped&&!live){await igsWait(next);if(stopped||live)break;
171:           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
172:           try{igsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
173:           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
174:       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
175:       return ()=>{stopped=true;try{off();}catch(_error){}};
176:     }
177:     let stopped=false;
178:     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await igsWait(POLL_MS);}};
179:     void poll();
180:     return ()=>{stopped=true;};
181:   }
```

## FILE: js/productionSharedJourneyReconnect.js (239 lines in total)
### lines 153-205
```javascript
153:   function pjrOfflineHold(){
154:     pjrGeneration+=1;
155:     if(!state||!protocol)return pjrPublish(null);
156:     try{
157:       const authority={rivalryId:state.rivalryId,accountId:state.accountId,deviceId:state.deviceId,managerRole:state.managerRole};
158:       return pjrPublish(protocol.observe({authority,previous:state,nowEpochMs:Date.now(),networkOnline:false,remote:null}));
159:     }catch(error){pjrReport("Could not hold the Showdown while offline",error);return pjrPublish(null);}
160:   }
161:   // Hunt 1018 (H1018-3): losing account, device or rivalry authority after recovery keeps the durable plan and history but
162:   // publishes a non-authoritative state (recovered and activeAuthorization false) until the identity is verified again.
163:   function pjrDropAuthority(){
164:     if(!state?.activeAuthorization||!protocol)return state;
165:     try{return pjrPublish(protocol.observe({authority:{rivalryId:state.rivalryId,accountId:state.accountId,deviceId:state.deviceId,managerRole:state.managerRole},previous:state,nowEpochMs:Date.now(),networkOnline:pjrOnline(),remote:null}));}
166:     catch(error){pjrReport("Could not drop the Showdown connection",error);return pjrPublish(null);}
167:   }
168:   function pjrBootstrap(){return pjrEnsureDependencies().then(()=>{if(!unsubscribeRemote&&typeof remoteApi?.subscribe==="function")unsubscribeRemote=remoteApi.subscribe(()=>pjrWake());});}
169:   async function pjrRefreshNow(){
170:     const generation=pjrGeneration;
171:     // Codex #942: a refresh superseded while it awaited (END landed: DELETED, or offline) never publishes a banner state over the newer one.
172:     const publish=next=>generation===pjrGeneration?pjrPublish(next):state;
173:     if(!pjrSharedMarker()||pjrShowdownEnded())return pjrPublish(null);
174:     if(pjrSetupPending()&&pjrSetupPresentationActive())return pjrPublish(null);
175:     await pjrBootstrap();
176:     if(!pjrOnline())return pjrOfflineHold();
177:     const authority=await pjrResolveIdentity();if(!authority)return pjrPublish(null);const previous=pjrPreviousFor(authority),remote=pjrRemoteSnapshot();
178:     const now=Date.now(),base={authority,previous,nowEpochMs:now,networkOnline:true,remote};
179:     const remoteExpiry=Number(remote?.expiresAtEpochMs);
180:     const exactActive=Boolean(remote&&remote.sessionState==="active"&&remote.sessionId&&remote.rivalryId===authority.rivalryId&&remote.accountId===authority.accountId&&remote.deviceId===authority.deviceId&&remote.pendingAction==null&&Number.isFinite(remoteExpiry)&&now<remoteExpiry);
181:     if(!exactActive)return publish(protocol.observe(base));
182:     if(!previous)return pjrPublish(null);
183:     const setupResult=await setupApi.refresh(),setupState=setupApi.getState();
184:     pjrAssertCurrent(generation,authority);
185:     const sameSetupContext=Boolean(setupResult&&setupState&&setupState.ready===true&&setupState.rivalryId===authority.rivalryId&&setupState.sessionId===remote.sessionId);
186:     if(sameSetupContext&&pjrSetupPending()&&(!setupState.setup||setupState.setup.phase!=="SHOWDOWN_CONFIRMED"))return pjrPublish(null);
187:     if(!sameSetupContext||!setupState.setup||setupState.setup.phase!=="SHOWDOWN_CONFIRMED"||setupState.setup.revision!==6)pjrFail("JOURNEY_RECONNECT_SETUP_NOT_CONFIRMED");
188:     const progressionResult=await multiApi.refresh(),progressionView=multiApi.getState();
189:     pjrAssertCurrent(generation,authority);
190:     if(!progressionResult||!progressionView||progressionView.authoritative!==true||progressionView.rivalryId!==authority.rivalryId||!progressionView.state){const latestRemote=pjrRemoteSnapshot(),latestNow=Date.now(),latestExpiry=Number(latestRemote?.expiresAtEpochMs),latestExactActive=Boolean(latestRemote&&latestRemote.sessionState==="active"&&latestRemote.sessionId&&latestRemote.rivalryId===authority.rivalryId&&latestRemote.accountId===authority.accountId&&latestRemote.deviceId===authority.deviceId&&latestRemote.pendingAction==null&&Number.isFinite(latestExpiry)&&latestNow<latestExpiry);if(!latestExactActive)return publish(protocol.observe({authority,previous,nowEpochMs:latestNow,networkOnline:true,remote:latestRemote}));pjrFail("JOURNEY_RECONNECT_PROGRESSION_NOT_AUTHORITATIVE",`Season progress could not be checked (${String(multiApi?.lastError?.()||"NO_PROGRESSION_VIEW")}). You are connected; this retries by itself.`);}
191:     // Hunt 1018 (H1018-5): recovered authority is claimed only for the same exact session, still unexpired after the reads.
192:     const latestRemote=pjrRemoteSnapshot(),latestNow=Date.now();
193:     if(!pjrExactActive(latestRemote,authority,latestNow))return publish(protocol.observe({authority,previous,nowEpochMs:latestNow,networkOnline:true,remote:latestRemote}));
194:     if(latestRemote.sessionId!==remote.sessionId)return state;
195:     return publish(protocol.observe({...base,nowEpochMs:latestNow,remote:latestRemote,setup:setupState.setup,progression:progressionView.state}));
196:   }
197:   // A new Showdown setup or a lagging progression read can fail for one poll; report only when the same failure repeats.
198:   const PJR_HELD_CODES=Object.freeze(["JOURNEY_RECONNECT_PROGRESSION_NOT_AUTHORITATIVE","JOURNEY_RECONNECT_SETUP_NOT_CONFIRMED"]);
199:   // Account, device or rivalry authority not resolved yet (reload, startup, provider transition) is a quiet pending state:
200:   // the banner cannot speak for an unresolved identity, and the next poll or wake re-checks. Role/rivalry mismatches still report.
201:   const PJR_PENDING_AUTHORITY_CODES=Object.freeze(["JOURNEY_RECONNECT_AUTH_REQUIRED","JOURNEY_RECONNECT_DEVICE_REQUIRED","JOURNEY_RECONNECT_RIVALRY_REQUIRED"]);
202:   function pjrRefresh(){
203:     if(refreshPromise)return refreshPromise;busy=true;
204:     const run=pjrRefreshNow().then(value=>{lastReportedCode="";heldTransientCode="";return value;},error=>{if(pjrShowdownEnded()){heldTransientCode="";return state;}if(error?.code==="JOURNEY_RECONNECT_SUPERSEDED"){heldTransientCode="";return pjrOnline()?state:pjrOfflineHold();}if(PJR_PENDING_AUTHORITY_CODES.includes(error?.code)||error?.code==="JOURNEY_RECONNECT_CONTEXT_CHANGED"){heldTransientCode="";return pjrDropAuthority();}const code=`${String(accountApi?.getState?.()?.accountId||"")}|${String(pairingApi?.getState?.()?.deviceId||"")}|${String(pjrMarkerRivalry()||"")}|${String(error?.code||"JOURNEY_RECONNECT_FAILED")}|${String(multiApi?.lastError?.()||"")}`;if(PJR_HELD_CODES.includes(error?.code)&&code!==heldTransientCode&&code!==lastReportedCode){heldTransientCode=code;return state;}heldTransientCode="";if(code!==lastReportedCode)pjrReport("Could not refresh connection recovery",error);lastReportedCode=code;return state;}).finally(()=>{busy=false;if(refreshPromise===run)refreshPromise=null;pjrRender();if(wakePending){wakePending=false;pjrWake();}});refreshPromise=run;return run;
205:   }
```

(End of packet G17. Answer with the report only.)

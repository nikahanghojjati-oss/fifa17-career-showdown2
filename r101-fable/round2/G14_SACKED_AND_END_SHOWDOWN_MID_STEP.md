# Fable 5.2 bounded hunt G14: END SHOWDOWN and Sacked fired in the middle of a step: both phones leave cleanly, nothing counts twice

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
Two ways a Showdown ends before its last season:
- **END SHOWDOWN** (either manager, Settings, any time): `pairAbandonCurrentShowdown` marks the rivalry DELETED. The rival's phone sees it through Terminal Close (`ptcRefreshNow`, `ptcLeaveEndedShowdown`): both phones go Home with a notice, and an ended-early Showdown never counts. Every step screen has its own `end()` (E1, 2.4.0): Chamber Men (`cmsEnd`), Prime Pack (`igsEnd`), RRR (`rrsEnd`), the squad board (`sqsEnd`) take their stage down when the partner ends the Showdown; #1603: a phone under CONTINUE goes Home, never back to Career Start. `pairOnShowdownDeleted` / `pairHeldIfEnded` keep the pair from offering the ended Showdown again.
- **Sacked:** a published Sacked tick ends the Showdown after that season: Terminal Close finalizes with points so far (`stcFinalize`, the Rules' `ssjrTerminalSackedMatches`).
This packet hunts the moment of ending: END fired while the OTHER phone is mid-kick, mid-Prime Pack, in the Transfer War, on Season Results, during the commit or the close; and the Sacked season's close.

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
- Then one block per finding: ID (G14-01, G14-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Both phones leave.** END SHOWDOWN on one phone while the other is in each step (Chamber Men mid-kick, RRR mid-spin, the squad board, Prime Pack mid-stage, Transfer War window or LOCK, Season Results, the commit wait): does the other phone always reach Home with the notice, without a reload? Can a step's `end()` miss, leave its stage, a timer, a listener or a loading cover up, or keep sending (a queued kick, a guess, a lock)?
2. **Ended means ended.** Can an ended Showdown be resumed, counted in History or career totals, offered again by the pair (JOIN note, LIVE tile, CONTINUE CAREER), or reopen at Career Start (#1603)? Can a write that was in flight when END landed still change the shared record, or be retried by tap memory after END?
3. **END racing the end.** END at the same instant as the rival's last CONFIRM or the automatic Terminal Close, or END on an offline phone: can a Showdown end up both DELETED and CLOSED, leave one phone on the Champion and one on Home, or block the next START?
4. **Sacked season close.** With a Sacked tick in season 1, a middle season or the last season, by either manager or both: does the close run once, after both acknowledgements of THAT season, with points stopping there, and no next season opening on either phone (CONTINUE, `pstcShowdownComplete`)?
5. **Rules.** Do the Rules refuse a normal END (`pairAbandonCurrentShowdown`'s writes) or a normal Sacked close, or accept a close of an already DELETED rivalry?

## Known (do not report)
- END SHOWDOWN by the partner takes both phones Home with a notice; ended-early Showdowns never count anywhere (by design).
- FR4-02, FR4-03, FR4-04 FIXED #1674; #1603 (under CONTINUE goes Home) is in; H4-01 (close rebound to the live session) FIXED #1692.
- FR4-02 side note: a step stage ended over a visible Home shows no notice (P3, listed).
- FX4: Nik's CONTINUE after Daniel's END joins the note in one tap, or stays on Home with no note yet (NOT A BUG).
- FZ2-02: the Chamber Men locked letter is keyed by the Showdown and cleared by the W5 reset (FIXED #1685).
- Sacked: either manager's tick ends the Showdown after that season, points so far decide (by design); the Sacked tick on the Season Results form is hunted in G1.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/persistentNikDanielPair.js (756 lines in total)
### lines 281-344
```javascript
281:   async function pairAbandonCurrentShowdown(options={}){
282:     if(state.busy)throw pairErrorWithCode("PERSISTENT_PAIR_BUSY","The current Showdown connection is busy. Try again when the current action finishes.");
283:     const expectedRivalryId=options.expectedRivalryId?pairNormalizeRivalryId(options.expectedRivalryId):null;
284:     const expectedSaveId=options.expectedSaveId==null?null:String(options.expectedSaveId);
285:     if(expectedSaveId!==null&&!pairValidSaveId(expectedSaveId))throw pairErrorWithCode("PERSISTENT_PAIR_BINDING_INVALID","The current Showdown identity is invalid.");
286:     // r80 END SHOWDOWN: the ended-early mark rides on this same closure write (seasons finished, or null when unknown).
287:     const endedEarly=Object.hasOwn(options,"seasonsPlayed")?{seasonsPlayed:Number.isInteger(options.seasonsPlayed)&&options.seasonsPlayed>=0&&options.seasonsPlayed<=10?options.seasonsPlayed:null}:null;
288:     pairSetState({status:"abandoning",busy:true,message:"Ending the current Showdown for both players…"});
289:     try{
290:       const context=await pairResolveContext(),sdk=context.services.firestoreSdk,pairRef=pairLinkReference(context),deviceRef=pairDeviceReference(context);
291:       const result=await sdk.runTransaction(context.services.firestore,async transaction=>{
292:         const deviceSnapshot=await transaction.get(deviceRef);pairAssertActiveDevice(deviceSnapshot,context.deviceId);
293:         const pairSnapshot=await transaction.get(pairRef);
294:         if(!pairSnapshot.exists()){
295:           if(expectedRivalryId)throw pairErrorWithCode("PERSISTENT_PAIR_LINK_REQUIRED","The online Showdown connection could not be verified. Nothing was changed.");
296:           return{ok:true,status:"unpaired",rivalryId:null};
297:         }
298:         const link=pairParsePairLink(pairSnapshot.data(),context.accountId);
299:         pairRequireCurrentIdentity(link.managerRole);
300:         if(expectedRivalryId&&link.rivalryId!==expectedRivalryId)throw pairErrorWithCode("PERSISTENT_PAIR_CONTEXT_MISMATCH","This Showdown does not match the remembered online Showdown. Nothing was deleted.");
301:         const rivalryRef=pairRivalryReference(context,link.rivalryId),rivalrySnapshot=await transaction.get(rivalryRef);
302:         if(!rivalrySnapshot.exists())throw pairErrorWithCode("PERSISTENT_PAIR_RIVALRY_MISSING","The online Showdown could not be verified. Nothing was changed.");
303:         const rivalryValue=rivalrySnapshot.data();
304:         if(!pairIsEnvelopeValue(rivalryValue,"rivalry",link.rivalryId))throw pairErrorWithCode("PERSISTENT_PAIR_RIVALRY_MISSING","The online Showdown could not be verified. Nothing was changed.");
305:         const slot=pairRivalrySlotFor(rivalryValue,context.accountId);
306:         if(!slot||slot.slotId!==link.managerRole)throw pairErrorWithCode("PERSISTENT_PAIR_MEMBERSHIP_MISSING","This account is not part of the remembered Showdown.");
307:         if(expectedSaveId&&slot.saveId!==expectedSaveId)throw pairErrorWithCode("PERSISTENT_PAIR_CONTEXT_MISMATCH","This Showdown's save does not match the remembered online Showdown. Nothing was deleted.");
308:         if(rivalryValue.data?.connectionState==="closed")return{ok:true,status:"already-closed",rivalryId:link.rivalryId,managerRole:link.managerRole};
309:         // r80 (Codex #936): Daniel's first real START closes his leftover code only while nobody has joined it (read here, in the
310:         // close itself): a code Nik has joined is a Showdown being played and is never ended from that START.
311:         if(options.unjoinedOnly===true&&(link.managerRole!=="playerOne"||rivalryValue.data?.connectionState!=="pending-pair"))throw pairErrorWithCode("PERSISTENT_PAIR_CODE_JOINED","Nik has already joined your earlier code, so that Showdown is being played. Finish or end it first. Nothing was changed.");
312:         const membership=pairAssertRivalryMembership(rivalryValue,link.rivalryId,context.accountId,link.managerRole),providerBinding=pairProviderBindingFromMembership(membership);
313:         if(expectedSaveId&&providerBinding.saveId!==expectedSaveId)throw pairErrorWithCode("PERSISTENT_PAIR_CONTEXT_MISMATCH","This Showdown's save does not match the remembered online Showdown. Nothing was deleted.");
314:         // r89 Sacked (Codex C3 + re-check): a Showdown whose last accepted season has a sacking has finished. It is never ended
315:         // early; the caller finishes it through Terminal Close (completed, sacked). The Rules refuse this write too.
316:         const sackedFinished=()=>pairErrorWithCode("PERSISTENT_PAIR_SACKED_FINISHED","This Showdown has finished: a manager was sacked. It is saved as completed, not ended early.");
317:         if(rivalryValue.data?.terminalProgress&&typeof rivalryValue.data.terminalProgress==="object"&&Object.hasOwn(rivalryValue.data.terminalProgress,"sacked"))throw sackedFinished();
318:         // An active Showdown's END names its accepted seasons, counted here in the same transaction from the Season Commits
319:         // (ACKNOWLEDGED, revision 3, up to the first season not yet accepted: at most 11 reads on this rare action). The Rules
320:         // check that count against the same commits, so the count is never a guess: a failed read fails the END (nothing changes).
321:         let endedEarlyMark=endedEarly;
322:         if(rivalryValue.data?.connectionState==="active"){
323:           let accepted=0,lastSacked=false;
324:           for(let seasonNumber=1;seasonNumber<=10;seasonNumber+=1){
325:             const commitSnapshot=await transaction.get(sdk.doc(context.services.firestore,"rivalries",link.rivalryId,"seasonCommits",`season_${seasonNumber}`));
326:             const commit=commitSnapshot&&typeof commitSnapshot.exists==="function"&&commitSnapshot.exists()?commitSnapshot.data():null;
327:             if(!commit||commit.phase!=="ACKNOWLEDGED")break;
328:             if(commit.revision!==3||commit.seasonNumber!==seasonNumber||!commit.results||typeof commit.results!=="object")throw pairErrorWithCode("PERSISTENT_PAIR_SEASONS_UNREADABLE","The seasons played could not be checked, so nothing was changed. Try again.");
329:             accepted=seasonNumber;lastSacked=["playerOne","playerTwo"].some(role=>commit.results[role]&&Object.hasOwn(commit.results[role],"sacked"));
330:           }
331:           if(lastSacked)throw sackedFinished();
332:           endedEarlyMark={seasonsPlayed:accepted};
333:         }
334:         const now=sdk.Timestamp.fromMillis(Date.now()),next=await pairBuildRivalryClosureEnvelope(rivalryValue,context,now,options.cryptoImpl||root.crypto,endedEarlyMark);
335:         transaction.set(rivalryRef,next);
336:         return{ok:true,status:"closed",rivalryId:link.rivalryId,managerRole:link.managerRole,revision:next.revision};
337:       });
338:       await pairInitialize({force:true});
339:       return result;
340:     }catch(error){
341:       pairSetState({status:"error",busy:false,message:"The current Showdown connection was not closed. "+(error?.message||"Nothing was changed.")});
342:       throw error;
343:     }
344:   }
```
### lines 747-753
```javascript
747:   function pairHeldIfEnded(next){if(!next.busy&&next.rivalryId&&!endedRivalryIds.has(next.rivalryId)&&pairTerminalClosedId()===next.rivalryId&&pairHomeShownNow())endedRivalryIds.add(next.rivalryId);if(next.busy||!next.rivalryId||!endedRivalryIds.has(next.rivalryId)||!["active","pending-pair"].includes(next.connectionState))return next;endedHeldNow=true;return {...next,status:"unpaired",initialized:true,busy:false,managerRole:null,managerId:null,rivalryId:null,connectionState:null,providerSaveId:null,providerProfileId:null,capability:null,closedRivalryId:next.rivalryId,closedProviderSaveId:pairValidSaveId(next.providerSaveId)?next.providerSaveId:null,closedProviderProfileId:pairValidProfileId(next.providerProfileId)?next.providerProfileId:null,closedManagerRole:next.managerRole||null,closedAtMs:null,message:"Daniel and Nik need to connect before the first Showdown."};}
748:   // Codex #910: Home may already be showing (its JOIN note watch stopped while the Showdown was live), so the page is told once
749:   // the ended Showdown is let go; Nik's Home then redraws and watches Daniel's next JOIN note without a tap.
750:   function pairAnnounceEnded(){endedHeldNow=false;const closedRivalryId=state.closedRivalryId;/* after this state change has finished, never inside it */void Promise.resolve().then(()=>{try{if(typeof root.dispatchEvent==="function"&&typeof root.CustomEvent==="function")root.dispatchEvent(new root.CustomEvent("career-mode-permanent-pair-ended",{detail:{closedRivalryId}}));}catch(_error){}});}
751:   function pairEndRivalry(rivalryId){endedRivalryIds.add(rivalryId);if(!state.busy&&state.rivalryId===rivalryId)pairSetState({});}
752:   function pairEndClosedOnHome(){const closedNow=pairTerminalClosedId(),rivalryId=closedOnHomeRivalryId||(closedNow&&closedNow===state.rivalryId&&!endedRivalryIds.has(closedNow)?closedNow:null);if(!rivalryId)return;closedOnHomeRivalryId=null;pairEndRivalry(rivalryId);}
753:   function pairOnShowdownDeleted(event){const detail=event?.detail;if(!detail||!/^pair_[0-9a-f]{64}$/.test(String(detail.rivalryId||"")))return;if(detail.phase==="DELETED")pairEndRivalry(detail.rivalryId);else if(detail.phase==="CLOSED"&&!endedRivalryIds.has(detail.rivalryId)){closedOnHomeRivalryId=detail.rivalryId;if(pairHomeShownNow())pairEndClosedOnHome();}}
```

## FILE: js/productionSharedTerminalClose.js (482 lines in total)
### lines 147-201
```javascript
147:   function ptcPublish(request,next){
148:     if(!request||!next){stateGeneration+=1;state=null;stateContextKey="";ptcRender();return null;}
149:     const current=ptcRequest();if(!current||current.key!==request.key)return null;
150:     const previousPhase=stateContextKey===request.key?state?.phase:null;
151:     state=ptcFreeze(next);stateContextKey=request.key;ptcRender();
152:     // QoL 3+6: the Showdown has ended, so no unsent season result or guess draft for this rivalry stays on this device.
153:     // Swept here through the generic js/storage.js remove helper (a Showdown has at most 10 seasons) so the startup budget stays put.
154:     if(state.phase==="CLOSED")ptcClearDrafts(state.rivalryId||request.rivalryId);
155:     if(state.phase==="DELETED")ptcClearDrafts(state.rivalryId||request.rivalryId);
156:     if(state.phase==="CLOSED"||state.phase==="DELETED")ptcNoteEnded(state.rivalryId||request.rivalryId);
157:     // Phoenix W3: a closed or ended Showdown never sends a noted tap again (js/sharedTapMemory.js); nothing to load for it.
158:     if(state.phase==="CLOSED"||state.phase==="DELETED")try{root.CareerModeSharedTapMemory?.forgetShowdown?.(state.rivalryId||request.rivalryId);}catch(_error){}
159:     try{root.dispatchEvent?.(new root.CustomEvent("career-mode-shared-terminal-close-state-change",{detail:{phase:state.phase,rivalryId:state.rivalryId||request.rivalryId,terminal:state.phase==="CLOSED"}}));}catch(_error){}
160:     if(state.phase==="DELETED"&&previousPhase!=="DELETED")ptcLeaveEndedShowdown(state.rivalryId||request.rivalryId);
161:     return state;
162:   }
163:   // r80 END SHOWDOWN: the Showdown was ended (this page's own terminal read saw it closed with no finish witness). This phone
164:   // leaves it for Home once and says so; History keeps it as Ended early. Phase names stay (DELETED).
165:   // 2.4.0: the Squad Management stage (#sqStage) sits over the game screens, so it is taken down first, also when Home already
166:   // shows under it; its open screen ends with no write (js/squadSheetStep.js end()).
167:   // Phoenix r100 (B2, twotabs end-showdown): the notice shows once per ended Showdown on this page, whichever path leaves it.
168:   // leaveEnded(rivalryId) is Journey Entry's path: a CONTINUE tapped on Home as END SHOWDOWN landed had found Home showing at
169:   // that moment (so nothing left it), then opened the ended Showdown's Career Start. Journey Entry calls it only after Terminal
170:   // Close itself holds the rivalry DELETED (a server read); it leaves for Home even when Home shows under the entry's layers.
171:   const endedNoticeShown=new Set();
172:   function ptcEndedNotice(rivalryId){const id=String(rivalryId||"");if(endedNoticeShown.has(id))return;endedNoticeShown.add(id);root.showAppNotice?.("This Showdown was ended for both players. Legacy keeps it as Ended early.","info",8000);}
173:   function ptcLeaveEnded(rivalryId){const held=ptcCurrentState();if(!held||held.phase!=="DELETED"||!rivalryId||held.rivalryId!==rivalryId)return false;ptcLeaveEndedShowdown(rivalryId,true);return true;}
174:   // Phoenix r100 FR4-02 (Fable FR4): the other phone's END SHOWDOWN can land while this phone has that Showdown's Career Start
175:   // open. Leaving for Home used to leave the panel itself open: hidden inside the Club screen (the next Showdown's Ball Game on
176:   // this page then showed the ended Showdown's Career Start) or, when the Club visuals had failed, still over Home on its
177:   // marble plate. It is closed here, with no read and no write, only while it belongs to this Showdown (the confirmed Setup's
178:   // rivalry, or none held any more). true when a Career Start was open.
179:   function ptcCloseCareerStart(rivalryId){
180:     try{
181:       const overlay=root.document?.getElementById("productionSharedCareerStartOverlay");if(!overlay||overlay.classList.contains("hidden"))return false;
182:       const setupRivalry=String(root.CareerModeProductionSharedShowdownSetup?.getState?.()?.rivalryId||"");if(setupRivalry&&rivalryId&&setupRivalry!==rivalryId)return false;
183:       const career=root.CareerModeProductionSharedCareerStart;if(typeof career?.closePanel==="function")career.closePanel();else overlay.classList.add("hidden");
184:       return true;
185:     }catch(_error){return false;}
186:   }
187:   function ptcLeaveEndedShowdown(rivalryId,fromEntry=false){
188:     // #1449 the Squad stage; E1 (2.4.0, Fable re-check 2) the Chamber Men stage, the roulette's panel and stage and the Prime
189:     // Pack takeover: each run on screen for this Showdown ends at once (no write after it) and its stage goes, so the notice
190:     // below and Home are never covered.
191:     for(const step of ["CareerModeSquadSheetStep","CareerModeChamberMenStep","CareerModeRosterRouletteStep","CareerModeIconGuessStep"])try{root[step]?.end?.(rivalryId);}catch(_error){}
192:     try{
193:       const home=root.document?.getElementById("mainMenu");
194:       const careerStartClosed=ptcCloseCareerStart(rivalryId);
195:       if(home&&!home.classList.contains("hidden")&&!fromEntry){if(careerStartClosed)ptcEndedNotice(rivalryId);return;}
196:       root.stopTransferTimerLoop?.();root.resetTransientSelectionOperations?.();root.resetNavigationState?.();
197:       if(typeof root.showScreen==="function")root.showScreen("mainMenu",false);else void root.navigateTo?.("mainMenu",{addToHistory:false});
198:       root.refreshMainMenuExperience?.();
199:       ptcEndedNotice(rivalryId);
200:     }catch(_error){}
201:   }
```
### lines 229-273
```javascript
229:   async function ptcRefreshNow(){
230:     const request=ptcRequest();if(!request)return ptcClear();
231:     // r79: a Showdown ended by the other manager (END SHOWDOWN) stays ended (a closed rivalry never reopens): no further read for it.
232:     // r86 (red team #6): the same holds for a verified CLOSED one. The Champion screen's 45 s timer wake re-read it (~320 billed/hour).
233:     const ended=ptcCurrentState();if(ended?.phase==="DELETED"||(ended?.phase==="CLOSED"&&ended.terminal===true&&ended.rivalryId===request.rivalryId))return ended;
234:     await ptcBootstrap();
235:     // r79: right after a delete and a new JOIN, the page's rivalry can already be the new Showdown while this Showdown's request
236:     // (the old one) is still on screen for a moment. That is not a failure to report: this page has moved on, and the next wake
237:     // (the save or rivalry change) refreshes the new one. A held RECOVERY_PENDING close keeps its witness.
238:     let context;try{context=await ptcResolveContext(request);}catch(error){if(error?.code==="TERMINAL_CLOSE_RIVALRY_REQUIRED"&&(ptcOnOtherRivalry(request)||ptcShellHasNoRivalry(request))){const held=ptcCurrentState();return held?.phase==="RECOVERY_PENDING"?held:ptcClear();}throw error;}
239:     if(ptcRequest()?.key!==request.key)return null;
240:     const endedBeforeRead=ptcEndedHeld(request);if(endedBeforeRead)return endedBeforeRead;
241:     const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
242:     if(ptcRequest()?.key!==request.key)return null;
243:     const endedDuringRead=ptcEndedHeld(request);if(endedDuringRead)return endedDuringRead;
244:     // H1017-1: an unresolved close holds its exact witness. A verified closed read of the same final facts resolves it here;
245:     // an open, mismatched or failed read keeps RECOVERY_PENDING so TRY CLOSING AGAIN stays bound to that witness.
246:     const held=ptcCurrentState();
247:     const deletedRead=terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed";
248:     const publishDeleted=()=>{try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcDeletedState(request,terminalRead));};
249:     if(held?.phase==="RECOVERY_PENDING"&&held.intent){
250:       // Codex #910: a pending close whose rivalry the other phone has since deleted (closed, no witness, so this close never
251:       // landed) is resolved as DELETED instead of being held and retried against a closed rivalry.
252:       if(deletedRead)return publishDeleted();
253:       if(terminalRead?.ok===true&&terminalRead.terminal===true&&ptcSameFinalResult(terminalRead,held.intent)){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
254:       return held;
255:     }
256:     if(terminalRead?.ok===true&&terminalRead.terminal===true){try{remoteApi?.forgetSession?.();}catch(_error){}return ptcPublish(request,ptcClosedState(request,terminalRead));}
257:     // r79: DELETE CURRENT SHOWDOWN on the other phone closed this rivalry without a terminal witness. This same read (no extra one)
258:     // says so; this page then lets the dead Showdown go like the CLOSE path does (session forgotten, drafts swept) and announces
259:     // DELETED, so the pair holds the rivalry as closed and the next JOIN is not blocked by the deleted Showdown.
260:     if(deletedRead)return publishDeleted();
261:     if(!terminalRead||terminalRead.ok!==true)ptcFail(terminalRead?.code||"TERMINAL_CLOSE_READ_FAILED",terminalRead?.message||"The Showdown's closed status could not be checked.");
262:     let final=finalApi.getState();if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.rivalryId!==request.rivalryId)final=await finalApi.refresh();
263:     if(ptcRequest()?.key!==request.key)return null;
264:     const endedDuringFinal=ptcEndedHeld(request);if(endedDuringFinal)return endedDuringFinal;
265:     if(!final||final.phase!=="FINAL_SEASON_RECONCILED"||final.finalSeasonReconciled!==true||final.rivalryId!==request.rivalryId)return ptcClear();
266:     const remote=ptcRemoteActive(context);
267:     if(!remote)return ptcPublish(request,{phase:"BLOCKED",rivalryId:request.rivalryId,terminal:false,finalReconciliation:ptcClone(final),message:"Final results are safe. Reconnect both players to close the Showdown.",canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
268:     const intent=protocol.prepare(final,{sessionId:remote.sessionId});
269:     const failed=automaticAttempts.get(ptcAutomaticKey(context))?.failed===true;
270:     const ready=ptcPublish(request,{phase:"READY",rivalryId:request.rivalryId,sessionId:remote.sessionId,terminal:false,intent:ptcClone(intent),automaticSaving:!failed,automaticCloseFailed:failed,canonicalStorageMutation:false,listPermissionRequired:false,billingRequired:false});
271:     ptcScheduleAutomaticClose(context);
272:     return ready;
273:   }
```
### lines 323-333
```javascript
323:   async function ptcClosedByRival(request,context,intent,result,generation){
324:     if(!PTC_RACE_CODES.has(ptcCode(result)))return null;
325:     try{
326:       const terminalRead=await provider.read({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,rivalryId:request.rivalryId,deviceId:context.deviceId,cryptoImpl:root.crypto});
327:       if(ptcStillCurrent(request,generation)&&terminalRead?.ok===true&&terminalRead.deleted===true&&terminalRead.rivalryState==="closed"){try{remoteApi?.forgetSession?.();}catch(_error){}ptcPublish(request,ptcDeletedState(request,terminalRead));return {ok:true,status:"deleted",rivalryId:request.rivalryId};}
328:       if(!ptcStillCurrent(request,generation)||terminalRead?.ok!==true||terminalRead.terminal!==true||!ptcSameFinalResult(terminalRead,intent))return null;
329:       try{remoteApi?.forgetSession?.();}catch(_error){}
330:       ptcPublish(request,ptcClosedState(request,terminalRead));
331:       return {ok:true,status:"replayed",replayed:true,closedByRival:true,rivalryId:request.rivalryId,sessionId:terminalRead.terminalWitness.sessionId,rivalryState:"closed",sessionState:"closed",rivalryRevision:terminalRead.rivalryRevision};
332:     }catch(_error){return null;}
333:   }
```
### lines 435-460
```javascript
435:   function ptcWake(event){
436:     ptcWatchPair();
437:     if(event?.type==="career-mode-save-library-authority-invalidated")return ptcClear();
438:     const request=ptcRequest();
439:     ptcWatchContext(request);
440:     if(!request){
441:       ptcClear();
442:       // After a reload the durable rivalry binding is only known once Connected Rivalry initializes; its state-change event wakes this module again.
443:       const api=ptcRivalryApi();if(!rivalryWakeRequested&&ptcShowdown()?.sharedJourney?.mode==="shared"&&api&&typeof api.initialize==="function"&&api.getState?.()?.initialized!==true){rivalryWakeRequested=true;rivalryRetryAt=Date.now();void Promise.resolve().then(()=>api.initialize()).catch(()=>{});}
444:       else ptcRetryUnavailableRivalry(api);
445:       return;
446:     }
447:     if(stateContextKey&&stateContextKey!==request.key)ptcClear();
448:     if(root.document?.visibilityState==="hidden")return;if(busy){if(event?.type==="career-mode-shared-wait-context-change")wakePending=true;return;}
449:     // r75: while the close is pending (FINAL RESULT READY TO CLOSE and the pending/blocked states) the partner may close at
450:     // any moment, so this check reads the rivalry root fresh instead of from the budget layer's quiet reuse.
451:     // r84 trim: a healthy context listener on the rivalry root (ptcWatchContext) delivers the partner's close at once, so the
452:     // fresh reads below run only while it is not confirmed (no listener, hidden page, dropped connection).
453:     const rootPath=`rivalries/${request.rivalryId}`,watched=Boolean(root.CareerModeFirestoreBudget?.contextHealthy?.(rootPath));
454:     if(["READY","RECOVERY_PENDING","BLOCKED"].includes(ptcCurrentState()?.phase)){if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
455:     // r84: between seasons nothing else re-reads the rivalry now that Final Reconciliation no longer loops, so the 60 s quiet reuse
456:     // could hold a partner's END SHOWDOWN for up to 75 s. A timer wake (no event) reads the rivalry root fresh at most every 45 s:
457:     // one extra read per 3 min per device, and the idle phone goes Home within ~45 s.
458:     else if(!event&&Date.now()-pollFreshAt>=POLL_FRESH_MS){pollFreshAt=Date.now();if(!watched)root.CareerModeFirestoreBudget?.wantFresh?.(rootPath);}
459:     void ptcRefresh();
460:   }
```

## FILE: js/productionSharedJourneyEntry.js (923 lines in total)
### lines 234-268
```javascript
234:   function closeEndedThenNew(){
235:     if(closeEndedPromise)return closeEndedPromise;
236:     closeEndedPromise=(async()=>{
237:       let state=null,result=null;
238:       let pair=null;
239:       try{
240:         // Loaded first so its CLOSED listener hears this close (Codex #904: it is let go right after, below).
241:         pair=await loadScript("persistent-pair","js/persistentNikDanielPair.js",()=>root.CareerModePersistentNikDanielPair);
242:         const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);
243:         if(!close||typeof close.refresh!=="function"||typeof close.close!=="function")throw new Error("Showdown close is unavailable.");
244:         close.install?.();
245:         state=close.getState?.()||null;
246:         if(!state||state.phase!=="CLOSED")state=await close.refresh();
247:         if(state&&state.phase==="READY")result=await close.close();
248:         else if(state&&state.phase==="RECOVERY_PENDING"&&typeof close.retry==="function")result=await close.retry();
249:         // Phoenix r100 FR4-03 (Fable FR4): the close was pending (BLOCKED, or a failed save) and a manager ended the Showdown
250:         // early (END SHOWDOWN) before this START: the read above finds it DELETED. It has ended for both players and is closed
251:         // for good, exactly what ptcClosedByRival answers as {ok:true,status:"deleted"} when the same END lands during the
252:         // close, so START goes on to the seasons screen instead of saying it could not be closed.
253:         const endedPhase=close.getState?.()?.phase;
254:         if(endedPhase!=="CLOSED"&&endedPhase!=="DELETED"&&result?.ok!==true){
255:           throw new Error(state&&state.phase==="BLOCKED"
256:             ?"This Showdown has ended. It closes when Daniel and Nik are both connected; nothing new was started."
257:             :(result&&result.message)||"This Showdown has ended but could not be closed. Nothing new was started.");
258:         }
259:       }catch(error){report("Could not close the ended Showdown",error);await openPersistentPairControls();return false;}
260:       // Codex #904 (P2): the pair keeps a CLOSED rivalry until Home is shown (the final screen still runs on it). This path leaves
261:       // for the seasons screen instead, so it lets the closed Showdown go now; otherwise START there would find it live again and
262:       // reopen the same screen. No read, no write.
263:       try{pair?.settleOnHome?.();}catch(_error){}
264:       const opened=seasonsHandOff?"seasons":typeof root.navigateTo==="function"?await root.navigateTo("createShowdown"):root.showScreen?.("createShowdown");
265:       return opened==="seasons"?opened:opened!==false;
266:     })().finally(()=>{closeEndedPromise=null;});
267:     return closeEndedPromise;
268:   }
```
### lines 685-712
```javascript
685:   function followClose(){
686:     watchEntryPair();const closed=closedHere();if(!closed)return;
687:     const careerStart=root.document?.getElementById("productionSharedCareerStartOverlay");
688:     if(NOT_CHAMPION_SCREENS.has(root.getActiveScreenName?.())||(careerStart&&!careerStart.classList.contains("hidden")))void openClosedShowdown();
689:     else if(closed===enteringRivalryId)championAfterEntryClosed(closed,root.CareerModePersistentNikDanielPair?.getState?.()||null);
690:   }
691:   // Phoenix r100 (B2, twotabs end-showdown, Gate seed 2540913475): CONTINUE tapped on Home just as the other phone's END
692:   // SHOWDOWN landed. Terminal Close had seen the Showdown DELETED (ended early) while Home showed, so it left nothing; the
693:   // resume found no season to continue, showdownClosedNow counts only a finished (CLOSED) Showdown, and Career Start opened for
694:   // the ended Showdown with nothing to take it away. Before (and right after) Career Start, an ended-early Showdown goes Home:
695:   // only when Terminal Close holds this Setup's rivalry DELETED from its own read. That read is made here only when Career Start
696:   // would be wrong or doubtful: this save already played a season, or the pair says this rivalry closed (the pair is never the
697:   // answer, only the reason to ask). A fresh Showdown's first Career Start reads nothing more. A finished (CLOSED) Showdown
698:   // keeps its Champion path above; History, Legacy and the totals are untouched (routing only).
699:   function endedHere(rivalryId){try{const t=root.CareerModeProductionSharedTerminalClose?.getState?.();return Boolean(validRivalry(rivalryId)&&t&&t.phase==="DELETED"&&t.rivalryId===rivalryId);}catch(_error){return false;}}
700:   async function leaveIfEnded(confirmed,mayRead){
701:     const rivalryId=String(confirmed?.rivalryId||"");if(!validRivalry(rivalryId))return false;
702:     let ended=endedHere(rivalryId);
703:     if(!ended&&mayRead){
704:       let doubt=localSeasonPlayed();try{doubt=doubt||pairSaysClosed(root.CareerModePersistentNikDanielPair?.getState?.(),rivalryId);}catch(_error){}
705:       if(doubt){try{const close=await loadScript("ssjr-production-terminal-close","js/productionSharedTerminalClose.js",()=>root.CareerModeProductionSharedTerminalClose);close.install?.();await close.refresh();}catch(_error){}ended=endedHere(rivalryId);}
706:     }
707:     if(!ended)return false;
708:     closePanel();try{root.CareerModeProductionSharedCareerStart?.closePanel?.();}catch(_error){}
709:     try{if(root.CareerModeProductionSharedTerminalClose?.leaveEnded?.(rivalryId))return true;}catch(_error){}
710:     if(typeof root.navigateTo==="function")await root.navigateTo("mainMenu",{addToHistory:false});
711:     return true;
712:   }
```

## FILE: js/chamberMenStep.js (732 lines in total)
### lines 45-45
```javascript
45:   function cmsEnded(){return runGen!==endGen;}
```
### lines 243-249
```javascript
243:   // E1: the partner ended this Showdown (Terminal Close). A run for another Showdown is left alone (false).
244:   function cmsEnd(rivalryId){
245:     const id=String(rivalryId||"").trim().toLowerCase();if(running&&id&&runRivalry&&id!==runRivalry)return false;
246:     endGen+=1;const play=playEnd,ask=askEnd;playEnd=null;askEnd=null;
247:     try{play?.();}catch(_error){}try{ask?.();}catch(_error){}
248:     cmsClose();return true;
249:   }
```

## FILE: js/iconGuessStep.js (433 lines in total)
### lines 32-32
```javascript
32:   function igsEnded(){return runGen!==endGen;}
```
### lines 201-207
```javascript
201:   // E1: the partner ended this Showdown (Terminal Close). A run for another Showdown is left alone (false).
202:   function igsEnd(rivalryId){
203:     const id=String(rivalryId||"").trim().toLowerCase();if(running&&id&&runRivalry&&id!==runRivalry)return false;
204:     endGen+=1;const play=playEnd,ask=askEnd;playEnd=null;askEnd=null;
205:     try{play?.();}catch(_error){}try{ask?.();}catch(_error){}
206:     igsClose();return true;
207:   }
```

## FILE: js/rosterRouletteStep.js (508 lines in total)
### lines 35-35
```javascript
35:   function rrsEnded(){return runGen!==endGen;}
```
### lines 486-492
```javascript
486:   // E1: the partner ended this Showdown (Terminal Close). A run for another Showdown is left alone (false).
487:   function rrsEnd(rivalryId){
488:     const id=String(rivalryId||"").trim().toLowerCase();if(running&&id&&runRivalry&&id!==runRivalry)return false;
489:     endGen+=1;const ask=askEnd,wake=endWake;askEnd=null;endWake=null;
490:     try{ask?.();}catch(_error){}try{wake?.();}catch(_error){}
491:     rrsClose();return true;
492:   }
```

## FILE: js/squadSheetStep.js (547 lines in total)
### lines 296-307
```javascript
296:   // Terminal Close calls this when the Showdown was ended (it then shows Showdown Home itself, so nothing here navigates).
297:   // Only the stage of that Showdown is taken down; the open screen resolves "end" (its rival listener stops), a LOCK not yet
298:   // sent is never sent, and the run resolves false so the next screen stays shut.
299:   function sqsEnd(rivalryId){
300:     const id=String(rivalryId||"").trim();
301:     if(id&&!sqsSameRivalry(id,stageRivalry))return false;
302:     endGen+=1;
303:     const open=pending;pending=null;
304:     try{open?.("end");}catch(_error){}
305:     sqsClose();
306:     return true;
307:   }
```

## FILE: js/productionSharedTransferChallenge.js (1203 lines in total)
### lines 1097-1107
```javascript
1097:   // F1 (fault suite): every season of this Showdown is accepted (or it is closed), so there is no Transfer Challenge left to
1098:   // start. With no view of its own the dashboard fell back to "START SEASON 1 TRANSFER CHALLENGE", a button that did nothing.
1099:   // It now says VIEW FINAL RESULT and opens the final season's results (Final Winner follows there), or the closed Showdown's
1100:   // Champion screen. Decided from what this page already holds (the season count, Terminal Close); no read.
1101:   function pstcShowdownComplete(){
1102:     try{
1103:       const closed=root.CareerModeProductionSharedTerminalClose?.getState?.();if(closed&&closed.phase==="CLOSED"&&closed.terminal===true)return true;
1104:       const rivalryId=String(pstcShowdown()?.sharedJourney?.rivalryId||pstcSetupState()?.rivalryId||""),progression=root.CareerModeProductionSharedMultiSeasonProgression?.getState?.();
1105:       return Boolean(rivalryId&&progression?.authoritative===true&&String(progression.rivalryId||"")===rivalryId&&progression.state?.terminal===true);
1106:     }catch(_error){return false;}
1107:   }
```

## FILE: js/sparkTerminalClose.js (106 lines in total)
### lines 81-88
```javascript
81:   async function stcFinalize(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
82:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
83:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);const authorized=stcEntitledRivalry(rivalryValue,operation.accountId);const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);
84:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return stcAccepted(operation,rivalryValue,progress.closedSessionRevision,true);}
85:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");const progressSacked=stcProgressSacked(progress),intentSacked=operation.intent.endedBy==="sacked"?operation.intent.sacked:null;if(progress.acceptedThroughSeason!==stcIntentEnd(operation.intent)||Boolean(progressSacked)!==Boolean(intentSacked)||(progressSacked&&(progressSacked.playerOne!==intentSacked.playerOne||progressSacked.playerTwo!==intentSacked.playerTwo))||progress.closedSessionRevision!==null||progress.managerTotals.playerOne!==operation.intent.managerTotals.playerOne||progress.managerTotals.playerTwo!==operation.intent.managerTotals.playerTwo)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");
86:     const sessionValue=stcSnapshotValue(await transaction.get(references.session));if(!sessionValue)stpFail("TERMINAL_CLOSE_SESSION_NOT_FOUND");const session=await sessionProtocol.verifySession(sessionValue,operation.rivalryId,operation.sessionId,operation.cryptoImpl);if(!session.members.includes(operation.accountId))stpFail("TERMINAL_CLOSE_SESSION_MEMBER_REQUIRED");if(session.data.state!=="active"||session.members.length!==2||authorized.some(id=>!session.members.includes(id)))stpFail("TERMINAL_CLOSE_SESSION_NOT_ACTIVE");
87:     const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),sessionData={...session.data,state:"closed",lastActivityAt:now,revokedAt:null};const nextSession=await sessionProtocol.buildEnvelope({sessionId:operation.sessionId,revision:sessionValue.revision+1,parentRevision:sessionValue.revision,priorContentHash:sessionValue.contentHash,updatedAt:now,accountId:operation.accountId,deviceId:operation.deviceId,data:sessionData,cryptoImpl:operation.cryptoImpl});const nextProgress={...stpClone(progress),closedSessionRevision:nextSession.revision};const rivalryData={...rivalryValue.data,connectionState:"closed",terminalProgress:nextProgress,terminalClose:stpClone(operation.intent)},nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,rivalryData,now);transaction.set(references.session,nextSession);transaction.set(references.rivalry,nextRivalry);return stcAccepted(operation,nextRivalry,nextSession.revision,false);
88:   });}
```

## FILE: firestore.terminal-close-production.fragment.rules (274 lines in total)
### lines 72-82
```
72:     // r89 Sacked: the Terminal Progress carries sacked:{playerOne,playerTwo} exactly when the season it accepts has a
73:     // sacked result (either manager); its bools equal the commit's. No further season is accepted after it. No extra read:
74:     // the commit is the one the progress step already gets. A committed result holds 'sacked' only as true (the commit
75:     // rules), so 'sacked' in a result is the tick. The progress record's own key is the guard: a Showdown nobody was
76:     // sacked in pays only the two key tests (the 1,000-expression budget of the last progress write).
77:     function ssjrTerminalSackedMatches(progress, commit) {
78:       return ('sacked' in progress)
79:         ? progress.sacked == {'playerOne': 'sacked' in commit.results.playerOne, 'playerTwo': 'sacked' in commit.results.playerTwo}
80:           && progress.sacked != {'playerOne': false, 'playerTwo': false}
81:         : !('sacked' in commit.results.playerOne) && !('sacked' in commit.results.playerTwo);
82:     }
```
### lines 233-273
```
233:     function ssjrTerminalValidCloseUpdate(rivalryId) {
234:       let before = resource.data;
235:       let after = request.resource.data;
236:       let priorProgress = before.data.terminalProgress;
237:       let progress = after.data.terminalProgress;
238:       let intent = after.data.terminalClose;
239:       let sessionAfter = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/sessions/$(intent.sessionId)).data;
240:       return rivalryId.matches('^pair_[0-9a-f]{64}$')
241:         && signedIn()
242:         && before.data.connectionState == 'active'
243:         && after.data.connectionState == 'closed'
244:         && ((after.revision == before.revision + 1) ? (ssjrTerminalFinalEnvelopeCas(before, after, 'rivalry', rivalryId)
245:         && after.data.diff(before.data).affectedKeys().hasOnly(['connectionState','terminalProgress','terminalClose'])
246:         && before.data.authorizedAccountIds is list
247:         && before.data.authorizedAccountIds.size() == 2
248:         && before.data.authorizedAccountIds[0] != before.data.authorizedAccountIds[1]
249:         && request.auth.uid in before.data.authorizedAccountIds
250:         && activeDevice(after.updatedByDeviceId)
251:         && after.updatedByAccountId == request.auth.uid
252:         && priorProgress.runtimeRevision == '1.9.1-r18'
253:         && (('sacked' in priorProgress)
254:           ? (intent.get('endedBy', null) == 'sacked' && intent.get('sacked', null) == priorProgress.sacked && intent.completedSeason == priorProgress.acceptedThroughSeason)
255:           : (priorProgress.acceptedThroughSeason == priorProgress.totalSeasons && !('endedBy' in intent) && !('sacked' in intent)))
256:         && priorProgress.closedSessionRevision == null
257:         && progress.diff(priorProgress).affectedKeys().hasOnly(['closedSessionRevision'])
258:         && progress.closedSessionRevision is int
259:         && progress.closedSessionRevision == sessionAfter.revision
260:         && ssjrTerminalValidIntent(rivalryId, intent)
261:         && intent.totalSeasons == priorProgress.totalSeasons
262:         && intent.managerTotals == priorProgress.managerTotals
263:         && sessionAfter.objectType == 'session'
264:         && sessionAfter.objectId == intent.sessionId
265:         && sessionAfter.data.rivalryId == rivalryId
266:         && sessionAfter.data.state == 'closed'
267:         && sessionAfter.updatedByAccountId == request.auth.uid
268:         && sessionAfter.updatedByDeviceId == after.updatedByDeviceId) : false);
269:     }
270:     function ssjrTerminalValidRivalryUpdate(rivalryId) {
271:       return (request.resource.data.data.connectionState == 'active' && ssjrTerminalValidProgressUpdate(rivalryId))
272:         || (request.resource.data.data.connectionState == 'closed' && ssjrTerminalValidCloseUpdate(rivalryId));
273:     }
```

(End of packet G14. Answer with the report only.)

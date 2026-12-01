# Fable 5.2 bounded hunt G10: Pairing, JOIN, sign-in/out and Remote Joining: one join, the right pair, never stuck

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
How the two phones find each other:
- **Permanent pairing:** Daniel's phone shows a code, Nik taps JOIN on Home (Home auto-JOIN polls every 20 s for at most 10 minutes); UNPAIR in Settings. Each account keeps a partner record and a pair link (js/persistentNikDanielPair.js).
- **A new Showdown:** Daniel taps START; Nik joins from the JOIN note (`pairWriteJoinNote`, `pairWatchJoinNote`). Remote Joining (js/sparkRemoteJoining.js) hosts and joins the private play session (`sessionOffers/current`, `sessions/{s}`) on a server-measured clock.
- **Waits:** Daniel's code wait, Nik's offer wait and Daniel's session wait wake from one wait listener; the timed checks stand down only while that listener is healthy and the last settled check is under 30 s old (#1620; FX4/FY3 fixes on the last look and the wake stamp).
- **JOIN with the network cut (#1591):** the same START tap is resent ONCE when the network is back, only for the Showdown the tap named.
- **Sign-in (W4, #1599):** the Firebase SDK's remembered persistence, set before any popup, failing closed; SIGN OUT in Settings > ACCOUNT drops the user and the live-game resume marker.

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
- Then one block per finding: ID (G10-01, G10-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **One join, the right pair.** Can a JOIN land twice, never land, or leave the two phones disagreeing (one paired and one not, joined to different Showdowns, Nik joined but Daniel still WAITING) after a double tap, the #1591 resend racing Nik's tap or the 20 s auto-JOIN, Daniel's reload as Nik joins, the code expiring at the same instant, or one phone offline?
2. **Waits end, never early, never never.** Can Daniel's code wait, Nik's offer wait or Daniel's session wait stop for good after the other side's move landed, or read without end (give reads per minute)? Trace `pairSyncWaitingPoll`, `pairWaitingPollTick`, `srjWatchForJoin`, `srjCheckForOffer`, `srjResumeWait` and the stand-down.
3. **Sessions.** Can the play session be ended under a live game (`srjEndHeldSession`, `srjCloseSession`, `srjRevokeSession`), left pending so every write is refused, or taken over by a stale offer? Is the session clock (`srjMeasureClock`, `srjServerNow`) used so a skewed phone still joins?
4. **Sign-in, SIGN OUT, UNPAIR.** Can a phone open signed in as the wrong manager, keep the old manager after SIGN OUT then sign-in as the other on the same device, or loop on Home with an expired 4-hour session and a remembered user? Can UNPAIR on one phone leave the other stuck (tile, JOIN note, waits, resume marker), or a leftover pairing block the next START?
5. **Rules.** Does the persistent-pair Rules fragment refuse a normal JOIN, join note, partner record, resent JOIN or UNPAIR?

## Known (do not report)
- FR3-01, FR3-02, FR3-03 FIXED #1678; FX4-02(a), FX4-03 (pair) FIXED #1684.
- Listed P3, after launch (do not report again): FR3-01b (hidden last-look cap counts from the start of the wait), FR3-05 (a tab kill between the first redeem and Nik's record write: PAIR AGAIN heals), FR3-06 (no SIGN OUT until online after an offline start), FR3-07 (rivalry.createdAt on the device clock), FY3-01 (first copy after a forgotten kept copy does not wake), FY3-02 (off-screen cap spends the look with no redraw), FX4-03 Remote Joining (a wake during a busy check recovers at the 30 s backstop), H3-03 (Home not held for the pair read on a boot without a live flag).
- FR3-04 and FR3-08: NOT A BUG (the tap's resend holds its note; pair-link-retry is unreachable).
- Home auto-JOIN polls every 20 s for at most 10 minutes; only Daniel starts a Showdown; anyone holding an unlocked, signed-in device plays as that manager (by design).
- iPhone Safari may clear the remembered sign-in after about a week unless the game is on the Home Screen (release note).
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/persistentNikDanielPair.js (756 lines in total)
### lines 141-207
```javascript
141:   function pairSyncWaitingPoll(){
142:     pairWaitWatch();
143:     const key=pairWaitingKey();if(!key){if(pairWaitKey)pairWaitEndedKey=pairWaitKey;pairWaitKey="";pairWaitSince=0;pairWaitLastLookKey="";pairWaitLastLookUntil=0;pairClearWaitingTimer();return;}
144:     if(key!==pairWaitKey){pairWaitKey=key;pairWaitSince=Date.now();pairWaitLastLookKey="";pairWaitLastLookUntil=0;}
145:     if(Date.now()>=pairWaitStopAt()){
146:       /* r100 B6 (Ironman reload at home-join): a code seen closed or expired gets ONE last look (the same two reads) before the
147:          poll stops, because Nik's JOIN closes the code: a reload (or any refresh) that read the pair link just before his join
148:          landed and the code just after it saw "pending" with a closed code and stopped for good, so Daniel sat on WAITING. */
149:       if(!pairWaitLastLookDue(key)){pairClearWaitingTimer();return;}
150:       /* FR3-01 (Fable FR3): the look's window runs only while a waiting screen is shown. Off it (tab hidden, another screen)
151:          the window starts again when it is shown, checked every 15 s with no read, for at most 30 min.
152:          FX4-02 (Fable FX4): counted from when the look came due on this page (the code's end, or this page's start for a code
153:          already seen closed); it was counted from when this page began waiting, so the page that made the code used most of
154:          the 30 min before the look was owed.
155:          r101 FY3-02 (Fable FY3): the cap used the look up with no redraw, so a page hidden past it still showed the code as
156:          waiting; now one more 15 s check (no read) follows and redraws it as expired, then the poll stops. */
157:       const shown=pairWaitScreenShown();
158:       if(!shown){pairWaitLastLookUntil=0;if(Date.now()-Math.max(pairWaitSince,pairWaitStopAt())>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();}}
159:       else if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
160:       if(shown&&Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
161:       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
162:       pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},shown?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS);pairWaitTimer?.unref?.();return;
163:     }
164:     if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
165:     const delay=Math.max(0,Math.min(Date.now()-pairWaitSince<PAIR_WAIT_WINDOW_MS?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS,pairWaitStopAt()-Date.now()));
166:     pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},delay);pairWaitTimer?.unref?.();
167:   }
168:   // r79 (Codex #901): however this device learns that Nik joined the rivalry it was waiting on (the poll, CHECK STATUS,
169:   // an identity or online refresh), Daniel goes on into the Showdown by himself once the refresh settles. Any other
170:   // settled state (a different rivalry, an error, still pending) drops the remembered wait.
171:   function pairContinueAfterWaitEnded(){if(!pairWaitEndedKey||state.busy)return;const key=pairWaitEndedKey;pairWaitEndedKey="";if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key)void Promise.resolve().then(pairAutoContinueAfterConnect).catch(()=>{});}
172:   async function pairWaitingPollTick(woken=false){
173:     if(pairWaitTicking){if(woken)pairWaitWokenAgain=true;return;}
174:     /* r87 Fable F4-04: the code just expired: redraw once (Home tile and panel say so), no read; the poll then stays stopped */
175:     if(pairWaitingKey()&&Date.now()>=pairWaitStopAt()&&!pairWaitLastLookDue(pairWaitingKey())){pairSetState({});return;}
176:     let lastLook=false;pairWaitTicking=true;
177:     try{
178:       const key=pairWaitingKey();
179:       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
180:       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
181:       /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads.
182:          FX4-03: any wake does (one skipped because the waiting screen is not shown, too); a wake that reads stamps it again below */
183:       if(woken)pairWaitCheckedAt=0;
184:       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
185:         pairWaitCheckedAt=Date.now();
186:         /* r100 B6: past the code's end this is the one last look. FR3-01: it is used up once its read has answered; a read that
187:            fails is tried again on the next check while the look's window lasts */
188:         if(Date.now()>=pairWaitStopAt())lastLook=true;
189:         // Same read as CHECK STATUS (pair link + rivalry); the panel is only re-rendered when the connection changed.
190:         // r87 Fable F3-04: only these two documents are read fresh, never every read of the page.
191:         const context=await pairResolveContext(),budget=root.CareerModeFirestoreBudget;if(typeof budget?.wantFresh==="function"){for(const ref of [pairLinkReference(context),pairRivalryReference(context,state.rivalryId)])if(typeof ref?.path==="string"&&ref.path)budget.wantFresh(ref.path);}
192:         const link=await pairReadPairLink(context);
193:         if(lastLook)pairWaitLastLookKey=key;
194:         if(pairWaitingKey()===key&&(!link||link.rivalryId!==state.rivalryId||link.connectionState!==state.connectionState)){
195:           await pairInitialize({force:true});
196:           // r79: Nik joined the very rivalry this device was waiting on, so Daniel goes on into the Showdown by himself.
197:           if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key){/* r79 PR3: a real first pairing: Daniel writes his partner record (this read just saw the rivalry ACTIVE with Nik in playerTwo; the write re-reads it) alongside the auto-continue, so the continue is never delayed by it. */const recording=pairRecordRealPairing(state.rivalryId,"playerOne");await pairAutoContinueAfterConnect();await recording;}
198:         }
199:       }
200:     }catch(_error){/* r100 B6 JOIN speed: a check that failed lets no timed check stand down */pairWaitCheckedAt=0;}
201:     finally{pairWaitTicking=false;}
202:     /* r100 B6: after the last look a code still waiting is drawn as expired (as the stop's redraw did) */
203:     if(lastLook&&pairWaitingKey()){pairSetState({});return;}
204:     /* r100 B6 JOIN speed: a wake that came while this check ran is answered now, not on the next timed check */
205:     if(pairWaitWokenAgain){pairWaitWokenAgain=false;if(pairWaitingKey()){pairClearWaitingTimer();void pairWaitingPollTick(true);return;}}
206:     pairSyncWaitingPoll();
207:   }
```
### lines 424-438
```javascript
424:   async function pairJoinPairing(capability,options={}){if(state.busy)return state;const active=pairAlreadyActiveState();if(active)return active;const action=pairBeginBusyAction();pairSetState({status:"joining",busy:true,message:"Joining Daniel's Showdown…"});let parsed=null,context=null,role=null,manager=null,binding=null,createdShell=null;const unpairedHere={seen:false,record:null};try{parsed=pairParsePlayerJoinCode(capability);context=await pairResolveContext();role=pairNormalizeManagerRole(options.managerRole||pairSelectedRole());manager=pairRequireCurrentIdentity(role);/* r79 PR3: a CMS17R- code is Daniel's first real pairing. Nik starts his real career (his marker) BEFORE redeeming, because the marker must name exactly his career index as it is now; afterwards the new Showdown is already in it. */if(role==="playerTwo")await pairRequireJoinAllowed(context,parsed,role);if(parsed.real&&role==="playerTwo"){/* Codex #903: the R prefix is only text, so the code is first checked joinable (the same capability read the redeem makes); a code that cannot be joined writes nothing, not even the marker. */await pairCheckJoinableBeforeMarker(context,parsed.rivalryId,role);await pairEnsureOwnMarkerBeforeRealJoin();}const knownSaveIds=role==="playerTwo"?await pairKnownSaveIds():null;binding=await pairProvisionJoinerBinding(context,role,parsed.totalRounds);if(knownSaveIds&&binding&&!knownSaveIds.has(binding.saveId))createdShell={saveId:binding.saveId,profileId:binding.profileId};const rivalryId=parsed.rivalryId,durableWitness=pairRedeemWhilePaired(context,role,parsed,pairCreateDurableRedemptionWitness(context,role,manager,rivalryId),unpairedHere);const result=await context.pairing.redeemPairing({user:context.user,firestore:context.services.firestore,firebaseSdk:context.services.firestoreSdk,identity:await context.pairing.getOrCreateDeviceIdentity({indexedDBImpl:root.indexedDB,cryptoImpl:root.crypto}),binding,capability:rivalryId,cryptoImpl:root.crypto,durableWitness});if(!result?.ok&&unpairedHere.seen)pairAdoptUnpairedHere(context,unpairedHere.record);if(!result?.ok)throw pairErrorWithCode(result?.code||"PERSISTENT_PAIR_JOIN_FAILED",result?.message||"The code could not be joined.");const link=result.durableWitness;if(!link?.ok||link.rivalryId!==result.rivalryId)throw pairErrorWithCode("PERSISTENT_PAIR_RECOVERY_FAILED","The players could not be connected with a lasting recovery link.");try{await pairAttachRecoveryPointer(context,binding,link.rivalryId);}catch(_error){}if(parsed.real&&role==="playerTwo"){pairRealRivalryId=link.rivalryId;await pairRecordRealPairing(link.rivalryId,role,context);}pairRequestDurableStorage();return pairSetState({status:"paired",initialized:true,busy:false,accountId:context.accountId,deviceId:context.deviceId,managerRole:role,managerId:manager.id,rivalryId:link.rivalryId,connectionState:"active",providerSaveId:link.providerSaveId,providerProfileId:link.providerProfileId,capability:null,message:`${manager.label} joined Daniel's Showdown. Continue Career when both players are ready.`});}catch(error){
425:     // BH-11 (#3): a lost acknowledgement can hide a join that did commit, and the retry then reads as "already used".
426:     const committed=await pairReadCommittedJoin(context,parsed,role);
427:     if(committed.link){const link=committed.link;if(manager&&binding&&binding.saveId===link.providerSaveId&&binding.profileId===link.providerProfileId){try{await pairAttachRecoveryPointer(context,binding,link.rivalryId);}catch(_error){}if(parsed.real&&role==="playerTwo"){pairRealRivalryId=link.rivalryId;await pairRecordRealPairing(link.rivalryId,role,context);}pairRequestDurableStorage();return pairSetState({status:"paired",initialized:true,busy:false,accountId:context.accountId,deviceId:context.deviceId,managerRole:role,managerId:manager.id,rivalryId:link.rivalryId,connectionState:"active",providerSaveId:link.providerSaveId,providerProfileId:link.providerProfileId,capability:null,message:`${manager.label} joined Daniel's Showdown. Continue Career when both players are ready.`});}action.refreshing=true;return await pairInitialize({force:true});}
428:     if(pairProviderConflictNeedsRefresh(error)){action.refreshing=true;return await pairInitialize({force:true});}
429:     // r87 Fable F4-08: a code the provider refused as no longer joinable (closed, used, expired, not found) is remembered on this
430:     // page, so Nik's JOIN tile stops pointing at it (no read).
431:     if(parsed&&committed.checked&&pairJoinRefusedCode(error)){pairRefusedJoinRivalryIds.add(parsed.rivalryId);pairNotifyPartner();}
432:     // BH-11 (#7): remove only the empty local copy this attempt created, and only when the join was definitely refused.
433:     if(createdShell&&committed.checked&&pairJoinFailureIsDefinitive(error)){try{await pairDeleteExactPreparedShell(context,role,createdShell.saveId,createdShell.profileId);}catch(_error){}}
434:     const failed=pairSetState({status:error?.code?.includes("SHARED_SHELL")?"save-required":"error",busy:false,message:pairContextualJoinMessage(error)});
435:     // r100 B6: the caller is told whether the provider answered with a refusal (dead code, Rules refusal) or the join was only
436:     // cut (network); the page state itself is unchanged, so a later state never carries it.
437:     return pairFreezeDeep({...failed,joinRefused:pairJoinRefusedCode(error)});
438:   }finally{action.release();}}
```
### lines 568-570
```javascript
568:   // Daniel's START for the permanent pair: the note names his own open pending rivalry with the invite's exact expiry. Its own
569:   // transaction (no reads when createPairing handed the expiry over). Rules refuse a same-rivalry rewrite inside 60 s.
570:   async function pairWriteJoinNote(options={}){const context=options.context||await pairResolveContext(),sdk=context.services.firestoreSdk,partner=pairPartnerRecordFor(context.accountId);if(!partner||partner.active!==true||partner.myRole!=="playerOne")return{ok:false,status:"not-paired"};const rivalryId=pairNormalizeRivalryId(options.rivalryId),totalSeasons=pairSeasonFromCapability(rivalryId),ref=pairInboxReference(context,partner.partnerAccountId);await sdk.runTransaction(context.services.firestore,async transaction=>{let expiresAt=Number.isFinite(options.expiresAtEpochMs)?sdk.Timestamp.fromMillis(options.expiresAtEpochMs):null;if(!expiresAt){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",rivalryId,"invites",rivalryId)),value=invite.exists()?invite.data():null;if(!pairIsEnvelopeValue(value,"invite",rivalryId)||value.data?.state!=="open"||value.data?.createdByAccountId!==context.accountId)throw pairErrorWithCode("JOIN_NOTE_INVITE_UNAVAILABLE","This connection code is no longer open.");expiresAt=value.data.expiresAt;}if(!(pairTimestampMillis(expiresAt)>Date.now()))throw pairErrorWithCode("JOIN_NOTE_EXPIRED","This connection code has already expired.");transaction.set(ref,{schemaVersion:1,rivalryId,totalSeasons,fromAccountId:context.accountId,createdAt:pairServerTime(sdk),expiresAt});});return{ok:true,status:"written",rivalryId,totalSeasons,partnerAccountId:partner.partnerAccountId};}
```
### lines 578-580
```javascript
578:   // Nik's note read: only for an active playerTwo partner record, only while visible, at most once per 30 s (a failed read
579:   // counts too). Never throws; the result is page memory that render and whichShowdownIsLive read without another read.
580:   async function pairReadJoinNote(options={}){let context;try{context=options.context||await pairResolveContext();}catch(_error){return joinNoteState;}const accountId=context.accountId,partner=pairPartnerRecordFor(accountId);if(!partner||partner.active!==true||partner.myRole!=="playerTwo"){if(joinNoteState.status!=="not-paired"||joinNoteState.accountId!==accountId){joinNoteState=pairFreezeDeep({status:"not-paired",accountId,note:null,code:null,checkedAt:0});pairScheduleJoinNoteExpiry();}return joinNoteState;}if(pairJoinNoteListening(accountId))return joinNoteState;/* the live listener already holds the server's copy */if(options.fresh!==true&&joinNoteState.accountId===accountId&&joinNoteState.checkedAt>0&&Date.now()-joinNoteState.checkedAt<JOIN_NOTE_MEMO_MS)return joinNoteState;/* Codex #903: an explicit tap (fresh) bypasses the memo; still one read in flight */if(joinNotePromise)return joinNotePromise;if(root.document?.visibilityState==="hidden")return joinNoteState;joinNotePromise=(async()=>{const ref=pairInboxReference(context,accountId),deliveries=joinNoteDeliveries;noteLastReadAt=Date.now();try{root.CareerModeFirestoreBudget?.wantFresh?.(ref.path);const note=await context.services.firestoreSdk.runTransaction(context.services.firestore,async transaction=>{const snapshot=await transaction.get(ref);return snapshot.exists()?pairParseJoinNote(snapshot.data(),partner.partnerAccountId):null;});/* Codex #1588: a listener delivery that landed while this read was out is newer: the read is dropped */if(joinNoteDeliveries!==deliveries)return joinNoteState;joinNoteState=pairFreezeDeep({status:"ready",accountId,note,code:null,checkedAt:Date.now()});}catch(error){if(joinNoteDeliveries!==deliveries)return joinNoteState;joinNoteState=pairFreezeDeep({status:"unavailable",accountId,note:null,code:error?.code||"JOIN_NOTE_UNAVAILABLE",checkedAt:Date.now()});}pairScheduleJoinNoteExpiry();pairNotifyPartner();return joinNoteState;})().finally(()=>{joinNotePromise=null;});return joinNotePromise;}
```
### lines 607-616
```javascript
607:   // Resolves true once the listener has delivered the note from the server (page memory is then current), false otherwise.
608:   function pairWatchJoinNote(options={}){if(typeof options.isHomeShown!=="function")return Promise.resolve(pairJoinNoteWatchStop());try{if(options.isHomeShown()===true)pairEndClosedOnHome();}catch(_error){}const now=Date.now(),resume=options.resume===true;if(!resume||!(noteVisitUntil>now))noteVisitUntil=now+JOIN_NOTE_WATCH_WINDOW_MS;noteWatch.isHomeShown=options.isHomeShown;noteWatch.until=noteVisitUntil;if(!pairJoinNoteWatchWanted())return Promise.resolve(pairJoinNoteWatchStop());
609:     if(noteWatch.mode==="listen"){pairJoinNoteWindowTimer();if(noteWatch.delivered)return Promise.resolve(true);if(noteWatch.attachTimer!==null){if(resume)return Promise.resolve("deferred");/* a tap or a new Home visit never waits for the deferred attach (Codex #907) */root.clearTimeout?.(noteWatch.attachTimer);noteWatch.attachTimer=null;void pairJoinNoteAttach();}}
610:     else if(noteWatch.mode==="fallback"){if(noteWatch.timer===null)pairJoinNoteFallbackTick();return Promise.resolve(false);}
611:     else{noteWatch.mode="listen";pairJoinNoteWindowTimer();const wait=resume?noteLastReadAt+JOIN_NOTE_MEMO_MS-now:0;
612:       // a tab return within 30 s of the last note read keeps page memory and attaches at the 30 s mark (if still wanted)
613:       if(wait>0&&typeof root.setTimeout==="function"){const seq=noteWatch.seq;noteWatch.attachTimer=root.setTimeout(()=>{if(noteWatch.seq!==seq)return;noteWatch.attachTimer=null;if(pairJoinNoteWatchWanted())void pairJoinNoteAttach();else pairJoinNoteWatchStop();},wait);noteWatch.attachTimer?.unref?.();return Promise.resolve("deferred");}
614:       void pairJoinNoteAttach();}
615:     if(!noteWatch.firstPromise||noteWatch.firstSeq!==noteWatch.seq){noteWatch.firstSeq=noteWatch.seq;noteWatch.firstPromise=new Promise(resolve=>{let done=false;const finish=value=>{if(done)return;done=true;resolve(value);};noteWatch.first=finish;if(typeof root.setTimeout==="function")root.setTimeout(()=>finish(false),JOIN_NOTE_FIRST_DELIVERY_MS);});}
616:     return noteWatch.firstPromise;}
```
### lines 631-649
```javascript
631:   // UNPAIR (Settings, r79 PR4: UNPAIR and PAIR AGAIN): active:false and updatedAt only. Blocked while a Showdown is in progress (Q2): an ACTIVE
632:   // rivalry, or a pending one whose code is still open, must be finished or deleted first.
633:   async function pairUnpair(){if(state.busy)throw pairErrorWithCode("PERSISTENT_PAIR_BUSY","The current Showdown connection is busy. Try again when the current action finishes.");const context=await pairResolveContext(),sdk=context.services.firestoreSdk;const result=await sdk.runTransaction(context.services.firestore,async transaction=>{
634:     const link=await transaction.get(pairLinkReference(context)),linked=link.exists()?link.data()?.data?.rivalryId:null;
635:     if(typeof linked==="string"&&/^pair_[0-9a-f]{64}$/.test(linked)){let connection=null,open=false;/* Codex #903: fail closed. If the linked Showdown cannot be read, nothing is unpaired. */try{const rivalry=await transaction.get(pairRivalryReference(context,linked));connection=rivalry.exists()?rivalry.data()?.data?.connectionState??null:null;if(connection==="pending-pair"){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",linked,"invites",linked)),value=invite.exists()?invite.data():null,expires=pairTimestampMillis(value?.data?.expiresAt);/* Codex #908: this clock may be ahead of the server */open=value?.data?.state==="open"&&Number.isFinite(expires)&&expires>Date.now()-PAIR_CLOCK_MARGIN_MS;}}catch(_error){throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_UNVERIFIED","The current Showdown could not be checked, so nothing was unpaired. Try again when you are online.");}
636:       if(connection==="active"||(connection==="pending-pair"&&open))throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_BLOCKED","Finish or end the current Showdown before you unpair.");}
637:     const ref=pairPartnerReference(context),snapshot=await transaction.get(ref);
638:     if(!snapshot.exists())return{ok:true,status:"not-paired",record:null};
639:     const raw=snapshot.data(),record=pairParsePartnerRecord(raw,context.accountId);
640:     if(record.active!==true)return{ok:true,status:"already-unpaired",record};
641:     /* Codex #904 pairing audit: Nik's own link still names the last Showdown while Daniel's next code waits in his mailbox, and a
642:        second Nik browser could redeem it meanwhile. UNPAIR waits for that code too (only here: up to three reads, only on UNPAIR). */
643:     if(record.myRole==="playerTwo"){let waiting=false;try{const inbox=await transaction.get(pairInboxReference(context,context.accountId)),note=inbox.exists()?pairParseJoinNote(inbox.data(),record.partnerAccountId):null;
644:       if(note&&note.rivalryId!==linked&&note.expiresAtEpochMs>Date.now()-PAIR_CLOCK_MARGIN_MS){const rivalry=await transaction.get(pairRivalryReference(context,note.rivalryId));if(rivalry.exists()&&rivalry.data()?.data?.connectionState==="pending-pair"){const invite=await transaction.get(sdk.doc(context.services.firestore,"rivalries",note.rivalryId,"invites",note.rivalryId)),value=invite.exists()?invite.data():null,expires=pairTimestampMillis(value?.data?.expiresAt);waiting=value?.data?.state==="open"&&Number.isFinite(expires)&&expires>Date.now()-PAIR_CLOCK_MARGIN_MS;}}}
645:       catch(_error){throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_UNVERIFIED","The current Showdown could not be checked, so nothing was unpaired. Try again when you are online.");}
646:       if(waiting)throw pairErrorWithCode("PERMANENT_PARTNER_UNPAIR_BLOCKED","Daniel's next Showdown is waiting for you. Join it, or wait until its code expires, before you unpair.");}
647:     transaction.set(ref,{...raw,active:false,updatedAt:pairServerTime(sdk)});
648:     return{ok:true,status:"unpaired",record:pairFreezeDeep({...record,active:false})};});
649:     partnerState=pairFreezeDeep({status:result.record?"ready":"none",accountId:context.accountId,record:result.record,code:null,checkedAt:Date.now()});joinNoteState=pairFreezeDeep({status:"not-paired",accountId:context.accountId,note:null,code:null,checkedAt:0});pairSetPartnerSide("not-paired",context.accountId,null);pairRealRivalryId=null;pairScheduleJoinNoteExpiry();pairNotifyPartner();return{ok:true,status:result.status};}
```

## FILE: js/sparkRemoteJoining.js (843 lines in total)
### lines 133-153
```javascript
133:   async function srjMeasureClock(user){
134:     srjClockTriedAt=srjSteadyNow()??Date.now();let measured=false;
135:     try{
136:       const sent=Date.now(),token=await user.getIdTokenResult(true),got=Date.now();
137:       const issued=Date.parse(String(token&&token.issuedAtTime||""));
138:       if(Number.isFinite(issued)&&issued>0&&got>=sent&&got-sent<30000){
139:         const server=issued+(issued%1000===0?500:0);
140:         srjClock={known:true,offsetMs:server-Math.round((sent+got)/2),at:got,steadyAt:srjSteadyNow()||0};measured=true;
141:       }
142:     }catch(_error){}
143:     srjClockFailed=!measured;
144:   }
145:   async function srjServerNow(user){
146:     if(user)srjClockUser=user;
147:     if(srjClock.known&&Math.abs(Date.now()-srjClock.at)<SRJ_CLOCK_REFRESH_MS&&!srjClockDrifted())return Date.now()+srjClock.offsetMs;
148:     if(!srjClockMeasure&&!srjClockHeldOff()&&user&&typeof user.getIdTokenResult==="function"){const run=srjMeasureClock(user);srjClockMeasure=run;run.finally(()=>{if(srjClockMeasure===run)srjClockMeasure=null;}).catch(()=>{});}
149:     // A write waits at most 8 s for the measure (Auth's own timeout is ~30 s and would end on the old offset anyway); a measure
150:     // that lands later still updates the offset for the writes after it.
151:     if(srjClockMeasure){const measure=srjClockMeasure.catch(()=>{});if(typeof root.setTimeout==="function"){let timer=null;await Promise.race([measure,new Promise(resolve=>{timer=root.setTimeout(resolve,SRJ_CLOCK_WAIT_MS);})]);try{root.clearTimeout?.(timer);}catch(_error){}}else await measure;}
152:     return Date.now()+(srjClock.known?srjClock.offsetMs:0);
153:   }
```
### lines 170-179
```javascript
170:   async function srjEndHeldSession(){
171:     if(!srjHeldSessionReplaceable())return {ok:false,code:"REMOTE_JOINING_SESSION_ALREADY_HELD",message:"The current connection cannot be replaced right now."};
172:     let context;
173:     try{context=await srjResolveContext();}
174:     catch(error){const message=`${srjPlain(error,"Could not check the connection.")} Your current connection was kept.`;srjSetState({status:"error",busy:false,message});return {ok:false,code:error&&error.code||"REMOTE_JOINING_REPLACE_FAILED",message};}
175:     if(!srjPendingContextMatches(context)){const message="The current private session belongs to a different Google account, browser or Showdown, so it was not replaced.";srjSetState({status:"error",busy:false,message});return {ok:false,code:"REMOTE_JOINING_REPLACE_CONTEXT_CHANGED",message};}
176:     const result=srjState.sessionState==="active"?await srjCloseSession():await srjRevokeSession();
177:     if(!result||result.ok!==true)return result||{ok:false,code:"REMOTE_JOINING_REPLACE_FAILED",message:"Could not end the connection. Try again."};
178:     return srjSessionBlocksStart()?{ok:false,code:"REMOTE_JOINING_SESSION_ALREADY_HELD",message:"Could not end the connection. Try again."}:{ok:true};
179:   }
```
### lines 207-277
```javascript
207:   async function srjAttemptPending(context){
208:     const action=srjState.pendingAction;
209:     const sessionId=srjState.sessionId;
210:     if(!action||!sessionId)return {ok:false,code:"REMOTE_JOINING_RECOVERY_REQUIRED",message:"No unresolved private-session operation is waiting for retry."};
211:     if(!srjPendingContextMatches(context)){
212:       srjSetState({status:"recovery-pending",busy:false,capabilityCopyAllowed:false,message:"You are signed in differently from the last try. Sign back in with the same Google account on the same device, then tap RETRY. Your Showdown was not changed."});
213:       return {ok:false,code:"REMOTE_JOINING_RECOVERY_CONTEXT_CHANGED",message:"You are signed in differently from the last try. Sign back in with the same Google account on the same device, then tap RETRY. Your Showdown was not changed.",recoverable:true,pendingAction:action};
214:     }
215:     srjSetState({status:`retrying-${action}`,busy:true,capabilityCopyAllowed:false,message:"Connecting again…"});
216:     try{
217:       let result;
218:       if(action==="host")result=await context.protocol.openSession({...await srjWriteOptions(context,sessionId),ttlMs:SRJ_HOST_TTL_MS});
219:       else if(action==="join")result=await context.protocol.joinSession(await srjWriteOptions(context,sessionId));
220:       else if(action==="close")result=await context.protocol.closeSession(await srjWriteOptions(context,sessionId));
221:       else throw srjError("REMOTE_JOINING_RECOVERY_ACTION_INVALID","The unresolved private-session action is invalid.");
222:       if(!result||result.ok!==true)throw srjError(result&&result.code||"REMOTE_JOINING_RECOVERY_FAILED",srjFailureMessage(result,"Private session recovery could not be confirmed."));
223:       if(action==="host"){srjAcceptResult(result,context,"host",result.replayed?"Private session recovery confirmed your original host code. No duplicate session was created.":"Private session is open. Share the full code directly with the other paired manager. It is kept only in this page's memory.");srjWatchForJoin(result.sessionId);}
224:       else if(action==="join")srjAcceptResult(result,context,"peer",result.replayed?"Private session recovery confirmed the original join with the same code.":"Private session is active with exactly the two paired rivalry accounts.");
225:       else srjAcceptResult(result,context,srjState.role||"member",result.replayed?"Private session recovery confirmed the original close with the same code.":"Private session is closed for good. Its code stays in page memory only until you forget it or reload.");
226:       return result;
227:     }catch(error){
228:       if(srjIsAmbiguousFailure(error))return srjPendingFailure(error,action);
229:       return srjClearRejectedPending(error,action);
230:     }
231:   }
232:   function srjHostWaitingForJoin(sessionId){return Boolean(sessionId&&srjState.sessionId===sessionId&&srjState.role==="host"&&srjState.sessionState==="open"&&!srjState.pendingAction&&!srjExpiredByClock());}
233:   function srjWatchForJoin(sessionId,startedAt=Date.now(),generation=srjWaitGeneration){
234:     if(!root.document||typeof root.setTimeout!=="function"||!srjHostWaitingForJoin(sessionId))return false;
235:     if(srjJoinWatchTimer!==null){if(srjJoinWatchSessionId===sessionId)return false;if(typeof root.clearTimeout==="function")root.clearTimeout(srjJoinWatchTimer);}
236:     srjJoinWatchSessionId=sessionId;
237:     const timer=root.setTimeout(async()=>{
238:       if(srjJoinWatchTimer!==timer)return;
239:       srjJoinWatchTimer=null;srjJoinWatchSessionId=null;
240:       if(generation!==srjWaitGeneration||!srjHostWaitingForJoin(sessionId)){srjWatchJoinWait(sessionId,generation);return;}
241:       if(Date.now()-startedAt>SRJ_JOIN_WATCH_LIMIT_MS){srjPauseWait();srjWatchJoinWait(sessionId,-1);return;}
242:       const watched=srjWatchJoinWait(sessionId,generation),standDown=Date.now()-srjJoinCheckedAt<SRJ_WAIT_BACKSTOP_MS&&srjWatchHealthy(watched);
243:       if(!standDown&&!srjState.busy&&srjJoinWaking!==generation&&root.document.visibilityState!=="hidden"){
244:         await srjCheckForJoin(sessionId,generation);
245:       }
246:       if(generation===srjWaitGeneration&&srjWatchForJoin(sessionId,startedAt,generation))return;
247:       srjWatchJoinWait(sessionId,generation);
248:     },SRJ_JOIN_WATCH_MS);
249:     srjJoinWatchTimer=timer;
250:     srjWatchJoinWait(sessionId,generation);
251:     return true;
252:   }
253:   /* r100 B6 JOIN speed: one join check at a time for the same wait (a wake during a check runs one more right after it). A check
254:      of a retired wait (the page woke, a new window began) is never waited for: the new wait checks at once, as before. */
255:   let srjJoinCheck=null;
256:   function srjCheckForJoin(sessionId,generation){
257:     const running=srjJoinCheck;
258:     if(running&&running.generation===generation&&running.sessionId===sessionId){running.again=true;return running.promise;}
259:     const run={sessionId,generation,again:false,promise:null};srjJoinCheck=run;
260:     run.promise=(async()=>{try{do{run.again=false;await srjCheckForJoinOnce(sessionId,generation);}while(run.again&&srjJoinCheck===run&&generation===srjWaitGeneration&&!srjState.busy&&!srjState.waitRetry&&srjHostWaitingForJoin(sessionId));}finally{if(srjJoinCheck===run)srjJoinCheck=null;}})();
261:     return run.promise;
262:   }
263:   async function srjCheckForJoinOnce(sessionId,generation){
264:     /* r100 B6 JOIN speed: only a check that read the session lets the timed checks stand down (a failed read checks again on the next 4 s check) */
265:     let settled=false;const wakes=srjJoinWakes;
266:     try{
267:       root.CareerModeFirestoreBudget?.wantFresh?.();
268:       const context=await srjResolveContext();
269:       if(generation!==srjWaitGeneration||!srjPendingContextMatches(context)||!srjHostWaitingForJoin(sessionId))return;
270:       const result=await context.protocol.readSession(srjOperationOptions(context,sessionId));
271:       /* FR3-03 (Fable FR3): a join it read but could not take now (busy) is not settled: the next 4 s check reads again */
272:       const read=Boolean(result&&result.ok===true),take=read&&result.state!=="open"&&generation===srjWaitGeneration&&srjHostWaitingForJoin(sessionId)&&!srjState.busy;
273:       settled=read&&(result.state==="open"||take);
274:       if(take)srjAcceptResult(result,context,"host",result.state==="active"?"The other manager joined. Private session is active with exactly the two paired rivalry accounts.":`Private session refreshed at revision ${result.revision}.`);
275:     }catch(_error){}
276:     finally{srjJoinCheckedAt=settled&&wakes===srjJoinWakes?Date.now():0;}
277:   }
```
### lines 313-328
```javascript
313:   async function srjJoinSession(value,options={}){
314:     if(srjReplaceAction)return srjReplaceBusy();
315:     if(srjSessionBlocksStart()){
316:       // BH-11 (#1): only an ACTIVE session may be ended to join a fresh code; an OPEN hosted one keeps the existing guard.
317:       if(!(options&&options.replaceCurrent===true)||!srjHeldSessionReplaceable()||srjState.sessionState!=="active")return {ok:false,code:"REMOTE_JOINING_SESSION_ALREADY_HELD",message:"Finish or end the current connection first."};
318:       srjReplaceAction=(async()=>{
319:         let nextSessionId;
320:         try{const deps=await srjEnsureDependencies();nextSessionId=deps["standard-auth-session"].normalizeSessionId(value);}
321:         catch(error){const message=`${srjPlain(error,"That code does not work. Check it and try again.")} Your current connection was kept.`;srjSetState({status:"error",busy:false,message});return {ok:false,code:error&&error.code||"REMOTE_JOINING_JOIN_FAILED",message};}
322:         if(nextSessionId===srjState.sessionId){const message="This phone is already in that private session.";srjSetState({message});return {ok:false,code:"REMOTE_JOINING_SAME_SESSION",message};}
323:         const ended=await srjEndHeldSession();return ended.ok?await srjStartJoin(value):ended;
324:       })().finally(()=>{srjReplaceAction=null;});
325:       return srjReplaceAction;
326:     }
327:     return srjStartJoin(value);
328:   }
```
### lines 371-386
```javascript
371:   async function srjCloseSession(){
372:     const remembered=srjState.sessionId;
373:     if(!remembered)return {ok:false,code:"REMOTE_JOINING_SESSION_REQUIRED",message:"There is no code to use yet."};
374:     if(srjState.pendingAction)return {ok:false,code:"REMOTE_JOINING_RECOVERY_PENDING",message:"Resolve the pending operation before closing the session."};
375:     if(srjState.sessionState!=="active")return {ok:false,code:"REMOTE_JOINING_CLOSE_NOT_ACTIVE",message:"There is no connection to end."};
376:     try{
377:       const context=await srjResolveContext();
378:       srjSetState({status:"closing",busy:true,accountId:context.accountId,deviceId:context.deviceId,pendingAction:"close",capabilityCopyAllowed:false,message:"Ending the connection…"});
379:       return await srjAttemptPending(context);
380:     }catch(error){
381:       if(srjState.pendingAction==="close"&&srjIsAmbiguousFailure(error))return srjPendingFailure(error,"close");
382:       if(srjState.pendingAction==="close")return srjClearRejectedPending(error,"close");
383:       srjSetState({status:"error",busy:false,message:`${srjPlain(error,"Could not end the connection. Try again.")}`});
384:       return {ok:false,code:error&&error.code||"REMOTE_JOINING_CLOSE_FAILED",message:srjPlain(error,"Could not end the connection. Try again.")};
385:     }
386:   }
```
### lines 425-432
```javascript
425:   function srjOfferWake(generation){
426:     srjOfferWakes+=1;
427:     /* FR3-03: a wake while busy cannot check now; it lets no timed check stand down, so the next 3 s check reads */
428:     if(generation===srjWaitGeneration&&srjState.busy)srjOfferCheckedAt=0;
429:     if(generation!==srjWaitGeneration||srjState.busy||srjState.auto!=="waiting"||srjState.waitRetry||srjHasNonterminalSession())return;
430:     srjOfferWaking=generation;
431:     void srjCheckForOffer(generation).finally(()=>{if(srjOfferWaking===generation)srjOfferWaking=null;if(generation===srjWaitGeneration)srjWatchOfferWait(generation);});
432:   }
```
### lines 516-579
```javascript
516:   function srjCheckForOffer(generation){
517:     const running=srjOfferCheck;
518:     if(running&&running.generation===generation){running.again=true;return running.promise;}
519:     const run={generation,again:false,promise:null};srjOfferCheck=run;
520:     run.promise=(async()=>{try{do{run.again=false;await srjCheckForOfferOnce(generation);}while(run.again&&srjOfferCheck===run&&generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession());}finally{if(srjOfferCheck===run)srjOfferCheck=null;}})();
521:     return run.promise;
522:   }
523:   async function srjCheckForOfferOnce(generation){
524:     /* r100 B6 JOIN speed: only a check that found nothing to do lets the timed checks stand down. A failed read, or an offer it
525:        could not join (another tab of this phone joined it a moment earlier), is checked again on the next 3 s check as before:
526:        the listener wakes only on a change, and none may come. */
527:     let settled=false;const wakes=srjOfferWakes;
528:     try{
529:       const context=await srjResolveContext(),offer=await srjReadOffer(context);
530:       /* FR3-03 (Fable FR3): only "no offer to join" settles; an offer this wait could not take now (busy) is checked again */
531:       const joinable=Boolean(offer&&offer.hostAccountId!==context.accountId&&offer.expiresAtEpochMs>srjClockNow()+SRJ_OFFER_MIN_LIFE_MS);
532:       if(generation===srjWaitGeneration&&joinable&&srjState.auto==="waiting"&&!srjState.waitRetry&&!srjState.busy&&!srjHasNonterminalSession()){
533:         const adopted=await srjAdopt(context,offer.sessionId,"peer",true,generation);
534:         if(adopted){settled=true;srjSetState({auto:null,waitRetry:false});return;}
535:       }else settled=!joinable;
536:     }catch(_error){}
537:     finally{srjOfferCheckedAt=settled&&wakes===srjOfferWakes?Date.now():0;}
538:   }
539:   function srjWaitForOffer(startedAt=Date.now(),generation=srjWaitGeneration){
540:     srjStopOfferWait();
541:     if(typeof root.setTimeout!=="function")return;
542:     const timer=root.setTimeout(async()=>{
543:       if(srjOfferTimer!==timer)return;
544:       srjOfferTimer=null;
545:       if(generation!==srjWaitGeneration||srjHasNonterminalSession()||srjState.auto!=="waiting"){srjWatchOfferWait(generation);return;}
546:       if(Date.now()-startedAt>SRJ_OFFER_POLL_LIMIT_MS){srjPauseWait();srjWatchOfferWait(generation);return;}
547:       const watched=srjWatchOfferWait(generation),standDown=Date.now()-srjOfferCheckedAt<SRJ_WAIT_BACKSTOP_MS&&srjWatchHealthy(watched);
548:       if(!standDown&&!srjState.busy&&srjOfferWaking!==generation&&(!root.document||root.document.visibilityState!=="hidden"))await srjCheckForOffer(generation);
549:       if(generation===srjWaitGeneration&&!srjHasNonterminalSession()&&srjState.auto==="waiting")srjWaitForOffer(startedAt,generation);
550:       else srjWatchOfferWait(generation);
551:     },SRJ_OFFER_POLL_MS);
552:     srjOfferTimer=timer;
553:     srjWatchOfferWait(generation);
554:   }
555:   // JOB-1 F2: a wake or retry owns one immediate read and a new ten-minute window. Retired callbacks cannot re-arm it.
556:   // Codex #974: an offer publish retry whose own window ran out while asleep gets a fresh window too.
557:   function srjResumeWait(){
558:     if(srjResumePromise)return srjResumePromise;
559:     if(root.document?.visibilityState==="hidden"||srjState.busy||srjState.pendingAction||srjAutoPromise)return Promise.resolve(false);
560:     if(srjConnectReadPending)return srjAutoConnect();
561:     const sessionId=srjHostWaitingForJoin(srjState.sessionId)?srjState.sessionId:null;
562:     if(!sessionId&&(srjState.auto!=="waiting"||srjHasNonterminalSession()))return Promise.resolve(false);
563:     const generation=++srjWaitGeneration,startedAt=Date.now();
564:     srjStopOfferWait();
565:     if(srjJoinWatchTimer!==null&&typeof root.clearTimeout==="function")root.clearTimeout(srjJoinWatchTimer);
566:     srjJoinWatchTimer=null;srjJoinWatchSessionId=null;
567:     srjSetState({waitRetry:false});
568:     srjResumePromise=(async()=>{
569:       if(sessionId){
570:         await srjCheckForJoin(sessionId,generation);
571:         if(generation===srjWaitGeneration){srjWatchForJoin(sessionId,startedAt,generation);if(srjHostWaitingForJoin(sessionId)&&srjOfferConfirmed!==sessionId&&(!srjPublishRetry||Date.now()-srjPublishRetry.startedAt>SRJ_OFFER_POLL_LIMIT_MS)&&srjPermanentlyPaired())srjRetryOfferPublish(sessionId);}
572:       }else{
573:         await srjCheckForOffer(generation);
574:         if(generation===srjWaitGeneration&&srjState.auto==="waiting"&&!srjHasNonterminalSession())srjWaitForOffer(startedAt,generation);
575:       }
576:       return true;
577:     })().finally(()=>{srjResumePromise=null;});
578:     return srjResumePromise;
579:   }
```

## FILE: js/onlinePlayerIdentity.js (199 lines in total)
### lines 104-116
```javascript
104: function watchAccountSignOut(account){if(accountSignOutWatched||typeof account?.subscribe!=='function')return;accountSignOutWatched=true;const seen=a=>a&&a.initialized===true&&a.signedIn===true&&a.accountId?a.accountId:null;accountSeenId=seen(account.getState?.());account.subscribe(next=>{if(!next||next.initialized!==true)return;const before=accountSeenId;accountSeenId=seen(next);/* only a change of the account this tab was playing as: it signed out, or another one signed in */if(accountSignOutReloading||!state.accountId||!before||before!==state.accountId||accountSeenId===before)return;accountSignOutReloading=true;try{root.sessionStorage?.removeItem("careerModeShowdown.liveGame.v1");}catch(_){}root.location?.reload?.();});}
105: async function resolveSignedInOnlineIdentity(){const deps=await resolveOnlineDependencies();await deps.account.initialize();watchAccountSignOut(deps.account);const accountState=deps.account.getState();if(!accountState?.connected||!accountState.accountId)return{deps,accountState:null};await deps.pairing.initialize();return{deps,accountState,pairingState:deps.pairing.getState()};}
106: async function initializeOnlineIdentity(force=false){if(initPromise&&!force)return initPromise;configureOnlineProductSurface();prepareOnlineSettingsSurface();initPromise=(async()=>{if(!onlineConnectivityAvailable())return setOnlineIdentityState({status:"offline",initialized:true,busy:false,online:false,accountId:null,managerId:null,managerLabel:null,registered:false,message:"You are offline. Turn on Wi-Fi or mobile data, then tap TRY AGAIN. Your career is safe."});setOnlineIdentityState({status:"connecting",busy:true,online:true,message:"Connecting…"});try{const {accountState,pairingState}=await resolveSignedInOnlineIdentity();if(!accountState)return setOnlineIdentityState({status:"signed-out",initialized:true,busy:false,online:true,accountId:null,managerId:null,managerLabel:null,deviceId:null,registered:false,message:"Your Showdowns and History are kept with your Google account."});if(!pairingState?.registered)return setOnlineIdentityState({status:"device-error",initialized:true,busy:false,accountId:accountState.accountId,registered:false,message:pairingState?.message||"This browser could not be prepared."});const stored=await readRole(),selected=stored?.accountId===accountState.accountId?resolveOnlineManager(stored.managerId):null;if(!selected){gateOpen=true;return setOnlineIdentityState({status:"choose-manager",initialized:true,busy:false,accountId:accountState.accountId,deviceId:pairingState.deviceId,registered:true,message:"Choose your player."});}return setOnlineIdentityState({status:"ready",initialized:true,busy:false,accountId:accountState.accountId,managerId:selected.id,managerLabel:selected.label,deviceId:pairingState.deviceId,registered:true,message:`Welcome ${selected.label}.`});}catch(error){return setOnlineIdentityState({status:"error",initialized:true,busy:false,message:error?.message||"Your player could not be prepared."});}})().finally(()=>{initPromise=null;});return initPromise;}
107: // Studio Z6: a sign-in that never settles (popup closed elsewhere, blocked, or a slow start) left the gate on "Opening Google
108: // sign-in…" with no button. After SIGN_IN_WAIT_MS the gate offers SIGN IN again; a late result still lands. A failed or
109: // cancelled popup now shows its own reason instead of being dropped.
110: const SIGN_IN_WAIT_MS=20000;let signInAttempt=0;
111: // r100 W4 (Nik 2026-11-24: "The phone remembers sign in", SIGN OUT must still end it): Firebase's own signOut clears the remembered
112: // sign-in on this device; then the page starts again signed out, so no listener, cache or Showdown memory of the account is left
113: // (the live-game resume marker is dropped first, so the fresh start lands on Home). Pairing, History and Showdowns stay with the
114: // Google account; signing in again is one tap. A sign-out that fails keeps the page as it is, with the account's own message.
115: async function signOutOnlineIdentity(){if(state.busy||!state.accountId)return state;setOnlineIdentityState({busy:true,message:"Signing out…"});let out=null;accountSignOutReloading=true;try{const d=await resolveOnlineDependencies();out=await d.account.signOut();}catch(_error){out=null;}if(out&&out.signedIn===false&&out.status==="signed-out"){try{root.sessionStorage?.removeItem("careerModeShowdown.liveGame.v1");}catch(_){}root.location?.reload?.();return setOnlineIdentityState({status:"signed-out",busy:true,accountId:null,managerId:null,managerLabel:null,registered:false,message:out.message});}accountSignOutReloading=false;return setOnlineIdentityState({busy:false,message:out?.message||"Sign-out could not be completed."});}
116: async function signInOnlineIdentity(){gateOpen=true;const attempt=++signInAttempt;setOnlineIdentityState({status:"signing-in",busy:true,message:"Opening Google sign-in…"});const watchdog=root.setTimeout?.(()=>{if(attempt===signInAttempt&&state.status==="signing-in")setOnlineIdentityState({status:"signed-out",busy:false,message:"Google sign-in did not finish. Tap SIGN IN WITH GOOGLE to try again."});},SIGN_IN_WAIT_MS);try{const d=await resolveOnlineDependencies();const result=await d.account.signIn();if(result&&(result.status==="sign-in-cancelled"||result.status==="sign-in-failed")&&!result.connected){if(attempt!==signInAttempt)return state;return setOnlineIdentityState({status:"signed-out",busy:false,message:result.status==="sign-in-cancelled"?"Google sign-in was cancelled. Tap SIGN IN WITH GOOGLE to try again.":"Google sign-in could not be completed. Tap SIGN IN WITH GOOGLE to try again."});}return initializeOnlineIdentity(true);}catch(error){return setOnlineIdentityState({status:"signed-out",busy:false,message:error?.message||"Google sign-in could not be completed."});}finally{root.clearTimeout?.(watchdog);}}
```
### lines 146-146
```javascript
146: async function fireJoinTapResend(){const r=joinTapResend;if(!r)return;if(!(Date.now()<r.until)){joinTapResend=null;return;}if(root.navigator?.onLine===false)return;const pair=root.CareerModePersistentNikDanielPair,p=pair?.getState?.();/* the sign-in check and the pair's own reconnect check (their "online" listeners) settle first */if(p?.busy===true||state.busy===true||state.status!=="ready"&&state.managerId==="nik"&&["idle","offline","connecting","signing-in"].includes(state.status)){r.waits+=1;if(r.waits<=JOIN_TAP_RESEND_WAITS)scheduleJoinTapResend();else joinTapResend=null;return;}/* Codex #1591: a hidden tab keeps the resend; it is scheduled again when the page is shown */if(root.document?.visibilityState==="hidden")return;joinTapResend=null;if(canonicalStartFlowPromise||state.status!=="ready"||state.managerId!=="nik"||!onlineHomeShown())return;/* Codex #1598: the tapped Showdown already active (the cut join landed, only its answer was lost) still goes through START, which CONTINUEs it; another Showdown never */if(p&&p.rivalryId&&p.rivalryId!==r.rivalryId&&(p.connectionState==="active"||p.connectionState==="pending-pair"))return;startResendFor=r.rivalryId;await openHomeStart();}
```
### lines 155-155
```javascript
155: async function openCanonicalStart(options={}){if(canonicalStartFlowPromise)return canonicalStartFlowPromise;const rematch=rematchSeasonsNext;rematchSeasonsNext=null;const resendFor=startResendFor;startResendFor=null;/* Phoenix B2: only a person's own tap on a LIVE tile counts as a CONTINUE (never a Rematch or a B6 resend) */const liveTap=options&&options.liveTap===true&&!rematch&&!resendFor;/* r100 B6: a tap of his own replaces a pending resend (if it is cut too, it is armed again) */if(!resendFor)joinTapResend=null;const tapSeq=joinTapOfflineSeq,leftHomeSeq=joinTapLeftHomeSeq,tappedNote=state.managerId==="nik"?root.CareerModePersistentNikDanielPair?.getJoinNoteState?.()?.note?.rivalryId||null:null;canonicalStartFlowPromise=(async()=>{const which=await loadOnlineDependency("which-showdown","js/whichShowdownIsLive.js",()=>root.CareerModeWhichShowdownIsLive);/* r79 PR3: Nik's tap on Home is a Home-shown moment: the memoised partner record and note (no read when fresh). */nikNothingYet=false;const nikCheckTap=state.managerId==="nik"&&root.CareerModePersistentNikDanielPair?.getJoinNoteState?.()?.watchPaused===true;if(state.managerId==="nik"&&root.CareerModePersistentNikDanielPair?.readPartnerRecord){await root.CareerModePersistentNikDanielPair.readPartnerRecord();/* Codex #903: an explicit tap reads the note fresh unless the live listener holds it */await refreshJoinNoteOnHome({fresh:true});/* r87: with no JOIN note to follow, the tap also asks once whether Daniel still names Nik (as Daniel's START does, Codex #904), so an UNPAIR Daniel made after this page loaded leads to PAIR AGAIN instead of a wait that can never end. One read, only on this tap and only while Nik's own record is active. */const pair=root.CareerModePersistentNikDanielPair;if(!pair.getJoinNoteState?.()?.note&&typeof pair.readPartnerSide==="function")await pair.readPartnerSide({fresh:true});}/* Codex #904: Daniel's START tap re-reads whether Nik's record still names him (one read, only while his own record is active), so an UNPAIR Nik made after this page loaded leads to PAIR AGAIN instead of a plain code Nik can no longer join. */if(state.managerId==="daniel"&&typeof root.CareerModePersistentNikDanielPair?.readPartnerSide==="function"){const pair=root.CareerModePersistentNikDanielPair;await pair.readPartnerRecord?.();await pair.readPartnerSide({fresh:true});}let decision=await which.read(root);/* r79 PR4 one-sided UNPAIR: this account's stale record goes inactive (fail-closed unpair), then START asks again and leads into the first real pairing. */if(decision.action==="pair-again"){await pairAgainFirst();decision=await which.read(root);}/* r100 B6: the resend follows only a fresh answer for the Showdown Nik tapped (JOIN it, or CONTINUE it if the cut join landed); anything else leaves Home as it is *//* Codex #1598: a resend whose Home was left while its checks ran does nothing */if(resendFor&&(leftHomeSeq!==joinTapLeftHomeSeq||!(decision.rivalryId===resendFor&&(decision.action==="join"||decision.action==="continue")))){configureOnlineProductSurface();return decision;}if(decision.action==="join"&&decision.rivalryId){await openCanonicalNoteJoin(decision,{tapSeq,leftHomeSeq,resend:Boolean(resendFor)});return decision;}/* Phoenix B2 (r100, B1 twotabs finding): a tap on Home's LIVE tile means CONTINUE. If the fresh read finds nothing live any more (the Showdown was ended or closed in another tab or on the other phone), it stays on Home, which now reads as having no live Showdown, instead of opening the seasons screen or Connect Players as a fresh START would. The next tap is a normal START. */if(liveTap&&(decision.action==="new"||decision.action==="wait-for-daniel"||decision.action==="join"&&!decision.rivalryId)){configureOnlineProductSurface();return decision;}/* r87 Fable F4-10: Nik's CHECK STATUS with still no note stays on Home (the tap already restarted the 10-minute check) and says so; the paste box stays one tap away on WAITING FOR DANIEL. */if(decision.action==="wait-for-daniel"&&nikCheckTap){nikNothingYet=true;configureOnlineProductSurface();return decision;}/* Codex #915: Daniel never starts a code (new Showdown, or a code-less shell resumed) on an unanswered pairing check (offline or quota); he taps START again once it can be read. */if((decision.action==="new"||decision.action==="resume-waiting"&&!decision.rivalryId)&&state.managerId==="daniel"&&typeof root.CareerModePersistentNikDanielPair?.getPartnerSideState==="function"&&!["mutual","not-paired"].includes(root.CareerModePersistentNikDanielPair.getPartnerSideState()?.status))throw new Error("Could not check the pairing with Nik. Check the connection and tap START again.");if(decision.action==="new"&&rematch){const shown=await showSeasonsPreset(rematch);return shown?decision:null;}if(decision.action==="new"){const opened=typeof root.navigateTo==="function"?await root.navigateTo("createShowdown"):root.showScreen?.("createShowdown");configureOnlineProductSurface();return opened===false?null:decision;}/* r100 B6: Nik's JOIN tap whose sign-in or pair check the network cut (the offline event turns the sign-in to "offline", so the answer is no-player or pair-unknown) stays on Home (no paste box) and is made again once the network is back */if(state.managerId==="nik"&&tappedNote&&decision.action==="pair-first"&&(decision.reason==="no-player"||decision.reason==="pair-unknown")&&joinTapOffline(tapSeq)){if(leftHomeSeq===joinTapLeftHomeSeq)armJoinTapResend(tappedNote);configureOnlineProductSurface();return decision;}if(decision.action!=="continue"&&decision.action!=="resume-waiting"&&decision.action!=="close-then-new"){await openCanonicalShowdownJoin({pair:decision.reason==="pair-unknown"?null:decision.pair});return decision;}await loadOnlineDependency("showdown-entry","js/productionSharedJourneyEntry.js",()=>root.CareerModeProductionSharedJourneyEntry);const entry=root.CareerModeProductionSharedJourneyEntry;if(!entry||typeof entry.followStartDecision!=="function")throw new Error("Showdown start is unavailable.");entry.install?.();const followed=await entry.followStartDecision(decision,rematch?{openSeasons:false}:undefined);if(rematch&&followed==="seasons"){const shown=await showSeasonsPreset(rematch);return shown?decision:null;}return decision;})().catch(error=>{root.reportApplicationError?.("Could not start the Showdown",error);return null;}).finally(()=>{canonicalStartFlowPromise=null;});return canonicalStartFlowPromise;}
```

## FILE: firestore.persistent-pair-production.fragment.rules (672 lines in total)
### lines 651-664
```
651:     match /accounts/{accountId}/partner/{partnerId} {
652:       allow get: if signedIn()
653:         && partnerId == 'current'
654:         && (request.auth.uid == accountId || resource.data.partnerAccountId == request.auth.uid);
655:       allow create: if cmsPartnerCreateValid(accountId, partnerId);
656:       allow update: if cmsPartnerUpdateValid(accountId, partnerId);
657:       allow list, delete: if false;
658:     }
659: 
660:     match /accounts/{accountId}/partnerInbox/{noteId} {
661:       allow get: if signedIn() && request.auth.uid == accountId && noteId == 'current';
662:       allow create, update: if cmsPartnerInboxWriteValid(accountId, noteId);
663:       allow list, delete: if false;
664:     }
```

(End of packet G10. Answer with the report only.)

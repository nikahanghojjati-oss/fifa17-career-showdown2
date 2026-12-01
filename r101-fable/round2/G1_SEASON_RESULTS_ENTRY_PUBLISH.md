# Fable 5.2 bounded hunt G1: Season Results: entry, edits, Sacked tick and publish, private until both publish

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 5ad31fb7ff58140aa6532e14cb6d7f083c46eb26 (gameplay/r101, the first update after 3.0.0 "Phoenix" (3.0.0 is live on main)).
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
Season Results, every season: each manager types his own season (league position, trophies, Europa League or Champions League, bonuses, the Sacked tick), sees a review card, and taps CONFIRM MY RESULT, which publishes his private result (`seasonResults/season_N/roles/{role}`) and adds his role to the public `publishedRoles`. Before he confirms he can EDIT MY RESULT. The rival's numbers stay hidden until BOTH have published (phase RESULTS_READY), then Season Commit takes over.
- The form keeps a local draft per season (`pssrDraft*`), restored after a reload.
- **Prime Pack points** are added to the published result from the server (`pssrWithPrimePack`); an unknown confirm time or a missing step fails closed (TRY AGAIN, nothing published).
- **Tap memory (W3, #1592):** CONFIRM MY RESULT is noted on the device before it is sent; a tab killed before the answer resends the same tap ONCE after its own read, only while the shared record still shows his result unpublished (`pssrTapResend`).
- **Waiting:** while this phone has confirmed and waits for the rival, one wait listener watches `seasonResults/season_N`; the 3 s check stands down while it looks healthy. r101 (#1693) adds a backup check (`pssrWaitCheck`, a copy of Season Commit's #1596 check): a server read every 15 s for 3 minutes, then every 60 s, only while this phone confirmed and waits, so a listener that goes silent can no longer hold CONFIRMED · WAITING FOR ... for good.
- **W1/W1b (`pssrRenderWhenBack`):** a publish that failed offline redraws CONFIRM MY RESULT when the context is back.
- **Sacked (r89):** the tick shows once the Showdown's confirm time is known (`pssrSackedApplies`); a published Sacked tick ends the Showdown after this season.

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (5ad31fb7).
- Then one block per finding: ID (G1-01, G1-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Publish lands once, or says it failed.** Can CONFIRM MY RESULT publish twice, publish a result other than the one on the review card (an edit typed after review, a draft restored from another season, the other role's fields), or show CONFIRMED while nothing landed? Cover a double tap, the W3 resend racing his own tap on a reopened tab, a retry after a network error, `pssrWithPrimePack` failing after the private write, and two tabs of the same manager.
2. **Never stuck after confirming.** After he confirms, can his screen stay on CONFIRMED · WAITING FOR ... (or keep the form or review card) for good after the rival published, or move to RESULTS_READY on one phone only? Trace `pssrWaitHealthy`, `pssrFastPollDue`, the #1693 backup check (`pssrWaitCheck`, when present at this pin), `pssrScreenFresh`, `pssrTick`, a hidden page and a context switch to the next season (`contextKey`).
3. **Private until both publish.** Can either manager's typed numbers, Sacked tick or Prime Pack points be shown, cached or inferred on the rival's phone before RESULTS_READY (review card, `pssrRenderReview`, a public field, a draft key, the Rules' `ssjrResultsPrivateReadable`)?
4. **Edit and draft.** Can EDIT MY RESULT, a reload mid-edit, or a draft restore bring back stale numbers (an older season's draft, the other manager's prefix p1/p2, a value already published) so the review card and the published result differ, or lock the form (CONFIRM never enabled again)?
5. **Sacked tick.** Can the Sacked tick be hidden when it should show (confirm time known), shown and then silently cleared before publish, or published for the wrong manager? Do the Rules refuse a normal publish (with or without a Sacked tick, Europa League false or missing, season 10)?

## Known (do not report)
- H1 lead (silent Season Results listener) is FIXED by #1693's backup check; reads about 2.1 billed per check while waiting (by design, Nik's card).
- FR5-02: `pssrWithPrimePack` fails closed on an unknown confirm time or a missing step (TRY AGAIN, no publish); NOT A BUG. An omitted primePack accepted by the Rules needs a modified app (out of scope).
- FR1-02: the commit bind's tap resend runs only once results are ready; NOT A BUG.
- FR5-01: js/scoring.js runs only on the local path; shared points come from the shared canonical scoring (NOT A BUG).
- Offline before a tap shows CONNECTION REQUIRED, by design; the tap memory is storage only, with no offline queue and no Firestore offline cache.
- The Sacked update hint (UPDATE TO LATEST VERSION) wording is old text; mixed versions are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/productionSharedSeasonResults.js (365 lines in total)
### lines 54-55
```javascript
54:   // r89 Sacked: the tick shows once the Showdown's confirm time is known.
55:   function pssrSackedApplies(){return Number.isFinite(pssrSetupState()?.setupUpdatedAtMs);}
```
### lines 61-70
```javascript
61:   function pssrShowSackedChecks(){const show=pssrSackedApplies();root.document?.querySelectorAll?.("#seasonEntry .sackedCheck")?.forEach?.(label=>pssrHidden(label,!show));if(!show)for(const prefix of ["p1","p2"]){const input=pssrField(`${prefix}Sacked`);if(input)input.checked=false;}return show;}
62:   function pssrTransferState(){try{return transferApi?.getState?.()||null;}catch(_error){return null;}}
63:   function pssrClubName(role){const setup=pssrSetupState()?.setup||pssrTransferState()?.setup;return setup?.clubs?.[role]||pssrShowdown()?.clubs?.[role]||"Club";}
64:   function pssrRequestContext(){
65:     const showdown=pssrShowdown(),setup=pssrSetupState(),rivalryId=String(showdown?.sharedJourney?.rivalryId||setup?.rivalryId||"").trim();let seasonNumber;
66:     try{seasonNumber=pssrSeason();}catch(_error){return null;}
67:     const saveId=String(showdown?.id||showdown?.saveId||"").trim();
68:     const key=rivalryId&&seasonNumber?`${saveId||"shared"}|${rivalryId}:season_${seasonNumber}`:"";
69:     return key?Object.freeze({key,rivalryId,seasonNumber}):null;
70:   }
```
### lines 87-111
```javascript
87:   // Job 33 (R1): a fast waiting read (light) reuses the already-confirmed Setup and the COMPLETED Transfer Challenge.
88:   async function pssrProviderContext(request=pssrRequestContext(),light=false){
89:     if(!pssrSharedMarker())pssrFail("SEASON_RESULTS_SHARED_MODE_REQUIRED");
90:     if(!request||!pssrContextMatches(request))pssrFail("SEASON_RESULTS_CONTEXT_STALE");
91:     await pssrEnsureDependencies();
92:     if(!(light===true&&pssrSetupState()?.ready===true&&pssrTransferComplete(request))){
93:       await setupApi.refresh();if(!pssrContextMatches(request))pssrFail("SEASON_RESULTS_CONTEXT_STALE");
94:       try{await transferApi.refresh();}catch(error){if(!(pssrContextMatches(request)&&pssrTransferComplete(request)))throw error;}if(!pssrContextMatches(request))pssrFail("SEASON_RESULTS_CONTEXT_STALE");
95:     }
96:     if(!pssrTransferComplete(request))pssrFail("SEASON_RESULTS_TRANSFER_NOT_COMPLETE","Finish the Transfer War before confirming Season Results.");
97:     const setup=pssrSetupState();
98:     if(!setup||setup.ready!==true||!setup.setup||setup.setup.phase!=="SHOWDOWN_CONFIRMED"||setup.setup.revision!==6||!setup.managerRole||!setup.rivalryId||!setup.sessionId||!setup.deviceId)pssrFail("SEASON_RESULTS_SETUP_NOT_CONFIRMED");
99:     const runtime=root.CareerModeProductionFirebaseRuntime,services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
100:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pssrFail("SEASON_RESULTS_PROVIDER_UNAVAILABLE","The online service is unavailable.");
101:     return Object.freeze({setup,options:{user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:setup.rivalryId,sessionId:setup.sessionId,deviceId:setup.deviceId,seasonNumber:request.seasonNumber,cryptoImpl:root.crypto,nowEpochMs:Date.now()}});
102:   }
103:   async function pssrRefreshNow(request=pssrRequestContext(),light=false){
104:     if(!request)return null;
105:     const ctx=await pssrProviderContext(request,light);if(!pssrContextMatches(request))return null;
106:     const result=pssrResultError(await provider.read(ctx.options),"Season Results could not be loaded.");if(!pssrContextMatches(request))return null;
107:     view={...result,setup:ctx.setup.setup,rivalryId:ctx.setup.rivalryId};contextKey=request.key;pssrRender();
108:     if(result.ownResult||result.state?.phase==="RESULTS_READY")pssrSetError("");
109:     pssrTapResend(request);
110:     return view;
111:   }
```
### lines 119-149
```javascript
119:   function pssrTapScope(request,role){return request&&(role==="playerOne"||role==="playerTwo")?{rivalryId:request.rivalryId,season:request.seasonNumber,step:"seasonPublish",role}:null;}
120:   function pssrTapNote(request,role,operationId,result){try{const scope=pssrTapScope(request,role);if(scope)pssrTapMemory()?.note?.(scope,{operationId,payload:result});}catch(_error){}}
121:   function pssrTapClear(request,role){try{const scope=pssrTapScope(request,role);if(scope)pssrTapMemory()?.clear?.(scope);}catch(_error){}}
122:   function pssrTapResend(request){
123:     if(!request||!view||contextKey!==request.key||busy||!view.managerRole)return false;
124:     const memory=pssrTapMemory();if(!memory){void pssrTapMemoryLoad().then(loaded=>{if(loaded&&pssrContextMatches(request))pssrTapResend(request);});return false;}
125:     try{memory.moveOn?.({rivalryId:request.rivalryId,season:request.seasonNumber});}catch(_error){}
126:     const scope=pssrTapScope(request,view.managerRole);if(!scope||!memory.peek?.(scope))return false;
127:     const pending=!view.ownResult&&view.state?.phase!=="RESULTS_READY";
128:     const note=memory.takeForResend(scope,{pending,live:{rivalryId:request.rivalryId,season:request.seasonNumber}});
129:     if(!note||!note.payload||typeof note.payload!=="object")return false;
130:     const once=`${request.key}|${view.managerRole}`;if(tapResendKey===once)return false;tapResendKey=once;
131:     if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(pssrContextMatches(request))void pssrPublish(note);},0);
132:     return true;
133:   }
134:   function pssrRefresh(light=false){const request=pssrRequestContext();if(!request)return Promise.resolve(null);if(refreshPromise&&contextKey===request.key)return refreshPromise;const current=pssrQueueProvider(()=>pssrRefreshNow(request,light===true));refreshPromise=current;current.then(()=>{if(refreshPromise===current)refreshPromise=null;},()=>{if(refreshPromise===current)refreshPromise=null;});return current;}
135:   function pssrRandomOperationId(){if(!root.crypto||typeof root.crypto.getRandomValues!=="function")pssrFail("SEASON_RESULTS_CRYPTO_UNAVAILABLE");const bytes=new Uint8Array(16);root.crypto.getRandomValues(bytes);return `season_result_op_${Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")}`;}
136:   function pssrTeamCount(){const stateCount=view?.state?.teamCount;if(Number.isInteger(stateCount)&&stateCount>=2&&stateCount<=20)return stateCount;const leagueId=view?.setup?.leagueId||pssrSetupState()?.setup?.leagueId,catalog=catalogApi?.catalog;const clubs=catalog&&leagueId?catalog[leagueId]:null;return Array.isArray(clubs)&&clubs.length>=2&&clubs.length<=20?clubs.length:20;}
137:   function pssrReadForm(role){
138:     const prefix=pssrRolePrefix(role),position=pssrField(`${prefix}LeaguePosition`),points=pssrField(`${prefix}LeaguePoints`),goals=pssrField(`${prefix}LeagueGoals`);
139:     if(!position||!points||!goals||position.value===""||points.value===""||goals.value==="")pssrFail("SEASON_RESULTS_FORM_INCOMPLETE",`Enter league position, league points and league goals for ${pssrManagerName(role)}.`);
140:     const result={leaguePosition:Number(position.value),leaguePoints:Number(points.value),leagueGoals:Number(goals.value),domesticCup:Boolean(pssrField(`${prefix}DomesticCup`)?.checked),championsLeague:Boolean(pssrField(`${prefix}ChampionsLeague`)?.checked),topScorer:Boolean(pssrField(`${prefix}TopScorer`)?.checked),topAssist:Boolean(pssrField(`${prefix}TopAssist`)?.checked)};
141:     // The stored result carries europaLeague only when it is true (the sparse key; an unticked box leaves the 7-key r79 shape).
142:     if(pssrField(`${prefix}EuropaLeague`)?.checked===true){if(result.championsLeague)pssrFail("SEASON_RESULTS_CONTINENTAL_CONFLICT",`${pssrManagerName(role)}: pick Champions League or Europa League, not both.`);result.europaLeague=true;}
143:     if(pssrSackedApplies()&&pssrField(`${prefix}Sacked`)?.checked===true)result.sacked=true;
144:     const teamCount=pssrTeamCount(),maxPoints=(teamCount-1)*2*3;
145:     if(!Number.isInteger(result.leaguePosition)||result.leaguePosition<1||result.leaguePosition>teamCount)pssrFail("SEASON_RESULTS_POSITION_INVALID",`${pssrManagerName(role)}'s league position must be a whole number from 1 to ${teamCount}.`);
146:     if(!Number.isInteger(result.leaguePoints)||result.leaguePoints<0||result.leaguePoints>maxPoints)pssrFail("SEASON_RESULTS_POINTS_INVALID",`${pssrManagerName(role)}'s league points must be a whole number from 0 to ${maxPoints}.`);
147:     if(!Number.isInteger(result.leagueGoals)||result.leagueGoals<0||result.leagueGoals>300)pssrFail("SEASON_RESULTS_GOALS_INVALID",`${pssrManagerName(role)}'s league goals must be a whole number from 0 to 300.`);
148:     return Object.freeze(result);
149:   }
```
### lines 155-172
```javascript
155:   function pssrDraftKey(role,request=pssrRequestContext()){return request&&(role==="playerOne"||role==="playerTwo")?`cms.draft.v1:${request.rivalryId}:${request.seasonNumber}:${role}:seasonResult`:"";}
156:   function pssrDraftClear(role,request=pssrRequestContext()){const key=pssrDraftKey(role,request);if(key&&typeof root.removeStorageValue==="function")root.removeStorageValue(key);}
157:   function pssrDraftSave(){
158:     const request=pssrRequestContext(),role=view?.managerRole;
159:     const key=pssrDraftKey(role,request);if(!key||contextKey!==request.key||view.ownResult||view.state?.phase==="RESULTS_READY"||typeof root.writeStorageValue!=="function")return false;
160:     const prefix=pssrRolePrefix(role),values={},checks={};let any=false;
161:     RESULT_SUFFIXES.forEach((suffix,index)=>{const input=pssrField(`${prefix}${suffix}`);if(!input)return;if(index<3){values[suffix]=String(input.value||"");if(values[suffix])any=true;}else if(!SPARSE_CHECKS.includes(suffix)||input.checked){checks[suffix]=Boolean(input.checked);if(checks[suffix])any=true;}});
162:     if(!any){pssrDraftClear(role,request);return true;}
163:     return root.writeStorageValue(key,JSON.stringify({version:1,rivalryId:request.rivalryId,seasonNumber:request.seasonNumber,role,values,checks}))===true;
164:   }
165:   function pssrDraftRestore(role){
166:     const request=pssrRequestContext(),key=pssrDraftKey(role,request);if(!key||typeof root.readStorageValue!=="function")return false;
167:     let saved;try{saved=JSON.parse(root.readStorageValue(key)||"null");}catch(_error){return false;}
168:     if(!saved||saved.version!==1||saved.rivalryId!==request.rivalryId||Number(saved.seasonNumber)!==request.seasonNumber||saved.role!==role)return false;
169:     const prefix=pssrRolePrefix(role),values=saved.values&&typeof saved.values==="object"?saved.values:{},checks=saved.checks&&typeof saved.checks==="object"?saved.checks:{};
170:     RESULT_SUFFIXES.forEach((suffix,index)=>{const input=pssrField(`${prefix}${suffix}`);if(!input)return;if(index<3){if(input.value===""&&typeof values[suffix]==="string")input.value=values[suffix].slice(0,12);}else if(!input.checked&&checks[suffix]===true)input.checked=true;});
171:     return true;
172:   }
```
### lines 187-206
```javascript
187:   function pssrRenderReview(result,{waiting=false,ready=false}={}){
188:     const role=view?.managerRole,other=pssrOtherRole(role),one=pssrField("seasonReviewOne"),two=pssrField("seasonReviewTwo"),ownCard=role==="playerOne"?one:two,otherCard=role==="playerOne"?two:one,confirm=pssrField("confirmSeasonCompletion"),edit=pssrField("editSeasonResults"),overall=pssrField("seasonReviewOverallScore")?.closest?.(".seasonReviewOverall"),warning=root.document?.querySelector?.("#seasonReviewPanel .seasonReviewWarning");
189:     pssrEntryMode(true);pssrHidden(overall,true);pssrText("seasonEntryTitle",`SEASON ${view?.seasonNumber||pssrSeason()} RESULTS`);pssrText("seasonReviewHeading",ready?"BOTH MANAGERS CONFIRMED":waiting?"YOUR RESULT IS CONFIRMED":"REVIEW YOUR SEASON RESULT");pssrText("seasonReviewStatusMeta",ready?"":waiting?pssrWaitLine(role):"NOT CONFIRMED YET");pssrHidden(pssrField("seasonReviewStatusMeta")?.closest?.(".seasonReviewStatus"),ready);
190:     pssrRenderReviewCard(ownCard,role,result);pssrHidden(ownCard,false);
191:     if(ready&&view?.opponentResult){pssrRenderReviewCard(otherCard,other,view.opponentResult);pssrHidden(otherCard,false);pssrText("seasonReviewResult","Both managers confirmed their FIFA 17 season results.");}
192:     else{pssrHidden(otherCard,true);pssrText("seasonReviewResult",waiting?`Your rival sees this only after confirming theirs. This screen updates by itself.${result?.sacked===true?pssrSackedUpdateHint(other):""}`:"Check your results. Once confirmed, they are final.");}
193:     // Job 33 (R8): once both published, the Shared Season Commit status below is the one banner that says what to tap next.
194:     const sacked=!waiting&&!ready&&result?.sacked===true,armed=sacked&&draft?.sackedConfirmed===true,total=Number(view?.setup?.totalSeasons||pssrSetupState()?.setup?.totalSeasons)||null,season=view?.seasonNumber||pssrSeason();
195:     if(warning){pssrHidden(warning,ready);if(!ready)warning.textContent=sacked?`SACKED: THIS SHOWDOWN ENDS AFTER SEASON ${season}${total?` OF ${total}`:""} · THE POINTS SO FAR DECIDE · BOTH PHONES NEED VERSION ${pssrAppVersion()} · CONFIRMING IS FINAL`:"CONFIRMING IS FINAL";}
196:     if(confirm){pssrHidden(confirm,ready);pssrDisable(confirm,busy||waiting);confirm.textContent=waiting?"RESULT CONFIRMED ✓":armed?"YES, I WAS SACKED · CONFIRM":sacked?"CONFIRM · I WAS SACKED":"CONFIRM MY RESULT";confirm.classList.toggle("isSackedConfirm",armed);}
197:     if(edit){pssrHidden(edit,ready||waiting);pssrDisable(edit,busy);edit.textContent="EDIT MY RESULT";}
198:   }
199:   function pssrRenderEntry(){
200:     const role=view?.managerRole;if(!role)return;const other=pssrOtherRole(role),own=view?.ownResult||null,ready=view?.state?.phase==="RESULTS_READY";
201:     pssrText("seasonEntryTitle",`SEASON ${view?.seasonNumber||pssrSeason()} RESULTS`);pssrText("seasonManagerOne",pssrManagerName("playerOne"));pssrText("seasonManagerTwo",pssrManagerName("playerTwo"));pssrText("seasonClubOne",pssrClubName("playerOne"));pssrText("seasonClubTwo",pssrClubName("playerTwo"));
202:     if(own)pssrPopulate(role,own);if(ready&&view?.opponentResult)pssrPopulate(other,view.opponentResult);
203:     if(own||ready){pssrDraftClear(role);pssrDisableRole(role,true);pssrDisableRole(other,true);pssrRenderReview(own||view?.allResults?.[role],{waiting:!ready,ready});return;}
204:     if(draft&&draft.contextKey===contextKey&&draft.seasonNumber===view.seasonNumber&&draft.managerRole===role){pssrDisableRole(role,true);pssrDisableRole(other,true);pssrRenderReview(draft.result);return;}
205:     pssrEntryMode(false);pssrHidden(pssrCard(role),false);pssrHidden(pssrCard(other),true);pssrShowSackedChecks();pssrDraftRestore(role);if(!pssrSackedApplies()){const input=pssrField(`${pssrRolePrefix(role)}Sacked`);if(input)input.checked=false;}pssrDisableRole(role,false);pssrDisableRole(other,true);const complete=pssrField("completeSeason");if(complete){complete.textContent="REVIEW MY SEASON RESULT";pssrDisable(complete,busy);}const hint=root.document?.querySelector?.("#seasonEntry .seasonEntryHint");if(hint)hint.textContent=`Enter ${pssrManagerName(role)}'s FIFA 17 season result. Your rival enters theirs on their own device.`;
206:   }
```
### lines 214-284
```javascript
214:   function pssrRender(){pssrWatchSync();if(!root.document||!pssrSharedMarker()||!view)return false;const request=pssrRequestContext();if(!request||contextKey!==request.key)return false;if(renderedContextKey!==request.key){renderedContextKey=request.key;draft=null;}const formKey=`${request.key}|${view.managerRole||""}`;if(formContextKey&&formContextKey!==formKey){draft=null;pssrClearForm();}formContextKey=formKey;pssrRenderEntry();return true;}
215:   function pssrBeginReview(){
216:     if(!view||!view.managerRole)return false;if(view.ownResult){root.CareerModeSeasonFinalV10?.reviewFinalSeason?.();pssrRender();return true;}
217:     try{const result=pssrReadForm(view.managerRole);draft={contextKey,seasonNumber:view.seasonNumber,managerRole:view.managerRole,result,fingerprint:pssrFingerprint(result),operationId:null,baseRevision:null};pssrSetError("");pssrRenderReview(result);return true;}catch(error){draft=null;pssrSetError(error.message||error.code);return false;}
218:   }
219:   function pssrEdit(){if(busy||view?.ownResult)return false;pssrTapClear(pssrRequestContext(),view?.managerRole);draft=null;pssrSetError("");pssrEntryMode(false);pssrRenderEntry();const input=pssrField(`${pssrRolePrefix(view.managerRole)}LeaguePosition`);input?.focus?.({preventScroll:true});return true;}
220:   // Prime Pack: the manager who named this season's masked Icon first publishes his result with primePack:N, N = 4, 3, 2 or 1
221:   // by the stage of his right guess (the Rules accept it only when the round record names him and its server time gives N). Read once from the round record. A read that fails stops the publish (TRY AGAIN),
222:   // so a won point is never dropped by a bad connection.
223:   async function pssrWithPrimePack(ctx,request,result){
224:     if(!result||typeof result!=="object")return result;
225:     let confirmedAtMs=pssrSetupState()?.setupUpdatedAtMs;
226:     if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pssrSetupState()?.setupUpdatedAtMs;}
227:     // Fable F13-04: an unknown confirm time never publishes without the Prime Pack point (it could drop a won point): TRY AGAIN.
228:     if(!Number.isFinite(confirmedAtMs))pssrFail("SEASON_RESULTS_PRIME_PACK_UNAVAILABLE","The Showdown's confirm time could not be read. Check the connection and try again.");
229:     const gameCtx={rivalryId:ctx.options.rivalryId,managerRole:ctx.setup.managerRole,season:request.seasonNumber,confirmedAtMs};
230:     const{primePack:_drop,...rest}=result;
231:     const withPoints=points=>Number.isInteger(points)&&points>=1&&points<=4?{...rest,primePack:points}:rest;
232:     const loaded=root.CareerModeIconGuessStep||await (typeof root.loadRuntimeScript==="function"?root.loadRuntimeScript("prime-pack-step","js/iconGuessStep.js",()=>root.CareerModeIconGuessStep).then(()=>root.CareerModeIconGuessStep,()=>null):null);
233:     // applies() needs the round engine (js/iconGuess.js): load it first, or a won Prime Pack point would be dropped.
234:     const step=loaded&&await Promise.resolve(loaded.ensure()).catch(()=>false)?loaded:null;
235:     if(!step){pssrFail("SEASON_RESULTS_PRIME_PACK_UNAVAILABLE","Prime Pack could not load. Check the connection and try again.");}
236:     // The round record is always read (no record is 0 points).
237:     if(!step.applies(gameCtx))return result;
238:     const points=await step.pointsFor({firestore:ctx.options.firestore,sdk:ctx.options.firebaseSdk,rivalryId:ctx.options.rivalryId},gameCtx);
239:     return withPoints(points);
240:   }
241:   async function pssrPublish(resend=null){
242:     if(busy||!view?.managerRole)return false;
243:     // Phoenix W3: the noted tap sent again after a reload: the same result and the same operationId (a publish that did land
244:     // is bound to it, never written twice). It skips the form checks: the form was reviewed and confirmed before the note.
245:     if(resend)draft={contextKey,seasonNumber:view.seasonNumber,managerRole:view.managerRole,result:resend.payload,fingerprint:"",operationId:resend.operationId,baseRevision:null,sackedConfirmed:true};
246:     if(!draft)return false;
247:     // r89 Sacked: the confirm step. A sacked result ends the Showdown and is final, so the first PUBLISH tap only asks again.
248:     if(draft.result?.sacked===true&&draft.sackedConfirmed!==true){draft.sackedConfirmed=true;pssrSetError("");pssrRenderReview(draft.result);return false;}
249:     if(draft.contextKey!==contextKey||draft.seasonNumber!==view.seasonNumber||draft.managerRole!==view.managerRole){pssrSetError("This Showdown's season changed while you were reviewing. Review your result again.");draft=null;return false;}
250:     if(!resend){
251:       let currentResult;try{currentResult=pssrReadForm(view.managerRole);}catch(error){pssrSetError(error.message||error.code);return false;}
252:       if(pssrFingerprint(currentResult)!==draft.fingerprint){pssrSetError("Your result changed after you reviewed it. Tap EDIT MY RESULT, review it again, then publish.");return false;}
253:     }
254:     const request=pssrRequestContext();if(!request||!pssrContextMatches(request))return false;backGen+=1;if(backTimer!==null){try{root.clearTimeout?.(backTimer);}catch(_error){}backTimer=null;}busy=true;pssrSetError("");const publishRole=view.managerRole;let failed="";pssrRender();
255:     try{
256:       return await pssrQueueProvider(async()=>{
257:         const ctx=await pssrProviderContext(request);if(!pssrContextMatches(request))return false;
258:         let current=await pssrPublishRead(ctx,request);if(!pssrContextMatches(request))return false;
259:         let staleRetried=false,contentionRetries=0;
260:         for(;;){
261:           if(current.ownResult){pssrTapClear(request,publishRole);pssrDraftClear(publishRole,request);view={...current,setup:ctx.setup.setup,rivalryId:ctx.setup.rivalryId};contextKey=request.key;draft=null;pssrRender();return true;}
262:           draft.operationId=draft.operationId||pssrRandomOperationId();draft.baseRevision=Number(current.revision||0);
263:           // Codex #1592: a resend keeps the note it took (marked resent), so a reload during it never earns another resend.
264:           if(!resend)pssrTapNote(request,publishRole,draft.operationId,draft.result);
265:           const publishedResult=await pssrWithPrimePack(ctx,request,draft.result);if(!pssrContextMatches(request))return false;
266:           const published=await provider.publishResult({...ctx.options,operationId:draft.operationId,baseRevision:draft.baseRevision,result:publishedResult});
267:           if(published?.code==="SEASON_RESULTS_STALE_BASE_REVISION"&&!staleRetried){staleRetried=true;current=await pssrPublishRead(ctx,request);if(!pssrContextMatches(request))return false;continue;}
268:           // JOB-1611: two same-moment publishes can both lose to lock contention instead of one losing to the other's write.
269:           // One manager then gets aborted (SDK retries spent) or permission-denied (the rival's retried write had not landed
270:           // by the provider's last re-read) while the rival quietly retries and wins. Wait, re-read and publish again with
271:           // the same operationId (an own write that did land is bound, never written twice); bounded, then surfaced as before.
272:           // Fable job 3 F3-11: a denied publish whose re-read is refused outright (the partner ENDed the Showdown: RIVALRY_INACTIVE;
273:           // the Session closed) is a refusal, not contention: it stops at once with the same message instead of three more
274:           // publishes and re-reads. A re-read that is itself contended, denied or offline keeps the bounded JOB-1611 retry.
275:           if(PSSR_CONTENTION_CODES.includes(published?.code)&&contentionRetries<PSSR_CONTENTION_RETRY_MS.length){await pssrWait(PSSR_CONTENTION_RETRY_MS[contentionRetries]);contentionRetries+=1;if(!pssrContextMatches(request))return false;const fresh=await provider.read(ctx.options);if(!pssrContextMatches(request))return false;if(!(fresh?.ok!==true&&PSSR_DENIED_CODES.includes(published.code)&&!PSSR_READ_RETRY_CODES.includes(fresh?.code))){if(fresh?.ok===true)current=fresh;continue;}}
276:           const result=pssrResultError(published,"Your season result could not be confirmed.");if(!pssrContextMatches(request))return true;
277:           pssrTapClear(request,publishRole);pssrDraftClear(publishRole,request);view={...result,setup:ctx.setup.setup,rivalryId:ctx.setup.rivalryId};contextKey=request.key;draft=null;try{await pssrRefreshNow(request);}catch(_error){pssrRefresh().catch(()=>{});}return true;
278:         }
279:       });
280:     }catch(error){if(pssrContextMatches(request)){pssrSetError(error.message||error.code||"Confirming your season result failed.");pssrReport("Could not confirm your season result",error);}else failed=PSSR_BACK_FAILED;return false;}
281:     // Phoenix W3: this attempt got its answer on this page (landed, refused or failed): the note is done. It only ever serves a
282:     // tab that died before the answer, so an edit after a failed publish can never be replaced by the old result.
283:     finally{pssrTapClear(request,publishRole);busy=false;if(pssrContextMatches(request))pssrRender();else pssrRenderWhenBack(request,failed);}
284:   }
```
### lines 293-360
```javascript
293:   function pssrRenderWhenBack(request,message){
294:     const timer=typeof root.setTimeout==="function"?root.setTimeout:null;if(!timer||!request)return;
295:     if(backTimer!==null)try{root.clearTimeout?.(backTimer);}catch(_error){}
296:     const gen=backGen+=1;let tries=0;
297:     const live=()=>{const entry=pssrField("seasonEntry");return gen===backGen&&!busy&&Boolean(entry)&&!entry.classList.contains("hidden");};
298:     const again=ms=>{if((tries+=1)<PSSR_BACK_TRIES)backTimer=timer(check,ms);};
299:     // The redraw with the line: the review is on (the reviewed draft, or a new one from the typed form) before the line is
300:     // written into it, so the line never sits under a CONFIRM MY RESULT that is off. A confirmed result shows as confirmed.
301:     const show=()=>{
302:       if(view.ownResult||view.state?.phase==="RESULTS_READY"){pssrRender();return;}
303:       const kept=draft&&draft.contextKey===contextKey&&draft.seasonNumber===view.seasonNumber&&draft.managerRole===view.managerRole;
304:       if(kept?pssrRender():pssrBeginReview()){if(message)pssrSetError(message);}
305:     };
306:     // It stops for good the moment a new publish starts or the Season Results screen is not on (Home after END SHOWDOWN, any
307:     // other screen), so it never draws over another screen.
308:     const check=()=>{
309:       backTimer=null;if(!live())return;
310:       const current=pssrRequestContext();
311:       // Only the same context is drawn; another save or season (offline the season can read differently) is left to its own
312:       // screen, and the check goes on until the same one is back or the time is up.
313:       if(!current||current.key!==request.key){again(PSSR_BACK_MS);return;}
314:       if(view&&contextKey===request.key){show();return;}
315:       // W1b: nothing to draw (a tick emptied it). One light read; if it fails (still offline) try again in 5 s.
316:       pssrRefresh(true).then(read=>{if(!live())return;if(read&&view&&contextKey===request.key&&pssrContextMatches(request))show();else again(PSSR_BACK_MS*5);},()=>{if(live())again(PSSR_BACK_MS*5);});
317:     };
318:     backTimer=timer(check,PSSR_BACK_MS);
319:   }
320:   async function pssrOpen(){
321:     const navAtTap=typeof root.getNavigationRevision==="function"?root.getNavigationRevision():null;
322:     if(!pssrSharedMarker())return false;await pssrEnsureDependencies();const request=pssrRequestContext();if(!request)return false;const result=await pssrRefresh();if(!result||!pssrContextMatches(request)||contextKey!==request.key)return false;if(typeof root.navigateTo!=="function")pssrFail("SEASON_RESULTS_NAVIGATION_UNAVAILABLE");if(navAtTap!==null&&root.getNavigationRevision()!==navAtTap)return false;const shown=await root.navigateTo("seasonEntry");if(shown===false||!pssrContextMatches(request))return false;pssrRender();return true;
323:   }
324:   function pssrCapture(event){const target=event.target&&event.target.closest&&event.target.closest("button");if(!target||!CONTROL_IDS.includes(target.id)||!pssrSharedMarker())return;const active=pssrField("seasonEntry");if(!active||active.classList.contains("hidden"))return;event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();if(target.id==="completeSeason")pssrBeginReview();else if(target.id==="editSeasonResults")pssrEdit();else void pssrPublish();}
325:   function pssrWaitingKey(){const active=["seasonEntry","mainMenu","standings"].some(id=>{const node=pssrField(id);return node&&!node.classList.contains("hidden");});if(!view||contextKey!==pssrRequestContext()?.key||!view.ownResult||view.state?.phase==="RESULTS_READY"||!active)return "";return `${contextKey}|publish`;}
326:   function pssrFastPollDue(){const key=pssrWaitingKey();if(!key){fastWaitKey="";fastWaitSince=0;return false;}const now=Date.now();if(key!==fastWaitKey){fastWaitKey=key;fastWaitSince=now;}return now-fastWaitSince<FAST_POLL_WINDOW_MS;}
327:   // r75: while this screen waits on the partner, one live listener watches the shared document the partner's move changes;
328:   // timer checks stop while that listener is healthy; deliveries still wake the provider immediately.
329:   function pssrWatchWait(){const budget=root.CareerModeFirestoreBudget;if(!budget||typeof budget.watchWaitPoint!=="function")return;let path=null;try{path=root.document?.visibilityState==="hidden"?null:(pssrWaitingKey()||pssrLiveScreen()?(request=>request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`:null)(pssrRequestContext()):null);}catch(_error){path=null;}let relaxed=false;try{relaxed=Boolean(path&&!pssrWaitingKey()&&pssrLiveScreen());}catch(_error){relaxed=false;}return budget.watchWaitPoint("season-results",path,pssrWaitWake,{relaxed});}
330:   function pssrWaitWake(){if(!busy){void pssrTick(true);return;}if(typeof root.setTimeout==="function")root.setTimeout(()=>{if(!busy)void pssrTick(true);},400);}
331:   function pssrWaitHealthy(){const request=pssrRequestContext(),live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(request&&live?.watchHealthy&&live.watching===`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`);}
332:   // Phoenix W8 (r100): the wait line names the rival. (Nik 2026-11-24 15:35 UTC: the W8 "· LIVE" / "· CHECKED h:mm PM" words
333:   // are dropped; Phoenix stays in the background. The W8 listener rebuild is unchanged.)
334:   function pssrWaitLine(role){const rival=String(pssrManagerName(role==="playerOne"?"playerTwo":"playerOne")).toUpperCase();return `CONFIRMED · WAITING FOR ${rival}`;}
335:   function pssrFastTick(){pssrWatchWait();if(pssrWaitHealthy()||root.document?.visibilityState==="hidden"||busy||!pssrFastPollDue())return;void pssrTick(true);}
336:   // r75: the 15 s check of the visible Season Results screen reads the shared results from the server (see Transfer).
337:   // r84: the listener also watches while Season Results is open and not yet RESULTS_READY (not only after this manager publishes):
338:   // 15 s fresh reads here were ~32 billed reads/min for both phones over a 30-90 minute results wait.
339:   function pssrLiveScreen(){const active=pssrField("seasonEntry");return Boolean(view&&contextKey===pssrRequestContext()?.key&&view.state?.phase!=="RESULTS_READY"&&active&&!active.classList.contains("hidden"));}
340:   function pssrScreenFresh(request){if(request&&request.rivalryId&&Number.isInteger(request.seasonNumber)){const path=`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`;if(!root.CareerModeFirestoreBudget?.watchesHealthy?.(path))root.CareerModeFirestoreBudget?.wantFresh?.(path);}}
341:   async function pssrTick(light=false){if(!pssrSharedMarker()||root.document?.visibilityState==="hidden"||busy)return;const request=pssrRequestContext();if(!request)return;if(contextKey&&contextKey!==request.key){view=null;draft=null;contextKey="";renderedContextKey="";}if(view?.state?.phase==="RESULTS_READY"&&view.allResults?.playerOne&&view.allResults?.playerTwo)return;const active=pssrField("seasonEntry");if(view||active&&!active.classList.contains("hidden")){if(light!==true&&active&&!active.classList.contains("hidden"))pssrScreenFresh(request);try{await pssrRefresh(light===true);}catch(_error){}}}
342:   // r101 (hunt H1 lead; Nik's card 2026-12-01 19:21 UTC "Add the backup check"): the #1596 wait check, for the results wait.
343:   // While this phone has confirmed its result and waits on the rival's, both timed checks stop as long as the wait listener
344:   // looks healthy (Season Commit's waitingListenerHealthy counts the seasonResults watch, and pssrWaitHealthy holds the 3 s
345:   // check), and "healthy" has no confirm window of its own (a cached copy ends it at once, silence never does). So one late or
346:   // lost delivery of the rival's confirm held "CONFIRMED · WAITING FOR ..." until the screen was touched. During that wait the
347:   // 15 s check keeps running and reads the season's shared results from the server (readServerNext, so no copy the listener
348:   // left behind is reused); the 3 s check stays held back. One light check per 15 s on the waiting phone for the first 3
349:   // minutes of the wait (FAST_POLL_WINDOW_MS), then one per 60 s; a delivery still wakes the screen at once. A failed light
350:   // read keeps the view, so the next wait check reads again. Nothing extra while this phone has not confirmed yet.
351:   function pssrWaitCheckPath(){try{if(!pssrWaitingKey())return "";const request=pssrRequestContext();return request&&request.rivalryId&&Number.isInteger(request.seasonNumber)?`rivalries/${request.rivalryId}/seasonResults/season_${request.seasonNumber}`:"";}catch(_error){return "";}}
352:   // r101 Fable FC3-01: leaving the waiting screens (History, a squad, Settings) no longer forgets the wait, so coming back
353:   // does not start a new 3-minute run of 15 s checks (a browsing manager stayed at 4 checks a minute); the key carries the
354:   // season, so a new wait still gets its own window, and the W5 Showdown reset clears it. FC3-03: the wait's own clock is
355:   // steady (performance.now(); its three times are only compared with each other), so a phone clock set back neither pauses
356:   // the check nor stretches the fast window.
357:   const pssrSteadyNow=()=>{try{const p=root.performance;if(p&&typeof p.now==="function")return p.now();}catch(_error){}return Date.now();};
358:   const WAIT_CHECK_SLOW_MS=60000;let waitCheckKey="",waitCheckSince=0,waitCheckLast=0;
359:   function pssrWaitCheck(){const path=pssrWaitCheckPath();if(!path)return;if(busy||root.document?.visibilityState==="hidden"||root.navigator?.onLine===false)return;const key=pssrWaitingKey(),now=pssrSteadyNow();if(key!==waitCheckKey){waitCheckKey=key;waitCheckSince=now;waitCheckLast=0;}if(now-waitCheckSince>=FAST_POLL_WINDOW_MS&&now-waitCheckLast<WAIT_CHECK_SLOW_MS-1000)return;waitCheckLast=now;try{root.CareerModeFirestoreBudget?.readServerNext?.(path);}catch(_error){}void pssrTick(true);}
360:   function pssrInstall(){if(installed)return true;installed=true;if(root.document){root.document.addEventListener("click",pssrCapture,true);root.document.addEventListener("input",pssrDraftChange,true);root.document.addEventListener("change",pssrDraftChange,true);}root.addEventListener?.("career-mode-shared-season-cursor-change",()=>void pssrTick());if(typeof root.setInterval==="function"){pollTimer=root.setInterval(()=>{if(!root.CareerModeProductionSharedSeasonCommit?.waitingListenerHealthy?.())void pssrTick();else pssrWaitCheck();},POLL_MS);root.setInterval(pssrFastTick,FAST_POLL_MS);}return true;}
```

## FILE: js/sharedSeasonResults.js (80 lines in total)
### lines 35-58
```javascript
35:   function ssrNormalizeResult(value,teamCount){
36:     const europaLeague=ssrEuropaLeague(value,"SEASON_RESULTS_PAYLOAD_INVALID");
37:     const position=ssrNumber(value.leaguePosition),points=ssrNumber(value.leaguePoints),goals=ssrNumber(value.leagueGoals),maxPoints=(teamCount-1)*2*3;
38:     if(!Number.isInteger(position)||position<1||position>teamCount)ssrFail("SEASON_RESULTS_POSITION_INVALID");
39:     if(!Number.isInteger(points)||points<0||points>maxPoints)ssrFail("SEASON_RESULTS_POINTS_INVALID");
40:     if(!Number.isInteger(goals)||goals<0||goals>300)ssrFail("SEASON_RESULTS_GOALS_INVALID");
41:     for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")ssrFail("SEASON_RESULTS_PAYLOAD_INVALID");}
42:     return {leaguePosition:position,leaguePoints:points,leagueGoals:goals,domesticCup:value.domesticCup,championsLeague:value.championsLeague,topScorer:value.topScorer,topAssist:value.topAssist,...(europaLeague?{europaLeague:true}:{}),...(Object.hasOwn(value,"primePack")?{primePack:value.primePack}:{}),...(value.sacked===true?{sacked:true}:{})};
43:   }
44:   function ssrReceipt(value){ssrExact(value,["operationId","baseRevision","actorRole","type","commandHash"],"SEASON_RESULTS_STATE_INVALID");if(!OPERATION.test(value.operationId)||!Number.isInteger(value.baseRevision)||value.baseRevision<0||!ROLES.includes(value.actorRole)||value.type!=="publish-result"||!HASH.test(value.commandHash))ssrFail("SEASON_RESULTS_STATE_INVALID");return value;}
45:   async function ssrVerifyState(value,teamCount,cryptoImpl){
46:     ssrExact(value,STATE_KEYS,"SEASON_RESULTS_STATE_INVALID");const core=ssrClone(value),hash=core.contentHash;delete core.contentHash;
47:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||!Number.isInteger(value.seasonNumber)||value.seasonNumber<1||!PHASES.includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>2||!HASH.test(hash))ssrFail("SEASON_RESULTS_STATE_INVALID");
48:     ssrRoleList(value.publishedRoles);
49:     ssrExact(value.results,ROLES,"SEASON_RESULTS_STATE_INVALID");
50:     for(const role of ROLES){const result=value.results[role];if(result!==null)ssrNormalizeResult(result,teamCount);if(value.publishedRoles.includes(role)!==(result!==null))ssrFail("SEASON_RESULTS_STATE_INVALID");}
51:     if(value.publishedRoles.length!==value.revision)ssrFail("SEASON_RESULTS_STATE_INVALID");
52:     if(value.phase==="COLLECTING"&&value.publishedRoles.length!==1)ssrFail("SEASON_RESULTS_STATE_INVALID");
53:     if(value.phase==="RESULTS_READY"&&value.publishedRoles.length!==2)ssrFail("SEASON_RESULTS_STATE_INVALID");
54:     if(!Array.isArray(value.receipts)||value.receipts.length!==value.revision)ssrFail("SEASON_RESULTS_STATE_INVALID");value.receipts.forEach(ssrReceipt);
55:     if(new Set(value.receipts.map(receipt=>receipt.operationId)).size!==value.receipts.length||value.receipts.some((receipt,index)=>receipt.baseRevision!==index))ssrFail("SEASON_RESULTS_STATE_INVALID");
56:     if(await ssrHash(core,cryptoImpl)!==hash)ssrFail("SEASON_RESULTS_STATE_HASH_MISMATCH");
57:     return ssrFreeze(ssrClone(value));
58:   }
```
### lines 65-75
```javascript
65:     async function apply({state=null,setup,careerStart,transferChallenge,seasonNumber,actorRole,command}){
66:       const confirmed=ssrConfirmedSetup(setup);ssrCareerReady(careerStart);const season=ssrSeason(seasonNumber,confirmed.totalSeasons);ssrTransferComplete(transferChallenge,season);const role=ssrRole(actorRole),cmd=ssrCommand(command,teams),current=state?await verifyState(state):null;
67:       if(current&&current.seasonNumber!==season)ssrFail("SEASON_RESULTS_SEASON_MISMATCH");
68:       const commandHash=await ssrHash({actorRole:role,...cmd},cryptoImpl);
69:       if(current){const prior=current.receipts.find(receipt=>receipt.operationId===cmd.operationId);if(prior){if(prior.actorRole!==role||prior.baseRevision!==cmd.baseRevision||prior.type!==cmd.type||prior.commandHash!==commandHash)ssrFail("SEASON_RESULTS_IDEMPOTENCY_CONFLICT");return ssrFreeze({ok:true,idempotent:true,state:current});}}
70:       const revision=current?current.revision:0;if(cmd.baseRevision!==revision)ssrFail("SEASON_RESULTS_STALE_BASE_REVISION");if(current&&current.phase==="RESULTS_READY")ssrFail("SEASON_RESULTS_ALREADY_READY");if(current&&current.publishedRoles.includes(role))ssrFail("SEASON_RESULTS_ROLE_ALREADY_PUBLISHED");
71:       const core=current?ssrClone(current):{schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber:season,phase:"COLLECTING",revision:0,publishedRoles:[],results:{playerOne:null,playerTwo:null},receipts:[]};delete core.contentHash;
72:       core.results[role]=cmd.result;core.publishedRoles.push(role);core.receipts.push({operationId:cmd.operationId,baseRevision:revision,actorRole:role,type:cmd.type,commandHash});core.revision=revision+1;if(core.publishedRoles.length===2)core.phase="RESULTS_READY";
73:       const next=await seal(core);await verifyState(next);return ssrFreeze({ok:true,idempotent:false,state:next});
74:     }
75:     function projectForRole(state,role){ssrRole(role);const current=ssrClone(state),opponent=role==="playerOne"?"playerTwo":"playerOne";const ready=current.phase==="RESULTS_READY";return ssrFreeze({schemaVersion:current.schemaVersion,runtimeRevision:current.runtimeRevision,seasonNumber:current.seasonNumber,phase:current.phase,revision:current.revision,publishedRoles:[...current.publishedRoles],managerRole:role,ownResult:current.results[role],opponentResult:ready?current.results[opponent]:null,allResults:ready?current.results:null});}
```

## FILE: js/sparkSharedSeasonResults.js (209 lines in total)
### lines 110-123
```javascript
110:   function ssrpPublicState(value,rivalryId,seasonNumber,teamCount){
111:     if(!value)return null;ssrpExact(value,PUBLIC_KEYS);
112:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonResults"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.runtimeRevision!==resultsModule.runtimeRevision||value.teamCount!==teamCount||![18,20].includes(value.teamCount)||!["COLLECTING","RESULTS_READY"].includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>2)ssrpFail("SEASON_RESULTS_PROVIDER_STATE_INVALID");
113:     ssrpRoleList(value.publishedRoles);for(const key of ["operationIds","operationHashes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==value.revision)ssrpFail("SEASON_RESULTS_PROVIDER_STATE_INVALID");}
114:     if(value.publishedRoles.length!==value.revision||new Set(value.operationIds).size!==value.operationIds.length||value.operationIds.some(id=>!OPERATION.test(id))||value.operationHashes.some(hash=>!HASH.test(hash))||value.baseRevisions.some((base,index)=>base!==index)||value.actorRoles.some((role,index)=>!ROLES.includes(role)||role!==value.publishedRoles[index]))ssrpFail("SEASON_RESULTS_PROVIDER_STATE_INVALID");
115:     if((value.phase==="COLLECTING"&&value.revision!==1)||(value.phase==="RESULTS_READY"&&value.revision!==2)||!/^session_[0-9a-f]{64}$/.test(value.activeSessionId||"")||!/^device_[0-9a-f]{32}$/.test(value.updatedByDeviceId||""))ssrpFail("SEASON_RESULTS_PROVIDER_STATE_INVALID");
116:     return ssrpFreeze({phase:value.phase,revision:value.revision,publishedRoles:[...value.publishedRoles],operationIds:[...value.operationIds],operationHashes:[...value.operationHashes],baseRevisions:[...value.baseRevisions],actorRoles:[...value.actorRoles]});
117:   }
118:   function ssrpLeagueProjection(value,rivalryId,teamCount){if(!value)return null;ssrpExact(value,PROJECTION_KEYS,"SEASON_RESULTS_LEAGUE_PROJECTION_INVALID");if(value.schemaVersion!==1||value.objectType!=="sharedLeagueProjection"||value.rivalryId!==rivalryId||value.teamCount!==teamCount||![18,20].includes(value.teamCount)||!Number.isFinite(ssrpTimestampMillis(value.createdAt)))ssrpFail("SEASON_RESULTS_LEAGUE_PROJECTION_INVALID");return value;}
119:   function ssrpPrivateState(value,rivalryId,seasonNumber,role,teamCount){
120:     if(!value)return null;ssrpExact(value,PRIVATE_KEYS,"SEASON_RESULTS_PRIVATE_STATE_INVALID");
121:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonResultRole"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.managerRole!==role||!OPERATION.test(value.operationId)||!HASH.test(value.commandHash)||!/^session_[0-9a-f]{64}$/.test(value.activeSessionId||"")||!/^device_[0-9a-f]{32}$/.test(value.updatedByDeviceId||"")||!Number.isFinite(ssrpTimestampMillis(value.publishedAt)))ssrpFail("SEASON_RESULTS_PRIVATE_STATE_INVALID");
122:     return ssrpFreeze({result:ssrpResultShape(value.result,teamCount),operationId:value.operationId,commandHash:value.commandHash});
123:   }
```
### lines 150-151
```javascript
150:   function ssrpProjection(ctx){const state=ctx.state;if(!state)return Object.freeze({ok:true,revision:0,state:null,managerRole:ctx.role,seasonNumber:ctx.seasonNumber,ownResult:null,opponentResult:null,allResults:null});const ownResult=ctx.own?ssrpClone(ctx.own.result):null,ready=state.phase==="RESULTS_READY",opponentResult=ready&&ctx.opponent?ssrpClone(ctx.opponent.result):null;let allResults=null;if(ready&&opponentResult){allResults={};allResults[ctx.role]=ownResult;allResults[ctx.opponentRole]=opponentResult;}return ssrpFreeze({ok:true,revision:state.revision,state:ssrpClone(state),managerRole:ctx.role,seasonNumber:ctx.seasonNumber,ownResult,opponentResult,allResults});}
151:   async function ssrpRead(options={}){try{ssrpValidateSdk(options);return await options.firebaseSdk.runTransaction(options.firestore,async transaction=>{const base=await ssrpContext(options,transaction);if(base.state&&base.state.phase==="RESULTS_READY")return ssrpProjection(await ssrpContext(options,transaction,{readOpponent:true}));return ssrpProjection(base);});}catch(error){return ssrpResultError(error);}}
```
### lines 160-206
```javascript
160:   async function ssrpPublishResult(options={}){
161:     try{ssrpValidateSdk(options);const operationId=ssrpNormalizeOperationId(options.operationId),baseRevision=Number(options.baseRevision);if(!Number.isInteger(baseRevision)||baseRevision<0||baseRevision>2)ssrpFail("SEASON_RESULTS_COMMAND_INVALID");
162:       const runPublishTransaction=()=>options.firebaseSdk.runTransaction(options.firestore,async transaction=>{
163:         const ctx=await ssrpContext(options,transaction),current=ctx.state,revision=current?current.revision:0,normalizedResult=await ssrpNormalizeResult(options.result,ctx.teamCount,ctx.setupState,ctx.career,ctx.transfer,ctx.seasonNumber,ctx.role,operationId,ctx.cryptoImpl),operationHash=await ssrpHash({actorRole:ctx.role,type:"publish-result",operationId,baseRevision},ctx.cryptoImpl),commandHash=await ssrpHash({actorRole:ctx.role,type:"publish-result",operationId,baseRevision,result:normalizedResult},ctx.cryptoImpl);
164:         if(current){const index=current.operationIds.indexOf(operationId);if(index>=0){if(current.operationHashes[index]!==operationHash||current.baseRevisions[index]!==baseRevision||current.actorRoles[index]!==ctx.role||!ctx.own||ctx.own.operationId!==operationId||ctx.own.commandHash!==commandHash)ssrpFail("SEASON_RESULTS_IDEMPOTENCY_CONFLICT");const projected=current.phase==="RESULTS_READY"?ssrpProjection(await ssrpContext(options,transaction,{readOpponent:true})):ssrpProjection(ctx);return ssrpFreeze({...projected,status:"accepted",replayed:true,needsRefresh:current.phase==="RESULTS_READY"});}}
165:         if(baseRevision!==revision)ssrpFail("SEASON_RESULTS_STALE_BASE_REVISION");if(current&&current.phase==="RESULTS_READY")ssrpFail("SEASON_RESULTS_ALREADY_READY");if(current&&current.publishedRoles.includes(ctx.role))ssrpFail("SEASON_RESULTS_ROLE_ALREADY_PUBLISHED");if(ctx.own)ssrpFail("SEASON_RESULTS_PRIVATE_STATE_INVALID");
166:         const next=current?ssrpClone(current):{phase:"COLLECTING",revision:0,publishedRoles:[],operationIds:[],operationHashes:[],baseRevisions:[],actorRoles:[]};next.publishedRoles.push(ctx.role);next.operationIds.push(operationId);next.operationHashes.push(operationHash);next.baseRevisions.push(revision);next.actorRoles.push(ctx.role);next.revision=revision+1;if(next.revision===2)next.phase="RESULTS_READY";
167:         const serverNow=ssrpServerTimestamp(ctx.sdk);transaction.set(ctx.refs.public,{schemaVersion:1,objectType:"sharedSeasonResults",rivalryId:ctx.rivalryId,seasonNumber:ctx.seasonNumber,runtimeRevision:resultsModule.runtimeRevision,phase:next.phase,revision:next.revision,teamCount:ctx.teamCount,publishedRoles:[...next.publishedRoles],operationIds:[...next.operationIds],operationHashes:[...next.operationHashes],baseRevisions:[...next.baseRevisions],actorRoles:[...next.actorRoles],activeSessionId:ctx.sessionId,updatedAt:serverNow,updatedByDeviceId:ctx.deviceId});transaction.set(ctx.refs.own,{schemaVersion:1,objectType:"sharedSeasonResultRole",rivalryId:ctx.rivalryId,seasonNumber:ctx.seasonNumber,managerRole:ctx.role,result:normalizedResult,operationId,commandHash,activeSessionId:ctx.sessionId,publishedAt:serverNow,updatedByDeviceId:ctx.deviceId});
168:         return ssrpFreeze({ok:true,status:"accepted",replayed:false,revision:next.revision,state:ssrpClone(next),managerRole:ctx.role,seasonNumber:ctx.seasonNumber,ownResult:ssrpClone(normalizedResult),opponentResult:null,allResults:null,needsRefresh:next.phase==="RESULTS_READY"});
169:       });
170:       // The league-projection preflight runs its own transaction, so a same-moment denial there gets the same recovery.
171:       const ssrpDenied=failure=>{const code=failure&&typeof failure.code==="string"?failure.code:"";return code==="permission-denied"||code==="firestore/permission-denied"||code==="permission_denied";};
172:       let projectionReady=false;
173:       const publishOnce=async()=>{if(!projectionReady){await ssrpEnsureLeagueProjection(options);projectionReady=true;}return await runPublishTransaction();};
174:       try{return await publishOnce();}
175:       catch(firstError){
176:         let error=firstError;
177:         if(!ssrpDenied(error))throw error;
178:         // A denied preflight can be a lost race to create the immutable league projection. The projection now exists,
179:         // so retry the idempotent preflight and the publish once instead of depending on the rival's publish landing.
180:         if(!projectionReady){try{return await publishOnce();}catch(retryError){if(!ssrpDenied(retryError))throw retryError;error=retryError;}}
181:         const sdk=options.firebaseSdk;
182:         const rivalryId=ssrpNormalizeRivalryId(options.rivalryId),seasonNumber=Number(options.seasonNumber);if(!Number.isInteger(seasonNumber)||seasonNumber<1||seasonNumber>10)throw error;
183:         // Race fix: the production SDK bundle (productionFirebaseRuntime firestoreSdk) and the emulator
184:         // journey expose only doc/runTransaction/serverTimestamp, so a getDoc-only re-read never ran and the
185:         // loser of two simultaneous taps saw the raw permission-denied. The fresh read of the public document
186:         // now goes through a read-only transaction when getDoc is absent (same Rules, same document).
187:         const readPublic=async()=>{const ref=sdk.doc(options.firestore,"rivalries",rivalryId,"seasonResults",`season_${seasonNumber}`);return typeof sdk.getDoc==="function"?await sdk.getDoc(ref):await sdk.runTransaction(options.firestore,transaction=>transaction.get(ref));};
188:         // Job 31: the rival's winning write can land a moment after this denial is reported, so a readable
189:         // public document that does not show it yet is re-read twice more (250 ms, then 500 ms) before the
190:         // denial is surfaced. An unreadable document (stranger) is still answered after exactly one read.
191:         for(let attempt=0;attempt<3;attempt+=1){
192:           if(attempt>0)await new Promise(resolve=>setTimeout(resolve,250*attempt));
193:           let fresh;
194:           try{fresh=ssrpSnapshot(await readPublic());}
195:           catch(readError){
196:             // A denied re-read (stranger) answers at once; a contended or transient re-read is retried like a stale one.
197:             if(ssrpDenied(readError))throw error;
198:             continue;
199:           }
200:           if(fresh&&Array.isArray(fresh.operationIds)&&fresh.operationIds.includes(operationId))return await runPublishTransaction();
201:           if(fresh&&Number.isInteger(fresh.revision)&&fresh.revision>baseRevision)ssrpFail("SEASON_RESULTS_STALE_BASE_REVISION");
202:         }
203:         throw error;
204:       }
205:     }catch(error){return ssrpResultError(error);}
206:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 102-134
```
102:     function ssjrResultsPublicUpdateShape(root, rivalryId, seasonId) {
103:       return ssjrResultsPublicExactKeys(root)
104:         && root.schemaVersion == 1
105:         && root.objectType == 'sharedSeasonResults'
106:         && root.rivalryId == rivalryId
107:         && root.seasonNumber is int
108:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
109:         && root.runtimeRevision == '1.9.1-r9'
110:         && root.teamCount is int
111:         && root.teamCount in [18,20]
112:         && root.teamCount == resource.data.teamCount
113:         && root.teamCount == ssjrResultsProjectedTeamCount(rivalryId)
114:         && root.phase == 'RESULTS_READY'
115:         && root.revision == 2
116:         && ssjrResultsRoleListValid(root.publishedRoles)
117:         && root.publishedRoles.size() == 2
118:         && root.operationIds is list
119:         && root.operationIds.size() == 2
120:         && root.operationHashes is list
121:         && root.operationHashes.size() == 2
122:         && root.baseRevisions is list
123:         && root.baseRevisions.size() == 2
124:         && root.actorRoles is list
125:         && root.actorRoles.size() == 2
126:         && root.updatedAt == request.time;
127:     }
128:     function ssjrResultsPublicPrefixPreserved(before, after) {
129:       return after.publishedRoles[0] == before.publishedRoles[0]
130:         && after.operationIds[0] == before.operationIds[0]
131:         && after.operationHashes[0] == before.operationHashes[0]
132:         && after.baseRevisions[0] == before.baseRevisions[0]
133:         && after.actorRoles[0] == before.actorRoles[0];
134:     }
```
### lines 204-241
```
204:     // Audit R84 F01 (r85): the second publish (revision 1 -> 2) now carries the same write authority as the first. Before,
205:     // it was bound only to rivalry membership (through the role-private document's ssjrEntitled).
206:     function ssjrResultsValidUpdate(rivalryId, seasonId) {
207:       let before = resource.data;
208:       let after = request.resource.data;
209:       let role = ssjrActorRole(rivalryId);
210:       let i = before.revision;
211:       return ssjrResultsPublicUpdateShape(after, rivalryId, seasonId)
212:         && before.revision == 1
213:         && ssjrResultsPublicPrefixPreserved(before, after)
214:         && ssjrResultsPrivateLinked(rivalryId, seasonId, after, role)
215:         && ssjrWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId);
216:     }
217:     function ssjrResultsPrivateCreateValid(rivalryId, seasonId, managerRole) {
218:       let after = request.resource.data;
219:       let public = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonResults/$(seasonId)).data;
220:       let i = public.revision - 1;
221:       return ssjrResultsPrivateBase(after, rivalryId, seasonId, managerRole, public.teamCount)
222:         && (!('primePack' in after.result) || ssjrPackPoints(rivalryId, seasonId, managerRole, after.result.primePack))
223:         && public.schemaVersion == 1
224:         && public.objectType == 'sharedSeasonResults'
225:         && public.runtimeRevision == '1.9.1-r9'
226:         && public.seasonNumber == after.seasonNumber
227:         && public.operationIds[i] == after.operationId
228:         && (public.revision == 1 || public.operationIds[i] != public.operationIds[0])
229:         && ssjrResultsValidHash(public.operationHashes[i])
230:         && public.baseRevisions[i] == public.revision - 1
231:         && public.actorRoles[i] == managerRole
232:         && public.publishedRoles[i] == managerRole
233:         && public.activeSessionId == after.activeSessionId
234:         && public.updatedByDeviceId == after.updatedByDeviceId
235:         && public.updatedAt == request.time;
236:     }
237:     function ssjrResultsPrivateReadable(rivalryId, seasonId, managerRole) {
238:       let public = get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonResults/$(seasonId)).data;
239:       return ssjrEntitled(rivalryId)
240:         && (managerRole == ssjrActorRole(rivalryId) || public.phase == 'RESULTS_READY');
241:     }
```
### lines 421-433
```
421: // SSJR_SEASON_RESULTS_MATCH_BEGIN
422:       match /seasonResults/{seasonId} {
423:         allow get: if ssjrEntitled(rivalryId);
424:         allow list, delete: if false;
425:         allow create: if ssjrResultsValidCreate(rivalryId, seasonId);
426:         allow update: if ssjrResultsValidUpdate(rivalryId, seasonId);
427: 
428:         match /roles/{managerRole} {
429:           allow get: if ssjrResultsPrivateReadable(rivalryId, seasonId, managerRole);
430:           allow list, update, delete: if false;
431:           allow create: if ssjrResultsPrivateCreateValid(rivalryId, seasonId, managerRole);
432:         }
433:       }
```

(End of packet G1. Answer with the report only.)

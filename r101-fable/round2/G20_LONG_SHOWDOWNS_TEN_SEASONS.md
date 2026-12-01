# Fable 5.2 bounded hunt G20: Long Showdowns: 10 seasons, season counters, perfect 15, Golden 150, the season-10 close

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
A 10-season Showdown is the longest run and the top goal ("smooth for 10 seasons"):
- **Counters:** each season's commit advances the season number once (js/sharedSeasonCommit.js `sscApply`; js/sparkSharedMultiSeasonProgression.js `msp13CommitPhase`, `msp13Read`); the last season (season = season count) or a Sacked season makes the Showdown terminal; Terminal Close then finalizes (`stcPrepareProgress`, `stcAdvanceProgress`, `stcFinalize`) with the score per season (`stcScoreResult`, `stcCommitScores`).
- **Points:** per season at most 15 (a perfect season); Champions League 5 or Europa League 3 (never both), league 3, cup 1, bonus 1, awards 1, Prime Pack 4/3/2/1. The shared scoring is js/sharedCanonicalScoring.js; Final Reconciliation (js/sharedFinalReconciliation.js) checks the final view.
- **Golden Showdown:** a finished 10-season Showdown, all 10 seasons played (Sacked in season 10 still counts), and a manager on 150. Each manager is judged alone, so 150-150 is a DRAW and Golden for both (`goldenShowdownManagers`; the Final Winner frame `goldenFrame`). No 11 or 110 anywhere.
- Reads matter over 10 seasons (Spark free tier): Nik's minimum is 14 seasons a day.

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
- Then one block per finding: ID (G20-01, G20-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Counters.** Over 10 seasons, can the season number skip, repeat or pass the season count (season 11), can the Showdown go terminal early (season 9 of 10) or never (season 10 committed but not terminal), or can a 1/3/5-season Showdown run on?
2. **Points over 10 seasons.** Can the running total, the per-season rows or the final total differ between the scoring, Terminal Close's scores and Final Reconciliation (a season counted twice, a Prime Pack award lost, Europa League and Champions League both counted in one season)? Can a season score more than 15?
3. **Golden and perfect.** Is Golden given exactly for 150 over 10 played seasons (Sacked in season 10 counts, Sacked earlier does not), to each manager alone, and never for 1/3/5 seasons, an ended-early Showdown or a total of 149/151? Do `goldenShowdownManagers` and `goldenFrame` agree?
4. **The season-10 close.** Does Terminal Close at season 10 run once with all 10 season scores, and do the Rules accept it (the progress shape, the per-season score list at its longest)?
5. **Drift over time.** Is there any counter, list or note here that grows each season and can hit a bound, a size limit or a slow path by season 10 (per-season lists in the shared record, kept copies, progress arrays)?

## Known (do not report)
- Scoring constants and the published result shape are frozen; a change of points is out of scope unless a code path disagrees with the rules above.
- No tiebreak anywhere: 150-150 is a DRAW and Golden for both (G2 rule, by design).
- FR5-x stage edges and FR5-x teamCount: NOT A BUG; FR4-cc1 score bounds: NOT A BUG; FR4-cc3 draw mapping: NOT A BUG.
- FC1-01 (the Final Winner trophy read's retry delay rounding) is fixed in PR #1694 (KNOWN); #1694 does not change any function in this packet.
- Final Winner display and History after the close are hunted in G12 and G15.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/sharedSeasonCommit.js (81 lines in total)
### lines 57-75
```javascript
57:     async function sscApply({state=null,setup,seasonResults,seasonNumber,actorRole,command}){
58:       const confirmed=sscSetup(setup),role=sscRole(actorRole),ready=await readyResults(seasonResults,seasonNumber,confirmed.totalSeasons),cmd=sscCommand(command),current=state?await sscVerifyState(state):null;
59:       if(current&&current.seasonNumber!==seasonNumber)sscFail("SEASON_COMMIT_SEASON_MISMATCH");
60:       if(current&&(current.resultsContentHash!==ready.contentHash||current.resultsRevision!==ready.revision))sscFail("SEASON_COMMIT_RESULTS_REVISION_MISMATCH");
61:       const commandHash=await sscHash({actorRole:role,...cmd},cryptoImpl);
62:       if(current){const prior=current.receipts.find(receipt=>receipt.operationId===cmd.operationId);if(prior){if(prior.actorRole!==role||prior.baseRevision!==cmd.baseRevision||prior.type!==cmd.type||prior.commandHash!==commandHash)sscFail("SEASON_COMMIT_IDEMPOTENCY_CONFLICT");return sscFreeze({ok:true,idempotent:true,state:current});}}
63:       const revision=current?current.revision:0;if(cmd.baseRevision!==revision)sscFail("SEASON_COMMIT_STALE_BASE_REVISION");
64:       if(cmd.type==="commit-season"){
65:         if(current)sscFail("SEASON_COMMIT_ALREADY_COMMITTED");
66:         if(role!==confirmed.coordinatorRole)sscFail("SEASON_COMMIT_COORDINATOR_REQUIRED");
67:         const core={schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber,phase:"COMMITTED",revision:1,resultsRevision:ready.revision,resultsContentHash:ready.contentHash,results:{playerOne:sscResult(ready.results.playerOne,teams),playerTwo:sscResult(ready.results.playerTwo,teams)},acknowledgedRoles:[],receipts:[{operationId:cmd.operationId,baseRevision:0,actorRole:role,type:cmd.type,commandHash}]};
68:         const next=await seal(core);await sscVerifyState(next);return sscFreeze({ok:true,idempotent:false,state:next});
69:       }
70:       if(!current)sscFail("SEASON_COMMIT_NOT_COMMITTED");
71:       if(current.phase==="ACKNOWLEDGED")sscFail("SEASON_COMMIT_ALREADY_ACKNOWLEDGED");
72:       if(current.acknowledgedRoles.includes(role))sscFail("SEASON_COMMIT_ROLE_ALREADY_ACKNOWLEDGED");
73:       const core=sscClone(current);delete core.contentHash;core.acknowledgedRoles.push(role);core.receipts.push({operationId:cmd.operationId,baseRevision:revision,actorRole:role,type:cmd.type,commandHash});core.revision=revision+1;if(core.acknowledgedRoles.length===2)core.phase="ACKNOWLEDGED";
74:       const next=await seal(core);await sscVerifyState(next);return sscFreeze({ok:true,idempotent:false,state:next});
75:     }
```

## FILE: js/sparkSharedMultiSeasonProgression.js (111 lines in total)
### lines 42-105
```javascript
42:   function msp13CommitPhase(value,rivalryId,seasonNumber){
43:     if(!value)return "missing";
44:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber||value.runtimeRevision!=="1.9.1-r10"||!["COMMITTED","ACKNOWLEDGED"].includes(value.phase)||!Number.isInteger(value.revision)||value.revision<1||value.revision>3||value.resultsRevision!==2)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
45:     if(value.phase==="ACKNOWLEDGED"&&value.revision!==3)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
46:     if(value.phase==="COMMITTED"&&value.revision===3)msp13Fail("MULTI_SEASON_COMMIT_INVALID");
47:     return value.phase==="ACKNOWLEDGED"?"accepted":"pending";
48:   }
49:   async function msp13ReadAuthority(options,uid,rivalryId,sessionId,deviceId,now){
50:     const setupProvider=msp13SetupProvider();
51:     if(!setupProvider||typeof setupProvider.read!=="function")msp13Fail("MULTI_SEASON_SETUP_PROVIDER_UNAVAILABLE");
52:     const setupResult=await setupProvider.read(options);
53:     if(!setupResult||setupResult.ok!==true||!setupResult.state)msp13Fail(setupResult?.code||"MULTI_SEASON_SETUP_INVALID");
54:     const setup=msp13Setup(setupResult.state,rivalryId),sdk=msp13Sdk(options),db=options.firestore;
55:     return sdk.runTransaction(db,async tx=>{
56:       const account=await msp13Get(tx,msp13Path(sdk,db,"accounts",uid));msp13Account(account,uid);
57:       const device=await msp13Get(tx,msp13Path(sdk,db,"accounts",uid,"devices",deviceId));msp13DeviceState(device,deviceId);
58:       const rivalry=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId));const actor=msp13RivalryState(rivalry,rivalryId,uid);
59:       const session=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId,"sessions",sessionId));msp13SessionState(session,rivalryId,sessionId,actor.authorized,now);
60:       const phases=[];
61:       for(let seasonNumber=1;seasonNumber<=setup.totalSeasons;seasonNumber+=1){const stored=await msp13Get(tx,msp13Path(sdk,db,"rivalries",rivalryId,"seasonCommits",`season_${seasonNumber}`));phases.push(msp13CommitPhase(stored,rivalryId,seasonNumber));}
62:       let acceptedSeasons=0,gapSeen=false;
63:       for(const phase of phases){
64:         if(!gapSeen&&phase==="accepted"){acceptedSeasons+=1;continue;}
65:         if(phase!=="accepted")gapSeen=true;
66:         else msp13Fail("MULTI_SEASON_HISTORY_GAP");
67:       }
68:       return msp13Freeze({setup,managerRole:actor.managerRole,acceptedSeasons,commitPhases:phases});
69:     });
70:   }
71:   function msp13CreateProvider({progressionModule=null,historyProvider=null,authorityReader=msp13ReadAuthority}={}){
72:     const resolvedProgression=progressionModule||msp13ProgressionModule();
73:     if(!resolvedProgression||typeof resolvedProgression.createProtocol!=="function")msp13Fail("MULTI_SEASON_PROTOCOL_UNAVAILABLE");
74:     if(typeof authorityReader!=="function")msp13Fail("MULTI_SEASON_AUTHORITY_READER_UNAVAILABLE");
75:     const protocol=resolvedProgression.createProtocol();
76:     async function msp13Read(options={}){
77:       try{
78:         const rivalryId=msp13Rivalry(options.rivalryId),sessionId=msp13Session(options.sessionId),deviceId=msp13Device(options.deviceId),uid=msp13Uid(options.user),now=msp13Now(options.nowEpochMs);msp13Sdk(options);
79:         const authority=await authorityReader(options,uid,rivalryId,sessionId,deviceId,now);
80:         if(!authority||!authority.setup||!ROLES.includes(authority.managerRole)||!Number.isInteger(authority.acceptedSeasons)||authority.acceptedSeasons<0||authority.acceptedSeasons>authority.setup.totalSeasons)msp13Fail("MULTI_SEASON_AUTHORITY_INVALID");
81:         let history=null;
82:         if(authority.acceptedSeasons>0){
83:           const resolvedHistory=historyProvider||msp13HistoryProvider();if(!resolvedHistory||typeof resolvedHistory.read!=="function")msp13Fail("MULTI_SEASON_HISTORY_PROVIDER_UNAVAILABLE");
84:           const historyResult=await resolvedHistory.read({...options,rivalryId,sessionId,deviceId,throughSeason:authority.acceptedSeasons});
85:           if(!historyResult||historyResult.ok!==true||historyResult.authoritative!==true||historyResult.phase!=="HISTORY_CONVERGED"||!historyResult.projection)msp13Fail(historyResult?.code||"MULTI_SEASON_HISTORY_UNAVAILABLE");
86:           history=historyResult.projection;
87:         }
88:         const state=protocol.derive({rivalryId,setup:authority.setup,history});
89:         if(state.acceptedSeasons!==authority.acceptedSeasons)msp13Fail("MULTI_SEASON_ACCEPTED_PREFIX_MISMATCH");
90:         const latest=history?.seasonHistory?.[history.seasonHistory.length-1]||null;
91:         const dashboard=history?{
92:           acceptedSeasons:history.acceptedSeasons,
93:           managerTotals:{playerOne:Number(history.managerRecords?.playerOne?.totalPoints)||0,playerTwo:Number(history.managerRecords?.playerTwo?.totalPoints)||0},
94:           lastSeason:latest?{
95:             seasonNumber:latest.roundNumber,
96:             winner:latest.winner,
97:             playerOne:{leaguePosition:latest.playerOne.leaguePosition,score:latest.playerOne.scoring.total},
98:             playerTwo:{leaguePosition:latest.playerTwo.leaguePosition,score:latest.playerTwo.scoring.total}
99:           }:null
100:         }:{acceptedSeasons:0,managerTotals:{playerOne:0,playerTwo:0},lastSeason:null};
101:         // Retain the committed history this read already verified. Screen-local History
102:         // can still point at the previous season after the active cursor advances.
103:         return msp13Freeze({ok:true,authoritative:true,runtimeRevision:RUNTIME_REVISION,phase:state.phase,revision:state.revision,rivalryId,managerRole:authority.managerRole,state,dashboard,projection:history});
104:       }catch(error){return msp13Error(error);}
105:     }
```

## FILE: js/sharedCanonicalScoring.js (55 lines in total)
### lines 1-55
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedCanonicalScoring=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r11";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const RESULT_KEYS=Object.freeze(["leaguePosition","leaguePoints","leagueGoals","domesticCup","championsLeague","topScorer","topAssist"]);
11:   const BREAKDOWN_KEYS=Object.freeze(["championsLeague","leagueTitle","domesticCup","performanceBonus","individualAwardsBonus","total","triggers"]);
12:   const TRIGGER_KEYS=Object.freeze(["hundredLeaguePoints","hundredLeagueGoals","topScorer","topAssist"]);
13:   const STATE_KEYS=Object.freeze(["schemaVersion","runtimeRevision","seasonNumber","phase","revision","seasonCommitRevision","seasonCommitContentHash","scoring","winner","contentHash"]);
14:   const HASH=/^sha256:[0-9a-f]{64}$/;
15:   const RULES=Object.freeze({championsLeague:5,leagueTitle:3,domesticCup:1,performanceBonus:1,individualAwardsBonus:1,europaLeague:3,primePack:4});
16:   // r80 Europa League: a sparse 8th result key. It is present only when that manager won the Europa League, and then it is exactly
17:   // true with championsLeague false (one manager's season is CL or EL, never both; the two managers are never compared). A result
18:   // without the key is the unchanged 7-key r79 shape, so every hash over old results stays byte-identical. The breakdown carries
19:   // europaLeague:3 only for such a result.
20:   const EUROPA_LEAGUE="europaLeague";
21:   // r88 Prime Pack: a sparse 9th key, primePack 1 to 4 for the manager who named the season's masked Icon first
22:   // (new R88 Showdowns only; the Rules tie it to that season's iconRounds record). Worth 4, 3, 2 or 1 by the stage of the right guess; a season scores at most 15.
23:   const PRIME_PACK="primePack";
24: 
25:   function scFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
26:   function scPlain(value){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
27:   function scExact(value,keys,code="CANONICAL_SCORING_VALUE_INVALID"){if(!scPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))scFail(code);return value;}
28:   function scClone(value){return JSON.parse(JSON.stringify(value));}
29:   function scFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(scFreeze);Object.freeze(value);}return value;}
30:   function scCanonical(value){if(Array.isArray(value))return `[${value.map(scCanonical).join(",")}]`;if(scPlain(value))return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${scCanonical(value[key])}`).join(",")}}`;return JSON.stringify(value);}
31:   async function scHash(value,cryptoImpl){if(!cryptoImpl?.subtle||typeof TextEncoder==="undefined")scFail("CANONICAL_SCORING_CRYPTO_UNAVAILABLE");const digest=await cryptoImpl.subtle.digest("SHA-256",new TextEncoder().encode(scCanonical(value)));return `sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}`;}
32:   function scTeamCount(value){if(!Number.isInteger(value)||value<2||value>20)scFail("CANONICAL_SCORING_TEAM_COUNT_INVALID");return value;}
33:   function scEuropaLeague(value,code){if(!scPlain(value))scFail(code);const won=Object.hasOwn(value,EUROPA_LEAGUE);scExact(value,[...RESULT_KEYS,...(won?[EUROPA_LEAGUE]:[]),...(Object.hasOwn(value,PRIME_PACK)?[PRIME_PACK]:[]),...(Object.hasOwn(value,"sacked")?["sacked"]:[])],code);if(won&&(value.europaLeague!==true||value.championsLeague!==false))scFail(code);if(Object.hasOwn(value,PRIME_PACK)&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))scFail(code);if(Object.hasOwn(value,"sacked")&&value.sacked!==true)scFail(code);return won;}
34:   function scResult(value,teamCount){const europaLeague=scEuropaLeague(value,"CANONICAL_SCORING_RESULTS_INVALID");const position=Number(value.leaguePosition),points=Number(value.leaguePoints),goals=Number(value.leagueGoals),maxPoints=(teamCount-1)*2*3;if(!Number.isInteger(position)||position<1||position>teamCount||!Number.isInteger(points)||points<0||points>maxPoints||!Number.isInteger(goals)||goals<0||goals>300)scFail("CANONICAL_SCORING_RESULTS_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")scFail("CANONICAL_SCORING_RESULTS_INVALID");}return {leaguePosition:position,leaguePoints:points,leagueGoals:goals,domesticCup:value.domesticCup,championsLeague:value.championsLeague,topScorer:value.topScorer,topAssist:value.topAssist,...(europaLeague?{europaLeague:true}:{}),...(Object.hasOwn(value,"primePack")?{primePack:value.primePack}:{}),...(value.sacked===true?{sacked:true}:{})};}
35:   function scBreakdown(result){
36:     const hundredLeaguePoints=result.leaguePoints>=100,hundredLeagueGoals=result.leagueGoals>=100,topScorer=result.topScorer,topAssist=result.topAssist;
37:     const breakdown={championsLeague:result.championsLeague?RULES.championsLeague:0,...(result.europaLeague===true?{europaLeague:RULES.europaLeague}:{}),...(Number.isInteger(result.primePack)&&result.primePack>=1&&result.primePack<=RULES.primePack?{primePack:result.primePack}:{}),leagueTitle:result.leaguePosition===1?RULES.leagueTitle:0,domesticCup:result.domesticCup?RULES.domesticCup:0,performanceBonus:(hundredLeaguePoints||hundredLeagueGoals)?RULES.performanceBonus:0,individualAwardsBonus:(topScorer||topAssist)?RULES.individualAwardsBonus:0,total:0,triggers:{hundredLeaguePoints,hundredLeagueGoals,topScorer,topAssist}};
38:     breakdown.total=breakdown.championsLeague+(breakdown.europaLeague||0)+(breakdown.primePack||0)+breakdown.leagueTitle+breakdown.domesticCup+breakdown.performanceBonus+breakdown.individualAwardsBonus;return breakdown;
39:   }
40:   function scWinner(results,scoring){if(scoring.playerOne.total>scoring.playerTwo.total)return "playerOne";if(scoring.playerTwo.total>scoring.playerOne.total)return "playerTwo";return "draw";}
41:   function scValidateBreakdown(value){const europaLeague=scPlain(value)&&Object.hasOwn(value,EUROPA_LEAGUE),icon=scPlain(value)&&Object.hasOwn(value,PRIME_PACK);scExact(value,[...BREAKDOWN_KEYS,...(europaLeague?[EUROPA_LEAGUE]:[]),...(icon?[PRIME_PACK]:[])],"CANONICAL_SCORING_STATE_INVALID");if(europaLeague&&(value.europaLeague!==RULES.europaLeague||value.championsLeague!==0))scFail("CANONICAL_SCORING_STATE_INVALID");if(icon&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=RULES.primePack))scFail("CANONICAL_SCORING_STATE_INVALID");scExact(value.triggers,TRIGGER_KEYS,"CANONICAL_SCORING_STATE_INVALID");for(const key of ["championsLeague","leagueTitle","domesticCup","performanceBonus","individualAwardsBonus","total"]){if(!Number.isInteger(value[key])||value[key]<0||value[key]>15)scFail("CANONICAL_SCORING_STATE_INVALID");}for(const key of TRIGGER_KEYS){if(typeof value.triggers[key]!=="boolean")scFail("CANONICAL_SCORING_STATE_INVALID");}return value;}
42: 
43:   async function scCreateProtocol({teamCount,cryptoImpl=root.crypto,seasonCommitModule=(typeof require==="function"?require("./sharedSeasonCommit.js"):root.CareerModeSharedSeasonCommit)}={}){
44:     const teams=scTeamCount(teamCount);if(!seasonCommitModule||typeof seasonCommitModule.createProtocol!=="function")scFail("CANONICAL_SCORING_SEASON_COMMIT_PROTOCOL_UNAVAILABLE");const commitProtocol=await seasonCommitModule.createProtocol({teamCount:teams,cryptoImpl});
45:     function scScoreAuthoritativeResults(value){scExact(value,ROLES,"CANONICAL_SCORING_RESULTS_INVALID");const results={playerOne:scResult(value.playerOne,teams),playerTwo:scResult(value.playerTwo,teams)},scoring={playerOne:null,playerTwo:null};scoring.playerOne=scBreakdown(results.playerOne);scoring.playerTwo=scBreakdown(results.playerTwo);return scFreeze({results,scoring,winner:scWinner(results,scoring)});}
46:     async function scAcknowledgedCommit(value){let verified;try{verified=await commitProtocol.verifyState(value);}catch(_error){scFail("CANONICAL_SCORING_SEASON_COMMIT_INVALID");}if(verified.phase!=="ACKNOWLEDGED"||verified.revision!==3||!verified.results?.playerOne||!verified.results?.playerTwo)scFail("CANONICAL_SCORING_SEASON_COMMIT_NOT_ACKNOWLEDGED");return verified;}
47:     async function scSealState(core){return scFreeze({...scClone(core),contentHash:await scHash(core,cryptoImpl)});}
48:     async function scReconcile({seasonCommit}){const committed=await scAcknowledgedCommit(seasonCommit),projection=scScoreAuthoritativeResults(committed.results);const core={schemaVersion:1,runtimeRevision:RUNTIME_REVISION,seasonNumber:committed.seasonNumber,phase:"SCORING_RECONCILED",revision:1,seasonCommitRevision:committed.revision,seasonCommitContentHash:committed.contentHash,scoring:projection.scoring,winner:projection.winner};return scSealState(core);}
49:     async function scVerifyScoringState(value,{seasonCommit}={}){scExact(value,STATE_KEYS,"CANONICAL_SCORING_STATE_INVALID");const core=scClone(value),hash=core.contentHash;delete core.contentHash;if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||value.phase!=="SCORING_RECONCILED"||value.revision!==1||!Number.isInteger(value.seasonNumber)||value.seasonNumber<1||value.seasonCommitRevision!==3||!HASH.test(value.seasonCommitContentHash)||!HASH.test(hash)||!["playerOne","playerTwo","draw"].includes(value.winner))scFail("CANONICAL_SCORING_STATE_INVALID");scExact(value.scoring,ROLES,"CANONICAL_SCORING_STATE_INVALID");ROLES.forEach(role=>scValidateBreakdown(value.scoring[role]));if(await scHash(core,cryptoImpl)!==hash)scFail("CANONICAL_SCORING_STATE_HASH_MISMATCH");if(seasonCommit){const expected=await scReconcile({seasonCommit});if(expected.seasonNumber!==value.seasonNumber||expected.seasonCommitContentHash!==value.seasonCommitContentHash||scCanonical(expected.scoring)!==scCanonical(value.scoring)||expected.winner!==value.winner)scFail("CANONICAL_SCORING_RECOMPUTE_MISMATCH");}return scFreeze(scClone(value));}
50:     function scProjectForRole(state,role){if(!ROLES.includes(role))scFail("CANONICAL_SCORING_ROLE_INVALID");return scFreeze({schemaVersion:state.schemaVersion,runtimeRevision:state.runtimeRevision,seasonNumber:state.seasonNumber,phase:state.phase,revision:state.revision,seasonCommitRevision:state.seasonCommitRevision,seasonCommitContentHash:state.seasonCommitContentHash,managerRole:role,scoring:scClone(state.scoring),winner:state.winner});}
51:     return scFreeze({contractVersion:1,feature:"ssjr-canonical-scoring",runtimeRevision:RUNTIME_REVISION,roles:ROLES,rules:RULES,reconcile:scReconcile,verifyState:scVerifyScoringState,projectForRole:scProjectForRole,scoreAuthoritativeResults:scScoreAuthoritativeResults,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:true,trustsSubmittedTotals:false,requiresAcknowledgedSeasonCommit:true,leaguePositionThenPointsTiebreak:false,drawOnEqualTotals:true});
52:   }
53: 
54:   return Object.freeze({contractVersion:1,feature:"ssjr-canonical-scoring-protocol-factory",runtimeRevision:RUNTIME_REVISION,roles:ROLES,rules:RULES,createProtocol:scCreateProtocol,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:true,trustsSubmittedTotals:false,requiresAcknowledgedSeasonCommit:true,leaguePositionThenPointsTiebreak:false,drawOnEqualTotals:true});
55: });
```

## FILE: js/sparkTerminalClose.js (106 lines in total)
### lines 36-39
```javascript
36:   function stcEuropaLeague(value){const won=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"europaLeague"));const icon=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"primePack"));const sacked=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"sacked"));if(!stcExactObject(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(icon?["primePack"]:[]),...(sacked?["sacked"]:[])])||(won&&(value.europaLeague!==true||value.championsLeague!==false))||(icon&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))||(sacked&&value.sacked!==true))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return won;}
37:   function stcScoreResult(value){const europaLeague=stcEuropaLeague(value);for(const key of ["leaguePosition","leaguePoints","leagueGoals"]){if(!Number.isInteger(value[key]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}if(value.leaguePosition<1||value.leaguePosition>20||value.leaguePoints<0||value.leaguePoints>114||value.leagueGoals<0||value.leagueGoals>300)stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}return (value.championsLeague?5:0)+(europaLeague?3:0)+(Number.isInteger(value.primePack)?value.primePack:0)+(value.leaguePosition===1?3:0)+(value.domesticCup?1:0)+((value.leaguePoints>=100||value.leagueGoals>=100)?1:0)+((value.topScorer||value.topAssist)?1:0);}
38:   function stcCommit(value,rivalryId,season){const scores=stcCommitScores(value,rivalryId,season);const sacked=stcSackedOf(value);return Object.freeze({...scores,sacked});}
39:   function stcCommitScores(value,rivalryId,season){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==season||value.runtimeRevision!=="1.9.1-r10"||value.phase!=="ACKNOWLEDGED"||value.revision!==3||!stcExactObject(value.results,["playerOne","playerTwo"]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return Object.freeze({playerOne:stcScoreResult(value.results.playerOne),playerTwo:stcScoreResult(value.results.playerTwo)});}
```
### lines 49-88
```javascript
49:   async function stcPrepareProgress(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
50:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
51:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);stcEntitledRivalry(rivalryValue,operation.accountId);
52:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return {closed:true,done:true,rivalry:rivalryValue,sessionRevision:progress.closedSessionRevision};}
53:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");
54:     const prior=rivalryValue.data.terminalProgress===undefined?null:stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);if(prior&&prior.closedSessionRevision!==null)stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");const endSeason=stcIntentEnd(operation.intent);if(prior&&(prior.acceptedThroughSeason===endSeason||stcProgressSacked(prior))){if(prior.acceptedThroughSeason!==endSeason)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");return {closed:false,done:true,rivalry:rivalryValue,progress:prior};}
55:     const season=prior?prior.acceptedThroughSeason+1:1;if(!prior)stcSetup(stcSnapshotValue(await transaction.get(references.setup)),operation.rivalryId,operation.intent.totalSeasons);const scores=stcCommit(stcSnapshotValue(await transaction.get(references.commit(season))),operation.rivalryId,season);const nextProgress={schemaVersion:1,runtimeRevision:"1.9.1-r18",totalSeasons:operation.intent.totalSeasons,acceptedThroughSeason:season,managerTotals:{playerOne:(prior?prior.managerTotals.playerOne:0)+scores.playerOne,playerTwo:(prior?prior.managerTotals.playerTwo:0)+scores.playerTwo},closedSessionRevision:null,...(scores.sacked?{sacked:{...scores.sacked}}:{})};if(scores.sacked&&season!==endSeason)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,{...rivalryValue.data,terminalProgress:nextProgress},now);return {closed:false,done:season===endSeason,rivalry:nextRivalry,progress:nextProgress,priorRivalry:rivalryValue};
56:   });}
57:   // Both managers close together: the partner's identical progress write can land between this write's read and its
58:   // commit, and the Rules then refuse the stale base (permission-denied, not an SDK-retried abort). Like r52's season
59:   // commit, treat it as a lost race only when a fresh read shows the rivalry moved past the revision this attempt read;
60:   // the next preflight re-checks everything. Any other denial is returned unchanged.
61:   async function stcConcurrentAdvance(error,prior,operation,references){
62:     if(!["permission-denied","firestore/permission-denied","permission_denied"].includes(error?.code))return false;
63:     try{const fresh=await operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>stcSnapshotValue(await transaction.get(references.rivalry)));return Boolean(fresh&&Number.isInteger(fresh.revision)&&fresh.revision>prior.revision);}catch(_error){return false;}
64:   }
65:   async function stcAdvanceProgress(operation,references){
66:     // The r75 budget layer serves this read-only preflight as cached document reads without a commit.
67:     // Keep its account/device/setup/commit reads out of the writing transaction's Rules expression budget.
68:     for(let attempt=0;attempt<=operation.intent.totalSeasons;attempt++){
69:       const prepared=await stcPrepareProgress(operation,references);if(!prepared.priorRivalry)return prepared;
70:       let accepted;
71:       try{accepted=await operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
72:         const current=stcSnapshotValue(await transaction.get(references.rivalry));
73:         if(!current||current.revision!==prepared.priorRivalry.revision||current.contentHash!==prepared.priorRivalry.contentHash)return false;
74:         transaction.set(references.rivalry,prepared.rivalry);return true;
75:       });}catch(error){if(!await stcConcurrentAdvance(error,prepared.priorRivalry,operation,references))throw error;accepted=false;}
76:       // A concurrent progress write requires a new preflight for the next season, including SDK callback retries.
77:       if(accepted){const {priorRivalry,...progress}=prepared;return progress;}
78:     }
79:     stpFail("TERMINAL_CLOSE_PROGRESS_STALLED");
80:   }
81:   async function stcFinalize(operation,references){return operation.firebaseSdk.runTransaction(operation.firestore,async transaction=>{
82:     stcAssertActiveAccount(stcSnapshotValue(await transaction.get(references.account)),operation.accountId);stcAssertActiveDevice(stcSnapshotValue(await transaction.get(references.device)),operation.deviceId);
83:     const rivalryValue=stcSnapshotValue(await transaction.get(references.rivalry));await stcVerifyEnvelope(rivalryValue,"rivalry",operation.rivalryId,operation.cryptoImpl);const authorized=stcEntitledRivalry(rivalryValue,operation.accountId);const progress=stcProgress(rivalryValue.data.terminalProgress,operation.intent.totalSeasons);
84:     if(rivalryValue.data.connectionState==="closed"){if(!protocol.sameWitness(rivalryValue.data.terminalClose,operation.intent))stpFail("TERMINAL_CLOSE_REPLAY_CONFLICT");if(!Number.isInteger(progress.closedSessionRevision))stpFail("TERMINAL_CLOSE_PARTIAL_STATE_INVALID");return stcAccepted(operation,rivalryValue,progress.closedSessionRevision,true);}
85:     if(rivalryValue.data.connectionState!=="active")stpFail("TERMINAL_CLOSE_RIVALRY_NOT_ACTIVE");const progressSacked=stcProgressSacked(progress),intentSacked=operation.intent.endedBy==="sacked"?operation.intent.sacked:null;if(progress.acceptedThroughSeason!==stcIntentEnd(operation.intent)||Boolean(progressSacked)!==Boolean(intentSacked)||(progressSacked&&(progressSacked.playerOne!==intentSacked.playerOne||progressSacked.playerTwo!==intentSacked.playerTwo))||progress.closedSessionRevision!==null||progress.managerTotals.playerOne!==operation.intent.managerTotals.playerOne||progress.managerTotals.playerTwo!==operation.intent.managerTotals.playerTwo)stpFail("TERMINAL_CLOSE_FINAL_AUTHORITY_MISMATCH");
86:     const sessionValue=stcSnapshotValue(await transaction.get(references.session));if(!sessionValue)stpFail("TERMINAL_CLOSE_SESSION_NOT_FOUND");const session=await sessionProtocol.verifySession(sessionValue,operation.rivalryId,operation.sessionId,operation.cryptoImpl);if(!session.members.includes(operation.accountId))stpFail("TERMINAL_CLOSE_SESSION_MEMBER_REQUIRED");if(session.data.state!=="active"||session.members.length!==2||authorized.some(id=>!session.members.includes(id)))stpFail("TERMINAL_CLOSE_SESSION_NOT_ACTIVE");
87:     const now=operation.firebaseSdk.Timestamp.fromMillis(operation.nowEpochMs),sessionData={...session.data,state:"closed",lastActivityAt:now,revokedAt:null};const nextSession=await sessionProtocol.buildEnvelope({sessionId:operation.sessionId,revision:sessionValue.revision+1,parentRevision:sessionValue.revision,priorContentHash:sessionValue.contentHash,updatedAt:now,accountId:operation.accountId,deviceId:operation.deviceId,data:sessionData,cryptoImpl:operation.cryptoImpl});const nextProgress={...stpClone(progress),closedSessionRevision:nextSession.revision};const rivalryData={...rivalryValue.data,connectionState:"closed",terminalProgress:nextProgress,terminalClose:stpClone(operation.intent)},nextRivalry=await stcBuildRivalryEnvelope(operation,rivalryValue,rivalryData,now);transaction.set(references.session,nextSession);transaction.set(references.rivalry,nextRivalry);return stcAccepted(operation,nextRivalry,nextSession.revision,false);
88:   });}
```

## FILE: js/sharedFinalReconciliation.js (70 lines in total)
### lines 1-70
```javascript
1: (function(root,factory){
2:   const api=factory(typeof require==="function"?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedFinalReconciliation=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(historyModule){
6:   "use strict";
7:   const RUNTIME_REVISION="1.9.1-r17";
8:   const FINAL_PHASE="FINAL_SEASON_RECONCILED";
9:   const RIVALRY=/^pair_[0-9a-f]{64}$/;
10:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
11:   const SAFE_LOCAL_PHASES=new Set(["REMOTE_OBSERVED","PREVIEW_READY","APPLIED"]);
12:   const FINAL_KEYS=Object.freeze(["schemaVersion","runtimeRevision","phase","rivalryId","leagueId","totalSeasons","acceptedSeasons","completedSeason","acceptedRevisionKey","fixedClubs","managerTotals","winner","terminal","finalSeasonReconciled","nextSeason","extraSeasonAllowed","terminalCloseRequired","canonicalStorageMutation","providerWriteRequired","listPermissionRequired","billingRequired"]);
13:   function frFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
14:   function frPlain(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value);}
15:   function frClone(value){return JSON.parse(JSON.stringify(value));}
16:   function frFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(frFreeze);Object.freeze(value);}return value;}
17:   function frRivalry(value){const id=String(value||"").trim().toLowerCase();if(!RIVALRY.test(id))frFail("FINAL_RECONCILIATION_RIVALRY_INVALID");return id;}
18:   function frBase(phase,extra={}){return frFreeze({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,...extra});}
19:   function frBlocked(reason){return frBase("BLOCKED",{reason:String(reason||"authority-incomplete"),terminal:false,finalSeasonReconciled:false,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:false});}
20:   function frManagerTotal(record,role){if(!frPlain(record)||record.role!==role||!Number.isInteger(record.seasons)||record.seasons<1||!Number.isInteger(record.totalPoints)||record.totalPoints<0)frFail("FINAL_RECONCILIATION_MANAGER_RECORD_INVALID");return record.totalPoints;}
21:   // r89 Sacked: a Showdown with a sacking ends after that season. The final projection then has completedSeason ==
22:   // acceptedSeasons == the sacked season (at most totalSeasons) and the optional keys endedBy:'sacked' and sacked:{playerOne,
23:   // playerTwo}; a projection without them is the unchanged full-length shape.
24:   function frEnd(projection){return historyModule.showdownEnd.ofProjection(projection);}
25:   function frSackedKeys(value){const sacked=frPlain(value)&&(Object.hasOwn(value,"endedBy")||Object.hasOwn(value,"sacked"));return sacked?[...FINAL_KEYS,"endedBy","sacked"]:FINAL_KEYS;}
26:   function frVerifyHistory(history,rivalryId,totalSeasons,finalSeason=totalSeasons){
27:     if(!history||history.authoritative!==true||history.phase!=="HISTORY_CONVERGED"||String(history.rivalryId||"")!==rivalryId||!history.projection)frFail("FINAL_RECONCILIATION_HISTORY_INVALID");
28:     let projection;
29:     try{projection=historyModule.verifyProjection(history.projection);}catch(_error){frFail("FINAL_RECONCILIATION_HISTORY_INVALID");}
30:     if(projection.rivalryId!==rivalryId||projection.acceptedSeasons!==finalSeason||projection.totalSeasons!==totalSeasons||projection.seasonHistory.length!==finalSeason||frEnd(projection).finalSeason!==finalSeason)frFail("FINAL_RECONCILIATION_HISTORY_INCOMPLETE");
31:     return projection;
32:   }
33:   function frVerifyLocal(localReconciliation,projection){
34:     if(!localReconciliation||!SAFE_LOCAL_PHASES.has(localReconciliation.phase))return false;
35:     if(localReconciliation.canonicalStorageMutation!==false||localReconciliation.providerWriteRequired!==false||localReconciliation.automaticLocalApply!==false||localReconciliation.candidateCOnly!==true)frFail("FINAL_RECONCILIATION_LOCAL_SAFETY_INVALID");
36:     const binding=localReconciliation.binding;
37:     if(!frPlain(binding)||!ROLES.includes(binding.managerRole))frFail("FINAL_RECONCILIATION_LOCAL_BINDING_INVALID");
38:     const slot=Array.isArray(projection.managerSlots)?projection.managerSlots.find(item=>item&&item.slotId===binding.managerRole):null;
39:     const record=projection.managerRecords?.[binding.managerRole];
40:     if(!slot||!record||slot.profileId!==binding.profileId||slot.saveId!==binding.saveId||record.role!==binding.managerRole||record.profileId!==binding.profileId||record.saveId!==binding.saveId)frFail("FINAL_RECONCILIATION_LOCAL_BINDING_MISMATCH");
41:     return true;
42:   }
43:   function frReconcile({sharedActive=false,multiSeason=null,history=null,localReconciliation=null}={}){
44:     if(!sharedActive)return frBase("INACTIVE",{reason:"local-journey",terminal:false,finalSeasonReconciled:false,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:false});
45:     if(!multiSeason||multiSeason.ok!==true||multiSeason.authoritative!==true||multiSeason.phase!=="SHOWDOWN_COMPLETE"||!frPlain(multiSeason.state))return frBlocked("multi-season-not-terminal");
46:     const rivalryId=frRivalry(multiSeason.rivalryId),state=multiSeason.state,totalSeasons=Number(state.totalSeasons);
47:     const finalSeason=Number.isInteger(state.sackedSeason)?state.sackedSeason:totalSeasons;
48:     if(state.rivalryId!==rivalryId||state.phase!=="SHOWDOWN_COMPLETE"||state.terminal!==true||![1,3,5,10].includes(totalSeasons)||finalSeason<1||finalSeason>totalSeasons||state.acceptedSeasons!==finalSeason||state.completedSeason!==finalSeason||state.activeSeason!==null||typeof state.acceptedRevisionKey!=="string"||!state.acceptedRevisionKey)frFail("FINAL_RECONCILIATION_MULTI_SEASON_INVALID");
49:     if(!localReconciliation||!SAFE_LOCAL_PHASES.has(localReconciliation.phase))return frBlocked("local-reconciliation-not-ready");
50:     const projection=frVerifyHistory(history,rivalryId,totalSeasons,finalSeason),end=frEnd(projection);
51:     frVerifyLocal(localReconciliation,projection);
52:     if(projection.acceptedRevisionKey!==state.acceptedRevisionKey||projection.leagueId!==state.leagueId||projection.managerRecords?.playerOne?.club!==state.fixedClubs?.playerOne||projection.managerRecords?.playerTwo?.club!==state.fixedClubs?.playerTwo)frFail("FINAL_RECONCILIATION_AUTHORITY_MISMATCH");
53:     const playerOne=frManagerTotal(projection.managerRecords.playerOne,"playerOne"),playerTwo=frManagerTotal(projection.managerRecords.playerTwo,"playerTwo");
54:     const winner=playerOne>playerTwo?"playerOne":playerTwo>playerOne?"playerTwo":"draw";
55:     return frFreeze({schemaVersion:1,runtimeRevision:RUNTIME_REVISION,phase:FINAL_PHASE,rivalryId,leagueId:projection.leagueId,totalSeasons,acceptedSeasons:finalSeason,completedSeason:finalSeason,acceptedRevisionKey:projection.acceptedRevisionKey,fixedClubs:frClone(state.fixedClubs),managerTotals:{playerOne,playerTwo},winner,terminal:true,finalSeasonReconciled:true,nextSeason:null,extraSeasonAllowed:false,terminalCloseRequired:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false,...(end.endedBy==="sacked"?{endedBy:"sacked",sacked:{playerOne:end.sacked.playerOne,playerTwo:end.sacked.playerTwo}}:{})});
56:   }
57:   function frVerifyFinal(value){
58:     const keys=frSackedKeys(value);
59:     if(!frPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
60:     const sacked=keys!==FINAL_KEYS;
61:     if(sacked&&(value.endedBy!=="sacked"||!frPlain(value.sacked)||Object.keys(value.sacked).length!==2||typeof value.sacked.playerOne!=="boolean"||typeof value.sacked.playerTwo!=="boolean"||!(value.sacked.playerOne||value.sacked.playerTwo)))frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
62:     frRivalry(value.rivalryId);
63:     if(value.schemaVersion!==1||value.runtimeRevision!==RUNTIME_REVISION||value.phase!==FINAL_PHASE||![1,3,5,10].includes(value.totalSeasons)||(sacked?!(Number.isInteger(value.completedSeason)&&value.completedSeason>=1&&value.completedSeason<=value.totalSeasons):value.completedSeason!==value.totalSeasons)||value.acceptedSeasons!==value.completedSeason||typeof value.acceptedRevisionKey!=="string"||!value.acceptedRevisionKey||!frPlain(value.fixedClubs)||typeof value.fixedClubs.playerOne!=="string"||!value.fixedClubs.playerOne||typeof value.fixedClubs.playerTwo!=="string"||!value.fixedClubs.playerTwo||value.fixedClubs.playerOne===value.fixedClubs.playerTwo||!frPlain(value.managerTotals)||!Number.isInteger(value.managerTotals.playerOne)||value.managerTotals.playerOne<0||!Number.isInteger(value.managerTotals.playerTwo)||value.managerTotals.playerTwo<0||!ROLES.includes(value.winner)&&value.winner!=="draw"||value.terminal!==true||value.finalSeasonReconciled!==true||value.nextSeason!==null||value.extraSeasonAllowed!==false||value.terminalCloseRequired!==true||value.canonicalStorageMutation!==false||value.providerWriteRequired!==false||value.listPermissionRequired!==false||value.billingRequired!==false)frFail("FINAL_RECONCILIATION_PROJECTION_INVALID");
64:     const expected=value.managerTotals.playerOne>value.managerTotals.playerTwo?"playerOne":value.managerTotals.playerTwo>value.managerTotals.playerOne?"playerTwo":"draw";
65:     if(value.winner!==expected)frFail("FINAL_RECONCILIATION_WINNER_MISMATCH");
66:     return frFreeze(frClone(value));
67:   }
68:   if(!historyModule||typeof historyModule.verifyProjection!=="function")frFail("FINAL_RECONCILIATION_HISTORY_PROTOCOL_UNAVAILABLE");
69:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-final-reconciliation",runtimeRevision:RUNTIME_REVISION,phase:FINAL_PHASE,reconcile:frReconcile,verifyProjection:frVerifyFinal,usesAccumulatedCanonicalPoints:true,createsAdditionalSeason:false,terminalCloseSeparate:true,canonicalStorageMutation:false,providerWriteRequired:false,listPermissionRequired:false,billingRequired:false});
70: });
```

## FILE: js/careerScreenSeam.js (191 lines in total)
### lines 73-86
```javascript
73:   // Nik 2026-11-01 18:32 UTC: there is no 11 anywhere. A season is worth at most 15 in every Showdown (SEASON_MAX.primePack).
74:   // Nik 2026-11-01 17:35 UTC: there was never a real 10-season Showdown before Prime Pack, so no old record to keep. The
75:   // Golden Showdown is 150 in every Showdown.
76:   function goldenShowdownPoints(_row){return GOLDEN_SHOWDOWN.primePackPoints;}
77:   function goldenShowdownManagers(row){
78:     if(!row||row.status!=="completed"||row.totalSeasons!==GOLDEN_SHOWDOWN.seasons||row.seasonsPlayed!==GOLDEN_SHOWDOWN.seasons||!row.totals)return [];
79:     const points=goldenShowdownPoints(row);
80:     return ["daniel","nik"].filter(manager=>Number.isInteger(row.totals[manager])&&row.totals[manager]>=points);
81:   }
82:   function goldenShowdownCounts(rows){
83:     const counts={daniel:0,nik:0};
84:     for(const row of Array.isArray(rows)?rows:[])for(const manager of goldenShowdownManagers(row))counts[manager]+=1;
85:     return counts;
86:   }
```

## FILE: js/seasonFinalV10.js (3468 lines in total)
### lines 59-93
```javascript
59:   // the career screens use (js/careerScreenSeam.js goldenShowdownManagers, G1-G3): a finished 10-season Showdown, all 10
60:   // seasons played (sacked in season 10 still counts, Rule Book), and a manager on 150, the most 10 seasons can score
61:   // (15 each). Each manager is judged alone, so 150-150 is a DRAW and Golden for both (G2: no tiebreak, the screen never
62:   // names a winner then). It reads the same verified final result the Final Winner draws (the reconciliation, or after
63:   // close its terminal witness): nothing is stored, and no read or write is added (G5). Pinned against the seam in
64:   // tests/contracts/r93-golden-showdown-contracts.cjs (GS1).
65:   const GOLDEN=Object.freeze({seasons:10,points:150,seasonMax:15});
66:   function goldenFrame(r,frame){
67:     if(r.totalSeasons!==GOLDEN.seasons||frame.seasonsPlayed!==GOLDEN.seasons||typeof r.rivalryId!=="string"||!r.rivalryId)return null;
68:     const managers=["daniel","nik"].filter(m=>Number.isInteger(frame.totals[m])&&frame.totals[m]>=GOLDEN.points);
69:     if(!managers.length)return null;
70:     // 150 over 10 seasons of at most 15 is 15 in every season: the strip shows that until the verified history (below) draws it.
71:     return {key:r.rivalryId,managers,draw:managers.length===2,points:GOLDEN.points,seasons:null};
72:   }
73:   // The ten seasons as the verified history stores them. Any season of a Golden manager that is not 15 (or a history that is not
74:   // the ten seasons in order) means the two do not agree, and then no Golden screen is shown (fail closed).
75:   function goldenStrip(p,golden){
76:     const list=Array.isArray(p.seasonHistory)?p.seasonHistory:[];
77:     if(list.length!==GOLDEN.seasons)return null;
78:     const strip=list.map((s,i)=>({season:s?.roundNumber,daniel:s?.playerOne?.scoring?.total,nik:s?.playerTwo?.scoring?.total}));
79:     return strip.every((s,i)=>s.season===i+1&&golden.managers.every(m=>s[m]===GOLDEN.seasonMax))?strip:null;
80:   }
81:   // r93 part C (Nik 2026-11-14): "ON COURSE FOR GOLDEN" on Season Results while a manager has 15 in every season committed so
82:   // far of a 10-season Showdown. Read only from the verified shared history this page already holds (seasons both managers have
83:   // already seen), so it never tells anything early; it goes the moment a season is not 15. Seasons 1-9 only: after the tenth the
84:   // Golden screen itself takes over.
85:   function goldenCourse(history){
86:     const p=history?.authoritative===true&&history.phase==="HISTORY_CONVERGED"?history.projection:null;
87:     if(!p||p.totalSeasons!==GOLDEN.seasons||(history.rivalryId&&p.rivalryId&&history.rivalryId!==p.rivalryId))return null;
88:     const n=Number(history.throughSeason),list=Array.isArray(p.seasonHistory)?p.seasonHistory:[];
89:     if(!Number.isInteger(n)||n<1||n>=GOLDEN.seasons||p.acceptedSeasons!==n||list.length<n)return null;
90:     const seasons=list.slice(0,n);if(!seasons.every((s,i)=>s?.roundNumber===i+1))return null;
91:     const managers=[["daniel","playerOne"],["nik","playerTwo"]].filter(([,role])=>seasons.every(s=>s?.[role]?.scoring?.total===GOLDEN.seasonMax)).map(([m])=>m);
92:     return managers.length?{managers,through:n}:null;
93:   }
```

## FILE: firestore.terminal-close-production.fragment.rules (274 lines in total)
### lines 47-71
```
47:     // Canonical season score: CL +5, EL +3 (r80; the key exists only when won), league title +3, cup +1,
48:     // 100 points or 100 goals +1, top scorer or top assist +1, Prime Pack 4, 3, 2 or 1 (the key exists only when won). A season is at most 15.
49:     function ssjrTerminalScore(result) {
50:       return (result.championsLeague == true ? 5 : 0)
51:         + (result.get('europaLeague', false) == true ? 3 : 0)
52:         + result.get('primePack', 0)
53:         + (result.leaguePosition == 1 ? 3 : 0)
54:         + (result.domesticCup == true ? 1 : 0)
55:         + ((result.leaguePoints >= 100 || result.leagueGoals >= 100) ? 1 : 0)
56:         + ((result.topScorer == true || result.topAssist == true) ? 1 : 0);
57:     }
58:     function ssjrTerminalCommitAccepted(root, rivalryId, seasonNumber) {
59:       return root is map
60:         && root.schemaVersion == 1
61:         && root.objectType == 'sharedSeasonCommit'
62:         && root.rivalryId == rivalryId
63:         && root.seasonNumber == seasonNumber
64:         && root.runtimeRevision == '1.9.1-r10'
65:         && root.phase == 'ACKNOWLEDGED'
66:         && root.revision == 3
67:         && root.results is map
68:         && root.results.keys().hasOnly(['playerOne','playerTwo'])
69:         && root.results.playerOne is map
70:         && root.results.playerTwo is map;
71:     }
```
### lines 86-106
```
86:     // The shape of a Terminal Progress record (the new record of every progress write and the closing check in the pair
87:     // fragment both name the seven keys it may hold).
88:     function ssjrTerminalProgressShape(progress, keys) {
89:       return progress is map
90:         && progress.keys().hasOnly(keys)
91:         && progress.schemaVersion == 1
92:         && progress.runtimeRevision == '1.9.1-r18'
93:         && progress.totalSeasons in [1,3,5,10]
94:         && progress.acceptedThroughSeason is int
95:         && progress.acceptedThroughSeason >= 1
96:         && progress.acceptedThroughSeason <= progress.totalSeasons
97:         && progress.managerTotals is map
98:         && progress.managerTotals.keys().hasOnly(['playerOne','playerTwo'])
99:         && progress.managerTotals.playerOne is int
100:         && progress.managerTotals.playerOne >= 0
101:         && progress.managerTotals.playerOne <= progress.acceptedThroughSeason * 15
102:         && progress.managerTotals.playerTwo is int
103:         && progress.managerTotals.playerTwo >= 0
104:         && progress.managerTotals.playerTwo <= progress.acceptedThroughSeason * 15
105:         && (progress.closedSessionRevision == null || (progress.closedSessionRevision is int && progress.closedSessionRevision >= 1));
106:     }
```
### lines 142-162
```
142:     function ssjrTerminalAdvanceProgress(rivalryId, before, after) {
143:       let prior = before.data.terminalProgress;
144:       let progress = after.data.terminalProgress;
145:       let nextSeason = prior.acceptedThroughSeason + 1;
146:       let seasonId = ssjrTerminalSeasonId(nextSeason);
147:       let commit = get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$(seasonId)).data;
148:       // Rules headroom (r89): the prior record is the stored Terminal Progress, which these Rules (and every earlier r18 version)
149:       // only ever accept through the full shape check below (ValidProgressUpdate), so its shape is not proven again here.
150:       // What the advance needs from it is tested directly: no season after a sacked one, no close yet, and its numbers
151:       // carry into the new record, whose own shape is checked in full.
152:       return !('sacked' in prior)
153:         && prior.closedSessionRevision == null
154:         && progress.closedSessionRevision == null
155:         && progress.totalSeasons == prior.totalSeasons
156:         && nextSeason <= prior.totalSeasons
157:         && progress.acceptedThroughSeason == nextSeason
158:         && (('sacked' in progress) ? ssjrTerminalSackedMatches(progress, commit) : (!('sacked' in commit.results.playerOne) && !('sacked' in commit.results.playerTwo)))
159:         && ssjrTerminalCommitAccepted(commit, rivalryId, nextSeason)
160:         && progress.managerTotals.playerOne == prior.managerTotals.playerOne + ssjrTerminalScore(commit.results.playerOne)
161:         && progress.managerTotals.playerTwo == prior.managerTotals.playerTwo + ssjrTerminalScore(commit.results.playerTwo);
162:     }
```

(End of packet G20. Answer with the report only.)

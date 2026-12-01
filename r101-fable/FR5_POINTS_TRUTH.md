# Fable 5.2 red-team job FR5: Points truth: every season, total, winner and career number exactly right on both phones

You are an independent red-team reviewer. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 10 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo). Each plays on his own phone or Chromebook, and both share one Firebase Firestore database (Spark free tier, billing off: every read and write counts; the Firestore cache is memory-only).
- Sign-in is a Google popup (Firebase Auth). Permanent pairing: Daniel's phone shows a code, Nik taps JOIN on Home; UNPAIR in Settings. Only Daniel starts a Showdown and picks 1, 3, 5 or 10 seasons.
- Each season runs in this order, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette (RRR: each goal loads one bullet into the opponent's gun, ONE trigger pull per season) -> Prime Pack (guess a masked player: 4/3/2/1 points or nothing, never both managers) -> Transfer War (a shared 15-minute window on the server clock, then private guesses and signings, LOCK) -> the season is played in FIFA -> Season Results (each manager enters and publishes his own result; private until both publish) -> the ONE shared Season Commit (Daniel's LOCK & CONFIRM SEASON, Nik's CONFIRM SEASON, both acknowledgements) -> CONTINUE to the next season, or after the last season Terminal Close and the Final Winner / Showdown Champion screen.
- Sacked: either manager ticks it on Season Results, and the Showdown ends after that season; points so far decide. END SHOWDOWN (either manager) ends it early; ended-early Showdowns never count.
- Scoring: Europa League +3 or Champions League +5, never both. Perfect season 15, Golden Showdown 150 (10 seasons). No tiebreak anywhere: equal points = DRAW.
- Finished Showdowns feed History, Standings CAREER and career totals at once.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is ever dimmed or covered; one manager's phone must never invent the other's action; a private pick, guess, signing or score never shows before the game reveals it.

## "Phoenix" = the 3.0.0 bar
No FAIR, NORMAL-PLAY sequence may break a Showdown. Any phone can reload, be killed, go offline, sleep, be swapped for another device (fresh browser, same manager signs in), run two tabs, or have its clock jump mid-season, and the Showdown must resume exactly where the shared record says, with nothing lost, repeated or invented, and every tap landing at most once. Safety stays in the background: no new confirm dialogs, warnings or extra taps.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit 832607b088efae308ecd6648177a35a988d397fe (gameplay/r101, the first update after 3.0.0 Phoenix, which is live on main).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Large files are cut to the functions that decide these paths. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).

## Threat model (important)
This is a private two-player tool.
- **Out of scope:** anything that needs a modified app, the console, hand-made Firestore requests, a third person, a stolen account, or "an attacker". Also out: old saves, old app versions, mixed versions, upgrade paths and in-progress games from older builds. The game has not launched, so there is no backward compatibility; both phones always run this build. The ONE old thing that must keep working is the finished Arsenal v Burnley Showdown in History (same numbers everywhere).
- **In scope:** anything that can happen in NORMAL play on the real app:
  - two phones acting at the same instant, double taps, retries after a network error;
  - a phone offline, asleep or hidden, a tab killed or reloaded at any moment, two tabs of one manager;
  - a phone swapped for a fresh browser mid-season, a phone joining late;
  - a phone clock minutes off or jumping, a slow network or a slow phone;
  - a listener stream that dies silently (the SDK serves cached copies and calls no error callback);
  - a service-worker update of this same 3.0.0 build.

## Why this job
The scoring rules (unchanged in 3.0, and they must stay exactly so):
- Per season: Champions League 5, league title 3, domestic cup 1, performance bonus 1 (100 league points or 100 league goals), individual awards 1 (top scorer or top assist); **Europa League +3 only without the Champions League, never both**; **Prime Pack 4/3/2/1** by stage for at most ONE manager per season, or nobody. A perfect season is 15; a Golden Showdown is 150 over 10 seasons. There is NO 11 or 110 anywhere.
- No tiebreak anywhere: equal season or Showdown points are a DRAW.
- Sacked: points so far decide; the Sacked season still scores.
- Career totals, records and History add finished Showdowns only. The one finished Arsenal v Burnley Showdown must keep exactly the numbers it has today on History, totals, records and Legacy.
- **3.0 change W12 (#1583):** one Prime Pack tap spends exactly one guess, even when the answer is lost. Prime Pack also retries by itself when the connection comes back (#1626).
This job checks that the same published results give the same numbers on both phones, every time, from the season result form to the career screens.

## What counts as a finding
A finding must give:
1. what the player sees;
2. an exact sequence of normal actions (and timings, if any) that causes it;
3. the file:line(s) in THIS packet that cause it, with a short quote;
4. its severity;
5. the smallest fix idea (one line).

You cannot run the code, so label each finding:
- **TRACED:** you followed every step through the quoted code and are sure;
- **UNSURE:** it depends on code not in this packet, or on timing you could not settle. Say exactly what.

Never present a guess as a bug. Before reporting, try to refute each finding yourself by looking for the guard that would stop it, and drop it if you find one.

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
- anything under "Known" below.

Report at most 8 findings, and stop when you have 3 TRACED P0/P1s.

## Report format (plain words, one markdown answer)
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (832607b0).
- Then one block per finding: ID (FR5-01, FR5-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Season points.** From a published result, can any path give the wrong season points: Europa League and Champions League both counted, EL counted with CL, a performance or awards bonus applied twice, a Prime Pack award to both managers, to the wrong stage (4/3/2/1), or to a manager who did not guess right first? Do the client scoring, the canonical scoring, the Terminal Close scores and the Rules agree on every field, including a missing or `false` `europaLeague` and a Sacked season?
2. **Prime Pack award (W12, #1626).** Both managers right at the same instant, a guess sent as a stage ends, a lost answer, a retry after the connection comes back, a double tap, a phone clock minutes off: can a manager spend more than 2 guesses, lose a guess he never sent, get points from the wrong stage, or both get points? Can stage 5 (full reveal) still accept a guess? Points use the server clock only.
3. **Totals and winner.** Can the Showdown total, the winner or the DRAW come out differently on the two phones, or differ between Final Winner, Standings, History and career totals? Is there any tiebreak hidden in sorting or "best record" code (look at `seasonTiebreak` and `bestRecord` in sharedCareerAnalytics.js) that can turn equal points into a win anywhere a player sees it?
4. **Golden and perfect.** Is a perfect season exactly 15 and Golden exactly 150 over 10 seasons, never for 1/3/5 seasons, never 11/110, and never for a Sacked or ended-early Showdown? Can the Golden screen show for the wrong manager or for both?
5. **Career and the one finished game.** Can career totals, records or History count an unfinished, ended-early, never-joined or pre-r79 Showdown, miss or double-count a finished one, or change the numbers of the finished Arsenal v Burnley Showdown? Can a missing or unreadable season (network error) silently give a wrong total instead of a recoverable error?

## Known (do not report)
- Scoring constants and the published result shape are frozen; a change of points is out of scope unless a code path disagrees with the rules above.
- Showdowns finished before r79, ended early, or never joined stay out of career totals and History, by design.
- The Prime Pack award uses the server clock; stage times are fixed in the Rules fragment.
- Old saves, older builds and mixed versions are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is IN scope.

## Files

## FILE: js/scoring.js (86 lines in total)
### lines 1-86
```javascript
1: const SCORING_RULES = Object.freeze({
2:     championsLeague: 5,
3:     leagueTitle: 3,
4:     domesticCup: 1,
5:     performanceBonus: 1,
6:     individualAwardsBonus: 1
7: });
8: 
9: function calculatePlayerSeasonScore(result){
10:     const hundredLeaguePoints = Number(result.leaguePoints) >= 100;
11:     const hundredLeagueGoals = Number(result.leagueGoals) >= 100;
12:     const topScorer = Boolean(result.topScorer);
13:     const topAssist = Boolean(result.topAssist);
14: 
15:     const breakdown = {
16:         championsLeague: result.championsLeague ? SCORING_RULES.championsLeague : 0,
17:         leagueTitle: Number(result.leaguePosition) === 1 ? SCORING_RULES.leagueTitle : 0,
18:         domesticCup: result.domesticCup ? SCORING_RULES.domesticCup : 0,
19:         performanceBonus: (hundredLeaguePoints || hundredLeagueGoals) ? SCORING_RULES.performanceBonus : 0,
20:         individualAwardsBonus: (topScorer || topAssist) ? SCORING_RULES.individualAwardsBonus : 0,
21:         triggers: {
22:             hundredLeaguePoints,
23:             hundredLeagueGoals,
24:             topScorer,
25:             topAssist
26:         }
27:     };
28: 
29:     // r80: Europa League win +3, never with CL
30:     if(result.europaLeague === true && !result.championsLeague){ breakdown.europaLeague = 3; }
31: 
32:     breakdown.awardsBonus = breakdown.individualAwardsBonus;
33: 
34:     breakdown.total =
35:         breakdown.championsLeague +
36:         (breakdown.europaLeague || 0) +
37:         breakdown.leagueTitle +
38:         breakdown.domesticCup +
39:         breakdown.performanceBonus +
40:         breakdown.individualAwardsBonus;
41: 
42:     return breakdown;
43: }
44: 
45: // r83 (Nik 2026-10-23): no tiebreak. More Showdown points wins the season; equal points (0-0 included) is a draw.
46: // League position, league points and goals never decide a season.
47: function determineSeasonWinner(playerOne, playerTwo){
48:     if(playerOne.scoring.total > playerTwo.scoring.total){
49:         return "playerOne";
50:     }
51: 
52:     if(playerTwo.scoring.total > playerOne.scoring.total){
53:         return "playerTwo";
54:     }
55: 
56:     return "draw";
57: }
58: 
59: function recalculateShowdownScores(showdown){
60:     if(!showdown || !Array.isArray(showdown.rounds)){
61:         return showdown;
62:     }
63: 
64:     let playerOneTotal = 0;
65:     let playerTwoTotal = 0;
66: 
67:     showdown.rounds.forEach(round => {
68:         if(!round || !round.playerOne || !round.playerTwo){
69:             return;
70:         }
71: 
72:         round.playerOne.scoring = calculatePlayerSeasonScore(round.playerOne);
73:         round.playerTwo.scoring = calculatePlayerSeasonScore(round.playerTwo);
74:         round.winner = determineSeasonWinner(round.playerOne, round.playerTwo);
75: 
76:         playerOneTotal += round.playerOne.scoring.total;
77:         playerTwoTotal += round.playerTwo.scoring.total;
78:     });
79: 
80:     showdown.score = {
81:         playerOne: playerOneTotal,
82:         playerTwo: playerTwoTotal
83:     };
84: 
85:     return showdown;
86: }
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

## FILE: js/sparkSharedCanonicalScoring.js (38 lines in total)
### lines 1-38
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSparkSharedCanonicalScoring=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r11";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const defaultScoringModule=typeof require==="function"?require("./sharedCanonicalScoring.js"):root.CareerModeSharedCanonicalScoring;
11:   const defaultCommitModule=typeof require==="function"?require("./sharedSeasonCommit.js"):root.CareerModeSharedSeasonCommit;
12:   const defaultSeasonCommitProvider=typeof require==="function"?require("./sparkSharedSeasonCommit.js"):root.CareerModeSparkSharedSeasonCommit;
13: 
14:   function sc11pFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
15:   function sc11pFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(sc11pFreeze);Object.freeze(value);}return value;}
16:   function sc11pError(error){return sc11pFreeze({ok:false,code:error&&typeof error.code==="string"?error.code:"CANONICAL_SCORING_PROVIDER_FAILED"});}
17:   function sc11pTeamCount(value){const n=value===undefined?20:Number(value);if(!Number.isInteger(n)||n<2||n>20)sc11pFail("CANONICAL_SCORING_TEAM_COUNT_INVALID");return n;}
18: 
19:   function sc11pCreateProvider({seasonCommitProvider=defaultSeasonCommitProvider,scoringModule=defaultScoringModule,seasonCommitModule=defaultCommitModule}={}){
20:     if(!seasonCommitProvider||typeof seasonCommitProvider.read!=="function")sc11pFail("CANONICAL_SCORING_SEASON_COMMIT_PROVIDER_UNAVAILABLE");
21:     if(!scoringModule||typeof scoringModule.createProtocol!=="function")sc11pFail("CANONICAL_SCORING_PROTOCOL_UNAVAILABLE");
22:     if(!seasonCommitModule||typeof seasonCommitModule.createProtocol!=="function")sc11pFail("CANONICAL_SCORING_SEASON_COMMIT_PROTOCOL_UNAVAILABLE");
23:     async function sc11pRead(options={}){
24:       try{
25:         const commit=await seasonCommitProvider.read(options);
26:         if(!commit||commit.ok!==true)sc11pFail(commit?.code||"CANONICAL_SCORING_SEASON_COMMIT_UNAVAILABLE");
27:         if(commit.committed!==true||commit.phase!=="ACKNOWLEDGED"||commit.revision!==3||!ROLES.includes(commit.managerRole)||!commit.results?.playerOne||!commit.results?.playerTwo)sc11pFail("CANONICAL_SCORING_SEASON_COMMIT_NOT_ACKNOWLEDGED");
28:         const protocol=await scoringModule.createProtocol({teamCount:sc11pTeamCount(options.teamCount),cryptoImpl:options.cryptoImpl||root.crypto,seasonCommitModule});
29:         const projection=protocol.scoreAuthoritativeResults(commit.results);
30:         return sc11pFreeze({ok:true,authoritative:true,runtimeRevision:RUNTIME_REVISION,phase:"SCORING_RECONCILED",revision:1,seasonNumber:commit.seasonNumber,managerRole:commit.managerRole,seasonCommitRevision:commit.revision,resultsRevision:commit.resultsRevision,resultsContentHash:commit.resultsContentHash,scoring:projection.scoring,winner:projection.winner});
31:       }catch(error){return sc11pError(error);}
32:     }
33:     return sc11pFreeze({contractVersion:1,feature:"ssjr-spark-shared-canonical-scoring",runtimeRevision:RUNTIME_REVISION,read:sc11pRead,billingRequired:false,blazeRequired:false,cloudRunRequired:false,cloudFunctionsRequired:false,canonicalStorageMutation:false,authoritativeScoring:true,providerEnforcedSource:true,trustsSubmittedTotals:false,requiresAcknowledgedSeasonCommit:true,readOnlyDerivedProjection:true,sourceStoragePath:"rivalries/{rivalryId}/seasonCommits/{seasonId}"});
34:   }
35: 
36:   const provider=sc11pCreateProvider();
37:   return Object.freeze({...provider,createProvider:sc11pCreateProvider});
38: });
```

## FILE: js/productionSharedCanonicalScoring.js (122 lines in total)
### lines 40-94
```javascript
40:   function pcscRequestContext(){const showdown=pcscShowdown(),rivalryId=String(showdown?.sharedJourney?.rivalryId||pcscConfirmedSetupRivalry()||"").trim();let seasonNumber;try{seasonNumber=pcscSeason();}catch(_error){return null;}const saveId=String(showdown?.id||showdown?.saveId||"").trim(),key=rivalryId?`${saveId||"shared"}|${rivalryId}:season_${seasonNumber}`:"";return key?Object.freeze({key,rivalryId,seasonNumber}):null;}
41:   function pcscContextMatches(request){const current=pcscRequestContext();return Boolean(request&&current&&request.key===current.key);}
42:   function pcscCommitReady(request=pcscRequestContext()){const state=commitApi?.getState?.();return Boolean(request&&state&&state.committed===true&&state.phase==="ACKNOWLEDGED"&&state.revision===3&&Number(state.seasonNumber)===request.seasonNumber&&String(state.rivalryId||"")===request.rivalryId);}
43:   function pcscResult(result){if(result&&result.ok===true)return result;const error=new Error("Shared canonical scoring could not be verified.");error.code=result&&result.code||"CANONICAL_SCORING_PROVIDER_FAILED";throw error;}
44:   function pcscManagerName(role){return pcscShowdown()?.managers?.[role]||(role==="playerOne"?"Manager 1":"Manager 2");}
45:   function pcscEnsureUi(){
46:     const review=pcscField("seasonReviewPanel"),actions=review?.querySelector?.(".seasonReviewActions");if(!review||!actions)return null;
47:     let panel=pcscField("sharedCanonicalScoringPanel");if(!panel){panel=root.document.createElement("section");panel.id="sharedCanonicalScoringPanel";panel.className="seasonReviewBreakdown sharedCanonicalScoringPanel hidden";panel.setAttribute("aria-live","polite");panel.innerHTML='<h3 id="sharedCanonicalScoringHeading">SEASON SCORE</h3><p id="sharedCanonicalScoringTotals"></p><p id="sharedCanonicalScoringBreakdown"></p><p id="sharedCanonicalScoringWinner"></p>';actions.parentNode.insertBefore(panel,actions);}
48:     return {panel,totals:pcscField("sharedCanonicalScoringTotals"),breakdown:pcscField("sharedCanonicalScoringBreakdown"),winner:pcscField("sharedCanonicalScoringWinner")};
49:   }
50:   // r75: a screen that starts or stops waiting on the partner registers its live listener at once (on the render that
51:   // shows the new state) instead of on the next 3 s check, so the partner's move is seen as soon as it lands.
52:   let pcscWatchedKey=null;
53:   function pcscWatchSync(){let key="";try{key=pcscWaitingKey()+"|"+(root.document?.visibilityState||"");}catch(_error){key="";}if(key===pcscWatchedKey)return;pcscWatchedKey=key;try{pcscWatchWait();}catch(_error){}}
54:   function pcscRender(){pcscWatchSync();
55:     const ui=pcscEnsureUi();if(!ui)return false;const request=pcscRequestContext(),eligible=Boolean(pcscSharedMarker()&&request&&contextKey===request.key&&view&&view.authoritative===true&&view.phase==="SCORING_RECONCILED");pcscHidden(ui.panel,!eligible);if(!eligible)return false;
56:     const p1=view.scoring.playerOne,p2=view.scoring.playerTwo,n1=pcscManagerName("playerOne"),n2=pcscManagerName("playerTwo");
57:     pcscText(ui.totals,`${n1}: ${p1.total} · ${n2}: ${p2.total}`);
58:     pcscText(ui.breakdown,`Champions League ${p1.championsLeague}–${p2.championsLeague}${p1.europaLeague||p2.europaLeague?` · Europa League ${p1.europaLeague||0}–${p2.europaLeague||0}`:""}${p1.primePack||p2.primePack?` · Prime Pack ${p1.primePack||0}–${p2.primePack||0}`:""} · League Title ${p1.leagueTitle}–${p2.leagueTitle} · Domestic Cup ${p1.domesticCup}–${p2.domesticCup} · Performance Bonus ${p1.performanceBonus}–${p2.performanceBonus} · Awards Bonus ${p1.individualAwardsBonus}–${p2.individualAwardsBonus}`);
59:     pcscText(ui.winner,view.winner==="draw"?"Season result: Draw":`Season winner: ${pcscManagerName(view.winner)}`);pcscBoard(ui.panel,p1,p2,n1,n2,view.winner);return true;
60:   }
61:   // r87 match-day polish: the same numbers drawn as a scoreboard (names, big totals, one row per category with the higher
62:   // number gold, the season verdict). The three text lines above stay for screen readers and the audits; the board is
63:   // aria-hidden. Equal stays level: a row or a season is never split by anything else (no tiebreak).
64:   function pcscBoard(panel,p1,p2,n1,n2,winner){
65:     const doc=root.document;if(!doc||!panel)return;
66:     let board=panel.querySelector(":scope > .pcscBoard");if(!board){board=doc.createElement("div");board.className="pcscBoard";board.setAttribute("aria-hidden","true");panel.appendChild(board);}
67:     const key=JSON.stringify([p1,p2,n1,n2,winner]);if(board.dataset.key===key)return;board.dataset.key=key;
68:     const el=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=String(text);return node;};
69:     const side=(a,b)=>a>b?" is-lead":"";
70:     const head=el("div","pcscBoard__head");
71:     head.append(el("span","pcscBoard__name",n1),el("strong",`pcscBoard__total${side(p1.total,p2.total)}`,p1.total),el("span","pcscBoard__colon",":"),el("strong",`pcscBoard__total${side(p2.total,p1.total)}`,p2.total),el("span","pcscBoard__name",n2));
72:     const rows=el("div","pcscBoard__rows");
73:     const lines=[["Champions League",p1.championsLeague,p2.championsLeague],...(p1.europaLeague||p2.europaLeague?[["Europa League",p1.europaLeague||0,p2.europaLeague||0]]:[]),...(p1.primePack||p2.primePack?[["Prime Pack",p1.primePack||0,p2.primePack||0]]:[]),["League Title",p1.leagueTitle,p2.leagueTitle],["Domestic Cup",p1.domesticCup,p2.domesticCup],["Performance Bonus",p1.performanceBonus,p2.performanceBonus],["Awards Bonus",p1.individualAwardsBonus,p2.individualAwardsBonus]];
74:     for(const [label,a,b] of lines){const one=Number(a)||0,two=Number(b)||0,row=el("div",`pcscBoard__row${one||two?"":" is-zero"}`);row.append(el("span",`pcscBoard__val${side(one,two)}`,`+${one}`),el("span","pcscBoard__label",label),el("span",`pcscBoard__val${side(two,one)}`,`+${two}`));rows.append(row);}
75:     const verdict=el("div",`pcscBoard__verdict${winner==="draw"?" is-draw":""}`,winner==="draw"?"SEASON DRAWN":`SEASON WINNER · ${pcscManagerName(winner)}`);
76:     board.replaceChildren(head,rows,verdict);panel.classList.add("hasPcscBoard");
77:   }
78:   async function pcscProviderOptions(request){
79:     const setup=setupApi?.getState?.();if(!setup||setup.ready!==true||!setup.setup||setup.setup.phase!=="SHOWDOWN_CONFIRMED"||setup.setup.revision!==6||!setup.rivalryId||!setup.sessionId||!setup.deviceId)pcscFail("CANONICAL_SCORING_SETUP_NOT_CONFIRMED");
80:     if(String(setup.rivalryId)!==request.rivalryId)pcscFail("CANONICAL_SCORING_CONTEXT_STALE");
81:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await root.CareerModeProductionFirebaseRuntime.ensureAccountServices());if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pcscFail("CANONICAL_SCORING_PROVIDER_UNAVAILABLE","The online service is unavailable.");
82:     return {user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:services.firestoreSdk,rivalryId:setup.rivalryId,sessionId:setup.sessionId,deviceId:setup.deviceId,seasonNumber:request.seasonNumber,teamCount:pcscTeamCount(),cryptoImpl:root.crypto,nowEpochMs:Date.now()};
83:   }
84:   // Job 33 (R1): a fast waiting read (light) reuses the already-ACKNOWLEDGED (immutable) Season Commit and confirmed Setup.
85:   async function pcscRefreshNow(request=pcscRequestContext(),light=false){
86:     if(!request||!pcscSharedMarker())return null;await pcscEnsureDependencies();if(!pcscContextMatches(request))return null;
87:     if(!pcscCommitReady(request)){view=null;contextKey=request.key;pcscRender();return null;}
88:     if(light!==true){await setupApi.refresh();if(!pcscContextMatches(request))return null;await commitApi.refresh();if(!pcscContextMatches(request))return null;}
89:     if(!pcscCommitReady(request)){view=null;contextKey=request.key;pcscRender();return null;}
90:     const result=pcscResult(await provider.read(await pcscProviderOptions(request)));if(!pcscContextMatches(request))return null;
91:     if(result.phase!=="SCORING_RECONCILED"||result.revision!==1||result.seasonCommitRevision!==3||Number(result.seasonNumber)!==request.seasonNumber)pcscFail("CANONICAL_SCORING_PROJECTION_INVALID");
92:     view={...result,rivalryId:request.rivalryId};contextKey=request.key;pcscRender();return view;
93:   }
94:   function pcscRefresh(light=false,reread=false){const request=pcscRequestContext();if(!request)return Promise.resolve(null);if(reread!==true&&view&&contextKey===request.key&&view.phase==="SCORING_RECONCILED"&&!refreshPromise)return Promise.resolve(view);if(refreshPromise&&contextKey===request.key)return refreshPromise;const current=pcscRefreshNow(request,light===true);refreshPromise=current;current.then(()=>{if(refreshPromise===current)refreshPromise=null;},()=>{if(refreshPromise===current)refreshPromise=null;});return current;}
```

## FILE: js/sharedSeasonResults.js (80 lines in total)
### lines 1-80
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedSeasonResults=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   const RUNTIME_REVISION="1.9.1-r9";
9:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
10:   const PHASES=Object.freeze(["COLLECTING","RESULTS_READY"]);
11:   const OPERATION=/^season_result_op_[0-9a-f]{32}$/;
12:   const HASH=/^sha256:[0-9a-f]{64}$/;
13:   const RESULT_KEYS=Object.freeze(["leaguePosition","leaguePoints","leagueGoals","domesticCup","championsLeague","topScorer","topAssist"]);
14:   // r80 Europa League: optional 8th key, present only as exactly true for a manager who won it, never with championsLeague true
15:   // (checked per manager only). A result without it keeps the r79 7-key shape, and the key is copied only when present, so old hashes never change.
16:   const STATE_KEYS=Object.freeze(["schemaVersion","runtimeRevision","seasonNumber","phase","revision","publishedRoles","results","receipts","contentHash"]);
17: 
18:   function ssrFail(code,message){const error=new Error(message||code);error.code=code;throw error;}
19:   function ssrPlain(value){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
20:   function ssrExact(value,keys,code="SEASON_RESULTS_VALUE_INVALID"){if(!ssrPlain(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))ssrFail(code);return value;}
21:   function ssrEuropaLeague(value,code){if(!ssrPlain(value))ssrFail(code);const won=Object.hasOwn(value,"europaLeague");ssrExact(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(Object.hasOwn(value,"primePack")?["primePack"]:[]),...(Object.hasOwn(value,"sacked")?["sacked"]:[])],code);if(won&&(value.europaLeague!==true||value.championsLeague!==false))ssrFail(code);if(Object.hasOwn(value,"primePack")&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))ssrFail(code);if(Object.hasOwn(value,"sacked")&&value.sacked!==true)ssrFail(code);return won;}
22:   function ssrClone(value){return JSON.parse(JSON.stringify(value));}
23:   function ssrFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(ssrFreeze);Object.freeze(value);}return value;}
24:   function ssrCanonical(value){if(Array.isArray(value))return `[${value.map(ssrCanonical).join(",")}]`;if(ssrPlain(value))return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${ssrCanonical(value[key])}`).join(",")}}`;return JSON.stringify(value);}
25:   async function ssrHash(value,cryptoImpl){if(!cryptoImpl?.subtle||typeof TextEncoder==="undefined")ssrFail("SEASON_RESULTS_CRYPTO_UNAVAILABLE");const digest=await cryptoImpl.subtle.digest("SHA-256",new TextEncoder().encode(ssrCanonical(value)));return `sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}`;}
26:   function ssrRole(value){if(!ROLES.includes(value))ssrFail("SEASON_RESULTS_ROLE_INVALID");return value;}
27:   function ssrSeason(value,totalSeasons){if(!Number.isInteger(value)||value<1||value>totalSeasons)ssrFail("SEASON_RESULTS_SEASON_INVALID");return value;}
28:   function ssrTeamCount(value){if(!Number.isInteger(value)||value<2||value>20)ssrFail("SEASON_RESULTS_TEAM_COUNT_INVALID");return value;}
29:   function ssrRoleList(value,code="SEASON_RESULTS_STATE_INVALID"){if(!Array.isArray(value)||value.length>2||new Set(value).size!==value.length||value.some(role=>!ROLES.includes(role)))ssrFail(code);return value;}
30:   function ssrConfirmedSetup(value){if(!ssrPlain(value)||value.phase!=="SHOWDOWN_CONFIRMED"||value.revision!==6||![1,3,5,10].includes(value.totalSeasons))ssrFail("SEASON_RESULTS_SETUP_NOT_CONFIRMED");if(!Array.isArray(value.confirmedRoles)||value.confirmedRoles.length!==2||!ROLES.every(role=>value.confirmedRoles.includes(role)))ssrFail("SEASON_RESULTS_SETUP_NOT_CONFIRMED");return value;}
31:   function ssrCareerReady(value){if(!ssrPlain(value)||value.phase!=="CAREER_START_READY"||value.revision!==2||!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==2||!ROLES.every(role=>value.acknowledgedRoles.includes(role)))ssrFail("SEASON_RESULTS_CAREER_START_NOT_READY");return value;}
32:   function ssrTransferComplete(value,seasonNumber){if(!ssrPlain(value)||value.phase!=="COMPLETED"||value.seasonNumber!==seasonNumber||!Number.isInteger(value.revision)||value.revision<1)ssrFail("SEASON_RESULTS_TRANSFER_NOT_COMPLETE");return value;}
33:   // An absent stat (null, "", blank, boolean, array) must not become a real 0.
34:   function ssrNumber(value){return typeof value==="number"||(typeof value==="string"&&value.trim()!=="")?Number(value):Number.NaN;}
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
59:   function ssrCommand(value,teamCount){if(!ssrPlain(value))ssrFail("SEASON_RESULTS_COMMAND_INVALID");ssrExact(value,["type","operationId","baseRevision","result"],"SEASON_RESULTS_COMMAND_INVALID");if(value.type!=="publish-result"||!OPERATION.test(String(value.operationId||""))||!Number.isInteger(value.baseRevision)||value.baseRevision<0||value.baseRevision>2)ssrFail("SEASON_RESULTS_COMMAND_INVALID");return {type:value.type,operationId:value.operationId,baseRevision:value.baseRevision,result:ssrNormalizeResult(value.result,teamCount)};}
60: 
61:   async function ssrCreateProtocol({teamCount,cryptoImpl=root.crypto}={}){
62:     const teams=ssrTeamCount(teamCount);
63:     async function seal(core){return ssrFreeze({...ssrClone(core),contentHash:await ssrHash(core,cryptoImpl)});}
64:     async function verifyState(value){return ssrVerifyState(value,teams,cryptoImpl);}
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
76:     return ssrFreeze({contractVersion:1,feature:"ssjr-shared-season-results",runtimeRevision:RUNTIME_REVISION,roles:ROLES,phases:PHASES,resultKeys:RESULT_KEYS,teamCount:teams,apply,verifyState,projectForRole,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:false,privateUntilBothPublished:true});
77:   }
78: 
79:   return Object.freeze({contractVersion:1,feature:"ssjr-shared-season-results-protocol-factory",runtimeRevision:RUNTIME_REVISION,roles:ROLES,phases:PHASES,resultKeys:RESULT_KEYS,createProtocol:ssrCreateProtocol,billingRequired:false,canonicalStorageMutation:false,authoritativeScoring:false,privateUntilBothPublished:true});
80: });
```

## FILE: js/iconGuess.js (198 lines in total)
### lines 1-198
```javascript
1: (function(root,factory){
2:   const api=factory();
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeIconGuess=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(){
6:   "use strict";
7: 
8:   // Prime Pack round logic (r88; spec project-documents/r88-icon-guess/R88_ICON_GUESS_FEATURE_SPEC.md): once a season, after Roster Roulette and before the transfer window, both managers race to name a male outfield Legend, Icon, FUT Hero or Hall of FUT player from a card revealed in four stages (stage 1: position and one random face stat; each later stage adds one stat).
9:   // The first right guess the server records wins 4 Showdown points in stage 1, 3 in stage 2, 2 in stage 3 and 1 in stage 4; nobody by the end of stage 4 is a draw and the whole card shows. Each manager has two guesses a card.
10:   // Pure (no IO, clock or randomness of its own): the draw (icon and stat order from the Showdown id, like js/marqueePlayer.js and js/rosterRoulette.js: zero reads or writes, no repeat in a Showdown); the reveal clock (the stage showing at a server time, from the round's server start; a guess counts for the stage its server write time falls in); the round record (arrivals, chips used, winner).
11:   // applyGuess is the pure step the sync layer runs inside its transaction, so the first right guess the server records wins and phone clocks never decide it; wrong guesses are never stored, only the chip count moves. Name matching and the icon list live in js/iconNames.js and data/icons.js; the round speaks in list indexes and icon ids only.
12:   const RIVALRY_ID=/^pair_([0-9a-f]{64})$/;
13:   const ROLES=Object.freeze(["playerOne","playerTwo"]); // playerOne = Daniel, playerTwo = Nik (app-wide convention)
14:   const STATS=Object.freeze(["PAC","SHO","PAS","DRI","DEF","PHY"]);
15:   const MAX_SEASONS=10;
16:   const CHIPS=2;
17:   // THE ONE TABLE (Nik's final stage rule via G Lead, 2026-11-01 11:08 UTC; tune here only). Beats are the four guessing
18:   // stages. Each stage is a reveal animation (revealMs) then guessing time with a visible timer (guessMs); a guess at any
19:   // moment of a stage, reveal included, counts for that stage. stats is how many of the six real card stats are face up from
20:   // that stage on (1, 2, 3, 4; which stats is the seeded statOrder; the values are always the player's own). Stage 5 has no
21:   // guessing: when the round ends (a right guess at any stage, both out of guesses, or stage 4's timer) the result reveals
22:   // the last two stats, the name, the flag and the overall. The Rules hold the same stage edges
23:   // (ssjrPackStagePoints and ssjrPackGuessInTime in firestore.season-results-production.fragment.rules); contract G8 fails
24:   // until they match this table.
25:   const STAGES=Object.freeze([
26:     Object.freeze({points:4,revealMs:2500,guessMs:25000,stats:1,position:true,flag:false,overall:false}),
27:     Object.freeze({points:3,revealMs:1500,guessMs:20000,stats:2,position:true,flag:false,overall:false}),
28:     Object.freeze({points:2,revealMs:1500,guessMs:20000,stats:3,position:true,flag:false,overall:false}),
29:     Object.freeze({points:1,revealMs:1500,guessMs:20000,stats:4,position:true,flag:false,overall:false})
30:   ]);
31:   const BEATS=STAGES.length,LAST_BEAT=BEATS-1;
32:   const STAGE_POINTS=Object.freeze(STAGES.map(stage=>stage.points)),MAX_POINTS=STAGE_POINTS[0];
33:   // Each stage's start, relative to the round start, and the round's end (the last moment a guess counts).
34:   const STAGE_STARTS=Object.freeze(STAGES.reduce((out,stage,i)=>[...out,i?out[i-1]+STAGES[i-1].revealMs+STAGES[i-1].guessMs:0],[]));
35:   const ROUND_MS=STAGE_STARTS[LAST_BEAT]+STAGES[LAST_BEAT].revealMs+STAGES[LAST_BEAT].guessMs;
36:   const DRAW_SLACK_MS=2000; // the Rules' guess window ends at L+97 s, 2 s after the stage 4 window (L+95 s)
37:   const LEAD_MS=3000;   // after the second manager arrives, both phones count in together before the card rises
38:   const RECORD_VERSION=1;
39: 
40:   // ---------- the draw ----------
41:   // The id's first hex digit is the season count (js/persistentNikDanielPair.js), so it is left out: a new season must
42:   // never change the order already drawn.
43:   function igHex(rivalryId){const match=RIVALRY_ID.exec(String(rivalryId||""));return match?match[1].slice(1):null;}
44:   // A 32-bit stream seeded from text (xmur3 + mulberry32, as js/rosterRoulette.js): synchronous and the same on every phone.
45:   function igStream(text){
46:     let h=1779033703^text.length;
47:     for(let i=0;i<text.length;i+=1){h=Math.imul(h^text.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
48:     let a=(()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^=h>>>16)>>>0;})();
49:     return ()=>{a=a+0x6D2B79F5|0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0);};
50:   }
51:   // Unbiased integer in [0, n) from the stream (rejection sampling keeps every icon equally likely).
52:   function igBelow(next,n){const limit=Math.floor(0x100000000/n)*n;let value=next();while(value>=limit)value=next();return value%n;}
53:   function igShuffle(items,next){
54:     const out=items.slice();
55:     for(let i=out.length-1;i>0;i-=1){const j=igBelow(next,i+1);[out[i],out[j]]=[out[j],out[i]];}
56:     return out;
57:   }
58:   // The Showdown's icon order: a seeded shuffle of list indexes; season n takes entry n-1, so no icon repeats. The list
59:   // version is part of the seed: a new list is a new order, never a silent reshuffle of the old one.
60:   function igOrder(rivalryId,size,listVersion=1){
61:     const hex=igHex(rivalryId);
62:     if(!hex||!Number.isInteger(size)||size<MAX_SEASONS)return null;
63:     return Object.freeze(igShuffle(Array.from({length:size},(_,i)=>i),igStream(`icon-v1|order|${listVersion}|${hex}`)));
64:   }
65:   // The six stats in the order they flip this season.
66:   function igStatOrder(rivalryId,season){
67:     const hex=igHex(rivalryId);
68:     if(!hex||!igSeason(season))return null;
69:     return Object.freeze(igShuffle(STATS,igStream(`icon-v1|stats|${hex}|${season}`)));
70:   }
71:   const igSeason=season=>Number.isInteger(season)&&season>=1&&season<=MAX_SEASONS;
72:   // {index, statOrder} for one season, or null for a bad id, season or list.
73:   function igDraw(rivalryId,season,size,listVersion=1){
74:     if(!igSeason(season))return null;
75:     const order=igOrder(rivalryId,size,listVersion),statOrder=igStatOrder(rivalryId,season);
76:     return order&&statOrder?Object.freeze({season,index:order[season-1],statOrder}):null;
77:   }
78: 
79:   // Does this Showdown play the game? confirmedAt is the shared Setup's confirm time (millis, Timestamp or Date), as
80:   // js/marqueePlayer.js reads it. Older Showdowns, and any without a confirm time, never play it: no error, no point.
81:   function igMillis(at){
82:     if(Number.isFinite(at))return at;
83:     if(at&&typeof at.toMillis==="function"){const value=at.toMillis();return Number.isFinite(value)?value:null;}
84:     if(at instanceof Date){const value=at.getTime();return Number.isFinite(value)?value:null;}
85:     return null;
86:   }
87:   function igEligible(rivalryId,confirmedAt){
88:     const at=igMillis(confirmedAt);
89:     return Boolean(igHex(rivalryId))&&at!==null;
90:   }
91: 
92:   // ---------- the reveal clock ----------
93:   // When the stage 4 timer runs out: the last moment a guess counts. (A windowMs argument from older callers is ignored:
94:   // every timing lives in STAGES.)
95:   function igEndsAt(startMs){return Number.isFinite(startMs)?startMs+ROUND_MS:null;}
96:   // What a phone shows at server time nowMs. phase: "waiting" (before the start), "reveal" (a stage animating in),
97:   // "window" (that stage's guessing timer), "over" (the stage 4 timer has run out). msLeft is what is left of the current
98:   // phase; stageMsLeft is what is left of the whole stage (reveal plus timer). A phone that reloads or rejoins calls this
99:   // with the current server time and lands on the current stage; one that missed the whole game gets "over".
100:   function igBeatAt(startMs,nowMs){
101:     if(!Number.isFinite(startMs)||!Number.isFinite(nowMs))return null;
102:     const elapsed=nowMs-startMs;
103:     if(elapsed<0)return Object.freeze({phase:"waiting",beat:-1,msLeft:-elapsed,stageMsLeft:-elapsed});
104:     if(elapsed>=ROUND_MS)return Object.freeze({phase:"over",beat:LAST_BEAT,msLeft:0,stageMsLeft:0});
105:     let beat=LAST_BEAT;
106:     while(beat>0&&elapsed<STAGE_STARTS[beat])beat-=1;
107:     const stage=STAGES[beat],into=elapsed-STAGE_STARTS[beat],stageMsLeft=stage.revealMs+stage.guessMs-into;
108:     return into<stage.revealMs
109:       ?Object.freeze({phase:"reveal",beat,msLeft:stage.revealMs-into,stageMsLeft})
110:       :Object.freeze({phase:"window",beat,msLeft:stageMsLeft,stageMsLeft});
111:   }
112:   // Which parts of the card are face up once stage `beat` has started, straight from STAGES: the position and that stage's
113:   // stat count (in the seeded order). The last two stats, the flag, the overall and the name only show in the stage 5
114:   // reveal.
115:   function igRevealed(beat,statOrder){
116:     const stage=Number.isInteger(beat)&&beat>=0?STAGES[Math.min(beat,LAST_BEAT)]:null;
117:     const stats=stage&&Array.isArray(statOrder)?statOrder.slice(0,stage.stats):[];
118:     return Object.freeze({position:Boolean(stage&&stage.position),stats:Object.freeze(stats),flag:Boolean(stage&&stage.flag),overall:Boolean(stage&&stage.overall),name:false});
119:   }
120:   // What a right guess in beat `beat` is worth (0 outside the four stages).
121:   function igStagePoints(beat){return Number.isInteger(beat)&&beat>=0&&beat<BEATS?STAGE_POINTS[beat]:0;}
122: 
123:   // ---------- the round record ----------
124:   // One record per season round, the only thing the two phones share for this game:
125:   //   {v, season, arrived:{playerOne, playerTwo} (server ms or null), chipsUsed:{playerOne, playerTwo},
126:   //    winner: null | {role, beat, atMs}}
127:   // The start time is never stored: both phones derive it from the two arrival times. Wrong guesses are never stored.
128:   const igMs=value=>Number.isFinite(value)&&value>0;
129:   function igValid(record){
130:     if(!record||record.v!==RECORD_VERSION||!igSeason(record.season))return false;
131:     if(!record.arrived||!record.chipsUsed)return false;
132:     for(const role of ROLES){
133:       const at=record.arrived[role],used=record.chipsUsed[role];
134:       if(at!==null&&!igMs(at))return false;
135:       if(!Number.isInteger(used)||used<0||used>CHIPS)return false;
136:       if(used>0&&at===null)return false;
137:     }
138:     const w=record.winner;
139:     if(w!==null){
140:       if(!w||!ROLES.includes(w.role)||!Number.isInteger(w.beat)||w.beat<0||w.beat>LAST_BEAT||!igMs(w.atMs))return false;
141:       if(record.chipsUsed[w.role]<1)return false;
142:     }
143:     return true;
144:   }
145:   // The round starts LEAD_MS after the later arrival; null until both managers are on the screen.
146:   function igStartMs(record){
147:     if(!record||!record.arrived)return null;
148:     const a=record.arrived.playerOne,b=record.arrived.playerTwo;
149:     return igMs(a)&&igMs(b)?Math.max(a,b)+LEAD_MS:null;
150:   }
151:   // How the round stands at server time nowMs: "waiting" (someone hasn't arrived), "live", or the end:
152:   // "won" (winner set), "draw" (stage 4 window closed, or both managers out of chips, with no winner).
153:   function igOutcome(record,nowMs){
154:     if(!igValid(record))return null;
155:     const chips=Object.freeze({playerOne:CHIPS-record.chipsUsed.playerOne,playerTwo:CHIPS-record.chipsUsed.playerTwo});
156:     if(record.winner)return Object.freeze({state:"won",winner:record.winner.role,beat:record.winner.beat,chips});
157:     const startMs=igStartMs(record);
158:     if(startMs===null)return Object.freeze({state:"waiting",winner:null,beat:null,chips});
159:     if(chips.playerOne===0&&chips.playerTwo===0)return Object.freeze({state:"draw",winner:null,beat:null,chips});
160:     // Fable F13-06: the Rules take a right guess until 97 s after the later arrival (the end of stage 4 plus DRAW_SLACK_MS),
161:     // so a time draw shows only once that has passed; a guess from 95 s is still refused here (igApplyGuess).
162:     if(Number.isFinite(nowMs)&&nowMs>igEndsAt(startMs)+DRAW_SLACK_MS)return Object.freeze({state:"draw",winner:null,beat:null,chips});
163:     return Object.freeze({state:"live",winner:null,beat:null,chips});
164:   }
165:   // One accepted guess (a name already matched to an icon in the list; text that matched nothing never gets here and
166:   // costs no chip). correct is whether that icon is this season's answer. atMs is the SERVER time of the write (the
167:   // transaction's request time), never the phone's clock. Returns the next record, or why the guess doesn't count.
168:   // Run inside a transaction on the latest record: the first right guess to commit wins; a later one sees the winner.
169:   function igApplyGuess(record,{role,correct,atMs}={}){
170:     if(!igValid(record))return {ok:false,reason:"BAD_RECORD"};
171:     if(!ROLES.includes(role)||typeof correct!=="boolean"||!igMs(atMs))return {ok:false,reason:"BAD_GUESS"};
172:     if(record.winner)return {ok:false,reason:"ROUND_OVER"};
173:     const startMs=igStartMs(record);
174:     if(startMs===null)return {ok:false,reason:"NOT_STARTED"};
175:     if(record.chipsUsed[role]>=CHIPS)return {ok:false,reason:"NO_CHIPS"};
176:     const at=igBeatAt(startMs,atMs);
177:     if(at.phase==="waiting")return {ok:false,reason:"NOT_STARTED"};
178:     if(at.phase==="over")return {ok:false,reason:"ROUND_OVER"};
179:     const chipsUsed=Object.freeze({...record.chipsUsed,[role]:record.chipsUsed[role]+1});
180:     const winner=correct?Object.freeze({role,beat:at.beat,atMs}):null;
181:     return {ok:true,correct,record:Object.freeze({...record,chipsUsed,winner})};
182:   }
183:   // The Showdown points this round gives each manager: 4, 3, 2 or 1 to the winner by the stage of the winning write, 0
184:   // otherwise (nothing until the round is over). The points always come from the record, never from a typed value.
185:   function igPoints(record){
186:     if(!igValid(record)||!record.winner)return Object.freeze({playerOne:0,playerTwo:0});
187:     const points=igStagePoints(record.winner.beat);
188:     return Object.freeze({playerOne:record.winner.role==="playerOne"?points:0,playerTwo:record.winner.role==="playerTwo"?points:0});
189:   }
190: 
191:   return Object.freeze({
192:     contractVersion:1,feature:"cms-icon-guess",roles:ROLES,stats:STATS,maxSeasons:MAX_SEASONS,chips:CHIPS,
193:     beats:BEATS,lastBeat:LAST_BEAT,stagePoints:STAGE_POINTS,maxPoints:MAX_POINTS,stages:STAGES,stageStarts:STAGE_STARTS,roundMs:ROUND_MS,leadMs:LEAD_MS,
194:     eligible:igEligible,order:igOrder,statOrder:igStatOrder,draw:igDraw,
195:     endsAt:igEndsAt,drawSlackMs:DRAW_SLACK_MS,beatAt:igBeatAt,revealed:igRevealed,stagePointsAt:igStagePoints,
196:     validRecord:igValid,startMs:igStartMs,outcome:igOutcome,applyGuess:igApplyGuess,points:igPoints
197:   });
198: });
```

## FILE: js/iconGuessStep.js (431 lines in total)
### lines 65-98
```javascript
65:   // The stored document as the round logic's record. The winner's beat and time come from the winning write (no later write
66:   // is allowed once there is a winner, so updatedAt is that write's server time).
67:   function igsRecord(data,season){
68:     const guess=igsGuess();
69:     if(!data||data.objectType!=="sharedPrimePackRound"||data.seasonNumber!==season)return null;
70:     const arrived={playerOne:igsMillis(data.arrived?.playerOne),playerTwo:igsMillis(data.arrived?.playerTwo)};
71:     let winner=null;
72:     if(ROLES.includes(data.namedBy)){
73:       const atMs=igsMillis(data.updatedAt),startMs=arrived.playerOne&&arrived.playerTwo?Math.max(arrived.playerOne,arrived.playerTwo)+guess.leadMs:null;
74:       const at=startMs&&atMs?guess.beatAt(startMs,atMs):null;
75:       winner={role:data.namedBy,beat:at&&at.beat>=0?Math.min(at.beat,guess.lastBeat):0,atMs:atMs||1};
76:     }
77:     const record={v:1,season,arrived,chipsUsed:{playerOne:data.chipsUsed?.playerOne,playerTwo:data.chipsUsed?.playerTwo},winner};
78:     return guess.outcome(record,0)?record:null;
79:   }
80:   // Codex #1588: a bridge read must reach the server. Through the budget layer a read-only transaction may otherwise reuse a
81:   // copy for up to 60 s (or 15 s under the read brake), so the rival's move could wait that long after the bridge read.
82:   function igsServerNext(io,season){try{root.CareerModeFirestoreBudget?.readServerNext?.(`rivalries/${io.rivalryId}/${COLLECTION}/${igsSeasonId(season)}`);}catch(_error){}}
83:   function igsRef(io,season){return io.sdk.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,igsSeasonId(season));}
84:   function igsStamp(io){return {activeSessionId:io.sessionId,updatedByDeviceId:io.deviceId,updatedAt:io.sdk.serverTimestamp()};}
85:   // This manager is on the screen: his arrival is written once (the first one stands; a reload never moves the start).
86:   async function igsArrive(io,ctx){
87:     const ref=igsRef(io,ctx.season),me=ctx.managerRole;
88:     return io.sdk.runTransaction(io.firestore,async tx=>{
89:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
90:       if(!data){
91:         tx.set(ref,{schemaVersion:1,objectType:"sharedPrimePackRound",rivalryId:io.rivalryId,seasonNumber:ctx.season,
92:           arrived:{[me]:io.sdk.serverTimestamp(),[igsOther(me)]:null},chipsUsed:{playerOne:0,playerTwo:0},namedBy:null,revision:1,...igsStamp(io)});
93:         return "created";
94:       }
95:       if(data.arrived&&data.arrived[me]===null&&data.namedBy===null){tx.update(ref,{[`arrived.${me}`]:io.sdk.serverTimestamp(),revision:data.revision+1,...igsStamp(io)});return "arrived";}
96:       return "already";
97:     });
98:   }
```
### lines 113-132
```javascript
113:   // One matched guess: this manager's used guesses +1, and the winner when it is right, on the latest record.
114:   // Phoenix W12 (r100): one tap spends one guess. The SDK runs this transaction again when a commit's answer is lost
115:   // (unavailable, deadline-exceeded) even though the write may have landed. The attempt that wrote remembers the count it
116:   // wrote; a later attempt of the same tap that reads exactly that count (only this manager moves his own count, and this
117:   // phone sends one guess at a time) knows its write landed and returns the stored round instead of spending again.
118:   // No new field: the Rules keep the round's 11 keys.
119:   async function igsApplyGuess(io,ctx,correct){
120:     const ref=igsRef(io,ctx.season),guess=igsGuess(),me=ctx.managerRole;let wrote=null;
121:     return io.sdk.runTransaction(io.firestore,async tx=>{
122:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null,record=igsRecord(data,ctx.season);
123:       if(!record)return {ok:false,reason:"BAD_RECORD"};
124:       // r101 FR5-04: each answer carries the revision of the record it read or wrote, so the screen never steps back to it.
125:       if(wrote&&record.chipsUsed[me]===wrote.chips&&(!correct||record.winner?.role===me))return {ok:true,correct,record,landed:true,revision:data.revision};
126:       const next=guess.applyGuess(record,{role:me,correct,atMs:io.now()});
127:       if(!next.ok)return next;
128:       wrote={chips:next.record.chipsUsed[me]};
129:       tx.update(ref,{[`chipsUsed.${me}`]:next.record.chipsUsed[me],namedBy:correct?me:null,revision:data.revision+1,...igsStamp(io)});
130:       return {...next,revision:data.revision+1};
131:     });
132:   }
```
### lines 183-195
```javascript
183:   // How many Prime Pack points this manager won this season (0, or 4 to 1 by stage). Read by the season results before they
184:   // are published, so the points go in as primePack:N (the Rules check N against the round record). io = {firestore, sdk,
185:   // rivalryId}. One read, once per season, only for a Showdown the game applies to.
186:   async function igsPointsFor(io,ctx){
187:     if(!igsApplies(ctx))return 0;
188:     const key=igsKey(ctx);if(wonMemo.has(key))return wonMemo.get(key);
189:     const ref=igsRef(io,ctx.season);
190:     const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
191:     const record=igsRecord(data,ctx.season);
192:     const points=record&&record.winner?igsGuess().points(record)[ctx.managerRole]:0;
193:     if(record&&record.winner)wonMemo.set(key,points);
194:     return points;
195:   }
```
### lines 208-247
```javascript
208:   // A plain choice card over the stage (the same look as the roulette's step panel when its styles are loaded).
209:   // onlineChoice: the button this card answers by itself when the connection comes back (once; a hidden page waits until it is shown).
210:   // returned: the connection already came back (during the failing try) while the page was hidden: shown again, it answers.
211:   function igsAsk({heading,lines=[],buttons,onlineChoice=null,returned=false}){
212:     if(igsEnded())return Promise.resolve("back");
213:     return new Promise(outer=>{
214:       let net=null;const resolve=value=>{if(net){root.removeEventListener?.("online",net);igsDoc()?.removeEventListener?.("visibilitychange",net);net=null;}outer(value);};
215:       if(onlineChoice&&typeof root.addEventListener==="function"){let back=returned===true;net=event=>{if(event?.type==="online")back=true;if(!back||igsDoc()?.visibilityState==="hidden"||root.navigator?.onLine===false||askEnd===null)return;askEnd=null;igsRemove(PANEL_ID);resolve(onlineChoice);};root.addEventListener("online",net);igsDoc()?.addEventListener?.("visibilitychange",net);}
216:       igsRemove(PANEL_ID);askEnd=()=>{askEnd=null;igsRemove(PANEL_ID);resolve("back");};
217:       const overlay=igsEl("div","remoteJoiningOverlay rrStepOverlay");overlay.id=PANEL_ID;overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",heading);
218:       overlay.style.cssText="position:fixed;inset:0;z-index:96;display:flex;align-items:center;justify-content:center;background:#050403;padding:16px";
219:       const shell=igsEl("div","remoteJoiningShell rrStepShell");shell.style.cssText="max-width:420px;width:100%;background:#15130f;color:#f3ead7;border:1px solid #6b5a33;border-radius:12px;padding:20px";
220:       shell.append(igsEl("strong","","PRIME PACK"),igsEl("h2","rrStepTitle",heading));
221:       for(const line of lines)shell.append(igsEl("p","rrStepLine",line));
222:       const row=igsEl("div","rrStepActions");row.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px";
223:       for(const b of buttons){const button=igsEl("button",b.primary?"menuButton rrStepPrimary":"compactButton rrStepBack",b.label);button.type="button";button.addEventListener("click",()=>{askEnd=null;igsRemove(PANEL_ID);resolve(b.id);});row.append(button);}
224:       shell.append(row);overlay.append(shell);igsDoc().body.append(overlay);row.querySelector("button")?.focus();
225:     });
226:   }
227:   function igsStage(){
228:     const doc=igsDoc();igsRemove(STAGE_ID);
229:     const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Prime Pack");
230:     stage.style.cssText="position:fixed;inset:0;z-index:95;background:#050403";
231:     const frame=doc.createElement("iframe");frame.title="Prime Pack";
232:     const base=typeof root.optionalAssetUrl==="function"?root.optionalAssetUrl(PAGE):PAGE;
233:     frame.src=`${base}${base.includes("?")?"&":"?"}embed=1`;
234:     frame.style.cssText="display:block;width:100%;height:100%;border:0;background:#050403";
235:     // Leaving: before the other manager has arrived it withdraws this arrival; during the round (r88 continue-career C) it
236:     // shows too, so a manager is never shut in. The round goes on by the server clock and START comes back to it; only the
237:     // result hides it (its CONTINUE is the way on).
238:     const back=doc.createElement("button");back.type="button";back.className="compactButton rrStepBack";back.textContent="BACK TO SHOWDOWN HOME";back.hidden=true;
239:     back.style.cssText="position:absolute;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2;"
240:       // black-and-gold marble like the roulette step panel's back button (css/v10Roulette.css .rrStepBack): the plain compactButton is white
241:       +"box-sizing:border-box;min-height:44px;padding:10px 22px;color:#ffd34d;background:linear-gradient(180deg,#17140e,#070605);border:1px solid #d4a017;border-radius:3px;"
242:       +"box-shadow:inset 0 1px 0 rgba(242,196,91,.25),0 0 0 1px #000,0 6px 16px rgba(0,0,0,.6);font:700 17px/1.1 var(--r95-font-narrow);letter-spacing:.12em;text-transform:uppercase;text-shadow:none;max-width:calc(100% - 24px);text-align:center";
243:     stage.append(frame,back);doc.body.append(stage);
244:     // The roulette's result panel (z-index 96) stays over this stage until the Prime Pack page is ready (Reus Gate, Fable
245:     // F13-07: a slow page never shows a plain dark screen); igsPlay closes it on cms-ig-ready, or when the step fails.
246:     return {stage,frame,back};
247:   }
```
### lines 303-423
```javascript
303:   // One screen session: "continue", "back", or an error object.
304:   function igsPlay(ctx,io,{index,pick,guess}){
305:     return new Promise(resolve=>{
306:       const me=ctx.managerRole,other=igsOther(me);
307:       const {frame,back}=igsStage();
308:       // resultShown: the result on screen as "winner:points" (or "draw:0"); it follows the server's record, so a winner that
309:       // lands after a shown draw (the Rules' 2 s slack) replaces it (Fable F12-03).
310:       let seenRevision=-Infinity,record=null,ready=false,stop=null,timer=null,shownBeat=-2,finished=false,resultShown="",sentChips={playerOne:null,playerTwo:null};
311:       // After this phone's right guess: the round record as the server stamped it (its updatedAt gives the stage and points).
312:       const readBack=()=>io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(igsRef(io,ctx.season));return snap.exists()?snap.data():null;}).then(data=>onData(data),()=>{});
313:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.removeEventListener("message",onMessage);igsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
314:       const endNow=()=>end("ended");playEnd=endNow;
315:       // Away while the other manager has not arrived: withdraw (igsLeave); back on screen: arrive again.
316:       // rejoinedAt: when this phone last sent its arrival again (Fable F13-02), at most once every REJOIN_MS.
317:       let away=false,rejoinedAt=-Infinity;
318:       const leave=()=>igsPresence(()=>igsLeave(io,ctx)).catch(error=>{root.CareerModeFirestoreBudget?.noteError?.(error);});
319:       const closeRoulette=()=>{try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
320:       // Fable F13-03: back on screen after a lock, the phone's clock may have stood still: take a fresh server time and send
321:       // the current stage and chips again, so the page never shows stage 2 while the server scores stage 3.
322:       const resend=()=>{shownBeat=-2;sentChips={playerOne:null,playerTwo:null};render();};
323:       // Sol r5 R5-01: hidden before this phone has seen the round record (its first arrival may still be on its way) counts as
324:       // away too. The withdraw runs on the presence chain, after that arrival, and an arrival that lands while hidden is
325:       // withdrawn when its record arrives (onData), so the other manager can never start the round alone.
326:       const onVisibility=()=>{
327:         if(finished)return;
328:         if(igsDoc().visibilityState==="hidden"){if(ready&&(record?!record.winner&&record.arrived[other]===null:true)){away=true;leave();}return;}
329:         resend();
330:         Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{if(!finished)resend();});
331:         if(away){away=false;rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
332:       };
333:       // Fable F13-01: a fault withdraws this manager's arrival (if the other has not arrived), so nobody plays alone for 4.
334:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);closeRoulette();if(ready&&!(record&&record.arrived[other]!==null))leave();end(error||{code:"PRIME_PACK_FAILED"});};
335:       const render=()=>{
336:         if(!ready||!record||finished)return;
337:         let now;try{now=io.now();}catch(error){return fail(error);}
338:         const out=guess.outcome(record,now);if(!out)return;
339:         for(const role of ROLES){if(sentChips[role]!==out.chips[role]){sentChips[role]=out.chips[role];igsPost(frame,"cms-ig-chips",{role,count:out.chips[role]});}}
340:         if(out.state==="won"||out.state==="draw"){
341:           const points=out.winner?guess.points(record)[out.winner]:0,shown=`${out.winner||"draw"}:${points}`;
342:           if(resultShown!==shown&&!(out.state==="draw"&&resultShown)){
343:             resultShown=shown;back.hidden=true;
344:             igsPost(frame,"cms-ig-result",{winner:out.winner||"draw",points});
345:             if(out.winner)for(const role of ROLES)wonMemo.set(igsKey({...ctx,managerRole:role}),role===out.winner?points:0);
346:           }
347:           return;
348:         }
349:         if(out.state==="waiting"){
350:           // Fable F13-02: BACK always shows while waiting. This phone is on screen but its arrival is missing (a withdraw that
351:           // landed late, a lost write): it arrives again, at most once every REJOIN_MS.
352:           const waitingFor=record.arrived[other]===null?other:me;back.hidden=false;
353:           if(record.arrived[me]===null&&!away&&igsDoc().visibilityState!=="hidden"&&Date.now()-rejoinedAt>=REJOIN_MS){rejoinedAt=Date.now();igsPresence(()=>igsArrive(io,ctx)).catch(fail);}
354:           if(shownBeat!==-1){shownBeat=-1;igsPost(frame,"cms-ig-waiting",{role:waitingFor});}
355:           return;
356:         }
357:         back.hidden=false;
358:         const at=guess.beatAt(guess.startMs(record),now);
359:         if(at.phase==="waiting"){if(shownBeat!==-1.5){shownBeat=-1.5;igsPost(frame,"cms-ig-waiting",{role:null});}return;}
360:         if(at.beat!==shownBeat){shownBeat=at.beat;igsPost(frame,"cms-ig-reveal",{index:at.beat,phase:at.phase,remainingMs:at.stageMsLeft,revealMsLeft:at.phase==="reveal"?at.msLeft:0});}
361:       };
362:       const onData=data=>{
363:         if(finished)return;
364:         const next=igsRecord(data,ctx.season);
365:         if(!next)return;
366:         // Phoenix W8 (r100): never step back. A read that left before a newer server copy can land after it (the bridge while
367:         // the listener comes back): an older revision is ignored.
368:         const revision=Number(data&&data.revision);if(Number.isFinite(revision)){if(revision<seenRevision)return;seenRevision=revision;}
369:         record=next;
370:         if(away&&igsDoc().visibilityState==="hidden"&&!record.winner&&record.arrived[me]!==null&&record.arrived[other]===null)leave();
371:         render();
372:       };
373:       const onMessage=event=>{
374:         if(event.source!==frame.contentWindow||!event.data||typeof event.data.type!=="string")return;
375:         const m=event.data;
376:         if(m.type==="cms-ig-ready"){
377:           if(ready)return;ready=true;
378:           igsPost(frame,"cms-ig-start",{round:pick.round,waitingFor:other});shownBeat=-2;sentChips={playerOne:null,playerTwo:null};
379:           // The page is up: the roulette panel goes (F13-07), and only now does this manager arrive, so a slow page never
380:           // spends its own stage 1 (Fable F13-01).
381:           closeRoulette();join();
382:           render();
383:         }else if(m.type==="cms-ig-input"){
384:           igsPost(frame,"cms-ig-suggestions",{names:igsSuggestions(index,String(m.text||""))});
385:         }else if(m.type==="cms-ig-guess"){
386:           const check=root.CareerModeIconNames.check(index,String(m.text||""),pick.answerId);
387:           if(check.status==="empty"||check.status==="not-in-list")return igsPost(frame,"cms-ig-feedback",{kind:"not-in-list"});
388:           if(check.status==="ambiguous")return igsPost(frame,"cms-ig-feedback",{kind:"ambiguous"});
389:           igsGuessInTurn(io,ctx,check.correct).then(next=>{
390:             if(!next.ok)return igsPost(frame,"cms-ig-feedback",{kind:next.reason==="NO_CHIPS"?"used":"late"});
391:             // A right guess: its stage, and so its points, is the SERVER time of the write (updatedAt), never this phone's clock
392:             // when the transaction read ran (Fable F12-01: a commit landing past a stage edge scores the later stage). Only the
393:             // stamped record is shown or remembered, so both phones and the season result agree with the Rules.
394:             if(check.correct)return readBack();
395:             // r101 FR5-04: a wrong guess's answer that comes after a newer record (the rival's winning guess) never steps the
396:             // screen back, and once the result is shown no "wrong" toast goes over it. Season points never came from here.
397:             if(finished||resultShown)return;
398:             const revision=Number(next.revision);
399:             if(Number.isFinite(revision)){if(revision<seenRevision)return;seenRevision=revision;}
400:             record=next.record;igsPost(frame,"cms-ig-feedback",{kind:"wrong"});render();
401:           },error=>{root.CareerModeFirestoreBudget?.noteError?.(error);igsPost(frame,"cms-ig-feedback",{kind:/permission/.test(String(error&&error.code))?"late":"error"});});
402:         }else if(m.type==="cms-ig-continue"){
403:           if(resultShown)end("continue");
404:         }else if(m.type==="cms-ig-error"){
405:           // A page fault never decides the round: it is reported and the round carries on with the server's record.
406:           root.CareerModeFirestoreBudget?.noteError?.({code:"PRIME_PACK_PAGE",message:String(m.message||"")});
407:         }
408:       };
409:       back.addEventListener("click",()=>{if(finished)return;leave();end("back");});
410:       igsDoc().addEventListener?.("visibilitychange",onVisibility);
411:       root.addEventListener("message",onMessage);
412:       timer=root.setInterval(render,TICK_MS);
413:       root.setTimeout(()=>{if(!ready&&!finished)fail({code:"PRIME_PACK_PAGE_TIMEOUT"});},READY_WAIT_MS);
414:       const join=()=>Promise.resolve().then(async()=>{
415:         rejoinedAt=Date.now();
416:         await igsPresence(()=>igsArrive(io,ctx));
417:         if(finished)return;
418:         const unsubscribe=await igsWatch(io,ctx,onData,fail);
419:         if(finished){try{unsubscribe();}catch(_error){}return;}
420:         stop=unsubscribe;
421:       }).catch(fail);
422:     });
423:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 1-451
```
1: // SSJR_SEASON_RESULTS_FUNCTIONS_BEGIN
2:     function ssjrResultsValidOperationId(value) { return value is string && value.matches('^season_result_op_[0-9a-f]{32}$'); }
3:     function ssjrResultsValidHash(value) { return value is string && value.matches('^sha256:[0-9a-f]{64}$'); }
4:     function ssjrResultsValidRole(value) { return value == 'playerOne' || value == 'playerTwo'; }
5:     function ssjrResultsSeasonMatches(seasonId, seasonNumber) {
6:       return seasonNumber is int
7:         && seasonNumber >= 1
8:         && seasonNumber <= 10
9:         && seasonId == 'season_' + string(seasonNumber);
10:     }
11:     function ssjrResultsSetup(rivalryId) { return get(/databases/$(database)/documents/rivalries/$(rivalryId)/sharedSetup/authoritative).data; }
12:     function ssjrResultsProjectedTeamCount(rivalryId) { return getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/sharedSetup/leagueProjection).data.teamCount; }
13:     function ssjrResultsCareer(rivalryId) { return get(/databases/$(database)/documents/rivalries/$(rivalryId)/careerStart/authoritative).data; }
14:     function ssjrResultsTransfer(rivalryId, seasonId) { return get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(seasonId)).data; }
15:     function ssjrResultsPrerequisites(rivalryId, seasonId, seasonNumber) {
16:       let setup = ssjrResultsSetup(rivalryId);
17:       let career = ssjrResultsCareer(rivalryId);
18:       let transfer = ssjrResultsTransfer(rivalryId, seasonId);
19:       return setup.schemaVersion == 1
20:         && setup.objectType == 'sharedSetupLedger'
21:         && setup.rivalryId == rivalryId
22:         && setup.revision == 6
23:         && setup.phase == 'SHOWDOWN_CONFIRMED'
24:         && (setup.coordinatorRole == 'playerOne' || setup.coordinatorRole == 'playerTwo')
25:         && setup.operationIds is list
26:         && setup.operationIds.size() == 6
27:         && setup.totalSeasons in [1,3,5,10]
28:         && seasonNumber >= 1
29:         && seasonNumber <= setup.totalSeasons
30:         && career.schemaVersion == 1
31:         && career.objectType == 'sharedCareerStart'
32:         && career.rivalryId == rivalryId
33:         && career.setupRevision == 6
34:         && career.setupOperationIds is list
35:         && career.setupOperationIds == setup.operationIds
36:         && career.totalSeasons == setup.totalSeasons
37:         && career.revision == 2
38:         && career.phase == 'CAREER_START_READY'
39:         && career.acknowledgedRoles is list
40:         && career.acknowledgedRoles.size() == 2
41:         && 'playerOne' in career.acknowledgedRoles
42:         && 'playerTwo' in career.acknowledgedRoles
43:         && transfer.schemaVersion == 1
44:         && transfer.objectType == 'sharedTransferChallenge'
45:         && transfer.rivalryId == rivalryId
46:         && transfer.seasonNumber == seasonNumber
47:         && transfer.runtimeRevision == '1.9.1-r8'
48:         && transfer.coordinatorRole == setup.coordinatorRole
49:         && transfer.phase == 'COMPLETED'
50:         && (transfer.revision == 6 || transfer.revision == 7)
51:         && transfer.guessLockedRoles is list
52:         && transfer.guessLockedRoles.size() == 2
53:         && 'playerOne' in transfer.guessLockedRoles
54:         && 'playerTwo' in transfer.guessLockedRoles
55:         && transfer.signingLockedRoles is list
56:         && transfer.signingLockedRoles.size() == 2
57:         && 'playerOne' in transfer.signingLockedRoles
58:         && 'playerTwo' in transfer.signingLockedRoles;
59:     }
60:     function ssjrResultsRoleListValid(value) {
61:       return value is list
62:         && value.size() >= 1
63:         && value.size() <= 2
64:         && value.toSet().size() == value.size()
65:         && value.toSet().hasOnly(['playerOne','playerTwo']);
66:     }
67:     function ssjrResultsPublicExactKeys(root) {
68:       return root.keys().hasOnly([
69:         'schemaVersion','objectType','rivalryId','seasonNumber','runtimeRevision','phase','revision','teamCount','publishedRoles',
70:         'operationIds','operationHashes','baseRevisions','actorRoles','activeSessionId','updatedAt','updatedByDeviceId'
71:       ]);
72:     }
73:     function ssjrResultsPublicShape(root, rivalryId, seasonId) {
74:       let n = root.revision;
75:       return ssjrResultsPublicExactKeys(root)
76:         && root.schemaVersion == 1
77:         && root.objectType == 'sharedSeasonResults'
78:         && root.rivalryId == rivalryId
79:         && root.seasonNumber is int
80:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
81:         && root.teamCount == ssjrResultsProjectedTeamCount(rivalryId)
82:         && ssjrEntitled(rivalryId)
83:         && root.runtimeRevision == '1.9.1-r9'
84:         && (root.phase == 'COLLECTING' || root.phase == 'RESULTS_READY')
85:         && root.revision is int
86:         && root.revision >= 1
87:         && root.revision <= 2
88:         && ssjrResultsRoleListValid(root.publishedRoles)
89:         && root.publishedRoles.size() == n
90:         && root.operationIds is list
91:         && root.operationHashes is list
92:         && root.baseRevisions is list
93:         && root.actorRoles is list
94:         && root.operationIds.size() == n
95:         && root.operationHashes.size() == n
96:         && root.baseRevisions.size() == n
97:         && root.actorRoles.size() == n
98:         && root.updatedAt == request.time
99:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId)
100:         && ((root.phase == 'COLLECTING' && n == 1) || (root.phase == 'RESULTS_READY' && n == 2));
101:     }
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
135:     function ssjrResultsPrivateAfter(rivalryId, seasonId, managerRole) {
136:       return getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonResults/$(seasonId)/roles/$(managerRole)).data;
137:     }
138:     // r80 Europa League: 'europaLeague' is present only when that manager won the EL, and then it is exactly true
139:     // (false is refused, so there is one encoding per fact and old 7-key results are unchanged). One manager's season
140:     // never has CL and EL both true. Nothing compares the two managers' results: both may win the same trophy.
141:     function ssjrResultsResultShape(value, teamCount) {
142:       return teamCount >= 2
143:         && value is map
144:         && value.keys().hasOnly(['leaguePosition','leaguePoints','leagueGoals','domesticCup','championsLeague','topScorer','topAssist','europaLeague','primePack','sacked'])
145:         && value.leaguePosition is int
146:         && value.leaguePosition >= 1
147:         && value.leaguePosition <= teamCount
148:         && value.leaguePoints is int
149:         && value.leaguePoints >= 0
150:         && value.leaguePoints <= (teamCount - 1) * 6
151:         && value.leagueGoals is int
152:         && value.leagueGoals >= 0
153:         && value.leagueGoals <= 300
154:         && value.domesticCup is bool
155:         && value.championsLeague is bool
156:         && value.topScorer is bool
157:         && value.topAssist is bool
158:         && (!('europaLeague' in value) || (value.europaLeague == true && value.championsLeague == false))
159:         && (!('primePack' in value) || (value.primePack is int && value.primePack >= 1 && value.primePack <= 4))
160:         // r89 Sacked: present only when that manager was sacked this season, and then exactly true (one encoding).
161:         && (!('sacked' in value) || value.sacked == true);
162:     }
163:     function ssjrResultsPrivateExactKeys(root) {
164:       return root.keys().hasOnly([
165:         'schemaVersion','objectType','rivalryId','seasonNumber','managerRole','result','operationId','commandHash',
166:         'activeSessionId','publishedAt','updatedByDeviceId'
167:       ]);
168:     }
169:     function ssjrResultsPrivateBase(root, rivalryId, seasonId, managerRole, teamCount) {
170:       return ssjrResultsPrivateExactKeys(root)
171:         && root.schemaVersion == 1
172:         && root.objectType == 'sharedSeasonResultRole'
173:         && root.rivalryId == rivalryId
174:         && root.seasonNumber is int
175:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
176:         && root.managerRole == managerRole
177:         && managerRole == ssjrActorRole(rivalryId)
178:         && ssjrResultsResultShape(root.result, teamCount)
179:         && ssjrResultsValidOperationId(root.operationId)
180:         && ssjrResultsValidHash(root.commandHash)
181:         && root.publishedAt == request.time
182:         && ssjrEntitled(rivalryId);
183:     }
184:     function ssjrResultsPrivateLinked(rivalryId, seasonId, publicAfter, managerRole) {
185:       let own = ssjrResultsPrivateAfter(rivalryId, seasonId, managerRole);
186:       let i = publicAfter.revision - 1;
187:       return own.operationId == publicAfter.operationIds[i]
188:         && publicAfter.actorRoles[i] == managerRole
189:         && publicAfter.publishedRoles[i] == managerRole
190:         && own.activeSessionId == publicAfter.activeSessionId
191:         && own.updatedByDeviceId == publicAfter.updatedByDeviceId
192:         && own.publishedAt == request.time;
193:     }
194:     function ssjrResultsValidCreate(rivalryId, seasonId) {
195:       let after = request.resource.data;
196:       let role = ssjrActorRole(rivalryId);
197:       return ssjrResultsPublicShape(after, rivalryId, seasonId)
198:         && after.revision == 1
199:         && ssjrResultsValidOperationId(after.operationIds[0])
200:         && ssjrResultsValidHash(after.operationHashes[0])
201:         && after.baseRevisions[0] == 0
202:         && ssjrResultsPrivateLinked(rivalryId, seasonId, after, role);
203:     }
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
242:     // r87 Prime Pack (Nik 2026-10-31/11-01; feature spec project-documents/r88-icon-guess): once a season, before the transfer
243:     // window, both phones reveal one masked card in four stages and each manager has two guesses. The round record is
244:     // rivalries/{rid}/primePackRounds/season_N. Each manager writes only his own facts: his arrival (the server time, once),
245:     // which he withdraws again only while the other manager has not arrived (he left the screen: ssjrPackLeave), then one
246:     // guess at a time (his own chip count +1, at most 2, and namedBy set to himself when right), only while the round
247:     // runs: the stages start 3 s after the later arrival and their guess timers are 25/20/20/20 s, each after a 1.5 s
248:     // reveal (js/iconGuess.js), so guesses count from 2 s to 97 s after the later arrival (1 s and 2 s of network slack).
249:     // Whether a guess is right is decided on the guessing phone (the answer is not stored, so it is never readable early);
250:     // the Rules bind the order: namedBy is set once, never changed, the other manager's facts never touched, and the record's
251:     // updatedAt is the winning write's server time (no write is allowed after it). A season result may carry primePack:N only
252:     // for the manager this record names, with N the points of the stage that server time falls in: 4 before 30.5 s after the
253:     // later arrival, 3 before 52 s, 2 before 73.5 s, then 1 (ssjrPackPoints). Changing the guess window means changing these.
254:     function ssjrPackOther(role) { return role == 'playerOne' ? 'playerTwo' : 'playerOne'; }
255:     function ssjrPackRoleMap(value) {
256:       return value is map && value.keys().size() == 2 && value.keys().hasOnly(['playerOne','playerTwo']);
257:     }
258:     function ssjrPackShape(root, rivalryId, seasonId) {
259:       return root.keys().size() == 11
260:         && root.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','arrived','chipsUsed','namedBy','revision','activeSessionId','updatedByDeviceId','updatedAt'])
261:         && root.schemaVersion == 1
262:         && root.objectType == 'sharedPrimePackRound'
263:         && root.rivalryId == rivalryId
264:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
265:         && ssjrPackRoleMap(root.arrived)
266:         && ssjrPackRoleMap(root.chipsUsed)
267:         && root.chipsUsed.playerOne is int && root.chipsUsed.playerOne >= 0 && root.chipsUsed.playerOne <= 2
268:         && root.chipsUsed.playerTwo is int && root.chipsUsed.playerTwo >= 0 && root.chipsUsed.playerTwo <= 2
269:         && (root.namedBy == null || root.namedBy == 'playerOne' || root.namedBy == 'playerTwo')
270:         && root.revision is int
271:         && root.updatedAt == request.time
272:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
273:     }
274:     function ssjrPackCreateValid(rivalryId, seasonId) {
275:       let after = request.resource.data;
276:       let role = ssjrActorRole(rivalryId);
277:       return ssjrPackShape(after, rivalryId, seasonId)
278:         && after.revision == 1
279:         && after.arrived[role] == request.time
280:         && after.arrived[ssjrPackOther(role)] == null
281:         && after.chipsUsed.playerOne == 0
282:         && after.chipsUsed.playerTwo == 0
283:         && after.namedBy == null;
284:     }
285:     function ssjrPackArrive(before, after, role) {
286:       return before.arrived[role] == null
287:         && after.arrived[role] == request.time
288:         && after.chipsUsed[role] == before.chipsUsed[role]
289:         && after.namedBy == null;
290:     }
291:     function ssjrPackLeave(before, after, role) {
292:       return before.arrived[role] != null
293:         && before.arrived[ssjrPackOther(role)] == null
294:         && after.arrived[role] == null
295:         && after.chipsUsed[role] == before.chipsUsed[role]
296:         && after.namedBy == null;
297:     }
298:     function ssjrPackGuessInTime(a, b) {
299:       return request.time >= (a > b ? a : b) + duration.value(2, 's')
300:         && request.time <= (a > b ? a : b) + duration.value(97, 's');
301:     }
302:     function ssjrPackGuess(before, after, role) {
303:       return before.arrived.playerOne != null
304:         && before.arrived.playerTwo != null
305:         && after.arrived[role] == before.arrived[role]
306:         && after.chipsUsed[role] == before.chipsUsed[role] + 1
307:         && (after.namedBy == null || after.namedBy == role)
308:         && ssjrPackGuessInTime(before.arrived.playerOne, before.arrived.playerTwo);
309:     }
310:     function ssjrPackUpdateValid(rivalryId, seasonId) {
311:       let before = resource.data;
312:       let after = request.resource.data;
313:       let role = ssjrActorRole(rivalryId);
314:       let other = ssjrPackOther(role);
315:       return ssjrPackShape(after, rivalryId, seasonId)
316:         && after.seasonNumber == before.seasonNumber
317:         && after.revision == before.revision + 1
318:         && before.namedBy == null
319:         && after.arrived[other] == before.arrived[other]
320:         && after.chipsUsed[other] == before.chipsUsed[other]
321:         && (ssjrPackArrive(before, after, role) || ssjrPackLeave(before, after, role) || ssjrPackGuess(before, after, role));
322:     }
323:     function ssjrPackStagePoints(at, a, b) {
324:       return at < (a > b ? a : b) + duration.value(30500, 'ms') ? 4
325:         : (at < (a > b ? a : b) + duration.value(52000, 'ms') ? 3
326:         : (at < (a > b ? a : b) + duration.value(73500, 'ms') ? 2 : 1));
327:     }
328:     function ssjrPackPoints(rivalryId, seasonId, managerRole, points) {
329:       let round = get(/databases/$(database)/documents/rivalries/$(rivalryId)/primePackRounds/$(seasonId)).data;
330:       return round.namedBy == managerRole
331:         && points == ssjrPackStagePoints(round.updatedAt, round.arrived.playerOne, round.arrived.playerTwo);
332:     }
333:     // r88 Chamber Men (Nik 2026-11-02, turn by turn 2026-11-03; js/chamberMen.js, js/chamberMenStep.js): once a season,
334:     // before Roster Russian Roulette, a 7-round penalty shootout of 14 kicks: Daniel shoots and Nik keeps, then Nik shoots and
335:     // Daniel keeps, and so on. The round record is rivalries/{rid}/chamberMenRounds/season_N. Each manager owns only his own
336:     // pick string kicks[role]: one letter per kick (his shot on a kick he takes, his dive on a kick he keeps: L, M, R, or -
337:     // when his own clock ran out), 14 at most (7 shots and 7 dives). A write adds exactly one letter to his own string and
338:     // never changes what is there, and only while he is not ahead of the other manager (he sends kick n+1 only once the
339:     // other has sent kick n), so nobody runs ahead, nothing is taken back, and the letter at place n is always his part on
340:     // kick n. The other manager's string never moves. Scoring and the cylinders are worked out on both phones from the two
341:     // strings; no lookup beyond the shared write authority, no list, no delete.
342:     // Codex C2 (2.2.0): a kick's clock runs from the rival's lock-in (the record's updatedAt while the rival is one letter
343:     // ahead): 10 s to pick plus the 4.6 s the last kick is shown, plus 2 s for the network. A letter that lands after that is
344:     // the timeout '-' (a shot misses, a dive stays in the middle), never a side picked late.
345:     function ssjrChamberShape(root, rivalryId, seasonId) {
346:       return root.keys().size() == 9
347:         && root.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','kicks','revision','activeSessionId','updatedByDeviceId','updatedAt'])
348:         && root.schemaVersion == 2
349:         && root.objectType == 'sharedChamberMenRound'
350:         && root.rivalryId == rivalryId
351:         && ssjrResultsSeasonMatches(seasonId, root.seasonNumber)
352:         && ssjrPackRoleMap(root.kicks)
353:         && root.kicks.playerOne is string && root.kicks.playerOne.size() <= 14
354:         && root.kicks.playerTwo is string && root.kicks.playerTwo.size() <= 14
355:         && root.revision is int
356:         && root.updatedAt == request.time
357:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
358:     }
359:     function ssjrChamberCreateValid(rivalryId, seasonId) {
360:       let after = request.resource.data;
361:       let role = ssjrActorRole(rivalryId);
362:       return ssjrChamberShape(after, rivalryId, seasonId)
363:         && after.revision == 1
364:         && after.kicks[role].matches('[LMR-]')
365:         && after.kicks[ssjrPackOther(role)] == '';
366:     }
367:     function ssjrChamberUpdateValid(rivalryId, seasonId) {
368:       let before = resource.data;
369:       let after = request.resource.data;
370:       let role = ssjrActorRole(rivalryId);
371:       let other = ssjrPackOther(role);
372:       return ssjrChamberShape(after, rivalryId, seasonId)
373:         && after.seasonNumber == before.seasonNumber
374:         && after.revision == before.revision + 1
375:         && after.kicks[other] == before.kicks[other]
376:         && before.kicks[role].size() <= before.kicks[other].size()
377:         && after.kicks[role].size() == before.kicks[role].size() + 1
378:         && (before.kicks[role] == '' || after.kicks[role][0:before.kicks[role].size()] == before.kicks[role])
379:         && after.kicks[role][before.kicks[role].size():after.kicks[role].size()].matches('[LMR-]')
380:         && (before.kicks[role].size() == before.kicks[other].size()
381:           || request.time <= before.updatedAt + duration.value(16600, 'ms')
382:           || after.kicks[role][before.kicks[role].size():after.kicks[role].size()] == '-');
383:     }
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
419: // SSJR_SEASON_RESULTS_FUNCTIONS_END
420: 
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
434:       match /primePackRounds/{seasonId} {
435:         allow get: if ssjrEntitled(rivalryId);
436:         allow list, delete: if false;
437:         allow create: if ssjrPackCreateValid(rivalryId, seasonId);
438:         allow update: if ssjrPackUpdateValid(rivalryId, seasonId);
439:       }
440:       match /chamberMenRounds/{seasonId} {
441:         allow get: if ssjrEntitled(rivalryId);
442:         allow list, delete: if false;
443:         allow create: if ssjrChamberCreateValid(rivalryId, seasonId);
444:         allow update: if ssjrChamberUpdateValid(rivalryId, seasonId);
445:       }
446:       match /squadSheets/{sheetId} {
447:         allow get: if ssjrEntitled(rivalryId);
448:         allow list, update, delete: if false;
449:         allow create: if ssjrSquadSheetCreateValid(rivalryId, sheetId);
450:       }
451: // SSJR_SEASON_RESULTS_MATCH_END
```

## FILE: js/sparkTerminalClose.js (106 lines in total)
### lines 36-39
```javascript
36:   function stcEuropaLeague(value){const won=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"europaLeague"));const icon=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"primePack"));const sacked=Boolean(value&&typeof value==="object"&&!Array.isArray(value)&&Object.hasOwn(value,"sacked"));if(!stcExactObject(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(icon?["primePack"]:[]),...(sacked?["sacked"]:[])])||(won&&(value.europaLeague!==true||value.championsLeague!==false))||(icon&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))||(sacked&&value.sacked!==true))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return won;}
37:   function stcScoreResult(value){const europaLeague=stcEuropaLeague(value);for(const key of ["leaguePosition","leaguePoints","leagueGoals"]){if(!Number.isInteger(value[key]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}if(value.leaguePosition<1||value.leaguePosition>20||value.leaguePoints<0||value.leaguePoints>114||value.leagueGoals<0||value.leagueGoals>300)stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");}return (value.championsLeague?5:0)+(europaLeague?3:0)+(Number.isInteger(value.primePack)?value.primePack:0)+(value.leaguePosition===1?3:0)+(value.domesticCup?1:0)+((value.leaguePoints>=100||value.leagueGoals>=100)?1:0)+((value.topScorer||value.topAssist)?1:0);}
38:   function stcCommit(value,rivalryId,season){const scores=stcCommitScores(value,rivalryId,season);const sacked=stcSackedOf(value);return Object.freeze({...scores,sacked});}
39:   function stcCommitScores(value,rivalryId,season){if(!value||value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.rivalryId!==rivalryId||value.seasonNumber!==season||value.runtimeRevision!=="1.9.1-r10"||value.phase!=="ACKNOWLEDGED"||value.revision!==3||!stcExactObject(value.results,["playerOne","playerTwo"]))stpFail("TERMINAL_CLOSE_SEASON_COMMIT_INVALID");return Object.freeze({playerOne:stcScoreResult(value.results.playerOne),playerTwo:stcScoreResult(value.results.playerTwo)});}
```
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

## FILE: js/sharedCareerAnalytics.js (188 lines in total)
### lines 1-188
```javascript
1: (function(root,factory){
2:   const api=factory(typeof module!=="undefined"&&module.exports?require("./sharedHistoryConvergence.js"):root.CareerModeSharedHistoryConvergence);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeSharedCareerAnalytics=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(History){
6:   "use strict";
7: 
8:   const ROLES=Object.freeze(["playerOne","playerTwo"]);
9:   const MANAGERS=Object.freeze(["daniel","nik"]);
10:   const COUNTERS=Object.freeze(["careerPoints","seasons","seasonWins","seasonDraws","seasonLosses","championsLeagues","europaLeagues","leagueTitles","domesticCups","totalTrophies","hundredPointSeasons","hundredGoalSeasons","topScorerSeasons","topAssistSeasons","perfectSeasons","performanceBonuses","awardsBonuses"]);
11:   const BESTS=Object.freeze(["bestSeasonScore","bestLeaguePoints","bestLeagueGoals","bestLeaguePosition"]);
12:   const AVERAGES=Object.freeze(["averageSeasonScore","averageLeaguePoints","averageLeagueGoals"]);
13:   const CABINET=Object.freeze(["championsLeagues","europaLeagues","leagueTitles","domesticCups","totalTrophies"]);
14:   const LABELS=Object.freeze(["Best season score","Best league points","Best league goals","Biggest Showdown win","Perfect seasons"]);
15: 
16:   function caFreeze(value){if(value&&typeof value==="object"&&!Object.isFrozen(value)){Object.values(value).forEach(caFreeze);Object.freeze(value);}return value;}
17:   function managerBase(unknown){
18:     return {...Object.fromEntries(COUNTERS.map(key=>[key,unknown?null:0])),...Object.fromEntries([...BESTS,...AVERAGES].map(key=>[key,null])),showdowns:{completed:unknown?null:0,wins:unknown?null:0,draws:unknown?null:0,losses:unknown?null:0}};
19:   }
20:   function managerFor(role){return role==="playerOne"?"daniel":role==="playerTwo"?"nik":role==="draw"?"draw":null;}
21:   function seasonTiebreak(season){
22:     const a=season.playerOne,b=season.playerTwo;
23:     // r83: no tiebreak. Equal Showdown points is a draw, whatever the league table says.
24:     return a.scoring.total!==b.scoring.total?"none":"draw";
25:   }
26:   function caCanonical(value){
27:     if(Array.isArray(value))return "["+value.map(caCanonical).join(",")+"]";
28:     if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+caCanonical(value[key])).join(",")+"}";
29:     return JSON.stringify(value);
30:   }
31:   function verified(entry){
32:     const classification=entry.classification;
33:     if(classification==="abandoned"||classification==="unavailable")return {rivalryId:entry.rivalryId,classification,projection:null,final:null,...(classification==="abandoned"&&entry.ended&&typeof entry.ended==="object"?{ended:endedOf(entry.ended)}:{})};
34:     if(!["active","completion-pending","completed"].includes(classification))return {rivalryId:entry.rivalryId,classification:"unavailable",projection:null,final:null};
35:     try{
36:       const p=History.verifyProjection(entry.projection);
37:       if(p.rivalryId!==entry.rivalryId)throw new Error("CAREER_RIVALRY_MISMATCH");
38:       let final=null;
39:       if(classification!=="active"){
40:         const a=p.managerRecords.playerOne.totalPoints,b=p.managerRecords.playerTwo.totalPoints;
41:         const winner=a>b?"playerOne":b>a?"playerTwo":"draw";
42:         // r87 Fable F7-01: equal career points is a draw even when an older final named a winner; unequal must agree.
43:         if(entry.final?.totals?.playerOne!==a||entry.final?.totals?.playerTwo!==b||entry.final?.winner!==winner&&!(a===b&&["playerOne","playerTwo"].includes(entry.final?.winner)))throw new Error("CAREER_FINAL_MISMATCH");
44:         final={totals:{playerOne:a,playerTwo:b},winner};
45:       }
46:       // r86 (red team #13): the Setup confirm time rides along, so a row can say whether this Showdown has Special Players.
47:       return {rivalryId:entry.rivalryId,classification,projection:p,final,setupConfirmedAt:Number.isFinite(entry.setupConfirmedAt)?entry.setupConfirmedAt:null};
48:     }catch(_error){return {rivalryId:entry.rivalryId,classification:"unavailable",projection:null,final:null};}
49:   }
50:   function uniqueEntries(showdowns){
51:     const entries=[],positions=new Map(),fingerprints=new Map();
52:     for(const source of showdowns){
53:       if(source.classification==="pending")continue;
54:       const entry=verified(source),id=entry.rivalryId;
55:       // Lifecycle and setup disagreements are also integrity failures; never choose a side.
56:       const fingerprint=caCanonical({classification:source.classification,projection:source.projection??null,final:source.final??null});
57:       if(!positions.has(id)){
58:         positions.set(id,entries.length);fingerprints.set(id,fingerprint);entries.push(entry);
59:       }else if(fingerprints.get(id)!==fingerprint||entry.classification==="unavailable"){
60:         entries[positions.get(id)]={rivalryId:id,classification:"unavailable",projection:null,final:null};
61:       }
62:     }
63:     return entries;
64:   }
65:   // r80 Ended early: an abandoned row read from its closed root also carries its close time and seasons played (null when
66:   // unknown); it never counts.
67:   function endedOf(ended){const at=ended?.endedAt,played=ended?.seasonsPlayed;return {endedAt:Number.isFinite(at)&&at>0?at:null,seasonsPlayed:Number.isInteger(played)&&played>=0&&played<=10?played:null};}
68:   // r89 Sacked: a Showdown that ended because a manager was sacked is a completed Showdown like any other (counted on every
69:   // career screen); its row also says so: endedBy 'sacked', the season it ended after, and who was sacked.
70:   function sackedRow(p){const end=History.showdownEnd?.ofProjection(p);return end&&end.endedBy==="sacked"?{endedBy:"sacked",sackedSeason:end.sackedSeason,sacked:{daniel:end.sacked.playerOne,nik:end.sacked.playerTwo}}:{};}
71:   function statusRow(entry,number){const ended=entry.ended||null;return {number,rivalryId:entry.rivalryId,status:entry.classification,leagueId:null,clubs:null,seasonsPlayed:ended?ended.seasonsPlayed:null,totalSeasons:null,totals:null,winner:null,seasons:[],setupConfirmedAt:null,...(ended?{endedAt:ended.endedAt}:{})};}
72:   function seasonRow(season){
73:     const pair=field=>({daniel:season.playerOne[field],nik:season.playerTwo[field]});
74:     // r80: a season with a Europa League win also names who won it (History shows it); other seasons keep the r79 row shape.
75:     const europaLeague=season.playerOne.europaLeague===true||season.playerTwo.europaLeague===true?{europaLeague:{daniel:season.playerOne.europaLeague===true,nik:season.playerTwo.europaLeague===true}}:{};
76:     // r89 Sacked: the season row says who was sacked (only when someone was).
77:     if(season.playerOne.sacked===true||season.playerTwo.sacked===true)europaLeague.sacked={daniel:season.playerOne.sacked===true,nik:season.playerTwo.sacked===true};
78:     return {season:season.roundNumber,score:{daniel:season.playerOne.scoring.total,nik:season.playerTwo.scoring.total},winner:managerFor(season.winner),tiebreak:seasonTiebreak(season),leaguePosition:pair("leaguePosition"),leaguePoints:pair("leaguePoints"),leagueGoals:pair("leagueGoals"),...europaLeague};
79:   }
80:   // r87 Prime Pack (Nik 2026-11-01 17:35 UTC): a perfect season is 15 points (11 + a 4-point Prime Pack), in every
81:   // Showdown. An older Showdown's 11 stays in its History but is not a perfect season: one meaning on every screen.
82:   const PERFECT_SEASON=15;
83:   function seasonMaxOf(_entry,_seasons){return PERFECT_SEASON;}
84:   function accumulate(record,season,role,sums,max=PERFECT_SEASON){
85:     const r=season[role],score=r.scoring.total;
86:     record.seasons+=1;record.careerPoints+=score;
87:     sums.points+=r.leaguePoints;sums.goals+=r.leagueGoals;
88:     if(season.winner===role)record.seasonWins+=1;else if(season.winner==="draw")record.seasonDraws+=1;else record.seasonLosses+=1;
89:     if(r.championsLeague)record.championsLeagues+=1;
90:     if(r.europaLeague===true)record.europaLeagues+=1;
91:     if(r.leaguePosition===1)record.leagueTitles+=1;
92:     if(r.domesticCup)record.domesticCups+=1;
93:     if(r.leaguePoints>=100)record.hundredPointSeasons+=1;
94:     if(r.leagueGoals>=100)record.hundredGoalSeasons+=1;
95:     if(r.topScorer)record.topScorerSeasons+=1;
96:     if(r.topAssist)record.topAssistSeasons+=1;
97:     if(score===max)record.perfectSeasons+=1;
98:     record.performanceBonuses+=r.scoring.performanceBonus;
99:     record.awardsBonuses+=r.scoring.individualAwardsBonus;
100:     for(const [key,value] of [["bestSeasonScore",score],["bestLeaguePoints",r.leaguePoints],["bestLeagueGoals",r.leagueGoals],["bestLeaguePosition",r.leaguePosition]]){
101:       record[key]=record[key]===null?value:key==="bestLeaguePosition"?Math.min(record[key],value):Math.max(record[key],value);
102:     }
103:   }
104:   function bestRecord(label,candidates){
105:     if(!candidates.length)return {label,manager:"shared",value:null,ref:null};
106:     const value=Math.max(...candidates.map(candidate=>candidate.value));
107:     // r87 career fixes (B5): a best of 0 (no perfect season, a 0-0 season) is a record nobody holds, never "0 Shared".
108:     if(!(value>0))return {label,manager:"shared",value:null,ref:null};
109:     const tied=candidates.filter(candidate=>candidate.value===value);
110:     const managers=new Set(tied.map(candidate=>candidate.manager));
111:     const places=new Set(tied.map(candidate=>caCanonical(candidate.ref)));
112:     return {label,manager:managers.size===1?tied[0].manager:"shared",value,ref:places.size===1&&tied[0].ref?{...tied[0].ref}:null};
113:   }
114:   function trophyRoom(managers,records,unknown){
115:     const cabinet=Object.fromEntries(MANAGERS.map(manager=>[manager,Object.fromEntries(CABINET.map(key=>[key,managers[manager][key]]))]));
116:     const standings=unknown?[]:MANAGERS.map(manager=>({manager,careerPoints:managers[manager].careerPoints,seasonWins:managers[manager].seasonWins}));
117:     // r83 (Nik 2026-10-23): equal career points are level, as a tied Showdown total is a DRAW. Season wins are a stat, never
118:     // a tiebreak for the crown or #1, so Legacy's DRAW and the career ranks always tell the same story.
119:     standings.sort((a,b)=>b.careerPoints-a.careerPoints);
120:     if(standings.length&&standings[0].careerPoints===standings[1].careerPoints)standings.forEach(row=>{row.level=true;});
121:     return {cabinet,standings,records};
122:   }
123:   function buildCareerModel({indexStatus,showdowns=[],...options}={}){
124:     const interimLabel=options["current"+"ShowdownOnly"]===true?"This Showdown only. Career history is not available yet.":null;
125:     const unknown=indexStatus!=="ready";
126:     const managers={daniel:managerBase(unknown),nik:managerBase(unknown)};
127:     if(unknown)return caFreeze({status:indexStatus==="loading"?"loading":"unavailable",interimLabel,coverage:{readable:null,indexed:null},managers,biggestShowdownWin:null,trophyRoom:trophyRoom(managers,[],true),history:{showdowns:[]}});
128: 
129:     const entries=uniqueEntries(showdowns),rows=[],sums={daniel:{points:0,goals:0},nik:{points:0,goals:0}};
130:     const candidates=[[],[],[],[],[]];
131:     let readable=0,biggestShowdownWin=null;
132:     for(const entry of entries){
133:       const {projection:p,classification}=entry;
134:       if(classification==="unavailable"||classification==="abandoned"){
135:         if(classification==="abandoned")readable+=1;
136:         rows.push(statusRow(entry,rows.length+1));continue;
137:       }
138:       readable+=1;
139:       // r83 (JOB-4 F1): career totals, cabinets, ranks and records count finished Showdowns only, so every career screen
140:       // agrees with History/Legacy and never depends on whether this page holds the live History. An unfinished Showdown
141:       // keeps its row and shows on THIS SHOWDOWN / Rivalry Statistics. The labelled current-only view (interimLabel) is that
142:       // live Showdown on its own, so it still counts it.
143:       const seasonMax=seasonMaxOf(entry,p.seasonHistory);
144:       if(classification==="completed"||interimLabel!==null)for(const season of p.seasonHistory){
145:         for(let i=0;i<ROLES.length;i+=1){
146:           const role=ROLES[i],manager=MANAGERS[i],r=season[role];
147:           accumulate(managers[manager],season,role,sums[manager],seasonMax);
148:           const ref={rivalryId:entry.rivalryId,season:season.roundNumber};
149:           for(const [index,value] of [r.scoring.total,r.leaguePoints,r.leagueGoals].entries())candidates[index].push({manager,value,ref});
150:         }
151:       }
152:       const totals={daniel:p.managerRecords.playerOne.totalPoints,nik:p.managerRecords.playerTwo.totalPoints};
153:       const finalWinner=classification==="active"?null:managerFor(entry.final.winner);
154:       rows.push({number:rows.length+1,rivalryId:entry.rivalryId,status:classification==="active"?"in-progress":classification,leagueId:p.leagueId,clubs:{daniel:p.managerRecords.playerOne.club,nik:p.managerRecords.playerTwo.club},seasonsPlayed:p.acceptedSeasons,totalSeasons:p.totalSeasons,totals,winner:finalWinner,seasons:p.seasonHistory.map(seasonRow),setupConfirmedAt:Number.isFinite(entry.setupConfirmedAt)?entry.setupConfirmedAt:null,...sackedRow(p)});
155:       if(classification==="completed"){
156:         for(const manager of MANAGERS){
157:           const outcomes=managers[manager].showdowns;outcomes.completed+=1;
158:           if(finalWinner==="draw")outcomes.draws+=1;else if(finalWinner===manager)outcomes.wins+=1;else outcomes.losses+=1;
159:         }
160:         if(finalWinner!=="draw"){
161:           const margin=Math.abs(totals.daniel-totals.nik);
162:           const win={manager:finalWinner,margin,showdownRef:entry.rivalryId};
163:           // Equal biggest wins keep the first career-order witness; the record reports shared ties.
164:           if(biggestShowdownWin===null||margin>biggestShowdownWin.margin)biggestShowdownWin=win;
165:           candidates[3].push({manager:finalWinner,value:margin,ref:{rivalryId:entry.rivalryId}});
166:         }
167:       }
168:     }
169:     for(const manager of MANAGERS){
170:       const record=managers[manager];record.totalTrophies=record.championsLeagues+record.europaLeagues+record.leagueTitles+record.domesticCups;
171:       if(record.seasons){
172:         record.averageSeasonScore=record.careerPoints/record.seasons;
173:         record.averageLeaguePoints=sums[manager].points/record.seasons;
174:         record.averageLeagueGoals=sums[manager].goals/record.seasons;
175:         candidates[4].push({manager,value:record.perfectSeasons,ref:null});
176:       }
177:     }
178:     const records=LABELS.map((label,index)=>bestRecord(label,candidates[index]));
179:     // A cross-manager tie for the biggest win is shared, as in the Trophy Room record.
180:     if(biggestShowdownWin&&records[3].manager==="shared")biggestShowdownWin={manager:"shared",margin:biggestShowdownWin.margin,showdownRef:null};
181:     // r87 career fixes (A-05): the coverage line counts finished Showdowns only. The live (or completion-pending) Showdown is
182:     // read but History never lists it, so "Showing 3 of 4" above 2 cards counted a game that is not there. The labelled
183:     // current-only view is that live Showdown, so it keeps counting it. The status is unchanged (the same entry leaves both).
184:     const live=interimLabel!==null?0:rows.filter(row=>!["completed","abandoned","unavailable"].includes(row.status)).length;
185:     return caFreeze({status:entries.length===0?"empty":readable<entries.length?"partial":"ready",interimLabel,coverage:{readable:readable-live,indexed:entries.length-live},managers,biggestShowdownWin,trophyRoom:trophyRoom(managers,records,false),history:{showdowns:rows}});
186:   }
187:   return Object.freeze({buildCareerModel,seasonTiebreak});
188: });
```

## FILE: js/sparkCompletedShowdownReader.js (291 lines in total)
### lines 42-46
```javascript
42:   function csrEuropaLeague(value,code){if(!csrPlain(value))csrFail(code);const won=Object.hasOwn(value,"europaLeague");csrExact(value,[...RESULT_KEYS,...(won?["europaLeague"]:[]),...(Object.hasOwn(value,"primePack")?["primePack"]:[]),...(Object.hasOwn(value,"sacked")?["sacked"]:[])],code);if(won&&(value.europaLeague!==true||value.championsLeague!==false))csrFail(code);if(Object.hasOwn(value,"primePack")&&!(Number.isInteger(value.primePack)&&value.primePack>=1&&value.primePack<=4))csrFail(code);if(Object.hasOwn(value,"sacked")&&value.sacked!==true)csrFail(code);return won;}
43:   // r82: live Firestore returns map fields in its own order (the emulator keeps the written order), so every result is
44:   // rebuilt in one fixed key order before any comparison, projection or replay. Order never changes a hash (sorted canonical).
45:   function csrOrdered(value){const out={};for(const key of RESULT_KEYS)out[key]=value[key];if(Object.hasOwn(value,"europaLeague"))out.europaLeague=value.europaLeague;if(Object.hasOwn(value,"primePack"))out.primePack=value.primePack;if(Object.hasOwn(value,"sacked"))out.sacked=value.sacked;return out;}
46:   function csrResult(value,teamCount){csrEuropaLeague(value,"COMPLETED_SEASON_INVALID");const maxPoints=(teamCount-1)*2*3;if(!Number.isInteger(value.leaguePosition)||value.leaguePosition<1||value.leaguePosition>teamCount||!Number.isInteger(value.leaguePoints)||value.leaguePoints<0||value.leaguePoints>maxPoints||!Number.isInteger(value.leagueGoals)||value.leagueGoals<0||value.leagueGoals>300)csrFail("COMPLETED_SEASON_INVALID");for(const key of ["domesticCup","championsLeague","topScorer","topAssist"]){if(typeof value[key]!=="boolean")csrFail("COMPLETED_SEASON_INVALID");}return csrOrdered(value);}
```
### lines 141-224
```javascript
141:   async function csrAcknowledgedCommit(value,ready,teamCount,cryptoImpl){
142:     csrExact(value,COMMIT_KEYS,"COMPLETED_SEASON_INVALID");
143:     if(value.schemaVersion!==1||value.objectType!=="sharedSeasonCommit"||value.runtimeRevision!=="1.9.1-r10"||value.seasonNumber!==ready.seasonNumber||value.phase!=="ACKNOWLEDGED"||value.revision!==3||value.resultsRevision!==2)csrFail("COMPLETED_SEASON_INVALID");
144:     csrExact(value.results,ROLES,"COMPLETED_SEASON_INVALID");const results={playerOne:csrResult(value.results.playerOne,teamCount),playerTwo:csrResult(value.results.playerTwo,teamCount)};
145:     if(csrSortedCanonical(results)!==csrSortedCanonical(ready.results))csrFail("COMPLETED_SEASON_INVALID");
146:     for(const key of ["operationIds","operationHashes","baseRevisions","actorRoles"]){if(!Array.isArray(value[key])||value[key].length!==3)csrFail("COMPLETED_SEASON_INVALID");}
147:     if(!Array.isArray(value.acknowledgedRoles)||value.acknowledgedRoles.length!==2)csrFail("COMPLETED_SEASON_INVALID");
148:     const receipts=value.operationIds.map((operationId,index)=>({operationId,baseRevision:value.baseRevisions[index],actorRole:value.actorRoles[index],type:index===0?"commit-season":"acknowledge-season",commandHash:value.operationHashes[index]}));
149:     const core={schemaVersion:1,runtimeRevision:"1.9.1-r10",seasonNumber:value.seasonNumber,phase:value.phase,revision:value.revision,resultsRevision:2,resultsContentHash:ready.contentHash,results,acknowledgedRoles:[...value.acknowledgedRoles],receipts};
150:     const state={...core,contentHash:await csrDigest(csrSortedCanonical(core),cryptoImpl)};
151:     if(!csrModules.commit||typeof csrModules.commit.createProtocol!=="function")csrFail("COMPLETED_PROTOCOL_UNAVAILABLE");
152:     const protocol=await csrModules.commit.createProtocol({teamCount,cryptoImpl,seasonResultsModule:csrModules.results});
153:     try{await protocol.verifyState(state);}catch(_error){csrFail("COMPLETED_SEASON_INVALID");}
154:     return state;
155:   }
156: 
157:   function csrEnded(value){
158:     const at=value.updatedAt,millis=at&&typeof at.toMillis==="function"?at.toMillis():at instanceof Date?at.getTime():null,played=value.data.endedEarly?.seasonsPlayed;
159:     return {endedAt:Number.isFinite(millis)?millis:null,seasonsPlayed:Number.isInteger(played)&&played>=0&&played<=10?played:null};
160:   }
161: 
162:   async function csrRead(options={}){
163:     let rivalryId=null,managerRole=null;
164:     try{
165:       const sdk=options.firebaseSdk,db=options.firestore,cryptoImpl=options.cryptoImpl||root.crypto;
166:       if(!db||!sdk||typeof sdk.doc!=="function"||typeof sdk.getDoc!=="function")csrFail("COMPLETED_PROVIDER_UNAVAILABLE");
167:       const uid=options.user&&typeof options.user.uid==="string"?options.user.uid.trim():"";if(!uid)csrFail("COMPLETED_AUTH_REQUIRED");
168:       rivalryId=String(options.rivalryId||"").trim().toLowerCase();if(!RIVALRY_ID.test(rivalryId)){rivalryId=null;csrFail("COMPLETED_RIVALRY_INVALID");}
169:       const value=await csrGet(sdk,db,["rivalries",rivalryId]);if(!value)csrFail("COMPLETED_RIVALRY_MISSING");
170:       await csrVerifyRivalry(value,rivalryId,cryptoImpl);
171:       const state=value.data.connectionState;
172:       if(!["pending-pair","active","closed"].includes(state))csrFail("COMPLETED_RIVALRY_INVALID");
173:       const neverStartedRole=csrNeverStarted(value.data,uid);
174:       if(neverStartedRole)return csrState(value.data.mode==="test"?"hidden":"never-started",{rivalryId,managerRole:neverStartedRole,ended:state==="closed"?csrEnded(value):null});
175:       const rivalry=csrVerifyManagers(value.data,uid);managerRole=rivalry.managerRole;
176:       // Retain read compatibility with old stored mode metadata. New writers use the career boundary only.
177:       if(value.data.mode==="test")return csrState("hidden",{rivalryId,managerRole});
178:       if(state==="pending-pair"||state==="active")return csrState("not-closed",{rivalryId,managerRole});
179:       if(state!=="closed")csrFail("COMPLETED_RIVALRY_INVALID");
180:       // Abandoned (closed without a Terminal Close witness): status only, nothing else is read or counted.
181:       // r80: Ended early: the close time and the seasons played come from this same root (old closes carry no mark: null).
182:       if(!Object.hasOwn(value.data,"terminalClose"))return csrState("abandoned",{rivalryId,managerRole,ended:csrEnded(value)});
183:       const intent=csrVerifyWitness(value.data,rivalryId),total=intent.totalSeasons,played=intent.completedSeason;
184:       const ledger=csrAssertLedger(await csrGet(sdk,db,["rivalries",rivalryId,"sharedSetup","authoritative"]),rivalryId,total);
185:       const setup=await csrRebuildSetup(ledger,rivalry,rivalryId,cryptoImpl),teamCount=csrTeamCount(setup);
186:       const scoringProtocol=await csrModules.scoring.createProtocol({teamCount,cryptoImpl,seasonCommitModule:csrModules.commit});
187:       const seasons=[];
188:       for(let seasonNumber=1;seasonNumber<=played;seasonNumber+=1){
189:         const seasonId=`season_${seasonNumber}`;
190:         // Four independent immutable documents; verification below still requires every one.
191:         const documents=await Promise.allSettled([
192:           csrGet(sdk,db,["rivalries",rivalryId,"seasonResults",seasonId]),
193:           csrGet(sdk,db,["rivalries",rivalryId,"seasonResults",seasonId,"roles","playerOne"]),
194:           csrGet(sdk,db,["rivalries",rivalryId,"seasonResults",seasonId,"roles","playerTwo"]),
195:           csrGet(sdk,db,["rivalries",rivalryId,"seasonCommits",seasonId])
196:         ]);
197:         // Drain the whole batch on failure too, so retries cannot exceed the concurrent-read bound.
198:         const failed=documents.find(item=>item.status==="rejected");if(failed)throw failed.reason;
199:         if(typeof options.onSeasonRead==="function")try{options.onSeasonRead(seasonNumber);}catch(_error){}
200:         const [publicValue,p1,p2,stored]=documents.map(item=>item.value);
201:         // A gap is never a shorter history: any missing season makes the whole Showdown unavailable.
202:         if(!publicValue||!p1||!p2||!stored)csrFail("COMPLETED_SEASON_MISSING");
203:         const ready=await csrReadyState(csrAssertPublicResults(publicValue,rivalryId,seasonNumber),{playerOne:csrAssertRoleResult(p1,rivalryId,seasonNumber,"playerOne",teamCount),playerTwo:csrAssertRoleResult(p2,rivalryId,seasonNumber,"playerTwo",teamCount)},teamCount,cryptoImpl);
204:         const commit=await csrAcknowledgedCommit(stored,ready,teamCount,cryptoImpl);
205:         const scored=scoringProtocol.scoreAuthoritativeResults(commit.results);
206:         seasons.push({
207:           commit:{ok:true,committed:true,phase:"ACKNOWLEDGED",revision:3,resultsRevision:2,resultsContentHash:commit.resultsContentHash,seasonNumber,results:csrClone(commit.results),rivalryId},
208:           scoring:{ok:true,authoritative:true,phase:"SCORING_RECONCILED",revision:1,seasonCommitRevision:3,resultsRevision:2,resultsContentHash:commit.resultsContentHash,seasonNumber,scoring:csrClone(scored.scoring),winner:scored.winner,rivalryId}
209:         });
210:       }
211:       const projection=csrModules.history.buildProjection({rivalryId,setup:{...setup,rivalryId},managerSlots:rivalry.slots,seasons});
212:       csrModules.history.verifyProjection(projection);
213:       const a=projection.managerRecords.playerOne.totalPoints,b=projection.managerRecords.playerTwo.totalPoints,winner=a>b?"playerOne":b>a?"playerTwo":"draw";
214:       // Full coverage and both reconstructed totals must equal the Terminal Close witness; totals-only final winner.
215:       const end=csrModules.history.showdownEnd.ofProjection(projection);
216:       if(projection.acceptedSeasons!==played||projection.totalSeasons!==total||end.finalSeason!==played||(end.endedBy==="sacked")!==(intent.endedBy==="sacked")||(end.endedBy==="sacked"&&(end.sacked.playerOne!==intent.sacked.playerOne||end.sacked.playerTwo!==intent.sacked.playerTwo))||a!==intent.managerTotals.playerOne||b!==intent.managerTotals.playerTwo||winner!==intent.winner)csrFail("COMPLETED_TOTALS_MISMATCH");
217:       // r86 Special Player: the Setup's confirm time (Rules: updatedAt == request.time at SHOWDOWN_CONFIRMED) says whether
218:       // this Showdown was set up on r86 or later; it is display metadata only and changes no verdict.
219:       const confirmedAt=ledger.updatedAt&&typeof ledger.updatedAt.toMillis==="function"?ledger.updatedAt.toMillis():null;
220:       return csrState("completed",{rivalryId,managerRole,terminalWitness:csrClone(intent),projection,final:{totals:{playerOne:a,playerTwo:b},winner,margin:Math.abs(a-b),seasonsPlayed:played,...(end.endedBy==="sacked"?{endedBy:"sacked",sackedSeason:played,sacked:{playerOne:end.sacked.playerOne,playerTwo:end.sacked.playerTwo}}:{})},setupConfirmedAt:confirmedAt});
221:     }catch(error){
222:       return csrState("unavailable",{rivalryId,managerRole,code:error&&typeof error.code==="string"&&error.code?error.code:"COMPLETED_READ_FAILED"});
223:     }
224:   }
```

(End of packet FR5. Answer with the report only.)

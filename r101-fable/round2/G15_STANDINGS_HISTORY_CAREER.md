# Fable 5.2 bounded hunt G15: Standings, History and career screens: the shared record's numbers, newest first, Arsenal v Burnley unchanged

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
After a Showdown finishes, its numbers show on History (Rivalry Legacy), Standings CAREER, the career statistics and the trophy room, on both phones:
- Finished Showdowns are found and read from the shared record (js/sparkCompletedShowdownReader.js `csrRead`, the acknowledged commits `csrAcknowledgedCommit`), loaded per account (js/sparkClosedShowdownCareerLoader.js `cclRead`, `cclLoad`), kept in a per-device summary store (js/careerSummaryStore.js), and added up by js/sharedCareerAnalytics.js (`buildCareerModel`, `accumulate`, `bestRecord`, `trophyRoom`); the career screens draw the model (js/careerScreenSeam.js, js/careerScreensV10.js, js/rivalryLegacyV10.js).
- Only finished Showdowns count (from r79 on); ended-early, never-joined and pre-r79 ones stay hidden. The one finished Arsenal v Burnley Showdown must keep exactly its numbers. History opens on the newest Showdown, and moving through hundreds must be fast.
- A read that fails gives "partial" ("Showing X of Y"), never a wrong total; it is not cached for the page and is read again next time.
- No tiebreak anywhere: equal points are a DRAW; Europa League +3 only without Champions League.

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
- Then one block per finding: ID (G15-01, G15-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **The right numbers.** Can any career screen show a total, a season row, a trophy count, a best record or a head-to-head that differs from the shared record (acknowledged commits): Europa League and Champions League both counted, Prime Pack points missing or doubled, a Sacked Showdown's later seasons counted, a DRAW shown as a win (`bestRecord`, sorting)? Do both phones show the same numbers?
2. **Counted once.** Can a finished Showdown be missing, counted twice (two loaders, the summary store and a fresh read, the same rivalry under two ids), or can an ended-early, never-joined or pre-r79 Showdown be counted (`csrNeverStarted`, `verified`, `uniqueEntries`)? Is the Arsenal v Burnley Showdown read the same way as the others and kept exactly?
3. **Order and speed.** Does History open on the newest Showdown on both phones, with a stable order (equal finish times, a summary from another device)? Can a career screen read every Showdown again on every open (give reads per open with N finished Showdowns)?
4. **Failures stay honest.** Can a failed or partial read be cached and shown as final, show a total built from fewer Showdowns without saying "Showing X of Y", or leave a screen on loading for good (`cclLoad`, `rlLoadCareerModelOnce`, `v10LoadOnline`)?
5. **Just finished.** Right after a close, can the just-finished Showdown show on one phone's History but not the other's, or show with partial numbers that never update?

## Known (do not report)
- FR5-05: a transport failure gives `unavailable`, not cached; the model is `partial` and the screen says "Showing X of Y" (by design).
- Showdowns finished before r79, ended early or never joined stay out of career totals and History (by design).
- FR5-01: js/scoring.js runs only on the local path; shared screens read the authoritative projection (NOT A BUG). FR5-x teamCount: NOT A BUG.
- History convergence right after the close and the Final Winner screen are hunted in G12.
- Look and layout of the career screens are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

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
### lines 61-73
```javascript
61:   function csrNeverStarted(data,uid){
62:     // Only the provider's intact creator/open-slot shape is a never-joined code.
63:     // ACTIVE roots and any terminal witness still require the full two-manager binding.
64:     if(!["pending-pair","closed"].includes(data.connectionState)||Object.hasOwn(data,"terminalClose")||Object.hasOwn(data,"terminalProgress"))return null;
65:     const slots=data.managerSlots,authorized=data.authorizedAccountIds;
66:     if(!Array.isArray(authorized)||authorized.length!==1)return null;
67:     if(authorized[0]!==uid||data.createdByAccountId!==uid)csrFail("COMPLETED_NOT_A_MANAGER");
68:     if(!Array.isArray(slots)||slots.length!==2)csrFail("COMPLETED_BINDING_INVALID");
69:     const ordered=ROLES.map(role=>slots.find(slot=>slot&&slot.slotId===role));
70:     const actor=ordered.find(slot=>slot?.accountId===uid),open=ordered.find(slot=>slot?.entitlementState==="open");
71:     if(!actor||actor===open||actor.entitlementState!=="active"||!/^profile_[0-9a-f]{24}$/.test(String(actor.profileId||""))||!/^save_[0-9a-f]{24}$/.test(String(actor.saveId||""))||!open||open.accountId!==null||open.profileId!==null||open.saveId!==null)csrFail("COMPLETED_BINDING_INVALID");
72:     return actor.slotId;
73:   }
```
### lines 141-155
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
```
### lines 162-224
```javascript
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

## FILE: js/sparkClosedShowdownCareerLoader.js (149 lines in total)
### lines 45-144
```javascript
45:   function cclRead(reader,options,scope,rivalryId,interested,beat){
46:     if(scope.cache.has(rivalryId))return Promise.resolve(scope.cache.get(rivalryId));
47:     let flight=scope.pending.get(rivalryId);
48:     // A new screen arriving while an abandoned batch drains retries after that batch settles.
49:     if(flight?.cancelled)return flight.promise.then(()=>interested()?cclRead(reader,options,scope,rivalryId,interested,beat):null);
50:     if(!flight){
51:       flight={consumers:new Set(),promise:null};
52:       flight.promise=new Promise(resolve=>scope.queue.push(async()=>{
53:         let read=null;
54:         const live=()=>cclScope===scope&&[...flight.consumers].some(check=>check());
55:         try{
56:           // Each exact get checks that at least one screen still needs this record. Already sent gets
57:           // cannot be cancelled; no later season or queued record is read after the last consumer leaves.
58:           const sdk={...options.firebaseSdk,getDoc:ref=>{
59:             if(!live()){flight.cancelled=true;throw Object.assign(new Error("CLOSED_LOAD_CANCELLED"),{code:"CLOSED_LOAD_CANCELLED"});}
60:             return options.firebaseSdk.getDoc(ref);
61:           }};
62:           if(!live())flight.cancelled=true;
63:           else{
64:             // r86: the phone copy or the Firebase summary first; a Showdown without one is read in full and then summarised.
65:             // A denied summary get falls back to the full read, so a Rules change never hides a game. Any other failed get
66:             // (offline, unavailable) is tried once more and otherwise leaves the game unavailable for this open: a blip must not
67:             // turn a 2-read summary into a full read (~145 billed for 10 seasons; red team r87 A-01).
68:             const store=cclModules.summary,storeOptions={firestore:options.firestore,firebaseSdk:sdk,uid:scope.uid,rivalryId,cryptoImpl:options.cryptoImpl,...(options.phoneStorage!==undefined?{phoneStorage:options.phoneStorage}:{})};
69:             // The Showdown the app is showing live is still being played: it gets no Firebase summary check, so a live game costs
70:             // no extra read. Once the app sees it completed or abandoned it is a finished game like any other (Sol r86 #01: a
71:             // device with no phone copy otherwise read the whole game again instead of its Firebase summary).
72:             const current=options.current,entry=Array.isArray(current?.showdowns)?current.showdowns.find(item=>item?.rivalryId===rivalryId):undefined;
73:             const live=entry?!["completed","abandoned"].includes(entry.classification):current?.currentRivalryId===rivalryId;
74:             let kept=null;
75:             if(store&&options.careerSummaries!==false){
76:               const denied=error=>/permission-denied/.test(String(error?.code||""));
77:               try{kept=await store.loadSummary({...storeOptions,firebase:!live});}
78:               catch(error){
79:                 if(error?.code==="CLOSED_LOAD_CANCELLED")throw error;
80:                 if(!denied(error)){try{kept=await store.loadSummary({...storeOptions,firebase:!live});}catch(again){if(again?.code==="CLOSED_LOAD_CANCELLED"||!denied(again))throw again;kept=null;}}
81:                 else kept=null;
82:               }
83:             }
84:             if(kept)read=kept.state;
85:             else{
86:               read=await reader.readCompletedShowdown({firestore:options.firestore,firebaseSdk:sdk,user:{uid:scope.uid},rivalryId,cryptoImpl:options.cryptoImpl,...(typeof beat==="function"?{onSeasonRead:beat}:{})});
87:               if(store&&options.careerSummaries!==false&&store.summarisable(read,rivalryId))await store.saveSummary({...storeOptions,firebaseSdk:options.firebaseSdk,state:read});
88:             }
89:           }
90:           // r86 (red team #7): a failure stored in the game's own documents repeats on every read, so it is kept for this page
91:           // like a finished game instead of costing a full re-read (~154 billed for 10 seasons) on every career-screen open.
92:           if(read&&read.rivalryId===rivalryId&&(TERMINAL.includes(read.status)||read.status==="never-started"&&read.ended!=null||reader.permanentFailure?.(read)===true)&&cclScope===scope)scope.cache.set(rivalryId,read);
93:         }catch(_error){}finally{scope.pending.delete(rivalryId);resolve(read);}
94:       }));
95:       scope.pending.set(rivalryId,flight);
96:     }
97:     flight.consumers.add(interested);cclPump(scope);
98:     return flight.promise.finally(()=>flight.consumers.delete(interested));
99:   }
100:   async function cclLoad(options={},shouldContinue=options?.shouldContinue){
101:     let uid=null;
102:     try{
103:       const o=options&&typeof options==="object"?options:{};
104:       uid=o.user&&typeof o.user.uid==="string"?o.user.uid.trim():"";
105:       if(!uid){uid=null;return cclUnavailable(null,"CLOSED_AUTH_REQUIRED");}
106:       if(!o.firestore||!o.firebaseSdk||typeof o.firebaseSdk.doc!=="function"||typeof o.firebaseSdk.getDoc!=="function")return cclUnavailable(uid,"CLOSED_PROVIDER_UNAVAILABLE");
107:       const pair=cclModules.pair,reader=cclModules.reader;
108:       if(!pair||typeof pair.readCareerIndex!=="function"||!reader||typeof reader.readCompletedShowdown!=="function")return cclUnavailable(uid,"CLOSED_PROVIDER_UNAVAILABLE");
109:       // A different signed-in account never sees the previous account's cached Showdowns.
110:       if(!cclScope||cclScope.uid!==uid)cclScope=cclNewScope(uid);
111:       const scope=cclScope;
112:       const interested=()=>cclScope===scope&&(typeof shouldContinue!=="function"||shouldContinue());
113:       let index;
114:       // r80 (real vs test): an account whose real career has not started holds only test runs; its career is empty and
115:       // nothing is read (a live test Showdown outside the index is dropped by the adapter as well).
116:       if(o.testRunsOnly===true)index={status:"ready",rivalryIds:[]};
117:       else try{index=await pair.readCareerIndex({firestore:o.firestore,firebaseSdk:o.firebaseSdk,accountId:uid});}catch(_error){index={status:"unavailable",code:"CAREER_INDEX_UNAVAILABLE"};}
118:       // Career start marker: the caller may name Showdowns to leave out (the account's test Showdowns before its real
119:       // career). They are dropped from the index before any read, so they get no read and never reach the model.
120:       // Absent, empty or malformed: nothing changes.
121:       const hidden=Array.isArray(o.hiddenRivalryIds)?new Set(o.hiddenRivalryIds.filter(id=>typeof id==="string")):null;
122:       if(hidden&&hidden.size&&index&&index.status==="ready"&&Array.isArray(index.rivalryIds))index={...index,rivalryIds:index.rivalryIds.filter(id=>!hidden.has(id))};
123:       const reads={};
124:       if(index&&index.status==="ready"&&Array.isArray(index.rivalryIds)){
125:         const ids=[...new Set(index.rivalryIds.filter(id=>typeof id==="string"))];
126:         // r86 (Sol S61-r85-04): each finished Showdown reports progress, so a long cold career keeps its screen alive.
127:         // Red team #10: each season read inside a full read reports it too (same count): one 10-season game is ~12 round trips,
128:         // longer than the screen's 15 s inactivity limit on a ~1.1 s connection.
129:         let next=0,done=0;
130:         const progress=()=>{try{if(typeof o.onProgress==="function"&&interested())o.onProgress({done,total:ids.length});}catch(_error){}};
131:         progress();
132:         const worker=async()=>{
133:           while(next<ids.length&&interested()){
134:             const rivalryId=ids[next++];reads[rivalryId]=await cclRead(reader,o,scope,rivalryId,interested,typeof o.onProgress==="function"?progress:null);done++;progress();
135:           }
136:         };
137:         await Promise.all(Array.from({length:Math.min(COLD_READ_LIMIT,ids.length)},worker));
138:       }
139:       const input={index,reads,current:o.current};
140:       return cclResult(uid,cclModules.adapter.buildClosedCareerInput(input),cclModules.adapter.describeClosedCareer(input));
141:     }catch(_error){
142:       try{return cclUnavailable(uid,"CLOSED_LOADER_FAILED");}catch(_inner){return Object.freeze({status:"unavailable",accountId:uid,careerInput:null,model:null,entries:Object.freeze([])});}
143:     }
144:   }
```

## FILE: js/careerSummaryStore.js (159 lines in total)
### lines 67-104
```javascript
67:   function cssLocalFor(uid,phoneStorage){
68:     if(cssLocal.has(uid))return cssLocal.get(uid);
69:     if(cssHung.has(uid))return Promise.resolve({db:null,map:new Map(),skipped:true});
70:     const loading=(async()=>{
71:       const map=new Map(),db=await cssOpen(phoneStorage);
72:       if(!db)return {db:null,map};
73:       await new Promise(resolve=>{
74:         try{
75:           const range=root.IDBKeyRange?.bound?root.IDBKeyRange.bound(uid+"/",uid+"/￿"):null;
76:           const request=db.transaction(CSS_STORE,"readonly").objectStore(CSS_STORE).openCursor(range);
77:           request.onsuccess=()=>{const cursor=request.result;if(!cursor)return resolve();if(typeof cursor.key==="string"&&cursor.key.startsWith(uid+"/"))map.set(cursor.key.slice(uid.length+1),cursor.value);cursor.continue();};
78:           request.onerror=()=>resolve();
79:         }catch(_error){resolve();}
80:       });
81:       return {db,map};
82:     })();
83:     let timer=null;
84:     const timedOut=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),CSS_PHONE_TIMEOUT_MS);});
85:     const guarded=Promise.race([loading,timedOut]).then(result=>{
86:       clearTimeout(timer);
87:       if(result)return result;
88:       if(cssLocal.get(uid)===guarded)cssLocal.delete(uid);
89:       cssHung.set(uid,loading);
90:       loading.then(late=>{if(cssHung.get(uid)===loading){cssHung.delete(uid);if(!cssLocal.has(uid)&&late)cssLocal.set(uid,Promise.resolve(late));}},()=>{if(cssHung.get(uid)===loading)cssHung.delete(uid);});
91:       return {db:null,map:new Map(),skipped:true};
92:     });
93:     cssLocal.set(uid,guarded);
94:     return guarded;
95:   }
96:   async function cssPutLocal(uid,rivalryId,record,phoneStorage){
97:     try{
98:       const local=await cssLocalFor(uid,phoneStorage);local.map.set(rivalryId,record);
99:       if(!local.db)return;
100:       // r87 Fable F7-03: the put is started, never awaited. A transaction that never settles (WebKit stalls IndexedDB in the
101:       // background) must not hang the career load or the summary save; this page already holds the copy in memory (above).
102:       try{const tx=local.db.transaction(CSS_STORE,"readwrite");tx.onerror=tx.onabort=()=>{};tx.objectStore(CSS_STORE).put(record,uid+"/"+rivalryId);}catch(_error){}
103:     }catch(_error){}
104:   }
```
### lines 116-153
```javascript
116:   // Phone copy first, then the Firebase summary (one exact get). null = read the Showdown in full.
117:   async function cssLoad({firestore,firebaseSdk,uid,rivalryId,cryptoImpl,phoneStorage=root.indexedDB,firebase=true}={}){
118:     if(typeof uid!=="string"||!uid||!CSS_ID.test(String(rivalryId)))return null;
119:     try{
120:       const local=await cssLocalFor(uid,phoneStorage),kept=local.map.get(rivalryId);
121:       if(kept&&kept.readerVersion===CSS_READER_VERSION){const state=await cssParse(kept.payload,kept.payloadHash,rivalryId,cryptoImpl);if(state)return {state,source:"phone"};local.map.delete(rivalryId);}
122:     }catch(_error){}
123:     if(!firebase||!firestore||typeof firebaseSdk?.doc!=="function"||typeof firebaseSdk?.getDoc!=="function")return null;
124:     let snapshot;
125:     // A failed get (offline, cancelled, denied) is not a missing summary: the caller decides (it does not read in full).
126:     snapshot=await firebaseSdk.getDoc(firebaseSdk.doc(firestore,"accounts",uid,"careerSummary",rivalryId));
127:     const value=snapshot&&typeof snapshot.exists==="function"&&snapshot.exists()?snapshot.data():null;
128:     if(!cssValidDocument(value,rivalryId))return null;
129:     const state=await cssParse(value.payload,value.payloadHash,rivalryId,cryptoImpl);
130:     if(!state||state.status!==value.status)return null;
131:     await cssPutLocal(uid,rivalryId,{readerVersion:CSS_READER_VERSION,payload:value.payload,payloadHash:value.payloadHash},phoneStorage);
132:     return {state,source:"firebase"};
133:   }
134:   // After a full verified read: keep the phone copy, then start the summary write once (create-only; a summary the other
135:   // tab or a retry already wrote is refused by the Rules and is not an error). The write is never awaited: offline, a
136:   // Firestore write stays pending until the server answers, and History must not wait for it (Codex P2 on #1026).
137:   // Never throws: the career still shows without it. `written` settles to true or false.
138:   const cssWrites=new Set();
139:   async function cssSave({firestore,firebaseSdk,uid,state,cryptoImpl,phoneStorage=root.indexedDB,writeFirebase=true}={}){
140:     try{
141:       if(typeof uid!=="string"||!uid||!CSS_ID.test(String(state?.rivalryId))||!cssSummarisable(state,state.rivalryId))return {ok:false,written:Promise.resolve(false)};
142:       const payload=JSON.stringify(state);
143:       if(payload.length>CSS_MAX_PAYLOAD)return {ok:false,written:Promise.resolve(false)};
144:       const payloadHash=await cssDigest(payload,cryptoImpl);if(!payloadHash)return {ok:false,written:Promise.resolve(false)};
145:       await cssPutLocal(uid,state.rivalryId,{readerVersion:CSS_READER_VERSION,payload,payloadHash},phoneStorage);
146:       let written=Promise.resolve(false);
147:       if(writeFirebase&&firestore&&typeof firebaseSdk?.setDoc==="function"&&typeof firebaseSdk?.doc==="function"){
148:         try{written=Promise.resolve(firebaseSdk.setDoc(firebaseSdk.doc(firestore,"accounts",uid,"careerSummary",state.rivalryId),cssDocument(state,payload,payloadHash))).then(()=>true,()=>false);}catch(_error){written=Promise.resolve(false);}
149:         cssWrites.add(written);written.then(()=>cssWrites.delete(written));
150:       }
151:       return {ok:true,written};
152:     }catch(_error){return {ok:false,written:Promise.resolve(false)};}
153:   }
```

## FILE: js/careerScreenSeam.js (191 lines in total)
### lines 61-65
```javascript
61:   function endedEarlyText(row){
62:     const at=row&&Number.isFinite(row.endedAt)&&row.endedAt>0?new Date(row.endedAt):null,played=row&&Number.isInteger(row.seasonsPlayed)?row.seasonsPlayed:null;
63:     let date="-";if(at){try{date=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"America/New_York"}).format(at);}catch(_error){date="-";}}
64:     return TEXT.historyStatus.abandoned+" · "+date+" · "+(played===null?"- seasons":played+(played===1?" season":" seasons"));
65:   }
```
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
### lines 90-104
```javascript
90:   function csModelValid(model){
91:     if(!model||typeof model!=="object"||!STATUSES.includes(model.status))return false;
92:     if(model.status!=="ready"&&model.status!=="partial")return true;
93:     const managers=model.managers,room=model.trophyRoom,history=model.history;
94:     if(!managers||!room||!history||!Array.isArray(history.showdowns))return false;
95:     for(const manager of ["daniel","nik"]){
96:       const record=managers[manager];
97:       if(!csFieldsValid([...csCareerFields,...csRecordFields,...csCabinetFields],record)||!csFieldsValid(csShowdownFields,record.showdowns)||!csFieldsValid(csCabinetFields,room.cabinet?.[manager]))return false;
98:     }
99:     if(!Array.isArray(room.standings)||!Array.isArray(room.records))return false;
100:     if(!room.standings.every(row=>row&&["daniel","nik"].includes(row.manager)&&csNumeric(row.careerPoints)&&csNumeric(row.seasonWins)))return false;
101:     if(!room.records.every(row=>row&&typeof row.label==="string"&&["daniel","nik","shared"].includes(row.manager)&&csNumeric(row.value)))return false;
102:     if(!history.showdowns.every(row=>row&&Number.isInteger(row.number)&&Object.prototype.hasOwnProperty.call(TEXT.historyStatus,row.status)&&Array.isArray(row.seasons)&&(row.status==="abandoned"||row.status==="unavailable"||((!row.totals||csNumeric(row.totals.daniel)&&csNumeric(row.totals.nik))&&row.seasons.every(season=>season&&Number.isInteger(season.season)&&season.score&&csNumeric(season.score.daniel)&&csNumeric(season.score.nik))))))return false;
103:     return model.status!=="partial"||Boolean(model.coverage&&Number.isInteger(model.coverage.readable)&&Number.isInteger(model.coverage.indexed));
104:   }
```
### lines 142-156
```javascript
142:   function careerScreenView(screen,model){
143:     if(!SCREENS.includes(screen))throw new TypeError("CAREER_SCREEN_UNKNOWN");
144:     let status=csModelValid(model)?model.status:"unavailable";
145:     if(screen==="rivalryStatistics"&&["ready","partial"].includes(status)&&model.history.showdowns.length!==1)status="unavailable";
146:     const interimLabel=status!=="unavailable"&&typeof model.interimLabel==="string"?model.interimLabel:null;
147:     let message=null,sections=[];
148:     if(status==="loading")message=TEXT.loading;
149:     else if(status==="unavailable")message=TEXT.unavailable;
150:     else if(status==="empty")message=TEXT.empty[screen];
151:     else{
152:       if(status==="partial")message=TEXT.partial.replace("{readable}",String(model.coverage.readable)).replace("{indexed}",String(model.coverage.indexed));
153:       sections=screen==="careerStatistics"?csCareerSections(model):screen==="trophyRoom"?csTrophySections(model):screen==="legacy"?csLegacySections(model):csRivalrySections(model);
154:     }
155:     return csFreeze({screen,status,message,interimLabel,sections});
156:   }
```

## FILE: js/rivalryLegacyV10.js (513 lines in total)
### lines 31-47
```javascript
31:   function historyFrame(model){
32:     const status=seam().careerScreenView("legacy",model).status;
33:     if(status==="loading"||status==="unavailable")return bare(status);
34:     const rows=model?.history?.showdowns;
35:     if(!Array.isArray(rows))return bare("unavailable");
36:     const completed=rows.filter(r=>r.status==="completed");
37:     if(!completed.every(validRow))return bare("unavailable");
38:     // r80: an Ended early Showdown is listed as one status-only row (date, seasons played); it never counts anywhere.
39:     // r87 career fixes (Nik 2026-10-31): the list stays oldest to newest (‹ older, › newer), but History opens on the newest
40:     // Showdown: its page on desktop, its card on a phone.
41:     const listed=rows.filter(r=>r.status==="completed"||(r.status==="abandoned"&&Number.isInteger(r.number)));
42:     const frame={...bare(status==="ready"&&!listed.length?"empty":status),showdowns:listed.map(r=>r.status==="abandoned"?{number:r.number,status:"abandoned",endedAt:r.endedAt??null,seasonsPlayed:r.seasonsPlayed??null,endedLabel:seam().endedEarlyText(r)}:{number:r.number,status:"completed",leagueId:r.leagueId,clubs:copy(r.clubs),seasonsPlayed:r.seasonsPlayed,totalSeasons:r.totalSeasons,totals:copy(r.totals),winner:r.winner,seasons:copy(r.seasons),...golden(r),...rowSpecial(r),...rowSacked(r)}),ui:{page:Math.max(1,Math.ceil(listed.length/4)),pageSize:4,selectedShowdown:listed.at(-1)?.number??null}};
43:     if(status==="partial")frame.coverage=copy(model.coverage);
44:     // Current-only projections are never offered as an archive or backfilled.
45:     if(model.interimLabel){frame.status="unavailable";return bare("unavailable");}
46:     return frame;
47:   }
```
### lines 310-352
```javascript
310:   async function rlLoadCareerModelOnce(key,sequence,canPublish,rivalry,onProgress){
311:     await modelDependencies();
312:     const active=root.CareerModeSharedActiveShowdownAdapter.buildActiveShowdownViews(rlSnapshot());
313:     const account=state("CareerModeSparkConnectedAccount"),runtime=root.CareerModeProductionFirebaseRuntime;
314:     let model,rivalryModel;
315:     if(!account?.connected||!runtime)model=UNAVAILABLE;
316:     else{
317:       const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices()),user=services?.auth?.currentUser;
318:       if(!services?.ok||!user||user.uid!==account.accountId)model=UNAVAILABLE;
319:       else{
320:         // Reuse the configured SDK host and memory-only services. This only adds an exact-get
321:         // function to the reader argument; it changes no auth scope, provider setting or Rules.
322:         const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(services.firestoreSdk?.getDoc?services.firestoreSdk:await import(runtime.firebaseFirestoreModule));
323:         let scope=null;try{scope=await rlCareerScope(services,sdk.getDoc,user);}catch(_){scope=null;}
324:         if(!scope){model=UNAVAILABLE;rivalryModel=UNAVAILABLE;}
325:         else{
326:           const hidden=scope.hidden,loader=root.CareerModeSparkClosedShowdownCareerLoader;
327:           // U1 (2.4.0 hunt): Rivalry Statistics right after a close. The Showdown that just finished (rivalry.expect, when it
328:           // counts for this career) can still be missing from the career index, or read as unavailable, for a moment. Such an
329:           // answer is never kept: the loader forgets it, it is asked once more after a short wait, and the next visit asks
330:           // again. In the normal case the newest finished entry is that Showdown and nothing more is read.
331:           const expect=typeof rivalry?.expect==="string"&&!scope.testOnly&&!hidden.includes(rivalry.expect)?rivalry.expect:null;
332:           for(let attempt=0;;attempt+=1){
333:             const result=await loader.loadClosedShowdownCareer({firestore:services.firestore,firebaseSdk:{...services.firestoreSdk,getDoc:sdk.getDoc,setDoc:sdk.setDoc},user,current:active.careerInput,...(typeof onProgress==="function"?{onProgress}:{}),...(scope.testOnly?{testRunsOnly:true}:hidden.length?{hiddenRivalryIds:hidden}:{})},()=>canPublish()&&context()===key);
334:             model=result.model??UNAVAILABLE;
335:             if(!rivalry)break;
336:             // Career order is oldest first. Rebuild the latest verified completed entry (r87 Fable job 7 F7-06: a newer live or
337:             // completion-pending Showdown is not finished yet, so it never hides the newest finished one behind "empty"),
338:             // never mix whole-career manager counters into one rivalry's figures.
339:             const input=result.careerInput,entry=input?.showdowns?.filter(item=>!["abandoned","active","completion-pending"].includes(item.classification)).at(-1);
340:             rivalryModel=input?.indexStatus==="ready"?(entry?.classification==="completed"?root.CareerModeSharedCareerAnalytics.buildCareerModel({indexStatus:"ready",showdowns:[entry]}):entry?.classification==="unavailable"?UNAVAILABLE:{status:"empty"}):UNAVAILABLE;
341:             const unavailable=rivalryModel===UNAVAILABLE,notIndexed=Boolean(expect)&&entry?.rivalryId!==expect;
342:             if(!unavailable&&!notIndexed)break;
343:             for(const id of new Set([expect,entry?.rivalryId]))if(id)loader.forgetUnavailableShowdown?.(id);
344:             if(attempt||!expect||!canPublish()||context()!==key)break;
345:             await new Promise(resolve=>root.setTimeout(resolve,RIVALRY_RETRY_MS));
346:           }
347:         }
348:       }
349:     }
350:     if(canPublish()&&context()===key&&sequence===careerLoadSequence){careerCache={key,model};if(typeof root.CustomEvent==="function")root.dispatchEvent?.(new root.CustomEvent("career-mode-online-career-model-change"));}
351:     return rivalry?rivalryModel??UNAVAILABLE:model;
352:   }
```

## FILE: js/careerScreensV10.js (2212 lines in total)
### lines 55-115
```javascript
55:   function v10CareerStatistics(model,status){
56:     const managers={},showdowns={};
57:     for(const manager of MANAGERS){
58:       // JOB-1028 (H1019-5): an abandoned-only career has no best season or averages yet; show 0 like the old Statistics screen.
59:       const csRecord=model.managers[manager]&&{...model.managers[manager]};
60:       if(csRecord)for(const key of ["bestSeasonScore","averageLeaguePoints","averageLeagueGoals"])if(csRecord[key]===null)csRecord[key]=0;
61:       managers[manager]=v10Pick(csRecord,CS_FIELDS);
62:       showdowns[manager]=v10Pick(model.managers[manager].showdowns,SHOWDOWN_FIELDS);
63:       if(!managers[manager]||!showdowns[manager])return null;
64:     }
65:     const ranks=v10Ranks(model.trophyRoom.standings);
66:     if(ranks.some(row=>row.rank===null))return null;
67:     const frame={status,managerOrder:MANAGERS.slice(),managers,showdowns,expectedCareerTableRows:ranks};
68:     if(status==="partial")frame.coverage={readable:model.coverage.readable,indexed:model.coverage.indexed};
69:     v10GoldenShowdowns(model,frame);v10SpecialPlayers(model,frame);
70:     return frame;
71:   }
72:   function v10TrophyRoom(model,status){
73:     const managers={},showdowns={},room=model.trophyRoom;
74:     for(const manager of MANAGERS){
75:       const cabinet=v10Pick(room.cabinet[manager],CABINET_FIELDS),career=v10Pick(model.managers[manager],["careerPoints","seasonWins"]),wins=model.managers[manager].showdowns&&model.managers[manager].showdowns.wins;
76:       if(!cabinet||!career||!v10Finite(wins))return null;
77:       managers[manager]={displayName:NAMES[manager],...cabinet,...career};
78:       showdowns[manager]={wins};
79:     }
80:     const ranks=v10Ranks(room.standings);
81:     if(ranks.some(row=>row.rank===null))return null;
82:     const standings=ranks.map(({manager,rank})=>({manager,careerPoints:managers[manager].careerPoints,seasonWins:managers[manager].seasonWins,rank:"#"+rank}));
83:     // r87 career fixes (B5): a record nobody holds (the model's null best, for example no perfect season yet) shows a dash
84:     // with no holder, never "0 Shared".
85:     // Every record counts up (season score, league points, league goals, biggest win, perfect seasons), so a best of 0 is
86:     // held by nobody either.
87:     // r90 W9 (LOOK hunt L26): a record nobody holds yet is left out instead of showing a dash; with none held the ribbon is
88:     // not drawn at all (Team V's renderer draws nothing for an empty list).
89:     const records=room.records.filter(row=>v10Finite(row.value)&&row.value>0).map(row=>({label:String(row.label).toUpperCase(),manager:row.manager,value:row.value}));
90:     const frame={status,activeCategory:"ALL",managerOrder:MANAGERS.slice(),managers,standings,records,showdowns};
91:     if(status==="partial")frame.coverage={readable:model.coverage.readable,indexed:model.coverage.indexed};
92:     v10GoldenShowdowns(model,frame,true);v10SpecialPlayers(model,frame);
93:     return frame;
94:   }
95:   // Pure: model + screen -> the frame Team V's renderer reads. loading and unavailable carry no numbers.
96:   function toV10Frame(model,screen){
97:     if(!Object.prototype.hasOwnProperty.call(SCREEN_IDS,screen))throw new TypeError("CAREER_SCREEN_V10_UNKNOWN");
98:     let view=v10Seam().careerScreenView(screen,model);
99:     const bare=status=>{const frame={status,managerOrder:MANAGERS.slice()};if(screen==="trophyRoom")frame.activeCategory="ALL";return frame;};
100:     let frame=null;
101:     // r87 career fixes (B4): a career whose only Showdowns ended early has no finished Showdown, so nothing counts: it is the
102:     // same empty state as a new career, not both managers crowned #1 on 0-0. History still lists those Showdowns.
103:     // H2 (career truth hunt): a partial career with no finished Showdown is not "#1 at 0-0" either. The Showdown that could not
104:     // be read may be a finished one, so nothing can be counted or crowned: unavailable (reopening reads it again).
105:     if((view.status==="ready"||view.status==="partial")&&!view.interimLabel&&MANAGERS.every(manager=>model.managers?.[manager]?.showdowns?.completed===0))view={...view,status:view.status==="ready"?"empty":"unavailable"};
106:     if(view.status==="ready"||view.status==="partial"){
107:       frame=screen==="careerStatistics"?v10CareerStatistics(model,view.status):v10TrophyRoom(model,view.status);
108:       if(!frame)frame=bare("unavailable");
109:     }else if(view.status==="empty"&&screen==="trophyRoom"){
110:       frame=v10TrophyRoom(model,"empty")||bare("empty");
111:       frame.records=[];
112:     }else frame=bare(view.status);
113:     if(view.interimLabel&&frame.status!=="unavailable")frame.previewLabel=view.interimLabel;
114:     return v10Freeze(frame);
115:   }
```
### lines 2166-2191
```javascript
2166:   // Reads the closed-Showdown career through the same lazy loader History uses (exact gets only, no writes).
2167:   async function v10LoadOnline(screen=Object.keys(SCREEN_IDS).find(id=>v10Screens().isMounted(id))){
2168:     // r82 (Codex JOB-B B3): a warm visit draws its cached career at once; when the fresh read returns the same career, that
2169:     // frame stays (no second boot). Only a changed career is drawn again.
2170:     // An "unavailable" career is drawn as loading while the read runs, so it is always drawn again when the read ends.
2171:     const token=++onlineToken,lifetime=onlineLifetimes[screen],before=v10ModelText(v10OnlineModel());onlineLoading=true;v10Redraw();
2172:     // r87 H4 (Fable job 7 F7-04): History's inactivity deadline. A read with no progress for LOAD_TIMEOUT_MS ends here as
2173:     // UNAVAILABLE (with its plain toast), which TRY AGAIN and the connection coming back retry; every Showdown read re-arms it,
2174:     // so a long cold career keeps loading. The stalled read can no longer publish.
2175:     let timer=null,stalled=false,expire;
2176:     const deadline=new Promise(resolve=>{expire=resolve;});
2177:     const arm=()=>{if(typeof root.setTimeout!=="function")return;root.clearTimeout?.(timer);timer=root.setTimeout(()=>{stalled=true;expire(false);},LOAD_TIMEOUT_MS);};
2178:     const live=()=>!stalled&&token===onlineToken&&onlineLifetimes[screen]===lifetime&&root.document?.getElementById?.(screen)?.classList?.contains("hidden")!==true;
2179:     try{
2180:       arm();
2181:       await root.loadRuntimeScript("rivalry-legacy-v10","js/rivalryLegacyV10.js",()=>Boolean(root.CareerModeRivalryLegacyV10));
2182:       // F7-10: a pair change during the B2 retry leaves the read unpublished (no career kept for the new key). It is read again,
2183:       // twice at most; finished Showdowns stay in the loader's page cache, so only what changed is read.
2184:       for(let attempt=0;attempt<3&&live();attempt++){
2185:         arm();
2186:         const done=await Promise.race([root.CareerModeRivalryLegacyV10.loadCareerModel(live,false,()=>{if(live())arm();}).then(()=>true),deadline]);
2187:         if(!done||v10OnlineModel()!=null)break;
2188:       }
2189:       if(stalled&&token===onlineToken){const error=new Error("The connection was too slow. It tries again by itself when you are back online.");error.code="CAREER_SCREENS_LOAD_TIMEOUT";v10Fail(error);}
2190:     }finally{root.clearTimeout?.(timer);if(token===onlineToken){onlineLoading=false;const after=v10OnlineModel();if(before===null||after?.status==="unavailable"||before!==v10ModelText(after))v10Redraw();}}
2191:   }
```

(End of packet G15. Answer with the report only.)

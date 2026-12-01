# Fable 5.2 bounded hunt G6: Prime Pack: server timers, 2 tokens, 4/3/2/1 once, stage reveals, two tabs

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
Prime Pack each season: a masked player; both managers race to name him. Stage 1 shows the position and one stat, each later stage adds ONE stat and is worth one point less (4/3/2/1); stage 5 is the full reveal and takes no guess. Stage times 25/20/20/20 s, measured on the SERVER clock from the later manager's arrival + 3 s. Each manager has 2 tokens (guesses). At most ONE manager scores, and never both; nobody may score.
- One shared record `primePackRounds/season_N` (`igsRecord`, `igsArrive`, `igsLeave`, `igsApplyGuess`); points come from `namedBy` + the server `updatedAt` (`igsPointsFor`, `ssjrPackPoints`).
- **W12 (#1583):** one tap spends exactly one guess even when the answer is lost (`igsWithGuessLock`, the "landed" shortcut); #1626 retries when the connection is back. r101 (#1692 H4-02): a late wrong answer still posts "Not him." and skips only the old record.
- W8 (#1588): the round listener (`igsWatch`) is bridged with server reads every 2.5 s while it serves cached copies.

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
- Then one block per finding: ID (G6-01, G6-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Points once and right.** Can both managers score, the wrong manager score, the right guess score the wrong stage, or a guess at stage 5 count? Cover both right at the same instant, a guess sent as a stage ends, a phone clock minutes off, and the client's `igBeatAt` / `igPoints` against the Rules' `ssjrPackStagePoints` / `ssjrPackPoints`.
2. **Tokens.** Can a manager spend a third guess, lose a guess he never sent, or be blocked from a guess he still has (a double tap, a lost answer, the #1626 retry, a reload mid-guess)?
3. **Never stuck.** Can the screen freeze on a stage (no timer, no reveal), wait for good on "waiting for Daniel/Nik" to arrive, or end on one phone only? Cover a manager who arrives late, leaves and comes back (`igsLeave`, `igsArrive`), reloads mid-round, or whose listener goes silent (`igsWatch` bridge).
4. **Reveals in step.** Do both phones show the same stage at the same server moment, and never reveal a stat early (before its stage) or the name before the round ends (`igRevealed`, `igsStage`)?
5. **Result and handover.** After the round, does each phone show the same result (who scored, how many points, or nobody) and move on to the Transfer War exactly once, with the points that Season Results later adds (Season Results reads them through `igsPointsFor`; that module is outside this packet)?

## Known (do not report)
- FR5-03 / PP-01: two live Prime Pack screens of the SAME manager whose guess transactions overlap can skip or forgive one WRONG guess chip (P3; Rules cap chips at 2; points stay server-bound).
- FR5-04: a wrong-guess answer that resolves after the rival's winning snapshot can show a stray toast over the result (P3); H4-02 (no "Not him." on a late answer) FIXED #1692.
- FR5-x stage edges: client and Rules use the same edges (start = later arrival + 3 s; stage starts 0/27.5/49/70.5 s; Rules cuts 30.5/52/73.5 s); NOT A BUG.
- Points use the server clock only; stage times are fixed in the Rules fragment.
- Look, the card picture and stat wording are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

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

## FILE: js/iconGuessStep.js (433 lines in total)
### lines 65-195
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
99:   // Leaving (BACK, or the phone hidden) before the other manager has arrived withdraws this arrival (Fable F12-02), so the
100:   // round can never start while this manager is away; coming back arrives again. Once both have arrived it stays.
101:   async function igsLeave(io,ctx){
102:     const ref=igsRef(io,ctx.season),me=ctx.managerRole;
103:     return io.sdk.runTransaction(io.firestore,async tx=>{
104:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
105:       if(data&&data.arrived&&data.arrived[me]!=null&&data.arrived[igsOther(me)]===null&&data.namedBy===null){tx.update(ref,{[`arrived.${me}`]:null,revision:data.revision+1,...igsStamp(io)});return "left";}
106:       return "stays";
107:     });
108:   }
109:   // Arrive and leave run one after the other, in the order they were asked for (a quick hide and show never leaves a
110:   // withdrawn arrival behind).
111:   let igsPresenceChain=Promise.resolve();
112:   function igsPresence(task){const run=igsPresenceChain.then(task,task);igsPresenceChain=run.catch(()=>{});return run;}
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
133:   // This phone sends one guess at a time, in the order they were typed (a second tap waits for the first's answer).
134:   // r101 FR5-03 (Fable FR5): two tabs of the same manager on one phone each kept their own order, so their guess transactions
135:   // could overlap and the W12 landed check above could take the other tab's write for its own (one wrong guess forgiven). One
136:   // guess at a time per browser (Web Locks, shared by the tabs of this site, as Remote Joining's connect lock): the second tab's
137:   // transaction reads after the first tab's write. The wait for the other tab is bounded (10 s, then it sends as before);
138:   // without Web Locks or a timed abort nothing changes. No read, no new field: the Rules keep the round's 11 keys. (Two devices
139:   // of one manager stay PP-01, which needs per-guess evidence on the record.)
140:   const IGS_GUESS_LOCK="cms-prime-pack-guess",IGS_GUESS_LOCK_WAIT_MS=10000;
141:   function igsWithGuessLock(run){
142:     const locks=root.navigator&&root.navigator.locks;
143:     let signal=null;
144:     try{signal=locks&&typeof locks.request==="function"&&root.AbortSignal&&typeof root.AbortSignal.timeout==="function"?root.AbortSignal.timeout(IGS_GUESS_LOCK_WAIT_MS):null;}catch(_error){signal=null;}
145:     if(!signal)return run();
146:     let ran=false;
147:     return Promise.resolve().then(()=>locks.request(IGS_GUESS_LOCK,{signal},()=>{ran=true;return run();})).catch(error=>{if(ran)throw error;return run();});
148:   }
149:   let igsGuessChain=Promise.resolve();
150:   function igsGuessInTurn(io,ctx,correct){const run=igsGuessChain.then(()=>igsWithGuessLock(()=>igsApplyGuess(io,ctx,correct)));igsGuessChain=run.catch(()=>{});return run;}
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
182: 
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
### lines 279-425
```javascript
279:   async function igsRunNow(ctx,io){
280:     if(!igsApplies(ctx))return true;
281:     if(!await igsEnsure()||igsEnded())return false;
282:     // This phone already saw this season's result and pressed Continue: straight on to the Transfer Challenge.
283:     if(igsList(DONE_KEY).includes(igsKey(ctx)))return true;
284:     const index=root.CareerModeIconNames.defaultIndex(),pick=igsRound(ctx),guess=igsGuess();
285:     if(!index||!pick)return false;
286:     for(;;){
287:       if(igsEnded())return false;
288:       const netSeq=igsNetSeq;
289:       const result=await igsPlay(ctx,io,{index,pick,guess});
290:       if(result==="ended"||igsEnded())return false;
291:       if(result==="continue"){igsMark(DONE_KEY,igsKey(ctx));return true;}
292:       if(result==="back"){wentHome=true;return false;}
293:       // Phoenix B2: the connection went and came back while this try was failing: one more try at once (no card); otherwise the
294:       // card answers TRY AGAIN by itself when the connection comes back. A quota pause is not a network cut: it waits for a tap.
295:       const quota=Boolean(root.CareerModeFirestoreBudget?.quotaMessage?.(result));
296:       const returned=!quota&&netSeq!==igsNetSeq&&root.navigator?.onLine!==false;
297:       if(returned&&igsDoc()?.visibilityState!=="hidden")continue;
298:       const choice=await igsAsk({heading:"Prime Pack could not load",lines:[root.CareerModeFirestoreBudget?.quotaMessage?.(result)||"Check the connection and try again."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}],onlineChoice:quota?null:"retry",returned});
299:       if(igsEnded())return false;
300:       if(choice==="back"){wentHome=true;return false;}
301:     }
302:   }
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
397:             // r101 H4-02: a newer record already on screen (the rival's wrong guess, delivered first) still gets this guess's
398:             // "Not him.": only the older record is skipped, never the answer.
399:             if(finished||resultShown)return;
400:             const revision=Number(next.revision);
401:             if(Number.isFinite(revision)){if(revision<seenRevision)return igsPost(frame,"cms-ig-feedback",{kind:"wrong"});seenRevision=revision;}
402:             record=next.record;igsPost(frame,"cms-ig-feedback",{kind:"wrong"});render();
403:           },error=>{root.CareerModeFirestoreBudget?.noteError?.(error);igsPost(frame,"cms-ig-feedback",{kind:/permission/.test(String(error&&error.code))?"late":"error"});});
404:         }else if(m.type==="cms-ig-continue"){
405:           if(resultShown)end("continue");
406:         }else if(m.type==="cms-ig-error"){
407:           // A page fault never decides the round: it is reported and the round carries on with the server's record.
408:           root.CareerModeFirestoreBudget?.noteError?.({code:"PRIME_PACK_PAGE",message:String(m.message||"")});
409:         }
410:       };
411:       back.addEventListener("click",()=>{if(finished)return;leave();end("back");});
412:       igsDoc().addEventListener?.("visibilitychange",onVisibility);
413:       root.addEventListener("message",onMessage);
414:       timer=root.setInterval(render,TICK_MS);
415:       root.setTimeout(()=>{if(!ready&&!finished)fail({code:"PRIME_PACK_PAGE_TIMEOUT"});},READY_WAIT_MS);
416:       const join=()=>Promise.resolve().then(async()=>{
417:         rejoinedAt=Date.now();
418:         await igsPresence(()=>igsArrive(io,ctx));
419:         if(finished)return;
420:         const unsubscribe=await igsWatch(io,ctx,onData,fail);
421:         if(finished){try{unsubscribe();}catch(_error){}return;}
422:         stop=unsubscribe;
423:       }).catch(fail);
424:     });
425:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 258-332
```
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
```
### lines 434-439
```
434:       match /primePackRounds/{seasonId} {
435:         allow get: if ssjrEntitled(rivalryId);
436:         allow list, delete: if false;
437:         allow create: if ssjrPackCreateValid(rivalryId, seasonId);
438:         allow update: if ssjrPackUpdateValid(rivalryId, seasonId);
439:       }
```

(End of packet G6. Answer with the report only.)

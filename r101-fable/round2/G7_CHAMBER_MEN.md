# Fable 5.2 bounded hunt G7: Chamber Men: 7 kicks turn by turn, misses on the clock, LOCK IN once, reload mid-kick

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
Chamber Men, the first step of every season: a 7-kick shootout each, turn by turn on one shared record (`chamberMenRounds/season_N`, one pick letter per kick per manager, appended only by its owner). A kick not picked in time is a MISS ('-', 14.6 s after the rival's kick; the Rules allow until +16.6 s); a tab crash or a lost 3D context is a miss too, never a re-take (Nik's choice, W6). Each goal loads one bullet into the OPPONENT's RRR gun.
3.0 and its fix rounds rebuilt the send path (FR7, FX2, FY2, FZ1-FZ4):
- `cmsSend`: a plain update raced with a transaction after 4 s; one page-level locked letter per kick (`cmsLocked`, set when a send STARTS, ends when the kick moves on or the transaction is refused for permission (late), so the clock's '-' goes next).
- The clock after sleep: a page-level time check (`cmsTimeCheck`, `cmsCheckTime`, `cmsSlept`): a return from hidden re-measures the server clock (a token refresh, no Firestore read) before the clock latches.
- W8 (#1588): the round listener (`cmsWatch`) is bridged with server reads every 2.5 s while it serves cached copies; a copy with pending writes is not live; the screen never steps back.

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
- Then one block per finding: ID (G7-01, G7-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Turn order.** Can a manager kick twice in a row, kick out of turn, lose a kick he made, or have a kick recorded he never made? Can both phones freeze ("kick 3 · waiting for Daniel" while Daniel waits for Nik)? Cover simultaneous taps, a double tap on LOCK IN, a retry after a network error, a reload or kill mid-kick, and the bridge read racing a listener delivery.
2. **Misses on the clock.** Is a kick not picked in time always a miss, judged the same on both phones from the shared record and the server clock? After the fix rounds, can the clock still send '-' early (sleep, a slow or failed `cmsCheckTime`, a screen opened after a check was let go) or never (stuck at 0:00)?
3. **LOCK IN once.** With `cmsLocked`, can the letter that lands differ from the one tapped, can a letter be locked for the wrong kick, season or Showdown, or can the lock stay after the kick moved on so the next kick sends the old letter?
4. **Goals = bullets.** Can the goals counted for a manager (`cmGoal`, `cmsGoal`, `cmsCylinders`) differ between the two phones, between a reload and before it, or from the shared record, so the RRR gun gets the wrong bullet count?
5. **Rules.** Do `ssjrChamberCreateValid` / `ssjrChamberUpdateValid` refuse any normal kick (the 7th kick, a '-' at the edge, the coordinator's first kick), or accept a second letter for one kick?

## Known (do not report)
- A crash or lost 3D context is a missed kick, by design (W6); no grace re-take.
- FR7-01..04, FX2-01..03, FY2-01..03, FZ1-01..04, FZ2-01..04, FZ3-01 FIXED (#1673, #1683, #1685).
- Listed P3, after 3.0 (do not report again): OR-1 (a failed '-' shows the side pressed), OR-2 (a failed LOCK IN keeps the side locked for the kick), OR-4 (refused for write authority: '-' retried every 1.5 s), OR-5 (a check let go after 15 s that then lands), FZ4-01 (a failed return check counts as checked), FZ4-02 (listener attaches only when the module loads).
- FR7-cc1: rivalryId is a fresh random capability per Showdown, so rounds never repeat across Showdowns (NOT A BUG).
- Look, camera, kits and animation are out of scope.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: js/chamberMen.js (115 lines in total)
### lines 1-115
```javascript
1: (function(root,factory){
2:   const api=factory(root);
3:   if(typeof module!=="undefined"&&module.exports)module.exports=api;
4:   else root.CareerModeChamberMen=api;
5: })(typeof globalThis!=="undefined"?globalThis:this,function(root){
6:   "use strict";
7: 
8:   // Chamber Men rules (r88; design https://claude.ai/artifact/KzN1uypy5EZhLx8C4AiQMK): every season, before Roster Russian Roulette, a 7-round penalty shootout turn by turn. Kick A: Daniel (playerOne, the starter) shoots and Nik keeps; kick B: the reverse, so the 14 kicks go Daniel, Nik, Daniel, ...; no one shoots and keeps at the same time.
9:   // The shooter picks a shot, the keeper a dive (Left, Middle, Right); a goal when they differ. Each manager always takes 7 shots (no early finish); his k-th shot fills chamber k of the RIVAL's cylinder (goal = live round, miss = empty), so the roulette, which spins once and fires only on a live round, takes a player with chance rival goals / 7. No Showdown points (the 15-a-season total is unchanged). Only the pick-a-corner idea comes from penaltymen.com (not open source); nothing is copied.
10:   // This file is the pure part (pick format, scoring, cylinders): no read, write or clock. The shared record (js/chamberMenStep.js) keeps each manager's picks as one string, one letter per kick (14 at most): his shot on kicks he takes, his dive on kicks he keeps; each L, M or R, or "-" when his own clock ran out (a "-" shot misses, a "-" dive stays in the middle).
11:   // A string only ever grows by one kick, never runs more than one kick ahead of the other, and is never changed (the Rules bind all three).
12:   const RIVALRY_ID=/^pair_([0-9a-f]{64})$/;
13:   const ROLES=Object.freeze(["playerOne","playerTwo"]),OTHER=Object.freeze({playerOne:"playerTwo",playerTwo:"playerOne"});
14:   const ROUNDS=7,KICKS_TOTAL=14,CHAMBERS=7,MAX_SEASONS=10;
15:   const SIDES=Object.freeze(["L","M","R"]),TIMEOUT="-";
16:   const KICKS=/^[LMR-]{0,14}$/;
17: 
18:   function cmMillis(at){
19:     if(Number.isFinite(at))return at;
20:     if(at&&typeof at.toMillis==="function"){const value=at.toMillis();return Number.isFinite(value)?value:null;}
21:     if(at instanceof Date){const value=at.getTime();return Number.isFinite(value)?value:null;}
22:     return null;
23:   }
24:   // Does this Showdown play Chamber Men? confirmedAt is the shared Setup's confirm time (millis, Timestamp or Date).
25:   function cmEligible(rivalryId,confirmedAt){
26:     const at=cmMillis(confirmedAt);
27:     return RIVALRY_ID.test(String(rivalryId||""))&&at!==null;
28:   }
29:   const cmSeason=season=>Number.isInteger(season)&&season>=1&&season<=MAX_SEASONS;
30:   const cmKicks=value=>typeof value==="string"&&KICKS.test(value);
31:   const cmSide=value=>SIDES.includes(value);
32: 
33:   // Kick n (1-14): its round (1-7), its half (A: Daniel shoots, B: Nik shoots), who shoots and who keeps, and which of the
34:   // shooter's 7 shots it is. null for anything else.
35:   function cmKick(n){
36:     if(!Number.isInteger(n)||n<1||n>KICKS_TOTAL)return null;
37:     const shooter=n%2===1?"playerOne":"playerTwo";
38:     return Object.freeze({kick:n,round:Math.ceil(n/2),half:n%2===1?"A":"B",shooter,keeper:OTHER[shooter],shot:Math.ceil(n/2)});
39:   }
40:   // What this manager does on kick n: "shot" or "dive" (null for a bad kick or role).
41:   function cmRole(n,role){const k=cmKick(n);return k&&ROLES.includes(role)?(k.shooter===role?"shot":"dive"):null;}
42:   // One kick's letter for a manager. side is L, M or R; null (or anything else) means his clock ran out.
43:   function cmPick(side){return cmSide(side)?side:TIMEOUT;}
44:   // Where the keeper ends up: a "-" dive stays in the middle.
45:   function cmDive(dive){return cmSide(dive)?dive:"M";}
46:   // A kick scores when it was taken (not "-") and the keeper went the other way.
47:   function cmGoal(shot,dive){return cmSide(shot)&&shot!==cmDive(dive);}
48: 
49:   // The shared record as the two phones see it: {playerOne:"LRM-", playerTwo:"RLL"}. null for anything malformed.
50:   function cmRecord(value){
51:     if(!value||typeof value!=="object")return null;
52:     const kicks={};
53:     for(const role of ROLES){const k=value[role]===undefined||value[role]===null?"":value[role];if(!cmKicks(k))return null;kicks[role]=k;}
54:     // Nobody is ever more than one kick ahead (the Rules refuse it), so a record that is cannot be trusted.
55:     if(Math.abs(kicks.playerOne.length-kicks.playerTwo.length)>1)return null;
56:     return Object.freeze(kicks);
57:   }
58:   // How far the shootout is: kicks both managers have sent (done, 0-14), whether all 14 are in, and each one's letters.
59:   function cmProgress(record){
60:     const r=cmRecord(record);if(!r)return null;
61:     const done=Math.min(r.playerOne.length,r.playerTwo.length);
62:     return Object.freeze({done,complete:done===KICKS_TOTAL,sent:Object.freeze({playerOne:r.playerOne.length,playerTwo:r.playerTwo.length})});
63:   }
64:   // The kick this manager picks for next (1-14), or null when he has sent all 14 or is waiting for the rival's letter for
65:   // the kick on now (he may be at most one kick ahead: he sends kick n+1 only once the rival has sent kick n).
66:   function cmNextKick(record,role){
67:     const r=cmRecord(record);if(!r||!ROLES.includes(role))return null;
68:     const mine=r[role].length,theirs=r[OTHER[role]].length;
69:     if(mine>=KICKS_TOTAL||mine>theirs)return null;
70:     return mine+1;
71:   }
72:   // The record after this manager sends his letter for his next kick, or null when he may not (wrong role, waiting, bad pick).
73:   function cmSend(record,role,letter){
74:     const r=cmRecord(record);
75:     if(!r||typeof letter!=="string"||!/^[LMR-]$/.test(letter)||cmNextKick(r,role)===null)return null;
76:     return cmRecord({...r,[role]:r[role]+letter});
77:   }
78:   // Every kick both managers have sent, in order: who shot where, where the keeper went, and whether it went in. A kick only
79:   // one manager has sent is never shown (his pick stays hidden until the rival's is in).
80:   function cmKicksOf(record){
81:     const r=cmRecord(record);if(!r)return null;
82:     const done=Math.min(r.playerOne.length,r.playerTwo.length),list=[];
83:     for(let i=0;i<done;i+=1){
84:       const k=cmKick(i+1),shot=r[k.shooter][i],dive=r[k.keeper][i];
85:       list.push(Object.freeze({...k,shotSide:shot,dive,goal:cmGoal(shot,dive)}));
86:     }
87:     return Object.freeze(list);
88:   }
89:   // Goals so far for each manager.
90:   function cmScore(record){
91:     const kicks=cmKicksOf(record);if(!kicks)return null;
92:     const score={playerOne:0,playerTwo:0};
93:     for(const kick of kicks)if(kick.goal)score[kick.shooter]+=1;
94:     return Object.freeze(score);
95:   }
96:   // The two roulette cylinders once all 14 kicks are in: cylinders[role] is that manager's OWN cylinder, chamber k loaded
97:   // when the rival's k-th shot went in. null while the shootout is still running (the roulette never spins on a part).
98:   function cmCylinders(record){
99:     const kicks=cmKicksOf(record);
100:     if(!kicks||kicks.length!==KICKS_TOTAL)return null;
101:     const out={};
102:     for(const role of ROLES)out[role]=Object.freeze(kicks.filter(kick=>kick.shooter===OTHER[role]).map(kick=>kick.goal));
103:     return Object.freeze(out);
104:   }
105:   const cmBullets=cylinder=>Array.isArray(cylinder)?cylinder.filter(Boolean).length:0;
106:   // A cylinder as the roulette takes it: exactly 7 booleans.
107:   function cmValidCylinder(value){return Array.isArray(value)&&value.length===CHAMBERS&&value.every(item=>typeof item==="boolean");}
108: 
109:   return Object.freeze({
110:     contractVersion:2,feature:"cms-chamber-men",roles:ROLES,rounds:ROUNDS,kicks:KICKS_TOTAL,chambers:CHAMBERS,sides:SIDES,timeout:TIMEOUT,maxSeasons:MAX_SEASONS,
111:     eligible:cmEligible,validSeason:cmSeason,validKicks:cmKicks,kick:cmKick,roleOn:cmRole,
112:     pick:cmPick,dive:cmDive,goal:cmGoal,record:cmRecord,progress:cmProgress,nextKick:cmNextKick,send:cmSend,
113:     kicksOf:cmKicksOf,score:cmScore,cylinders:cmCylinders,bullets:cmBullets,validCylinder:cmValidCylinder
114:   });
115: });
```

## FILE: js/chamberMenStep.js (732 lines in total)
### lines 62-86
```javascript
62:   function cmsKept(ctx){
63:     const key=cmsSeasonKey(ctx),engine=cmsEngine();
64:     if(memo.has(key))return memo.get(key);
65:     const found=cmsRead(KEPT_KEY).find(item=>Array.isArray(item)&&item[0]===key),record=found&&engine?engine.record(found[1]):null;
66:     return record&&engine.progress(record).complete?record:null;
67:   }
68:   async function cmsLoad(key,path,ready){if(ready())return true;if(typeof root.loadRuntimeScript!=="function")return false;await root.loadRuntimeScript(key,path,ready);return Boolean(ready());}
69:   function cmsWait(ms){return new Promise(resolve=>root.setTimeout(resolve,ms));}
70:   // The rules file and the screen's styles. false when they cannot load in time.
71:   async function cmsEnsure(){
72:     const loads=Promise.all([
73:       cmsLoad("chamber-men","js/chamberMen.js",()=>Boolean(root.CareerModeChamberMen)),
74:       typeof root.loadRuntimeStyle==="function"?Promise.resolve(root.loadRuntimeStyle("chamber-men-step","css/chamberMen.css")).then(()=>true,()=>true):true
75:     ]).then(list=>list.every(Boolean),()=>false);
76:     return Promise.race([loads,cmsWait(LOAD_WAIT_MS).then(()=>false)]);
77:   }
78:   // ctx = {rivalryId, managerRole, season, confirmedAtMs}. Does this Showdown play Chamber Men this season? Needs
79:   // js/chamberMen.js (a browser caller awaits ensure() first). 
80:   function cmsApplies(ctx){
81:     if(!ctx)return false;
82:     if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
83:     if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
84:     const engine=cmsEngine();
85:     return Boolean(engine&&engine.eligible(ctx.rivalryId,ctx.confirmedAtMs));
86:   }
```
### lines 111-222
```javascript
111:   // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
112:   // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
113:   // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
114:   // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
115:   // r100 FZ1: a plain update that does not answer may still be queued in the SDK when the transaction fails (offline); the
116:   // screen's locked letter (cmsPlay) keeps every later send of that kick on the same letter, so nothing can race it.
117:   async function cmsSend(io,ctx,letter,kick,confirmed){
118:     if(confirmed){
119:       let plain=null;
120:       const attempt=cmsSendPlain(io,ctx,letter,kick,confirmed);attempt.catch(()=>{});
121:       try{plain=await Promise.race([attempt,cmsWait(PLAIN_WAIT_MS).then(()=>null)]);}
122:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
123:       if(plain)return plain;
124:     }
125:     try{return await cmsSendOnce(io,ctx,letter,kick);}
126:     catch(error){
127:       if(!/permission/i.test(String(error&&error.code||"")))throw error;
128:       return cmsSendOnce(io,ctx,letter,kick);
129:     }
130:   }
131:   async function cmsSendOnce(io,ctx,letter,kick){
132:     const ref=cmsRef(io,ctx.season),me=ctx.managerRole,engine=cmsEngine();
133:     return io.sdk.runTransaction(io.firestore,async tx=>{
134:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
135:       if(!data){
136:         if(kick!==1)return {ok:false,reason:"NOT_THIS_KICK"};
137:         const next=engine.send({playerOne:"",playerTwo:""},me,letter);
138:         if(!next)return {ok:false,reason:"BAD_PICK"};
139:         tx.set(ref,{schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:io.rivalryId,seasonNumber:ctx.season,kicks:{playerOne:next.playerOne,playerTwo:next.playerTwo},revision:1,...cmsStamp(io)});
140:         return {ok:true,record:next};
141:       }
142:       const record=cmsRecord(data,ctx.season);
143:       if(!record)return {ok:false,reason:"BAD_RECORD"};
144:       if(!Number.isInteger(kick)||record[me].length!==kick-1)return {ok:false,reason:"NOT_THIS_KICK",record};
145:       // Codex C2: checked on every try of the transaction (a retry can run long after LOCK IN). Once the rival has locked in,
146:       // a letter that lands past his lock-in + LATE_MS is the timeout '-', as the Rules require.
147:       const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
148:       const next=engine.send(record,me,late?engine.timeout:letter);
149:       if(!next)return {ok:false,reason:"NOT_YOUR_KICK",record};
150:       tx.update(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
151:       return {ok:true,record:next};
152:     });
153:   }
154:   // The plain update for proposal A, or null when the confirmed copy does not allow it (not this kick on that copy, no
155:   // update in the SDK at hand): the transaction then decides on the record as it is now.
156:   async function cmsSendPlain(io,ctx,letter,kick,data){
157:     const me=ctx.managerRole,engine=cmsEngine(),record=cmsRecord(data,ctx.season);
158:     if(!record||!Number.isInteger(data.revision)||!Number.isInteger(kick)||record[me].length!==kick-1)return null;
159:     const api=await cmsSnapshotApi(io);
160:     if(!api||typeof api.updateDoc!=="function")return null;
161:     // Codex C2, as in the transaction: once the rival has locked in, a letter past his lock-in + LATE_MS is the timeout '-'.
162:     const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
163:     const next=engine.send(record,me,late?engine.timeout:letter);
164:     if(!next)return null;
165:     const ref=api===io.sdk?cmsRef(io,ctx.season):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
166:     await api.updateDoc(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
167:     return {ok:true,record:next};
168:   }
169:   // One plain read of the record (the roulette on a phone that did not keep the finished shootout).
170:   async function cmsReadRecord(io,season){
171:     const ref=cmsRef(io,season);
172:     const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
173:     return data?cmsRecord(data,season):cmsEngine().record({playerOne:"",playerTwo:""});
174:   }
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
210:   // The two cylinders for the roulette: {ok:true, chambers:{playerOne, playerTwo}, score} once all 14 kicks are in, from this
211:   // phone's kept copy or one read; {ok:false, reason} otherwise (the roulette then stays shut: it never spins on a part).
212:   async function cmsCylinders(ctx,io){
213:     const engine=cmsEngine();if(!engine)return {ok:false,reason:"NOT_LOADED"};
214:     let record=cmsKept(ctx);
215:     if(!record){
216:       try{record=await cmsReadRecord(io,ctx.season);}catch(error){return {ok:false,reason:"READ_FAILED",error};}
217:       if(!record)return {ok:false,reason:"BAD_RECORD"};
218:       if(!engine.progress(record).complete)return {ok:false,reason:"NOT_FINISHED"};
219:       cmsKeep(ctx,record);
220:     }
221:     return {ok:true,chambers:engine.cylinders(record),score:engine.score(record),record};
222:   }
```
### lines 301-310
```javascript
301:   function cmsGoal(){
302:     const svg=cmsSvg("svg",{class:"cmGoal",viewBox:"0 0 300 160",role:"img","aria-label":"The goal: left, middle and right"});
303:     svg.innerHTML=CM_GOAL_ART;
304:     const keeper=cmsSvg("g",{class:"cmKeeper","data-pose":"ready"});keeper.innerHTML=CM_KEEPER_ART;
305:     const ball=cmsSvg("g",{class:"cmBall"});ball.innerHTML=CM_BALL_ART;
306:     svg.append(keeper,ball);
307:     // r89: the box the 3D goal (js/chamberMenScene3d.js) shares with the SVG; scene stays null when the SVG plays alone.
308:     const box=cmsEl("div","cmGoalBox");box.append(svg);
309:     return {box,svg,keeper,ball,hit:svg.querySelector(".cmHit"),scene:null};
310:   }
```
### lines 417-724
```javascript
417:   // On true the screen stays (SPIN THE CYLINDER held down) until the caller has the roulette on screen and closes it, so the
418:   // dashboard never shows in between; the roulette's loading screen and stage stand above it.
419:   // Runs this season's Chamber Men for this manager. io = {firestore, sdk (doc, runTransaction, serverTimestamp, onSnapshot?),
420:   // rivalryId, sessionId, deviceId, now() (server time), resync?}. Resolves true when the roulette may run (all 14 kicks are in
421:   // and this manager pressed SPIN THE CYLINDER, or the game does not apply), false when he went back to Showdown Home or the
422:   // step could not run (the window stays shut and the dashboard says why; tapping again comes back here).
423:   function cmsRun(ctx,io){
424:     if(running)return running;
425:     wentHome=false;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();const gen=runGen;
426:     // BACK TO SHOWDOWN HOME opens Showdown Home, as the roulette's does (rrsRunBeforeTransfers). Closing the stage alone left the
427:     // screen underneath (Club Assignment in season 1, from Career Start) with HOME locked, so CONTINUE CAREER was out of reach.
428:     running=cmsRunNow(ctx,io).then(go=>{if(!go)cmsClose();return go;},error=>{cmsClose();throw error;}).then(go=>{if(gen!==endGen){wentHome=true;cmsClose();return false;}if(!go&&wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);return go;}).finally(()=>{running=null;});
429:     return running;
430:   }
431:   async function cmsRunNow(ctx,io){
432:     if(!cmsApplies(ctx))return true;
433:     if(!await cmsEnsure()||cmsEnded())return false;
434:     // This phone already saw this season's result and went on: straight to the roulette.
435:     if(cmsIsDone(ctx))return true;
436:     for(;;){
437:       if(cmsEnded())return false;
438:       const result=await cmsPlay(ctx,io);
439:       if(result==="ended"||cmsEnded())return false;
440:       if(result==="continue"){cmsMarkDone(ctx);return true;}
441:       if(result==="back"){wentHome=true;return false;}
442:       const go=await cmsAskRetry(result);
443:       if(cmsEnded())return false;
444:       if(!go){wentHome=true;return false;}
445:     }
446:   }
447:   // A fault: TRY AGAIN or Showdown Home, on the stage itself (no card over anything).
448:   function cmsAskRetry(error){
449:     if(cmsEnded())return Promise.resolve(false);
450:     return new Promise(resolve=>{
451:       askEnd=()=>{askEnd=null;cmsRemove();resolve(false);};
452:       const doc=cmsDoc();cmsRemove();cmsLoadingOff();
453:       const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Chamber Men could not load");
454:       const shell=cmsEl("div","cmShell"),actions=cmsEl("div","cmActions");
455:       const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);
456:       shell.append(cmsEl("div","cmHeader","Chamber Men"),cmsEl("h2","cmTitle","Chamber Men could not load"),cmsEl("p","cmStatus",quota||"Check the connection and try again. Every pick already sent is kept."));
457:       const retry=cmsEl("button","menuButton","TRY AGAIN");retry.type="button";retry.addEventListener("click",()=>{askEnd=null;retry.disabled=true;resolve(true);});
458:       const back=cmsEl("button","cmBack","BACK TO SHOWDOWN HOME");back.type="button";back.addEventListener("click",()=>{askEnd=null;back.disabled=true;resolve(false);});
459:       actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
460:     });
461:   }
462:   // r100 FZ1 (Fable FX2-03, FY2, FZ1): one locked letter per kick for this page ({rivalryId, showdown, season, role, kick,
463:   // letter}; showdown: the Showdown's confirmedAtMs, r100 FZ2-02). It is set when a send starts (LOCK IN, or the clock's '-'),
464:   // and every later send of that kick, LOCK IN or the clock, in this screen or one opened again after BACK or TRY AGAIN, sends
465:   // the same letter: a plain update still queued in the SDK can never be raced by another side. It ends when the server takes
466:   // the letter (r100 FZ2-02: any queued copy is then refused for the revision), when the kick moves on, or when the server
467:   // refuses the letter itself (a permission refusal of the transaction, made on the record as it is now: the late rule), so
468:   // the clock's '-' then goes; the queued copy is refused by the same rule. A failure that is no answer (offline) keeps it.
469:   // (A letter the phone itself sees as late goes as '-' in cmsSendPlain and cmsSendOnce, the lock's letter or not.)
470:   let cmsLocked=null;
471:   // r100 FZ1-02 / FZ2-01 / FZ2-03: the server time checks of returns to the page, while they are on their way (each let go
472:   // after CHECK_KEEP_MS, FZ2-04). Kept for the page, not one screen: a screen opened again (BACK, TRY AGAIN) follows every
473:   // one still on its way, as the screen that started it does. cmsSlept: the page was hidden since the last check started; a
474:   // return while no screen is up (the TRY AGAIN card, Showdown Home, the loading cover) starts no check, so the next screen
475:   // starts it. cmsOnReturn: the screen up now starts a check when the page is shown again. r100 FZ3-01: a return that no screen
476:   // checked marks cmsSlept itself (a screen opened and closed while the page was hidden had cleared it; a page born hidden had
477:   // no hide to mark).
478:   // r101 OR-5 (Opus review of #1685): a check let go after CHECK_KEEP_MS that then lands (a token refresh slower than 15 s) still
479:   // corrects the time; a screen opened after it was let go set its clock on the stale time and never heard of it. Such checks
480:   // are kept as late checks until one lands: a screen opened meanwhile follows them for a rebuild only (no hold), as the screen
481:   // that started them does (FX2-01). Any check landing ends the late ones (the time has been corrected).
482:   const cmsTimeChecks=new Set(),cmsLateChecks=new Set();
483:   let cmsSlept=false,cmsOnReturn=null;
484:   function cmsCheckTime(io){
485:     cmsSlept=false;
486:     const check=Promise.resolve().then(()=>io.resync?.()).catch(()=>{});
487:     cmsTimeChecks.add(check);check.then(()=>{cmsTimeChecks.delete(check);cmsLateChecks.clear();});
488:     cmsWait(CHECK_KEEP_MS).then(()=>{if(cmsTimeChecks.delete(check))cmsLateChecks.add(check);});
489:     return check;
490:   }
491:   try{const doc=cmsDoc();doc&&doc.addEventListener?.("visibilitychange",()=>{if(doc.visibilityState==="hidden"){cmsSlept=true;return;}if(cmsOnReturn)cmsOnReturn();else cmsSlept=true;});}catch(_error){}
492:   // One screen session: "continue", "back", or an error object.
493:   function cmsPlay(ctx,io){
494:     return new Promise(resolve=>{
495:       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
496:       cmsLoadingOn();
497:       const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
498:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
499:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
500:       // screen stops being shown.
501:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=-Infinity,refusedSends=0,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0,resyncing=false,resyncSeq=0;
502:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
503:       const locked=()=>cmsLocked&&cmsLocked.rivalryId===ctx.rivalryId&&cmsLocked.showdown===ctx.confirmedAtMs&&cmsLocked.season===ctx.season&&cmsLocked.role===me?cmsLocked:null;
504:       // r100 FR7-04: the retry hold-off and the notice run on the page's steady clock, never the phone's wall clock (a clock
505:       // set back would hold LOCK IN and the timeout for as long as it went back).
506:       const steady=()=>{const v=Number(root.performance&&typeof root.performance.now==="function"?root.performance.now():Number.NaN);return Number.isFinite(v)?v:Date.now();};
507:       // r100 FR7-02: never step back to a record shorter than the one this phone holds (a late delivery or a late send answer).
508:       const behind=next=>Boolean(record&&next&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length));
509:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);if(cmsOnReturn===onReturn)cmsOnReturn=null;try{stop&&stop();}catch(_error){}resolve(value);};
510:       const endNow=()=>end("ended");playEnd=endNow;
511:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
512:       // ---- drawing ----
513:       // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
514:       const drawBoard=upTo=>{
515:         const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
516:         for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
517:         for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
518:         for(const role of ROLES){
519:           ui.sides[role].goals.textContent=String(score[role]);
520:           // A manager's own cylinder is loaded by the rival's goals.
521:           const live=score[cmsOther(role)];
522:           ui.sides[role].label.textContent=cmsCylText(role,live);
523:         }
524:         return score;
525:       };
526:       const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
527:       const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
528:       const kickWords=kick=>{
529:         const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
530:         const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
531:         const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
532:         return {line:`${where} · ${keeperWords}`,result};
533:       };
534:       const showKick=(kick,animate)=>{
535:         const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
536:         const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
537:         // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
538:         const strike=()=>{
539:           if(finished)return;
540:           g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
541:           g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
542:           g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
543:           g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
544:           // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
545:           // shows the kick's end pose, as the words already say.
546:           const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
547:           g.scene?.kick({...k3,animate:animate&&sceneAtStart});
548:         };
549:         const sceneAtStart=Boolean(g.scene);
550:         cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
551:         if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
552:         const words=kickWords(kick);
553:         // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
554:         const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
555:         ui.round.textContent=counter(kick.kick);
556:         const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
557:         const tell=()=>{
558:           if(finished||token!==kickToken)return;
559:           setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
560:           ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
561:         };
562:         if(wait){
563:           setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
564:           ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
565:           root.setTimeout(tell,wait);
566:         }else tell();
567:         // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
568:         showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
569:       };
570:       // Shows the newly finished kicks one after the other, then carries on.
571:       const revealFrom=(from,kicks)=>{
572:         // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
573:         clock=null;ui.clock.textContent="";
574:         if(from>=kicks.length){revealing=null;render();return;}
575:         drawBoard(from+1);showKick(kicks[from],true);
576:         revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
577:       };
578:       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
579:       const setChoices=(enabled,picked)=>{
580:         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
581:           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled||Boolean(locked());
582:         }
583:         ui.lock.disabled=!enabled||!(sel||locked());
584:       };
585:       const showResult=()=>{
586:         if(resultShown)return;resultShown=true;
587:         const score=drawBoard(KICKS),chambers=engine.cylinders(record);
588:         cmsKeep(ctx,record);
589:         ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
590:         setTurn("done","FULL TIME","7 shots each","");
591:         // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
592:         const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
593:         ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
594:         ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
595:         ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
596:       };
597:       // ---- the state machine ----
598:       const render=()=>{
599:         if(finished||!record||revealing)return;
600:         const progress=engine.progress(record),kicks=engine.kicksOf(record);
601:         if(shown<progress.done){
602:           // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
603:           if(first){shown=progress.done;}
604:           else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
605:         }
606:         first=false;
607:         drawBoard(shown);
608:         if(progress.complete){showResult();return;}
609:         const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
610:         const mineSent=progress.sent[me],theirsSent=progress.sent[other];
611:         ui.round.textContent=counter(n);
612:         if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
613:         setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
614:         showRow(part);
615:         if(mineSent>=n){
616:           // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
617:           clock=null;ui.clock.textContent="";
618:           const letter=record[me][n-1];
619:           setChoices(false,letter);
620:           ui.status.className="cmStatus";
621:           ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
622:           return;
623:         }
624:         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
625:         // been shown on this phone); a screen opened mid-kick starts its clock now.
626:         const lock=locked();if(lock&&lock.kick!==n)cmsLocked=null;
627:         if(selKick!==n){selKick=n;sel=null;clock=null;}
628:         if(lock&&lock.kick===n&&!sel&&lock.letter!==engine.timeout)sel=lock.letter;
629:         // r101 OR-1: the clock locked the kick on '-' (send() clears the chosen side): no side shows pressed; the words say time is up.
630:         const timeUp=Boolean(lock&&lock.kick===n&&lock.letter===engine.timeout);
631:         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
632:         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
633:         // still gets its time, never more than KICK_MS on top of the shared deadline.
634:         // r100 FR7-03: no clock is set while the server time is being checked again after the page was hidden (a phone that slept
635:         // holds a stale time until then); the clock is set from the corrected time once it lands.
636:         if(!clock&&theirsSent>=n&&!resyncing){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
637:         setChoices(!sending,sel);
638:         ui.status.className="cmStatus";
639:         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
640:         // F17-03: no clock until the rival locks in, and it says so.
641:         const theirPart=shooting?"dive":"shot";
642:         ui.status.textContent=notice&&steady()<notice.until?notice.text:timeUp?"Time is up.":theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
643:         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
644:         if(clock){
645:           const left=Math.max(0,clock.deadline-now());
646:           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
647:           if(left<=0&&!resyncing)send(true);
648:         }else ui.clock.textContent="";
649:       };
650:       const send=timedOut=>{
651:         if(sending||finished||timedOut&&steady()-lastSendFail<Math.min(SEND_BACKOFF_MAX_MS,SEND_RETRY_MS*2**Math.max(0,refusedSends-1)))return;
652:         const kick=engine.progress(record).done+1;
653:         if(engine.nextKick(record,me)!==kick)return;
654:         // r100 FZ1: the kick's locked letter, if any, is the one sent (LOCK IN or the clock); otherwise this send locks it.
655:         const lock=locked(),keep=lock&&lock.kick===kick?lock.letter:null;
656:         if(!timedOut&&!sel&&!keep)return;
657:         const letter=keep||engine.pick(timedOut?null:sel),mine=keep?lock:{rivalryId:ctx.rivalryId,showdown:ctx.confirmedAtMs,season:ctx.season,role:me,kick,letter};
658:         cmsLocked=mine;sel=letter===engine.timeout?null:letter;
659:         sending=true;setChoices(false,sel);
660:         cmsSend(io,ctx,letter,kick,stop?.live?.()===false?null:confirmed).then(result=>{
661:           sending=false;refusedSends=0;
662:           // r100 FZ2-02: the letter is on the record: the lock has done its work.
663:           if(result&&result.ok&&cmsLocked===mine)cmsLocked=null;
664:           if(result&&result.ok){notice=null;if(!behind(result.record))record=result.record;render();return;}
665:           if(result&&result.record&&!behind(result.record)){record=result.record;}
666:           render();
667:         },error=>{
668:           sending=false;lastSendFail=steady();root.CareerModeFirestoreBudget?.noteError?.(error);
669:           // r100 FZ1: the server refused the letter itself (the transaction's permission refusal, on the record as it is now): the
670:           // lock ends and the clock's '-' goes next. Any other failure keeps it.
671:           if(/permission/i.test(String(error&&error.code||""))){if(cmsLocked===mine)cmsLocked=null;refusedSends+=1;}
672:           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
673:           // r101 OR-1: a '-' is sent again by the clock, so its notice never asks for LOCK IN.
674:           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:letter===engine.timeout?"Time is up. Trying again.":"The pick did not go through. Tap LOCK IN again.",until:steady()+NOTICE_MS};
675:           render();
676:         });
677:       };
678:       // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
679:       // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
680:       // stays the shared one.
681:       let stageShown=false;
682:       const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
683:       const onData=data=>{
684:         if(finished)return;
685:         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
686:         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
687:         // Never step back: a late delivery older than what this phone already wrote is ignored.
688:         if(behind(next))return;
689:         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
690:         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
691:         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
692:         render();
693:       };
694:       // r100 FR7-03: while the server time is checked again, no clock is set and the timeout waits; once it lands, the kick on
695:       // now gets its clock again from the corrected time (capped by the rival's lock-in, as on reopening the screen).
696:       // r100 FX2-01: a check that lands after the 3 s cap sets the clock again from the corrected time (the one set at the cap was
697:       // built on the stale time), so the corrected time never sends an instant '-'. A newer return to the page takes over.
698:       // r100 FY2-01: any check that lands drops the clock (an older return's check can correct the time after a newer return's
699:       // cap set the clock on the stale one); only the newest return ends the hold, so while it still checks no clock is set.
700:       const follow=check=>{const seq=++resyncSeq;resyncing=true;let checked=false;check.then(()=>{checked=true;});
701:         const rebuild=()=>{if(seq===resyncSeq)resyncing=false;if(finished)return;clock=null;render();};
702:         Promise.race([check,cmsWait(RESYNC_WAIT_MS)]).then(()=>{const late=!checked;rebuild();if(late)check.then(rebuild);});};
703:       const onReturn=()=>{if(!finished)follow(cmsCheckTime(io));};
704:       cmsOnReturn=onReturn;
705:       // r100 FZ1-02 / FZ2-01 / FZ2-03: opened after a return that no screen checked, or while returns' checks are on their way:
706:       // the same hold for each (oldest first, so the newest ends it), then the clock from the corrected time.
707:       if(cmsSlept)cmsCheckTime(io);
708:       for(const check of cmsTimeChecks)follow(check);
709:       // r101 OR-5: a check let go before this screen opened may still land: the clock is then set again from the corrected time.
710:       for(const check of cmsLateChecks)check.then(()=>{if(finished)return;clock=null;render();});
711:       // ---- input ----
712:       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
713:       ui.lock.addEventListener("click",()=>send(false));
714:       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
715:       ui.back.addEventListener("click",()=>end("back"));
716:       const timer=root.setInterval(render,TICK_MS);
717:       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
718:       Promise.resolve().then(async()=>{
719:         const unsubscribe=await cmsWatch(io,ctx,onData,fail);
720:         if(finished){try{unsubscribe();}catch(_error){}return;}
721:         stop=unsubscribe;
722:       }).catch(fail);
723:     });
724:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 339-383
```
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
```
### lines 440-445
```
440:       match /chamberMenRounds/{seasonId} {
441:         allow get: if ssjrEntitled(rivalryId);
442:         allow list, delete: if false;
443:         allow create: if ssjrChamberCreateValid(rivalryId, seasonId);
444:         allow update: if ssjrChamberUpdateValid(rivalryId, seasonId);
445:       }
```

(End of packet G7. Answer with the report only.)

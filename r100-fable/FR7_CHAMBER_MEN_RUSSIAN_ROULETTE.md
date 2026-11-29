# Fable 5.2 red-team job FR7: Chamber Men and Roster Russian Roulette: turn by turn, bullets = goals, one pull a season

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit c62b429fe966f92d8e4d0b8b0964f84508b255c1 (gameplay/r100, the 3.0.0 release candidate; live is still 2.12.0 on main).
- Later commits on gameplay/r100 before release change tests and CI only.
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
The first two steps of every season, and their rules:
- **Chamber Men:** a 7-kick shootout each, turn by turn on one shared record (`rivalries/{rid}/chamberMenRounds/season_N`, one pick letter per kick per manager, appended only by its owner). A kick not picked in time is a MISS (14.6 s after the rival's kick); a tab crash or a lost 3D context is a miss too, never a re-take (Nik's choice, W6). Each goal loads one bullet into the OPPONENT's RRR gun.
- **Roster Russian Roulette (RRR):** each manager's "pre" squad (XI and subs 1-4) is his board; ONE trigger pull per season, and the cylinder lands uniformly at random on 7 holes, never back on the start hole. A shot player is out for that season's boards and can never be signed in the Transfer War. The roulette's last tap writes the manager's spin mark, which W2 uses on a fresh phone to skip Chamber Men, the pre-squad step and RRR (#1590).
- **3.0 changes:** W8 (#1588) bridges the Chamber Men and Prime Pack round listeners (`cmsWatch`, `igsWatch`) with server reads every 2.5 s while their stream serves only cached copies (a read in flight when the listener comes back is dropped; the screen never steps back). W5 (#1577) clears page memory between Showdowns.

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed (c62b429f).
- Then one block per finding: ID (FR7-01, FR7-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Turn order and kicks.** Can a manager kick twice in a row, kick out of turn, lose a kick he made, get a kick recorded that he never made, or see the shootout freeze on both phones ("kick 3 · waiting for Daniel" while Daniel waits for Nik)? Cover both phones tapping at the same instant, a double tap on LOCK IN, a retry after a network error, a reload or kill mid-kick, the W8 bridge read racing a listener delivery, and a phone clock minutes off.
2. **Misses and the deadline.** Is a kick not picked in time ALWAYS a miss, decided from the shared record and the server clock, the same on both phones? Can a crash or lost graphics context ever become a re-take, a goal, or a stall? Can the deadline be judged from one phone's local clock so the two phones disagree?
3. **Bullets = goals.** Can the opponent's gun get a different number of bullets than the goals scored (counted twice after a reload, missed after a fresh phone, taken from the wrong season)? Are the 7 holes, the cylinder and the result the same on both phones?
4. **One pull, uniform, never the start hole.** Can a manager pull twice in a season (reload, two tabs, retry, fresh phone), never get to pull, or have the pull's result change after a reload? Is the landing uniformly random over the 7 holes and never the start hole, from a seed both phones share? Can the spin mark be written before the pull's result is fixed (so a fresh phone skips a pull that never happened)?
5. **Who is shot, and what follows.** Can the shot player be the wrong one (namesakes, the Special Player, a player already gone), stay on a later board, or be signable in the Transfer War? Do the Rules refuse any normal kick, spin or roulette record, or accept a second one?

## Known (do not report)
- A crash or lost context in Chamber Men is a missed kick, by design (Nik's choice, W6); no grace re-take.
- Without WebGL the roulette shows its no-3D path; phones free painted canvases after upload, and a lost context there hands over to the result card instead of rebuilding (by design).
- Look, camera, kits and animation are out of scope.
- Old saves, older builds and mixed versions are out of scope (pre-launch).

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

## FILE: js/chamberMenStep.js (645 lines in total)
### lines 44-202
```javascript
44:   // A finished shootout (all 14 kicks) is kept here, so the roulette never reads it again on this phone.
45:   function cmsKeep(ctx,record){
46:     const key=cmsSeasonKey(ctx);memo.set(key,record);
47:     cmsWrite(KEPT_KEY,[...cmsRead(KEPT_KEY).filter(item=>!(Array.isArray(item)&&item[0]===key)),[key,{playerOne:record.playerOne,playerTwo:record.playerTwo}]]);
48:   }
49:   function cmsKept(ctx){
50:     const key=cmsSeasonKey(ctx),engine=cmsEngine();
51:     if(memo.has(key))return memo.get(key);
52:     const found=cmsRead(KEPT_KEY).find(item=>Array.isArray(item)&&item[0]===key),record=found&&engine?engine.record(found[1]):null;
53:     return record&&engine.progress(record).complete?record:null;
54:   }
55:   async function cmsLoad(key,path,ready){if(ready())return true;if(typeof root.loadRuntimeScript!=="function")return false;await root.loadRuntimeScript(key,path,ready);return Boolean(ready());}
56:   function cmsWait(ms){return new Promise(resolve=>root.setTimeout(resolve,ms));}
57:   // The rules file and the screen's styles. false when they cannot load in time.
58:   async function cmsEnsure(){
59:     const loads=Promise.all([
60:       cmsLoad("chamber-men","js/chamberMen.js",()=>Boolean(root.CareerModeChamberMen)),
61:       typeof root.loadRuntimeStyle==="function"?Promise.resolve(root.loadRuntimeStyle("chamber-men-step","css/chamberMen.css")).then(()=>true,()=>true):true
62:     ]).then(list=>list.every(Boolean),()=>false);
63:     return Promise.race([loads,cmsWait(LOAD_WAIT_MS).then(()=>false)]);
64:   }
65:   // ctx = {rivalryId, managerRole, season, confirmedAtMs}. Does this Showdown play Chamber Men this season? Needs
66:   // js/chamberMen.js (a browser caller awaits ensure() first). 
67:   function cmsApplies(ctx){
68:     if(!ctx)return false;
69:     if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
70:     if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
71:     const engine=cmsEngine();
72:     return Boolean(engine&&engine.eligible(ctx.rivalryId,ctx.confirmedAtMs));
73:   }
74: 
75:   // ---------- the record: Firestore <-> js/chamberMen.js ----------
76:   // Server time of a record's last write (Firestore Timestamp, {seconds,nanoseconds}, Date or millis), or null.
77:   function cmsMillis(value){if(!value)return null;if(typeof value==="number")return value;if(typeof value.toMillis==="function")return value.toMillis();if(value instanceof Date)return value.getTime();if(Number.isFinite(value.seconds))return value.seconds*1000+Math.floor((value.nanoseconds||0)/1e6);return null;}
78:   function cmsRecord(data,season){
79:     if(!data||data.schemaVersion!==SCHEMA||data.objectType!==OBJECT_TYPE||data.seasonNumber!==season||!data.kicks)return null;
80:     return cmsEngine().record({playerOne:data.kicks.playerOne,playerTwo:data.kicks.playerTwo});
81:   }
82:   function cmsNow(io){try{return io.now();}catch(_error){return Date.now();}}
83:   // Codex #1588: a bridge read must reach the server. Through the budget layer a read-only transaction may otherwise reuse a
84:   // copy for up to 60 s (or 15 s under the read brake), so the rival's move could wait that long after the bridge read.
85:   function cmsServerNext(io,season){try{root.CareerModeFirestoreBudget?.readServerNext?.(`rivalries/${io.rivalryId}/${COLLECTION}/${cmsSeasonId(season)}`);}catch(_error){}}
86:   function cmsRef(io,season){return io.sdk.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(season));}
87:   function cmsStamp(io){return {activeSessionId:io.sessionId,updatedByDeviceId:io.deviceId,updatedAt:io.sdk.serverTimestamp()};}
88:   // This manager's letter for kick n, on the latest record: created with the first letter of all, or his string grown by
89:   // one letter. {ok:true, record} once written; {ok:false, reason} when the record does not allow it (already sent, waiting
90:   // for the rival: the listener then shows the true state). kick: the kick this letter was picked for (Codex #1205): a send
91:   // that reaches the server after that kick is already in (a second tab, a transaction retry) is refused, never stored as
92:   // the next kick, so a shot never lands as a dive or the other way round.
93:   // Both managers locking in at the same moment write the same record at once. The Rules see the second write against the
94:   // record the first one just changed (kick 1: both create it; later kicks: a stale revision) and refuse it before the
95:   // transaction can retry, so a refused send is tried once more, on the record as it is now (one more transaction read,
96:   // only in that race). A second refusal is passed on (the clock or LOCK IN tries again).
97:   // r90 reads (proposal A): with the listener's last confirmed record in hand, the letter goes as a plain update built from
98:   // it (no transaction read: one billed read and one Rules lookup less per send). The Rules refuse it unless the record is
99:   // still the one it was built on (revision + 1, the rival's string unchanged, exactly one letter, the late rule), so a
100:   // stale copy (the rival's letter on its way, a second tab) is refused and the send goes on through the transaction below,
101:   // on the record as it is now. Kick 1 of the first manager creates the record and always takes the transaction.
102:   async function cmsSend(io,ctx,letter,kick,confirmed){
103:     if(confirmed){
104:       let plain=null;
105:       try{plain=await cmsSendPlain(io,ctx,letter,kick,confirmed);}
106:       catch(error){if(!/permission/i.test(String(error&&error.code||"")))throw error;}
107:       if(plain)return plain;
108:     }
109:     try{return await cmsSendOnce(io,ctx,letter,kick);}
110:     catch(error){
111:       if(!/permission/i.test(String(error&&error.code||"")))throw error;
112:       return cmsSendOnce(io,ctx,letter,kick);
113:     }
114:   }
115:   async function cmsSendOnce(io,ctx,letter,kick){
116:     const ref=cmsRef(io,ctx.season),me=ctx.managerRole,engine=cmsEngine();
117:     return io.sdk.runTransaction(io.firestore,async tx=>{
118:       const snap=await tx.get(ref),data=snap.exists()?snap.data():null;
119:       if(!data){
120:         if(kick!==1)return {ok:false,reason:"NOT_THIS_KICK"};
121:         const next=engine.send({playerOne:"",playerTwo:""},me,letter);
122:         if(!next)return {ok:false,reason:"BAD_PICK"};
123:         tx.set(ref,{schemaVersion:SCHEMA,objectType:OBJECT_TYPE,rivalryId:io.rivalryId,seasonNumber:ctx.season,kicks:{playerOne:next.playerOne,playerTwo:next.playerTwo},revision:1,...cmsStamp(io)});
124:         return {ok:true,record:next};
125:       }
126:       const record=cmsRecord(data,ctx.season);
127:       if(!record)return {ok:false,reason:"BAD_RECORD"};
128:       if(!Number.isInteger(kick)||record[me].length!==kick-1)return {ok:false,reason:"NOT_THIS_KICK",record};
129:       // Codex C2: checked on every try of the transaction (a retry can run long after LOCK IN). Once the rival has locked in,
130:       // a letter that lands past his lock-in + LATE_MS is the timeout '-', as the Rules require.
131:       const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
132:       const next=engine.send(record,me,late?engine.timeout:letter);
133:       if(!next)return {ok:false,reason:"NOT_YOUR_KICK",record};
134:       tx.update(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
135:       return {ok:true,record:next};
136:     });
137:   }
138:   // The plain update for proposal A, or null when the confirmed copy does not allow it (not this kick on that copy, no
139:   // update in the SDK at hand): the transaction then decides on the record as it is now.
140:   async function cmsSendPlain(io,ctx,letter,kick,data){
141:     const me=ctx.managerRole,engine=cmsEngine(),record=cmsRecord(data,ctx.season);
142:     if(!record||!Number.isInteger(data.revision)||!Number.isInteger(kick)||record[me].length!==kick-1)return null;
143:     const api=await cmsSnapshotApi(io);
144:     if(!api||typeof api.updateDoc!=="function")return null;
145:     // Codex C2, as in the transaction: once the rival has locked in, a letter past his lock-in + LATE_MS is the timeout '-'.
146:     const rivalAt=cmsMillis(data.updatedAt),late=record[cmsOther(me)].length>=kick&&Number.isFinite(rivalAt)&&cmsNow(io)>rivalAt+LATE_MS;
147:     const next=engine.send(record,me,late?engine.timeout:letter);
148:     if(!next)return null;
149:     const ref=api===io.sdk?cmsRef(io,ctx.season):api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
150:     await api.updateDoc(ref,{[`kicks.${me}`]:next[me],revision:data.revision+1,...cmsStamp(io)});
151:     return {ok:true,record:next};
152:   }
153:   // One plain read of the record (the roulette on a phone that did not keep the finished shootout).
154:   async function cmsReadRecord(io,season){
155:     const ref=cmsRef(io,season);
156:     const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});
157:     return data?cmsRecord(data,season):cmsEngine().record({playerOne:"",playerTwo:""});
158:   }
159:   async function cmsSnapshotApi(io){
160:     const meter=root.CareerModeFirestoreBudget?.meterSdk||(s=>s);
161:     if(typeof io.sdk.onSnapshot==="function")return meter(io.sdk);
162:     const url=root.CareerModeProductionFirebaseRuntime?.firebaseFirestoreModule;
163:     if(typeof url!=="string"||!/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js$/.test(url))return null;
164:     try{const module=await import(url);return module&&typeof module.onSnapshot==="function"&&typeof module.doc==="function"?meter(module):null;}catch(_error){return null;}
165:   }
166:   // The listener on the round record; a timed transaction read when no listener is available. onData(null) = no record yet.
167:   async function cmsWatch(io,ctx,onData,onError){
168:     const api=await cmsSnapshotApi(io),ref=cmsRef(io,ctx.season);
169:     if(api){
170:       const listenRef=api===io.sdk?ref:api.doc(io.firestore,"rivalries",io.rivalryId,COLLECTION,cmsSeasonId(ctx.season));
171:       // Phoenix W8 (r100): a listener whose stream is down goes quiet (the SDK only marks its copy fromCache): B1's listener fault
172:       // (#1579) left a shootout waiting on the rival's kick for good. While the copy is from cache, the record is read from the
173:       // server (one billed read each) every 2.5 s, as the kick clock needs; none while the page is hidden or the phone is offline,
174:       // and 5 s after a failed read. The reads stop as soon as a server copy is back. Worst case, a stream dead for 5 minutes on a
175:       // visible page: 120 reads on that phone (only during such a fault; a shootout lasts about 2-3 minutes).
176:       let stopped=false,live=true,bridging=false,served=false;
177:       const bridge=async()=>{if(bridging)return;bridging=true;const since=Date.now();let next=served?BRIDGE_FAST_MS:BRIDGE_FIRST_MS;
178:         try{while(!stopped&&!live){await cmsWait(next);if(stopped||live)break;
179:           if(root.document?.visibilityState==="hidden"||root.navigator?.onLine===false){next=1000;continue;}
180:           try{cmsServerNext(io,ctx.season);const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped&&!live)onData(data);next=Date.now()-since<BRIDGE_FAST_FOR_MS?BRIDGE_FAST_MS:BRIDGE_SLOW_MS;}
181:           catch(_error){next=BRIDGE_FAILED_MS;}}}finally{bridging=false;}};
182:       const off=api.onSnapshot(listenRef,{includeMetadataChanges:true},snap=>{if(stopped)return;if(snap.metadata?.fromCache){live=false;void bridge();return;}live=true;served=true;if(snap.metadata?.hasPendingWrites)return;onData(snap.exists()?snap.data():null);},onError);
183:       return ()=>{stopped=true;try{off();}catch(_error){}};
184:     }
185:     let stopped=false;
186:     const poll=async()=>{while(!stopped){try{const data=await io.sdk.runTransaction(io.firestore,async tx=>{const snap=await tx.get(ref);return snap.exists()?snap.data():null;});if(!stopped)onData(data);}catch(error){if(!stopped)onError(error);return;}await cmsWait(POLL_MS);}};
187:     void poll();
188:     return ()=>{stopped=true;};
189:   }
190:   // The two cylinders for the roulette: {ok:true, chambers:{playerOne, playerTwo}, score} once all 14 kicks are in, from this
191:   // phone's kept copy or one read; {ok:false, reason} otherwise (the roulette then stays shut: it never spins on a part).
192:   async function cmsCylinders(ctx,io){
193:     const engine=cmsEngine();if(!engine)return {ok:false,reason:"NOT_LOADED"};
194:     let record=cmsKept(ctx);
195:     if(!record){
196:       try{record=await cmsReadRecord(io,ctx.season);}catch(error){return {ok:false,reason:"READ_FAILED",error};}
197:       if(!record)return {ok:false,reason:"BAD_RECORD"};
198:       if(!engine.progress(record).complete)return {ok:false,reason:"NOT_FINISHED"};
199:       cmsKeep(ctx,record);
200:     }
201:     return {ok:true,chambers:engine.cylinders(record),score:engine.score(record),record};
202:   }
```
### lines 281-290
```javascript
281:   function cmsGoal(){
282:     const svg=cmsSvg("svg",{class:"cmGoal",viewBox:"0 0 300 160",role:"img","aria-label":"The goal: left, middle and right"});
283:     svg.innerHTML=CM_GOAL_ART;
284:     const keeper=cmsSvg("g",{class:"cmKeeper","data-pose":"ready"});keeper.innerHTML=CM_KEEPER_ART;
285:     const ball=cmsSvg("g",{class:"cmBall"});ball.innerHTML=CM_BALL_ART;
286:     svg.append(keeper,ball);
287:     // r89: the box the 3D goal (js/chamberMenScene3d.js) shares with the SVG; scene stays null when the SVG plays alone.
288:     const box=cmsEl("div","cmGoalBox");box.append(svg);
289:     return {box,svg,keeper,ball,hit:svg.querySelector(".cmHit"),scene:null};
290:   }
```
### lines 397-637
```javascript
397:   // On true the screen stays (SPIN THE CYLINDER held down) until the caller has the roulette on screen and closes it, so the
398:   // dashboard never shows in between; the roulette's loading screen and stage stand above it.
399:   // Runs this season's Chamber Men for this manager. io = {firestore, sdk (doc, runTransaction, serverTimestamp, onSnapshot?),
400:   // rivalryId, sessionId, deviceId, now() (server time), resync?}. Resolves true when the roulette may run (all 14 kicks are in
401:   // and this manager pressed SPIN THE CYLINDER, or the game does not apply), false when he went back to Showdown Home or the
402:   // step could not run (the window stays shut and the dashboard says why; tapping again comes back here).
403:   function cmsRun(ctx,io){
404:     if(running)return running;
405:     wentHome=false;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();const gen=runGen;
406:     // BACK TO SHOWDOWN HOME opens Showdown Home, as the roulette's does (rrsRunBeforeTransfers). Closing the stage alone left the
407:     // screen underneath (Club Assignment in season 1, from Career Start) with HOME locked, so CONTINUE CAREER was out of reach.
408:     running=cmsRunNow(ctx,io).then(go=>{if(!go)cmsClose();return go;},error=>{cmsClose();throw error;}).then(go=>{if(gen!==endGen){wentHome=true;cmsClose();return false;}if(!go&&wentHome&&typeof root.navigateTo==="function")return Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).then(()=>go);return go;}).finally(()=>{running=null;});
409:     return running;
410:   }
411:   async function cmsRunNow(ctx,io){
412:     if(!cmsApplies(ctx))return true;
413:     if(!await cmsEnsure()||cmsEnded())return false;
414:     // This phone already saw this season's result and went on: straight to the roulette.
415:     if(cmsIsDone(ctx))return true;
416:     for(;;){
417:       if(cmsEnded())return false;
418:       const result=await cmsPlay(ctx,io);
419:       if(result==="ended"||cmsEnded())return false;
420:       if(result==="continue"){cmsMarkDone(ctx);return true;}
421:       if(result==="back"){wentHome=true;return false;}
422:       const go=await cmsAskRetry(result);
423:       if(cmsEnded())return false;
424:       if(!go){wentHome=true;return false;}
425:     }
426:   }
427:   // A fault: TRY AGAIN or Showdown Home, on the stage itself (no card over anything).
428:   function cmsAskRetry(error){
429:     if(cmsEnded())return Promise.resolve(false);
430:     return new Promise(resolve=>{
431:       askEnd=()=>{askEnd=null;cmsRemove();resolve(false);};
432:       const doc=cmsDoc();cmsRemove();cmsLoadingOff();
433:       const stage=doc.createElement("div");stage.id=STAGE_ID;stage.setAttribute("role","dialog");stage.setAttribute("aria-modal","true");stage.setAttribute("aria-label","Chamber Men could not load");
434:       const shell=cmsEl("div","cmShell"),actions=cmsEl("div","cmActions");
435:       const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(error);
436:       shell.append(cmsEl("div","cmHeader","Chamber Men"),cmsEl("h2","cmTitle","Chamber Men could not load"),cmsEl("p","cmStatus",quota||"Check the connection and try again. Every pick already sent is kept."));
437:       const retry=cmsEl("button","menuButton","TRY AGAIN");retry.type="button";retry.addEventListener("click",()=>{askEnd=null;retry.disabled=true;resolve(true);});
438:       const back=cmsEl("button","cmBack","BACK TO SHOWDOWN HOME");back.type="button";back.addEventListener("click",()=>{askEnd=null;back.disabled=true;resolve(false);});
439:       actions.append(retry,back);shell.append(actions);stage.append(shell);doc.body.append(stage);retry.focus();
440:     });
441:   }
442:   // One screen session: "continue", "back", or an error object.
443:   function cmsPlay(ctx,io){
444:     return new Promise(resolve=>{
445:       const engine=cmsEngine(),me=ctx.managerRole,other=cmsOther(me),KICKS=engine.kicks;
446:       cmsLoadingOn();
447:       const ui=cmsBuild(ctx),sceneReady=cmsScene(ui.goal);let sceneShown=false;
448:       // record: the latest from the server. shown: how many kicks are shown (drawn or replayed) on screen. clock: {kick,
449:       // deadline} in server ms. sel: this manager's choice for the kick on now. revealUntil: the server time the kick on
450:       // screen stops being shown.
451:       let record=null,confirmed=null,lastWriteMs=null,shown=0,clock=null,selKick=0,sel=null,revealUntil=0,revealing=null,sending=false,lastSendFail=0,notice=null,finished=false,stop=null,first=true,resultShown=false,kickToken=0;
452:       const now=()=>{try{return io.now();}catch(_error){return Date.now();}};
453:       const end=value=>{if(finished)return;finished=true;if(playEnd===endNow)playEnd=null;root.clearInterval(timer);root.clearTimeout(revealing);cmsDoc().removeEventListener?.("visibilitychange",onVisibility);try{stop&&stop();}catch(_error){}resolve(value);};
454:       const endNow=()=>end("ended");playEnd=endNow;
455:       const fail=error=>{if(finished)return;root.CareerModeFirestoreBudget?.noteError?.(error);end(error||{code:"CHAMBER_MEN_FAILED"});};
456:       // ---- drawing ----
457:       // The first upTo kicks drawn: goals, and each shot's chamber in the rival's cylinder (a manager's k-th shot is chamber k).
458:       const drawBoard=upTo=>{
459:         const kicks=(engine.kicksOf(record)||[]).slice(0,upTo),score={playerOne:0,playerTwo:0};
460:         for(const role of ROLES)for(const c of ui.sides[role].chambers)c.className="cmChamber";
461:         for(const kick of kicks){if(kick.goal)score[kick.shooter]+=1;ui.sides[kick.keeper].chambers[kick.shot-1].className=`cmChamber ${kick.goal?"is-live":"is-empty"}`;}
462:         for(const role of ROLES){
463:           ui.sides[role].goals.textContent=String(score[role]);
464:           // A manager's own cylinder is loaded by the rival's goals.
465:           const live=score[cmsOther(role)];
466:           ui.sides[role].label.textContent=cmsCylText(role,live);
467:         }
468:         return score;
469:       };
470:       const counter=n=>{const k=engine.kick(n);return `Round ${k.round} of 7 · ${NAMES[k.shooter]} shoots`;};
471:       const setTurn=(mode,head,sub,count)=>{ui.turn.dataset.turn=mode;ui.turnHead.textContent=head;ui.turnSub.textContent=sub;ui.turnCount.textContent=count;};
472:       const kickWords=kick=>{
473:         const where=kick.shotSide===engine.timeout?`${NAMES[kick.shooter]} ran out of time`:`${NAMES[kick.shooter]} shoots ${SIDE_WORD[kick.shotSide]}`;
474:         const keeperWords=kick.dive===engine.timeout?`${NAMES[kick.keeper]} stays in the middle`:`${NAMES[kick.keeper]} dives ${SIDE_WORD[kick.dive]}`;
475:         const result=kick.shotSide===engine.timeout?"Missed":kick.goal?"Goal":"Saved";
476:         return {line:`${where} · ${keeperWords}`,result};
477:       };
478:       const showKick=(kick,animate)=>{
479:         const shot=kick.shotSide,dive=engine.dive(kick.dive),g=ui.goal;
480:         const ballX=shot===engine.timeout?150:ZONE_X[shot],ballY=shot===engine.timeout?6:kick.goal?44:70;
481:         // Team V scene: reset, a short run-up, then the dive and the shot together; the net takes a goal.
482:         const strike=()=>{
483:           if(finished)return;
484:           g.keeper.dataset.pose=dive;cmsPlace(g.keeper,ZONE_X[dive],92,animate);cmsPlace(g.ball,ballX,ballY,animate);
485:           g.svg.style.setProperty("--cm-hit-x",`${ballX}px`);g.svg.style.setProperty("--cm-hit-y",`${ballY}px`);
486:           g.hit.setAttribute("cx",String(ballX));g.hit.setAttribute("cy",String(ballY));
487:           g.svg.classList.toggle("is-flying",animate);g.svg.classList.toggle("is-goal",Boolean(kick.goal));g.svg.classList.toggle("is-save",!kick.goal);
488:           // The scene runs up only when it was there when this kick began (its words wait for it); one that mounted since
489:           // shows the kick's end pose, as the words already say.
490:           const k3={shot:shot===engine.timeout?null:shot,dive,goal:Boolean(kick.goal),round:kick.kick};g.state={...g.state,kick:k3};
491:           g.scene?.kick({...k3,animate:animate&&sceneAtStart});
492:         };
493:         const sceneAtStart=Boolean(g.scene);
494:         cmsReset(g);cmsLineup(g,kick.shooter,kick.kick);
495:         if(animate){void g.svg.getBoundingClientRect?.();root.setTimeout(strike,320);}else strike();
496:         const words=kickWords(kick);
497:         // r89 broadcast: the taker runs up first, so the result words wait until the ball is there (never told early).
498:         const wait=animate&&g.scene?.runUpMs?320+g.scene.runUpMs+520:0;
499:         ui.round.textContent=counter(kick.kick);
500:         const mine=kick.shooter===me,count=`Kick ${kick.kick} of ${KICKS} · ${NAMES[kick.shooter]}'s shot ${kick.shot} of 7`,token=++kickToken;
501:         const tell=()=>{
502:           if(finished||token!==kickToken)return;
503:           setTurn("reveal",words.result.toUpperCase(),mine?(kick.goal?"You scored":`${NAMES[other]} kept it out`):(kick.goal?`${NAMES[other]} scored`:"You kept it out"),count);
504:           ui.status.className=`cmStatus ${kick.goal?"is-goal":"is-save"}`;ui.status.textContent=`${words.line} · ${words.result}`;
505:         };
506:         if(wait){
507:           setTurn("reveal",`${NAMES[kick.shooter].toUpperCase()} STEPS UP`,mine?"You shoot":"You keep",count);
508:           ui.status.className="cmStatus";ui.status.textContent=`${NAMES[kick.shooter]} steps up · ${NAMES[kick.keeper]} in goal`;
509:           root.setTimeout(tell,wait);
510:         }else tell();
511:         // The row of this manager's part on that kick, his own pick pressed, nothing to tap.
512:         showRow(mine?"shot":"dive");setChoices(false,mine?kick.shotSide:kick.dive);
513:       };
514:       // Shows the newly finished kicks one after the other, then carries on.
515:       const revealFrom=(from,kicks)=>{
516:         // BUGS hunt BUG-03: the finished kick's pick clock goes while it is shown (render() waits until the reveal ends).
517:         clock=null;ui.clock.textContent="";
518:         if(from>=kicks.length){revealing=null;render();return;}
519:         drawBoard(from+1);showKick(kicks[from],true);
520:         revealing=root.setTimeout(()=>{if(finished)return;shown=from+1;revealFrom(from+1,kicks);},KICK_MS);
521:       };
522:       const showRow=kind=>{for(const k of ["shot","dive"])ui.rows[k].row.hidden=k!==kind;};
523:       const setChoices=(enabled,picked)=>{
524:         for(const kind of ["shot","dive"])for(const [side,b] of Object.entries(ui.rows[kind].buttons)){
525:           b.setAttribute("aria-pressed",picked===side?"true":"false");b.disabled=!enabled;
526:         }
527:         ui.lock.disabled=!enabled||!sel;
528:       };
529:       const showResult=()=>{
530:         if(resultShown)return;resultShown=true;
531:         const score=drawBoard(KICKS),chambers=engine.cylinders(record);
532:         cmsKeep(ctx,record);
533:         ui.round.textContent="Full time";ui.picks.hidden=true;ui.clock.hidden=true;ui.lock.hidden=true;ui.next.hidden=false;
534:         setTurn("done","FULL TIME","7 shots each","");
535:         // Fable F17-06: one shape for every full time, like the GOALS board (names and goals, no tiebreak).
536:         const line=`${NAMES.playerOne} ${score.playerOne} · ${NAMES.playerTwo} ${score.playerTwo}`;
537:         ui.status.className="cmStatus";ui.status.textContent=score.playerOne===score.playerTwo?`Level · ${line}`:line;
538:         ui.lines.replaceChildren(...ROLES.map(role=>cmsEl("li","",`${NAMES[role]}'s cylinder holds ${engine.bullets(chambers[role])} live ${engine.bullets(chambers[role])===1?"round":"rounds"} of 7: ${NAMES[cmsOther(role)]} scored ${score[cmsOther(role)]}.`)));
539:         ui.lines.hidden=false;ui.cylStrip.hidden=true;ui.next.focus();
540:       };
541:       // ---- the state machine ----
542:       const render=()=>{
543:         if(finished||!record||revealing)return;
544:         const progress=engine.progress(record),kicks=engine.kicksOf(record);
545:         if(shown<progress.done){
546:           // Kicks that finished before this screen opened are drawn at once; only kicks that finish while it is open are shown.
547:           if(first){shown=progress.done;}
548:           else{revealUntil=now()+KICK_MS*(progress.done-shown);revealFrom(shown,kicks);return;}
549:         }
550:         first=false;
551:         drawBoard(shown);
552:         if(progress.complete){showResult();return;}
553:         const n=progress.done+1,kick=engine.kick(n),part=engine.roleOn(n,me),shooting=part==="shot";
554:         const mineSent=progress.sent[me],theirsSent=progress.sent[other];
555:         ui.round.textContent=counter(n);
556:         if(ui.status.dataset.kick!==String(n)){ui.status.dataset.kick=String(n);cmsReset(ui.goal);cmsLineup(ui.goal,kick.shooter,n);}
557:         setTurn(shooting?"shoot":"keep",shooting?"YOU SHOOT":"YOU KEEP",shooting?`${NAMES[other]} is in goal`:`${NAMES[other]} shoots at you`,`Kick ${n} of ${KICKS} · ${shooting?"your":`${NAMES[other]}'s`} shot ${kick.shot} of 7`);
558:         showRow(part);
559:         if(mineSent>=n){
560:           // Locked in: his own pick stays pressed, hidden from the rival until the rival's is in.
561:           clock=null;ui.clock.textContent="";
562:           const letter=record[me][n-1];
563:           setChoices(false,letter);
564:           ui.status.className="cmStatus";
565:           ui.status.textContent=letter===engine.timeout?`Time is up. Waiting for ${NAMES[other]}.`:`Locked in: ${shooting?"you shoot":"you dive"} ${SIDE_WORD[letter]}. Waiting for ${NAMES[other]}.`;
566:           return;
567:         }
568:         // A new kick clears the choice. The clock starts once the rival has locked in for this kick (and the last kick has
569:         // been shown on this phone); a screen opened mid-kick starts its clock now.
570:         if(selKick!==n){selKick=n;sel=null;clock=null;}
571:         // Codex #1232: the clock runs from the rival's lock-in on the server (the record's updatedAt: while he is one kick ahead,
572:         // the last write is his), so leaving and reopening the screen never restarts it. The last kick's reveal on this phone
573:         // still gets its time, never more than KICK_MS on top of the shared deadline.
574:         if(!clock&&theirsSent>=n){const local=Math.max(now(),revealUntil)+PICK_MS;clock={kick:n,deadline:Number.isFinite(lastWriteMs)?Math.min(local,lastWriteMs+PICK_MS+KICK_MS):local};}
575:         setChoices(!sending,sel);
576:         ui.status.className="cmStatus";
577:         // Fable F17-02: a failed send's notice stays up for NOTICE_MS instead of being written over by the next tick. Fable
578:         // F17-03: no clock until the rival locks in, and it says so.
579:         const theirPart=shooting?"dive":"shot";
580:         ui.status.textContent=notice&&Date.now()<notice.until?notice.text:theirsSent>=n?`${NAMES[other]} has picked his ${theirPart}. Lock in your ${part}.`:`Pick your ${part}, then lock in. No clock until ${NAMES[other]} locks in his ${theirPart}.`;
581:         if(clock&&!stageShown){ui.goal.awaitScene?.();showStage();}
582:         if(clock){
583:           const left=Math.max(0,clock.deadline-now());
584:           ui.clock.textContent=`0:${String(Math.ceil(left/1000)).padStart(2,"0")}`;
585:           if(left<=0)send(true);
586:         }else ui.clock.textContent="";
587:       };
588:       const send=timedOut=>{
589:         if(sending||finished||Date.now()-lastSendFail<SEND_RETRY_MS)return;
590:         const kick=engine.progress(record).done+1;
591:         if(engine.nextKick(record,me)!==kick)return;
592:         if(!timedOut&&!sel)return;
593:         sending=true;setChoices(false,sel);
594:         cmsSend(io,ctx,engine.pick(timedOut?null:sel),kick,confirmed).then(result=>{
595:           sending=false;
596:           if(result&&result.ok){notice=null;record=result.record;render();return;}
597:           if(result&&result.record){record=result.record;}
598:           render();
599:         },error=>{
600:           sending=false;lastSendFail=Date.now();root.CareerModeFirestoreBudget?.noteError?.(error);
601:           // A refused write means the record moved (the listener brings it); anything else is shown and retried by the clock.
602:           if(!/permission|aborted|failed-precondition/i.test(String(error&&error.code||"")))notice={text:"The pick did not go through. Tap LOCK IN again.",until:Date.now()+NOTICE_MS};
603:           render();
604:         });
605:       };
606:       // The stage shows once the goal is drawn: the 3D scene, or the SVG when there is no 3D. Codex C2 (#1244): a running
607:       // pick clock never waits on the scene; the stage shows at once (r90: the box waits for the scene) and the deadline
608:       // stays the shared one.
609:       let stageShown=false;
610:       const showStage=()=>{if(stageShown||finished)return;stageShown=true;ui.stage.style.visibility="visible";cmsLoadingOff();try{root.CareerModeRosterRouletteStep?.close?.();}catch(_error){}};
611:       const onData=data=>{
612:         if(finished)return;
613:         const next=data?cmsRecord(data,ctx.season):engine.record({playerOne:"",playerTwo:""});
614:         if(!next)return fail({code:"CHAMBER_MEN_BAD_RECORD"});
615:         // Never step back: a late delivery older than what this phone already wrote is ignored.
616:         if(record&&(next.playerOne.length<record.playerOne.length||next.playerTwo.length<record.playerTwo.length))return;
617:         record=next;lastWriteMs=cmsMillis(data&&data.updatedAt);confirmed=data||null;
618:         // r89: the stage shows once the goal is drawn (the 3D scene, or the SVG when there is no 3D).
619:         if(!stageShown&&!sceneShown){sceneShown=true;sceneReady.then(showStage);}
620:         render();
621:       };
622:       const onVisibility=()=>{if(finished||cmsDoc().visibilityState==="hidden")return;Promise.resolve().then(()=>io.resync?.()).catch(()=>{}).then(()=>{if(!finished)render();});};
623:       // ---- input ----
624:       for(const kind of ["shot","dive"])for(const b of Object.values(ui.rows[kind].buttons))b.addEventListener("click",()=>{if(b.disabled||ui.rows[kind].row.hidden)return;sel=b.dataset.side;setChoices(true,sel);});
625:       ui.lock.addEventListener("click",()=>send(false));
626:       ui.next.addEventListener("click",()=>{if(resultShown){ui.next.disabled=true;end("continue");}});
627:       ui.back.addEventListener("click",()=>end("back"));
628:       cmsDoc().addEventListener?.("visibilitychange",onVisibility);
629:       const timer=root.setInterval(render,TICK_MS);
630:       root.setTimeout(()=>{if(!record&&!finished)fail({code:"CHAMBER_MEN_TIMEOUT"});},LOAD_WAIT_MS);
631:       Promise.resolve().then(async()=>{
632:         const unsubscribe=await cmsWatch(io,ctx,onData,fail);
633:         if(finished){try{unsubscribe();}catch(_error){}return;}
634:         stop=unsubscribe;
635:       }).catch(fail);
636:     });
637:   }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 333-383
```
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

## FILE: js/rosterRoulette.js (511 lines in total)
### lines 68-94
```javascript
68:   // A 32-bit stream seeded from the id, the season and the role (xmur3 + mulberry32). Synchronous, so the screen
69:   // can show the result the moment the trigger is pulled; the id itself is the randomness.
70:   function rrStream(hex,season,role){
71:     const text=`rrr-v1|${hex}|${season}|${role}`;
72:     let h=1779033703^text.length;
73:     for(let i=0;i<text.length;i+=1){h=Math.imul(h^text.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
74:     let a=(()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^=h>>>16)>>>0;})();
75:     return ()=>{a=a+0x6D2B79F5|0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0);};
76:   }
77:   // Who can be hit: every filled slot except the Special Player, each with the same chance.
78:   const rrTargets=board=>board.filter(p=>p.name&&!p.special).map(p=>p.slot);
79:   // One manager's turn in one season. The bullet sits in one chamber, the cylinder stops on one chamber; it fires only
80:   // when they match (exactly 1 in 7). The animation must settle on stopChamber. A fired turn hits one target slot.
81:   // aimSlot is where the barrel points when it stops (red team R87-C-06): the hit slot, or for a safe turn the same
82:   // third draw on the same target list, so both phones aim at the same player with no extra randomness.
83:   // r88 Chamber Men (js/chamberMen.js): in a Showdown that plays it, loaded is this manager's own cylinder for the season,
84:   // 7 booleans (chamber k live when the rival's kick k went in). The stream is drawn exactly as before (so aimSlot never
85:   // changes); the bullet chamber is then unused and it fires when the cylinder stops on any live chamber: rival's goals
86:   // out of 7. loadedChambers lists the live chambers for the scene (null in a one-bullet Showdown).
87:   function rrTurn(hex,season,role,board,loaded=null){
88:     const next=rrStream(hex,season,role);
89:     const seededBullet=next()%CHAMBERS,stopChamber=next()%CHAMBERS,pick=next(),targets=rrTargets(board);
90:     const live=rrLoaded(loaded),loadedChambers=live?live.map((on,i)=>on?i:-1).filter(i=>i>=0):null;
91:     const bulletChamber=live?(live[stopChamber]?stopChamber:(loadedChambers.length?loadedChambers[0]:seededBullet)):seededBullet;
92:     const fired=(live?live[stopChamber]:seededBullet===stopChamber)&&targets.length>0,aimSlot=targets.length?targets[pick%targets.length]:null;
93:     return {role,season,bulletChamber,stopChamber,fired,hitSlot:fired?aimSlot:null,aimSlot,loadedChambers:loadedChambers?Object.freeze(loadedChambers):null};
94:   }
```
### lines 356-398
```javascript
356:   // A persisted outcome is used only when it is whole: fired true with a name and a board slot 0-14, or fired false with none.
357:   // hitSignedSeason names which kind of person was shot (Sol SQ-4-01 identities): the season a signing was signed, or null for
358:   // a club player, so the saved player is found by the same rrId the engine uses and never his namesake of the other kind.
359:   function rrSavedHit(hits,season,role){
360:     const h=hits&&hits[season]&&hits[season][role];
361:     if(!h||typeof h!=="object"||typeof h.fired!=="boolean")return null;
362:     if(!h.fired)return {fired:false};
363:     if(typeof h.hitName!=="string"||!h.hitName.trim()||!Number.isInteger(h.hitSlot)||h.hitSlot<0||h.hitSlot>=BOARD_SIZE)return null;
364:     const signedSeason=Number.isInteger(h.hitSignedSeason)&&h.hitSignedSeason>=1&&h.hitSignedSeason<=MAX_SEASONS?h.hitSignedSeason:null;
365:     return {fired:true,hitName:h.hitName.trim(),hitNumber:Number.isInteger(h.hitNumber)?h.hitNumber:null,hitSlot:h.hitSlot,signedSeason};
366:   }
367:   // Where the saved shot player stands on this phone's board: his saved slot when that slot still holds him, else wherever he
368:   // is (a later build may have moved him), else -1 (not on this board at all: he is still out, nobody else is).
369:   function rrSavedAt(board,saved){
370:     const shot={name:saved.hitName,number:saved.hitNumber,signedSeason:saved.signedSeason};
371:     const row=board[saved.hitSlot];
372:     if(row&&row.name&&rrSame(row,shot))return {shot,at:saved.hitSlot};
373:     return {shot,at:board.findIndex(p=>p.name&&rrSame(p,shot))};
374:   }
375:   // This season's turn with a saved outcome as the authority. The chambers stay the seeded ones (they never depend on a board);
376:   // the stop chamber follows the saved result so the animation agrees with it.
377:   // Chamber Men: a safe saved turn stops on the next empty chamber, a fired one on a live chamber (when the cylinder has none,
378:   // the saved result still stands and the drum stops where it was drawn).
379:   function rrSavedTurn(turn,saved,board){
380:     const live=turn.loadedChambers?new Set(turn.loadedChambers):null;
381:     if(!saved.fired){
382:       let stop=turn.stopChamber;
383:       if(live){for(let i=0;i<CHAMBERS&&live.has(stop);i+=1)stop=(stop+1)%CHAMBERS;}
384:       else if(turn.bulletChamber===stop)stop=(stop+1)%CHAMBERS;
385:       return {...turn,fired:false,hitSlot:null,stopChamber:stop,authority:"saved",shot:null};
386:     }
387:     const {shot,at}=rrSavedAt(board,saved),slot=at>=0?at:saved.hitSlot;
388:     const stop=live?(live.has(turn.stopChamber)||!live.size?turn.stopChamber:turn.loadedChambers[0]):turn.bulletChamber;
389:     return {...turn,fired:true,hitSlot:slot,aimSlot:slot,stopChamber:stop,bulletChamber:live&&live.size?stop:turn.bulletChamber,authority:"saved",shot:at>=0?null:shot};
390:   }
391:   // The outcome a manager's spin mark records for his own turn of this plan.
392:   function rrOutcome(plan,role,version){
393:     const turn=plan&&Array.isArray(plan.turns)?plan.turns.find(item=>item.role===role):null;
394:     if(!turn||typeof version!=="string"||!version)return null;
395:     if(!turn.fired||!turn.player||!turn.player.name)return Object.freeze({fired:false,hitName:null,hitNumber:null,hitSlot:null,hitSignedSeason:null,version});
396:     const signed=turn.player.signedSeason;
397:     return Object.freeze({fired:true,hitName:String(turn.player.name).trim(),hitNumber:Number.isInteger(turn.player.number)?turn.player.number:null,hitSlot:turn.hitSlot,hitSignedSeason:Number.isInteger(signed)&&signed>=1&&signed<=MAX_SEASONS?signed:null,version});
398:   }
```
### lines 419-508
```javascript
419:   // What the screen shows for one season. clubs = {playerOne, playerTwo} club names; options.special = the Special
420:   // Players; options.history[k] = {playerOne:[verdict rows], playerTwo:[verdict rows]} for every season k before this
421:   // one (index 1..season-1). options.hits[k] = {playerOne:outcome|null, playerTwo:outcome|null}: the outcomes the spin marks
422:   // saved (F2-02). A saved outcome is the authority for that season and manager: the saved player is out even if this build's
423:   // board would have aimed elsewhere; a season or manager without one is computed as before. Returns null for a malformed id,
424:   // an unknown club, a season outside 1..10 or a missing season of history (the screen then shows no roulette).
425:   function rrForSeason(rivalryId,clubs,season,options){
426:     const args=rrArgs(rivalryId,clubs,season);
427:     if(!args)return null;
428:     const history=options&&options.history,special=options&&options.special,hits=options&&options.hits;
429:     // r88 Chamber Men: options.chamberMen marks a Showdown that plays it; options.chambers[k] = {playerOne, playerTwo} its
430:     // cylinders per season. Such a Showdown never falls back to one bullet: a season with neither a saved outcome nor its
431:     // cylinders gives no plan (the screen says so and nothing is spun).
432:     const chamberMen=Boolean(options&&options.chamberMen),chambers=options&&options.chambers;
433:     const boards={},turns={},skipped={};
434:     // r91 Squad Management (2.4.0): the board is each manager's locked squad sheet for this season (XI in his formation, then
435:     // subs 1-4), read from rivalries/{rid}/squadSheets on both phones, so nothing is replayed here. Both or neither.
436:     const sheets=rrSheets(options&&options.sheets);
437:     const formations=Object.freeze(Object.fromEntries(ROLES.map(role=>[role,sheets?sheets[role].formation:rrPlayers().clubs[clubs[role]].formation])));
438:     // The Special Player is never on any board, bench or reserve list anywhere: both managers' draws are excluded from
439:     // both clubs (red team R87-C-01). One in the club's launch board is skipped and the next player takes his place.
440:     const specials=ROLES.flatMap(role=>rrSpecial(special,role)||[]);
441:     for(const role of ROLES){
442:       if(sheets){
443:         boards[role]=sheets[role].board;skipped[role]=Object.freeze([]);
444:         const turn=rrTurn(args.hex,season,role,boards[role],chamberMen?rrCylinder(chambers,season,role):null),saved=rrSavedHit(hits,season,role);
445:         if(chamberMen&&!saved&&!turn.loadedChambers)return null;
446:         turns[role]=saved?rrSavedTurn(turn,saved,boards[role]):{...turn,authority:"computed",shot:null};
447:         continue;
448:       }
449:       const state={club:clubs[role],launch:args.launch[role],board:args.launch[role].slice(),reserves:[],vacant:null,excluded:new Set(),excludedClubNames:new Set()};
450:       for(const sp of specials)rrExcludeSpecial(state,sp);
451:       for(const [,name,number,rating] of rrSquads().squads[state.club].reserves)
452:         rrReserve(state,{name,number,rating,positions:rrPlayerPositions(name,state.club,number),signedSeason:null});
453:       for(let i=0;i<BOARD_SIZE;i+=1)if(rrExcluded(state,state.board[i]))rrReplace(state,i,[]);
454:       while(state.reserves.length<3&&rrNextReserve(state)){} // skip him in the hidden three too
455:       // F2-19 (Fable job 2): names the roulette shot, for saying why a kept signing of the same name stays off the board.
456:       const shotNames=new Set();skipped[role]=[];
457:       for(let k=1;k<season;k+=1){
458:         const allKept=rrKept(history&&history[k]&&history[k][role],k,state.club);
459:         if(!allKept)return null;
460:         const turn=rrTurn(args.hex,k,role,state.board,chamberMen?rrCylinder(chambers,k,role):null);
461:         // A guessed signing must not sneak in later through the club database refill. Applied after this season's turn
462:         // was drawn (the board it aimed at is the one the screen showed); a guessed player already on the board is
463:         // evicted below (Sol SQ-2-02).
464:         for(const row of history[k][role])if(row&&row.release===true&&typeof row.name==='string'&&row.name.trim())rrExclude(state,{name:row.name.trim(),number:null,signedSeason:k});
465:         state.reserves=state.reserves.filter(p=>!rrExcluded(state,p));
466:         // Sol SQ-2-03: a player this manager already signed in an earlier window is not a new signing when entered again;
467:         // he keeps his first window and his place (board or reserves).
468:         const kept=allKept.filter(p=>!state.reserves.some(r=>r.signedSeason!==null&&rrSame(r,p)));
469:         const saved=rrSavedHit(hits,k,role);
470:         if(chamberMen&&!saved&&!turn.loadedChambers&&!rrOneBullet(chambers,k))return null;
471:         let shot=null,at=-1;
472:         if(saved){if(saved.fired)({shot,at}=rrSavedAt(state.board,saved));}
473:         else if(turn.fired){shot=state.board[turn.hitSlot];at=turn.hitSlot;}
474:         if(shot){
475:           shotNames.add(rrKey(shot.name));
476:           rrExclude(state,at>=0?state.board[at]:shot);
477:           state.reserves=state.reserves.filter(p=>!rrExcluded(state,p));// F11-04: a shot person found in the reserves leaves them too
478:           // Keep the old row until it can be overwritten directly. Vacancy metadata lets
479:           // R87-2's XI/bench signing placement run first without ever writing a blank row.
480:           if(at>=0)state.vacant=at;
481:         }
482:         // F2-19: a kept signing the rules keep off (signings are known by name only, so his name is one the roulette shot, a
483:         // Special Player's, or a guessed and released signing's) is listed for the season right after his window, with why.
484:         if(k===season-1)for(const player of kept)if(rrExcluded(state,player)){
485:           const key=rrKey(player.name);
486:           skipped[role].push(Object.freeze({name:player.name,season:k,reason:specials.some(sp=>rrKey(sp.name)===key)?"special":shotNames.has(key)?"shot":"guessed"}));
487:         }
488:         for(const player of kept)rrJoin(state,player);
489:         if(state.vacant!==null){rrReplace(state,state.vacant,[],k);state.vacant=null;}
490:         rrEvictExcluded(state,k);
491:         rrRepairStopgaps(state,k);
492:         // Fable F11-07: a kept signing weaker than every fitting starter and every sub waits in the reserves; the card says so
493:         // instead of dropping him silently.
494:         if(k===season-1)for(const player of kept)if(!rrExcluded(state,player)&&!rrOnBoard(state,player))skipped[role].push(Object.freeze({name:player.name,season:k,reason:"reserve"}));
495:       }
496:       const board=state.board;
497:       boards[role]=Object.freeze(board);skipped[role]=Object.freeze(skipped[role]);
498:       const turn=rrTurn(args.hex,season,role,board,chamberMen?rrCylinder(chambers,season,role):null),saved=rrSavedHit(hits,season,role);
499:       if(chamberMen&&!saved&&!turn.loadedChambers)return null;
500:       turns[role]=saved?rrSavedTurn(turn,saved,board):{...turn,authority:"computed",shot:null};
501:     }
502:     const order=ROLES.map(role=>{
503:       const {shot,...turn}=turns[role],board=boards[role];
504:       const player=turn.hitSlot===null?null:shot?rrRow(turn.hitSlot,board[turn.hitSlot].pos,shot.name,{number:shot.number,rating:0,positions:Object.freeze([]),special:false,signedSeason:shot.signedSeason}):board[turn.hitSlot];
505:       return Object.freeze({...turn,player});
506:     });
507:     return Object.freeze({contractVersion:4,season,chambers:CHAMBERS,order:ROLES,formations,boards:Object.freeze(boards),turns:Object.freeze(order),skipped:Object.freeze(skipped)});
508:   }
```

## FILE: js/rosterRouletteStep.js (508 lines in total)
### lines 70-80
```javascript
70:   // ctx = {rivalryId, managerRole, season, clubs:{playerOne,playerTwo}, confirmedAtMs, phase, verdicts(k)} from the Transfer
71:   // Challenge. True when this manager still has this season's roulette to do on this browser.
72:   function rrsDecide(ctx){
73:     if(!ctx)return false;
74:     if(!/^pair_[0-9a-f]{64}$/.test(String(ctx.rivalryId||""))||!ROLES.includes(ctx.managerRole))return false;
75:     if(!Number.isInteger(ctx.season)||ctx.season<1||ctx.season>10)return false;
76:     if(!ctx.clubs||!ctx.clubs.playerOne||!ctx.clubs.playerTwo||ctx.phase==="COMPLETED")return false;
77:     if(!Number.isFinite(ctx.confirmedAtMs))return false;
78:     const key=rrsKey(ctx);
79:     return !rrsHas(DONE_KEY,key);
80:   }
```
### lines 97-128
```javascript
97:   // A choice panel: resolves with the id of the button pressed. The card takes over from the loading screen; TRY AGAIN brings
98:   // the loading screen back over the card until the next card or the scene is ready (Reus Gate, Fable F2-13).
99:   // The other buttons are .compactButton.rrStepBack (the .backButton look), never .backButton: the app's smart back
100:   // (js/screens.js) takes every .backButton click before the button hears it, so BACK and CONTINUE WITH X'S SAVED SPIN never
101:   // answered the card (2.0.1).
102:   function rrsAsk(ctx,{heading,label,lines=[],note="",buttons}){
103:     if(rrsEnded())return Promise.resolve("back");
104:     return new Promise(resolve=>{
105:       askEnd=()=>{askEnd=null;rrsRemovePanel();resolve("back");};
106:       const {body}=rrsPanel(ctx,heading,label);rrsLoadingOff();
107:       for(const line of lines)body.append(rrsEl("p","rrStepLine",line));
108:       if(note)body.append(rrsEl("p","rrStepNote",note));
109:       const row=rrsEl("div","rrStepActions");
110:       // Fable F11-12: one answer per card; the buttons go quiet at once (saving the spin can take a few seconds after GO).
111:       const pressed=[];
112:       for(const b of buttons){const button=rrsButton(b.label,b.primary?"menuButton rrStepPrimary":"compactButton rrStepBack",()=>{askEnd=null;for(const other of pressed)other.disabled=true;if(b.id==="retry")rrsLoadingOn();resolve(b.id);});pressed.push(button);row.append(button);}
113:       body.append(row);row.querySelector("button")?.focus();
114:     });
115:   }
116: 
117:   // ---------- season 2+: this manager's board ----------
118:   // The same rules as the engine and the Rules (js/rosterRoulette.js normalizeBoard), with a reason a person can act on.
119:   // Fable F2-09: the true reason for each answer; "the connection" only when it was the connection.
120:   function rrsReadError(result,season){
121:     const quota=root.CareerModeFirestoreBudget?.quotaMessage?.(result);if(quota)return quota;
122:     const code=String(result&&result.code||"");
123:     if(/permission/i.test(code))return `Season ${season}'s Transfer War could not be read because this Showdown is not open here. Go back to Showdown Home and open it again.`;
124:     if(code==="TRANSFER_NOT_COMPLETED")return `Season ${season}'s Transfer War never reached its verdicts, and this season's boards are built from them. Nothing was spun or saved.`;
125:     if(/STALE|MISMATCH/.test(code))return `This Showdown moved on while this screen was open, so Season ${season}'s Transfer War no longer matches it. Go back to Showdown Home and open it again.`;
126:     if(!code||/unavailable|deadline|offline|network|aborted|timeout|PROVIDER_FAILED/i.test(code))return `Season ${season}'s Transfer War could not be reached because the connection dropped. Try again once it is back.`;
127:     return `Season ${season}'s Transfer War could not be read (${code}). Nothing was spun or saved.`;
128:   }
```
### lines 226-250
```javascript
226:   function rrsListen(frame,clock){
227:     const origin=root.location&&root.location.origin;let onReady,onDone,onArmed;
228:     const ready=new Promise(resolve=>{onReady=resolve;}),done=new Promise(resolve=>{onDone=resolve;}),armed=new Promise(resolve=>{onArmed=resolve;});
229:     const handler=event=>{
230:       if(event.source!==frame.contentWindow||event.origin!==origin||!event.data)return;
231:       if(event.data.type==="cms-rr-loading")renew();
232:       else if(event.data.type==="cms-rr-ready")onReady("ready");
233:       else if(event.data.type==="cms-rr-armed")onArmed("armed");
234:       else if(event.data.type==="cms-rr-error"){const why=event.data.webgl===false?"nowebgl":"error";onReady(why);onArmed(why);onDone(why);}
235:       else if(event.data.type==="cms-rr-continue")onDone("continue");
236:     };
237:     root.addEventListener("message",handler);
238:     // A page that loads without its 3D library, or not at all, is dropped at once instead of after the full wait.
239:     frame.addEventListener("load",()=>{try{const view=frame.contentWindow;if(view&&String(view.location.href)==="about:blank")return;if(!view||!view.THREE)onReady("error");}catch(_error){onReady("error");}});
240:     frame.addEventListener("error",()=>onReady("error"));
241:     let stopWait=rrsVisibleWait(MAX_LOADING_MS,()=>onReady("timeout")),started=false;
242:     const stopCap=rrsBudgetWait(clock,COLD_LOADING_MS,()=>onReady("timeout"));
243:     // r90 Light: the "still busy" pings also keep the wait for "armed" open (the page draws the boards and its first frame)
244:     let armedWait=null;
245:     function renew(){if(armedWait){armedWait.renew();return;}if(started)return;stopWait();stopWait=rrsVisibleWait(MAX_LOADING_MS,()=>onReady("timeout"));}
246:     const stopAll=()=>{started=true;stopWait();stopCap();};
247:     function waitArmed(){let stop=()=>{};const timedOut=new Promise(resolve=>{const arm=()=>{stop();stop=rrsVisibleWait(ARMED_WAIT_MS,()=>resolve("timeout"));};armedWait={renew:arm};arm();});
248:       return Promise.race([armed,timedOut]).finally(()=>{stop();armedWait=null;});}
249:     return {ready:ready.finally(stopAll),armed:waitArmed,done,stop(){root.removeEventListener("message",handler);stopAll();if(armedWait)armedWait.renew=()=>{};}};
250:   }
```
### lines 333-343
```javascript
333:   async function rrsResult(ctx,plan){
334:     const mine=plan.turns.find(turn=>turn.role===ctx.managerRole);
335:     const lines=[...plan.turns.map(rrsChamberLine).filter(Boolean),...plan.turns.map(rrsOutcomeLine),...rrsSkippedLines(plan,ctx.managerRole)];
336:     const choice=mine.fired
337:       ?await rrsAsk(ctx,{heading:`Release ${mine.player.name}${Number.isInteger(mine.player.number)?` #${mine.player.number}`:""}`,label:"Release your player",lines,
338:         note:`Release ${rrsPlayerLabel(mine.player)} in your FIFA 17 save now, before the Transfer War. The game cannot do it for you.`,
339:         buttons:[{id:"go",label:"I HAVE RELEASED HIM",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]})
340:       :await rrsAsk(ctx,{heading:"Your squad is safe",label:"Your squad is safe",lines,note:"Your squad stays as it is this season.",
341:         buttons:[{id:"go",label:rrsNextLabel(ctx),primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
342:     return choice==="go";
343:   }
```
### lines 355-484
```javascript
355:   // F2-02: the partner spun this season on a different version of the game (another build, or other squad data), so the two
356:   // phones could show different players. Said plainly, never a silent desync. TRY AGAIN reads the marks again (after either
357:   // phone was updated); the partner's saved spin stands for him either way, so CONTINUE goes on with it as the authority.
358:   async function rrsVersionStop(ctx,version){
359:     for(;;){
360:       const partner=rrsOutcomeOf(ctx.marks&&ctx.marks[rrsOther(ctx.managerRole)]);
361:       if(!version||!partner||partner.version===version||rrsSpunOnServer(ctx)&&ctx.marks&&ctx.marks[ctx.managerRole])return true;
362:       const name=NAMES[rrsOther(ctx.managerRole)];
363:       const choice=await rrsAsk(ctx,{heading:"Update the game on the other phone",label:"Update the game on the other phone",
364:         lines:[`${name} spun this season's roulette on a different version of the game, so the two phones could show different players.`,`Update the game on ${name}'s phone: close it fully and open it again. If yours is the one behind, do the same on yours. Then tap TRY AGAIN.`],
365:         note:`Your version: ${version} · ${name}'s spin: ${partner.version}. ${name}'s saved spin stands for him either way.`,
366:         buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"continue",label:`CONTINUE WITH ${name.toUpperCase()}'S SAVED SPIN`},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
367:       if(choice==="back")return false;
368:       if(choice==="continue")return true;
369:       if(typeof ctx.refreshMarks==="function"){try{const next=await ctx.refreshMarks();if(next&&typeof next==="object"){ctx.marks=next.marks===undefined?ctx.marks:next.marks;ctx.windowStarted=next.windowStarted===true;}}catch(_error){}}
370:     }
371:   }
372: 
373:   // Fable F17-01: an earlier season of a Chamber Men Showdown whose spin marks hold no saved outcome for a manager (the roulette
374:   // was switched off that day, or the outcome was lost before the mark went in) replays from that season's own shootout: its
375:   // cylinders (this phone's kept copy, else one read), or one bullet when that season has no finished shootout (Chamber Men was
376:   // switched off then, so its roulette spun one bullet). Seasons with both outcomes saved read nothing. Returns the chambers for
377:   // the engine; null when he went back to Showdown Home from a failed read.
378:   async function rrsEarlierChambers(ctx,engine,hits,chamber){
379:     const chambers={...(chamber.chambers||{})};
380:     for(let k=1;k<ctx.season;k+=1){
381:       if(chambers[k]||ROLES.every(role=>engine.savedHit(hits,k,role))||typeof chamber.earlier!=="function")continue;
382:       for(;;){
383:         let result=null;try{result=await chamber.earlier(k);}catch(_error){result=null;}
384:         if(result&&result.ok===true&&result.chambers){chambers[k]=result.chambers;break;}
385:         if(result&&result.reason==="NOT_FINISHED"){chambers[k]=Object.freeze({oneBullet:true});break;}
386:         if(result&&result.reason==="BAD_RECORD")break;// no plan: the card names the season
387:         const choice=await rrsAsk(ctx,{heading:"Building the boards",label:"Building the boards",lines:[`Season ${k}'s Chamber Men result could not be read, and this season's boards replay Season ${k}'s spin from it. Try again when the connection is back.`],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
388:         if(choice==="back")return null;
389:       }
390:     }
391:     return chambers;
392:   }
393:   // Fable F2-04: why no plan could be built, in words a manager can act on (the engine only answers null).
394:   function rrsNoPlanReason(ctx,engine,history,earlier){
395:     for(const role of ROLES){
396:       const club=ctx.clubs[role];
397:       if(!engine.board(club)||!root.CareerModeFifa17Players?.clubs?.[club])return `There is no FIFA 17 squad for ${club} in this version of the app, so this season's boards cannot be built. Nothing was spun or saved.`;
398:     }
399:     for(let k=1;k<ctx.season;k+=1)if(!history[k]||!ROLES.every(role=>Array.isArray(history[k][role])))return `Season ${k}'s Transfer War verdicts could not be used to build this season's boards. Nothing was spun or saved.`;
400:     // Fable F17-01: a Chamber Men season with neither a saved spin nor a usable shootout.
401:     if(earlier)for(let k=1;k<ctx.season;k+=1)if(!earlier.chambers[k]&&!ROLES.every(role=>engine.savedHit(earlier.hits,k,role)))return `Season ${k}'s roulette spin was not saved and its Chamber Men result could not be used to replay it, so this season's boards cannot be built. Nothing was spun or saved.`;
402:     return "This season's boards could not be built. Nothing was spun or saved.";
403:   }
404:   async function rrsRun(ctx){
405:     if(!rrsDecide(ctx)||!rrsDoc())return true;
406:     // Nik 2026-11-02 (order audit): the Transfer War already started after this season's Prime Pack, so this roulette was
407:     // finished before it (both phones pass it to reach the Prime Pack): a fresh browser never shows its finished card again.
408:     if(ctx.passed===true){rrsMark(DONE_KEY,rrsKey(ctx));return true;}
409:     rrsLoadingOn();
410:     while(!await rrsEnsure()){
411:       const choice=await rrsAsk(ctx,{heading:"Loading the roulette",label:"Loading the roulette",lines:["The roulette could not load. Check the connection and try again."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
412:       if(choice==="back")return false;
413:     }
414:     if(rrsEnded())return false;
415:     const engine=root.CareerModeRosterRoulette,key=rrsKey(ctx),special=rrsSpecial(ctx);
416:     const version=typeof engine.version==="function"?engine.version(ctx.clubs,{special,sheets:ctx.squads||null}):null;
417:     if(!await rrsVersionStop(ctx,version)||rrsEnded())return false;
418:     const hits={};
419:     // r91 Squad Management: with both locked squads as this season's boards, nothing earlier is replayed, so the earlier
420:     // seasons' verdicts and shootouts are not read.
421:     const squads=ctx.squads&&typeof ctx.squads==="object"?ctx.squads:null;
422:     const history=ctx.season>1&&!squads?await rrsHistory(ctx,hits):[null];if(!history||rrsEnded())return false;
423:     // This season: a saved mark (this manager's own on a second browser, the partner's always) is the authority for that turn.
424:     hits[ctx.season]=Object.fromEntries(ROLES.map(role=>[role,rrsOutcomeOf(ctx.marks&&ctx.marks[role])]));
425:     // Never skipped (Nik 2026-10-31): a short squad shows empty slots and the bullet only hits a real player. A club the data
426:     // does not know is named before the engine runs (Fable S4); no plan is never marked done (Fable F2-04): the window stays
427:     // shut and the card says why, with the way back to Showdown Home.
428:     const known=ROLES.every(role=>engine.board(ctx.clubs[role])&&root.CareerModeFifa17Players?.clubs?.[ctx.clubs[role]]);
429:     // r88 Chamber Men: this season's two cylinders from the shootout (ctx.chamberMen), never one bullet in such a Showdown.
430:     const chamber=ctx.chamberMen&&ctx.chamberMen.active===true?ctx.chamberMen:null;
431:     const chambers=chamber&&known?(squads?{...(chamber.chambers||{})}:await rrsEarlierChambers(ctx,engine,hits,chamber)):null;if(chamber&&known&&!chambers)return false;if(rrsEnded())return false;
432:     const plan=known?engine.forSeason(ctx.rivalryId,ctx.clubs,ctx.season,{special,history,hits,chamberMen:Boolean(chamber),chambers:chamber?chambers:null,sheets:squads}):null;
433:     if(!plan||plan.turns.some(turn=>turn.fired&&!turn.player)){
434:       const reason=plan?"This season's spin could not find the player it hit. Nothing was spun or saved.":rrsNoPlanReason(ctx,engine,history,chamber?{chambers,hits}:null);
435:       await rrsAsk(ctx,{heading:"No roulette board",label:"No roulette board",lines:[reason],note:"The Transfer War stays shut until this season's roulette can run.",buttons:[{id:"back",label:"BACK TO SHOWDOWN HOME",primary:true}]});
436:       return false;
437:     }
438:     // F2-10: the server already holds this manager's spin for this season (another browser or tab, or cleared storage): the
439:     // result card shows it at once, with no second spin.
440:     const spun=rrsSpunOnServer(ctx);
441:     if(spun)rrsMark(WATCHED_KEY,key);
442:     if(!spun&&!rrsHas(WATCHED_KEY,key)&&!sceneFailedHere.has(key)){
443:       const scene=await rrsScene(ctx,plan);
444:       if(rrsEnded())return false;
445:       if(scene==="watched")rrsMark(WATCHED_KEY,key);
446:     }
447:     const go=await rrsResult(ctx,plan);
448:     if(!go||rrsEnded())return false;
449:     // F2-02: the outcome this manager's mark records (only while the server has none for him this season).
450:     if(!spun&&typeof ctx.remember==="function"&&typeof engine.outcome==="function"){try{ctx.remember(engine.outcome(plan,ctx.managerRole,version));}catch(_error){}}
451:     rrsMark(DONE_KEY,key);
452:     return true;
453:   }
454:   // An unexpected error asks TRY AGAIN / BACK; the same seeded plan is rebuilt on retry and nothing is marked done.
455:   async function rrsRunGuarded(ctx){
456:     for(;;){
457:       try{return await rrsRun(ctx);}
458:       catch(_error){
459:         rrsRemoveStage();if(rrsEnded())return false;
460:         const choice=await rrsAsk(ctx,{heading:"The roulette hit a problem",label:"The roulette hit a problem",lines:["This season's spins could not be built. Nothing was spun or saved."],buttons:[{id:"retry",label:"TRY AGAIN",primary:true},{id:"back",label:"BACK TO SHOWDOWN HOME"}]});
461:         if(choice==="back")return false;
462:       }
463:     }
464:   }
465:   // Resolves true when the Transfer Challenge may open, false when the manager went back to Showdown Home (or the step could
466:   // not even show its panel). Never rejects, and never opens the Transfer Challenge without this season's result.
467:   // The panel and the stage stay up until close() so nothing shows between them and the next screen.
468:   function rrsRunBeforeTransfers(ctx){
469:     if(running)return running;
470:     leftForHome=false;holding=true;runGen=endGen;runRivalry=String(ctx&&ctx.rivalryId||"").trim().toLowerCase();
471:     endSignal=new Promise(resolve=>{endWake=()=>resolve("ended");});
472:     const gen=runGen;
473:     const run=Promise.resolve().then(()=>rrsRunGuarded(ctx)).catch(()=>false).then(go=>{
474:       // E1: ended by the partner's END SHOWDOWN: end() already took the card and the stage down and Terminal Close shows Home
475:       // with its notice; nothing here navigates or shows the loading screen over it.
476:       if(gen!==endGen){leftForHome=true;holding=false;return false;}
477:       // Fable F11-08 (Reus Gate): the roulette and the loading screen stay up until Showdown Home is on screen, so Career Start
478:       // or the Club screen never flashes in between. A new run started meanwhile keeps its own panel and stage.
479:       if(go===false){leftForHome=true;holding=false;rrsLoadingOn();const tear=()=>{if((running&&running!==run)||holding)return;rrsRemovePanel();rrsRemoveStage();rrsLoadingOff();};
480:         if(typeof root.navigateTo==="function")void Promise.resolve().then(()=>root.navigateTo("mainMenu")).catch(()=>{}).finally(tear);else tear();}
481:       return go!==false;
482:     }).finally(()=>{if(running===run)running=null;});
483:     running=run;return run;
484:   }
```

## FILE: js/productionSharedTransferChallenge.js (1174 lines in total)
### lines 669-702
```javascript
669:   // r88 Chamber Men (Nik 2026-11-02): before this season's roulette, both managers play a 7-round shootout; each goal loads one
670:   // live round in the rival's cylinder (js/chamberMen.js). false keeps the window shut: he went back to Showdown Home, or the step or its result could
671:   // not load (the dashboard says so; tapping again comes back). On true, chamberGate holds this season's two cylinders.
672:   async function pstcChamberMenFirst(request){
673:     chamberGate=null;rouletteError="";
674:     try{
675:       if(!view||!view.managerRole||!request)return true;
676:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
677:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
678:       if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
679:       let timer;const step=await Promise.race([pstcLoadScript("chamber-men-step","js/chamberMenStep.js",()=>root.CareerModeChamberMenStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
680:       if(!step||!await step.ensure()){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
681:       const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,confirmedAtMs,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")}};
682:       if(!step.applies(ctx))return true;
683:       const provided=await pstcProviderOptions(request,true);
684:       if(!provided){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
685:       if(!pstcRequestMatches(request))return false;
686:       const options=provided.options,io={firestore:options.firestore,sdk:options.firebaseSdk,rivalryId:options.rivalryId,sessionId:options.sessionId,deviceId:options.deviceId,now:()=>pstcAuthoritativeNow(request),
687:         resync:()=>{clockRefreshPerformanceMs=Number.NaN;return pstcEnsureServerClock(options.user,request);}};
688:       // The Transfer War started, so both managers spun with this season's cylinders already (their marks hold the outcome):
689:       // nothing finished is shown again and the roulette is passed too.
690:       // Phoenix W2 (fresh device): this manager's own spin mark for this season is on the server, so he finished this season's
691:       // Chamber Men and roulette (the mark is written by the roulette's last tap). A phone swapped in after that goes straight
692:       // on; nothing finished is shown again. The shared record decides, this phone's done note is only a speed-up.
693:       if(view.state||pstcOwnSpinSaved(request)){step.markDone(ctx);return true;}
694:       const go=await step.run(ctx,io);
695:       if(go!==true){if(!step.wentHome?.())rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
696:       const cylinders=await step.cylinders(ctx,io);
697:       if(!cylinders||cylinders.ok!==true){rouletteError=PSTC_ROULETTE_TEXT.chamberCylinders;return false;}
698:       // Fable F17-01: an earlier season's cylinders, only for a season whose spin marks lost an outcome (kept copy, else one read).
699:       chamberGate={key:request.key,season:request.seasonNumber,chambers:cylinders.chambers,score:cylinders.score,earlier:k=>step.cylinders({...ctx,season:k},io)};
700:       return true;
701:     }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.chamberLoad;return false;}
702:   }
```
### lines 715-717
```javascript
715:   // Phoenix W2: this manager's own spin mark for this season, from the Transfer Challenge read just made for this request (no
716:   // new read). Only before the window starts (once it has, view.state already says both spun).
717:   function pstcOwnSpinSaved(request){const role=view?.managerRole;return Boolean(view&&request&&viewContextKey===request.key&&!view.state&&(role==="playerOne"||role==="playerTwo")&&view.spinMarks&&view.spinMarks[role]);}
```
### lines 832-875
```javascript
832:   // r50: the first open loads the Transfer runtime and reads authority; show it and share one attempt.
833:   // r87 Russian Roster Roulette (js/rosterRouletteStep.js): before this season's Transfer Challenge opens, this manager does
834:   // the season's roulette once (board from season 2, both spins, the release). It decides for itself whether it applies (a
835:   // Showdown confirmed on r87 or later, not done yet on this browser) and never rejects. false = he went back to Home, or the
836:   // step itself could not load: the window then stays shut with a TRY AGAIN line on the dashboard (red team R87-B-02).
837:   // The confirm time comes with the Setup read; only a manager whose Setup state came from his own confirm tap reads it once.
838:   async function pstcRouletteFirst(request){
839:     rouletteError="";
840:     try{
841:       if(!view||!view.managerRole||!request)return true;
842:       let confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;
843:       if(!Number.isFinite(confirmedAtMs)&&typeof setupApi?.refresh==="function"){await Promise.resolve(setupApi.refresh()).catch(()=>null);confirmedAtMs=pstcSetupState()?.setupUpdatedAtMs;}
844:       // Every Setup read carries the confirm time (the ledger's updatedAt is a required field), so a missing one means the
845:       // Setup could not be read just now: the window stays shut with the reason, never opened without the roulette (Fable F2-05).
846:       if(!Number.isFinite(confirmedAtMs)){rouletteError=PSTC_ROULETTE_TEXT.setup;return false;}
847:       // F2-02 / F2-10: this season's marks from the read just made (no new read), whether the window already opened (both
848:       // managers spun), where this manager's outcome goes, and a fresh look at the marks for the version stop's TRY AGAIN.
849:       const ctx={rivalryId:request.rivalryId,managerRole:view.managerRole,season:request.seasonNumber,clubs:{playerOne:pstcClubName("playerOne"),playerTwo:pstcClubName("playerTwo")},confirmedAtMs,phase:view.state?.phase||"NOT_STARTED",
850:         marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state),
851:         remember:outcome=>pstcRememberOutcome(request,view?.managerRole,outcome),
852:         refreshMarks:async()=>{const fresh=await pstcRefresh(true,false);return fresh&&viewContextKey===request.key?{marks:view.state?null:(view.spinMarks||null),windowStarted:Boolean(view.state)}:null;},
853:         verdicts:season=>pstcRouletteVerdicts(request,season),
854:         // Nik 2026-11-02: the roulette's button names the next screen; and once the Transfer War has started after a Prime Pack,
855:         // this season's roulette and Prime Pack are both finished (nothing finished is shown again).
856:         primePackNext:()=>pstcPrimePackNext(request,confirmedAtMs),passed:Boolean(view.state)&&pstcPrimePackApplies(request,confirmedAtMs),
857:         // r88 Chamber Men: this season's cylinders (a Showdown that plays it never spins one bullet; earlier seasons replay
858:         // their saved spin marks).
859:         chamberMen:chamberGate&&chamberGate.key===request.key?{active:true,chambers:{[chamberGate.season]:chamberGate.chambers},score:chamberGate.score,earlier:chamberGate.earlier}:null,
860:         // r91 Squad Management: the two locked squads are this season's boards.
861:         squads:squadGate&&squadGate.key===request.key?squadGate.sheets:null};
862:       let timer;const step=await Promise.race([pstcLoadScript("roster-roulette-step","js/rosterRouletteStep.js",()=>root.CareerModeRosterRouletteStep),new Promise(resolve=>{timer=root.setTimeout(()=>resolve(null),10000);})]).finally(()=>root.clearTimeout(timer));
863:       if(!step){rouletteError=PSTC_ROULETTE_TEXT.load;return false;}
864:       // The Special Player draw for the signing form (R87-SP-02), also when the roulette is already done here (Fable F2-06).
865:       if(typeof step.ensureDraw==="function"&&!await step.ensureDraw()){rouletteError=PSTC_ROULETTE_TEXT.draw;return false;}
866:       rouletteGate={key:request.key,applies:pstcRouletteAppliesTo(confirmedAtMs,step)};
867:       // Done on this browser before (or the step does not run for this manager): his mark still goes to the server once.
868:       // Phoenix W2: his own spin mark is saved (another device, or cleared storage): the roulette is finished for him, its
869:       // result card was read before that mark was written. Only the rival's spin can still be waited for (the dashboard says so).
870:       if(pstcOwnSpinSaved(request)||!step.decide(ctx)){rouletteClearedKey=request.key;await pstcAfterSpin(request);return true;}
871:       const go=await step.runBeforeTransfers(ctx);
872:       if(go){rouletteClearedKey=request.key;await pstcAfterSpin(request);}
873:       return go;
874:     }catch(_error){rouletteError=PSTC_ROULETTE_TEXT.error;return false;}
875:   }
```
### lines 967-1000
```javascript
967:   // F2-12 (Fable job 2): a season missing here is read with plain document gets (both role documents and the spin record; one
968:   // record get when the verdicts are already kept), not the full prerequisite transaction with a forced token refresh.
969:   async function pstcRouletteServices(){
970:     const runtime=root.CareerModeProductionFirebaseRuntime;if(!runtime||typeof runtime.ensureAccountServices!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
971:     const services=(root.CareerModeFirestoreBudget?.services||(s=>s))(await runtime.ensureAccountServices());
972:     if(!services||services.ok===false||!services.auth?.currentUser||!services.firestore||!services.firestoreSdk)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
973:     const base=services.firestoreSdk;
974:     const sdk=(root.CareerModeFirestoreBudget?.meterSdk||(s=>s))(typeof base.getDoc==="function"?base:{...base,getDoc:(await import(runtime.firebaseFirestoreModule)).getDoc});
975:     return {user:services.auth.currentUser,firestore:services.firestore,firebaseSdk:sdk};
976:   }
977:   async function pstcRouletteVerdicts(request,season){
978:     try{
979:       const kept=pstcKeptVerdicts(request.rivalryId,season),keptHits=pstcKeptHits(request.rivalryId,season);
980:       if(kept&&keptHits)return {ok:true,verdicts:kept,hits:keptHits};
981:       await pstcEnsureDependencies();
982:       const role=view?.managerRole||pstcSetupState()?.managerRole;if(!role)pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
983:       if(typeof provider.readRouletteSeason!=="function")pstcFail("TRANSFER_PROVIDER_UNAVAILABLE");
984:       const result=await provider.readRouletteSeason({...await pstcRouletteServices(),rivalryId:request.rivalryId,seasonNumber:season,managerRole:role,verdicts:!kept});
985:       if(!result||result.ok!==true)return {ok:false,code:result?.code||"TRANSFER_PROVIDER_FAILED"};
986:       const value=kept||pstcKeepVerdicts(request.rivalryId,season,result.verdicts);
987:       if(!value)return {ok:false,code:"TRANSFER_PROVIDER_STATE_INVALID"};
988:       return {ok:true,verdicts:value,hits:pstcKeepHits(request.rivalryId,season,result.hits)};
989:     }catch(error){return {ok:false,code:error?.code||"TRANSFER_PROVIDER_FAILED"};}
990:   }
991:   // F2-02: the outcome this manager's own mark records, kept on this phone until the mark is on the server (a reload re-sends
992:   // exactly the same one; the Rules accept one write per role and season).
993:   const PSTC_ROULETTE_OUTCOME_KEY="careerModeShowdown.rouletteOutcome.v1";
994:   function pstcOutcomeList(){try{const value=JSON.parse(typeof root.readStorageValue==="function"&&root.readStorageValue(PSTC_ROULETTE_OUTCOME_KEY)||"[]");return Array.isArray(value)?value.filter(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==="string"):[];}catch(_error){return [];}}
995:   const pstcOutcomeKey=(request,role)=>`${request.rivalryId}|${request.seasonNumber}|${role}`;
996:   function pstcRememberOutcome(request,role,outcome){
997:     const copy=pstcOutcomeCopy(outcome);if(!request||!role||!copy)return false;
998:     try{const key=pstcOutcomeKey(request,role),list=pstcOutcomeList().filter(item=>item[0]!==key);list.push([key,copy]);if(typeof root.writeStorageValue==="function")root.writeStorageValue(PSTC_ROULETTE_OUTCOME_KEY,JSON.stringify(list.slice(-PSTC_ROULETTE_VERDICTS_MAX)));}catch(_error){}
999:     pendingOutcome={key:pstcOutcomeKey(request,role),outcome:copy};return true;
1000:   }
```
### lines 1025-1048
```javascript
1025:   // One merge write of this manager's own mark (no read); idempotent. On success the view shows it at once. A refused write
1026:   // (Rules on the server that do not know the marks: they must be deployed with or before this client) is not retried on every
1027:   // check; the screen keeps waiting and says to reload, which writes it once more. Any other failure stays pending.
1028:   function pstcMarkSpun(request){
1029:     if(spinWriting)return spinWriting;
1030:     const role=view?.managerRole;
1031:     if(!request||spinPendingKey!==request.key||!role||viewContextKey!==request.key||view.state||pstcSpunRoles().includes(role)){if(view?.state||pstcSpunRoles().includes(role))spinPendingKey="";return Promise.resolve(false);}
1032:     const run=(async()=>{
1033:       const provided=await pstcProviderOptions(request,true);if(!provided?.options||!pstcRequestMatches(request))return false;
1034:       const outcome=pstcPendingOutcome(request,role);
1035:       let result=await provider.markSpun({...provided.options,managerRole:role,...(outcome?{outcome}:{})});
1036:       if(!pstcRequestMatches(request))return false;
1037:       // F2-02: a mark is written once. A refusal after an earlier write whose answer was lost: the server already holds it.
1038:       if(/permission/i.test(String(result?.code||""))){try{const fresh=await pstcRefreshNow(request,true);if(fresh&&!fresh.state&&pstcSpunRoles().includes(role))result={ok:true};}catch(_error){}}
1039:       if(result&&result.ok===true){
1040:         spinPendingKey="";spinRefusedKey="";
1041:         if(view&&viewContextKey===request.key&&!view.state){const spun=pstcSpunRoles();view={...view,spunRoles:["playerOne","playerTwo"].filter(item=>item===role||spun.includes(item))};}
1042:         pstcRender();return true;
1043:       }
1044:       if(/permission/i.test(String(result?.code||""))&&view&&!view.state){spinPendingKey="";spinRefusedKey=request.key;pstcRender();}
1045:       return false;
1046:     })().catch(()=>false).finally(()=>{if(spinWriting===run)spinWriting=null;});
1047:     spinWriting=run;return run;
1048:   }
```

## FILE: js/sparkSharedTransferChallenge.js (302 lines in total)
### lines 114-129
```javascript
114:   // {playerOne, playerTwo}: each manager's stored entry (true, or his outcome), or null when he has none.
115:   function stspSpinEntries(spins){
116:     if(!stspPlain(spins)||Object.keys(spins).some(role=>!ROLES.includes(role)))stspFail("TRANSFER_PROVIDER_STATE_INVALID");
117:     const entries={};
118:     for(const role of ROLES){
119:       if(!Object.hasOwn(spins,role)){entries[role]=null;continue;}
120:       const entry=spins[role]===true?true:stspOutcome(spins[role]);
121:       if(!entry)stspFail("TRANSFER_PROVIDER_STATE_INVALID");entries[role]=entry;
122:     }
123:     return Object.freeze(entries);
124:   }
125:   function stspSpinMarks(value,rivalryId,seasonNumber){
126:     if(!stspIsPreWindow(value))return null;stspExact(value,SPIN_KEYS);
127:     if(value.schemaVersion!==1||value.objectType!=="sharedTransferChallenge"||value.rivalryId!==rivalryId||value.seasonNumber!==seasonNumber)stspFail("TRANSFER_PROVIDER_STATE_INVALID");
128:     return stspSpinEntries(value.spins);
129:   }
```
### lines 236-263
```javascript
236:   // RT5-FLOW-02: this manager's own "spun" mark for this season, one merge write and no read (the Rules check that the signed-in
237:   // member writes only his own role, never removes a mark, and only before the window opens). Writing it again changes nothing
238:   // but updatedAt, so a retry after a lost answer or a reload is safe. A window that already opened refuses it
239:   // (permission-denied): the mark is not needed any more, so the caller treats that as done.
240:   async function stspMarkSpun(options={}){
241:     try{
242:       if(!options.firestore||!options.firebaseSdk||typeof options.firebaseSdk.doc!=="function"||typeof options.firebaseSdk.runTransaction!=="function"||typeof options.firebaseSdk.serverTimestamp!=="function")stspFail("TRANSFER_PROVIDER_UNAVAILABLE");
243:       stspAccountId(options.user);const rivalryId=stspNormalizeRivalryId(options.rivalryId),season=stspSeason(options.seasonNumber,10),role=options.managerRole;if(!ROLES.includes(role))stspFail("TRANSFER_ROLE_INVALID");
244:       // F2-02: with options.outcome (this manager's own turn, js/rosterRoulette.js outcome) the entry records it; without one
245:       // (no roulette ran on this phone) it is true. A malformed outcome is refused here, before any write.
246:       let entry=true;if(options.outcome!==undefined&&options.outcome!==null){entry=stspOutcome(options.outcome);if(!entry)stspFail("TRANSFER_SPIN_OUTCOME_INVALID");entry={...entry};}
247:       const sdk=options.firebaseSdk,ref=sdk.doc(options.firestore,"rivalries",rivalryId,"transferChallenges",`season_${season}`);
248:       try{
249:         await sdk.runTransaction(options.firestore,async transaction=>{transaction.set(ref,{schemaVersion:1,objectType:"sharedTransferChallenge",rivalryId,seasonNumber:season,phase:"NOT_STARTED",spins:{[role]:entry},updatedAt:stspServerTimestamp(sdk)},{merge:true});});
250:       }catch(error){
251:         // The Rules accept one mark per manager and season (F2-02), so marking again (a retry after a lost ack, a reload, a
252:         // second tab, or a caller that marked before an earlier START was refused) is denied. Only then, one read: if this
253:         // manager's mark is already on the document, or the window already opened from both marks, he has spun. The stored
254:         // mark stands (the first outcome is the season's outcome); nothing is written.
255:         if(String(error&&error.code||"").replace(/^firestore\//,"")!=="permission-denied")throw error;
256:         const stored=await sdk.runTransaction(options.firestore,async transaction=>stspSnapshot(await transaction.get(ref)));
257:         const marked=stored&&(stored.phase!=="NOT_STARTED"||(stspPlain(stored.spins)&&Object.hasOwn(stored.spins,role)&&stored.spins[role]!==false));
258:         if(!marked)throw error;
259:         return Object.freeze({ok:true,managerRole:role,seasonNumber:season,alreadyMarked:true});
260:       }
261:       return Object.freeze({ok:true,managerRole:role,seasonNumber:season});
262:     }catch(error){return stspResultError(error);}
263:   }
```

## FILE: firestore.transfer-challenge-production.fragment.rules (475 lines in total)
### lines 341-443
```
341:     // R87 roulette marks (Nik 2026-10-31, red team RT5-FLOW-02): the shared window waits until both managers have spun this season's
342:     // Russian Roster Roulette. Before the window opens, transferChallenges/season_N may hold a small pre-window document whose
343:     // spins map has a true entry per manager who has spun. Each member writes only his own entry (one merge write, one lookup: the
344:     // rivalry, like the reads meter), never removes or changes the partner's, never removes his own, and never once the ledger has
345:     // started. START from that document needs both entries and writes the normal ledger in its place (exact keys as before).
346:     // A season with no marks (a Showdown from before the roulette) still starts by the create rule. Every branch first tests the
347:     // phase of the stored or new document, so a normal ledger write never evaluates these and looks up nothing more.
348:     function ssjrTransferSpinShape(root, rivalryId, transferId) {
349:       return root.keys().hasAll(['schemaVersion','objectType','rivalryId','seasonNumber','phase','spins','updatedAt'])
350:         && root.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','phase','spins','updatedAt'])
351:         && root.schemaVersion == 1
352:         && root.objectType == 'sharedTransferChallenge'
353:         && root.rivalryId == rivalryId
354:         && ssjrTransferSeasonMatches(transferId, root.seasonNumber)
355:         && root.phase == 'NOT_STARTED'
356:         && root.spins is map
357:         && root.spins.keys().hasOnly(['playerOne','playerTwo'])
358:         && (root.spins.get('playerOne', true) == true || ssjrTransferSpinOutcomeValid(root.spins.playerOne))
359:         && (root.spins.get('playerTwo', true) == true || ssjrTransferSpinOutcomeValid(root.spins.playerTwo))
360:         && root.updatedAt == request.time;
361:     }
362:     // F2-02 (Fable job 2): a mark may record its manager's outcome for the season instead of plain true: fired, the shot player's
363:     // name (as a signing name: 1-80 characters, trimmed), shirt number (0-99 or null), board slot 0-14 and the season he was
364:     // signed (1-10, or null for a club player: the two are different people), and the engine and data version. A safe spin has
365:     // no name, number, slot or season. Exact keys; nothing else.
366:     function ssjrTransferSpinOutcomeValid(value) {
367:       return value is map
368:         && value.keys().hasAll(['fired','hitName','hitNumber','hitSlot','hitSignedSeason','version'])
369:         && value.keys().hasOnly(['fired','hitName','hitNumber','hitSlot','hitSignedSeason','version'])
370:         && value.version is string
371:         && value.version.size() <= 24
372:         && value.version.matches('^rr[0-9]{1,3}[.][0-9]{1,4}[.][0-9a-f]{8}$')
373:         && (
374:           (value.fired == true
375:             && ssjrTransferValidSigningName(value.hitName)
376:             && value.hitSlot is int && value.hitSlot >= 0 && value.hitSlot <= 14
377:             && (value.hitNumber == null || (value.hitNumber is int && value.hitNumber >= 0 && value.hitNumber <= 99))
378:             && (value.hitSignedSeason == null || (value.hitSignedSeason is int && value.hitSignedSeason >= 1 && value.hitSignedSeason <= 10)))
379:           || (value.fired == false && value.hitName == null && value.hitNumber == null && value.hitSlot == null && value.hitSignedSeason == null)
380:         );
381:     }
382:     function ssjrTransferSpinCreate(rivalryId, transferId) {
383:       let after = request.resource.data;
384:       return after.phase == 'NOT_STARTED'
385:         // r89 Sacked: no Transfer War after a season in which either manager was sacked. Checked here, on the first mark of
386:         // the next season (one lookup, seasons 2 to 10), because START from the marks has no expression headroom left
387:         // (measured on the emulator: one more term there hits the 1,000-expression limit). The second mark is an update
388:         // of this document and START needs both, so a refused first mark keeps the window shut. Early in the check, so the
389:         // refusal is an ordinary denial.
390:         && after.seasonNumber is int
391:         // A missing previous commit keeps the older behaviour (no sacking can exist without one); the existence check and
392:         // the read of the same document are one lookup.
393:         && (after.seasonNumber == 1
394:           || !exists(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.seasonNumber - 1)))
395:           || ssjrTransferPreviousSeasonOpen(get(/databases/$(database)/documents/rivalries/$(rivalryId)/seasonCommits/$('season_' + string(after.seasonNumber - 1))).data))
396:         && ssjrTransferSpinShape(after, rivalryId, transferId)
397:         && ssjrEntitled(rivalryId)
398:         && after.spins.keys().hasOnly([ssjrActorRole(rivalryId)])
399:         && after.spins[ssjrActorRole(rivalryId)] != false;
400:     }
401:     function ssjrTransferPreviousSeasonOpen(commit) {
402:       return commit.results.playerOne.get('sacked', false) == false
403:         && commit.results.playerTwo.get('sacked', false) == false;
404:     }
405:     function ssjrTransferSpinUpdate(rivalryId, transferId) {
406:       let before = resource.data;
407:       let after = request.resource.data;
408:       return before.phase == 'NOT_STARTED'
409:         && after.phase == 'NOT_STARTED'
410:         && ssjrTransferSpinShape(after, rivalryId, transferId)
411:         && after.seasonNumber == before.seasonNumber
412:         && ssjrEntitled(rivalryId)
413:         && !(ssjrActorRole(rivalryId) in before.spins)
414:         && after.spins.diff(before.spins).affectedKeys().hasOnly([ssjrActorRole(rivalryId)])
415:         && after.spins[ssjrActorRole(rivalryId)] != false;
416:     }
417:     function ssjrTransferStartAfterSpins(rivalryId, transferId) {
418:       let before = resource.data;
419:       return before.phase == 'NOT_STARTED'
420:         && before.spins.get('playerOne', false) != false
421:         && before.spins.get('playerTwo', false) != false
422:         && ssjrTransferValidCreate(rivalryId, transferId);
423:     }
424:     // F2-02 (Fable job 2): START replaces the mark document with the ledger, so it also writes one durable record of both marks:
425:     // transferChallenges/season_N/roulette/spins, an exact copy of the stored spins (both present, so final: each entry is written
426:     // once). Created once, never updated, listed or deleted; members read it to replay earlier seasons' saved shots. One lookup
427:     // more than START itself (the mark document as it stands before this request).
428:     function ssjrTransferRouletteRecordCreate(rivalryId, transferId, docId) {
429:       let after = request.resource.data;
430:       let marks = get(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
431:       return docId == 'spins'
432:         && after.keys().hasAll(['schemaVersion','objectType','rivalryId','seasonNumber','spins'])
433:         && after.keys().hasOnly(['schemaVersion','objectType','rivalryId','seasonNumber','spins'])
434:         && after.schemaVersion == 1
435:         && after.objectType == 'sharedTransferRouletteSpins'
436:         && after.rivalryId == rivalryId
437:         && ssjrTransferSeasonMatches(transferId, after.seasonNumber)
438:         && ssjrEntitled(rivalryId)
439:         && marks.phase == 'NOT_STARTED'
440:         && marks.spins.get('playerOne', false) != false
441:         && marks.spins.get('playerTwo', false) != false
442:         && after.spins == marks.spins;
443:     }
```

(End of packet FR7. Answer with the report only.)

# Fable 5.2 fix check FY3: Pair wait: the last look's 30 minutes count from when it came due; a skipped wake lets the next check read (FX4-02a, FX4-03)

You are an independent red-team reviewer checking a FIX. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

## The game in 6 lines
- A private two-player FIFA 17 career "Showdown" between exactly two managers: Daniel (playerOne, the coordinator) and Nik (playerTwo), each on his own phone or Chromebook, sharing one Firebase Firestore database (Spark free tier: every read counts; the Firestore cache is memory-only). Google popup sign-in, remembered on the device; permanent pairing (Daniel's code, Nik's JOIN).
- Each season, never skipped: Chamber Men (7 kicks each, turn by turn) -> Roster Russian Roulette -> Prime Pack -> Transfer War -> Season Results (private until both publish) -> the ONE shared Season Commit -> next season, or Terminal Close and Final Winner. END SHOWDOWN ends early (never counts). Equal points = DRAW.
- House rules: the loading screen stays until the next screen is ready (Reus Gate, capped at 15 s); nothing is dimmed or covered; one phone never invents the other's action; private values never show early; no new confirm dialogs, warnings or extra taps.
- "Phoenix" (3.0.0): no FAIR, NORMAL-PLAY sequence may break a Showdown: reloads, killed tabs, offline, sleep, a swapped phone, two tabs, clock jumps, a listener stream that dies silently, a service-worker update of this build.

## Threat model
- **Out of scope:** a modified app, the console, hand-made requests, a third person, "an attacker"; old saves, old versions, mixed versions and upgrade paths (pre-launch: both phones run this build). The one finished Arsenal v Burnley Showdown in History must keep its numbers.
- **In scope:** anything the two managers can hit in normal play on the real app.

## Your job
Fable 5.2 found the bug(s) below (in the 3.0.0 release candidate, or in its check of an earlier fix); an Opus verifier confirmed them against the code (the verdict and reason are quoted from the findings ledger). The pull request(s) below fix them. You get the diff of the product files and the whole functions around every changed line at the PR head, with their real line numbers. Answer exactly two questions:

1. **Is each bug closed on every path?** Follow the original sequence and its variants (timing, reload, kill, offline, two tabs, the other phone acting at the same instant) through the new code. Name any path where the old failure, or the same failure by another door, still happens.
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and the FR3-01..03 fixes (#1678) these sit on, Daniel's code wait, Nik's JOIN, the hidden no-read checks, the 30 s backstop.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID (FY3-01, FY3-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.

## Code
- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).
- PR #1684 "r100 FX4: pair wait last look counts its 30 min from when it came due; any skipped wake reads next", head `dbe908c6e71c19998f1b5a0a62d4e873ddb48356`, into `gameplay/r100`.
  (Also changes tests only, not shown: tests/contracts/r100-b6-fr3-contracts.cjs, tests/contracts/r83-final-history-reconnect-contracts.cjs.)
- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.

## The original finding(s), as confirmed
| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |
|---|---|---|---|---|
| FX4-02 (a) | P2 TRACED | CONFIRMED, P2 narrow | The 30-min cap of the hidden no-read checks counted from pairWaitSince. On the page that made the code (15 min + 1 min grace) the look came due at 16 min and was spent at 30 min with no read: Daniel back 35 min after making the code sat on CODE EXPIRED although Nik had joined (new FX4-02 test fails on 64cca407). Fix: count from when the look came due on this page, max(pairWaitSince, stopAt) (a code already seen closed has expiry 0, so its reload start). | #1684 |
| FX4-03 pair | P3 UNSURE | CONFIRMED, P3 | A wake skipped because the waiting screen was not shown kept pairWaitCheckedAt fresh, so the next shown timed check could stand down until the 30 s backstop. Fix: any wake clears the stamp (a wake that reads stamps it again). At most one read, only after a real change. | #1684 |

## Known (do not report)
- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).
- Old saves, older builds and mixed versions (pre-launch).

## PR #1684 DIFF: js/persistentNikDanielPair.js (+8 -4)
```diff
@@ -148,9 +148,12 @@
          landed and the code just after it saw "pending" with a closed code and stopped for good, so Daniel sat on WAITING. */
       if(!pairWaitLastLookDue(key)){pairClearWaitingTimer();return;}
       /* FR3-01 (Fable FR3): the look's window runs only while a waiting screen is shown. Off it (tab hidden, another screen)
-         the window starts again when it is shown, checked every 15 s with no read, for at most 30 min of waiting. */
+         the window starts again when it is shown, checked every 15 s with no read, for at most 30 min.
+         FX4-02 (Fable FX4): counted from when the look came due on this page (the code's end, or this page's start for a code
+         already seen closed); it was counted from when this page began waiting, so the page that made the code used most of
+         the 30 min before the look was owed. */
       const shown=pairWaitScreenShown();
-      if(!shown){pairWaitLastLookUntil=0;if(Date.now()-pairWaitSince>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}}
+      if(!shown){pairWaitLastLookUntil=0;if(Date.now()-Math.max(pairWaitSince,pairWaitStopAt())>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}}
       else if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
       if(shown&&Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
@@ -173,8 +176,9 @@
       const key=pairWaitingKey();
       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
-      /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads */
-      if(woken&&(state.busy||pairInitializePromise))pairWaitCheckedAt=0;
+      /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads.
+         FX4-03: any wake does (one skipped because the waiting screen is not shown, too); a wake that reads stamps it again below */
+      if(woken)pairWaitCheckedAt=0;
       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
         pairWaitCheckedAt=Date.now();
         /* r100 B6: past the code's end this is the one last look. FR3-01: it is used up once its read has answered; a read that
```

## PR #1684 FILE AT HEAD dbe908c6: js/persistentNikDanielPair.js (754 lines in total), the functions around each change and their callers
### lines 82-110
```javascript
82:   // Job 33 (R1): while Daniel's code is shown and Nik has not joined yet, re-read the pair link every 4 s for at most
83:   // 3 minutes, then every 15 s, instead of waiting for a CHECK STATUS tap. Read-only; paused while the tab is hidden.
84:   const PAIR_WAIT_FAST_MS=4000,PAIR_WAIT_SLOW_MS=15000,PAIR_WAIT_WINDOW_MS=180000;
85:   let pairWaitTimer=null,pairWaitKey="",pairWaitSince=0,pairWaitEndedKey="",pairWaitLastLookKey="",pairWaitLastLookUntil=0;
86:   /* r100 B6 JOIN speed: while Daniel's code waits, the budget layer's one wait listener watches the rivalry document that Nik's
87:      JOIN writes, and its wake runs the same check at once. The poll stays as the fallback: while the listener is healthy it
88:      stands down (a backstop check still runs every 30 s), so the wait costs no more reads than before (fewer). */
89:   const PAIR_WAIT_BACKSTOP_MS=30000;
90:   let pairWaitTicking=false,pairWaitWokenAgain=false,pairWaitCheckedAt=0;
91:   function pairWaitPath(){return pairWaitingKey()&&Date.now()<pairWaitStopAt()&&pairWaitScreenShown()?`rivalries/${state.rivalryId}`:null;}
92:   function pairWaitWatch(){const budget=root.CareerModeFirestoreBudget;if(typeof budget?.watchWaitPoint!=="function")return;let path=null;try{path=pairWaitPath();}catch(_error){path=null;}try{budget.watchWaitPoint("pair-wait",path,pairWaitWake);}catch(_error){}}
93:   function pairWaitHealthy(){let path=null;try{path=pairWaitPath();}catch(_error){return false;}const live=root.CareerModeFirestoreBudget?.stats?.();return Boolean(path&&live?.watchHealthy===true&&live.watching===path);}
94:   function pairWaitWake(){if(!pairWaitingKey())return;if(pairWaitTicking){pairWaitWokenAgain=true;return;}pairClearWaitingTimer();void pairWaitingPollTick(true);}
95:   // r87 Fable F4-03/F3-04/F4-04: the waiting code's own expiry (from createPairing, or after a reload from ONE invite read per
96:   // code and page) bounds the wait: the poll reads only while Home or Connect Players is on screen and stops a minute after the
97:   // code expired (30 minutes after the wait began when the expiry could not be read: no invite lives longer). An expired code
98:   // is said to be expired instead of "waiting".
99:   const PAIR_WAIT_EXPIRY_GRACE_MS=60000,PAIR_WAIT_UNKNOWN_CAP_MS=30*60*1000;
100:   let pairCodeExpiry={rivalryId:null,expiresAtEpochMs:null};
101:   function pairRememberCodeExpiry(rivalryId,expiresAtEpochMs){if(typeof rivalryId==="string"&&rivalryId&&Number.isFinite(expiresAtEpochMs))pairCodeExpiry={rivalryId,expiresAtEpochMs};}
102:   function pairCodeExpiresAt(){return state.connectionState==="pending-pair"&&state.rivalryId&&pairCodeExpiry.rivalryId===state.rivalryId?pairCodeExpiry.expiresAtEpochMs:null;}
103:   function pairCodeExpired(now=Date.now()){const at=pairCodeExpiresAt();return Number.isFinite(at)&&now>=at+PAIR_WAIT_EXPIRY_GRACE_MS;}
104:   function pairCodeOpen(now=Date.now()){const at=pairCodeExpiresAt();return Number.isFinite(at)&&now<at+PAIR_WAIT_EXPIRY_GRACE_MS;}
105:   function pairWaitStopAt(){const at=pairCodeExpiresAt();return Number.isFinite(at)?at+PAIR_WAIT_EXPIRY_GRACE_MS:pairWaitSince+PAIR_WAIT_UNKNOWN_CAP_MS;}
106:   function pairWaitScreenShown(){const d=root.document;if(!d||d.visibilityState==="hidden")return false;try{const layer=typeof d.getElementById==="function"?d.getElementById("connectPlayersScreen"):null;if(layer&&layer.classList&&typeof layer.classList.contains==="function"&&!layer.classList.contains("hidden"))return true;if(typeof root.getActiveScreenName!=="function")return true;const screen=root.getActiveScreenName();return !screen||screen==="mainMenu";}catch(_error){return true;}}
107:   const pairCodeExpiryTried=new Set();
108:   async function pairReadCodeExpiry(context,rivalryId){if(pairCodeExpiry.rivalryId===rivalryId||pairCodeExpiryTried.has(rivalryId))return;pairCodeExpiryTried.add(rivalryId);try{const sdk=context.services.firestoreSdk,ref=sdk.doc(context.services.firestore,"rivalries",rivalryId,"invites",rivalryId),value=await sdk.runTransaction(context.services.firestore,async transaction=>{const snapshot=await transaction.get(ref);return snapshot.exists()?snapshot.data():null;});if(!pairIsEnvelopeValue(value,"invite",rivalryId)||value.data?.createdByAccountId!==context.accountId)return;/* a code that is no longer open counts as expired */pairRememberCodeExpiry(rivalryId,value.data?.state==="open"?pairTimestampMillis(value.data.expiresAt):0);}catch(_error){}}
109:   // BH-11 (#3): CREATE and JOIN are single-flight. A refresh from the online event or the identity sidecar waits for the
110:   // running action instead of clearing busy and re-enabling JOIN while the first redeem is still in flight.
```
### lines 131-131
```javascript
131:   function pairSetState(next){state=pairFreezeDeep(pairHeldIfEnded({...state,...next}));pairRememberActiveShell();/* Phoenix W5: a new Showdown's rivalry clears the last one's page memory before anyone sees it (the reset above) */try{const reset=root.CareerModeShowdownReset;reset?.noteRivalry?.(state.closedRivalryId);reset?.noteRivalry?.(state.rivalryId);}catch(_error){}for(const listener of pairListeners){try{listener(state);}catch(_error){}}pairRedrawHome();pairRender();pairSyncWaitingPoll();pairContinueAfterWaitEnded();if(endedHeldNow)pairAnnounceEnded();return state;}
```
### lines 137-165
```javascript
137:   function pairWaitingKey(){const staleNikPending=state.managerRole==="playerTwo"&&pairCurrentIdentityRole()==="playerTwo";return state.connectionState==="pending-pair"&&state.capability&&state.rivalryId&&state.accountId&&!staleNikPending?`${state.accountId}|${state.rivalryId}`:"";}
138:   function pairClearWaitingTimer(){if(pairWaitTimer!==null){root.clearTimeout?.(pairWaitTimer);pairWaitTimer=null;}}
139:   /* r100 B6: the one last look is owed only for a code whose end this page knows (an open code expired, or one seen closed) */
140:   function pairWaitLastLookDue(key){return Boolean(key)&&pairWaitLastLookKey!==key&&Number.isFinite(pairCodeExpiresAt());}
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
154:          the 30 min before the look was owed. */
155:       const shown=pairWaitScreenShown();
156:       if(!shown){pairWaitLastLookUntil=0;if(Date.now()-Math.max(pairWaitSince,pairWaitStopAt())>=PAIR_WAIT_UNKNOWN_CAP_MS){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}}
157:       else if(!pairWaitLastLookUntil)pairWaitLastLookUntil=Date.now()+PAIR_WAIT_WINDOW_MS;
158:       if(shown&&Date.now()>=pairWaitLastLookUntil){pairWaitLastLookKey=key;pairClearWaitingTimer();return;}
159:       if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
160:       pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},shown?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS);pairWaitTimer?.unref?.();return;
161:     }
162:     if(pairWaitTimer!==null||typeof root.setTimeout!=="function")return;
163:     const delay=Math.max(0,Math.min(Date.now()-pairWaitSince<PAIR_WAIT_WINDOW_MS?PAIR_WAIT_FAST_MS:PAIR_WAIT_SLOW_MS,pairWaitStopAt()-Date.now()));
164:     pairWaitTimer=root.setTimeout(()=>{pairWaitTimer=null;void pairWaitingPollTick();},delay);pairWaitTimer?.unref?.();
165:   }
```
### lines 170-205
```javascript
170:   async function pairWaitingPollTick(woken=false){
171:     if(pairWaitTicking){if(woken)pairWaitWokenAgain=true;return;}
172:     /* r87 Fable F4-04: the code just expired: redraw once (Home tile and panel say so), no read; the poll then stays stopped */
173:     if(pairWaitingKey()&&Date.now()>=pairWaitStopAt()&&!pairWaitLastLookDue(pairWaitingKey())){pairSetState({});return;}
174:     let lastLook=false;pairWaitTicking=true;
175:     try{
176:       const key=pairWaitingKey();
177:       /* r100 B6 JOIN speed: a timed check stands down while the healthy listener watches the rivalry (its wake checks at once) */
178:       pairWaitWatch();const standDown=!woken&&Date.now()<pairWaitStopAt()&&Date.now()-pairWaitCheckedAt<PAIR_WAIT_BACKSTOP_MS&&pairWaitHealthy();
179:       /* FR3-03 (Fable FR3): a wake that cannot read now (a refresh is running) lets no timed check stand down: the next one reads.
180:          FX4-03: any wake does (one skipped because the waiting screen is not shown, too); a wake that reads stamps it again below */
181:       if(woken)pairWaitCheckedAt=0;
182:       if(key&&!standDown&&!state.busy&&!pairInitializePromise&&pairWaitScreenShown()&&(Date.now()<pairWaitStopAt()||pairWaitLastLookDue(key))&&root.CareerModeSparkPrivatePairing?.getState?.()?.registered===true){
183:         pairWaitCheckedAt=Date.now();
184:         /* r100 B6: past the code's end this is the one last look. FR3-01: it is used up once its read has answered; a read that
185:            fails is tried again on the next check while the look's window lasts */
186:         if(Date.now()>=pairWaitStopAt())lastLook=true;
187:         // Same read as CHECK STATUS (pair link + rivalry); the panel is only re-rendered when the connection changed.
188:         // r87 Fable F3-04: only these two documents are read fresh, never every read of the page.
189:         const context=await pairResolveContext(),budget=root.CareerModeFirestoreBudget;if(typeof budget?.wantFresh==="function"){for(const ref of [pairLinkReference(context),pairRivalryReference(context,state.rivalryId)])if(typeof ref?.path==="string"&&ref.path)budget.wantFresh(ref.path);}
190:         const link=await pairReadPairLink(context);
191:         if(lastLook)pairWaitLastLookKey=key;
192:         if(pairWaitingKey()===key&&(!link||link.rivalryId!==state.rivalryId||link.connectionState!==state.connectionState)){
193:           await pairInitialize({force:true});
194:           // r79: Nik joined the very rivalry this device was waiting on, so Daniel goes on into the Showdown by himself.
195:           if(state.connectionState==="active"&&state.status==="paired"&&`${state.accountId}|${state.rivalryId}`===key){/* r79 PR3: a real first pairing: Daniel writes his partner record (this read just saw the rivalry ACTIVE with Nik in playerTwo; the write re-reads it) alongside the auto-continue, so the continue is never delayed by it. */const recording=pairRecordRealPairing(state.rivalryId,"playerOne");await pairAutoContinueAfterConnect();await recording;}
196:         }
197:       }
198:     }catch(_error){/* r100 B6 JOIN speed: a check that failed lets no timed check stand down */pairWaitCheckedAt=0;}
199:     finally{pairWaitTicking=false;}
200:     /* r100 B6: after the last look a code still waiting is drawn as expired (as the stop's redraw did) */
201:     if(lastLook&&pairWaitingKey()){pairSetState({});return;}
202:     /* r100 B6 JOIN speed: a wake that came while this check ran is answered now, not on the next timed check */
203:     if(pairWaitWokenAgain){pairWaitWokenAgain=false;if(pairWaitingKey()){pairClearWaitingTimer();void pairWaitingPollTick(true);return;}}
204:     pairSyncWaitingPoll();
205:   }
```

(End of packet FY3. Answer with the report only.)

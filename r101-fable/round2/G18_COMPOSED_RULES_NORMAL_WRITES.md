# Fable 5.2 bounded hunt G18: Composed Firestore Rules: every normal write is accepted, well under the limits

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
The deployed Rules are firestore.spark.rules with the production fragments composed in (scripts/build-production-firestore-rules.mjs, then the persistent-pair injection). A write is refused when any rule fails, when it evaluates more than 1,000 expressions, or when it needs more than 10 document reads (get/exists; 20 for a transaction or batch). A refusal in normal play blocks a step for good: the phone retries and is refused again ("three-row LOCK"-style traps: a write that passes with 1-2 rows and fails with 3 because of a list check, a size bound or the expression count).
This packet holds the shared helpers every game write runs (write authority, entitlement, the paired rivalry) and the heaviest update rules of each step. It is a Rules-only hunt: judge each rule against what a normal phone writes (described in the questions).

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
- Then one block per finding: ID (G18-01, G18-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.

## The questions, in priority order
1. **Limits.** For the heaviest normal writes here (a Transfer War private update with 3 guesses and 3 signings, a squad sheet create with 15 players, a season commit acknowledgement, the Terminal Close atomic close at season 10), count the document reads (get/exists, including those inside the shared write-authority helpers) and estimate the expressions. Can any normal write pass 10 reads or come near 1,000 expressions?
2. **Row-count traps.** Is there any list, map or count check that accepts the first rows and refuses a later one a normal player can reach (3 signings, 3 guesses, signings with the same name, 7 Chamber Men kicks, 2 Prime Pack chips, 15 squad players, season 10 of 10)?
3. **Order traps.** Can a normal sequence write a document the Rules expect to be written later (or the reverse): a lock before the phase moves, an acknowledgement before the commit, a squad sheet before the spin mark, a resend of a write that already landed (same operationId)?
4. **Write authority.** Can `ssjrActorWriteAuthorityValid` / `ssjrWriteAuthorityValid` refuse the manager's live device in normal play (session rotated by a reconnect, the 4-hour session near its end, a phone clock minutes off against `request.time`)?
5. **Exact keys.** Do the exact-key checks (`*ExactKeys`) match every field a normal write sends, including optional ones (Europa League false or missing, a Sacked tick, an empty signing list)?

## Known (do not report)
- FR5-02: an omitted primePack is accepted only from a modified app (out of scope); closing it would add a billed get per publish (not wanted).
- FR5-x teamCount: pinned to the create-only league projection and checked in [18,20] (NOT A BUG). FR4-cc1: the score bounds match everywhere (NOT A BUG).
- FR3-07: rivalry.createdAt is the device clock; a phone more than 5 minutes slow is refused at session create (design limit, P3).
- PP-01: per-guess evidence on the Prime Pack record would need a Rules change (P3, after launch).
- FZ1-03: a Chamber Men transaction refused for permission (late) ends the locked letter so the '-' goes next (FIXED #1685).
- Pairing Rules (persistent-pair fragment) are hunted in G10.
- Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.
- Any "(by design)" line above is Nik's decision; report it only if the code does something other than what it says.

## Files

## FILE: firestore.shared-setup-production.fragment.rules (338 lines in total)
### lines 6-109
```
6:     function ssjrExactPairedRivalry(rivalryId) {
7:       let root = get(/databases/$(database)/documents/rivalries/$(rivalryId));
8:       let data = root.data.data;
9:       return ssjrValidRivalryId(rivalryId)
10:         && root.data.objectType == 'rivalry'
11:         && root.data.objectId == rivalryId
12:         && root.data.lifecycleState == 'live'
13:         && data.connectionState == 'active'
14:         && data.authorizedAccountIds is list
15:         && data.authorizedAccountIds.size() == 2
16:         && data.authorizedAccountIds[0] != data.authorizedAccountIds[1]
17:         && data.managerSlots is list
18:         && data.managerSlots.size() == 2
19:         && data.managerSlots[0].slotId == 'playerOne'
20:         && data.managerSlots[1].slotId == 'playerTwo'
21:         && data.managerSlots[0].accountId != data.managerSlots[1].accountId
22:         && validProfileId(data.managerSlots[0].profileId)
23:         && validProfileId(data.managerSlots[1].profileId)
24:         && validSaveId(data.managerSlots[0].saveId)
25:         && validSaveId(data.managerSlots[1].saveId)
26:         && data.managerSlots[0].entitlementState == 'active'
27:         && data.managerSlots[1].entitlementState == 'active'
28:         && data.managerSlots[0].accountId in data.authorizedAccountIds
29:         && data.managerSlots[1].accountId in data.authorizedAccountIds
30:         && activeAccount(data.managerSlots[0].accountId)
31:         && activeAccount(data.managerSlots[1].accountId);
32:     }
33:     // r84 trim: a shared read needs only the live paired rivalry that lists the signed-in account (one lookup). The two
34:     // account documents are not looked up again: no client can change their status (account update is denied) and the Spark
35:     // app ships no account deletion flow; Session start and Shared Setup open still check both (lazy enforcement).
36:     function ssjrEntitled(rivalryId) {
37:       return ssjrValidRivalryId(rivalryId) && livePairedRivalryMember(rivalryId);
38:     }
39:     function ssjrActorRole(rivalryId) {
40:       return ssjrRivalryData(rivalryId).managerSlots[0].accountId == request.auth.uid ? 'playerOne' : 'playerTwo';
41:     }
42: 
43:     // Shared write authority is evaluated once per write. Only the exact
44:     // account/device/rivalry/session facts required by these namespaced ledgers are
45:     // rechecked so the production Rules remain under Firestore's expression ceiling.
46:     // Audit R84 F01/F02 (r85): every shared write looks up four documents: the rivalry, the named Session, the ACTING account
47:     // and the acting device. The r84 trim (rivalry + session only) let a deletion-pending account, or a revoked or
48:     // unregistered device, keep writing through a direct request. The partner account is not looked up on every write (no
49:     // client can change account status and the app ships no deletion flow; both accounts are checked at Session start and
50:     // Shared Setup open). Reads stay membership-only (ssjrEntitled), by decision: a lookup on every listener read would cost
51:     // hundreds of billed reads a season on the Spark limit.
52:     // ssjrActorWriteAuthorityValid holds the actor/Session/device/account facts. Season Commit calls it directly because its
53:     // create validator already sits near the 1,000-expression ceiling; every other shared write calls ssjrWriteAuthorityValid,
54:     // which adds the manager-pair shape checks on the same rivalry document (no extra lookup).
55:     function ssjrActorWriteAuthorityValid(rivalryId, deviceId, sessionId) {
56:       let actor = request.auth.uid;
57:       let rivalryRoot = get(/databases/$(database)/documents/rivalries/$(rivalryId));
58:       let rivalry = rivalryRoot.data.data;
59:       let actorAccount = get(/databases/$(database)/documents/accounts/$(actor));
60:       let device = get(/databases/$(database)/documents/accounts/$(actor)/devices/$(deviceId));
61:       let session = get(/databases/$(database)/documents/rivalries/$(rivalryId)/sessions/$(sessionId));
62:       let sessionData = session.data.data;
63:       return signedIn()
64:         && ssjrValidRivalryId(rivalryId)
65:         && ssjrValidDeviceId(deviceId)
66:         && validSessionId(sessionId)
67:         && rivalryRoot.data.lifecycleState == 'live'
68:         && rivalry.connectionState == 'active'
69:         && actor in rivalry.authorizedAccountIds
70:         && actorAccount.data.data.status == 'active'
71:         && device.data.objectId == deviceId
72:         && device.data.data.state == 'active'
73:         && session.data.objectId == sessionId
74:         && sessionData.rivalryId == rivalryId
75:         && sessionData.state == 'active'
76:         && sessionData.memberAccountIds is list
77:         && sessionData.memberAccountIds.size() == 2
78:         && rivalry.authorizedAccountIds[0] in sessionData.memberAccountIds
79:         && rivalry.authorizedAccountIds[1] in sessionData.memberAccountIds
80:         && sessionData.expiresAt is timestamp;
81:     }
82:     function ssjrWriteAuthorityValid(rivalryId, deviceId, sessionId) {
83:       let rivalry = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data;
84:       let slot0AccountId = rivalry.managerSlots[0].accountId;
85:       let slot1AccountId = rivalry.managerSlots[1].accountId;
86:       return ssjrActorWriteAuthorityValid(rivalryId, deviceId, sessionId)
87:         && rivalry.authorizedAccountIds is list
88:         && rivalry.authorizedAccountIds.size() == 2
89:         && rivalry.authorizedAccountIds[0] != rivalry.authorizedAccountIds[1]
90:         && rivalry.managerSlots is list
91:         && rivalry.managerSlots.size() == 2
92:         && rivalry.managerSlots[0].slotId == 'playerOne'
93:         && rivalry.managerSlots[1].slotId == 'playerTwo'
94:         && slot0AccountId != slot1AccountId
95:         && rivalry.managerSlots[0].entitlementState == 'active'
96:         && rivalry.managerSlots[1].entitlementState == 'active'
97:         && slot0AccountId in rivalry.authorizedAccountIds
98:         && slot1AccountId in rivalry.authorizedAccountIds;
99:     }
100:     // r84 trim: both manager accounts are checked once per Showdown, when the Shared Setup is opened (plus at every Session
101:     // start), instead of on every save: a deleted or deletion-pending account cannot start a new Showdown.
102:     function ssjrBothAccountsActive(rivalryId) {
103:       let slots = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data.data.managerSlots;
104:       return get(/databases/$(database)/documents/accounts/$(slots[0].accountId)).data.data.status == 'active'
105:         && get(/databases/$(database)/documents/accounts/$(slots[1].accountId)).data.data.status == 'active';
106:     }
107:     function ssjrSessionHostIsActor(rivalryId, sessionId) {
108:       return get(/databases/$(database)/documents/rivalries/$(rivalryId)/sessions/$(sessionId)).data.data.hostAccountId == request.auth.uid;
109:     }
```

## FILE: firestore.transfer-challenge-production.fragment.rules (475 lines in total)
### lines 29-45
```
29:     function ssjrTransferPrerequisites(rivalryId, seasonNumber) {
30:       let setup = ssjrTransferSetup(rivalryId);
31:       let career = ssjrTransferCareer(rivalryId);
32:       return setup.revision == 6
33:         && setup.phase == 'SHOWDOWN_CONFIRMED'
34:         && setup.totalSeasons in [1,3,5,10]
35:         && seasonNumber >= 1
36:         && seasonNumber <= setup.totalSeasons
37:         && career.setupRevision == 6
38:         && career.totalSeasons == setup.totalSeasons
39:         && career.revision == 2
40:         && career.phase == 'CAREER_START_READY'
41:         && career.acknowledgedRoles is list
42:         && career.acknowledgedRoles.size() == 2
43:         && 'playerOne' in career.acknowledgedRoles
44:         && 'playerTwo' in career.acknowledgedRoles;
45:     }
```
### lines 217-340
```
217:     function ssjrTransferGuessRowValid(value) {
218:       return value is map
219:         && value.keys().hasOnly(['slot','type','valueId'])
220:         && value.slot is int
221:         && value.slot >= 1
222:         && value.slot <= 3
223:         && (value.type == 'league' || value.type == 'nationality')
224:         && ssjrTransferValidOptionId(value.valueId)
225:         && ((value.type == 'league' && ssjrTransferCatalogLeagueId(value.valueId))
226:           || (value.type == 'nationality' && ssjrTransferCatalogNationalityId(value.valueId)));
227:     }
228:     // R93-07 (hunt T2-1): three rows picked from the name list (overall + position + playerId each) took LOCK MY SIGNINGS past the
229:     // 1,000-expression limit. Same checks, cheaper form: an absent optional key reads as an in-range default (one lookup, one let),
230:     // a key that is present still has to be an int in range (overall 30..99, playerId 1..999999) or one of the 15 positions;
231:     // null, a float, a string or an unknown position is refused as before. The position list is one anchored regex (a list
232:     // literal costs one expression per item); the catalog regexes alone check the ids (they are a subset of the option ids).
233:     function ssjrTransferSigningRowValid(value) {
234:       let overall = value.get('overall', 30);
235:       // r91 (2.4.0): the SoFIFA id of a player picked from the Transfer War autocomplete (optional; a typed name has none).
236:       let playerId = value.get('playerId', 1);
237:       let position = value.get('position', 'GK');
238:       return value is map
239:         && value.keys().hasOnly(['slot','name','leagueId','nationalityId','overall','position','playerId'])
240:         && overall is int && overall >= 30 && overall <= 99
241:         && playerId is int && playerId >= 1 && playerId <= 999999
242:         && position.matches('^(GK|RB|RWB|CB|LB|LWB|CDM|CM|CAM|RM|LM|RW|LW|CF|ST)$')
243:         && value.slot is int
244:         && value.slot >= 1
245:         && value.slot <= 3
246:         && ssjrTransferValidSigningName(value.name)
247:         && ssjrTransferCatalogLeagueId(value.leagueId)
248:         && ssjrTransferCatalogNationalityId(value.nationalityId);
249:     }
250:     function ssjrTransferGuessesValid(value) {
251:       return value is list
252:         && value.size() <= 3
253:         && (value.size() < 1 || ssjrTransferGuessRowValid(value[0]))
254:         && (value.size() < 2 || (ssjrTransferGuessRowValid(value[1]) && value[1].slot != value[0].slot))
255:         && (value.size() < 3 || (ssjrTransferGuessRowValid(value[2]) && value[2].slot != value[0].slot && value[2].slot != value[1].slot));
256:     }
257:     function ssjrTransferSigningsValid(value) {
258:       return value is list
259:         && value.size() <= 3
260:         && (value.size() < 1 || ssjrTransferSigningRowValid(value[0]))
261:         && (value.size() < 2 || (ssjrTransferSigningRowValid(value[1]) && value[1].slot != value[0].slot))
262:         && (value.size() < 3 || (ssjrTransferSigningRowValid(value[2]) && value[2].slot != value[0].slot && value[2].slot != value[1].slot));
263:     }
264:     // JOB-1051: a role document written by r66 has no salt keys; a salted one has both (each null or 64 lowercase hex). Never only one.
265:     function ssjrTransferPrivateExactKeys(root) {
266:       return root.keys().hasOnly([
267:         'schemaVersion','objectType','rivalryId','seasonNumber','managerRole','guesses','signings',
268:         'guessLockedAt','signingLockedAt','activeSessionId','updatedAt','updatedByDeviceId',
269:         'guessSalt','signingSalt'
270:       ])
271:         && (root.keys().hasAll(['guessSalt','signingSalt']) || !root.keys().hasAny(['guessSalt','signingSalt']));
272:     }
273:     function ssjrTransferPrivateBase(root, rivalryId, transferId, managerRole) {
274:       return ssjrTransferPrivateExactKeys(root)
275:         && root.schemaVersion == 1
276:         && root.objectType == 'sharedTransferChallengeRole'
277:         && root.rivalryId == rivalryId
278:         && ssjrTransferSeasonMatches(transferId, root.seasonNumber)
279:         && root.managerRole == managerRole
280:         && managerRole == ssjrActorRole(rivalryId)
281:         && ssjrTransferGuessesValid(root.guesses)
282:         && (root.signings == null || ssjrTransferSigningsValid(root.signings))
283:         && root.guessLockedAt is timestamp
284:         && (root.signingLockedAt == null || root.signingLockedAt is timestamp)
285:         && root.updatedAt == request.time
286:         && ssjrWriteAuthorityValid(rivalryId, root.updatedByDeviceId, root.activeSessionId);
287:     }
288:     function ssjrTransferPublicAfter(rivalryId, transferId) {
289:       return getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)/transferChallenges/$(transferId)).data;
290:     }
291:     function ssjrTransferPrivateCreateValid(rivalryId, transferId, managerRole) {
292:       let after = request.resource.data;
293:       let public = ssjrTransferPublicAfter(rivalryId, transferId);
294:       let i = public.revision - 1;
295:       return ssjrTransferPrivateBase(after, rivalryId, transferId, managerRole)
296:         && after.signings == null
297:         && after.signingLockedAt == null
298:         && ssjrTransferValidSalt(after.get('guessSalt', null))
299:         && after.get('signingSalt', null) == null
300:         && after.guessLockedAt == request.time
301:         && public.operationTypes[i] == 'lock-guesses'
302:         && public.actorRoles[i] == managerRole
303:         && managerRole in public.guessLockedRoles
304:         && public.activeSessionId == after.activeSessionId
305:         && public.updatedByDeviceId == after.updatedByDeviceId
306:         && public.updatedAt == request.time;
307:     }
308:     // R93-07: one diff instead of an exact key list plus seven equalities. The stored document was created with exact keys
309:     // (ssjrTransferPrivateBase), so a lock may change or add only these keys; schemaVersion, objectType, rivalryId,
310:     // seasonNumber, managerRole, guesses and guessLockedAt stay exactly as stored. guessSalt may only appear as null on an
311:     // r66 document (the equality below), and the salt keys stay both-or-neither.
312:     function ssjrTransferPrivateUpdateValid(rivalryId, transferId, managerRole) {
313:       let before = resource.data;
314:       let after = request.resource.data;
315:       let public = ssjrTransferPublicAfter(rivalryId, transferId);
316:       let i = public.revision - 1;
317:       return after.diff(before).affectedKeys().hasOnly(['signings','signingLockedAt','signingSalt','guessSalt','updatedAt','updatedByDeviceId','activeSessionId'])
318:         && (after.keys().hasAll(['guessSalt','signingSalt']) || !after.keys().hasAny(['guessSalt','signingSalt']))
319:         && managerRole == before.managerRole
320:         && managerRole == ssjrActorRole(rivalryId)
321:         && after.get('guessSalt', null) == before.get('guessSalt', null)
322:         && before.get('signingSalt', null) == null
323:         && ssjrTransferValidSalt(after.get('signingSalt', null))
324:         && before.signings == null
325:         && before.signingLockedAt == null
326:         && ssjrTransferSigningsValid(after.signings)
327:         && after.signingLockedAt == request.time
328:         && after.updatedAt == request.time
329:         // Codex R87-E-04: three r87 signing rows (overall + position) took the full check past the 1,000-expression limit,
330:         // so a normal three-signing lock was denied. The linked public ledger write in the same transaction (updatedAt ==
331:         // request.time, same session and device, this role as the actor) already runs the full ssjrWriteAuthorityValid pair
332:         // envelope; this private half keeps the actor, account, device and ACTIVE-session checks, as season commits do.
333:         && ssjrActorWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId)
334:         && public.operationTypes[i] == 'lock-signings'
335:         && public.actorRoles[i] == managerRole
336:         && managerRole in public.signingLockedRoles
337:         && public.activeSessionId == after.activeSessionId
338:         && public.updatedByDeviceId == after.updatedByDeviceId
339:         && public.updatedAt == request.time;
340:     }
```
### lines 451-474
```
451: // SSJR_TRANSFER_CHALLENGE_MATCH_BEGIN
452:       match /transferChallenges/{transferId} {
453:         allow get: if ssjrEntitled(rivalryId);
454:         allow list, delete: if false;
455:         allow create: if ssjrTransferValidCreate(rivalryId, transferId);
456:         allow update: if ssjrTransferValidUpdate(rivalryId, transferId);
457:         // R87 roulette marks (RT5-FLOW-02): a member's own pre-window mark, and START from a document holding both marks.
458:         allow create: if ssjrTransferSpinCreate(rivalryId, transferId);
459:         allow update: if ssjrTransferSpinUpdate(rivalryId, transferId) || ssjrTransferStartAfterSpins(rivalryId, transferId);
460: 
461:         // F2-02: the durable record of both marks, written once by START.
462:         match /roulette/{docId} {
463:           allow get: if ssjrEntitled(rivalryId);
464:           allow list, update, delete: if false;
465:           allow create: if ssjrTransferRouletteRecordCreate(rivalryId, transferId, docId);
466:         }
467: 
468:         match /roles/{managerRole} {
469:           allow get: if ssjrTransferPrivateReadable(rivalryId, transferId, managerRole);
470:           allow list, delete: if false;
471:           allow create: if ssjrTransferPrivateCreateValid(rivalryId, transferId, managerRole);
472:           allow update: if ssjrTransferPrivateUpdateValid(rivalryId, transferId, managerRole);
473:         }
474:       }
```

## FILE: firestore.season-results-production.fragment.rules (451 lines in total)
### lines 15-59
```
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
```
### lines 258-273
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
```
### lines 339-358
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
```
### lines 384-450
```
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
```

## FILE: firestore.season-commit-production.fragment.rules (210 lines in total)
### lines 116-195
```
116:     function ssjrCommitValidUpdate(rivalryId, seasonId) {
117:       let before = resource.data;
118:       let after = request.resource.data;
119:       let role = ssjrActorRole(rivalryId);
120:       let i = before.revision;
121:       return ssjrCommitExactKeys(after)
122:         && before.schemaVersion == 1
123:         && before.objectType == 'sharedSeasonCommit'
124:         && before.rivalryId == rivalryId
125:         && before.runtimeRevision == '1.9.1-r10'
126:         && before.phase == 'COMMITTED'
127:         && before.revision >= 1
128:         && before.revision <= 2
129:         && after.schemaVersion == 1
130:         && after.objectType == 'sharedSeasonCommit'
131:         && after.rivalryId == rivalryId
132:         && after.runtimeRevision == '1.9.1-r10'
133:         && after.seasonNumber == before.seasonNumber
134:         && ssjrCommitSeasonMatches(seasonId, after.seasonNumber)
135:         && after.resultsRevision == before.resultsRevision
136:         && after.results == before.results
137:         && after.revision == before.revision + 1
138:         && ((after.revision < 3 && after.phase == 'COMMITTED') || (after.revision == 3 && after.phase == 'ACKNOWLEDGED'))
139:         && after.operationIds is list
140:         && after.operationIds.size() == after.revision
141:         && after.operationHashes is list
142:         && after.operationHashes.size() == after.revision
143:         && after.baseRevisions is list
144:         && after.baseRevisions.size() == after.revision
145:         && after.actorRoles is list
146:         && after.actorRoles.size() == after.revision
147:         && after.acknowledgedRoles is list
148:         && after.acknowledgedRoles.size() == after.revision - 1
149:         && ssjrCommitPrefixPreserved(before, after)
150:         && !(role in before.acknowledgedRoles)
151:         && ssjrCommitValidOperationId(after.operationIds[i])
152:         && after.operationIds[i] != before.operationIds[0]
153:         && (i < 2 || after.operationIds[i] != before.operationIds[1])
154:         && ssjrCommitValidHash(after.operationHashes[i])
155:         && after.baseRevisions[i] == before.revision
156:         && after.actorRoles[i] == role
157:         && after.acknowledgedRoles[i - 1] == role
158:         && after.acknowledgedRoles.toSet().size() == after.acknowledgedRoles.size()
159:         && after.acknowledgedRoles.toSet().hasOnly(['playerOne','playerTwo'])
160:         && after.updatedAt == request.time
161:         && ssjrActorWriteAuthorityValid(rivalryId, after.updatedByDeviceId, after.activeSessionId);
162:     }
163:     // R87 shared reads meter (B2): each phone keeps ONE small document per rivalry, rivalries/{rid}/meters/{its role}, with the
164:     // Firebase reads it was billed today (documents + Rules lookups), written once a season when it sees the season commit
165:     // ACKNOWLEDGED; the partner phone reads it once, so both phones show the same "both phones" total and seasons left.
166:     // Members of the live paired rivalry only (one lookup: the rivalry, the same as every shared read), each phone writes only
167:     // its own role's document, exact keys, bounded whole numbers (at most three season costs), no list and no delete.
168:     // A phone on an older build never writes it; nothing else reads it.
169:     function ssjrMeterCount(value, max) { return value is int && value >= 0 && value <= max; }
170:     function ssjrMeterCost(costs, index) { return costs.size() <= index || (costs[index] is int && costs[index] > 0 && costs[index] <= 100000); }
171:     function ssjrMeterValidWrite(rivalryId, managerRole) {
172:       let meter = request.resource.data;
173:       return ssjrEntitled(rivalryId)
174:         && managerRole in ['playerOne', 'playerTwo']
175:         && ssjrRivalryData(rivalryId).managerSlots[managerRole == 'playerOne' ? 0 : 1].accountId == request.auth.uid
176:         && meter.keys().hasAll(['schemaVersion','objectType','rivalryId','role','day','season','game','career','costs','updatedAt'])
177:         && meter.keys().hasOnly(['schemaVersion','objectType','rivalryId','role','day','season','game','career','costs','updatedAt'])
178:         && meter.schemaVersion == 1
179:         && meter.objectType == 'readsMeter'
180:         && meter.rivalryId == rivalryId
181:         && meter.role == managerRole
182:         && meter.day is string
183:         && meter.day.matches('^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$')
184:         && meter.season is int
185:         && meter.season >= 1
186:         && meter.season <= 10
187:         && ssjrMeterCount(meter.game, 1000000)
188:         && ssjrMeterCount(meter.career, 1000000)
189:         && meter.costs is list
190:         && meter.costs.size() <= 3
191:         && ssjrMeterCost(meter.costs, 0)
192:         && ssjrMeterCost(meter.costs, 1)
193:         && ssjrMeterCost(meter.costs, 2)
194:         && meter.updatedAt == request.time;
195:     }
```

## FILE: firestore.terminal-close-production.fragment.rules (274 lines in total)
### lines 208-232
```
208:     function ssjrTerminalValidAtomicSessionClose(rivalryId, sessionId) {
209:       let before = resource.data;
210:       let after = request.resource.data;
211:       let parentBefore = get(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
212:       let parentAfter = getAfter(/databases/$(database)/documents/rivalries/$(rivalryId)).data;
213:       return after.data.state == 'closed'
214:         && ssjrTerminalParentCloseRequested(rivalryId, sessionId)
215:         && ((after.revision == before.revision + 1) ? (signedIn()
216:         && validSessionId(sessionId)
217:         && before.data.rivalryId == rivalryId
218:         && before.data.state == 'active'
219:         && request.auth.uid in before.data.memberAccountIds
220:         && ssjrTerminalFinalEnvelopeCas(before, after, 'session', sessionId)
221:         && after.updatedByAccountId == request.auth.uid
222:         && after.data.diff(before.data).affectedKeys().hasOnly(['state','lastActivityAt'])
223:         && after.data.state == 'closed'
224:         && after.data.lastActivityAt == after.updatedAt
225:         && freshSessionActivity(after.data.lastActivityAt)
226:         && parentBefore.data.connectionState == 'active'
227:         && parentAfter.data.connectionState == 'closed'
228:         && parentAfter.data.terminalClose.sessionId == sessionId
229:         && parentAfter.data.terminalProgress.closedSessionRevision == after.revision
230:         && parentAfter.updatedByAccountId == request.auth.uid
231:         && parentAfter.updatedByDeviceId == after.updatedByDeviceId) : false);
232:     }
```

(End of packet G18. Answer with the report only.)

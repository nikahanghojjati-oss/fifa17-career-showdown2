"""Build the r100 Fable FIX-CHECK packets FX1-FX4 and the final round FY1-FY3 (3.0.0 Phoenix), one per fix PR set.

Usage: python3 r100-fable/fixcheck/build_fx.py <gameplay checkout (any SHA; heads are fetched)> <out dir> [FX1 FY2 ...]

Each packet: house text, the Fable finding as confirmed in the ledger, the PR diff of the
product files, and the whole functions around every changed line at the PR head (real
line numbers). Pinned to each PR's head SHA at build time (printed, and written into the packet).
"""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import excerpt

REPO_DIR, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])  # e.g. FY1 FY2 FY3
GH = "nikahanghojjati-oss/fifa17-career-showdown2"
LEDGER = "/mnt/project-files/gameplay/r100/fable/FINDINGS_LEDGER.md"
PRODUCT = re.compile(r'^(js/|service-worker\.js$|index\.html$|firestore[^/]*\.rules$|css/)')

PACKETS = [
 dict(code="FX1", slug="RESUME_UNREAD_SEASON", prs=[1671], ids=["FR2-01"],
  title="Resume never opens Career Start after a failed season read (FR2-01)",
  near="the reload / CONTINUE SHOWDOWN / fresh-phone resume paths, `leaveIfEnded`, the Champion paths, the season-1 entry",
  extra={(1671, "js/productionSharedJourneyEntry.js"): ["seasonResultsRoute", "afterSeasonResults", "leaveIfEnded", "land", "landDeferred", "enterAfterResume", "enterFailed", "openSharedExperience"],
         (1671, "js/productionSharedMultiSeasonProgression.js"): ["L10-16", "pmspSharedMarker", "pmspRequest", "pmspRefreshNow", "pmspRefresh", "pmspResumeFromAuthority", "L286-287"]}),
 dict(code="FX2", slug="CHAMBER_MEN_SENDS", prs=[1673], ids=["FR7-01", "FR7-02", "FR7-03", "FR7-04"],
  title="Chamber Men sends never hang, never step back, keep their clock (FR7-01..04)",
  near="turn order, one letter per kick, the 14.6 s miss deadline, the W8 bridge reads, the visibility resync, LOCK IN taps"),
 dict(code="FX3", slug="NO_OLD_CLUBHOUSE_PICTURES", prs=[1677], ids=["FR8-03"],
  title="The service worker never keeps an old clubhouse picture after an update (premium only)",
  near="offline play and the offline pack, rollback (forced revision), navigations, the shell install, every cache lookup key",
  known=["The runtime revision strings (2.12.0-r99 / 2.11.0-r98) are bumped to the 3.0.0 values in the release commit.", "The long SHELL_PATHS and OFFLINE_PACK_PATHS file lists (lines 125-401 and 411-442) are not shown: they are plain path strings."],
  extra={(1677, "service-worker.js"): ["L1-124", "L402-640"]}),
 dict(code="FX4", slug="END_OF_SHOWDOWN_AND_PAIRING_WAITS", prs=[1674, 1678], ids=["FR4-01", "FR4-02", "FR4-03", "FR4-04", "FR3-01", "FR3-02", "FR3-03", "FR3-04"],
  title="End of Showdown and pairing-wait fixes (FR4-01..04, FR3-01..03)",
  near="Terminal Close once and its published state, START after an early end, Final Winner, Daniel's code wait, Nik's JOIN, Remote Joining's join/offer waits, CONTINUE CAREER"),
 # Final round (2026-11-30): fixes of the FX findings.
 dict(code="FY1", slug="CLOSED_SHOWDOWN_FAILED_READ", prs=[1682], ids=["FX1-02"],
  title="A Showdown closed under a failed season read opens its Champion screen, not GET READY (FX1-02)",
  near="the FR2-01 fix it sits on (a failed read in season 2+ still never opens Career Start), `leaveIfEnded`, `enterAfterResume`, an ended-early Showdown going Home",
  extra={(1682, "js/productionSharedJourneyEntry.js"): ["resumeAcceptedSeason", "showdownClosedNow", "openClosedShowdown", "leaveIfEnded", "enterAfterResume", "enterFailed", "openSharedExperience"]}),
 dict(code="FY2", slug="CHAMBER_MEN_SENDS_2", prs=[1683], ids=["FX2-01", "FX2-02", "FX2-03"],
  title="Chamber Men sends: the late resync rebuilds the clock, the bridge runs under a pending write, one letter per kick (FX2-01..03)",
  near="the FR7-01..04 fixes (#1673) these sit on, turn order, the 14.6 s miss deadline, the W8 bridge reads, LOCK IN taps",
  extra={(1683, "js/chamberMenStep.js"): ["cmsNow", "cmsSendOnce", "cmsSendPlain"],
         (1683, "js/productionSharedTransferChallenge.js"): ["pstcAuthoritativeNow", "pstcEnsureServerClock", "L714-716"]}),
 dict(code="FY3", slug="PAIR_WAIT_LAST_LOOK", prs=[1684], ids=["FX4-02 (a)", "FX4-03 pair"],
  title="Pair wait: the last look's 30 minutes count from when it came due; a skipped wake lets the next check read (FX4-02a, FX4-03)",
  near="the FR3-01..03 fixes (#1678) these sit on, Daniel's code wait, Nik's JOIN, the hidden no-read checks, the 30 s backstop",
  extra={(1684, "js/persistentNikDanielPair.js"): ["L84-110", "pairSetState", "pairWaitingKey", "pairWaitLastLookDue"]}),
 # FZ (2026-11-30 22:12 UTC): fix of the FY2 findings.
 dict(code="FZ1", slug="CHAMBER_MEN_SENDS_3", prs=[1685], ids=["FY2-01", "FY2-02", "FY2-03"], compact_diff=True,
  title="Chamber Men: the clock after two returns, the held letter let go once answered and kept across BACK (FY2-01..03)",
  near="the FR7 / FX2 fixes (#1673, #1683) these sit on, turn order, one letter per kick and the Rules' late '-' rule, the 14.6 s miss deadline, the W8 bridge reads, LOCK IN taps, BACK and running the step again",
  extra={(1685, "js/chamberMenStep.js"): ["L10-31", "cmsNow", "cmsSendOnce", "cmsSendPlain", "cmsRunNow"],
         (1685, "firestore.season-results-production.fragment.rules"): ["ssjrChamberShape", "ssjrChamberUpdateValid"],
         (1685, "js/productionSharedTransferChallenge.js"): ["pstcAuthoritativeNow", "pstcEnsureServerClock", "L714-716"]}),
 # FZ2 (2026-11-30 23:20 UTC, Nik has $3 left): only the FZ1 fixes on #1685 since dcbde15e. Set ids once the ledger has the FZ1 rows.
 dict(code="FZ2", slug="CHAMBER_MEN_FZ1_FIXES", prs=[1685], since="dcbde15e9b12663db21176979ff7e4dec1766d66", ids=["FZ1-01", "FZ1-02", "FZ1-03", "FZ1-04", "FY2-01", "FY2-02", "FY2-03"], compact_diff=True, minus_only=True, max_fn=60, pad=3, lead_cap=2, ledger_sections=["## FZ1 "],
  title="Chamber Men: one locked letter per kick and one page-level time check (cmsTimeCheck) close FZ1-01..04; FY2-01..03 must stay closed",
  near="turn order, one letter per kick, the 14.6 s miss deadline and the Rules' 16.6 s late '-', the W8 bridge reads, the visibility resync, LOCK IN taps, BACK"),
 # FZ3 (2026-11-30 23:56 UTC, last and shortest): #1685 fedc326d..aca42f30, the FZ2 fixes.
 dict(code="FZ3", slug="CHAMBER_MEN_FZ2_FIXES", prs=[1685], since="fedc326dc60b591500f5a813deba6814d23a8a9a", ids=[], extra_only=True, numbered_diff=True, ledger_sections=["## FZ2 "], ledger_cut_after=True,
  title="Chamber Men: page-level time checks, one visibility listener, the lock released on the server's yes (FZ2-01..04)",
  near="the FZ1 / FY2 fixes this delta sits on, LOCK IN taps, BACK and TRY AGAIN, END SHOWDOWN and a new Showdown",
  known=["Ask only: are FZ2-01..04 closed, and does this delta break anything nearby.", "Listed for after 3.0: a check let go after CHECK_KEEP_MS that lands later is not followed by a screen opened after the drop (OR-5); sel stays null when the clock locks '-' (OR-1)."],
  extra={}),
 # FZ4 (2026-12-01 00:07 UTC): the FZ3-01 one-liner on #1685 since aca42f30. Set since/ledger once the new head lands.
 dict(code="FZ4", slug="CHAMBER_MEN_FZ3_FIX", prs=[1685], since="aca42f30d181a3a7ddd2c724f772b6219e4d03af", ids=[], short_house=True, lead_cap=0, diff_ctx=5, numbered_diff=True, ledger_sections=["## FZ3 "], ledger_cut_after=True,
  ask="(1) Is FZ3-01 closed on every path, including a page that loads hidden (the tab opened in the background)? (2) Does the change break anything nearby (an instant '-', a stuck hold, an extra check or read, BACK / TRY AGAIN)?",
  title="Chamber Men: cmsSlept after a hidden load or return (FZ3-01)", near="",
  extra_only=True, extra={(1685, "js/chamberMenStep.js"): ["L489-500", "L690-695"]}),
]

SHORT_HOUSE = """You are an independent red-team reviewer checking a one-line FIX. Read only the code below; change nothing.

Game: a private two-player FIFA 17 career "Showdown" (Daniel and Nik, one phone each, one Firestore on the Spark free tier: every read counts). Chamber Men is a turn-by-turn penalty shootout: each kick has a server-time clock; a letter that misses it is the timeout '-'. Phoenix bar: reloads, sleep, hidden tabs, offline, BACK / TRY AGAIN must never break a Showdown, send an instant '-', or add a tap or dialog. Out of scope: modified apps, old saves or versions.

Answer exactly: {ASK}
Label any new finding TRACED or UNSURE (say what you could not see) with severity P0-P3, what the player sees, the sequence, file:line + quote, and a one-line fix idea. At most 3. Try to refute each first.

Report: first line VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head. Then one line per finding ID (CLOSED/OPEN + one-sentence reason), then new findings ({JOB}-01...), then what you could not check.
"""

HOUSE = """You are an independent red-team reviewer checking a FIX. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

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
2. **Did the fix break anything nearby?** In particular: a new stuck or looping state, a tap that now lands twice or never, extra Firebase reads in normal play (give the count per season), a mixed-versions route, the Reus Gate (a cover that stays up or drops onto the wrong screen), and {NEAR}.

Label each finding **TRACED** (you followed every step through the quoted code) or **UNSURE** (it depends on code not shown, or timing you could not settle; say what). Never present a guess as a bug; try to refute it first by looking for the guard that stops it. Severity: P0 a Showdown can't continue / data lost / wrong winner; P1 a step blocked until reload or worse, a tap twice or never, a private value early; P2 wrong but recovers within about a minute or with one tap; P3 cosmetic. Do not report style, naming, tests, looks, or fixes that add a dialog, warning or tap.

## Report format (plain words, one markdown answer)
- First line: VERDICT: FIX HOLDS / FIX INCOMPLETE / FIX BREAKS SOMETHING, then the head(s) you reviewed.
- One line per original finding ID: CLOSED or OPEN, with the reason in one sentence.
- Then one block per new finding: ID ({JOB}-01, {JOB}-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, the smallest fix idea. At most 5; stop at 2 TRACED P0/P1.
- Close with what you could not check because it lives outside this packet.
"""


def sh(*a):
    return subprocess.run(a, capture_output=True, text=True, check=True).stdout


def pr_info(n):
    pr = json.loads(sh('gh', 'api', f'repos/{GH}/pulls/{n}'))
    files = json.loads(sh('gh', 'api', '--paginate', f'repos/{GH}/pulls/{n}/files'))
    return pr, files


def show(sha, path):
    return subprocess.run(['git', '-C', REPO_DIR, 'show', f'{sha}:{path}'], capture_output=True, text=True, check=True).stdout


def changed_new_lines(patch):
    out, new = [], 0
    for line in patch.split('\n'):
        m = re.match(r'@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@', line)
        if m: new = int(m.group(1)); continue
        if line.startswith('+'): out.append(new); new += 1
        elif line.startswith('-'): out.append(new)  # a deletion sits before this new line
        else: new += 1
    return sorted(set(out))


def changed_added_lines(patch):
    out, new = [], 0
    for line in patch.split('\n'):
        m = re.match(r'@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@', line)
        if m: new = int(m.group(1)); continue
        if line.startswith('+'): out.append(new); new += 1
        elif not line.startswith('-'): new += 1
    return out


def enclosing(text, lines, extra=(), max_fn=260, pad=12):
    names = sorted(set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', text)))
    spans = []
    for nm in names:
        try: spans.append(excerpt.find(text, nm))
        except Exception: pass
    n = text.count('\n') + 1
    items = []
    for L in lines:
        best = None
        for a, b in spans:
            if a <= L <= b and (best is None or b - a < best[1] - best[0]): best = (a, b)
        if best is None or best[1] - best[0] > max_fn:
            best = (max(1, L - pad), min(n, L + pad))
        items.append(best)
    return excerpt.ranges(text, items + list(extra))


def ledger_rows(ids):
    rows = [l for l in open(LEDGER, encoding='utf-8').read().split('\n') if l.startswith('| ')]
    head = "| ID | Severity (Fable) | Verdict (Opus verifier) | Reason (verifier) | Fix PR |\n|---|---|---|---|---|"
    picked = [r for r in rows if any(r.startswith(f'| {i} |') for i in ids)]
    return head + "\n" + "\n".join(picked)


def lang(p):
    return 'javascript' if p.endswith('.js') else ('html' if p.endswith('.html') else '')


def build(pk):
    heads, body_prs, body_files = [], "", ""
    for n in pk['prs']:
        pr, files = pr_info(n)
        if pk.get('since'):  # only what changed on the PR since an earlier checked head
            files = json.loads(sh('gh', 'api', f"repos/{GH}/compare/{pk['since']}...{pr['head']['sha']}"))['files']
        sha = pr['head']['sha']; heads.append((n, sha))
        subprocess.run(['git', '-C', REPO_DIR, 'fetch', '-q', '--depth', '1', 'origin', sha], check=True)
        body_prs += f"- PR #{n} \"{pr['title']}\", head `{sha}`, into `{pr['base']['ref']}`.\n"
        if pk.get('since') and pk.get('numbered_diff'): body_prs += f"- Only the change since `{pk['since'][:8]}` (checked last round) is shown: its diff with {pk.get('diff_ctx', 3)} lines of context, numbered as in the file at the new head.\n"
        elif pk.get('since'): body_prs += f"- Only the change from `{pk['since']}` (the head checked last time) to `{sha}` is shown: that diff, and the changed functions in full at the new head. Everything else was checked last round.\n"
        prod = [f for f in files if PRODUCT.match(f['filename'])]
        tests = [f['filename'] for f in files if not PRODUCT.match(f['filename'])]
        if tests: body_prs += f"  (Also changes tests only, not shown: {', '.join(tests)}.)\n"
        for f in prod:
            patch = f.get('patch', '(no patch)')
            if pk.get('diff_ctx'):
                subprocess.run(['git', '-C', REPO_DIR, 'fetch', '-q', '--depth', '1', 'origin', pk['since']], check=True)
                patch = sh('git', '-C', REPO_DIR, 'diff', f"-U{pk['diff_ctx']}", pk['since'], sha, '--', f['filename']).split('\n@@', 1)
                patch = '@@' + patch[1] if len(patch) > 1 else '(no change)'
            if pk.get('compact_diff'): patch = "\n".join(l for l in patch.split("\n") if not l.startswith(' '))
            if pk.get('minus_only'): patch = "\n".join(l for l in patch.split("\n") if (l.startswith('-') and not l[1:].lstrip().startswith('//')) or l.startswith('@@'))
            note = " (changed lines only; the full new code is in the excerpts below)" if pk.get('compact_diff') else ""
            if pk.get('numbered_diff'):
                rows, new = [], 0
                for l in patch.split("\n"):
                    m = re.match(r'@@ -\d+(?:,\d+)? \+(\d+)', l)
                    if m: new = int(m.group(1)); rows.append(l); continue
                    is_comment = l[1:].lstrip().startswith('//')
                    if l.startswith('-'):
                        if not is_comment: rows.append(f"     -{l[1:]}")
                        continue
                    if not (l.startswith(' ') and is_comment): rows.append(f"{new:>4}{l[:1]}{l[1:]}")
                    new += 1
                patch = "\n".join(rows)
                note = " (each kept or added line carries its real line number at the head; `+` added, `-` removed; removed comments and unchanged comment lines left out)"
            if pk.get('minus_only'): note = " (REMOVED lines only, with each hunk header; every added line is marked `+` in the excerpts below)"
            body_files += f"\n## PR #{n} DIFF: {f['filename']} (+{f['additions']} -{f['deletions']}){note}\n```diff\n{patch}\n```\n"
        names = [f['filename'] for f in prod]
        ctx = [p for (pn, p) in pk.get('extra', {}) if pn == n and p not in names]
        for path in ([] if pk.get("numbered_diff") and not pk.get("extra") else names + ctx):
            f = next((x for x in prod if x['filename'] == path), {})
            text = show(sha, path); L = text.split('\n')
            if L and L[-1] == '': L = L[:-1]
            excerpt.LEAD_CAP = pk.get('lead_cap', 30)
            try: rs = enclosing(text, [] if pk.get('extra_only') else changed_new_lines(f.get('patch', '')), pk.get('extra', {}).get((n, path), []), pk.get('max_fn', 260), pk.get('pad', 12))
            except Exception as e: sys.exit(f"{path}: {e!r}")
            what = "the functions around each change and their callers" if f else "context (not changed by the PR)"
            body_files += f"\n## PR #{n} FILE AT HEAD {sha[:8]}: {path} ({len(L)} lines in total), {what}\n"
            added = set(changed_added_lines(f.get('patch', ''))) if pk.get('minus_only') else set()
            for a, b in rs:
                b = min(b, len(L))
                body_files += f"### lines {a}-{b}\n```{lang(path)}\n" + "\n".join(f"{i}:{'+' if i in added else ' '} {L[i-1]}" if added else f"{i}: {L[i-1]}" for i in range(a, b + 1)) + "\n```\n"
    code = pk['code']
    out = f"# Fable 5.2 fix check {code}: {pk['title']}\n\n" + (SHORT_HOUSE.replace('{JOB}', code).replace('{ASK}', pk.get('ask', '')) if pk.get('short_house') else HOUSE.replace('{JOB}', code).replace('{NEAR}', pk['near']))
    out += "\n## Code\n- Repo nikahanghojjati-oss/fifa17-career-showdown2. Base: gameplay/r100 (the 3.0.0 release branch).\n" + body_prs
    if not pk.get('since'): out += "- Diffs are the PR's own diff against its base. Excerpts are exact lines of the file at the PR head, each prefixed with its real line number.\n"
    elif not pk.get('numbered_diff'): out += "- Excerpts are exact lines of the file at the new head, each prefixed with its real line number.\n"
    out += f"\n## The original finding(s), as confirmed\n" + (f"{ledger_rows(pk['ids'])}\n" if pk['ids'] else "")
    for head in pk.get('ledger_sections', []):
        led = open(LEDGER, encoding='utf-8').read(); i = led.index(head); j = led.find('\n## ', i + 1)
        sec = led[i:j if j > 0 else len(led)]; k = sec.find('\n### After 3.0'); sec = (sec[:k] if pk.get('ledger_cut_after') and k > 0 else sec).strip().split('\n', 1)
        out += f"\n### From the ledger: {sec[0][3:]}\n(This is the fix author's own account and tests; check it, do not trust it.)\n{sec[1] if len(sec) > 1 else ''}\n"
    out += "\n## Known (do not report)\n- Any ledger row above whose verdict is NOT A BUG (it is pinned by a test).\n- Old saves, older builds and mixed versions (pre-launch).\n" + "".join(f"- {k}\n" for k in pk.get('known', []))
    out += body_files + f"\n(End of packet {code}. Answer with the report only.)\n"
    name = f"{code}_{pk['slug']}.md"
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(out)
    return name, heads, len(out.encode())


os.makedirs(OUT, exist_ok=True)
summary = []
for pk in PACKETS:
    if ONLY and pk['code'] not in ONLY: continue
    name, heads, size = build(pk)
    summary.append((pk['code'], name, heads, size))
    print(pk['code'], size // 1024, 'KB', name, ' '.join(f'#{n}@{s[:8]}' for n, s in heads))
json.dump(summary, open(os.path.join(OUT, ('heads_%s.json' % sorted(ONLY)[0][:2]) if ONLY else 'heads.json'), 'w'), indent=1)

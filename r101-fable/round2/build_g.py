"""Build the r101 round-2 Fable hunt packets G1-G12 (bounded: one narrow area each, 40-70 KB).

Usage:  python3 r101-fable/round2/build_g.py <gameplay/r101 checkout at the pin> r101-fable/round2 <PIN SHA> [G1 G7 ...]

Same house text, threat model and finding format as r100-fable/build_fr.py (FR/H rounds), tightened for a
bounded hunt: at most 5 findings, stop after 2 TRACED P0/P1, "NO BUG FOUND" is a valid answer.
Cuts come from r100-fable/excerpt.py (functions by name, real line numbers). A name that no longer
exists stops the build, except names written "?name" (optional: skipped with a NOTE, used for code
that lands with a PR still open at dry-run time). Each packet over 70 KB is reported as OVER.
Specs: g_jobs.py. Thread steps: README_R101_ROUND2.md.
"""
import os, sys, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', '..', 'r100-fable'))
import excerpt
from g_jobs import JOBS

REPO, OUT, PIN = sys.argv[1], sys.argv[2], sys.argv[3]
ONLY = set(sys.argv[4:])
SHORT = PIN[:8]
MAX_KB = 70
BRANCH_NOTE = os.environ.get("G_BRANCH_NOTE", "gameplay/r101, the first update after 3.0.0 \"Phoenix\" (3.0.0 is live on main)")
NOTES = []

COMMON = """You are an independent red-team reviewer on a BOUNDED hunt: one narrow area of the game. Read only the code in this file. Change nothing, and write no patch longer than 5 lines.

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
- Repo nikahanghojjati-oss/fifa17-career-showdown2, commit {PIN} ({BRANCH_NOTE}).
- Each block below is an exact excerpt of the file at that commit. Every line is prefixed with its real line number in that file.
- Files are cut to the functions that decide THIS area. Where a block starts or stops, the rest of the file is not shown. Rules files are Firestore security-rules fragments composed into the deployed Rules (at most 1,000 expressions evaluated per written document).
{SCOPE_NOTE}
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
{WHY}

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
- First line: VERDICT: BLOCKER FOUND / REAL BUGS FOUND / NO BUG FOUND, then the commit you reviewed ({SHORT}).
- Then one block per finding: ID ({JOB}-01, {JOB}-02, ...), severity, TRACED/UNSURE, what the player sees, the sequence, file:line + quote, and the fix idea. P0 and P1 in full; P2 in a few lines; skip P3.
- Close with: each question below you checked and found clean (one line each), and what you could not check because it lives outside this packet.
"""


def lang_of(path):
    if path.endswith('.js'): return 'javascript'
    if path.endswith('.html'): return 'html'
    return ''


def render_file(code, path, items):
    text = open(os.path.join(REPO, path), encoding='utf-8').read()
    lines = text.split('\n')
    if lines and lines[-1] == '': lines = lines[:-1]
    n = len(lines)
    kept = []
    for it in (items or []):
        if isinstance(it, str) and it.startswith('?'):
            name = it[1:]
            try:
                excerpt.find(text, name.split(' .. ')[0].split('..')[0])
                kept.append(name)
            except KeyError:
                NOTES.append(f"{code}: optional {path} {name} not at this pin (skipped)")
        else:
            kept.append(it)
    try:
        rs = [(1, n)] if items is None else excerpt.ranges(text, kept)
    except Exception as e:
        sys.exit(f"{code} {path}: {e!r}")
    out = f"\n## FILE: {path} ({n} lines in total)\n"
    for a, b in rs:
        b = min(b, n)
        out += f"### lines {a}-{b}\n```{lang_of(path)}\n" + "\n".join(f"{i}: {lines[i-1]}" for i in range(a, b + 1)) + "\n```\n"
    return out


def build(job):
    code = job['code']
    excerpt.LEAD_CAP = job.get('lead_cap', 6)
    body = f"# Fable 5.2 bounded hunt {code}: {job['title']}\n\n"
    body += (COMMON.replace('{BRANCH_NOTE}', BRANCH_NOTE).replace('{PIN}', PIN).replace('{SHORT}', SHORT).replace('{JOB}', code)
             .replace('{WHY}', job['why'].strip()).replace('{SCOPE_NOTE}', ('- ' + job['scope'].strip() + '\n') if job.get('scope') else ''))
    body += "\n## The questions, in priority order\n" + "\n".join(f"{i+1}. {q.strip()}" for i, q in enumerate(job['questions']))
    body += "\n\n## Known (do not report)\n" + "\n".join(f"- {k.strip()}" for k in job['known'] + COMMON_KNOWN)
    body += "\n\n## Files\n"
    for path, items in job['files']:
        body += render_file(code, path, items)
    body += f"\n(End of packet {code}. Answer with the report only.)\n"
    return body


COMMON_KNOWN = [
    "Old saves, older builds, mixed versions and upgrade paths are out of scope (pre-launch); the finished Arsenal v Burnley Showdown is the one old thing in scope.",
    "Any \"(by design)\" line above is Nik's decision; report it only if the code does something other than what it says.",
]


def main():
    os.makedirs(OUT, exist_ok=True)
    head = subprocess.run(['git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    if head and head != PIN:
        sys.exit(f"checkout is at {head}, not the pin {PIN}")
    total = 0; over = []
    for job in JOBS:
        if ONLY and job['code'] not in ONLY: continue
        body = build(job)
        name = f"{job['code']}_{job['slug']}.md"
        open(os.path.join(OUT, name), 'w', encoding='utf-8').write(body)
        kb = len(body.encode()) // 1024; total += kb
        flag = '  OVER' if kb > MAX_KB else ''
        if flag: over.append(job['code'])
        print(f"{job['code']:4s} {kb:4d} KB {len(job['files']):2d} files  {name}{flag}")
    for n in NOTES: print("NOTE", n)
    print(f"total {total} KB, pin {PIN}" + (f"; OVER {MAX_KB} KB: {' '.join(over)}" if over else ""))


if __name__ == '__main__':
    main()

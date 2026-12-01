#!/usr/bin/env python3
"""Every hero room in every clubhouse carries today's Wooden men (lead, 2026-11-29: Nik wants proof that no clubhouse misses a
hero face fix).

A face fix (Duet P4 F-1..F-13) is made on the Wooden plates. paint.py then lays the CURRENT Wooden men back on each
clubhouse's painting, so every themed hero file must be exactly what paint.py builds today. A themed file painted before a fix
still has the old face, so it is no longer what paint.py builds.

The check covers each themed hero file: every clubhouse folder in plates-hc, and every room with the men in it (Archive,
Board, Box V3 and the V4 room with its hair band, Coaches, Hall, Home, Office, Tunnel; desktop and phone, every size the game
uses). paint.py rebuilds each one into a temporary folder from its approved painting and the current Wooden plate, and the
shipped file must be the SAME BYTES. paint.py is deterministic with the pinned encoder: 282 of 282 files (6 clubhouses) were
byte-identical on 2026-11-29, and 329 of 329 (7) on 5d85b990. Any other difference is a FAIL: a skipped repaint, a retouch, or a re-save.

Coverage is checked first, so a new clubhouse or room cannot be skipped. The plates-hc folders must be exactly paint.py's
THEME table. Every clubhouse must have a painting-backed target for EVERY Wooden hero file, the same list for all of them,
taken from the Wooden folder and the hero masks, not from the paintings. Each of those files must exist in its folder.

The rebuild is exact only with the encoder (and OpenCV, for the V4 hair band) the plates were built with: ENCODER below. Any
other version is a SETUP ERROR (exit 2), never a pass or a skip. The Showdown Gate installs exactly ENCODER_PIP in L1.

  python3 tools/clubhouse-themes/reproduce_heroes.py                 # exit 0 all match, 1 a gap or a file differs, 2 setup error
  python3 tools/clubhouse-themes/reproduce_heroes.py --json OUT      # also write the per-file result
  python3 tools/clubhouse-themes/reproduce_heroes.py --coverage      # only the folder/room coverage (no rebuild)
  python3 tools/clubhouse-themes/reproduce_heroes.py --prove-plants  # each planted gap FAILS, a no-change control PASSES
"""
import argparse, hashlib, json, os, sys, tempfile
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

ENCODER_PIP = "Pillow==13.0.0 numpy==2.5.3 opencv-python-headless==4.14.0.94"  # paint.ENCODER_PIP + the OpenCV hair_over_empty uses


def setup_error(why):
    print(f"SETUP ERROR: {why}. This check rebuilds the hero plates byte for byte, so it needs exactly the encoder they were"
          f" built with: pip install {ENCODER_PIP}.", file=sys.stderr)
    sys.exit(2)


try:
    import numpy as np
    import PIL
    from PIL import features
    import cv2
    import paint
except ImportError as e:
    setup_error(f"cannot import {e.name}")

if not ENCODER_PIP.startswith(paint.ENCODER_PIP + " opencv-python-headless=="):
    setup_error(f"reproduce_heroes.ENCODER_PIP {ENCODER_PIP!r} does not start with paint.ENCODER_PIP {paint.ENCODER_PIP!r}")
ENCODER = {**paint.ENCODER, "opencv": ENCODER_PIP.split("opencv-python-headless==")[1].rsplit(".", 1)[0]}
have = {"Pillow": PIL.__version__, "libwebp": features.version("webp"), "numpy": np.__version__, "opencv": cv2.__version__}
if have != ENCODER:
    setup_error(f"this machine has {have}, the plates were built with {ENCODER}")

PLATES = paint.SRC
# Rooms whose desktop painting has no men in it (paint.desk_out gives them no mask); everything else in Wooden is a hero room.
NO_MEN_ROOMS = ("CLUB", "SIGNIN", "LOADING", "SLAB")
# Room types the planted proof must cover: one per kind of hero file paint.py builds (a skip anywhere must fail).
PLANT_KINDS = ("ARCHIVE", "BOARD", "BOX", "BOX_V4", "COACHES", "HALL", "HOME", "OFFICE", "TUNNEL")


def hero_rooms():
    """Every Wooden room with the men in it: a Wooden ENV_<ROOM>_PLATE_HC_V3_1920 plate with a hero mask, not a men-free room."""
    rooms = []
    for f in sorted(os.listdir(PLATES)):
        m = paint.re.match(r"^ENV_([A-Z]+)_PLATE_HC_V3_1920\.webp$", f)
        if m and m.group(1) not in NO_MEN_ROOMS and os.path.exists(os.path.join(paint.MASKS, f[:-5] + ".png")):
            rooms.append(m.group(1))
    return rooms


def wooden_hero_files():
    """{Wooden file name: (room kind, mask)} for every hero file a clubhouse must have, from the Wooden folder and the masks only."""
    want = {}
    for room in hero_rooms():
        for folder, name, mask in paint.desk_out(room):
            if mask: want[name] = (room, mask)
        for folder, name, mask, framing in paint.phone_out(room):
            if mask: want[name] = (room, mask)
    for folder, name, mask, framing in paint.desk_extra("lr_desk"):  # the V4 room: the men laid on the painted empty room
        if mask: want[name] = ("BOX_V4", mask)
    return want


def hero_targets():
    return [t for t in paint._targets() if t[5] is not None and t[0] != "wooden"]


def coverage(folders=None, targets=None, want=None, present=None):
    """The list of gaps (empty: every clubhouse has every hero file). Arguments replace the real inputs (the planted proof)."""
    folders = sorted(d for d in os.listdir(PLATES) if os.path.isdir(os.path.join(PLATES, d))) if folders is None else folders
    targets = hero_targets() if targets is None else targets
    want = wooden_hero_files() if want is None else want
    present = (lambda theme, name: os.path.exists(os.path.join(PLATES, theme, name + ".webp"))) if present is None else present
    gaps, themes = [], sorted(set(paint.THEME.values()))
    if not want: gaps.append("no Wooden hero file found: the room list is empty")
    for room in ("ARCHIVE", "BOARD", "BOX", "BOX_V4", "COACHES"):
        if not any(r == room for r, _ in want.values()): gaps.append(f"no Wooden {room} hero file found")
    if folders != themes:
        gaps.append(f"plates-hc folders {folders} are not paint.py's THEME table {themes}: a clubhouse would be skipped")
    by_theme = {}
    for t in targets: by_theme.setdefault(t[0], set()).add(t[1])
    for theme in sorted(set(folders) | set(themes)):
        got = by_theme.get(theme, set())
        for name in sorted(set(want) - got):
            gaps.append(f"{theme}/{name}: no paint.py target (no painting for {want[name][0]}?), so its faces are never rebuilt")
        for name in sorted(got - set(want)):
            gaps.append(f"{theme}/{name}: paint.py paints men into a file Wooden has no hero mask for")
        for name in sorted(got & set(want)):
            if not present(theme, name): gaps.append(f"{theme}/{name}: missing from the clubhouse folder")
    return gaps


def rebuild_one(target, tmp=None):
    """(rel, pass, detail) for one themed hero file: rebuilt by paint.py into a temporary folder, compared byte for byte."""
    theme, name, painting, room, folder, mask, framing, kind = target
    own = tmp is None
    tmp = tmp or tempfile.mkdtemp(prefix="heroes-")
    try:
        if framing in ("desk", "tile"):
            d = paint.paint_desk(theme, name, painting, room, folder, mask, framing, dest_root=tmp)
        else:
            d = paint.paint_phone(theme, name, painting, room, folder, mask, framing, dest_root=tmp, kind=kind)
        rebuilt = open(d["file"], "rb").read()
    except AssertionError as e:  # paint.py's own face asserts (alignment, 0 face pixels changed, drift) are a FAIL too
        rel = os.path.relpath(os.path.join(folder, theme, name + ".webp"), paint.ROOT)
        return rel, False, f"paint.py refused to rebuild it: {e}"
    finally:
        if own:
            import shutil; shutil.rmtree(tmp, ignore_errors=True)
    rel = os.path.relpath(os.path.join(folder, theme, name + ".webp"), paint.ROOT)
    shipped = open(os.path.join(paint.ROOT, rel), "rb").read()
    ok = shipped == rebuilt
    sha = lambda b: hashlib.sha256(b).hexdigest()[:12]
    return rel, ok, "identical bytes" if ok else f"differs: shipped {len(shipped)} B {sha(shipped)}, paint.py today {len(rebuilt)} B {sha(rebuilt)}"


def check(out_json=None, workers=None):
    gaps = coverage()
    for g in gaps: print(f"GAP {g}", flush=True)
    targets = hero_targets()
    rows, bad = {}, 0
    with ProcessPoolExecutor(max_workers=workers or os.cpu_count() or 2) as pool:
        for rel, ok, detail in pool.map(rebuild_one, targets, chunksize=2):
            rows[rel] = {"pass": ok, "detail": detail}; bad += not ok
            print(f"{'PASS' if ok else 'FAIL'} {rel}: {detail}", flush=True)
    if out_json:
        json.dump({"encoder": ENCODER, "gaps": gaps, "files": rows}, open(out_json, "w"), indent=1)
    themes = sorted({t[0] for t in targets})
    print(f"{len(rows) - bad} of {len(rows)} themed hero files in {len(themes)} clubhouses ({', '.join(themes)}) are exactly"
          f" what paint.py builds from today's Wooden men; {len(gaps)} coverage gap(s)")
    if not rows:
        print("no themed hero file found: paint.py lists none", file=sys.stderr); return 1
    return 1 if bad or gaps else 0


def stale_face(target):
    """A before_encode change that puts back an 'old face': a 24x24 patch of the men's fully Wooden core 8 levels darker,
    the kind of change a face fix makes, so a themed file painted before it differs exactly there."""
    theme, name, painting, room, folder, mask, framing, kind = target
    def plant(_theme, _name, out):
        h, w = out.shape[:2]
        if framing in ("desk", "tile"): m = paint.hero_mask(room, (w, h), mask)
        else: m = paint.phone_mask(mask, (w, h))
        ys, xs = np.nonzero(m[..., 0] >= 1.0)
        assert len(ys), f"{theme}/{name}: no hero core to plant in"
        i = len(ys) // 2; y, x = max(12, int(ys[i])), max(12, int(xs[i]))  # a core pixel itself (two men: a median can fall between them)
        o = out.astype(int).copy(); patch = (m[y - 12:y + 12, x - 12:x + 12, 0] >= 1.0)
        reg = o[y - 12:y + 12, x - 12:x + 12]; reg[patch] -= 8
        assert patch.sum() >= 100, f"{theme}/{name}: the planted patch has only {int(patch.sum())} face pixels"
        return np.clip(o, 0, 255).astype(np.uint8)
    return plant


def prove_plants():
    """(1) For each room kind, one themed 1X desktop file and one phone file (of the last clubhouse by name) are built with a stale face planted inside paint.py just before WebP. Each one must FAIL,
    while a no-change control rebuild of the same file PASSES. (2) Coverage plants: a clubhouse folder paint.py does not
    know, a clubhouse missing one room's target, and a missing file must each be reported as a gap."""
    targets = hero_targets(); want = wooden_hero_files()
    last = sorted({t[0] for t in targets})[-1]
    picks = {}
    for t in targets:
        if t[0] != last: continue
        k = want.get(t[1], (None,))[0]
        desk = t[6] in ("desk", "tile")
        if desk and not t[1].endswith("_1X"): continue
        if not desk and not t[1].endswith("_HC_V3") and not t[1].endswith("_HC_V3_TALL"): continue
        picks.setdefault((k, desk), t)
    caught = total = 0
    with tempfile.TemporaryDirectory() as tmp:
        for (k, desk), t in sorted(picks.items(), key=lambda kv: (str(kv[0][0]), kv[0][1])):
            paint.before_encode = lambda theme, name, out: out.copy()
            rel, control_ok, _ = rebuild_one(t, tmp)
            assert control_ok, f"{rel}: the no-change control does not match, so this proves nothing"
            paint.before_encode = stale_face(t)
            try:
                dest = os.path.join(tmp, "planted"); os.makedirs(dest, exist_ok=True)
                if t[6] in ("desk", "tile"): d = paint.paint_desk(*t[:7], dest_root=dest)
                else: d = paint.paint_phone(*t[:7], dest_root=dest, kind=t[7])
            finally:
                paint.before_encode = None
            # the planted file stands in for the shipped one: what the check compares it with is today's rebuild
            _, today_ok, _ = rebuild_one(t, tmp)
            assert today_ok
            stale = open(d["file"], "rb").read() if os.path.isabs(d["file"]) else open(os.path.join(paint.ROOT, d["file"]), "rb").read()
            today = open(os.path.join(paint.ROOT, rel), "rb").read()
            fails = stale != today
            total += 1; caught += fails
            print(f"{'FAILS' if fails else 'PASSES (missed)'} {k} {'desktop' if desk else 'phone'} {rel}: stale face planted"
                  f" (control matches)", flush=True)
    missing_kinds = [k for k in PLANT_KINDS if not any(pk == k for pk, _ in picks)]
    if missing_kinds:
        print(f"no planted case for {missing_kinds}: a room kind is not proven"); total += len(missing_kinds)
    cov = [("an unknown clubhouse folder", dict(folders=sorted(set(paint.THEME.values()) | {"zz_new"}))),
           ("a clubhouse missing its Coaches target", dict(targets=[t for t in targets if not (t[0] == last and t[3] == "COACHES")])),
           ("a clubhouse missing its Board V3 2X file", dict(present=lambda th, n: not (th == last and n == "ENV_BOARD_PLATE_HC_V3_2X"))),
           ("the V4 Box room left out of the list", dict(want={n: v for n, v in want.items() if v[0] != "BOX_V4"}))]
    for label, kw in cov:
        g = coverage(**kw); total += 1; caught += bool(g)
        print(f"{'FAILS' if g else 'PASSES (missed)'} coverage, {label}: {g[0] if g else 'no gap reported'}")
    assert not coverage(), "the real coverage has gaps; fix those first"
    print(f"{caught} of {total} planted cases fail the check")
    return 0 if total and caught == total else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--json"); ap.add_argument("--coverage", action="store_true"); ap.add_argument("--prove-plants", action="store_true")
    ap.add_argument("--workers", type=int)
    a = ap.parse_args()
    if a.coverage:
        g = coverage(); [print(f"GAP {x}") for x in g]; print(f"{len(g)} coverage gap(s)"); sys.exit(1 if g else 0)
    sys.exit(prove_plants() if a.prove_plants else check(a.json, a.workers))

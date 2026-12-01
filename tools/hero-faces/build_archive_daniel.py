"""F-11 Archive Daniel: carry the head Nik made for Daniel (2026-11-29, ChatGPT chat mode, one picture in one go, edit of
today's 620 px crop at 2X (420, 60)) into every Wooden Archive (ARCHIVE V3) file. Daniel is image-left.
usage: python3 tools/hero-faces/build_archive_daniel.py FIT_2X.png REPO OUTDIR [LEFT_DIR RIGHT_DIR]
LEFT_DIR and RIGHT_DIR hold the base files (Daniel's and Nik's); without them they are read from git at BASES. The Gate's
tools/hero-faces/reproduce_wooden_archive.py passes its own F-1 rebuild and inputs/F-1/before, so it needs no git history.
FIT_2X.png is today's ENV_ARCHIVE_PLATE_HC_V3_2X with the picture fitted in (SIFT on the room only, partial affine).
Same steps as build_squad_daniel.py (F-6): zone inside the hero mask on his head only, about 6 px feather, never_slimmer cover,
desktop 2X/1X/1920, the phone mapped on the man's head, 590W resized from it (Archive has no TALL). Then tools/clubhouse-themes/paint.py, pin.py, manifest.py."""
import sys, os, io, subprocess, cv2, numpy as np
sys.path.insert(0, os.path.join(sys.argv[2], 'tools/hero-faces')); import never_slimmer as NS
from PIL import Image
FIT, REPO, OUT = sys.argv[1:4]
DIRS = dict(zip(('left', 'right'), sys.argv[4:6]))
SIDE = 'left'  # Daniel is always image-left
SIDES = ('left', 'right')  # re-encoding must not cost Nik (F-5) his edge either
BASES = {'left': 'c18847c8a', 'right': '5485f7f4'}  # Daniel: gameplay/r100 before F-11; Nik: the base his F-1 proof uses
P = os.path.join(REPO, 'visual-assets/v10_1/plates-hc/')
MASKS = os.path.join(REPO, 'tools/clubhouse-themes/masks/')
os.makedirs(OUT, exist_ok=True)
def base(side, name):  # the bytes of a base file, so a rerun gives the same bytes after F-11 is committed
    if side in DIRS: return open(os.path.join(DIRS[side], name), 'rb').read()
    return subprocess.run(['git', '-C', REPO, 'show', BASES[side] + ':visual-assets/v10_1/plates-hc/' + name], capture_output=True, check=True).stdout
def today(name):  # the file as it was on gameplay/r100 before F-11
    return Image.open(io.BytesIO(base('left', name)))
old2 = np.asarray(today('ENV_ARCHIVE_PLATE_HC_V3_2X.webp').convert('RGB'))
e2 = np.asarray(Image.open(FIT).convert('RGB'))
assert e2.shape == old2.shape
hm = np.asarray(Image.open(MASKS + 'ENV_ARCHIVE_PLATE_HC_V3_1920.png').convert('L').resize((3072, 1728), Image.LANCZOS), np.float32) / 255
d = (np.abs(old2.astype(int) - e2.astype(int)).max(2) > 2).astype(np.uint8)
d = cv2.dilate(d, np.ones((9, 9), np.uint8))
# his head, hair, beard, ears and neck only; the soft edge falls on the dark jacket and the room, where both agree
head = np.zeros(d.shape, np.float32); cv2.ellipse(head, (665, 318), (190, 215), 0, 0, 360, 1, -1)  # checked on the 2X: hair, ears, beard, chin; the hand stays below
zone = (d * (hm > 0.5)).astype(np.float32)
zone = cv2.GaussianBlur(zone, (0, 0), 3) * (hm > 0.5) * cv2.GaussianBlur(head, (0, 0), 8)
np.save(os.path.join(OUT, 'zone2x.npy'), zone)

def cover(arr, old, mask):
    out, n = NS.cover(arr, old, mask, SIDE)
    if n: print('  edge carried out px', n)
    return out

# Nik's F-1 fixture also pins the themed Archive copies paint.py builds from these files. At 2X and 1X the encode closest in
# size moved his outline in by a few points in one themed copy (ruby 2X, emerald 1X), so these two keep the encode that
# leaves every themed copy whole (found by trying each quality and method through paint.paint_desk).
FIXED = {'ENV_ARCHIVE_PLATE_HC_V3_2X.webp': (90, 4), 'ENV_ARCHIVE_PLATE_HC_V3_1X.webp': (89, 5)}

def write(name, arr, ref, mask):
    size0 = len(base(SIDE, ref)); lim = int(size0 * 1.20)
    # measure each man against the base his never_slimmer fixture uses
    olds = {sd: np.asarray(Image.open(io.BytesIO(base(sd, ref))).convert('RGB')) for sd in SIDES}
    old = olds[SIDE]
    for rnd in range(4):
        ok, best = [], None
        for m in ((FIXED[name][1],) if name in FIXED else (6, 5, 4)):
            for q in ((FIXED[name][0],) if name in FIXED else range(96, 79, -1)):
                b = io.BytesIO(); Image.fromarray(arr).save(b, 'WEBP', quality=q, method=m)
                if b.tell() > lim: continue
                dec = np.asarray(Image.open(io.BytesIO(b.getvalue())).convert('RGB'))
                short = sum(int(NS.measure(dec, olds[sd], mask, sd)[3].sum()) for sd in SIDES)
                moved = int(NS.room_moved(dec, old, mask).sum())
                if not short and moved <= 0.001 * old.shape[0] * old.shape[1]: ok.append((abs(b.tell() - size0), b.getvalue(), q, m, moved))
                if best is None or short < best[2]: best = (b.getvalue(), q, short)
            if ok: break
        if ok:
            _, data, q, m, moved = min(ok, key=lambda t: t[0]); short = 0; break
        data, q, short = best
        dec = np.asarray(Image.open(io.BytesIO(data)).convert('RGB'))
        arr = arr.copy(); n = 0
        for sd in SIDES:
            filled, k = NS.cover(dec, olds[sd], mask, sd); n += k
            ch = (filled != dec).any(2); arr[ch] = filled[ch]
        print('  short outline pts', short, 'at best q', q, '- carried the edge out px', n)
    assert not short, name + ': hero starts further in than today'
    open(os.path.join(OUT, name), 'wb').write(data); print(name, 'q', q, 'm', m, len(data), 'old', size0, 'room moved', moved)

for n, s in (('2X', (3072, 1728)), ('1X', (1536, 864)), ('1920', (1920, 1080))):
    o = np.asarray(today(f'ENV_ARCHIVE_PLATE_HC_V3_{n}.webp').convert('RGB'), np.float32)
    e = np.asarray(Image.fromarray(e2).resize(s, Image.LANCZOS), np.float32) if s != (3072, 1728) else e2.astype(np.float32)
    z = cv2.resize(zone, s, interpolation=cv2.INTER_AREA)[..., None]
    comp = np.clip(o * (1 - z) + e * z + .5, 0, 255).astype(np.uint8)
    write(f'ENV_ARCHIVE_PLATE_HC_V3_{n}.webp', cover(comp, o.astype(np.uint8), 'ENV_ARCHIVE_PLATE_HC_V3_1920'), f'ENV_ARCHIVE_PLATE_HC_V3_{n}.webp', 'ENV_ARCHIVE_PLATE_HC_V3_1920')

sift = cv2.SIFT_create(10000)
g1 = cv2.cvtColor(old2, cv2.COLOR_RGB2GRAY)
m1 = ((cv2.dilate((zone > 0.02).astype(np.uint8), np.ones((81, 81), np.uint8)) * (hm > .5)) * 255).astype(np.uint8)
k1, d1 = sift.detectAndCompute(g1, m1)

def phone(name, mask):
    ph = np.asarray(today(name + '.webp').convert('RGB'))
    pm = np.asarray(Image.open(MASKS + mask + '.png').convert('L'), np.float32) / 255
    if pm.shape != ph.shape[:2]: pm = cv2.resize(pm, (ph.shape[1], ph.shape[0]), interpolation=cv2.INTER_LINEAR)
    g2 = cv2.cvtColor(ph, cv2.COLOR_RGB2GRAY)
    k2, d2 = sift.detectAndCompute(g2, ((pm > .5) * 255).astype(np.uint8))
    good = [a for a, b in cv2.BFMatcher().knnMatch(d1, d2, k=2) if a.distance < 0.75 * b.distance]
    src = np.float32([k1[a.queryIdx].pt for a in good]); dst = np.float32([k2[a.trainIdx].pt for a in good])
    A, inl = cv2.estimateAffinePartial2D(src, dst, ransacReprojThreshold=2)
    res = np.linalg.norm((src[inl[:, 0] == 1] @ A[:, :2].T + A[:, 2]) - dst[inl[:, 0] == 1], axis=1).mean()
    print(name, 'affine', A.round(4).tolist(), 'matches', len(good), 'inliers', int(inl.sum()), 'residual px', round(float(res), 2))
    W, H = ph.shape[1], ph.shape[0]
    wo = cv2.warpAffine(old2, A, (W, H), flags=cv2.INTER_AREA).astype(np.float32)
    we = cv2.warpAffine(e2, A, (W, H), flags=cv2.INTER_AREA).astype(np.float32)
    wz = cv2.warpAffine(zone, A, (W, H), flags=cv2.INTER_LINEAR) * (pm > .5)
    core = wz > .9
    gain = (ph[core].astype(np.float32).mean(0) + 1) / (wo[core].mean(0) + 1)
    print('  colour gain', gain.round(3).tolist())
    new = ph.astype(np.float32) * (1 - wz[..., None]) + we * gain * wz[..., None]
    newp = cover(np.clip(new + .5, 0, 255).astype(np.uint8), ph, mask)
    np.save(os.path.join(OUT, 'zone_' + name + '.npy'), wz)
    return newp

newp = phone('ENV_ARCHIVE_PHONE_HC_V3', 'ENV_ARCHIVE_PHONE_HC_V3')
write('ENV_ARCHIVE_PHONE_HC_V3.webp', newp, 'ENV_ARCHIVE_PHONE_HC_V3.webp', 'ENV_ARCHIVE_PHONE_HC_V3')
p590 = np.asarray(today('ENV_ARCHIVE_PHONE_HC_V3_590W.webp').convert('RGB'))
try:
    write('ENV_ARCHIVE_PHONE_HC_V3_590W.webp', cover(np.asarray(Image.fromarray(newp).resize((590, 1049), Image.LANCZOS)), p590, 'ENV_ARCHIVE_PHONE_HC_V3'), 'ENV_ARCHIVE_PHONE_HC_V3_590W.webp', 'ENV_ARCHIVE_PHONE_HC_V3')
except AssertionError as e:
    print('590W left as today:', e)

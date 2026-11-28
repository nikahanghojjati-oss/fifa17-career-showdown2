#!/usr/bin/env python3
"""Duet P4 skin clean-up (Nik 2026-11-28: F-7 golden bust "part of skin", F-9 Board "left part of skin").

Only skin inside hand-placed zones changes; eyes, brows, nose edges, lips, beard, hair, alpha and every pixel
outside the zones stay as they are. Inside a zone:
  1. thin dark cracks and specks (fine luminance detail darker than CRACK below its SIGMA blur) are lifted
     toward the local tone by STRENGTH; brighter fine detail (the metal or skin grain) is kept;
  2. blotches (mid-scale tone swings between SIGMA and 4*SIGMA) are evened out by BLOTCH.
  Colour keeps its ratios (each pixel's RGB is scaled), so hue and the gold stay.
Zones are polygons in the coordinates of the largest file and feather over FEATHER px. Smaller sizes get the
same change by difference transfer: small_new = small_old + resize(big_new - big_old), so their other pixels
stay exactly the old file's.

Run: python3 tools/hero-faces/skin_smooth.py            (rewrites the files listed in JOBS)
     python3 tools/hero-faces/skin_smooth.py --preview  (writes the fixed pictures as PNG to a new temporary folder and prints it)
"""
import tempfile
import os, sys, hashlib
import numpy as np, cv2
from PIL import Image

ROOT = __file__.rsplit("/tools/", 1)[0]
DEFAULTS = dict(crack=4, speck=8, strength=1.0, feather=6, sigma=2.0, blotch=0.35)

JOBS = {
    "F-7 golden bust": {
        "big": "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_1024.webp",
        "small": ["visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_512.webp",
                  "visual-assets/v10_1/shared/trophies-hc/TRO_HC_6_GOLDEN_NIK_V1_256.webp"],
        "zones": [
            # forehead, between hairline and brows
            [(335, 350), (372, 308), (470, 298), (560, 300), (598, 330), (606, 405), (560, 412), (520, 420),
             (470, 436), (440, 448), (395, 452), (355, 458), (332, 440)],
            # cheek at image-left, below the lower-lid crease (the eyes stay untouched) and above the beard
            [(330, 548), (380, 538), (430, 540), (462, 550), (478, 570), (470, 596), (430, 614), (380, 614), (340, 600)],
            # cheek at image-right
            [(588, 505), (620, 495), (645, 505), (652, 545), (632, 585), (602, 576), (588, 540)],
        ],
    },
    "F-9 Board": {
        "big": "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_2X.webp",
        "small": ["visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_1X.webp",
                  "visual-assets/v10_1/plates-hc/ENV_BOARD_PLATE_HC_V3_1920.webp",
                  "visual-assets/v10_1/plates-hc/ENV_BOARD_PHONE_HC_V3.webp"],
        # ENV_BOARD_PHONE_HC_V3_590W stays as it is: his face there is about 60 px wide, the blotches are below a pixel,
        # and any re-encode of that small file moves his outline by WebP noise alone (never_slimmer short_pts 5 at q90).
        "zones": [
            # Nik's forehead and temple on the left of the picture, from the hairline down to the brow
            [(2142, 242), (2166, 222), (2230, 220), (2272, 226), (2272, 292), (2232, 298), (2190, 302), (2160, 316), (2144, 312)],
            # his cheek and temple on the left of the picture, beside and below the eye (the eye stays untouched)
            [(2154, 356), (2170, 354), (2185, 382), (2215, 392), (2248, 394), (2252, 430), (2235, 440),
             (2190, 445), (2162, 428), (2154, 400)],
        ],
        "params": {"sigma": 3.0, "blotch": 1.0},
    },
}

def encode(img, limit, floor=76):
    """Highest WebP quality (90 down to floor) whose file is no larger than limit."""
    import io
    for q in range(90, floor - 2, -2):
        b = io.BytesIO(); img.save(b, "WEBP", quality=q, method=6, exact=True)
        if b.tell() <= limit or q == floor:
            return b.getvalue(), q

def load(rel):
    return Image.open(f"{ROOT}/{rel}")

def zone_mask(shape, zones, FEATHER):
    m = np.zeros(shape[:2], np.uint8)
    for z in zones:
        cv2.fillPoly(m, [np.array(z, np.int32)], 255)
    hard = m > 0
    soft = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), FEATHER / 2) * hard  # never reaches outside a zone
    return hard, soft

def clean(rgb, zones, crack, speck, strength, feather, sigma, blotch):
    CRACK, SPECK, STRENGTH, SIGMA, BLOTCH = crack, speck, strength, sigma, blotch
    hard, soft = zone_mask(rgb.shape, zones, feather)
    # keep the dark features that reach into a zone (brow ends, lashes, beard, hair) exactly as they are
    lum0 = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    feature = cv2.GaussianBlur(lum0, (0, 0), 3) < 0.6 * np.median(lum0[hard])
    feature = cv2.dilate(feature.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    soft = soft * cv2.GaussianBlur((~feature).astype(np.float32), (0, 0), 2)
    f = rgb.astype(np.float32)
    lum = f @ np.float32([0.299, 0.587, 0.114])
    low = cv2.GaussianBlur(lum, (0, 0), SIGMA)
    high = lum - low
    # dark thin cracks and specks are the strongly negative fine detail; ease them toward the local tone, keep the rest
    dark = np.clip((-high - CRACK) / CRACK, 0, 1)            # 0 below CRACK, 1 at twice CRACK
    lift = -high * dark * STRENGTH                          # how much each crack pixel is lifted
    # specks (a few px wide) are the same at a wider scale
    high2 = lum - cv2.GaussianBlur(lum, (0, 0), SIGMA * 2.5)
    speck = np.clip((-high2 - SPECK) / SPECK, 0, 1)
    lift = np.maximum(lift, -high2 * speck * STRENGTH)
    dark = np.maximum(dark, speck)
    # blotches: even out mid-scale tone swings a little, around a wider blur
    mid = low - cv2.GaussianBlur(lum, (0, 0), SIGMA * 4)
    lift += np.maximum(-mid, 0) * BLOTCH                 # only lift dark blotches; never dull a highlight
    # add the lift in the local colour (the blurred colour per unit of brightness), so a lifted crack takes the
    # surrounding gold or skin tone instead of a stretched, over-saturated version of its own dark colour
    tint = cv2.GaussianBlur(f, (0, 0), SIGMA * 2) / np.maximum(cv2.GaussianBlur(lum, (0, 0), SIGMA * 2), 1)[..., None]
    # near hair, ears and shadow the local ratio swings (grey or orange patches), so keep it close to the zone's own skin tint
    skin = hard & ~feature
    base = np.median(f[skin] / np.maximum(lum[skin], 1)[:, None], axis=0).astype(np.float32)
    tint = np.clip(tint, base * 0.92, base * 1.08)
    out = f + (lift * soft)[..., None] * tint
    out = np.where(hard[..., None], out, f)
    return np.clip(np.rint(out), 0, 255).astype(np.uint8), hard, int(((dark > 0) & hard).sum())

def fit_similarity(big, small, hard):
    """Similarity transform big -> small, matched on the area around the zones (the man), not the whole room."""
    ys, xs = np.where(hard)
    m = 260
    x0, x1, y0, y1 = max(xs.min() - m, 0), min(xs.max() + m, big.shape[1]), max(ys.min() - m, 0), min(ys.max() + m, big.shape[0])
    roi = np.zeros(big.shape[:2], np.uint8); roi[y0:y1, x0:x1] = 255
    sift = cv2.SIFT_create(6000)
    k1, d1 = sift.detectAndCompute(cv2.cvtColor(big, cv2.COLOR_RGB2GRAY), roi)
    k2, d2 = sift.detectAndCompute(cv2.cvtColor(small, cv2.COLOR_RGB2GRAY), None)
    good = [a for a, b in cv2.BFMatcher().knnMatch(d1, d2, k=2) if a.distance < 0.7 * b.distance]
    p1 = np.float32([k1[g.queryIdx].pt for g in good]); p2 = np.float32([k2[g.trainIdx].pt for g in good])
    A, inl = cv2.estimateAffinePartial2D(p1, p2, method=cv2.RANSAC, ransacReprojThreshold=2)
    assert A is not None and inl.sum() >= 40, f"could not place the man in the smaller picture ({0 if inl is None else int(inl.sum())} matches)"
    warped = cv2.warpAffine(big, A, (small.shape[1], small.shape[0]), flags=cv2.INTER_AREA)
    zone = cv2.warpAffine(hard.astype(np.uint8), A, (small.shape[1], small.shape[0])) > 0
    err = np.abs(warped.astype(int) - small.astype(int)).mean(2)[zone].mean()
    assert err < 12, f"the smaller picture's face is not the same art (mean {err:.1f} levels off)"
    return A

def run(preview=None):
    report = {}
    for name, job in JOBS.items():
        big = load(job["big"]); mode = big.mode
        arr = np.array(big.convert("RGBA" if mode == "RGBA" else "RGB"))
        rgb = arr[..., :3].copy()
        new, hard, ncrack = clean(rgb, job["zones"], **{**DEFAULTS, **job.get("params", {})})
        assert (new[~hard] == rgb[~hard]).all(), "a pixel outside the zones changed"
        diff = new.astype(np.int16) - rgb.astype(np.int16)
        outs = [(job["big"], new, arr)]
        for rel in job["small"]:
            s = load(rel); sarr = np.array(s.convert("RGBA" if mode == "RGBA" else "RGB"))
            h, w = sarr.shape[:2]
            if abs(w / h - rgb.shape[1] / rgb.shape[0]) < 1e-3:
                d = cv2.resize(diff.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
                zone_small = cv2.resize(hard.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
            else:
                A = fit_similarity(rgb, sarr[..., :3], hard)
                d = cv2.warpAffine(diff.astype(np.float32), A, (w, h), flags=cv2.INTER_AREA)
                zone_small = cv2.warpAffine(hard.astype(np.uint8), A, (w, h), flags=cv2.INTER_NEAREST) > 0
                report.setdefault(name, {})[rel + " fit"] = np.round(A, 4).tolist()
            zone_small = cv2.dilate(zone_small.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
            d[~zone_small] = 0
            snew = np.clip(np.rint(sarr[..., :3].astype(np.float32) + d), 0, 255).astype(np.uint8)
            outs.append((rel, snew, sarr))
        report.setdefault(name, {}).update({"cracks_filled_px": ncrack, "zone_px": int(hard.sum())})
        for rel, rgbn, src in outs:
            full = src.copy(); full[..., :3] = rgbn
            img = Image.fromarray(full)
            if preview:
                img.save(os.path.join(preview, f"skin_{rel.rsplit('/',1)[1]}.png"))
            else:
                data, q = encode(img, int(os.path.getsize(f"{ROOT}/{rel}") * 1.06))
                open(f"{ROOT}/{rel}", "wb").write(data)
                report[name][rel] = {"q": q, "sha256": hashlib.sha256(data).hexdigest()}
    return report

if __name__ == "__main__":
    import json
    pv = tempfile.mkdtemp(prefix="skin_preview_") if "--preview" in sys.argv else None
    if pv: print("preview folder:", pv)
    print(json.dumps(run(pv), indent=1))

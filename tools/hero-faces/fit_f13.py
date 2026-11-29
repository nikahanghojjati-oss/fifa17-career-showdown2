#!/usr/bin/env python3
"""F-13 Statistics Daniel, step 1: fit the picture Nik made for Daniel (2026-11-29, ChatGPT chat mode, an edit of the 660 px
crop of the Wooden 2X Board plate at (380, 60); tools/hero-faces/inputs/F-13) back into that plate, giving the FIT_2X.png
build_board_daniel.py takes.

1. Fit: resize to the 660 px square, align on the room only (SIFT outside the hero mask, partial affine, RANSAC 3 px).
2. Cheek: the new face is up to ~16 px wider on image-right than the hero mask (B7's, unchanged), so the outer cheek is
   pulled in to sit inside it. Nik (2026-11-29 03:47 UTC) saw a dent under the cheekbone when each row was pulled to the
   mask edge on its own, so the pull is ONE smooth curve over the cheek (41-row max, 14-row blur), and each row is measured
   against the new cheek's own smoothed outline: the outline keeps its shape and just sits inside the mask.

  python3 tools/hero-faces/fit_f13.py RAW.png BEFORE_2X.webp OUT_FIT_2X.png
"""
import os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MASK = os.path.join(ROOT, "tools", "clubhouse-themes", "masks", "ENV_BOARD_PLATE_HC_V3_1920.png")
X0, Y0, S = 380, 60, 660
CX = 330  # the face centre in the square; the pull grows from here to the cheek


def sm(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def fit(raw_path, before_2x_path, out_path):
    plate = np.array(Image.open(before_2x_path).convert("RGB"))
    H, W = plate.shape[:2]
    ref = plate[Y0:Y0 + S, X0:X0 + S].copy()
    r0 = cv2.resize(np.array(Image.open(raw_path).convert("RGB")), (S, S), interpolation=cv2.INTER_AREA)
    g1 = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY); g2 = cv2.cvtColor(r0, cv2.COLOR_RGB2GRAY)
    hm = np.asarray(Image.open(MASK).convert("L").resize((W, H), Image.LANCZOS), np.float32)[Y0:Y0 + S, X0:X0 + S] / 255
    room = ((cv2.dilate((hm > 0.05).astype(np.uint8), np.ones((15, 15))) == 0) * 255).astype(np.uint8)
    # the smooth panelling has few corners, so SIFT looks for low-contrast ones too
    sift = cv2.SIFT_create(20000, contrastThreshold=0.005); k1, d1 = sift.detectAndCompute(g1, room); k2, d2 = sift.detectAndCompute(g2, None)
    m = [a for a, b in cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2) if a.distance < 0.8 * b.distance]
    p1 = np.float32([k1[x.queryIdx].pt for x in m]); p2 = np.float32([k2[x.trainIdx].pt for x in m])
    A, inl = cv2.estimateAffinePartial2D(p2, p1, method=cv2.RANSAC, ransacReprojThreshold=3)
    al = cv2.warpAffine(r0, A, (S, S), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)

    # where the new cheek passes the hero mask edge, row by row
    d = np.abs(al.astype(int) - ref.astype(int)).max(2)
    out = hm < 0.5; dist = cv2.distanceTransform(out.astype(np.uint8), cv2.DIST_L2, 5)
    strip = (d > 30) & out & (dist > 1); strip[:, :400] = False; strip[:250] = False
    need = np.zeros(S, np.float32); c = np.full(S, np.nan, np.float32)
    for y in range(S):
        ins = np.where(hm[y, CX:] >= 0.5)[0]; edge = CX + ins.max() if len(ins) else 0
        xs = np.where(strip[y])[0]
        if len(xs): c[y] = xs.max(); need[y] = c[y] - edge + 1.5
    ys = np.where(~np.isnan(c))[0]
    cc = cv2.GaussianBlur(np.interp(np.arange(S), ys, c[ys]).astype(np.float32).reshape(-1, 1), (1, 0), 10).ravel()
    s = cv2.GaussianBlur(cv2.dilate(need.reshape(-1, 1), np.ones((41, 1))), (1, 0), 14).ravel()
    s *= max(1.0, float(np.where(need > 0, need / np.maximum(s, 1e-3), 0).max()))  # still reaches every row's need
    x = np.arange(S, dtype=np.float32)
    mx = np.tile(x, (S, 1)); my = np.tile(x[:, None], (1, S))
    for y in range(S):
        if s[y] <= 0.05: continue
        e = cc[y]
        g = sm((x - CX) / (e - CX)) * (x <= e + 30) + (x > e + 30) * (1 - sm((x - e - 30) / 40))
        mx[y] = x + s[y] * g
    al = cv2.remap(al, mx, my, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    res = plate.copy(); res[Y0:Y0 + S, X0:X0 + S] = al
    Image.fromarray(res).save(out_path)
    return A, int(inl.sum()), len(m), float(s.max())


if __name__ == "__main__":
    A, n, of, pull = fit(*sys.argv[1:4])
    print("affine", np.round(A, 4).tolist(), "inliers", n, "/", of, "cheek pull px", round(pull, 1))

#!/usr/bin/env python3
"""F-11 Archive Daniel, step 1: fit the picture Nik made for Daniel (2026-11-29, ChatGPT chat mode, an edit of the 620 px
crop of the Wooden 2X Archive plate at (420, 60)) back into that plate, giving the FIT_2X.png build_archive_daniel.py takes.

The picture is resized to the 620 px square, aligned to the plate on the room only (SIFT outside the hero mask, partial
affine, RANSAC 3 px) and pasted into the square. Nothing outside the square changes; build_archive_daniel.py then keeps only
his head inside the hero mask, with a ~6 px feather.

  python3 tools/hero-faces/fit_f11.py RAW.png BEFORE_2X.webp OUT_FIT_2X.png
"""
import os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MASK = os.path.join(ROOT, "tools", "clubhouse-themes", "masks", "ENV_ARCHIVE_PLATE_HC_V3_1920.png")
X0, Y0, S = 420, 60, 620


def fit(raw_path, before_2x_path, out_path):
    plate = np.array(Image.open(before_2x_path).convert("RGB"))
    H, W = plate.shape[:2]
    ref = plate[Y0:Y0 + S, X0:X0 + S].copy()
    r0 = cv2.resize(np.array(Image.open(raw_path).convert("RGB")), (S, S), interpolation=cv2.INTER_AREA)
    g1 = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY); g2 = cv2.cvtColor(r0, cv2.COLOR_RGB2GRAY)
    # match on the room only (outside the hero) so the face change does not pull the fit
    hm = np.asarray(Image.open(MASK).convert("L").resize((W, H), Image.LANCZOS), np.float32)[Y0:Y0 + S, X0:X0 + S] / 255
    room = ((cv2.dilate((hm > 0.05).astype(np.uint8), np.ones((15, 15))) == 0) * 255).astype(np.uint8)
    sift = cv2.SIFT_create(8000); k1, d1 = sift.detectAndCompute(g1, room); k2, d2 = sift.detectAndCompute(g2, None)
    m = [a for a, b in cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2) if a.distance < 0.75 * b.distance]
    p1 = np.float32([k1[x.queryIdx].pt for x in m]); p2 = np.float32([k2[x.trainIdx].pt for x in m])
    A, inl = cv2.estimateAffinePartial2D(p2, p1, method=cv2.RANSAC, ransacReprojThreshold=3)
    al = cv2.warpAffine(r0, A, (S, S), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    out = plate.copy(); out[Y0:Y0 + S, X0:X0 + S] = al
    Image.fromarray(out).save(out_path)
    return A, int(inl.sum()), len(m)


if __name__ == "__main__":
    A, n, of = fit(*sys.argv[1:4])
    print("affine", np.round(A, 4).tolist(), "inliers", n, "/", of)

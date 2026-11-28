"""F-10 League Roulette: Nik's hair edge (Duet P4, Nik 2026-11-28 "part of hair that's invisible").

On the V4 Box plate Nik's black hair sits on the dark stadium window, so its top and left edge disappear (hair about 24
levels, window about 21). This lays a soft warm rim light, as from the stadium lamps above, on the outer few px of his hair,
and takes out the white specks on top of it. Only Nik's hair inside the hero cut (masks/ENV_BOX_PLATE_HC_V4_1920.png) changes:
nothing outside that cut, nothing below his ears, no skin (only dark hair pixels). He gets no slimmer: the cut and the
hair stay where they are, the hair edge only gets lighter. Made at 2X; 1X and 1920 get the same change, resized.
The clubhouse copies get it through paint.py (the Wooden men and hair are laid on every painted room).

usage: python3 tools/hero-faces/hair_rim.py [--preview DIR]"""
import sys, os, io, json, hashlib
import numpy as np, cv2
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/clubhouse-themes"))
import paint as P
PLATES = os.path.join(ROOT, "visual-assets/v10_1/plates-hc")
BOX = (2230, 140, 2640, 395)   # 2X: Nik's hair, above his ears
GAIN = 0.8    # the hair edge is lit to 1.8x its own brightness, fading inward
RIM = 6.0     # levels added at the very edge of his hair
DEPTH = 3.5    # px at 2X: how fast the rim fades inward
REACH = 12     # px at 2X: rim stops this far inside the cut
BAND_DARK = 40.0   # luminance: outside the cut only hair this dark is lit (not the window rail)
HAIR = 60.0    # luminance: darker than this is hair (skin is far brighter)
WARM = np.float32([1.0, 0.86, 0.70])   # the lamps' warm white
SPECK = 12.0   # levels brighter than the hair around it: a speck

def hair_matte(w, raw):
    """How much each pixel is Nik's hair edge to light: 1 inside the hero cut; just outside it, in the band of hair that
    paint.py lays on every clubhouse (hair_over_empty), the same soft hair weight paint.py uses, so the lit edge and the
    laid hair are one."""
    S = (w.shape[1], w.shape[0]); s = S[0] / 1920
    bw = Image.open(P.WOOD_EMPTY_V4).convert("RGB")
    if bw.size != S: bw = bw.resize(S, Image.LANCZOS)
    bw = np.asarray(bw, np.float32)
    dist = cv2.distanceTransform((raw < 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    ad = np.clip((np.abs(w - bw).max(-1) - P.HAIR_T0) / (P.HAIR_T1 - P.HAIR_T0), 0, 1)
    ad = cv2.GaussianBlur(ad, (0, 0), 0.6 * s)
    return np.where(raw >= 0.5, 1.0, np.where(dist < (P.HAIR_GROW - P.HAIR_RAMP) * s, ad, 0.0)).astype(np.float32)

def fix2x(w, raw):
    lum = w @ np.float32([0.299, 0.587, 0.114])
    wt = hair_matte(w, raw)
    box = np.zeros(wt.shape, bool); x0, y0, x1, y1 = BOX; box[y0:y1, x0:x1] = True
    # hair is judged on a median, so a bright speck on the hair still counts as hair; outside the cut only real dark hair
    med = cv2.medianBlur(np.clip(w, 0, 255).astype(np.uint8), 9).astype(np.float32)
    medl = med @ np.float32([0.299, 0.587, 0.114])
    mb = cv2.GaussianBlur(medl, (0, 0), 2)
    hair = box & (((raw >= 0.5) & (mb < HAIR)) | ((raw < 0.5) & (wt > 0.2) & (lum < BAND_DARK)))
    wt = wt * hair
    out = w.copy()
    # specks: small bright dots inside the cut's hair, set to the hair around them
    inner = hair & (raw >= 0.5)
    speck = inner & (lum - medl > SPECK)
    speck = cv2.dilate(speck.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & inner
    out[speck] = med[speck]
    # rim: from the hair's own outer edge inward, fading, more on top than toward the ears
    region = (raw >= 0.5) | (hair_matte(w, raw) > 0.5)     # the man with his hair band: the edge is its outline, not the hairline
    d = cv2.distanceTransform(region.astype(np.uint8), cv2.DIST_L2, 5)
    ramp = np.exp(-np.maximum(d - 1, 0) / DEPTH) * (d < REACH)
    ramp = np.where(region, ramp, 1.0)                      # the soft fringe outside is all edge
    ys = np.arange(wt.shape[0], dtype=np.float32)[:, None]
    fall = np.clip((BOX[3] - ys) / 90.0, 0.35, 1.0)
    # light the strands, not the gaps: scale the hair's own brightness (its strand texture stays) plus a little warm light
    k = cv2.GaussianBlur(ramp * fall * wt, (0, 0), 0.8) * (wt > 0)
    out = out * (1 + GAIN * k)[..., None] + (RIM * k)[..., None] * WARM
    out = np.where((wt > 0)[..., None] | speck[..., None], out, w)
    return out, hair, int(speck.sum())

def run(preview=None):
    raw = Image.open(os.path.join(P.MASKS, P.HAIR_MASK + ".png")).convert("L")
    big = f"{PLATES}/ENV_BOX_PLATE_HC_V4_2X.webp"
    w = np.asarray(Image.open(big).convert("RGB"), np.float32)
    rw = np.asarray(raw.resize((w.shape[1], w.shape[0]), Image.LANCZOS), np.float32) / 255
    new, hair, specks = fix2x(w, rw)
    diff = new - w
    out_cut = (np.abs(diff).max(-1) > 12) & (rw < 0.5)
    rep_out = int(out_cut.sum())
    rep = {"specks_px": specks, "hair_px": int(hair.sum()), "hair_band_px_moved_2x": rep_out}
    for size in ("2X", "1X", "1920"):
        f = f"{PLATES}/ENV_BOX_PLATE_HC_V4_{size}.webp"
        im = Image.open(f).convert("RGB"); a = np.asarray(im, np.float32)
        if a.shape == w.shape: dd = diff
        else:
            dd = cv2.resize(diff, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA)
        out = Image.fromarray(np.clip(np.rint(a + dd), 0, 255).astype(np.uint8))
        if preview:
            out.save(os.path.join(preview, f"BOX_{size}.png")); continue
        old = os.path.getsize(f)
        out.save(f, "WEBP", **_q(out, old))
        rep[os.path.relpath(f, ROOT)] = hashlib.sha256(open(f, "rb").read()).hexdigest()
    return rep

def _q(img, old, floor=76):
    for q in range(90, floor - 1, -2):
        b = io.BytesIO(); img.save(b, "WEBP", quality=q, method=6)
        if b.tell() <= old * 1.06: return {"quality": q, "method": 6}
    return {"quality": floor, "method": 6}

if __name__ == "__main__":
    pv = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
    print(json.dumps(run(pv), indent=1))

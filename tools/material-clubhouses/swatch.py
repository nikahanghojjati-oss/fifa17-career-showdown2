#!/usr/bin/env python3
"""P3 (Duet): cut the people-free phone swatches from a clubhouse's finished desktop paintings, and stage the phone Image 1 PNGs.

  python3 tools/material-clubhouses/swatch.py <key>      (run from the repo root)

Method (job file, V worker step 7; B7's cut_swatch): full height at the widest mask-free column run of
masks/ENV_<ROOM>_PLATE_HC_V3_1920.png, 12 px in from each side, x1.6, WebP q90. CLUB and LOADING have no men and no
mask, so they use the strips Team G cut for Matte (matched on the Matte swatches): CLUB x 0..1104 of the 3072 painting,
LOADING the right wall x 2624..3840 of the 3840 painting scaled to 1728 high, and CLUB_MAT the materials-only strip
x 560..1050 and LOADING_MAT, a 620x730 close-up of the left wall with no lamp (Team V lessons HO-140 and HO-160:
the Club and Loading phones take a strip with no objects or lamps, or Astra copies its layout).
Writes <key>/REF_<ROOM>_<LOOK>_SWATCH.webp (the record) and src/IMG2_REF_<ROOM>_<LOOK>_SWATCH.png (what Nik attaches),
the latter centre-cropped to the phone's exact 9:16 shape (R-13, 25 Nov: Astra copies Image 2's shape, so an 802x1728
Board swatch gave 854x1840 pictures that could not be aligned),
and src/IMG1_ENV_<ROOM>_PHONE_*.png from the Wooden phone plates.
"""
import os, sys
import numpy as np
from PIL import Image

ROOMS = ["HOME", "BOARD", "OFFICE", "HALL", "ARCHIVE", "BOX", "COACHES", "TUNNEL", "CLUB", "LOADING"]
MASKS = "tools/clubhouse-themes/masks/"
HC = "project-documents/hc-art/material-clubhouses/"
PHONE = {r: f"visual-assets/v10_1/plates-hc/ENV_{r}_PHONE_HC_V3.webp" for r in ROOMS}
PHONE["CLUB"] = "visual-assets/v10_1/plates-hc/ENV_CLUB_PHONE_HC_V4.webp"
PHONE["LOADING"] = "assets/loading/ENV_LOADING_PHONE_HC.webp"


def run(room):
    m = np.asarray(Image.open(f"{MASKS}ENV_{room}_PLATE_HC_V3_1920.png").convert("L")) > 128
    col = m.any(0); best = (0, 0, 0); s = None
    for x, c in enumerate(list(col) + [True]):
        if not c and s is None: s = x
        if c and s is not None:
            if x - s > best[0]: best = (x - s, s, x)
            s = None
    _, a, b = best
    return round((a + 12) * 1.6), round((b - 12) * 1.6)


# Rooms whose Image 2 is cut so its counter rail sits where the phone Image 1 has it: (rail y in the 1728-high swatch,
# rail % of the phone height). R-13 try 2 (25 Nov): a centre crop kept the desktop Board's tall leather panel and the
# rail at 79%, and Astra rebuilt the phone room to match. Measure the rail for each room before its ticket goes out.
ANCHOR = {"BOARD": (1286, 52)}
# Rooms whose desktop strip is full of objects (Office: lamp, olive tree, ball): Image 2 is built at native scale from a
# plain leather wall patch over a plain marble desk patch, the desk edge at the phone's % (box in the 3072x1728 painting).
# leather wall over the calmest counter stone, wherever the desktop strip holds objects (Hall: door and rug; Archive: shelves and plinth)
COMPOSE = {"OFFICE": ((40, 300, 340, 513), (700, 1180, 1000, 1500), 40),
           "HALL": ((1840, 314, 2080, 600), (480, 1585, 720, 1726), 67),
           "ARCHIVE": ((0, 0, 220, 760), (440, 1400, 660, 1600), 50),
           # Box: the desktop strip is two thirds stadium window, which Astra would copy up to the top; lower left leather panel over calm stone
           "BOX": ((25, 1084, 225, 1290), (1880, 1530, 2080, 1680), 58),
           # Coaches: the centre cut was four tall windows and a thick bright vein; a leather wall patch (left wall, under the shelf) over calm stone
           "COACHES": ((420, 470, 620, 609), (1180, 1310, 1380, 1527), 39),
           # Tunnel: the centre cut was the whole tunnel and floor mat, which Astra would copy; its counter strip is too short, so the stone comes from the Coaches painting
           "TUNNEL": ((145, 322, 345, 500), (1180, 1310, 1380, 1488), 50),
           # Home (E-12, 26 Nov): the widest mask-free column of the Emerald Home painting holds armchairs, a lamp and a blanket, which Astra copies;
           # plain upper wall over the Office desk stone (the Home counter strip is too short for the phone's 50%)
           "HOME": ((100, 300, 300, 540), (700, 1180, 900, 1400), 50)}
STONE_FROM = {"TUNNEL": "COACHES", "HOME": "OFFICE"}
# Per-look boxes where a look's own painting puts something else in the shared box (L-12, 26 Nov: the Lapis Home upper
# wall at the shared box is plain dark ceiling; its tooled Persian leather panels sit lower, left of the window).
COMPOSE_LOOK = {"LAPIS": {"HOME": ((360, 575, 560, 905), (700, 1180, 900, 1400), 50)},
               # Rose Quartz (28 Nov): the shared box is the plain plum ceiling and moulding, so Image 2 showed no wall stone;
               # the lamp-lit rose quartz wall slab left of the window, over the Office desk stone.
               "ROSEQUARTZ": {"HOME": ((420, 590, 620, 870), (700, 1180, 900, 1400), 50)},
               # Amethyst (28 Nov): the carved crests sit in the shared boxes (Board wall, Office left panel, Coaches counter front),
               # and Astra copies a badge from Image 2; plain lower wall panel of the Board between the men, calm counter left of the
               # Coaches crest.
               "AMETHYST": {"BOARD": ((1300, 1090, 1500, 1275), (1300, 1340, 1500, 1528), 52),
                            "OFFICE": ((1300, 1090, 1500, 1275), (700, 1180, 900, 1400), 40),
                            "COACHES": ((420, 470, 620, 609), (600, 1310, 800, 1527), 39),
                            "TUNNEL": ((145, 322, 345, 500), (600, 1310, 800, 1488), 50)},
                # V-12 (29 Nov): the Viola Home shared box is the unlit upper wall, a flat grey-mauve; the lit alcove marble
                # left of the lamp-lit sideboard holds one soft wine vein and no objects
                "VIOLA": {"HOME": ((380, 560, 580, 700), (700, 1180, 900, 1400), 50)},
               # Turquoise (28 Nov): the shared Home box is the plain deep teal ceiling, and the shared Tunnel box is the black stone
               # pillar the tunnel fix made (TQ-8 E1), so Image 2 showed no turquoise; Home uses the Rose Quartz box (the veined
               # turquoise slab left of the window), Tunnel the veined turquoise slab under the right wall lamp.
               "TURQUOISE": {"HOME": ((420, 590, 620, 870), (700, 1180, 900, 1400), 50),
                             "TUNNEL": ((2740, 460, 2940, 638), (1180, 1310, 1380, 1488), 50)}}
# Rooms whose Image 2 wall comes from another room's painting (look-specific), like STONE_FROM for the stone.
WALL_FROM_LOOK = {"AMETHYST": {"OFFICE": "BOARD"}}
# Look-specific materials-only boxes (room, box), replacing MAT_BOX for that look.
MAT_BOX_LOOK = {"AMETHYST": {"CLUB_MAT": ("LOADING", (3300, 620, 3550, 1064))}}
# Per-look Loading materials box (V-21, 29 Nov): the shared box in the Viola Loading painting is mostly a dark fluted
# ebony door panel, which Astra would spread over the phone walls; this is the marble pillar face beside it, one vein, no rail.
LOADING_MAT_LOOK = {"VIOLA": (440, 560, 720, 1058)}
# R-20 (26 Nov): the Club materials strip held a window band, a floor with a vein and an armchair edge, none of which the Club phone
# has; IMG2_REF_CLUB_MAT_<LOOK>_SWATCH.png is now one stitched leather wall panel cut from the accepted desktop painting at this box (9:16).
MAT_BOX = {"CLUB_MAT": ("CLUB", (600, 578, 850, 1022))}  # room whose accepted desktop painting gives the stone patch


def compose(p, name, q=None):
    (wa, wb, wc, wd), (da, db, dc, dd), pc = COMPOSE[name]
    w = wc - wa; h = round(w * 16 / 9); t = round(h * pc / 100)
    im = Image.new("RGB", (w, h))
    im.paste(p.crop((wa, wd - t, wc, wd)), (0, 0)); im.paste((q or p).crop((da, db, dc, db + h - t)), (0, t))
    return im


def fit916(im, name=None):
    """Crop to the 9:16 shape of the phone Image 1 (1179x2096): around the counter rail where ANCHOR has it, else centred."""
    w, h = im.size
    if name in ANCHOR:
        y, pc = ANCHOR[name]; f = pc / 100
        nh = int(min(y / f, (h - y) / (1 - f), w * 16 / 9)); nw = round(nh * 9 / 16)
        t = round(y - f * nh); l = (w - nw) // 2
        return im.crop((l, t, l + nw, t + nh))
    if w / h < 9 / 16:
        nh = round(w * 16 / 9); t = (h - nh) // 2; return im.crop((0, t, w, t + nh))
    nw = round(h * 9 / 16); l = (w - nw) // 2; return im.crop((l, 0, l + nw, h))


# E-13 (26 Nov): the desktop paintings' counter stone reads as soft smoke at swatch scale, and Astra copied it (Board phone
# try 1 came back with a smoky counter although the prompt asked for crisp growth lines). Where a look has an accepted phone
# counter with crisp growth lines, Image 2's stone below the rail is replaced by a patch of it (box in that phone master).
CRISP_STONE = {"EMERALD": ("ENV_HOME_PHONE_EMERALD_P1.webp", (0, 1330, 1179, 1900)),
               # V-12/V-13 (29 Nov): both Viola phone first tries copied the desktop swatch's feathered veins and needed a vein
               # polish; the Home phone's polished counter (T1E1, one smooth band) now gives Image 2's stone below the rail.
               "VIOLA": ("ENV_HOME_PHONE_VIOLA_P1.webp", (0, 1090, 1179, 1740))}
RAIL_PC = {"BOARD": ANCHOR["BOARD"][1], **{k: v[2] for k, v in COMPOSE.items()}}


def crisp(im, name, look, out):
    """Paste the look's crisp counter stone under the rail of Image 2 (the rail is found as the gold row nearest RAIL_PC)."""
    if look not in CRISP_STONE or name not in RAIL_PC or name == "HOME":
        return im
    a = np.asarray(im).astype(float); w, h = im.size
    if name in COMPOSE:
        y = round(h * RAIL_PC[name] / 100)  # compose() puts the wall/stone seam exactly here
        return paste_stone(im, y, look, out)
    gold = (a[..., 0] + a[..., 1]) / 2 - a[..., 2]; row = gold.mean(1)
    e = round(h * RAIL_PC[name] / 100); lo, hi = max(0, e - h // 12), min(h, e + h // 12)
    y = lo + int(np.argmax(row[lo:hi]))
    top = row[y]; n = 0
    while y + 1 < h and n < h // 40 and row[y + 1] > top * 0.5: y += 1; n += 1
    y += 2
    return paste_stone(im, y, look, out)


def paste_stone(im, y, look, out):
    w, h = im.size
    f, box = CRISP_STONE[look]; st = Image.open(out + f).convert("RGB").crop(box)
    sc = max(w / st.width, (h - y) / st.height); st = st.resize((round(st.width * sc), round(st.height * sc)), Image.LANCZOS)
    im = im.copy(); im.paste(st.crop((0, 0, w, h - y)), (0, y)); return im


def main():
    key = sys.argv[1].lower(); LOOK = key.upper()
    out, src = f"{HC}{key}/", f"{HC}src/"
    COMPOSE.update(COMPOSE_LOOK.get(LOOK, {})); MAT_BOX.update(MAT_BOX_LOOK.get(LOOK, {}))
    if "BOARD" in COMPOSE: ANCHOR.pop("BOARD", None)
    WALL_FROM = WALL_FROM_LOOK.get(LOOK, {})
    cuts = {}
    for room in ROOMS:
        p = Image.open(f"{out}ENV_{room}_PLATE_{LOOK}_P1_2X.webp").convert("RGB")
        if room == "CLUB":
            cuts["CLUB"] = p.crop((0, 0, 1104, 1728)); cuts["CLUB_MAT"] = p.crop((560, 0, 1050, 1728))
        elif room == "LOADING":
            cuts["LOADING"] = p.crop((2624, 0, 3840, 2160)).resize((973, 1728), Image.LANCZOS)
            cuts["LOADING_MAT"] = p.crop(LOADING_MAT_LOOK.get(LOOK, (60, 700, 680, 1430)))
        else:
            a, b = run(room); cuts[room] = p.crop((a, 0, b, 1728))
    for name, im in cuts.items():
        im.save(f"{out}REF_{name}_{LOOK}_SWATCH.webp", quality=90)
        im2 = compose(Image.open(f"{out}ENV_{WALL_FROM.get(name, name)}_PLATE_{LOOK}_P1_2X.webp").convert("RGB"), name, Image.open(f"{out}ENV_{STONE_FROM.get(name, name)}_PLATE_{LOOK}_P1_2X.webp").convert("RGB") if name in STONE_FROM or name in WALL_FROM else None) if name in COMPOSE else (Image.open(f"{out}ENV_{MAT_BOX[name][0]}_PLATE_{LOOK}_P1_2X.webp").convert("RGB").crop(MAT_BOX[name][1]) if name in MAT_BOX else fit916(im, name)); im2 = crisp(im2, name, LOOK, out); im2.save(f"{src}IMG2_REF_{name}_{LOOK}_SWATCH.png")
        print("swatch", name, im.size, "image 2", im2.size)
    for room in ROOMS:
        f = PHONE[room]; n = "IMG1_" + os.path.basename(f).replace(".webp", ".png")
        if not os.path.exists(src + n):
            im = Image.open(f).convert("RGB"); im.save(src + n); print("image 1", n, im.size)


if __name__ == "__main__":
    main()

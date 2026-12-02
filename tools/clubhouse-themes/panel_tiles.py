#!/usr/bin/env python3
"""The panel marble of each premium clubhouse (css/r78-marble-tile-<theme>.webp, 256 px, tiled behind every panel), cut from
that clubhouse's own painted material slab (plates-hc/<theme>/TILE_SLAB_HC_V1_512.webp; Wooden's css/r78-marble-tile.webp from plates-hc/TILE_SLAB_HC_V1_512.webp), so panels show the clubhouse's stone,
never the old shared metal grade (Nik 2026-11-25: only the premium versions, for every material).
Wooden and Metallic Black keep their slab as painted (near-black granite). Platinum and Premium Matte Black press the slab's veins into a
dark band so light text on the panels keeps its contrast: Platinum a grey marble with darker veins, Matte a graphite slate, Ruby a deep oxblood marble, Emerald a deep bottle-green malachite, Lapis a deep ultramarine lapis lazuli, Rose Quartz a deep plum-rose quartz, Amethyst a deep clear violet amethyst, Viola a greyed-violet Calacatta Viola in shadow with darker wine veins, Turquoise a deep teal Persian turquoise.
Run after paint.py; then manifest.py."""
import os
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SLAB = os.path.join(ROOT, "visual-assets", "v10_1", "plates-hc", "%s", "TILE_SLAB_HC_V1_512.webp")
def slab(theme): return SLAB.replace("%s" + os.sep, "") if theme == "wooden" else SLAB % theme   # Wooden's rooms sit in plates-hc/ itself
def dest(theme): return os.path.join(ROOT, "css", "r78-marble-tile.webp" if theme == "wooden" else f"r78-marble-tile-{theme}.webp")
BAND = {# Wooden Clubhouse (no data-clubhouse attribute, css/r78-marble-tile.webp): the Wooden lounge's own dark charcoal stone, kept as
        # painted (Nik 2026-12-01: Wooden still showed the old black-and-gold marble on the music player and error screens)
        "wooden": None,
        "silver": ((0x17, 0x19, 0x1c), (0x36, 0x39, 0x3e)), "matte": ((0x18, 0x19, 0x1b), (0x34, 0x35, 0x38)), "black": None,
        # Ruby Clubhouse: the red Rosso Levanto slab pressed into a deep oxblood band (wine near-black to dark oxblood) so light text keeps its contrast
        "ruby": ((0x22, 0x08, 0x0d), (0x4e, 0x16, 0x22)),
        # Emerald Clubhouse: the malachite slab pressed into a deep bottle-green band (green near-black to dark bottle green) so light text keeps its contrast
        "emerald": ((0x0b, 0x1e, 0x16), (0x16, 0x40, 0x2c)),
        # Lapis Clubhouse: the lapis lazuli slab pressed into a deep ultramarine band (blue near-black to dark lapis blue) so light text keeps its contrast
        "lapis": ((0x08, 0x14, 0x30), (0x14, 0x30, 0x6a)),
        # Rose Quartz Clubhouse: the rose quartz slab pressed into a deep plum-rose band (plum near-black to deep dusty rose, never violet) so ivory text keeps its contrast
        "rosequartz": ((0x2e, 0x12, 0x30), (0x5a, 0x2a, 0x4e)),
        # Amethyst Clubhouse: the amethyst slab pressed into a deep clear violet band (violet near-black to deep violet, never plum or blue) so ivory text keeps its contrast
        "amethyst": ((0x1a, 0x12, 0x30), (0x3e, 0x2c, 0x70)),
        # Viola Clubhouse: the pale Calacatta Viola slab pressed into a greyed-violet band (the marble's own shadow tone: aubergine-grey
        # near-black to soft greyed violet, greyer than Amethyst's clear violet and never Rose Quartz's plum) so the wine veins read dark and cool white text keeps its contrast
        "viola": ((0x1e, 0x17, 0x28), (0x4c, 0x42, 0x60)),
        # Turquoise Clubhouse: the Persian turquoise slab pressed into a deep teal band (teal near-black to dark turquoise, never Lapis blue or Emerald green) so ivory text keeps its contrast
        "turquoise": ((0x08, 0x22, 0x28), (0x14, 0x4a, 0x56))}

def tile(theme):
    img = Image.open(slab(theme)).convert("RGB").resize((256, 256), Image.LANCZOS)
    if BAND[theme] is None: return img
    s = np.asarray(img, float); L = s.mean(-1)
    lo, hi = np.percentile(L, 1), np.percentile(L, 99); n = np.clip((L - lo) / (hi - lo), 0, 1)
    base, top = (np.array(c, float) for c in BAND[theme])
    return Image.fromarray((base + (top - base) * n[..., None]).clip(0, 255).astype("uint8"))

if __name__ == "__main__":
    for theme in BAND:
        out = dest(theme)
        tile(theme).save(out, "WEBP", quality=90)
        print("built", os.path.relpath(out, ROOT), os.path.getsize(out), "bytes")

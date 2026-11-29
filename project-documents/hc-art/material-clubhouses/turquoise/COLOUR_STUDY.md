# Colour study: Turquoise Clubhouse

Nik's pick (28 Nov 2026, Duet thread): the clubhouse first planned as Rhodochrosite (Murano glass gallery) looked cheap and too pink next to Rose Quartz and Amethyst. Nik asked for a newer colour and suggested a volcanic stone (black with red, orange and gold veins), picked "Mix" (turquoise walls, volcanic black stone, platinum trim) and said "Yes" to the name Turquoise Clubhouse (09:19 UTC).

## Palette
| Part | Material | Hex |
|---|---|---|
| Walls | book-matched Persian turquoise slabs, a few long fine pale veins | #338EA0 (lamp pool #86CFE0, deeper #226778) |
| Pillars, strips, counter, floor | black volcanic stone with deep red, burnt orange and old gold veins | #141012, veins #9E2A1E / #C8601E / #B8913E |
| Doors, frames, sideboard | near-black reeded walnut | #1C1210 |
| Lines | brushed platinum | #C9C9CF |
| Seats | deep teal velvet | #1F5C68 |
| Ceiling | deep teal | #0E323E |

Nik prefers silver, platinum and carbon flecks to gold (27 Nov), so the trim is platinum. Nothing may look like Lapis (blue lapis with gold) or Rose Quartz (pale slabs, rose gold).

## Check limits (material_check.py LOOKS["TURQUOISE"])
- Hue band 170-200 degrees, share at least 0.50: turquoise and teal. Emerald's green sits under 170, Lapis's ultramarine over 200.
- col_luma_min 30: the volcanic stone and walnut are near-black with a warm cast. On the Board master 89% of the pixels the check calls brown sit under luma 40, so hue and brown count only pixels at luma 30 or more. The lit veins still count as brown. Every other look keeps the old floor of 6.
- brown_max 0.20, sat 0.30-0.85, luma 14-80, gold_max 0.04, pale_max 0.06.
- glint_max 27: on both masters every glint sits on the thin brushed platinum frame lines (Board 26.4, Home 15.6), none on stone. Every Turquoise room's score includes an eye check of the glint overlay.
- Home: hue_min 0.45, brown_max 0.33. Its two lamp-lit volcanic pillars beside the window, the walnut sideboard and table, the kept ball and the whisky are warm by identity (master: hue 0.49, brown 0.32).
- Office: hue_min 0.17, brown_max 0.75. Its only wall is the far-left turquoise panel and the volcanic desk fills the lower half; a flat top seen from above catches the lamp (median luma 27, the Board counter's face 15), so 80% of the "brown" is lit desk stone and the rest the kept ball, papers, cup, shade and olive tree (T1: hue 0.18, brown 0.74).
- Hall: hue_min 0.42, brown_max 0.46. The lit volcanic floor and stairs, the two lamp-lit volcanic columns, the reeded walnut door and side table, the kept leather bag and the gold-patterned runner rug are warm by design; every wall is turquoise (T1E1: hue 0.43, brown 0.45).
- Archive: hue_min 0.42, brown_max 0.52. The huge volcanic counter, the volcanic arches and the walnut shelves fill the centre; both side walls are turquoise (T1: hue 0.43, brown 0.51).
- Directors' box: brown_max 0.34. The big volcanic counter, the walnut window frames and cabinet, the amber decanter and the yellow scarf (T1: hue 0.58, brown 0.34).
- Coaches' room: hue_min 0.30, brown_max 0.42. Turquoise is only the two side walls; the walnut window wall and cabinet, the volcanic counter and the kept balls, boots and papers fill the rest (T1: hue 0.31, brown 0.41).
- Players' tunnel: brown_max 0.34. The brown share is the warm-black volcanic stone on the pillars, frames and counter, the walnut handrails and skin; no wood is left (T1E1: brown 0.33).
- Club room: hue_min 0.40, brown_max 0.48. The black volcanic floor and counter fill nearly half the frame, with walnut shelves and the kept trophies, balls and banners (T1: hue 0.42, brown 0.47).
- Loading tunnel: brown_max 0.30. No wood is left; the brown share is the warm-black stone on the many pillars, the counter and the walnut rails (T1: brown 0.28).
- Slab: sat up to 1.0, detail_min 0.90. The locked rooms' turquoise itself measures sat 0.8 to 0.94 with almost no red (Board median #066466), and the slab is one calm field (T1: median #035861, sat 0.97, detail 1.01).
- Home phone: sat from 0.20, brown_max 0.27. The black volcanic counter fills the lower half of the band (sat 0.19, luma 20); the wall above is the same turquoise as the desktop rooms (sat 0.96). Brown is that warm-black stone, its lit veins and the lamp pillar (T1: brown 0.25, sat 0.25).
- Office phone: hue_min 0.20, brown_max 0.75, like the desktop Office. The flat black desk top fills the lower 60% of the band (T1E1: hue 0.23, brown 0.74).
- Hall phone: brown_max 0.37, like the desktop Hall. The walnut door, table and stair rail, the kept floor tiles, the volcanic columns and the counter (T1: brown 0.36).
- Archive phone: brown_max 0.30. The volcanic counter fills the lower half and the volcanic arches catch warm light; the kept ball and books are warm (T1E1: brown 0.28).
- Box phone: sat 0.20-0.85, brown_max 0.27. The black volcanic counter fills the lower 42% of the band, as in the Home phone (T1: sat 0.28, brown 0.25).
- Coaches phone: brown_max 0.43. The reeded walnut door, the kept leather balls, the lamp shade and the counter's warm top wash (T1: brown 0.42).
- Tunnel phone: sat 0.20-0.85, brown_max 0.43. The black counter fills the lower half with its warm top wash, plus the dark floor and walnut rails (T1: sat 0.30, brown 0.42).
- Loading phone: hue_min 0.35, brown_max 0.55. No wood is left; the crop is mostly black mat, black volcanic floor and pillars (T1: hue 0.39, brown 0.52).
- League Roulette phone: brown_max 0.28. The black counter fills the lower 42%, as in the Box phone, and the side strips are near-black walnut (T1: brown 0.27).
- League Roulette desktop: brown_max 0.34, as the desktop Box. Volcanic counter, walnut cabinet, coat and scarf (T1: brown 0.32).
- Sign-in lounge desktop: Emerald's view box and floors, plus hue_min 0.45 and brown_max 0.42. The black volcanic floor fills the lower 45%, with the black pillar and gold trophies (T1: hue 0.47, brown 0.41; Wooden 0.85).
- Sign-in lounge phone: as the desktop, hue_min 0.40 and brown_max 0.40. The black floor fills the lower 40% and the pillar a sixth of the width (T1: hue 0.43, brown 0.39).

## Pilot measurements
| Master | hue | brown | sat | luma | glint | spread | detail |
|---|---|---|---|---|---|---|---|
| Board TQ2_T2E2 | 0.77 | 0.15 | 0.55 | 46.2 | 26.4 | 100 | 5.21 |
| Home TQ3_T1 | 0.49 | 0.32 | 0.57 | 38.5 | 15.6 | 118 | 5.82 |
| Office T1 | 0.18 | 0.74 | 0.39 | 49.3 | 20.7 | 179 | 5.18 |
| Hall T1E1 | 0.43 | 0.45 | | | 21.2 | | |
| Archive T1 | 0.43 | 0.51 | 0.41 | 28.1 | 5.3 | 84 | 4.23 |
| Box T1 | 0.58 | 0.34 | 0.42 | 30.7 | 7.3 | 83 | 4.60 |
| Coaches T1 | 0.31 | 0.41 | 0.44 | 23.2 | 21.2 | 86 | 4.54 |
| Tunnel T1E1 | 0.55 | 0.33 | 0.35 | 41.7 | 21.5 | 119 | 6.41 |
| Club T1 | 0.42 | 0.47 | 0.49 | 39.6 | 22.7 | 88 | 5.01 |
| Loading T1 | 0.64 | 0.28 | 0.43 | 44.4 | 5.4 | 94 | 5.38 |
| Slab T1 | 1.00 | 0.00 | 0.97 | 71.7 | 0.0 | 27 | 1.01 |
| Home phone T1 | 0.68 | 0.25 | 0.25 | 33.2 | 5.3 | 76 | 2.81 |
| Board phone T1 | 0.70 | 0.20 | 0.45 | 31.9 | 4.0 | 90 | 2.63 |
| Office phone T1E1 | 0.23 | 0.74 | 0.39 | 27.0 | 4.2 | 49 | 2.27 |
| Hall phone T1 | 0.59 | 0.36 | 0.40 | 32.8 | 8.5 | 83 | 3.36 |
| Archive phone T1E1 | 0.63 | 0.28 | 0.55 | 27.5 | 3.6 | 76 | 2.67 |
| Box phone T1 | 0.73 | 0.25 | 0.28 | 28.8 | 4.9 | 71 | 2.97 |
| Coaches phone T1 | 0.54 | 0.42 | 0.38 | 29.3 | 13.8 | 84 | 3.14 |
| Tunnel phone T1 | 0.56 | 0.42 | 0.30 | 32.5 | 0.9 | 82 | 2.12 |
| Club phone T1 | 0.81 | 0.07 | 0.75 | 58.2 | 6.2 | 85 | 3.79 |
| Loading phone T1 | 0.39 | 0.52 | 0.32 | 31.7 | 3.0 | 84 | 5.25 |
| LR phone T1 | 0.68 | 0.27 | 0.43 | 27.5 | 12.2 | 69 | 3.36 |
| LR desktop T1 | 0.57 | 0.32 | 0.36 | 27.6 | 3.4 | 93 | 4.21 |
| Club sideways T1 | 0.74 | 0.19 | 0.78 | 52.5 | 16.0 | 98 | 5.28 |
| Sign-in desktop T1 | 0.47 | 0.41 | 0.46 | 41.2 | 4.7 | 114 | 6.75 |
| Sign-in phone T1 | 0.43 | 0.39 | 0.44 | 46.3 | 4.4 | 126 | 6.08 |

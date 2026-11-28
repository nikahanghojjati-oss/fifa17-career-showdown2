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

## Pilot measurements
| Master | hue | brown | sat | luma | glint | spread | detail |
|---|---|---|---|---|---|---|---|
| Board TQ2_T2E2 | 0.77 | 0.15 | 0.55 | 46.2 | 26.4 | 100 | 5.21 |
| Home TQ3_T1 | 0.49 | 0.32 | 0.57 | 38.5 | 15.6 | 118 | 5.82 |

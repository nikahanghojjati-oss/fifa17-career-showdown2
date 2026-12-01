# Viola Clubhouse: colour study (P3, Duet, 28-29 Nov 2026)

Key `viola`, look `VIOLA`, player name **Viola Clubhouse**. Built the same way as Rose Quartz, with the skill
showdown-clubhouse-art-playbook. Per-try record: RUN_SHEET_VIOLA.md.

## Nik's direction
- Theme (28 Nov 2026, "Sounds good, start them"): Persepolis palace, pale carved marble, diamond-set details, soft violet light.
- Ancient Persian architecture, "like a Persepolis one", "not Islamic architecture".
- Left-bay style picked ("90 percent left"): cool white marble, fluted columns, double-bull capitals, platinum diamond bands;
  mixed with the middle bay in some scenes (rosette frieze in the Hall only).
- Premium and crisp, never aged; nothing like Lapis or Rose Quartz; silver and platinum over gold.
- Lock bar (28 Nov 08:44-08:45 UTC): 8 and above, if resolution, size, framing, exact pixels, object fit and colours are right.

## Palette
| Role | Hex | Material |
|---|---|---|
| Wall stone | white with a cool violet cast | Calacatta Viola marble |
| Veins | wine purple | soft, one smooth band each |
| Floors, counter faces, ceilings | #3A1838 and deeper | aubergine velvet and stone |
| Frames | aubergine-black | ebony |
| Metal | brushed platinum | diamond-set bands, never gold |
| Slab field | #5D4B62 to #6E6082 | deep violet marble (night depth target) |

## Numbers (material_check LOOKS["VIOLA"], provisional), measured on the locked masters
| Room | hue | brown | sat | pale | luma | glint | vs Rose Quartz | vs Amethyst |
|---|---|---|---|---|---|---|---|---|
| Board | 0.82 | 0.08 | 0.32 | 0.38 | 106.9 | 14.7 | 54.0 | 64.2 |
| Home | 0.68 | 0.07 | 0.40 | 0.15 | 69.1 | 7.8 | 38.1 | 38.9 |
| Office | 0.50 | 0.20 | 0.26 | 0.26 | 101.0 | 14.6 | 35.4 | 55.1 |
| Hall | 0.82 | 0.07 | 0.35 | 0.40 | 102.5 | 14.9 | 46.7 | 62.0 |
| Archive | 0.80 | 0.03 | 0.27 | 0.36 | 108.9 | 14.6 | 49.4 | 62.2 |
| Box | 0.61 | 0.05 | 0.30 | 0.25 | 78.3 | 16.0 | 41.7 | 61.1 |
| Coaches | 0.62 | 0.09 | 0.30 | 0.24 | 78.2 | 11.7 | 43.4 | 59.8 |
| Tunnel | 0.82 | 0.04 | 0.40 | 0.31 | 93.7 | 42.7 | 51.2 | 66.7 |
| Club | 0.70 | 0.08 | 0.39 | 0.21 | 75.9 | 24.8 | 35.2 | 50.2 |
| Loading | 0.92 | 0.03 | 0.44 | 0.41 | 92.9 | 25.9 | 56.8 | 63.6 |
| Slab | 1.00 | 0.00 | 0.22 | 0.00 | 79.1 | 0.0 | 21.6 | 21.5 |

Limits and why:
- **hue 270-355, share >= 0.55**: violet to wine; coloured pixels sit at a median of 297-328 degrees (slab 286).
  Office 0.48: the warm desk lamp pool and the kept ball, cup and olive tree, as on the Rose Quartz office (0.457).
- **brown <= 0.10** (Office 0.21, same reason).
- **sat 0.20-0.50**: white marble is low in saturation by design; the velvet carries the colour.
- **pale <= 0.42 and luma 14-112**: the wall stone is white marble (Nik's pick), the palest set in the game. The night
  bar is kept by the aubergine floors, counters and ceilings, and the stadium night outside.
- **glint**: per room, each locked master's value plus a small margin. 95-100% of the points sit within 4 px of a dark
  pixel: the pale counter's top edge against the dark room, the carved bull capitals and platinum diamond bands against the
  shadowed ceiling, the tunnel's ceiling light slots and step nosings, the lamps and the floodlights. None are hot spots on
  the wall stone. Tunnel is the highest (42.7) because it has twelve capitals and a row of ceiling slots.
- **slab detail >= 0.60** (measured 0.64): one calm field of soft veins with no joints. Ivory text (#F2E6D8) holds WCAG AA
  on it: contrast 6.4 at the median, 4.7 at its brightest.
- **Siblings**: every room sits 35-67 from Rose Quartz and Amethyst (bar 15); the slab 21.5 from both.

Every limit is necessary, never sufficient: the eye check and Nik's OK on the board decide.

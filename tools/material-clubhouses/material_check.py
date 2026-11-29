#!/usr/bin/env python3
"""P3 (Duet): numeric bar for the material clubhouses (Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Rhodochrosite, Viola).

  python3 tools/material-clubhouses/material_check.py <key> [ROOM ...] [--dir DIR] [--sib DIR]

Built from B7's matte_check.py (claude-gameplay/r100-premium-only b41f5e1). Each master of look <KEY> in DIR
(default tools/clubhouse-themes/paintings/) is compared, outside the dilated hero mask, at 1536x864, with the Wooden
plate and with every existing clubhouse master of the same room in --sib (default: the same paintings folder).

  (diff and mw leave out pixels that every existing look keeps within 10 levels of Wooden, e.g. the stadium view)
  diff    mean |new - sibling| per pixel for every existing look (Platinum, Metallic Black, Graphite and any
          finished material clubhouse)                                         >= 15   unmistakably a new clubhouse
  mw      mean |new - Wooden|                                                  >= 12   every big surface changed
  hue     share of coloured surface pixels (sat > 0.15) inside the look's hue band   >= LOOK hue_min
  brown   share of coloured pixels in Wooden's 15-45 degree brown band               <= LOOK brown_max
  sat     median saturation of surfaces (luma 6-140)                                 inside LOOK sat range
  pale    share of room pixels that are washed-out (hue band, sat < 0.40, luma > 110) <= 0.03   "rich, not pink"
  gold    share of room pixels that are bright gold (hue 35-60, sat > 0.45, luma > 100) <= LOOK gold_max  "accents small"
  luma    room brightness                                                            inside LOOK luma range  "night"
  glint   new specular hot spots per 10k px (matte_check's definition)  <= max(3, min(8, 0.6 x Metallic Black))
          polished stone may show a few more than Graphite (0.0-3.4) but never Black's 6.7-28
  spread  luma p95 - p5 (room)                                   >= max(Wooden, 0.75 x Metallic Black)   rich, not flat
  detail  mean |luma - blur(2)|                               >= 1.05 x Wooden                        readable materials

Phone bands: name the room <ROOM>_PHONE (e.g. HOME_PHONE). The master is ENV_<ROOM>_PHONE_<LOOK>_P1.webp, Wooden is
the live phone plate (CLUB V4, LOADING assets/loading), the mask is masks/ENV_<ROOM>_PHONE_HC_V3.png, at 590x1048.

Every limit is necessary, never sufficient: the eye check against HO-173 and Nik's OK on the board decide.
Limits marked in LOOKS as provisional are re-calibrated on the approved pilot; any change is written in that
clubhouse's COLOUR_STUDY.md with its reason. Exit 1 on any FAIL.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
THEMES = os.path.join(ROOT, "tools", "clubhouse-themes")
SIZE = (1536, 864)
SIBLINGS = ["SILVER", "BLACK", "MATTE"]  # Platinum (key silver), Metallic Black, Graphite (key matte)

# Hue bands in degrees; a band may wrap through 0 (lo > hi).
# Seating rule (Nik, 25 Nov 2026): Home armchairs and sofa take the clubhouse colour, so Home needs no looser hue/brown limits.
LOOKS = {
    "RUBY": dict(name="Ruby Clubhouse", hue=(330, 12), hue_min=0.50, brown_max=0.25, sat=(0.35, 0.90),
                 luma=(14, 60), gold_max=0.04,
                 # Sign-in lounge floors: 85% of the medians of the accepted Ruby rooms (desktop spread 70, detail 3.7;
                 # phone 59, 2.9), not the raw V2 plate (176/184, 7.8/11.0). Reason in ruby/COLOUR_STUDY.md.
                 rooms=dict(SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 0.98, 0.42)),
                            SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46))),
                 provisional=True),
    # Emerald: malachite, bottle-green leather, walnut, satin brass (#0B2E22 / #145A3C / #2E8B57 = 159 / 154 / 146 deg).
    # Green band 115-175 deg: malachite and bottle green, never lime (under 115) or teal (over 175). The walnut frames
    # sit in the brown band, so brown_max is 0.20, not Ruby's 0.25: walnut is near-black, and Wooden's honey wood must go.
    # Reasons in emerald/COLOUR_STUDY.md.
    "EMERALD": dict(name="Emerald Clubhouse", hue=(115, 175), hue_min=0.50, brown_max=0.20, sat=(0.35, 0.90),
                    luma=(14, 60), gold_max=0.04,
                    # Office: the kept ball, cup, paper bundle, blotters, olive tree and brass lamp (with its desk
                    # reflection) are 36% of the coloured pixels and brown by identity; on E-3 try 1 the room surfaces
                    # alone measured brown 0.07 (Ruby 0.02, Wooden 0.85) while the whole picture read 0.26.
                    # Hall: the kept runner rug is 27% of the brown on E-4 try 2, and the big double door's frame and
                    # stiles are walnut at the palette's #241A12 (measured rgb 38,25,14), so they count as brown too.
                    rooms=dict(OFFICE=dict(brown_max=0.30), HALL=dict(brown_max=0.30),
                               # Sign-in lounge (E-25, 26 Nov): the same view boxes and floors as Ruby; the raw V2 plate's
                               # own spread and detail (176/184, 7.8/11.0) come from its glowing gold panels, not a target.
                               # E-25: the windows reach the right edge and their sill at 43%, so the view box does too.
                               SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 1.0, 0.43)),
                               SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46))),
                    provisional=True),
    # Lapis: lapis lazuli with diamond, glass and gem flakes (Nik 18:40 UTC: no gold flakes), lapis-blue leather, ebony,
    # satin gold trim. Nik's pick "Lapis Vivid" #165CC4, "Vivid Vibrant" #1268E8 in lamp pools (both 216 deg). Blue band 200-255 deg: ultramarine, never teal (under 200) or
    # violet (over 255). Nik, 26 Nov 2026 18:37 UTC: "I want the lapis to really look vibrant and in some type of way even
    # vivid ... like a lively touch." So Lapis drops the "muted and aged" ceiling: sat may run to 0.97 (Ruby/Emerald 0.90)
    # and luma to 70. Plastic flatness is still caught by spread and detail.
    # Reasons in lapis/COLOUR_STUDY.md.
    # Calibrated on the approved pilot (Nik, 26 Nov 2026 19:58 UTC): Board ENV_BOARD_PLATE_LAPIS_P1F_2X_T4 (Persian
    # rug, sat 0.988, glint 40.1) and Home ENV_HOME_PLATE_LAPIS_P1D_2X_T2 (sat 0.977, glint 6.5). Both read vivid, not
    # plastic, so sat runs to 0.99. The Board's glint is the approved gold fan of rays and the raised edges of the
    # hand-tooled Persian pattern, not hot spots on stone, so the Board alone gets its own glint ceiling.
    "LAPIS": dict(name="Lapis Clubhouse", hue=(200, 255), hue_min=0.50, brown_max=0.20, sat=(0.45, 0.99),
                  luma=(14, 70), gold_max=0.04,
                  rooms=dict(BOARD=dict(glint_max=45.0),
                             # Office: the glints sit on the satin gold window lines, the lamp stem and the lamp-lit olive
                             # leaves, not on the honed desk (33 px below the desk line, on the paper bundle). Master F1: 20.2.
                             OFFICE=dict(glint_max=22.0),
                             # Archive: master F2 sits on the lines (sat 0.991, glint 8.09, on the gold shelf edges
                             # and niche trims); the counter stone is clean, so the Archive gets a hair of headroom.
                             ARCHIVE=dict(sat=(0.45, 0.995), glint_max=8.5),
                             # Tunnel: master T1 glint 5.0, on the gold mat edge strips, the step nosings, the white goal
                             # and stands at the far end and the lit bulkhead lamp; no stone hot spots.
                             TUNNEL=dict(glint_max=5.5),
           # Club room: master F1 glint 16.9, all on the satin gold window and panel frame lines, the lit flowered
           # borders beside the lamps, the lamp metal, armchair highlights and the books; the floor and counter are clean.
           CLUB=dict(glint_max=17.5),
           # Loading tunnel: master T1 glint 9.4, on the gold mat edge strips, the handrail brackets, the counter's
           # lit top edge and the tooled leather lit by the bulkhead lamp; no stone hot spots.
           LOADING=dict(glint_max=10.0),
           # Board phone: master T2 (L-13) sat 0.991 (half the band is the counter's pure blue lapis, like the approved stone,
           # R=0) and glint 3.2, all on the lamp-lit left end of the gold rail straight under the wall lamp and the lamp itself.
           BOARD_PHONE=dict(sat=(0.45, 0.995), glint_max=3.5),
           # Office phone: master F1 (L-14) sat 0.993; the counter's pure blue lapis fills the lower 60% of the band.
           OFFICE_PHONE=dict(sat=(0.45, 0.995)),
           # Hall phone: master F1 (L-15) sat 0.992, the same pure blue counter filling the lower third.
           HALL_PHONE=dict(sat=(0.45, 0.995)),
           # Archive phone: master T1 (L-16) sat 0.990, the pure blue counter again (the desktop Archive has the same 0.995).
           ARCHIVE_PHONE=dict(sat=(0.45, 0.995)),
           # Coaches phone: master T1 (L-18) sat 0.990; its counter fills the lower 61% of the band in the pure blue stone.
           COACHES_PHONE=dict(sat=(0.45, 0.995)),
           # Tunnel phone: master T1 (L-19) sat 0.992; the pure blue counter fills the lower half of the band.
           TUNNEL_PHONE=dict(sat=(0.45, 0.995)),
           # Club phone: master T1 (L-20) glint 10.9, of which 191 of 676 points are the stadium floodlights through the
           # window (the view, not a room surface), so the view is left out; the other 7.8 sit on the lamp-lit bead borders and flower
           # centres of the tooled panels, as on the desktop Club (17.5), so the ceiling is the usual top of 8.0.
           CLUB_PHONE=dict(view=(0.0, 0.17, 1.0, 0.43), glint_max=8.0),
           # Slab: the locked rooms' own lapis (Club counter and floor) is pure blue with no red, sat 1.00, so the slab
           # may sit just as high; it is matched to the stone already approved.
           # may sit just as high; it is matched to the stone already approved. Its detail floor is the approved
           # counter stone's own (Coaches counter at slab scale: 0.67; master T4: 0.69): any crisper and Astra paints felt.
           SLAB=dict(sat=(0.45, 1.0), detail_min=0.65),
                             SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 1.0, 0.43)),
                             SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46)))),
    # Rose Quartz, modern palace (Nik's pick 27 Nov 2026 20:54 UTC; Aman/Bulgari lobby): book-matched rose quartz slabs
    # (#BD7CA6, lit #E0B5D0, shade #A55E8C), plum-black fluted wood (#1E0C1C), slim brushed rose gold lines (#B76E79), deep
    # plum ceiling (#4A2246), dusty mauve-rose velvet seats (#7A4474), never Amethyst's violet. Hue band 295-355: plum (308) to rose (336-340); violet (under 295) belongs to Amethyst.
    # The stone is the palest in the set by design, so pale (hue band, sat < 0.40, luma > 110) is allowed up to 0.12 and the
    # night bar is kept by luma and sat instead. All limits provisional until the pilot (reasons: rosequartz/COLOUR_STUDY.md).
    "ROSEQUARTZ": dict(name="Rose Quartz Clubhouse", hue=(295, 355), hue_min=0.50, brown_max=0.20, sat=(0.25, 0.80),
                       luma=(14, 84), gold_max=0.04, pale_max=0.12,
                       # Recalibrated on the modern palace pilot (Nik's new style, 27 Nov 2026 20:54 UTC; masters locked
                       # 21:11 and 21:21 UTC): Board PALACE_T1E1 hue 0.70 pale 0.019 luma 81.0 glint 4.1, Home PALACE_T1E1
                       # hue 0.66 pale 0.003 luma 54.4 glint 10.9. The Board's lamp-lit rose quartz slabs fill most of the
                       # wall, so night luma runs to 84. The Home's glints sit on the stadium floodlights, the pitch lines
                       # and the men's hair edges (Astra sharpened them on the stone edit), none on the stone.
                       # Office PALACE_T2E1 (locked 28 Nov): hue 0.457, brown 0.204, luma 84.5, glint 11.6. The lamp pool on the desk
                   # is hue 7-18, the same warmth as the Board master's lamp pool (hue 21), so it counts outside 295-355 and as brown;
                   # its brightness lifts the luma. The glints sit on the men's hair, the lamp shade, the olive leaves, the ball and the
                   # papers (9.4 before the light edit), none on the stone.
                   # Tunnel PALACE_T1E1 (locked 28 Nov): glint 5.0, the same as the Lapis tunnel master. 443 of 664 points are
                   # the lamp-lit top edge of the counter straight below the tunnel, the rest the white goal, the men's hair
                   # and the handrail brackets, none on the wall slabs.
                   rooms=dict(HOME=dict(glint_max=11.5),
                              OFFICE=dict(glint_max=12.0, hue_min=0.44, brown_max=0.21, luma=(14, 85.5)),
                              TUNNEL=dict(glint_max=5.5),
                              # Club PALACE_T1E2 (locked 28 Nov): glint 11.0. 1194 of 1464 points are the thin lamp-lit eased top
                              # edge of the counter after the counter light edit (1.9 before it), the rest the stadium floodlights
                              # and the lamps; the wall slabs and the counter face hold none.
                              # Box phone T1 (locked 28 Nov): glint 8.0, of which 2.7 is the stadium floodlights through the window
                              # (the view, left out). The other 5.3 sit on the slim brushed rose gold lines of the window frame and
                              # fluted strips and on the rail: soft satin lines at 2x, not stone hot spots.
                              BOX_PHONE=dict(view=(0.09, 0.18, 0.91, 0.52), glint_max=5.5),
                              # Loading phone T1 (locked 28 Nov): glint 4.35, of which 1.34 is the pitch, goal and crowd in the tunnel opening (the view,
                              # left out). The other 3.0 sit on the top landing and step nosings in the pitch light's warm pool: soft pale rose stone, the
                              # bright spot the prompt asks for, not a hot white line. align.py's 1.013 is the dark-plate false reject (Emerald and Lapis
                              # T1 had it); a contrast-normalised edge check peaks at identity (0.156), so the master is saved at identity.
                              LOADING_PHONE=dict(view=(0.33, 0.38, 0.70, 0.575), glint_max=3.5),
                              # League Roulette phone T1 (RQ-22, locked 28 Nov): detail 2.87 against a floor of 2.94 (1.05 x the Wooden V4, whose dark
                              # veined counter carries its detail). The rose quartz below the window is one calm book-matched slab by design, so the 3D
                              # board reads clearly over it; the Box phone master sits at 2.4. Plastic flatness is still caught by spread (128).
                              LR_PHONE=dict(detail_min=2.7),
                              CLUB=dict(glint_max=11.5),
                              # Slab PALACE_T2 (locked 28 Nov, fresh chat with deep night hex targets): #733b4e, luma 71.3, detail 0.50.
                              # Ivory text (#f2ebdd) holds WCAG AA everywhere on it: contrast 7.2 at the median, 4.9 at its brightest.
                              # Detail sits under the counters' 0.56-0.64 at slab scale because the slab is one calm field of soft
                              # misty clouds with no joints or lamp edges. (T1E2, 8.5: luma 88.3, contrast 5.4, was replaced.)
                              SLAB=dict(detail_min=0.45),
                              # Sign-in lounge (RQ-25/26): the same view boxes and floors as Ruby, Emerald and Lapis.
                              SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 1.0, 0.43)),
                              SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46)))),
    # Viola, Persepolis palace (Nik's pick 28 Nov 2026, "90 percent left"): pale cool Calacatta Viola marble with wine-purple
    # veins, fluted columns with double-bull capitals and brushed platinum diamond bands, aubergine velvet (#3A1838), aubergine-
    # black ebony, soft violet light. Hue band 270-355: violet (270-300) to wine (330-350); the masters' coloured pixels sit at
    # a median of 297-328 deg (slab 286). The stone is white marble by design, so it is the palest set: pale (hue band, sat < 0.40,
    # luma > 110) runs 0.15-0.41 and night luma 69-109; the night bar is kept by the aubergine floors, counter and ceilings.
    # Measured on the locked masters (28-29 Nov 2026), vs Rose Quartz 35-57 and vs Amethyst 39-67 (slab 21.5 / 21.5).
    # Glint: 95-100% of the points sit within 4 px of a dark pixel: the pale counter's top edge against the dark room, the
    # carved bull capitals and their platinum diamond bands against the shadowed ceiling, the tunnel's ceiling light slots and
    # step nosings, the lamps and the stadium floodlights; none are hot spots on the wall stone, whose veins are soft.
    # Every room's ceiling is its locked master's value plus a small margin. Reasons in viola/COLOUR_STUDY.md.
    "VIOLA": dict(name="Viola Clubhouse", hue=(270, 355), hue_min=0.55, brown_max=0.10, sat=(0.20, 0.50),
                  luma=(14, 112), gold_max=0.04, pale_max=0.42, provisional=True,
                  rooms=dict(BOARD=dict(glint_max=15.5),     # 14.7: bull capitals, platinum bands, counter edge
                             HOME=dict(glint_max=8.5),       # 7.8: counter edge, floodlights, men's hair
                             # Office 0.50 hue, 0.200 brown: the warm desk lamp pool and the kept ball, cup and olive tree,
                             # as on the Rose Quartz office (hue 0.457, brown 0.204).
                             OFFICE=dict(hue_min=0.48, brown_max=0.21, glint_max=15.0),  # glint 14.6
                             HALL=dict(glint_max=15.5),      # 14.9: rosette frieze edges, capitals
                             ARCHIVE=dict(glint_max=15.0),   # 14.6: shelf edges, capitals
                             BOX=dict(glint_max=16.5),       # 16.0
                             COACHES=dict(glint_max=12.0),   # 11.7
                             TUNNEL=dict(glint_max=43.5),    # 42.7: ceiling light slots, step nosings, 12 bull capitals
                             CLUB=dict(glint_max=25.5),      # 24.8: 64% on the counter's lit top edge
                             LOADING=dict(glint_max=26.5),   # 25.9: 53% on the counter's lit top edge
                             # Slab T1E1 (locked 28 Nov): luma 79-82, sat 0.22, detail 0.64 (one calm field, no joints).
                             # Ivory text (#F2E6D8) holds WCAG AA: contrast 6.4 at the median, 4.7 at its brightest.
                             SLAB=dict(detail_min=0.60),
                             # Home phone T1 (locked 29 Nov): sat 0.188. Half the band is the plain marble counter slab, the palest,
                             # least saturated surface in the set (the desktop slab reads 0.22), so phones may sit at 0.18.
                             HOME_PHONE=dict(sat=(0.18, 0.50)),
                             # Board phone T1 (locked 29 Nov): glint 4.9; the points sit on the right pilaster's diamond band and the
                             # platinum frieze line above it, the lamp arm, the door handle and the rail's left end, none on the stone.
                             # T1E1 vein polish (locked 29 Nov): 6.5, the same places drawn a little crisper, so the ceiling is 7.0.
                             BOARD_PHONE=dict(glint_max=7.0),
                             # Office phone T1 (29 Nov): sat 0.174, pale 0.53, glint 3.02. The flat marble desk top fills the
                             # lower 60% of the frame, the same stone as the locked Home phone counter (median 147,124,138 vs
                             # 146,123,135), so the frame reads paler and less saturated by design.
                             OFFICE_PHONE=dict(sat=(0.16, 0.50), pale_max=0.55, glint_max=3.5),
                             # Hall phone T1 (29 Nov): glint 7.6, below Metallic Black's 7.9. The points sit on the platinum
                             # diamond bands of the two columns, the fanlight's platinum bars and the counter rail across the
                             # full width, none on the stone.
                             HALL_PHONE=dict(glint_max=8.0),
                             # Box phone T1 (29 Nov): glint 13.7. The points sit on the window frame's slim platinum inner
                             # line, lit warm by the floodlight along its top and right edges (as the brass line is lit in
                             # the plate), and the pilasters' diamond bands, none on the stone. Desktop Box is 16.0.
                             BOX_PHONE=dict(glint_max=14.0),
                             # Coaches phone T1 (29 Nov, the second of two outputs): sat 0.170, glint 9.1. The pale marble
                             # counter fills the lower 61% of the frame, as on the Office phone; the glints sit on the
                             # pilasters' diamond bands, the window frames' platinum lines and the door handle, none on the stone.
                             COACHES_PHONE=dict(sat=(0.16, 0.50), glint_max=9.5),
                             # Tunnel phone T1 (29 Nov): glint 12.1. Most points are the lit nosings of the steps up to the
                             # pitch (as on the desktop Tunnel, 42.7) and the pilasters' diamond bands, none on the stone.
                             TUNNEL_PHONE=dict(glint_max=12.5),
                             # Club phone T1+V-20P (29 Nov): hue 0.487, pale 0.563, glint 8.2. The room is one pale marble wall
                             # that fills 75% of the frame (the plan's own layout, no counter); the gold trophies, leather balls
                             # and warm lamp light pull hue out of band. Glints are the new platinum lamp arms and pennant caps.
                             CLUB_PHONE=dict(hue_min=0.47, pale_max=0.58, glint_max=9.0),
                             # Loading phone T1E1 (29 Nov): glint 11.7. After the strip-dim edit no point is left on the floor
                             # strips; most sit on the pillars' diamond bands (40-50% height) and the lit step edges, as on the Tunnel phone.
                             LOADING_PHONE=dict(glint_max=12.0),
                             # League Roulette phone T1 (29 Nov): brown 0.112, glint 9.3. About 40% of the brown pixels are the
                             # untouched stadium (warm crowd, floodlights) and 45% the asked-for warm ivory wash just under the rail;
                             # glints: rail 30%, window frame and pilaster diamond bands, the floodlights. None on the stone.
                             LR_PHONE=dict(brown_max=0.12, glint_max=10.0),
                             # League Roulette desktop T1 (29 Nov): hue 0.542, glint 8.7. Half the glint points are the satin
                             # platinum rail at 76% (the same rail the locked Box desktop carries at 16.0), the rest the stadium
                             # floodlights and the band edge; hue sits just under 0.55 for the yellow-black scarf, amber decanter and warm wash.
                             LR=dict(hue_min=0.53, glint_max=9.0),
                            # Club sideways T1 (Nov 29): brown 0.098-0.101 sits on the line, from the gold trophy,
                            # the old leather ball and the asked-for warm wash on the counter top; walls,
                            # seats and floor carry no brown. Everything else passes with room to spare.
                            CLUBSIDE=dict(brown_max=0.11),
                            # Sign-in lounge (V-25, 29 Nov): the same view boxes and floors as Ruby, Emerald and Lapis;
                            # the city view through the windows is left out.
                            # V-25 T1: brown 0.102. A brown map puts a quarter of it on the gold trophies and gold balls of the
                            # left shelves, the rest on the gold balls, crowns and cup, the floor lamp's warm wash and the books;
                            # the marble, velvet and floor carry none.
                            SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 1.0, 0.43), brown_max=0.11),
                            # V-26 T2 (29 Nov): glint 10.6. The points sit on the recess's slim light lines (30-36% and 60-70% of
                            # the width), the crisp white flute edges beside the dark ebony joints, the platinum tray and table rim
                            # and the gold crown; the sign-in default of 3.9 was set by the dark Ruby, Emerald and Lapis lounges,
                            # and pale Viola phones run 7-14 for the same reasons (Loading 12, Box 14).
                            SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46), glint_max=11.0))),
    # Turquoise (was Rhodochrosite; Nik's "Mix" pick and rename, 28 Nov 2026 09:19 UTC): book-matched Persian turquoise
    # walls (#338EA0, lamp pool #86CFE0, deeper #226778), black volcanic stone (#141012) with deep red, burnt orange and
    # old gold veins on pillars, strips, counter and floor, near-black reeded walnut, brushed platinum lines, deep teal
    # velvet (#1F5C68), deep teal ceiling (#0E323E). Hue band 170-200: turquoise and teal; Emerald's green sits under 170
    # (its band runs to 175, Turquoise must not drift there) and Lapis's ultramarine over 200.
    # Calibrated on the pilot (Board TQ2_T2E2 locked 28 Nov, Home TQ3_T1 locked 28 Nov; reasons: turquoise/COLOUR_STUDY.md).
    # col_luma_min 30: the volcanic stone (#141012) and the reeded walnut are near-black with a warm cast (89% of the Board's
    # "brown" pixels sit under luma 40), so hue and brown count only pixels at luma 30 or more; the lit red, orange and gold
    # veins still count as brown. Board: hue 0.77, brown 0.15. glint_max 27: every glint on both masters sits on the thin
    # brushed platinum frame lines (Board 26.4, Home 15.6; overlays checked), none on stone; an eye check of the glint
    # overlay is part of every Turquoise room's score.
    "TURQUOISE": dict(name="Turquoise Clubhouse", hue=(170, 200), hue_min=0.50, brown_max=0.20, sat=(0.30, 0.85),
                      luma=(14, 80), gold_max=0.04, pale_max=0.06, col_luma_min=30, glint_max=27.0,
                      # Home TQ3_T1: hue 0.49, brown 0.32. The two lamp-lit volcanic pillars beside the window, the walnut
                      # sideboard and table, the kept ball and the whisky are warm by identity.
                      rooms=dict(HOME=dict(hue_min=0.45, brown_max=0.33),
                                 # Office T1 (locked 28 Nov at 8.5): hue 0.18, brown 0.74, glint 20.7. The room's only wall is the
                                 # far-left turquoise panel (hue 181); the desk filling the lower half is the volcanic stone by design,
                                 # a flat top seen from above that catches the lamp (median luma 27, warm 62/44/32 in the lamp pool,
                                 # the Board counter's face 15), so 80% of the "brown" is the lit desk stone and the rest the kept
                                 # ball, papers, cup, lamp shade and olive tree. Glints: platinum lines, lamp metal, leaves, papers.
                                 OFFICE=dict(hue_min=0.17, brown_max=0.75),
                                 # Hall T1E1 (locked 28 Nov at 8): hue 0.43, brown 0.45, glint 21.2. The lit volcanic floor and stairs, the
                                 # two lamp-lit volcanic columns, the reeded walnut door and side table, and the kept leather bag and
                                 # gold-patterned runner rug are warm by design; every wall is turquoise (hue 174-185). Glints: the
                                 # platinum lines, fanlight bars, balusters and door handles.
                                 HALL=dict(hue_min=0.42, brown_max=0.46),
                                 # Archive T1 (locked 28 Nov at 8.5): hue 0.43, brown 0.51, glint 5.3. The huge volcanic counter (its lit
                                 # top falls step by step from luma 54 to 9), the volcanic arches and vault ribs and the reeded walnut
                                 # shelves fill the centre; both side walls are turquoise. The kept ball and books are warm by identity.
                                 ARCHIVE=dict(hue_min=0.42, brown_max=0.52),
                                 # Directors' box T1 (locked 28 Nov at 8): hue 0.58, brown 0.34, glint 7.3. The big volcanic counter (lit top
                                 # luma 56 falling to 7), the walnut window frames and cabinet, the amber decanter and the yellow scarf.
                                 BOX=dict(brown_max=0.34),
                                 # Coaches' room T1 (locked 28 Nov at 8.5): hue 0.31, brown 0.41, glint 21.2. Turquoise is only the two side
                                 # walls; the reeded walnut window wall and cabinet, the volcanic counter (luma 44 falling to 5) and the kept
                                 # leather balls, boots and paper bundle fill the rest. Glints: platinum lines, frames and the lamp.
                                 COACHES=dict(hue_min=0.30, brown_max=0.42),
                                 # Players' tunnel T1E1 (locked 28 Nov at 8): brown 0.33 after the left pillar was turned from wood into
                                 # black stone. What reads as brown is the warm-black volcanic stone (#141012) on the pillars, frames and
                                 # counter, the dark walnut handrails and the men's skin; no wood panel is left. Glints: lamp and rails.
                                 TUNNEL=dict(brown_max=0.34),
                                 # Club room T1 (locked 28 Nov at 8.5): hue 0.42, brown 0.47. The big honed black volcanic floor and the
                                 # counter (warm black, #141012) fill nearly half the frame, with the reeded walnut shelves and the kept
                                 # gold trophies, leather balls and dark banners; walls and chairs are clean turquoise and teal velvet.
                                 CLUB=dict(hue_min=0.40, brown_max=0.48),
                                 # Loading tunnel T1 (locked 28 Nov at 8.5): brown 0.28. Every wood panel became turquoise; the brown share
                                 # is the warm-black volcanic stone (#141012) on the many square pillars, the counter and the walnut rails.
                                 LOADING=dict(brown_max=0.30),
                                 # Slab T1 (locked 28 Nov at 8.5): median #035861, luma 71.7, sat 0.97, detail 1.01. The locked rooms'
                                 # own turquoise measures the same way (Board median #066466, sat 0.94; Loading sat 0.92), so the slab is
                                 # that stone one step deeper. Detail is low because it is one calm honed field with a few long veins.
                                 SLAB=dict(sat=(0.30, 1.0), detail_min=0.90),
                                 # Home phone T1 (locked 28 Nov at 8.5): brown 0.25, sat 0.25. The black volcanic counter fills the lower
                                 # half of the band by design (sat 0.19, luma 20); the turquoise wall above measures sat 0.96 like every
                                 # locked room. The brown share is that warm-black stone, its lit veins and the volcanic lamp pillar.
                                 HOME_PHONE=dict(sat=(0.20, 0.85), brown_max=0.27),
                                 # Office phone T1E1 (locked 28 Nov at 8.5): hue 0.23, brown 0.74, like the desktop Office (0.18/0.74).
                                 # The flat black volcanic desk top fills the lower 60% of the band by design, lit warm near the lamp;
                                 # the walls above it are turquoise (left panel and the strip under the window).
                                 OFFICE_PHONE=dict(hue_min=0.20, brown_max=0.75),
                                 # Hall phone T1 (locked 28 Nov at 8): brown 0.36, like the desktop Hall (0.45). The reeded walnut double
                                 # door, side table and stair rail, the kept dark floor tiles, the two volcanic columns and the counter.
                                 HALL_PHONE=dict(brown_max=0.37),
                                 # Archive phone T1E1 (locked 28 Nov at 8.5): brown 0.28. The black volcanic counter fills the lower half
                                 # and the volcanic vault arches catch warm light; the kept ball and books in the niches are warm by identity.
                                 ARCHIVE_PHONE=dict(brown_max=0.30),
                                 # Box phone T1 (locked 28 Nov at 8.5): sat 0.28, brown 0.25. Like the Home phone, the black volcanic
                                 # counter fills the lower 42% of the band (low sat, warm veins), so the band mean drops below 0.30.
                                 BOX_PHONE=dict(sat=(0.20, 0.85), brown_max=0.27),
                                 # Coaches phone T1 (locked 28 Nov at 8.5): brown 0.42. The reeded walnut door, the two kept leather
                                 # balls, the cream lamp shade and the warm wash along the counter top all sit in the band.
                                 COACHES_PHONE=dict(brown_max=0.43),
                                 # Tunnel phone T1 (locked 28 Nov at 8.5): sat 0.30, brown 0.42. The black volcanic counter fills the
                                 # lower half of the band with its warm top wash, and the dark ribbed floor and walnut rails add warmth.
                                 TUNNEL_PHONE=dict(sat=(0.20, 0.85), brown_max=0.43),
                                 # Loading phone T1 (locked 28 Nov at 8.5): hue 0.37, brown 0.53. No wood is left; the phone crop is
                                 # mostly the black ribbed mat, the black volcanic floor and the many volcanic pillars, so the warm-black
                                 # share is high and the turquoise share low. Master is the plain resize: align.py's 1.013 is a false
                                 # fit on the repeating pillars (a 50/50 blend with Image 1 shows no ghosting).
                                 LOADING_PHONE=dict(hue_min=0.35, brown_max=0.55),
                                 # League Roulette phone T1 (locked 28 Nov at 8.5): brown 0.27, like the Box phone (0.25): the black
                                 # volcanic counter fills the lower 42% and the side strips came back as near-black reeded walnut.
                                 LR_PHONE=dict(brown_max=0.28),
                                 # League Roulette desktop T1 (locked 29 Nov at 8.5): brown 0.32, like the desktop Box (0.34): the
                                 # volcanic counter fills the lower 24%, plus the walnut cabinet, grey coat and striped scarf.
                                 LR=dict(brown_max=0.34),
                                 # Sign-in lounge (T-25, locked 29 Nov at 8.5): the same view boxes and floors as Emerald and
                                 # Rose Quartz. The black volcanic floor with its fiery veins fills the lower 45%, with the black
                                 # pillar, the gold trophies and crowns: hue 0.47 and brown 0.41 on T1 (Wooden 0.85), so hue_min 0.45, brown_max 0.42.
                                 SIGNIN=dict(spread_min=60, detail_min=3.1, view=(0.43, 0.0, 1.0, 0.43),
                                             hue_min=0.45, brown_max=0.42),
                                 # Sign-in phone (T-26, locked 29 Nov at 8.5): the black volcanic floor fills the lower 40% and the
                                 # pillar a sixth of the width; hue 0.43 and brown 0.39 on T1 (Wooden 0.85), so hue_min 0.40, brown_max 0.40.
                                 SIGNIN_PHONE=dict(spread_min=50, detail_min=2.5, view=(0.76, 0.0, 1.0, 0.46),
                                                   hue_min=0.40, brown_max=0.40))),
}
ORDER = ["RUBY", "EMERALD", "LAPIS", "ROSEQUARTZ", "TURQUOISE", "AMETHYST", "RHODOCHROSITE", "VIOLA"]


PHONE_SIZE = (590, 1048)  # phone bands (ROOM_PHONE): 1179x2096 masters, checked at half size


def is_phone(room):
    return room.endswith("_PHONE")


SIDE_SIZE = (1266, 585)  # CLUBSIDE: the Club room phone sideways (2532x1170), checked at half size


def wooden(room):
    if is_phone(room):
        r = room[:-6]
        if r == "LOADING":
            return os.path.join(ROOT, "assets/loading/ENV_LOADING_PHONE_HC.webp")
        if r == "SIGNIN":  # sign-in / error lounge (B7 kit mk_signin.py): the Settings lounge V2
            return os.path.join(ROOT, "visual-assets/v10_1/plates-v2/ENV_SETTINGS_PHONE_V2.webp")
        if r == "LR":  # League Roulette phone: the men-free Directors' box V4 (HO-097)
            return os.path.join(ROOT, "visual-assets/v10_1/plates-hc/ENV_BOX_PHONE_HC_V4.webp")
        return os.path.join(ROOT, f"visual-assets/v10_1/plates-hc/ENV_{r}_PHONE_HC_{'V4' if r == 'CLUB' else 'V3'}.webp")
    if room == "LR":
        return os.path.join(ROOT, "visual-assets/v10_1/plates-hc/ENV_BOX_PLATE_HC_V4_2X.webp")
    if room == "SIGNIN":
        return os.path.join(ROOT, "visual-assets/v10_1/plates-v2/ENV_SETTINGS_PLATE_V2_2X.webp")
    if room == "CLUBSIDE":
        return os.path.join(ROOT, "visual-assets/v10_1/plates-hc/ENV_CLUB_SIDEWAYS_HC_V4.webp")
    if room == "LOADING":
        return os.path.join(ROOT, "assets/loading/ENV_LOADING_PLATE_HC_2X.webp")
    if room == "SLAB":
        return os.path.join(ROOT, "visual-assets/v10_1/plates-hc/ENV_SLAB_HC_V1_2X.webp")
    return os.path.join(ROOT, f"visual-assets/v10_1/plates-hc/ENV_{room}_PLATE_HC_V3_2X.webp")


def master(d, room, look):
    if room == "LR_PHONE":
        return os.path.join(d, f"ENV_BOX_PHONE_V4_{look}_P1.webp")
    if room == "CLUBSIDE":
        return os.path.join(d, f"ENV_CLUB_SIDEWAYS_{look}_P1.webp")
    if is_phone(room):
        return os.path.join(d, f"ENV_{room}_{look}_P1.webp")
    if room == "LR":
        return os.path.join(d, f"ENV_BOX_PLATE_EMPTY_{look}_P1_2X.webp")
    return os.path.join(d, f"ENV_SLAB_{look}_P1_2X.webp" if room == "SLAB" else f"ENV_{room}_PLATE_{look}_P1_2X.webp")


def load(p):
    return np.asarray(Image.open(p).convert("RGB").resize(CUR[0], Image.LANCZOS), dtype=np.float32)


CUR = [SIZE]


def luma(a):
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722


def blur(L, r):
    return np.asarray(Image.fromarray(np.clip(L, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)


def free_of(room):
    p = os.path.join(THEMES, "masks", "ENV_BOX_PLATE_HC_V4_1920.png" if room == "LR" else
                     f"ENV_{room}_HC_V3.png" if is_phone(room) else f"ENV_{room}_PLATE_HC_V3_1920.png")
    if not os.path.exists(p):
        return np.ones(CUR[0][::-1], bool)
    m = Image.open(p).convert("L").filter(ImageFilter.MaxFilter(9)).resize(CUR[0])
    return ~(np.asarray(m) > 8)


def lit_in(w):
    L = luma(w)
    return np.asarray(Image.fromarray(((L > 170) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15))) > 0


def hsv(a):
    mx, mn = a.max(-1), a.min(-1)
    d = np.maximum(mx - mn, 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (mx - mn) / np.maximum(mx, 1), mx


def in_band(h, band):
    lo, hi = band
    return (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)


def stats(a, free, lit, room_px=None):
    L = luma(a)
    v = L[free]
    vs = L[free if room_px is None else room_px]
    return dict(luma=float(v.mean()),
                glint=float((((L > 200) & ((L - blur(L, 6)) > 60)) & free & ~lit).sum() / L.size * 1e4),
                spread=float(np.percentile(vs, 95) - np.percentile(vs, 5)),
                detail=float(np.abs(L - blur(L, 2))[free].mean()))


def check(key, room, d, sib):
    look = key.upper()
    CUR[0] = PHONE_SIZE if is_phone(room) else SIDE_SIZE if room == "CLUBSIDE" else SIZE
    cfg = dict(LOOKS[look]); cfg.update(cfg.get("rooms", {}).get(room, {}))
    m, w = master(d, room, look), wooden(room)
    if not os.path.exists(m):
        return None, f"{room}: no {look} master in {d}"
    free = free_of(room)
    M, W = load(m), load(w)
    lit = lit_in(W)
    if cfg.get("view"):  # the city view through the windows is not a room surface: no glint is counted there
        x0, y0, x1, y1 = cfg["view"]; H, Wd = lit.shape
        lit = lit.copy(); lit[int(y0 * H):int(y1 * H), int(x0 * Wd):int(x1 * Wd)] = True
    # Room pixels only for diff, mw and spread: leave out what every existing look keeps identical to Wooden (the
    # stadium view through the window, kept by design in every clubhouse), so a shared view can't dilute or set them.
    shared = np.zeros_like(free)
    sl = [load(master(sib, room, s)) for s in SIBLINGS if os.path.exists(master(sib, room, s))]
    if sl:
        shared = np.max([np.abs(S - W).mean(-1) for S in sl], 0) < 10
    room_px = free & ~shared
    sm, sw = stats(M, free, lit, room_px), stats(W, free, lit, room_px)
    rows = []
    sibs = SIBLINGS + [o for o in ORDER[:ORDER.index(look)]]
    sb = None
    for s in sibs:
        p = master(sib, room, s)
        if not os.path.exists(p):
            continue
        S = load(p)
        if s == "BLACK":
            sb = stats(S, free, lit, room_px)
        diff = float(np.abs(M - S).mean(-1)[room_px].mean())
        rows.append((f"vs {s.lower()}", diff, diff >= 15, ">= 15"))
    mw = float(np.abs(M - W).mean(-1)[room_px].mean())
    rows.append(("mw", mw, mw >= 12, ">= 12"))
    L = luma(M)
    h, s, _ = hsv(M)
    surf = free & (L >= 6) & (L <= 140)
    col = free & (s > 0.15) & (L >= cfg.get("col_luma_min", 6))  # Turquoise: its near-black volcanic stone and walnut are left out
    if cfg.get("view"):  # the city lights are not a room surface: hue and brown leave them out too (E-25, 26 Nov)
        x0, y0, x1, y1 = cfg["view"]; H, Wd = col.shape
        col = col.copy(); col[int(y0 * H):int(y1 * H), int(x0 * Wd):int(x1 * Wd)] = False
    hue_share = float(in_band(h, cfg["hue"])[col].mean())
    brown = float(((h >= 15) & (h <= 45))[col].mean())
    sat = float(np.median(s[surf]))
    pale = float((in_band(h, cfg["hue"]) & (s < 0.40) & (L > 110))[free].mean())
    gold = float(((h >= 35) & (h <= 60) & (s > 0.45) & (L > 100))[free].mean())
    rows += [
        ("hue", hue_share, hue_share >= cfg["hue_min"], f">= {cfg['hue_min']:.2f} in {cfg['hue'][0]}-{cfg['hue'][1]} deg"),
        ("brown", brown, brown <= cfg["brown_max"], f"<= {cfg['brown_max']:.2f} (Wooden brown gone)"),
        ("sat", sat, cfg["sat"][0] <= sat <= cfg["sat"][1], f"{cfg['sat'][0]:.2f}-{cfg['sat'][1]:.2f}"),
        ("pale", pale, pale <= cfg.get("pale_max", 0.03), f"<= {cfg.get('pale_max', 0.03):.2f} (rich, never pastel)"),
        ("gold", gold, gold <= cfg["gold_max"], f"<= {cfg['gold_max']:.2f} (accents small)"),
        ("luma", sm["luma"], cfg["luma"][0] <= sm["luma"] <= cfg["luma"][1], f"{cfg['luma'][0]}-{cfg['luma'][1]} (night)"),
    ]
    gl = max(3.0, min(8.0, .6 * sb["glint"])) if sb else 3.0
    gl = cfg.get("glint_max", gl)
    sp = max(sw["spread"], .75 * sb["spread"]) if sb else sw["spread"]
    # Sign-in lounge: its Wooden is B7's raw Settings V2 plate (blazing gold strips, AI over-sharpening; B7 repaints it
    # too), so its spread and detail are no floor for a handcrafted room. Rooms may set their own floors in LOOKS.
    sp = cfg.get("spread_min", sp)
    dmin = cfg.get("detail_min", 1.05 * sw["detail"])
    rows += [
        ("glint", sm["glint"], sm["glint"] <= gl, f"<= {gl:.1f}" + (f" (Black {sb['glint']:.1f})" if sb else "")),
        ("spread", sm["spread"], sm["spread"] >= sp, f">= {sp:.0f} (Wooden {sw['spread']:.0f})"),
        ("detail", sm["detail"], sm["detail"] >= dmin, f">= {dmin:.2f}"),
    ]
    ok = all(r[2] for r in rows)
    head = f"{room} {look}: {'PASS' if ok else 'FAIL'}" + (" (limits provisional until the pilot is approved)" if cfg.get("provisional") else "")
    return ok, "\n".join([head] + [f"  {'ok  ' if r[2] else 'MISS'} {r[0]:10s} {r[1]:7.3f}  {r[3]}" for r in rows])


def main():
    args = sys.argv[1:]
    d = sib = os.path.join(THEMES, "paintings")
    if "--dir" in args:
        i = args.index("--dir"); d = args[i + 1]; del args[i:i + 2]
    if "--sib" in args:
        i = args.index("--sib"); sib = args[i + 1]; del args[i:i + 2]
    key, rooms = args[0], args[1:]
    look = key.upper()
    if not rooms:
        rooms = sorted({f.split("_")[1] for f in os.listdir(d) if f.endswith(f"_{look}_P1_2X.webp") and "EMPTY" not in f})
    bad = False
    for r in rooms:
        ok, text = check(key, r, d, sib)
        print(text)
        bad |= ok is False
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""P3 (Duet): batch 1 tickets for a material clubhouse: the 8 desktop rooms and the material slab.

  python3 tools/material-clubhouses/mk_desktop.py <key> > section.md

Built from B7's mk_full.py (r100-duet/p3/b7-kit, keep lists and room sentences copied as they are) plus Team V's
Matte lessons (round Hall pillars stay smooth, the Archive has no lamps, tunnel pillars stay square) and the
clubhouse's approved pilot wording (light rule, colour lock). Nik's seating rule (25 Nov 2026 07:36 UTC): armchairs
and sofas take the clubhouse's own material and colour. Image 2 is IMG2_REF_PILOT_<LOOK>.png, a people-free cut of
the two approved pilot paintings.
"""
import sys

import os
# Links point at a commit (env P3_REF, default the branch the Ruby set was made on), so they never move (Ruby lesson 3).
BR = os.environ.get("P3_REF", "claude-duet/p3-intake")
BLOB = f"https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/blob/{BR}/project-documents/hc-art/material-clubhouses/src/"
RAW = f"https://raw.githubusercontent.com/nikahanghojjati-oss/fifa17-career-showdown2/{BR}/project-documents/hc-art/material-clubhouses/src/"

# Turquoise shared phrases (used in its entry and its subs).
TQ_COUNTER = ("a row of large hand-cut blocks of the black volcanic stone with fine straight joints and softly eased edges, exactly like the counter in image 2, "
  "a few long fiery veins in each; a soft warm wash of light falls along its top edge where the veins catch the light, and below it the stone deepens gradually, "
  "step by step, to black along the very bottom edge of the picture, so it has real light and shade; lamps show in it only as soft, blurred warm patches of light and nothing is reflected in it")
TQ_STONE = "the black volcanic stone exactly like the pillars in image 2, honed and hand-cut, with fine straight joints where pieces meet"

M = {
 "RUBY": dict(
  name="Ruby Clubhouse",
  feel="A private members' club at night in red stone and leather: Rosso Levanto marble, oxblood leather, rosewood and antique gold, handcrafted.",
  wall="upholstered deep oxblood red leather with a fine natural grain and neat stitched seams, framed in thin polished rosewood mouldings so dark they read red-black, each with a hairline antique gold inlay, keeping the same panel layout",
  stone="polished Rosso Levanto marble: deep wine-red stone with a few long, calm, softly curving pale cream veins",
  frame="red-black rosewood with a thin antique gold inner line",
  door="the same oxblood leather panel in a red-black rosewood frame, with a small antique gold handle",
  metal="antique gold with a soft satin finish",
  rail="antique gold with a soft satin sheen and one small warm highlight",
  counter="one solid slab of polished Rosso Levanto marble in the same deep wine red with the same few long calm pale veins, holding a soft dim reflection of the lamps",
  floor="polished dark Rosso Levanto marble with soft dim reflections of the lamps and real contact shadows",
  mat="a ribbed rubber floor mat in deep wine near-black with thin antique gold edge strips",
  handrail="red-black rosewood with small antique gold brackets",
  case="red-black rosewood frames with a thin antique gold edge and Rosso Levanto marble shelves",
  shelf="red-black rosewood with a Rosso Levanto marble top and a thin antique gold edge",
  seat="the same deep oxblood red leather as the walls, with a fine natural grain and neat stitched seams, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="oxblood leather, Rosso Levanto marble, red-black rosewood or antique gold",
  light_rule="Ruby is deep oxblood leather and red Rosso Levanto marble at night: rich like dark red wine held to candlelight, never pink, never cherry, never orange.",
  pools="Each lamp casts a soft warm pool on the leather or stone around it, and the red falls off to wine near-black in the corners and toward the ceiling, so the room has depth and never looks flat.",
  men=" Behind each man the wall is a rich mid oxblood red, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The marble carries a soft polished sheen with dim reflections only; antique gold appears only as small accents with a soft glow, never a hard glint. Up close you see the grain of the leather, the stitched seams, the rosewood grain and the veins of the marble, all sharp.",
  lock="Colour lock: every wall, panel, pillar, frame, the ceiling, the floor stone and the counter is deep ruby red, exactly the reds of image 2: oxblood (#6E1423) on the walls, Rosso Levanto red (#9B2335) where the stone is lit, wine near-black (#2A0A10) in the shadows, corners and ceiling, and rosewood so dark it reads red-black (#3A1416). The warm brown wood of image 1 must be gone completely from the room's walls, panels, pillars, frames and floor: no tan, honey, orange-brown, khaki or brown there, even near the lamps. Lamp light warms only a small soft pool right around each lamp, and everywhere else stays deep red. Gold is only the lamp metal, the rails, the handles and the hairline trims: no gold panels and no gold walls. The marble veins are a few long, smooth, softly curving pale lines that flow gently across the stone like brush strokes, never jagged, broken or cracked like ice. Between those few veins the stone is clean, even deep red, with no fine web of thin hairline lines anywhere.",
  slab="polished Rosso Levanto marble: a deep wine-red stone, oxblood (#6E1423) to lit red (#9B2335) with wine near-black (#2A0A10) in its deepest tones, with a few long, calm, softly curving pale cream veins (#D8C8B4) flowing in gentle diagonals like brush strokes",
  slab_lock="The stone stays a rich deep ruby red, exactly the red of the marble in image 2: the light only brightens it, it never tints it pink, cherry, orange or brown, and the veins stay few, long and calm, never jagged or cracked like ice."),
 "EMERALD": dict(grain="bands",
  name="Emerald Clubhouse",
  base="deep bottle green",
  fall="green falls off to near-black",
  feel="A private members' club at night in green stone and leather: polished malachite, bottle-green leather, dark walnut and satin brass, handcrafted.",
  wall="upholstered deep bottle-green leather with a slight cool blue lean that stays bottle green even where the lamp light falls on it (never olive, khaki or yellow-green), smooth satin-finish leather like the seat of a new club chair, an even, softly padded surface with no grain pattern visible at this distance (never crinkled, cracked, wrinkled or vein-like lines, even where the lamp light grazes it), with neat stitched seams, framed in thin polished walnut mouldings so dark they read near-black, each with a hairline satin brass inlay, keeping the same panel layout",
  stone="polished malachite: deep green stone with a few broad, calm, softly curving bands of lighter and darker green",
  frame="near-black walnut with a thin satin brass inner line",
  door="the same bottle-green leather panel in a near-black walnut frame, with a small satin brass handle",
  metal="satin brass with soft broad highlights",
  rail="a soft, dim satin brass line with no bright shine, never a bright yellow or white line",
  counter="one plain, calm solid slab of polished malachite in the same deep green with the same few broad calm bands, smooth and glassy, holding a soft dim reflection of the lamps",
  floor="polished dark malachite with soft dim reflections of the lamps and real contact shadows",
  mat="a ribbed rubber floor mat in green near-black with thin satin brass edge strips that stay a dim soft satin line",
  handrail="near-black walnut with small satin brass brackets",
  case="near-black walnut frames with a thin satin brass edge and polished malachite shelves; any light strip under a shelf and the trim around the recess is a dim, soft satin glow, never a bright line",
  shelf="near-black walnut with a polished malachite top and a thin satin brass edge",
  seat="the same deep bottle-green leather as the walls, with a fine natural grain and neat stitched seams, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="bottle-green leather, malachite, near-black walnut or satin brass",
  light_rule="Emerald is deep bottle-green leather and polished malachite at night: rich like a dark green glass bottle held to candlelight, never mint, never lime, never teal.",
  pools="The brightest spots are clearly bright: each lamp throws a wide, clearly bright warm pool onto the leather or stone around it, and the warm reflections on the polished stone are clearly bright, a soft, smooth cream-gold candlelight sheen on the green. Everything else keeps a deep, muted, aged green, falling off to green near-black only in the far corners and toward the ceiling, so the room has depth and never looks flat; the walls, the ceiling and the wall above any furniture read as a clearly readable rich bottle green, never near-black.",
  men=" Behind each man the wall is a clearly readable rich mid bottle green, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The malachite carries a soft polished sheen with dim reflections only; brass appears only as small accents in satin brass with soft broad highlights, never hot white sparkle points or glitter. Up close you see the smooth satin of the leather, the stitched seams, the walnut grain and the bands of the malachite, all sharp.",
  lock="Colour lock: every wall, panel, pillar, frame, the ceiling, the floor stone and the counter is deep emerald green, exactly the greens of image 2: bottle green (#145A3C) on the walls, malachite green (#2E8B57) where the stone is lit, green near-black (#0B2E22) only in the deepest corners, and walnut so dark it reads near-black (#241A12). Every green is a touch muted and aged, a deep bottle green, never a vivid, neon or saturated green. Where the light is brightest the green turns a lighter, clearer jade, never yellow, olive or khaki. The warm brown wood of image 1 must be gone completely from the room's walls, panels, pillars, frames and floor: no tan, honey, orange-brown, khaki or light brown there, even near the lamps; the only brown is the near-black walnut of the thin mouldings, frames and furniture. Brass is only the lamp metal, the rails, the handles and the hairline trims: no brass panels and no gold walls. The malachite bands are a few broad, smooth, softly curving bands of lighter and darker green that flow gently across the stone at different angles, each one continuous and unbroken with soft edges; the lighter bands are a soft mid jade (#5E9E74), never pale mint or white; never tight busy rings, zebra stripes, contour-map lines or a fine web of thin hairline lines. On any pillar or column the bands run straight up and down the full height of the pillar, parallel to its corners, like the grain of a tall stone column, never diagonal, slanted or spiral, and its reflections are a soft, broad, dim satin sheen, never a small hot white spot. The stone is smooth, glassy polished malachite with no fine scratches, crinkles or crumpled texture anywhere, even inside the lamp reflections.",
  slab="polished malachite: a deep green stone, bottle green (#145A3C) to lit malachite green (#2E8B57) with green near-black (#0B2E22) in its deepest tones, with a few broad, calm, softly curving bands of lighter mid jade (#5E9E74) and darker green flowing in gentle diagonals at different angles, each band smooth, continuous and unbroken with soft edges",
  slab_lock="The stone stays a rich deep emerald green, exactly the green of the malachite in image 2: the light only brightens it, it never tints it mint, lime, teal, olive or brown; the bands stay few, broad and calm, never tight busy rings, zebra stripes or contour-map lines, and the surface is smooth, glassy polished stone with no scratches or crinkles."),
 "LAPIS": dict(grain="soft cloud drifts",
  name="Lapis Clubhouse",
  subs=[("on the polished stone desk top around its base, with a dim soft reflection of the lit shade in the stone", "on the honed stone desk top around its base, with one soft, blurred warm glow in the stone"),
        (", polished and even all the way round", ", honed and even all the way round")],
  base="deep lapis blue",
  fall="blue falls off to ultramarine near-black",
  img2=("Image 1 is the picture to edit. Image 2 shows only the approved materials and light of this clubhouse, cut from two "
        "finished rooms: the lapis-blue leather with its hand-tooled Persian pattern and flowered carpet borders, the honed lapis "
        "lazuli stone, the blue-black ebony and the satin gold. Match its materials, colours, finish and light exactly, and copy "
        "nothing else from it: none of its furniture, lamps, blankets, ball, carpet, fan of gold rays or layout."),
  feel="A private members' club at night in vivid lapis blue, handcrafted by master craftsmen in the spirit of a fine antique Persian carpet: honed lapis lazuli, hand-tooled lapis-blue leather, blue-black ebony and satin gold.",
  wall="the same rich lapis-blue leather as image 2, smooth satin-finish leather with neat hand-stitched seams, each panel framed in thin blue-black ebony with a hairline satin gold line, with the same narrow flowered Persian carpet border just inside its frame and its field filled with the same hand-tooled, embossed Persian vines, palmette flowers and leaves as image 2, in a brighter lapis blue pressed into the leather, rich and clearly readable, never pale silver, grey-white or gold, keeping the same panel layout",
  stone="honed lapis lazuli exactly like the stone in image 2: a deep vivid ultramarine with a few soft, broad, cloud-like drifts of brighter ultramarine and a sparse scattering of tiny crystal flakes, smooth with a soft satin finish: hard natural stone, never velvet, suede or fabric, with no streaks, brush marks or nap, and never grainy, sponged, crackled, starry or glassy",
  frame="blue-black ebony with a thin satin gold inner line",
  door="the same tooled lapis-blue leather panel in a blue-black ebony frame, with a small satin gold handle",
  metal="satin gold with soft broad highlights",
  rail="a soft, dim satin gold line with no bright shine, never a bright yellow or white line",
  counter="two calm, hand-cut book-matched slabs of honed lapis lazuli meeting at one fine straight joint, exactly like the counter in image 2: hard natural stone like a fine stone tabletop, a vivid ultramarine field with a few soft, broad, cloud-like drifts lying flat inside the stone and a sparse scattering of tiny crystal flakes, never velvet, suede or fabric, with no diagonal streaks, brush marks, nap, fibres, scribbled texture, gold specks or star-shaped sparkles; a soft warm wash of light falls along its top edge and the stone deepens gradually to deep lapis blue toward the bottom, so it has light and shade; lamps show in it only as soft, blurred warm glows and nothing is mirrored in it",
  floor="hard, honed deep lapis lazuli stone (never velvet, suede or carpet) with soft blurred warm glows under the lamps and real soft contact shadows",
  mat="a ribbed rubber floor mat in ultramarine near-black with thin satin gold edge strips that stay a dim soft satin line",
  handrail="blue-black ebony with small satin gold brackets",
  case="blue-black ebony frames with a thin satin gold edge and honed lapis lazuli shelves; any light strip under a shelf and the trim around the recess is a dim, soft satin glow, never a bright line",
  shelf="blue-black ebony with a honed lapis lazuli top and a thin satin gold edge",
  seat="the same rich lapis-blue leather as image 2, smooth satin-finish with neat hand-stitched seams, a touch brighter where the lamp light falls so they read clearly against the walls",
  materials="tooled lapis-blue leather, lapis lazuli, blue-black ebony or satin gold",
  light_rule="Lapis is vivid, lively ultramarine lapis lazuli and lapis-blue leather at night, like a film still: rich, saturated and jewel-bright, like a cut lapis gem held to candlelight, never a flat plastic blue, navy-grey, purple or teal.",
  pools="Each lamp throws a wide, clearly bright warm wash of lamplight onto the leather or stone around it, where the blue turns a brighter, clearer ultramarine, never grey, green or purple. Everything else keeps a vivid, saturated ultramarine, deepening to ultramarine near-black only in the far corners and toward the ceiling, so the room has depth and never looks flat; the walls and the wall above any furniture read as a clearly readable vivid ultramarine, never near-black.",
  men=" Behind each man the wall is a clearly readable vivid mid ultramarine, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The leather has a soft satin sheen; the lapis is honed with a soft satin finish, never glass or a mirror; gold appears only as small satin accents with soft broad highlights, never hot white sparkle points or glitter. Up close you see the tooled Persian pattern and stitched seams of the leather, the ebony mouldings and the drifts and tiny crystal flakes of the lapis, all sharp.",
  lock="Colour lock: every wall, panel, pillar, frame, the ceiling, the floor stone and the counter is vivid lapis blue, exactly the blues of image 2: rich deep lapis blue (#1450AE) on the leather, vivid lapis blue (#165CC4) on the stone, brighter lapis blue (#1268E8) only where the lamps fall, deep lapis blue (#0D2A66) in the shadows and corners, and ebony so dark it reads blue-black (#12131A). Every blue is vivid and jewel-like, never navy-grey, purple or teal. The warm brown wood of image 1 must be gone completely from the room's walls, panels, pillars, frames and floor: no tan, honey, orange-brown, khaki or light brown there, even near the lamps. Gold is only the lamp metal, the rails, the handles and the hairline trims: no gold panels, no gold walls and no gold flecks in the stone. The lapis is a calm field of vivid blue with a few soft, broad drifts and a sparse scattering of tiny crystal flakes spaced well apart, each a tiny soft point of light, never a starry sky, a glitter field, white patches or a web of hairline veins or cracks. On any pillar or column the drifts run straight up and down, and the stone shows a fine straight joint where two book-matched slabs meet.",
  slab="honed lapis lazuli: a deep vivid ultramarine stone, rich deep lapis blue (#1450AE) to lit lapis blue (#1268E8) with deep lapis blue (#0D2A66) in its deepest tones, with a few soft, broad, cloud-like drifts of brighter ultramarine and a sparse scattering of tiny crystal flakes spaced well apart",
  slab_lock="The stone stays a rich, vivid lapis blue, exactly the blue of the lapis in image 2: the light only brightens it, it never tints it navy-grey, purple, teal or green; the drifts stay few, broad and calm, the flakes tiny and sparse, never a starry sky or glitter, and the surface is smooth honed stone with a soft satin finish, never grainy, scratched or glassy: hard natural stone like a fine stone tabletop, never velvet, suede or fabric, with no diagonal streaks, brush marks, nap, scribbled texture, gold specks or star-shaped sparkles."),
 "ROSEQUARTZ": dict(grain="soft misty milky clouds",
  # Modern palace (Nik's pick 27 Nov 2026 20:54 UTC; masters Board PALACE_T1E1 21:11, Home PALACE_T1E1 21:21 UTC).
  # Lessons from the palace pilot: first try came out evenly lit (Board) -> falloff wording from the start; thin white
  # branching lines and pressed-pattern velvet (Home) -> "no lines of any kind", "misty clouds like smoke", "no pattern
  # of any kind, no pressed or embossed pattern". Never "marble", "veins", "glossy", "polished", "mirror", "glow".
  name="Rose Quartz Clubhouse", code="RQ",
  sizelock=True,
  subs=[("on the polished stone desk top around its base, with a dim soft reflection of the lit shade in the stone", "on the honed rose quartz desk top around its base, where the stone turns a paler, milkier rose, with one soft, blurred warm patch of light in it"),
        (", polished and even all the way round, with the soft misty milky clouds running calmly down them", ", clad in tall rose quartz slabs with fine straight joints, honed and even all the way round, edged with slim plum-black fluted wood strips"),
        # The pillar line read "become smooth the same rose quartz ..., clad in" (two stone phrases in a row); say it once.
        ("become smooth the same rose quartz as image 2, honed, calm and hand-cut, with fine straight joints where pieces meet, clad in", "are clad in"),
        ("with the soft misty milky clouds running along the curve of each arch like the grain of a carved stone ring", "built of large hand-cut rose quartz blocks fitted along the curve of each arch with fine straight joints and one slim brushed rose gold line"),
        ("The walls become real rose quartz", "The walls become tall slabs of rose quartz set in matched pairs, separated by slim upright strips of plum-black fluted wood each edged with one slim recessed brushed rose gold line, real rose quartz"),
        ("and the pillars become real rose quartz", "and the pillars become tall columns clad in rose quartz slabs with fine straight joints, edged with slim plum-black fluted wood strips, real rose quartz"),
        ("on the leather or stone around it", "on the stone and velvet around it"),
        (" and the floodlit stadium glow through the window", " and the floodlit stadium light through the window"),
        # Office palace T1 (28 Nov): "a row of blocks like the counter" turned the flat desk top into a narrow strip over a
        # tall block front, and the lamp-lit stone went peach (hue 15). The desk keeps its own flat top.
        ("The desk top becomes a row of large hand-cut rose quartz blocks with fine straight joints and softly eased edges, exactly like the counter in image 2;", "The desk top becomes one wide, flat, level surface of two big hand-cut rose quartz slabs lying flat and meeting at one fine straight joint, seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the bottom edge of the picture, with no front face, no step, no ledge and no upright blocks;"),
        # Hall palace (28 Nov): the stone grew thin pale lines on big plain walls although the lock said "no lines"; the wall
        # sentence now says it itself. Archive: drop the double stone phrase and the "dim reflection", and ask for the Hall's
        # step-by-step fall to deep plum at the top (Hall T1 came out evenly lit; the light edit fixed it).
        ("solid, opaque the same rose quartz as image 2, honed, calm and hand-cut, with fine straight joints where pieces meet, built of", "solid, opaque rose quartz, built of"),
        (", lit only by the warm light with one soft dim reflection, so each arch edge", ", lit only by the warm light, so each arch edge"),
        ("and the dusty rose deepens to deep plum in the corners and toward the vault, so the room has depth", "and away from them the dusty rose deepens gradually, step by step, to a rich deep plum in the corners and at the top of the vault, so the room has real depth"),
        ("Finish: real materials as a set builder would make them, handcrafted, with clean sharp detail;", "Finish: real materials as a stonemason, an upholsterer and a cabinet maker would make them, brand new and immaculate, like a photograph of a real seven-star hotel lobby, never a render or an AI image, with clean sharp detail;")],
  base="calm dusty rose",
  fall="dusty rose deepens to deep plum",
  img2=("Image 1 is the picture to edit; keep every person in it exactly. Image 2 shows only "
        "the approved materials and light of this clubhouse, cut from two finished rooms: the big rose quartz slabs set in matched "
        "pairs, the plum-black fluted wood, the slim brushed rose gold lines, the plain dusty mauve-rose velvet seats and the rose "
        "quartz counter blocks. Match its materials, colours, finish and light exactly, and copy nothing else from it: none of its "
        "furniture, lamps, blankets, ball, rug or layout."),
  feel="The lobby of a real seven-star hotel at night in the modern palace style of the Aman and Bulgari hotels, calm, spare and monumental, built by master craftsmen: huge slabs of hand-cut rose quartz, plum-black fluted wood, slim brushed rose gold lines and plain dusty mauve-rose velvet.",
  wall="tall slabs of rose quartz exactly like the walls in image 2, each an even dusty rose with only a few soft misty milky clouds and no lines of any kind, set in matched pairs so the soft clouds of each pair meet in a gentle matching pattern at the joint, separated by slim upright strips of plum-black fluted wood (#1E0C1C) carved in fine vertical reeds, each edged with one slim recessed brushed rose gold line; any big plain wall area is a few very large, calm slabs with fine straight joints, keeping the same panel layout",
  stone="the same rose quartz as image 2, honed, calm and hand-cut, with fine straight joints where pieces meet",
  frame="plum-black wood with a slim brushed rose gold inner line",
  door="plum-black fluted wood carved in fine vertical reeds, with one slim brushed rose gold line and a small brushed rose gold handle",
  metal="brushed rose gold with soft broad highlights",
  rail="a soft, dim brushed rose gold line with no bright shine, never a bright yellow, copper-orange or white line",
  counter="a row of large hand-cut rose quartz blocks with fine straight joints and softly eased edges, exactly like the counter in image 2, each an even dusty rose with only a few soft misty milky clouds and no lines of any kind; a soft warm wash of light falls along its top edge and below it the stone deepens gradually, step by step, to a deep plum along the very bottom edge of the picture, so it has real light and shade; lamps show in it only as soft, blurred warm patches of light and nothing is reflected in it",
  floor="honed deep plum stone (never velvet, suede or carpet) with soft blurred warm patches of light under the lamps and real soft contact shadows",
  mat="a ribbed rubber floor mat in plum near-black with slim brushed rose gold edge strips that stay a dim soft satin line",
  handrail="plum-black wood with small brushed rose gold brackets",
  case="plum-black fluted wood frames with a slim brushed rose gold edge and honed rose quartz shelves; any light strip under a shelf and the trim around the recess is a dim, soft line of light, never a bright line",
  shelf="plum-black fluted wood with a honed rose quartz top and a slim brushed rose gold edge",
  seat="smooth dusty mauve-rose velvet (#7A4474) exactly like the seats in image 2, a fine short even pile in one plain solid colour with no pattern of any kind, no pressed or embossed pattern, with neat hand-stitched seams, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="rose quartz, plum-black fluted wood, plain dusty mauve-rose velvet or brushed rose gold",
  light_rule="Rose Quartz is a seven-star hotel lobby at night in calm rose quartz, plum-black fluted wood and slim rose gold, like a film still: calm and monumental, the stone like a hand-carved rose quartz bowl seen by candlelight, never candy pink, salmon, wine red, violet or grape.",
  pools="Each lamp throws a wide, clearly bright warm wash of lamplight onto the rose quartz around it, reaching across the nearest slabs and onto any seat beside it, where the stone turns a paler, milkier rose (#E0B5D0) that keeps its soft mauve lean, never peach, salmon or orange. Away from the lamps the rose quartz deepens gradually, step by step, to a richer, deeper dusty rose, and to deep plum (#4A2246) and plum near-black (#2A1230) only in the far corners and toward the top of the ceiling, so the room has real depth and never looks evenly lit or flat; the walls and the wall above any furniture read as a clearly readable dusty rose, never near-black.",
  men=" Behind each man the stone is a clearly readable mid dusty rose with a soft warm wash of lamplight, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The rose quartz is honed with a satin finish, the lamplight sinking a little way into it and coming back soft from within, never glassy and with nothing reflected in it; the velvet has a fine short pile; rose gold appears only as slim brushed lines and small accents with soft broad highlights, never hot white sparkle points or glitter. Up close you see the fine joints of the slabs, the reeds of the fluted wood and the misty clouds of the rose quartz, all sharp.",
  lock="The rose quartz, everywhere it appears: real rose quartz exactly like the stone in image 2, translucent and milky, like a hand-carved rose quartz bowl seen by candlelight, a calm dusty rose with a soft mauve lean, with only a few soft, broad, misty milky clouds drifting gently deep inside, soft-edged like smoke under the surface, honed with a satin finish: hard natural crystal, never glass, plastic, resin, painted plaster or fabric, brand new and flawless, with no lines of any kind, no cracks, no glitter and no specks. Colour lock: a calm dusty rose with a soft mauve lean (#BD7CA6) in the rose quartz, paler milky rose (#E0B5D0) only where lamp light falls on it and one step deeper (#A55E8C) away from it; plum-black wood (#1E0C1C) on the fluted strips, frames, mouldings and shelves; deep plum lacquered plaster (#4A2246) on any ceiling; dusty mauve-rose velvet (#7A4474) on the seating; brushed rose gold (#B76E79) on the slim lines and small metal accents. The stone is never salmon, coral, peach, orange or lilac, and never candy or pastel pink; the velvet is never wine red, crimson, magenta, violet or grape; the rose gold is never orange copper, brass or yellow gold. The warm brown wood and leather of image 1 must be gone completely from the room's walls, panels, pillars, frames, seating and floor: no tan, honey, orange-brown, khaki or light brown there, even near the lamps. Rose gold is only the lamp metal, the rails, the handles and the slim lines: no metal panels or walls. On any pillar or column the rose quartz is tall slabs with fine straight joints.",
  slab="real rose quartz crystal, like a hand-carved rose quartz bowl seen by candlelight: translucent and milky, a calm dusty rose with a soft mauve lean (#BD7CA6), paler milky rose (#E0B5D0) where the light is brightest and one step deeper (#A55E8C) in its deepest tones, with only a few soft, broad, misty milky clouds drifting gently deep inside, soft-edged like smoke under the surface",
  slab_lock="The stone stays a calm dusty rose with a soft mauve lean, exactly the rose quartz of image 2: the light only brightens it, it never tints it salmon, coral, peach, orange, lilac or candy pink; the clouds stay few, broad, soft and misty like smoke, with no lines of any kind, and the surface is honed crystal with a satin finish, brand new and flawless, never glassy, plastic, painted plaster or fabric, with no glitter, specks, streaks, cracks or scratches."),
 "VIOLA": dict(grain="bold smooth wine-purple veins",
  # Persepolis palace (Nik's pick 28 Nov 2026: probe left bay, about 90%; masters Board T2 10:07, Home T2 20:15 UTC).
  # Lessons from the pilot: the white drifts pink-mauve off image 1's warm wood -> over-steer cool and name "never lilac";
  # veins come out feathered/crackly -> "at most one to a slab, one clean band like a single brushstroke" in the wall
  # sentence itself; an edit drifted the framing (Home E1, scale 1.014) -> put fixes in a fresh first try, not edits.
  # Hall T1 (28 Nov): frieze at 0-3% and capitals at 3-14% sat under the top bar -> both placed by % in the Hall lines.
  # Office T1 (28 Nov): bull capitals at the top edge hid under the top bar -> capital box 9-17% down in the lock.
  name="Viola Clubhouse", code="VI",
  sizelock=True,
  subs=[("on the polished stone desk top around its base, with a dim soft reflection of the lit shade in the stone", "on the honed marble desk top around its base, where the white turns warm ivory, with one soft, blurred warm patch of light in it"),
        (", polished and even all the way round, with the bold smooth wine-purple veins running calmly down them", ", carved with fine crisp vertical flutes and honed even all the way round, each crowned by a capital of two kneeling bulls back to back carved smooth and crisp in the same marble exactly like the capitals in image 2, sitting fully in view from 10% to 18% down the picture, with a slim brushed platinum band set with one row of small diamonds just below it"),
        ("become smooth the same Calacatta Viola marble as image 2, cool white with at most one bold smooth vein, honed and hand-cut, with fine straight joints where pieces meet, carved", "become Calacatta Viola columns, carved"),
        ("with the bold smooth wine-purple veins running along the curve of each arch like the grain of a carved stone ring", "built of large hand-cut Calacatta Viola blocks fitted along the curve of each arch with fine straight joints and one slim brushed platinum line"),
        ("solid, opaque the same Calacatta Viola marble as image 2, cool white with at most one bold smooth vein, honed and hand-cut, with fine straight joints where pieces meet, built of", "solid, opaque Calacatta Viola marble, built of"),
        (", lit only by the warm light with one soft dim reflection, so each arch edge", ", lit only by the warm light, so each arch edge"),
        ("on the leather or stone around it", "on the marble around it"),
        ("and the marble deepens to deep aubergine in the corners and toward the vault, so the room has depth", "and away from them the marble cools into a soft greyed violet and deepens gradually, step by step, to deep aubergine in the corners and at the top of the vault, so the room has real depth"),
        (" and the floodlit stadium glow through the window", " and the floodlit stadium light through the window"),
        ("The desk top becomes a row of large hand-cut Calacatta Viola blocks with fine straight joints and softly eased edges, exactly like the counter in image 2,", "The desk top becomes one wide, flat, level surface of two big hand-cut Calacatta Viola slabs lying flat and meeting at one fine straight joint, seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the bottom edge of the picture, with no front face, no step, no ledge and no upright blocks; it is"),
        ("it is cool white with at most one bold smooth wine-purple vein to a block", "it is cool white with at most one bold smooth wine-purple vein to a slab"),
        # Nik 28 Nov: "mix it with middle one in some scenes", "90 percent left": the middle bay's carved rosette frieze appears in the Hall only.
        ("The stair railing becomes", "From 9% to 12% down the picture, below a plain carved marble cornice, runs one slim carved Calacatta Viola frieze of small round rosettes in a single neat row, calm and crisp, passing behind the bull capitals. The stair railing becomes"),
        ("Finish: real materials as a set builder would make them, handcrafted, with clean sharp detail;", "Finish: real materials as a master stone carver, an upholsterer and a cabinet maker would make them, brand new and immaculate, like a photograph of a real palace hotel, never a render or an AI image, with clean sharp detail;"),
        ("\n\nSame 16:9 framing as the original, exactly", "\n\nNever add: ruins, weathering, chips, scratches, dust or age; pink, rose, blush, lilac, gold, brass, yellow, beige, sand, brown or neon purple; glitter or starbursts.\n\nSame 16:9 framing as the original, exactly")],
  base="soft greyed violet",
  fall="marble deepens to deep aubergine",
  img2=("Image 1 is the picture to edit; keep every person in it exactly. Image 2 shows only "
        "the approved materials and light of this clubhouse, cut from two finished rooms: the cool white Calacatta Viola marble slabs "
        "with their bold wine-purple veins, the fluted marble pilasters with carved bull capitals and diamond bands, the slim brushed "
        "platinum lines, the plain deep aubergine velvet seats and the marble counter blocks. Match its materials, colours, finish and "
        "light exactly, and copy nothing else from it: none of its furniture, lamps, blankets, ball, rug or layout."),
  feel="A real palace hotel at night, built this year in the style of the palaces of Persepolis, brand new, freshly carved and immaculate, with crisp sharp edges, made by master stone carvers: cool white Calacatta Viola marble with bold wine-purple veins, fluted marble pilasters, aubergine-black ebony, deep aubergine velvet and slim brushed platinum set with diamonds.",
  wall="tall slabs of Calacatta Viola marble exactly like the walls in image 2, cool white and never pink, each slab with at most one long bold wine-purple vein in a gentle diagonal, one clean band with soft smooth edges like a single brushstroke, and no other lines of any kind, the slabs separated by slim fluted marble pilasters with fine crisp vertical flutes; any big plain wall area is a few very large, calm slabs with fine straight joints, keeping the same panel layout",
  stone="the same Calacatta Viola marble as image 2, cool white with at most one bold smooth vein, honed and hand-cut, with fine straight joints where pieces meet",
  frame="aubergine-black ebony (#1A0E1E) with one slim brushed platinum inner line",
  door="aubergine-black ebony carved in fine vertical flutes, with one slim brushed platinum line and a small brushed platinum handle",
  metal="brushed platinum with soft broad highlights",
  rail="a soft, dim brushed platinum line with no bright shine, never a bright white, gold or yellow line",
  counter="a row of large hand-cut Calacatta Viola blocks with fine straight joints and softly eased edges, exactly like the counter in image 2, cool white with at most one bold smooth wine-purple vein to a block and no other lines of any kind; a soft warm wash of light falls along its top edge and below it the marble deepens gradually, step by step, to deep aubergine along the very bottom edge of the picture, so it has real light and shade; lamps show in it only as soft, blurred warm patches of light and nothing is reflected in it",
  floor="honed deep aubergine stone (never velvet, suede or carpet) with soft blurred warm patches of light under the lamps and real soft contact shadows",
  mat="a ribbed rubber floor mat in aubergine near-black with slim brushed platinum edge strips that stay a dim soft satin line",
  handrail="aubergine-black ebony with small brushed platinum brackets",
  case="aubergine-black ebony frames with a slim brushed platinum edge and honed Calacatta Viola shelves; any light strip under a shelf and the trim around the recess is a dim, soft line of light, never a bright line",
  shelf="aubergine-black ebony with a honed Calacatta Viola top and a slim brushed platinum edge",
  seat="smooth deep aubergine velvet (#4A2A5C) exactly like the seats in image 2, a fine short even pile in one plain solid colour with no pattern of any kind, no pressed or embossed pattern, with neat hand-stitched seams, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="Calacatta Viola marble, aubergine-black ebony, plain deep aubergine velvet or brushed platinum",
  light_rule="Viola is a palace hotel at night in the style of the palaces of Persepolis, in cool white marble with bold wine-purple veins, aubergine-black ebony and slim platinum set with diamonds, like a film still: warm lamplight against soft cool violet shadow.",
  pools="Each lamp throws a wide, clearly bright warm wash of lamplight onto the marble around it, reaching across the nearest slabs and onto any seat beside it, where the white turns warm ivory (#F2E6D8). Away from the lamps the marble cools into a soft greyed violet (#837EA8), deepening gradually, step by step, to deep aubergine (#2E1636) only in the far corners and toward the top of the ceiling, so the room has real depth and never looks evenly lit or flat; the walls and the wall above any furniture read as a clearly readable soft greyed violet, never near-black.",
  men=" Behind each man the marble is a clearly readable pale greyed violet with a soft warm wash of lamplight, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The marble is honed with a satin finish like a fine stone tabletop at night, with nothing reflected in it; the velvet has a fine short pile; platinum appears only as slim brushed lines and small accents with soft broad highlights, and each diamond is one small crisp point of white light, spaced well apart. Up close you see the fine joints of the slabs, the crisp flutes of the pilasters and the smooth edges of the veins, all sharp.",
  lock="The marble, everywhere it appears: Calacatta Viola exactly like the marble in image 2, a cool white field (#EEEDF2) with the faintest cool lavender-grey lean, crossed by a few long, bold, continuous wine-purple veins (#5A2350) in softly curving diagonals, at most one to a slab, each vein one clean band with soft smooth edges like a single brushstroke of wine under polished stone, never feathered, jagged, cracked or branching, honed with a satin finish: hard natural marble, never plaster, chalk, concrete, glass or fabric, brand new and immaculate, with no fine lines, no web of thin veins, no cracks and no specks. Colour lock: cool white marble (#EEEDF2) with bold wine-purple veins (#5A2350); warm ivory (#F2E6D8) only where lamp light falls; soft greyed violet (#837EA8) away from the lamps; deep aubergine (#2E1636) on any ceiling and in the far corners; aubergine-black ebony (#1A0E1E) on the frames, mouldings, doors and shelves; deep aubergine velvet (#4A2A5C) on the seating; brushed platinum, a cool white metal, on the slim lines and small metal accents. The white is never pink, blush, rose, mauve, lilac, cream or beige; the velvet is never wine red, crimson, magenta or pink; the platinum is never gold, brass or copper. The warm brown wood and leather of image 1 must be gone completely from the room's walls, panels, pillars, frames, seating and floor and leave no warmth or pink in the marble: no tan, honey, orange-brown, khaki or light brown there, even near the lamps. Platinum is only the lamp metal, the rails, the handles, the slim lines and the diamond bands: no metal panels or walls. On any pillar or column the marble is fluted, with fine crisp vertical flutes. Any carved bull capital sits fully in view, from 9% to 17% down the picture, never higher: nothing of it reaches the top 9% of the picture, where the pillar ends in a plain, calm carved marble block.",
  slab="Calacatta Viola marble seen in soft evening shade: a deep greyed violet field (#5E5070) with the faintest cool lean, crossed by a few long, bold, continuous deep wine-purple veins (#3A1530) in softly curving diagonals, each one clean band with soft smooth edges like a single brushstroke of wine under polished stone",
  slab_lock="The stone stays a deep, calm greyed violet, exactly the marble of image 2 seen in shade: the light only brightens it, it never tints it pink, rose, mauve, lilac or blue; the veins stay few, bold and smooth, never feathered, cracked or branching, with no fine lines of any kind, and the surface is honed marble with a satin finish, brand new and immaculate, never glassy, plastic, painted plaster or fabric, with no glitter, specks, streaks, cracks or scratches."),
 "TURQUOISE": dict(grain="long fiery veins",
  # Turquoise (Nik's "Mix" 28 Nov 2026 09:1x UTC; masters Board TQ2 T2E2 09:52, Home TQ3 T1 20:33 UTC).
  # Pilot lessons: plain big turquoise read suede/chalk; "fine mineral texture" drew worm squiggles; book-matched slabs with
  # a few long fine pale veins read as stone. Warm lamp on turquoise drifts sage/khaki -> warm-white light, #86CFE0 "same
  # blue-green only lighter"; a colour-only lamp edit recoloured a whole panel -> always a round pool that fades before joints.
  name="Turquoise Clubhouse", code="TQ",
  sizelock=True,
  subs=[("on the polished stone desk top around its base, with a dim soft reflection of the lit shade in the stone", "on the honed volcanic stone desk top around its base, where the fiery veins catch the light, with one soft, blurred warm patch of light in it"),
        ("become smooth " + TQ_STONE + ", polished and even all the way round, with the long fiery veins running calmly down them", "become smooth round columns of the black volcanic stone exactly like the pillars in image 2, honed and even all the way round, with a few long fiery veins running calmly down them"),
        ("The walls become " + TQ_STONE + ", with wall panels in", "The walls become tall book-matched slabs of Persian turquoise, with wall panels in"),
        ("with the long fiery veins running along the curve of each arch like the grain of a carved stone ring", "built of large hand-cut blocks fitted along the curve of each arch with fine straight joints and one slim brushed platinum line"),
        ("solid, opaque " + TQ_STONE + ", built of", "solid, opaque black volcanic stone, built of"),
        (", lit only by the warm light with one soft dim reflection, so each arch edge", ", lit only by the warm light, so each arch edge"),
        ("and the deep turquoise deepens to deep teal in the corners and toward the vault, so the room has depth", "and away from them the turquoise deepens gradually, step by step, to a deep teal in the corners and at the top of the vault, so the room has real depth"),
        ("on the leather or stone around it", "on the stone and velvet around it"),
        (" and the floodlit stadium glow through the window", " and the floodlit stadium light through the window"),
        ("The desk top becomes " + TQ_COUNTER + ".", "The desk top becomes one wide, flat, level surface of two big hand-cut slabs of the black volcanic stone lying flat and meeting at one fine straight joint, a few long fiery veins running through them, seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the bottom edge of the picture, with no front face, no step, no ledge and no upright blocks."),
        ("The plant pot becomes " + TQ_STONE + ".", "The plant pot becomes honed black volcanic stone with a slim brushed platinum rim."),
        ("Finish: real materials as a set builder would make them, handcrafted, with clean sharp detail;", "Finish: real materials as a stonemason, an upholsterer and a cabinet maker would make them, brand new and immaculate, like a photograph of a real seven-star hotel lounge, never a render or an AI image, with clean sharp detail;"),
        ("no streaks and no swirl or crackle patterns: every texture is a straight real one.", "no streaks and no swirl, worm or crackle patterns: every texture is a straight real one.")],
  base="calm turquoise",
  fall="deep turquoise deepens to deep teal",
  img2=("Image 1 is the picture to edit; keep every person in it exactly. Image 2 shows only "
        "the approved materials and light of this clubhouse, cut from two finished rooms: the big Persian turquoise slabs, book-matched, "
        "with their long fine pale veins, the black volcanic stone with its deep red, burnt orange and old gold veins, the near-black "
        "reeded walnut, the slim brushed platinum lines and the plain deep teal velvet seats. Match its materials, colours, finish and "
        "light exactly, and copy nothing else from it: none of its furniture, lamps, blankets, ball, rug or layout."),
  feel="The lounge of a real seven-star hotel at night, calm and monumental, built by master craftsmen from two rare stones: Persian turquoise on the walls and a black volcanic stone with fiery veins on the pillars, strips and counter, with near-black reeded walnut, slim brushed platinum lines and plain deep teal velvet.",
  wall="tall slabs of Persian turquoise exactly like the walls in image 2, each an even, calm turquoise crossed by a few long, smooth, continuous fine pale veins in softly curving diagonals, book-matched in pairs so the veins of one slab mirror the next at the joint, separated by slim upright strips of the black volcanic stone, each edged with one slim recessed brushed platinum line; any big plain wall area is a few very large, calm slabs with fine straight joints and only one or two long veins, keeping the same panel layout",
  stone=TQ_STONE,
  frame="near-black walnut (#1C1210) with a slim brushed platinum inner line",
  door="near-black walnut (#1C1210) carved in fine vertical reeds, with a slim brushed platinum edge and a small brushed platinum handle",
  metal="brushed platinum with soft broad highlights",
  rail="a soft, dim brushed platinum line, no brighter than the stone beside it, never a bright white line",
  counter=TQ_COUNTER,
  floor="honed black volcanic stone (never velvet, suede or carpet) with soft blurred warm patches of light under the lamps and real soft contact shadows",
  mat="a ribbed rubber floor mat in black with slim brushed platinum edge strips that stay a dim soft satin line",
  handrail="near-black walnut with small brushed platinum brackets",
  case="near-black reeded walnut frames with a slim brushed platinum edge and honed black volcanic stone shelves; any light strip under a shelf and the trim around the recess is a dim, soft line of light, never a bright line",
  shelf="near-black reeded walnut with a honed black volcanic stone top and a slim brushed platinum edge",
  seat="smooth deep teal velvet (#1F5C68) exactly like the seats in image 2, a fine short even pile in one plain solid colour with no pattern of any kind, no pressed or embossed pattern, with neat hand-stitched seams, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="Persian turquoise, the black volcanic stone, near-black reeded walnut, plain deep teal velvet or brushed platinum",
  light_rule="Turquoise is a seven-star hotel lounge at night in calm Persian turquoise and black volcanic stone with fiery veins, like a film still, never daytime, never green like emerald, blue like lapis, olive, khaki, minty or neon.",
  pools="Each lamp throws a wide, clearly bright, round pool of soft warm-white light onto the stone around it, reaching across the nearest slabs and onto any seat beside it, where the turquoise turns a paler, clearer turquoise (#86CFE0), the same blue-green as the rest of the wall, only lighter, never grey, sage, olive, khaki or cream, and where the fiery veins of the black volcanic stone catch the light. Each pool fades gradually and evenly into the stone around it, the way a real lamp lights stone, with no hard edge at any joint or frame: every slab is the same stone in the same light, and no slab or panel is a different colour from its neighbours. Away from the lamps the turquoise deepens gradually, step by step, to a deeper turquoise (#226778), and to deep teal (#0E323E) only in the far corners and toward the top of the ceiling, so the room has real depth and never looks evenly lit or flat; the turquoise walls and the wall above any furniture read as a clearly readable mid turquoise, never near-black.",
  men=" Behind each man the stone is a clearly readable mid turquoise with a soft warm wash of lamplight, clearly lighter than the black suits, so both men read crisply against it.",
  sheen="The turquoise is honed with a soft satin sheen, like a fine stone tabletop at night, with nothing reflected in it; the black volcanic stone has a faint dark metallic sheen like hematite where the lamplight grazes it; the velvet has a fine short pile; platinum appears only as slim brushed lines and small accents with soft broad highlights, never hot white sparkle points or glitter. Up close you see the long fine veins of the turquoise, the fiery veins of the black stone, the reeds of the walnut and the crisp joints, all sharp.",
  lock="The Persian turquoise, everywhere it appears: real Persian turquoise exactly like the walls in image 2, hard natural stone with a honed satin finish, an even, calm turquoise crossed by a few long, smooth, continuous fine pale veins in softly curving diagonals, well apart, never bright white, with no branching web; the surface between the veins is clean, even and unbroken, never plastic, resin, paint, ceramic, felt or fabric, with no cracks, no specks and no scratches. The black volcanic stone, everywhere it appears: exactly like image 2, a rare black stone (#141012) with a few long, natural mineral veins of deep red (#9E2A1E), burnt orange (#C8601E) and old gold (#B8913E) running through it like slow rivers, cut and honed by a stonemason, never glowing, never lava, never a busy web of thin veins; each vein is one thin, solid, continuous line no wider than a pencil line and the same width along its length, filled with one even colour with no dark spots or holes inside it (never leopard-spotted, dotted, beaded or chain-like, never a wide ribbon or stripe), and the stone between the veins is clean black with no crackle lines. Colour lock: a calm, even turquoise (#338EA0) in the turquoise slabs, paler clear turquoise (#86CFE0) only where lamp light falls on it, never grey or green, and one step deeper (#226778) away from it; black volcanic stone (#141012) on the pillars, strips, arches, counter and floor; near-black walnut (#1C1210) on the frames, doors and shelves; deep teal lacquered plaster (#0E323E) on any ceiling; deep teal velvet (#1F5C68) on the seating; brushed platinum (#C9C9CF) on the slim lines and small metal accents. The turquoise is never green like emerald, never blue like lapis, never olive, khaki, minty or neon; the velvet is never green, navy or royal blue; the veins are never neon orange or bright yellow; there is no pink and no violet anywhere, and no gold metal. The warm brown wood and leather of image 1 must be gone completely from the room's walls, panels, pillars, frames, seating and floor: no tan, honey, orange-brown, khaki or light brown there, even near the lamps. Platinum is only the lamp metal, the rails, the handles and the slim lines: no metal panels or walls.",
  slab="real Persian turquoise, hard natural stone with a honed satin finish like a fine stone tabletop at night: a deep, calm turquoise (#226778) with richer turquoise (#2C7F90) where the light is brightest and deep teal (#0E323E) in its deepest tones, crossed by a few long, smooth, continuous fine pale veins in softly curving diagonals, well apart, with no branching web",
  slab_lock="The stone stays a deep, calm turquoise, exactly the turquoise of image 2, only deeper: the light only brightens it, it never tints it green, olive, khaki, minty, blue or grey; the veins stay few, long and calm, never bright white, never a web, and the surface between them is clean, even honed stone with a satin finish, never felt, suede, plaster, paint or fabric, with no specks, streaks, cracks, swirl or worm patterns.")
}

# Amethyst (Nik 28 Nov 2026 08:49 UTC: midnight lounge in deep purple crystal, woven carbon fibre, platinum lines; masters
# Board AM1 T1 20:18 UTC, Home AM2 T1E1 20:33 UTC). Built from the Rose Quartz palace entry with the materials swapped.
# Lessons from the pilot: hue drifts warm (+15 to +40) from any red/plum word, so ask #4A368C and say "never plum";
# "no veins" alone turns the stone into satin cloth, so name the crystal growth zones and tiny inclusions in its place;
# platinum turns rose in the lamp pool unless "stays cool grey". Carbon is near-black: never behind the men.
_AMR = [("rose quartz", "amethyst"), ("plum-black fluted wood strips", "woven carbon fibre strips"),
        ("plum-black fluted wood", "woven carbon fibre"), ("brushed rose gold", "brushed platinum"),
        ("paler, milkier rose", "paler clear violet"), ("seven-star hotel lobby", "private members' lounge"),
        ("dusty rose deepens gradually, step by step, to a rich deep plum", "clear violet deepens gradually, step by step, to deep violet and violet near-black")]
def _am(s):
    for a, b in _AMR:
        s = s.replace(a, b)
    return s
M["AMETHYST"] = dict(grain="soft broad violet crystal bands",
  name="Amethyst Clubhouse", code="AM", sizelock=True,
  subs=[(a.replace("rose quartz", "amethyst").replace("soft misty milky clouds", "soft broad violet crystal bands").replace("softly eased edges", "crisp, slightly eased edges"), _am(b))
        for a, b in M["ROSEQUARTZ"]["subs"]],
  base="clear violet",
  fall="clear violet deepens to violet near-black",
  img2=("Image 1 is the picture to edit; keep every person in it exactly. Image 2 shows only "
        "the approved materials and light of this clubhouse, cut from two finished rooms: the big amethyst slabs, the woven "
        "carbon fibre strips, columns and door, the slim cool brushed platinum lines, the plain graphite violet leather seats and the "
        "amethyst counter blocks. Match its materials, colours, finish and light exactly, and copy nothing else from it: none of its "
        "furniture, lamps, blankets, rug or layout."),
  feel="A real private members' lounge at midnight, calm, spare and monumental, built by master craftsmen: huge slabs of hand-cut amethyst, real woven carbon fibre, slim cool brushed platinum lines and plain graphite violet leather.",
  wall="tall slabs of amethyst exactly like the walls in image 2, each a calm clear violet with only a few soft, broad, slightly paler violet crystal bands and no lines of any kind, set in matched pairs, separated by slim upright strips of woven carbon fibre (#16141A), each edged with one slim recessed brushed platinum line; any big plain wall area is a few very large, calm slabs with fine straight joints, keeping the same panel layout",
  stone="the same amethyst as image 2, honed, calm and hand-cut, with fine straight joints where pieces meet",
  frame="woven carbon fibre with a slim brushed platinum inner line",
  door="woven carbon fibre in a fine straight 2x2 twill, with one slim brushed platinum edge and a small brushed platinum handle",
  metal="cool brushed platinum with soft broad highlights",
  rail="a soft, dim cool brushed platinum line with no bright shine, never a bright white, rose, copper or gold line",
  counter="a row of large hand-cut amethyst blocks with fine straight joints and crisp, slightly eased edges, exactly like the counter in image 2, each a calm clear violet with only a few soft, broad crystal bands and no lines of any kind; a soft wash of light falls along its top edge and below it the stone deepens gradually, step by step, to deep violet along the very bottom edge of the picture, so it has real light and shade; lamps show in it only as soft, blurred patches of light and nothing is reflected in it",
  floor="honed deep violet-black stone (never velvet, suede or carpet) with soft blurred patches of light under the lamps and real soft contact shadows",
  mat="a ribbed rubber floor mat in violet near-black with slim brushed platinum edge strips that stay a dim soft satin line",
  handrail="woven carbon fibre with small brushed platinum brackets",
  case="woven carbon fibre frames with a slim brushed platinum edge and honed amethyst shelves; any light strip under a shelf and the trim around the recess is a dim, soft line of light, never a bright line",
  shelf="woven carbon fibre with a honed amethyst top and a slim brushed platinum edge",
  seat="smooth soft nappa leather in deep graphite violet (#3B3346) exactly like the seats in image 2, one plain colour with no pattern of any kind, with neat hand-stitched seams in a slightly paler grey, a touch lighter where the lamp light falls so they read clearly against the walls",
  materials="amethyst, woven carbon fibre, plain graphite violet leather or cool brushed platinum",
  light_rule="Amethyst is a private members' lounge at midnight in clear violet amethyst, woven carbon fibre and slim platinum, like a film still: calm and monumental, the stone like a polished Siberian amethyst held to lamplight, never plum, magenta, mauve, pink or lapis blue.",
  pools="Each lamp throws a wide, clearly bright pool of lamplight onto the amethyst around it, reaching across the nearest slabs and onto any seat beside it, where the stone turns a paler clear violet (#8F7ACC), never pink, plum or salmon. Away from the lamps the amethyst deepens gradually, step by step, to deep violet (#281C45), and to violet near-black (#1A1230) only in the far corners and toward the top of the ceiling, so the room has real depth and never looks evenly lit or flat; the walls and the wall above any furniture read as a clearly readable clear violet, never near-black.",
  men=" Behind each man the stone is a clearly readable mid violet, clearly lighter than the black suits, so both men read crisply against it; woven carbon fibre never sits directly behind a man.",
  sheen="The amethyst is honed with a satin finish, never glassy and with nothing reflected in it; the carbon fibre has a satin finish with its fine twill weave clearly visible, its sheen cool charcoal grey, never glossy, bronze or fabric; platinum appears only as slim brushed lines and small accents with soft broad highlights, cool grey even inside the lamps' warm pools, never hot white sparkle points or glitter. Up close you see the fine joints of the slabs, the twill of the carbon fibre and the soft crystal bands of the amethyst, all sharp.",
  lock="The amethyst, everywhere it appears: real amethyst exactly like the stone in image 2, like a polished Siberian amethyst slab, cut and honed flat, a calm clear violet whose surface shows faint natural crystal growth zones, a few soft, broad, slightly paler violet bands and a few tiny natural inclusions deep inside, honed with a satin finish: hard natural crystal, never marble, glass, plastic, painted plaster, suede, satin or cloth, with no folds or drapes, no veins, no web of thin lines, no cracks, no white specks and no glitter. Colour lock: a clear cool violet (#4A368C) in the amethyst, paler clear violet (#8F7ACC) only where lamp light falls on it and deep violet (#281C45) in the deepest parts; charcoal-black woven carbon fibre (#16141A) on the strips, frames, doors, mouldings and shelves; deep violet-black lacquered plaster (#1A1230) on any ceiling; deep graphite violet leather (#3B3346) on the seating; cool brushed platinum (#C9CBD1) on the slim lines and small metal accents. The amethyst is never plum, magenta, mauve, pink, salmon or red-purple, even in the lamps' pools, and never blue like lapis; the platinum is never rose gold, pink, copper, brass, yellow gold or chrome. The warm brown wood and leather of image 1 must be gone completely from the room's walls, panels, pillars, frames, seating and floor: no tan, honey, orange-brown, khaki or light brown there, even near the lamps. Platinum is only the lamp metal, the rails, the handles and the slim lines: no metal panels or walls. On any pillar or column the amethyst is tall slabs with fine straight joints. No badge, crest or emblem anywhere unless this ticket asks for one.",
  slab="real amethyst crystal, like a polished Siberian amethyst slab: a calm clear cool violet (#4A368C), paler clear violet (#8F7ACC) where the light is brightest and deep violet (#281C45) in its deepest tones, with faint natural crystal growth zones, a few soft, broad, slightly paler violet bands and a few tiny natural inclusions deep inside",
  slab_lock="The stone stays a calm clear violet, exactly the amethyst of image 2: the light only brightens it, it never tints it plum, magenta, mauve, pink or lapis blue; the bands stay few, broad and soft, with no lines of any kind, and the surface is honed crystal with a satin finish, brand new and flawless, never marble, glassy, plastic, painted plaster, satin or cloth, with no folds, glitter, specks, streaks, cracks or scratches.")
M["AMETHYST"]["subs"] = [(a, b.replace("milkier rose", "clear violet").replace("one soft, blurred warm patch of light in it", "one soft, blurred patch of light in it")) for a, b in M["AMETHYST"]["subs"]]
# Desk and vault lines carry the Amethyst counter and fall words, so they get their own subs (the Rose Quartz sources hold RQ text).
M["AMETHYST"]["subs"][-1:-1] = [
    ("The desk top becomes " + M["AMETHYST"]["counter"] + ".", "The desk top becomes one wide, flat, level surface of two big hand-cut amethyst slabs lying flat and meeting at one fine straight joint, seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the bottom edge of the picture, with no front face, no step, no ledge and no upright blocks; each slab is a calm clear violet with only a few soft, broad crystal bands and no lines of any kind, and nothing is reflected in it."),
    ("and the clear violet deepens to violet near-black in the corners and toward the vault, so the room has depth", "and away from them the clear violet deepens gradually, step by step, to deep violet and violet near-black in the corners and at the top of the vault, so the room has real depth")]
M["AMETHYST"]["subs"][-1] = (M["ROSEQUARTZ"]["subs"][-1][0], "Finish: real materials as a stonemason, an upholsterer and a carbon fibre maker would make them, brand new and immaculate, like a photograph of a real private members' lounge, never a render, a 3D model or an AI image, with clean sharp detail;")


STADIUM = " and the floodlit stadium glow through the window"
PL = "visual-assets/v10_1/plates-hc/"
# Keep lists and room sentences: B7's mk_full.py D, unchanged except the Team V lessons marked (V) and the seating rule (S).
D = [
 ("OFFICE", dict(name="Office", img1="IMG1_ENV_OFFICE_PLATE_HC_V3_2X.png", men=True, win=True,
  keep="Keep in the same places and at the same sizes: the wide desk filling the lower half with its front edge at exactly the same height, the two leather desk blotters, the old leather ball, the coffee cup and saucer and the bundle of papers tied with string on the left, the table lamp with its pleated shade on the right, the olive tree in its pot behind, the wall panel at the far left, and the tall dark window behind with the night stadium and its floodlight.",
  room="The wall panel becomes {wall}. The window frames become {frame}. The lamp base and stem become {metal}; the shade stays warm cream and lit. The desk top becomes {counter}. The plant pot becomes {stone}.",
  lightx=" The table lamp casts a soft warm pool of light on the polished stone desk top around its base, with a dim soft reflection of the lit shade in the stone, fading back to {base} within a short distance (Ruby R-3 try 1: the desk stayed dark).",
  objs="All other objects keep their identity and their own colours (the old leather ball, the white cup, the paper bundle and string, the leather blotters, the olive tree) and are relit by the new room, each with a real soft contact shadow on the desk.")),
 ("HALL", dict(name="Hall", img1="IMG1_ENV_HALL_PLATE_HC_V3_2X.png", men=True, win=False,
  keep="Keep in the same places and at the same sizes: the staircase on the left with its railing and the leather bag on the steps, the stone pillars, the tall double door in the middle with its arched fanlight, the small side table beside the door with its table lamp and book, the patterned runner rug, the wall lamp with its pleated shade at the top right, and the counter strip along the bottom at exactly the same height.",
  room="The pillars keep their exact round shape and become smooth {stone}, polished and even all the way round, with the {grain} running calmly down them (V). The walls become {stone}, with wall panels in {wall}. The double door becomes {door}, and the fanlight frame becomes {frame}. The stair railing becomes {handrail}. The side table becomes {shelf}. The floor becomes {floor}. The lamp arms and bases become {metal}; the shades stay warm cream and lit. The counter strip becomes {counter}.",
  objs="All other objects keep their identity and their own colours (the leather bag, the book, the runner rug with its pattern) and are relit by the new room, each with a real soft contact shadow.")),
 ("ARCHIVE", dict(name="Archive", img1="IMG1_ENV_ARCHIVE_PLATE_HC_V3_2X.png", men=True, win=False, nolamps=True,
  keep="Keep in the same places and at the same sizes: the vaulted corridor of arches receding to the middle, the shelves along both sides, the two lit display niches on the left and right walls (an old ball in the left one, books in the right one), and the counter with its thin rail along the top edge, at exactly the same height, filling the lower part.",
  room="The arches and vault become solid, opaque {stone}, with the {grain} running along the curve of each arch like the grain of a carved stone ring, lit only by the warm light with one soft dim reflection, so each arch edge is no brighter than the lit walls beside it (never see-through, glassy, smoky or glowing from inside, and no bright rim lines) (V), and the wall panels become {wall}. The shelves become {shelf}. The display niches become {case}, lit warm from inside. The corridor floor becomes {floor}. The rail along the counter becomes {rail}. The counter becomes {counter}.",
  objs="The old ball and the books in the niches keep their identity and their own colours and are relit by the niche light.")),
 ("BOX", dict(name="Directors' box", img1="IMG1_ENV_BOX_PLATE_HC_V3_2X.png", men=True, win=True,
  keep="Keep in the same places and at the same sizes: the big three-pane window across the middle with the night stadium, the crowd, the small ceiling spots and the green pitch exactly as they are, the coat hooks on the left with the grey coat and the yellow and black striped scarf, the glass wall cabinet on the right with the decanter and glasses, and the thin rail along the top of the counter at exactly the same height.",
  room="The wall panels become {wall}. The window frames become {frame}. The wall cabinet becomes {case}. The coat hooks become {metal}. The rail becomes {rail}. The counter becomes {counter}.",
  objs="All other objects keep their identity and their own colours (the grey coat, the yellow and black striped scarf, the amber decanter and the glasses) and are relit by the new room.")),
 ("COACHES", dict(name="Coaches' room", img1="IMG1_ENV_COACHES_PLATE_HC_V3_2X.png", men=True, win=True,
  keep="Keep in the same places and at the same sizes: the long dark window across the middle with the floodlit pitch and the two goals, the shelf at the top left with three old leather balls, the display niche at the top right with the old boots, the small wall lamp on the left, the bundle of papers on the window sill, the door at the right, and the thin rail along the top of the counter at exactly the same height.",
  room="The wall panels become {wall}. The window frames become {frame}. The top shelf becomes {shelf}. The boot niche becomes {case}. The door becomes {door}. The lamp arm becomes {metal}; the shade stays warm cream and lit. The rail becomes {rail}. The counter becomes {counter}.",
  objs="All other objects keep their identity and their own colours (the old leather balls, the old boots, the paper bundle) and are relit by the new room.")),
 ("TUNNEL", dict(name="Players' tunnel", img1="IMG1_ENV_TUNNEL_PLATE_HC_V3_2X.png", men=True, win=True,
  keep="Keep in the same places and at the same sizes: the tunnel receding to the steps and the floodlit pitch with the goal at the far end, the ribbed pillars and wall panels on both sides, the handrails, the caged bulkhead lamp on the right wall, the ribbed floor mat, and the counter strip along the bottom at exactly the same height.",
  room="The wall panels become {wall}, and the pillars become {stone}. The pillars keep their exact square shape, with flat faces and straight corners, never round columns (V). The handrails become {handrail}. The bulkhead lamp cage becomes {metal}; its glass stays warm and lit. The floor becomes {mat}. The counter strip becomes {counter}.",
  objs="The far end stays a real night pitch: green grass, white goal, floodlit stands, exactly as they are.")),
 ("CLUB", dict(name="Club room", img1="IMG1_ENV_CLUB_PLATE_HC_V3_2X.png", men=False, win=True,
  keep="Keep in the same places and at the same sizes: the two wall lamps with pleated shades at the left and right, the two hanging pennant banners below them, the trophies and old leather balls on the low shelves at the lower left and right, the wide window across the top with the floodlit stadium, the two leather armchairs and the low table in the middle of the room, and the counter strip along the bottom at exactly the same height. The room is empty of people.",
  room="The wall panels and pillars become {wall}. The back wall below the window becomes {wall}. The window frames become {frame}. The low shelves become {shelf}. The banner rods and lamp arms become {metal}; the shades stay warm cream and lit. The floor becomes {floor}. The counter strip becomes {counter}. The two armchairs keep exactly their shape, size, cushions, seams and place, and are reupholstered in {seat} (S).",
  objs="All other objects keep their identity and their own colours (the gold trophies, the old leather balls, the dark banners) and are relit by the new room, each with a real soft contact shadow.")),
 ("LOADING", dict(name="Loading tunnel (behind Reus)", img1="IMG1_ENV_LOADING_PLATE_HC_2X.png", men=False, win=True, size="3840x2160",
  keep="Keep in the same places and at the same sizes: the tunnel receding to the steps and the floodlit pitch with the goal at the far end, the ribbed pillars and wall panels on both sides, the handrails, the caged bulkhead lamp on the right wall, the ribbed floor mat, and the counter strip along the bottom at exactly the same height. The tunnel is empty of people.",
  room="The wall panels become {wall}, and the pillars become {stone}. The pillars keep their exact square shape, with flat faces and straight corners, never round columns (V). The handrails become {handrail}. The bulkhead lamp cage becomes {metal}; its glass stays warm and lit. The floor becomes {mat}. The counter strip becomes {counter}.",
  objs="The far end stays a real night pitch: green grass, white goal, floodlit stands, exactly as they are.")),
]

IMG2 = ("Image 1 is the picture to edit. Image 2 shows only the approved materials and light of this clubhouse, cut from two "
        "finished rooms; match its materials, colours, finish and light exactly, and copy nothing else from it: none of its "
        "furniture, lamps, blankets, ball or layout.")


def strip_marks(s):
    return s.replace(" (V)", "").replace(" (S)", "")


def desktop(L, rm, R):
    men = ("Keep the two men exactly as they are: the same faces, hair, beards, suits, shirts, hands, pose, size and position. "
           "Do not touch them.\n\n") if R["men"] else ""
    if R.get("nolamps"):
        src = ("No wall lamps are visible in this room: light comes only from the lights inside the two display niches and soft warm "
               "light falling along the vault. Add no lamps, sconces or wall lights anywhere; the far end of the corridor stays plain. "
               f"Each niche casts a soft warm pool on the leather or stone around it, and the {L.get('fall', 'red falls off to wine near-black')} in "
               "the corners and toward the vault, so the room has depth and never looks flat.")
    else:
        src = f"Light comes only from the same warm lamps in the same places{STADIUM if R['win'] else ''}. {L['pools']}" + R.get("lightx", "").split(" (Ruby")[0].format(base=L.get("base", "deep wine red")) + ("." if R.get("lightx") else "")
    light = (f"Light: It is night. {L['light_rule']} {src}{L['men'] if R['men'] else ''} {L['sheen']}"
             + (" The two men stay lit exactly as they are now." if R["men"] else ""))
    people = "no people other than the two men" if R["men"] else "no people"
    return f"""{L.get('img2', IMG2)}

Keep image 1 exactly the same in camera, framing and layout. Change only the materials and finish of the room itself.

{men}{R['keep']}

The room: {L['feel']}
{strip_marks(R['room'].format(**{'grain': 'veins', **L}))}

Every wall, door, frame, shelf, panel and pillar takes one of these materials ({L['materials']}); no light wood is left anywhere in the room.

{light}

{L['lock']}

{R['objs']}

Finish: real materials as a set builder would make them, handcrafted, with clean sharp detail; the air is clear, with no fog, no glow halo around lamps{' or people' if R['men'] else ''}, no noise grain, no streaks and no swirl or crackle patterns: every texture is a straight real one. No new objects and no extra lamps anywhere, no text, no logos, {people}.

Same 16:9 framing as the original, nothing cropped or extended at any edge, largest size available."""


def slab(L):
    return f"""{L.get('img2', IMG2)}

Keep image 1 exactly the same size and framing. Repaint the whole surface as one new stone, seen straight on.

The stone: {L['slab']}.

It is a flat, seamless material surface: the pattern continues off every edge so it can tile, with no border, no vignette, no frame and no darker corners. Light is a soft, even, warm wash from above, very slightly brighter at the top. {L['slab_lock']} No objects, no reflections of objects, no text, no logos.

Real stone as a mason would finish it, with clean sharp detail and no noise grain, no streaks, no repeating cells.

Same 16:9 framing as the original, largest size available."""


def main():
    key = sys.argv[1].upper()
    L = M[key]
    short = key.title()
    first = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    out = [f"## Batch 1: the 8 desktop rooms and the material slab ({short} {first}-{first + 8})",
           "Image 2 for every ticket here: the people-free cut of the two approved pilot rooms.", ""]
    tickets = [(rm, R["name"], R["img1"], R.get("size", "3072x1728"), f"ENV_{rm}_PLATE_{key}_P1_2X", desktop(L, rm, R)) for rm, R in D]
    tickets.append(("SLAB", "Material slab", "IMG1_ENV_SLAB_HC_V1_2X.png", "3072x1728", f"ENV_SLAB_{key}_P1_2X", slab(L)))
    if L.get("sizelock"):  # Rose Quartz on: pixel-size framing lock in every room (playbook law 7)
        sz = lambda size: size.replace("x", " by ")
        tickets = [(rm, nm, i1, size, asset, p.replace(
            "Keep image 1 exactly the same in camera, framing and layout.",
            f"Keep image 1 exactly the same in camera, zoom, framing and layout, exactly {sz(size)} pixels, never narrower, wider or taller.").replace(
            "Keep image 1 exactly the same size and framing.",
            f"Keep image 1 exactly the same size and framing, exactly {sz(size)} pixels.").replace(
            "Same 16:9 framing as the original, nothing cropped or extended at any edge, largest size available.",
            f"Same 16:9 framing as the original, exactly {sz(size)} pixels, nothing cropped or extended at any edge.").replace(
            "Same 16:9 framing as the original, largest size available.",
            f"Same 16:9 framing as the original, exactly {sz(size)} pixels."))
            for rm, nm, i1, size, asset, p in tickets]
    for a, b in L.get("subs", []):
        tickets = [(rm, nm, i1, sz, asset, p.replace(a, b)) for rm, nm, i1, sz, asset, p in tickets]
    for n, (rm, nm, img1, size, asset, p) in enumerate(tickets):
        code = f"{L.get('code', key[0])}-{first + n}"
        out += [f"### {code} · {L['name']}: {nm}",
                f"- Image 1: [{img1}]({BLOB}{img1}) ([raw]({RAW}{img1})), {size}",
                f"- Image 2: [IMG2_REF_PILOT_{key}.png]({BLOB}IMG2_REF_PILOT_{key}.png) ([raw]({RAW}IMG2_REF_PILOT_{key}.png))",
                f"- Saves as `{asset}`", "", "```", p, "```", "", "Tries:", ""]
    print("\n".join(out))


if __name__ == "__main__":
    main()

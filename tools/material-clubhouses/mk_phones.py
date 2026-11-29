#!/usr/bin/env python3
"""P3 (Duet): batch 2 tickets for a material clubhouse: the 10 phone bands.

  python3 tools/material-clubhouses/mk_phones.py <key> [first] > section.md

Built from B7's mk_full.py phone() and Team V's Matte phone tickets (RUN_SHEET_MATTE HO-151..160): the 9:16 framing
lock with the counter edge at its measured height, square tunnel pillars, the Archive has no lamps, the Box window
lock, the Coaches wall row, and a materials-only strip as Image 2 for Club and Loading (HO-140, HO-160). Words are the
clubhouse's approved batch 1 wording, with Ruby's lessons (stone veins never gold or wavy, warm pools and reflections
on the counter). Image 2 is the room's own swatch from swatch.py.
"""
import sys
sys.path.insert(0, __import__("os").path.dirname(__file__))
from mk_desktop import M

BR = __import__("os").environ.get("P3_REF", "claude-duet/p3-ruby")  # pin links to a commit (Ruby lesson 3)
BLOB = f"https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/blob/{BR}/project-documents/hc-art/material-clubhouses/src/"
RAW = f"https://raw.githubusercontent.com/nikahanghojjati-oss/fifa17-career-showdown2/{BR}/project-documents/hc-art/material-clubhouses/src/"

X = {  # Ruby words that grew past batch 1's dictionary (R-6 to R-11 lessons)
 "RUBY": dict(
  light_rule="Ruby is deep oxblood leather and red Rosso Levanto marble at night: rich like dark red wine held to candlelight, deep and muted like aged oxblood leather and old dark wine, never bright crimson, never pink, never cherry, never orange.",
  stone="polished Rosso Levanto marble: deep wine-red stone with soft cloudy patches of darker and lighter red, crossed by only one or two faint thin veins of pale cream stone; the veins are stone, not gold, never wavy stripes, never zigzag cracks",
  counter="one solid slab of polished Rosso Levanto marble in the same deep wine red, with soft cloudy patches of darker and lighter red and a few long, calm veins of pale cream stone, holding a soft dim reflection of the lamps",
  sample="oxblood leather panels, red-black rosewood frames, Rosso Levanto marble",
  veins=("The marble veins are a few long, smooth, softly curving pale lines that flow gently across the stone like brush strokes, never jagged, broken or cracked like ice.",
         "The marble veins are a few long, smooth, softly curving lines of pale cream stone, never gold, never wavy stripes, never jagged, broken or cracked like ice."),
  slabname="polished Rosso Levanto marble", floorstone="dark polished red stone", on="on the red stone", trim="gold",
  fall="the red falls off to wine near-black in the corners and toward the ceiling", hall="with the veins running calmly down them",
  depth="Everything else keeps a deep, muted, aged red. Where the light is brightest the red turns lighter and creamier, never more vivid and never orange. Every red in the room is a touch muted and aged, a deep worn oxblood, never a vivid or saturated red."),
 # Emerald (26 Nov): batch 1 words plus its lessons: pillar bands straight up and down with a soft satin sheen (E-8), no glow on
 # the vault (E-5), and greys in the dark greens (E-11: a colour edit cannot add red to a pure dark green).
 "EMERALD": dict(
  light_rule="Emerald is deep bottle-green leather and polished malachite at night: rich like a dark green glass bottle held to candlelight, muted and aged, never mint, never lime, never teal.",
  stone="polished malachite: deep green stone with a few broad, calm bands of lighter and darker green running straight up and down the full height of each pillar, parallel to its corners, never diagonal, slanted or spiral, with a soft, broad, dim satin sheen, never a small hot white spot; solid hard stone, never fabric, satin cloth or curtains",
  # E-11 and E-12 (26 Nov): without growth lines the stone came back as soft smoke; curtain-like pillars on E-12's second picture
  # E-14 (26 Nov): try 1 failed sat at 0.93 (vivid counter), fix 1 turned the desk top olive-black; both fixed by these words in edits
  counter="one plain, calm solid slab of crisp, real cut and polished malachite in the same deep, muted green with a few broad calm bands, and inside each band a few fine crisp growth lines that follow its curve, sharp in focus like a close photograph of a polished stone table top, never blurred, smoky or misty, holding a soft dim cream-gold reflection of the lamps, never yellow or olive; the stone is a touch greyed, its darks near #0B2E22 and its lighter bands a soft muted jade (#4F8A66), never a vivid or saturated green, and any flat stone top, like a desk top or shelf top, is the same muted green malachite, never black, brown or olive",
  sample="bottle-green leather panels, near-black walnut frames, polished malachite",
  veins=("", ""),
  slabname="polished malachite", floorstone="dark polished green stone", on="on the green stone", trim="satin brass",
  fall="the green falls off to green near-black only in the far corners and toward the ceiling", hall="with the bands running straight up and down them",
  depth="Everything else keeps a deep, muted, aged green, and the walls behind the men read as a clearly readable rich bottle green, never near-black. Where the light is brightest the green turns a lighter, clearer jade, never yellow, olive or khaki. Every green in the room is a touch muted and aged, a slightly greyed deep bottle green like an old glass bottle, never a vivid, neon or saturated green."),
 # Lapis (26 Nov): batch 1 words as approved (L-1 to L-11). No veins: the stone is drifts and tiny flakes. The counter is the
 # book-matched slab wording that held through L-3 to L-10; the slab lesson (L-11): any grain or texture wording paints felt.
 "LAPIS": dict(
  light_rule=M["LAPIS"]["light_rule"],
  stone=M["LAPIS"]["stone"].replace("exactly like the stone in image 2", "exactly like the stone in image 2, with its drifts running straight up and down each pillar"),
  # L-13 (26 Nov): T1 counter went dark navy at the bottom ("deepens to deep lapis blue"); F1 lit it but lost the warm wash;
  # F2 brought the wash back and the gold rail's hot end down, but the second edit redrew the panels as plain damask.
  counter=M["LAPIS"]["counter"].replace("exactly like the counter in image 2", "exactly like the stone in image 2").replace(
      "a soft warm wash of light falls along its top edge and the stone deepens gradually to deep lapis blue toward the bottom",
      "a soft warm wash of cream-gold lamplight falls along its top just below the rail, strongest under the nearest lamp and fading gently away from it, "
      "and the stone deepens gently toward the bottom but stays a rich, clearly readable lapis blue (#165CC4 to #1450AE) all the way down, never navy or near-black; "
      "the gold rail along its top is a soft, dim satin line with no bright shine or white highlight"),
  sample="hand-tooled Persian lapis-blue leather panels with flowered carpet borders, blue-black ebony frames, honed lapis lazuli, satin gold",
  veins=("", ""),
  slabname="honed lapis lazuli", floorstone="honed deep lapis lazuli stone", on="on the blue stone", trim="satin gold",
  fall="the blue falls off to ultramarine near-black only in the far corners and toward the ceiling", hall="with the drifts running straight up and down them",
  depth="Everything else keeps a vivid, saturated ultramarine, and the walls behind the men read as a clearly readable vivid ultramarine, never near-black. Where the light is brightest the blue turns a brighter, clearer ultramarine, never grey, green or purple. Every blue in the room is rich and jewel-like, never navy-grey, purple or teal, and the hand-tooled Persian vines and palmettes and the flowered borders on the leather stay rich and clearly readable."),

 # Rose Quartz modern palace (28 Nov): batch 1 words as locked (RQ-1 to RQ-11). Lessons: thin pale lines came back on almost every
 # first try (the stone edit cleared them), counters came out flat (the light edit fixed them), one-lamp rooms came out evenly lit.
 "ROSEQUARTZ": dict(
  light_rule=M["ROSEQUARTZ"]["light_rule"],
  stone="tall rose quartz slabs with fine straight joints, an even dusty rose with only a few soft misty milky clouds and no lines of any kind, edged with slim plum-black fluted wood strips",
  counter=M["ROSEQUARTZ"]["counter"].replace("exactly like the counter in image 2", "exactly like the stone in image 2"),
  sample="tall rose quartz slabs in matched pairs, plum-black fluted wood strips, slim brushed rose gold lines",
  veins=("", ""),
  slabname="honed rose quartz", floorstone="honed deep plum stone", on="", trim="brushed rose gold",
  fall="away from the light the dusty rose deepens gradually, step by step, to deep plum (#4A2246) and plum near-black (#2A1230) only in the far corners and toward the top",
  hall="clad in tall rose quartz slabs with fine straight joints",
  depth="Everything else keeps a calm dusty rose with a soft mauve lean, and the walls behind the men read as a clearly readable mid dusty rose, never near-black. Where the light is brightest the stone turns a paler, milkier rose (#E0B5D0), never peach, salmon or orange. The rose quartz everywhere is an even dusty rose with only a few soft, broad, misty milky clouds and no lines, streaks or veins of any kind."),

 # Amethyst midnight lounge (28 Nov): batch 1 words as locked (AM-1 to AM-11). Same honed-stone, no-leather-walls rewrites as Rose Quartz;
 # lessons: a plum-tinted reference turned the stone mauve (Hall), so every line names clear cool violet; lamp pools drift warm.
 "AMETHYST": dict(
  light_rule=M["AMETHYST"]["light_rule"],
  stone="tall amethyst slabs with fine straight joints, a calm clear violet with only a few soft, broad, slightly paler violet crystal bands and no lines of any kind, edged with slim woven carbon fibre strips",
  counter=M["AMETHYST"]["counter"].replace("exactly like the counter in image 2", "exactly like the stone in image 2"),
  sample="tall amethyst slabs in matched pairs, woven carbon fibre strips, slim cool brushed platinum lines",
  veins=("", ""),
  slabname="honed amethyst", floorstone="honed deep violet-black stone", on="", trim="brushed platinum",
  fall="away from the light the clear violet deepens gradually, step by step, to deep violet (#281C45) and violet near-black (#1A1230) only in the far corners and toward the top",
  hall="clad in tall amethyst slabs with fine straight joints",
  depth="Everything else keeps a calm clear cool violet (#4A368C), and the walls behind the men read as a clearly readable mid violet, never near-black. Where the light is brightest the stone turns a paler clear violet (#8F7ACC), never pink, plum, mauve or salmon. The amethyst everywhere is a calm clear violet with only a few soft, broad, slightly paler crystal bands and no lines, streaks or veins of any kind.",
  sname="amethyst", paler="where the stone turns a paler clear violet",
  finish="Finish: real materials as a stonemason and a carbon fibre maker would make them, brand new and immaculate, like a photograph of a real private members' lounge, never a render or an AI image,",
  desk=("Desk top: one wide, flat, level surface of two big hand-cut amethyst slabs lying flat and meeting at one fine straight joint, "
        "seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the "
        "bottom edge of the picture, with no front face, no step, no ledge and no upright blocks; each slab a calm clear violet with only a few "
        "soft, broad, slightly paler crystal bands and no lines of any kind; the lamp throws a soft warm wash of light onto the desk near it and the stone "
        "deepens gradually, step by step, away from it toward the bottom edge, never near-black; lamps show in it only as soft, blurred warm "
        "patches of light and nothing is reflected in it."),
  slabline="Everything below the counter edge is one plain, calm slab of the same honed amethyst as the counter."),

 # Turquoise (28 Nov): batch 1 words as locked (TQ-1 to TQ-11). Lessons: the tunnel's edge wood panel stayed brown wood (named in
 # the tunnel and loading tickets now), and the black stone's spotted veins come from the approved Board counter, so they pass.
 "TURQUOISE": dict(
  light_rule=M["TURQUOISE"]["light_rule"],
  stone=M["TURQUOISE"]["stone"] + ", a few long fiery veins running calmly down them, edged with one slim brushed platinum line",
  counter=M["TURQUOISE"]["counter"],
  sample="tall Persian turquoise slabs with long fine pale veins, black volcanic stone strips with fiery veins, slim brushed platinum lines",
  veins=("", ""),
  slabname="honed black volcanic stone", floorstone="honed black volcanic stone", on="", trim="brushed platinum",
  fall="away from the light the turquoise deepens gradually, step by step, to a deeper turquoise (#226778), and to deep teal (#0E323E) only in the far corners and toward the top",
  hall="of the black volcanic stone, honed, with a few long fiery veins running calmly down them",
  depth="Everything else keeps a calm, even turquoise, and the walls behind the men read as a clearly readable mid turquoise, never near-black. Where the light is brightest the turquoise turns a paler, clearer turquoise (#86CFE0), the same blue-green only lighter, never grey, sage, olive, khaki or cream. The Persian turquoise everywhere is an even, calm turquoise with only a few long, smooth, continuous fine pale veins, never a web."),
}
# palace looks: honed stone, no leather, nothing reflected (the Rose Quartz words, with each look's own stone)
PAL = {"ROSEQUARTZ": dict(mat="rose quartz", paler="where the stone turns a paler, milkier rose", place="lobby",
                          band="a plain rose quartz band", wall="the panelled rose quartz wall"),
       "AMETHYST": dict(mat="amethyst", paler="where the stone turns a paler clear violet", place="lounge",
                        band="a plain amethyst band", wall="the panelled amethyst wall"),
       "TURQUOISE": dict(mat="turquoise", paler="where the turquoise turns a paler, clearer turquoise", place="lounge",
                         band="a plain turquoise band", wall="the panelled turquoise wall")}

FLOOR = {"HOME"}  # rooms whose image 1 shows a floor strip under the counter
# room: (image 1, keep sentence, counter edge % of the height or None, window?, men?, swatch, extra light)
R = {
 "HOME": ("IMG1_ENV_HOME_PHONE_HC_V3.png", "the window with the night stadium and pitch, the wall lamp on the pillar, the counter edge", 50, True, True, "HOME", ""),
 "BOARD": ("IMG1_ENV_BOARD_PHONE_HC_V3.png", "the wall lamp on the left, the wall panels and door, the counter edge", 52, False, True, "BOARD", ""),
 "OFFICE": ("IMG1_ENV_OFFICE_PHONE_HC_V3.png", "the dark window with the floodlight, the lamp at the right edge, the desk with the two blotters, the desk's front edge", 40, True, True, "OFFICE", ""),
 "HALL": ("IMG1_ENV_HALL_PHONE_HC_V3.png", "the stone pillars with their exact shape, the double door with its fanlight, the side table and lamp, the wall lamp at the right, the counter edge", 67, False, True, "HALL", ""),
 "ARCHIVE": ("IMG1_ENV_ARCHIVE_PHONE_HC_V3.png", "the vaulted corridor of arches, the two lit display niches, the counter edge", 50, False, True, "ARCHIVE", "nolamps"),
 "BOX": ("IMG1_ENV_BOX_PHONE_HC_V3.png", "the window with the night stadium and pitch, the counter rail", 58, True, True, "BOX", "box"),
 "COACHES": ("IMG1_ENV_COACHES_PHONE_HC_V3.png", "the shelf at the top left with the two old leather balls on it (keep both balls and the shelf), the small wall lamp on the wall pillar left of the men, the row along the wall exactly as in image 1, from left to right: a narrow window at the far left, the wall pillar with the lamp, the wide window behind the men, a plain door on the right, and a narrow window at the far right, each with its own frame and wall pillars between them; do not merge them into one window and do not move the door. The training pitch with its small goals and lights stays inside the windows. The counter rail", 39, True, True, "COACHES", ""),
 "TUNNEL": ("IMG1_ENV_TUNNEL_PHONE_HC_V3.png", "the tunnel receding to the pitch, the square pillars and handrails, the counter edge", 50, False, True, "TUNNEL", "tunnel"),
 "CLUB": ("IMG1_ENV_CLUB_PHONE_HC_V4.png", "the two wall lamps with their pleated shades and the small pennants between them, the wide window below them with the floodlit stadium, the panelled wall below it, and the trophies and old leather balls along the bottom", None, True, False, "CLUB_MAT", "club"),
 "LOADING": ("IMG1_ENV_LOADING_PHONE_HC.png", None, None, True, False, "LOADING_MAT", "loading"),
}
SEATS = ()
NAMES = dict(HOME="Home lounge", BOARD="Board Room", OFFICE="Office", HALL="Hall", ARCHIVE="Archive", BOX="Directors' box",
             COACHES="Coaches' room", TUNNEL="Players' tunnel", CLUB="Club room", LOADING="Loading tunnel")


def prompt(key, rm):
    L, Y = M[key], X[key]
    img1, keep, edge, win, men, sw, extra = R[rm]
    mat = sw.endswith("_MAT")
    if mat:
        head = (f"Image 1 is the picture to edit. Image 2 is only a small sample of the finished materials and light of this clubhouse ({Y['sample']}); "
                "match its materials, colours and light, and copy nothing else from it: not its camera angle, not its layout, not its objects, not its framing. "
                f"The picture keeps the {'head-on tunnel view' if rm == 'LOADING' else 'layout'} of image 1.")
    else:
        head = ("Image 1 is the picture to edit. Image 2 shows only the finished materials and light of this same room in this clubhouse; "
                "match its materials, colours and light exactly, and copy nothing else from it.")
    frame = ("Keep image 1 exactly the same in camera, framing and layout: do not zoom in, zoom out, crop or move the camera, and keep the same tall 9:16 shape. "
             "The output is exactly the same size and shape as image 1 (1179 by 2096 pixels), never narrower, wider or taller, and nothing in it moves or changes size.")
    if edge:
        frame += f" The counter edge stays exactly where it is, {edge}% of the way down the picture, with no extra panel rows above or below it."
    if extra == "box":
        frame += (" Positions stay where they are in image 1: a plain dark wall band fills the top 18% of the picture above the window; the window runs from 18% to about 52% of the height "
                  "and from 9% to 91% of the width; the stone below the rail fills the whole lower 42%; the two men's heads sit at about 30% of the height, at the same size. "
                  "The window must not grow upward to the top of the picture. This is the directors' box from image 1, not any other room: the big dark window with the night stadium "
                  "fills the wall behind the two men, with its one thin upright bar down the middle and the small floodlights above the stands. Add no arches, vaults, corridors, niches or shelves. "
                  "The stadium, crowd and seats inside the window stay exactly as they are, not redrawn.")
    if extra == "tunnel":
        # R-19 try 1 (26 Nov): Astra painted the Coaches room (shelf, balls, lamp, door, windows onto a training pitch) behind the tunnel men
        frame += (" Positions stay where they are in image 1: a plain dark wall band fills the top 14% of the picture; below it, from 14% to 50% of the height, the players' tunnel "
                  "runs straight away from the camera between square pillars and handrails on both sides, to a small bright opening onto the floodlit pitch in the middle, "
                  "at about 22% to 34% of the height and 38% to 56% of the width, with the steps up to it. This is the players' tunnel from image 1, not any other room: "
                  "add no windows, doors, shelves, balls, lamps or wall panels across the back, and the pitch is seen only through the far end of the tunnel.")
    if extra == "club":
        # R-20 (26 Nov): measured on image 1; "across the top" invited a window from the top edge
        frame += (" Positions stay where they are in image 1: the two wall lamps and the small pennants sit in a plain leather band across the top 17% of the picture; "
                  "the wide window runs from 17% to 43% of the height, never up to the top edge; the panelled leather wall fills the rest down to the trophies and balls "
                  "along the bottom edge. This room has no counter, no floor and no furniture in view: add none.")
    frame += " Change only the materials and finish of the room itself."
    menl = "Keep the two men exactly as they are: the same faces, hair, beards, suits, shirts, hands, pose, size and position. Do not touch them.\n\n" if men else ""
    if rm == "LOADING":
        keepl = ("The camera looks straight down the middle of the long tunnel, exactly as in image 1: the vanishing point stays in the centre, the open end of the tunnel "
                 "with the lit green pitch and the white goal stays in the middle at the same small size (about 33% to 57% of the height). Keep in the same places and at the same sizes: "
                 "the ceiling beams, the square pillars on both sides, the low handrails on both sides, the ribbed floor mat down the middle, the three steps up to the pitch. "
                 "Image 1 has no wall lamps, so add none: no bulkhead, cage or sconce lamps anywhere. The tunnel is empty of people.")
    else:
        keepl = f"Keep in the same places and at the same sizes: {keep}" + (", with the counter edge at exactly the same height" if edge and "counter" in keep and rm != "COACHES" else "")
        keepl += " stays at exactly the same height." if rm == "COACHES" else "."
        if edge:
            keepl += f" Everything below the counter edge is one plain, calm slab of the same {Y['slabname']} as the counter."
        if edge and rm not in ("COACHES", "OFFICE"):  # the Office desk top is meant to show
            # R-13 try 1 (25 Nov): Astra added a deep reflective counter top with the men mirrored in it, and changed the picture's shape.
            keepl += " The counter edge is a thin rail seen straight on, exactly as in image 1: no counter top surface shows above or below it, nothing is mirrored in it, and the front of the counter starts right under the rail."
        if win:
            # R-12 try 1 (25 Nov): Astra filled the top half of two window panes with leather.
            keepl += " Every window pane stays clear glass from its bottom frame all the way up to its top frame, showing the night outside exactly as in image 1, with no leather or panel inside any window frame."
        if rm in FLOOR:
            # R-12 fix 2 (25 Nov): an edit let the counter slab swallow the floor strip at the bottom.
            keepl += f" Below the counter slab, the thin strip of floor along the very bottom edge stays exactly where it is in image 1, in {Y['floorstone']}."
        if not men:
            keepl += " The room is empty of people."
    room = (f"The room: {L['feel']}\n"
            f"Walls and panels: {L['wall']}. Pillars: {Y['stone']}. Frames: {L['frame']}."
            + ("" if rm in ("ARCHIVE", "LOADING", "BOX", "TUNNEL") else f" Lamp metal: {L['metal']}; shades stay warm cream and lit.")
            + ("" if rm in ("CLUB", "LOADING") else f" Counter: {Y['counter']}."))
    if rm in ("TUNNEL", "LOADING"):
        room += f" Handrails: {L['handrail']}. Floor: {L['mat']}. The pillars keep their exact square shape, with flat faces and straight corners, never round columns."
    if rm == "HALL":
        room += f" The pillars keep their exact shape and stay smooth and polished, {Y['hall']}."
    if rm == "CLUB" and key == "LAPIS":  # L-9 (26 Nov): the panels behind the wall lamps kept wood grain stained blue
        room += (" The wall panels behind and between the two wall lamps are the same hand-tooled lapis-blue leather as every other panel, "
                 "with the same Persian pattern and flowered border, never wood, wood grain or blue-stained wood.")
    if rm in SEATS:  # Nik's seating rule; none of the 10 Wooden phone bands shows an armchair or sofa
        room += f" Any armchair or sofa keeps its exact shape, size, cushions and place and is reupholstered in {L['seat']}."
    room += f"\n\nEvery wall, door, frame, shelf, panel and pillar takes one of these materials ({L['materials']}); no light wood is left anywhere in the room."
    if extra == "nolamps":
        src = ("No wall lamps are visible in this room: light comes only from the lights inside the two display niches and soft warm light falling along the vault. Add no lamps, sconces or wall lights anywhere. "
               "Each niche throws a soft warm pool onto the leather and stone around it, with a soft warm reflection on the polished front of the counter")
    elif extra == "box":
        # R-17 (26 Nov): image 1 has no lamps in the box; naming lamps invites Astra to add them
        src = ("Image 1 has no lamps in this room, so add none: light comes only from the floodlit stadium glow through the window and the same soft warm light from above as image 1. "
               "The glow through the window lights a soft warm edge on the leather around the window frame, with soft warm reflections on the polished front of the counter")
    elif extra == "tunnel":
        # R-19 (26 Nov): the phone crop shows no lamps and no window; light is the pitch at the tunnel end
        src = ("Image 1 shows no lamps in this view, so add none: light comes only from the same soft overhead glow as image 1 and the floodlit pitch at the end of the tunnel. "
               "The pitch light throws a soft warm glow onto the pillars, handrails and walls near the tunnel end, with soft warm reflections on the polished front of the counter; "
               "where the pitch light meets the top step it is a gentle warm glow that fades smoothly, with no hot bright line and no white highlight")
    elif rm == "LOADING":
        src = ("Light comes only from the same soft overhead glow as image 1 and the floodlit pitch at the end of the tunnel. The pitch light throws a soft warm glow onto the stone, "
               f"the leather and the floor near the tunnel end; where it meets the steps and the {Y['trim']} edge strips it fades smoothly, with no hot bright line and no white highlight")
    elif rm == "CLUB":
        src = ("Light comes only from the two warm wall lamps in the same places and the floodlit stadium glow through the window. "
               "Each lamp throws a soft warm pool onto the leather around it, and the trophies along the bottom catch a soft warm glint")
    else:
        src = (f"Light comes only from the same warm lamps in the same places{' and the floodlit stadium glow through the window' if win else ''}. "
               "Each lamp throws a soft warm pool onto the leather and stone around it, with soft warm reflections on the polished front of the counter")
        if extra == "tunnel":
            src += "; where the pitch light meets the top step it is a gentle warm glow that fades smoothly, with no hot bright line and no white highlight"
    # Ruby lessons, 26 Nov (Nik: land closer to 9 on the first try). Flat light was the most common miss (R-5, R-8 to R-10, R-13,
    # R-14, R-16): only "brighter brightest spots, the rest unchanged" fixed it; darker shadows failed (R-14 fix 1). Too-vivid reds were
    # the other (R-5, R-7, R-10, R-12 to R-16): only "a touch more muted and aged" fixed it. Both go in every first try.
    if rm == "LOADING":
        bright = "the pitch glow at the end of the tunnel lights a wide warm pool on the stone and the floor near it"
    elif extra == "nolamps":
        bright = ("the two display niches glow clearly bright and throw a wide warm pool onto the leather around them, soft warm light falls along the vault arches, which stay solid stone with no glow from inside, "
                  "and the two warm reflections on the polished counter just below the rail are large and clearly bright, a soft cream-gold candlelight sheen " + Y["on"])
    elif extra == "tunnel":
        bright = ("the walls and pillars near the bright end of the tunnel catch a clear warm glow, and the warm reflections on the polished counter just below the rail "
                  "are large and clearly bright, a soft cream-gold sheen " + Y["on"])
    elif extra == "box":
        bright = (f"the floodlight glow lights a clear warm edge on the leather around the window frame and along the {Y['trim']} rail, and the warm reflections on the polished counter just below the rail "
                  "are large and clearly bright, a soft cream-gold sheen " + Y["on"])
    elif rm == "CLUB":
        bright = "each lamp throws a wide, clearly bright warm pool onto the leather wall around it, a soft cream-gold candlelight sheen"
    else:
        bright = ("each lamp throws a wide, clearly bright warm pool onto the leather around it, and the warm reflections on the polished counter are large and clearly bright, "
                  "a soft cream-gold candlelight sheen " + Y["on"])
    depth = f" The brightest spots are clearly bright: {bright}. {Y['depth']}"
    light = (f"Light: It is night. {Y['light_rule']} {src}, and {Y['fall']}, so the room has depth and never looks flat.{depth}"
             f"{L['men'] if men else ''} {L['sheen']}" + (" The two men stay lit exactly as they are now." if men else ""))
    lock = L["lock"].replace(*Y["veins"])
    # 26 Nov: "a small soft pool" fought the first-try bright-spots line; the lock now only bans the brown tint
    lock = lock.replace("Lamp light warms only a small soft pool right around each lamp, and everywhere else stays deep red.",
                        "Where the light is warm it makes the red lighter, never brown or orange, and everywhere else stays deep red.")
    if rm == "LOADING":
        lock = lock.replace("Lamp light warms only a small soft pool right around each lamp, and everywhere else stays deep red.",
                            "The pitch light only brightens the surfaces near the tunnel end, it never tints them brown or orange, and everywhere else stays deep red.")
    if rm == "LOADING":
        objs = "The far end stays a real night pitch: green grass, white goal, floodlit stands, exactly as they are."
    elif rm == "CLUB":
        objs = "The trophies, the old leather balls and the dark banners keep their identity and their own colours and are relit by the new room. The stadium in the window stays exactly as it is."
    else:
        objs = "Objects keep their identity and their own colours and are relit by the new room."
    people = "no people other than the two men" if men else "no people"
    fin = (f"Finish: real materials as a set builder would make them, handcrafted, with clean sharp detail; the air is clear, with no fog, no glow halo, no noise grain, "
           f"no streaks and no swirl or crackle patterns: every texture is a straight real one. No new objects and no extra lamps anywhere, no text, no logos, {people}.")
    if key == "EMERALD":  # E-14: one lighter-band jade in the whole prompt, the muted one the counter line names
        lock = lock.replace("a soft mid jade (#5E9E74)", "a soft muted jade (#4F8A66)")
    if key == "LAPIS":  # the lapis is honed, never polished or mirror-like (L-3 to L-11)
        for o, n in (("warm reflections on the polished front of the counter", "warm glows on the honed front of the counter"),
                     ("warm reflections on the polished counter", "warm glows on the honed counter"),
                     ("warm reflection on the polished front of the counter", "warm glow on the honed front of the counter")):
            light = light.replace(o, n)
        room = room.replace("stay smooth and polished", "stay smooth and honed")
    if key in PAL:  # palace: honed stone, no leather, nothing reflected (RQ-1 to RQ-11, AM-1 to AM-11, TQ-1 to TQ-11)
        W = PAL[key]
        for o, n in (("soft warm reflections on the polished front of the counter", "soft, blurred warm patches of light on the honed front of the counter"),
                     ("warm reflections on the polished front of the counter", "soft, blurred warm patches of light on the honed front of the counter"),
                     ("onto the leather around them", f"onto the {W['mat']} around them"),
                     ("warm reflections on the polished counter just below the rail", "soft warm wash of light along the top of the counter just below the rail"),
                     ("the warm reflections on the polished counter", "the warm wash along the top of the counter"),
                     ("warm reflections on the polished counter", "warm wash along the top of the counter"),
                     ("warm reflection on the polished front of the counter", "warm patch of light on the honed front of the counter"),
                     ("onto the leather and stone around it", f"onto the {W['mat']} around it"),
                     ("onto the leather around it", f"onto the {W['mat']} around it"),
                     ("onto the leather wall around it", f"onto the {W['mat']} wall around it"),
                     ("on the leather around the window frame", f"on the {W['mat']} around the window frame"),
                     ("the stone, the leather and the floor", "the stone and the floor"),
                     ("a soft cream-gold candlelight sheen", W["paler"]),
                     ("a soft cream-gold sheen", W["paler"]),
                     ("are large and clearly bright", "is clearly bright")):
            light = light.replace(o, n)
        room = room.replace("stay smooth and polished", "stay honed and even")
        room = room.replace("Pillars: ", "Pillars and any wall pillar: ")
    if not men:  # E-20 (26 Nov): an empty room's light line must not name "the men"
        light = light.replace("the walls behind the men read", "the walls read")
    out = "\n\n".join([head, frame, menl.strip(), keepl, room, light, lock, objs, fin,
                        "Same tall 9:16 framing as image 1, nothing cropped or extended at any edge, largest size available."]).replace("\n\n\n\n", "\n\n")
    if key in PAL:  # "glow" paints glowing stone (playbook word map); the room has no leather
        W = PAL[key]
        for o, n in (("no leather or panel inside any window frame", "no stone or panel inside any window frame"),
                     ("a plain leather band", W["band"]), (W["paler"] + " .", W["paler"] + "."), ("milkier rose .", "milkier rose."), ("paler clear violet .", "paler clear violet."),
                     ("the floodlight glow lights", "the floodlight lights"), ("The glow through the window lights", "The floodlight through the window lights"), ("the panelled leather wall", W["wall"]),
                     ("the two soft warm wash of light", "the soft warm wash of light"),
                     ("stadium glow", "stadium light"), ("overhead glow", "overhead light"), ("the pitch glow", "the pitch light"),
                     ("a clear warm glow", "a clear warm wash of light"), ("a soft warm glow onto", "a soft warm wash of light onto"),
                     ("a gentle warm glow", "a gentle warm wash of light"), ("niches glow clearly bright", "niches are lit clearly bright"),
                     ("Finish: real materials as a set builder would make them, handcrafted,", Y.get("finish", "Finish: real materials as a stonemason and a cabinet maker would make them, brand new and immaculate, like a photograph of a real seven-star hotel " + W["place"] + ", never a render or an AI image,"))):
            out = out.replace(o, n)
        if key == "AMETHYST":  # A-14 T1 (28 Nov): Astra turned the Office's old brown leather ball dark grey
            out = out.replace("Objects keep their identity and their own colours and are relit by the new room.",
                              "Objects keep their identity and their own colours and are relit by the new room: any old leather ball stays warm brown leather, never grey, black or violet.")
            out = out.replace("the old leather balls and the dark banners keep their identity and their own colours",
                              "the old leather balls (warm brown leather, never grey, black or violet) and the dark banners keep their identity and their own colours")
        if key in ("ROSEQUARTZ", "AMETHYST") and rm == "OFFICE":  # Office palace T1 (desktop, 28 Nov): "a row of blocks like the counter" stood the flat desk top up as blocks
            m0 = out.index("Counter: a row of large"); m1 = out.index("nothing is reflected in it.", m0) + len("nothing is reflected in it.")
            out = out[:m0] + Y.get("desk", ("Desk top: one wide, flat, level surface of two big hand-cut rose quartz slabs lying flat and meeting at one fine straight joint, "
                              "seen from above exactly as the dark stone desk top in image 1: its flat top runs from behind the blotters all the way down to the "
                              "bottom edge of the picture, with no front face, no step, no ledge and no upright blocks; each slab an even dusty rose with only a few "
                              "soft misty milky clouds and no lines of any kind; the lamp throws a soft warm wash of light onto the desk near it and the stone "
                              "deepens gradually, step by step, away from it toward the bottom edge, never near-black; lamps show in it only as soft, blurred warm "
                              "patches of light and nothing is reflected in it.")) + out[m1:]
            for o, n in (("The counter edge stays exactly where it is, 40% of the way down the picture, with no extra panel rows above or below it.",
                          "The desk's far edge stays exactly where it is, 40% of the way down the picture, and the flat desk top fills everything below it."),
                         (Y.get("slabline", "Everything below the counter edge is one plain, calm slab of the same honed rose quartz as the counter."),
                          "Everything below the desk's far edge is the flat top of the desk, seen from above exactly as in image 1, with the two blotters on it."),
                         ("soft, blurred warm patches of light on the honed front of the counter", "a soft, blurred warm patch of light on the honed desk top near it"),
                         ("the warm wash along the top of the counter is clearly bright", "the warm wash on the desk top near the lamp is clearly bright")):
                assert o in out, o
                out = out.replace(o, n)
    if key == "TURQUOISE" and rm == "OFFICE":  # same desk top words as the locked desktop Office (TQ-3)
        m0 = out.index("Counter: a row of large"); m1 = out.index("nothing is reflected in it.", m0) + len("nothing is reflected in it.")
        out = out[:m0] + ("Desk top: one wide, flat, level surface of two big hand-cut slabs of the black volcanic stone lying flat and meeting at one fine "
                          "straight joint, a few long fiery veins running through them, seen from above exactly as the dark stone desk top in image 1: its "
                          "flat top runs from behind the blotters all the way down to the bottom edge of the picture, with no front face, no step, no ledge "
                          "and no upright blocks; the lamp throws a soft warm wash of light onto the desk near it, where the fiery veins catch the light, and "
                          "the stone deepens gradually, step by step, away from it toward the bottom edge; lamps show in it only as soft, blurred warm "
                          "patches of light and nothing is reflected in it.") + out[m1:]
        for o, n in (("The counter edge stays exactly where it is, 40% of the way down the picture, with no extra panel rows above or below it.",
                      "The desk's far edge stays exactly where it is, 40% of the way down the picture, and the flat desk top fills everything below it."),
                     ("Everything below the counter edge is one plain, calm slab of the same honed black volcanic stone as the counter.",
                      "Everything below the desk's far edge is the flat top of the desk, seen from above exactly as in image 1, with the two blotters on it."),
                     ("soft, blurred warm patches of light on the honed front of the counter", "a soft, blurred warm patch of light on the honed desk top near it"),
                     ("the warm wash along the top of the counter is clearly bright", "the warm wash on the desk top near the lamp is clearly bright")):
            assert o in out, o
            out = out.replace(o, n)
    if key == "TURQUOISE":  # the counter and desk top are black volcanic stone, so their wash lights the veins, not turquoise
        out = out.replace("is clearly bright, where the turquoise turns a paler, clearer turquoise", "is clearly bright, where the fiery veins catch the light")
    if key == "TURQUOISE" and rm in ("TUNNEL", "LOADING"):  # TQ-8 (28 Nov): the wood panel at the picture edge stayed brown wood
        o = "no light wood is left anywhere in the room."
        assert o in out
        out = out.replace(o, o + " Every tall brown wooden panel between the pillars, on both sides and right up to the left and right edges of the picture, becomes Persian turquoise; no wood panel or wood pillar is left anywhere.")
    return out


def main():
    key = sys.argv[1].upper(); L = M[key]
    first = int(sys.argv[2]) if len(sys.argv) > 2 else 12
    out = [f"## Batch 2: the 10 phone bands ({key.title()} {first}-{first + 9})",
           "Image 2 for each ticket: that room's own people-free swatch, cut from its accepted desktop painting (swatch.py). Club and Loading take a small materials-only strip instead (Team V lessons HO-140 and HO-160). Start each in a NEW chat.",
           "Seating rule (Nik, 25 Nov 2026 07:36 UTC): armchairs and sofas take the clubhouse's own material and colour. None of the 10 Wooden phone bands shows one, so no phone ticket names them (naming them invites Astra to add one).", ""]
    for n, rm in enumerate(R):
        img1, *_rest = R[rm]; sw = R[rm][5]
        code = f"{key[0]}-{first + n}"
        out += [f"### {code} · {L['name']}: {NAMES[rm]}, phone",
                f"- Image 1: [{img1}]({BLOB}{img1}) ([raw]({RAW}{img1})), 1179x2096",
                f"- Image 2{' (materials-only strip)' if sw.endswith('_MAT') else ''}: [IMG2_REF_{sw}_{key}_SWATCH.png]({BLOB}IMG2_REF_{sw}_{key}_SWATCH.png) ([raw]({RAW}IMG2_REF_{sw}_{key}_SWATCH.png))",
                f"- Saves as `ENV_{rm}_PHONE_{key}_P1`", "", "```", prompt(key, rm), "```", "", "Tries:", ""]
    print("\n".join(out))


if __name__ == "__main__":
    main()

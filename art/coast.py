# Where a building meets the water: the foot of the quay and its foam, the end of the slipway, and the wharf of a river town.
# See docs/plan/38-the-coast-is-real.md, and "The foot in the water" in README.md.
#
# port_1..5 in water.py is dry stone down to the ground, so it may stand on sand as well. All that is wet is a layer of this file, and
# the game lays it only along those tiles of the wall that have water before them: portwet and portcorner, and on them portfoam.
# A piece of wall has its anchor in the middle of its tile on the edge of the plot. The water is at -y, as everywhere in water.py.
from math import cos, pi, sin, tau
from mathutils import Vector

import detail_fittings as detail
import kit
import people
from kit import S
from people import put
from roof_steps import family_of
from sizes import FIGURE
from water import FRESH, Q, WAY, arc, bale, boarded, crates, detail_line, detail_strip, dress, jars, planks, spot, under, verge

S.update({
    'quayWet': ('#5c5a4b', '#474639', 7, 'calm'), 'quayDark': ('#3a3a33', '#2b2c29', 7, ''), 'quayMouth': ('#332c24', '#26211b', 5, ''), 'tideA': ('#55663a', '#43522f', 11, ''), 'tideB': ('#78864a', '#62703c', 11, ''),
    'postWet': ('#3d3229', '#2d251f', 11, ''), 'postDry': ('#7b6a52', '#665641', 11, ''), 'shellP': ('#cfc8b4', '#aba592', 12, ''), 'bankE': ('#a3875d', '#8d724c', 7, ''), 'bankT': ('#b39a70', '#9f865e', 7, ''),
})
STEP = .735                 # one level of the land, 36 pixels
LOW = -.2                  # the foot of a wall and of a pile
DECK = .15                  # the boards of the stage of the wharf


# ---------- the foot of the quay ----------
# All of it goes down to LOW, ten pixels below the water of the map. The ground has no height there, and a wall of eight pixels would
# float on the sea like a tray. So the foot of a wall lies a little lower in the picture than a ship beside it, and nobody sees that.
def low_sea(m, r=1.4, z=LOW): m.add([(-r, -r, z - .002), (r, -r, z - .002), (r, r, z - .002), (-r, r, z - .002)], [(0, 1, 2, 3)], 'hold')
def weed(m, x, y, z, w, k=1): # it hangs from a joint, and the next wave lifts it
    for i in range(3): a = x + w * (i - 1) * .5; m.rod((a, y - .006, z), (a + .012 * (-1) ** i, y - .024, z - (.07, .1, .055)[i] * k), .019 * k, .009, ('tideA', 'tideB', 'tideA')[i], 5)
def post(m, x, y, high, r=.042, rope=True, low=-.02): # a pile that keeps hulls off the stone: black and green below, grey and split above
    wet = low + .11; m.cyl(x, y, low, wet, r * 1.06, None, 'postWet', 9); m.cyl(x, y, wet - .02, wet + .012, r * 1.1, None, 'tideA', 9); m.cyl(x, y, wet + .012, high, r, r * .94, 'postDry', 9); m.cyl(x, y, high, high + .006, r * .8, None, 'cut', 9)
    if rope: m.cyl(x, y, high - .07, high - .035, r * 1.18, None, 'rope', 9)
def rubble(m, places, z=0): # what was thrown in so that the sea does not dig under the wall
    for k, (x, y, r) in enumerate(places): m.ball(x, y, z + r * .15, r, ('quayWet', 'quayDark', 'wtQuayW')[k % 3], .66, 7); k % 2 and m.ball(x - r * .2, y - .1 * r, z + r * .5, r * .55, 'tideA', .5, 6)
def courses(m, x0, x1, y, z0, z1, paint): # two rows of blocks with open joints
    h = (z1 - z0) / 2
    for j in range(2):
        n = max(1, round((x1 - x0) / .24))
        for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; m.box(a + .004, y - .004 * ((i + j) % 2), z0 + h * j, b - .004, y + .05, z0 + h * (j + 1) - .007, paint[(i + 2 * j) % len(paint)])
def pillar(m, x, w=.16): # a pier of the arcade, with a foot that breaks the wave
    m.box(x - w / 2, -.05, LOW - .02, x + w / 2, .02, LOW + .15, 'quayWet'); m.box(x - w / 2, -.05, LOW + .15, x + w / 2, .02, .124, 'wtQuayW'); m.box(x - w / 2 - .003, -.053, LOW + .145, x + w / 2 + .003, -.04, LOW + .152, 'quayDark')
    m.box(x - w / 2 - .03, -.115, LOW - .02, x + w / 2 + .03, 0, LOW + .045, 'quayDark'); m.box(x - w / 2 - .026, -.11, LOW + .045, x + w / 2 + .026, -.01, LOW + .052, 'tideA'); m.box(x - w / 2 - .003, -.056, LOW + .08, x + w / 2 + .003, -.03, LOW + .115, 'tideA' if x else 'tideB')
def mouth(m, a, b): # between two piers the sea goes on, in the dark under the paving
    n = 8; M, r, spring, top = (a + b) / 2, (b - a) / 2, -.02, .088
    m.add([(M + r * cos(pi * k / n), -.006, spring + (top - spring) * sin(pi * k / n)) for k in range(n + 1)] + [(a, -.006, LOW), (b, -.006, LOW)], [(*range(n + 1), n + 1, n + 2)], 'quayMouth')
    for k in range(n): t, u = pi * k / n, pi * (k + .84) / n; P = lambda t, q: (M + (r + q) * cos(t), -.014, spring + (top - spring + q) * sin(t)); m.add([P(t, 0), P(t, .034), P(u, .034), P(u, 0)], [(0, 1, 2, 3)], ('wtQuayS', 'wtQuayW')[k % 2])
    m.add([(a, -.0085, LOW), (b, -.0085, LOW), (b, -.0085, LOW + .07), (a, -.0085, LOW + .05)], [(0, 1, 2, 3)], 'waterDeep'); m.box(a, -.01, LOW, a + .035, -.005, spring + .05, 'quayDark'); m.box(a + .07, -.0105, LOW + .012, M + r * .25, -.007, LOW + .022, 'waterCalm'); m.box(M, -.0105, LOW + .045, b - .03, -.007, LOW + .053, 'waterCalm')
def portwet(m, f, v):
    """One tile of wall in the water. v: 0 the arcade, 1 a ladder, 2 a pierced stone for the ropes of a ship, 3 stairs to a boat."""
    low_sea(m); m.r.seed(21 + v); z = LOW
    if v == 3:
        courses(m, -.5, .5, -.012, z + .15, .122, ('wtQuayW', 'wtQuayS', 'wtQuayW')); courses(m, -.5, .5, -.014, z - .02, z + .15, ('quayWet', 'quayDark')); m.box(-.5, -.02, z + .075, .5, 0, z + .105, 'tideA'); n = 8
        for i in range(n):
            x0, x1, h = -.46 + .112 * i, -.46 + .112 * (i + 1), .142 - .042 * i; m.box(x0, -.24, z - .02, x1, 0, h, 'wtQuayW' if h > -.02 else 'quayWet'); m.box(x0 + .004, -.236, h, x1 - .003, -.006, h + .005, 'travA' if i < 3 else 'wtQuayS' if i < 5 else ('tideB', 'quayWet', 'tideA')[i % 3])
        m.box(-.46, -.243, z + .075, .2, -.236, z + .105, 'tideA'); weed(m, .1, -.24, z + .11, .1); post(m, .42, -.27, .26, low=z); m.rod((-.38, -.02, .2), (-.38, -.05, .2), .03, .026, 'iron', 9); m.basket(-.39, -.13, .147, .85, 'fishL')
        rubble(m, ((-.3, -.34, .08), (-.12, -.33, .05), (.27, -.36, .06)), z); spot(m, .0, -.3, .42, z=z + .001, sq=.22); return
    for x in (-.5, 0, .5): pillar(m, x)
    for a, b in ((-.42, -.08), (.08, .42)): mouth(m, a, b)
    spot(m, 0, -.12, .5, z=z + .001, sq=.3); weed(m, .05, -.052, z + .16, .06)
    if v == 0: rubble(m, ((-.27, -.2, .085), (-.14, -.24, .055), (.36, -.22, .07)), z); post(m, .0, -.14, .25, low=z)
    if v == 1:
        for x in (-.08, .08): m.rod((x, -.03, .27), (x, -.15, z - .02), .017, None, 'postDry', 6)
        for k in range(7): t = k / 7 + .08; m.rod((-.09, -.03 - .12 * t, .27 - .49 * t), (.09, -.03 - .12 * t, .27 - .49 * t), .0135, None, 'postDry' if k < 4 else 'postWet' if k < 5 else 'tideA', 5)
        rubble(m, ((.3, -.22, .085), (-.34, -.21, .06)), z); detail_line(m, [(.31, -.03, .18), (.33, -.06, .08), (.29, -.07, -.03), (.34, -.12, z + .01)], .0105, 'rope', 5) # an end that nobody pulled up
    if v == 2: # the mooring stones of every Roman port: one block that reaches out of the wall, with a hole in it
        for x in (-.07, .07): m.box(x - .035, -.16, .03, x + .035, .02, .12, 'wtQuayS')
        m.box(-.105, -.16, .11, .105, .02, .145, 'travB'); m.box(-.105, -.157, .012, .105, .02, .035, 'wtQuayW'); m.box(-.036, -.158, .035, .036, -.08, .11, 'quayMouth')
        detail_line(m, [(0, -.1, .15), (.02, -.17, .1), (.01, -.165, .0), (-.02, -.17, -.09), (.03, -.2, z + .01)], .0145, 'rope', 6)
        for x in (-.3, .3): m.rod((x, -.065, .1), (x, -.08, -.06), .034, .042, 'ropeD', 8); m.rod((x, -.03, .19), (x, -.065, .1), .0095, None, 'rope', 4) # fenders of old rope
        rubble(m, ((-.4, -.24, .075), (.18, -.25, .05)), z)
def portcorner(m, f, v): # where two walls meet in the water, at -y and at +x: the largest stones of all, for here the waves come from both sides
    low_sea(m); m.r.seed(31); z = LOW
    for j, (h0, h1, mat) in enumerate(((z - .02, z + .1, 'quayDark'), (z + .105, .0, 'quayWet'), (.005, .135, 'wtQuayS'))): g = .03 * (2 - j); m.box(-.12 - .05 * (j % 2), -.055 - g, h0, .055 + g, .12 + .05 * (j % 2), h1, mat)
    m.box(-.18, -.118, z + .07, .118, .18, z + .104, 'tideA'); m.box(-.172, -.09, z + .104, .09, .172, z + .112, 'tideB')
    rubble(m, ((.2, -.21, .12), (.04, -.27, .07), (.27, -.04, .08), (.17, .24, .065), (-.2, -.22, .06), (.33, -.18, .05)), z); weed(m, -.06, -.1, z + .15, .08); spot(m, .1, -.1, .3, z=z + .001)
def surf(m, a, b, y, f, seed, white=True, z=.003): # a broken line of foam. Each part comes and goes at its own time
    n = max(3, round((b - a) / .12))
    for k in range(n):
        beat = (k * 3 + seed + f) % 4; x = a + (b - a) * (k + .5) / n; long = (.062, .04, .018, .05)[beat]; off = (.0, .018, .034, .01)[beat] + .012 * ((k * 5 + seed) % 3)
        detail_strip(m, [(x - long, y - off), (x + long * .4, y - off - .006), (x + long, y - off + .004)], (.032, .02, .014, .024)[beat], 'waterWhite' if white and beat in (0, 3) else 'waterCalm', z)
def portfoam(m, f, v):
    """The water at one tile of wall. v: 0 at the foot of portwet, 1 against the boards of the works."""
    if v: low_sea(m, z=0); surf(m, -.5, .5, -.1, f, 1); surf(m, -.45, .5, -.19, f + 2, 3, False); return
    low_sea(m); z = LOW + .003
    for x in (-.5, .0, .5): surf(m, max(-.5, x - .15), min(.5, x + .15), -.13, f, round(x * 4) + 2, z=z)
    surf(m, -.48, .5, -.3, f + 2, 1, False, z)
    for x in (-.28, .36): arc(m, x, -.22, .11 + .012 * f, pi + .5, tau - .6, .018, 'waterWhite' if (f + (x > 0)) % 2 else 'waterCalm', z)


# ---------- the end of the slipway ----------
FOOT = (WAY, -3.) # the middle of the picture, seen from the middle of the yard
POSTS = ((-.52, .34), (.52, .34), (-.52, -.3), (.52, -.3))
def guide_posts(m, x=0, y=0):
    for k, (a, b) in enumerate(POSTS): post(m, x + a, y + b, .36 - .05 * (k > 1), .04)
def slipfoot(m, f, v): # two ways and a bed for the keel. They go on under the water, and one sees them there as dark lines
    m.r.seed(41); m.add([(-1.4, -1.4, -.002), (1.4, -1.4, -.002), (1.4, .48, -.002), (-1.4, .48, -.002)], [(0, 1, 2, 3)], 'hold')
    down = lambda y: .062 - .078 * (1.04 - y) # the height of the ways
    for k, y in enumerate((.93, .74, .56, .38)): m.rod((-.5 + .05 * (k % 2), y, down(y) - .03), (.47 - .06 * (k % 2), y + .02, down(y) - .03), .042, .036, ('wtOldC', 'bark', 'postWet', 'postWet')[k], 8)
    for a, b, mats in ((1.04, .72, ('wtOldA', 'wtPitchL', 'wtOldB')), (.72, .46, ('wtOldC', 'wtPitchL', 'wtOldA')), (.46, .2, ('postWet', 'tideA', 'postWet'))):
        for (x0, x1), mat in zip(((-.13, -.045), (-.04, .04), (.045, .13)), mats): V = [(x, y, down(y) + e) for e in (-.03, 0) for x, y in ((x0, b), (x1, b), (x1, a), (x0, a))]; m.add(V, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], mat)
        for s in (-1, 1): m.rod((s * .33, a, down(a)), (s * .33, b, down(b)), .038, None, mats[0], 8)
    for x, ends in ((-.33, ((.22, -.12), (-.2, -.34))), (-.08, ((.2, .0),)), (.08, ((.2, -.22), (-.3, -.42))), (.33, ((.22, .02), (-.06, -.26)))): # fainter with every step into the deep
        for a, b in ends: detail_strip(m, [(x, a), (x, b)], .045, 'waterDeep', .001)
    for k, (x, y, r) in enumerate(((-.66, .8, .085), (-.72, .6, .06), (.68, .7, .09), (.76, .52, .06), (-.6, .44, .07), (.62, .4, .055))): m.ball(x, y, r * .15, r, ('stone2', 'wtQuayW', 'quayWet')[k % 3], .62, 7); k > 2 and m.ball(x, y - .02, r * .45, r * .6, 'tideA', .5, 6)
    for x, y in ((-.33, .42), (.33, .4), (.09, .34), (-.12, .3)): [m.rod((x, y, .03), (x + .04 * cos(a), y - .05, .004), .014, .007, ('tideA', 'tideB')[k % 2], 5) for k, a in enumerate((.3, 1.7, 3))]
    guide_posts(m); detail_line(m, [(.52, .34, .31), (.52, .02, .2), (.52, -.3, .27)], .0085, 'rope', 5); m.rod((-.43, .7, .02), (-.5, 1.0, .05), .014, None, 'woodL', 5); m.cyl(-.75, .93, .0, .1, .055, .06, 'wtOldB', 9); m.cyl(-.75, .93, .095, .1, .045, None, 'fat', 9) # the pail of tallow for the ways
def slipfoam(m, f, v):
    m.add([(-1.4, -1.4, -.002), (1.4, -1.4, -.002), (1.4, 1.4, -.002), (-1.4, 1.4, -.002)], [(0, 1, 2, 3)], 'hold')
    for a, b, y, k in ((-.72, -.38, .36, 1), (-.28, -.14, .25, 2), (-.12, .13, .19, 3), (.15, .29, .25, 4), (.38, .74, .33, 5)): surf(m, a, b, y, f, k)
    surf(m, -.45, .5, .03, f + 2, 2, False)
    for k, (x, y) in enumerate(POSTS): r = .065 + .012 * ((f + k) % 4); arc(m, x, y, r, pi * .9, tau, .015, 'waterWhite' if (f + k) % 2 else 'waterCalm', .003); k > 1 and arc(m, x, y, r + .06, pi * 1.1, tau - .6, .012, 'waterCalm', .003)


# ---------- the wharf of a river town ----------
def yard(m, points, paint, z): m.prism([(x + m.r.uniform(-.05, .05), y + m.r.uniform(-.05, .05)) for x, y in points], 0, z, paint)
def bank(m): # trodden earth where they walk. The rest stays as the land is, with its own grass
    m.r.seed(51); yard(m, ((-1.5, -1.95), (-.6, -1.98), (.7, -1.98), (1.55, -1.94), (1.8, -1.2), (1.72, -.2), (1.86, .7), (1.5, 1.6), (.6, 1.94), (-.3, 1.96), (-1.3, 1.72), (-1.86, .9), (-1.7, -.2), (-1.86, -1.1)), 'bankE', .01)
    yard(m, ((-.55, -1.96), (.5, -1.96), (.62, -.9), (1.0, .0), (.72, .9), (.66, 1.9), (.1, 1.92), (.2, .7), (-.9, .36), (-1.1, -.2), (-.35, -.6)), 'bankT', .014)
    verge(m, ((-1.84, -1.5, .15), (1.86, -1.62, .13), (-1.9, .1, .13), (1.9, .2, .15), (-1.5, 1.82, .14), (1.66, 1.78, .15), (-1.05, -1.9, .1), (1.2, -1.92, .1)))
def timber(m, x0, x1, y, rows, r=.06): # what the hills send down the river
    for k in range(3): m.box(x0 + (x1 - x0) * (.15 + .35 * k) - .03, y - .06, .01, x0 + (x1 - x0) * (.15 + .35 * k) + .03, y + rows[0] * r * 2, .05, 'wtOldC')
    for j, n in enumerate(rows):
        for i in range(n): Y, Z, e = y + (i + j * .5) * r * 2, .05 + r + j * r * 1.74, .04 * ((i * 3 + j) % 3 - 1); m.rod((x0 + e, Y, Z), (x1 + e, Y, Z), r, r * .93, 'bark' if (i + j) % 3 else 'wtOldC', 9); m.rod((x0 + e - .003, Y, Z), (x0 + e, Y, Z), r * .86, None, 'cut', 9); m.rod((x1 + e, Y, Z), (x1 + e + .003, Y, Z), r * .8, None, 'cut', 9)
def low_shed(m): # one low roof of boards on round posts, open to the river
    R = (-1.72, .5, .34, 1.52); z = .74; m.box(R[0], R[3] - .04, 0, R[2], R[3], z, 'wtOldC'); boarded(m, R, 'b', .0, z, ('wtOldA', 'wtOldC', 'wtOldB', 'postDry'), .11); m.box(R[0], R[1] + .45, 0, R[0] + .04, R[3], z, 'wtOldC'); boarded(m, (R[0], R[1] + .45, R[2], R[3]), 'l', .0, z, ('wtOldC', 'wtOldA'), .1)
    for x in (R[0] + .04, -1.03, -.34, R[2] - .04): m.rod((x, R[1] + .03, 0), (x, R[1] + .03, z), .036, .03, 'wtOldC', 7); m.box(x - .05, R[1] - .02, 0, x + .05, R[1] + .08, .04, 'stone2'); [m.rod((x, R[1] + .03, z - .2), (x + e, R[1] + .03, z), .017, None, 'wtOldA', 5) for e in (-.13, .13) if R[0] < x + e < R[2]]
    m.rod((R[2] - .04, 1.1, 0), (R[2] - .04, 1.1, z), .032, None, 'wtOldC', 7); m.box(R[0], R[1], z - .03, R[2], R[1] + .07, z + .03, 'wtOldA'); under(m, family_of('wharf')); m.gable(*R, z + .02, .34, 'x', 'wtOldC', .12)
    jars(m, -1.5, .95, .012, 5, 3, 1.35); [m.sack(-.72 + .17 * (k % 4), 1.02 + .17 * (k // 4), .012, 1.35) for k in range(8)]; [m.sack(-.64 + .17 * k, 1.1, .17, 1.3) for k in range(3)]; [bale(m, .1, .86 + .19 * k, .012, 1.15, ('cream2', 'wtDye', 'sack')[k]) for k in range(3)]
def board_store(m): # a small high store on stones, because the river comes up in autumn
    R = (.84, .62, 1.72, 1.66); a, z = .16, .98; [m.box(x - .08, y - .08, 0, x + .08, y + .08, a, 'stone2') for x in (R[0] + .1, R[2] - .1) for y in (R[1] + .1, 1.14, R[3] - .1)]; m.box(R[0] - .03, R[1] - .03, a - .04, R[2] + .03, R[3] + .03, a + .01, 'wtOldC'); m.box(*R[:2], a, *R[2:], z, 'wtOldC'); boarded(m, R, 'frbl', a, z, ('wtOldB', 'wtOldA', 'postDry', 'wtOldA'), .098)
    m.on(R, 'f', .24, .64, a, a + .6, .014, .024, 'dark'); m.on(R, 'f', .24, .43, a, a + .6, .022, .038, 'wtOldB'); [m.on(R, 'f', .24, .43, a + e, a + e + .035, .038, .046, 'iron') for e in (.1, .42)]; m.on(R, 'f', .2, .68, a + .6, a + .64, .012, .05, 'wtOldC'); m.box(1.31, .66, a + .01, 1.45, .74, a + .2, 'sack')
    planks(m, 1.08, .12, 1.5, .6, .1, ('wtOldB', 'wtOldA'), .07, .03, 'y'); [m.box(1.08, y, 0, 1.5, y + .05, h, 'wtOldC') for y, h in ((.2, .07), (.5, .07))]
    under(m, family_of('wharf store')); m.gable(*R, z, .44, 'y', 'wtOldC', .11); m.on(R, 'f', .32, .56, z + .04, z + .24, .0, .016, 'dark'); x = (R[0] + R[2]) / 2; m.box(x - .025, R[1] - .36, z + .27, x + .025, R[1], z + .32, 'wtOldC'); m.rod((x, R[1] - .31, z + .27), (x, R[1] - .31, .62), .009, None, 'rope', 5); m.rod((x, R[1] - .31, .62), (x, R[1] - .31, .56), .016, None, 'iron', 6)
def willow(m, x, y): # an old one on the bank: a hollow trunk that leans, and a pale soft crown in three parts
    m.rod((x, y, 0), (x + .05, y - .03, .5), .085, .06, 'bark', 9); m.rod((x - .05, y + .05, 0), (x, y, .1), .06, .05, 'bark', 7)
    for a, b, z, r, n in ((.16, -.06, .74, .2, 150), (-.1, .05, .84, .2, 150), (.05, -.02, 1.04, .17, 110), (.06, -.17, .62, .12, 60)): m.rod((x + .05, y - .03, .48), (x + a, y + b, z), .03, .015, 'bark', 6); m.leaves(x + a, y + b, z, r, ('oliveA', 'leafC', 'oliveL'), .85, n, .03)
def bare_cart(m): # the cart waits without its donkey, and its shafts lie on the ground
    put(m, lambda q, p=0: people.cart(q, 0, 'empty'), 1.36, -.46, .0, -2.2, FIGURE)
def old_boat(m, x, y): # upside down on two trestles: black below, with one new plank
    for e in (-.26, .26): m.rod((x - .2, y + e, 0), (x - .14, y + e, .16), .02, None, 'wtOldC', 6); m.rod((x + .2, y + e, 0), (x + .14, y + e, .16), .02, None, 'wtOldC', 6); m.rod((x - .2, y + e, .16), (x + .2, y + e, .16), .024, None, 'wtOldC', 6)
    n, k = 12, 7; half = lambda t: .2 * sin(pi * (.06 + .88 * t)) ** .6
    P = lambda i, j: (x + half(i / n) * cos(pi * j / k), y - .48 + .96 * i / n, .18 + (.06 * (2 * i / n - 1) ** 2 * -1) + .17 * sin(pi * j / k) ** .8 * sin(pi * (.1 + .8 * i / n)) ** .4)
    for i in range(n):
        for j in range(k): m.add([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [(0, 1, 2, 3)], 'wtFreshB' if j == 2 and 3 < i < 8 else 'wtPitchL' if (i // 3 + j) % 3 else 'wtPitch')
    detail_line(m, [(x, P(i, 0)[1], P(i, 3)[2] + .022) for i in range(n + 1)], .014, 'wtOldC', 5)
def wharf(m, f, v):
    """The port of a town that has only a river. f: 1 the works, 2 shed and timber, 3 with the store. All on the bank, which keeps its grass."""
    dress(m); bank(m)
    if f == 1:
        timber(m, -1.5, -.1, .5, (5, 4, 2)); planks(m, .35, -1.3, 1.5, -.72, .07, FRESH[:3], .085, .035); [m.box(x, -1.34, .0, x + .05, -.68, .036, 'wtOldC') for x in (.5, 1.3)]
        for x, y in ((-1.7, 1.5), (.34, 1.5), (.34, .52), (-1.7, .52)): m.rod((x, y, 0), (x, y, .3), .016, None, 'white', 5)
        for (a, b), (c, d) in zip(((-1.7, 1.5), (.34, 1.5), (.34, .52)), ((.34, 1.5), (.34, .52), (-1.7, .52))): m.rod((a, b, .26), (c, d, .26), .006, None, 'rope', 4)
        for k in range(4): m.rod((-1.5 + .03 * k, -1.5 + .1 * k, .05), (-.55 + .03 * k, -1.46 + .1 * k, .05), .048, .04, ('bark', 'wtOldC')[k % 2], 8); m.rod((-.55 + .03 * k, -1.46 + .1 * k, .05), (-.4 + .03 * k, -1.455 + .1 * k, .05), .04, .005, 'cut', 7) # piles with a point
        m.rod((.62, .2, 0), (.62, .2, .3), .075, .08, 'bark', 10); m.rod((.62, .2, .3), (.62, .2, .305), .07, None, 'cut', 10); m.rod((.5, .1, .33), (.78, .28, .33), .012, None, 'woodL', 5); m.box(.47, .06, .3, .55, .14, .36, 'iron'); detail.pail(m, 1.05, .5, .012); m.turn(1.35, 1.0, .01, [(.24, 0), (.13, .1), (.01, .16)], 'gravel', 11); willow(m, 1.62, 1.66) if f > 1 else None
        return
    planks(m, -.42, -1.98, .42, -.9, .045, ('wtOldB', 'wtOldA', 'postDry'), .08, .03); low_shed(m); timber(m, -1.72, -.62, -1.02, (5, 4, 3) if f == 3 else (5, 3))
    for k in range(3): m.box(-1.66, -.3 + .01 * k, .012 + .05 * k, -.9, .06, .055 + .05 * k, FRESH[k]); m.box(-1.5, -.32, .03 + .05 * k, -1.46, .08, .057 + .05 * k, 'wtOldC')
    for x in (-1.3, 1.5): m.cyl(x, -1.86, -.02, .26, .055, .05, 'postDry', 9); m.cyl(x, -1.86, .13, .17, .062, None, 'rope', 9)
    bare_cart(m)
    # the scale hangs from three poles: nothing goes on the river before it was weighed
    X, Y = .62, .05; [m.rod((X + .24 * cos(a), Y + .24 * sin(a), 0), (X, Y, .74), .015, None, 'woodL', 6) for a in (.5, 2.6, 4.7)]; m.rod((X - .16, Y, .55), (X + .24, Y, .58), .0105, None, 'bronze', 6); m.rod((X, Y, .73), (X, Y, .57), .006, None, 'rope', 4); m.rod((X - .15, Y, .55), (X - .15, Y, .36), .006, None, 'rope', 4); m.turn(X - .15, Y, .3, [(.03, 0), (.085, .03), (.075, .04)], 'bronzeL', 10); m.ball(X + .17, Y, .53, .024, 'iron', 1.2, 7)
    if f == 3: board_store(m); old_boat(m, 1.22, -1.47); crates(m, .5, .62, .012); crates(m, .5, .62, .142, .16); [m.jar(-.1 + .12 * k, .3 + .05 * (k % 2), .012, 1.35, ('clay', 'samian')[k % 2]) for k in range(3)]; detail.pail(m, .92, -1.3, .012, 'wtPitch')
    else: [m.box(.95 + .24 * i, .9 + .18 * j, .012, 1.17 + .24 * i, 1.06 + .18 * j, .13, 'stone2') for i in range(2) for j in range(3)]; m.logs(.95, .55, 1.6, 4, 2, .035, 'bark', .012)
    willow(m, -1.78, 1.78) if f == 2 else willow(m, .62, 1.78)



SWING = (-.66, -1.5)        # the forked trunk of the crane, on the bank to the left of the way to the stage
def behind_swing(m): # what stands before the crane and cuts it, without the ground, so that its shade falls on the earth
    dress(m); m.r.seed(51); low_shed(m); timber(m, -1.72, -.62, -1.02, (5, 4, 3)); bare_cart(m); board_store(m); old_boat(m, 1.22, -1.47)
    m.add([(-4, -6, .002), (4, -6, .002), (4, -1.98, .002), (-4, -1.98, .002)], [(0, 1, 2, 3)], 'hold') # the river lies lower than the bank, so no shade is drawn there
def swing_crane(m, f, v):
    """A layer of wharf_3: a long pole that rocks in the fork of a trunk. Stones in an old net weigh as much as a sack, so two hands lift it from the barge."""
    behind_swing(m); m.cover('shade'); m.r.seed(7); X, Y = SWING; top = Vector((X + .02, Y, 1.16)); tip = Vector((-.28, -3.24, 1.86)); way = (tip - top).normalized(); butt = top - way * .84
    # the trunk as it came down the river, with its own fork, set between stones and held by three props
    m.rod((X, Y, 0), top - Vector((0, 0, .1)), .078, .06, 'bark', 9); [m.rod(top - Vector((0, 0, .14)), top + Vector((e, .01, .15)), .045, .03, 'bark', 8) for e in (-.1, .1)]; [m.rod(top + Vector((e, .01, .15)), top + Vector((e * 1.02, .01, .155)), .026, None, 'cut', 8) for e in (-.1, .1)]
    m.rod((X + .066, Y - .03, .5), (X + .055, Y - .025, .62), .03, .02, 'cut', 7) # where a branch was
    for x, y in ((-.42, .2), (.36, .3), (.05, -.38)): m.rod((X + x, Y + y, 0), (X + x * .1, Y + y * .1, .8), .03, .024, 'wtOldB', 7); m.rod((X + x * 1.08, Y + y * 1.08, 0), (X + x * 1.08, Y + y * 1.08, .09), .026, .022, 'wtOldC', 6)
    for z in (.74, .78, .82): m.cyl(X + .012, Y, z - .018, z + .018, .083, None, 'rope', 9)
    for k in range(7): a = k * tau / 7 + .3; m.ball(X + .15 * cos(a), Y + .14 * sin(a), .03, .06 + .012 * (k % 3), ('stone2', 'gravel')[k % 2], .7, 7)
    # the pole: a thick old one, and a thin one tied to it because it was too short
    joint = top + way * .55; lift = Vector((0, 0, .03)); m.rod(butt, joint + way * .2, .052, .04, 'wtOldA', 8); m.rod(joint - way * .22 + lift * 1.9, tip, .036, .022, 'woodL', 8); m.rod(butt - way * .004, butt, .045, None, 'cut', 8)
    for t in (-.16, -.1, .1, .16): q = joint + way * t + lift * .9; m.rod(q - way * .018, q + way * .018, .068, None, 'rope', 8)
    m.rod(top + Vector((-.14, 0, -.02)), top + Vector((.14, 0, -.02)), .02, None, 'wtOldC', 6); [m.rod(top + Vector((-.05, 0, -.05 + e)), top + Vector((.05, 0, .07 - e)), .016, None, 'rope', 5) for e in (0, .12)]
    # the counterweight
    w = butt + way * .1; c = Vector((w.x, w.y, w.z - .3)); [m.ball(c.x + x, c.y + y, c.z + z, r, p, .85, 8) for x, y, z, r, p in ((-.06, -.03, -.03, .085, 'stone2'), (.065, .02, -.04, .08, 'gravel'), (0, .06, .05, .075, 'stone2'), (.01, -.06, .06, .07, 'gravel'), (.0, .0, -.1, .075, 'stone2'))]
    for k in range(6):
        a = k * tau / 6; P = [Vector((c.x + r * cos(a + s), c.y + r * sin(a + s), c.z + z)) for r, s, z in ((.02, 0, -.185), (.13, .25, -.09), (.15, -.2, .0), (.1, .2, .12), (.02, 0, .18))]; [m.rod(p, q, .0095, None, 'rope', 4) for p, q in zip(P, P[1:])]
    m.rod((c.x, c.y, c.z + .17), w, .015, None, 'rope', 5); [m.rod(w - way * (.02 + e), w - way * (e - .02), .06, None, 'rope', 8) for e in (-.03, .03)]
    hand = (-.46, butt.y + .1, .0); m.rod(hand, (hand[0], hand[1], .17), .024, .02, 'wtOldC', 6); m.rod(butt + way * .04, (hand[0], hand[1], .13), .009, None, 'rope', 5); detail.coil(m, hand[0] + .13, hand[1] - .02, .012, .07) # with this one they bring it down
    # the hook, and a sack of grain over the barge
    h = Vector((tip.x, tip.y + .05, 1.16)); m.rod(tip - way * .05, h, .0115, None, 'rope', 5); [m.rod(tip - way * (.03 + e), tip - way * e, .034, None, 'rope', 7) for e in (.0, .05)]
    m.rod(h + Vector((0, 0, .03)), h - Vector((0, 0, .03)), .019, None, 'iron', 7); ring = [h + Vector((.034 * sin(a), 0, -.064 - .034 * cos(a) * -1)) for a in [k * tau * .7 / 7 for k in range(8)]]; [m.rod(p, q, .0125, None, 'iron', 6) for p, q in zip(ring, ring[1:])]
    z = .76; kit.Model.sack(m, h.x, h.y, z, 1.6); [m.rod((h.x + .115 * cos(a), h.y + .115 * sin(a), z + .06), (h.x, h.y, h.z - .09), .0095, None, 'rope', 4) for a in (.3, 1.87, 3.44, 5.0)]; n = 12; [m.rod((h.x + .117 * cos(i * tau / n), h.y + .117 * sin(i * tau / n), z + .07), (h.x + .117 * cos((i + 1) * tau / n), h.y + .117 * sin((i + 1) * tau / n), z + .07), .0095, None, 'rope', 4) for i in range(n)]


def below_bank(m): m.add([(-4, .5, STEP - .004), (4, .5, STEP - .004), (4, 4, STEP - .004), (-4, 4, STEP - .004)], [(0, 1, 2, 3)], 'hold')
def wharflow(m, f, v): # below a bank one level high, which cuts away what one cannot see from the land. It takes the shade of wharfstage
    below_bank(m); wharfstage(m, f, v)
def wharfstage(m, f, v):
    """Two tiles wide and one out, and the barge lies along it. f: 1 piles, 2 ready. Its anchor lies on the water, half a tile before the plot."""
    low = -.12; low_sea(m, 4, low); m.r.seed(61); P = [(x, y) for y in (-.4, .4) for x in (-.9, -.3, .3, .9)]
    for k, (x, y) in enumerate(P):
        high = (DECK + .16 if y < 0 and k in (0, 3) else DECK - .02) if f == 2 else .3 + .06 * (k * 3 % 4); post(m, x, y * 1.08, high, .045, f == 2 and high > DECK, low)
        if y < 0: arc(m, x, y * 1.08, .085, pi * .8, tau * .98, .015, 'waterWhite' if k % 2 else 'waterCalm', low + .002); detail_strip(m, [(x + .1, y - .02), (x + .22, y - .01), (x + .34, y - .03)], .013, 'waterCalm', low + .002) # the river goes on behind each pile
    if f == 2: m.add([(-.98, -.5, low + .001), (.98, -.5, low + .001), (.98, .5, low + .001), (-.98, .5, low + .001)], [(0, 1, 2, 3)], 'waterDeep')
    if f == 1: [m.rod((-.98, y * 1.08, .2), (.5, y * 1.08, .2), .032, None, 'wtFreshA', 7) for y in (-.4, .4)]; planks(m, -.95, .1, -.1, .5, .25, FRESH[:3], .08, .03); return
    for y in (-.43, 0, .43): m.rod((-1, y, DECK - .055), (1, y, DECK - .055), .036, None, 'postWet', 7)
    planks(m, -1., -.5, 1., .66, DECK, ('wtOldB', 'wtOldA', 'postDry', 'wtOldB', 'wtOldC'), .085, .035, 'y'); m.box(-1.01, -.525, DECK - .035, 1.01, -.48, DECK + .035, 'wtOldC')
    for x in (-.55, .0, .55): m.rod((x, -.545, DECK + .01), (x, -.555, .0), .03, .036, 'postDry', 8)
    detail.coil(m, .62, -.28, DECK, .085); m.rod((.9, -.43, DECK + .1), (.68, -.3, DECK + .012), .012, None, 'rope', 6); m.basket(-.7, .12, DECK, 1.25, None); m.basket(-.5, .2, DECK, 1.1, 'fishL'); m.rod((-.05, .3, DECK + .012), (.62, .22, DECK + .012), .012, None, 'woodL', 5); m.sack(.78, .2, DECK, 1.25); m.sack(.64, .3, DECK, 1.2)
    detail.prints(m, (0, .45), (.1, -.35), DECK, 5)
def wharfsteps(m, f, v):
    """From a bank one level high down to the stage, along the face of the bank. Same anchor as wharfstage, and it lies on it."""
    below_bank(m); n = 8; x0, x1, y0, y1 = -.72, .42, .2, .47
    for y in (y0 + .02, y1 - .02): m.rod((x0 - .06, y, DECK), (x1, y, STEP - .05), .03, None, 'wtOldC', 7)
    for i in range(n): t = (i + .6) / n; x, z = x0 + (x1 - x0) * t, DECK + (STEP - DECK) * t; m.box(x - .07, y0 - .02, z - .018, x + .07, y1 + .01, z + .01, ('wtOldB', 'wtOldA', 'postDry')[i % 3])
    planks(m, x1 - .02, y0 - .04, .98, y1 + .06, STEP, ('wtOldB', 'wtOldA', 'postDry'), .09, .035, 'y')
    for x, y in ((x1 + .02, y0), (.94, y0), (.94, y1), (x1 + .02, y1)): m.rod((x, y, DECK - .03), (x, y, STEP + (.3 if y == y0 else 0)), .032, .028, 'wtOldC', 7)
    m.rod((x1 + .02, y0, STEP + .28), (.94, y0, STEP + .28), .016, None, 'wtOldA', 6); m.rod((x0 - .02, y0, DECK), (x0 - .02, y0, DECK + .32), .028, None, 'wtOldC', 7); m.rod((x0 - .02, y0, DECK + .3), (x1 + .02, y0, STEP + .28), .016, None, 'wtOldA', 6)
    m.rod((x1 + .02, y0, DECK), (.94, y0, STEP - .06), .02, None, 'wtOldC', 6); m.rod((.94, y0, DECK), (x1 + .02, y0, STEP - .06), .02, None, 'wtOldC', 6)
    m.rod((.7, y0 - .02, STEP + .28), (.7, -.02, STEP + .36), .024, None, 'wtOldC', 7); m.rod((.7, y0, STEP + .28), (.7, y1, STEP + .2), .024, None, 'wtOldC', 7); m.rod((.7, 0, STEP + .34), (.7, 0, DECK + .2), .008, None, 'rope', 5); m.basket(.7, 0, DECK + .06, 1.2, 'clay') # a beam with a rope, for what is too heavy for the stairs


# name: (function, size in tiles, stages, variants)
MODELS = {
    'portwet': (portwet, 1, [1], 4), 'portcorner': (portcorner, 1, [1], 1), 'portfoam': (portfoam, 1, [1, 2, 3, 4], 2),
    'slipfoot': (slipfoot, 3, [1], 1), 'slipfoam': (slipfoam, 3, [1, 2, 3, 4], 1),
    'wharf': (wharf, 4, [1, 2, 3], 1), 'wharfstage': (wharfstage, 3, [1, 2], 1), 'wharflow': (wharflow, 3, [1, 2], 1), 'wharfsteps': (wharfsteps, 3, [1], 1), 'wharfcrane': (swing_crane, 4, [1], 1),
}
FRONT_ONLY = {'portwet', 'portfoam'}  # a wall that looks away hides its own foot
NO_SHADE = {'portwet', 'portcorner', 'portfoam', 'slipfoam', 'wharflow', 'wharfsteps'}

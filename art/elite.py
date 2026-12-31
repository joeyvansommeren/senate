# TRIAL, not in the game: the houses of the families that pay for the town, a track of its own beside the common homes.
#
# Four levels on the same plot of 4 x 4 tiles, all with the door at side 0, so that a house grows where it stands. f = the level:
# 1 a modest town house round a small atrium, with a kitchen garden that nobody has finished,
# 2 the domus of domus.py, with a painted base,
# 3 the great domus: a garden court with columns on all sides, and a dining hall with columns on a roof terrace,
# 4 the lavish house: a water court at the street, a hall with a marble front, a roof terrace, a bath and a garden behind.
#
# The roof tells the level: old clay, new clay, dark wine with bronze edges, and last blue-green glaze (v = 0) or weathered
# bronze (v = 1) with gilded edges. The levels
# also differ by outline and by how light they are, for who does not see red and green well.
# Nothing here stands in models.ALL. TRIAL at the end is the table that a trial render asks for.
import math
import domus
import roman_roof
import detail_fittings as detail
import home_depth
from beauty import CLIP, clipped, clipped_ball, on_ball, plinth
from domus import SMALL, boards
from handsome import acroter, frieze, lamp, line, pane
from homes import statue
from kit import S
from mathutils import Vector
from sites import basket, spade, stones

S.update({
    'tileEliteOldPan': ('#5f382c', '#4c2d26', 13, ''), 'tileEliteOldRoll': ('#99674c', '#815440', 13, ''), 'tileEliteOldCap': ('#c39a7a', '#a98063', 13, ''),
    'tileEliteBronzePan': ('#22352b', '#1b2a22', 13, ''), 'tileEliteBronzeRoll': ('#446650', '#385744', 5, ''), 'tileEliteBronzeOld': ('#547a5e', '#466a51', 5, ''), 'tileEliteBronzeDark': ('#39563f', '#304936', 5, ''), 'tileEliteBronzeCap': ('#e2b552', '#c9983a', 13, ''),
    'tileEliteWinePan': ('#4c2229', '#3b1b22', 13, ''), 'tileEliteWineRoll': ('#7c3438', '#682b33', 13, ''), 'tileEliteWineCap': ('#97a57c', '#76885f', 13, ''),
    'tileEliteGlazePan': ('#1f4250', '#1a3644', 13, ''), 'tileEliteGlazeRoll': ('#3f7f8c', '#326c7b', 13, ''), 'tileEliteGlazeCap': ('#e2b552', '#c9983a', 13, ''),
    'gilt': ('#ecc25c', '#d5a23e', 8, ''), 'purple': ('#75466a', '#5c3355', 8, ''), 'peafowl': ('#2f6f92', '#25597c', 8, ''), 'train': ('#4a7d58', '#3a6a4c', 10, ''),
    'domeL': ('#e0d5bd', '#d2c5a9', 4, ''), 'pearl': ('#f3eddf', '#e6dcc8', 4, ''),
})


# ---------- parts ----------
def begin(m, firing):
    m.r.seed(8); home_depth.prepare(m, 'domus', 0); m.firing = firing
    m.door = lambda *a, **kw: home_depth.door(m, *a, **kw)
    if firing == 'EliteBronze': m.slope = lambda *a: plates(m, *a)
def plates(m, a, b, c, d, step=.09): # a roof side of bronze: broad plates that overlap, with a raised seam between them
    a, b, c, d = map(Vector, (a, b, c, d)); along = (b - a).normalized(); up = d - a; normal = along.cross(up).normalized(); long = (b - a).length; n = max(2, round(long / .2)); rows = max(1, round(up.length / .27))
    if normal.z < 0: normal.negate()
    m.add([a, b, c, d], [(0, 1, 2, 3)], 'tileEliteBronzePan'); roman_roof.eave(m, a, b, c, d, .048, 'houseShade', 'gilt', .015)
    P = lambda i, t, h: tuple(a + along * (long * i / n) + up * t + normal * h)
    for i in range(n):
        for j in range(rows):
            t, u = j / rows, (j + 1) / rows; tone = ('Roll', 'Old', 'Roll', 'Dark', 'Roll')[(i * 2 + j * 3 + i // 3) % 5]
            m.add([P(i, t, .026), P(i + 1, t, .026), P(i + 1, u, .008), P(i, u, .008), P(i, t, 0), P(i + 1, t, 0)], [(0, 1, 2, 3), (4, 5, 1, 0)], 'tileEliteBronze' + tone)
    for i in range(n + 1): m.rod(P(i, 0, .03), P(i, 1, .02), .017, None, 'tileEliteBronzeOld', 6); m.ball(*P(i, 0, .035), .027, 'gilt', 1.3, 7)
def edge(m, *lines, r=.03): # over the hips, which the kit draws in plain clay
    for a, b in lines: m.rod(a, b, r, None, 'tile' + m.firing + 'Cap', 7)
def hips(m, R, z, rise, o): # as Model.hip, with the corners in the colour of the ridge
    x0, y0, x1, y1 = R; m.hip(x0, y0, x1, y1, z, rise, o); x0, y0, x1, y1 = x0 - o, y0 - o, x1 + o, y1 + o; h = min(x1 - x0, y1 - y0) / 2; t = z + rise; e = z - .003
    a, b = ((x0 + h, (y0 + y1) / 2, t), (x1 - h, (y0 + y1) / 2, t)) if x1 - x0 >= y1 - y0 else (((x0 + x1) / 2, y0 + h, t), ((x0 + x1) / 2, y1 - h, t))
    c = (b, a) if x1 - x0 >= y1 - y0 else (a, b)
    edge(m, ((x0, y0, e), a), ((x1, y0, e), c[0]), ((x1, y1, e), b), ((x0, y1, e), c[1])); return a, b
def court_roof(m, R, z, rise, hole, o): # as Model.ring
    m.ring(*R, z, rise, hole, o); x0, y0, x1, y1 = R; O = ((x0 - o, y0 - o), (x1 + o, y0 - o), (x1 + o, y1 + o), (x0 - o, y1 + o)); I = ((hole[0], hole[1]), (hole[2], hole[1]), (hole[2], hole[3]), (hole[0], hole[3]))
    for p, q in zip(O, I): edge(m, ((*p, z), (p[0] * .55 + q[0] * .45, p[1] * .55 + q[1] * .45, z + rise + .012)))
def wings(m, R, inner, z0, z1, mat, grow=0): # four walls thick as rooms, round an open court
    a, b, c, d = R; p, q, r, s = inner; g = grow
    m.box(a - g, b - g, z0, c + g, q + g, z1, mat); m.box(a - g, s - g, z0, c + g, d + g, z1, mat); m.box(a - g, q + g, z0, p + g, s - g, z1, mat); m.box(r - g, q + g, z0, c + g, s - g, z1, mat)
def pilasters(m, R, sides, z0, z1, gap=.42, mat='travL'):
    for s in sides:
        w = R[2] - R[0] if s in 'fb' else R[3] - R[1]; n = max(1, round(w / gap))
        for i in range(n + 1): u = min(w - .025, max(.025, w * i / n)); m.on(R, s, u - .025, u + .025, z0, z1, 0, .022, mat)
def tall(m, R, s, u, z, w, h, cloth=None): # a high opening of a dining hall: shutters back, warm inside
    m.on(R, s, u - w / 2 - .024, u + w / 2 + .024, z, z + h + .026, 0, .014, 'pearl'); m.on(R, s, u - w / 2, u + w / 2, z, z + h, .006, .018, 'houseRoom'); m.on(R, s, u - w / 2, u + w / 2, z, z + h * .4, .018, .021, 'roomR')
    m.on(R, s, u - w / 2 - .035, u + w / 2 + .035, z - .03, z, 0, .04, 'pearl')
    for a in (u - w / 2 - .07, u + w / 2 + .012): m.on(R, s, a, a + .058, z, z + h, .014, .032, cloth or 'lagoon')
def balustrade(m, a, b, z, h=.13, mat='pearl'): # along x or along y
    (x0, y0), (x1, y1) = a, b; n = max(2, round(math.dist(a, b) / .1)); t = .024
    m.box(x0 - t, y0 - t, z, x1 + t, y1 + t, z + .026, mat); m.box(x0 - t, y0 - t, z + h - .03, x1 + t, y1 + t, z + h, mat)
    for i in range(n + 1): k = i / n; m.cyl(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z + .026, z + h - .03, .026 if i in (0, n) else .016, None, mat, 6)
def cone(m, x, y, z, h=.42, r=.1): # box cut to a point, in a pale tub
    m.box(x - .07, y - .07, z, x + .07, y + .07, z + .1, 'pearl'); m.turn(x, y, z + .1, [(.03, 0), (r, .04), (r * .93, h * .25), (.012, h)], 'clipA', 12)
    for i in range(46):
        t = m.r.random() ** 1.3; a = m.r.uniform(0, math.tau); q = r * (1 - t) + .008; m.ball(x + q * math.cos(a), y + q * math.sin(a), z + .15 + t * (h - .08), .019, CLIP[i % 3], .9, 5)
def fountain(m, x, y, z, k=1): # two bowls and a jet that falls back
    m.cyl(x, y, z, z + .1 * k, .05 * k, .034 * k, 'pearl', 10); m.turn(x, y, z + .1 * k, [(.04 * k, 0), (.13 * k, .045 * k), (.115 * k, .05 * k)], 'pearl', 14); m.cyl(x, y, z + .14 * k, z + .152 * k, .112 * k, None, 'foam', 14)
    m.cyl(x, y, z + .15 * k, z + .25 * k, .026 * k, None, 'pearl', 8); m.turn(x, y, z + .25 * k, [(.02 * k, 0), (.066 * k, .025 * k), (.055 * k, .03 * k)], 'pearl', 12); m.rod((x, y, z + .27 * k), (x, y, z + .43 * k), .014 * k, .009 * k, 'foam', 6)
    for i in range(6):
        a = i * math.tau / 6 + .3; c, s = math.cos(a) * k, math.sin(a) * k
        detail.line(m, [(x + c * r, y + s * r, z + h * k) for r, h in ((.0, .42), (.055, .4), (.1, .3), (.125, .17))], .008 * k, 'foam'); m.ball(x + c * .17, y + s * .17, z + .012, .024 * k, 'foam', .4, 6)
def peacock(m, x, y, z, turn=0, k=1): # it stands still, with the train on the ground behind it
    c, s = math.cos(turn), math.sin(turn); P = lambda a, b, h: (x + (a * c - b * s) * k, y + (a * s + b * c) * k, z + h * k)
    for b in (-.018, .018): m.rod(P(0, b, 0), P(0, b, .08), .007 * k, None, 'gilt', 4)
    m.rod(P(-.05, 0, .1), P(.05, 0, .13), .036 * k, .034 * k, 'peafowl', 8); m.rod(P(.05, 0, .13), P(.085, 0, .24), .024 * k, .015 * k, 'peafowl', 7); m.ball(*P(.09, 0, .255), .021 * k, 'peafowl', 1, 7); m.rod(P(.105, 0, .255), P(.13, 0, .248), .007 * k, .003, 'gilt', 4)
    m.rod(P(.088, 0, .27), P(.075, 0, .305), .005, .011 * k, 'peafowl', 5); m.add([P(-.04, -.03, .125), P(-.04, .03, .125), P(-.36, .075, .02), P(-.36, -.075, .02)], [(0, 1, 2, 3)], 'train')
    m.add([P(-.03, -.036, .1), P(-.36, -.075, .01), P(-.36, .075, .01), P(-.03, .036, .1)], [(0, 1, 2, 3)], 'clipB')
    for a, b in ((-.16, 0), (-.25, -.03), (-.25, .03), (-.33, 0), (-.33, .052), (-.33, -.052)): m.ball(*P(a, b, .128 + (a + .04) * .31), .013 * k, 'gilt', .5, 6)
def litter(m, x, y, z): # it waits at the door. Curtains half open, poles along the street
    for s in (-1, 1): m.rod((x - .52, y + s * .1, z + .13), (x + .52, y + s * .1, z + .13), .013, None, 'oakD', 6); [m.ball(x + e * .52, y + s * .1, z + .13, .019, 'gilt', 1, 6) for e in (-1, 1)]
    m.box(x - .29, y - .12, z + .11, x + .29, y + .12, z + .165, 'oakD'); m.box(x - .295, y - .125, z + .135, x + .295, y + .125, z + .15, 'gilt')
    for a in (-.26, .26):
        for b in (-.1, .1): m.rod((x + a, y + b, z), (x + a, y + b, z + .5), .013, None, 'oakL', 6)
    m.box(x - .25, y - .09, z + .165, x + .25, y + .09, z + .205, 'pearl'); m.ball(x + .19, y, z + .225, .05, 'gilt', .7, 8)
    for a, b in ((-.27, -.13), (.13, .27)): m.box(x + a, y - .112, z + .17, x + b, y - .098, z + .49, 'purple'); m.box(x + a, y + .098, z + .17, x + b, y + .112, z + .49, 'purple')
    for a in (-.272, .258): m.box(x + a, y - .1, z + .17, x + a + .014, y + .1, z + .49, 'purple')
    top = [(x - .31, y - .14, z + .5), (x + .31, y - .14, z + .5), (x + .31, y + .14, z + .5), (x - .31, y + .14, z + .5), (x - .2, y, z + .6), (x + .2, y, z + .6)]
    m.add(top, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], 'purple'); m.box(x - .312, y - .142, z + .478, x + .312, y + .142, z + .503, 'gilt'); [m.ball(x + a, y, z + .61, .02, 'gilt', 1.2, 7) for a in (-.2, .2)]
def pool(m, x0, y0, x1, y1, z, rim=.06): # pale rim, blue-green bottom, a line of mosaic round it
    m.box(x0 - rim, y0 - rim, z, x1 + rim, y1 + rim, z + .05, 'pearl'); m.box(x0, y0, z + .05, x1, y1, z + .053, 'lagoon'); m.box(x0 + .03, y0 + .03, z + .053, x1 - .03, y1 - .03, z + .056, 'waterS')
def mosaic(m, x0, y0, x1, y1, z): # a dark band with pale lozenges, on the floor round a pool
    w = .085; m.box(x0, y0, z, x1, y0 + w, z + .003, 'lagoon'); m.box(x0, y1 - w, z, x1, y1, z + .003, 'lagoon'); m.box(x0, y0 + w, z, x0 + w, y1 - w, z + .003, 'lagoon'); m.box(x1 - w, y0 + w, z, x1, y1 - w, z + .003, 'lagoon')
    def stone(x, y): r = .027; m.prism([(x - r, y), (x, y - r), (x + r, y), (x, y + r)], z + .003, z + .006, 'pearl')
    n = round((x1 - x0 - w) / .12); k = round((y1 - y0 - w) / .12)
    for i in range(n + 1): [stone(x0 + w / 2 + (x1 - x0 - w) * i / n, y) for y in (y0 + w / 2, y1 - w / 2)]
    for i in range(1, k): [stone(x, y0 + w / 2 + (y1 - y0 - w) * i / k) for x in (x0 + w / 2, x1 - w / 2)]


# ---------- 1: the modest town house ----------
def modest(m):
    begin(m, 'EliteOld'); R, HOLE, ROOM, z = (-1.8, -1.7, 1.8, .86), (-.98, -1.0, .98, .2), (-1.13, -1.14, 1.13, .34), .5; back = (-1.8, .86, -.42, 1.8)
    m.box(-1.95, -1.95, 0, 1.95, 1.95, .016, 'gravel'); m.box(-1.95, -1.95, .016, 1.95, -1.7, .024, 'pave'); wings(m, R, ROOM, 0, z, 'lime'); wings(m, R, ROOM, 0, .09, 'tufa', .014)
    m.box(back[0], back[1], 0, back[2], back[3], z, 'lime'); [m.on(back, s, 0, 1.38 if s == 'b' else .94, 0, .09, 0, .014, 'tufa') for s in 'brl']
    m.box(ROOM[0], ROOM[1], 0, ROOM[2], ROOM[3], .03, 'travA'); m.box(-.4, -.62, .03, .4, -.12, .075, 'travL'); m.box(-.34, -.56, .075, .34, -.18, .079, 'waterS')
    m.leaves(-.82, .04, .2, .17, ('leafB', 'leafA', 'leafC'), 1.1, 70, .04); clipped(m, .62, -.7, .78, .05, .03, .14); [m.jar(x, .2, .03, 1) for x in (.3, .44)]
    court_roof(m, R, z, .2, HOLE, .09); m.gable(back[0], .56, back[2], back[3], z, .2, 'y', 'lime', .08)
    m.box(-1.6, .3, z, -1.44, .46, .92, 'brick'); m.box(-1.625, .275, .92, -1.415, .485, .95, 'travL') # the kitchen
    # Painted at the street and bare at the sides. A door between two half columns, under a small gable of its own.
    y0 = R[1]; [m.box(min(s * .36, s * 1.815), y0 - .02, .024, max(s * .36, s * 1.815), y0, .19, 'friezeR') or m.box(min(s * .36, s * 1.82), y0 - .026, .19, max(s * .36, s * 1.82), y0, .212, 'travL') for s in (-1, 1)]
    m.box(-.46, y0 - .24, .016, .46, y0, .045, 'travA'); m.box(-.4, y0 - .19, .045, .4, y0, .07, 'travL'); m.box(-.36, y0 - .05, .07, .36, y0 + .5, .64, 'lime'); entrance(m, y0 - .05, .07, .45, .135, 'oakD', None)
    for x in (-.27, .27): m.column(x, y0 - .062, .07, .57, .044, 'travL', 'travL')
    m.box(-.36, y0 - .125, .57, .36, y0 - .05, .64, 'travL'); porch_roof(m, .43, y0 - .17, y0 + .5, .64, .17, 'lime', 'antef')
    for x in (-.64, .64): m.turn(x, y0 - .13, .024, [(.04, 0), (.085, .06), (.08, .16), (.09, .18)], 'terra', 11); clipped_ball(m, x, y0 - .13, .34, .115); m.cyl(x, y0 - .13, .18, .26, .016, None, 'bark', 6)
    for s, places in (('f', (.45, .95, 2.65, 3.15)), ('l', (.6, 1.35, 2.1)), ('r', (.55, 1.3, 2.05))):
        for u in places: boards(m, R, s, u, .25, *SMALL)
    for s, places in (('b', (.4, .98)), ('l', (.5,)), ('r', (.68,))):
        for u in places: boards(m, back, s, u, .22, *SMALL)
    m.door(back, 'r', .3, .17, .31, 'oakD', 'travL'); m.box(1.05, y0 - .15, .024, 1.5, y0 - .03, .11, 'travA')
    # The kitchen garden: two rows grow, two are only dug, and the wall round it waits for its stones.
    m.box(-.2, 1.0, .016, 1.86, 1.86, .026, 'earth')
    for j, y in enumerate((1.12, 1.32, 1.52, 1.7)):
        m.box(.02, y - .07, .026, 1.12 if j < 3 else .7, y + .07, .055, 'soil')
        for i in range(6):
            x = .12 + i * .18
            if j < 2: m.leaves(x, y, .08, .066, ('leafB', 'leafA', 'leafC'), .75, 20, .034)
            elif j == 2 and i < 3: m.ball(x, y, .06, .028, 'sproutL', .8, 6)
    m.box(1.8, .9, 0, 1.9, 1.38, .27, 'lime'); m.box(1.78, .9, .27, 1.92, 1.36, .3, 'tileEliteOldRoll')
    for i, h in enumerate((.2, .14, .08)): m.box(1.805, 1.38 + i * .11, 0, 1.895, 1.49 + i * .11, h, 'stone2')
    m.box(-.42, 1.81, 0, .1, 1.9, .2, 'stone2'); m.box(.1, 1.815, 0, .28, 1.895, .1, 'stone2')
    for x in (.62, 1.2, 1.84): m.rod((x, 1.85, 0), (x, 1.85, .2), .014, None, 'woodN', 6)
    m.rod((.28, 1.85, .15), (1.84, 1.85, .15), .007, None, 'white', 4); stones(m, 1.48, 1.62, .17, 18); spade(m, .86, 1.7, .05); basket(m, 1.3, 1.36, 'soil', 1.1)
    m.cyl(1.5, 1.14, .02, .36, .018, .012, 'bark', 6); m.rod((1.56, 1.14, 0), (1.56, 1.14, .5), .011, None, 'woodL', 5); m.leaves(1.5, 1.14, .46, .14, ('oliveB', 'oliveA', 'oliveL'), .9, 60, .04)


# ---------- 2: the domus, with a painted base ----------
def town_house(m):
    m.public = True; domus.house(m)
    domus.ranges(m, .02, .15, 'stuccoR', .022); line(m, domus.OUT, .148, .024, .03, 'travL')
    for s, places in (('l', (.9, 2.35)), ('r', (.85, 2.3))): # a row of box under the high windows of both sides
        for u in places: x = domus.OUT[0] - .085 if s == 'l' else domus.OUT[2] + .085; y = domus.OUT[3] - u if s == 'l' else domus.OUT[1] + u; clipped(m, x - .045, y - .34, x + .045, y + .34, .02, .13)


# ---------- 3: the great domus ----------
def great(m):
    begin(m, 'EliteWine'); R, HOLE, ROOM, z = (-1.84, -1.58, 1.84, 1.84), (-1.14, -.94, 1.14, .84), (-1.36, -1.14, 1.36, 1.1), .56
    HALL, high, deck = (-.74, 1.2, .74, 1.845), 1.16, .5
    m.box(-1.96, -1.96, 0, 1.96, 1.96, .02, 'marbF'); three_wings(m, R, ROOM, z, deck); wings(m, R, ROOM, 0, .19, 'friezeR', .012); line(m, R, .19, .026, .024, 'pearl'); wings(m, R, ROOM, 0, .05, 'tufaL', .024)
    frieze(m, R, deck - .11, 'frbl', 'lagoon'); pilasters(m, R, 'lrb', .216, deck - .128, .62)
    for s, places in (('f', (.42, .86, 2.82, 3.26)), ('l', (.62, 1.24, 1.86, 2.48)), ('r', (.62, 1.24, 1.86, 2.48)), ('b', (.6, 1.23, 1.84, 2.45, 3.07))):
        for u in places: boards(m, R, s, u - .16 if s != 'f' else u, .27, .12, .14, 'lagoon')
    # The court: columns on all sides, water in the middle, box and roses in four beds, a figure at each end of the water.
    x0, y0, x1, y1 = HOLE; m.box(ROOM[0], ROOM[1], 0, ROOM[2], ROOM[3], .03, 'marbF'); mosaic(m, -.74, -.56, .74, .34, .03); pool(m, -.56, -.38, .56, .16, .036); fountain(m, 0, -.11, .09, 1.1)
    beam = z + .05
    for i in range(8): [m.column(x0 + .05 + i * (x1 - x0 - .1) / 7, y, .03, beam, .031, 'pearl', 'pearl') for y in (y0 + .05,)]; m.column(x0 + .05 + i * (x1 - x0 - .1) / 7, y1 - .05, .03, deck - .08, .031, 'pearl', 'pearl')
    for i in range(1, 6): [m.column(x, y0 + .05 + i * (y1 - y0 - .1) / 6, .03, beam, .031, 'pearl', 'pearl') for x in (x0 + .05, x1 - .05)]
    m.box(x0, y0 + .01, beam, x1, y0 + .09, beam + .045, 'pearl')
    for a in (x0 + .01, x1 - .09): m.box(a, y0, beam, a + .08, y1 - .1, beam + .045, 'pearl')
    w, d = ROOM[2] - ROOM[0], ROOM[3] - ROOM[1]
    for a, b, c, e in ((ROOM[0], ROOM[3] - .03, ROOM[2], ROOM[3]), (ROOM[0], ROOM[1], ROOM[2], ROOM[1] + .03), (ROOM[0], ROOM[1], ROOM[0] + .03, ROOM[3]), (ROOM[2] - .03, ROOM[1], ROOM[2], ROOM[3])): m.box(a, b, .03, c, e, .46, 'roomR')
    for sx in (-1, 1):
        for y in (-.72, .5): clipped(m, min(sx * .56, sx * .94), y - .08, max(sx * .56, sx * .94), y + .08, .03, .13); on_ball(m, sx * .75, y, .1, .1, .5, 7, .02, ('roseL', 'whiteF'))
        clipped_ball(m, sx * .9, .22, .17, .1); clipped_ball(m, sx * .9, -.44, .16, .09); statue(m, sx * .9, -.11, .03, 'marble', 1.15, sx)
    # Three wings have a pitched roof. The back is a terrace, low enough that the water shows over it from behind.
    three_roofs(m, R, HOLE, z, .2, .09, y1 + .02)
    m.box(R[0] - .05, y1 - .02, deck - .08, R[2] + .05, R[3] + .06, deck, 'pearl'); m.box(R[0] + .04, y1 + .06, deck, R[2] - .04, R[3] - .03, deck + .004, 'marbF')
    for s in (-1, 1):
        balustrade(m, *sorted(((s * 1.84, R[3] + .01), (s * .78, R[3] + .01))), deck, .14); balustrade(m, (s * 1.84, 1.02), (s * 1.84, R[3] - .03), deck, .14)
        cone(m, s * 1.68, 1.68, deck, .36, .085); m.box(s * 1.17 - .2, 1.6, deck, s * 1.17 + .2, 1.74, deck + .1, 'pearl'); clipped(m, s * 1.17 - .18, 1.61, s * 1.17 + .18, 1.73, deck + .09, deck + .2); on_ball(m, s * 1.17, 1.67, deck + .16, .1, .6, 9, .022, ('roseA', 'roseL', 'whiteF'))
        m.box(s * 1.2 - .17, 1.22, deck, s * 1.2 + .17, 1.36, deck + .08, 'oakD'); m.box(s * 1.2 - .175, 1.215, deck + .08, s * 1.2 + .175, 1.365, deck + .115, 'festivalRed')
    # The dining hall stands on the terrace, with columns to the court and its shutters open to all sides.
    m.box(*HALL[:2], deck - .02, *HALL[2:], high, 'ivory'); line(m, HALL, deck, .05, .024, 'pearl'); f = .96; w = HALL[2]; E = (-w, f, w, HALL[3])
    for s, places in (('f', (.24, .74, 1.24)), ('b', (.24, .74, 1.24)), ('l', (.33,)), ('r', (.33,))):
        for u in places: tall(m, HALL, s, u, deck + .08, .2, .38)
    for i in range(5): m.column(-w + .05 + i * (2 * w - .1) / 4, f + .05, deck, high - .1, .034, 'pearl', 'pearl')
    m.box(-w, f, high - .1, w, HALL[3] + .004, high, 'pearl'); frieze(m, E, high - .095, 'frbl', 'lagoon'); m.gable(*E, high, .26, 'x', 'ivory', .1)
    for s in (-1, 1):
        x = s * (w + .1); y = (E[1] + E[3]) / 2; acroter(m, x, y, high + .31, 1.2); m.ball(s * w, y, high + .1, .045, 'friezeR', 1, 10); m.ball(s * (w + .025), y, high + .1, .027, 'gilt', 1, 8)
        for q in (E[1] - .1, E[3] + .1): m.rod((x, q, high - .055), (x, y, high + .275), .026, None, 'pearl', 7); acroter(m, x, q, high - .02, .8)
    # Four columns and a gable at the street, a figure on each side, and trees cut to a point.
    y = R[1]; m.box(-.62, -1.96, .02, .62, y, .05, 'pearl'); m.box(-.56, -1.92, .05, .56, y, .08, 'pearl')
    for x in (-.47, -.2, .2, .47): m.column(x, -1.84, .08, .66, .042, 'pearl', 'pearl')
    m.box(-.54, -1.91, .66, .54, y + .1, .74, 'pearl'); m.box(-.542, -1.915, .68, .542, y, .715, 'lagoon'); porch_roof(m, .6, -1.93, y + .42, .74, .24, 'ivory'); entrance(m, y, .08, .5, .15, 'friezeB')
    for s in (-1, 1): lamp(m, s * .33, y, .36); statue(m, s * .82, -1.79, .02, 'marble', 1.5, s); cone(m, s * 1.2, -1.79, .02, .4); cone(m, s * 1.68, -1.79, .02, .4)
def three_wings(m, R, inner, z, deck): # the back one is lower
    a, b, c, d = R; p, q, r, s = inner
    m.box(a, b, 0, c, q, z, 'ivory'); m.box(a, q, 0, p, s, z, 'ivory'); m.box(r, q, 0, c, s, z, 'ivory'); m.box(a, s, 0, c, d, deck - .02, 'ivory')
def three_roofs(m, R, hole, z, rise, o, end): # as court_roof, open at the back: the side roofs stop there with a gable
    x0, y0, x1, _ = R; x0 -= o; y0 -= o; x1 += o; hx0, hy0, hx1, _ = hole; k = lambda a, b: a * .55 + b * .45
    a, b, c, t, e, i = k(x0, hx0), k(y0, hy0), k(x1, hx1), z + rise, z - .02, z + rise * .3
    m.slope((x0, y0, e), (x1, y0, e), (c, b, t), (a, b, t)); m.slope((hx1, hy0, i), (hx0, hy0, i), (a, b, t), (c, b, t))
    m.slope((x0, end, e), (x0, y0, e), (a, b, t), (a, end, t)); m.slope((x1, y0, e), (x1, end, e), (c, end, t), (c, b, t))
    m.slope((hx0, hy0, i), (hx0, end, i), (a, end, t), (a, b, t)); m.slope((hx1, end, i), (hx1, hy0, i), (c, b, t), (c, end, t))
    for p, q in (((a, b), (c, b)), ((a, b), (a, end)), ((c, b), (c, end))): m.ridge((*p, t + .015), (*q, t + .015))
    for x, r in ((x0, a), (x1, c)): edge(m, ((x, y0, z), (r, b, t + .012)))
    for x, r, h in ((R[0], a, hx0), (R[2], c, hx1)): m.add([(x, end - .02, z - .1), (h, end - .02, z - .1), (h, end - .02, i - .03), (r, end - .02, t - .03), (x, end - .02, z)], [(0, 1, 2, 3, 4)], 'ivory'); m.rod((h, end, i), (r, end, t + .01), .026, None, 'pearl', 7); m.rod((x, end, e), (r, end, t + .01), .026, None, 'pearl', 7); acroter(m, r, end, t + .03, .9)
def porch_roof(m, w, front, back, z, rise, wall, disc='gilt'): # a gable that looks to the street
    t = z + rise; m.add([(-w + .06, front + .03, z), (w - .06, front + .03, z), (0, front + .03, t - .035)], [(0, 1, 2)], wall); k = rise * .17; m.ball(0, front + .03, z + rise * .4, k * 1.5, 'friezeR', 1, 12); m.ball(0, front + .03 - k * .9, z + rise * .4, k, disc, 1, 9)
    m.slope((-w, back, z - .01), (-w, front, z - .01), (0, front, t), (0, back, t)); m.slope((w, front, z - .01), (w, back, z - .01), (0, back, t), (0, front, t)); m.ridge((0, front, t + .02), (0, back, t + .02))
    for s in (-1, 1): m.rod((s * w, front, z), (0, front, t + .012), .026, None, 'pearl', 7); acroter(m, s * (w - .02), front + .02, z + .03, .9)
    acroter(m, 0, front + .02, t + .03, 1.25)
def entrance(m, y, z, h, half, leaf, nails='gilt'): # two leaves in a frame of marble, with bronze panels where one can pay for them
    R = (-1, y, 1, 1); m.on(R, 'f', 1 - half - .05, 1 + half + .05, z, z + h + .05, 0, .02, 'pearl'); m.on(R, 'f', 1 - half, 1 + half, z, z + h, .012, .028, leaf); m.on(R, 'f', .993, 1.007, z, z + h, .026, .034, 'dark')
    for a in (1 - half + .025, 1.022):
        for q in (.12, .4, .68) if nails else (): m.on(R, 'f', a, a + half - .047, z + h * q, z + h * q + h * .2, .026, .034, nails); m.on(R, 'f', a + .014, a + half - .061, z + h * q + .014, z + h * q + h * .2 - .014, .033, .037, leaf)


# ---------- 4: the lavish house ----------
def lavish(m, roof='EliteGlaze'):
    begin(m, roof); F = .04; m.box(-1.97, -1.97, 0, 1.97, 1.97, F, 'marbF')
    HALL = (-.98, .1, .98, 1.06); eave = 1.16
    # The water court. Its street side is low, so that the town can look in.
    mosaic(m, -1.1, -1.3, 1.1, -.42, F); pool(m, -.92, -1.13, .92, -.6, F + .006, .065); fountain(m, 0, -.86, F + .055, 1.35)
    for x in (-.55, .55): detail.ripple(m, x, -.86, F + .064, .12); m.rod((x, -.86, F + .06), (x, -.86, F + .2), .011, .006, 'foam', 5); [m.ball(x + .03 * a, -.86, F + .07, .022, 'foam', .5, 6) for a in (-1, 1)]
    for s in (-1, 1):
        a, b = sorted((s * .36, s * 1.86)); m.box(a, -1.53, F, b, -1.45, .17, 'pearl'); m.box(a, -1.55, .17, b, -1.43, .2, 'travL'); colonnade(m, s)
        clipped(m, *((a + .05, -1.42, b - .5) if s > 0 else (a + .5, -1.42, b - .05)), -1.35, F, .15)
        cone(m, s * 1.2, -.86, F, .4)
    gatehouse(m, F); litter(m, .98, -1.76, F); [cone(m, x, -1.76, F, .38, .085) for x in (-1.78, 1.78)]; statue(m, -.72, -1.76, F, 'marble', 1.5); peacock(m, -1.12, -1.78, F, 0, 1.4)
    hall(m, HALL, F, eave); terrace(m, F); bath(m, F); garden(m, F)
def colonnade(m, s): # one on each side of the water: a closed wall to the neighbours, columns to the court
    out, inn, y0, y1, z = 1.88, 1.42, -1.5, .06, .56; a, b = sorted((s * out, s * (out - .07))); m.box(a, y0, .04, b, y1, z, 'ivory'); R = (min(s * inn, s * out), y0, max(s * inn, s * out), y1); side = 'r' if s > 0 else 'l'
    m.on(R, side, 0, y1 - y0, .04, .2, 0, .012, 'lagoon'); m.on(R, side, 0, y1 - y0, .2, .225, 0, .022, 'pearl'); frieze(m, R, z - .12, side, 'friezeR'); pilasters(m, R, side, .225, z - .138, .39)
    q = s * (out - .07); m.box(min(q, q - s * .01), y0, .04, max(q, q - s * .01), y1, z, 'roomR')
    for i in range(6): m.column(s * inn, y0 + .05 + i * .29, .04, z - .06, .036, 'pearl', 'pearl')
    m.box(min(s * (inn - .045), s * (inn + .045)), y0, z - .06, max(s * (inn - .045), s * (inn + .045)), y1, z, 'pearl'); m.box(R[0], y0, z - .06, R[2], y0 + .07, z, 'pearl')
    m.gable(R[0], y0 + .03, R[2], y1 + .1, z, .19, 'y', 'pearl', .07); marble_rim(m, R[0], R[2], y0 - .04, y1 + .17, z, .19, .07); acroter(m, (R[0] + R[2]) / 2, y0 - .02, z + .22, .9)
def gatehouse(m, F):
    # Four columns and no walls: one looks through it to the water.
    m.box(-.36, -1.7, F, .36, -1.26, F + .03, 'pearl'); entrance(m, -1.46, F + .03, .44, .19, 'verdigris'); m.box(-.24, -1.46, F, .24, -1.43, F + .52, 'pearl')
    for x in (-.28, .28): [m.column(x, y, F + .03, .7, .038, 'pearl', 'pearl') for y in (-1.62, -1.33)]
    m.box(-.35, -1.68, .7, .35, -1.27, .79, 'pearl'); [m.box(-.352, y, .722, .352, y + .006, .762, 'lagoon') for y in (-1.684, -1.268)]; porch_roof(m, .41, -1.71, -1.23, .79, .19, 'pearl')
    m.add([(.35, -1.26, .79), (-.35, -1.26, .79), (0, -1.26, .95)], [(0, 1, 2)], 'pearl')
def hall(m, R, F, eave):
    x0, y0, x1, y1 = R; front = -.26; m.box(x0, y0, F, x1, y1, eave, 'marbL'); [m.box(x0 - .03, front - .04 - .06 * i, F, x1 + .03, y0, F + .09 - .03 * i, 'pearl') for i in range(3)]
    for i in range(6): m.column(x0 + .06 + i * (x1 - x0 - .12) / 5, front + .05, F + .09, eave - .15, .05, 'pearl', 'pearl')
    # Behind the columns: a red wall, a high door that stands open, and heavy cloth between the outer columns.
    m.on(R, 'f', .02, 1.94, F + .09, eave - .15, 0, .008, 'roomR'); tall(m, R, 'f', .98, F + .09, .32, .72, 'verdigris'); [tall(m, R, 'f', u, F + .09, .19, .56, 'verdigris') for u in (.36, 1.6)]
    for i in (0, 4): u = x0 + .06 + (i + .5) * (x1 - x0 - .12) / 5; m.box(u - .12, front + .06, .64, u + .12, front + .085, eave - .15, 'purple'); m.box(u - .121, front + .055, .62, u + .121, front + .09, .65, 'gilt')
    m.box(x0 - .02, front, eave - .15, x1 + .02, y1 + .02, eave, 'pearl'); E = (x0 - .02, front, x1 + .02, y1 + .02)
    for s in 'frbl': w = E[2] - E[0] if s in 'fb' else E[3] - E[1]; m.on(E, s, .0, w, eave - .115, eave - .04, 0, .008, 'lagoon'); n = round(w / .2); [m.on(E, s, w * (i + .5) / n - .03, w * (i + .5) / n + .03, eave - .092, eave - .062, .008, .014, 'gilt') for i in range(n)]; m.on(E, s, -.02, w + .02, eave - .03, eave, 0, .035, 'pearl')
    for s in 'lr': [tall(m, R, s, u, .82, .13, .16, 'verdigris') for u in (.24, .72)]
    # The gable falls to both sides, with its face to the street and its back to the garden.
    rise, o = .44, .1; w = x1 + .02; f, b, t = front - .08, y1 + .1, eave + rise; g = w + o
    for y in (front + .02, y1): m.add([(-w, y, eave), (w, y, eave), (0, y, t - .03)], [(0, 1, 2)], 'lagoon')
    for s in (-1, 1): m.slope(*(((-g, b, eave - .02), (-g, f, eave - .02), (0, f, t), (0, b, t)) if s < 0 else ((g, f, eave - .02), (g, b, eave - .02), (0, b, t), (0, f, t))))
    m.ridge((0, f, t + .02), (0, b, t + .02))
    marble_rim(m, x0 - .02, x1 + .02, f, b, eave + .01, 0, o, False)
    for y, d in ((f, 1), (b, -1)): # a wreath of gold between two that rest, in the blue field
        Y = (front + .01 if d > 0 else y1 + .01); [m.rod((s * g, y, eave - .01), (0, y, t + .015), .034, None, 'pearl', 7) for s in (-1, 1)]; [m.ball(.1 * math.cos(i * math.tau / 11), Y, eave + .17 + .1 * math.sin(i * math.tau / 11), .025, 'gilt', 1, 6) for i in range(11)]; m.ball(0, Y, eave + .17, .045, 'pearl', 1, 8)
        for s in (-1, 1): m.rod((s * .22, Y, eave + .1), (s * .4, Y, eave + .055), .045, .03, 'pearl', 7); m.ball(s * .2, Y, eave + .17, .034, 'pearl', 1, 7); m.rod((s * .4, Y, eave + .05), (s * .62, Y, eave + .035), .026, .012, 'pearl', 6); finial(m, s * (g - .03), y + .02 * d, eave + .02, 1)
        finial(m, 0, y + .02 * d, t + .03, 1.6)
    for i in range(1, 7): y = f + (b - f) * i / 7; m.ball(0, y, t + .085, .033, 'gilt', 1.5, 7)
def marble_rim(m, x0, x1, y0, y1, z, rise, o, ends=True): # white stone round a roof of bronze. The glazed one has gilded edges
    if m.firing != 'EliteBronze': return
    low = z - (rise * o / ((x1 - x0) / 2) if rise else .02) - .034; mid = (x0 + x1) / 2
    for x in (x0 - o, x1 + o):
        m.box(x - .022, y0, low - .022, x + .022, y1, low + .016, 'pearl')
        if ends: [m.rod((x, y, low + .034), (mid, y, z + rise + .012), .03, None, 'pearl', 7) for y in (y0, y1)]
def finial(m, x, y, z, k): # a gilded palm leaf
    m.box(x - .035 * k, y - .03 * k, z - .02, x + .035 * k, y + .03 * k, z + .03 * k, 'pearl')
    for a in (-.9, -.45, 0, .45, .9): m.rod((x, y, z + .03 * k), (x + .1 * k * math.sin(a), y, z + .03 * k + .13 * k * math.cos(a)), .012 * k, .02 * k, 'gilt', 6)
def terrace(m, F): # rooms with a flat roof: shade of rich cloth, a couch, and plants that hang over the edge
    R = (-1.88, .16, -.98, 1.06); x0, y0, x1, y1 = R; z = .66; m.box(x0, y0, F, x1, y1, z, 'ivory'); dressed(m, R, 'lb', F, z)
    m.box(x0 - .04, y0, z, x1, y1 + .04, z + .035, 'pearl'); m.box(x0 + .05, y0 + .05, z + .035, x1, y1 - .05, z + .038, 'marbF'); z += .035
    balustrade(m, (x0 + .02, y1 - .01), (x1 - .03, y1 - .01), z); balustrade(m, (x0 + .02, y0 + .1), (x0 + .02, y1 - .01), z)
    top = z + .56; a, b, c, d = x0 + .1, y0 + .16, x1 - .1, y1 - .14
    for x in (a, c):
        for y in (b, d): m.rod((x, y, z), (x, y, top), .017, None, 'gilt', 6)
    n = 7
    for i in range(n): p, q = b - .04 + (d - b + .08) * i / n, b - .04 + (d - b + .08) * (i + 1) / n; k = 'purple' if i % 2 == 0 else 'pearl'; mid = (a + c) / 2; m.add([(a - .05, p, top - .05), (mid, p, top + .07), (c + .05, p, top - .05), (a - .05, q, top - .05), (mid, q, top + .07), (c + .05, q, top - .05), (a - .05, p, top - .11), (a - .05, q, top - .11), (c + .05, p, top - .11), (c + .05, q, top - .11)], [(0, 1, 4, 3), (1, 2, 5, 4), (6, 0, 3, 7), (2, 8, 9, 5)], k)
    m.box(a + .12, .52, z, c - .1, .74, z + .1, 'oakD'); m.box(a + .11, .51, z + .1, c - .09, .75, z + .14, 'festivalRed'); m.ball(c - .17, .63, z + .16, .055, 'gilt', .6, 8)
    for x, y in ((x0 + .1, y1 - .1), (x0 + .1, y0 + .2), (x1 - .12, y1 - .09)): m.box(x - .07, y - .06, z, x + .07, y + .06, z + .09, 'pearl'); clipped_ball(m, x, y, z + .17, .085)
    for u in (.35, .62): m.leaves(x0 + u, y1 + .03, z + .02, .07, ('vineB', 'vineA', 'vineL'), 1.3, 26, .034)
    for y in (.5, .8): m.leaves(x0 - .015, y, z + .02, .07, ('vineB', 'vineA', 'vineL'), 1.3, 26, .034)
def dressed(m, R, sides, F, z): # the outer walls of the side rooms
    for s in sides:
        w = R[2] - R[0] if s in 'fb' else R[3] - R[1]; m.on(R, s, 0, w, F, .2, 0, .012, 'lagoon'); m.on(R, s, 0, w, .2, .225, 0, .022, 'pearl'); frieze(m, R, z - .12, s, 'friezeR'); pilasters(m, R, s, .225, z - .138, .45); [tall(m, R, s, u, .28, .13, .2, 'verdigris') for u in (.225, w - .225)]
def bath(m, F): # the bath of the family, under a dome
    R = (.98, .16, 1.88, 1.06); x0, y0, x1, y1 = R; z = .66; m.box(x0, y0, F, x1, y1, z, 'ivory'); dressed(m, R, 'rb', F, z); m.box(x0, y0, z, x1 + .04, y1 + .04, z + .035, 'pearl')
    x, y, r = 1.44, .62, .4; m.cyl(x, y, z + .035, z + .15, r + .03, None, 'pearl', 24); m.cyl(x, y, z + .15, z + .175, r + .055, None, 'gilt', 24)
    for i in range(10): a = i * math.tau / 10; m.at(x + (r + .03) * math.cos(a), y + (r + .03) * math.sin(a), 0, a); m.box(-.01, -.045, z + .055, .006, .045, z + .13, 'glassD'); m.at()
    m.dome(x, y, z + .16, r, 'domeL', .82, 24); [detail.line(m, [(x + (r + .004) * math.cos(a) * math.cos(b), y + (r + .004) * math.sin(a) * math.cos(b), z + .16 + (r + .004) * .82 * math.sin(b)) for b in (i * 1.42 / 9 for i in range(10))], .013, 'pearl') for a in (i * math.tau / 10 for i in range(10))]; top = z + .16 + r * .82; m.cyl(x, y, top - .015, top + .035, .06, .045, 'pearl', 10); m.ball(x, y, top + .07, .042, 'gilt', 1.3, 8)
    m.box(1.7, .9, z, 1.82, 1.02, 1.0, 'brick'); m.box(1.68, .88, 1.0, 1.84, 1.04, 1.03, 'pearl')
def garden(m, F): # behind the hall: a second water between box, roses and cypresses, and a low wall to the street
    y0, y1 = 1.06, 1.93; m.box(-1.88, y0, F, 1.88, y1 - .04, F + .008, 'gardenSlab'); R = (-.98, .1, .98, 1.06)
    for u in (.34, .98, 1.62): tall(m, R, 'b', u, F + .05, .22, .5, 'verdigris')
    for x in (-.86, -.32, .32, .86): m.column(x, y0 + .17, F, .62, .038, 'pearl', 'pearl')
    m.box(-.95, y0, .62, .95, y0 + .22, .67, 'pearl'); balustrade(m, (-.92, y0 + .2), (.92, y0 + .2), .67, .12); [tall(m, R, 'b', u, .72, .15, .22, 'verdigris') for u in (.34, .98, 1.62)]
    pool(m, -.56, 1.48, .56, 1.7, F + .008, .05); fountain(m, 0, 1.59, F + .05, .8)
    for s in (-1, 1):
        a, b = sorted((s * .82, s * 1.7)); clipped(m, a, 1.78, b, 1.86, F, .17); clipped(m, a, 1.33, b, 1.41, F, .15); [on_ball(m, s * x, 1.6, F + .03, .13, .6, 14, .026, ('roseA', 'roseL', 'whiteF'), .2) or m.leaves(s * x, 1.6, F + .04, .12, ('leafB', 'leafA', 'leafC'), .6, 34, .03) for x in (.95, 1.26, 1.57)]
        m.at(0, 0, F); m.cypress(s * 1.76, 1.24, 1.02, .1); m.cypress(s * 1.78, 1.6, .86, .09); m.at(); statue(m, s * .7, 1.59, F, 'marble', 1.2, s)
        m.box(s * 1.9 - .035, y0 + .04, F, s * 1.9 + .035, y1 - .035, .16, 'pearl')
    m.box(-1.935, y1 - .035, F, 1.935, y1 + .035, .16, 'pearl'); [m.box(x - .05, y1 - .05, F, x + .05, y1 + .045, .24, 'pearl') or m.ball(x, y1, .28, .045, 'gilt' if abs(x) < .4 else 'pearl', 1, 8) for x in (-1.9, -.95, -.32, .32, .95, 1.9)]
    peacock(m, .74, y1 - .015, .16, 0, 1.1)


# ---------- the trial ----------
LEVELS = {1: modest, 2: town_house, 3: great, 4: lavish}
def elite(m, f, v): LEVELS[f](m, *(['EliteBronze'] if f == 4 and v else [])) # only the last level has a second roof
# name: (function, size in tiles, levels, variants). Only for a trial render: models.py must not read this before the owner has chosen.
TRIAL = {'elite': (elite, 4, [1, 2, 3, 4], 2)}

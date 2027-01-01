# What builds the great works: the brickyard, the camp of the builders, bricks and bronze in every form, and the masters on the road.
#
# The brickyard is flat and pale: rows of wet bricks in the sun, a long low roof with open sides, and behind them a square kiln without
# a chimney. So nobody takes it for the potter, who has a round kiln, a wheel and shelves with pots. Side 0 has the table of the moulder.
# The camp is cloth and rope and nothing that lasts: tents, a plan on a long table, a crane that is taken apart, one fire.
import math
from mathutils import Vector
import detail_fittings as detail
import fire
from beauty import flame
from kit import S
from people import FIGURE, body, firm, person, put
from sites import heap, ladder, logs, tiles
from sizes import TALL
from work import stand

S.update({
    'bkSand': ('#c9ad82', '#bd9f74', 8, ''), 'bkWet': ('#a87d5e', '#9a7053', 7, ''), 'bkDry': ('#d0a585', '#c49877', 7, ''), 'bkHeap': ('#8f6a4e', '#805d43', 9, ''),
    'bkA': ('#b9664a', '#a6573e', 8, ''), 'bkB': ('#a25244', '#8f4639', 8, ''), 'bkC': ('#c98563', '#ba7656', 9, ''), 'bkWall': ('#8f6a55', '#7d5a47', 10, 'brick'), 'bkRim': ('#9a745c', '#86634e', 11, ''), 'bkClayL': ('#a98a6a', '#97785a', 12, ''), 'bkSoot': ('#4f4036', '#3d312a', 9, ''),
    'bkEmber': ('#d9632a', '#b94d22', 9, 'glow'), 'bkPlank': ('#a98055', '#957048', 11, ''), 'bkPost': ('#7b5836', '#66472b', 11, ''), 'bkStraw': ('#c9a65c', '#b38f49', 14, ''), 'bkThatch': ('#a98e55', '#927844', 16, ''),
    'bkBar': ('#a8713f', '#97623a', 8, ''), 'bkBarL': ('#e2b58d', '#d09f81', 8, ''), 'bkBarD': ('#5c3229', '#4e2b24', 9, ''),
    'bkHide': ('#c2a27a', '#b0906a', 6, ''), 'bkHideD': ('#a5855f', '#947551', 6, ''), 'bkCloth': ('#ece0c4', '#dccfae', 5, ''), 'bkClothD': ('#cdbd98', '#bcab86', 6, ''), 'bkPlan': ('#f1e6cb', '#e4d4b2', 4, ''), 'bkRed': ('#a25244', '#873d33', 7, ''), 'bkStone': ('#cfc3a8', '#b9ac90', 9, ''),
})
BRICK = ('bkA', 'bkB', 'bkA', 'bkC')

# ---------- the goods ----------
def bricks(m, x, y, z=0, k=1, i=0): # three on edge, and three across them: so they stay together on a cart
    for a in range(3): m.box(x + (-.063 + .043 * a) * k, y - .052 * k, z, x + (-.026 + .043 * a) * k, y + .052 * k, z + .04 * k, BRICK[(a + i) % 4])
    for a in range(3):
        if i % 5 == 4 and a == 2: continue # one is gone from this lot
        m.box(x - .066 * k, y + (-.053 + .037 * a) * k, z + .043 * k, x + .066 * k, y + (-.021 + .037 * a) * k, z + .078 * k, BRICK[(a * 2 + i + 1) % 4])
def bar(m, x, y, z, k=1, along=True): # bronze from the smelter: short and thick, dark at its foot and bright along its back. It must not look like a plank
    for r, a, b, mt in ((1, 0, .02, 'bkBarD'), (.86, .02, .044, 'bkBar'), (.4, .044, .049, 'bkBarL')):
        w, d = .031 * r * k, (.054 if r > .5 else .044) * k; w, d = (w, d) if along else (d, w); m.box(x - w, y - d, z + a * k, x + w, y + d, z + b * k, mt)
def bronze(m, x, y, z=0, k=1, i=0): # two bars, and one or two across them
    for a in (-.035, .035): bar(m, x + a * k, y, z, k, True)
    for a in ((-.03,), (.0,), (-.033, .033), (.03,))[i % 4]: bar(m, x, y + a * k, z + .049 * k, k, False)
def thing(what): return bricks if what == 'brick' else bronze
def load(m, what): # on the donkey cart: the bed goes from x -.16 to .16, y .1 to .6, z = .19
    m.box(-.155, .1, .19, .155, .6, .2, 'straw')
    if what == 'brick':
        for i in range(6): bricks(m, -.077 + (i % 2) * .154, .18 + (i // 2) * .165, .198, 1.08, i)
        for i in range(2): bricks(m, 0, .25 + i * .18, .285, 1.05, i + 2)
    else: # it is heavy: a low load over the axle, and much straw
        for i, (x, y) in enumerate(((-.077, .2), (.077, .2), (-.077, .35), (.077, .35))): bronze(m, x, y, .2, 1.08, i)
def half(m, what): # half of it is gone
    m.box(-.155, .1, .19, .155, .6, .2, 'straw')
    if what == 'brick': [bricks(m, x, y, .198, 1.08, i) for i, (x, y) in enumerate(((-.077, .18), (.077, .18), (-.05, .34)))]
    else: [bronze(m, x, y, .2, 1.08, i) for i, (x, y) in enumerate(((-.077, .2), (.06, .24)))]
def hung(m, x, y): # bricks hang on a small board, one at each end of the yoke
    m.box(x - .085, y - .07, .128, x + .085, y + .07, .142, 'woodL'); bricks(m, x, y, .142, 1.05, 1 if x > 0 else 2)
def shouldered(q, z): # five bars on a thick pad of cloth, and no more
    q.box(.08, -.085, z - .004, .205, .085, z + .014, 'sack')
    for y in (-.036, .036): [bar(q, x, y, z + .014, .98, False) for x in (.142,)]
    bar(q, .142, 0, z + .062, .98, True)
def pile(what):
    P = {1: [(0, 0, 0)], 2: [(-.085, 0, 0), (.085, 0, 0), (0, .02, 1)], 3: [(-.16, .04, 0), (0, .06, 0), (.16, .04, 0), (-.08, -.1, 0), (.08, -.1, 0), (-.08, .03, 1), (.08, .03, 1)]}
    def draw(m, f, v): [thing(what)(m, x * .7071 - y * .7071, x * .7071 + y * .7071, h * (.085 if what == 'brick' else .102), 1.12, i) for i, (x, y, h) in enumerate(P[f])]
    return draw

# ---------- the brickyard ----------
KILN = (.14, .12, .9, .88) # its foot. The mouth looks to side 0
MOUTH = ((KILN[0] + KILN[2]) / 2, KILN[1])
SHED = (-.93, -.1, -.2, .92)
TABLE = (-.3, -.68)
BEDS = [(-.88 + .118 * i, -.5 + .105 * j) for j in range(3) for i in range(4)] + [(-.88 + .118 * i, -.86 + .105 * j) for j in range(3) for i in range(3)] # wet bricks on the grass
def wet(m, x, y, z, i): m.box(x - .045, y - .03, z, x + .045, y + .03, z + .034, 'bkWet' if i % 7 in (0, 3) else 'bkDry')
def kiln_(m):
    x0, y0, x1, y1 = KILN; o = .07; cx, cy = MOUTH
    m.add([(x0 - o, y0 - o, 0), (x1 + o, y0 - o, 0), (x1 + o, y1 + o, 0), (x0 - o, y1 + o, 0), (x0, y0, .64), (x1, y0, .64), (x1, y1, .64), (x0, y1, .64)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'bkWall')
    for a in ((x0 - .02, y0 - .02, x1 + .02, y0 + .07), (x0 - .02, y1 - .07, x1 + .02, y1 + .02), (x0 - .02, y0 + .07, x0 + .07, y1 - .07), (x1 - .07, y0 + .07, x1 + .02, y1 - .07)): m.box(a[0], a[1], .6, a[2], a[3], .7, 'bkRim')
    m.box(x0 + .06, y0 + .06, .6, x1 - .06, y1 - .06, .655, 'bkSoot')
    # Old roof tiles cover the lot that burns, with gaps for the smoke.
    for i in range(5):
        for j in range(5):
            if (i * 3 + j) % 7 == 5: continue
            x, y = x0 + .14 + i * .12, y0 + .13 + j * .125; m.box(x - .054, y - .055, .66 + .012 * ((i + j) % 2), x + .054, y + .055, .69 + .012 * ((i + j) % 2), 'bkSoot' if (i * 3 + j * 5) % 11 == 0 else ('tileB', 'bkClayL', 'tileC', 'bkRim', 'bkClayL')[(i * 2 + j) % 5])
    # The mouth, with a short tunnel where the wood goes in, black from thirty lots.
    for s in (-1, 1): m.box(cx + s * .15 - .035, cy - .3, 0, cx + s * .15 + .035, cy, .3, 'bkRim')
    m.box(cx - .19, cy - .31, .3, cx + .19, cy + .02, .37, 'bkWall'); m.box(cx - .115, cy - .05, 0, cx + .115, cy - .04, .3, 'dark'); m.box(cx - .15, cy - .56, .008, cx + .15, cy - .3, .013, 'bkSoot')
    for z in (.2, .42): m.box(x1 + .02, .3, z, x1 + .05 - z * .03, .7, z + .03, 'bkPost') # it cracks with the heat, so beams hold it
    for a, b, c, d in ((x0 - .05, .3, .1, .34), (cx - .2, y0 - .075, .36, .26), (x1 - .2, y0 - .055, .2, .2)): m.box(a, b, c, a + (.02 if a < x0 else .16), b + (.3 if a < x0 else .03), c + d, 'bkClayL') # clay over old cracks
    ladder(m, (x0 - .16, .62, 0), (x0 - .0, .62, .72))
def shed(m, full): # a long roof on posts, open on all sides, so that the wind goes through
    x0, y0, x1, y1 = SHED
    for j in range(4):
        x = x0 + .12 + j * .15; m.box(x - .05, y0 + .05, 0, x + .05, y1 - .05, .012, 'bkPlank')
        for h in range(3):
            for i in range(9): # on edge, a finger apart, each row the other way
                if (full and (h < 2 or j < 2)) or (not full and h == 0 and j == 3 and i > 4): y = y0 + .1 + i * .1; m.box(x - .042, y - .018, .014 + h * .07, x + .042, y + .018, .078 + h * .07, 'bkDry' if (i + j + h) % 5 else 'bkWet')
    for x, h in ((x0 + .02, .62), (x1 - .02, .42)): [m.rod((x, y0 + .03 + i * (y1 - y0 - .06) / 3, 0), (x, y0 + .03 + i * (y1 - y0 - .06) / 3, h), .02, .017, 'bkPost', 6) for i in range(4)]; m.rod((x, y0 - .02, h), (x, y1 + .02, h), .018, None, 'bkPost', 6)
    m.slope((x1 + .1, y0 - .06, .39), (x1 + .1, y1 + .06, .39), (x0 - .05, y1 + .06, .66), (x0 - .05, y0 - .06, .66))
def moulder_table(m):
    x, y = TABLE; [m.rod((x + a, y + b, 0), (x + a, y + b, .24), .017, None, 'bkPost', 5) for a in (-.19, .19) for b in (-.075, .075)]; m.box(x - .23, y - .11, .24, x + .23, y + .11, .265, 'bkPlank')
    m.ball(x + .13, y + .01, .28, .065, 'bkWet', .7, 9); m.box(x - .19, y - .06, .265, x - .06, y - .045, .3, 'woodL'); m.box(x - .19, y + .035, .265, x - .06, y + .05, .3, 'woodL'); m.box(x - .195, y - .06, .265, x - .18, y + .05, .3, 'woodL'); m.box(x - .07, y - .06, .265, x - .055, y + .05, .3, 'woodL') # the mould, a frame without a bottom
def brickyard(m, f, v): # f: 1 from March to October, 2 in the cold months, when nothing dries
    m.r.seed(9); m.ground(2, 'earth', .03); m.box(-.95, -.94, .001, -.02, -.24, .006, 'bkSand'); summer = f < 2; kiln_(m); shed(m, summer); moulder_table(m)
    if summer:
        for i, (x, y) in enumerate(BEDS): wet(m, x, y, .007, i)
    else: # straw over the last lot and over the clay
        m.box(-.93, -.55, .007, -.46, -.2, .05, 'bkThatch'); [m.ball(-.9 + .22 * i, -.52 + .28 * (i % 2), .055, .035, 'stone', .7, 6) for i in range(3)]
    heap(m, -.06, -.36, .17, .17, 'bkHeap')
    if not summer: m.turn(-.06, -.36, .02, [(.185, 0), (.15, .08), (.07, .17), (.01, .2)], 'bkThatch', 11)
    m.turn(.06, -.86, 0, [(.075, 0), (.095, .11), (.085, .11)], 'bkPost', 11); m.cyl(.06, -.86, .09, .1, .08, None, 'waterS' if summer else 'stone', 11)
    logs(m, .74, -.5, .22, 7, 'x', 'bark', .027) # wood for the fire, short and thin
    for i in range(4 if summer else 6): bricks(m, .38 + .16 * (i % 3), -.86 + .13 * (i // 3), .0, 1.15, i); i < 3 and bricks(m, .38 + .16 * i, -.86, .09, 1.15, i + 1) # what is ready stands at the street
    tiles(m, .84, -.72, 3)
def on_yard(m): m.r.seed(8); brickyard(m, 1, 0)
def brickyard_fire(m, f, v): # the mouth, and the glow between the tiles on top: that one shows from all four sides
    on_yard(m); m.cover(); cx, cy = MOUTH; k = (1, 1.25, .85)[f - 1]
    m.box(cx - .1, cy - .06, .014, cx + .1, cy - .052, .2 * k, 'fire'); flame(m, cx - .03, cy - .1, .02, 1.5 * k); flame(m, cx + .05, cy - .13, .02, 1.1 / k)
    for i in range(5):
        for j in range(5):
            if (i * 3 + j) % 7 == 5: x, y = KILN[0] + .14 + i * .12, KILN[1] + .13 + j * .125; m.box(x - .05, y - .05, .656, x + .05, y + .05, .662 + .004 * ((i + j + f) % 3), 'bkEmber' if (i + f) % 3 else 'fire')
def brickyard_cover(m, f, v): # the player stopped the work: straw over the rows, a cloth over the table
    on_yard(m); m.cover('lit'); x, y = TABLE; m.box(x - .25, y - .13, .21, x + .25, y + .13, .35, 'bkClothD'); m.box(x - .2, y - .08, .35, x + .2, y + .08, .365, 'bkCloth')
    m.box(-.94, -.56, .007, -.44, -.2, .055, 'bkThatch'); m.box(-.94, -.9, .007, -.56, -.6, .055, 'bkThatch'); [m.ball(a, b, .06, .034, 'stone', .7, 6) for a, b in ((-.9, -.52), (-.5, -.24), (-.6, -.64))]
def moulder(m, i): # he throws a lump into the frame, strikes it off, lifts the frame, and there it lies
    z = (.3, .36, .27, .268, .3, .285)[i]; y = (-.12, -.09, -.16, -.17, -.15, -.13)[i]; w = (.07, .05, .075, .055, .075, .08)[i]
    P = stand((-w, y, z), (w, y - (.03 if i == 3 else 0), z), (.2, .06, .3, .34, .16, .14)[i], (0, .05, 0, .12, 0, 0)[i], (0, .012, .186), nod=(.4, .3, .5, .5, .42, .4)[i])
    B = body(m, P, tunic='sack', skin='skinD', belt='leather', hem='bankL', hair='hair', apron='cream2', actor='kiln_work')
    if i == 1: h = (B['left'] + B['right']) / 2; m.ball(h.x, h.y, h.z + .02, .045, 'bkWet', .85, 8)
def turner(m, i): # a girl turns the bricks of yesterday on their edge, one after the other
    a = (0, .5, 1, .8, .4, .1)[i]; H = [(-.05 + .02 * a, -.17, .05 + .05 * a), (.05 + .02 * a, -.165, .05 + .06 * a)]
    body(m, dict(hip=(0, .045, .1), lean=.55, nod=.45, feet=((-.07, -.06, 0), (.07, .03, 0)), hands=H, elbows=((-1, .1, 0), (1, .1, 0))), tunic='ochre', long=True, belt='wine', hem='cream', head='bun', hair='hairR', skin='skin', actor='kiln_work')
    m.box(-.045 + .02 * a, -.2, .01 + .045 * a, .045 + .02 * a, -.175 - .02 * (1 - a), .045 + .06 * a, 'bkDry')
def brickyard_work(m, f, v):
    on_yard(m); m.cover('lit'); i = f - 1; x, y = TABLE; put(m, lambda q, p=0: moulder(q, i), x - .1, y + .26, .008, 0); put(m, lambda q, p=0: turner(q, (i + 2) % 6), -.68, -.05, .008, 0)

# ---------- the camp of the builders ----------
TENTS = ((-1.02, .9, .0, .4, .46, .8), (-.1, 1.0, .06, .36, .42, .72), (.86, .98, -.05, .36, .42, .7))
PLAN = (-.66, -.62)
FIRE = (.24, -.02)
def tent(m, x, y, rot, w, d, h, shut): # leather over a ridge pole. Shut when nobody lives there
    m.at(x, y, .012, rot)
    for s in (-1, 1):
        k = 8; Q = lambda i, t: (s * (w * (1 - t) - .04 * math.sin(math.pi * t)), -d + 2 * d * i / k, h * t - .035 * math.sin(math.pi * i / k) * t)
        for i in range(k):
            for a, b in ((0, .34), (.34, .7), (.7, 1)): m.add([Q(i, a), Q(i + 1, a), Q(i + 1, b), Q(i, b)], [(0, 1, 2, 3)], 'bkHideD' if (a == .34 and i % 3 == 1) else 'bkHide')
        m.rod(Q(0, 0), (0, -d - .01, h + .08), .015, None, 'bkPost', 5); m.rod(Q(k, 0), (0, d + .01, h + .08), .015, None, 'bkPost', 5)
        for y_ in (-d, 0, d): m.rod((s * w * .5, y_, h * .5), (s * (w + .14), y_, 0), .006, None, 'rope', 4); m.rod((s * (w + .14), y_, 0), (s * (w + .16), y_, .06), .012, None, 'bkPlank', 5)
        inner = 0 if shut else w * .45; m.add([(s * w, -d - .004, 0), (s * inner, -d - .004 - (0 if shut else .1), 0), (0, -d - .004, h)], [(0, 1, 2)], 'bkHideD')
    m.add([(-w, d, 0), (w, d, 0), (0, d, h)], [(0, 1, 2)], 'bkHideD'); shut or m.box(-w * .7, -d + .1, .0, w * .7, d - .1, .03, 'straw'); m.at()
def plan_table(m, on):
    x, y = PLAN; [m.rod((x + a, y + b, 0), (x + a, y + b, .32), .02, None, 'bkPost', 6) for a in (-.5, .5) for b in (-.16, .16)]; m.box(x - .58, y - .22, .32, x + .58, y + .22, .35, 'bkPlank')
    for a, b in ((-.62, -.3), (.62, -.3), (-.62, .3), (.62, .3)): m.rod((x + a, y + b, 0), (x + a, y + b, 1.08 + (b > 0) * .1), .018, None, 'bkPost', 6)
    if not on: # the cloth is rolled up on its pole
        m.rod((x - .64, y + .3, 1.17), (x + .64, y + .3, 1.17), .045, None, 'bkCloth', 9); return
    m.box(x - .42, y - .16, .35, x + .2, y + .16, .356, 'bkPlan')
    for a, b, c, d in ((-.36, -.12, .14, -.107), (-.36, .1, .14, .113), (-.36, -.12, -.347, .113), (.127, -.12, .14, .113), (-.2, -.04, .02, -.027), (-.2, .03, .02, .043), (-.21, -.04, -.197, .043), (.01, -.04, .023, .043)): m.box(x + a, y + b, .356, x + c, y + d, .359, 'bkRed')
    m.ball(x - .39, y + .12, .37, .03, 'stone', .8, 6); m.rod((x + .3, y - .13, .36), (x + .46, y + .12, .36), .014, None, 'bronzeL', 6); m.jar(x + .4, y - .1, .35, .8, 'clay'); n = 8
    for i in range(n): p, q = x - .66 + 1.32 * i / n, x - .66 + 1.32 * (i + 1) / n; k = lambda t: .05 * math.sin((t - x + .66) / 1.32 * math.pi); m.add([(p, y - .34, 1.08 - k(p)), (q, y - .34, 1.08 - k(q)), (q, y + .34, 1.18 - k(q)), (p, y + .34, 1.18 - k(p))], [(0, 1, 2, 3)], 'bkCloth' if i % 4 else 'bkClothD')
def crane_parts(m): # two legs, the great wheel on its blocks, and the rope
    for i, b in enumerate((-1.3, -1.17)): m.rod((-.3, b, .055), (1.3, b + .04 * i, .05), .048, .038, 'bkPlank', 8)
    c = (1.05, -.18, .47); r = .43; A = lambda g, s, k=1: (c[0] + s * .9, c[1] + math.cos(g) * r * k, c[2] + math.sin(g) * r * k + s * .1); n = 16
    for i in range(n):
        g, h = i * math.tau / n, (i + 1) * math.tau / n; [m.rod(A(g, s), A(h, s), .022, None, 'woodL', 5) for s in (-.1, .1)]; m.rod(A(g, -.1), A(g, .1), .015, None, 'bkPlank', 5)
        if i < 8 and i % 2 == 0: [m.rod(A(g, s), A(g + math.pi, s), .015, None, 'bkPlank', 5) for s in (-.1, .1)]
    m.rod((c[0] - .24, c[1], c[2] - .02), (c[0] + .24, c[1], c[2] + .02), .032, None, 'bkPost', 8); [m.box(c[0] - .15, c[1] + b - .055, 0, c[0] + .15, c[1] + b + .055, .09, 'bkPost') for b in (-.28, .28)]; m.rod((c[0] + .13, c[1] + .1, .7), (c[0] + .38, c[1] + .18, 0), .018, None, 'bkPost', 6)
    detail.coil(m, .42, -.86, .012, .13); m.box(.62, -.95, .012, .78, -.84, .13, 'bkPost'); m.rod((.6, -.9, .1), (.8, -.9, .1), .037, None, 'bronzeL', 9)
def camp(m, f, v): # f: 1 nobody has work, 2 they live there
    on = f > 1; m.r.seed(9); m.ground(3, 'earth', .06); [tent(m, *t, not on) for t in TENTS]; plan_table(m, on); crane_parts(m); x, y = FIRE
    m.cyl(x, y, .008, .016, .16, None, 'bkSoot' if on else 'stone2', 14); [m.turn(x + .155 * math.cos(a), y + .155 * math.sin(a), 0, [(.034, 0), (.038, .03), (.02, .05)], 'stone', 6) for a in (i * math.tau / 9 for i in range(9))]
    if on:
        [m.rod((x + .21 * math.cos(a), y + .21 * math.sin(a), 0), (x, y, .54), .012, None, 'bkPost', 5) for a in (.4, 2.5, 4.6)]; m.rod((x, y, .52), (x, y, .33), .005, None, 'dark', 4); m.turn(x, y, .19, [(.05, 0), (.085, .05), (.075, .13), (.085, .14)], 'soot', 11)
        logs(m, .5, .12, .3, 6, 'y', 'bark', .027); m.jar(-.12, .1, 0, 1.3); m.jar(-.24, .02, 0, 1.1, 'samian'); [m.sack(a, b, 0, c) for a, b, c in ((1.26, .42, 1.35), (1.13, .36, 1.2), (1.27, .3, 1.15))]; m.basket(.98, .34, 0, 1.2, 'beans')
        for q, c in ((-1, 'blue'), (0, 'white'), (1, 'wine')): m.add([(-.62 + q * .13 - .05, .36, .62), (-.62 + q * .13 + .05, .36, .62), (-.62 + q * .13 + .055, .36, .42), (-.62 + q * .13 - .055, .36, .42)], [(0, 1, 2, 3)], c) # washing between the first tent and a pole
        m.rod((-.86, .36, .64), (-.4, .36, .62), .005, None, 'rope', 4); m.rod((-.4, .36, 0), (-.4, .36, .64), .014, None, 'bkPost', 5); m.rod((-.86, .36, 0), (-.86, .36, .66), .014, None, 'bkPost', 5)
        m.box(-1.38, -.3, 0, -1.08, -.02, .2, 'bkStone'); m.box(-1.36, -.28, .2, -1.22, -.04, .24, 'bkStone'); [m.box(-1.0 + a, -.2 + b, .008, -.97 + a, -.17 + b, .018, 'bkStone') for a, b in ((0, 0), (.06, .05), (-.02, .1), (.08, -.05))] # a stone that is half cut, and its chips
    for i in range(5): m.rod((-1.36 + .05 * i, -1.32, 0), (-1.4 + .05 * i, -1.22, .95), .01, None, 'bkRed' if i % 2 else 'white', 5) # the rods of the surveyor
    m.box(-1.0, -1.34, 0, -.62, -1.14, .16, 'bkPost'); m.box(-1.02, -1.36, .16, -.6, -1.12, .19, 'bkPlank'); m.box(-.84, -1.365, .1, -.78, -1.36, .16, 'bronzeL') # the box with the tools has a lock
def in_camp(m): m.r.seed(8); camp(m, 2, 0)
def camp_fire(m, f, v): in_camp(m); m.cover(); x, y = FIRE; k = (1, 1.25, .85)[f - 1]; flame(m, x - .02, y, .02, 1.5 * k); flame(m, x + .05, y + .03, .02, 1.2 / k); flame(m, x + .01, y - .06, .02, k)
def cook(m, i): # she stirs, and tastes once
    g = i * math.tau / 6; h = (.04 * math.cos(g), -.2 + .025 * math.sin(g), .31) if i < 5 else (.0, -.1, .36)
    P = stand((-.06, -.09, .22), h, .16 if i < 5 else 0, 0, (0, .014, .186), nod=.3 if i < 5 else .05); B = body(m, P, tunic='wine', long=True, belt='cream', hem='cream', head='bun', hair='hair', skin='skinD', apron='cream2'); q = B['right']; m.rod(q, q + Vector((0, -.05, -.1)) if i < 5 else q + Vector((0, -.03, .02)), .008, None, 'woodL', 5)
def master(m, i, who): # two masters over the plan. One points at a wall, the other is not sure
    if who: P = stand((-.05, -.1, .27), ((.08, -.17, .29), (.03, -.18, .29), (-.02, -.18, .29), (-.02, -.17, .3), (.04, -.16, .3), (.09, -.15, .3))[i], .3, -.1, (0, .012, .186), nod=.42); body(m, P, tunic='cream', long=True, mantle='ochre', belt='leather', hem='wine', hair='hairG', beard=True, skin='skinL')
    else: P = stand((-.05, -.08, .2), ((.045, -.09, .33), (.045, -.09, .33), (.05, -.1, .35), (.04, -.09, .34), (.06, -.12, .27), (.05, -.09, .32))[i], (.08, .1, .14, .02, .1, .08)[i], .1, (0, .012, .186), nod=(.3, .34, .4, .1, .3, .34)[i]); body(m, P, tunic='blue', belt='wine', hem='cream', hair='hair', head='cap', skin='skin')
def cutter(m, i): # one of the builders squares a block
    z = (.36, .43, .3, .26, .27, .32)[i]; P = stand((-.02, -.16, .25), (.05, -.13 + .02 * (z > .35), z), .26, 0, (0, .012, .18), nod=.4); B = body(m, P, tunic='sack', skin='skinD', belt='leather', hem='ochre', head='hat', apron='leather'); a, b = B['left'], B['right']; m.rod(a + Vector((0, 0, .03)), a + Vector((0, -.01, -.045)), .007, .004, 'steel', 5); m.rod(b, b + Vector((-.03, -.04, .015)), .007, None, 'woodL', 5); m.box(b.x - .055, b.y - .06, b.z - .005, b.x - .015, b.y - .025, b.z + .035, 'steel')
def camp_work(m, f, v):
    in_camp(m); m.cover('lit'); i = f - 1; x, y = PLAN
    put(m, lambda q, p=0: cook(q, i), FIRE[0] - .05, FIRE[1] + .3, .008, 0); put(m, lambda q, p=0: master(q, i, 1), x - .22, y + .42, .008, 0); put(m, lambda q, p=0: master(q, i, 0), x + .2, y + .42, .008, .3); put(m, lambda q, p=0: cutter(q, i), -1.2, .12, .008, 0)
def camp_sleep(m, f, v): # at night: soles look out of the tents, and one who cannot sleep sits at the fire
    in_camp(m); m.cover()
    for k, (x, y, rot, w, d, h) in enumerate(TENTS):
        m.at(x, y, .012, rot)
        for s in (-1, 1):
            if k == 2 and s > 0: continue
            q = s * w * .32; m.box(q - .09, -d - .0, .03, q + .09, d - .2, .1, ('drab', 'blue', 'wine', 'ochre')[(k * 2 + (s > 0)) % 4]); [m.ball(q + a, -d - .03, .062, .026, 'skin' if s > 0 else 'skinD', 1.3, 7) for a in (-.035, .035)]
        m.at()
    P = dict(hip=(0, .03, .1), lean=.3, nod=(.3, .42)[f - 1], feet=((-.05, -.11, 0), (.05, -.1, 0)), hands=[(-.02, -.12, .15), (.02, -.12, .155)], elbows=((-1, 0, -.3), (1, 0, -.3))); put(m, lambda q, p=0: body(q, P, tunic='green', skin='skin', belt='leather', hem='cream', mantle='drab'), FIRE[0] + .02, FIRE[1] + .36, .008, 0)

# ---------- the masters on the road ----------
def masters(m, p): # one leads a mule with the box of tools, the long rods and the rolled plan. The other has walked this road before
    from animals import MULE, lead, quadruped
    at = -.1; put(m, quadruped, y=at, k=MULE.height, stock=MULE, p=p, moves=True, coat='fur', dark='furL', blanket='wine'); bob = .006 * math.cos(math.tau * 2 * p); z, y = .37 + bob, at + .15
    for s in (-1, 1): a, b = sorted((s * .085, s * .2)); m.box(a, y - .14, z - .1, b, y + .14, z + .06, 'bkPost'); m.box(a - .006, y - .146, z + .06, b + .006, y + .146, z + .08, 'bkPlank'); m.box(a - .004, y - .02, z - .1, b + .004, y + .02, z + .084, 'bronzeL')
    for k in range(4): x = -.045 + .03 * k; m.rod((x, y - .5, z + .13), (x, y + .34, z + .16), .0095, None, 'bkRed' if k % 2 else 'white', 5)
    m.rod((0, y - .16, z + .2), (0, y + .16, z + .205), .042, None, 'bkPlan', 9); [m.rod((0, y + e, z + .202), (0, y + e + .014, z + .202), .045, None, 'wine', 9) for e in (-.08, .07)]
    lead(m, p, -.25, -.5, MULE, at, tunic='blue', skin='skin', head='cap', belt='wine', hem='cream')
    def old(q):
        h = person(q, (p + .3) % 1, pace=2, arms='tool', tunic='cream', long=True, mantle='ochre', hair='hairG', beard=True, skin='skinL', belt='leather', hem='wine')['right']; q.rod((h.x, h.y - .02, .012), h, .0105, None, 'woodL', 6); q.rod(h, (h.x + .008, h.y + .014, .46), .0105, None, 'woodL', 6)
    put(m, old, .3, .26, 0, 0, 1)

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'brickyard': (brickyard, 2, [1, 2], 1), 'brickyard_fire': (brickyard_fire, 2, [1, 2, 3], 1), 'brickyard_work': (brickyard_work, 2, range(1, 7), 1), 'brickyard_cover': (brickyard_cover, 2, [1], 1), 'brickyard_burns': (fire.burns(brickyard), 2, [1], fire.FLAMES),
    'camp': (camp, 3, [1, 2], 1), 'camp_fire': (camp_fire, 3, [1, 2, 3], 1), 'camp_work': (camp_work, 3, range(1, 7), 1), 'camp_sleep': (camp_sleep, 3, [1, 2], 1),
    'pile_brick': (pile('brick'), 1, [1, 2, 3], 1), 'pile_bronze': (pile('bronze'), 1, [1, 2, 3], 1),
}
ONE_SIDE = {'pile_brick', 'pile_bronze'}
NO_SHADE = {'brickyard_fire', 'brickyard_work', 'brickyard_cover', 'camp_fire', 'camp_work', 'camp_sleep'}
FIGURES = {'masters': masters}
FRAMES = {}

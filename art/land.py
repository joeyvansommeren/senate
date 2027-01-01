# The gate, the wheat field and the heaps of goods. Plants and rocks are in plants.py.
import math
from kit import S
import roof_families
import packed
from woodland import litter, spray
import public_street as street
import detail_fittings as detail

def gate(m, f, v): # half of the arch, v = 0 or 1; the street runs along x, one tile wide
    s = -1 if v == 0 else 1; y0, y1 = (-.5, -.36) if v == 0 else (.36, .5); m.box(-.17, y0 - (.1 if v == 0 else 0), 0, .17, y1 + (0 if v == 0 else .1), 1.3, 'stone'); m.box(-.2, y0 - (.12 if v == 0 else .004), 0, .2, y1 + (.004 if v == 0 else .12), .1, 'stone2'); r = .36
    for i in range(6):
        a, b = math.pi / 2 * i / 6, math.pi / 2 * (i + 1) / 6; Y = lambda t: s * r * math.cos(t); Z = lambda t: .72 + r * math.sin(t)
        m.add([(x, *q) for x in (-.17, .17) for q in ((Y(a), Z(a)), (Y(b), Z(b)), (Y(b), 1.3), (Y(a), 1.3))], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (2, 6, 7, 3)], 'stone'); m.add([(x, *q) for x in (-.185, .185) for q in ((Y(a), Z(a)), (Y(b), Z(b)), (Y(b) * 1.14, .72 + r * 1.14 * math.sin(b)), (Y(a) * 1.14, .72 + r * 1.14 * math.sin(a)))], [(0, 1, 2, 3), (4, 7, 6, 5)], 'marble')
    m.box(-.23, 0, 1.3, .23, s * .64, 1.36, 'trim'); m.box(-.17, 0, 1.36, .17, s * .6, 1.6, 'stone'); m.box(-.22, 0, 1.6, .22, s * .64, 1.65, 'trim'); m.box(-.176, s*.004, 1.4, .176, s * .4, 1.55, 'red'); m.ball(0, s * .5, 1.72, .07, 'bronze', 1, 8)
    street.gate(m, s)

# ---- the wheat field: rows run along x and fill the whole square, so that farms side by side read as one field ----
ROWS = 15; GAP = 3 / ROWS
def shed(m, x, y): # the only thing that stands on the field, at the back edge
    R = (x - .27, y - .2, x + .27, y + .2); h = .3; m.box(R[0] - .1, R[1] - .16, 0, R[2] + .1, R[3] + .08, .014, 'earth'); m.box(*R[:2], 0, *R[2:], h, 'daub'); m.box(R[0] - .01, R[1] - .01, 0, R[2] + .01, R[3] + .01, .06, 'stone2'); m.thatch(*R, h, .22, 'x', 'daub', .07, layers=4); m.on(R, 'f', .18, .36, 0, .24, 0, .012, 'dark'); m.on(R, 'f', .16, .2, 0, .25, 0, .02, 'wood'); m.rod((R[2] + .05, R[1] - .06, 0), (R[2] + .02, R[1] + .02, .3), .009, None, 'woodL', 5); m.box(R[2] + .02, R[1] - .09, 0, R[2] + .08, R[1] - .06, .05, 'iron')

    # A bound ridge and a dark return under the reed. None of the extra
    # fittings draw random numbers: the rows and sheaves stay put.
    for sign in (-1, 1):
        m.rod((x-.335,y+sign*.26,.214), (x+.335,y+sign*.26,.214), .024, m='woodD', n=7)
        for u in (-.269,-.093,.093,.269):
            m.rod((x+u,y+sign*.26,.253), (x+u,y,.557), .017, .011, 'wheatL', 6)
        roof_families.finish(m, (x-.34*sign, y+.27*sign, .223), (x+.34*sign, y+.27*sign, .223),
                             (x+.34*sign, y, .52), (x-.34*sign, y, .52), 'Straw')
    m.rod((x-.341,y,.542), (x+.341,y,.542), .036, m='reed', n=8)
    for u in (-.26, 0, .26):
        m.rod((x+u-.014,y,.542), (x+u+.014,y,.542), .04, m='rope', n=7)
    m.box(x-.126,y-.241,.22,x+.124,y-.202,.255,'woodD')
    m.box(x-.116,y-.315,.014,x+.123,y-.2,.042,'stone2')
    m.box(x-.116,y-.32,.034,x+.123,y-.308,.047,'cream2')
    # Keep the threshold clear. Thatch gathers under the eaves and at the back.
    for d in (-1, 1):
        spray(m, x+d*.297, y+.143, .014, .12, ('sproutD', 'dryStem', 'straw'))
        litter(m, x+d*.282, y+.04, .094, 7*d, ('straw', 'dryStem', 'soilL'), .018, 8)
        m.box(x-.126, y+d*.2-.012, .12, x-.084, y+d*.2+.012, .204, 'woodD')
        m.box(x-.149, y+d*.2-.02, .108, x-.065, y+d*.2+.02, .127, 'woodL')
        for i in range(5):
            u = x-.248+i*.121
            m.rod((u, y, .525), (u, y+d*.27, .293), .009, .007, 'reedD', 4)
    m.rod((x-.32, y, .53), (x+.32, y, .53), .021, None, 'reed', 6)
    # A winnowing fork hangs on two pegs on the sun wall. A folded cloth
    # covers the water jar at the far end, clear of the door and the plough.
    for side in (-1, 1):
        m.box(x+side*.267, y-.116, .106, x+side*.301, y-.081, .198, 'woodD')
        m.rod((x+side*.298, y-.153, .156), (x+side*.298, y+.129, .147), .014, None, 'woodL', 6)
        for j in (-1, 0, 1):
            m.rod((x+side*.298, y-.099, .155), (x+side*.303, y-.183, .157+.046*j),
                  .012, .006, 'woodL', 4)
    m.jar(x-.231, y-.276, .013, 1.04, 'clay')
    m.cyl(x-.231, y-.276, .153, .171, .049, None, 'blue', 9)
    m.box(x-.28, y-.332, .103, x-.212, y-.316, .16, 'blue')
    m.box(x-.28, y-.335, .119, x-.212, y-.332, .133, 'white')
    for j in range(3):
        m.box(x-.195+.083*j, y-.214, .262, x-.154+.083*j, y-.207, .284, 'red')


def bunch(m, x, y, h, lean, mats, k=4, w=.011, spread=.03): # a few stalks from one root
    h *= 1 + .14*math.sin(x*8+y*4)
    for i in range(k): a = m.r.uniform(0, 6.3); q = m.r.uniform(.3, 1) * spread; g = h * m.r.uniform(.82, 1.12); m.rod((x, y + q * math.sin(a) * .4, 0), (x + q * math.cos(a) * 1.6 + lean * g, y + q * math.sin(a), g), w, w * .45, m.r.choice(mats), 4)

def sheaves(m, x, y): # bound wheat, three bundles leaning together with the ears up
    for i in range(3):
        a = i * 2.094 + .5 + x; c, q = math.cos(a), math.sin(a); foot, tie, top = (x + .095 * c, y + .095 * q, 0), (x + .04 * c, y + .04 * q, .15), (x + .02 * c, y + .02 * q, .22); m.rod(foot, tie, .058, .036, 'wheat', 8); m.rod(tie, top, .036, .06, 'wheatL', 8); m.rod((tie[0], tie[1], .14), (tie[0], tie[1], .155), .04, None, 'wheatD', 8)
        for k in range(7): g = k * .9 + i; m.rod((top[0] + .03 * math.cos(g), top[1] + .03 * math.sin(g), .21), (top[0] + .062 * math.cos(g), top[1] + .062 * math.sin(g), .22 + m.r.uniform(.03, .065)), .02, .007, 'wheatL', 4)

S.update({'dusty': ('#c9a877', '#bf9c6b', 6, ''), 'crackD': ('#6d5740', '#5d4a36', 9, '')})
def farm_dry(m, f, v): # on the stubble in the heat: pale dust and long cracks
    m.r.seed(11); farm(m, 4, 0); m.cover(); m.r.seed(8) # the seed of the stubble itself, so that no crack lies on a sheaf
    for r in range(ROWS): # dust fills most of the furrows, so that the whole field is pale
        y = -1.5 + (r + .5) * GAP; x = -1.5
        while x < 1.45:
            X = min(1.5, x + m.r.uniform(.35, 1.1)); abs(x + .98) < .5 and y > .8 or m.box(x, y - .064, .018, X, y + .064, .0215, 'dusty'); x = X + m.r.uniform(.03, .22)
    def crack(x, y, a, n, w):
        for i in range(n):
            q = a + m.r.uniform(-.55, .55); d = m.r.uniform(.13, .2); X, Y = x + d * math.cos(q), y + d * math.sin(q)
            if abs(X) > 1.44 or abs(Y) > 1.44 or (X < -.55 and Y > .8): return
            c, s = -math.sin(q) * w, math.cos(q) * w; m.add([(x - c, y - s, .025), (x + c, y + s, .025), (X + c * .85, Y + s * .85, .025), (X - c * .85, Y - s * .85, .025)], [(0, 3, 2, 1)], 'crackD'); w *= .93
            if i % 3 == 1: crack(X, Y, q + m.r.choice((-1.1, 1.1)), 2, w * .8)
            x, y = X, Y
    crack(-1.4, -.95, .25, 13, .024); crack(1.35, -.6, 2.6, 12, .024); crack(-.4, 1.0, -.5, 9, .02)
def farm(m, f, v): # f: 1 ploughed, 2 green, 3 gold, 4 stubble
    H = (-.98, 1.24); m.box(-1.5, -1.5, -.004, 1.5, 1.5, .006, ('soil', 'soil', 'soilD', 'stubble')[f - 1]); shed(m, *H)
    free = lambda x, y, d=.0: abs(x - H[0]) > .4 - d or y < H[1] - .4 + d
    for r in range(ROWS):
        y = -1.5 + (r + .5) * GAP; parts = [(-1.5, 1.5)] if free(H[0], y) else [(-1.5, H[0] - .4), (H[0] + .4, 1.5)]
        for x0, x1 in parts:
            n = max(1, round((x1 - x0) / .1)); X = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
            hi, w, mt = ((.062, .085, ('soilL', 'soilL')), (.05, .055, ('sproutD', 'sproutD')), (.135, .074, ('wheat', 'wheatD')), (.018, .06, ('soilL', 'stubble')))[f - 1]
            Z = [hi * m.r.uniform(*((.8, 1.12) if f == 1 else (.82, 1.15))) for _ in X]; D = [0 if i in (0, n) else m.r.uniform(-.008, .008) * (1.6 if f == 1 else 1) for i in range(n + 1)]; V = [q for x, z, d in zip(X, Z, D) for q in ((x, y + d - w, .004), (x, y + d - w * .3, z), (x, y + d + w * .3, z), (x, y + d + w, .004))]
            for i in range(n): m.add(V[i * 4:i * 4 + 8], [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)], mt[0] if m.r.random() < .72 else mt[1])
            m.add(V[:4], [(0, 1, 2, 3)], mt[1]); m.add(V[-4:], [(3, 2, 1, 0)], mt[1])
            k = max(1, round((x1 - x0) / (0, .036, .038, .05)[f - 1])) if f > 1 else 0
            for i in range(k):
                x = x0 + (x1 - x0) * (i + .5) / k + m.r.uniform(-.01, .01); d = m.r.uniform(-.012, .012)
                if f == 2: bunch(m, x, y + d * .6, .105, .12, ('sprout', 'sproutL', 'sproutL'), 4, .014, .028)
                if f == 3:
                    wave = math.sin(7*x + 5*y)
                    for q in (-.035, .025): g = .17 * m.r.uniform(.9, 1.1) + .022*wave; t = x + m.r.uniform(-.015, .015); m.rod((t, y + q, .08), (t + .02, y + q - .006, g), .013, .016, 'wheat', 5); m.rod((t + .02, y + q - .006, g), (t + .05, y + q - .014, g + .045), .019, .007, 'wheatL' if m.r.random() < .75 else 'wheat', 5)
                if f == 4 and i % 2 == r % 2: bunch(m, x, y + d, .045, 0, ('straw', 'wheat'), 3, .009, .025)
            if f in (1, 4) and r % 3 != 1 and x1-x0 > .5:
                litter(m, (x0+x1)*.5 + .54*math.sin(r), y+.074, .125, r,
                       ('soilL', 'soilD') if f == 1 else ('wheatL', 'straw'), .032, 9)
    if f == 1:
        for _ in range(130):
            x, y = m.r.uniform(-1.46, 1.46), -1.5 + (m.r.randrange(ROWS) + m.r.uniform(.2, .8)) * GAP
            if free(x, y): m.ball(x, y, .045, m.r.uniform(.014, .03), m.r.choice(('soil', 'soilL', 'soilD')), .8, 6)
        # the plough waits in the field, and seed in a basket
        m.rod((.5, -.3, .05), (1.02, -.3, .16), .016, None, 'woodL', 6); m.rod((.56, -.3, .05), (.44, -.3, .26), .013, None, 'wood', 6); m.rod((.46, -.34, .25), (.46, -.26, .25), .01, None, 'wood', 5); m.rod((.46, -.3, .02), (.62, -.3, .06), .024, .012, 'iron', 6); m.rod((1.02, -.44, .16), (1.02, -.16, .16), .014, None, 'wood', 6); m.basket(-.42, .98, .01, 1, 'wheat')
    if f == 2: # a man of straw keeps the birds away
        m.rod((.55, -.1, 0), (.55, -.1, .4), .013, None, 'woodD', 5); m.rod((.55, -.25, .3), (.55, .05, .3), .012, None, 'woodL', 5); m.turn(.55, -.1, .15, [(.055, 0), (.045, .1), (.06, .16), (.02, .18)], 'red', 8); m.ball(.55, -.1, .37, .035, 'straw', 1, 8); m.cyl(.55, -.1, .385, .393, .07, None, 'reedD', 10); m.dome(.55, -.1, .39, .036, 'reedD', .9, 8)
    if f == 4:
        for x, y in ((-1.05, -1.1), (-.35, -1.1), (.35, -1.1), (1.05, -1.1), (-1.05, -.3), (-.35, -.3), (.35, -.3), (1.05, -.3), (.35, .5), (1.05, .5)): sheaves(m, x + m.r.uniform(-.05, .05), y + m.r.uniform(-.04, .04))
        m.dome(-.22, 1.2, 0, .19, 'wheat', 1.25, 12); m.cyl(-.22, 1.2, 0, .1, .2, .19, 'wheatD', 12); m.rod((-.22, 1.2, .2), (-.22, 1.2, .3), .012, None, 'woodD', 5) # the first straw

# ---- small heaps of goods beside a building; f = 1 a little, 2 half, 3 full ----
def heap(good):
    P = {1: [(0, 0, 0)], 2: [(-.075, .0, 0), (.075, .0, 0), (0, 0, 1)], 3: [(-.13, .03, 0), (.0, .05, 0), (.13, .03, 0), (-.065, -.08, 0), (.065, -.08, 0), (-.06, .02, 1), (.07, .02, 1), (0, .0, 2)]}
    def draw(m, f, v):
        m.off.z = 0
        for x, y, k in P[f]:
            u, w = x * .7071 - y * .7071, x * .7071 + y * .7071; e = m.r.uniform(-.008, .008) # the heap is widest across the picture
            if good == 'grain': m.sack(u, w + e, k * .1, 1.05, 'sack')
            if good == 'bread': m.basket(u, w, 0, 1.1) if k == 0 else None; [m.ball(u + .035 * math.cos(g), w + .035 * math.sin(g), .1 + k * .035, .036, 'bread', .65, 8) for g in (.5, 2.6, 4.7)]
            if good == 'clay':
                m.box(u - .055, w - .055, k * .075, u + .055, w + .055, k * .075 + .07, 'bankL' if (x + k) % .05 < .03 else 'bank')
                top = k*.075 + .07
                detail.chip(m, u+.021, w-.055, top, .021, 'oldClay')
                m.box(u-.036, w-.02, top-.001, u-.024, w+.04, top+.002, 'oldClay')
                if k == f-1:
                    m.box(u-.033, w-.027, top, u+.039, w-.013, top+.004, 'bank')
                    m.box(u-.033, w+.001, top, u+.023, w+.013, top+.004, 'bank')
            if good == 'pottery': m.jar(u, w, k * .1, .9, 'samian') if k else (m.jar(u, w, 0, 1, 'samian') if (x > 0) == (y > 0) else m.plates(u, w, 0, 6, .95))
        if good == 'wood':
            n = {1: (2, 1), 2: (3, 2), 3: (4, 3)}[f]
            r = .034
            m.logs(-.15, -(n[0] - 1) * r, .15, n[0], n[1], r)
            w, h = n[0]*r, (2+1.75*(n[1]-1))*r
            for x in (-.084, .089):
                detail.line(m, [(x, -w, .024), (x, -w+.032, h), (x, w-.032, h), (x, w, .024)], .009, 'rope')
    return draw

GOODS = ('grain', 'bread', 'clay', 'wood', 'pottery')
# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'farm': (farm, 3, [1, 2, 3, 4], 1), 'farm_dry': (farm_dry, 3, [1], 1),
    **{f'pile_{good}': (packed.heap(good) if good == 'pottery' else heap(good), 1, [1, 2, 3], 1) for good in GOODS},
    'gate': (gate, 1, [1], 2),
}
# These look the same from all sides, so they are drawn once.
ONE_SIDE = {f'pile_{good}' for good in GOODS}

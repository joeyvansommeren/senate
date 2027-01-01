# The beautiful things: gardens, basins, walls, trees along a street, shrines and memorials. src/data/beauty.ts holds
# their rules, src/view/pieces.ts puts the parts together. Paving and water are flat and come from squares.py.
# In most models f is the season or the state and v the variant; the comment beside each model says which.
# Side 0 looks to -y. North on the map is +y here, and x is the same.
#
# Quiet large planes: one broad light top, one shade side, and little detail. A garden must not shout louder than people.
import math
from kit import S, ghost
from woodland import bough, litter, spray
from people import body, put
from town import WATCH_JOIN, WATCH_UP, watch_look
from plants import BRUSH, LEAF, OLIVE, PINE, TAU, blades, branches, bush, crown, layered, trunk
import public_street as street
import civic
import detail_fittings as detail
import garden_life
from sizes import TALL

S.update({
 # Cut travertine keeps its pale top. The courses below it show mortar and pores.
 'gardenCourse': ('#d4c6a9', '#ad9c80', 11, 'calm'),
 'gardenSlab': ('#ecdebe', '#c5b290', 12, ''),
 'gardenLip': ('#f4e9ce', '#d2bc9a', 13, ''),
 'clipA': ('#566b47', '#475b3b', 10, ''), 'clipB': ('#405438', '#34462e', 10, ''), 'clipL': ('#728457', '#61744a', 10, ''), # box, between the cypress and the olive
 'marbA': ('#e4dac6', '#d6cab4', 5, ''), 'marbB': ('#c3b7a2', '#b2a690', 5, ''), 'marbL': ('#f0e8d8', '#e6dcc9', 5, ''),
 'lavA': ('#8d9a78', '#75836a', 12, ''), 'lavB': ('#6c7a60', '#59674f', 12, ''), 'lavL': ('#a8b091', '#929c7f', 12, ''), 'lavF': ('#8f84ab', '#776c94', 9, ''), 'lavG': ('#a9a0be', '#9187a9', 9, ''),
 'santL': ('#cdb768', '#b39e55', 9, ''), 'whiteF': ('#efe6d2', '#ddd2ba', 9, ''), 'roseA': ('#c98078', '#b06a63', 9, ''), 'roseL': ('#deaaa0', '#cb938a', 9, ''), 'violet': ('#7f76a0', '#6a6189', 9, ''),
 'weedA': ('#8a8f55', '#727845', 12, ''), 'weedL': ('#b3ab6f', '#9a9259', 12, ''), 'weedB': ('#67693f', '#535634', 12, ''),
 'planeA': ('#7d9450', '#657c40', 14, ''), 'planeB': ('#5f7840', '#4b6333', 14, ''), 'planeL': ('#9fb068', '#879954', 14, ''), 'planeS': ('#a69879', '#81755b', 5, ''),
 'autA': ('#c79a4c', '#ab803c', 14, ''), 'autB': ('#a5793b', '#89622f', 14, ''), 'autL': ('#dcb968', '#c6a153', 14, ''),
 'vineA': ('#79914a', '#62793c', 14, ''), 'vineB': ('#5c7539', '#496030', 14, ''), 'vineL': ('#9cae60', '#84974e', 14, ''), 'grapeB': ('#6b4560', '#54354b', 9, ''),
 'potT': ('#bd7a55', '#a06343', 5, ''), 'potD': ('#99603f', '#7f4e33', 5, ''), 'travA': ('#d8caa8', '#cfc09c', 4, ''), 'travB': ('#b9ab8d', '#ab9d80', 4, ''), 'travL': ('#e2d6b9', '#dacdad', 4, ''),
 'stuccoW': ('#e6d5ae', '#dfcca2', 4, 'wall'), 'stuccoR': ('#a4574a', '#8c473c', 4, ''), 'sky': ('#a9bcb8', '#97aba9', 4, ''), 'leafP': ('#7c8f62', '#6b7d54', 9, ''), 'yellowP': ('#d8bd86', '#c9ac73', 4, ''),
 'godS': ('#c78e68', '#b27a57', 6, ''), 'godP': ('#e2cfae', '#d0bb97', 6, ''), 'godH': ('#5a4030', '#4a3427', 6, ''), 'waterS': ('#5f8d8f', '#4f7c80', 6, ''), 'dryB': ('#b3a88e', '#9c9078', 6, ''), 'bronzeG': ('#7f8a62', '#667050', 6, ''),
})
CLIP, VINE, PLANE, GOLD, LAV, WEED = ('clipB', 'clipA', 'clipL'), ('vineB', 'vineA', 'vineL'), ('planeB', 'planeA', 'planeL'), ('autB', 'autA', 'autL'), ('lavB', 'lavA', 'lavL'), ('weedB', 'weedA', 'weedL')
VINE_OLD = ('autB', 'vineA', 'autL')


# ---------- parts ----------
def on_ball(m, x, y, z, r, flat, n, size, mats, low=-.1):
    """Small flowers or fruit on a round bush."""
    for _ in range(n): a, b = m.r.uniform(0, TAU), m.r.uniform(low, 1.35); m.ball(x + r * math.cos(a) * math.cos(b), y + r * math.sin(a) * math.cos(b), z + r * flat * math.sin(b), size * m.r.uniform(.8, 1.2), m.r.choice(mats), .8, 5)

def clipped(m, x0, y0, x1, y1, z0, z1, rough=0):
    """Clipped box: a quiet body with round shoulders. Cut by hand, so its top is never quite straight."""
    w, d, h = x1 - x0, y1 - y0, z1 - z0; c = min(.055, h * .3, w * .25, d * .25); long = max(w, d); along = w >= d
    m.box(x0, y0, z0, x1, y1, z1 - c, 'clipA'); m.box(x0 + c * .55, y0 + c * .55, z1 - c, x1 - c * .55, y1 - c * .55, z1 - c * .4, 'clipA')
    for i in range(int(long / .07) * (2 if min(w, d) > .16 else 1) + 1): # soft lumps along the top
        t, q = m.r.random(), m.r.uniform(.22, .78); x, y = (x0 + w * t, y0 + d * q) if along else (x0 + w * q, y0 + d * t); r_ = min(min(w, d) * .5, .13) * m.r.uniform(.7, 1)
        m.ball(min(x1 - r_ * .8, max(x0 + r_ * .8, x)), min(y1 - r_ * .8, max(y0 + r_ * .8, y)), z1 - c * .75, r_, 'clipA', c * m.r.uniform(.8, 1.25) / r_, 9)
    for _ in range(int(170 * (w * d + (w + d) * h))):
        k = m.r.random() * (w * d + (w + d) * h); x, y, z = m.r.uniform(x0 + .01, x1 - .01), m.r.uniform(y0 + .01, y1 - .01), m.r.uniform(z0, z1 - c)
        if k < w * d: m.ball(x, y, z1 - c * .15, .02, 'clipL' if m.r.random() < .5 else 'clipA', .5, 5)
        elif k < w * d + w * h: m.ball(x, y0 if m.r.random() < .5 else y1, z, .019, m.r.choice(('clipB', 'clipA', 'clipA')), .8, 5)
        else: m.ball(x0 if m.r.random() < .5 else x1, y, z, .019, m.r.choice(('clipB', 'clipA', 'clipA')), .8, 5)
    # New leaves grow along the sheared shoulders. Keep both ends inside the join.
    bunches = max(1, round(long/.21))
    for i in range(bunches):
        t = (i+.5) / bunches
        q = .24 if i % 2 else .76
        x, y = (x0+w*t, y0+d*q) if along else (x0+w*q, y0+d*t)
        spray(m, x, y, z1-.024, .061 if rough else .044, CLIP, i*1.65, 5)
        for side in (-1, 1):
            X = x if along else x0 if side < 0 else x1
            Y = y if not along else y0 if side < 0 else y1
            for j in range(max(1, round(h/.13))):
                z = z0+.038+(j+.1*side*math.sin(4*i+j))*.118
                if z+.05 < z1:
                    spray(m, X, Y, z, .054, ('clipA', 'clipL', 'clipB'), 3*i+j+side, 5)
    if rough: # nobody clipped it: long shoots stand out
        for _ in range(int(150 * w * d + 6)): x, y, g = m.r.uniform(x0, x1), m.r.uniform(y0, y1), m.r.uniform(.05, .17); m.rod((x, y, z1 - .01), (x + m.r.uniform(-.05, .05), y + m.r.uniform(-.05, .05), z1 + g), .009, .004, 'weedB', 4); m.leaves(x, y, z1 + g * .7, .035, WEED, 1, 7, .024)

def clipped_ball(m, x, y, z, r, rough=0):
    m.ball(x, y, z, r, 'clipA', 1, 16)
    for _ in range(int(1500 * r * r + 12)):
        a, b = m.r.uniform(0, TAU), m.r.uniform(-.9, 1.5); u = math.sin(b); m.ball(x + r * math.cos(a) * math.cos(b), y + r * math.sin(a) * math.cos(b), z + r * u, .016, 'clipL' if u > .45 else m.r.choice(('clipB', 'clipA')), .8, 5)
    if rough: [m.leaves(x + r * math.cos(a), y + r * math.sin(a), z + r * m.r.uniform(.1, 1), .045, WEED, 1, 8, .028) for a in (m.r.uniform(0, TAU) for _ in range(9))]

def ring_wall(m, x, y, r0, r1, z0, z1, mat, n=28): # a flat ring of stone
    P = lambda r, z: [(x + r * math.cos(i * TAU / n), y + r * math.sin(i * TAU / n), z) for i in range(n)]; V = P(r0, z0) + P(r1, z0) + P(r1, z1) + P(r0, z1); Q = []
    for i in range(n): j = (i + 1) % n; Q += [(n + i, n + j, 2 * n + j, 2 * n + i), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (3 * n + i, 3 * n + j, j, i)]
    m.add(V, Q, mat)

def pillar(m, x, y, h, r=.055): # plastered, with a red foot, as in the courts of Pompeii
    m.cyl(x, y, 0, .035, r * 1.45, None, 'travA', 12); m.cyl(x, y, .035, h * .34, r * 1.04, r, 'stuccoR', 12); m.cyl(x, y, h * .34, h - .05, r * .98, r * .88, 'travL', 12); m.cyl(x, y, h - .05, h - .02, r * .9, r * 1.35, 'travA', 12); m.box(x - r * 1.4, y - r * 1.4, h - .02, x + r * 1.4, y + r * 1.4, h + .01, 'travL')

def plinth(m, x, y, w, h, mat='travA', d=None): d = d or w; m.box(x - w * 1.18, y - d * 1.18, 0, x + w * 1.18, y + d * 1.18, .045, 'travB'); m.box(x - w, y - d, .045, x + w, y + d, h - .035, mat); m.box(x - w * 1.14, y - d * 1.14, h - .035, x + w * 1.14, y + d * 1.14, h, 'travL')

def garland(m, a, b, sag=.07, n=9, flowers=('roseA', 'whiteF')):
    for i in range(n + 1): t = i / n; m.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t), .024, flowers[i // 3 % 2] if i % 3 == 1 else ('clipA', 'vineA')[i % 2], .9, 6)

def bunch(m, x, y, z, k=1): # grapes
    for i, (a, b, c) in enumerate(((0, 0, 0), (.018, .006, -.02), (-.016, .01, -.022), (.002, -.016, -.024), (.004, 0, -.045), (0, .004, -.064))): m.ball(x + a * k, y + b * k, z + c * k, .0165 * k, 'grapeB', 1, 6)

def leafy_roof(m, x0, y0, x1, y1, z, f, much=1.):
    """Vine on a trellis. f: 1 bare, 2 young leaves, 3 full, 4 autumn with grapes. It leaves holes, so that you see who walks below."""
    n = int(26 * (x1 - x0) * (y1 - y0) * much)
    for _ in range(int(5 * (x1 - x0) * (y1 - y0)) + 2): # the old wood
        x, y = m.r.uniform(x0, x1), m.r.uniform(y0, y1); a = m.r.uniform(0, TAU)
        for _ in range(4): u, w = min(x1, max(x0, x + .16 * math.cos(a))), min(y1, max(y0, y + .16 * math.sin(a))); m.rod((x, y, z + .012), (u, w, z + .015), .009, .007, 'barkG', 4); x, y, a = u, w, a + m.r.uniform(-.8, .8)
    if f == 1: return
    P = VINE_OLD if f == 4 else VINE
    for _ in range(int(n * (.6 if f == 2 else 1))): x, y = m.r.uniform(x0, x1), m.r.uniform(y0, y1); m.leaves(x, y, z + m.r.uniform(.015, .04), (.055 if f == 2 else .085) * m.r.uniform(.8, 1.2), P, .42, 13 if f == 2 else 18, .036)
    for _ in range(int(n * .3)): # tendrils over the edge
        side = m.r.randrange(4); t = m.r.random(); x, y = ((x0 + (x1 - x0) * t, y0), (x1, y0 + (y1 - y0) * t), (x0 + (x1 - x0) * t, y1), (x0, y0 + (y1 - y0) * t))[side]; m.leaves(x, y, z - m.r.uniform(.0, .08), .05, P, 1, 9, .03)
    if f == 4: [bunch(m, m.r.uniform(x0, x1), m.r.choice((y0, y1)) if m.r.random() < .5 else m.r.uniform(y0, y1), z - .03, 1.15) for _ in range(int(9 * (x1 - x0) * (y1 - y0)) + 2)]


# ---------- beds: the content of one tile. The edge is a picture of its own, so that beds join ----------
def soil(m):
    m.box(-.5, -.5, 0, .5, .5, .03, 'soil')
    # The rake misses little crescents of earth under each row.
    for j in range(3):
        y = (j-1)*.33
        for i in range(5):
            x = (i-2)*.184 + .042*math.sin(j+i*2)
            m.dome(x, y+.044*math.sin(4*i+j), .03, .073, ('soilL', 'soil')[(i+j)%2], .135, 7)
        litter(m, .28*math.cos(j*2.4), y+.055, .097, 7+j, ('soilL', 'soilD', 'hayA'), .041, 6)


def weeds(m, n=8):
    for _ in range(n): x, y = m.r.uniform(-.42, .42), m.r.uniform(-.42, .42); blades(m, x, y, m.r.uniform(.12, .24), 7, ('weedA', 'weedL', 'weedL'), .03, .012)
def fallen(m, n):
    for _ in range(n): m.ball(m.r.uniform(-.4, .4), m.r.uniform(-.4, .4), .04, .028, m.r.choice(('autA', 'autB', 'autL')), .25, 5)
    for _ in range(9): m.ball(m.r.uniform(-.42, .42), m.r.uniform(-.42, .42), .03, .03, 'soilL', .4, 6)
def herbs(m, f, v): # f: 1 winter, 2 green, 3 in flower, 4 untended; v: 0 lavender, 1 cotton lavender, 2 camomile with sage
    m.r.seed(v + 11); soil(m)
    for j in range(3):
        for i in range(4):
            if f == 1: continue
            x, y = -.375 + i * .25 + (j % 2) * .02, -.33 + j * .33; r = (.105 if f == 1 else .125) * m.r.uniform(.94, 1.06); P = (LAV, ('lavB', 'lavL', 'lavL'), ('clipB', 'planeA', 'planeL'))[v]
            if f == 4 and (i + j * 2) % 3 == 0: continue
            m.leaves(x, y, .05, r, WEED if f == 4 else P, .75, 60, .034)
            spray(m, x, y, .085, .137 if f == 4 else .099, P, i+j*3, 8)
            if f == 3 and v == 0:
                for _ in range(11): a, q = m.r.uniform(0, TAU), r * m.r.uniform(.1, 1); X, Y = x + q * math.cos(a), y + q * math.sin(a); m.rod((X, Y, .1), (X + math.cos(a) * .015, Y + math.sin(a) * .015, .21 - q * .4), .013, .009, ('lavF', 'lavG')[_ % 2], 5)
            if f == 3 and v == 1: on_ball(m, x, y, .06, r * 1.03, .8, 13, .017, ('santL',), .3)
            if f == 3 and v == 2: on_ball(m, x, y, .06, r * 1.03, .8, 11, .017, ('whiteF',), .3)
            if f == 3 and (i+2*j)%3 == 0:
                # The last spikes to be cut are still standing above each row.
                for side in (-1, 1):
                    a, b = x+.034*side, y-.048
                    m.rod((x, y, .085), (a, b, .259), .009, .005, 'lavB', 5)
                    for n in range(3 if v == 0 else 1):
                        m.ball(a, b, .241+n*.029, .023 if not v else .031,
                               ('lavF', 'santL', 'whiteF')[v], 1.17 if not v else .67, 6)
    if f == 1: # cut back to the ground: dug soil, a few grey tufts, and leaves that the wind brought
        for x, y in ((-.27, .24), (.05, .27), (.3, .12), (-.12, -.06), (.2, -.24), (-.3, -.25))[v::2]: m.leaves(x + m.r.uniform(-.03, .03), y, .04, .062, ('lavB', 'lavA', 'lavA'), .6, 18, .028)
        fallen(m, 7)
    if f == 4: weeds(m, 13)
def roses(m, f, v): # f: 1 pruned, 2 leaves, 3 flowers, 4 untended; v: 0 pink, 1 white
    m.r.seed(v + 21); soil(m); C = (('roseA', 'roseL', 'roseL'), ('whiteF', 'whiteF', 'roseL'))[v]
    for i, (x, y) in enumerate(((-.3, .29), (.03, .3), (.31, .27), (-.17, .0), (.17, -.02), (-.31, -.28), (.0, -.31), (.3, -.3))):
        if f == 1:
            for k in range(5): a = k * TAU / 5 + i; branches(m, (x, y, .02), [math.cos(a) * .55, math.sin(a) * .55, .83], .1, .013, 1, 'barkG', .3)
            continue
        if i in (0, 5):
            # Two old canes are tied back to keep the way between the beds open.
            m.rod((x, y, .015), (x+.018, y, .324), .015, .012, 'woodL', 5)
            m.cyl(x+.014, y, .223, .246, .028, None, 'dryStem', 7)
        r = m.r.uniform(.15, .17); m.leaves(x, y, .12, r, WEED if f == 4 else LEAF, .85, 80, .04)
        if f == 3:
            on_ball(m, x, y, .13, r * 1.02, .88, 11, .028, C, .05)
            # One tall cane with a bud, open flower and a ring of fallen petals.
            X, Y = x+.059*math.sin(i*3), y+.06*math.cos(i*3)
            m.rod((x, y, .12), (X, Y, .309), .009, .006, 'leafA', 5)
            m.ball(X-.02, Y, .282, .014, C[0], 1.35, 5)
            for k in range(5):
                m.ball(X+.021*math.cos(k*1.26), Y+.021*math.sin(k*1.26), .307, .019, C[k%3], .83, 6)
            m.ball(X, Y, .316, .015, 'santL', .91, 6)
            if not i%3:
                litter(m, x, y, .144, i, C, .043, 6)
    if f == 1: fallen(m, 6)
    if f == 4: weeds(m, 11); [branches(m, (x, .02, .1), [q, -.3, .9], .15, .009, 1, 'weedB') for x, q in ((-.2, -.3), (.1, .2), (.24, .4))]
def bedcone(m, f, v): # a clipped cone in the middle of a bed. f: 1 clipped, 2 untended
    litter(m, 0, 0, .206, f, CLIP, .038, 8)
    m.r.seed(27); m.turn(0, 0, .02, [(.15, 0), (.155, .05), (.1, .26), (.02, .46)], 'clipA', 14); clipped_ball(m, 0, 0, .5, .055)
    for _ in range(60): t, a = m.r.random(), m.r.uniform(0, TAU); r = .15 * (1 - t) + .02; m.ball(r * math.cos(a), r * math.sin(a), .06 + .4 * t, .016, m.r.choice(CLIP), .8, 5)
    if f == 2: [m.leaves(.12 * math.cos(a), .12 * math.sin(a), z, .045, WEED, 1, 9, .03) for a, z in ((0, .2), (1.6, .34), (2.9, .16), (4.2, .3), (5.2, .45))]
BED_EDGE = .13
def bededge(m, f, v): m.r.seed(28); clipped(m, -.5, -.5, .5, -.39, 0, BED_EDGE) # low box along the front side of the tile
def bedcorner(m, f, v): m.r.seed(29); clipped(m, .39, -.5, .5, -.39, 0, BED_EDGE)


# ---------- hedges. f = 1 + the shape: north 1, east 2, south 4, west 8; v: 0 clipped, 1 untended ----------
HEDGE = .3
def hedge(m, f, v):
    m.r.seed(f + 31); shape = f - 1; w = .15; arms = [k for k in range(4) if shape >> k & 1]; h = HEDGE
    x0, x1, y0, y1 = (-.5 if shape & 8 else -w), (.5 if shape & 2 else w), (-.5 if shape & 4 else -w), (.5 if shape & 1 else w)
    if shape & 10 or not shape: clipped(m, x0, -w, x1, w, 0, h, v)
    if shape & 5:
        if shape & 10: # only the part that the other arm has not drawn yet
            if shape & 4: clipped(m, -w, -.5, w, -w, 0, h, v)
            if shape & 1: clipped(m, -w, w, w, .5, 0, h, v)
        else: clipped(m, -w, y0, w, y1, 0, h, v)
    for sign in (-1, 1):
        spray(m, .173*sign, -.175*sign, .004, .102 if v else .066, WEED if v else CLIP, f+sign)
    garden_life.hedge_growth(m, shape, v)
    if shape not in (5, 10): clipped(m, -w * 1.2, -w * 1.2, w * 1.2, w * 1.2, 0, h * 1.12, v); clipped_ball(m, 0, 0, h * 1.12 + .1, .135, v) # an end, a corner or a crossing gets a ball
def hedgepier(m, f, v): m.r.seed(41); clipped(m, -.13, -.13, .13, .13, 0, .86) # beside a street
def hedgearch(m, f, v): # over the street, along x
    for x in (-.37, -.16, .08, .32):
        spray(m, x, math.sin(x*11)*.074, .977, .054, CLIP, x*11)
    m.r.seed(42); n = 9
    for i in range(n): # the lower side is round
        a, b = -.42 + .84 * i / n, -.42 + .84 * (i + 1) / n; c = (a + b) / 2; m.box(a, -.12, .74 + .12 * math.sqrt(max(0, 1 - (c / .42) ** 2)), b, .12, 1.0, 'clipA')
    for _ in range(80): x, y = m.r.uniform(-.5, .5), m.r.uniform(-.12, .12); m.ball(x, y, 1.0, .017, 'clipL' if m.r.random() < .75 else 'clipA', .5, 5); m.ball(x, -.12 if _ % 2 else .12, m.r.uniform(.88, 1), .015, m.r.choice(('clipA', 'clipB')), .8, 5)
    m.box(-.5, -.12, .8, -.42, .12, 1, 'clipA'); m.box(.42, -.12, .8, .5, .12, 1, 'clipA')


# ---------- clipped figures and pots ----------
def base_of_box(m, rough): clipped(m, -.27, -.27, .27, .27, 0, .15, rough)
def clippedbird(m, f, v): # f: 1 clipped, 2 untended. A peacock with its tail up, on a low block of box
    for i in range(7):
        a = math.pi*(.18+i*.105)
        y, z = .25*math.cos(a), .36+.3*math.sin(a)
        m.ball(-.076, y, z, .03, 'clipB', 1.18, 6)
        m.ball(-.052, y, z+.006, .018, 'clipL', .96, 5)
    q = f - 1; m.r.seed(51); base_of_box(m, q); m.turn(0, 0, .14, [(.11, 0), (.07, .1)], 'clipB', 10)
    for i in range(9): # the fan
        a = math.pi * (.1 + .8 * i / 8); m.rod((-.07, 0, .32), (-.13, .27 * math.cos(a), .36 + .33 * math.sin(a)), .045, .05, 'clipA', 7); m.ball(-.13, .29 * math.cos(a), .36 + .35 * math.sin(a), .052, 'clipL', 1, 8)
    clipped_ball(m, .02, 0, .32, .145); [m.ball(.11 + .06 * t, 0, .4 + .2 * t, .072 - .02 * t, 'clipA', 1, 10) for t in (0, .25, .5, .75, 1)]; m.ball(.185, 0, .625, .06, 'clipA', 1, 10); m.rod((.225, 0, .625), (.29, 0, .6), .02, .004, 'clipB', 6); [m.ball(.17 + d, 0, .7, .015, 'clipL', 1, 5) for d in (-.025, .005, .035)]
    if q: [m.leaves(x, y, z, .05, WEED, 1, 9, .03) for x, y, z in ((-.13, .25, .5), (-.13, -.1, .74), (-.12, .1, .75), (0, .1, .44), (.12, 0, .55), (.17, 0, .7), (0, -.12, .42))]
def topiary(m, f, v): # f as above; v: 0 three balls on one stem, 1 a spiral
    m.r.seed(v + 53); q = f - 1; base_of_box(m, q)
    litter(m, 0, 0, .254, v+1, CLIP, .173, 12)
    if f == 2:
        spray(m, .184, -.12, .153, .172, WEED, 1.6)
    if v == 0: m.cyl(0, 0, .14, .95, .02, None, 'barkG', 6); [clipped_ball(m, 0, 0, z, r, q) for z, r in ((.3, .2), (.6, .145), (.83, .1))]
    else:
        m.turn(0, 0, .14, [(.2, 0), (.15, .3), (.09, .55), (.012, .82)], 'clipB', 14)
        for i in range(64): t = i / 63; a = t * 4 * TAU; r = .215 * (1 - t) + .02; m.ball(r * math.cos(a), r * math.sin(a), .17 + .76 * t, .058 * (1 - .55 * t), 'clipL' if i % 3 else 'clipA', .9, 7)
        if q: [m.leaves(.17 * math.cos(a), .17 * math.sin(a), .25 + a * .09, .05, WEED, 1, 9, .03) for a in (0, 1.4, 2.6, 4, 5.3)]

def pot(m, x, y, z, k, mat='potT'): m.turn(x, y, z, [(.085 * k, 0), (.13 * k, .09 * k), (.155 * k, .19 * k), (.15 * k, .225 * k), (.175 * k, .235 * k), (.175 * k, .27 * k), (.14 * k, .27 * k), (.13 * k, .245 * k)], mat, 16); m.turn(x, y, z + .105 * k, [(.139 * k, 0), (.145 * k, .025 * k)], 'potD', 16); m.cyl(x, y, z + .235 * k, z + .25 * k, .135 * k, None, 'soil', 14)
def fruitpot(m, f, v): # a pomegranate in a large pot. f: 1 covered with straw for the winter, 2 leaves, 3 flowers, 4 fruit, 5 untended
    for i in range(9):
        a = TAU*i/9
        m.ball(.156*math.cos(a), .156*math.sin(a), .216, .016, 'potD', 1.35, 6)
    # Slip-painted bands below the rolled rim, still visible under the straw.
    m.cyl(0, 0, .256, .273, .179, None, 'whiteF', 16)
    m.cyl(0, 0, .273, .304, .181, None, 'blue', 16)
    litter(m, 0, 0, .236, 56, ('straw', 'dryStem') if f == 1 else LEAF, .054, 8)
    m.r.seed(57); m.box(-.24, -.24, 0, .24, .24, .05, 'travA'); pot(m, 0, 0, .05, 1.15); z = .34; m.rod((0, 0, z), (.01, 0, z + .24), .024, .018, 'barkG', 7)
    if f == 1:
        m.turn(0, 0, z - .05, [(.17, 0), (.18, .06), (.115, .32), (.035, .5), (.02, .52)], 'wheatD', 14)
        for i in range(46): a = i * TAU / 46 + m.r.uniform(-.05, .05); c, q = math.cos(a), math.sin(a); m.rod((.2 * c, .2 * q, z - m.r.uniform(.05, .13)), (.036 * c, .036 * q, z + .45), .013, .007, ('wheatD', 'wheat', 'woodL', 'wheat')[i % 4], 4)
        for i in range(12): a = i * TAU / 12; m.rod((.02 * math.cos(a), .02 * math.sin(a), z + .44), (.085 * math.cos(a), .085 * math.sin(a), z + m.r.uniform(.54, .6)), .009, .005, ('wheat', 'wheatD')[i % 2], 4)
        for h, q in ((.12, .165), (.44, .046)): ring_wall(m, 0, 0, q - .03, q + .006, z + h, z + h + .02, 'woodD', 18)
        return
    if f == 5: [branches(m, (.01, 0, z + .2), [math.cos(a) * .66, math.sin(a) * .66, .75], .13, .013, 2, 'barkG', .2) for a in (i * TAU / 5 for i in range(5))]
    B = ((0, 0, .72, .19), (.13, .04, .62, .13), (-.13, -.02, .63, .14), (.02, -.13, .61, .13), (0, .13, .64, .12))
    if f == 5: [m.leaves(x, y, z, r * .6, WEED, .9, 24, .034) for x, y, z, r in B[1:4]]; blades(m, 0, 0, .1, 8, ('weedA', 'weedL')); return
    for x, y, z, r in B:
        m.leaves(x, y, z, r, ('appleB', 'appleA', 'appleL'), .9, 110, .036)
        if f == 3: on_ball(m, x, y, z, r * 1.03, .9, 6, .021, ('fire', 'roseA'), -.2)
        if f == 4: on_ball(m, x, y, z, r * 1.05, .9, 4, .034, ('fruitR',), -.4)

def flowerring(m, f, v): # on 2 x 2 tiles. f: 1 winter, 2 green, 3 flowers, 4 untended; v: 0 violets and lilies, 1 roses and gold
    m.r.seed(v + 61); ring_wall(m, 0, 0, .84, .94, 0, .1, 'travA', 36); m.cyl(0, 0, 0, .05, .85, None, 'soil', 36); ring_wall(m, 0, 0, .49, .555, 0, .15, 'travL', 30)
    detail.joints(m, .84, .94, .102, 20)
    for i in range(26):
        a = i * TAU / 26; x, y = .7 * math.cos(a), .7 * math.sin(a)
        if f == 4 and i % 4 == 1: blades(m, x, y, .2, 9, ('weedA', 'weedL'), .04, .012); continue
        m.leaves(x, y, .08, .1, WEED if f == 4 else CLIP if f < 3 or i % 2 else LEAF, .7, 26, .034)
        if f == 3: on_ball(m, x, y, .09, .1, .75, 8, .02, (('violet', 'lavG'), ('roseA', 'roseL'))[v], .2)
    for i in range(12):
        a = i * TAU / 12 + .1; x, y = .37 * math.cos(a), .37 * math.sin(a); blades(m, x, y, .1 if f == 1 else .26, 8, WEED[1:] if f == 4 else ('clipA', 'planeL'), .035, .013)
        if f == 3: [m.ball(x + m.r.uniform(-.045, .045), y + m.r.uniform(-.045, .045), m.r.uniform(.24, .32), .026, (('whiteF', 'whiteF'), ('santL', 'whiteF'))[v][_ % 2], .9, 6) for _ in range(4)]
    m.cyl(0, 0, 0, .3, .13, .11, 'travA', 14); m.cyl(0, 0, .28, .32, .17, None, 'travL', 14); m.turn(0, 0, .32, [(.05, 0), (.045, .05), (.15, .14), (.2, .24), (.225, .27), (.2, .28), (.15, .25)], 'travL', 18); m.cyl(0, 0, .55, .57, .18, None, 'soil', 14)
    if f in (2, 3): m.leaves(0, 0, .62, .17, CLIP, .7, 70, .036)
    else: m.leaves(0, 0, .59, .12, OLIVE if f == 1 else WEED, .6, 36, .034)
    if f == 3: on_ball(m, 0, 0, .63, .17, .72, 14, .026, (('whiteF', 'roseL'), ('roseA', 'santL'))[v], .1)

def trellis(m, x, y, z):
    # A mortise through the beam, a peg and two loops over the crosspiece.
    m.box(x-.056, y-.048, z-.04, x+.056, y+.048, z+.004, 'woodD')
    m.box(x-.069, y-.058, z-.019, x+.069, y+.058, z+.002, 'woodL')
    m.box(x-.034, y-.037, z+.023, x+.034, y+.037, z+.045, 'woodD')
    for s in (-1, 1):
        m.rod((x+s*.027, y-.039, z+.01), (x+s*.024, y+.036, z+.099), .009, None, 'rope', 5)
    m.cyl(x, y, z+.077, z+.104, .013, None, 'woodL', 5)


def arbour(m, f, v): # on 2 x 2 tiles: four pillars, a vine, a table with benches. f: 1 bare, 2 leaves, 3 grapes in autumn, 4 untended
    m.r.seed(67); m.box(-.88, -.88, 0, .88, .88, .02, 'gravel'); [m.box(*q, 0, *w, .05, 'travA') for q, w in (((-.94, -.94), (.94, -.86)), ((-.94, .86), (.94, .94)), ((-.94, -.86), (-.86, .86)), ((.86, -.86), (.94, .86)))]
    for x in (-.74, .74):
        for y in (-.74, .74):
            pillar(m, x, y, 1.02, .06)
            trellis(m, x*.84/.74, y, 1.03)
            m.rod((x, y, .812), (x*.69, y, 1.048), .023, .021, 'wood', 5)
            m.cyl(x, y, .321, .351, .065, None, 'travA', 12)
            if x*y < 0:
                spray(m, x*.92, y*.91, .021, .16, WEED if f == 4 else LEAF)
                litter(m, x*.9, y*.91, .17, int(x*7), GOLD if f == 3 else VINE, .027, 9)
    for i in range(-3, 4):
        for d in (-1, 1):
            t = i*.26
            m.box(t-.007, .862*d, .05, t+.007, .939*d, .052, 'travB')
            m.box(.862*d, t-.007, .05, .939*d, t+.007, .052, 'travB')
    for y in (-.74, .74): m.box(-.94, y - .035, 1.03, .94, y + .035, 1.1, 'woodL')
    for i in range(8): x = -.84 + i * .24; m.box(x - .018, -.92, 1.1, x + .018, .92, 1.135, 'wood')
    for x, y in ((-.7, .66), (.7, -.66)): m.rod((x, y, 0), (x * .97, y * .97, 1.1), .026, .018, 'barkG', 6)
    leafy_roof(m, -.88, -.88, .88, .88, 1.14, (1, 3, 4, 2)[f - 1], .82 if f < 4 else .3)
    m.cyl(0, 0, .02, .2, .055, .04, 'travA', 10); m.cyl(0, 0, .2, .235, .27, None, 'travL', 22); m.jar(.08, .06, .235, .8, 'samian'); m.turn(-.1, -.04, .235, [(.045, 0), (.06, .02)], 'potT', 10); [m.ball(-.1 + a, -.04 + b, .262, .018, 'grapeB', 1, 6) for a, b in ((0, 0), (.022, .01), (-.015, .018))]
    for s in (-1, 1): m.box(-.3, s * .44 - .075, .1, .3, s * .44 + .075, .135, 'travL'); [m.box(x - .035, s * .44 - .06, .02, x + .035, s * .44 + .06, .1, 'travA') for x in (-.22, .22)]
    if f == 4: [blades(m, x, y, .17, 9, ('weedA', 'weedL'), .04, .012) for x, y in ((-.5, -.6), (.55, .3), (.2, -.7), (-.65, .2), (.6, -.45))]

    garden_life.shade(m, f)


def orchard(m, f, v): # the yard on 3 x 3 tiles; the game sets the trees in it. f: 1 kept, 2 untended
    m.r.seed(71)
    # Turn each course at the corner. Overlapping top faces leave a black seam.
    for inside, outside, bottom, top, stone in (
        (1.34, 1.44, 0, .16, 'gardenCourse'),
        (1.328, 1.452, .16, .195, 'gardenSlab'),
    ):
        m.box(-outside, inside, bottom, outside, outside, top, stone)
        for side in (-1, 1):
            m.box(side*inside, -outside, bottom, side*outside, inside, top, stone)
            m.box(side*.3, -outside, bottom, side*inside, -inside, top, stone)
    m.box(-.26, -1.48, 0, .26, 1.34, .012, 'gravel'); m.box(-1.34, -.26, 0, -.26, .26, .012, 'gravel'); m.box(.26, -.26, 0, 1.34, .26, .012, 'gravel')
    for x, y in ((-.36, -1.39), (.36, -1.39)): plinth(m, x, y, .075, .34); m.ball(x, y, .41, .075, 'potT', 1, 12)
    for i in range(3): y = .5 + i * .27; m.box(1.02, y - .08, .05, 1.24, y + .08, .1, 'wood'); m.dome(1.13, y, .1, .1, 'straw', 1.35, 12); m.ball(1.03, y, .13, .016, 'dark', 1, 5) # straw hives
    m.basket(-.5, .42, 0, 1.2, 'fruitR' if f == 1 else None); m.ladder((-1.0, .52, 0), (-.86, .82, .62), .06, 6)
    import workplaces; workplaces.orchard_grown(m, f == 1)
    m.cyl(0, 0, .012, .1, .2, .18, 'travA', 18); m.cyl(0, 0, .1, .12, .21, None, 'travL', 18); m.cyl(0, 0, .12, .125, .16, None, 'waterS', 16)
    # The wall catches leaves. The gate and the centre of both paths stay clear.
    for side in (-1, 1):
        for i in range(9):
            u = (i-4)*.305
            m.box(1.335*side, u-.009, .195, 1.45*side, u+.009, .198, 'travB')
            if side > 0 or abs(u) > .3:
                m.box(u-.009, 1.335*side, .195, u+.009, 1.45*side, .198, 'travB')
            if i%3 == 2:
                spray(m, 1.28*side, u-.054, .006, .114 if f == 1 else .185, WEED, i)
                litter(m, 1.21*side, u-.06, .146, 9*i+side, GOLD, .016, 9)
            # Pale pieces of gravel pushed to the shoulders by passing feet.
            x = side*(.211+.018*math.sin(9*i))
            m.ball(x, u, .013, .023, 'sandA', .29, 5)
            m.ball(u+.054, x, .013, .019, 'sandB', .29, 5)
    for i in range(3):
        y = .5+i*.27
        m.box(.976, y-.049, .091, 1.072, y+.049, .103, 'woodL')
        for z, r in ((.124, .1), (.176, .084)):
            m.cyl(1.13, y, z, z+.014, r, None, 'hiveBand', 12)
    for x, y in ((-.64, .37), (-.55, .54), (-.73, .42)):
        m.ball(x, y, .024, .028, 'fruitR' if f == 1 else 'rustB', .87, 6)
    m.box(-.095, -.026, .126, .015, -.014, .129, 'foam')
    for _ in range(26 if f == 1 else 60): # daisies or weeds in the grass
        x, y = m.r.choice((-1, 1)) * m.r.uniform(.34, 1.28), m.r.choice((-1, 1)) * m.r.uniform(.34, 1.28)
        if f == 1: blades(m, x, y, .07, 5, ('bladeA', 'bladeL'), .02, .009); m.ball(x, y, .075, .014, 'whiteF', .7, 5)
        else: blades(m, x, y, .2, 7, ('weedA', 'weedL'), .035, .012)

    garden_life.orchard_work(m, f == 1)


# ---------- water ----------
def trough(m, f, v): # f: 1 full, 2 dry. Water runs from a bronze mouth into a long stone trough
    m.box(-.44, -.26, 0, .44, .32, .035, 'gardenCourse')
    # Hollow the basin so the dry bed and fallen leaves sit below the lip.
    m.box(-.38, -.18, .035, .38, .12, .2, 'gardenSlab')
    for a, b, c, d in ((-.4, -.2, .4, -.14), (-.4, .08, .4, .14),
                       (-.4, -.14, -.33, .08), (.33, -.14, .4, .08)):
        m.box(max(a, -.38), max(b, -.18), .2, min(c, .38), min(d, .12), .24, 'gardenSlab')
        m.box(a, b, .24, c, d, .275, 'gardenLip')
    m.box(-.33, -.14, .2, .33, .08, .25 if f == 1 else .205, 'waterS' if f == 1 else 'dryB')
    m.box(-.15, .14, .035, .15, .28, .56, 'gardenSlab')
    m.box(-.18, .12, .56, .18, .3, .6, 'gardenLip')
    m.box(-.09, .136, .3, .09, .142, .46, 'stuccoR')
    m.ball(0, .12, .41, .045, 'bronze', 1, 10)
    m.rod((0, .11, .39), (0, .055, .385), .014, .012, 'bronzeL', 6)
    # The upper block seats on a narrow collar. A damp line marks the foot.
    m.box(-.156, .137, .266, .156, .285, .29, 'travB')
    m.box(-.384, -.182, .038, .384, .125, .061, 'travB')
    for x in (-.245, .235):
        m.box(x, -.201, .275, x+.012, -.14, .278, 'travB')
        m.box(x, -.183, .047, x+.012, -.18, .24, 'travB')
    for x, h in ((-.128, .106), (-.071, .079), (.046, .088)):
        m.box(x, -.184, .06, x+.064, -.18, h, 'sandB' if f == 1 else 'sandA')
    spray(m, -.29, .226, .036, .107, ('reedA', 'reedB', 'reedL'))
    if f == 2: blades(m, .3, -.24, .13, 8, ('weedA', 'weedL')); blades(m, -.36, .2, .12, 7, ('weedA', 'weedL')); m.ball(-.12, -.04, .212, .03, 'autA', .3, 6); m.ball(.16, .02, .212, .026, 'autB', .3, 6)
    else: m.jar(.4, -.36, 0, .95)
    m.cyl(0, .113, .362, .386, .037, .046, 'verdigris', 9)
    detail.frieze(m, (-.15, .14, .15, .28), 'b', 0, .3, .466, .009, 'stuccoR')
    detail.chip(m, -.076, .12, .6)
    for side in (-1, 1):
        m.box(.103*side, .132, .311, .129*side, .138, .457, 'blue')
        m.ball(.116*side, .132, .385, .019, 'bronzeL', 1, 7)
        for i in range(3):
            # Lime leaches from the joint, leaving shorter runs towards the ends.
            x = side*(.102+i*.048)
            m.box(x-.011, -.185, .19-.018*(2-i), x+.011, -.181, .231, 'salt')
def troughwater(m, f, v): # on the trough: four pictures of the running water
    trough(m, 1, 0); m.cover(); q = (f - 1) / 4
    # Two drops land on opposite sides of the stream, inside the bowl.
    for i in range(2):
        t = (q+.5*i)%1
        m.ball((.026+t*.063)*(1-2*i), -.021, .254+.032*math.sin(math.pi*t), .009, 'foam', 1.3, 5)
    for i in range(4): t = i / 4; a = lambda u: (0, .05 - .05 * u, .38 - .13 * u * u); m.rod(a(t), a(t + .25), .011 + .003 * ((i + f) % 2), None, 'foam', 6)
    for i in range(6): g = i * 2.4 + 1; r = .03 + ((i * .37 + q) % 1) * .2; x, y = r * 1.35 * math.cos(g), -.03 + r * .4 * math.sin(g); m.box(max(-.32, x - .028), max(-.135, y - .006), .25, min(.32, x + .028), min(.075, y + .006), .2525, 'foam')
def poolrim(m, f, v): # the front side of a basin. v: 0 near to us, 1 on the far side, where you see the wall down to the water
    m.box(-.5, -.5, -.1 * v, .5, -.39, .035, 'travA'); [m.box(x + .005, -.5, .035, x + .495, -.38, .062, 'travL') for x in (-.5, 0)]
    detail.chip(m, .182, -.495, .062, .046, 'travB')
    for x in (-.292, .332):
        m.box(x, -.497, .06, x+.011, -.38, .064, 'travB')
        m.box(x, -.393, -.072*v, x+.023, -.386, .035, 'wetLime')
        if v:
            m.box(x-.174, -.392, -.044, x+.09, -.386, -.026, 'sandB')
    m.box(-.5, -.387, .016, .5, -.383, .029, 'scaleLime')


    civic.coping(m, False)

def poolcorner(m, f, v):
    civic.coping(m, True)
    m.box(.39, -.5, 0, .5, -.39, .035, 'travA'); m.box(.38, -.5, .035, .5, -.38, .062, 'travL')
    detail.chip(m, .44, -.492, .062, .032)
    m.box(.407, -.402, .062, .45, -.387, .064, 'travB')
def lilies(m, f, v): # on the water. f: 1 leaves, 2 with flowers
    m.r.seed(v + 81)
    for i in range(7): a = i * 2.1 + v; q = .05 + .032 * i; x, y = q * math.cos(a) + (.08, -.1)[v], q * .9 * math.sin(a); r = m.r.uniform(.045, .068); P = [(x + r * math.cos(b), y + r * math.sin(b)) for b in (a + .25 + k * 5.8 / 11 for k in range(12))] + [(x, y)]; m.prism(P, -.045, -.038, ('lily', 'vineA')[i % 2])
    if f == 2:
        for x, y in (((.1, .04), (.2, -.12)), ((-.1, .09), (-.2, -.1)))[v]:
            for i in range(5):
                a = i*TAU/5
                m.ball(x+.026*math.cos(a), y+.026*math.sin(a), -.022, .017, 'petal', .45, 6)
    if f == 2: [(m.ball(x, y, -.02, .03, 'whiteF', .7, 8), m.ball(x, y, -.005, .012, 'santL', 1, 5)) for x, y in (((.1, .04), (.2, -.12)), ((-.1, .09), (-.2, -.1)))[v]]


# ---------- stone ----------
def urn(m, f, v): # f: 1 winter, 2 flowers; v: 0 wide krater, 1 slim jar with ivy, 2 low bowl
    m.r.seed(v + 91); h = (.3, .26, .36)[v]; plinth(m, 0, 0, .15, h); top = h
    for side in (-1, 1):
        spray(m, side*.155, -.124*side, 0, .083, ('fern', 'bladeA', 'hayA'), v+side)
    if v == 0: m.turn(0, 0, h, [(.06, 0), (.05, .04), (.12, .1), (.16, .2), (.15, .27), (.19, .31), (.19, .33), (.15, .32)], 'potT', 18); m.turn(0, 0, h + .16, [(.157, 0), (.161, .03)], 'potD', 18); [m.rod((s * .155, 0, h + .13), (s * .2, 0, h + .23), .014, None, 'potT', 6) for s in (-1, 1)]; top = h + .32; r = .16
    if v == 1: m.turn(0, 0, h, [(.045, 0), (.1, .09), (.13, .2), (.115, .31), (.065, .38), (.075, .43), (.09, .44), (.06, .43)], 'potT', 16); m.turn(0, 0, h + .22, [(.131, 0), (.127, .035)], 'potD', 16); top = h + .43; r = .11
    if v == 2: m.turn(0, 0, h, [(.07, 0), (.05, .05), (.16, .1), (.21, .16), (.215, .18), (.17, .17)], 'potT', 18); top = h + .17; r = .18
    if f == 1: m.leaves(0, 0, top, r * .8, OLIVE, .55, 40, .034); return
    m.leaves(0, 0, top + .035, r * 1.08, CLIP, .72, 70, .036); on_ball(m, 0, 0, top + .04, r * 1.1, .75, 17, .026, (('roseA', 'roseL'), ('whiteF', 'roseL'), ('santL', 'whiteF'))[v], 0)
    for a in (.6, 2.2, 3.7, 5.1): [m.ball((r + .012) * math.cos(a + .1 * k), (r + .012) * math.sin(a + .1 * k), top - .035 * k, .02, ('clipA', 'vineL')[k % 2], .9, 5) for k in range(4 + (v == 1) * 2)]

# Walls stand on the border of two tiles. One picture is half a tile long, runs along x, and is drawn twice.
W, WALL, PWALL = .055, .5, .62
def cap(m, x0, x1, z, w=W): # two rows of roof tiles
    m.box(x0, -w-.036, z-.018, x1, w+.036, z+.018, 'woodD')
    n = max(1, round((x1-x0)/.1))
    k = (x1-x0)/n
    for i in range(n):
        a, b = x0+i*k, x0+(i+1)*k
        x = (a+b)/2
        for s in (-1, 1):
            y = s*(w+.055)
            m.add([(a, y, z+.012), (b, y, z+.012), (b, 0, z+.085), (a, 0, z+.085)],
                  [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], f'tile{m.family}Pan')
            m.rod((x, y+s*.007, z+.022), (x, 0, z+.097), .029, .021, f'tile{m.family}Roll', 8)
        m.rod((a, 0, z+.095), (b, 0, z+.095), .027, .021, m.hip_cap, 7)
        m.rod((a, 0, z+.095), (a+.014, 0, z+.095), .031, .027, f'tile{m.family}Cap', 7)


def wall_foot(m, v):
    for side in (-1, 1):
        x = .137*side if v%2 else -.094*side
        spray(m, x, side*(W+.033), 0, .068+.012*v, ('bladeA', 'bladeL', 'dryStem'), v+side)
        for t in (-.163, .078):
            m.box(t, side*(W+.013), .005, t+.014, side*(W+.015), .06, 'sandB')



def gwall(m, f, v): # v: 0 plain, 1 with ivy, 2 worn plaster that shows the brick
    wall_foot(m, v)
    for sign in (-1, 1):
        if v == 1:
            for i in range(3):
                garden_life.sprig(m, -.125+i*.127, sign*(W+.021), .209+i*.058,
                                  sign*1.16, .139, ('leafB','leafA','leafC'))
        elif v == 2:
            for i in range(4):
                x = .04+.035*math.cos(1.7*i)
                m.rod((x, sign*(W+.003), .23+.055*i),
                      (.04+.035*math.cos(1.7*(i+1)), sign*(W+.003), .285+.055*i),
                      .008, .006, 'travB', 4)
    m.r.seed(v + 101); m.box(-.25, -W, .09, .25, W, WALL, 'stuccoW'); m.box(-.25, -W - .012, 0, .25, W + .012, .09, 'travB'); cap(m, -.25, .25, WALL)
    if v == 1:
        for s in (-1, 1):
            for _ in range(15): x, z = m.r.gauss(0, .1), abs(m.r.gauss(.12, .17)); x = max(-.2, min(.2, x)); z = min(WALL - .03, z); m.leaves(x, s * (W + .008), z + .03, .045, LEAF, 1, 8, .03)
    if v == 2: [[m.box(x, s * W - (.004 if s < 0 else 0), z, x + .055, s * W + (.004 if s > 0 else 0), z + .024, 'brick') for x, z in ((-.12, .12), (-.06, .12), (-.09, .15), (-.03, .15), (-.06, .18), (.1, .36), (.04, .36), (.07, .39))] for s in (-1, 1)]
def pwall(m, f, v): # a painted wall: red below, and a garden on a pale ground. v: 0 tree, 1 birds, 2 garland, 3 a calm field between two pictures
    wall_foot(m, v)
    m.box(-.25, -W, .06, .25, W, PWALL, 'stuccoW'); m.box(-.25, -W - .012, 0, .25, W + .012, .06, 'travB'); cap(m, -.25, .25, PWALL)
    for s in (-1, 1):
        P = lambda x0, x1, z0, z1, mt, d=.004: m.box(x0, s * W, z0, x1, s * (W + d), z1, mt); P(-.25, .25, .06, .21, 'stuccoR'); P(-.25, .25, .205, .22, 'yellowP', .006); P(-.215, .215, .245, .575, ('sky', 'yellowP', 'sky', 'yellowP')[v]); y = s * (W + .006); dot = lambda x, z, r, mt: m.ball(x, y, z, r, mt, 1, 7)
        # Small blue diamonds and ochre borders run under the painted panels.
        P(-.25, .25, .107, .123, 'santL', .008)
        band = s*(W+.01)
        for x in (-.166, 0, .166):
            m.add([(x-.039, band, .16), (x, band, .126), (x+.039, band, .16),
                   (x, band, .194)], [(0, 1, 2, 3)], 'blue')
        if v == 0: P(-.01, .01, .25, .4, 'barkG', .008); [dot(x, z, .034, ('leafP', 'clipA')[i % 2]) for i, (x, z) in enumerate(((0, .47), (-.05, .43), (.05, .43), (-.025, .51), (.03, .5), (0, .4)))]; [dot(x, z, .011, 'fruitR') for x, z in ((-.04, .45), (.035, .47), (.005, .42))]; [dot(x, .262, .022, 'leafP') for x in (-.17, -.11, .1, .16)]
        if v == 1: [(dot(x, z, .024, 'sky' if k else 'whiteF'), dot(x + .024 * q, z + .017, .0135, 'sky' if k else 'whiteF'), P(min(x - .055 * q, x - .02 * q), max(x - .055 * q, x - .02 * q), z - .006, z + .006, 'lavB', .008)) for x, z, q, k in ((-.09, .33, 1, 0), (.1, .3, -1, 0), (.02, .47, 1, 1))]; [dot(x, .26 + .02 * (i % 2), .021, ('leafP', 'clipA')[i % 2]) for i, x in enumerate((-.19, -.15, -.02, .02, .17, .2))]
        if v == 3: P(-.215, .215, .245, .262, 'stuccoR', .006); P(-.215, .215, .558, .575, 'stuccoR', .006)
        if v == 2: [dot(-.2 + .4 * i / 12, .53 - .13 * 4 * (i / 12) * (1 - i / 12), .021, ('leafP', 'clipA', 'fruitR')[i % 3]) for i in range(13)]; [dot(x, z, .02, 'leafP') for x, z in ((-.03, .27), (.03, .27), (0, .3))]
def wallpost(m, f, v): # f: 1 where walls turn or meet, 2 where one ends; v: 0 garden wall, 1 painted wall
    for d in (-1, 1):
        m.box(-.103, d*.093, .115, .103, d*.103, .14, 'travA' if not v else 'stuccoR')
    h = (WALL, PWALL)[v] + .07; w = .095; m.box(-w - .015, -w - .015, 0, w + .015, w + .015, .1, 'travB'); m.box(-w, -w, .1, w, w, h, 'stuccoW'); m.box(-w - .025, -w - .025, h, w + .025, w + .025, h + .04, 'travL')
    if v: m.box(-w - .004, -w - .004, .1, w + .004, w + .004, .24, 'stuccoR')
    if v:
        m.box(-.101, -.101, .212, .101, .101, .232, 'santL')
        m.box(-.099, -.099, h-.062, .099, .099, h-.034, 'blue')
    if f == 1: m.hip(-w, -w, w, w, h + .055, .07, .03)
    else: m.cyl(0, 0, h + .04, h + .07, .05, None, 'potD', 10); m.ball(0, 0, h + .135, .075, 'potT', 1, 14); m.ball(0, 0, h + .215, .02, 'potD', 1, 7)
def gatepier(m, f, v): # beside the opening for a street; v as for the post
    m.box(-.092, -.092, .299, .092, .092, .327, 'travA')
    m.box(-.09, -.09, .327, .09, .09, .346, 'travL')
    w = .085; m.box(-w - .015, -w - .015, 0, w + .015, w + .015, .1, 'travB'); m.box(-w, -w, .1, w, w, .9, 'stuccoW'); m.box(-w - .005, -w - .005, .1, w + .005, w + .005, .3, 'stuccoR'); m.box(-w - .02, -w - .02, .9, w + .02, w + .02, .935, 'travL')
    for side in 'frbl':
        detail.frieze(m, (-w, -w, w, w), side, 0, .17, .789, .012, 'stuccoR', 'yellowP')
        m.on((-w, -w, w, w), side, .032, .05, .3, .788, 0, .005, 'travL')
    detail.moss(m, -.063, .08, .104, .56)
    civic.garden_gate(m, False, v)
def gatearch(m, f, v): # over the street, along x, on two piers
    w = .085; n = 12
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n; X, Z = (lambda t: .33 * math.cos(t)), (lambda t: .935 + .15 * math.sin(t)); m.add([(x, y, z) for y in (-w, w) for x, z in ((X(a), Z(a)), (X(b), Z(b)), (X(b), 1.16), (X(a), 1.16))], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1)], 'stuccoW'); m.add([(x, y, z) for y in (-w - .006, w + .006) for x, z in ((X(a), Z(a)), (X(b), Z(b)), (X(b) * 1.13, Z(b) + .035), (X(a) * 1.13, Z(a) + .035))], [(0, 1, 2, 3), (4, 7, 6, 5)], 'travL')
    for s in (-1, 1): m.box(s * .33, -w, .935, s * .505, w, 1.16, 'stuccoW')
    m.box(-.53, -w - .02, 1.16, .53, w + .02, 1.185, 'travL'); m.at(0, 0, 0); cap(m, -.53, .53, 1.185, w)
    if v: garland(m, (-.4, -w - .02, 1.14), (.4, -w - .02, 1.14), .05, 13); garland(m, (-.4, w + .02, 1.14), (.4, w + .02, 1.14), .05, 13)
    for s in (-1, 1):
        for x in (-.405, .405):
            m.rod((x, s*w, 1.052), (x, s*.104, 1.052), .052, None, 'verdigris', 9)
            m.rod((x, s*.103, 1.052), (x, s*.111, 1.052), .024, None, 'bronzeL', 6)
        for i in (2, 4, 6, 8, 10):
            a = i*math.pi/12
            m.rod((X(a), s*.092, Z(a)), (1.13*X(a), s*.092, Z(a)+.035), .006, None, 'travB', 5)


# ---------- the street ----------
    civic.garden_gate(m, True, v)

def bench(m, f, v): # a timber seat on two stone feet; v: 0 without, 1 with a back
    for y in (-.069, .074):
        m.box(-.25, y-.013, .122, .25, y+.013, .172, 'woodD')
    for x in (-.25, .25):
        m.box(x-.058, -.098, .031, x+.058, .106, .054, 'travA')
    # A scarf joint and pegs under the end of the seat, outside the sitting mask.
    m.box(.282, -.09, .138, .344, .095, .171, 'woodD')
    for s in (-1, 1):
        m.ball(.312, .09*s, .153, .014, 'bronze', 1, 6)
        garden_life.sprig(m, -.297, s*.104, .003, s*1.94, .071, WEED)
    for x in (-.25, .25):
        for y in (-.062, .064):
            m.cyl(x, y, .195, .199, .012, None, 'woodD', 6)
        litter(m, x, .055, .106, int(27*x), z=.006, count=5)
    for x in (-.25, .25): m.box(x - .05, -.09, 0, x + .05, .1, .05, 'travB'); m.box(x - .035, -.075, .05, x + .035, .085, .15, 'travA'); m.box(x - .05, -.09, .15, x + .05, .1, .172, 'travL')
    for i in range(3): m.box(-.37, -.088 + i * .062, .172, .37, -.036 + i * .062, .196, ('woodL', 'wood', 'woodL')[i])
    if v:
        for x in (-.27, .27): m.rod((x, .08, .17), (x, .125, .39), .014, None, 'wood', 6)
        for z, y in ((.29, .102), (.36, .117)): m.box(-.35, y - .008, z - .022, .35, y + .012, z + .022, 'woodL')
SITTERS = (dict(actor='oldman', tunic='cream', long=True, hair='hairG', skin='skinD', mantle='slate', beard=True),
           dict(actor='womanA', tunic='blue', long=True, head='bun', hem='white', belt='cream'),
           dict(actor='manD', tunic='ochre', hair='hairR', belt='leather', hem='woodL'))
def benchsit(m, f, v): # on a bench: 0 an old man, 1 a woman, 2 two who talk
    bench(m, 1, 0); m.cover()
    def sit(x, look, turn=0, k=1.24): put(m, lambda q: body(q, dict(hip=(0, .03, .185 / TALL), lean=.06, turn=turn, nod=.12, feet=((-.035, -.115, -.005), (.035, -.12, -.005)), hands=[(-.045, -.08, .198), (.05, -.085, .188)], elbows=((-1, .2, -.4), (1, .2, -.4))), **look), x, 0, .005, 0, k)
    if v == 2: sit(-.13, SITTERS[2], .5); sit(.14, SITTERS[1], -.5)
    else: sit((.1, -.12)[v], SITTERS[v], (-.15, .2)[v])

def plane_tree(m, f, k, seed):
    m.r.seed(seed)
    trunk(m, 0, 0, .62*k, .075*k, (.02, 0), 'planeS')
    # The outer bark flakes from the widening trunk, leaving irregular pale patches.
    for i in range(13):
        a = i*2.4
        z = k*(.085 + .042*i)
        r = k*(.076-.0018*i)
        x, y = .02*z/k + r*math.cos(a), r*math.sin(a)
        m.rod((x, y, z), (x+.011, y-.008, z+.056*k), .02*k, .011*k,
              ('planeS', 'barkG', 'sandL', 'travA')[i%4], 5)
    leaves = {1: ('planeA', 'planeL', 'planeL'), 2: PLANE, 3: GOLD}
    for i, (x, y, z, r) in enumerate((
        (0, 0, 1.523, .335), (.4, .154, 1.035, .249), (-.407, -.109, 1.125, .254),
        (.015, -.302, 1.16, .221), (-.04, .394, 1.18, .214),
        (.312, -.152, 1.32, .196), (-.284, .158, 1.354, .203),
    )):
        tip = (x*k, y*k, z*k)
        colours = PLANE if f == 3 and i%3 == 2 else leaves.get(f)
        bough(m, (.02, 0, .58*k), tip, r*k, colours,
              seed+3*i, .83, 'planeS', .044*k, fullness=.78 if f == 1 else 1)
        if f in (3, 4):
            for d in (-1, 1):
                end = (x*k+.048*d, y*k-.04, z*k-.123-.037*d)
                m.rod(tip, end, .006, .004, 'barkL', 4)
                m.ball(*end, .022, 'barkG', 1.15, 6)
    # Cut back above head height. The callus rolls around a pale pruning scar.
    for sign in (-1, 1):
        a = (.014, 0, .47*k)
        b = (.103*sign, -.052*sign, .569*k)
        m.rod(a, b, .053*k, .038*k, 'planeS', 8)
        m.rod(b, (b[0]+.012*sign, b[1]-.01*sign, b[2]+.012), .029*k, None, 'sandL', 8)
    if f >= 3:
        litter(m, 0, 0, .367, seed, GOLD, count=20)


def planetree(m, f, v): plane_tree(m, f, 1.12, 111)
def kerbtree(m, f, v): plane_tree(m, f, (.86, .8)[v], 113 + v)
def treebase(m, f, v): # round the foot of a tree. v: 0 a round stone seat, 1 a square of stones, 2 a small bed; f: 1 without, 2 with flowers
    m.r.seed(v + 121)
    if v == 0:
        detail.joints(m, .203, .4, .166, 12)
    elif v == 1:
        for i in (-.144, .12):
            for d in (-1, 1):
                m.box(i, d*.23, .045, i+.012, d*.3, .048, 'travB')
    else:
        detail.joints(m, .28, .345, .061, 10)
    if v == 0:
        ring_wall(m, 0, 0, .2, .4, .12, .165, 'gardenLip', 28)
        ring_wall(m, 0, 0, .23, .36, 0, .12, 'gardenSlab', 28)
        m.cyl(0, 0, 0, .1, .23, None, 'soil', 20)
        for i in range(7):
            a = i * TAU / 7
            m.leaves(.15 * math.cos(a), .15 * math.sin(a), .11, .055, CLIP, .7, 11, .03)
    if v == 1:
        m.box(-.24, -.24, 0, .24, .24, .02, 'soil')
        for a, b, c, d in ((-.3, -.3, .3, -.23), (-.3, .23, .3, .3),
                           (-.3, -.23, -.23, .23), (.23, -.23, .3, .23)):
            m.box(a, b, 0, c, d, .045, 'gardenSlab')
    if v == 2:
        ring_wall(m, 0, 0, .28, .345, 0, .06, 'gardenSlab', 24); m.cyl(0, 0, 0, .03, .29, None, 'soil', 22)
        for i in range(9): a = i * TAU / 9; x, y = .2 * math.cos(a), .2 * math.sin(a); m.leaves(x, y, .05, .06, CLIP, .7, 13, .03); f == 2 and on_ball(m, x, y, .055, .062, .8, 5, .017, ('violet', 'whiteF'), .2)

def pergolapost(m, f, v):
    pillar(m, 0, 0, .9, .05)
    m.cyl(0, 0, .296, .32, .054, None, 'travA', 12)
    m.cyl(0, 0, .808, .83, .052, None, 'travA', 12)
    m.cyl(0, 0, .767, .797, .05, None, 'blue', 12)
    m.cyl(0, 0, .797, .808, .052, None, 'santL', 12)
    for z in (.22, .58):
        m.cyl(0, 0, z, z+.028, .068, None, 'rope', 10)
        m.rod((0, -.063, z+.018), (.045, -.074, z-.059), .012, .006, 'rope', 5)
    m.rod((-.048, -.034, .012), (.033, -.048, .53), .013, .009, 'barkG', 5)
    m.rod((.033, -.048, .53), (-.039, -.04, .903), .009, .006, 'barkL', 5)

ROOF = .91
def pergola(m, f, v): # the roof over one tile, along x. f: 1 bare, 2 young leaves, 3 full, 4 autumn; v: two ways to grow
    m.r.seed(f * 3 + v + 131)
    for y in (-.4, .4): m.box(-.5, y - .03, ROOF, .5, y + .03, ROOF + .055, 'woodL')
    for i in range(5): x = -.4 + i * .2; m.box(x - .014, -.5, ROOF + .055, x + .014, .5, ROOF + .085, 'wood')
    for x in (-.4, .4):
        for y in (-.4, .4):
            trellis(m, x, y, ROOF)
    leafy_roof(m, -.49, -.45, .49, .45, ROOF + .09, f)
    garden_life.trained_vine(m, f, v, ROOF)
def pergolacross(m, f, v): # the same where ways meet or turn, or where it stands alone
    m.r.seed(f * 3 + v + 137)
    for y in (-.4, .4): m.box(-.5, y - .03, ROOF, .5, y + .03, ROOF + .055, 'woodL')
    for x in (-.4, .4): m.box(x - .03, -.5, ROOF + .003, x + .03, .5, ROOF + .058, 'woodL')
    for i in range(4): x = -.27 + i * .18; m.box(x - .014, -.46, ROOF + .058, x + .014, .46, ROOF + .085, 'wood')
    for x in (-.27, .27):
        for y in (-.4, .4):
            trellis(m, x, y, ROOF)
    leafy_roof(m, -.47, -.47, .47, .47, ROOF + .09, f)
    garden_life.trained_vine(m, f, 1, ROOF)


# ---------- sacred. f: 1 with its keeper, 2 cold ----------
def flame(m, x, y, z, k=1): m.turn(x, y, z, [(.03 * k, 0), (.026 * k, .035 * k), (.002, .1 * k)], 'fire', 7)
def crossroads(m, f, v): # the shrine of the crossroads: two spirits and a snake on the wall, an altar before it
    m.box(-.36, -.42, 0, .36, .36, .035, 'travB'); m.box(-.31, -.02, .035, .31, .33, .22, 'stuccoW'); m.box(-.312, -.022, .035, .312, .332, .09, 'stuccoR'); m.box(-.33, -.05, .22, .33, .35, .255, 'travL')
    m.box(-.29, .12, .255, .29, .32, .68, 'stuccoW'); m.box(-.25, .112, .28, .25, .122, .64, 'yellowP')
    for x in (-.13, .13): m.ball(x, .105, .545, .026, 'godS', 1, 8); m.turn(x, .1, .4, [(.05, 0), (.034, .07), (.03, .12)], ('votiveRed', 'clipB')[x > 0], 8); m.rod((x, .1, .5), (x * 1.6, .1, .58), .01, None, 'godS', 5)
    for i in range(9): m.ball(-.18 + i * .045, .108, .33 + .018 * math.sin(i * 1.5), .015, 'bronzeG', 1, 6)
    for x in (-.27, .27): m.column(x, .0, .255, .68, .03, 'travL', 'travA')
    m.box(-.34, -.06, .68, .34, .35, .725, 'travL'); m.add([(-.34, -.05, .725), (.34, -.05, .725), (0, -.05, .87)], [(0, 1, 2)], 'stuccoW'); m.slope((-.37, .37, .72), (-.37, -.08, .72), (0, -.08, .885), (0, .37, .885), .09); m.slope((.37, -.08, .72), (.37, .37, .72), (0, .37, .885), (0, -.08, .885), .09); m.ridge((0, -.08, .89), (0, .37, .89))
    m.box(-.09, -.35, .035, .09, -.2, .2, 'travA'); m.box(-.11, -.37, .2, .11, -.18, .23, 'travL')
    if f == 1: flame(m, 0, -.275, .23, 1.1); garland(m, (-.27, -.05, .66), (.27, -.05, .66), .07, 10); [m.ball(x, -.03, .275, .024, c, .7, 7) for x, c in ((-.12, 'bread'), (-.06, 'fruitR'), (.1, 'whiteF'))]; m.jar(.22, -.3, .035, .7, 'samian')
    else: m.ball(.02, -.27, .235, .035, 'iron', .3, 8); blades(m, .3, -.36, .13, 8, ('weedA', 'weedL')); [m.ball(x, y, .04, .022, 'autB', .3, 5) for x, y in ((-.2, -.3), (-.24, -.22), (.18, -.1))]
    detail.sill(m, 0, -.42, .035, .28, .056)
    detail.frieze(m, (-.29, .12, .29, .32), 'b', 0, .58, .565, .008, 'stuccoR')
    detail.chip(m, -.035, -.37, .23)
    if f == 1: detail.dish(m, -.193, -.271, .035)
    civic.shrine(m, crossroads=True, kept=f == 1)
def offering(m, f, v): # a table for gifts
    m.box(-.33, -.26, 0, .33, .26, .03, 'travB')
    for x in (-.23, .23): m.box(x - .035, -.12, .03, x + .035, .12, .3, 'wood'); m.box(x - .05, -.14, .03, x + .05, .14, .06, 'woodD')
    m.box(-.3, -.17, .3, .3, .17, .34, 'woodL')
    if f == 1:
        m.box(-.12, -.178, .2, .12, .178, .346, 'stuccoR'); m.basket(-.2, .02, .34, .95, 'bread'); m.turn(.2, -.04, .34, [(.05, 0), (.075, .025)], 'potT', 12); [m.ball(.2 + a, -.04 + b, .375, .024, c, 1, 7) for a, b, c in ((-.02, 0, 'fruitR'), (.024, .012, 'santL'), (0, -.026, 'fruitR'))]; m.jar(.02, .07, .346, .95, 'samian'); m.turn(0, -.08, .346, [(.03, 0), (.04, .02)], 'bronzeL', 9); flame(m, 0, -.08, .366, .55); garland(m, (-.29, -.18, .31), (.29, -.18, .31), .06, 10)
    else: m.turn(.17, -.02, .34, [(.05, 0), (.075, .025)], 'potT', 12); m.ball(-.12, .04, .345, .028, 'autB', .3, 6); m.ball(-.04, -.06, .345, .022, 'autA', .3, 6)
    for x in (-.232, .232):
        detail.nails(m, x, -.137, .34)
        for y in (-.101, .088):
            m.box(x-.04, y, .243, x+.04, y+.024, .305, 'oiled')
    if f == 1:
        for x in (-.093, .093):
            m.box(x, -.182, .201, x+.018, -.178, .346, 'yellowP')
            m.box(x, -.178, .346, x+.018, .178, .348, 'yellowP')
    else:
        detail.moss(m, -.235, .155, .03)
    civic.gifts(m, f == 1)
def godfigure(m, f, v): # marble, larger than life, with paint only on a few parts; v: 0 Minerva, 1 Ceres, 2 Apollo who strides, 3 Hercules
    H = .56; m.box(-.27, -.27, 0, .27, .27, .05, 'travB'); m.box(-.225, -.225, .05, .225, .225, .1, 'travA'); plinth(m, 0, 0, .165, H); m.box(-.115, -.1665, .2, .115, -.16, .42, 'stuccoR'); LOOK = dict(skin='marbL', hair='marbB', belt='marbB'); stand = dict(hip=(0, 0, .19), lean=0, feet=((-.034, -.01, 0), (.034, .015, 0)))
    def figure(draw): put(m, draw, 0, 0, H, 0, 1.72)
    def minerva(q): body(q, {**stand, 'hands': [(-.1, -.03, .22), (.1, -.05, .33)]}, tunic='marbA', long=True, hem='marbB', head='helmet', mantle='marbL', **LOOK); q.rod((.1, -.05, .01), (.1, -.05, .53), .009, None, 'bronzeL', 6); q.rod((.1, -.05, .53), (.1, -.05, .58), .016, .002, 'bronzeL', 5); [q.ball(-.112, -.05 + .002 * k, .06 + .022 * k, .058 * math.sin(math.pi * (k + 1) / 7), 'stuccoR', .5, 9) for k in range(6)]
    def ceres(q): body(q, {**stand, 'hands': [(-.085, -.085, .27), (.095, -.04, .34)]}, tunic='marbA', long=True, hem='marbB', mantle='marbL', head='veil', **LOOK); [q.rod((-.085, -.088, .27), (-.085 + a, -.1, .37), .006, .012, 'wheatL', 5) for a in (-.03, -.01, .012, .03)]; q.rod((.095, -.04, .08), (.095, -.04, .48), .012, None, 'bronze', 6); q.ball(.095, -.04, .49, .018, 'bronzeL', 1.2, 7)
    def apollo(q): body(q, dict(hip=(0, 0, .185), lean=.12, feet=((-.034, -.1, 0), (.034, .09, 0)), hands=[(-.09, -.1, .26), (.1, .0, .2)]), tunic='marbA', long=False, hem='marbB', mantle='stuccoR', **LOOK); P = [(-.09, -.11 - .045 * math.sin(math.pi * t), .13 + .28 * t) for t in (0, .2, .4, .6, .8, 1)]; [q.rod(a, b, .008, None, 'bronzeL', 5) for a, b in zip(P, P[1:])]; q.cyl(.03, .1, 0, .16, .026, .02, 'marbB', 8)
    def hercules(q): body(q, {**stand, 'hands': [(-.095, -.03, .2), (.11, .01, .25)]}, tunic='marbA', beard=True, mantle='marbB', head='cap', **LOOK); q.rod((.115, 0, .25), (.13, -.05, .02), .014, .03, 'bronze', 8); q.ball(0, .0, .455, .044, 'marbB', .8, 9)
    figure((minerva, ceres, apollo, hercules)[v])
    if f == 1: garland(m, (-.19, -.2, H - .04), (.19, -.2, H - .04), .06, 9); m.turn(.0, -.36, 0, [(.05, 0), (.075, .03)], 'potT', 10); [m.ball(a, -.36 + b, .04, .02, c, .8, 6) for a, b, c in ((-.02, 0, 'bread'), (.022, .01, 'fruitR'))]
    else: blades(m, -.25, -.23, .12, 8, ('weedA', 'weedL')); blades(m, .24, .23, .11, 7, ('weedA', 'weedL'))
    street.plaque(m, .165, .56, True)
    civic.votives(m, f, v)


# ---------- memory ----------
def trophy(m, f, v): # a post with what the town is proud of; v: 0 harvest, 1 voyage, 2 a work that is finished
    m.box(-.3, -.3, 0, .3, .3, .05, 'travB'); plinth(m, 0, 0, .19, .3); m.box(-.13, -.202, .1, .13, -.19, .22, 'travL'); [m.box(-.105, -.2045, .125 + i * .03, .105 - .03 * (i == 0), -.2, .133 + i * .03, 'travB') for i in range(3)]
    if v == 0:
        m.rod((0, 0, .3), (0, 0, .98), .022, .018, 'wood', 7)
        for a in (0, 2.1, 4.2): x, y = .085 * math.cos(a), .085 * math.sin(a); m.turn(x, y, .3, [(.07, 0), (.045, .13), (.055, .2), (.1, .32), (.05, .36)], 'wheat', 12); m.cyl(x, y, .42, .45, .052, None, 'wheatD', 10); [m.rod((x + .07 * math.cos(g), y + .07 * math.sin(g), .6), (x + .115 * math.cos(g), y + .115 * math.sin(g), .7), .014, .005, 'wheatL', 4) for g in range(7)]
        for s in (-1, 1): m.rod((0, -.02, .8), (s * .2, -.02, .93), .009, None, 'woodL', 5); P = [(s * (.2 + .06 * math.sin(t)), -.02, .93 + .075 * (1 - math.cos(t))) for t in (0, .7, 1.4, 2.1, 2.7)]; [m.rod(a, b, .012, None, 'steel', 5) for a, b in zip(P, P[1:])]
        m.ball(0, 0, 1.0, .035, 'bronzeL', 1, 9); garland(m, (-.1, -.12, .52), (.1, -.12, .52), .03, 5)
    if v == 1:
        m.rod((0, 0, .3), (0, 0, .88), .03, None, 'iron', 8); m.rod((-.15, 0, .82), (.15, 0, .82), .022, None, 'wood', 7); m.cyl(0, 0, .9, .915, .045, None, 'iron', 10); P = [(.2 * math.sin(t), 0, .53 - .2 * math.cos(t)) for t in (-1.25, -.8, -.4, 0, .4, .8, 1.25)]; [m.rod(a, b, .026, None, 'iron', 7) for a, b in zip(P, P[1:])]
        for s in (-1, 1): m.rod((s * .19, 0, .47), (s * .235, 0, .53), .04, .003, 'iron', 5); m.rod((s * .15, .08, .3), (-s * .13, .1, 1.0), .013, None, 'woodL', 6); m.box(-s * .13 - .035, .088, .98, -s * .13 + .035, .108, 1.16, 'woodL')
        P = [(.045 * math.cos(t), -.04, .87 + .045 * math.sin(t)) for t in range(7)]; m.rod((.0, -.03, .8), (.14, -.08, .32), .012, None, 'rope', 5)
    if v == 2:
        m.column(0, 0, .3, .98, .075, 'travL', 'travA'); m.box(-.12, -.12, .98, .12, .12, 1.02, 'travL'); m.turn(0, 0, 1.02, [(.05, 0), (.03, .04), (.085, .1), (.095, .13)], 'bronze', 12); m.ball(0, 0, 1.17, .05, 'gold', 1, 10); garland(m, (-.09, -.09, .82), (.09, -.09, .82), .05, 6); m.box(-.055, -.09, .5, .055, -.076, .64, 'bronze')
    street.plaque(m, .19, .3, False)
    civic.trophy(m, v)


# ---------- the finer pictures of public buildings, where the place is Fine ----------
def wellfine(m, f, v): # a round well with carved stone, two marble pillars and a tiled roof
    m.box(-.43, -.43, 0, .43, .43, .03, 'travA'); m.box(-.37, -.37, .03, .37, .37, .055, 'travL'); m.turn(0, 0, .055, [(.225, 0), (.225, .03), (.2, .045), (.195, .2), (.225, .215), (.225, .255), (.145, .255), (.145, .2)], 'travL', 22); m.cyl(0, 0, .16, .22, .145, None, 'waterS', 16)
    for i in range(10): a = i * TAU / 10; m.ball(.2 * math.cos(a), .2 * math.sin(a), .175 - .02 * (i % 2), .02, ('clipA', 'roseA')[i % 2], .8, 6)
    for x in (-.3, .3): m.column(x, 0, .055, .74, .036, 'travL', 'travA')
    m.box(-.37, -.05, .74, .37, .05, .79, 'travL'); m.rod((-.29, 0, .6), (.29, 0, .6), .022, None, 'woodL', 7); m.cyl(0, 0, .36, .6, .006, None, 'rope', 5); m.turn(0, 0, .3, [(.036, 0), (.052, .08)], 'bronze', 10)
    m.slope((-.42, -.21, .77), (.42, -.21, .77), (.42, 0, .92), (-.42, 0, .92)); m.slope((.42, .21, .77), (-.42, .21, .77), (-.42, 0, .92), (.42, 0, .92)); m.ridge((-.42, 0, .93), (.42, 0, .93)); [(m.ball(s * .42, 0, .965, .032, 'potT', 1.3, 8), m.add([(s * .4, -.19, .775), (s * .4, .19, .775), (s * .4, 0, .905)], [(0, 1, 2) if s > 0 else (2, 1, 0)], 'stuccoR')) for s in (-1, 1)]
    m.jar(.33, -.33, .03, 1.05); m.jar(-.34, -.3, .03, .85, 'samian')
    street.well(m, True)
def fountainfine(m, f, v): # f = picture of the moving water. A niche with a shell, a lion's head and a deep marble basin
    # Only the foam moves. Keep the same tiles, leaves and flowers in every frame.
    m.r.seed(8)
    m.box(-.45, -.45, 0, .45, .45, .03, 'travA'); R = (-.38, -.36, .38, .2); x0, y0, x1, y1 = R; m.box(x0, y0, .03, x1, y1, .08, 'travB')
    for q, w in (((x0, y0), (x1, y0 + .07)), ((x0, y1 - .07), (x1, y1)), ((x0, y0 + .07), (x0 + .07, y1 - .07)), ((x1 - .07, y0 + .07), (x1, y1 - .07))): m.box(*q, .08, *w, .25, 'travL')
    for q, w in (((x0 - .02, y0 - .02), (x1 + .02, y0 + .075)), ((x0 - .02, y0 + .075), (x0 + .075, y1)), ((x1 - .075, y0 + .075), (x1 + .02, y1))): m.box(*q, .25, *w, .28, 'travL')
    m.box(x0 + .06, y0 + .06, .08, x1 - .06, y1 - .06, .2, 'waterS'); m.box(-.3, .14, .03, .3, .4, .74, 'travA'); m.box(-.31, .135, .03, .31, .405, .28, 'stuccoR'); m.box(-.21, .128, .3, .21, .14, .6, 'sky')
    for i in range(9): a = math.pi * i / 8; m.rod((0, .126, .47), (.17 * math.cos(a), .12, .47 + .16 * math.sin(a)), .012, .024, 'travL', 6)
    for x in (-.255, .255): m.column(x, .1, .28, .74, .032, 'travL', 'travA')
    m.box(-.33, .05, .74, .33, .42, .785, 'travL'); m.add([(-.33, .06, .785), (.33, .06, .785), (0, .06, .92)], [(0, 1, 2)], 'stuccoW'); m.slope((-.36, .44, .78), (-.36, .03, .78), (0, .03, .94), (0, .44, .94), .09); m.slope((.36, .03, .78), (.36, .44, .78), (0, .44, .94), (0, .03, .94), .09); m.ridge((0, .03, .945), (0, .44, .945)); m.ball(0, .03, .98, .034, 'potT', 1.3, 8)
    m.ball(0, .11, .42, .058, 'bronze', 1, 10); m.ball(0, .075, .41, .03, 'bronzeL', 1, 8)
    for i in range(5): t = i / 4; a = lambda q: (0, .06 - q * .17, .41 - q * q * .21); m.rod(a(t * .8), a(min(1, t * .8 + .22)), .017, .02, 'foam', 6)
    for i in range(8): g = i * 2.4 + f * .8; q = .05 + ((i * .37 + f * .25) % 1) * .2; x, y = q * 1.2 * math.cos(g), -.1 + q * math.sin(g) * .62; m.box(x - .022, y - .007, .2, x + .022, y + .007, .2025, 'foam')
    pot(m, -.4, .3, .03, .62); m.leaves(-.4, .3, .25, .1, CLIP, .8, 40, .034); on_ball(m, -.4, .3, .26, .1, .8, 7, .02, ('roseA', 'roseL'), .1); m.jar(.4, -.4, .03, .85)
    street.fountain(m, True)
# The painted figure uses wall pigments, but is too small for a stone finish.
S['votiveStone'], S['votiveRed'] = S['travL'], S['stuccoR']
def shrinefine(m, f, v): # four pillars, a painted god, laurels in pots and a marble altar
    m.box(-.46, -.46, 0, .46, .46, .03, 'travA'); m.box(-.38, -.16, .03, .38, .42, .1, 'travB'); m.box(-.35, -.13, .1, .35, .41, .16, 'travA'); m.box(-.2, -.24, .03, .2, -.16, .09, 'travA'); m.box(-.3, .1, .16, .3, .38, .68, 'stuccoW'); m.box(-.302, .098, .16, .302, .382, .32, 'stuccoR'); m.box(-.17, .088, .18, .17, .1, .62, 'sky')
    m.box(-.07, .03, .16, .07, .09, .23, 'travL'); put(m, lambda q: body(q, dict(hip=(0, 0, .19), lean=0, feet=((-.03, 0, 0), (.03, 0, 0)), hands=[(-.09, -.05, .25), (.085, -.02, .33)]), tunic='votiveStone', long=True, skin='votiveStone', hair='bronzeL', mantle='votiveRed', belt='bronzeL'), 0, .06, .23, 0, .78)
    for x in (-.29, -.1, .1, .29): m.column(x, -.08, .16, .7, .03, 'travL', 'travL')
    m.box(-.37, -.14, .7, .37, .41, .755, 'travL'); m.box(-.372, -.142, .715, .372, .412, .738, 'stuccoR'); m.add([(-.37, -.13, .755), (.37, -.13, .755), (0, -.13, .93)], [(0, 1, 2)], 'yellowP'); m.ball(0, -.135, .82, .035, 'bronzeL', 1, 9); m.slope((-.4, .44, .75), (-.4, -.17, .75), (0, -.17, .945), (0, .44, .945), .08); m.slope((.4, -.17, .75), (.4, .44, .75), (0, .44, .945), (0, -.17, .945), .08); m.ridge((0, -.17, .95), (0, .44, .95))
    # Fired rosettes sit on the straight fascia, below the eaves.
    for x, z in ((0, .96), (-.376, .747), (.376, .747)):
        m.rod((x, -.169, z), (x, -.19, z), .036, None, 'potT', 10)
        m.rod((x, -.19, z), (x, -.197, z), .018, None, 'gold', 8)
    m.cyl(0, -.36, .03, .22, .075, .07, 'travL', 14); m.cyl(0, -.36, .22, .25, .095, None, 'travL', 14); flame(m, 0, -.36, .25, 1.1); garland(m, (-.28, -.12, .66), (.28, -.12, .66), .07, 12)
    for x in (-.38, .38): pot(m, x, -.36, .03, .5); m.turn(x, -.36, .15, [(.03, 0), (.085, .06), (.07, .2), (.005, .36)], 'clipA', 10); m.leaves(x, -.36, .27, .08, LEAF, 1.5, 34, .03)
    street.shrine(m, True)
def fine_shaft(m):
    T = (-.8, -.76, -.14, -.1); m.box(*T[:2], WATCH_JOIN, *T[2:], WATCH_UP, 'stuccoW'); m.box(-.835, -.795, 1.38, -.105, -.065, 1.42, 'travL'); m.box(-.81, -.77, WATCH_UP - .13, -.13, -.09, WATCH_UP - .05, 'stuccoR')
    for s in 'flrb': m.window(T, s, .33, 1.46, .13, .17, 'stuccoR', 'travL')
    watch_look(m, -.9, -.86, -.04, 0, WATCH_UP, 'travL', 'travL', 'travL')
def watchfine_top(m, f, v): fine_shaft(m); m.over = 'bare'
def watchfine(m, f, v): # on 2 x 2 tiles: the same guard house, plastered and painted. Its look-out is a picture of its own: see watch() in town.py
    fine_shaft(m); ghost(m)
    m.box(-.89, -.89, 0, .89, .89, .012, 'travA'); R = (-.82, -.3, .82, .8); m.box(*R[:2], 0, *R[2:], .54, 'stuccoW'); m.box(-.83, -.31, 0, .83, .81, .16, 'stuccoR'); m.box(-.85, -.33, 0, .85, .83, .05, 'travB'); m.box(-.85, -.33, .5, .85, .83, .545, 'travL')
    T = (-.8, -.76, -.14, -.1); m.box(*T[:2], 0, *T[2:], WATCH_JOIN + .02, 'stuccoW'); m.box(-.81, -.77, 0, -.13, -.09, .16, 'stuccoR'); m.box(-.83, -.79, 0, -.11, -.07, .05, 'travB')
    for z in (.5, .96): m.box(-.835, -.795, z, -.105, -.065, z + .04, 'travL')
    for s in 'flrb': m.window(T, s, .33, .66, .14, .21, 'stuccoR', 'travL')
    m.door(R, 'f', 1.2, .28, .42, 'woodL', 'travL'); [m.window(R, 'f', u, .24, .12, .16, 'clipB', 'travL') for u in (.86, 1.52)]
    for t in (.25, .55, .85): m.window(R, 'r', t, .24, .11, .16, None, 'travL'); m.window(R, 'l', t, .24, .11, .16, None, 'travL')
    for t in (.3, .82, 1.34): m.window(R, 'b', t, .24, .11, .16, None, 'travL')
    m.gable(-.82, -.3, .82, .8, .545, .28, 'x', 'stuccoW'); garland(m, (.18, -.33, .53), (.58, -.33, .53), .04, 8)
    for x in (.14, .66): pot(m, x, -.48, .012, .62); clipped_ball(m, x, -.48, .27, .1)
    if getattr(m, 'works_detail', False): civic.watch(m, True)
    m.box(-.1, -.82, .012, .6, -.72, .1, 'travA'); m.box(-.12, -.84, .1, .62, -.7, .13, 'travL')


# name: (function, size in tiles, seasons, states or frames, variants)
MODELS = {
    'herbs': (herbs, 1, [1, 2, 3, 4], 3), 'roses': (roses, 1, [1, 2, 3, 4], 2), 'bedcone': (bedcone, 1, [1, 2], 1), 'bededge': (bededge, 1, [1], 1), 'bedcorner': (bedcorner, 1, [1], 1),
    'hedge': (hedge, 1, list(range(1, 17)), 2), 'hedgepier': (hedgepier, 1, [1], 1), 'hedgearch': (hedgearch, 1, [1], 1),
    'clippedbird': (clippedbird, 1, [1, 2], 1), 'topiary': (topiary, 1, [1, 2], 2), 'fruitpot': (fruitpot, 1, [1, 2, 3, 4, 5], 1),
    'flowerring': (flowerring, 2, [1, 2, 3, 4], 2), 'arbour': (arbour, 2, [1, 2, 3, 4], 1), 'orchard': (orchard, 3, [1, 2], 1),
    'trough': (trough, 1, [1, 2], 1), 'troughwater': (troughwater, 1, [1, 2, 3, 4], 1), 'poolrim': (poolrim, 1, [1], 2), 'poolcorner': (poolcorner, 1, [1], 1), 'lilies': (lilies, 1, [1, 2], 2),
    'urn': (urn, 1, [1, 2], 3), 'gwall': (gwall, 1, [1], 3), 'pwall': (pwall, 1, [1], 4), 'wallpost': (wallpost, 1, [1, 2], 2), 'gatepier': (gatepier, 1, [1], 1), 'gatearch': (gatearch, 1, [1], 2),
    'gbench': (bench, 1, [1], 2), 'benchsit': (benchsit, 1, [1], 3), 'planetree': (planetree, 1, [1, 2, 3, 4], 1), 'kerbtree': (kerbtree, 1, [1, 2, 3, 4], 2), 'treebase': (treebase, 1, [1, 2], 3),
    'pergolapost': (pergolapost, 1, [1], 1), 'pergola': (pergola, 1, [1, 2, 3, 4], 2), 'pergolacross': (pergolacross, 1, [1, 2, 3, 4], 1),
    'crossroads': (crossroads, 1, [1, 2], 1), 'offering': (offering, 1, [1, 2], 1), 'godfigure': (godfigure, 1, [1, 2], 4), 'trophy': (trophy, 1, [1], 3),
    'wellfine': (wellfine, 1, [1], 1), 'fountainfine': (fountainfine, 1, [1, 2, 3, 4], 1), 'shrinefine': (shrinefine, 1, [1], 1), 'watchfine': (watchfine, 2, [1], 1), 'watchfine_top': (watchfine_top, 2, [1], 1),
}
# The same from all sides, or from two opposite ones.
ONE_SIDE = {'herbs', 'roses', 'bedcone', 'hedge', 'hedgepier', 'topiary', 'fruitpot', 'flowerring', 'lilies', 'urn', 'wallpost', 'gatepier', 'planetree', 'kerbtree', 'treebase', 'pergolapost', 'pergolacross'}
TWO_SIDES = {'hedgearch', 'gwall', 'pwall', 'gatearch', 'pergola'}

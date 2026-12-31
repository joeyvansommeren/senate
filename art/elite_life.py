# What lies on the houses of elite.py. Each layer has the anchor and the side of its house, and f is the level.
#
# elite_open     somebody lives there: open shutters, a door ajar, cloth and cushions
# elite_shut     nobody does: planks before the doors, a dry basin, weeds and dust. Never together with one of the others
# elite_water    levels 2 to 4, v = 0 to 3: the moving water
# elite_bloom    v = 0 spring, 1 summer, 2 autumn: roses, vines and pots. In winter there is no picture
# elite_lamps    on elite_open: lamps burn, and light shows in the windows
# elite_birds    level 4, v = 0 or 1: the peacocks look up, or at a crumb
# elite_litter   level 4: the litter rests at the door, with the shade that it throws
import math
import elite
import domus
import detail_fittings as detail
from beauty import VINE, VINE_OLD, WEED, bunch, on_ball
from elite import AWNING
from kit import S
from mathutils import Vector
from plants import blades

S.update({'lamplight': ('#f6cd6a', '#e8ab48', 6, 'glow'), 'fadedWood': ('#8d7f68', '#776a56', 9, ''), 'dustS': ('#b3a078', '#a08d68', 9, ''), 'runoffS': ('#a3937a', '#8f806a', 9, ''), 'withered': ('#8c7148', '#72593a', 9, '')})

def on_house(m, level, how='bare'):
    """All that comes now shows, cut out by the house itself."""
    elite.elite(m, level, 0); m.notes.roofs = [[Vector(V[i]) for i in q] for k, (V, Q) in m.p.items() if k.startswith('tile') and k.endswith('Pan') for q in Q if len(q) == 4]
    m.cover(how); m.r.seed(17 + level); return m.notes


# ---------- somebody lives there ----------
def opened(m, f, v):
    N = on_house(m, f)
    for R, s, u, z, w, h, paint in N.windows:
        a, b = u - w / 2, u + w / 2; m.on(R, s, a, b, z, z + h, .0265, .029, 'houseRoom'); m.on(R, s, a, b, z, z + h * .42, .029, .031, 'roomR'); side = min(.062, w * .42)
        for q in (a - side - .006, b + .006): m.on(R, s, q, q + side, z, z + h, .014, .036, paint)
    (door_on_street if f != 2 else lambda m, N: domus.leaves_of_door(m, False))(m, N)
    if f == 3: # cushions and a cup beside the two couches of the terrace
        for x in (-1.2, 1.2): m.box(x - .175, 1.215, .58, x + .175, 1.365, .615, 'festivalRed'); m.ball(x + math.copysign(.12, x), 1.29, .63, .05, 'gilt', .6, 8); m.turn(x, 1.4, .5, [(.012, 0), (.012, .1), (.05, .13), (.045, .135)], 'bronzeL', 9)
    if f == 4: cloths(m)
def door_on_street(m, N): # one leaf stands ajar
    for y, z, h, half, leaf in N.doors: R = (-1, y, 1, 1); m.on(R, 'f', 1.008, 1 + half, z, z + h, .038, .041, 'houseRoom'); m.on(R, 'f', 1.008, 1 + half, z, z + h * .5, .041, .043, 'roomR'); m.on(R, 'f', 1 + half - .022, 1 + half, z, z + h, .043, .043 + half * .7, leaf)
def cloths(m): # heavy cloth between the outer columns of the hall, and the shade over the terrace
    for x in (-.736, .736): m.box(x - .12, -.2, .64, x + .12, -.175, 1.01, 'purple'); m.box(x - .121, -.205, .62, x + .121, -.17, .65, 'gilt')
    a, b, c, d, top = AWNING; n = 7; mid = (a + c) / 2; w = (d - b + .08) / n
    for i in range(n):
        p = b - .04 + w * i; q = p + w; k = 'purple' if i % 2 == 0 else 'pearl'
        m.add([(a - .05, p, top - .05), (mid, p, top + .07), (c + .05, p, top - .05), (a - .05, q, top - .05), (mid, q, top + .07), (c + .05, q, top - .05), (a - .05, p, top - .11), (a - .05, q, top - .11), (c + .05, p, top - .11), (c + .05, q, top - .11)], [(0, 1, 4, 3), (1, 2, 5, 4), (6, 0, 3, 7), (2, 8, 9, 5)], k)
    m.box(a + .11, .51, .795, c - .09, .75, .835, 'festivalRed'); m.ball(c - .17, .63, .855, .055, 'gilt', .6, 8)


# ---------- nobody lives there ----------
def shut(m, f, v):
    N = on_house(m, f)
    for i, (R, s, u, z, w, h, _) in enumerate(N.windows): # planks over the high ones, a stain of rain under some of the small ones
        if h > .25: [m.on(R, s, u - w / 2 - .02, u + w / 2 + .02, z + h * q, z + h * q + .05, .027, .037, 'fadedWood') for q in (.24, .66)]
        elif i % 3 == 0: m.on(R, s, u - w * .3, u + w * .1, z - .1, z - .036, .001, .004, 'runoffS')
    doors = N.doors or [(domus.OUT[1], .055, .39, .13, None)]
    for y, z, h, half, _ in doors: R = (-1, y, 1, 1); [m.on(R, 'f', 1 - half - .04, 1 + half + .04, z + h * q, z + h * q + .055, .038, .052, 'fadedWood') for q in (.3, .68)]
    for x0, y0, x1, y1, z in N.pools: # dry, with leaves in the corners and the last puddle
        m.box(x0, y0, z + .008, x1, y1, z + .011, 'dryB'); w, d = x1 - x0, y1 - y0; m.dome(x0 + w * .64, y0 + d * .45, z + .011, min(w, d) * .27, 'mudwater', .04, 12)
        for _ in range(16): a, b = m.r.betavariate(.5, .5), m.r.betavariate(.5, .5); m.ball(x0 + w * (.05 + a * .9), y0 + d * (.07 + b * .86), z + .014, .021, m.r.choice(('autA', 'autB', 'withered')), .3, 5)
    for x, y, z, k in N.fountains: m.cyl(x, y, z + .152 * k, z + .158 * k, .112 * k, None, 'dryB', 14); m.ball(x + .03 * k, y - .04 * k, z + .162 * k, .025 * k, 'autB', .4, 5)
    for x0, y0, x1, y1, z in N.hedges: # nobody clips them, and half of it is dead
        n = max(3, round((x1 - x0 + y1 - y0) / .075))
        for i in range(n):
            t = (i + .5) / n; x, y = (x0 + (x1 - x0) * t, (y0 + y1) / 2) if x1 - x0 > y1 - y0 else ((x0 + x1) / 2, y0 + (y1 - y0) * t); r = min(x1 - x0, y1 - y0) * .5
            m.leaves(x + m.r.uniform(-.3, .3) * r, y + m.r.uniform(-.3, .3) * r, z - .02 + m.r.uniform(0, .03), r * m.r.uniform(.75, 1.05), ('withered', 'weedA', 'autL') if i % 3 else WEED, .7, 14, .032)
    for x, y, z, r in N.balls: m.leaves(x, y, z + r * .15, r * 1.04, ('withered', 'weedB', 'weedL'), 1.05, 44, .035)
    for x, y, z, r, _ in N.roses:
        m.at(x, y, z - r * .3); blades(m, 0, 0, r * 1.6, 9, ('withered', 'barkG'), r * .6, .008); m.at()
    neglected_roof(m, N.roofs)
    if f == 2: [m.box(-.44, a + .02, .043, .44, b - .02, .0445, 'withered') for a, b in ((-.86, -.36), (.4, .82))]; [m.leaves(x, y, .05, .09, ('withered', 'weedA', 'autL'), .35, 16, .03) for x, y in ((-.3, -.5), (.24, -.62), (.05, .56), (-.2, .72), (.35, .5))]
    F = {1: .03, 2: .046, 3: .03, 4: .05}[f]; court = {1: (-1.0, -1.0, 1.0, .1), 2: (-1.0, -.95, 1.0, .9), 3: (-1.1, -.9, 1.1, .8), 4: (-1.3, -1.3, 1.3, -.4)}[f]
    for _ in range(26): # dust that the wind left, and dead leaves
        x, y = m.r.uniform(court[0], court[2]), m.r.uniform(court[1], court[3])
        if any(a - .1 < x < c + .1 and b - .1 < y < d + .1 for a, b, c, d, _ in N.pools): continue
        m.dome(x, y, F, m.r.uniform(.05, .11), 'dustS', .05, 8); m.ball(x + .05, y, F + .012, .022, m.r.choice(('autA', 'autB', 'withered')), .35, 5)
    for x, y in ((-1.62, -1.89), (-1.1, -1.9), (-.56, -1.9), (.5, -1.88), (1.05, -1.9), (1.66, -1.89), (-.2, -1.92), (1.9, -1.2), (1.91, .1), (1.9, 1.3), (-1.9, -.9), (-1.91, .6), (-1.9, 1.5), (-1.2, 1.92), (.3, 1.92), (1.3, 1.91)): # between the stones along the walls
        m.at(x, y, .015); blades(m, 0, 0, m.r.uniform(.09, .16), 9, ('weedA', 'weedL', 'withered'), .035, .009); m.at()


def neglected_roof(m, roofs): # tiles that slid down, and grass and moss where leaves lie
    for a, b, c, d in roofs:
        along, up = b - a, d - a; area = along.cross(up).length
        if area < .12: continue
        normal = along.cross(up).normalized(); normal *= 1 if normal.z > 0 else -1; P = lambda u, t, h: a.lerp(b, u).lerp(d.lerp(c, u), t) + normal * h
        for _ in range(max(1, round(area * 1.5))): # a hole: the dark bed shows
            u, t = m.r.uniform(.08, .86), m.r.uniform(.1, .72); w, h = .13 / along.length, .15 / up.length; m.add([tuple(P(*p, .052)) for p in ((u, t), (min(.97, u + w * m.r.choice((1, 1.8))), t), (min(.97, u + w), t + h), (u, t + h))], [(0, 1, 2, 3)], 'hole')
        for _ in range(round(area * 7)):
            x, y, z = P(m.r.uniform(.04, .96), m.r.uniform(.02, .95) ** 1.6, .045); k = m.r.uniform(.03, .062); m.leaves(x, y, z, k, m.r.choice((('mossA', 'mossB', 'weedA'), ('withered', 'weedL', 'mossA'), ('weedB', 'mossA', 'weedL'))), .5, 9, .03)
        for _ in range(round(area * 1.2)): x, y, z = P(m.r.uniform(.05, .95), .02, .03); m.at(x, y, z); blades(m, 0, 0, .1, 6, ('weedA', 'weedL', 'withered'), .025, .009); m.at()


# ---------- water, plants, lamps, birds ----------
def water(m, f, v): # the drops fall a quarter further in each picture
    N = on_house(m, f, 'lit'); part = v / 4
    def ring(x, y, z, r, turn): detail.line(m, [(x + r * math.cos(turn + i * .42), y + r * .8 * math.sin(turn + i * .42), z) for i in range(9)], .006, 'foam')
    for x, y, z, k in N.fountains:
        high = .43 + .012 * math.sin(v * math.pi / 2); m.rod((x, y, z + .27 * k), (x, y, z + high * k), .014 * k, .009 * k, 'foam', 6)
        for i in range(6):
            a = i * math.tau / 6 + .3; c, s = math.cos(a) * k, math.sin(a) * k; P = lambda t: (x + c * .13 * t, y + s * .13 * t, z + (high - .01 - .26 * t * t) * k)
            for j in range(3):
                t = (j + part) / 3; detail.line(m, [P(max(0, t - .13)), P(t), P(min(1, t + .1))], .0085 * k, 'foam')
            m.ball(x + c * .175, y + s * .175, z + .012, (.018 + .008 * ((i + v) % 2)) * k, 'foam', .4, 6)
        for q in (part, part + .5): ring(x, y, z + .01, (.2 + .16 * (q % 1)) * k * .8, q * 5)
    for x, y, z, h in N.jets:
        top = h * (1 + .05 * math.sin(v * math.pi / 2 + x)); m.rod((x, y, z), (x, y, z + top), .011, .006, 'foam', 5)
        for side in (-1, 1): t = .35 + .5 * ((part + .5 * (side > 0)) % 1); m.rod((x, y, z + top - .004), (x + side * .035, y, z + top * .84), .008, .006, 'foam', 5); m.ball(x + side * .05 * (.6 + t * .5), y, z + top * (1 - t), .013, 'foam', 1.4, 6)
        ring(x, y, z + (.006 if f == 4 else -.034), .07 + .07 * part, v * 1.3)
def bloom(m, f, v):
    N = on_house(m, f); leaves = VINE_OLD if v == 2 else VINE
    for x, y, z, r, much in N.roses:
        on_ball(m, x, y, z, r * 1.04, .7, (much // 2, much, much // 3)[v], (.017, .027, .022)[v], (('whiteF', 'roseL'), ('roseA', 'roseL', 'whiteF'), ('roseA',))[v], .2)
        if v == 2: m.leaves(x, y, z + .01, r * .85, ('autB', 'autA', 'leafC'), .6, 14, .03)
    for a, b in N.vines:
        n = max(2, round(math.dist(a, b) / .07))
        for i in range(n):
            if v == 0 and i % 2: continue
            t = (i + .5) / n; p = [a[k] + (b[k] - a[k]) * t + m.r.uniform(-.012, .012) for k in range(3)]; m.leaves(*p, m.r.uniform(.03, .042) * (.8 if v == 0 else 1.15), leaves, .95, 13, .028)
            if v == 2 and i % 4 == 1: bunch(m, p[0], p[1], p[2] - .035, 1.05)
    if f == 1: # the young olive, and beans in the bare row
        if v == 0: on_ball(m, 1.5, 1.14, .46, .15, .9, 14, .017, ('whiteF',), .1)
        for i in range(6):
            if v < 2: m.leaves(.12 + i * .18, 1.52, .08 + .03 * v, .05 + .02 * v, ('sproutD', 'sprout', 'sproutL'), 1.1, 14 + 12 * v, .03)
    colour = ('whiteF', 'flower', 'santL')[v]
    for x, y in {1: ((1.12, -1.84),), 2: ((-1.05, -1.84), (1.54, -1.84)), 3: ((-.62, -1.7), (.62, -1.7)), 4: ((-.46, -1.76), (.5, -1.62))}[f]: # a pot beside the door or on the bench
        z = {1: .11, 2: .125, 3: .02, 4: .04}[f]; m.turn(x, y, z, [(.03, 0), (.05, .05), (.055, .08)], 'terra', 10); m.leaves(x, y, z + .11, .055, ('leafB', 'leafA', 'leafC'), .85, 24, .028); [m.ball(x + .042 * math.cos(a), y + .042 * math.sin(a), z + .135, .018, colour, 1, 6) for a in (.3, 1.9, 3.4, 5)]
def lamps(m, f, v):
    N = on_house(m, f, 'lit'); high = [w for w in N.windows if w[5] > .17]; low = [w for w in N.windows if w[5] <= .17]
    for R, s, u, z, w, h, _ in high + low[::2]: m.on(R, s, u - w / 2 + .012, u + w / 2 - .012, z, z + h * (.62 if h > .25 else .8), .0315, .0335, 'lamplight')
    for y, z, h, half, _ in N.doors: m.on((-1, y, 1, 1), 'f', 1.02, 1 + half - .024, z, z + h * .7, .0435, .0455, 'lamplight') if f != 4 else None
    for x, y, z in N.lamps: m.ball(x, y, z, .019, 'fire', 1.7, 7)
def birds(m, f, v): on_house(m, f); peacock(m, -1.12, -1.78, .04, 0, 1.4, v); peacock(m, .74, 1.915, .16, 0, 1.1, 1 - v)
def peacock(m, x, y, z, turn=0, k=1, looks=0): # the train lies on the ground behind it. looks: 0 far away, 1 at a crumb
    c, s = math.cos(turn), math.sin(turn); P = lambda a, b, h: (x + (a * c - b * s) * k, y + (a * s + b * c) * k, z + h * k)
    for b in (-.018, .018): m.rod(P(0, b, 0), P(0, b, .08), .007 * k, None, 'gilt', 4)
    m.rod(P(-.05, 0, .1), P(.05, 0, .13), .036 * k, .034 * k, 'peafowl', 8); hx, hz = (.09, .255) if not looks else (.15, .085); m.rod(P(.05, 0, .13), P(hx - .005, 0, hz - .015), .024 * k, .015 * k, 'peafowl', 7); m.ball(*P(hx, 0, hz), .021 * k, 'peafowl', 1, 7); m.rod(P(hx + .015, 0, hz), P(hx + .035, 0, hz - (.03 if looks else .007)), .007 * k, .003, 'gilt', 4)
    m.rod(P(hx - .002, 0, hz + .015), P(hx - .015, 0, hz + .05), .005, .011 * k, 'peafowl', 5); m.add([P(-.04, -.03, .125), P(-.04, .03, .125), P(-.36, .075, .02), P(-.36, -.075, .02)], [(0, 1, 2, 3)], 'train')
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
def rests(m, f, v): on_house(m, f, 'shade'); litter(m, .98, -1.76, .04)

# name: (function, size in tiles, levels, variants)
MODELS = {
    'elite_open': (opened, 4, [1, 2, 3, 4], 1), 'elite_shut': (shut, 4, [1, 2, 3, 4], 1), 'elite_water': (water, 4, [2, 3, 4], 4), 'elite_bloom': (bloom, 4, [1, 2, 3, 4], 3),
    'elite_lamps': (lamps, 4, [1, 2, 3, 4], 1), 'elite_birds': (birds, 4, [4], 2), 'elite_litter': (rests, 4, [4], 1),
}

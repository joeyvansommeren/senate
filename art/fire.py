# Fire and what it leaves: low flames on a building, the ruin with its ash and its first weeds, the tents of a family, and
# the people who help. It is quiet work: no high flames, nobody hurt, and a ruin is a place where something stood.
import workplaces
import math
from mathutils import Vector
from kit import F, Model, S
import farms, homes, town
import public_ruins as remains
from people import CITIZENS, body, person, put
from sites import blocks, stones, tiles
from sizes import TALL
from work import brace, frame, stand

S.update({
 'flameA': ('#e2873a', '#cf6a2c', 9, 'glow'), 'flameB': ('#f2b659', '#e3943f', 9, 'glow'), 'behind': ('#c9743a', '#a4532b', 7, 'glow'),
 'char': ('#40362f', '#2c2521', 9, ''), 'charL': ('#5d5148', '#453b34', 11, ''), 'burnt': ('#a8957d', '#75665a', 4, 'wall'), 'ashA': ('#8b8479', '#6d675e', 6, ''), 'ashL': ('#aca497', '#8d867a', 8, ''), 'ashD': ('#5c554d', '#48423c', 6, ''),
})

# ---- flames ----
FLAMES = 3 # pictures of one slow loop; the game lets each go over into the next
def tongue(m, p, k, beat): # a low flame that bends a little. p = its foot
    q = math.sin(2 * math.pi * beat); h = k * (1 + .22 * q); b = k * .16 * math.cos(2 * math.pi * beat); x, y, z = p
    m.rod((x, y, z - .01), (x + b * .3, y - b * .3, z + h * .35), k * .22, k * .19, 'flameA', 7); m.rod((x + b * .3, y - b * .3, z + h * .35), (x + b, y - b, z + h), k * .19, .003, 'flameA', 7)
    m.ball(x, y, z + h * .12, k * .23, 'flameB', 1.1, 7)
def burns(building, stage=None, eaves=None):
    """The fire on a building: it draws the building, keeps in mind where its windows and the edges of its roofs are, and lays
    flames there. v = 3 * the shape of a home + the picture of the loop."""
    def draw(m, f, v):
        shape, beat = divmod(v, FLAMES); f = stage or f; q = Model(100 * shape + f + 7); holes, edges = [], [] # the seed of the building itself: see render.py
        if hasattr(m, 'home_detail'):
            import home_detail
            family = m.home_detail.removesuffix('_burns')
            home_detail.prepare(q, family, shape)
        if getattr(m, 'public', False):
            import public_views
            public_views.prepare(q)
        # Find the flame positions on the same roof that clips the fire.
        if getattr(m, 'civic_depth', False):
            import public_depth
            public_depth.prepare(q, m.civic_depth.removesuffix('_burns'))
        draw_window, draw_tiles = q.window, q.slope
        def window(R, side, u, z, w=.13, h=.17, *rest, **more):
            holes.append((R, side, u, z, w, h))
            # Handsome's pane reports the opening here, then draws its own
            # stone frame. A second sill would cut into the burning window.
            if getattr(q, 'home_detail', None) != 'home4':
                draw_window(R, side, u, z, w, h, *rest, **more)
        def slope(a, b, c, d, step=.09):
            a, b, c, d = map(Vector, (a, b, c, d)); (b - a).length > .5 and edges.append((a, b, d - a)); draw_tiles(a, b, c, d, step)
        def thatch(x0, y0, x1, y1, z, rise, along='x', wall='daub', o=.09, *rest, **more):
            Model.thatch(q, x0, y0, x1, y1, z, rise, along, wall, o, *rest, **more); my = (y0 + y1) / 2; low = z - .02
            for a, b, y in ((x0, x1, y0 - o), (x1, x0, y1 + o)): edges.append((Vector((a, y, low)), Vector((b, y, low)), Vector((0, my - y, rise))))
        q.window, q.slope, q.thatch = window, slope, thatch; building(q, f, shape)
        if hasattr(m, 'home_detail'):
            home_detail.finish(q, family, f, shape)
        edges += eaves(shape) if eaves else []
        m.p = q.p; m.cover(); r = m.r; r.seed(31 * shape + f); turn = beat / FLAMES # each picture of the loop has the same flames
        wide = lambda one: one[0][2] - one[0][0]; most = max(map(wide, holes), default=0); holes = [one for one in holes if wide(one) > most * .5] # not in the small hut on a flat roof
        top = max((z for *_, z, _, _ in holes), default=0); high = [one for one in holes if one[3] > top - .3]; r.shuffle(high)
        # The dark room reaches .019 in the new homes. Keep the glow
        # just in front of it and behind the shutters and flame tips.
        glow = .021 if getattr(q, 'home_detail', None) in ('home1', 'home2', 'home3', 'home4') else .012
        for side in 'frbl': # one window of the upper floor on each side
            for R, _, u, z, w, h in [one for one in high if one[1] == side][:1]:
                m.on(R, side, u - w / 2 + .005, u + w / 2 - .005, z + .005, z + h * .55, .006, glow, 'behind')
                for i in range(3): e = .012 * i; m.on(R, side, u - w / 2 + e + r.uniform(0, .02), u + w / 2 - e - r.uniform(0, .02), z + h + i * .04, z + h + (i + 1) * .04, .003, .008, ('soot', 'soot', 'charL')[i]) # smoke has blackened the wall
                x0, y0, x1, y1 = R; k = r.uniform(.1, .13); at = u + r.uniform(-.02, .02); tongue(m, {'f': (x0 + at, y0 - .02, z), 'r': (x1 + .02, y0 + at, z), 'b': (x1 - at, y1 + .02, z), 'l': (x0 - .02, y1 - at, z)}[side], k, turn + r.random())
        sizes = [1.3, .55, .95, .7]; r.shuffle(sizes) # not all alike, or they look like candles
        for (a, b, up), big in zip(sorted(edges, key=lambda e: -e[0].z)[:4], sizes): # at the edge of the roof some tiles have fallen in, and the fire looks out
            along = b - a; t = r.uniform(.2, .8); far = r.uniform(.03, .1); nrm = along.cross(up).normalized(); nrm = nrm if nrm.z > 0 else -nrm; e = along.normalized(); s = up.normalized(); c = a + along * t + up * far + nrm * .045
            for i in range(-2, 3): # row by row, as tiles lie
                lo, hi = r.uniform(-.03, .04), (.1, .2, .27, .17, .08)[i + 2] * r.uniform(.8, 1.2) * (.5 + big / 2); m.add([tuple(c + e * (i + g) * .075 + s * q) for g, q in ((-.5, lo), (.5, lo), (.5, hi), (-.5, hi))], [(0, 1, 2, 3)], 'char' if abs(i) < 2 else 'soot')
            for d, k in ((-.07, .1), (.01, .17), (.075, .08)): tongue(m, tuple(c + e * (d + r.uniform(-.01, .01)) * big + s * .03), k * big * r.uniform(.9, 1.1), turn + r.random() * .4)
    return draw
def hut_edge(v): # the hut of home0 is round, so its roof has no straight edge
    cx, cy, rx, ry, top = [(-.1, -.1, .58, .42, .84), (.08, -.08, .47, .45, .92), (-.12, .0, .42, .58, .84)][v]; Z = .4
    return [(Vector((cx + x - (.35 if y else 0), cy + y - (.35 if x else 0), Z)), Vector((cx + x + (.35 if y else 0), cy + y + (.35 if x else 0), Z)), Vector((-x * .8, -y * .8, top - Z))) for x, y in ((0, -ry - .02), (rx + .02, 0), (0, ry + .02), (-rx - .02, 0))]

# ---- ruins: what stood here can still be read from the walls ----
def beam(m, a, b, r=.026): m.rod(a, b, r, r * .85, 'char', 6)
def broken(m, a, b, high, t=.045, foot='stone2', wall='burnt'):
    """What is left of a wall from a to b. high = its height at equal steps; 0 is a gap."""
    long = math.dist(a, b); n = max(2, round(long / .085)); ux, uy = (b[0] - a[0]) / long, (b[1] - a[1]) / long
    for i in range(n):
        s = (i + .5) / n * (len(high) - 1); k = min(int(s), len(high) - 2); h = high[k] + (high[k + 1] - high[k]) * (s - k)
        if h < .05: continue
        h = max(.07, h + m.r.uniform(-.02, .02)); p, q = i / n * long, (i + 1) / n * long; c = [(a[0] + ux * d - uy * e, a[1] + uy * d + ux * e) for d, e in ((p, -t), (q, -t), (q, t), (p, t))]
        low = min(h, .11); m.prism([(x + (x - (a[0] + b[0]) / 2) * .001, y) for x, y in c], 0, low, foot); h > low and m.prism(c, low, h, wall); m.prism(c, h, h + .014, m.r.choice(('char', 'charL', 'charL', 'burnt')))
        remains.plaster(m, c, i, h)
def litter(m, x0, y0, x1, y1, n, what=('ashA', 'charL', 'tileB', 'rubble', 'under')): # small pieces of roof and wall
    for _ in range(n): x, y, s = m.r.uniform(x0, x1), m.r.uniform(y0, y1), m.r.uniform(.022, .05); m.box(x - s, y - s * .7, 0, x + s, y + s * .7, m.r.uniform(.015, .04), m.r.choice(what))
def heap(m, x, y, r, h=.1): # fallen roof
    dark = 'siteAsh' if getattr(m, 'public', False) else 'ashD'
    m.turn(x, y, 0, [(r, 0), (r * .8, h * .45), (r * .45, h * .85), (.01, h)], dark, 11)
    for _ in range(int(r * 90)): a, q = m.r.uniform(0, 6.3), r * math.sqrt(m.r.random()); z = h * (1 - q / r); s = m.r.uniform(.03, .05); X, Y = x + q * math.cos(a), y + q * math.sin(a); m.box(X - s, Y - s * .6, z, X + s, Y + s * .6, z + .025, m.r.choice(('tileB', 'under', 'charL', 'tileA')))

HOME = (-.8, -.74, .8, .22)
def ruinhome(m, f, v): # low walls with their red foot, the frame of the door that still stands, and the hearth
    x0, y0, x1, y1 = HOME; m.r.seed(5)
    broken(m, (x0, y0), (-.17, y0), (.42, .3, .2, .16)); broken(m, (.17, y0), (x1, y0), (.2, .13, .1, .16, .28)); broken(m, (x1, y0), (x1, y1), (.28, .14, .1, .2, .34)); broken(m, (x1, y1), (x0, y1), (.34, .2, .26, .5, .62)); broken(m, (x0, y1), (x0, y0), (.62, .5, .3, .24, .42)); broken(m, (-.12, y1), (-.12, -.2), (.3, .16, .08), .035)
    for x in (-.14, .14): m.box(x - .025, y0 - .03, 0, x + .025, y0 + .03, .44, 'char')
    m.box(-.2, y0 - .035, .43, .2, y0 + .035, .48, 'char'); m.box(-.15, y0 - .1, 0, .15, y0 - .03, .03, 'stone')
    heap(m, .38, -.3, .3, .12); heap(m, -.5, -.12, .2, .1); litter(m, x0 + .1, y0 + .1, x1 - .1, y1 - .08, 34)
    beam(m, (-.74, .16, .56), (-.2, -.5, .06)); beam(m, (.74, .14, .3), (.12, -.38, .1)); beam(m, (.66, -.62, .05), (.1, -.05, .12)); beam(m, (-.55, -.6, .03), (-.05, -.42, .05), .022); beam(m, (.3, .1, .04), (.68, -.2, .16), .02)
    m.box(-.68, -.62, 0, -.42, -.42, .13, 'brick'); m.box(-.66, -.6, .13, -.44, -.44, .14, 'char'); m.jar(-.32, -.6, 0, 1.2); m.turn(.02, -.56, 0, [(.05, 0), (.055, .05), (.045, .06)], 'clay', 9) # the hearth, a jar that is whole and one that is not
    broken(m, (.8, .84), (.16, .84), (.18, .1, .13, .06), .03); stones(m, .72, .5, .09, 9); litter(m, -.7, .32, .6, .8, 9, ('ashA', 'tileB', 'charL'))
    remains.ruin(m, 'home')
# The stone bridge also has a material named ashD for its ashlar.
S['siteAsh'] = ('#5c554d', '#48423c', 6, '')


def salvage(m, x, y, k):
    # A broken beam with the strap still on, calcined lime and a fan of fallen tiles.
    for i in range(6):
        a = i*.51
        r = k*(.063+.024*i)
        u, v = x+r*math.cos(a), y+r*math.sin(a)
        m.rod((u, v, .022), (u+.063*k, v+.026, .035+i*.005), .029*k, None, 'oldClay' if i%4 else 'charL', 6)
        m.ball(u+.072*k, v+.047, .02, .021*k, 'ashL', .48, 6)
    beam(m, (x-.138*k, y, .044), (x+.18*k, y+.17*k, .127), .035*k)
    m.rod((x-.093*k, y+.024*k, .055), (x-.064*k, y+.038*k, .063), .04*k, None, 'iron', 7)
    m.rod((x+.138*k, y+.159*k, .12), (x+.237*k, y+.185*k, .151), .019*k, .003, 'cut', 5)


def ruin1(m, f, v): # a shop: the counter of stone, with its jars
    m.r.seed(6); x0, y0, x1, y1 = -.42, -.18, .42, .42
    broken(m, (x0, y1), (x0, y0), (.42, .3, .14)); broken(m, (x1, y1), (x0, y1), (.2, .26, .42), .035); broken(m, (x1, y0), (x1, y1), (.1, .12, .2), .035); m.box(-.4, -.36, 0, .2, -.22, .16, 'stone'); m.box(-.41, -.37, .16, .1, -.21, .18, 'charL'); [m.cyl(-.3 + i * .16, -.29, .18, .185, .042, None, 'dark', 9) for i in range(2)]
    heap(m, .1, .14, .2, .09); litter(m, x0 + .08, y0, x1 - .06, y1 - .06, 14); beam(m, (-.36, .36, .38), (.16, -.08, .05), .02); beam(m, (.36, .34, .18), (.02, .0, .1), .02); m.box(.36, -.24, 0, .4, -.2, .34, 'char'); m.jar(.3, -.32, 0, 1)
    salvage(m, -.241, -.26, .65)
    remains.ruin(m, 1)
def ruin2(m, f, v): # a workshop: the posts of its shed, a low wall round the yard, and stone that does not burn
    m.r.seed(7); x0, y0, x1, y1 = -.84, .06, .5, .82
    broken(m, (x0, y1), (x0, y0), (.52, .4, .2)); broken(m, (x1, y1), (x0, y1), (.14, .2, .3, .26, .52)); broken(m, (x1, y0), (x1, y1), (.12, .1, .14))
    for x, h in ((-.5, .46), (-.08, .3), (.34, .4)): m.box(x - .025, y0 - .025, 0, x + .025, y0 + .025, h, 'char')
    beam(m, (-.8, .74, .5), (-.24, .02, .05)); beam(m, (.44, .76, .16), (-.1, .24, .1)); beam(m, (.3, .0, .04), (.72, -.3, .03)); beam(m, (-.5, .06, .46), (-.02, .06, .05), .022); heap(m, .06, .5, .26, .12); heap(m, -.52, .42, .2, .1); litter(m, x0 + .08, y0, x1 - .08, y1 - .08, 26); litter(m, -.8, -.7, .8, 0, 14, ('ashA', 'charL', 'rubble'))
    broken(m, (-.88, -.86), (-.2, -.86), (.17, .12, .14, .05), .03); broken(m, (.88, .0), (.88, .84), (.06, .13, .1, .16), .03); blocks(m, .4, -.72, (2, 1)); tiles(m, -.72, -.62, 5, 'tileB'); m.jar(-.3, -.5, 0, 1.2); m.jar(-.16, -.58, 0, .95); m.cyl(.02, -.3, 0, .09, .13, None, 'stone2', 14); m.cyl(.02, -.3, .09, .1, .04, None, 'dark', 9) # a stone of a mill
    salvage(m, -.545, -.633, 1)
    salvage(m, .16, .45, .78)
    remains.ruin(m, 2)
def ruin3(m, f, v): # a large hall: two rows of black posts between low walls
    m.r.seed(8); x0, y0, x1, y1 = -1.24, -.34, 1.24, 1.2
    broken(m, (x0, y1), (x0, y0), (.66, .5, .3, .24)); broken(m, (x1, y1), (x0, y1), (.3, .18, .14, .26, .2, .4, .66)); broken(m, (x1, y0), (x1, y1), (.16, .1, .2, .3)); broken(m, (x0, y0), (-.8, y0), (.24, .3, .14)); broken(m, (.8, y0), (x1, y0), (.12, .2, .16))
    for i, x in enumerate((-.75, -.25, .25, .75)):
        for j, y in enumerate((.1, .72)): h = (.5, .22, .36, .6, .16, .44, .3, .2)[i * 2 + j]; m.box(x - .06, y - .06, 0, x + .06, y + .06, .07, 'stone'); m.box(x - .03, y - .03, .07, x + .03, y + .03, h, 'char')
    beam(m, (-1.18, 1.1, .62), (-.45, .4, .06), .03); beam(m, (-.75, .1, .5), (-.1, -.2, .05)); beam(m, (1.18, 1.1, .3), (.5, .5, .08), .03); beam(m, (.25, .1, .34), (.9, .3, .05)); beam(m, (-.2, .98, .05), (.55, .86, .07)); beam(m, (.1, -.6, .03), (.7, -.8, .03))
    heap(m, -.1, .42, .34, .14); heap(m, .86, .74, .28, .13); heap(m, -.9, .5, .22, .1); litter(m, x0 + .1, y0 + .06, x1 - .1, y1 - .1, 52); litter(m, -1.2, -1.2, 1.2, -.42, 18, ('ashA', 'charL', 'rubble'))
    [m.jar(-1.05 + i * .16, -.62 - (i % 2) * .08, 0, 1.2) for i in range(3)]; blocks(m, .72, -1.1, (2, 1))
    salvage(m, .162, -.724, 1.26)
    salvage(m, -.882, .484, 1.07)
    salvage(m, .662, .057, .93)

    remains.ruin(m, 3)

def ash(m, f, v): # flat on the ground, under the ruin. The game lets it fade with the months. f = the size in tiles
    m.r.seed(40 + f); half = f / 2
    dark = 'siteAsh' if getattr(m, 'public', False) else 'ashD'
    for k, (mt, z) in enumerate((('ashL', .003), ('ashA', .006), (dark, .009))):
        n = 26 + 8 * f; e = (.99, .86, .62)[k] * half; P = []
        for i in range(n): a = i * 2 * math.pi / n; c, s = math.cos(a), math.sin(a); q = e / max(abs(c), abs(s)) ** .8 * m.r.uniform(.84, 1); P.append((max(-half, min(half, q * c)), max(-half, min(half, q * s))))
        m.prism(P, 0, z, mt)
    for _ in range(26 * f): a, q = m.r.uniform(0, 6.3), half * m.r.uniform(.45, .97); x, y, s = q * math.cos(a), q * math.sin(a), m.r.uniform(.012, .035); m.box(x - s, y - s * .6, 0, x + s, y + s * .6, .014, m.r.choice((dark, 'ashA', 'ashL')))
    # Pale edges follow the holes where joists lay. The middle stays low under the ruin.
    if getattr(m, 'public', False):
        remains.embers(m, half)
        for i in range(7*f):
            a = i*2.39
            x, y = .688*half*math.cos(a), .754*half*math.sin(a)
            m.prism([(x, y), (x+.061, y+.032), (x+.083, y+.028), (x+.012, y-.014)], .008, .011, 'ashA' if i%2 else 'ashL')
WEEDY = {'ruinhome': (ruinhome, ((-.8, -.86, .8, -.8), (-.68, -.2, .7, .1), (-.7, .3, .7, .78), (.88, -.6, .92, .2), (-.92, -.7, -.88, .2)), 46), 'ruin1': (ruin1, ((-.4, -.44, .4, -.4), (-.3, 0, .34, .34)), 14),
         'ruin2': (ruin2, ((-.74, .14, .4, .7), (-.8, -.78, .8, -.1), (.6, .1, .8, .8)), 42), 'ruin3': (ruin3, ((-1.1, -.2, 1.1, 1.1), (-1.3, -1.3, 1.3, -.5), (-1.36, 0, -1.3, 1.2)), 84)}
def weeds(name): # a year later: grass at the foot of the walls, and a poppy
    def draw(m, f, v):
        ruin, places, n = WEEDY[name]; ruin(m, 1, 0)
        if hasattr(m, 'home_detail'):
            import home_detail
            home_detail.finish(m, name, 1, 0)
        m.cover(); m.r.seed(12)
        for i in range(n):
            x0, y0, x1, y1 = places[i % len(places)]; x, y = m.r.uniform(x0, x1), m.r.uniform(y0, y1); k = m.r.uniform(.6, 1.15)
            for j in range(6): a = m.r.uniform(0, 6.3); m.rod((x + .02 * math.cos(a), y + .02 * math.sin(a), .0), (x + .055 * k * math.cos(a), y + .055 * k * math.sin(a), .13 * k * m.r.uniform(.6, 1.1)), .011, .003, m.r.choice(('sprout', 'sproutD', 'leafC', 'leafA')), 4)
            if i % 6 == 0: m.bush(x, y, .055 * k, ('leafA', 'leafB', 'leafC'))
            if i % 9 == 4: m.rod((x, y, 0), (x, y, .15), .005, None, 'sproutD', 4); m.ball(x, y, .16, .02, 'flower', .8, 6)
    return draw

# ---- the family beside it ----
def tent(m, f, v): # a cloth over a ridge pole, open to the front, with what they saved
    m.r.seed(20 + v); cloth, dark = (('canvas', 'canvasD'), ('linen', 'canvas'))[v]; w, h, y0, y1 = .34, .54, -.2, .44; n = 8
    for y in (y0 + .01, y1 - .01): m.rod((-.045, y, 0), (.02, y, h + .05), .013, None, 'woodD', 5); m.rod((.045, y, 0), (-.02, y, h + .05), .013, None, 'woodD', 5)
    m.rod((0, y0 - .05, h), (0, y1 + .05, h), .014, None, 'wood', 6)
    for s in (-1, 1):
        P = lambda i, t: (s * w * t ** 1.12, y0 + (y1 - y0) * i / n, h * (1 - t) - .03 * math.sin(math.pi * t) * (1 + .5 * math.sin(i * 1.9)) + .012)
        for i in range(n):
            for t in (0, .34, .67): a, b, c, d = P(i, t), P(i + 1, t), P(i + 1, t + .33), P(i, t + .33); m.add([a, b, c, d], [(0, 1, 2, 3)], dark if (i + (s > 0)) % 4 == 3 else cloth)
        for y in (y0, y1): m.rod((s * w, y, .02), (s * (w + .09), y + (.02 if y > 0 else -.02), 0), .005, None, 'rope', 4)
    m.add([(-w * .9, y1 - .03, 0), (w * .9, y1 - .03, 0), (0, y1 - .03, h - .02)], [(0, 1, 2)], dark); m.box(-.2, y0 + .06, 0, .06, y1 - .06, .035, 'sack'); m.box(-.2, y1 - .2, .035, .04, y1 - .08, .07, 'linen') # a bed in it
    if v == 0: # a chest with the small god of the house on it, two jars and a bundle
        m.box(.2, -.4, 0, .42, -.26, .13, 'wood'); m.box(.19, -.41, .13, .43, -.25, .15, 'woodL'); m.turn(.31, -.33, .15, [(.022, 0), (.016, .03), (.022, .06), (.01, .075)], 'bronzeL', 7); m.ball(.31, -.33, .24, .015, 'bronzeL', 1, 6); m.jar(-.34, -.3, 0, 1.15); m.jar(-.24, -.37, 0, .85); m.ball(-.4, -.1, .055, .07, 'clothR', .8, 9); m.ball(-.4, -.1, .12, .02, 'clothR', 1, 6)
    else: # a stool, a loom weight, a basket and a rolled mat
        m.box(.24, -.34, .1, .4, -.22, .12, 'woodL'); [m.pole(x, y, .1, .011, 'wood') for x in (.26, .38) for y in (-.32, -.24)]; m.basket(-.33, -.3, 0, 1.2, 'linen'); m.rod((-.42, -.08, .035), (-.42, .2, .035), .035, None, 'clothB', 9); m.ball(.36, -.02, .055, .07, 'sack', .85, 9); m.jar(-.2, -.38, 0, .9)

# ---- people ----
MAN, WOMAN = dict(tunic='sack', skin='skinD', belt='leather', hem='woodL'), dict(tunic='oliveB', long=True, head='bun', hem='cream', belt='cream')
WATCHMAN = dict(tunic='wine', mantle='iron', head='helmet', belt='leather', hem='white')
def pail(m, h, tip=0, full=True): # it hangs from the hand h; tip turns it over to the front
    x, y, z = h; d = Vector((0, -math.sin(tip), -math.cos(tip))); a = Vector(h) + d * .035; b = a + d * .085; m.rod(a, b, .044, .031, 'wood', 10); m.rod(a + d * .018, a + d * .03, .0445, .0425, 'iron', 10); full and m.rod(a - d * .001, a + d * .002, .038, None, 'water', 10); [m.rod((x, y, z), tuple(a + Vector((s * .04, 0, 0))), .004, None, 'rope', 4) for s in (-1, 1)]
def bucket(m, p, **look): h = person(m, p, load=(.2,.72), **look)['right']; pail(m, (h.x + .016, h.y, h.z + .02)) # a walk with a pail of water
def splash(m, p, **look): # swings the pail back and forth, and the water goes up to the roof
    i = frame(p); y, z, tip, lean = ((-.09, .2, 0, .1), (.05, .19, -.4, .02), (-.13, .27, 1.3, .3), (-.17, .265, 1.7, .28), (-.13, .27, 1.2, .2), (-.1, .21, .2, .12))[i]
    B = body(m, brace((.0, y, z - .02), (.07, y, z), 1.92*lean-.11), **look); pail(m, B['right'], tip, i < 2)
    if i in (2, 3): [m.ball(.05 + .02 * math.sin(k * 2.2), y - .1 - k * .035 - .05 * (i - 2), z + .02 + k * .05 + .06 * (i - 2) - .004 * k * k, .019 - .0015 * k, ('foam', 'water')[k % 2], 1.1, 6) for k in range(7)]
def hook(m, p): # the watchman pulls loose what still glows, with an iron hook on a long pole
    q = (0, .4, 1, 1, .6, .2)[frame(p)]; a, b = Vector((.01, -.12, .26 - .035 * q)), Vector((.02, -.42 + .03 * q, .686 - .09 * q)); d = (b - a).normalized()
    body(m, brace(a + d*.11, a - d*.03, .34-.48*q, weight=q, nod=-.35), **WATCHMAN); m.rod(a - d * .16, b, .0095, None, 'wood', 6); m.rod(b, b + d * .06, .015, .004, 'steel', 6); m.rod(b + d * .02, b + Vector((0, -.045, .0)), .011, .009, 'steel', 5); m.rod(b + Vector((0, -.045, .0)), b + Vector((0, -.04, -.045)), .009, .004, 'steel', 5)
def lookup(m, p, **look): # looks up at a roof, and now and then holds a hand over the eyes
    up = frame(p) > 2; body(m, stand((-.075, -.02, .19), (.028, -.068, .385) if up else (.08, -.02, .19), -.06, feet=((-.034, 0, 0), (.036, .012, 0)), hip=(0, 0, .19), nod=-.5), **look)
def sits(m, p, **look): # on a bundle beside the tent; the head goes up and down again
    m.ball(0, .05, .055, .085, 'sack', .75, 10); put(m, lambda q: body(q, dict(hip=(0, .04, .115 / TALL), lean=.3, nod=.12 if frame(p) > 3 else .55, feet=((-.035, -.12, 0), (.035, -.13, 0)), hands=[(-.02, -.1, .137), (.02, -.105, .137)], elbows=((-1, .2, -.4), (1, .2, -.4))), **look), k=1)
def in_size(draw, name, k=1): return lambda m, p: put(m, lambda q: draw(q, p, **CITIZENS[name]), k=k)

# name: (function, size in tiles, floors or pictures, variants)
LOOP = FLAMES * 3
MODELS = {
    'home0_burns': (burns(homes.home0, eaves=hut_edge), 2, [1], LOOP), 'home1_burns': (burns(homes.home1), 2, [1, 2], LOOP), 'home2_burns': (burns(homes.home2), 2, [1, 2, 3], LOOP), 'home3_burns': (burns(homes.home3), 2, [1, 2, 3, 4], LOOP),
    **{f'{name}_burns': (burns(getattr(part, name), eaves=workplaces.EAVES.get(name)), size, [1], FLAMES) for part, size, names in ((town, 1, ('food', 'goods')), (town, 2, ('bakery', 'yard', 'forester')), (town, 3, ('store', 'granary', 'baths')), (farms, 2, ('weaver', 'pighut', 'fold'))) for name in names},
    'watch_burns': (burns(town.watch_whole), 2, [1], FLAMES),
    'ruinhome': (ruinhome, 2, [1], 1), 'ruin1': (ruin1, 1, [1], 1), 'ruin2': (ruin2, 2, [1], 1), 'ruin3': (ruin3, 3, [1], 1),
    'ash1': (lambda m, f, v: ash(m, 1, v), 1, [1], 1), 'ash2': (lambda m, f, v: ash(m, 2, v), 2, [1], 1), 'ash3': (lambda m, f, v: ash(m, 3, v), 3, [1], 1),
    **{f'{name}_weeds': (weeds(name), 1 if name == 'ruin1' else 3 if name == 'ruin3' else 2, [1], 1) for name in WEEDY},
    'tent': (tent, 1, [1], 2),
}
ONE_SIDE = {'ash1', 'ash2', 'ash3'}
FIGURES = {
    'bucket': lambda m, p: bucket(m, p, **MAN), 'bucketB': lambda m, p: bucket(m, p, **WOMAN), 'splash': lambda m, p: splash(m, p, **MAN), 'splashB': lambda m, p: splash(m, p, **WOMAN), 'hook': hook,
    'lookup': in_size(lookup, 'manF'), 'lookupB': in_size(lookup, 'womanC'), 'lookupC': in_size(lookup, 'manE'), 'sits': in_size(sits, 'manD'), 'sitsB': in_size(sits, 'womanE'),
}
FRAMES = {name: 6 for name in FIGURES if not name.startswith('bucket')}

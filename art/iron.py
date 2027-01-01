# Iron from the land: the ore, the open cut, the tunnel, the yard with its furnaces, and the people. See docs/plan/36-iron.md.
# The front looks to -y, as in stone.py. The grass on a hill is a grey layer that the game tints, as quarrysod.
import math
from mathutils import Vector, noise
from kit import S
from people import body, burden, firm, person, put, walk
from plants import blades
from sizes import TALL
from work import brace, chips, frame, stand, two_hands

S.update({
 'oreD': ('#3d4046', '#2c2e34', 5, ''), 'oreM': ('#5c6068', '#4a4e55', 5, ''), 'oreS': ('#c6ccd4', '#a5adb8', 9, ''),
 'rust': ('#96553b', '#844730', 4, ''), 'rustPale': ('#b98055', '#a87049', 4, ''), 'rustD': ('#66382b', '#532c23', 4, ''),
 'hostA': ('#a8967e', '#9a8871', 3, ''), 'hostB': ('#96846f', '#8a7864', 3, ''), 'hostR': ('#9a7157', '#8a624b', 5, ''), 'hostD': ('#6a5a50', '#574a44', 6, ''),
 'redE': ('#8d5a40', '#825038', 3, ''), 'redL': ('#9d6c4d', '#926143', 3, ''), 'redD': ('#744634', '#683d2e', 3, ''), 'redPath': ('#b58d69', '#a9815e', 3, ''),
 'redW': ('#7a3f2c', '#693322', 5, ''), 'redG': ('#c39a80', '#b0846a', 5, ''), 'ochreM': ('#b3804c', '#a27040', 6, ''),
 'slagD': ('#3a383f', '#29282e', 8, ''), 'slagM': ('#57545b', '#454249', 8, ''), 'slagS': ('#98a3ad', '#7d8892', 9, ''), 'slagR': ('#74483a', '#5f392e', 8, ''),
 'charK': ('#2b2827', '#1e1b1b', 9, ''), 'charKL': ('#4d4844', '#3a3633', 9, ''), 'ashG': ('#b7aea4', '#a0978e', 9, ''),
 'shaftA': ('#c08058', '#ac6d48', 6, ''), 'shaftB': ('#9b5d43', '#884e38', 6, ''), 'shaftC': ('#59403a', '#46322f', 6, ''),
 'hot': ('#ffd36b', '#f6a63c', 9, 'glow'), 'warm': ('#e8752c', '#c9511f', 9, 'glow'), 'dull': ('#8e3324', '#702a22', 9, 'glow'),
 'bar': ('#585c61', '#4a4e53', 9, ''), 'barL': ('#8d949b', '#7b8289', 9, ''), 'barD': ('#3b3d41', '#2f3135', 9, ''),
 'turfA': ('#7b8250', '#6f7748', 4, ''), 'turfB': ('#727a4a', '#666e43', 4, ''), 'sodF': ('#b4b4a8', '#93938a', 14, ''), 'sodE': ('#a08d68', '#8d7b59', 9, ''), 'sodG': ('#e6e6de', '#bdbdb2', 19, ''),
 'cragA': ('#a29e94', '#8d8a82', 3, ''), 'cragB': ('#8b8881', '#77756f', 3, ''), 'cragL': ('#bcb8ab', '#aaa69a', 5, ''), 'cragD': ('#5e5d5e', '#4c4b4e', 4, ''), 'cragT': ('#8f7d68', '#7d6c5a', 3, ''),
 'screeA': ('#94867a', '#7f7268', 24, ''), 'screeB': ('#74685f', '#625750', 24, ''), 'lichen': ('#a9a676', '#94925f', 9, ''), 'lichenG': ('#8f9a86', '#7b8674', 9, ''), 'plankOld': ('#8f8474', '#776d60', 12, ''), 'pit0': ('#1d1719', '#171214', 5, ''),
})
GRASS = ('turfA', 'turfB', 'leafC')
def n2(x, y, k=1, s=0): return noise.noise((x * k + s * 3.1, y * k - s * 1.7, s * .77))
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)

# ==== the ground: one skin over a height field, with a material for each small face ====
def skin(m, box, step, high, paint, gap=.045):
    """high(x, y) gives the height, or None where there is only the game's own grass. A steep face is cut into strips, so that the beds of the rock run through it."""
    x0, y0, x1, y1 = box; nx, ny = round((x1 - x0) / step), round((y1 - y0) / step)
    X = lambda i: x0 + (x1 - x0) * i / nx; Y = lambda j: y0 + (y1 - y0) * j / ny
    H = [[high(X(i), Y(j)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            h = [H[j][i], H[j][i + 1], H[j + 1][i + 1], H[j + 1][i]]
            if None in h: continue
            tall = max(h) - min(h); sx = max(abs(h[0] - h[1]), abs(h[3] - h[2])); sy = max(abs(h[0] - h[3]), abs(h[1] - h[2])); kx, ky = (max(1, min(30, math.ceil(q / gap))) for q in (sx, sy))
            P = [Vector((x, y, z)) for (x, y), z in zip(((X(i), Y(j)), (X(i + 1), Y(j)), (X(i + 1), Y(j + 1)), (X(i), Y(j + 1))), h)]; at = lambda u, v: P[0].lerp(P[1], u).lerp(P[3].lerp(P[2], u), v)
            for r in range(ky):
                for t in range(kx):
                    c = at((t + .5) / kx, (r + .5) / ky); mt = paint(c.x, c.y, c.z, tall / step)
                    if mt: m.add([tuple(at((t + u) / kx, (r + v) / ky)) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))], [(0, 1, 2, 3)], mt)

# The beds lie on a slope: poor stone, and in it the dark seam with rust above and below. Every place cuts through the same row of them.
BEDS = ((.4, 'hostA'), (.03, 'rustPale'), (.045, 'rust'), (.18, 'oreD'), (.026, 'oreS'), (.05, 'oreM'), (.05, 'rust'), (.34, 'hostB'), (.035, 'rustPale'), (.16, 'hostA'))
DEEP = sum(w for w, _ in BEDS)
def bed(x, y, z, seed=0):
    t = (z + .2 * x - .1 * y + .3 * n2(x + z * .4, y, .8, seed) + .05 * n2(x + z, y, 3, seed) + .16 - seed * .06) % DEEP
    for w, mt in BEDS:
        if t < w:
            if mt[:3] in ('ore', 'rus') and n2(x * 1.3, y * 1.3 + z * .5, 1.5, seed + 3) > .42: return 'hostD' if mt == 'oreD' else 'hostR' # the seam is broken here and there
            if mt == 'oreS' and n2(x * 2, z * 3 + y, 4, seed) < .16: return 'oreD'
            # Rain carries the red down over the poor stone, in thin drops of any length.
            if mt[0] == 'h':
                if n2((x + y) * 1.6 + z * .1, 0, 6.5, seed) > .2 and w - t < .1 + .3 * abs(n2(x + y, 1, 11, seed + 1)): return 'hostR'
                return 'hostD' if n2(x + y * .7, z * 2.4, 3.2, seed + 6) > .38 else mt
            return mt
        t -= w
    return 'hostA'
def tuft(m, x, y, z=0, h=.1, n=6):
    if z: m.at(0, 0, z)
    blades(m, x, y, h, n, GRASS); m.at()
def lump(m, x, y, z, r, mt, top=None, sq=.7, n=6):
    """One broken stone: flat sides, and a lighter top."""
    a = m.r.uniform(0, 6.3); ring = [m.r.uniform(.78, 1.18) for _ in range(n)]; at = lambda i, k, h: (x + r * k * ring[i] * math.cos(a + i * math.tau / n), y + r * k * ring[i] * math.sin(a + i * math.tau / n), z + h * r * sq * (1 + .3 * math.cos(a * 3 + i)))
    low, mid, up = ([at(i, k, h) for i in range(n)] for k, h in ((.9, -.1), (1, .5), (.55, 1.15)))
    m.add(low + mid, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mt); m.add(mid + up, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mt); m.add(up, [tuple(range(n))], top or mt)
ORES = (('oreD', 'oreM'), ('oreD', 'oreS'), ('rust', 'rustPale'), ('oreM', 'oreM'), ('rustD', 'rust'), ('oreD', 'oreM'), ('oreD', 'oreD'), ('rustD', 'rust'))
def ore(m, x, y, z, r, k=None): a, b = ORES[m.r.randrange(8) if k is None else k]; lump(m, x, y, z, r, a, b)
def heap(m, x, y, z, r, h, kinds, n, size=(.035, .06), core=None, long=1):
    """Loose stones that lie as they fell."""
    m.turn(x, y, z, [(r * .9, 0), (r * .72, h * .45), (r * .3, h * .85), (.01, h)], core or kinds[0][0], 11)
    for i in range(n):
        q = math.sqrt((i + .5) / n); a = i * 2.4 + m.r.uniform(-.3, .3); u, v = x + r * q * math.cos(a) * long, y + r * q * math.sin(a); s, t = kinds[m.r.randrange(len(kinds))]
        lump(m, u, v, z + h * (1 - q) ** .85 * .93, m.r.uniform(*size), s, t)

# ==== the ore in the land ====
def rib(m, x, y, a, length, tall, thick, lean, mt, top, glint, seed):
    """One hard bed that weather has left standing: a broken plate that leans. Frost has split it, so no face is even."""
    c, s = math.cos(a), math.sin(a); m.r.seed(seed); us = [0]
    while us[-1] < length - .05: us.append(us[-1] + m.r.uniform(.05, .13))
    k = len(us) - 1; us = [u / us[-1] * length - length / 2 for u in us]; peak = m.r.uniform(-.25, .25) * length
    hs = [tall * max(.12, (1 - (abs(u - peak) / (length * .78)) ** 2)) * m.r.uniform(.55, 1.12) for u in us]; hs[0] *= .55; hs[-1] *= .5; ws = [m.r.uniform(-.024, .024) for _ in us]; ts = [thick / 2 * m.r.uniform(.7, 1.25) for _ in us]
    dent = [[m.r.uniform(.55, 1.3) for _ in us] for _ in range(2)]; mid = [m.r.uniform(.35, .7) for _ in us]
    def at(u, w, h): w += lean * h; return x + u * c - w * s, y + u * s + w * c, h
    for i in range(k):
        j = i + 1; drop = tall * m.r.choice((0, 0, .1, .2, .28)); rows = [] # now and then a piece has broken off
        for e in (i, j): h = max(.03, hs[e] - drop); rows.append([[at(us[e], ws[e] + o * ts[e] * q, z) for q, z in ((1.25, -.01), (dent[o > 0][e], h * mid[e]), (.75, h + .02 * (o > 0)))] for o in (-1, 1)])
        (fa, ba), (fb, bb) = rows
        for t in (0, 1): m.add([fa[t], fb[t], fb[t + 1], fa[t + 1]], [(0, 1, 2), (0, 2, 3)], mt); m.add([bb[t], ba[t], ba[t + 1], bb[t + 1]], [(0, 1, 2), (0, 2, 3)], mt); m.add([ba[t], fa[t], fa[t + 1], ba[t + 1]], [(0, 1, 2, 3)], mt); m.add([fb[t], bb[t], bb[t + 1], fb[t + 1]], [(0, 1, 2, 3)], mt)
        m.add([fa[2], fb[2], bb[2], ba[2]], [(0, 1, 2), (0, 2, 3)], top)
        def patch(quad, u0, v0, u1, v1, w, q): # a mark that lies on a face
            p, q_, r, t = map(Vector, quad); n = (q_ - p).cross(t - p).normalized() * .005; f = lambda u, v: tuple(p.lerp(q_, u).lerp(t.lerp(r, u), v) + n); m.add([f(u0, v0), f(u1, v0 + w), f(u1, v1), f(u0, v1 - w)], [(0, 1, 2, 3)], q)
        front, behind = [fa[1], fb[1], fb[2], fa[2]], [bb[1], ba[1], ba[2], bb[2]]
        if glint and (i + seed) % 3 == 1: [patch(face, .12, .7, .88, .9, .06, 'oreS') for face in (front, behind)] # a fresh break is bare metal: one stroke of light below the edge
        elif mt[0] != 'r' and m.r.random() < .4: u = m.r.uniform(0, .45); patch(m.r.choice((front, [fa[2], fb[2], bb[2], ba[2]])), u, .25, u + .5, .75, .1, 'lichen' if m.r.random() < .55 else 'lichenG')
def stain(m, cx, cy, rx, ry, seed, thick=.62, shades=('redE', 'redE', 'redL', 'redD'), z=.004, step=.04, cut=None):
    """Red earth in the grass. It has no edge: it breaks up into strokes, and the grass comes through."""
    for j in range(round(-ry / step), round(ry / step)):
        for i in range(round(-rx / step / 2), round(rx / step / 2)):
            x, y = i * step * 2 + (j % 2) * step, j * step; d = (x / rx) ** 2 + (y / ry) ** 2; v = thick * (1 - d) + .55 * n2(x, y, 3.1, seed) + .3 * n2(x, y, 9, seed)
            if v < .16 or cut and cut(cx + x, cy + y): continue
            w = step * 2; f = n2(x, y, 5.5, seed + 4); mt = shades[2] if f > .24 else shades[3] if f < -.3 else shades[v > .4]
            m.box(cx + x, cy + y, 0, cx + x + w, cy + y + step * 1.02, z, mt)
def ironrock(m, f, v):
    """f 1: some beds stand out of the turf. f 2: a small crag. It needs 2 x 2 for its red earth."""
    k = (0, .95, 1.5)[f]; m.r.seed(20 + v); stain(m, 0, -.03 * k, .5 * k, .44 * k, 3 + v + f, .5)
    a = (.45, -.35, .7)[v % 3]; c, s = math.cos(a), math.sin(a); lean = (.35, -.3, .4)[v % 3]
    rows = ((-.26, .42, .1, .09, 'hostB', 'hostA', 0), (-.15, .6, .17, .09, 'rust', 'hostR', 0), (-.02, .7, .36, .11, 'oreD', 'oreM', 1), (.12, .62, .22, .1, 'hostB', 'hostA', 0), (.23, .5, .28, .1, 'oreD', 'oreM', 2), (.33, .34, .1, .08, 'rust', 'hostR', 0))
    for i, (w, l, h, t, mt, top, g) in enumerate(rows):
        u = m.r.uniform(-.13, .13) * k; rib(m, u * c - w * k * s, u * s + w * k * c, a, l * k * .95, h * (1 + .5 * (f - 1)) * (1, .9, 1.08)[v % 3], t * (1 + .4 * (f - 1)), lean, mt, top, g, v * 10 + i + f)
    for i in range(9 * f): g = i * 2.4 + v; q = m.r.uniform(.24, .45) * k; ore(m, q * math.cos(g), q * math.sin(g) * .9, 0, m.r.uniform(.018, .045), i % 5)
    for i in range(7 * f): g = i * 1.7 + v; q = m.r.uniform(.24, .47) * k; tuft(m, q * math.cos(g), q * math.sin(g), 0, .11, 5)
def ironearth(m, f, v): # red earth on the grass, about two tiles wide
    m.r.seed(70 + v); stain(m, 0, 0, (.98, .8, .62)[v], (.72, .92, .6)[v], 11 + v, .62)
    for i in range((9, 7, 5)[v]): g = i * 2.4; q = m.r.uniform(.1, .5); ore(m, q * math.cos(g) * 1.3, q * math.sin(g), 0, m.r.uniform(.02, .036), (0, 2, 1, 2, 4)[i % 5])
    for i in range(12): g = i * 2.1; q = m.r.uniform(.35, .85); tuft(m, q * math.cos(g), q * math.sin(g) * .85, 0, .09, 4)
def ironseep(m, f, v):
    """Red water in the grass, one tile of it. v 0 straight, 1 a bend to the right, 2 where it spreads and dries up."""
    def way(t): # t from the back edge of the tile to its end
        w = .035 * math.sin(t * math.tau)
        if v == 1: g = t * math.pi / 2; return -.5 + .5 * math.cos(g) + w * math.cos(g) + .5 - .0, .5 - .5 * math.sin(g)
        return w, .5 - t
    pts = [Vector((*way(i / 16), 0)) for i in range(17)]
    if v == 1: pts = [Vector((.5 - .5 * math.cos(i / 16 * math.pi / 2) + .03 * math.sin(i / 16 * math.tau), .5 - .5 * math.sin(i / 16 * math.pi / 2), 0)) for i in range(17)]
    for z, wide, mt, rough in ((.003, .12, 'redE', .95), (.006, .07, 'ochreM', .9), (.009, .045, 'redW', .4)):
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            d = (b - a).normalized(); r = Vector((d.y, -d.x, 0)); k = 1 + (1.4 * (i / 16) ** 2 if v == 2 and mt != 'redW' else 0); k *= (1 - i / 17 if v == 2 and mt == 'redW' else 1)
            p, q = (wide * k * (1 + rough * 1.6 * n2(i * .55, side, 1.7, 2 + z * 900 + v)) for side in (0, 5))
            if mt == 'redE' and n2(i * .8, 1, 1, v) < -.12: continue
            m.add([tuple(a - r * p + Vector((0, 0, z))), tuple(b - r * p + d * .004 + Vector((0, 0, z))), tuple(b + r * q + d * .004 + Vector((0, 0, z))), tuple(a + r * q + Vector((0, 0, z)))], [(3, 2, 1, 0)], mt)
            if mt == 'redW' and i % 7 == 2 and k > .3: m.add([tuple(a - r * .02 + Vector((0, 0, .012))), tuple(b - r * .02 + Vector((0, 0, .012))), tuple(b + Vector((0, 0, .012))), tuple(a + Vector((0, 0, .012)))], [(3, 2, 1, 0)], 'redG')
    m.r.seed(4 + v)
    for i in range(8): a = pts[2 * i]; q = m.r.choice((-1, 1)) * m.r.uniform(.12, .17); lump(m, a.x + q, a.y + .02, 0, m.r.uniform(.018, .03), *(('rust', 'ochreM') if i % 3 else ('hostB', 'rustPale')))
def ironbeach(m, f, v):
    """What the sea brings from the red island: black sand in bands along the shore, and stones that are too heavy for their size."""
    m.r.seed(40 + v)
    for row, (y, wide, thick) in enumerate(((-.3, .5, .34), (-.05, .62, .52), (.22, .46, .3))): stain(m, m.r.uniform(-.08, .08), y + .04 * v, wide, .085 * (1 + thick), 30 + row + 5 * v, thick, ('oreM', 'oreD', 'oreM', 'rustD'), .004, .026)
    for i in range((20, 14, 26)[v]):
        g = i * 2.4 + v; q = .46 * math.sqrt((i + .5) / 26); x, y, r = q * math.cos(g), q * math.sin(g) * .8, m.r.uniform(.022, .058); k = (0, 0, 1, 0, 2)[i % 5]; mt = ('oreD', 'oreM', 'rust')[k]
        m.ball(x, y, r * .35, r, mt, .62, 8); m.r.random() < .6 and k < 2 and m.rod((x - r * .5, y - r * .25, r * .9), (x + r * .15, y - r * .45, r * .93), r * .15, None, 'oreS', 4)
def oldslag_land(m, layer=False):
    def high(x, y):
        d = (x / .92) ** 2 + (y / .72) ** 2 + .16 * n2(x, y, 3, 2); h = .42 * max(0, 1 - d) ** .8 + .03 * n2(x, y, 6) * (d < .8)
        if h < .012: return 0
        cut = y < -.16 + .12 * n2(x, 0, 4, 7) and -.62 < x < .55; return (max(.02, h - .22) if cut else h) + .007 * layer
    def paint(x, y, z, steep):
        if z < .012 + .007 * layer: return None
        if y < -.1 + .12 * n2(x, 0, 4, 7) and -.66 < x < .6: return None if layer else ('slagD', 'slagM', 'slagR', 'slagD', 'rustD')[int(abs(n2(x * 2, y * 2 + z * 7, 4, 3)) * 14) % 5]
        if n2(x, y, 7, 1) < -.4: return None if layer else 'slagR'
        return ('sodG' if n2(x, y, 3, 5) > -.1 and z > .08 else 'sodF') if layer else 'sodE'
    skin(m, (-1, -.9, 1, .9), .045, high, paint)
def oldslag(m, f, v):
    """What Etruscan smiths left, long before us: grass has grown over it, and one side has slipped away."""
    oldslag_land(m); m.r.seed(5)
    for i in range(34): x = m.r.uniform(-.6, .55); y = m.r.uniform(-.62, -.2); k = i % 4; lump(m, x, y, max(0, (y + .55) * .3), m.r.uniform(.03, .07), ('slagD', 'slagM', 'slagD', 'slagR')[k], ('slagS', 'slagM', 'slagM', 'shaftB')[k], .55)
    for x, y in ((-.3, -.5), (.18, -.56)): [m.rod((x + i * .05, y - .02 * math.sin(i), .02 + .008 * (i % 2)), (x + i * .05 + .055, y - .02 * math.sin(i + 1), .02), .026, .022, 'slagD', 6) for i in range(5)]; m.rod((x, y - .02, .044), (x + .16, y - .03, .044), .007, None, 'slagS', 4)
    m.bush(.62, .22, .1); m.bush(-.7, .3, .08, ('oliveB', 'oliveA', 'leafA'))
def oldslagsod(m, f, v): oldslag(m, 1, 0); m.cover(); oldslag_land(m, True)

# ==== the open cut, 3 x 3: it eats into the hill in three steps ====
def hill(x, y):
    r = ((abs(x - .05) / 1.52) ** 2.5 + (abs(y - .5) / 1.02) ** 2.5) ** .4 + .07 * n2(x, y, 1.6, 3); return ease((1.02 - r) / .84) * (1.16 + .22 * n2(x, y, 1.3, 8) + .12 * y)
#        floors: how far each reaches from the front, and its height
CUT = ((), ((.86, .0), (1.12, .36)), ((1.12, .0), (1.36, .3), (1.62, .62)), ((1.34, .0), (1.6, .28), (1.85, .56), (2.08, .84)))
WALL = .085 # so wide is a wall on the ground: it leans a little, as broken rock does
def reach(x, y, f): # how far a place lies outside the edge of the cut
    a = math.atan2(y + 1.12, x - .02); d = math.hypot((x - .02) * (1.12, 1.12, 1.06, 1.0)[f], y + 1.12); return d + .055 * round(1.7 * n2(math.cos(a) * 3, math.sin(a) * 3, 1.5, 6) + .5) + .02 * n2(x, y, 7, 2)
def pit(x, y, f):
    d = reach(x, y, f); z = 0
    for (far, low), (_, up) in zip(CUT[f], (*CUT[f][1:], (0, CUT[f][-1][1] + .9))): z += (up - low) * ease((d - far) / WALL * (.4 if up - low > .5 else 1))
    return z
def rim(f): # places along the edge, outside it and on the hill
    out = []
    for i in range(90):
        a = .15 + i * 2.85 / 89; d = .4
        while d < 2.9:
            x, y = .02 + d * math.cos(a), -1.12 + d * math.sin(a); d += .02
            if pit(x, y, f) > hill(x, y): hill(x, y) > .12 and out.append((x, y, a)); break
    return out
def cut_land(m, f, layer=False):
    def high(x, y): return min(hill(x, y), pit(x, y, f)) + .007 * layer
    def paint(x, y, z, steep):
        h, p = hill(x, y), pit(x, y, f); floor = h > p + .015
        if h < .02: return None
        torn = not floor and hill(x, y) > .06 and p - h < .1 + .25 * n2(x, y, 9, 7) and reach(x, y, f) < CUT[f][-1][0] + .3
        if layer: return None if floor or torn or steep > 2.3 or steep > 1.5 and n2(x, y, 6, 2) > .42 else 'sodF' if h < .1 or n2(x, y, 3, 5) < -.28 else 'sodG'
        if floor and steep > .8 or steep > 2.3: return bed(x, y, z)
        if floor:
            g = n2(x, y, 2.4, 9); return 'redPath' if abs(x + .28 + .1 * math.sin(y * 5)) < .09 and z < .03 else 'redL' if g > .2 else 'redD' if g < -.4 else 'redE'
        return 'soilD' if torn else 'rust' if steep > 1.5 and n2(x, y, 6, 2) > .42 else 'sodE'
    skin(m, (-1.5, -1.5, 1.5, 1.5), .042, high, paint, .04)
def ironcutsod(m, f, v):
    ironcut(m, f, v); m.cover(); cut_land(m, f, True); m.r.seed(12)
    for x, y, a in rim(f): # the torn edge hangs over
        if m.r.random() < .3: continue
        z = min(hill(x, y), 9) + .012; c, s = math.cos(a), math.sin(a); w = m.r.uniform(.02, .045); e = m.r.uniform(.03, .09); m.add([(x + s * w + c * .06, y - c * w + s * .06, z), (x - s * w + c * .06, y + c * w + s * .06, z), (x - c * e * .5, y - s * e * .5, z - e)], [(0, 1, 2)], 'sodG')
    for i in range(30): x, y = m.r.uniform(-1.3, 1.3), m.r.uniform(-.2, 1.3); h = hill(x, y); h > .06 and pit(x, y, f) > h and (m.at(0, 0, h), blades(m, x, y, .1, 4, ('sodF', 'sodG')), m.at())
# Where the pick men stand at each step, with the wall behind them (they look to the back of the hill).
PICKS = {1: ((-.3, -.42, 0), (.28, -.46, 0)), 2: ((-.62, -.3, 0), (.0, -.12, 0), (.62, -.42, 0)), 3: ((-.86, -.3, 0), (-.05, .06, 0), (.8, -.3, 0))}
def stump(m, x, y, z, r=.05): m.cyl(x, y, z - .05, z + .085, r * 1.15, r, 'bark', 8); m.cyl(x, y, z + .085, z + .092, r * .88, None, 'cut', 8)
def ladder(m, x, y0, y1, z0, z1): m.ladder((x, y0, z0), (x, y1, z1 + .09), .055, max(3, round((z1 - z0) / .075)))
def basket(m, x, y, z=0, k=1.25, full=True):
    m.basket(x, y, z, k)
    if full: m.dome(x, y, z + .062 * k, .06 * k, 'rustD', .6, 8); [lump(m, x + .034 * k * math.cos(a), y + .034 * k * math.sin(a), z + .085 * k, .026 * k, *ORES[i]) for i, a in enumerate((.2, 1.8, 3.1, 4.6))]
def ironcut(m, f, v):
    m.r.seed(30 + f); cut_land(m, f); stain(m, 0, -.92, 1.0 + .14 * f, .62, 21 + f, .95, cut=lambda x, y: hill(x, y) > .1); last = None
    for x, y, a in rim(f)[3::9]: # stakes and a rope keep goats and children from the edge
        x, y = x + .2 * math.cos(a), y + .2 * math.sin(a); z = hill(x, y)
        if z < .05: last = None; continue
        m.rod((x, y, z - .05), (x + .01, y, z + .26), .017, .014, 'woodL', 6); last and math.dist(last[:2], (x, y)) < .75 and abs(last[2] - z - .21) < .25 and m.rod(last, (x, y, z + .21), .007, None, 'rope', 4); last = (x, y, z + .21)
    for i in range(6 + 7 * f): a = m.r.uniform(3.6, 5.8); q = m.r.uniform(.1, .3 + .2 * f); ore(m, .02 + q * math.cos(a), -1.05 + q * math.sin(a) * .8 + .1 * f, .012, m.r.uniform(.025, .06))
    heap(m, *((.42, -1.12), (.66, -1.0), (.94, -1.02))[f - 1], 0, .15 + .05 * f, .1 + .055 * f, ORES, 20 + 14 * f)
    heap(m, *((-.62, -1.18), (-.95, -1.12), (-1.12, -1.08))[f - 1], 0, .13 + .055 * f, .07 + .06 * f, (('hostB', 'hostA'), ('hostD', 'hostB'), ('rust', 'rustPale')), 18 + 16 * f)
    basket(m, .1, -1.24); basket(m, .27, -1.33, 0, 1.15, False)
    for x, y in ((-.95, .5), (-.4, 1.05), (.55, .98), (1.05, .45), (.1, .75))[:2 + f]: # the wood went into the furnaces
        z = hill(x, y); p = pit(x, y, f)
        if p > z: stump(m, x, y, z)
    if f == 2: ladder(m, .3, -.13, -.06, .01, .3)
    if f == 3:
        ladder(m, .42, .13, .2, .01, .28); ladder(m, -.36, .43, .5, .28, .56)
        for i in range(4): m.box(.02 + i * .1, .02, .012, .06 + i * .1, .1, .05, 'iron' if i % 2 else 'woodL')
        m.rod((-.55, -.36, .012), (-.5, -.35, .012), .12, None, 'redW', 11)
    for x, y, r in ((-1.18, .3, .1), (1.2, .1, .09), (.75, 1.1, .1)): h = hill(x, y); pit(x, y, f) > h > .1 and (m.at(0, 0, h - .03), m.bush(x, y, r), m.at())

# ==== the tunnel, 3 x 3: a mouth with timber in the foot of the mountain ====
MX, MW, MH, FACE = -.3, .2, .84, -.1 # the middle of the mouth, half its width, its height, and where the rock begins
def aside(x): return ease((abs(x - MX) - .34) / .8) # 0 at the mouth, 1 on the shoulders
def crag(x, y):
    """A toe of the mountain: upright at the mouth, and at both sides it runs out into scree. Folds run down it, as on the great rock behind."""
    s = aside(x); front = FACE + .05 * round(2.2 * n2(x, 1, 2.6, 4)) * (1 - s) - .34 * s + .12 * n2(x, 5, 2.2, 3) * s
    top = (1.3 - .1 * abs(x - MX)) * ease((1.56 - abs(x)) / 1.15) + .16 * n2(x, y, 1.4, 2); fold = abs(n2(x + .22 * y + .1 * n2(x, y, 3, 9), 0, 2.7, 11)); top *= .8 + .5 * min(.42, fold)
    rise = ease((y - front) / (WALL + .95 * s)); back = ease((1.5 - y) / .55)
    return max(0, top * ((.9 - .2 * s) * rise + (.1 + .2 * s) * ease((y - front - .3) / .8)) * back)
def adit_land(m, f):
    hole = f > 1
    def paint(x, y, z, steep):
        if z < .012: return None
        if hole and abs(x - MX) < MW + .03 and z < MH - .03 and y < FACE + .16: return None
        if not hole and abs(x - MX + .02 * math.sin(z * 20)) < .15 - .2 * max(0, z - .2) and z < .4 and y < FACE + .1: return 'pit0'
        s = aside(x); g = n2(x, y, 9, 4)
        if z < .1 + .3 * s * (.5 + n2(x, y, 1.6, 6)) + .12 * g and (s > .15 or y > .9): return 'screeA' if n2(x * 1.6, y * 1.6, 13, 2) > -.06 else 'screeB'
        if math.hypot((x - MX) * .85, (z - .5) * .8, max(0, y - .35) * 1.4) + .16 * n2(x, z + y, 2.6, 3) < .52: mt = bed(x, y, z, 1); return {'hostA': 'cragA', 'hostB': 'cragB', 'hostD': 'cragT'}.get(mt, mt) # the seam, and its rust, only round the mouth
        fold = n2(x + .22 * y + .1 * n2(x, y, 3, 9), 0, 2.7, 11); row = (z + .16 * n2(x, y, 1.3, 8) + .1 * x) % .31
        if abs(fold) < .045: return 'cragD'
        if row < .036 and n2(x, y + z, 1.7, 12) > .02: return 'cragL'
        return 'cragT' if n2(x * .8, z + y * .5, 1.5, 14) > .27 else 'cragA' if n2(x, y + z, 2.2, 5) > -.12 else 'cragB'
    skin(m, (-1.5, -.8, 1.5, 1.5), .042, crag, paint, .04)
def channel(i): return .0 - i * .088, MX - MW + .03 - .012 * max(0, i - 2) + .014 * math.sin(i * 1.3) # the way of the water out of the tunnel
def ironadit(m, f, v):
    """f 1 the first hole, 2 the tunnel with its timber, 3 the same after years: a long heap, and red water. 4 closed with boards."""
    m.r.seed(50 + f); adit_land(m, f); late = f > 2; stain(m, -.02, -.66, 1.05, .72, 41 + min(f, 3), .45 + .2 * min(f, 3) - .3 * (f == 4), cut=lambda x, y: crag(x, y) > .1)
    for i in range(46): # stones that came down from the shoulders
        x = m.r.choice((-1, 1)) * m.r.uniform(.45, 1.42); y = m.r.uniform(-.75, .5); h = crag(x, y); aside(x) > .35 and h < .34 and lump(m, x, y, h - .01, m.r.uniform(.02, .055), *(('cragB', 'cragA'), ('cragA', 'cragL'), ('cragD', 'cragB'), ('hostB', 'hostA'))[i % 4])
    for x, y, r in ((1.22, .1, .1), (-1.24, .3, .1), (.62, .5, .08)): h = crag(x, y); m.at(0, 0, h - .04); m.bush(x, y, r); m.at()
    if f == 1:
        heap(m, .22, -.5, 0, .18, .11, ORES, 24); basket(m, -.72, -.62, 0, 1.2, False); m.rod((-.62, -.24, .02), (-.56, -.1, .42), .013, None, 'woodL', 5); m.rod((-.64, -.1, .4), (-.48, -.12, .43), .018, .01, 'iron', 6); stump(m, .8, -.9, 0); stump(m, -1.1, -.85, 0); return
    a, b = MX - MW, MX + MW; back = .5 # inside it is black, and the floor shines a little
    m.box(a - .03, FACE, 0, a, back, MH, 'pit0'); m.box(b, FACE, 0, b + .03, back, MH, 'pit0'); m.box(a, back, 0, b, back + .02, MH, 'pit0'); m.box(a - .02, FACE + .1, MH, b + .02, back, MH + .02, 'pit0'); m.box(a, FACE - .02, 0, b, back, .008, 'rustD')
    for i, y in enumerate((FACE - .05, FACE + .24, FACE + .46)): # frames: two posts and a cap, each one deeper in the dark
        mt = ('plankOld' if f == 4 else 'wood', 'woodD', 'pit0')[i]
        for x, d in ((a + .012, 1), (b - .012, -1)): m.rod((x - d * .035, y, 0), (x + d * .012, y, MH - .06), .036, .032, mt, 7)
        m.rod((a - .1, y, MH - .03), (b + .1, y, MH - .02), .043, None, mt, 8)
        if not i: [m.rod((x, y - .003, MH - .03), (x + d, y - .003, MH - .03), .036, None, 'cut', 8) for x, d in ((a - .1, -.004), (b + .1, .004))]
    for i in range(5): x = a - .04 + i * (b - a + .08) / 5; m.box(x, FACE - .12, MH + .012, x + (b - a) / 5 - .004, FACE + .1, MH + .035, 'plankOld' if f == 4 else 'woodL' if i % 2 else 'wood') # boards that catch small stones
    if f == 4: # the last who came out nailed it shut. The bats still have a gap at the top
        for i in range(4): x = a + .02 + i * .1; m.box(x - .012, FACE - .13, 0, x + .074, FACE - .108, MH - (.17, .1, .13, .2)[i], ('wood', 'plankOld', 'woodD', 'plankOld')[i])
        for z0, z1 in ((.2, .27), (.55, .5)): m.rod((a - .03, FACE - .14, z0), (b + .03, FACE - .14, z1), .026, None, 'woodL', 6)
        m.rod((a - .02, FACE - .15, .12), (b + .02, FACE - .15, .62), .024, None, 'wood', 6)
    else:
        end = -.95 if f == 2 else -1.3
        for i in range(round((.2 - end) / .2)): y = end + .06 + i * .2; m.box(MX - .14, y, .004, MX + .14, y + .04, .02, 'woodD')
        for k, x in enumerate((MX - .056, MX + .056)): m.box(x - .05, end + .05 * k, .02, x + .05, .3, .04, 'woodL' if k else 'wood'); [m.box(x - .046, y + .2 * k, .04, x + .046, y + .012 + .2 * k, .0405, 'woodD') for y in (-.62, -1.12) if y + .2 * k > end] # a way of planks. No wheel runs on it: they carry
        m.rod((b + .13, FACE - .1, 0), (b + .13, FACE - .1, .5), .014, None, 'woodD', 5); m.rod((b + .13, FACE - .1, .5), (b + .06, FACE - .15, .5), .01, None, 'woodD', 5); m.ball(b + .06, FACE - .15, .455, .028, 'brickD', .7, 7); m.ball(b + .06, FACE - .155, .487, .016, 'hot', 1.5, 6) # a lamp at the mouth, for who goes in
    q = min(f, 3) - 1; poor = (('hostB', 'hostA'), ('hostD', 'hostB'), ('rust', 'rustPale') if f < 4 else ('hostB', 'hostR'), ('cragB', 'cragA'))
    heap(m, .52 + .08 * q, -.86, 0, .24 + .1 * q, .12 + .13 * q, poor, 34 + 30 * q)
    if f == 4:
        for i in range(26): g = i * 2.4; e = math.sqrt((i + .5) / 26); tuft(m, .68 + .4 * e * math.cos(g), -.86 + .38 * e * math.sin(g), .36 * (1 - e) ** .85, .11, 5)
        for i in range(9): tuft(m, m.r.uniform(-1.1, .3), m.r.uniform(-1.3, -.45), 0, .1, 5)
    else:
        heap(m, .06, -.68 if q < 2 else -.56, 0, .15, .12, ORES, 22); m.logs(-1.36, -1.0, -.86, 3, q, .036); basket(m, -.66, -.5); q > 1 and basket(m, .1, -.95, 0, 1.15, False)
    if late: # the water finds its way out beside the planks
        for i in range(16): y, x = channel(i); m.box(x - .045, y - .09, .001, x + .045, y, .011, 'redL'); m.box(x - .024, y - .09, .002, x + .022, y, .014, 'redW'); i % 4 == 1 and m.box(x - .012, y - .08, .003, x + .003, y - .01, .017, 'redG')
        stump(m, 1.2, -.72, 0); stump(m, -1.2, -.7, 0); stump(m, -.95, -1.2, 0, .045)
def irondrain(m, f, v):
    """On the tunnel, 3 or 4: a trough of split logs that brings the water out. It is laid once."""
    ironadit(m, 3, 0); m.cover('lit'); w = .058
    for i in range(3): # each log pours into the next one
        (y, x), (e, u) = channel(i * 5 + 1), channel(i * 5 + 6); z = .105 - .026 * i; d = .02
        for s, t in ((-1, 'woodL'), (1, 'wood')): m.add([(x + s * w, y + d, z - .05), (x + s * w, y + d, z + .035), (u + s * w, e, z + .022), (u + s * w, e, z - .06), (x + s * (w - .016), y + d, z + .035), (u + s * (w - .016), e, z + .022)], [(0, 1, 2, 3), (3, 2, 1, 0), (1, 4, 5, 2), (2, 5, 4, 1)], t)
        m.add([(x - w, y + d, z - .02), (x + w, y + d, z - .02), (u + w, e, z - .032), (u - w, e, z - .032)], [(0, 1, 2, 3)], 'redW'); m.add([(x - .012, y - .05, z - .016), (x + .008, y - .05, z - .016), (u + .008, e + .12, z - .027), (u - .012, e + .12, z - .027)], [(0, 1, 2, 3)], 'redG')
        for q in (.18, .82): X, Y = x + (u - x) * q, y + (e - y) * q; m.rod((X - .085, Y, 0), (X + .06, Y, z + .02), .014, None, 'woodD', 5); m.rod((X + .085, Y, 0), (X - .06, Y, z + .02), .014, None, 'woodD', 5)
    y, x = channel(16); m.rod((x, y + .05, .035), (x, y - .02, .008), .032, .045, 'redG', 7); m.cyl(x, y - .05, .002, .013, .1, None, 'redW', 11)

# ==== the yard, 3 x 3: roast, blow, tap, hammer ====
FURNACES = ((-1.02, .4), (.36, .4)); ANVIL = (-.2, -.92); HEARTH = (-1.04, -.72)
def shaft(m, x, y, state, seed):
    """A chimney of clay, as high as a man's chin, with a mouth at its foot. state 0 cold, 1 in fire, 2 the slag runs."""
    m.turn(x, y, 0, [(.3, 0), (.29, .1), (.25, .32), (.21, .58), (.18, .74), (.185, .78), (.13, .78), (.12, .6)], 'shaftA', 14)
    for z, r in ((.2, .274), (.44, .238), (.64, .204)): m.turn(x, y, z, [(r + .012, 0), (r + .006, .03)], 'woodD' if seed else 'shaftB', 14) # withies hold the clay
    for i in range(9): a = i * 2.4 + seed; z = .06 + .07 * i; r = .3 - z * .155; c, s = math.cos(a), math.sin(a); m.rod((x + c * r, y + s * r, z), (x + math.cos(a + .2) * (r - .012), y + math.sin(a + .2) * (r - .012), z + .11), .009, .004, 'shaftC', 4)
    m.turn(x, y, .7, [(.197, 0), (.199, .085), (.125, .087)], 'shaftC', 14); m.cyl(x, y, .77, .776, .118, None, 'warm' if state else 'pit0', 12); state and [m.ball(x + .05 * math.cos(a), y + .05 * math.sin(a), .775, .034, 'charKL' if i else 'hot', .6, 6) for i, a in enumerate((.4, 2.5, 4.6))]
    m.box(x - .12, y - .32, 0, x + .12, y - .2, .25, 'shaftC'); m.rod((x, y - .2, .25), (x, y - .32, .25), .12, None, 'shaftC', 12) # the arch
    glow = ('pit0', 'dull', 'warm')[state]; m.box(x - .078, y - .326, .02, x + .078, y - .3, .24, glow); m.rod((x, y - .3, .24), (x, y - .3265, .24), .078, None, glow, 12)
    if state: m.box(x - .05, y - .329, .03, x + .05, y - .32, .13, 'warm' if state == 1 else 'hot')
def bellows(m, x, y, a, b, turn=0): # two bags with boards. a and b: how far each is open, 0 to 1
    for side, q in ((-1, a), (1, b)):
        X = x + side * .085; h = .05 + .17 * q; m.box(X - .066, y, .015, X + .066, y + .34, .035, 'woodD')
        V = [(X - .06, y, .035), (X + .06, y, .035), (X + .06, y + .33, .035), (X - .06, y + .33, .035), (X - .06, y, .065), (X + .06, y, .065), (X + .06, y + .33, .035 + h), (X - .06, y + .33, .035 + h)]
        m.add(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'leather'); T = [Vector(p) + Vector((0, 0, .002)) for p in V[4:]]; m.add([tuple(p) for p in T] + [tuple(p + Vector((0, 0, .022))) for p in T], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'woodL')
        m.rod((X, y + .29, .06 + h), (X, y + .37, .075 + h), .016, None, 'wood', 6)
    m.rod((x - .08, y, .05), (x, y - .1, .06), .022, .017, 'shaftB', 6); m.rod((x + .08, y, .05), (x, y - .1, .06), .022, .017, 'shaftB', 6); m.rod((x, y - .09, .06), (x, y - .2, .07), .022, None, 'shaftC', 7)
def roast(m, x, y, state): # ore on a bed of burning wood, between low stones
    for i in range(5):
        for s in (-1, 1): m.box(x - .3 + i * .12, y + s * .23 - .035, 0, x - .19 + i * .12, y + s * .23 + .035, .085 + .02 * ((i + s) % 2), 'ashD' if i % 2 else 'hostB')
    for i in range(4): m.box(x - .34, y - .2 + i * .1, 0, x - .27, y - .11 + i * .1, .09, 'hostB'); m.box(x + .27, y - .2 + i * .1, 0, x + .34, y - .11 + i * .1, .08, 'ashD')
    m.box(x - .27, y - .19, .002, x + .27, y + .19, .03, 'ashG' if not state else 'charK')
    for i in range(6): X = x - .24 + i * .095; m.rod((X, y - .2, .055), (X + .02, y + .2, .06), .026, None, ('charKL', 'bark', 'charK')[i % 3], 6)
    if state: [m.rod((x - .2 + i * .095, y - .197, .045), (x - .16 + i * .095, y - .2, .05), .017, None, 'warm' if i % 2 else 'hot', 5) for i in range(5)]
    for i in range(26): a = i * 2.4; q = .19 * math.sqrt((i + .5) / 26); lump(m, x + q * 1.15 * math.cos(a), y + q * .8 * math.sin(a), .08 + .07 * (1 - q / .2), m.r.uniform(.025, .042), *(('rust', 'rustPale'), ('rustD', 'rust'), ('oreD', 'rust'))[i % 3])
def coals(m, x, y, z, r, h, n=26): heap(m, x, y, z, r, h, (('charK', 'charKL'), ('charK', 'charK'), ('charKL', 'charKL')), n, (.028, .05))
def ironyard(m, f, v):
    """f 1 at rest, 2 at work. The people, the bellows and the slag that runs are a picture of their own."""
    on = f > 1; m.r.seed(61)
    def paint(x, y, z, s):
        d = max(abs(x), abs(y)) + .2 * n2(x, y, 2.6, 1) + .08 * n2(x, y, 8, 1)
        if d > 1.4: return None
        near = min(math.hypot(x - a, (y + .3 - b) * .8) for a, b in FURNACES); g = n2(x, y, 2.4, 3)
        if near + .2 * g < .44: return 'slagR' if g > .2 else 'hostD'
        if math.hypot(x - ANVIL[0], y - ANVIL[1]) + .2 * g < .4 or math.hypot((x - .55) * .6, y - 1.1) + .2 * g < .45: return 'hostD' if g > -.3 else 'slagM'
        return 'redPath' if g > -.28 else 'redL'
    skin(m, (-1.5, -1.5, 1.5, 1.5), .05, lambda x, y: .008, paint)
    # At the back the charcoal lies dry, under a roof of boards.
    X = (-.28, 1.4); Y = (.9, 1.4); [m.pole(x, y, .8 if y > 1 else .62, .024, 'wood') for x in (X[0], .56, X[1]) for y in Y]; m.box(X[0], Y[1] - .02, 0, X[1], Y[1] + .01, .5, 'woodD')
    for i in range(12): x = X[0] - .06 + i * (X[1] - X[0] + .12) / 12; w = (X[1] - X[0] + .12) / 12 - .008; m.add([(x, Y[0] - .1, .6), (x + w, Y[0] - .1, .6), (x + w, Y[1] + .09, .84), (x, Y[1] + .09, .84), (x, Y[0] - .1, .57), (x + w, Y[0] - .1, .57)], [(0, 1, 2, 3), (4, 5, 1, 0)], ('shingle', 'shingleD', 'shingle', 'shingle')[i % 4])
    for z, y in ((.612, Y[0] + .02), (.78, Y[1] - .06)): m.rod((X[0] - .08, y, z + .02), (X[1] + .08, y, z + .02), .018, None, 'woodD', 5)
    coals(m, .05, 1.16, 0, .24, .24, 36); coals(m, .5, 1.14, 0, .27, .3, 44); coals(m, 1.0, 1.16, 0, .26, .22, 36); basket(m, .0, .74, 0, 1.3, False); m.dome(.0, .74, .08, .075, 'charK', .6, 8)
    m.logs(-1.38, 1.0, -.6, 4, 3, .05) # wood that waits for the coal hill in the wood
    for i, (x, y) in enumerate(FURNACES): shaft(m, x, y, 0 if not on else 1 + (i == 1), i)
    x, y = FURNACES[1]; m.box(x - .05, y - .66, .002, x + .05, y - .31, .014, 'charK'); m.rod((x, y - .76, .004), (x, y - .76, .016), .16, None, 'charK', 12) # the way of the slag, and its hollow
    heap(m, -.36, -.06, 0, .2, .18, ORES, 34); roast(m, *HEARTH, on); basket(m, -1.22, -1.16, 0, 1.3); basket(m, -.62, -.3, 0, 1.2, False)
    x, y = ANVIL; m.cyl(x, y, 0, .19, .1, .094, 'bark', 10); m.cyl(x, y, .19, .196, .09, None, 'cut', 10); m.box(x - .09, y - .06, .19, x + .09, y + .06, .27, 'bar'); m.box(x - .088, y - .058, .27, x + .088, y + .058, .274, 'barL')
    m.box(.3, -1.32, 0, .68, -1.14, .13, 'woodD'); m.box(.33, -1.29, .1, .65, -1.17, .132, 'water') # the trough that hisses
    m.box(.98, -.98, 0, 1.3, -.68, .05, 'woodD'); bars(m, 1.14, -.83, .05, 4, .3)
    if not on: [(m.at(a + .42, b, 0, -math.pi / 2), bellows(m, 0, 0, 0, .1)) for a, b in FURNACES]; m.at(.36, -.12, .012, .4); cat(m); m.at()
def cat(m): # nobody works, and the foot of a furnace is warm for three days
    m.ball(0, 0, .05, .065, 'furL', .8, 9); m.ball(.05, -.045, .06, .038, 'furL', .9, 8); [m.rod((.05 + s * .02, -.045, .085), (.05 + s * .026, -.043, .112), .012, .003, 'fur', 4) for s in (-1, 1)]; m.rod((-.05, .02, .02), (.0, -.075, .02), .014, .01, 'fur', 6)
def bars(m, x, y, z, rows, long=.3, n=4): # flat bars with a hammered face, crosswise
    for r in range(rows):
        for i in range(n - (r == rows - 1 and rows > 1)):
            t = (i - (n - 1) / 2) * .055; a, b = (long / 2, .019) if r % 2 == 0 else (.019, long / 2); u, w = (0, t) if r % 2 == 0 else (t, 0); Z = z + r * .034
            m.box(x + u - a, y + w - b, Z, x + u + a, y + w + b, Z + .026, 'bar' if (i + r) % 3 else 'barD'); m.box(x + u - a * .94, y + w - b * .5, Z + .026, x + u + a * .94, y + w + b * .6, Z + .029, 'barL' if (i + r) % 2 else 'bar')
def ironstack(m, f, v): # in the store: 1, 2 or 3 loads, on two beams
    k = (2, 4, 6)[f - 1]; [m.box(-.3, y - .03, 0, .3, y + .03, .05, 'woodD') for y in (-.13, .13)]; m.r.seed(3)
    bars(m, -.02, 0, .05, k, .5, 6); f > 1 and (m.rod((-.2, -.17, .06), (-.2, -.17, .05 + k * .034), .008, None, 'rope', 4))
def ironore(m, f, v): # the ore that waits beside the yard: little, or enough for a month
    m.r.seed(90 + f); stain(m, 0, 0, .42, .36, 70, .6); heap(m, 0, .04, 0, (.2, .33)[f - 1], (.14, .26)[f - 1], ORES, (26, 60)[f - 1]); basket(m, -.3, -.24, 0, 1.2, f > 1)
def ironslag(m, f, v): # the heap beside the yard, after 1, 4, 10 and 25 years
    m.r.seed(80 + f); r, h = (.2, .3, .4, .47)[f - 1], (.08, .17, .32, .46)[f - 1]; stain(m, 0, 0, r * 1.25, r * 1.1, 60 + f, .6, ('slagM', 'slagD', 'slagR', 'slagD'))
    heap(m, 0, 0, 0, r, h, (('slagD', 'slagM'), ('slagD', 'slagS'), ('slagM', 'slagM'), ('slagR', 'slagR'), ('slagD', 'slagD')), 18 + 22 * f, (.036, .066)); a = .5
    for i in range(f): x, y = r * .7 * math.cos(i * 2 + 4), r * .75 * math.sin(i * 2 + 4); m.rod((x - .07, y, h * .3 + .03), (x + .07, y - .02, h * .3 + .02), .022, .016, 'slagD', 6); m.rod((x - .05, y - .01, h * .3 + .052), (x + .03, y - .02, h * .3 + .045), .006, None, 'slagS', 4)
    if f == 4: [tuft(m, .36 * math.cos(g), .36 * math.sin(g), .06, .12, 6) for g in (.4, 1.2, 2.2, 3.0)]

# ==== the people. They are free, paid, and dirty to the elbow ====
MINER = dict(tunic='slate', belt='leather', hem='sack', head='cap'); CARRIER = dict(tunic='cream2', belt='leather', hem='brickD', head='browncap'); BLOWER = dict(tunic='sack', belt='leather', hem='wine', apron='leather')
SMITH = dict(tunic='blue', belt='leather', apron='leather', beard=True, hair='hairG'); STRIKER = dict(tunic='leafB', belt='leather', apron='leather', head='cap'); TAPPER = dict(tunic='red', belt='woodD', apron='leather', hem='cream', head='browncap')
def pick(m, p): # up, over the shoulder, down into the bed, and he breaks it loose
    i = frame(p); g, d, lean = (((0, -.1, .24), (0, -.6, .8), .2), ((0, -.08, .35), (0, .05, 1), .02), ((0, -.037, .408), (0, .43, .9), -.12), ((0, -.118, .355), (0, -.52, .88), .15), ((0, -.125, .2), (0, -1, -.12), .56), ((0, -.105, .215), (0, -.98, .12), .44))[i]; l, r, g, d = two_hands(g, d)
    body(m, brace(l, r, lean * 1.2, .14 * math.sin(math.tau * p)), actor='builder', **MINER); a, e = g - d * .08, g + d * .155; m.rod(a, e, .013, None, 'woodL', 6); w = d.cross(Vector((1, 0, 0))).normalized()
    for s in (-1, 1): m.rod(e, e + w * s * .062 - d * .006, .02, .015, 'iron', 6); m.rod(e + w * s * .062 - d * .006, e + w * s * .118 - d * .034, .015, .004, 'barL', 6)
    chips(m, 0, -.27, .16, 'rust', i in (4, 5)); chips(m, .02, -.25, .2, 'oreD', i == 4)
def back_basket(m, full):
    def one(q):
        q.turn(0, .105, .2, [(.05, 0), (.086, .165), (.076, .165)], 'cane', 11); [q.turn(0, .105, .2, [(.056 + .036 * k, .165 * k), (.062 + .036 * k, .165 * k + .016)], 'woodD', 11) for k in (.35, .8)]
        if full: q.dome(0, .105, .35, .076, 'rustD', .7, 9); [lump(q, .045 * math.cos(a), .105 + .045 * math.sin(a), .372 + .012 * (i % 2), .034, *ORES[(0, 2, 1, 3, 2)[i]]) for i, a in enumerate((.3, 1.5, 2.8, 4.0, 5.2))]
    firm(m, .36, one); [m.rod((x, .05, .34), (x * .85, -.035, .315), .008, None, 'leather', 4) for x in (-.045, .045)]
def lamp(m, hand, lit=True): x, y, z = hand; firm(m, z, lambda q: (q.rod((x, y, z), (x, y - .012, z - .055), .005, None, 'iron', 4), q.ball(x, y - .015, z - .072, .026, 'brickD', .6, 8), lit and q.ball(x, y - .04, z - .052, .014, 'hot', 1.7, 7)))
def carry(m, p, full=True, lit=True):
    grip = person(m, p, arms='tool', load=(.4, 1.05) if full else (.12, .3), actor='mover', **CARRIER); m.at(*grip['shift']); back_basket(m, full); m.at(); lamp(m, grip['right'], lit)
def rake(m, p): # on the beach: he draws the black sand together. The pale sand stays behind
    q = .5 - .5 * math.cos(math.tau * p); a = Vector((.02, -.13 + .05 * q, .27 - .02 * q)); tip = Vector((.0, -.5 + .17 * q, .026 + .05 * max(0, -math.sin(math.tau * p)))); d = (tip - a).normalized()
    body(m, brace(a, a - d * .13 + Vector((.02, 0, .0)), .5 - .3 * q, turn=.12, nod=.4), actor='fisherB', tunic='sack', belt='woodD', head='hat', hair='hairG', beard=True)
    m.rod(a - d * .19, tip, .0095, None, 'woodL', 6); m.rod(tip + Vector((-.085, 0, 0)), tip + Vector((.085, 0, 0)), .014, None, 'wood', 6); [m.rod(tip + Vector((x, -.004, 0)), tip + Vector((x, -.012, -.03)), .007, .004, 'woodD', 4) for x in (-.07, -.035, 0, .035, .07)]
    m.box(-.085, tip.y + .012, .001, .085, tip.y + .05, .02, 'oreD'); m.turn(0, -.2, 0, [(.12, .002), (.085, .022), (.03, .04)], 'oreM', 9); m.turn(.02, -.2, 0, [(.07, .02), (.03, .044)], 'oreD', 8)
    m.basket(.2, -.17, 0, .95); m.dome(.2, -.17, .05, .055, 'oreD', .7, 8)
def carry_bars(m, p): # four bars on a pad, and one hand that steadies them
    grip = person(m, p, arms='bundle', load=(.3, .85), actor='porter', tunic='sack', belt='leather', hem='slate', apron='leather'); m.at(*grip['shift']); z = .325
    def one(q):
        q.box(.075, -.06, z - .012, .175, .07, z + .004, 'leather')
        for x, h in ((.095, 0), (.135, 0), (.165, .0), (.115, .03), (.15, .03)): q.box(x - .015, -.21, z + .004 + h, x + .015, .2, z + .028 + h, 'bar'); q.box(x - .005, -.206, z + .028 + h, x + .009, .196, z + .031 + h, 'barL')
        for y in (-.13, .13): q.rod((.074, y, z + .015), (.186, y, z + .068), .006, None, 'rope', 4)
    firm(m, z, one); m.at()
def blow(m, p, alone=True): # he treads from one bag to the other, and both hands follow
    q = .5 + .5 * math.sin(math.tau * p); a, b = q, 1 - q
    if alone: firm(m, 0, lambda k: bellows(k, 0, -.5, a / 1.3, b / 1.3))
    h = lambda t: (.13 + .17 * t) / TALL / 1.3 + .06
    s = (a - b) * .12; body(m, dict(hip=(s * .22, .03, .174), lean=.5, turn=s, nod=.3, feet=((-.06, -.01, 0), (.06, .02, 0)), hands=[(-.062, -.145, .165 + .075 * a), (.062, -.145, .165 + .075 * b)]), actor='baker', **BLOWER)
def tongs(m, a, b): m.rod(a, b, .008, None, 'iron', 5); m.rod(Vector(a) + Vector((.024, 0, .006)), Vector(b) + Vector((.012, 0, .02)), .008, None, 'iron', 5)
def hold(m, p): # the smith holds the bloom, turns it, and shows with a small hammer where to hit
    i = frame(p); up = (.0, .1, .16, .1, .02, 0)[i]; pose = brace((-.05, -.13, .175), (.085, -.125, .2 + up), .5 - .2 * up / .16, turn=.1, nod=.42); h = body(m, pose, actor='smith', **SMITH)
    l = h['left']; end = Vector((-.0, -.262, .168)); tongs(m, l, end); m.rod(l, l + (l - end) * .22, .009, None, 'iron', 5)
    r = h['right']; d = Vector((-.45, -.85, .25 + up * 2)).normalized(); e = r + d * .085; m.rod(r - d * .03, e, .01, None, 'woodL', 5); w = d.cross(Vector((1, .3, 0))).normalized() * .03; m.rod(e - w, e + w, .021, None, 'iron', 6)
def strike(m, p): # the long hammer
    i = frame(p); g, d, lean = (((0, -.1, .22), (0, -.6, .8), .2), ((0, -.08, .35), (0, .05, 1), .02), ((0, -.037, .408), (0, .43, .9), -.12), ((0, -.118, .355), (0, -.52, .88), .146), ((0, -.12, .205), (0, -1, .02), .5), ((0, -.11, .225), (0, -.95, .3), .36))[i]; l, r, g, d = two_hands(g, d)
    body(m, brace(l, r, lean * 1.2, .14 * math.sin(math.tau * p)), actor='kiln_work', **STRIKER); a, e = g - d * .08, g + d * .15; m.rod(a, e, .013, None, 'woodL', 6); w = d.cross(Vector((1, 0, 0))).normalized() * .055; m.rod(e - w, e + w, .029, None, 'iron', 7)
def tap(m, p): # with a long iron he opens the foot of the furnace, stands aside, and looks away from the heat
    q = .5 - .5 * math.cos(math.tau * p); a = Vector((.0, -.12 - .05 * q, .2 - .02 * q)); tip = Vector((0, -.36 - .1 * q, .06)); d = (tip - a).normalized(); body(m, brace(a - d * .11 + Vector((-.02, 0, .01)), a, .36 + .26 * q, turn=-.2, nod=.1, width=.085), actor='woodman', **TAPPER); m.rod(a - d * .2, tip, .0085, None, 'iron', 5); m.rod(tip - d * .05, tip, .0105, None, 'warm', 5)
def ironyard_work(m, f, v): # twelve pictures that lie on the yard
    ironyard(m, 2, 0); m.cover(); t = (f - 1) / 12; p = ((f - 1) % 6) / 6; other = ((f + 2) % 6) / 6
    for i, (x, y) in enumerate(FURNACES):
        q = .5 + .5 * math.sin(math.tau * p + i * 2.2); m.at(x + .42, y, 0, -math.pi / 2); bellows(m, 0, 0, q, 1 - q); m.at()
        put(m, blow, x + .94, y, .008, -math.pi / 2, p=(p + i * 2.2 / math.tau) % 1, alone=False)
    x, y = FURNACES[1]; k = .5 - .5 * math.cos(math.tau * t) # the slag: it runs bright, crusts over, and is broken off
    m.rod((x, y - .3, .055), (x, y - .4, .024), .03, .034, 'hot', 7); m.rod((x, y - .4, .02), (x + .012, y - .62, .018), .034, .04, 'hot' if k > .3 else 'warm', 7); m.rod((x, y - .76, .016), (x, y - .76, .026), .07 + .06 * k, None, 'warm' if k > .4 else 'dull', 11); m.rod((x + .01, y - .74, .02), (x + .01, y - .74, .031), .03 + .045 * k, None, 'hot', 9)
    put(m, tap, x + .4, y - .62, .008, -math.pi / 2 - .75, p=t)
    x, y = ANVIL; hit = f % 6 in (5, 0); m.ball(x, y, .31, .055, 'warm', .72, 8); m.ball(x - .012, y - .012, .328, .04, 'hot', .72, 7)
    if hit: [m.rod((x + .1 * math.cos(a), y + .1 * math.sin(a), .33 + .03 * j), (x + .17 * math.cos(a), y + .17 * math.sin(a), .36 + .05 * j), .007, .004, 'hot', 4) for j, a in enumerate((.3, 1.7, 2.9, 4.1, 5.3))]
    put(m, hold, x - .33, y + .02, .008, math.pi / 2, p=other); put(m, strike, x + .34, y + .1, .008, -math.pi / 2, p=p)
    for i in range(4): a = i * 1.9 + f; m.ball(HEARTH[0] + .15 * math.cos(a), HEARTH[1] + .1 * math.sin(a), .12, .022 + .008 * ((f + i) % 3), 'warm' if i % 2 else 'hot', 1.5, 6)
def ironadit_out(m, f, v): # out of the dark, one step in each picture. After the last one he is a walker at y = -.7
    ironadit(m, 3, 0); m.cover('lit'); p = (f - 1) / 8; put(m, carry, MX, .3 - p, .035, 0, p=p)

MODELS = {
    'ironrock': (ironrock, 2, (1, 2), 3), 'ironearth': (ironearth, 2, (1,), 3), 'ironseep': (ironseep, 1, (1,), 3), 'ironbeach': (ironbeach, 1, (1,), 3), 'oldslag': (oldslag, 2, (1,), 1), 'oldslagsod': (oldslagsod, 2, (1,), 1),
    'ironcut': (ironcut, 3, (1, 2, 3), 1), 'ironcutsod': (ironcutsod, 3, (1, 2, 3), 1), 'ironadit': (ironadit, 3, (1, 2, 3, 4), 1), 'ironadit_out': (ironadit_out, 3, range(1, 9), 1), 'irondrain': (irondrain, 3, (1,), 1),
    'ironyard': (ironyard, 3, (1, 2), 1), 'ironyard_work': (ironyard_work, 3, range(1, 13), 1), 'ironslag': (ironslag, 1, (1, 2, 3, 4), 1), 'ironore': (ironore, 1, (1, 2), 1), 'ironstack': (ironstack, 1, (1, 2, 3), 1),
}
ONE_SIDE = {'ironearth', 'ironbeach'} # flat, with three shapes each
NO_SHADE = ONE_SIDE | {'ironseep', 'ironadit_out', 'irondrain', 'ironyard_work', 'ironcutsod', 'oldslagsod'}
FIGURES = {'ironpick': pick, 'ironrake': rake, 'ironcarry': carry, 'ironload': lambda m, p: carry(m, p, True, False), 'ironback': lambda m, p: carry(m, p, False, False), 'ironbar': carry_bars}
FRAMES = {'ironpick': 6, 'ironrake': 6}

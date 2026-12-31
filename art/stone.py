# Stone: the quarry, its four rocks, and the stone bridge. Sources: docs/research/26-stone.md.
# The front of a quarry looks to -y, and the rock stands at its back. The bridge has the parts and the anchors of bridges.py.
import math, random, re
from mathutils import Vector, noise
from kit import S, ghost
import aqueduct, town
from animals import oxcart, oxgrain
from bridges import BOX, LEVEL, beam
from plants import blades
import detail_fittings as detail
import public_crossings as crossing

S.update({
 'tufF': ('#8f7d65', '#887760', 5, ''), 'tufT': ('#a08c70', '#98856a', 5, ''), 'tufM': ('#5e5143', '#594d40', 5, ''), 'tufN': ('#7d6c57', '#776753', 5, ''), 'tufL': ('#92806a', '#8b7a65', 5, ''), 'tufD': ('#55493d', '#51453a', 5, ''), 'tufP': ('#9a876b', '#ab9871', 3, 'plates'),
 'sanF': ('#bb9a63', '#b2925e', 5, ''), 'sanT': ('#cbae7e', '#c1a578', 5, ''), 'sanM': ('#94733f', '#8d6d3c', 5, ''), 'sanN': ('#a3854f', '#9b7e4b', 5, ''), 'sanL': ('#bb9c66', '#b29461', 5, ''), 'sanD': ('#735732', '#6d5330', 5, ''), 'sanP': ('#c6a873', '#ab9871', 3, 'plates'),
 'limF': ('#c4b795', '#baae8e', 5, ''), 'limT': ('#cabe9f', '#cabfa2', 5, ''), 'limM': ('#9a8f76', '#928870', 5, ''), 'limN': ('#a89c80', '#a0947a', 5, ''), 'limL': ('#c0b496', '#b6ab8e', 5, ''), 'limD': ('#756c5b', '#6f6756', 5, ''), 'limP': ('#cfc3a4', '#ab9871', 3, 'plates'),
 'marF': ('#d0cdc4', '#c6c3ba', 5, ''), 'marT': ('#d8d5cb', '#cdcac1', 5, ''), 'marM': ('#a5a49f', '#9d9c97', 5, ''), 'marN': ('#bdbab2', '#b4b1a9', 5, ''), 'marL': ('#d3d0c7', '#c8c6bd', 5, ''), 'marD': ('#8b8983', '#84827c', 5, ''), 'marP': ('#d0cdc3', '#ab9871', 3, 'plates'),
 'sodG': ('#e6e6de', '#bdbdb2', 19, ''), 'sodE': ('#a08d68', '#8d7b59', 9, ''), 'sod': ('#8b8757', '#7f8353', 8, ''), 'sodL': ('#a09355', '#958950', 7, ''), 'sodD': ('#5f6a3f', '#556038', 8, ''),
 'yardE': ('#a5936f', '#a08e6a', 3, ''), 'chips': ('#b8a681', '#b09e79', 9, ''), 'turf': ('#7f8c50', '#6c7a45', 9, ''),
 'ashl': ('#cdc1a6', '#c2b597', 4, 'calm'), 'ashD': ('#aea288', '#a3967c', 4, 'calm'), 'ring': ('#dbd0b6', '#d0c4a8', 6, ''), 'joint': ('#8b857a', '#7f796f', 7, ''), 'wetS': ('#6f6f66', '#5c5d56', 7, ''), 'slimeS': ('#6a704f', '#596043', 9, ''),
 'ringDamp': ('#b6aa90', '#ab9e83', 6, ''),
 'cent': ('#aa8a5e', '#96774f', 9, ''), 'centD': ('#76593a', '#654a30', 9, ''),
})
ROCKS = ('tuf', 'san', 'lim', 'mar') # tufa, hard sandstone, limestone, marble

# ==== the quarry, 3 x 3 ====
N, STEP, HALF = 24, .125, 1.5
ROOT = .012 # the ground of the yard
def fade(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def native(x, y, depth):
    """The heart of the hill, behind the cut. The cliff sides stand round it and hide its edges."""
    if ((x + .02) / 1.12) ** 4 + ((y - .74) / .5) ** 4 > 1: return 0
    h = .52 + (.17 if y > .8 and x < .55 else 0) + .02 * noise.noise((x * 3, y * 3, 1)); return min(h, (9, .69, .62, .3)[depth - 1] + .02 * noise.noise((x * 4, y * 4, 6)))
# The hill: parts with a cliff side and grass on top. The middle, half the width and the depth, the height, and the last depth at which it stands.
HILL = ((-.46, 1.0, .86, .44, 1.06, 4), (.7, .98, .66, .46, .76, 4), (-1.02, .5, .36, .62, .7, 2), (1.08, .44, .32, .54, .5, 2), (.02, .52, .8, .46, .88, 2))
STONES = ((-1.2, -.06, .13, 3), (1.2, .0, .11, 3), (-1.36, .8, .08, 4), (.62, 1.42, .1, 4), (-.2, 1.44, .07, 4), (1.38, .7, .08, 4), (-.62, .06, .09, 1))
def rim(cx, cy, rx, ry, h, seed, a, k=1):
    """The upper edge of a part of the hill. It is the same for all rocks, so that one layer of grass fits all four."""
    c, s_ = math.cos(a * math.tau), math.sin(a * math.tau); q = 1 / (abs(c) ** 2.6 + abs(s_) ** 2.6) ** (1 / 2.6); d = 1 + .13 * noise.noise((c * 1.6 + seed, s_ * 1.6, 1)) - .1; out = .03 * noise.noise((c * 5, s_ * 5 + seed, 3))
    x, y = cx + (rx * d + out) * q * c * k, cy + (ry * d + out) * q * s_ * k; return x, y, h + .03 * noise.noise((x * 2.3, y * 2.3, seed))
def sod(m, cx, cy, rx, ry, h, keep, seed):
    """Grass on one part of the hill, in grey: the game gives it the colour of the land in this season. It has bare patches,
    gets thin towards the edge, and hangs over it here and there."""
    r = random.Random(seed); J, R = 56, 7; K = [1, .95, .86, .72, .54, .34, .16, 0]; P = [[keep(*rim(cx, cy, rx, ry, h, seed, j / J, k)) for j in range(J)] for k in K]
    for i in range(R):
        for j in range(J):
            f = (j + 1) % J; q = [P[i][j], P[i][f], P[i + 1][f], P[i + 1][j]]; x, y = q[0][0], q[0][1]; n = .5 + .5 * noise.noise((x * 5.2, y * 5.2, seed)) + .2 * noise.noise((x * 15, y * 15, seed))
            if n > (.44, .56, .66, .72, .76, .8, .8)[i]: continue
            m.add([(p[0], p[1], p[2] + .007) for p in q], [(0, 1, 2, 3)] if i < R - 1 else [(0, 1, 2)], 'sodG')
            if i or any(p[3] for p in q[:2]): continue # where they cut, the edge is clean
            a, b = Vector(q[0][:3]), Vector(q[1][:3]); o = (a + b) / 2 - Vector((cx, cy, h)); o.z = 0; o = o.normalized() * .014; n = max(1, round((b - a).length / .028))
            for t in range(n):
                if r.random() < .25: continue
                c, e = a + (b - a) * t / n + o, a + (b - a) * (t + 1) / n + o; m.add([tuple(c + Vector((0, 0, .012))), tuple(e + Vector((0, 0, .012))), tuple((c + e) / 2 + o * .4 - Vector((0, 0, r.uniform(.015, .07))))], [(0, 1, 2)], 'sodG')
def cliff(m, cx, cy, rx, ry, h, rock, keep, seed):
    """One part of the hill. Its side is broken into pieces, as the cliffs of the land are, and each rock breaks in its own way:
    tufa round with holes, sandstone along its beds, limestone in blocks, marble in large sharp pieces with veins."""
    r = m.r; r.seed(seed); wide, high = {'tuf': (.17, .2), 'san': (.3, .085), 'lim': (.2, .15), 'mar': (.27, .3)}[rock]; rough = {'tuf': .018, 'san': .02, 'lim': .028, 'mar': .04}[rock]; around = math.pi * (rx + ry); pieces = max(9, round(around / wide)); G = [] # (angle, piece, is a crack)
    for k in range(pieces):
        a, b = k / pieces, (k + 1) / pieces; n = max(2, round((b - a) * around / .085)); G += [(a + (b - a) * q / n, k, False) for q in range(n)]; r.random() < {'tuf': .35, 'san': .18, 'lim': .6, 'mar': .5}[rock] and G.append((b - .011 / around * 3, k, True))
    rows = max(3, round(h / .075)); J = len(G); Z = [h * i / rows for i in range(rows + 1)]; piece = lambda k, z: noise.noise((k * 7.3 + seed, math.floor(z / high + .5 * (k % 2) * (rock != 'san')) * 3.7, seed * .1))
    def point(j, i):
        if i == rows: return keep(*rim(cx, cy, rx, ry, h, seed, G[j % J][0]))
        a, k, crack = G[j % J]; g = a * math.tau; z = Z[i]; t = z / h; c, s_ = math.cos(g), math.sin(g); q = 1 / (abs(c) ** 2.6 + abs(s_) ** 2.6) ** (1 / 2.6); d = 1 + .13 * noise.noise((c * 1.6 + seed, s_ * 1.6, 1)) - .1 * t ** 1.4
        out = rough * 1.6 * piece(k, z) + rough * .7 * noise.noise((c * 7, s_ * 7 + seed, z * 9)) - (.045 if crack and i else 0) + (.02 * (.5 - t) if rock == 'tuf' else 0); x, y = cx + (rx * d + out) * q * c, cy + (ry * d + out) * q * s_
        return keep(x, y, z)
    P = [[point(j, i) for j in range(J)] for i in range(rows + 1)]
    for i in range(rows):
        for j in range(J):
            f = (j + 1) % J; q = [P[i][j], P[i][f], P[i + 1][f], P[i + 1][j]]; a, k, crack = G[j]; z = Z[i]; flat = all(p[3] for p in q); pts = [p[:3] for p in q]
            foot = z < .05 + .05 * noise.noise((a * 30, seed, 0)); stain = noise.noise((a * 40, z * .8, seed + 5)) > .42 and z > h * .3
            mt = 'F' if flat else 'D' if crack or foot else 'M' if stain or rock == 'san' and i % 4 == 3 else 'L' if piece(k, z) > -.04 else 'N'; m.add(pts, [(0, 1, 2), (0, 2, 3)], rock + mt)
            v = Vector(pts[1]) - Vector(pts[0]); u = Vector(pts[3]) - Vector(pts[0]); w = v.cross(u)
            if w.length < 1e-5 or crack or foot: continue
            w = w.normalized() * .004; at = lambda s_, t: tuple(Vector(pts[0]) + v * s_ + u * t + w)
            if rock == 'tuf' and r.random() < .2: a, b = r.uniform(.1, .6), r.uniform(.1, .6); m.add([at(a, b), at(a + .24, b), at(a + .24, b + .27), at(a, b + .27)], [(0, 1, 2, 3)], 'tufD')
            if rock == 'mar' and (j + i * 2) % 11 < 1: m.add([at(0, .1), at(.16, 0), at(1, .85), at(.9, 1)], [(0, 1, 2, 3)], 'marM')
            if flat and rock == 'tuf' and i % 2: m.add([at(.2, .1), at(.34, .1), at(.74, .9), at(.6, .9)], [(0, 1, 2, 3)], 'tufM')
    top = [p[:3] for p in P[-1]]; mid = tuple(sum(p[q] for p in top) / J for q in range(3)); [m.add([top[j], top[(j + 1) % J], mid], [(0, 1, 2)], 'sodE') for j in range(J)] # earth. The grass is a layer of its own
def hill(m, depth, rock, only_grass=False):
    cuts = [c for part in CUTS[:depth] for c in part if c[4] is not None and c[4] >= 0]; k = (1, 1, .76, .5)[depth - 1]
    for n, (cx, cy, rx, ry, h, last) in enumerate(HILL):
        if last < depth: continue
        def keep(x, y, z): # where the cut goes through the hill, its side is flat. The fourth number says so
            for x0, x1, y0, y1, c in cuts:
                if x0 - .008 < x < x1 + .008 and y < y1 + .008 and z > c - .001:
                    if cx < x0: return x0 - .008, y, z, True
                    if cx > x1: return x1 + .008, y, z, True
                    return x, y1 + .008, z, True
            return x, y, z, False
        sod(m, cx, cy, rx, ry, h * k, keep, n + 3) if only_grass else cliff(m, cx, cy, rx, ry, h * k, rock, keep, n + 3)
    if only_grass: return
    for x, y, q, last in STONES:
        if last >= depth and not any(x0 < x < x1 and y0 < y < y1 for x0, x1, y0, y1, _ in cuts): m.r.seed(int(x * 90)); n = 7; ring = [m.r.uniform(.75, 1.15) for _ in range(n)]; low, up = ([(x + q * a * u * math.cos(i * math.tau / n), y + q * a * u * math.sin(i * math.tau / n), z) for i, a in enumerate(ring)] for u, z in ((1, 0), (.7, q * .8))); m.add(low + up, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], rock + 'N'); m.add(up, [tuple(range(n))], rock + 'L')
# What is cut out at each depth: (x0, x1, y0, y1, height). A later one goes over an earlier one, and each depth keeps those before it.
CUTS = (
    ((-.5, .75, -.375, .375, ROOT), (-.25, .5, .375, .625, .3)),
    ((-1, 1, -.375, .5, ROOT), (-.75, .875, .5, .75, .3), (-.5, .625, .75, 1, .6), (-1, -.75, .125, .5, .3)),
    ((-1.25, 1.25, -.375, .625, ROOT), (-1.125, 1.125, .625, .875, .28), (-1, 1, .875, 1, .5), (-1.25, -1, .25, .625, .28), (-.625, .625, 0, .5, -.24)),
    ((-1.375, 1.375, -.375, .75, ROOT), (-1.25, 1.25, .75, 1, .2), (-1, 1, -.25, .625, -.26), (-.75, .625, 0, .5, -.52)),
)
def field(depth):
    """For each small square: the height of its cut floor, or None where the rock is as it was."""
    cut = [[None] * N for _ in range(N)]
    for part in CUTS[:depth]:
        for x0, x1, y0, y1, z in part:
            for j in range(N):
                for i in range(N):
                    x, y = -HALF + (i + .5) * STEP, -HALF + (j + .5) * STEP
                    if x0 < x < x1 and y0 < y < y1 and z is not None: cut[j][i] = z
    return cut
def quarry_shape(depth): # depth 0 = only the bare ground
    if not depth: return shape_of([[None] * N for _ in range(N)], lambda x, y: 0)
    return shape_of(field(depth), lambda x, y: native(x, y, depth))
def shape_of(cut, high):
    """The faces of rock and floor: [(where, points)], where = floor, bench, wall, rock or yard, and the height of the lower side."""
    out = []; H = [[high(-HALF + i * STEP, -HALF + j * STEP) for i in range(N + 1)] for j in range(N + 1)]
    def P(i, j): # the outer edge of the yard is not straight
        x, y = -HALF + i * STEP, -HALF + j * STEP; g = lambda k: .025 + .11 * abs(noise.noise((k * .37, 3, i in (0, N))))
        return (x + g(j) if i == 0 else x - g(j + 40) if i == N else x), (y + g(i + 80) if j == 0 else y - g(i + 120) if j == N else y)
    def top(i, j): # heights of the four corners
        z = cut[j][i]; q = [H[j][i], H[j][i + 1], H[j + 1][i + 1], H[j + 1][i]]
        if z is not None: return [z] * 4 if z < .05 or min(q) > z else [ROOT] * 4
        return [ROOT] * 4 if min(q) < .05 else q
    for j in range(N):
        for i in range(N):
            z = top(i, j); q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; c = cut[j][i]
            kind = ('pit' if c < 0 else 'floor' if c < .05 or max(z) <= ROOT else 'bench') if c is not None else ('yard' if max(z) <= ROOT else 'rock')
            out.append((kind, [(*a, b) for a, b in zip(q, z)], min(z)))
            for di, dj, a, b, c0, c1 in ((1, 0, 1, 2, 0, 3), (0, 1, 3, 2, 0, 1)): # the wall between this square and the next one
                if i + di >= N or j + dj >= N: continue
                w = top(i + di, j + dj); lo = [z[a], z[b]], [w[c0], w[c1]]
                if all(abs(s - t) < 1e-6 for s, t in zip(*lo)): continue
                A, B = q[a], q[b]; mine = sum(lo[0]) > sum(lo[1]); hi_, lo_ = (lo if mine else lo[::-1]); face = [(*A, lo_[0]), (*B, lo_[1]), (*B, hi_[1]), (*A, hi_[0])]; n = (di, dj) if mine else (-di, -dj); worked = cut[j][i] is not None or cut[j + dj][i + di] is not None; out.append(('wall', face, min(lo_), n, worked))
    return out
def marks(m, rock, face, n, k): # what the tools or the ground left on a wall of one small square
    (ax, ay, z0), (bx, by, z1), (_, _, z2), (_, _, z3) = face; low, high = max(z0, z1), min(z2, z3); d = .004; tall = high - low
    if tall < .07: return
    at = lambda u, z: (ax + (bx - ax) * u + n[0] * d, ay + (by - ay) * u + n[1] * d, z); strip = lambda u0, v0, u1, v1, w, mt: m.add([at(u0, v0), at(u0 + w, v0), at(u1 + w, v1), at(u1, v1)], [(0, 1, 2, 3)], mt); flat = lambda v0, v1, mt: m.add([at(0, v0), at(1, v0), at(1, v1), at(0, v1)], [(0, 1, 2, 3)], mt)
    if rock == 'tuf': # rows of slanting strokes of the pick, and the holes that this stone has
        for _ in range(2): u, v = m.r.uniform(.05, .8), m.r.uniform(low + .02, high - .03); strip(u, v, u, v + .016, .13, 'tufD')
        v = low + .02 + .03 * (k % 2)
        while v + .07 < high: u = m.r.uniform(.1, .5); strip(u, v, u + .28, v + .075, .16, 'tufM'); v += .125
    if rock == 'san': # beds of sand on each other, everywhere at the same height
        v = -.5
        while v < high:
            a, b = max(low, v), min(high, v + .028); b > a and flat(a, b, 'sanM'); a, b = max(low, v + .075), min(high, v + .1); b > a and flat(a, b, 'sanT'); v += .125
    if rock in ('lim', 'mar') and k % 2 == 0: strip(0, low, 0, high, .1, rock + 'M') # clean cuts, one for each block
    if rock == 'mar' and k % 5 == 1 and tall > .15: strip(.2, low + .03, .75, high - .02, .13, 'marM') # a grey vein
def quarry_part(m, depth, rock, part):
    """part: floor = what lies flat and goes down, rock = what stands. In the game the crane and the men come between the two."""
    kinds = {'yard': ('yard', 'floor', 'pit', 'bench', 'rock'), 'floor': ('floor', 'pit'), 'rock': ('bench', 'rock')}[part]; k = 0
    for one in quarry_shape(depth):
        kind, pts, low, *n = one; k += 1
        if kind == 'wall':
            if (low < ROOT - .001) != (part == 'floor'): continue
            m.add(pts, [(0, 1, 2, 3)], rock + ('F' if n[1] else 'N')); n[1] and marks(m, rock, pts, n[0], round((pts[0][0] + pts[0][1]) / STEP)); continue
        if kind not in kinds: continue
        x, y = pts[0][:2]; h = [p[2] for p in pts]; steep = max(h) - min(h); green = noise.noise((x * 2.2, y * 2.2, 11))
        mt = {'yard': 'yardE', 'floor': rock + 'P', 'pit': rock + 'P', 'bench': rock + 'T'}.get(kind) or rock + 'T'
        m.add(pts, [(0, 1, 2), (0, 2, 3)], mt)
def cut_block(m, x, y, z, rock, w=.2, d=.15, h=.13, turn=0, seed=0):
    """One squared stone. Tufa has soft edges, sandstone its beds, limestone clean corners, marble a vein."""
    ox, oy, oz, r = m.off.x, m.off.y, m.off.z, m.rot; m.at(x, y, z, turn); a, b = w / 2, d / 2; F, T, M = (rock + q for q in 'FTM')
    if rock == 'tuf': c = .022; m.prism([(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)], 0, h - .018, F); m.box(-a + .02, -b + .02, h - .018, a - .02, b - .02, h, T); [m.add([(u, -b - .003, .025), (u + .014, -b - .003, .025), (u + .04, -b - .003, h - .035), (u + .026, -b - .003, h - .035)], [(0, 1, 2, 3)], M) for u in (-a + .03, -a + .1)]
    else: m.box(-a, -b, 0, a, b, h - .004, rock + 'L'); m.box(-a, -b, h - .004, a, b, h, F)
    if rock == 'san': [m.box(-a - .003, -b - .003, v, a + .003, b + .003, v + .018, q) for v, q in ((.028, M), (.078, T))]
    if rock == 'mar': m.add([(-a * .2, -b - .003, 0), (-a * .2 + .02, -b - .003, 0), (a * .45 + .02, -b - .003, h), (a * .45, -b - .003, h)], [(0, 1, 2, 3)], M)
    m.off.x, m.off.y, m.off.z, m.rot = ox, oy, oz, r
def wedges(m, x, y, z, rock, n=4): # a row of holes with wedges: here the next block comes loose
    for i in range(n): m.box(x + i * .085, y - .012, z, x + i * .085 + .03, y + .016, z + .003, rock + 'M'); m.box(x + i * .085 + .006, y - .006, z, x + i * .085 + .024, y + .01, z + .04, 'iron' if i % 2 else 'woodL')
def quarryyard(m, f, v): # the ground of the yard and what never changes: the same for all rocks and depths
    for kind, pts, *_ in quarry_shape(0):
        if kind == 'yard': m.add(pts, [(0, 1, 2, 3)], 'yardE')
    R = (.86, -1.36, 1.4, -.92); [m.pole(x, y, h, .022, 'wood') for x, h in ((R[0], .44), (R[2], .34)) for y in (R[1], R[3])] # a roof of boards for the smith, who sharpens the picks all day
    m.add([(R[0] - .07, R[1] - .07, .46), (R[2] + .07, R[1] - .07, .33), (R[2] + .07, R[3] + .07, .33), (R[0] - .07, R[3] + .07, .46), (R[0] - .07, R[1] - .07, .43), (R[2] + .07, R[1] - .07, .3), (R[2] + .07, R[3] + .07, .3), (R[0] - .07, R[3] + .07, .43)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'woodL')
    for i in range(1, 6): y = R[1] - .07 + i * (R[3] - R[1] + .14) / 6; m.add([(R[0] - .07, y, .463), (R[0] - .07, y + .01, .463), (R[2] + .07, y + .01, .333), (R[2] + .07, y, .333)], [(0, 1, 2, 3)], 'woodD')
    m.box(1.18, -1.14, 0, 1.36, -.98, .16, 'brick'); m.box(1.21, -1.12, .16, 1.33, -1.0, .165, 'soot'); m.cyl(1.0, -1.16, 0, .12, .05, None, 'bark', 9); m.box(.95, -1.19, .12, 1.05, -1.13, .16, 'iron') # hearth and anvil
    for x, y in ((-.42, -1.24), (.12, -1.24)): m.rod((x, y - .16, .035), (x, y + .16, .035), .028, None, 'wood', 7) # rollers where the blocks wait
def waste(m, depth, rock): # the heap at the corner, and chips where they cut
    big = (0, .13, .2, .27, .33)[depth] # what is of no use grows with the years: broken stone, and at last grass on it
    for hx, hy, q in ((-1.14, -1.1, 1), (-.9, -1.24, .62)):
        m.dome(hx, hy, 0, big * q, rock + 'N', .5, 11)
        for i in range(int(10 + 60 * big * q)): a, t = m.r.uniform(0, 6.3), m.r.uniform(.15, 1); e = big * q * t; w = m.r.uniform(.018, .036); m.at(hx + e * math.cos(a), hy + e * math.sin(a), max(.01, big * q * .5 * math.sqrt(1 - t * t)), a); m.box(-w, -w * .8, -.01, w, w * .8, w * 1.1, rock + 'FTL'[i % 3])
        m.at()
    if depth > 2: m.dome(-1.22, -1.05, big * .3, big * .5, 'sod', .5, 9); m.bush(-1.3, -.88, .07); m.bush(-1.32, -1.26, .06, ('oliveB', 'oliveA', 'leafA'))
    for i in range(5 + depth): x, y = m.r.uniform(-1.2, 1.2), m.r.uniform(-.95, -.4); m.box(x, y, ROOT, x + m.r.uniform(.02, .05), y + m.r.uniform(.02, .04), ROOT + m.r.uniform(.01, .03), rock + 'FT'[i % 2])
def quarryfloor(rock):
    def draw(m, f, v): quarry_part(m, f, rock, 'rock'); hill(m, f, rock); ghost(m); quarry_part(m, f, rock, 'floor'); waste(m, f, rock)
    return draw
def quarryrock(rock):
    def draw(m, f, v):
        quarry_part(m, f, rock, 'rock'); hill(m, f, rock); m.r.seed(5)
        for x, y, z, r in ((-1.34, 1.2, .02, .1), (1.3, 1.24, .02, .09), (.14, 1.44, .02, .07), (-1.4, .4, .02, .07), (1.4, .3, .02, .06)): m.bush(x, y, r, ('oliveB', 'oliveA', 'leafA'))
        z = (.3, .3, .28, .2)[f - 1]; x, y = ((-.2, .42), (-.1, .56), (-.6, .7), (.1, .84))[f - 1]; wedges(m, x, y, z, rock, 5)
        if f > 1: cut_block(m, x + .55, y + .05, z, rock)
        if f == 3: m.ladder((.8, .5, ROOT), (.8, .62, .3), .05, 3)
        if f == 4: m.ladder((-.3, .3, -.52), (-.3, .56, -.24), .05, 4)
    return draw
def quarrysod(m, f, v): quarry_part(m, f, 'lim', 'rock'); hill(m, f, 'lim'); m.cover(); hill(m, f, 'lim', True)
def quarryblocks(rock):
    def draw(m, f, v): # what waits for the ox cart: one or two blocks on the rollers
        for k in range(f): cut_block(m, -.15 + (k - (f - 1) / 2) * .5, -1.24, .06, rock, .4, .27, .24)
    return draw
# A crane that turns on its foot. Vitruvius knows such a one for ships (10.2.10); here a wheel in which two men walk pulls the rope.
MAST = (-.95, -.62)
def quarryload(rock): return lambda m, f, v: cut_block(m, 0, 0, 0, rock, .26, .19, .15, math.radians(20)) # what hangs in the crane: the game puts it into the ropes
def quarrycrane():
    def draw(m, f, v): # f: eight pictures, from over the pit to over the rollers, and the game goes there and back. The ropes are empty
        t = (f - 1) / 7; a = math.radians(62 - 106 * fade(t)); X, Y = MAST; c, s = math.cos(a), math.sin(a); at = lambda r, h, side=0: (X + c * r - s * side, Y + s * r + c * side, h)
        for q in range(4): b = q * math.pi / 2 + .5; m.rod((X + .3 * math.cos(b), Y + .3 * math.sin(b), .02), (X, Y, .62), .026, .022, 'woodD', 7)
        m.box(X - .3, Y - .035, 0, X + .3, Y + .035, .05, 'woodD'); m.box(X - .035, Y - .3, 0, X + .035, Y + .3, .05, 'woodD'); m.cyl(X, Y, 0, 1.24, .042, .034, 'wood', 9); m.cyl(X, Y, .6, .66, .062, None, 'iron', 10)
        J = at(1.02, 1.52)
        # The hoisting rope runs between two cheeks. Keep its centre and
        # the separate suspended block on the original arc.
        for side in (-1, 1):
            m.rod(at(1.02,1.493,side*.018),at(1.02,1.493,side*.059),.064,None,'woodD',10)
            m.rod(at(1.02,1.493,side*.059),at(1.02,1.493,side*.071),.031,None,'cut',8)
            m.rod(at(-.36,.42,side*.058),at(-.36,.42,side*.105),.058,None,'bronzeL',8)
        for w in (-.05, .05): m.rod(at(.0, .72, w), at(1.02, 1.52, w * .4), .026, .02, 'wood', 7)
        for q in (.3, .55, .8): m.rod(at(1.02 * q, .72 + .8 * q, -.05), at(1.02 * q, .72 + .8 * q, .05), .013, None, 'woodD', 5)
        m.rod(at(0, 1.24), at(.96, 1.5), .008, None, 'rope', 4); m.rod(at(0, 1.24), at(-.34, .72), .008, None, 'rope', 4); m.rod(at(0, .7), at(-.4, .7), .026, None, 'wood', 7)
        W = lambda g, side, r=.25: at(-.36 + r * math.cos(g), .42 + r * math.sin(g), side); n = 12; spin = f * math.pi / 12
        for i in range(n):
            g, h = i * math.tau / n + spin, (i + 1) * math.tau / n + spin
            for side in (-.07, .07): m.rod(W(g, side), W(h, side), .015, None, 'woodL', 5)
            m.rod(W(g, -.07), W(g, .07), .01, None, 'wood', 4)
        for i in range(3): [m.rod(W(i * math.pi / 3 + spin, side), W(i * math.pi / 3 + spin + math.pi, side), .01, None, 'wood', 4) for side in (-.07, .07)]
        m.rod(at(-.36, .42, -.11), at(-.36, .42, .11), .02, None, 'woodD', 6); m.rod(at(-.36, .42, .09), at(-.36, .72, .03), .018, None, 'wood', 5); m.rod(at(-.36, .42, -.09), at(-.36, .72, -.03), .018, None, 'wood', 5); m.rod(at(-.3, .64), J, .007, None, 'rope', 4)
        lift = .34 + .4 * math.sin(math.pi * t); x, y, _ = J; m.rod(J, (x, y, lift + .3), .008, None, 'rope', 4); m.box(x - .03, y - .03, 1.42, x + .03, y + .03, 1.52, 'woodD'); m.box(x - .025, y - .025, lift + .3, x + .025, y + .025, lift + .37, 'iron')
        [m.rod((x, y, lift + .31), (x + p, y + q, lift + .13), .006, None, 'rope', 4) for p in (-.11, .11) for q in (-.075, .075)]
    return draw

# ==== the stone bridge ====
# Its parts are those of bridges.py: a bay of 1, 2 or 3 tiles is one arch, and each tile brings its piece of it. z = 0 is the top of
# the way. The part is cut along the line, as in aqueduct.py: variant 0 is the half at -x and 1 the half at +x, because boats
# pass between the two. Two carts pass each other, so it is as wide as the street.
WIDTH, PIER, CROWN = .49, .17, .17 # half of the way, half of a pier along the way, the stone above the top of an arch
def arch_of(f, lift):
    """Where the middle of the arch lies from the middle of this tile, its half span, its rise, and the height of its feet."""
    span = {1: .5, 2: 1, 3: 1.5, 4: 1.5}[f] - PIER; mid = {1: 0, 2: .5, 3: 1, 4: 0}[f]; rise = min(span, lift * LEVEL - CROWN - .06); return mid, span, rise, -CROWN - rise
def soffit(y, f, lift):
    mid, span, rise, foot = arch_of(f, lift); t = (y - mid) / span; return None if abs(t) >= 1 else foot + rise * math.sqrt(1 - t * t)
def half_box(m, side, x0, x1, y0, y1, z0, z1, mt): m.box(side * x0, y0, z0, side * x1, y1, z1, mt)
def stonearch(lift, has_arch=True):
    def draw(m, f, v): # f: 1 to 4 as in bridges.py. v: the half. Without its arch only the pier stands in the water
        side = 1 if v else -1; bottom = -lift * LEVEL; mid, span, rise, foot = arch_of(f, lift); Y = [-.5 + i / 20 for i in range(21)]; edge = [y for y in (mid - span, mid + span) if -.5 < y < .5]; Y = sorted(set([round(y, 4) for y in Y + edge])); W = WIDTH
        for a, b in zip(Y, Y[1:]) if has_arch else ():
            c = (a + b) / 2; za, zb = (soffit(q, f, lift) if soffit(c, f, lift) is not None else None for q in (a, b)); open_ = soffit(c, f, lift) is not None; za, zb = (foot if z is None else z for z in (za, zb)) if open_ else (bottom, bottom)
            q = [(side * W, a, za), (side * W, b, zb), (side * W, b, -.05), (side * W, a, -.05)]; m.add(q, [(0, 1, 2, 3) if side > 0 else (3, 2, 1, 0)], 'ashl')
            if open_: m.add([(0, a, za), (0, b, zb), (side * W, b, zb), (side * W, a, za)], [(0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)], 'ashD')
            m.add([(0, a, -.05), (0, b, -.05), (0, b, -.049), (0, a, -.049)], [(0, 1, 2, 3)], 'ashD')
        n = max(5, round(math.pi * span / .115)); O = .13 # the ring of wedge stones stands a little before the wall
        for i in range(n) if has_arch else ():
            g, h = math.pi * i / n + .012 / span, math.pi * (i + 1) / n - .012 / span; pt = lambda t, k: (mid + (span + k) * math.cos(t), foot + (rise + k) * math.sin(t)); q = [pt(g, 0), pt(h, 0), pt(h, O), pt(g, O)]; c = sum(p[0] for p in q) / 4
            if not -.5 <= c <= .5: continue
            q = [(max(-.5, min(.5, y)), z) for y, z in q]; m.add([(side * (W - .02), y, z) for y, z in q] + [(side * (W + .016), y, z) for y, z in q], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'ring')
        for s in (-1, 1): # the pier at the end of the bay, with a cutwater up the stream and down it
            y = mid + s * (span + PIER)
            if abs(y) > .501 or lift < 2 and f == 1 and False: continue
            y = max(-.5, min(.5, y))
            inner = y - s * PIER
            if has_arch:
                m.add([(0, inner, bottom), (side * W, inner, bottom), (side * W, inner, foot), (0, inner, foot)], [(0, 1, 2, 3)], 'ashD')
            else:
                # The cap is the only top face. Two flush faces turn black in Cycles.
                half_box(m, side, 0, W, min(y, inner), max(y, inner), bottom, foot-.05, 'ashl')
            # The bearing just above the waterline still holds some moisture.
            low_cap = not has_arch and foot-bottom < .1
            left, right = sorted((y, inner-s*.012))
            if low_cap:
                # The cutwater sheds spray over the bearing. Only the raised
                # lip dries between waves. Keep a single top face on each slab.
                lip = inner+s*.032
                half_box(m, side, 0, W+.02, left, right, foot-.05, foot-.014, 'ringDamp')
                half_box(m, side, 0, W+.02, inner-s*.012, lip, foot-.014, foot, 'ringDamp')
                half_box(m, side, 0, W+.02, lip, y, foot-.014, foot-.003, 'wetS')
            else:
                half_box(m, side, 0, W+.02, left, right, foot-.05, foot, 'ring')
            top = bottom + .5 * lift; P = [(side * W, inner), (side * W, y), (side * (W + .2), y)]; m.prism(P if side * s < 0 else P[::-1], bottom, top, 'ashl'); m.add([(side * W, inner, top), (side * W, y, top), (side * (W + .2), y, top), (side * W, y, top + .13)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], 'ring')
            crossing.breakwater(m, side, y, inner, bottom, top, W)
            rim = [(p*1.006, q+s*.004) for p, q in (P if side*s < 0 else P[::-1])]
            m.prism(rim, bottom-.004, bottom+.07, 'wetS')
            # A low pier can have just .06 of stone above water. Leave the
            # bearing exposed so the arch will sit on stone, above the damp.
            damp = foot-.024 if low_cap else bottom+.071
            half_box(m, side, 0, W+.004, min(y+s*.003, inner-s*.006),
                     max(y+s*.003, inner-s*.006), bottom-.005, damp, 'wetS')
            # The first pier can stand on its own. Close the otherwise open
            # end of the masonry where the next bay will eventually meet it.
            if has_arch:
                half_box(m, side, 0, W+.003, y-s*.013, y+s*.001, bottom, -.05, 'ashl')
            for i in range(1, 4*lift):
                h = bottom+i*.121
                m.rod((side*(W+.002), inner, h), (side*(W+.202), y, h), .006, None, 'travS', 5)
            m.rod((side*(W+.006), inner, bottom+.082), (side*(W+.206), y, bottom+.082), .012, None, 'wetLime', 5)
        if not has_arch: return
        crossing.stone_arch(m, side, W, mid, span, rise, foot)
        half_box(m, side, W - .02, W + .035, -.5, .5, -.075, -.03, 'ring')
        for y in (-.38, -.125, .124, .37):
            half_box(m, side, W-.013, W+.036, y, y+.013, -.077, -.029, 'travS')
    return draw
def road(m, side): # large flat stones, as in a street of the best kind
    m.r.seed(11 + side); y = -.5; k = 0
    m.box(0, -.5, -.03, side * WIDTH, .5, -.008, 'joint')
    while y < .499:
        d = min(.5 - y, m.r.uniform(.14, .2)); d = .5 - y if .5 - y - d < .08 else d; x = 0
        while x < WIDTH - .08: w = min(WIDTH - .07 - x, m.r.uniform(.14, .22)); w = WIDTH - .07 - x if WIDTH - .07 - x - w < .06 else w; m.box(side * (x + .005), y + .005, -.012, side * (x + w - .005), y + d - .005, m.r.uniform(-.004, .003), m.r.choice(('ashl2', 'ashl2', 'ashl3'))); x += w
        y += d
S.update({'ashl2': ('#bcb5a5', '#aea797', 6, ''), 'ashl3': ('#a39d90', '#969083', 6, '')})
def stonedeck(m, f, v):
    crossing.paving(m, lambda y: 0)
    m.box(-WIDTH, -.5, -.05, WIDTH, .5, -.03, 'ashl'); road(m, -1); road(m, 1) # lies over boats and over both halves of an arch
    for x in (-.255, .255):
        for i in range(5):
            y = -.459+.196*i
            m.rod((x, y, -.002), (x+.016, y+.113, -.002), .009, None, 'travS', 5)
def stonewall(m, f, v): # the wall at the edge of the way, one tile. v: 0 at +x, 1 at -x, as the rails
    x = WIDTH - .03 if v == 0 else -WIDTH + .03; m.box(x - .04, -.5, -.03, x + .04, .5, .15, 'ashl'); [m.box(x - .052, -.5 + k * .25 + .004, .15, x + .052, -.25 + k * .25 - .004, .185, 'ring') for k in range(4)]
    for k in range(1, 4):
        y = -.5+k*.25
        m.box(x-.041, y-.006, .01, x+.041, y+.006, .15, 'joint')
    crossing.parapet(m, x, lambda y: 0)
    detail.chip(m, x, -.247, .185, .038)
    for s in (-1, 1):
        m.box(x+s*.04, -.134, .066, x+s*.043, -.104, .152, 'wetLime')
def stoneramp(m, f, v): # from the bank up to the way: one level on one tile. f: 1 the slope, 2 a level of wall and earth below a slope. The water is at -y
    L = LEVEL; W = WIDTH; top = lambda y: L * (.5 - y)
    if f == 2:
        m.box(-W, -.5, 0, W, .5, L, 'ashl')
        for side in (-1, 1):
            for i in range(1, 6):
                for j in range(3):
                    a = -.396+.31*j+.129*(i%2)
                    half_box(m, side, W, W+.006, a, a+.014, i*.12-.114, i*.12, 'travS')
                half_box(m, side, W, W+.005, -.5, .5, i*.12, i*.12+.009, 'travS')
            half_box(m, side, W, W+.008, -.5, .5, .032, .072, 'wetS')
        return
    m.add([(x, y, z) for x in (-W, W) for y, z in ((-.5, 0), (.5, 0), (.5, .001), (-.5, L - .03))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 4, 7, 3), (2, 3, 7, 6)], 'ashl'); m.r.seed(17); y = -.5
    P = lambda x0, x1, y0, y1, u, mt: m.add([(x, q, top(q) + h) for q in (y0, y1) for x in (x0, x1) for h in (-.02, u)], BOX, mt); P(-W, W, -.5, .5, -.006, 'joint')
    while y < .499:
        d = min(.5 - y, m.r.uniform(.14, .2)); d = .5 - y if .5 - y - d < .08 else d; x = -W + .07
        while x < W - .08: w = min(W - .07 - x, m.r.uniform(.14, .22)); w = W - .07 - x if W - .07 - x - w < .06 else w; P(x + .005, x + w - .005, y + .005, y + d - .005, m.r.uniform(-.004, .003), m.r.choice(('ashl2', 'ashl2', 'ashl3'))); x += w
        y += d
    crossing.paving(m, top)
    for x in (-.252, .252):
        for k in range(4):
            a = -.46+k*.241
            m.rod((x, a, top(a)), (x+.01, a+.173, top(a+.173)), .008, None, 'travS', 5)
def stonerampwall(m, f, v): # the wall along the slope
    x = (WIDTH - .03) * (1 - 2 * v); L = LEVEL; Z = lambda y: L * (.5 - y); m.add([(x + a * .04, y, Z(y) + h) for y in (-.5, .5) for a in (-1, 1) for h in (-.03, .15)], BOX, 'ashl')
    for k in range(4): a, b = -.5 + k * .25 + .004, -.25 + k * .25 - .004; m.add([(x + q * .052, y, Z(y) + h) for y in (a, b) for q in (-1, 1) for h in (.15, .185)], BOX, 'ring')
    for k in range(1, 4):
        y = -.5+k*.25
        m.box(x-.043, y-.006, Z(y), x+.043, y+.006, Z(y)+.15, 'joint')
    crossing.parapet(m, x, Z)
    detail.chip(m, x, -.246, Z(-.246)+.185, .032)
def centring(lift):
    def draw(m, f, v): # the wooden form on which an arch is laid. It rests on stones that stand out of the piers. v: the half
        side = 1 if v else -1; mid, span, rise, foot = arch_of(f, lift); n = 10; pt = lambda t, k=0: (mid + (span - .02 - k) * math.cos(t), foot + (rise - .02 - k) * math.sin(t))
        for x in (.42,): # the outer frame of each half. The boards hide all that is between
            X = side * x
            for i in range(n):
                (a, b), (c, d) = pt(math.pi * i / n, .03), pt(math.pi * (i + 1) / n, .03)
                if -.479 < a < .479:
                    m.rod((X-.03, a, b), (X+.03, a, b), .014, None, 'iron', 6)
                if -.5 <= (a + c) / 2 <= .5: beam(m, X, a, b, c, d, .04, .055, 'cent')
            clip = lambda y: max(-.5, min(.5, y)); L, R = clip(mid - span + .02), clip(mid + span - .02); R > L and beam(m, X, L, foot + .03, R, foot + .03, .05, .06, 'centD')
            for t in (.25, .5, .75): # posts from the tie beam to the ring
                y, z = pt(math.pi * t, .05)
                if -.5 <= y <= .5 and z - foot > .12: beam(m, X, y, foot + .05, y + .0001, z, .035, .04, 'cent')
                if -.486 < y < .486 and z-foot > .12:
                    detail.lash(m, X, y, foot+.075, .032)
                    m.rod((X-.035, y, z-.016), (X+.035, y, z-.016), .016, None, 'cut', 6)
                    a = max(-.48, min(.48, y-.211))
                    if y-a > .08: m.rod((X, a, foot+.065), (X, y, z-.063), .016, None, 'woodN', 6)
        for i in range(round(math.pi * span / .1)): # boards across, on which the stones lie
            (a, b) = pt(math.pi * (i + .5) / round(math.pi * span / .1), -.005)
            if -.5 <= a <= .5: m.box(0, a - .038, b - .012, side * WIDTH, a + .038, b + .006, 'woodL' if i % 2 else 'cent')
    return draw

# ==== the bank by itself: one tile, before the quarry comes and after it is gone ====
# Its parts, as in HILL, by picture and variant: broad and low, so that it is a piece of the hill and no pillar
PEAKS = {(1, 0): ((-.12, .16, .36, .24, .42, 21), (.24, .08, .22, .28, .26, 24), (-.06, -.16, .3, .18, .17, 27)), (1, 1): ((.12, .2, .36, .22, .34, 31), (-.24, .04, .24, .28, .24, 34), (.16, -.14, .24, .18, .15, 37)), (2, 0): ((0, .22, .4, .22, .36, 22),), (3, 0): ((0, .22, .4, .22, .2, 22),)}
PEAKS |= {(f, 1): PEAKS[f, 0] for f in (2, 3)}
def bank_keep(f): return (lambda x, y, z: (x, y, z, False)) if f == 1 else lambda x, y, z: (x, .06, z, True) if y < .06 else (x, y, z, False)
def banksod(m, f, v): bank('lim')(m, f, v); m.cover(); [sod(m, *p, bank_keep(f), n) for *p, n in PEAKS[f, v]]
def bank(rock): # f: 1 as it was, 2 cut, 3 bare for ever, and green comes back
    def draw(m, f, v):
        for *p, n in PEAKS[f, v]: cliff(m, *p, rock, bank_keep(f), n)
        if f > 1:
            m.r.seed(4)
            m.prism([(-.42, -.3), (-.1, -.38), (.3, -.34), (.43, -.1), (.4, .1), (-.4, .1)], 0, .012, rock + 'P')
            for x0, x1, y0, z in ((-.34, .3, -.1, .1), (-.2, .3, -.02, .2)) if f == 2 else ((-.3, .24, -.06, .07),): m.box(x0, y0, 0, x1, .08, z, rock + 'F'); [marks(m, rock, [(x0 + (x1 - x0) * q / 4, y0, 0), (x0 + (x1 - x0) * (q + 1) / 4, y0, 0), (x0 + (x1 - x0) * (q + 1) / 4, y0, z), (x0 + (x1 - x0) * q / 4, y0, z)], (0, -1), q) for q in range(4)]
            for _ in range(7): x, y = m.r.uniform(-.36, .36), m.r.uniform(-.32, -.12); m.box(x, y, 0, x + .05, y + .035, .03, rock + 'FL'[_ % 2])
        m.bush(-.38, .3, .06, ('oliveB', 'oliveA', 'leafA'))
        if f == 3: m.bush(.2, -.16, .07); m.bush(-.24, -.02, .06, ('oliveB', 'oliveA', 'leafA')); blades(m, -.05, -.26, .12, 9, ('bladeA', 'hayL')); blades(m, .32, .02, .1, 7, ('bladeA', 'hayA')); blades(m, -.3, -.2, .1, 7, ('bladeA', 'bladeL'))
    return draw
def quarryturf(m, f, v): # grass that comes back in an empty quarry, on the yard and on the steps, in grey like sod(). 1 thin, 2 almost everywhere
    quarryyard(m, 1, 0); quarry_part(m, 4, 'tuf', 'rock'); hill(m, 4, 'tuf'); quarry_part(m, 4, 'tuf', 'floor'); m.cover(); r = random.Random(31); F = field(4); k = 60; w = 2.86 / k; least = (.57, .36)[f - 1]
    X = [[(-1.43 + i * w + r.uniform(-.3, .3) * w * (0 < i < k), -1.43 + j * w + r.uniform(-.3, .3) * w * (0 < j < k)) for i in range(k + 1)] for j in range(k + 1)]
    def height(x, y): i, j = min(N - 1, max(0, int((x + HALF) / STEP))), min(N - 1, max(0, int((y + HALF) / STEP))); z = F[j][i]; return ROOT if z is None else z
    for j in range(k):
        for i in range(k):
            q = [X[j][i], X[j][i + 1], X[j + 1][i + 1], X[j + 1][i]]; Z = [height(*p) for p in q]; x, y = q[0]
            if max(Z) != min(Z) or Z[0] < -.3: continue # no grass on an edge, and none in the deepest pit
            n = .5 + .5 * noise.noise((x * 2.1, y * 2.1, 4)) + .16 * noise.noise((x * 7, y * 7, 9)) + .07 * noise.noise((x * 19, y * 19, 2)); n += .1 * (abs(x) > 1.1 or y < -1.1) # it comes from the sides
            if n < least: continue
            m.add([(a, b, z + .006) for (a, b), z in zip(q, Z)], [(0, 1, 2, 3)], 'sodG')
            if r.random() < .3: a, b = r.uniform(x, x + w), r.uniform(y, y + w); h = r.uniform(.03, .06); m.add([(a - .009, b, Z[0]), (a + .009, b, Z[0]), (a + r.uniform(-.02, .02), b - .004, Z[0] + h)], [(0, 1, 2)], 'sodG')
def quarrygreen(m, f, v): # lies on the fourth depth of any rock, when it is empty. 1 the first grass, 2 after more years: bushes, a young fig, rain water in the pit
    quarry_part(m, 4, 'tuf', 'rock'); hill(m, 4, 'tuf'); quarry_part(m, 4, 'tuf', 'floor'); m.cover(); m.r.seed(9); low = [c for c in CUTS[3]]
    spots = ((-1.2, .1, ROOT), (-.9, .92, .2), (.4, .94, .2), (1.1, .5, ROOT), (-.4, -.7, ROOT), (.6, -.55, ROOT), (.8, .3, -.26), (-.88, .3, -.26), (-1.15, -.4, ROOT), (1.2, -.3, ROOT), (.1, .92, .2))
    for k, (x, y, z) in enumerate(spots):
        ox, oy, oz = m.off; m.at(0, 0, z); blades(m, x, y, .1 + .04 * f, 9 + 4 * f, ('bladeA', 'bladeL', 'hayL') if k % 3 else ('hayA', 'hayL', 'bladeA')); f == 2 and k % 2 == 0 and m.bush(x + .1, y + .02, .07 + .02 * (k % 3), ('oliveB', 'oliveA', 'leafA') if k % 4 else ('leafB', 'leafA', 'leafC')); m.at(ox, oy, oz)
    if f == 2:
        m.box(-.74, .01, -.5, .615, .49, -.44, 'pondS'); m.at(-.95, .72, ROOT); m.rod((0, 0, 0), (.04, .02, .3), .022, .014, 'bark', 6); m.rod((.03, .01, .2), (-.1, .04, .36), .014, .008, 'bark', 5); m.leaves(.05, .02, .42, .17, ('leafB', 'leafA', 'leafC'), .8, 60, .06); m.leaves(-.1, .05, .4, .1, ('leafB', 'leafA', 'leafC'), .8, 36, .055); m.at()
S.update({'pondS': ('#5c8d95', '#548590', 5, '')})

# ==== blocks in a store, on a cart and beside a building ====
def store_stone(rock):
    def draw(m, f, v): town.store_hall(m, 0); m.cover('shade'); m.r.seed(f * 3 + v); stack(m, rock, f, town.PADS[v]) # v = the place in the yard: the places 3 to 5 of a store
    return draw
def stack(m, rock, f, x0): # f = a third, two thirds, full. Two beams keep the blocks off the ground
    m.box(x0 - .36, -1.13, .03, x0 + .36, -1.09, .055, 'woodD'); m.box(x0 - .36, -.62, .03, x0 + .36, -.58, .055, 'woodD'); r = m.r
    for j in range(f):
        for x in (-.19, .19): cut_block(m, x0 + x + r.uniform(-.01, .01), -1.02 + j * .24, .05, rock, .35, .21, .16, r.uniform(-.04, .04))
    for j in range(f - 1): cut_block(m, x0 - .17 + .34 * (j % 2), -.9 + j * .24, .21, rock, .34, .2, .155, r.uniform(-.07, .07))
def heap(rock):
    def draw(m, f, v):
        blocks = ((0, 0, 0), (-.1, .16, 0), (.0, .08, .115))[:f]
        top = max(blocks, key=lambda block: block[2])
        for x, y, z in blocks:
            cut_block(m, x, y, z, rock, .22, .15, .115, .78)
            m.at(x, y, z, .78)
            detail.chip(m, .047, -.075, .115, .023, rock+'M')
            if (x, y, z) == top:
                # The mason marks a right angle on the top block.
                m.box(-.07, -.049, .115, .049, -.034, .118, 'trim')
                m.box(-.07, -.04, .115, -.056, .045, .118, 'trim')
            m.at()
    return draw
def oxload(rock): # on the bed of the ox cart, see animals.py
    def draw(m, p): oxcart(m, 0); m.cover(); [m.box(-.19, y, .335, .19, y + .045, .36, 'woodD') for y in (.32, .68)]; q = Holder(m); cut_block(q, 0, .53, .36, rock, .31, .52, .24); [m.box(x - .008, .27, .36, x + .008, .79, .612, 'rope') for x in ()]; [m.box(-.165, y - .008, .355, .165, y + .008, .608, 'rope') for y in (.4, .66)]
    return draw
class Holder: # cut_block turns its model by itself, and a figure has no place of its own
    def __init__(q, m): q.m = m; q.off = Vector((0, 0, 0)); q.rot = 0
    def __getattr__(q, n): return getattr(q.m, n)
    def at(q, x=0, y=0, z=0, rot=0): q.x, q.y, q.z = x, y, z; q.off = Vector((x, y, z)); return q
    def move(q, vs): return [(x + q.x, y + q.y, z + q.z) for x, y, z in vs]
    def add(q, vs, fs, mt): q.m.add(q.move(vs), fs, mt)
    def box(q, x0, y0, z0, x1, y1, z1, mt): q.m.box(x0 + q.x, y0 + q.y, z0 + q.z, x1 + q.x, y1 + q.y, z1 + q.z, mt)
    def prism(q, pts, z0, z1, mt): q.m.prism([(x + q.x, y + q.y) for x, y in pts], z0 + q.z, z1 + q.z, mt)
FIGURES = {'oxload_grain': lambda m, p: oxgrain(m), **{f'oxload_stone{k}': oxload(r) for k, r in enumerate(ROCKS)}}
FRAMES = {n: 1 for n in FIGURES}

# ==== the memorial of dressed stone. The rules do not use it now, so it is not in MODELS: a name that one can read from the far side of the square ====
def memorial(rock):
    F, T, M = rock + 'F', rock + 'T', rock + 'M'
    def draw(m, f, v):
        m.box(-.34, -.3, 0, .34, .3, .05, rock + 'L'); m.box(-.28, -.22, .05, .28, .22, .11, F); m.box(-.22, -.13, .11, .22, .13, .84, F); m.box(-.25, -.16, .11, .25, .16, .17, T); m.box(-.26, -.17, .82, .26, .17, .87, T)
        m.add([(-.27, y, .87) for y in (-.17, .17)] + [(.27, y, .87) for y in (-.17, .17)] + [(0, y, 1.03) for y in (-.17, .17)], [(0, 2, 4), (3, 1, 5), (0, 4, 5, 1), (2, 3, 5, 4)], T); [m.ball(x, 0, .91, .05, F, 1, 9) for x in (-.24, .24)]
        for s in (-1, 1): # on both faces a frame, a wreath and lines of letters with red in them
            y = s * .131; m.box(-.175, y, .2, .175, y + s * .008, .79, T); m.box(-.155, y + s * .008, .22, .155, y + s * .01, .77, F)
            for k, w in enumerate((.26, .22, .26, .16)): [m.box(-w / 2 + q * .036, y + s * .01, .53 - k * .085, -w / 2 + q * .036 + .02, y + s * .014, .57 - k * .085, 'stuccoR' if k == 0 else M) for q in range(int(w / .036))]
            [m.ball(.075 * math.cos(q * .57), y + s * .014, .69 + .055 * math.sin(q * .57), .018, 'leafB' if q % 2 else 'leafA', 1, 6) for q in range(11)]
        blades(m, -.33, -.26, .07, 5, ('bladeA', 'bladeL')); m.turn(.26, -.27, .05, [(.035, 0), (.055, .05), (.045, .06)], 'clay', 9); m.leaves(.26, -.27, .14, .045, ('leafA', 'leafC', 'flowerW'), .9, 14, .03)
    return draw

# ==== the stone aqueduct: the parts of aqueduct.py in dressed stone. The channel on top stays the same, so both join ====
S.update({'sqA': ('#cdc1a6', '#c2b597', 4, 'calm'), 'sqD': ('#b9ad93', '#ada187', 4, 'calm'), 'sqR': ('#dbd0b6', '#d0c4a8', 6, ''), 'sqS': ('#bfb398', '#b3a78b', 6, '')})
# The replacement corner has a clean handle on the inspection hatch.
DRESS = {'aqA': 'sqA', 'aqD': 'sqD', 'ringA': 'sqR', 'ringB': 'sqS', 'verdigris': 'bronze'}
def dressed(part, foot=False):
    def draw(m, f, v):
        if foot:
            s = aqueduct.HALVES[v]
            for x, w in ((-.5, 1), (.5, -1)):
                m.box(x, 0, -.02, x + w * (aqueduct.PIER + .07), s * .4, .07, 'sqR'); m.box(x, 0, .07, x + w * (aqueduct.PIER + .04), s * .36, .15, 'sqA')
                for i in range(3):
                    a = x+w*.163
                    m.box(a, s*(.072+.102*i), .078, a+w*.009, s*(.083+.102*i), .15, 'sqD')
                m.box(x+w*.053, s*.034, .149, x+w*.081, s*.298, .155, 'sqD')
                m.box(x+w*.037, s*.248, .155, x+w*.099, s*.281, .163, 'bronze')
                m.box(x, s*.357, .093, x+w*.162, s*.365, .114, 'wetLime')
                if f == 2: a = x + w * (aqueduct.PIER + .04); m.prism([(x, s * .36), (a, s * .36), (x, s * .56)][::1 if w * s > 0 else -1], -.02, .28, 'sqA'); m.box(x, 0, -.03, x + w * (aqueduct.PIER + .076), s * .406, .03, 'wetS')
            return
        part(m, f, v); m.p = {DRESS.get(k, k): q for k, q in m.p.items()}
    return draw

# name: (function, size in tiles, stages, variants). The large size gives room for what goes down to the water.
MODELS = {
    **{f'stonebank{k}': (bank(r), 1, [1, 2, 3], 2) for k, r in enumerate(ROCKS)}, 'quarrygreen': (quarrygreen, 3, [1, 2], 1), 'quarryturf': (quarryturf, 3, [1, 2], 1), 'quarrysod': (quarrysod, 3, [1, 2, 3, 4], 1), 'banksod': (banksod, 1, [1, 2, 3], 2),
    **{f'store_stone{k}': (store_stone(r), 3, [1, 2, 3], 3) for k, r in enumerate(ROCKS)}, **{f'pile_stone{k}': (heap(r), 1, [1, 2, 3], 1) for k, r in enumerate(ROCKS)},
    'saqtop': (dressed(aqueduct.aqtop), 1, [1], 2), 'saqlow': (dressed(aqueduct.aqlow), 1, [1], 2), 'saqpier': (dressed(aqueduct.aqpier), 1, [1, 2], 2), 'saqfoot': (dressed(None, True), 1, [1, 2], 2), 'saqbend': (dressed(aqueduct.aqbend), 1, [1, 2, 3], 1),
    **{f'quarryfloor{k}': (quarryfloor(r), 3, [1, 2, 3, 4], 1) for k, r in enumerate(ROCKS)}, **{f'quarryrock{k}': (quarryrock(r), 3, [1, 2, 3, 4], 1) for k, r in enumerate(ROCKS)},
    **{f'quarryblocks{k}': (quarryblocks(r), 3, [1, 2], 1) for k, r in enumerate(ROCKS)}, **{f'quarryload{k}': (quarryload(r), 1, [1], 1) for k, r in enumerate(ROCKS)}, 'quarrycrane': (quarrycrane(), 3, [1, 2, 3, 4, 5, 6, 7, 8], 1), 'quarryyard': (quarryyard, 3, [1], 1),
    'stonelow': (stonearch(1), 5, [1, 2], 2), 'stonehigh': (stonearch(2), 5, [1, 2, 3, 4], 2), 'stonepier': (stonearch(2, False), 5, [1, 2, 3, 4], 2), 'stonepierlow': (stonearch(1, False), 5, [1, 2], 2), 'stonedeck': (stonedeck, 3, [1], 1), 'stonewall': (stonewall, 3, [1], 2), 'stoneramp': (stoneramp, 3, [1, 2], 1), 'stonerampwall': (stonerampwall, 3, [1], 2), 'centrehigh': (centring(2), 5, [1, 2, 3, 4], 2),
}
NO_SHADE = {k for k in MODELS if k.startswith(('stonelow', 'stonehigh', 'stonepier', 'stonedeck', 'stonewall', 'stoneramp', 'centre', 'quarryload', 'quarryyard', 'quarryturf', 'saq')) or re.match(r'quarry(floor|rock|blocks)[123]', k) or re.match('quarryfloor0', k)} # one rock gives the shade for all
ONE_SIDE = {k for k in MODELS if k.startswith(('stonebank', 'pile_stone', 'banksod'))}
TWO_SIDES = {'saqtop', 'saqlow', 'saqpier', 'saqfoot'}

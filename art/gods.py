# The temples of eight gods. The temple of Ceres in works.py is their measure and stays as it is.
#
# No signs on the roof and no colour for a god. One knows a temple by its plan, by its rite and by the gifts of its people, see
# docs/review/24-temples-without-cliches.md:
# Jupiter   5 x 5  a wide Capitolium: high stairs, three doors, a deep porch. The rain stone, bronze tablets, a team of horses
# Minerva   4 x 4  the hall of the craftsmen: a high room between two open porches full of work. Loom, olive tree, shelves of pots
# Venus     4 x 4  a small temple in a walled garden: a vine pergola, myrtles in pots, roses, a long basin
# Mercury   2 x 2  a shrine over shops. Painted notices on the wall, a basin where merchants sprinkle their goods
# Vulcan    3 x 3  a walled yard with one fire in a horseshoe altar, a small sooty shrine, a tree burnt on one side
# Diana     4 x 4  a low shrine with wooden posts among holm oaks, a pool with torches, ribbons in the branches
# Hercules  3 x 3  a round temple at the cattle track, his great altar of rough stone, a cauldron, a stall and a long table
# Portunus  3 x 3  a closed box on a high podium at the quay, half columns, tall shut doors, a barge that lies upside down
#
# All roofs reach far over the walls. roof_steps.py says in which clay of the town each one lies.
#
# f = the stage: 1 an altar on paved ground, 2 walls in scaffolds, 3 the roof is on, 4 open. To save pictures many share the first two:
#   stage 1  godsite<size> with godaltar_<name> on it, for all
#   stage 2  godsite<size> with godaltar_<name> on it for Jupiter, Minerva, Venus, Mercury and Portunus; Diana, Hercules and Vulcan have their own
# The feast day is a small layer that lies exactly on stage 4.
# art/god_points.py writes for the game where smoke rises and where lamps and fires burn.
import math
from contextlib import contextmanager
from random import Random
from mathutils import Vector
import building
import elite
import plants
import public_life as life
import roof_families as families
import detail_fittings as detail
import yard_tools as tools
from beauty import flame, on_ball
from kit import S
from sites import basket, blocks, bricks, ladder, lime_pit, logs, spade, rough_wall, scaffold, stones, tiles
from woodland import bough, spray
from works import brazier, crane, swag

S.update({
    'godGold': ('#d9ab43', '#c0923a', 8, ''), 'godBronze': ('#80633a', '#6b5130', 8, ''), 'godBronzeD': ('#4f3c26', '#40301f', 8, ''), 'godTablet': ('#6d8f78', '#557463', 8, ''),
    'godRain': ('#5f5a57', '#46423f', 8, ''), 'godWet': ('#8f8268', '#7b6f59', 6, ''), 'godTrod': ('#a98a62', '#927551', 9, ''), 'godScorch': ('#7d6c58', '#645645', 8, ''), 'godAsh': ('#5e5349', '#4a4039', 9, ''),
    'godTufa': ('#a08c70', '#84725a', 7, 'block'), 'godTufaL': ('#b8a485', '#a28f72', 7, ''), 'godEmber': ('#f08e34', '#d9632a', 9, 'glow'), 'godSea': ('#4d8e8c', '#3c7674', 7, ''), 'godBlue': ('#446a89', '#365570', 7, ''),
    'godRose': ('#d9a393', '#c58d7e', 6, ''), 'godPool': ('#2f6470', '#27505f', 6, ''), 'godTar': ('#4a3a30', '#382b24', 9, ''), 'godTarL': ('#5d493a', '#4a392d', 9, ''), 'godMoss': ('#6b7a45', '#566438', 11, ''), 'godChar': ('#3a302a', '#2a221d', 9, ''), 'godOakA': ('#4e6938', '#3d5530', 14, ''), 'godOakL': ('#637f42', '#4e6938', 14, ''), 'godOakD': ('#2d4229', '#1f2f22', 14, ''),
})
ROSES = ('roseA', 'roseL', 'whiteF')


# ---------- parts of a temple ----------
def begin(m, name, seed=8):
    elite.begin(m, 0); m.firing = families.family_of('god_' + name); m.public = True; m.r.seed(seed); m.hang, m.open, m.quads, m.lights = [], [], [], [] # where the garlands hang, the rooms that wait for a roof, the sides of the roof, all fires
    turn = m.turn
    def seen(x, y, z, prof, mat, n=12): mat == 'fire' and m.lights.append((x + m.off.x, y + m.off.y, z + m.off.z + prof[-1][1] / 2)); turn(x, y, z, prof, mat, n)
    m.turn = seen
PLAIN = dict.fromkeys('friezeR stuccoR paintRed'.split(), 'cream') | {'godSea': 'oakL', 'godBlue': 'oakL', 'godRose': 'stucco', 'roomR': 'houseRoom', 'fire': 'houseRoom', 'gilt': 'travB', 'godGold': 'antef'} # before stage 4
@contextmanager
def recolour(m, change): # change = what becomes of the name of a material
    add = m.add; m.add = lambda vs, fs, mat: add(vs, fs, change(mat))
    try: yield
    finally: m.add = add
def cast(m, metal): return recolour(m, lambda mat: metal + 'D' if mat in ('friezeR', 'purple', 'bronze') else metal) # a statue of one metal
def spread(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]
def grow(R, a, b=None): b = a if b is None else b; return R[0] - a, R[1] - b, R[2] + a, R[3] + b
def slab(m, R, z0, z1, mat): m.box(R[0], R[1], z0, R[2], R[3], z1, mat)
def podium(m, R, h, body='tufa', trim='pearl', floor='marbF', joint='tufaD'):
    slab(m, grow(R, .06), 0, .06, trim); slab(m, grow(R, .03), .06, .1, trim); slab(m, R, .1, h - .07, body); slab(m, grow(R, .025), h - .1, h - .06, trim); slab(m, grow(R, .055), h - .06, h, trim); slab(m, grow(R, -.02), h, h + .006, floor)
    for s in 'frbl':
        w = R[2] - R[0] if s in 'fb' else R[3] - R[1]
        for k in range(rows := max(1, round((h - .2) / .13))):
            n = round(w / .3); d = (h - .2) / rows
            for i in range(n): u = w * (i + (.3 if k % 2 else .7)) / n; m.on(R, s, u, u + .013, .1 + k * d, .1 + (k + 1) * d, 0, .004, joint)
            if k: m.on(R, s, 0, w, .1 + k * d - .006, .1 + k * d + .006, 0, .003, joint)
def flight(m, y, half, h, run, n, cheek='tufa', trim='pearl', tread='marbL', z0=0): # steps that climb to y
    for i in range(n):
        d, t = y - run * (1 - i / n), z0 + (h - z0) * (i + 1) / n
        m.box(-half, d, z0, half, y, t, tread); m.box(-half, d - .006, t - .034, half, d + .008, t - .016, 'travB'); m.box(-half, d - .018, t - .016, half, d + .012, t + .001, trim)
    if cheek:
        for s in (-1, 1): a, b = sorted((s * half, s * (half + .2))); m.box(a, y - run - .04, 0, b, y, h - .05, cheek); m.box(a - .02, y - run - .06, h - .05, b + .02, y, h, trim); m.box(a - .02, y - run - .06, 0, b + .02, y, .06, trim)
def column(m, x, y, z0, z1, r=.06, shaft='pearl', trim='pearl', foot=None, collar=None):
    k = min(1, r / .06); m.box(x - r * 1.5, y - r * 1.5, z0, x + r * 1.5, y + r * 1.5, z0 + .028, trim); m.cyl(x, y, z0 + .028, z0 + .06, r * 1.32, r * 1.12, trim, 14); top = z1 - .1 * k
    m.cyl(x, y, z0 + .06, top, r, r * .84, shaft, 14); m.cyl(x, y, top - .024, top - .006, r * .98, None, collar or trim, 14); m.cyl(x, y, top, z1 - .034, r * .86, r * 1.42, trim, 14); m.box(x - r * 1.55, y - r * 1.55, z1 - .034, x + r * 1.55, y + r * 1.55, z1, trim)
    if foot: q = z0 + .06 + (top - z0) * .3; m.cyl(x, y, z0 + .06, q, r * 1.05, r * 1.02, foot, 14); m.cyl(x, y, q, q + .018, r * 1.12, None, collar or trim, 14)
    for i in range(7): # the flutes
        a = i * math.tau / 7 + .35; c, s = math.cos(a), math.sin(a); q = z0 + .1 + ((top - z0) * .32 if foot else 0); m.rod((x + c * r * .99, y + s * r * .99, q), (x + c * r * .85, y + s * r * .85, top - .04), .0055, None, 'travB', 4)
def row(m, places, z0, z1, hang=True, **look): # columns in a line; the garlands hang between them
    for x, y in places: column(m, x, y, z0, z1, **look)
    if hang: m.hang += [((*a, z1 - .1), (*b, z1 - .1)) for a, b in zip(places, places[1:])]
def sorted_box(x0, y0, x1, y1): return min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)
def wear(m, x, y, z, w, d): m.prism([(x - w, y + .004), (x + w * .8, y + .004), (x + w, y + d * .5), (x + w * .5, y + d * .9), (x - w * .7, y + d * .8)], z, z + .004, 'scaleLime') # where all feet go
def pitched(m, R, z, rise, o=.28, front=.18, tympanum='stucco', rake='travL', orn='antef', dot='stucco', new=((), ())): # a gable to the front and to the back, with eaves that reach far over the walls
    x0, y0, x1, y1 = R; mid = (x0 + x1) / 2; w = x1 - mid; z += .045; f, b, t = y0 - front, y1 + front, z + rise; g = w + o; e = z - rise * o / w
    for y in (y0, y1): m.add([(x0, y, z - .045), (x1, y, z - .045), (x1, y, z - .01), (mid, y, t - .02), (x0, y, z - .01)], [(0, 1, 2, 3, 4)], tympanum)
    for q, spots in zip((((mid - g, b, e), (mid - g, f, e), (mid, f, t), (mid, b, t)), ((mid + g, f, e), (mid + g, b, e), (mid, b, t), (mid, f, t))), new): # new = spots with newer tiles, left and right
        with repaired(m, spots): m.slope(*q)
        m.quads.append(q)
    m.ridge((mid, f, t + .02), (mid, b, t + .02))
    for s in (-1, 1):
        for y in spread(y0 + .04, y1 - .04, max(3, round((y1 - y0) / .3))): m.rod((mid + s * (w - .02), y, z - .07), (mid + s * (g - .05), y, e - .045), .02, None, 'oakD', 5) # the beams that carry the eaves
        for y, d in ((f, 1), (b, -1)): m.rod((mid + s * g, y, e + .008), (mid, y, t + .012), .03, None, rake, 7); leaf(m, mid + s * (g - .02), y + d * .03, e + .02, 1, orn)
        for y in spread(f + .16, b - .16, max(4, round((b - f - .3) / .17))): m.rod((mid + s * (g - .01), y, e + .03), (mid + s * (g + .02), y, e + .03), .036, .03, orn, 7); m.ball(mid + s * (g + .022), y, e + .03, .015, dot, 1, 5)
    for y, d in ((f, 1), (b, -1)): leaf(m, mid, y + d * .03, t + .02, 1.1, orn)
    return t
def leaf(m, x, y, z, k, mat): # a palm leaf of clay on a corner of the roof
    m.box(x - .035 * k, y - .03, z - .02, x + .035 * k, y + .03, z + .03, mat)
    for a in (-.8, -.4, 0, .4, .8): m.rod((x, y, z + .02), (x + .085 * k * math.sin(a), y, z + .03 + .1 * k * math.cos(a)), .012 * k, .017 * k, mat, 5)
@contextmanager
def repaired(m, spots): # (place along the eave, row, clay) of newer tiles. They lie in the rows of the roof itself, never in a square
    old, home = families.cover, m.firing
    def cover(family, i, j):
        for at, row, clay in spots:
            if family == home and (i - at, j - row) in ((0, 0), (1, 0), (2, 0), (1, 1), (0, 1), (2, -1)): return f'tile{clay}Roll'
        look = families.FAMILIES[family]; return old(family, i, j) if 'mend' not in look or j == 0 and 'rim' in look else f'tile{family}Roll'
    families.cover = cover
    try: yield
    finally: families.cover = old
def mossy(m, i, much):
    a, b, c, d = map(Vector, m.quads[i]); along = (b - a).normalized(); up = along.cross(d - a).normalized(); up = up if up.z > 0 else -up
    families.moss(m, lambda u, t, h: a.lerp(b, u).lerp(d.lerp(c, u), t) + up * h, along, up, (b - a).length, (d - a).length, much, Random(i + 5))
def walls(m, R, z0, z1, wall='ivory', dado='tufaL', sides='frbl', gap=.5, pil='stucco', high=.2, line='travL'): # stucco on a foot of tufa, with flat columns
    slab(m, R, z0, z1, wall); slab(m, grow(R, .014), z0, z0 + high, dado); slab(m, grow(R, .022), z0 + high, z0 + high + .022, line)
    for s in sides:
        w = R[2] - R[0] if s in 'fb' else R[3] - R[1]; n = max(1, round(w / gap)); d = (w - .1) / n
        for i in range(n + 1): u = .05 + d * i; m.on(R, s, u - .045, u + .045, z0 + high, z1, 0, .03, pil); m.on(R, s, u - .06, u + .06, z1 - .06, z1, 0, .044, line)
        if n > 1: q = .05 + d * (n // 2) + d * .3; m.on(R, s, q, q + .1, z0 + high + .1, z0 + high + .16, 0, .004, 'tufa'); m.on(R, s, q + .04, q + .17, z0 + high + .04, z0 + high + .1, 0, .004, 'tufa') # the stucco has fallen off
def beam(m, R, z0, z1, field='friezeR', mark='stucco', gap=.16): # wooden beams under plates of painted clay
    m.open.append((R, z1)); slab(m, R, z0, z1, 'oakL'); d = z1 - z0
    for s in 'frbl':
        w = R[2] - R[0] if s in 'fb' else R[3] - R[1]; n = max(2, round(w / gap)); m.on(R, s, 0, w, z0 + .02, z1 - .02, 0, .01, field); m.on(R, s, -.01, w + .01, z1 - .03, z1, 0, .024, 'travL')
        for i in range(n): u = w * (i + .5) / n; m.on(R, s, u - .028, u + .028, z0 + d * .3, z0 + d * .66, .01, .017, mark)
def shut(m, R, s, u, z, w, h, leaf='oakD', nail='bronzeL', frame='travL', open_=True): # a high door in a stone frame
    m.on(R, s, u - w / 2 - .055, u + w / 2 + .055, z, z + h + .05, 0, .04, frame); m.on(R, s, u - w / 2 - .09, u + w / 2 + .09, z + h + .05, z + h + .085, 0, .085, frame); m.on(R, s, u - w / 2, u + w / 2, z, z + h, .036, .043, 'houseRoom')
    if open_:
        m.on(R, s, u - w * .22, u + w * .22, z + .02, z + h * .42, .042, .046, 'roomR'); m.on(R, s, u - .02, u + .02, z + h * .42, z + h * .5, .045, .058, 'fire'); m.lights.append((R[0] + u + m.off.x, R[1] - .06 + m.off.y, z + h * .46))
        for a in (u - w / 2 - .02, u + w / 2 - .035): m.on(R, s, a, a + .055, z, z + h, .04, .1, leaf)
        return
    for q in (-1, 1): a, b = sorted((u + q * .006, u + q * w / 2)); m.on(R, s, a, b, z, z + h, .04, .055, leaf); [m.on(R, s, a + .02, b - .02, z + h * c, z + h * (c + .24), .055, .062, 'godBronze') or m.on(R, s, a + .032, b - .032, z + h * c + .014, z + h * (c + .24) - .014, .06, .066, leaf) for c in (.06, .37, .7)]
    m.on(R, s, u - w / 2 - .03, u + w / 2 + .03, z + h * .33, z + h * .33 + .035, .07, .1, nail)
def altar(m, x, y, k=1, mat='travA', trim='travL', fire=True):
    w, d = .2 * k, .13 * k; m.box(x - w - .05, y - d - .05, 0, x + w + .05, y + d + .05, .05, trim); m.box(x - w, y - d, .05, x + w, y + d, .27 * k, mat); m.box(x - w - .035, y - d - .035, .27 * k, x + w + .035, y + d + .035, .31 * k, trim)
    for s in (-1, 1): m.rod((x + s * w, y - d, .325 * k), (x + s * w, y + d, .325 * k), .024 * k, None, trim, 8)
    swag(m, (x - w, y - d - .015, .24 * k), (x + w, y - d - .015, .24 * k), .07, 7); swag(m, (x + w + .015, y - d, .24 * k), (x + w + .015, y + d, .24 * k), .05, 5)
    if fire: m.box(x - w * .6, y - d * .6, .31 * k, x + w * .6, y + d * .6, .325 * k, 'soot'); flame(m, x, y, .32 * k, 1.5 * k)
def bounds(m, h, posts=5, way=.6): # low stones round the plot with a rope between them, as at the temple of Ceres
    P = spread(-h, h, posts)
    for x, y in [(x, s * h) for s in (-1, 1) for x in P] + [(s * h, y) for s in (-1, 1) for y in P[1:-1]]:
        if y == -h and abs(x) < way: continue
        m.box(x - .04, y - .04, 0, x + .04, y + .04, .18, 'stone'); m.dome(x, y, .18, .045, 'stone', .8, 8)
    for i in range(posts - 1):
        a, b = P[i], P[i + 1]; [m.rod((*p, .15), (*q, .15), .008, None, 'rope', 4) for p, q in (((a, h), (b, h)), ((-h, a), (-h, b)), ((h, a), (h, b)))]; abs((a + b) / 2) > way * .7 and m.rod((a, -h, .15), (b, -h, .15), .008, None, 'rope', 4)
def torch(m, x, y, z=0, h=.6): m.cyl(x, y, z, z + .05, .045, .03, 'stone2', 8); m.cyl(x, y, z + .03, z + h, .018, None, 'oakD', 6); m.turn(x, y, z + h - .02, [(.02, 0), (.045, .05), (.04, .07)], 'bronzeL', 9); flame(m, x, y, z + h + .04, 1.4)
def holm_oak(m, x, y, h, r, z=.012): # dark and evergreen, built as the oaks of the game: boughs with pads of leaves that close to one round crown
    T = ('godOakD', 'godOakA', 'godOakL'); c = h - r * .98; fork = (x + .02, y, z + c * .62); seed = round((x * 7 + y * 11) * 10)
    m.rod((x - .02, y, z), fork, .09, .062, 'bark', 9); m.rod(fork, (x, y, c + r * .2), .05, .03, 'bark', 7); m.ball(x, y, c, r * .66, T[0], .9, 14)
    for i in range(4): a = i * math.tau / 4 + .4; m.rod((x + .16 * math.cos(a), y + .16 * math.sin(a), z), (x, y, z + .12), .035, .045, 'bark', 5)
    for k, (up, out, n, pad) in enumerate(((-.38, .56, 6, .4), (.12, .62, 7, .4), (.52, .36, 4, .4), (.72, 0, 1, .36))):
        for i in range(n): a = (i + .5 * (k % 2)) * math.tau / n + .3; bough(m, fork, (x + r * out * math.cos(a), y + r * out * math.sin(a), c + r * up), r * pad, T, seed + k * 11 + i * 5, .78, 'bark', .024)
def ribbons(m, x, y, z, r, n=6): # strips of wool, red and white, in a branch
    for i in range(n): a = i * math.tau / n + .4; p, q = x + r * math.cos(a), y + r * math.sin(a); L = .2 + .05 * (i % 3); m.box(p - .022, q - .022, z - L, p + .022, q + .022, z, ('festivalRed', 'whiteF')[i % 2]); m.ball(p, q, z, .03, ('festivalRed', 'whiteF')[i % 2], 1, 6)
def puddle(m, x, y, z, a, b, wet='godWet'): m.prism([(x + a * math.cos(i * math.tau / 11) * (1 + .13 * math.sin(i * 2.3)), y + b * math.sin(i * math.tau / 11) * (1 + .12 * math.cos(i * 1.7))) for i in range(11)], z, z + .003, wet); m.prism([(x + .5 * a * math.cos(i * math.tau / 9), y + .45 * b * math.sin(i * math.tau / 9)) for i in range(9)], z + .003, z + .005, 'waterS')
def lying_jar(m, x, y, z, dx=1, k=1, mat='samian'): P = lambda a: (x + dx * a * k, y - .4 * a * k, z + .06 * k); m.rod(P(-.1), P(-.04), .03 * k, .062 * k, mat, 9); m.rod(P(-.04), P(.06), .062 * k, .058 * k, mat, 9); m.rod(P(.06), P(.12), .056 * k, .024 * k, mat, 9); m.rod(P(.12), P(.15), .024 * k, .038 * k, mat, 9)
def lowwall(m, a, b, h, mat, cap, t=.06, tile=None): # a wall along x or y with a cover of tiles or stone
    x0, y0, x1, y1 = sorted_box(*a, *b); x0, x1 = (x0 - t, x1 + t) if x0 == x1 else (x0, x1); y0, y1 = (y0 - t, y1 + t) if y0 == y1 else (y0, y1); m.box(x0, y0, 0, x1, y1, h, mat); m.box(x0 - .012, y0 - .012, 0, x1 + .012, y1 + .012, .07, 'tufaL'); along = x1 - x0 > y1 - y0
    if not tile: m.box(x0 - .02, y0 - .02, h, x1 + .02, y1 + .02, h + .045, cap); return
    n = round(max(x1 - x0, y1 - y0) / .11); mid = ((x0 + x1) / 2, (y0 + y1) / 2); m.box(x0 - .03, y0 - .03, h, x1 + .03, y1 + .03, h + .015, 'tufaD')
    for i in range(n):
        for s in (-1, 1): u = (i + .5) / n; p, q = ((x0 + (x1 - x0) * u, mid[1] + s * (t + .05), h + .01), (x0 + (x1 - x0) * u, mid[1], h + .06)) if along else ((mid[0] + s * (t + .05), y0 + (y1 - y0) * u, h + .01), (mid[0], y0 + (y1 - y0) * u, h + .06)); m.rod(p, q, .037, .034, f'tile{tile}Roll', 6)
    m.rod((x0, mid[1], h + .075), (x1, mid[1], h + .075), .03, None, f'tile{tile}Cap', 7) if along else m.rod((mid[0], y0, h + .075), (mid[0], y1, h + .075), .03, None, f'tile{tile}Cap', 7)
def shelf(m, R, s, u0, u1, z, mats, k=.62): # small pots in a row, the first work of apprentices
    m.on(R, s, u0, u1, z - .025, z, 0, .12, 'oakL'); n = round((u1 - u0) / .1)
    for i in range(n):
        u = u0 + (u1 - u0) * (i + .5) / n; x, y = {'b': (R[2] - u, R[3] + .06), 'f': (R[0] + u, R[1] - .06), 'r': (R[2] + .06, R[1] + u), 'l': (R[0] - .06, R[3] - u)}[s]; m.jar(x, y, z, k * (1, .8, 1.1, .7)[i % 4], mats[i % len(mats)])


# ---------- Jupiter: a wide Capitolium ----------
J, JH, JT = (-1.92, -1.0, 1.92, 2.12), .74, 1.84
JC = (-1.78, .56, 1.78, 2.0)
class Jupiter:
    n, plan, home, gate = 5, J, JC, (1.75, -2.3)
    def yard(m, f): slab(m, (-2.46, -2.46, 2.46, 2.46), 0, .02, 'pave'); slab(m, (-.7, -2.46, .7, -1.9), .02, .026, 'travA'); bounds(m, 2.4, 6, .8)
    def altar(m):
        altar(m, 0, -2.18, 1.1); x, y = 1.0, -2.14; puddle(m, x + .06, y - .03, .021, .3, .2) # the stone that brings rain, when a jar is poured over it
        m.turn(x, y, .02, [(.17, 0), (.22, .1), (.19, .24), (.12, .35), (.03, .4)], 'godRain', 7); m.turn(x + .1, y - .06, .02, [(.12, 0), (.13, .1), (.05, .2)], 'godRain', 6); m.rod((x - .02, y - .1, .37), (x + .04, y - .22, .05), .022, .035, 'waterS', 5); lying_jar(m, x - .34, y + .04, .02, 1, 1.25)
    def base(m):
        podium(m, J, JH, 'tufa', 'travL', 'pave'); flight(m, J[1], 1.3, JH, .92, 11, 'tufa', 'travL', 'travA'); [wear(m, .1 * (i % 2), J[1] - .92 * (1 - i / 11), JH * (i + 1) / 11 + .002, .5, .07) for i in range(11)]
        for s in 'lr': # laws and treaties on bronze, for everybody to read
            for i in range(6): u = .32 + .5 * i; m.on(J, s, u - .1, u + .1, .22, .54, .004, .02, 'godTablet'); [m.on(J, s, u - .07, u + (.07, .03, .06, .05)[k], .47 - .065 * k, .485 - .065 * k, .02, .024, 'godBronzeD') for k in range(4)]
    def walls(m):
        z = JH; walls(m, JC, z, JT, 'ivory', 'stuccoR', 'rlb', .52, high=.26); [shut(m, JC, 'f', u, z, w, h, 'oakD') for u, w, h in ((.56, .34, .7), (1.78, .46, .86), (3.0, .34, .7))]
        X = spread(-1.74, 1.74, 6); [row(m, [(x, y) for x in X], z, JT, k == 0, r=.085, shaft='stucco', trim='travL', foot='stuccoR') for k, y in enumerate((-.8, -.3, .2))]; [m.hang.append(((s * 1.78, a, JT - .1), (s * 1.78, b, JT - .1))) for s in (-1, 1) for a, b in ((-.8, -.3), (-.3, .2))]
        beam(m, (-1.85, -.92, 1.85, 2.06), JT, JT + .17)
    def roof(m):
        m.top = pitched(m, (-1.85, -.92, 1.85, 2.06), JT + .17, .6, .3, .2, 'stucco', 'travL', 'godGold', 'antef'); f, b = -1.12, 2.26; m.rod((0, f, m.top + .055), (0, b, m.top + .055), .028, None, 'godGold', 7)
        for y, d in ((-.92, -1), (2.06, 1)): # an oak wreath of clay in the gable
            for i in range(14): a = i * math.tau / 14; m.ball(.13 * math.cos(a), y + d * .02, JT + .4 + .13 * math.sin(a), .032, ('antef', 'friezeR')[i % 2], 1, 6)
            for s in (-1, 1): m.rod((s * .24, y + d * .02, JT + .32), (s * 1.05, y + d * .02, JT + .24), .035, .014, 'antef', 6)
    def garden(m):
        t = m.top; m.box(-.27, -1.1, t - .08, .27, -.42, t + .05, 'travL')
        with cast(m, 'godBronze'): quadriga(m, 0, -.74, t + .05, .78)
        holm_oak(m, -1.9, -1.86, 1.55, .54); m.box(-2.2, -2.15, .02, -1.66, -1.61, .03, 'soil')
        for s in (-1, 1): brazier(m, s * 1.4, -1.8, JH)
        for i in range(4): basket(m, 1.62 + .17 * (i % 2), -2.12 + .19 * (i // 2), ('bread', 'yellowP', 'white', 'flower')[i], 1.2)
def horse(m, x, y, z, k=1, step=0, mat='pearl', mane='gilt'): # it gallops to the front
    P = lambda a, b, h: (x + a * k, y + b * k, z + h * k)
    m.rod(P(0, .15, .2), P(0, -.1, .23), .058 * k, .062 * k, mat, 9); m.ball(*P(0, .15, .2), .062 * k, mat, 1, 9); m.ball(*P(0, -.1, .225), .064 * k, mat, 1.05, 9)
    m.rod(P(0, -.12, .25), P(0, -.2, .39), .042 * k, .029 * k, mat, 8); m.rod(P(0, -.195, .395), P(0, -.285, .35), .028 * k, .017 * k, mat, 7)
    m.rod(P(0, -.09, .3), P(0, -.17, .42), .018 * k, .018 * k, mane, 5); m.rod(P(0, .19, .23), P(0, .28, .1), .02 * k, .01 * k, mane, 6)
    for s in (-1, 1): m.rod(P(s * .035, -.12, .19), P(s * .035, -.24, .2 - .07 * (step == s)), .02 * k, .014 * k, mat, 6); m.rod(P(s * .035, -.24, .2 - .07 * (step == s)), P(s * .035, -.22, .09 - .06 * (step == s)), .013 * k, .012 * k, mat, 5); m.rod(P(s * .035, .15, .16), P(s * .035, .19 + .03 * s * step, .08), .023 * k, .014 * k, mat, 6); m.rod(P(s * .035, .19 + .03 * s * step, .08), P(s * .035, .16 + .03 * s * step, 0), .013 * k, .013 * k, mat, 5); m.rod(P(s * .015, -.195, .41), P(s * .018, -.19, .45), .009 * k, .003, mat, 4)
def god(m, x, y, z, k=1, robe='pearl', cloak='purple', skin='gilt', beard=None, hair='bronze'): # a figure of our own making; it looks to the front
    P = lambda a, b, h: (x + a * k, y + b * k, z + h * k)
    m.turn(x, y, z, [(.075 * k, 0), (.06 * k, .12 * k), (.05 * k, .22 * k), (.066 * k, .31 * k), (.06 * k, .36 * k), (.022 * k, .39 * k)], robe, 11); m.rod(P(.06, -.01, .35), P(-.055, -.02, .15), .026 * k, .036 * k, cloak, 7); m.rod(P(-.03, .04, .36), P(0, .055, .06), .05 * k, .06 * k, cloak, 7)
    m.ball(*P(0, 0, .43), .043 * k, skin, 1.15, 9); m.ball(*P(0, .014, .446), .045 * k, hair, 1, 9)
    if beard: m.ball(*P(0, -.028, .405), .03 * k, hair, 1.1, 7)
def quadriga(m, x, y, z, k=1):
    for i in range(4): horse(m, x + (i - 1.5) * .165 * k, y - .3 * k - (.03 * k if i in (1, 2) else 0), z, k, 1 if i % 2 else -1)
    for s in (-1, 1): # the wheels
        X = x + s * .2 * k; m.rod((X - .012, y + .3 * k, z + .13 * k), (X + .012, y + .3 * k, z + .13 * k), .13 * k, None, 'gilt', 16); m.rod((X - .015, y + .3 * k, z + .13 * k), (X + .015, y + .3 * k, z + .13 * k), .098 * k, None, 'friezeR', 14)
        for i in range(4): a = i * math.pi / 4; c, e = math.cos(a) * .1 * k, math.sin(a) * .1 * k; m.rod((X + s * .012, y + .3 * k - c, z + .13 * k - e), (X + s * .012, y + .3 * k + c, z + .13 * k + e), .012 * k, None, 'gilt', 5)
    m.box(x - .17 * k, y + .14 * k, z + .13 * k, x + .17 * k, y + .42 * k, z + .17 * k, 'gilt'); m.box(x - .17 * k, y + .13 * k, z + .17 * k, x + .17 * k, y + .17 * k, z + .37 * k, 'friezeR'); m.rod((x - .17 * k, y + .15 * k, z + .38 * k), (x + .17 * k, y + .15 * k, z + .38 * k), .02 * k, None, 'gilt', 6)
    for s in (-1, 1): m.box(x + s * .17 * k - .012, y + .15 * k, z + .17 * k, x + s * .17 * k + .012, y + .38 * k, z + .29 * k, 'friezeR'); m.rod((x + s * .17 * k, y + .15 * k, z + .38 * k), (x + s * .17 * k, y + .4 * k, z + .28 * k), .017 * k, None, 'gilt', 6)
    god(m, x, y + .27 * k, z + .17 * k, 1.22 * k, 'pearl', 'purple', 'gilt', True); m.rod((x + .06 * k, y + .24 * k, z + .57 * k), (x + .2 * k, y + .2 * k, z + .72 * k), .022 * k, .017 * k, 'gilt', 6)
    for a in (-1, 1): m.rod((x + .2 * k, y + .2 * k, z + .72 * k), (x + (.2 + a * .02) * k, y + .2 * k, z + (.72 + a * .15) * k), .024 * k, .004, 'gilt', 6) # the lightning in his hand
    for i in range(4): m.rod((x + (i - 1.5) * .165 * k, y - .42 * k, z + .32 * k), (x + (i - 1.5) * .03 * k, y + .16 * k, z + .42 * k), .006, None, 'purple', 4)


# ---------- Minerva: the hall of the craftsmen ----------
MP, MH = (-1.72, -.62, 1.72, 1.6), .16
MID, MT = (-.66, .02, .66, 1.5), 1.62 # the high room
class Minerva:
    n, plan, home, gate = 4, MP, (-1.6, -.5, 1.6, 1.5), (1.1, -1.75)
    def yard(m, f): m.ground(4, 'gravel', .05, .014, .04); slab(m, (-1.86, -1.5, 1.86, 1.86), .014, .02, 'pave'); slab(m, (-.4, -1.95, .4, -1.5), .014, .02, 'pave')
    def altar(m): altar(m, 0, -1.5)
    def base(m): podium(m, MP, MH, 'tufa', 'travL', 'pave'); flight(m, MP[1], .72, MH, .3, 3, None, 'travL', 'travA'); [wear(m, 0, MP[1] - .3 * (1 - i / 3), MH * (i + 1) / 3 + .002, .3, .08) for i in range(3)]
    def walls(m):
        z = MH; walls(m, MID, z, MT, 'ivory', 'tufaL', 'rlb', .62, high=.22); shut(m, MID, 'f', .66, z, .44, .86, 'godBlue')
        row(m, [(x, -.46) for x in (-.58, -.2, .2, .58)], z, MT, r=.068, shaft='stucco', trim='travL'); beam(m, (-.68, -.55, .68, 1.52), MT, MT + .13)
        for s in (-1, 1): # an open porch on each side. Pillars of brick in stucco carry its low eave
            for y in (-.44, .18, .82, 1.44): m.box(s * 1.56 - .06, y - .06, z, s * 1.56 + .06, y + .06, .93, 'ivory'); m.box(s * 1.56 - .08, y - .08, z, s * 1.56 + .08, y + .08, z + .16, 'tufaL'); m.box(s * 1.56 - .08, y - .08, .87, s * 1.56 + .08, y + .08, .93, 'travL'); m.rod((s * 1.6, y, .98), (s * .66, y, 1.3), .026, None, 'oakL', 6)
            m.box(s * 1.56 - .055, -.52, .93, s * 1.56 + .055, 1.52, 1.0, 'oakL'); m.hang += [((s * 1.6, a, .92), (s * 1.6, b, .92)) for a, b in ((-.44, .18), (.18, .82), (.82, 1.44))]; m.box(min(s * .68, s * 1.56), 1.4, z, max(s * .68, s * 1.56), 1.47, .62, 'ivory')
    def roof(m):
        m.top = pitched(m, (-.68, -.55, .68, 1.52), MT + .13, .38, .26, .18, 'godBlue', rake='gilt', orn='godGold'); owl(m, 0, -.58, MT + .2, 'gilt')
        for s in (-1, 1): [shield(m, s * 1.625, y, .64, s) for y in (-.44, .18, .82, 1.44)]
        arms(m, 0, -.72, m.top)
        for s in (-1, 1):
            q = ((s * 1.84, -.66, .92), (s * 1.84, 1.64, .92), (s * .67, 1.64, 1.34), (s * .67, -.66, 1.34)); q = q if s > 0 else (q[1], q[0], q[3], q[2])
            with recolour(m, lambda mat: 'oakL' if mat == 'houseShade' else mat): m.slope(*q)
            m.quads.append(q); m.rod((s * .68, -.66, 1.37), (s * .68, 1.64, 1.37), .03, None, 'mortar', 7); [m.rod((s * 1.84, y, .93), (s * .67, y, 1.35), .028, None, 'travL', 7) for y in (-.66, 1.64)]; [m.ball(s * 1.86, y, .95, .03, 'antef', 1.2, 6) for y in spread(-.55, 1.53, 13)]
    def garden(m):
        z = MH + .006; m.cyl(-1.3, -1.32, .018, .09, .27, None, 'travL', 18); m.cyl(-1.3, -1.32, .09, .096, .22, None, 'soil', 18); m.at(0, 0, .08); plants.twisted(m, -1.3, -1.32, 1, 13, .92); m.at(); loom(m, 1.2, -1.2, .018, 1.2)
        # Right: the potters and the weavers. Left: the carpenters and the shoemakers.
        m.cyl(1.12, -.12, z, z + .16, .05, None, 'oakD', 8); m.cyl(1.12, -.12, z + .16, z + .19, .17, None, 'oakL', 16); m.jar(1.12, -.12, z + .19, 1.1, 'clay'); m.box(.8, .35, z, 1.3, .6, z + .22, 'oakL'); [m.jar(.88 + .11 * i, .47, z + .22, .9, ('samian', 'clay', 'oldClay')[i % 3]) for i in range(4)]; [m.jar(1.42, .95 + .13 * i, z, 1.5, ('clay', 'samian', 'oldClay')[i]) for i in range(3)]; [m.at(0, 0, z) or basket(m, .9 + .2 * i, 1.0, ('white', 'clothY', 'festivalRed')[i], 1.3) for i in range(3)]; m.at()
        m.box(-1.32, -.25, z + .16, -.82, .05, z + .2, 'oakL'); [m.box(x - .025, y - .025, z, x + .025, y + .025, z + .16, 'oakD') for x in (-1.27, -.87) for y in (-.2, 0)]; m.rod((-1.25, -.1, z + .22), (-.95, -.16, z + .22), .02, None, 'woodL', 5); m.box(-1.0, -.12, z + .2, -.9, -.02, z + .25, 'iron'); [m.rod((-1.38 + .06 * i, .35, z + .03), (-1.38 + .06 * i, 1.25, z + .03), .028, None, 'woodN', 6) for i in range(4)]; [m.rod((-1.35 + .06 * i, .4, z + .08), (-1.35 + .06 * i, 1.2, z + .08), .028, None, 'woodL', 6) for i in range(3)]; m.box(-1.0, .5, z, -.78, .9, z + .26, 'oakD'); m.jar(-.89, .6, z + .26, .8, 'samian')
        for i, h in enumerate((.52, .74, .96)): shelf(m, MID, 'b', .1, .62, h, (('clay', 'samian', 'oldClay'), ('samian', 'clay'), ('oldClay', 'clay', 'samian'))[i], .75)
        weave(m, -.34, MID[3] + .035, .5, 1.24, .5)
        for i in range(7): m.jar(.75 + .13 * (i % 4), 1.72 + .1 * (i // 4), .018, 1.2, ('clay', 'samian', 'oldClay')[i % 3])
        for s in (-1, 1): m.box(s * .86 - .16, -.98, .018, s * .86 + .16, -.84, .12, 'travA'); m.box(s * .86 - .18, -1.0, .12, s * .86 + .18, -.82, .15, 'travL')
def owl(m, x, y, z, mat): m.ball(x, y, z + .07, .065, mat, 1.3, 9); m.ball(x, y - .01, z + .17, .05, mat, .95, 9); [m.ball(x + s * .02, y - .05, z + .178, .014, 'dark', 1, 6) or m.rod((x + s * .03, y, z + .2), (x + s * .045, y, z + .235), .012, .004, mat, 5) or m.rod((x + s * .05, y, z + .1), (x + s * .1, y, z + .03), .026, .012, mat, 6) for s in (-1, 1)]
def shield(m, x, y, z, s): m.rod((x, y, z), (x + s * .025, y, z), .095, .09, 'godBronze', 16); m.rod((x + s * .025, y, z), (x + s * .032, y, z), .07, None, 'festivalRed', 14); m.ball(x + s * .035, y, z, .024, 'gilt', 1, 7)
def arms(m, x, y, z): # a helmet on a post, and the long spear that one sees from the harbour
    m.cyl(x, y, z, z + .1, .03, None, 'travL', 8); m.ball(x, y, z + .17, .075, 'godBronze', 1.05, 10); m.box(x - .012, y - .1, z + .2, x + .012, y + .1, z + .3, 'festivalRed'); m.rod((x + .14, y, z - .1), (x + .14, y, z + .62), .014, None, 'oakL', 6); m.rod((x + .14, y, z + .6), (x + .14, y, z + .76), .03, .004, 'gilt', 6)
def loom(m, x, y, z, k=1): # it stands against its own posts; the cloth is half woven and the weights hang below
    for s in (-1, 1): m.rod((x + s * .24 * k, y - .05 * k, z), (x + s * .24 * k, y + .06 * k, z + .74 * k), .022 * k, None, 'oakL', 7); m.rod((x + s * .24 * k, y + .2 * k, z), (x + s * .24 * k, y + .05 * k, z + .6 * k), .016 * k, None, 'oakD', 6)
    m.rod((x - .28 * k, y + .055 * k, z + .72 * k), (x + .28 * k, y + .055 * k, z + .72 * k), .028 * k, None, 'oakL', 8); m.rod((x - .26 * k, y - .02 * k, z + .22 * k), (x + .26 * k, y - .02 * k, z + .22 * k), .014 * k, None, 'oakD', 6); Y = lambda h: y - .06 * k + .12 * k * h / .74
    for i in range(6): a, b = .7 - .06 * i, .64 - .06 * i; m.add([(x - .2 * k, Y(a), z + a * k), (x + .2 * k, Y(a), z + a * k), (x + .2 * k, Y(b), z + b * k), (x - .2 * k, Y(b), z + b * k)], [(0, 1, 2, 3)], ('festivalRed', 'whiteF', 'festivalRed', 'clothY', 'festivalRed', 'whiteF')[i])
    for i in range(9): q = x + (-.19 + .0475 * i) * k; m.rod((q, Y(.34), z + .34 * k), (q, Y(.1), z + .1 * k), .006, None, 'pearl', 4); m.ball(q, Y(.09), z + .08 * k, .02 * k, 'oldClay', 1.1, 6)
def weave(m, x, y, z0, z1, w): # a finished cloth, hung up as a gift
    m.rod((x - w / 2 - .05, y + .02, z1), (x + w / 2 + .05, y + .02, z1), .02, None, 'oakL', 7); T = ('whiteF', 'festivalRed', 'whiteF', 'clothY', 'festivalRed', 'whiteF'); n = len(T)
    for i in range(n): a, b = z1 - (z1 - z0) * i / n, z1 - (z1 - z0) * (i + 1) / n; m.box(x - w / 2, y, b, x + w / 2, y + .02, a, T[i])
    for i in range(8): q = x - w / 2 + w * (i + .5) / 8; m.rod((q, y + .01, z0), (q, y + .01, z0 - .05), .012, .006, 'whiteF', 5)


# ---------- Venus: a garden with a small temple in it ----------
VX = .22; VP, VH, VT = (VX - .74, -.06, VX + .74, 1.3), .39, 1.2
VC = (VX - .64, .34, VX + .64, 1.22)
class Venus:
    n, plan, home, gate = 4, VP, VC, (.95, -1.86)
    def yard(m, f): m.ground(4, 'turf', .04, .014, .04); slab(m, (-1.3, -1.86, 1.62, 1.4), .014, .02, 'gravel'); slab(m, (VX - .28, -1.95, VX + .28, -.4), .02, .024, 'travA')
    def altar(m): altar(m, VX + .72, -.62, .75)
    def base(m): podium(m, VP, VH, 'tufaL', 'travL', 'travA', 'tufa'); flight(m, VP[1], .4, VH, .42, 5, None, 'travL', 'travA')
    def walls(m):
        with shifted(m, VX): shut(m, (-.64, .34, .64, 1.22), 'f', .64, VH, .34, .62, 'oakL')
        walls(m, VC, VH, VT, 'stucco', 'travA', 'rbl', .44, 'pearl', .14); row(m, [(VX + x, .04) for x in (-.62, -.22, .22, .62)], VH, VT, r=.058, shaft='pearl', trim='travL'); beam(m, (VX - .7, -.03, VX + .7, 1.26), VT, VT + .12, 'stucco', 'friezeR')
    def roof(m): m.top = pitched(m, (VX - .7, -.03, VX + .7, 1.26), VT + .12, .32, .25, .16, 'godRose', rake='pearl', orn='pearl', dot='friezeR'); shell(m, VX, -.045, VT + .2, .15, 'pearl'); shell(m, VX, -.06 - .13, m.top + .03, .11, 'gilt')
    def garden(m):
        for s in (-1, 1): climbing_rose(m, VC, 'r' if s > 0 else 'l', .44, .6); climbing_rose(m, VC, 'f' if s < 0 else 'b', .12 if s < 0 else .7, .5)
        h = .47; lowwall(m, (-1.88, -1.86), (-1.88, 1.93), h, 'stuccoW', 'travL', .05, 'Buff'); lowwall(m, (1.88, -1.86), (1.88, 1.93), h, 'stuccoW', 'travL', .05, 'Buff'); lowwall(m, (-1.83, 1.88), (1.83, 1.88), h, 'stuccoW', 'travL', .05, 'Buff')
        # The pergola: pillars in stucco, beams of oak, and a vine that leaves holes for the sun.
        P = [(-1.42, y) for y in (-1.62, -.98, -.34, .3, .94)] + [(-1.42, 1.5)] + [(x, 1.5) for x in (-.74, -.06, .62, 1.3)]
        for x, y in P: m.cyl(x, y, .015, .06, .07, None, 'travB', 10); m.cyl(x, y, .06, .8, .045, .04, 'stucco', 10); m.box(x - .06, y - .06, .8, x + .06, y + .06, .84, 'travL')
        m.box(-1.45, -1.74, .84, -1.39, 1.53, .9, 'oakL'); m.box(-1.45, 1.47, .84, 1.42, 1.53, .9, 'oakL')
        for y in spread(-1.68, 1.45, 14): m.rod((-1.88, y, .92), (-1.32, y, .92), .015, None, 'oakD', 5)
        for x in spread(-1.3, 1.38, 12): m.rod((x, 1.4, .92), (x, 1.88, .92), .015, None, 'oakD', 5)
        for i in range(44): t = i / 44; x, y = (-1.62 + m.r.uniform(-.2, .2), -1.6 + 3.3 * t / .55) if t < .55 else (-1.4 + 2.7 * (t - .55) / .45, 1.66 + m.r.uniform(-.17, .17)); m.leaves(x, y, .96, .13, ('vineB', 'vineA', 'vineL'), .42, 24, .05); i % 4 == 0 and [m.ball(x + dx, y, .84 - dz, .024, 'grapeB', 1, 6) for dx, dz in ((0, 0), (.025, .02), (-.02, .025), (0, .05))]
        for x in (VX - .98, VX - .55, VX + .55, VX + .98): [myrtle(m, x, y) for y in (-.98, -1.66)]
        y = -1.32; x0, x1 = VX - .5, VX + .5; m.box(x0 - .05, y - .25, .02, x1 + .05, y + .25, .15, 'travL'); m.box(x0, y - .2, .15, x1, y + .2, .153, 'godPool'); m.box(x0 + .03, y - .17, .153, x1 - .03, y + .17, .156, 'waterS'); detail.ripple(m, VX + .1, y, .158, .11); detail.moss(m, x0, y - .25, .05, .9)
        for i in range(8): rosebush(m, 1.7, -1.6 + .44 * i, .13)
        for i in range(3): rosebush(m, -1.12 + .0 * i, -.3 + .5 * i, .12)
        for y, d in ((.2, 1), (.42, -1), (.95, 1)): life.bird(m, VX, y, m.top + .055, d)
        life.bird(m, x0 + .1, y - .22, .15, 1); life.bird(m, VX - .3, -.62, .024, -1)
@contextmanager
def shifted(m, x):
    keep = m.off.copy(); m.off.x += x
    try: yield
    finally: m.off = keep
def shell(m, x, y, z, r, mat): # the shell on which she came over the sea
    for a in spread(-1.25, 1.25, 7): m.rod((x, y, z), (x + r * math.sin(a), y, z + r * math.cos(a)), .012, .026, mat, 6)
    m.box(x - r * .35, y - .02, z - .03, x + r * .35, y + .02, z + .015, mat)
def climbing_rose(m, R, side, u, high): # it has had its way for thirty years
    for i in range(16): t = (i + .5) / 16; q = u + .17 * math.sin(i * 2.4) * (1 - .4 * t); z = VH + high * t; P = {'r': (R[2] + .05, R[1] + q, z), 'l': (R[0] - .05, R[3] - q, z), 'f': (R[0] + q, R[1] - .05, z), 'b': (R[2] - q, R[3] + .05, z)}[side]; m.leaves(*P, .07, ('leafB', 'leafA', 'leafC'), .9, 16, .034); i % 2 and m.ball(P[0], P[1] - .05 * (side == 'f'), P[2] + .05, .03, ROSES[i % 3], .9, 6)
def myrtle(m, x, y): m.turn(x, y, .02, [(.05, 0), (.085, .08), (.08, .15), (.095, .17)], 'terra', 11); m.cyl(x, y, .18, .3, .014, None, 'bark', 6); m.leaves(x, y, .38, .13, ('leafB', 'godOakA', 'leafA'), .95, 46, .032); on_ball(m, x, y, .38, .13, .95, 7, .017, ('whiteF',), .1)
def rosebush(m, x, y, r): m.leaves(x, y, r * 1.1, r, ('leafB', 'leafA', 'leafC'), .95, 36, .034); on_ball(m, x, y, r * 1.15, r * 1.02, .95, 12, .03, ROSES, 0)


# ---------- Mercury: a shrine over shops ----------
CP, CH = (-.7, -.62, .7, .74), .94
CC, CT = (-.4, -.02, .4, .6), 1.66
class Mercury:
    n, plan, home, gate = 2, CP, CP, (.3, -.93)
    def yard(m, f): slab(m, (-.97, -.97, .97, .97), 0, .018, 'pave')
    def altar(m): # the basin at the corner, where merchants sprinkle their goods
        x, y = .82, -.82; puddle(m, x - .02, y + .02, .018, .15, .14); m.box(x - .1, y - .1, .018, x + .1, y + .1, .24, 'travA'); m.box(x - .125, y - .125, .22, x + .125, y + .125, .31, 'travL'); m.box(x - .09, y - .09, .305, x + .09, y + .09, .314, 'waterS'); m.box(x - .12, y + .1, .018, x - .02, y + .15, .5, 'travA'); m.rod((x - .07, y + .11, .44), (x - .05, y + .02, .42), .018, .014, 'bronzeL', 6); m.rod((x - .05, y + .02, .42), (x - .045, y, .31), .01, .014, 'foam', 5)
    def base(m):
        for g, a, b, k in ((0, 0, CH - .06, 'ivory'), (.015, 0, .1, 'tufaL'), (.012, .56, .84, 'stucco'), (.05, CH - .06, CH, 'travL'), (-.02, CH, CH + .006, 'pave')): # open in the middle for the stair
            R = grow(CP, g); slab(m, (R[0], -.42, R[2], R[3]), a, b, k); [slab(m, sorted_box(s * .2, R[1], s * R[2], -.42), a, b, k) for s in (-1, 1)]
        flight(m, -.42, .195, CH, .54, 11, None, 'travL', 'travA'); [m.box(*sorted_box(s * .2, y, s * .25, e)[:2], 0, *sorted_box(s * .2, y, s * .25, e)[2:], h, 'travA') for s in (-1, 1) for y, e, h in ((-.97, -.87, .2), (-.87, -.77, .38), (-.77, -.64, .56))]
    def walls(m):
        z = CH; walls(m, CC, z, CT, 'ivory', 'tufaL', 'rbl', .38, high=.14); shut(m, CC, 'f', .4, z, .24, .5, 'oakL'); row(m, [(x, -.36) for x in (-.4, -.15, .15, .4)], z, CT, r=.046, shaft='stucco', trim='travL'); beam(m, (-.45, -.41, .45, .64), CT, CT + .1, gap=.13)
    def roof(m): m.top = pitched(m, (-.45, -.41, .45, .64), CT + .1, .25, .2, .13, new=((), ((6, 1, 'Terracotta'),)))
    def garden(m):
        for side, places in (('f', (.23, 1.17)), ('r', (.36, 1.0)), ('l', (.36, 1.0)), ('b', (.36, 1.04))):
            q = 'frbl'.index(side); [stall(m, side, u, ('purse', 'cloth', 'jars', 'fruit')[(q + i * 2) % 4], ('clothY', 'festivalRed')[(i + q) % 2]) for i, u in enumerate(places)]; notices(m, side, q)
        for x, y in ((-.6, .64), (.6, .64)): m.turn(x, y, CH, [(.03, 0), (.055, .06), (.06, .09)], 'terra', 10); m.leaves(x, y, CH + .14, .07, ('leafB', 'leafA', 'leafC'), .9, 30, .03)
def notices(m, side, q): # painted on the white wall: strokes only, nobody can read them
    r = Random(q + 3); w = CP[2] - CP[0] if side in 'fb' else CP[3] - CP[1]
    for i, (a, b) in enumerate(((.03, .5), (w - .5, w - .03)) if side == 'f' else ((.05, .6), (.72, w - .05))):
        big, small = ('friezeR', 'houseShade') if (i + q) % 2 else ('houseShade', 'friezeR'); L = b - a; kind = (i + 2 * q) % 3
        lines = {0: ((.7, .1, .92, big), (.62, .03, .6, small)), 1: ((.755, .035, .85, small), (.695, .035, .95, small), (.6, .06, .5, big)), 2: ((.72, .075, .62, big), (.65, .03, .95, small), (.595, .03, .4, small))}[kind]
        for z, h, part, c in lines:
            u = a + r.uniform(0, L * (1 - part))
            stop = u + L * part
            while u < stop: d = r.uniform(.014, .036) * (1 + h * 4); m.on(CP, side, u, u + d * r.uniform(.3, .75), z, z + h, .012, .017, c); r.random() < .6 and m.on(CP, side, u, u + d, z + h * r.choice((0, .7)), z + h * .3 + h * .7 * r.random(), .012, .016, c); u += d + .02
def purse(m, x, y, z, k=1): m.turn(x, y, z, [(.03 * k, 0), (.074 * k, .025 * k), (.066 * k, .07 * k), (.02 * k, .115 * k), (.04 * k, .145 * k)], 'sack', 10); m.cyl(x, y, z + .108 * k, z + .124 * k, .026 * k, None, 'friezeR', 8)
def stall(m, side, u, goods, colour): # an arch in the wall, a counter before it, and cloth against the sun
    w = .33; m.on(CP, side, u - w / 2 - .03, u + w / 2 + .03, 0, .47, 0, .02, 'pearl'); m.on(CP, side, u - w / 2, u + w / 2, 0, .44, .018, .026, 'houseRoom'); m.on(CP, side, u - w / 2, u + w / 2, 0, .17, .03, .17, 'oakD'); m.on(CP, side, u - w / 2 - .015, u + w / 2 + .015, .17, .195, .03, .185, 'oakL')
    m.awning(CP, side, u, w + .1, .54, .25, colour, 'pearl')
    P = {'f': lambda d, q: (CP[0] + u + q, CP[1] - d), 'r': lambda d, q: (CP[2] + d, CP[1] + u + q), 'b': lambda d, q: (CP[2] - u - q, CP[3] + d), 'l': lambda d, q: (CP[0] - d, CP[3] - u - q)}[side]
    for i in range(3):
        x, y = P(.11, -.1 + .1 * i)
        if goods == 'purse': purse(m, x, y, .195, .9); [m.ball(*P(.16, -.12 + .06 * i + .025 * j), .2, .014, 'gilt', .5, 6) for j in range(2)]
        elif goods == 'jars': m.jar(x, y, .195, .8, ('samian', 'godSea', 'oldClay')[i])
        elif goods == 'fruit': m.dome(x, y, .195, .045, ('yellowP', 'flower', 'leafC')[i], .9, 8)
        else: m.on(CP, side, u - .15 + .1 * i, u - .07 + .1 * i, .195, .235 + .02 * (i % 2), .05, .16, ('purple', 'dyedWool', 'friezeR')[i])




# ---------- Vulcan: a yard with one fire ----------
KW, KH = 1.38, .47 # the wall round the yard
KS = (-1.27, .34, -.33, 1.27); KA = (.22, -.28) # the shrine in the corner, the altar
class Vulcan:
    n, plan, home, gate = 3, (-1.38, -1.38, 1.38, 1.38), KS, (.42, -1.4)
    smoke = ((KA[0], KA[1] + .05, .8),) # where the game lets smoke rise
    def yard(m, f):
        m.ground(3, 'earth', .03, .014, .03); m.prism([(-1.2, -1.2), (.6, -1.3), (1.25, -.7), (1.2, .5), (.5, 1.1), (-.5, .9), (-1.25, .1)], .014, .018, 'godScorch'); m.prism([(KA[0] + .72 * math.cos(i * .57) * (1 + .15 * math.sin(i * 2)), KA[1] - .1 + .58 * math.sin(i * .57)) for i in range(11)], .018, .021, 'godAsh')
        for i in range(24): a = i * 2.4; q = .35 + .035 * i; m.ball(max(-1.2, min(1.2, KA[0] + q * math.cos(a))), max(-1.2, min(1.2, KA[1] + q * math.sin(a))), .02, .022, ('soot', 'godChar', 'stone2')[i % 3], .6, 5)
    def altar(m): # three sides of rough stone, and in the middle the only fire
        x, y = KA; h = .47
        for a, b, c, d, t in ((-.5, .1, .5, .34, h), (-.5, -.3, -.27, .1, h - .02), (.27, -.3, .5, .1, h - .02)): m.box(x + a, y + b, 0, x + c, y + d, t, 'godTufa'); m.box(x + a - .025, y + b - .025, 0, x + c + .025, y + d + .025, .07, 'godTufaL')
        for a, b, c, d, t in ((-.53, .07, .53, .37, h), (-.53, -.33, -.24, .07, h - .02), (.24, -.33, .53, .07, h - .02)): m.box(x + a, y + b, t, x + c, y + d, t + .045, 'godTufaL')
        m.box(x - .27, y + .06, .07, x + .27, y + .098, h - .02, 'soot'); m.box(x - .27, y - .26, 0, x + .27, y + .1, .1, 'godAsh')
        for i in range(6): a = i * 1.05; m.rod((x + .2 * math.cos(a), y - .08 + .14 * math.sin(a), .11), (x - .03 * math.cos(a), y - .07, .24), .032, .022, 'godChar', 7)
        for i, (a, b, k) in enumerate(((0, 0, 3.8), (.1, .03, 2.7), (-.1, .02, 3), (.02, -.08, 2.4), (-.05, -.06, 2.1))): m.turn(x + a, y - .08 + b, .14, [(.028 * k, 0), (.034 * k, .03 * k), (.018 * k, .08 * k), (.002, .13 * k)], 'fire' if i % 2 == 0 else 'godEmber', 8)
    def base(m):
        w = KW; k = 1 if m.stage > 2 else .5; t = .07
        for a, b in (((-w, -w - t), (-w, w + t)), ((w, -w - t), (w, w + t)), ((-w + t, w), (w - t, w)), ((-w + t, -w), (-.36, -w)), ((.36, -w), (w - t, -w))): lowwall(m, a, b, KH * k, 'godTufa', 'godTufaL', t)
        for s in (-1, 1): m.box(s * .42 - .1, -w - .09, 0, s * .42 + .1, -w + .09, KH * k + .12, 'godTufa'); m.box(s * .42 - .12, -w - .1, KH * k + .12, s * .42 + .12, -w + .11, KH * k + .17, 'godTufaL')
    def walls(m):
        slab(m, grow(KS, .03), 0, .08, 'godTufaL'); R = grow(KS, -.05); m.open.append((R, .82)); walls(m, R, .08, .82, 'cream', 'godTufa', 'rbl', .45, 'cream', .2, 'godTufaL'); shut(m, R, 'f', .42, .08, .28, .52, 'oakD', open_=False); m.on(R, 'f', .16, .68, .7, .82, 0, .008, 'soot'); m.on(R, 'f', .3, .54, .74, .82, .008, .014, 'godChar'); m.on(R, 'f', .3, .54, .62, .7, .0855, .089, 'soot'); m.on(R, 'f', .34, .5, .74, .82, .008, .011, 'godChar')
    def roof(m): R = grow(KS, -.05); m.top = pitched(m, R, .82, .24, .18, .15, 'cream', orn='antef', dot='antef', new=(((3, 1, 'Terracotta'),), ())); m.add([(R[0] + .25, R[1] - .004, .83), (R[2] - .25, R[1] - .004, .83), ((R[0] + R[2]) / 2, R[1] - .004, .98)], [(0, 1, 2)], 'soot')
    def garden(m):
        burnt_tree(m, .98, .92); y = KH + .045
        for i in range(6): m.at(0, 0, y); detail.pail(m, KW, -1.05 + .42 * i, 0); m.at() # against the fire that he also sends
        for i in range(6): x = -KW; q = -1.1 + .36 * i; q < .35 and warped(m, x, q, y, i)
        for i in range(4): warped(m, -.95 + .16 * i, KW, y, i + 2)
        for i in range(3): warped(m, -1.1 + .17 * i, -1.12 + .08 * (i % 2), .015, i + 1, 1.5)
        logs(m, .75, -1.2, .42, 7); [m.rod((KS[2] + .12 + .05 * i, 1.2, .02), (KS[2] + .1 + .06 * i, 1.29, .55), .012, None, 'oakL', 5) for i in range(3)]
        for i in range(7): m.ball(KA[0] - .62 - .05 * (i % 3), KA[1] - .1 + .06 * i, .04, .045, 'soot' if i % 2 else 'godChar', .7, 6)
def warped(m, x, y, z, i, k=1.15): a = .02 * (i % 3 - 1); m.turn(x, y, z, [(.03 * k, 0), (.055 * k, .05 * k), (.045 * k, .1 * k)], ('clay', 'oldClay', 'samian')[i % 3], 8); m.turn(x + a, y + .012, z + .09 * k, [(.045 * k, 0), (.058 * k, .03 * k), (.03 * k, .06 * k), (.04 * k, .075 * k)], ('oldClay', 'soot', 'clay')[i % 3], 7)
def burnt_tree(m, x, y): # black on the side of the fire, green on the other
    m.rod((x, y, 0), (x + .02, y + .02, .62), .08, .055, 'godChar', 8); m.rod((x + .035, y + .03, .05), (x + .05, y + .05, .6), .06, .045, 'bark', 7)
    for a, b, h, L in ((-.32, -.12, 1.0, 0), (-.18, -.3, 1.2, 0), (-.05, -.12, 1.38, 0), (-.38, .1, .85, 0)):
        m.rod((x + .02, y + .02, .55), (x + a * .6, y + b * .6, h * .82), .034, .02, 'godChar', 6); m.rod((x + a * .6, y + b * .6, h * .82), (x + a, y + b, h), .02, .005, 'godChar', 5); m.rod((x + a * .6, y + b * .6, h * .82), (x + a * .4, y + b * 1.2, h * .98), .015, .004, 'godChar', 5)
    for a, b, h, r in ((.2, .12, 1.02, .2), (.08, .24, 1.22, .19), (.24, -.05, .82, .15)): bough(m, (x + .03, y + .02, .56), (x + a, y + b, h), r, ('godOakD', 'godOakA', 'godOakL'), round(h * 50), .8, 'bark', .028)


# ---------- Diana: a low shrine among holm oaks ----------
DP, DH, DT = (-.86, .1, .86, 1.3), .12, .84
DC = (-.72, .5, .72, 1.2)
OAKS = [(-1.36, 1.36, 1.86, .54), (1.36, 1.36, 1.72, .53), (-1.45, -.12, 1.6, .5), (1.48, -.3, 1.56, .47), (-1.52, -1.5, 1.12, .36)] # the last one is young, so that the shrine stays free
class Diana:
    n, plan, home, gate, crane = 4, DP, DC, (.62, -1.8), (-1.2, -.5)
    def yard(m, f):
        m.ground(4, 'turf', .07, .014, .04); m.prism([(-.95, -1.95), (-.6, -1.95), (-.72, -1.4), (-.62, -.7), (-.2, -.3), (.35, -.1), (.35, .1), (-.5, .1), (-.85, -.4), (-1.1, -1.2)], .014, .02, 'earth')
        for i in range(30): m.ball(m.r.uniform(-1.8, 1.8), m.r.uniform(-1.8, 1.8), .012, m.r.uniform(.07, .16), ('godMoss', 'turf')[i % 2], .06, 9)
        tarn(m, .5, -1.02, .94, .56); [holm_oak(m, *q) for q in OAKS]
    def altar(m): x, y = -.86, -.62; m.box(x - .2, y - .14, 0, x + .2, y + .14, .24, 'stone2'); m.box(x - .23, y - .17, .22, x + .23, y + .17, .3, 'stone'); detail.moss(m, x - .15, y - .16, .1, 1.3); m.box(x - .1, y - .07, .3, x + .1, y + .07, .31, 'soot'); flame(m, x, y, .31, 1.3)
    def base(m): slab(m, grow(DP, .05), 0, .06, 'stone2'); slab(m, DP, .06, DH, 'stone'); [detail.moss(m, x, y, .07, 1.3) for x, y in ((-.9, .2), (.9, .7), (.3, 1.36), (-.9, 1.1))]; m.box(-.4, -.08, 0, .4, .08, .06, 'stone')
    def walls(m):
        z = DH; m.open.append((DC, DT)); slab(m, DC, z, DT, 'ivory'); slab(m, grow(DC, .012), z, z + .16, 'tufa'); shut(m, DC, 'f', .72, z, .34, .5, 'oakD')
        for s in 'rbl': w = DC[2] - DC[0] if s in 'fb' else DC[3] - DC[1]; [m.on(DC, s, u - .03, u + .03, z, DT, 0, .03, 'oakD') for u in spread(.03, w - .03, 4 if s == 'b' else 3)]
        P = [(x, .2) for x in (-.76, -.27, .27, .76)]
        for x, y in P: m.box(x - .07, y - .07, z, x + .07, y + .07, z + .05, 'stone2'); m.cyl(x, y, z + .05, DT, .05, .043, 'oakL', 9); m.box(x - .11, y - .05, DT - .05, x + .11, y + .05, DT, 'oakL')
        m.hang += [((*a, DT - .08), (*b, DT - .08)) for a, b in zip(P, P[1:])]; [m.box(-.84, y - .05, DT, .84, y + .05, DT + .08, 'oakL') for y in (.2, 1.18)]; [m.box(s * .76 - .05, .14, DT + .01, s * .76 + .05, 1.24, DT + .09, 'oakL') for s in (-1, 1)]
    def roof(m): m.top = pitched(m, (-.8, .16, .8, 1.22), DT + .09, .34, .28, .16, 'ivory', 'oakL', new=((), ((4, 1, 'Umber'),))); mossy(m, 0, 11); mossy(m, 1, 9)
    def garden(m):
        for a in (2.75, 3.7, 4.6, 5.5, .1): torch(m, .5 + .98 * math.cos(a), -1.02 + .6 * math.sin(a), .02, .56)
        ribbons(m, *OAKS[2][:2], .84, .38, 8); ribbons(m, *OAKS[3][:2], .84, .36, 8); offering(m, -.6, -1.5)
        for x, y in ((-1.7, -.5), (1.72, .5), (-1.0, 1.7), (.95, 1.72), (1.7, .8), (1.7, -1.72), (.1, 1.7), (-1.75, -.9)): plants.fernleaf(m, x, y, .2, ('fern', 'fernL', 'fernD')); spray(m, x + .08, y - .06, .01, .16, ('fern', 'fernL', 'bladeA'), x * 9)
def tarn(m, x, y, a, b): # dark water between stones, with leaves on it
    n = 22; ring = [(x + a * math.cos(i * math.tau / n) * (1 + .07 * math.sin(i * 1.9)), y + b * math.sin(i * math.tau / n) * (1 + .08 * math.cos(i * 2.3))) for i in range(n)]
    m.prism([(x + (p - x) * 1.09, y + (q - y) * 1.1) for p, q in ring], .014, .03, 'soil'); m.prism(ring, .03, .036, 'godPool'); m.prism([(x + .12 + (p - x) * .45, y - .06 + (q - y) * .4) for p, q in ring], .036, .038, 'waterS')
    for i, (p, q) in enumerate(ring): r = .06 + .028 * (i * 7 % 4); m.ball(p, q, .035, r, ('stone2', 'rock', 'godMoss', 'rockD')[i % 4], .6, 7)
    for p, q, r in ((-.3, -.16, .07), (-.16, -.24, .055), (.36, .14, .065), (.44, .04, .05)): m.cyl(x + p, y + q, .038, .044, r, None, 'godMoss', 9); m.ball(x + p + .02, y + q, .055, .022, 'whiteF', .8, 6)
    for p in (-.5, -.42, .5, .56): spray(m, x + p, y + .28, .02, .34, ('bladeA', 'bladeL', 'fern'), p * 9, 6)
    detail.ripple(m, x + .05, y + .02, .041, .13)
def offering(m, x, y): # a cut trunk with small gifts on pegs, under red and white wool
    m.cyl(x, y, 0, .72, .075, .055, 'bark', 8); m.cyl(x, y, .72, .728, .05, None, 'cut', 8); [m.cyl(x, y, z, z + .035, .078, None, c, 8) for z, c in ((.3, 'festivalRed'), (.35, 'whiteF'), (.6, 'festivalRed'))]
    for i in range(7): a = i * .95; z = .42 + .05 * (i % 3); c, e = math.cos(a), math.sin(a); m.rod((x, y, z), (x + .12 * c, y + .12 * e, z + .02), .009, None, 'oakL', 4); m.box(x + .12 * c - .022, y + .12 * e - .022, z - .07, x + .12 * c + .022, y + .12 * e + .022, z, ('oldClay', 'bronzeL', 'travL')[i % 3])
    ribbons(m, x, y, .62, .085, 3)


# ---------- Hercules: at the cattle track ----------
HX, HY, HR, HH, HT = -.42, .46, .9, .2, 1.06
class Hercules:
    n, plan, home, gate, crane = 3, (-1.34, -.46, .5, 1.38), (-.9, -.02, .06, .94), (1.2, -1.42), (-1.2, -.95)
    def yard(m, f):
        m.ground(3, 'gravel', .03, .016, .03); m.cyl(HX, HY, .016, .022, 1.0, None, 'pave', 36); P = [(-1.47, -.92 + .03), (-.6, -.98), (.3, -.94), (1.47, -.98), (1.47, -.47), (.4, -.45), (-.5, -.49), (-1.47, -.42)]; m.prism(P, .016, .024, 'godTrod')
        for i in range(26): x = -1.38 + i * .108; y = -.72 + .16 * math.sin(i * 2.1); [m.ball(x + d, y, .024, .022, 'dig', .25, 5) for d in (-.02, .02)] # hoofs
    def altar(m): # his great altar: large rough blocks, older than the town
        x0, y0, x1, y1 = .72, -.22, 1.12, .78
        for k in range(3):
            n = (3, 4, 3)[k]; [m.box(x0 + .012 * ((i + k) % 2), y0 + (y1 - y0) * i / n + .006, .13 * k, x1 - .014 * ((i * 2 + k) % 3), y0 + (y1 - y0) * (i + 1) / n - .006, .13 * (k + 1), ('godTufa', 'tufa', 'tufaL')[(i + k) % 3]) for i in range(n)]
        m.box(x0 + .06, y0 + .3, .39, x1 - .06, y1 - .3, .4, 'soot'); flame(m, .92, .28, .4, 2.2); flame(m, .9, .38, .4, 1.4)
    def base(m):
        for i in range(3): m.cyl(HX, HY, HH * i / 3, HH * (i + 1) / 3, HR - .07 * i, None, ('travA', 'travL')[i % 2], 40); m.cyl(HX, HY, HH * (i + 1) / 3 - .012, HH * (i + 1) / 3 + .002, HR - .07 * i + .012, None, 'travL', 40)
        m.cyl(HX, HY, HH, HH + .006, .74, None, 'pave', 36)
    def walls(m):
        z = HH; r = .46; m.cyl(HX, HY, z, HT, r, None, 'ivory', 32); m.cyl(HX, HY, z, z + .2, r + .01, None, 'tufaL', 32); m.cyl(HX, HY, z + .2, z + .222, r + .02, None, 'travL', 32)
        R = (HX - .25, HY - r - .01, HX + .25, HY); shut(m, R, 'f', .25, z, .26, .56, 'oakD')
        P = [(HX + .7 * math.cos(a), HY + .7 * math.sin(a)) for a in (math.tau * (i + .5) / 12 - math.pi / 2 for i in range(12))]; m.hang += [((*a, HT - .08), (*b, HT - .08)) for a, b in zip(P, P[1:] + P[:1])]; row(m, P, z, HT, False, r=.055, shaft='stucco', trim='travL', foot='stuccoR')
        for a, b, c, k in ((HT, HT + .05, .76, 'travL'), (HT + .05, HT + .12, .74, 'friezeR'), (HT + .12, HT + .15, .8, 'travL')): m.cyl(HX, HY, a, b, c, None, k, 40)
        m.stage == 2 and [m.cyl(HX, HY, HT + .15, HT + .156, .66, None, 'houseRoom', 36)] + [m.rod((HX, HY, HT + .32), (HX + .8 * math.cos(a), HY + .8 * math.sin(a), HT + .18), .024, None, 'woodN', 6) for a in spread(0, math.tau, 13)[1:]]
    def roof(m): # six rings of tiles, each lies a little over the next
        R, z, rise = .96, HT + .12, .36; m.top = z + rise
        for i in range(6):
            a, b = R * (1 - i / 6), max(.05, R * (1 - (i + 1) / 6) - .015); n = (26, 22, 18, 14, 9, 6)[i]; h = lambda q: z + rise * (1 - q / R); P = lambda q, k, u: (HX + q * math.cos(math.tau * (k + .5 * (i % 2)) / n), HY + q * math.sin(math.tau * (k + .5 * (i % 2)) / n), h(q) + u)
            with recolour(m, lambda mat: mat.replace('Cool', 'Apricot')): [m.slope(P(a, k, .022), P(a, k + 1, .022), P(b, k + 1, .004), P(b, k, .004)) for k in range(n)]
        for k in range(26): m.ball(HX + .97 * math.cos(math.tau * k / 26), HY + .97 * math.sin(math.tau * k / 26), z + .03, .03, 'antef', 1.25, 6)
        m.cyl(HX, HY, m.top - .06, m.top + .02, .09, .06, 'antef', 12); m.ball(HX, HY, m.top + .06, .055, 'bronzeL', 1.2, 10)
    def garden(m):
        table(m, -.72, -1.2); stable(m, 1.1, 1.12); cauldron(m, .72, -1.18)
        for x, y, k in ((-.12, -1.3, 1.3), (-.02, -1.22, 1.1), (.08, -1.32, 1.2)): m.jar(x, y, .016, k, 'samian')
        for i in range(3): m.jar(-1.36, -.3 + .13 * i, .016, 1.4, ('oldClay', 'clay', 'samian')[i])
        m.sack(.3, 1.32, .016, 1.4); m.sack(.44, 1.36, .016, 1.2); basket(m, 1.28, -.3, 'bread', 1.3); basket(m, 1.32, -.1, 'yellowP', 1.2)
def table(m, x, y): # food for everybody who carried
    for q in (-.26, .26): m.box(x + q - .03, y - .07, .016, x + q + .03, y + .07, .2, 'oakD')
    m.box(x - .36, y - .1, .2, x + .36, y + .1, .23, 'oakL'); m.box(x - .37, y - .06, .23, x + .37, y + .06, .234, 'pearl')
    for d in (-1, 1): m.box(x - .34, y + d * .2 - .035, .1, x + .34, y + d * .2 + .035, .122, 'oakL'); [m.box(x + q - .02, y + d * .2 - .03, .016, x + q + .02, y + d * .2 + .03, .1, 'oakD') for q in (-.24, .24)]
    for i, k in enumerate(('bread', 'flower', 'yellowP', 'bread')): q = x - .27 + .18 * i; m.dome(q, y, .234, .05, k, .7, 9) if k == 'bread' else m.turn(q, y, .234, [(.04, 0), (.075, .02), (.068, .026)], 'samian', 10) or [m.ball(q + .03 * math.cos(j * 2.1), y + .03 * math.sin(j * 2.1), .27, .025, k, .9, 7) for j in range(3)]
    m.jar(x + .1, y - .06, .234, .65, 'samian')
def stable(m, x, y): # a stall for two oxen: rails, a trough, straw, and a low roof at the back
    m.box(x - .29, y - .3, .016, x + .29, y + .28, .024, 'straw'); X = x + .28
    for q in (-.3, 0, .28): m.rod((X, y + q, 0), (X, y + q, .54 if q > 0 else .36), .022, None, 'oakD', 6)
    for q in (-.29, .29): m.rod((x + q, y + .28, 0), (x + q, y + .28, .56), .022, None, 'oakD', 6)
    for z in (.16, .3): m.rod((X, y - .3, z), (X, y + .28, z), .016, None, 'oakL', 6); m.rod((x - .29, y + .28, z), (x + .29, y + .28, z), .016, None, 'oakL', 6)
    m.box(x - .24, y + .12, .016, x + .24, y + .24, .13, 'oakD'); m.box(x - .22, y + .135, .13, x + .22, y + .225, .15, 'straw'); [m.ball(x - .16 + .08 * i, y + .18, .15, .045, 'wheatL', .6, 7) for i in range(5)]
    m.thatch(x - .27, y + .02, x + .27, y + .3, .47, .16, 'x', 'oakL', .07, layers=3); [m.rod((q, y + .02, 0), (q, y + .02, .48), .018, None, 'oakD', 6) for q in (x - .25, x + .25)]


def cauldron(m, x, y): # for hundreds of guests
    for i in range(10): a = i * 2.4; m.ball(x + .09 * math.cos(a), y + .09 * math.sin(a), .035, .04, ('godEmber', 'godChar', 'soot')[i % 3], .6, 6)
    for i in range(3): a = i * math.tau / 3 + .5; m.rod((x + .2 * math.cos(a), y + .2 * math.sin(a), .016), (x + .15 * math.cos(a), y + .15 * math.sin(a), .3), .016, None, 'iron', 6)
    m.turn(x, y, .12, [(.06, 0), (.17, .07), (.2, .17), (.18, .25), (.205, .275)], 'godBronze', 16); m.cyl(x, y, .37, .378, .17, None, 'samian', 14); [m.ball(x + .1 * math.cos(q), y + .1 * math.sin(q), .385, .03, 'oldClay', .6, 6) for q in (0, 1.6, 3, 4.6)]
    m.rod((x + .05, y, .38), (x + .16, y - .06, .6), .012, None, 'oakL', 5)


# ---------- Portunus: closed, on the quay ----------
PH_, PT = .47, 1.4; PC = (-.68, -.28, .68, 1.14); PP = (-.78, -.4, .78, 1.24)
class Portunus:
    n, plan, home, gate = 3, PP, PC, (.72, -1.3)
    def yard(m, f):
        slab(m, (-1.47, -1.47, 1.47, 1.47), 0, .03, 'tufaD')
        for i in range(8): # the large blocks of a quay, with a kerb at the water
            for j in range(8): g = .3675; x, y = -1.47 + g * i, -1.47 + g * j; m.box(x + .007, y + .007, .03, x + g - .007, y + g - .007, .036 + .003 * ((i * 5 + j * 3) % 3), ('travA', 'tufaL', 'travA', 'travL')[(i * 3 + j * 5) % 4])
        m.box(-1.47, -1.47, .03, 1.47, -1.32, .07, 'travL')
    def altar(m): altar(m, -.86, -.92, .8)
    def base(m): podium(m, PP, PH_, 'tufa', 'travL', 'travA'); flight(m, PP[1], .4, PH_, .56, 7, 'tufa', 'travL', 'travA'); [wear(m, 0, PP[1] - .56 * (1 - i / 7), PH_ * (i + 1) / 7 + .002, .2, .06) for i in range(7)]
    def walls(m):
        z = PH_; R = PC; walls(m, R, z, PT, 'ivory', 'tufaL', '', high=.14)
        for x in spread(R[0] + .02, R[2] - .02, 5): column(m, x, R[3] + .01, z, PT, .058, 'stucco', 'travL')
        for s in (-1, 1): [column(m, s * (R[2] + .01), y, z, PT, .058, 'stucco', 'travL') for y in spread(R[1] + .02, R[3] - .34, 4)]; [column(m, s * x, R[1] - .01, z, PT, .058, 'stucco', 'travL') for x in (.32, .66)]
        shut(m, R, 'f', .68, z, .42, .74, 'godSea', 'bronzeL', open_=False); beam(m, (-.76, -.36, .76, 1.22), PT, PT + .12, 'stucco', 'antef')
        m.hang += [((s * .32, -.36, PT - .06), (s * .66, -.36, PT - .06)) for s in (-1, 1)]
    def roof(m): m.top = pitched(m, (-.76, -.36, .76, 1.22), PT + .12, .33, .26, .17, 'godSea', rake='travL', orn='travL'); hull_relief(m, 0, -.375, PT + .17)
    def sea(m): # what the harbour gave him
        for x in (-.52, .52): beak(m, x, PP[1] - .02, PH_ * .62)
        mast(m, -1.16, -.3, 2.25)
    def garden(m):
        Portunus.sea(m)
        for x in (-1.08, .0, 1.08): m.box(x - .17, -1.45, .07, x - .07, -1.34, .4, 'tufaL'); m.box(x + .07, -1.45, .07, x + .17, -1.34, .4, 'tufaL'); m.box(x - .07, -1.45, .34, x + .07, -1.34, .4, 'tufaL'); m.box(x - .07, -1.45, .07, x + .07, -1.34, .2, 'tufaL'); m.box(x - .14, -1.44, .4, x + .14, -1.35, .44, 'travL'); detail.line(m, [(x + a, -1.4 + b, c) for a, b, c in ((-.02, -.08, .24), (0, .08, .25), (.08, .16, .08), (.24, .18, .08))], .018, 'rope') # pierced, so that a rope can go through
        barge(m, 1.17, .36); detail.coil(m, .98, -.62, .036, .13); detail.coil(m, -1.2, .02, .036, .12)
        for i in range(7): wine(m, .74 + .13 * (i % 4), -1.0 - .14 * (i // 4), .036, 1.1, ('oldClay', 'terra', 'samian')[i % 3])
        for x, y, z, k in ((-1.2, .5, .03, .15), (-1.18, .84, .03, .13), (-1.2, .52, .33, .11)): m.box(x - k, y - k, z, x + k, y + k, z + 2 * k, 'oakL'); [m.box(x - k - .008, y - k - .008, z + q * k, x + k + .008, y + k + .008, z + q * k + .025, 'oakD') for q in (.35, 1.5)]
        m.sack(-1.1, 1.18, .036, 1.4); m.sack(-1.28, 1.14, .036, 1.2)
        for i in range(5): wine(m, -.5 + .15 * i, 1.38, .036, 1.05, ('terra', 'oldClay', 'samian')[i % 3])
def beak(m, x, y, z): # the bronze ram of a ship, fixed to the foot of the temple
    m.box(x - .07, y - .05, z - .07, x + .07, y + .02, z + .09, 'oakD')
    for d in (-.045, .01, .065): m.rod((x, y - .03, z + d), (x, y - .27 + .05 * abs(d - .01) * 10, z + d * .8), .03, .012, 'godBronze', 6)
    m.rod((x, y - .04, z + .1), (x, y - .2, z + .2), .024, .014, 'godBronze', 6)
def hull_relief(m, x, y, z): # a ship in the gable
    P = [(x - .24, y, z + .09), (x - .17, y, z + .01), (x + .17, y, z + .01), (x + .26, y, z + .11), (x + .19, y, z + .07), (x - .19, y, z + .07)]; m.add(P, [tuple(range(6))], 'travL'); m.rod((x, y - .005, z + .06), (x, y - .005, z + .24), .01, None, 'travL', 5); m.add([(x - .1, y - .004, z + .1), (x + .1, y - .004, z + .1), (x + .08, y - .004, z + .21), (x - .08, y - .004, z + .21)], [(0, 1, 2, 3)], 'pearl')
def mast(m, x, y, high): # the mast of the first ship that came home
    m.box(x - .12, y - .12, .03, x + .12, y + .12, .13, 'travA'); m.rod((x, y, .1), (x, y, high), .035, .02, 'oakL', 8); z = high - .32; m.rod((x - .42, y, z), (x + .42, y, z), .02, None, 'oakL', 6)
    for s in (-1, 1): m.rod((x, y, high - .06), (x + s * .42, y, z), .007, None, 'rope', 4); m.rod((x, y, high - .1), (x + s * .1, y + .34, .05), .007, None, 'rope', 4)
    for k in range(6): a = x - .36 + .12 * k; m.rod((a, y - .01, z - .02), (a + .12, y - .01, z - .02), .036, .03, 'linen' if k % 2 else 'canvas', 7)
    n = 7; F = lambda i, t: (x + .05 * i, y + .02 * math.sin(i * 1.1), high - .02 - .15 * t + .012 * math.sin(i * 1.3)); [m.add([F(i, 0), F(i + 1, 0), F(i + 1, 1 - .5 * (i == n - 1)), F(i, 1)], [(0, 1, 2, 3)], 'godSea' if t else 'godSea') for t in (1,) for i in range(n)]
def barge(m, x, y): # upside down on low trestles, freshly tarred: the gift of the bargemen
    for q in (-.3, .3): [m.box(x + s * .15 - .025, y + q - .03, .035, x + s * .15 + .025, y + q + .03, .13, 'oakD') for s in (-1, 1)]; m.box(x - .22, y + q - .03, .12, x + .22, y + q + .03, .16, 'oakL')
    n = 14; Q = []; A = ((-1, 0), (-.97, .4), (-.72, .78), (0, 1), (.72, .78), (.97, .4), (1, 0))
    for i in range(n + 1): t = -1 + 2 * i / n; w = .21 * (1 - abs(t) ** 2.2) + .012; h = .25 * (1 - .45 * abs(t) ** 3); Q.append([(x + w * a, y + .52 * t, .15 + h * b) for a, b in A])
    for a, b in zip(Q, Q[1:]): [m.add([a[k], a[k + 1], b[k + 1], b[k]], [(0, 1, 2, 3)], ('godTar', 'godTarL', 'godTar', 'godTarL', 'godTar', 'godTarL')[k]) for k in range(6)]
    detail.line(m, [q[3] for q in Q], .024, 'oakL'); [detail.line(m, [q[k] for q in Q], .012, 'godChar') for k in (1, 2, 4, 5)]; [detail.line(m, [q[k] for q in Q], .018, 'oakD') for k in (0, 6)]; m.turn(x - .1, y - .66, .036, [(.05, 0), (.07, .08), (.06, .085)], 'godChar', 9); m.rod((x - .1, y - .66, .1), (x - .02, y - .6, .3), .01, None, 'oakL', 5)
def wine(m, x, y, z, k, mat): m.turn(x, y, z, [(.02 * k, 0), (.055 * k, .06 * k), (.06 * k, .16 * k), (.026 * k, .23 * k), (.022 * k, .29 * k), (.034 * k, .31 * k)], mat, 9); [detail.line(m, [(x + s * .024 * k, y, z + .28 * k), (x + s * .055 * k, y, z + .26 * k), (x + s * .045 * k, y, z + .19 * k)], .008, mat) for s in (-1, 1)]



# ---------- the stages ----------
GODS = {'jupiter': Jupiter, 'minerva': Minerva, 'venus': Venus, 'mercury': Mercury, 'vulcan': Vulcan, 'diana': Diana, 'hercules': Hercules, 'portunus': Portunus}
OWN_WALLS = ('vulcan', 'diana', 'hercules') # their plan fits no other, so they have a stage 2 of their own
def first_works(m, n, h, e):
    """The trench is dug and the first stones lie in it. An altar of any of the gods may come on top, on this side or on the
    opposite one. So the places of all eight stay low and empty: see "altar" in godPoints.json."""
    for s in (-1, 1): building.trench(m, -e - .1, s * e, e + .1, s * e); building.trench(m, s * e, -e + .1, s * e, e - .1)
    T = ('tufa', 'tufaL', 'tufa', 'tufaD'); building.course(m, -e - .07, e - .07, e + .07, e + .07, .1, T, seed=1); building.course(m, -e - .07, e - .06, e * .3, e + .06, .1, T, z=.118, seed=2)
    building.course(m, -e - .07, -e * .2, -e + .07, e - .07, .1, T, seed=3); n > 2 and building.course(m, e - .07, e * .35, e + .07, e - .07, .1, T, seed=4)
    building.profiles(m, e, .13 if n == 2 else .18, .24 if n == 2 else .3); detail.prints(m, (-e * .7, -e * .6), (e * .5, e * .6), .018, 2 * n + 2, 'dig')
    building.dug(m, -e + .16, e * .12, e - .16, e - .14); building.trench(m, -e + .1, 0, e - .1, 0, .07) # the wall between the room and the porch
    for k in range(2): m.box(-.1 + .1 * k, -e - .2, .03, -.01 + .1 * k, -e + .22, .05, ('woodN', 'woodL')[k]) # two boards over the trench
    m.r.seed(n + 7)
    for i in range(6 * n): x, y = m.r.uniform(-e, e) * .8, m.r.uniform(-e, -.1) * .85; g = m.r.uniform(.05, .11); m.box(x - g, y - g * .4, .0162, x + g, y + g * .4, .0172, ('wayA', 'spoilA', 'trenchL')[i % 3])
    if n == 2:
        building.spoil(m, -.86, -.3, -.86, .5, .07, .08); building.shelter(m, .72, .74, .17, .13, .4, math.pi / 4, bench=False); blocks(m, -.94, -.94, (2, 1), 'tufa', (.17, .14, .11)); m.basket(.5, .88, 0, .9); return
    x = h - .28; building.ways(m, [(x + .2, -h * .55), (x - .06, -h * .4), (x - .04, h * .28)], .1); building.sledge(m, x - .03, -h * .12, 0, 'tufaL')
    building.spoil(m, -h + .25, -e * .9, -h + .25, e * .45, .1, .13); building.spoil(m, -e * .15, h - .2, e * .8, h - .2, .09, .11)
    building.shelter(m, -h + .46, h - .44, .27 if n == 3 else .34, .19 if n == 3 else .24, .5, math.pi / 4); building.hearth(m, -h + (.98 if n == 3 else 1.14), h - .22, .8 if n == 3 else 1)
    blocks(m, h - .68, -h + .13, (3, 2, 1), 'tufa', (.18, .15, .11))
    if n == 3: return
    blocks(m, h - .74, -h + .36, (4, 3), 'tufaL', (.16, .14, .11)); logs(m, h - .22, h * .4, .62, 6, 'y'); building.shears(m, -h + .52, -e * .1, 1.0, 'travL', .32)
    lime_pit(m, -h + .42, -h + .3); m.turn(-h + .85, -h + .3, .014, [(.19, 0), (.1, .08), (.01, .13)], 'gravel', 10); spade(m, -h + .92, -h + .24, .05)
    if n == 5: bricks(m, h - .42, .1, 3, 3, 5); blocks(m, -e * .8, -h + .14, (3, 2), 'travL', (.2, .16, .13)); tools.survey(m, -.1, .2, .75)
def floor_inside(m, n, a): # earth in the shade of the walls, and what the masons need there
    slab(m, (-a + .1, -a + .1, a - .1, a - .1), .25, .262, 'trenchD'); m.off.z = .26; m.r.seed(n); w = a - .14
    for i in range(3 + 2 * n): x, y = m.r.uniform(-w, w) * .85, m.r.uniform(-w, w) * .85; m.box(x - .09, y - .05, 0, x + .09, y + .05, .003, 'wayB' if i % 3 else 'wayA')
    for k in range(3): m.box(-w * .9, -.1 + .085 * k, .005, w * .9 - .06 * (k % 2), -.03 + .085 * k, .022, 'woodL' if k % 2 else 'woodN')
    bricks(m, -w * .9, w * .55, min(4, n), 2, 3); lime_pit(m, w * .45, w * .6, .14, .1); detail.pail(m, w * .2, w * .25, .005, 'water')
    if n > 3: blocks(m, -w * .85, -w * .7, (3, 2), 'tufa', (.17, .14, .11)); logs(m, w * .1, -w * .75, .7, 5); basket(m, w * .7, -w * .3, 'lime2')
    m.off.z = 0
def site(m, n, f): # the ground for any god of this size. The same from all sides at stage 1, and from opposite sides at stage 2
    m.r.seed(n + 40); h = n / 2; e = {2: .62, 3: .82, 4: 1.12, 5: 1.6}[n]; m.public = True
    if f == 1: m.ground(n, 'siteE', .1, .016, .03); first_works(m, n, h, e); return
    slab(m, (-h + .04, -h + .04, h - .04, h - .04), 0, .016, 'earth')
    a = e - .12; slab(m, (-e, -e, e, e), .016, .24, 'tufa'); slab(m, (-e - .03, -e - .03, e + .03, e + .03), .2, .25, 'travL'); floor_inside(m, n, a)
    for i in range(2): # each half is the other, turned round
        m.r.seed(n + 40); m.rot = i * math.pi; m.off.z = .25
        for q in ((-a, -a, -.2, -a + .12), (.2, -a, a, -a + .12), (a - .12, -a + .12, a, a - .12)): rough_wall(m, *q, .62, 'rawbrick' if n < 5 else 'tufaL', .1)
        m.box(-.26, -a - .01, .42, .26, -a + .13, .5, 'woodN'); scaffold(m, (-a, -a, a, a), [.34], .84, .13, .44, 'fr', have='frbl', braces=False, cloth=(('r', a * .5, a * .5 + .5, .36, .74, 'linen'),)); m.off.z = 0
        ladder(m, (a * .55, -e - .3, 0), (a * .55, -a - .14, .74)); n > 2 and (blocks(m, -h + .15, -h + .1, (2, 1), 'marble', (.17, .15, .11)), logs(m, h - .75, -h + .12, .55, 6)); n > 3 and (bricks(m, -.2, -h + .16, 4, 2, 4), basket(m, .5, -h + .24, 'lime2', 1.2))
    m.rot = 0; top = {2: 1.5, 3: 1.75, 4: 2.0, 5: 2.5}[n]; d = a * .62 # two poles over the middle and a stone on a rope
    for s in (-1, 1): m.rod((s * d, -s * .12, .26), (0, 0, top), .04, .028, 'wood', 7); m.rod((0, 0, top), (s * .1, s * (e + .05), .25), .007, None, 'rope', 4)
    m.rod((0, 0, top), (0, 0, top - .5), .008, None, 'rope', 4); m.box(-.12, -.09, top - .68, .12, .09, top - .5, 'marble'); m.box(-.05, -.05, top - .12, .05, .05, top - .02, 'woodD')
def works(m, god, stage): # what stands about while people build
    x0, y0, x1, y1 = god.home; h = god.n / 2; P = god.plan
    if stage == 2:
        m.at(0, 0, m.floor); scaffold(m, god.home, [.34], .84, .1, .42, 'rbl', have='rblf', cloth=(('r', .2, .7, .36, .76, 'linen'),)); m.at()
        for R, z in m.open: rafters(m, R, z)
    else: scaffold(m, (x0 + .1, y1 - .2, x1 - .1, y1), [.5, .9], 1.25, .2, .45, 'b', have='rbl', braces=False)
    X, Y = getattr(god, 'crane', (-h + .3, -h + .5)); high = max([1.2] + [z for _, z in m.open]) + {2: .5, 3: .8}[stage]
    if god is not Vulcan: crane(m, X, Y, (P[0] + .1, max(P[1] - .12, Y + .2), high), .13 if god.n == 2 else .21, {2: 'marble', 3: 'terra'}[stage], .42, ((X - .18, max(-h + .13, Y - .4)), (X - .18, min(h - .1, Y + .9))))
    if god.n > 2: logs(m, h - .8, -h + .12, .5, 5); stage == 3 and tiles(m, h - .6, -h + .4, 6, 'tileC'); basket(m, h - .2, -h + .75, 'lime2')
def rafters(m, R, z):
    x0, y0, x1, y1 = grow(R, -.09); slab(m, (x0, y0, x1, y1), z, z + .006, 'houseRoom'); n = max(3, round((y1 - y0) / .3))
    for i in range(n): y = y0 + .05 + (y1 - y0 - .1) * i / (n - 1); m.box(x0 - .05, y - .025, z + .006, x1 + .05, y + .025, z + .06, 'woodN')
    m.box((x0 + x1) / 2 - .03, y0 - .04, z + .06, (x0 + x1) / 2 + .03, y1 + .04, z + .11, 'woodL')
def altar_of(m, name): begin(m, name); m.stage = 1; GODS[name].altar(m) # on the shared ground of stage 1 and 2
def temple(m, name, f):
    god = GODS[name]; begin(m, name); m.stage = f; god.yard(m, f); god.altar(m)
    m.floor = {'jupiter': JH, 'minerva': MH, 'venus': VH, 'mercury': CH, 'vulcan': .02, 'diana': DH, 'hercules': HH, 'portunus': PH_}[name]
    with recolour(m, lambda mat: PLAIN.get(mat, mat) if f < 4 else mat):
        god.base(m); god.walls(m)
        if f > 2: god.roof(m)
    god.garden(m) if f == 4 else works(m, god, f)
def festoon(m, a, b, sag, r=.042): # thick leaves with bunches of flowers, and red ribbons at both ends
    n = max(6, round(math.dist(a, b) / .042))
    for i in range(n + 1): t = i / n; p = [a[j] + (b[j] - a[j]) * t for j in range(3)]; m.ball(p[0], p[1], p[2] - sag * 4 * t * (1 - t), r * (.75 + 1.4 * t * (1 - t)), ('whiteF', 'flower', 'yellow')[i % 3] if abs(t - .5) < .13 or i % 6 == 3 else ('leafA', 'leafC')[i % 2], 1, 7)
def knots(m, spans): # red ribbons where garlands meet, each once
    for x, y, z in sorted({tuple(round(q, 3) for q in p) for a, b, _ in spans for p in (a, b)}): m.ball(x, y, z, .046, 'flower', 1, 7); m.box(x - .022, y - .022, z - .2, x + .022, y + .022, z, 'festivalRed')
def lamp(m, x, y, z): m.turn(x, y, z, [(.025, 0), (.045, .02), (.035, .03)], 'oldClay', 8); m.ball(x, y, z + .05, .026, 'fire', 1.6, 6)
def feast(m, name): # garlands under the roof, a gate of poles with cloths, and lamps on the way in
    god = GODS[name]; temple(m, name, 4); spans = [(a, b, .14) for a, b in m.hang]; h = god.n / 2; m.cover('bare'); w, y = god.gate; x0 = VX if god is Venus else 0
    E = [((R[0], R[1], R[2], R[3]), z - .05) for R, z in m.open] if name != 'vulcan' else [((-KW, -KW, KW, KW), KH - .02), (grow(KS, -.05), .8)]
    for R, z in E:
        X0, Y0, X1, Y1 = grow(R, .08); C = [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]
        for i in range(4):
            a, b = C[i], C[(i + 1) % 4]; n = max(2, round(math.dist(a, b) / .42)); P = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z) for t in spread(0, 1, n + 1)]; spans += [(p, q, .1) for p, q in zip(P, P[1:]) if not (name == 'vulcan' and z < .6 and i == 0 and abs((p[0] + q[0]) / 2) < .4)]
    if god is Diana: # garlands from tree to tree, and lamps along the water
        A = [(x, y, .86) for x, y, *_ in OAKS]; spans += [(A[i], A[j], .2) for i, j in ((2, 0), (3, 1), (0, 1), (4, 2))] + [((*q[:2], .86), (x0 + s * w, y, .97), .22) for s, q in ((-1, OAKS[4]), (1, OAKS[3]))]
        for i in range(16): a = i * math.tau / 16; lamp(m, .5 + .8 * math.cos(a), -1.02 + .45 * math.sin(a), .045)
    knots(m, spans)
    for a, b, sag in spans: festoon(m, a, b, sag)
    top = .95 if god.n < 5 else 1.3
    for s in (-1, 1): # the cloths
        x = x0 + s * w; m.cyl(x, y, .02, top + .12, .02, .016, 'oakL', 6); m.ball(x, y, top + .15, .035, 'godGold', 1, 8); m.rod((x - .13, y, top + .06), (x + .13, y, top + .06), .014, None, 'oakD', 5)
        for i in range(5): a = x - .12 + .048 * i; m.box(a, y - .012 - .008 * (i % 2), top - .42 + .04 * abs(i - 2), a + .048, y + .012, top + .06, ('festivalRed', 'whiteF')[i % 2])
        for i in range(4 if god.n > 2 else 2): lamp(m, x0 + s * (w + .12 if w < .5 else w - .12), y + .2 + .2 * i, .03)
    festoon(m, (x0 - w, y, top + .02), (x0 + w, y, top + .02), .16)
    m.r.seed(12)
    for i in range(round(30 * h)): m.ball(x0 + m.r.uniform(-w, w) * .7, y + m.r.uniform(-.05, .5), .034, .026, m.r.choice(ROSES + ('flower',)), .3, 5)


# ---------- the table ----------
def drawn(name): return lambda m, f, v: temple(m, name, f)
def alone(draw, name): return lambda m, f, v: draw(m, name)
def ground(n): return lambda m, f, v: site(m, n, f)
# name: (function, size in tiles, stages, variants)
MODELS = {'god_' + name: (drawn(name), god.n, [2, 3, 4] if name in OWN_WALLS else [3, 4], 1) for name, god in GODS.items()} | {f'godsite{n}': (ground(n), n, [1, 2], 1) for n in (2, 3, 4, 5)}
MODELS |= {'godaltar_' + name: (alone(altar_of, name), god.n, [1], 1) for name, god in GODS.items()} | {'godfeast_' + name: (alone(feast, name), god.n, [1], 1) for name, god in GODS.items()}
TWO_SIDES = {f'godsite{n}' for n in (2, 3, 4, 5)}
NO_SHADE = {'godfeast_' + name for name in GODS}

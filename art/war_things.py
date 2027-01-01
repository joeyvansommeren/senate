# Walls, engines and the shops of war. A wall runs along x and its outside looks to -y.
# Nobody works in the picture of a building site: war_points.py tells the game where its builders stand.
import math, random
from mathutils import Vector
import kit, works_roofs, roof_families
from kit import S
from people import put, body, Build, tool
from roof_steps import family_of
from work import stand
import fire as flames, soldiers as men

S.update({
    'warAshA': ('#bfb195', '#b1a386', 6, ''), 'warAshB': ('#ada083', '#9f9276', 6, ''), 'warAshC': ('#cdc1a6', '#bfb398', 6, ''), 'warAshD': ('#9b8f76', '#8d8169', 6, ''), 'warAshNew': ('#e6dcc4', '#d9ceb4', 6, ''),
    'warMortar': ('#7b6d58', '#6c5f4d', 8, ''), 'warWbrick': ('#b98d6f', '#a97d61', 9, 'brick'), 'warWbrickN': ('#cd9a78', '#bf8c6b', 9, 'brick'), 'warWalkway': ('#c0ad88', '#ad9a76', 9, 'flag'), 'warCrack': ('#4a3c33', '#3d312a', 8, ''),
    'warTurf': ('#7f8a52', '#6e7946', 16, ''), 'warTurfL': ('#929a60', '#838c55', 16, ''), 'warSoilW': ('#9a7f59', '#846b4a', 12, ''), 'warDitch': ('#5d4c37', '#4e3f2d', 9, ''), 'warDitchD': ('#41352a', '#372c23', 9, ''), 'warStake': ('#8f7350', '#77603f', 14, ''), 'warStakeL': ('#ab8c62', '#947750', 14, ''), 'warWbrickO': ('#a47a62', '#946c56', 9, 'brick'), 'warStreak': ('#8f6e58', '#83634e', 9, ''), 'warRut': ('#94846a', '#877760', 8, ''), 'warDogS': ('#b39468', '#9d8058', 12, ''), 'warEmberD': ('#8a4a32', '#6f3a28', 14, ''), 'warStrapH': ('#a87f50', '#946d42', 8, ''), 'warWaterD': ('#4c7480', '#3f636e', 9, ''), 'warCatT': ('#b08a5a', '#9a774b', 14, ''), 'warGapS': ('#4a372a', '#3d2d22', 9, ''), 'warCreamS': ('#e6dabb', '#d6c9a8', 8, ''), 'warPathL': ('#cdb68c', '#bfa87e', 8, ''), 'warSootG': ('#7d6a54', '#6d5b47', 14, ''), 'warSlagG': ('#5c5f63', '#4b4e52', 9, ''), 'warDungD': ('#6b5536', '#5a462b', 9, ''), 'warCutw': ('#dcc094', '#cbad80', 12, ''),
})
WALK = 60 / 48.99   # the walk behind the breast wall
LEVEL = 36 / 48.99  # one level of the ground
OUT, IN = -.23, .23 # the two faces
BASE = .42          # so high the stone goes; above it bricks
TONES = ('warAshA', 'warAshC', 'warAshB', 'warAshA', 'warAshD', 'warAshC', 'warAshA', 'warAshB')
V = lambda *v: Vector(v)

def blocks(m, x0, x1, y0, y1, z0, z1, high=.14, long=.25, new=()):
    """Courses of cut stone. The pattern closes after one tile, so the next piece goes on in the same row."""
    n = max(1, round((z1 - z0) / high)); h = (z1 - z0) / n; g = .0075; m.box(x0 + .001, y0 + .016, z0, x1 - .001, y1 - .016, z1, 'warMortar')
    for j in range(n):
        shift = (j % 2) * long / 2; i = math.floor((x0 - shift) / long)
        while i * long + shift < x1 - 1e-6:
            a, b = i * long + shift, (i + 1) * long + shift; c, d = max(a, x0), min(b, x1); k = i % round(1 / long); paint = 'warAshNew' if (k, j) in new else TONES[(k * 3 + j * 5) % 8]
            m.box(c + (g if c == a else 0), y0 + .006 * ((k + j) % 2), z0 + j * h + g, d - (g if d == b else 0), y1 - .006 * ((k + j) % 2), z0 + (j + 1) * h - g, paint); i += 1
def bare(m, x0, x1, ground=0, top=WALK, y0=OUT, y1=IN, back=True):
    """The wall itself: a stone foot that leans a little, courses of brick, and one sill of stone below the walk."""
    m.box(x0, y0 - .045, ground, x1, y1 + (.02 if back else 0), ground + .05, 'warAshD'); blocks(m, x0, x1, y0 - .02, y1 + (.01 if back else 0), ground + .05, ground + BASE)
    m.box(x0, y0, ground + BASE, x1, y1, top - .07, 'warWbrick')
    m.box(x0, y0 - .03, top - .07, x1, y1 + .03, top - .012, 'warAshC'); m.box(x0, y0 - .02, top - .012, x1, y1 + .02, top, 'warWalkway')
SILL, TOP, DEEP = .14, .3, .1
def crest(m, x0, x1, top=WALK, y=OUT - .02, broken=False, merlons=(-.25, .25), wide=.145, seed=1):
    """The breast wall: a low sill, broad teeth with a sloping cap, and narrow gaps between them."""
    r = random.Random(seed)
    if broken:
        m.box(x0, y, top, -.12, y + DEEP, top + SILL, 'warWbrick'); m.box(-.12, y, top, .06, y + DEEP, top + .06, 'warWbrick'); m.box(.3, y, top, x1, y + DEEP, top + SILL * .8, 'warWbrick')
        m.box(-.25 - wide, y, top + SILL, -.2, y + DEEP, top + .24, 'warWbrick'); m.box(-.2, y, top + SILL, -.14, y + DEEP, top + .19, 'warWbrick')
        for i in range(9): a, b, k = r.uniform(-.12, .42), r.uniform(y + DEEP, .1), r.uniform(.022, .042); m.box(a, b, top, a + k * 1.6, b + k, top + k, r.choice(('warWbrick', 'warAshA', 'warAshC')))
        return
    m.box(x0, y, top, x1, y + DEEP, top + SILL, 'warWbrick'); m.box(x0, y - .012, top + SILL - .025, x1, y + DEEP + .012, top + SILL, 'warAshC')
    for c in merlons:
        a, b = max(x0, c - wide), min(x1, c + wide); m.box(a, y, top + SILL, b, y + DEEP, top + TOP - .05, 'warWbrick'); e = .014; z = top + TOP - .05
        m.add([(a - e, y - e, z), (b + e, y - e, z), (b + e, y + DEEP + e, z), (a - e, y + DEEP + e, z), (a, y + DEEP * .4, z + .05), (b, y + DEEP * .4, z + .05)], [(3, 2, 1, 0), (0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], 'warAshC')

def wall(m, f, v):
    """f: 1 the wall, 2 the breast wall as a layer, 3 a broken breast wall as a layer."""
    bare(m, -.5, .5)
    if f > 1: m.cover('lit'); crest(m, -.5, .5, broken=f == 3)
def wallsite(m, f, v):
    """f: 1 pegs, a line and the trench with its first stones, 2 the stone foot and half the bricks between poles."""
    if f == 1:
        m.box(-.5, -.3, .002, .5, .3, .006, 'warSoilW'); m.box(-.5, -.26, .006, .5, .26, .009, 'warDitch'); r = random.Random(8 + v)
        for i in range(7): x = -.46 + i * .145; m.box(x, -.2 + .02 * (i % 2), .009, x + .13, -.05, .05 + .012 * (i % 3), TONES[i]); i < 4 and m.box(x + .02, .0, .009, x + .14, .16, .045, TONES[i + 1])
        for y in (-.36, .36): [m.rod((x, y, 0), (x, y, .16), .014, None, 'warStakeL', 5) for x in (-.4, .4)]; m.rod((-.5, y, .13), (.5, y, .13), .005, None, 'rope', 4)
        for i in range(12): m.ball(r.uniform(-.45, .45), .42 + r.gauss(0, .025), .01, r.uniform(.02, .045), 'warSoilW', .7, 6)
        return
    m.box(-.5, OUT - .045, 0, .5, IN + .02, .05, 'warAshD'); blocks(m, -.5, .5, OUT - .02, IN + .01, .05, BASE); m.box(-.5, OUT, BASE, .5, IN, .74, 'warWbrick'); m.box(-.5, OUT, .74, -.05, IN, .84, 'warWbrick'); m.box(-.5, OUT, .84, -.27, IN, .9, 'warWbrick'); m.box(-.5, OUT + .01, .74, .5, IN - .01, .745, 'warMortar')
    for x in (-.38, .12): m.rod((x, OUT - .15, 0), (x, OUT - .15, 1.12), .015, None, 'warBeamL', 6); m.rod((x, OUT - .16, .62), (x, OUT + .03, .62), .012, None, 'warBeamL', 5)
    m.rod((-.5, OUT - .15, .6), (.5, OUT - .15, .6), .012, None, 'warBeamL', 5); m.box(-.5, OUT - .15, .632, .5, OUT - .05, .648, 'warPlankW'); [m.box(.1 + .07 * i, OUT - .13, .648, .16 + .07 * i, OUT - .08, .685, 'warWbrickN') for i in range(4)]; m.turn(-.2, OUT - .1, .648, [(.03, 0), (.045, .05), (.04, .05)], 'warBeamD', 9)
def arms(m, f): # the two halves of a corner. f 1: the outside is on the long side. f 2: the outside is in the nook
    end = -OUT + .02
    if f == 1:
        bare(m, -.5, end - .0015); m.rot = math.pi / 2; bare(m, -end + .0015, .5, top=WALK - .002); m.rot = 0
        crest(m, -.5, end + .001, merlons=(-.25, .1), wide=.145); m.rot = math.pi / 2; crest(m, -end + DEEP, .5, merlons=(.25,)); m.rot = 0
    else:
        bare(m, -.5, IN); m.rot = -math.pi / 2; bare(m, IN - .04, .5, top=WALK - .002); m.rot = 0
        crest(m, -.5, OUT + DEEP, merlons=(-.36,), wide=.11); m.rot = -math.pi / 2; crest(m, -OUT + .02, .5, merlons=(.38,), wide=.1); m.rot = 0
def wallcorner(m, f, v):
    arms(m, f)
    if f == 1: # corner stones, long and short in turn
        e = -OUT + .035
        for j in range(8): z = BASE + .03 + j * .092; a, b = (.17, .09) if j % 2 else (.09, .17); m.box(e - a, -e, z, e, -e + b, z + .078, ('warAshC', 'warAshA')[j % 2])
def cut(m, x0, x1, y0, y1, low, z1, paint):
    """A block whose foot follows the hill. low = the height of the ground at x."""
    a, b = low(x0), low(x1); m.add([(x0, y0, a), (x1, y0, b), (x1, y1, b), (x0, y1, a), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], paint)
def wallend(m, f, v):
    """The wall stops here: a pier with corner stones, and the breast wall goes round it. f 1: it ends at +x. f 2: three walls meet, the third goes to +y."""
    if f == 1:
        e = .2; bare(m, -.5, e - .1); m.box(e - .1, OUT - .05, 0, e + .06, IN + .05, .05, 'warAshD'); blocks(m, e - .1, e + .02, OUT - .03, IN + .03, .05, BASE + .001, .14, .12)
        m.box(e - .1, OUT - .01, BASE + .001, e, IN + .01, WALK - .071, 'warWbrick'); m.box(e - .1, OUT - .034, WALK - .071, e + .035, IN + .034, WALK - .011, 'warAshC'); m.box(e - .1, OUT - .021, WALK - .011, e + .02, IN + .021, WALK + .0015, 'warWalkway')
        for y, t in ((OUT - .02, 1), (IN + .02, -1)):
            for j in range(8): z = BASE + .03 + j * .092; a = .17 if j % 2 else .09; m.box(e + .012, y, z, e - a, y + t * (.09 if j % 2 else .17), z + .078, ('warAshC', 'warAshA')[j % 2])
        crest(m, -.5, e + .001, merlons=(-.25, .06), wide=.145); m.rot = math.pi / 2; crest(m, OUT + DEEP - .02, IN + .02, y=-e - .02, merlons=(.12,), wide=.12); m.rot = 0
    else:
        bare(m, -.5, .5); m.rot = math.pi / 2; bare(m, IN + .012, .5, top=WALK - .002); m.rot = 0; crest(m, -.5, .5); m.rot = -math.pi / 2; m.rot = 0
def wallstep(m, f, v): # the ground goes up one level along x (v 0) or down (v 1). Six steps lead up. z = 0 is the lower ground
    s = 1 if not v else -1; n = 6; ground = lambda x: LEVEL * (s * x + .5); high = .14
    for i in range(n):
        a, b = sorted((s * (-.5 + i / n), s * (-.5 + (i + 1) / n))); top = WALK + LEVEL * (i + .5) / n
        cut(m, a, b, OUT, IN, ground, top - .055, 'warWbrick'); m.box(a, OUT - .03, top - .055, b, IN + .03, top - .004, 'warAshC'); m.box(a, OUT - .012, top - .004, b, IN + .01, top, 'warWalkway')
    for j in range(math.ceil((LEVEL + BASE) / high)): # level courses of stone. The hill hides their feet
        shift = (j % 2) * .125
        for i in range(-3, 3):
            a, b = max(-.5, i * .25 + shift), min(.5, (i + 1) * .25 + shift); z0, z1 = j * high, (j + 1) * high; mid = ground((a + b) / 2)
            if b - a < .02 or z0 > mid + BASE - .1 or z1 <= min(ground(a), ground(b)) + .02: continue
            q = lambda x: min(z1 - .012, max(z0 + .006, ground(x))); cut(m, a + .006, b - .006, OUT - .022, IN + .022, q, z1 - .006, TONES[((i % 4) * 3 + j * 5) % 8])
    for i in range(3):
        a, b = sorted((s * (-.5 + i / 3), s * (-.5 + (i + 1) / 3))); crest(m, a, b, WALK + LEVEL * (i + .5) / 3 - .02, merlons=((a + b) / 2,), wide=.1)
def wallmark(m, f, v):
    """What happened to a stretch, as a layer over it. f 1: a piece has been broken out. f 2: in repair. f 3: years of rain and sun, for one stretch in four."""
    r = random.Random(5 + v); bare(m, -.5, .5); crest(m, -.5, .5); m.cover('lit'); y = OUT - .001; Y = OUT - .02
    if f == 1:
        edge = [(-.15, 1.2), (-.17, 1.06), (-.1, .98), (-.13, .86), (-.03, .8), (.03, .7), (.1, .79), (.15, .77), (.13, .92), (.2, 1.0), (.17, 1.1), (.2, 1.2)]; m.add([(a, y - .006, b) for a, b in edge], [tuple(range(len(edge)))], 'warCrack')
        for i in range(34): # the rough core: lime, field stones and broken brick
            a, b = r.uniform(-.13, .16), r.uniform(.78, 1.18); k = r.uniform(.02, .042)
            if abs(a - .02) < .06 + (b - .72) * .3: m.box(a, y - .01 - r.uniform(0, .022), b, a + k * 1.4, y + .02, b + k, r.choice(('warMortar', 'warAshD', 'warAshB', 'warWbrick', 'warAshA', 'warMortar')))
        for i in range(46): # what came down
            a, c = r.gauss(.02, .15), abs(r.gauss(0, .5)); k = r.uniform(.028, .062); h = max(0, .13 - abs(a - .02) * .55 - c * .08); m.box(a, Y - .05 - c * .17 - k, 0, a + k * r.uniform(1, 1.7), Y - .05 - c * .17, k * .7 + h * r.uniform(.2, 1), r.choice(('warWbrick', 'warWbrick', 'warAshA', 'warMortar', 'warAshB', 'warAshC')))
    elif f == 2:
        m.box(-.17, y - .008, .72, .2, y + .02, 1.1, 'warWbrickN'); m.box(-.1, y - .0085, 1.1, .13, y + .02, 1.155, 'warWbrickN')
        for a, b, z in ((-.24, -.01, .1), (.01, .24, .1)): m.box(a, OUT - .032, z, b, OUT, z + .105, 'warAshNew')
        for x in (-.27, .3): m.rod((x, OUT - .17, 0), (x, OUT - .17, 1.2), .015, None, 'warBeamL', 6); [m.rod((x, OUT - .18, z), (x, OUT - .02, z), .011, None, 'warBeamL', 5) for z in (.42, .8)]
        for z in (.42, .8): m.rod((-.36, OUT - .17, z - .012), (.39, OUT - .17, z - .012), .012, None, 'warBeamL', 5); m.box(-.36, OUT - .165, z + .01, .39, OUT - .055, z + .026, 'warPlankW'); m.box(-.36, OUT - .112, z + .026, .39, OUT - .106, z + .028, 'warBeamD')
        m.ladder((.38, OUT - .34, 0), (.36, OUT - .17, .9), .045, 8); m.turn(-.12, OUT - .11, .826, [(.03, 0), (.045, .05), (.04, .05)], 'warBeamD', 9); m.cyl(-.12, OUT - .11, .866, .872, .038, None, 'lime', 9)
        m.box(-.42, OUT - .36, 0, -.18, OUT - .2, .09, 'warBeamD'); m.box(-.4, OUT - .345, .09, -.2, OUT - .215, .094, 'lime'); m.rod((-.3, OUT - .28, .09), (-.24, OUT - .33, .36), .009, None, 'woodL', 5); [m.box(.0 + .055 * (i % 3), OUT - .3 + .05 * (i // 3), .0 + .036 * (i // 6), .05 + .055 * (i % 3), OUT - .255 + .05 * (i // 3), .034 + .036 * (i // 6), 'warWbrickN') for i in range(9)]
    else:
        m.box(.1, y - .006, .72, .33, y + .01, .8, 'warWbrickN'); m.box(.13, y - .0062, .8, .3, y + .01, .87, 'warWbrickO'); m.box(.08, y - .0064, .66, .24, y + .01, .72, 'warWbrickO')
        for i, x in enumerate((-.42, -.17, .06, .38)): z = .98 + (.012, -.01, .004, -.016)[i]; m.box(x, y - .005, z, x + .034, y + .01, z + .036, 'warCrack') # the holes of the old scaffold
        m.box(-.33, OUT - .085, WALK - .1, -.27, OUT, WALK - .06, 'warAshB'); m.add([(-.322, y - .005, 1.1), (-.278, y - .005, 1.1), (-.262, y - .005, .5), (-.3, y - .005, .36), (-.34, y - .005, .56)], [(0, 1, 2, 3, 4)], 'warStreak') # a spout and what the rain has painted
        for i in range(26): x = r.uniform(-.5, .5); h = r.uniform(.04, .1); m.rod((x, Y - .045, 0), (x + r.uniform(-.02, .02), Y - .06, h), .008, .003, ('warTurf', 'warTurfL')[i % 2], 4)
        c = V(.42, OUT - .01, .52); [m.ball(c.x + r.gauss(0, .03), c.y - .02 - abs(r.gauss(0, .015)), c.z - .05 * k + r.gauss(0, .012), .024, ('leafB', 'leafA', 'leafC')[k % 3], .9, 6) for k in range(5) for _ in range(3)]; m.ball(.4, OUT - .06, .48, .011, 'flowerW', 1, 5) # a caper bush
# ---- a hole: the wall has come down, and whoever wants to go in climbs over it
def mound(x, y, f=4):
    """How high the heap is. Where the hole goes on it is as high as in the next tile; before a wall that stands it is narrow. f as in wallhole."""
    wave = math.cos(math.pi * x) ** 2; near = min(1, (.5 + x) / .42 if f in (1, 2) else 1, (.5 - x) / .42 if f in (1, 3) else 1); wide = .42 + .58 * math.sin(math.pi / 2 * max(0, near))
    far = abs(y - .03) / ((.8 if y < 0 else .72) * wide * (1 + wave * (.1 * math.sin(11 * x + (3 if y < 0 else 0)) - .04)))
    return max(0, 1 - far ** 1.5) * (.34 + .07 * wave * math.sin(9 * x + 2)) if far < 1 else 0
def chunk(m, x, y, z, long, wide, high, turn, tilt, paint):
    c, s, a, b = math.cos(turn), math.sin(turn), math.cos(tilt), math.sin(tilt); P = []
    for w in (0, high):
        for u, v in ((-long / 2, -wide / 2), (long / 2, -wide / 2), (long / 2, wide / 2), (-long / 2, wide / 2)): p, q = u * a - w * b, u * b + w * a; P.append((x + p * c - v * s, y + p * s + v * c, z + q))
    m.add(P, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], paint)
def wallhole(m, f, v):
    """f: 1 a hole of one tile, 2 the left end of a wide one (as one looks at the outside), 3 its right end, 4 what lies between them. The wall beside it is an ordinary piece."""
    r = random.Random(20 + 7 * v + f); n = 26
    grid = [(-.5 + i / n, -.88 + 1.7 * j / n) for j in range(n + 1) for i in range(n + 1)]; V_ = [(x, y, mound(x, y, f) * (1 if abs(x) > .49 else r.uniform(.86, 1.08)) + .003) for x, y in grid]
    groups = {}
    for j in range(n):
        for i in range(n):
            if max(V_[(j + a) * (n + 1) + i + b][2] for a in (0, 1) for b in (0, 1)) > .008: groups.setdefault(r.choice(('warSoilW', 'warSoilW', 'warSoilW', 'warWbrickO', 'warRut')), []).append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))
    for paint, F_ in groups.items(): m.add(V_, F_, paint)
    for s in ((-1, 1) if f == 1 else (-1,) if f == 2 else (1,) if f == 3 else ()): # what still stands of the wall, course by course
        z = .05; row = 0
        while z < WALK - .02:
            stone = z < BASE - .02; high = .123 if stone else .066 if z < WALK - .1 else WALK - .012 - z; t = z / WALK; reach = max(.02, .33 * (1 - t) ** .75 + .045 * math.sin(.8 * row + v * 2 + s) + r.uniform(-.022, .022)); e = -.5 + reach; a, b = sorted((s * .5, s * -e)); y0, y1 = (OUT - .02, IN + .01) if stone else (OUT, IN) if z < WALK - .1 else (OUT - .03, IN + .03)
            blocks(m, a, b, y0, y1, z, z + high) if stone else m.box(a, y0, z, b, y1, z + high, 'warWbrick' if z < WALK - .1 else 'warAshC'); c = s * -e; o = s * -.004
            for k in range(4): d = y0 + (y1 - y0) * (k + .5) / 4; u = r.uniform(.0, .035); m.box(c, d - .05, z + .008, c - s * u, d + .05, z + high - .008, r.choice(('warMortar', 'warWbrickO', 'warAshB', 'warWbrick'))) # the rough core
            z += high; row += 1
        top = s * .5 - s * .06; crest(m, *sorted((s * .5, s * .44)), merlons=())
    for k in range(210): # bricks as they fell: most lie flat, and the largest pieces went furthest
        x, y = r.uniform(-.46, .46), r.gauss(-.03, .33)
        z = mound(x, y, f)
        if abs(y) > .86 or z < .01 and r.random() < .75 or abs(y) < .3 and abs(x) > .36 and f != 4: continue
        lie = r.gauss(0, .3) if z > .03 else 0; chunk(m, x, y, z - .012, .085, .045, .03, r.uniform(0, 6.3), lie, r.choice(('warWbrick', 'warWbrick', 'warWbrickN', 'warWbrickO', 'warAshB')))
    for k in range(13): x, y = r.uniform(-.4, .4), r.gauss(-.08, .36); mound(x, y, f) > .03 and chunk(m, x, y, mound(x, y, f) - .02, r.uniform(.11, .2), r.uniform(.08, .12), r.uniform(.07, .1), r.uniform(0, 6.3), r.gauss(0, .35), r.choice(('warAshA', 'warAshC', 'warAshB', 'warAshD')))
    if f != 4: chunk(m, r.uniform(-.2, .2), -.42, mound(0, -.42, f) - .01, .29, .1, .16, .4 + v, .5, 'warWbrick') # one tooth of the breast wall came down in one piece
def leaf(m, hinge, open_, side, wide, high):
    """One wing of the gate: planks, two bars and iron nails."""
    c, s = math.cos(open_), math.sin(open_); at = lambda u, d: (hinge[0] + side * (u * c) - side * 0 + d * s * side, hinge[1] + u * s + d * -c * 1)
    n = 5
    for i in range(n):
        a, b = wide * i / n + .003, wide * (i + 1) / n - .003; P = [at(a, 0), at(b, 0), at(b, .035), at(a, .035)]; m.add([(x, y, .015) for x, y in P] + [(x, y, high) for x, y in P], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], ('warStake', 'wood')[i % 2])
    for z in (.2, .55, high - .12):
        P = [at(.0, -.008), at(wide * .96, -.008), at(wide * .96, .045), at(.0, .045)]; m.add([(x, y, z) for x, y in P] + [(x, y, z + .045) for x, y in P], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'iron')
def roofed(m, x0, y0, x1, y1, z, rise, family, o=.09):
    """A hipped roof of the trades, with its ridge and hips."""
    roof_families.use(m, family); x0 -= o; y0 -= o; x1 += o; y1 += o; w, d = x1 - x0, y1 - y0; h = min(w, d) / 2; top = z + rise
    p, q = (V(x0 + h, (y0 + y1) / 2, top), V(x1 - h, (y0 + y1) / 2, top)) if w >= d else (V((x0 + x1) / 2, y0 + h, top), V((x0 + x1) / 2, y1 - h, top)); A, B, C, D = V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z)
    faces = ((A, B, q, p), (B, C, q, q), (C, D, p, q), (D, A, p, p)) if w >= d else ((A, B, p, p), (B, C, q, p), (C, D, q, q), (D, A, p, q))
    for a, b, c, e in faces: works_roofs.slope(m, a, b, c, e, family)
    up = V(0, 0, .022)
    for a, b in ((A, p), (B, q if w >= d else p), (C, q), (D, p if w >= d else q)): works_roofs.ridge(m, a + up, b + up, family)
    if (p - q).length > .02: works_roofs.ridge(m, p + up, q + up, family)
def arch(m, x, y0, y1, r, z, thick, paints=('warAshC', 'warAshA'), n=9):
    for i in range(n):
        a, b = math.pi * i / n + .02, math.pi * (i + 1) / n - .02; P = [(x + k * math.cos(t), z + k * math.sin(t)) for t, k in ((a, r), (a, r + thick), (b, r + thick), (b, r))]
        m.add([(p, y0, h) for p, h in P] + [(p, y1, h) for p, h in P], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], paints[i % 2])
def spandrel(m, x, y0, y1, r, z, half, top, paint, n=12):
    """The wall above a round arch: the hole stays open."""
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n; x0, x1 = x + r * math.cos(a), x + r * math.cos(b); z0, z1 = z + r * math.sin(a), z + r * math.sin(b)
        m.add([(x0, y0, z0), (x1, y0, z1), (x1, y0, top), (x0, y0, top), (x0, y1, z0), (x1, y1, z1), (x1, y1, top), (x0, y1, top)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4)], paint)
def gate(m, f, v):
    """Three tiles. The street goes through along y. Its wings are a layer, see gatewing. Building, see gatesite: 11 the piers, 12 the arch on its wooden form."""
    stage = f
    r, spring, F, B = .44, .74, -.36, .36
    for s in (-1, 1): # the wall runs into it
        a, b = sorted((s * .86, s * 1.5))
        if stage == 11: m.box(a, OUT - .045, 0, b, IN + .02, .05, 'warAshD'); blocks(m, a, b, OUT - .02, IN + .01, .05, BASE)
        else: bare(m, a, b); stage > 10 or crest(m, a, b, merlons=(s * 1.25,))
    for s in (-1, 1):
        a, b = sorted((s * r, s * .92)); m.box(a - .03, F - .05, 0, b + .03, B + .05, .06, 'warAshD'); blocks(m, a, b, F, B, .06, spring, .136, .24)
        a, b = sorted((s * .3, s * .92)); a, b = sorted((s * r, s * .92)); stage == 11 or m.box(a, F + .01, spring, b, B - .01, 1.5 if stage < 10 else 1.3, 'warWbrick')
        for y in (F - .015, B - .015): m.box(min(s * r, s * (r + .1)), y, spring - .05, max(s * r, s * (r + .1)), y + .03, spring + .02, 'warAshC')
    if stage == 11:
        for s in (-1, 1): m.box(s * .68 - .07, F + .1, spring, s * .68 + .07, B - .1, spring + (.1 if s < 0 else .2), 'warWbrick')
        m.box(-r, F, 0, r, B, .01, 'warSoilW'); tools_of_building(m, ((-1.1, -.95), (.75, -1.1)), False); return
    if stage == 12: # the arch stands on a form of wood until the lime is hard
        for y in (F + .06, 0, B - .06): pts = [V((r - .03) * math.cos(math.pi * i / 8), y, spring + (r - .03) * math.sin(math.pi * i / 8)) for i in range(9)]; [m.rod(a, b, .02, None, 'warBeamL', 5) for a, b in zip(pts, pts[1:])]; m.rod(pts[0], pts[-1], .022, None, 'warBeamE', 6); m.rod((0, y, spring), (0, y, spring + r - .04), .018, None, 'warBeamE', 5); [m.rod((x, y, 0), (x, y, spring), .024, None, 'warBeamE', 6) for x in (-r + .05, 0, r - .05)]
        spandrel(m, 0, F + .01, B - .01, r, spring, r, 1.3, 'warWbrick'); arch(m, 0, F - .025, F + .06, r, spring, .13); arch(m, 0, B - .06, B + .025, r, spring, .13)
        for x in (-.95, .0, .95): m.rod((x, F - .22, 0), (x, F - .22, 1.55), .017, None, 'warBeamL', 6)
        for z in (.8, 1.2): m.rod((-1.05, F - .22, z), (1.05, F - .22, z), .013, None, 'warBeamL', 5); m.box(-1.05, F - .22, z + .012, 1.05, F - .1, z + .03, 'warPlankW')
        for y in (F + .06, B - .06): [m.rod((x, y, 1.3), (x, y, 1.72), .02, None, 'warBeamE', 6) for x in (-.8, 0, .8)]; m.rod((-.88, y, 1.72), (.88, y, 1.72), .022, None, 'warBeamE', 6)
        m.box(-r, F, 0, r, B, .01, 'warSoilW'); tools_of_building(m, ((-1.1, -1.1), (.8, -1.15)), True); return
    spandrel(m, 0, F + .01, B - .01, r, spring, r, 1.5, 'warWbrick'); arch(m, 0, F - .025, F + .06, r, spring, .13); arch(m, 0, B - .06, B + .025, r, spring, .13)
    m.box(-.035, F - .05, spring + r - .02, .035, F, spring + r + .16, 'warAshNew')
    m.box(-.98, F - .04, 1.4, .98, B + .04, 1.46, 'warAshC')
    top = 1.97 # the room: small arched windows to both sides
    m.box(-.9, F + .03, 1.46, .9, B - .03, top, 'lime'); m.box(-.93, F + .0, top - .05, .93, B, top, 'warAshC')
    for y, s in ((F + .03, -1), (B - .03, 1)):
        for x in (-.56, 0, .56):
            m.box(x - .085, y - .008, 1.54, x + .085, y + .008, 1.74, 'hole'); m.rod((x, y - .0095, 1.74), (x, y + .0095, 1.74), .0845, None, 'hole', 12); m.box(x - .12, y - .02, 1.5, x + .12, y + .02, 1.535, 'warAshC')
            if v: m.box(x - .1, y + s * .012 - .008, 1.54, x + .1, y + s * .012 + .008, 1.72, 'wood')
    for s in (-1, 1): x = s * .9; m.box(x - .008, -.09, 1.5, x + .008, .09, 1.76, 'woodD')
    roofed(m, -.9, F + .03, .9, B - .03, top, .33, family_of('towngate'), .1)
    m.box(-r, F - .12, 0, r, B + .12, .014, 'pave')
    for x in (-.2, .2): m.box(x - .022, F - .121, .0141, x + .022, B + .121, .0155, 'warRut') # two ruts, and the hubs have rubbed the stone at the height of an axle
    for s in (-1, 1): m.box(s * (r - .002), F + .03, .18, s * (r + .02), F + .19, .24, 'warRut'); m.box(s * (r + .03), F - .0165, .185, s * (r + .1), F + .01, .235, 'warRut')
    m.box(-.66, F - .004, .5, -.57, F + .02, .62, 'hole'); m.box(-.675, F - .02, .48, -.555, F + .01, .5, 'warAshC'); m.ball(-.615, F - .008, .52, .014, 'fire', 1.3, 6) # a lamp in its niche
    m.box(.52, F - .2, .12, .9, F - .08, .145, 'warPlankW'); [m.box(x, F - .19, 0, x + .04, F - .09, .12, 'warAshB') for x in (.55, .83)]; m.box(.6, F - .205, .146, .76, F - .075, .165, 'warCloak'); m.box(.62, F - .207, .06, .74, F - .2, .16, 'warCloak') # a bench, and the cloak of the guard
    for j, w in enumerate((.19, .15, .17)): z = 1.88 - .035 * j; m.box(-.36, F + .021, z, -.36 + w, F + .031, z + .015, 'red'); [m.box(-.36 + .035 * k, F + .02, z - .001, -.352 + .035 * k, F + .031, z + .016, 'lime') for k in range(1, 6)] # somebody has painted a notice on the plaster

def wreck(m, tops, place, wide=.424, high=.76):
    """What is left of one wing. tops = how much of each plank. place(u, d, z) puts it somewhere: u along the wing, d through it, z up."""
    n = len(tops)
    def slab(u0, u1, d0, d1, z0, za, zb, paint): P = [place(u, d, z) for z, zz in ((0, 0), (1, 1)) for u, d in ((u0, d0), (u1, d0), (u1, d1), (u0, d1)) for z in ((z0 if not zz else za if u == u0 else zb),)]; m.add(P, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], paint)
    for i, t in enumerate(tops): t and slab(wide * i / n + .003, wide * (i + 1) / n - .003, 0, .035, .0, high * t, high * (t - (.0 if t == 1 else .1 * (-1) ** i)), ('warStake', 'wood')[i % 2])
    for z, far in ((.2, .96), (.55, .5)): slab(0, wide * far, -.008, .045, z, z + .045, z + .045, 'iron')
def gatewing(m, f, v): # f: 1 open, 2 half, 3 shut, and then the arch above the wings is closed with boards. 4: broken in, one hangs askew and the other lies on the ground. 5: shut and split, 6: the same at the moment of a blow
    r, spring, F = .44, .74, -.36; gate(m, 1, 0); m.cover('shade' if f > 3 else 'bare')
    if f == 4:
        a, b = .15, 1.12; c, s, k, l = math.cos(a), math.sin(a), math.cos(b), math.sin(b); wreck(m, (1, 1, .58, 1, .34), lambda u, d, z: (-(r - .02) + (u * c + z * s) * k - d * l, F + .22 + (u * c + z * s) * l + d * k, .43 * s - u * s + z * c + .004))
        e = .34; c, s = math.cos(e), math.sin(e); wreck(m, (.45, 1, 1, 0, .7), lambda u, d, z: (.02 + u * c - z * s, F + .47 + u * s + z * c, .022 + d + .05 * (1 - z)))
        q = random.Random(4)
        for i in range(16): chunk(m, q.uniform(-.36, .36), q.uniform(-.72, .3), .016, q.uniform(.06, .2), q.uniform(.015, .035), .015, q.uniform(0, 6.3), 0, q.choice(('warStake', 'wood', 'warCutw', 'warStakeL')))
        chunk(m, -.05, -.62, .016, .46, .05, .05, .25, 0, 'warBeamE'); chunk(m, .33, .1, .016, .3, .05, .05, 1.9, .12, 'warBeamE') # the bar that held them, in two pieces
        return
    if f < 4: [leaf(m, (s * (r - .012), F + .2), {1: 1.5, 2: .72, 3: 0}[f], -s, r - .016, spring + .02) for s in (-1, 1)]
    else: # a plank is out, two are split, and the wings no longer meet
        for s, tops in ((-1, (1, 1, 1, .93, .52)), (1, (1, 1, .97, 1, .88))): b = (.05 if f == 5 else .2) * (1.2 if s < 0 else .8); c, k = math.cos(b), math.sin(b); wreck(m, tops, lambda u, d, z, s=s, c=c, k=k: (s * ((r - .012) - u * c - d * k), F + .2 + u * k - d * c + .035, z + .012))
        m.box(-.09, F + .215, .3, -.02, F + .2151, .62, 'hole') if f == 5 else None; q = random.Random(6)
        for i in range(9 if f == 5 else 13): chunk(m, q.uniform(-.3, .3), q.uniform(-.6, -.2), .016, q.uniform(.05, .15), .02, .014, q.uniform(0, 6.3), 0, q.choice(('warStake', 'warCutw', 'warStakeL')))
        for i in range(5): z = .3 + .07 * i; m.rod((-.05 + .02 * (i % 2), F + .18, z), (-.02 + .03 * (i % 3), F + .12, z + .02 * (-1) ** i), .007, .002, 'warCutw', 4)
    if f in (3, 5, 6):
        for i in range(8): a = -r + .02 + i * (2 * r - .04) / 8; c = a + (r - .02) / 8; m.box(a + .003, F + .185, spring + .02, a + (2 * r - .04) / 8 - .003, F + .21, spring + math.sqrt(max(0, r * r - c * c)) - .005, ('warStake', 'wood')[i % 2])
GUARD = Build(hips=.034, chest=.072, neck=.022, jaw=.03, nose=.016, cut='crop', sleeve=.6)
def guard(q, look=0, act=0):
    """One of the crew: spear and helmet. His shield leans inside."""
    P = stand((-.11, -.05, .27), ((.085, -.04, .2), (.07, -.13, .27), (.03, -.085, .37))[act], .02, look, (0, .004, .19), ((-.04, .006, 0), (.04, -.014, 0)), nod=.0); B = body(q, P, shape=GUARD, tunic='warRaw', hem='warMadder', belt='warRim', skin='skin', hair='hair'); men.rings_of_iron(q, P, GUARD, -.03, 'warLinen'); men.helmet(q, B, P)
    men.spear(q, B['left'], (0, .02, 1), B['left'].z * 1.25 - .004, .3)
def tower(m, f, v):
    """Two tiles. f 1: closed below, with an open fighting floor under the roof. f 2: the roof has burned. Building, see towersite: 11 the foot and the first bricks, 12 the walls and the beams of the roof."""
    A = .72; H = 1.92
    if f == 11:
        m.box(-A - .07, -A - .07, 0, A + .07, A + .07, .07, 'warAshD'); e = A + .03
        for q in range(4): m.rot = q * math.pi / 2; blocks(m, -e, e - .1, -e, -e + .1, .07, .6, .1325, .25); m.box(-A, -A, .6, A - .1, -A + .1, (.98, .82, .72, .9)[q], 'warWbrick')
        m.rot = 0; m.box(-A + .1, -A + .1, .07, A - .1, A - .1, .3, 'warSoilW'); scaffold(m, A, 1.25); tools_of_building(m, (), False); return
    m.box(-A - .07, -A - .07, 0, A + .07, A + .07, .07, 'warAshD'); e = A + .03
    for q in range(4): m.rot = q * math.pi / 2; blocks(m, -e, e - .1, -e, -e + .1, .07, .6, .1325, .25)
    m.rot = 0; m.box(-A, -A, .6, A, A, H - .1, 'warWbrick')
    for z in (.6, 1.225): m.box(-A - .028, -A - .028, z - .03, A + .028, A + .028, z + .03, 'warAshC')
    for x in (-1, 1):
        for y in (-1, 1): # corner stones
            for j in range(12):
                z = .66 + j * .094; a, b = (.17, .1) if j % 2 else (.1, .17)
                if abs(z - 1.2) < .06 or z > H - .16: continue
                m.box(x * (A + .012), y * (A + .012), z, x * (A + .012 - a), y * (A + .012 - b), z + .08, ('warAshC', 'warAshA')[j % 2])
    m.box(-A - .06, -A - .06, H - .1, A + .06, A + .06, H - .03, 'warAshC'); m.box(-A - .03, -A - .03, H - .03, A + .03, A + .03, H, 'warStake')
    for rot in range(4): # slits, and on two sides the door to the walk of the wall
        m.rot = rot * math.pi / 2; m.box(-.022, -A - .006, .84, .022, -A + .01, 1.08, 'hole'); m.box(-.05, -A - .016, .8, .05, -A, .835, 'warAshC')
        if rot % 2: m.box(-.11, -A - .006, WALK + .03, .11, -A + .01, WALK + .47, 'woodD'); m.box(-.135, -A - .018, WALK + .47, .135, -A, WALK + .52, 'warAshC')
        else: [(m.box(x - .022, -A - .006, 1.42, x + .022, -A + .01, 1.66, 'hole'), m.box(x - .05, -A - .016, 1.38, x + .05, -A, 1.415, 'warAshC')) for x in (-.36, .36)]
        m.box(-A, -A, H, A - .075, -A + .075, H + .2, 'warWbrick'); m.box(-A - .015, -A - .015, H + .2, A - .09, -A + .09, H + .235, 'warAshC')
    m.rot = 0; eave = H + .92
    for x in (-A + .045, 0, A - .045):
        for y in (-A + .045, 0, A - .045):
            if x or y: m.box(x - .042, y - .042, H, x + .042, y + .042, eave, 'warStake' if f == 1 else 'soot')
    if f == 1:
        for y in (-A + .045, A - .045): m.box(-A, y - .035, eave - .05, A, y + .035, eave, 'wood'); m.box(y - .035, -A, eave - .05, y + .035, A, eave, 'wood')
        roofed(m, -A, -A, A, A, eave, .46, family_of('towntower'), .06); m.ball(0, 0, eave + .56, .035, 'bronzeL', 1.2, 8)
    elif f == 12:
        for a, b in (((-A, -A), (0, 0)), ((A, -A), (0, 0)), ((A, A), (0, 0)), ((-A, A), (0, 0))): m.rod((*a, eave), (*b, eave + .46), .028, None, 'warBeamE', 6)
        for q in range(4): m.rot = q * math.pi / 2; m.rod((-A, -A, eave), (A, -A, eave), .03, None, 'warBeamE', 6); [m.rod((x, -A, eave), (x * .12, -A * .12 - .02, eave + .42), .017, None, 'warBeamL', 5) for x in (-.36, 0, .36)]
        m.rot = 0; scaffold(m, A, 1.7)
    else:
        for a, b in (((-A, -A), (-.1, -.05)), ((A, -A), (.05, -.1)), ((A, A), (.1, .1))): m.rod((*a, eave), (*b, eave + .42), .03, .022, 'soot', 6)
        m.rod((-.5, -A - .1, H + .24), (.1, .3, H + .05), .03, .024, 'warCoal', 6); m.rod((.55, .5, H + .02), (.1, -.4, H + .3), .028, .02, 'warCoal', 6)
        for q in range(4): # smoke has gone out through every opening and stained the wall above it
            m.rot = q * math.pi / 2
            for x, z, w in ((0, 1.08, .075), *(((-.36, 1.66, .075), (.36, 1.66, .075)) if q % 2 == 0 else ((0, WALK + .52, .14),))):
                high = min(.31, H - .11 - z) # just before the stone band, so that it lies on that too
                for d, wide, up, paint in ((.0295, 1.5, 1, 'warSootW'), (.031, .8, .6, 'warSootD')): m.add([(x + w * wide * a, -A - d, z + high * up * b) for a, b in ((-.6, 0), (.6, 0), (.85, .3), (.7, .62), (.95, .8), (.45, .72), (.3, 1), (0, .7), (-.35, .9), (-.5, .6), (-.9, .55), (-.8, .25))], [tuple(range(12))], paint)
        m.rot = 0; r = random.Random(4); [m.box(a, b, 0, a + .07, b + .045, .02, 'tileOxbloodRoll') for a, b in ((r.uniform(-1, 1), -A - .1 - abs(r.gauss(0, .08))) for _ in range(20))]; [m.box(A + .08 + abs(r.gauss(0, .06)), b, 0, A + .13 + abs(r.gauss(0, .06)), b + .06, .02, 'tileOxbloodRoll') for b in (r.uniform(-.7, .7) for _ in range(12))]
    if f == 1: # a ladder to the door, a jar of water, a cloak over the rail
        m.ladder((A + .42, .0, 0), (A + .04, .0, WALK + .1), .07, 12); m.jar(-.3, -.6, H, 1.5, 'clay'); m.box(.12, -A - .024, H + .06, .34, -A - .016, H + .24, 'warCloakG'); m.box(.12, -A - .02, H + .235, .34, -A + .09, H + .245, 'warCloakG')

def towerguard(m, f, v): # four men on the fighting floor. The sun reaches them under the roof, so that one can count them
    tower(m, 1, 0); m.cover('lit')
    for x, y, turn, act in ((-.36, -.5, 0, 0), (.4, -.46, -.3, 1), (.46, .36, math.pi / 2, 2), (-.42, .42, math.pi, 0)): put(m, guard, x, y, 1.92, turn, look=.2, act=act)
def built(draw): return lambda m, f, v: draw(m, 10 + f, v) # the two states of a building site, with a table row of their own because they have two sides

def scaffold(m, A, high):
    e = A + .2
    for q in range(4):
        m.rot = q * math.pi / 2; [m.rod((x, -e, 0), (x, -e, high), .016, None, 'warBeamL', 6) for x in (-A, 0, A)]
        for z in (.55, 1.05, 1.55):
            if z < high: m.rod((-e, -e, z), (e, -e, z), .013, None, 'warBeamL', 5); q in (0, 1) and m.box(-A, -e, z + .012, A, -e + .12, z + .028, 'warPlankW')
    m.rot = 0
def tools_of_building(m, places, tiles):
    """What lies beside every work: bricks, a tub of lime, planks on a trestle, and tiles when the roof comes."""
    for k, (x, y) in enumerate(places):
        if k == 0:
            for i in range(14): m.box(x + .075 * (i % 4), y + .05 * (i // 4 % 2), .012 + .04 * (i // 8), x + .07 + .075 * (i % 4), y + .045 + .05 * (i // 4 % 2), .05 + .04 * (i // 8), 'warWbrickN')
            m.box(x - .3, y - .02, .012, x - .08, y + .13, .09, 'warBeamD'); m.box(x - .285, y - .005, .09, x - .095, y + .115, .094, 'lime'); m.rod((x - .2, y + .05, .09), (x - .13, y - .02, .38), .01, None, 'woodL', 5)
        else:
            for a in (x, x + .34): m.rod((a, y - .06, 0), (a, y, .16), .013, None, 'warBeamD', 5); m.rod((a, y + .06, 0), (a, y, .16), .013, None, 'warBeamD', 5)
            [m.box(x - .06, y - .05 + .035 * i, .16, x + .42, y - .02 + .035 * i, .178, ('warPlankW', 'warCutw', 'warPlankW')[i]) for i in range(3)]
            if tiles: [m.box(x + .05 + .09 * (i % 4), y + .16 + .012 * (i % 2), .012 + .03 * (i // 4), x + .13 + .09 * (i % 4), y + .24, .038 + .03 * (i // 4), ('tileOxbloodRoll', 'tileUmberRoll')[k % 2]) for i in range(12)]

def bank(q, x0, x1, r, corner=False):
    """Earth from the ditch, thrown up behind it, with turf on its face. The stakes stand on top."""
    n = 6
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        P = [(-.5, .012), (-.47, .004), (-.4, .003), (-.3, .003), (-.25, .02), (-.08, .27), (.17, .28), (.4, .03), (.46, .004)]
        for (y0, z0), (y1, z1), mt in zip(P, P[1:], ('warTurfL', 'warDitchD', 'warDitch', 'warSoilW', 'warTurf', 'warSoilW', 'warTurf', 'warTurfL')): q.add([(a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1)], [(0, 1, 2, 3)], mt)
def stakes(m, a, b, y=.0, z=.24, n=9, seed=3, gone=()):
    r = random.Random(seed)
    for i in range(n):
        x = a + (b - a) * (i + .5) / n; h = .46 + (.03, -.03, .06, .0, .025, -.045, .045, -.01, .015)[(i + seed) % 9]; k = (b - a) / n * .47
        if i in gone: m.rod((x, y, z), (x + .01, y, z + .13), k, k * .8, 'warStake', 7); m.ball(x + .01, y, z + .13, k * .8, 'warCutw', .5, 6); continue
        m.rod((x, y, z - .05), (x, y, z + h - .07), k, k * .96, ('warStake', 'warStakeL', 'warStake')[i % 3], 7); m.rod((x, y, z + h - .07), (x, y, z + h), k * .94, .012, ('warStakeL', 'warStake', 'warStakeL', 'warCutw')[(i * 3 + seed) % 4], 7)
    if not gone:
        for h in (.14, .32): m.rod((a, y + .045, z + h), (b, y + .045, z + h), .016, None, 'wood', 6); m.rod((a, y - .035, z + h), (b, y - .035, z + h), .0085, None, 'rope', 5)
def palisade(m, f, v): # f: 1 one tile, 2 the corner with the outside on the long side, 3 one tile where stakes are gone, 4 one tile with new stakes, 5 its end at +x
    if f == 5: return fence_end(m)
    if f == 2:
        # two banks meet on the diagonal
        P = [(-.5, .012), (-.47, .004), (-.4, .003), (-.3, .003), (-.25, .02), (-.08, .27), (.17, .28), (.4, .03), (.46, .004)]; paint = ('warTurfL', 'warDitchD', 'warDitch', 'warSoilW', 'warTurf', 'warSoilW', 'warTurf', 'warTurfL')
        for (y0, z0), (y1, z1), mt in zip(P, P[1:], paint): m.add([(-.5, y0, z0), (-y0, y0, z0), (-y1, y1, z1), (-.5, y1, z1)], [(0, 1, 2, 3)], mt); m.add([(-y0, y0, z0), (-y0, .5, z0), (-y1, .5, z1), (-y1, y1, z1)], [(0, 1, 2, 3)], mt)
        stakes(m, -.5, .06, n=5); m.rot = math.pi / 2; stakes(m, .02, .5, n=4, seed=4); m.rot = 0; return
    bank(m, -.5, .5, 1); stakes(m, -.5, .5, gone=(3, 4, 5, 6) if f == 3 else ())
    if f == 3: [m.rod((x, -.3 - .03 * i, .05), (x + .3, -.18 + .04 * i, .1 + .02 * i), .045, .02, 'warStake', 7) for i, x in enumerate((-.2, .02))]
    if f == 4: [m.rod((x, -.012, .3), (x, -.012, .72), .049, .045, 'warCutw', 7) for x in (-.11, .0, .11)]
def fence_end(m):
    """The bank runs out, and the ditch with it."""
    n = 8
    for i in range(n):
        a, b = -.5 + .9 * i / n, -.5 + .9 * (i + 1) / n; f = lambda x: 1 if x < .05 else max(0, 1 - ((x - .05) / .36) ** 2)
        P = [(-.5, .012), (-.47, .004), (-.4, .003), (-.3, .003), (-.25, .02), (-.08, .27), (.17, .28), (.4, .03), (.46, .004)]
        for (y0, z0), (y1, z1), mt in zip(P, P[1:], ('warTurfL', 'warDitchD', 'warDitch', 'warSoilW', 'warTurf', 'warSoilW', 'warTurf', 'warTurfL')):
            k, l = f(a), f(b); squeeze = lambda y, w: y if y > -.2 else -.2 + (y + .2) * w; m.add([(a, squeeze(y0, k), z0 * k + .003), (b, squeeze(y0, l), z0 * l + .003), (b, squeeze(y1, l), z1 * l + .003), (a, squeeze(y1, k), z1 * k + .003)], [(0, 1, 2, 3)], mt)
    stakes(m, -.5, .06, n=5); m.rod((.1, 0, .02), (.1, 0, .78), .05, .046, 'warStakeL', 8); m.rod((.1, 0, .78), (.1, 0, .84), .044, .014, 'warCutw', 7)
FENCED, POST = .5, .46 # where the banks end beside the street, and the two posts
def fencegate(m, f, v):
    """Three tiles, as the gate of the town: a bank with stakes on both sides of the street, and two tall posts. Its wing is a layer, see fencewing. Building: 11 the posts stand, 12 half the stakes too."""
    for s in (-1, 1):
        a, b = sorted((s * FENCED, s * 1.5)); bank(m, a, b, 1); m.add([(s * FENCED, y, z) for y, z in ((-.25, .0), (-.08, .27), (.17, .28), (.4, .0))], [(0, 1, 2, 3)[::s]], 'warSoilW')
        if f != 11: stakes(m, *((a, b) if f == 1 else (a, a + .5) if s < 0 else (b - .5, b)), n=9 if f == 1 else 5, seed=3 if s < 0 else 5)
        for k, h in ((0, .98), (1, .72)): x = s * (POST + .0 * k); y = .16 * k; m.rod((x, y, 0), (x + s * .008, y, h), .056 - .012 * k, .05 - .012 * k, ('warStakeL', 'warStake')[k], 9); m.rod((x + s * .008, y, h), (x + s * .008, y, h + .07), .047 - .012 * k, .016, 'warCutw', 9)
        [m.rod((s * POST, 0, z), (s * POST, 0, z + .03), .062, None, 'rope', 9) for z in (.3, .62)]
    if f > 10: [m.rod((-.35 + .02 * i, -.78 - .095 * i, .05), (.42 + .015 * (-1) ** i, -.74 - .095 * i, .05), .045, .038, ('warStake', 'warStakeL', 'warStake')[i], 7) for i in range(3)]; m.rod((-.3, -.83, .13), (.44, -.8, .13), .044, .036, 'warStakeL', 7) # stakes that wait
def fencewing(m, f, v):
    """One wing of stakes, with the same numbers as gatewing: 1 open, 2 half, 3 shut, 4 broken in, 5 shut and split, 6 the same at the moment of a blow."""
    fencegate(m, 1, 0); m.cover('shade'); wide = 2 * POST - .13; n = 8; r = random.Random(3); gone = {4: (2, 3, 5), 5: (4,), 6: (4,)}.get(f, ()); a = {1: 1.5, 2: .72, 3: 0, 4: .5, 5: .05, 6: .2}[f]; c, s = math.cos(a), math.sin(a); k, l = (math.cos(.13), math.sin(.13)) if f == 4 else (1, 0)
    def at(u, d, z): u, z = u * k + z * l, z * k - u * l + (wide * l if f == 4 else 0); return -POST + .065 + u * c - d * s, u * s + d * c, z
    for i in range(n):
        u = wide * (i + .5) / n; h = .6 + (.03, -.02, .05, .0, .03, -.03, .04, -.01)[i]; q = wide / n * .46
        if i in gone: m.rod(at(u, 0, .05), at(u + .01, 0, (.3, .2)[i % 2]), q, q * .8, 'warStake', 7); [m.rod(at(u + .01 * e, 0, (.29, .19)[i % 2]), at(u + .016 * e, 0, (.37, .26)[i % 2]), .008, .002, 'warCutw', 4) for e in (-1, 0, 1)]; continue
        m.rod(at(u, 0, .05), at(u, 0, h), q, q * .96, ('warStake', 'warStakeL', 'warStake')[i % 3], 7); m.rod(at(u, 0, h), at(u, 0, h + .07), q * .94, .011, ('warCutw', 'warStakeL')[i % 2], 7)
    for z in (.16, .46): m.rod(at(.0, .045, z), at(wide if f != 4 or z < .3 else wide * .55, .045, z), .019, None, 'warBeamL', 6); m.rod(at(.0, .0, z), at(-.05, .0, z), .016, None, 'rope', 6)
    m.rod(at(.03, .05, .18), at(wide - .04, .05, .44), .016, None, 'warBeamE', 6)
    if f in (3, 5, 6): m.rod((-POST - .03, .085, .34), (POST + .03 if f == 3 else -.02, .085 if f != 6 else .14, .34 if f == 3 else .3), .022, None, 'warBeamE', 7) # the bar
    for i in range({4: 7, 5: 3, 6: 5}.get(f, 0)): chunk(m, r.uniform(-.34, .34), r.uniform(-.1, .62), .014, r.uniform(.08, .2), .02, .016, r.uniform(0, 6.3), 0, r.choice(('warStake', 'warCutw', 'warStakeL')))
    if f == 4: m.rod((-.1, .42, .04), (.38, .56, .05), .045, .04, 'warStakeL', 7); m.rod((.02, .24, .04), (.32, .1, .04), .044, .036, 'warStake', 7); m.rod((-.3, -.3, .025), (.12, -.38, .025), .022, None, 'warBeamE', 7)
def turf_of(draw):
    """The grass of a bank once more, in grey: the game gives it the colour of the ground in this season. It lies exactly on the green of the picture below it."""
    def sod(m, f, v):
        draw(m, f, v); old = {k: ([tuple(p) for p in m.p[k][0]], list(m.p[k][1])) for k in ('warTurf', 'warTurfL') if k in m.p}; m.cover(); r = random.Random(5 + f)
        for k, paint in (('warTurf', 'sodG'), ('warTurfL', 'sodF')):
            V_, F_ = old[k]; m.add([(x, y, z + .005) for x, y, z in V_], F_, paint)
            for q in F_:
                A, B, D = V_[q[0]], V_[q[1]], V_[q[-1]]
                for _ in range(5 if paint == 'sodG' else 2): # blades, so that its edge is no line
                    s, t = r.random(), r.random(); x, y, z = (A[i] + (B[i] - A[i]) * s + (D[i] - A[i]) * t for i in range(3)); w = r.uniform(.008, .014); m.add([(x - w, y, z), (x + w, y, z), (x + r.uniform(-.015, .015), y - .004, z + r.uniform(.025, .05))], [(0, 1, 2)], ('sodG', 'sodF')[r.random() < .4])
    return sod
def palisadesite(m, f, v): # f: 1 the ditch and a line, 2 half the stakes. Both sides show the same
    bank(m, -.5, .5, 1)
    if f == 1:
        for x in (-.4, .4): m.rod((x, 0, .26), (x, 0, .46), .014, None, 'warStakeL', 5)
        m.rod((-.5, 0, .42), (.5, 0, .42), .005, None, 'rope', 4); m.rod((.14, -.34, .02), (.22, .0, .5), .012, None, 'woodL', 6); m.add([(.1, -.37, .05), (.18, -.38, .05), (.19, -.35, -.02), (.11, -.34, -.02)], [(0, 1, 2, 3)], 'iron') # a spade in the earth
    else: stakes(m, -.5, -.02, n=4); [m.rod((.02 + .02 * i, -.1 - .05 * i, .29 + .015 * i), (.44, -.06 - .05 * i, .3 + .015 * i), .045, .04, ('warStake', 'warStakeL')[i % 2], 7) for i in range(3)]
def ladderfall(m, f, v):
    """Pushed off the wall, in six pictures. It turns over its feet, which stand where those of siegeladder stand, and falls to -y. v 1: with a man on it, who lets go after the fourth."""
    wall_behind(m); lean = math.atan2(.68, WALK + .34); turn = (.18, -.12, -.5, -.95, -1.32, -1.5)[f - 1] + math.atan2(.68, WALK + .34) * 0; a = lean - turn; c, s = math.cos(a), math.sin(a); q = type(m)(1); ladder(q, 1, 0, False); q.p.pop('warSoilW', None)
    if v and f < 5: h = .62; put(q, lambda k: men.roadman(k, 'climb', (.1, .35, .6, .85)[f - 1]), 0, -.02 + .68 * h, (WALK + .34) * h, math.pi)
    moved(m, q, lambda x, y, z: (x, -.02 + (y + .02) * c - z * s, max(.012, (y + .02) * s + z * c))); [m.ball(x, -.03, .0, .03, 'warSoilW', .5, 7) for x in (-.1, .1)]
    if f == 6: [m.ball(.3 * math.cos(k * 2.4), -1.3 + .3 * math.sin(k * 2.4), .006, .03, 'warSoilW', .3, 6) for k in range(9)]
def wall_behind(m, f=1):
    """The game stands a ladder as a figure, so it carries its own shade: on the earth, and on the wall one tile further to +y."""
    m.cover('shade'); y, top = (1 + OUT, WALK - .07) if f == 1 else (.94, .66)
    m.add([(-1.5, y, 0), (1.5, y, 0), (1.5, y, top), (-1.5, y, top)], [(0, 1, 2, 3)], 'catch')
    m.box(-1.5, y + .01, 0, 1.5, y + .3, top, 'catchback')
def ladder(m, f, v, shade=True): # it leans on what stands one tile further to +y. f: 1 the wall, 2 the fence. Its feet stand in the earth
    if shade: wall_behind(m, f)
    a, b, n = (Vector((0, -.02, 0)), Vector((0, .66, WALK + .34)), 12) if f == 1 else (Vector((0, .3, 0)), Vector((0, .9, .8)), 7); w = Vector((.105, 0, 0))
    for s in (-1, 1): m.rod(a + w * s, b + w * s, .0165, .0145, 'warLadderD', 6)
    for i in range(n): q = a.lerp(b, (i + .5) / n); m.rod(q - w * 1.16, q + w * 1.16, .0115, None, 'warLadderL', 6)
    [m.ball(x, a[1] - .01, .0, .03, 'warSoilW', .5, 7) for x in (-.1, .1)]


# ======== engines: figures on the canvas of a ship, so sizes.KINDS wants the names of ENGINES below ========
import figure_finish as finish
from animals import MULE, ox, quadruped
from people import burden, cart_wheel, firm, loft, walk
from sizes import TALL
S.update({'warSinewD': ('#8f7650', '#7d6643', 14, ''), 'warHideB2': ('#a08262', '#8c7052', 16, ''), 'warHideL2': ('#b79a76', '#a38763', 16, ''), 'warWetH': ('#5b4738', '#4c3a2e', 9, ''), 'warCapI': ('#4a4542', '#3b3735', 9, ''), 'warSinew': ('#d8c498', '#c2ab7c', 14, ''), 'warBeamE': ('#9c7447', '#87623a', 12, ''), 'warBeamL': ('#b98f5d', '#a57d4e', 12, ''), 'warBeamD': ('#6d4d30', '#5b3f27', 12, ''), 'warHideE': ('#8b6a4c', '#775a40', 16, ''), 'warHideD': ('#6b5140', '#5a4436', 16, ''), 'warMule': ('#7d6654', '#6b5748', 7, ''), 'warMuleL': ('#c0ac90', '#ab977c', 7, '')})
UP = Vector((0, 0, 1))
def beam(m, a, b, w, h, paint='warBeamE', side=None):
    """A squared timber from a to b, w wide and h high."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = Vector(side).normalized() if side else (d.cross(UP).normalized() if abs(d.z) < .98 else Vector((1, 0, 0))); u = s.cross(d).normalized()
    P = [tuple(e + s * (i * w / 2) + u * (j * h / 2)) for e in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; m.add(P, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], paint)
def wheels(m, x, ys, r, p, w=.017):
    for y in ys:
        for s in (-1, 1): cart_wheel(m, s * x, y, r, p, w)
def solid(m, x, y, r, turn=0): # a wheel of planks
    s = 1 if x > 0 else -1; m.rod((x - .02, y, r), (x + .02, y, r), r, None, 'warBeamD', 14); m.rod((x + s * .02, y, r), (x + s * .026, y, r), r * .86, None, 'warBeamE', 14); m.rod((x + s * .026, y, r), (x + s * .042, y, r), r * .26, None, 'iron', 8)
    c, k = math.cos(turn), math.sin(turn); beam(m, (x + s * .029, y - c * r * .78, r - k * r * .78), (x + s * .029, y + c * r * .78, r + k * r * .78), r * .2, .008, 'warBeamL', (0, -k, c))
CREW = (Build(hips=.034, chest=.07, neck=.021, jaw=.029, nose=.016, cut='crop', sleeve=.4), Build(hips=.03, chest=.062, jaw=.025, nose=.018, cut='curls', sleeve=.3), Build(hips=.037, chest=.075, belly=.018, jaw=.031, nose=.015, cut='fringe', sleeve=.22))
LOOK = (dict(tunic='warRaw', hem='warMadder', skin='skin', hair='hair'), dict(tunic='warRawG', hem='warWoad', skin='skinL', hair='hairR'), dict(tunic='warRawB', hem='warWeld', skin='skinD', hair='hair', beard=True))
def hand(m, n, P, x, y, rot=0): put(m, lambda q: body(q, P, shape=CREW[n], belt='warRim', head='cap' if n == 1 else None, **LOOK[n]), x, y, rot=rot, k=1)

def catapult(m, z, draw, bolt=True, tilt=.12, mount=0):
    """The ballista itself: two bundles of sinew in a frame, two arms, a slide on a long stock and a windlass. draw 0 to 1."""
    c = math.cos(tilt); s = math.sin(tilt); O = Vector((0, mount, z)); at = lambda x, f, h: O + Vector((x, -f * c + h * s, f * s + h * c)); W = .118
    beam(m, at(0, -.36, 0), at(0, .2, 0), .036, .04, 'warBeamE'); beam(m, at(0, -.34, .026), at(0, .2, .026), .02, .014, 'warBeamL'); beam(m, at(0, -.3, .0335), at(0, .12, .0335), .009, .003, 'warCapI') # grease on the slide
    for h in (-.1, .118): beam(m, at(-.2, .13, h), at(.2, .13, h), .07, .024, 'warBeamE'); beam(m, at(-.202, .168, h), at(.202, .168, h), .008, .026, 'iron')
    for x in (-.19, -.052, .052, .19): beam(m, at(x, .13, -.1), at(x, .13, .118), .016, .05, 'warBeamD', (1, 0, 0))
    for e in (-1, 1):
        a, b = at(e * W, .13, -.118), at(e * W, .13, .136); m.rod(a, b, .03, None, 'warSinew', 9); [m.rod(a.lerp(b, t) + V(-.026, 0, -.012), a.lerp(b, t) + V(.026, 0, .012), .0315, None, 'warSinewD', 9) for t in (.3, .5, .7)]; m.rod(a - (b - a) * .02, a + (b - a) * .1, .04, None, 'warHelm', 9); m.rod(b - (b - a) * .1, b + (b - a) * .02, .04, None, 'warHelm', 9)
        q = -.35 + 1.15 * draw; root = at(e * W, .13, .01); tip = root + (at(e, 0, 0) - at(0, 0, 0)) * (.25 * math.cos(q)) - (at(0, 1, 0) - at(0, 0, 0)) * (.25 * math.sin(q)); m.rod(root, tip, .021, .014, 'warBeamD', 7); m.ball(*tip, .0165, 'warHelm', 1, 6)
        nock = at(0, .13 - .2 * math.sin(.0) - .06 - .27 * draw, .042); m.rod(tip, nock, .0058, None, 'warLinen', 4)
    nock = at(0, .07 - .27 * draw, .042); m.box(nock.x - .016, nock.y - .012, nock.z - .012, nock.x + .016, nock.y + .02, nock.z + .012, 'iron')
    if bolt: a = nock + Vector((0, -.012, .004)); d = (at(0, 1, 0) - at(0, 0, 0)); m.rod(a, a + d * .27, .0095, None, 'warAsh', 6); m.rod(a + d * .27, a + d * .33, .0165, .002, 'warEdge', 6); [m.add([a + d * .01, a + d * .06, a + d * .02 + V], [(0, 1, 2)], 'warField') for V in (Vector((.024, 0, .01)), Vector((-.024, 0, .01)))]
    axle = at(0, -.33, .0); m.rod(axle - Vector((.075, 0, 0)), axle + Vector((.075, 0, 0)), .02, None, 'warBeamL', 8)
    m.rod(nock, axle + Vector((0, 0, .02)), .0055, None, 'rope', 4); return at, axle
def spokes(m, axle, turn, wide=.082, long=.085):
    for s in (-1, 1):
        for k in range(2): a = turn + k * math.pi / 2; v = Vector((0, math.cos(a), math.sin(a))) * long; c = axle + Vector((s * wide, 0, 0)); m.rod(c - v, c + v, .0088, None, 'warBeamL', 6)
def ballista_foot(m, z):
    top = Vector((0, -.02, z - .02)); m.cyl(0, -.02, .1, z - .02, .026, .022, 'warBeamE', 8); m.rod((0, -.02, z - .05), (0, -.02, z - .012), .04, None, 'iron', 9)
    for a in (-.5, 2.1, 4.2): v = Vector((math.sin(a) * .2, -math.cos(a) * .2, 0)); beam(m, Vector((0, -.02, .2)), Vector((0, -.02, .012)) + v, .026, .026, 'warBeamD'); beam(m, Vector((0, -.02, .07)), Vector((0, -.02, .02)) + v * .9, .018, .018, 'warBeamL')
def ballista(m, p):
    """Ready for use. One winds, one lays the bolt. 0 it waits, 1 it shoots, 2 to 4 the windlass goes round, 5 the new bolt."""
    i = round(p * 6) % 6; draw = (1, 0, .2, .55, .9, 1)[i]; z = .315; at, axle = catapult(m, z, draw, i in (0, 5), .13)
    ballista_foot(m, z)
    turn = i * 1.9; spokes(m, axle, turn); h = axle.z / TALL
    if i in (2, 3, 4): u = .035 * math.sin(turn); P = stand(Vector((-.078, -.09, h + .02 + u)), Vector((.078, -.09, h + .02 - u)), .34, 0, (0, .035, .172), ((-.05, .02, 0), (.05, .08, 0)), nod=.25)
    else: P = stand(Vector((-.06, -.105, h + .05)), Vector((.055, -.1, h + (.05 if i else .06))), .2 if i != 1 else .06, 0, (0, .03, .178), ((-.045, .0, 0), (.045, .06, 0)), nod=.08 if i != 1 else -.05)
    hand(m, 0, P, 0, axle.y + .115)
    L = {0: ((-.09, -.03, .2), (.08, -.05, .21), .02, -.2), 1: ((-.09, -.04, .22), (.06, -.12, .39), -.02, -.1), 2: ((-.06, -.12, .12), (.05, -.13, .12), .5, .5), 3: ((-.05, -.11, .24), (.06, -.11, .24), .1, .1), 4: ((-.05, -.12, .27), (.06, -.12, .27), .1, 0), 5: ((-.05, -.15, .26), (.07, -.145, .26), .26, 0)}[i]
    P = stand(Vector(L[0]), Vector(L[1]), L[2], L[3], (0, .01, .185), nod=.1)
    x, y = .27, .14
    hand(m, 1, P, x, y, -math.pi / 2)
    if i in (3, 4): c = Vector((x - .11, y, .32)); m.rod(c + Vector((0, .16, 0)), c - Vector((0, .13, 0)), .0095, None, 'warAsh', 6); m.rod(c - Vector((0, .13, 0)), c - Vector((0, .19, 0)), .0165, .002, 'warEdge', 6)
    m.basket(.36, .36, 0, 1.3, None); [m.rod((.36 + .02 * math.cos(a), .36 + .02 * math.sin(a), .04), (.36 + .045 * math.cos(a), .36 + .045 * math.sin(a), .25), .0085, None, 'warAsh', 5) or m.rod((.36 + .045 * math.cos(a), .36 + .045 * math.sin(a), .25), (.36 + .053 * math.cos(a), .36 + .053 * math.sin(a), .3), .015, .002, 'warEdge', 5) for a in (0, 1.25, 2.5, 3.8, 5)]
def ballista_road(m, p):
    """On its cart behind a mule. The two of the crew walk with it."""
    put(m, lambda q: quadruped(q, MULE, p * 2 % 1, True, 'warMule', 'warMuleL', 'warPad'), 0, -.52, k=MULE.height)
    r = .15; wheels(m, .19, (.32,), r, p, .016); m.rod((-.2, .32, r), (.2, .32, r), .018, None, 'warBeamD', 7); m.box(-.14, .08, r + .02, .14, .62, r + .045, 'warBeamL'); [m.box(-.14, y, r + .046, .14, y + .012, r + .05, 'warBeamD') for y in (.2, .33, .46)]
    for s in (-1, 1): beam(m, (s * .125, .3, r + .03), (s * .115, -.42, .29), .02, .024, 'warBeamE')
    sub = type(m)(1); catapult(sub, r + .16, .0, False, -.02, .34); 
    for mt, (vs, fs) in sub.p.items(): m.add(vs, fs, mt)
    beam(m, (0, .24, r + .04), (0, .24, r + .15), .05, .05, 'warBeamD', (1, 0, 0)); beam(m, (0, .54, r + .04), (0, .54, r + .14), .05, .05, 'warBeamD', (1, 0, 0))
    [m.rod((x, .14, r + .062), (x, .6, r + .062), .012, None, 'warBeamD', 5) for x in (-.1, -.075, .09)]
    q = lambda u, v: Vector((-.17 + .34 * u, .4 + .27 * v, r + .2 - .5 * (u - .5) ** 2 - .05 * v + .012 * math.sin(9 * u + 4 * v))) # the cloth that covers it at night
    for i in range(6):
        for j in range(3): m.add([q(i / 6, j / 3), q((i + 1) / 6, j / 3), q((i + 1) / 6, (j + 1) / 3), q(i / 6, (j + 1) / 3)], [(0, 1, 2, 3)], finish.shade('sack', (0, -10, 6)[(i + j) % 3]))
    P = walk(p, .08); up = P['hip'][2]; P['hands'][1] = Vector((.09, -.05, up + .1)); hand(m, 0, P, -.21, -.72)
    P = walk((p + .5) % 1, .08); hand(m, 2, P, .3, .52)

# ---- the stone thrower of these years: two arms, each in a bundle of sinew of its own, and a slide as long as two men (Vitruvius 10.11)
TILT, PIVOT, REACH = .36, .47, .29 # how steep it looks up, how high its slide lies at the frame, and how far each bundle is from the middle
REST, DRAWN = -.42, .85            # where the arms point: before the frame, and behind it
ARM, ROUND = .42, .062             # the length of an arm, and a stone as large as a head
def on_slide(kick=0):
    """x aside, f along the slide to the enemy, h above it."""
    c, s = math.cos(TILT), math.sin(TILT); return lambda x, f, h: Vector((x, .0 + kick - f * c + h * s, PIVOT + kick * .55 + f * s + h * c))
def claw_at(draw):
    """Where the middle of the bow cord is. Its length never changes."""
    q = REST + (DRAWN - REST) * draw; x, f = REACH + ARM * math.cos(q), .08 - ARM * math.sin(q); return f - math.sqrt(.71 ** 2 - x ** 2)
def stone_sills(m, paint='warBeamE', kick=0):
    """What it stands on: two heavy sills, and trestles that carry the slide."""
    at = on_slide(kick); up = kick * .55
    for s in (-1, 1): beam(m, (s * .2, -.34 + kick, .04 + up), (s * .2, .6 + kick, .04 + up * .3), .065, .08, paint)
    for y in (-.3, .12, .56): beam(m, (-.27, y + kick, .05 + up), (.27, y + kick, .05 + up), .055, .06, 'warBeamD')
def stone_legs(m, kick=0, paint='warBeamD'):
    at = on_slide(kick); up = kick * .55
    for s in (-1, 1):
        beam(m, (s * .2, -.28 + kick, .07 + up), at(s * .075, .06, -.06), .055, .055, paint, (1, 0, 0)); beam(m, (s * .2, .22 + kick, .07 + up), at(s * .07, -.1, -.05), .05, .05, paint, (1, 0, 0)); beam(m, (s * .2, .54 + kick, .07 + up), at(s * .07, -.56, -.05), .045, .045, paint, (1, 0, 0))
    beam(m, (-.2, -.16 + kick, .22 + up), (.2, -.16 + kick, .22 + up), .04, .045, 'warBeamE')
def stone_slide(m, draw=None, kick=0, paint='warBeamE'):
    at = on_slide(kick); beam(m, at(0, -.84, -.02), at(0, .34, -.02), .12, .065, paint)
    for s in (-1, 1): beam(m, at(s * .052, -.82, .026), at(s * .052, .34, .026), .02, .034, 'warBeamD'); [beam(m, at(s * .064, f, -.022), at(s * .064, f + .03, -.022), .006, .075, 'iron') for f in (-.5, -.1, .26)]
    if draw is not None: f = claw_at(draw); beam(m, at(0, f - .1, .02), at(0, f + .3, .02), .07, .026, 'warBeamL'); m.box(*(at(0, f - .07, .03) - Vector((.03, .03, .0))), *(at(0, f - .07, .03) + Vector((.03, .03, .05))), 'iron')
def stone_frame(m, kick=0, fresh=False, sides=(-1, 1)):
    """Two boxes of oak as thick as a thigh. A beam below and a beam above hold them apart."""
    at = on_slide(kick); wood = ('warBeamL', 'warCutw', 'warBeamL') if fresh else ('warBeamE', 'warBeamD', 'warBeamE')
    for h in (-.13, .23):
        len(sides) > 1 and beam(m, at(-.17, .08, h), at(.17, .08, h), .1, .05, wood[2])
        for s in sides: beam(m, at(s * (REACH - .125), .08, h), at(s * (REACH + .125), .08, h), .17, .06, wood[0]); fresh or beam(m, at(s * (REACH - .127), .168, h), at(s * (REACH + .127), .168, h), .008, .064, 'iron')
    for s in sides:
        for x in (REACH - .1, REACH + .1): beam(m, at(s * x, .08, -.11), at(s * x, .08, .21), .036, .13, wood[1], (1, 0, 0)); fresh or [beam(m, at(s * x, .149, h), at(s * x, .149, h + .03), .04, .008, 'iron', (1, 0, 0)) for h in (-.02, .1)]
def stone_arms(m, draw, kick=0, sides=(-1, 1), cord=True):
    at = on_slide(kick); q = REST + (DRAWN - REST) * draw; f = claw_at(draw)
    for s in sides:
        a, b = at(s * REACH, .08, -.19), at(s * REACH, .08, .29); m.rod(a, b, .05, None, 'warSinew', 11); [m.rod(a.lerp(b, t) + V(-.045, 0, -.018), a.lerp(b, t) + V(.045, 0, .018), .0525, None, 'warSinewD', 11) for t in (.28, .4, .52, .64, .76)]
        for e, t in ((a, .1), (b, -.1)): d = (b - a) * t; m.rod(e, e + d, .07, None, 'warHelm', 12); m.rod(e - d * .25, e, .05, None, 'warHelmD', 12)
        root = at(s * REACH, .08, .05); tip = at(s * (REACH + ARM * math.cos(q)), .08 - ARM * math.sin(q), .05); m.rod(at(s * (REACH - .07 * math.cos(q)), .08 + .07 * math.sin(q), .05), tip, .036, .023, 'warBeamL', 9); [m.rod(root.lerp(tip, t), root.lerp(tip, t + .05), .034 - .01 * t, None, 'iron', 9) for t in (.5, .88)]
        if cord: m.rod(tip, at(s * .05, f, .065), .012, None, 'warSinew', 6)
    if cord: beam(m, at(-.065, f, .065), at(.065, f, .065), .028, .065, 'warHideD')
def stone_winch(m, turn, kick=0, line=None):
    """A barrel at the lower end with four long handspikes on each side, and a wheel of iron teeth that lets nothing go back."""
    at = on_slide(kick); axle = at(0, -.8, .03)
    for s in (-1, 1): beam(m, at(s * .085, -.8, -.06), at(s * .085, -.8, .09), .03, .08, 'warBeamD', (1, 0, 0))
    m.rod(axle - Vector((.2, 0, 0)), axle + Vector((.2, 0, 0)), .034, None, 'warBeamL', 9); m.rod(axle + Vector((.105, 0, 0)), axle + Vector((.125, 0, 0)), .065, None, 'iron', 12)
    for s in (-1, 1):
        for k in range(2): a = turn + k * math.pi / 2; v = Vector((0, math.cos(a), math.sin(a))) * .16; c = axle + Vector((s * (.17 + .025 * k), 0, 0)); m.rod(c - v, c + v, .0125, None, 'warBeamL', 6)
    if line is not None: m.rod(at(0, claw_at(line) - .07, .055), axle + Vector((0, 0, .034)), .011, None, 'rope', 5)
    return axle
def onager_bed(m, draw, kick=0, turn=.4, cord=True):
    """The whole engine. Returns where the stone lies."""
    stone_sills(m, kick=kick); stone_legs(m, kick); stone_slide(m, draw, kick); stone_frame(m, kick); stone_arms(m, draw, kick, cord=cord); stone_winch(m, turn, kick, draw); return on_slide(kick)(0, claw_at(draw) + .075, .095)
def heap_of_stones(m, x, y):
    for a, b, z in ((-.1, -.06, 0), (.03, -.09, 0), (.13, 0, 0), (-.02, .05, 0), (.1, .12, 0), (-.13, .08, 0), (-.03, -.03, .085), (.05, .03, .085), (-.06, .06, .085), (.0, .02, .165)): m.ball(x + a, y + b, z + ROUND - .006, ROUND, ('rock', 'rockD')[round(abs(a) * 100) % 3 == 1], 1, 10)
CREW6 = ((0, 'warRaw', 'warMadder'), (2, 'warRawB', 'warWeld'), (1, 'warRawG', 'warWoad'), (2, 'warMoss', 'warRim'), (0, 'warWornR', 'warRawB'), (1, 'warRawB', 'warMoss'))
def one_of_six(m, k, P, x, y, rot=0):
    n, tunic, hem = CREW6[k]; put(m, lambda q: body(q, P, shape=CREW[n], belt='warRim', head=('cap' if k == 5 else None), **{**LOOK[n], 'tunic': tunic, 'hem': hem}), x, y, rot=rot, k=1)
def onager(m, p):
    """Six men serve it. 0 it is drawn and loaded, 1 both arms fly forward and the frame jumps, 2 and 3 two men wind it back, 4 a stone comes, 5 it lies in the cradle."""
    i = round(p * 6) % 6; draw = (1, 0, .3, .72, 1, 1)[i]; kick = .035 * (i == 1); lies = onager_bed(m, draw, kick, (.4, .4, 1.3, 2.5, .4, .4)[i]); X, Y = .5, .62
    if i in (0, 5): m.ball(*lies, ROUND, 'rock', 1, 10)
    if i == 1: m.ball(*on_slide()(0, .78, .2), ROUND, 'rock', 1, 10)
    heap_of_stones(m, X, Y); axle = on_slide()(0, -.8, .03); h = axle.z / TALL
    for s, k in ((-1, 0), (1, 1)): # they pull the handspikes down, one hand over the other
        if i in (2, 3): u = (.05, -.05)[i - 2] * s; P = stand(Vector((-.05, -.13, h + .07 + u)), Vector((.05, -.13, h + .07 - u)), (.34, .5)[i - 2], 0, (0, .03, (.18, .165)[i - 2]), ((-.05, .06, 0), (.05, -.05, 0)), nod=.25)
        elif i == 1: P = stand(Vector((-.1, .0, .24)), Vector((.1, .02, .24)), -.14, -s * .4, (0, .035, .18), ((-.05, .05, 0), (.05, -.05, 0)), nod=-.25)
        else: P = stand(Vector((-.05, -.12, h + .05)), Vector((.05, -.12, h + .05)), .2, -s * .25, (0, .02, .182), ((-.045, .04, 0), (.045, -.04, 0)), nod=.0)
        one_of_six(m, k, P, s * .36, axle.y + .01, -s * math.pi / 2)
    # he brings the stone, and lays it in over the side
    if i in (2, 3): P = stand(Vector((-.05, -.13, (.08, .17)[i - 2])), Vector((.05, -.13, (.08, .17)[i - 2])), (.85, .4)[i - 2], 0, (0, .035, (.14, .17)[i - 2]), nod=.4); x, y, t, held = X - .02, Y - .28, math.pi, i == 3
    elif i == 4: P = stand(Vector((-.05, -.13, .27)), Vector((.05, -.13, .27)), -.03, 0, (0, .015, .184), ((-.045, -.06, 0), (.045, .06, 0)), nod=.0); x, y, t, held = .68, .34, -math.pi * .55, True
    elif i == 5: P = stand(Vector((-.045, -.16, .31)), Vector((.045, -.16, .31)), .36, 0, (0, .0, .184), nod=.2); x, y, t, held = .2, .29, -math.pi * .75, False # between the arm and the slide, where the cord cannot catch him
    else: P = stand(Vector((-.09, -.03, .2)), Vector((.09, -.03, .2)) if i == 0 else Vector((.06, -.07, .36)), .0, 0, (0, .01, .188), nod=(0, -.2)[i]); x, y, t, held = .68, .36, -.5, False
    one_of_six(m, 2, P, x, y, t)
    if held: q = P['hands'][0]; c = Vector((0, q.y - .035, q.z * TALL + .02)); m.ball(x + c.x * math.cos(t) - c.y * math.sin(t), y + c.x * math.sin(t) + c.y * math.cos(t), c.z, ROUND, 'rock', 1, 10)
    # he rolls the next one out of the heap
    P = stand(Vector((-.05, -.12, (.1, .2, .12, .08, .08, .1)[i])), Vector((.05, -.12, (.1, .2, .12, .08, .1, .08)[i])), (.7, .1, .6, .8, .8, .7)[i], 0, (0, .03, (.15, .185, .155, .14, .14, .15)[i]), nod=(.35, -.1, .3, .4, .4, .35)[i]); one_of_six(m, 3, P, X + .03, Y + .32, 0)
    # he looks along the slide, lifts his arm, and lets it fall
    P = stand(Vector((-.09, -.03, .2)) if i else Vector((-.07, -.05, .44)), Vector((.05, -.1, .24)), (.05, .1, 0, 0, .12, .2)[i], 0, (0, .01, .187), ((-.04, .02, 0), (.045, -.03, 0)), nod=(.05, -.15, .05, 0, .1, .15)[i]); one_of_six(m, 4, P, -.3, 1.02, .28)
    # and he keeps the sinew dry with a hide, and covers his ears
    P = stand(Vector((-.05, -.08, .37)) if i < 2 else Vector((-.06, -.12, .3)), Vector((.05, -.08, .37)) if i < 2 else Vector((.06, -.12, (.26, .3, .33, .28)[i - 2])), (.12, .2, .1, .08, .08, .05)[i], 0, (0, .01, .184), ((-.045, .03, 0), (.045, -.03, 0)), nod=(.15, .3, 0, 0, 0, 0)[i]); one_of_six(m, 5, P, -.66, .5, math.pi * .5)
    if i > 1: m.rod((-.52, .4, .4), (-.52, .6, .4), .016, None, 'warHideD', 6); m.add([(-.52, .39, .41), (-.52, .61, .41), (-.5, .6, .24), (-.5, .4, .26)], [(0, 1, 2, 3)], 'warHideE')
def onager_road(m, p):
    """On four wheels behind two oxen, its arms turned in. Two of its men lead and four walk beside it."""
    sub = type(m)(1); stone_sills(sub); stone_legs(sub); stone_slide(sub); stone_frame(sub); stone_arms(sub, 0, cord=False); stone_winch(sub, .4); G = .3
    for mt, (vs, fs) in sub.p.items(): m.add([(x, y + G, z + .09) for x, y, z in vs], fs, mt)
    for y in (-.2, .48):
        m.rod((-.3, y + G, .13), (.3, y + G, .13), .026, None, 'warBeamD', 8)
        for s in (-1, 1): solid(m, s * .3, y + G, .13, p * math.pi * 1.2)
    for x in (-.135, .135): ox(m, x, -.66, p, skin='oxW', dark='oxWD')
    m.rod((-.27, -.71, .42), (.27, -.71, .42), .02, None, 'wood', 7); m.rod((0, -.74, .4), (0, -.05 + G, .2), .022, None, 'woodL', 6); [m.rod((x, -.71, .42), (x, -.71, .3), .009, None, 'woodD', 5) for x in (-.24, -.03, .03, .24)]
    for k, x, y, late in ((0, -.36, -1.0, 0), (2, .38, -.9, .5), (1, -.5, -.05, .3), (3, .5, .15, .7), (4, -.46, .72, .55), (5, .44, .86, .1)):
        P = walk((p + late) % 1, .08); up = P['hip'][2]
        if k in (0, 2): P['hands'][1 if k == 0 else 0] = Vector((.1 if k == 0 else -.1, .03, up + .12))
        one_of_six(m, k, P, x, y)

def shed(m, p, swing, lashed):
    """A roof on wheels against stones and fire: raw hides over boards. The ram hangs in it on ropes."""
    X, A, B, z = .2, -.46, .46, .49
    for y in (-.34, .34):
        m.rod((-.27, y, .09), (.27, y, .09), .02, None, 'warBeamD', 7)
        for s in (-1, 1): solid(m, s * .265, y, .09, p * math.pi)
    for s in (-1, 1): beam(m, (s * X, A, .1), (s * X, B, .1), .04, .05, 'warBeamE'); beam(m, (s * X, A, z), (s * X, B, z), .034, .04, 'warBeamE')
    for y in (A + .03, 0, B - .03):
        for s in (-1, 1): beam(m, (s * X, y, .1), (s * X, y, z), .036, .036, 'warBeamE', (1, 0, 0)); beam(m, (s * X, y, z), (0, y, z + .2), .03, .034, 'warBeamD')
    beam(m, (0, A - .02, z + .2), (0, B + .02, z + .2), .04, .04, 'warBeamE')
    m.rod((0, -.62 + swing, .245), (0, .5 + swing, .245), .04, .036, 'warBeamL', 10); m.rod((0, -.7 + swing, .245), (0, -.56 + swing, .245), .05, .047, 'warCapI', 9); m.rod((0, -.722 + swing, .245), (0, -.7 + swing, .245), .036, .05, 'warTinD', 9); [m.rod((0, y + swing, .245), (0, y + .022 + swing, .245), .058, None, 'warSpine', 9) for y in (-.67, -.585)] # a cap of forged iron with two collars, bright only where it hits
    for y in (-.3, 0, .3): m.rod((0, y + swing, .245), (0, y, z + .19), .008, None, 'rope', 5); m.rod((0, y - .012 + swing, .245), (0, y + .012 + swing, .245), .045, None, 'rope', 9)
def roof_of_hides(m):
    """Five skins of oxen on each side, side by side like tiles, with the hair out. They are wet against fire."""
    r = random.Random(4); X, z = .27, .47; n = 6
    for s in (-1, 1):
        at = lambda u, t, h=0: Vector((s * (X * (1 - t)) + s * h * .6, -.52 + 1.04 * u, z - .02 + .22 * t + h * .8))
        for i in range(n): a, b = i / n, (i + 1) / n; m.add([at(a, 0), at(b, 0), at(b, 1), at(a, 1)], [(0, 1, 2, 3)], ('warBeamE', 'warBeamD')[i % 2])
        for j in range(5):
            u, w = j / 5 - .012, .225; paint = ('warHideE', 'warHideL2', 'warHideD', 'warHideB2', 'warHideE')[(j + (s > 0) * 2) % 5]; k = .008 + .005 * (j % 2); low = -.1 - .03 * (j % 3)
            pts = [(u + .02, low + .05), (u + .035, low - .05), (u + .07, low + .02), (u + w * .5, low + .035), (u + w - .07, low + .02), (u + w - .035, low - .07), (u + w - .015, low + .06), (u + w, .5), (u + w - .01, 1.02), (u + .01, 1.02), (u, .5)]
            m.add([at(a, b, k) for a, b in pts], [tuple(range(11))], paint); line = [at(a, b, k + .003) for a, b in pts[:7]]; [m.rod(a, b, .0065, None, finish.shade(paint, -34), 4) for a, b in zip(line, line[1:])]; m.rod(at(u + w, .06, k), at(u + w, .97, k), .006, None, finish.shade(paint, -40), 4)
            if j % 3 == 1: c = u + w * .45; m.add([at(c, .78, k + .004), at(c + .022, .76, k + .004), at(c + .03, .2, k + .004), at(c + .012, .08, k + .004), at(c - .006, .25, k + .004)], [(0, 1, 2, 3, 4)], finish.shade(paint, -20))
    m.rod((0, -.53, z + .215), (0, .53, z + .215), .026, None, 'warHideD', 8)
def ram(m, p):
    i = round(p * 6) % 6; swing = (.14, .17, .06, -.12, -.04, .07)[i]; shed(m, 0, swing, False)
    for n, (x, y) in enumerate(((-.115, -.16), (.115, -.16), (-.115, .2), (.115, .2))):
        s = -1 if x < 0 else 1; reach = swing * .75; P = stand(Vector((.05 if s < 0 else -.09, -.02 + reach, .2)), Vector((.09 if s < 0 else -.05, .04 + reach, .2)), .1 - swing * 1.1, 0, (0, .02 + swing * .35, .176), ((-.035, -.06, 0), (.035, .07, 0)), nod=.0); hand(m, n % 3, P, x * 1.0, y)
    P = stand(Vector((-.06, -.1, .24)), Vector((.05, -.13 + swing * .4, .26)), .22 - swing, 0, (0, .03, .178), ((-.045, -.05, 0), (.045, .09, 0)), nod=-.05); hand(m, 1, P, .0, .66 + swing * .3) # the fifth stands behind and gives the beat
    roof_of_hides(m)
def ram_road(m, p):
    shed(m, p, .02, True)
    for n, (x, y, late) in enumerate(((-.115, -.16, 0), (.115, -.12, .5), (-.115, .24, .5), (.115, .28, 0))):
        P = walk((p + late) % 1, .055); up = P['hip'][2]; P.update(lean=.2); P['hands'] = [Vector((-.06, -.11, up + .05)), Vector((.06, -.11, up + .05))]; hand(m, n % 3, P, x, y)
    P = walk((p + .25) % 1, .06); up = P['hip'][2]; P.update(lean=.36, nod=.02); P['hands'] = [Vector((-.07, -.15, up + .06)), Vector((.07, -.15, up + .06))]; hand(m, 1, P, 0, .66)
    roof_of_hides(m)
# ---- an engine when its men have run, in flames, and what is left of it
def ballista_left(m, p=0): z = .315; catapult(m, z, .55, True, .13); ballista_foot(m, z)
def onager_left(m, p=0): onager_bed(m, .5); heap_of_stones(m, .5, .62)
def ram_left(m, p=0): shed(m, 0, .05, False); roof_of_hides(m)
def moved(m, q, place, paint=lambda k: k):
    for mt, (vs, fs) in q.p.items(): m.add([place(*v) for v in vs], fs, paint(mt))
def litter(m, seed, n, wide=.42, paints=('warBeamE', 'warBeamL', 'warBeamD')):
    r = random.Random(seed)
    for _ in range(n): a = r.uniform(0, 6.3); d = r.uniform(.12, wide); chunk(m, d * math.cos(a), d * math.sin(a), .01, r.uniform(.05, .17), r.uniform(.015, .03), .02, r.uniform(0, 6.3), 0, r.choice(paints))
def ballista_broken(m, p=0):
    """One leg is gone, so it has fallen on its nose. One arm is off, and the sinew has run out of its frame."""
    q = type(m)(1); catapult(q, .2, 0, False, .1); a, b = .42, .3; c, s, k, l = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
    def place(x, y, z): z -= .13; y, z = y * c - z * s, y * s + z * c; x, z = x * k - z * l, x * l + z * k; return x + .03, y - .03, z + .2
    moved(m, q, place)
    for e in ((-.2, .12, .02), (.16, .26, .02)): beam(m, (0, .0, .15), e, .026, .026, 'warBeamD')
    m.rod((0, 0, .02), (.02, .02, .19), .026, .022, 'warBeamE', 8); beam(m, (.2, -.34, .015), (.4, -.2, .02), .026, .026, 'warBeamD'); m.rod((-.32, -.1, .02), (-.2, .1, .03), .02, .013, 'warBeamD', 7)
    P = [Vector((-.12 + .05 * i, -.28 - .05 * math.sin(i * 1.7), .012)) for i in range(7)]; [m.rod(a, b, .011, None, 'warSinew', 5) for a, b in zip(P, P[1:])]; litter(m, 3, 9)
    for x, y, t in ((.3, .1, .4), (.36, .16, 1.9), (.25, .22, 2.6)): d = Vector((math.cos(t), math.sin(t), 0)); a = Vector((x, y, .012)); m.rod(a, a + d * .24, .0085, None, 'warAsh', 5); m.rod(a + d * .24, a + d * .3, .015, .002, 'warEdge', 5)
def onager_broken(m, p=0):
    """One box of the frame has burst and lies beside it with its arm, the slide has come down at the front, and the cord hangs loose."""
    stone_sills(m); q = type(m)(1); stone_slide(q, .2); stone_frame(q, sides=(-1,)); stone_arms(q, .1, sides=(-1,), cord=False); stone_winch(q, 1.1)
    a = .44; c, s = math.cos(a), math.sin(a); moved(m, q, lambda x, y, z: (x + .12 * (z - .4), .5 + (y - .5) * c - (z - .25) * s, max(.01, .25 + (y - .5) * s + (z - .25) * c)))
    for s_ in (-1, 1): beam(m, (s_ * .2, .54, .07), (s_ * .08, .5, .22), .045, .045, 'warBeamD', (1, 0, 0))
    beam(m, (-.24, -.3, .1), (-.05, -.12, .22), .05, .05, 'warBeamD'); beam(m, (.05, -.5, .03), (.34, -.62, .03), .055, .055, 'warBeamD')
    q = type(m)(1); stone_frame(q, sides=(1,)); stone_arms(q, .35, sides=(1,), cord=False); k, l = math.cos(1.35), math.sin(1.35)
    def fallen(x, y, z): x, z = x - REACH, z - PIVOT; x, z = x * k + z * l, z * k - x * l; return .5 + x * .9 + y * .2, -.12 + y, max(.008, .13 + z)
    moved(m, q, fallen)
    P = [Vector((-.3 + .07 * i, -.52 - .06 * math.sin(i * 1.5), .014)) for i in range(10)]; [m.rod(a, b, .0125, None, 'warSinew', 5) for a, b in zip(P, P[1:])]; [m.rod((.3 + .05 * i, .16 + .03 * i, .02), (.36 + .05 * i, .28 + .02 * i, .02), .012, .006, 'warSinew', 5) for i in range(4)]
    heap_of_stones(m, .5, .62); m.ball(.2, .86, ROUND, ROUND, 'rock', 1, 10); litter(m, 7, 14, .62)
def ram_broken(m, p=0):
    """The posts of one side have given way: the roof has come down on the ram, half its hides have slipped off, and a wheel has rolled away."""
    q = type(m)(1); shed(q, 0, .02, False); roof_of_hides(q)
    def place(x, y, z): t = max(0, z - .1); return x + .75 * t + .06 * math.sin(3 * y) * t, y + .1 * t, min(z, .1) + t * (.42 + .22 * (y + .5))
    moved(m, q, place); m.rod((.5, -.62, .02), (.5, -.62, .058), .09, None, 'warBeamD', 14); m.rod((.5, -.62, .058), (.5, -.62, .066), .078, None, 'warBeamE', 14); m.rod((.5, -.62, .066), (.5, -.62, .08), .024, None, 'iron', 8)
    m.add([(-.5, -.3, .012), (-.44, .0, .03), (-.3, .06, .05), (-.24, -.2, .06), (-.34, -.36, .02)], [(0, 1, 2, 3, 4)], 'warHideE'); m.add([(.36, .42, .012), (.62, .36, .012), (.66, .56, .02), (.44, .66, .012)], [(0, 1, 2, 3)], 'warHideL2'); litter(m, 11, 12, .55)
WOOD = ('warBeam', 'warStake', 'warCutw', 'warAsh', 'warPlank', 'wood', 'beam')
def burnt(broken):
    """The same heap when the fire is out: the wood is black, the hides are gone or stiff, and only the iron looks as before."""
    def draw(m, p=0):
        q = type(m)(1); broken(q)
        moved(m, q, lambda x, y, z: (x, y, z), lambda k: k if k in ('iron', 'warHelm', 'warTinD', 'warSpine', 'warEdge', 'rock', 'warCapI') else ('char' if len(k) % 2 else 'charL') if k.startswith(WOOD) else 'charL' if k.startswith('warHide') else 'soot')
        r = random.Random(5); [m.ball(r.uniform(-.3, .3), r.gauss(0, .3), .006, r.uniform(.02, .05), ('ashA', 'ashL', 'ashD')[k % 3], .25, 6) for k in range(24)]
    return draw
def blaze(m, r, x, y, z, k, turn):
    """Many narrow tongues of different heights, for one broad one looks like a hat."""
    for i in range(8):
        d = (i - 3.5) / 3.5; high = (1 - .65 * abs(d)) * r.uniform(.6, 1.15); late = r.random(); q = math.sin(math.tau * (turn + late)); h = k * high * (1 + .25 * q); a, b = x + d * k * .55, y + r.uniform(-.25, .25) * k; w = k * r.uniform(.1, .15); bend = k * .12 * math.cos(math.tau * (turn + late)); paint = 'flameB' if i in (2, 5) else 'flameA'
        h *= .7 if paint == 'flameB' else 1; m.rod((a, b, z - .01), (a + bend * .3, b, z + h * .4), w, w * .85, paint, 6); m.rod((a + bend * .3, b, z + h * .4), (a + bend, b, z + h), w * .85, .002, paint, 6)
def alight(left, spots):
    """A layer for three pictures, one over into the next. spots = x, y, height, how large."""
    def draw(m, p):
        left(m); m.cover(); r = random.Random(9); turn = round(p * flames.FLAMES) / flames.FLAMES
        for x, y, z, k in spots: blaze(m, r, x, y, z, k * 1.5, turn)
    return draw
ALIGHT = {'ballista': (ballista_left, ((0, -.2, .35, .13), (0, .24, .3, .1), (-.14, -.12, .42, .1), (.06, .1, .06, .09))),
          'onager': (onager_left, ((-.29, -.02, .8, .14), (.29, -.02, .8, .11), (0, .1, .5, .12), (-.45, .1, .55, .1), (.2, .45, .12, .11), (0, .68, .28, .1))),
          'ram': (ram_left, ((0, -.4, .7, .13), (0, .05, .71, .16), (0, .38, .7, .11), (.24, -.15, .5, .12), (-.24, .2, .5, .13)))}
FIGURES = {'ballista': ballista_road, 'ballista_set': ballista, 'onager': onager_road, 'onager_set': onager, 'ram': ram_road, 'ram_set': ram}
for _name, _broken in (('ballista', ballista_broken), ('onager', onager_broken), ('ram', ram_broken)): FIGURES |= {_name + '_left': ALIGHT[_name][0], _name + '_burns': alight(*ALIGHT[_name]), _name + '_broken': _broken, _name + '_burnt': burnt(_broken)}
FRAMES = {n: 6 if n.endswith('_set') else flames.FLAMES if n.endswith('_burns') else 1 for n in FIGURES if '_' in n}
NO_SHADE = {n for n in FIGURES if n.endswith('_burns')}
ENGINES = {n: 'ship' for n in ('ballista', 'onager', 'ram')} # on a smaller canvas the shade is cut


# ======== the yards and shops of war ========
import horses
from people import FIGURES as WALKERS
from sizes import FIGURE
S.update({'warLadderD': ('#4f3926', '#40301f', 9, ''), 'warLadderL': ('#dcc494', '#cbb07e', 9, ''), 'warSootW': ('#765546', '#664a3d', 14, ''), 'warSootD': ('#4a3930', '#3d2f28', 12, ''), 'warCoal': ('#3a3330', '#2b2624', 20, ''), 'warGlowF': ('#f3b442', '#e07b2c', 9, 'glow'), 'warTrod': ('#bfa57a', '#ad9267', 9, ''), 'warTrodD': ('#a98f67', '#978057', 9, ''), 'warHay': ('#d8c48c', '#bfa76c', 20, ''), 'warPlankW': ('#a98458', '#93704a', 12, ''), 'warSmokeW': ('#bdb7ab', '#a9a398', 6, '')})
SEEN = FIGURE # people and horses in a yard are as large as in the street
def person(m, draw, x, y, rot=0, z=0): put(m, draw, x, y, z, rot)
def craftsman(m, n, P, x, y, rot=0, z=0, **more): put(m, lambda q: body(q, P, shape=CREW[n], belt='warRim', **{**LOOK[n], **more}), x, y, z, rot)
def house(m, x0, y0, x1, y1, z, rise, family, wall='lime', along='x', o=.08):
    """Walls on a stone foot, and a saddle roof of the trades."""
    roof_families.use(m, family); m.box(x0 - .02, y0 - .02, 0, x1 + .02, y1 + .02, .16, 'stone'); m.box(x0, y0, .16, x1, y1, z, wall); top = z + rise
    if along == 'x':
        c = (y0 + y1) / 2; dz = rise * o / ((y1 - y0) / 2)
        for x in (x0, x1): m.add([(x, y0, z), (x, y1, z), (x, c, top)], [(0, 1, 2)], wall)
        works_roofs.slope(m, (x0 - o, y0 - o, z - dz), (x1 + o, y0 - o, z - dz), (x1 + o, c, top), (x0 - o, c, top), family); works_roofs.slope(m, (x1 + o, y1 + o, z - dz), (x0 - o, y1 + o, z - dz), (x0 - o, c, top), (x1 + o, c, top), family)
        works_roofs.ridge(m, (x0 - o, c, top + .02), (x1 + o, c, top + .02), family)
    else:
        c = (x0 + x1) / 2; dz = rise * o / ((x1 - x0) / 2)
        for y in (y0, y1): m.add([(x0, y, z), (x1, y, z), (c, y, top)], [(0, 1, 2)], wall)
        works_roofs.slope(m, (x0 - o, y1 + o, z - dz), (x0 - o, y0 - o, z - dz), (c, y0 - o, top), (c, y1 + o, top), family); works_roofs.slope(m, (x1 + o, y0 - o, z - dz), (x1 + o, y1 + o, z - dz), (c, y1 + o, top), (c, y0 - o, top), family)
        works_roofs.ridge(m, (c, y0 - o, top + .02), (c, y1 + o, top + .02), family)
def porch(m, x0, y0, x1, y1, low, high, family, posts=3, free=False):
    """A roof with one slope on posts. It starts a hand below the eave of the house, in its shade: two roofs, and never one that bends."""
    high = min(high, low + .15); y1 -= .015; roof_families.use(m, family); works_roofs.slope(m, (x0, y0, low), (x1, y0, low), (x1, y1, high), (x0, y1, high), family); free or m.box(x0 + .02, y1 - .02, high - .02, x1 - .02, y1 + .03, high + .085, 'warGapS')
    for i in range(posts): x = x0 + .07 + (x1 - x0 - .14) * i / (posts - 1); m.box(x - .028, y0 + .05, 0, x + .028, y0 + .106, low + .01, 'warBeamE'); m.box(x - .045, y0 + .035, 0, x + .045, y0 + .12, .05, 'stone')
    m.box(x0 + .02, y0 + .055, low - .03, x1 - .02, y0 + .1, low + .02, 'warBeamD')
def yard(m, n, paint='warTrod', dirt=None, path=None, seed=1):
    """Trodden earth. Grass grows in over its edge in tongues, and each trade leaves its own dirt. path = (x, y): where the door is."""
    r = random.Random(seed * 7 + n); P = []; e = n / 2 - .045; k = n * 9; lean = r.uniform(0, 6)
    for side in range(4):
        for i in range(k):
            t = -1 + 2 * i / k; a, b = [(t, -1), (1, t), (-t, 1), (-1, -t)][side]; bite = .05 * (1 + math.sin(t * n * 4.3 + side * 2 + lean)) * .5 + (r.uniform(.05, .13) if (i * 7 + side * 3 + seed) % 5 == 0 else r.uniform(0, .02)); corner = max(0, abs(t) - .86) * 1.1; q = e - bite - corner; P.append((a * q, b * q))
    m.prism(P, 0, .012, paint)
    if path:
        x, y = path; L = [(x, y), (x + .02, y * .6 - e * .2), (x - .05, -e * .72), (x - .02, -e - .02)]; [m.add([(a - .1, b, .0125 + .0002 * i), (a + .1, b, .0125 + .0002 * i), (c + .12, d, .0125 + .0002 * i), (c - .12, d, .0125 + .0002 * i)], [(0, 3, 2, 1)], 'warPathL') for i, ((a, b), (c, d)) in enumerate(zip(L, L[1:]))]
    if not dirt: return
    kind, spots = dirt
    for x, y, w, many in spots:
        if kind == 'soot': m.prism([(x + w * (1 + .25 * math.sin(3 * a)) * math.cos(a), y + w * .8 * math.sin(a)) for a in (i * math.tau / 12 for i in range(12))], .0121, .0136, 'warSootG')
        for _ in range(many):
            a, b = x + r.gauss(0, w * .55), y + r.gauss(0, w * .5)
            if max(abs(a), abs(b)) > e - .1: continue
            c = r.uniform(0, 3.1); u, v = .02 * math.cos(c), .02 * math.sin(c)
            if kind == 'soot': m.ball(a, b, .014, r.uniform(.01, .022), ('warCoal', 'warSootG', 'warSlagG')[_ % 3], .6, 5)
            elif kind == 'dung': m.ball(a, b, .014, r.uniform(.016, .026), 'warDungD', .6, 6)
            else: m.rod((a - u, b - v, .015), (a + u, b + v, .017), .0065, .004, {'shavings': ('warCutw', 'warBeamL'), 'straw': ('warHay', 'straw')}[kind][_ % 2], 4)
def site(m, n, R, z, rise, wall, step, along='x', seed=1):
    """A shop that is being built. 11: the stone foot, the posts and the first wall. 12: all walls, and the beams of the roof."""
    x0, y0, x1, y1 = R; yard(m, n, 'warTrod', ('shavings', ((x0 * .6, y0 - .25, .2, 14),)), None, seed); m.box(x0 - .02, y0 - .02, 0, x1 + .02, y1 + .02, .16, 'stone'); m.box(x0 + .05, y0 + .05, .16, x1 - .05, y1 - .05, .162, 'warSoilW'); posts = [(x, y) for x in (x0 + .035, (x0 + x1) / 2, x1 - .035) for y in (y0 + .035, y1 - .035)]
    for x, y in posts: m.box(x - .035, y - .035, .16, x + .035, y + .035, z, 'warBeamE')
    if step == 11:
        m.box(x0, y1 - .06, .16, x1, y1, z * .92, wall); m.box(x0, (y0 + y1) / 2, .16, x0 + .06, y1 - .06, z * .6, wall); m.box(x1 - .06, y1 - .28, .16, x1, y1 - .06, z * .45, wall)
        for y in (y0 + .035, y1 - .035): m.box(x0, y - .025, z, x1 if y > y0 + .1 else (x0 + x1) / 2, y + .025, z + .05, 'warBeamD')
    else:
        m.box(x0, y1 - .06, .16, x1, y1, z, wall); m.box(x0, y0 + .06, .16, x0 + .06, y1 - .06, z, wall); m.box(x1 - .06, y0 + .06, .16, x1, y1 - .06, z, wall); d = (x0 + x1) / 2; m.box(x0, y0, .16, d - .14, y0 + .06, z, wall); m.box(d + .14, y0, .16, x1, y0 + .06, z, wall); m.box(d - .16, y0 - .01, .6, d + .16, y0 + .07, .65, 'warBeamD')
        for y in (y0 + .03, y1 - .03): m.box(x0 - .04, y - .03, z, x1 + .04, y + .03, z + .05, 'warBeamD')
        if along == 'x':
            c = (y0 + y1) / 2; m.rod((x0 - .06, c, z + rise), (x1 + .06, c, z + rise), .028, None, 'warBeamE', 6); k = max(4, round((x1 - x0) / .22))
            for i in range(k + 1): x = x0 + (x1 - x0) * i / k; [m.rod((x, y, z + .05), (x, c, z + rise - .01), .018, None, 'warBeamL', 5) for y in (y0 - .06, y1 + .06)]
            for t in (.3, .65): m.rod((x0 - .05, y0 + (c - y0) * t, z + .05 + rise * t), (x0 + (x1 - x0) * .55, y0 + (c - y0) * t, z + .05 + rise * t), .011, None, 'warCutw', 5)
    for x in (x0 + .12, (x0 + x1) / 2, x1 - .12): m.rod((x, y0 - .22, 0), (x, y0 - .22, z + .22), .016, None, 'warBeamL', 6)
    m.rod((x0, y0 - .22, z * .62), (x1, y0 - .22, z * .62), .013, None, 'warBeamL', 5); m.box(x0, y0 - .22, z * .62 + .012, x1, y0 - .1, z * .62 + .028, 'warPlankW'); m.ladder((x1 - .02, y0 - .5, 0), (x1 - .1, y0 - .24, z * .62 + .16), .05, 7); e = n / 2
    tools_of_building(m, ((-e + .5, -e + .3), (e * .1, -e + .28)), step == 12)
def leaning(m, x, y, z, paint, kind='long', k=1.3, face=(0, -1, .22), sign=True):
    """A shield that leans on a wall or stands in a rack. Its paint is dry."""
    n, side, up = men.shield_axes(face); w, h, bend_ = men.SHAPES[kind]; w *= .86 if kind == 'long' else 1; c = Vector((x, y, z)); N = 18
    P = lambda q, a, out: c + side * (w * k * q * men.outline(kind, a) * math.cos(a)) + up * (h * k * q * men.outline(kind, a) * math.sin(a)) + n * (out - bend_ * k * (q * math.cos(a)) ** 2)
    m.add([P(.95, i * math.tau / N, .01) for i in range(N)], [tuple(range(N))], paint); m.add([P(.95, i * math.tau / N, -.01) for i in range(N)], [tuple(range(N))[::-1]], 'warBoard')
    ring = [P(.97, i * math.tau / N, 0) for i in range(N)]; [m.rod(a, b, .014, None, 'warRim', 5) for a, b in zip(ring, ring[1:] + ring[:1])]
    if sign and kind == 'long': m.rod(c - up * h * k * .74 + n * .012, c + up * h * k * .3 + n * .014, .01, .014, 'warRim', 5); q = c + up * h * k * .55 + n * .014; [m.rod(q - side * .03 + up * e, q + side * .03 + up * e, .007, None, 'warCreamS', 4) for e in (-.02, .02)]; m.rod(q - up * .04, q + up * .04, .007, None, 'warCreamS', 4)
    if sign and kind != 'moon': m.rod(c + n * .008, c + n * .036, .032, .012, 'warTinD', 8)
DYES = ('warMadder', 'warWoad', 'warWeld', 'warMoss')

def forge(m, x, y):
    m.box(x - .2, y - .17, 0, x + .2, y + .17, .3, 'brick'); m.box(x - .22, y - .19, .3, x + .22, y + .19, .335, 'warAshB'); m.box(x - .13, y - .1, .335, x + .13, y + .1, .35, 'warCoal')
    m.box(x - .196, y + .1, .335, x + .196, y + .176, .8, 'brick'); P = [(x - .2, y - .12, .74), (x + .2, y - .12, .74), (x + .2, y + .18, .74), (x - .2, y + .18, .74), (x - .09, y + .0, 1.0), (x + .09, y + .0, 1.0), (x + .09, y + .18, 1.0), (x - .09, y + .18, 1.0)]; m.add(P, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0)], 'lime')
    m.box(x - .09, y + .0, 1.0, x + .09, y + .18, 1.42, 'brick'); m.box(x - .115, y - .025, 1.42, x + .115, y + .205, 1.46, 'warAshC'); m.box(x - .06, y + .03, 1.455, x + .06, y + .15, 1.465, 'soot')
def fire(m, x, y): [m.ball(x + a, y + b, .355, .03, 'warGlowF' if (a + b) * 100 % 3 < 2 else 'warCoal', .6, 7) for a in (-.08, -.02, .05, .1) for b in (-.05, .02, .06)]; m.ball(x, y, .38, .045, 'warGlowF', 1.3, 8)
def anvil(m, x, y): m.cyl(x, y, 0, .2, .085, .08, 'bark', 10); m.box(x - .05, y - .03, .2, x + .05, y + .03, .26, 'iron'); m.box(x - .075, y - .038, .26, x + .075, y + .038, .29, 'warTinD'); m.rod((x + .07, y, .275), (x + .14, y, .28), .022, .006, 'warTinD', 7)
def smithy(m, f, v): # it rests. The game lets the smoke rise from the chimney
    if f > 10: return site(m, 2, (-.86, .12, .4, .88), .82, .42, 'mud', f, seed=2)
    yard(m, 2, 'warTrodD', ('soot', ((-.72, -.55, .2, 26), (.45, -.55, .16, 14))), (-.49, .1), 2); house(m, -.86, .12, .4, .88, .82, .42, family_of('warsmithy'), 'mud'); m.box(-.62, .1, 0, -.36, .125, .5, 'warBeamD'); m.box(-.66, .095, .5, -.32, .125, .54, 'warBeamE'); m.window((-.86, .12, .4, .88), 'f', .92, .42, .16, .18)
    forge(m, .66, .42); porch(m, .06, -.2, .94, .3, .92, 1.07, family_of('warsmithy'), 2); m.box(.46, .589, .82, .86, .601, 1.0, 'warSootG')
    for x in (.12, .2, .28, .36): m.rod((x, .1, .62), (x + .01, .1, .38 + .04 * (x > .2)), .008, None, 'warSlagG', 5); m.ball(x + .01, .1, .38, .014, 'warSlagG', 1.3, 5) # tongs and hammers on a rail
    m.rod((.08, .1, .63), (.4, .1, .63), .012, None, 'warBeamD', 5); m.rod((.86, -.5, .16), (.93, -.5, .16), .12, None, 'warAshB', 14); m.rod((.8, -.5, .16), (.99, -.5, .16), .012, None, 'warCapI', 6); [m.rod((a, -.5 + b, 0), (a, -.5, .17), .014, None, 'warBeamD', 5) for a in (.82, .97) for b in (-.09, .09)] # the grindstone
    [m.ball(.78 + .05 * i, -.72 + .03 * (i % 2), .02, .03, 'warSlagG', .7, 6) for i in range(4)]
    anvil(m, .2, -.46); m.cyl(.68, -.3, 0, .2, .1, .115, 'warBeamE', 12); m.cyl(.68, -.3, .195, .2, .1, None, 'water', 12); [m.cyl(.68, -.3, z, z + .02, .114, None, 'iron', 12) for z in (.04, .14)]
    for i in range(5): m.box(-.82, -.02 - .035 * i, .02 + .0 * i, -.34, .005 - .035 * i, .05, 'warTinD') # bars of iron from the ship
    for i in range(3): m.box(-.78, -.03 - .04 * i, .05, -.38, -.002 - .04 * i, .078, 'iron')
    r = random.Random(3); [m.ball(-.72 + r.gauss(0, .07), -.6 + r.gauss(0, .08), .02 + .05 * r.random(), .045, 'warCoal', .8, 6) for _ in range(34)]
    m.rod((-.3, -.72, 0), (-.3, -.72, .46), .018, None, 'warBeamE', 7); m.rod((-.42, -.72, .37), (-.18, -.72, .37), .016, None, 'warBeamE', 7); m.ball(-.3, -.72, .5, .045, 'warBeamL', 1.1, 8) # a wooden figure
    loft(m, [(Vector((-.3, -.72, .24)), .085, .065, .04), (Vector((-.3, -.72, .28)), .075, .06, .02), (Vector((-.3, -.72, .38)), .1, .05, 0), (Vector((-.3, -.72, .41)), .05, .04, 0)], 'warMail', Vector((1, 0, 0)), Vector((0, 1, 0)), 12, dye=lambda row, side: finish.shade('warMail', (18, -20)[(row + side) % 2]))
def smithy_work(m, f, v): # fire, a hammer for two, and the shirt of mail has grown
    smithy(m, 1, 0); m.cover('shade'); fire(m, .66, .42); loft(m, [(Vector((-.3, -.72, .14)), .088, .068, .04), (Vector((-.3, -.72, .25)), .083, .064, .02)], 'warMail', Vector((1, 0, 0)), Vector((0, 1, 0)), 12, dye=lambda row, side: finish.shade('warMail', (18, -20)[(row + side) % 2]))
    craftsman(m, 2, stand(Vector((-.02, -.12, .22)), Vector((.12, -.03, .4)), .16, -.2, (0, .01, .183), nod=.3), .06, -.3, .7, apron='leather'); m.rod((.17, -.44, .3), (.02, -.38, .33), .012, None, 'iron', 6); m.ball(.2, -.46, .305, .02, 'warGlowF', .7, 6)
    craftsman(m, 0, stand(Vector((-.06, .0, .43)), Vector((.05, .0, .44)), -.05, 0, (0, .01, .186), nod=.15), .44, -.66, -2.4, apron='leather'); m.rod((.42, -.61, .7), (.52, -.79, .82), .013, None, 'woodL', 6); m.rod((.48, -.82, .8), (.56, -.76, .84), .034, None, 'iron', 8)
    craftsman(m, 1, stand(Vector((-.04, -.13, .26)), Vector((.05, -.13, .24)), .12, 0, (0, .02, .183), nod=.25), -.3, -.46, 0)
def shieldshop(m, f, v):
    if f > 10: return site(m, 2, (-.4, .1, .88, .88), .84, .42, 'cream', f, seed=3)
    yard(m, 2, 'warTrod', ('shavings', ((-.55, -.4, .22, 40), (.5, -.6, .2, 26))), (.53, .08), 3); house(m, -.4, .1, .88, .88, .84, .42, family_of('shieldshop'), 'cream'); R = (-.4, .1, .88, .88); m.box(.4, .08, 0, .66, .105, .52, 'warBeamD'); m.box(.36, .07, .52, .7, .105, .56, 'warBeamE'); m.window(R, 'f', .32, .42, .2, .2, 'wood'); m.window(R, 'r', .4, .44, .16, .2)
    porch(m, -.92, -.5, .2, .1, .68, .82, family_of('shieldshop'), 3); m.box(-.92, .1, 0, -.4, .14, .74, 'warBeamE')
    # the form on which thin boards dry in their bend, held with ropes and wedges
    for i in range(7): a, b = -.28 + i * .08, -.2 + i * .08; h = lambda x: .3 - .9 * x * x; m.add([(-.62 + a, -.3, h(a)), (-.62 + b, -.3, h(b)), (-.62 + b, .0, h(b)), (-.62 + a, .0, h(a))], [(0, 1, 2, 3)], ('warLinen', 'warBeamL')[i % 2])
    m.box(-.88, -.28, 0, -.36, -.02, .2, 'warBeamD'); [m.rod((-.62 + x, -.31, .3 - .9 * x * x + .008), (-.62 + x, .01, .3 - .9 * x * x + .008), .01, None, 'rope', 5) for x in (-.16, .0, .16)]
    for i, (x, y) in enumerate(((.0, .03), (.25, .02))): leaning(m, x + .02, y, .25, DYES[(i + v) % 4])
    leaning(m, .8, -.02, .25, 'warBeamL'); [m.rod((.72 + .04 * i, -.045 - .01 * i, .06), (.72 + .04 * i, .01, .43), .004, None, 'warBeamD', 4) for i in range(5)] # one that shows its strips of wood
    leaning(m, .62, -.74, .04, 'warCutw', 'long', 1.2, face=(-.1, -.1, 1), sign=False); m.add([(.5, -.92, .062), (.74, -.92, .062), (.74, -.74, .066), (.5, -.72, .066)], [(0, 1, 2, 3)], 'warMadder'); [m.rod((.62 + s * .13, -.74, .0), (.62 + s * .13, -.74, .1), .018, None, 'warBeamD', 5) for s in (-1, 1)] # half of it is red already; m.box(.42, -.9, 0, .82, -.58, .008, 'warTrodD')
    for i in range(7): x = -.86 + i * .035; m.rod((x, .06, .02), (x + .015, .1, .66), .009, None, 'warAsh', 5) # shafts
    for i in range(3): # bows hang from the beam
        x = -.34 + i * .16; pts = [Vector((x, -.44, .62)), Vector((x + .03, -.44, .6)), Vector((x - .02, -.44, .5)), Vector((x + .0, -.44, .43)), Vector((x - .02, -.44, .36)), Vector((x + .03, -.44, .26)), Vector((x, -.44, .2))]; [m.rod(a, b, .012, None, 'warBeamD', 5) for a, b in zip(pts, pts[1:])]
    m.box(.14, -.5, .2, .5, -.32, .225, 'warPlankW'); [m.rod((x, y, 0), (x, y, .2), .016, None, 'warBeamD', 6) for x in (.17, .47) for y in (-.48, -.34)]; [m.turn(x, -.42, .225, [(.022, 0), (.03, .03), (.026, .035)], 'clay', 8) or m.cyl(x, -.42, .25, .256, .024, None, c, 8) for x, c in ((.2, 'warMadder'), (.27, 'warWoad'), (.34, 'warWeld'))]
def shieldshop_work(m, f, v):
    shieldshop(m, 1, 0); m.cover('shade')
    craftsman(m, 0, stand(Vector((-.05, -.14, .2)), Vector((.06, -.13, .24)), .36, 0, (0, .02, .175), nod=.34), .6, -.52, 0); m.rod((.55, -.7, .22), (.56, -.72, .1), .008, None, 'warAsh', 5)
    craftsman(m, 1, stand(Vector((-.08, -.12, .22)), Vector((.08, -.12, .22)), .3, 0, (0, .02, .178), nod=.3), -.62, -.46, math.pi, apron='warRawB')
    craftsman(m, 2, stand(Vector((-.05, -.12, .3)), Vector((.05, -.12, .2)), .06, 0, (0, .01, .186), nod=.12), -.14, -.72, .5); m.rod((-.24, -.84, .12), (-.2, -.86, .66), .013, None, 'warBeamD', 6)

RACKS = ((0, -1.26), (1, .36)) # one on each side of the door
def armoury(m, f, v): # its racks are empty. What lies in them is armoury_stock
    if f > 10: return site(m, 3, (-1.3, .2, 1.3, 1.3), 1.02, .52, 'lime', f, seed=4)
    yard(m, 3, 'warTrod', ('straw', ((-.7, -.4, .3, 12), (.7, -.9, .3, 10))), (0, .17), 4); R = (-1.3, .2, 1.3, 1.3); house(m, *R, 1.02, .52, family_of('armoury'), 'lime')
    m.box(-.24, .17, 0, .24, .205, .66, 'warBeamD'); m.box(-.3, .15, .66, .3, .205, .72, 'warAshC'); [m.box(x - .012, .165, .02, x + .012, .175, .64, 'iron') for x in (-.12, .12)]
    for u in (.35, 2.25): m.window(R, 'f', u, .6, .2, .2)
    porch(m, -1.38, -.4, 1.38, .2, .73, .86, family_of('armoury'), 5)
    for s, x0 in RACKS:
        x1 = x0 + .9
        for z in (.1, .5): m.box(x0, .08, z, x1, .12, z + .035, 'warBeamE')
        for x in (x0, x1 - .03): m.box(x, .03, 0, x + .035, .14, .74, 'warBeamD')
    m.box(-1.1, -.78, .26, -.3, -.56, .29, 'warPlankW'); [m.rod((x, y, 0), (x, y, .26), .02, None, 'warBeamD', 6) for x in (-1.05, -.35) for y in (-.75, -.59)]
    for i in range(3): # shirts of mail hang on poles like men without heads
        x, y = .45 + i * .3, -.72 + .08 * (i % 2); m.rod((x, y, 0), (x, y, .5), .016, None, 'warBeamE', 6); m.rod((x - .12, y, .43), (x + .12, y, .43), .014, None, 'warBeamE', 6); [m.rod((x - a, y - b, .012), (x + a, y + b, .012), .014, None, 'warBeamD', 5) for a, b in ((.08, .0), (0, .08))]
    m.box(-.62, .172, .4, -.4, .195, .66, 'warCreamS'); [m.box(-.6 + .03 * k, .168, .44 + .06 * j, -.592 + .03 * k, .173, .48 + .06 * j, 'brim') for j in range(3) for k in range((6, 4, 5)[j])] # the tally on the wall
    c = Vector((-.62, -.67, .31)); m.ball(*c, .05, 'warCatT', .75, 9); m.ball(c.x - .055, c.y - .012, c.z + .018, .028, 'warCatT', 1, 8); [m.rod((c.x - .06, c.y - .012 + e, c.z + .036), (c.x - .062, c.y - .012 + e * 1.4, c.z + .058), .01, .002, 'warCatT', 4) for e in (-.014, .014)]; m.rod((c.x + .045, c.y, c.z - .01), (c.x + .06, c.y - .06, c.z - .012), .012, .008, 'brim', 5) # who keeps the mice from the leather
def stocked(m, full):
    for s, x0 in RACKS:
        n = (0, 2, 4)[full]
        for i in range(n): leaning(m, x0 + .13 + i * .21, .0, .27, DYES[(i + s * 2) % 4], face=(0, -1, .16))
        for i in range((0, 4, 9)[full]): x = x0 + .06 + i * .098; m.rod((x, .06, .03), (x + .01, .11, .74 if not s else .67), .0095, None, 'warAsh', 5); m.rod((x + .01, .11, .74 if not s else .67), (x + .012, .113, .81 if not s else .74), .017, .003, 'warEdge', 5)
    for i in range((0, 3, 5)[full]): m.dome(-1.0 + i * .15, -.67, .29, .06, 'warHelm' if i % 4 < 3 else 'warTin', 1.15, 10); m.ball(-1.0 + i * .15, -.67, .37, .014, 'warHelmD', 1, 6)
    for i in range((0, 1, 3)[full]): x, y = .45 + i * .3, -.72 + .08 * (i % 2); loft(m, [(Vector((x, y, .14)), .1, .07, .04), (Vector((x, y, .2)), .092, .066, .02), (Vector((x, y, .36)), .1, .058, 0), (Vector((x, y, .44)), .11, .05, 0), (Vector((x, y, .47)), .05, .04, 0)], 'warMail', Vector((1, 0, 0)), Vector((0, 1, 0)), 12, dye=lambda row, side: finish.shade('warMail', -40 if not row else (6, -6)[row % 2]))
def armoury_stock(m, f, v): armoury(m, 1, 0); m.cover('shade'); stocked(m, f) # f: 1 half, 2 full
def armoury_work(m, f, v): # the day on which the men stand in a row and take their arms. He hands them out by name
    armoury(m, 1, 0); stocked(m, 2); m.cover('shade')
    craftsman(m, 0, stand(Vector((-.05, -.12, .27)), Vector((.05, -.1, .25)), .05, 0, (0, .004, .19), nod=.22), .06, -.2, 0, tunic='warMoss'); m.box(-.01, -.42, .33, .1, -.36, .345, 'warBeamL')
    person(m, lambda q: men.levy(q, 'stand', 0), .1, -.78, math.pi); person(m, lambda q: men.spearman(q, 'stand', .25), -.3, -1.05, math.pi * .9)
    for x, y, n in ((.42, -1.08, 0), (.72, -1.2, 1), (1.04, -1.1, 2)): craftsman(m, n, stand(Vector((-.09, -.03, .2)), Vector((.09, -.03, .2)), 0, (.2, -.2, .1)[n], (0, .004, .19), ((-.036, .006, 0), (.036, -.01, 0))), x, y, math.pi)
def drillfield(m, f, v):
    if f > 10:
        yard(m, 4, 'warTrod', None, None, 5); [m.rod((x, y, 0), (x, y, .22), .02, None, 'warBeamE', 6) for x in (-1.9, -.95, 0, .95, 1.9) for y in (-1.9, 1.9)]; [m.fence(a, b, .2, 'warBeamL', 2, .42) for a, b in (((-1.9, 1.9), (1.9, 1.9)), ((-1.9, -1.9), (-1.9, 1.9)))][:0]; m.fence((-1.9, 1.9), (1.9 if f == 12 else 0, 1.9), .2, 'warBeamL', 2, .42); f == 12 and m.fence((-1.9, -1.9), (-1.9, 1.9), .2, 'warBeamL', 2, .42)
        for x, y in [(x, y) for y in (.95, .1) for x in (-1.4, -.7, 0)][:6 if f == 12 else 2]: m.cyl(x, y, 0, .66, .045, .042, 'warBeamE', 9); m.ball(x + .08, y - .06, .01, .06, 'warSoilW', .5, 7)
        tools_of_building(m, ((.6, -.9), (-1.2, -1.0)), False); return
    yard(m, 4, 'warTrod', None, (0, -1.2), 5)
    for x in (-1.4, -.7, 0): # bare earth where men have turned about a post for years
        for y in (.95, .1): m.prism([(x + .3 * math.cos(a) * (1 + .1 * math.sin(3 * a)), y - .1 + .27 * math.sin(a)) for a in (i * math.tau / 14 for i in range(14))], .0121, .0134, 'warPathL')
    for a, b in (((-1.9, 1.9), (1.9, 1.9)), ((-1.9, -1.9), (-1.9, 1.9)), ((1.9, -1.9), (1.9, 1.9)), ((-1.9, -1.9), (-.4, -1.9)), ((.4, -1.9), (1.9, -1.9))): m.fence(a, b, .2, 'warBeamL', 2, .42)
    posts = [(x, y) for y in (.95, .1) for x in (-1.4, -.7, 0)]
    for i, (x, y) in enumerate(posts): # a post as tall as a man, wrapped with straw, and an old shield on some
        m.cyl(x, y, 0, .66, .045, .042, 'warBeamE', 9); m.cyl(x, y, .2, .52, .066, .062, 'straw', 10); [m.cyl(x, y, z, z + .02, .069, None, 'rope', 10) for z in (.24, .36, .48)]; [m.rod((x + .025 * math.cos(a + i), y + .025 * math.sin(a + i), .64), (x + .035 * math.cos(a + i), y + .035 * math.sin(a + i), .7 + .02 * (i % 3)), .011, .003, 'warCutw', 4) for a in (0, 1.6, 3.1, 4.7)]
        if i % 3 == 1: leaning(m, x, y - .1, .34, 'warRawB', 'plain', 1.05)
    m.box(-1.7, -1.05, 0, -.3, -.95, .2, 'warAshB'); m.box(-1.72, -1.07, .2, -.28, -.93, .235, 'warAshC'); m.box(-1.6, -1.5, .01, -.4, -1.3, .016, 'warDitch') # a low wall and a ditch to jump
    porch(m, .85, 1.15, 1.8, 1.8, .7, .92, family_of('drillfield'), 3, True); m.box(.87, 1.76, 0, 1.78, 1.8, .9, 'warBeamE')
    for i in range(8): m.rod((.95 + i * .09, 1.62, .03), (.96 + i * .09, 1.72, .5), .012, None, 'warBeamL', 5) # swords and javelins of wood
    [m.rod((1.35 + s_ * .17, .1, 0), (1.35 + s_ * .17, .1, .52), .02, None, 'warBeamE', 6) for s_ in (-1, 1)]; [m.rod((1.35 - .24, .1, .16 + .115 * k), (1.35 + .24, .1, .16 + .115 * k), .062, None, ('straw', 'warHay', 'straw')[k], 9) for k in range(3)]; [m.rod((1.35 + x, .1, .1), (1.35 + x, .1, .46), .0665, None, 'rope', 8) if 0 else m.rod((1.35 + x, .035, .12), (1.35 + x, .035, .44), .008, None, 'rope', 5) for x in (-.12, .12)] # bundles of straw between two posts
    [m.rod((1.35 + x, -.06, z), (1.35 + x * .9, .06, z + .02), .008, None, 'warLinen', 4) for x, z in ((-.06, .3), (.05, .24), (.1, .36))]; m.jar(1.72, -.9, .012, 1.7, 'clay'); m.turn(1.6, -.98, .012, [(.02, 0), (.04, .02), (.036, .025)], 'samian', 8)
    for y, c in ((-.9, 'warRawG'), (-.55, 'warRawB'), (-.3, 'warRaw')): m.box(-1.925, y, .06, -1.915, y + .2, .2, c); m.box(-1.93, y, .195, -1.87, y + .2, .207, c) # tunics over the fence
def drillfield_work(m, f, v): # a band drills
    drillfield(m, 1, 0); m.cover('shade'); posts = [(x, y) for y in (.95, .1) for x in (-1.4, -.7, 0)]
    for i, (x, y) in enumerate(posts):
        act, p = (('strike', .5), ('strike', .17), ('ready', 0), ('strike', .34), ('ready', .5), ('strike', .5))[i]
        who = men.soldier if i % 2 else men.levy; fig = lambda q, w=who, a=act, t=p: _armed(q, w, a, t, i)
        person(m, fig, x + .02, y - .42, math.pi)
    for x, y, act, p in ((-1.2, -.7, 'walk', .25), (-.75, -1.2, 'walk', .5)): person(m, lambda q, a=act, t=p: _armed(q, men.levy, a, t, 1), x, y, 0, .2 if y < -.9 else 0)
    person(m, lambda q: men.archer(q, 'throw', .5), 1.3, -1.15, math.pi); person(m, lambda q: men.officer(q, 'ready', .5), .75, -.35, 1.3)
def _armed(q, who, act, p, i):
    P, B, (c, n) = who(q, act, p); men.shield(q, c, n, 'plain' if who is men.levy else 'long'); q.p['warHideB2'] = q.p.pop('warField') # wicker, for drill

def rails(m, a, b):
    """Split rails, thick and crooked, in posts that lean a little."""
    n = max(1, round(math.dist(a, b) / .45)); P = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    for i in range(n + 1): x, y = P(i / n); m.rod((x, y, 0), (x + .012 * (-1) ** i, y + .01, .45 + .03 * (i % 3)), .027, .022, ('warBeamE', 'warStake', 'warBeamD')[i % 3], 6)
    for i in range(n):
        for z in (.17, .34): m.rod((*P(i / n - .02), z + .02 * ((i + (z > .2)) % 2)), (*P((i + 1) / n + .02), z + .02 * ((i + 1) % 2)), .021, .017, ('warBeamL', 'warStake', 'warStakeL')[(i + (z > .2)) % 3], 5)
def horseyard(m, f, v):
    if f > 10: return site(m, 3, (-1.36, .62, 1.36, 1.36), .86, .4, 'mud', f, seed=6)
    yard(m, 3, 'warTrod', ('dung', ((-.2, -.5, .5, 9), (.7, -.8, .4, 6))), (0, .2), 6); house(m, -1.36, .62, 1.36, 1.36, .86, .4, family_of('horseyard'), 'mud'); R = (-1.36, .62, 1.36, 1.36)
    for x in (-.98, -.33, .33, .98): # four boxes with a half door
        m.box(x - .2, .6, .0, x + .2, .625, .72, 'hole'); m.box(x - .24, .59, .72, x + .24, .63, .77, 'warBeamE'); m.box(x - .2, .585, .02, x + .2, .61, .36, 'warPlankW'); [m.box(x - .2, .575, z, x + .2, .59, z + .03, 'warBeamD') for z in (.07, .28)]; [m.box(x + s * .22 - .02, .59, 0, x + s * .22 + .02, .63, .72, 'warBeamE') for s in (-1, 1)]
    for a, b in (((-1.42, -1.42), (-1.42, .6)), ((1.42, -1.42), (1.42, .6)), ((-1.42, -1.42), (-.35, -1.42)), ((.35, -1.42), (1.42, -1.42))): rails(m, a, b)
    for z in (.17, .34): m.rod((.35, -1.42, z), (.98, -1.62, z - .02), .02, .017, 'warBeamL', 5) # the gate stands open
    for i, x in enumerate((-.66, 0, .66)): m.rod((x, .58, .62), (x, .53, .62), .016, None, 'warBeamD', 5); m.rod((x - .05, .54, .6), (x - .03, .53, .42), .013, None, 'warRim', 5); m.rod((x - .03, .53, .42), (x + .05, .53, .44), .013, None, 'warRim', 5); m.rod((x + .05, .53, .44), (x + .03, .54, .6), .013, None, 'warStrapH', 5) # harness on pegs
    m.box(-1.24, -.34, .08, -1.02, .34, .2, 'warAshB'); m.box(-1.2, -.3, .19, -1.06, .3, .203, 'warWaterD'); [m.box(-1.2, y, 0, -1.06, y + .08, .08, 'warAshD') for y in (-.26, .18)]
    r = random.Random(2)
    for a, b, s in ((1.1, .3, .2), (.98, .16, .15)): m.dome(a, b, .01, s, 'warHay', .8, 14)
    for _ in range(26): a, t = r.uniform(0, 6.3), r.uniform(.1, .32); m.rod((1.06 + t * math.cos(a), .24 + t * math.sin(a), .02), (1.06 + (t + .06) * math.cos(a), .24 + (t + .06) * math.sin(a), .03), .006, None, 'warHay', 4)
    k = horses.HAND * SEEN
def horseyard_work(m, f, v): # four horses, a foal, the breeder and his boy
    horseyard(m, 1, 0); m.cover('shade')
    def at(coat, act, p, x, y, rot, size=1, **more):
        q = type(m)(1); horses.horse(q, p, act, coat, 0, horses.MIDDLE, **more); c, s = math.cos(rot), math.sin(rot)
        for mt, (vs, fs) in q.p.items(): m.add([(x + SEEN * size * (a * c - b * s), y + SEEN * size * (a * s + b * c), SEEN * size * h) for a, b, h in vs], fs, mt)
    at('bay', 'stand', .25, -.33, .86, 0); at('chest', 'stand', .5, .98, .88, 0) # they look over the half door
    at('grey', 'graze', 0, .55, -.35, 1.9); at('bay', 'stand', 0, -.62, -.12, -1.45); at('foal', 'stand', .5, .2, -.9, -1.2, .62)
    craftsman(m, 0, stand(Vector((-.06, -.13, .33)), Vector((.05, -.12, .22)), .14, 0, (0, .01, .186), nod=.1), -.42, -.5, math.pi, tunic='warMoss', hem='warWeld', hair='hairG', beard=True)
    craftsman(m, 1, stand(Vector((-.05, -.1, .3)), Vector((.05, -.12, .2)), .2, 0, (0, .02, .183), nod=.2), .82, .0, 2.4); m.rod((.98, .1, .1), (.72, -.1, .62), .012, None, 'woodL', 6)

SIGNAL = 1.72 # so high is its floor
def signaltower(m, f, v): # nobody is on it: who watches is in signaltower_work. f 2: it has burned down to its lower half
    if f == 2: return stump(m)
    H = SIGNAL; A, B = .3, .2
    m.box(-A - .1, -A - .1, 0, A + .1, A + .1, .1, 'warAshB')
    legs = [((sx * A, sy * A, .1), (sx * B, sy * B, H)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [beam(m, a, b, .045, .045, 'warBeamE', (1, 0, 0)) for a, b in legs]
    lerp = lambda i, t: Vector(legs[i][0]).lerp(Vector(legs[i][1]), t)
    if f == 11: m.rod(lerp(0, .34), lerp(1, .34), .02, None, 'warBeamE', 6); tools_of_building(m, (), False); return
    for k, (t0, t1) in enumerate(((.02, .5), (.5, .97))): # one brace on each side, and boards round the foot
        for i in range(4): j = (i + 1) % 4; a_, b_ = (i, j) if (i + k) % 2 else (j, i); m.rod(lerp(a_, t0), lerp(b_, t1), .02, None, 'warBeamE', 6); m.rod(lerp(i, t1), lerp(j, t1), .022, None, 'warBeamD', 6)
    for i in range(4):
        j = (i + 1) % 4
        for k in range(5): m.add([lerp(i, .0 + .045 * k), lerp(j, .0 + .045 * k), lerp(j, .04 + .045 * k), lerp(i, .04 + .045 * k)], [(0, 1, 2, 3)], ('warPlankW', 'warStake', 'warBeamL')[(i + k) % 3])
    if f == 12: [m.rod((x, -.34, H + .02), (x, .34, H + .02), .02, None, 'warBeamE', 5) for x in (-.28, -.09, .1, .29)]; return
    m.box(-.34, -.34, H, .34, .34, H + .04, 'warPlankW'); [m.box(-.34, y, H + .041, .34, y + .008, H + .043, 'warBeamD') for y in (-.2, -.07, .06, .19)]
    for a, b in (((-.32, -.32), (.32, -.32)), ((.32, -.32), (.32, .32)), ((.32, .32), (-.32, .32)), ((-.32, .32), (-.32, -.32))):
        for h in (.13, .24): m.rod((*a, H + h), (*b, H + h), .012, None, 'warBeamL', 5)
        m.rod((*a, H), (*a, H + .26), .018, None, 'warBeamE', 6)
    m.ladder((0, -.52, 0), (0, -.35, H + .16), .07, 13)
    m.rod((.2, .2, H + .04), (.2, .2, H + .4), .018, None, 'iron', 6); [m.rod((.2 + .03 * math.cos(a), .2 + .03 * math.sin(a), H + .4), (.2 + .1 * math.cos(a), .2 + .1 * math.sin(a), H + .54), .011, None, 'warCapI', 4) for a in (k * math.tau / 8 for k in range(8))]; [m.rod((.2, .2, H + z), (.2, .2, H + z + .014), r_, None, 'warCapI', 10) for z, r_ in ((.4, .04), (.46, .073))]; m.dome(.2, .2, H + .46, .08, 'warCoal', .5, 9)
    [m.rod((-.3 + .045 * (i % 3), .1, H + .06 + .04 * (i // 3)), (-.3 + .045 * (i % 3), .32, H + .06 + .04 * (i // 3)), .021, None, ('bark', 'warCutw')[i % 2], 6) for i in range(6)] # wood for the night
    m.rod((.3, -.2, H + .1), (.44, -.2, H + .14), .014, None, 'warBeamE', 5); m.rod((.43, -.2, H + .13), (.43, -.2, .5), .006, None, 'rope', 4); m.turn(.43, -.2, .4, [(.03, 0), (.042, .08), (.038, .08)], 'warBeamD', 8) # a bucket goes up on a rope
def stump(m):
    A, B, H = .3, .2, SIGNAL; m.box(-A - .1, -A - .1, 0, A + .1, A + .1, .1, 'warAshB'); at = lambda sx, sy, t: Vector((sx * (A + (B - A) * t), sy * (A + (B - A) * t), .1 + (H - .1) * t))
    legs = (((-1, -1), .52), ((1, -1), .34), ((1, 1), .62), ((-1, 1), .22)); [beam(m, at(*k, 0), at(*k, t), .045, .04, 'char', (1, 0, 0)) for k, t in legs]
    for (a, ta), (b, tb) in zip(legs, legs[1:] + legs[:1]): t = min(ta, tb) * .8; m.rod(at(*a, t), at(*b, t * .7), .02, .014, 'charL', 6); m.add([at(*a, .0), at(*b, .0), at(*b, .06), at(*a, .11)], [(0, 1, 2, 3)], 'char')
    m.rod((-.1, .2, .12), (.12, -.52, .06), .03, .02, 'char', 6); m.rod((.44, -.2, .02), (.1, .1, .3), .024, .016, 'charL', 6); m.rod((-.46, -.1, .02), (-.2, -.48, .03), .02, .014, 'char', 6)
    r = random.Random(6); [m.ball(r.gauss(0, .16), r.gauss(0, .16), .1, r.uniform(.03, .07), ('ashA', 'ashL', 'ashD', 'char')[k % 4], .35, 7) for k in range(26)]; m.rod((.12, .1, .13), (.3, .22, .16), .016, None, 'iron', 6); m.dome(.33, .24, .1, .08, 'warCapI', .5, 9)
def signaltower_work(m, f, v): # f: 1 smoke by day (the game lets it rise), 2 fire by night, 3 one man watches and all is quiet
    H = SIGNAL; signaltower(m, 1, 0); m.cover('shade'); put(m, lambda q: men.scout(q, 'stand', .5), -.12, -.1, H + .04, .5)
    if f == 3: return
    if f == 2: m.dome(.2, .2, H + .46, .084, 'warGlowF', .5, 9); m.ball(.2, .2, H + .6, .06, 'warGlowF', 1.7, 8); m.ball(.18, .21, H + .7, .032, 'warGlowF', 1.8, 7)
    put(m, lambda q: body(q, stand(Vector((-.04, -.12, .33)), Vector((.05, -.12, .36)), .05, 0, (0, .01, .187), nod=-.1), shape=CREW[0], belt='warRim', **LOOK[0]), .12, -.08, H + .04, math.pi * .9)

def engineyard(m, f, v): # f: 1 the yard. What is built in it is a layer: yardwork. Sinew is twisted to rope at the front
    if f > 10: return site(m, 3, (-1.38, .55, 1.38, 1.38), 1.0, .3, 'warPlankW', f, seed=7)
    yard(m, 3, 'warTrod', ('shavings', ((-.1, -.2, .35, 60), (.85, .1, .2, 26))), None, 7); porch(m, -1.4, .5, 1.4, 1.42, 1.0, 1.15, family_of('engineyard'), 4, True); m.box(-1.38, 1.34, 0, 1.38, 1.38, 1.08, 'warPlankW'); [m.box(x - .03, 1.32, 0, x + .03, 1.35, 1.1, 'warBeamD') for x in (-1.3, -.44, .44, 1.3)]
    m.logs(.55, 1.0, 1.25, 4, 3, .055, 'bark')
    for i in range(5): beam(m, (-1.25, .86 + i * .07, .05), (-.55, .86 + i * .07, .05), .06, .07, ('warBeamE', 'warBeamL')[i % 2])
    # a wheel on the ground: two spokes are still missing
    c = Vector((-.86, -.98, .035)); [m.rod(c + Vector((.24 * math.cos(a), .24 * math.sin(a), 0)), c + Vector((.24 * math.cos(b), .24 * math.sin(b), 0)), .032, None, ('warBeamE', 'warBeamL')[k % 2], 6) for k, (a, b) in enumerate(((q * math.tau / 12, (q + 1) * math.tau / 12) for q in range(12)))]; m.cyl(c.x, c.y, .0, .1, .055, .05, 'warBeamD', 10)
    for k in range(8): a = k * math.tau / 8; k in (2, 3) or m.rod(c, c + Vector((.23 * math.cos(a), .23 * math.sin(a), 0)), .017, None, 'warBeamL', 5)
    [m.rod((-.5 + .05 * k, -1.24, .02), (-.46 + .05 * k, -1.04, .02), .014, None, 'warCutw', 5) for k in range(2)]
    # a beam on two blocks, with the saw still in it
    beam(m, (.45, .18, .16), (1.25, .3, .16), .08, .09, 'warBeamL'); [m.box(x - .04, y - .09, 0, x + .04, y + .09, .115, 'warBeamD') for x, y in ((.6, .2), (1.1, .28))]; m.add([(.86, .06, .13), (.9, .06, .26), (.88, .46, .24), (.86, .46, .16)], [(0, 1, 2, 3)], 'warEdge'); m.rod((.88, .06, .1), (.89, .05, .3), .014, None, 'warBeamD', 5)
    d = Vector((-1.12, .3, .02)); m.ball(d.x, d.y, .055, .085, 'warDogS', .62, 10); m.ball(d.x + .09, d.y - .05, .045, .042, 'warDogS', .8, 8); m.rod((d.x + .11, d.y - .06, .04), (d.x + .16, d.y - .07, .03), .022, .014, 'warDogS', 6); m.rod((d.x - .07, d.y - .02, .03), (d.x - .04, d.y - .11, .025), .016, .009, 'warDogS', 5); m.ball(d.x + .075, d.y - .015, .06, .017, 'brim', 1, 5) # he sleeps through all of it
    # the walk of the rope maker: strands from a post to a crank
    for x in (.35, 1.3): m.box(x - .035, -1.18, 0, x + .035, -1.06, .42, 'warBeamE'); m.box(x - .1, -1.16, 0, x + .1, -1.08, .05, 'warBeamD')
    for h in (-.05, 0, .05): m.rod((.38, -1.12 + h * .6, .34 + h), (.85, -1.12, .34), .011, None, 'warSinew', 5)
    m.rod((.85, -1.12, .34), (1.27, -1.12, .34), .022, None, 'warSinew', 7); m.rod((1.3, -1.12, .34), (1.42, -1.12, .34), .012, None, 'iron', 6); m.rod((1.42, -1.12, .34), (1.42, -1.12, .24), .012, None, 'iron', 6)
    for x in (.62, .74): m.turn(x, -.78, 0, [(.06, 0), (.08, .02), (.075, .05), (.03, .05)], 'warSinew', 12)
def yardwork(m, f, v):
    """An engine that grows on the trestles, as a layer on the yard. f 1: beams that fit into each other. f 2: the frame stands. f 3: arms, ropes and iron are on. v 0 ballista, 1 stone thrower, 2 ram."""
    engineyard(m, 1, 0); m.cover('shade'); q = type(m)(1); k = SEEN; lift = .2 if f < 3 and v != 1 else 0 # the stone thrower is too heavy for trestles: it grows where it stands
    if v == 1:
        stone_sills(q, 'warBeamL' if f < 3 else 'warBeamE')
        if f == 1: beam(q, (0, -.5, .13), (0, .66, .13), .12, .065, 'warCutw'); [beam(q, (x, -.1, .125), (x, .14, .125), .17, .06, 'warBeamL', (1, 0, 0)) for x in (-.34, .34)]
        else: stone_legs(q, paint='warCutw' if f == 2 else 'warBeamD'); stone_slide(q, None if f == 2 else 0, paint='warBeamL' if f == 2 else 'warBeamE'); stone_frame(q, fresh=f == 2)
        if f == 3: stone_arms(q, 0); stone_winch(q, .4, 0, 0)
    elif v == 0:
        beam(q, (0, -.3, .13), (0, .3, .13), .036, .04, 'warBeamL')
        if f == 1: [beam(q, (x, -.12, .05), (x, .1, .05), .03, .03, 'warCutw') for x in (-.16, .16)]
        if f == 2:
            for h in (.05, .27): beam(q, (-.2, -.17, h), (.2, -.17, h), .07, .024, 'warBeamE')
            for x in (-.19, -.052, .052, .19): beam(q, (x, -.17, .05), (x, -.17, .27), .016, .05, 'warCutw', (1, 0, 0))
        if f == 3: q = type(m)(1); catapult(q, .33, 0, False, .1); [beam(q, Vector((0, -.02, .28)), Vector((math.sin(a) * .2, -.02 - math.cos(a) * .2, .012)), .026, .026, 'warBeamD') for a in (-.5, 2.1, 4.2)]
    else:
        if f < 3:
            for s_ in (-1, 1): beam(q, (s_ * .2, -.46, .1), (s_ * .2, .46, .1), .04, .05, 'warBeamL'); f == 2 and beam(q, (s_ * .2, -.46, .49), (s_ * .2, .46, .49), .034, .04, 'warBeamE')
            for y in (-.43, 0, .43): beam(q, (-.2, y, .1), (.2, y, .1), .036, .036, 'warBeamE'); f == 2 and [beam(q, (s_ * .2, y, .1), (s_ * .2, y, .49), .036, .036, 'warCutw', (1, 0, 0)) or beam(q, (s_ * .2, y, .49), (0, y, .69), .03, .034, 'warBeamL') for s_ in (-1, 1)]
            f == 2 and beam(q, (0, -.48, .69), (0, .48, .69), .04, .04, 'warBeamE')
        else: shed(q, 0, .05, True); [q.add([(s_ * .27, -.52 + .173 * i, .45), (s_ * .27, -.52 + .173 * (i + 1), .45), (0, -.52 + .173 * (i + 1), .67), (0, -.52 + .173 * i, .67)], [(0, 1, 2, 3)], ('warPlankW', 'warBeamL')[i % 2]) for s_ in (-1, 1) for i in range(6 if s_ < 0 else 3)]
    a = 1.25; c, s = math.cos(a), math.sin(a)
    for mt, (vs, fs) in q.p.items(): m.add([(-.1 + k * (x * c - y * s), -.2 + k * (x * s + y * c), k * z + lift) for x, y, z in vs], fs, mt)
    if f < 3 and v != 1: [m.box(x - .03, -.48, 0, x + .03, .08, .2, 'warBeamD') or m.box(x - .05, -.5, .2, x + .05, .1, .235, 'warBeamE') for x in (-.48, .28)]
def surgeon(m, f, v):
    if f > 10: return site(m, 2, (-.86, .06, .86, .88), .84, .42, 'lime', f, seed=8)
    yard(m, 2, 'warTrod', None, (-.05, .03), 8); R = (-.86, .06, .86, .88); house(m, *R, .84, .42, family_of('surgeon'), 'lime'); m.box(-.2, .035, 0, .1, .065, .54, 'warBeamE'); m.box(-.24, .025, .54, .14, .065, .585, 'warAshC'); m.window(R, 'f', .34, .42, .2, .2, 'warMoss'); m.window(R, 'f', 1.36, .42, .2, .2, 'warMoss'); m.window(R, 'r', .4, .42, .2, .2)
    porch(m, -.32, -.42, .92, .05, .7, .85, family_of('surgeon'), 3)
    m.box(.3, -.2, .15, .84, -.04, .18, 'warPlankW'); [m.rod((x, y, 0), (x, y, .15), .018, None, 'warBeamD', 6) for x in (.34, .8) for y in (-.18, -.06)] # the bench
    m.box(-.24, -.32, .24, .04, -.12, .265, 'warPlankW'); [m.rod((x, y, 0), (x, y, .24), .016, None, 'warBeamD', 6) for x in (-.21, .01) for y in (-.3, -.14)]; [m.rod((-.2 + .05 * i, -.28, .272), (-.19 + .05 * i, -.17, .272), .006, None, 'warEdge', 5) for i in range(3)]; m.turn(-.03, -.2, .265, [(.03, 0), (.05, .03), (.045, .035)], 'warHelm', 10)
    for x in (-.9, -.42): m.rod((x, -.62, 0), (x, -.62, .52), .017, None, 'warBeamE', 6) # bandages on a line
    m.rod((-.9, -.62, .5), (-.42, -.62, .5), .006, None, 'rope', 4)
    r = random.Random(6) # a bed of herbs behind low hurdles
    m.box(.2, -.9, .012, .88, -.58, .05, 'warSoilW'); [m.bush(.27 + .11 * i, -.82 + .15 * j, .05, (('leafC', 'oliveL', 'leafA'), ('oliveA', 'oliveB', 'oliveL'))[(i + j) % 2]) for i in range(6) for j in range(2)]; [m.ball(.3 + .1 * i, -.72 + r.uniform(-.1, .1), .1, .013, ('flowerW', 'warWeld')[i % 2], 1, 5) for i in range(6)]
    [m.rod((-.7 + .09 * math.cos(a), -.2 + .09 * math.sin(a), 0), (-.7 + .06 * math.cos(a), -.2 + .06 * math.sin(a), .12), .012, None, 'warCapI', 5) for a in (.5, 2.6, 4.7)]; m.turn(-.7, -.2, .1, [(.05, 0), (.085, .03), (.08, .04)], 'warCapI', 10); m.cyl(-.7, -.2, .13, .135, .07, None, 'warEmberD', 9); m.turn(-.7, -.2, .15, [(.05, 0), (.08, .04), (.07, .1), (.055, .11)], 'warHelmD', 10) # a brazier with a pot of water
    m.rod((.9, -.12, 0), (.86, -.02, .46), .013, None, 'warBeamL', 6); m.rod((.82, -.02, .46), (.9, -.02, .47), .015, None, 'warBeamL', 6) # a crutch that somebody gave back
    for i in range(3): m.jar(-.58 + .1 * i, .0, .014, 1.1, ('clay', 'samian', 'clay')[i])
def surgeon_work(m, f, v): # an arm is bound, and linen dries
    surgeon(m, 1, 0); m.cover('shade')
    [m.add([(-.86 + .1 * i, -.625, .5), (-.8 + .1 * i, -.625, .5), (-.8 + .1 * i, -.62, .5 - (.24, .31, .2, .28)[i]), (-.86 + .1 * i, -.62, .5 - (.24, .31, .2, .28)[i])], [(0, 1, 2, 3)], 'warLinen') for i in range(4)]
    craftsman(m, 1, dict(hip=(0, .03, .06), lean=.05, nod=.2, turn=.1, feet=((-.04, -.13, 0), (.04, -.13, 0)), hands=[Vector((-.06, -.08, .1)), Vector((.12, -.12, .19))]), .58, -.12, 0, .1, head=None); m.rod((.7, -.29, .41), (.63, -.2, .43), .025, None, 'warLinen', 8)
    craftsman(m, 0, stand(Vector((-.05, -.13, .24)), Vector((.05, -.13, .25)), .34, 0, (0, .02, .178), nod=.35), .78, -.46, math.pi * .85, tunic='warLinen', hem='warWoad', apron='warRawB', hair='hairG', beard=True)
    craftsman(m, 2, stand(Vector((-.08, -.05, .2)), Vector((.02, -.11, .27)), .02, .1, (0, .004, .19)), -.12, -.62, .2, hem='warWeld'); m.rod((-.09, -.76, .42), (-.17, -.68, .4), .028, None, 'warLinen', 8) # his arm lies in a sling, and he waits his turn
# ---- flames on what has no roof: x, y, height, how large
STAKES = ((-.38, -.02, .68, .12), (-.08, .02, .62, .15), (.2, -.03, .7, .1), (.4, .0, .55, .13), (.05, -.06, .3, .1), (-.25, .08, .3, .09))
POSTS = ((.22, .22, 1.8, .15), (-.24, -.2, 1.78, .12), (.24, -.22, 1.76, .1), (-.2, .24, 1.0, .11), (.22, -.24, .98, .13), (0, -.3, .3, .12))
def kindled(draw, spots):
    def flame(m, f, v):
        draw(m, 1, 0); m.cover(); r = random.Random(9)
        for x, y, z, k in spots: blaze(m, r, x, y, z, k * 1.35, v / flames.FLAMES)
    return flame
# ---- flames. fire.py finds the windows by itself; of the roofs of works_roofs.py it has to be told
def eaves_of(draw):
    def edges(shape):
        found = []; slope = works_roofs.slope; works_roofs.slope = lambda m, a, b, c, d, family: found.append(tuple(map(Vector, (a, b, d))))
        try: draw(kit.Model(8), 1, 0)
        finally: works_roofs.slope = slope
        return [(a, b, d - a) for a, b, d in found if (b - a).length > .5]
    return edges
def burning(draw, size): return flames.burns(draw, eaves=eaves_of(draw)), size, (1,), flames.FLAMES
BURNS = {'shieldshop': (shieldshop, 2), 'warsmithy': (smithy, 2), 'armoury': (armoury, 3), 'surgeon': (surgeon, 2), 'drillfield': (drillfield, 4), 'horseyard': (horseyard, 3), 'engineyard': (engineyard, 3), 'towntower': (tower, 2), 'towngate': (gate, 3)}
SITES = {'palisadesite': (palisadesite, 1), 'palisadesitesod': (turf_of(palisadesite), 1), 'fencegatesite': (built(fencegate), 3), 'fencegatesitesod': (turf_of(built(fencegate)), 3), 'wallsite': (wallsite, 1), 'gatesite': (built(gate), 3), 'towersite': (built(tower), 2), 'surgeonsite': (built(surgeon), 2), 'smithysite': (built(smithy), 2), 'shieldsite': (built(shieldshop), 2),
         'armourysite': (built(armoury), 3), 'drillsite': (built(drillfield), 4), 'horsesite': (built(horseyard), 3), 'signalsite': (built(signaltower), 1), 'enginesite': (built(engineyard), 3)}
# name: (function, size in tiles, stages, variants). What has a line below it is a layer on the model before it.
MODELS = {'wall': (wall, 1, (1, 2, 3), 1), 'wallcorner': (wallcorner, 1, (1, 2), 1), 'wallstep': (wallstep, 1, (1,), 2), 'wallend': (wallend, 1, (1, 2), 1), 'wallmark': (wallmark, 1, (1, 2, 3), 1), 'wallhole': (wallhole, 1, (1, 2, 3, 4), 2),
          'towngate': (gate, 3, (1,), 1), 'gatewing': (gatewing, 3, (1, 2, 3, 4, 5, 6), 1), 'towntower': (tower, 2, (1, 2), 1), 'towerguard': (towerguard, 2, (1,), 1),
          'palisade': (palisade, 1, (1, 2, 3, 4, 5), 1), 'palisadesod': (turf_of(palisade), 1, (1, 2, 3, 4, 5), 1), 'fencegate': (fencegate, 3, (1,), 1), 'fencegatesod': (turf_of(fencegate), 3, (1,), 1), 'fencewing': (fencewing, 3, (1, 2, 3, 4, 5, 6), 1), 'palisade_burns': (kindled(palisade, STAKES), 1, (1,), flames.FLAMES), 'siegeladder': (ladder, 1, (1, 2), 1), 'ladderfall': (ladderfall, 3, (1, 2, 3, 4, 5, 6), 2),
          'surgeon': (surgeon, 2, (1,), 1), 'surgeon_work': (surgeon_work, 2, (1,), 1), 'warsmithy': (smithy, 2, (1,), 1), 'warsmithy_work': (smithy_work, 2, (1,), 1), 'shieldshop': (shieldshop, 2, (1,), 1), 'shieldshop_work': (shieldshop_work, 2, (1,), 1),
          'armoury': (armoury, 3, (1,), 1), 'armoury_stock': (armoury_stock, 3, (1, 2), 1), 'armoury_work': (armoury_work, 3, (1,), 1), 'drillfield': (drillfield, 4, (1,), 1), 'drillfield_work': (drillfield_work, 4, (1,), 1),
          'horseyard': (horseyard, 3, (1,), 1), 'horseyard_work': (horseyard_work, 3, (1,), 1), 'signaltower': (signaltower, 1, (1, 2), 1), 'signaltower_burns': (kindled(signaltower, POSTS), 1, (1,), flames.FLAMES), 'signaltower_work': (signaltower_work, 1, (1, 2, 3), 1), 'engineyard': (engineyard, 3, (1,), 1), 'yardwork': (yardwork, 3, (1, 2, 3), 3),
          **{f'{name}_burns': burning(*row) for name, row in BURNS.items()}, **{name: (draw, size, (1, 2), 1) for name, (draw, size) in SITES.items()}}
TWO_SIDES = set(SITES) # a site shows its scaffold to whoever looks, from the front and from the back

# Farms, animals' houses, the weaver, and what stands at the water. Each function fills a Model; the front looks to -y.
import math
import json
from pathlib import Path
from kit import S, inside
from animals import sheep, swine
from boats import boat
from land import GAP, ROWS, bunch, farm, shed
from people import body, good, put
from work import stand

S.update({'yarnB': ('#4c7391', '#3a5b76', 14, ''), 'yarnR': ('#99463d', '#7d3830', 14, ''), 'yarnY': ('#cda04a', '#ad8338', 14, ''), 'wallow': ('#5f5648', '#4d4539', 5, ''), 'beanL': ('#6f8a48', '#5a7439', 14, ''), 'beanY': ('#a59a58', '#877d45', 14, ''), 'sand': ('#c9b38a', '#b09a72', 7, ''), 'mudD': ('#7b6148', '#624b37', 7, ''), 'oak': ('#8f7656', '#725c41', 14, ''), 'oakD': ('#5d4a36', '#473728', 12, ''), 'hay': ('#c9b06a', '#a8904f', 26, '')})

def wattle(m, a, b, h=.2, n=None): # a woven fence of thin branches
    L = math.dist(a, b); n = n or max(2, round(L / .13)); P = lambda t, z, d=0: (a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / L * d, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / L * d, z)
    for i in range(n + 1): m.rod(P(i / n, 0), P(i / n, h + .03 + .015 * (i % 2)), .013, .011, 'woodD', 5)
    for k in range(max(2, round(h / .034))):
        z = .022 + k * .034
        for i in range(n): s = 1 if (i + k) % 2 else -1; m.rod(P(i / n, z, .012 * s), P((i + 1) / n, z + .004, -.012 * s), .0135, None, ('cane', 'wood', 'woodL')[(i * 3 + k) % 3], 5)

def pighut(m, f, v): # a low hut of field stones and straw, a walled yard with mud, a trough
    m.ground(2, 'earth', .1); m.turn(.28, -.3, .012, [(.56, 0), (.4, .004)], 'mudD', 16); m.turn(.38, -.4, .016, [(.27, 0), (.2, .003)], 'wallow', 13); m.turn(.42, -.44, .02, [(.1, 0), (.07, .002)], 'stone2', 9); R = (-.84, .16, .5, .84); h = .3
    m.box(*R[:2], 0, *R[2:], h, 'stone2'); m.thatch(*R, h, .36, 'x', 'stone2', .1, layers=5)
    for u in (.34, .92): m.on(R, 'f', u - .13, u + .13, 0, .25, 0, .012, 'hole'); m.on(R, 'f', u - .16, u + .16, .25, .285, 0, .03, 'wood'); [m.on(R, 'f', u + d - .015, u + d + .015, 0, .25, 0, .025, 'wood') for d in (-.14, .14)]
    for a, b in (((-.9, -.86), (.9, -.86)), ((.9, -.86), (.9, .5)), ((-.9, -.86), (-.9, .1))): wattle(m, a, b, .22)
    m.box(-.7, -.6, 0, -.2, -.42, .1, 'wood'); m.box(-.67, -.575, .085, -.23, -.445, .102, 'flour'); m.basket(-.72, -.16, 0, 1.2, 'hide'); m.basket(-.55, -.1, 0, 1.0, 'hide') # food in the trough, baskets of acorns
    m.dome(.7, .66, 0, .17, 'straw', .8, 10); [m.ball(m.r.uniform(-.2, .75), m.r.uniform(-.7, .0), .014, m.r.uniform(.016, .03), 'mudD', .6, 6) for _ in range(16)]; m.logs(.62, .3, .86, 3, 2, .03); m.bush(-.9, .93, .07, ('leafB', 'leafA', 'leafC'))

def fold(m, f, v): # Hurdles around straw, and a roof of straw at the back
    m.ground(2, 'earth', .1); m.turn(.05, -.2, .012, [(.62, 0), (.5, .006)], 'straw', 15); R = (-.86, .3, .62, .86)
    m.box(R[0], R[3] - .06, 0, R[2], R[3], .36, 'stone2'); m.box(R[0], R[1], 0, R[0] + .05, R[3], .32, 'stone2'); [m.pole(x, .32, .34, .022, 'wood') for x in (-.4, .08, .58)]; m.rod((R[0], .32, .34), (R[2], .32, .34), .02, None, 'wood', 6); m.thatch(*R, .36, .24, 'x', 'wood', .08, layers=4)
    for a, b in (((-.92, -.9), (.18, -.9)), ((.52, -.9), (.92, -.9)), ((.92, -.9), (.92, .84)), ((-.92, -.9), (-.92, .28))): wattle(m, a, b, .24)
    m.rod((.18, -.9, 0), (.18, -.9, .34), .02, None, 'woodD', 6); m.rod((.52, -.9, 0), (.52, -.9, .34), .02, None, 'woodD', 6); m.at(.52, -.9, 0, -2.2); wattle(m, (0, 0), (.32, 0), .22, 3); m.at() # the gate stands open
    m.box(-.62, -.12, .13, .0, .06, .15, 'woodL'); [m.rod((x, -.14, 0), (x + .02, -.05, .15), .012, None, 'wood', 5) for x in (-.6, -.04)]; [m.rod((x, .08, 0), (x + .02, -.01, .15), .012, None, 'wood', 5) for x in (-.6, -.04)]; m.dome(-.45, -.03, .15, .13, 'hay', .75, 10); m.dome(-.2, -.03, .15, .15, 'hay', .8, 10); m.box(.62, -.62, 0, .8, -.2, .09, 'stone'); m.box(.645, -.595, .08, .775, -.225, .092, 'water') # the rack and the water
    [good(m, 'wool', -.75 + (k % 2) * .12, -.7 + k // 2 * .12, 0, 1.1, k) for k in range(3)]

# The animals at home: each has a place of its own in the yard, and the yard cuts away what stands behind it. The game
# reads the same table, puts down as many as the herd counts, and the nearest one last.
PENS = json.loads(Path(__file__).with_name('pens.json').read_text())
def at_home(pen, animal, kind):
    def draw(m, f, v): # f = one of two pictures at rest, v = the place
        x, y, turn = PENS[kind][v]; inside(m, pen); put(m, animal, x, y, .02, turn, p=((v + 2 * f) % 4) / 4)
    return draw

# ---- the weaver: a loom with hanging weights in an open front, and wool in colours that dries outside ----
LOOM = (-.36, .02)
def loom(m, x, y, done=.5): # two posts that lean back, the cloth grows from the top down
    w = .3
    for s in (-1, 1): m.rod((x + s * w, y - .05, 0), (x + s * w, y + .08, .84), .018, None, 'wood', 6); m.rod((x + s * w, y + .22, 0), (x + s * w, y + .07, .74), .013, None, 'woodD', 5)
    m.rod((x - w - .05, y + .07, .8), (x + w + .05, y + .07, .8), .022, None, 'woodL', 8); m.rod((x - w, y - .035, .24), (x + w, y - .035, .24), .012, None, 'woodL', 6); low = .8 - .5 * done; Y = lambda z: y - .068 + .13 * z / .82
    for z0, z1, c in ((low, low + .16, 'yarnB'), (low + .16, low + .185, 'wool'), (low + .185, low + .23, 'yarnB'), (low + .23, low + .255, 'yarnR'), (low + .255, .78, 'yarnB')): m.add([(x - w + .06, Y(z0), z0), (x + w - .06, Y(z0), z0), (x + w - .06, Y(z1), z1), (x - w + .06, Y(z1), z1)], [(0, 1, 2, 3)], c); m.add([(x - w + .06, Y(z0) + .012, z0), (x + w - .06, Y(z0) + .012, z0), (x + w - .06, Y(z1) + .012, z1), (x - w + .06, Y(z1) + .012, z1)], [(3, 2, 1, 0)], c)
    for k in range(12): u = x - w + .075 + k * .0409; m.rod((u, Y(low), low), (u, y - .06, .1), .004, None, 'white', 4); k % 2 or m.rod((u + .02, y - .06, .06), (u + .02, y - .06, .115), .021, .014, 'clay', 7) # threads and weights of clay
def skeins(m, x, y0, y1, z=.5): # wool in three colours on a pole
    [m.pole(x, y, z + .03, .014, 'wood') for y in (y0, y1)]; m.rod((x, y0 - .04, z), (x, y1 + .04, z), .01, None, 'woodL', 5); n = round((y1 - y0) / .085)
    for k in range(n): y = y0 + (y1 - y0) * (k + .5) / n; m.turn(x, y, z - .23 - .02 * (k % 2), [(.022, 0), (.036, .05), (.026, .16), (.014, .24 + .02 * (k % 2))], ('yarnB', 'yarnB', 'yarnR', 'yarnY', 'wool')[k % 5], 8)
def weaver(m, f, v): # f: 1 open, 2 with bare shelves and empty baskets
    m.ground(2, 'gravel', .04); R = (-.88, .0, .34, .88); h = .92; x0, y0, x1, y1 = R
    m.box(x0, y1 - .05, 0, x1, y1, .66, 'cream'); m.box(x0 - .012, y1 - .06, 0, x1 + .012, y1 + .012, .14, 'red'); m.box(x0 + .05, y0, 0, x1 - .05, y1 - .05, .02, 'stone2')
    for x in (x0, x1 - .05): m.add([(x, y0, 0), (x + .05, y0, 0), (x + .05, y1, 0), (x, y1, 0), (x, y0, h), (x + .05, y0, h), (x + .05, y1, .66), (x, y1, .66)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'cream'); m.box(x - .012, y0 - .012, 0, x + .062, y1 + .012, .14, 'red')
    m.box(x0, y0, h - .06, x1, y0 + .05, h, 'wood'); m.lean(x0 - .07, y0 - .06, x1 + .07, y1 + .08, .66, h + .03, 'b', posts=False) # the high side of the roof is the front, so light falls on the loom
    m.window(R, 'l', .4, .36, .14, .16); m.window(R, 'r', .45, .36, .14, .16); m.door(R, 'b', .8, .2, .42, 'wood'); m.window(R, 'b', .36, .34, .14, .15); loom(m, *LOOM); [m.box(.06, .28, .1 + k * .16, .28, .8, .114 + k * .16, 'woodL') for k in range(3)]; [good(m, 'cloth', .17, .36 + i * .13, .114 + k * .16, 1, i + k * 2) for k in range(3 if f == 1 else 0) for i in range(4)]
    skeins(m, .56, -.5, .56); skeins(m, .82, -.24, .82, .46)
    for x, y, c in ((-.68, -.66, 'yarnB'), (-.38, -.74, 'yarnR'), (.7, -.76, 'yarnY')): m.cyl(x, y, 0, .15, .115, .125, 'stone', 14); m.cyl(x, y, .15, .155, .098, None, c, 14); m.rod((x + .02, y - .02, .12), (x + .09, y + .1, .34), .009, None, 'woodL', 5) # vats with dye
    full = 'wool' if f == 1 else None; m.basket(.02, -.62, 0, 1.4, full); m.basket(.2, -.74, 0, 1.4, full); full and [good(m, 'wool', .3 + (k % 2) * .13, -.52 + k // 2 * .1, 0, 1.1, k + 1) for k in range(3)]; m.jar(-.88, -.3, 0, 1.3); m.lowwall((-.94, -.94), (-.94, -.1), .16, 'cream')
def weave(m, p): # she stands before the loom and passes the thread from hand to hand
    i = round(p * 6) % 6; l, r_ = (((-.12, -.13, .33), (.09, -.13, .31)), ((-.1, -.135, .36), (.03, -.135, .33)), ((-.05, -.135, .34), (-.02, -.135, .35)), ((-.04, -.135, .32), (.1, -.13, .34)), ((-.09, -.135, .38), (.09, -.135, .38)), ((-.09, -.135, .33), (.09, -.135, .33)))[i]
    body(m, stand(l, r_, .06, (-.12, -.05, 0, .1, 0, 0)[i], feet=((-.035, 0, 0), (.035, .02, 0))), actor='weaver_work', tunic='cream', long=True, hem='yarnB', belt='yarnB')
def weaver_sign(m, f, v): # behind the house: a finished cloth hangs from a pole while the loom works. f = three pictures in a light wind
    inside(m, weaver); x0, x1, z0, z1, n = -.86, -.6, .13, .53, 6; m.rod((x0 - .03, .935, z1), (x1 + .03, .935, z1), .012, None, 'woodL', 6); [m.rod((x, .88, z1 + .03), (x, .95, z1), .01, None, 'wood', 5) for x in (x0, x1)]; sway = (0, .012, .022)[f - 1]
    X = lambda i: x0 + (x1 - x0) * i / n; Y = lambda i, t: .935 + (.012 * math.sin(i * 1.9) + sway * math.sin(i * .9 + f)) * t
    for a, b, c in ((0, .16, 'yarnR'), (.16, .24, 'wool'), (.24, .78, 'yarnB'), (.78, .86, 'wool'), (.86, 1, 'yarnB')):
        for i in range(n): m.add([(X(i), Y(i, b), z1 - (z1 - z0) * b), (X(i + 1), Y(i + 1, b), z1 - (z1 - z0) * b), (X(i + 1), Y(i + 1, a), z1 - (z1 - z0) * a), (X(i), Y(i, a), z1 - (z1 - z0) * a)], [(3, 2, 1, 0)], c)
def weaver_work(m, f, v): inside(m, weaver); put(m, weave, LOOM[0], LOOM[1] - .27, .012, math.pi, p=(f - 1) / 6)

# ---- fields ----
def beans(m, f, v): # f: 1 winter, 2 green, 3 in flower and ripe, 4 picked and yellow. Beans climb on poles, two and two
    H = (-.98, 1.24); m.box(-1.5, -1.5, -.004, 1.5, 1.5, .006, 'soil'); shed(m, *H); free = lambda x, y, d=0: abs(x - H[0]) > .4 - d or y < H[1] - .4 + d; rows = 8; gap = 3 / rows; tall = .4
    for r in range(rows):
        y = -1.5 + (r + .5) * gap
        for x0, x1 in ([(-1.5, 1.5)] if free(H[0], y, .1) else [(H[0] + .45, 1.5)]):
            n = round((x1 - x0) / .1)
            for i in range(n): x = x0 + (x1 - x0) * i / n; hi = .04 * m.r.uniform(.75, 1.15); m.add([(x, y - .1, .004), (x + .1, y - .1, .004), (x + .1, y - .03, hi), (x, y - .03, hi), (x, y + .03, hi), (x + .1, y + .03, hi), (x, y + .1, .004), (x + .1, y + .1, .004)], [(0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 7, 6)], 'soilL' if m.r.random() < .7 else 'soilD')
            k = round((x1 - x0) / .25)
            for i in range(k): # the poles lean together over the row
                x = x0 + (x1 - x0) * (i + .5) / k
                if f == 1 and (i + r * 3) % 4: continue
                for s in (-1, 1): m.rod((x, y + s * .07, 0), (x + .01, y - s * .012, tall + .03), .0085, None, 'woodL', 4)
                m.cyl(x+.01, y, tall-.024, tall-.002, .022, None, 'rope', 6)
                if (r+i) % 4 == 1:
                    m.rod((x+.01, y, tall-.014), (x+.072, y-.047, tall-.071), .008, .004, 'ropeD', 4)
                if f == 1: continue
                core, mats, high, wide, n = {2: ('beanL', ('beanL', 'sprout', 'sproutL'), .23, .075, 40), 3: ('beanL', ('beanL', 'leafC', 'sprout'), .37, .105, 60), 4: ('beanY', ('beanY', 'straw', 'leafC'), .28, .06, 26)}[f]
                high *= 1 + .086*math.sin(5*x+3*y)
                m.turn(x, y, .01, [(wide * .7, 0), (wide, high * .35), (wide * .85, high * .75), (wide * .4, high)], core, 8) # the mass of the plant, then its leaves
                for _ in range(n):
                    t = m.r.random(); q = wide * (1.15 - t * t * .6); a = m.r.uniform(0, 6.28); X, Y, Z = x + q * math.cos(a) * 1.25, y + q * math.sin(a), .03 + t * high; w = m.r.uniform(.03, .045); c, d = w * math.cos(a + 1.57), w * math.sin(a + 1.57); m.add([(X - c, Y - d, Z), (X + .3 * d, Y - .3 * c, Z - w * .5), (X + c, Y + d, Z), (X, Y, Z + w * .8)], [(0, 1, 2, 3)], mats[0] if t < .55 else m.r.choice(mats))
                for _ in range({2: 2, 3: 7, 4: 0}[f]): # white flowers in spring, then long pale pods
                    a = m.r.uniform(0, 6.28); Z = m.r.uniform(.12, high * .95); q = wide * 1.3 * (1.1 - (Z / high) ** 2 * .5); X, Y = x + q * math.cos(a) * 1.2, y + q * math.sin(a)
                    m.rod((X, Y, Z), (X + .01, Y, Z - .075), .0125, .008, 'beansL', 5) if f == 3 else m.ball(X, Y, Z, .017, 'flowerW', 1, 5)
    if f == 1: [m.rod((.1 + m.r.uniform(-.03, .03), .95 + i * .035, .02 + (i % 3) * .022), (.85 + m.r.uniform(-.03, .03), .95 + i * .035, .02 + (i % 3) * .022), .0085, None, 'woodL', 4) for i in range(9)]
    if f in (3, 4): [good(m, 'beans', *q, .02, 1.15, i) for i, q in enumerate(((-.42, 1.32), (-.27, 1.2), (-.56, 1.18))[: 3 if f == 3 else 1])]

def wheat(m, f, v): # the steps between those of farm(): 1 sprouts, 2 knee-high, 3 half cut
    H = (-.98, 1.24); free = lambda x, y, d=0: abs(x - H[0]) > .4 - d or y < H[1] - .4 + d
    if f == 3: # the back half stands, the front half is stubble; the edge is not straight
        edge = [.12 + .16 * math.sin(k * 1.3) + .06 * math.sin(k * 3.1) for k in range(16)]; farm(m, 3, v); gold = m.p; m.p = {}; farm(m, 4, v); cut = m.p; m.p = {}
        for parts, keep in ((gold, lambda x, y: y > edge[min(15, max(0, int((x + 1.5) * 5)))]), (cut, lambda x, y: y <= edge[min(15, max(0, int((x + 1.5) * 5)))])):
            for mt, (V, Q) in parts.items():
                ok = [q for q in Q if (lambda c: keep(sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)))([V[i] for i in q])]; used = sorted({i for q in ok for i in q}); new = {i: k for k, i in enumerate(used)}; m.add([V[i] for i in used], [tuple(new[i] for i in q) for q in ok], mt)
        # The standing half already includes the whole shed. A second copy
        # on precisely the same faces makes the gable go black at harvest.
        m.box(-1.5, -1.5, -.004, 1.5, 1.5, .005, 'stubble')
        return
    m.box(-1.5, -1.5, -.004, 1.5, 1.5, .006, 'soil'); shed(m, *H)
    for r in range(ROWS):
        y = -1.5 + (r + .5) * GAP
        for x0, x1 in ([(-1.5, 1.5)] if free(H[0], y) else [(-1.5, H[0] - .4), (H[0] + .4, 1.5)]):
            n = round((x1 - x0) / .1)
            for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; z = m.r.uniform(.022, .034); m.add([(a, y - .06, .004), (b, y - .06, .004), (b, y, z), (a, y, z), (b, y + .06, .004), (a, y + .06, .004)], [(0, 1, 2, 3), (3, 2, 4, 5)], 'soilL' if m.r.random() < .75 else 'soilD')
            k = round((x1 - x0) / (.04 if f == 1 else .037))
            for i in range(k): bunch(m, x0 + (x1 - x0) * (i + .5) / k, y + m.r.uniform(-.012, .012), .075 if f == 1 else .19, .05 if f == 1 else .14, ('sprout', 'sproutL', 'sproutL'), 4 if f == 1 else 5, .012, .026 if f == 1 else .03)

# ---- at the water: the front half lies over the water, the back half on the bank ----
JETTY = -1.9 # the planks go out over the bank to the water, almost a tile before the plot
def quay(m, f, v): # f: 1 empty, 2 to 4 with goods that wait for a ship
    m.box(-.96, .02, 0, .96, .96, .13, 'stone2'); m.box(-.97, .0, .11, .97, .97, .145, 'pave'); D = .16
    for x in (-.86, -.3, .3, .86):
        for y in (-1.84, -1.38, -.92, -.46, -.04): m.cyl(x, y, 0, D - .02, .042, None, 'oakD', 9); m.cyl(x, y, 0, .02, .054, None, 'foam', 10) if y == -1.84 else None
    m.box(-.9, JETTY + .06, .015, .9, -.0, .03, 'oakD')
    for k in range(33): y = JETTY + k * .0586; m.box(-.96 + m.r.uniform(-.015, .015), y, D - .03, .96 + m.r.uniform(-.015, .015), y + .052, D, ('oak', 'woodL', 'oak', 'wood')[(k * 3) % 4])
    for x, y in ((-.9, -1.87), (.0, -1.87), (.9, -1.87), (-.9, -.1), (.9, -.1)): m.cyl(x, y, 0, D + .2, .046, .042, 'oak', 10); m.cyl(x, y, D + .2, D + .206, .036, None, 'cut', 10); m.cyl(x, y, D + .06, D + .1, .053, None, 'rope', 10)
    m.turn(-.62, -1.68, D, [(.075, 0), (.09, .02), (.06, .045), (.03, .045)], 'rope', 12)
    T = (.36, -1.66, 1.12) # the crane: two legs, a drum and a rope
    m.rod((.22, -1.08, D), T, .028, .02, 'wood', 7); m.rod((.72, -1.12, D), T, .028, .02, 'wood', 7); m.rod((.47, -.48, D), T, .008, None, 'rope', 4); m.rod((.3, -1.18, .42), (.66, -1.2, .42), .05, None, 'woodL', 10); [m.rod((.48 + s * .05, -1.19, .42), (.48 + s * .05 + .001 * s, -1.19, .42), .12, None, 'woodD', 12) for s in (-1, 1)]; m.cyl(T[0], T[1], .52, T[2], .006, None, 'rope', 4); m.rod((T[0], T[1], T[2] - .02), (.46, -1.18, .47), .006, None, 'rope', 4); m.turn(T[0], T[1], .47, [(.02, 0), (.028, .03), (.012, .055)], 'iron', 8)
    if f > 1: [good(m, 'pottery', -.72 + (k % 5) * .125, .74 - k // 5 * .13, .145, 1.3, k) for k in range((0, 0, 5, 10, 15)[f])]; good(m, 'grain', .1, .74, .145, 1.3)
    if f > 2: [good(m, 'grain', .1 + (k % 3) * .16, .74 - k // 3 * .15, .145, 1.3, k) for k in range(6)]; [good(m, 'wool', -.62 + k * .17, -.36, D, 1.3, k) for k in range(2)]
    if f > 3: [good(m, 'grain', .18 + (k % 2) * .16, .67, .275, 1.25, k + 1) for k in range(2)]; [good(m, 'wool', -.7 + (k % 3) * .17, -.2, D, 1.3, k) for k in range(3)]; [good(m, 'cloth', .72, .3 + (k % 3) * .13, .145 + k // 3 * .06, 1.2, k) for k in range(9)]
    else: m.box(.6, .62, .145, .84, .82, .33, 'woodL'); m.box(.59, .61, .22, .85, .83, .25, 'woodD')

def landing(m, f, v): # f: 1 both boats are out, 2 one lies on the bank, 3 both do, as in winter. v: where the baskets stand. Nets dry on poles
    fish, ropes = (((-.08, .78), (.09, .68), (.26, .78)), (.36, .52)) if v == 0 else (((-.8, .36), (-.66, .24), (-.82, .16)), (.1, .74))
    P = []; k = 12
    for i in range(k): t = i / (k - 1); P.append((-.96 + 1.92 * t, -.62 - .16 * math.sin(t * 5 + .6)))
    back = [((.94 - .1 * m.r.random()) * a, (.94 - .1 * m.r.random()) * b) for a, b in ((1, -.2), (1, .15), (1, .5), (1, .85), (.85, 1), (.5, 1), (.15, 1), (-.2, 1), (-.55, 1), (-.85, 1), (-1, .85), (-1, .5), (-1, .15), (-1, -.2))]
    m.prism(P + back, 0, .012, 'sand'); m.prism([(x * .95, y + .2) for x, y in P] + [(x * .93, y * .93) for x, y in back[1:-1]], .012, .016, 'earth')
    for x in (-.5, .12): [m.rod((x - .2, y, .024), (x + .2, y, .024), .022, None, 'oakD', 7) for y in (-.5, -.2, .1, .4)] # round wood to roll the boats on
    for x, on in ((-.5, f > 1), (.12, f > 2)):
        if on: put(m, boat, x, -.06, .04, p=0, what='bank')
    [m.pole(.62, y, .56, .017, 'wood') for y in (-.44, .1, .64)]; m.rod((.62, -.48, .53), (.62, .68, .53), .011, None, 'woodL', 5) # the net on its poles
    for j in range(2):
        y0, y1 = -.42 + j * .54, .08 + j * .54; n = 7; Z = lambda t: .52 - .05 * math.sin(math.pi * t); L = lambda t: .12 + .06 * math.sin(math.pi * t * 2 + j)
        for i in range(n + 1): t = i / n; y = y0 + (y1 - y0) * t; m.rod((.62, y, Z(t)), (.64, y, L(t)), .0042, None, 'rope', 3)
        for q in range(5):
            for i in range(n): t, u = i / n, (i + 1) / n; g = q / 4; m.rod((.62 + .02 * g, y0 + (y1 - y0) * t, Z(t) + (L(t) - Z(t)) * g), (.62 + .02 * g, y0 + (y1 - y0) * u, Z(u) + (L(u) - Z(u)) * g), .0042, None, 'rope', 3)
        [m.ball(.64, y0 + (y1 - y0) * i / n, L(i / n), .013, 'cream2', 1, 5) for i in range(n + 1)]
    R = (-.84, .56, -.3, .9); m.box(*R[:2], 0, *R[2:], .4, 'wood'); [m.on(R, s, 0, .54 if s in 'fb' else .34, z, z + .008, .001, .006, 'woodD') for s in 'frbl' for z in (.1, .2, .3)]; m.thatch(*R, .4, .2, 'x', 'wood', .06, layers=3); m.on(R, 'f', .17, .37, 0, .34, 0, .012, 'hole') # a hut for oars and baskets
    [m.rod((-.24, .62 + k * .05, 0), (-.27, .66 + k * .05, .62), .009, None, 'woodL', 5) for k in range(3)]; [good(m, 'fish', *q, .017, 1.15, k) if f < 3 else m.basket(*q, .017, 1.15) for k, q in enumerate(fish)]; m.ball(*ropes, .05, .1, 'rope', .6, 10); [m.ball(ropes[0] + .09 * math.cos(g), ropes[1] + .08 * math.sin(g), .07, .014, 'cream2', 1, 5) for g in range(6)]
    [m.ball(m.r.uniform(-.9, .9), -.52 + m.r.uniform(-.05, .1), .018, m.r.uniform(.015, .035), ('stone', 'stone2')[i % 2], .7, 7) for i in range(14)]

# ---- small heaps of the new goods, for all buildings: 1 a little, 2 half, 3 full. The others are in land.py ----
def heap(what):
    P = {1: [(0, 0, 0)], 2: [(-.085, 0, 0), (.085, 0, 0), (0, .02, 1)], 3: [(-.16, .04, 0), (0, .06, 0), (.16, .04, 0), (-.08, -.1, 0), (.08, -.1, 0), (-.08, .03, 1), (.08, .03, 1)]}
    def draw(m, f, v):
        for i, (x, y, k) in enumerate(P[f]):
            if k and what in ('fish', 'beans'): continue
            good(m, what, x * .7071 - y * .7071, x * .7071 + y * .7071, k * {'wool': .1, 'cloth': .052, 'pork': .07}.get(what, 0), 1.1, i) # the heap is widest across the picture
            if what == 'cloth': good(m, what, x * .7071 - y * .7071, x * .7071 + y * .7071, .052 + k * .052, 1.1, i)
    return draw

NEW = ('beans', 'pork', 'fish', 'wool', 'cloth')
# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'pighut': (pighut, 2, [1], 1), 'pighut_pig': (at_home(pighut, swine, 'pigs'), 2, [1, 2], len(PENS['pigs'])),
    'fold': (fold, 2, [1], 1), 'fold_sheep': (at_home(fold, sheep, 'sheep'), 2, [1, 2], len(PENS['sheep'])),
    'weaver': (weaver, 2, [1, 2], 1),
    'weaver_work': (weaver_work, 2, [1, 2, 3, 4, 5, 6], 1), 'weaver_sign': (weaver_sign, 2, [1, 2, 3], 1),
    'beans': (beans, 3, [1, 2, 3, 4], 1),
    'wheat': (wheat, 3, [1, 2, 3], 1),
    'quay': (quay, 2, [1, 2, 3, 4], 1),
    'landing': (landing, 2, [1, 2, 3], 2),
    **{f'pile_{what}': (heap(what), 1, [1, 2, 3], 1) for what in NEW},
}
ONE_SIDE = {f'pile_{what}' for what in NEW}

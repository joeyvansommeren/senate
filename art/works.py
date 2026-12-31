# Great works that grow in stages: the old conduit and the temple of Ceres. The front looks to -y.
import math
from kit import S
import public_life as life
from homes import statue
from sites import basket, blocks, bricks, frame, heap, ladder, lime_pit, logs, rough_wall, scaffold, spade, stone, stones, tiles, trestle
import public_site as trade
import public_stages as stages
import public_channels as channels
import detail_fittings as detail

S.update({
 'tufa': ('#cdb88c', '#a58f66', 7, 'block'), 'tufaD': ('#a8976f', '#7f7253', 7, 'block'), 'moss': ('#7f8a55', '#66734a', 12, ''), 'teal': ('#5f8f86', '#46726a', 9, ''), 'stucco': ('#f0e6cd', '#dccdaa', 5, ''), 'turf': ('#8d9a5b', '#7a8850', 11, ''),
 'terra': ('#c98a62', '#ad6d49', 9, ''), 'gold': ('#e0b54e', '#bd9034', 9, ''), 'wheat': ('#dcb85f', '#bb9340', 16, ''), 'paintRed': ('#a8483a', '#8c382e', 6, ''), 'black': ('#40332e', '#2f2521', 6, ''),
})

# ---- parts ----
def swag(m, a, b, sag=.08, n=9): # a garland of leaves and flowers
    for i in range(n + 1): t = i / n; m.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t), .03, 'flower' if i % 4 == 2 else 'white' if i % 4 == 0 else ('leafA', 'leafC')[i % 2], .9, 6)
def crane(m, x, y, top, wheel, load='tufa', hang=.5, back=(.4, .5)):
    """Two legs that lean to `top`, a wheel in which men walk, and a stone on a rope."""
    X, Y, Z = top; dx, dy = X - x, Y - y; q = math.hypot(dx, dy) or 1; px, py = -dy / q, dx / q
    for s in (-1, 1): m.rod((x + px * .2 * s, y + py * .2 * s, 0), (X + px * .03 * s, Y + py * .03 * s, Z), .036, .024, 'wood', 7)
    for t in (.3, .55, .78): w = .2 * (1 - t) + .03 * t; c = (x + dx * t, y + dy * t, Z * t); m.rod((c[0] - px * w, c[1] - py * w, c[2]), (c[0] + px * w, c[1] + py * w, c[2]), .018, None, 'woodD', 5)
    r = wheel; c = (x - dx / q * .1, y - dy / q * .1, r + .03) # the wheel stands behind the legs
    A = lambda g, s, k=1: (c[0] + dx / q * math.cos(g) * r * k + px * s, c[1] + dy / q * math.cos(g) * r * k + py * s, c[2] + math.sin(g) * r * k)
    n = 14
    for i in range(n):
        g, h = i * 2 * math.pi / n, (i + 1) * 2 * math.pi / n
        for s in (-.075, .075): m.rod(A(g, s), A(h, s), .018, None, 'woodL', 5)
        m.rod(A(g, -.075), A(g, .075), .012, None, 'wood', 4)
        if i % 2 == 0 and i < n // 2 * 2: [m.rod(A(g, s), A(g + math.pi, s), .01, None, 'wood', 4) for s in (-.075, .075) if i < n / 2]
    m.rod((c[0] - px * .2, c[1] - py * .2, c[2]), (c[0] + px * .2, c[1] + py * .2, c[2]), .024, None, 'woodD', 6)
    m.rod(top, A(math.pi / 2, 0), .007, None, 'rope', 4); m.box(X - .035, Y - .035, Z - .1, X + .035, Y + .035, Z - .02, 'woodD'); low = Z - hang; m.rod((X, Y, Z - .05), (X, Y, low + .12), .007, None, 'rope', 4)
    m.box(X - .09, Y - .07, low - .06, X + .09, Y + .07, low + .06, load); m.rod((X - .09, Y, low + .06), (X, Y, low + .15), .006, None, 'rope', 4); m.rod((X + .09, Y, low + .06), (X, Y, low + .15), .006, None, 'rope', 4)
    for bx, by in back: m.rod(top, (bx, by, .03), .006, None, 'rope', 4); m.rod((bx, by, 0), (bx, by, .09), .018, None, 'woodD', 5)
    if getattr(m, 'public', False): trade.crane(m, X, Y, Z, low, c, px, py, back)
def figure(m, x, y, z, k=1, robe='paintRed', cloak='stucco', holds=None): # a painted clay figure; it looks to -y
    m.box(x - .06 * k, y - .06 * k, z, x + .06 * k, y + .06 * k, z + .035 * k, 'terra'); z += .035 * k
    m.turn(x, y, z, [(.052 * k, 0), (.04 * k, .1 * k), (.05 * k, .17 * k), (.05 * k, .205 * k), (.018 * k, .228 * k)], robe, 9); m.turn(x, y + .012 * k, z + .05 * k, [(.052 * k, 0), (.05 * k, .1 * k), (.056 * k, .15 * k), (.02 * k, .178 * k)], cloak, 8)
    m.ball(x, y, z + .262 * k, .032 * k, 'skin', 1.15, 8); m.ball(x, y + .01 * k, z + .275 * k, .033 * k, 'black', 1, 8)
    m.rod((x + .045 * k, y, z + .2 * k), (x + .1 * k, y - .05 * k, z + .22 * k), .016 * k, None, 'skin', 5); m.rod((x - .045 * k, y, z + .2 * k), (x - .075 * k, y - .05 * k, z + .12 * k), .016 * k, None, 'skin', 5)
    if holds: m.rod((x + .1 * k, y - .05 * k, z + .02 * k), (x + .1 * k, y - .05 * k, z + .33 * k), .01 * k, None, 'gold', 5); m.ball(x + .1 * k, y - .05 * k, z + .34 * k, .026 * k, holds, 1.2, 6)
def sheaf(m, x, y, k=1): m.turn(x, y, 0, [(.045 * k, 0), (.022 * k, .08 * k), (.06 * k, .17 * k), (.03 * k, .19 * k)], 'wheat', 9); m.cyl(x, y, .07 * k, .09 * k, .027 * k, None, 'paintRed', 7)

# ==== The old conduit, 2 x 2: 1 ruin, 2 channel under work, 3 channel wet, 4 tower in scaffolding, 5 ready ====
# On the map the channel comes over the ground to the +x side, always in the back half (y = .5). It fills a tank beside the tower.
TOWER = (-.52, -.3, .2, .42); TANK = (.2, .2, .74, .8); INLET = .5; LIP = .1
def conduit(m, f, v):
    m.ground(2, 'turf', .1); m.prism([(-.72, -.86), (.42, -.9), (.6, -.4), (.86, .1), (1, .3), (1, .72), (.84, .88), (.1, .9), (-.62, .55), (-.76, -.2)], 0, .016, 'earth' if f < 5 else 'gravel'); x0, y0, x1, y1 = TOWER; H = 1.12; t = .13; old = 'tufa' if f < 4 else 'stone'
    # the channel and the tank
    bed = {1: 'moss', 2: 'dig'}.get(f, 'water'); a, b, c, d = TANK; deep = .045 if f == 1 else .035 if f == 2 else .065
    for s in (-1, 1):
        for i in range(2):
            if f == 1 and (s, i) == (-1, 0): continue # one side is gone
            m.box(c + i * .13, INLET + s * .1, 0, c + (i + .97) * .13, INLET + s * .155, LIP - (.03 if f == 1 and i else 0), old if i % 2 else 'tufaD' if f < 4 else 'stone2')
    m.box(c - .07, INLET - .1, 0, 1.0, INLET + .1, deep, bed)
    for p in ((a, b, c, b + .07), (a, d - .07, c, d), (c - .07, b + .07, c, INLET - .1), (c - .07, INLET + .1, c, d - .07), (a, b + .07, a + .06, d - .07)): rough_wall(m, *p, LIP + (.02 if f == 1 else .05), old, .12 if f == 1 else .0, .13)
    m.box(a + .05, b + .06, 0, c - .06, d - .06, deep, bed)
    if f >= 3:
        for i in range(5): u = a + .12 + i * .15; w = INLET + (.05 if i % 2 else -.04) * (1 if u > c - .05 else 3); m.box(u, w, .065, u + .07, w + .018, .07, 'foam')
    if f > 3: [m.box(p, q, LIP + .05, p2, q2, LIP + .075, 'trim') for p, q, p2, q2 in ((a, b - .01, c + .01, b + .07), (a, d - .07, c + .01, d + .01), (c - .07, b, c + .01, INLET - .1), (c - .07, INLET + .1, c + .01, d))]
    # the tower
    if f <= 3: # broken: high at the back on the left, open in front and to the tank
        for p in ((x0, y0, x0 + .23, y0 + t, .34, 0), (x1 - .23, y0, x1, y0 + t, .5, 0), (x0, y0 + t, x0 + t, y1 - t, .72, .5), (x0, y1 - t, x1 - .2, y1, .06, .8), (x1 - t, y0 + t, x1, .16, .36, 0)): rough_wall(m, *p[:4], p[4], 'tufa', .2, .12, p[5])
        m.box(x0 + t, y0 + .02, 0, x1 - t, y1 - t, .05, 'dig')
        if f < 3: m.leaves(-.34, .22, .92, .17, ('leafB', 'leafA', 'leafC'), .9, 110, .045); m.rod((-.38, .3, .5), (-.34, .24, .9), .02, None, 'bark', 5)
        for i in range(60 if f < 3 else 26): # ivy
            z = m.r.random() ** 1.4 * .6; u = m.r.random() * .3; k = .02; m.on(TOWER, 'l', u + .05, u + .05 + k * 2, z, z + k * 2, .004, .03, m.r.choice(('leafB', 'leafA'))); m.on(TOWER, 'b', .56 + u * .4, .56 + u * .4 + k * 2, z * .6, z * .6 + k * 2, .004, .03, m.r.choice(('leafB', 'leafA')))
    else:
        m.box(x0, y0, 0, x1, y1, H, 'tufa'); m.box(x0 - .03, y0 - .03, 0, x1 + .03, y1 + .03, .1, 'tufaD')
        m.box(x0 - .012, y0 - .012, .56, x1 + .012, y1 + .012, .61, 'stone') # old stone below, mended above
        for s in 'flrb':
            c = .36; m.on(TOWER, s, c - .11, c + .11, .72, .9, 0, .01, 'dark')
            for i in range(6): g = (i + .5) * math.pi / 6; u = c + math.cos(g) * .1; m.on(TOWER, s, u - .02, u + .02, .9, .9 + math.sin(g) * .09, 0, .01, 'dark')
            m.on(TOWER, s, c - .16, c + .16, .69, .72, 0, .03, 'stone')
    # the basin on the street
    bx0, by0, bx1, by1 = -.62, -.82, .3, y0; wall = 'tufa' if f < 5 else 'stone'
    for a, b, c, d in ((bx0, by0, bx1, by0 + .08), (bx0, by0 + .08, bx0 + .08, by1), (bx1 - .08, by0 + .08, bx1, by1)): rough_wall(m, a, b, c, d, .1 if f == 1 else .14, wall, .12 if f == 1 else .0, .15)
    m.box(bx0 + .07, by0 + .07, 0, bx1 - .07, by1, {1: .03, 3: .05, 5: .115}.get(f, .05), {1: 'moss', 3: 'water', 5: 'water'}.get(f, 'dig'))
    if f == 1:
        stones(m, .4, .5, .11, 9); stones(m, .9, .3, .08, 7)
        for a, b, r in ((.56, -.5, .1), (.74, -.06, .075), (-.8, -.42, .09), (.02, .7, .085), (-.55, .66, .07), (.2, -.94, .05)): m.at(a, b, 0, a * 5); m.box(-r, -r * .7, 0, r, r * .7, r * 1.1, 'tufa' if r > .08 else 'tufaD'); m.at()
        for a, b in ((-.62, -.16), (.42, -.12), (-.8, .2), (.62, .72), (.75, -.78), (-.34, -.62)): m.bush(a, b, .08 if a < .5 else .06, ('leafB', 'leafA', 'leafC'))
    if f == 2:
        heap(m, .68, -.18, .2, .15); heap(m, .0, .78, .19, .13, 'dig'); spade(m, .5, .55, .05); spade(m, .5, -.12); basket(m, .5, .1); basket(m, .62, .06, 'dig'); basket(m, .86, .76); logs(m, .42, -.76, .36, 5); ladder(m, (.34, .96, 0), (.42, .74, .3)); blocks(m, -.95, .1, (1, 1), 'tufa'); basket(m, -.2, -.6)
        for a in (.32, .6, .9): m.rod((a, .1, 0), (a, .1, .34), .014, None, 'pole', 5)
        m.rod((.28, .1, .3), (.96, .1, .3), .011, None, 'pole', 5); m.box(.2, .3, .15, .76, .37, .165, 'woodN'); m.bush(.78, -.78, .06); m.bush(-.8, .5, .07); m.bush(-.8, -.6, .06)
    if f == 3: # the water finds its own way through the broken tower
        m.box(x0 + t, y0 - .02, 0, x1 + .02, y1 - t, .055, 'water'); m.box(.12, .2, .0, .28, .34, .065, 'water')
        for i in range(4): m.rod((.12, .205 + i * .034, .065), (.05, .205 + i * .034, .055), .012, .016, 'foam', 5)
        for i in range(6): m.box(-.46 + i * .11, by0 + .16 + (i % 3) * .1, .05, -.4 + i * .11, by0 + .175 + (i % 3) * .1, .055, 'foam')
        blocks(m, .46, -.5, (2, 1), 'tufa'); m.bush(-.1, .74, .09); m.bush(-.82, .5, .08, ('leafB', 'flower', 'leafC')); m.bush(-.8, -.7, .07); m.bush(.84, .0, .07); stone(m, .7, -.72, 0, .07, 'stone'); stone(m, .62, -.78, 0, .05, 'stone2')
    if f == 4:
        frame(m, x0, y0, x1, y1, H + .02, .3, .16, .06, .45); lv = [.34, .66, .98]
        scaffold(m, TOWER, lv, H + .1, .14, .32, 'fl', have='flb', cloth=(('l', -.1, .42, .36, .9, 'canvas'),)); scaffold(m, TOWER, lv[1:], H + .1, .14, .32, 'rb', have='rblf', braces=False, cloth=(('r', .3, .8, .5, .96, 'linen'),))
        ladder(m, (-.38, -.74, 0), (-.38, -.45, .48)); m.rod((-.02, -.4, .9), (-.02, -.4, 1.62), .024, None, 'wood', 6); m.rod((-.02, -.22, 1.56), (-.02, -.72, 1.56), .02, None, 'wood', 6); m.rod((-.02, -.4, 1.3), (-.02, -.6, 1.55), .014, None, 'wood', 5) # a hoist
        m.box(-.05, -.71, 1.47, .01, -.65, 1.55, 'woodD'); m.rod((-.02, -.68, 1.5), (-.02, -.68, .72), .007, None, 'rope', 4); m.box(-.1, -.75, .6, .06, -.61, .72, 'stone'); m.rod((-.02, -.4, 1.5), (.1, -.78, .06), .006, None, 'rope', 4)
        blocks(m, .42, -.76, (2, 1), 'tufa'); tiles(m, .5, -.42, 7); lime_pit(m, .74, -.12, .13, .1); basket(m, .5, -.1); logs(m, -.6, .72, .42, 5); m.bush(-.86, .6, .08)
    if f == 5:
        m.box(x0 - .05, y0 - .05, H - .03, x1 + .05, y1 + .05, H + .03, 'trim'); m.hip(x0, y0, x1, y1, H + .05, .3, .1); c = (x0 + x1) / 2; m.ball(c, .06, H + .4, .045, 'gold', 1.2, 8); m.box(c - .24, y0 - .012, .43, c + .24, y0, .52, 'stucco')
        for i in range(6): m.box(c - .2 + i * .068, y0 - .016, .455, c - .17 + i * .068, y0 - .01, .495, 'paintRed')
        for x in (c - .22, c, c + .22): # three bronze mouths, for three streets
            m.ball(x, y0 - .015, .3, .05, 'bronze', 1, 8); P = lambda q: (x, y0 - .05 - q * .15, .285 - q * q * .17)
            for j in range(4): m.rod(P(j / 4), P((j + 1) / 4), .017, .02, 'foam', 6)
            m.cyl(x, y0 - .2, .115, .122, .055, None, 'foam', 9)
        for p in ((bx0 - .02, by0 - .02, bx1 + .02, by0 + .08), (bx0 - .02, by0 + .08, bx0 + .08, by1), (bx1 - .08, by0 + .08, bx1 + .02, by1)): m.box(p[0], p[1], .125, p[2], p[3], .165, 'trim')
        m.jar(.44, -.66, 0, 1.2); m.jar(.46, -.52, 0, .95); m.cypress(-.84, .02, .95, .09); m.cypress(.7, -.36, .8, .085); m.bush(-.8, -.42, .08, ('leafB', 'flower', 'leafC')); m.bush(-.74, .5, .09); m.bush(.42, -.08, .08); m.bush(-.36, .72, .08, ('leafB', 'white', 'leafC')); m.bush(-.1, .78, .07, ('leafB', 'flower', 'leafC')); m.bush(.86, .06, .07, ('leafB', 'yellow', 'leafC'))
    channels.conduit(m, f, TOWER)
    detail.basin(m, .2, .2, .74, .1, .062, .018)
    if f in (2, 4):
        detail.coil(m, .674, -.039, .017)
        detail.pail(m, .428, -.273, .018, 'lime2')
    if f in (3, 5): detail.ripple(m, .523, .51, .066)
    if f == 5:
        for side in 'flrb':
            detail.frieze(m, TOWER, side, .02, .7, .837, .024, 'hallR')
        detail.pipe(m, -.563, .33, .061, .913)
    else: detail.moss(m, -.47, -.322, .058)

# ==== The temple of Ceres, 4 x 4. temple = the stage is finished, templew = that stage under work ====
PX0, PY0, PX1, PY1 = POD = (-1.32, -.92, 1.32, 1.7); PH = .44; TOP = 1.42 # platform, its height, the top of the columns
CELLA = (-1.2, .28, 1.2, 1.6); COLS = [(x, y) for y in (-.76, -.24) for x in (-1.1, -.4, .4, 1.1)]; RISE = .54; OVER = .3; FRONT = .15
def precinct(m, stage, work=False):
    m.ground(4, 'turf', .08, .014, .04)
    if stage > 1 or work: m.prism([(-1.72, -1.5), (1.66, -1.56), (1.8, .1), (1.7, 1.88), (-1.66, 1.9), (-1.78, .2)], 0, .018, 'earth' if stage < 5 or work else 'pave')
    m.box(-.42, -1.96, 0, .42, -1.3, .022, 'gravel' if stage < 4 or work else 'pave')
    P = [(-1.86, -1.86), (-.6, -1.88), (.6, -1.88), (1.86, -1.86), (1.88, 0), (1.86, 1.86), (0, 1.9), (-1.86, 1.86), (-1.88, 0)]
    for i, (x, y) in enumerate(P): # boundary stones, with ropes and garlands between them
        m.box(x - .04, y - .04, 0, x + .04, y + .04, .2, 'stone'); m.dome(x, y, .2, .045, 'stone', .8, 8)
        X, Y = P[(i + 1) % len(P)]
        if i == 1: continue # the way in
        if stage == 1 and not work: k = max(2, round(math.hypot(X - x, Y - y) / .62)); [swag(m, (x + (X - x) * j / k, y + (Y - y) * j / k, .19), (x + (X - x) * (j + 1) / k, y + (Y - y) * (j + 1) / k, .19), .07, 8) for j in range(k)]; [m.rod((x + (X - x) * j / k, y + (Y - y) * j / k, 0), (x + (X - x) * j / k, y + (Y - y) * j / k, .22), .013, None, 'woodL', 5) for j in range(1, k)]
        else: m.rod((x, y, .17), (X, Y, .17), .008, None, 'rope', 4)
    for x in (-1.68, 1.68): m.cypress(x, -1.62, .4 + stage * .13, .07 + stage * .006) # they grow while you build
    trade.precinct(m, stage, work, P)
def altar(m, lit=True, dressed=True, y=-1.6):
    m.box(-.2, y - .13, 0, .2, y + .13, .05, 'stone'); m.box(-.16, y - .1, .05, .16, y + .1, .24, 'marble' if lit else 'stone'); m.box(-.19, y - .125, .24, .19, y + .125, .28, 'trim')
    for s in (-1, 1): m.rod((s * .16, y - .12, .295), (s * .16, y + .12, .295), .022, None, 'marble', 7)
    if lit: m.box(-.1, y - .07, .28, .1, y + .07, .295, 'soot'); m.turn(0, y, .29, [(.05, 0), (.055, .04), (.025, .09), (.003, .15)], 'fire', 8)
    if dressed: swag(m, (-.17, y - .115, .22), (.17, y - .115, .22), .06, 7); swag(m, (.175, y - .1, .22), (.175, y + .1, .22), .05, 4); swag(m, (-.175, y - .1, .22), (-.175, y + .1, .22), .05, 4)
def platform(m):
    m.box(*POD[:2], 0, *POD[2:], PH-.024, 'tufa'); o = .05
    m.box(PX0 - o, PY0 - o, 0, PX1 + o, PY1 + o, .07, 'stone'); m.box(PX0 - o * .5, PY0 - o * .5, .07, PX1 + o * .5, PY1 + o * .5, .1, 'trim'); m.box(PX0 - o, PY0 - o, PH - .06, PX1 + o, PY1 + o, PH, 'trim'); m.box(PX0 + .03, PY0 + .03, PH, PX1 - .03, PY1 - .03, PH + .008, 'pave'); stairs(m)
    for side in 'frbl':
        for k in range(2):
            for i in range(8):
                u = .15+i*.318+.136*k
                m.on(POD, side, u, u+.014, .1+k*.14, .24+k*.14, 0, .004, 'tufaD')
    detail.moss(m, 1.335, 1.735, .079)
    detail.chip(m, -1.132, PY0-.05, PH, .061)
def stairs(m, n=7, upto=7):
    for i in range(upto): d = .56 * (1 - i / n); m.box(-.82, PY0 - d, 0, .82, PY0, PH * (i + 1) / n, 'stone' if i % 2 else 'marble')
    for s in (-1, 1): m.box(s * .82, PY0 - .58, 0, s * 1.02, PY0, PH * min(1, upto / n) - .02, 'tufa'); m.box(s * .8, PY0 - .61, PH * min(1, upto / n) - .03, s * 1.04, PY0, PH * min(1, upto / n) + .015, 'trim')
    for i in range(upto):
        y, h = PY0-.56*(1-i/n), PH*(i+1)/n
        m.box(-.798, y-.009, h-.036, .798, y+.01, h-.016, 'travB')
        m.box(-.798, y-.023, h-.016, .798, y+.012, h+.001, 'travL')
        detail.sill(m, 0, y, h, .79, .068)
        for x in (-.727, -.204, .24, .664):
            a = x+.046*(i%2)
            m.box(a, y-.003, h-.057, a+.011, y+.068, h+.003, 'travB')
def column(m, x, y, paint, h=1.0):
    z0 = PH; H = (TOP - z0) * h; r = .078; m.box(x - .11, y - .11, z0, x + .11, y + .11, z0 + .03, 'trim'); m.cyl(x, y, z0 + .03, z0 + .07, .1, None, 'trim', 12)
    if h < 1: k = max(1, round(H / .16)); [m.cyl(x, y, z0 + .07 + i * .16, z0 + .07 + i * .16 + .155, r, None, 'stucco' if i % 2 else 'trim', 12) for i in range(k)]; return
    red = z0 + .07 + H * .3
    if paint: m.cyl(x, y, z0 + .07, red, r + .003, r, 'paintRed', 12); m.cyl(x, y, red, red + .018, r + .008, None, 'gold', 12)
    m.cyl(x, y, z0 + .07, TOP - .09, r, r * .8, 'stucco', 12); m.cyl(x, y, TOP - .12, TOP - .1, r * .95, None, 'teal' if paint else 'trim', 12); m.cyl(x, y, TOP - .09, TOP - .04, r * .85, r * 1.45, 'stucco', 12); m.box(x - .12, y - .12, TOP - .04, x + .12, y + .12, TOP, 'trim')
    for t in (.457, .705):
        m.cyl(x, y, z0+t, z0+t+.012, r*(1.025-.2*t), None, 'travB', 12)
def cella(m, paint):
    x0, y0, x1, y1 = CELLA; wall = 'lime' if paint else 'cream'; m.box(x0, y0, PH, x1, y1, TOP, wall); m.box(x0 - .02, y0 - .02, PH, x1 + .02, y1 + .02, PH + .06, 'stone')
    if paint: m.box(x0 - .012, y0 - .012, PH + .06, x1 + .012, y1 + .012, PH + .27, 'paintRed'); m.box(x0 - .018, y0 - .018, PH + .27, x1 + .018, y1 + .018, PH + .3, 'gold')
    for s, L in (('l', y1 - y0), ('r', y1 - y0), ('b', x1 - x0)): # flat columns break the long walls
        k = 4 if s != 'b' else 5
        for i in range(k):
            u = .07 + (L - .14) * i / (k - 1); m.on(CELLA, s, u - .055, u + .055, PH + .06, TOP, .0, .03, 'stucco'); m.on(CELLA, s, u - .075, u + .075, TOP - .06, TOP, .0, .045, 'trim')
            if paint: m.on(CELLA, s, u - .057, u + .057, PH + .06, PH + .27, .0, .034, 'paintRed')
            if paint and i < k - 1: a = u + .1; b = u + (L - .14) / (k - 1) - .1; m.on(CELLA, s, a, b, PH + .38, TOP - .1, 0, .008, 'gold'); m.on(CELLA, s, a + .025, b - .025, PH + .405, TOP - .125, 0, .014, ('teal', 'ochre')[i % 2]) # painted fields
    for u, w, h in ((.4, .3, .58), (1.2, .4, .7), (2.0, .3, .58)): # three doors: Ceres, Liber, Libera
        c = 'paintRed' if paint else 'woodL'; m.on(CELLA, 'f', u - w / 2 - .06, u + w / 2 + .06, PH, PH + h + .07, 0, .025, c); m.on(CELLA, 'f', u - w / 2 - .09, u + w / 2 + .09, PH + h + .07, PH + h + .11, 0, .05, 'gold' if paint else 'woodL'); m.on(CELLA, 'f', u - w / 2, u + w / 2, PH, PH + h, .02, .03, 'dark')
        # Deep door heads leave room for the open shutters and the sacred lamp.
        m.on(CELLA, 'f', u-w/2, u+w/2, PH+h-.05, PH+h, .028, .077, 'dark')
        m.on(CELLA, 'f', u-w/2-.068, u+w/2+.068, PH+h, PH+h+.052, .023, .11, c)
        for edge in (u-w/2-.042, u+w/2):
            m.on(CELLA, 'f', edge, edge+.042, PH, PH+h, .024, .077, c)
        if paint and w > .35: # the middle door is open; the goddess stands in the lamp light
            m.box(x0 + u - .13, y0 - .034, PH + .02, x0 + u + .13, y0 - .03, PH + .5, 'fire'); m.turn(x0 + u, y0 - .07, PH + .02, [(.075, 0), (.06, .12), (.07, .26), (.025, .33)], 'gold', 9); m.ball(x0 + u, y0 - .07, PH + .4, .05, 'gold', 1.1, 8)
            for s in (-1, 1): m.box(x0 + u + s * .2, y0 - .22, PH, x0 + u + s * .23, y0 - .03, PH + h, 'teal')
        else: m.on(CELLA, 'f', u - w / 2 + .015, u - .01, PH, PH + h - .02, .03, .04, 'teal' if paint else 'wood'); m.on(CELLA, 'f', u + .01, u + w / 2 - .015, PH, PH + h - .02, .03, .04, 'teal' if paint else 'wood')
    for side in 'frbl':
        length = x1-x0 if side in 'fb' else y1-y0
        detail.frieze(m, CELLA, side, .013, length-.013, TOP-.118, .034,
                      'teal' if paint else 'travB', 'gold' if paint else 'travL')
    for x in (-.8, .8):
        for h in (.551, .916):
            for d in (-1, 1):
                m.box(x+d*.059, .231, h, x+d*.14, .245, h+.024, 'verdigris' if paint else 'iron')
def beams(m, paint): # wide wooden beams over columns and walls, in the end with painted clay plates
    z0, z1 = TOP, TOP + .12; w = 'wood'; m.box(-1.24, -.86, z0, 1.24, -.66, z1, w); m.box(-1.24, -.32, z0, 1.24, -.16, z1 - .01, w); m.box(-1.24, 1.44, z0, 1.24, 1.64, z1, w)
    for x in (-1.1, 1.1): m.box(x - .12, -1.04, z0 + .02, x + .12, 1.78, z1 + .02, w)
    for x in (-.4, .4): m.box(x - .07, -1.03, z0 + .03, x + .07, .3, z1 + .02, w)
    if not paint: return
    B = (-1.24, -.86, 1.24, 1.64)
    for s, L in (('f', 2.48), ('b', 2.48), ('l', 2.5), ('r', 2.5)):
        n = 26; d = .012 if s in 'fb' else .0
        for i in range(n): a = i * L / n; m.on(B, s, a, a + L / n, z0 + .01, z1, d, d + .014, ('paintRed', 'stucco')[i % 2]); m.on(B, s, a + L / n * .3, a + L / n * .7, z0 + .04, z1 - .03, d + .01, d + .02, ('stucco', 'teal')[i % 2])
def roof(m, paint):
    z = TOP + .14; dz = RISE * OVER / 1.3; e = 1.3 + OVER; y0, y1 = -.94 - FRONT, 1.68 + FRONT; k = 22; top = z + RISE # deep at the sides, less in front, so that the gable shows
    for y in (-.94, 1.68): m.add([(-1.3, y, z), (1.3, y, z), (0, y, top)], [(0, 1, 2)], 'stucco' if paint else 'woodL')
    m.tiles = ('tileA', 'tileA', 'tileC', 'tileB', 'tileC') if paint else ('tileA', 'tileA', 'tileB', 'tileC')
    m.slope((-e, y1, z - dz), (-e, y0, z - dz), (0, y0, top), (0, y1, top))
    m.slope((e, y0, z - dz), (e, y1, z - dz), (0, y1, top), (0, y0, top))
    m.ridge((0, y0, top+.009), (0, y1, top+.009))
    for y in (y0, y1): # the raking edge
        for s in (-1, 1):
            for i in range(k):
                a, b = i / k, (i + 1) / k; q = lambda t: (s * e * (1 - t), y, z - dz + (RISE + dz) * t - .005); m.rod(q(a), q(b), .038, None, ('paintRed', 'stucco')[i % 2] if paint else 'terra', 6)
    for y, d in ((-.95, -1), (1.69, 1)): # the open gable shows the wood, later a painted scene
        m.box(-1.3, y - .02, z - .02, 1.3, y + .02, z + .03, 'gold' if paint else 'wood')
        if paint:
            for i, (x, h, c, q) in enumerate(((-.62, .62, 'teal', 'gold'), (-.32, .85, 'paintRed', 'stucco'), (0, 1.12, 'gold', 'paintRed'), (.32, .85, 'teal', 'stucco'), (.62, .62, 'paintRed', 'gold'))): figure(m, x, y + d * .06, z + .03, h, c, q)
            for s in (-1, 1): m.ball(s * .9, y + d * .04, z + .08, .055, 'terra', .8, 7)
    n = 17
    for s in (-1, 1): # clay faces along the eaves
        for i in range(n): y = y0 + .06 + i * (y1 - y0 - .12) / (n - 1); m.rod((s * (e + .0), y, z - dz + .035), (s * (e + .028), y, z - dz + .035), .052, .046, ('paintRed' if i % 2 else 'teal') if paint else 'terra', 8); m.ball(s * (e + .03), y, z - dz + .035, .026, 'stucco' if paint else 'terra', 1, 6)
def ridge_figures(m, some=9):
    z = TOP + .14 + RISE + .03; F = ((-1.02, 1.85, 'paintRed', 'stucco', 'fire'), (-.35, 1.35, 'teal', 'gold', None), (.36, 1.35, 'stucco', 'paintRed', 'wheat'), (1.06, 1.35, 'gold', 'teal', None), (1.76, 1.7, 'paintRed', 'gold', 'fire'))
    for y, k, a, b, h in F[:some]: figure(m, 0, y, z, k, a, b, h)
    if some < 5: return
    zc = TOP + .14 - RISE * OVER / 1.3
    for s in (-1, 1): # leaves of clay on the four corners
        for y in (-1.06, 1.8):
            m.box(s * 1.52 - .05, y - .05, zc + .02, s * 1.52 + .05, y + .05, zc + .08, 'terra')
            for g in (-.9, -.45, 0, .45, .9): m.rod((s * 1.52, y, zc + .08), (s * 1.52 + math.sin(g) * .15, y, zc + .1 + math.cos(g) * .2), .026, .016, ('paintRed', 'gold', 'teal')[round(abs(g) * 2.2) % 3], 5)
def brazier(m, x, y, z): m.cyl(x, y, z, z + .12, .025, .02, 'bronze', 7); m.turn(x, y, z + .12, [(.03, 0), (.065, .045), (.05, .045)], 'bronze', 9); m.turn(x, y, z + .155, [(.045, 0), (.045, .03), (.003, .1)], 'fire', 7)

def temple(m, f, v):
    precinct(m, f)
    if f < 5: stages.temple(m, f, False, PH, TOP, COLS)
    if f == 1:
        altar(m); x0, y0, x1, y1 = POD # the place of the temple is cut in the grass
        for a, b, c, d in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
            m.box(min(a, c) - .035, min(b, d) - .035, 0, max(a, c) + .035, max(b, d) + .035, .02, 'dig'); m.rod((a, b, 0), (a, b, .24), .02, None, 'woodN', 6); m.rod((a, b, .18), (c, d, .18), .008, None, 'white', 4)
        m.leaves(.55, 1.0, .72, .36, ('oliveB', 'oliveA', 'oliveL'), .8, 260, .05); m.leaves(.32, .85, .58, .22, ('oliveB', 'oliveA', 'oliveL'), .8, 120, .05); m.rod((.45, .95, 0), (.5, .97, .5), .05, .035, 'bark', 7); m.rod((.48, .95, .3), (.34, .87, .55), .03, .02, 'bark', 6) # the old olive
        for i in range(5): sheaf(m, -.62 + (i % 3) * .1, -1.45 + (i // 3) * .11, .95)
        m.jar(.36, -1.5, 0, 1.2); m.jar(.48, -1.44, 0, .95, 'samian')
        basket(m, .4, -1.66, 'bread', handles=False)
        m.bush(-1.1, .9, .09); m.bush(.9, -.3, .07, ('leafB', 'flower', 'leafC')); m.bush(-.7, 1.3, .08, ('leafB', 'white', 'leafC')); return
    platform(m); altar(m, True, f in (2, 5))
    if f == 2: # the places of the columns are marked; stone lies ready
        [m.box(x - .11, y - .11, PH, x + .11, y + .11, PH + .02, 'trim') for x, y in COLS]; [m.box(*p, 'trim') for p in ((-1.2, .28, PH, 1.2, .34, PH + .015), (-1.2, .34, PH, -1.14, 1.6, PH + .015), (1.14, .34, PH, 1.2, 1.6, PH + .015), (-1.2, 1.54, PH, 1.2, 1.6, PH + .015), (-.44, .34, PH, -.38, 1.54, PH + .015), (.38, .34, PH, .44, 1.54, PH + .015))]; swag(m, (-1.02, PY0 - .62, PH - .02), (-.82, PY0 - .62, PH - .02), .04, 5); swag(m, (.82, PY0 - .62, PH - .02), (1.02, PY0 - .62, PH - .02), .04, 5)
    if f >= 3: cella(m, f == 5); [column(m, x, y, f == 5) for x, y in COLS]; beams(m, f == 5)
    if f == 3: m.box(-1.16, .32, TOP, 1.16, 1.56, TOP + .03, 'dark'); [m.box(-1.2, y, TOP + .1, 1.2, y + .07, TOP + .16, 'woodN') for y in (.42, .72, 1.02, 1.32)]
    if f >= 4: roof(m, f == 5)
    if f < 5: return
    ridge_figures(m)
    for (a, b), (c, d) in zip(COLS[:3], COLS[1:4]): swag(m, (a + .08, b - .09, TOP - .13), (c - .08, d - .09, TOP - .13), .13, 11)
    for s in (-1, 1):
        brazier(m, s * .92, -1.36, PH); m.box(s * .82, -1.52, 0, s * 1.02, -1.51, PH - .06, 'tufa')
        m.box(s * 1.52, -1.1, 0, s * 1.72, 1.35, .03, 'dig')
        for i in range(5): m.bush(s * 1.62, -.95 + i * .52, .1, ('leafB', ('flower', 'yellow', 'white')[i % 3], 'leafC')) # beds along the sides
        m.cypress(s * 1.72, 1.74, .95, .095)
    for i in range(6): sheaf(m, -.5 + (i % 3) * .09, -1.75 + (i // 3) * .1, .9)
    m.jar(.36, -1.7, 0, 1.2); m.jar(.47, -1.64, 0, 1, 'samian'); basket(m, .42, -1.8, 'bread', 1.1)
    life.temple(m, PH, TOP, RISE)

def templew(m, f, v):
    precinct(m, f, True)
    stages.temple(m, f, True, PH, TOP, COLS)
    if f == 1:
        x0, y0, x1, y1 = POD
        for a, b, c, d in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1)): m.box(min(a, c) - .04, min(b, d) - .04, 0, max(a, c) + .04, max(b, d) + .04, .024, 'dig')
        for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)): m.rod((x, y, 0), (x, y, .3), .022, None, 'woodN', 6)
        m.rod((x0, y0, .22), (x1, y0, .22), .009, None, 'white', 4); m.rod((x1, y0, .22), (x1, y1, .22), .009, None, 'white', 4); m.rod((x0, y0, .22), (x0, y1, .22), .009, None, 'white', 4)
        m.box(-.2, -1.73, 0, .2, -1.47, .05, 'stone'); m.box(-.16, -1.7, .05, .02, -1.5, .16, 'marble'); blocks(m, .38, -1.62, (2, 1), 'marble', (.17, .15, .11)) # the altar begins
        m.rod((-.2, .1, 0), (-.2, .1, .62), .016, None, 'woodL', 6); m.rod((-.38, .1, .62), (-.02, .1, .62), .011, None, 'bronze', 5); m.rod((-.2, -.08, .62), (-.2, .28, .62), .011, None, 'bronze', 5) # the groma, to measure right angles
        for a, b in ((-.38, .1), (-.02, .1), (-.2, -.08), (-.2, .28)): m.rod((a, b, .62), (a, b, .4), .005, None, 'rope', 4); m.ball(a, b, .39, .018, 'bronze', 1.4, 6)
        m.leaves(.55, 1.0, .72, .36, ('oliveB', 'oliveA', 'oliveL'), .8, 260, .05); m.leaves(.32, .85, .58, .22, ('oliveB', 'oliveA', 'oliveL'), .8, 120, .05); m.rod((.45, .95, 0), (.5, .97, .5), .05, .035, 'bark', 7); m.rod((.48, .95, .3), (.34, .87, .55), .03, .02, 'bark', 6)
        heap(m, -.95, 1.25, .28, .2); heap(m, -1.6, .7, .2, .14, 'dig'); spade(m, -.9, 1.0); spade(m, 1.15, -.55); basket(m, -.62, 1.2); basket(m, 1.0, -.4, 'dig'); basket(m, .9, -.62); stones(m, .75, -.3, .2, 20); logs(m, -1.1, -.6, .6, 7); m.at(-1.0, .3)
        for s in (-1, 1): m.add([(s * .26, -.3, 0), (s * .26, .3, 0), (0, .3, .42), (0, -.3, .42)], [(0, 1, 2, 3)], 'canvas'); m.rod((s * .26, -.3, 0), (0, -.3, .45), .013, None, 'woodD', 5); m.rod((s * .26, .3, 0), (0, .3, .45), .013, None, 'woodD', 5)
        m.add([(-.26, .3, 0), (.26, .3, 0), (0, .3, .42)], [(0, 1, 2)], 'canvasD'); m.at(); return
    if f == 2: # stone round a core of earth; the back is higher than the front
        altar(m, False, False); x0, y0, x1, y1 = POD; m.box(x0 - .05, y0 - .05, 0, x1 + .05, y1 + .05, .07, 'stone'); m.box(x0 + .2, y0 + .2, 0, x1 - .2, y1 - .2, .17, 'soil'); m.box(x0 + .2, .5, 0, x1 - .2, y1 - .2, .32, 'soil')
        s = .22; rows = lambda y: 3 if y > .55 else 2 if y > -.35 else 1
        for side in range(4):
            along = (x1 - x0) if side in (0, 2) else (y1 - y0) - 2 * s; n = round(along / .24)
            for i in range(n):
                a = i * along / n; b = (i + .94) * along / n; box = {0: (x0 + a, y0, x0 + b, y0 + s), 2: (x0 + a, y1 - s, x0 + b, y1), 1: (x1 - s, y0 + s + a, x1, y0 + s + b), 3: (x0, y0 + s + a, x0 + s, y0 + s + b)}[side]; mid = (box[1] + box[3]) / 2
                k = max(1, rows(mid) - (1 if (i * 7 + side) % 5 == 0 else 0)) if side != 0 else (1 if abs(box[0] + .12) > .6 else 0)
                for c in range(k): m.box(box[0], box[1], .07 + c * .12, box[2], box[3], .07 + (c + .95) * .12, 'tufa' if (i + c) % 4 else 'stone')
        m.add([(-.4, -1.45, 0), (.4, -1.45, 0), (.4, -.6, .19), (-.4, -.6, .19), (-.4, -.6, 0), (.4, -.6, 0)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)], 'earth') # the ramp
        for i in range(5): m.box(-.36, -1.36 + i * .16, .02 + i * .036, .36, -1.3 + i * .16, .035 + i * .036, 'woodN')
        for i in range(3): m.rod((-.3, -.98 + i * .13, .15 + i * .028), (.3, -.98 + i * .13, .15 + i * .028), .025, None, 'woodL', 7)
        m.box(-.18, -1.0, .19, .2, -.7, .34, 'tufa'); m.rod((-.12, -1.0, .27), (-.3, -1.4, .1), .007, None, 'rope', 4)
        for p in ((-1.12, .28, 1.12, .4), (-.47, .4, -.36, 1.48), (.36, .4, .47, 1.48), (-1.12, -.32, 1.12, -.2)): rough_wall(m, *p, .36 if p[1] > 0 else .22, 'tufaD', .1, .2, .03) # walls in the earth will carry the temple
        crane(m, -1.72, .2, (-.95, .1, 1.4), .24, 'tufa', .55, ((-1.88, 1.2), (-1.88, -.9))); blocks(m, -1.15, -1.45, (3, 2, 1), 'tufa'); blocks(m, .72, -1.42, (3, 2), 'tufa'); blocks(m, 1.5, .1, (1, 1), 'tufa'); basket(m, .3, .7); basket(m, .5, .55); heap(m, .75, .9, .26, .5, 'soil'); heap(m, -.1, .9, .2, .42, 'dig'); heap(m, .6, -.55, .22, .3, 'soil'); logs(m, -1.0, .02, .5, 3); spade(m, .2, .3, .17); stones(m, -.6, -.2, .22, 16); logs(m, -1.9, 1.0, .3, 5, 'y'); lime_pit(m, 1.6, 1.4, .16, .12); return
    altar(m, False, False)
    if f == 3:
        platform(m); C = CELLA; x0, y0, x1, y1 = C; m.at(0, 0, PH - .0)
        for a, b, c, d, cl in ((x0, y0, -.98, y0 + .14, 0), (-.62, y0, -.24, y0 + .14, 0), (.24, y0, .62, y0 + .14, 0), (.98, y0, x1, y0 + .14, 0), (x0, y0 + .14, x0 + .14, y1 - .14, .16), (x1 - .14, y0 + .14, x1, y1 - .14, .12), (x0, y1 - .14, x1, y1, -.08), (-.47, y0 + .14, -.36, y1 - .14, .1), (.36, y0 + .14, .47, y1 - .14, .1)): rough_wall(m, a, b, c, d, .56, 'rawbrick', .1, .17, cl)
        scaffold(m, (x0, y0 + .1, x1, y1), [.3, .62], .92, .12, .42, 'rbl', have='rblf', cloth=(('r', .5, 1.15, .34, .86, 'canvas'), ('b', 1.3, 2.1, .3, .8, 'linen')))
        ladder(m, (-1.0, -.2, 0), (-1.0, .22, .7)); bricks(m, -.2, -.05, 3, 3, 5); basket(m, .3, .02, 'lime2'); m.at()
        for (x, y), h in zip(COLS, (1, 1, .46, .3, .8, 1, .62, .8)): column(m, x, y, False, h)
        for x, y in (COLS[2], COLS[6]): # a small frame round a column that grows
            for a in (-.17, .17):
                for b in (-.17, .17): m.rod((x + a, y + b, PH), (x + a, y + b, 1.5), .014, None, 'pole', 5)
            for z in (.95, 1.3): [m.rod((x - .2, y + b, z), (x + .2, y + b, z), .01, None, 'pole', 5) for b in (-.17, .17)]; [m.rod((x + a, y - .2, z), (x + a, y + .2, z), .01, None, 'pole', 5) for a in (-.17, .17)]
            m.box(x - .17, y - .17, .95, x + .17, y - .09, .965, 'woodN')
        crane(m, -1.74, .05, (-1.05, -.42, 2.1), .3, 'stucco', .6, ((-1.88, .9), (-1.88, -1.2))); m.rod((-1.7, -1.1, .075), (-1.7, -.6, .075), .075, None, 'stucco', 10); m.rod((-1.53, -1.12, .075), (-1.53, -.62, .075), .075, None, 'stucco', 10); m.rod((-1.61, -1.1, .2), (-1.61, -.6, .2), .075, None, 'trim', 10)
        bricks(m, 1.5, -.6, 3, 5, 6); logs(m, 1.46, .3, .7, 7, 'y'); lime_pit(m, .7, -1.68, .17, .12); trestle(m, -1.2, -1.66, .4); blocks(m, 1.45, 1.3, (2, 1), 'tufa'); basket(m, .42, -1.45); return
    platform(m); cella(m, False); [column(m, x, y, False) for x, y in COLS]; beams(m, False)
    if f == 4: # the wood of the roof, and tiles from one side
        z = TOP + .14; e = 1.3 + OVER; y0, y1 = -1.09, 1.83; dz = RISE * OVER / 1.3; top = z + RISE; q = lambda s, t: (s * e * (1 - t), z - dz + (RISE + dz) * t)
        m.rod((0, y0, top), (0, y1, top), .035, None, 'woodN', 6); n = 15
        for s in (-1, 1):
            for t in (.02, .34, .67): x, h = q(s, t); m.rod((x, y0, h - .02), (x, y1, h - .02), .022, None, 'wood', 5)
            for i in range(n): y = y0 + .03 + i * (y1 - y0 - .06) / (n - 1); m.rod((q(s, 0)[0], y, q(s, 0)[1]), (0, y, top), .022, None, 'woodN', 5)
        for y in (-.92, .3, 1.64): m.rod((-1.3, y, z), (1.3, y, z), .03, None, 'woodN', 5); m.rod((0, y, z), (0, y, top), .025, None, 'woodN', 5); [m.rod((s * .62, y, z), (s * .62, y, z + RISE * .5), .02, None, 'woodN', 5) for s in (-1, 1)]
        zt = .03; k = .62; x, h = q(-1, k); m.slope((-e, y1, z - dz + zt), (-e, .2, z - dz + zt), (0, .55, top + zt), (0, y1, top + zt)); m.slope((-e, .2, z - dz + zt), (-e, -.7, z - dz + zt), (q(-1, .4)[0], -.7, q(-1, .4)[1] + zt), (q(-1, .4)[0], .2, q(-1, .4)[1] + zt)) # not everywhere to the top
        m.slope((e, 1.1, z - dz + zt), (e, y1, z - dz + zt), (q(1, .42)[0], y1, q(1, .42)[1] + zt), (q(1, .42)[0], 1.1, q(1, .42)[1] + zt))
        scaffold(m, (-1.36, -.98, 1.36, 1.74), [.62, 1.2], 1.6, .32, .55, 'rl', have='frbl', braces=False, cloth=(('r', 1.5, 2.6, .66, 1.16, 'linen'), ('l', .2, 1.0, .66, 1.16, 'canvas')))
        crane(m, -1.5, -1.52, (-.62, -1.2, 2.6), .28, 'woodN', .5, ((-1.9, -1.0), (-1.9, -1.86), (-1.0, -1.88))); ladder(m, (-1.88, .1, 0), (-1.72, .1, 1.36)); [tiles(m, .62 + i * .3, -1.62, 6, ('tileA', 'tileC')[i % 2]) for i in range(3)]; tiles(m, 1.2, -1.36, 5); logs(m, .5, -1.86, .5, 5); trestle(m, 1.15, -1.8, .4); return
    # 5: painters and the last figures
    beams(m, True); roof(m, False); ridge_figures(m, 3); x0, y0, x1, y1 = POD
    for (x, y) in COLS[:2]: column(m, x, y, True)
    scaffold(m, (x0 + .1, PY0 + .1, x1 - .1, y1 - .1), [.62, 1.12], 1.72, .36, .5, 'r', have='rfb', braces=False, cloth=(('r', .1, .9, .7, 1.4, 'linen'), ('r', 1.5, 2.2, .3, 1.0, 'canvas'))); scaffold(m, (.15, -.92, 1.2, -.9), [.86, 1.3], 2.0, .16, .4, 'f', have='rl', braces=False, cloth=(('f', .55, 1.1, .9, 1.62, 'linen'),))
    ladder(m, (.5, -1.56, .0), (.5, -1.12, 1.0)); crane(m, -1.5, -1.52, (-.72, -1.3, 2.75), .28, 'terra', .4, ((-1.9, -1.0), (-1.9, -1.86), (-1.0, -1.88)))
    figure(m, -.42, -1.72, 0, 1.3, 'terra', 'terra'); figure(m, .36, -1.75, 0, 1.2, 'gold', 'teal'); m.box(-.55, -1.62, 0, -.3, -1.5, .08, 'woodN')
    for i, c in enumerate(('paintRed', 'teal', 'gold', 'stucco')): m.turn(.62 + i * .12, -1.72 + (i % 2) * .08, 0, [(.035, 0), (.05, .07), (.04, .075)], 'clay', 8); m.cyl(.62 + i * .12, -1.72 + (i % 2) * .08, .07, .08, .038, None, c, 8)
    trestle(m, -1.62, .1, .3); logs(m, -1.86, .7, .6, 6, 'y')

def templebay(m, f, v): # what stays for a moment when this stage is ready, see lastBay() in src/view/buildings.ts. Two ends of the scaffold, so that each side shows one
    m.r.seed(f + 7); temple(m, f, 0); m.cover(); m.r.seed(60 + f); x0, y0, x1, y1 = POD
    if f == 1: # the cord of one side
        for x in (x0, x1): [m.rod((x, y, 0), (x, y, .3), .022, None, 'woodN', 6) for y in (y0, y1)]; m.rod((x, y0, .22), (x, y1, .22), .009, None, 'white', 4)
    if f == 2: crane(m, -1.72, .2, (-.95, .1, 1.4), .24, 'tufa', .55, ((-1.88, 1.2), (-1.88, -.9)))
    if f > 2:
        top, levels = {3: (1.5, [.62, 1.12]), 4: (1.6, [.62, 1.2]), 5: (1.72, [.62, 1.12])}[f]
        scaffold(m, (x0, y0 + .1, x1, y0 + .95), levels, top, .3, .5, 'r', have='rfb', braces=False, cloth=(('r', .1, .55, .7, 1.1, 'linen'),))
        scaffold(m, (x0, y1 - .85, x1, y1), levels, top, .3, .5, 'l', have='lfb', braces=False)

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'templebay': (templebay, 4, [1, 2, 3, 4, 5], 1),
    'conduit': (conduit, 2, [1, 2, 3, 4, 5], 1),
    'temple': (temple, 4, [1, 2, 3, 4, 5], 1),
    'templew': (templew, 4, [1, 2, 3, 4, 5], 1),
}

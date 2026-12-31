# Homes from Bare (home0) to Comfortable (home3), and the empty plot. f = floors, v = variant.
# Each function fills a Model; the front looks to -y (to the street).
import math
from mathutils import Vector
from kit import F, S, Model
import roof_families
import sites # its earth and brick colours

S.update({'grape': ('#6d4660', '#53344a', 9, ''), 'rosePink': ('#d98b86', '#c26a68', 9, ''), 'lawn': ('#87985a', '#74864c', 12, '')})

TONES = (('tileA', 'tileA', 'tileB', 'tileC'), ('tileC', 'tileC', 'tileA', 'tileD'), ('tileB', 'tileB', 'tileA', 'under')) # new, sunburnt and old roofs
def shell(m, R, z0, z1, wall, socle='red', band=None):
    x0, y0, x1, y1 = R; m.box(x0, y0, z0, x1, y1, z1, wall)
    if z0 < .05 and socle: m.box(x0 - .012, y0 - .012, 0, x1 + .012, y1 + .012, .13, socle)
    if band: m.box(x0 - .02, y0 - .02, z1 - .03, x1 + .02, y1 + .02, z1, band)

# ---- yards ----
def animal(m, x, y, rot, mat='furL', k=1, horns=True): # a goat, or a dog without horns; it looks to its own -y
    m.at(x, y, 0, rot); z = .13 * k; m.rod((0, .09 * k, z), (0, -.07 * k, z + .008), .042 * k, .038 * k, mat, 8); m.rod((0, -.06 * k, z + .02 * k), (0, -.115 * k, z + .075 * k), .024 * k, .02 * k, mat, 6); m.rod((0, -.105 * k, z + .08 * k), (0, -.165 * k, z + .055 * k), .024 * k, .014 * k, mat, 6)
    for a in (-.024, .024):
        for b in (-.06, .075): m.rod((a * k, b * k, z), (a * k, b * k, 0), .012 * k, .009 * k, mat, 5)
        if horns: m.rod((a * .5 * k, -.1 * k, z + .095 * k), (a * k, -.075 * k, z + .15 * k), .008 * k, .004, 'bark', 4)
        else: m.rod((a * .6 * k, -.1 * k, z + .09 * k), (a * k, -.095 * k, z + .125 * k), .011 * k, .005, mat, 4)
    m.rod((0, .085 * k, z + .01), (0, .12 * k, z + (.03 if horns else .07) * k), .01 * k, .005, mat, 4); m.at()
def hen(m, x, y, mat='white', rot=0): m.at(x, y, 0, rot); m.ball(0, 0, .042, .034, mat, .85, 7); m.rod((0, -.02, .05), (0, -.036, .085), .014, .011, mat, 5); m.ball(0, -.04, .095, .012, 'flower', 1, 5); m.rod((0, .02, .05), (0, .055, .085), .014, .005, mat, 4); m.at()
def fence(m, pts, h=.15, mat='woodL'):
    for (x, y), (X, Y) in zip(pts, pts[1:]):
        n = max(1, round(math.hypot(X - x, Y - y) / .17))
        for i in range(n + 1): a, b = x + (X - x) * i / n, y + (Y - y) * i / n; m.rod((a, b, 0), (a, b, h + m.r.uniform(0, .03)), .014, None, 'wood', 5)
        for z in (.4, .8): m.rod((x, y, h * z), (X, Y, h * z), .011, None, mat, 5)
def beds(m, x0, y0, x1, y1, rows=3): # vegetables in rows
    m.box(x0, y0, 0, x1, y1, .022, 'dig'); w = (y1 - y0) / rows
    for i in range(rows):
        y = y0 + (i + .5) * w; n = round((x1 - x0) / .062); m.box(x0 + .02, y - w * .28, .02, x1 - .02, y + w * .28, .035, 'soil')
        for k in range(n): m.ball(x0 + .035 + k * .062, y, .05, (.034, .026, .03)[i % 3], ('leafC', 'leafB', 'leafA')[i % 3], (.8, 1.5, .9)[i % 3], 6)
def climber(m, R, side, u, w, z0, z1, n=130, flower=None, mats=('leafB', 'leafA', 'leafC')): # leaves that climb on a wall, thinner to the top
    width = R[2] - R[0] if side in 'fb' else R[3] - R[1]
    corner = getattr(m, 'home_detail', None) == 'home2s'
    for i in range(n):
        t = m.r.random() ** 1.35; a = u + m.r.gauss(0, .5) * w * (.62 + .38 * math.sin(t * 7 + u * 9)) * (1 - t * .45); z = z0 + (z1 - z0) * t; k = m.r.uniform(.011, .02); c = flower if flower and i % 5 == 0 else m.r.choice(mats); d = .03 if c != flower else .043
        # A second rose covers the other face. Turn stray shoots back onto
        # this wall without changing the random sequence of the garden.
        if corner:
            a = min(width-k, max(k, a))
        m.on(R, side, a - k, a + k, z - k, z + k, .004, d + m.r.random() * .015, c)
    m.on(R, side, u - .009, u + .009, 0, z0 + (z1 - z0) * .5, 0, .015, 'bark')
def statue(m, x, y, z=0, mat='marble', k=1, arm=1): # a robed figure on a block
    m.box(x - .065 * k, y - .065 * k, z, x + .065 * k, y + .065 * k, z + .13 * k, 'stone'); m.box(x - .08 * k, y - .08 * k, z + .13 * k, x + .08 * k, y + .08 * k, z + .155 * k, 'trim'); z += .155 * k
    m.turn(x, y, z, [(.05 * k, 0), (.042 * k, .1 * k), (.05 * k, .17 * k), (.052 * k, .21 * k), (.018 * k, .235 * k)], mat, 9); m.ball(x, y, z + .27 * k, .032 * k, mat, 1.15, 8)
    m.rod((x + .045 * k * arm, y, z + .205 * k), (x + .1 * k * arm, y - .03 * k, z + .3 * k), .015 * k, None, mat, 5); m.rod((x - .048 * k * arm, y, z + .2 * k), (x - .055 * k * arm, y - .03 * k, z + .1 * k), .015 * k, None, mat, 5)

# ---- Bare: a round hut of twigs and clay under thick thatch ----
def home0(m, f, v):
    m.ground(2, 'earth', .14); h = .36; cx, cy, rx, ry, ridge, top = [(-.1, -.1, .58, .42, .36, .84), (.08, -.08, .47, .45, .05, .92), (-.12, .0, .42, .58, .36, .84)][v]; along_y = ry > rx
    def edge(kx, ky, n=20): # a rounded block, seen from above
        q = lambda c: math.copysign(abs(c) ** (.62 if v != 1 else .85), c); return [(cx + kx * q(math.cos(i * 2 * math.pi / n)), cy + ky * q(math.sin(i * 2 * math.pi / n))) for i in range(n)]
    m.prism(edge(rx - .06, ry - .06), 0, h, 'daub')
    for x, y in edge(rx - .055, ry - .055, 14): m.rod((x, y, 0), (x, y, h), .014, None, 'woodD', 5)
    LAYERS = 8; z0 = h - .07; o = .09; n = 44
    def ring(t, out): return edge((rx + o) * (1 - t) + (0 if along_y else ridge) * t + out, (ry + o) * (1 - t) + (ridge if along_y else 0) * t + out, n)
    for i in range(LAYERS): # each layer of straw lies over the one below; its edge is not cut straight
        a, b = i / LAYERS, min(1, (i + 1.5) / LAYERS); za, zb = z0 + (top - z0) * a, z0 + (top - z0) * b; low, mid, up = ring(a, .0), ring(a, .012), ring(b, .0); cut = [m.r.uniform(-.035, .0) for _ in range(n)]
        for j in range(n): # one bundle
            k = (j + 1) % n; m.add([(*low[j], za - .01 + cut[j]), (*low[k], za - .01 + cut[j]), (*mid[k], za + .026), (*mid[j], za + .026), (*up[k], zb + .012), (*up[j], zb + .012)], [(0, 1, 2, 3), (3, 2, 4, 5)], 'reedD' if m.r.random() < (.5 if i in (0, 3, 6) else .22) else 'reed')
    P = lambda t, s, z: (cx + s, cy + t, z) if along_y else (cx + t, cy + s, z)
    m.rod(P(-ridge - .06, 0, top + .01), P(ridge + .06, 0, top + .01), .035, None, 'reedD', 6)
    for i in range(4 if ridge > .1 else 2): # crossed poles hold the ridge down
        t = -ridge + i * 2 * ridge / 3 if ridge > .1 else (i - .5) * .06
        for s in (-1, 1): m.rod(P(t, s * .13, top - .1), P(t + .015, -s * .075, top + .1), .014, .01, 'woodD', 5)
    y = cy - ry + .05; m.box(cx - .11, y - .035, 0, cx + .11, y + .1, .33, 'woodD'); m.box(cx - .085, y - .042, 0, cx + .085, y, .3, 'dark'); m.box(cx + .02, y - .05, 0, cx + .09, y - .035, .28, 'sack') # a cloth for a door
    X = .8 if v != 1 else -.72; e = 1 if v != 1 else -1; fence(m, [(X, -.8), (X, .8), (X - e * .55, .82)])
    for i in range(7): m.rod((X - e * .26, .38 + (i % 4) * .05, .03 + (i // 4) * .045), (X - e * .06, .38 + (i % 4) * .05, .03 + (i // 4) * .045), .024, None, 'bark', 6)
    m.jar(X - e * .14, -.62, 0, 1.3); m.jar(X - e * .1, -.48, 0, .9); hen(m, X - e * .22, -.1, 'sack', 1); hen(m, -.62 * e, -.82, 'white', 2.2)
    if v == 1: # washing, at one of the three huts only
        a, b = -.28, .72; m.rod((a, .8, 0), (a, .8, .42), .012, None, 'woodD', 5); m.rod((b, .8, 0), (b, .8, .42), .012, None, 'woodD', 5); m.rod((a, .8, .4), (b, .8, .4), .006, None, 'woodD', 4)
        for i, c in enumerate(('white', 'sack', 'blue')): m.box(a + .14 + i * .27, .795, .2, a + .34 + i * .27, .8, .4, c)
    elif v == 0: m.bush(-.62, .7, .1); m.bush(-.42, .76, .07)
    else: # a bed with cabbages
        m.box(-.78, .66, 0, -.2, .86, .03, 'soil')
        for i in range(5): m.bush(-.71 + i * .11, .76, .04, ('sprout', 'sproutL', 'sproutL'))

# ---- Plain: mud brick on a stone foot under a low gable of tiles ----
def home1(m, f, v, settled=False):
    m.ground(2, 'earth', .1); m.tiles = TONES[v]; wall = ('cream', 'mud', 'rawbrick')[v]; shut = 'wood'
    R = [(-.74, -.7, .38, .28), (-.38, -.7, .74, .28), (-.74, -.7, .28, .42)][v]; x0, y0, x1, y1 = R; w = x1 - x0; d = y1 - y0; H = f * F; e = -1 if v == 1 else 1; paint = ('blue', 'wine', 'green')[v]
    shell(m, R, 0, H, wall, None); m.box(x0 - .02, y0 - .02, 0, x1 + .02, y1 + .02, .1, 'rubble')
    m.door(R, 'f', w * .34, .19, .32, paint if settled else 'wood', 'white' if settled else 'woodL'); m.window(R, 'f', w * .75, .17, .13, .13, paint if settled else shut, 'woodL'); m.window(R, 'r', d * .3, .17, .11, .13, shut, 'woodL'); m.window(R, 'l', d * .6, .17, .11, .13, shut, 'woodL'); m.window(R, 'b', w * .3, .17, .11, .13, shut, 'woodL'); m.door(R, 'b', w * .72, .16, .3, paint if settled else 'woodD', 'woodL')
    for k in range(1, f):
        z = k * F; m.box(x0 - .012, y0 - .012, z - .02, x1 + .012, y1 + .012, z + .012, 'wood')
        for t in (.24, .74): m.window(R, 'f', w * t, z + .13, .12, .16, paint if settled else shut, 'woodL')
        for t in (.3, .7):
            # One opening is now a door from the stair landing.
            if not (hasattr(m, 'firing') and v==1 and t==.7):
                m.window(R, 'r', d*t, z+.13, .11, .16, None, 'woodL')
            if not (hasattr(m, 'firing') and v!=1 and t==.3):
                m.window(R, 'l', d*t, z+.13, .11, .16, None, 'woodL')
            m.window(R, 'b', w*t, z+.13, .11, .16, None, 'woodL')
    m.gable(x0, y0, x1, y1, H, .27, 'x' if v != 2 else 'y', wall, .095 if hasattr(m, 'firing') else .07)
    a, b = (x0 + .04, x0 + .5) if v != 1 else (x1 - .5, x1 - .04); y = y1 + .3 # an open shed against the back wall
    for x in (a + .02, b - .02): m.rod((x, y - .02, 0), (x, y - .02, .24), .017, None, 'woodD', 5)
    if hasattr(m, 'firing'):
        main = m.firing
        m.firing = roof_families.family_of('home1 shed', variant=v)
        m.slope((b+.044, y+.044, .24), (a-.044, y+.044, .24), (a-.044, y1, .383), (b+.044, y1, .383))
        m.firing = main
    else:
        m.slope((b, y + .03, .22), (a, y + .03, .22), (a, y1, .35), (b, y1, .35))
    for i in range(9): m.rod((a + .05, y1 + .05 + (i % 3) * .06, .03 + i // 3 * .05), (b - .08, y1 + .05 + (i % 3) * .06, .03 + i // 3 * .05), .026, None, 'bark' if i % 4 else 'woodL', 6)
    X = (x1 + .28) if e == 1 else (x0 - .28); far = .92 * e; c = (a + b) / 2 + e * .68 # the yard at the side and behind
    fence(m, [(far, y0 + .02), (far, .88), (far - e * 1.02, .88)])
    if not settled: # a yard to work in
        m.box(X - .09, -.52, 0, X + .09, -.16, .02, 'woodD'); m.box(X - .06, -.5, .09, X + .06, -.18, .115, 'woodL'); m.box(X - .04, -.48, 0, X + .04, -.44, .09, 'wood'); m.box(X - .04, -.24, 0, X + .04, -.2, .09, 'wood')
        m.jar(X + e * .1, .04, 0, 1.3); m.jar(X - e * .06, .12, 0, 1); m.jar(X + e * .06, .2, 0, .85); hen(m, X, -.72, 'white', 1.2 * e); hen(m, c + .1, .6, 'sack', -.7); hen(m, c - .1, .72, 'white', 2); m.bush(far - e * .1, .78, .07)
        return
    m.box(X - .2, -.64, 0, X + .2, .12, .02, 'gravel') # the vine over a table
    for p in (-.19, .19):
        for q in (-.6, -.24, .1): m.rod((X + p, q, 0), (X + p, q, .4), .014, None, 'woodD', 5)
    for i in range(6): m.rod((X - .24, -.6 + i * .14, .41), (X + .24, -.6 + i * .14, .41), .01, None, 'wood', 5)
    for q, r in ((-.45, .21), (-.14, .22), (.05, .15)): m.leaves(X + .02 * e, q, .43, r, ('leafB', 'leafA', 'leafC'), .26, 110, .04)
    for i in range(9): m.ball(X + m.r.uniform(-.2, .2), -.6 + i * .08, .36, .022, 'grape', 1.4, 5)
    m.box(X - .08, -.42, .1, X + .08, -.14, .125, 'woodL'); m.box(X - .03, -.31, 0, X + .03, -.25, .1, 'wood'); m.jar(X, -.33, .125, .5); m.ball(X + .02, -.22, .14, .03, 'bread', .6, 6)
    beds(m, c - .24, y1 + .1, c + .25, min(.82, y1 + .46), 3); animal(m, far - e * .17, .3 if v != 2 else .36, .7 * e)
    s = 'l' if v != 1 else 'r'
    vine = .49 if f>1 and v!=1 and hasattr(m,'firing') else .22
    climber(m, R, s, d*vine, .22, .05, min(H-.06,.62), 150)
    climber(m, R, 'b', w*.52, .16, .05, min(H-.06,.55), 90)
    for i in range(4): u = (y0 + .28 + i * .2); m.bush((x0 - .1) if e == 1 else (x1 + .1), u, .05, ('leafB', ('flower', 'yellow', 'white', 'flower')[i], 'leafC'))
    m.box(x0 + w * .75 - .08, y0 - .06, .1, x0 + w * .75 + .08, y0 - .015, .13, 'clay')
    for i in range(4): m.ball(x0 + w * .75 - .06 + i * .04, y0 - .04, .145, .022, ('flower', 'leafC')[i % 2], 1, 5)
    m.jar(x0 + w * .34 + .17, y0 - .09, 0, 1.0); m.bush(x0 + w * .34 - .18, y0 - .09, .055, ('leafB', 'leafA', 'leafC'))
def home1s(m, f, v): home1(m, f, v, True)

# ---- Decent: plaster with a red foot, a shop, a balcony and a walled garden ----
def home2(m, f, v, settled=False):
    m.ground(2, 'gravel'); m.tiles = TONES[(v + 1) % 3]; wall = ('ochre', 'lime', 'rose')[v]; sock = ('red', 'red', 'band')[v]; sh = ('blue', 'green', 'white')[v]
    R = (-.8, -.76, .8, .22); W = [(-.8, .1, -.12, .8), (.12, .1, .8, .8), (-.8, .1, -.12, .8)][v]; w, d, H = 1.6, .98, f * F
    shell(m, R, 0, H, wall, sock, 'trim'); low = max(F, H - F) if f > 1 else F * .92; shell(m, W, 0, low, wall, sock)
    m.door(R, 'f', .8, .2, .34, ('green', 'wood', 'blue')[v]); m.shop(R, 'f', .36 if v != 1 else 1.24, .34, .3, ('red', 'green', 'yellow')[v], ('bread', 'blue', 'clay')[v]); m.window(R, 'f', 1.22 if v != 1 else .36, .17, .15, .17, sh); m.window(R, 'r', .5, .17, .12, .17, sh); m.window(R, 'l', .4, .17, .12, .17, sh)
    for k in range(1, f):
        z = k * F; m.box(-.815, -.775, z - .02, .815, .235, z + .015, 'trim')
        for t in (.25, .62, .98, 1.35): m.window(R, 'f', t, z + .12, .12, .19, sh)
        for t in (.28,.7):
            m.window(R, 'r', t, z+.12, .12, .19, sh)
            if not (hasattr(m, 'firing') and v!=1 and k==1 and t==.28):
                m.window(R, 'l', t, z+.12, .12, .19, sh)
        for t in ((.25, .62) if v != 1 else (.98, 1.35)): m.window(R, 'b', t, z + .12, .12, .19)
        if k == 1: # a wooden balcony over the street
            a, b = (.42, 1.5) if v == 1 else (.1, 1.18); m.on(R, 'f', a, b, z - .02, z + .012, 0, .17, 'wood'); m.on(R, 'f', a, b, z + .12, z + .14, .155, .17, 'woodD')
            for i in range(12): t = a + .01 + i * (b - a - .02) / 11; m.on(R, 'f', t - .006, t + .006, z, z + .13, .157, .169, 'woodD')
            for i in range(3): m.ball(-.8 + a + .15 + i * .3, -.925, z + .17, .035, ('leafA', 'flower', 'leafC')[i], .9, 7)
    if hasattr(m, 'firing') and v != 1:
        # Clear the projecting plaster band. At wall height it would
        # emerge through the low end of each dark groove.
        m.box(*R[:2], H-.004, *R[2:], H+.034, 'houseBeam')
        m.gable(*R, H+.034, .285, 'x', wall, .101)
    else:
        m.hip(*R, H, .27)
    x0, y0, x1, y1 = W; m.window(W, 'b', .34, .17, .12, .17, sh); s = 'l' if v != 1 else 'r'; m.window(W, s, .35, .17, .12, .17, sh)
    if low > F: m.window(W, 'b', .34, low - F + .12, .12, .19, sh); m.window(W, s, .35, low - F + .12, .12, .19, sh)
    o = .06; X0, X1, Y1 = x0 - o, x1 + o, y1 + o; mx = (x0 + x1) / 2; t = low + .2; Y0 = -.12 if f == 1 else .22 # on one floor the wing runs into the main roof
    if hasattr(m, 'firing'):
        m.firing = roof_families.family_of('home2 wing', variant=v)
    m.add([(x0, y1, low), (x1, y1, low), (mx, y1, t)], [(0, 1, 2)], wall)
    m.slope((X0, Y1, low - .02), (X0, Y0, low - .02), (mx, Y0, t), (mx, Y1, t)); m.slope((X1, Y0, low - .02), (X1, Y1, low - .02), (mx, Y1, t), (mx, Y0, t)); m.ridge((mx, Y0, t + .01), (mx, Y1, t + .01))
    c = .46 if v != 1 else -.46; m.box(c - .3, .24, 0, c + .3, .8, .02, 'lawn' if settled else 'pave'); m.box(c - .34, .8, 0, c + .34, .84, .2, wall); m.box(c - .34 if v == 1 else c + .3, .24, 0, c - .3 if v == 1 else c + .34, .84, .2, wall) # the garden
    g = 1 if v != 1 else -1; m.cypress(c + .18 * g, .67, .75, .075); m.bush(c + .19 * g, .42, .08)
    if not settled: m.bush(c - .15 * g, .68, .09); m.bush(c, .71, .07, ('leafA', 'flower', 'leafC')); m.jar(c - .16, .4, 0, 1.1); m.jar(c - .05, .36, 0, .9); return
    m.box(c - .07, .24, .018, c + .07, .62, .026, 'gravel'); statue(m, c - .03 * g, .56, .02, 'gardenFigure' if hasattr(m, 'home_detail') else 'marble', 1.15, g)
    for i in range(4): m.bush(c - .24 * g, .36 + i * .12, .055, ('leafB', ('rosePink', 'flower')[i % 2], 'leafC'))
    m.awning(R, 'b', .8 - c - .08 * g, .4, .37, .22, sh if sh != 'white' else 'wine'); cloth = ('blue', 'wine', 'green')[v]
    if f > 1: m.awning(R, 'f', (.64, .96, .64)[v], .8, 2 * F - .035, .2, cloth); m.on(R, 'f', .1 if v != 1 else .42, 1.18 if v != 1 else 1.5, F + .02, F + .1, .17, .176, 'linen')
    else: m.awning(R, 'f', 1.22 if v != 1 else .36, .3, .37, .16, cloth)
    u = 1.47 if v != 1 else .1; climber(m, R, 'f', u, .2, .03, min(H - .04, F * 1.75), 190, 'rosePink'); s2 = 'r' if v != 1 else 'l' # roses round the front corner and at the garden wall
    climber(m, R, s2, .14 if s2 == 'r' else .86, .24, .03, min(H - .04, F * 1.5), 170, 'rosePink'); climber(m, R, 'b', 1.38 if v == 1 else .16, .2, .03, min(H - .04, F * 1.4), 130, 'flower'); climber(m, W, s, .3, .18, .03, F * .8, 120, 'rosePink')
    for x in (-.17, .17): m.box(x - .045, -.88, 0, x + .045, -.79, .08, 'clay'); m.leaves(x, -.835, .14, .06, ('leafB', 'leafA', 'leafC'), 1, 30, .03)
def home2s(m, f, v): home2(m, f, v, True)

# ---- Comfortable: a house round an open court ----
def court_rect(m, v):
    # The west stair sits inside the original plot. Keep the two shop
    # counters, the street door and the back door at their old centres.
    return (-.66 if v == 1 and hasattr(m, 'firing') else -.84, -.78, .84, .84)


def home3(m, f, v):
    m.ground(2, 'pave'); m.tiles = TONES[v]; wall = ('lime', 'ochre', 'lime')[v]; up = ('lime', 'cream', 'rose')[v]; sh = ('blue', 'wine', 'green')[v]
    R = court_rect(m, v)
    stair = R[0] > -.8
    H = f * F + .03; hole = (-.2, -.13, .2, .27) if f < 3 else (-.16, -.1, .16, .22)
    x0, y0, x1, y1 = R; m.box(*R[:2], 0, *R[2:], F + .03, wall); m.box(x0 - .012, y0 - .012, 0, x1 + .012, y1 + .012, .15, 'red')
    if f > 1: m.box(*R[:2], F + .03, *R[2:], H, up)
    m.door(R, 'f', -x0, .22, .35, 'woodD', 'marble')
    for x in (-.2, .2): m.column(x, -.88, 0, .42, .032)
    m.box(-.27, -.95, .42, .27, -.78, .46, 'trim'); m.slope((-.29, -.97, .45), (.29, -.97, .45), (.29, -.77, .55), (-.29, -.77, .55)); m.box(-.3, -.97, 0, .3, -.78, .025, 'marble')
    m.shop(R, 'f', .208 if stair else .34, .308 if stair else .36, .31, ('red', 'blue', 'yellow')[v], ('bread', 'samian', 'green')[v]); m.shop(R, 'f', .52-x0, .36, .31, ('blue', 'yellow', 'red')[v], ('white', 'bread', 'clay')[v])
    for t in (.3, .8, 1.3): m.window(R, 'r', t, .19, .13, .17, sh); m.window(R, 'l', t, .19, .13, .17, sh)
    m.door(R, 'b', .84, .18, .32, 'wood'); m.window(R, 'b', .35, .19, .13, .17, sh); m.window(R, 'b', 1.225 if stair else 1.33, .19, .13, .17, sh)
    for k in range(1, f):
        z = k * F + .03; m.box(x0 - .025, y0 - .025, z - .025, x1 + .025, y1 + .025, z + .02, 'trim')
        for t in ((.196,.545,.95,1.3) if stair else (.22,.55,.84,1.13,1.46)):
            m.window(R, 'f', t, z + .12, .12, .2, sh, 'marble')
        for t in (.25, .62, 1.0, 1.37):
            m.window(R, 'r', t, z + .12, .12, .2, sh, 'marble')
            if not (stair and k==1 and t==.62):
                m.window(R, 'l', t, z + .12, .12, .2, sh, 'marble')
        for t in ((.3,.84,1.24) if stair else (.3,.84,1.38)): m.window(R, 'b', t, z + .12, .12, .2, sh, 'marble')
        if k == 2 or (k == 1 and f == 2):
            for u in ((.55,), (.29-x0,), (.84,))[v]:
                m.on(R, 'f', u - .27, u + .27, z - .03, z + .02, 0, .15, 'marble'); m.on(R, 'f', u - .27, u + .27, z + .13, z + .15, .135, .15, 'trim')
                for i in range(7): t = u - .26 + i * .52 / 6; m.on(R, 'f', t - .009, t + .009, z, z + .14, .136, .149, 'trim')
                m.ball(x0 + u - .15, -.91, z + .17, .04, 'leafA', .9, 7); m.ball(x0 + u + .12, -.91, z + .17, .035, 'flower', .9, 7)
        else:
            for t in ((.364,.751,1.126) if stair else (.385,.695,.985,1.295)): m.on(R, 'f', t - .02, t + .02, z + .02, z + F - .03, 0, .02, 'trim')
    if f > 2 and v == 1: # a flat roof where people live in summer
        m.box(x0 - .04, y0 - .04, H - .03, x1 + .04, y1 + .04, H + .03, 'trim'); m.box(x0 + .05, y0 + .05, H + .02, x1 - .05, y1 - .05, H + .04, 'pave')
        for a, b, c, e in ((x0, y0, x1, y0 + .06), (x0, y1 - .06, x1, y1), (x0, y0, x0 + .06, y1), (x1 - .06, y0, x1, y1)): m.box(a, b, H, c, e, H + .15, up)
        head = (x0+.118,.15,.035,.72)
        m.box(*head[:2], H, *head[2:], H+.36, up)
        m.on(head, 'f', .165, .345, H+.04, H+.3, 0, .012, 'woodD')
        for side in 'rlb':
            m.window(head, side, .29, H+.14, .11, .13, sh)
        m.gable(*head, H+.36, .178, 'y', up, .073)
        for a in (.2, .7):
            for b in (-.55, .05): m.rod((a, b, H), (a, b, H + .3), .014, None, 'woodD', 5)
        for i in range(5): m.box(.16 + i * .115, -.6, H + .3, .275 + i * .115, .1, H + .315, 'white' if i % 2 else 'wine')
        m.box(.36, -.33, H + .04, .54, -.17, H + .13, 'wood')
        for a, b, q in ((x0+.16, -.62, 'leafA'), (x0+.37, -.64, 'flower'), (x0+.58, -.62, 'leafC'), (.68, .6, 'leafA'), (.5, .64, 'oliveA')): m.box(a - .04, b - .04, H + .03, a + .04, b + .04, H + .1, 'clay'); m.leaves(a, b, H + .15, .06, ('leafB', q, 'leafC'), .9, 24, .03)
        return
    if f > 1 and v == 2: # a closed roof with two chimneys
        if hasattr(m, 'firing'):
            m.gable(*R, H, .397, 'y', up, .107)
        else:
            m.hip(*R, H, .4)
        for a, b in ((-.42, .1), (.38, -.2)): m.box(a - .06, b - .06, H, a + .06, b + .06, H + .44, 'brick'); m.box(a - .08, b - .08, H + .42, a + .08, b + .08, H + .46, 'trim')
        return
    m.ring(x0, y0, x1, y1, H, .24, hole); hx0, hy0, hx1, hy1 = hole; m.box(hx0 - .1, hy0 - .1, H - .02, hx1 + .1, hy1 + .1, H + .03, 'dark'); m.box(hx0, hy0, H + .03, hx1, hy1, H + .05, 'pave')
    if f < 3: m.box(hx0 + .07, hy0 + .07, H + .05, hx1 - .07, hy1 - .07, H + .07, 'water')
    else: m.ball(0, .06, H + .15, .12, 'leafA', .8, 9)

def plot(m, f, v): # a measured piece of land, still empty
    m.ground(2, 'earth', .1); P = [(-.86, -.86), (.86, -.86), (.86, .86), (-.86, .86)]
    for i in range(4):
        (x, y), (X, Y) = P[i], P[(i + 1) % 4]
        for t in (0, .5): m.rod((x + (X - x) * t, y + (Y - y) * t, 0), (x + (X - x) * t, y + (Y - y) * t, .17), .017, .013, 'woodL', 6)
        m.rod((x, y, .14), ((x + X) / 2, (y + Y) / 2, .13), .008, None, 'white', 4); m.rod(((x + X) / 2, (y + Y) / 2, .13), (X, Y, .14), .008, None, 'white', 4)
    for i in range(5): m.rod((-.4, .2 + (i % 3) * .06, .03 + i // 3 * .05), (.25, .2 + (i % 3) * .06, .03 + i // 3 * .05), .028, None, 'woodL', 7)
    for i in range(4): m.box(-.5 + (i % 2) * .2, -.4 + i // 2 * .14, 0, -.33 + (i % 2) * .2, -.29 + i // 2 * .14, .09, 'stone')

# The stripes of the awnings once more, in pale cloth. They lie exactly on those of the home, and the game gives them a
# colour, so that the cloth does not follow from the wall.
S['clothW'] = ('#f6f1e6', '#ded8c9', 9, '')
def cloths(home):
    def draw(m, f, v):
        q = Model(100 * v + f + 7); q.awning = lambda *where: Model.awning(q, *where[:-1], 'clothW') # the seed of the home itself: see render.py
        if hasattr(m, 'home_detail'):
            import home_detail
            home_detail.build(q, m.home_detail.removesuffix('_cloth'), home, f, v)
        else:
            home(q, f, v)
        stripes = q.p.pop('clothW', None); m.p = q.p; m.cover(); stripes and m.add(*stripes, 'clothW')
    return draw

# What makes one roof differ from the next one, so that a row of homes is no single line. It lies on the roof of a home with
# two floors, and the game lifts it to the others. v = 3 * the outline + what it is: 0 a patch of new tiles, 1 a skylight, 2 a
# chimney of clay with pale mortar on the ridge beside it. Always on two sides of the roof, so that one of them shows.
def roof_marks(home):
    def draw(m, f, v):
        shape, what = divmod(v, 3); q = Model(100 * shape + 2 + 7); sides = []
        if hasattr(m, 'home_detail'):
            import home_detail
            home_detail.prepare(q, home.__name__, shape)
        draw_tiles = q.slope
        def slope(a, b, c, d, step=.09):
            a, b, c, d = map(Vector, (a, b, c, d)); (b - a).length > .8 and (d - a).length > .25 and sides.append((a, b, c, d)); draw_tiles(a, b, c, d, step)
        q.slope = slope; home(q, 2, shape)
        if hasattr(m, 'home_detail'):
            home_detail.finish(q, home.__name__, 2, shape)
        m.p = q.p; m.cover(); m.r.seed(40 + v)
        top = max((a.z for a, *_ in sides), default=0); high = sorted((one for one in sides if one[0].z > top - .12), key=lambda one: -(one[1] - one[0]).length * ((one[3] + one[2]) / 2 - (one[0] + one[1]) / 2).length); first = high[0]
        way = lambda one: (one[1] - one[0]).normalized(); other = next((one for one in high if way(one).dot(way(first)) < -.9), None)
        for (a, b, c, d), t in ((first, .34), (other, .62)) if other else ((first, .36),):
            e = (b - a).normalized(); long = (b - a).length; up = (c + d) / 2 - (a + b) / 2; high_ = up.length; up = up / high_; n = e.cross(up); n = n if n.z > 0 else -n; o = a + e * long * t + up * high_ * .3
            # Stand the repair and its flashing clear of the rolled tiles.
            lift = .028 if hasattr(m, 'firing') else 0
            P = lambda x, y, z=0: tuple(o + e * x + up * y + n * (z + (lift if z else 0)))
            if what == 0: m.tiles = ('under', 'under', 'tileB', 'under') if home is home3 and shape == 1 else ('tileD', 'tileD', 'tileD', 'mortarL'); m.slope(P(-.24, 0, .014), P(.22, 0, .014), P(.22, min(.34, high_ * .55), .014), P(-.24, min(.34, high_ * .55), .014))
            if what == 1:
                for x0, y0, x1, y1, z, mt in ((-.09, .01, .09, .19, .04, 'bankL'), (-.07, .03, .07, .17, .043, 'dark'), (-.07, .095, .07, .107, .046, 'bankL')): m.add([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z), P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], [(0, 1, 2, 3), (4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)], mt)
        if what == 2:
            a, b, c, d = first; e = (b - a).normalized(); x, y, z = d + (c - d) * .3 if (c - d).length > .2 else (c + d) / 2 - (((c + d) / 2 - (a + b) / 2) * .25)
            m.box(x - .06, y - .06, z - .08, x + .06, y + .06, z + .07, 'mortarL'); m.turn(x, y, z + .07, [(.042, 0), (.05, .06), (.04, .12), (.06, .135), (.055, .16), (.012, .2)], 'clay', 10)
            if hasattr(m, 'home_detail'):
                m.cyl(x, y, z + .228, z + .24, .054, None, 'soot', 10)
                m.cyl(x, y, z + .24, z + .27, .036, None, 'hole', 10)
            (c - d).length > .2 and m.rod(tuple(d + Vector((0, 0, .022))), tuple(c + Vector((0, 0, .022))), .027, None, 'mortarL', 6)
    return draw
S['mortarL'] = ('#d8c3a0', '#cab28a', 6, '')

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'home1_roof': (roof_marks(home1), 2, [1], 9), 'home2_roof': (roof_marks(home2), 2, [1], 9), 'home3_roof': (roof_marks(home3), 2, [1], 9),
    'home2_cloth': (cloths(home2), 2, [1, 2, 3], 3), 'home2s_cloth': (cloths(home2s), 2, [1, 2, 3], 3), 'home3_cloth': (cloths(home3), 2, [1, 2, 3, 4], 3),
    'home0': (home0, 2, [1], 3),
    'home1': (home1, 2, [1, 2], 3),
    'home1s': (home1s, 2, [1, 2], 3), # s = settled: the family stays
    'home2': (home2, 2, [1, 2, 3], 3),
    'home2s': (home2s, 2, [1, 2, 3], 3),
    'home3': (home3, 2, [1, 2, 3, 4], 3),
    'plot': (plot, 2, [1], 1),
}

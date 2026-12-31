# Building sites, scaffolding and the things that lie about while people build. works.py uses these parts too.
# In a site the floors field is the stage: 1 = pegs and rope, 2 = footings, 3 = walls in scaffolding.
import math
from kit import F, S
import public_site as trade
import detail_fittings as detail
from roof_families import loose

S.update({
 'dig':    ('#7d6146', '#62492f', 9, ''), 'soil':  ('#94754f', '#745839', 12, ''), 'rawbrick': ('#d2b78e', '#b89a70', 9, 'brick'), 'rubble': ('#b5ac99', '#8d8474', 6, 'block'),
 'lime2':  ('#f4efe2', '#ddd5c3', 7, ''), 'woodN': ('#cda468', '#ab8149', 12, ''), 'pole': ('#a89062', '#877046', 12, ''), 'rope':   ('#d9c69a', '#bda873', 9, ''), 'canvas': ('#dccba6', '#c0ab82', 6, ''), 'canvasD': ('#b89f76', '#97805a', 6, ''), 'linen': ('#e8dfc8', '#cfc2a4', 6, ''),
})

# ---- things on a site ----
def ladder(m, foot, top, w=.045, wood='woodN'):
    (x, y, z), (X, Y, Z) = foot, top; dx, dy = X - x, Y - y; q = math.hypot(dx, dy) or 1; px, py = -dy / q * w, dx / q * w; n = max(3, round(math.dist(foot, top) / .075))
    for s in (-1, 1): m.rod((x + px * s, y + py * s, z), (X + px * s, Y + py * s, Z), .012, None, wood, 5)
    for i in range(1, n): t = i / n; a, b, c = x + dx * t, y + dy * t, z + (Z - z) * t; m.rod((a - px, b - py, c), (a + px, b + py, c), .009, None, wood, 4)
    if getattr(m, 'public', False):
        for s in (-1, 1):
            for t in (1/n, (n-1)/n):
                detail.lash(m, x+dx*t+px*s, y+dy*t+py*s, z+(Z-z)*t, .016)
def stone(m, x, y, z, r, mat='stone'): # one rough lump
    k = 6; m.turn(x, y, z, [(r * m.r.uniform(.8, 1), 0), (r, r * .4), (r * m.r.uniform(.55, .75), r * m.r.uniform(.8, 1)), (r * .3, r * 1.05)], mat, k)
def stones(m, x, y, r, n=22): # a heap of field stones
    for i in range(n):
        t = i / n; a = i * 2.4; q = r * math.sqrt(1 - t) * m.r.uniform(.7, 1); stone(m, x + q * math.cos(a), y + q * math.sin(a), t * r * .62, r * m.r.uniform(.24, .34), m.r.choice(('stone', 'stone', 'stone2', 'rock')))
def heap(m, x, y, r, h, mat='soil'):
    m.turn(x, y, 0, [(r, 0), (r * .82, h * .35), (r * .5, h * .78), (r * .2, h * .97), (.01, h)], mat, 11)
    if getattr(m, 'public', False):
        for i in range(13):
            t = i*.061+.092
            a = i*2.39
            d = r*(1-.66*t)
            m.ball(x+d*math.cos(a), y+d*math.sin(a), t*h, r*(.062+.016*(i%3)), mat if i%4 else 'dig', .72, 5)
def spade(m, x, y, z=0):
    m.rod((x, y, z), (x + .05, y + .04, z + .3), .011, None, 'woodL', 5); m.rod((x + .02, y - .02 + .04, z + .3), (x + .08, y + .06, z + .3), .01, None, 'woodL', 5); m.box(x - .025, y - .01, z, x + .03, y + .012, z + .08, 'iron')
    if getattr(m, 'public', False):
        detail.lash(m, x+.011, y+.009, z+.061, .016)
        m.box(x-.023, y-.014, z+.013, x+.023, y-.009, z+.025, 'scuff')
def logs(m, x, y, L, n=6, along='x', mat='woodN', r=.028):
    for i in range(n):
        row = 0 if i < (n + 1) // 2 + 0 else 1; k = i if not row else i - (n + 1) // 2 + .5; a = k * r * 2.05; z = r + row * r * 1.75; e = m.r.uniform(-.03, .03)
        m.rod((x + e, y + a, z), (x + L + e, y + a, z), r, None, mat, 7) if along == 'x' else m.rod((x + a, y + e, z), (x + a, y + L + e, z), r, None, mat, 7)
def bricks(m, x, y, nx, ny, nz, mat='rawbrick', s=(.12, .07, .045)): # a tidy stack, one corner already used
    for i in range(nx):
        for j in range(ny):
            top = nz - (1 if (i, j) == (nx - 1, 0) else 0) - (1 if (i + j) % 3 == 2 else 0)
            if getattr(m, 'public', False):
                trade.brick_stack(m, x+i*s[0], y+j*s[1], top, s, mat, i, j)
            else:
                m.box(x + i * s[0], y + j * s[1], 0, x + (i + .92) * s[0], y + (j + .9) * s[1], top * s[2], mat)
def blocks(m, x, y, rows=(3, 2, 1), mat='stone', s=(.2, .16, .12)):
    for k, n in enumerate(rows):
        for i in range(n): m.box(x + (i + k / 2) * s[0], y, k * s[2], x + (i + k / 2 + .94) * s[0], y + s[1], (k + .94) * s[2], mat if (i + k) % 2 else {'stone': 'stone2', 'tufa': 'tufaD'}.get(mat, 'trim'))
    if getattr(m, 'public', False):
        for k, count in enumerate(rows):
            detail.chip(m, x+(count-.275+k*.5)*s[0], y, (k+.94)*s[2], .038)
            if k == 0: m.box(x+.02, y-.006, .035, x+.061, y+.001, .052, 'flint')
def tiles(m, x, y, n=5, mat='tileA'): # roof tiles on their edge
    for i in range(n): m.box(x + i * .04, y, 0, x + i * .04 + .028, y + .15, .12, loose(m, mat) if i % 3 else m.hip_cap)
def basket(m, x, y, fill='soil', k=1, *, handles=True):
    m.turn(x, y, 0, [(.045 * k, 0), (.075 * k, .1 * k), (.06 * k, .1 * k)], 'woodL' if fill == 'lime2' else 'thatchD', 9); m.cyl(x, y, .09 * k, .106 * k, .05 * k, None, fill, 8)
    if handles and getattr(m, 'public', False):
        for s in (-1, 1):
            detail.line(m, [(x+s*.065*k, y+t*.029*k, (.094+.037*(1-t*t))*k) for t in (-1, -.5, 0, .5, 1)], .008, 'rope')
        m.cyl(x, y, .064*k, .074*k, .068*k, None, 'ropeD', 9)
def lime_pit(m, x, y, w=.17, d=.12):
    m.box(x - w, y - d, 0, x + w, y + d, .05, 'woodL'); m.box(x - w + .03, y - d + .03, .04, x + w - .03, y + d - .03, .058, 'lime2'); m.rod((x - .04, y, .06), (x + w + .1, y + d * .6, .2), .01, None, 'woodD', 5)
    if getattr(m, 'public', False):
        for i in range(5):
            a = x-w*.76+i*.049
            m.box(a, y-d-.003, .023+(i%3)*.008, a+.018, y-d+.056, .054, 'scaleLime')
        detail.line(m, [(x-w+.024, y-d, .041), (x-w+.024, y+d, .041)], .01, 'ropeD')
def trestle(m, x, y, L=.34): # a beam on two supports, half sawn
    for a in (x + .06, x + L - .06):
        for s in (-1, 1): m.rod((a, y + s * .06, 0), (a, y, .14), .011, None, 'woodD', 5)
    m.box(x, y - .025, .13, x + L, y + .025, .175, 'woodN')
    if getattr(m, 'public', False):
        m.box(x+.129, y-.026, .151, x+.143, y+.026, .178, 'oiled')
        for s in (-1, 1):
            m.rod((x+.1, y+.05*s, .026), (x+L-.055, y+.013*s, .118), .01, None, 'wood', 5)
        for i in range(9): m.ball(x+.13+.058*math.cos(i*7), y+.057*math.sin(i*2), .016, .017, 'woodN', .26, 5)

# ---- scaffolding round a block ----
def scaffold(m, R, levels, top, gap=.14, step=.36, sides='frbl', cloth=(), deck='woodN', braces=True, skip=(), have=None):
    """Poles, rails and walking boards round the rectangle R. levels = heights of the boards; cloth = (side, from, to, z0, z1, material). have = sides whose corner poles exist."""
    x0, y0, x1, y1 = R
    rigged = getattr(m, 'public', False) or getattr(m, 'home_detail', None) == 'homesite'
    def at(side, u, d): return {'f': (x0 + u, y0 - d), 'r': (x1 + d, y0 + u), 'b': (x1 - u, y1 + d), 'l': (x0 - d, y1 - u)}[side]
    for side in sides:
        L = (x1 - x0) if side in 'fb' else (y1 - y0); n = max(2, round((L + 2 * gap) / step)); U = [-gap + i * (L + 2 * gap) / n for i in range(n + 1)]
        for i, u in enumerate(U):
            if i == n and {'f': 'r', 'r': 'b', 'b': 'l', 'l': 'f'}[side] in (have or sides): continue # the next side has this corner
            m.rod((*at(side, u, gap), 0), (*at(side, u, gap), top + m.r.uniform(.02, .16)), .015, .012, 'pole', 6)
        for k, z in enumerate(levels):
            m.rod((*at(side, -gap - .05, gap + .012), z - .02), (*at(side, L + gap + .05, gap + .012), z - .02), .011, None, 'pole', 5)
            m.rod((*at(side, -gap - .04, gap + .012), z + .15), (*at(side, L + gap + .04, gap + .012), z + .15), .009, None, 'pole', 5)
            for u in U[1:-1]: m.rod((*at(side, u, -.01), z - .012), (*at(side, u, gap + .04), z - .012), .01, None, 'wood', 5)
            if (side, k) in skip: continue
            a, b = -gap * .9, L + gap * .9 # two boards, not of the same length
            for d0, d1, e in ((.015, .065, .0), (.07, .122, .06)):
                p, q = at(side, a + e, d0), at(side, b - e * 1.5, d1); m.box(*p, z, *q, z + .014, deck if e else 'woodL')
            if rigged: trade.rig(m, at, side, U, z, gap, k)
        if braces and top > .3:
            for i in range(0, n, 2): m.rod((*at(side, U[i], gap + .02), .02), (*at(side, U[i + 1], gap + .02), levels[0] - .02), .009, None, 'pole', 5)
    for side, a, b, z0, z1, mt in cloth: # hanging cloth: it bends in and out a little
        k = max(4, round((b - a) / .05)); Q = [(at(side, a + (b - a) * i / k, gap + .042), at(side, a + (b - a) * i / k, gap + .055 + .016 * math.sin(i * 1.3))) for i in range(k + 1)]
        if rigged: trade.hem(m, Q, z0, z1)
        for i in range(k):
            low = [.03 * math.sin(math.pi * j / k) for j in (i, i + 1)]; m.add([(*Q[i][1], z0 - low[0] / 2), (*Q[i + 1][1], z0 - low[1] / 2), (*Q[i + 1][0], z1 - low[1]), (*Q[i][0], z1 - low[0])], [(0, 1, 2, 3)], mt)
def frame(m, x0, y0, x1, y1, z, rise, step=.17, o=.08, tiled=0): # the open wood of a hipped roof, with the first tiles on it
    x0 -= o; y0 -= o; x1 += o; y1 += o; h = min(x1 - x0, y1 - y0) / 2; my = (y0 + y1) / 2; t = z + rise; a, b = x0 + h * .8, x1 - h * .8
    for p, q in (((x0, y0), (x1, y0)), ((x0, y1), (x1, y1)), ((x0, y0), (x0, y1)), ((x1, y0), (x1, y1))): m.rod((*p, z), (*q, z), .016, None, 'woodN', 5)
    m.rod((a, my, t), (b, my, t), .02, None, 'woodN', 6)
    for c, e in (((x0, y0), a), ((x0, y1), a), ((x1, y0), b), ((x1, y1), b)): m.rod((*c, z), (e, my, t), .016, None, 'woodN', 5)
    for i in range(1, round((x1 - x0) / step)):
        x = x0 + i * step; k = min(1, (x - x0) / (a - x0), (x1 - x) / (x1 - b))
        for y in (y0, y1): m.rod((x, y, z), (x, y + (my - y) * k, z + rise * k), .012, None, 'woodN', 5)
    for i in range(1, round((y1 - y0) / step)):
        y = y0 + i * step; k = min((y - y0) / (my - y0), (y1 - y) / (y1 - my))
        m.rod((x0, y, z), (x0 + (a - x0) * k, y, z + rise * k), .012, None, 'woodN', 5); m.rod((x1, y, z), (x1 - (x1 - b) * k, y, z + rise * k), .012, None, 'woodN', 5)
    if tiled: m.slope((x0, y0, z + .015), (x1, y0, z + .015), (x1 - (x1 - b) * tiled, y0 + (my - y0) * tiled, z + rise * tiled + .015), (x0 + (a - x0) * tiled, y0 + (my - y0) * tiled, z + rise * tiled + .015))

# ---- the shared sites of 1, 2 and 3 tiles ----
def rough_wall(m, x0, y0, x1, y1, h, mat, uneven=.12, step=.16, climb=0): # the top is not finished; it climbs to the left and the back
    along_x = x1 - x0 > y1 - y0; L = (x1 - x0) if along_x else (y1 - y0); n = max(1, round(L / step))
    for i in range(n):
        a, b = i * L / n, (i + 1) * L / n; t = h + ((((y0 + b if not along_x else y1) - (x0 + a if along_x else x0)) * climb - m.r.random() * uneven) // .062) * .062 + .062; m.box(*((x0 + a, y0, 0, x0 + b, y1, t) if along_x else (x0, y0 + a, 0, x1, y0 + b, t)), mat)
def walls(m, R, h, mat, thick, gap=None, uneven=0, inner=(), climb=0):
    x0, y0, x1, y1 = R; w = lambda *a: rough_wall(m, *a, h, mat, uneven, .16, climb)
    c = (x0 + x1) / 2; g = gap or 0
    if gap: w(x0, y0, c - g, y0 + thick); w(c + g, y0, x1, y0 + thick)
    else: w(x0, y0, x1, y0 + thick)
    w(x0, y1 - thick, x1, y1); w(x0, y0 + thick, x0 + thick, y1 - thick); w(x1 - thick, y0 + thick, x1, y1 - thick)
    for a in inner: w(*a)
def site(m, n, stage):
    e = {1: .3, 2: .7, 3: 1.12}[n]; m.ground(n, 'earth', .08 + .03 * n, .012, .03); R = (-e, -e, e, e); t = .07 if n == 1 else .1; door = .11 if n == 1 else .16 if n == 2 else .3
    trade.grade(m, n, stage, e)
    if stage == 1:
        for a in (-e, e): m.box(a - .035, -e, 0, a + .035, e, .016, 'dig'); m.box(-e, a - .035, 0, e, a + .035, .016, 'dig') # the cut line
        if n > 1: m.box(-.035, -e, 0, .035, e * .2, .016, 'dig'); m.box(-e, e * .2 - .035, 0, e, e * .2 + .035, .016, 'dig')
        out = e + (.1 if n == 1 else .16)
        for a in (-e, e):
            for p, q in (((a, -out), (a, out)), ((-out, a), (out, a))):
                m.rod((*p, .13), (*q, .13), .0085, None, 'white', 4)
                for c in (p, q): m.rod((*c, 0), (*c, .19), .018, .015, 'woodN', 6)
        k = (.13, .2, .28)[n - 1]; c = (.08, .32, .55)[n - 1]; stones(m, c, c * .9, k, (16, 26, 34)[n - 1]); spade(m, -c * .7, -c * .4)
        if n > 1: heap(m, -c * 1.1, -c * .75, .13 + .03 * n, .09 + .02 * n); basket(m, .1, -c, 'soil', 1.1); logs(m, -e + .1, e - .42, .34 + n * .12, 5); basket(m, -.12, .12, 'soil')
        if n == 3: bricks(m, .45, -.75, 4, 3, 4); lime_pit(m, -.5, .35)
        return
    inner = () if n == 1 else ((-t / 2, -e + t, t / 2, e * .2), (-e + t, e * .2, e - t, e * .2 + t)) if n == 2 else ((-.42, -e + t, -.42 + t, .3), (.36, -e + t, .36 + t, .3), (-e + t, .3, e - t, .3 + t))
    if stage == 2:
        x0, y0, x1, y1 = R; m.box(x0 - .07, y0 - .07, 0, x1 + .07, y1 + .07, .015, 'dig'); m.box(x0 + t + .04, y0 + t + .04, 0, x1 - t - .04, y1 - t - .04, .019, 'soil'); walls(m, R, .15, 'rubble', t, door, .06, inner)
        if n == 1: heap(m, .0, .05, .13, .09); basket(m, -.38, -.4, 'soil', .8); stones(m, .41, -.4, .075, 8); spade(m, .02, .04, .05); return
        stones(m, -e * .5, -e * .42, .15, 16); heap(m, e * .55, e * .62, .2, .13); spade(m, e * .5, e * .55, .06); lime_pit(m, e * .5, -e * .3, .13, .1); logs(m, -e + .16, e * .52, .46, 5); basket(m, -.2, -e - .13); m.box(e * .1, -e - .2, 0, e * .1 + .3, -e - .1, .03, 'woodL')
        if n == 3: blocks(m, -.25, -.7); bricks(m, -.2, .62, 4, 3, 5); trestle(m, -.95, -.2, .3)
        return
    h = (.42, .5, .62)[n - 1]; g = (.12, .15, .16)[n - 1]; walls(m, (-e-.012, -e-.012, e+.012, e+.012), .15, 'rubble', t + .02, door); walls(m, R, h, 'rawbrick', t, door, .1, inner, (.1, .11, .1)[n - 1]); x0, y0, x1, y1 = R
    m.box(x0 + t, y0 + t, 0, x1 - t, y1 - t, .02, 'soil'); m.box(-door - .05, y0 - .012, h * .62, door + .05, y0 + t + .012, h * .62 + .035, 'woodN') # the beam over the door
    for a, side in ((e, 'r'), (e, 'l'), (e, 'b')): m.window(R, side, a, .2, .1, .13, None, 'woodN') if n > 1 else None
    lv = [h * .55] if n < 3 else [.3]; k = (.36, .42, .46)[n - 1]
    if n == 1: scaffold(m, R, lv, h + .06, g, k, braces=False, skip=(('f', 0),))
    else: scaffold(m, R, lv, h - .02, g, k, 'fr', have='frb'); scaffold(m, R, lv + [h + .02], h + .2, g, k, 'bl', have='blf') # one board more where the wall is higher
    ladder(m, (e * .55, -e - g - .13 - .04 * (n > 1), 0), (e * .55, -e - g + .02, lv[-1] + .14)); ladder(m, (-e * .4, e + g + .15, 0), (-e * .4, e + g - .02, h + .14)) if n > 1 else None
    if n == 1: basket(m, .0, .0, 'lime2', .9); return
    bricks(m, .16, -e * .55, 3, 3, 5) if n == 2 else bricks(m, .6, -.65, 3, 4, 6); basket(m, -.35, -.35, 'lime2'); logs(m, -e + .2, e * .45, e * .9, 5); basket(m, -e * .8, -e - .24, 'soil', .9)
    if n == 3: lime_pit(m, 0, -.45); trestle(m, -.95, -.5, .34); m.rod((-1.0, -.1, 0), (-.4, .2, .05), .02, None, 'woodN', 6)

def site1(m, f, v): site(m, 1, f)
def site2(m, f, v): site(m, 2, f)
def site3(m, f, v): site(m, 3, f)

# ---- a home that gets better: walls and roof behind scaffolding and cloth. f = floors ----
def homesite(m, f, v):
    m.ground(2, 'earth', .06, .012, .03); R = (-.68, -.64, .68, .66); x0, y0, x1, y1 = R; H = f * F; m.box(*R[:2], 0, *R[2:], H, 'rawbrick'); m.box(x0 - .012, y0 - .012, 0, x1 + .012, y1 + .012, .13, 'rubble')
    m.on(R, 'f', .55, .77, 0, .33, 0, .012, 'dark'); m.on(R, 'f', .52, .8, .33, .36, 0, .02, 'woodN'); m.on(R, 'b', .3, .5, 0, .32, 0, .012, 'dark')
    m.on(R, 'l', 0, 1.3, .13, F, 0, .008, 'cream'); m.on(R, 'f', 0, .5, .13, F, 0, .008, 'cream') # the first plaster
    for k in range(f):
        z = k * F
        if k: m.box(x0 - .015, y0 - .015, z - .02, x1 + .015, y1 + .015, z + .02, 'woodN')
        for t in (.25, .68, 1.11):
            if k or t != .68: m.window(R, 'f', t, z + .14, .12, .17, None, 'woodN')
            m.window(R, 'r', t, z + .14, .12, .17, None, 'woodN'); m.window(R, 'l', t, z + .14, .12, .17, None, 'woodN')
            if k or t > .5: m.window(R, 'b', t, z + .14, .12, .17, None, 'woodN')
    m.box(x0 + .03, y0 + .03, H - .02, x1 - .03, y1 - .03, H + .005, 'woodD'); frame(m, *R, H + .02, .3, .17, .06, .5)
    lv = [k * F + .06 for k in range(1, f)] + [H - .1] if f > 1 else [.24]; C = []
    # Cloth of different width on each floor, so that the home shows through and no two floors look the same.
    CLOTH = {'f': ((.8, 1.48), (-.1, .5), (.4, 1.3), (-.1, .36)), 'r': ((-.12, .46), (.62, 1.42), (-.12, .3), (.5, 1.1)), 'b': ((.7, 1.48), (-.1, .8), (.95, 1.48), (.1, .9)), 'l': ((-.1, .4), (.75, 1.42), (.1, .8), (.8, 1.42))}
    for side, parts in CLOTH.items():
        for k, (a, b) in enumerate(parts[:f]): low = .16 if k == 0 else .1 if (k + 'frbl'.index(side)) % 2 else -.12; C.append((side, a, b, k * F + low, (k + 1) * F - .02, ('linen', 'canvas', 'linen', 'canvas')[(k + 'frbl'.index(side)) % 4]))
    scaffold(m, R, lv, H + .02, .14, .4, cloth=C, braces=False); ladder(m, (-.35, y0 - .32, 0), (-.35, y0 - .13, lv[0] + .16)); ladder(m, (x1 + .3, .42, 0), (x1 + .13, .42, lv[0] + .16))
    tiles(m, .5, -.94, 6); basket(m, -.72, -.9, 'soil', .9); bricks(m, -.6, .84, 3, 1, 3); tiles(m, .2, .82, 5)

# ---- a family arrives: a tent, a small cart with all they own, a fire ----
def arrive(m, f, v):
    m.at(-.3, .28); w, d, h = .36, .4, .52 # the tent, open to the street
    m.prism([(-.55, -.62), (.45, -.66), (.6, .1), (.42, .52), (-.4, .55), (-.6, .1)], 0, .01, 'earth')
    for s in (-1, 1):
        k = 7; P = [[(s * (w * (1 - t) + .035 * math.sin(math.pi * t) * -1), y, h * t + .0) for t in (0, .35, .7, 1)] for y in [-d + i * 2 * d / k for i in range(k + 1)]]
        for i in range(k):
            for j in range(3):
                dip = lambda q, i: (q[0], q[1], q[2] - .03 * math.sin(math.pi * i / k) * (q[2] / h)); m.add([dip(P[i][j], i), dip(P[i + 1][j], i + 1), dip(P[i + 1][j + 1], i + 1), dip(P[i][j + 1], i)], [(0, 1, 2, 3)], 'canvasD' if (i, j) in ((1, 0), (4, 1), (5, 0)) else 'canvas')
        m.rod((s * (w + .02), -d, .0), (0, -d - .01, h + .07), .013, None, 'woodD', 5); m.rod((s * (w + .02), d, .0), (0, d + .01, h + .07), .013, None, 'woodD', 5)
        for y in (-d, 0, d): m.rod((s * w * .55, y, h * .45), (s * (w + .13), y, 0), .005, None, 'rope', 4); m.rod((s * (w + .13), y, 0), (s * (w + .15), y, .05), .011, None, 'woodL', 5)
        m.add([(s * w, -d - .005, 0), (s * w * .52, -d - .06, 0), (0, -d - .005, h)], [(0, 1, 2)], 'canvasD') # door flaps
    m.add([(-w, d, 0), (w, d, 0), (0, d, h)], [(0, 1, 2)], 'canvas'); m.add([(-w * .95, -d + .12, 0), (w * .95, -d + .12, 0), (0, -d + .12, h)], [(0, 1, 2)], 'dark'); m.rod((0, -d - .05, h), (0, d + .05, h), .014, None, 'woodD', 5); m.box(-.14, -d - .12, .01, .16, -d + .1, .03, 'wine')
    m.at(.52, .06, 0, .5) # the hand cart, its shafts on the ground
    for x in (-.2, .2):
        m.rod((x - .014, 0, .14), (x + .014, 0, .14), .14, None, 'wood', 14); m.rod((x - .018, 0, .14), (x + .018, 0, .14), .1, None, 'woodD', 12)
        for i in range(3): g = i * math.pi / 3; m.rod((x, -math.cos(g) * .11, .14 - math.sin(g) * .11), (x, math.cos(g) * .11, .14 + math.sin(g) * .11), .024, None, 'woodL', 4)
    tilt = lambda y, z: (y, .19 + z + y * .22)
    for x0, x1, z0, z1, mt in ((-.17, .17, 0, .025, 'woodL'), (-.18, -.155, .02, .1, 'wood'), (.155, .18, .02, .1, 'wood')):
        a, b = -.27, .27; m.add([(x, *tilt(y, z)) for z in (z0, z1) for x, y in ((x0, a), (x1, a), (x1, b), (x0, b))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)
    for x in (-.13, .13): m.rod((x, -.2, .17), (x * .9, -.62, .02), .013, None, 'woodL', 5)
    for x, y, z, r, c in ((-.08, -.13, .06, .085, 'sack'), (.09, -.12, .06, .08, 'canvasD'), (-.07, .09, .07, .09, 'sack'), (.08, .11, .07, .085, 'wine'), (0, .0, .17, .085, 'sack'), (.03, .17, .16, .06, 'blue')): b = tilt(y, z); m.ball(x, *b, r, c, .85, 9); m.ball(x, b[0], b[1] + r * .8, r * .3, c, 1, 6)
    m.at(.3, -.6) # the fire with a pot
    m.cyl(0, 0, 0, .016, .15, None, 'soot', 12)
    for i in range(8): a = i * math.pi / 4; stone(m, .14 * math.cos(a), .14 * math.sin(a), 0, .034, ('stone', 'stone2')[i % 2])
    for i in range(3): a = i * 2.1 + .3; m.rod((.1 * math.cos(a), .1 * math.sin(a), .02), (-.04 * math.cos(a), -.04 * math.sin(a), .07), .018, None, 'bark', 6); m.rod((.17 * math.cos(a), .17 * math.sin(a), 0), (0, 0, .36), .01, None, 'woodD', 5)
    m.turn(0, 0, .02, [(.055, 0), (.05, .05), (.02, .1), (.002, .14)], 'fire', 8); m.rod((0, 0, .34), (0, 0, .24), .004, None, 'woodD', 4); m.turn(0, 0, .16, [(.03, 0), (.052, .035), (.045, .08), (.05, .085)], 'iron', 9)
    m.at(); m.jar(-.12, -.72, 0, 1.15); m.jar(-.24, -.66, 0, .9); m.box(-.62, -.62, 0, -.4, -.48, .12, 'wood'); m.box(-.63, -.63, .11, -.39, -.47, .14, 'woodL'); m.ball(-.72, -.4, .06, .075, 'sack', .85, 9); m.rod((.55, -.55, .03), (.8, -.5, .03), .035, None, 'bark', 7); logs(m, .5, -.82, .26, 5, 'x', 'bark', .022)

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'site1': (site1, 1, [1, 2, 3], 1),
    'site2': (site2, 2, [1, 2, 3], 1),
    'site3': (site3, 3, [1, 2, 3], 1),
    'homesite': (homesite, 2, [1, 2, 3, 4], 1),
    'arrive': (arrive, 2, [1], 1),
}

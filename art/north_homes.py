"""The homes of the north, from Bare (nhome0) to Handsome (nhome4). Each has the stages, variants and sides of its southern cousin in
homes.py and handsome.py, so that the page can take one set for the other by its name. Forms, paints and roofs come from north.py.

Found: posts, twigs and clay, people and cattle under one roof, a barn on four posts, narrow houses with their short side to the street and
others with the long side (Xanten), a walk on posts, closed plaster, tuff, stamped tiles, window glass. See docs/research/45-houses-of-the-north.md.
A guess: every height above two floors. The game gives a home as many floors as families, and nobody found a house of timber with three
or four here. Also each roof, the colours, the hop on the wall, and that a Plain home keeps one cow.
"""
import math
from mathutils import Vector
import north
from kit import F, Model, S
from north import TAU, cask, clay, cowhead, daubed, halfdoor, light, skin, skinned, wattlefence, REED
from woodland import spray
from workplaces import litterA

S.update({'nRose': ('#bf9a80', '#ab866c', 4, ''), 'nRoseS': ('#a5826a', '#93715a', 5, ''), 'nRoseW': ('#7d604e', '#6c5141', 6, ''), 'nRoseC': ('#8d6552', '#7c5645', 6, ''),
          'nStripe': ('#e6dcc4', '#cfc4aa', 9, ''), 'nSkep': ('#b79a5e', '#987d47', 20, ''), 'nHop': ('#7d9a4c', '#65803c', 14, ''), 'nHopD': ('#56702f', '#445b26', 14, ''), 'nHopL': ('#a3b866', '#8a9e52', 14, ''), 'nHopY': ('#c9a548', '#ab8836', 14, ''), 'nHopB': ('#9a7434', '#7e5c28', 14, '')})
TONES = ('nPlas', 'nWash', 'nRose')
PAINTS = (('nMadder', 'nWoad'), ('nGreen', 'nWeld'), ('nBlue', 'nMadder'))


class House(Model):
    """A house by itself. It remembers its openings and its roofs, so that flames and repairs know where to go, and it can be laid
    down as in a mirror or with its short side to the street."""
    def __init__(s, seed): super().__init__(seed); s.holes, s.roofs, s.cloth = [], [], None
    def point(s, p): c, k = math.cos(s.rot), math.sin(s.rot); return Vector((p[0]*c-p[1]*k+s.off.x, p[0]*k+p[1]*c+s.off.y, p[2]+s.off.z))
    def hole(s, R, side, u, z, w, h):
        x0, y0, x1, y1 = R; p, n, e = {'f': ((x0+u, y0, z), (0, -1, 0), (1, 0, 0)), 'r': ((x1, y0+u, z), (1, 0, 0), (0, 1, 0)), 'b': ((x1-u, y1, z), (0, 1, 0), (-1, 0, 0)), 'l': ((x0, y1-u, z), (-1, 0, 0), (0, -1, 0))}[side]
        s.holes.append([s.point(p), Vector(n), Vector(e), w, h])
    def lay(s, m, mirror=False, turn=False):
        def t(p): x, y, z = p; x = -x if mirror else x; return Vector((-y, x, z)) if turn else Vector((x, y, z))
        for mt, (V, Q) in s.p.items(): m.add([tuple(t(v)) for v in V], [f[::-1] for f in Q] if mirror else Q, mt)
        for c, n, e, w, h in s.holes: m.holes.append([t(c), t(n), t(e), w, h])
        for a, b, c, d in s.roofs: m.roofs.append((t(b), t(a), t(d), t(c)) if mirror else (t(a), t(b), t(c), t(d)))
def house(draw):
    """Turns draw(q, f, v) into a model. The house stays in m.house for the layers that lie on it."""
    def model(m, f, v):
        h = House(0); h.r = m.r; draw(h, f, v); m.holes, m.roofs = h.holes, h.roofs
        for mt, (V, Q) in h.p.items(): m.add(V, Q, mt)
    return model
def win(q, R, side, u, z, w=.12, h=.13, shut='nPlank', frame='nPostL'): light(q, R, side, u, z, w, h, shut, frame); q.hole(R, side, u, z, w, h)
def reed(q, x0, y0, x1, y1, z, rise, o=.08, hip0=.3, hip1=.3, moss=.5, thick=.075, step=.052, rows=10):
    p, r = north.reed(q, x0, y0, x1, y1, z, rise, o, hip0, hip1, moss, thick, step, rows); low = z-rise*o/((y1-y0)/2); P = lambda *c: q.point(c); C = [P(x0-o, y0-o, low), P(x1+o, y0-o, low), P(x1+o, y1+o, low), P(x0-o, y1+o, low)]; p_, r_ = q.point(p), q.point(r)
    q.roofs += [(C[0], C[1], r_, p_), (C[2], C[3], p_, r_), (C[1], C[2], r_, r_), (C[3], C[0], p_, p_)]; return p, r
def sheet(q, kind, a, b, c, d): # one side of a roof of split oak or of tiles
    (north.shakes if kind == 'oak' else north.tiled)(q, a, b, c, d); q.roofs.append(tuple(q.point(p) for p in (a, b, c, d)))
def gable(q, R, z, rise, along, face, kind, o=.08):
    x0, y0, x1, y1 = R; cap = 'nPost' if kind == 'oak' else 'tileND'; edge = 'nPostL' if kind == 'oak' else 'tileNB'
    if along == 'y':
        mx = (x0+x1)/2; dz = rise*o/((x1-x0)/2); a, b, t, low = y0-o, y1+o, z+rise+.016, z-dz+.016; [q.add([(x0, y, z), (x1, y, z), (mx, y, t)], [(0, 1, 2)], face) for y in (y0, y1)]
        sheet(q, kind, (x0-o, b, low), (x0-o, a, low), (mx, a, t), (mx, b, t)); sheet(q, kind, (x1+o, a, low), (x1+o, b, low), (mx, b, t), (mx, a, t)); ends = [((mx+s*((x1-x0)/2+o), y, low), (mx, y, t+.02)) for s in (-1, 1) for y in (a, b)]; top = ((mx, a+.02, t+.02), (mx, b-.02, t+.02))
    else:
        my = (y0+y1)/2; dz = rise*o/((y1-y0)/2); a, b, t, low = x0-o, x1+o, z+rise+.016, z-dz+.016; [q.add([(x, y0, z), (x, y1, z), (x, my, t)], [(0, 1, 2)], face) for x in (x0, x1)]
        sheet(q, kind, (a, y0-o, low), (b, y0-o, low), (b, my, t), (a, my, t)); sheet(q, kind, (b, y1+o, low), (a, y1+o, low), (a, my, t), (b, my, t)); ends = [((x, my+s*((y1-y0)/2+o), low), (x, my, t+.02)) for s in (-1, 1) for x in (a, b)]; top = ((a+.02, my, t+.02), (b-.02, my, t+.02))
    for i, j in ends: q.rod(i, j, .022, None, edge, 6)
    q.rod(*top, .031, None, cap, 7)
def hipped(q, R, z, rise, o=.08):
    """Four sides of tiles round a point or a short ridge."""
    x0, y0, x1, y1 = R[0]-o, R[1]-o, R[2]+o, R[3]+o; w, d = x1-x0, y1-y0; k = min(w, d)/2; low = z-rise*o/(k-o)*.8; t = z+rise; p, r = ((x0+k, (y0+y1)/2, t), (x1-k, (y0+y1)/2, t)) if w >= d else (((x0+x1)/2, y0+k, t), ((x0+x1)/2, y1-k, t)); C = [(x0, y0, low), (x1, y0, low), (x1, y1, low), (x0, y1, low)]
    S4 = ((C[0], C[1], r, p), (C[1], C[2], r, r), (C[2], C[3], p, r), (C[3], C[0], p, p)) if w >= d else ((C[0], C[1], p, p), (C[1], C[2], r, p), (C[2], C[3], r, r), (C[3], C[0], p, r))
    for a, b, c, e in S4: sheet(q, 'tile', a, b, c, e)
    for c, e in zip(C, (p, r, r, p) if w >= d else (p, p, r, r)): q.rod((c[0], c[1], c[2]+.02), (e[0], e[1], e[2]+.012), .025, None, 'tileND', 6)
    p != r and q.rod((*p[:2], t+.02), (*r[:2], t+.02), .03, None, 'tileND', 7)


# ---------- small things in a yard ----------
def goose(q, x, y, rot, down=False):
    from people import put
    import north_people
    put(q, lambda g: north_people.ngoose(g, .3 if down else 0, False, 'goose', 'gooseG' if down else 'goose'), x, y, .012, rot, k=.92)
def logs(q, x, y, n=10, along='y', w=.14): # split wood for the winter, its pale ends in sight
    for i in range(n):
        a, z = .052*(i % 5), .035+.055*(i//5); p = ((x, y+a, z), (x+w, y+a, z)) if along == 'y' else ((x+a, y, z), (x+a, y+w, z)); q.rod(*p, .026, None, 'nPost' if i % 3 else 'nPlank', 6)
        d = (Vector(p[0])-Vector(p[1])).normalized()*.004; q.rod(tuple(Vector(p[0])+d), p[0], .02, None, 'cut', 6); q.rod(p[1], tuple(Vector(p[1])-d), .02, None, 'cut', 6)
def block(q, x, y): q.cyl(x, y, 0, .09, .062, .056, 'nPost', 10); q.cyl(x, y, .09, .095, .05, None, 'cut', 10); q.rod((x+.01, y, .1), (x+.11, y-.05, .22), .009, None, 'nPlankL', 5); q.box(x-.03, y-.012, .09, x+.03, y+.012, .135, 'iron')
def bench(q, x0, x1, y): q.box(x0, y-.045, .085, x1, y+.045, .108, 'nPlankL'); [q.box(x, y-.04, 0, x+.035, y+.04, .085, 'nPost') for x in (x0+.04, x1-.075)]
def cabbages(q, x0, y0, x1, y1, rows=3):
    q.box(x0, y0, .01, x1, y1, .034, 'nMud'); n = max(2, round((x1-x0)/.115))
    for j in range(rows):
        y = y0+(y1-y0)*(j+.5)/rows
        for i in range(n): x = x0+(x1-x0)*(i+.5)/n; q.ball(x, y, .058, .044, ('cabbage', 'cabbageL', 'leafC')[(i+2*j) % 3], .75, 8) if j % 3 != 1 else spray(q, x, y, .02, .1, ('leek', 'leekW', 'leafC'), i)
def hay(q, x, y, k=1.): q.turn(x, y, .01, [(.2*k, 0), (.215*k, .1*k), (.17*k, .24*k), (.06*k, .34*k), (.01, .36*k)], 'nHay', 13); litterA(q, x, y, .27*k, .3, 46, 8); q.rod((x, y, .3*k), (x, y, .44*k), .012, .008, 'nPost', 5)
def skep(q, x, y): q.box(x-.09, y-.08, .07, x+.09, y+.08, .09, 'nPlankL'); [q.box(x+a, y-.06, 0, x+a+.03, y+.06, .07, 'nPost') for a in (-.07, .04)]; q.turn(x, y, .09, [(.072, 0), (.078, .03), (.07, .08), (.045, .12), (.008, .14)], 'nSkep', 12); q.box(x-.014, y-.082, .09, x+.014, y-.07, .112, 'dark') # bees in a basket of straw
def puddle(q, x, y, k=1.): q.prism([(x+.13*k*math.cos(i*TAU/12)*(1+.2*math.sin(i*2)), y+.065*k*math.sin(i*TAU/12)) for i in range(12)], .017, .0195, 'nPool')
def weeds(q, *at): [spray(q, x, y, .01, k, ('leafB', 'brushL', 'fern'), x*3+y) for x, y, k in at]
def barn(q, x, y): # grain stands dry on four posts, each with a collar that no mouse can pass
    G = (x-.19, y-.16, x+.19, y+.16); [q.rod((a, b, 0), (a, b, .2), .022, .019, 'nPost', 7) or q.cyl(a, b, .145, .157, .05, None, 'stone2', 9) for a in (G[0]+.035, G[2]-.035) for b in (G[1]+.035, G[3]-.035)]
    q.box(G[0]-.02, G[1]-.02, .2, G[2]+.02, G[3]+.02, .225, 'nPostL'); q.box(*G[:2], .225, *G[2:], .38, 'nPlank'); [q.on(G, s, 0, L, .25+.042*i, .255+.042*i, 0, .008, 'nPost') for s, L in (('f', .38), ('r', .32), ('l', .32), ('b', .38)) for i in range(3)]; q.on(G, 'f', .12, .26, .235, .35, 0, .016, 'nPost'); north.reed(q, *G, .38, .27, .07, .16, .16, .3, .045, .05, 5)
def awn(q, a, b, dx, dy, z, drop, cloth): # a striped cloth on two hooks. cloth may be set by a layer, see cloths()
    n = max(4, round(math.dist(a, b)/.062)); A, B = Vector((*a, z)), Vector((*b, z)); o = Vector((dx, dy, -drop))
    for i in range(n): u, w = A.lerp(B, i/n), A.lerp(B, (i+1)/n); q.add([tuple(u), tuple(w), tuple(w+o), tuple(u+o), tuple(w+o-Vector((0, 0, .03))), tuple(u+o-Vector((0, 0, .03)))], [(0, 3, 2, 1), (3, 5, 4, 2)], (q.cloth or cloth) if i % 2 == 0 else 'nStripe')


# ---------- Bare ----------
def home0(q, f, v):
    """One room under a roof that comes down to the shoulder. The third one stands with its short side to the street."""
    q.ground(2, 'nEarth', .14); h = .4; n = House(0); n.r = q.r; R = ((-.74, -.5, .34, .3), (-.46, -.52, .5, .36), (-.66, -.44, .46, .42))[v]; x0, y0, x1, y1 = R; w, d = x1-x0, y1-y0; top = (.5, .58, .52)[v]; hips = ((.24, .24), (.44, .44), (.3, .2))[v]
    n.box(x0, y0, 0, x1, y1, h, 'nClay')
    for s, L in (('f', w), ('r', d), ('b', w), ('l', d)): daubed(n, R, s, L, 0, h, 'nClay', ((L*.72, .07, .15, .1),) if s != 'b' else ((L*.3, .1, .13, .1),))
    door, u = ('l', d*.5) if v == 2 else ('f', w*(.62, .5)[v]); reed(n, *R, h, top, .07, *hips, .6, .075, .055, 9)
    n.on(R, door, u-.115, u+.115, 0, .3, 0, .03, 'nPostL'); n.on(R, door, u-.085, u+.085, .005, .28, .02, .033, 'dark'); n.on(R, door, u+.0, u+.08, .02, .27, .034, .042, 'nHideR') # a hide for a door
    win(n, R, 'f' if v == 2 else 'f', w*(.25, .16, .6)[v], .15, .09, .07); win(n, R, 'r' if v != 2 else 'b', d*.5 if v != 2 else w*.4, .15, .09, .07); win(n, R, 'b' if v != 2 else 'r', w*.6 if v != 2 else d*.5, .15, .09, .07); v != 2 and win(n, R, 'l', d*.4, .15, .09, .07)
    for s in (-1, 1): n.turn((x0+x1)/2+s*0, (y0+y1)/2, h+top, [(.07, 0), (.06, .035), (.03, .05)], 'soot', 8) if s > 0 else None
    n.lay(q, turn=v == 2)
    X = (.72, .74, .74)[v]; wattlefence(q, ((X+.18, -.84), (X+.18, .84), (X-.5, .84)), .13); logs(q, X-.12, .3, 10); block(q, X-.12, -.1); q.jar(X-.02, -.62, .012, 1.2, 'greyC'); q.jar(X+.05, -.5, .012, .9, 'greyC'); puddle(q, -.5 if v != 1 else .1, -.76); weeds(q, (-.86, .7, .12), (-.7, .84, .1), (.1, .88, .1), (.88, -.9, .09))
    if v == 0: hay(q, -.55, .64, .8)
    if v == 1: q.rod((-.76, -.3, 0), (-.76, -.3, .4), .014, None, 'nPost', 5); q.rod((-.76, .5, 0), (-.76, .5, .4), .014, None, 'nPost', 5); q.rod((-.76, -.3, .38), (-.76, .5, .38), .006, None, 'rope', 4); [q.box(-.765, -.2+.24*i, .2, -.755, -.02+.24*i, .38, c) for i, c in enumerate(('nWoad', 'wCream', 'nMadder'))]
    if v == 2: cabbages(q, -.88, .0, -.56, .6, 3)
S.setdefault('wCream', ('#e2d6bb', '#cbbd9e', 8, ''))


# ---------- Plain ----------
def boarded(q, R, side, L, z0, z1): # upright boards with a strip over each joint
    q.on(R, side, 0, L, z0, z1, 0, .006, 'nPlank'); n = round(L/.075)
    for i in range(n): q.on(R, side, L*i/n+.006, L*(i+1)/n-.006, z0+.01*(i*3 % 4)-.02, z1, .005, .014+.004*(i % 2), ('nPlank', 'nPlankL', 'nPostL', 'nPlank', 'nPlank')[(i*3+ord(side)) % 5])
def home1(q, f, v, settled=False):
    """A short long house. People live at the left end, one cow at the right, and the heat of both stays under the reed. The second is
    its mirror, the third turns its short side to the street. With a second floor a family sleeps above the other, behind boards."""
    q.ground(2, 'nEarth', .1); paint = ('nWoad', 'nMadder', 'nGreen')[v] if settled else 'nPlank'; n = House(0); n.r = q.r; turned = v == 2; R = (-.84, -.36, .72, .36) if not turned else (-.82, -.38, .72, .34); x0, y0, x1, y1 = R; w, d = x1-x0, y1-y0; h = f*F+.02
    n.box(x0, y0, 0, x1, y1, h, 'nClay'); wall = 'nClayL' if settled else 'nClay'
    for s, L in (('f', w), ('r', d), ('b', w), ('l', d)):
        daubed(n, R, s, L, 0, F+.02, wall, () if settled else ((L*.8, .08, .14, .1),))
        if f > 1: boarded(n, R, s, L, F+.03, h); n.on(R, s, -.015, L+.015, F-.005, F+.035, 0, .035, 'nPost'); [n.on(R, s, u-.02, u+.02, F-.03, F, 0, .07, 'nPostL') for u in [L*(i+.5)/max(2, round(L/.3)) for i in range(max(2, round(L/.3)))]]
    reed(n, *R, h, .58, .075, .34, .28, .35 if settled else .55)
    for x in (x0+.05, x0+w*.5, x1-.05): [n.rod((x, y, 0), (x, y*1.0, h-.1), .019, .017, 'nPostL', 7) for y in (y0-.05, y1+.05)]
    u = w*.46; halfdoor(n, R, 'f', u, .2, .29, .14, paint); n.box(x0+u-.14, y0-.2, .01, x0+u+.14, y0-.03, .026, 'stone2')
    if turned: halfdoor(n, R, 'l', d*.5, .18, .29, .14, paint); n.box(x0-.17, -.16, .01, x0-.03, .12, .026, 'stone2')
    for a in ((.16, .29) if not turned else (.2,)): win(n, R, 'f', w*a, .16, .1, .09, paint)
    win(n, R, 'b', w*.72, .16, .1, .09, paint); win(n, R, 'b', w*.4, .16, .1, .09, paint); not turned and win(n, R, 'l', d*.5, .16, .1, .09, paint)
    for s, us in (('f', (.18, .46, .78)), ('b', (.22, .5, .8)), ('l', (.5,)), ('r', (.5,))):
        for a in us if f > 1 else (): win(n, R, s, (w if s in 'fb' else d)*a, F+.13, .11, .12, paint)
    # the cow end: slits, and one wide door with a head above its board
    for a in (.8, .9): n.on(R, 'f', w*a-.04, w*a+.04, .2, .228, .004, .024, 'dark')
    c = d*.5; n.on(R, 'r', c-.17, c+.17, 0, .33, 0, .03, 'nPostL'); n.on(R, 'r', c-.145, c+.145, .01, .305, .02, .033, 'dark'); n.on(R, 'r', c-.145, c+.145, .01, .14, .03, .047, 'nPlankL'); n.on(R, 'r', c-.145, c+.145, .065, .085, .045, .056, 'nPost'); cowhead(n, x1+.08, y0+c-.02, .215, 1.35, ('nCowW', 'nCowR', 'nCowD')[v])
    n.turn(x0+.5, (y0+y1)/2, h+.58, [(.075, 0), (.065, .04), (.035, .06)], 'soot', 8)
    # the yard on the same plan: the cow side has dung and hay, the other side wood
    for i in range(3): n.dome((.86, .8, .9)[i], (-.5, -.64, -.68)[i], .01, (.1, .09, .07)[i], 'nMuck', .6, 10)
    litterA(n, .84, -.58, .13, .1, 46, 5); n.rod((.8, -.56, .05), (.72, -.44, .36), .009, None, 'nPlankL', 5)
    if not settled:
        hay(n, .56, .68, .82); logs(n, -.8, -.6, 10, 'x'); block(n, -.3, -.66); n.jar(-.1, -.58, .012, 1.1, 'greyC'); n.jar(-.0, -.64, .012, .85, 'greyC'); wattlefence(n, ((-.92, .5), (-.92, .9), (.1, .9)), .13); weeds(n, (-.6, .74, .13), (-.3, .8, .1)); puddle(n, .36, -.72, 1.1)
    else: # the family stays: a garden, bees, a barn of their own and geese
        barn(n, .6, .7); cabbages(n, -.86, .5, -.06, .86, 3); wattlefence(n, ((-.92, .46), (-.92, .92), (.0, .92), (.0, .5)), .12); skep(n, .2, .76); bench(n, -.76, -.34, -.5); n.basket(-.66, -.5, .108, .62, 'wool'); n.jar(-.46, -.5, .108, .6, 'greyC'); logs(n, .2, -.58, 10, 'x')
        for a, b, r, g in ((-.5, -.78, .6, True), (-.3, -.72, 2.3, False), (-.12, -.82, 1.2, False)): goose(n, a, b, r, g)
        for i in range(5): spray(n, x0+.06+.07*i, y0-.07, .01, .13+.05*(i % 2), ('leafB', ('nWeld', 'nMadder', 'wCream')[i % 3], 'leafC'), i) # mallow and tansy below the wall
    weeds(n, (-.9, -.86, .1), (.92, .9, .11), (.9, .3, .09)); n.lay(q, mirror=v == 1, turn=turned)
def home1s(q, f, v): home1(q, f, v, True)


# ---------- Decent ----------
def plastered(q, R, sides, z0, z1, tone, k=0): # one floor or more in one skin, with cracks along the hidden posts
    for s in sides: L = (R[2]-R[0]) if s in 'fb' else (R[3]-R[1]); skinned(q, R, s, L, z0, z1, tone, [L*a for a in (.33, .7)][:1+(L > 1)], [(L*a, z1-.28) for a in (.25, .75)])
def shopmouth(q, R, u, paint, goods): # a wide mouth, a counter, and warm light behind it
    a, b = u-.24, u+.24; x0, y0 = R[0], R[1]; q.on(R, 'f', a-.02, b+.02, .05, .34, 0, .03, 'nPostL'); q.on(R, 'f', a, b, .07, .32, .025, .034, 'dark'); q.on(R, 'f', a+.03, b-.03, .19, .3, .03, .036, 'nWarm'); q.on(R, 'f', a+.03, b-.03, .235, .244, .034, .05, 'nPost'); q.box(x0+a, y0-.16, .155, x0+b, y0-.02, .182, 'nPlankL'); [q.rod((x0+x, y0-.14, .05), (x0+x, y0-.14, .155), .012, None, 'nPost', 5) for x in (a+.03, b-.03)]
    for i in range(4):
        x = x0+a+.07+.113*i
        if goods == 0: q.jar(x, y0-.09, .182, .66, ('greyC', 'samian', 'nTuffL', 'samian')[i])
        elif goods == 1: [q.rod((x+d, y0-.13, .195), (x+d, y0-.07, .2), .016, .013, ('nHideD', 'nHideR', 'nHideP')[i % 3], 6) for d in (-.018, .018)]
        else: q.ball(x, y0-.09, .2, .036, 'bread', .7, 8); i % 2 and q.ball(x+.03, y0-.06, .225, .032, 'bread', .7, 8)
def home2(q, f, v, settled=False):
    """The narrow house with its shop to the street and a yard beside it. The second is its mirror in ochre. The third stands with its
    long side to the street, as the rebuilt houses at Xanten do, and has its yard behind."""
    q.ground(2, 'nEarth', .05, .012, .03); n = House(0); n.r = q.r; n.cloth = q.cloth; T = TONES[(0, 1, 2)[v]]; paint, cloth = PAINTS[v]; h = f*F; long = v == 2
    R = (-.88, -.54, .24, .9) if not long else (-.88, -.52, .88, .26); x0, y0, x1, y1 = R; w, d = x1-x0, y1-y0
    n.box(x0-.06, -.95, .012, x1+.06, y0+.04, .05, 'nPlank'); k = round((w+.12)/.11); [n.box(x0-.06+.11*i, -.95, .05, x0-.06+.11*i+.1, y0, .056, 'nPlankL' if i % 3 else 'nPlank') for i in range(k)]
    n.box(x0, y0, 0, x1, y1, h, 'nClay'); n.box(x0-.02, y0-.02, 0, x1+.02, y1+.02, .05, 'nTuff'); plastered(n, R, 'frbl', .05, h, T)
    for i in range(1, f): n.box(x0-.014, y0-.014, i*F-.012, x1+.014, y1+.014, i*F+.016, T+'S') # the floor shows as a low rib in the plaster
    gable(n, R, h, .52 if not long else .42, 'y' if not long else 'x', T, 'oak')
    # the walk before the shop
    low = .34 if f == 1 and long else .395; posts = [x0-.03+(w+.06)*i/(3 if not long else 5) for i in range(4 if not long else 6)]
    for x in posts: n.box(x-.022, -.93, .05, x+.022, -.886, low, 'nPostL'); n.box(x-.046, -.935, low-.035, x+.046, -.88, low, 'nPost')
    n.box(x0-.06, -.935, low-.005, x1+.06, -.885, low+.03, 'nPost'); north.shakes(n, (x0-.1, -.98, low+.015), (x1+.1, -.98, low+.015), (x1+.1, y0, low+.13-.06*(low < .39)), (x0-.1, y0, low+.13-.06*(low < .39)))
    shopmouth(n, R, .34, paint, v); D = .84 if not long else .88; halfdoor(n, R, 'f', D, .19, .3, .145, paint)
    if long: shopmouth(n, R, 1.44, paint, 0)
    awn(n, (posts[0]+.02, -.935), (posts[1 if not long else 2]-.0, -.935), 0, -.05 if settled else -.012, low-.03, .13, cloth) # a cloth against the slanting rain
    if settled: awn(n, (posts[-2]+.02, -.935), (posts[-1]-.02, -.935), 0, -.05, low-.03, .1, cloth)
    F_ = ((.26, .58, .9) if not long else (.3, .74, 1.18, 1.52)); SIDE = ((.3, .74, 1.18) if not long else (.4,))
    for a in ((.34, .9, 1.22) if not long else (.4,)): win(n, R, 'r', a, .16, .11, .11, paint)
    for a in SIDE: not long and a == .74 and win(n, R, 'l', a, .16, .11, .11, paint)
    win(n, R, 'b', .3, .16, .11, .11, paint); n.door(R, 'b', w*.7, .17, .29, 'nPlank', 'nPostL'); long and win(n, R, 'b', .8, .16, .11, .11, paint); long and win(n, R, 'l', .4, .16, .11, .11, paint)
    for i in range(1, f):
        z = i*F+.12
        for a in F_: (i > 1 or True) and win(n, R, 'f', a, z+.03*(i == 1), .11, .13, paint)
        for s in 'rl': [win(n, R, s, a, z, .11, .13, paint) for a in SIDE]
        for a in ((.3, .8) if not long else (.3, .8, 1.4)): win(n, R, 'b', a, z, .11, .13, paint)
    if not long: # a loft with a door for sacks, and the beam that lifts them
        mx = (x0+x1)/2; n.on(R, 'f', w/2-.1, w/2+.1, h+.03, h+.2, 0, .03, 'nPostL'); n.on(R, 'f', w/2-.082, w/2+.082, h+.04, h+.19, .02, .034, 'dark'); n.on(R, 'f', w/2-.082, w/2, h+.04, h+.19, .034, .044, paint); n.rod((mx, y0+.1, h+.4), (mx, y0-.25, h+.4), .022, None, 'nPost', 6); n.rod((mx, y0-.22, h+.4), (mx, y0-.22, h+.2), .006, None, 'rope', 4); f > 1 and n.sack(mx, y0-.22, h+.04, .85, 'sack')
        X, far = (.3, .9); n.box(.46, -.92, .012, .7, .84, .02, 'nMud'); [n.box(.45+.02*(i % 2), -.88+.15*i, .02, .72-.015*(i % 3), -.77+.15*i, .034, 'nPlank' if i % 3 else 'nPlankL') for i in range(11)]
        for x in (.38, .88): n.rod((x, -.92, 0), (x, -.92, .44), .025, .022, 'nPostL', 7)
        n.rod((.34, -.92, .42), (.92, -.92, .42), .021, None, 'nPost', 6)
        if not settled: cask(n, .82, -.32, 0, .1, .18); n.cyl(.82, -.32, .135, .15, .074, None, 'nPool', 12); cask(n, .84, -.02, 0, .085, .18); cask(n, .8, .16, 0, .085, .18); logs(n, .64, .5, 15, w=.2)
        else: cask(n, .84, -.62, 0, .09, .17); n.cyl(.84, -.62, .125, .14, .066, None, 'nPool', 12); cabbages(n, .76, -.44, .95, .36, 2); skep(n, .82, .5); logs(n, .66, .64, 10, w=.2)
        skin(n, (.95, .42, .34), (.95, .92, .34), (.28, .92, .5), (.28, .42, .5), .05, 5, lambda u, v_, i, j: REED[n.r.randrange(5)], .03, .5); [n.rod((.88, y, 0), (.88, y, .34), .018, None, 'nPost', 6) for y in (.45, .88)]
        weeds(n, (.92, .36, .08), (-.94, .86, .09))
    else:
        n.box(-.3, .3, .012, .0, .92, .02, 'nMud'); [n.box(-.29, .32+.13*i, .02, -.02+.02*(i % 2), .42+.13*i, .032, 'nPlank' if i % 2 else 'nPlankL') for i in range(5)]; wattlefence(n, ((-.94, .32), (-.94, .93), (-.34, .93)), .14); wattlefence(n, ((.04, .93), (.94, .93), (.94, .32)), .14)
        cask(n, -.56, .46, 0, .095, .18); n.cyl(-.56, .46, .135, .15, .07, None, 'nPool', 12)
        if settled: cabbages(n, .12, .46, .86, .86, 3); skep(n, -.78, .76); bench(n, -.9, -.64, .36)
        else: logs(n, .3, .36, 15, 'x', .2); cask(n, .78, .46, 0, .085, .18); hay(n, .66, .76, .55)
    if settled: # hop climbs at the corner, and a pot of herbs stands on each sill of the first floor
        a = .1 if not long else .08; hop(n, R, 'f', a, .05, min(h-.03, F*1.8), 90); hop(n, R, 'b', .12, .03, min(h-.03, F*1.6), 80)
        for x in F_ if f > 1 else (): n.turn(x0+x, y0-.05, F+.13, [(.018, 0), (.028, .035)], 'clay', 8); n.ball(x0+x, y0-.05, F+.185, .03, ('leafC', 'nHop', 'leafB')[round(x*10) % 3], .9, 7)
    n.lay(q, mirror=v == 1)
def home2s(q, f, v): home2(q, f, v, True)
def hop(q, R, side, u, z0, z1, n=90, mats=('nHopD', 'nHop', 'nHopL')): # a string from the ground to the eave, and hop that has found it
    for d in (-.05, .05): q.on(R, side, u+d-.004, u+d+.004, z0*.2, z1, .012, .018, 'rope')
    for i in range(n if mats else 0): t = q.r.random(); a = u+q.r.gauss(0, .045)*(1.25-t*.5); z = z0+(z1-z0)*t; k = q.r.uniform(.011, .02); q.on(R, side, a-k, a+k, z-k, z+k, .006, .03+q.r.random()*.02, q.r.choice(mats))


# ---------- Comfortable ----------
def home3(q, f, v):
    """The same street house when it does well: wider, a foot of tuff with a red band, and flat tiles from the kilns of the legion. First the
    short side to the street, then the long side with two shops, then a corner house with a wing."""
    q.ground(2, 'nEarth', .05, .012, .03); n = q; T = TONES[(1, 0, 0)[v]]; paint, cloth = PAINTS[(v+2) % 3]; h = f*F+.03; A = ((-.9, -.6, .44, .9), (-.9, -.56, .9, .36), (-.9, -.58, .2, .9))[v]; B = (None, (.06, .36, .78, .92), (.2, -.14, .92, .62))[v]; x0, y0, x1, y1 = A; w, d = x1-x0, y1-y0
    def wall(R, sides):
        n.box(R[0], R[1], 0, R[2], R[3], h, 'nClay'); plastered(n, R, sides, .12, h, T); n.box(R[0]-.022, R[1]-.022, 0, R[2]+.022, R[3]+.022, .11, 'nTuff'); n.box(R[0]-.028, R[1]-.028, .105, R[2]+.028, R[3]+.028, .122, 'nTuffL')
        for s in sides: L = (R[2]-R[0]) if s in 'fb' else (R[3]-R[1]); n.on(R, s, 0, L, .122, .175, .005, .0095, 'nRed')
        for i in range(1, f): n.box(R[0]-.02, R[1]-.02, i*F+.0, R[2]+.02, R[3]+.02, i*F+.03, 'nTuffL' if i == 1 else T+'S')
    wall(A, 'frbl'); B and wall(B, 'frb' if v == 2 else 'rbl')
    gable(n, A, h, .42 if v != 1 else .36, 'x' if v == 1 else 'y', T, 'tile', .09)
    # The roof of the second wing stays inside the gable of the house, or it would come out through the wall.
    if B: gable(n, (B[0]-(.5 if v == 2 else 0), B[1]-(.4 if v == 1 else 0), B[2], B[3]) if v == 2 else (B[0], B[1]-.4, B[2], B[3]), h-.02, .28 if v == 2 else .3, 'x' if v == 2 else 'y', T, 'tile', .08 if v == 2 else .06)
    # a walk with a roof of its own, on posts that stand on stones
    a, b = x0-.03, x1+.03; n.box(a-.02, -.95, .012, b+.02, y0+.02, .06, 'nTuff'); n.box(a-.02, -.95, .06, b+.02, y0+.02, .068, 'pave'); m = 4 if v != 1 else 6; posts = [a+(b-a)*i/(m-1) for i in range(m)]; low = .385
    for x in posts: n.box(x-.036, -.935, .068, x+.036, -.863, .115, 'nTuffL'); n.box(x-.021, -.92, .115, x+.021, -.878, low, 'nPostL'); [n.rod((x+s*.015, -.9, low-.09), (x+s*.085, -.9, low), .011, None, 'nPost', 5) for s in (-1, 1)]
    n.box(a-.03, -.925, low-.005, b+.03, -.875, low+.03, 'nPost'); north.tiled(n, (a-.07, -.985, low+.015), (b+.07, -.985, low+.015), (b+.07, y0, low+.12-.05*(f == 1 and v == 1)), (a-.07, y0, low+.12-.05*(f == 1 and v == 1)))
    shopmouth(n, A, .36, paint, (2, 0, 1)[v]); n.door(A, 'f', .9 if v != 2 else .84, .21, .32, paint, 'nTuffL'); v == 1 and shopmouth(n, A, 1.42, paint, 1)
    awn(n, (posts[0]+.02, -.925), (posts[1 if v != 1 else 2]-.02, -.925), 0, -.06, low-.03, .11, cloth); awn(n, (posts[-2]+.02, -.925), (posts[-1]-.02, -.925), 0, -.06, low-.03, .11, cloth)
    sides = {'f': ((.26, .67, 1.08), (.3, .72, 1.1, 1.5), (.24, .55, .86))[v], 'r': ((.3, .76, 1.22), (.4,), (.24, 1.28))[v], 'l': ((.3, .76, 1.22), (.46,), (.3, .76, 1.22))[v], 'b': ((.3, 1.0), (1.3, 1.6), (.3, .8))[v]}
    for s, us in sides.items():
        for a_ in us if s != 'f' else (): win(n, A, s, a_, .2, .12, .13, paint, 'nTuffL')
        for i in range(1, f): [win(n, A, s, a_, i*F+.14, .12, .15, paint, 'nTuffL') for a_ in us]
    if B:
        for s, us in {'f': (.36,), 'r': (.38,) if v == 2 else (.28,), 'b': (.36,), 'l': (.28,)}.items():
            if (s == 'l' and v == 2) or (s == 'f' and v == 1): continue
            for i in range(f): [win(n, B, s, a_, i*F+(.14 if i else .2), .12, .14, paint, 'nTuffL') for a_ in us]
    v == 1 and n.door(A, 'b', .5+.9, .18, .3, 'nPlank', 'nPostL'); v == 0 and n.door(A, 'b', .66, .18, .3, 'nPlank', 'nPostL'); v == 2 and n.door(B, 'f', .14+.44, .17, .3, 'nPlank', 'nPostL')
    if f > 1: # a gallery of oak on the first floor, where the rain cannot come
        u0, u1 = ((.48, 1.3), (.5, 1.32), (.36, 1.04))[v]; z = F+.03; n.on(A, 'f', u0, u1, z+.06, z+.09, 0, .17, 'nPostL'); n.on(A, 'f', u0, u1, z+.2, z+.22, .155, .172, 'nPost'); k = round((u1-u0)/.06); [n.on(A, 'f', u0+(u1-u0)*i/k-.006, u0+(u1-u0)*i/k+.006, z+.09, z+.2, .158, .169, 'nPlank') for i in range(k+1)]; [n.ball(x0+u0+.12+.3*i, y0-.13, z+.13, .036, ('leafC', 'nHop', 'leafB')[i % 3], .9, 7) for i in range(2)]
    # a chimney of brick, as rich people here have one for the warm room
    cx, cy = ((-.06, .5), (-.5, .1), (-.18, .5))[v]; n.box(cx-.055, cy-.055, h, cx+.055, cy+.055, h+.42, 'brick'); n.box(cx-.075, cy-.075, h+.4, cx+.075, cy+.075, h+.44, 'nTuffL')
    if v == 0: n.box(.5, -.9, .012, .94, .9, .018, 'nPath'); wattlefence(n, ((.95, -.86), (.95, .92)), .14); cabbages(n, .66, -.1, .9, .54, 2); cask(n, .82, -.5, 0, .1, .19); n.cyl(.82, -.5, .14, .155, .074, None, 'nPool', 12); logs(n, .52, .6, 15, w=.22); weeds(n, (.56, -.86, .09))
    if v == 1: n.box(-.86, .42, .012, .1, .92, .018, 'nPath'); wattlefence(n, ((-.94, .4), (-.94, .94), (.1, .94)), .14); cabbages(n, -.84, .64, -.3, .88, 2); cask(n, -.06, .54, 0, .095, .19); logs(n, -.84, .42, 10, 'x')
    if v == 2: n.box(.26, -.9, .012, .94, -.18, .018, 'nPath'); wattlefence(n, ((.34, -.94), (.95, -.94), (.95, -.18)), .14); cabbages(n, .62, -.86, .9, -.34, 3); cask(n, .36, -.34, 0, .09, .18); logs(n, .34, .7, 15, 'x', .2); weeds(n, (.88, .9, .1), (.7, .86, .08))


# ---------- Handsome: a stack of floors ----------
MASS = ( # main house, and what stands before or behind it
    ((-.92, -.14, .92, .8), (-.94, -.66, -.38, -.06), (.38, -.66, .94, -.06)),
    ((-.92, -.66, .92, .2), (.08, .2, .82, .92)),
    ((-.9, -.7, .5, .9),))
def pane(q, Q, s, u, z, w=.12, k=.14): # glass in small green panes, a light behind it, a sill of tuff
    q.on(Q, s, u-w/2-.022, u+w/2+.022, z-.026, z+k+.022, .004, .022, 'nTuffL'); q.on(Q, s, u-w/2, u+w/2, z, z+k, .016, .025, 'nGlass'); q.on(Q, s, u-w/2+.01, u-.01, z+k*.5, z+k-.01, .02, .027, 'nGlassL'); q.on(Q, s, u+.01, u+w/2-.01, z+.008, z+k*.45, .02, .027, 'nWarm'); q.on(Q, s, u-.006, u+.006, z, z+k, .022, .031, 'nPost'); q.on(Q, s, u-w/2, u+w/2, z+k*.46, z+k*.54, .022, .031, 'nPost'); q.hole(Q, s, u, z, w, k)
TONE4 = ('nPlas', 'nRose', 'nWash')
def storey(q, v, z, high, ground=False, cornice=True):
    """The walls of one floor with their windows. Between two corner rooms runs a walk of oak on each floor."""
    for j, Q in enumerate(MASS[v]):
        w, d = Q[2]-Q[0], Q[3]-Q[1]; q.box(*Q[:2], z, *Q[2:], z+high, 'nClay'); plastered(q, Q, 'frbl', z+(.2 if ground else .03), z+high, TONE4[v]); cornice and q.box(Q[0]-.018, Q[1]-.018, z+high-.016, Q[2]+.018, Q[3]+.018, z+high+.012, 'nTuffL')
        if ground: q.box(Q[0]-.026, Q[1]-.026, 0, Q[2]+.026, Q[3]+.026, .17, 'nTuff'); q.box(Q[0]-.034, Q[1]-.034, .163, Q[2]+.034, Q[3]+.034, .185, 'nTuffL'); [q.on(Q, s, 0, L, .185, .235, .005, .0095, 'nRed') for s, L in zip('frbl', (w, d, w, d))]
        up = z+(.22 if ground else .12); k = .1 if ground else .15
        if v == 0: spots = ({'r': (.5,), 'l': (.44,), 'b': (.3, .76, 1.22, 1.6)} if j == 0 else {'f': (.17, .39), 'r' if j == 2 else 'l': (.3,)})
        elif v == 1: spots = ({'f': () if ground else (.26, .66, 1.1, 1.52), 'r': (.44,), 'l': (.26, .6), 'b': (1.24, 1.6)} if j == 0 else {'r': (.36,), 'b': (.24, .56), 'l': (.36,)})
        else: spots = {'f': () if ground else (.3, .7, 1.1), 'r': (.3, .78, 1.26), 'l': (.3, .78, 1.26), 'b': (.34, 1.06)}
        for s, us in spots.items(): [pane(q, Q, s, u, up, .12, k) for u in us]
    if v == 0: # the walk
        q.box(-.38, -.62, z, .38, -.14, z+(.09 if ground else .03), 'nTuff' if ground else 'nPostL'); y = -.6
        for x in (-.34, -.11, .12, .34): q.box(x-.02, y-.02, z+.03, x+.02, y+.02, z+high-.02, 'nPostL'); ground and q.box(x-.036, y-.036, .09, x+.036, y+.036, .15, 'nTuffL')
        q.box(-.38, y-.024, z+high-.04, .38, y+.024, z+high, 'nPost')
        if ground: q.door((-.38, -.14, .38, 0), 'f', .38, .22, .36, 'nGreen', 'nTuffL'); [q.box(-.34+.032*i, y-.016, .09, -.34+.032*i+.028, y+.0, .36-.01*(i*3 % 4), ('nPlank', 'nPlankL', 'nPostL')[i % 3]) for i in range(7)]; [q.box(-.1-.04*k, -.7-.06*k, 0, .12+.04*k, -.62-.06*k, .07-.035*k, 'nTuffL') for k in range(2)]
        else: q.box(-.38, y-.018, z+.17, .38, y+.018, z+.19, 'nPost'); [q.box(-.36+.05*i, y-.008, z+.03, -.348+.05*i, y+.008, z+.17, 'nPlank') for i in range(15)]; q.on((-.38, -.14, .38, 0), 'f', .28, .48, z+.03, z+.32, 0, .012, 'nGreen')
def foot(q, v, high=F, cornice=True):
    q.ground(2, 'nEarth', .05, .012, .03); storey(q, v, 0, high, True, cornice); R = MASS[v][0]; x0, y0, x1, y1 = R; paint, cloth = PAINTS[v]
    if v == 0:
        for a, b in ((-.94, -.28), (.28, .94)): wattlefence(q, ((a, -.95), (b, -.95)), .1); cabbages(q, a+.02, -.92, b-.02, -.72, 2)
        q.prism([(-.18, -.97), (.2, -.97), (.16, -.72), (-.14, -.72)], .012, .022, 'nPath'); logs(q, -.3, .83, 10, 'x', .12); awn(q, (-.34, -.62), (.34, -.62), 0, -.08, high-.05, .09, cloth)
    if v == 1: # two shops in a good house
        q.box(x0-.02, -.95, .012, x1+.02, y0, .05, 'nTuff'); q.box(x0-.02, -.95, .05, x1+.02, y0, .058, 'pave'); [shopmouth(q, R, u, paint, g) for u, g in ((.36, 1), (1.48, 2))]; q.door(R, 'f', .92, .22, .34, paint, 'nTuffL')
        awn(q, (x0+.08, y0-.01), (x0+.64, y0-.01), 0, -.2, high-.01, .1, cloth); awn(q, (x0+1.2, y0-.01), (x0+1.76, y0-.01), 0, -.2, high-.01, .1, cloth); [q.rod((x, y0-.2, .05), (x, y0-.2, high-.11), .011, None, 'nPostL', 5) for x in (x0+.09, x0+.63, x0+1.21, x0+1.75)]
        q.box(-.9, .26, .012, .08, .92, .018, 'nPath'); wattlefence(q, ((-.95, .24), (-.95, .95), (.08, .95)), .15); cabbages(q, -.86, .56, -.2, .88, 3); cask(q, -.06, .36, 0, .09, .18); [q.box(.14+.3*i, .93, 0, .3+.3*i, .965, .04, 'nTuffL') for i in range(2)]
    if v == 2:
        q.box(x0-.02, -.95, .012, x1+.02, y0, .05, 'nTuff'); q.box(x0-.02, -.95, .05, x1+.02, y0, .058, 'pave'); q.door(R, 'f', .7, .24, .35, 'nMadder', 'nTuffL'); [q.box(x0+u-.03, y0-.2, .058, x0+u+.03, y0-.14, .32, 'nTuffL') or q.box(x0+u-.045, y0-.215, .31, x0+u+.045, y0-.125, .35, 'nTuffL') for u in (.5, .9)]; shopmouth(q, R, 1.14, paint, 0) if False else None
        for u in (.22, 1.18): pane(q, R, 'f', u, .22, .13, .11)
        north.tiled(q, (x0+.42, y0-.26, .34), (x0+.98, y0-.26, .34), (x0+.98, y0, high+.0), (x0+.42, y0, high+.0)); awn(q, (x1+.02, -.5), (x1+.02, .02), .24, 0, high-.03, .1, cloth); [q.rod((x1+.26, y, 0), (x1+.26, y, high-.13), .011, None, 'nPostL', 5) for y in (-.48, .0)]; bench(q, x1+.06, x1+.3, -.24)
        wattlefence(q, ((.56, -.94), (.95, -.94), (.95, .94), (.56, .94)), .15); cabbages(q, .62, .2, .9, .86, 3); q.box(.52, -.9, .012, .92, .14, .018, 'nPath'); cask(q, .84, -.72, 0, .09, .18)
def mid(q, v, z): storey(q, v, z, F)
def top(q, v, z): storey(q, v, z, F-.02, False, False); lid(q, v, z+F-.02)
def lid(q, v, e):
    """The roof. A band of paint runs below the eave, and each house has the chimney of its warm room."""
    for Q in MASS[v]:
        for s, L in zip('frbl', (Q[2]-Q[0], Q[3]-Q[1])*2): q.on(Q, s, 0, L, e-.075, e-.045, .005, .009, 'nGreen' if v == 2 else 'nRed'); q.on(Q, s, 0, L, e-.035, e-.027, .005, .009, 'nRed' if v == 2 else 'nGreen')
    if v == 0:
        gable(q, MASS[0][0], e, .34, 'x', TONE4[v], 'tile', .07); [hipped(q, Q, e, .26, .06) for Q in MASS[0][1:]]; north.tiled(q, (-.36, -.69, e-.03), (.36, -.69, e-.03), (.36, -.14, e+.11), (-.36, -.14, e+.11)); [q.turn((Q[0]+Q[2])/2, (Q[1]+Q[3])/2, e+.26, [(.04, 0), (.025, .03), (.036, .06), (.005, .11)], 'nTuffL', 9) for Q in MASS[0][1:]]; cx, cy = .6, .52
    if v == 1: gable(q, MASS[1][0], e, .34, 'x', TONE4[v], 'tile', .07); gable(q, (.08, -.2, .82, .92), e-.01, .3, 'y', TONE4[v], 'tile', .06); cx, cy = -.5, .0
    if v == 2:
        gable(q, MASS[2][0], e, .44, 'y', TONE4[v], 'tile', .07); R = MASS[2][0]; w = R[2]-R[0]; mx = (R[0]+R[2])/2; cx, cy = .2, .42
        for i in range(5): u = w*(i+.5)/5; q.ball(R[0]+u, R[1]-.004, e+.04+.1*(1-abs(i-2)/2), .03, ('nRed', 'nGreen')[i % 2], 1, 8) # painted garlands in the gable
        q.ball(mx, R[1]-.006, e+.24, .055, 'nRed', 1, 12); q.ball(mx, R[1]-.04, e+.24, .03, 'nTuffL', 1, 8)
    q.box(cx-.055, cy-.055, e, cx+.055, cy+.055, e+.4, 'brick'); q.box(cx-.075, cy-.075, e+.385, cx+.075, cy+.075, e+.425, 'nTuffL')
def home4(q, f, v):
    foot(q, v, F, f > 1)
    if f == 1: lid(q, v, F)
    else: [mid(q, v, k*F) for k in range(1, f-1)]; top(q, v, (f-1)*F)


# ---------- what lies on a house ----------
def made(draw, f, v, cloth=None): # the same house again, for a layer. The seed is that of the picture itself: see render.py
    q = House(100*v+f+7); q.cloth = cloth; draw(q, f, v); return q
def part(draw): # no shade: the whole house has one
    def model(m, f, v): q = House(100*v+f+7); draw(q, v); m.p = q.p; m.over = 'bare'
    return model
def cloths(draw):
    def model(m, f, v): q = made(draw, f, v, 'clothW'); stripes = q.p.pop('clothW', None); m.p = q.p; m.cover(); stripes and m.add(*stripes, 'clothW')
    return model
def marks(draw, kind):
    """v = 3 x the outline + what it is: 0 a patch of this year, 1 a hatch for the owl or for light, 2 a hood for smoke or a chimney. On two
    sides of the roof, so that one of them shows. On a house of two floors. The page lifts it to the others."""
    def model(m, f, v):
        shape, what = divmod(v, 3); q = made(draw, 2, shape); m.p = q.p; m.cover(); m.r.seed(40+v); big = sorted((r for r in q.roofs if (r[1]-r[0]).length > .7), key=lambda r: -(r[1]-r[0]).length*((r[2]+r[3]-r[0]-r[1])/2).length)[:2]
        for (a, b, c, d), t in zip(big, (.36, .62)):
            e = (b-a).normalized(); up = (c+d)/2-(a+b)/2; up -= e*up.dot(e); H = up.length; up /= H; nrm = e.cross(up); nrm = nrm if nrm.z > 0 else -nrm; o = a+e*(b-a).length*t; P = lambda x, y, z: tuple(o+e*x+up*y*H+nrm*z); lift = {'reed': .05, 'oak': .03, 'tile': .03}[kind]
            if what == 0:
                quad = (P(-.2, .2, lift-.01), P(.2, .2, lift-.01), P(.2, .68, lift-.01), P(-.2, .68, lift-.01))
                if kind == 'reed': skin(m, *quad, .05, 5, lambda u, w, i, j: ('nReedCut', 'nHayL', 'tileReedC', 'nHay')[m.r.randrange(4)], .02, .5)
                elif kind == 'oak': skin(m, *quad, .08, 4, lambda u, w, i, j: ('nPlankL', 'cut', 'nPlankL', 'nPlank')[m.r.randrange(4)], .016, .1)
                else: m.tiles = ('tileNC', 'clay', 'tileNC', 'clay'); m.slope(*quad)
            if what == 1: # a small roof over an opening
                w = .1; z = lift+.11; A, B, T = P(-w, .3, lift-.03), P(w, .3, lift-.03), P(0, .36, z+.05); K = P(0, .72, lift); m.add([A, B, T], [(0, 1, 2)], 'dark'); edge = 'nPostL'
                for s in (-1, 1): m.add([P(s*(w+.03), .26, lift-.035), P(0, .33, z+.07), K, P(s*(w+.02), .62, lift-.01)], [(0, 1, 2, 3)], {'reed': 'tileReedA', 'oak': 'tileShA', 'tile': 'tileNB'}[kind] if s < 0 else {'reed': 'tileReedC', 'oak': 'tileShC', 'tile': 'tileNC'}[kind]); m.rod(P(s*(w+.03), .26, lift-.03), P(0, .33, z+.072), .012, None, edge, 5)
                m.rod(P(-w*.5, .31, lift), P(w*.5, .31, lift), .008, None, edge, 5)
        if what == 2:
            a, b, c, d = big[0]; p = d+(c-d)*.3 if (c-d).length > .2 else (c+d)/2; x, y, z = p
            if kind == 'reed': m.box(x-.07, y-.07, z-.05, x+.07, y+.07, z+.1, 'nPlank'); [m.box(x-.072, y-.072, z+.02+.03*i, x+.072, y+.072, z+.03+.03*i, 'dark') for i in range(2)]; north.reed(m, x-.08, y-.08, x+.08, y+.08, z+.1, .1, .04, .079, .079, .2, .03, .05, 3)
            else: m.box(x-.055, y-.055, z-.1, x+.055, y+.055, z+.18, 'brick' if kind == 'tile' else 'nTuff'); m.box(x-.072, y-.072, z+.17, x+.072, y+.072, z+.2, 'nTuffL'); m.box(x-.03, y-.03, z+.2, x+.03, y+.03, z+.204, 'hole')
    return model
FLAMES = 3
def burns(draw, stage=None):
    """Low flames at one window on each side of the highest floor, and where the edge of the roof has fallen in."""
    from fire import tongue
    def model(m, f, v):
        shape, beat = divmod(v, FLAMES); q = made(draw, stage or f, shape); f = stage or f; m.p = q.p; m.cover(); r = m.r; r.seed(31*shape+f); turn = beat/FLAMES; top = max((h[0].z for h in q.holes), default=0); high = [h for h in q.holes if h[0].z > top-.25]; r.shuffle(high)
        for way in ((0, -1), (1, 0), (0, 1), (-1, 0)):
            for c, n, e, w, h in [one for one in high if one[1].x*way[0]+one[1].y*way[1] > .9][:1]:
                def slab(u0, u1, z0, z1, d0, d1, mt): V = [tuple(c+e*u+n*d+Vector((0, 0, z))) for d in (d0, d1) for u, z in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))]; m.add(V, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)
                slab(-w/2+.005, w/2-.005, .005, h*.6, .02, .03, 'behind'); [slab(-w/2+.012*i, w/2-.012*i, h+i*.035, h+(i+1)*.035, .004, .011, ('soot', 'soot', 'charL')[i]) for i in range(3)]
                tongue(m, tuple(c+e*r.uniform(-.02, .02)+n*.035), r.uniform(.1, .13), turn+r.random())
        sizes = [1.3, .55, .95, .7]; r.shuffle(sizes); edges = sorted((x for x in q.roofs if (x[1]-x[0]).length > .45), key=lambda x: -round(x[0].z, 1)*10-(x[1]-x[0]).length)[:4]
        for (a, b, c_, d), big in zip(edges, sizes):
            e = (b-a).normalized(); up = (c_+d)/2-(a+b)/2; up -= e*up.dot(e); s = up.normalized(); nrm = e.cross(s); nrm = nrm if nrm.z > 0 else -nrm; c = a+e*(b-a).length*r.uniform(.25, .75)+s*r.uniform(.05, .12)+nrm*.05
            for i in range(-2, 3): lo, hi = r.uniform(-.03, .04), (.1, .2, .27, .17, .08)[i+2]*r.uniform(.8, 1.2)*(.5+big/2); m.add([tuple(c+e*(i+g)*.075+s*k) for g, k in ((-.5, lo), (.5, lo), (.5, hi), (-.5, hi))], [(0, 1, 2, 3)], 'char' if abs(i) < 2 else 'soot')
            for o, k in ((-.07, .1), (.01, .17), (.075, .08)): tongue(m, tuple(c+e*(o+r.uniform(-.01, .01))*big+s*.03), k*big*r.uniform(.9, 1.1), turn+r.random()*.4)
    return model
def vine(m, f, v):
    """Hop and ivy on the highest floor. f: 1 winter, 2 green, 3 autumn. No grapes: they came to the Rhine, but nobody found them here."""
    q = House(100*v+1+7); top(q, v, F); m.p = q.p; m.cover(); m.r.seed(91+v); h = House(0); h.r = m.r; R = MASS[v][0]; mats = (None, ('nHopD', 'nHop', 'nHopL'), ('nHopB', 'nHopY', 'nHopD'))[f-1]
    if v == 2: # boxes at the windows: heather in winter, herbs in summer
        for u in (.3, .7, 1.1): h.on(R, 'f', u-.09, u+.09, F+.05, F+.088, .03, .085, 'nPostL'); [h.leaves(R[0]+u-.065+.033*i, R[1]-.06, F+.1, .03, (('nHeath', 'nHeathL', 'nHeath'), ('leafB', 'leafA', 'leafC'), ('fallC', 'nHopB', 'nHopY'))[f-1], .8, 9, .022) for i in range(5)]
    elif v == 0: [hop(h, Q, s, u, F+.02, 2*F-.05, 70, mats) for Q, s, u in ((MASS[0][1], 'f', .05), (MASS[0][2], 'f', .5), (R, 'b', .12), (R, 'b', 1.5))]
    else: [hop(h, R, s, u, F+.02, 2*F-.05, 80, mats) for s, u in (('f', .06), ('f', .88), ('l', .44), ('b', 1.44))]; hop(h, MASS[1][1], 'b', .4, F+.02, 2*F-.05, 70, mats)
    for mt, (V, Q) in h.p.items(): m.add(V, Q, mt)
def lamp(m, f, v):
    """Oil in a Handsome home: a lamp hangs at the door, and one window on each other side is bright."""
    from groves import lamp_flame
    q = House(100*v+1+7); foot(q, v); m.p = q.p; m.cover(); R = MASS[v][0]; x, y = {0: (-.2, -.6), 1: (.18, R[1]), 2: (R[0]+.5, R[1]-.14)}[v]; lamp_flame(m, x, y, .25); v == 2 and lamp_flame(m, R[0]+.9, y, .25)
    for way in ((1, 0), (0, 1), (-1, 0)):
        for c, n, e, w, h in [o for o in q.holes if o[1].x*way[0]+o[1].y*way[1] > .9][:1]: m.add([tuple(c+e*a+n*.034+Vector((0, 0, z))) for a, z in ((-w/2+.01, .008), (w/2-.01, .008), (w/2-.01, h-.01), (-w/2+.01, h-.01))], [(0, 1, 2, 3)], 'nWarm')


# ---------- an empty plot, and a home that is built ----------
def plot(m, f, v):
    m.ground(2, 'nEarth', .1); P = [(-.86, -.86), (.86, -.86), (.86, .86), (-.86, .86)]
    for i in range(4):
        (x, y), (X, Y) = P[i], P[(i+1) % 4]; [m.rod((x+(X-x)*t, y+(Y-y)*t, 0), (x+(X-x)*t, y+(Y-y)*t, .17), .017, .012, 'nPlankL', 6) for t in (0, .5)]; m.rod((x, y, .14), ((x+X)/2, (y+Y)/2, .13), .008, None, 'nCurd', 4); m.rod(((x+X)/2, (y+Y)/2, .13), (X, Y, .14), .008, None, 'nCurd', 4)
    for i in range(5): m.rod((-.4, .2+(i % 3)*.07, .035+i//3*.06), (.3, .2+(i % 3)*.07, .035+i//3*.06), .033, None, 'nPost', 8); m.rod((.3, .2+(i % 3)*.07, .035+i//3*.06), (.304, .2+(i % 3)*.07, .035+i//3*.06), .027, None, 'cut', 8)
    puddle(m, -.45, -.4, 1.2); weeds(m, (.5, -.5, .1), (-.66, .6, .12), (.7, .66, .09), (.05, -.7, .08)); [m.cyl(x, y, 0, .07, .07, .06, 'nPost', 10) or m.cyl(x, y, .07, .075, .052, None, 'cut', 10) for x, y in ((.5, .0), (-.62, .08))]
def homesite(m, f, v):
    """Posts first, then woven twigs, then clay. One half of the roof is on. f = the floors that stand."""
    m.ground(2, 'nEarth', .06, .012, .03); R = (-.68, -.56, .68, .6); x0, y0, x1, y1 = R; w, d = 1.36, 1.16; H = f*F; xs = [x0+w*i/4 for i in range(5)]; ys = [y0+d*i/3 for i in range(4)]; m.box(x0-.02, y0-.02, 0, x1+.02, y1+.02, .05, 'nTuff'); m.box(x0+.04, y0+.04, .05, x1-.04, y1-.04, .056, 'nMud')
    for x in xs:
        for y in (y0, y1): m.box(x-.024, y-.024, .05, x+.024, y+.024, H, 'nPlankL')
    for y in ys[1:3]: [m.box(x-.024, y-.024, .05, x+.024, y+.024, H, 'nPlankL') for x in (x0, x1)]
    for k in range(f):
        z = k*F; [m.box(x0-.03, y-.03, z+F-.035, x1+.03, y+.03, z+F+.01, 'nPostL') or m.box(y0*0+x-.03, y0-.03, z+F-.035, x+.03, y1+.03, z+F+.01, 'nPostL') for x, y in ((x0, y0), (x1, y1))]; k and m.box(x0+.03, y0+.03, z-.01, x1-.03, y1-.03, z+.006, 'nPlank')
        for s, L, n in (('f', w, 4), ('r', d, 3), ('b', w, 4), ('l', d, 3)):
            for i in range(n):
                u0, u1 = L*i/n+.024, L*(i+1)/n-.024; kind = (i*2+ord(s)+k) % 3 if k < f-1 or f == 1 else (i+ord(s)) % 4; a = z+(.05 if k == 0 else .01)
                if s == 'f' and k == 0 and i == 1: continue
                if kind == 0: m.on(R, s, u0, u1, a, z+F-.035, -.02, .0, 'nClayL'); m.on(R, s, u0, u1, a, a+.05, -.0, .004, 'nClayD')
                elif kind == 1: m.on(R, s, u0, u1, a, z+F-.1, -.02, -.008, 'nMud'); [m.on(R, s, u0+.008*(j % 2), u1-.01*((j+1) % 2), a+.03*j, a+.03*j+.02, -.01, .004, 'nPlankL' if j % 2 else 'nPlank') for j in range(int((F-.14)/.03))]
                else: m.rod(*[(Vector((x0+u, y0, z_)) if s == 'f' else Vector((x1, y0+u, z_)) if s == 'r' else Vector((x1-u, y1, z_)) if s == 'b' else Vector((x0, y1-u, z_))) for u, z_ in ((u0, a), (u1, z+F-.04))], .014, None, 'nPostL', 5)
    my = (y0+y1)/2; t = H+.52; o = .1; m.rod((x0-.06, my, t), (x1+.06, my, t), .026, None, 'nPostL', 7)
    for i in range(9): x = x0+w*i/8; [m.rod((x, y_, H-.52*o/(d/2)), (x, my, t), .016, None, 'nPlankL' if i % 2 else 'nPost', 6) for y_ in (y0-o, y1+o)]
    for s in (-1, 1): [m.rod((x0-.05, my+s*(d/2+o)*(1-q), H-.06+(t-H+.06)*q), (x1+.05, my+s*(d/2+o)*(1-q), H-.06+(t-H+.06)*q), .009, None, 'nWand', 5) for q in (.2, .4, .6, .8)]
    skin(m, (x1+.05, y1+o, H-.07), (x0+.34, y1+o, H-.07), (x0+.5, my+.16, t-.14), (x1+.05, my+.16, t-.14), .052, 8, lambda u, v_, i, j: ('tileReedC', 'nReedCut', 'tileReedA')[m.r.randrange(3)], .036, .5); skin(m, (x0-.05, y0-o, H-.07), (x0+.5, y0-o, H-.07), (x0+.42, my-.34, H+.22), (x0-.05, my-.34, H+.22), .052, 4, lambda u, v_, i, j: ('tileReedC', 'nReedCut', 'tileReedA')[m.r.randrange(3)], .036, .5)
    for x in (x0-.14, x0+.42, x1+.14): m.rod((x, y0-.2, 0), (x, y0-.2, H+.12), .017, .013, 'nPost', 6) # poles and boards to stand on
    for x in (-.5, .5): m.rod((x, y1+.22, 0), (x, y1+.22, H+.1), .017, .013, 'nPost', 6)
    for k in range(f): z = k*F+.26; m.box(x0-.16, y0-.24, z, x1+.16, y0-.1, z+.018, 'nPlankL'); m.rod((x0-.18, y0-.2, z-.01), (x1+.18, y0-.2, z-.01), .012, None, 'nPostL', 5); m.box(-.56, y1+.12, z+.1, .56, y1+.26, z+.118, 'nPlank')
    m.ladder((x1-.1, y0-.42, 0), (x1-.1, y0-.22, .3), .1, 6)
    for i in range(7): a = .02*(i % 3); m.rod((-.92+.0, .18+.075*(i % 4), .05+.075*(i//4)), (-.78+a, .18+.075*(i % 4)-.0, .05+.075*(i//4)), .04, .036, 'nReedCut', 7) # bundles of reed
    m.turn(.84, .5, .012, [(.13, 0), (.15, .07), (.13, .07), (.11, .04)], 'nPlank', 12); m.cyl(.84, .5, .045, .06, .115, None, 'nClayD', 12); m.rod((.84, .5, .06), (.93, .36, .36), .009, None, 'nPlankL', 5); m.dome(.84, .16, .01, .13, 'nClay', .6, 11); [m.rod((-.3+.02*(i % 2), -.9+.04*(i % 3), .03+.045*(i//3)), (.3, -.9+.04*(i % 3), .03+.045*(i//3)), .019, None, 'nPlankL' if i % 2 else 'nPostL', 6) for i in range(6)]


H = house
MODELS = {
    'nplot': (plot, 2, [1], 1), 'nhomesite': (homesite, 2, [1, 2, 3, 4], 1),
    'nhome0': (H(home0), 2, [1], 3), 'nhome1': (H(home1), 2, [1, 2], 3), 'nhome1s': (H(home1s), 2, [1, 2], 3), 'nhome2': (H(home2), 2, [1, 2, 3], 3), 'nhome2s': (H(home2s), 2, [1, 2, 3], 3), 'nhome3': (H(home3), 2, [1, 2, 3, 4], 3),
    'nhome4': (H(home4), 2, [1, 2, 3, 4], 3), 'nhome4foot': (part(foot), 2, [1], 3), 'nhome4mid': (part(lambda q, v: mid(q, v, F)), 2, [1], 3), 'nhome4top': (part(lambda q, v: top(q, v, F)), 2, [1], 3),
    'nhome2_cloth': (cloths(home2), 2, [1, 2, 3], 3), 'nhome2s_cloth': (cloths(home2s), 2, [1, 2, 3], 3), 'nhome3_cloth': (cloths(home3), 2, [1, 2, 3, 4], 3), 'nhome4_cloth': (cloths(lambda q, f, v: (foot(q, v, F, f > 1), f == 1 and lid(q, v, F))), 2, [1, 2], 3),
    'nhome1_roof': (marks(home1, 'reed'), 2, [1], 9), 'nhome2_roof': (marks(home2, 'oak'), 2, [1], 9), 'nhome3_roof': (marks(home3, 'tile'), 2, [1], 9), 'nhome4_vine': (vine, 2, [1, 2, 3], 3), 'nhome4_lamp': (lamp, 2, [1], 3),
    'nhome0_burns': (burns(home0), 2, [1], 9), 'nhome1_burns': (burns(home1), 2, [1, 2], 9), 'nhome2_burns': (burns(home2), 2, [1, 2, 3], 9), 'nhome3_burns': (burns(home3), 2, [1, 2, 3, 4], 9), 'nhome4_burns': (burns(home4), 2, [1, 2], 9),
}

"""What the forest at Noviomagus works with: the tanner and the cheese room at work, the cattle yard, the brewhouse under reed, and the
road of split logs. The tanner and the cheese room themselves are in north.py.

Found: cattle that stood inside, a road of logs over wet ground (many in the Dutch bogs, and Roman ones along the Rhine), tubs for tanning,
beer in casks. A guess: every yard as a whole, the rack for hay, the milking shed, and who did which work.
"""
import math
from mathutils import Vector
import beer
import fire
import north
import north_people
from kit import S
from north import TAU, wattlefence
from north_homes import REED, cabbages, hay, logs, puddle, weeds
from people import body, put
from woodland import litter, spray
from workplaces import litterA

def on(building): # a picture that lies on a building
    def begin(m, how='lit'): m.r.seed(8); building(m, 1, 0); m.cover(how)
    return begin

# ---------- people at their work ----------
LOOKS = north_people.LOOKS
def tanner_work(m, f, v):
    """He stands behind the tubs, and turns the skins in the bark with a pole."""
    on(north.ntanner)(m); a = TAU*(f-1)/6; c, s = math.cos(a), math.sin(a); tip = Vector((-.35, -.28, .07)); x, y = -.34, .08
    def man(q):
        # in his own frame he looks to -y; the tub lies there
        top = (.02+.035*c, -.15-.03*s, .4); low = (-.01+.03*c, -.19-.03*s, .29); P = dict(hip=(0, 0, .186), lean=.2+.07*s, nod=.22, turn=.06*c, feet=((-.045, -.045, 0), (.05, .04, 0)), hands=[low, top]); B = north_people.dress(q, 'ntannerman', P)
        h, l = Vector(B['right']), Vector(B['left']); d = (l-h).normalized(); q.rod(h-d*.09, h+d*.47, .011, .009, 'nPlankL', 6)
    put(m, man, x, y, .014, math.atan2(tip.x-x, -(tip.y-y)))
    m.prism([(-.35+.07*math.cos(a+k*TAU/7)*(1+.2*math.sin(k*2)), -.28+.06*math.sin(a+k*TAU/7)) for k in range(7)], .079, .085, 'nHideR') # the skins go round
def cheese_work(m, f, v):
    """She presses the whey out of the curd with both hands."""
    on(north.ncheese)(m); i = f-1; down = (0, .02, .045, .05, .03, .01)[i]
    def woman(q):
        P = dict(hip=(0, 0, .19), lean=.3+down*2, nod=.2, turn=0, feet=((-.035, -.02, 0), (.035, .03, 0)), hands=[(-.045, -.19, .2-down), (.045, -.2, .2-down)]); north_people.dress(q, 'ndairy', P)
    put(m, woman, -.1, -.6, .014, -math.pi/2); m.ball(-.36, -.58, .17-down*.8, .075, 'linen', .7-down*3, 10); m.rod((-.36, -.58, .2-down*.8), (-.36, -.58, .235-down*.8), .02, .034, 'linen', 7)
    i in (2, 3, 4) and [m.ball(-.25-.02*k, -.58+.03*k, .12-.02*i+.01*k, .011, 'nCurd', 1, 5) for k in range(3)]


# ---------- the cattle yard ----------
STALLS = ((-.5, -.02, .1), (.02, -.04, -.12), (.5, -.02, .06), (-.42, -.58, 1.35), (.2, -.62, -1.75), (.62, -.5, 2.9)) # where a cow stands or lies, and which way
def byre(m, f, v):
    """A long open shed under reed, a rack for hay along its back wall, hurdles round wet straw. f: 1 summer, 2 winter with the hay of a year."""
    m.r.seed(401); m.ground(2, 'nEarth', .06, .012, .03); m.prism([(-.86, -.84), (.5, -.88), (.88, -.5), (.84, .3), (-.86, .34)], .012, .018, 'nMud'); litterA(m, 0, .1, .8, .34, 46, 26); f == 2 and litterA(m, -.1, -.4, .7, .4, 46, 26)
    R = (-.86, .22, .86, .84); x0, y0, x1, y1 = R; h = .5; m.box(x0, y1-.03, 0, x1, y1, h-.05, 'nPlank'); [m.box(x0, y1-.036, .075*i, x1, y1-.028, .075*i+.008, 'nPost') for i in range(1, 6)]; north.daubed(m, R, 'b', x1-x0, 0, h-.05, 'nClay', ((.5, .1, .2, .12),))
    for s in (x0, x1-.03): m.box(s, y0+.2, 0, s+.03, y1, h-.05, 'nPlank')
    for x in (x0+.03, -.29, .29, x1-.03): m.rod((x, y0, 0), (x, y0, h+.02), .028, .024, 'nPostL', 7); m.rod((x, y0, h-.1), (x+(.09 if x < .5 else -.09), y0, h), .014, None, 'nPost', 5)
    m.rod((x0-.03, y0, h), (x1+.03, y0, h), .025, None, 'nPost', 7); north.reed(m, *R, h, .46, .1, .3, .3, .6, .075, .055, 8)
    m.rod((x0+.06, y1-.08, .34), (x1-.06, y1-.08, .34), .013, None, 'nPostL', 5); m.rod((x0+.06, y1-.05, .14), (x1-.06, y1-.05, .14), .013, None, 'nPostL', 5); [m.rod((x0+.1+.1*i, y1-.06, .14), (x0+.1+.1*i, y1-.1, .34), .007, None, 'nPlankL', 4) for i in range(16)]
    for i in range(16 if f == 2 else 6): m.ball(x0+.12+.1*i, y1-.1, .25+.02*(i % 3), .055, 'nHay' if i % 2 else 'nHayL', .9, 7)
    wattlefence(m, ((-.95, .2), (-.95, -.95), (.12, -.95)), .17); wattlefence(m, ((.52, -.95), (.95, -.95), (.95, .2)), .17); m.at(.14, -.95, 0, .5); [m.rod((.0, 0, z), (.36, 0, z), .012, None, 'nPlankL', 5) for z in (.05, .11, .17)]; m.rod((.36, 0, 0), (.36, 0, .2), .014, None, 'nPost', 5); m.at() # a hurdle stands open
    m.rod((-.84, -.62, .07), (-.84, -.2, .07), .085, None, 'nPost', 10); m.box(-.9, -.6, .1, -.78, -.22, .157, 'nPlankL'); m.box(-.885, -.585, .13, -.795, -.235, .159, 'nPool') # an oak trunk, hollowed
    for x, y, r in (((.76, -.78, .1), (.66, -.84, .07)) if f == 1 else ((.72, -.72, .17), (.58, -.82, .11), (.82, -.54, .1))): m.dome(x, y, .014, r, 'nMuck', .66, 11)
    m.rod((.8, -.7, .06), (.9, -.56, .42), .01, None, 'nPlankL', 5); m.turn(-.66, .3, .014, [(.05, 0), (.062, .1), (.054, .1), (.046, .08)], 'nPlankL', 11); m.cyl(-.66, .3, .09, .1, .05, None, 'nCurd', 11); m.cyl(-.76, .4, .08, .1, .062, None, 'nPlankL', 10); [m.rod((-.76+.04*math.cos(a), .4+.04*math.sin(a), .08), (-.76+.06*math.cos(a), .4+.06*math.sin(a), 0), .009, None, 'nPost', 5) for a in (.3, 2.4, 4.5)]
    f == 1 and puddle(m, .3, -.3, 1.3); weeds(m, (-.9, .92, .11), (.4, .93, .1), (.92, .9, .09))
def byre_cow(m, f, v): # f = one of two pictures at rest, v = the place
    x, y, turn = STALLS[v]; on(byre)(m, 'lit'); coat, patch = (('nCowR', 'nCowW'), ('nCowK', 'nCowK'), ('nCowD', 'nCowD'), ('nCowW', 'nCowR'), ('nCowR', 'nCowR'), ('nCowD', 'nCowW'))[v]; put(m, lambda q: north_people.cow(q, ((v+2*f) % 4)/4, False, coat, patch), x, y, .018, turn)


# ---------- the brewhouse of Comum under a roof of this country ----------
def loft(m):
    """The house of the brewer: closed plaster on a foot of tuff, slats in the gables where the malt dries, and a short flue."""
    R = (-.81, .04, .38, .8); x0, y0, x1, y1 = R; w, d, h, rise = x1-x0, y1-y0, .6, .56; my = (y0+y1)/2; m.box(x0, y0, 0, x1, y1, h, 'nClay'); m.box(x0-.02, y0-.02, 0, x1+.02, y1+.02, .1, 'nTuff'); m.box(x0-.027, y0-.027, .095, x1+.027, y1+.027, .112, 'nTuffL')
    for s_, L in (('f', w), ('r', d), ('b', w), ('l', d)): north.skinned(m, R, s_, L, .11, h, 'nPlas', (L*.36, L*.74), ((L*.3, .34),))
    m.on(R, 'f', .62, .94, 0, .47, 0, .03, 'nPostL'); m.on(R, 'f', .65, .91, .01, .44, .02, .034, 'dark'); m.on(R, 'f', .91, 1.13, .02, .44, .02, .04, 'nPlank'); north.light(m, R, 'f', .3, .3, .13, .12, 'nGreen'); north.light(m, R, 'b', .86, .3, .13, .12, 'nGreen'); m.door(R, 'b', .34, .22, .4, 'nPlank', 'nPostL'); north.light(m, R, 'l', .4, .3, .13, .12, 'nGreen'); north.light(m, R, 'r', .24, .3, .12, .12, 'nGreen')
    for x, s_ in ((x0, 'l'), (x1, 'r')):
        m.add([(x, y0, h), (x, y1, h), (x, my, h+rise)], [(0, 1, 2)], 'nPlas'); u = d/2; m.on(R, s_, u-.13, u+.13, h+.04, h+.27, .0, .016, 'nPostL'); m.on(R, s_, u-.11, u+.11, h+.06, h+.25, .012, .02, 'dark'); [m.on(R, s_, u-.11, u+.11, h+.07+.045*i, h+.09+.045*i, .016, .034, 'nPlankL') for i in range(4)]
    o = .1; dz = rise*o/(d/2); paint = lambda u, t, i, j: 'tileReedM' if math.sin(u*8+1)+math.sin(u*21+j)*.5-t*2 > .9 and m.r.random() < .7 else REED[m.r.randrange(5)]
    for a, b, y in ((x0-o, x1+o, y0-o), (x1+o, x0-o, y1+o)): A, B, C, D = (a, y, h-dz), (b, y, h-dz), (b, my, h+rise), (a, my, h+rise); north.skin(m, A, B, C, D, .052, 11, paint, .036, .55); m.add([(a, y, h-dz-.055), (b, y, h-dz-.055), (b, y, h-dz+.036), (a, y, h-dz+.036)], [(0, 1, 2, 3)], 'nReedCut')
    for x in (x0-o, x1+o): [m.rod((x, y, h-dz+.01), (x, my, h+rise+.01), .03, None, 'tileReedD', 6) for y in (y0-o, y1+o)]
    t = h+rise; fall = rise/(d/2)
    for s_ in (-1, 1):
        for i in range(28): a, b = x0-o+(w+2*o)*i/28, x0-o+(w+2*o)*(i+1)/28; e = .12+m.r.uniform(-.018, .022); m.add([(a, my, t+.05), (b, my, t+.05), (b, my+s_*e, t-e*fall+.055), (a, my+s_*e, t-e*fall+.055)], [(0, 1, 2, 3)], ('nHeath', 'nHeathL', 'nHeath')[m.r.randrange(3)])
        m.rod((x0-o, my+s_*.075, t-.075*fall+.064), (x1+o, my+s_*.075, t-.075*fall+.064), .0105, None, 'nWand', 5)
    for i in range(8): x = x0-.04+.18*i; [m.rod((x+.02*s_, my, t+.063), (x-.02*s_, my+s_*.11, t-.11*fall+.064), .009, None, 'nWand', 5) for s_ in (-1, 1)]
    m.box(-.62, .18, h, -.42, .38, t+.12, 'nTuff'); m.box(-.645, .155, t+.1, -.395, .405, t+.14, 'nTuffL'); m.box(-.58, .22, t+.14, -.46, .34, t+.144, 'dark') # the flue over the malt
    # a small roof keeps the rain from the kettle
    for p in ((-.93, -.9), (-.36, -.9)): m.rod((*p, 0), (*p, .62), .026, .022, 'nPostL', 7)
    m.rod((-.97, -.9, .61), (-.32, -.9, .61), .022, None, 'nPost', 6); north.skin(m, (-.99, -.97, .62), (-.3, -.97, .62), (-.3, .0, .56+.26), (-.99, .0, .56+.26), .052, 9, paint, .034, .5); m.add([(-.99, -.97, .575), (-.3, -.97, .575), (-.3, -.97, .655), (-.99, -.97, .655)], [(0, 1, 2, 3)], 'nReedCut'); [m.rod((x, -.95, .6), (x, .02, .8), .018, None, 'nPost', 5) for x in (-.96, -.33)]
def brewhouse(m, f, v):
    """What stands in the yard is from beer.py. The house is from here: no posts show in its walls, for nobody found such a wall in this land."""
    keep = beer.drying_loft; beer.drying_loft = loft
    try: beer.brewhouse(m, f, v)
    finally: beer.drying_loft = keep
    swap = {'earth': 'nEarth', 'pave': 'nTuffL'}; done = {}
    for mt, (V, Q) in m.p.items(): W, R = done.setdefault(swap.get(mt, mt), ([], [])); n = len(W); W.extend(V); R.extend(tuple(i+n for i in q) for q in Q)
    m.p = done; weeds(m, (-.93, .93, .1), (.9, .9, .11))
def brewhouse_work(m, f, v):
    m.r.seed(8); keep = beer.brewhouse; beer.brewhouse = lambda q, *a: (setattr(beer, 'brewhouse', keep), brewhouse(q, 1, 0))
    try: beer.mash(m, f, v)
    finally: beer.brewhouse = keep


# ---------- roads and wet ground ----------
def log_road(m, f, v):
    """Split logs side by side, across the way, on two long ones. f: 1 straight, 2 a bend, 3 three ways, 4 a crossing, 5 its end, 6 broken and mended."""
    m.r.seed(411+f); E = .5
    def row(a, b, along='y', skip=()):
        n = round((b-a)/.083)
        for i in range(n):
            if i in skip: continue
            t = a+(b-a)*(i+.5)/n; j, k = .022*((i*7) % 3), .012*((i*5) % 3-1); c = ('nPlank', 'nPost', 'nPlankL', 'nPost', 'nPlank')[(i*3+f) % 5]; z = .03+.006*(i % 2); p, q = (-.3-j, t+k), (.29+j, t-k); p, q = (p, q) if along == 'y' else ((p[1], p[0]), (q[1], q[0])); m.rod((*p, z), (*q, z), .036, .033, c, 7)
            for e, o in ((p, q), (q, p)): d = Vector((e[0]-o[0], e[1]-o[1])).normalized()*.003; m.rod((e[0], e[1], z), (e[0]+d.x, e[1]+d.y, z), .028, None, 'cut' if i % 4 == 0 else 'nPlankL', 7)
    def under(a, b, along='y'):
        for s in (-.2, .2): p, q = (s, a), (s, b); p, q = (p, q) if along == 'y' else (p[::-1], q[::-1]); m.rod((*p, .008), (*q, .008), .02, None, 'nPost', 6)
    mud = {1: [(-.4, -E), (.4, -E), (.38, 0), (.41, E), (-.4, E), (-.37, 0)], 5: [(-.4, -E), (.4, -E), (.37, .1), (.2, .3), (-.24, .28), (-.38, .1)], 6: [(-.42, -E), (.4, -E), (.42, 0), (.41, E), (-.4, E), (-.42, 0)], 2: [(-.4, -E), (.4, -E), (.42, -.4), (E, -.4), (E, .4), (-.2, .4), (-.4, .2)], 3: [(-.4, -E), (.4, -E), (.42, -.4), (E, -.4), (E, .4), (.4, .41), (.4, E), (-.4, E)], 4: [(-.4, -E), (.4, -E), (.41, -.41), (E, -.4), (E, .4), (.4, .41), (.4, E), (-.4, E), (-.41, .4), (-E, .4), (-E, -.4), (-.4, -.4)]}[f]
    m.prism(mud, .0, .004, 'nMud')
    if f == 1: under(-E, E); row(-E, E)
    if f == 5: under(-E, .1); row(-E, .0); [m.rod((-.2+.05*i, .07+.05*i, .012), (.22-.06*i, .12+.05*i, .012), .026, None, 'nPost', 6) for i in range(3)]
    if f == 6: under(-E, E); row(-E, E, skip=(5, 6)); m.prism([(-.24, -.05), (.0, -.09), (.26, -.04), (.22, .09), (-.18, .08)], .004, .008, 'nPool'); m.rod((-.34, .02, .05), (.36, -.03, .055), .03, None, 'nPlankL', 7); m.box(-.3, .17, .066, .28, .23, .08, 'cut')
    if f == 2: under(-E, .3); under(-.3, E, 'x'); row(-E, -.25); row(.25, E, 'x'); [m.rod((.24, -.24, .034), (.24-.6*math.cos(a)*1.02, -.24+.6*math.sin(a)*1.02, .034+.005*(i % 2)), .02, .05, ('nPlank', 'nPost', 'nPlankL')[i % 3], 7) for i, a in enumerate([.08+1.42*i/8 for i in range(9)])]
    if f == 3: under(-E, E); under(.3, E, 'x'); row(-E, E); row(.36, E, 'x')
    if f == 4: under(-E, E); row(-E, E); [row(a, b, 'x') for a, b in ((-E, -.36), (.36, E))]
    [spray(m, x, y, .004, .07, ('leafB', 'brushL', 'fern'), x*9+f) for x, y in ((-.43, .3), (.44, -.3))] if f in (1, 5, 6) else None
def pool(m, f, v): # f: 1 rain in the ruts, 2 the same with ice
    m.r.seed(421+v); w, d, n = ((.2, .1, 13), (.3, .09, 15), (.14, .1, 11), (.26, .15, 15))[v]; P = lambda k: [(k*w*math.cos(i*TAU/n)*(1+.18*math.sin(i*2.3+v)), k*d*math.sin(i*TAU/n)*(1+.15*math.sin(i*3.1))) for i in range(n)]
    m.prism(P(1.16), 0, .003, 'nMud'); m.prism(P(1), .003, .005, 'nPool' if f == 1 else 'nIce'); m.prism([(x*.5-.03, y*.34+.02) for x, y in P(1)], .005, .006, 'nPoolL' if f == 1 else 'nIceL')
    if f == 2: [m.rod((w*.7*math.cos(a), d*.7*math.sin(a), .007), (-w*.3*math.cos(a+.6), -d*.3*math.sin(a+.6), .007), .004, None, 'nIceL', 4) for a in (.4, 2.2, 4.4)]
S.update({'nPoolL': ('#9aa9ae', '#82929a', 9, ''), 'nIce': ('#b7c6cb', '#a3b4bb', 7, ''), 'nIceL': ('#e0eaea', '#cbd8da', 7, '')})
def leaves(m, f, v): m.r.seed(431+v); [litter(m, x, y, .38, 7*v+i, ('fallA', 'fallC', 'fallB') if f == 1 else ('fallB', 'fernD', 'nOakFB'), count=(34, 20, 26, 44)[v]) for i, (x, y) in enumerate(((0, 0), (.12, -.1), (-.14, .08))[:1+v % 3])]

def roofs_of(R, z, rise, o): # the edges of a roof, for the flames
    x0, y0, x1, y1 = R[0]-o, R[1]-o, R[2]+o, R[3]+o; my = (y0+y1)/2; return lambda shape: [(Vector((x0, y0, z)), Vector((x1, y0, z)), Vector((0, my-y0, rise))), (Vector((x1, y1, z)), Vector((x0, y1, z)), Vector((0, my-y1, rise))), (Vector((x1, y0, z)), Vector((x1, y1, z)), Vector((-.4, 0, rise))), (Vector((x0, y1, z)), Vector((x0, y0, z)), Vector((.4, 0, rise)))]
MODELS = {
    'ntanner_work': (tanner_work, 2, range(1, 7), 1), 'ncheese_work': (cheese_work, 2, range(1, 7), 1), 'nbyre': (byre, 2, [1, 2], 1), 'nbyre_cow': (byre_cow, 2, [1, 2], len(STALLS)), 'nbrewhouse': (brewhouse, 2, [1], 1), 'nbrewhouse_work': (brewhouse_work, 2, range(1, 7), 1),
    'ntanner_burns': (fire.burns(north.ntanner, 1, roofs_of((-.9, .4, .5, .88), .4, .5, .13)), 2, [1], 3), 'ncheese_burns': (fire.burns(north.ncheese, 1, roofs_of((-.84, .02, .7, .86), .62, .6, .1)), 2, [1], 3), 'nbyre_burns': (fire.burns(byre, 1, roofs_of((-.86, .22, .86, .84), .44, .46, .1)), 2, [1], 3), 'nbrewhouse_burns': (fire.burns(brewhouse, 1, roofs_of((-.81, .04, .38, .8), .5, .56, .1)), 2, [1], 3),
    'nlogroad': (log_road, 1, [1, 2, 3, 4, 5, 6], 1), 'npool': (pool, 1, [1, 2], 4), 'nlitter': (leaves, 1, [1, 2], 4)}
ONE_SIDE = {'npool', 'nlitter'}
NO_SHADE = {'nlogroad', 'npool', 'nlitter'}

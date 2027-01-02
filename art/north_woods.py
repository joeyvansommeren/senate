"""The woods round Noviomagus. Stages of everything with leaves: 1 summer, 2 autumn, 3 bare, 4 spring, when the leaves are pale.

Found in the soil of the Dutch river land, as pollen and as wood for building: oak, alder, willow, hazel, and beech on the higher sand. I did
not open those reports one by one, so each place in the picture is a guess. What is sure is how these trees grow.
"""
import math
from mathutils import Vector
import north
from hewing import lean
from kit import Model, S
from north import LEAF, TAU, a_alder, a_beech
from woodland import bough, litter, spray

S.update({
    'nOakT': ('#6a5a49', '#52443a', 9, ''), 'nOakA': ('#55703a', '#43592e', 14, ''), 'nOakB': ('#3d5529', '#2f4422', 14, ''), 'nOakC': ('#7b9049', '#66793c', 14, ''), 'nOakFA': ('#8d6a35', '#755528', 14, ''), 'nOakFB': ('#6c4f28', '#573e1f', 14, ''), 'nOakFC': ('#ac8743', '#927036', 14, ''),
    'nWilT': ('#7a6c58', '#635646', 9, ''), 'nWilA': ('#86966a', '#6f7f55', 14, ''), 'nWilB': ('#667650', '#53623f', 14, ''), 'nWilC': ('#a9b58a', '#919d73', 14, ''), 'nWilFA': ('#b3a052', '#998842', 14, ''), 'nWilFB': ('#8b7c40', '#736632', 14, ''), 'nWilFC': ('#cbbb70', '#b2a25a', 14, ''), 'nOsier': ('#a8793f', '#8c6231', 9, ''),
    'nHazA': ('#6d8a42', '#587234', 14, ''), 'nHazB': ('#4f6930', '#3e5426', 14, ''), 'nHazC': ('#93a95c', '#7d924b', 14, ''), 'nHazFA': ('#c39b3f', '#a78333', 14, ''), 'nHazFB': ('#94742f', '#7b5f26', 14, ''), 'nHazFC': ('#dbb95c', '#c2a04a', 14, ''), 'nLamb': ('#cdbb6e', '#b3a158', 9, ''),
    'beechSA': ('#8fae52', '#799643', 14, ''), 'beechSB': ('#71903e', '#5d7932', 14, ''), 'beechSC': ('#b5cb76', '#9fb663', 14, ''), 'aldSA': ('#6f8a48', '#5b743a', 14, ''), 'aldSB': ('#536d38', '#43592d', 14, ''), 'aldSC': ('#93a962', '#7d924f', 14, ''), 'nOakSA': ('#9a9a4c', '#83833d', 14, ''), 'nOakSB': ('#7a7c3b', '#65672f', 14, ''), 'nOakSC': ('#bbb76a', '#a39f57', 14, ''), 'nWilSA': ('#a3b56c', '#8c9e58', 14, ''), 'nWilSB': ('#839552', '#6d7e42', 14, ''), 'nWilSC': ('#c3d08f', '#adba79', 14, ''), 'nHazSA': ('#92ab55', '#7c9445', 14, ''), 'nHazSB': ('#73893f', '#5f7333', 14, ''), 'nHazSC': ('#b7ca7a', '#a1b466', 14, ''),
    'alderCut': ('#c8703f', '#ac5b30', 9, ''), 'beechCut': ('#e0c6a0', '#c9ab82', 9, ''), 'nHolly': ('#2f5235', '#234029', 14, ''), 'nHollyL': ('#4f7a4c', '#3f653d', 14, ''), 'nCap': ('#c99d62', '#ad824b', 9, ''), 'nCapL': ('#e6cfa2', '#cfb585', 9, ''), 'nBracken': ('#a8692f', '#8b5425', 14, ''), 'nBrackenL': ('#c68a45', '#aa7236', 14, '')})
LEAF['beech'][4] = ('beechSB', 'beechSA', 'beechSC'); LEAF['alder'][4] = ('aldSB', 'aldSA', 'aldSC')
OAK = {1: ('nOakB', 'nOakA', 'nOakC'), 2: ('nOakFB', 'nOakFA', 'nOakFC'), 3: None, 4: ('nOakSB', 'nOakSA', 'nOakSC')}
WILLOW = {1: ('nWilB', 'nWilA', 'nWilC'), 2: ('nWilFB', 'nWilFA', 'nWilFC'), 3: None, 4: ('nWilSB', 'nWilSA', 'nWilSC')}
HAZEL = {1: ('nHazB', 'nHazA', 'nHazC'), 2: ('nHazFB', 'nHazFA', 'nHazFC'), 3: None, 4: ('nHazSB', 'nHazSA', 'nHazSC')}
FLOOR = {1: ('fernD', 'logmoss', 'fallB'), 2: ('fallA', 'fallC', 'fallB'), 3: ('fallB', 'fernD', 'fallA'), 4: ('fallB', 'logmoss', 'beechSB')}
UNDER = {1: ('leafB', 'brushL', 'fern'), 2: ('fernD', 'rustA', 'goldL'), 3: ('fernD', 'hayA', 'logmoss'), 4: ('beechSA', 'brushL', 'beechSC')}
def duff(m, x, y, reach, seed, f, n=1.): litter(m, x, y, reach, seed, FLOOR[f], count=int({1: 12, 2: 46, 3: 26, 4: 16}[f]*n))
def foot(m, r, mat, n=5, turn=0.): [m.rod((math.cos(a)*r*2.1, math.sin(a)*r*2.1, 0), (0, 0, r*1.5), r*.3, r*.5, mat, 6) for a in [turn+i*TAU/n for i in range(n)]]

# ---------- single trees ----------
def an_oak(m, f, v, k=1., x=0, y=0):
    """In a closed wood an oak goes up before it goes wide. Two or three heavy arms bend, and the crown has gaps."""
    m.at(x, y, 0, v*2.3+x*3); L = OAK[f]; knee, fork = ((.03, -.03, .24*k), (-.02, .02, .5*k)) if v % 2 == 0 else ((-.05, .02, .2*k), (.05, -.02, .42*k)); m.rod((0, 0, 0), knee, .088*k, .072*k, 'nOakT', 10); m.rod(knee, fork, .072*k, .058*k, 'nOakT', 9); m.ball(*knee, .0735*k, 'nOakT', 1, 10); foot(m, .075*k, 'nOakT', 5, v)
    arms = ((.02, .05, 1.18, .24), (.38, .08, .82, .22), (-.36, -.14, .74, .22), (.2, -.28, .98, .19), (-.1, .36, .92, .2), (-.26, .18, 1.08, .18)) if v % 2 == 0 else ((-.05, -.02, 1.0, .25), (.42, .1, .68, .21), (-.44, .02, .6, .21), (.08, -.36, .72, .2), (.06, .36, .8, .2), (.26, -.14, .94, .18))
    for i, (a, b, z, r) in enumerate(arms): bough(m, fork, (a*k, b*k, z*k), r*k, L, 31+i*3+v*19, .7, 'nOakT', .034*k, fullness=1.05)
    m.at()
def a_willow(m, f, v, k=1., x=0, y=0):
    """Cut back to the head every few years, for baskets and hurdles. A thick grey post with a bush of rods, orange when they are bare."""
    m.at(x, y, 0, v*2+x); L = WILLOW[f]; H = (.52, .42)[v % 2]*k; m.rod((0, 0, 0), (.02, .0, H*.6), .09*k, .08*k, 'nWilT', 9); m.ball(.02, 0, H*.6, .081*k, 'nWilT', 1, 10); m.rod((.02, 0, H*.6), (.0, .01, H), .08*k, .105*k, 'nWilT', 9); m.ball(0, .01, H, .115*k, 'nWilT', .7, 10); foot(m, .08*k, 'nWilT', 4, .4)
    for i in range(22):
        a = i*2.4; q = (.1+.3*((i*7) % 10)/10)*k; h = H+(.62-.34*(q/k)+.06*math.sin(i*3))*k; tip = (q*math.cos(a), q*math.sin(a), h); mid = (tip[0]*.4, tip[1]*.4, H+(h-H)*.55); m.rod((.07*k*math.cos(a), .07*k*math.sin(a), H+.03), mid, .012*k, .009*k, 'nOsier', 5); m.rod(mid, tip, .009*k, .004, 'nOsier', 4)
        if L: # narrow leaves along each rod
            for j in range(9): t = .15+.85*j/8; p = [(1-t)*mid[c]+t*tip[c] for c in range(3)]; b = a+j*2.2; s = (.085-.04*t)*k; e = Vector((math.cos(b), math.sin(b), -.25)).normalized()*s; w = Vector((-math.sin(b), math.cos(b), 0))*s*.24; c = Vector(p); m.add([tuple(c), tuple(c+e*.5+w), tuple(c+e), tuple(c+e*.5-w)], [(0, 1, 2, 3)], L[(i+j) % 3])
            i % 3 == 0 and m.leaves(*[(mid[c]+tip[c])/2 for c in range(3)], .1*k, L, .9, 30, .04)
    m.at()
def a_hazel(m, f, v, k=1., x=0, y=0):
    """A bush of many straight stems. People cut it for fences and eat its nuts. Yellow catkins hang in the bare months."""
    m.at(x, y, 0, v*1.7+x*2); L = HAZEL[f]; n = (9, 7)[v % 2]
    for i in range(n):
        a = i*TAU/n+.3*v; q = (.17+.08*(i % 3))*k; h = (.62-.1*(i % 3))*k*(1, .84)[v % 2]; foot_ = (.05*math.cos(a)*k, .05*math.sin(a)*k, 0); tip = (q*math.cos(a), q*math.sin(a), h); m.rod(foot_, tip, .018*k, .008*k, 'nPostL', 5)
        if L: bough(m, (tip[0]*.6, tip[1]*.6, h*.55), tip, .135*k, L, 71+i+v*13, .8, 'nPostL', .012*k)
        else:
            for j in range(3): b = a+j*1.3-1.3; e = (tip[0]+.1*k*math.cos(b), tip[1]+.1*k*math.sin(b), h*(.8+.14*j)); m.rod((tip[0]*.8, tip[1]*.8, h*.78), e, .008*k, .004, 'nPostL', 4); m.rod(e, (e[0], e[1], e[2]-.06*k), .009, .007, 'nLamb', 4)
    L and m.leaves(0, 0, .5*k*(1, .84)[v % 2], .17*k, L, .8, 70, .045); m.at()
def tree(draw, seed, reach=.4):
    def model(m, f, v): m.r.seed(v+seed); draw(m, f, v); duff(m, 0, 0, reach, 3+v, f); [spray(m, .3*math.cos(i*1.9+v), .28*math.sin(i*1.9+v), .004, .08+.02*(i % 3), UNDER[f], i*1.3) for i in range(4)]
    return model
def young(m, f, v):
    """v: 0 beech, 1 alder, 2 oak. A beech keeps its dry leaves all winter when it is young."""
    m.r.seed(261+v); L = (LEAF['beech'], LEAF['alder'], OAK)[v][f]; bark = ('beechT', 'alderT', 'nOakT')[v]; L = ('fallB', 'fallA', 'fallB') if v == 0 and f == 3 else L; h = (.56, .62, .5)[v]; m.rod((0, 0, 0), (.01, 0, h*.5), .026, .019, bark, 6); m.rod((.01, 0, h*.5), (.0, 0, h*.95), .019, .008, bark, 5)
    for i, (x, y, z) in enumerate(((0, 0, 1), (.13, .03, .72), (-.12, -.04, .68), (.02, -.12, .58), (-.02, .11, .8))): bough(m, (.01, 0, h*(z-.3)), (x, y, h*z), (.11 if i else .13)*(.8 if f == 3 else 1), L, 5*i+v, .8, bark, .014)
    duff(m, 0, 0, .2, 6+v, f, .4); [spray(m, .15*math.cos(i*2.1), .15*math.sin(i*2.1), .003, .07, UNDER[f], i) for i in range(3)]
def shoot(m, f, v): # new stems from an old foot. f: 1 green, 2 without leaves
    m.r.seed(271+v); bark = ('beechT', 'alderT', 'nOakT')[v]; L = (LEAF['beech'], LEAF['alder'], OAK)[v][1]; m.rod((.08, .06, 0), (.08, .06, .07), .075, .065, bark, 9); m.cyl(.08, .06, .07, .076, .058, None, ('beechCut', 'alderCut', 'cut')[v], 9)
    for x, y, h in ((-.03, .0, .3), (.05, -.06, .24), (.17, .06, .27), (.06, .15, .2)): m.rod((x*.6+.03, y*.6+.02, .03), (x, y, h), .011, .006, bark, 5); m.leaves(x, y, h*.9, .062, L, .9, 26, .032) if f == 1 else [m.rod((x, y, h*.6), (x+.06*math.cos(a), y+.06*math.sin(a), h*.98), .006, .003, bark, 4) for a in (1, 3.2, 5)]
    duff(m, 0, 0, .22, 4, 3, .5)
def stump(m, f, v):
    """f: 1 a stump, 2 the tree has just gone. v: 0 beech, pale and grey, 1 alder, which turns red where the axe has been."""
    m.r.seed(281+v); r = (.125, .1)[v]; bark, cut = (('beechTD', 'beechCut'), ('alderT', 'alderCut'))[v]; x, y = -.06, .05; m.cyl(x, y, 0, .12, r*1.15, r, bark, 11); m.cyl(x, y, .12, .127, r*.92, None, cut if f == 2 else 'nPlankL', 11); m.cyl(x+.01, y, .127, .129, r*.4, None, 'woodL', 9)
    for i in range(5): a = i*TAU/5+.4; m.rod((x+math.cos(a)*r*1.9, y+math.sin(a)*r*1.9, 0), (x, y, r*.8), r*.3, r*.4, bark, 6)
    if f == 1: [m.ball(x+r*.9*math.cos(a), y+r*.9*math.sin(a), .06+.02*(i % 2), .03, 'tileReedM', .5, 7) for i, a in enumerate((3.6, 4.4, 5.2, .4))]; [m.cyl(x-.04+.05*i, y-.03, .127, .15, .007, None, 'nCapL', 5) or m.ball(x-.04+.05*i, y-.03, .152, .02, 'nCap', .6, 7) for i in range(3)]; spray(m, .2, -.14, .004, .14, UNDER[1], 1); duff(m, 0, 0, .34, 4, 1); return
    for i in range(16): a, b = m.r.uniform(-.34, .32), m.r.uniform(-.34, .3); m.box(a, b, 0, a+.045, b+.02, .014, cut)
    m.rod((-.28, -.36, .06), (.3, -.02, .055), .058, .045, bark if v else 'beechT', 9); m.rod((-.283, -.362, .06), (-.29, -.366, .06), .052, None, cut, 9); [m.leaves(.3+.05*i, .06-.1*i, .07, .09, (LEAF['beech'], LEAF['alder'])[v][1], .7, 34, .04) for i in range(2)]
# ---------- the closed wood ----------
GROVE = (((-.52, .5, 'b', .96), (.34, .56, 'b', 1.02), (-.1, .0, 'b', .9), (.6, -.18, 'b', .86), (-.6, -.34, 'b', .84), (.12, -.62, 'b', .76)),
         ((-.5, .52, 'o', .98), (.4, .5, 'b', 1.), (-.04, .04, 'b', .92), (.62, -.16, 'o', .84), (-.56, -.36, 'b', .82), (.16, -.64, 'h', .8)),
         ((-.56, .5, 'a', .96), (.1, .58, 'a', .9), (.6, .34, 'a', .84), (-.2, .06, 'a', .86), (.38, -.14, 'a', .8), (-.62, -.32, 'a', .78), (.1, -.58, 'w', .7)))
KIND = {'b': lambda m, f, i, k, x, y: a_beech(m, f, i % 2, k, x, y, False), 'a': a_alder, 'o': an_oak, 'w': a_willow, 'h': a_hazel}
def grove(m, f, v):
    m.r.seed(291+v)
    for i, (x, y, s, k) in enumerate(GROVE[v]): KIND[s](m, f, i, k, x, y)
    for i in range(18): spray(m, m.r.uniform(-.88, .88), m.r.uniform(-.88, .88), .006, m.r.uniform(.09, .17), UNDER[f], i)
    for i in range(5): duff(m, m.r.uniform(-.6, .6), m.r.uniform(-.6, .6), .42, i+v*7, f, .8)
def edge(m, f, v):
    north.nedge(m, f if f < 4 else 1, v) if f < 4 else spring_edge(m, v)
def spring_edge(m, v): # the same wood with pale leaves: the paints of summer are swapped on the finished model
    north.nedge(m, 1, v); swap = dict(zip(LEAF['beech'][1]+LEAF['alder'][1]+UNDER[1], LEAF['beech'][4]+LEAF['alder'][4]+UNDER[4])); done = {}
    for mt, (V, Q) in m.p.items(): W, R = done.setdefault(swap.get(mt, mt), ([], [])); n = len(W); W.extend(V); R.extend(tuple(i+n for i in q) for q in Q)
    m.p = done
def falling(m, f, v):
    """A beech goes down, with the stages of fallingoak: 2 to 4 it goes over, 6 it lies, 7 most boughs are off, 8 ready for the ox. v: 0 green, 1 bare, 2 brown."""
    m.r.seed(63); way = Vector((.924, .382, 0)).normalized(); across = Vector((-way.y, way.x, 0)); L = LEAF['beech'][2 if v == 2 else 1]
    m.cyl(0, 0, 0, .12, .12, .1, 'beechTD', 11); m.cyl(0, 0, .12, .126, .09, None, 'beechCut', 11)
    for i in range(12): a, b = m.r.uniform(-.34, .3), m.r.uniform(-.34, .3); m.box(a, b, 0, a+.045, b+.02, .014, 'beechCut')
    if f < 7: t = Model(4); a_beech(t, (1, 3, 2)[v], 0); lean(m, t, math.radians({2: 10, 3: 31, 4: 58, 6: 80}[f]), way, across); return
    root = Vector((0, 0, .11))+way*.19; end = root+way*1.05+Vector((0, 0, -.03)); m.rod(root, end, .088, .058, 'beechT', 11); m.rod(root-way*.006, root, .08, None, 'beechCut', 11); m.rod(end, end+way*.006, .05, None, 'beechCut', 10)
    for i in range(5): p = root.lerp(end, .3+.15*i)+across*.05*(1 if i % 2 else -1)+Vector((0, 0, .04)); m.rod(p, p+across*.05*(1 if i % 2 else -1)+Vector((0, 0, .03)), .022, .02, 'beechT', 7); m.ball(*(p+across*.052*(1 if i % 2 else -1)+Vector((0, 0, .032))), .018, 'beechCut', .8, 6)
    for i in range(5 if f == 8 else 9):
        q = end+way*m.r.uniform(.02 if f == 7 else .16, .5)+across*m.r.uniform(-.4, .4); q.z = m.r.uniform(.05, .1 if f == 8 else .3); m.rod(end if f == 7 else q, q+across*(0 if f == 7 else .3), .022, .009, 'beechT', 6)
        if v == 1: [m.rod(q, q+Vector((m.r.uniform(-.2, .2), m.r.uniform(-.2, .2), m.r.uniform(0, .12))), .01, .004, 'beechTD', 5) for _ in range(4)]
        else: m.leaves(*q, .12 if f == 8 else .17, L, .5, 60, .046)
def under(m, f, v):
    """v: 0 fern, 1 bramble, 2 holly, which is green all year, 3 rushes, 4 a log with mushrooms, 5 a bough that the wind threw down."""
    m.r.seed(301+v); FERN = {1: ('fern', 'leafC', 'brushL'), 2: ('nBracken', 'nBrackenL', 'nBracken'), 3: ('nBracken', 'fernD', 'nBracken'), 4: ('beechSA', 'beechSC', 'fern')}[f]
    if v == 0: [spray(m, x, y, .004, h*(.6 if f in (3, 4) else 1), FERN, x*9, 9) for x, y, h in ((0, .05, .3), (-.2, -.08, .22), (.2, -.06, .24), (.06, -.22, .17), (-.08, .24, .2))]
    if v == 1:
        for i in range(9): a = i*.7; q = .16+.05*(i % 3); p, t, e = (.06*math.cos(a), .06*math.sin(a), 0), (q*.7*math.cos(a), q*.7*math.sin(a), .17+.02*(i % 3)), (q*1.6*math.cos(a), q*1.6*math.sin(a), .03); m.rod(p, t, .008, .007, 'brushB', 5); m.rod(t, e, .007, .004, 'brushB', 5); f != 3 and m.leaves(*t, .075, {1: ('leafB', 'leafA', 'leafC'), 2: ('rustA', 'leafB', 'goldL'), 4: ('leafB', 'beechSA', 'beechSC')}[f], .8, 26, .035); f == 2 and m.ball(t[0], t[1]-.04, t[2]+.04, .018, 'berry', .9, 6)
    if v == 2: m.rod((0, 0, 0), (0, 0, .3), .02, .012, 'beechTD', 6); [m.leaves(x, y, z, r, ('nHolly', 'nHolly', 'nHollyL'), .95, 60, .035) for x, y, z, r in ((0, 0, .2, .15), (.05, .03, .36, .11), (-.03, -.02, .48, .07))]; f in (2, 3) and [m.ball(.13*math.cos(a), .13*math.sin(a), .16+.05*(i % 4), .015, 'fruitR', 1, 6) for i, a in enumerate((3.6, 4.2, 4.9, 5.5, 6.0, .4))]
    if v == 3: [spray(m, .2*math.cos(i*1.3)*(i % 3)/2, .2*math.sin(i*1.3)*(i % 3)/2, .004, .2+.04*(i % 3), {1: ('leafA', 'alderC', 'leafC'), 2: ('hayA', 'nWilFB', 'hayL'), 3: ('hayA', 'hayL', 'fernD'), 4: ('beechSA', 'leafA', 'hayA')}[f], i, 8) for i in range(8)]; [m.rod((.1*math.cos(i*2), .1*math.sin(i*2), .18), (.11*math.cos(i*2), .11*math.sin(i*2), .23), .009, .006, 'cone', 5) for i in range(5)]
    if v == 4:
        m.rod((-.3, .1, .065), (.3, -.1, .06), .066, .056, 'nPost', 10); m.rod((-.3, .1, .065), (-.306, .102, .065), .055, None, 'nPlank', 10); [m.ball(-.2+.1*i, .075-.033*i, .125, .04, 'tileReedM', .4, 7) for i in range(4)]
        [m.cyl(x, y, .0, .05, .009, None, 'nCapL', 6) or m.ball(x, y, .053, .034, 'nCap', .6, 8) for x, y in ((-.1, -.1), (-.03, -.15), (.06, -.13), (.12, -.2))] if f == 2 else [m.dome(-.12+.1*i, .0-.035*i, .08, .03, 'nCapL', .4, 7) for i in range(3)]; duff(m, 0, -.05, .34, 2, f, .6)
    if v == 5: m.rod((-.3, -.08, .03), (.05, .04, .06), .032, .022, 'beechT', 8); [bough(m, (.0, .02, .05), (x, y, z), .11, LEAF['beech'][2] if f != 3 else None, i+3, .6, 'beechTD', .012) for i, (x, y, z) in enumerate(((.2, .1, .1), (.16, -.08, .08)))]; m.rod((-.303, -.081, .03), (-.3, -.08, .03), .028, None, 'beechCut', 8); duff(m, 0, 0, .3, 5, 2, .4)


SEASONS = [1, 2, 3, 4]
MODELS = {'beech': (tree(a_beech, 211), 1, SEASONS, 2), 'alder': (tree(a_alder, 221), 1, SEASONS, 2), 'noak': (tree(an_oak, 231), 1, SEASONS, 2), 'nwillow': (tree(a_willow, 241, .3), 1, SEASONS, 2), 'nhazel': (tree(a_hazel, 251, .3), 1, SEASONS, 2),
    'nyoung': (young, 1, SEASONS, 3), 'nshoot': (shoot, 1, [1, 2], 3), 'nstump': (stump, 1, [1, 2], 2), 'ngrove': (grove, 2, SEASONS, 3), 'nedge': (edge, 3, SEASONS, 3), 'nfalling': (falling, 4, [2, 3, 4, 6, 7, 8], 3), 'nunder': (under, 1, SEASONS, 6)}
ONE_SIDE = MODELS.keys()-{'nedge', 'nfalling'}

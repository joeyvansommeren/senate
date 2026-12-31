# Small things before a door. They say in which state a building is, and what kind of street it stands in. The game sets
# them on the ground: the middle is the threshold, and they look to -y. See docs/research/18-states-and-variations.md.
import math
from kit import S
from people import good
from sites import basket, spade
from works import swag

S.update({'linen': ('#e7dcc4', '#cdbf9f', 9, ''), 'clothB': ('#7c93a0', '#637a88', 9, ''), 'clothR': ('#a8685a', '#8c5347', 9, ''), 'clothG': ('#8b9468', '#737c54', 9, ''), 'clothY': ('#cdae6b', '#b39453', 9, '')})

def trestle(m, f, v): # two legs, a beam and a cloth over it: the player stopped the work here
    for x in (-.27, .27): m.rod((x, -.09, 0), (x, 0, .26), .013, None, 'woodD', 5); m.rod((x, .09, 0), (x, 0, .26), .013, None, 'woodD', 5)
    m.rod((-.34, 0, .27), (.34, 0, .27), .02, None, 'wood', 6); c = ('clothR', 'clothB', 'clothG')[v]; W = [-.2 + i * .08 for i in range(6)]
    for i, (a, b) in enumerate(zip(W, W[1:])): q = .012 * (i % 2); low = .09 + .012 * (i % 3); m.add([(a, 0, .295), (b, 0, .295), (b, -.045 - q, low), (a, -.045 - .012 + q, low), (b, .045 + q, low + .03), (a, .045 + .012 - q, low + .03)], [(0, 3, 2, 1), (0, 1, 4, 5)], c)
def tools(m, f, v): # nobody is here: the broom leans on a block, the bucket stands upside down, a spade lies on the ground
    m.box(-.1, .0, 0, .12, .14, .13, 'wood'); m.box(-.12, -.015, .13, .14, .155, .15, 'woodL'); m.rod((.3, -.08, .03), (.06, .06, .36), .009, None, 'woodL', 5); m.rod((.33, -.1, .0), (.29, -.075, .05), .036, .014, 'straw', 8)
    m.turn(-.02, .07, .15, [(.052, 0), (.036, .075)], 'woodD', 9); m.cyl(-.02, .07, .165, .175, .05, None, 'iron', 9); m.rod((-.34, -.02, .014), (-.12, -.12, .014), .009, None, 'woodL', 5); m.box(-.42, -.02, .004, -.33, .05, .016, 'iron')

def door(m, f, v): # what a family hangs at its door: 0 a wreath (a child is born), 1 garlands (a wedding), 2 cypress (somebody died)
    if v == 0:
        for i in range(12):
            a,b = i*math.pi/6,(i+1)*math.pi/6
            m.rod((.078*math.cos(a),-.029,.22+.078*math.sin(a)),
                  (.078*math.cos(b),-.029,.22+.078*math.sin(b)),.021,None,'leafC',6)
        for i in range(12): a = i * math.pi / 6; m.ball(.078 * math.cos(a), -.045, .22 + .078 * math.sin(a), .024, ('leafB', 'leafC', 'flower', 'leafA')[i % 4], .9, 6)
        m.rod((0, -.05, .145), (-.025, -.055, .07), .011, .014, 'wine', 5); m.rod((0, -.05, .145), (.025, -.055, .08), .011, .014, 'wine', 5)
    if v == 1:
        for x in (-.26,0,.26):
            m.ball(x,-.074,.391,.037,'flower',.84,8)
            m.ball(x,-.102,.405,.016,'yellow',.86,6)
        swag(m, (-.27, -.06, .4), (0, -.06, .4), .07, 7); swag(m, (0, -.06, .4), (.27, -.06, .4), .07, 7)
        for s in (-1, 1): [m.ball(s * .27, -.06, .39 - i * .042, .028, ('leafA', 'flower', 'leafC', 'white')[i % 4], .9, 6) for i in range(7)]
    if v == 2: [(m.turn(s * .2, -.09, 0, [(.045, 0), (.06, .07), (.05, .07)], 'clay', 9), m.at(s * .2, -.09, .06), m.cypress(0, 0, .42, .055), m.at()) for s in (-1, 1)]
    if v == 2:
        for x in (-.2,.2):
            m.cyl(x,-.09,.053,.08,.066,None,'terra',10)
            m.cyl(x,-.09,.079,.084,.048,None,'soil',10)

def beside(m, f, v): # what stands beside a door, by the street: 0 pots, 1 water jars, 2 sheaves, 3 a market basket, 4 firewood, 5 flowers
    if v in (0,1):
        x,k = (-.1,1.25) if v==0 else (-.12,1.5)
        m.cyl(x,0,k*.16,k*.175,.043,None,'terra',10)
        m.cyl(x,0,k*.175,k*.178,.027,None,'dark',10)
        for s in (-1,1):
            m.rod((x+s*.031,0,k*.139),(x+s*.066,0,k*.118),.011,None,'terra',6)
            m.rod((x+s*.066,0,k*.118),(x+s*.05,0,k*.067),.011,None,'terra',6)
    if v == 3:
        m.box(.012,-.079,.062,.214,-.054,.102,'woodD')
        m.box(.009,-.082,.098,.218,-.053,.114,'cut')
    if v == 4:
        for x in (-.094,.083):
            m.rod((x,-.085,.024),(x,.016,.176),.012,None,'rope',6)
            m.rod((x,.016,.176),(x,.111,.022),.012,None,'rope',6)
    if v == 0: [m.jar(x, y, 0, k, c) for x, y, k, c in ((-.1, .0, 1.25, 'samian'), (.03, -.03, 1, 'clay'), (-.03, -.11, .8, 'samian'))]; m.plates(.14, -.01, 0, 5, .9)
    if v == 1: m.jar(-.12, 0, 0, 1.5); m.jar(.01, .02, 0, 1.15, 'sack'); m.turn(.14, -.06, 0, [(.055, 0), (.09, .06), (.08, .06)], 'woodL', 11); m.cyl(.14, -.06, .035, .05, .072, None, 'water', 11)
    if v == 2:
        for x, y in ((-.1, .02), (.02, .03), (-.04, -.06)): m.turn(x, y, 0, [(.05, 0), (.026, .1), (.065, .2), (.03, .225)], 'wheat', 9); m.cyl(x, y, .085, .105, .031, None, 'wheatD', 8)
        good(m, 'beans', .15, -.04, 0, 1)
    if v == 3: good(m, 'bread', -.09, 0, 0, 1.1); m.box(.02, -.07, 0, .2, .06, .09, 'woodL'); [m.ball(.055 + (i % 3) * .055, -.035 + i // 3 * .06, .1, .027, ('leafC', 'yellow', 'flower')[(i + i // 3) % 3], .9, 6) for i in range(6)]
    if v == 4: m.logs(-.17, -.05, .14, 3, 3, .03)
    if v == 5: [(m.turn(x, y, 0, [(.035, 0), (.05, .07), (.042, .07)], 'clay', 9), m.leaves(x, y, .12, .055, ('leafB', c, 'leafC'), .9, 26, .03)) for x, y, c in ((-.11, 0, 'flower'), (.02, .01, 'white'), (.14, -.03, 'yellow'))]

def washing(m, f, v): # a line on two poles, with what a family wears
    for x in (-.36, .36): m.pole(x, 0, .43, .012)
    for x in (-.36,.36):
        m.cyl(x,0,.383,.409,.016,None,'rope',6)
        m.cyl(x,0,.409,.437,.015,None,'cut',6)
    n = 6; Z = lambda t: .415 - .05 * 4 * t * (1 - t); P = lambda t: (-.36 + .72 * t, 0, Z(t)); [m.rod(P(i / n), P((i + 1) / n), .004, None, 'rope', 4) for i in range(n)]
    for a, b, long, c in (((.1, .42, .2, 'linen'), (.5, .68, .17, 'clothB'), (.74, .9, .12, 'linen')), ((.08, .24, .14, 'clothR'), (.32, .52, .19, 'linen'), (.6, .92, .16, 'clothY')), ((.1, .3, .18, 'clothG'), (.36, .52, .11, 'linen'), (.58, .72, .11, 'clothR'), (.78, .92, .15, 'linen')))[v]:
        (x0, _, z0), (x1, _, z1) = P(a), P(b); mid = (x0 + x1) / 2; m.add([(x0, -.007, z0), (mid, -.016, (z0 + z1) / 2), (x1, -.007, z1), (x1 - .005, .004, z1 - long), (mid, -.012, z0 - long - .012), (x0 + .005, .004, z0 - long)], [(0, 5, 4, 1), (1, 4, 3, 2)], c); m.add([(x0, .001, z0), (x1, .001, z1), (x1 - .005, .012, z1 - long), (x0 + .005, .012, z0 - long)], [(0, 1, 2, 3)], c)

        # A double fold and two pegs keep each piece legible end-on.
        m.rod((x0,0,z0),(x1,0,z1),.012,None,c,6)
        for x,z in ((x0+.012,z0),(x1-.012,z1)):
            m.box(x-.009,-.014,z-.024,x+.009,.014,z+.017,'cut')

# name: (function, size in tiles, stages, variants)
MODELS = {
    'trestle': (trestle, 1, [1], 3), 'tools': (tools, 1, [1], 1),
    'door': (door, 1, [1], 3), 'beside': (beside, 1, [1], 6), 'washing': (washing, 1, [1], 3),
}

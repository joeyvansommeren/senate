# Men who wait before a gate that nobody opens. They have walked for days and slept outside, and most of them would rather be at home.
# Each figure looks to -y and stays in its place. The three men are those of ROAD in soldiers.py, with the same clothes and things.
import math

import figure_finish as finish
from fire import tongue
from kit import S
from people import loft, put
from sizes import TALL
from soldiers import UP, V3, axes, blade, in_mail, of_the_road, picture, pilum, shield, thing_of
from work import stand

S.update({'campKnuckle': ('#fbf5e4', '#e4d4b2', 6, ''), 'campBlanket': ('#7a6250', '#69533f', 9, ''), 'campBlanketG': ('#6a7566', '#596355', 9, ''), 'campPot': ('#4a4542', '#38332f', 9, ''), 'campSoup': ('#a5835f', '#8f6f4d', 9, ''), 'campSmoulder': ('#8a4a32', '#6f3a28', 14, '')})


def sit(m, p, who='A'):
    """Knees up, his arms on them. He looks at the grass, rubs his eyes, looks at the gate, and at the grass again."""
    i = picture(p, 6)
    knees = V3(-.05, -.115, .125), V3(.05, -.105, .125)
    P = stand(knees[0], knees[1], (.24, .27, .22, .3, .3, .1)[i], (0, .04, .3, 0, -.05, -.12)[i], (0, .05, .03), ((-.045, -.115, 0), (.05, -.14, 0)), nod=(.36, .42, .16, .5, .46, -.04)[i])
    if i in (3, 4):
        P['hands'][0] = V3(-.012, -.085, .2 + .008*(i == 4))
    of_the_road(m, P, who, False)
    thing_of(m, who, V3(-.17, .06, .016), (.12, -1, 0), .16 if who == 'C' else .26, True)


def lean(m, p, who='B'):
    """Both hands on his stick, and his chin nearly on his hands. Now and then his weight goes to the other foot."""
    i = picture(p, 4)
    side = (-.012, -.012, .012, .012)[i]
    h = V3(-.012, -.115, .262)
    P = stand(h, h + V3(.024, -.004, -.022), .2, (.05, -.2, -.05, .15)[i], (side, .01, .186), ((-.042, .02, 0), (.045, -.025, .0)), nod=(.26, .1, .3, .12)[i])
    B = of_the_road(m, P, who, False)
    thing_of(m, who, B['left'], (.02, .06, 1), B['left'].z*TALL-.004)


def bones(m, p):
    """Two throw four knucklebones on a cloth. Pictures 0 to 2 he shakes them, 3 they fly, 4 to 7 they look what it is worth, and nobody pays."""
    i = picture(p, 8)
    m.box(-.075, -.075, 0, .075, .075, .004, 'campBlanketG')
    for k, (x, y) in enumerate(((-.03, .02), (.025, -.03), (.04, .03), (-.01, -.05))):
        if i > 3:
            m.box(x-.011, y-.007, .004, x+.011, y+.007, .018, 'campKnuckle')
        elif i == 3:
            m.ball(x*.8-.03, y*.8, .1+.03*(k % 3), .0105, 'campKnuckle', 1, 5)

    def thrower(q):
        shake = (0, .014, -.008)[i] if i < 3 else 0
        hand = V3(-.035+shake, -.12, .19+shake) if i < 3 else V3(-.03, -.18, .15) if i == 3 else V3(-.055, -.1, .11)
        P = stand(hand, V3(.05, -.09, .11), (.2, .22, .2, .36, .34, .3, .26, .22)[i], 0, (0, .05, .03), ((-.06, -.09, 0), (.06, -.1, 0)), nod=(.2, .16, .2, .4, .45, .42, .3, .2)[i])
        of_the_road(q, P, 'A', False)

    def watcher(q): # he squats on his heels, and when the bones lie he slaps his knee
        P = stand(V3(-.055, -.11, (.13, .13, .13, .14, .2, .13, .13, .13)[i]), V3(.05, -.1, .13), (.26, .26, .28, .34, .3, .2, .12, .2)[i], 0, (0, .035, .075), ((-.045, -.05, 0), (.045, -.03, 0)), nod=(.25, .22, .26, .45, .4, .1, -.05, .2)[i])
        of_the_road(q, P, 'C', False)
    put(m, thrower, -.2, 0, rot=math.pi/2, k=1)
    put(m, watcher, .19, .01, rot=-math.pi/2, k=1)


def sleep(m, p, who='A'):
    """On his back, his bundle below his head and his cloak over him. Only the cloak goes up and down."""
    breath = .009*math.sin(math.tau*p)

    def lying(q):
        P = stand(V3(-.05, .0, .085+breath), V3(.05, .01, .08+breath), -1.28, .12, (0, -.03, .036), ((-.03, -.2, 0), (.035, -.18, .012)), nod=-.55)
        B = of_the_road(q, P, who, False)
        H = B['head']
        q.ball(H.x, H.y+.05, .028, .05, 'warDrabC' if who == 'A' else 'sack', .7, 9)
        cloth = 'campBlanket' if who == 'A' else 'campBlanketG'
        dye = lambda row, side: finish.shade(cloth, 14 if side in (2, 3) else -20 if side % 4 == 0 else 0)
        loft(q, [(V3(.0, -.25, .03), .05, .03, .02), (V3(.004, -.2, .04), .078, .046, .03), (V3(.01, -.12, .046), .086, .056+breath*.4, .05), (V3(0, -.03, .054), .092, .066+breath, .04), (V3(0, .035, .066), .09, .058+breath, .02), (V3(0, .08, .078), .066, .034, 0)], cloth, V3(1, 0, 0), UP, 14, dye=dye)
    put(m, lying, 0, .04, k=1)
    thing_of(m, who, V3(-.16, .1, .016), (.05, -1, 0), .16 if who == 'C' else .26, True)


def pot(m, p):
    """A fire for a handful of men: three stones, a few sticks, and a pot with more water than beans."""
    turn = picture(p, 4)/4
    for k in range(9):
        a = k*math.tau/9
        m.ball(.03*math.cos(a*2), .03*math.sin(a*2), .006, .035, ('campSmoulder', 'char', 'ashA')[k % 3], .35, 6)
    for a in (.5, 2.6, 4.7):
        m.ball(.09*math.cos(a), .09*math.sin(a), .02, .03, ('rock', 'rockD', 'rock')[int(a) % 3], .95, 8)
    for a, long in ((1.5, .17), (3.6, .2), (5.6, .16), (.1, .15)):
        m.rod((long*math.cos(a), long*math.sin(a), .01), (.02*math.cos(a), .02*math.sin(a), .03), .0115, .009, 'bark', 5)
    for a, k, late in ((-.8, .12, 0), (.5, .09, .3), (2.2, .1, .55), (3.7, .115, .8), (4.7, .13, .4)):
        tongue(m, (.045*math.cos(a), .045*math.sin(a), .018), k, turn+late)
    top = V3(0, 0, .34)
    for a in (.9, 3, 5.1):
        m.rod((.15*math.cos(a), .15*math.sin(a), 0), top + V3(-.03*math.cos(a), -.03*math.sin(a), .03), .0095, .0075, 'bark', 5)
    m.rod(top, (0, 0, .2), .0055, None, 'rope', 4)
    m.turn(0, 0, .125, [(.026, 0), (.05, .016), (.056, .04), (.047, .068), (.053, .076)], 'campPot', 14)
    m.cyl(0, 0, .195, .197, .044, None, 'campSoup', 12)
    m.rod((.02, 0, .17), (.075, .035, .255), .007, None, 'woodL', 5)
    m.turn(.17, -.1, 0, [(.02, 0), (.036, .012), (.034, .02)], 'clay', 9)
    m.turn(.19, -.03, 0, [(.02, 0), (.036, .012), (.034, .02)], 'clay', 9)


# ---- soldiers who wait while the engines do their work. Nobody has paid them for two years, and nobody has told them how long this will take.
def seated(i, hands, lean, turn=0, nod=.3, high=.045, feet=((-.045, -.125, 0), (.05, -.15, 0))):
    return stand(V3(*hands[0]), V3(*hands[1]), lean, turn, (0, .05, high), feet, nod=nod)


def on_shield(m, p):
    """B sits on his shield, for the grass is wet. His hands hang over his knees. He looks at the gate, and at his hands."""
    i = picture(p, 6)
    shield(m, V3(0, .07, .022), (0, .02, 1), 'long', math.pi/2, 'patched')
    P = seated(i, ((-.045, -.125, (.12, .12, .12, .15, .15, .12)[i]), (.05, -.12, (.12, .12, .12, .14, .14, .12)[i])), (.26, .28, .14, .32, .3, .22)[i], (0, .05, -.15, 0, .03, .25)[i], (.3, .36, -.06, .5, .46, .05)[i], .062)
    in_mail(m, P, 'B')
    pilum(m, V3(-.2, .0, .014), (.1, -1, 0), .26, .12)


def on_spear(m, p, who='C'):
    """Both hands on the shaft, his weight on one leg, and his shield leans against his knee."""
    i = picture(p, 4)
    side = (-.012, -.012, .012, .012)[i]
    h = V3(-.03, -.105, .285)
    P = stand(h, h + V3(.022, .0, -.03), .12, (.05, -.25, 0, .22)[i], (side, .012, .187), ((-.042, .02, 0), (.045, -.02, 0)), nod=(.16, .04, .3, .05)[i])
    B = in_mail(m, P, who)
    pilum(m, B['left'], (.03, .05, 1), B['left'].z*TALL-.004, .1)
    shield(m, V3(.11, -.05, .194/TALL), (.55, -.8, .22), 'long', 0, 'cover' if who == 'C' else 'patched')


def eating(m, p):
    """A has his helmet off. Bread, an onion and some water: pictures 1 and 2 he bites, 3 and 4 he chews, 5 he looks who is coming."""
    i = picture(p, 6)
    bread = ((-.03, -.13, .15), (-.022, -.095, .215), (-.018, -.088, .228), (-.03, -.125, .16), (-.03, -.13, .15), (-.035, -.13, .14))[i]
    P = seated(i, (bread, (.05, -.12, .115)), (.2, .16, .18, .2, .18, .1)[i], (0, 0, 0, .1, .1, -.3)[i], (.26, .18, .24, .2, .12, -.05)[i])
    B = in_mail(m, P, 'A', helmeted=False)
    h = B['left']
    m.ball(h.x+.006, h.y-.018, h.z+.008, .024, 'campSoup', .7, 8)
    x, y = -.18, -.02
    m.dome(x, y, .0, .056, 'warHelm', 1.15, 11)
    m.rod((x, y, 0), (x, y, .012), .06, None, 'warHelmD', 12)
    m.ball(x, y, .07, .013, 'warHelmD', 1, 6)
    m.turn(.17, -.06, 0, [(.02, 0), (.042, .03), (.036, .07), (.014, .095), (.02, .105)], 'clay', 10)
    m.ball(.11, -.13, .016, .017, 'warWeld', 1, 7)
    shield(m, V3(.19, .12, .03), (.1, .1, 1), 'long', .5, 'bare')


def sharpening(m, p):
    """C draws a stone along his sword: three strokes, and then he feels the edge with his thumb."""
    i = picture(p, 8)
    along = (-.1, .02, -.1, .02, -.1, .02, 0, 0)[i]
    left = V3(.045, -.12, .135)
    P = seated(i, ((-.03+along, -.14-abs(along)*.1, .15 if i < 6 else .158), left), (.3, .32, .3, .32, .3, .32, .24, .2)[i], 0, (.46, .48, .46, .48, .46, .48, .4, .3)[i])
    B = in_mail(m, P, 'C', hilt=False)
    blade(m, B['right'], (-1, -.16, .12))
    if i < 6:
        s = B['left']
        m.box(s.x-.02, s.y-.014, s.z-.012, s.x+.02, s.y+.01, s.z+.004, 'rockD')
    shield(m, V3(.2, .1, .03), (-.1, .1, 1), 'long', -.5, 'cover')
    m.turn(-.24, .08, 0, [(.02, 0), (.034, .012), (.032, .02)], 'clay', 9)


FIGURES = {'campshield': on_shield, 'campspear': on_spear, 'campspearB': lambda m, p: on_spear(m, p, 'B'), 'campbread': eating, 'campblade': sharpening,
           'campsit': sit, 'campsitB': lambda m, p: sit(m, p, 'B'), 'campsitC': lambda m, p: sit(m, p, 'C'), 'camplean': lean, 'campleanC': lambda m, p: lean(m, p, 'C'),
           'campbones': bones, 'campsleep': sleep, 'campsleepC': lambda m, p: sleep(m, p, 'C'), 'camppot': pot}
FRAMES = {'campshield': 6, 'campspear': 4, 'campspearB': 4, 'campbread': 6, 'campblade': 8, 'campsit': 6, 'campsitB': 6, 'campsitC': 6, 'camplean': 4, 'campleanC': 4, 'campbones': 8, 'campsleep': 4, 'campsleepC': 4, 'camppot': 4}

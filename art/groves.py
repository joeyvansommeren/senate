"""Vines, olive trees and their two presses, for the game. The forms are those of vines.py, olives.py and oil_mill.py. There
each picture is a whole scene. Here the people, the lids and the trees are apart, so that the year of the town can lay them.

What the plants show follows ageStep() and hasFruit() in src/sim/groves.ts, and src/view/grovePlants.ts puts it together."""
import math

import fire
import handsome
import oil_mill
import olives
import town
import vines
from kit import S
from people import body, put, sickle, walk, burden
from work import brace, frame, stand

S.update({'oiljar': ('#cc9a66', '#b07f51', 6, '')}) # a warmer clay than a sack of grain has
nobody = lambda *_, **__: None


def without(module, *names):
    """These parts of a scene stay away, while everything else keeps its place."""
    def wrap(draw):
        def quiet(m, f, v):
            old = {name: getattr(module, name) for name in names}
            for name in names:
                setattr(module, name, nobody)
            try:
                draw(m, f, v)
            finally:
                for name, part in old.items():
                    setattr(module, name, part)
        return quiet
    return wrap


# ---------- the wine press ----------
ROW = (-.264, .221, .715, 1.201) # the four jars of a full year stand here


@without(vines, 'tread')
def winepress(m, f, v): # 1 the house in summer, 2 the vat is full of grapes, 3 cold: shut, and the jars are still open
    real = vines.jar
    vines.jar = lambda m, x, y, shut, *more: real(m, x, y, shut and y > -1, *more)
    try:
        vines.press(m, f, v)
    finally:
        vines.jar = real
    # The game lets the smoke rise by itself.
    for mt in ('wool', 'woolD'):
        if f == 3:
            m.p.pop(mt, None)


def winelids(m, f, v): # so many of the four jars are closed
    winepress(m, 3, 0)
    m.cover()
    for x in ROW[:f]:
        m.turn(x, -1.167, .018+.224, [(.146, 0), (.142, .027), (.062, .046), (.034, .047), (.035, .073)], 'tileD', 16)
        m.rod((x-.115, -1.167, .275), (x+.115, -1.167, .275), .012, None, 'rope', 6)


def treader(m, p, first):
    """He lifts one foot after the other. Both hands hold the rope that hangs from the beam, and the rope does not move."""
    beat = math.sin(math.tau*(p if first else p+.43))
    lift = [max(0, beat)*.125, max(0, -beat)*.125]
    low = .007*abs(beat)
    h = .435 if first else .411
    pose = stand((-.024, -.114, h), (-.015, -.113, h-.076), .105+.02*beat, .05*beat, hip=(.012*beat, 0, .172+low), nod=.27,
                 feet=((-.055, -.03-.42*lift[0], lift[0]), (.055, .02-.62*lift[1], lift[1])))
    hands = body(m, pose, actor='womanA' if first else 'hewerA', tunic='white' if first else 'yellow', hem='wine' if first else 'white',
                 head='bun' if first else 'white', skin='skinD' if first else 'skin')
    m.rod((0, .044 if first else -.125, .731), hands['left'], .016, None, 'thatchD', 6)
    m.rod(hands['left'], hands['right'], .011, None, 'rope', 6)
    m.rod(hands['right'], (.016, -.135, .227), .011, None, 'rope', 6)
    m.ball(.016, -.135, .227, .018, 'rope')


def winetread(m, f, v):
    winepress(m, 2, 0)
    m.cover('shade')
    for first, x, y in ((True, -.948, -.114), (False, -.418, .07)):
        put(m, treader, x, y, .249, .59, p=(f-1)/8, first=first)


# ---------- the vines ----------
def winerow(m, f, v):
    """1 to 4 as in vines.py: planted, green, the October of the harvest, bare. 5 green with grapes, 6 gold and picked, 7 planted
    and without leaves."""
    if f < 5:
        vines.vine(m, f, v)
    elif f == 5:
        vines.vine(m, 2, v)
        for i in range(2):
            sign = 1 if i != v else -1
            x, y = (-.245, .241)[i] + (.046 if i else -.023)*v, sign*.047 + (.026 if v else -.023)
            for s in (-1, 1):
                vines.bunch(m, x-.105*s, y-.13*s, .35+.036*sign, .66)
    else:
        lost = 'bunch' if f == 6 else 'leaf'
        old = getattr(vines, lost)
        setattr(vines, lost, nobody)
        try:
            vines.vine(m, 3 if f == 6 else 1, v)
        finally:
            setattr(vines, lost, old)


# ---------- the olives ----------
TREE = olives.tree # oilpick() and oilbench() put another one in its place for a moment


def oiltree(m, f, v):
    """1 a sapling, 2 young, 3 full, 4 old, all without fruit. 5 to 7 are 2 to 4 with olives that turn dark."""
    age, fruit = (f, False) if f < 5 else (f-3, True)
    old = olives.spray
    olives.spray = lambda m, centre, radius, _: old(m, centre, radius, fruit and radius > .07)
    try:
        TREE(m, age, v)
    finally:
        olives.spray = old


REACH = (0, .5, 1, .55) # an arm goes up into the branches, takes hold, draws, and comes down to the basket


def climber(m, t):
    pose = stand((-.085, -.133, .29-.08*(1-t)), (.072-.03*(1-t), -.12-.02*t, .33+.1*t), .17, .24-.2*(1-t), nod=.25-.46*t,
                 feet=((-.051, -.038, .077), (.044, .014, 0)), hip=(0, 0, .185))
    body(m, pose, actor='climber', tunic='blue', hem='woolD', belt='leather', head='cap', skin='skinD')


def gatherer(m, t):
    pose = stand((-.062, -.132, .28+.08*t), (.057, -.11, .3+.09*t), .24-.06*t, -.21, nod=.2-.37*t)
    body(m, pose, actor='oilreach', tunic='wine', hem='woolD', mantle='wool', long=True, head='bun')


def oilpick(m, f, v):
    """The tree of a full age with its cloth, baskets, ladder and picker: 1 to 4 one movement. 5 to 8 the same at an old tree."""
    old_tree, t = f > 4, REACH[(f-1) % 4]
    parts = olives.tree, olives.climber, olives.gatherer
    olives.tree = lambda m, stage, variant: oiltree(m, 7 if old_tree else 6, variant)

    def picker(pose):
        def draw(person):
            pose(person, t)
            m.picker_paints = set(person.p)
        return draw

    olives.climber, olives.gatherer = picker(climber), picker(gatherer)
    try:
        olives.picking(m, 1, v)
    finally:
        olives.tree, olives.climber, olives.gatherer = parts


def oilbench(m, f, v):
    parts = olives.tree
    olives.tree = lambda m, stage, variant: oiltree(m, 7 if f == 2 else 4, variant)
    try:
        olives.bench(m, 1, v)
    finally:
        olives.tree = parts


# ---------- the people of the hill ----------
def vintager(m, p): # bends to the grapes, cuts, and lays them in his basket
    i = frame(p)
    x, y, z, lean, turn = ((.04, -.195, .324, .4, .1), (.03, -.225, .35, .44, 0), (.02, -.228, .335, .47, 0),
                           (.07, -.18, .29, .46, .22), (.13, -.12, .2, .5, .44), (.1, -.15, .26, .45, .3))[i]

    def picker(m):
        hands = body(m, brace((-.09, -.195, .29), (x, y, z), .21+3.9*(lean-.4), turn, nod=.42), tunic='blue', hem='white', head='hat', skin='skinD')
        sickle(m, hands['left'], -.17, .92)
        if i in (2, 3):
            vines.bunch(m, x, y-.012, z-.049, .8)
    put(m, picker, k=1)
    vines.hamper(m, .148, -.041, 0, True, 1.05)


def gleaner(m, p):
    i = frame(p)
    x, y, z, lean, turn = ((-.03, -.2, .25, .6, -.1), (.02, -.22, .28, .55, 0), (.03, -.222, .262, .58, 0),
                           (-.05, -.18, .23, .6, -.2), (-.12, -.12, .19, .62, -.36), (-.07, -.16, .22, .6, -.2))[i]

    def picker(m):
        body(m, brace((x, y, z), (.075, -.2, .26), .34+5.4*(lean-.55), turn, nod=.5), tunic='white', hem='band', head='bun', belt='wine', long=True)
        if i in (2, 3):
            vines.bunch(m, x, y-.012, z-.049, .8)
    put(m, picker, k=1)
    vines.hamper(m, -.163, .01, 0, i > 3)


def bearer(load, **look):
    """A full basket before him on the way home. A low one leaves the face clear."""
    def draw(m, p):
        pose = walk(p, .075, 'front')
        burden(pose, p, .231)
        pose['hands'] = [(-.096, -.136, .214), (.096, -.134, .214)]
        body(m, pose, belt='leather', head='cap', **look)
        vines.hamper(m, .004, -.161, .144, load == 'grapes', .91)
        if load == 'olives':
            m.dome(.004, -.161, .144+.112, .09, 'oilpit', .5, 12)
            for j in range(15):
                a, r = j*2.4, .078*math.sqrt(j/15)
                m.ball(.004+r*math.cos(a), -.161+r*math.sin(a), .3-.03*j/15, .018, 'oliveB' if j % 4 else 'oilpit', .95, 6)
    return draw


def oilreach(m, p): # beside a young tree, that needs no ladder
    i = frame(p)
    put(m, gatherer, k=1, t=(0, .55, 1, 1, .6, .1)[i])
    vines.hamper(m, .19, -.03, 0, False, .95)
    m.dome(.19, -.03, .118, .085, 'oilpit', .4, 10)


# ---------- in the town ----------
def food_jars(m, f, v):
    """The counter of a food shop that has wine: its sunk jars are full, a ladle hangs over one, and two more jars wait."""
    town.food(m, 1, 0)
    m.cover('shade')
    for i in range(3):
        m.cyl(-.3+i*.16, -.27, .193, .199, .043, None, 'juice', 10)
        m.turn(-.3+i*.16, -.27, .19, [(.045, 0), (.053, .012), (.047, .02)], 'samian', 10)
    m.rod((-.128, -.27, .2), (-.112, -.285, .3), .008, None, 'bronze', 5)
    for x, y in ((-.36, -.425), (-.255, -.44)):
        wine_jar(m, x, y, .0, 1.35)
    for i, x in enumerate((-.055, .015)):
        m.turn(x, -.315, .19, [(.012, 0), (.024, .018), (.022, .04)], 'samian' if i else 'clay', 8)


def lamp_flame(m, x, y, z):
    m.ball(x, y-.066, z+.052, .02, 'fire', 1.7, 7)
    m.ball(x, y-.066, z+.045, .031, 'oilglow', .9, 7)


def home4_lamp(m, f, v):
    """Oil in a Handsome home: the lamp at its door burns, and one window on each other side is warm."""
    seen = []
    m.sees = lambda R, s, u, z, w, h: seen.append((R, s, u, z, w, h))
    handsome.foot(m, v)
    del m.sees
    m.cover()
    x0, y0, x1, _ = handsome.MAIN[v]
    for x in {0: (x0+.9,), 1: (x0+1.36,), 2: (x0+(x1-x0)*.5-.19, x0+(x1-x0)*.5+.19)}[v]:
        lamp_flame(m, x, y0, .25)
    for side in 'lrb':
        own = [one for one in seen if one[1] == side]
        for R, s, u, z, w, h in own[len(own)//2:len(own)//2+1]:
            m.on(R, s, u-w/2, u+w/2, z, z+h, .017, .021, 'warmwall')
            m.on(R, s, u-w/2+.018, u+w/2-.018, z+.012, z+h*.72, .021, .025, 'oilglow')
            m.on(R, s, u-.008, u+.008, z, z+h, .025, .03, 'wood')


# ---------- wine and oil as goods ----------
def wine_jar(m, x, y, z=0, k=1): # tall and slender, with two handles and a foot to hold it by
    m.turn(x, y, z, [(r*k, h*k) for r, h in ((.012, 0), (.03, .022), (.047, .07), (.052, .118), (.04, .15), (.021, .168),
                                             (.019, .205), (.026, .212), (.026, .222))], 'clay', 11)
    for s in (-1, 1):
        a = (x+s*.043*k, y, z+.196*k)
        m.rod((x+s*.018*k, y, z+.203*k), a, .0075*k, None, 'samian', 5)
        m.rod(a, (x+s*.041*k, y, z+.148*k), .0075*k, None, 'samian', 5)
    m.cyl(x, y, z+.218*k, z+.234*k, .019*k, None, 'woodD', 8)


def oil_jar(m, x, y, z=0, k=1): # round and pale, so that nobody takes it for wine
    if getattr(m, 'actor', '') in ('cart_oil', 'cartless_oil'):
        # The jar shoulders touch in the rack. Turn the ears on the diagonal
        # and lift them above the shoulders so light passes through both loops.
        m.turn(x, y, z, [(r*k, h*k) for r,h in ((.03, 0), (.063, .036), (.069, .089),
                                               (.054, .126), (.022, .146))], 'oiljar', 12)
        m.cyl(x, y, z+.144*k, z+.202*k, .024*k, .021*k, 'samian', 10)
        m.cyl(x, y, z+.195*k, z+.215*k, .033*k, None, 'clay', 10)
        m.cyl(x, y, z+.214*k, z+.218*k, .022*k, None, 'woodD', 9)
        for side in (-1, 1):
            ear = [(x+side*d*k, y+side*d*.35*k, z+h*k)
                   for d,h in ((.021,.191), (.058,.184), (.066,.156), (.049,.124))]
            for a,b in zip(ear, ear[1:]):
                m.rod(a, b, .011*k, None, 'samian', 6)
        return
    m.turn(x, y, z, [(r*k, h*k) for r, h in ((.03, 0), (.062, .032), (.074, .078), (.062, .12), (.026, .142), (.024, .158),
                                             (.034, .163), (.034, .173))], 'oiljar', 12)
    for s in (-1, 1):
        m.rod((x+s*.026*k, y, z+.157*k), (x+s*.05*k, y, z+.128*k), .009*k, None, 'samian', 5)
    m.cyl(x, y, z+.168*k, z+.188*k, .022*k, None, 'sack', 8)


def heap(jar, size):
    """Jars beside a house: one, three or five. They stand on the ground, for nobody lays one jar on another."""
    at = {1: ((0, 0),), 2: ((-.1, .02), (.1, .03), (0, -.09)), 3: ((-.17, .05), (0, .08), (.17, .05), (-.085, -.07), (.085, -.075))}
    def draw(m, f, v):
        for x, y in at[f]: # the heap is widest across the picture
            jar(m, x*.7071-y*.7071, x*.7071+y*.7071, 0, size)
    return draw


# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'winerow': (winerow, 1, range(1, 8), 2),
    'winehill': (vines.hillside, 1, [1], 2),
    'winepress': (winepress, 3, [1, 2, 3], 1),
    'winelids': (winelids, 3, [1, 2, 3, 4], 1),
    'winetread': (winetread, 3, range(1, 9), 1),
    'winepress_burns': (fire.burns(winepress, 1), 3, [1], fire.FLAMES),
    'oiltree': (oiltree, 1, range(1, 8), 2),
    'oilsoil': (olives.soil, 1, [1], 2),
    'oilpick': (oilpick, 1, range(1, 9), 2),
    'oilbench': (oilbench, 1, [1, 2], 1),
    'oilpress': (oil_mill.press, 3, [1, 2], 1),
    'oilsweep': (oil_mill.sweep, 2, range(1, oil_mill.STEPS+1), 1),
    'oilpress_burns': (fire.burns(oil_mill.press, 1), 3, [1], fire.FLAMES),
    'food_jars': (food_jars, 1, [1], 1),
    'home4_lamp': (home4_lamp, 2, [1], 3),
    'pile_wine': (heap(wine_jar, 1.25), 1, [1, 2, 3], 1),
    'pile_oil': (heap(oil_jar, 1.2), 1, [1, 2, 3], 1),
}
ONE_SIDE = {'pile_wine', 'pile_oil'}
NO_SHADE = {'winehill', 'oilsoil', 'winelids', 'winepress_burns', 'oilpress_burns', 'home4_lamp'}
FIGURES = {
    'vintager': vintager, 'gleaner': gleaner, 'oilreach': oilreach,
    'grapebearer': bearer('grapes', tunic='white', hem='blue'), 'olivebearer': bearer('olives', tunic='sack', hem='leather', skin='skinD'),
}
FRAMES = {'vintager': 6, 'gleaner': 6, 'oilreach': 6, 'grapebearer': 8, 'olivebearer': 8}

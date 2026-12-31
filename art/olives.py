"""Cultivated olives and the winter mill. Private models for olive_show.py."""
import math
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from kit import S
from woodland import litter, spur
from oil_mill import STEPS, press, sweep
from mathutils import Vector
from people import body, put
from vines import hamper, stones
from work import stand

S.update({
    # Give the harvest cloth its own names. Neither the gatherer's mantle
    # nor the climber's cap should ever pick up the weave on the ground.
    'gatherLinen': S['wool'], 'gatherStripe': S['feltD'],
    'silverbud': ('#aeba9c', '#9baa89', 16, ''),
    'silverspray': ('#879978', '#718469', 18, ''),
    'silverback': ('#65735c', '#465541', 14, ''),
    'oldbark': ('#78634d', '#514233', 11, ''),
    'sunbark': ('#a89675', '#857055', 8, ''),
    'oildust': ('#baa57b', '#a28b64', 16, ''),
    'oilpit': ('#403733', '#342b27', 10, ''),
})


def soil(m, stage, variant):
    """Bare under the branches, broken by a few tufts where the sheep stop."""
    m.r.seed(661 + variant)
    between = m.r.uniform
    litter(m, 0, 0, .395, 11+variant, ('oliveA', 'oliveL', 'hayA'), .021, 21)
    # Fallen olives roll towards a stone. On the other slope there are
    # silver leaves caught against a discarded cutting.
    for i in range(4):
        x, y = .199+.033*i, -.125-.026*(i%3)
        if variant:
            m.ball(x, y, .032, .022, 'oliveB' if i%2 else 'oilpit', 1.24, 6)
        else:
            m.rod((x, y, .023), (x+.067, y+.033, .031), .026, .004, 'silverspray', 4)
    m.rod((.175, -.201, .019), (.367, -.141, .028), .012, .005, 'sunbark', 5)
    rim = []
    for i in range(32):
        a = i * math.tau/32
        r = between(.29, .57) + .064*math.sin(3*a+variant)
        rim.append((r*math.cos(a), (1-.24*variant)*r*math.sin(a)))
    m.prism(rim, 0, .006, 'oildust')
    for i in range(48):
        a, r = i*2.4, between(.19, .62)
        x, y = math.cos(a)*r, math.sin(a)*r
        m.dome(x, y, .006, between(.027, .082), m.r.choice(('scree', 'dust', 'oildust')), .095, 6)
        if i%5 == 0:
            stones(m, x, y, between(.018, .046))
            stones(m, x+.049, y+.01, .018)
        if i%8 == 3 and r > .34:
            for j in range(6):
                m.rod((x, y, .01), (x+between(-.05, .05), y+between(-.04, .04),
                                     between(.04, .087)), .012, .001, 'oliveA' if j%2 else 'dryBlade', 4)


def spray(m, centre, radius, fruit):
    """Small fans of pointed leaves. The light underside shows on the upturned tips."""
    between = m.r.uniform
    m.ball(*centre, radius*.77, 'silverback', .58, 9)
    for i in range(12):
        a = 2.4*i
        c, s = math.cos(a), math.sin(a)
        h = between(-.42, .59)
        tip = centre + Vector((c, s, h))*radius*between(.56, .94)
        m.ball(*tip, radius*between(.35, .58), 'silverspray' if h > -.15 else 'silverback', .73, 7)
        if fruit and i in (0, 3, 5, 10):
            for j in range(2):
                m.ball(tip.x+.028*c+.028*j, tip.y+.04*s, tip.z-.061-.02*j, .019, 'oilpit', 1.27, 6)
        for j in range(10):
            t = a + j*2.4
            u, v = math.cos(t), math.sin(t)
            p = tip + Vector((u, v, between(-.4, .72)))*radius*.43
            mid = Vector((u, v, between(-.39, .87)))*between(.041, .082)
            cross = Vector((-v, u, .27))*.024
            colour = m.r.choice(('silverbud', 'silverspray', 'silverbud') if h > 0 else
                                ('silverspray', 'silverback', 'silverspray'))
            m.add([p-mid*.46, p-cross, p+mid, p+cross, p+Vector((0, 0, .018))],
                  [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], colour)


def trunk(m, points, radii, old):
    """The flutes of the trunk twist around a hollow heart and spread into roots."""
    rings = []
    for j, (point, r) in enumerate(zip(points, radii)):
        ring = []
        for i in range(16):
            a = i*math.tau/16 + .34*j
            q = r * (1 if i%2 else .67 if old else .84)
            ring.append(point + Vector((q*math.cos(a), q*math.sin(a), 0)))
        if rings:
            for i in range(16):
                colour = 'sunbark' if i in (2, 9, 13) else 'woodD' if i in (0, 6, 11) else 'oldbark'
                m.add([rings[-1][i-1], rings[-1][i], ring[i], ring[i-1]], [(0, 1, 2, 3)], colour)
        rings.append(ring)
    m.add(ring, [tuple(range(16))], 'woodD')
    for i in range(5):
        d = Vector((math.cos(1.3*i), math.sin(1.3*i), 0))
        m.rod(points[1]+d*radii[1]*.6, points[0]+d*radii[0]*1.27, radii[0]*.39, .011, 'oldbark', 7)


# Height and spread of each side branch. A low fork, and a taller wind-bent tree.
BOUGHS = [
    [(-.32, -.16, .71, .142), (-.18, -.21, .85, .139), (-.30, .11, .84, .152),
     (.02, .25, 1.02, .156), (.26, .21, .92, .16), (.32, -.02, .73, .13),
     (.093, -.21, .825, .116)],
    [(-.35, -.085, .82, .146), (-.24, .132, .92, .137), (-.08, .27, .70, .164),
     (.198, .24, .78, .16), (.31, .035, .675, .113), (.029, -.215, .99, .15),
     (.182, -.17, 1.052, .123)]
]


def tree(m, stage, variant):
    m.r.seed(703+variant)
    sign = 1 if variant else -1
    if stage == 1:
        m.rod((.118, .022, .005), (.124, .006, .714), .023, .018, 'wood', 7)
        m.rod((0, 0, .005), (.016, -.035, .4), .019, .011, 'oldbark', 6)
        m.rod((.006, -.035, .315), (.132, .012, .31), .015, None, 'rope', 6)
        m.cyl(.124, .006, .714, .726, .017, None, 'cut', 6)
        m.cyl(.121, .015, .287, .327, .027, None, 'ropeD', 7)
        m.rod((.125, .015, .303), (.167, -.016, .223), .01, .005, 'rope', 4)
        for x, y, h in ((-.107, -.034, .493), (.115, .052, .55), (.019, -.048, .652)):
            tip = Vector((sign*x, y, h))
            m.rod((.016, -.035, .355), tip, .012, .006, 'bark', 6)
            spray(m, tip, .064, False)
        return
    young, old = stage == 2, stage == 4
    width, height, girth = (.64, .77, .035) if young else (1, 1.05, .125) if old else (.93, 1, .068)
    if variant:
        height *= .927
    bends = ([(.0, .0), (.062, -.026), (.117, -.056), (.105, .027), (.015, .063)] if variant else
             [(.0, .0), (-.038, .004), (.013, -.038), (.086, -.017), (.064, .041)])
    points = [Vector((x*width, y*width, z*height))
              for (x, y), z in zip(bends, (.008, .122, .24, .351, .451))]
    trunk(m, points, [girth*k for k in (1.41, 1.1, .88, .92, 1.13)], old)
    if old:
        # The living lip of the pollard rolls over an old saw cut. It belongs
        # to the tree, including while the picker or the bench is in the image.
        elbow = points[2]+Vector((sign*.115, .072, .077))
        m.rod(points[2], elbow, .064, .052, 'oldbark', 8)
        m.rod(elbow, elbow+Vector((.008*sign,.006,.009)), .042, None, 'cut', 8)
    if not young:
        spur(m, *points[2], 2.45 if variant else -.84, girth*.78)
    for i, (x, y, h, r) in enumerate(BOUGHS[variant]):
        if young and i in (2, 4):
            continue
        tip = Vector((x*width, y*width, h*height))
        base = points[3 if h < .81 or i in (0, 1) else 4]
        elbow = base.lerp(tip, .66) + Vector((.029*sign, -.022, -.071))
        m.rod(base, elbow, girth*.6, girth*.29, 'oldbark', 8)
        m.rod(elbow, tip, girth*.34, .012, 'oldbark', 7)
        if old and i in (2, 5):
            stub = elbow+Vector((-.058, -.104, .078))
            m.rod(elbow, stub, .04, .031, 'oldbark', 8)
            m.rod(stub, stub+Vector((-.006, -.01, .008)), .026, None, 'cut', 8)
        spray(m, tip, r*width, stage == 3)
        if i in (0, 3, 5):
            # A thin side shoot under the crown. Do not shift the seeded fruit above it.
            end = elbow + Vector((sign*.083, -.074, .089))
            m.rod(elbow, end, .012, .005, 'oldbark', 5)
            for j in range(4):
                a = j*2.4+i
                p = end+Vector((.056*math.cos(a), .056*math.sin(a), .021+j*.011))
                m.rod(end, p, .016, .002, 'oliveL' if j%2 else 'oliveA', 5)


def climber(m):
    # The left foot takes the next rung. The free hand draws a spray towards the basket.
    pose = stand((-.085, -.133, .363), (.072, -.12, .425), .17, .24, nod=-.21,
                 feet=((-.051, -.038, .096), (.044, .014, 0)), hip=(0, 0, .185))
    body(m, pose, tunic='blue', hem='woolD', belt='leather', head='cap', skin='skinD')


def gatherer(m):
    pose = stand((-.062, -.132, .397), (.057, -.11, .446), .18, -.21, nod=-.27)
    body(m, pose, tunic='wine', hem='woolD', mantle='wool', long=True, head='bun')


def cloth(m):
    # A warped linen square, with a woven stripe and an open slit around the trunk.
    m.r.seed(57)
    rows = []
    for j in range(10):
        row = []
        for i in range(12):
            x = -.60+.108*i+.037*math.sin(j)
            y = -.61+.111*j+.021*math.sin(i*2)
            z = .014+m.r.uniform(0, .035) * (1 if j in (0, 9) or i in (0, 11) else .47)
            row.append((x, y, z))
        if j:
            for i in range(11):
                if i == 5 and j >= 6:
                    continue
                m.add([rows[-1][i], rows[-1][i+1], row[i+1], row[i]], [(0, 1, 2), (0, 2, 3)],
                      'gatherStripe' if j in (2, 8) else 'gatherLinen')
        rows.append(row)
    for i in range(37):
        a = i*2.4
        r = m.r.uniform(.145, .48)
        m.ball(r*math.cos(a), r*math.sin(a)-.067, .046, .019,
               'oilpit' if i%4 else 'oliveB', 1.18, 6)


def picking(m, stage, variant):
    tree(m, 3, variant)
    m.at(rot=.64)
    cloth(m)
    if variant == 0:
        # A splayed ladder. Keep the lower rungs free of the figure.
        def rail(t, side):
            return (-.716+.487*t+side*(.157-.055*t), -.396+.27*t, .015+.886*t)
        for side in (-1, 1):
            m.rod(rail(0, side), rail(1, side), .024, .018, 'wood', 7)
        for i in range(7):
            t = .092+i*.14
            m.rod(rail(t, -1), rail(t, 1), .016, None, 'woodL', 6)
        put(m, climber, -.544, -.36, .345, 2.25)
        basket_x = .407
    else:
        put(m, gatherer, .566, -.287, .039, -1.86)
        # One low branch in her hand.
        m.rod((.36, -.21, .59), (.164, -.026, .725), .012, .018, 'oldbark', 5)
        spray(m, Vector((.304, -.162, .632)), .069, True)
        basket_x = -.418
    for i in range(2):
        x, y = basket_x + .255*i, -.459+.135*i
        hamper(m, x, y, .039, False, 1.32 if not i else 1.06)
        if not i:
            m.dome(x, y, .199, .13, 'oilpit', .44, 12)
            for j in range(21):
                a, r = j*2.4, .11*math.sqrt(j/21)
                m.ball(x+r*math.cos(a), y+r*math.sin(a), .26-.038*j/21, .023,
                       'oliveB' if j%4 else 'oilpit', .95, 6)


def bench(m, stage, variant):
    tree(m, 4, variant)
    m.at(.157, -.339, .012, .14)
    for x in (-.287, .287):
        m.box(x-.049, -.112, 0, x+.049, .12, .164, 'stone2')
        m.box(x-.037, -.126, .108, x+.036, -.1, .158, 'travL')
        m.cyl(x, 0, .212, .216, .018, None, 'bronze', 7)
    m.box(-.402, -.122, .16, .402, .126, .212, 'sill')
    m.box(-.173, -.126, .168, -.072, -.118, .193, 'stone2')


MODELS = {
    'oilpick': (picking, 1, (1,), 2),
    'oilbench': (bench, 1, (1,), 1),
    'oilpress': (press, 3, (1, 2), 1),
    'oilsweep': (sweep, 2, range(1, STEPS+1), 1),
    'oiltree': (tree, 1, (1, 2, 3, 4), 2),
    'oilsoil': (soil, 1, (1,), 2),
}


if __name__ == '__main__':
    import models
    import figures

    if Path(sys.argv[sys.argv.index('--')+1]).resolve().is_relative_to(HERE.parent):
        raise ValueError('Keep the proof outside the game.')
    models.ALL = MODELS
    models.NO_SHADE = {'oilsoil'}
    models.sides = lambda name: range(4)
    figures.FIGURES = {}
    runpy.run_path(str(HERE/'render.py'), run_name='__main__')

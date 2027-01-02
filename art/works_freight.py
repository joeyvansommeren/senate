"""The fixed part of a moving load, in the coordinates of the original model."""
from math import cos, pi, sin, tau
from pathlib import Path

import numpy as np

from sizes import FIGURE, TALL, figure_box
from works_views import BOATS

# Opt in only the cargo on a figure. The porter who carries beans wears sackcloth,
# the merchant wears the same red as his canopy, and woodD is also a belt.
BUNDLES = {
    'grain': 'sack', 'barley': 'straw', 'wool': 'wool woolD', 'wood': 'cut',
    'bread': 'bread cane', 'silver': 'oakD', 'beans': 'beans beansL cane', 'cloth': 'cream2 blue wine', 'bronze': 'bkBar bkBarL bkBarD', 'iron': 'barA barB barF', 'salt': 'woodL', 'hides': 'nHideD nHideR nHideP nCowK',
}
BASKETS = {
    'fish': 'woodL fish fishL', 'pork': 'ham fat', 'pottery': 'samian',
    'clay': 'bank bankL woodL', 'oil': 'oiljar samian', 'wine': 'clay samian',
    'beer': 'wood cask cut hoop', 'brick': 'bkA bkB bkC', 'sauce': 'cane sauceP sauceC', 'shellfish': 'wetReed wetReedL', 'cheese': 'nCheese nCheeseL nCheeseD nPlankL',
}
DYES = {'blue': 'stripBlue', 'wine': 'stripRed', 'green': 'lagoon',
        'yellow': 'stripGold', 'bark': 'haulLog'}
# The loads of packed.py.
BUNDLES |= {'barley': 'pad earB earBD', 'wool': 'baleA baleB baleC'}
BASKETS |= {'pottery': 'samian dishL tray', 'oil': 'jarO', 'wine': 'jarW'}


def block(points, y, z):
    # The long axis turns a quarter turn from the rollers and cart to the bed.
    # Keep the wedge holes and the grain on the same face through the lift.
    from hewing import LEFT, LONG, FRONT, WIDE, BED

    points[:, :3] -= (0, y, z)
    points[:, [0,1,3,4]] = points[:, [1,0,4,3]] * (-1,1,-1,1)
    points[:, :3] += (LEFT+LONG/2, FRONT+WIDE/2, BED)


def materials(key, tags, points):
    """Align the projection with the object as it is lifted or swung."""
    import people

    xyz = points[:, :3]
    actor, frame, _, _ = key.rsplit('_', 3)
    name, phase = actor[1:], int(frame)
    if name.startswith('piece_'):
        y, z = people.HOLDS[phase]
        xyz -= np.array((0, y, z*TALL))*FIGURE
        allowed = set(tags) - {'hold'}
    elif name.startswith('carrier_'):
        what = name.split('_')[1] # carrier_grain, and carrier_grain_G: the same load on somebody else
        if what in BASKETS:
            xyz[:, 1] -= np.sign(xyz[:, 0])*FIGURE*.008*sin(phase*tau/8)
            allowed = BASKETS[what].split()
        else:
            xyz[:, 2] -= FIGURE*TALL*(people.walk(phase/8, people.CALM)['hip'][2]-.19)
            allowed = BUNDLES[what].split()
    elif name in BOATS:
        if name == 'ship':
            # The sail bellies towards the bow. At the luffs the normal can
            # tip past 45 degrees. Keep the weave on the yard's x/z axes.
            cloth = (xyz[:, 2] >= .51*FIGURE) & (xyz[:, 1] < -.099*FIGURE)
            points[cloth, 3:] = (0, -1, 0)
        allowed = 'tar hull hullL sailR sail samian dishL jarW sack baleA baleB baleC'.split()
    elif name == 'oxload_great':
        block(points, .534*FIGURE, .302*FIGURE)
        allowed = ('chalkCut','chalkBed','chalkDust')
    elif name == 'beermule':
        allowed = ('cask', 'cut')
    elif name == 'merchant':
        allowed = ('cream2', 'sack', 'samian', 'clay')
    elif name == 'troupe':
        from troupe import BACK
        # The parked wagon faces across the road. Undo its hitch offset
        # and the turn in troupe.onroad before projecting the canvas.
        xyz[:, 1] -= BACK*FIGURE
        points[:, [0,1,3,4]] = points[:, [1,0,4,3]] * (-1,1,-1,1)
        allowed = ('hallR', 'linenW')
    elif name == 'oxcart_drag':
        allowed = ('bark', 'cut')
    elif name == 'oxcart':
        allowed = ()
    elif name.startswith(('cart_', 'cartless_', 'oxload_')):
        # Cart beds and ox loads have their own sheets. Skip the turning
        # spokes. A change of load must not repaint the wheel.
        allowed = set(tags) - {'wood', 'woodL', 'woodD', 'hubL', 'hold'}
    else:
        raise ValueError(name)
    return [DYES.get(t, t) if t in allowed or t == 'plankEnd' else '' for t in tags]


def cart(m, big=False):
    """Two iron shoes protect the sides where a rope bears on the boards."""
    w, y0, y1, base, top = (.23, .16, .9, .25, .35) if big else (.18, .08, .62, .19, .27)
    for side in (-1, 1):
        x = side*w
        for y in (y0+.061, y1-.068):
            m.box(x-.006, y-.014, base-.025, x+.006, y+.014, top, 'iron')
            m.rod((x, y, base+.012), (x+.014*side, y, base+.012), .012, None, 'bronzeL', 6)
        if not big:
            # Patch the worn tail of the bed. The rear remains open to the loader.
            m.box(x-.006, .475, .196, x+.006, .605, .25, 'plankEnd')
            m.box(x-.007, .108, .205, x+.007, .204, .255, 'wine')
            m.box(x-.009, .155, .205, x+.009, .171, .255, 'linen')
    # The open bed is made up of planks. The wheel rims and moving spokes
    # retain their original paints, including on an empty cart.
    for i in range(5):
        edge = (w-.028)*(i*.4-1)
        m.box(edge, y0+.027, base, edge+(w-.028)*.4-.007, y1-.025, base+.003, 'plankEnd')
    if not big:
        for i in range(4):
            x = -.157+i*.079
            m.box(x, .61, .154, x+.074, .624, .19, 'plankEnd' if i != 2 else 'wood')


def hoops(m, troupe):
    # The stage wagon is drawn at building scale. The merchant uses figure scale.
    if troupe:
        w, z, h, n, stops = .23, .5, .17, 9, (-.44, .44)
    else:
        w, z, h, n, stops = .215, .35, .2, 8, (.278, .384, .718, .815)
    for y in stops:
        ends = [(w*cos(i*pi/n), y, z+h*sin(i*pi/n)) for i in range(n+1)]
        for a, b in zip(ends, ends[1:]):
            m.rod(a, b, .009, None, 'wine' if troupe else 'sack', 5)
        for x in (-w, w):
            m.ball(x, y, z, .016, 'bronzeL', 1, 7)


def afloat(m, name, frame):
    import boats

    ship = name.startswith('ship')
    small = name.startswith('boat_')
    stations = boats.SHIP if ship else boats.SMALL if small else boats.BARGE
    for side in (-1, 1):
        # A painted rubbing strip follows the rising bow and stern.
        points = [(side*w, y, h-.022) for y, w, _, h in stations]
        for i, (a, b) in enumerate(zip(points, points[1:])):
            # The fishing boat has fresh wood at the two ends. Leave
            # the long rubbing strip in oiled wood beside the rower.
            paint = ('cut' if i in (0, len(points)-2) else 'wood') if small else 'wine'
            m.rod(a, b, .009 if small else .013, None, paint, 6)
        for j in (2, -3):
            y, w, _, h = stations[j]
            m.rod((side*w, y, h-.045), (side*w, y, h+.022), .013, None, 'rope', 6)
            m.ball(side*w, y, h+.021, .016, 'cut', .7, 7)
        if small:
            # Short leather loops at the oarlocks, clear of the net.
            m.rod((side*.15, .034, .113), (side*.15, .061, .139), .01, None, 'leather', 6)
        elif ship:
            # An anchor stock of lead hangs where a warship has its eye.
            m.rod((side*.146, -.86, .235), (side*.186, -.7, .215), .017, None, 'iron', 6)
        else:
            # A rope fender keeps the barge off the quay.
            m.rod((side*.24, .38, .13), (side*.259, .38, .06), .011, .026, 'rope', 7)
            m.ball(side*.259, .38, .059, .026, 'straw', 1, 7)
    if ship:
        # Bound ends on the yard. The two seams run along existing sail panels.
        for s in (-1, 1):
            m.rod((s*.416, -.08, 1.2), (s*.45, -.08, 1.2), .02, None, 'rope', 7)
        if name == 'ship':
            for u in (.2, .8):
                belly = (.2+.02*(frame % 2))*sin(pi*u)**.7
                seam = [(-.44+.88*u, -.1-belly*sin(pi*(.12+.8*j/6)), 1.18-.66*j/6)
                        for j in range(7)]
                for a, b in zip(seam, seam[1:]):
                    m.rod(a, b, .006, None, 'sack', 5)


def fit(model, name, frame):
    import kit
    import people

    kit.S['plankEnd'] = kit.S['woodL']
    if name in BOATS:
        people.put(model, afloat, name=name, frame=frame)
    elif name.startswith(('cart_', 'cartless_')):
        people.put(model, cart)
    elif name in ('merchant', 'oxcart'):
        people.put(model, cart, big=True)
        if name == 'merchant':
            people.put(model, hoops, troupe=False)
    elif name.startswith('oxload_'):
        # Rebuild the same cutout with the actual cart actor. The default
        # oxload driver has a different stance, and the new iron shoes must
        # cover both the grain and all four stone colours in the same places.
        import figures
        bed = kit.Model(3)
        figures.draw(bed, 'oxcart', 0)
        people.put(bed, cart, big=True)
        bed.cover()
        model.p['hold'] = bed.p['hold']
    elif name == 'troupe':
        from troupe import BACK
        people.put(model, hoops, y=BACK*FIGURE, k=1, troupe=True)


def record(model, name, frame, sides, folder):
    import surface_map

    fit(model, name, frame)
    for side in sides:
        path = Path(folder) / f'P{name}_{frame}_0_{side}.npz'
        surface_map.record(model, figure_box(name), 'P'+name, side, path)

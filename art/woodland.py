"""Small parts of trees in the wild, the orchard and the garden."""
from math import cos, sin, tau
from random import Random

from kit import S

# roofs.py uses the material name to lay snow on the tiles and thatch.
# Loose cuttings and the wicker of a hive have the same colour, but no roof.
S.update({'dryStem': S['reed'], 'dryStemD': S['reedD'], 'hiveBand': S['reedD'], 'dryBlade': S['thatch']})


def spray(m, x, y, z, h, colours, angle=0, count=7, bend=0):
    """Folded blades. The older outside leaves fall back towards the earth."""
    for i in range(count):
        a = angle + i * 2.4
        c, s = cos(a), sin(a)
        reach = h * (.22 + .58 * i / count)
        w = min(.022, h * .14)
        k = h * (1 - .63 * i / count)
        X, Y = x + c * reach * .48 + bend * .3, y + s * reach * .48
        tip = (x + c * reach + bend, y + s * reach, z + k)
        m.add([(x, y, z), (X - s*w, Y + c*w, z + k*.8),
               (X, Y, z + k*.9), (X + s*w, Y - c*w, z + k*.8), tip],
              [(0, 3, 4, 2), (0, 2, 4, 1)], colours[i % len(colours)])


def litter(m, x, y, reach, seed, colours=('fernD', 'hayA', 'logmoss'), z=.009, count=13):
    # Wind drives the fallen leaves into two drifts in the roots.
    roll = Random(seed).uniform
    for i in range(count):
        a = seed + roll(-.58, .58) + (2.65 if i % 3 == 0 else 0)
        q = roll(.4, 1) * reach
        X, Y = x + cos(a)*q, y + sin(a)*q
        b, r = roll(0, tau), roll(.021, .046)
        u, v = cos(b)*r, sin(b)*r
        m.add([(X-u, Y-v, z), (X+.4*v, Y-.4*u, z+.004),
               (X+u, Y+v, z+.009), (X-.4*v, Y+.4*u, z+.004)],
              [(0, 1, 2, 3)], colours[i % len(colours)])


def roots(m, x, y, r, seed, autumn=False):
    for i in range(5):
        a = seed + i*tau/5
        c, s = cos(a), sin(a)
        knee = (x+c*r*1.6, y+s*r*1.6, r*.53)
        m.rod((x, y, r*2.9), knee, r*.6, r*.43, 'barkG' if i == 2 else 'bark', 5)
        m.rod(knee, (x+c*r*(3+i*.3), y+s*r*3, .006), r*.44, .005, 'barkL', 5)
    # A sapling has little duff of its own. Leave room for the fallen blossom.
    if r < .04:
        spray(m, x+.08, y-.05, .004, .064, ('brushA', 'logmoss', 'fernD'), seed)
        return
    for i in (0, 2, 3):
        a = seed + i*2.34
        spray(m, x+cos(a)*r*3, y+sin(a)*r*3, .005, r*(2.5-i*.36),
              ('hayA', 'fernD') if autumn else ('fern', 'bladeA', 'brushL'), a)
    litter(m, x, y, min(.39, r*7), seed, ('rustA', 'goldL', 'fernD') if autumn
           else ('fernD', 'hayA', 'logmoss'), count=25 if autumn else 12)


def brackets(m, x, y, radius, side):
    """Three shelves of fungus on the damp side of a stool. The young rims are pale."""
    for i, size in enumerate((.042, .058, .033)):
        a = side + (.38, -.12, .17)[i]
        u, v = x + radius*cos(a), y + radius*sin(a)
        z = .037 + .034*i
        m.dome(u, v, z, size, 'hayL', .35, 8)
        m.dome(u, v, z+.006, size*.84, 'fernD', .46, 8)


def stool(m, x, y, seed, autumn):
    """A low bramble clings to one root with two fruiting tips outside the shade."""
    a = seed*.86
    u, v = cos(a), sin(a)
    for i in range(3):
        q = .12+i*.041
        X, Y = x+q*u, y+q*v
        h = .078+.023*(i%2)
        m.rod((x, y, .006), (X, Y, h), .012, .006, 'brushB', 5)
        for hand in (-1, 1):
            t = (X-.049*v*hand, Y+.049*u*hand, h+.018*hand)
            m.rod((X, Y, h), t, .024, .012, 'fernD' if autumn else 'brushL', 5)
        if i != 1:
            m.ball(X, Y, h+.013, .023, 'rustA' if autumn else 'berry', .9, 6)


def endgrain(m, x, y, z, radius):
    # Heartwood splits from the rim inwards as the stump dries.
    m.cyl(x+.009, y-.006, z, z+.003, radius*.32, None, 'cut', 8)
    for a, reach in ((.46, .22), (2.1, .62), (4.38, .43)):
        u, v = cos(a)*radius, sin(a)*radius
        m.add([(x+u, y+v, z+.005), (x+u*.88-v*.15, y+v*.88+u*.15, z+.005),
               (x+u*reach, y+v*reach, z+.005)], [(0, 1, 2)], 'bark')


def bough(m, base, tip, radius, colours, seed, flat=.74, bark='barkL', width=.026,
          blossom=False, fruit=None, fullness=1):
    """An elbow forks into three sprays. The same wood shows through in winter."""
    roll = Random(seed).uniform
    x, y, z = tip
    X, Y, Z = base
    elbow = (X*.38+x*.62+roll(-.04,.04), Y*.38+y*.62+roll(-.04,.04), Z*.63+z*.37)
    m.rod(base, elbow, width*1.18, width*.83, bark, 6)
    m.rod(elbow, tip, width*.94, width*.56, bark, 5)
    for i in range(3):
        a = seed + i*tau/3 + roll(-.35, .35)
        u, v = cos(a)*radius, sin(a)*radius
        h = radius * flat * (.24 if i == 0 else roll(-.38, .12))
        end = (x+u*.63, y+v*.63, z+h)
        m.rod(elbow if i == 1 else tip, end, width*.71, width*.38, bark, 5)
        for side in (-1, 1):
            bud = (end[0]+u*.24-side*v*.28, end[1]+v*.24+side*u*.28,
                   end[2]+radius*flat*roll(.16, .64))
            m.rod(end, bud, width*.31, .0035, bark, 4)
            if fruit:
                m.ball(bud[0], bud[1], end[2]-.014, .023, fruit, 1.1, 6)
        if not colours:
            continue
        if blossom:
            for j in range(18):
                p = [end[k]+m.r.uniform(-.45,.45)*radius for k in range(3)]
                m.ball(*p, m.r.uniform(.016, .027), m.r.choice(colours), .8, 5)
        else:
            m.leaves(*end, fullness*radius*(.524 if i == 0 else .443), colours, flat,
                     int(radius*195), min(.043, radius*.214))
            # A fork of new leaves reaches beyond the old pad. Fold each blade
            # around a sunlit midrib. Keep the same tips as its colour changes.
            if (seed+i) % 3:
                scale = radius * fullness
                centre = (end[0]+u*.24, end[1]+v*.24, end[2]+scale*flat*.38)
                for j in (-1, 0, 1):
                    angle = a+j*.76
                    dx, dy = cos(angle)*scale, sin(angle)*scale
                    X, Y, Z = centre
                    high = scale*(.19 if j else .28)*flat
                    m.add([centre, (X+dx*.32-dy*.16, Y+dy*.32+dx*.16, Z+high*.32),
                           (X+dx*.37, Y+dy*.37, Z+high),
                           (X+dx*.32+dy*.16, Y+dy*.32-dx*.16, Z+high*.36),
                           (X+dx*.69, Y+dy*.69, Z+high*.74)],
                          [(0, 1, 4, 2), (0, 2, 4, 3)], colours[1 if j == 1 else 2])
    if colours and not blossom:
        m.leaves(x, y, z, fullness*radius*.584, colours, flat, int(radius*307), min(.046, radius*.24))


def spur(m, x, y, z, angle, r):
    """A broken lower limb, with a pale face where the bark ends."""
    u, v = cos(angle)*r, sin(angle)*r
    end = (x+u*2.2, y+v*2.2, z+r*1.55)
    m.rod((x,y,z), end, r*.68, r*.38, 'bark', 6)
    m.rod(end, (end[0]+u*.13, end[1]+v*.13, end[2]+.006), r*.34, None, 'woodL', 6)

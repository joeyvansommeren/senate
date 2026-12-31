"""Small signs of pruning, picking and meals in the garden.

All the dimensions are relative to the planting or the masonry. None of these
parts draws a new sprite or advances a model's random sequence.
"""
from math import cos, sin, tau

from woodland import litter


def sprig(m, x, y, z, angle, tall, tones):
    """Pairs of leaves on a single new shoot. The last two have not unfolded."""
    c, s = cos(angle), sin(angle)
    tip = (x+c*tall*.48, y+s*tall*.48, z+tall)
    m.rod((x, y, z), tip, .009, .004, tones[0], 4)
    for i in range(5):
        d = (1-2*(i%2))*(.48-.044*i)*tall
        h = tall*(.13+.174*i)
        a, b = x+c*h*.48, y+s*h*.48
        u, v = c*tall*.21-s*d, s*tall*.21+c*d
        m.add([(a, b, z+h), (a+u*.58+v*.45, b+v*.58-u*.45, z+h+.01),
               (a+u, b+v, z+h+.03), (a+u*.52-v*.4, b+v*.52+u*.4, z+h+.022)],
              [(0, 1, 2), (0, 2, 3)], tones[1 if i < 2 else 2])


def hedge_growth(m, shape, wild):
    # Avoid the joining faces, including those of a four-way junction.
    for arm in range(4):
        if not (shape >> arm) & 1:
            continue
        a = arm*tau/4
        c, s = cos(a), sin(a)
        for i in range(3):
            along = .216+.099*i
            out = .119*(-1 if (arm+i)%2 else 1)
            x, y = along*s+out*c, along*c-out*s
            h = (.081, .053, .067)[i]
            m.ball(x, y, .271, h, 'clipA' if i == 1 else 'clipL', .83, 7)
            sprig(m, x, y, .284, -a+i*2.7, h*(2.08 if wild else 1.14),
                  ('weedB','weedA','weedL') if wild else ('clipB','clipA','clipL'))
            if wild and i == 0:
                # Bindweed winding up the side, just below the shears.
                for j in range(6):
                    q = .151+.014*sin(j*2.6)
                    p = along+.049*sin(j*.84)
                    m.ball(p*s+q*c, p*c-q*s, .044+j*.047, .034, 'weedA', .81, 6)
                m.dome(x+.067*c, y-.067*s, .307, .032, 'whiteF', .77, 7)


def ribbons(m, x, y, z, side):
    # A knot on the beam with two unequal loose ends.
    m.box(x-.036, y-.043, z, x+.036, y+.043, z+.068, 'stuccoR')
    m.box(x-.013, y-.046, z-.004, x+.013, y+.046, z+.072, 'santL')
    for hand in (-1, 1):
        X, Y, Z = x+hand*.052, y+side*.082, z-.101+.038*hand
        m.add([(x-.018, y+side*.045, z+.041), (x+.018, y+side*.045, z+.041),
               (X+.017, Y, Z), (X-.016, Y, Z-.015)],
              [(0, 1, 2, 3)], 'roseL' if hand == 1 else 'stuccoR')


def shade(m, f):
    # A blue border along a linen cloth pulled halfway over two of the rafters.
    # It comes down before the leaves drop and stays indoors if the place goes wild.
    if f in (2, 3):
        for i in range(7):
            a = -.605+i*.075
            z = 1.162+.018*(i%2)
            tone = 'blue' if i in (0, 5) else 'whiteF'
            m.add([(a, -.784, z), (a+.075, -.784, 2.342-z), (a+.075, .674, 2.342-z),
                   (a, .674, z), (a, -.816, 1.016+.015*(i%2)),
                   (a+.075, -.816, 1.031-.015*(i%2))],
                  [(0, 1, 2, 3), (0, 4, 5, 1)], tone)
        for side in (-1, 1):
            ribbons(m, side*.735, side*.74, 1.026, side)
        # A loaf cut in two and a second glazed cup. A napkin hangs over the bench.
        m.dome(.034, -.134, .235, .071, 'bread', .62, 9)
        m.rod((.001, -.152, .261), (.059, -.117, .266), .008, .006, 'wheatL', 4)
        m.turn(-.112, .113, .236, [(.024, 0), (.04, .048), (.031, .048), (.024, .012)], 'blue', 10)
        m.box(-.25, -.534, .136, -.055, -.365, .15, 'whiteF')
        m.box(-.25, -.536, .054, -.055, -.517, .143, 'whiteF')
        for x in (-.226, -.198):
            m.box(x, -.539, .062, x+.016, -.536, .143, 'blue')
            m.box(x, -.536, .15, x+.016, -.368, .153, 'blue')
    for side in (-1, 1):
        # The lower paint stops below the vine. The gold stripe is picked out
        # on the raised moulding, never across an opening.
        for x in (-.74, .74):
            m.cyl(x, side*.74, .291, .316, .063, None, 'blue', 12)
            m.cyl(x, side*.74, .316, .328, .066, None, 'santL', 12)
        for j in range(5):
            x = -.48+j*.22
            m.box(x, side*.806, .02, x+.117, side*.849, .024, 'sandA' if j%2 else 'sandB')
    if f != 4:
        m.jar(.555, -.658, .021, 1.47, 'potT')
        m.cyl(.555, -.658, .134, .159, .074, None, 'santL', 12)
        m.basket(-.61, .512, .02, 1.17, 'grapeB' if f == 3 else 'leafC')
    else:
        litter(m, -.5, .47, .24, 78, ('fernD', 'autA', 'autL'), .03, 27)


def orchard_work(m, kept):
    # Corner by the gate for sorting windfalls. Neither path nor any of the
    # planting holes is covered. The same crate stays behind when abandoned.
    x, y = -.925, -1.087
    m.box(x-.172, y-.092, .01, x+.172, y+.092, .031, 'woodD')
    for s in (-1, 1):
        m.box(x+s*.155, y-.098, .031, x+s*.179, y+.098, .173, 'wood')
        for z in (.039, .107):
            m.box(x-.162, y+s*.084, z, x+.162, y+s*.099, z+.049, 'woodL')
        for i in range(2):
            m.ball(x+s*.15, y+(.096 if i else -.096), .134, .011, 'iron', 1, 5)
    if kept:
        for i in range(9):
            m.ball(x-.098+(i%3)*.095, y-.039+.041*(i//3), .147+.037*(i%3 == 1),
                   .044, 'fruitR' if i%4 else 'fruitY', .9, 7)
        m.box(x+.013, y-.119, .056, x+.106, y-.105, .172, 'blue')
        m.box(x+.026, y-.122, .078, x+.093, y-.119, .098, 'whiteF')
        # A small billhook rests on the coping.
        m.rod((.596, -1.404, .211), (.832, -1.368, .211), .019, .016, 'woodL', 6)
        m.rod((.824, -1.369, .211), (.913, -1.368, .211), .02, .035, 'iron', 6)
        m.rod((.914, -1.368, .211), (.913, -1.433, .211), .031, .004, 'iron', 5)
        for s in (-1, 1):
            ribbons(m, s*.357, -1.39, .313, -1)
        # Stacked empty pots by the hive stand, one glazed rim among them.
        for j in range(3):
            m.turn(1.143, .326, .052*j, [(.046, .003), (.078, .086), (.069, .086),
                   (.035, .022)], 'potT' if j != 1 else 'blue', 10)
    else:
        for i in range(4):
            sprig(m, x+.057*i-.068, y, .042, 2.73*i, .224, ('weedB','weedA','weedL'))
        m.rod((-.85, -.87, .033), (-1.18, -.56, .023), .024, .014, 'barkG', 5)
    for i in range(13):
        # Worn paving stones at the mouth of the path.
        u = -.201 + i%3*.15
        v = -1.412+i//3*.105
        m.box(u, v, .012, u+.133, v+.092, .017, ('travB', 'sandA', 'sandL', 'travA')[i%4])


def trained_vine(m, f, v, z):
    # One vine runs along a rail. The other crosses it to reach the next post.
    sign = 1-2*v
    for i in range(8):
        x = -.42+i*.103
        y = sign*(.38 if v == 0 else .38-.071*i)
        m.rod((x, y, z+.063), (x+.107, y+.018*sign, z+.092), .019, .013, 'barkG', 5)
        if f != 1 and i % 2:
            sprig(m, x, y, z+.08, i*.7, .109, ('vineB', 'vineA', 'vineL' if f < 4 else 'autL'))
    if f in (3, 4):
        ribbons(m, .374*sign, -.4, z, -1)

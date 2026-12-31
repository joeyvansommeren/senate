"""Water leaves lines under joints. The dry channel and its holdouts share them."""
from math import cos, sin, pi

import detail_fittings as p
import public_life as life
import yard_tools as tools


def spring(m, stage):
    if stage == 1:
        # White stones at the source, reeds and their copper-coloured seed heads.
        for i in range(7):
            a = i*.476
            m.ball(.193*cos(a), .142*sin(a)+.045, .032, .027, 'travS', .61, 6)
        for i in range(5):
            x, y = -.283+.031*i, .147+.028*(i%2)
            h = .187+.043*(i%3)
            m.rod((x, y, .039), (x-.012*i, y, h), .008, None, 'leafB', 5)
            m.ball(x-.012*i, y, h, .014, 'rushes', 2.45, 6)
    elif stage == 2:
        tools.flag(m, -.42, -.14, .543)
        p.coil(m, -.167, .067, .248, .069)
        p.line(m, [(-.42, .3, .539), (.42, .3, .539), (.42, -.14, .539)], .011, 'rope')
        for d in (-1, 1):
            m.rod((d*.426, -.139, .04), (d*.426, .298, .455), .015, None, 'wood', 5)
            p.lash(m, .42*d, .3, .538, .027)
    else:
        life.sunburst(m, -.068, .463, .303, .153, 'lagoon')
        m.rod((0, -.076, .488), (0, -.106, .488), .039, None, 'gold', 9)
        for d in (-1, 1):
            m.box(d*.253, -.09, .118, d*.31, -.078, .417, 'travL')
            m.box(d*.326, .035, .109, d*.341, .281, .337, 'cinnabar')
            m.rod((d*.34, .158, .224), (d*.36, .158, .224), .079, None, 'travL', 11)
            m.rod((d*.36, .158, .224), (d*.368, .158, .224), .047, None, 'verdigris', 8)
            m.box(d*.216, -.48, .091, d*.203, -.112, .133, 'lagoon')
        for j in range(7):
            a = (j+.5)*pi/7
            m.rod((.171*cos(a), -.085, .21+.171*sin(a)),
                  (.213*cos(a), -.085, .21+.213*sin(a)), .009, None, 'travL', 5)


def pier(m, side, t, z, high):
    # Half of a bond stone on either side of the join. Runoff collects
    # beneath its leading corner and in the holes left by the shuttering.
    for d in (-1, 1):
        m.box(d*.396, side*(t+.026), z+.023, d*.489, side*(t+.033), z+.102, 'travS')
        m.box(d*.422, side*(t+.033), z+.049, d*.451, side*(t+.036), z+.078, 'aqD')
        if high-z > .55:
            m.box(d*.371, side*(t+.026), high-.223, d*.49, side*(t+.032), high-.184, 'ringA')
            m.box(d*.383, side*(t+.026), high-.294, d*.406, side*(t+.033), high-.221, 'wetLime')
            m.box(d*.491, side*.068, high-.456, d*.368, side*.082, high-.443, 'travS')


def arch(m, side, t, spring, laid, wood):
    y = side*(t+.022)
    if laid == 1:
        # Splayed keystone with a lead plug. Keep the whole opening clear.
        m.add([(-.049, y, spring+.371), (.049, y, spring+.371),
               (.077, y, spring+.439), (-.077, y, spring+.439)], [(0, 1, 2, 3)], 'travL')
        m.rod((0, y, spring+.408), (0, y+side*.013, spring+.408), .024, None, 'verdigris', 7)
        for d in (-1, 1):
            m.box(d*.286, side*t, spring+.332, d*.376, side*(t+.008), spring+.395, 'aqB')
            m.box(d*.312, side*t, spring+.295, d*.341, side*(t+.011), spring+.36, 'wetLime')
    elif wood:
        m.rod((-.298, side*.137, spring+.012), (.298, side*.137, spring+.012), .022, None, 'woodN', 6)
        for d in (-1, 1):
            m.rod((0, side*.137, spring+.012), (d*.229, side*.137, spring+.238),
                  .018, None, 'woodL', 5)
            p.lash(m, d*.242, side*.136, spring+.016, .029)
        m.rod((0, side*.137, spring), (0, side*.137, spring+.313), .018, None, 'pole', 6)
    else:
        for d in (-1, 1):
            m.rod((d*.33, y, spring+.166), (d*.362, y, spring+.203), .017, .024, 'ringB', 5)
            p.moss(m, d*.391, y, spring-.008, .62)


def channel(m, side, z, start, end):
    # A drip edge under the cover slabs. Stop at each end of the run.
    m.box(start, side*.189, z+.159, end, side*.212, z+.188, 'aqD')
    m.box(start, side*.186, z+.188, end, side*.229, z+.214, 'trav')
    # Opposite halves use the same positions. Iron cramps bridge the
    # joints without projecting into the flowing water or its cover slabs.
    for a in (-.351, .282):
        if start+.046 < a < end-.046:
            m.box(a-.041, side*.205, z+.076, a+.041, side*.213, z+.101, 'verdigris')
            for d in (-1, 1):
                m.ball(a+d*.029, side*.215, z+.088, .011, 'bronzeL', 1, 6)
    for x in (-.446, .446):
        if start < x < end:
            m.box(x-.015, side*.151, z+.237, x+.015, side*.198, z+.241, 'travS')


def bend(m, high, crown):
    rect = (-.31, -.31, .31, .31)
    for side in 'bl':
        # The two unconnected faces carry a brick relieving arch.
        m.on(rect, side, .148, .472, .134, .435, .001, .014, 'aqD')
        m.on(rect, side, .176, .444, .157, .429, .015, .023, 'travS')
        m.on(rect, side, .099, .521, .118, .165, .003, .047, 'trav')
        for i in range(9):
            u = .143+.037*i
            h = .423+.119*sin(pi*(i+.5)/9)
            m.on(rect, side, u, u+.035, .419, h, .01, .022, 'travS')
            m.on(rect, side, u, u+.035, h, h+.046, .01, .029, 'ringA' if i%2 else 'ringB')
        if crown:
            p.frieze(m, rect, side, .023, .597, high-.14, .016, 'lagoon', 'trav')
        m.on(rect, side, .133, .18, .026, .122, .004, .014, 'wetLime')


def tank(m, z):
    for d in (-1, 1):
        m.box(-.11, d*.226, z+.105, .11, d*.235, z+.169, 'ringA')
        m.box(d*.226, -.111, z+.105, d*.235, .111, z+.169, 'ringA')
        m.box(d*.138, -.096, z+.309, d*.18, .096, z+.316, 'travS')


def tower(m, f, b, level):
    rect = (-b, -b, b, b)
    if f in (1, 2):
        for side in 'frbl':
            for u in (.21, 2*b-.315):
                m.on(rect, side, u, u+.105, .052, .692, .004, .029, 'aqB')
                for h in (.064, .616):
                    m.on(rect, side, u-.016, u+.121, h, h+.05, .025, .04, 'trav')
                m.on(rect, side, u+.018, u+.084, .123, .59, .027, .034, 'travS')
            if f == 1:
                m.on(rect, side, 0, 2*b, 1.171, 1.201, .035, .066, 'travS')
                for u in (.12, 2*b-.21):
                    m.on(rect, side, u, u+.09, 1.079, 1.161, .005, .044, 'aqB')
                    m.on(rect, side, u-.016, u+.106, 1.154, 1.2, .003, .087, 'travL')
                for u in (.487, .947):
                    m.on(rect, side, u, u+.061, .929, 1.15, .001, .015, 'trav')
                # The glazed wave runs just above the floor of the tank.
                m.on(rect, side, .108, 2*b-.108, .784, .88, .002, .024, 'lagoon')
                for j in range(12):
                    u = .14+j*.1
                    z = (.806, .836, .844, .814)[j%4]
                    m.on(rect, side, u, u+.102, z, z+.023, .023, .03, 'foam')
                for i in range(11):
                    u = .15+i*.114
                    m.on(rect, side, u, u+.05, 1.147, 1.192, 0, .038, 'travL')
                for u in (.45, 1.03):
                    m.on(rect, side, u-.067, u+.067, .264, .564, .003, .013, 'hallR')
                    m.on(rect, side, u-.032, u+.032, .307, .526, .012, .02, 'gold')
            else:
                for u in (.161, .589, 1.109):
                    m.on(rect, side, u, u+.057, .239, .302, .003, .009, 'wetLime')
                m.on(rect, side, .553, .928, .427, .466, .001, .033, 'trav')
                for j in range(3):
                    m.on(rect, side, .624+j*.098, .67+j*.098, .334, .372, .012, .019, 'travL')
        if f == 1:
            # One nest and one bird, both on the dry ledge, above the inlet.
            life.nest(m, -.588, .716, .782)
            life.bird(m, -.349, .764, .783, -1)
            for d in (-1, 1):
                m.rod((d*.837, -.838, 1.28), (d*.014, -.013, 1.686), .027, None, f'tile{m.family}Cap', 7)
                m.rod((d*.837, .838, 1.28), (d*.014, .013, 1.686), .027, None, f'tile{m.family}Cap', 7)
                for x in (-.625, .625):
                    m.rod((x, d*.719, 1.207), (x, d*.903, 1.185), .031, .025, 'verdigris', 7)
                    m.ball(x, d*.914, 1.175, .034, 'bronzeL', .76, 8)
            # A cast outlet and its dark bore, opposite the keeper.
            m.rod((0, -.738, .36), (0, -.812, .36), .145, .121, 'verdigris', 14)
            m.rod((0, -.81, .36), (0, -.912, .36), .086, .095, 'bronze', 12)
            m.rod((0, -.898, .36), (0, -.93, .36), .113, None, 'bronzeL', 12)
            m.rod((0, -.93, .36), (0, -.934, .36), .077, None, 'recess', 12)
            life.figure(m, 0, .756, .264, 1)
    elif f == 3:
        # Leave the space within the scaffold empty for each finished level.
        for d in (-1, 1):
            m.rod((-.904, d*.942, .021), (-.361, d*.942, .653), .019, None, 'pole', 5)
            p.coil(m, -.558, d*.876, level-.051, .059)
            for i in range(7):
                x = .324+.077*i
                m.box(x, d*.959, .161, x+.077, d*.945, .642, 'linen' if i%3 else 'dyedWool')
            m.rod((.301, d*.954, .633), (.93, d*.954, .633), .016, None, 'pole', 5)
        for j in range(6):
            h = .079+j*.103
            m.rod((.948, -.276, h), (.948, -.117, h), .012, None, 'woodN', 6)
        for y in (-.276, -.117):
            m.cyl(.948, y, 0, level, .014, None, 'wood', 6)
    else:
        tools.survey(m, -.469, .145, .609)
        tools.shutter(m, .051, -.599, .018)
        tools.flag(m, .88, .879, .158, -1)
        p.prints(m, (-.245, -.654), (.283, .035), .018, 6, 'lime2')


def basin(m, wet):
    life.nailheads(m, .55, -.786, .023, .099, .305)
    p.frieze(m, (-.52, -1.02, .3, -.76), 'f', .017, .804, .058, .009, 'travL', 'lagoon')
    for x in (-.36, -.11, .14):
        m.rod((x, -.755, .353), (x, -.784, .353), .063, None, 'bronzeL', 9)
        m.box(x-.036, -.768, .162, x-.006, -.761, .306, 'wetLime')
    if wet:
        p.pail(m, -.662, -.913, .021)
    else:
        p.chip(m, .144, -1.019, .175, .058)
        p.moss(m, -.498, -.822, .153, .66)


def conduit(m, f, wall):
    if f < 4:
        for d in (-1, 1):
            m.box(-.16+d*.189, -.307, .127, -.16+d*.299, -.299, .19, 'oldClay')
        if f == 1:
            p.moss(m, -.332, -.532, .042, 1.29)
            for i in range(4):
                m.rod((.359+i*.076, .267, .066), (.389+i*.076, .416, .036), .041, None, 'ringB', 6)
            m.rod((-.471, -.413, .035), (.026, -.667, .06), .049, .029, 'timberD', 6)
        elif f == 2:
            tools.flag(m, .9, .102, .254, -1)
            p.line(m, [(.35, .117, .284), (.49, .128, .166), (.685, .128, .284)], .01, 'rope')
            tools.hod(m, -.689, -.414, .023, 'soil')
        else:
            p.pail(m, .432, -.263, .017)
            tools.bench(m, .694, -.757, .019)
            p.prints(m, (.429, -.748), (.333, -.138), .019, 6, 'wetLime')
            p.ripple(m, -.102, -.486, .052, .119)
        return
    for side in 'frbl':
        for u in (.031, .62):
            m.on(wall, side, u, u+.068, .119, 1.049, 0, .022, 'trav')
            for h in (.16, .521, .939):
                m.on(wall, side, u-.012, u+.081, h, h+.04, .015, .028, 'ringA')
        if f == 5:
            m.on(wall, side, .205, .515, .663, .697, .01, .037, 'travS')
            m.on(wall, side, .185, .535, .697, .72, 0, .057, 'travL')
            p.frieze(m, wall, side, .021, .702, 1.014, .016, 'lagoon', 'gold')
            m.on(wall, side, .338, .379, .719, .981, .011, .019, 'verdigris')
    if f == 4:
        tools.flag(m, -.655, -.431, 1.157)
        p.coil(m, -.478, -.37, .994, .047)
        p.line(m, [(-.107, -.744, .675), (-.004, -.684, .872), (.071, -.615, .675)], .01, 'rope')
    else:
        life.figure(m, -.167, .432, .159, 1)
        p.frieze(m, (-.62, -.82, .3, -.3), 'f', .026, .891, .054, .009, 'cinnabar', 'travL')
        for x in (-.38, -.16, .06):
            m.rod((x, -.307, .306), (x, -.319, .306), .073, None, 'verdigris', 11)
            m.rod((x, -.316, .306), (x, -.356, .306), .056, .04, 'bronzeL', 10)
            m.rod((x, -.355, .306), (x, -.361, .306), .032, None, 'aqD', 10)
            p.ripple(m, x, -.5, .118, .074)
        life.bird(m, -.163, .069, 1.472, 1)
        p.pail(m, .394, -.801, .021)

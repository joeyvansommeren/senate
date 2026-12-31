"""One trade at a time. Make the order of work readable from above."""
from math import cos, sin, tau

import detail_fittings as p
import public_life as life
from roof_families import loose


def survey(m, x, y, h=.66):
    # A groma. The stand is offset so that the sight lines clear the upright.
    r = h*.343
    m.cyl(x-r*.5, y, .012, h-.04, .023, .017, 'woodOiled', 7)
    m.rod((x-r*.5, y, h-.067), (x, y, h-.018), .023, None, 'bronze', 6)
    for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        a, b = x+r*dx, y+r*dy
        m.rod((x, y, h), (a, b, h), .016, None, 'woodN', 6)
        m.rod((a, b, h), (a, b, .48*h), .007, None, 'rope', 5)
        m.cyl(a, b, .48*h-.046, .48*h+.021, .004, .031, 'bronzeL', 6)
        m.ball(a, b, h, .023, 'festivalRed', 1, 6)
    m.cyl(x, y, h-.038, h+.036, .031, None, 'gold', 8)


def hod(m, x, y, z, fill='lime2'):
    # A carrying tray with two long handles, loaded on one end.
    for d in (-1, 1):
        m.box(x-.28, y+d*.082-.014, z, x+.28, y+d*.082+.014, z+.029, 'woodL')
        m.box(x-.157, y+d*.101-.012, z+.036, x+.157, y+d*.101+.012, z+.105, 'wood')
        m.box(x+d*.149, y-.103, z+.036, x+d*.164, y+.103, z+.107, 'woodN')
    m.box(x-.166, y-.106, z+.027, x+.166, y+.106, z+.046, 'woodL')
    for i in range(4):
        m.ball(x-.059+i*.035, y+.027*(-1)**i, z+.072, .065, fill, .59+i*.08, 6)


def flag(m, x, y, z, d=1, colour='cinnabar'):
    m.cyl(x, y, z-.034, z+.23, .013, .011, 'woodN', 6)
    m.add([(x, y, z+.228), (x+.073*d, y+.029, z+.214), (x+.158*d, y, z+.175),
           (x+.073*d, y+.029, z+.131), (x, y, z+.104)], [(0, 1, 3, 4), (1, 2, 3)], colour)
    m.cyl(x, y, z+.202, z+.238, .017, None, 'rope', 6)


def shutter(m, x, y, z, n=5):
    # Form boards and the diagonal that stops them spreading when filled.
    for i in range(n):
        a = x+i*.095
        m.box(a, y, z, a+.09, y+.04, z+.195, 'woodN' if i%3 else 'woodL')
    for a in (x+.069, x+n*.095-.069):
        m.box(a-.019, y-.035, z, a+.019, y+.012, z+.257, 'woodOiled')
        m.rod((a, y-.208, z), (a, y-.026, z+.18), .019, None, 'pole', 6)
        m.ball(a, y-.043, z+.143, .014, 'iron', 1, 6)
    m.rod((x+.06, y-.039, z+.026), (x+.095*n-.065, y-.039, z+.19), .019, None, 'woodL', 5)


def bench(m, x, y, z=.016, painted=False):
    for a in (x-.131, x+.131):
        for d in (-1, 1):
            m.rod((a, y+d*.109, z), (a, y-d*.047, z+.171), .02, None, 'wood', 5)
    for d in (-1, 1):
        m.box(x-.216, y+d*.048-.046, z+.171, x+.216, y+d*.048+.046, z+.196, 'woodN')
    if painted:
        for i, mat in enumerate(('cinnabar', 'yellowP', 'lagoon')):
            a = x-.142+i*.117
            m.turn(a, y, z+.196, [(.042, 0), (.05, .06), (.041, .064)], 'samian', 8)
            m.cyl(a, y, z+.249, z+.264, .042, None, mat, 9)
        for i in (-1, 1):
            m.rod((x+.104, y, z+.241), (x+.108+.066*i, y, z+.379), .008, None, 'woodN', 5)
    else:
        m.box(x-.14, y-.084, z+.197, x+.064, y+.079, z+.305, 'tufaL')
        for i in range(3):
            a = x-.058+.014*i
            m.rod((a, y-.052+i*.051, z+.299), (a-.019, y-.052+i*.051, z+.368),
                  .009, .015, 'iron', 5)
        m.rod((x+.143, y-.104, z+.211), (x+.149, y+.064, z+.224), .012, None, 'wood', 5)
        m.box(x+.093, y+.021, z+.2, x+.194, y+.061, z+.253, 'iron')
        for i in range(9):
            m.ball(x+.05*cos(i*3), y-.155+.064*sin(i*2), z+.009, .016+(i%3)*.008, 'tufaL', .52, 5)


def ramp(m, x, y, z, length, rise):
    # Cleats, worn by the climb. Two nailed sleepers take the weight.
    for d in (-1, 1):
        a = x+d*.055
        m.rod((a, y, z), (a, y+length, z+rise), .069, None, 'woodN' if d < 0 else 'woodL', 4)
    for j in range(1, 6):
        v, h = y+length*j/6, z+rise*j/6+.053
        m.box(x-.114, v-.013, h, x+.114, v+.013, h+.024, 'wood')
        for d in (-1, 1):
            p.nails(m, x+d*.082, v, h+.025, .009)


def screens(m, at, side, posts, gap, z, k):
    # One bay carries the spare putlogs. A rope ties them to the rail.
    if len(posts) < 4:
        return
    a, b = posts[0], posts[1]
    if side in 'fl' and k == 0:
        for i in range(3):
            h = z+.033+.035*i
            m.rod((*at(side, a+.033, .074), h), (*at(side, b+.136, .074), h),
                  .018, None, 'woodN' if i else 'pole', 6)
        for u in (a+.1, b-.032):
            p.line(m, [(*at(side, u, .04), z+.019), (*at(side, u, .047), z+.12),
                       (*at(side, u, .099), z+.12), (*at(side, u, .105), z+.018)], .009, 'ropeD')
    if side == 'r' and k == 0:
        # A strip of dyed wool marks the end of the hoisting bay.
        u = posts[-2]
        for j in range(3):
            c = u+.012+j*.036
            m.add([(*at(side, c+dx, gap+dep), z+h) for dx, dep, h in (
                (0, .011, .16), (.036, .011, .16), (.036, .036, -.056), (0, .036, -.049))],
                [(0, 1, 2, 3)], 'dyedWool' if j != 1 else 'linen')
    if k and side == 'b':
        p.coil(m, *at(side, posts[-2]-.08, .062), z+.016, .052)


def shade(m, points, z0, z1):
    # Woven stripes are sewn into the sagging canvas. They move with the edge.
    n = len(points)-1
    for j in (1, n-2):
        def hem(i, t):
            a, b = points[i]
            return (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t,
                    z1+(z0-z1)*t-.03*sin(i*tau/(2*n))*(1-.5*t))
        for i in (j, j+1):
            m.rod(hem(i, .019), hem(i, .958), .011 if i == j else .007,
                  None, 'dyedWool' if i == j else 'cinnabar', 5)


def groundworks(m, n, stage, e):
    if stage == 1:
        for d in (-1, 1):
            flag(m, d*e, -d*(e+(.1 if n == 1 else .16)), .142, -d)
        if n == 1:
            m.box(-.256, -.233, .014, -.052, -.184, .032, 'woodN')
            p.nails(m, -.182, -.21, .033)
            return
        survey(m, -.054*e, .18*e, .551 if n == 2 else .755)
        # Chalk offsets and footprints lead to the spoil, not through the stone.
        for i in range(8):
            x = -.73*e+i*.207*e
            m.box(x, .263*e, .017, x+.021, .263*e+(.065 if i%3 else .135), .022, 'lime2')
        p.prints(m, (-.77*e, -.349*e), (-.12*e, .077*e), .021, 5, 'dig')
        hod(m, .457*e, .809*e, .016, 'soil')
        if n == 3:
            canopy(m, .671, -.642, .352, .651, .395, 'cinnabar')
            shutter(m, -.97, -.887, .014, 6)
            bench(m, .603, -.15)
            p.coil(m, .88, .75, .016, .097)
            p.pail(m, -.223, .784, .018)
        return
    if stage == 2:
        if n == 1:
            flag(m, -.263, .277, .108)
            p.pail(m, -.155, -.117, .024, 'lime2')
            return
        shutter(m, -e+.112, -e+.011, .022, 4 if n == 2 else 6)
        bench(m, -.5*e, .779*e, .021)
        canopy(m, -.5*e, .779*e, .618, .514, .232)
        flag(m, e-.033, e-.041, .139, -1, 'dyedWool')
        p.prints(m, (.35*e, -.93*e), (.21*e, -.17*e), .023, 5, 'lime2')
        if n == 3:
            ramp(m, -.685, .025, .03, .55, .221)
            m.box(-.817, .51, .025, -.557, .632, .257, 'rubble')
            hod(m, .662, -.708, .022)
            p.pail(m, -.447, .492, .021, 'lime2')
        return
    height = (.42, .5, .62)[n-1]
    flag(m, -e-(.12, .15, .16)[n-1], -e-(.12, .15, .16)[n-1], height-.019)
    if n == 1:
        p.coil(m, -.366, -.047, .251, .044)
        return
    # Plaster is put on in small lifts. The fine coat follows the scratch coat.
    for side in 'bl':
        for j in range(5):
            u = .081+j*.217*e
            top = height*(.49,.62,.56,.47,.38)[j]
            m.on((-e, -e, e, e), side, u, u+.221*e, .155, top, .001, .009, 'cream')
            if j < 3:
                m.on((-e, -e, e, e), side, u, u+.217*e, .153, .207, .009, .014, 'cinnabar')
    m.box(-e+.112, -e-.012, .151, -e+.186, -e, height*.74, 'lime2')
    m.box(-e+.119, -e-.017, height*.55, -e+.175, -e, height*.609, 'cinnabar')
    # A roll of dyed felt over the forward rail keeps new lime off the ladder.
    a = -.664*e
    y = -e-(.15 if n == 2 else .16)
    z = (.275 if n == 2 else .3)+.15
    for i in range(7):
        x = a+i*.059
        mat = 'linen' if i in (1, 5) else 'dyedWool'
        m.box(x, y-.046, z-.247+.012*cos(i), x+.059, y-.025, z+.017, mat)
        m.box(x, y-.028, z, x+.059, y+.044, z+.017, mat)
    if n == 3:
        # Two roof trusses are being pegged together over the finished bay.
        for x in (-.936, -.543):
            for y in (.321, 1.091):
                m.rod((x, y, .593), (x, .71, .863), .028, None, 'woodN', 5)
            m.rod((x, .29, .585), (x, 1.124, .585), .026, None, 'woodL', 5)
            p.lash(m, x, .71, .858, .038)
        m.rod((-.993, .71, .865), (-.404, .71, .865), .024, None, 'wood', 6)
        bench(m, -.682, -.863, painted=True)
        p.pail(m, -.157, -.105, .021)
    else:
        p.pail(m, -.363, .427, .127, 'lime2')


def family(m, stage):
    if stage == 1:
        canopy(m, .02, -.748, .481, .654, .379)
        survey(m, .032, .073, .796)
        for d in (-1, 1):
            flag(m, 1.8*d, 1.94, .15, -d)
            shutter(m, -.968 if d < 0 else .44, -1.231, .014, 5)
        hod(m, 1.386, .023, .013, 'soil')
        p.prints(m, (.31, -1.559), (.91, -.59), .018, 9, 'dig')
    elif stage == 2:
        canopy(m, 1.497, .727, .614, .554, .377, 'cinnabar')
        ramp(m, -.331, -.632, .023, .512, .194)
        m.box(-.474, -.19, .02, -.187, -.039, .213, 'rubble')
        for d in (-1, 1):
            bench(m, 1.513*d, d*.723, .021)
            flag(m, d*1.748, -.886*d, .149, -d, 'dyedWool')
            shutter(m, d*1.009-.267, 1.241, .019)
            hod(m, .956*d, -1.433, .019)
        p.line(m, [(-.385, .289, .026), (-.385, -.226, .026), (.389, -.226, .026),
                   (.389, .289, .026), (-.385, .289, .026)], .012, 'lime2')
    else:
        for d in (-1, 1):
            a = 1.8*d
            flag(m, 1.93*d, -.348*d, .565, -d)
            m.rod((a, -.574, .281), (a, .531, .281), .018, None, 'wood')
            for j in range(8):
                y = -.532+.123*j
                m.box(a, y, .295, a+d*.109, y+.112, .331, loose(m) if j%3 else m.hip_cap)
        bench(m, .914, -.232, .021, True)
        canopy(m, .914, -.232, .608, .567, .375)
        life.broom(m, 1.115, .142, .021)
        p.coil(m, -.6, .076, .023, .086)
        for i in range(4):
            m.box(-.32+.14*i, -.166, .054, -.195+.14*i, .134, .066, 'lagoon' if i%2 else 'travL')


def canopy(m, x, y, z, width, depth, colour='dyedWool'):
    # Patchwork sunshade over the bench, sloped away from the mason.
    for d in (-1, 1):
        a = x+d*(width/2-.022)
        for k in (-1, 1):
            b, h = y+k*depth/2, z+k*.049
            m.cyl(a, b, .015, h+.036, .015, .012, 'pole', 6)
            p.lash(m, a, b, h, .021)
        m.rod((a, y-depth/2, z-.048), (a, y+depth/2, z+.049), .012, None, 'pole', 5)
    for i, mat in enumerate((colour, 'linen', colour, 'canvas', 'linen', colour, 'linen', colour)):
        def vertex(j, k):
            return x+width*(j/8-.5), y+k*depth/2, z+.049*k-.066*sin(j*tau/16)
        m.add([vertex(i, -1), vertex(i+1, -1), vertex(i+1, 1), vertex(i, 1)], [(0, 1, 2, 3)], mat)
        a, b = vertex(i, -1), vertex(i+1, -1)
        m.add([a, b, (*b[:2], b[2]-.067), (*a[:2], a[2]-.067)], [(0, 1, 2, 3)], mat)

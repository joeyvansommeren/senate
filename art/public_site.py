"""Tools and traces of each trade, from the setting-out line to the painted eaves."""
from math import sin, cos, pi
import detail_fittings as p
import yard_tools as tools


def rule(m, x, y, z, length, brass=False):
    m.box(x, y, z, x+length, y+.034, z+.018, 'bronzeL' if brass else 'woodN')
    m.box(x, y, z, x+.046, y+length*.54, z+.022, 'oiled' if brass else 'woodL')
    for j in range(1, round(length/.049)):
        u = x+j*.049
        m.box(u, y, z+.018, u+.009, y+(.031 if j%3 == 0 else .015), z+.021, 'oiled')
    p.nails(m, x+.024, y+.017, z+.022, .009)


def plumb(m, x, y, z, drop):
    m.rod((x, y, z), (x, y, z-drop+.05), .006, None, 'rope', 5)
    m.turn(x, y, z-drop, [(.003, 0), (.027, .048), (.01, .066)], 'bronze', 8)


def rig(m, at, side, posts, z, gap, k):
    tools.screens(m, at, side, posts, gap, z, k)
    if getattr(m, 'civic_depth', False):
        # A ledger under the working boards, ending inside the corner poles.
        a = at(side, posts[0]+.026, .089)
        b = at(side, posts[-1]-.026, .124)
        m.box(*a, z-.036, *b, z, 'woodD')
        for u in posts[1:-1]:
            m.rod((*at(side, u, gap), z-.154), (*at(side, u, .016), z-.021),
                  .014, None, 'woodL', 5)
    for i, u in enumerate(posts[:-1]):
        p.lash(m, *at(side, u, gap), z-.018)
        if i%2 == k%2:
            p.lash(m, *at(side, u, gap), z+.15, .02)
        if i == 0:
            continue
        x, y = at(side, u, .04)
        p.nails(m, x, y, z+.014, .01)
        if i%3 == 1:
            a = at(side, u+.02, .012)
            b = at(side, u+.03, .065)
            m.box(*a, z+.012, *b, z+.016, 'oiled')
        if i%3 == 2:
            p.prints(m, at(side, posts[i-1]+.015, .068), at(side, u, .068), z+.015, 3, 'lime2')
    if side in 'fr' and len(posts) >= 4 and k == 0:
        u = posts[-2]
        p.line(m, [(*at(side, u, gap), z+.15), (*at(side, u, gap+.082), z+.151)], .013, 'wood')
        plumb(m, *at(side, u, gap+.075), z+.154, min(z+.08, .38))
    if side == 'b' and k > 0 and len(posts) >= 4:
        p.pail(m, *at(side, posts[1]+.095, .07), z+.014, 'lime2')


def hem(m, points, z0, z1):
    tools.shade(m, points, z0, z1)
    for i in (0, len(points)-1):
        a, b = points[i]
        m.rod((*b, z0), (*a, z1+.014), .008, None, 'canvasD', 5)
        m.rod((*a, z1+.013), (a[0], a[1], z1-.03), .014, None, 'rope', 6)
    p.line(m, [(*b, z0+.028-.015*sin(pi*i/(len(points)-1)))
               for i, (_, b) in enumerate(points)], .007, 'canvasD')


def brick_stack(m, x, y, top, size, mat, i, j):
    dx, dy, dz = size
    for z in range(top):
        slip = ((13*i+7*j+5*z)%7-3)*.0016
        colour = 'oldClay' if mat == 'rawbrick' and (i+3*j+2*z)%11 == 0 else mat
        m.box(x+slip, y, z*dz, x+dx*.92+slip, y+.9*dy, (z+.94)*dz, colour)
    if top and (i+j)%3 == 1:
        p.chip(m, x+.06, y, (top-.06)*dz, .022, 'scuff')


def grade(m, n, stage, e):
    tools.groundworks(m, n, stage, e)
    if stage == 1:
        o = e+(.1 if n == 1 else .16)
        for s in (-1, 1):
            for d in (-1, 1):
                p.lash(m, s*o, d*e, .13)
                p.lash(m, s*e, d*o, .13)
        rule(m, -.68*e, .38*e, .017, .54*e)
        p.coil(m, .55*e, -.56*e, .016, .058 if n == 1 else .09)
        if n > 1:
            p.pail(m, -.72*e, -.74*e, .017, 'lime2')
            p.prints(m, (.37*e, -.89*e), (.2*e, .06*e), .017, n+2)
            for x in (-e+.09, -.12, e-.16):
                m.box(x, -e-.057, .016, x+.023, -e+.048, .02, 'lime2')
    elif stage == 2:
        # A board crosses the freshly dug trench. Chips lie where the mason sat.
        # Keep the narrow doorway clear on a one-tile site. The reused
        # planks are oiled against the mud, the spade handle is untreated.
        left = e-(.18 if n == 1 else .24)
        for i in range(2):
            x = left+i*.088
            m.box(x, -e-.117, .201, x+.081, -e+.224, .226, 'oiled' if n == 1 else ('woodN', 'woodL')[i])
            m.box(x, -e-.012, .151, x+.081, -e+.061, .201, 'oiled' if n == 1 else 'wood')
        centre = e-(.093 if n == 1 else .153)
        p.prints(m, (centre, -e-.114), (centre, -e+.212), .226, 3, 'lime2')
        p.coil(m, -.56*e, -.49*e, .021, .051)
        if n > 1:
            rule(m, .16*e, .42*e, .021, .36*e)
            p.pail(m, .81*e, -.32*e, .022, 'water')
            for i in range(12):
                m.ball(.73*e+.057*cos(i*4), -.52*e+.08*sin(i*3), .022, .012+i*.0012, 'travB', .53, 5)
    else:
        z = (.42, .5, .62)[n-1]*.62
        for s in (-1, 1):
            p.nails(m, s*(.127, .181, .33)[n-1], -e-.003, z+.035)
        if n > 1:
            # A shear leg lifts a mortar pail above the unfinished cross wall.
            u, v = e*.523, e*.636
            h = .883 if n == 2 else 1.127
            for d in (-1, 1):
                m.rod((u+d*.17, v-.133, .018), (u, v+.026, h), .025, .017, 'pole', 6)
                m.rod((u+d*.17, v-.133, .053), (u+d*.17, v-.133, .166), .03, None, 'wood', 6)
            m.rod((u, v+.21, .018), (u, v+.026, h), .021, None, 'pole', 6)
            m.rod((u, v-.164, h-.051), (u, v+.096, h-.051), .022, None, 'woodD', 6)
            p.lash(m, u, v+.026, h-.047, .04)
            m.rod((u-.031, v-.132, h-.083), (u+.031, v-.132, h-.083), .045, None, 'wood', 9)
            p.pail(m, u, v-.168, h-.426, 'lime2')
            p.line(m, [(u, v-.168, h-.251), (u, v-.168, h-.059), (u, v-.103, h-.037),
                       (u+.134, v-.125, .129)], .009, 'rope')
            p.coil(m, u+.142, v-.106, .021, .055)
            # A cloth shades curing plaster. Its lower edge picks up lime.
            x = e+(.152 if n == 2 else .163)
            a, b = -.63*e, .134*e
            height = .514 if n == 2 else .638
            for i in range(10):
                def cloth(t, z):
                    return (x+.026+.013*cos(t*2.7), a+(b-a)*t/10, z-.04*sin(pi*t/10))
                m.add([cloth(i, .163), cloth(i+1, .163), cloth(i+1, height), cloth(i, height)],
                      [(0, 1, 2, 3)], 'canvas' if i%4 != 1 else 'canvasD')
                m.rod(cloth(i, .191), cloth(i+1, .191), .009, None, 'scaleLime', 5)
            m.rod((x, a-.102, height), (x, b+.112, height), .013, None, 'pole', 5)
            for y in (a, b): m.rod((x-.015, y, height), (x+.049, y, height), .009, None, 'rope', 5)
        if n == 1:
            p.coil(m, -.129, .146, .023, .054)
        else:
            p.prints(m, (.1, -e+.08), (.165, .047), .021, n+2, 'scaleLime')
            p.pail(m, -.38*e, .64*e, .02, 'water')
            rule(m, -.79*e, .02, .024, .317)
            # A plasterer's hawk, with a triangular trowel on it.
            m.box(-e-.116, -.147, .296 if n == 3 else .274,
                  -e-.014, .065, .322 if n == 3 else .297, 'woodL')
            h = .322 if n == 3 else .297
            m.prism([(-e-.111, -.103), (-e-.02, -.103), (-e-.058, .026)], h, h+.009, 'iron')
            m.rod((-e-.062, -.072, h+.01), (-e-.063, -.156, h+.059), .014, None, 'woodD', 6)


def crane(m, x, y, z, low, hub, px, py, back):
    # Both slings pass below the stone. The pins project through the cheeks of the block.
    for u in (-.056, .056):
        p.line(m, [(x, y, low+.144), (x+u, y-.074, low+.057), (x+u, y-.074, low-.064),
                   (x+u, y+.074, low-.064), (x+u, y+.074, low+.057), (x, y, low+.144)], .009, 'rope')
    m.rod((x-.049, y, z-.059), (x+.049, y, z-.059), .024, None, 'verdigris', 8)
    a, b, h = hub
    for sign in (-1, 1):
        # The pulley turns between two wooden cheeks. Iron pins hold
        # the wheel to its axle, beyond the reach of the winding rope.
        m.rod((x+sign*.029, y, z-.059), (x+sign*.044, y, z-.059),
              .052, None, 'woodL', 9)
        m.rod((x+sign*.044, y, z-.059), (x+sign*.056, y, z-.059),
              .021, None, 'iron', 8)
        def axle(t):
            return a+sign*t*px, b+sign*t*py, h
        m.rod(axle(.064), axle(.104), .069, .058, 'woodD', 10)
        m.rod(axle(.104), axle(.126), .049, .041, 'bronzeL', 9)
    for i in range(-2, 3):
        m.rod((a+i*px*.021, b+i*py*.021, h), (a+(i+.88)*px*.021, b+(i+.88)*py*.021, h),
              .042, None, 'rope' if i%2 else 'ropeD', 8)
    for bx, by in back:
        p.lash(m, bx, by, .046)
    if back: p.coil(m, back[0][0]+.062, back[0][1]-.06, .02)


def precinct(m, stage, work, posts):
    for x, y in posts:
        m.box(x-.043, y-.043, .145, x+.043, y+.043, .169, 'verdigris' if stage == 5 else 'tufaD')
    if stage == 1:
        for x in (-1.32, 1.32):
            for y in (-.92, 1.7):
                p.lash(m, x, y, .22 if work else .18, .029)
        rule(m, -.67, -.52, .023, .64, brass=not work)
        p.coil(m, -.81, -.438, .019, .102)
        if work:
            p.pail(m, .413, -.58, .022, 'lime2')
            p.prints(m, (.21, -.82), (.449, .442), .023, 8)
            for i in range(5):
                m.box(-1.3, -.83+i*.52, .017, 1.26, -.817+i*.52, .02, 'scaleLime')
        else:
            p.dish(m, -.29, -1.7, .023)
    elif work and stage == 2:
        for x in (-.255, .255):
            for j in range(5):
                p.nails(m, x, -1.331+j*.16, .035+j*.036)
        for y in (-.922, -.774):
            p.line(m, [(-.185, y, .198), (-.185, y, .345), (.205, y, .345), (.205, y, .198)], .009, 'rope')
        p.coil(m, .658, -1.237, .024, .107)
        p.pail(m, .962, -1.226, .022, 'water')
    elif work and stage == 3:
        for y in (-.76, -.24):
            for x in (.23, .57):
                for h in (.95, 1.3):
                    p.lash(m, x, y-.17, h)
        p.pail(m, .476, -.119, .451, 'lime2')
        p.prints(m, (-.269, -.823), (-.43, .14), .452, 6, 'scaleLime')
    elif work and stage == 4:
        for y in (-.92, .3, 1.64):
            p.lash(m, 0, y, 2.084, .046)
            for s in (-1, 1):
                p.line(m, [(s*.018, y, 1.955), (s*.748, y, 1.56)], .026, 'woodL')
                m.rod((s*.72, y-.043, 1.56), (s*.72, y+.04, 1.56), .016, None, 'iron', 6)
        p.coil(m, .148, -.489, .453)
    elif work:
        for i in range(4):
            x, y = .62+i*.12, -1.72+(i%2)*.08
            m.rod((x, y, .086), (x-.028, y+.028, .23), .008, None, 'woodL', 5)
            m.ball(x+.06, y-.074, .019, .026, ('paintRed','teal','gold','stucco')[i], .19, 6)
        p.pail(m, 1.218, -1.456, .021, 'water')
    elif stage == 2:
        rule(m, -.515, .899, .456, .724)
        p.coil(m, .471, .658, .456, .111)
    elif stage == 5:
        for s in (-1, 1):
            p.dish(m, s*.417, -1.746, .022, 'bread')
            m.cyl(s*.92, -1.36, .51, .542, .036, None, 'verdigris', 9)

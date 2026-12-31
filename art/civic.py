"""Visible signs of care at the smaller public buildings. No random draws."""
from math import cos, pi, sin, tau

import detail_fittings as p
import public_life as life


def well(m, fine):
    # The edge tiles divert rain clear of the winding rope. Bronze on the
    # stone kiosk, fired clay and a lashed replacement post on the old one.
    w, y, z, post = (.42, .21, .77, .3) if fine else (.36, .2, .52, .24)
    for d in (-1, 1):
        m.box(-w, d*y, z-.036, w, d*(y-.025), z, 'lagoon' if fine else 'woodL')
        for i in range(-3, 4):
            x = i*(w-.036)/3
            m.rod((x, d*y, z+.004), (x, d*(y+.017), z+.004),
                  .029, .023, 'gold' if fine else 'stampClay', 7)
        m.rod((d*post, 0, z-.115), (d*post, d*.155, z-.012),
              .019, None, 'travL' if fine else 'woodOiled', 5)
        if fine:
            m.cyl(d*post, 0, .159, .242, .041, None, 'lagoon', 10)
            m.cyl(d*post, 0, .24, .26, .044, None, 'gold', 10)
            m.rod((d*.4, 0, .818), (d*.42, 0, .818), .044, None, 'gold', 9)
        else:
            p.lash(m, d*post, 0, .344, .036)
    if fine:
        # A painted ring just below the carved lip. The cup is chained to it.
        m.cyl(0, 0, .227, .248, .201, None, 'lagoon', 22)
        p.line(m, [(-.2, -.064, .278), (-.249, -.118, .097), (-.245, -.167, .105)], .008, 'bronze')
        m.turn(-.245, -.17, .055, [(.038, 0), (.05, .06), (.04, .06), (.028, .02)], 'bronzeL', 9)
    else:
        # A damp stave replaced in pale wood and a leather carrying yoke.
        m.box(-.03, -.193, .055, .025, -.186, .214, 'wetLime')
        p.line(m, [(-.27, .322, .024), (-.092, .343, .068), (.138, .36, .026)], .016, 'woodL')


def fountain(m, fine):
    rim = (-.38, -.36, .38, .2) if fine else (-.32, -.3, .32, .42)
    z = .127 if fine else .084
    for side in 'flr' if fine else 'flrb':
        span = rim[2]-rim[0] if side in 'fb' else rim[3]-rim[1]
        lip = .25 if fine else .196
        m.on(rim, side, 0, span, lip-.026, lip, 0, .018, 'travB')
        m.on(rim, side, -.024, span+.024, lip, lip+.03, 0, .03, 'travL')
        m.on(rim, side, .013, span-.013, z, z+.082, .001, .009, 'lagoon' if fine else 'verdigris')
        # A row of paired white tesserae breaks over blue water.
        count = round(span/.136)
        for i in range(count):
            u = (i+.5)*span/count
            for j in (-1, 0, 1):
                h = z+.018+.023*(j == 0)
                m.on(rim, side, u+j*.032-.015, u+j*.032+.015, h, h+.026,
                     .008, .016, 'gold' if fine and j == 0 else 'travL')
    if fine:
        life.sunburst(m, .055, .787, .307, .13, 'lagoon')
        for d in (-1, 1):
            m.cyl(.255*d, .1, .325, .382, .037, None, 'gold', 10)
            m.box(.301*d, .22, .335, .312*d, .347, .53, 'stuccoR')
        life.figure(m, 0, .405, .194, 1)
    else:
        for d in (-1, 1):
            m.rod((d*.15, .12, .599), (0, .12, .693), .019, None, 'stampClay', 6)
        m.rod((0, .13, .614), (0, .108, .614), .032, None, 'bronzeL', 8)
        m.box(-.092, .374, .304, .092, .38, .35, 'lagoon')
        p.chip(m, .032, -.295, .221, .078, 'travB')


def shrine(m, fine=False, crossroads=False, kept=True):
    w, y, z, rise = (.37, -.135, .755, .175) if fine else (.33, -.135, .65, .17)
    if crossroads:
        w, y, z, rise = .34, -.055, .725, .145
    life.sunburst(m, y, z+.002, w-.021, rise-.012, 'lagoon' if fine else 'cinnabar')
    m.rod((0, y, z+.03), (0, y-.024, z+.03), .044, None, 'gold', 12)
    for d in (-1, 1):
        m.rod((d*w, y-.018, z), (0, y-.018, z+rise), .014, None, 'travL', 5)
        x, cy = (.29*d, -.08) if fine else (.25*d, -.06)
        if crossroads:
            x, cy = .27*d, 0
        m.cyl(x, cy, z-.155, z-.105, .035, None, 'gold', 10)
        m.cyl(x, cy, z-.204, z-.155, .033, None, 'lagoon', 10)
        if kept:
            # A round brooch pins the laurel to each column.
            m.rod((x, cy-.029, z-.085), (x, cy-.065, z-.085), .042, m='festivalRed', n=9)
            m.ball(x, cy-.064, z-.085, .023, 'gold', 1, 7)
    if crossroads:
        if kept:
            m.turn(.13, -.15, .035, [(.035, 0), (.047, .052), (.015, .068)], 'bronzeL', 8)
        else:
            p.line(m, [(-.26, -.154, .038), (-.124, -.131, .038), (-.061, -.209, .038)], .009, 'flint')
            p.moss(m, .172, -.043, .039)
    else:
        life.figure(m, 0, .38 if fine else .36, .183, 1)
        if fine:
            m.cyl(0, -.36, .121, .166, .076, None, 'lagoon', 14)
        else:
            m.box(-.07, -.406, .08, .07, -.399, .133, 'cinnabar')


def gate(m, s):
    # Half of each moulding ends at the joint. The opening stays clear.
    m.box(-.195, 0, 1.558, .195, .612*s, 1.601, 'travB')
    m.box(-.196, .36*s, .651, .196, .601*s, .688, 'travB')
    m.box(-.222, .36*s, .688, .222, .618*s, .726, 'travL')
    m.box(-.202, 0, 1.256, .202, .614*s, 1.301, 'travB')
    # An enamelled standard on each outside wall, clear of the arch.
    for d in (-1, 1):
        m.box(.176*d, .365*s, .765, .19*d, .592*s, 1.16, 'festivalRed')
        for u in (.38, .548):
            m.box(.189*d, u*s, .78, .198*d, (u+.025)*s, 1.161, 'gold')
        m.rod((.19*d, .476*s, .99), (.209*d, .476*s, .99), .082, None, 'lagoon', 10)
        m.rod((.21*d, .476*s, .99), (.222*d, .476*s, .99), .043, None, 'gold', 8)
        m.box(.175*d, 0, 1.31, .19*d, .6*s, 1.346, 'gold')
        m.box(.175*d, .377*s, .157, .182*d, .579*s, .183, 'travL')
        m.box(.179*d, .411*s, .23, .185*d, .442*s, .324, 'wetLime')
        m.rod((.17*d, .038*s, 1.077), (.176*d, .05*s, 1.193), .034, .05, 'travL', 6)
    life.figure(m, 0, s*.606, .754, s)
    m.box(-.146, .607*s, .691, .146, .622*s, .725, 'cinnabar')


def garden_gate(m, arch, painted):
    if arch:
        for d in (-1, 1):
            m.box(-.5, d*.086, 1.127, .5, d*.095, 1.158, 'lagoon' if painted else 'cinnabar')
            m.box(-.045, d*.093, 1.079, .045, d*.112, 1.164, 'travL')
            m.rod((0, .112*d, 1.128), (0, .127*d, 1.128), .032, None, 'gold', 9)
            for x in (-.287, -.17, .17, .287):
                m.ball(x, d*.096, 1.142, .018, 'gold', 1, 6)
    else:
        for side in 'flrb':
            rect = (-.085, -.085, .085, .085)
            m.on(rect, side, .06, .128, .401, .712, 0, .009, 'lagoon' if painted else 'stuccoR')
            for z in (.439, .634):
                m.on(rect, side, .063, .125, z, z+.032, .009, .014, 'yellowP')


def votives(m, f, v):
    # Keep the dedication and garland clear of the shadow under the slab.
    m.box(-.176, -.176, .473, .176, .176, .512, 'travB')
    m.box(-.191, -.191, .512, .191, .191, .529, 'travA')
    # Gifts correspond to the dedication. Leave the sculpted figures alone.
    paint = ('lagoon', 'yellowP', 'stuccoR', 'verdigris')[v]
    # A pale marble fillet frames the red panel without reaching the figure.
    for d in (-1, 1):
        m.box(.102*d, -.172, .2, .119*d, -.166, .42, 'salt')
    for z in (.196, .408):
        m.box(-.119, -.172, z, .119, -.166, z+.015, 'salt')
    for side in 'lrb':
        rect = (-.165, -.165, .165, .165)
        m.on(rect, side, .074, .256, .157, .449, 0, .01, paint)
        m.on(rect, side, .085, .245, .175, .433, .01, .014, 'salt')
        m.on(rect, side, .143, .187, .247, .361, .014, .019, 'gold')
    if f == 2:
        p.chip(m, .116, -.225, .1, .072)
        p.moss(m, .209, -.181, .055, .83)
    elif v == 0:
        m.turn(.2, -.199, .05, [(.062, 0), (.042, .07), (.048, .11)], 'salt', 10)
        for dx in (-.055, 0, .051):
            m.rod((.2, -.2, .156), (.2+dx, -.2, .28), .017, .011, 'leafC', 6)
    elif v == 1:
        m.basket(.195, -.173, .05, .77, 'bread')
    elif v == 2:
        for i in range(7):
            a = tau*i/7
            m.ball(.204+.043*cos(a), -.209+.043*sin(a), .066, .027, 'roseA' if i%2 else 'leafC', 1, 6)
    else:
        m.turn(.21, -.21, .05, [(.03, 0), (.04, .026), (.023, .074), (.066, .121)], 'bronzeL', 9)


def gifts(m, kept):
    m.box(-.251, .065, .092, .251, .102, .139, 'woodL')
    if kept:
        m.basket(.014, .008, .031, 1, 'fruitR')
        for d in (-1, 1):
            m.box(.065*d, -.184, .207, .083*d, -.178, .337, 'lagoon')
            m.ball(d*.252, -.183, .309, .025, 'gold', 1, 7)
        p.dish(m, -.14, -.188, .031, 'whiteF')
    else:
        for i in range(3):
            m.box(-.184+i*.11, -.035, .34, -.177+i*.11, .143, .344, 'oiled')
        p.chip(m, .17, -.258, .031, .067)
        m.ball(.158, -.149, .048, .024, 'autB', .7, 7)


def trophy(m, v):
    if v == 0:
        m.basket(-.183, -.196, .05, .92, 'fruitR')
        for x in (-.14, .14):
            m.rod((x, -.077, .596), (x*.76, -.119, .386), .024, .012, 'festivalRed', 5)
    elif v == 1:
        p.coil(m, -.176, -.205, .056, .064)
        life.wreath(m, (-.138, -.029, .824), (.138, -.029, .824), .111, 'whiteF')
        m.cyl(0, 0, .54, .69, .034, None, 'lagoon', 9)
    else:
        for z in (.417, .673, .924):
            m.cyl(0, 0, z, z+.029, .078, None, 'gold', 12)
        m.jar(-.206, -.206, .05, .84, 'samian')
    for side in 'lrb':
        m.on((-.19, -.19, .19, .19), side, .078, .302, .12, .195, 0, .009, ('yellowP', 'lagoon', 'stuccoR')[v])


def coping(m, corner):
    # A two-colour water line continues round the corner stone.
    a = .382 if corner else -.5
    m.box(a, -.418, .062, .5, -.399, .066, 'glass')
    if corner:
        m.box(.401, -.492, .062, .42, -.382, .066, 'glass')
    for i in range(1 if corner else 8):
        x = .393 if corner else -.464+.125*i
        m.box(x, -.423, .066, x+.023, -.394, .069, 'salt')


def walk(m, marked):
    for x in (-.41, -.15, .15, .41):
        m.cyl(x, -.13, .539, .591, .031, None, 'lagoon', 9)
        m.cyl(x, -.13, .591, .614, .035, None, 'gold', 9)
    m.box(-.486, -.176, .637, .486, -.164, .679, 'stuccoR')
    for i in range(13):
        x = -.45+i*.075
        m.box(x-.015, -.181, .651, x+.015, -.176, .67, 'travL')
    if marked:
        for d in (-1, 1):
            life.wreath(m, (d*.414, -.189, .646), (d*.152, -.189, .646), .073, 'whiteF')
    else:
        p.chip(m, -.051, -.185, .025, .066)


TOWER = (-.8, -.76, -.14, -.1)


def signal_roof(m, x, y, eave, floor):
    """Open gables above the bells. A square standard marks the watch from afar."""
    for d in (-1, 1):
        m.slope((x-.48, y+d*.48, eave+.045), (x+.48, y+d*.48, eave+.045),
                (x+.48, y, eave+.3), (x-.48, y, eave+.3))
        end = x+d*.411
        m.rod((end, y, eave+.012), (end, y, eave+.287), .03, m='woodD', n=6)
        for s in (-1, 1):
            m.rod((end, y+s*.406, eave+.039), (end, y, eave+.268), .025, m='wood', n=6)
            m.rod((x+d*.322, y+s*.322, floor-.273), (end, y+s*.411, floor),
                  .033, m='woodD', n=6)
    m.ridge((x-.48, y, eave+.313), (x+.48, y, eave+.313))
    pole = x-.18
    m.cyl(pole, y, eave+.242, eave+.889, .018, m='woodD', n=8)
    m.ball(pole, y, eave+.897, .033, 'bronzeL', 1.25, 8)
    m.rod((pole-.074, y, eave+.818), (pole+.356, y, eave+.818), .018, m='bronzeL')
    m.box(pole+.019, y-.014, eave+.51, pole+.316, y+.014, eave+.814, 'festivalRed')
    m.box(pole+.019, y-.016, eave+.51, pole+.316, y+.016, eave+.543, 'gold')
    m.rod((pole+.165, y-.019, eave+.673), (pole+.165, y+.019, eave+.673),
          .057, m='gold', n=9)


def lookout(m, z, fine):
    # The rail, standards and their two ties belong to the separate top.
    rail = (-.9, -.86, -.04, 0)
    for side in 'flrb':
        m.on(rail, side, -.016, .876, z-.047, z+.012, -.028, .034, 'woodD')
        m.on(rail, side, -.016, .876, z+.15, z+.184, -.026, .035, 'woodL')
        for u in (.062, .223, .638, .798):
            m.on(rail, side, u-.016, u+.016, z+.031, z+.15, -.034, 0, 'wood')
        # Hang the shield on the outside of both rails, clear of the beam.
        m.on(rail, side, .306, .554, z-.117, z+.151, .029, .044, 'dyedWool' if fine else 'festivalRed')
        for u in (.322, .513):
            m.on(rail, side, u, u+.024, z-.101, z+.161, .043, .052, 'gold')
        m.on(rail, side, .328, .53, z-.105, z-.076, .044, .054, 'gold')
        m.on(rail, side, .405, .455, z-.021, z+.088, .044, .052, 'travL')
        m.on(rail, side, .38, .48, z+.009, z+.053, .051, .059, 'travL')
        p.frieze(m, TOWER, side, .006, .654, 1.275, .014, 'lagoon' if fine else 'cream', 'gold' if fine else 'brickD')
        for u in (.033, .544):
            m.on(TOWER, side, u, u+.083, 1.117, 1.26, 0, .009, 'travA')
        m.on(TOWER, side, .22, .44, 1.419, 1.45, 0, .046, 'travL')
        m.on(TOWER, side, .221, .253, 1.355, 1.44, 0, .011, 'wetLime')


def watch(m, fine):
    for side in 'frbl':
        for u in (.035, .56):
            m.on(TOWER, side, u, u+.064, .529, .852, 0, .015, 'travB' if fine else 'trim')
            m.on(TOWER, side, u-.016, u+.08, .794, .845, .014, .022, 'gold' if fine else 'travL')
        m.on(TOWER, side, 0, .66, 1.003, 1.064, 0, .012, 'stuccoR' if fine else 'travB')
    # A shield and crossed fire hooks identify the watch from street height.
    if fine:
        life.dial(m, -.47, -.772, .335)
        life.notice(m, -.677, -.778, .213, 'festivalRed')
        p.dish(m, -.034, -.761, .13, 'fruitR')
        m.jar(.11, -.763, .13, .78, 'samian')
        m.box(.381, -.833, .13, .56, -.714, .157, 'dyedWool')
        m.box(.468, -.833, .157, .501, -.714, .163, 'salt')
    else:
        for d in (-1, 1):
            m.rod((-.47-d*.168, -.779, .129), (-.47+d*.176, -.779, .458), .019, None, 'woodL', 6)
            m.rod((-.47+d*.153, -.779, .421), (-.47+d*.215, -.779, .447), .029, .012, 'iron', 6)
        for y, r, mat in ((-.792, .149, 'bronzeL'), (-.811, .121, 'lagoon'), (-.829, .056, 'gold')):
            m.rod((-.47, y+.026, .315), (-.47, y, .315), r, None, mat, 12)
        p.coil(m, -.042, -.483, .018)
        m.box(.449, -.576, .504, .467, -.449, .535, 'yellowP')
    life.nailheads(m, .38, -.336, .033, .134, .38)
    p.frieze(m, (-.82, -.3, .82, .8), 'b', .03, 1.61, .413, .012, 'lagoon' if fine else 'hallR')
    for d in (-1, 1):
        m.rod((d*.816, .25, .623), (d*.844, .25, .623), .075, None, 'travL', 10)
        m.rod((d*.843, .25, .623), (d*.852, .25, .623), .047, None, 'verdigris', 8)


def baths(m):
    # Raised seams over the drum and the long vault drain to open spouts.
    for i in range(8):
        a = i*tau/8
        path = [(-.78+.553*cos(t)*cos(a), .5+.553*cos(t)*sin(a), 1+.404*sin(t))
                for t in (j*pi/20 for j in range(10))]
        p.line(m, path, .018, 'stampGlaze')
        m.ball(*path[0], .04, 'gold', 1, 8)
    m.cyl(-.78, .5, 1.387, 1.412, .1, None, 'verdigris', 16)
    for x in (-.11, .38, .87, 1.354):
        path = [(x, .78-.571*cos(j*pi/18), .63+.435*sin(j*pi/18)) for j in range(19)]
        p.line(m, path, .023, 'stampGlaze')
        for end in (path[0], path[-1]):
            m.ball(*end, .038, 'bronzeL', 1, 8)
    # Close the west end where it rises above the square room.
    for j in range(14):
        def end(i):
            return -.203, .78-.56*cos(i*pi/14), .63+.42*sin(i*pi/14)
        m.add([end(j+1), end(j), (-.203, .78, .63)], [(0, 1, 2)], 'cream')
    # A glass fan over the tepid room and three replacement panes.
    for j in range(12):
        def point(i, k):
            return 1.385, .78-.524*k*cos(i*pi/12), .632+.396*k*sin(i*pi/12)
        m.add([point(j, 1), point(j, .854), point(j+1, .854), point(j+1, 1)],
              [(0, 1, 2, 3)], ('lagoon', 'travL', 'lagoon', 'gold')[j%4])
    for y in (.607, .796, .874):
        m.box(1.37, y, .695, 1.376, y+.069, .808, 'lagoon')
    m.box(1.37, .582, .805, 1.396, .981, .828, 'bronzeL')
    life.figure(m, .091, .186, .166)
    life.figure(m, 1.022, .186, .166)
    life.wreath(m, (.214, .162, .502), (.899, .162, .502), .146)
    life.dial(m, -.771, -.375, .444)
    life.bench(m, -.754, -1.02, .031)
    m.box(-.922, -1.08, .183, -.745, -.952, .209, 'dyedWool')
    m.box(-.87, -1.08, .21, -.835, -.952, .216, 'towel')
    m.jar(-.622, -1.021, .183, .8, 'samian')
    life.broom(m, -1.265, -.49, .03)
    life.nest(m, -1.215, -.203, .799)
    life.bird(m, -1.011, -.226, .805, -1)
    # The colder steps are picked out in glazed squares. Keep the centre
    # of the pool clear.
    for i in range(14):
        x = .019+.081*i
        m.box(x, -.931, .071, x+.069, -.886, .075, 'lagoon' if i%2 else 'sandB')
    for x in (-1.2, -.7, -.2, .3, .8, 1.3):
        m.cyl(x, -1.27, .322, .408, .038, None, 'cinnabar', 10)
        m.cyl(x, -1.27, .405, .44, .039, None, 'gold', 10)
    p.frieze(m, (-1.28, -1.33, 1.37, .2), 'f', .017, 2.633, .479, .016, 'lagoon', 'gold')
    p.frieze(m, (1.23, -1.33, 1.37, .2), 'r', .018, 1.5, .479, .016, 'lagoon', 'gold')
    for x in (-1.202, .798):
        life.wreath(m, (x, -1.33, .466), (x+.5, -1.33, .466), .117, 'whiteF')
    for x in (-1.074, -.488):
        m.box(x-.129, 1.36, .262, x+.129, 1.391, .288, 'travL')
        m.box(x-.119, 1.361, .141, x-.074, 1.366, .262, 'wetLime')
    p.coil(m, 1.28, 1.436, .015, .048)

"""What the water carrier, keeper and watch leave behind."""
from math import cos, sin, tau

import civic
import detail_fittings as p


def well(m, fine=False):
    civic.well(m, fine)
    h, arm, r = (.6, .3, .225) if fine else (.47, .24, .215)
    z = .31 if fine else .265
    # A recessed throat inside the rim. Keep the centre open to the water.
    m.turn(0, 0, z, [(.144, -.008), (.138, -.02), (.138, -.045)], 'wetLime', 22)
    m.turn(0, 0, z, [(r-.022, -.066), (r+.005, -.046), (r+.005, -.033)], 'travB', 22)
    m.turn(0, 0, z, [(r+.005, -.033), (r+.01, -.009), (r, .002)], 'travL', 22)
    m.cyl(0, 0, z+.061, h, .012, None, 'rope', 7)
    for s in (-1, 1):
        x = s*.073
        m.rod((x, 0, h), (x+s*.018, 0, h), .054, None, 'woodD', 10)
    # The spindle has a crank on one side and a stop on the other.
    for i in range(6):
        x = -.063+i*.022
        m.rod((x, 0, h), (x+.019, 0, h), .043, None, 'rope' if i%2 else 'woodN', 8)
    for x in (-arm, arm):
        m.rod((x-.026, 0, h), (x+.03, 0, h), .037, None, 'verdigris', 8)
    m.rod((arm+.04, 0, h), (arm+.04, -.055, h-.078), .017, None, 'bronze', 6)
    m.rod((arm+.036, -.055, h-.078), (arm+.095, -.055, h-.078), .015, None, 'woodL', 6)
    for i in range(9):
        a = i*tau/9+.15
        m.rod((r*cos(a), r*sin(a), z), (.15*cos(a), .15*sin(a), z), .006, None, 'flint', 4)
    # Thin hoops leave the staves visible below the spindle.
    for dz in (.006, .061):
        m.cyl(0, 0, z+dz, z+dz+.005, .04 if dz < .02 else .05, None, 'iron', 9)
    p.coil(m, -.16, .276, .055 if fine else .016)
    p.moss(m, .22, .095, .061 if fine else .023)
    if fine:
        p.sill(m, 0, -.37, .055, .27)
        p.pail(m, .156, -.281, .055)
    else:
        p.basin(m, -.08, -.4, .34, .1, .025, .014)
        p.pail(m, .209, .263, .015)


def fountain(m, fine=False):
    civic.fountain(m, fine)
    y, h = (.107, .42) if fine else (.15, .43)
    p.basin(m, -.4 if fine else -.32, -.38 if fine else -.3,
            .4 if fine else .32, .28 if fine else .22, .056, .031 if fine else .02)
    # Patina gathers at the back of the spout and below the cheeks.
    for x in (-.046, .046):
        m.ball(x, y-.014, h, .023, 'verdigris', 1.35, 7)
        m.rod((x, y+.004, h-.01), (x*.8, y+.003, h-.082), .012, .003, 'wetLime', 5)
    m.rod((0, y-.036, h-.006), (0, y-.058, h-.01), .032, .027, 'bronzeL', 9)
    p.ripple(m, 0, -.1 if fine else -.073, .201 if fine else .166, .076)
    if fine:
        p.frieze(m, (-.3, .14, .3, .4), 'b', .02, .58, .565, .008, 'stuccoR')
        for side in 'lr':
            m.on((-.3, .14, .3, .4), side, .04, .072, .29, .73, 0, .008, 'travL')
        p.moss(m, .33, .29, .038)
    else:
        p.frieze(m, (-.13, .16, .13, .36), 'b', -.01, .27, .499, .022, 'red')
        for side in 'lr':
            m.on((-.13, .16, .13, .36), side, 0, .2, .5, .56, 0, .009, 'red')
        m.jar(-.352, -.343, .02, .76, 'samian')
        p.moss(m, -.27, .406, .02)


def shrine(m, fine=False):
    civic.shrine(m, fine)
    y, h, wall = (-.24, .09, (-.3, .1, .3, .38)) if fine else (-.2, .07, (-.28, .06, .28, .36))
    p.sill(m, 0, y, h, .2)
    for side in 'lrb':
        span = wall[2]-wall[0] if side == 'b' else wall[3]-wall[1]
        p.frieze(m, wall, side, 0, span, .548 if fine else .45, .012, 'stuccoR', 'yellowP')
        m.on(wall, side, .02, .046, .165, .67 if fine else .58, .001, .01, 'travL')
    for x in (-.29, .29) if fine else (-.25, .25):
        p.footing(m, x, -.08 if fine else -.06, .16 if fine else .14, .03, .7 if fine else .6)
    p.dish(m, -.183, -.334, .031 if fine else .021, 'bread')
    m.jar(.203, -.318, .03 if fine else .02, .77, 'samian')
    p.moss(m, -.285, .392, .038)
    # A bronze oil cup below the flame, with its burnt wick.
    z = .25 if fine else .2
    m.cyl(0, -.36 if fine else -.335, z, z+.022, .054, .068, 'verdigris', 11)
    m.cyl(0, -.36 if fine else -.335, z+.022, z+.029, .049, None, 'soot', 10)


def gate(m, s):
    civic.gate(m, s)
    # Same carving on the town and country faces. Nothing projects into the road.
    for d in (-1, 1):
        for z, w in ((.198, .13), (.668, .142), (1.22, .152)):
            m.box(d*.171, s*.365, z, d*.192, s*(.375+w), z+.026, 'trim')
        for i in range(3):
            y = s*(.066+i*.124)
            m.rod((d*.176, y, 1.47), (d*.19, y, 1.47), .03, None, 'bronzeL', 6)
        m.box(d*.17, s*.44, .34, d*.18, s*.554, .57, 'travL')
        m.rod((d*.179, s*.5, .47), (d*.196, s*.5, .47), .044, None, 'verdigris', 9)
        for i in (1, 3, 5):
            a = i*tau/24
            m.rod((d*.186, s*.36*cos(a), .72+.36*sin(a)),
                  (d*.186, s*.414*cos(a), .72+.414*sin(a)), .007, None, 'flint', 4)
    m.cyl(0, s*.5, 1.642, 1.688, .064, .052, 'verdigris', 9)
    m.box(-.172, s*.602, .405, .172, s*.609, .432, 'tufaD')
    p.moss(m, .14, s*.56, .104, .82)


def plaque(m, r, h, god):
    p.sill(m, 0, -.27 if god else -.3, .05, .26, .054)
    for side in 'lrb':
        rect = (-r, -r, r, r)
        m.on(rect, side, 0, 2*r, h-.075, h-.058, 0, .009, 'yellowP')
        m.on(rect, side, .032, .055, .09, h-.075, .001, .009, 'travL')
    p.moss(m, r+.004, r, .051, .64)
    if god:
        for x in (-.088, .088):
            for z in (.226, .398):
                m.rod((x, -.165, z), (x, -.182, z), .012, None, 'bronzeL', 6)
        for j in range(3):
            m.box(-.063, -.171, .26+j*.046, .067-j*.013, -.166, .278+j*.046, 'yellowP')
        m.jar(-.202, -.195, .05, .58, 'samian')
    else:
        p.lash(m, 0, 0, h+.036, .037)
        p.coil(m, .144, -.241, .05, .046)

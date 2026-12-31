"""What can survive a fire. The later weed mask uses the same broken walls."""
from math import cos, sin, tau

import detail_fittings as p


def plaster(m, corners, i, h):
    # A thin island of old plaster, chipped through to the brick above
    # the stone base. Follow both faces, even on the curved hot room wall.
    if h < .19:
        return
    for a, b in ((corners[0], corners[1]), (corners[2], corners[3])):
        x, y = a
        u, v = b[0]-x, b[1]-y
        def at(t, z):
            return x+t*u+v*.061, y+t*v-u*.061, z
        if (i//3)%4 in (0, 3):
            top = min(.286, h-.03)
            m.add([at(.02, .112), at(.986, .112), at(.98, top-.013), at(.04, top)],
                  [(0, 1, 2, 3)], 'oldClay' if i%7 else 'brickD')
            m.add([at(.02, top), at(.98, top-.013), at(.93, min(h-.01, top+.021)),
                   at(.07, min(h-.01, top+.047))], [(0, 1, 2, 3)], 'travB')
        if h > .34 and i%3:
            m.add([at(0, h-.062), at(.95, h-.05), at(.98, h+.003), at(.28, h-.008)],
                  [(0, 1, 2, 3)], 'charL')


def pot(m, x, y, z, mat):
    # Part of a broken rim, with the missing shards on the floor.
    for i in range(7):
        a, b = i*.614, (i+1)*.614
        h = (.067, .104, .111, .078, .063, .033, .02)[i]
        m.prism([(x+r*cos(t), y+r*sin(t)) for r, t in
                 ((.061, a), (.061, b), (.043, b), (.043, a))], z, z+h, mat)
    for dx, dy in ((.108, .014), (.036, -.082), (-.036, -.1)):
        m.prism([(x+dx, y+dy), (x+dx+.046, y+dy+.022), (x+dx+.025, y+dy+.054)], z, z+.019, mat)


def wheel(m, x, y, z):
    # The iron tyre holds the spokes together on only one side.
    def at(i, r):
        a = i*tau/12
        return x+r*cos(a), y+r*sin(a), z+.062+.259*r*sin(a)
    for i in range(9):
        m.rod(at(i, .183), at(i+1, .183), .019, None, 'charL', 5)
        m.rod(at(i, .203), at(i+1, .203), .009, None, 'iron', 5)
        if i%2 == 0:
            m.rod(at(i, 0), at(i, .176), .016, .011, 'woodOiled', 5)
    m.cyl(x, y, z, z+.111, .046, .038, 'verdigris', 8)
    m.cyl(x, y, z+.11, z+.127, .02, None, 'iron', 6)


def threshold(m, x, y, width, n, z=.012):
    # A strip of the laid floor still marks the entrance.
    for j in range(n):
        for k in range(2):
            u = x+j*width/n
            if (j*7+k*3)%11 in (3, 5):
                continue
            v = y+k*.094
            m.box(u+.004, v, z, u+width/n-.005, v+.092, z+.023,
                  'travB' if (j+k)%2 else 'sandB')
            if k and j%4 == 2:
                p.chip(m, u+.03, v, z+.023, .044, 'siteAsh')


def fallen_tiles(m, x, y):
    # A short stretch of ridge came down intact. The dark hollow at the
    # end is visible from the street, even when weeds cover the debris.
    for i, length in enumerate((.124, .091, .065)):
        u, v = x+.079*i, y+.018*i
        z = .022+.018*(i == 1)
        arc = [(cos(j*tau/12), sin(j*tau/12)) for j in range(7)]
        for r, clay in ((.043, 'oldClay'), (.031, 'char')):
            points = [(u+r*a, v+t, z+r*b+.19*t) for t in (0, length) for a, b in arc]
            m.add(points, [(j, j+1, j+8, j+7) for j in range(6)], clay)
        for t in (0, length):
            points = [(u+r*a, v+t, z+r*b+.19*t) for r in (.043, .031) for a, b in arc]
            m.add(points, [(j, j+1, j+8, j+7) for j in range(6)], 'terra')


def ruin(m, n):
    if n != 'home':
        fallen_tiles(m, *{1: (.184, -.156), 2: (.12, -.624),
                          3: (-.667, -.936), 5: (1.63, -.462)}[n])
    if n == 1:
        pot(m, .029, -.289, .18, 'samian')
        m.box(-.362, -.369, .049, .165, -.361, .121, 'oldClay')
        m.box(-.298, -.375, .073, -.17, -.367, .106, 'travB')
        m.rod((.351, -.214, .262), (.416, -.21, .262), .018, None, 'verdigris', 7)
        threshold(m, -.289, -.059, .443, 4)
    elif n == 2:
        wheel(m, .526, -.284, .014)
        pot(m, -.194, -.19, .013, 'clay')
        threshold(m, -.413, -.08, .68, 6)
        for i in range(3):
            m.rod((-.806+i*.07, -.281, .025), (-.618+i*.074, -.105, .069), .024, .012, 'iron', 5)
        m.rod((.016, -.294, .092), (.234, -.416, .057), .021, .016, 'char', 5)
    elif n == 3:
        threshold(m, -.719, -.414, 1.382, 12)
        wheel(m, .868, -.557, .021)
        pot(m, -.512, -.635, .019, 'samian')
        for d in (-1, 1):
            # One leaf of each bronze-clad shutter came down with the lintel.
            x, y = d*.935, .024
            for i in range(5):
                a = y+i*.058
                m.rod((x-.183, a, .043), (x+.15, a+.09, .086), .034, None,
                      'charL' if i%2 else 'woodOiled', 4)
            for u in (-.11, .073):
                m.rod((x+u, y-.014, .087), (x+u, y+.285, .11), .017, None, 'verdigris', 6)
            m.cyl(d*.75, .1, .092, .127, .047, None, 'iron', 7)
    elif n == 5:
        threshold(m, -.88, -.399, 1.76, 15)
        threshold(m, -1.329, -1.797, 2.532, 21)
        for i in range(16):
            a = i*tau/16
            u, v = .669*cos(a), -.994+.313*sin(a)
            if i not in (2, 8, 9, 14):
                m.box(u-.054, v-.041, .058, u+.048, v+.039, .071, 'lagoon' if i%3 else 'travL')
        for x, y in ((-1.602, 1.453), (.283, -.973), (1.479, -.864), (.787, .533)):
            z = .084 if abs(x) < .7 and y < 0 else .024
            m.rod((x-.168, y, z+.042), (x+.216, y+.126, z+.061), .069, .059, 'travB', 9)
            m.rod((x-.21, y-.015, z+.042), (x-.148, y+.006, z+.042), .093, None, 'travL', 9)
            m.rod((x-.137, y+.014, z+.042), (x-.093, y+.028, z+.042), .072, None, 'oldClay', 9)
            pot(m, x-.164, y+.197, z, 'clay')
        for i in range(6):
            a = .66+i*.172
            b = .66+(i+.95)*.172
            m.rod((.68*cos(a), 1.3+.68*sin(a), .302),
                  (.68*cos(b), 1.3+.68*sin(b), .302), .044, None, 'lagoon' if i%2 else 'travB', 5)
    else:
        threshold(m, -.247, -.698, .483, 5)
        pot(m, .364, .399, .012, 'samian')
        m.rod((-.141, -.804, .221), (-.066, -.804, .216), .021, None, 'verdigris', 6)
        m.box(.107, -.797, .116, .171, -.758, .142, 'iron')
        for d in (-1, 1):
            m.rod((.321, .15, .034), (.588, .24+d*.12, .023), .016, .008, 'charL', 5)


def embers(m, half):
    # The ash fades in the game. Keep every cinder on that same flat layer.
    for i in range(round(half*6)):
        a = 2.397*i
        x, y = .589*half*cos(a), .623*half*sin(a)
        for j in range(5):
            u, v = x+.046*j, y+.014*j
            m.prism([(u, v), (u+.038, v+.007), (u+.031, v+.035), (u-.006, v+.021)],
                    .009, .013, ('ashA', 'charL', 'ashL', 'siteAsh', 'ashA')[j])

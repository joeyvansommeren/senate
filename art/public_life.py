"""Objects left at the public buildings. Use the same geometry in all cutouts.

Distances are in tiles. Keep the same random stream for the roofs, crowds and
flames that follow. All the pieces of the market also work under m.at().
"""
from math import cos, sin, pi, tau

import detail_fittings as p
from kit import S

S.update({
    'woodOiled': ('#5b402a', '#4f3724', 12, ''),
    'lagoon': ('#367677', '#346060', 6, ''),
    'cinnabar': ('#bc5235', '#a3402d', 8, ''),
    'festivalRed': ('#a83f37', '#91342a', 8, ''),
    'dyedWool': ('#45788c', '#365965', 7, ''),
    'rushes': ('#c7a367', '#a47643', 12, ''),
    'publicDove': ('#c6c5ba', '#9c9b95', 9, ''),
    'publicWing': ('#746f74', '#5a5865', 8, ''),
    'pigeonNeck': ('#496f6e', '#33575a', 10, ''),
    'carving': ('#efdaaf', '#d2bc9e', 7, ''),
    'niche': ('#805239', '#744435', 6, ''),
})
# Identical pigments also occur on the floor. Snow settles on the roof stamps.
S['stampGlaze'], S['stampClay'] = S['lagoon'], S['oldClay']


def bird(m, x, y, z, sign):
    # A neck flashing green, two bars on the wing and a short fan tail.
    a = x + sign*.05
    m.rod((x-sign*.117, y, z+.043), (x, y, z+.067), .016, .042, 'publicWing', 6)
    m.ball(x, y, z+.057, .057, 'publicDove', .88, 8)
    m.ball(a, y, z+.096, .039, 'pigeonNeck', 1.26, 7)
    m.ball(a+sign*.007, y, z+.139, .032, 'publicWing', 1, 7)
    m.rod((a, y, z+.137), (a+sign*.063, y, z+.129), .015, .003, 'rushes', 5)
    for d in (-1, 1):
        m.rod((x, y+d*.043, z+.069), (x-sign*.082, y+d*.033, z+.059),
              .026, .009, 'publicWing', 6)


def nest(m, x, y, z):
    m.turn(x, y, z, [(.05, 0), (.103, .052), (.074, .059), (.044, .02)], 'rushes', 9)
    for i in range(9):
        a = i*tau/9
        m.rod((x+.08*cos(a), y+.08*sin(a), z+.014),
              (x+.12*cos(a+1.1), y+.12*sin(a+1.1), z+.055), .009, .004, 'woodD', 4)
    for a in (-.033, .031):
        m.ball(x+a, y, z+.052, .024, 'publicDove', 1.28, 6)


def wreath(m, a, b, drop, flowers='cinnabar'):
    path = []
    for i in range(15):
        t = i/14
        x, y, z = (u+(v-u)*t for u, v in zip(a, b))
        z -= drop*4*t*(1-t)
        path.append((x, y, z))
        m.ball(x, y, z, .029, 'leafB' if i%2 else 'leafC', 1.28, 6)
        if i%4 == 3:
            m.ball(x, y-.014, z-.019, .027, flowers, 1, 6)
    p.line(m, path, .014, 'ropeD')


def nailheads(m, x, y, z, half, height):
    for d in (-1, 1):
        for h in (.18, .78):
            a, b = sorted((x+d*.012, x+d*(half-.009)))
            m.box(a, y-.01, z+h*height, b, y, z+h*height+.032, 'verdigris')
            for u in (a+.019, b-.019):
                m.ball(u, y-.014, z+h*height+.015, .013, 'bronzeL', 1, 6)
        m.ball(x+d*.038, y-.009, z+.47*height, .018, 'gold', 1.23, 7)


def figure(m, x, y, z, d=-1):
    """Little draped votive figure in a shell, carved from one piece."""
    m.box(x-.102, y-.023, z, x+.102, y+.023, z+.255, 'niche')
    m.rod((x, y, z+.254), (x, y+d*.022, z+.254), .1, None, 'niche', 12)
    m.box(x-.125, y-.073, z-.027, x+.125, y+.073, z+.008, 'travL')
    a = y+d*.05
    m.turn(x, a, z+.01, [(.061, 0), (.032, .122), (.052, .181), (.018, .22)], 'carving', 9)
    m.ball(x, a, z+.253, .04, 'carving', 1.23, 8)
    m.rod((x-.04, a, z+.183), (x+.034, a+d*.031, z+.114), .024, .012, 'carving', 6)
    m.rod((x+.039, a, z+.177), (x+.073, a, z+.207), .02, .014, 'carving', 6)
    m.ball(x+.073, a, z+.232, .025, 'bronzeL', 1, 6)


def broom(m, x, y, z):
    b = (x+.028, y+.028, z+.104)
    for i in range(-2, 3):
        m.rod((x+.022*i, y, z), b, .014, .01, 'rushes' if i%2 else 'woodL', 5)
    m.rod(b, (x+.102, y+.081, z+.462), .014, .01, 'woodD', 6)
    m.ball(*b, .024, 'ropeD', .72, 6)


def bench(m, x, y, z, timber='woodL'):
    for d in (-1, 1):
        u = x+d*.172
        m.box(u-.026, y-.061, z, u+.026, y+.061, z+.128, 'travB')
        v = y+d*.034
        m.box(x-.237, v-.032, z+.128, x+.237, v+.032, z+.152, timber)
        p.nails(m, u, v, z+.152)


def notice(m, x, y, z, seal):
    m.box(x-.111, y, z, x+.111, y+.022, z+.209, 'oakD')
    m.box(x-.092, y-.006, z+.018, x+.092, y, z+.19, 'towel')
    for i, length in enumerate((.145, .092, .128)):
        h = z+.151-.036*i
        m.box(x-.071, y-.011, h, x-.071+length, y, h+.014, 'oiled')
    m.ball(x+.056, y-.012, z+.05, .024, seal, 1, 7)


def dial(m, x, y, z):
    # Stone fan, incised hour lines and a projecting bronze pointer.
    m.rod((x, y, z), (x, y-.028, z), .137, None, 'travL', 15)
    for i in range(7):
        a = (.06+.147*i)*pi
        m.rod((x+.068*cos(a), y-.029, z-.068*sin(a)),
              (x+.126*cos(a), y-.029, z-.126*sin(a)), .009, None, 'cinnabar', 4)
    m.rod((x, y-.029, z), (x, y-.135, z+.015), .015, .008, 'verdigris', 6)


def sunburst(m, y, z, w, rise, colour):
    # Set the sun below the rake of the gable. Rays are separate pieces of gilt clay.
    m.add([(-w, y, z), (w, y, z), (0, y, z+rise)], [(0, 1, 2)], colour)
    for i in range(9):
        a = (i+.5)*pi/9
        m.rod((.09*cos(a), y-.008, z+.02+.071*sin(a)),
              (.58*w*cos(a), y-.008, z+.02+.55*rise*sin(a)), .01, .019, 'gold', 5)


def baths(m):
    # The window of the hot room is a fan of green glass and fired voussoirs.
    for y, d in ((-.12, -1), (1.5, 1)):
        def arch(i, radius):
            return (radius*cos(pi*i/18), y+d*.046, 1.19+radius*sin(pi*i/18))
        for i in range(18):
            m.add([arch(i, .575), arch(i, .649), arch(i+1, .649), arch(i+1, .575)],
                  [(0, 1, 2, 3)], ('lagoon', 'gold', 'lagoon', 'travL')[i%4])
        for i in range(3, 18, 3):
            m.rod(arch(i, .104), arch(i, .532), .013, .009, 'verdigris', 6)
        m.rod((0, y+d*.036, 1.259), (0, y+d*.065, 1.259), .097, .08, 'bronzeL', 12)
    # Bronze flashing over the ribs diverts rain into the side channels.
    for j in (-.07, .74, 1.45):
        path = [(.969*cos(i*pi/32), j, 1.14+.758*sin(i*pi/32)) for i in range(33)]
        p.line(m, path, .023, 'verdigris')
        for i in (5, 11, 16, 21, 27):
            m.ball(*path[i], .028, 'bronzeL', 1, 7)
    for x in (-1.61, 0, 1.61):
        nailheads(m, x, -.153, .031, .147, .367)
    for d in (-1, 1):
        figure(m, d*.562, -.17, .157)
        wreath(m, (d*.211, -.173, .948), (d*.842, -.173, .948), .11, 'yellowP')
        for x in (.29, .812):
            a = d*x
            m.box(a-.036, -.148, .166, a+.036, -.12, .915, 'lagoon')
            for h in (.29, .72):
                m.ball(a, -.155, h, .032, 'bronzeL', 1, 6)
        # Border in alternating triangles follows the dry cover's outer lip.
        for i in range(17):
            x = -1.299+.153*i
            y = -1.07+d*.543
            m.add([(x, y-d*.035, .064), (x+.143, y-d*.035, .064), (x+.07, y+d*.032, .064)],
                  [(0, 1, 2)], 'lagoon' if i%3 else 'cinnabar')
        for x in (.55, 1.1, 1.65, 2.2):
            m.cyl(d*x, -2.24, .093, .204, .045, .044, 'lagoon', 10)
            m.cyl(d*x, -2.24, .2, .228, .045, None, 'gold', 10)
        wreath(m, (d*.56, -2.323, .464), (d*1.1, -2.323, .464), .138)
        # Wet linen dries between the two outer columns.
        m.rod((d*1.65, -2.26, .421), (d*2.2, -2.26, .421), .014, None, 'woodD', 6)
        for i, k in enumerate(('dyedWool', 'towel')):
            x = d*(1.807+i*.219)
            h = .146+.056*i
            m.box(x-.091, -2.286, h, x+.09, -2.243, .435, k)
            for u in (.032, .079):
                m.box(x-.091, -2.29, h+u, x+.09, -2.285, h+u+.021, 'festivalRed' if i else 'towel')
        for y in (.281, .9):
            for u, h in ((-.059, .166), (.013, .224), (.061, .275)):
                m.box(d*2.3, y+u, h, d*2.308, y+u+.021, .314, 'wetLime')
        p.moss(m, d*2.302, 1.163, .021, .82)
    sunburst(m, -2.438, .747, .447, .22, 'lagoon')
    bench(m, -2.004, -.244, .03)
    m.jar(-2.131, -.226, .182, .81, 'samian')
    m.jar(-2.002, -.238, .182, .61, 'verdigris')
    for x in (-2.017, -1.956):
        m.ball(x, -.401, .048, .049, 'oiled', .32, 7)
    broom(m, 1.97, -.226, .031)
    dial(m, 1.226, -.142, .461)
    m.ladder((1.236, 2.434, .015), (1.236, 2.298, .761), .085, 8)
    bird(m, -.022, .219, 1.89, 1)
    bird(m, -.077, .427, 1.89, -1)
    nest(m, -2.127, .187, .823)


def theatre_seats(m, at, ring, seat, upper, first, depth):
    # Retracted awning. The cleats sit outside the promenade, on the parapet.
    for i, a in enumerate((5, 28, 51, 72, 90, 108, 129, 152, 175)):
        x, y = at(2.329, a)
        m.cyl(x, y, upper+.079, upper+.488, .024, .017, 'woodD', 7)
        m.ball(x, y, upper+.494, .028, 'bronzeL', 1.15, 7)
        p.lash(m, x, y, upper+.176)
        if i in (0, 3, 5, 8):
            p.coil(m, *at(2.214, a), upper+.024, .045)
        if i not in (0, 1, 3, 4, 6, 7):
            continue
        arc = 23 if i in (0, 1, 6, 7) else 18
        for j in range(9):
            b, c = a+arc*j/9, a+arc*(j+1)/9
            def clew(angle, r, h):
                return (*at(r, angle), upper+h-.079*sin(pi*(angle-a)/arc))
            m.rod(clew(b, 2.329, .429), clew(c, 2.329, .429), .011, None, 'ropeD', 5)
            shade = 'festivalRed' if j in (1, 7) else 'awn'
            m.add([clew(b, 2.329, .428), clew(c, 2.329, .428), clew(c, 2.248, .344),
                   clew(b, 2.248, .344), clew(c, 2.271, .298), clew(b, 2.271, .298)],
                  [(0, 1, 2, 3), (3, 2, 4, 5)], shade)
        m.rod((x, y, upper+.39), (*at(2.329, a+arc), upper+.163), .009, None, 'ropeD', 5)
    # Dyed cushions lie flat against the seats, below the audience's hips.
    for row, spots in ((0, (17, 34, 79, 97, 141, 158)), (1, (82, 98)), (3, (31, 150))):
        r, z = first+row*depth, seat(row)
        for angle in spots:
            w = 6.29/r
            ring(m, r-.012, r+.134, z+.001, z+.023,
                 'festivalRed' if row != 3 else 'dyedWool', angle-w, angle+w, 3)
            ring(m, r-.018, r+.014, z+.003, z+.024, 'rushes', angle-w, angle+w, 3)
    # A painted route to each flight and new nosing on the two damaged treads.
    for angle in (58, 122):
        for row in range(6):
            r, z = first+row*depth, seat(row)
            for d in (-1, 1):
                a = angle+d*7/r
                ring(m, r-.018, r+.139, z-.034, z+.008, 'cinnabar', a-1.11/r, a+1.11/r, 2)
        r, z = first+2*depth, seat(2)
        ring(m, r-.02, r+.071, z-.012, z+.009, 'marble', angle-3, angle+3, 3)
    for i in range(12):
        # The bronze centre pin and the stage remain clear.
        a = i*15
        m.add([(*at(.14, a), .019), (*at(.554, a+7.5), .019), (*at(.14, a+15), .019)],
              [(0, 1, 2)], 'lagoon' if i%2 else 'oldClay')
        ring(m, .584, .629, .016, .021, 'festivalRed', a+.65, a+14.35, 4)
        ring(m, .769, .836, .016, .021, 'verdigris' if i%2 else 'travB', a+3, a+12, 4)
    for a in (21, 112, 147):
        x, y = at(2.093, a)
        p.moss(m, x, y, seat(5)+.004, .63)
    for a, d in ((37, -1), (41, 1), (158, -1)):
        bird(m, *at(2.344, a), upper+.109, d)


def mask(m, x, y, z, comic):
    # One open mouth, one downturned. Hung back to back with the stage niches.
    m.ball(x, y, z, .093, 'carving' if comic else 'maskC', 1.21, 9)
    for d in (-1, 1):
        m.ball(x+d*.034, y-.081, z+.029, .017, 'niche', .9, 6)
        m.ball(x+d*.079, y-.019, z+.064, .034, 'bronze', 1.44, 7)
    m.ball(x, y-.092, z-.012, .019, 'gold', 1.28, 6)
    if comic:
        m.ball(x, y-.076, z-.052, .033, 'niche', .86, 7)
    else:
        p.line(m, [(x-.046, y-.064, z-.066), (x, y-.085, z-.042),
                   (x+.046, y-.064, z-.066)], .01, 'niche')


def stage_house(m, front, back):
    nailheads(m, 0, front-.047, .035, .146, .34)
    for s in (-1, 1):
        for x in (.316, .802, 1.267):
            a = s*x
            m.box(a-.113, front-.019, .137, a+.113, front, .43, 'festivalRed' if x != .802 else 'lagoon')
            if x == .802:
                mask(m, a, front-.027, .288, s > 0)
        notice(m, s*.319, front-.05, .169, 'festivalRed')
        # Figures face the audience. Keep the centre doors and the actor's apron open.
        figure(m, s*1.249, back+.056, .276, 1)
        u = s*.47
        m.rod((u, back+.016, .453), (u, back+.044, .453), .093, .089, 'gold', 9)
        m.rod((u, back+.044, .453), (u, back+.055, .453), .067, .055, 'lagoon', 9)
        wreath(m, (s*.276, front-.072, .482), (s*1.219, front-.072, .482), .068, 'yellowP')
        m.box(s*1.946, front+.088, .143, s*1.96, -.646, .21, 'festivalRed')
        for i in range(7):
            y = front+.137+.144*i
            m.ball(s*1.963, y, .176, .022, 'gold', 1.23, 6)
    bench(m, -.781, front-.145, .01, 'woodOiled')
    m.plates(-.883, front-.144, .162, 3, .92)
    m.jar(-.667, front-.149, .162, .86, 'oldClay')
    broom(m, 1.563, front-.13, .007)
    m.basket(.861, front-.139, .009, 1.07, 'clothY')
    p.coil(m, .655, front-.176, .012)
    p.line(m, [(.087, front-.483, .017), (.149, front-.407, .017),
               (.113, front-.351, .017), (.176, front-.293, .017)], .011, 'travB')
    m.box(-.423, front-.453, .014, -.25, front-.261, .019, 'seatT')
    nest(m, -1.237, back-.055, .835)
    bird(m, -1.113, back+.037, .885, -1)
    bird(m, .9, back+.037, .883, -1)


def fitted(m):
    # The workshop light pass also draws the original, unfurnished market.
    return getattr(m, 'public', False) or getattr(m, 'works_detail', False)


def market_wing(m, rect, variant):
    if not fitted(m):
        return
    # The awnings stand on the small apron outside the doors, within the plot.
    shops = (-1.68, -.56, .56, 1.68) if variant == 0 else (-1.6, 1.6)
    y = rect[1]
    for i, x in enumerate(shops):
        colour = ('lagoon', 'cinnabar', 'ochre', 'festivalRed')[(i+variant)%4]
        if variant != 2:
            m.awning(rect, 'f', x-rect[0], .632, .449, .207, colour, 'awn')
            for d in (-1, 1):
                u = x+d*.306
                m.rod((u, y-.018, .316), (u, y-.194, .348), .012, None, 'oakD', 5)
                p.lash(m, u, y-.195, .345, .016)
        if x != .56:
            nailheads(m, x, y-.035, .012, .183, .306)
        # A full replacement slab covers the old sill, including both ends.
        m.box(x-.235, y-.138, .009, x+.235, y-.023, .044, 'marble')
        p.sill(m, x, y-.138, .044, .218, .108)
        for d in (-1, 1):
            u = x+d*.241
            m.box(u-.023, y-.03, .043, u+.023, y, .33, colour)
    if variant != 2:
        notice(m, -.991 if variant else -1.118, y-.055, .16, 'festivalRed')
        # The basket has a dark wicker body and a pale hoop around its rim.
        m.turn(-1.178, y-.104, .015, [(.056, 0), (.084, .095), (.069, .095),
                                     (.056, .056)], 'wood', 10)
        m.turn(-1.178, y-.104, .083, [(.081, 0), (.082, .014)], 'rushes', 10)
        m.dome(-1.178, y-.104, .084, .069, 'bread', .8, 9)
        m.jar(-.922, y-.118, .017, .867, 'samian')
        m.jar(-.817, y-.107, .014, .64, 'oldClay')
        m.plates(1.069, y-.105, .014, 5, 1.18)
        m.plates(1.211, y-.103, .014, 3, .974, 'oldClay')
        p.moss(m, 1.996, y-.057, .013, .84)
        if variant == 1:
            sunburst(m, -2.459, .855, .547, .245, 'lagoon')
            for d in (-1, 1):
                # The awning rail covers the painted band above each shop.
                u = d*1.6-rect[0]
                p.frieze(m, rect, 'f', u-.627, u+.627, .451, .036, 'lagoon', 'gold')
                m.on(rect, 'f', u-.627, u+.627, .42, .451, .018, .035, 'woodOiled')
                wreath(m, (d*.313, -2.468, .694), (d*.593, -2.468, .694), .093)
                m.cyl(d*.6, -2.41, .113, .301, .051, .049, 'cinnabar', 10)
                m.cyl(d*.6, -2.41, .297, .32, .051, None, 'gold', 10)
            dial(m, 1.004, y-.033, .296)
            bird(m, -.135, -2.271, 1.158, -1)
        else:
            # A balance on the pier between shops. One pan still holds a weight.
            m.box(-.218, y-.034, .138, .218, y, .394, 'lagoon')
            m.rod((0, y-.018, .439), (0, y-.106, .392), .014, None, 'verdigris', 5)
            m.rod((-.154, y-.106, .369), (.154, y-.106, .331), .013, None, 'gold', 6)
            for d in (-1, 1):
                x, z = d*.134, .35-d*.016
                for a in (-.063, .063):
                    m.rod((x, y-.106, z), (x+a, y-.106, z-.104), .007, None, 'rope', 5)
                m.turn(x, y-.106, z-.137, [(.014, 0), (.069, .035), (.064, .04)], 'bronzeL', 10)
            m.cyl(.134, y-.11, .204, .261, .032, .027, 'bronze', 7)
    else:
        broom(m, 2.071, y-.124, .012)
        p.coil(m, -.829, y-.127, .012)
        m.rod((-.391, -2.404, .578), (.391, -2.404, .578), .023, None, 'verdigris', 7)
        for x in (-.334, .334):
            m.ball(x, -2.415, .576, .036, 'bronzeL', 1, 7)


def fish_house(m):
    if not fitted(m):
        return
    # Keep the inner well, fish slabs and sellers' positions clear.
    for i in range(10):
        a = i*tau/10+.1
        x, y = .64*cos(a), .64*sin(a)
        m.cyl(x, y, .235, .441, .043, .042, 'lagoon', 10)
        m.cyl(x, y, .431, .46, .044, None, 'gold', 10)
        if i%2:
            b = a+tau/10
            wreath(m, (x, y, .976), (.64*cos(b), .64*sin(b), .976), .101, 'yellowP')
        # A continuous wave of green and gold tiles around the drum.
        for j in range(3):
            b = a+j*tau/30
            c = b+tau/30
            m.add([(.71*cos(b), .71*sin(b), 1.264), (.71*cos(c), .71*sin(c), 1.264),
                   (.711*cos(c), .711*sin(c), 1.191)], [(0, 1, 2)], 'lagoon' if j else 'cinnabar')
    # Fresh water enters through a bronze pipe on two sides of the basin.
    for d in (-1, 1):
        m.cyl(d*.483, 0, .2, .382, .028, None, 'verdigris', 8)
        m.rod((d*.483, 0, .372), (d*.356, 0, .361), .026, .022, 'bronzeL', 8)
        p.line(m, [(d*.356, 0, .357), (d*.311, 0, .32), (d*.298, 0, .218)], .015, 'glass')
        p.ripple(m, d*.298, 0, .216, .078)


def gallery(m):
    if not fitted(m):
        return
    # Dyed bolts hanging over the balcony, well to either side of the sign.
    for d in (-1, 1):
        x = d*1.065
        for i, colour in enumerate(('festivalRed', 'dyedWool')):
            u = x+d*i*.195
            h = .561+i*.063
            m.box(u-.09, -1.44, h, u+.09, -1.359, .762, colour)
            for j in range(2):
                v = h+.026+j*.042
                m.box(u-.09, -1.359, v, u+.09, -1.353, v+.019, 'rushes')
        m.jar(d*.641, -1.528, .565, 1.03, 'samian')
    nest(m, -.719, -1.865, 1.443)
    bird(m, -.497, -1.825, 1.453, -1)
    bird(m, .548, -1.825, 1.453, 1)


def temple(m, floor, top, rise):
    # A mulberry field behind the five figures, with the ears of the harvest
    # growing out from the two corners. The figures keep their original colours.
    z = top+.14
    for y, d in ((-.944, -1), (1.684, 1)):
        m.add([(-1.164, y, z+.027), (1.164, y, z+.027), (0, y, z+rise-.013)],
              [(0, 1, 2)], 'lagoon')
        for s in (-1, 1):
            p.line(m, [(s*1.12, y+d*.01, z+.043), (s*.79, y+d*.01, z+.116),
                       (s*.61, y+d*.01, z+.191)], .013, 'gold')
            for j in range(5):
                x = s*(1.007-.069*j)
                h = z+.066+j*.021
                m.rod((x, y+d*.011, h), (x+.052*s, y+d*.012, h+.036),
                      .017, .007, 'yellowP', 6)
    for d in (-1, 1):
        # The eave tiles are stamped with a lozenge before firing. Drain chains
        # and a wash of lime start below the two mouths at the corners.
        for i in range(15):
            y = -.96+.19*i
            def tile(t, dy):
                return (d*t, y+dy, z+rise*(1-t/1.3)+.044)
            m.add([tile(1.237, 0), tile(1.371, -.082), tile(1.505, 0), tile(1.371, .082)],
                  [(0, 1, 2, 3)], 'stampClay' if i%2 else 'stampGlaze')
            if not i%2:
                m.ball(*tile(1.37, 0), .024, 'gold', .58, 6)
        for y in (-.87, 1.601):
            a = (d*1.55, y, z-.087)
            b = (d*1.709, y, z-.111)
            m.rod(a, b, .053, .042, 'verdigris', 8)
            m.rod(b, (d*1.722, y, z-.145), .033, .023, 'bronze', 8)
            m.rod((d*1.717, y, z-.117), (d*1.721, y, .185), .009, None, 'bronze', 5)
            m.turn(d*1.721, y, .023, [(.054, 0), (.088, .112), (.074, .146), (.058, .139)],
                   'oldClay', 10)
            m.cyl(d*1.721, y, .16, .168, .053, None, 'wetLime', 9)
            p.moss(m, d*1.756, y+.064, .028, .87)
        # A wheat emblem in each gilded side panel. Green joints down to the plinth.
        for j in range(3):
            y = .547+j*.393
            x = d*1.221
            m.rod((x, y, floor+.441), (x, y, floor+.789), .014, None, 'gold', 6)
            for i in range(3):
                h = floor+.523+i*.063
                for a in (-1, 1):
                    m.rod((x, y, h), (x, y+a*.073, h+.074), .021, .009, 'yellowP', 5)
            m.ball(x, y, floor+.809, .029, 'gold', 1.7, 7)
        for y in (-.525, .053):
            wreath(m, (d*1.171, y-.226, top-.151), (d*1.171, y+.226, top-.151), .136, 'flower')
        # Festival hangings between the outer columns and the edge of the roof.
        x = d*1.271
        m.rod((d*1.055, -.787, top-.059), (d*1.419, -.787, top-.059), .021, None, 'bronze', 7)
        for i in range(6):
            a = x-.114+.038*i
            y = -.795-.019*(i%2)
            h = top-.651+.061*(abs(i-2.5)/2.5)
            m.box(a, y, h, a+.039, -.774, top-.067, 'festivalRed' if i%2 else 'cinnabar')
            for dh in (.022, .073):
                m.box(a, y-.006, h+dh, a+.039, y, h+dh+.023, 'gold')
        m.rod((x, -.817, top-.331), (x, -.832, top-.331), .081, .071, 'gold', 10)
        m.rod((x, -.832, top-.331), (x, -.843, top-.331), .044, .037, 'lagoon', 10)
        nailheads(m, d*.8, .228, floor+.013, .134, .543)
        # Offerings stand on the broad, level cheek of the stair, clear of the fire.
        m.jar(d*.931, -1.032, floor, .953, 'samian')
        p.dish(m, d*.93, -1.196, floor, 'fruitR' if d < 0 else 'bread')
        for i in range(7):
            y = -1.48+i*.08
            h = floor*(i+1)/7
            m.box(d*.756, y-.005, h-.046, d*.58, y+.072, h+.005, 'lagoon')
            m.box(d*.721, y-.009, h-.036, d*.697, y+.074, h+.008, 'gold')
        # Hanging lamp on a chain behind the front pair of columns.
        x = d*.746
        m.rod((x, -.714, top), (x, -.714, top-.337), .011, None, 'bronzeL', 5)
        m.turn(x, -.714, top-.385, [(.029, 0), (.083, .046), (.074, .052)], 'bronze', 9)
        m.ball(x, -.717, top-.323, .021, 'fire', 1.62, 7)
        p.line(m, [(d*1.368, .947, .393), (d*1.368, .988, .422),
                   (d*1.257, 1.102, .443)], .012, 'travB')
    # Vines and paired sheaves make the four panels towards the fields.
    for i, x in enumerate((-.8475, -.2825, .2825, .8475)):
        y = 1.625
        if i%2:
            for j in range(4):
                for k in range(4-j):
                    m.ball(x+(k-(3-j)/2)*.063, y, top-.267-j*.065, .038, 'festivalRed', 1.1, 7)
            p.line(m, [(x, y, top-.241), (x+.023, y, top-.186), (x+.094, y, top-.171)],
                   .014, 'leafB')
            m.rod((x, y, top-.213), (x-.126, y, top-.177), .043, .016, 'leafC', 7)
        else:
            for j in range(-2, 3):
                x1 = x+.059*j
                m.rod((x-.042*j, y, floor+.445), (x1, y, top-.29), .014, None, 'gold', 5)
                m.rod((x1, y, top-.302), (x1+.017*j, y, top-.166-.022*abs(j)),
                      .035, .006, 'carving', 7)
            m.rod((x-.069, y+.024, floor+.55), (x+.069, y+.024, floor+.55),
                  .019, None, 'cinnabar', 6)
    bird(m, .101, .692, z+rise+.009, 1)
    nest(m, -.137, 1.517, z+rise-.026)

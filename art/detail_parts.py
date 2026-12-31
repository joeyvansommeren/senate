"""Small additions to the front-view detail proofs. Coordinates are in tiles."""
from math import cos, sin, tau

import plants
from people import put


def verge(m, x, y, height=.1):
    """Where the broom cannot reach, next to a post or wall."""
    plants.blades(m, x, y, height, 17, ('sproutD', 'sprout', 'reed', 'sproutL'), .048, .012)
    for _ in range(4):
        m.dome(x + m.r.uniform(-.09, .09), y + m.r.uniform(-.07, .07),
               .013, m.r.uniform(.018, .043), m.r.choice(('stone2', 'gravel', 'soil')), .6, 6)


def beams(m, x, y, height, count, spacing):
    for i in range(count):
        u = x + i * spacing
        end = y - m.r.uniform(.085, .119)
        m.box(u, end, height - .052, u + .05, y + .02, height, 'woodD')
        m.box(u, end - .007, height - .04, u + .05, end, height, 'cut')


def mat(m, x, y, w, d):
    m.box(x, y, .016, x + w, y + d, .026, 'reedD')
    for i in range(13):
        v = y + d * (i + .5) / 13
        m.rod((x, v, .03), (x + w, v, .03), d / 27, None,
              'wine' if i in (1, 3, 10, 11) else 'straw', 5)
    for i in range(9):
        u = x + w * (i + .5) / 9
        m.rod((u, y, .025), (u, y - m.r.uniform(.021, .055), .02), .009, .004, 'rope', 4)


def farmhouse(m, stage=1):
    beams(m, -1.32, .27, .64, 10, .161)
    beams(m, -1.23, -.09, .47, 6, .17)
    for x, sign in ((-1.225, 1), (-.346, -1)):
        m.rod((x, -.092, .27), (x + sign * .21, -.092, .47), .021, None, 'woodL', 5)
        for z in (.29, .317):
            m.cyl(x, -.093, z, z + .018, .032, None, 'rope', 8)
    # A patched gable, and cap tiles with worn rims.
    for y in (.31, 1.18):
        m.rod((.249, y, .673), (.25, .74, .962), .023, None, 'woodL', 5)
    for i in range(11):
        x = -1.4 + i * .16
        m.rod((x, .74, 1.01), (x + .048, .74, 1.01), .036, .032, 'tileD', 8)
    mat(m, -1.13, -.15, .41, .255)
    for x, y in ((-1.26, -.11), (-1.29, -1.29), (-.82, -1.31), (1.32, -.38),
                 (1.32, -.57), (1.29, -.94), (1.25, .6), (.42, .81), (.32, .22)):
        verge(m, x, y, m.r.uniform(.095, .18))
    if stage != 1:
        return  # The yard is empty or the winter woodpile stands here.
    # A wheelwright's spare, propped clear of the washing and threshing floor.
    for i in range(12):
        a, b = i * tau / 12, (i + 1) * tau / 12
        def rim(t):
            return (-1.25 + .16 * cos(t), -.88 + .05 * sin(t), .18 + .16 * sin(t))
        m.rod(rim(a), rim(b), .018, None, 'wood', 6)
        if i % 2 == 0:
            m.rod((-1.25, -.88, .18), rim(a), .014, None, 'woodL', 5)
    m.rod((-1.25, -.94, .18), (-1.25, -.83, .18), .035, None, 'iron', 8)
    m.basket(-.98, -.97, .02, 1.24, 'wheat')
    # Fallen straw is confined to the rick and the edge of the circle.
    for _ in range(43):
        a = m.r.uniform(-2.8, 1.5)
        r = m.r.uniform(.33, .54)
        x, y = 1 + cos(a) * r, .07 + sin(a) * r
        if x < 1.35:
            m.rod((x, y, .019), (x + .071, y + m.r.uniform(-.08, .08), .02),
                  .008, .004, m.r.choice(('wheatL', 'reedD')), 4)


def home(m):
    beams(m, -.75, -.76, .75, 10, .16)
    for x in (-.66, -.27, .12, .34):
        m.rod((x, -.77, .25), (x, -.926, .39), .021, None, 'woodD', 5)
        m.box(x - .019, -.956, .37, x + .019, -.93, .41, 'cut')
    for x in (-.55, -.18, .18, .55):
        for dx in (-.094, .094):
            for z in (.557, .664):
                m.box(x + dx - .029, -.79, z, x + dx + .029, -.784, z + .014, 'woodD')
    # An oil jar and a ledge for sweet herbs below the side window.
    m.box(.8, -.46, .108, .938, -.047, .152, 'stone2')
    for y in (-.405, -.28, -.141):
        m.jar(.869, y, .152, .72, 'samian')
        m.leaves(.869, y, .272, .062, plants.LEAF, .72, 32, .031)
    verge(m, .868, -.65)
    verge(m, .855, .14)
    m.jar(-.165, -.84, 0, 1.14, 'clay')
    mat(m, -.102, -.953, .23, .125)


def kiln(m):
    # Alternating repairs to the firebox. Leave the mouth open for the fire layer.
    for j in range(5):
        for x in (-.56, -.30):
            m.box(x - .035, -.19, .02 + j * .05, x + .035, -.16,
                  .066 + j * .05, ('brickD', 'brick', 'soot')[(j + int(x < -.4)) % 3])
    for i in range(9):
        a = tau * i / 9
        m.at(-.43 + .088 * cos(a), .42 + .088 * sin(a), .778, a)
        m.box(-.023, -.029, 0, .026, .029, m.r.uniform(.032, .054),
              'soot' if i % 3 else 'brick')
    m.at()
    # Kiln rake, broken red ware, a water tub with two iron hoops.
    m.rod((-.18, -.4, .024), (.018, .25, .5), .016, None, 'woodL', 6)
    m.rod((-.245, -.385, .036), (-.12, -.409, .036), .024, None, 'iron', 5)
    for _ in range(13):
        m.at(m.r.uniform(-.69, -.37), m.r.uniform(-.56, -.34), .016, m.r.random() * tau)
        m.prism([(-.027, 0), (.027, -.022), (.01, .037)], 0, .018,
                m.r.choice(('samian', 'clay', 'bankL')))
    m.at()
    m.cyl(.55, -.48, .016, .178, .096, .117, 'woodL', 12)
    for z in (.052, .148):
        m.cyl(.55, -.48, z, z + .019, .102 + z * .12, None, 'iron', 12)
    m.cyl(.55, -.48, .178, .18, .097, None, 'mudwater', 12)
    for x, y in ((-.85, -.27), (-.56, -.89), (.88, -.34), (.876, .41), (.024, .67)):
        verge(m, x, y)
    for i in range(6):
        x = .22 + i * .109
        m.rod((x, .46, .68), (x, .864 + m.r.uniform(0, .05), .68), .018, None, 'woodL', 5)


def food(m):
    beams(m, -.422, -.202, .413, 6, .157)
    m.box(-.45, -.477, .332, .45, -.467, .351, 'wine')
    for i in range(12):
        x = -.418 + .076 * i
        m.rod((x, -.47, .332), (x, -.48, .304), .012, .007, 'linen', 5)
    for i in range(3):
        x = -.30 + i * .16
        m.cyl(x, -.28, .193, .225, .052, .062, 'samian', 10)
        m.dome(x, -.28, .225, .049, ('leafC', 'wheatL', 'flower')[i], .84, 7)
    for y in (.066, .244):
        m.box(.445, y - .035, .187, .462, y + .035, .326, 'green')
    m.cyl(.26, .16, .83, .836, .061, None, 'soot', 9)
    m.basket(.42, -.092, .02, 1.07, 'leafC')
    verge(m, .421, .33, .084)


def tree(m, pine):
    # Separate groups of sunlit tips. Keep gaps under the umbrella of the pine.
    for i in range(11):
        angle = i * 2.4
        x, y = cos(angle), sin(angle)
        z = (1.26 if pine else .754) + m.r.uniform(-.095, .11)
        tip = (.425 * x + (.07 if pine else 0), .388 * y, z)
        m.rod((.03, 0, z * .61), tip, .023, .008, 'barkL', 6)
        m.leaves(*tip, m.r.uniform(.084, .144), plants.PINE if pine else plants.OAK[1],
                 .46 if pine else .85, 67, .027)
    # Young growth emerges in sprays above last year's darker leaves.
    for i in range(22):
        a = i * 2.4
        r = m.r.uniform(.085, .43)
        x, y = r * cos(a) + (.07 if pine else 0), r * sin(a)
        z = (1.45 - .23 * r if pine else 1.16 - .99 * r) + m.r.uniform(-.041, .024)
        tones = ('pineB', 'pineA', 'oliveL') if pine else ('leafA', 'appleL', 'fernL')
        m.leaves(x, y, z, m.r.uniform(.065, .116), tones, .39 if pine else .8, 41, .024)
    for x, y in ((-.13, .072), (.14, .025), (-.11, -.092)):
        verge(m, x, y, .116 if pine else .165)
    if pine:
        for i in range(7):
            x = .018 + .007 * i
            m.rod((x, -.028, .106 * i), (x + .016, -.028, .106 * i + .07), .014, .009, 'bark', 5)
        plants.fernleaf(m, .157, -.062, .16, ('fern', 'fernL', 'fernD'))
    else:
        m.bush(-.225, -.038, .146, ('brushB', 'bladeA', 'reedL'))
        plants.fernleaf(m, .144, -.129, .185, ('fern', 'fernL', 'fernD'))
        for i in range(5):
            m.ball(-.215 + .092 * cos(i * 2), -.1 + .091 * sin(i * 2), .17, .018, 'flowerW', 1, 6)


def cart(m, p):
    # Match the team's local units and leave the load bed clear.
    for i in range(6):
        x = -.20 + i * .067
        m.box(x, .18, .25, x + .062, .863 - .009 * (i % 3), .258,
              ('woodL', 'wood', 'woodL', 'wood')[i % 4])
    for sign in (-1, 1):
        x = sign * .297
        for i in range(8):
            a = tau * i / 8 + p * tau / 4
            m.rod((x, .5, .19), (x, .5 + .148 * cos(a), .19 + .148 * sin(a)),
                  .012, .009, 'woodL', 5)
        for y in (.17, .85):
            m.box(sign * .24, y, .23, sign * .248, y + .033, .379, 'iron')
        for d in (.024, .05, .24):
            m.rod((sign * d, -.57, .42), (sign * (d + .017), -.57, .42), .027, None, 'rope', 7)


def dress(m, name):
    """Fittings on the waiting pose, in the same local units as people.body."""
    if name == 'carrier_pottery':
        # Two painted slip bands and a dark opening under each lip.
        for x in (-.2, .2):
            for z, r in ((.224, .064), (.274, .068)):
                m.cyl(x, .012, z, z + .014, r + .001, None, 'cream', 12)
            m.cyl(x, .012, .374, .379, .025, None, 'hole', 10)
    if name == 'womanB':
        # A folded saffron shawl. Leave the hands visible over the belt.
        for i, cloth in enumerate(('ochre', 'wheatL', 'tileB')):
            m.rod((.06, -.021, .347 - i * .012), (.012, -.058, .297 - i * .013),
                  .012, .014, cloth, 7)
            m.rod((.012, -.058, .297 - i * .013), (-.055, -.038, .263 - i * .012),
                  .014, .009, cloth, 7)
        m.ball(.06, -.041, .335, .014, 'bronzeL', 1, 8)
    if name in ('farmer', 'watchman'):
        lean = .022 if name == 'farmer' else 0
        m.rod((.05, -.042 - lean, .344), (-.043, -.056, .244), .012, None, 'leather', 6)
        m.ball(.028, -.055 - lean, .316, .015, 'bronzeL', 1, 7)
        m.box(.049, -.052, .177, .086, .004, .239, 'woodD')
        m.box(.049, -.057, .217, .087, .006, .235, 'leather')
        m.ball(.075, -.056, .217, .007, 'bronzeL', 1, 6)


def add(m, name):
    m.at()
    m.r.seed(331)
    if name in ('oak', 'pine'):
        tree(m, name == 'pine')
    elif name in ('farmer', 'womanB', 'watchman', 'carrier_pottery'):
        put(m, dress, name=name)
    elif name == 'oxcart':
        put(m, cart, p=0)
    elif name in ('farmhouse', 'home2', 'kiln', 'food'):
        {'farmhouse': farmhouse, 'home2': home, 'kiln': kiln, 'food': food}[name](m)

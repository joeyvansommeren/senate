"""The press on the dry slope. Private models for vine_show.py, in tiles."""
import math
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from kit import S
from woodland import litter, spray
from mathutils import Vector
from people import body, put, walk
from work import stand

S.update({
    'dust': ('#b69974', '#96744e', 8, ''),
    'scree': ('#c4ab80', '#a28863', 10, ''),
    'dryfurrow': ('#93704e', '#725338', 9, ''),
    'russet': ('#c55135', '#923436', 12, ''),
    'madder': ('#a02f3d', '#702539', 11, ''),
    'fading': ('#b9a44f', '#98823f', 14, ''),
    'ochreleaf': ('#d4a557', '#ac823b', 11, ''),
    'rustleaf': ('#ae6f3a', '#8e5934', 9, ''),
    'blackgrape': ('#553965', '#422749', 7, ''),
    'bloom': ('#937499', '#765189', 9, ''),
    'juice': ('#9d283e', '#621e36', 8, ''),
})


def stones(m, x, y, r, z=.012):
    mat = m.r.choice(('rock', 'stone2', 'rockD', 'stone', 'cut'))
    m.dome(x, y, z, r, mat, m.r.uniform(.33, .85), 5)


def hillside(m, stage, variant):
    """A strip of turned earth around the roots. Loose stones spill into the lane."""
    m.r.seed(295 + 87 * variant)
    between = m.r.uniform
    # The grower turns the stones into a low retaining lip. Keep the two
    # rows of root holes and the picking lane clear.
    for i in range(5):
        x = -.385+.071*i if variant else .041+.074*i
        y = (.205 if variant else -.196) + math.sin(i*3)*.031
        m.prism([(x-.04,y), (x-.012,y-.037), (x+.054,y-.023),
                 (x+.066,y+.013), (x,y+.043)], .008, .05+.016*(i%3),
                ('scree','stone2','dust')[i%3])
    prev = None
    for i in range(17):
        x = (i - 8) * .068
        wave = .036 * math.sin(x * 8 + variant * 3)
        section = [(x, y + wave + between(-wiggle, wiggle), h) for y, h, wiggle in (
            (-.485, .002, .114), (-.27, .006, .063), (-.145, .012, .04),
            (-.08, .03, .03), (.104, .028, .037), (.20, .009, .032),
            (.30, .005, .045), (.48, .002, .113))]
        if prev:
            for j, mat in enumerate(('scree', 'dust', 'dryfurrow', 'dust', 'dryfurrow', 'dust', 'scree')):
                m.add([prev[j], section[j], section[j+1], prev[j+1]], [(0, 1, 2, 3)], mat)
        prev = section
    for _ in range(17):
        x, y = between(-.5, .5), between(-.43, .43)
        for k in range(m.r.randint(1, 4)):
            stones(m, x + between(-.067, .055), y + between(-.05, .05),
                   between(.013, .043) if not k else between(.008, .024), .017 if abs(y) < .20 else .006)
    # Windrows of last year's pruning stay along the raised strip.
    for sign in (-1, 1):
        x, y = sign*(.21-.1*variant), sign*.16
        litter(m, x, y, .115, variant+sign*7, ('dust', 'dryBlade', 'woodL'), .026, 8)
        spray(m, x-.042, y, .022, .064, ('dryStem', 'oliveA', 'straw'), sign, 5)
    for x, y in ((-.36, .34), (.21, -.38)) if variant else ((.33, .28),):
        for i in range(6):
            m.rod((x, y, .004), (x + between(-.065, .065), y + between(-.04, .04),
                                  between(.032, .094)), .009, .001, m.r.choice(('oliveA', 'dryStem', 'straw')), 4)


def leaf(m, p, a, tilt, size, colour):
    # Folded, five lobes. The point of the leaf hangs away from the stem.
    along = Vector((math.cos(a)*math.cos(tilt), math.sin(a)*math.cos(tilt), math.sin(tilt)))
    across = Vector((-math.sin(a), math.cos(a), 0))
    up = along.cross(across)
    rim = [(-.38, 0), (-.47, -.44), (-.05, -.32), (.18, -.56),
           (.25, -.25), (.68, 0), (.25, .25), (.18, .56), (-.05, .32), (-.47, .44)]
    points = [p + size * (along*x + across*y + up*abs(y)*.49) for x, y in rim]
    m.add([p, *points], [(0, i+1, 1+(i+1) % len(rim)) for i in range(len(rim))], colour)


def bunch(m, x, y, z, k=1):
    m.rod((x, y, z+.062*k), (x, y, z-.036*k), .009*k, None, 'wood', 5)
    for i, (n, r) in enumerate(((5, .038), (4, .029), (3, .019), (1, 0))):
        for j in range(n):
            a = math.tau*j/n + i*1.1
            m.ball(x+k*r*math.cos(a), y+k*r*math.sin(a), z-i*.033*k, .024*k, 'blackgrape', 1.08, 7)


def runner(m, green, variant):
    # One continuous cane, sagging between the two ties. Both ends meet the next tile.
    for j in range(16):
        x = j/15 - .5
        wave = math.sin(math.tau*x)
        p = Vector((x, .045*wave*(1-2*variant), .45+.043*wave**2-.024*wave))
        if j:
            m.rod(previous, p, .014, .012, 'wood', 5)
        previous = p
        for s in (-1, 1):
            colour = 'leafA' if green else 'fading' if 4 < j < 11 and variant else 'oliveA'
            leaf(m, p + Vector((0, s*m.r.uniform(.018, .071), m.r.uniform(-.031, .047))),
                 s*m.r.uniform(.4, 2.4), m.r.uniform(-.72, .12), m.r.uniform(.09, .146), colour)


def crown(m, p, colours, size):
    m.ball(*p, size*.64, colours[0], .72, 8)
    for i in range(22):
        a = i*2.4
        t = m.r.uniform(-.58, 1.36)
        centre = p + size * Vector((math.cos(a)*math.cos(t), math.sin(a)*math.cos(t), .73*math.sin(t)))
        leaf(m, centre, a, t-.67, m.r.uniform(.075, .13),
             m.r.choice(colours[1:] if t > .14 else colours[:2]))


def vine(m, stage, variant):
    """Two stools, trained along one cane. The stakes stay when the leaves fall."""
    spring, green, vintage, winter = (stage == k for k in (1, 2, 3, 4))
    m.r.seed(3721 + variant)
    if green or vintage:
        runner(m, green, variant)
    for i in range(2):
        sign = 1 if i != variant else -1
        x = (-.245, .241)[i] + (.046 if i else -.023) * variant
        y = sign*.047 + (.026 if variant else -.023)
        h = .61 + .042 * sign - .023 * variant
        stake = (x + .026*sign, y+.034, h)
        m.rod((x, y+.035, 0), stake, .023, .017, 'wood', 7)
        m.cyl(*stake, h+.014, .017, .015, 'cut', 6)
        root = (x-.084*sign, y-.018, 0)
        # Split stake, bound below the split, with the loose end hanging down.
        m.rod(stake, (stake[0]+.018*sign, stake[1], h+.052), .012, .002, 'woodL', 5)
        m.cyl(stake[0], stake[1], h-.074, h-.046, .022, None, 'rope', 7)
        m.rod((stake[0], stake[1], h-.069), (x+.055*sign, y-.006, h-.135),
              .009, .005, 'ropeD', 4)
        # A replacement stake has a peeled face and a fresh willow binding.
        if i == variant:
            m.rod((x+.014*sign, y+.019, h*.57), (stake[0], stake[1]-.016, h-.031),
                  .009, .004, 'cut', 4)
            for j in range(2):
                m.cyl(stake[0]-.007*sign, stake[1], h-.163+.038*j, h-.145+.038*j,
                      .028, None, 'dryStem', 8)
        if winter:
            litter(m, x, y, .164, i+67, ('rustleaf', 'fading', 'ochreleaf'), .044, 8)
        if spring:
            tip = (x+.014*sign, y-.024, .246+.042*i)
            m.rod(root, tip, .015, .009, 'bark', 5)
            for j in range(6):
                leaf(m, Vector(tip) + Vector((.043*math.cos(2*j), .046*math.sin(2*j), -.026*j)),
                     2*j, .42, .107, ('sproutL', 'leafB', 'sprout')[j%3])
            m.rod((x-.043*sign, y-.02, .131), (x, y+.055, .126), .013, None, 'rope', 5)
            continue
        fork = (x+.008, y-.022, .333+.036*sign-.014*variant)
        trunk = [root, (x-.025*sign, y-.043, .115), (x-.073*sign, y-.028, .232), fork]
        for j in range(3):
            m.rod(trunk[j], trunk[j+1], .038-.004*j, .035-.004*j, 'woodD', 7)
        m.rod((x-.037, y-.04, .28), (x+.036, y+.045, .271), .016, None, 'rope', 6)
        for s in (-1, 1):
            joint = (x+s*.093, y-.02, fork[2]+.057)
            tip = (x+s*(.244 if s==sign else .197), y+.007, joint[2]+.018*s)
            m.rod(fork, joint, .026, .019, 'bark', 6)
            m.rod(joint, tip, .019, .011, 'woodD', 6)
            shoot = (tip[0]-.042*s, y-.028, tip[2]+(.065 if s==sign else .128))
            m.rod(tip, shoot, .013, .008, 'wood', 5)
            if winter:
                m.rod(shoot, (shoot[0]-.008*s, shoot[1], shoot[2]+.012), .009, .007, 'cut', 5)
            elif s == sign:
                last = shoot
                for j in range(1, 8):
                    a = j*.77
                    curl = (shoot[0]+s*(.047*math.sin(a)+.008*j), y-.028-.009*j,
                            shoot[2]+.037*(1-math.cos(a)))
                    m.rod(last, curl, .007, .005, 'sproutL' if green else 'woodL', 4)
                    last = curl
            m.rod(joint, (joint[0]+s*.035, y+.022, joint[2]+.103), .014, .008, 'bark', 5)
        if winter:
            continue
        m.r.seed(283 + variant*9 + i)
        for j, (u, v, dz, r) in enumerate(((-.167, .008, .023, .085), (-.063, -.018, .095, .108),
                                           (.04, .034, .054, .115), (.15, 0, .068, .089),
                                           (.077, -.014, .151, .061))):
            colours = (('leafB', 'leafA', 'sproutL') if green else
                       ('oliveB', 'fading', 'ochreleaf') if i == variant and j in (1, 2+variant) else
                       ('oliveB', 'oliveA', 'leafC') if j < 3-variant else ('oliveB', 'leafC', 'fading'))
            crown(m, Vector((x+u*sign, y+v, fork[2]+.056+dz)), colours, r*(1 if i else .91))
        # One runner reaches beyond the stake. Its tip breaks the line of the row.
        a = (x + .092*sign, y, fork[2]+.145)
        b = (x + .167*sign, y+.038, h+.036)
        m.rod(a, b, .012, .006, 'bark', 5)
        for k in range(3):
            leaf(m, Vector(b) + Vector((k*.022*sign, -.016*k, -.024*k)),
                 k*2+sign, .15, .112, 'sproutL' if green else ('fading' if variant else 'leafC'))
        if vintage:
            if i == variant:
                for k, colour in enumerate(('rustleaf', 'rustleaf', 'wine', 'rustleaf')):
                    leaf(m, Vector((x-.107+.033*k, y-.118, fork[2]+.195)), -1.5+k, -.53, .13, colour)
            if i or variant:
                bunch(m, x-.113*sign, y-.128*sign, fork[2]+.023, .63)


def hamper(m, x, y, z, full, k=1):
    m.turn(x, y, z, [(.075*k, 0), (.117*k, .135*k), (.101*k, .135*k),
                     (.083*k, .065*k)], 'cane', 12)
    for h in (.02, .087, .13):
        m.cyl(x, y, z+h*k, z+(h+.012)*k, (.082+h*.311)*k, None,
              'straw2' if h > .1 else 'wood', 12)
    if full:
        m.dome(x, y, z+.123*k, .101*k, 'blackgrape', .65, 12)
        for j in range(17):
            t = math.sqrt(j/17)
            m.ball(x+.089*k*t*math.sin(2.4*j), y+.089*k*t*math.cos(2.4*j),
                   z+(.189-.046*t*t)*k, .024*k, 'bloom' if j % 3 == 2 else 'blackgrape', 1, 6)
        leaf(m, Vector((x+.08*k, y, z+.174*k)), .3, -.48, .091*k, 'russet')


def picker(m, p):
    pose = stand((-.059, -.206, .275), (.04, -.195, .324), .46, .22, nod=.42)
    body(m, pose, tunic='blue', hem='white', head='hat', skin='skinD')
    hamper(m, .148, -.041, 0, True, 1.05)


def gleaner(m, p):
    pose = stand((-.085, -.177, .215), (.081, -.201, .254), .65, -.19, nod=.51)
    body(m, pose, tunic='white', hem='band', head='bun', belt='wine', long=True)
    hamper(m, -.163, .01, 0, False)


def bearer(m, p):
    # A long step and a low basket leave the face clear on the way home.
    m.at(rot=.52)
    pose = walk(.337, .09)
    pose.update(lean=.084, hands=[(-.096, -.136, .214), (.096, -.134, .214)])
    body(m, pose, tunic='white', hem='blue', belt='leather', head='cap')
    hamper(m, .004, -.161, .144, True, .91)


def tread(m, first):
    # The outer foot is raised. Both hands take the same hanging rope.
    feet = [(-.064, -.094, .117), (.051, .028, 0)]
    if not first:
        feet = [(-x, y, z) for x, y, z in reversed(feet)]
    h = .435 if first else .411
    pose = stand((-.024, -.114, h), (-.015, -.113, h-.076), .105, hip=(0, 0, .174), feet=feet, nod=.27)
    hands = body(m, pose, tunic='white' if first else 'yellow', hem='wine' if first else 'white',
                 head='bun' if first else 'white', skin='skinD' if first else 'skin')
    # Both loops hang from the beam at y = -.066, above the vat.
    m.rod((0, .044 if first else -.125, .731), hands['left'], .016, None, 'thatchD', 6)
    m.rod(hands['left'], hands['right'], .011, None, 'rope', 6)
    m.rod(hands['right'], (.016, -.135, .227), .011, None, 'rope', 6)
    m.ball(.016, -.135, .227, .018, 'rope')


def jar(m, x, y, shut, colour='clay', sunk=False):
    # The whole belly is below ground. A wide mouth, a rolled lip and a pale lid.
    m.cyl(x, y, .014, .027, .242, .231, 'dryfurrow', 19)
    z = -.094 if sunk else .018
    m.turn(x, y, z, [(.214, 0), (.213, .058), (.195, .108), (.163, .145),
                     (.112, .174), (.106, .198), (.125, .206), (.123, .231),
                     (.09, .231), (.083, .18)], colour, 19)
    m.cyl(x, y, z+.186, z+.194, .092, None, 'hole', 17)
    if shut:
        m.turn(x, y, z+.224, [(.146, 0), (.142, .027), (.062, .046),
                              (.034, .047), (.035, .073)], 'tileD', 16)
        m.rod((x-.115, y, z+.257), (x+.115, y, z+.257), .012, None, 'rope', 6)


def donkey(m):
    # Resting, with no shafts or cart. The ears tip in different directions.
    m.rod((0, -.178, .316), (0, .17, .323), .111, .126, 'fur', 12)
    for y in (-.162, .169):
        m.ball(0, y, .322, .124, 'fur', .98)
        for s in (-1, 1):
            knee = (.066*s, y+.024*s, .143)
            hoof = (.073*s, y+.047*s, .045)
            m.rod((.06*s, y, .31), knee, .043, .025, 'fur', 7)
            m.rod(knee, hoof, .025, .017, 'furL', 7)
            m.cyl(hoof[0], hoof[1], .016, .058, .028, .021, 'soot', 7)
    m.rod((0, -.17, .34), (0, -.304, .491), .09, .064, 'fur', 10)
    m.rod((0, -.21, .412), (0, -.299, .548), .024, .015, 'soot', 6)
    m.rod((0, -.321, .502), (.005, -.464, .405), .076, .049, 'fur', 9)
    m.ball(.005, -.464, .405, .055, 'furL', .87)
    for s in (-1, 1):
        m.rod((s*.032, -.308, .539), (s*.084, -.288+s*.039, .681), .024, .007, 'fur', 7)
        m.ball(s*.06, -.373, .506, .013, 'dark', 1, 6)
        m.rod((s*.064, -.308, .534), (s*.053, -.449, .411), .009, None, 'leather', 6)
    m.rod((0, .27, .366), (.018, .327, .131), .013, .023, 'soot', 6)
    for y, cloth in ((-.105, 'wine'), (-.068, 'wheatL'), (-.037, 'wine'), (.008, 'wine'),
                     (.053, 'wine'), (.097, 'wheatL'), (.136, 'wine')):
        m.rod((0, y, .32), (0, y+.044, .32), .132, None, cloth, 12)


def shade_roof(m):
    # The same reeds stay in place when the vat fills with grapes.
    m.r.seed(712)
    for x in (-1.30, .143):
        for y in (-.271 if x < 0 else -.183, .595):
            m.pole(x, y, 1.475+.129*y, .033, 'woodD')
            m.cyl(x, y, 0, .113, .065, None, 'stone2', 7)
            m.rod((x, y, 1.188+.129*y), (x+(.17 if x<0 else -.17), y, 1.405+.129*y),
                  .019, None, 'wood', 6)
        m.rod((x, -.36, 1.396), (x, .67, 1.545), .034, None, 'woodD', 7)
    for y in (-.303, -.066, .596):
        m.rod((-1.37, y, 1.445+.145*y), (.177, y, 1.445+.145*y), .033, None, 'wood', 8)
    for i in range(39):
        x = -1.383 + i*.04
        lo = -.371 + m.r.uniform(-.027, .026)
        m.rod((x, lo, 1.432), (x, .669, 1.585), .027, None, m.r.choice(('straw', 'thatch', 'thatch', 'thatch')), 6)
    for y in (-.30, -.235, .14, .527, .592):
        m.rod((-1.408, y, 1.515+.147*y), (.171, y, 1.515+.147*y), .019, None,
              'woodL' if y == .14 else 'band', 6)


def vat(m, harvest, cold):
    m.box(-1.272, -.372, .01, .081, .552, .234, 'stone')
    m.box(-1.251, -.353, .226, .073, .538, .247, 'juice' if harvest else 'pave')
    for x, y, a, b in ((-1.28, -.379, .093, -.293), (-1.28, .469, .093, .56),
                       (-1.274, -.29, -1.19, .467), (.001, -.292, .087, .467)):
        m.box(x, y, .221, a, b, .341, 'stone2')
        m.box(x-.006, y-.006, .339, a+.006, b+.006, .372, 'trim')
    for j in range(3):
        m.box(-1.161, -.754+j*.123, .016, -.761, -.618+j*.123, .098+j*.084, 'stone')
    # A cut spout carries the juice down to the one low jar.
    jar(m, .486, -.293, cold, 'samian', True)
    for y in (-.274, -.171):
        m.rod((.059, y, .246), (.46, y-.069, .196), .022, None, 'trim', 6)
    m.rod((.054, -.222, .219), (.46, -.291, .169), .061, None, 'wood', 6)
    if harvest:
        m.rod((.062, -.222, .253), (.46, -.291, .203), .034, None, 'juice', 7)
        m.rod((.46, -.291, .203), (.481, -.291, .094), .018, None, 'juice', 6)
        for i in range(96):
            m.ball(m.r.uniform(-1.17, -.042), m.r.uniform(-.272, .441), .246,
                   m.r.uniform(.018, .042), m.r.choice(('blackgrape', 'juice', 'madder')), .7, 5)
        for first, x, y in ((True, -.948, -.114), (False, -.418, .07)):
            put(m, tread, x, y, .249, .59, first=first)
    shade_roof(m)


def cellar(m, cold):
    wall = (.23, .42, 1.325, 1.327)
    m.box(*wall[:2], 0, *wall[2:], .841, 'cream')
    m.box(.22, .41, 0, 1.333, 1.333, .137, 'stone')
    m.box(.222, .408, .14, 1.335, 1.338, .229, 'band')
    m.box(.19, .38, .788, 1.36, 1.367, .855, 'woodD')
    m.hip(*wall, .864, .285)
    m.door(wall, 'f', .388, .34, .584, 'wood' if cold else 'hole', 'woodD')
    for side, u in (('f', .846), ('b', .312), ('b', .799), ('r', .45), ('l', .481)):
        m.window(wall, side, u, .429, .173, .219, 'woodL', 'wood')
        if cold:
            m.on(wall, side, u-.093, u+.093, .43, .655, .007, .03, 'wood')
    for u in (.31, .46, .61):
        m.on(wall, 'r', u-.043, u+.043, .689, .757, 0, .012, 'dark')
    m.cyl(.859, 1.039, .945, 1.216, .083, .067, 'clay', 10)
    m.cyl(.859, 1.039, 1.202, 1.247, .086, None, 'tileC', 9)
    m.cyl(.859, 1.039, 1.247, 1.25, .055, None, 'dark', 10)
    if cold:
        for i in range(12):
            q = i/12
            m.ball(.859+.42*q+.035*math.cos(12*q), 1.04+.04*math.sin(11*q),
                   1.27+.669*q, .033+.05*math.sin(math.pi*q), 'woolD' if i < 4 else 'wool', 1.18, 8)


def press(m, stage, variant):
    harvest, cold = stage == 2, stage == 3
    m.r.seed(147)
    m.ground(3, 'dust', .097, inset=.012)
    for _ in range(116):
        x, y = m.r.uniform(-1.43, 1.43), m.r.uniform(-1.43, 1.43)
        m.dome(x, y, .011, m.r.uniform(.022, .069), m.r.choice(('scree', 'earth', 'dust')), .18, 6)
    m.lowwall((-1.392, 1.37), (.097, 1.37), .207, 'stone')
    m.lowwall((-1.39, .648), (-1.39, 1.37), .213, 'stone')
    m.logs(-1.297, .879, -.641, 5, 3, .037, z=.016)
    m.ladder((-.294, 1.288, .01), (-.294, .719, 1.255), .107, 9)
    cellar(m, cold)
    vat(m, harvest, cold)
    for i, x in enumerate((-.264, .221, .715, 1.201)):
        jar(m, x, -1.167, cold, 'clay' if i != 2 else 'samian')
    for x, y, k in ((-1.18, -.945, 1.38), (-.806, -1.054, 1.27), (-.94, -1.285, 1.04)):
        hamper(m, x, y, .02, harvest, k)
    if harvest:
        from animals import dove
        # The first visitor to the baskets has come down from the roof.
        put(m, dove, -.59, -.848, .024, -.895, p=.25)
        for x, y in ((-.682, -.935), (-.711, -.879), (-.617, -.979), (-.707, -.963)):
            m.ball(x, y, .039, .026, 'blackgrape')
    m.pole(.735, -.778, .411, .032, 'wood')
    if not cold:
        m.at(1.194, -.083, 0, -.468)
        donkey(m)
        m.at()
        m.rod((1.038, -.5, .41), (.884, -.652, .268), .012, None, 'rope', 6)
        m.rod((.884, -.652, .268), (.735, -.778, .391), .012, None, 'rope', 6)
    m.box(.953, .282, .306, 1.308, .415, .341, 'woodL')
    m.jar(1.026, .344, .341, 1.16, 'samian')
    m.jar(1.162, .333, .341, .83, 'tileD')
    m.jar(.157, .993, .02, 1.65)
    m.jar(-.057, 1.13, .02, 1.37, 'samian')
    m.bush(-1.304, -1.272, .12)
    m.bush(1.337, 1.304, .112)


MODELS = {
    'winerow': (vine, 1, (1, 2, 3, 4), 2),
    'winehill': (hillside, 1, (1,), 2),
    'winepress': (press, 3, (1, 2, 3), 1),
}


if __name__ == '__main__':
    import models
    import figures

    if Path(sys.argv[sys.argv.index('--')+1]).resolve().is_relative_to(HERE.parent):
        raise ValueError('Keep the proof outside the game.')
    # Keep the light on the same side of the screen when the map turns.
    models.ALL = MODELS
    models.NO_SHADE = {'winehill'}
    models.sides = lambda name: range(4)
    figures.FIGURES = {'vintager': picker, 'gleaner': gleaner, 'grapebearer': bearer}
    figures.FRAMES = {name: 1 for name in figures.FIGURES}
    runpy.run_path(str(HERE/'render.py'), run_name='__main__')

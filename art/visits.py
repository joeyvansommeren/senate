"""The visitors and the things they leave. Private cast for visit_show.py.

Blender loads this file before the usual render.py. The main game's model
table, palette and sheets need no changes. Like people.py, faces point to -y.
"""
import math
import runpy
import sys
from pathlib import Path

ART = Path(__file__).resolve().parent
sys.path.insert(0, str(ART))

# The wolf, the snake and the sail need room for their full cast shadows.
# The same private size table must be in force at render and pack time.
import sizes
sizes.BOXES['tallship'] = (400, 276, 92)
sizes.KINDS.update(silverwolf='cart', viper='cart', coaster='tallship')
if sys.argv[1:2] == ['pack']:
    sys.argv.pop(1)
    runpy.run_path(str(ART / 'pack.py'), run_name='__main__')
    sys.exit()

import models  # first, as in render.py: pit.py asks for the tables of both
import boats
import figures
from kit import S
from people import body, put, walk
from work import stand
from sizes import HEAD, TALL

S.update({
    'adder': ('#57482a', '#382e1b', 22, ''),
    'scale': ('#b08c3e', '#85672c', 26, ''),
    'wolfB': ('#48423a', '#3d3831', 14, ''),
    'wolfC': ('#726a5e', '#665f54', 14, ''),
    'wolfD': ('#2f2b26', '#282420', 14, ''),
    'wolfP': ('#f0ead9', '#ddd6c4', 14, ''),
    'silver': ('#f4f3e7', '#c4c6c1', 18, ''),
    'wick': ('#fff3b7', '#ffdb69', 8, 'glow'),
})


def cord(m, points, r, colour):
    for a, b in zip(points, points[1:]):
        m.rod(a, b, r, None, colour, 7)
    for pt in points[1:-1]:
        m.ball(*pt, r, colour, 1, 7)


# Arretium. A warm stripe runs along each flank. The last bend follows
# the first under the sill. The vanishing point is the head's anchor.
# The thickness of the snake. Her path and her length do not depend on it.
SLIM = 2 / 3
def snake(m, p):
    i = round(p * 4)
    length = (1, 1, .77, .35)[i]
    lift = (.055, .146, .012, 0)[i]
    phase = (.8, 2.45, 4.1, 5.7)[i]
    spine = []
    for j in range(65):
        t = j / 64
        r = SLIM * .047 * min(1, .095 + t * 3.4, .66 + 3 * (1 - t))
        x = .135 * math.sin(t * 10.9 + phase) * min(1, t * 5 + .13, (1 - t) * 7 + .25)
        y = (.5 * length - t) * 1.09 - .68 * x
        z = r * .88 + lift * max(0, (t - .76) / .24) ** 1.5
        if t <= length + .001:
            spine.append((x, y, z, r))
    def stripe(q, side):
        x, y, z, r = q
        return x + side * r * .55, y, z + .72 * r

    for j, (a, b) in enumerate(zip(spine, spine[1:])):
        m.rod(a[:3], b[:3], a[3], b[3], 'adder', 10)
        m.ball(*b, 'adder', .96)
        # Scales catch the sun at different angles along the back.
        for side in (-1, 1):
            m.rod(stripe(a, side), stripe(b, side), a[3] * .36, b[3] * .36,
                  'scale', 6)
    if i < 2:
        x, y, z, r = spine[-1]
        m.rod((x, y, z), (x, y - .066, z + .017), r, SLIM * .046, 'adder')
        # The broad cheek and the narrowing snout break the line of the neck.
        m.rod((x, y - .043, z + .015), (x, y - .076, z + .017), SLIM*.049, SLIM*.063, 'adder', 9)
        m.rod((x, y - .076, z + .017), (x, y - .13, z + .008), SLIM*.063, SLIM*.024, 'adder', 9)
        m.rod((x, y - .066, z + SLIM*.075), (x, y - .113, z + SLIM*.046), .014, .009, 'scale', 6)
        m.rod((x, y - .061, z - SLIM * .006), (x, y - .12, z - SLIM * .005), SLIM * .019, SLIM * .011, 'scale')
        for s in (-1, 1):
            m.ball(x + s * SLIM * .039, y - .085, z + .017 + SLIM * .02, .014, 'dark')


def mouse(m, p):
    m.at(rot=-.5)
    m.ball(0, .022, .041, .044, 'face', .93)
    m.rod((0, .019, .042), (0, -.048, .038), .04, .032, 'face', 9)
    m.rod((0, -.047, .038), (0, -.099, .024), .033, .011, 'face', 9)
    m.ball(0, -.101, .025, .009, 'snout', .83)
    for s in (-1, 1):
        m.ball(s*.03, -.036, .065, .022, 'hair')
        m.ball(s*.032, -.049, .066, .014, 'snout')
        m.ball(s*.022, -.068, .046, .01, 'dark')
        for y in (-.039, .035):
            m.rod((s*.02, y, .026), (s*.034, y-.014, .009), .013, .008, 'face', 6)
            m.rod((s*.034, y-.014, .009), (s*.034, y-.035, .006), .009, .006, 'snout', 6)
    tail = [(0,.048,.03),(.03,.094,.011),(.018,.138,.007),(-.035,.162,.005)]
    for j,(a,b) in enumerate(zip(tail,tail[1:])):
        m.rod(a, b, .011-.002*j, .009-.002*j, 'woodD', 6)


def keeper(m, p):
    # One knee down, the heel drawn up behind him. The painted rim is
    # wider than his wrists so that it clears both hands at game scale.
    if p == 0:
        pose = walk(0, arms='front')
        y, z = -.127, .241
    else:
        pose = stand((-.068, -.169, .131), (.068, -.169, .131), .39,
                     hip=(0, .017, .091), feet=((-.05, .122, 0), (.05, -.13, 0)),
                     nod=.56, pitch=(1.03, 0))
        y, z = -.198, .107
    body(m, pose, tunic='white', hair='hairG', beard=True, hem='wine', belt='wine')
    basin(m, 0, y, z)


def basin(m, x, y, z):
    m.turn(x, y, z, [(.037, 0), (.087, .04), (.092, .053), (.08, .056),
                     (.069, .037)], 'samian')
    m.cyl(x, y, z + .042, z + .054, .091, None, 'yellow')
    m.cyl(x, y, z + .054, z + .056, .073, None, 'flour')


def held(m, p):
    def child(q):
        pose = walk(.12 if not p else 0)
        pose.update(lean=.29, nod=.42)
        pose['hands'][0] = (-.075, -.16, .276)
        body(q, pose, actor='ward', tunic='yellow', hem='wine', hair='hairR')
    put(m, child, -.108, -.123 if p else -.19, k=.66)
    pose = stand((-.13, -.124, .225), (.004, -.124, .21), .12,
                 feet=((-.036, -.045, 0), (.056, .08, 0)), nod=.5)
    if not p:
        pose['hands'] = [(-.096, -.052, .207), (.08, -.02, .183)]
    body(m, pose, tunic='wine', long=True, mantle='cream', head='bun', hem='ochre')
    if p:
        m.rod((-.132, -.139, .211), (-.018, -.151, .21), .015, .014, 'skin')


def watch(m, p):
    pose = stand((-.092, -.034, .185), (.079, -.062, .216), .07, nod=.44)
    if p:
        pose = stand((-.075, -.115, .318), (.101, -.057, .228), -.145,
                     feet=((-.05, -.1, 0), (.048, .088, 0)), hip=(0, .017, .161), nod=.36)
    body(m, pose, tunic='blue', hem='white', hair='hairR')


def mason(m, p):
    pose = stand((-.05, -.13, .12), (.048, -.224, .076), .98,
                 hip=(0, 0, .079), feet=((-.05, -.116, 0), (.05, .134, 0)),
                 nod=.89, pitch=(0, 1.12))
    grip = body(m, pose, tunic='green', belt='umber', hair='hairR', beard=True)
    m.ball(*grip['right'], .03, 'clay')
    m.ball(-.109, -.151, .029, .061, 'samian', .61 / TALL)


def seam(m, p):
    if not p:
        m.box(-.124, -.022, 0, .124, .02, .093, 'dark')
        m.rod((-.12, -.02, .1), (.12, -.02, .092), .012, None, 'woodD')
    else:
        for i in range(10):
            x = -.135 + i * .03
            m.ball(x, -.01, .041, .048, 'clay' if i % 4 else 'samian', 1 + .26 * math.cos(i))
            m.ball(x, -.032, .065, .027, 'bankL', .52)
        for x in (-.109, .084):
            m.ball(x, -.082, .01, .026, 'samian', .65)


def skin(m, p):
    m.rod((0, .028, .451), (0, -.139, .477), .018, .027, 'woodD')
    # Both sides of the fold catch the light. The long end curls away
    # from the wall, the short one shows the dark hollow at the mouth.
    for side, n in ((-1, 21), (1, 33)):
        last = (0, -.077, .502)
        for i in range(n):
            t = i / n
            tip = max(0, (t - .78) * 5)
            pt = (side * (.079 + .042 * math.sin(t * 7 + side)) * min(1, .2 + i * .17),
                  -.076 + .02 * math.cos(t * 12) - tip * .084,
                  .497 - .014 * i + .063 * tip ** 2)
            r = .035 - (.016 * t if side == 1 else .005 * math.sin(t * 3))
            m.rod(last, pt, r, r, 'wheatL' if i % 5 == 3 else 'marble', 9)
            last = pt
        if side < 0:
            m.ball(*last, .041, 'white', .8)
            m.ball(last[0], last[1] - .031, last[2], .021, 'soot', .67)
    m.ball(0, -.141, .477, .028, 'cut')


# The lagoon. At rest and under load, the turns at the bitt stay put.
def mooring(m, p):
    m.turn(0, 0, 0, [(.075, 0), (.069, .214), (.086, .246), (.078, .278)], 'bark')
    m.cyl(0, 0, .276, .287, .074, None, 'cut')
    m.cyl(0, 0, .022, .054, .08, None, 'iron')
    if not p:
        return
    for z in (.115, .151, .188):
        loop = [(.079 * math.cos(j * math.pi / 8), .079 * math.sin(j * math.pi / 8),
                 z + .009 * math.sin(j * math.pi / 4)) for j in range(17)]
        cord(m, loop, .019, 'straw2')
    cord(m, [(.013, -.09, .1), (.084, -.071, .196), (.13, -.097, .142),
             (.107, -.145, .092), (.066, -.109, .147), (.13, -.046, .159),
             (.17, -.076, .012), (.214, -.029, .012)], .018, 'straw')


def towline(m, p):
    # Ends are 48 pixels apart in projection, centred on the line.
    points = []
    for j in range(17):
        u = j / 16
        points.append((-.24 * (u - .5), -.68 * (u - .5),
                       .154 - .129 * u - (.104 if not p else .008) * math.sin(math.pi * u)))
    cord(m, points, .0165, 'straw2')
    for j in range(0, 16, 2):
        m.rod(points[j], points[j + 1], .017, .017, 'rope')


def stranger(m, p):
    def pull(q):
        pose = stand((-.027, -.142, .268), (.012, -.105, .229), -.31 if p else .04,
                     hip=(.019 if p else -.016, .03 if p else 0, .147 if p else .171),
                     feet=((-.079, -.064, 0), (.079, .062, 0)),
                     turn=-.12, nod=.22)
        grip = body(q, pose, tunic='marble', mantle='blue', hem='blue', beard=True,
                    belt='wine', hair='hairG', skin='skinD')
        # Remove the soles and straps fitted by body. Add toes at the
        # planted foot and wrap the line around both gripping hands.
        del q.p['woodD'], q.p['leather']
        for x, y, _ in pose['feet']:
            q.rod((x, y + .009, .013), (x, y - .053, .012), .015, .016, 'skinD')
        cord(q, [(-.016, -.224, .104), tuple(grip['left']), tuple(grip['right']),
                 (.065, -.064, .214), (.109, .039, .035), (.098, .11, .012)], .012, 'straw2')
        h = grip['head']
        for i in range(7):
            a = math.pi * i / 6
            q.ball(h.x + .039 * HEAD * math.cos(a), h.y + .041 * HEAD * math.sin(a),
                   h.z + .005, .021 * HEAD, 'silver', 1.23 / TALL)
    put(m, pull, k=1.28, wide=1.13, rot=-.255)


def wetfeet(m, p):
    for i, y in enumerate((.307, .146, -.044, -.214)):
        side = 1 if i % 2 else -1
        m.at(.042 * side, y, 0, side * .14)
        # Each print has a separate heel, ball and toe marks. A single
        # tiny sliver of reflected sky distinguishes water from pitch.
        m.ball(0, .012, .008, .033, 'ink', .3)
        m.rod((side * .011, .013, .008), (0, -.076, .008), .016, .027, 'ink')
        m.ball(0, -.077, .008, .044, 'ink', .31)
        for j in range(3):
            m.ball(side * (j - 1) * .029, -.143 + .009 * j, .009, .019 - .003 * j, 'ink', .67)
        m.rod((-.025, -.097, .02), (-.036, -.062, .021), .009, .008, 'foam')


def votive(m, p):
    m.turn(0, 0, 0, [(.098, 0), (.096, .026), (.08, .036), (.065, .109),
                     (.097, .117), (.097, .148)], 'stone2')
    m.turn(0, 0, .148, [(.045, 0), (.082, .039), (.065, .058), (.032, .062)], 'samian')
    m.rod((0, -.024, .189), (0, -.099, .212), .03, .025, 'clay')
    m.cyl(0, -.096, .216, .244, .013, None, 'char')
    m.rod((0, -.096, .231), (.007, -.092, .286), .028, .016, 'fire')
    m.rod((.007, -.092, .278), (.025, -.095, .338), .018, .003, 'fire')
    m.ball(.01, -.111, .258, .018, 'wick', 1.6)


def coaster(m, p):
    # A sail seen from the windward quarter. The yard is braced round
    # so both clews clear the water and the centre bellies out.
    boats.hull(m, boats.SHIP)
    boats.foam(m, boats.SHIP, 1, True)
    boats.ribs(m, (-.5, -.2, .1, .4), .235, .2)
    for i in range(8):
        m.jar((i % 3 - 1) * .143, .02 - .159 * (i // 3), .05, 1.3, 'samian')
    for s in (-1, 1):
        m.box(-.12, s * .59, .214, .12, s * .79, .233, 'woodL')
        m.rod((s * .146, .58, .36), (s * .33, .963, .03), .016, .012, 'wood')
        m.rod((s * .277, .851, .129), (s * .346, .995, .005), .034, .024, 'woodL')
    m.rod((0, .895, .28), (0, 1.023, .636), .036, .017, 'wood')
    m.rod((0, -.913, .26), (0, -.998, .544), .026, .016, 'wood')
    m.pole(0, 0, 2.384, .024, 'woodD')
    for y in (-.92, .92):
        m.rod((0, 0, 2.346), (0, y, .437), .008, None, 'rope')
    m.add([(0, 0, 2.384), (0, .29, 2.33), (0, 0, 2.288)], [(0, 1, 2)], 'wine')
    m.rod((-.66, .31, 2.212), (.66, -.31, 2.212), .023, .021, 'wood')
    def cloth(u, v):
        x = (u - .5) * 1.24
        wind = math.sin(math.pi * u) * math.sin(math.pi * (.06 + v * .86))
        return x, -.47 * x - .23 * wind, 2.206 - 1.28 * v + .088 * math.sin(math.pi * u) * v
    for i in range(15):
        for j in range(12):
            m.add([cloth((i + a) / 15, (j + b) / 12) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))],
                  [(0, 1, 2, 3)], 'sailR' if j in (1, 10) else 'sail')
    for u in (0, 1):
        m.rod(cloth(u, 1), ((u * 2 - 1) * .228, .42, .218), .009, None, 'rope')
    put(m, lambda q: body(q, walk(0, arms='front'), tunic='ochre', head='cap'), 0, .682, .236, k=1)


def spray(m, p):
    for i in range(18):
        x = m.r.uniform(-.255, .255)
        y = m.r.uniform(-.065, .055)
        h = m.r.uniform(.003, .127) * (1 - 2.8 * abs(x))
        m.ball(x, y, .01, .043, 'foam', .28)
        m.rod((x, y, 0), (x * 1.17, y - h * .72, h), .025, .007, 'foam')
        if i % 3 == 0:
            m.ball(x * 1.22, y - h * .87, h + .038, .012, 'gullW')


# A large wolf, 77 cm at the shoulder beside a man of 1.70 m: his back comes to the hip of our people, and his ears to their
# chest. The street is pale stone, so his back is dark, and the silver lies on his collar, his belly and his cheeks. Four
# pictures of a trot, in which the feet move in diagonal pairs, and one in which he stands and looks.
WOLF_LOOKS = 4
def wolf(m, p):
    from animals import wolf as draw_wolf
    draw_wolf(m, p)


def hound(m, p):
    from animals import dog
    put(m, dog, rot=.36, k=1, p=p, down=1)


def smith(m, p):
    from people import mallet
    pose = stand((-.018, -.08, .356), (.15, -.034, .232), .08, nod=-.32)
    grip = body(m, pose, tunic='soot', apron='leather', belt='dark', skin='skinL',
                beard=True, head='cap')
    m.rod((.018, -.068, .244), grip['left'], .051, .022, 'leather')
    mallet(m, grip['right'])


def forge(m, f, v):
    # Three states of the same low eave. Water darkens the tile channels,
    # leaving a narrow ridge of snow away from the heat of the beam.
    m.r.seed(41)
    r = (-.86, -.79, .86, .64)
    m.ground(2, 'pave', .036)
    m.box(*r[:2], 0, *r[2:], .777, 'cream')
    m.box(-.87, -.798, .006, .87, .65, .163, 'brickD')
    for x in (-.81, -.37, .165, .81):
        m.box(x - .032, -.84, 0, x + .032, -.778, .77, 'woodD')
    m.box(-.39, -.828, .573, .19, -.764, .635, 'wood')
    m.box(-.34, -.813, 0, .14, -.809, .578, 'dark')
    if f == 1:
        for i in range(6):
            x = -.34 + .08 * i
            m.box(x, -.818, .02, x + .074, -.811, .567, 'wood')
        for z in (.105, .452):
            m.box(-.336, -.831, z, .136, -.812, z + .032, 'woodD')
    else:
        for x in (-.63, .22):
            m.box(x, -.858, .022, x + .226, -.838, .572, 'wood')
            for z in (.1, .47):
                m.box(x, -.87, z, x + .222, -.855, z + .028, 'woodD')
    m.box(-.4, -.92, .01, .193, -.808, .049, 'stone2')
    m.window(r, 'r', .53, .29, .26, .28, 'wood')
    m.window(r, 'r', 1.13, .29, .2, .28, 'wood')
    m.box(-.9, -.859, .667, .9, -.78, .756, 'bark')
    for x in (-.82, -.51, -.18, .16, .5, .82):
        m.box(x, -.92, .71, x + .044, -.77, .77, 'wood')
    if f == 2:
        for j in range(12):
            x = -.278 + j * .043
            m.ball(x, -.855, .667, .038, 'flameA' if j % 3 else 'fire', .46 + .15 * (j % 4))
        m.box(-.174, -.861, .664, .123, -.818, .681, 'wick')
    if f == 3:
        m.tiles = ('tileB', 'soot', 'charL', 'tileB')
    m.gable(*r, .79, .367, 'x', 'lime', .1)
    for i in range(32):
        x = -.926 + i * .06
        m.ball(x, -.07, 1.201, .063, 'marble', .45)
        for j in range(int(1.7 + 1.5 * math.sin(i * .49) + 1.35 * math.cos(i * .28) + m.r.random() * 1.6)):
            y = -.13 - .058 * j
            m.ball(x, y, 1.193 + (y + .074) * .51, m.r.uniform(.047, .081), 'marble', .41)
        if f == 3 and abs(x) < .44:
            for j in range(3):
                y = -.45 - .15 * j
                m.rod((x, y, 1.2 + (y + .074) * .51), (x, y - .088, 1.156 + (y + .074) * .51),
                      .012, .006, 'steel' if (i + j) % 4 else 'foam')
    m.logs(.975, -.43, 1.14, 4, 3, .04)
    m.cyl(.61, -.9, 0, .17, .11, None, 'bark')
    m.box(.51, -.966, .176, .71, -.848, .224, 'iron')
    m.rod((.61, -.899, .218), (.8, -.899, .23), .059, .008, 'iron')


def snowdrift(m, p):
    for i in range(19):
        x = -.39 + i * .041
        for j in range(1 + int(.85 + math.cos(i * .39) + m.r.random())):
            r = m.r.uniform(.044, .093)
            m.ball(x, -.068 * j + .015 * math.sin(x * 13), .005, r, 'marble', .41 - .12 * j)
        m.ball(x, m.r.uniform(-.205, -.12), .004, .029, 'marble', .2)


def vapour(m, p):
    for i in range(18):
        t = i / 17
        x = .064 * math.sin(8 * t) + .137 * t * t
        r = .026 + .054 * math.sin(3 * t)
        m.ball(x, 0, t * .679, r, 'gullW', 1.31)
        m.ball(x + .072, -.03, t * .56, r * .8, 'marble', 1.08)


def cake(m, p):
    pose = walk(.135, .062, arms='front')
    pose['hands'] = [(-.079, -.123, .251), (.079, -.123, .251)]
    body(m, pose, tunic='cream', long=True, mantle='wine', head='veil', hem='wine')
    m.cyl(0, -.154, .253, .273, .128, None, 'marble')
    m.turn(0, -.158, .272, [(.101, 0), (.107, .042), (.085, .064), (.01, .066)], 'bread')
    for i in range(7):
        a = i * math.tau / 7
        m.ball(.067 * math.cos(a), -.158 + .067 * math.sin(a), .335,
               .021, 'wheatL', .52)
    m.ball(0, -.158, .344, .027, 'wine', .64)


FIGURES = {
    'silverwolf': (wolf, 5), 'hound': (hound, 1), 'smith': (smith, 1),
    'drift': (snowdrift, 1), 'vapour': (vapour, 1), 'hearthcake': (cake, 1),
    'coaster': (coaster, 1), 'mooring': (mooring, 2), 'towline': (towline, 2), 'stranger': (stranger, 2),
    'wetfeet': (wetfeet, 1), 'votive': (votive, 1), 'spray': (spray, 1),
    'masonseal': (mason, 1), 'viper': (snake, 4), 'fieldmouse': (mouse, 1), 'grainkeeper': (keeper, 2),
    'drawback': (held, 2), 'startled': (watch, 2), 'sill': (seam, 2),
    'castskin': (skin, 1), 'milk': (lambda m, p: basin(m, 0, 0, 0), 1),
}
UNLIT_FLOOR = {'sill', 'castskin', 'towline', 'wetfeet', 'spray', 'vapour', 'drift'}

if __name__ == '__main__':
    for name, (fn, count) in FIGURES.items():
        figures.FIGURES[name] = fn
        figures.FRAMES[name] = count
    models.ALL['smithy'] = (forge, 2, range(1, 4), 1)
    figures.NO_SHADE.update(UNLIT_FLOOR)
    runpy.run_path(str(ART / 'render.py'), run_name='__main__')

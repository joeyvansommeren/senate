"""A winter press. The grinding stone rolls around the pin in the centre of the basin."""
from math import cos, sin, tau

from animals import MILL, quadruped
from people import put
from kit import S

S.update({
    'oilglow': ('#eb9c41', '#c46031', 7, 'glow'),
    'warmwall': ('#a34e28', '#763921', 6, 'glow'),
    'wheelstone': ('#938b7c', '#716759', 9, ''),
    'sill': ('#d4c8ae', '#b0a387', 7, ''),
})


def oil_jar(m, x, y, z=.016, k=1):
    m.turn(x, y, z, [(r*k, h*k) for r, h in (
        (.064, 0), (.115, .063), (.133, .143), (.115, .213), (.059, .245),
        (.046, .254), (.047, .284), (.059, .29), (.059, .31))], 'clay', 15)
    for s in (-1, 1):
        a = (x+s*.119*k, y, z+.254*k)
        m.rod((x+s*.043*k, y, z+.269*k), a, .015, None, 'samian', 6)
        m.rod(a, (x+s*.109*k, y, z+.189*k), .015, None, 'samian', 6)
    m.cyl(x, y, z+.307*k, z+.34*k, .041*k, .048*k, 'woodD', 10)
    m.cyl(x, y, z+.337*k, z+.356*k, .052*k, .046*k, 'sack', 10)


def baskets(m, x, y, z, count, r):
    # The dark seam between each pair keeps the layers apart at one pixel.
    for i in range(count):
        q = z+i*.063
        a = x+.01*cos(i*2)
        m.turn(a, y, q, [(r*.84, 0), (r, .029), (r, .058), (r*.89, .061),
                         (r*.78, .044)], 'cane', 19)
        m.cyl(a, y, q+.036, q+.056, r+.004, None, 'straw2', 19)
        m.cyl(a, y, q+.055, q+.061, r*.82, None, 'thatchD', 19)


def house(m, hot):
    # Split the front wall at the door. The threshold lies deep in the two stone jambs.
    wall = (-1.35, .29, .55, 1.36)
    x0, y0, x1, y1 = wall
    for a, b in ((x0, -.794), (.019, x1)):
        m.box(a, y0, .011, b, y1, .973, 'lime')
        m.box(a-.012, y0-.013, .013, b+.012, y1+.011, .247, 'stone2')
        m.box(a-.014, y0-.016, .245, b+.014, y1+.014, .291, 'stone')
    m.box(-.80, .525, .012, .023, y1, .967, 'lime')
    m.box(-.81, .281, .754, .038, .56, .968, 'lime')
    m.box(-.889, .225, .698, .123, .49, .797, 'woodD')
    m.box(-.793, .505, .04, .023, .532, .708, 'warmwall' if hot else 'hole')
    if hot:
        m.box(-.748, .481, .065, -.204, .51, .27, 'oilglow')
        m.box(-.743, .468, .264, -.18, .49, .297, 'woodD')
        m.jar(-.652, .44, .298, 1.15, 'clay')
        m.jar(-.523, .44, .298, .92, 'woodD')
        m.rod((-.544, .318, .704), (-.544, .318, .494), .009, None, 'iron', 6)
        m.turn(-.544, .318, .466, [(.034, 0), (.082, .041), (.079, .055)], 'bronze', 12)
        m.ball(-.6, .318, .548, .027, 'fire', 1.65, 8)
    else:
        m.box(-.741, .476, .065, -.046, .499, .67, 'woodD')
    m.box(-.835, .127, .011, .07, .52, .064, 'sill')
    for s, x in ((-1, -.8), (1, .022)):
        m.box(x-.047, .238, .03, x+.047, .497, .707, 'stone')
        m.box(x-.06, .214, .648, x+.06, .493, .716, 'trim')
        for j in range(5):
            a = x+s*(.071+j*.074)
            m.box(a, .217, .054, a+s*.072, .255, .676, 'wood' if j%3 else 'woodL')
        for h in (.172, .542):
            m.box(x+s*.068, .201, h, x+s*.437, .228, h+.036, 'woodD')
    # A row of vessels is just visible against the light.
    for i in range(2):
        oil_jar(m, -.365+.206*i, .372, .065, .74 if i else .56)
    for side in ('r', 'l'):
        for u in (.28, .53, .78):
            m.window(wall, side, u, .593, .096, .214, sill='stone')
        m.on(wall, side, .438, .634, .994, 1.101, -.013, .017, 'woodD')
    for u in (.33, 1.12, 1.55):
        m.window(wall, 'b', u, .57, .197, .228, 'wood', 'stone')
    for side, length in (('b', 1.9), ('l', 1.07), ('r', 1.07)):
        m.on(wall, side, 0, length, .29, .385, .004, .016, 'ochre')
        m.on(wall, side, 0, length, .385, .408, .004, .018, 'band')
    m.box(x0-.044, y0-.047, .902, x1+.044, y1+.047, .97, 'woodD')
    m.tiles = ('tileA', 'tileB', 'tileB', 'tileC')
    m.gable(*wall, .973, .365, wall='lime', o=.092)
    for x in (x0-.058, x1+.058):
        for y in (.16, 1.49):
            m.rod((x, y, .886), (x, .826, 1.327), .032, None, 'tileC', 7)
    m.box(-1.177, .794, 1.153, -.932, 1.042, 1.504, 'brickD')
    m.box(-1.21, .768, 1.481, -.903, 1.069, 1.546, 'stone')
    m.box(-1.165, .81, 1.545, -.95, 1.02, 1.552, 'hole')


def ass(m, step):
    put(m, quadruped, y=-.171, k=MILL.height, stock=MILL, p=step, moves=True,
        coat='fur', dark='furL', blanket='wine')
    for y in (-.099, .063):
        m.rod((0, y, .322), (0, y+.018, .322), .134, None, 'woolD', 12)
    m.rod((-.154, -.026, .45), (.155, -.026, .45), .033, None, 'wood', 7)


CENTRE = (-.584, -.59)
STEPS = 32


def ring(m, x, y, z, profile, colour, count):
    # Unlike a closed jar, a rim has no end caps. A cap would cover the
    # olives and a second one would put the donkey track inside a solid.
    vertices = [(x+r*cos(i*tau/count), y+r*sin(i*tau/count), z+h)
                for r, h in profile for i in range(count)]
    faces = []
    for j in range(len(profile)-1):
        for i in range(count):
            a, b = j*count+i, j*count+(i+1)%count
            faces.append((a, b, b+count, a+count))
    m.add(vertices, faces, colour)


def mill(m, hot):
    m.at(*CENTRE)
    m.turn(0, 0, .014, [(.37, 0), (.397, .041), (.373, .115), (.416, .197),
                         (.412, .227), (.342, .229), (.31, .135)], 'stone', 28)
    m.cyl(0, 0, .151, .167, .334, None, 'oilpit' if hot else 'wheelstone', 28)
    ring(m, 0, 0, .22, [(.424, 0), (.415, .038), (.342, .038), (.337, 0)], 'sill', 30)
    m.at()


def axle(m, phase=None):
    # One round of the sweep rolls the dressed face of the stone once about its axle.
    cx, cy = CENTRE
    a = .31 if phase is None else -1.27-tau*phase
    m.at(cx, cy, 0, a)
    m.cyl(0, 0, .156, .644, .055, .048, 'woodD', 10)
    m.cyl(0, 0, .591, .62, .068, None, 'iron', 10)
    m.rod((-.302, 0, .398), (-.15, 0, .398), .226, None, 'wheelstone', 22)
    m.rod((-.151, 0, .398), (-.139, 0, .398), .205, None, 'stone', 22)
    for angle in (a, a+2.55):
        y, z = .15*cos(angle), .398+.15*sin(angle)
        m.rod((-.141, y, z), (-.132, y, z), .025, None, 'wheelstone', 6)
    m.rod((-.338, 0, .398), (.43, 0, .398), .052, None, 'wood', 9)
    m.rod((.382, 0, .396), (.796, 0, .493), .043, None, 'woodL', 8)
    if phase is not None:
        m.at(cx+.67*cos(a), cy+.67*sin(a), .017, a)
        ass(m, (.19+6*phase) % 1)
    m.at()


def lever(m):
    # The far end pivots in a fork. A sling holds a counterweight clear of the yard.
    x = .985
    for s in (-1, 1):
        u = x+s*.144
        m.box(u-.065, .95, .015, u+.065, 1.121, 1.046, 'woodD')
        m.box(u-.083, .929, .014, u+.083, 1.136, .202, 'stone2')
        m.rod((u, 1.031, .796), (u, .61, .059), .046, None, 'wood', 7)
    m.rod((.718, 1.019, .839), (1.267, 1.019, .839), .045, None, 'iron', 9)
    m.cyl(x, .337, .019, .197, .336, None, 'stone2', 18)
    m.cyl(x, .337, .197, .232, .36, None, 'sill', 18)
    baskets(m, x, .337, .232, 6, .222)
    m.box(.793, .143, .61, 1.181, .53, .677, 'wood')
    m.box(.92, .261, .672, 1.061, .404, .822, 'woodD')
    def timber(y0, y1, width, colour):
        ends = [(x+dx*width, y, .883-.046*y+dz*width) for y in (y0, y1)
                for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        m.add(ends, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2),
                     (2, 6, 7, 3), (3, 7, 4, 0)], colour)
    timber(-1.32, 1.283, .097, 'wood')
    timber(-1.333, -1.321, .086, 'cut')
    for y in (.815, -.614, -1.189):
        timber(y, y+.056, .106, 'woodD')
    for s in (-1, 1):
        m.rod((x+s*.099, -1.13, 1.045), (x+s*.208, -1.13, .235), .022, None, 'rope', 6)
        m.rod((x+s*.203, -1.13, .235), (x, -1.13, .104), .021, None, 'rope', 6)
    m.rod((x-.1, -1.13, 1.045), (x+.1, -1.13, 1.045), .022, None, 'rope', 6)
    m.turn(x, -1.13, .109, [(.158, 0), (.217, .056), (.217, .263), (.17, .324)], 'stone', 10)
    m.cyl(x, -1.13, .248, .284, .222, None, 'wheelstone', 10)
    baskets(m, 1.162, -.358, .016, 5, .206)
    baskets(m, .803, -.512, .016, 2, .17)


def workshop(m, hot):
    house(m, hot)
    mill(m, hot)
    lever(m)
    for x, y, k in ((.334, -1.165, 1.04), (.617, -1.241, .88), (.446, -.875, .86),
                    (.345, -.172, 1.04), (.421, .093, .9), (1.312, .807, .85), (1.29, 1.188, 1.02)):
        oil_jar(m, x, y, .021, k)
    m.bush(-1.32, 1.25, .156)


def floor(m):
    m.r.seed(221)
    m.ground(3, 'dust', .096, inset=.008)
    for i in range(127):
        x, y = m.r.uniform(-1.41, 1.41), m.r.uniform(-1.41, 1.41)
        m.dome(x, y, .012, m.r.uniform(.018, .073), m.r.choice(('scree', 'earth', 'dust')), .14, 6)
    ring(m, *CENTRE, .014, [(.78, 0), (.78, .005), (.56, .005), (.56, 0)], 'earth', 42)


def press(m, stage, variant):
    floor(m)
    workshop(m, stage == 2)
    if stage == 1:
        axle(m)


def sweep(m, stage, variant):
    # Only the moving parts go on this sheet. Walls and the lip hide the far hoof.
    # Match the grain and courses of the fixed mill, without a floor
    # that would intercept the shadow of the donkey.
    floor(m)
    m.p.clear()
    workshop(m, True)
    m.cover('shade')
    axle(m, (stage-1)/STEPS)

# Gold from the sand of a stream, as Pliny tells it: scrape up the sand, let water run over heather, dry and burn the heather, and
# wash the ash. The hut is of boards and reed and stands only for the winters. Its front looks to the water.
import math
from mathutils import Vector
from kit import Model
from people import body
from sizes import TALL
from work import brace, frame

TAU = math.tau


def heather(m, a, b, r=.05):
    """A bundle: brown twigs, dull green, and the last dry flowers."""
    a, b = Vector(a), Vector(b)
    m.rod(a, b, r, r*.8, 'bark', 7)
    way = (b-a).normalized()
    side = way.cross(Vector((0, 0, 1))).normalized()
    for i in range(9):
        g = i*TAU/9
        q = side*math.cos(g)*r+Vector((0, 0, math.sin(g)*r))
        m.rod(a+q*.7, b+q*1.35+way*.03, r*.32, r*.12, ('oliveB', 'leafB', 'wine')[i%3], 4)
    mid = a.lerp(b, .45)
    m.rod(mid-way*.012, mid+way*.012, r*1.12, None, 'rope', 8)


# The sluice comes down in three steps, from the bank above to the stream.
STEPS = [((.86, -.02), .375), ((.42, -.16), .285), ((-.02, -.3), .195), ((-.46, -.44), .105)]


def sluice(m):
    for i, ((a, high), (b, _)) in enumerate(zip(STEPS, STEPS[1:])):
        A, B = Vector((*a, high)), Vector((*b, high-.055))
        way = (B-A).normalized()
        side = Vector((-way.y, way.x, 0)).normalized()*.112
        up = Vector((0, 0, .062))
        end = B+way*.04
        m.add([A-side, A+side, end+side, end-side], [(0, 1, 2, 3)], 'woodD')
        for s in (-side, side):
            m.add([A+s*1.16, end+s*1.16, end+s*1.16+up, A+s*1.16+up, A+s, end+s, end+s+up, A+s+up],
                  [(0, 1, 2, 3), (4, 5, 6, 7), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)], 'woodL')
        # The wet channel separates the three steps from the earth.
        W = Vector((0, 0, .037))
        m.add([A-side*.95+W, A+side*.95+W, end+side*.95+W, end-side*.95+W], [(0, 1, 2, 3)], 'water')
        m.rod(end-side+W,end+side+W,.018,None,'foam',7)
        for k in range(2):
            q = A.lerp(B, .29+k*.365)
            for s in (-.6, 0, .55):
                m.rod(q+side*s+W, q+side*(s+.25)+way*.05+W*1.5, .016, .007, ('oliveB', 'bark', 'wine')[(k+int(s*3))%3], 4)
        for s in (-1, 1):
            leg = A.lerp(B, .5)+side*s*1.2
            m.rod((leg.x, leg.y, 0), (leg.x, leg.y, leg.z+.05), .017, None, 'woodD', 5)


def yard(m, f, v):
    m.r.seed(31)
    m.ground(2, 'earth', .06, inset=.03)
    # A lean-to of boards under reed, open to the work.
    m.thatch(-.86, .16, .08, .86, .44, .3, 'x', 'wood', .09)
    m.box(-.62, .15, .03, -.18, .168, .37, 'hole')
    for x in (-.64, -.16):
        m.rod((x, .14, 0), (x, .14, .42), .022, None, 'woodD', 6)
    sluice(m)
    # What they scraped up waits above the sluice.
    m.dome(.72, .36, 0, .2, 'gravel', .62, 12)
    m.dome(.5, .5, 0, .13, 'earth', .6, 10)
    m.basket(.36, .28, 0, 1.15, 'gravel')
    # Heather dries on a rail, and lies ready in bundles.
    for x in (.3, .9):
        m.pole(x, .84, .3)
    m.rod((.27, .84, .29), (.93, .84, .29), .014, None, 'wood', 6)
    for i in range(4):
        heather(m, (.39+i*.14, .84, .3), (.39+i*.14, .8, .1), .05)
    for i, (x, z) in enumerate(((-.78, .055), (-.66, .055), (-.72, .15))):
        heather(m, (x, .02, z), (x+.01, -.27, z), .055)
    # Flat stones, and the ash of the last fire.
    for i in range(9):
        a = i*TAU/9
        m.ball(-.74+.17*math.cos(a), -.66+.17*math.sin(a), .025, .046, ('stone2', 'basalt')[i%2], .7, 7)
    m.cyl(-.74, -.66, .006, .022, .15, .14, 'soot', 12)
    m.dome(-.74, -.66, .02, .09, 'furL', .3, 10)
    m.turn(-.42, -.78, 0, [(.07, 0), (.12, .03), (.108, .04), (.06, .016)], 'woodL', 12)


def burning(m, f, v):
    """On the stones: a bundle burns down, and somebody puts the next one on."""
    yard(m, 1, 0)
    m.cover('lit')
    p = (f-1)/4
    heather(m, (-.86, -.7, .06), (-.62, -.62, .07), .045)
    for i in range(5):
        a = TAU*i/5
        x, y = -.74+.07*math.cos(a), -.66+.07*math.sin(a)
        m.rod((x, y, .05), (x+.025*math.sin(a+p*TAU), y, .15+.045*math.cos(3*a+p*TAU)), .045, .006, 'fire', 6)


WORKER = dict(skin='skinD', belt='woodD')


def scrape(m, p):
    """A broad hoe goes out into the shallow water and draws the sand home."""
    i = frame(p)
    q = (0, .55, 1, .75, .4, .1)[i]
    z = (.09, .1, .01, .005, .005, .02)[i]
    a, e = Vector((-.047, -.075-.046*q, .279-.049*q)), Vector((.0, -.2-.17*q, z))
    body(m, brace(tuple(a), tuple(a.lerp(e, .304)), .27+.49*q, .135, nod=.45, head_shift=.023), tunic='oliveB', head='hat', **WORKER)
    m.rod(a.lerp(e, -.25), e, .014, .013, 'woodL', 6)
    m.box(-.075, e.y-.016, max(0, e.z-.004), .075, e.y+.009, e.z+.046, 'iron')
    if i in (3, 4, 5):
        m.dome(0, e.y+.05, 0, .055, 'gravel', .5, 9)


def pour(m, p):
    """From a pail over the heather, so that the light sand goes and the heavy dust stays."""
    i = frame(p)
    tip = (0, .25, .7, 1, .6, .1)[i]
    x, y, z = 0, -.17-.03*tip, .265+.05*tip
    body(m, brace((-.06, y+.03, z), (.06, y+.03, z), .49-.35*tip, nod=.4), tunic='slate', head='cap', hem='bark', **WORKER)
    d = Vector((0, -math.sin(tip*1.3), math.cos(tip*1.3)/TALL))
    c = Vector((x, y, z-.02))
    m.rod(c-d*.055, c+d*.065, .051, .067, 'woodL', 10)
    m.rod(c+d*.064, c+d*.068, .059, None, 'water', 10)
    if i in (2, 3, 4):
        lip = c+d*.065+Vector((0, -.04, -.01))
        m.rod(lip, (lip.x, lip.y-.05, .1), .014, .02, 'foam', 6)


def stoke(m, p):
    """He turns the burning twigs with a long fork and stands well away."""
    a = TAU*p
    top = Vector((-.03, -.04, .29))
    end = Vector((.03*math.sin(a), -.34-.02*math.cos(a), .07+.03*math.sin(a)))
    body(m, brace(tuple(top), tuple(top.lerp(end, .35)), .35+.19*math.cos(a), nod=.35), tunic='sack', beard=True, **WORKER)
    m.rod(top.lerp(end, -.3), end, .014, .012, 'cane', 6)
    for s in (-1, 1):
        m.rod(end, end+Vector((s*.041, -.076, -.012)), .013, .008, 'iron', 5)


def pan(m, p):
    """She squats at the water, turns the wooden bowl, and looks for the yellow line."""
    a = TAU*p
    c = Vector((.02*math.cos(a), -.2+.016*math.sin(a), .1))
    tilt = Vector((.016*math.cos(a), .016*math.sin(a), 0))
    body(m, dict(hip=(.021*math.cos(a), .023, .115), lean=.73-.18*math.sin(a), nod=.75, feet=((-.075, -.075, 0), (.075, -.075, 0)),
                 hands=[tuple(c+Vector((-.085, .01, .018))), tuple(c+Vector((.085, .01, .018)))],
                 elbows=((-1, .1, 0), (1, .1, 0))),
         tunic='blue', head='bun', skin='skin', belt='cream')
    m.turn(c.x, c.y, c.z-.02, [(.04, 0), (.088, .027), (.08, .029), (.036, .01)], 'woodL', 14)
    m.cyl(c.x+tilt.x, c.y+tilt.y, c.z-.006, c.z+.004, .062, None, 'bank', 12)
    m.rod(c+tilt+Vector((-.035, -.028, .006)), c+tilt+Vector((.03, -.034, .006)), .0075, .004, 'yellow', 5)


# name: (function, size in tiles, floors or pictures, variants)
MODELS = {'goldyard': (yard, 2, [1], 1), 'goldfire': (burning, 2, [1, 2, 3, 4], 1)}
NO_SHADE = {'goldfire'}
FIGURES = {'goldscrape': scrape, 'goldpour': pour, 'goldstoke': stoke, 'goldpan': pan}
FRAMES = {name: 6 for name in FIGURES}

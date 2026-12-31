# The life around the theatre: the players on the road with their cart, a man who sweeps the rows, a cat on a warm step, and
# two children who play theatre when the stage is empty. All of it is figures, see README.md. They look to -y.
import math
from mathutils import Vector
from kit import S
from animals import DONKEY, lead
from people import FIGURE, body, broom, donkey, put
from sizes import TALL
from theatre import face, stands, troupecart

S.update({'cat': ('#b98a5c', '#a3764b', 9, ''), 'catD': ('#8d6440', '#7a5535', 9, '')})
picture = lambda p, n=6: round(p * n) % n

# ---- the cart on the road. It is the same cart that stands beside the first stage ----
BACK = .47 # so far behind the donkey is the middle of the cart
WHEEL, AXLES, OUT = .1, (-.2, .2), .238 # in the numbers of a figure: how high a wheel is, where, and how far out its side
def onroad(q): # its poles rest on the ground when it stands. On the road the donkey has poles of its own
    rod = q.rod; q.rod = lambda a, b, *more: None if a[0] == .44 and b[0] == .95 else rod(a, b, *more); troupecart(q, 1, 0); q.rod = rod
def troupe(m, p):
    put(m, onroad, 0, BACK, 0, -math.pi / 2, 1 / FIGURE); donkey(m, p, blanket='robeB')
    for x in (-OUT, OUT): # four nails on each wheel show that it turns: a little more than once in the time of two steps
        for y in AXLES:
            for i in range(4): g = p * 5 * math.pi / 2 + i * math.pi / 2; Y, Z = BACK + y - WHEEL * .62 * math.cos(g), WHEEL - WHEEL * .62 * math.sin(g); m.rod((x - .006, Y, Z), (x + .006, Y, Z), .013, None, 'woodD', 6)
    swing = .012 * math.sin(p * 4 * math.pi); m.rod((swing * .4, BACK + .36, .4), (swing, BACK + .375, .33), .005, None, 'rope', 4); face(m, swing, BACK + .385, .29, .05, 1, 'maskC', 1) # a mask swings at the back
    lead(m, p, -.25, -.42, DONKEY, -.34, tunic='robeR', head='cap', belt='ochre', hem='ochre', hair='hairR') # he leads the donkey by the head

# ---- on the seats ----
def rowsweeper(m, p): # along the row with short strokes, and once he straightens his back
    i = picture(p); look = dict(tunic='sack', hair='hairG', beard=True, skin='skinD', hem='umber', belt='leather')
    if i == 5:
        B = body(m, stands((-.05, -.09, .3), (.06, .05, .2), -.1, .1, -.12), **look)
        foot, grip = Vector((-.07, -.16, .035)), B['left']
    else:
        q = (0, .4, .9, 1, .5)[i]
        foot = Vector((.15-.28*q, -.232, .035+.015*(i == 4)))
        grip = Vector((.05-.03*q, -.09, .28))
        body(m, stands(grip.lerp(foot,.37), grip, .26, .16-.32*q, .4,
                       ((-.055,-.02,0),(.05,.03,0)), (0,.02,.183)), **look)
    broom(m, grip, foot)

def warmcat(m, p):
    from animals import cat
    cat(m, p)

# ---- the empty stage belongs to the children ----
LOW, TOES = ((-.05, -.1, 0), (.05, .1, .02)), ((-.05, -.1, 0), (.05, .1, .015))
KING = [ # a boy with a stick for a sword and a blanket for a mantle: he waits, draws, strikes, hears a voice, falls, and bows
    stands((-.07, -.05, .2), (.09, -.06, .2), -.06, -.1, -.1), stands((-.08, -.04, .22), (.13, .0, .42), -.05, .1, -.1), stands((-.1, .03, .25), (.08, -.17, .28), .3, -.25, .05, TOES),
    stands((-.05, -.06, .4), (.12, -.05, .18), -.08, .4, -.15), stands((.0, -.09, .22), (.12, -.07, .1), .4, .1, .5, LOW, (0, .02, .11)), stands((-.13, -.02, .25), (.13, -.02, .25), .5, 0, .6)]
SWORD = ((.2, -.3, -.9), (.15, -.1, 1), (-.1, -1, .15), (.3, -.5, -.8), (.7, -.7, -.1), (.9, -.2, -.3))
def playchildA(m, p):
    def boy(q):
        i = picture(p); h = Vector(body(q, KING[i], actor='boy', tunic='cream', skin='skinL', hem='green', belt='leather', hair='hairR', mantle='robeB')['right'])
        d = Vector(SWORD[i]).normalized(); q.rod(tuple(h - d * .025), tuple(h + d * .15), .009, .006, 'woodL', 5); c = d.cross(Vector((0, 1, .3))).normalized() * .025; q.rod(tuple(h + d * .02 - c), tuple(h + d * .02 + c), .007, None, 'wood', 5)
    put(m, boy, k=.76)
VOICE = [ # a girl with a mask that is too large for her: she comes, asks, points, hides behind it, looks over it, and bows
    stands((-.045, -.11, .34), (.045, -.11, .34), .04, .1), stands((-.045, -.11, .34), (.15, -.05, .32), 0, .3, -.05), stands((-.045, -.11, .34), (.1, -.15, .36), .12, -.2, .05), stands((-.045, -.1, .35), (.045, -.1, .35), .22, 0, .25, ((-.045, -.03, 0), (.045, .02, 0)), (0, .02, .165)),
    stands((-.05, -.12, .24), (.05, -.12, .24), -.05, -.1, -.1), stands((-.05, -.13, .2), (.13, .0, .24), .5, 0, .6)]
def childmask(q, x, y, z): # flat, of painted wood and without hair: with hair she would seem to carry a head
    n = 12; disc = lambda r, d, h=1.18 / TALL: [(x + r * math.cos(2 * math.pi * i / n), y + d, z + r * h * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for r, d0, d1, mt in ((.054, .006, -.006, 'robeB'), (.046, -.004, -.0105, 'ochre')): q.add(disc(r, d0) + disc(r, d1), [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mt)
    for d in (-1, 1): q.box(x + d * .017 - .006, y - .014, z + .006, x + d * .017 + .006, y - .009, z + .016, 'robeR')
    for d in (-1, 0, 1): q.box(x + d * .012 - .007, y - .014, z - .026 + .006 * abs(d), x + d * .012 + .007, y - .009, z - .017 + .006 * abs(d), 'robeR')
def playchildB(m, p):
    def girl(q): i = picture(p); a = body(q, VOICE[i], actor='girl', tunic='yellow', long=True, hem='wine', belt='wine', hair='hair')['left']; childmask(q, a[0] + .04, a[1] - .012, a[2] + (.03 if i < 4 else 0))
    put(m, girl, k=.8)

FIGURES = {'troupe': troupe, 'rowsweeper': rowsweeper, 'warmcat': warmcat, 'playchildA': playchildA, 'playchildB': playchildB}
FRAMES = {'rowsweeper': 6, 'warmcat': 3, 'playchildA': 6, 'playchildB': 6} # the cart has the 8 pictures of a walk

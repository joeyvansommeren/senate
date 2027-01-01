# People at work. "On the spot" has 6 pictures, a walk has 8. They look to -y, and what they work on lies before them.
import math
from mathutils import Vector
from people import axe, body, broom, catch, firm, fishes, person, put, sickle, spade, strap, walk, burden

def stand(hand_left, hand_right, lean=.2, turn=0, hip=(0, .02, .183), feet=((-.045, -.035, 0), (.045, .05, 0)), **more): return dict(hip=hip, lean=lean, turn=turn, feet=feet, hands=[hand_left, hand_right], **more)

def brace(left, right, lean, turn=0, *, weight=None, nod=None, width=.076, head_shift=0):
    """Shift from the back foot to the front foot. Both soles stay put."""
    if weight is None:
        weight = min(1, max(0, (lean + .04) / .77))
    hip = (.024 - .046*weight, .038 - .041*weight, .178 - .032*weight)
    feet = ((-width, -.04, 0), (width, .035, 0))
    return stand(left, right, lean, turn, hip, feet, head_shift=head_shift, flare=max(0, width-.052),
                 nod=.48*lean + .09 if nod is None else nod)

frame = lambda p, n=6: round(p * n) % n
CHIPS = [(-.05, -.02, .05), (.06, .01, .04), (.02, -.05, .07), (-.02, .04, .02)]
def chips(m, x, y, z, mt, on): [m.box(x + a - .008, y + b - .008, z + c, x + a + .008, y + b + .008, z + c + .009, mt) for a, b, c in CHIPS] if on else None

def hammer(m, p): # a mason cuts a stone: up, back, down, hit, and up again
    i = frame(p); h, d = (((.108, -.071, .35), (.17, .2, 1)), ((.122, -.061, .404), (.24, .62, .77)), ((.137, -.06, .345), (.15, -.3, .9)), ((.036, -.115, .225), (-.3, -.95, 0)), ((.036, -.112, .232), (-.3, -.95, .1)), ((.14, -.068, .295), (.12, -.45, .8)))[i]
    m.rod((-.12, -.21, .018), (.12, -.21, .018), .018, None, 'wood', 7); m.box(-.09, -.28, .034, .09, -.14, .135, 'marble'); m.box(-.092, -.2, .034, .02, -.138, .105, 'stone')
    B = body(m, brace((-.046, -.123, .215), h, (.33, .16, .37, .68, .65, .49)[i], .08-.19*math.cos(math.tau*p)), tunic='blue', belt='woodD', apron='leather', head='cap'); a, d = B['right'], Vector(d).normalized(); e = a + d * .108; w = d.cross(Vector((1, 0, 0))).normalized() * .054; m.rod(a - d * .03, e, .013, None, 'woodL', 6); m.rod(e - w, e + w, .028, None, 'iron', 7); l = B['left']; m.rod((l.x, l.y - .002, l.z + .03), (l.x + .008, l.y - .02, .135), .006, None, 'steel', 5); chips(m, -.01, -.2, .14, 'trim', i in (3, 4))

def two_hands(grip, way, near=-.05): g, d = Vector(grip), Vector(way).normalized(); return tuple(g + d * near + Vector((-.008, 0, 0))), tuple(g + d * .02 + Vector((.008, 0, 0))), g, d
MAN_OF_THE_WOOD = dict(tunic='leafB', belt='leather', hem='ochre', beard=True)
def split(m, p): # splits a log on a block
    i = frame(p); g, d, lean = (((0, -.1, .22), (0, -.6, .8), .2), ((0, -.09, .34), (0, .05, 1), .05), ((0, -.037, .408), (0, .43, .9), -.08), ((0, -.118, .355), (0, -.52, .88), .146), ((0, -.115, .19), (0, -1, -.02), .52), ((0, -.11, .2), (0, -.95, .25), .42))[i]; l, r, g, d = two_hands(g, d)
    m.cyl(0, -.25, 0, .085, .07, .062, 'bark', 12); m.cyl(0, -.25, .085, .09, .058, None, 'cut', 12)
    if i in (4, 5): [(m.rod((x, -.25, .088), (x * 2.1, -.25, .165), .026, None, 'bark', 8), m.box(x * 1.2 - .006, -.275, .1, x * 1.2 + .006, -.225, .17, 'cut')) for x in (-.03, .03)]
    else: m.cyl(0, -.25, .088, .175, .034, None, 'bark', 9); m.cyl(0, -.25, .175, .179, .029, None, 'cut', 9)
    for a, b, q in ((.14, -.2, .3), (.15, -.27, -.4), (-.14, -.3, .8)): c, s = .045 * math.cos(q), .045 * math.sin(q); m.rod((a - c, b - s, .016), (a + c, b + s, .018), .017, None, 'cut' if q > 0 else 'bark', 6)
    body(m, brace(l, r, lean*1.28, .14*math.sin(math.tau*p)), **MAN_OF_THE_WOOD); axe(m, g - d * .07, g + d * .135, (0, -1, -.3) if i != 4 else (0, 0, -1)); chips(m, 0, -.25, .16, 'cut', i == 4)

def chop(m, p): # fells a tree: the trunk stands .25 before him and is a picture of its own
    i = frame(p); g, d, turn = (((.03, -.1, .24), (0, -1, .1), .1), ((.112, -.02, .275), (.85, .12, .55), -.25), ((.095, .01, .32), (.75, .6, .4), -.6), ((.108, -.025, .25), (.95, -.08, .12), -.35), ((.02, -.115, .168), (-.12, -1, -.08), .25), ((.02, -.112, .175), (-.12, -1, 0), .22))[i]; l, r, g, d = two_hands(g, d)
    body(m, brace(l, r, (.32, .19, .08, .27, .69, .61)[i], -turn), **MAN_OF_THE_WOOD); axe(m, g - d * .07, g + d * .135, (-1, 0, -.15)); chips(m, .02, -.24, .17, 'cut', i == 4)

QUARRYMAN = dict(tunic='red', skin='skinD', belt='leather', hem='cream', head='cap')
def sledge(m, p): # drives wedges into rock with a long hammer. The rock and its wedges are pictures of their own
    i = frame(p); g, d, lean = (((0, -.1, .22), (0, -.6, .8), .2), ((0, -.08, .35), (0, .05, 1), .02), ((0, -.037, .408), (0, .43, .9), -.12), ((0, -.118, .355), (0, -.52, .88), .146), ((0, -.115, .146), (0, -1, -.3), .63), ((0, -.11, .157), (0, -1, -.12), .55))[i]; l, r, g, d = two_hands(g, d)
    body(m, brace(l, r, lean*1.28, .14*math.sin(math.tau*p)), **QUARRYMAN); a, e = g - d * .08, g + d * .15; m.rod(a, e, .014, None, 'woodL', 6); w = d.cross(Vector((1, 0, 0))).normalized() * .063; m.rod(e - w, e + w, .032, None, 'iron', 7)

def dig(m, p): # a spade: push, press, break, lift, throw, back
    i = frame(p)
    grip, socket, lean, turn = (
        ((-.021, -.15, .326), (0, -.201, .102), .298, -.12),
        ((-.01, -.177, .233), (0, -.218, .057), .617, -.18),
        ((-.009, -.124, .191), (0, -.211, .071), .78, -.115),
        ((-.013, -.104, .224), (.0, -.218, .147), .46, .22),
        ((.03, -.073, .288), (.19, -.142, .22), .08, .62),
        ((.02, -.109, .311), (.068, -.184, .151), .17, .34),
    )[i]
    a, b = Vector(grip), Vector(socket)
    m.turn(0, -.23, 0, [(.085, .002), (.05, .004)], 'bankD', 11); m.dome(.21, -.15, 0, .075, 'bank', .75, 10); m.dome(.16, -.22, 0, .045, 'bankL', .7, 8)
    pose = brace(a, a.lerp(b, .37), lean, turn)
    body(m, pose, tunic='green', skin='skinD', belt='woodD', hem='yellow', head='cap')
    spade(m, a, b)
    e = b + (b - a).normalized() * .05
    if i in (2, 3, 4): m.ball(e.x, e.y, e.z + .02, .036, 'bankL', .8, 8)

def cut(m, p): # cuts wheat with a sickle: the left hand holds the stalks
    # Open on the outside of the right knee. The hook turns in as the
    # hips drop and the free hand lifts the severed sheaf.
    i = frame(p)
    h, a, lean, turn = (
        ((.203, -.052, .227), 2.19, .36, .31),
        ((.205, -.111, .162), 1.65, .61, .38),
        ((.146, -.195, .108), .61, .87, .31),
        ((.052, -.226, .089), -.52, .94, .08),
        ((.021, -.21, .107), -.94, .81, -.12),
        ((.117, -.126, .182), .67, .54, .06),
    )[i]
    lift = (.046, .016, 0, .011, .055, .074)[i]
    pose = brace((-.078, -.169, .139+lift), h, lean, turn)
    B = body(m, pose, tunic='blue', skin='skin', beard=True,
             head='hat', belt='yellow', hem='yellow')
    l = B['left']
    for k in range(7): g = k * .9; m.rod((l.x + .012 * math.cos(g), l.y + .012 * math.sin(g), .012+lift), (l.x + .024 * math.cos(g), l.y + .024 * math.sin(g) - .01, .226+lift), .006, .013, 'wheat' if k % 3 else 'wheatL', 4)
    sickle(m, B['right'], a, 1.51); m.rod((-.17, -.02, .025), (-.15, .16, .025), .034, .02, 'wheat', 7); m.rod((-.17, -.02, .025), (-.18, -.09, .03), .026, .04, 'wheatL', 7)

def bind(m, p): # a woman ties a sheaf: the band goes round and is pulled tight
    i = frame(p); w, y, lean = ((.09, -.16, .4), (.1, -.2, .46), (.07, -.24, .5), (.04, -.2, .44), (.055, -.15, .36), (.08, -.15, .38))[i]; q = .012 * (i in (3, 4))
    m.turn(0, -.23, 0, [(.085, 0), (.06, .075), (.042 - q, .145), (.05, .17), (.082, .225)], 'wheat', 12); [m.rod((.05 * math.cos(g), -.23 + .05 * math.sin(g), .175), (.1 * math.cos(g), -.23 + .1 * math.sin(g), .24 + .016 * (g % 2)), .012, .006, 'wheatL', 4) for g in range(12)]; m.cyl(0, -.23, .145, .165, .048 - q, None, 'wheatD', 11)
    body(m, brace((-w, y, .165), (w, y, .165), .31 + 2.85*(lean-.36)), tunic='wine', long=True, head='bun', hem='cream', belt='cream')

def knead(m, p, man=True): # dough on a table
    i = frame(p); q = (0, .4, .9, 1, .6, .2)[i]; y, z = -.115 - .055 * q, .16 - .01 * q
    m.box(-.15, -.29, .145, .15, -.1, .165, 'woodL'); [m.pole(x, b, .15, .01, 'wood') for x in (-.13, .13) for b in (-.27, -.12)]; m.box(-.12, -.27, .165, .12, -.12, .167, 'flour'); m.turn(0, y - .028, .166, [(.045 + .012 * q, 0), (.052 + .014 * q, .018), (.03, .036 - .01 * q)], 'flour', 11); [m.ball(-.1 + .07 * k, -.26, .182, .023, 'flour', .8, 7) for k in range(4)]; m.turn(.115, -.15, .165, [(.02, 0), (.028, .03), (.02, .03)], 'clay', 8)
    if man: put(m, body, k=1, pose=stand((-.032, y, z), (.032, y, z), .38 + .16 * q, nod=.5), actor='bakery_work', tunic='white', hair='hairG', belt='white', head='white', apron='cream2', hem='ochre')

def turnpot(m, p, man=True): # sits at the potter's wheel; without the man it is the wheel that waits
    i = frame(p); q = (0, .3, .7, 1, .7, .3)[i]
    m.cyl(0, .055, 0, .1, .04, .045, 'wood', 9); m.cyl(0, .055, .1, .112, .055, None, 'woodL', 10); m.cyl(0, -.17, 0, .03, .085, None, 'stone2', 14); m.cyl(0, -.17, .03, .12, .02, None, 'wood', 7); m.cyl(0, -.17, .12, .137, .082, None, 'woodL', 14); g = p * 2 * math.pi; m.box(.06 * math.cos(g) - .008, -.17 + .06 * math.sin(g) - .008, .137, .06 * math.cos(g) + .008, -.17 + .06 * math.sin(g) + .008, .14, 'woodD')
    if not man: m.ball(0, -.17, .15, .04, 'cream2', .7, 9); return
    h = .1 + .03 * q; m.turn(0, -.17, .137, [(.026, 0), (.05, h * .4), (.047, h * .7), (.028, h * .92), (.034, h)], 'cream2', 12); z = .128 + .06 * q
    put(m, body, k=1, pose=dict(hip=(0, .045, .104), lean=.36, nod=.55, feet=((-.085, -.1, 0), (.085, -.1, 0)), hands=[(-.05, -.16, z), (.046, -.165, z + .008)], elbows=((-1, .1, 0), (1, .1, 0))), actor='kiln_work', tunic='cream', apron='sack', hem='ochre', belt='wine', beard=True); m.turn(.17, -.1, 0, [(.035, 0), (.045, .06), (.036, .06)], 'cane', 9); m.ball(.17, -.1, .055, .03, 'mudwater', .5, 8)

FISHERMAN = dict(tunic='blue', skin='skinD', belt='woodD', head='cap'); OTHER_FISHERMAN = dict(tunic='ochre', hair='hairG', skin='skin', hem='wine', head='hat')
def web(m, top, foot, wide, q=0): # a net that hangs from the hands down to a ring of cork floats
    top = Vector(top); F = Vector(foot); n = 9; ring = [F + Vector((wide * math.cos(a), wide * .62 * math.sin(a), 0)) for a in (k * 2 * math.pi / n for k in range(n))]
    for k in range(n):
        a, b = ring[k], ring[(k + 1) % n]; m.rod(top, a, .0028, None, 'rope', 3); m.rod(a, b, .0045, None, 'rope', 4); m.ball(*a, .0085, 'cream2', 1, 5)
        for t in (.35, .6, .82): m.rod(top + (a - top) * t, top + (b - top) * t, .0028, None, 'rope', 3)
    for k in range(3): g = k * 2.1 + q * 1.5; m.rod(F + Vector((.05 * math.cos(g), .03 * math.sin(g), .012)), F + Vector((.05 * math.cos(g) + .03, .03 * math.sin(g) + .012, .016)), .009, .003, 'fishL', 5)
def net(m, p, **look): # hauls a net out of the water, hand over hand; a basket of fish stands beside him
    q = math.tau*p
    reach = math.cos(q)
    pull = math.sin(q)
    hands = [(s*.033, -.095-.061*pull-.047*s*reach, .25-.051*pull-.044*s*reach)
             for s in (-1, 1)]
    B = body(m, brace(*hands, .32+.33*pull, -.29*reach), **{**FISHERMAN, **look})
    knot = (B['left']+B['right'])*.5 + Vector((0, -.051, -.035))
    for hand in (B['left'], B['right']):
        m.rod(hand, knot, .009, None, 'rope', 5)
    web(m, knot, (0, -.36, .004), .13, .5+.5*reach)
    firm(m, 0, lambda q: (q.basket(.17, 0, 0, 1.05), fishes(q, .17, 0, .09, 1, 5)))

def haul(m, p): # pulls a rope down, hand over hand, for the crane
    reach = math.cos(math.tau*p)
    weight = .5-.5*math.sin(math.tau*p)
    hands = [(s*.013, -.1, .326 + s*.101*reach - .039*weight) for s in (-1, 1)]
    body(m, brace(*hands, .29-.4*weight, .21*reach, weight=weight, nod=-.32),
         tunic='ochre', skin='skinD', belt='leather', hair='hairR'); m.rod((0, -.1, .06), (0, -.1, .5), .006, None, 'rope', 5); m.turn(0, -.1, 0, [(.045, 0), (.05, .02), (.035, .035)], 'rope', 10)

def sweepB(m, p): sweep(m, p, tunic='wine', long=True, head='scarfW', hair='hairG', skin='skinL', hem='cream2', apron='sack')
def sweep(m, p, **look):
    i = frame(p)
    q = (0, .35, .8, 1, .65, .25)[i]
    foot = Vector((.136-.272*q, -.255-.02*math.sin(q*math.pi), .035+.02*(i in (4,5))))
    right = Vector((.045, -.1, .29))
    left = right.lerp(foot, .35)
    body(m, stand(left, right, .24, .1-.22*q, nod=.35), **(look or dict(tunic='green', hair='hairR', skin='skinD', hem='ochre')))
    broom(m, right, foot)

def ferryman(m, p): # takes the rope at his side, hand over hand, and leans back
    reach = math.cos(math.tau*p)
    weight = .5+.5*math.sin(math.tau*p)
    hands = [(s*.041, -.019-.117*weight-s*.052*reach, .208) for s in (-1, 1)]
    body(m, brace(*hands, -.24+.71*weight, -.33*reach, weight=weight),
         tunic='red', skin='skinD', belt='cream', head='cap', hem='cream', beard=True)

# ---- gardeners: what they care for stands .2 to .45 before them ----
def shears(m, l, r, tip, open_): # two blades that cross
    l, r, tip = Vector(l), Vector(r), Vector(tip); mid = (l + r) / 2 + (tip - (l + r) / 2) * .45; w = Vector((open_, 0, 0)); [(m.rod(h, mid, .012, None, 'wood', 5), m.rod(mid, tip + s * w, .017, .005, 'steel', 5)) for h, s in ((l, 1), (r, -1))]
def prune(m, p): # clips a hedge: open, close, a step along, and a look
    i = frame(p); o, y, nod = ((.045, -.13, .25), (.03, -.14, .3), (.004, -.145, .32), (.03, -.14, .3), (.004, -.145, .32), (.04, -.125, .15))[i]; q = .025 + o * .6; z = .25 + .01 * (i % 2)
    B = body(m, brace((-q, y, z), (q, y, z), .47-8*o, .18 * (1, 1, 1, -1, -1, 0)[i], nod=nod), tunic='green', skin='skinD', head='hat', belt='leather', hem='ochre', apron='cream2'); shears(m, B['left'], B['right'], (0, y - .163, z + .015), o*1.48); i in (2, 4) and [m.ball(a, -.27, .2 - b, .008, 'leafC', 1, 4) for a, b in ((-.02, 0), (.025, .03), (0, .06))]
def pour(m, p): # waters a bed from a jar: lifts, tilts, and lets the last drops fall
    i = frame(p); t = (0, .45, 1, 1, 1, .4)[i]; y = -.12 - .02 * t; z = .22 + .05 * t; c = Vector((0, y - .02, z)); d = Vector((0, -math.sin(t * 1.55), math.cos(t * 1.55)))
    body(m, stand((-.055, y, z), (.055, y, z + .01), .1 + .12 * t, nod=.35), tunic='ochre', skin='skinD', belt='woodD', hair='hairR', hem='cream'); a = c - d * .06; m.rod(a, c, .025, .058, 'clay', 11); m.rod(c, c + d * .05, .058, .03, 'clay', 11); e = c + d * .09; m.rod(c + d * .05, e, .022, .032, 'clay', 9)
    if 1 < i < 5: P = [e + Vector((0, -.035 * k, -.3 * (k / 4) ** 2 * (e.z / .3))) for k in range(5)]; [m.rod(g, h, .009 - .001 * k, None, 'foam', 5) for k, (g, h) in enumerate(zip(P, P[1:]))]
def weed(m, p): # on one knee, pulls weeds and puts them in a basket
    i = frame(p); h = ((.05, -.2, .035), (.045, -.21, .03), (.05, -.18, .1), (.1, -.13, .16), (.14, -.1, .13), (.09, -.16, .08))[i]
    B = body(m, dict(hip=(.021*math.sin(-math.tau*p), .023, .11), lean=(1.05, 1.18, .86, .51, .42, .78)[i], turn=(.08, .11, .23, .42, .49, .24)[i], nod=.75, feet=((-.045, -.09, 0), (.05, .15, 0)), hands=[(-.056, -.121, .095), h]), tunic='ochre', skin='skin', hair='hairG', beard=True, head='hat', belt='green', hem='green'); firm(m, 0, lambda q: q.basket(.2, -.08, 0, .95, 'leafC'))
    if i in (2, 3): r = B['right']; [m.rod(r, r + Vector((a, -.02, .05 - .02 * k)), .005, .002, 'leafC', 4) for k, a in enumerate((-.02, .01, .03))]

# ---- who walks with work in the hands: 8 pictures ----
def sow(m, p): # the right hand goes from the bag out over the field, once in two steps
    out = .5-.5*math.cos(math.tau*p)
    pose = walk(p, .075)
    burden(pose, p, .51-.39*out, .72)
    x, y, z = pose['hip']
    basket = Vector((x-.078, y-.093, z+.032))
    pose.update(turn=-.34+.84*out, hands=[basket+Vector((-.024, 0, .042)),
        (x-.042+.172*out, -.085-.073*math.sin(math.pi*out)-.03*out, z+.081-.004*out)])
    h = body(m, pose, tunic='green', skin='skinD', head='hat', hem='ochre', belt='leather')['right']
    firm(m, basket.z, lambda q: (q.ball(*basket, .052, 'sack', 1, 9), q.dome(*basket+Vector((0,0,.03)), .04, 'wheat', .6, 8)))
    m.rod(basket+Vector((0,0,.04)), (x+.03, y-.026, z+.151), .008, None, 'rope', 5)
    if .25 < p < .75:
        for k in range(12):
            a = -1.9 + k*.21
            d = .06 + .025*(k%3)
            m.ball(h.x+d*math.cos(a), h.y+d*math.sin(a), h.z-.03-.04*(k%4), .0065, 'wheatL', 1, 4)

def porter(m, p): # a long jar on the shoulder, for ships
    grip = person(m, p, arms='left', load=(.31, 1), tunic='ochre', skin='skinL', belt='wine', head='cap')
    x, y, z = grip['left'] + Vector((-.038, .029, -.143))
    firm(m, grip['left'].z, lambda q: (q.turn(x, y, z, [(.006, 0), (.022, .03), (.05, .09), (.056, .15), (.045, .185), (.02, .21), (.02, .255), (.027, .262)], 'clay', 10), [q.rod((x, y + d * .046, z + .185), (x, y + d * .022, z + .245), .0075, None, 'clay', 5) for d in (-1, 1)]))
def fisher(m, p, **look):
    grip = person(m, p, arms='strap', load=(.33, .85), **{**FISHERMAN, **look})
    h = grip['left']
    strap(m, grip, (.07, .07, .35))
    m.at(*grip['shift'])
    def folded(q): # the net hangs over the shoulder and leaves the head free
        q.ball(.055, .105, .28, .062, 'rope', 1.35, 9)
        q.ball(.082, .055, .345, .034, 'rope', .8, 8)
        q.ball(.055, .1, .185, .05, 'rope', 1.2, 8)
        for g in range(6):
            q.ball(.055 + .06*math.cos(g), .12 + .035*math.sin(g), .175 + .05*(g%3), .012, 'cream2', 1, 5)
    firm(m, .36, folded)
    m.at()
    x = h.x-.032
    m.basket(x, h.y, h.z-.132, 1.02)
    catch(m, x-.014, h.y, h.z-.046)
    for d in (-.062, .062):
        m.rod((x, h.y+d, h.z-.055), h, .009, None, 'woodD', 5)

SHEPHERD = dict(tunic='cream', mantle='wine', beard=True, hair='hairG', belt='leather', head='cap')
def crook(m, low, hand, top):
    m.rod(low, hand, .013, None, 'woodD', 7)
    m.rod(hand, top, .013, None, 'woodD', 7)
    x, y, z = top
    hook = [(x, y-.059+.059*math.cos(t), z+.054*math.sin(t)) for t in (0,.74,1.51,2.29,3.04,3.76)]
    for a, b in zip(hook, hook[1:]):
        m.rod(a, b, .014, .013, 'wood', 6)

def shepherd(m, p):
    h = person(m, p, arms='tool', **SHEPHERD)['right']
    crook(m, (h.x,h.y-.025,.01), h, (h.x+.018,h.y+.01,.45))
def shepherd_rest(m, p): # leans on the crook and looks over the flock
    i = frame(p, 4); body(m, stand((.03, -.115, .285), (.045, -.11, .3), .16, (0, .18, 0, -.12)[i], nod=(.05, .1, .05, .2)[i], feet=((-.045, .01, 0), (.045, .045, 0))), **SHEPHERD); crook(m, (.04, -.15, 0), (.04, -.13, .29), (.04, -.115, .395))
BOY = dict(tunic='blue', belt='woodD', hem='white')
def stick(m, h, up): e = Vector((h.x + .06, h.y - .154, h.z + up)); m.rod(h, e, .012, None, 'wood', 5); [m.rod(e, e + Vector((a, -.07, b)), .009, .004, 'wood', 4) for a, b in ((-.02, .02), (.015, .03), (.02, -.005))]
def pigboy(m, p): put(m, lambda q: stick(q, person(q, p, arms='tool', **BOY)['right'], -.02), k=.86)
def pigboy_rest(m, p): # taps with the stick
    u = (0, .5, 1, .5)[frame(p, 4)]; put(m, lambda q: stick(q, body(q, stand((-.085, .02, .19), (.1, -.08, .23 + .09 * u), .08, feet=((-.045, 0, 0), (.045, .03, 0)), nod=.25), **BOY)['right'], -.07 + .12 * u), k=.86)

# knead and turnpot are no figures of their own now: they are parts of the bakery and the kiln, see README.md.
ON_THE_SPOT = {'hammer': hammer, 'sledge': sledge, 'split': split, 'chop': chop, 'dig': dig, 'cut': cut, 'bind': bind, 'net': net, 'netB': lambda m, p: net(m, p, **OTHER_FISHERMAN), 'haul': haul, 'ferryman': ferryman, 'sweep': sweep, 'sweepB': sweepB, 'prune': prune, 'pour': pour, 'weed': weed}
FIGURES = {**ON_THE_SPOT, 'sow': sow, 'porter': porter, 'fisher': fisher, 'fisherB': lambda m, p: fisher(m, p, **OTHER_FISHERMAN), 'shepherd': shepherd, 'shepherd_rest': shepherd_rest, 'pigboy': pigboy, 'pigboy_rest': pigboy_rest}
FRAMES = {**{n: 6 for n in ON_THE_SPOT}, 'shepherd_rest': 4, 'pigboy_rest': 4}

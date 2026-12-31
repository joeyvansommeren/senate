# Boats. They look to -y and lie on the water at z = 0. Loads and people are the same as on land.
import math
import bridges # its colours of old wood
from mathutils import Vector
from kit import S
from people import body, fishes, good, put, walk
from sizes import TALL
from work import brace, web
import detail_fittings as detail

S.update({'pullW': ('#b3d3cf', '#a5c8c5', 9, ''), 'tar': ('#4a3a30', '#352822', 12, ''), 'hull': ('#97714a', '#7a5836', 14, ''), 'hullL': ('#b08a5e', '#947046', 14, ''), 'sail': ('#eee0bf', '#d8c69e', 7, ''), 'sailR': ('#a85a48', '#8f4839', 7, '')})
frame = lambda p, n: round(p * n) % n
fixed = lambda x, y, z: (x, y, z / TALL) # a seat, a floor or a grip of the boat, for a pose that put() makes taller

def hull(m, stations, strakes=('tar', 'hull', 'hullL', 'hull'), floor='hullL', thick=.022):
    """stations: (y, half width at the top, half width at the bottom, height of the edge) from the bow to the stern."""
    n = len(strakes); P = lambda st, side, t: (side * (st[2] + (st[1] - st[2]) * math.sin(t * math.pi / 2) ** .8), st[0], st[3] * t)
    for a, b in zip(stations, stations[1:]):
        for side in (-1, 1):
            for k, mt in enumerate(strakes): m.add([P(a, side, k / n), P(b, side, k / n), P(b, side, (k + 1) / n), P(a, side, (k + 1) / n)], [(0, 1, 2, 3)], mt)
            i = lambda st, z: (side * max(0, (st[1] - thick) * (1 if z > .5 else .86)), st[0], st[3] if z > .5 else .045); m.add([i(a, 1), i(b, 1), i(b, 0), i(a, 0)], [(0, 1, 2, 3)], 'hull'); o = lambda st: (side * st[1], st[0], st[3]); m.add([o(a), o(b), i(b, 1), i(a, 1)], [(0, 1, 2, 3)], 'woodL'); m.rod(o(a), o(b), .011, None, 'wood', 5)
        # The boards narrow with the hull. Share their edges exactly.
        def board(st, col):
            return (max(0, st[1]-thick)*.86*col, st[0], .046)
        for i in range(5):
            left, right = i*.4 - 1, (i+1)*.4 - 1
            m.add([board(a,left), board(a,right), board(b,right), board(b,left)],
                  [(0,1,2,3)], floor if i % 2 == 0 else 'hull')
    for y, w, _, h in stations[1:-1]:
        for side in (-1, 1):
            detail.nails(m, side*(w-.008), y, h+.006, .012)
    for st in (stations[0], stations[-1]):
        if st[1] > .02: m.add([(-st[2], st[0], 0), (st[2], st[0], 0), (st[1], st[0], st[3]), (-st[1], st[0], st[3])], [(0, 1, 2, 3)], strakes[1])
def ribs(m, ys, wide, high): [m.box(-wide, y - .012, high - .018, wide, y + .012, high, 'woodL') for y in ys]
def foam(m, stations, i, moves): # broken white water along the hull, and a wake when the boat moves
    for side in (-1, 1):
        for k in range(16):
            t = (k + .5 * (i % 2)) / 16; j = t * (len(stations) - 1); a, b = stations[int(j)], stations[min(int(j) + 1, len(stations) - 1)]; f = j - int(j); y = a[0] + (b[0] - a[0]) * f; w = a[2] + (b[2] - a[2]) * f
            if (k * 7 + i * 3) % 5 < (4 if moves and t < .4 else 2): m.box(side * (w + .008), y - .022, 0, side * (w + .02 + .012 * ((k + i) % 2)), y + .022, .002, 'foam')
        if moves:
            y0, w = stations[-1][0], stations[-1][2] + .04
            for k in range(4): d = .05 + k * .075 + .03 * (i % 2); m.box(side * (w + d * .35), y0 + d - .02, 0, side * (w + d * .35 + .012), y0 + d + .02, .002, 'foam')
            b = stations[0]; [m.rod((side * (b[2] + .01 + k * .05), b[0] + k * .07, .002), (side * (b[2] + .045 + k * .05), b[0] + .05 + k * .07, .002), .005, .003, 'foam', 4) for k in range(2)]

# ---- the flat barge of the Arno: a man at the long oar behind, a man with a pole in front ----
BARGE = [(-.8, .1, .07, .19), (-.68, .19, .15, .15), (-.4, .235, .2, .125), (0, .245, .21, .12), (.42, .235, .2, .125), (.7, .2, .16, .15), (.8, .15, .11, .185)]
def barge(m, p, full=False, low=False): # low = the men bend down, to pass below a bridge
    i = frame(p, 4); hull(m, BARGE); foam(m, BARGE, i, True); ribs(m, (-.52, -.2, .12, .44), .2, .122); m.box(-.15, -.79, .15, .15, -.62, .165, 'woodL'); m.box(-.16, .58, .14, .16, .79, .155, 'woodL')
    if low: bent(m, i, full)
    if full:
        for k in range(12): good(m, 'pottery', -.14 + (k % 4) * .092, -.44 + k // 4 * .1, .046, 1.12, k)
        for k in range(6 * (not low)): good(m, 'pottery', -.095 + (k % 3) * .092, -.39 + k // 3 * .1, .17, 1.05, k + 1)
        for k in range(8): good(m, 'grain', -.12 + (k % 3) * .115, .0 + k // 3 * .12, .046, 1.12, k)
        for k in range(2): good(m, 'grain', -.06 + k * .12, .06, .18, 1.05, k)
        for k in range(4): good(m, 'wool', -.09 + (k % 2) * .18, .36 + k // 2 * .13, .05, 1.1, k)
    else: detail.coil(m, .052, -.3, .046); m.basket(-.1, .3, .046, 1); m.box(-.17, -.1, .046, -.02, .02, .052, 'straw')
    if low: return
    if i in (1, 3): pull(m, .04 if i == 1 else -.04, 1.09, .09, 1 if i == 1 else -1) # the long oar sweeps aside
    # The long sweep pivots at the stern. Both hands follow the shaft.
    swing = math.sin(math.tau*p)
    pin = Vector((0, .8, .26))
    blade = Vector((-.115*swing, 1.2, -.02))
    grip = pin.lerp(blade, -.55)
    m.rod(grip, blade, .012, None, 'woodL', 6)
    m.rod(pin.lerp(blade, .61), blade, .024, .031, 'wood', 6)
    m.pole(0, .8, .27, .012, 'woodD', .15)
    def steer(q):
        hands = [grip.lerp(pin, t) for t in (0, .32)]
        pose = brace(*[fixed(-x, .61-y, z-.155) for x,y,z in hands],
                     .23+.19*math.cos(math.tau*p), -.41*swing, width=.065)
        body(q, pose, actor='stern', tunic='cream', skin='skinD', head='hat', belt='wine', hem='wine')
    put(m, steer, 0, .61, .155, math.pi, 1)
    t = .5-.5*math.cos(math.tau*p)
    top = Vector((.015, -.825+.06*t, .728-.064*t))
    toe = Vector((.085, -1.02+.16*t, 0))
    def push(q):
        hands = [fixed(*(top.lerp(toe, a) - Vector((-.018, -.662, .165)))) for a in (.21, .335)]
        body(q, brace(*hands, .51-.45*t, .23, weight=.94-.72*t, width=.067),
             actor='bow', tunic='blue', hair='hairR', belt='woodD')
    put(m, push, -.018, -.662, .165, 0, 1)
    m.rod(top, toe, .011, None, 'woodL', 5)

def bent(m, i, full): # one lies over his oar, the other holds the pole flat over the boat
    s = (0, .02, 0, -.02)[i]; m.rod((s, .5, .235), (s * -2, 1.2, -.02), .011, None, 'woodL', 6); m.box(s * -2 - .012, 1.0, 0, s * -2 + .012, 1.16, .07, 'wood'); m.pole(0, .8, .24, .012, 'woodD', .15)
    put(m, lambda q: body(q, dict(hip=fixed(0, .05, .085), lean=1.25, nod=.75, feet=((-.04, -.03, 0), (.04, .03, 0)), hands=[fixed(-.035 + s, -.13, .085), fixed(.045 + s, -.14, .08)]), actor='stern', tunic='cream', skin='skinD', head='hat', belt='wine', hem='wine'), 0, .64, .155, math.pi, 1)
    put(m, lambda q: body(q, dict(hip=fixed(0, .05, .085), lean=1.2, nod=.8, feet=((-.04, -.05, 0), (.04, .04, 0)), hands=[fixed(.05, -.12, .075), fixed(.09, -.02, .08)]), actor='bow', tunic='blue', hair='hairR', belt='woodD'), -.05, -.62, .165, 0, 1); m.rod((.13, -.98, .2), (.12, .1, .235 if full else .2), .009, None, 'woodL', 5)

# ---- the raft of a ferry: boards on two long boats, with a post for the rope at one side ----
def raft(m, p):
    i = frame(p, 4); L = .76
    for x in (-.23, .23):
        for a, b in ((-L, -L + .13), (-L + .13, L - .13), (L - .13, L)): m.rod((x, a, .065 if a == -L else .035), (x, b, .065 if b == L else .035), .025 if a == -L else .052, .025 if b == L else .052, 'tar', 8)
        for k in range(11): y = -.68 + k * .136; (k * 5 + i * 3) % 4 < 2 and m.box(x + (.055 if x > 0 else -.07), y - .03, 0, x + (.07 if x > 0 else -.055), y + .03, .002, 'foam')
    for k in range(16): y = -L + .02 + k * .093; w = .33 + m.r.uniform(-.008, .012); m.box(-w, y, .085, w, y + .085, .108, ('worn', 'timber', 'timberL', 'worn')[(k * 3) % 4])
    for s in (-1, 1): m.rod((s * .325, -L + .04, .122), (s * .325, L - .04, .122), .013, None, 'timberD', 6)
    for x in (-.3, .3): # posts at both sides, because the rope can lie at either
        for y in (-L + .02, L - .02): m.rod((x, y, .06), (x, y, .36), .018, .015, 'timberD', 7); m.cyl(x, y, .3, .335, .026, None, 'rope', 8)
    for x in (-.23, .23):
        for k in range(16):
            detail.nails(m, x, -L+.063+k*.093, .108, .011)
        for y in (-L+.02, L-.02):
            detail.lash(m, (.3 if x > 0 else -.3), y, .151)
    detail.prints(m, (-.084, -.583), (-.024, .612), .109, 7, 'scuff')

def pull(m, x, y, r, s): # a crescent on the water, open to the bow. It lies just beside the blade, so that you see where it holds
    n = 7; P = lambda t, q: (x + s * (q * math.sin(t) * .75 - r * .1), y + q * math.cos(t) * .55, .003)
    for k in range(n): a, b = .35 + k * 2.4 / n, .35 + (k + 1) * 2.4 / n; w = .026 * math.sin(math.pi * (k + .5) / n) + .008; m.add([P(a, r - w), P(b, r - w), P(b, r + w), P(a, r + w)], [(0, 1, 2, 3)], 'pullW')

# ---- the fishing boat: one man rows, one has the net ----
SMALL = [(-.54, .01, .004, .19), (-.43, .08, .045, .15), (-.22, .138, .1, .12), (.05, .15, .11, .114), (.3, .13, .09, .126), (.46, .075, .045, .16), (.52, .02, .01, .185)]
def boat(m, p, what='row'):
    n = 4; i = frame(p, n); hull(m, SMALL, ('tar', 'hull', 'sailR', 'hull')); what == 'bank' or foam(m, SMALL, i, what == 'row'); ribs(m, (-.18, .1, .32), .12, .105)
    if what == 'bank': m.rod((-.05, -.2, .1), (-.04, .3, .11), .009, None, 'woodL', 5); m.rod((.05, -.2, .1), (.03, .3, .11), .009, None, 'woodL', 5); m.ball(0, -.25, .09, .05, 'rope', .6, 9); m.basket(.02, .2, .06, .9); return
    # The catch, drive, finish and recovery pivot about the leather loops
    # on the gunwale. Both ends of the oar keep their distance from the pin.
    reach = (1, .5, 0, .5)[i] if what == 'row' else .5
    low = (0, 1, 0, -1)[i] if what == 'row' else 0
    pin = Vector((.15, .047, .125))
    seat = pin.y-.074
    dy, dz = .121-.318*reach, -.114-.05*low
    blade = pin + Vector((math.sqrt(.331**2-dy**2-dz**2), dy, dz))
    grip = pin.lerp(blade, -.39)
    def row(q):
        hands = [fixed(s*grip.x, seat-grip.y, grip.z) for s in (-1, 1)]
        pose = dict(hip=fixed(0, 0, .125), lean=-.19+.93*reach, nod=.22*reach,
                    feet=(fixed(-.056, -.136, .055), fixed(.056, -.136, .055)), hands=hands)
        body(q, pose, actor='rower', tunic='cream', skin='skinD', belt='wine', head='cap')
    put(m, row, 0, seat, 0, math.pi, 1)
    for s in (-1, 1):
        a,b,e = (Vector((s*x,y,z)) for x,y,z in (grip, pin, blade))
        m.rod(a, e, .01, None, 'woodL', 6)
        # Bind the loom at the gunwale. The painted blade follows the oar.
        m.rod(a.lerp(b, .88), b.lerp(e, .08), .014, None, 'rope', 6)
        m.rod(b.lerp(e, .72), b.lerp(e, .82), .017, .018, 'wine', 6)
        m.rod(b.lerp(e, .82), e, .018, .02, 'cut', 6)
    if what == 'row' and i in (1, 2): # the blades pull: a small bow of light water behind each of them
        for s in (-1, 1): pull(m, s * blade.x, blade.y + (.035 if i == 1 else .05), .08 if i == 1 else .066, s)
    if what == 'net':
        lift = .5-.5*math.cos(math.tau*p)
        hands = [(s*.033, -.18+.113*lift, .158+.166*lift+.034*s) for s in (-1, 1)]
        B = {}
        def draw_net(r):
            pose = brace(*hands, .73-.82*lift, .1, width=.052)
            grips = body(r, pose, actor='netter', tunic='wine', skin='skin', belt='yellow', hair='hair', hem='yellow')
            B.update({side: Vector((grips[side].x, grips[side].y, grips[side].z*TALL)) for side in ('left', 'right')})
        put(m, draw_net, 0, -.29, .055, 0, 1)
        base = Vector((0, -.29, .055))
        knot = base + (B['left']+B['right'])*.5 + Vector((0, -.051, -.035))
        for hand in (B['left'], B['right']):
            m.rod(base+hand, knot, .009, None, 'rope', 5)
        web(m, knot, (0, -.68, .003), .14, lift)
        m.basket(.02, .32, .06, .95)
        fishes(m, .02, .32, .14, .95, 6)
    else: m.ball(0, -.27, .1, .06, 'rope', .6, 9); [m.ball(.06 * math.cos(g), -.27 + .05 * math.sin(g), .115, .01, 'cream2', 1, 5) for g in range(6)]; put(m, lambda r: body(r, dict(hip=fixed(0, 0, .12), lean=.12, feet=(fixed(-.035, -.1, .055), fixed(.035, -.1, .055)), hands=[(-.04, -.09, .15), (.04, -.09, .15)]), actor='netter', tunic='wine', belt='yellow'), 0, .34, 0, 0, 1)

# ---- the sea ship with one square sail ----
SHIP = [(-.95, .02, .006, .42), (-.84, .11, .05, .33), (-.6, .21, .14, .25), (-.2, .27, .2, .215), (.25, .275, .2, .215), (.6, .22, .14, .26), (.82, .13, .06, .35), (.93, .04, .012, .47)]
def ship(m, p, moored=False):
    i = frame(p, 4 if not moored else 2); hull(m, SHIP, ('tar', 'tar', 'hull', 'hullL', 'hull')); foam(m, SHIP, i, not moored); m.rod((0, -.94, .1), (0, -1.0, .52), .022, .014, 'wood', 7); C = [(0, .92, .4), (0, 1.0, .55), (0, .96, .66), (0, .88, .66), (0, .87, .6)]; [m.rod(a, b, .02, .017, 'wood', 7) for a, b in zip(C, C[1:])] # a bent stern, like the neck of a goose
    ribs(m, (-.5, -.2, .1, .4), .235, .2); m.box(-.17, .56, .22, .17, .8, .235, 'woodL'); m.box(-.12, -.78, .24, .12, -.6, .255, 'woodL')
    detail.coil(m, -.022, -.689, .255, .063)
    detail.lash(m, 0, -.06, 1.2, .024)
    for k in range(9): good(m, 'pottery', -.13 + (k % 3) * .125, -.47 + k // 3 * .11, .05, 1.35, k)
    for k in range(6): good(m, 'grain', -.12 + (k % 3) * .12, .18 + k // 3 * .13, .06, 1.25, k)
    m.box(-.15, .42, .05, .15, .54, .2, 'cream2'); T = 1.3; m.rod((0, -.06, .05), (0, -.06, T), .024, .015, 'wood', 8); yard = T - .1; m.rod((-.46, -.08, yard), (.46, -.08, yard), .014, None, 'woodL', 7)
    for s in (-1, 1): [m.rod((0, -.06, T - .02), (s * .26, y, .22), .0035, None, 'rope', 3) for y in (-.25, .2)]
    m.rod((0, -.06, T - .02), (0, -.98, .5), .0035, None, 'rope', 3); m.rod((0, -.06, T - .02), (0, .84, .4), .0035, None, 'rope', 3); m.rod((0, -.06, T), (0, -.06, T + .05), .006, None, 'woodD', 4); m.add([(0, -.06, T + .05), (0, .1, T + .035 + .01 * (i % 2)), (0, -.06, T)], [(0, 1, 2)], 'wine')
    n, k = 10, 6
    if moored: # the sail is bound to the yard in bows
        for a in range(4): x = -.42 + a * .21; [m.rod((x + .21 * u / 4, -.08, yard - .02 - .07 * math.sin(math.pi * u / 4)), (x + .21 * (u + 1) / 4, -.08, yard - .02 - .07 * math.sin(math.pi * (u + 1) / 4)), .03 + .012 * math.sin(math.pi * (u + .5) / 4), None, 'sail', 7) for u in range(4)]; m.rod((x, -.08, yard + .02), (x, -.08, yard - .05), .009, None, 'rope', 5)
    else: # full of wind from behind
        deep = .2 + .02 * (i % 2); Q = lambda u, v: (-.44 + .88 * u, -.1 - deep * math.sin(math.pi * u) ** .7 * math.sin(math.pi * (.12 + .8 * v)), yard - .02 - .66 * v)
        for a in range(n):
            for b in range(k): m.add([Q(a / n, b / k), Q((a + 1) / n, b / k), Q((a + 1) / n, (b + 1) / k), Q(a / n, (b + 1) / k)], [(0, 1, 2, 3)], 'sailR' if b == 4 else 'sail')
        for s in (0, 1): m.rod(Q(s, 1), ((s * 2 - 1) * .24, .3, .24), .0035, None, 'rope', 3)
    for s in (-1, 1): m.rod((s * .105, .564, .52), (s * .3, .98, .0), .01, None, 'woodL', 5); m.rod((s * .25, .87, .13), (s * .3, .98, .0), .026, .03, 'woodL', 6)
    def steer(q): body(q, {**walk(0), 'lean': .16, 'hands': [fixed(s * .1125, -.1, .265) for s in (-1, 1)]}, tunic='ochre', mantle='blue', beard=True)
    put(m, steer, 0, .68, .235, 0, 1)
    def lookout(q): # one hand holds the stay before him
        pose = walk(0); pose['hands'][1] = fixed(.03, -.11, .406); body(q, pose, tunic='cream', skin='skinD', head='cap')
    moored or put(m, lookout, -.03, -.68, .255, 0, 1, actor='deckhand')

FIGURES = {'barge': barge, 'barge_full': lambda m, p: barge(m, p, True), 'barge_low': lambda m, p: barge(m, p, low=True), 'barge_low_full': lambda m, p: barge(m, p, True, True), 'raft': raft, 'boat_row': boat, 'boat_net': lambda m, p: boat(m, p, 'net'), 'ship': ship, 'ship_moored': lambda m, p: ship(m, p, True)}
FRAMES = {'barge': 4, 'barge_full': 4, 'barge_low': 4, 'barge_low_full': 4, 'raft': 4, 'boat_row': 4, 'boat_net': 4, 'ship': 4, 'ship_moored': 2}

# Pottery, wine, oil, barley and wool as loads: in the hands, on a cart and in a heap beside a house.
#
# At normal size a piece is twelve pixels wide. Colour alone does not carry that far, so each one has its own outline:
# pottery  wide red dishes, one in the other, a low bowl on top, and straw that sticks out between them
# wine     a tall thin pale jar with a pointed foot and a dark wax seal, always more than twice as high as it is wide
# oil      almost a ball, with two ears at a short neck. It stands in a net of dark grass
# barley   a sheaf with a narrow waist and a brush of ears: the brewer wants it in the ear. Grain stays in closed sacks
# wool     a square bale with two ropes that cut into it, and not every sheep is white
#
# The store, the granary, the quay and the boats use the same pieces. people.good() keeps the single jars for a household.
import math
from mathutils import Vector
from kit import S
S.update({
    'jarW': ('#ecd0a0', '#d9b985', 5, ''), 'waxW': ('#8f3049', '#742539', 7, ''),
    'jarO': ('#c6935a', '#a97845', 7, ''), 'jarOD': ('#96683a', '#7c532c', 7, ''), 'cork': ('#ead9b0', '#d2bd8f', 7, ''), 'netO': ('#5f5433', '#4a4127', 9, ''), 'netOL': ('#85764a', '#6e6139', 9, ''),
    'baleA': ('#dccba6', '#c8b58d', 11, ''), 'baleB': ('#b39a7c', '#9b8367', 11, ''), 'baleC': ('#8f8780', '#79716b', 11, ''), 'baleR': ('#5a4330', '#463424', 7, ''),
    'dishD': ('#6e2f24', '#57241c', 7, ''), 'dishL': ('#de8f68', '#c97a55', 6, ''), 'pad': ('#dfc377', '#c7a859', 11, ''),
    'earB': ('#d3ae52', '#b9933c', 9, ''), 'earBD': ('#b58a35', '#976f27', 9, ''), 'earBG': ('#7f8f45', '#687837', 9, ''), 'sheafT': ('#56713a', '#455c2e', 7, ''), 'tray': ('#8a6338', '#704e2a', 11, ''),
})
WARES = ('pottery', 'wine', 'oil', 'barley', 'wool')
TAU = math.tau


def straw(m, x, y, z, r, k, i):
    for j in range(6):
        a = j*TAU/6+i*1.3; c, s = math.cos(a), math.sin(a)
        m.rod((x+r*.7*c, y+r*.7*s, z+.012*k), (x+(r+.024*k)*c, y+(r+.024*k)*s, z+(.002+.02*(j % 2))*k), .008*k, .004*k, 'pad', 4)


def pottery(m, x, y, z=0, k=1, i=0, high=None):
    n = high or (4, 3, 5)[i % 3]; r = .084*k; straw(m, x, y, z, r, k, i)
    for j in range(n):
        h = z+j*.027*k; m.cyl(x, y, h, h+.02*k, .05*k, .06*k, 'dishD', 12)
        m.turn(x, y, h+.009*k, [(.058*k, 0), (r, .014*k), (r, .019*k), (.07*k, .019*k)], 'dishL' if j % 2 else 'samian', 14)
    h = z+n*.027*k
    m.turn(x, y, h-.004*k, [(.026*k, 0), (.05*k, .02*k), (.057*k, .052*k), (.045*k, .052*k), (.03*k, .028*k)], 'samian', 12)
    m.cyl(x, y, h+.038*k, h+.041*k, .044*k, None, 'dishD', 12)
    for a in (.6, 2.2, 3.9, 5.3): m.rod((x, y, h+.035*k), (x+.05*k*math.cos(a+i), y+.05*k*math.sin(a+i), h+.07*k), .012*k, .006*k, 'pad', 5) # packed in straw


def wine(m, x, y, z=0, k=1, i=0, way=(0, 0, 1)):
    """A slow curve from the sharp foot to the shoulder. Two long handles stand close to the neck. way = where the mouth points."""
    d = Vector(way).normalized(); o = Vector((x, y, z)); side = Vector((1, 0, 0))-d*d.x; side = side.normalized() if side.length > .3 else Vector((0, 1, 0))
    P = lambda h, e=0: o+(d*h+side*e)*k
    rows = ((0, .008), (.03, .02), (.08, .039), (.135, .046), (.172, .041), (.196, .02), (.262, .016), (.27, .023), (.284, .023))
    for (a, r), (b, s) in zip(rows, rows[1:]): m.rod(P(a), P(b), r*k, s*k, 'jarW', 11)
    m.rod(P(.276), P(.302), .02*k, .017*k, 'waxW', 8); m.rod(P(.166), P(.176), .0435*k, .0415*k, 'waxW', 11)
    for s in (-1, 1): m.rod(P(.258, s*.012), P(.25, s*.037), .0085*k, None, 'jarW', 5); m.rod(P(.25, s*.037), P(.176, s*.034), .0085*k, None, 'jarW', 5)


def oil(m, x, y, z=0, k=1, i=0, ears=None):
    """Almost a ball. Two thick ears at a short narrow neck, a pale stopper, and a net of grass rope only where it stands.
    ears = the angle at which they stand out. In a heap all turn them across the picture, so that one sees the light through them."""
    ball = [(.082*math.sin(t*math.pi/10), .084-.084*math.cos(t*math.pi/10)) for t in range(1, 10)]
    m.turn(x, y, z, [(r*k, h*k) for r, h in ball], 'jarO', 14)
    m.turn(x, y, z, [(r*k, h*k) for r, h in ((.021, .16), (.018, .208), (.03, .214), (.03, .226))], 'jarOD', 9); m.cyl(x, y, z+.224*k, z+.246*k, .02*k, .016*k, 'cork', 7)
    g = .4*(-1)**i if ears is None else ears; c, s = math.cos(g), math.sin(g)
    for e in (-1, 1):
        p = [(x+e*q*c*k, y+e*q*s*k, z+h*k) for q, h in ((.02, .212), (.06, .216), (.076, .19), (.062, .135))]
        for a, b in zip(p, p[1:]): m.rod(a, b, .012*k, None, 'jarOD', 6)
    m.turn(x, y, z, [(.042*k, 0), (.062*k, .014*k), (.081*k, .042*k), (.086*k, .06*k), (.078*k, .061*k)], 'netO', 14)
    for j in range(14): a = j*TAU/14; b = a+TAU/14; m.rod((x+.084*k*math.cos(a), y+.084*k*math.sin(a), z+(.056 if j % 2 else .03)*k), (x+.084*k*math.cos(b), y+.084*k*math.sin(b), z+(.03 if j % 2 else .056)*k), .008*k, None, 'netOL', 4)


def barley(m, x, y, z=0, k=1, i=0, way=(0, 0, 1)):
    """A sheaf: cut stalks, a green band at the waist, and a brush of ears with long awns. way = where the ears point."""
    d = Vector(way).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); o = Vector((x, y, z))
    P = lambda h, r, a, drop=0: o+(d*h+(u*math.cos(a)+w*math.sin(a))*r)*k-Vector((0, 0, drop*k))
    m.rod(o, P(.078, 0, 0), .047*k, .021*k, 'pad', 10); m.rod(P(.078, 0, 0), P(.13, 0, 0), .021*k, .044*k, 'pad', 10)
    m.rod(P(.068, 0, 0), P(.087, 0, 0), .026*k, None, 'sheafT', 9)
    for j in range(9): a = j*TAU/9+i; m.rod(P(-.006, .043, a), P(.06, .027, a), .008*k, None, 'earBD' if j % 2 else 'earB', 4)
    for j in range(15):
        a, r = j*2.4+i, .014*math.sqrt(j); hang = .012*(r > .03)
        p, q, t = P(.118, r*.8, a), P(.178-r*.35, r*1.35, a, hang), P(.222-r*.6, r*1.85, a, hang*2.4)
        m.rod(p, q, .0135*k, .015*k, ('earB', 'earBD', 'earB', 'earBG')[j % 4], 6); m.rod(q, t, .01*k, .002*k, 'earB' if j % 3 else 'earBD', 4)


def wool(m, x, y, z=0, k=1, i=0, across=False):
    """A cushion that bulges between its ropes."""
    mt = ('baleA', 'baleB', 'baleA', 'baleC')[i % 4]; L, W, H = .098*k, .07*k, .115*k
    put = (lambda u, v, h: (x-v, y+u, z+h)) if across else (lambda u, v, h: (x+u, y+v, z+h)); n = 16; E = lambda c: math.copysign(abs(c)**.45, c)
    rows = ((-1, .55), (-.9, .88), (-.68, 1.03), (-.46, .86), (-.2, 1.06), (.2, 1.06), (.46, .86), (.68, 1.03), (.9, .88), (1, .55))
    V = [put(L*t, W*g*E(math.cos(j*TAU/n)), H/2*(1+g*E(math.sin(j*TAU/n)))) for t, g in rows for j in range(n)]
    m.add(V, [(j*n+q, (j+1)*n+q, (j+1)*n+(q+1) % n, j*n+(q+1) % n) for j in range(len(rows)-1) for q in range(n)]+[tuple(range(n)), tuple(range((len(rows)-1)*n, len(rows)*n))[::-1]], mt)
    for t in (-.46, .46):
        ring = [put(L*t, W*.93*E(math.cos(j*TAU/n)), H/2*(1+.95*E(math.sin(j*TAU/n)))) for j in range(n)]
        for j in range(n): m.rod(ring[j], ring[(j+1) % n], .0115*k, None, 'baleR', 4)
    for t, v, h in ((-.97, .3, .7), (.95, -.35, .35), (.05, .6, 1.02)): m.ball(*put(L*t, W*v, H*h), .021*k, mt, .8, 6) # a lock that came loose


THINGS = {'pottery': pottery, 'wine': wine, 'oil': oil, 'barley': barley, 'wool': wool}
def thing(m, what, x, y, z=0, k=1, i=0): THINGS[what](m, x, y, z, k, i)


# ---------- in two hands, on a cart, on the ground ----------
HELD = {'pottery': (.95, .035), 'wine': (.98, .1), 'oil': (.9, .065), 'barley': (.95, .07), 'wool': (.98, .04)} # size, and how far it hangs below the hands
def cart(m, what, half=False):
    """The bed goes from x -.16 to .16, y .1 to .6, z = .19."""
    cut = lambda spots, n: spots[:n] if half else spots
    if what in ('pottery', 'wine', 'oil'): m.box(-.155, .1, .19, .155, .6, .212, 'straw')
    if what == 'pottery':
        for i, (x, y) in enumerate(cut([(-.076, .18), (.078, .18), (-.078, .35), (.076, .35), (-.076, .52), (.078, .52)], 3)): pottery(m, x, y, .205, .98, i, (5, 4, 3, 6, 4, 5)[i])
    if what == 'wine': # they lean in two rows against a rail, so that the points stand in the straw
        for i, (x, y) in enumerate(cut([(s*.078, .15+j*.125) for j in range(4) for s in (-1, 1)], 3)): wine(m, x, y, .2, 1.08, i, (0, .22, 1))
        for x in (-.163, .163): m.rod((x, .12, .345), (x, .33 if half else .62, .345), .009, None, 'woodL', 5)
    if what == 'oil':
        for i, (x, y) in enumerate(cut([(-.08, .19), (.08, .19), (-.08, .37), (.08, .37), (-.08, .54), (.08, .54)], 2)): oil(m, x, y, .2, .9, i+i//2)
    if what == 'barley':
        for i, (x, y) in enumerate(cut([(s*.02, .15+.1*j) for j in range(5) for s in (-1, 1)], 4)): s = math.copysign(1, x); barley(m, x-.03*s, y, .235, .98, i, (s, .1, .04)) # they lie across, with the ears over the side boards
        for i, y in enumerate(() if half else (.2, .34, .48)): barley(m, .09*(-1)**i, y, .315, .98, i+3, (-(-1)**i, .12, .03))
    if what == 'wool':
        for i, y in enumerate(cut([.165, .315, .465, .58], 2)[:3 if not half else 2]): wool(m, 0, y+.01*i, .19, 1.35, i)
        if not half: wool(m, 0, .245, .345, 1.25, 3); wool(m, 0, .4, .345, 1.25, 0)


def heap(what):
    """One, three and five pieces. The heap is widest across the picture."""
    def draw(m, f, v):
        k = {'pottery': 1.15, 'wine': 1.2, 'oil': 1.05, 'barley': 1.2, 'wool': 1.15}[what]
        at = {1: ((0, 0, 0),), 2: ((-.1, .02, 0), (.1, .03, 0), (0, -.1, 0)), 3: ((-.19, .05, 0), (0, .09, 0), (.19, .05, 0), (-.095, -.09, 0), (.095, -.09, 0))}[f]
        if what == 'wool': at = {1: ((0, 0, 0),), 2: ((-.125, 0, 0), (.125, 0, 0), (0, 0, 1)), 3: ((-.125, .09, 0), (.125, .09, 0), (-.125, -.09, 0), (.125, -.09, 0), (0, .03, 1))}[f]
        turn = lambda x, y: (x*.7071-y*.7071, x*.7071+y*.7071)
        if what == 'wine': lean_to(m, f, k, turn); return
        for i, (x, y, up) in enumerate(at):
            a, b = turn(x, y)
            if what == 'wool': m.at(a, b, up*.13); wool(m, 0, 0, 0, k, i+(f == 3)); m.at()
            elif what == 'oil': oil(m, a, b, 0, k, i, math.pi/4)
            else: thing(m, what, a, b, 0, k, i)
    return draw


def lean_to(m, f, k, turn):
    """This jar cannot stand by itself. A few lean on each other in a bed of straw, others lie in front of them.
    Each row: the foot across and into the picture, how far the mouth leans across, into it and up."""
    jars = {1: ((-.02, .03, .3, .25, 1), ),
            2: ((-.12, .06, .42, .12, 1), (.1, .07, -.34, .2, 1), (-.13, -.1, 1, .16, .1)),
            3: ((-.2, .09, .36, .1, 1), (-.02, .12, -.1, .22, 1), (.17, .09, -.42, .12, 1), (.03, .02, -.3, .1, 1), (-.24, -.09, 1, -.12, .1), (.2, -.13, -1, .24, .2))}[f]
    w = (.1, .2, .28)[f-1]; r = m.r
    for j in range(16*f+8): # the bed: loose straw, thicker in the middle
        t = r.uniform(-1, 1); x, y = w*t, r.uniform(-.13, .15)*(1-.45*t*t); g = r.uniform(0, 3.14); q = .05; a, b = turn(x-q*math.cos(g), y-q*math.sin(g)*.6), turn(x+q*math.cos(g), y+q*math.sin(g)*.6); z = r.uniform(.008, .03)
        m.rod((*a, z), (*b, r.uniform(.006, .045)), .011, .006, 'pad' if j % 4 else 'earBD', 4)
    for i, (x, y, u, v, up) in enumerate(jars): wine(m, *turn(x, y), .008 if up > .5 else .058, k*(1 if i % 2 else .96), i, (*turn(u, v), up))


# ---------- on a porter ----------
def hang(m, what, x, y):
    """At one end of a yoke. The ropes come together .215 above the ground."""
    i = int(x > 0)
    if what == 'pottery': # a flat tray
        m.turn(x, y, .125, [(.07, 0), (.1, .018), (.09, .018)], 'tray', 12); pottery(m, x, y, .137, .98, i, 4)
    if what == 'wine': wine(m, x, y, .055, 1.1, i)
    if what == 'oil': oil(m, x, y, .085, 1.02, i)


def on_back(m, what, up):
    if what == 'barley': # three sheaves on his shoulder. The ears hang behind him
        for i, (x, h) in enumerate(((.1, .01), (.165, .015), (.132, .06))): barley(m, x, -.13, .335+h+up, 1.25, i, (0, 1, .1))
    if what == 'wool': # a bale as wide as he is
        wool(m, 0, .125, .225+up, 1.42, 0)
        for s in (-1, 1): m.rod((s*.062, .05, .39+up), (s*.045, -.02, .41+up), .008, None, 'baleR', 5)


# ---------- in a bay of the store or the granary ----------
def stock(m, what, f, high, w):
    """f = 1 to 3. Under the roof the rows go up as steps, and the third stands on a shelf. In the yard the heap grows."""
    def shelf(y, z):
        m.box(-w/2-.012, y-.094, z-.024, w/2+.012, y+.095, z, 'woodL')
        for x in (-w/2, w/2): m.box(x-.012, y-.072, 0, x+.012, y-.038, z-.024, 'wood')
    row = lambda gap, n=0: [(j-((n or int(w/gap))-1)/2)*gap for j in range(n or int(w/gap))]
    if high:
        gap, k, top = {'pottery': (.178, .95, .25), 'wine': (.105, .8, .29), 'oil': (.18, .86, .25), 'barley': (.15, .92, .29), 'wool': (.172, 1.05, .25)}[what]
        for q in range(f):
            y, z = ((.06, 0), (.26, .12), (.02, top))[q]
            if q: shelf(y, z)
            for j, x in enumerate(row(gap)):
                if what == 'pottery': pottery(m, x, y, z, k, j+q, (5, 6, 4)[(j+q) % 3])
                elif what == 'wine': wine(m, x, y-.02, z, k, j, (.05*(-1)**j, .16, 1))
                elif what == 'wool': wool(m, x, y, z, k, j+q, True); q or wool(m, x, y, .118, k, j+2, True)
                else: thing(m, what, x, y, z, k, j+q)
        return
    if what == 'pottery': # stacks as high as a knee, then as a belt
        for q in range(3):
            for j, x in enumerate(row(.19)): pottery(m, x+.03*(q % 2), .1+q*.19, 0, 1.08, j+q, (3, 6, 9)[f-1]-(j*2+q) % 3)
    elif what == 'wine': # rows that lean on a rail
        for q in range(f+1):
            y = .08+q*.16; z = .22
            for j, x in enumerate(row(.112)): wine(m, x, y-.045, 0, 1.05, j, (.07*(-1)**(j+q), .24+.04*(j % 3), 1))
            if q == f or q == 0: m.rod((-w/2, y+.05, z), (w/2, y+.05, z), .013, None, 'woodL', 6); [m.rod((x, y+.055, 0), (x, y+.05, z), .014, None, 'wood', 6) for x in (-w/2, 0, w/2)]
        m.box(-w/2, .0, 0, w/2, .12+f*.17, .012, 'straw')
    else:
        gap, step, tall, rows, k = {'oil': (.19, .18, .135, 3, 1), 'wool': (.168, .235, .122, 3, 1.1)}[what]; n = int((w+.04)/gap)
        for h in range(f):
            for q in range(rows-h):
                for j in range(n-h):
                    x, y = (j-(n-h-1)/2)*gap+.012*(q % 2), .1+(q+h/2)*step
                    if what == 'oil': oil(m, x, y, h*tall, k, j+q)
                    else: wool(m, x, y, h*tall, k, {1: 1, 5: 3}.get((j*3+q*4+h) % 7, 0), True) # most sheep are white


# ---------- on the quay and in a hull ----------
def waits(m, f, z, deck):
    """What waits on the quay for a ship: 2 to 4. Pottery at the back of the pavement, wool on the planks."""
    for i in range((0, 0, 3, 5, 8)[f]): pottery(m, -.76+(i % 4)*.185+.05*(i//4), .78-i//4*.19, z, 1.25, i, (4, 6, 3, 5)[i % 4])
    if f > 2:
        for i, (x, y, h) in enumerate(((-.7, -.24, 0), (-.42, -.22, 0), (-.68, -.42, 0), (-.56, -.27, 1), (-.4, -.43, 0))[:2 if f == 3 else 5]): wool(m, x, y, deck+h*.15, 1.3, i)


def cargo(m, what, spots, z, k):
    for i, (x, y) in enumerate(spots): pottery(m, x, y, z, k, i, (4, 3, 5)[i % 3]) if what == 'pottery' else wine(m, x, y, z, k, i, (.1*(-1)**i, .12+.05*(i % 3), 1)) if what == 'wine' else thing(m, what, x, y, z, k, i)

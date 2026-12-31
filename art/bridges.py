# Crossings: planks, a low and a high timber bridge, their ends, and the ferry.
# One part is one tile long. Its way goes along y; the near end of its bay, where the pier stands, is at -y. The game puts the parts
# together: src/view/crossings.ts. z = 0 is the top of the deck for all that hangs from it, and the water for a pier.
# People walk between the rails, so each rail is a picture of its own: variant 0 at +x, variant 1 at -x.
import math
from kit import S
import detail_fittings as detail
import public_crossings as crossing

S.update({
 'gap': ('#2f3b40', '#283338', 7, ''), 'ropeD': ('#6b4a32', '#5a3c29', 9, ''), 'timber': ('#87775f', '#766750', 7, ''), 'timberL': ('#a5957b', '#938268', 7, ''), 'timberD': ('#5f5040', '#4f4132', 7, ''), 'wet': ('#43372a', '#32281f', 9, ''), 'slime': ('#565a3f', '#474a33', 9, ''), 'worn': ('#998a72', '#887962', 7, ''),
})
LEVEL = 36 / 48.99 # one level of the ground: 36 pixels
WIDE = .4 # half of the deck
RAIL = .375
SOLE, HALF, START, MIDDLE = 1, 2, 3, 4 # a bay of one tile, half a bay of two, the end and the middle of a bay of three
END = .5
BOX = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)] # the faces of a beam from its eight corners

def log(m, a, b, r, mt='timber', n=8): m.rod(a, b, r, r * .94, mt, n)
def beam(m, x, y0, z0, y1, z1, w, h, mt='timber'):
    """A squared beam in the plane of the way, from (y0, z0) to (y1, z1)."""
    L = math.hypot(y1 - y0, z1 - z0); ny, nz = -(z1 - z0) / L * h / 2, (y1 - y0) / L * h / 2
    P = [(x + s * w / 2, y + k * ny, z + k * nz) for y, z in ((y0, z0), (y1, z1)) for s in (-1, 1) for k in (-1, 1)]
    m.add(P, BOX, mt)

def planks(m, y0=-END, y1=END, slope=None, skip=()):
    """Boards across the way, with a dark gap between them."""
    n = round((y1 - y0) / .1); z = slope or (lambda y: 0)
    for i in range(n):
        if i in skip: continue
        a, b = y0 + (y1 - y0) * i / n + .006, y0 + (y1 - y0) * (i + 1) / n - .006; l, r = (WIDE + m.r.uniform(-.012, .022) for _ in 'lr'); mt = m.r.choice(('worn', 'timber', 'worn', 'timberL', 'timber')); up = m.r.uniform(-.004, .004)
        P = [(x, y, z(y) + h + up) for y in (a, b) for x in (-l, r) for h in (-.03, 0)]; m.add(P, BOX, mt)
        y = (a+b)/2
        if not slope: crossing.board(m, i, y, z(y)+up)
        for x in (-.329, .329): detail.nails(m, x, y, z(y)+up, .012)
        for x in (-.209, .207):
            if i%4 == 2: continue
            u = .013*math.sin(1.7*i)
            m.rod((x+u, a+.003, z(a)+up), (x+u-.014, b-.003, z(b)+up), .007, None, 'scuff', 5)
def stringers(m, y0=-END, y1=END, mt='timber'): # the long beams under the boards
    for x in (-.33, 0, .33): m.box(x - .035, y0, -.125, x + .035, y1, -.03, mt)
    m.box(-WIDE + .03, y0, -.036, WIDE - .03, y1, -.031, 'timberD')

def under(m, f, high):
    """What carries the bay from below. Each length has its own way: knees, a peak, or a flat arch of three beams."""
    low = -.6 if high else -.46; w = .055
    for x in (-.33, .33):
        if f == SOLE: beam(m, x, -.5, low * .72, -.14, -.12, w, .05); beam(m, x, .5, low * .72, .14, -.12, w, .05)
        if f == HALF: beam(m, x, -.5, low, .5, -.15, w, .06); m.box(x - .03, .44, -.24, x + .03, .5, -.1, 'timber')
        if f == START: beam(m, x, -.5, low, .5, -.165, w, .065); beam(m, x, -.02, -.12, -.02, low * .62, .04, .04)
        if f == MIDDLE: m.box(x - .032, -.5, -.2, x + .032, .5, -.125, 'timber'); m.box(x - .036, -.03, -.215, x + .036, .03, -.12, 'timberD')
    if f == START: m.box(-.36, .4, -.2, .36, .47, -.13, 'timberD')

def deck(high):
    def draw(m, f, v): # v: 0 ready, 1 the frame of a building site, 2 broken
        if v < 2: stringers(m); under(m, f, high)
        if v == 0: planks(m)
        if v == 1: planks(m, skip=(1, 2, 4, 5, 6, 8, 9)); [m.box(-.3 + k * .04, -.2 + k * .12, .004, .28 + k * .03, -.12 + k * .12, .03, 'timberL') for k in range(2)]
        if v == 1:
            for x in (-.33, .33):
                for y in (-.451, .241): detail.nails(m, x, y, -.03)
            detail.line(m, [(-.33, -.272, -.04), (.33, -.27, -.04), (.33, .119, -.04)], .011, 'rope')
        if v == 2: broken(m, f, high)
        crossing.deck(m, f, v)
    return draw
def broken(m, f, high): # one long board for people. What is left of the bay stands at its piers
    ends = {SOLE: (-1, 1), HALF: (-1,), START: (-1,), MIDDLE: ()}[f]
    for s in ends:
        for x, far in ((-.33, .3), (0, .16), (.33, .24)): m.add([(x + a * .035, s * y, z) for y in (.5, .5 - far) for a in (-1, 1) for z in ((-.125, -.03) if y == .5 else (-.105, -.055))], BOX, 'timber')
        for k in range(2): m.box(-WIDE + k * .06, s * (.5 - k * .1 - .006), -.03, WIDE - k * .16, s * (.5 - k * .1 - .094), 0, ('worn', 'timber')[k])
        for x in (-.33, .33): beam(m, x, s * .5, -.6 if high else -.46, s * .3, -.42 if high else -.3, .055, .055, 'timberD')
    for x, mt in ((-.075, 'timberL'), (.03, 'worn')): m.box(x - .045, -.5, -.028, x + .05, .5, .004, mt)
    for y in (-.25, .25): m.box(-.14, y - .02, -.05, .12, y + .02, -.028, 'timberD')
    for y in (-.25, .25):
        for x in (-.075, .03): detail.nails(m, x, y, .004, .011)
    for s in ends:
        for x in (-.313, .229):
            detail.nails(m, x, s*.446, 0)
            m.rod((x, s*.331, -.011), (x+.027, s*.248, -.036), .018, .003, 'cut', 5)

def deckworn(m, f, v): # lies on the deck of a timber bridge in its last year: two dark boards, one that has turned, and gaps. f: two kinds
    m.r.seed(f * 5); n = 10
    for i, x0, x1, turn, mt in (((2, -.4, .4, 0, 'timberD'), (3, -.4, .06, 0, 'gap'), (6, -.4, .4, .05, 'timberL'), (7, .1, .4, 0, 'gap')), ((1, -.4, .1, 0, 'gap'), (4, -.4, .4, -.06, 'timberD'), (5, -.4, .4, 0, 'timberD'), (8, -.05, .4, 0, 'gap')))[f - 1]:
        y = -.5 + (i + .5) / n; m.at(0, y, 0, turn); m.box(x0, -.043, .001 if mt == 'gap' else .004, x1, .043, .006 if mt == 'gap' else .016, mt)
        if mt != 'gap':
            for x in (-.33, .33): detail.nails(m, x, 0, .016)
            m.rod((x1-.19, -.018, .016), (x1-.01, -.034, .016), .008, None, 'cut', 5)
        m.at()
    m.rod((-.2, -.02, .03), (.12, .16, .03), .012, None, 'timberL', 5) if f == 1 else None
def rail(high):
    def draw(m, f, v): # v: 0 at +x, 1 at -x
        x = RAIL if v == 0 else -RAIL; top = .27; post = lambda y, h=top: m.box(x - .021, y - .021, -.09, x + .021, y + .021, h, 'timber'); bar = lambda z, y0=-.5, y1=.5, r=.016: log(m, (x, y0, z), (x, y1, z), r, 'timberL', 6)
        log(m, (x, -.5, .018), (x, .5, .018), .022, 'timberD', 6) # a kerb of round wood
        for y in (-.5, .5):
            post(y)
            detail.lash(m, x, y, .072, .031)
            detail.lash(m, x, y, top-.023, .03)
            m.rod((x-.033, y, .164), (x+.033, y, .164), .012, None, 'iron', 7)
        crossing.rail(m, x, f, high)
        if not high: # the hand rail goes up to the middle of a longer bay, like a flat bow
            arch = lambda z0, z1, d=0, r=.016: [log(m, (x, -.5 + k * .25, z0 + (z1 - z0) * math.sin(k * math.pi / 8) - d), (x, -.25 + k * .25, z0 + (z1 - z0) * math.sin((k + 1) * math.pi / 8) - d), r, 'timberL', 6) for k in range(4)]
            if f == SOLE: bar(top - .015)
            if f == HALF: arch(top - .015, .4); arch(top - .015, .4, .13, .012); post(0, .355); post(.5, .44)
            if f == START: arch(top - .015, .42); post(0, .37); beam(m, x, -.48, .05, .48, .36, .022, .028)
            if f == MIDDLE: bar(.42); beam(m, x, -.48, .05, .48, .38, .022, .028); beam(m, x, .48, .05, -.48, .38, .022, .028); post(-.5, .45); post(.5, .45)
            return
        # The high bridge hangs in two frames beside the way: the longer the bay, the larger the frame.
        if f == SOLE: bar(top - .015); bar(top - .13, r=.013); post(0)
        if f == HALF: beam(m, x, -.5, .03, .5, .56, .05, .055, 'timber'); m.box(x - .028, .445, -.1, x + .028, .5, .6, 'timber'); bar(top - .03, -.1, .5); post(-.1, .22)
        if f == START: beam(m, x, -.5, .03, .47, .62, .05, .06, 'timber'); m.box(x - .028, .44, -.1, x + .028, .5, .66, 'timber'); bar(top - .03, -.12, .5); post(-.12, .22); bar(.6, .44, .5, .026)
        if f == MIDDLE: m.box(x - .026, -.5, .585, x + .026, .5, .64, 'timber'); beam(m, x, -.49, .05, .49, .57, .03, .036); beam(m, x, .49, .05, -.49, .57, .03, .036); [m.box(x - .026, y - .026, -.1, x + .026, y + .026, .62, 'timber') for y in (-.5, .5)]
    return draw

def pier(high):
    def draw(m, f, v): # f: 1 in the water, 2 a level above it. v: 0 ready, 1 piles that are not yet driven to one height. It stands across the way, at y = 0
        r = .052 if high else .044; X = (-.33, 0, .33); lean = .06 if high and f == 1 else 0; L = LEVEL
        for k, x in enumerate(X):
            s = (x > 0) - (x < 0); foot = x + s * lean; top = L - (.125 if v == 0 else (.12, .3, .2)[k])
            if f == 1: m.rod((foot, 0, -.02), (foot - s * lean * .3, 0, .13), r * 1.08, r * 1.05, 'wet', 9); m.rod((foot - s * lean * .3, 0, .13), (foot - s * lean * .4, 0, .19), r * 1.05, r * 1.03, 'slime', 9); m.rod((foot - s * lean * .4, 0, .19), (x, 0, top if v else L), r * 1.03, r, 'timber', 9)
            else: m.rod((x, 0, -.02), (x, 0, L), r, r * .97, 'timber', 9)
            if f == 1:
                m.cyl(foot-s*lean*.221, 0, .081, .101, r*1.14, None, 'slime', 9)
            crossing.pile(m, x, foot, r, top, f, v)
            detail.lash(m, x, 0, top-.051, r*1.078)
            if v: m.cyl(x, 0, top, top + .008, r * .85, None, 'cut', 9)
        if v: return
        if high or f == 2: beam2(m, (-.36, 0, .1 if f == 1 else .06), (.36, 0, L - .1), .03, 'timberD'); beam2(m, (.36, .0, .1 if f == 1 else .06), (-.36, 0, L - .1), .03, 'timber')
        else: beam2(m, (-.38, 0, .3), (.38, 0, .3), .03, 'timberD')
        m.box(-.43, -.05, L - .06, .43, .05, L - .0, 'timberD') if f == 2 else None
    return draw
def beam2(m, a, b, r, mt): m.rod(a, b, r, None, mt, 6)
def pierhead(m, f, v):
    m.box(-.44, -.06, -.2, .44, .06, -.125, 'timberD'); [m.box(x - .012, -.066, -.19, x + .012, .066, -.135, 'iron') for x in (-.33, .33)] # the cross beam on the piles, below the deck
    for x in (-.33, 0, .33):
        for s in (-1, 1):
            m.rod((x, s*.057, -.156), (x, s*.074, -.156), .012, None, 'cut', 6)

    for x in (-.414, .414):
        m.box(x-.015, -.064, -.202, x+.015, .064, -.123, 'iron')
        for d in (-1, 1):
            m.ball(x, d*.065, -.163, .014, 'bronzeL', 1, 7)

# ---- on the bank ----
def wedge(m, x0, x1, y0, y1, z0, z1, low, mt): # a slope from (y0, z0) to (y1, z1), filled down to "low"
    m.add([(x0, y0, low), (x1, y0, low), (x1, y1, low), (x0, y1, low), (x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)
def bank(m, f, v): # the water is at -y. z = 0 is the ground of the tile. f: 1 level, 2 a slope of one level, 3 a level of fill below a slope, 4 a building site
    L = LEVEL
    crossing.abutment(m, f, L)
    if f == 1:
        m.box(-.42, -.5, -.02, .42, .5, .004, 'earth'); planks(m, -.5, .1); [m.box(s * .43 - .03, -.5, -.12, s * .43 + .03, .22, .035, 'timberD') for s in (-1, 1)]; m.box(-.45, .1, -.05, .45, .16, .02, 'timberD')
    if f == 2:
        wedge(m, -.4, .4, -.5, .5, L - .035, -.03, -.05, 'earth'); planks(m, -.5, .5, lambda y: L * (.5 - y)); cribs(m, lambda y: L * (.5 - y))
    if f == 3: m.box(-.41, -.5, 0, .41, .5, L, 'earth'); cribs(m, lambda y: L)
    if f == 4:
        [m.pole(x, y, .22, .014, 'timberL') for x in (-.42, .42) for y in (-.45, .4)]; m.logs(-.3, .08, .3, 4, 2, .045, 'timber'); [m.box(-.3, -.35 + k * .07, .0 + (k % 2) * .025, .32, -.29 + k * .07, .024 + (k % 2) * .025, 'timberL') for k in range(4)]; m.rod((-.42, -.45, .17), (.42, -.45, .17), .005, None, 'rope', 4)
    if f == 4:
        detail.coil(m, -.275, -.331, .013)
        for x in (-.42, .42):
            for y in (-.45, .4):
                detail.lash(m, x, y, .164)
                m.rod((x, y, .164), (x, -.043, .152), .007, None, 'rope', 5)
SLATS = 6 # on one tile, so that they go on evenly over the next one
def slope(m, y0, y1, z0, z1, wide, slats):
    """A way for carts, from (y0, z0) up to (y1, z1): long boards along the way. Thin slats hold the hooves in the middle, and the
    wheels go on the bare boards beside them. Dark slats from side to side would look like a stair."""
    Z = lambda y: z0 + (z1 - z0) * (y - y0) / (y1 - y0); lift = math.hypot(1, (z1 - z0) / (y1 - y0)); n = 6; w = 2 * wide / n; put = lambda x, X, y, Y, h, H, mt: m.add([(a, b, Z(b) + c) for b in (y, Y) for a in (x, X) for c in (h, H)], BOX, mt)
    put(-wide, wide, y0, y1, -.04, -.028, 'timberD')
    for k in range(n): put(-wide + k * w + .007, -wide + (k + 1) * w - .007, y0, y1, -.028, 0, ('timberL', 'worn', 'timberL', 'worn', 'timberL', 'worn')[(k + m.r.randrange(2)) % 6])
    for k in range(slats): y = y0 + (y1 - y0) * (k + .5) / slats; put(-.19, .19, y - .009, y + .009, 0, .008 * lift, 'timber')
    for s in (-1, 1):
        for x in (.238, .258):
            put(s*x, s*(x+.011), y0, y1, .001, .003, 'scuff')
        for k in range(slats):
            y = y0+(y1-y0)*(k+.5)/slats
            detail.nails(m, s*.161, y, Z(y)+.009*lift, .011)
def ramp(m, f, v): # the slope of a bridge for carts: one level on one tile, on earth between round wood. The water is at -y
    L = LEVEL; top = lambda y: L * (.5 - y); wedge(m, -.4, .4, -.5, .5, L - .035, -.03, -.05, 'earth'); cribs(m, top); slope(m, -.5, .5, L, 0, .37, SLATS)
    crossing.abutment(m, 2, L)
    for s in (-1, 1): log(m, (s * .395, -.5, L + .012), (s * .395, .5, .012), .024, 'timberD', 6)
def cribs(m, top): # round wood holds the earth at both sides and in front
    for s in (-1, 1):
        for k in range(9):
            z = .045 + k * .083; y1 = .5
            while y1 > -.5 and top(y1) < z + .03: y1 -= .04
            if y1 > -.42: log(m, (s * .415, -.5, z), (s * .415, y1, z), .04, ('timber', 'timberD', 'timber')[k % 3], 8)
        for y in (-.42, -.02, .32):
            if top(y) > .1: m.box(s * .46 - .02, y - .022, 0, s * .46 + .02, y + .022, top(y) + .02, 'timberD')
    for k in range(9):
        z = .045 + k * .083
        if z < top(-.5) - .02: log(m, (-.43, -.47, z), (.43, -.47, z), .04, ('timberD', 'timber')[k % 2], 8)
    for s in (-1, 1):
        for y in (-.42, -.02, .32):
            if top(y) > .1:
                detail.lash(m, s*.46, y, top(y)-.065, .03)
                detail.nails(m, s*.46, y, top(y)+.02, .012)
def bankrail(m, f, v): # f: 1 level, 2 along the slope
    x = RAIL + .035 if v == 0 else -RAIL - .035; Z = (lambda y: 0) if f == 1 else (lambda y: LEVEL * (.5 - y)); Y = (-.5, -.1) if f == 1 else (-.5, 0, .46)
    for y in Y: m.box(x - .021, y - .021, Z(y) - .05, x + .021, y + .021, Z(y) + (.27 if y < .4 else .2), 'timber')
    for a, b in zip(Y, Y[1:]): log(m, (x, a, Z(a) + (.255)), (x, b, Z(b) + (.255 if b < .4 else .18)), .016, 'timberL', 6)
    if f == 1: m.box(x - .03, -.53, -.05, x + .03, -.47, .36, 'timberD')
    for y in Y:
        detail.lash(m, x, y, Z(y)+(.227 if y < .4 else .163), .031)
        m.box(x-.024, y-.024, Z(y)+.079, x+.024, y+.024, Z(y)+.131, 'cinnabar')
        m.rod((x-.031, y, Z(y)+.051), (x+.031, y, Z(y)+.051), .014, None, 'cut', 6)
def bar(m, f, v): # a painted beam across the way: nobody passes
    for x in (-.42, .42): m.box(x - .032, -.05, -.02, x + .032, .05, .4, 'timberD')
    for k in range(7): m.box(-.5 + k / 7, -.035, .23, -.5 + (k + 1) / 7, .03, .325, 'red' if k % 2 else 'cream')
    m.rod((-.34, .06, 0), (-.2, .02, .24), .016, None, 'timber', 6); m.rod((.34, .06, 0), (.2, .02, .24), .016, None, 'timber', 6)
    for x in (-.42, .42):
        m.box(x-.034, -.052, .111, x+.034, .052, .148, 'iron')
        m.rod((x, -.064, .278), (x, .062, .278), .019, None, 'cut', 6)
        detail.nails(m, x, 0, .4)
        m.box(x-.036, -.053, .343, x+.036, .053, .386, 'verdigris')
    for d in (-1, 1):
        m.rod((0, d*.03, .268), (0, d*.048, .268), .064, None, 'bronzeL', 8)
        m.rod((0, d*.048, .268), (0, d*.057, .268), .036, None, 'hallR', 7)
def pierfoam(m, f, v): # f = picture of the water that breaks at the three piles
    for k, x in enumerate((-.39, 0, .39)):
        for j in range(7):
            g = j * .9 + k; q = .075 + .022 * ((j * 3 + f + k) % 4) / 3
            if (j * 5 + f * 3 + k) % 7 < 4: c, d = q * math.cos(g), q * math.sin(g); m.box(x + c - .02, d - .012, 0, x + c + .02, d + .012, .003, 'foam')

# ---- planks: three long boards that bend a little, and one rope to hold ----
def sag(f): return (lambda y: -.035 * math.cos(math.pi * y)) if f == 1 else (lambda y: -.055 * math.sin(math.pi * (y + .5) / 2))
def plank(m, f, v): # f: 1 the whole way over one tile, 2 half of the way over two. v as for a deck
    Z = sag(f); n = 8
    for k, x in enumerate((-.21, -.07, .07, .21)):
        if v == 1 and k in (0, 2) or v == 2 and k != 1: continue
        crossing.footbridge(m, x, Z, k, v)
        for y in (-.36, 0, .36 if f == 1 else .4):
            detail.nails(m, x, y, Z(y), .013)
        for i in range(n): a, b = -.5 + i / n, -.5 + (i + 1) / n; m.add([(x + s * .064, y, Z(y) + h) for y in (a, b) for s in (-1, 1) for h in (-.045, 0)], BOX, ('worn', 'timberL', 'timber', 'worn')[k])
    for y in ((-.36, 0, .36) if f == 1 else (-.36, 0, .4)): v == 2 or m.box(-.3, y - .025, Z(y) - .075, .3, y + .025, Z(y) - .045, 'timberD')
    if v == 2: beam(m, -.2, -.5, -.03, -.28, -.2, .12, .04, 'timberD'); beam(m, .16, -.5, -.03, -.34, -.12, .12, .04, 'timber')
def plankrail(m, f, v):
    x = .3 if v == 0 else -.3; Z = sag(f); Y = (-.46, .46) if f == 1 else (-.46, .5); top = .27; n = 8
    for y in Y: m.rod((x, y, Z(y) - .1), (x, y, Z(y) + top), .017, .015, 'timber', 6)
    R = lambda t: Y[0] + (Y[1] - Y[0]) * t; H = lambda t: Z(R(t)) + top - .02 - .07 * math.sin(math.pi * t); [m.rod((x, R(i / n), H(i / n)), (x, R((i + 1) / n), H((i + 1) / n)), .009, None, 'rope', 5) for i in range(n)]
    for y in Y:
        detail.lash(m, x, y, Z(y)+top-.022)
        detail.lash(m, x, y, Z(y)+.016)
        m.cyl(x, y, Z(y)+.135, Z(y)+.186, .02, None, 'cinnabar', 7)
    for t in (.241, .766):
        m.rod((x, R(t), H(t)), (x, R(t+.062), H(t+.062)), .017, None, 'rope', 6)

# ---- the place where the ferry lands: boards down to the water, and a post for the rope ----
def ferrystage(m, f, v): # stands on the bank, the water is at -y. v: the post with the rope at +x or at -x. f: 1 on a low bank, 2 on a high one, 3 a slope of one level before a high bank
    if f == 3: slipway(m, 1-2*v); return
    e = 1 - 2 * v
    crossing.ferry(m, e, f)
    front = -.82 if f == 1 else -.55; m.box(-.36, -.5, -.02, .36, .34, .004, 'earth'); down = lambda y: 0 if y > -.3 or f == 2 else (y + .3) * .16; n = round((.35 - front) / .09)
    for k in range(n): y = front + k * .09; w = .37 + m.r.uniform(-.012, .015); m.add([(x, yy, down(yy) + h) for yy in (y, y + .082) for x in (-w, w) for h in (0, .035)], BOX, ('worn', 'timber', 'timberL', 'timber', 'worn')[(k * 2) % 5])
    for s in (-1, 1): f == 1 and m.rod((s * .33, -.76, -.12), (s * .33, -.76, .1), .03, .028, 'wet', 8)
    for x, y, h in ((e * .36, -.28, .44), (e * .36, .26, .3), (e * -.38, -.28, .24)): m.rod((x, y, -.02), (x, y, h), .034, .03, 'timberD', 8); m.cyl(x, y, h, h + .006, .027, None, 'cut', 8)
    m.cyl(e * .36, -.28, .38, .43, .042, None, 'rope', 10); [m.turn(e * .17, .17, .035 + k * .022, [(r - .022, 0), (r, .011), (r - .022, .022)], mt, 14) for k, (r, mt) in enumerate(((.092, 'ropeD'), (.088, 'rope'), (.08, 'ropeD'), (.074, 'rope')))]; m.cyl(e * .17, .17, .12, .125, .03, None, 'ropeD', 10); m.rod((e * .25, .12, .05), (e * .33, -.2, .05), .011, None, 'rope', 5); m.box(e * -.34, .04, .035, e * -.2, .3, .1, 'timber') # a coil of rope and a bench
    for k in range(n):
        y = front+k*.09+.042
        for x in (-.304, .304): detail.nails(m, x, y, down(y)+.035, .012)
    for x, y, h in ((e*.36, -.28, .44), (e*.36, .26, .3), (e*-.38, -.28, .24)):
        detail.lash(m, x, y, .114, .039)
        m.cyl(x, y, h-.07, h-.051, .036, None, 'iron', 8)
    detail.prints(m, (-e*.14, .25), (-e*.089, -.196), .035, 4)
    detail.line(m, [(e*.243, .17, .068), (e*.314, -.114, .049), (e*.359, -.28, .39)], .011, 'rope')
SLIP = .85 # so many tiles it goes out over the water for each level
def slipway(m, side): # z = 0 is the water. A slope for carts on piles, from the edge of the bank down to the raft
    L = LEVEL; y0, y1 = -.5 - SLIP, -.5; Z = lambda y: L * (y - y0) / SLIP; slope(m, y0, y1, 0, L, .35, 7)
    crossing.slip(m, y0, y1, Z, side)
    for x in (-.3, 0, .3): m.add([(x + a * .03, y, Z(y) + h) for y in (y0, y1) for a in (-1, 1) for h in (-.12, -.03)], BOX, 'timber')
    for s in (-1, 1):
        log(m, (s * .37, y0, .012), (s * .37, y1, L + .012), .024, 'timberD', 6)
        for y in (y0 + .16, y0 + .5, y1 - .06): m.rod((s * .31, y, -.05), (s * .31, y, .1), .036, .035, 'wet', 8); m.rod((s * .31, y, .1), (s * .31, y, max(.1, Z(y) - .08)), .035, .033, 'timber', 8)
    m.rod((-.31, y1 - .06, .2), (.31, y1 - .06, .5), .02, None, 'timberD', 6); m.rod((.31, y1 - .06, .2), (-.31, y1 - .06, .5), .02, None, 'timber', 6)
    for s in (-1, 1):
        for y in (y0+.16, y0+.5, y1-.06):
            detail.lash(m, s*.31, y, .082, .041)
            detail.nails(m, s*.307, y, Z(y), .013)

# name: (function, size in tiles, stages, variants). The large size gives room for what hangs under the deck.
MODELS = {
    'decklow': (deck(False), 3, [1, 2, 3, 4], 3), 'deckhigh': (deck(True), 3, [1, 2, 3, 4], 3),
    'raillow': (rail(False), 3, [1, 2, 3, 4], 2), 'railhigh': (rail(True), 3, [1, 2, 3, 4], 2),
    'pierlow': (pier(False), 3, [1, 2], 2), 'pierhigh': (pier(True), 3, [1, 2], 2), 'pierhead': (pierhead, 3, [1], 1), 'pierfoam': (pierfoam, 3, [1, 2, 3, 4], 1),
    'plank': (plank, 3, [1, 2], 3), 'plankrail': (plankrail, 3, [1, 2], 2), 'ferrystage': (ferrystage, 3, [1, 2, 3], 2),
    'ramp': (ramp, 3, [1], 1), 'deckworn': (deckworn, 3, [1, 2], 1),
    'bank': (bank, 3, [1, 2, 3, 4], 1), 'bankrail': (bankrail, 3, [1, 2], 2), 'bar': (bar, 3, [1], 1),
}
# The game draws the shade itself, because it depends on the height above the water.
NO_SHADE = set(MODELS)

# The Handsome house: a well-to-do family of craftsmen, one step above Comfortable. f = floors, v = one of three outlines:
# 0 a corner shop, and on its roof an open loggia with a vine, 1 a small court with a wooden gallery, 2 a tall front with a gable and a painted frieze.
#
# With one floor the house is one picture. A higher one is a stack: home4foot, home4mid for each floor between, and home4top.
# Each floor is exactly 20 pixels high, so src/view/stack.ts lays the parts on each other without a seam, and four heights cost
# little more than two. render.py still draws the whole house, because its shade on the ground is one picture.
#
# What makes it Handsome from afar: tufa below, one pale plaster, a dark red line under the roof, and a row of palmettes along
# the eaves. Better stone and rhythm, not more things.
import math
from beauty import VINE, VINE_OLD, bunch, leafy_roof
from fire import LOOP, burns
from homes import TONES, climber, cloths
from roof_families import loose
from kit import S

S.update({
 'tufa': ('#b39c78', '#998361', 7, 'block'), 'tufaL': ('#c9b592', '#b5a07c', 7, ''),
 'ivory': ('#ecdcbc', '#dfcca8', 5, 'wall'), 'straw2': ('#dcc69d', '#cdb78a', 5, 'wall'), 'shell': ('#e4c09c', '#d8ad89', 5, 'wall'),
 'friezeR': ('#93473a', '#7f3b31', 5, ''), 'friezeB': ('#5d7a7c', '#4e696d', 5, ''), 'friezeG': ('#4f5c44', '#46533c', 5, ''), 'roomR': ('#a9604c', '#94503f', 5, ''), 'antef': ('#ecd6b2', '#dec49c', 5, ''),
 'shutG': ('#6f7a5a', '#5f6a4c', 9, ''), 'shutB': ('#64787c', '#54686d', 9, ''),
 'mortar': ('#dcc39b', '#cdb287', 5, ''), 'oakD': ('#7a5535', '#624329', 11, ''), 'oakL': ('#9b7349', '#815d3a', 11, ''),
})
H = 20 / (80 / math.sqrt(2) * math.cos(math.radians(30))) # one floor: 20 pixels, not one part of a pixel more
WALL, SHUT = ('ivory', 'straw2', 'shell'), ('shutG', 'shutB', 'oakL')
# The rooms of each outline: (x0, y0, x1, y1). The first one has the street front.
MAIN = ((-.82, -.76, .82, .82), (-.82, -.12, .82, .82), (-.66, -.76, .72, .82))
WING = (-.82, -.78, -.14, -.12) # of the second outline, beside its court
COURT_LIFT = .064 # extra headroom for the single-storey gallery
BACK, SIDE = (-.82, -.16, .82, .82), (.24, -.76, .82, -.16) # the highest floor of the first outline: the loggia lies in the corner


# ---------- parts of a wall ----------
def line(m, R, z, h, d, mat, sides='frbl'):
    """A band round the house. It stands a little before the wall."""
    x0, y0, x1, y1 = R
    for s in sides: w = x1 - x0 if s in 'fb' else y1 - y0; m.on(R, s, -d, w + d, z, z + h, 0, d, mat)
def walls(m, R, v, z, high=H, ground=False):
    """One floor. It goes up a little into the next one, so that no gap shows between two parts."""
    x0, y0, x1, y1 = R; m.box(x0, y0, z, x1, y1, z + high + .02, WALL[v])
    if ground: m.box(x0 - .014, y0 - .014, 0, x1 + .014, y1 + .014, .17, 'tufa'); line(m, R, .17, .022, .02, 'tufaL')
def pane(m, R, s, u, z, w=.13, h=.2, shut='shutG'):
    """A high window with a stone frame. Its shutters are open."""
    hasattr(m, 'sees') and m.sees(R, s, u, z, w, h)
    if hasattr(m, 'home_detail'):
        import home_detail
        home_detail.drip(m, R, s, u, z, w, 'mend')
        # The oil lamp layer starts at .017. Keep the recess behind it.
        m.on(R,s,u-w/2,u+w/2,z,z+h,.015,.0165,'houseRoom')
        m.on(R,s,u-w/2-.039,u+w/2+.039,z-.032,z-.013,0,.054,'travL')
    m.on(R, s, u - w / 2 - .022, u + w / 2 + .022, z - .02, z + h + .022, 0, .012, 'travL'); m.on(R, s, u - w / 2, u + w / 2, z, z + h, .004, .016, 'dark'); m.on(R, s, u - w / 2 - .035, u + w / 2 + .035, z - .035, z - .01, 0, .035, 'travL')
    if shut: [m.on(R, s, a, a + .055, z, z + h, .012, .026, shut) for a in (u - w / 2 - .07, u + w / 2 + .015)]
def frieze(m, R, z, sides='frbl', field='friezeR'): # the third outline has it in dark green
    """The painted band under the eaves: a dark field with a pale line above and below, and a garland in slow bows."""
    x0, y0, x1, y1 = R; line(m, R, z, .09, .008, field, sides); line(m, R, z - .018, .018, .018, 'travL', sides)
    for s in sides:
        w = x1 - x0 if s in 'fb' else y1 - y0; n = max(1, round(w / .34))
        for i in range(n):
            for k in range(5): t = (i + (k + .5) / 5) / n; h = z + .066 - .04 * (1 - (2 * ((k + .5) / 5) - 1) ** 2); m.on(R, s, w * t - .02, w * t + .02, h - .011, h + .011, .008, .016, 'antef')
def palmettes(m, a, b, z):
    """Terracotta ornaments that close the rows of cover tiles along an eave."""
    n = max(2, round(math.dist(a, b) / .155))
    for i in range(n + 1): t = i / n; m.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z + .022, .024, 'antef', 1.35, 6)
def crest(m, R, z, o=.09, sides='frbl'):
    x0, y0, x1, y1 = R; C = {'f': ((x0 - o, y0 - o), (x1 + o, y0 - o)), 'r': ((x1 + o, y0 - o), (x1 + o, y1 + o)), 'b': ((x1 + o, y1 + o), (x0 - o, y1 + o)), 'l': ((x0 - o, y1 + o), (x0 - o, y0 - o))}
    for s in sides: palmettes(m, *C[s], z)
def limed(m, *lines, r=.021): # the ridges lie in pale mortar, so that the roof has clear edges, also from afar
    for a, b in lines: m.rod(a, b, r, None, 'mortar', 6)
def hip_lines(R, e, rise, o):
    x0, y0, x1, y1 = R[0] - o, R[1] - o, R[2] + o, R[3] + o; h = (y1 - y0) / 2; z, t, y = e + .003, e - .02 + rise + .024, (y0 + y1) / 2; p, q = (x0 + h, y, t), (x1 - h, y, t)
    return ((x0, y0, z), p), ((x0, y1, z), p), ((x1, y0, z), q), ((x1, y1, z), q), (p, q)
def acroter(m, x, y, z, k=1): m.box(x - .03 * k, y - .03 * k, z - .02, x + .03 * k, y + .03 * k, z + .03, 'antef'); m.ball(x, y, z + .075 * k, .042 * k, 'antef', 1.45, 8)

# ---------- small things at the street ----------
def lamp(m, x, y, z): m.rod((x, y, z + .075), (x, y - .06, z + .075), .008, None, 'bronze', 5); m.rod((x, y - .06, z + .075), (x, y - .06, z + .03), .005, None, 'bronze', 4); m.turn(x, y - .06, z, [(.012, 0), (.032, .012), (.026, .03)], 'bronzeL', 9); m.ball(x, y - .066, z + .042, .015, 'fire', 1.5, 6)
def lararium(m, R, s, u, z=.2): # a small niche for the gods of the house
    m.on(R, s, u - .075, u + .075, z, z + .19, 0, .03, 'travL'); m.on(R, s, u - .05, u + .05, z + .025, z + .165, .028, .034, 'roomR'); m.on(R, s, u - .02, u + .02, z + .03, z + .125, .034, .042, 'marbL'); m.on(R, s, u - .095, u + .095, z + .19, z + .215, 0, .05, 'travL'); m.on(R, s, u - .055, u + .055, z + .215, z + .24, 0, .045, 'travL'); m.on(R, s, u - .09, u + .09, z - .025, z, 0, .06, 'travL')
def sign(m, x, y, z, mark): # a painted board on an iron arm, across the street
    m.rod((x, y, z + .14), (x, y - .2, z + .14), .009, None, 'iron', 5); m.box(x - .009, y - .19, z, x + .009, y - .045, z + .125, 'oakL')
    for d in (-1, 1): m.box(x + d * .009, y - .178, z + .012, x + d * .013, y - .057, z + .113, 'white'); m.ball(x + d * .013, y - .118, z + .055, .034, mark, 1, 8)
def flowers(m, x, y, mat='flower', k=1): m.turn(x, y, .012, [(.035 * k, 0), (.055 * k, .06 * k), (.062 * k, .095 * k)], 'clay', 10); m.leaves(x, y, .012 + .135 * k, .07 * k, ('leafB', 'leafA', 'leafC'), .85, 34, .032); [m.ball(x + .05 * k * math.cos(a), y + .05 * k * math.sin(a), .012 + (.155 + .03 * (i % 2)) * k, .019, mat, 1, 6) for i, a in enumerate((.3, 1.5, 2.8, 4.1, 5.3))]
def flowers_up(m, x, y, z, mat='flower'): m.turn(x, y, z, [(.035, 0), (.055, .06), (.062, .095)], 'clay', 10); m.leaves(x, y, z + .135, .065, ('leafB', 'leafA', 'leafC'), .85, 30, .032); [m.ball(x + .045 * math.cos(a), y + .045 * math.sin(a), z + .16, .019, mat, 1, 6) for a in (.3, 1.9, 3.4, 5)]
def entry(m, R, u, w=.21, h=.33): # a double door between two flat pillars
    m.on(R, 'f', u - w / 2 - .075, u + w / 2 + .075, 0, .035, 0, .13, 'travA')
    for a in (u - w / 2 - .055, u + w / 2): m.on(R, 'f', a, a + .055, .03, h, 0, .03, 'travL')
    m.on(R, 'f', u - w / 2 - .075, u + w / 2 + .075, h, h + .045, 0, .055, 'travL'); m.on(R, 'f', u - w / 2, u + w / 2, .03, h, .004, .014, 'friezeB'); m.on(R, 'f', u - .007, u + .007, .03, h, .014, .02, 'dark'); [m.on(R, 'f', u + a, u + a + .055, .19, .28, .014, .019, 'oakL') for a in (-.082, .027)]
def shopfront(m, R, u, w, goods, cloth): # wide opening with a stone counter, under an awning
    m.on(R, 'f', u - w / 2 - .035, u + w / 2 + .035, 0, .335, 0, .016, 'travL'); m.on(R, 'f', u - w / 2, u + w / 2, 0, .3, .01, .02, 'dark'); m.on(R, 'f', u - w / 2, u + w / 2 - .12, 0, .13, .02, .1, 'travA'); m.on(R, 'f', u - w / 2 - .01, u + w / 2 - .11, .13, .145, .02, .11, 'travL')
    for i in range(3): m.ball(R[0] + u - w / 2 + .055 + i * .085, R[1] - .065, .168, .03, goods, .85, 7)
    m.awning(R, 'f', u, w + .1, .375, .23, cloth)


# ---------- the back: one quiet thing for each outline ----------
PIPE = .14
def pipe(m, z, high=H, foot=False): # rain water comes down from the roof in tubes of clay, to a jar
    R = MAIN[0]; m.on(R, 'b', PIPE - .022, PIPE + .022, z + (.17 if foot else 0), z + high, .0, .045, 'clay'); m.on(R, 'b', PIPE - .032, PIPE + .032, z + high * .55, z + high * .55 + .03, .0, .055, 'potD')
    if foot: m.turn(R[2] - PIPE, R[3] + .06, .012, [(.04, 0), (.075, .07), (.07, .14), (.05, .17), (.06, .185)], 'clay', 11)
def ivy(m): climber(m, MAIN[1], 'b', .62, .3, .02, H - .03, 190); climber(m, MAIN[1], 'b', .5, .18, .02, H * .6, 60) # beside the back door
def attic(m, x, y, z): # a small window with two shutters in the gable
    m.box(x - .075, y, z - .02, x + .075, y + .014, z + .16, 'travL'); m.box(x - .05, y, z, x + .05, y + .02, z + .14, 'dark'); m.box(x - .1, y, z - .035, x + .1, y + .045, z - .015, 'travL'); [m.box(a, y, z, a + .05, y + .035, z + .14, 'shutG') for a in (x - .115, x + .065)]


# ---------- the ground floor ----------
def foot(m, v, high=H): # high: a little less below a roof, or its gable and the wall lie on one place
    if hasattr(m, 'home_detail'):
        # The stacked foot always uses floor 1, including its little plants.
        # Its shade, shop cloth and lamp must use exactly those leaves too.
        m.r.seed(100*v + 1 + 7)
    m.ground(2, 'pave', inset=.06); R = MAIN[v]; x0, y0, x1, y1 = R; w, d = x1 - x0, y1 - y0; walls(m, R, v, 0, high, True); m.door(R, 'b', w * .5, .17, .3, 'oakD', 'travL')
    if v == 0:
        pipe(m, 0, foot=True)
        # The shop is open to two streets, with one pillar on the corner.
        shopfront(m, R, .42, .54, 'bread', 'red'); m.on(R, 'l', d - .5, d - .07, 0, .335, 0, .016, 'travL'); m.on(R, 'l', d - .465, d - .105, 0, .3, .01, .02, 'dark'); m.on(R, 'l', d - .465, d - .105, 0, .13, .018, .07, 'travA'); m.on(R, 'l', d - .475, d - .095, .13, .145, .018, .08, 'travL')
        entry(m, R, 1.1); lararium(m, R, 'f', 1.43); lamp(m, x0 + .9, y0, .25); sign(m, x0 + .035, y0 - .012, .2, 'bread'); flowers(m, x0 + .87, y0 - .1, 'flower', .85)
        for t in (.36, .8): pane(m, R, 'l', t, .2, .11, .13, None)
        for t in (.36, .8, 1.24): pane(m, R, 'r', t, .2, .11, .13, None)
        for t in (.4, 1.24): pane(m, R, 'b', t, .2, .11, .13, None)
    if v == 1:
        ivy(m); W = WING; walls(m, W, v, 0, high, True); shopfront(m, W, .34, .4, 'samian', 'red'); sign(m, W[2] - .035, W[1] - .012, .2, 'samian')
        cx0, cy0, cx1, cy1 = W[2], W[1], x1, y0; m.box(cx0, cy0, .012, cx1, cy1, .02, 'travA') # the court, behind a low wall with a gate
        # Butt the wall and its coping up to the corner. Two faces in
        # the same plane leave a black gap on the sunlit return.
        m.box(cx0, cy0, 0, .2, cy0 + .06, .2, 'straw2')
        m.box(.5, cy0, 0, cx1, cy0 + .06, .2, 'straw2')
        m.box(cx1 - .06, cy0 + .06, 0, cx1, cy1, .2, 'straw2')
        for a, b, c, e in ((cx0, cy0 - .018, .2, cy0 + .078), (.5, cy0 - .018, cx1 + .018, cy0 + .078), (cx1 - .078, cy0 + .078, cx1 + .018, cy1)): m.box(a, b, .2, c, e, .232, loose(m))
        for x in (.2, .5): m.box(x - .045, cy0 - .015, 0, x + .045, cy0 + .075, .3, 'tufa'); m.box(x - .06, cy0 - .03, .3, x + .06, cy0 + .09, .33, 'travL'); m.ball(x, cy0 + .03, .37, .04, 'antef', 1.1, 8)
        m.box(.23, cy0 + .02, 0, .47, cy0 + .04, .27, 'oakD'); m.box(.343, cy0 + .012, 0, .357, cy0 + .02, .27, 'dark'); m.box(.19, cy0 - .005, .3, .51, cy0 + .065, .335, 'travL') # where the wreath hangs
        entry(m, R, 1.17); lamp(m, x0 + 1.36, y0, .25); lararium(m, W, 'r', .4, .17); flowers(m, .1, y0 - .13, 'flowerW'); flowers(m, .67, y0 - .12, 'flower'); flowers(m, .68, cy0 + .2, 'flower', .9)
        for t in (.3, 1.0): pane(m, (x0, W[1], x1, y1), 'l', t, .2, .11, .13, None)
        for t in (.32, .68): pane(m, R, 'r', t, .2, .11, .13, None)
        for t in (.4, 1.24): pane(m, R, 'b', t, .2, .11, .13, None)
    if v == 2:
        entry(m, R, w * .5, .24, .345); lamp(m, x0 + w * .5 - .19, y0, .25); lamp(m, x0 + w * .5 + .19, y0, .25); shopfront(m, R, .27, .34, 'clay', 'red'); lararium(m, R, 'f', w - .2); sign(m, x0 + .035, y0 - .012, .2, 'clay'); flowers(m, x0 + w * .5 + .2, y0 - .13, 'flower', .9); flowers(m, x0 + w * .5 - .22, y0 - .13, 'flowerW', .8)
        for t in (.36, .8, 1.24): pane(m, R, 'l', t, .2, .11, .13, None); pane(m, R, 'r', t, .2, .11, .13, None)
        for t in (.32, 1.06): pane(m, R, 'b', t, .2, .11, .13, None)
        m.cypress(-.8, .5, .62, .07); m.cypress(-.8, .12, .5, .06); m.box(-.88, -.05, .01, -.73, .68, .035, 'soil') # a narrow bed at the side
    if hasattr(m, 'home_detail'):
        import home_detail
        home_detail.fine_floor(m, R, v, 0, 'foot')

# ---------- a floor between, and the highest floor with its roof. z = where it begins ----------
def windows(m, v, z, h):
    """On all sides but the street, wide apart."""
    R = MAIN[v]; w, d = R[2] - R[0], R[3] - R[1]; k = SHUT[v]
    if v == 1: L = (R[0], WING[1], R[2], R[3]); [pane(m, L, 'l', t, z, h=h, shut=k) for t in (.36, .8, 1.24)]; [pane(m, R, 'r', t, z, h=h, shut=k) for t in (.28, .68)]
    elif v == 0 and h < .2: [pane(m, BACK, 'l', t, z, h=h, shut=k) for t in (.32, .72)]; [pane(m, R, 'r', t, z, h=h, shut=k) for t in (.36, .8, 1.24)]
    else: [pane(m, R, s, t, z, h=h, shut=k) for s in 'lr' for t in (.36, .8, 1.24)]
    [pane(m, R, 'b', w * t, z, h=h, shut=k) for t in (.22, .5, .78)]
def course(m, v, z): # a band of stone where the floor begins
    R = MAIN[v]; q = (z - .012, .034, .022, 'travL')
    if v == 1: line(m, (WING[0], WING[1], WING[2], R[1]), *q, 'frl'); line(m, R, *q, 'rb'); line(m, R, *q, 'fl')
    else: line(m, R, *q)
def mid(m, v, z):
    R = MAIN[v]; q = z + .1; k = SHUT[v]; [walls(m, r, v, z) for r in ((R, WING) if v == 1 else (R,))]; course(m, v, z); windows(m, v, q, .2); v == 0 and pipe(m, z)
    if v == 1: pane(m, WING, 'f', .34, q, shut=k); pane(m, WING, 'r', .33, q, shut=k); [pane(m, R, 'f', t, q, shut=k) for t in (.98, 1.38)]
    else: [pane(m, R, 'f', t, q, shut=k) for t in ((.34, .82, 1.3) if v == 0 else (.24, .69, 1.14))]
    if hasattr(m, 'home_detail'):
        import home_detail
        home_detail.fine_floor(m, R, v, z, 'mid')

def rail(m, a, b, z, h=.12): # crossed wood between posts
    m.rod((*a, z + h), (*b, z + h), .014, None, 'oakD', 5); n = max(1, round(math.dist(a, b) / .115)); P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
    for p, q in zip(P, P[1:]): m.rod((*p, z + .02), (*q, z + h), .009, None, 'oakL', 4); m.rod((*p, z + h), (*q, z + .02), .009, None, 'oakL', 4)
LOW, SMALL = .055, .15 # the windows of the highest floor are lower, so that the frieze shows under the eaves
def top(m, v, z):
    R = MAIN[v]; x0, y0, x1, y1 = R; w = x1 - x0; q = z + LOW; e = z + H; k = SHUT[v]; course(m, v, z)
    if v == 0:
        X, Y = SIDE[0], BACK[1]; m.box(*BACK[:2], z, *BACK[2:], e, WALL[v]); m.box(SIDE[0], SIDE[1], z, SIDE[2], Y + .01, e, WALL[v]); deck(m, z); pipe(m, z); windows(m, v, q, SMALL); pane(m, R, 'f', 1.35, q, h=SMALL, shut=k)
        m.on(BACK, 'f', 0, X - x0, z + .02, z + .17, 0, .008, 'roomR'); m.on(SIDE, 'l', 0, .6, z + .02, z + .17, 0, .008, 'roomR') # painted walls behind the loggia
        m.on(BACK, 'f', .3, .46, z + .02, z + .29, .006, .018, 'dark'); m.on(BACK, 'f', .27, .49, z + .29, z + .315, 0, .025, 'travL')
        P = [(x0 + .05, y0 + .05), (x0 + .38, y0 + .05), (x0 + .71, y0 + .05), (X - .03, y0 + .05), (x0 + .05, y0 + .34)]; [m.column(*a, z + .02, e - .04, .034, 'travL', 'travL') for a in P]
        for a, b in ((P[0], (X, P[0][1])), (P[0], (P[0][0], Y))): m.rod((*a, e - .025), (*b, e - .025), .02, None, 'oakD', 6)
        for i in range(8): u = x0 + .05 + i * (X - x0 - .08) / 7; m.rod((u, y0 - .02, e + .003), (u, Y, e + .003), .011, None, 'oakL', 5)
    if v == 1: # a gallery of wood round two sides of the court
        walls(m, R, v, z, H - .02); walls(m, WING, v, z, H - .02); windows(m, v, q, SMALL); W = WING; g = .23; pane(m, W, 'f', .34, q, h=SMALL, shut=k); m.box(W[2], y0 - g, z - .03, x1, y0, z + .02, 'oakL'); m.box(W[2], W[1] + .04, z - .03, W[2] + g, y0 - g, z + .02, 'oakL')
        m.on(R, 'f', .84, .99, z + .02, z + .27, 0, .012, 'dark'); pane(m, R, 'f', 1.38, q, h=SMALL, shut=k); m.on(W, 'r', .22, .37, z + .02, z + .27, 0, .012, 'dark')
        P = [(W[2] + .01, W[1] + .055), (W[2] + g - .015, W[1] + .055), (W[2] + g - .015, y0 - g + .015), (x1 - .015, y0 - g + .015), (x1 - .015, y0)]
        for a, b in zip(P, P[1:]): rail(m, a, b, z)
        for a in (*P[1:4], ((P[2][0] + P[3][0]) / 2, P[2][1])): m.box(a[0] - .018, a[1] - .018, z - .1, a[0] + .018, a[1] + .018, z + .15, 'oakD')
    if v == 2:
        walls(m, R, v, z, H - .02); windows(m, v, q, SMALL); [pane(m, R, 'f', t, z + .05, .14, .15, k) for t in (.24, .69, 1.14)]
    if hasattr(m, 'home_detail'):
        import home_detail
        home_detail.fine_floor(m, R, v, z, 'top')
    lid(m, v, e)
def deck(m, z): # the floor of the loggia with its rail
    x0, y0, X, Y = BACK[0], SIDE[1], SIDE[0], BACK[1]; m.box(x0 - .02, y0 - .02, z - .012, X, Y, z + .022, 'travA'); rail(m, (x0 + .03, y0 + .03), (X, y0 + .03), z); rail(m, (x0 + .03, y0 + .03), (x0 + .03, Y), z)

def wing_roof(m, W, e, back, wall, o=.07): # a gable to the street; its ridge runs into the large roof
    X = (W[0] + W[2]) / 2; t = e + .2; f = W[1] - .045
    m.add([(W[0], W[1], e), (W[2], W[1], e), (X, W[1], t - .01)], [(0, 1, 2)], wall); m.slope((W[0] - o, back, e - .04), (W[0] - o, f, e - .04), (X, f, t), (X, back, t)); m.slope((W[2] + o, f, e - .04), (W[2] + o, back, e - .04), (X, back, t), (X, f, t)); limed(m, ((X, f, t + .014), (X, back, t + .014)))
    if hasattr(m, 'firing'):
        m.ridge((X,f,t+.024),(X,back,t+.024))
    for s in (W[0] - o, W[2] + o): m.rod((s, f, e - .03), (X, f, t + .01), .02, None, 'travL', 6)
    acroter(m, X, f + .02, t + .01, 1.1); m.ball(X, W[1] - .004, e + .08, .04, 'friezeR', 1, 10)
def lid(m, v, e):
    """The frieze and the roof. e = the height of the eaves. The eaves hide what lies close below them."""
    R = MAIN[v]; x0, y0, x1, y1 = R; m.tiles = TONES[(0, 1, 0)[v]]; z = e - .185; o = .06; middle = (y0 + y1) / 2
    if v == 0:
        if e < H * 1.5: deck(m, e); flowers_up(m, x0 + .2, y0 + .16, e + .02); flowers_up(m, SIDE[0] - .14, BACK[1] - .14, e + .02, 'flowerW'); m.box(x0 + .42, y0 + .2, e + .09, x0 + .7, y0 + .36, e + .11, 'oakL'); m.box(x0 + .52, y0 + .25, e + .02, x0 + .6, y0 + .31, e + .09, 'oakD')
        frieze(m, R, z, 'rb'); frieze(m, BACK, z, 'l'); frieze(m, SIDE, z, 'f') if e > H * 1.5 else [frieze(m, R, z, s) for s in 'l']
        m.hip(*BACK, e, .27, o); limed(m, *hip_lines(BACK, e, .27, o)); wing_roof(m, SIDE, e, .3, WALL[v]); crest(m, BACK, e, o, 'rbl'); palmettes(m, (x1 + o, SIDE[1]), (x1 + o, BACK[1]), e - .02); [acroter(m, x, (BACK[1] + y1) / 2, e + .27) for x in (x0 + .49, x1 - .49)]
    if v == 1:
        frieze(m, WING, z, 'f'); frieze(m, (x0, WING[1], x1, y1), z, 'l'); frieze(m, R, z, 'rb')
        if hasattr(m, 'firing'):
            if e < H * 1.5:
                # The door lintel and shrine stand taller than the window
                # heads of a stacked floor. Seat both roofs above them.
                for a,b,c,d in (R,WING):
                    m.box(a,b,e,c,d,e+COURT_LIFT,WALL[v])
                e += COURT_LIFT
            m.gable(*R, e, .283, 'x', WALL[v], .093)
            for x in (x0-.05,x1+.05):
                acroter(m,x,middle,e+.313)
            if e < H * 1.5:
                # Light reaches the wine table between the gallery timbers.
                for i in range(7):
                    x = -.063 + i*.138
                    m.box(x-.02,-.381,H-.019,x+.02,-.115,H+.003,'oakL')
        else:
            m.hip(*R, e, .27, o)
            limed(m, *hip_lines(R, e, .27, o))
            for x in (x0+.47,x1-.47):
                acroter(m,x,middle,e+.27)
        wing_roof(m, WING, e, middle, WALL[v])
        palmettes(m, (WING[2]+.15,y0-o), (x1+o,y0-o), e-.026)
        palmettes(m, (x0-o,y1+o), (x1+o,y1+o), e-.024)
        palmettes(m, (x0-o,y0), (x0-o,WING[1]), e-.024)
    if v == 2:
        frieze(m, R, z, 'rbl', 'friezeG'); w = x1 - x0; X = (x0 + x1) / 2; r = .36; dz = r * o / (w / 2); f, b = y0 - .04, y1 + .04
        line(m, R, z - .01, .125, .012, 'friezeG', 'f'); line(m, R, z - .028, .018, .026, 'travL', 'f'); line(m, R, z + .115, .026, .045, 'travL', 'f') # the front has a higher frieze: garlands between small shields
        for i in range(4):
            u = w * (i + .5) / 4
            for k in range(7): t = (k + .5) / 7; a = u + (t - .5) * w / 4 * .8; h = z + .078 - .05 * (1 - (2 * t - 1) ** 2); m.on(R, 'f', a - .018, a + .018, h - .012, h + .012, .012, .02, 'travL' if k % 3 else 'santL')
        for i in range(5): m.ball(x0 + min(w - .03, max(.03, w * i / 4)), y0 - .016, z + .055, .028, 'santL', 1, 7)
        for y in (y0, y1): m.add([(x0, y, e), (x1, y, e), (X, y, e + r)], [(0, 1, 2)], WALL[v])
        m.slope((x0 - o, b, e - dz), (x0 - o, f, e - dz), (X, f, e + r), (X, b, e + r)); m.slope((x1 + o, f, e - dz), (x1 + o, b, e - dz), (X, b, e + r), (X, f, e + r)); limed(m, ((X, f, e + r + .017), (X, b, e + r + .017)))
        if hasattr(m, 'firing'):
            m.ridge((X,f,e+r+.024),(X,b,e+r+.024))
        attic(m, X, y1, e + .1); m.ball(X, y0 - .004, e + .13, .07, 'friezeR', 1, 12); m.ball(X, y0 - .035, e + .13, .04, 'antef', 1, 8)
        for y, q in ((f, .026), (b, .02)): [m.rod((X + s * (w / 2 + o), y, e - dz + .01), (X, y, e + r + .01), q, None, 'travL', 6) for s in (-1, 1)]; acroter(m, X, y, e + r + .02, 1.2)
        for x in (x0 - o, x1 + o): palmettes(m, (x, f + .15), (x, b), e - dz); acroter(m, x, f, e - dz + .03, .9)


# ---------- the pictures ----------
def shopcloth(m, f, v): # f: 1 on the house with one floor, whose roof hides a part of it, 2 on home4foot
    foot(m, v, H - .02 * (f == 1)); f == 1 and lid(m, v, H)
def home4(m, f, v):
    foot(m, v, H - .02 * (f == 1))
    if f == 1: lid(m, v, H)
    else: [mid(m, v, k * H) for k in range(1, f - 1)]; top(m, v, (f - 1) * H)
def part(draw): # no shade: the whole house has one
    def alone(m, f, v): draw(m, v); m.over = 'bare'
    return alone
home4foot, home4mid, home4top = part(foot), part(lambda m, v: mid(m, v, H)), part(lambda m, v: top(m, v, H))

def vine(m, f, v):
    """What grows on the highest floor. f: 1 winter, 2 green, 3 autumn. The third outline has boxes with flowers at its windows."""
    top(m, v, H); m.cover(); m.r.seed(91 + v); R = MAIN[v]; x0, y0, x1, y1 = R; P = VINE_OLD if f == 3 else VINE
    if v == 2:
        for t in (.24, .69, 1.14):
            m.on(R, 'f', t - .09, t + .09, H + .0, H + .04, .03, .085, 'oakL')
            for i in range(5): a = x0 + t - .07 + i * .035; m.leaves(a, y0 - .06, H + .055, .03, P if f == 3 else ('leafB', 'leafA', 'leafC'), .8, 9, .022); f == 2 and m.ball(a, y0 - .075, H + .083, .016, ('flower', 'flowerW')[i % 2], 1, 6)
        return
    if v == 0: # it covers the loggia, and climbs up at the corner
        leafy_roof(m, x0 + .02, y0, SIDE[0], BACK[1], 2 * H + .01, 4 if f == 3 else 1 if f == 1 else 3, .9); m.rod((x0 + .02, y0 + .02, H + .02), (x0 + .03, y0 + .03, 2 * H), .013, .009, 'barkG', 5); return
    path = [(WING[2] + .23, y0 - .24, H - .38), (WING[2] + .23, y0 - .24, H + .12), (WING[2] + .46, y0 - .245, H + .13), (WING[2] + .62, y0 - .245, H + .09), (x1 - .03, y0 - .245, H + .13)]
    for a, b in zip(path, path[1:]):
        m.rod(a, b, .011, .009, 'barkG', 5)
        if f == 1: continue
        n = max(2, round(math.dist(a, b) / .055))
        for i in range(n): t = i / n; m.leaves(*(a[k] + (b[k] - a[k]) * t + m.r.uniform(-.015, .015) for k in range(3)), m.r.uniform(.03, .052), P, .9, 13, .03)
        if f == 3: [bunch(m, *(a[k] + (b[k] - a[k]) * t for k in range(2)), a[2] + (b[2] - a[2]) * t - .05, 1.05) for t in (.3, .75)]

def burning(m, f, v): m.sees = m.window; home4(m, f, v) # fire.py keeps in mind where the windows are

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'home4': (home4, 2, [1, 2, 3, 4], 3), 'home4foot': (home4foot, 2, [1], 3), 'home4mid': (home4mid, 2, [1], 3), 'home4top': (home4top, 2, [1], 3),
    'home4_cloth': (cloths(shopcloth), 2, [1, 2], 3), 'home4_vine': (vine, 2, [1, 2, 3], 3), 'home4_burns': (burns(burning), 2, [1, 2], LOOP),
}

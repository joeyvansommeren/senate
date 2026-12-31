# The aqueduct: a line of parts of one tile from a spring to a tower in the town. src/view/aqueduct.ts puts them together.
# The line goes along x. z = 0 is the lower edge of a level of 36 pixels, so parts stack. Whoever crosses the line walks along y
# through the middle of a tile. So each part with an opening is cut along y = 0: variant 0 is the half at -y, variant 1 the half at +y.
# Both ends of a tile carry half a pier. The next tile brings the other half.
# Of stone there is little yet: soft tufa, bands and arches of brick, and timber under the feet of the piers.
import math
from kit import S
from plants import blades, fernleaf, layered
from sites import bricks, ladder
from works import crane
import detail_fittings as detail
import public_site as trade
import public_channels as channels
import yard_tools as tools

S.update({
 'aqA': ('#cbb489', '#b8a175', 3, 'calm'), 'aqB': ('#bda274', '#a68e62', 3, 'calm'), 'aqD': ('#a48f69', '#8f7b57', 4, 'calm'), 'trav': ('#ddcfaa', '#c6b68e', 6, ''), 'travS': ('#c4b48e', '#aa9a74', 6, ''),
 'ringA': ('#b87e5f', '#a26a4e', 8, ''), 'ringB': ('#a56a4e', '#8e583f', 8, ''), 'signin': ('#b99078', '#9f7862', 8, ''), 'wetS': ('#6f6248', '#574d39', 9, ''), 'slimeA': ('#6c7a4a', '#56633b', 9, ''),
 'aqW': ('#5d95a0', '#4c8390', 9, ''), 'aqF': ('#cfe3df', '#b3d1cf', 9, ''),
})
LEVEL = 36 / 48.99
PIER = .13          # half a pier
THIN, THICK = .22, .28 # half the depth of the upper row, and of the lower rows
R = .5 - PIER       # the arch
RING = .06
FLOOR = .78         # the floor of the channel above the lower edge of its level
WALL_IN, WALL_OUT, RIM = .135, .205, .21 # the walls of the channel: from the middle line, and their height
HALVES = (-1, 1)

# ---------- pieces ----------
def across(m, s, x0, a, z0, x1, b, z1, mt): m.box(x0, s * a, z0, x1, s * b, z1, mt)
def odd_stones(m, s, t, x0, x1, z0, z1, n):
    """Some blocks of another colour, on the joints of the wall."""
    for _ in range(n):
        w, h = .13, .125; x = x0 + m.r.random() * max(0, x1 - x0 - w); k = int((z1 - z0) / h)
        if k > 0: z = z0 + m.r.randrange(k) * h; across(m, s, x, t, z + .008, min(x1, x + w), t + .004, z + h - .008, m.r.choice(('aqD', 'aqB', 'aqD', 'ringB')))
def piers(m, s, t, z0, z1, bands=(), odd=2):
    """The two half piers of a tile. They stand a little before the wall above them."""
    channels.pier(m, s, t, z0, z1)
    for x0, x1 in ((-.498, -R), (R, .498)):
        across(m, s, x0, 0, z0, x1, t + .025, z1, 'aqA'); odd_stones(m, s, t + .025, x0, x1, z0, z1, odd)
        for z in bands: across(m, s, x0 - (0 if x0 < 0 else .006), 0, z, x1 + (0 if x0 > 0 else .006), t + .034, z + .055, 'ringA')
    for a, b in ((-.494, -R), (R, .494)):
        for i in range(1, round((z1-z0)/.122)):
            h = z0+i*.122
            across(m, s, a, t+.023, h, b, t+.03, h+.009, 'travS')
        across(m, s, a+.032, t+.025, z0+.035, a+.058, t+.031, z0+.081, 'aqD')
def arch(m, s, t, spring, top, laid=1., wood=False):
    """An arch of brick with the wall above it, up to `top`. laid = the part of the ring that stands, from both sides."""
    channels.arch(m, s, t, spring, laid, wood)
    n = 18; P = lambda i, r: (-r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n))
    y0, y1 = sorted((0, s * t)); Y0, Y1 = sorted((0, s * (t + .016)))
    def slab(a, b, c, d, u, v, mt): m.add([(x, y, z) for y in (u, v) for x, z in (a, b, c, d)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mt)
    for i in range(n):
        far = min(i, n - 1 - i) / (n / 2)
        if wood: slab(P(i, R - .045), P(i + 1, R - .045), P(i + 1, R), P(i, R), y0, y1, 'woodL' if i % 2 else 'wood')
        if wood and i%2 == 0:
            x, z = P(i+.5, R-.022)
            m.rod((x, s*t, z), (x, s*(t+.01), z), .011, None, 'iron', 6)
        if far >= laid: continue
        if i and i%2:
            (x, z), (X, Z) = P(i, R+.004), P(i, R+RING-.004)
            m.rod((x, s*(t+.017), z), (X, s*(t+.017), Z), .006, None, 'travS', 5)
        slab(P(i, R), P(i + 1, R), P(i + 1, R + RING), P(i, R + RING), Y0, Y1, ('ringA', 'ringB')[i % 2])
        a, b = P(i, R + RING), P(i + 1, R + RING); x0, x1 = max(-R, a[0]), min(R, b[0])
        if x1 <= x0: continue
        q = lambda x: spring + math.sqrt(max(0, (R + RING) ** 2 - x * x)); high = top if laid >= 1 else min(top, max(q(x0), q(x1)) + m.r.uniform(.0, .12))
        slab((x0, q(x0)), (x1, q(x1)), (x1, high), (x0, high), y0, y1, 'aqA')
def impost(m, s, t, z): [across(m, s, x0, 0, z, x1, t + .05, z + .035, 'trav') for x0, x1 in ((-.5, -R + .022), (R - .022, .5))]
def trough(m, s, z, x0=-.5, x1=.5, slabs=True):
    """Half of the open channel. A slab of stone lies over it at both ends of each tile: a quiet beat, and a bridge for the mason."""
    channels.channel(m, s, z, x0, x1)
    across(m, s, x0, 0, z, x1, WALL_IN, z + .02, 'signin'); across(m, s, x0, WALL_IN, z, x1, WALL_OUT, z + RIM - .02, 'aqB'); across(m, s, x0, WALL_IN - .01, z + RIM - .02, x1, WALL_OUT + .012, z + RIM, 'trav')
    if slabs:
        for a, b in ((-.5, -.41), (.41, .5)): min(b, x1) > max(a, x0) and across(m, s, max(a, x0), 0, z + RIM, min(b, x1), WALL_OUT + .02, z + RIM + .028, 'travS')
    for x in (-.351, -.136, .075, .282):
        if x0 < x < x1-.018:
            across(m, s, x, WALL_IN-.009, z+RIM-.029, x+.011, WALL_OUT+.014, z+RIM+.003, 'travS')
            if x < -.3 or .02 < x < .09:
                across(m, s, x, WALL_OUT-.001, z+.052, x+.023, WALL_OUT+.005, z+RIM-.02, 'wetLime')
                across(m, s, x-.007, WALL_OUT-.001, z+.13, x+.038, WALL_OUT+.006, z+.167, 'scaleLime')
def cornice(m, s, t, z, out=.045, high=.042): across(m, s, -.5, 0, z, .5, t + out, z + high, 'trav'); across(m, s, -.5, 0, z - .02, .5, t + out * .5, z, 'aqB')
def top(m, s):
    # The moving water and leak hide behind these same stones on every frame.
    m.r.seed(8 if s < 0 else 108)
    piers(m, s, THIN, 0, .74, (), 1)
    impost(m, s, THIN, .265)
    arch(m, s, THIN, .3, .74)
    cornice(m, s, THIN, FLOOR - .042)
    trough(m, s, FLOOR)
def low(m, s): piers(m, s, THICK, 0, .69, (), 1); impost(m, s, THICK, .215); arch(m, s, THICK, .25, .7); cornice(m, s, THICK, LEVEL - .042, .035)
def shaft(m, s, thick): piers(m, s, THICK if thick else THIN, 0, LEVEL, (.3,), 1)
def among(m, part, s, above=None):
    """The tile stands in a row: its neighbours, its other half and the row above throw their shade, but only itself shows.
    The neighbours stand a little apart, so that light falls on the ends: while people build, an end is open."""
    for x in (-2.3, -1.3, 0, 1.3, 2.3):
        for h in HALVES:
            if (x, h) != (0, s): m.at(x); part(m, h)
            if above and abs(x) < 2: m.at(x, 0, LEVEL); above(m, h)
    m.at(); m.unseen(); part(m, s)

# ---------- the line ----------
def aqtop(m, f, v): # the arch below the channel. 1 ready, 2 with other bricks and some moss, 3 on its timber form, 4 broken
    s = HALVES[v]
    if f == 3:
        def site(m, h): piers(m, h, THIN, 0, .294, (), 1); impost(m, h, THIN, .265); arch(m, h, THIN, .3, .74, .62, True); [m.rod((x, h * .12, 0), (x * .85, h * .12, .5), .02, None, 'wood', 6) for x in (-.27, .27)]; m.box(-.3, h * .1, .36, .3, h * .15, .4, 'wood')
        among(m, site, s); return
    if f == 4:
        def ruin(m, h): m.r.seed(5); piers(m, h, THIN, 0, .34, (), 1); impost(m, h, THIN, .265); arch(m, h, THIN, .3, .74, .42); [across(m, h, *q) for q in ((-.5, 0, .3, -.4, THIN, .74, 'aqA'), (.44, 0, .3, .5, THIN, .66, 'aqA'))]; trough(m, h, FLOOR, -.5, -.4)
        among(m, ruin, s); return
    among(m, top, s)
    if f == 2:
        y = s * (THIN + .03)
        for _ in range(5): x = m.r.uniform(-.48, .4); z = m.r.choice((.735, .3, .72)); m.box(x, y - .02, z, x + m.r.uniform(.05, .12), y + .02, z + .03, 'slimeA')
        for x, z in ((-.3, .6), (.2, .62), (.42, .5)): across(m, s, x, THIN, z, x + .1, THIN + .006, z + .06, m.r.choice(('ringB', 'aqD', 'trav')))
def aqlow(m, f, v): among(m, low, HALVES[v], lambda m, h: shaft(m, h, False)) # the lower row of arches
def aqpier(m, f, v): part = lambda m, h: shaft(m, h, f == 2); among(m, part, HALVES[v], part) # one level of a pier: 1 below the upper row, 2 below the lower row
def aqfoot(m, f, v): # what is under a pier: 1 beams of oak on the ground, 2 piles in the water
    s = HALVES[v]
    for x, w in ((-.5, 1), (.5, -1)):
        if f == 1:
            m.box(x, 0, 0, x + w * (PIER + .05), s * .4, .06, 'timberD'); m.box(x, s * .33, .05, x + w * (PIER + .03), s * .38, .1, 'timber')
            m.rod((x + w * .07, s * .42, .02), (x + w * .07, s * .24, .36), .022, None, 'timber', 6)
        else:
            for i in range(4): y = s * (.05 + i * .105); m.rod((x + w * .16, y, -.03), (x + w * .16, y, .13 + .03 * (i % 2)), .038, .034, 'wet', 7)
            m.rod((x + w * .06, s * .37, -.03), (x + w * .06, s * .37, .17), .04, .036, 'wet', 7); m.box(x, s * .3, .07, x + w * .2, s * .34, .11, 'timberD'); m.box(x, s * .4, -.004, x + w * .13, s * .425, .004, 'aqF')
    for x in (-.425, .425):
        if f == 1:
            detail.nails(m, x, s*.355, .101)
            m.rod((x, s*.344, .167), (x, s*.323, .201), .028, None, 'verdigris', 7)
            m.box(x-.034, s*.381, .051, x+.034, s*.392, .098, 'iron')
        else:
            detail.lash(m, .8*x, s*.365, .078, .041)
            m.cyl(x*1.035, s*.37, .098, .139, .042, None, 'verdigris', 7)
            m.cyl(x*1.035, s*.37, .169, .174, .032, None, 'cut', 7)
            m.cyl(.8*x, s*.365, .127, .138, .031, None, 'cut', 8)
def bend_trough(m, z, tank=True):
    """The channel comes from -y and goes on to +x. In the corner it runs through a small covered tank."""
    a, b = WALL_IN, WALL_OUT
    for x0, y0, x1, y1 in ((-a, -.5, a, a), (-a, -a, .5, a)): m.box(x0, y0, z, x1, y1, z + .02, 'signin')
    for g, w0, w1, z0, z1, mt in ((0, a, b, z, z + RIM - .02, 'aqB'), (.01, a - .01, b + .012, z + RIM - .02, z + RIM, 'trav')):
        m.box(-w1, -.5, z0, -w0, w1, z1, mt); m.box(-w0, w0, z0, .5, w1, z1, mt); m.box(w0, -.5, z0, w1, -w1, z1, mt); m.box(w0, -w1, z0, .5, -w0, z1, mt)
    if tank: m.box(-.225, -.225, z, .225, .225, z + RIM + .06, 'aqA'); m.box(-.25, -.25, z + RIM + .06, .25, .25, z + RIM + .1, 'trav'); m.box(-.12, -.12, z + RIM + .1, .12, .12, z + RIM + .125, 'travS')
    m.box(-b - .02, -.5, z + RIM, b + .02, -.41, z + RIM + .028, 'travS'); m.box(.41, -b - .02, z + RIM, .5, b + .02, z + RIM + .028, 'travS')
    if tank:
        channels.tank(m, z)
        h = z+RIM+.125
        for x in (-.071, .071):
            detail.nails(m, x, .038, h)
        detail.line(m, [(-.047, -.031, h), (-.047, -.031, h+.032), (.047, -.031, h+.032), (.047, -.031, h)], .011, 'verdigris')
        detail.chip(m, .144, -.25, h-.025, .043)
        m.box(-.227, -.211, z+.05, -.222, -.155, z+.231, 'wetLime')
def bend_wall(m, t, z0, z1, crown):
    """A corner stands on one solid pier: here the eye rests, and here the push of both rows ends."""
    channels.bend(m, z1, crown)
    cap = z1-.006 if crown else z1
    m.box(-.31, -.31, z0, .31, .31, cap, 'aqA')
    m.box(-t, -.498, z0, t, -.31, cap, 'aqA')
    m.box(.31, -t, z0, .498, t, cap, 'aqA')
    for x, y in ((-.31, -.31), (.31, -.31), (.31, .31), (-.31, .31)): m.box(x - .035, y - .035, z0, x + .035, y + .035, cap-.002, 'aqB')
    if crown:
        m.box(-.35, -.35, z1-.045, .35, .35, z1, 'trav')
        m.box(-t-.04, -.5, z1-.042, t+.04, -.35, z1, 'trav')
        m.box(.35, -t-.04, z1-.042, .5, t+.04, z1, 'trav')
    else: m.box(-.318, -.318, .3, .318, .318, .355, 'ringA')
    for i in range(1, 6):
        h = z0+(z1-z0)*i/6
        m.box(-.349, -.342, h, -.27, .343, h+.012, 'travS')
        m.box(-.341, .308, h, .34, .314, h+.012, 'travS')
def aqbend(m, f, v): # a corner. 1 with the channel, 2 a level of its pier, 3 the ledge above the lower row
    if f == 1: bend_wall(m, THIN, 0, FLOOR, True); bend_trough(m, FLOOR)
    else: bend_wall(m, THIN, 0, LEVEL, f == 3)
def tufts(m, x0, y0, x1, y1): # some grass at the foot of the wall. The ground itself has the colours of the season, so no bank of earth
    for _ in range(5): blades(m, m.r.uniform(x0, x1), m.r.uniform(y0, y1), m.r.uniform(.05, .1), 6, ('bladeA', 'bladeL', 'reedL'), .035, .011)
def aqground(m, f, v): # where the land is as high as the spring: 1 the channel in the grass, 2 below a street, 3 a trench with stones
    z = FLOOR - LEVEL
    if f == 3:
        detail.coil(m, -.21, .033, .018, .05)
        for x in (-.342, .352):
            m.box(x, -.232, .097, x+.067, .224, .123, 'woodN')
            detail.nails(m, x+.03, -.173, .124, .009)
        trade.rule(m, .035, -.066, .017, .284)
    if f == 3: m.box(-.5, -.24, 0, .5, .24, .012, 'dig'); [m.box(-.5 + i * .25, s * .16 - .05, 0, -.28 + i * .25, s * .16 + .05, .09, m.r.choice(('aqA', 'aqB'))) for i in range(4) for s in HALVES if m.r.random() < .75]; [m.ball(m.r.uniform(-.45, .45), s * m.r.uniform(.3, .36), 0, .07, 'dig', .6, 7) for s in HALVES for _ in range(5)]; return
    if f == 2:
        for x in (-.306, .289):
            m.box(x-.015, -.215, .018, x+.02, .214, .021, 'wetLime')
            m.box(x-.046, .146, .021, x+.042, .173, .024, 'verdigris')
        for x in (-.46, .456):
            m.box(x, -.201, z+RIM+.049, x+.012, .207, z+RIM+.052, 'travS')
        detail.prints(m, (-.09, -.209), (.016, .179), .018, 3, 'scuff')
        for x in (-.5, .41): m.box(x, -.225, 0, x + .09, .225, z + RIM + .02, 'aqA'); m.box(x - .0, -.245, z + RIM + .02, x + .09, .245, z + RIM + .05, 'trav')
        for i in range(4): m.box(-.41 + i * .205, -.23, 0, -.41 + i * .205 + .195, .23, .018, ('travS', 'trav')[i % 2])
        return
    for s in HALVES: across(m, s, -.5, 0, 0, .5, WALL_OUT, z, 'aqB'); trough(m, s, z); tufts(m, -.48, s * .25, .48, s * .31)
def aqgroundbend(m, f, v): # 1 ready, 3 a trench
    z = FLOOR - LEVEL
    if f == 3:
        detail.coil(m, .01, .013, .018, .066)
        tools.flag(m, -.162, .158, .076, colour='cinnabar')
        m.box(-.227, -.287, .092, .231, -.226, .12, 'woodN')
        trade.rule(m, .222, -.057, .018, .23)
    if f == 3: m.box(-.24, -.5, 0, .24, .24, .012, 'dig'); m.box(-.24, -.24, 0, .5, .24, .0125, 'dig'); [m.box(*p, .09, m.r.choice(('aqA', 'aqB'))) for p in ((-.21, -.45, 0, -.11, -.2), (.11, -.45, 0, .21, -.24), (-.2, .1, 0, .1, .2), (.2, .1, 0, .45, .2), (.24, -.2, 0, .46, -.1)) if len(p) == 5]; return
    m.box(-WALL_OUT, -.5, 0, WALL_OUT, WALL_OUT, z, 'aqB'); m.box(0, -WALL_OUT, 0, .5, WALL_OUT, z, 'aqB'); bend_trough(m, z); tufts(m, -.31, -.5, -.25, .3); tufts(m, -.3, .25, .5, .31)
TWIN = RIM + .028
def aqtwin(m, f, v): # the second channel on the first one. The place is that of the first
    s = HALVES[v]; z = FLOOR + RIM
    def second(m, h): across(m, h, -.5, 0, z, .5, WALL_OUT + .03, z + .028, 'trav'); trough(m, h, z + .028)
    among(m, second, s)
def aqtwinbend(m, f, v): z = FLOOR + RIM; m.box(-.235, -.5, z, .235, .235, z + .028, 'trav'); m.box(0, -.235, z, .5, .235, z + .0275, 'trav'); bend_trough(m, z + .028)
WATER = FLOOR + .15
def ripples(m, f, along): # f = 1 to 4. Four steps move everything by two lengths of .27, and then the pattern is the same
    for k in range(5):
        for j, y in enumerate((-.05, .06)):
            if (k + j) % 2: continue
            a = -.62 + (k + (f - 1) / 2 + j * .4) * .27; b = a + (.17, .1)[j]; a, b = max(a, -.41), min(b, .41)
            if b - a > .02: along(a, b, y)
def aqwater(m, f, v): # the water in the open channel; it goes to +x
    [top(m, s) for s in HALVES]; m.cover(); m.box(-.41, -WALL_IN, WATER - .02, .41, WALL_IN, WATER, 'aqW'); ripples(m, f, lambda a, b, y: m.box(a, y - .012, WATER, b, y + .012, WATER + .004, 'aqF'))
def aqwaterbend(m, f, v): # it comes from -y and goes to +x
    aqbend(m, 1, 0); m.cover(); m.box(-WALL_IN, -.41, WATER - .02, WALL_IN, -.2, WATER, 'aqW'); m.box(.2, -WALL_IN, WATER - .02, .41, WALL_IN, WATER, 'aqW')
    ripples(m, f, lambda a, b, y: b > .2 and m.box(max(.2, a), y - .012, WATER, b, y + .012, WATER + .004, 'aqF')); ripples(m, f, lambda a, b, y: a < -.2 and m.box(y - .012, a, WATER, y + .012, min(-.2, b), WATER + .004, 'aqF'))

# ---------- old age ----------
def aqleak(m, f, v): # water finds a joint: ferns on an old pier. Three steps of the drops. It hangs on the side at -y
    top(m, -1); m.at(1); top(m, -1); m.at(); m.cover(); m.r.seed(11); y = -THIN - .03
    m.box(.41, y - .006, .32, .46, y + .02, .74, 'aqD'); m.box(.43, y - .008, .0, .47, y + .02, .26, 'aqD')
    for x, z, h in ((.44, .3, .09),): m.at(x, y - .02, z); fernleaf(m, 0, 0, h, ('leafC', 'bladeA', 'leafA'))
    for i in range(3): z = .62 - ((i + (f - 1) / 3) % 3) * .2; m.box(.405, y - .05, z - .035, .418, y - .038, z, 'aqF')
def aqrubble(m, f, v): # what lies below a broken arch
    for _ in range(16): x, y, k = m.r.gauss(0, .17), m.r.gauss(0, .15), m.r.uniform(.05, .1); m.box(x - k, y - k * .7, 0, x + k, y + k * .7, k * m.r.uniform(.7, 1.3), m.r.choice(('aqA', 'aqB', 'aqD', 'ringA', 'trav')))
    for i in range(8):
        a = i*2.39
        x, y = .317*math.cos(a), .249*math.sin(a)
        m.rod((x, y, .018), (x+.073, y+.044, .058), .034, None, 'ringB' if i%2 else 'travS', 5)
    detail.moss(m, -.231, .193, .078)
    # A fallen coping stone still has its copper strap.
    m.rod((-.328, -.202, .073), (.104, -.116, .183), .041, None, 'travB', 6)
    m.rod((-.214, -.179, .103), (-.18, -.173, .111), .048, None, 'verdigris', 6)
    m.box(.123, .122, .089, .261, .264, .146, 'travS')
    detail.chip(m, .224, .127, .146, .058)

# ---------- work ----------
def aqpeg(m, f, v): # where the line will go: 1 straight, 2 a corner
    A = [(-.5, 0), (.5, 0)] if f == 1 else [(0, -.5), (0, 0), (.5, 0)]
    P = [(-.25, 0), (.25, 0)] if f == 1 else [(0, -.25), (0, 0), (.25, 0)]
    for x, y in P: m.rod((x, y, 0), (x, y, .17), .016, .014, 'woodL', 5); m.ball(x, y, .17, .02, 'red', 1, 5)
    for (a, b), (c, d) in zip(A, A[1:]): m.rod((a, b, .13), (c, d, .13), .007, None, 'rope', 4)
    for x, y in P:
        detail.lash(m, x, y, .13)
        # The surveyor marks the foot of each peg in powdered lime.
        m.box(x-.034, y-.061, 0, x+.034, y+.061, .01, 'lime2')
    detail.coil(m, -.217, .146, .009, .052)
    if f == 2: tools.flag(m, 0, 0, .165)
    else: trade.rule(m, .111, .077, .012, .216)
def aqscaf(m, f, v): # one level of poles and boards on this side of the row
    s = HALVES[v]; y0, y1 = THICK + .06, THICK + .22
    m.box(-.5, s*(y1-.045), LEVEL-.136, .5, s*(y1-.009), LEVEL-.09, 'woodD')
    for x in (-.36, .36):
        m.rod((x, s*y1, LEVEL-.287), (x, s*y0, LEVEL-.111), .019, None, 'woodL', 5)
    for x in (-.36, .36): m.rod((x, s * y1, 0), (x, s * y1, LEVEL + .02), .016, None, 'woodL', 5); m.rod((x, s * .2, LEVEL - .1), (x, s * (y1 + .04), LEVEL - .1), .013, None, 'wood', 5)
    m.rod((-.5, s * y1, .36), (.5, s * y1, .36), .012, None, 'woodL', 5); m.rod((-.36, s * (y1 + .012), .02), (.36, s * (y1 + .012), LEVEL - .1), .011, None, 'wood', 5)
    for i in range(3): m.box(-.5, s * (y0 + i * .055), LEVEL - .09, .5, s * (y0 + i * .055 + .048), LEVEL - .07, ('woodL', 'wood', 'woodL')[i])
    for x in (-.36, .36):
        for h in (.36, LEVEL-.097): detail.lash(m, x, s*y1, h)
        for i in range(3): detail.nails(m, x, s*(y0+.025+i*.055), LEVEL-.07, .01)
    detail.coil(m, -.391, s*.41, LEVEL-.069, .051)
    for i in range(5):
        a = .053+i*.049
        m.box(a, s*.508, .169, a+.049, s*.497, .375, 'linen' if i%2 else 'dyedWool')
    detail.prints(m, (-.29, s*.416), (.29, s*.416), LEVEL-.07, 4, 'lime2')
def aqcrane(m, f, v): # stands on the end of the finished channel and reaches out along +x
    z = FLOOR + RIM; m.box(-.36, -.25, z, .4, -.17, z + .05, 'timber'); m.box(-.36, .17, z, .4, .25, z + .05, 'timber'); m.at(0, 0, z + .05); crane(m, -.02, 0, (.62, 0, 1.0), .23, 'aqA', .45, ()); m.rod((.62, 0, 1.0), (-.45, 0, .02), .006, None, 'rope', 4); m.at()
    for d in (-1, 1):
        m.box(-.284, .166*d, z+.05, -.239, .256*d, z+.061, 'verdigris')
        detail.lash(m, -.021, .196*d, z+.089, .042)
    tools.flag(m, .615, 0, z+1.031, -1)

def aqyard(m, f, v): # stones, bricks and a cart for them, on the next tile of the line
    pile(m, -.4, -.36, (3, 2)); bricks(m, .1, -.42, 3, 2, 3, 'ringA'); x, y, z = -.02, .12, .17
    m.box(x - .3, y - .15, z, x + .22, y + .15, z + .035, 'woodL'); [m.box(x - .3, y + q * .15 - .012, z, x + .22, y + q * .15 + .012, z + .1, 'wood') for q in HALVES]; m.rod((x - .05, y - .24, z), (x - .05, y + .24, z), .018, None, 'woodD', 6)
    for q in HALVES: m.rod((x - .05, y + q * .185, z), (x - .05, y + q * .215, z), .165, None, 'wood', 16); m.rod((x - .05, y + q * .18, z), (x - .05, y + q * .22, z), .05, None, 'woodD', 8); m.rod((x + .2, y + q * .1, z + .01), (x + .52, y + q * .07, .03), .016, None, 'woodL', 5)
    m.box(x - .24, y - .1, z + .035, x - .02, y + .1, z + .16, 'aqA'); m.box(x + .02, y - .09, z + .035, x + .18, y + .08, z + .14, 'aqB')
    for q in HALVES:
        m.rod((x-.05, y+q*.219, z), (x-.05, y+q*.244, z), .026, None, 'iron', 7)
        for i in range(6):
            a = i*math.pi/3
            m.rod((x-.05, y+q*.216, z), (x-.05+.145*math.cos(a), y+q*.216, z+.145*math.sin(a)), .009, None, 'woodL', 5)
        detail.line(m, [(x+.073*q, y-.16, z+.026), (x+.073*q, y-.093, z+.161),
                        (x+.073*q, y+.093, z+.161), (x+.073*q, y+.16, z+.026)], .01, 'rope')

    detail.coil(m, .313, .323, .012, .081)
    for d in (-1, 1):
        m.box(x-.25, y+.165*d, z+.052, x+.193, y+.157*d, z+.094, 'cinnabar')
        for u in (-.206, .166):
            m.box(u, y+.169*d, z+.016, u+.032, y+.16*d, z+.108, 'verdigris')
    detail.pail(m, -.363, .369, .016, 'lime2')

# ---------- both ends ----------
def pile(m, x, y, rows=(3, 2)):
    for k, n in enumerate(rows):
        for i in range(n): m.box(x + k * .1 + i * .21, y, k * .12, x + k * .1 + i * .21 + .2, y + .16, k * .12 + .115, ('aqA', 'aqB')[(i + k) % 2])
def rocks(m, wide=.4):
    for x, y, r, h in ((-.34, .2, .17, .2), (-.14, .4, .19, .3), (.14, .4, .19, .34), (.35, .22, .16, .2), (-.42, -.06, .09, .1), (.42, -.02, .09, .12)): layered(m, x * wide / .4, y, r, h, 2 if h > .15 else 1, m.r.uniform(0, 3))
def aqspring(m, f, v): # 1 a free spring: water between stones, 2 men build round it, 3 the house of the spring. Its channel leaves at -y
    channels.spring(m, f)
    z = FLOOR - LEVEL
    if f == 1:
        detail.ripple(m, .016, -.058, .021, .112)
        detail.moss(m, -.199, .106, .067)
        rocks(m); m.prism([(.24 * math.cos(a * .52), .02 + .2 * math.sin(a * .52)) for a in range(12)], 0, .02, 'aqW'); m.prism([(-.1, -.5), (.02, -.5), (.1, -.1), (-.06, -.1)], 0, .018, 'aqW')
        for x, y, w in ((-.05, .1, .1), (.08, .0, .07), (-.02, -.3, .05), (.0, .17, .06)): m.box(x - w, y - .012, .02, x + w, y + .012, .026, 'aqF')
        for x, y, h in ((-.26, .02, .15), (.27, .06, .17), (.2, -.16, .11)): fernleaf(m, x, y, h, ('leafC', 'leafA', 'bladeA'))
        return
    rocks(m, .46); a = .33; y0, y1 = -.06, .38; high = .42 if f == 3 else .24; m.box(-a, y0, 0, a, y1, high, 'aqA')
    if f == 3:
        for x in (-a, a): m.box(x - .035, y0 - .02, 0, x + .035, y0 + .05, high, 'aqB')
        m.box(-a - .04, y0 - .04, high, a + .04, y1 + .03, high + .04, 'trav'); m.gable(-a, y0, a, y1, high + .04, .17, 'y', 'aqA', .06)
        n = 12; r = .17; c = .21
        m.box(-r, y0 - .012, 0, r, y0 + .01, c, 'dark')
        for i in range(n):
            g, h = math.pi * i / n, math.pi * (i + 1) / n; P = [(q * math.cos(t), y0 - .012, c + q * math.sin(t)) for q, t in ((r, g), (r, h), (r + .05, h), (r + .05, g))]; m.add([(0, y0 - .012, c), P[0], P[1]], [(0, 1, 2)], 'dark'); m.add([(x, y0 - .02, k) for x, _, k in P], [(0, 1, 2, 3)], ('ringA', 'ringB')[i % 2])
    else: [m.pole(x, y, .62) for x in (-.42, .42) for y in (-.14, .3)]; m.rod((-.42, -.14, .4), (.42, -.14, .4), .013, None, 'woodL', 5); m.box(-.45, -.2, .4, .45, -.1, .42, 'woodL'); pile(m, .2, -.42, (2, 1)); ladder(m, (-.3, -.3, 0), (-.3, -.14, .5))
    for s in HALVES: m.box(s * WALL_IN, -.5, 0, s * WALL_OUT, y0, z + RIM - .02, 'aqB'); m.box(s * (WALL_IN - .01), -.5, z + RIM - .02, s * (WALL_OUT + .012), y0, z + RIM, 'trav')
    m.box(-WALL_IN, -.5, 0, WALL_IN, y0, z + (.15 if f == 3 else .02), 'aqW' if f == 3 else 'signin')
    if f == 3: [m.box(x - .012, a, z + .15, x + .012, b, z + .156, 'aqF') for x, a, b in ((-.07, -.44, -.3), (.03, -.36, -.18), (.08, -.48, -.4))]; m.box(-WALL_OUT - .02, -.5, z + RIM, WALL_OUT + .02, -.41, z + RIM + .028, 'travS')
    fernleaf(m, -.42, -.22, .15, ('leafC', 'leafA')); fernleaf(m, .4, -.2, .12, ('leafC', 'bladeA'))
    if f == 2:
        detail.prints(m, (-.338, -.147), (.25, -.147), .42, 4, 'lime2')
        # The scaffold is narrower than the pail. Rest it on the wall.
        detail.pail(m, .205, .059, high, 'lime2')
        for x in (-.42, .42): detail.lash(m, x, -.14, .396)
    else:
        detail.frieze(m, (-a, y0, a, y1), 'b', .018, .642, .31, .018, 'hallR')
        for x in (-.279, .279):
            m.box(x, -.071, .096, x+.021, -.058, .342, 'scaleLime')
            detail.moss(m, x, -.08, .031, .67)
        detail.ripple(m, 0, -.233, z+.151, .076)
BODY = .74
def tower_wall(m, z0, z1):
    # Keep the four corner caps clear of the horizontal face on a bare level.
    b = BODY; m.box(-b, -b, z0, b, b, z1-.006, 'aqA')
    for x in (-b, b):
        for y in (-b, b): m.box(x - .07 if x < 0 else x - .1, y - .07 if y < 0 else y - .1, z0, x + .1 if x < 0 else x + .07, y + .1 if y < 0 else y + .07, z1, 'aqB')
def eye(m, side, u, z, r, deep='dark'):
    """A window with a round top and a ring of brick, on the wall of the tower."""
    b = BODY; f = {'f': lambda q, d, h: (q, -b - d, h), 'b': lambda q, d, h: (-q, b + d, h), 'r': lambda q, d, h: (b + d, q, h), 'l': lambda q, d, h: (-b - d, -q, h)}[side]; n = 10
    m.add([f(u - r, .004, z - r * 1.5), f(u + r, .004, z - r * 1.5), f(u + r, .004, z), f(u - r, .004, z)], [(0, 1, 2, 3)], deep)
    for i in range(n):
        g, h = math.pi * i / n, math.pi * (i + 1) / n; p = lambda q, t, d: f(u + q * math.cos(t), d, z + q * math.sin(t)); m.add([f(u, .004, z), p(r, g, .004), p(r, h, .004)], [(0, 1, 2)], deep); m.add([p(r, g, .014), p(r + .045, g, .014), p(r + .045, h, .014), p(r, h, .014)], [(0, 1, 2, 3)], ('ringA', 'ringB')[i % 2])
    A, B = f(u - r - .03, 0, z - r * 1.5 - .03), f(u + r + .03, .03, z - r * 1.5); m.box(*A, *B, 'trav')
def aqtower(m, f, v): # the water tower, in parts of one level: 1 the tank and the roof, 2 a level below it, 3 poles round a level, 4 the plot with its footing
    b = BODY
    channels.tower(m, f, b, LEVEL)
    if f == 1:
        tower_wall(m, 0, 1.2); m.box(-b - .1, -b - .1, FLOOR - .042, b + .1, b + .1, FLOOR, 'trav'); m.box(-b - .05, -b - .05, FLOOR - .062, b + .05, b + .05, FLOOR - .042, 'aqB'); m.box(-b - .11, -b - .11, 1.2, b + .11, b + .11, 1.25, 'trav')
        for d in 'frbl': [eye(m, d, u, 1.03, .075) for u in (-.45, 0, .45)]; eye(m, d, 0, .42, .15, 'aqD')
        m.hip(-b, -b, b, b, 1.25, .42, .13); m.cyl(0, 0, 1.63, 1.74, .05, .035, 'trav', 9); m.ball(0, 0, 1.77, .05, 'bronze', 1.2, 9)
    elif f == 2:
        tower_wall(m, 0, LEVEL); m.box(-b - .012, -b - .012, .3, b + .012, b + .012, .355, 'ringA')
        for d in 'frbl': eye(m, d, 0, .6, .05)
    elif f == 3:
        e = b + .2
        for i in range(4):
            c, s = math.cos(i * math.pi / 2), math.sin(i * math.pi / 2); T = lambda x, y: (x * c - y * s, x * s + y * c)
            for x in (-e, -.3, .3): m.rod((*T(x, -e), 0), (*T(x, -e), LEVEL + .02), .017, None, 'woodL', 5)
            m.rod((*T(-e, -e), .34), (*T(e, -e), .34), .013, None, 'woodL', 5); m.rod((*T(-.3, -e - .012), .02), (*T(.3, -e - .012), .62), .012, None, 'wood', 5)
            for j in range(3): m.rod((*T(-e, -e + .025 + j * .055), LEVEL - .08), (*T(e, -e + .025 + j * .055), LEVEL - .08), .026, None, ('woodL', 'wood')[j % 2], 4)
    else:
        m.prism([(-.92, -.9), (.88, -.94), (.95, .3), (.9, .92), (-.85, .95), (-.96, .1)], 0, .014, 'dig'); [m.box(*q, 'aqD') for q in ((-b, -b, 0, b, -b + .16, .1), (-b, b - .16, 0, b, b, .1), (-b, -b + .16, 0, -b + .16, b - .16, .1), (b - .16, -b + .16, 0, b, b - .16, .1))]
        pile(m, -.3, -.2, (3, 2)); bricks(m, .2, .25, 3, 3, 3, 'ringA'); [m.rod((x, y, 0), (x, y, .2), .016, None, 'woodL', 5) for x in (-.9, .9) for y in (-.9, .9)]
    if f in (1, 2):
        for side in 'frbl':
            rect = (-b, -b, b, b)
            if f == 1:
                detail.frieze(m, rect, side, .11, 2*b-.11, .825, .017, 'hallR', 'yellowP')
                for u in (-.45, 0, .45):
                    m.on(rect, side, b+u-.098, b+u+.098, .911, .939, .001, .037, 'trav')
                    m.on(rect, side, b+u-.083, b+u-.059, .876, .911, .002, .012, 'wetLime')
            for q in (.061, 2*b-.074):
                for i in range(1, 9 if f == 1 else 6):
                    m.on(rect, side, q-.042, q+.089, i*.125, i*.125+.009, .069, .074, 'travS')
        if f == 1:
            m.cyl(0, 0, 1.694, 1.739, .065, .046, 'verdigris', 10)
    elif f == 3:
        for s in HALVES:
            detail.prints(m, (-.53, s*(e-.077)), (.117, s*(e-.077)), LEVEL-.055, 5, 'lime2')
            for x in (-.3, .3):
                detail.lash(m, x, s*e, .34)
                detail.lash(m, x, s*e, LEVEL-.083)
        detail.pail(m, .516, e-.084, LEVEL-.057, 'lime2')
        trade.plumb(m, -.3, -e, .34, .273)
    else:
        trade.rule(m, -.524, .428, .018, .516)
        detail.coil(m, -.306, -.469, .016, .096)
        detail.pail(m, .419, -.437, .016, 'lime2')
def aqbasin(m, f, v): # at the foot of the tower, before its side at -y: 1 dry, 2 with water
    channels.basin(m, f == 2)
    b = BODY; x0, x1, y0, y1 = -.52, .3, -1.02, -b - .02; h = .15
    m.box(x0 - .06, y0 - .04, 0, x1 + .06, y1, .03, 'travS'); m.box(x0, y0, .03, x1, y0 + .05, h, 'aqB'); m.box(x0, y0+.05, .03, x0 + .05, y1, h, 'aqB'); m.box(x1 - .05, y0+.05, .03, x1, y1, h, 'aqB'); m.box(x0 - .015, y0 - .015, h, x1 + .015, y0 + .065, h + .025, 'trav'); m.box(x0 - .015, y0+.065, h, x0 + .065, y1, h + .025, 'trav'); m.box(x1 - .065, y0+.065, h, x1 + .015, y1, h + .025, 'trav')
    m.box(x0 + .05, y0 + .05, .03, x1 - .05, y1, h - .035 if f == 2 else .045, 'aqW' if f == 2 else 'signin')
    for x in (-.36, -.11, .14):
        m.box(x - .05, y1 - .02, .3, x + .05, y1 + .03, .4, 'trav'); m.ball(x, y1 - .025, .345, .03, 'bronze', 1, 7)
        if f == 2:
            for i in range(4): t0, t1 = i / 4, (i + 1) / 4; m.rod((x, y1 - .04 - .09 * t0, .335 - .2 * t0 * t0), (x, y1 - .04 - .09 * t1, .335 - .2 * t1 * t1), .011, .009, 'aqF', 5)
            m.prism([(x + .045 * math.cos(a * .8), y1 - .13 + .03 * math.sin(a * .8)) for a in range(8)], h - .035, h - .03, 'aqF')
    m.box(.44, y1 - .012, 0, .66, y1 + .02, .36, 'wood'); m.box(.42, y1 - .008, .36, .68, y1 + .02, .4, 'trav'); m.box(.548, y1 - .016, 0, .552, y1 + .02, .36, 'dark')
    if f == 2: m.jar(.42, -.93, 0, .8); m.jar(.52, -.98, 0, .7)
    detail.basin(m, x0-.015, y0-.015, x1+.015, h+.025, .067, .029)
    for x in (-.36, -.11, .14):
        m.rod((x, y1-.01, .344), (x, y1-.036, .344), .038, .034, 'verdigris', 10)
        if f == 2: detail.ripple(m, x, y1-.125, h-.034, .052)
        else: m.ball(x, y1-.128, .045, .045, 'wetLime', .075, 7)
    for z in (.07, .273):
        for x in (.44, .605):
            m.box(x, y1-.022, z, x+.055, y1-.01, z+.022, 'verdigris')
def aqlink(m, f, v): # the last step: from the line at -x to the wall of the tower. 1 one channel, 2 two
    x1 = -.5 + 1 - BODY + .01
    for s in HALVES:
        across(m, s, -.5, 0, FLOOR - .042, x1, THIN + .045, FLOOR, 'trav'); trough(m, s, FLOOR, -.5, x1); m.box(-.5, s * .02, FLOOR - .2, x1, s * THIN, FLOOR - .042, 'aqA')
        if f == 2: across(m, s, -.5, 0, FLOOR + RIM, x1, WALL_OUT + .03, FLOOR + RIM + .028, 'trav'); trough(m, s, FLOOR + RIM + .028, -.5, x1)

ONE = [1]
MODELS = { # name: (function, size, stages, variants)
 'aqtop': (aqtop, 1, [1, 2, 3, 4], 2), 'aqlow': (aqlow, 1, ONE, 2), 'aqpier': (aqpier, 1, [1, 2], 2), 'aqfoot': (aqfoot, 1, [1, 2], 2), 'aqbend': (aqbend, 1, [1, 2, 3], 1),
 'aqground': (aqground, 1, [1, 2, 3], 1), 'aqgroundbend': (aqgroundbend, 1, [1, 3], 1), 'aqtwin': (aqtwin, 1, ONE, 2), 'aqtwinbend': (aqtwinbend, 1, ONE, 1),
 'aqwater': (aqwater, 1, [1, 2, 3, 4], 1), 'aqwaterbend': (aqwaterbend, 1, [1, 2, 3, 4], 1), 'aqleak': (aqleak, 1, [1, 2, 3], 1), 'aqrubble': (aqrubble, 1, ONE, 1),
 'aqpeg': (aqpeg, 1, [1, 2], 1), 'aqscaf': (aqscaf, 1, ONE, 2), 'aqcrane': (aqcrane, 1, ONE, 1), 'aqyard': (aqyard, 1, ONE, 1),
 'aqspring': (aqspring, 1, [1, 2, 3], 1), 'aqtower': (aqtower, 2, [1, 2, 3, 4], 1), 'aqbasin': (aqbasin, 2, [1, 2], 1), 'aqlink': (aqlink, 1, [1, 2], 1),
}
# The two long sides are alike, so side 2 is side 0 with the halves changed.
TWO_SIDES = {'aqtop', 'aqlow', 'aqpier', 'aqfoot', 'aqground', 'aqtwin', 'aqwater', 'aqscaf'}
# The tower is the same on its four walls; its basin has a picture of its own.
ONE_SIDE = {'aqrubble', 'aqtower'}
FRONT_ONLY = {'aqleak'} # on a wall, so it shows only from sides 0 and 3
NO_SHADE = set(MODELS) # the game works out the shade of the whole line, see src/view/aqueductShade.ts

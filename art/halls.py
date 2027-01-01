# The great halls of a large town: the market hall (macellum) and the large baths, both on 5 x 5 tiles.
#
# A picture of 5 x 5 tiles is heavy, so the hall is a set of parts that src/view/halls.ts puts together. The ring round its court
# has four wings. Each one is the picture of the wing at the front, from another side: so one drawing from four sides makes the
# whole ring, however the map is turned. The fish house is round, and one picture is enough. The whole hall is drawn only for
# its shade on the ground. A building site of 5 x 5 tiles uses the same ring with raw walls.
#
# Noble and quiet: long pale walls, few openings, one deep red band, and the light on the columns.
import math
import building
import public_ruins as remains
import public_stages as stages
from works_market import section
from beauty import garland, plinth
from fire import FLAMES, WEEDY, ash, beam, broken, burns, heap, litter, weeds
from handsome import acroter, limed, palmettes, sign
from homes import TONES
from kit import S, ghost
import public_life as life
from work import brace
from people import body, catch, fishes, good, person, put, tool
from sites import basket, blocks, bricks, ladder, lime_pit, logs, spade, rough_wall, stones
import public_baths
import detail_fittings as detail
import public_site as trade
from sizes import HEAD, TALL

S.update({
 'hallW': ('#eadcc0', '#dccbaa', 4, 'wall'), 'hallR': ('#98503f', '#844436', 5, ''), 'vault': ('#b9a688', '#af9c7e', 2.2, ''), 'vaultD': ('#94866f', '#887a65', 6, ''), 'rib': ('#c9baa0', '#bdae94', 5, ''),
 'glass': ('#a7c6c0', '#8db0ac', 6, ''), 'glassD': ('#6f9490', '#5f8380', 6, ''), 'shopD': ('#5b3a30', '#4b2f27', 6, ''), 'siteE': ('#b89c73', '#af9369', 5, ''), 'poolW': ('#5f9a9f', '#4f898f', 6, ''), 'marbF': ('#ddd2bb', '#cfc2a7', 4, 'flag'), 'awn': ('#efe8da', '#ece4d5', 5, ''), 'towel': ('#efe7d6', '#dfd4be', 9, ''),
})
O, I = 2.28, 1.42          # the outer wall and the columns round the court, from the middle
M, EAVE, RIDGE = 1.86, .56, .82
SLOPE = .06                # the eaves stand out so far


def opening(m, R, s, u, w, h, z=0, inside='shopD', frame='travL', arch=False):
    """A high opening with a frame of stone. An arch has five steps, which is round enough for its size."""
    m.on(R, s, u - w / 2 - .045, u + w / 2 + .045, z, z + h + .045, 0, .02, frame); m.on(R, s, u - w / 2, u + w / 2, z, z + h - (w * .32 if arch else 0), .01, .026, inside)
    if arch:
        for i in range(5): a = -1 + .4 * i; t = 1 - max(abs(a), abs(a + .4)) * .82; m.on(R, s, u + a * w / 2, u + (a + .4) * w / 2, z + h - w * .32, z + h - w * .32 + w * .42 * math.sqrt(max(0, 1 - ((a + .2) ** 2))) , .01, .026, inside)

# ---------- one wing of the ring, seen from its front at -y. The others are its pictures from the other sides ----------
def mitred(m, z, rise, tones): # the roof of one wing: it falls to the street and to the court, and is cut at the corners
    m.tiles = tones; a, b, t = O + SLOPE, I - .1, z + rise
    m.slope((-a, -a, z), (a, -a, z), (M, -M, t), (-M, -M, t)); m.slope((b, -b, z - .02), (-b, -b, z - .02), (-M, -M, t), (M, -M, t))
    limed(m, ((-M, -M, t + .014), (M, -M, t + .014)), r=.02) # at the corners the line is of tiles: a pale one would stand there like a pole
    for s in (-1, 1): m.rod((s * a, -a, z + .015), (s * M, -M, t + .014), .024, None, m.hip_cap, 6); m.rod((s * b, -b, z), (s * M, -M, t + .014), .024, None, m.hip_cap, 6); palmettes(m, (-a + .16, -a), (a - .16, -a), z)
def portico(m): # columns before the shops, on the side of the court
    R = (-1.7, -O, 1.7, -I - .26); m.box(-1.7, -I - .32, 0, 1.7, -I - .26, EAVE, 'hallW'); m.box(-I, -I - .26, 0, I, -I + .06, .045, 'travA')
    for x in (-.96, 0, .96): opening(m, R, 'b', 1.7 - x, .58, .4)
    for x in (-I, -.48, .48): m.column(x, -I, .04, EAVE - .08, .046, 'marble', 'travL')
    m.box(-I - .06, -I - .055, EAVE - .1, I + .06, -I + .055, EAVE - .015, 'travL')
def outer(m, gap=0, h=EAVE): # the wall at the street: tufa below, a red band under the eaves
    for x0, x1 in (((-O, O),) if not gap else ((-O, -gap), (gap, O))):
        m.box(x0, -O, 0, x1, -O + .08, h, 'hallW'); m.box(x0 - .012, -O - .014, 0, x1 + .012, -O + .05, .15, 'tufa'); m.box(x0, -O - .012, h - .14, x1, -O, h - .075, 'hallR'); m.box(x0, -O - .016, h - .155, x1, -O, h - .14, 'travL')
FLAT = (-O, -O, O, O)
GAPS = (0, .5, .62)
SHOP_DOORS = ((-1.68, -.56, .56, 1.68), (-1.6, 1.6), (-1.6, 1.6))
@section
def hallwing(m, f, v): # v: 0 a side with doors of shops, 1 the front with the porch for people, 2 the back with the gate for carts
    outer(m, GAPS[v]); portico(m); mitred(m, EAVE, RIDGE - EAVE, TONES[v % 2])
    for x in SHOP_DOORS[v]:
        opening(m, FLAT, 'f', x + O, .4, .33, inside='oakD' if x != .56 else 'shopD'); x != .56 and [m.on(FLAT, 'f', x + O + a, x + O + a + .008, 0, .33, .026, .03, 'dark') for a in (-.1, -.004, .092)]
    for x in ((-1.12, 0, 1.12) if v == 0 else (-1.02, 1.02)): m.on(FLAT, 'f', x + O - .045, x + O + .045, .15, EAVE - .15, 0, .022, 'travL')
    life.market_wing(m, FLAT, v)
    if v == 1: porch(m)
    if v == 2: cartgate(m)
def porch(m): # four columns and a gable. The way goes through to the court
    y0, y1, w, h = -2.47, -I - .22, .66, .84
    for s in (-1, 1): m.box(*sorted((s * .36, s * w))[:1], -O - .02, 0, max(s * .36, s * w), y1, h, 'hallW'); m.box(min(s * .35, s * (w + .012)), -O - .035, 0, max(s * .35, s * (w + .012)), y1, .15, 'tufa')
    m.box(-w, -O - .02, .6, w, y1, h, 'hallW'); m.box(-.36, y0, 0, .36, y1 + .2, .03, 'travL'); m.box(-w - .06, y0 - .01, 0, w + .06, -O, .05, 'travA'); m.box(-.36, y1 - .02, 0, .36, y1, .6, 'shopD')
    for x in (-.6, -.3, .3, .6): m.column(x, y0 + .06, .05, h - .12, .05, 'marble', 'travL')
    m.box(-w - .05, y0, h - .13, w + .05, y1, h - .04, 'travL'); m.box(-w - .03, y0 - .01, h - .115, w + .03, y0, h - .055, 'hallR'); m.box(-w - .08, y0 - .02, h - .04, w + .08, y1, h, 'travL')
    t = h + .34; m.tiles = TONES[0]; m.add([(-w - .04, y0 + .02, h), (w + .04, y0 + .02, h), (0, y0 + .02, t - .02)], [(0, 1, 2)], 'hallW'); m.add([(w, y1, h), (-w, y1, h), (0, y1, t - .02)], [(0, 1, 2)], 'hallW'); a = w + .1
    m.slope((-a, y1, h - .02), (-a, y0 - .02, h - .02), (0, y0 - .02, t), (0, y1, t)); m.slope((a, y0 - .02, h - .02), (a, y1, h - .02), (0, y1, t), (0, y0 - .02, t)); limed(m, ((0, y0, t + .014), (0, y1, t + .014)))
    for s in (-1, 1): m.rod((s * a, y0 - .02, h - .01), (0, y0 - .02, t + .01), .024, None, 'travL', 6); acroter(m, s * a, y0, h + .01, .9)
    acroter(m, 0, y0, t + .02, 1.3); m.ball(0, y0 + .012, h + .13, .07, 'hallR', 1, 12); m.ball(0, y0 - .008, h + .13, .04, 'antef', 1, 9)
def cartgate(m): # wide and low, with doors of wood that stand open, and a bank for the loads
    y1, w, h = -I - .22, .8, .66
    for s in (-1, 1): m.box(min(s * .5, s * w), -O - .05, 0, max(s * .5, s * w), y1, h, 'tufa'); m.box(min(s * .5, s * .54), -O - .42 + .24, .02, max(s * .5, s * .54), -O - .04, .5, 'oakD')
    m.box(-w, -O - .05, .52, w, y1, h, 'hallW'); m.box(-w - .02, -O - .07, .5, w + .02, -O - .03, .56, 'oakD'); m.box(-.5, y1 - .02, 0, .5, y1, .5, 'shopD'); m.box(-.5, -2.47, 0, .5, y1 + .2, .02, 'pave')
    m.box(-w - .05, -O - .1, h, w + .05, y1, h + .05, 'travL'); m.tiles = TONES[1]; a = w + .08; t = h + .28; y0 = -O - .12
    for y in (y0 + .04, y1): m.add([(-w, y, h + .05), (w, y, h + .05), (0, y, t)], [(0, 1, 2)], 'hallW')
    m.slope((-a, y1, h + .03), (-a, y0, h + .03), (0, y0, t + .03), (0, y1, t + .03)); m.slope((a, y0, h + .03), (a, y1, h + .03), (0, y1, t + .03), (0, y0, t + .03)); limed(m, ((0, y0, t + .045), (0, y1, t + .045))); m.rod((0, y0 - .06, h + .16), (0, y0 + .1, h + .16), .02, None, 'oakD', 6)
    m.box(.95, -2.47, 0, 1.36, -O, .16, 'stone2'); m.jar(1.05, -2.38, .16, 1.1); m.jar(1.2, -2.38, .16, 1); m.sack(-1.0, -2.38, 0, 1.1); m.sack(-1.13, -2.36, 0, 1)

# ---------- the first stage: a yard behind a low wall ----------
@section
def hallyard(m, f, v): # v as for the wing
    g = (0, .42, .6)[v]
    for a, b in (((-O, O),) if not g else ((-O, -g), (g, O))): m.lowwall((a, -O), (b, -O), .3, 'hallW')
    for x in ((-O, 0) if v == 0 else (-O, -g, g)): h = .34 if x == -O or not g else .56; m.box(x - .08, -O - .08, 0, x + .08, -O + .08, h, 'tufa'); m.box(x - .1, -O - .1, h, x + .1, -O + .1, h + .04, 'travL')
    if v == 1: m.box(-g - .1, -O - .05, .6, g + .1, -O + .05, .67, 'oakD'); garland(m, (-g, -O - .06, .62), (g, -O - .06, .62), .06, 9)
    if v == 2: [m.box(s * g - .02, -O - .15, .03, s * g + .02, -O - .02, .36, 'oakL') for s in (-1, 1)]

# ---------- the court ----------
def court_floor(m, f):
    m.ground(5, 'pave', inset=.04)
    if f == 1: m.box(-O, -O, .012, O, O, .02, 'gravel'); m.box(-.42, -O, .02, .42, O, .028, 'marbF'); m.box(-O, -.42, .02, O, .42, .027, 'marbF'); return
    m.box(-I - .3, -I - .3, .012, I + .3, I + .3, .024, 'marbF'); m.box(-.95, -.95, .024, .95, .95, .03, 'travL'); m.box(-.88, -.88, .03, .88, .88, .034, 'marbF')
def hallcourt(m, f, v): # f: 1 the yard, 2 between the wings, 3 round the fish house, 4 the earth of a building site
    if f == 4: site_floor(m); return
    if f > 1:
        for k in range(4): m.at(0, 0, 0, k * math.pi / 2); hallwing(m, 1, 0)
        m.at(); f == 3 and hallround(m, 1, 0); ghost(m)
    court_floor(m, f)

# ---------- the fish house: a round hall of columns with water in the middle ----------
def cone(m, r, z, rise, n=14):
    m.tiles = TONES[1]; P = [(r * math.cos((i + .5) * math.tau / n), r * math.sin((i + .5) * math.tau / n), z) for i in range(n)]; t = (0, 0, z + rise)
    for i in range(n): m.slope(P[i], P[(i + 1) % n], t, t, .075)
    m.cyl(0, 0, z + rise - .05, z + rise + .02, .1, .06, 'antef', 10); m.ball(0, 0, z + rise + .07, .055, 'bronzeL', 1.3, 9); m.ball(0, 0, z + rise + .16, .022, 'bronzeL', 2, 7)
    for i in range(n): m.ball(P[i][0], P[i][1], z + .025, .026, 'antef', 1.3, 6)
@section
def hallround(m, f, v): # f: 1 ready, 2 while it is built
    m.cyl(0, 0, 0, .06, .84, None, 'travA', 32); m.cyl(0, 0, .06, .12, .79, None, 'travL', 32); m.cyl(0, 0, .12, .165, .73, None, 'travA', 32); m.cyl(0, 0, .165, .21, .47, None, 'travL', 26); m.cyl(0, 0, .2, .215, .41, None, 'poolW' if f == 1 else 'dryB', 26)
    n = 10
    if f == 1: life.fish_house(m)
    for i in range(n):
        a = i * math.tau / n + .1; x, y = .64 * math.cos(a), .64 * math.sin(a); h = 1.02 if f == 1 else (1.02, .6, .3)[i % 3]; m.column(x, y, .165, h, .042, 'marble', 'travL')
        if f == 1 and i % 2: # a slab with leaves, and the catch of the day on them
            b = a + math.pi / n; m.at(.69 * math.cos(b), .69 * math.sin(b), 0, b + math.pi / 2); m.box(-.13, -.07, .165, .13, .07, .3, 'marbL'); [m.ball(-.1 + k * .05, 0, .302, .042, ('leafA', 'leafC')[k % 2], .3, 7) for k in range(5)]; fishes(m, 0, 0, .315, 1.15, 4); m.at()
    if f == 1:
        m.cyl(0, 0, 1.02, 1.08, .72, None, 'travL', 32); m.cyl(0, 0, 1.08, 1.15, .705, None, 'hallR', 32); m.cyl(0, 0, 1.15, 1.18, .735, None, 'travL', 32); m.cyl(0, 0, 1.18, 1.27, .7, None, 'hallW', 32); m.cyl(0, 0, 1.27, 1.3, .76, None, 'travL', 32); cone(m, .84, 1.3, .48); return
    if getattr(m, 'works_detail', False): stages.round_house(m)
    for i in range(8): # poles, and the first ribs of the roof
        a = i * math.tau / 8; x, y = .92 * math.cos(a), .92 * math.sin(a); X, Y = .92 * math.cos(a + math.tau / 8), .92 * math.sin(a + math.tau / 8); m.rod((x, y, 0), (x, y, 1.4), .016, None, 'pole', 5); [m.rod((x, y, z), (X, Y, z), .013, None, 'pole', 5) for z in (.5, 1.2)]
        if i < 5: m.rod((x * .78, y * .78, 1.12), (0, 0, 1.6), .015, None, 'woodN', 5)
    m.box(-.98, -.3, .5, -.78, .3, .515, 'woodL'); m.box(-.3, -.98, .5, .3, -.78, .515, 'woodL'); blocks(m, .3, -1.05, (2, 1))

# ---------- the upper floor over the gate for the carts, with a gallery to the court ----------
@section
def hallupper(m, f, v): # f: 1 ready, 2 while it is built
    x0, y0, x1, y1 = -I, -O + .02, I, -I + .02; z, e = EAVE - .04, 1.12; R = (x0, y0, x1, y1); g = .3
    if f == 2:
        if getattr(m, 'works_detail', False): stages.gallery(m, x0, y0, x1, y1, z, e)
        for a, b, c, d in ((x0, y0, x1, y0 + .1), (x0, y0, x0 + .1, y1 - g), (x1 - .1, y0, x1, y1 - g)): m.box(a, b, z, c, d, z + .3, 'rawbrick')
        for i in range(5): u = x0 + .06 + i * (x1 - x0 - .12) / 4; m.box(u - .1, y0, z + .3, u + .1, y0 + .1, z + .38, 'rawbrick'); m.rod((u, y0 - .1, 0), (u, y0 - .1, e + .1), .015, None, 'pole', 5); m.rod((u, y1, z), (u, y1, e), .018, None, 'woodN', 5); m.rod((u, y1, e), (u, (y0 + y1) / 2, e + .3), .014, None, 'woodN', 5)
        for q in (z + .1, e): m.rod((x0, y0 - .1, q), (x1, y0 - .1, q), .013, None, 'pole', 5)
        m.box(x0 + .1, y0 - .16, z + .1, x1 - .5, y0 - .02, z + .115, 'woodL'); m.rod((x0, y1, e), (x1, y1, e), .016, None, 'woodN', 5); m.rod((x0, (y0 + y1) / 2, e + .3), (x1, (y0 + y1) / 2, e + .3), .018, None, 'woodN', 5); m.add([(x0 + .3, y0 - .13, z + .02), (x0 + 1.1, y0 - .13, z + .02), (x0 + 1.1, y0 - .12, e - .1), (x0 + .3, y0 - .12, e - .1)], [(0, 1, 2, 3)], 'linen'); return
    m.box(x0, y0, z, x1, y1 - g, e, 'hallW'); m.box(x0 - .02, y0 - .02, z, x1 + .02, y1 - g, z + .04, 'travL'); m.box(x0, y1 - g, z, x1, y1 + .02, z + .045, 'oakL')
    for s in 'frl': w = x1 - x0 if s == 'f' else y1 - g - y0; m.on((x0, y0, x1, y1 - g), s, 0, w, e - .2, e - .12, 0, .012, 'hallR'); m.on((x0, y0, x1, y1 - g), s, 0, w, e - .215, e - .2, 0, .018, 'travL')
    for x in (-1.1, -.55, 0, .55, 1.1): m.on(R, 'f', x + I - .1, x + I + .1, z + .11, z + .33, 0, .012, 'travL'); m.on(R, 'f', x + I - .075, x + I + .075, z + .13, z + .31, .01, .018, 'dark'); [m.on(R, 'f', x + I + a, x + I + a + .06, z + .13, z + .31, .012, .026, 'shutG') for a in (-.155, .095)]
    B = (x0, y0, x1, y1 - g)
    for x in (-.9, 0, .9): opening(m, B, 'b', I - x, .24, .36, z + .04)
    for i in range(6): x = x0 + .03 + i * (x1 - x0 - .06) / 5; m.box(x - .022, y1 - .03, z, x + .022, y1 + .014, e, 'oakD')
    m.box(x0, y1 - .03, e - .06, x1, y1 + .014, e, 'oakD'); m.rod((x0, y1, z + .2), (x1, y1, z + .2), .014, None, 'oakD', 5); n = 24; [m.rod((x0 + (x1 - x0) * i / n, y1, z + .04), (x0 + (x1 - x0) * i / n, y1, z + .2), .007, None, 'oakL', 4) for i in range(n)]
    life.gallery(m)
    m.tiles = TONES[0]; m.hip(x0, y0, x1, y1, e, .3, .08); q = .08; h = (y1 - y0) / 2 + q; c = (y0 + y1) / 2; T = e + .3
    limed(m, *(((x, y, e + .005), (x + (h if x < 0 else -h), c, T)) for x in (x0 - q, x1 + q) for y in (y0 - q, y1 + q)), ((x0 - q + h, c, T), (x1 + q - h, c, T))); palmettes(m, (x0 - q, y0 - q), (x1 + q, y0 - q), e); palmettes(m, (x1 + q, y1 + q), (x0 - q, y1 + q), e); [acroter(m, x, c, T + .01) for x in (x0 - q + h, x1 + q - h)]
def hallsign(m, f, v): # on the gallery and at the street. f: 1 beds for merchants, 2 the office of honest weights
    hallupper(m, 1, 0); m.cover(); z = EAVE
    for y, d in ((-I + .05, 1), (-O - .01, -1)):
        m.box(-.2, min(y, y + .02 * d), z + .03, .2, max(y, y + .02 * d), z + .2, 'oakL'); Y = y + .024 * d
        if f == 1: m.box(-.14, min(Y, Y + .01 * d), z + .07, .14, max(Y, Y + .01 * d), z + .1, 'white'); m.box(-.14, min(Y, Y + .01 * d), z + .1, -.08, max(Y, Y + .01 * d), z + .14, 'white'); m.box(-.14, min(Y, Y + .012 * d), z + .055, .14, max(Y, Y + .012 * d), z + .07, 'wine')
        else: m.box(-.13, min(Y, Y + .01 * d), z + .155, .13, max(Y, Y + .01 * d), z + .17, 'bronzeL'); m.box(-.008, min(Y, Y + .01 * d), z + .07, .008, max(Y, Y + .01 * d), z + .185, 'bronzeL'); [m.box(x - .045, min(Y, Y + .01 * d), z + .075, x + .045, max(Y, Y + .01 * d), z + .095, 'bronzeL') for x in (-.115, .115)]

# ---------- what stands in the court ----------
GOODS = ('grain', 'bread', 'beans', 'pork', 'fish', 'pottery', 'cloth')
def hallstall(m, f, v): # one table, 1 x 1 tile. The seller stands behind it at +y. f: the goods above, 8 an empty table
    m.box(-.36, -.15, .16, .36, .15, .185, 'woodL'); [m.box(x - .02, y - .02, 0, x + .02, y + .02, .16, 'oakD') for x in (-.31, .31) for y in (-.11, .11)]; m.box(-.36, -.152, .07, .36, -.14, .16, 'oakL')
    for x in (-.308, .308):
        for y in (-.124, .124):
            detail.nails(m, x, y, .185)
            m.box(x-.033, y-.021, .112, x+.033, y+.021, .143, 'wood')
    for x in (-.109, .167): m.box(x, -.152, .157, x+.011, .151, .186, 'oiled')
    if f == 8: m.basket(.2, .02, .185, .8); return
    what = GOODS[f - 1]; m.r.seed(f)
    if what == 'grain': [m.basket(-.24 + i * .16, .0, .185, 1.05, 'wheatL') for i in range(4)]
    if what == 'bread': [m.ball(-.27 + (i % 6) * .108, -.07 + (i // 6) * .12, .205, .043, 'bread', .7, 8) for i in range(12)]
    if what == 'beans': [m.basket(-.24 + i * .16, .0, .185, 1.05, ('beans', 'beansL')[i % 2]) for i in range(4)]
    if what == 'pork': [good(m, 'pork', -.24 + i * .16, 0, .19, 1.1, i) for i in range(4)]
    if what == 'fish': m.box(-.34, -.13, .185, .34, .13, .2, 'marbL'); [m.ball(-.29 + (i % 8) * .083, -.06 + (i // 8) * .12, .205, .05, ('leafA', 'leafC')[i % 2], .3, 7) for i in range(16)]; [fishes(m, x, 0, .222, 1.3, 5) for x in (-.18, .16)]
    if what == 'pottery': [m.jar(-.28 + i * .11, .03, .185, .95, ('samian', 'clay')[i % 2]) for i in range(4)]; m.plates(.2, .03, .185, 6, 1.2); m.plates(.29, -.07, .185, 3, 1)
    if what == 'cloth': [good(m, 'cloth', -.24 + (i % 4) * .16, 0, .19 + i // 4 * .055, 1.1, i * 5) for i in range(8)]
def hallcloth(m, f, v): # a roof of pale cloth on four poles. The game gives it a colour
    a, b, z = .5, .4, .6
    for x in (-a, a):
        for y in (-b, b): m.rod((x, y, 0), (x, y, z + (.1 if y > 0 else 0)), .015, None, 'woodD', 5)
    n = 8
    for i in range(n):
        x, X = -a - .04 + i * (2 * a + .08) / n, -a - .04 + (i + 1) * (2 * a + .08) / n; dip = lambda q: -.03 * math.sin(math.pi * (q + a) / (2 * a)); k = 'awn'
        m.add([(x, -b - .05, z + dip(x)), (X, -b - .05, z + dip(X)), (X, b + .05, z + .1 + dip(X)), (x, b + .05, z + .1 + dip(x))], [(0, 1, 2, 3), (3, 2, 1, 0)], k); m.add([(x, -b - .05, z - .06), (X, -b - .05, z - .06), (X, -b - .05, z + dip(X)), (x, -b - .05, z + dip(x))], [(0, 1, 2, 3)], k)
    for x in (-a, a):
        for y in (-b, b):
            detail.lash(m, x, y, z+(.082 if y > 0 else -.022))
    for d in (-1, 1):
        detail.line(m, [(i*.0675, d*.446, z+(.1 if d > 0 else 0)+dip(i*.0675)) for i in range(-8, 9)], .011, 'canvasD')

# ---------- a building site of 5 x 5 tiles ----------
def hall_works(m):
    """The court while people build: each kind of stone in its own pile, a way for the carts, a roof of canvas and a fire.
    One picture serves all four turns, and the walls rise before it and behind it: see site() in src/view/halls.ts."""
    building.ways(m, [(.55, -2.45), (.55, -1.2), (.2, -.3), (.1, .5)], .13); building.sledge(m, .42, -.9, .25, 'travL')
    building.shelter(m, -.55, .55, .42, .28, .56, math.pi / 4); building.hearth(m, .25, 1.0, 1.05); building.shears(m, .95, .55, 1.15, 'travL', .3, (.13, .13, .26))
    for k in range(3): bricks(m, -1.2, -1.18 + .34 * k, 4, 3, (6, 5, 3)[k], ('brick', 'rawbrick', 'brick')[k])
    blocks(m, -.35, -1.24, (4, 3, 2), 'travL', (.17, .15, .12)); logs(m, .95, -.5, .8, 7, 'y'); lime_pit(m, .98, -1.05, .22, .15); m.turn(-.3, -.72, .014, [(.24, 0), (.12, .1), (.015, .16)], 'gravel', 11); spade(m, -.2, -.8, .06)
    building.spoil(m, 1.84, -1.5, 1.84, .9, .1, .12); building.spoil(m, -1.3, -1.84, .1, -1.84, .1, .12); detail.prints(m, (.5, -.2), (-.3, .2), .016, 7, 'dig')
def site_floor(m):
    if getattr(m, 'works_detail', False): stages.court(m)
    m.r.seed(9); m.ground(5, 'siteE', .16, .012, .04)
    for a in (-O, O, -I, I): m.box(a - .05, -O, .01, a + .05, O, .018, 'dig'); m.box(-O, a - .05, .01, O, a + .05, .018, 'dig')
    m.at(); hall_works(m)
@section
def hallraw(m, f, v): # one side of the ring. f: 1 footings with pegs and cord, 2 raw walls and the wood of the roof
    m.r.seed(12 + f)
    if getattr(m, 'works_detail', False): stages.wing(m, f, O)
    if f == 1:
        rough_wall(m, -O, -O, O, -O + .12, .14, 'rubble', .05, .16); rough_wall(m, -I, -I - .12, I, -I, .12, 'rubble', .05, .16)
        for k in range(6): # each corner goes ahead of its wall, in steps
            building.course(m, -O, -O, -O + .96 - .15 * k, -O + .1, .062, ('rawbrick', 'brick', 'rawbrick', 'rawbrick'), .14, .14 + .062 * k, k)
        for k in range(3): building.course(m, O - .46 + .15 * k, -O, O, -O + .1, .062, ('rawbrick', 'rawbrick', 'brick'), .14, .14 + .062 * k, k)
        m.cyl(-I + .05, -I - .06, .12, .17, .1, None, 'stone2', 10); m.cyl(-I + .05, -I - .06, .17, .5, .068, .066, 'travL', 12); m.cyl(-.48, -I - .06, .12, .17, .1, None, 'stone2', 10)
        for x in (-O, 0): m.rod((x, -O - .14, 0), (x, -O - .14, .22), .018, .014, 'woodN', 6)
        m.rod((-O, -O - .14, .17), (0, -O - .14, .16), .009, None, 'white', 4); m.rod((0, -O - .14, .16), (O, -O - .14, .17), .009, None, 'white', 4); return
    rough_wall(m, -O, -O, O, -O + .1, .15, 'rubble')
    # The stone footing projects beyond the bricks. Coplanar masonry goes
    # black in the contact shade along the entire length of a new wing.
    inset = .014 if getattr(m, 'works_detail', False) else 0
    rough_wall(m, -O+inset, -O+inset, O-inset, -O + .09, .46, 'rawbrick', .1, .2)
    for x in (-1.3, 1.3): m.box(x - .2, -O - .012, .0, x + .2, -O, .3, 'dark'); m.box(x - .26, -O - .02, .3, x + .26, -O + .02, .34, 'woodN')
    for i in range(5): x = -2.0 + i; m.rod((x, -O - .15, 0), (x, -O - .15, .76), .016, None, 'pole', 5); m.rod((x, -O - .15, .42), (x, -O, .42), .011, None, 'pole', 5)
    for z in (.42, .7): m.rod((-O, -O - .15, z), (O, -O - .15, z), .013, None, 'pole', 5)
    m.box(-1.6, -O - .2, .43, .4, -O - .04, .445, 'woodL')
    for x in (-I, -.48, .48): m.box(x - .05, -I - .05, 0, x + .05, -I + .05, (.5, .34, .5)[round(x + 1)] if abs(x) < 1 else .5, 'stone')
    m.rod((-I, -I, .52), (I, -I, .52), .022, None, 'woodN', 6); m.rod((-M, -M, .84), (M, -M, .84), .022, None, 'woodN', 6)
    for i in range(9): x = -1.76 + i * .44; k = max(-I, min(I, x)); m.rod((x * 1.18, -O, .52), (max(-M, min(M, x)), -M, .84), .014, None, 'woodN', 5); m.rod((k, -I, .52), (max(-M, min(M, x)), -M, .84), .014, None, 'woodN', 5)
    m.add([(.7, -O - .17, .1), (1.5, -O - .17, .1), (1.5, -O - .165, .66), (.7, -O - .165, .66)], [(0, 1, 2, 3)], 'linen')
def hallcentre(m, f, v): # the wooden form of a vault, in the middle of the site of the baths
    for i in range(5):
        y = -1 + i * .5; P = [(.92 * math.cos(math.pi * k / 10), y, .8 + .5 * math.sin(math.pi * k / 10)) for k in range(11)]; [m.rod(a, b, .02, None, 'woodN', 5) for a, b in zip(P, P[1:])]; [m.rod((s * .92, y, 0), (s * .92, y, .8), .022, None, 'woodN', 5) for s in (-1, 1)]; m.rod((-.92, y, .8), (.92, y, .8), .016, None, 'woodN', 5)
    for k in range(1, 7): a = math.pi * k / 10; m.add([(.94 * math.cos(a - .15), -1.05, .81 + .51 * math.sin(a - .15)), (.94 * math.cos(a - .15), 1.05, .81 + .51 * math.sin(a - .15)), (.94 * math.cos(a + .1), 1.05, .81 + .51 * math.sin(a + .1)), (.94 * math.cos(a + .1), -1.05, .81 + .51 * math.sin(a + .1))], [(0, 1, 2, 3)], ('woodL', 'woodN')[k % 2])
    for y in (-1, 0, 1):
        m.rod((0, y, .014), (0, y, 1.292), .025, None, 'pole', 6)
        m.box(-.07, y-.058, 0, .07, y+.058, .047, 'woodD')
        detail.lash(m, 0, y, .276, .036)
        for s in (-1, 1):
            m.rod((s*.89, y, .817), (0, y, .276), .019, None, 'wood', 6)
            m.rod((s*.895, y-.051, .819), (s*.895, y+.051, .819), .023, None, 'iron', 7)
        detail.lash(m, 0, y, 1.294, .035)
    detail.coil(m, -.811, -.78, .019)
    trade.plumb(m, .28, -1, 1.272, .431)
    stages.vault(m)

# ---------- the whole hall, only for its shade ----------
def hall(m, f, v): # f: 1 to 4, the finished stages
    draw = hallyard if f == 1 else hallwing
    for k, kind in enumerate((1, 0, 2, 0)): m.at(0, 0, 0, k * math.pi / 2); draw(m, 1, kind)
    m.at()
    if f > 2: hallround(m, 1, 0)
    if f > 3: m.at(0, 0, 0, math.pi); hallupper(m, 1, 0); m.at()
def hallsite(m, f, v): # the site of 5 x 5 tiles: 1 footings, 2 raw walls
    for k in range(4): m.at(0, 0, 0, k * math.pi / 2); hallraw(m, f, 0)
    m.at()
def alone(draw): # a part has no shade of its own
    def one(m, f, v): draw(m, f, v); m.over = m.over or 'bare'
    return one


# ---------- the large baths ----------
HOT, COLD, WARM = (-.92, -.12, .92, 1.5), (-2.3, -.12, -.92, 1.3), (.92, -.12, 2.3, 1.3)
def walls(m, R, h, band=True):
    x0, y0, x1, y1 = R; m.box(x0, y0, 0, x1, y1, h - .015, 'hallW'); m.box(x0 - .014, y0 - .014, 0, x1 + .014, y1 + .014, .16, 'tufa'); m.box(x0 - .05, y0 - .05, h - .05, x1 + .05, y1 + .05, h, 'travL')
    if band: m.box(x0 - .012, y0 - .012, h - .16, x1 + .012, y1 + .012, h - .08, 'hallR'); m.box(x0 - .016, y0 - .016, h - .175, x1 + .016, y1 + .016, h - .16, 'travL')
def glazed(m, R, s, u, z, w, h): # panes of blue-green glass between bars of stone
    m.on(R, s, u - w / 2 - .035, u + w / 2 + .035, z - .035, z + h + .035, 0, .014, 'travL'); m.on(R, s, u - w / 2, u + w / 2, z, z + h, .01, .02, 'glass'); m.on(R, s, u - w / 2, u - w / 2 + .03, z, z + h, .019, .023, 'glassD'); m.on(R, s, u - .008, u + .008, z, z + h, .02, .028, 'travL'); m.on(R, s, u - w / 2, u + w / 2, z + h * .5 - .008, z + h * .5 + .008, .02, .028, 'travL')
def lunette(m, y, z, r, d): # the large half-round window of the hot room. d = the side to which it looks
    P = lambda k, q: (q * math.cos(math.pi * k / 12), q * math.sin(math.pi * k / 12)); F = [(P(k, r)[0], y + .012 * d, z + P(k, r)[1]) for k in range(13)]; G = [(P(k, r * .84)[0], y + .02 * d, z + .02 + P(k, r * .84)[1] * .96) for k in range(13)]; turn = 1 if d < 0 else -1
    m.add(F, [tuple(range(13))[::-turn] if d < 0 else tuple(range(13))], 'travL'); m.add(G, [tuple(range(13))[::-turn] if d < 0 else tuple(range(13))], 'glass')
    for x in (-r * .36, r * .36): m.box(x - .016, min(y, y + .035 * d), z, x + .016, max(y, y + .035 * d), z + math.sqrt((r * .82) ** 2 - x * x), 'travL')
    m.box(-r, min(y, y + .03 * d), z - .02, r, max(y, y + .03 * d), z + .02, 'travL')
def cap(m, x, y, z, r, sq, turn=(0, math.tau), n=64, rings=18): # a dome, or a part of one, fine enough to show no edges
    a0, a1 = turn; whole = a1 - a0 > 6; k = n if whole else n + 1; V = [(x + r * math.cos(q) * math.cos(a0 + (a1 - a0) * i / n), y + r * math.cos(q) * math.sin(a0 + (a1 - a0) * i / n), z + r * sq * math.sin(q)) for q in (math.pi / 2 * j / rings for j in range(rings)) for i in range(k)] + [(x, y, z + r * sq)]
    top = len(V) - 1; m.add(V, [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(rings - 1) for i in range(n)] + [((rings - 1) * k + i, (rings - 1) * k + (i + 1) % k, top) for i in range(n)], 'vault')
def drip(m, x, y, z, r, sq, a, q0, q1, w): # where rain runs down year after year
    P = [(q0 + (q1 - q0) * i / 8) for i in range(9)]; g = 1.004; at = lambda q, b: (x + r * g * math.cos(q) * math.cos(b), y + r * g * math.cos(q) * math.sin(b), z + r * g * sq * math.sin(q))
    for i, (p, q) in enumerate(zip(P, P[1:])): b = w * (1 - .75 * i / 8); m.add([at(p, a - b), at(p, a + b), at(q, a + b), at(q, a - b)], [(0, 1, 2, 3)], 'vaultD')
def barrel(m, R, z, n=48): # a vault along y with pale ribs
    x0, y0, x1, y1 = R; r = (x1 - x0) / 2 + .02; c = (x0 + x1) / 2; P = [(c + r * math.cos(math.pi * i / n), z + r * .78 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for (a, h), (b, k) in zip(P, P[1:]):
        m.add([(a, y0, h), (a, y1, h), (b, y1, k), (b, y0, k)], [(0, 1, 2, 3)], 'vault')
        for y in (y0, (y0 + y1) / 2, y1 - .1): m.add([(c + (a - c) * 1.025, y, z + (h - z) * 1.025), (c + (a - c) * 1.025, y + .1, z + (h - z) * 1.025), (c + (b - c) * 1.025, y + .1, z + (k - z) * 1.025), (c + (b - c) * 1.025, y, z + (k - z) * 1.025)], [(0, 1, 2, 3)], 'rib')
    for y in (y0, y1): m.add([(a, y, h) for a, h in P], [tuple(range(n + 1))], 'hallW') # one face only: two on the same place draw black
POOL = (-1.3, -1.52, 1.3, -.62)
def largebaths(m, f, v):
    m.r.seed(8)
    m.ground(5, 'pave', inset=.04); m.box(-2.3, -2.3, .012, 2.3, 0, .03, 'marbF'); x0, y0, x1, y1 = POOL; m.box(x0 - .16, y0 - .16, 0, x1 + .16, y1 + .16, .06, 'travL'); m.box(x0 - .06, y0 - .06, .06, x1 + .06, y1 + .06, .075, 'travA'); m.box(x0, y0, .07, x1, y1, .08, 'poolW')
    # the hot room: a high vault, a large window to the sun, and a half dome behind
    x0, y0, x1, y1 = HOT; walls(m, HOT, 1.14); barrel(m, (x0, y0, x1, y1), 1.14); lunette(m, y0, 1.19, .66, -1); lunette(m, y1, 1.19, .66, 1); [glazed(m, HOT, 'f', u, .52, .24, .34) for u in (.36, .92, 1.48)]; opening(m, HOT, 'f', .92, .34, .42)
    r, h = .72, .9; n = 14; A = [(r * math.cos(math.pi * i / n), y1 + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    m.prism([(r, y1 - .05)] + A + [(-r, y1 - .05)], 0, h, 'hallW'); m.prism([(r + .014, y1 - .05)] + [(x * 1.02, y1 + (y - y1) * 1.02) for x, y in A] + [(-r - .014, y1 - .05)], 0, .16, 'tufa'); m.prism([(r + .05, y1 - .05)] + [(x * 1.07, y1 + (y - y1) * 1.07) for x, y in A] + [(-r - .05, y1 - .05)], h - .05, h, 'travL')
    cap(m, 0, y1, h, r * .98, .8, (0, math.pi), 40); [drip(m, 0, y1, h, r * .98, .8, a, .95, .25, .07) for a in (.7, 1.75, 2.5)]
    for i in (3, 7, 11): # glass towards the low sun
        t = math.pi * i / n; c, s = math.cos(t), math.sin(t); m.at(c * (r + .002), y1 + s * (r + .002), 0, t + math.pi / 2); glazed(m, (-.2, 0, .2, .02), 'f', .2, .42, .22, .3); m.at()
    # the cold room: round, with a dome and an eye in it
    x0, y0, x1, y1 = COLD; walls(m, COLD, .82); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; m.cyl(cx, cy, .8, 1.02, .6, None, 'hallW', 28); m.cyl(cx, cy, .98, 1.03, .64, None, 'travL', 28); cap(m, cx, cy, 1.03, .59, .74); [drip(m, cx, cy, 1.03, .59, .74, a, 1.2, .3, .08) for a in (.4, 1.5, 3.3, 4.4, 5.3)]; m.cyl(cx, cy, 1.42, 1.49, .13, .12, 'rib', 14); m.cyl(cx, cy, 1.47, 1.495, .09, None, 'dark', 14)
    for i in range(8): a = i * math.tau / 8 + .39; m.ball(cx + .6 * math.cos(a), cy + .6 * math.sin(a), .91, .045, 'dark', 1.2, 7)
    [glazed(m, COLD, 'l', u, .34, .22, .28) for u in (.4, 1.02)]; [glazed(m, COLD, 'b', u, .34, .22, .28) for u in (.45,)]; opening(m, COLD, 'f', .69, .3, .4)
    # the warm room: a roof of tiles
    x0, y0, x1, y1 = WARM; walls(m, WARM, .82); m.tiles = TONES[0]; m.hip(x0 + .02, y0, x1, y1, .82, .32, .07); c = (x0 + x1) / 2; limed(m, *(((x, y, .825), (c, (y0 + y1) / 2 + (-.02 if y < .5 else .02), 1.14)) for x in (x0 - .05, x1 + .07) for y in (y0 - .07, y1 + .07))); acroter(m, c, (y0 + y1) / 2, 1.14)
    [glazed(m, WARM, 'r', u, .34, .22, .28) for u in (.4, 1.02)]; opening(m, WARM, 'f', .69, .3, .4)
    # the furnace behind, with its wood
    m.box(1.0, 1.36, 0, 2.2, 2.2, .46, 'brick'); m.lean(.94, 1.32, 2.26, 2.28, .46, .66, 'b', posts=False); m.on((1.0, 1.36, 2.2, 2.2), 'b', .3, .62, 0, .28, 0, .02, 'dark'); m.on((1.0, 1.36, 2.2, 2.2), 'b', .24, .68, .28, .33, 0, .03, 'stone')
    for x in (1.16, 1.98): m.box(x - .09, 1.42, .4, x + .09, 1.6, 1.3, 'brick'); m.box(x - .11, 1.4, 1.3, x + .11, 1.62, 1.34, 'travL'); m.box(x - .05, 1.46, 1.335, x + .05, 1.56, 1.345, 'soot')
    m.logs(-2.2, 1.55, -1.25, 5, 3, .055); m.logs(-1.12, 1.95, -.8, 3, 2, .05); m.box(-2.3, 1.4, 0, -2.24, 2.3, .3, 'tufa')
    # the colonnade round the pool, open to the street
    e = .56; a, b = 2.36, 1.86; m.tiles = TONES[1]
    for x in [-2.2 + i * .55 for i in range(9)]:
        if abs(x) > .1: m.column(x, -2.24, .03, e - .08, .044, 'marble', 'travL')
    for y in (-1.75, -1.25, -.75, -.32): m.column(-2.24, y, .03, e - .08, .044, 'marble', 'travL'); m.column(2.24, y, .03, e - .08, .044, 'marble', 'travL')
    for x in (-1.92, 1.92): [m.column(x, y, .03, e - .02, .036, 'travL', 'travL') for y in (-1.45, -.9, -.35)]
    m.box(-2.3, -2.3, e - .1, 2.3, -2.19, e - .01, 'travL'); m.box(-2.302, -2.306, e - .085, 2.302, -2.3, e - .03, 'hallR'); m.box(-2.3, -2.2, e - .1, -2.19, -.12, e - .01, 'travL'); m.box(2.19, -2.2, e - .1, 2.3, -.12, e - .01, 'travL')
    m.slope((-a, -a, e), (a, -a, e), (b, -b, e + .16), (-b, -b, e + .16)); m.slope((-a, -.12, e), (-a, -a, e), (-b, -b, e + .16), (-b, -.12, e + .16)); m.slope((a, -a, e), (a, -.12, e), (b, -.12, e + .16), (b, -b, e + .16)); limed(m, ((-a, -a, e + .01), (-b, -b, e + .17)), ((a, -a, e + .01), (b, -b, e + .17)), ((-b, -b, e + .17), (b, -b, e + .17)), ((-b, -b, e + .17), (-b, -.12, e + .17)), ((b, -b, e + .17), (b, -.12, e + .17))); palmettes(m, (-a, -a), (a, -a), e)
    # the porch
    w, y0, y1, h = .56, -2.46, -1.84, .74; m.box(-w - .06, y0, .012, w + .06, y1, .05, 'travL'); [m.column(x, y0 + .07, .05, h - .1, .05, 'marble', 'travL') for x in (-.5, -.2, .2, .5)]; m.box(-w, y0 + .02, h - .12, w, y1, h - .02, 'travL'); m.box(-w + .02, y0 + .012, h - .105, w - .02, y0 + .02, h - .045, 'hallR'); t = h + .28; q = w + .08; m.tiles = TONES[0]
    [m.add([(-w, y, h - .02), (w, y, h - .02), (0, y, t - .02)], [(0, 1, 2)], 'hallW') for y in (y0 + .04, y1)]; m.slope((-q, y1, h - .03), (-q, y0, h - .03), (0, y0, t), (0, y1, t)); m.slope((q, y0, h - .03), (q, y1, h - .03), (0, y1, t), (0, y0, t)); limed(m, ((0, y0, t + .014), (0, y1, t + .014))); [m.rod((s * q, y0, h - .02), (0, y0, t + .01), .022, None, 'travL', 6) for s in (-1, 1)]; acroter(m, 0, y0 + .02, t + .02, 1.2); [acroter(m, s * q, y0 + .02, h, .8) for s in (-1, 1)]; m.ball(0, y0 + .03, h + .1, .06, 'poolW', 1, 11)
    public_baths.large(m, HOT, COLD, WARM, POOL)
    life.baths(m)

def on_baths(draw): # a picture that lies on the baths, cut out by all that stands before it
    def one(m, f, v): largebaths(m, 1, 0); m.cover(); draw(m, f, v)
    return one
def bathdry(m, f, v): x0, y0, x1, y1 = POOL; m.r.seed(4); m.box(x0, y0, .081, x1, y1, .084, 'dryB'); m.box(x0 + .1, y1 - .06, .084, x1, y1, .086, 'travB'); [m.ball(m.r.uniform(x0 + .1, x1 - .1), m.r.uniform(y0 + .1, y1 - .1), .086, .03, ('autA', 'autB')[i % 2], .3, 5) for i in range(12)]; m.box(-.5, -1.2, .084, .3, -.95, .087, 'poolW')
def bathfire(m, f, v): m.on((1.0, 1.36, 2.2, 2.2), 'b', .33, .59, .02, .2, .021, .03, 'fire'); m.turn(1.74, 2.24, .02, [(.07, 0), (.05, .07), (.01, .16)], 'fire', 7)
MEN = [dict(tunic='towel', long=True, hem='wine', skin='skin'), dict(tunic='towel', long=True, hem='blue', skin='skinD', hair='hairG', beard=True), dict(tunic='cream', mantle='towel', skin='skin', hair='hairR'), dict(tunic='towel', long=True, mantle='green', head='bun', skin='skin', hem='green'), dict(tunic='slate', mantle='towel', skin='skinD', beard=True)]
PLACES = [(-1.62, -1.0, 1.2, 1), (1.66, -1.2, -1.4, 0), (-.7, -1.82, .3, 1), (.95, -1.8, -.5, 0), (-1.0, -.38, 3.0, 1), (.3, -.38, 2.6, 0), (.62, -.4, -2.6, 0), (-1.66, -1.45, 1.6, 0), (1.62, -.62, -1.7, 1), (.1, -2.05, 0, 0), (1.4, -1.86, 2.4, 0)]
def bathers(m, f, v): # round the pool, all in cloths and wide shirts. f: 1 few, 2 full; v: two pictures, for a quiet movement
    for i, (x, y, turn, sits) in enumerate(PLACES[:4] if f == 1 else PLACES):
        look = dict(MEN[i % 5], actor=('bather', 'oldman', 'mover', 'womanA', 'manB')[i % 5]); b = (v + i) % 2; turn += .25 * b
        def one(q, sits=sits, look=look, b=b):
            if sits: body(q, dict(hip=(0, .04, .12 / TALL), lean=.05 + .1 * b, nod=.1 + .2 * b, feet=((-.035, -.11, 0), (.035, -.12, 0)), hands=[(-.05, -.09, .146), (.05, -.09, .146 + .12 * b)], elbows=((-1, .2, -.4), (1, .2, -.4))), **look)
            else: body(q, dict(hip=(0, 0, .19), lean=.03, turn=.15 * b, nod=.05 + .1 * b, feet=((-.034, 0, 0), (.034, .01, 0)), hands=[(-.05, -.09, .25 + .05 * b), (.08, -.05, .2 + .06 * b)]), **look)
        put(m, one, x, y, .06 if not sits else .05, turn, 1.3)
        if sits: m.at(x, y, 0, turn); m.box(-.14, .0, .03, .14, .14, .19, 'travL'); m.at()

# ---------- people of the halls ----------
def weigher(m, p): # weighs with a bronze balance: the pans go up and down, and he adds a little
    i = round(p * 4) % 4; q = (.02, -.012, .008, 0)[i]; B = body(m, dict(hip=(0, 0, .19), lean=.08, nod=.25, feet=((-.034, 0, 0), (.034, .02, 0)), hands=[(-.03, -.13, .345), ((.09, -.12, .2), (.07, -.15, .235), (.09, -.11, .22), (.1, -.06, .19))[i]]), tunic='slate', apron='linen', hair='hairG', beard=True, belt='leather'); h = B['left']; a, b = (h.x - .158, h.y - .01, h.z + q), (h.x + .158, h.y - .01, h.z - q)
    m.rod(a, b, .013, None, 'bronzeL', 5); m.rod((h.x, h.y - .01, h.z), (h.x, h.y - .01, h.z + .03), .006, None, 'bronzeL', 5)
    for e in (a, b): [m.rod(e, (e[0] + d, e[1], e[2] - .1), .0075, None, 'woodD', 5) for d in (-.048, .048)]; m.turn(e[0], e[1], e[2] - .119, [(.024, 0), (.058, .024), (.05, .027)], 'bronzeL', 9)
    m.ball(a[0], a[1], a[2] - .091, .029, 'bread', .8, 6)
def seller(m, p, **look):
    # The same two people sell at several different stalls. Hold out
    # a pan for payment with one hand and beckon with the other.
    i = round(p * 4) % 4
    left = ((-.09, -.1, .24), (-.09, -.09, .39), (-.09, -.14, .2), (-.1, -.08, .2))[i]
    right = ((.137, -.126, .29), (.132, -.105, .276), (.119, -.155, .266), (.145, -.134, .305))[i]
    hands = body(m, dict(hip=(0, 0, .19), lean=(.05, .02, .16, .1)[i], turn=(0, .2, -.1, -.2)[i],
                         nod=(.05, -.1, .3, .1)[i], feet=((-.034, 0, 0), (.034, .02, 0)), hands=[left, right]),
                 **{**dict(tunic='cream', apron='green', hair='hairR', belt='bark', hem='bark'), **look})
    x, y, z = hands['right']
    if m.actor == 'fishwife':
        catch(m, x+.024, y, z+.028, 1.15)
    else:
        m.turn(x, y, z+.012, [(.031,0),(.068,.033),(.059,.035),(.036,.012)], 'bronzeL', 10)
        m.cyl(x, y, z+.023, z+.027, .039, None, 'woodD', 10)

def bather(m, p): # comes from the baths in a wide shirt, a towel over his shoulder and an oil flask in his hand
    B = person(m, p, tunic='towel', hem='wine', belt='linenW', skin='skin', hair='hair'); up = B['head'].z + .016; m.box(-.085, -.05, up - .16, -.035, .02, up - .075, 'white'); m.box(-.085, .02, up - .22, -.035, .055, up - .075, 'white'); h = B['right']; m.ball(h.x, h.y, h.z - .045, .017, 'bronzeL', 1.3, 6); m.rod(h, (h.x, h.y, h.z - .03), .003, None, 'rope', 4)
def bather_stand(m, p): # dries his hair, and talks
    i = round(p * 4) % 4; B = body(m, dict(hip=(0, 0, .19), lean=.02, turn=(0, .15, .3, .1)[i], nod=(.1, .25, 0, .05)[i], feet=((-.034, 0, 0), (.034, .01, 0)), hands=[((-.05, -.03, .424), (-.03, -.05, .416), (-.08, -.08, .25), (-.08, -.03, .2))[i], ((.05, -.03, .424), (.04, -.04, .43), (.1, -.1, .3), (.08, -.06, .22))[i]]), tunic='towel', hem='wine', belt='linenW'); h = B['head']; m.ball(h.x, h.y + .01, h.z + .015, .046 * HEAD, 'white', .8 / TALL, 9) if i < 2 else m.box(-.085, -.05, h.z - .144, -.035, .045, h.z - .059, 'white')
def stoker(m, p): # pushes wood into the furnace with both hands, and wipes his face
    i = round(p * 6) % 6; y = (-.09, -.14, -.19, -.2, -.13, -.06)[i]; lean = (.15, .3, .5, .5, .3, .1)[i]; z = (.24, .2, .15, .15, .2, .28)[i]
    hands = [(-.05, y, z), (.05, y, z)] if i < 5 else [(-.08, -.03, .2), (.075, -.05, .385)]
    body(m, brace(*hands, lean*1.49), tunic='slate', skin='skinD', belt='leather', head='cap'); i < 4 and m.rod((0, y + .08, z), (.01, y - .2, z - .03), .03, None, 'bark', 7)

FIGURES = {'weigher': weigher, 'seller': seller, 'sellerB': lambda m, p: seller(m, p, tunic='slate', long=True, head='bun', apron='cream', hem='cream'), 'fishwife': lambda m, p: seller(m, p, tunic='slate', long=True, head='bun', hair='hairG', apron='linen', hem='iron'), 'bather': bather, 'bather_stand': bather_stand, 'stoker': stoker}
FRAMES = {'weigher': 4, 'seller': 4, 'sellerB': 4, 'fishwife': 4, 'bather_stand': 4, 'stoker': 6}

# ---------- what a fire leaves of the baths ----------
def ruin5(m, f, v): # the outer walls, the stump of the round room, and the pool, which no fire can take
    remains.ruin(m, 5)
    m.r.seed(15); e = 2.2; x0, y0, x1, y1 = POOL
    broken(m, (-e, e), (-e, -.1), (.8, .62, .4, .5, .26), .06); broken(m, (e, e), (-e, e), (.3, .2, .42, .24, .16, .5, .66, .8), .06); broken(m, (e, -.1), (e, e), (.2, .36, .24, .14, .3), .06); broken(m, (-e, -.1), (-.3, -.1), (.26, .5, .62, .4, .2), .06); broken(m, (.3, -.1), (e, -.1), (.18, .34, .5, .3, .2), .06); broken(m, (-.9, -.1), (-.9, 1.4), (.56, .7, .46, .2), .055); broken(m, (.9, -.1), (.9, 1.5), (.4, .24, .3, .12), .055)
    for i in range(9): # the wall of the half dome still stands, higher at one side
        a, b = math.pi * i / 9, math.pi * (i + 1) / 9; h = (.3, .42, .38, .56, .74, .82, .7, .5, .34)[i]; broken(m, (.7 * math.cos(a), 1.3 + .7 * math.sin(a)), (.7 * math.cos(b), 1.3 + .7 * math.sin(b)), (h, h * .95), .05)
    # The stone bridge uses ashD for its pale ashlar. This is cold ash.
    m.box(x0 - .16, y0 - .16, 0, x1 + .16, y1 + .16, .05, 'stone2')
    m.box(x0, y0, .05, x1, y1, .056, 'siteAsh')
    m.box(x0 + 1.3, y0 + .25, .056, x1 - .5, y1 - .3, .06, 'mudwater')
    for i in range(9): # stumps of columns
        x = -2.2 + i * .55; h = (.4, .16, .1, .26, 0, .12, .34, .1, .48)[i]; h and m.cyl(x, -2.2, 0, h, .05, .047, 'stone', 10); h and h < .2 and m.rod((x + .1, -2.02, .05), (x + .42, -1.92, .05), .046, None, 'stone', 10)
    for a, b in (((-2.1, 1.9, .5), (-1.3, .9, .06)), ((-1.6, .2, .4), (-1.0, .9, .08)), ((1.3, 1.9, .3), (1.9, 1.0, .05)), ((-.6, .3, .06), (.5, .7, .12)), ((1.2, .1, .4), (1.7, .8, .06)), ((-1.7, -1.7, .04), (-.9, -1.95, .04))): beam(m, a, b, .032)
    heap(m, 0, .6, .5, .18); heap(m, -1.55, .7, .42, .16); heap(m, 1.5, .6, .4, .15); heap(m, 1.5, 1.6, .3, .13); litter(m, -2.1, 0, 2.1, 2.1, 90); litter(m, -2.1, -2.1, 2.1, -.2, 40, ('ashA', 'charL', 'rubble')); blocks(m, 1.3, -.42, (2, 1)); m.jar(-2.0, -.3, 0, 1.2); m.jar(-1.86, -.36, 0, 1)
    from fire import salvage
    for x, y in ((-1.912, -.781), (.56, .968), (-.67, .076), (1.643, -1.553)):
        salvage(m, x, y, 1.32)
    detail.basin(m, -1.36, -1.58, 1.36, .075, .059, .02)
    detail.moss(m, -1.21, -.606, .062, 1.68)
WEEDY['ruin5'] = (ruin5, ((-2.1, 0, 2.1, 2.0), (-2.3, -2.1, 2.3, -1.8), (-2.1, -.5, 2.1, -.2), (-2.34, 0, -2.3, 2.2), (2.3, 0, 2.34, 2.2)), 130)

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'hall': (hall, 5, [1, 2, 3, 4], 1), 'hallsite': (hallsite, 5, [1, 2], 1),
    'hallcourt': (hallcourt, 5, [1, 2, 3, 4], 1), 'hallyard': (alone(hallyard), 5, [1], 3), 'hallwing': (alone(hallwing), 5, [1], 3), 'hallupper': (alone(hallupper), 5, [1, 2], 1), 'hallround': (hallround, 5, [1, 2], 1), 'hallsign': (hallsign, 5, [1, 2], 1),
    'hallraw': (alone(hallraw), 5, [1, 2], 1), 'hallcentre': (alone(hallcentre), 5, [1], 1), 'hallstall': (alone(hallstall), 1, [1, 2, 3, 4, 5, 6, 7, 8], 1), 'hallcloth': (alone(hallcloth), 1, [1], 1),
    'largeBaths': (largebaths, 5, [1], 1), 'bathdry': (on_baths(bathdry), 5, [1], 1), 'bathfire': (on_baths(bathfire), 5, [1], 1), 'bathers': (on_baths(bathers), 5, [1, 2], 2), 'largeBaths_burns': (burns(largebaths), 5, [1], FLAMES),
    'ruin5': (ruin5, 5, [1], 1), 'ruin5_weeds': (weeds('ruin5'), 5, [1], 1), 'ash5': (lambda m, f, v: ash(m, 5, v), 5, [1], 1),
}
ONE_SIDE = {'hallcourt', 'hallround', 'ash5'}
NO_SHADE = ONE_SIDE

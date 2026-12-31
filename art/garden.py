# What belongs to water in the fields: a trough, planks and vegetables.
# Sources are in docs/research/27-water.md. Each function fills a Model; the front looks to -y.
import math
from people import vegetables

TAU = 2 * math.pi

# ---- beside the ditch ----
def fieldtrough(m, f, v): # a trunk that is made hollow, on two stones; a small furrow comes from the ditch. f: 1 empty, 2 water
    P = [((.33 + .1 * (i % 3) * .5 + m.r.uniform(-.05, .05)) * math.cos(i * TAU / 18) * 1.25, (.2 + m.r.uniform(-.045, .06)) * math.sin(i * TAU / 18)) for i in range(18)]; m.prism(P, .0, .006, 'earth'); m.prism([(x * .8, y * .75) for x, y in P], .004, .009, 'mudD'); [m.box(x, -.09, 0, x + .1, .09, .05, 'stone2') for x in (-.3, .2)]
    m.box(-.38, -.1, .05, .38, .1, .17, 'wood'); m.box(-.39, -.105, .13, .39, .105, .175, 'woodL'); m.box(-.34, -.068, .17, .34, .068, .178, 'water' if f == 2 else 'woodD'); f == 2 and [m.box(x, y, .178, x + .12, y + .01, .1795, 'foam') for x, y in ((-.24, .02), (.06, -.03))]
    [m.ball(m.r.uniform(-.44, .44), m.r.choice((-1, 1)) * m.r.uniform(.16, .3), .01, m.r.uniform(.014, .03), ('stone', 'stone2', 'mudD')[i % 3], .6, 6) for i in range(12)]
def fieldplanks(m, f, v): # a street over the ditch. The street runs along y, the ditch along x. f: 1 boards for a street of earth, 2 and 3 only what holds a street of gravel or stone: the street itself goes on over it
    if f == 1:
        [m.box(-.46, y, .0, .46, y + .1, .035, 'oakD') for y in (-.38, .28)]
        for k in range(9): x = -.45 + k * .1; m.box(x, -.5 + m.r.uniform(-.015, .015), .03, x + .088, .5 + m.r.uniform(-.015, .015), .05, ('oak', 'woodL', 'oak', 'wood')[(k * 3) % 4])
        return
    for s in (-1, 1): # a dark mouth where the water goes in and comes out, and what lies over it
        X = lambda a, b: (min(s * a, s * b), max(s * a, s * b)); a, b = X(.475, .49); m.box(a, -.16, .0, b, .16, .034, 'dark')
        if f == 2: a, b = X(.40, .485); m.box(a, -.33, .034, b, .33, .085, 'oakD'); m.box(a + .008, -.33, .085, b - .008, .33, .09, 'oak'); [m.box(a, y - .035, 0, b, y + .035, .034, 'woodD') for y in (-.2, .2)]
        else: a, b = X(.385, .485); m.box(a, -.27, .034, b, .27, .095, 'stone'); [m.box(a, y - .045, 0, b, y + .045, .034, 'stone2') for y in (-.205, .205)]

HEAP = {1: [(0, 0, 3)], 2: [(-.09, .02, 1), (.09, -.02, 2)], 3: [(-.15, .05, 2), (.13, .08, 1), (0, -.09, 3)]}
def pile(m, f, v): [vegetables(m, x * .7071 - y * .7071, x * .7071 + y * .7071, 0, 1.7, fill) for x, y, fill in HEAP[f]]

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'fieldtrough': (fieldtrough, 1, [1, 2], 1), 'fieldplanks': (fieldplanks, 1, [1, 2, 3], 1), 'pile_vegetables': (pile, 1, [1, 2, 3], 1),
}
ONE_SIDE = {'pile_vegetables'}
TWO_SIDES = {'fieldtrough', 'fieldplanks'}

# The theatre: 5 x 5 tiles, the first building that is there only because people like it.
#
# The land itself makes the grass slope or the bank of earth (src/view/theatreGround.ts), so the first stage needs no picture.
# From the second stage on the theatre is a set of parts, and each part is drawn once from four sides: that serves a hill on any
# side and every turn of the map. The same seats lie on a slope and on arches. People and players are figures of their own.
#
#   y = -2.5 the street, -1.8 to -1.15 the stage building, -1.15 to -.42 the stage, 0 the middle of the half circle, 2.4 the top.
import math
from mathutils import Vector
from beauty import garland
from handsome import acroter, limed
from homes import TONES
from kit import Model, S
import public_life as life
from people import CITIZENS, BODIES, RESIDENTS, body, put, shawl
from sites import blocks, logs, rough_wall, stones
import detail_fittings as detail
import public_site as trade
import public_stages as stages
from sizes import HEAD, TALL

S.update({
 'seatS': ('#dccfb4', '#cfc0a2', 5, ''), 'seatF': ('#bfae8e', '#b2a081', 5, ''), 'seatT': ('#c9b897', '#b7a484', 9, ''), 'seatU': ('#d3c3a2', '#bdab8a', 14, ''), 'stain': ('#a3927a', '#93836d', 16, ''), 'mossA': ('#7f8a58', '#6c784a', 18, ''), 'mossB': ('#949a6c', '#7c8557', 18, ''), 'statue': ('#e2d2b4', '#cfbd9c', 6, ''), 'trod': ('#b69a70', '#a88c63', 9, ''), 'trodD': ('#94794f', '#866c46', 9, ''), 'turfT': ('#868f57', '#76804e', 12, ''),
 'plank': ('#a67c50', '#94703f', 12, ''), 'mimeG': ('#7f8c67', '#6f7c59', 7, ''), 'maskP': ('#d2a57f', '#c79a73', 3, ''), 'maskC': ('#d08f62', '#c38155', 3, ''), 'robeR': ('#8d4a3e', '#7c3f35', 7, ''), 'robeB': ('#5d7a8e', '#4f6a7d', 7, ''),
})
S['pavingT'], S['pavingU'] = S['seatT'], S['seatU']
TOP = .735                       # one level of the land: 36 pixels
ROWS, R0, DR, RISE = 6, .92, .2, .112 # rows of seats: how many, the first one, how deep, how high
R1 = R0 + ROWS * DR              # behind the last row people walk round
OUT, WING = 2.36, .26            # the outer edge, and how far the ends go straight on to the stage
STAGE = .14
seat = lambda i: .055 + RISE * (i + 1)
def hill(x, y): # the same as theatreHeight() in src/view/theatreGround.ts, in the middle of the plot
    n = min(1, max(0, (y + .13 * x * x + .1) / 2.45)); return TOP * (n + n * n * (3 - 2 * n)) / 2

def under(z): return lambda x, y: min(hill(x, y) - .03, z) # down to the land, and at least so far

# ---------- everything that goes round. s runs along the half circle: 0 to 180 degrees, and straight on at both ends ----------
def at(r, s):
    if s < 0: return (r, WING * s / 10)
    if s > 180: return (-r, -WING * (s - 180) / 10)
    return (r * math.cos(math.radians(s)), r * math.sin(math.radians(s)))
def ring(m, r0, r1, z0, z1, mt, s0=-10, s1=190, step=10):
    """A bent bar between two radii. z0 may be a function of the place. mt may be a list that goes round."""
    n = max(1, round((s1 - s0) / step)); low = z0 if callable(z0) else lambda x, y: z0
    for i in range(n):
        a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n; P = [at(r0, a), at(r1, a), at(r1, b), at(r0, b)]; c = mt if isinstance(mt, str) else mt[i % len(mt)]
        f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)] + ([(0, 4, 5, 1)] if i == 0 else []) + ([(3, 2, 6, 7)] if i == n - 1 else [])
        m.add([(*p, min(z1 - .001, low(*p))) for p in P] + [(*p, z1) for p in P], [q[::-1] for q in f], c)
STAIRS = (58, 122)
def stairs(m, tread, edge): # two flights: each row has two steps
    for s in STAIRS:
        w = 3.6
        for i in range(ROWS):
            z = seat(i - 1) if i else 0; r = R0 + i * DR; t = w * 1.5 / r
            ring(m, r - .1, r + .004, z - .03 if i else 0, z + RISE / 2 + (.055 if not i else 0), tread, s - t, s + t, 9); m.rod((*at(r - .1, s - t), z + RISE / 2 + (.055 if not i else 0)), (*at(r - .1, s + t), z + RISE / 2 + (.055 if not i else 0)), .008, None, edge, 4)

def seats(m, f, v): # f: 1 wood, 2 stone. Round the place of the players
    m.r.seed(5)
    if f == 2:
        ring(m, .0, R0, 0, .014, 'travA', 0, 180); m.box(-R0, -.42, 0, R0, .0, .014, 'travA'); ring(m, R0 - .3, R0 - .27, 0, .016, 'travB', 0, 180); ring(m, R0 - .07, R0, 0, .03, 'seatS')
        for i in range(ROWS): r = R0 + i * DR; ring(m, r, r + DR + .02, under(seat(i) - RISE - .02), seat(i)-.009, 'seatF'); worn(m, r, seat(i), i)
        ring(m, R1, OUT, under(TOP - .05), TOP + .02, 'gravel'); ring(m, R1 - .01, R1 + .05, seat(ROWS - 1) - .01, TOP + .045, 'seatS'); ring(m, OUT - .07, OUT + .02, lambda x, y: hill(x, y) - .02, TOP + .07, 'tufa'); ring(m, OUT - .08, OUT + .035, TOP + .07, TOP + .095, ('seatS', 'seatU', 'seatS', 'seatT', 'seatU'))
        stairs(m, 'seatT', 'seatS'); ends(m, 'tufa', 'travL')
    else:
        ring(m, .0, R0, 0, .012, 'trod', 0, 180); m.box(-R0, -.42, 0, R0, .0, .012, 'trod')
        for i in range(ROWS):
            r = R0 + i * DR; ring(m, r + .03, r + DR + .05, under(seat(i) - RISE - .06), seat(i) - .04, 'trodD'); ring(m, r + .11, r + DR + .03, seat(i) - .06, seat(i) - .035, 'trod')
            ring(m, r - .012, r + .115, seat(i) - .022, seat(i) + .004, ('woodL', 'plank', 'woodL', 'woodL', 'plank'), step=11)
            ring(m, r, r+.092, seat(i)-.051, seat(i)-.022, 'woodD', step=11)
            for k in range(10 + 2 * i): s = -8 + 196 * k / (9 + 2 * i); m.rod((*at(r + .02, s), seat(i) - RISE - .03), (*at(r + .02, s), seat(i) - .02), .013, None, 'woodD', 5)
        ring(m, R1, OUT, under(TOP - .05), TOP + .005, 'trod'); stairs(m, 'trod', 'woodL'); ends(m, 'wood', 'woodL', True)
        n = 17
        for k in range(n): s = -10 + 200 * k / (n - 1); m.rod((*at(OUT - .02, s), hill(*at(OUT - .02, s)) - .02), (*at(OUT - .02, s), TOP + .15), .014, None, 'woodD', 5)
        ring(m, OUT - .03, OUT - .01, TOP + .115, TOP + .135, 'woodL')
    if f == 2:
        life.theatre_seats(m, at, ring, seat, TOP, R0, DR)
        # Fan-laid slabs. The worn brass pin marks the centre for the players.
        for i, (r, end) in enumerate(((.128, .342), (.349, .601), (.658, .909))):
            n = (5, 9, 15)[i]
            for k in range(n):
                start = k*180/n
                ring(m, r, end, .014, .0165, 'travA' if (k+2*i)%5 else 'seatU',
                     start+.48, start+180/n-.48, 5)
                m.rod((*at(r, start), .016), (*at(end, start), .016), .006, None, 'travB', 5)
        ring(m, .1, .123, .015, .019, 'oldClay', 0, 180)
        m.cyl(0, 0, .014, .021, .051, None, 'bronze', 11)
        for i in range(24):
            a = i*7.5
            ring(m, 2.155, 2.274, TOP+.02, TOP+.023, 'pavingT' if i%4 else 'pavingU', a+.17, a+7.37)
    else:
        # The temporary rail is hung with strips of the players' coloured cloth.
        for j in range(1, 16, 2):
            a = -10+j*12.5
            ring(m, OUT-.018, OUT+.002, TOP+.02, TOP+.135,
                 'dyedWool' if j%4 == 1 else 'festivalRed', a-2.6, a+2.6, 2)
            ring(m, OUT-.014, OUT+.006, TOP+.042, TOP+.062, 'gold', a-2.6, a+2.6, 2)
        for s in (-1, 1):
            detail.prints(m, (s*.679, -.329), (s*.307, .412), .012, 6)
        for i in range(ROWS):
            for j in range(1, 17):
                a = -10+j*200/18
                r = R0+i*DR
                detail.nails(m, *at(r+.042, a), seat(i)+.004, .011)
                m.rod((*at(r, a), seat(i)+.004), (*at(r+.112, a), seat(i)+.004), .006, None, 'oiled', 5)
def worn(m, r, z, i): # the edge where people sit and step: every stone has another age. Corners are gone, and rain runs down below some of them
    ring(m, r-.005, r+.044, z-.059, z-.03, 'stain')
    n = round((r * math.pi + 2 * WING) / .27); w = 200 / n
    for k in range(n):
        s = -10 + w * k; low, back = m.r.choice((0, 0, .004, .009)), m.r.choice((0, 0, .006, .014)); tone = m.r.choice(('seatS', 'seatS', 'seatU', 'seatU', 'seatT'))
        ring(m, r - .016 + back, r + .13, z - .03, z + .004 - low, tone, s + .25, s + w - .25, 8)
        if m.r.random() < .16: c = s + m.r.uniform(.2, .8) * w; ring(m, r - .02 + back, r + .05, z - .03, z + .0055 - low, 'seatT', c, c + 1.6, 4) # a corner that broke off
        if m.r.random() < .14: c = s + m.r.uniform(.1, .7) * w; ring(m, r - .008, r + .004, z - RISE + .012, z - .03, 'stain', c, c + m.r.uniform(1.2, 3.4), 6)
        if m.r.random() < .1: c = s + m.r.uniform(.1, .6) * w; ring(m, r + .07, r + .125, z, z + .0065, m.r.choice(('stain', 'mossB')), c, c + m.r.uniform(1.5, 4), 5)
def ends(m, wall, edge, planks=False): # what holds the seats at both sides of the stage: it goes up with them
    for s in (-1, 1):
        for i in range(ROWS + 1): r = R0 + i * DR; e = r + (DR if i < ROWS else OUT - R1); z = (seat(i) if i < ROWS else TOP + .02) + .035; m.box(s * r, -WING - .07, 0, s * e, -WING + .005, z, wall); m.box(s * (r - .01), -WING - .085, z, s * e, -WING + .02, z + .022, edge); planks and ([m.box(s * r, -WING - .085, k * .1 + .008, s * e, -WING - .06, min(z, k * .1 + .095), 'woodL' if (k + i) % 3 else 'plank') for k in range(math.ceil(z / .1))], i % 2 == 0 and m.rod((s * (r + .02), -WING - .095, 0), (s * (r + .02), -WING - .095, z), .016, None, 'wood', 6))

# ---------- on flat ground: arches with a shaded walk below ----------
BAYS, HIGH = 12, .47
def arcade(m, f, v):
    seats(m, 2, 0); m.cover(); arcade_only(m)
def arcade_only(m):
    a, b = OUT - .1, OUT + .07; s0, s1 = -10, 190; w = (s1 - s0) / BAYS; pier = .3
    ring(m, OUT - .5, OUT - .46, 0, seat(ROWS - 3), 'shopD'); ring(m, OUT - .46, b + .03, 0, .02, 'travA') # the back of the walk, and its floor
    for k in range(BAYS):
        c = s0 + w * (k + .5); h = w * (1 - pier) / 2
        for s, e in ((c - w / 2, c - h), (c + h, c + w / 2)): ring(m, a, b, 0, TOP - .02, 'tufa', s, e, 5); ring(m, a - .01, b + .014, HIGH - .16, HIGH - .13, 'travL', s, e, 5); ring(m, a - .01, b + .016, 0, .05, 'travA', s, e, 5)
        n = 8
        for j in range(n): t0, t1 = -1 + 2 * j / n, -1 + 2 * (j + 1) / n; t = (t0 + t1) / 2; z = HIGH - .13 + .19 * math.sqrt(1 - t * t); ring(m, a, b, z, TOP - .02, 'tufa', c + t0 * h, c + t1 * h, 5); ring(m, b, b + .01, z, z + .045, 'travL', c + t0 * h, c + t1 * h, 5)
    ring(m, a - .02, b + .035, TOP - .035, TOP + .01, 'travL'); ring(m, b - .09, b + .01, TOP + .01, TOP + .085, 'tufa'); ring(m, b - .095, b + .02, TOP + .085, TOP + .108, ('seatU', 'seatS', 'seatT', 'seatS', 'seatU', 'seatS'))
    for x in (-1, 1): m.box(x * R1, -WING - .06, 0, x * (b), -WING + .02, TOP, 'tufa'); m.box(x * R1, -WING - .075, TOP, x * (b + .02), -WING + .03, TOP + .03, 'travL'); m.box(x * (R1 + .03), -WING - .066, 0, x * (OUT - .04), -WING - .05, .44, 'shopD')
    for k in range(BAYS):
        c = s0+w*(k+.5)
        for side in (-1, 1):
            u = c+side*w*.431
            ring(m, b-.013, b+.008, .058, .091, 'tufaD', u-1.08, u+1.08, 2)
            ring(m, b-.014, b+.01, .115, .271, 'travB', u-.37, u+.37, 1)
        ring(m, b-.03, b+.011, .526, .605, 'travL', c-1.1, c+1.1, 2)
        if k%3 == 1: detail.moss(m, *at(b, c+w*.418), .024, .79)

def moss(m, f, v): # after some years, on the outer wall and along the way behind the last row. 1 on a hill, 2 on arches
    seats(m, 2, 0); m.cover(); (arcade_only(m), m.cover()) if f == 2 else None; m.r.seed(31); far = OUT + (.075 if f == 2 else .022)
    for _ in range(46):
        s = m.r.uniform(-8, 188); x, y = at(OUT, s); foot = 0 if f == 2 else hill(x, y); z = foot + (m.r.random() ** 2) * .2 if m.r.random() < .55 else TOP + .03 - m.r.random() ** 2 * .2; w = m.r.uniform(1.2, 4.2); h = m.r.uniform(.03, .09)
        if z + h > foot + .01: ring(m, far - .012, far + .006, max(z, foot), min(TOP + .06, z + h), m.r.choice(('mossA', 'mossA', 'mossB')), s, s + w, 3)
    for _ in range(16): s = m.r.uniform(0, 180); ring(m, R1 + .04, R1 + .04 + m.r.uniform(.02, .06), TOP, TOP + .026, m.r.choice(('mossA', 'mossB')), s, s + m.r.uniform(2, 7), 4)
def site(m, f, v): # what lies about while a stage is under way. 2 seats, 3 the stage wall, 4 the last work
    m.r.seed(20 + f)
    stages.theatre(m, f, BACK, DEEP, STAGE)
    if f == 2:
        logs(m, -1.75, -1.75, .8, 5); stones(m, 1.5, -1.6, .26, 14); m.box(-.35, -1.75, 0, .35, -1.45, .02, 'woodL'); [m.box(-.35 + i * .02, -1.72 + i * .03, .02 * i, .3, -1.5 + i * .02, .02 * i + .018, ('woodL', 'plank')[i % 2]) for i in range(4)]
        for s in range(0, 181, 30): x, y = at(OUT + .02, s); z = hill(x, y); m.rod((x, y, z), (x, y, z + .24), .014, None, 'woodL', 5)
        P = [at(OUT + .02, s) for s in range(0, 181, 30)]; [m.rod((*p, hill(*p) + .2), (*q, hill(*q) + .2), .006, None, 'rope', 4) for p, q in zip(P, P[1:])]
    if f == 3:
        for x in (-1.4, -.47, .47, 1.4):
            for y in (DEEP - .16, BACK + .2): m.rod((x, y, 0), (x, y, 1.0), .017, None, 'woodL', 6)
        for z in (.38, .74): [m.box(-1.5, y - .07, z, 1.5, y + .07, z + .016, 'plank') for y in (DEEP - .16, BACK + .2)]; [m.rod((x, DEEP - .24, z - .01), (x, BACK + .28, z - .01), .012, None, 'woodD', 5) for x in (-1.4, -.47, .47, 1.4)]
        m.rod((-1.4, DEEP - .17, .02), (-.47, DEEP - .17, .72), .011, None, 'woodD', 5); m.ladder((.9, DEEP - .42, 0), (.9, DEEP - .2, .42))
        rough_wall(m, -1.5, DEEP, 1.5, BACK, .34, 'tufa', .06, .2); blocks(m, -1.9, -2.2, (3, 2)); stones(m, 1.75, -2.15, .24, 12)
    if f == 4: # pots with colour, and a trestle before the wall
        for x in (-1.1, -.2): m.rod((x, BACK + .3, STAGE), (x, BACK + .3, STAGE + .34), .014, None, 'woodL', 5); m.rod((x, BACK + .46, STAGE), (x, BACK + .32, STAGE + .34), .014, None, 'woodL', 5)
        m.box(-1.2, BACK + .24, STAGE + .34, -.1, BACK + .4, STAGE + .36, 'plank')
        for x, mt in ((-1.0, 'hallR'), (-.8, 'ochre'), (.2, 'robeB'), (.36, 'hallR')): m.turn(x, BACK + .32, STAGE + (.36 if x < 0 else 0), [(.03, 0), (.045, .02), (.045, .06)], 'clay', 9); m.cyl(x, BACK + .32, STAGE + (.41 if x < 0 else .05), STAGE + (.422 if x < 0 else .062), .04, None, mt, 9)
        m.basket(-1.7, -2.1, 0, 1.2, 'clay'); m.jar(-1.5, -2.15, 0, 1.1)
    if f == 2:
        trade.rule(m, -.776, -1.332, .014, .568)
        detail.coil(m, .685, -1.531, .018, .125)
        for s in range(0, 181, 30):
            x, y = at(OUT+.02, s)
            detail.lash(m, x, y, hill(x, y)+.196)
    elif f == 3:
        for y in (DEEP-.16, BACK+.2):
            for z in (.38, .74):
                detail.prints(m, (-1.196, y), (.434, y), z+.016, 9, 'scaleLime')
                for x in (-1.4, -.47, .47, 1.4): detail.lash(m, x, y, z-.016)
        detail.pail(m, .657, DEEP-.16, .756, 'lime2')
        trade.plumb(m, -.47, DEEP-.177, .723, .513)
    else:
        for x in (-1, -.8, .2, .36):
            h = STAGE+(.36 if x < 0 else 0)
            m.rod((x, BACK+.32, h+.036), (x-.046, BACK+.3, h+.188), .009, None, 'woodL', 5)
        detail.pail(m, -.532, BACK+.32, STAGE+.361)

def shadeof(m, f, v): # only for the shade: 1 seats in a hill, which throw one only as far as they stand out of it. 2 the whole ring on arches
    for a, b in ((-10, 12), (168, 190)) if f == 1 else ((-10, 190),):
        n = 4 if f == 1 else 24
        for i in range(n): p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; high = TOP + .09 - (hill(*at(OUT, (p + q) / 2)) if f == 1 else 0); high > .12 and ring(m, OUT - .1, OUT + (.02 if f == 1 else .07), 0, high, 'tufa', p, q)

# ---------- the stage and what stands behind it ----------
BACK, FRONT, HALF, DEEP = -1.15, -.42, 1.45, -1.78
WALL, EAVES = .84, .56
def boards(m, f, v): # the floor of the stage. f: 1 on trestles, 2 behind a low painted wall
    x = 1.0 if f == 1 else HALF; n = round(2 * x / .115); y0 = BACK + (.08 if f == 1 else 0)
    for i in range(n): a = -x + 2 * x * i / n; m.box(a + .003, y0, STAGE - .025, a + 2 * x / n - .003, FRONT + (.02 * (i * 7 % 3) / 2 if f == 1 else 0), STAGE + .001 * (i % 2), ('woodL', 'plank', 'woodL', 'woodL', 'plank')[i % 5])
    if f == 1:
        for i in range(11):
            a = -.94+.173*i
            m.box(a, FRONT-.065, .046, a+.146, FRONT-.055, .113, 'stuccoR' if i%2 else 'canvas')
            m.ball(a+.07, FRONT-.051, .089, .015, 'gold', 1, 6)
        for a in (-.9, -.3, .3, .9):
            for y in (y0 + .06, FRONT - .06): m.rod((a - .05, y, 0), (a, y, STAGE), .014, None, 'woodD', 5); m.rod((a + .05, y, 0), (a, y, STAGE), .014, None, 'woodD', 5)
        m.box(-.95, y0 + .02, .0, .95, FRONT - .1, .1, 'hole'); [m.box(1.0 + i * .08, -.85, 0, 1.08 + i * .08, -.62, STAGE * (1 - (i + 1) / 3), 'wood') for i in range(2)]
    else:
        m.box(-x, FRONT - .04, 0, x, FRONT, STAGE - .02, 'hallW'); m.box(-x - .01, FRONT - .05, STAGE - .025, x + .01, FRONT + .012, STAGE + .004, 'travL')
        for i in range(7): a = -x + 2 * x * (i + .5) / 7; m.box(a - .13, FRONT, .02, a + .13, FRONT + .006, STAGE - .035, 'hallR' if i % 2 == 0 else 'seatS')
    for i in range(n):
        a = -x+2*x*(i+.5)/n
        for y in (y0+.059, FRONT-.062):
            detail.nails(m, a, y, STAGE)
        if i%4 == 1:
            m.box(a-.028, y0+.296, STAGE, a-.012, y0+.467, STAGE+.002, 'scuff')
    detail.prints(m, (.84, -.591), (.218, -.683), STAGE+.001, 4, 'scuff')
def screen(m, f, v): # the second stage: a painted cloth between poles. It goes home with the players
    y = BACK + .1
    for x in (-.92, -.31, .31, .92): m.rod((x, y, 0), (x, y, .78), .016, None, 'woodL', 6); m.rod((x, y - .02, .6), (x, y - .26, 0), .009, None, 'woodD', 5)
    m.rod((-.98, y, .74), (.98, y, .74), .013, None, 'woodD', 6); n = 24
    for i in range(n):
        a, b = -.9 + 1.8 * i / n, -.9 + 1.8 * (i + 1) / n; q = .014 * (i % 2); door = 9 <= i < 15
        for z0, z1, mt in ((.15, .24, 'hallR'), (.24, .64, 'linenW'), (.64, .73, 'ochre')): door and z1 < .6 or m.add([(a, y + .02 + q, z0), (b, y + .02 + .014 - q, z0), (b, y + .02 + .014 - q, z1), (a, y + .02 + q, z1)], [(0, 1, 2, 3)], mt if not (door and mt == 'linenW') else 'robeB')
    for s in (-1, 1): m.box(s * .6 - .012, y + .036, .24, s * .6 + .012, y + .042, .62, 'hallR'); m.box(s * .47 - .012, y + .036, .24, s * .47 + .012, y + .042, .62, 'hallR'); m.box(s * .44, y + .036, .6, s * .63, y + .043, .635, 'hallR')
    for x in (-.92, -.31, .31, .92):
        detail.lash(m, x, y, .739)
    for d in (-1, 1):
        for j in range(6):
            a = d*(.273+.11*j)
            m.box(a-.036, y-.014, .641, a+.036, y+.051, .703, 'lagoon' if j%2 else 'gold')
        life.wreath(m, (.275*d, y+.065, .641), (.89*d, y+.065, .641), .131, 'whiteF')
    for i in range(11):
        x = -.816+i*.163
        m.rod((x, y-.011, .748), (x, y+.042, .683), .008, None, 'rope', 5)
def wall(m, f, v): # f: 1 plain, 2 with columns and paint, garlands and plants
    R = (-HALF - .05, DEEP, HALF + .05, BACK); x1 = HALF + .05; m.tiles = TONES[0]
    m.box(-x1, DEEP, 0, x1, BACK-.025, EAVES, 'hallW'); m.box(-x1, BACK - .12, 0, x1, BACK, WALL - .02, 'hallW'); m.box(-x1 - .012, DEEP - .012, 0, x1 + .012, BACK - .05, .13, 'tufa')
    for s in (-1, 1): m.add([(s * x1, DEEP, EAVES), (s * x1, BACK, EAVES), (s * x1, BACK, WALL - .02)], [(0, 1, 2)], 'hallW')
    m.slope((-x1 - .05, DEEP - .07, EAVES - .03), (x1 + .05, DEEP - .07, EAVES - .03), (x1 + .05, BACK + .07, WALL + .02), (-x1 - .05, BACK + .07, WALL + .02)); m.box(-x1 - .05, BACK + .02, WALL - .035, x1 + .05, BACK + .08, WALL + .005, 'travL'); m.rod((-x1 - .05, BACK + .06, WALL + .03), (x1 + .05, BACK + .06, WALL + .03), .026, None, m.hip_cap, 6)
    # the side to the street: a door for the players, and small windows
    m.door(R, 'f', x1, .3, .4, 'oakD', 'travL'); [m.window(R, 'f', x1 + s * d, .3, .12, .13) for s in (-1, 1) for d in (.55, 1.05)]; m.on(R, 'f', 0, 2 * x1, EAVES - .1, EAVES - .06, 0, .012, 'hallR' if f == 2 else 'travL')
    # the side to the people: three doors
    for d, w, h in ((0, .32, .46), (-.88, .22, .38), (.88, .22, .38)):
        # A player can stand in any of the three doorways. Only the
        # lintels project beyond the painted door leaves.
        u, head = x1+d, STAGE+h
        m.on(R, 'b', u-w/2, u+w/2, head-.041, head, .027, .059, 'dark')
        m.on(R, 'b', u-w/2-.05, u+w/2+.05, head, head+.041, .018, .078, 'travA')
        m.on(R, 'b', x1 + d - w / 2 - .045, x1 + d + w / 2 + .045, STAGE, STAGE + h + .045, 0, .022, 'travL'); m.on(R, 'b', x1 + d - w / 2, x1 + d + w / 2, STAGE, STAGE + h, .01, .028, 'oakD' if d else 'shopD'); d and m.on(R, 'b', x1 + d - .005, x1 + d + .005, STAGE, STAGE + h, .02, .034, 'dark')
    if f == 2:
        for a, b in ((-1.45, -1.07), (-.69, -.25), (.25, .69), (1.07, 1.45)): m.on(R, 'b', x1 + a, x1 + b, STAGE + .1, .66, 0, .01, 'hallR'); m.on(R, 'b', x1 + a + .035, x1 + b - .035, STAGE + .135, .625, .008, .014, 'robeR'); m.on(R, 'b', x1 + a, x1 + b, STAGE, STAGE + .1, 0, .016, 'seatF')
    y = BACK + .11
    for x in (-1.38, -1.12, -.64, -.3, .3, .64, 1.12, 1.38):
        m.box(x - .055, BACK, STAGE, x + .055, y + .055, STAGE + .07, 'travA'); m.column(x, y, STAGE + .07, .69, .034, 'marble' if f == 2 else 'seatS', 'travL')
    m.box(-1.45, BACK, .69, 1.45, y + .045, .735, 'travL'); m.box(-1.47, BACK, .735, 1.47, y + .06, .752, 'seatS')
    m.box(-.36, BACK, .735, .36, y + .065, .76, 'travL'); t = .9; m.add([(-.36, y + .06, .76), (.36, y + .06, .76), (0, y + .06, t)], [(2, 1, 0)], 'hallW' if f == 1 else 'hallR')
    m.slope((-.4, BACK - .05, .75), (-.4, y + .08, .75), (0, y + .08, t + .02), (0, BACK - .05, t + .02)); m.slope((.4, y + .08, .75), (.4, BACK - .05, .75), (0, BACK - .05, t + .02), (0, y + .08, t + .02)); limed(m, ((-.4, y + .08, .765), (0, y + .08, t + .03)), ((.4, y + .08, .765), (0, y + .08, t + .03)), r=.018)
    # two rooms beside the stage
    for s in (-1, 1):
        a, b = sorted((s * (HALF + .05), s * (HALF + .5))); y0, y1 = DEEP - .02, FRONT - .12; Q = (a, y0, b, y1); m.box(a, y0, 0, b, y1, .56, 'hallW'); m.box(a - .012, y0 - .012, 0, b + .012, y1 + .012, .13, 'tufa'); m.tiles = TONES[1]; m.gable(a, y0, b, y1, .56, .17, 'y', 'hallW', .05)
        m.door(Q, 'b', .225, .2, .38, 'oakD', 'travL'); m.window(Q, 'r' if s > 0 else 'l', .4, .28, .11, .13); m.window(Q, 'r' if s > 0 else 'l', .95, .28, .11, .13); m.window(Q, 'f', .225, .28, .11, .13)
        if f == 2: m.on(Q, 'r' if s > 0 else 'l', 0, y1 - y0, .46, .5, 0, .012, 'hallR'); m.on(Q, 'b', 0, .45, .46, .5, 0, .012, 'hallR')
    if f == 2:
        acroter(m, 0, y + .06, t + .02, 1); [acroter(m, s * (HALF + .275), FRONT - .1, .73, .8) for s in (-1, 1)]
        for a, b in ((-1.38, -1.12), (-.64, -.3), (.3, .64), (1.12, 1.38)): garland(m, (a, y + .05, .67), (b, y + .05, .67), .07, 7)
        for x in (-.32, .32): m.turn(x, DEEP - .16, 0, [(.05, 0), (.075, .02), (.07, .1), (.085, .12)], 'clay', 10); m.bush(x, DEEP - .16, .08); 
        for x in (-1.2, 1.2): m.at(x, DEEP - .22); m.cypress(0, 0, .72, .075); m.at()
    m.box(-.45, DEEP - .5, 0, .45, DEEP, .014, 'travA')
    detail.frieze(m, R, 'f', .036, 2*x1-.036, .459, .018, 'hallR' if f == 2 else 'travB')
    for s in (-1, 1):
        detail.pipe(m, s*(x1-.101), DEEP-.045, .041, EAVES-.02)
        for d in (.55, 1.05):
            m.box(s*d-.088, DEEP-.044, .274, s*d+.088, DEEP, .3, 'travL')
        m.box(s*.157, DEEP-.034, .084, s*.07, DEEP-.01, .11, 'verdigris')
    m.box(-.25, DEEP-.127, 0, .25, DEEP, .025, 'travA')
    detail.sill(m, 0, DEEP-.127, .025, .24, .117)
    if f == 2:
        life.stage_house(m, DEEP, BACK)
    else:
        life.nailheads(m, 0, DEEP-.032, .027, .144, .36)
        life.notice(m, -.341, DEEP-.039, .129, 'festivalRed')
        for d in (-1, 1):
            m.box(d*.691, DEEP-.019, .13, d*.891, DEEP-.006, .403, 'cinnabar')
            m.rod((d*.79, DEEP-.019, .28), (d*.79, DEEP-.049, .28), .068, None, 'gold', 9)
            life.wreath(m, (d*.313, BACK+.182, .672), (d*.636, BACK+.182, .672), .096)

# ---------- small things ----------
def statue(m, f, v): # beside the stage: 0 a player with a mask in her hand, 1 the father of a family
    m.box(-.13, -.13, 0, .13, .13, .05, 'seatT'); m.box(-.1, -.1, .05, .1, .1, .24, 'seatU'); m.box(-.12, -.12, .24, .12, .12, .27, 'seatS')
    L = dict(tunic='statue', skin='statue', hair='statue', long=True, mantle='seatS', belt='statue', hem=None)
    P = dict(hip=(0, 0, .194), lean=.0, turn=.1, nod=.05, feet=((-.034, -.01, 0), (.034, .02, 0)), hands=[(-.05, -.09, .25), (.1, -.05, .34 if v == 0 else .2)]); put(m, lambda q: (body(q, P, **L), v == 0 and q.ball(.1, -.07, .36, .035, 'seatS', 1.2, 8), marbled(q)), 0, 0, .27, 0, 1.15)
    detail.chip(m, .048, -.12, .27, .034)
    for s in (-1, 1):
        m.box(-.069, s*.101, .09, .069, s*.106, .206, 'salt')
        for z in (.118, .157):
            m.box(-.046, s*.106, z, .044, s*.11, z+.013, 'yellowP')
    detail.moss(m, .102, .084, .048, .46)
    for d in (-1, 1):
        m.box(.102*d, -.053, .121, .108*d, .053, .175, 'lagoon' if v else 'hallR')
        m.rod((.106*d, 0, .145), (.119*d, 0, .145), .032, None, 'gold', 8)
    if v: m.jar(-.103, -.094, .05, .485, 'samian')
    else:
        # A shallow marble bowl of rose petals at the player's feet.
        m.turn(-.096, -.106, .051, [(.039, 0), (.064, .023), (.046, .016)], 'salt', 10)
        for i in range(3):
            m.ball(-.096+i*.019, -.117, .085, .019, 'roseL' if i else 'roseA', .68, 6)
def plank(m, f, v): # the first seats: a plank on two stones. v: turned by 45 degrees
    m.at(0, 0, 0, v * math.pi / 4); [m.turn(x, 0, 0, [(.05, 0), (.06, .03), (.045, .07)], 'tufa', 7) for x in (-.27, .27)]; m.box(-.4, -.06, .07, .4, .06, .095, 'woodL'); m.box(-.4, -.002, .094, .4, .002, .097, 'woodD'); m.at()
    m.at(0, 0, 0, v*math.pi/4)
    for x in (-.27, .27):
        for y in (-.031, .031): detail.nails(m, x, y, .095, .011)
        m.box(x-.034, -.063, .076, x+.024, -.058, .089, 'oiled')
        m.box(x-.024, -.058, .095, x+.028, .058, .097, 'stuccoR' if v else 'verdigris')
    m.at()
def troupecart(m, f, v): # the players' cart without its donkey: a painted box with a round cloth roof. Its side is the wall of the first stage
    for x in (-.26, .26):
        for y in (-.27, .27): m.rod((y - .0, x - .012, .13), (y, x + .012, .13), .13, None, 'wood', 14); m.rod((y, x - .02, .13), (y, x + .02, .13), .09, None, 'woodL', 12); m.rod((y, x - .03, .13), (y, x + .03, .13), .03, None, 'woodD', 8)
    m.box(-.46, -.22, .17, .46, .22, .21, 'woodD'); m.box(-.44, -.2, .21, .44, .2, .5, 'hallR'); R = (-.44, -.2, .44, .2)
    for sd in 'fb':
        m.on(R, sd, 0, .88, .21, .24, 0, .012, 'ochre'); m.on(R, sd, 0, .88, .47, .5, 0, .012, 'ochre'); [m.on(R, sd, u - .012, u + .012, .24, .47, 0, .012, 'ochre') for u in (.012, .3, .58, .868)]
        m.on(R, sd, .33, .55, .24, .47, 0, .008, 'robeB')
        for u, mt, glad in ((.155, 'maskP', 0), (.725, 'maskC', 1)): # two painted masks: one mourns, one laughs
            face(m, -.44 + u if sd == 'f' else .44 - u, -.212 if sd == 'f' else .212, .355, .072, -1 if sd == 'f' else 1, mt, glad)
            y = -.2 - .012 if sd == 'f' else .2 + .012; x = -.44 + u if sd == 'f' else .44 - u; m.ball(x, y, .36, .062, mt, 1.15, 10); d = -.055 if sd == 'f' else .055; [m.ball(x + a, y + d, .385, .013, 'dark', 1, 6) for a in (-.024, .024)]; m.ball(x, y + d, .328, .021, 'dark', .8, 6)
    n = 9
    for i in range(n): a, b = math.pi * i / n, math.pi * (i + 1) / n; m.add([(-.48, .23 * math.cos(a), .5 + .17 * math.sin(a)), (.48, .23 * math.cos(a), .5 + .17 * math.sin(a)), (.48, .23 * math.cos(b), .5 + .17 * math.sin(b)), (-.48, .23 * math.cos(b), .5 + .17 * math.sin(b))], [(0, 1, 2, 3)], ('linenW', 'linenW', 'ochre')[i % 3])
    for x in (-.44, .44): m.add([(x, .22 * math.cos(math.pi * i / n), .5 + .16 * math.sin(math.pi * i / n)) for i in range(n + 1)], [tuple(range(n + 1))], 'hallR')
    [m.rod((.44, y, .19), (.95, y * .7, .05), .014, None, 'woodL', 5) for y in (-.12, .12)]
def propdoor(m, f, v): # "We have one door. I make it open three ways."
    for x in (-.17, .17): m.box(x - .025, -.025, 0, x + .025, .025, .62, 'woodL'); m.rod((x, .02, .4), (x * 1.1, .2, 0), .011, None, 'woodD', 5); m.box(x - .05, -.12, 0, x + .05, .12, .025, 'woodD')
    m.box(-.23, -.03, .6, .23, .03, .66, 'ochre'); m.box(-.145, -.012, .03, .145, .012, .6, 'robeB'); [m.box(-.1, -.018, z, .1, .018, z + .2, 'hallR') for z in (.08, .34)]; m.ball(.11, -.02, .33, .014, 'bronzeL', 1, 6)
    for z in (.095, .472):
        m.box(-.19, -.03, z, -.055, -.021, z+.029, 'verdigris')
        m.rod((-.112, -.031, z+.016), (-.112, -.043, z+.016), .012, None, 'bronzeL', 7)
    for x in (-.143, 0, .143):
        m.rod((x, -.031, .628), (x, -.052, .628), .025, None, 'gold', 7)
    for x in (-.17, .17):
        detail.lash(m, x, 0, .577, .033)
    m.rod((.104, -.029, .292), (.104, -.063, .292), .024, None, 'bronze', 8)
def tierseat(m, f, v): # a low round chair of stone for the first row, turned by 45 degrees
    m.at(0, 0, 0, v * math.pi / 4); m.turn(0, 0, 0, [(.085, 0), (.1, .015), (.085, .03), (.09, .1), (.11, .11), (.11, .125)], 'seatU', 14); m.cyl(0, 0, .125, .135, .085, None, 'hallR', 12); n = 9
    for i in range(n): a, b = math.radians(-20 + 220 * i / n), math.radians(-20 + 220 * (i + 1) / n); h = .125 + .075 * math.sin(math.pi * (i + .5) / n); m.prism([(r * math.cos(t), r * math.sin(t)) for r, t in ((.085, a), (.115, a), (.115, b), (.085, b))], .12, h, 'seatS')
    m.at()
    m.at(0, 0, 0, v*math.pi/4)
    for i in range(5):
        a = i*math.pi/4
        m.ball(.108*math.cos(a), .108*math.sin(a), .119, .014, 'oldClay', .81, 6)
    detail.chip(m, .01, -.102, .125, .024)
    m.cyl(0, 0, .062, .08, .094, None, 'lagoon' if v else 'hallR', 14)
    m.cyl(0, 0, .08, .091, .095, None, 'gold', 14)
    m.at()

MODELS = {
    'thseats': (seats, 5, [1, 2], 1), 'thshade': (shadeof, 5, [1, 2], 1), 'thmoss': (moss, 5, [1, 2], 1), 'thsite': (site, 5, [2, 3, 4], 1), 'tharches': (arcade, 5, [1], 1), 'thstage': (boards, 5, [1, 2], 1), 'thscreen': (screen, 5, [1], 1), 'thwall': (wall, 5, [1, 2], 1),
    'thstatue': (statue, 1, [1], 2), 'thplank': (plank, 1, [1], 2), 'thchair': (tierseat, 1, [1], 2), 'troupecart': (troupecart, 1, [1], 1), 'propdoor': (propdoor, 1, [1], 1),
}
ONE_SIDE, TWO_SIDES, NO_SHADE = set(), set(), {'thseats', 'thmoss', 'tharches'}

# ---------- the people who watch: every one is a picture, so that no two rows are the same and laughter goes from one to the next ----------
CROWD = tuple(CITIZENS)
def dressed(q, name, pose): # what lies over the dress does not come off in the theatre
    body(q, pose, **CITIZENS[name])
    if name == 'oldwoman': shawl(q, pose, RESIDENTS[name], CITIZENS[name]['sleeves'])
def sits(m, p, name, turn): # 0 still, 1 laughs with the head back, 2 leans to a neighbour
    i = round(p * 3) % 3; k = BODIES.get(name, 1)
    apart = .6 if name[:3] in ('wom', 'gir') else 1 # women sit with the knees closer
    lean, nod, twist = ((.27, .06, 0), (-.12, -.3, .1), (.25, .16, .45))[i]; knee = lambda s: (s * .064 * apart, -.09, .125); hands = ((knee(-1), knee(1)), ((-.03, -.115, .235), (.03, -.12, .245)), (knee(-1), (.02, -.12, .217)))[i]
    put(m, lambda q: dressed(q, name, dict(hip=(0, .04, .115 / TALL), lean=lean, nod=nod, turn=twist, feet=((-.068 * apart, -.075, 0), (.068 * apart, -.085, 0)), hands=hands, elbows=((-1, .1, -.2), (1, .1, -.2)))), k=k, rot=turn)
def lies(m, p, name, turn): # on the grass, with the knees up. 0 still, 1 laughs
    i = round(p * 2) % 2; k = BODIES.get(name, 1)
    aside = .05 if name[:3] in ('wom', 'gir') else 0 # women sit with the legs to one side
    put(m, lambda q: dressed(q, name, dict(hip=(0, .035, .04 / TALL), lean=(.16, -.16)[i], nod=(.02, -.3)[i], turn=(0, .25)[i], feet=((-.035 + aside, -.068, 0), (.035 + aside * 1.2, -.075, 0)), hands=[((-.045, -.075, .097), (-.09, .1, .024))[i], (.045, -.075, .102)], elbows=((-1, .3, -.2), (1, .2, -.3)))), k=k, rot=turn)

# ---------- the players ----------
def face(q, x, y, z, r, out, mt, glad): # hair all round, a warm face, and a mouth that goes up or down. Without the hair it would be a skull
    q.ball(x, y - out * r * .3, z + r * .3, r * 1.08, 'hairR' if glad else 'hair', 1.08, 11); q.ball(x, y + out * r * .2, z, r * .98, mt, 1.12, 11); e = y + out * r * 1.1
    for d in (-1, 1): q.box(x + d * r * .2, e - .004, z + r * .2, x + d * r * .5, e + .004, z + r * .36, 'hair')
    for d in (-1, 0, 1): q.ball(x + d * r * .3, e, z - r * .42 + (r * .14 if glad else -r * .12) * abs(d), r * .17, 'robeR', 1, 6)
def mask(q, B, mt, glad): # larger than a face, so that also the last row sees who laughs. It stays round when the player is made taller
    h = B['head']; one = Model(3); face(one, 0, -.004, .004, .052 * HEAD, -1, mt, glad)
    for k, (V, F) in one.p.items(): q.add([(h.x + x, h.y + y, h.z + z / TALL) for x, y, z in V], F, k)
def barefoot(q): V, F = q.p.pop('woodD', ([], [])); V and q.add(V, F, 'skin')
def marbled(q): # all that a statue wears is stone
    for k in [k for k in q.p if k not in ('statue', 'seatS')]: V, F = q.p.pop(k); q.add(V, F, 'statue')
def stands(a, b, lean=.04, turn=0, nod=0, feet=((-.04, -.03, 0), (.045, .035, 0)), hip=(0, 0, .19)): return dict(hip=hip, lean=lean, turn=turn, nod=nod, feet=feet, hands=[a, b])
WIDE, TOE, KNEEL = ((-.07, -.02, 0), (.07, .03, 0)), ((-.045, -.09, .012), (.045, .06, .02)), ((-.05, -.1, 0), (.05, .1, .02))
six = lambda p: round(p * 6) % 6
MIME = [ # her hands show what is not there: a wall, a sound, a bowl, what is in it, an old man with a stick, and a bow
    stands((-.09, -.14, .34), (.09, -.14, .34), .05), stands((-.12, -.05, .2), (.075, -.02, .4), .14, .35, .1), stands((-.06, -.14, .24), (.06, -.14, .24), .1, 0, .15), stands((-.05, -.13, .33), (.05, -.13, .33), .02, 0, .3),
    stands((-.08, .06, .17), (.07, -.16, .2), .46, .1, .3, ((-.035, -.06, 0), (.04, .03, 0)), (0, .02, .175)), stands((-.17, -.03, .26), (.17, -.03, .26), .36, 0, .5, TOE)]
def mime(m, p): body(m, MIME[six(p)], tunic='mimeG', belt='ochre', head='bun', hair='hairR', hem='ochre'); barefoot(m) # Lyde: no mask and bare feet
TRAGIC = [stands((-.05, -.1, .24), (.15, -.06, .42), 0, .15, -.05), stands((-.03, -.09, .32), (.04, -.09, .31), .12, 0, .22), stands((-.16, -.05, .3), (.05, -.1, .24), .02, -.25, 0), stands((-.05, -.07, .4), (.09, -.02, .2), .08, .5, .25),
    stands((-.12, -.08, .3), (.12, -.08, .3), .1, 0, -.1, KNEEL, (0, .02, .12)), stands((-.12, -.04, .44), (.12, -.04, .44), -.08, 0, -.25)]
def tragic(m, p): B = body(m, TRAGIC[six(p)], tunic='robeR', long=True, mantle='robeB', hem='yellow', sleeves='robeR', hair='hair'); mask(m, B, 'maskP', 0)
COMIC = [stands((-.13, -.06, .2), (.1, -.1, .4), .1, -.25, .1, WIDE), stands((-.05, -.09, .22), (.05, -.09, .22), -.14, .1, -.28, WIDE), stands((-.09, -.02, .2), (.06, .0, .44), .05, .2, .1), stands((-.07, -.13, .3), (.09, -.06, .27), .34, -.2, .05, TOE, (0, 0, .175)),
    stands((-.15, -.04, .3), (.15, -.04, .3), -.05, 0, -.05, WIDE), stands((-.08, .0, .2), (.05, -.17, .33), .12, -.45, 0)]
def comic(m, p): B = body(m, COMIC[six(p)], tunic='ochre', hem='hallR', belt='leather', hair='hairR'); mask(m, B, 'maskC', 1)
def piper(m, p): # two pipes, and a clapper below one foot. He sways a little
    i = six(p); up = .03 * (i % 2); sway = (-.18, -.09, 0, .16, .1, 0)[i]; low = .02 * (i in (2, 3)); B = body(m, stands((-.03, -.13, .31 - low), (.03, -.13, .31 - low), .03, sway, .1 + low * 3, ((-.04, -.04, .012 + up), (.045, .03, 0))), tunic='linenW', long=True, hem='robeB', sleeves='linenW', belt='robeB', hair='hair'); h = B['head']; c, k = math.cos(sway), math.sin(sway)
    for s in (-1, 1): m.rod((h.x + s * .006 + .045 * k, h.y - .045 * c, h.z - .015), (s * .055 * c + .24 * k, -.24 * c + s * .055 * k, .25 - low * 2), .008, .012, 'woodL', 6)
    m.box(-.065, -.09, 0, -.015, .0, .01, 'woodD')
READER = [((-.07, -.13, .27), (.07, -.13, .27), .05, 0, .22), ((-.07, -.13, .28), (.13, -.08, .38), 0, .1, -.05), ((-.05, -.13, .27), (.1, -.13, .27), .05, 0, .24), ((-.07, -.12, .23), (.07, -.12, .23), 0, -.25, -.12), ((-.07, -.13, .27), (.03, -.08, .3), .02, .15, 0), ((-.07, -.12, .31), (.07, -.12, .31), .1, 0, .26)]
def reader(m, p): # both hands hold the roll, or one of them speaks too
    i = six(p); B = body(m, stands(*READER[i]), tunic='trim', long=True, mantle='seatS', hair='hairG', beard=True, hem='wine'); a = B['left']; b = B['right'] if i not in (1, 4) else a + Vector((.06, .0, 0))
    for h in (a, b): m.rod(h + Vector((0, -.012, -.05)), h + Vector((0, -.012, .06)), .014, None, 'trim', 7)
    m.box(a.x, a.y - .016, a.z - .04, b.x, a.y - .01, a.z + .05, 'cream2')

FIGURES = {
    **{f'seated{d}_{n}': (lambda m, p, n=n, d=d: sits(m, p, n, d * math.pi / 4)) for n in CROWD for d in (0, 1)},
    **{f'lawn{d}_{n}': (lambda m, p, n=n, d=d: lies(m, p, n, d * math.pi / 4)) for n in CROWD for d in (0, 1)},
    'mime': mime, 'tragic': tragic, 'comic': comic, 'piper': piper, 'reader': reader,
}
FRAMES = {n: 3 if n.startswith('seated') else 2 if n.startswith('lawn') else 6 for n in FIGURES}

# The people of the elite houses, and those who serve at a temple. They look to -y, like all in people.py, and p runs the same way.
# Rank is in the shape: a wrapped toga with its slanted hem, a cloth over the arm, high hair, a parasol, a litter.
import math
from mathutils import Vector
import figure_finish as finish
from animals import DOG, resting_dog
from kit import S
from people import CALM, DRESS, FIGURE, Build, body, burden, firm, loft, put, tool, walk
from sizes import TALL
from work import stand

S.update({
    'toga': ('#f1ebdc', '#e2dac8', 7, ''), 'tyrian': ('#6d4377', '#5c3666', 7, ''), 'tyrianL': ('#835a8d', '#7f5689', 7, ''),
    'gild': ('#e0b650', '#c49534', 7, ''), 'house': ('#3f7283', '#346072', 7, ''), 'coral': ('#c0675a', '#a9544a', 7, ''),
    'sea': ('#84b3b6', '#6ba0a9', 7, ''), 'marigold': ('#d99a3e', '#c4852f', 7, ''), 'wax': ('#4a2020', '#40241e', 7, ''),
    'silverP': ('#d3d9d6', '#b0b8bc', 9, ''), 'drab': ('#a28a6a', '#8c7557', 9, ''), 'drabD': ('#745a43', '#624a37', 9, ''),
})
picture = lambda p: round(p * 4) % 4

def mirrored(draw):
    """A figure that looks to -y has its own left side at +x. All cloth and gestures below are written for the other side, so each
    whole figure is turned over here: the toga lies on the left shoulder, and the right arm is free."""
    def turned(m, p=0, **options):
        draw(m, p, **options)
        for mt, (V, Q) in m.p.items():
            V[:] = [(-x, y, z) for x, y, z in V]
            if mt.startswith('nose_'): # face_pixels.py reads the corners of a nose in their order: top, left, right, tip
                for i in range(0, len(V), 4): V[i + 1], V[i + 2] = V[i + 2], V[i + 1]
            else: Q[:] = [q[::-1] for q in Q]
    return turned

# ---- cloth that is wrapped and not sewn ----
def frame(P):
    """The same axes as body(): a point on the trunk by its place to the right, to the back and up from the hip."""
    lean, turn = P.get('lean', 0), P.get('turn', 0); up = Vector((0, 0, 1))
    ahead = Vector((math.sin(turn), -math.cos(turn), 0)); right = Vector((math.cos(turn), math.sin(turn), 0))
    spine = up * math.cos(lean) + ahead * math.sin(lean); back = up * math.sin(lean) - ahead * math.cos(lean)
    return (lambda r, b, u: Vector(P['hip']) + right * r + back * b + spine * u), right, back, ahead

def folds(paint, border):
    """Loft sides: 0 is the right hip, 3 the back, 7 the left hip, 10 the front."""
    def colour(row, side):
        if not row and border: return border
        if side in (5, 9, 12): return finish.shade(paint, -20)
        if side == 2 and row < 3: return finish.shade(paint, -20)
        return finish.shade(paint, 18) if side in (8, 11) else paint
    return colour

def wrapped(m, P, shape, paint, border, low=.062, lift=.05, wide=0):
    """The lower half of a toga or a palla. Its hem is long at the left leg and rises over the right shin."""
    at, right, back, ahead = frame(P); a, b = (Vector(f) for f in P['feet']); hip = Vector(P['hip'])
    spread = abs(a.y - b.y) / 2; pelvis = shape.hips - .03 + wide
    foot = (a + b) / 2; foot = Vector((foot.x * .5 + hip.x * .5, foot.y * .7 + hip.y * .3, low)); knee = foot.lerp(hip, .5)
    edge = [lift * max(0, math.cos(i * math.tau / 14 + .75)) ** 1.5 for i in range(14)]
    loft(m, [(foot, .077 + pelvis, .056 + spread * .9, .05), (foot + Vector((0, 0, .026)), .078 + pelvis, .056 + spread * .86, .05),
             (knee, .076 + pelvis, .056 + spread * .52, .04), (at(0, -shape.belly * .3, .01), .067 + pelvis, .055 + shape.belly * .4, .02),
             (at(0, -shape.belly * .4, .06), .063 + pelvis, .053 + shape.belly * .45, 0)], paint, right, -ahead, dye=folds(paint, border), edge=edge)

def sash(m, P, shape, paint, border, width=.05, drop=.02):
    """One thick roll of cloth: from the left shoulder over the chest, below the right arm, and up again over the back."""
    at, right, back, _ = frame(P); n = 16; rows = []
    for i in range(n):
        a = i * math.tau / n; c, s = math.cos(a), math.sin(a)
        u = .083 - .064 * c + (drop * max(0, -s) * (1 + c) / 2) * -1
        w = .062 + (shape.chest - .06) * (.4 - .6 * c) + (shape.hips - .03) * .3; d = .046 + (shape.belly * .55 * max(0, 1 - u / .14) if s < 0 else 0)
        if c < -.6: w -= .012
        ring = lambda out, h: tuple(at(c * (w + out), s * (d + out), u + h))
        rows.append([ring(.004, width * .55), ring(.016, width * .3), ring(.021, -width * .04), ring(.02, -width * .55), ring(.002, -width * .62)])
    V = [v for row in rows for v in row]; tones = (finish.shade(paint, 18), paint, border or finish.shade(paint, -26), finish.shade(border or paint, -20))
    for k, tone in enumerate(tones): m.add(V, [(i * 5 + k, i * 5 + k + 1, (i + 1) % n * 5 + k + 1, (i + 1) % n * 5 + k) for i in range(n)], tone)

def fall(m, P, hand, paint, border, low=.1, width=.03):
    """The free end lies over the left forearm and hangs down from it."""
    at, right, back, _ = frame(P); arm = at(-.085, -.01, .075); top = (Vector(hand) * .55 + arm * .45); x, y, z = top
    middle = lambda h, k: Vector((x - .008, y + .014 * k, h))
    loft(m, [(middle(low, 1), width * .95, .046, .08), (middle(low + .026, 1), width, .046, .08), (middle((low + z) / 2, .6), width * .9, .043, .06),
             (middle(z - .012, 0), width * .82, .044, 0), (middle(z + .014, 0), width * .6, .036, 0)], paint, right, back, 10,
         dye=lambda row, side: border if not row and border else finish.shade(paint, -24) if side in (3, 6, 8) else finish.shade(paint, 16) if side in (5, 9) else paint)

def garland(m, B, P, leaf='leafC', bud=None, r=.043, z=.019):
    h = B['head']; nod = P.get('nod', 0)
    for i in range(11):
        a = i * math.tau / 11; x, y = r * math.cos(a), r * math.sin(a)
        m.ball(h.x + x, h.y + y + .008, h.z + z - y * (.3 - nod), .0125, bud if bud and i % 3 == 1 else leaf, .8, 6)

def toga(m, P, shape, border='tyrian', **look):
    P['hands'][0] = Vector(P['hands'][0])
    B = body(m, P, shape=shape, tunic='toga', belt='toga', **look)
    wrapped(m, P, shape, 'toga', border); sash(m, P, shape, 'toga', border); fall(m, P, B['left'], 'toga', border)
    return B

# ---- the men of the house ----
SENATOR = Build(hips=.038, chest=.072, belly=.024, neck=.021, jaw=.03, nose=.018, brow=.007, cut='crest')
ELDER = Build(hips=.033, chest=.06, reach=.021, belly=.016, nose=.021, brow=.003, cut='bald')
DINER = Build(hips=.043, chest=.074, belly=.045, jaw=.034, nose=.014, brow=.007, cut='curls')

def scroll(m, h, tilt=.02): m.rod(h + Vector((-.006, .012, -.045)), h + Vector((.006, -tilt, .05)), .0165, None, 'cream2', 8); m.rod(h + Vector((-.001, 0, -.006)), h + Vector((.001, 0, .009)), .0185, None, 'wine', 8)
def slow(p, lift=.055): # a low, measured step. The planted foot keeps the speed of the street
    P = walk(p, lift); P['feet'] = [(x * 1.15, y, z) for x, y, z in P['feet']]; return P
def senator(m, p):
    P = slow(p); up = P['hip'][2]; sway = .022 * math.cos(math.tau * p); P.update(lean=-.02, nod=-.03, turn=.05 * math.sin(math.tau * p))
    P['hands'] = [(-.062, -.088, up + .062), (.088, -.03 + sway, up + .012)]
    scroll(m, toga(m, P, SENATOR)['right'])
def senator_stand(m, p): # he hears somebody out, weighs it, and gives his answer with an open hand
    i = picture(p); P = stand((-.062, -.088, .252), ((.086, -.03, .205), (.07, -.09, .27), (.115, -.105, .33), (.13, -.08, .29))[i], (-.03, 0, .03, .0)[i], (0, .1, -.18, -.24)[i], (0, .004, .19), ((-.038, .004, 0), (.044, -.016, 0)), nod=(-.03, .16, -.08, -.02)[i])
    toga(m, P, SENATOR)

def elder(m, p, still=None):
    P = still or slow(p, .045); up = P['hip'][2]; left = P['feet'][0]
    if not still:
        P.update(lean=.16, nod=.06); P['hands'] = [(-.062, -.092, up + .05), (.118, -.075 + left[1] * .42, up + .058)]
        tip = (.132, -.085 + left[1], max(0, left[2] - .05 * math.sin(P['pitch'][0])))
    else: tip = (.13, -.11, 0)
    h = toga(m, P, ELDER, hair='hairG', beard=True, skin='skinL')['right']
    top = h + (h - Vector(tip)).normalized() * .03; tool(m, tip, top, .0115, 'woodD'); m.ball(*top, .017, 'gild', .8, 7)
def elder_stand(m, p): # both hands rest on the stick, and he looks at who goes by
    i = picture(p); elder(m, p, stand((-.05, -.095, .235), (.115, -.1, .262), (.12, .1, .14, .12)[i], (0, .25, .1, -.25)[i], (0, .012, .187), nod=(.06, -.05, .2, .02)[i]))

def diner(m, p, still=None): # the clothes of a dinner: one bright colour, a light wrap that slips from the shoulder, a wreath
    P = still or slow(p); up = P['hip'][2]
    if not still: P.update(lean=-.04, nod=-.08, turn=.09 * math.sin(math.tau * p)); P['hands'] = [(-.07, -.07, up + .055), (.082, -.092, up + .082)]
    B = body(m, P, shape=DINER, tunic='coral', long=True, hem='gild', belt='gild', skin='skin')
    sash(m, P, DINER, 'toga', None, .042); fall(m, P, B['left'], 'toga', 'gild', .085, .026); garland(m, B, P, 'leafC', 'gild')
    h = B['right']; firm(m, h.z + .02, lambda q: q.turn(h.x, h.y - .012, h.z + .004, [(.017, 0), (.007, .012), (.028, .034), (.031, .052), (.022, .05)], 'silverP', 9))
def diner_stand(m, p): # he lifts his cup to the others, drinks, and laughs
    i = picture(p); diner(m, p, stand((-.07, -.07, .245), ((.082, -.092, .27), (.12, -.09, .385), (.04, -.087, .345), (.09, -.09, .28))[i], (-.03, -.06, -.1, .02)[i], (0, -.15, 0, .2)[i], (0, .006, .188), nod=(-.03, -.1, -.24, .08)[i]))

# ---- the women of the house and a child ----
LADY = Build(hips=.036, chest=.061, neck=.017, rise=.011, jaw=.022, nose=.012, brow=.011, cut='crop', sleeve=.5, waist=.068)
YOUNG = Build(hips=.031, chest=.053, neck=.0155, rise=.012, jaw=.02, nose=.01, brow=.012, cut='knot', sleeve=.4, waist=.074)
def high_hair(m, B, P, hair='hair', gold='gild'):
    """Curls built up over the brow, a gold band below them, and a knot of plaits behind."""
    h = B['head']; turn = P.get('turn', 0); c, s = math.cos(turn), math.sin(turn); at = lambda x, y, z: (h.x + x * c - y * s, h.y + x * s + y * c, h.z + z)
    for i in range(7):
        a = math.pi * i / 6; x, z = .037 * math.cos(a), .028 + .042 * math.sin(a); m.ball(*at(x, -.012, z), .0165, finish.shade(hair, 16) if i % 2 else hair, 1, 7)
    m.ball(*at(0, -.002, .046), .034, hair, 1, 9); m.ball(*at(0, .044, .018), .027, hair, .8, 9); m.ball(*at(0, .062, .018), .012, gold, .8, 6)
    for x in (-.034, .034): m.ball(*at(x, -.017, -.024), .0085, gold, 1, 6)
    line = [at(.041 * math.cos(a), -.041 * math.sin(a) + .004, .024) for a in (0, .5, 1.05, 1.57, 2.09, 2.64, math.pi)]
    for a, b in zip(line, line[1:]): m.rod(a, b, .0085, None, gold, 6)
def necklace(m, P, shape, gold='gild'):
    at, *_ = frame(P); line = [at(.034 * math.cos(a), -.034 - .014 * math.sin(a) - shape.reach, .148 + shape.rise - .018 * math.sin(a)) for a in (0, .8, 1.57, 2.34, math.pi)]
    for a, b in zip(line, line[1:]): m.rod(a, b, .009, None, gold, 6)

def lady(m, p, still=None):
    P = still or slow(p, .05); up = P['hip'][2]
    if not still: P.update(lean=-.02, nod=-.02, turn=.06 * math.sin(math.tau * p)); P['hands'] = [(-.066, -.08, up + .06), (.078, -.055, up + .03)]
    B = body(m, P, shape=LADY, tunic='tyrian', long=True, hem='gild', belt='gild', skin='skinL')
    wrapped(m, P, LADY, 'toga', 'gild', .118, .062); sash(m, P, LADY, 'toga', 'gild', .046); fall(m, P, B['left'], 'toga', 'gild', .075, .028)
    necklace(m, P, LADY); high_hair(m, B, P); h = B['right']; m.rod(h + Vector((.004, .012, .012)), h + Vector((.004, .018, .02)), .0175, None, 'gild', 7)
    return B
def lady_stand(m, p): # she sets an earring right, looks along the street, and lifts her chin
    i = picture(p); lady(m, p, stand((-.066, -.08, .25), ((.078, -.05, .215), (.062, -.045, .36), (.085, -.06, .235), (.07, -.075, .25))[i], (-.02, 0, -.03, -.02)[i], (0, .1, .35, .2)[i], (0, 0, .192), ((-.034, 0, 0), (.036, -.01, 0)), nod=(0, .1, -.08, -.03)[i]))

def parasol(m, hand, top, axis, r=.135):
    """Eight panels on a stick. It keeps its round shape beside her."""
    hand, top = Vector(hand), Vector(top); tool(m, hand - (top - hand).normalized() * .035, top, .0095, 'woodL')
    def cover(q):
        d = axis.normalized(); u = d.cross(Vector((1, 0, 0))).normalized(); v = d.cross(u); n = 16
        ring = lambda f, h: [top + (u * math.cos(i * math.tau / n) + v * math.sin(i * math.tau / n)) * r * f * (1 - (.05 if f > .9 and i % 2 else 0)) + d * h for i in range(n)]
        rings = [ring(1, -.045), ring(.97, -.03), ring(.6, .006), ring(.04, .03)]
        for j in range(3):
            for i in range(n):
                paint = 'gild' if not j else ('coral', 'toga')[i // 2 % 2]; k = (i + 1) % n
                q.add([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]], [(0, 1, 2, 3)], paint)
        q.add(rings[0], [tuple(range(n))[::-1]], finish.shade('coral', -30)); q.rod(top + d * .025, top + d * .06, .011, .007, 'gild', 7)
    firm(m, top.z, cover)
def daughter(m, p, still=None):
    P = still or slow(p, .06); up = P['hip'][2]
    if not still: P.update(lean=.0, nod=-.05, turn=.08 * math.sin(math.tau * p)); P['hands'] = [(-.085, -.05, up + .02), (.07, -.062, up + .088)]
    B = body(m, P, shape=YOUNG, tunic='toga', long=True, hem='sea', belt='gild', skin='skinL', hair='hairR')
    sash(m, P, YOUNG, 'sea', None, .046); fall(m, P, B['left'], 'sea', 'gild', .11, .02); h = B['head']; m.rod((h.x - .036, h.y - .025, h.z + .026), (h.x + .036, h.y - .025, h.z + .026), .0085, None, 'gild', 6)
    parasol(m, B['right'], (.05, h.y + .062, h.z + .062), Vector((.08, .62, .8)))
def daughter_stand(m, p): # she turns the stick, looks up from under the edge, and waves
    i = picture(p); daughter(m, p, stand(((-.08, -.04, .2), (-.075, -.07, .23), (-.13, -.075, .37), (-.11, -.08, .385))[i], (.07, -.062, .278), 0, (0, .22, -.12, -.12)[i], (0, 0, .192), ((-.034, .012, 0), (.034, -.018, 0)), nod=(0, .06, -.14, -.14)[i]))

SMALL = .72; CHILD = Build(hips=.028, chest=.052, neck=.0155, nose=.008, jaw=.023, brow=.011, cut='waves', sleeve=.5)
def child_body(m, P, **look):
    B = body(m, P, shape=CHILD, skin='skin', **{**dict(tunic='toga', hem='tyrian', belt='tyrian', hair='hair'), **look}); at, *_ = frame(P); m.ball(*at(0, -.05, .108), .015, 'gild', .8, 7); return B
HOOP = 3 / (8 * math.pi) / FIGURE / SMALL # it rolls 4/3 turn on one tile, so three marks close the walk
def hoop(m, p): # a boy runs behind his hoop and keeps it up with a stick
    def boy(q):
        P = walk(p, .12, scale=SMALL); up = P['hip'][2]; P.update(lean=.2, nod=-.12); P['hands'][1] = (.075, -.12 - .012 * math.cos(math.tau * 2 * p), up + .055); P['hands'][0] = (-.1, P['hands'][0][1], up + .04)
        B = child_body(q, P); c = Vector((.055, -.3, HOOP)); r = HOOP - .012; edge = lambda a: c + Vector((0, r * math.cos(a), r * math.sin(a)))
        def ring(w):
            for i in range(18):
                a = i * math.tau / 18 + p * math.tau * 4 / 3; w.rod(edge(a), edge(a + math.tau / 18), .0135, None, 'gild' if i % 6 == 0 else 'wood', 6)
        firm(q, 0, ring); touch = edge(.75); tool(q, B['right'], (touch.x, touch.y, touch.z / TALL), .0095, 'woodL')
    put(m, boy, y=.1, k=SMALL)
def pied(m, p, turn): # a white saddle and tail, so that the dog also reads from behind
    resting_dog(m, p, turn=turn); m.ball(0, .15, .56, .235, 'toga', 1, 10); m.rod((0, .6, .12), (.24 * math.sin(math.tau * p), .92, .1), .098, .05, 'toga', 7)
def puppy(m, p): # a girl on her heels with a small dog: it looks at her hand and gives a paw
    i = picture(p)
    def girl(q):
        P = stand((-.07, -.09, .15), ((.045, -.17, .19), (.05, -.2, .16), (.05, -.2, .13), (.045, -.18, .2))[i], (.28, .34, .4, .24)[i], .1, (0, .03, .1), ((-.045, -.045, 0), (.045, .03, .012)), nod=(.25, .3, .34, .1)[i])
        child_body(q, P, tunic='sea', hem='gild', belt='gild', hair='hairR')
    put(m, girl, y=.08, k=SMALL); put(m, pied, .1, -.23, rot=math.pi * .93, k=DOG.height * 1.02, p=p, turn=.2)

# ---- at the temple ----
PRIEST = Build(hips=.036, chest=.066, neck=.019, jaw=.028, nose=.017, brow=.006, cut='fringe')
PRIESTESS = Build(hips=.036, chest=.06, neck=.017, rise=.009, jaw=.022, brow=.01, nose=.012)
def veil(m, B, paint='toga'): # a fold of the same cloth over the back of the head. The face stays free
    h = B['head']; rows = [(.05, -.068, .058, .032), (.044, -.045, .043, .032), (.034, -.012, .046, .037), (.028, .02, .046, .042), (.026, .04, .034, .032), (.026, .052, .012, .012)]
    loft(m, [(h + Vector((0, y, z)), w, d, 0) for y, z, w, d in rows], paint, Vector((1, 0, 0)), Vector((0, 1, 0)), dye=lambda row, side: finish.shade(paint, -20) if row == 1 or side in (1, 5) else finish.shade(paint, 16) if row > 2 else paint)
def dish(m, h): firm(m, h.z + .01, lambda q: q.turn(h.x, h.y - .025, h.z + .004, [(.014, 0), (.046, .015), (.051, .024), (.03, .017)], 'gild', 11))
def priest(m, p, still=None): # who gives to the gods covers his head with his toga
    P = still or slow(p); up = P['hip'][2]
    if not still: P.update(lean=0, nod=.05); P['hands'] = [(-.062, -.09, up + .062), (.062, -.108, up + .075)]
    B = toga(m, P, PRIEST, skin='skinD'); veil(m, B); garland(m, B, P, 'leafA', None, .049, .03); dish(m, B['right'])
def priest_stand(m, p): # he holds the dish out, pours, and lifts his open hand
    i = picture(p); priest(m, p, stand(((-.062, -.09, .252), (-.062, -.09, .252), (-.11, -.075, .385), (-.115, -.075, .4))[i], ((.062, -.108, .27), (.07, -.15, .285), (.07, -.15, .26), (.062, -.115, .27))[i], (0, .07, .05, 0)[i], 0, (0, .005, .19), nod=(.05, .22, -.05, -.16)[i]))
def priestess(m, p, still=None):
    P = still or slow(p, .05); up = P['hip'][2]
    if not still: P.update(lean=0, nod=.04); P['hands'] = [(-.05, -.105, up + .078), (.05, -.105, up + .078)]
    B = body(m, P, shape=PRIESTESS, tunic='toga', long=True, mantle='white', head='veil', hem='coral', belt='coral', skin='skin'); garland(m, B, P, 'leafA', 'coral', .048, .03)
    x, y, z = (B['left'] + B['right']) / 2; h = B['right']
    if still: h = B['right']; x, y, z = h
    def lamp(q): q.turn(x, y - .02, z, [(.016, 0), (.012, .02), (.04, .04), (.044, .056), (.03, .052)], 'gild', 10); q.ball(x, y - .02, z + .078, .018, 'fire', 2, 7)
    firm(m, z, lamp)
def priestess_stand(m, p): # she raises the flame, and the other hand shields it
    i = picture(p); priestess(m, p, stand(((-.03, -.11, .285), (-.06, -.105, .3), (-.11, -.07, .39), (-.06, -.1, .33))[i], ((.045, -.11, .27), (.06, -.115, .3), (.075, -.115, .35), (.06, -.115, .3))[i], (.02, 0, -.03, 0)[i], 0, (0, 0, .191), ((-.034, 0, 0), (.034, -.008, 0)), nod=(.16, .02, -.14, .04)[i]))

# ---- who comes to the door in the morning, and who works in the house ----
CLIENT = Build(hips=.029, chest=.057, reach=.013, jaw=.025, nose=.018, brow=.007, cut='waves', sleeve=.5)
NEIGHBOUR = Build(hips=.038, chest=.062, belly=.012, jaw=.024, nose=.013, brow=.009)
def client(m, p): # he has a petition, reads it over once more, and looks up at the door
    i = picture(p); P = stand(((-.045, -.1, .235), (-.05, -.12, .285), (-.05, -.12, .285), (-.045, -.1, .24))[i], ((.05, -.1, .235), (.05, -.12, .285), (.05, -.12, .285), (.05, -.1, .24))[i], (.05, .08, .08, .0)[i], (0, 0, 0, .15)[i], (0, .005, .189), ((-.036, .01, 0), (.038, -.012, 0)), nod=(.05, .34, .38, -.22)[i])
    B = body(m, P, shape=CLIENT, tunic='drab', hem='drabD', mantle='drabD', belt='bark', hair='hair', skin='skin'); a, b = B['left'], B['right']
    if i in (1, 2): m.add([a + Vector((.01, 0, -.03)), b + Vector((-.01, 0, -.03)), b + Vector((-.01, -.018, .045)), a + Vector((.01, -.018, .045))], [(0, 1, 2, 3)], 'cream2'); m.rod(a + Vector((.0, -.018, .047)), b + Vector((0, -.018, .047)), .012, None, 'cream2', 7)
    else: c = (a + b) / 2; m.rod(c + Vector((-.062, -.012, .004)), c + Vector((.062, -.012, .004)), .0175, None, 'cream2', 8); m.rod(c + Vector((-.007, -.012, .004)), c + Vector((.007, -.012, .004)), .0195, None, 'wine', 8)
def neighbour(m, p): # she brings eggs and figs from her own garden
    i = picture(p); z = (.225, .225, .24, .225)[i]; P = stand((-.058, -.112, z), (.058, -.112, z), (.0, -.03, .06, 0)[i], (0, .22, 0, -.15)[i], (0, 0, .19), ((-.036, 0, 0), (.036, -.008, 0)), nod=(.03, -.08, .3, 0)[i])
    B = body(m, P, shape=NEIGHBOUR, tunic='oliveL', long=True, mantle='drab', head='veil', hem='oliveA', belt='bark', skin='skinD', hair='hairG'); x, y, _ = (B['left'] + B['right']) / 2
    def gift(q):
        q.basket(x, y - .02, z - .055, 1.05, 'straw')
        for j in range(6): a = j * 1.05; q.ball(x + .032 * math.cos(a), y - .02 + .032 * math.sin(a), z + .04, .02, 'flowerW' if j % 3 else 'tyrian', 1.15, 7)
    firm(m, z, gift)

STEWARD = Build(hips=.031, chest=.06, rise=.009, jaw=.026, nose=.018, brow=.007, cut='bald')
KEEPER = Build(hips=.041, chest=.084, belly=.02, neck=.026, jaw=.034, nose=.017, brow=.005, cut='crop', sleeve=.42)
PLAYER = Build(hips=.028, chest=.055, rise=.01, neck=.017, jaw=.022, nose=.013, brow=.012, cut='waves', sleeve=.62)
def tablets(m, h, open=0): # two boards of wood with dark wax
    a = h + Vector((-.004, -.01, .012)); m.box(a.x - .034, a.y - .03, a.z, a.x + .034, a.y + .022, a.z + .012, 'woodL'); m.box(a.x - .026, a.y - .023, a.z + .012, a.x + .026, a.y + .015, a.z + .014, 'wax')
    m.add([(a.x - .034, a.y - .03, a.z + .008), (a.x + .034, a.y - .03, a.z + .008), (a.x + .034, a.y - .055, a.z + .062), (a.x - .034, a.y - .055, a.z + .062)], [(0, 1, 2, 3)], 'woodL')
def steward(m, p, still=None): # he keeps the accounts of the house
    P = still or walk(p, DRESS); up = P['hip'][2]
    if not still: P.update(lean=.03, nod=.06); P['hands'] = [(-.035, -.108, up + .07), (.088, P['hands'][1][1], up + .012)]
    B = body(m, P, shape=STEWARD, tunic='house', long=True, hem='toga', belt='leather', hair='hairG', skin='skin'); sash(m, P, STEWARD, 'toga', None, .034); tablets(m, B['left']); h = B['right']
    m.rod(h + Vector((0, .008, -.02)), h + Vector((0, -.018, .034)), .008, .004, 'gild', 6); at, *_ = frame(P); k = at(.06, -.035, .0); m.rod(k, k + Vector((0, 0, -.034)), .0125, .0105, 'gild', 6)
def steward_stand(m, p): # he looks at who is there, writes it down, and points the way
    i = picture(p); steward(m, p, stand((-.035, -.108, .262), ((.075, -.05, .22), (-.005, -.125, .3), (.01, -.12, .298), (.135, -.105, .315))[i], (0, .06, .06, 0)[i], (0, 0, 0, -.12)[i], (0, .004, .19), ((-.034, 0, 0), (.036, -.012, 0)), nod=(-.04, .32, .32, -.04)[i]))
def doorkeeper(m, p): # broad and calm, with a tall staff. He looks to both sides
    i = picture(p); P = stand((-.092, -.03, .195), (.125, -.055, (.3, .3, .305, .3)[i]), (-.03, -.03, 0, -.03)[i], (0, .3, 0, -.3)[i], (0, .004, .188), ((-.055, 0, 0), (.055, -.004, 0)), nod=(-.03, -.02, .08, -.02)[i])
    h = body(m, P, shape=KEEPER, tunic='house', hem='toga', belt='leather', hair='hair', beard=True, skin='skinL')['right']; at, *_ = frame(P)
    tool(m, (h.x, h.y - .012, 0), (h.x, h.y - .012, .47), .0135, 'woodD'); m.ball(h.x, h.y - .012, .478, .021, 'gild', .8, 8); m.rod((h.x, h.y - .012, 0), (h.x, h.y - .012, .022), .016, None, 'gild', 7)
    k = at(-.05, -.05, .01); m.rod(k, k + Vector((0, 0, -.045)), .013, .011, 'gild', 6)
def musician(m, p): # his right hand strokes the strings and the left one damps them, slowly
    i = picture(p); P = stand((-.062, -.108, (.31, .322, .31, .3)[i]), ((.022, -.118, .275), (-.005, -.125, .25), (.045, -.12, .24), (.06, -.105, .262))[i], (0, .02, .04, .01)[i], .12, (0, .004, .19), ((-.036, .008, 0), (.036, -.014, 0)), nod=(.05, .16, .2, -.06)[i], head_shift=.012)
    B = body(m, P, shape=PLAYER, tunic='marigold', long=True, hem='tyrian', belt='gild', hair='hairR', skin='skin'); garland(m, B, P, 'leafC')
    c = Vector((-.078, -.13, .25))
    def lyre(q): # the box, two horns that open upward, and a bar between them
        at = lambda x, z: c + Vector((x, 0, z)); q.rod(at(0, -.02) + Vector((0, .014, 0)), at(0, -.02) - Vector((0, .014, 0)), .05, .046, 'woodD', 12); q.rod(at(0, -.02) - Vector((0, .014, 0)), at(0, -.02) - Vector((0, .017, 0)), .036, None, 'cream2', 10)
        for s in (-1, 1): q.rod(at(s * .032, .005), at(s * .064, .07), .013, .012, 'woodD', 7); q.rod(at(s * .064, .07), at(s * .05, .145), .012, .009, 'woodD', 7)
        q.rod(at(-.072, .13), at(.072, .13), .0115, None, 'gild', 7); [q.rod(at(x * .8, -.01), at(x, .13), .0045, None, 'cream2', 4) for x in (-.022, 0, .022)]
    firm(m, c.z, lyre)

# ---- the litter: four people of the house in step, and the lady behind her curtains ----
BEARER = Build(hips=.034, chest=.071, neck=.022, jaw=.029, nose=.015, brow=.008, sleeve=.5)
BEARERS = (dict(skin='skinL', hair='hairR', cut='waves'), dict(skin='skinD', hair='hair', cut='crop'), dict(skin='skin', hair='hair', cut='curls'), dict(skin='skinL', hair='hairG', cut='bald'))
POLE, RAIL, ENDS = .105, .438, .5 # half the way between the poles, their height, and where the bearers go
def bearer(q, p, inside, cut, **look): # upright, one hand on the pole
    P = burden(walk(p, .07), p, .035, .22); up = P['hip'][2] - .19; P.update(nod=-.02, turn=0)
    P['hands'][0 if inside < 0 else 1] = (inside * .072, -.055, .352 + up); P['elbows'] = [(-1, -.4, -.8), (1, -.4, -.8)]
    body(q, P, shape=Build(**{**BEARER.__dict__, 'cut': cut}), tunic='house', hem='toga', belt='leather', **look)
def in_shade(m):
    """Who sits below the roof keeps her colours: the sun does not reach her, and the eye must find her."""
    for mt in [k for k in m.p if not k.startswith(('cheek_', 'nose_'))]:
        a, b, size, _ = S[mt]; dim = lambda c: '#' + bytes(round(v * .86) for v in bytes.fromhex(c[1:])).hex()
        S['in_' + mt] = (dim(a), dim(b), size, 'glow'); m.p['in_' + mt] = m.p.pop(mt)
def litter(m, p):
    sway = .004 * math.sin(2 * math.tau * p); z = RAIL + .004 * math.cos(2 * math.tau * p)
    for (x, y), look in zip(((-1, -1), (1, -1), (-1, 1), (1, 1)), BEARERS): put(m, lambda q: bearer(q, p, -x, **look), x * (POLE + .072), y * ENDS, k=1)
    for x in (-POLE, POLE): m.rod((x, -ENDS - .13, z), (x, ENDS + .13, z), .0155, None, 'woodD', 8); [m.ball(x, s * (ENDS + .135), z, .022, 'gild', 1, 8) for s in (-1, 1)]
    a, b, low, high = .125, .285, z - .15, z + .33; m.at(sway)
    m.box(-a, -b, low, a, b, low + .05, 'woodD'); m.box(-a - .006, -b - .006, low + .032, a + .006, b + .006, low + .052, 'gild'); m.box(-a + .012, -b + .012, low + .05, a - .012, b - .012, low + .085, 'coral')
    for x in (-a, a):
        for y in (-b, b): m.rod((x, y, low), (x, y, high), .013, None, 'gild', 7)
    def lying(q, _): # she sits against her cushion and looks out
        P = stand((-.05, -.1, .1), (.07, -.07, .09), -.06, 0, (0, .03, .012), ((-.02, -.15, .01), (.02, -.16, .01)), nod=.0); B = body(q, P, shape=LADY, tunic='toga', long=True, hem='gild', belt='gild', skin='skinL', actor='lady'); high_hair(q, B, P); sash(q, P, LADY, 'marigold', 'gild', .046); in_shade(q)
    put(m, mirrored(lying), 0, .01, low + .085, k=.86)
    for x in (-a, a): # curtains, drawn back from the middle and tied
        for s in (-1, 1):
            for j in range(6):
                y0, y1 = s * (b - j * .015), s * (b - (j + 1) * .015); tie = s * (b - .012 - j * .008); tie1 = s * (b - .012 - (j + 1) * .008); out = lambda k: x + math.copysign(.008 + .012 * (k % 2), x); paint = finish.shade('tyrian', (14, -22)[j % 2]); knot = low + .15
                m.add([(out(j), y0, high), (out(j + 1), y1, high), (out(j + 1), tie1, knot), (out(j), tie, knot), (out(j), tie - s * .004, low + .04), (out(j + 1), tie1 - s * .012, low + .04)], [(0, 1, 2, 3), (3, 2, 5, 4)], paint)
            m.rod((x, s * (b + .004), low + .15), (x, s * (b - .062), low + .15), .021, .018, 'gild', 7)
    for s in (-1, 1): # the ends are closed
        for j in range(6): x0 = -a + j * a / 3; m.add([(x0, s * (b + .006 * (j % 2)), high), (x0 + a / 3, s * (b + .006 * ((j + 1) % 2)), high), (x0 + a / 3, s * (b + .006 * ((j + 1) % 2)), low + .04), (x0, s * (b + .006 * (j % 2)), low + .04)], [(0, 1, 2, 3)], finish.shade('tyrian', (14, -22)[j % 2]))
    eave, top = [(-a - .035, -b - .035), (a + .035, -b - .035), (a + .035, b + .035), (-a - .035, b + .035)], [(0, -b * .55), (0, b * .55)]
    V = [(x, y, high) for x, y in eave] + [(x, y, high + .085) for x, y in top]; m.add(V, [(0, 1, 4), (2, 3, 5)], 'tyrian'); m.add(V, [(1, 2, 5, 4), (3, 0, 4, 5)], 'tyrianL')
    for i in range(4): (x0, y0), (x1, y1) = eave[i], eave[(i + 1) % 4]; m.rod((x0, y0, high), (x1, y1, high), .0165, None, 'gild', 7)
    m.rod((0, -b * .55, high + .088), (0, b * .55, high + .088), .013, None, 'gild', 7); [m.ball(0, s * b * .55, high + .09, .02, 'gild', 1, 8) for s in (-1, 1)]
    m.at()

FIGURES = {
    'senator': senator, 'senator_stand': senator_stand, 'elder': elder, 'elder_stand': elder_stand, 'diner': diner, 'diner_stand': diner_stand,
    'lady': lady, 'lady_stand': lady_stand, 'daughter': daughter, 'daughter_stand': daughter_stand, 'hoop': hoop, 'puppy': puppy,
    'priest': priest, 'priest_stand': priest_stand, 'priestess': priestess, 'priestess_stand': priestess_stand,
    'client': client, 'neighbour': neighbour, 'steward': steward, 'steward_stand': steward_stand, 'doorkeeper': doorkeeper, 'musician': musician,
}
FIGURES = {**{name: mirrored(draw) for name, draw in FIGURES.items()}, 'litter': litter}
FRAMES = {n: 4 for n in FIGURES if n.endswith('_stand') or n in ('puppy', 'client', 'neighbour', 'doorkeeper', 'musician')} # all others have the 8 pictures of a walk

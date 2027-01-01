"""People in and at the water, ships on the slip and at sea, the trade port, the gate inn and the works of the shore.
See docs/plan/34-traders-ports-and-the-water.md, and "The water, the port and the gate inn" in README.md.

The water lies at z = 0. A sheet below it cuts out all that is under water, so a man wades and a hull floats with the
same model that stands on the land. People are written as in people.py: a grip in the hand of somebody who stands `deep`
in the water is asked for with at_hand(). Thin light lines on the water are painted in the materials of water_lines.py."""
import math
from math import cos, pi, sin, tau
from mathutils import Vector

import people
import detail_fittings as detail
import kit
import water_lines
from kit import S
from roof_steps import family_of
from people import CAST, Build, body, burden, fishes, leg, person, put, walk
from sizes import FIGURE, TALL
import roof_families, works_roofs
from work import brace, chips, frame, two_hands

S.update({
    **{name: ('#'+colour, '#'+colour, 5, 'signal') for name, (_, colour, _) in water_lines.LINES.items()},
    'wtMussel': ('#3c4760', '#2b3347', 22, ''), 'wtCockle': ('#e6d6b6', '#c8b08a', 22, ''), 'wtCrab': ('#b5563a', '#8f3f2c', 15, ''),
    'wtNetC': ('#d8c69e', '#c4ae82', 9, ''), 'wtNetD': ('#a98f67', '#927a56', 9, ''), 'wtLead': ('#6f7985', '#525b66', 9, ''), 'wtCorkF': ('#c27c5e', '#aa6e54', 9, ''),
    'wtSaltW': ('#fbf5e4', '#efe9da', 12, ''), 'wtBrine': ('#b3d3cf', '#9cc4c4', 6, ''), 'wtGilded': ('#d9ab43', '#b98a2c', 8, ''), 'wtPitch': ('#352b27', '#2a2220', 9, ''), 'wtDye': ('#326ead', '#214476', 8, ''), 'wtSauceV': ('#6b3a28', '#54291d', 9, ''),
})
CAST.update({role: shape for role, shape in (
    ('wade', Build(hips=.037, chest=.058, jaw=.022, brow=.012, cut='knot', sleeve=.3)),
    ('rake_wade', Build(hips=.03, chest=.07, reach=.012, jaw=.03, sleeve=.2)),
    ('feel_wade', Build(hips=.028, chest=.06, jaw=.026, cut='curls', sleeve=.16)),
    ('oyster_wade', Build(hips=.034, chest=.069, belly=.02, nose=.018, cut='bald', sleeve=.24)),
    ('castnet', Build(hips=.027, chest=.074, neck=.022, jaw=.029, cut='waves', sleeve=.14)),
    ('angler', Build(hips=.036, chest=.062, belly=.03, reach=.016, nose=.02, cut='bald', sleeve=.5)),
    ('hauler', Build(hips=.034, chest=.079, neck=.024, jaw=.033, cut='crest', sleeve=.16)),
    ('panrake', Build(hips=.027, chest=.064, reach=.014, jaw=.026, sleeve=.18)),
    ('saucestir', Build(hips=.036, chest=.072, belly=.025, jaw=.031, cut='fringe', sleeve=.25)),
    ('shipwright', Build(hips=.033, chest=.08, neck=.024, jaw=.034, cut='fringe', sleeve=.18)),
    ('sawyer', Build(hips=.027, chest=.068, rise=.008, jaw=.027, cut='waves', sleeve=.2)),
    ('pedlar', Build(hips=.028, chest=.056, reach=.02, nose=.021, cut='crest', sleeve=.6)),
)})


# ---------- the water ----------
def sea(m, r=.9, x=0, y=0): # the sheet lies a hair below the water, so that the shade still falls on the water
    m.add([(x - r, y - r, -.002), (x + r, y - r, -.002), (x + r, y + r, -.002), (x - r, y + r, -.002)], [(0, 1, 2, 3)], 'hold')
def arc(m, x, y, r, a, b, w=.011, paint='waterCalm', z=.002, sq=1):
    n = max(2, round((b - a) * r / .05)); P = lambda t, q: (x + q * cos(t), y + q * sq * sin(t), z)
    for i in range(n): s, t = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; m.add([P(s, r - w / 2), P(t, r - w / 2), P(t, r + w / 2), P(s, r + w / 2)], [(0, 1, 2, 3)], paint)
def spot(m, x, y, r, paint='waterDeep', z=.001, sq=1): m.add([(x + r * cos(k * tau / 12), y + r * sq * sin(k * tau / 12), z) for k in range(12)], [tuple(range(12))], paint)
def rings(m, x, y, r, p, wide=.055): # two broken rings that go out from whatever stands in the water, and never hurry
    p %= 1; spot(m, x, y, r * .92)
    for k, (gap, w) in enumerate(((.55, .013), (1.25, .009))):
        q = r + wide * (k + p); turn = 1.9 * k + .5
        for s in range(2 + k): a = turn + s * tau / (2 + k); arc(m, x, y, q, a, a + tau / (2 + k) - gap * (.7 + .5 * p), w, 'waterCalm')
def drops(m, x, y, z, i, n=4): # water runs off what was lifted
    for k in range(n): f = ((k * 5 + i * 3) % 7) / 7; m.rod((x + .03 * cos(k * 2.4), y + .03 * sin(k * 2.4), z * f + .012), (x + .03 * cos(k * 2.4), y + .03 * sin(k * 2.4), z * f), .0055, .004, 'waterWhite', 4)
at_hand = lambda v, deep=0: Vector((v[0], v[1], (v[2] + deep) / TALL))
def wader(m, deep, pose, short=.158, x=0, y=0, rot=0, **look):
    """Somebody who stands `deep` in the water with the skirt pulled up under the belt. Returns the hands in the outer model."""
    out = {}
    def draw(q):
        q.actor = look.get('actor') or getattr(m, 'actor', None)
        out.update(body(q, pose, **look)); shape = CAST.get(q.actor, people.DEFAULT_BUILD); hip = Vector(pose['hip']); turn = pose.get('turn', 0)
        right, ahead = Vector((cos(turn), sin(turn), 0)), Vector((sin(turn), -cos(turn), 0)); cloth = {look.get('tunic', 'white'), look.get('hem')}
        parts = [q.p[k][0] for k in q.p if k.split('_')[0] in cloth]; low = min((v[2] for V in parts for v in V), default=0); top = max(short + .02, hip.z - .012)
        if low < short: # the cloth ends above the knee
            for V in parts: V[:] = [(a, b, short + (c - low) * (top - short) / (top - low)) if c < top else (a, b, c) for a, b, c in V]
        for side, foot, roll in zip((-1, 1), pose['feet'], pose.get('pitch', (0, 0))):
            start = hip + right * (side * shape.hips); knee, _ = leg(start, foot, roll, ahead, right * side); q.rod(start, knee, .031, .0235, look.get('skin', 'skin'), 8)
        a = hip + ahead * .046; q.ball(a.x + right.x * .02, a.y + right.y * .02, hip.z + .004, .026, look.get('tunic', 'white'), .75, 7) # the tucked end
    put(m, draw, x, y, -deep, rot, 1); c, s = cos(rot), sin(rot)
    return {k: Vector((x + out[k].x * c - out[k].y * s, y + out[k].x * s + out[k].y * c, out[k].z * TALL - deep)) for k in ('left', 'right', 'head')}
def shells(m, x, y, z, k=1, paint='wtMussel'): # a heap in a basket: dark mussels, some pale cockles, sometimes a crab
    for i in range(11): a, q = i * 2.4, .013 * k * i ** .62; m.ball(x + q * cos(a), y + q * sin(a), z + .012 * k * (1 - i / 14), .0155 * k, 'wtCockle' if i % 4 == 3 else paint, .7, 6)


# ---------- people in the water ----------
WADES = dict(tunic='yellow', skin='skin', hair='hair', belt='wine', hem='cream', head='bun')
def wade(m, p): # she gathers mussels. The basket rides on her hip
    sea(m); deep = .078; pose = walk(p, .06); z = pose['hip'][2]; sway = .012 * cos(tau * p); pose['hip'] = (sway, 0, z)
    pose.update(lean=.11, nod=.2, hands=[(-.128 + sway, -.062, z + .046), (.104, -.03 + .5 * pose['hands'][1][1], z + .02)], elbows=[(-1, .5, -.4), (1, .5, -.5)])
    wader(m, deep, pose, **WADES); rings(m, 0, 0, .085, p * 2)
    x, y, h = -.118 + sway, .012, z * TALL - deep - .012; m.basket(x, y, h, 1.12); shells(m, x, y, h + .088, 1.25)

RAKER = dict(tunic='wine', skin='skinL', belt='leather', hem='ochre', head='hat')
def rake_wade(m, p): # reaches out, draws the rake over the bed four times, and lifts it with what it found
    sea(m, 1.2); deep = .085; i = frame(p); foot, high, lean = (((0, -.5, -.1), (.05, -.05, .3), .52), ((0, -.42, -.1), (.05, -.02, .31), .4), ((0, -.33, -.1), (.05, .005, .325), .24), ((0, -.24, -.1), (.05, .02, .34), .08), ((-.02, -.31, .075), (.06, -.0, .245), .2), ((-.03, -.45, .06), (.06, -.05, .27), .42))[i]
    A, B = Vector(high), Vector(foot); top = A + (A - B).normalized() * .1; low = A.lerp(B, .36)
    wader(m, deep, brace(at_hand(low, deep), at_hand(A, deep), lean, -.12, nod=.42 * lean + .16, width=.055), **RAKER)
    m.rod(top, B, .0125, None, 'woodL', 6); side = Vector((1, 0, 0)); e = B
    for s in (-1, 1): m.rod(e + side * s * .085, e - side * s * .01, .013, None, 'wood', 6)
    for k in range(6): a = e + side * (-.078 + k * .031); m.rod(a, a + Vector((0, .012, -.045)), .0065, .005, 'iron', 4)
    if i in (4, 5): shells(m, e.x, e.y + .02, e.z + .012, 1.3); drops(m, e.x, e.y, e.z - .03, i, 6); [m.rod(e + side * s * .07, e + Vector((s * .05, .07, -.012)), .006, None, 'wtNetC', 4) for s in (-1, 0, 1)]
    rings(m, 0, .01, .09, .15 + p)
    t = (.0 - B.z) / (A.z - B.z) if B.z < 0 else 0; w = B.lerp(A, t); rings(m, w.x, w.y, .024 if B.z < 0 else .06, p * 2 % 1, .04)

FEELER = dict(tunic='cream', skin='skinD', hair='hair', belt='red', hem='red')
def feel_wade(m, p): # looks nowhere, for the hand sees
    sea(m); deep = .105; i = frame(p, 4); a = (0, .5, 1, .4)[i]
    hand = [(.05, -.19, -.07), (.085, -.21, -.07), (.03, -.225, -.07), (.0, -.215, .075)][i]
    pose = dict(hip=(.008 * a, .062, .152), lean=(1.12, 1.18, 1.12, .86)[i], turn=(.05, .14, -.04, -.14)[i], nod=(.42, .3, .42, .62)[i], feet=((-.058, -.03, 0), (.058, .075, 0)), hands=[at_hand((-.135, -.105, .062), deep), at_hand(hand, deep)], elbows=[(-1, .4, .2), (1, .3, .3)])
    H = wader(m, deep, pose, short=.128, **FEELER); rings(m, 0, .03, .1, p)
    m.basket(-.165, -.15, -.012, 1.12); shells(m, -.165, -.15, .075, 1.25); rings(m, -.165, -.15, .085, .5 + p, .035)
    if i < 3: rings(m, .055, -.165, .026, p, .035)
    else: h = H['right']; m.rod(h + Vector((-.02, -.016, .004)), h + Vector((.02, -.02, .008)), .02, .014, 'wtCrab', 7); [m.rod(h + Vector((s * .014, -.02, .01)), h + Vector((s * .045, -.05, .028)), .008, .005, 'wtCrab', 5) for s in (-1, 1)]; drops(m, h.x, h.y, h.z, 1, 3)

TENDER = dict(tunic='green', skin='skinL', hair='hairG', belt='woodD', hem='cream', beard=True, head='cap')
def stake(m, x, y, high=.3, twigs=0, old=False, seed=0): # a stake of the oyster bed. Bundles of twigs hang on it, and the young oysters hang on the twigs
    m.rod((x, y, -.02), (x + .006, y, high), .017, .013, 'wet' if old else 'woodD', 6); m.rod((x + .006, y, high), (x + .006, y, high + .006), .013, None, 'cut', 6); m.cyl(x, y, 0, .035, .019, None, 'slime', 7)
    t = high * .56
    for k in range(twigs): # tied in the middle, so that the brushwood spreads above and below
        a = k * 2.4 + seed; w = (.075 if twigs < 8 else .115) * (.75 + .25 * (k % 3)); c, d = cos(a), sin(a); m.rod((x + .014 * c, y + .014 * d, t), (x + w * c, y + w * d, .004), .009, .012, ('cane', 'woodL', 'bark')[k % 3], 5); e = (x + w * .8 * c, y + w * .8 * d, t + high * (.3 + .1 * (k % 2))); m.rod((x + .014 * c, y + .014 * d, t), e, .0085, .005, ('woodL', 'cane', 'bark')[k % 3], 5); m.rod(tuple((Vector((x, y, t)) + Vector(e)) / 2), (e[0] + .03 * d, e[1] - .03 * c, e[2] - .02), .006, .004, 'cane', 4)
        if old: m.ball(x + w * .72 * c, y + w * .72 * d, t * .4 + .02 * (k % 3), .024, 'wtCockle' if k % 2 else 'wtSaltW', .6, 6); m.ball(x + w * .4 * cos(a + .7), y + w * .4 * sin(a + .7), t * .75, .02, 'wtCockle', .7, 5)
    if twigs: m.cyl(x, y, t - .014, t + .014, .024, None, 'rope', 7)
def oyster_wade(m, p): # binds a fresh bundle of twigs to a stake
    sea(m); deep = .085; i = frame(p, 4); a = tau * p; stake(m, 0, -.235, .34, 6)
    l, r = Vector((-.035 - .012 * cos(a), -.2, .2 + .02 * sin(a))), Vector((.04 + .03 * cos(a), -.2 - .03 * sin(a), .215 - .02 * sin(a)))
    H = wader(m, deep, brace(at_hand(l, deep), at_hand(r, deep), .36 + .05 * sin(a), .08 * cos(a), nod=.5, width=.055), **TENDER); rings(m, 0, .01, .09, p); rings(m, 0, -.235, .04, .5 + p, .04)
    m.rod(H['right'], (.012, -.24, .212), .007, None, 'rope', 4); m.rod(H['right'], H['right'] + Vector((.03, .02, -.07)), .006, None, 'rope', 4)
    for k in range(5): m.rod((.17 + .012 * k, -.13, .008 + .012 * (k % 2)), (.12 + .012 * k, .1, .016 + .012 * (k % 2)), .009, .006, 'cane', 5) # the next one floats beside him
    m.cyl(.155, -.02, .0, .04, .03, None, 'rope', 7)


# ---------- people at the water ----------
THROWER = dict(tunic='white', skin='skin', hair='hair', belt='blue', hem='blue')
def round_net(m, c, r, tilt, wave=0, rows=3, n=10, drop=0): # threads from the middle to lead weights at the rim
    c = Vector(c); up = Vector((0, sin(tilt), cos(tilt))); u = Vector((1, 0, 0)); v = up.cross(u); P = lambda a, q: c + (u * cos(a) + v * sin(a)) * (r * q) + up * (.016 * wave * sin(a * 3) * q) - Vector((0, 0, drop * q * q))
    for k in range(n):
        a, b = k * tau / n, (k + 1) * tau / n; m.rod(P(a, .1 if k % 2 else .4), P(a, 1), .0045, None, 'waterCord', 3)
        for j in range(1, rows + 1): q = j / rows; m.rod(P(a, q), P(b, q), .0052 if j < rows else .0075, None, 'waterCord', 3)
        m.ball(*P(a, 1), .0125, 'wtLead', 1, 5)
def bunch(m, a, b, wide=.05): # the net gathered in the hand, with its weights below
    a, b = Vector(a), Vector(b); m.rod(a, b, .014, wide, 'wtNetC', 9); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u)
    for k in range(6): q = k * tau / 6; e = (u * cos(q) + w * sin(q)) * wide; m.rod(a, b + e, .006, None, 'wtNetD', 4); m.ball(*(b + e), .0125, 'wtLead', 1, 5)
def castnet(m, p): # gathers it, turns away, swings, lets go; it falls as a ring and he feels the cord
    sea(m, 1.4); deep = .045; i = frame(p)
    left, right, lean, turn = (((-.05, -.13, .26), (.07, -.11, .2), .22, .1), ((.05, -.07, .3), (.15, .06, .2), .1, .85), ((-.02, -.15, .34), (.14, -.08, .28), .12, .3), ((-.09, -.14, .39), (.09, -.15, .37), .3, -.12), ((-.03, -.15, .26), (.05, -.14, .3), .36, 0), ((-.03, -.13, .2), (.045, -.09, .27), .3, .1))[i]
    H = wader(m, deep, brace(at_hand(left, deep), at_hand(right, deep), lean, turn, width=.07, nod=.12 + .3 * (i > 3)), short=.145, **THROWER); rings(m, 0, 0, .1, p); R = H['right']
    cord = lambda a, b, sag=.05: detail.line(m, [Vector(a).lerp(Vector(b), t / 6) - Vector((0, 0, sag * sin(pi * t / 6))) for t in range(7)], .0055, 'rope')
    if i == 0: bunch(m, R, R + Vector((.01, -.03, -.17)), .055); cord(H['left'], R, .06)
    if i == 1: bunch(m, R, R + Vector((.075, .075, -.12)), .07); cord(H['left'], R, .05)
    if i == 2: round_net(m, R + Vector((.05, -.13, .0)), .15, .75, 1.6, 2, 9, .05); m.rod(R, R + Vector((.03, -.09, 0)), .012, .03, 'wtNetC', 7); cord(H['left'], R + Vector((.02, -.06, 0)), .06)
    if i == 3: round_net(m, (0, -.5, .36), .29, .3, 1, 3, 10, .07); cord(H['left'], (0, -.49, .37), .02)
    if i == 4:
        round_net(m, (0, -.62, .05), .3, 0, 0, 3, 10, .046); cord(H['left'], (0, -.62, .05), .05); arc(m, 0, -.62, .335, 0, tau, .016, 'waterWhite')
        for k in range(9): a = k * tau / 9; m.rod((.32 * cos(a), -.62 + .32 * sin(a), 0), (.345 * cos(a), -.62 + .345 * sin(a), .035 + .018 * (k % 3)), .008, .003, 'waterWhite', 4)
    if i == 5: cord(R, (0, -.5, .0), .015); arc(m, 0, -.6, .2, .3, 2.6, .012); arc(m, 0, -.6, .2, 3.4, 5.6, .012); arc(m, 0, -.6, .4, .9, 2.3, .01); arc(m, 0, -.6, .4, 3.9, 5.1, .01); spot(m, 0, -.5, .035)
def angler(m, p): # he does not mind if nothing bites
    i = frame(p, 4); dip = (0, .012, .0, -.03)[i]; m.box(-.075, .02, 0, .075, .14, .125, 'woodL'); [m.box(-.078, .018, z, .078, .142, z + .012, 'wood') for z in (.03, .085)]
    H = {}
    def sits(q): H.update(body(q, dict(hip=(0, .07, .128), lean=(.16, .2, .16, .3)[i], nod=.22, feet=((-.045, -.085, 0), (.05, -.06, 0)), hands=[(-.02, -.1, .19), (.03, -.075, .185)]), tunic='blue', skin='skinL', hair='hairG', beard=True, head='hat', belt='leather', hem='cream'))
    put(m, sits, k=1); a = Vector((H['right'].x, H['right'].y, H['right'].z * TALL)); b = Vector((H['left'].x, H['left'].y, H['left'].z * TALL)); d = (b - a).normalized(); d = Vector((-.02, -.86, .5 + dip)).normalized(); low = a - d * .08; tip = a + d * .56; mid = a.lerp(tip, .55) + Vector((0, 0, .014))
    m.rod(low, mid, .0105, .008, 'cane', 6); m.rod(mid, tip, .008, .005, 'cane', 5); f = Vector((tip.x, tip.y - .05, .012 + min(0, dip) * .4)); m.rod(tip, f, .0045, None, 'waterCord', 4); m.ball(*f, .016, 'flower', 1.3, 7); rings(m, f.x, f.y, .024, p, .035)
    m.basket(.15, .06, 0, .95); fishes(m, .15, .06, .083, .85, 3)
HAULERS = (dict(tunic='red', skin='skinD', belt='leather', hem='cream'), dict(tunic='blue', skin='skinL', hair='hairR', belt='ochre', hem='white', head='cap', actor='sawyer'))
def haulnet(m, p): # two on one rope. They lean back together, then step the hands along it
    i = frame(p); pull = (.1, .55, 1, 1, .55, .1)[i]; low = Vector((0, -.98, .015)); y0 = -.2; rope = lambda y: Vector((0, y, .015 + (y + .98) / .78 * .235 if y < y0 else .25 + (y - y0) * .02)); shift = (0, 0, 0, 0, .05, .06)[i]
    for k, look in enumerate(HAULERS):
        y = -.06 + k * .36; x = (.052, -.052)[k]; lean = .16 - .62 * pull; back = .075 * pull
        a, b = rope(y - .17 + back - shift), rope(y - .09 + back - shift * .2); q = lambda v: (v.x - x, v.y - y, v.z / TALL)
        L, R = (a, b) if k == 0 else (b, a)
        pose = dict(hip=(0, .03 + .075 * pull, .178 - .034 * pull), lean=lean, nod=.1 - .2 * pull, feet=((-.045, -.11, 0), (.05, .045, 0)), hands=[q(L), q(R)], flare=.02)
        put(m, lambda q_, pose=pose, look=look: body(q_, pose, **{'actor': 'hauler', **look}), x, y, 0, 0, 1)
    pts = [low, rope(-.5), rope(y0), rope(.12), Vector((.01, .48, .14 + .03 * pull)), Vector((.03, .56, .012)), Vector((-.09, .6, .01)), Vector((-.03, .68, .01)), Vector((.08, .62, .012))]; detail.line(m, pts, .0125, 'rope')
    for k in range(3): m.ball(low.x + .015 * k * (-1) ** k, low.y + .1 * k, .02 + .028 * k, .021, 'wtCorkF', .9, 7)
def panrake(m, p): # draws the salt into a ridge
    i = frame(p); y, lean = ((-.5, .5), (-.42, .4), (-.34, .27), (-.26, .12), (-.3, .14), (-.44, .36))[i]; up = .03 * (i > 3); foot = Vector((0, y, .015 + up)); high = Vector((.05, -.03 + .05 * (.5 - lean), .33)); low = high.lerp(foot, .36)
    put(m, lambda q: body(q, brace(at_hand(low), at_hand(high), lean, -.12, nod=.4 * lean + .14, width=.066), tunic='red', skin='skin', head='hat', belt='cream', hem='cream'), k=1)
    m.rod(high + (high - foot).normalized() * .11, foot, .0125, None, 'woodL', 6); m.box(-.105, y - .012, up, .105, y + .012, .058 + up, 'cut')
    if i < 4: n = 2 + i; [m.ball(-.08 + .16 * k / n, y + .03 + .008 * (k % 2), .004, .026 + .005 * i, 'wtSaltW', .75, 7) for k in range(n + 1)]
    m.turn(-.0, -.13, 0, [(.085, 0), (.045, .035), (.004, .06)], 'wtSaltW', 9)
def saucestir(m, p): # he stirs and breathes the other way
    a = tau * p; foot = Vector((.045 * cos(a), -.27 + .03 * sin(a), .02)); high = Vector((-.02 * cos(a), -.115, .37)); low = high.lerp(foot, .42)
    put(m, lambda q: body(q, brace(at_hand(low), at_hand(high), .12, .62, width=.066, nod=-.2, head_shift=.03), tunic='cream', skin='skin', belt='wine', apron='leather', hem='wine'), k=1)
    m.rod(high + (high - foot).normalized() * .06, foot, .013, None, 'woodL', 6)



# ---------- hulls: one shape for the stocks and for the sea ----------
S.update({
    'wtFreshA': ('#d0a873', '#be955f', 13, ''), 'wtFreshB': ('#c39a5e', '#ad8450', 13, ''), 'wtFreshC': ('#dfbf8c', '#cfa971', 13, ''), 'wtFreshS': ('#7a5836', '#69492c', 9, ''), 'wtHullIn': ('#a37c50', '#8a663f', 13, ''),
    'wtOldA': ('#94704a', '#7a5a3a', 13, ''), 'wtOldB': ('#b08a5b', '#936e46', 13, ''), 'wtOldC': ('#755637', '#5e442b', 13, ''), 'wtOldS': ('#40291e', '#33211a', 9, ''), 'wtPitchL': ('#4a3d37', '#3a302b', 11, ''), 'wtWale': ('#5a3c29', '#46301f', 12, ''), 'wtStrakeR': ('#8f4839', '#7a3b30', 9, ''),
    'wtSailB': ('#e2d0a8', '#d0bb90', 9, ''), 'wtSailP': ('#c39a68', '#ab8353', 9, ''), 'wtSailQ': ('#a5704f', '#8f5d40', 9, ''), 'wtSailS': ('#cbb58a', '#b9a175', 9, ''),
})
class Hull:
    """The bow looks to -y. low, bow and stern = the height of the edge amidships and how far it rises. blunt = the breadth left at both ends."""
    def __init__(h, long, wide, low, bow, stern, planks, round=.62, blunt=0, fore=.3, aft=.24, water=.6): h.long, h.wide, h.low, h.bow, h.stern, h.planks, h.round, h.blunt, h.fore, h.aft, h.water = long, wide, low, bow, stern, planks, round, blunt, fore, aft, water; h.z = 0
    def y(h, t): return (t - .5) * h.long
    def edge(h, t): return h.low + h.bow * max(0, 1 - t / .5) ** 2.3 + h.stern * max(0, (t - .5) / .5) ** 2.3
    def keel(h, t): return h.edge(t) * (max(0, 1 - t / h.fore) ** 2.6 + max(0, (t - 1 + h.aft) / h.aft) ** 2.6)
    def half(h, t): q = 1 - max(0, 1 - t / .44) ** 2.5 if t < .5 else 1 - max(0, (t - .6) / .4) ** 2.9; return h.wide * (h.blunt + (1 - h.blunt) * q)
    def at(h, t, u, side=1, out=0): k = h.keel(t); w = h.half(t); return (side * max(0, w * sin(u * pi / 2) ** h.round + (out if w > .012 else 0)), h.y(t), h.z + k + (h.edge(t) - k) * (1 - cos(u * pi / 2)))
    def run(h, m, u, r, paint, a=0, b=1, out=0, n=22, sides=(-1, 1), corners=6): # a timber that follows the planks
        for s in sides: detail_line(m, [h.at(a + (b - a) * i / n, u, s, out) for i in range(n + 1)], r, paint, corners)
def detail_line(m, points, r, paint, n=6):
    for a, b in zip(points, points[1:]): (Vector(b) - Vector(a)).length > 1e-5 and m.rod(a, b, r, None, paint, n)
FRESH, OLD = ('wtFreshA', 'wtFreshB', 'wtFreshC', 'wtFreshS'), ('wtOldA', 'wtOldB', 'wtOldC', 'wtOldS')
def skin(m, h, top=None, tone=FRESH, black=None, n=26, a=0, b=1, inner='wtHullIn'):
    """Plank beside plank from the keel up. top = so many planks stand already; black = up to this part of the side there is pitch."""
    k = h.planks; top = k if top is None else top
    for s in (-1, 1):
        for j in range(top):
            u, v = j / k, (j + 1) / k; dark = black is not None and v <= black + .02
            for i in range(n):
                t, w = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; butt = (i + j * 5) // 9; paint = ('wtPitch', 'wtPitchL', 'wtPitch')[(butt + j) % 3] if dark else tone[(butt * 2 + j * 3 + (s > 0)) % 3]
                m.add([h.at(t, u, s), h.at(w, u, s), h.at(w, v, s), h.at(t, v, s)], [(0, 1, 2, 3)], paint)
                if inner and h.half(t) > .02: m.add([h.at(t, u, s, -.014), h.at(w, u, s, -.014), h.at(w, v, s, -.014), h.at(t, v, s, -.014)], [(0, 1, 2, 3)], inner)
            if j and inner: h.run(m, u, .004, 'wtOldC', a, b, -.016, n, (s,), 4)
            if j: h.run(m, u, .0042, 'dark' if dark else tone[3], a, b, .001, n, (s,), 4)
        if top: h.run(m, top / k, .0115, tone[2] if top < k else 'wtWale', a, b, -.004, n, (s,))
    if h.blunt: # a flat board closes both ends
        for t in (a, b): m.add([h.at(t, u, s) for s in (-1, 1) for u in ((1, .5, 0) if s < 0 else (0, .5, 1))], [(0, 1, 2, 3, 4, 5)], tone[0])
def spine(m, h, paint='wtFreshB', thick=.024, over=(.05, .07)): # keel, stem and stern in one line
    P = [Vector((0, h.y(t), h.z + h.keel(t) - .012)) for t in [i / 30 for i in range(31)]]; [m.rod(a, b, thick, None, paint, 4) for a, b in zip(P, P[1:])]
    for q, r, d in ((P[0], P[1], over[0]), (P[-1], P[-2], over[1])): e = q + (q - r).normalized() * d + Vector((0, 0, d * .5)); m.rod(q, e, thick, thick * .8, paint, 4); m.rod(e, e + (e - q).normalized() * .006, thick * .7, None, 'cut', 4)
def frames(m, h, places, paint='cut', over=.02, top=1): # ribs, bent into the shell
    for t in places:
        for s in (-1, 1): detail_line(m, [h.at(t, u, s, -.022) for u in (0, .2, .4, .6, .8, top)] + [tuple(Vector(h.at(t, top, s, -.02)) + Vector((0, 0, over)))], .0125, paint, 5)
def deck(m, h, a, b, z, paint=('wtOldB', 'wtOldA'), n=9): # boards from side to side, seen from above
    for i in range(n):
        t, w = a + (b - a) * i / n, a + (b - a) * (i + .93) / n; e = lambda t: max(.004, h.half(t) * .985 - .012); q = lambda t: h.z + z + .1 * (h.edge(t) - h.low); m.add([(-e(t), h.y(t), q(t)), (e(t), h.y(t), q(t)), (e(w), h.y(w), q(w)), (-e(w), h.y(w), q(w))], [(0, 1, 2, 3)], paint[(i * 3) % len(paint)])
    m.add([(-e(a), h.y(a), q(a) - .012), (e(a), h.y(a), q(a) - .012), (e(b), h.y(b), q(b) - .012), (-e(b), h.y(b), q(b) - .012)], [(0, 1, 2, 3)], 'dark')
BOAT = Hull(1.08, .15, .13, .09, .075, 4, .6, 0, .3, .26, .75)
FLAT = Hull(1.66, .245, .14, .08, .085, 4, .34, .42, .24, .2, .5)
COAST = Hull(1.92, .275, .25, .2, .25, 6, .6, 0, .32, .26, .66)
GRAIN = Hull(2.8, .42, .43, .23, .33, 8, .56, 0, .27, .22, .6)
KIND = {'boat': BOAT, 'barge': FLAT, 'coaster': COAST, 'grain': GRAIN}
STEPS = {'boat': ('keel', 'high', 'black'), 'barge': ('keel', 'high', 'ribs', 'black'), 'coaster': ('keel', 'low', 'high', 'ribs', 'black')}
def stocks(m, kind, step, slide=0): # what lies on the slip: the keel, then the skin, then the bones, then the pitch
    h = KIND[kind]; h.z = .115; n = h.planks; big = kind == 'coaster'
    if not slide:
        for y in [-.34 * h.long + i * .68 * h.long / (4 if big else 3) for i in range(5 if big else 4)]: m.box(-.1, y - .03, 0, .1, y + .03, .048, 'woodD'); m.box(-.07, y - .026, .048, .07, y + .026, .088, 'wood')
    if kind != 'barge': spine(m, h, 'wtFreshB' if step != 'black' else 'wtWale', .03 if big else .02 if kind == 'boat' else .024)
    if kind == 'barge' and step == 'keel': # her floor is laid flat, before she has sides
        for i in range(5): x = (-2 + i) * .078; m.box(x - .036, -.5, .1, x + .036, .52, .122, FRESH[i * 2 % 3])
    if step == 'keel' and big: # the scarf of the keel, and a line stretched from stem to stern
        m.box(-.032, .02, .085, .032, .2, .125, 'wtFreshC'); detail_line(m, [(0, h.y(0) - .05, h.edge(0) + .13), (0, 0, h.edge(0) + .1), (0, h.y(1) + .05, h.edge(1) + .15)], .0045, 'white', 4)
        for t in (0, 1): [m.rod((s * .16, h.y(t) * .93, 0), (0, h.y(t) * .985, h.z + h.edge(t) * .78), .012, None, 'woodL', 6) for s in (-1, 1)]
    top = {'keel': 0, 'low': n // 2 - (0 if big else 1), 'high': n, 'ribs': n, 'black': n}[step]
    if top: skin(m, h, top, black=h.water if step == 'black' else None)
    if step == 'low': # clamps hold the last plank until its pegs are in
        for t in (.3, .46, .62, .74): [m.rod(tuple(Vector(h.at(t, top / n, s, d)) - Vector((0, 0, .035))), tuple(Vector(h.at(t, top / n, s, d)) + Vector((0, 0, .055))), .0105, None, 'woodD', 5) for s in (-1, 1) for d in (-.014, .014)]
    if step in ('ribs', 'black') and kind != 'boat': frames(m, h, [.16 + i * .062 for i in range(12)] if big else [.14 + i * .09 for i in range(9)], 'wtFreshC', .03 if step == 'ribs' and big else .004)
    if step == 'black' and kind == 'boat': frames(m, h, (.26, .42, .58, .72), 'wtFreshC', 0); [m.box(-h.half(t) * .95, h.y(t) - .022, h.z + h.edge(t) - .035, h.half(t) * .95, h.y(t) + .022, h.z + h.edge(t) - .02, 'wtFreshC') for t in (.36, .6)]
    if step == 'ribs' and big: [m.box(-h.half(t) * .97, h.y(t) - .014, h.z + h.edge(t) - .06, h.half(t) * .97, h.y(t) + .014, h.z + h.edge(t) - .036, 'wtFreshB') for t in (.26, .36, .64, .74)]; deck(m, h, .78, .93, .2, FRESH, 5)
    if step == 'black' and big: deck(m, h, .08, .32, .2, FRESH, 9); deck(m, h, .66, .94, .2, FRESH, 10); m.box(-.075, h.y(.47) - .05, h.z + .16, .075, h.y(.47) + .05, h.z + .2, 'wtFreshB'); h.run(m, .83, .015, 'wtWale', .02, .98, .003)
    if step == 'black' and kind == 'barge': deck(m, h, .02, .14, .12, FRESH, 4); deck(m, h, .86, .98, .12, FRESH, 4)
    if step != 'keel' and not slide: # shores
        for t in ((.24, .42, .6, .78) if big else (.3, .68)): [m.rod((s * (h.half(t) + (.17 if big else .1)), h.y(t), 0), h.at(t, .5 if step == 'low' else .74, s, .008), .0125, None, 'woodL', 6) for s in (-1, 1)]


# ---------- afloat ----------
def lap(m, h, p, moves=True, deep=0, wake=True): # white water at the bow, broken lines along the side, and a wake that opens
    wet = lambda t: h.half(t) * sin(math.acos(max(0, min(1, 1 - (deep - h.keel(t)) / max(.02, h.edge(t) - h.keel(t)))))) ** h.round; T = [i / 20 for i in range(21) if h.keel(i / 20) < deep]; a, b = T[0], T[-1]
    for s in (-1, 1):
        P = [(s * (wet(t) + .008), h.y(t)) for t in T]
        for i, (q, r) in enumerate(zip(P, P[1:])):
            on = (i + round(p * 4)) % 4
            if on < (3 if moves else 2): m.add([(q[0], q[1], .002), (r[0], r[1], .002), (r[0] + s * .017, r[1], .002), (q[0] + s * .017, q[1], .002)], [(0, 1, 2, 3)], 'waterWhite' if moves and i < 4 and on else 'waterCalm')
        if moves:
            x, y = P[0]
            for k in range(3): d = .05 + .07 * k + .07 * p; detail_strip(m, [(s * (.02 + d * .55), y + d * .5 - .05), (s * (.05 + d * .95), y + d * 1.5 - .02)], .012 - .002 * k, 'waterWhite' if k == 0 else 'waterCalm')
            x, y = P[-1]; w = h.wide * .55
            for k in range(6 if wake else 2): d = .06 + k * .1 + .1 * p; detail_strip(m, [(s * (w * .5 + d * .3), y + d), (s * (w * .5 + d * .3 + .016), y + d + .055)], .013, 'waterWhite' if k < 1 else 'waterCalm')
    if moves and wake: [arc(m, .05 * (-1) ** k, P[-1][1] + .1 + .11 * k + .11 * p, .05, .5, 2.6, .01) for k in range(4)]
def detail_strip(m, points, w, paint, z=.002):
    for (a, b), (c, d) in zip(points, points[1:]): v = Vector((c - a, d - b, 0)).normalized(); u = Vector((-v.y, v.x, 0)) * w / 2; m.add([(a + u.x, b + u.y, z), (a - u.x, b - u.y, z), (c - u.x, d - u.y, z), (c + u.x, d + u.y, z)], [(0, 1, 2, 3)], paint)
def rudders(m, h, t=.86, high=.3, big=1, turn=0): # a broad oar on each quarter, and the bar between
    for s in (-1, 1): x, y, z = h.at(t, .96, s, .02); a = Vector((s * .07 * big, y - .1 * big, z + high * .5)); b = Vector((x + s * .025, y + .015, z)); d = (b - a).normalized(); e = b + d * .2 * big; m.rod(a, e, .012 * big, None, 'woodL', 6); u = Vector((0, 1, .25)).normalized() * .042 * big; f = e + d * .15 * big; m.add([e - u * .6, e + u, f + u, f - u * .6], [(0, 1, 2, 3)], 'wtOldB'); m.add([e - u * .6 + Vector((s * .01, 0, 0)), e + u + Vector((s * .01, 0, 0)), f + u + Vector((s * .01, 0, 0)), f - u * .6 + Vector((s * .01, 0, 0))], [(3, 2, 1, 0)], 'wtOldA'); detail.lash(m, b.x, b.y, b.z, .02)
def cloth(m, c, wide, high, belly, brace_=0, patches=(), i=0, stained=True, n=12, k=8, narrow=0):
    """A square sail before the mast at c, the middle of the yard. brace_ = how far the yard is turned; patches = cells with another cloth."""
    ca, sa = cos(brace_), sin(brace_); c = Vector(c)
    def P(u, v): x = (u - .5) * wide * (1 - narrow * v); y = -belly * sin(pi * u) ** .65 * sin(pi * (.1 + .78 * v)) - .012; lift = .05 * high * v * (4 * (u - .5) ** 2 - 1) * -1; return c + Vector((x * ca - y * sa, x * sa + y * ca, -.02 - high * v + lift * .8))
    for a in range(n):
        for b in range(k):
            paint = patches[(a, b)] if (a, b) in patches else 'wtSailB' if (a // 2) % 2 else 'sail'
            if b == k - 1 and stained and (a, b) not in patches: paint = 'wtSailS'
            m.add([P(a / n, b / k), P((a + 1) / n, b / k), P((a + 1) / n, (b + 1) / k), P(a / n, (b + 1) / k)], [(0, 1, 2, 3)], paint)
    for a in range(0, n + 1, 2): detail_line(m, [P(a / n, b / k) + Vector((sa * .004, -ca * .004, 0)) for b in range(k + 1)], .0055 if a not in (0, n) else .009, 'wtSailS' if a not in (0, n) else 'rope', 4)
    for b in (3, 6): detail_line(m, [P(a / n, b / k) + Vector((sa * .003, -ca * .003, 0)) for a in range(n + 1)], .0045, 'wtSailS', 4)
    detail_line(m, [P(a / n, 1) for a in range(n + 1)], .0085, 'rope', 4); w = Vector((ca, sa, 0)) * (wide / 2 + .045); m.rod(c - w, c + w, .017, .014, 'woodL', 7); [m.rod(c + w * q - Vector((ca, sa, 0)) * .012, c + w * q + Vector((ca, sa, 0)) * .012, .023, None, 'rope', 7) for q in (-.7, -.25, .25, .7)]
    return P
def furled(m, c, wide, brace_=0, loose=0, paint='sail'): # bound to the yard in uneven bags
    ca, sa = cos(brace_), sin(brace_); d = Vector((ca, sa, 0)); c = Vector(c); m.rod(c - d * (wide / 2 + .045), c + d * (wide / 2 + .045), .017, .014, 'woodL', 7); n = max(3, round(wide / .2))
    for k in range(n):
        a = c + d * wide * (k / n - .5); sag = (.045, .06, .038, .055)[k % 4] + loose * (k == n - 1)
        for j in range(5): u, v = j / 5, (j + 1) / 5; q = lambda t: a + d * (wide / n * t) - Vector((0, 0, .022 + sag * sin(pi * t))); m.rod(q(u), q(v), .02 + .02 * sin(pi * u), .02 + .02 * sin(pi * v), paint if k % 3 else 'wtSailB', 8)
        m.rod(a - Vector((0, 0, .05)), a + Vector((0, 0, .02)), .013, None, 'rope', 6)
def line_to(m, a, b, sag=0, r=.005): a, b = Vector(a), Vector(b); detail_line(m, [a.lerp(b, i / 6) - Vector((0, 0, sag * sin(pi * i / 6))) for i in range(7)] if sag else [a, b], r, 'waterRope', 4)
def mate(m, pose, x, y, z, rot=0, **look): put(m, lambda q: body(q, pose, **look), x, y, z, rot, 1)
def standing(hl=(-.085, .0, .19), hr=(.085, .0, .19), lean=.05, turn=0, nod=.05): return dict(hip=(0, .01, .186), lean=lean, turn=turn, nod=nod, feet=((-.045, -.03, 0), (.045, .04, 0)), hands=[hl, hr])

PATCH = {(2, 5): 'wtSailP', (3, 5): 'wtSailP', (2, 6): 'wtSailP', (8, 2): 'wtSailQ', (9, 2): 'wtSailQ', (7, 6): 'wtSailB', (8, 6): 'wtSailP'}
def coaster(m, p, full=False, rig='sail'):
    """One mast, one square sail, five people and a cat that nobody counts. Tar below, bare oak above. rig: sail, moored, bare."""
    sea(m, 2.4); n = 2 if rig == 'moored' else 4; i = frame(p, n); h = COAST; deep = .15 if full else .085; h.z = -deep + (.004 * (-1) ** i if rig == 'moored' else .006 * sin(tau * p)); moving = rig == 'sail'
    spine(m, h, 'wtWale', .026, (.06, .13)); skin(m, h, None, OLD, h.water, n=24); h.run(m, .83, .0155, 'wtWale', .02, .98, .003); h.run(m, 1, .014, 'wtOldC', 0, 1, 0)
    deck(m, h, .06, .33, .2); deck(m, h, .64, .95, .2); frames(m, h, (.36, .42, .48, .54, .6), 'wtOldB', 0); lap(m, h, p if moving else p * .5, moving, deep, rig != 'bare')
    if rig != 'bare':
        z = h.z + (.12 if full else .06)
        for r in range(4 if full else 3): [m.jar(-.17 + c * .085, h.y(.39) + r * .1 - .06, z, 1.12, ('clay', 'samian', 'clay', 'clay')[(r + c) % 4]) for c in range(5)]
        if full: [m.sack(x, h.y(.6) + y, z + .02, 1.1, 'sack') for x, y in ((-.15, 0), (-.03, .01), (.1, 0), (-.09, -.09), (.04, -.09))]; m.box(-.17, h.y(.72), h.z + .21, -.03, h.y(.79), h.z + .3, 'cream2'); m.box(-.171, h.y(.72) + .03, h.z + .205, -.029, h.y(.72) + .045, h.z + .302, 'rope'); [m.jar(-.12 + c * .08, h.y(.22) + .06 * (c % 2), h.z + .215, 1.1, 'clay') for c in range(4)]
        else: m.sack(.12, h.y(.58), z, 1.1, 'sack')
    detail.coil(m, .07, h.y(.17), h.z + .225, .055); m.basket(-.08, h.y(.13), h.z + .23, .9)
    # an awning of old sail behind the mast, where they cook and sleep
    if rig != 'bare':
        a, b, z = h.y(.7), h.y(.83), h.z + .24; [m.rod((s * .17, y, z), (s * .17, y, z + .17), .009, None, 'woodD', 5) for s in (-1, 1) for y in (a, b)]; m.rod((0, a - .02, z + .25), (0, b + .02, z + .25), .01, None, 'woodL', 5); [m.add([(s * .2, a - .02, z + .15), (s * .2, b + .02, z + .15), (0, b + .02, z + .255), (0, a - .02, z + .255)], [(0, 1, 2, 3)], 'wtSailS' if s < 0 else 'wtSailP') for s in (-1, 1)]
    T = h.z + 1.42; y = h.y(.46); m.rod((0, y, h.z + .05), (0, y, T), .026, .015, 'wood', 8); [m.cyl(0, y, h.z + z, h.z + z + .03, .029, None, 'rope', 8) for z in (.42, .7)]; m.rod((0, y, T), (0, y, T + .05), .007, None, 'woodD', 4); m.add([(0, y, T + .055), (.0, y - .13, T + .035 + .012 * (i % 2)), (0, y, T + .01)], [(0, 1, 2)], 'flower')
    turn = -.24
    if rig == 'sail':
        P = cloth(m, (0, y - .02, T - .12), 1.02, .74, .2 + .018 * (i % 2), turn, PATCH, i); [line_to(m, P(u, 1), (s * .24, h.y(.7), h.z + .3)) for u, s in ((0, -1), (1, 1))]; [line_to(m, P(u, 0), (s * .1, h.y(.93), h.z + .45), .03) for u, s in ((0, -1), (1, 1))]
    elif rig == 'moored': furled(m, (0, y - .02, T - .16), .98, turn, .06)
    else: # the sail goes up for the first time
        furled(m, (0, y - .05, h.z + .66), .98, .1, .16)
        for x in (-.3, 0, .3): line_to(m, (x, y - .05, h.z + .68), (0, y, T - .03))
    for s in (-1, 1): [line_to(m, (0, y, T - .03), h.at(t, .97, s)) for t in (.53, .63)]
    line_to(m, (0, y, T - .02), (0, h.y(0) - .02, h.z + h.edge(0) + .05)); line_to(m, (0, y, T - .02), (0, h.y(.98), h.z + h.edge(1)))
    rudders(m, h, .86)
    m.rod(h.at(.1, .95, -1, .03), tuple(Vector(h.at(.1, .4, -1, .05))), .011, None, 'woodD', 6); d = Vector(h.at(.1, .5, -1, .05)); m.rod(d + Vector((0, -.07, .01)), d + Vector((0, .07, .01)), .014, None, 'wtLead', 6) # the anchor with its bar of lead
    for t in (.3, .5, .72): a = h.at(t, .97, 1, .012); m.rod(a, tuple(Vector(a) - Vector((-.012, 0, .1))), .01, .022, 'rope', 6) # fenders of old rope
    q = h.z + .235; t = Vector((0, h.y(.86) - .1, q + .15 + .15)); z = at_hand(t - Vector((0, 0, q)))[2]
    if rig != 'bare': mate(m, standing((-.075, -.07, .25), (.075, -.07, .25), .12), 0, h.y(.885), q, 0, tunic='blue', skin='skinD', beard=True, hair='hairG', belt='leather', hem='cream', actor='ship')
    if moving: mate(m, standing((-.06, .02, .19), (.055, -.09, .4), .02, -.3, -.08), .02, h.y(.17), h.z + .23, 0, tunic='wine', skin='skin', head='cap', belt='ochre', hem='ochre', actor='deckhand')
    if rig == 'moored': mate(m, brace((-.05, -.11, .2), (.05, -.12, .2), .5 + .08 * i, 0, nod=.4), .13, h.y(.25), h.z + .23, -1.4, tunic='yellow', skin='skinD', head='cap', belt='leather', hem='wine', actor='deckhand'); m.jar(.03, h.y(.25), h.z + .25 + .02 * i, 1.1, 'clay')
    if rig == 'bare':
        for k, (x, w) in enumerate(((-.06, .2), (.07, .26))): mate(m, brace((-.02, -.1, .37), (.02, -.09, .3), .02 + .1 * k, 0, nod=-.25), x, h.y(.3) - .05 + .13 * k, h.z + .22, pi, tunic=('red', 'cream')[k], skin=('skinD', 'skinL')[k], belt='woodD', head=('cap', None)[k], hem='ochre', actor=('hauler', 'sawyer')[k])

def goose(m, h, k=1): # the neck of a goose that looks back over the wake: it stands on ships that carry the bread of Rome
    y, z = h.y(1) + .02, h.z + h.edge(1) + .02; P = [(0, y - .04, z - .04), (0, y + .06 * k, z + .07 * k), (0, y + .075 * k, z + .19 * k), (0, y + .02 * k, z + .29 * k), (0, y - .06 * k, z + .32 * k), (0, y - .115 * k, z + .27 * k)]; r = (.05, .044, .036, .031, .03, .032)
    for a, b, q, w in zip(P, P[1:], r, r[1:]): m.rod(a, b, q * k, w * k, 'wtGilded', 8); m.ball(*b, w * k, 'wtGilded', 1, 8)
    m.rod(P[-1], (0, P[-1][1] - .06 * k, P[-1][2] - .035 * k), .022 * k, .007 * k, 'wtSailQ', 6); m.ball(.024 * k, P[-1][1], P[-1][2] + .008, .008, 'dark', 1, 5); m.ball(-.024 * k, P[-1][1], P[-1][2] + .008, .008, 'dark', 1, 5)
BIGPATCH = {(3, 6): 'wtSailP', (4, 6): 'wtSailP', (3, 7): 'wtSailP', (10, 3): 'wtSailQ', (11, 3): 'wtSailQ', (9, 7): 'wtSailP', (6, 2): 'wtSailS', (7, 2): 'wtSailS'}
def grainship(m, p, anchor=False):
    """A tower beside the coaster. Two sails, a house on the deck and four hundred tons of somebody else's bread."""
    sea(m, 3); n = 2 if anchor else 4; i = frame(p, n); h = GRAIN; deep = .2; h.z = -deep + (.004 * (-1) ** i if anchor else .006 * sin(tau * p))
    spine(m, h, 'wtWale', .036, (.08, .06)); skin(m, h, None, OLD, h.water, n=28); h.run(m, .72, .021, 'wtWale', .01, .99, .004); h.run(m, .86, .021, 'wtWale', .01, .99, .004); h.run(m, .93, .013, 'wtStrakeR', .02, .98, .001); h.run(m, 1, .018, 'wtOldC')
    deck(m, h, .05, .97, .36, ('wtOldB', 'wtOldA', 'wtOldB', 'wtOldC'), 30); lap(m, h, p if not anchor else p * .5, not anchor, deep)
    D = h.z + .37; rail = lambda a, b, s: ([m.rod(h.at(t, 1, s, -.01), tuple(Vector(h.at(t, 1, s, -.01)) + Vector((0, 0, .075))), .009, None, 'woodD', 5) for t in [a + (b - a) * j / 8 for j in range(9)]], detail_line(m, [tuple(Vector(h.at(a + (b - a) * j / 8, 1, s, -.01)) + Vector((0, 0, .078))) for j in range(9)], .01, 'wtOldC'))
    for s in (-1, 1): rail(.68, .97, s); rail(.03, .24, s)
    for y in (.33, .56): m.box(-.15, h.y(y) - .1, D, .15, h.y(y) + .1, D + .045, 'wtOldC'); [m.box(-.14 + .056 * k, h.y(y) - .09, D + .045, -.09 + .056 * k, h.y(y) + .09, D + .055, ('wtOldB', 'wtOldA')[k % 2]) for k in range(5)]
    [m.sack(x, h.y(.33) + y, D + .05, 1.15, 'sack') for x, y in ((-.08, -.04), (.04, -.05), (-.03, .05), (.09, .04))]; [m.sack(x, h.y(.62) + y, D, 1.15, ('sack', 'cream2')[k % 2]) for k, (x, y) in enumerate(((.22, 0), (.23, .1), (.24, -.1)))]; detail.coil(m, -.2, h.y(.62), D, .07); [m.jar(-.25, h.y(.5) + .09 * k, D, 1.2, 'clay') for k in range(3)]
    # the house at the stern: boards, two windows and a roof of tiles
    a, b, w, z = h.y(.73), h.y(.87), .21, D; top = z + .3; m.box(-w, a, z, w, b, top, 'wtOldB'); R = (-w, a, w, b); [m.on(R, q, u - .035, u + .035, z + .13, z + .22, 0, .006, 'dark') for q, u in (('l', .1), ('l', .28), ('r', .1), ('r', .28))]; m.on(R, 'f', .14, .28, z, z + .22, 0, .008, 'dark'); [m.on(R, q, 0, w * 2 if q in 'fb' else b - a, z + e, z + e + .012, .001, .007, 'wtOldC') for q in 'frbl' for e in (.07, .16, .25)]
    for s in (-1, 1):
        for k in range(8): y0, y1 = a - .035 + (b - a + .07) * k / 8, a - .035 + (b - a + .07) * (k + .86) / 8; m.add([(s * (w + .04), y0, top - .015), (s * (w + .04), y1, top - .015), (0, y1, top + .1), (0, y0, top + .1)], [(0, 1, 2, 3)], 'tileUmberRoll' if k % 3 else 'tileUmberWorn'); m.rod((s * (w + .04), y1, top - .01), (0, y1, top + .105), .012, None, 'tileUmberCap', 6)
        for y in (a, b): m.add([(-w, y, top), (w, y, top), (0, y, top + .085)], [(0, 1, 2)], 'wtOldA')
    m.rod((0, a - .04, top + .108), (0, b + .04, top + .108), .02, None, 'tileUmberCap', 7)
    y = h.y(.46); T = h.z + 2.1; m.rod((0, y, D), (0, y, T), .042, .022, 'wood', 9); [m.cyl(0, y, D + z, D + z + .035, .045, None, 'rope', 9) for z in (.3, .62, .94)]; m.cyl(0, y, T - .1, T - .02, .045, .05, 'woodD', 8)
    f0, f1 = Vector((0, h.y(.13), D)), Vector((0, h.y(.13) - .34, D + .82)); m.rod(f0, f1, .025, .015, 'wood', 7); F = f0.lerp(f1, .93); turn = -.2
    if anchor: furled(m, (0, y - .035, T - .28), 1.5, turn, .05); furled(m, tuple(F), .56, -.1, .02, 'wtSailS')
    else:
        P = cloth(m, (0, y - .035, T - .26), 1.5, 1.1, .26 + .02 * (i % 2), turn, BIGPATCH, i, True, 14, 9); [line_to(m, P(u, 1), (s * .36, h.y(.7), D + .12), 0, .006) for u, s in ((0, -1), (1, 1))]; cloth(m, tuple(F), .56, .42, .1 + .01 * (i % 2), -.1, {(2, 3): 'wtSailP', (3, 3): 'wtSailP'}, i, True, 6, 5)
        for s in (-1, 1): e = Vector((s * .72 * cos(turn), y - .04 + s * .72 * sin(turn), T - .24)); m.add([e, Vector((0, y - .03, T + .02)), Vector((0, y - .06, T - .24))], [(0, 1, 2)], 'wtSailQ')
    m.rod((0, y, T), (0, y, T + .09), .009, None, 'woodD', 5); m.add([(0, y, T + .09), (.03, y - .2, T + .06 + .02 * (i % 2)), (0, y, T + .03)], [(0, 1, 2)], 'flower')
    for s in (-1, 1): [line_to(m, (0, y, T - .08), h.at(t, 1, s), 0, .006) for t in (.52, .63)]
    line_to(m, (0, y, T - .06), tuple(f1), 0, .006); line_to(m, tuple(f1), (0, h.y(0) - .05, h.z + h.edge(0) + .05), 0, .006); line_to(m, (0, y, T - .06), (0, h.y(.98), h.z + h.edge(1) + .05), 0, .006)
    rudders(m, h, .88, .4, 1.5); goose(m, h, .88)
    if anchor: a = Vector(h.at(.04, .9, -1, .02)); line_to(m, a, (a.x - .1, a.y - .3, 0), .02, .008); rings(m, a.x - .1, a.y - .3, .02, p * .5, .04)
    else: d = Vector(h.at(.1, .8, -1, .06)); m.rod(d + Vector((0, 0, .1)), d - Vector((0, 0, .1)), .014, None, 'woodD', 6); m.rod(d + Vector((0, -.1, .06)), d + Vector((0, .1, .06)), .019, None, 'wtLead', 6)
    mate(m, standing((-.075, -.07, .25), (.075, -.07, .25), .1), 0, h.y(.93), D + .04, 0, tunic='white', skin='skinD', beard=True, hair='hairG', belt='wine', hem='wine', actor='ship')
    mate(m, standing((-.06, .02, .19), (.06, -.1, .38), .02, -.3, -.08), .06, h.y(.17), D + .02, 0, tunic='yellow', skin='skinL', head='cap', belt='leather', hem='red', actor='deckhand'); mate(m, standing(lean=.02, turn=.6), .2, h.y(.45), D, 1.1, tunic='red', skin='skinD', belt='ochre', hem='cream', actor='sawyer')
    if anchor: mate(m, brace((-.05, -.11, .19), (.05, -.12, .19), .55 + .06 * i, 0, nod=.4), -.06, h.y(.28), D, pi, tunic='blue', skin='skin', head='cap', belt='leather', hem='white', actor='hauler')

# ---------- on the slip and on the road ----------
WRIGHT = dict(tunic='ochre', skin='skinD', belt='leather', hem='wine', head='cap', actor='shipwright')
def adze(m, p): # stands over a rib and trims it towards himself
    i = frame(p); g, d, lean = (((0, -.13, .22), (0, -.75, .62), .24), ((0, -.1, .31), (0, -.2, .98), .1), ((0, -.09, .33), (0, .12, .99), .04), ((0, -.14, .27), (0, -.86, .5), .3), ((0, -.115, .165), (0, -.86, -.5), .6), ((0, -.11, .175), (0, -.9, -.4), .55))[i]; l, r, g, d = two_hands(g, d)
    m.at(0, -.27, 0, .35); m.box(-.24, -.035, .045, .24, .035, .11, 'cut'); m.box(-.2, -.036, .108, -.02, .036, .113, 'woodL'); [m.rod((x, -.07, .022), (x, .07, .022), .023, None, 'bark', 7) for x in (-.16, .17)]; m.at()
    [m.ball(.16 * cos(k * 2.4) * (k % 5 + 1) / 5, -.24 + .1 * sin(k * 2.4), .004, .011, 'cut', .5, 4) for k in range(9)]
    put(m, lambda q: body(q, brace(at_hand(Vector(l)), at_hand(Vector(r)), lean, .06, width=.078), **WRIGHT), k=1)
    e = g + d * .15; m.rod(g - d * .07, e, .0135, None, 'woodL', 6); w = d.cross(Vector((1, 0, 0))).normalized(); w = -w if w.z > 0 else w; m.rod(e - w * .02, e + w * .025, .022, None, 'iron', 7); f = Vector((1, 0, 0)) * .032; t = e + w * .085 - d * .015; m.add([e + w * .02 - f * .6, e + w * .02 + f * .6, t + f, t - f], [(0, 1, 2, 3)], 'iron'); m.rod(t - f, t + f, .009, None, 'steel', 5); chips(m, 0, -.25, .12, 'cut', i in (4, 5))
def pegs(m, p): # drives an oak peg into the side of the hull, which is a picture of its own .27 before him
    i = frame(p); h, lean = (((.1, -.1, .32), .08), ((.13, -.03, .36), -.04), ((.12, -.07, .35), .05), ((.055, -.165, .3), .3), ((.055, -.16, .3), .28), ((.085, -.13, .31), .16))[i]; peg = Vector((.01, -.2, .285))
    put(m, lambda q: body(q, brace(at_hand((-.035, -.165, .27)), at_hand(h), lean, .16 - .1 * (i in (3, 4)), nod=.1), tunic='blue', skin='skin', belt='woodD', hem='cream', hair='hairR', apron='leather', actor='sawyer'), k=1)
    m.rod(peg + Vector((0, .03, 0)), peg + Vector((0, -.06, 0)), .011, None, 'cut', 6); h = Vector(h); d = Vector((-.08, -.5, .75)).normalized() if i not in (3, 4) else Vector((-.3, -.1, .8)).normalized(); e = h + d * .085; m.rod(h - d * .03, e, .012, None, 'woodL', 6); s = Vector((0, 1, .1)).normalized() * .05; m.rod(e - s, e + s, .035, None, 'wood', 8); m.rod(e - s * 1.05, e - s * .8, .036, None, 'cut', 8)
def tarbrush(m, p): # a long brush, a small pot, and black hands for a week
    i = frame(p, 4); z = (.12, .26, .38, .26)[i]; lean = (.34, .16, .04, .16)[i]; high = Vector((.05, -.115, .19 + z * .3)); tip = Vector((.02, -.3, z))
    put(m, lambda q: body(q, brace(at_hand((-.115, -.05, .17)), at_hand(high), lean, .14, nod=.2 - z * .9), tunic='sack', skin='skinL', belt='rope', hem='wtPitch', hair='hair', actor='hauler', apron='wtPitch'), k=1)
    d = (tip - high).normalized(); m.rod(high - d * .07, tip, .0115, None, 'woodL', 6); m.rod(tip - d * .02, tip + d * .055, .018, .03, 'wtPitch', 8)
    m.turn(-.12, -.055, .055, [(.03, 0), (.048, .03), (.046, .07), (.04, .07)], 'wtPitch', 10); detail.line(m, [(-.12 + .04 * cos(pi * k / 6), -.055, .125 + .05 * sin(pi * k / 6)) for k in range(7)], .006, 'iron')
PIT = .43 # how high the top of the log lies
def pit(m): # a hole in the ground, a long log over it, and the cut so far
    m.box(-.21, -.44, .001, .21, .44, .004, 'soilD'); m.box(-.18, -.4, .004, .18, .4, .006, 'dark')
    for y in (-.4, .4): m.box(-.2, y - .03, PIT - .16, .2, y + .03, PIT - .11, 'woodD'); [m.rod((x, y, 0), (x * .6, y, PIT - .15), .022, None, 'woodD', 6) for x in (-.27, .27)]
    m.box(-.05, -.6, PIT - .11, .05, .58, PIT, 'bark'); m.box(-.046, -.604, PIT - .105, .046, .584, PIT + .004, 'cut'); m.box(-.006, -.04, PIT, .006, .585, PIT + .006, 'dark')
    for k in range(7): m.ball(.13 * (-1) ** k + .02 * (k % 3), -.3 + .09 * k, .008, .024, 'cut', .5, 6)
def sawpair(m, p): # one stands on the log and one in the pit: the sheet hides what is below the ground
    c = cos(tau * p); sea(m, 1.3); pit(m); top = PIT; z = .045 * c; y = -.06; up, low = Vector((0, y - .012, top + .235 + z)), Vector((0, y + .02, .15 + z))
    m.add([(0, y - .035, top + .2 + z), (0, y + .035, top + .2 + z), (0, y + .025, .12 + z), (0, y - .02, .12 + z)], [(0, 1, 2, 3)], 'steel'); m.rod(up + Vector((-.075, 0, 0)), up + Vector((.075, 0, 0)), .012, None, 'woodL', 6); m.rod(up, up - Vector((0, 0, .06)), .01, None, 'woodD', 5); m.rod(low + Vector((-.07, 0, -.02)), low + Vector((.07, 0, -.02)), .012, None, 'woodL', 6)
    H = [at_hand(up + Vector((s * .055, .0, 0)) - Vector((0, .125, top))) for s in (-1, 1)]
    put(m, lambda q: body(q, brace(H[0], H[1], .3 - .2 * c, 0, nod=.45, width=.03), tunic='wine', skin='skin', belt='leather', hem='ochre', head='cap', actor='sawyer'), 0, .125, top, 0, 1)
    base = -.31; J = [at_hand((s * .05, -(y - .03 + .24), .13 + z - base)) for s in (-1, 1)]
    put(m, lambda q: body(q, dict(hip=(0, .02, .185), lean=.02 - .06 * c, nod=-.2, feet=((-.05, -.03, 0), (.05, .05, 0)), hands=J), tunic='white', skin='skinD', belt='wine', head='cap', actor='shipwright'), 0, -.24, base, pi, 1)
PULLERS = (dict(tunic='green', skin='skin', hair='hairR', belt='leather', hem='cream', actor='hauler'), dict(tunic='cream', skin='skinL', belt='wine', hem='wine', head='cap', actor='sawyer'), dict(tunic='red', skin='skinD', belt='ochre', hem='ochre', actor='hauler'))
def launchpull(m, p, who=0): # leans into the rope over the shoulder. One of thirty
    pose = walk(p, .07, scale=1.6); burden(pose, p, .62, 1); z = pose['hip'][2]; pose['hands'] = [(-.02, -.2, z + .06), (.035, -.13, z + .09)]; pose['nod'] = .3; G = {}
    put(m, lambda q: G.update(body(q, pose, **PULLERS[who])), k=1); a, b = (Vector((G[k].x, G[k].y, G[k].z * TALL)) for k in ('left', 'right')); s = Vector((G['head'].x + .045, G['head'].y + .075, G['head'].z * TALL - .075)); detail.line(m, [a + Vector((-.01, -.05, -.04)), a, b, s, Vector((.05, .28, .2)), Vector((.03, .62, .13))], .0125, 'rope')

def pedlar(m, p): # his whole shop on his back, higher than his head
    G = {}; put(m, lambda q: G.update(person(q, p, arms='tool', load=(.16, .7), tunic='green', skin='skinL', head='hat', hair='hairG', beard=True, belt='leather', hem='ochre', actor='pedlar')), k=1); s = G['shift']; bob = (walk(p)['hip'][2] - .19) * TALL + s.z
    def pack(x0, y0, z0, x1, y1, z1, mt): m.box(x0 + s.x, y0 + s.y, z0 + bob, x1 + s.x, y1 + s.y, z1 + bob, mt)
    pack(-.085, .085, .27, .085, .185, .5, 'wood'); pack(-.09, .186, .3, .09, .19, .31, 'woodD'); pack(-.09, .186, .4, .09, .19, .41, 'woodD'); pack(-.088, .08, .5, .088, .19, .512, 'woodL')
    for k, (x, c) in enumerate(((-.05, 'wtDye'), (0, 'yellow'), (.05, 'wine'))): m.rod((x + s.x, .09 + s.y, .54 + bob), (x + s.x, .19 + s.y, .54 + bob), .028, None, c, 8)
    m.rod((-.09 + s.x, .14 + s.y, .56 + bob), (.09 + s.x, .14 + s.y, .56 + bob), .007, None, 'rope', 5); sway = .014 * sin(tau * p * 2)
    m.rod((.095 + s.x, .15 + s.y + sway, .4 + bob), (.105 + s.x, .15 + s.y + sway, .4 + bob), .042, None, 'copper', 10); m.rod((.1 + s.x, .15 + s.y, .49 + bob), (.1 + s.x, .15 + s.y + sway, .4 + bob), .006, None, 'rope', 4); m.ball(-.1 + s.x, .13 + s.y - sway, .37 + bob, .03, 'verdigris', 1.3, 8); m.rod((-.1 + s.x, .13 + s.y, .48 + bob), (-.1 + s.x, .13 + s.y - sway, .39 + bob), .006, None, 'rope', 4)
    [m.rod((x, .19 + s.y, .3 + bob), (x + .3 * sway, .2 + s.y, .2 + bob), .009, .006, c, 5) for x, c in ((-.05, 'flower'), (-.02, 'white'), (.02, 'wtDye'), (.05, 'yellow'))]
    h = Vector((G['right'].x, G['right'].y, G['right'].z * TALL)); m.rod((h.x, h.y - .02, .012), h, .0105, None, 'woodL', 6); m.rod(h, (h.x + .006, h.y + .012, .47), .0105, None, 'woodL', 6)
def salt_basket(m, p): # it is heavier than it looks, and it finds every scratch
    G = {}; put(m, lambda q: G.update(person(q, p, arms='left', load=(.24, .95), tunic='blue', skin='skin', hair='hairR', belt='woodD', hem='cream', head='white', actor='panrake')), k=1)
    h = Vector((G['left'].x, G['left'].y, G['left'].z * TALL)); x, y, z = h.x - .035, h.y + .045, h.z - .05; m.basket(x, y, z, 1.35); m.turn(x, y, z + .1, [(.082, 0), (.06, .035), (.028, .062), (.004, .072)], 'wtSaltW', 10); [m.ball(x + .06 * cos(a), y + .06 * sin(a), z + .108, .016, 'wtCrust', .7, 5) for a in (.4, 2.3, 4.1)]
def amphora_porter(m, p): # a jar of fish sauce, with its weight painted on the neck. He holds it away from his nose
    G = {}; put(m, lambda q: G.update(person(q, p, arms='left', load=(.27, 1), tunic='wine', skin='skinL', hair='hairG', belt='leather', hem='ochre', actor='sawyer')), k=1)
    h = Vector((G['left'].x, G['left'].y, G['left'].z * TALL)); x, y, z = h.x - .045, h.y + .03, h.z - .15
    m.turn(x, y, z, [(.008, 0), (.018, .05), (.047, .11), (.056, .2), (.05, .27), (.024, .315), (.022, .36), (.03, .368)], 'clay', 11); m.turn(x, y, z + .2, [(.0575, 0), (.0535, .045)], 'wtBoardW', 11); m.cyl(x, y, z + .365, z + .385, .024, None, 'wtPitch', 8); [m.rod((x, y + d * .05, z + .27), (x, y + d * .022, z + .345), .0085, None, 'clay', 5) for d in (-1, 1)]
def clerk(m, p): # he writes down who came, and what the scale said
    i = frame(p, 2); G = {}
    put(m, lambda q: G.update(body(q, standing((-.045, -.115, .235), (.035 - .02 * i, -.12, .262 - .012 * i), .1, .06, .42), tunic='white', mantle='wtDye', long=True, skin='skinL', hair='hairG', hem='wine', belt='wine', actor='angler')), k=1)
    h = Vector((G['left'].x, G['left'].y, G['left'].z * TALL)); m.add([(h.x - .035, h.y - .01, h.z - .02), (h.x + .09, h.y - .01, h.z - .02), (h.x + .09, h.y - .075, h.z + .035), (h.x - .035, h.y - .075, h.z + .035)], [(0, 1, 2, 3)], 'wood'); m.add([(h.x - .025, h.y - .018, h.z - .008), (h.x + .08, h.y - .018, h.z - .008), (h.x + .08, h.y - .068, h.z + .035), (h.x - .025, h.y - .068, h.z + .035)], [(0, 1, 2, 3)], 'wine')
    q = Vector((G['right'].x, G['right'].y, G['right'].z * TALL)); m.rod(q + Vector((.008, .012, .05)), q + Vector((-.012, -.018, -.02)), .0065, .004, 'bronzeL', 5)
def mulepack(m, p, man=None): # two tall baskets and what still fits between them
    from animals import MULE, lead, quadruped
    at = -.12; put(m, quadruped, y=at, k=MULE.height, stock=MULE, p=p, moves=True, coat='bark' if man else 'fur', dark='furL', blanket='wine' if man else 'ochre'); z = .3 + .006 * cos(tau * 2 * p); y = at + .155
    m.box(-.1, y - .13, z + .085, .1, y + .13, z + .115, 'woodD')
    for s in (-1, 1):
        m.turn(s * .165, y, z - .13, [(.06, 0), (.088, .2), (.076, .2), (.07, .17)], 'cane', 10); [m.cyl(s * .165, y, z - .13 + h, z - .118 + h, r, None, 'woodL', 10) for h, r in ((.05, .069), (.12, .079), (.19, .088))]
        if s < 0: [m.ball(s * .165 + a, y + b, z + .08, .036, 'wool', .8, 8) for a, b in ((-.03, -.03), (.035, -.02), (0, .04))]
        else: [m.jar(s * .165 + a, y + b, z - .01, .92, ('samian', 'clay')[k % 2]) for k, (a, b) in enumerate(((-.03, -.035), (.034, -.01), (-.01, .042)))]
        m.rod((0, y, z + .12), (s * .16, y - .06, z + .08), .01, None, 'rope', 5)
    m.rod((-.0, y - .15, z + .155), (0, y + .15, z + .155), .048, None, 'wtDye' if man else 'sack', 9); [m.rod((0, y + e, z + .155), (0, y + e + .014, z + .155), .051, None, 'rope', 9) for e in (-.09, .08)]
    if man: lead(m, p, -.25, -.52, MULE, at, **man)


# ---------- buildings: one unit is one tile. The water lies before the front ----------
S.update({
    'wtQuayS': ('#cbbfa4', '#ada088', 6, 'calm'), 'wtQuayD': ('#aba084', '#958a70', 7, 'calm'), 'wtQuayW': ('#7e7a66', '#5f5e4e', 7, 'calm'), 'wtWeedS': ('#4c5840', '#3d4a35', 9, ''), 'wtMortarP': ('#b9ac93', '#9c907a', 8, ''), 'wtTarB': ('#4f4036', '#3d312a', 11, ''), 'wtLimeP': ('#e6dcc4', '#d3c5a8', 4, 'wall'), 'wtOchreP': ('#d8b47a', '#c29a60', 4, 'wall'), 'wtRedP': ('#8f4839', '#7a3b30', 6, ''), 'wtBoardW': ('#e9dfc9', '#dacdb0', 5, ''),
    'wtFlatM': ('#8d8067', '#786c57', 8, ''), 'wtClayP': ('#a98f6d', '#93795a', 8, ''), 'wtBrineD': ('#7fb0ae', '#6fa0a2', 4, ''), 'wtBrineL': ('#b9d2c6', '#a9c4ba', 5, ''), 'wtCrust': ('#ece3cf', '#d8ccb2', 14, ''), 'wtGreenP': ('#8c9a86', '#7a8976', 6, ''),
})
def under(m, family): # the roof of this part of the building, from the table in roof_steps.py
    roof_families.use(m, family); m.slope = lambda a, b, c, d, step=.09: works_roofs.slope(m, a, b, c, d, family); m.ridge = lambda a, b: works_roofs.ridge(m, a, b, family)
def lamp(m, x, y, z): # it hangs from an iron arm and is not lit: the game lights it at dusk, see water_points.py
    m.rod((x, y, z + .08), (x, y - .06, z + .08), .008, None, 'bronze', 5); m.rod((x, y - .06, z + .08), (x, y - .06, z + .03), .005, None, 'bronze', 4); m.turn(x, y - .06, z, [(.014, 0), (.034, .012), (.028, .03)], 'bronzeL', 9); m.lamps = [*getattr(m, 'lamps', ()), (x, y - .066, z + .045)]
def verge(m, places): # tufts and loose stones where a yard ends, so that its edge is no line
    import detail_parts
    for x, y, h in places: detail_parts.verge(m, x, y, h)
def dress(m): # jars, sacks and baskets with the bindings that the trades have
    import works_goods; m.trade = False; works_goods.prepare(m)
def shoreline(m, y=-2, r=4): m.add([(-r, y - r, -.002), (r, y - r, -.002), (r, y, -.002), (-r, y, -.002)], [(0, 1, 2, 3)], 'hold')
def planks(m, x0, y0, x1, y1, z, paint=('wtOldB', 'wtOldA', 'wtOldB', 'wtOldC'), step=.075, thick=.03, along='x'):
    n = max(1, round(((y1 - y0) if along == 'x' else (x1 - x0)) / step))
    for i in range(n):
        q = i / n; w = (i + .9) / n; e = m.r.uniform(-.012, .012)
        if along == 'x': m.box(x0 + e, y0 + (y1 - y0) * q, z - thick, x1 + e, y0 + (y1 - y0) * w, z, paint[(i * 3 + i // 4) % len(paint)])
        else: m.box(x0 + (x1 - x0) * q, y0 + e, z - thick, x0 + (x1 - x0) * w, y1 + e, z, paint[(i * 3 + i // 4) % len(paint)])
def boarded(m, R, sides, z0, z1, paint=('wtOldA', 'wtOldC', 'wtOldB'), step=.1): # upright boards on a wall
    for f in sides:
        w = R[2] - R[0] if f in 'fb' else R[3] - R[1]; n = round(w / step)
        for i in range(n): m.on(R, f, w * i / n, w * (i + .9) / n, z0, z1 - .02 * ((i * 5) % 3 == 0), 0, .016, paint[(i * 2 + i // 3) % len(paint)])
def crates(m, x, y, z, w=.2, d=.16, h=.13, paint='wtOldB'): m.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, paint); [m.box(x - w / 2 - .004, y - d / 2 - .004, z + h * q, x + w / 2 + .004, y + d / 2 + .004, z + h * q + .012, 'wtOldC') for q in (.12, .8)]
def bale(m, x, y, z, k=1, paint='sack', turn=0): m.box(x - .1 * k, y - .075 * k, z, x + .1 * k, y + .075 * k, z + .13 * k, paint); [m.box(x + e * k - .006, y - .078 * k, z, x + e * k + .006, y + .078 * k, z + .133 * k, 'rope') for e in (-.05, .05)]
def jars(m, x, y, z, a, b, k=1.35, gap=.1, paint=('clay', 'samian', 'clay')): # they stand in sand, neck beside neck
    m.box(x - .06, y - .06, z, x + gap * (a - 1) + .06, y + gap * (b - 1) + .06, z + .03, 'sand')
    for i in range(a):
        for j in range(b): kit.Model.jar(m, x + i * gap + .01 * (j % 2), y + j * gap, z + .01, k, paint[(i + 2 * j) % len(paint)]); m.cyl(x + i * gap + .01 * (j % 2), y + j * gap, z + .01 + .165 * k, z + .01 + .175 * k, .02 * k, None, 'cream2' if (i + j) % 4 else 'wtPitch', 7)
def bollard(m, x, y, z): m.cyl(x, y, z - .02, z + .15, .06, .052, 'wtQuayW', 10); m.cyl(x, y, z + .15, z + .175, .07, .06, 'wtQuayS', 10); m.cyl(x, y, z + .05, z + .09, .066, None, 'rope', 10)
def sprawl(m, fn, x, y, z, pitch, k=FIGURE, **options): # as put(), and tilted along its length
    small = kit.Model(3); fn(small, **options); c, s = cos(pitch), sin(pitch)
    for mt, (V, Q) in small.p.items(): m.add([(x + k * a, y + k * (b * c - h * s), z + k * (b * s + h * c)) for a, b, h in V], Q, mt)

WAY = .74 # the middle of the slipway
def slip(m, f=1, v=0, floor=True): # f: 1 at rest, 2 the pitch oven burns. Without its floor it lets the shade of a hull fall on the ground
    m.r.seed(5); dress(m); floor and m.ground(4, 'earth', .14, .014); floor and m.prism([(-1.95, -1.96), (1.95, -1.96), (1.95, -1.52), (1.2, -1.42), (.2, -1.5), (-.7, -1.38), (-1.95, -1.55)], .014, .018, 'sand')
    m.r.seed(6)
    for k in range(60): x, y = m.r.uniform(-.3, 1.7), m.r.uniform(-1.3, 1.7); floor and m.box(x, y, .014, x + .035, y + .014, .02, ('cut', 'wtFreshC', 'wtFreshB')[k % 3])
    for k, y in enumerate((-1.82, -1.4, -1.06, -.55, -.12, .28, .8, 1.22)): m.rod((WAY - .46 - .05 * (k * 3 % 4), y, .004), (WAY + .43 + .06 * (k * 5 % 3), y + .05 * (-1) ** k, .004), .042, .036, ('bark', 'wtOldC')[k % 2], 8) # logs, half in the ground
    m.box(WAY - .13, -1.97, .03, WAY + .13, 1.5, .058, 'wtOldA'); [m.box(WAY - .125 + .085 * k, -1.965, .058, WAY - .05 + .085 * k, 1.49 - .1 * (k % 2), .063, ('wtOldB', 'wtPitchL', 'wtOldA')[k]) for k in range(3)] # a broad bed for the keel, black with grease
    # the open shed: moulds, cloth and tools under a roof of bark-brown shakes
    R = (-1.88, .62, -.44, 1.84); m.box(*R[:2], .014, *R[2:], .03, 'trodD'); z = .66; m.box(R[0], R[3] - .05, 0, R[2], R[3], z, 'wtOldC'); m.box(R[0], R[1] + .5, 0, R[0] + .05, R[3], z, 'wtOldC'); boarded(m, R, 'b', .02, z); boarded(m, (R[0], R[1] + .5, R[2], R[3]), 'l', .02, z)
    boarded(m, (R[0] + .06, R[1], R[2], R[3] - .06), 'f', 0, 0)
    for x in (R[0] + .04, -1.16, R[2] - .04): m.rod((x, R[1] + .04, 0), (x, R[1] + .04, z), .034, .03, 'wtOldC', 7); [m.rod((x, R[1] + .04, z - .2), (x + e, R[1] + .04, z), .018, None, 'wtOldA', 5) for e in (-.14, .14) if R[0] < x + e < R[2]]
    for y in (1.2,): m.rod((R[2] - .04, y, 0), (R[2] - .04, y, z), .032, None, 'wtOldC', 7)
    m.box(R[0], R[1], z - .02, R[2], R[1] + .07, z + .04, 'wtOldA'); under(m, family_of('slip')); m.gable(R[0], R[1], R[2], R[3], z + .03, .36, 'x', 'wtOldC', .1)
    m.box(-1.7, 1.45, .03, -.7, 1.72, .3, 'wtOldB'); [m.rod((-1.72, 1.3 + .05 * k, .33 + .022 * k), (-.62, 1.32 + .05 * k, .33 + .022 * k), .02, None, FRESH[k % 3], 6) for k in range(5)]; m.box(-1.6, .78, .03, -1.0, .98, .2, 'wtOldA'); m.box(-1.64, .76, .2, -.96, 1.0, .225, 'wtOldB'); [m.rod((-1.5 + .14 * k, .8, .24), (-1.46 + .14 * k, .95, .24), .014, .02, ('iron', 'woodL', 'iron', 'woodL')[k], 6) for k in range(4)]
    P = lambda u, w: (R[2] + .02, .78 + u * .3, .62 - w * .4 - .03 * sin(pi * u)); [m.add([P(a / 4, b / 3), P((a + 1) / 4, b / 3), P((a + 1) / 4, (b + 1) / 3), P(a / 4, (b + 1) / 3)], [(0, 1, 2, 3)], 'wtSailP' if (a, b) == (2, 1) else ('sail', 'wtSailB')[a % 2]) for a in range(4) for b in range(3)]
    # planks that dry with air between them, and grown crooks for the ribs
    for r in range(4): planks(m, -1.86, -1.28, -1.62, .3, .06 + .055 * r, FRESH[:3], .08, .035, 'y'); [m.box(-1.88, y, .024 + .055 * r - .02, -1.6, y + .04, .025 + .055 * r, 'wtOldC') for y in (-1.1, -.5, .1)]
    for k in range(5): x, y = -.5 + .06 * k, .2 + .05 * (k % 2); detail_line(m, [(x, y - .34, .035 + .03 * (k // 2)), (x + .06, y - .12, .04 + .03 * (k // 2)), (x + .15, y + .06, .045 + .03 * (k // 2)), (x + .3, y + .16, .05 + .03 * (k // 2))], .026, ('bark', 'cut')[k % 2], 6)
    put(m, pit, -1.12, -.66, .014)
    # the oven: a kettle of pitch over a mouth of brick
    x, y = 1.6, .95; m.box(x - .26, y - .24, 0, x + .26, y + .26, .2, 'brickD'); m.turn(x, y, .2, [(.24, 0), (.2, .1), (.15, .16)], 'brick', 12); m.box(x - .275, y - .1, .03, x - .25, y + .1, .15, 'fire' if f == 2 else 'hole'); m.turn(x, y, .32, [(.1, 0), (.17, .07), (.17, .13), (.15, .13)], 'iron', 12); m.cyl(x, y, .42, .435, .15, None, 'wtPitch', 12); m.cyl(x + .16, y + .17, .2, .66, .05, .042, 'brickD', 8); m.box(x + .09, y + .1, .66, x + .23, y + .24, .69, 'soot')
    [m.rod((x - .3 - .012 * (k % 2), y - .02 * k + .5, .03 + .035 * (k // 4)), (x + .2, y - .02 * k + .5 + .07 * (k % 4), .03 + .035 * (k // 4)), .02, None, ('bark', 'wtOldC')[k % 2], 6) for k in range(9)]; detail.pail(m, 1.36, .5, .014, 'wtPitch'); detail.pail(m, 1.62, .46, .014, 'wtPitch'); m.rod((1.62, .46, .1), (1.7, .4, .42), .011, None, 'woodL', 5)
    [m.turn(1.72, -.5 + .2 * k, .014, [(.09, 0), (.105, .05), (.1, .15), (.085, .15)], 'wtOldB', 11) for k in range(2)]; [m.cyl(1.72, -.5 + .2 * k, .014 + e, .03 + e, .108, None, 'iron', 11) for k in range(2) for e in (.03, .1)]; detail.coil(m, 1.66, -1.0, .018, .12); detail.coil(m, -.3, -1.2, .018, .1)
    for y in (-1.7, -.9): m.cyl(1.82, y, 0, .22, .05, .045, 'wtOldC', 8); m.cyl(1.82, y, .1, .14, .056, None, 'rope', 8)
def rollers(m): [m.rod((WAY - .36, y, .1), (WAY + .36, y + .03 * (-1) ** k, .1), .038, None, ('bark', 'wtOldB')[k % 2], 8) for k, y in enumerate((-1.8, -1.35, -.9, -.5, .0, .5, 1.0))]
def behind_hull(m, kind, f): # what stands before a hull and cuts it, without the ground
    slip(m, 1, 0, False)
    if f > len(STEPS[kind]): import coast; shoreline(m, EDGE); coast.guide_posts(m, coast.FOOT[0], coast.FOOT[1])
EDGE = -2.5 # so far before the plot the water begins: a beach never ends on the line of a tile
LAUNCH = {'boat': -2.5, 'barge': -2.44, 'coaster': -2.38} # the middle of the hull, half on the ways and half in the water
def splash(m, h, y): # she pushes the water aside for the first time
    wet = [i / 16 for i in range(17) if y + h.y(i / 16) < EDGE + .06]
    for s in (-1, 1):
        P = [(WAY + s * (h.half(t) * .84 + .012), y + h.y(t)) for t in wet]
        for k, (a, b) in enumerate(zip(P, P[1:])): detail_strip(m, [a, b], .03 if k < 3 else .02, 'waterWhite' if k % 4 != 3 else 'waterCalm', .003)
        x, b = P[0]; [detail_strip(m, [(WAY + s * (.03 + .05 * k), b - .05 - .05 * k), (WAY + s * (.14 + .07 * k), b + .02 - .03 * k), (WAY + s * (.26 + .08 * k), b + .16)], .024 - .005 * k, 'waterWhite' if k < 2 else 'waterCalm', .003) for k in range(3)]
def on_slip(kind):
    def draw(m, f, v):
        behind_hull(m, kind, f); m.cover('shade')
        if f <= len(STEPS[kind]): put(m, stocks, WAY, .12, .06, kind=kind, step=STEPS[kind][f - 1])
        else: # the launch: over rollers, bow first
            rollers(m); y = LAUNCH[kind]; h = KIND[kind]; sprawl(m, stocks, WAY, y, -.11, .085, kind=kind, step='black', slide=1); end = y + h.long * .43
            for s in (-1, 1): detail_line(m, [(WAY + s * .16, end, .2 + h.edge(.93) * .5), (WAY + s * .3, end + (1.5 - end) * .4, .14), (WAY + s * .34, 1.5, .1)], .013, 'rope', 5)
            splash(m, h, y)
            for x in (-.07, .08): m.box(WAY + x - .02, -1.95, .062, WAY + x + .02, 1.2, .067, 'fat')
    return draw

# ---------- the port ----------
Q = .17
def quayside(m, done=1): # blocks on all sides down to the ground, dry as on a beach. What the sea does to them is a layer: see coast.py
    R = (-1.98, -1.98, 1.98, 1.98); m.box(*R[:2], 0, *R[2:], Q - .03, 'wtQuayD' if done else 'gravel')
    for s in 'flrb' if done else 'b':
        for k in range(13): u = .02 + 3.92 * (k + (.5 if k % 2 else .32)) / 13; m.on(R, s, u, u + .011, .0, Q - .05, -.002, .004, 'wtQuayW')
        m.on(R, s, 0, 3.96, .0, .03, 0, .022, 'wtQuayW')
    if not done: # boards between piles hold the rubble, in the water and on the sand
        for s in 'flr': boarded(m, R, s, 0, Q - .01, FRESH[:3], .13); [m.on(R, s, u - .035, u + .035, 0, Q + .1 + .05 * (k % 2), .016, .075, 'wtOldC') for k, u in enumerate((.3, 1.15, 2.0, 2.85, 3.66))]; m.on(R, s, 0, 3.96, Q - .07, Q - .03, .016, .045, 'wtOldB')
        m.box(-1.95, -1.95, Q - .03, 1.95, 1.97, Q - .004, 'gravel'); return
    for s in (-1, 1): [m.box(s * 1.99, -1.72 + .3 * k, Q - .05, s * 1.88, -1.43 + .3 * k, Q + .002 * (k % 2), ('wtQuayS', 'travA', 'travL')[k % 3]) for k in range(12)]
    n = 9
    for i in range(n):
        x0, x1 = -1.99 + 3.98 * i / n, -1.99 + 3.98 * (i + .975) / n; m.box(x0, -1.99, Q - .05, x1, -1.72, Q + .002 * (i % 2), ('travA', 'wtQuayS', 'travL')[i * 2 % 3])
    m.box(-1.89, -1.72, Q - .03, 1.89, 1.97, Q - .004, 'pave')
def pier_shed(m): # a roof on posts, where the first cargo waited
    R = (.74, -1.5, 1.86, -.68); z = Q + .52
    for x in (R[0], (R[0] + R[2]) / 2, R[2]):
        for y in (R[1], R[3]): m.rod((x, y, Q - .02), (x, y, z), .032, .028, 'wtOldC', 7); m.box(x - .05, y - .05, Q - .01, x + .05, y + .05, Q + .03, 'wtQuayS')
    m.box(R[0], R[3] - .02, Q, R[2], R[3], z - .14, 'wtOldB'); under(m, family_of('port shed')); m.gable(*R, z, .24, 'x', 'wtOldC', .1); [m.box(R[0] - .02, y - .02, z - .03, R[2] + .02, y + .02, z + .02, 'wtOldA') for y in (R[1], R[3])]
    [m.sack(R[2] - .16 - .16 * (k % 3), -.86 - .16 * (k // 3), Q, 1.3) for k in range(6)]; [m.sack(R[2] - .24 - .16 * k, -.9, Q + .16, 1.25) for k in range(2)]; [bale(m, .95, -.86 - .19 * k, Q, 1.15, ('wtDye', 'cream2')[k % 2]) for k in range(2)]; m.box(1.08, -1.4, Q, 1.36, -1.2, Q + .16, 'wtOldA'); detail.coil(m, 1.22, -1.3, Q + .16, .08)
def warehouse(m): # thick walls, three wide doors, small windows high up, and a beam with a rope under the gable
    R = (-1.88, .28, .84, 1.86); z = Q + .82; m.box(*R[:2], 0, *R[2:], z, 'wtLimeP'); [m.on(R, s, 0, 2.72 if s in 'fb' else 1.58, 0, Q + .16, 0, .016, 'wtRedP') for s in 'frbl']; [m.on(R, s, -.02, (2.72 if s in 'fb' else 1.58) + .02, Q + .16, Q + .185, 0, .024, 'travL') for s in 'frbl']
    for s, us in (('l', (.05, .53, 1.05, 1.53)), ('r', (.05, .53, 1.05, 1.53)), ('b', (.05, .69, 1.36, 2.03, 2.67))): [m.on(R, s, u - .055, u + .055, 0, z - .1, 0, .06, 'wtLimeP') for u in us]; [m.on(R, s, u - .06, u + .06, z - .1, z - .06, 0, .075, 'travL') for u in us]
    for i, u in enumerate((.46, 1.36, 2.26)): # the doors: brick over them, planks in them. One stands open
        m.on(R, 'f', u - .32, u + .32, Q, Q + .58, 0, .018, 'brick'); m.on(R, 'f', u - .26, u + .26, Q, Q + .5, .012, .022, 'dark');
        for a in range(7): t0, t1 = pi * a / 7, pi * (a + .86) / 7; X = lambda t, r: (R[0] + u + r * cos(t), R[1] - .028, Q + .5 + r * .55 * sin(t)); m.add([X(t0, .26), X(t0, .36), X(t1, .36), X(t1, .26)], [(0, 1, 2, 3)], ('brick', 'ringA')[a % 2]); m.add([X(t0, 0), X(t0, .26), X(t1, .26)], [(0, 1, 2)], 'dark')
        if i != 1: [m.on(R, 'f', a, a + .118, Q, Q + .5, .02, .034, ('wtOldA', 'wtOldB')[k % 2]) for k, a in enumerate((u - .25, u - .128, u + .006, u + .13))]; [m.on(R, 'f', u - .25, u + .25, Q + e, Q + e + .03, .034, .042, 'iron') for e in (.1, .36)]
        else: [m.box(R[0] + u + s * .3 - .015, R[1] - .3, Q, R[0] + u + s * .3 + .015, R[1] - .02, Q + .5, 'wtOldB') for s in (-1, 1)]; [m.sack(R[0] + u + .13 * k, R[1] + .0 - .07, Q, 1.2) for k in (-1, 0, 1)]
    for s, us in (('l', (.29, .79, 1.29)), ('r', (.29, .79, 1.29)), ('b', (.37, 1.02, 1.7, 2.35))): [(m.on(R, s, u - .09, u + .09, z - .3, z - .15, 0, .008, 'dark'), [m.on(R, s, u + e - .008, u + e + .008, z - .3, z - .15, .008, .016, 'iron') for e in (-.045, 0, .045)], m.on(R, s, u - .11, u + .11, z - .325, z - .3, 0, .03, 'travL')) for u in us]
    under(m, family_of('port')); m.gable(*R, z, .5, 'x', 'wtLimeP', .1); y = (R[1] + R[3]) / 2; m.on(R, 'r', .67, .91, z + .06, z + .3, 0, .012, 'dark'); m.box(R[2], y - .025, z + .33, R[2] + .3, y + .025, z + .38, 'wtOldC'); m.rod((R[2] + .26, y, z + .33), (R[2] + .26, y, Q + .5), .009, None, 'rope', 5); bale(m, R[2] + .26, y, Q + .38, .95, 'cream2')
    m.on(R, 'f', 0, 2.72, z - .16, z - .02, 0, .01, 'wtOchreP')
CRANE = (-1.26, -1.2) # the middle of its foot on the quay
def crane_foot(m, x=CRANE[0], y=CRANE[1]): m.cyl(x, y, Q - .02, Q + .05, .62, .6, 'travA', 22); m.cyl(x, y, Q + .05, Q + .054, .57, None, 'wtQuayS', 22); [m.box(x + e - .05, y - .5, Q + .05, x + e + .05, y + .5, Q + .09, 'wtOldC') for e in (-.34, .34)]
def office(m): # two floors: below they weigh, above they write down who came and who is late
    R = (1.08, .5, 1.86, 1.84); z1, z = Q + .52, Q + 1.08; m.box(*R[:2], 0, *R[2:], z, 'wtOchreP'); [m.on(R, s, 0, .78 if s in 'fb' else 1.34, 0, z1 - .02, 0, .012, 'wtLimeP') for s in 'frbl']; [m.on(R, s, -.02, (.78 if s in 'fb' else 1.34) + .02, z1 - .03, z1 + .01, 0, .034, 'travL') for s in 'frbl']; [m.on(R, s, 0, .78 if s in 'fb' else 1.34, 0, Q + .12, .012, .022, 'wtRedP') for s in 'frbl']
    lamp(m, 1.18, .5, Q + .38); m.at(0, 0, Q); m.on(R, 'f', .28, .54, 0, .37, .012, .02, 'dark'); m.on(R, 'f', .24, .58, .37, .41, 0, .05, 'travL'); [m.on(R, 'f', a, a + .035, 0, .37, 0, .04, 'travL') for a in (.245, .54)]; m.at()
    for s, us in (('r', (.3, .68, 1.06)), ('b', (.24, .56)), ('l', (.95,))): [m.window(R, s, u, z1 + .16, .13, .22, 'lagoon', 'travL') for u in us]; [m.window(R, s, u, Q + .24, .1, .12, None, 'travL') for u in us]
    # the balcony to the sea, with a table for the ledger under a striped cloth
    y = R[1]; m.box(R[0] - .02, y - .36, z1 - .03, R[2] + .02, y, z1 + .01, 'wtOldB'); [m.rod((x, y - .33, Q), (x, y - .33, z1 - .02), .026, None, 'wtOldC', 7) for x in (R[0] + .04, R[2] - .04)]; [m.rod((R[0] + .02 + .74 * k / 9, y - .345, z1), (R[0] + .02 + .74 * k / 9, y - .345, z1 + .16), .009, None, 'wtOldC', 5) for k in range(10)]; m.box(R[0], y - .36, z1 + .155, R[2], y - .33, z1 + .18, 'wtOldA')
    m.on(R, 'f', .1, .3, z1 + .01, z1 + .38, 0, .012, 'dark'); m.box(1.5, y - .24, z1 + .1, 1.76, y - .08, z1 + .125, 'wtOldA'); [m.pole(x, y - .16, z1 + .1, .012, 'wtOldC', z1) for x in (1.53, 1.73)]; m.box(1.55, y - .21, z1 + .125, 1.66, y - .11, z1 + .135, 'wtBoardW'); m.rod((1.7, y - .2, z1 + .15), (1.7, y - .1, z1 + .15), .018, None, 'wtBoardW', 7)
    for k in range(6): a = R[0] + .02 + .74 * k / 6; m.add([(a, y, z - .1), (a + .74 / 6, y, z - .1), (a + .74 / 6, y - .4, z - .24), (a, y - .4, z - .24)], [(0, 1, 2, 3)], ('wtDye', 'wtBoardW')[k % 2]); m.add([(a, y - .4, z - .24), (a + .74 / 6, y - .4, z - .24), (a + .74 / 6, y - .4, z - .29), (a, y - .4, z - .29)], [(0, 1, 2, 3)], ('wtDye', 'wtBoardW')[k % 2])
    [m.rod((x, y - .38, z1), (x, y - .38, z - .24), .011, None, 'wtOldC', 5) for x in (R[0] + .03, R[2] - .03)]
    # the list of ships: a white board, and a small hull painted for each that is still expected
    X, Y = .5, .06; [m.rod((X + e, Y, Q), (X + e, Y, Q + .56), .02, None, 'wtOldC', 6) for e in (-.26, .26)]; m.box(X - .29, Y - .015, Q + .16, X + .29, Y + .015, Q + .52, 'wtOldC'); m.box(X - .26, Y - .022, Q + .19, X + .26, Y + .022, Q + .49, 'wtBoardW'); m.add([(X - .33, Y - .08, Q + .55), (X + .33, Y - .08, Q + .55), (X + .33, Y, Q + .62), (X - .33, Y, Q + .62)], [(0, 1, 2, 3)], 'wtOldB'); m.add([(X + .33, Y + .08, Q + .55), (X - .33, Y + .08, Q + .55), (X - .33, Y, Q + .62), (X + .33, Y, Q + .62)], [(0, 1, 2, 3)], 'wtOldA')
    for j in range(2):
        for i in range(3 - j): u, h = X - .16 + i * .16, Q + .23 + .13 * j; m.box(u - .05, Y - .03, h, u + .05, Y - .02, h + .022, 'wtRedP' if (i, j) == (1, 1) else 'wtPitch'); m.box(u - .012, Y - .03, h + .03, u + .035, Y - .02, h + .075, 'wtSailQ')
    under(m, family_of('port office')); m.hip(*R, z, .34, .1); x, y = (R[0] + R[2]) / 2, (R[1] + R[3]) / 2; m.cyl(x, y - .1, z + .3, z + .86, .016, .011, 'wtOldC', 6); m.add([(x, y - .1, z + .84), (x + .1, y - .24, z + .8), (x + .16, y - .42, z + .83), (x + .16, y - .42, z + .74), (x + .1, y - .24, z + .7), (x, y - .1, z + .72)], [(0, 1, 4, 5), (1, 2, 3, 4)], 'flower')
def port(m, f, v): # f: 1 the works, 2 pier and shed, 3 warehouse, 4 foot of the crane, 5 harbour office
    m.r.seed(8); dress(m); shoreline(m); quayside(m, f > 1)
    if f == 1:
        for y in (-1.3, -.6, .1): [m.box(x, y, Q - .02, x + .38, y + .3, Q + .11, ('travA', 'wtQuayS')[(k) % 2]) for k, x in enumerate((-1.7, -1.25)) if y < 0 or k]
        m.logs(-.4, 1.2, 1.0, 5, 3, .055, 'bark', Q); planks(m, .4, -1.2, 1.7, -.5, Q + .05, FRESH[:3]); [m.rod((x, -1.93, -.02), (x, -1.93, .5 - .06 * (k % 2)), .045, .04, 'wtOldC', 8) for k, x in enumerate((-1.2, -.7, -.2, .3))]; [m.rod((x, y, Q), (x, y, Q + .28), .016, None, 'white', 5) for x in (-1.8, 1.8) for y in (-.2, 1.8)]; [m.rod((a, y, Q + .24), (b, y, Q + .24), .006, None, 'rope', 4) for a, b, y in ((-1.8, 1.8, -.2), (-1.8, 1.8, 1.8))]
        m.turn(-1.4, 1.2, Q, [(.3, 0), (.16, .12), (.02, .2)], 'gravel', 12); m.box(.9, .3, Q, 1.6, .9, Q + .03, 'wtOldC'); m.turn(1.25, .6, Q + .03, [(.22, 0), (.1, .08), (.01, .12)], 'lime2', 10); detail.pail(m, .75, .5, Q)
        return
    pier_shed(m)
    for x in (-.42, .5): bollard(m, x, -1.83, Q)
    if f >= 3: warehouse(m); jars(m, -.46, -1.02, Q, 5, 4); [crates(m, -.95 + .24 * k, -.12, Q) for k in range(2)]; crates(m, -.85, -.12, Q + .13, .17)
    else: m.logs(-1.7, 1.0, -.4, 5, 2, .05, 'bark', Q); [m.box(.1 + .3 * i, .8 + .22 * j, Q, .38 + .3 * i, 1.0 + .22 * j, Q + .12, 'brick') for i in range(3) for j in range(3)]; jars(m, -.46, -1.02, Q, 5, 4)
    if f >= 4: crane_foot(m)
    if f >= 5: office(m); [m.jar(1.18 + .11 * k, .06 + .05 * (k % 2), Q, 1.35, ('clay', 'samian')[k % 2]) for k in range(3)]
    detail.prints(m, (.45, -1.5), (-.5, .1), Q, 10); detail.coil(m, .3, -1.5, Q, .1); m.rod((.5, -1.8, Q + .08), (.66, -1.99, .1), .013, None, 'rope', 6)
def pier(m, f, v): # two tiles wide and three long. f: 1 piles, 2 ready. The land is at +y
    import coast; low = coast.LOW; coast.low_sea(m, 4); m.r.seed(4)
    P = [(x, y) for y in (-1.38, -.7, 0, .7, 1.38) for x in (-.9, .9)]
    if f == 1:
        for k, (x, y) in enumerate(P): m.cyl(x, y, low - .02, .34 + .05 * (k * 3 % 4), .055, .05, 'wtOldC', 8); m.cyl(x, y, low, low + .09, .058, None, 'postWet', 8); m.cyl(x, y, low + .08, low + .12, .06, None, 'tideA', 8); m.cyl(x, y, .34 + .05 * (k * 3 % 4), .347 + .05 * (k * 3 % 4), .044, None, 'cut', 8); arc(m, x, y, .1, pi * .9, tau * .98, .015, z=low + .002)
        [m.box(-.95, y - .035, .13, .95, y + .035, .19, 'wtOldB') for y in (.7, 1.38)]; planks(m, -.92, .9, .92, 1.48, .22, FRESH[:3]); return
    # Under the boards it is dark, and the sea goes through. Five pairs of piles and a beam on each pair carry it.
    m.add([(-1.02, -1.5, low + .001), (1.02, -1.5, low + .001), (1.02, 1.5, low + .001), (-1.02, 1.5, low + .001)], [(0, 1, 2, 3)], 'waterDeep'); m.box(-.7, -1.2, low, .7, 1.5, Q - .07, 'quayMouth'); [m.box(-.97, y - .04, Q - .12, .97, y + .04, Q - .05, 'wtOldC') for y in (-1.38, -.7, 0, .7, 1.38)]
    planks(m, -.98, -1.48, .98, 1.5, Q, step=.085, thick=.045); [m.box(s * .98 - .035, -1.48, Q - .05, s * .98 + .035, 1.5, Q + .035, 'wtWale') for s in (-1, 1)]; m.box(-1.0, -1.5, Q - .05, 1.0, -1.44, Q + .035, 'wtWale')
    for x, y in P: coast.post(m, x * 1.04, y, Q - .02, .052, False, low)
    for s in (-1, 1): [m.rod((s * .95, y, low + .1), (s * .95, y + .68, Q - .1), .022, None, 'postWet', 6) for y in (-1.38, .0)]
    for x in (-.45, .45): coast.post(m, x, -1.42, Q - .02, .048, False, low)
    for x, y in ((-.86, -1.34), (.86, -1.34), (-.86, .1), (.86, .1)): bollard(m, x, y, Q)
    for s in (-1, 1): [arc(m, s * .96, y, .09, -1.2 if s > 0 else 2., 1.1 if s > 0 else 4.3, .017, 'waterWhite' if k % 2 else 'waterCalm', low + .002) for k, y in enumerate((-1.38, -.7, 0, .7))]; [arc(m, x, -1.42, .09, pi, tau, .017, 'waterCalm', low + .002) for x in (-.45, .45)]
    detail.coil(m, -.5, -1.2, Q, .11); m.rod((-.86, -1.34, Q + .08), (-.6, -1.2, Q + .01), .014, None, 'rope', 6); planks(m, .2, -.9, .36, -.1, Q + .02, FRESH[:3], .08, .02, 'y'); detail.prints(m, (.05, -1.2), (.1, 1.3), Q, 11)
    jars(m, -.7, -.55, Q, 3, 4); [m.sack(-.62 + .17 * (k % 2), .35 + .15 * (k // 2), Q, 1.35) for k in range(4)]; crates(m, .62, .75, Q)
def behind_crane(m): dress(m); m.at(0, 0, -Q); pier_shed(m); warehouse(m); m.at()
def crane(m, f, v): # f: 1 at rest, 2 to 9 the wheel turns. Two men walk in it, and a net of jars hangs over the water
    """A layer of the port. It stands on the quay, so all of it is drawn Q lower and the game lifts it by as much."""
    behind_crane(m); m.cover('shade'); m.at(*CRANE)
    m.r.seed(3); turning = f > 1; spin = (f - 2) / 8 * tau / 10 if turning else 0; X, Y, Z = -.66, .2, .66; r = .56; apex = Vector((.02, -1.3, 2.1)); wide = .2
    for x in (-.42, .4): m.rod((x, .22, 0), apex + Vector((x * .14, 0, 0)), .05, .038, 'wtOldB', 8); m.box(x - .07, .12, 0, x + .07, .34, .07, 'wtOldC')
    for t in (.3, .55, .8): a, b = (Vector((x, .22, 0)).lerp(apex + Vector((x * .14, 0, 0)), t) for x in (-.42, .4)); m.rod(a, b, .026, None, 'wtOldC', 6); [m.cyl(q.x, q.y, q.z - .03, q.z + .03, .055, None, 'rope', 8) for q in (a, b)]
    m.rod(apex - Vector((.12, 0, 0)), apex + Vector((.12, 0, 0)), .04, None, 'wtOldC', 8); [m.rod(apex + Vector((e, 0, -.09)), apex + Vector((e + .03, 0, -.09)), .065, None, 'wtOldA', 10) for e in (-.05, .02)]
    for x in (-.4, .5): m.rod(apex, (x, .98, .05), .009, None, 'rope', 5); m.rod((x, .98, 0), (x, .96, .14), .03, None, 'wtOldC', 7)
    at = lambda a, x, q=r: (x, Y + q * cos(a), Z + q * sin(a)); n = 20
    m.rod((.42, Y, Z), (X - .28, Y, Z), .04, None, 'wtOldC', 9); m.rod((-.16, Y, Z), (.16, Y, Z), .075, None, 'rope', 11)
    x = X - .26; [m.rod((x, Y + e, 0), (x, Y, Z), .032, None, 'wtOldB', 7) for e in (-.3, .3)]; m.box(x - .04, Y - .36, 0, x + .04, Y + .36, .05, 'wtOldC')
    for x in (X - wide, X + wide):
        for i in range(n): m.rod(at(i * tau / n + spin, x), at((i + 1) * tau / n + spin, x), .022, None, 'wtOldB', 6)
        for i in range(3): a = i * pi / 3 + spin; m.rod(at(a, x), at(a + pi, x), .014, None, 'wtOldC', 5)
    for i in range(n): # boards where they walk, thin rungs above, so that the sun reaches the two
        a = i * tau / n + spin
        if sin(a) < -.55: m.add([at(a, X - wide), at(a, X + wide), at(a + tau / n * .7, X + wide), at(a + tau / n * .7, X - wide)], [(0, 1, 2, 3)], ('wtOldA', 'wtOldB')[i % 2])
        else: m.rod(at(a, X - wide), at(a, X + wide), .01, None, 'wtOldC', 4)
    load = .86; m.rod((0, Y, Z + .075), apex + Vector((0, .02, -.03)), .011, None, 'rope', 5); [m.rod(apex + Vector((e, -.03, -.09)), (apex.x + e * .6, apex.y - .03, load + .42), .009, None, 'rope', 5) for e in (-.035, .035)]; c = Vector((apex.x, apex.y - .03, load)); m.box(c.x - .045, c.y - .03, load + .34, c.x + .045, c.y + .03, load + .44, 'wtOldC'); m.rod((c.x, c.y, load + .34), (c.x, c.y, load + .27), .014, None, 'iron', 6)
    for i in range(7): a = i * 2.4; q = .045 * i ** .55; kit.Model.jar(m, c.x + q * cos(a), c.y + q * sin(a), load - .02, 1.3, ('clay', 'samian', 'clay')[i % 3])
    m.turn(c.x, c.y, load - .05, [(.12, 0), (.16, .03), (.15, .04)], 'wtOldC', 12); [m.rod((c.x + .15 * cos(a), c.y + .15 * sin(a), load - .02), (c.x, c.y, load + .28), .0085, None, 'rope', 4) for a in [k * tau / 6 for k in range(6)]]
    if turning:
        for k, (a, look) in enumerate(((-pi / 2 - .37, dict(tunic='white', skin='skinL', hair='hairR', belt='wine', hem='wine', actor='sawyer')), (-pi / 2 + .37, dict(tunic='yellow', skin='skin', belt='leather', hem='cream', head='cap', actor='hauler')))):
            q = at(a, X, r - .03); pose = walk(((f - 2) / 8 + .5 * k) % 1, .06, scale=2.2); pose.update(lean=.2, hands=[(-.09, -.12, .28), (.09, -.12, .28)])
            put(m, lambda z, pose=pose, look=look: body(z, pose, **look), q[0], q[1], q[2], 0, 1.12)
    else: detail.coil(m, .1, .75, .0, .11)
    m.at()

# ---------- the breakwater: two tiles of it, along y. The open sea is at -x ----------
def breakwater(m, f, v): # f: 1 the forms are filled, 2 ready. v: 0 a piece of the wall, 1 its head, which ends at -y
    sea(m, 4); m.r.seed(11 + v); y0 = -.62 if v else -1.; top = .46
    def boulders(n, z, sides): # broken rock, thrown in until it stays: large pieces below, small ones between them
        def stone(k, x, y, q): m.ball(x, y, z * .12, q, ('wtQuayW', 'stone2', 'rock')[k % 3], min(1, z / q) * m.r.uniform(.75, 1.05), 6 + k % 2)
        for s in sides:
            for k in range(n): stone(k, s * m.r.uniform(.66, .84), y0 + (1 - y0) * (k + .5) / n + m.r.uniform(-.05, .05), m.r.uniform(.15, .21)); k % 2 or stone(k + 1, s * m.r.uniform(.88, .98), y0 + (1 - y0) * (k + 1) / n, m.r.uniform(.07, .11))
        for k in range(7 if v else 0): a = pi + .2 + k * .46; stone(k, .74 * cos(a), y0 - .04 + .3 * sin(a), m.r.uniform(.14, .19))
    if f == 1: # boards between piles; mortar of lime and fire-earth goes in under water, and it sets there
        [m.rod((s * .56, y, -.02), (s * .56, y, .62), .04, .036, 'wtOldC', 7) for s in (-1, 1) for y in ((y0 + .04, 0, .9) if v else (-.9, -.3, .3, .9))]
        for s in (-1, 1): [m.box(s * .5 - .02, y0, z, s * .5 + .02, 1., z + .075, ('wtFreshA', 'wtFreshB', 'wtFreshC')[k % 3]) for k, z in enumerate((-.02, .06, .14, .22, .3))]
        v and [m.box(-.5, y0 - .02, z, .5, y0 + .02, z + .075, ('wtFreshB', 'wtFreshC', 'wtFreshA')[k % 3]) for k, z in enumerate((-.02, .06, .14, .22, .3))]
        m.box(-.48, y0 + .02, 0, .48, .15, .2, 'wtMortarP'); m.box(-.48, .15, 0, .48, 1., .09, 'wtMortarP'); [m.ball(m.r.uniform(-.4, .4), m.r.uniform(y0 + .1, .9), .1 if k % 2 else .2, .05, ('stone2', 'wtQuayS')[k % 2], .6, 6) for k in range(16)]
        planks(m, -.62, -.2, .62, .02, .42, FRESH[:3], .07, .03); m.turn(.2, -.09, .42, [(.13, 0), (.07, .06), (.01, .09)], 'wtMortarP', 9); boulders(4, .1, (-1,)); return
    m.box(-.52, y0, 0, .52, 1., top - .06, 'wtQuayW'); m.box(-.53, y0 - .01, 0, .53, .99, .05, 'wtWeedS')
    n = 5
    for i in range(n): # long blocks with worn corners, and iron that holds them together
        a, b = y0 + (1 - y0) * i / n, y0 + (1 - y0) * (i + .97) / n; m.box(-.55, a, top - .1, -.1, b, top + .003 * (i % 2), ('wtQuayS', 'travA', 'wtQuayS')[i % 3]); m.box(-.09, a, top - .1, .55, b, top - .002 * (i % 2), ('travA', 'wtQuayS', 'travL')[i % 3])
        if i: m.box(.14, a - .05, top, .17, a + .05, top + .006, 'iron')
    m.box(-.55, y0, top, -.36, 1., top + .2, 'wtQuayS'); [m.box(-.57, y0 + (1 - y0) * i / 4, top + .2, -.34, y0 + (1 - y0) * (i + .97) / 4, top + .25, ('travA', 'wtQuayS')[i % 2]) for i in range(4)] # the wall to the sea
    boulders(8, .22, (-1,)); boulders(6, .1, (1,)); bollard(m, .34, .1, top)
    if v: # an iron basket for a fire on a stone foot: the boats look for it at dusk
        m.cyl(.0, y0 + .32, top, top + .16, .2, .17, 'travA', 10); m.cyl(.0, y0 + .32, top + .16, top + .5, .035, .03, 'wtOldC', 7); m.turn(.0, y0 + .32, top + .5, [(.04, 0), (.1, .06), (.12, .13), (.1, .13)], 'iron', 9); [m.rod((.09 * cos(a), y0 + .32 + .09 * sin(a), top + .56), (.03 * cos(a + 2), y0 + .32 + .03 * sin(a + 2), top + .68), .016, None, 'bark', 5) for a in (.3, 2.2, 4.4)]; m.lamps = [(0, y0 + .32, top + .66)]
        m.logs(.1, .5, .42, 3, 1, .03, 'bark', top)
    for s in (-1, 1): [detail_strip(m, [(s * 1.02, y), (s * 1.04, y + .2)], .018, ('waterWhite', 'waterCalm')[k % 2]) for k, y in enumerate([y0 + .1 + .4 * i for i in range(5 - v)]) if s < 0 or k % 2]

# ---------- the gate inn ----------
INN_VERGE = ((-1.78, -1.92, .12), (1.8, 1.7, .13), (1.24, -1.93, .1), (-1.92, .34, .1))
def gateinn(m, f, v): # f: 1 the works, 2 the inn, 3 with the stable, 4 with the weigh house. The street is at the front, the yard in the middle
    m.r.seed(8); dress(m); m.ground(4, 'gravel', .16, .014, .03); m.box(-.72, -1.96, .014, .72, .5, .018, 'trodD'); [m.box(x - .03, -1.94, .018, x + .03, .3, .022, 'trod') for x in (-.28, .24)]
    I = (-1.86, .8, 1.04, 1.86); z1, z = .5, .98
    if f == 1:
        m.box(*I[:2], .014, *I[2:], .12, 'stone2'); [m.box(I[0] + .04 + .5 * k, .84, .12, I[0] + .3 + .5 * k, 1.82, .124, 'wtMortarP') for k in range(5)]; m.box(-1.85, 1.75, .12, -.4, 1.85, .42, 'wtLimeP'); m.box(-1.849, .81, .12, -1.75, 1.75, .3, 'wtLimeP')
        for x in (-1.6, -.8, 0): m.rod((x, .66, 0), (x, .66, .9), .02, None, 'wtOldA', 6)
        m.rod((-1.7, .66, .55), (.1, .66, .55), .017, None, 'wtOldA', 6); planks(m, -1.7, .56, .1, .74, .58, FRESH[:3], .06, .02); m.logs(-1.6, -1.0, -.7, 4, 2, .05, 'bark', .014); planks(m, .8, -1.2, 1.7, -.7, .09, FRESH[:3]); [m.box(.9 + .24 * i, .0 + .16 * j, .014, 1.1 + .24 * i, .13 + .16 * j, .1, 'brick') for i in range(3) for j in range(3)]; m.turn(-1.3, -.2, .014, [(.28, 0), (.14, .11), (.02, .18)], 'gravel', 11); verge(m, INN_VERGE); return
    # the inn: two floors, a gallery of old wood over the yard, a stair, a kitchen with a chimney
    m.box(*I[:2], 0, *I[2:], z, 'wtLimeP'); w, d = I[2] - I[0], I[3] - I[1]; [m.on(I, s, 0, w if s in 'fb' else d, 0, .15, 0, .014, 'wtRedP') for s in 'frbl']; [m.on(I, s, 0, w if s in 'fb' else d, z1 + .02, z, 0, .008, 'wtOchreP') for s in 'frbl']; [m.on(I, s, -.015, (w if s in 'fb' else d) + .015, z1 - .02, z1 + .02, 0, .028, 'wtOldA') for s in 'rbl']
    y = I[1]; g = y - .32
    for x in (-1.82, -1.12, -.4, .32, 1.0): m.rod((x, g, 0), (x, g, z - .06), .028, .024, 'wtOldC', 7); m.box(x - .045, g - .045, 0, x + .045, g + .045, .05, 'travA')
    planks(m, -1.86, g - .04, 1.04, y, z1, step=.07); m.box(-1.86, g - .03, z1 - .06, 1.04, g + .03, z1 - .02, 'wtOldC'); [m.rod((-1.84 + 2.8 * k / 24, g, z1), (-1.84 + 2.8 * k / 24, g, z1 + .17), .009, None, 'wtOldC', 5) for k in range(25) if not 18 < k < 22]; m.box(-1.86, g - .015, z1 + .16, .34, g + .015, z1 + .19, 'wtOldA')
    for u in (.3, .98, 1.66, 2.34): m.on(I, 'f', u - .085, u + .085, z1 + .01, z1 + .34, 0, .012, 'dark'); [m.on(I, 'f', u + e, u + e + .02, z1, z1 + .36, 0, .024, 'wtOldA') for e in (-.105, .085)]; m.on(I, 'f', u - .08, u + (.0 if u > 1 else .08), z1 + .01, z1 + .34, .012, .02, 'lagoon')
    m.door(I, 'f', .5, .26, .36, 'wtOldB', 'travL'); m.on(I, 'f', 1.0, 2.1, .0, .36, 0, .012, 'dark'); [m.on(I, 'f', a, a + .05, 0, .38, 0, .03, 'travL') for a in (.97, 1.52, 2.08)]; m.on(I, 'f', 1.0, 2.1, .36, .4, 0, .04, 'wtOldA'); m.box(I[0] + 1.02, y - .1, 0, I[0] + 1.5, y, .19, 'wtRedP'); m.box(I[0] + 1.0, y - .12, .19, I[0] + 1.52, y, .215, 'travL'); [m.jar(I[0] + 1.1 + .12 * k, y - .06, .2, .95, ('clay', 'samian')[k % 2]) for k in range(3)] # the counter
    for k in range(9): m.box(.42 + .062 * k, g - .3, z1 * k / 9 , .49 + .062 * k, g - .02, z1 * (k + 1) / 9, 'wtOldB' if k % 2 else 'wtOldA') # the stair climbs to the gallery
    for s, us in (('b', (.4, 1.05, 1.7, 2.35)), ('l', (.35, .85)), ('r', (.9,))): [m.window(I, s, u, z1 + .14, .13, .2, 'lagoon', 'travL') for u in us]; [m.window(I, s, u, .22, .1, .12, None, 'travL') for u in us]
    under(m, family_of('gateinn')); o = .09; t = z + .42; my = y + d * .55; m.slope((I[0] - o, g - .1, z - .1), (I[2] + o, g - .1, z - .1), (I[2] + o, my, t), (I[0] - o, my, t)); m.slope((I[2] + o, I[3] + o, z - .04), (I[0] - o, I[3] + o, z - .04), (I[0] - o, my, t), (I[2] + o, my, t)); m.ridge((I[0] - o, my, t + .015), (I[2] + o, my, t + .015))
    for x in (I[0], I[2]): m.add([(x, y, z), (x, I[3], z), (x, my, t - .04), (x, y, z + .13)], [(0, 1, 2, 3)], 'wtOchreP')
    m.box(-1.62, 1.44, z, -1.4, 1.66, t + .22, 'brick'); m.box(-1.65, 1.41, t + .22, -1.37, 1.69, t + .25, 'travL'); m.box(-1.56, 1.5, t + .25, -1.46, 1.6, t + .3, 'soot')
    m.rod((-1.6, g - .02, z1 + .1), (-1.6, g - .3, z1 + .1), .012, None, 'iron', 5); m.box(-1.61, g - .29, z1 - .16, -1.59, g - .06, z1 + .08, 'wtBoardW'); m.box(-1.613, g - .3, z1 - .17, -1.587, g - .29, z1 + .09, 'wtOldC'); m.cyl(-1.6, g - .175, z1 - .1, z1 + .02, .001, None, 'wine', 4); [m.rod((-1.614, g - .175, z1 - .05), (-1.586, g - .175, z1 - .05), .055, None, 'wine', 10), m.rod((-1.616, g - .175, z1 - .05), (-1.584, g - .175, z1 - .05), .03, None, 'yellow', 9)] # the sign: a red wheel
    for x, c in ((-1.0, 'wtDye'), (-.8, 'wtBoardW'), (-.62, 'wine')): m.box(x - .07, g - .025, z1, x + .07, g + .02, z1 + .2, c) # bedding out in the air
    # the yard: a trough, a table under a vine, a cart that rests on its shafts
    m.box(-.98, .16, .014, -.5, .32, .14, 'travA'); m.box(-.94, .2, .14, -.54, .28, .143, 'waterS'); detail.pail(m, -.4, .2, .014)
    P = (-1.84, -.5, -1.08, .24)
    for x in (P[0] + .04, P[2]): [m.rod((x, yy, 0), (x, yy, .56), .018, None, 'wtOldC', 6) for yy in (P[1] + .04, P[3] - .02)]
    [m.rod((P[0], P[1] + .06 + .13 * k, .57), (P[2] + .04, P[1] + .06 + .13 * k, .57), .01, None, 'wtOldA', 5) for k in range(6)]; [m.leaves(P[0] + .12 + .17 * (k % 5), P[1] + .12 + .2 * (k // 5), .6, .1, ('leafB', 'leafA', 'leafC'), .55, 26, .035) for k in range(13) if k not in (3, 9)]; m.box(-1.7, -.24, .19, -1.24, -.02, .215, 'wtOldB'); [m.pole(x, -.13, .19, .016, 'wtOldC') for x in (-1.62, -1.32)]; [m.box(-1.68, b, .09, -1.26, b + .08, .11, 'wtOldA') for b in (-.4, .08)]; m.jar(-1.54, -.12, .215, .8); m.turn(-1.38, -.14, .215, [(.03, 0), (.05, .02), (.04, .02)], 'samian', 8)
    if f >= 3: # the stable: open to the yard, a loft with hay
        T = (1.2, -1.52, 1.9, .52); zz = .56; m.box(T[2] - .06, T[1], 0, T[2], T[3], zz, 'wtLimeP'); m.box(T[0], T[1], 0, T[2], T[1] + .06, zz, 'wtLimeP'); m.box(T[0], T[3] - .06, 0, T[2], T[3], zz, 'wtLimeP'); m.on(T, 'r', 0, 2.04, 0, .13, 0, .012, 'wtRedP'); m.on(T, 'f', 0, .7, 0, .13, 0, .012, 'wtRedP'); m.box(T[0], T[1] + .06, .014, T[2] - .06, T[3] - .06, .02, 'straw')
        for k in range(5): yy = T[1] + .05 + 1.94 * k / 4; m.rod((T[0] + .02, yy, 0), (T[0] + .02, yy, zz), .03, None, 'wtOldC', 7); 0 < k < 4 and m.box(T[0] + .1, yy - .012, .05, T[2] - .1, yy + .012, .26, 'wtOldA')
        m.box(T[2] - .2, T[1] + .1, .1, T[2] - .07, T[3] - .1, .2, 'wtOldB'); m.box(T[2] - .19, T[1] + .12, .2, T[2] - .08, T[3] - .12, .22, 'hay')
        for u in (.35, .85, 1.35, 1.8): m.window(T, 'r', u, .32, .12, .1, None, 'travL')
        under(m, family_of('gateinn stable')); m.gable(T[0], T[1], T[2], T[3], zz, .32, 'y', 'wtOldB', .09); xx = (T[0] + T[2]) / 2; m.box(xx - .1, T[1] - .02, zz + .04, xx + .1, T[1] + .01, zz + .2, 'dark'); m.ball(xx, T[1] - .02, zz + .07, .09, 'hay', .6, 9)
        from animals import MULE, OX, quadruped
        put(m, quadruped, 1.5, -1.02, .02, pi / 2, k=MULE.height * FIGURE, stock=MULE, p=0, moves=False, coat='bark', dark='furL', blanket='ochre'); put(m, quadruped, 1.5, .1, .02, pi / 2, k=OX.height * FIGURE, stock=OX, p=.25, moves=False, coat='oxW', dark='oxWD')
        m.ball(.98, -1.3, .03, .15, 'hay', .7, 11); m.rod((.96, -1.25, .1), (1.08, -1.1, .46), .011, None, 'woodL', 5)
    if f >= 4: # the weigh house: a roof on four posts, and a long arm that nobody argues with twice
        H = (-1.88, -1.88, -.94, -.98); zz = .7
        for x in (H[0], H[2]): [(m.box(x - .05, yy - .05, 0, x + .05, yy + .05, .16, 'travA'), m.box(x - .04, yy - .04, .16, x + .04, yy + .04, zz, 'wtLimeP')) for yy in (H[1], H[3])]
        m.box(H[0], H[3] - .03, 0, H[2], H[3] + .03, .36, 'wtLimeP'); m.box(H[0] - .03, H[1] - .03, zz - .06, H[2] + .03, H[3] + .03, zz, 'wtOldC'); m.box(H[0], H[1], .014, H[2], H[3], .05, 'travA'); under(m, family_of('gateinn weigh')); m.hip(*H, zz, .3, .1)
        x, yy = -1.41, -1.43; m.rod((x, yy, zz), (x, yy, zz - .16), .014, None, 'iron', 6); m.rod((x - .36, yy - .1, zz - .2), (x + .42, yy + .1, zz - .15), .016, None, 'bronzeL', 7); m.rod((x - .33, yy - .09, zz - .2), (x - .33, yy - .09, .32), .007, None, 'iron', 5); m.turn(x - .33, yy - .09, .25, [(.02, 0), (.13, .05), (.12, .055)], 'bronzeL', 12); m.sack(x - .33, yy - .09, .29, 1.1); m.ball(x + .3, yy + .08, zz - .25, .05, 'wtLead', 1.2, 9); [m.rod((x + .3, yy + .08, zz - .17), (x + .3, yy + .08, zz - .22), .008, None, 'iron', 5)]
        [m.box(H[2] - .22, H[1] + .12 + .16 * k, .05, H[2] - .1, H[1] + .22 + .16 * k, .13 - .02 * k, 'basalt') for k in range(3)]; bale(m, -1.68, -1.16, .05, 1., 'wtDye'); bale(m, -1.46, -1.14, .05, 1., 'cream2')
    lamp(m, .32, g - .03, .32); lamp(m, -1.12, g - .03, .32)
    # the gate: two posts and a beam. The leaves stand open all day
    a, b = -.92, .72
    for x in (a + .1, b): m.box(x - .08, -1.95, 0, x + .08, -1.79, .84, 'wtLimeP'); m.box(x - .1, -1.97, 0, x + .1, -1.77, .15, 'wtRedP'); m.box(x - .1, -1.97, .84, x + .1, -1.77, .89, 'travL')
    m.box(a + .02, -1.93, .89, b + .08, -1.81, .97, 'wtOldC'); [m.box(x - .02, -1.78, .03, x + .02, -1.36, .62, 'wtOldB') for x in (a + .2, b - .1)]; m.lowwall((b + .1, -1.87), (1.88, -1.87), .34, 'wtLimeP')
    if f < 4: m.lowwall((-1.88, -1.87), (a, -1.87), .34, 'wtLimeP')
    f < 3 and m.lowwall((1.87, -1.8), (1.87, .5), .34, 'wtLimeP'); m.lowwall((-1.87, -.92 if f >= 4 else -1.8), (-1.87, .5), .34, 'wtLimeP'); lamp(m, b - .11, -1.86, .52); verge(m, INN_VERGE)

# ---------- the works of the shore ----------
def pans(m, f, v): # f: 1 flooded, 2 drying, 3 white, 4 heaps, 5 winter
    m.r.seed(6); m.ground(3, 'wtFlatM', .16, .012, .0); n = 3; floor, top = {1: ('wtBrineD', 'wtBrineL'), 2: ('wtBrineL', 'wtCrust'), 3: ('wtCrust', 'wtSaltW'), 4: ('wtClayP', 'wtCrust'), 5: ('wtGreenP', 'wtBrineD')}[f]; w = .79
    for i in range(n):
        for j in range(n):
            x0, y0 = -1.285 + i * .89, -1.285 + j * .89; x1, y1 = x0 + w, y0 + w
            for a, b, c, d in ((x0 - .05, y0 - .05, x1 + .05, y0), (x0 - .05, y1, x1 + .05, y1 + .05), (x0 - .05, y0, x0, y1), (x1, y0, x1 + .05, y1)): m.box(a, b, .02, c, d, .055 + .004 * ((i + j) % 2), 'wtClayP')
            m.box(x0, y0, .02, x1, y1, .03, floor); k = i * 3 + j
            if f == 1: [detail_strip(m, [(x0 + .1 + .2 * e, y0 + .16 + .19 * e), (x0 + .32 + .2 * e, y0 + .18 + .19 * e)], .014, 'wtBrineL', .032) for e in range(3)]
            if f in (2, 3, 4): # the crust begins at the edges
                for e in range((8, 22, 5)[f - 2]):
                    a, q = m.r.uniform(0, tau), (m.r.uniform(.6, 1) if f == 2 else m.r.uniform(.1, 1)); X, Y = (x0 + x1) / 2 + .36 * q * cos(a), (y0 + y1) / 2 + .36 * q * sin(a); t = m.r.uniform(.05, .1); m.prism([(X + t * cos(c) * m.r.uniform(.7, 1.2), Y + t * .8 * sin(c)) for c in [g * tau / 7 for g in range(7)]], .03, .034 + .002 * (e % 3), top if e % 3 else 'wtCrust')
            if f == 4: X, Y = x0 + .42, y0 + .42; m.turn(X, Y, .03, [(.25, 0), (.14, .11), (.05, .2), (.004, .22)], 'wtSaltW', 11); m.turn(X - .16, Y + .13, .03, [(.12, 0), (.05, .07), (.003, .1)], 'wtCrust', 9)
            if f == 5 and k % 2 == 0: detail_strip(m, [(x0 + .2, y0 + .4), (x0 + .5, y0 + .44)], .016, 'wtBrineL', .032)
            if j < 2: m.box(x0 + .34, y1 - .01, .02, x0 + .5, y1 + .11, .06, floor); m.box(x0 + .36, y1 + .035, .02, x0 + .48, y1 + .055, .14, 'wtOldB') # a small sluice
    m.rod((-.9, -1.4, .02), (.1, -1.38, .03), .013, None, 'woodL', 6); m.box(.09, -1.46, .012, .115, -1.3, .05, 'cut'); verge(m, ((-1.36, -1.42, .1), (1.42, 1.2, .12), (.3, 1.42, .08)))
    if f in (3, 4): [m.basket(-1.1 + .17 * k, 1.41, .012, 1.2, 'wtSaltW') for k in range(3)]
    if f == 5: m.logs(-.8, 1.4, -.1, 3, 1, .03, 'wtOldC', .012)
def oysterbed(m, f, v): # f: 1 bare stakes, 2 twigs, 3 full, 4 low water. All of it stands in the sea
    sea(m, 3); m.r.seed(2); low = f == 4
    if low: m.prism([(.9 * cos(a) * (1 + .06 * sin(3 * a)), .86 * sin(a) * (1 + .08 * cos(2 * a))) for a in [k * tau / 18 for k in range(18)]], .0, .006, 'wtFlatM'); [m.prism([(x + .13 * cos(a), y + .06 * sin(a)) for a in [k * tau / 9 for k in range(9)]], .006, .008, 'waterS') for x, y in ((.3, -.45), (-.4, .1), (.35, .5))]
    for i in range(3):
        for j in range(3):
            x, y = -.64 + .64 * i + .04 * ((i + j) % 2), -.62 + .62 * j; stake(m, x, y, high=.4 + .05 * ((i * 3 + j) % 3), twigs=0 if f == 1 else 9, old=f >= 3, seed=i + j)
            if not low: arc(m, x, y, .06 if f == 1 else .17, .5 + i, 2.6 + i, .015); arc(m, x, y, .06 if f == 1 else .17, 3.6 + i, 5.0 + i, .015)
        if f > 1: x = -.64 + .64 * i; detail_line(m, [(x + .02, -.62 + 1.24 * j / 6, .4 - .06 * sin(pi * (j % 3) / 3)) for j in range(7)], .0095, 'rope', 4)
    if low: m.basket(.05, -.25, .006, 1.5, 'wtCockle'); m.basket(.25, -.18, .006, 1.4, 'wtCockle'); [m.ball(m.r.uniform(-.7, .7), m.r.uniform(-.7, .7), .012, .022, ('wtCockle', 'wtSaltW', 'wtCockle')[k % 3], .5, 6) for k in range(26)]
def weir(m, f, v): # stakes and woven willow lead the eels into a long basket. The river runs along y. f: 1 empty, 2 full
    sea(m, 3); m.r.seed(7)
    from farms import wattle
    for s in (-1, 1):
        a, b = (s * 1.0, .02), (s * .2, .34); wattle(m, a, b, .24, 9); L = 8
        for k in range(L + 1): t = k / L; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; m.rod((x, y, -.02), (x + .01, y, .34 + .04 * (k * 5 % 3)), .021, .016, 'wet' if k % 3 else 'wtOldC', 6); m.cyl(x, y, 0, .03, .024, None, 'slime', 6); k % 2 and detail_strip(m, [(x - .02, y - .05), (x + .1 * -s, y - .1)], .015, 'waterCalm')
        for k in range(3): detail_strip(m, [(s * (.12 + .05 * k), .5 + .16 * k), (s * (.12 + .06 * k), .62 + .16 * k)], .016, 'waterWhite' if k == 0 else 'waterCalm')
        m.rod((s * .2, .34, -.02), (s * .2, .34, .52), .028, .024, 'wtOldC', 7)
    m.rod((-.24, .34, .46), (.24, .34, .46), .018, None, 'wtOldA', 6)
    if f == 1: m.rod((0, .3, .02), (0, .78, .0), .14, .1, 'cane', 12); m.rod((0, .295, .02), (0, .31, .02), .15, None, 'wtOldA', 12); m.rod((0, .285, .02), (0, .293, .02), .11, None, 'dark', 12); m.rod((0, .78, 0), (0, .92, .0), .09, .03, 'cane', 10); [m.rod((0, y, .012), (0, y + .02, .012), r, None, 'wtOldA', 12) for y, r in ((.45, .126), (.6, .115))]
    else: # it hangs in the frame, and it drips
        m.rod((0, .34, .32), (0, .8, .3), .13, .1, 'cane', 12); m.rod((0, .335, .32), (0, .35, .32), .15, None, 'wtOldA', 12); m.rod((0, .325, .32), (0, .333, .32), .115, None, 'fish', 12); [m.rod((x, .3, .3 + z), (x + .07, .33, .36 - z), .022, .01, 'fishL', 6) for x, z in ((-.07, 0), (0, .03), (-.04, .06), (.03, -.02))]; m.rod((0, .8, .3), (0, .92, .29), .1, .03, 'cane', 10); [m.rod((0, y, .315), (0, y + .02, .315), r, None, 'wtOldA', 12) for y, r in ((.5, .124), (.65, .116))]; [m.rod((x, .42, .46), (x * .6, .42, .4), .009, None, 'rope', 4) for x in (-.1, .1)]; drops(m, 0, .5, .16, 1, 7)
def shorehut(m, f, v): # f: 1 empty, 2 some baskets, 3 full. The gatherers sort and boil here
    m.r.seed(9); dress(m); m.prism([(-.96, -.7), (-.4, -.84), (.3, -.76), (.96, -.86), (.96, .95), (-.95, .95)], 0, .012, 'sand'); R = (-.86, .12, .16, .86); z = .42; m.box(*R[:2], 0, *R[2:], z, 'wtOldC'); boarded(m, R, 'frbl', .0, z, ('wtOldA', 'wtOldB', 'wtOldC'), .085); m.on(R, 'f', .36, .6, 0, .35, .016, .024, 'dark'); [m.on(R, 'f', a, a + .03, 0, .37, .016, .03, 'wtOldB') for a in (.33, .6)]
    under(m, family_of('shorehut')); works_roofs.thatch(m, family_of('shorehut'), *R, z, .36, 'x', 'wtOldC', .1)
    [m.pole(a, b, .46, .017, 'wtOldC') for a in (.36, .86) for b in (.2, .8)]; [m.box(.32, b - .05 + .1 * e, h, .9, b + .03 + .1 * e, h + .014, 'wtOldB') for b in (.28, .6) for h in (.16, .34) for e in (0, 1, 2)]; n = (0, 4, 8)[f - 1]
    for k in range(n): x, y, h = .47 + .27 * (k % 2), .32 + .34 * (k // 2 % 2), (.35, .175)[k // 4]; m.basket(x, y, h, 1.15); shells(m, x, y, h + .085, 1.4, ('wtMussel', 'wtCockle', 'wtMussel')[k % 3])
    # the heap of shells grows for as long as anybody remembers
    m.turn(-.66, -.42, .01, [(.27, 0), (.2, .07), (.09, .13), (.01, .15)], 'wtCockle', 12); [m.ball(-.66 + .24 * m.r.uniform(-1, 1), -.42 + .22 * m.r.uniform(-1, 1), .05 + .05 * m.r.random(), .024, ('wtSaltW', 'wtMussel', 'wtCockle')[k % 3], .6, 6) for k in range(26)]
    m.cyl(.1, -.34, .012, .06, .16, None, 'stone2', 9); m.box(.02, -.42, .06, .18, -.26, .075, 'soot'); m.turn(.1, -.34, .1, [(.08, 0), (.13, .06), (.13, .12), (.11, .12)], 'iron', 11); m.cyl(.1, -.34, .19, .2, .11, None, 'waterS', 11); [m.rod((.1 + .2 * cos(a), -.34 + .2 * sin(a), 0), (.1, -.34, .5), .012, None, 'wtOldC', 5) for a in (.4, 2.5, 4.6)]; m.rod((.1, -.34, .5), (.1, -.34, .3), .007, None, 'iron', 4)
    [m.rod((R[2] + .03, .2 + .07 * k, 0), (R[2] + .02, .22 + .07 * k, .5), .011, None, 'woodL', 5) for k in range(3)]; m.basket(.55, -.35, .012, 1.3, None if f == 1 else 'wtMussel'); m.basket(.76, -.44, .012, 1.2, None if f < 3 else 'wtCockle'); detail.pail(m, -.24, -.12, .012); m.box(-.3, -.62, .012, .0, -.52, .1, 'wtOldB')
def sauceyard(m, f, v): # f: 1 lids on, 2 the vats lie open to the sun, 3 the jars are full. Everybody knows where it is
    m.r.seed(4); dress(m); m.box(-.97, -.97, 0, .97, .97, .014, 'pavingT'); m.box(-.95, -.95, .014, .95, .18, .03, 'wtMortarP')
    for i in range(3):
        for j in range(2):
            x, y = -.62 + .52 * i, -.62 + .5 * j; m.box(x - .23, y - .22, .03, x + .23, y + .22, .085, 'wtLimeP'); m.box(x - .18, y - .17, .085, x + .18, y + .17, .09, 'wtSauceV' if (i + j) % 2 or f == 3 else 'fish')
            if f == 1 or (f == 2 and (i, j) == (2, 0)): [m.box(x - .19 + .13 * k, y - .2, .09, x - .07 + .13 * k, y + .2, .108, ('wtOldB', 'wtOldA', 'wtOldB')[k]) for k in range(3)]; m.ball(x + .05, y + .06, .12, .045, 'stone2', .7, 7); m.ball(x - .08, y - .06, .12, .04, 'stone2', .7, 7)
            else: [m.rod((x - .1 + .06 * k, y - .08 + .05 * (k % 3), .092), (x - .05 + .06 * k, y - .04 + .05 * (k % 3), .094), .014, .006, 'fishL', 5) for k in range(4) if not ((i + j) % 2 or f == 3)]; (i + j) % 2 and m.add([(x - .1, y - .05, .092), (x + .05, y - .09, .092), (x + .08, y - .06, .092), (x - .06, y - .02, .092)], [(0, 1, 2, 3)], 'clay')
    R = (-.92, .36, .92, .92); z = .5; m.box(R[0], R[3] - .05, 0, R[2], R[3], z, 'wtLimeP'); [m.box(x - .03, R[1], 0, x + .03, R[3], z, 'wtLimeP') for x in (R[0] + .03, R[2] - .03)]; m.on(R, 'b', 0, 1.84, 0, .13, 0, .012, 'wtRedP'); [m.on(R, s, 0, .56, 0, .13, 0, .012, 'wtRedP') for s in 'lr']; [m.rod((x, R[1] + .02, 0), (x, R[1] + .02, z), .026, None, 'wtOldC', 7) for x in (-.3, .3)]; m.box(R[0], R[1], z - .04, R[2], R[1] + .05, z + .01, 'wtOldA'); under(m, family_of('sauceyard')); m.gable(*R, z, .25, 'x', 'wtLimeP', .08)
    n = (4, 5, 14)[f - 1]; [m.jar(-.78 + .12 * (k % 14), .5 + .1 * (k % 2), .014, 1.35, ('clay', 'samian')[k % 3 == 1]) for k in range(n)]; f == 3 and [m.jar(.62 + .1 * (k % 3), .16 + .1 * (k // 3) - .02, .014, 1.3, 'clay') for k in range(6)]; m.basket(.8, -.72, .014, 1.35, 'fish' if f < 3 else None); m.basket(.8, -.5, .014, 1.3, 'wtSaltW'); m.rod((.72, .3, .014), (.6, .38, .56), .013, None, 'woodL', 6); m.rod((.7, .28, .02), (.72, .3, .1), .02, .03, 'wtSauceV', 6)

FIGURES = {'wade': wade, 'rake_wade': rake_wade, 'feel_wade': feel_wade, 'oyster_wade': oyster_wade, 'castnet': castnet, 'angler': angler, 'haulnet': haulnet, 'panrake': panrake, 'saucestir': saucestir,
           'adze': adze, 'pegs': pegs, 'tarbrush': tarbrush, 'sawpair': sawpair, 'launchpull': launchpull, 'launchpullB': lambda m, p: launchpull(m, p, 1), 'launchpullC': lambda m, p: launchpull(m, p, 2),
           'coaster': coaster, 'coaster_full': lambda m, p: coaster(m, p, True), 'coaster_pier': lambda m, p: coaster(m, p, True, 'moored'), 'coaster_rig': lambda m, p: coaster(m, p, False, 'bare'),
           'grainship': grainship, 'grainship_anchor': lambda m, p: grainship(m, p, True),
           'pedlar': pedlar, 'salt_basket': salt_basket, 'amphora_porter': amphora_porter, 'portclerk': clerk, 'mulepack': mulepack, 'muleled': lambda m, p: mulepack(m, p, dict(tunic='wine', skin='skinD', head='hat', belt='leather', hem='cream'))}
FRAMES = {'wade': 8, 'rake_wade': 6, 'feel_wade': 4, 'oyster_wade': 4, 'castnet': 6, 'angler': 4, 'haulnet': 6, 'panrake': 6, 'saucestir': 4,
          'adze': 6, 'pegs': 6, 'tarbrush': 4, 'sawpair': 6, 'launchpull': 6, 'launchpullB': 6, 'launchpullC': 6, 'pedlar': 8, 'salt_basket': 8, 'amphora_porter': 8, 'portclerk': 2, 'mulepack': 8, 'muleled': 8,
          'coaster': 4, 'coaster_full': 4, 'coaster_pier': 2, 'coaster_rig': 1, 'grainship': 4, 'grainship_anchor': 2}

# name: (function, size in tiles, stages, variants)
MODELS = {'slip': (slip, 4, [1, 2], 1), **{f'slip_{k}': (on_slip(k), 4, list(range(1, len(STEPS[k]) + 2)), 1) for k in STEPS},
          'port': (port, 4, [1, 2, 3, 4, 5], 1), 'portcrane': (crane, 4, list(range(1, 10)), 1), 'pier': (pier, 3, [1, 2], 1), 'breakwater': (breakwater, 2, [1, 2], 2),
          'gateinn': (gateinn, 4, [1, 2, 3, 4], 1),
          'pans': (pans, 3, [1, 2, 3, 4, 5], 1), 'oysterbed': (oysterbed, 2, [1, 2, 3, 4], 1), 'weir': (weir, 2, [1, 2], 1), 'shorehut': (shorehut, 2, [1, 2, 3], 1), 'sauceyard': (sauceyard, 2, [1, 2, 3], 1)}
TWO_SIDES = {'pans'} # nearly flat: opposite sides show nothing new

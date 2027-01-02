"""A trireme and a light liburna of 40 to 20 BCE, the same hulls on the slip, and the shed where they dry.

It stands on art/water.py (plan 34): that file gives the hull, its planks, the water line and the slip. One hull model
serves the stocks and the sea. The bow looks to -y. All oars of one side move together, and a blade goes under the sheet
of the water, so the sheet cuts it and nothing has to be drawn twice."""
import math
from math import cos, pi, sin, tau
from mathutils import Vector

import soldiers as men
import works_roofs, roof_families
from kit import S
from people import Build, body, put
from roof_steps import family_of
from sizes import TALL
from war_things import built, leaning, tools_of_building
from water import arc, FRESH, OLD, STEPS, KIND, Hull, deck, detail_line, detail_strip, frames, lap, line_to, mate, sea, skin, slip, spine, standing, stocks, furled, WAY
from work import stand

S.update({
    'warTarA': ('#3d3430', '#332a27', 9, ''), 'warTarB': ('#4b403a', '#3f3531', 11, ''), 'warTarS': ('#231c1a', '#1c1614', 9, ''), 'warHideA': ('#8a6547', '#76553b', 14, ''), 'warHideB': ('#a5825c', '#917050', 14, ''), 'warHideC': ('#6f5039', '#5e432f', 14, ''),
    'warOar0': ('#9a7a52', '#876a46', 12, ''), 'warOar1': ('#bd9c6c', '#a98a5c', 12, ''), 'warOar2': ('#dcc193', '#ccb081', 12, ''), 'warOarA': ('#c2a274', '#ad8e62', 12, ''), 'warOarB': ('#a98a60', '#957851', 12, ''), 'warOarW': ('#eadbb8', '#dccba4', 9, ''), 'warJarB': ('#a5835f', '#93724f', 9, ''), 'warCreamL': ('#e2d3ae', '#d2c198', 8, ''), 'warWetT': ('#191413', '#14100f', 9, ''), 'warRamB': ('#c49a48', '#a88038', 9, ''), 'warRamD': ('#8a6c30', '#735927', 9, ''), 'warMarine': ('#8f4a3a', '#7e3f32', 8, ''), 'warEyeW': ('#fbf5e4', '#efe6d0', 6, ''), 'warLineR': ('#9a4a3a', '#863f32', 8, ''),
})
TAR = ('warTarA', 'warTarB', 'warTarA', 'warTarS')
# long, wide, height amidships, rise of the bow and of the stern, planks
TRIREME = Hull(2.62, .185, .33, .1, .24, 8, .5, 0, .17, .24, 1)
LIBURNA = Hull(1.95, .16, .25, .09, .2, 6, .52, 0, .2, .26, 1)
KIND.update(trireme=TRIREME, liburna=LIBURNA)
STEPS.update(trireme=('keel', 'low', 'high', 'ribs', 'black'), liburna=('keel', 'high', 'ribs', 'black'))
# for each ship: rows of oars as (first and last place along the hull, how many, height above the water, reach outboard), and the outrigger
OARS = {'trireme': dict(deep=.1, box=(.2, .84), out=.075, rows=((.255, .76, 8, .075, .5), (.275, .78, 8, .15, .575), (.295, .8, 8, .245, .655)), crew=(.27, .755, 8)),
        'liburna': dict(deep=.085, box=(.22, .8), out=.045, rows=((.28, .73, 7, .085, .44), (.31, .76, 7, .175, .53)), crew=(.3, .7, 6))}

def fittings(m, h, kind, fresh=False):
    """What makes a war ship of a hull: the ram, the stem, the fan of boards at the stern, the box from which the upper oars pull, and hides against arrows."""
    D = OARS[kind]; k = 1 if kind == 'trireme' else .8; a, b = D['box']; wood = 'wtFreshB' if fresh else 'wtOldA'
    # the ram: three blades of bronze around the end of the keel, just at the water line
    y = h.y(0); z = h.z + D['deep'] + .012; tip = y - .13 * k
    m.rod((0, y + .16 * k, z - .012), (0, tip + .03, z), .058 * k, .042 * k, 'warRamD', 8)
    for dz, w in ((-.04, .042), (0, .062), (.04, .042)): m.add([(-.012, y + .1 * k, z + dz * k - .008), (.012, y + .1 * k, z + dz * k - .008), (w * k, tip, z + dz * k - .008), (-w * k, tip, z + dz * k - .008), (-.012, y + .1 * k, z + dz * k + .01), (.012, y + .1 * k, z + dz * k + .01), (w * k, tip, z + dz * k + .008), (-w * k, tip, z + dz * k + .008)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'warRamB')
    m.box(-.009, tip, z - .048 * k, .009, y + .06 * k, z + .05 * k, 'warRamB')
    # the stem goes up and rolls a little forward
    top = h.z + h.edge(0); P = [Vector((0, y + .02, z + .05)), Vector((0, y - .02, top - .02)), Vector((0, y - .025, top + .09 * k)), Vector((0, y - .065 * k, top + .16 * k)), Vector((0, y - .115 * k, top + .165 * k)), Vector((0, y - .125 * k, top + .12 * k))]
    for (p, q), (r, s) in zip(zip(P, P[1:]), ((.034, .032), (.032, .029), (.029, .026), (.026, .022), (.022, .016))): m.rod(p, q, r * k, s * k, wood, 7); m.ball(*q, s * k, wood, 1, 7)
    # the stern: boards that rise, bend over the man at the rudders and spread
    y, z = h.y(1), h.z + h.edge(1)
    for i, (x, up, over) in enumerate(((-.05, .27, .2), (-.018, .33, .25), (.018, .33, .22), (.05, .27, .17))):
        Q = [Vector((x * .3, y - .06, z - .05)), Vector((x * .5, y + .03 * k, z + .08 * k)), Vector((x * .8, y + .025 * k, z + (.08 + up * .5) * k)), Vector((x * 1.1, y - .04 * k, z + (.08 + up * .85) * k)), Vector((x * 1.6, y - over * .8 * k, z + (.08 + up) * k))]
        for j, (p, q) in enumerate(zip(Q, Q[1:])): m.rod(p, q, (.024, .021, .018, .015)[j] * k, (.021, .018, .015, .01)[j] * k, wood if i % 2 else ('wtFreshC' if fresh else 'wtOldB'), 6)
    # the box beside the hull, open below, with a beam at its front
    zb = lambda t: h.z + h.edge(t) - .035; n = 16; T = [a + (b - a) * i / n for i in range(n + 1)]; o = D['out']; X = lambda t: h.half(t) + o * min(1, (t - a) / .05 + .25, (b - t) / .05 + .25)
    for s in (-1, 1):
        for t, w in zip(T, T[1:]): m.add([(s * h.half(t) * .97, h.y(t), zb(t) + .03), (s * X(t), h.y(t), zb(t)), (s * X(w), h.y(w), zb(w)), (s * h.half(w) * .97, h.y(w), zb(w) + .03)], [(0, 1, 2, 3)], wood); m.add([(s * X(t), h.y(t), zb(t) - .012), (s * X(w), h.y(w), zb(w) - .012), (s * X(w), h.y(w), zb(w) + .034), (s * X(t), h.y(t), zb(t) + .034)], [(0, 1, 2, 3)], wood if fresh else 'wtOldC')
        detail_line(m, [(s * (X(t) + .003), h.y(t), zb(t) + .036) for t in T], .011, 'wtFreshC' if fresh else 'wtOldB', 5); detail_line(m, [(s * (X(t) + .003), h.y(t), zb(t) - .012) for t in T], .009, 'wtFreshS' if fresh else 'warTarS', 5)
        m.rod((s * h.half(a) * .5, h.y(a) - .005, zb(a) + .012), (s * (X(a + .05) + .05 * k), h.y(a) - .005, zb(a) + .012), .026 * k, None, wood, 6)
    return X, zb
def screens(m, h, kind, X, zb):
    """Hides on a rail over the box. Each has its own colour and one is patched: they are taken from the ships of last year."""
    D = OARS[kind]; a, b = D['box']; n = 11 if kind == 'trireme' else 8; a += .02; b -= .02; high = .085 if kind == 'trireme' else .06
    for s in (-1, 1):
        for i in range(n + 1): t = a + (b - a) * i / n; m.rod((s * X(t), h.y(t), zb(t) + .03), (s * X(t) * .985, h.y(t), zb(t) + .05 + high), .0085, None, 'wtOldC', 5)
        detail_line(m, [(s * X(t) * .985, h.y(t), zb(t) + .05 + high) for t in [a + (b - a) * i / n for i in range(n + 1)]], .0095, 'wtOldB', 5)
        for i in range(n):
            if (i * 5 + (s > 0)) % n == 3: continue # one hangs in the sun to dry
            t, w = a + (b - a) * (i + .04) / n, a + (b - a) * (i + .96) / n; low = .042 + .012 * (i * 3 % 3); q = lambda t, z: (s * (X(t) + .008), h.y(t), zb(t) + z)
            paint = ('warHideA', 'warHideB', 'warHideA', 'warHideC', 'wtSailS')[(i * 3 + (s > 0)) % 5]; m.add([q(t, low), q((t + w) / 2, low - .008), q(w, low + .006), q(w, .05 + high), q(t, .05 + high)], [(0, 1, 2, 3, 4)], paint)
            if i % 4 == 1: u, v = t + (w - t) * .3, t + (w - t) * .7; p = lambda t, z: (s * (X(t) + .012), h.y(t), zb(t) + z); m.add([p(u, low + .02), p(v, low + .024), p(v, low + .062), p(u, low + .058)], [(0, 1, 2, 3)], 'warHideC' if paint != 'warHideC' else 'warHideB')
def oars(m, h, kind, X, zb, sweep, drip=True):
    """sweep(side) gives, for all oars of a side: the angle along the hull, and the height of the blade over the water. None: they are drawn in."""
    D = OARS[kind]
    for level, (a, b, n, high, reach) in enumerate(D['rows']):
        for s in (-1, 1):
            go = sweep(s, level)
            if go is None: continue
            angle, blade = go; top = level == len(D['rows']) - 1
            for i in range(n):
                t = a + (b - a) * i / (n - 1); x = X(t) - .004 if top else h.half(t) * .96; P = Vector((s * x, h.y(t), high if not top else zb(t) + .016)); far = reach - x; tip = P + Vector((s * far * cos(angle), far * sin(angle), blade - P.z)); d = (tip - P).normalized(); paint = f'warOar{level + 3 - len(D["rows"])}' # each row has its own tone, the upper one is the lightest
                m.rod(P - d * .02, tip - d * .09, .0078, None, paint, 5); m.rod(tip - d * .1, tip - d * .075, .0085, .017, paint, 5); m.rod(tip - d * .075, tip, .0185, .017, 'warOarW' if (i * 3 + level) % 5 else 'warOar1', 5)
                if not top: m.rod(P - d * .004, P + d * .02, .017, .011, 'warHideC', 6) # a sleeve of leather keeps the sea out of the port
                if drip and blade < .0 and i % 2 == level % 2: w = P.lerp(tip, min(1, P.z / max(.001, P.z - tip.z))); detail_strip(m, [(w.x - .012, w.y + .012), (w.x + .016 * s, w.y + .042 * (1 if angle > 0 else -1))], .012, 'waterWhite')
def stroke(p, way=1):
    """Eight pictures: four in the water, four in the air. way -1 backs the ship. Angle + is towards the stern."""
    q = p % 1
    if q < .5: t = q / .5 + .125; a, z = -.5 + 1.0 * t, -.03 - .02 * sin(pi * t)
    else: t = (q - .5) / .5 + .125; a, z = .5 - 1.0 * min(1, t), .035 + .055 * sin(pi * min(1, t))
    return (a * way, z)
def leaving(m, h, kind, X, zb, p):
    """Small rings stay on the water where the blades of the upper row came out."""
    q = (p % 1 - .5) / .5
    if not 0 <= q < .75: return
    a, b, n, high, reach = OARS[kind]['rows'][-1]
    for s in (-1, 1):
        for i in range(0, n, 2):
            t = a + (b - a) * i / (n - 1); arc(m, s * (X(t) + (reach - X(t)) * .88), h.y(t) + (reach - X(t)) * .48 + .12 * q, .018 + .035 * q, .3 + i, 4.4 + i, .011, 'waterCalm')

ROWER = Build(hips=.032, chest=.074, neck=.022, jaw=.029, nose=.015, cut='crop', sleeve=.12)
SHIRTS = (dict(tunic='warRawG', skin='skin', hair='hair'), dict(tunic='warRaw', skin='skinL', hair='hairR', cut='curls'), dict(tunic='warRawB', skin='skinD', hair='hair'), dict(tunic='warRaw', skin='skin', hair='hairG', beard=True, cut='bald'), dict(tunic='warMoss', skin='skinL', hair='hair', cut='waves'))
def unmarked(q):
    """The note of a picture has no room for the faces of a whole crew, so the rowers have none."""
    for key in [k for k in q.p if k.startswith(('cheek_', 'nose_'))]:
        vs, fs = q.p.pop(key); V_, F_ = q.p.setdefault(key.split('_', 1)[1], ([], [])); n = len(V_); V_.extend(vs); F_.extend(tuple(i + n for i in f) for f in fs)
def rowers(m, h, kind, z, swing, sides=(-1, 1)):
    """The upper row: free men of the town, paid from April to October. The others sit below them and only their oars show."""
    a, b, n = OARS[kind]['crew']; x = .108 if kind == 'trireme' else .088
    for s in sides:
        w = swing(s)
        for i in range(n):
            look = dict(SHIRTS[(i * 3 + (s > 0) * 2) % 5]); cut = look.pop('cut', 'crop'); t = a + (b - a) * i / (n - 1)
            P = stand(Vector((-.045, -.13 + .09 * w, .15)), Vector((.045, -.13 + .09 * w, .15)), .14 - .58 * w, 0, (0, .0, .03), ((-.04, -.14, 0), (.04, -.14, 0)), nod=.05)
            put(m, lambda q: (body(q, P, shape=Build(**{**ROWER.__dict__, 'cut': cut}), belt='rope', **look), unmarked(q)), s * min(x, h.half(t) - .052), h.y(t), z, pi, 1)
def armed(m, x, y, z, rot, act='stand', p=0, who=men.soldier):
    def man(q):
        P, B, (c, n) = who(q, act, p); men.shield(q, c, n, 'long'); q.p['warMarine'] = q.p.pop('warField') # painted: a layer for the colour of the band would double the pictures of a ship
    put(m, man, x, y, z, rot, 1)

def warship(m, p, kind='trireme', act='row', water=True):
    """act: row, rest (oars level), shut (oars drawn in, nobody on board). She backs with the pictures of row in the other order, and without her wake."""
    h = KIND[kind]; D = OARS[kind]; big = kind == 'trireme'; deep = D['deep']; h.z = -deep if water else h.z
    spine(m, h, 'warTarA', .024 if big else .02, (.0, .02)); skin(m, h, None, TAR, None, n=30, inner='wtHullIn')
    for u, paint, r, t in ((.62, 'wtOldC', .0125, .015), (.78, 'warLineR', .0125, .19), (.86, 'warCreamL', .0085, .19)): h.run(m, u, r, paint, t, .985, .004) # the two bright lines stop before the eye
    if water: # what the sea touches stays wet and dark
        for k in range(26):
            t, w = .06 + .88 * k / 26, .06 + .88 * (k + 1) / 26
            for s in (-1, 1): m.add([h.at(t, .28, s, .004), h.at(w, .28, s, .004), h.at(w, .52, s, .004), h.at(t, .52, s, .004)], [(0, 1, 2, 3)], 'warWetT')
    for s, a, b, u in ((1, .33, .46, .64), (-1, .62, .73, .64)): m.add([h.at(a, u, s, .006), h.at(b, u, s, .006), h.at(b, u + .1, s, .006), h.at(a, u + .1, s, .006)], [(0, 1, 2, 3)], 'wtOldB') # a new plank that has no pitch yet
    for s in (-1, 1): # an old eye on the bow: five pixels wide, with two dark ones in it
        c, e = (Vector(h.at(t, .73, s, .016)) for t in (.115, .15)); al = (e - c).normalized() * (.066 if big else .056); up = Vector((0, 0, .05 if big else .043)); o = Vector((s * .006, 0, 0))
        m.add([c - al, c - al * .45 - up * .85, c + al * .5 - up * .85, c + al, c + al * .5 + up * .85, c - al * .45 + up * .85], [tuple(range(6))], 'warEyeW'); m.add([c + o - al * .3 - up * .42, c + o + al * .2 - up * .42, c + o + al * .2 + up * .5, c + o - al * .3 + up * .5], [(0, 1, 2, 3)], 'wtOldS')
    X, zb = fittings(m, h, kind); h.run(m, 1, .012, 'wtOldB', .0, 1, 0)
    deck(m, h, .14, .86, .09, ('wtHullIn', 'wtOldB'), 14) # boards over the bilge
    # decks fore and aft, and a gangway between the rowers
    zd = h.edge(.5) - .03; deck(m, h, .03, D['box'][0] + .015, zd, n=7); deck(m, h, D['box'][1] - .01, .97, zd, n=7); g = h.z + h.edge(.5) + (.085 if big else .06); A, B = h.y(D['box'][0] - .02), h.y(D['box'][1] + .02); N = 24
    for k in range(N): y0, y1 = A + (B - A) * k / N, A + (B - A) * (k + .92) / N; m.box(-.052, y0, g - .014, .052, y1, g, ('wtOldB', 'wtOldA', 'wtOldB', 'wtOldC')[k * 3 % 4])
    [m.rod((s * .045, A + (B - A) * k / 8, h.z + .1), (s * .045, A + (B - A) * k / 8, g - .012), .011, None, 'wtOldC', 5) for s in (-1, 1) for k in range(9)]
    if act != 'shut': screens(m, h, kind, X, zb)
    def sweep(s, level): # the lower rows are shorter, so they catch the water a hair later
        return None if act == 'shut' else (.04, .055 + .006 * sin(tau * p)) if act == 'rest' else stroke(p - .03 * level)
    oars(m, h, kind, X, zb, sweep)
    if act == 'row': leaving(m, h, kind, X, zb, p)
    if act != 'shut':
        rowers(m, h, kind, h.z + (.14 if big else .085), lambda s: 0 if act == 'rest' else stroke(p)[0] * 2)
        m.rod((.024, h.y(.37), g + .022), (.03, h.y(.56), g + .022), .026, .022, 'wtSailS', 7); [m.rod((.022, h.y(t), g + .022), (.022, h.y(t) + .012, g + .022), .029, None, 'rope', 7) for t in (.4, .46, .52)] # the sail, rolled up
        for s in (-1, 1): # the shields of the marines stand along the rail
            for t in ((.36, .52, .68) if big else (.4, .6)): leaning(m, s * (X(t) - .012), h.y(t), zb(t) + .115, 'warMarine', 'long', .82, (s, 0, .1))
        zs = h.z + zd + .1 * (h.edge(.88) - h.low); m.jar(.085, h.y(.875), zs, 1.0, 'warJarB'); m.turn(-.075, h.y(.87), zs, [(.05, 0), (.052, .02), (.03, .03), (.03, .0)], 'rope', 11)
        e = Vector((0, h.y(1) + .03, h.z + h.edge(1) + (.33 if big else .25))); f = .03 * sin(tau * p); m.add([e, e + Vector((.0, .15, .03 + f)), e + Vector((0, .14, -.07 + f)), e + Vector((0, .0, -.05))], [(0, 1, 2, 3)], 'warLineR')
        if act == 'rest': z = zb(.5) + .14; m.rod((-.0, h.y(.3), g + .3), (0, h.y(.42), g + .3), .006, None, 'rope', 4); m.add([(0, h.y(.325), g + .3), (0, h.y(.395), g + .3), (.004, h.y(.39), g + .14), (.004, h.y(.33), g + .14)], [(0, 1, 2, 3)], 'warRawG'); [m.rod((0, h.y(t), g), (0, h.y(t), g + .31), .009, None, 'wtOldC', 5) for t in (.3, .42)] # a tunic dries
    # the two rudders, and who stands on deck
    for s in (-1, 1):
        a = Vector((s * .07, h.y(.9), h.z + h.edge(.9) + .16)); b = Vector((s * (h.half(.88) + .035), h.y(.885), h.z + h.edge(.885) + .01)); d = (b - a).normalized(); e = b + d * (.2 if water else .1); u = Vector((0, 1, .3)).normalized() * .038; f = e + d * .17
        if act == 'shut': continue
        m.rod(a, e, .012, None, 'warOarB', 6); m.add([e - u * .5, e + u, f + u, f - u * .6], [(0, 1, 2, 3)], 'wtOldB'); m.add([e - u * .5 + X_ * .008, f - u * .6 + X_ * .008, f + u + X_ * .008, e + u + X_ * .008], [(0, 1, 2, 3)], 'wtOldB'); m.rod(b - Vector((0, .02, 0)), b + Vector((0, .02, 0)), .02, None, 'rope', 6)
    if act != 'shut':
        zs = h.z + zd + .1 * (h.edge(.92) - h.low); mate(m, standing((-.07, -.075, .25), (.07, -.075, .25), .08 + .05 * (sin(tau * p) if act == 'row' else 0)), 0, h.y(.93), zs, 0, tunic='warRaw', hem='warLineR', skin='skinD', beard=True, hair='hairG', belt='warRim', shape=ROWER, mantle='warCloakG')
        zf = h.z + zd + .1 * (h.edge(.12) - h.low); mate(m, standing((-.06, .02, .19), (.055, -.09, .4), .02, -.2, -.06), 0, h.y(.115), zf, 0, tunic='warRawG', hem='warWoad', skin='skinL', hair='hair', belt='warRim', shape=ROWER, head='cap')
        # who keeps the time: a piper amidships, with his back to the bow
        mate(m, stand(Vector((-.03, -.11, .31)), Vector((.03, -.11, .31)), .03 + .07 * (cos(tau * p) if act == 'row' else 0), 0, (0, .004, .188), nod=.02), 0, h.y(.74), g, 0, tunic='warWeld', hem='warRim', skin='skin', hair='hair', belt='warRim', shape=ROWER); [m.rod((s * .008, h.y(.74) - .06, g + .43), (s * .028, h.y(.74) - .17, g + .36), .0085, None, 'wtOldC', 5) for s in (-1, 1)]
        for t, r in ((.215, .1), (.475, .2)) if big else ((.26, .1),): armed(m, .0, h.y(t), g, r, 'stand', ((t * 100) % 4) / 4)
        for t, r in ((.32, -.15), (.6, .25)) if big else ((.45, -.2),): put(m, lambda q: men.soldier(q, 'cover', .25), 0, h.y(t), g, r, 1) # they kneel, so that the ship does not roll
    if water: lap(m, h, p * .5, False, deep, False)
SURGE = .026, .18 # she shoots ahead with each stroke: -SURGE[0] * cos(tau * (p - SURGE[1])) tiles along her length
def rigging(m, kind): # the mast stands only on a journey: one picture that lies on the ship
    h = KIND[kind]; big = kind == 'trireme'; h.z = -OARS[kind]['deep']; ym = h.y(.42); T = h.z + (1.95 if big else 1.6); m.rod((0, ym, h.z + .2), (0, ym, T), .022, .013, 'wood', 8); [m.cyl(0, ym, h.z + z, h.z + z + .025, .025, None, 'rope', 8) for z in (.7, 1.15)]
    furled(m, (0, ym - .02, T - .14), .92 if big else .7, .3, 0, 'wtSailS'); [line_to(m, (0, ym, T - .03), (s * h.half(.6) * .8, h.y(.6), h.z + h.edge(.6) + .02), 0, .0032) for s in (-1, 1)]
    line_to(m, (0, ym, T - .02), (0, h.y(.01), h.z + h.edge(0) + .06), 0, .0032); line_to(m, (0, ym, T - .02), (0, h.y(.97), h.z + h.edge(1)), 0, .0032)
X_ = Vector((1, 0, 0))
def afloat(kind, act, half=False, part='ship'):
    """part: the ship, her wake (which she has only when she goes ahead), or the mast. Both lie on the picture of the ship and are cut out by her."""
    rot = -pi / 4 if half else 0
    def draw(m, p):
        sea(m, 3.2); put(m, lambda q: warship(q, p, kind, act), k=1, rot=rot) # the hull lies still, so that its eight pictures weigh little. The game lets her surge: see SURGE
        if part == 'ship': return
        m.cover(); put(m, lambda q: rigging(q, kind) if part == 'mast' else (setattr(KIND[kind], 'z', -OARS[kind]['deep']), lap(q, KIND[kind], p, True, OARS[kind]['deep'], True)), k=1, rot=rot)
    return draw
def warslip(kind):
    """A layer on the slip of plan 34: the same steps as the other hulls. With the pitch come the ram, the box for the upper oars and the stern."""
    def draw(m, f, v):
        step = STEPS[kind][f - 1]; slip(m, 2 if step == 'black' else 1, 0, False); m.cover('shade'); put(m, stocks, WAY, .1, .06, kind=kind, step=step)
        if step == 'black': put(m, lambda q: fittings(q, KIND[kind], kind), WAY, .1, .06)
    return draw

# ---- the shed: the hull dries here from November to March. Rows of pillars, a slip in each bay, and one roof for two walls ----
BAY = 1.26
def shedslip(m, x, fresh=0): # an earth ramp that goes down to the water, with a greased bed of timber
    P = [(-1.96, .012), (-1.5, .03), (1.9, .2)]
    for (y0, z0), (y1, z1) in zip(P, P[1:]): m.add([(x - BAY / 2 + .06, y0, z0), (x + BAY / 2 - .06, y0, z0), (x + BAY / 2 - .06, y1, z1), (x - BAY / 2 + .06, y1, z1)], [(0, 1, 2, 3)], 'warSoilW')
    slope = lambda y: .03 + (y + 1.5) * .05
    for k in range(12): y = -1.45 + k * .28; m.rod((x - .3, y, slope(y) + .004), (x + .3, y + .02 * (-1) ** k, slope(y) + .004), .03, None, ('bark', 'wtOldC')[k % 2], 7)
    m.add([(x - .085, -1.95, .045), (x + .085, -1.95, .045), (x + .085, 1.8, slope(1.8) + .045), (x - .085, 1.8, slope(1.8) + .045)], [(0, 1, 2, 3)], 'wtOldA'); m.add([(x - .04, -1.95, .049), (x + .04, -1.95, .049), (x + .04, 1.8, slope(1.8) + .049), (x - .04, 1.8, slope(1.8) + .049)], [(0, 1, 2, 3)], 'warTarB')
def shed(m, f, v):
    """Its three bays are empty. Building, see shedsite: 11 the slips and the first pillars, 12 all pillars, beams and rafters."""
    m.ground(4, 'warTrodD', .16, .012, .03); n = 3; x0 = -BAY * n / 2; ys = [-1.42 + .62 * i for i in range(6)]; low, high = 1.0, 1.54
    for i in range(n): shedslip(m, x0 + BAY * (i + .5))
    for i in range(n + 1):
        x = x0 + BAY * i
        for k, y in enumerate(ys):
            top = low - .06 if f != 11 else (low - .06 if k > 3 else .5 if k == 3 and i % 2 else 0)
            if f == 11 and not top: m.box(x - .07, y - .07, 0, x + .07, y + .07, .09, 'warAshB'); continue
            m.box(x - .07, y - .07, 0, x + .07, y + .07, .09, 'warAshB'); m.cyl(x, y, .09, top, .05, .043, 'lime' if f < 11 else 'warAshC', 9)
            if f < 11: m.cyl(x, y, .09, .34, .053, .051, 'warLineR', 9)
            if top == low - .06: m.box(x - .07, y - .07, low - .06, x + .07, y + .07, low, 'warAshC')
        if f != 11: m.box(x - .045, ys[0] - .08, low, x + .045, 1.9, low + .05, 'wtOldA')
    m.box(x0 - .05, 1.86, 0, -x0 + .05, 1.93, .24, 'warAshB'); m.box(x0 - .04, 1.865, .24, -x0 + .04, 1.925, low if f != 11 else .52, 'lime')
    ya, yb = ys[0] - .16, 1.98
    if f == 12:
        for i in range(n):
            a, b = x0 + BAY * i, x0 + BAY * (i + 1); c = (a + b) / 2; m.rod((c, ya, high), (c, yb, high), .03, None, 'warBeamE', 6)
            for k in range(9): y = ya + .1 + (yb - ya - .15) * k / 8; [m.rod((e, y, low + .06), (c, y, high - .01), .02, None, 'warBeamL', 5) for e in (a, b)]; k % 2 or m.rod((a, y, low + .05), (b, y, low + .05), .022, None, 'warBeamE', 5)
    elif f < 11:
        roof_families.use(m, family_of('shipshed'))
        for i in range(n): # a saddle over each bay; between two of them a gutter of wood
            a, c, b = x0 + BAY * i, x0 + BAY * (i + .5), x0 + BAY * (i + 1)
            for y in (ys[0] - .03, 1.9): m.add([(a, y, low + .03), (b, y, low + .03), (c, y, high)], [(0, 1, 2)], 'wtOldB' if y < 0 else 'lime')
            works_roofs.slope(m, (a + (.03 if i else -.08), yb, low + (.05 if i else .01)), (a + (.03 if i else -.08), ya, low + (.05 if i else .01)), (c, ya, high + .03), (c, yb, high + .03), family_of('shipshed')); works_roofs.slope(m, (b - (.03 if i < n - 1 else -.08), ya, low + (.05 if i < n - 1 else .01)), (b - (.03 if i < n - 1 else -.08), yb, low + (.05 if i < n - 1 else .01)), (c, yb, high + .03), (c, ya, high + .03), family_of('shipshed')); works_roofs.ridge(m, (c, ya, high + .05), (c, yb, high + .05), family_of('shipshed'))
            if i: m.box(a - .035, ya - .03, low + .045, a + .035, yb, low + .07, 'wtOldC')
    if f > 10: tools_of_building(m, ((-1.55, -1.3), (.0, -1.55)), f == 12); return
    # life: oars on pegs, a pot of pitch over a small fire, wet tracks where a keel came in, and one man who scrapes the weed off
    for y in (-.72, .0, .62): m.rod((-x0 + .06, y, .62), (-x0 + .13, y, .64), .013, None, 'wtOldC', 5)
    for k in range(6): m.rod((-x0 + .075 + .012 * (k % 3), -1.0 + .03 * k, .645 + .018 * (k // 2)), (-x0 + .075 + .012 * (k % 3), .72 + .03 * k, .645 + .018 * (k // 2)), .0115, None, ('warOar1', 'warOar2', 'warOar0')[k % 3], 5); m.rod((-x0 + .08, -1.0 + .03 * k, .65 + .018 * (k // 2)), (-x0 + .08, -1.13 + .03 * k, .65 + .018 * (k // 2)), .022, .02, 'warOarW', 5)
    x, y = x0 + BAY + .3, -1.68; m.turn(x, y, .08, [(.05, 0), (.09, .05), (.09, .12), (.075, .12)], 'iron', 10); m.cyl(x, y, .185, .19, .075, None, 'wtPitch', 10); [m.rod((x + .12 * cos(a), y + .12 * sin(a), .012), (x + .03 * cos(a), y + .03 * sin(a), .07), .016, None, 'bark', 5) for a in (.4, 1.6, 2.8, 4, 5.3)]
    m.add([(x0 + BAY * 1.5 - .16, -1.97, .05), (x0 + BAY * 1.5 + .17, -1.97, .05), (x0 + BAY * 1.5 + .12, -.9, .078), (x0 + BAY * 1.5 - .12, -1.0, .075)], [(0, 1, 2, 3)], 'soilD')
    for k in range(9): m.rod((x0 - .2, -.9 + .02 * k, .03 + .035 * (k // 3)), (x0 - .16, .6 + .02 * k, .03 + .035 * (k // 3)), .011, None, ('warOarA', 'warOarB')[k % 2], 5) # oars that wait for new blades

SMALL_IN_SHED = None # warboats.py puts its boat here
def shedship(m, f, v):
    """A ship in one bay of the shed, as a layer, stern first, so that she can leave at once. f: the bay, 1 to 3. v: 0 a trireme, 1 a liburna, 2 a guard boat."""
    shed(m, 1, 0); m.cover('shade')
    if v == 2: SMALL_IN_SHED(m, BAY * (f - 2)); return
    kind = ('trireme', 'liburna')[v]; x = BAY * (f - 2); KIND[kind].z = 0; put(m, lambda q: warship(q, 0, kind, 'shut', water=False), x, -.1 if v else .1, .15, 0, 1.24)
    [m.rod((x + s * .42, y, .06), (x + s * .2, y, .4), .02, None, 'wtOldB', 6) for s in (-1, 1) for y in (-.8, .1, .9)]

FIGURES, FRAMES = {}, {}
for _kind in ('trireme', 'liburna'):
    for _half, _h in ((False, ''), (True, '_half')):
        for _k, _act, _part, _n in ((_kind, 'row', 'ship', 8), (_kind + '_rest', 'rest', 'ship', 2), ('wake_' + _kind, 'rest', 'wake', 4), ('mast_' + _kind, 'rest', 'mast', 1)):
            if _half and (_kind != 'trireme' or _act == 'rest' and _part == 'ship'): continue # a liburna is short enough to jump from side to side
            FIGURES[_k + _h] = afloat(_kind, _act, _half, _part)
            if _n != 8: FRAMES[_k + _h] = _n
NO_SHADE = {n for n in FIGURES if n.startswith(('wake_', 'mast_'))}
KINDS = {n: 'ship' for n in ('trireme', 'liburna', 'wake', 'mast')}
MODELS = {'shipshed': (shed, 4, (1,), 1), 'shedship': (shedship, 4, (1, 2, 3), 3), 'shedsite': (built(shed), 4, (1, 2), 1), **{f'slip_{k}': (warslip(k), 4, list(range(1, len(STEPS[k]) + 1)), 1) for k in ('trireme', 'liburna')}}
TWO_SIDES = {'shedsite'}

"""The two small boats of a fight on the water, and what a fire makes of the ship shed.

The guard boat of the town is the small sister of the liburna in warships.py: the same pitch, lines and eye, but open, with one
row of oars, no box beside the hull and no ram. Four row on each side, one steers, two have spears.

The raiders' boat is a lembus, built elsewhere and by other hands. What is found or written, and what is a guess, stands in
docs/research/56-the-boats-of-raiders.md. In short: one bank of oars, low sides, a broad hull and no ram are written; planks sewn with
cord and sealed with pitch are found. The low straight stem, the short curve of the stern, the stitches on the outside, ten oars and the mast that lies
in the boat are ours. Who comes in the game are crews without pay, or people from across a lake, so it is the boat of no one
people: no sign, no dark sail, and its men are dressed as other working men.

The bow looks to -y. Hull, oars and stroke come from water.py and warships.py, so both boats row in time with the large ships."""
from math import cos, sin, tau
from mathutils import Vector

import fire as flames
import public_ruins as remains
import soldiers as men
import warships
from fire import ash, beam, broken, heap, litter, salvage, tongue
from kit import S
from people import body, put
from sites import stones
from war_things import leaning
from warships import BAY, ROWER, SHIRTS, TAR, X_, armed, rowers, shed, stroke
from water import KIND, STEPS, WAY, Hull, arc, deck, detail_strip, frames, lap, line_to, mate, sea, skin, slip, spine, standing, stocks, furled
from work import stand

S.update({
    'warSewnA': ('#b98d5a', '#a1784a', 13, ''), 'warSewnB': ('#c79f6b', '#b08857', 13, ''), 'warSewnC': ('#a67c4d', '#8e683f', 13, ''), 'warSewnD': ('#d3b07e', '#bd9866', 12, ''),
    'warSeam': ('#3a2c24', '#2d221c', 9, ''), 'warStitch': ('#ecdcb4', '#dccb9f', 7, ''), 'warSplit': ('#e6c892', '#d2b27a', 10, ''), 'warHole': ('#1b1512', '#15100e', 6, ''),
})
GUARD = Hull(1.36, .15, .2, .07, .15, 5, .54, 0, .22, .26, 1)
RAID = Hull(1.66, .205, .165, .035, .085, 4, .66, 0, .27, .27, .5)
KIND.update(guardboat=GUARD, raidboat=RAID)
STEPS.update(guardboat=('keel', 'high', 'ribs', 'black'))
# first and last oar along the hull, how many, and how far they reach; how deep she lies
ROW = {'guardboat': (.31, .71, 4, .43), 'raidboat': (.27, .71, 5, .52)}
DEEP = {'guardboat': .07, 'raidboat': .06}
# warships.rowers() reads the places of its crew from here.
warships.OARS.update({kind: dict(crew=(a + .02, b + .02, n)) for kind, (a, b, n, _) in ROW.items()})

def oars(m, h, kind, angle, blade, gone=(), broken_=()):
    """One row, over the edge of the hull, in a loop of rope on a peg. gone, broken_: (side, number) of oars that a fight took."""
    a, b, n, reach = ROW[kind]; raid = kind == 'raidboat'
    for s in (-1, 1):
        for i in range(n):
            t = a + (b - a) * i / (n - 1); x = h.half(t) - .004; P = Vector((s * x, h.y(t), h.z + h.edge(t) + .016)); far = reach - x
            m.rod(P - Vector((0, -.018, .012)), P + Vector((0, .018, .022)), .0075, None, 'wtOldC', 5)
            if (s, i) in gone: continue
            tip = P + Vector((s * far * cos(angle), far * sin(angle), blade - P.z)); d = (tip - P).normalized(); paint = 'warOar2' if not raid else 'warOarB'; inner = P - d * .1
            if (s, i) in broken_:
                e = P + d * far * .45; m.rod(inner, e, .0095, None, paint, 5); m.rod(e, e + d * .05 + Vector((0, 0, .015)), .009, .002, 'warSplit', 4); continue
            m.rod(inner, tip - d * .1, .0092, None, paint, 5); m.rod(tip - d * .11, tip - d * .08, .0095, .019, paint, 5); m.rod(tip - d * .08, tip, .0205, .018, ('warOarW' if (i * 3) % 5 else 'warOar1') if not raid else ('warOarA', 'warOar1')[i % 2], 5)
            if blade < 0 and i % 2 == 0: w = P.lerp(tip, min(1, P.z / max(.001, P.z - tip.z))); detail_strip(m, [(w.x - .012, w.y + .012), (w.x + .016 * s, w.y + .042 * (1 if angle > 0 else -1))], .012, 'waterWhite')
def leaving(m, h, kind, p): # small rings where the blades came out
    q = (p % 1 - .5) / .5
    if not 0 <= q < .75: return
    a, b, n, reach = ROW[kind]
    for s in (-1, 1):
        for i in range(0, n, 2): t = a + (b - a) * i / (n - 1); x = h.half(t); arc(m, s * (x + (reach - x) * .88), h.y(t) + (reach - x) * .48 + .12 * q, .018 + .035 * q, .3 + i, 4.4 + i, .011, 'waterCalm')

def rudder(m, h, s, t=.9, water=True, paint='warOarB'):
    a = Vector((s * .06, h.y(t), h.z + h.edge(t) + .17)); b = Vector((s * (h.half(t) + .03), h.y(t) - .01, h.z + h.edge(t) + .012)); d = (b - a).normalized(); e = b + d * .14; u = Vector((0, 1, .3)).normalized() * .034; f = e + d * .15
    m.rod(a, e, .0115, None, paint, 6); [m.add([e - u * .5 + o, e + u + o, f + u + o, f - u * .6 + o], [(0, 1, 2, 3)][::1], 'wtOldB') for o in (Vector((0, 0, 0)), X_ * .008)]; m.rod(b - Vector((0, .018, 0)), b + Vector((0, .018, 0)), .019, None, 'rope', 6)
def benches(m, h, kind, paint):
    a, b, n, _ = ROW[kind]
    for i in range(n): t = a + .055 + (b - a) * i / (n - 1); w = h.half(t) * .95; z = h.z + h.edge(t) - .05; m.box(-w, h.y(t) - .02, z, w, h.y(t) + .02, z + .016, paint[i % len(paint)])
def hole(m, h, t, u, s, wide=.055): # planks stove in: a dark gap with pale splinters around it
    n = 8; c = Vector(h.at(t, u, s, .006)); al = (Vector(h.at(t + .03, u, s, .006)) - c).normalized(); up = (Vector(h.at(t, u + .1, s, .006)) - c).normalized(); o = Vector((s * .004, 0, 0)); P = [c + al * wide * cos(k * tau / n) * (1.3 if k % 2 else .9) + up * wide * .72 * sin(k * tau / n) * (1 if k % 3 else 1.4) for k in range(n)]
    m.add([p + o for p in P], [tuple(range(n))[::s]], 'warHole')
    for k in range(n): m.rod(P[k] + o, P[k].lerp(c, -.45) + o * 2, .014, .003, 'warSplit', 4)
    for u_, a, e in ((.95, -.1, -.015), (.78, .02, .11), (.62, -.09, -.02)): # planks that sprang loose: under the pitch the wood is pale
        p, q = Vector(h.at(t + a, u_, s, .012)), Vector(h.at(t + e, u_, s, .012)); q += Vector((s * .045, 0, .012)) if a < 0 else Vector((0, 0, 0)); p += Vector((s * .045, 0, .012)) if a > 0 else Vector((0, 0, 0)); m.rod(p, q, .0165, .0165, 'warSplit', 4)
    for k in (-1, 0, 1): b = Vector(h.at(t + .022 * k, 1, s, .004)); m.rod(b, b + Vector((s * (.03 + .015 * k), .012 * k, .05 + .02 * (k % 2))), .012, .003, 'warSplit', 4) # the edge is broken too
def afloat_bits(m, h, s, p): # what came off lies beside her
    y = .012 * sin(tau * p); a = Vector((s * .46, -.2 + y, .004)); m.rod(a, a + Vector((s * .05, .2, .0)), .016, None, 'warSplit', 4); b = Vector((s * .4, .24 - y, .004)); m.rod(b, b + Vector((s * .1, .12, 0)), .009, None, 'warOar1', 5); m.rod(b + Vector((s * .1, .12, 0)), b + Vector((s * .145, .175, 0)), .019, None, 'warOarW', 5)
    for q in (a, b): arc(m, q.x + s * .03, q.y + .08, .1 + .012 * sin(tau * p), .4, 2.5, .01, 'waterCalm')

def bails(m, h, t, z, p, tunic): # one empties her with a pail, over the side
    out = p % 1 >= .5; hands = ((-.03, -.13, .12), (.03, -.13, .12)) if not out else ((.07, -.15, .3), (.13, -.13, .29)); H = {}
    def man(q): H.update(body(q, stand(Vector(hands[0]), Vector(hands[1]), .62 if not out else .16, -.1 if not out else -.55, (0, .02, .17), nod=.2), shape=ROWER, tunic=tunic, belt='rope', skin='skinL', hair='hair')); c = (Vector(hands[0]) + Vector(hands[1])) / 2; d = Vector((.25, -.5, -.8) if out else (0, -.3, -1)).normalized(); q.rod(c, c + d * .075, .04, .03, 'wood', 9); q.rod(c + d * .012, c + d * .024, .0415, None, 'iron', 9)
    put(m, man, 0, h.y(t), z, 0, 1)
    if out: [m.ball(.17 + .035 * k, h.y(t) - .19 - .012 * k, .17 - .045 * k - .01 * k * k, .014, 'foam' if k % 2 else 'water', 1.1, 5) for k in range(4)]

def guard(m, p, act='row', water=True):
    """act: row, rest (oars level, they wait), hurt (after a fight, she lies still), shut (dry, without oars or people)."""
    h = GUARD; kind = 'guardboat'; h.z = -DEEP[kind] - (.02 if act == 'hurt' else 0) if water else h.z; live = act != 'shut'; g = h.z + .07
    spine(m, h, 'warTarA', .02, (.0, .02)); skin(m, h, None, TAR, None, n=26, inner='wtHullIn')
    h.run(m, .74, .0115, 'warLineR', .08, .985, .004); h.run(m, .88, .0085, 'warCreamL', .08, .985, .004); h.run(m, 1, .0125, 'wtOldB', 0, 1, 0)
    for s in (-1, 1): # the same eye, smaller
        c, e = (Vector(h.at(t, .7, s, .014)) for t in (.12, .16)); al = (e - c).normalized() * .046; up = Vector((0, 0, .036)); o = Vector((s * .005, 0, 0))
        m.add([c - al, c - al * .45 - up * .85, c + al * .5 - up * .85, c + al, c + al * .5 + up * .85, c - al * .45 + up * .85], [tuple(range(6))], 'warEyeW'); m.add([c + o - al * .3 - up * .5, c + o + al * .25 - up * .5, c + o + al * .25 + up * .5, c + o - al * .3 + up * .5], [(0, 1, 2, 3)], 'wtOldS')
    for a, b, s in ((.4, .52, 1), (.55, .66, -1)): m.add([h.at(a, .5, s, .006), h.at(b, .5, s, .006), h.at(b, .62, s, .006), h.at(a, .62, s, .006)], [(0, 1, 2, 3)], 'wtOldB') # a new plank on each side
    fittings(m, h)
    deck(m, h, .16, .84, .065, ('wtHullIn', 'wtOldB'), 11); zd = h.edge(.5) - .045; deck(m, h, .03, .22, zd, n=5); deck(m, h, .8, .97, zd, n=5); benches(m, h, kind, ('wtOldB', 'wtOldA'))
    if not live: return
    gone, half = (((1, 1), (-1, 2)), ((1, 2), (-1, 0))) if act == 'hurt' else ((), ())
    oars(m, h, kind, *(stroke(p) if act == 'row' else (.04, .045 + .006 * sin(tau * p)) if act == 'rest' else (.3, .01)), gone, half)
    if act == 'row': leaving(m, h, kind, p)
    rowers(m, h, kind, g, lambda s: stroke(p)[0] * 2 if act == 'row' else .25 if act == 'hurt' else 0)
    for s in (-1, 1): rudder(m, h, s, paint='warOar1')
    zs = h.z + zd + .1 * (h.edge(.92) - h.low); mate(m, standing((-.06, -.08, .25), (.06, -.08, .25), .08 + .05 * (sin(tau * p) if act == 'row' else 0)), 0, h.y(.925), zs, 0, tunic='warWoad', hem='warCreamL', skin='skinD', hair='hair', belt='warRim', shape=ROWER, head='cap')
    # two spears: one in the bow, one before the steersman. The shield of the first hangs at the rail behind him, so that the eye stays free
    put(m, lambda q: men.spearman(q, 'stand', .25), 0, h.y(.165), h.z + zd + .1 * (h.edge(.165) - h.low), .15, 1)
    for s in (-1, 1): leaning(m, s * (h.half(.275) + .012), h.y(.275), h.z + h.edge(.275) + .03, 'warMarine', 'long', .7, (s, 0, .1))
    if act != 'hurt': armed(m, 0, h.y(.79), h.z + zd, -.25, 'stand', .6, men.spearman)
    else: bails(m, h, .5, g, p, 'warRaw')
    m.rod((-.02, h.y(.3), g + .02), (.03, h.y(.72), g + .02), .009, None, 'warAsh', 5) # a spare spear on the boards
    e = Vector((0, h.y(1) + .01, h.z + h.edge(1) + .16)); f = .02 * sin(tau * p); m.add([e, e + Vector((0, .11, .025 + f)), e + Vector((0, .1, -.05 + f)), e + Vector((0, 0, -.04))], [(0, 1, 2, 3)], 'warLineR')
    if act == 'hurt': hole(m, h, .47, .9, 1, .085); hole(m, h, .55, .9, -1, .085); [m.rod(h.at(t, .8, s, .0), Vector(h.at(t, .8, s, .0)) + Vector((s * .1, -.05, .13)), .006, None, 'warAsh', 4) for t, s in ((.34, 1), (.68, -1), (.3, -1))] # javelins that stuck
def fittings(m, h, fresh=False):
    """A stem that stands up and a stern that curls over: a small boat has one board where a ship has a fan of them. She has no ram."""
    wood = 'wtFreshB' if fresh else 'wtOldA'; top = h.z + h.edge(0); P = [Vector((0, h.y(0) + .015, h.z + .06)), Vector((0, h.y(0) - .015, top)), Vector((0, h.y(0) - .03, top + .06)), Vector((0, h.y(0) - .055, top + .105))]
    for a, b, r in zip(P, P[1:], (.026, .024, .02)): m.rod(a, b, r, r * .9, wood, 7)
    m.ball(*P[-1], .021, wood, 1, 7); y, z = h.y(1), h.z + h.edge(1); Q = [Vector((0, y - .05, z - .05)), Vector((0, y + .02, z + .05)), Vector((0, y + .015, z + .13)), Vector((0, y - .03, z + .19)), Vector((0, y - .09, z + .205))]
    for a, b, r in zip(Q, Q[1:], (.026, .023, .019, .016)): m.rod(a, b, r, r * .85, wood, 7)
    m.ball(*Q[-1], .021, 'wtOldB' if not fresh else 'wtFreshC', 1, 7)

SEWN = ('warSewnA', 'warSewnC', 'warSewnB', 'warSewnC')
CREW = (dict(tunic='warDrabC', skin='skin', hair='hair'), dict(tunic='warMoss', skin='skinL', hair='hairR', beard=True), dict(tunic='warRawB', skin='skinD', hair='hair', head='cap'), dict(tunic='warWornO', skin='skinL', hair='hairG', beard=True), dict(tunic='warRawG', skin='skin', hair='hair', cut='waves'))
def their_rowers(m, h, z, swing):
    old = list(SHIRTS); warships.SHIRTS = tuple(CREW)
    try: rowers(m, h, 'raidboat', z, swing)
    finally: warships.SHIRTS = tuple(old)
def raid(m, p, act='row', water=True):
    """act: row, rest, hurt."""
    h = RAID; kind = 'raidboat'; h.z = -DEEP[kind] - (.02 if act == 'hurt' else 0); g = h.z + .045
    spine(m, h, 'warSewnC', .021, (.0, .0)); skin(m, h, None, SEWN, h.water, n=28, inner='warSewnC')
    # black pitch runs along each seam, and the cord goes over it in short stitches
    for j in (2, 3):
        u = j / h.planks; h.run(m, u, .0105, 'warSeam', .02, .98, .0, 30)
        for s in (-1, 1):
            for k in range(26): t = .045 + .035 * k; m.rod(h.at(t, u - .075, s, .007), h.at(t + .006, u + .075, s, .007), .0062, None, 'warStitch', 4)
    h.run(m, 1, .0135, 'warSewnD', 0, 1, 0)
    # a plain stem, straight and a little forward, that ends just above the edge; the stern comes up in a short curve and stops
    y, z = h.y(0), h.z + h.edge(0); a, b = Vector((0, y + .035, z - .13)), Vector((0, y - .045, z + .03)); m.rod(a, b, .026, .024, 'warSewnC', 6); m.rod(b, b + (b - a).normalized() * .007, .022, None, 'cut', 6)
    y, z = h.y(1), h.z + h.edge(1); P = [Vector((0, y - .05, z - .09)), Vector((0, y + .012, z - .01)), Vector((0, y + .035, z + .035)), Vector((0, y + .038, z + .075))]
    for a, b, q in zip(P, P[1:], (.026, .024, .021)): m.rod(a, b, q, q * .92, 'warSewnC', 6)
    frames(m, h, (.2, .32, .44, .56, .68, .8), 'warSewnD', .0); deck(m, h, .2, .8, .04, ('warSewnC', 'warSewnA'), 10); zd = h.edge(.5) - .05; deck(m, h, .05, .2, zd, ('warSewnA', 'warSewnB'), 5); deck(m, h, .8, .95, zd, ('warSewnA', 'warSewnB'), 5); benches(m, h, kind, ('warSewnD', 'warSewnB'))
    # the mast lies down in the boat, on two crutches, with its sail rolled on it
    for t in (.24, .78): [m.rod((s * .035, h.y(t), h.z + .05), (-s * .03, h.y(t), h.z + .285), .0095, None, 'wtOldC', 5) for s in (-1, 1)]
    zm = h.z + .265; m.rod((0, h.y(.14), zm + .01), (0, h.y(.86), zm + .02), .017, .013, 'warSewnD', 7); N = 7
    for k in range(N): t = .3 + .42 * k / N; m.rod((.006, h.y(t), zm + .03), (.0, h.y(t + .42 / N), zm + .03), .027 + .006 * (k % 2), .031 - .005 * (k % 3), ('wtSailP', 'wtSailS', 'wtSailS')[k % 3], 8); m.rod((0, h.y(t), zm + .027), (0, h.y(t) + .012, zm + .027), .036, None, 'rope', 7)
    gone, half = (((1, 3), (-1, 1)), ((1, 1), (-1, 3), (-1, 4))) if act == 'hurt' else ((), ())
    oars(m, h, kind, *(stroke(p) if act == 'row' else (.06, .04 + .006 * sin(tau * p)) if act == 'rest' else (.3, .01)), gone, half)
    if act == 'row': leaving(m, h, kind, p)
    their_rowers(m, h, g, lambda s: stroke(p)[0] * 2 if act == 'row' else .25 if act == 'hurt' else 0)
    rudder(m, h, 1, .885, paint='warOarA')
    zs = lambda t: h.z + zd + .1 * (h.edge(t) - h.low)
    for x, t in ((.085, .2), (-.08, .765)): leaning(m, x, h.y(t), zs(t) + .025, 'warWeather', 'round', .9, (.1, -.15, 1)) # two old round shields lie on the boards
    mate(m, standing((-.05, -.07, .25), (.09, -.05, .24), .08 + .05 * (sin(tau * p) if act == 'row' else 0)), 0, h.y(.9), zs(.9), 0, tunic='warWornB', hem='warWeld', skin='skin', hair='hairG', beard=True, belt='rope', shape=ROWER)
    put(m, lambda q: men.roadman(q, 'stand', .25, 'B'), 0, h.y(.135), zs(.135), .2, 1)
    if act == 'hurt': bails(m, h, .5, g, p, 'warRawB'); hole(m, h, .33, .86, 1, .09); hole(m, h, .5, .86, -1, .09); [m.rod(h.at(t, .85, s, 0), Vector(h.at(t, .85, s, 0)) + Vector((s * .1, -.05, .13)), .006, None, 'warAsh', 4) for t, s in ((.3, 1), (.7, -1), (.62, 1))]
    else: put(m, lambda q: men.roadman(q, 'stand', .7, 'C'), 0, h.y(.8), zs(.8), -.2, 1)
    m.jar(-.06, h.y(.85), zs(.85), .9, 'clay')

def listing(q, a): # she leans to one side. The lines on the water stay level
    c, s = cos(a), sin(a)
    for paint, (V, _) in q.p.items():
        if not paint.startswith('water'): V[:] = [(x * c + z * s, y, z * c - x * s) for x, y, z in V]
BOATS = {'guardboat': guard, 'raidboat': raid}
def afloat(kind, act, part='ship'):
    def draw(m, p):
        h = KIND[kind]; sea(m, 2.6)
        def ship(q):
            BOATS[kind](q, p, act)
            if act == 'hurt': listing(q, .15 if kind == 'guardboat' else -.15); afloat_bits(q, h, 1, p); afloat_bits(q, h, -1, p + .4)
            lap(q, h, p * .5, False, -h.z, False)
        put(m, ship, k=1)
        if part == 'ship': return
        m.cover(); put(m, lambda q: lap(q, h, p, True, DEEP[kind], True) if part == 'wake' else rigging(q, h), k=1)
    return draw
def rigging(m, h): # for a journey: a short mast with its sail bound up
    y = h.y(.46); T = h.z + 1.12; m.rod((0, y, h.z + .12), (0, y, T), .019, .011, 'wood', 8); m.cyl(0, y, h.z + .6, h.z + .625, .022, None, 'rope', 8); furled(m, (0, y - .02, T - .1), .52, .3, 0, 'wtSailS')
    [line_to(m, (0, y, T - .03), (s * h.half(.62) * .9, h.y(.62), h.z + h.edge(.62) + .02), 0, .0032) for s in (-1, 1)]; line_to(m, (0, y, T - .02), (0, h.y(.01), h.z + h.edge(0) + .06), 0, .0032); line_to(m, (0, y, T - .02), (0, h.y(.97), h.z + h.edge(1)), 0, .0032)

def guardslip(m, f, v): # as warships.warslip(): keel, planks, ribs, pitch
    step = STEPS['guardboat'][f - 1]; slip(m, 2 if step == 'black' else 1, 0, False); m.cover('shade'); put(m, stocks, WAY, .1, .06, kind='guardboat', step=step)
    if step == 'black': put(m, lambda q: (fittings(q, GUARD, True), benches(q, GUARD, 'guardboat', ('wtFreshC', 'wtFreshB')), GUARD.run(q, .74, .0115, 'warLineR', .08, .985, .004)), WAY, .1, .06)
def dry(m, x): # in a bay of the shed, as shedship() in warships.py, with her oars laid across the benches
    def boat(q):
        GUARD.z = 0; guard(q, 0, 'shut', water=False)
        for i in range(8): a = -.07 + .02 * i; q.rod((a, GUARD.y(.24), .175 + .008 * (i % 3)), (a * .8, GUARD.y(.74), .175 + .008 * (i % 2)), .009, None, ('warOar1', 'warOar2')[i % 2], 5); q.rod((a, GUARD.y(.24), .175 + .008 * (i % 3)), (a, GUARD.y(.24) - .08, .176 + .008 * (i % 3)), .019, .017, 'warOarW', 5)
    put(m, boat, x, -.55, .11, 0, 1.24); [m.rod((x + s * .36, y, .05), (x + s * .17, y, .29), .02, None, 'wtOldB', 6) for s in (-1, 1) for y in (-.95, -.15)]
warships.SMALL_IN_SHED = dry

# ---- the shed burns ----
def shedfire(m, f, v):
    """Low fire in the roofs of all three bays, so that one sees it from every side: where a roof has fallen in, at the edge, and under the gable."""
    shed(m, 1, 0); m.cover(); r = m.r; r.seed(31); beat = v / flames.FLAMES; x0 = -BAY * 1.5; low, high = 1.0, 1.54; up = (high + .03 - low) / (BAY / 2); nz = Vector((-up, 0, 1)).normalized()
    def patch(x, y, side, t, big): # t: 0 at the eaves, 1 at the ridge. side: -1 or +1 of the bay
        c = x + side * BAY / 2 * (1 - t); z = low + (high + .03 - low) * t; n = Vector((-side * -up, 0, 1)).normalized(); n.x = side * abs(n.x); s = Vector((-side, 0, up)).normalized(); base = Vector((c, y, z)) + n * .06
        for i in range(-3, 4): a, b = r.uniform(-.05, .03), (.08, .16, .24, .28, .22, .15, .07)[i + 3] * r.uniform(.85, 1.15) * big; m.add([base + Vector((0, (i + q) * .078, 0)) + s * w for q, w in ((-.5, a), (.5, a), (.5, b), (-.5, b))], [(0, 1, 2, 3)[::-side]], 'char' if abs(i) < 3 else 'soot')
        for i in (-2, 0, 2): a = base + Vector((0, i * .078, 0)) + n * .01; m.rod(a + s * .01, a + s * .2 * big, .018, None, 'charL', 5) # rafters in the gap
        for d, w, k in ((-.13, .03, .13), (-.02, .07, .2), (.08, .02, .15), (.17, .05, .1)): tongue(m, tuple(base + Vector((0, d * big, 0)) + s * w + n * .02), k * big, beat + r.random())
    for i, (y, side, t, big) in enumerate(((-.9, -1, .4, 1.3), (.9, 1, .5, 1.5), (.1, -1, .55, 1.6), (-.95, 1, .35, 1.25), (1.1, -1, .4, 1.35), (-.1, 1, .45, 1.55))): patch(x0 + BAY * (i // 2 + .5), y, side, t, big)
    for i, y in ((0, -1.47), (2, -1.47), (1, 1.93), (2, 1.93)): # the boards of the gable
        k_ = -1 if y < 0 else 1; c = x0 + BAY * (i + .5)
        for j in range(5): u = -.2 + .1 * j; m.box(c + u - .05, min(y, y + .012 * k_), low + .06, c + u + .05, max(y, y + .012 * k_), low + (.16, .25, .34, .27, .18)[j], ('soot', 'char', 'char', 'char', 'soot')[j]) # burnt boards and smoke
        for d, k in ((-.16, .11), (.02, .17), (.15, .1)): tongue(m, (x0 + BAY * (i + .5) + d, y + (-.03 if y < 0 else .03), low + .1), k, beat + r.random())
    for i, y in ((1, -.8), (2, .44), (3, -.18)): x = x0 + BAY * i; [tongue(m, (x + d, y - .02, .1), k, beat + r.random()) for d, k in ((-.06, .1), (.03, .15), (.09, .08))] # burning roof that fell between the pillars

def tile(m, x, y, z, a): # a flat roof tile with its two raised edges, as it fell
    c, s = cos(a), sin(a); P = lambda u, v, w: (x + u * c - v * s, y + u * s + v * c, z + w + .25 * v); m.add([P(-.045, -.065, .02), P(.045, -.065, .02), P(.045, .065, .02), P(-.045, .065, .02)], [(0, 1, 2, 3)], ('terra', 'tileB', 'tileA')[int(a * 5) % 3])
    for u in (-.045, .045): m.rod(P(u, -.065, .026), P(u, .065, .026), .012, None, 'terra', 5)
RUIN = -BAY * 1.5, BAY * 1.5
def ruin4(m, f, v):
    """What is left of the ship shed. Its pillars were of brick under lime, so most still stand, black above and white below. The roofs lie in the bays,
    and the greased timber of the slips has burnt to stripes of ash. Of all buildings of this size only the shed can burn."""
    m.r.seed(9); m.ground(4, 'warTrodD', .16, .012, .03); x0, x1 = RUIN; ys = [-1.42 + .62 * i for i in range(6)]
    broken(m, (x0, 1.9), (x1, 1.9), (.86, .7, .74, .42, .2, .14, .3, .52, .34, .5, .66, .82), .05); broken(m, (x0, 1.9), (x0, 1.6), (.86, .5), .05); broken(m, (x1, 1.9), (x1, 1.55), (.82, .4), .05)
    tall = ((.92, .3, .62, .92, .16, .7), (.5, .92, .14, .4, .92, .3), (.92, .2, .55, .92, .34, .12), (.34, .92, .92, .18, .6, .92))
    for i, row in enumerate(tall):
        x = x0 + BAY * i
        for k, (y, top) in enumerate(zip(ys, row)):
            m.box(x - .07, y - .07, 0, x + .07, y + .07, .09, 'warAshB'); base = min(top, .34); m.cyl(x, y, .09, base, .053, .051, 'warLineR' if (i + k) % 3 else 'brick', 9)
            if top > .34: mid = min(top, .34 + (top - .34) * (.35 + .2 * ((i * 3 + k) % 3))); m.cyl(x, y, .34, mid, .05, .047, 'burnt', 9); m.cyl(x, y, mid, top, .047, .043, 'charL', 9)
            if top > .9: m.box(x - .07, y - .07, top, x + .07, y + .07, top + .06, 'warAshC') if (i + k) % 2 else None
            else: m.cyl(x, y, top, top + .012, .035, None, 'brick', 7); [m.box(x + .09 + .05 * j, y - .1 + .06 * j, 0, x + .15 + .05 * j, y - .05 + .06 * j, .035, ('brick', 'burnt', 'brickD')[j]) for j in range(3)]
    beam(m, (x0, ys[2], .62), (x0, ys[3], .98), .034); beam(m, (x1, ys[1], .98), (x1, ys[2], .98), .036) # one piece of the beam that the pillars carried is still up there
    beam(m, (x0 + BAY, ys[1], .95), (x0 + BAY * 1.62, .1, .1), .036); beam(m, (x0 + BAY, ys[4], .95), (x0 + BAY * .4, 1.5, .08), .034); beam(m, (x0 + BAY * 2, ys[3], .95), (x0 + BAY * 2.6, -.2, .1), .036); beam(m, (x0 + .05, ys[0], .9), (x0 + .7, -1.1, .05), .03); beam(m, (x1, ys[5], .95), (x1 - .75, 1.25, .1), .034)
    for i in range(3): # the slips: a ramp of earth with the sleepers and the bed of the keel burnt into it
        x = x0 + BAY * (i + .5); P = [(-1.96, .012), (-1.5, .03), (1.8, .19)]
        for (y0, z0), (y1, z1) in zip(P, P[1:]): m.add([(x - .5, y0, z0), (x + .5, y0, z0), (x + .5, y1, z1), (x - .5, y1, z1)], [(0, 1, 2, 3)], 'warSoilW')
        z = lambda y: .035 + (y + 1.5) * .05
        for k in range(12):
            y = -1.45 + k * .28
            if (k * 5 + i * 3) % 7 == 2: continue
            m.rod((x - .3, y, z(y)), (x + (.3 if (k + i) % 4 else .05), y + .02 * (-1) ** k, z(y)), .03, .024, ('char', 'charL')[k % 2], 6)
        for a, b in ((-1.9, -1.1), (-.9, -.35), (.5, .95)) if i != 1 else ((-1.9, -.7), (.9, 1.6)): m.box(x - .07, a, max(.02, z(a)), x + .07, b, max(.02, z(a)) + .045, 'char')
    def lie(z, draw): put(m, lambda q: (setattr(q, 'public', getattr(m, 'public', False)), draw(q)), 0, 0, z, 0, 1) # on the earth of the ramp, not in it
    for i in range(3): # ash lies thick where the roof came down
        for k, (y, r) in enumerate(((-.9, .36), (-.1, .5), (.7, .46), (1.35, .4))): x = x0 + BAY * (i + .5) + .1 * (-1) ** (k + i); z = .034 + (y + 1.5) * .05; P = [(x + r * (.75 + .25 * sin(j * 2.7 + k + i)) * cos(j * tau / 15) * .95, y + r * (.8 + .2 * sin(j * 1.9 + i)) * sin(j * tau / 15)) for j in range(15)]; m.add([(a, b, .037 + (b + 1.5) * .05) for a, b in P], [tuple(range(15))], ('siteAsh', 'ashA', 'siteAsh')[(i + k) % 3])
    for x, y, r, h in ((-1.3, .6, .5, .26), (-1.2, -.5, .34, .18), (.02, .45, .56, .3), (.12, -.75, .34, .17), (1.22, 1.15, .48, .26), (1.3, -.15, .42, .2), (-.1, 1.35, .32, .16)):
        lie(.02 + (y - r + 1.5) * .05, lambda q: heap(q, x, y, r, h))
        for k in range(17): a = k * 2.4; d = r * (.12 + .05 * k); z = .05 + (y + 1.5) * .05 + h * max(0, 1 - d / r); tile(m, x + d * cos(a), y + d * sin(a), z, a) # whole tiles on top
    for a, b in (((-1.6, .2, .1), (-.85, .9, .26)), ((-1.0, .1, .2), (-1.5, .85, .15)), ((-.3, .1, .12), (.45, .75, .28)), ((.35, -.1, .1), (-.25, .7, .3)), ((.9, .75, .15), (1.6, 1.4, .24)), ((1.55, .5, .1), (.95, -.3, .12)), ((-.2, -1.2, .05), (.45, -.95, .07)), ((1.0, -1.35, .05), (1.55, -1.0, .07))): beam(m, a, b, .026) # rafters
    for y in (-1.4, -.75, -.1, .55, 1.2): lie(.035 + (y + 1.5) * .05, lambda q: litter(q, x0 + .1, y, x1 - .1, y + .6, 26, ('ashA', 'charL', 'tileB', 'tileA', 'rubble')))
    litter(m, x0, -1.9, x1, -1.45, 14, ('ashA', 'charL', 'tileB'))
    x, y = x0 + BAY + .3, -1.68; m.turn(x, y, .03, [(.05, 0), (.09, .05), (.09, .12), (.075, .12)], 'iron', 10); m.cyl(x, y, .135, .14, .075, None, 'char', 10) # the iron pot of the pitch still stands
    for k in range(5): m.rod((x0 - .17, -.8 + .1 * k, .03), (x0 - .13, .3 + .12 * k, .03), .012, None, ('charL', 'char')[k % 2], 5)
    salvage(m, 1.5, -1.6, 1); salvage(m, -.55, 1.45, 1.1); remains.fallen_tiles(m, -1.0, -1.12); remains.fallen_tiles(m, .62, .98); stones(m, .1, 1.55, .16, 9)
def green4(m, f, v):
    """A year later. As weeds() in fire.py, but the earth here goes up, and what grows stands on it: thick at the pillars and along the walls."""
    ruin4(m, 1, 0); m.cover(); m.r.seed(12); x0, x1 = RUIN
    def tuft(x, y, z, k, i):
        for _ in range(7): a = m.r.uniform(0, 6.3); m.rod((x + .02 * cos(a), y + .02 * sin(a), z), (x + .065 * k * cos(a), y + .065 * k * sin(a), z + .15 * k * m.r.uniform(.6, 1.1)), .0125, .003, m.r.choice(('sprout', 'sproutD', 'leafC', 'leafA')), 4)
        if i % 5 == 0: m.ball(x, y, z + .04 * k, .065 * k, 'leafB', .8, 7)
        if i % 7 == 4: m.rod((x, y, z), (x, y, z + .17), .005, None, 'sproutD', 4); m.ball(x, y, z + .18, .022, 'flower', .8, 6)
    for i in range(190):
        if i % 3: x = x0 + BAY * (i % 4) + m.r.uniform(-.2, .2); y = m.r.uniform(-1.6, 1.8); z = .02 if abs(x - x0 - BAY * (i % 4)) < .12 else .03 + (y + 1.5) * .05
        else: x, y = m.r.uniform(x0 + .1, x1 - .1), m.r.uniform(-1.3, 1.75); z = .03 + (y + 1.5) * .05
        tuft(x, y, z, m.r.uniform(.7, 1.25), i)
    for i in range(26): tuft(m.r.uniform(x0, x1), m.r.uniform(1.95, 1.98), 0, m.r.uniform(.8, 1.3), i)

FIGURES, FRAMES = {}, {}
for _kind in BOATS:
    for _name, _act, _part, _n in ((_kind, 'row', 'ship', 8), (_kind + '_rest', 'rest', 'ship', 2), (_kind + '_hurt', 'hurt', 'ship', 2), ('wake_' + _kind, 'rest', 'wake', 4), ('mast_' + _kind, 'rest', 'mast', 1)):
        if _name == 'mast_raidboat': continue # hers lies in the boat
        FIGURES[_name] = afloat(_kind, _act, _part)
        if _n != 8: FRAMES[_name] = _n
NO_SHADE = {n for n in FIGURES if n.startswith(('wake_', 'mast_'))}
# name: (function, size in tiles, stages, variants)
MODELS = {'slip_guardboat': (guardslip, 4, (1, 2, 3, 4), 1), 'shipshed_burns': (shedfire, 4, (1,), flames.FLAMES), 'ruin4': (ruin4, 4, (1,), 1), 'ruin4_weeds': (green4, 4, (1,), 1), 'ash4': (lambda m, f, v: ash(m, 4, v), 4, (1,), 1)}
ONE_SIDE = {'ash4'}

# Horses, and who works with them. All look to -y and p runs as in people.py.
# A horse is drawn with its withers at height 1 and then made HAND times as large: 1.40 m beside a man of 1.70 m.
# Its walk goes on WALK tiles in 8 pictures and its canter CANTER tiles, so that a hoof on the ground stays where it is.
import math
from mathutils import Vector
import figure_finish as finish
import soldiers as men
from kit import S
from people import Build, bend, body, firm, loft, put, tool, walk
from sizes import FIGURE, TALL
from work import stand

S.update({
    'warBay': ('#8a5230', '#794526', 6, ''), 'warBayD': ('#2c211d', '#251b18', 6, ''), 'warChest': ('#a47350', '#946544', 6, ''), 'warChestM': ('#d3b688', '#c2a475', 6, ''), 'warChestD': ('#7b5238', '#6c472f', 6, ''),
    'warGrey': ('#aeaaa1', '#9f9b93', 6, ''), 'warGreyM': ('#6d6a65', '#5e5b57', 6, ''), 'warGreyD': ('#6f6b66', '#5f5b57', 6, ''), 'warFoal': ('#a07050', '#906244', 6, ''), 'warFoalM': ('#5b3a24', '#4c301e', 6, ''),
    'warDun': ('#b39a70', '#a1895f', 6, ''), 'warDunM': ('#4a3a2b', '#3d2f23', 6, ''), 'warDunD': ('#6f5a3f', '#5f4c34', 6, ''), 'warHoofP': ('#574a3e', '#483d33', 6, ''), 'warSock': ('#ece4d2', '#dcd2bd', 6, ''), 'warPad': ('#7a4138', '#6b3830', 7, ''), 'warStrap': ('#c29a66', '#ae8755', 7, ''),
})
HAND = .463
WALK, CANTER = .7, 1.5
# coat, mane and tail, lower legs, a white mark on the face, white socks (left hind, left fore, right hind, right fore)
COATS = {'dun': ('warDun', 'warDunM', 'warDunD', False, ()), 'bay': ('warBay', 'warBayD', 'warBayD', False, ()), 'grey': ('warGrey', 'warGreyM', 'warGreyD', False, ()), 'chest': ('warChest', 'warChestM', 'warChestD', True, (0, 2, 3)), 'foal': ('warFoal', 'warFoalM', 'warFoalM', True, (0,))}
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
V = lambda y, z, x=0: Vector((x, y, z))

def tube(m, rows, paint, dye=None, n=14):
    """A smooth body along any line. rows = (middle, the way up in the section, half width, half height)."""
    P = [tuple(c + X * (w * math.cos(i * math.tau / n)) + up * (d * math.sin(i * math.tau / n))) for c, up, w, d in rows for i in range(n)]; k = len(rows)
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [tuple(range((k - 1) * n, k * n)), tuple(range(n))[::-1]]
    finish.panels(m, P, F, n, paint, dye) if dye else m.add(P, F, paint)

def flesh(m, parts, coat, dapple=False):
    """Trunk, neck, head and thighs grow into one soft skin: no edge shows where two parts meet. It keeps three areas, a light back, the coat, and a belly in shade."""
    import bpy
    vs, fs = parts.p['flesh']; me = bpy.data.meshes.new('flesh'); me.from_pydata(vs, [], fs); ob = bpy.data.objects.new('flesh', me); bpy.context.scene.collection.objects.link(ob)
    fuse = ob.modifiers.new('fuse', 'REMESH'); fuse.mode = 'VOXEL'; fuse.voxel_size = .019; soft = ob.modifiers.new('soft', 'SMOOTH'); soft.factor = .5; soft.iterations = 7
    bpy.context.view_layer.update(); shape = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V_ = [v.co.copy() for v in shape.vertices]; groups = {}
    light, dark = finish.shade(coat, 13), finish.shade(coat, -27)
    for f in shape.polygons:
        z, c = f.normal.z, f.center; paint = light if z > .72 else dark if z < -.32 else coat
        if dapple and paint != dark and c.y > .1 and math.sin(c.y * 31 + 2 * math.sin(c.z * 17)) * math.sin(c.z * 29 + c.x * 9) > .45: paint = finish.shade(coat, 9)
        groups.setdefault(paint, []).append(tuple(f.vertices))
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    for paint, F in groups.items():
        ids = {i: k for k, i in enumerate(dict.fromkeys(i for f in F for i in f))}; m.add([tuple(V_[i]) for i in ids], [tuple(ids[i] for i in f) for f in F], paint)

def beat(q, duty, far, lift):
    """Where a toe is: along the ground, above it, and so far the hoof is folded back."""
    q %= 1
    if q < duty: t = q / duty; return far * (t - .5), 0, .62 * max(0, (t - .72) / .28)
    s = (q - duty) / (1 - duty); fold = .62 + .85 * math.sin(math.pi * min(1, s / .62)) if s < .31 else 1.47 * math.cos(math.pi / 2 * min(1, (s - .31) / .55)) ** 1.3
    return far / 2 * math.cos(math.pi * s), lift * math.sin(math.pi * s) ** .85, fold

GAITS = { # when each hoof lands (left hind, left fore, right hind, right fore), how long it stays, and how far it goes
    'walk': ((0, .25, .5, .75), .62, .62 * WALK / FIGURE / HAND, (.09, .13)),
    'canter': ((0, .2, .2, .42), .25, .25 * CANTER / FIGURE / HAND, (.21, .33))}

def horse(m, p, act='walk', coat='bay', x=0, y=0, k=HAND, tack=None, head=None, girth=1, leg=1, neck=1):
    """Returns points in the units of the model m: the seat, the mouth, and how the trunk is tilted."""
    paint, mane, low, blaze, socks = COATS[coat]; tau = math.tau; n = type(m)(1); f_ = type(m)(1); i6 = round(p * 6) % 6
    rise = pitch = nod = 0; feet = []
    if act in GAITS:
        lands, duty, far, lift = GAITS[act]
        for h, at in enumerate(lands): feet.append(beat(p - at, duty, far, lift[h % 2]))
        if act == 'walk': rise = .008 * math.cos(2 * tau * p); nod = .035 * math.cos(2 * tau * (p - .12)); poll = V(-.455, 1.055 + nod)
        else: rise = .035 * math.cos(tau * (p - .87)); pitch = .125 * math.sin(tau * (p - .02)); nod = .075 * math.sin(tau * (p - .1)); poll = V(-.5, 1.0 + nod)
        slope = -.98 + nod if act == 'walk' else -.78 + nod
    elif act == 'stand': # one hind hoof rests on its tip. An ear turns, the tail strikes at a fly, the head comes round
        feet = [(-.03, .0, .0), (.02, 0, 0), (-.07, .0, .75), (-.03, 0, 0)]; poll = V((-.42, -.42, -.415, -.425, -.425, -.4)[i6], (1.145, 1.15, 1.155, 1.135, 1.135, 1.185)[i6]); slope = (-1.02, -1.02, -1.0, -1.04, -1.04, -.9)[i6]
    elif act == 'fret': # there is noise all round: it steps on the spot, throws its head up and will not stand
        feet = [((-.03, -.06, -.06, -.02, 0, -.03)[i6], 0, 0), ((.02, -.03, -.09, -.04, .02, .02)[i6], (0, .1, .13, 0, 0, 0)[i6], (0, .7, .9, 0, 0, 0)[i6]), ((-.07, -.05, -.05, -.09, -.1, -.08)[i6], (0, 0, 0, 0, .05, 0)[i6], (0, 0, 0, 0, .5, 0)[i6]), ((-.03, .03, .03, -.05, -.08, .0)[i6], (0, 0, 0, .08, .09, 0)[i6], (0, 0, 0, .6, .7, 0)[i6])]
        pitch = (0, -.05, -.07, -.03, -.03, 0)[i6]; rise = (0, .01, .012, .004, .006, 0)[i6]; poll = V((-.42, -.38, -.35, -.41, -.43, -.42)[i6], (1.15, 1.2, 1.23, 1.17, 1.13, 1.14)[i6]); slope = (-.95, -.72, -.62, -.85, -1.0, -.98)[i6]
    else: # it grazes: one fore leg stands ahead, the lips go along the ground, and once it takes a step
        feet = [(.05, 0, 0), (-.24, 0, 0), (-.04, 0, 0), ((.1, .1, .1, .1, -.02, .1)[i6], .09 * (i6 == 4), .25 + .5 * (i6 == 4))]; poll = V((-.5, -.51, -.5, -.49, -.51, -.5)[i6], (.52, .51, .52, .53, .53, .6)[i6]); slope = (-1.32, -1.25, -1.32, -1.38, -1.3, -1.2)[i6]
    def T(b, h, a=0): # the trunk turns round a point between the hips and the shoulders
        dy, dz = b - .38, h - .78; return Vector((a, .38 + dy * math.cos(pitch) + dz * math.sin(pitch), .78 + rise + dz * math.cos(pitch) - dy * math.sin(pitch)))
    up = T(.38, 1.78) - T(.38, .78); g = girth
    # ---- the trunk, from the breast to the root of the tail ----
    # deep in the chest, high at the withers, a short back, tucked up before the hip, and round quarters that fall to the tail
    rows = [(-.215, .82, .62, .07), (-.185, .91, .54, .12), (-.11, .995, .475, .15), (-.02, 1.045, .445, .16), (.07, 1.0, .435, .172), (.18, .94, .445, .182), (.29, .922, .47, .182), (.4, .93, .515, .168), (.49, .95, .565, .16), (.58, .968, .59, .17), (.67, .955, .6, .168), (.745, .91, .62, .14), (.79, .86, .66, .09), (.808, .81, .72, .04)]
    tube(f_, [(T(b, (t + u - (g - 1) * .3 * math.sin(math.pi * min(1, max(0, (b + .1) / .75)))) / 2), up, w * (1 + (g - 1) * .8), (t - u + (g - 1) * .3 * math.sin(math.pi * min(1, max(0, (b + .1) / .75)))) / 2) for b, t, u, w in rows], 'flesh', None, 20)
    # ---- legs. Slim bones with flat joints; the muscle lies high ----
    for h, (dy, dz, fold) in enumerate(feet):
        rear, s = h % 2 == 0, -1 if h < 2 else 1; ex = s * (.098 if rear else .1); base = .655 if rear else -.05; dy *= leg; c, q = math.cos(fold), math.sin(fold)
        if rear: dy -= .045 if act in GAITS else 0
        toe = V(base + dy, dz, ex); pastern = V(-.05 * c + .088 * q, -.05 * q - .088 * c); fet = toe - pastern
        near = -dy / .36
        if rear:
            root = T(.5 + dy * .47, .615 - .02 * near * near, s * .1); mid, end = bend(root, fet, .32, .245, (0, 1, 0)); hip = T(.615, .83, s * .085); haunch = T(.66 + dy * .1, .72, s * .1)
            tube(f_, [(hip + V(.02, .02), Y, .075, .11), (hip.lerp(root, .42) + V(.075, 0), Y, .088, .155), (root.lerp(mid, .02) + V(.05, 0), Y, .066, .112), (root.lerp(mid, .42), X.cross(mid - root).normalized() * -1, .046, .066), (mid.lerp(root, .02), X.cross(mid - root).normalized() * -1, .034, .04)], 'flesh', None, 16)
        else:
            root = T(-.045 + dy * .4, .56 - .05 * near * near, s * .095); mid, end = bend(root, fet, .262, .222, (0, -1, 0)); blade = T(.02, .86, s * .075)
            tube(f_, [(blade, Y, .05, .085), (blade.lerp(root, .5) - V(.055, 0), Y, .075, .13), (root, (Y + X.cross(mid - root).normalized() * -1).normalized(), .06, .085), (root.lerp(mid, .4), X.cross(mid - root).normalized() * -1, .046, .057), (mid.lerp(root, .02), X.cross(mid - root).normalized() * -1, .035, .038)], 'flesh', None, 16)
        toe = end + pastern; white = h in socks
        n.rod(mid.lerp(root, .16), mid - (mid - end) * .1, .034 if rear else .032, .033, low if coat != 'grey' else paint, 8); n.ball(*mid, .038, low, 1.15, 8)
        if rear: n.ball(*(mid + V(.02, .012)), .03, low, 1.1, 7) # the point of the hock
        dusty = finish.shade(low, 22) if tack else low; half = mid.lerp(end, .55); n.rod(mid, half, .026, .0215, low, 7); n.rod(half, end, .0215, .0225, 'warSock' if white else dusty, 7); n.ball(*end, .031, 'warSock' if white else dusty, 1, 7)
        d = pastern.normalized(); knee = end + d * .055; n.rod(end, knee, .027, .028, 'warSock' if white else dusty, 7); n.rod(knee, toe + d * .008, .034, .047, 'warHoofP', 8)
    # ---- neck: one line from the withers, deep at the shoulder, fine at the throat ----
    a, a2 = (T(.0, .79), T(-.2, .93)) if act != 'graze' else (T(.0, .78), T(-.27, .75)); neckline = []
    for j in range(8):
        t = j / 7; c = a * (1 - t) ** 2 + a2 * (2 * t * (1 - t)) + poll * t * t; d = (a2 - a) * (2 * (1 - t)) + (poll - a2) * (2 * t); u = X.cross(d).normalized(); u = -u if (u.z < 0 if act != 'graze' else u.y > 0) and j == 7 else u
        neckline.append((c, u, d.normalized(), t))
    sign = 1 if neckline[3][1].dot(Vector((0, .5, 1))) > 0 else -1; neckline = [(c, (u if u.dot(neckline[3][1]) > 0 else -u) * sign, d, t) for c, u, d, t in neckline]
    width = lambda t: .08 * (1 - t) ** 1.25 + .056; deep = lambda t: (.118 * (1 - t) ** 1.15 + .09) * neck
    tube(f_, [(c, u, width(t), deep(t)) for c, u, d, t in neckline], 'flesh', None, 20)
    # the head
    way = Vector((0, -math.cos(slope), math.sin(slope))); brow = X.cross(way).normalized(); brow = brow if brow.dot(Vector((0, -.6, 1))) > 0 else -brow
    at = lambda f, h, x=0: poll + (way * f + brow * h + X * x) * 1.12
    # a short wedge: a flat brow, a round strong jaw, a dry nose and a dark soft muzzle
    tube(f_, [(at(-.055, .0), brow, .044, .05), (at(-.01, -.015), brow, .066, .098), (at(.05, -.04), brow, .078, .13), (at(.115, -.038), brow, .07, .12), (at(.165, -.014), brow, .05, .078), (at(.23, -.006), brow, .043, .06), (at(.29, -.01), brow, .044, .054), (at(.33, -.018), brow, .036, .04)], 'flesh', None, 18)
    flesh(n, f_, paint, coat == 'grey')
    n.ball(*at(.315, -.022), .053, low if coat != 'chest' else 'warChestD', .9, 10)
    if blaze: n.add([at(.02, .092, -.02), at(.02, .092, .02), at(.14, .078, .026), at(.27, .058, .018), at(.27, .058, -.018), at(.14, .078, -.026)], [(0, 1, 2, 3, 4, 5)], 'warSock')
    back = -.02 if act != 'canter' else -.08
    for s in (-1, 1):
        flick = {1: (.05, .05), 2: (-.06, .03)}.get(i6, (0, 0)) if act == 'stand' and s > 0 else (0, 0); ear = at(-.03, .055, s * .036); tip = at(back + flick[0] - .03 * (act == 'graze' and i6 == 5), .19, s * (.052 + flick[1])); n.rod(ear, ear.lerp(tip, .45), .022, .029, paint, 7); n.rod(ear.lerp(tip, .45), tip, .029, .004, paint, 7)
        n.ball(*at(.1, .03, s * .066), .023, 'dark', 1, 6); n.ball(*at(.322, .004, s * .041), .017, 'dark', 1, 6)
    # mane: one dark line along the crest, three heavy locks that differ, and a forelock
    fly = .11 if act == 'canter' else .015; crest = [(c + u * deep(t) * .97, u, d, width(t), t) for c, u, d, t in neckline if t > .1]
    for a_, b_ in zip(crest, crest[1:]): n.rod(a_[0], b_[0], .034, None, mane, 8)
    for j, (t0, long, wide) in enumerate(((.2, .085, .088), (.47, .135, .1), (.78, .1, .08))):
        c, u, d, w, t = min(crest, key=lambda q: abs(q[4] - t0)); lift = fly * (.75 + .5 * math.sin(tau * (p - .12) + j * 1.3)); knee = c + X * w * .8 - u * .02 - d * lift * .3; end_ = c + X * (w + .012 + lift * .25) - u * long - d * (.02 + lift)
        n.rod(c, knee, wide * .8, wide, mane, 9); n.rod(knee, end_, wide, wide * .3, finish.shade(mane, (0, -12, 0)[j]), 9)
    n.rod(at(-.06, .085), at(.03, .115), .032, .03, mane, 7); n.rod(at(.03, .115), at(.12, .095), .03, .008, mane, 6)
    # tail
    sway = math.sin(tau * (p - .125)); dock = T(.8, .875) # it answers the body one picture late
    if act == 'canter': line = [dock, dock + V(.09, .03 + .02 * sway), dock + V(.2, .01 + .06 * sway), dock + V(.31, -.07 + .1 * sway), dock + V(.39, -.18 + .13 * sway)]
    else:
        w = {'walk': .045 * sway, 'stand': (0, 0, 0, .11, -.09, 0)[i6], 'graze': (0, 0, -.1, .1, 0, 0)[i6], 'fret': (.1, -.06, .12, .02, -.12, .04)[i6]}[act]; out = abs(w) * .5; line = [dock, dock + V(.05, -.015), dock + V(.085 + out * .5, -.14, w * .7), dock + V(.075 + out, -.34 + out * .8, w * 1.8), dock + V(.05 + out, -.55 + out * 2, w * 2.4)]
    for (c, d), (r, q) in zip(zip(line, line[1:]), ((.024, .034), (.034, .046), (.046, .04), (.04, .012))): n.rod(c, d, r, q, mane, 8); n.ball(*d, q, mane, 1, 7)
    if coat == 'bay': n.ball(*(line[3] + V(.03, .02, .02)), .016, 'warChestM', 1, 5) # a burr
    # ---- bridle, and a folded cloth with girth and breast strap. No stirrups: nobody knows them yet ----
    if tack or head:
        cord = 'rope' if head == 'rope' else 'warStrap'
        for f, r in ((.25, .055), (.06, .1)): tube(n, [(at(f + e, -.01 if f > .2 else -.034), brow, r * (.9 if f > .2 else .76), r * (1.16 if f > .2 else 1.27)) for e in (-.011, .011)], cord, None, 12)
        for s in (-1, 1): n.rod(at(.06, .02, s * .07), at(.25, -.01, s * .055), .0145, None, cord, 5); cord == 'rope' or n.ball(*at(.25, -.018, s * .058), .018, 'bronzeL', 1, 6)
    if tack:
        for b in [.04 + .042 * e for e in range(9)]: # a fringe along the lower edge
            for s in (-1, 1): v = T(b, .705, s * .192); n.rod(v, v - V(0, .042), .011, .006, 'warChestM', 5)
        for r0, r1, grow, mt in ((.02, .37, .012, tack), (-.005, .02, .016, 'warChestM'), (.37, .395, .016, 'warChestM')):
            for s in (-1, 1):
                line = []
                for b in (r0, (r0 + r1) / 2, r1):
                    f = lambda c: next(l[c] + (r[c] - l[c]) * (b - l[0]) / (r[0] - l[0]) for l, r in zip(rows, rows[1:]) if l[0] <= b <= r[0])
                    t, u, w = f(1), f(2), f(3); mid = (t + u) / 2; dd = (t - u) / 2
                    line += [T(b, mid + (dd + grow) * math.sin(e), s * (w + grow) * math.cos(e)) for e in (1.571, 1.15, .72, .3, -.12)]
                n.add(line, [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(2) for i in range(4)], mt)
        for b, mt in ((.1, 'leather'),): tube(n, [(T(b + e, .728), up, .186, .28) for e in (-.014, .014)], mt)
        ring = [T(-.02, .8, -.16), T(-.17, .75, -.135), T(-.235, .72, 0), T(-.17, .75, .135), T(-.02, .8, .16)]; [n.rod(i, j, .015, None, 'leather', 6) for i, j in zip(ring, ring[1:])]; n.ball(*(ring[2] - V(.008, 0)), .024, 'bronzeL', 1, 7)
    place = lambda v: Vector((x + v.x * k, y + v.y * k, v.z * k))
    for mt, (vs, fs) in n.p.items(): m.add([tuple(place(Vector(v))) for v in vs], fs, mt)
    return place(T(.16, .965)), place(at(.25, -.05)), pitch
MIDDLE = -.3 * HAND # so that the middle of the horse stands on the middle of the tile

def alone(act, coat): return lambda m, p: horse(m, p, act, coat, 0, MIDDLE)

# ---- riders ----
RIDER = Build(hips=.03, chest=.066, neck=.021, jaw=.028, nose=.017, brow=.007, cut='crop', sleeve=.55)
def rider(m, act, p, coat, layer=False, rot=0, shielded=True):
    """A farmer's son on his father's horse: mail, a bare-faced helmet, three light javelins, a small round shield."""
    gait = 'canter' if act in ('canter', 'throw') else act if act in GAITS else 'stand'; i = round(p * 6) % 6 if act == 'throw' else 0; found = {}
    def draw(n):
        seat, mouth, pitch = horse(n, p, gait, coat, 0, MIDDLE, tack='warPad'); hold = {}
        def man(q):
            lean = {'walk': .02, 'canter': .22, 'stand': 0}[gait] + pitch * .8; turn = 0; weapon = Vector((-.1, -.055, .25)); way = (.02, -.3, .95); c = Vector((.105, -.045, .205)); w = (.9, -.43, 0)
            if act == 'stand': turn = (0, .25, 0, -.3)[round(p * 4) % 4]
            if act == 'canter': way = (.02, -.75, .66)
            if act == 'throw':
                weapon = Vector(((-.1, .03, .33), (-.1, .11, .335), (-.09, -.02, .4), (-.05, -.15, .36), (-.02, -.15, .24), (-.095, -.05, .24))[i]); lean += (0, -.2, 0, .12, .18, 0)[i]; turn = (-.2, -.5, -.1, .25, .3, 0)[i]; way = ((0, -.98, .2), (0, -.93, .36), (0, -.98, .2), None, None, (.02, -.4, .92))[i]
            P = stand(weapon, c - Vector(w) * .03, lean, turn, (0, .012, .125), ((-.03, .02, 0), (.03, .02, 0)), nod=lean * .4 - .04)
            B = body(q, P, shape=RIDER, tunic='warRaw', belt='warRim', skin='skin', hair='hair'); men.rings_of_iron(q, P, RIDER, -.02); men.helmet(q, B, P, 'coolus'); men.scarf(q, P, 'warWeld'); hip = Vector(P['hip'])
            for s in (-1, 1): # thighs along the cloth, calves behind the shoulder of the horse
                a, knee, ankle = hip + Vector((s * .035, -.005, -.002)), Vector((s * .1, -.088, .078)), Vector((s * .108, -.035, -.035)); q.rod(a, a.lerp(knee, .72), .036, .034, 'warRaw', 9); q.rod(a.lerp(knee, .6), knee, .027, .024, 'skin', 8); q.rod(knee, ankle, .024, .016, 'skin', 8); q.rod(ankle + Vector((0, 0, .03)), ankle, .0205, .0185, 'warRim', 7); q.rod(ankle + Vector((0, .012, -.004)), ankle + Vector((0, -.045, -.004)), .0165, .012, 'warRim', 7)
            men.scabbard(q, P); h = B['left']
            if way: men.javelin(q, h, way)
            spare = B['right']; [men.javelin(q, spare + Vector((0, .014 * j, 0)), (.05, -.3 + .1 * j, .93), .17, .2) for j in (0, 1)]
            hold.update(c=c, n=w, rein=spare)
            if layer: q.cover(); men.PLACE.clear(); men.shield(q, c, w, 'round')
        z = seat.z - .125 * TALL + .004; back = seat + Vector((0, .125, .022)) # his cloak, rolled and tied behind him
        n.rod(back - X * .085, back + X * .085, .034, None, 'warCloakG', 10); [n.rod(back + X * (e - .006), back + X * (e + .006), .037, None, 'warStrap', 10) for e in (-.045, .045)]
        if not layer:
            put(n, man, 0, seat.y, z, k=1); r = hold['rein']; r = Vector((r.x, r.y + seat.y, z + r.z * TALL))
            for s in (-1, 1): n.rod(mouth + X * s * .026, Vector((s * .045, r.y - .04, r.z - .07)), .0082, None, 'warStrap', 5)
        else:
            n.cover(); put(n, man, 0, seat.y, z, k=1)
    put(m, draw, k=1, rot=rot)

# ---- a horse without its rider: with the cloth of ours, or with a rope from a farm ----
def loose(m, p, act, coat, tack=None, rot=0, farm=False):
    def draw(n):
        _, mouth, _ = horse(n, p, act, coat, 0, MIDDLE, tack=tack, head='rope' if farm else None, girth=1.1 if farm else 1, leg=.97 if farm else 1)
        end = mouth + V(.09, -.2 if act != 'canter' else -.13); n.rod(mouth, end, .0085, None, 'rope' if farm else 'warStrap', 5); n.rod(end, end + V(.02, -.05), .0085, .006, 'rope' if farm else 'warStrap', 5)
    put(m, draw, k=1, rot=rot)

# ---- the blow from the saddle, the fall, and the men of the road on horses from a farm ----
FARM = {'A': 'dun', 'C': 'grey'} # who rides, and what
CUT = (((-.1, .0, .33), (0, -.1, 1)), ((-.11, .05, .42), (0, .6, .8)), ((-.13, -.06, .4), (-.3, -.7, .65)), ((-.15, -.12, .2), (-.35, -.75, -.55)), ((-.13, -.05, .14), (-.3, -.1, -.95)), ((-.11, -.03, .25), (0, -.4, .9)))
STAB = (((-.1, .03, .3), (-.05, -.93, -.1)), ((-.11, .09, .37), (-.05, -.9, -.3)), ((-.11, -.03, .35), (-.12, -.85, -.45)), ((-.12, -.14, .23), (-.18, -.78, -.6)), ((-.115, -.09, .25), (-.15, -.8, -.55)), ((-.1, .0, .28), (-.05, -.93, -.2)))
LAND = (-.3, .1) # so far beside the horse and behind it he comes down
# where he is beside the middle of the horse, how much of the height of the back is left, and how he holds himself
FALL = ((0, 0, 1, dict(hands=((-.13, .02, .3), (.12, .03, .3)), lean=-.38, turn=-.25, hip=(0, .012, .125), nod=-.35)),
        (-.05, .02, .94, dict(hands=((-.19, -.03, .12), (.03, -.07, .24)), lean=.8, turn=-1.15, hip=(-.03, .012, .12), nod=.3, feet=((-.1, -.05, -.02), (.085, -.02, .08)))),
        (-.2, .05, .42, dict(hands=((-.2, -.04, -.02), (-.16, .07, .0)), lean=1.2, turn=-1.4, hip=(0, 0, .1), nod=.6, feet=((.05, -.03, .05), (.13, .03, .17)))),
        (*LAND, 0, dict(hands=((-.19, -.03, .02), (-.16, .08, .02)), lean=1.28, turn=-1.5, hip=(0, 0, .075), nod=.9, feet=((.1, -.03, .0), (.14, .05, .03)))))
def seated_legs(q, P, bare):
    hip = Vector(P['hip'])
    for s in (-1, 1):
        a, knee, ankle = hip + Vector((s * .035, -.005, -.002)), Vector((s * .1, -.088, .078)), Vector((s * .108, -.035, -.035)); q.rod(a, a.lerp(knee, .72), .036, .034, bare[0], 9); q.rod(a.lerp(knee, .6), knee, .027, .024, bare[1], 8); q.rod(knee, ankle, .024, .016, bare[1], 8); q.rod(ankle + Vector((0, 0, .03)), ankle, .0205, .0185, bare[2], 7); q.rod(ankle + Vector((0, .012, -.004)), ankle + Vector((0, -.045, -.004)), .0165, .012, bare[2], 7)
def horseman(m, act, p, who='ours', layer=False, rot=0):
    """act: walk, canter, stand, strike, fall. who: ours, or A and C of the men of the road. On his horse he falls in four pictures of its canter."""
    ours = who == 'ours'; gait = {'strike': 'fret', 'fall': 'canter'}.get(act, act); i = round(p * (6 if act == 'strike' else 4)) if act in ('strike', 'fall') else 0; pace = i / 8 if act == 'fall' else p; down = act == 'fall' and i > 0
    def draw(n):
        seat, mouth, pitch = horse(n, pace, gait, 'bay' if ours else FARM[who], 0, MIDDLE, tack='warPad' if ours else None, head=None if ours else 'rope', girth=1 if ours else 1.1, leg=1 if ours else .97); found = {}
        def man(q):
            c, w = Vector((.105, -.045, .205)), (.9, -.43, 0); lean = {'walk': .04, 'canter': .22, 'stand': .02, 'fret': 0}[gait] + pitch * .8; turn = 0; hand, way = Vector((-.1, -.055, .25)), (.02, -.3, .95)
            if act == 'stand': turn = (0, .25, 0, -.3)[round(p * 4) % 4]
            if act in ('walk', 'stand') and who == 'C': way = (.1, .35, .95)
            if act == 'canter': way = (.02, -.8, .5) if who != 'C' else (.02, -.96, .22)
            if act == 'strike': (hand, way) = (STAB if who == 'C' else CUT)[i]; hand = Vector(hand); lean += (.02, -.12, .2, .42, .36, .12)[i]; turn = (-.2, -.45, -.12, .12, .05, -.1)[i]
            if act == 'fall': P = {'feet': ((-.03, .02, 0), (.03, .02, 0)), **FALL[i][3]}; P['hands'] = [Vector(v) for v in P['hands']]; c = Vector(((.13, .02, .25), (.06, -.05, .27), (-.12, .11, .05), (-.1, .13, .06))[i]); w = ((.9, -.3, .3), (.5, -.3, .8), (.1, .7, .7), (0, .3, .95))[i]
            else: P = stand(hand, c - Vector(w) * .03, lean, turn, (0, .012, .125), ((-.03, .02, 0), (.03, .02, 0)), nod=lean * .4 - .04)
            B = dress(q, P, ours, who, not down); h = B['left']
            if act == 'fall': pass
            elif not ours: men.fork(q, h, way, .24, .2) if who == 'C' else men.thing_of(q, 'A', h, way, .05)
            else: men.blade(q, h, way)
            found.update(rein=B['right'])
            if layer: q.cover(); men.PLACE.clear(); men.shield(q, c, w, 'round')
        z = seat.z - .125 * TALL + .004; x = y = 0
        if act == 'fall': x, y, high, _ = FALL[i]; z *= high
        back = seat + Vector((0, .125, .022))
        if ours: n.rod(back - X * .085, back + X * .085, .034, None, 'warCloakG', 10); [n.rod(back + X * (e - .006), back + X * (e + .006), .037, None, 'warStrap', 10) for e in (-.045, .045)]
        if layer: n.cover()
        put(n, man, x, seat.y + y, z, k=1)
        if not layer:
            r = found['rein']; r = Vector((r.x, r.y + seat.y, z + r.z * TALL)); cord = 'warStrap' if ours else 'rope'
            if act != 'fall': [n.rod(mouth + X * s * .026, Vector((s * .045, r.y - .04, r.z - .07)), .0082, None, cord, 5) for s in (-1, 1)]
            else: n.rod(mouth, mouth + V(.09, -.13), .0085, None, cord, 5)
    put(m, draw, k=1, rot=rot)
def dress(q, P, ours, who, seated):
    if ours: B = body(q, P, shape=RIDER, tunic='warRaw', belt='warRim', skin='skin', hair='hair'); men.rings_of_iron(q, P, RIDER, -.02); men.helmet(q, B, P, 'coolus'); men.scarf(q, P, 'warWeld'); bare = ('warRaw', 'skin', 'warRim')
    else: B = men.of_the_road(q, P, who, False); look = men.ROAD[who][1]; bare = (look['tunic'], look['skin'], 'warLinen' if who != 'C' else look['skin'])
    if seated: seated_legs(q, P, bare)
    if ours: men.scabbard(q, P, hilt=not seated)
    return B
def thrown(m, p, act, who='ours', layer=False):
    """The man alone, at the place where he came down. 0 on his knees and one hand, 1 he sits up, 2 he holds his arm. Then hurt."""
    P, (c, n), _ = men.pose('fall', (round(p * 3) + 1) / 4, 'light') if act == 'down' else men.pose('hurt', 0, 'light'); dress(m, P, who == 'ours', who, False)
    if act == 'hurt': c = V3(.17, .02, .02)
    if layer: m.cover(); men.PLACE.clear(); men.shield(m, c, n, 'round', .4)
    elif who == 'C': men.fork(m, V3(-.17, -.02, .012), (.15, -1, 0), .22, .16)
    elif who == 'A': men.thing_of(m, 'A', V3(-.17, -.04, .016), (.2, -1, 0), .05, True)
V3 = lambda *v: Vector(v)

# ---- who breeds and leads them ----
BREEDER = Build(hips=.036, chest=.07, belly=.014, neck=.021, jaw=.029, nose=.018, brow=.006, cut='waves', sleeve=.32)
def breeder(m, p): # he walks at the head of the horse and talks to it. The rope hangs loose
    mouth = horse_at = None; found = {}
    def beast(n): found['mouth'] = horse(n, (p * 1) % 1, 'walk', 'chest', .075, .12, head=True)[1]
    put(m, beast, k=1)
    def man(q):
        P = walk(p, .08); up = P['hip'][2]; P.update(lean=.03, nod=-.02, turn=.12); P['hands'][1] = Vector((.085, -.055, up + .11)); found['hand'] = body(q, P, shape=BREEDER, tunic='warMoss', hem='warWeld', belt='leather', skin='skinL', hair='hairG', beard=True)['right']
        found['other'] = q
    put(m, man, -.17, -.22, k=1); a = found['hand']; a = Vector((a.x - .17, a.y - .22, a.z * TALL)); b = found['mouth']; low = (a + b) / 2 - Z * .035
    m.rod(a, low, .0075, None, 'rope', 5); m.rod(low, b, .0075, None, 'rope', 5); m.rod(a, a - Z * .09, .0075, None, 'rope', 5)
def mare(m, p, act='graze'): # she grazes, and the foal drinks, looks up, and pushes again. On the walk it keeps to her side
    horse(m, p, act, 'grey', -.07, MIDDLE, girth=1.12)
    if act == 'walk': horse(m, (p * 1 + .3) % 1, 'walk', 'foal', .16, .0, k=HAND * .6, leg=.98, neck=.86)
    else:
        i = round(p * 6) % 6; n = type(m)(1); horse(n, p, 'stand', 'foal', 0, 0, k=HAND * .6, neck=.86); a = (.5, .5, .42, .42, .46, .5)[i]
        for mt, (vs, fs) in n.p.items(): m.add([(.17 + x * math.cos(a) - y * math.sin(a), -.04 + x * math.sin(a) + y * math.cos(a), z) for x, y, z in vs], fs, mt)

# All four gaits in bay. The other two coats walk and graze in the town; under a rider the game changes the coat, see war_points.py.
FIGURES, FRAMES = {}, {}
for _name, _coat, _acts in (('horse', 'bay', 'walk canter stand graze'), ('horseB', 'grey', 'walk graze'), ('horseC', 'chest', 'walk graze')):
    for _act in _acts.split():
        _k = _name + ('' if _act == 'walk' else '_' + _act); FIGURES[_k] = alone(_act, _coat)
        if _act in ('stand', 'graze'): FRAMES[_k] = 6
for _act, _n, _rot in (('walk', 8, 0), ('canter', 8, 0), ('half', 8, -math.pi / 4), ('stand', 4, 0), ('throw', 6, 0)): # half = the canter, seen between two sides
    _k = 'rider' + ('' if _act == 'walk' else '_' + _act); _a = 'canter' if _act == 'half' else _act
    for _pre, _layer in (('', False), ('shield_', True)):
        FIGURES[_pre + _k] = lambda m, p, a=_a, l=_layer, r=_rot: rider(m, a, p, 'bay', l, r)
        if _n != 8: FRAMES[_pre + _k] = _n
for _name, _who in (('rider', 'ours'), ('roadrider', 'A'), ('roadriderB', 'C')):
    for _act, _n, _rot in (('walk', 8, 0), ('canter', 8, 0), ('half', 8, -math.pi / 4), ('stand', 4, 0), ('strike', 6, 0), ('fall', 4, 0)):
        if _who == 'ours' and _act not in ('strike', 'fall'): continue
        _k = _name + ('' if _act == 'walk' else '_' + _act); _a = 'canter' if _act == 'half' else _act
        for _pre, _layer in (('', False), ('shield_', True)) if _who == 'ours' else (('', False),):
            FIGURES[_pre + _k] = lambda m, p, a=_a, w=_who, l=_layer, r=_rot: horseman(m, a, p, w, l, r)
            if _n != 8: FRAMES[_pre + _k] = _n
    for _act, _n in (('down', 3), ('hurt', 1)):
        for _pre, _layer in (('', False), ('shield_', True)) if _who == 'ours' else (('', False),): FIGURES[f'{_pre}{_name}_{_act}'] = lambda m, p, a=_act, w=_who, l=_layer: thrown(m, p, a, w, l); FRAMES[f'{_pre}{_name}_{_act}'] = _n
for _name, _coat, _farm in (('riderhorse', 'bay', False), ('farmhorse', 'dun', True), ('farmhorseB', 'grey', True)): # without a rider
    for _act, _n in (('walk', 8), ('canter', 8), ('stand', 6)):
        _k = _name + ('' if _act == 'walk' else '_' + _act); FIGURES[_k] = lambda m, p, a=_act, c=_coat, f=_farm: loose(m, p, a, c, None if f else 'warPad', 0, f)
        if _n != 8: FRAMES[_k] = _n
FIGURES.update(breeder=breeder, mare=mare, mare_walk=lambda m, p: mare(m, p, 'walk')); FRAMES['mare'] = 6
NO_SHADE = {n for n in FIGURES if 'shield_' + n in FIGURES}

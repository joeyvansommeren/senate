# The men of the town in arms, about 40 to 10 BCE. They look to -y and p runs as in people.py.
# In that view the left hand of a man is at +x. So the shield is at +x and the weapon at -x.
# A shield is a picture of its own, shield_NAME. It is cut out by the man who stands before it, holds the shade of both,
# and lies on the picture of the man with the same middle point. Its field takes the colour and the sign of the band.
import math
from mathutils import Vector
import figure_finish as finish
from kit import S
from people import Build, body, burden, firm, leg, loft, put, walk
from sizes import FIGURE, TALL
from work import stand

S.update({
    'warRaw': ('#dfd2b2', '#cdbc95', 7, ''), 'warRawB': ('#b39a76', '#9d845f', 9, ''), 'warRawG': ('#c3b8a2', '#ada08a', 9, ''), 'warLinen': ('#ece5d2', '#dcd2ba', 7, ''),
    'warMadder': ('#a9503f', '#934235', 7, ''), 'warWoad': ('#4f7591', '#40637e', 7, ''), 'warWeld': ('#d0a23f', '#bb8c33', 7, ''), 'warMoss': ('#6d8458', '#5b7049', 7, ''),
    'warMail': ('#8f877b', '#857d72', 7, ''), 'warHelm': ('#bd9650', '#a88140', 7, ''), 'warHelmD': ('#86652f', '#725425', 7, ''), 'warTin': ('#a3a298', '#918f86', 7, ''), 'warTinD': ('#716f69', '#605e59', 7, ''),
    'warField': ('#efe6d0', '#e6dcc3', 7, ''), 'warRim': ('#6a452b', '#573821', 9, ''), 'warBoard': ('#c9a26c', '#b48d59', 12, ''), 'warSpine': ('#5f6b72', '#525d64', 7, ''),
    'warBall': ('#a07860', '#8c6750', 9, ''), 'warDrabC': ('#6d6250', '#5d5343', 9, ''), 'warWornB': ('#74806f', '#647060', 9, ''), 'warWornR': ('#96604c', '#83523f', 9, ''), 'warWornO': ('#a98a55', '#957847', 9, ''), 'warWornG': ('#6d7a80', '#5d6a70', 9, ''), 'warHideR': ('#cbbd9f', '#b5a688', 20, ''), 'warWoolA': ('#bd9f72', '#ab8d61', 9, ''), 'warWoolB': ('#6b5a4a', '#5b4b3d', 9, ''), 'warWoolC': ('#a08c6c', '#8c795b', 9, ''), 'warWornM': ('#8a5a4c', '#774b3f', 9, ''), 'warWeather': ('#a89476', '#978365', 12, ''), 'warBackB': ('#d2c09a', '#bba883', 12, ''), 'warCoverB': ('#b98557', '#a37248', 9, ''), 'warCover': ('#75543a', '#65472f', 9, ''), 'warStakeC': ('#7c5f40', '#6a5035', 12, ''), 'warCheckA': ('#64767c', '#55676e', 9, ''), 'warCheckB': ('#8f7a54', '#7c6845', 9, ''), 'warFurC': ('#8a7a68', '#6f6154', 20, ''),
    'warEdge': ('#dfe4e3', '#c3cacb', 7, ''), 'warAsh': ('#b58b5b', '#a27a4d', 9, ''), 'warCloak': ('#8a6a48', '#755839', 9, ''), 'warCloakG': ('#74805f', '#626d50', 9, ''), 'warHorse': ('#3a2a22', '#2e211b', 7, ''),
})
V3 = lambda *v: Vector(v)
UP = V3(0, 0, 1)
picture = lambda p, n: round(p * n) % n

# ---- axes of the trunk and of the head, the same as in body() ----
def axes(P):
    lean, turn = P.get('lean', 0), P.get('turn', 0); nod = P.get('nod', lean * .6)
    ahead = V3(math.sin(turn), -math.cos(turn), 0); right = V3(math.cos(turn), math.sin(turn), 0)
    spine = UP * math.cos(lean) + ahead * math.sin(lean); back = UP * math.sin(lean) - ahead * math.cos(lean); hip = Vector(P['hip'])
    at = lambda r, b, u: hip + right * r + back * b + spine * u
    return at, right, back, ahead, UP * math.cos(nod) + ahead * math.sin(nod), ahead * math.cos(nod) - UP * math.sin(nod)

def pole(m, h, way, behind, before, r=.0088, paint='warAsh', tip=None):
    """A shaft of true length through the hand. tip = length and half width of the iron."""
    h = Vector(h); d = Vector(way).normalized()
    def draw(q):
        q.rod(h - d * behind, h + d * before, r, None, paint, 6)
        if tip:
            e = h + d * before; long, wide = tip; q.rod(e - d * .012, e + d * long * .35, r * 1.1, wide, 'warEdge', 6); q.rod(e + d * long * .35, e + d * long, wide, .002, 'warEdge', 6)
    firm(m, h.z, draw)
def spear(m, h, way, behind=.4, before=.36): pole(m, h, way, behind, before, tip=(.085, .016))
def javelin(m, h, way, behind=.2, before=.24): pole(m, h, way, behind, before, .0078, tip=(.05, .011))
def pilum(m, h, way, behind=.24, before=.12):
    """Half of it is a thin iron with a small head. A block of wood joins the two."""
    h = Vector(h); d = Vector(way).normalized(); a, b = h + d * before, h + d * (before + .22)
    def draw(q):
        q.rod(h - d * behind, a, .0095, None, 'warAsh', 6); q.rod(a - d * .035, a + d * .012, .0155, .013, 'warRim', 6)
        q.rod(a, b, .0066, None, 'warTinD', 5); q.rod(b - d * .01, b + d * .03, .0125, .003, 'warEdge', 6)
    firm(m, h.z, draw)
def blade(m, h, way):
    h = Vector(h); d = Vector(way).normalized()
    def draw(q):
        q.ball(*(h - d * .03), .014, 'warLinen', 1, 7); q.rod(h - d * .02, h + d * .018, .0095, None, 'warLinen', 6); q.rod(h + d * .016, h + d * .026, .021, .019, 'warRim', 7)
        q.rod(h + d * .026, h + d * .19, .0125, .0115, 'warEdge', 6); q.rod(h + d * .19, h + d * .235, .0115, .002, 'warEdge', 6)
    firm(m, h.z, draw)
def scabbard(m, P, side=-1, hilt=True):
    at, *_ = axes(P); a = at(side * .076, -.004, .035)
    def draw(q):
        d = V3(side * .1, .32, -1).normalized(); q.rod(a, a + d * .175, .0165, .0135, 'warRim', 7); q.rod(a + d * .16, a + d * .19, .0145, .006, 'warHelm', 7)
        if hilt: q.rod(a, a - d * .014, .0215, None, 'warRim', 7); q.rod(a - d * .012, a - d * .045, .0095, None, 'warLinen', 6); q.ball(*(a - d * .053), .015, 'warLinen', 1, 7)
    firm(m, a.z, draw)

# ---- armour ----
def helmet(m, B, P, kind='montefortino', plume=None, open_=False):
    """A bowl that ends in a knob, a small plate for the neck, and two for the cheeks. The face stays free."""
    H = B['head']; _, right, _, _, face, front = axes(P); paint, dark = ('warHelm', 'warHelmD') if kind == 'montefortino' else ('warTin', 'warTinD'); big = 1.07 if kind == 'old' else 1
    lift = .013 if open_ else 0; at = lambda f, z, x=0: H + (front * (f - lift * .6) + face * (z + lift) + right * x) * big # open_: the brim sits higher and shows the face
    def draw(q):
        tall = ((.004, .047, .05), (.02, .047, .05), (.036, .041, .043), (.052, .028, .029), (.063, .014, .014), (.069, .008, .008)) if kind != 'coolus' else ((.002, .048, .052), (.02, .049, .052), (.036, .043, .045), (.049, .029, .03), (.057, .01, .01))
        loft(q, [(at(-.006, z), w * big, d * big, 0) for z, w, d in tall], paint, right, -front, 12, dye=lambda row, side: finish.shade(paint, 26) if side in (7, 8) and row < 4 else dark if row == 0 and kind == 'coolus' else paint)
        q.rod(at(-.006, .0), at(-.006, .009), .0525 * big, None, dark, 12); q.ball(*at(-.006, .06 if kind == 'coolus' else .073), .0115, dark, 1, 7)
        deep = .046 if kind == 'coolus' else .034; q.add([at(-.03, .002, -.043), at(-.03, .002, .043), at(-.05 - deep, -.014, .032), at(-.05 - deep, -.014, -.032)], [(0, 1, 2, 3)], dark)
        for s in (-1, 1): q.add([at(-.012, .002, s * .043), at(.022, .002, s * .041), at(.027, -.022, s * .036), at(.018, -.045, s * .027), at(-.004, -.03, s * .04)] if not open_ else [at(-.016, .012, s * .044), at(.0, .012, s * .044), at(.004, -.03, s * .038), at(-.008, -.034, s * .038)], [(0, 1, 2, 3, 4) if not open_ else (0, 1, 2, 3)], paint)
        if plume: # hair of a horse, from ear to ear: only who leads
            for i in range(7): a = math.pi * (i + .5) / 7; q.rod(at(-.004, .02 + .038 * math.sin(a), .046 * math.cos(a)), at(-.012, .026 + .062 * math.sin(a), .064 * math.cos(a)), .011, .0135, plume, 6)
    firm(m, H.z, draw)
def rings_of_iron(m, P, shape, low=-.055, vest=None):
    """A shirt of mail to the middle of the thigh, with a second layer on the shoulders. vest = padded linen in its place."""
    at, right, back, ahead, *_ = axes(P); c, h = shape.chest - .06, shape.hips - .03; hip = Vector(P['hip']); paint = vest or 'warMail'
    a, b = (Vector(f) for f in P['feet']); spread = min(.05, abs(a.y - b.y) * .16) if hip.z > .13 else 0
    hem = hip + UP * low if hip.z > .13 else at(0, -.005, -.005); f = lambda u, w, d: (at(0, -shape.belly * .3, u), w + h * .5, d + shape.belly * .4, 0)
    rows = [(hem, .071 + h, .056 + spread, .03), (hem.lerp(hip, .4), .069 + h, .055 + spread * .7, .02), (hem.lerp(hip, .75), .067 + h, .053 + spread * .3, 0), f(.012, .064, .052), f(.028, .06, .05), f(.044, .058, .049), f(.062, .06, .049), f(.08, .063, .049), f(.1, .065 + c * .6, .049), f(.12, .066 + c, .047), f(.138, .062 + c, .044), f(.152, .046 + c * .5, .035)]
    if vest: dye = lambda row, side: 'warMadder' if not row else finish.shade(paint, -36) if side in (1, 4, 6, 9, 10, 12) else finish.shade(paint, 8) if side in (2, 5, 8, 11) else paint
    else: dye = lambda row, side: finish.shade(paint, -46 if not row else -30 if row == 8 else 20 if row > 8 else (5, -5)[row % 2])
    loft(m, rows, paint, right, back, 14, dye=dye)
    m.rod(at(0, 0, .034), at(0, 0, .05), .0655 + h * .5, None, 'warRim', 12); m.ball(*at(.004, -.066 - shape.belly * .4, .042), .0125, 'warHelm', .8, 7)
    for s in (-1, 1):
        if vest: continue
        line = [at(s * .045, .046, .125), at(s * .05, .03, .158), at(s * .048, -.018, .165), at(s * .036, -.05, .128)]
        for i, j in zip(line, line[1:]): m.rod(i, j, .0195, .018, finish.shade('warMail', 24), 7)
        m.ball(*line[-1], .0105, 'warHelm', 1, 6)
def scarf(m, P, paint):
    at, *_ = axes(P); line = [at(.034 * math.cos(a), -.004 - .034 * math.sin(a), .165 - .014 * math.sin(a)) for a in (-.4, .5, 1.57, 2.64, 3.5)]
    for a, b in zip(line, line[1:]): m.rod(a, b, .0135, None, paint, 7)

# ---- shields ----
SHAPES = {'long': (.106, .188, .034), 'plain': (.112, .15, .016), 'round': (.076, .08, .012), 'moon': (.122, .115, .012)}
def outline(kind, a): # how far the rim is from the middle, as a part of the ellipse
    if kind == 'moon': d = abs((a - math.pi / 2 + math.pi) % math.tau - math.pi); return 1 - .86 * math.exp(-(d / .56) ** 2)
    if kind == 'long': return 1 + .05 * abs(math.sin(2 * a)) # its long sides are nearly straight
    return 1
PLACE = {} # the last shield: middle, side and up in units of a tile. Whoever paints a sign needs it
def shield_axes(n, roll=0):
    n = Vector(n).normalized(); up = UP - n * n.z if abs(n.z) < .95 else V3(.25, -.97, 0) - n * n.dot(V3(.25, -.97, 0)); up.normalize(); side = up.cross(n); c, s = math.cos(roll), math.sin(roll); return n, side * c + up * s, up * c - side * s
def shield(m, c, n, kind='long', roll=0, look=None):
    """c = the middle, with the height in the hands of the man. n points at the enemy."""
    c = Vector(c); n, side, up = shield_axes(n, roll); w, h, curve = SHAPES[kind]; k = 24
    def point(q, a, out=0): f = outline(kind, a) * q; x, y = f * math.cos(a), f * math.sin(a); return c + side * (w * x) + up * (h * y) + n * (out - curve * x * x)
    if kind in ('long', 'plain', 'moon'): PLACE.update(c=tuple(v * FIGURE for v in (c.x, c.y, c.z * TALL)), side=tuple(side * FIGURE), up=tuple(up * FIGURE), n=tuple(n), size=(w, h))
    def draw(q):
        front, behind = LOOKS.get(look, ('warField', 'warBoard'))
        for out, paint, flip in ((.007, front, 1), (-.007, behind, -1)):
            rows = [point(f, i * math.tau / k, out) for f in (.02, .5, .93) for i in range(k)]
            q.add(rows, [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i)[::flip] for j in (0, 1) for i in range(k)], paint)
        ring = [point(.965, i * math.tau / k) for i in range(k)]
        for a, b in zip(ring, ring[1:] + ring[:1]): q.rod(a, b, .0098, None, 'warRim', 5)
        flat = lambda x, y, out: c + side * x + up * y + n * out
        if kind == 'long': # a wooden spine below a boss over the hand. Above it is room for the sign
            q.rod(flat(0, -.145, .008), flat(0, -.03, .014), .005, .0115, 'warRim', 6); q.rod(flat(0, .062, .009), flat(0, .03, .014), .005, .0115, 'warRim', 6)
        if kind in ('long', 'round'): q.rod(flat(0, 0, .005), flat(0, 0, .021), .03, .02, 'warSpine', 9); q.rod(flat(0, 0, .021), flat(0, 0, .029), .02, .006, 'warSpine', 9)
        q.rod(flat(-w * .6, 0, -.018), flat(w * .6, 0, -.018), .008, None, 'warRim', 5)
        if look == 'patched': # no paint any more: weathered boards, one of them new, and a split that somebody has sewn with a thong
            for x in (-.55, -.18, .2, .58): q.rod(flat(w * x, -h * .72 * math.sqrt(1 - x * x), .0085 - curve * x * x), flat(w * x, h * .72 * math.sqrt(1 - x * x), .0085 - curve * x * x), .0032, None, 'warRim', 4)
            for out in (.0095, -.0095): q.add([flat(x, y, out - curve * (x / w) ** 2) for x, y in ((w * .22, h * .12), (w * .74, h * .12), (w * .68, h * .56), (w * .22, h * .66))], [(0, 1, 2, 3)[::1 if out > 0 else -1]], 'warCutw')
            for out in (.011, -.011): [q.rod(flat(-w * .5, y, out - curve * .2), flat(-w * .28, y + h * .07, out - curve * .1), .0055, None, 'warLinen', 4) for y in (-h * .46, -h * .3, -h * .14)]
        if look == 'cover': # a bag of oiled leather, drawn together behind the rim with a cord
            q.rod(flat(0, -h * .86, .011), flat(0, h * .86, .011), .0045, None, 'warStrapH', 4); q.rod(flat(-w * .8, h * .1, .011 - curve * .6), flat(w * .8, h * .1, .011 - curve * .6), .0045, None, 'warStrapH', 4)
            edge, inner = [point(.94, i * math.tau / k, -.011) for i in range(k)], [point(.66 + .05 * (i % 2), i * math.tau / k, -.011) for i in range(k)]
            q.add(edge + inner, [(i, (i + 1) % k, k + (i + 1) % k, k + i)[::-1] for i in range(k)], 'warCoverB'); [q.rod(inner[i], inner[(i + 9) % k], .004, None, 'warLinen', 4) for i in range(0, k, 4)]
    firm(m, c.z, draw)
LOOKS = {'patched': ('warWeather', 'warBackB'), 'cover': ('warCover', 'warBoard'), 'bare': ('warWeather', 'warBoard')} # front and back of a shield that no band has painted

# ---- poses ----
STEP = ((-.05, .075, 0), (.05, -.06, 0)) # the left foot is before the other
LUNGE = ((-.052, .085, 0), (.05, -.105, 0))
RUN, CREEP = 1.5, .4 # tiles in the 8 pictures of a run, and of a walk behind the shield
def sunk(act, p): return act == 'hurt' or act == 'fall' and picture(p, 4) > 1 # his weapon lies on the ground
def run(p, lean=.3):
    """Two pictures on each foot and two in the air between them. A foot on the ground stays where it is."""
    far = RUN / FIGURE; feet, pitch = [], []
    for side, q in ((-1, (p + .25) % 1), (1, (p + .75) % 1)):
        if q < .25: y = far * (q - .1); roll = max(0, (q - .1) / .15) * .6; y += .05 * (math.cos(roll) - 1) + .02 * math.sin(roll); lift = .05 * math.sin(roll)
        else: t = (q - .25) / .75; y = far * (.025 + .125 * math.cos(math.pi * t)); roll = 1.25 * max(0, 1 - t * 1.5); lift = .05 * math.sin(roll) + .1 * math.sin(math.pi * min(1, t * 1.12)) ** .8
        feet.append((side * .03, y, lift)); pitch.append(roll)
    up = .176 + .015 * math.cos(2 * math.tau * (p - .125)); swing = math.sin(math.tau * (p + .02))
    return dict(hip=(0, 0, up), lean=lean, nod=lean * .1, turn=.12 * swing, feet=feet, pitch=pitch, hands=[V3(-.092, -.03 - .07 * swing, up + .03 + .015 * swing), V3(.09, -.04 + .07 * swing, up + .035)])
def creep(p):
    """His left foot stays before the right one. Each comes down flat and pushes the ground back slowly."""
    far = CREEP / FIGURE; feet = []; pitch = []
    for x, home, q in ((-.05, .03, (p + .25) % 1), (.052, -.04, (p + .75) % 1)):
        if q < .625: y = far * (q - .3125); lift = roll = 0
        else: t = (q - .625) / .375; y = far * .3125 * math.cos(math.pi * t); lift = .024 * math.sin(math.pi * t); roll = .3 * math.sin(math.pi * t)
        feet.append((x, home + y, lift)); pitch.append(roll)
    return dict(hip=(0, .015, .163 + .005 * math.cos(2 * math.tau * p)), lean=.24, nod=.06, turn=-.2 + .05 * math.sin(math.tau * p), feet=feet, pitch=pitch)
def pose(act, p, manner):
    """Where the body is, where the shield is (middle and direction), and where the weapon points."""
    if act == 'walk':
        light = manner == 'light'; P = walk(p, .125 if light else .078); dip = .014 * math.sin(math.tau * p) ** 2; P['hip'] = (0, 0, P['hip'][2] - dip); up = P['hip'][2]; swing = P['hands'][1][1]
        P.update(lean={'light': .24, 'green': .1}.get(manner, .04), nod=-.03 if manner != 'green' else .06, turn=.05 * math.sin(math.tau * p))
        c = V3(.112, -.03 + swing * .3, up + (.05 if light else .012)); n = (.93, -.37, .0) if manner != 'green' else (.96, -.1, .28)
        P['hands'][1] = c - Vector(n) * .03; P['hands'][0] = V3(-.082, -.07, up + .1) if not light else V3(-.095, P['hands'][0][1] * .7 - .01, up + .06)
        way = {'light': (0, -.93, .3), 'green': (.06, .84, .5)}.get(manner, (.06, .4, .9)); return P, (c, n), way
    if act == 'stand': # the shield rests on the ground, his hand on the rim
        i = picture(p, 4); b = SHAPES[{'light': 'moon', 'green': 'plain'}.get(manner, 'long')][1]; c = V3(.092, -.07, (b + .006) / TALL); n = (.5, -.86, .1)
        if manner == 'light': c = V3(.115, -.03, .2); n = (.9, -.43, 0)
        hand = V3(.09, -.062, (2 * b + .012) / TALL) if manner != 'light' else c - Vector(n) * .03
        P = stand(V3(-.112, -.05, (.27, .27, .262, .27)[i]), hand, (-.01, -.01, .03, 0)[i] + (.05 if manner == 'green' else 0), (0, .3, .02, -.3)[i], (0, .004, .19), ((-.042, .006, 0), (.042, -.014, 0)), nod=(.02, -.03, .2, .0)[i])
        return P, (c, n), (0, .03, 1)
    if act == 'ready':
        i = picture(p, 2); q = .006 * i; c = V3(.022, -.128, .218 + q); n = (.12, -.99, .06)
        P = stand(V3(-.1, .012 - q, .222), c - Vector(n) * .03, .14 + .03 * i, -.28, (0, .01, .176 - q), STEP, nod=.04); way = (.04, -.96, .18)
        if manner == 'green': c = V3(.016, -.12, .252 + q); P = stand(V3(-.1, .03 + q, .235), c - Vector(n) * .03, -.02, -.22, (0, .03, .176 - q), STEP, nod=.16); way = (.03, -.93, .34)
        if manner == 'light': c = V3(.075, -.115, .235 + q); n = (.35, -.93, .05); P = stand(V3(-.1, .055 + q, .365), c - Vector(n) * .03, .06, -.4, (0, .015, .174 - q), LUNGE, nod=.0); way = (.03, -.97, .16)
        return P, (c, n), way
    if act == 'throw':
        i = picture(p, 6); hand = ((-.1, .05, .36), (-.1, .125, .355), (-.085, -.03, .43), (-.045, -.15, .4), (.0, -.155, .26), (-.1, -.04, .27))[i]
        lean, turn = ((.0, -.45), (-.22, -.8), (.06, -.15), (.26, .4), (.42, .55), (.12, -.1))[i]; hip = ((0, .02, .182), (0, .05, .17), (0, -.01, .178), (0, -.05, .162), (0, -.06, .155), (0, 0, .182))[i]
        c = V3(*((.08, -.105, .23), (.06, -.13, .27), (.095, -.09, .23), (.12, -.03, .2), (.125, -.02, .19), (.095, -.08, .215))[i]); n = ((.4, -.9, 0), (.2, -.97, .1), (.55, -.83, 0), (.9, -.4, 0), (.95, -.3, .1), (.5, -.86, 0))[i]
        P = stand(hand, c - Vector(n) * .03, lean, turn, hip, ((-.05, (.08, .1, .1, .105, .1, .07)[i], (0, 0, .006, .022, .036, 0)[i]), (.05, (-.05, -.06, -.15, -.185, -.185, -.09)[i], (0, .035, .03, 0, 0, 0)[i])), nod=(-.02, -.14, 0, .1, .18, 0)[i], pitch=((0, 0, .15, .5, .8, 0)[i], 0))
        return P, (c, n), (None if i in (3, 4) else ((.03, -.96, .26), (.03, -.9, .42), (.02, -.96, .26), 0, 0, (0, -.35, .94))[i])
    if act == 'strike':
        i = picture(p, 6); far = (.02, .075, -.075, -.15, -.07, .01)[i]; lean, turn = ((.13, -.28), (.02, -.55), (.24, 0), (.34, .22), (.24, 0), (.15, -.22))[i]
        c = V3(*((.03, -.128, .222), (.02, -.14, .235), (.07, -.13, .23), (.085, -.115, .225), (.06, -.125, .222), (.035, -.128, .22))[i]); n = ((.12, -.99, .05), (.05, -.99, .1), (.3, -.95, .05), (.42, -.9, .05), (.25, -.96, .05), (.12, -.99, .05))[i]
        z = .225 if manner != 'sword' else (.215, .215, .24, .25, .23, .215)[i]
        P = stand(V3(-.098 + .02 * (i == 3), far, z), c - Vector(n) * .03, lean, turn, (0, (.012, .03, -.012, -.035, -.012, .01)[i], (.178, .172, .176, .166, .172, .178)[i]), ((-.052, .08, 0), (.05, (-.06, -.06, -.095, -.115, -.1, -.07)[i], (0, .02, .012, 0, 0, 0)[i])), nod=(.03, 0, .06, .1, .06, .03)[i], pitch=((0, 0, .15, .35, .15, 0)[i], 0))
        return P, (c, n), (.07, -.99, .1 if manner != 'green' else .2)
    if act == 'cover': # he goes down, kneels behind the shield, and lifts it in two moves over his head
        i = picture(p, 4); b = SHAPES[{'light': 'moon', 'green': 'plain'}.get(manner, 'long')][1]
        c, n = ((V3(.02, -.127, b / TALL + .04), (.1, -.98, .1)), (V3(.018, -.125, b / TALL + .004), (.08, -.98, .16)), (V3(.024, -.112, .25), (.1, -.88, .46)), (V3(.02, -.09, .315), (.08, -.68, .73)))[i]
        if manner == 'light' and i < 2: c = V3(.018, -.13, (.21, .175)[i])
        P = stand(V3(-.105, -.02, (.19, .16, .16, .16)[i]), c - Vector(n) * .032, (.2, .24, .2, .16)[i], -.12, (0, .025, (.135, .1, .1, .1)[i]), ((-.05, .125, .012), (.052, -.055, 0)), nod=(.22, .3, .25, .22)[i], pitch=(.9, 0))
        return P, (c, n), (-.1, -.12, .98)
    if act == 'yield': # one step back after the other, with his face to whoever comes
        P = walk((1 - p) % 1, .05); up = P['hip'][2]; i = picture(p, 4); c = V3(.03, -.125, up + (.055, .05, .06, .05)[i]); n = (.14, -.98, .1)
        P.update(lean=-.1, turn=-.22, nod=.02, feet=[(x * 1.35, y, z) for x, y, z in P['feet']]); P['hands'] = [V3(-.105, .04, up + .04), c - Vector(n) * .03]
        return P, (c, n), (.03, -.9, .4) if manner != 'light' else (.03, -.7, .7)
    if act == 'guard': # step by step behind a high shield, with his eyes just over its rim
        P = creep(p); up = P['hip'][2]; b = SHAPES[{'light': 'round', 'green': 'plain'}.get(manner, 'long')][1]; q = .007 * math.sin(math.tau * p); c = V3(.022, -.128, (.27 if b > .16 else .285) + q); n = (.1, -.98, .16)
        P['hands'] = [V3(-.1, .015, {'sword': up + .055}.get(manner, up + .1)), c - Vector(n) * .03]; return P, (c, n), {'sword': (.05, -.95, .2)}.get(manner, (.03, -.98, .12))
    if act == 'run':
        P = run(p, .36 if manner == 'light' else .31); up = P['hip'][2]; swing = math.sin(math.tau * (p + .02)); c = V3(.122, -.08 + .03 * swing, up + .045); n = (.82, -.56, .08); P['hands'][1] = c - Vector(n) * .046
        if manner != 'light': P['hands'][0] = V3(-.102, -.012 - .045 * swing, up + .035)
        return P, (c, n), {'light': (0, -.95, .22), 'sword': (.02, -.93, -.3)}.get(manner, (.03, -.99, .02))
    if act == 'chop': # a blow from above: over the rim of the shield of the other one
        i = picture(p, 6); thrust = manner in ('green', 'spear'); lean, turn = ((.08, -.3), (-.08, -.6), (.2, -.05), (.36, .3), (.26, .1), (.12, -.2))[i]
        hand = ((-.1, .035, .3), (-.1, .08, .4), (-.08, -.07, .43), (-.045, -.165, .35), (-.06, -.12, .33), (-.1, .0, .28))[i] if thrust else ((-.1, .03, .32), (-.1, .07, .4), (-.075, -.08, .42), (-.03, -.165, .27), (.01, -.14, .2), (-.085, -.05, .27))[i]
        way = ((.03, -.95, .2), (.03, -.97, -.02), (.04, -.93, -.24), (.06, -.88, -.45), (.05, -.92, -.32), (.03, -.97, .1))[i] if thrust else ((0, .1, 1), (0, .62, .78), (.02, -.5, .86), (.1, -.96, -.15), (.35, -.8, -.5), (.02, -.55, .84))[i]
        c = V3(*((.03, -.13, .235), (.022, -.142, .25), (.055, -.13, .235), (.085, -.1, .215), (.07, -.118, .22), (.035, -.13, .225))[i]); n = ((.12, -.98, .08), (.05, -.98, .14), (.25, -.96, .05), (.48, -.87, 0), (.32, -.94, .03), (.14, -.98, .05))[i]
        P = stand(V3(*hand), c - Vector(n) * .03, lean, turn, (0, (.012, .035, -.02, -.045, -.03, .005)[i], (.18, .176, .184, .166, .17, .178)[i]), ((-.052, .08, 0), (.05, (-.06, -.06, -.11, -.13, -.12, -.075)[i], (0, .02, .02, 0, 0, 0)[i])), nod=(.02, -.06, .08, .14, .1, .04)[i], pitch=((0, 0, .3, .5, .35, 0)[i], 0)); return P, (c, n), way
    if act == 'parry': # he sees it come, takes it on the shield and gives with his knees, and pushes back
        i = picture(p, 4); c = V3(*((.015, -.142, .275), (.012, -.1, .285), (.014, -.108, .272), (.026, -.15, .235))[i]); n = ((.08, -.96, .26), (.1, -.82, .56), (.1, -.86, .48), (.14, -.98, .02))[i]
        P = stand(V3(-.105, (.03, .055, .05, .01)[i], (.24, .2, .2, .225)[i]), c - Vector(n) * .032, (.12, -.1, -.02, .3)[i], (-.25, -.42, -.36, -.12)[i], (0, (.012, .042, .036, -.012)[i], (.172, .148, .152, .172)[i]), ((-.052, (.085, .115, .115, .095)[i], 0), (.05, -.07, 0)), nod=(.04, .24, .18, .06)[i], pitch=((0, .25, .25, .3)[i], 0)); return P, (c, n), (.05, -.9, (.35, .6, .5, .2)[i])
    if act == 'hold': # what happens under a roof of shields: he looks out, takes a blow, and sets his shoulder to it again
        P, (c, n), way = pose('cover', .76, manner); i = picture(p, 4); c = c + V3(*((0, 0, 0), (.02, .004, .022), (-.006, .016, -.018), (.008, -.012, .006))[i]); n = Vector(n) + V3(*((0, 0, 0), (.1, .1, .1), (-.06, .08, .06), (.12, -.05, -.05))[i])
        P.update(hip=(0, (.025, .02, .04, .02)[i], (.1, .112, .084, .104)[i]), lean=(.16, .1, .26, .2)[i], nod=(.22, .02, .5, .28)[i], turn=(-.12, -.02, -.2, -.1)[i]); P['hands'] = [P['hands'][0], c - n.normalized() * .032]; return P, (c, tuple(n)), way
    if act == 'climb': # two rungs in eight pictures. The point below him lies on the line of the ladder
        rung = lambda r, out=0: V3(0, -.0435 * r + out, .08 * r); limb = lambda q: (.5 - 2 * q, 0) if q < .5 else (-.5 + 2 * (q - .5), math.sin(math.pi * (q - .5) * 2)); P = dict(hip=(.012 * math.sin(math.tau * p), -.005, .2), lean=.34, nod=-.12, turn=.06 * math.sin(math.tau * p)); feet, pitch, hands = [], [], []
        for s, late in ((-1, 0), (1, .5)): r, off = limb((p + late) % 1); f = rung(.55 + r, .045 + .02 * off); feet.append((s * .036, f.y, f.z)); pitch.append(.25 * off); r, off = limb((p + late + .5) % 1); h = rung(4.3 + r, .012 + .02 * off); hands.append(V3(s * .062, h.y, h.z))
        P.update(feet=feet, pitch=pitch, hands=hands); return P, (V3(.05, .1, .2), (0, 1, .1)), None
    if act == 'fall': # struck, on one knee, a hand on the ground. After these four he sits: hurt
        i = picture(p, 4); b = SHAPES[{'light': 'moon', 'green': 'plain'}.get(manner, 'long')][1]
        c, n = ((V3(.1, -.09, .215), (.6, -.8, .1)), (V3(.135, -.075, (b + .004) / TALL), (.45, -.85, .28)), (V3(.185, -.02, .1), (.25, -.45, .85)), (V3(.2, .03, .022), (.05, -.08, 1)))[i]
        P = stand(*((V3(-.105, .02, .22), V3(.075, -.07, .2)), (V3(-.09, -.075, .15), V3(.09, -.06, .155)), (V3(-.125, .07, .03), V3(.075, -.075, .13)), (V3(.03, -.06, .13), V3(.085, -.085, .085)))[i], (-.2, .34, .2, .36)[i], (.4, .12, -.12, .08)[i], ((0, .035, .172), (0, .025, .105), (0, .05, .05), (0, .05, .03))[i], (LUNGE, ((-.05, .125, .012), (.052, -.055, 0)), ((-.045, -.09, 0), (.05, -.15, 0)), ((-.045, -.135, 0), (.045, -.175, 0)))[i], nod=(-.12, .4, .3, .55)[i], pitch=((0, .9, 0, 0)[i], 0))
        return P, (c, n), ((-.15, -.85, -.18), (-.2, -.95, -.03), None, None)[i]
    if act == 'hurt': # he sits, and holds his arm
        P = stand(V3(.052, -.062, .125), V3(.085, -.085, .075), .2, .1, (0, .05, .03), ((-.045, -.135, 0), (.045, -.175, 0)), nod=.42)
        return P, (V3(.2, .03, .022), (.05, -.08, 1)), None
BEAT = {'walk': 8, 'stand': 4, 'ready': 2, 'throw': 6, 'strike': 6, 'cover': 2, 'yield': 4, 'hurt': 1, 'guard': 8, 'run': 8, 'chop': 6, 'parry': 4, 'hold': 4, 'fall': 4, 'climb': 8}

# ---- who they are ----
POTTER = Build(hips=.036, chest=.064, belly=.022, jaw=.029, nose=.016, brow=.009, cut='curls', sleeve=.4)
YOUTH = Build(hips=.027, chest=.052, neck=.0165, jaw=.022, nose=.012, brow=.012, cut='waves', sleeve=.3)
HILLMAN = Build(hips=.028, chest=.06, jaw=.026, nose=.018, brow=.007, cut='crop', sleeve=.25)
HUNTER = Build(hips=.029, chest=.062, jaw=.024, nose=.019, brow=.006, cut='fringe', sleeve=.95)
WEAVER = Build(hips=.031, chest=.064, neck=.02, jaw=.027, nose=.015, cut='crop', sleeve=.5)
SOLDIER = Build(hips=.034, chest=.073, neck=.022, jaw=.031, nose=.016, brow=.006, cut='crop', sleeve=.6)
OLD = Build(hips=.036, chest=.071, belly=.014, reach=.01, neck=.022, jaw=.031, nose=.019, brow=.005, cut='crop', sleeve=.6)
LEADER = Build(hips=.032, chest=.069, rise=.006, neck=.02, jaw=.028, nose=.018, brow=.007, cut='crop', sleeve=.6)
RUNNER = Build(hips=.027, chest=.056, jaw=.024, nose=.017, brow=.008, cut='waves', sleeve=.5)

SMITH = Build(hips=.036, chest=.08, neck=.025, jaw=.034, brow=.004, cut='bald', sleeve=.16)
FARMER = Build(hips=.027, chest=.057, reach=.012, jaw=.024, nose=.02, brow=.005, cut='waves', sleeve=.35)
TRADES = {'potter': (POTTER, dict(tunic='warRawB', hem='clay', belt='rope', apron='warCloak', skin='skin', hair='hair')),
          'smith': (SMITH, dict(tunic='warRawG', hem='brim', belt='warRim', apron='leather', skin='skinD', hair='hair', beard=True)),
          'farmer': (FARMER, dict(tunic='warMoss', hem='warWeld', belt='rope', skin='skinL', hair='hairR', head='plainhat'))}
def fork(m, h, way, behind, before):
    """A hay fork, cut from one branch: two long wooden points."""
    h = Vector(h); d = Vector(way).normalized(); s = d.cross(UP).normalized() if abs(d.z) < .95 else V3(1, 0, 0); e = h + d * before
    def draw(q):
        q.rod(h - d * behind, e, .0095, None, 'warAsh', 6)
        for k in (-1, 1): q.rod(e - d * .01, e + d * .05 + s * k * .034, .009, .008, 'warAsh', 6); q.rod(e + d * .05 + s * k * .034, e + d * .16 + s * k * .03, .008, .004, 'warLinen', 6)
    firm(m, h.z, draw)
def levy(m, act, p, trade='potter'):
    P, S_, way = pose(act, p, 'green'); shape, look = TRADES[trade]; B = body(m, P, shape=shape, **look); hold = fork if trade == 'farmer' else spear
    if way: hold(m, B['left'], way, .3 if act not in ('stand', 'cover', 'hold') else B['left'].z * TALL - .004, .3 if trade != 'farmer' else .22)
    else: hold(m, V3(-.15, -.05, .01), (.2, -1, 0), .3, .3 if trade != 'farmer' else .2)
    return P, B, S_
def swing(P, act, p):
    """A club or an axe comes from above, not straight. Returns the way it points."""
    if act == 'strike':
        i = picture(p, 6); P['hands'][0] = V3(*((-.1, .04, .36), (-.1, .09, .38), (-.075, -.07, .42), (-.045, -.16, .27), (-.045, -.15, .2), (-.09, -.03, .28))[i]); return ((0, .1, 1), (0, .75, .7), (0, -.45, .9), (.05, -.97, .1), (.05, -.9, -.4), (0, -.35, .95))[i]
    if act == 'chop': # from the side, at the height of the ribs
        i = picture(p, 6); P['hands'][0] = V3(*((-.13, .05, .3), (-.135, .085, .31), (-.115, -.09, .3), (-.03, -.17, .275), (.045, -.135, .25), (-.09, -.04, .27))[i]); return ((-.75, .55, .35), (-.7, .75, .2), (-.85, -.6, .1), (.05, -1, .05), (.8, -.6, -.05), (-.1, -.5, .85))[i]
    if act == 'parry': i = picture(p, 4); P['hands'][0] = V3(-.1, (.03, .05, .05, .0)[i], (.3, .25, .25, .32)[i]); return ((0, .3, 1), (-.3, .7, .6), (-.2, .6, .75), (0, -.2, 1))[i]
    if act == 'run': return (-.1, .8, -.45)
    if act == 'fall': return ((-.15, -.85, -.2), (-.2, -.95, -.05), 0, 0)[picture(p, 4)]
    if act == 'ready': P['hands'][0] = V3(-.105, .03, .33); return (0, .25, 1)
    return {'walk': (.05, .55, .85), 'stand': (0, -.1, -1), 'cover': (0, -.4, .9), 'yield': (0, -.2, 1)}.get(act)
# Men without work, each with what his last work left him: a club, a goad for oxen, a hedge knife on a pole.
ROAD = {'A': (Build(hips=.028, chest=.06, reach=.014, jaw=.026, nose=.019, brow=.004, cut='waves', sleeve=.3), dict(tunic='warRawB', hem='brim', belt='rope', skin='skinL', hair='hair', beard=True), 'warDrabC', 'band'),
        'B': (Build(hips=.038, chest=.078, belly=.02, neck=.023, jaw=.032, nose=.018, brow=.004, cut='bald', sleeve=.14), dict(tunic='warWornB', hem='warDrabC', belt='rope', skin='skinD', hair='hairG', beard=True), 'warWornO', 'hide'),
        'D': (Build(hips=.027, chest=.055, neck=.0175, jaw=.023, nose=.015, brow=.009, cut='curls', sleeve=.25), dict(tunic='warWoolA', hem='brim', belt='warRim', skin='skin', hair='hair'), 'warCloak', 'cap'),
        'E': (Build(hips=.031, chest=.062, reach=.008, jaw=.028, nose=.02, brow=.005, cut='waves', sleeve=.5), dict(tunic='warWoolB', hem='brim', belt='warRim', skin='skinL', hair='hairG', beard=True), 'warDrabC', 'bandhide'),
        'C': (Build(hips=.025, chest=.052, reach=.01, neck=.0165, jaw=.021, nose=.014, brow=.008, cut='crop', sleeve=.75), dict(tunic='warWornR', hem='warRawB', belt='warRim', skin='skin', hair='hairR'), 'warWornG', 'hat')}
def of_the_road(m, P, who, wrapped=True):
    """The man himself, without what he has in his hand."""
    shape, look, wrap, kind = ROAD[who]
    B = body(m, P, shape=shape, **look); H = B['head']; at_, right, back, _, face, front = axes(P); at = lambda f, z, x=0: H + front * f + face * z + right * x
    def band(q): loft(q, [(at(-.004, z), w, d, 0) for z, w, d in ((.006, .046, .047), (.022, .047, .048), (.04, .041, .042), (.052, .024, .026))], 'brim', right, -front, 10, dye=lambda row, side: finish.shade('brim', 18 if side in (6, 7, 8) else 0)); q.rod(at(-.045, .012), at(-.06, -.04, .012), .016, .008, 'brim', 6)
    def hat(q): q.rod(at(-.008, .018), at(-.01, .026), .07, .062, 'straw2', 12); q.rod(at(-.01, .024), at(-.016, .056), .045, .03, 'straw2', 10); q.rod(at(-.01, .026), at(-.011, .034), .0465, None, 'warRim', 10) # a hat that many rains have pressed flat
    def cap(q): loft(q, [(at(-.006, z), w, d, 0) for z, w, d in ((.004, .047, .05), (.022, .046, .048), (.042, .034, .036), (.062, .014, .015))], 'warDrabC', right, -front, 10); q.rod(at(-.006, .002), at(-.006, .012), .052, None, 'warWoolC', 10) # felt, pressed to a point
    if kind != 'hide': firm(m, H.z, {'band': band, 'bandhide': band, 'cap': cap}.get(kind, hat))
    if 'hide' in kind: loft(m, [(at_(0, .012, .05), .085, .062, .11), (at_(0, .012, .1), .086, .06, .05), (at_(0, .01, .14), .078, .052, .02), (at_(0, .004, .166), .046, .038, 0)], 'warHideR', right, back, 14, dye=lambda row, side: finish.shade('warHideR', (12, -16)[(row + side) % 2])) # half the hide of a sheep over his shoulders
    e, a = B['right'], at_
    if wrapped: elbow = a(.085, -.005, .075); arm = e - elbow; m.rod(elbow + arm * .1, elbow + arm * .85, .033, .03, wrap, 8); c = elbow.lerp(e, .5); loft(m, [(c + V3(.008, .012, -.1), .022, .05, .14), (c + V3(.004, 0, -.03), .024, .052, .06), (c, .022, .04, 0)], wrap, V3(1, 0, 0), V3(0, 1, 0), 10, dye=lambda row, side: finish.shade(wrap, -24) if side in (2, 5, 8) else wrap)
    if who not in 'CD':
        for foot in P['feet']: k = Vector(foot) + UP * .022; m.rod(k, k + V3(0, .004, .03), .0215, .023, 'warLinen', 7); m.rod(k + V3(0, .002, .012), k + V3(0, .003, .018), .0245, None, 'warDrabC', 7) # rags in place of shoes
    else:
        V_, F_ = m.p.pop('woodD', ([], [])); m.add(V_, F_, look['skin']) # his feet are bare
    if who == 'A': b = a(-.03, .075, .1); m.ball(*b, .048, 'warDrabC', .8, 9); m.rod(b + V3(0, 0, .02), a(.03, -.045, .14), .009, None, 'rope', 5) # all that he owns
    elif who == 'C': b = a(.074, .03, .0); firm(m, b.z, lambda q: (q.ball(*b, .036, 'gourd', 1, 9), q.ball(*(b + UP * .038), .021, 'gourd', 1, 8))); m.rod(b + V3(0, 0, .05), a(-.04, -.03, .15), .0075, None, 'rope', 5)
    return B
def thing_of(m, who, h, way, far, lies=False, right=V3(1, 0, 0)):
    """His club, his goad or his hedge knife. far = so much of the shaft is behind his hand."""
    h, d = Vector(h), Vector(way).normalized()
    def club(q): q.rod(h - d * .05, h + d * .1, .0125, .016, 'warStakeC', 7); q.rod(h + d * .1, h + d * .25, .016, .027, 'warStakeC', 8); q.ball(*(h + d * .25), .027, 'warStakeC', 1, 8); q.ball(*(h + d * .19 + right * .022), .012, 'warAsh', 1, 6)
    def pricker(q): t = .4 if not lies else .3; q.rod(h - d * far, h + d * t, .0115, .0095, 'warStakeC', 7); q.rod(h + d * t, h + d * (t + .06), .007, .002, 'warTin', 5)
    def bill(q):
        t = h + d * .26; b = V3(0, -1, 0) - d * d.dot(V3(0, -1, 0)); b = b.normalized() if b.length > .3 else UP; q.rod(h - d * far, t, .0105, None, 'warAsh', 6); q.rod(t - d * .02, t + d * .012, .0145, None, 'warTinD', 6)
        for u, w in (((0, .0), (.055, .006)), ((.055, .006), (.095, .03)), ((.095, .03), (.098, .058))): q.rod(t + d * u[0] + b * u[1], t + d * w[0] + b * w[1], .0125, .0105, 'warTin', 6)
    firm(m, h.z, {'A': club, 'B': pricker, 'C': bill}[who])
def roadman(m, act, p, who='A'):
    """He had work once. A cloak around the arm for a shield, and rags for shoes."""
    P, _, thrust = pose(act, p, 'green'); goad = who == 'B' and act in ('ready', 'strike', 'chop', 'run', 'yield', 'parry'); way = thrust if goad else swing(P, act, p)
    if act == 'climb': B = of_the_road(m, P, who, False); at, *_ = axes(P); thing_of(m, who, at(-.06, .088, .05) if who == 'A' else at(-.02, .085, .06), (.85, .05, .6) if who == 'A' else (.5, .05, 1), .05 if who == 'A' else .3, True); return P, B, None # what he brought hangs on his back
    if act == 'walk': up = P['hip'][2]; P.update(lean=.14); P['hands'] = [V3(-.085, -.06, up + .1), V3(.082, -.07, up + .05)]
    elif act == 'stand': P['hands'] = [V3(-.105, -.03, .19 if who == 'A' else .27), V3(.075, -.08, .24)]; way = way if who == 'A' else (0, .03, 1)
    elif act == 'run': P['hands'][1] = P['hands'][1] + V3(-.012, -.02, .01)
    elif act == 'parry': i = picture(p, 4); P['hands'][1] = V3(*((.03, -.135, .33), (.012, -.105, .345), (.016, -.11, .325), (.05, -.13, .26))[i])
    elif act == 'fall': pass
    elif act != 'hurt': P['hands'][1] = V3(.05, -.125, P['hands'][1][2] + .01)
    B = of_the_road(m, P, who, not sunk(act, p)); lies = sunk(act, p); h = B['left'] if not lies else V3(-.15, -.05, .016); way = way if not lies else (.2, -1, 0) if who != 'A' or act == 'fall' else None
    if not way: return P, B, None
    far = h.z * TALL - .004 if act == 'stand' else .16 if who == 'C' else .26 if act == 'fall' and lies else .3
    thing_of(m, who, h, way, far, lies, axes(P)[1]); return P, B, None
HIGHLANDER = Build(hips=.034, chest=.072, neck=.022, jaw=.029, nose=.017, brow=.006, cut='plait', sleeve=.95)
def valleyman(m, act, p):
    """From the high valleys: long sleeves, trousers, a fur over the shoulders and an axe that fells trees all year."""
    P, S_, _ = pose(act, p, 'green'); way = swing(P, act, p); B = body(m, P, shape=HIGHLANDER, tunic='warCheckA', hem='warWeld', belt='warRim', sleeves='warCheckA', skin='skinL', hair='hairR', beard=True); at, right, back, ahead, *_ = axes(P)
    for side, foot, roll in zip((-1, 1), P['feet'], P.get('pitch', (0, 0))): # trousers, and thongs around the shin
        top = Vector(P['hip']) + right * (side * HIGHLANDER.hips); knee, ankle = leg(top, foot, roll, ahead, right * side); m.rod(top.lerp(knee, .5), knee, .034, .0285, 'warCheckB', 8); m.rod(knee, ankle.lerp(knee, .12), .0285, .021, 'warCheckB', 8); [m.rod(knee.lerp(ankle, t), knee.lerp(ankle, t + .07), .026 - .006 * t, None, 'warRim', 7) for t in (.35, .62)]
    loft(m, [(at(0, .006, .085), .083, .056, .09), (at(0, .006, .11), .084, .055, .05), (at(0, .004, .14), .078, .05, .02), (at(0, .002, .168), .044, .038, 0)], 'warFurC', right, back, 14, dye=lambda row, side: finish.shade('warFurC', (14, -16)[(row + side) % 2]))
    h = B['left']
    if sunk(act, p): h, way = V3(-.15, -.05, .02), (.2, -1, 0)
    d = Vector(way).normalized(); s = Vector((0, -1, 0)) - d * d.dot(Vector((0, -1, 0))); s = s.normalized() if s.length > .2 else UP - d * d.z; s.normalize()
    def axe(q): e = h + d * .24; q.rod(h - d * .1, e + d * .02, .0105, None, 'warAsh', 6); q.rod(e - s * .02, e + s * .025, .019, None, 'warTinD', 7); w = s * .085; q.add([e + s * .02 - d * .014, e + s * .02 + d * .014, e + w + d * .034, e + w - d * .044], [(0, 1, 2, 3)], 'warSpine'); q.rod(e + w - d * .044, e + w + d * .034, .0075, None, 'warEdge', 5)
    firm(m, h.z, axe); return P, B, S_

def spearman(m, act, p):
    P, S_, way = pose(act, p, 'spear'); B = body(m, P, shape=WEAVER, tunic='warRaw', hem='warMadder', belt='warRim', skin='skinL', hair='hair'); rings_of_iron(m, P, WEAVER, -.03, 'warLinen'); H = B['head']; _, _, _, _, face, _ = axes(P); firm(m, H.z, lambda q: q.rod(H + face * .022, H + face * .031, .0445, .043, 'warMadder', 10))
    if way:
        if act in ('walk',): way = (.03, .16, .98)
        spear(m, B['left'], way, .3 if act not in ('stand', 'cover', 'hold') else B['left'].z * TALL - .004, .5 if act != 'stand' else .42)
    else: spear(m, V3(-.16, -.05, .01), (.2, -1, 0), *((.4, .4) if act == 'hurt' else (.37, .38)))
    return P, B, S_
DRAWN = ('ready', 'strike', 'cover', 'yield', 'guard', 'run', 'chop', 'parry', 'hold', 'fall')
UNPAID_B = Build(hips=.031, chest=.07, neck=.0215, jaw=.03, nose=.019, brow=.008, cut='waves', sleeve=.55)
UNPAID_C = Build(hips=.037, chest=.074, belly=.016, reach=.008, neck=.0225, jaw=.032, nose=.018, brow=.003, cut='crop', sleeve=.6)
def in_mail(m, P, who='A', hilt=True, helmeted=True):
    """One of three men who served together. A has all that he was given. B sold his helmet, his hair has grown, and an old wound below his knee is bound. C is the oldest: a grey helmet, a grey beard, and a cloak that was red once."""
    if who == 'A': B = body(m, P, shape=SOLDIER, tunic='warRaw', belt='warRim', skin='skin', hair='hair'); scarf(m, P, 'warMadder'); shape = SOLDIER
    elif who == 'B': B = body(m, P, shape=UNPAID_B, tunic='warWornR', belt='rope', skin='skinD', hair='hair', beard=True); shape = UNPAID_B
    else: B = body(m, P, shape=UNPAID_C, tunic='warRawG', belt='warRim', skin='skinL', hair='hairG', beard=True, mantle='warWornM'); shape = UNPAID_C
    rings_of_iron(m, P, shape)
    if who != 'B' and helmeted: helmet(m, B, P, 'montefortino' if who == 'A' else 'old')
    if who == 'C' and helmeted: grey_beard(m, P, B)
    if who == 'B':
        _, right, _, ahead, *_ = axes(P); top = Vector(P['hip']) + right * shape.hips; foot, roll = P['feet'][1], P.get('pitch', (0, 0))[1]; knee, ankle = leg(top, foot, roll, ahead, right); m.rod(knee.lerp(ankle, -.05), knee.lerp(ankle, .48), .0285, .0255, 'warLinen', 8); m.rod(knee.lerp(ankle, .18), knee.lerp(ankle, .27), .0295, None, 'warWornR', 8)
    scabbard(m, P, hilt=hilt); return B
def soldier(m, act, p, who='A'):
    P, S_, way = pose(act, p, 'sword' if act in DRAWN else 'soldier')
    B = in_mail(m, P, who, act not in DRAWN); drawn = act in DRAWN and not sunk(act, p)
    h = B['left']
    if drawn: blade(m, h, way if act not in ('cover', 'hold') else (.02, -.95, .3))
    elif sunk(act, p): blade(m, V3(-.15, -.06, .012), (.3, -1, 0)) if act == 'fall' else pilum(m, V3(-.15, -.02, .01), (.2, -1, 0))
    elif way:
        pilum(m, h, way, .24 if act != 'stand' else h.z * TALL - .004, .12 if act != 'stand' else .1)
        if act in ('walk', 'stand') and who != 'B': e = h + V3(-.022, .02, 0); pilum(m, e, Vector(way) + V3(-.06, .09, 0), .24 if act != 'stand' else e.z * TALL - .004, .12 if act != 'stand' else .1)
    return P, B, S_
def layer(who, kind, extra):
    """Something that some men of a band have and others not. It lies on the man and on his shield, so nobody is drawn twice."""
    def draw(m, act, p):
        P, B, (c, n) = who(m, act, p); shield(m, c, n, kind, 0 if not sunk(act, p) else .4); m.cover(); extra(m, P, B, act)
    return draw
def rolled(m, P): # his cloak, rolled and tied from the left shoulder to the right hip
    at, *_ = axes(P); line = [at(.08 * math.cos(t), .062 * math.sin(t), .1 + .078 * math.cos(t)) for t in (i * math.tau / 12 for i in range(13))]
    for i, (e, f) in enumerate(zip(line, line[1:])): m.rod(e, f, .0255, None, finish.shade('warCloak', (12, -10)[i % 2]), 8)
def grey_beard(m, P, B):
    H = B['head']; _, right, _, _, face, front = axes(P); on = lambda f, z: H + front * f + face * z
    firm(m, H.z, lambda q: loft(q, [(on(.052, -.075), .012, .012, 0), (on(.036, -.045), .034, .027, 0), (on(.02, -.022), .04, .031, 0)], 'furL', right, -front, 9))
def pack(m, P, B, act):
    """On the road one in four has a pole over the shoulder: a net with bread and a cloak, a pot, a small saw."""
    at, *_ = axes(P); h = at(.05, -.05, .15); d = V3(.02, .72, .5).normalized()
    def draw(q):
        q.rod(h - d * .06, h + d * .3, .0095, None, 'warAsh', 6); e = h + d * .27; q.rod(e - V3(.05, 0, 0), e + V3(.05, 0, 0), .0085, None, 'warAsh', 6); b = e - V3(0, 0, .062)
        q.ball(*b, .05, 'warRawB', .9, 9); [q.rod(b + V3(.05 * math.cos(a), .05 * math.sin(a), .0), e, .0055, None, 'rope', 4) for a in (.3, 1.9, 3.4, 5)]; q.rod(b - V3(.044, 0, -.005), b + V3(.044, 0, .005), .051, None, 'rope', 9)
        k = e + V3(.052, 0, -.05); q.turn(k.x, k.y, k.z - .03, [(.018, 0), (.034, .012), (.032, .04), (.026, .042)], 'warHelmD', 9); q.rod(k + V3(0, 0, .01), e + V3(.05, 0, 0), .005, None, 'warSpine', 4)
    firm(m, h.z, draw)
def old_soldier(m, act, p):
    """In a fight the old soldier is a layer on the soldier: a grey helmet, a grey beard, the cloak in a roll."""
    P, B, (c, n) = soldier(m, act, p); shield(m, c, n, 'long', 0 if not sunk(act, p) else .4); m.cover(); helmet(m, B, P, 'old'); rolled(m, P); grey_beard(m, P, B)
def veteran(m, act, p):
    """On the road he goes bareheaded, the hood on his back and the helmet at his belt. One corner of the cloak has been mended."""
    P, S_, way = pose(act, p, 'soldier'); B = body(m, P, shape=OLD, tunic='warRawG', belt='warRim', skin='skinL', hair='hairG', beard=True); rings_of_iron(m, P, OLD); scabbard(m, P); at, right, back, ahead, *_ = axes(P)
    a, b = (Vector(f) for f in P['feet']); wide = min(.05, abs(a.y - b.y) * .2); low = Vector(P['hip']) - UP * .03
    dye = lambda row, side: finish.shade('warCloak', -30) if side in (2, 6) else finish.shade('warCloak', 16) if side in (3, 5) else 'warCloakG' if not row else 'warCloak'
    # open at the front, so that the mail shows between its edges
    V_ = []; rows = [(low, .1, .08 + wide), (low + UP * .02, .099, .078 + wide), (at(0, .004, .05), .094, .072), (at(0, .004, .1), .096, .066), (at(0, .004, .14), .09, .058), (at(0, .002, .166), .056, .046)]; n = 12
    for c, w, d in rows: V_ += [tuple(c + right * (w * math.cos(t)) + back * (d * math.sin(t))) for t in (-.75 + (math.pi + 1.5) * i / n for i in range(n + 1))]
    groups = {}
    for j in range(len(rows) - 1):
        for i in range(n): groups.setdefault(dye(j, i % 9), []).append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))
    for paint, F in groups.items(): m.add(V_, F, paint)
    for t0, t1 in ((.02, .24), ): q0 = lambda r, u: at(r, .066, u); m.add([q0(-.055, .012) + back * .012, q0(-.015, .012) + back * .014, q0(-.012, .05) + back * .012, q0(-.055, .052) + back * .008], [(0, 1, 2, 3)], 'warRawG')
    loft(m, [(at(0, .05, .14), .06, .03, .04), (at(0, .058, .16), .064, .036, .02), (at(0, .05, .182), .05, .028, 0)], 'warCloak', right, back, 10, dye=lambda row, side: finish.shade('warCloak', 14 if side in (1, 2, 3) else -14)); m.ball(*at(-.03, -.052, .145), .014, 'warTin', .8, 7)
    k = at(.07, -.045, .0); firm(m, k.z, lambda q: (q.dome(k.x, k.y, k.z - .02, .043, 'warTin', 1.05, 10), q.rod(k + V3(0, 0, -.024), k + V3(0, 0, -.014), .047, None, 'warTinD', 10)))
    h = B['left']; pilum(m, h, way, .24 if act != 'stand' else h.z * TALL - .004, .12 if act != 'stand' else .1); return P, B, S_

def peltast(m, act, p):
    P, S_, way = pose(act, p, 'light'); B = body(m, P, shape=HILLMAN, tunic='warRaw', hem='warWoad', belt='warRim', skin='skin', hair='hairR', beard=True); H = B['head']; _, right, _, _, face, front = axes(P)
    at = lambda f, z: H + front * f + face * z
    def cap(q): # soft felt that falls over to the front, with two ends on the neck
        loft(q, [(at(-.008, z), w, d, 0) for z, w, d in ((.004, .047, .05), (.024, .046, .048), (.042, .037, .039), (.06, .025, .027))], 'warWoad', right, -front, 10); q.rod(at(-.008, .058), at(.016, .08), .025, .017, 'warWoad', 8); q.ball(*at(.022, .079), .0165, 'warWoad', 1, 7); q.rod(at(-.008, .002), at(-.008, .011), .0515, None, 'warWeld', 10)
        for x in (-.024, .024): q.rod(at(-.045, .0) + right * x, at(-.052, -.062) + right * x * 1.3, .015, .01, 'warWoad', 6)
    firm(m, H.z, cap)
    for s, foot in zip((-1, 1), P['feet']): a = Vector(foot) + UP * .024; k = a + V3(0, .004, .036); m.rod(a, k, .0225, .0255, 'warCloak', 7); [m.rod(a.lerp(k, t), a.lerp(k, t + .2), .0258, None, 'warLinen', 7) for t in (.2, .68)]
    if sunk(act, p): javelin(m, V3(-.15, -.05, .01), (.2, -1, 0)); return P, B, S_
    if way: javelin(m, B['left'], way if act != 'stand' else (0, .02, 1), .2 if act != 'stand' else B['left'].z * TALL - .004, .24 if act != 'stand' else .14)
    if act not in ('cover', 'strike', 'parry'): c = B['right']; [javelin(m, c + V3(.0, .012 * j, 0), (.05, -.42 + .1 * j, .9), .15, .2) for j in ((0, 1) if way else (0,))]
    return P, B, S_

def bow(m, g, way, nock=None):
    """A bow of wood, horn and sinew: short, and its ends turn away from the archer. nock = where the string is drawn to."""
    g = Vector(g); d = Vector(way).normalized(); up = (UP - d * d.z).normalized() if abs(d.z) < .9 else V3(0, -1, 0); pull = 0
    def draw(q):
        # the hand height is the pivot of firm(), so a nock in pose units first becomes a true length
        N = None if nock is None else V3(nock[0], nock[1], g.z + (nock[2] - g.z) * TALL); t = 0 if N is None else min(1, (g - N).length / .2)
        line = [(0, 0), (.055, .014 - .014 * t), (.118, -.016 - .034 * t), (.17 - .024 * t, -.052 - .062 * t), (.212 - .052 * t, -.042 - .07 * t)]
        for s in (-1, 1):
            pts = [g + up * (s * u) + d * f for u, f in line]
            for i, (a, b) in enumerate(zip(pts, pts[1:])): q.rod(a, b, (.0135, .0135, .0122, .0098)[i], (.0135, .0122, .0105, .011)[i], ('warRim', 'warAsh', 'wood', 'warLinen')[i], 6)
            q.rod(pts[-1], N if N is not None else g + d * line[-1][1], .0048, None, 'warLinen', 4)
    firm(m, g.z, draw)
def stave(m, h, way, behind):
    """The bow once more, held by one end. behind = so much of it is before his lower hand."""
    h = Vector(h); d = Vector(way).normalized(); s = d.cross(UP).normalized() if abs(d.z) < .95 else V3(1, 0, 0); u = s.cross(d); full = .42; at = lambda t: h + d * (t * full - behind) + u * (.05 * (2 * t - 1) ** 2 - .012)
    def draw(q):
        T = (0, .1, .25, .42, .58, .75, .9, 1); C = ('warLinen', 'wood', 'warAsh', 'warRim', 'warAsh', 'wood', 'warLinen')
        for a, b, c in zip(T, T[1:], C): q.rod(at(a), at(b), .0125, None, c, 6)
        q.rod(at(0), at(1), .0048, None, 'warLinen', 4)
    firm(m, h.z, draw)
def arrow(m, tail, way, long=.24):
    a = Vector(tail); d = Vector(way).normalized()
    def draw(q): q.rod(a, a + d * long, .006, None, 'warAsh', 5); q.rod(a + d * .008, a + d * .05, .0115, .0095, 'warField', 5); q.rod(a + d * long, a + d * (long + .03), .011, .002, 'warEdge', 5)
    firm(m, a.z, draw)
def archer(m, act, p):
    way = (0, -1, .0); nock = None; shot = False; carried = V3(0, 0, 0); stick = None
    if act == 'walk':
        P = walk(p, .08); up = P['hip'][2]; P.update(lean=.07, nod=0); P['hands'][1] = V3(.15, -.035 + P['hands'][1][1] * .15, up + .045); way = (1, .12, .1); carried = V3(.045, -.01, 0)
    elif act == 'stand': i = picture(p, 4); P = stand(((-.09, -.02, .2), (-.09, -.02, .2), (-.03, -.09, .3), (-.08, -.03, .21))[i], V3(.152, .0, .235), 0, (0, .3, 0, -.25)[i], (0, .004, .19), ((-.038, .008, 0), (.04, -.012, 0)), nod=(0, -.04, .14, 0)[i]); way = (1, .15, 0); carried = V3(.035, 0, 0)
    elif act == 'ready': i = picture(p, 2); P = stand(V3(-.02, -.07, .22 + .005 * i), V3(.02, -.175, .225 + .005 * i), .08, -.5, (0, .005, .183), STEP, nod=.02); way = (.2, -.95, -.35); nock = (P['hands'][0][0], P['hands'][0][1], P['hands'][0][2]); shot = True
    elif act == 'throw': # an arrow from the quiver, on the string, drawn to the cheek, away
        i = picture(p, 6); aim = V3(.0, -.88, .47); g = V3(*((.05, -.14, .25), (.02, -.17, .28), (.0, -.185, .35), (-.005, -.19, .385), (-.005, -.2, .372), (.03, -.16, .3))[i])
        h = ((-.085, .055, .37), (.012, -.075, .27), (-.01, -.02, .335), (-.025, .03, .342), (-.075, .075, .35), (-.08, -.01, .27))[i]; P = stand(V3(*h), g, (.02, .06, -.06, -.16, -.12, .0)[i], (-.3, -.45, -.62, -.72, -.75, -.5)[i], (0, (.01, .01, .015, .022, .012, .01)[i], .172), ((-.058, .115, 0), (.055, -.105, 0)), nod=(.02, .22, -.02, -.12, -.16, -.05)[i])
        way = ((0, -.95, .1), (0, -.98, .2), aim, aim, aim, (0, -.95, .25))[i]; nock = h if i in (1, 2, 3) else None; shot = i in (1, 2, 3)
    elif act == 'cover': i = picture(p, 2); P = stand(((-.045, -.09, .27), (-.02, -.06, .33))[i], V3(.09, -.09, .14), (.42, .5)[i], .0, (0, .03, .1), ((-.05, .125, .012), (.052, -.05, 0)), nod=(.4, .55)[i], pitch=(.9, 0)); way = (.1, -1, .2)
    elif act == 'yield': P = walk((1 - p) % 1, .06); up = P['hip'][2]; P.update(lean=-.06, turn=-.3, nod=0); P['hands'] = [V3(-.09, .02, up + .05), V3(.06, -.12, up + .07)]; way = (.1, -.95, .2)
    elif act == 'run': P = run(p, .28); up = P['hip'][2]; P['hands'][1] = V3(.145, -.05 + P['hands'][1][1] * .3, up + .045); way = (1, .12, .1); carried = V3(.045, -.01, 0)
    elif act == 'strike': # there is no time for an arrow. He holds the bow with both hands like a stick
        P, _, _ = pose('chop', p, 'sword'); stick = swing(P, 'chop', p); d = Vector(stick).normalized(); a_ = P['hands'][0]; P['hands'] = [a_ + V3(.012, 0, -.01), a_ + V3(d.x * .075 + .02, d.y * .075 - .008, d.z * .075 / TALL)]
    elif act == 'parry': P, _, _ = pose('parry', p, 'sword'); i = picture(p, 4); z = (.34, .335, .33, .3)[i]; y = (-.125, -.1, -.105, -.13)[i]; P['hands'] = [V3(-.085, y, z), V3(.085, y, z + .012)]; stick = (1, 0, .08)
    else: P, _, _ = pose(act, p, 'light')
    B = body(m, P, shape=HUNTER, tunic='warRaw', hem='warWeld', belt='warWeld', skin='skinD', hair='hair', beard=True, sleeves='warRaw'); at, right, back, ahead, face, front = axes(P); H = B['head']
    firm(m, H.z, lambda q: q.rod(H + face * .03, H + face * .038, .044, .042, 'warLinen', 10)); a, b = at(-.012, .062, .045), at(-.06, .066, .185)
    m.rod(a, b, .02, .026, 'leather', 8); m.rod(a.lerp(b, .8), a.lerp(b, .92), .0285, None, 'warWeld', 8); d = (b - a).normalized()
    for x, y in ((-.012, 0), (.012, .008), (0, -.012), (.004, .014)): e = b + right * x + back * y; m.rod(e, e + d * .045, .0075, .0125, 'warLinen', 6)
    m.rod(at(.045, -.045, .06), at(-.045, -.03, .15), .009, None, 'leather', 5)
    g = B['right'] + carried; elbow = at(.08, -.01, .075); m.rod(B['right'].lerp(elbow, .2), B['right'].lerp(elbow, .62), .0195, .0205, 'warRim', 8) # a guard of leather against the string
    if sunk(act, p): bow(m, V3(-.15, -.05, .02), (-.95, 0, .2)); return P, B, None
    if stick: stave(m, B['left'] if act == 'strike' else (B['left'] + B['right']) / 2, stick, .06 if act == 'strike' else .21); return P, B, None
    N = None if nock is None else B['left']; bow(m, g, way, N)
    if shot: arrow(m, N, V3(g.x - N.x, g.y - N.y, (g.z - N.z) * TALL))
    if act == 'throw' and picture(p, 6) == 0: arrow(m, B['left'], (.25, .1, -1), .2)
    return P, B, None

def slinging(act, p):
    """How he stands, and where the sling hangs from his hand. In a brawl it hangs nowhere."""
    line = None # from the hand to the pouch
    if act == 'walk': P = walk(p, .12); up = P['hip'][2]; P.update(lean=.12, nod=-.04); P['hands'][1] = V3(.082, -.075, up + .055); P['hands'][0] = V3(-.115, -.03, up + .055); line = (-.25, math.sin(math.tau * p), -math.cos(math.tau * p))
    elif act == 'stand': # he weighs a stone in his hand
        i = picture(p, 4); P = stand(((-.09, -.06, .2), (-.05, -.11, .26), (-.05, -.11, .285), (-.09, -.06, .2))[i], V3(.082, -.075, .245), (0, .04, .02, 0)[i], (0, 0, 0, -.35)[i], (0, .005, .19), ((-.04, .008, 0), (.04, -.016, 0)), nod=(0, .3, .1, 0)[i]); P['hands'][0] = V3(*((-.135, -.05, .285), (-.12, -.09, .3), (-.12, -.09, .305), (-.135, -.05, .285))[i]); line = (-.06, .02, -1)
    elif act == 'ready': i = picture(p, 2); P = stand(V3(-.1, .035 + .01 * i, .27), V3(.045, -.12, .25), .05, -.45, (0, .012, .18), STEP, nod=.02); line = (-.1, .55, -.7)
    elif act == 'throw': # the stone in the pouch, three rounds above the head, one end goes, and he looks after it
        i = picture(p, 6); h = ((-.07, -.05, .3), (-.075, .0, .425), (-.07, -.03, .435), (-.075, .015, .43), (-.05, -.13, .4), (-.045, -.14, .3))[i]; lean, turn = ((.02, -.4), (-.05, -.45), (-.02, -.35), (-.08, -.5), (.24, .15), (.26, .2))[i]
        P = stand(V3(*h), V3(*((.05, -.11, .29), (.09, -.11, .3), (.09, -.12, .31), (.09, -.12, .32), (.1, -.03, .23), (.095, -.04, .22))[i]), lean, turn, ((0, .015, .182), (0, .02, .182), (0, .012, .184), (0, .025, .18), (0, -.025, .175), (0, -.025, .178))[i], ((-.05, .075, (0, 0, 0, 0, .02, .02)[i]), (.05, (-.05, -.05, -.05, -.07, -.095, -.095)[i], (0, 0, 0, .02, 0, 0)[i])), nod=(.1, -.05, -.05, -.12, -.02, -.08)[i], pitch=((0, 0, 0, 0, .35, .35)[i], 0))
        line = ((.05, -.35, -.75), (-.85, .3, .42), (.35, .9, .35), (.6, -.75, .4), (.05, -.95, .15), (0, -.4, -.9))[i]
    elif act == 'cover': i = picture(p, 2); P = stand(V3(-.075, -.06, .12), ((.03, -.1, .28), (.01, -.07, .335))[i], (.42, .52)[i], 0, (0, .03, .1), ((-.05, .125, .012), (.052, -.05, 0)), nod=(.4, .55)[i], pitch=(.9, 0)); line = (0, -.6, -.55)
    elif act == 'yield': P = walk((1 - p) % 1, .08); up = P['hip'][2]; P.update(lean=-.06, turn=-.25, nod=0); P['hands'] = [V3(-.1, .03, up + .04), V3(.06, -.115, up + .1)]; line = (0, .3, -.9)
    elif act == 'run': P = run(p, .34); P['hands'][1] = P['hands'][1] + V3(-.01, -.02, .015); line = (-.1, .7, -.7)
    elif act == 'strike': P, _, _ = pose('strike', p, 'sword'); i = picture(p, 6); P['hands'][1] = V3(*((.06, -.12, .27), (.05, -.13, .29), (.075, -.11, .26), (.09, -.08, .24), (.08, -.1, .25), (.065, -.12, .27))[i]); P['lean'] -= .08
    elif act == 'parry': P, _, _ = pose('parry', p, 'sword'); i = picture(p, 4); P['hands'][1] = V3(*((.03, -.135, .33), (.012, -.105, .345), (.016, -.11, .325), (.05, -.13, .26))[i])
    else: P, _, _ = pose(act, p, 'light')
    return P, line
def cords_of(m, h, line, act, p):
    """The two cords of a sling and its pouch."""
    full = act in ('throw', 'ready') and not (act == 'throw' and picture(p, 6) > 3); d = Vector(line).normalized(); whirl = act == 'throw' and picture(p, 6) in (1, 2, 3); L = .24 if whirl else .3 if act == 'stand' else .2
    lag = (V3(d.y, -d.x, 0) if whirl else V3(0, .6, -.5) - d * d.dot(V3(0, .6, -.5))).normalized()
    def cords(q): # the thin cords lag behind the hand and meet in the pouch. In the whirl they lie so close that they look like one
        for k in ((.05, .005) if full and not whirl else (.05, -.035) if act == 'stand' else (.045 if whirl else .03,)):
            line = [h + d * L * t + lag * (k * 4 * t * (1 - t)) for t in (0, .25, .5, .75, 1)]
            for a, b in zip(line, line[1:]): q.rod(a, b, .0056, None, 'brim', 4)
        e = h + d * L; q.ball(*e, .021 if full else .016, 'warRim', .8, 7)
        if full: q.ball(*(e + UP * .009), .0165, 'warLinen', 1, 7)
    firm(m, h.z, cords)
def knife(m, h, way):
    """What everybody has at his belt to cut bread with."""
    h = Vector(h); d = Vector(way).normalized(); firm(m, h.z, lambda q: (q.rod(h - d * .03, h + d * .022, .0105, None, 'warRim', 6), q.rod(h + d * .022, h + d * .115, .0145, .012, 'warEdge', 6), q.rod(h + d * .115, h + d * .155, .012, .002, 'warEdge', 6)))
def slinger(m, act, p):
    P, line = slinging(act, p)
    B = body(m, P, shape=YOUTH, tunic='warRawG', hem='warWeld', belt='rope', skin='skinL', hair='hairR'); at, right, back, *_ = axes(P); e, h = B['right'], B['left']
    # his cloak lies rolled on the left arm: that is his shield
    elbow = at(.085, -.005, .075); arm = e - elbow; low = lambda t, w, d, dz: (elbow.lerp(e, t) + V3(.006, 0, dz), w, d, .06)
    if not sunk(act, p):
        m.rod(elbow + arm * .1, elbow + arm * .82, .031, .029, 'warMoss', 8); c = elbow.lerp(e, .5)
        loft(m, [(c + V3(.008, .012, -.115), .022, .048, .1), (c + V3(.007, .01, -.09), .024, .05, .1), (c + V3(.004, 0, -.03), .023, .05, .05), (c, .022, .04, 0)], 'warMoss', V3(1, 0, 0), V3(0, 1, 0), 10, dye=lambda row, side: 'warWeld' if not row else finish.shade('warMoss', -26) if side in (2, 5, 8) else finish.shade('warMoss', 14) if side in (0, 6) else 'warMoss')
    b = at(-.074, .045, -.006); firm(m, b.z, lambda q: (q.ball(b.x, b.y, b.z, .06, 'sack', 1.02, 10), q.rod(b + V3(0, 0, .03), b + V3(0, 0, .054), .038, .042, 'warRim', 9), [q.ball(b.x + x, b.y + y, b.z + .062, .021, 'warBall', 1, 7) for x, y in ((-.018, .012), (.018, .0), (-.002, -.02))]))
    m.rod(b + V3(0, 0, .04), at(.03, -.05, .14), .0105, None, 'leather', 5); m.rod(b + V3(0, 0, .04), at(.035, .035, .15), .0105, None, 'leather', 5); H = B['head']; _, _, _, _, face, _ = axes(P); firm(m, H.z, lambda q: q.rod(H + face * .02, H + face * .032, .045, .043, 'brim', 10)) # the second sling is around his head
    for key in ('woodD', 'leather'): # no shoes: he feels the ground
        if key == 'woodD': V_, F_ = m.p.pop(key, ([], [])); m.add(V_, F_, 'skinL')
    if line: cords_of(m, h, line, act, p)
    elif act in ('strike', 'parry'): knife(m, h, (.05, -.98, .2) if act == 'strike' else (0, -.75, .6))
    return P, B, None

def roadslinger(m, act, p, who='D'):
    """A herdsman, with the sling that keeps wolves from his sheep. When they are upon him he swings the bag with the stones."""
    P, line = slinging(act, p); way = None
    if act == 'strike': way = swing(P, 'chop', p)
    B = of_the_road(m, P, who, not sunk(act, p)); at, *_ = axes(P); h = B['left']; full = 1 if not way else 1.12
    b = at(-.074, .045, -.006) if not way else h + Vector(way).normalized() * .15
    firm(m, b.z if not way else h.z, lambda q: (q.ball(b.x, b.y, b.z, .058 * full, 'sack', 1.02, 10), q.rod(b + V3(0, 0, .03), b + V3(0, 0, .052), .036, .04, 'warDrabC', 9) if not way else q.rod(h, b, .013, .03, 'sack', 7), [q.ball(b.x + x, b.y + y, b.z + .06, .02, 'rock', 1, 7) for x, y in ((-.018, .012), (.018, .0), (-.002, -.02))] if not way else None))
    if not way: m.rod(b + V3(0, 0, .04), at(.03, -.05, .14), .0105, None, 'rope', 5); m.rod(b + V3(0, 0, .04), at(.035, .035, .15), .0105, None, 'rope', 5)
    if line: cords_of(m, h, line, act, p)
    return P, B, None

def officer(m, act, p):
    if act == 'walk': P = walk(p, .08); up = P['hip'][2]; P.update(lean=-.01, nod=-.04); P['hands'][0] = V3(-.1, P['hands'][0][1], up + .02); way = (0, -.45, -.9)
    elif act == 'stand': i = picture(p, 4); P = stand(((-.1, -.04, .2), (-.1, -.04, .2), (-.03, -.1, .24), (-.1, -.045, .2))[i], ((.09, -.02, .2), (.08, -.04, .21), (.05, -.1, .225), (.09, -.02, .2))[i], -.03, (0, .35, 0, -.35)[i], (0, .004, .19), ((-.046, .004, 0), (.046, -.012, 0)), nod=-.02); way = (0, -.35, -.94) if i != 2 else (1, -.1, 0)
    elif act == 'ready': i = picture(p, 2); P = stand(((-.1, .02, .435), (-.07, -.155, .35))[i], V3(.09, -.03, .2), (-.04, .12)[i], (-.2, .1)[i], (0, .005, .184), STEP, nod=(-.12, 0)[i]); way = ((.05, -.2, 1), (.05, -1, .12))[i]
    elif act == 'cover': P, _, _ = pose('cover', p, 'light'); P['hands'][1] = V3(.05, -.11, .2); way = (0, -.9, .3)
    else: P, _, way = pose(act, p, 'sword')
    if act in ('strike', 'yield', 'chop', 'parry'): P['hands'][1] = V3(.1, -.03, P['hip'][2] + .06)
    B = body(m, P, shape=LEADER, tunic='warLinen', belt='warRim', hem='warWeld', mantle='warCloakG', skin='skin', hair='hair'); rings_of_iron(m, P, LEADER, -.04); helmet(m, B, P, 'coolus', 'warHorse', open_=True); sword = act in ('strike', 'yield', 'cover', 'chop', 'parry'); scabbard(m, P, 1, not sword)
    at, *_ = axes(P); m.ball(*at(-.05, -.036, .15), .015, 'warHelm', .8, 7); t = at(.045, -.07, .02); m.box(t.x - .024, t.y - .012, t.z - .022, t.x + .024, t.y, t.z + .024, 'woodL'); m.box(t.x - .017, t.y - .014, t.z - .015, t.x + .017, t.y - .011, t.z + .017, 'brim') # his wax tablet
    if sword: blade(m, B['left'], way)
    elif way: pole(m, B['left'], way, .035, .19, .0098, 'woodD'); firm(m, B['left'].z, lambda q: q.ball(*(B['left'] - Vector(way).normalized() * .04), .015, 'woodD', 1, 7))
    return P, B, None
def signman(m, act, p):
    """He carries the sign: bands look for it, and who is lost runs to it."""
    if act == 'walk': P = walk(p, .075); up = P['hip'][2]; P.update(lean=.02, nod=-.04); c = V3(.108, -.03, up + .04); n = (.93, -.36, 0); P['hands'] = [V3(-.075, -.1, up + .08), c - Vector(n) * .03]
    elif act == 'stand': P, _, _ = pose('stand', p, 'light'); c = V3(.112, -.03, .21); n = (.9, -.43, 0); P['hands'][1] = c - Vector(n) * .03
    elif act == 'ready': i = picture(p, 2); c = V3(.045, -.125, .235); n = (.25, -.96, .05); P = stand(V3(-.095, -.065, (.29, .315)[i]), c - Vector(n) * .03, .06, -.2, (0, .008, .18), STEP, nod=.0)
    elif act == 'hurt': P, _, _ = pose('hurt', p, 'light'); c = V3(.17, .02, .02); n = (0, -.08, 1)
    elif act in ('guard', 'run', 'fall'): P, (c, n), _ = pose(act, p, 'light'); P['hands'][0] = V3(-.088, -.055, P['hip'][2] + (.13 if act != 'fall' else .1)) # on his staff he sinks down slowly
    elif act == 'hold': P, (c, n), _ = pose(act, p, 'light'); c = V3(.05, -.125, .22) + (c - pose('cover', .76, 'light')[1][0]); n = (.2, -.95, .2); P['hands'] = [V3(-.1, -.055, .24), c - Vector(n) * .03]
    else: P, (c, n), _ = pose(act, p, 'light'); c = V3(.045, -.125, c.z); P['hands'][1] = c - Vector(n) * .03; P['hands'][0] = V3(-.1, -.055, P['hands'][0][2] + .04)
    B = body(m, P, shape=SOLDIER, tunic='warRaw', belt='warRim', skin='skinD', hair='hair'); scarf(m, P, 'warWoad'); rings_of_iron(m, P, SOLDIER); helmet(m, B, P); scabbard(m, P)
    h = B['left'] if act != 'hurt' else V3(-.085, -.03, .2); foot = 0 if act not in ('walk', 'run', 'guard') else .05 if act == 'guard' else .1; z = h.z * TALL; top = .86 + (z - .34 if act == 'ready' else 0) - (.12 if act in ('cover', 'hold', 'hurt') else (0, .05, .1, .12)[picture(p, 4)] if act == 'fall' else 0)
    if act == 'ready': foot = z - .3
    def staff(q):
        b = lambda t: V3(h.x, h.y - .004, h.z + t - z); q.rod(b(foot + .004), b(top), .0098, None, 'warAsh', 6); q.rod(b(foot), b(foot + .03), .006, .0125, 'warTinD', 6)
        q.rod(b(top - .06) + V3(-.05, 0, 0), b(top - .06) + V3(.05, 0, 0), .0095, None, 'woodD', 6); q.rod(b(top - .078), b(top - .042), .0165, None, 'rope', 7) # a short bar: the game hangs the cloth of the band from it, see src/view/war/standards.ts
        q.rod(b(top - .012), b(top + .02), .0135, .017, 'warHelm', 8); q.rod(b(top + .02), b(top + .06), .0165, .002, 'warHelm', 8)
        for t in (.27, .31): q.rod(b(top - t) + V3(0, -.016, 0), b(top - t) + V3(0, .012, 0), .023, None, 'warHelm', 9)
    firm(m, h.z, staff)
    return P, B, (c, n)

def scout(m, act, p):
    if act == 'walk': P = walk(p, .13); up = P['hip'][2]; P.update(lean=.3, nod=-.02); P['hands'][0] = V3(-.1, P['hands'][0][1] - .02, up + .03); way = (0, -.95, .12)
    elif act == 'stand': i = picture(p, 4); P = stand((-.11, -.05, .27), ((.085, -.02, .2), (.085, -.02, .2), (.035, -.08, .375), (.035, -.08, .375))[i], (0, 0, .06, .06)[i], (0, .35, .15, -.2)[i], (0, .004, .19), ((-.036, .01, 0), (.04, -.02, 0)), nod=-.04); way = (0, .03, 1)
    elif act == 'ready': i = picture(p, 2); P = stand(V3(-.1, .0, .2), ((.03, -.085, .335), (.13, -.12, .32))[i], .34, -.05, (0, .02, .15), LUNGE, nod=-.02); way = (0, -.98, .1)
    elif act == 'throw': P, _, way = pose('throw', p, 'light')
    elif act == 'cover': P, _, _ = pose('cover', p, 'light'); P.update(lean=.62, nod=.12); P['hands'][1] = V3(.06, -.14, .08); way = (0, -.98, .1)
    else: P, _, way = pose(act, p, 'light')
    B = body(m, P, shape=RUNNER, tunic='warRawB', hem='warWoad', belt='warRim', mantle='warCloakG', skin='skin', hair='hairR'); at, right, back, *_ = axes(P)
    c = at(0, .07, .135); d = (back * .9 + UP * .42).normalized(); firm(m, c.z, lambda q: (q.rod(c, c + d * .007, .083, .08, 'straw2', 14), q.rod(c + d * .006, c + d * .034, .046, .03, 'straw2', 12), q.rod(c + d * .008, c + d * .014, .048, None, 'warCloak', 12))); m.rod(at(.02, -.04, .15), at(.03, .05, .16), .006, None, 'warRim', 4)
    for foot in P['feet']: a = Vector(foot) + UP * .024; m.rod(a, a + V3(0, .004, .036), .0225, .0255, finish.shade('warRim', 34), 7)
    b = at(.07, .03, .0); firm(m, b.z, lambda q: (q.ball(*b, .033, 'gourd', 1, 9), q.ball(*(b + UP * .036), .021, 'gourd', 1, 8), q.rod(b + UP * .052, b + UP * .064, .008, None, 'warRim', 5)))
    if way and not sunk(act, p): javelin(m, B['left'], way, .2 if act != 'stand' else B['left'].z * TALL - .004, .24 if act != 'stand' else .16)
    elif sunk(act, p): javelin(m, V3(-.15, -.05, .01), (.2, -1, 0))
    return P, B, None

HELPER = Build(hips=.034, chest=.069, neck=.021, jaw=.029, nose=.016, cut='waves', sleeve=.5)
def carry(m, p):
    """Two of his neighbours carry him home. He is awake, and his arm is bound."""
    def bearer(q, hair, cut, tunic, hem, skin):
        P = burden(walk(p, .07), p, .06, .3); up = P['hip'][2]; P['hands'] = [V3(-.094, -.03, up - .005), V3(.094, -.03, up - .005)]
        body(q, P, shape=Build(**{**HELPER.__dict__, 'cut': cut}), tunic=tunic, hem=hem, belt='rope', hair=hair, skin=skin)
    z = .185 * TALL + .004 * math.cos(2 * math.tau * p)
    for x in (-.094, .094): m.rod((x, -.5, z), (x, .5, z), .0125, None, 'warAsh', 7)
    m.box(-.09, -.27, z - .008, .09, .29, z + .004, 'warLinen'); [m.rod((-.1, y, z), (.1, y, z), .0125, None, 'rope', 6) for y in (-.27, .29)]
    def lying(q):
        P = stand(V3(-.07, .06, .06), V3(-.01, .02, .1), -1.0, 0, (0, -.02, .05), ((-.03, -.19, .0), (.03, -.195, .004)), nod=-.3); B = body(q, P, shape=SOLDIER, tunic='warRaw', belt='warRim', skin='skin', hair='hair')
        at, *_ = axes(P); q.rod(at(.04, -.045, .15), B['right'], .012, .014, 'warLinen', 6); q.rod(at(-.03, -.045, .14), B['right'], .012, .014, 'warLinen', 6)
        loft(q, [(V3(0, -.21, .03), .062, .034, .03), (V3(0, -.13, .035), .066, .044, .05), (V3(0, -.03, .045), .066, .046, .04), (V3(0, .02, .06), .05, .03, 0)], 'warCloak', V3(1, 0, 0), UP, 12, dye=lambda row, side: finish.shade('warCloak', 14 if side in (2, 3) else -20 if side % 4 == 0 else 0))
    put(m, lying, 0, .02, z + .006, k=1)
    put(m, bearer, 0, -.43, k=1, hair='hair', cut='crop', tunic='warRawB', hem='warMoss', skin='skinD'); put(m, bearer, 0, .43, k=1, hair='hairR', cut='waves', tunic='warRawG', hem='warWoad', skin='skinL')

# name: who draws him, his shield, and what he can do
IN_LINE = 'walk stand ready strike chop parry guard hold run cover yield fall hurt'
ON_ROAD = 'walk stand ready strike chop parry run cover yield fall hurt'
BY_HAND = 'walk stand ready throw strike parry run cover yield fall hurt' # who throws, and what he does when they are upon him
MEN = {'levy': (levy, 'plain', IN_LINE), 'levyB': (lambda m, act, p: levy(m, act, p, 'smith'), 'plain', IN_LINE), 'levyC': (lambda m, act, p: levy(m, act, p, 'farmer'), 'plain', IN_LINE),
       'roadman': (roadman, None, ON_ROAD + ' climb'), 'roadmanB': (lambda m, act, p: roadman(m, act, p, 'B'), None, ON_ROAD + ' climb'), 'roadmanC': (lambda m, act, p: roadman(m, act, p, 'C'), None, ON_ROAD + ' climb'),
       'roadslinger': (roadslinger, None, BY_HAND), 'roadslingerB': (lambda m, act, p: roadslinger(m, act, p, 'E'), None, BY_HAND),
       'valleyman': (valleyman, 'plain', ON_ROAD), 'slinger': (slinger, None, BY_HAND), 'peltast': (peltast, 'moon', BY_HAND),
       'archer': (archer, None, BY_HAND), 'spearman': (spearman, 'long', IN_LINE), 'soldier': (soldier, 'long', 'throw ' + IN_LINE),
       'soldierB': (lambda m, act, p: soldier(m, act, p, 'B'), 'long', 'throw ' + IN_LINE), 'soldierC': (lambda m, act, p: soldier(m, act, p, 'C'), 'long', 'throw ' + IN_LINE), 'veteran': (veteran, 'long', 'walk stand'),
       'officer': (officer, None, 'walk stand ready strike cover yield fall hurt'), 'signman': (signman, 'round', 'walk stand ready guard hold cover yield fall hurt'), 'scout': (scout, None, 'walk stand ready throw cover yield fall hurt')}
FIGURES, FRAMES = {}, {}
def enlist(name, draw, kind, act):
    def man(m, p): draw(m, act, p)
    def arm(m, p):
        P, B, (c, n) = draw(m, act, p); m.cover(); PLACE.clear(); shield(m, c, n, kind, 0 if not sunk(act, p) else .4, {'soldierB': 'patched', 'soldierC': 'cover'}.get(name))
    key = name + ('' if act == 'walk' else '_' + act); FIGURES[key] = man
    if kind: FIGURES['shield_' + key] = arm
    if act != 'walk':
        n = 4 if act == 'cover' and kind else BEAT[act]; FRAMES[key] = n
        if kind: FRAMES['shield_' + key] = n
for _name, (_draw, _kind, _acts) in MEN.items():
    for _act in _acts.split(): enlist(_name, _draw, _kind, _act)
# Layers, in the order in which they lie: the man, his shield, and then one of these.
LAYERS = {'old_soldier': (old_soldier, 'ready throw strike chop parry guard hold run cover yield fall hurt'), 'roll_soldier': (layer(soldier, 'long', lambda m, P, B, act: rolled(m, P)), MEN['soldier'][2]),
          'pack_soldier': (layer(soldier, 'long', pack), 'walk stand guard'),
          **{f'{kind}_soldier{who}': (layer(lambda m, act, p, w=who: soldier(m, act, p, w), 'long', wear), acts) for who in 'BC' for kind, wear, acts in (('roll', lambda m, P, B, act: rolled(m, P), MEN['soldier'][2]), ('pack', pack, 'walk stand guard')) if (kind, who) != ('roll', 'C')}, # C wears his cloak, so he has none to roll up
          'helm_spearman': (layer(spearman, 'long', lambda m, P, B, act: helmet(m, B, P)), MEN['spearman'][2])}
for _name, (_draw, _acts) in LAYERS.items():
    for _act in _acts.split():
        _key = _name + ('' if _act == 'walk' else '_' + _act); FIGURES[_key] = lambda m, p, d=_draw, a=_act: d(m, a, p)
        if _act != 'walk': FRAMES[_key] = 4 if _act == 'cover' else BEAT[_act]
FIGURES['carry'] = carry
# The shade of a man with a shield is in the picture of his shield.
NO_SHADE = {n for n in FIGURES if 'shield_' + n in FIGURES or n.split('_')[0] in ('old', 'roll', 'pack', 'helm') or n.endswith('_climb')} # who climbs has no ground below him

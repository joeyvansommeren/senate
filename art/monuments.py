# TRIAL, not in the game: the great works of plan 32, and the yards that serve them.
#
# great_bronze    3 x 3  a woman of the town with wheat, five men high with her steps. f: 1 ground, 2 steps, 3 clay behind poles, 4 half cast, 5 finished
# circus_*        parts  sand, curve, middle wall, gates, stands of three tiles, bank: the game lays them in a row, so the circus can grow
# great_temple    8 x 8  a terrace with shops below and a wide house with three doors on top. f: 1 earth, 2 walls, 3 columns, 5 finished
# amphitheatre    8 x 8  half sunk in the ground, stairs on the outside
# builders_camp   3 x 3  tents, the table with the plan, a crane in pieces, a fire
# brickyard       2 x 2  bricks that dry under a low roof, and the kiln
# racer                  a team of four with a driver; racerdye is what the colour of the party covers
#
# Nothing here stands in models.ALL. TRIAL and FIGURES at the end are the tables that a trial render asks for.
import math
from mathutils import Vector
import kit
import elite
import detail_fittings as detail
import public_life as life
from beauty import clipped, flame, garland, on_ball
from kit import S
from people import body, put
from sites import basket, blocks, bricks, heap, ladder, lime_pit, logs, scaffold, spade, stones, tiles, trestle
from sizes import TALL
from works import brazier, crane, swag

S.update({
    # Bronze is brown and quiet: green where rain stays in a fold, bright only where hands touch it.
    'gwBronze': ('#7b5834', '#6b4b2d', 6, ''), 'gwBronzeL': ('#91703f', '#816036', 6, ''), 'gwBronzeD': ('#573f29', '#483422', 6, ''), 'gwBronzeP': ('#dcb468', '#c9a052', 6, ''), 'gwBronzeG': ('#66745a', '#56644c', 9, ''),
    'gwEye': ('#5a3f24', '#523920', 5, ''),
    'gwClay': ('#b98a66', '#a87a58', 5, ''), 'gwClayL': ('#c3946f', '#b48462', 5, ''), 'gwClayD': ('#996b4d', '#875c41', 5, ''),
    'gwMelt': ('#ffd267', '#f08e34', 7, 'glow'), 'gwEmber': ('#d9632a', '#8a3a22', 9, 'glow'),
    'gwPave': ('#cdbf9e', '#bfb08e', 3, 'flag'), 'gwStep': ('#dccfae', '#cfc19e', 4, ''), 'gwWorn': ('#eadfc4', '#ded1b2', 5, ''), 'gwRiser': ('#b6a785', '#a69775', 5, ''),
})
plain = kit.mat
def shining(k): # bronze has a soft light of its own; everything else in the town is matt
    if k in kit._m or not k.startswith('gwBronze'): return plain(k)
    m = plain(k); n, l = m.node_tree.nodes, m.node_tree.links; out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); matt = next(x for x in n if x.type == 'BSDF_DIFFUSE')
    glow = n.new('ShaderNodeBsdfGlossy'); glow.inputs['Color'].default_value = kit.lin('#ffdf9c'); glow.inputs['Roughness'].default_value = .5
    mix = n.new('ShaderNodeMixShader'); mix.inputs[0].default_value = .075; l.new(matt.outputs[0], mix.inputs[1]); l.new(glow.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0]); return m
kit.mat = shining

wave = lambda x: .5 + .5 * math.cos(x)
def smooth(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def bump(x, w): return math.exp(-(x / w) ** 2)
def table(rows, z): # a value between the rows of a table, without corners
    for a, b in zip(rows, rows[1:]):
        if z <= b[0]: t = min(1, max(0, (z - a[0]) / (b[0] - a[0]))); t = t * t * (3 - 2 * t) * .5 + t * .5; return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]
    return list(rows[-1][1:])
def surface(m, at, nu, nv, paint, closed=True, keep=None): # a net of nu x nv faces. at(u, v) and paint(u, v) with 0..1
    P = [[Vector(at(i / nu, j / nv)) for i in range(nu + (not closed))] for j in range(nv + 1)]; parts = {}
    for j in range(nv):
        for i in range(nu):
            q = (P[j][i], P[j][(i + 1) % nu if closed else i + 1], P[j + 1][(i + 1) % nu if closed else i + 1], P[j + 1][i])
            if keep and not all(keep(p) for p in q): continue
            V, F = parts.setdefault(paint((i + .5) / nu, (j + .5) / nv), ([], [])); n = len(V); V.extend(tuple(p) for p in q); F.append((n, n + 1, n + 2, n + 3))
    for mt, (V, F) in parts.items(): m.add(V, F, mt)


# ---------- small true things: who lives there, what broke, what was mended ----------
def bird(m, x, y, z, rot=0, kind='dove', k=1.25): import animals; put(m, animals.dove, x, y, z, rot, k, p=(.6, 0, .3)[int(abs(x * 7 + y * 3)) % 3]) if kind == 'dove' else gull_(m, x, y, z, rot)
def gull_(m, x, y, z, rot=0): c, s = math.cos(rot), math.sin(rot); P = lambda a, b, h: (x + a * c - b * s, y + a * s + b * c, z + h); m.rod(P(0, .07, .06), P(0, -.05, .075), .02, .036, 'gwWhite', 8); m.rod(P(0, .11, .055), P(0, -.01, .085), .014, .034, 'gwGreyM', 7); m.ball(*P(0, -.075, .12), .026, 'gwWhite', 1, 8); m.rod(P(0, -.095, .118), P(0, -.135, .11), .009, .004, 'gwStraw', 4); [m.rod(P(a, 0, 0), P(a, 0, .05), .005, None, 'gwStraw', 4) for a in (-.012, .012)]
def dog_asleep(m, x, y, z, rot=0): import animals; put(m, animals.dog, x, y, z, rot, 1.3, p=0, down=1)
def cat_(m, x, y, z, rot=0): import animals; put(m, animals.cat, x, y, z, rot, 1.3, p=0)
def strokes(m, P, u, z, w, rows, mt='gwHair', gap=.045, seed=1): # writing that one sees and cannot read: rows of short strokes
    for j in range(rows):
        x = u; k = j * 3 + seed
        while x < u + w * (1 - .22 * ((j + seed) % 3 == 0)):
            k += 1; h = .026 if k % 3 else .034; m.add([P(x, z - j * gap, .003), P(x + .013, z - j * gap, .003), P(x + .013, z - j * gap + h, .003), P(x, z - j * gap + h, .003)], [(0, 1, 2, 3)], mt); x += .024 if k % 4 else .045
def game_board(m, x, y, z, k=.11): # three squares scratched in the stone, and the pebbles of a game that nobody finished
    for a in (k, k * .66, k * .33): [m.box(x + min(p, q), y + min(r_, t), z, x + max(p, q), y + max(r_, t), z + .002, 'gwRain') for p, q, r_, t in ((-a, a, -a, -a + .007), (-a, a, a - .007, a), (-a, -a + .007, -a, a), (a - .007, a, -a, a))]
    [m.ball(x + p * k, y + q * k, z + .01, .013, 'gwWhite' if i % 2 else 'dark', .7, 6) for i, (p, q) in enumerate(((-1, -1), (.66, 0), (0, 1), (1, .3), (-.33, -.33)))]
def clamp(m, x, y, z, along=True): a, b = (.05, .009) if along else (.009, .05); m.box(x - a, y - b, z, x + a, y + b, z + .003, 'gwBronzeD'); [m.box(x + s * a - .014 * (not along) - .008 * along, y + s * b * (not along) - .014 * along - .008 * (not along), z, x + s * a + .014 * (not along) + .008 * along, y + s * b * (not along) + .014 * along + .008 * (not along), z + .003, 'gwBronzeD') for s in (-1, 1)]
def crack(m, pts, z, mt='gwRain'): [m.add([(a[0] - .006, a[1], z), (a[0] + .006, a[1], z), (b[0] + .006, b[1], z), (b[0] - .006, b[1], z)], [(0, 1, 2, 3)], mt) for a, b in zip(pts, pts[1:])]
def mended_tiles(m, a, b, c, d, u0, u1, t0, t1, step=.16): # a few new tiles in an old roof: they are paler for some years
    a, b, c, d = map(Vector, (a, b, c, d)); up = d - a; along = b - a; n = along.cross(up).normalized(); n = n if n.z > 0 else -n
    for i in range(round((u1 - u0) / step)):
        for j in range(2): p = a + along * ((u0 + i * step) / along.length) + up * (t0 + (t1 - t0) * j / 2) + n * .034; q = along.normalized() * step * .42; w = up * ((t1 - t0) / 2 * .97); (i + j) % 4 != 3 and m.add([tuple(p), tuple(p + q * 2), tuple(p + q * 2 + w), tuple(p + w)], [(0, 1, 2, 3)], 'gwNewTile')
S.update({'gwNewWood': ('#d8b684', '#cba673', 9, ''), 'gwNewTile': ('#d59a6c', '#c78a5e', 8, '')})

# ---------- the great bronze ----------
# She is one unit high here and looks to -y. She stands on her right leg; the left knee comes forward under the cloth.
BODY = [(0, .142, .112, 0, .004), (.05, .134, .107, 0, .002), (.16, .121, .1, 0, 0), (.3, .115, .098, -.002, 0), (.43, .12, .096, -.006, .002), (.5, .112, .086, -.006, .002), (.6, .088, .068, 0, .002), (.65, .092, .076, .002, -.004), (.7, .1, .083, .003, -.008), (.75, .105, .072, .003, 0), (.79, .103, .057, .003, .004), (.815, .07, .046, .003, .003), (.835, .031, .033, .003, -.002), (.87, .0265, .029, .003, -.004), (.9, .026, .029, .002, -.006)]
def trunk(a, z): # the body without folds: angle, height
    w, d, cx, cy = table(BODY, z); c, s = math.cos(a), math.sin(a); r = 1
    if s < 0 and .62 < z < .77: r += .13 * bump(z - .7, .035) * (bump(a - math.radians(242), .42) + bump(a - math.radians(298), .42))
    knee = .5 * bump(z - .275, .1) * bump(a - math.radians(292), .5) + .2 * bump(z - .1, .13) * bump(a - math.radians(296), .36); r += knee * (s < 0)
    r += .1 * bump(z - .43, .08) * bump(a - math.radians(90), .7); return Vector((cx + w * r * c, cy + d * r * s, z)), knee
def cloth(a, z, fold): p, _ = trunk(a, z); w, d, cx, cy = table(BODY, z); q = Vector((p.x - cx, p.y - cy, 0)); return p + q.normalized() * fold
def pleat(a, z): # deep pipes over the leg that carries her, quiet cloth over the other knee
    knee = trunk(a, z)[1]; n = a * 15 + .7 * math.sin(a * 3) + 1.2 * math.sin(z * 5); return (wave(n) ** .7 - .55) * (.008 + .014 * smooth(.5, .02, z)) * (1 - min(.85, knee * 2.4))
def tone(h, metal): return metal + ('G' if h < -.62 and metal == 'gwBronze' else 'D' if h < -.35 else 'L' if h > .6 else '')
def woman(m, k, x=0, y=0, z=0, metal='gwBronze', top=2., low=-1., wheat=True, rot=0):
    """Only what stands between low and top: so she is cast in pieces, and one looks into the hollow of the bronze."""
    n = kit.Model(1); keep = (lambda p: low < p.z < top) if top < 1.5 or low > 0 else None; whole = lambda h: low < h < top; tau = math.tau
    # The dress to the ground, and its upper part that falls over the girdle.
    surface(n, lambda u, v: cloth(u * tau, v * .56, pleat(u * tau, v * .56)), 210, 70, lambda u, v: tone(pleat(u * tau, v * .56) / (.006 + .008 * smooth(.5, .02, v * .56)), metal), keep=keep)
    small = lambda a, h: (wave(a * 19 + 2 * math.sin(h * 9)) - .5) * .007 * smooth(.84, .7, h) + .007
    surface(n, lambda u, v: cloth(u * tau, .5 + v * .4, small(u * tau, .5 + v * .4)), 190, 46, lambda u, v: metal if v > .62 else tone((small(u * tau, .5 + v * .4) - .007) / .0035, metal), keep=keep)
    for h in (.602, .611): surface(n, lambda u, v, h=h: cloth(u * tau, h, .012) + Vector((0, 0, .006 * math.sin(v * tau))) + (cloth(u * tau, h, 1) - cloth(u * tau, h, 0)) * .006 * math.cos(v * tau), 60, 6, lambda u, v: metal + 'L', keep=keep)
    # The mantle: from the right hip across the body up to the left shoulder, and down behind.
    def edge(a): return .47 + .325 * smooth(-.55, .8, math.cos(a - .12)) - .02 * math.sin(a), .2 + .035 * math.cos(a * 2 + 1) - .05 * bump(math.cos(a) - 1, .3)
    def over(a, v): hi, lo = edge(a); h = lo + (hi - lo) * v; f = wave(v * 27 + 3.1 * math.cos(a - .2) + .8 * math.sin(a * 2)) ** .8 - .5; return h, .02 + f * .016 * smooth(0, .1, v) * (.5 + .5 * smooth(1, .8, v)) + .006 * smooth(.08, 0, v)
    surface(n, lambda u, v: cloth(u * tau, *over(u * tau, v)), 150, 80, lambda u, v: tone((over(u * tau, v)[1] - .02) / .0112, metal), keep=keep)
    def roll(u, v): a, b = u * tau, v * tau; hi = edge(a)[0]; p = cloth(a, hi, .02 + .017 * math.cos(b)); return p + Vector((0, 0, .019 * math.sin(b) + .003 * math.sin(a * 23 + b)))
    surface(n, roll, 150, 8, lambda u, v: metal + ('D' if v > .55 and v < .85 else 'L' if .1 < v < .4 else ''), keep=keep)
    # A free end of the mantle hangs from the left arm, to the knee.
    def fall(u, v): s = u * 2 - 1; h = .63 - v * (.35 + .03 * wave(u * 14)); return (.152 + .014 * math.sin(s * 11) + .012 * v, .01 + s * .05 * (1 + .3 * v), h)
    if top > .64 and low < .2: surface(n, fall, 44, 20, lambda u, v: tone(math.sin((u * 2 - 1) * 11) * .9, metal), closed=False)
    tube = lambda a, b, r, s, mt=metal: whole(max(a[2], b[2])) and n.rod(a, b, r, s, mt, 20)
    knob = lambda p, r, mt=metal, sq=1: whole(p[2]) and n.ball(*p, r, mt, sq, 18)
    # Arms. The right one goes down and offers a few ears, the left one carries the sheaf.
    R, E, H = (-.089, .004, .783), (-.163, .012, .632), (-.196, -.118, .575); knob(R, .0345); tube(R, (-.142, .01, .69), .0345, .036); tube((-.142, .01, .69), E, .027, .025); knob(E, .025); tube(E, H, .025, .0165)
    hand(n, H, (-.03, -.09, -.02), whole, metal)
    R, E, H = (.095, .006, .783), (.158, .006, .638), (.098, -.118, .652); knob(R, .036); tube(R, E, .037, .04); knob(E, .038); tube(E, (.13, -.052, .645), .039, .033); tube((.13, -.052, .645), H, .023, .017)
    # The sheaf leans on her shoulder and stands out beside her head, so that one knows her from every side.
    if top > .9 and wheat:
        root, neck = Vector((.108, -.085, .52)), Vector((.142, -.092, .7))
        for i in range(13): # they lean apart and nod, each in its own way
            a = i * 2.4 + .4; q = math.sqrt((i + .7) / 13.5); out = Vector((math.cos(a) * q, math.sin(a) * q * .75, 0)); foot = root + out * .026 + Vector((0, 0, .03 * math.sin(i * 7))); mid = neck + out * .016
            P = [foot, mid, mid + Vector((.018, 0, .075)) + out * .03, mid + Vector((.034, 0, .135 + .02 * math.sin(i * 5))) + out * .068]; tip = P[-1] + Vector((.008, 0, .022)) + out * .034
            for b, c in zip(P + [tip], P[1:] + [tip]): (c - b).length > .001 and n.rod(b, c, .0036, .0032, metal, 5)
            d = (out * 1.15 + Vector((.25, 0, .45 - .75 * q))).normalized(); ear(n, tip, d, .06, metal)
        n.rod(neck - Vector((.004, 0, .016)), neck + Vector((.003, 0, .012)), .021, .021, metal + 'D', 14)
    if top > .6 and low < .5:
        for i in range(3): p = Vector(H_LOW) + Vector((.008 * (i - 1), .004 * (i % 2), 0)); d = Vector((-.28 + .3 * i, -.4 + .2 * (i % 2), -1)).normalized(); q = p + d * .05; n.rod(p - d * .03, q, .0035, None, metal, 5); ear(n, q, d, .06, metal)
    if top > .9: head(n, metal)
    for x0, y0, s in () if low > 0 else ((-.052, -.092, -.1), (.07, -.135, .28)): # the feet come out from under the hem
        def sole(u, v, x0=x0, y0=y0, s=s): a = u * tau; w = .03 * (1 - .25 * v); q = Vector((w * math.cos(a), .062 * math.sin(a) * (1 - .35 * v), .004 + .034 * v)); return (x0 + q.x * math.cos(s) - q.y * math.sin(s), y0 + q.x * math.sin(s) + q.y * math.cos(s), q.z * (1 - .55 * max(0, -math.sin(a))))
        surface(n, sole, 22, 5, lambda u, v, x0=x0: metal + ('P' if metal == 'gwBronze' and x0 > 0 else '')); n.ball(x0, y0 + .02, .03, .024, metal, .8, 12)
        for i in range(5): t = (i - 2) * .0115; n.ball(x0 + t - s * .055, y0 - .055 + abs(i - 1) * .004, .009, .0085 if i else .011, metal + ('P' if metal == 'gwBronze' and x0 > 0 else ''), .9, 8)
    for mt, (V, F) in n.p.items(): m.add([(x + (-a * math.cos(rot) - b * math.sin(rot)) * k, y + (b * math.cos(rot) - a * math.sin(rot)) * k, z + c * k) for a, b, c in V], [q[::-1] for q in F], mt) # built for the other hand and turned over
H_LOW = (-.2, -.142, .572)
def ear(n, p, d, L, metal): # wheat: grains in three rows, with a beard
    side = d.orthogonal().normalized(); other = d.cross(side)
    for j in range(6):
        for i in range(3): a = i * math.tau / 3 + j * 1.05; q = p + d * (L * j / 6) + (side * math.cos(a) + other * math.sin(a)) * .0066 * (1 - .06 * j); n.rod(q, q + d * .0135 + (side * math.cos(a) + other * math.sin(a)) * .003, .0062, .0025, metal + ('L' if j % 2 else ''), 6)
    for i in range(4): a = i * math.tau / 4; n.rod(p + d * L * .85, p + d * L * 1.6 + (side * math.cos(a) + other * math.sin(a)) * .012, .002, .001, metal + 'L', 4)
def hand(n, H, along, whole, metal): # open, with the palm up
    if not whole(H[2]): return
    d = Vector(along).normalized(); side = d.cross(Vector((0, 0, 1))).normalized(); H = Vector(H); n.rod(H, H + d * .034, .0165, .0215, metal, 14)
    for i in range(4): a = H + d * .034 + side * (.0092 * (i - 1.5)); n.rod(a, a + d * (.028 + .005 * (i in (1, 2))) + Vector((0, 0, .004)), .0062, .0045, metal, 8)
    n.rod(H + d * .014 + side * .014, H + d * .038 + side * .029 + Vector((0, 0, .008)), .007, .0045, metal, 8)
def head(n, metal, who='wheat'):
    c, tilt, turn = Vector((.002, -.012, .935)), -.13, .06; k = 1.17
    def place(p): # she looks out over the roofs
        x, y, z = p; y, z = y * math.cos(tilt) - z * math.sin(tilt), z * math.cos(tilt) + y * math.sin(tilt); x, y = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn); return c + Vector((x, y, z)) * k
    def skull(a, b): # a = round the head, 0 at the face; b = up
        x, y, z = math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b); jaw = 1 - .24 * smooth(-.1, -.9, z); X, Y, Z = x * .043 * jaw, y * .053 * (1 - .1 * smooth(-.2, -1, z)), z * .062
        if y < 0:
            g = lambda cx, cz, wx, wz: math.exp(-((X - cx) / wx) ** 2 - ((Z - cz) / wz) ** 2)
            Y -= .0145 * g(0, -.0065, .0065, .012) * smooth(-.024, -.012, Z) + .006 * g(0, .006, .006, .012) + .0045 * g(0, -.0265, .012, .0045) + .003 * g(0, -.034, .01, .004) + .007 * g(0, -.05, .013, .009) + .003 * (g(.022, -.014, .012, .012) + g(-.022, -.014, .012, .012)) + .004 * (g(.017, .017, .012, .004) + g(-.017, .017, .012, .004)); Y += .008 * (g(.0175, .0055, .0095, .0065) + g(-.0175, .0055, .0095, .0065)) + .004 * g(0, -.0305, .013, .0018)
        return X, Y, Z
    def face(u, v):
        X, Y, Z = skull((u - .5) * math.tau, (v - .5) * math.pi); 
        if Y < -.02 and 0 < Z < .006 and .011 < abs(X) < .024: return 'gwEye' # the eyes are of another stone, set in later
        if Y < -.03 and abs(Z + .0305) < .0026 and abs(X) < .013: return metal + 'D'
        return metal + ('L' if Y < -.03 and abs(X) < .006 and Z < .01 else '')
    surface(n, lambda u, v: place(skull((u - .5) * math.tau, (v - .5) * math.pi)), 90, 70, face)
    if who != 'wheat': # short curls, and a beard: the god has a full one, the potter has not shaved this week
        full = who != 'potter'; r_ = __import__('random').Random(6)
        for i in range(230):
            u, v = r_.random() * math.tau, r_.uniform(-.55, 1.5); X, Y, Z = skull(u, v); line = .03 if Y < -.012 else .004 if Y < .012 else -.045
            Z > line and n.ball(*place((X * 1.09, Y * 1.08, Z * 1.05 + .002)), r_.uniform(.0085, .0115) * (1.1 if full else .95), metal + ('D' if i % 3 == 0 else 'L' if i % 7 == 0 else ''), .9, 7)
        for i in range(150 if full else 60):
            u = r_.gauss(0, .75); Z = r_.uniform(-.064 if full else -.056, -.018); X, Y, _ = skull(u, math.asin(max(-1, Z / .062))); X, Y = (X, Y) if abs(X) + abs(Y) > .02 else (r_.uniform(-.02, .02), -.045)
            if abs(X) < .016 and -.041 < Z < -.02: continue # the mouth is free
            full and Z < -.045 and (X := X * .8); n.ball(*place((X * 1.05, Y * 1.06, Z - (.012 if full and Z < -.045 else 0))), .0095 if full else .0055, metal + ('D' if i % 2 else ''), .9, 6)
        return
    # Hair: parted in the middle, in waves to a knot at the neck. No band and no crown: she is nobody but herself.
    def hair(u, v):
        a, b = (u - .5) * math.tau, -.75 + v * (math.pi / 2 + .75); x, y, z = math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b); line = .66 - .95 * abs(math.sin(a)) ** 1.7 if y < 0 else -.3 - .5 * y
        w = wave(abs(a) * 5 + b * 11) * .0035 * smooth(1.5, 1.1, b); g = .0065 * smooth(line - .05, line + .12, z) - .008 * (z < line - .05); part = .003 * bump(a, .1) * (y < 0); return Vector((x * (.043 + g + w - part), y * (.053 + g + w - part) + .003, z * (.062 + g + w - part)))
    surface(n, lambda u, v: place(hair(u, v)), 100, 40, lambda u, v: metal + ('D' if wave(abs((u - .5) * math.tau) * 5 + (-.75 + v * 2.32) * 11) < .6 else ''))
    for i in range(5): n.ball(*place((0, .064 + .009 * math.sin(i * 1.26), -.02 + .009 * math.cos(i * 1.26))), .024, metal + ('D' if i % 2 else ''), 1, 14)
    n.ball(*place((0, .078, -.02)), .015, metal + 'L', 1, 12)

# The two others who can stand there. They fill the same height, so the table of parts is the same for all three.
MAN = [(.46, .098, .078, 0, .004), (.52, .1, .078, 0, .004), (.58, .096, .072, 0, .002), (.65, .108, .08, 0, -.002), (.71, .122, .086, 0, -.002), (.76, .128, .078, 0, .002), (.8, .112, .058, 0, .006), (.825, .066, .046, 0, .004), (.845, .036, .036, 0, .0), (.9, .033, .034, 0, -.006)]
def man(m, k, x=0, y=0, z=0, metal='gwBronze', who='potter', keep_=lambda h: True):
    """A potter with his jar, in a short tunic and an apron, clay to the elbows. Or a god: a cloak round the hips, a staff, a bowl. No raised arm and no crown."""
    n = kit.Model(1); tau = math.tau; god = who in ('god', 'hercules'); tube = lambda a, b, r, s, mt=metal: n.rod(a, b, r, s, mt, 18); knob = lambda p, r, mt=metal, sq=1: n.ball(*p, r, mt, sq, 16)
    def limb(points): # a leg or an arm that swells and narrows
        for (a, r), (b, s) in zip(points, points[1:]): tube(a, b, r, s); knob(b, s)
    skin_ = lambda a, h: Vector((table(MAN, h)[2] + table(MAN, h)[0] * math.cos(a), table(MAN, h)[3] + table(MAN, h)[1] * math.sin(a), h))
    out_ = lambda a, h, d: skin_(a, h) + Vector((math.cos(a), math.sin(a), 0)) * d
    # Legs: he stands on the right one. The left knee is a little forward.
    for s, kx, ky, fx, fy in ((-1, -.056, -.006, -.054, .012), (1, .074, -.05, .088, -.035)):
        limb([((s * .048, .0, .5), .056), ((s * .054, ky * .5, .39), .052), ((kx, ky, .27), .036), ((kx + (fx - kx) * .35, ky + (fy - ky) * .3 + .014, .2), .038), ((fx, fy + .012, .06), .0205), ((fx, fy, .03), .024)])
        def sole(u, v, fx=fx, fy=fy, s=s): a = u * tau; w = .029 * (1 - .25 * v); return (fx + w * math.cos(a) + s * .008, fy - .032 + .062 * math.sin(a) * (1 - .35 * v), .003 + .036 * v * (1 - .5 * max(0, -math.sin(a))))
        surface(n, sole, 22, 5, lambda u, v: metal + 'D' if god and v < .3 else metal); n.ball(fx + s * .004, fy - .012, .03, .025, metal, .85, 12); n.ball(fx + s * .008, fy - .045, .021, .023, metal, .7, 12); [n.ball(fx + s * .008 + (i - 2) * .011, fy - .085 + abs(i - 2) * .004, .01, .0088, metal, .9, 8) for i in range(5)]
    if god: # the cloak round his hips, with its end over the left arm, and a bare chest
        fold = lambda a, h: (wave(a * 9 + 14 * h + 2 * math.sin(a)) ** .8 - .5) * .017 * smooth(.56, .4, h)
        def cloak(u, v): a = u * tau; h = .1 + .46 * v + .045 * math.cos(a) * v; f = 1 + .1 * (1 - v); b = table(MAN, max(.46, h)); w = 1.16 + .16 * (1 - v); return (b[2] + (b[0] * w + fold(a, h)) * f * math.cos(a), b[3] + (b[1] * w + fold(a, h) + .012 * (math.sin(a) < 0)) * f * math.sin(a), h)
        surface(n, cloak, 170, 60, lambda u, v: tone(fold(u * tau, .1 + .46 * v) / .0085, metal))
        roll = lambda u, v: out_(u * tau, .555 + .05 * math.cos(u * tau), .021 + .017 * math.cos(v * tau)) + Vector((0, 0, .02 * math.sin(v * tau) + .004 * math.sin(u * tau * 17)))
        surface(n, roll, 120, 8, lambda u, v: metal + ('L' if .1 < v < .4 else 'D' if .55 < v < .85 else ''))
        fall = lambda u, v: (.155 + .013 * math.sin((u * 2 - 1) * 10) + .012 * v, .0 + (u * 2 - 1) * .045 * (1 + .3 * v), .64 - v * (.37 + .03 * wave(u * 13)))
        surface(n, fall, 40, 20, lambda u, v: tone(math.sin((u * 2 - 1) * 10) * .9, metal), closed=False)
        surface(n, lambda u, v: skin_(u * tau, .54 + .34 * v) + Vector((0, -.012 * bump(.54 + .34 * v - .725, .03) * (bump(u * tau - math.radians(245), .4) + bump(u * tau - math.radians(295), .4)) + .006 * bump(u * tau - math.radians(270), .1) * smooth(.8, .6, .54 + .34 * v), 0)), 90, 36, lambda u, v: metal + ('D' if abs(u * tau - math.radians(270)) < .05 and v < .55 or abs(v - .4) < .02 and math.sin(u * tau) < -.6 else ''))
    else: # a tunic to the knee, pulled up through a belt, and an apron of leather that has seen much clay
        fold = lambda a, h: (wave(a * 13 + 1.2 * math.sin(a * 3)) ** .7 - .5) * .016 * smooth(.58, .32, h)
        def skirt(u, v): a = u * tau; h = .3 + .29 * v; b = table(MAN, max(.46, h)); w = 1.1 + .24 * (1 - v); return (b[2] + (b[0] * w + fold(a, h)) * math.cos(a) + .01 * (1 - v), b[3] - .012 * (1 - v) + (b[1] * w + fold(a, h)) * math.sin(a), h + .006 * math.sin(a * 5) * (1 - v))
        surface(n, skirt, 170, 36, lambda u, v: tone(fold(u * tau, .3 + .29 * v) / .008, metal))
        surface(n, lambda u, v: skin_(u * tau, .78 + .12 * v), 50, 14, lambda u, v: metal)
        small = lambda a, h: (wave(a * 15 + 3 * math.sin(h * 24)) - .5) * .008 * smooth(.83, .6, h) + .012 * smooth(.835, .79, h) + .002 + .014 * bump(h - .605, .02)
        surface(n, lambda u, v: out_(u * tau, .58 + .25 * v, small(u * tau, .58 + .25 * v)), 150, 40, lambda u, v: tone((small(u * tau, .58 + .25 * v) - .013) / .005, metal))
        surface(n, lambda u, v: out_(u * tau, .582 + .013 * math.sin(v * tau), .02 + .008 * math.cos(v * tau)), 70, 6, lambda u, v: metal + 'D')
        def apron(u, v): a = math.radians(270) + (u * 2 - 1) * .95; h = .33 + .36 * v; b = table(MAN, max(.46, h)); w = 1.15 + .2 * smooth(.6, .3, h); return (b[2] + b[0] * w * math.cos(a) * (1 - .35 * smooth(.55, .69, h)), b[3] - .012 * abs(math.sin(a)) ** 4 - .014 * smooth(.6, .33, h) + b[1] * w * math.sin(a), h)
        surface(n, apron, 34, 26, lambda u, v: metal + ('L' if (int(u * 9) * 7 + int(v * 11) * 5) % 13 == 0 else 'D' if u < .05 or u > .95 or v < .04 else ''), closed=False)
        for q in (-1, 1): tube((q * .034, -.083, .685), (q * .05, -.03, .81), .005, None, metal + 'D')
    # Arms.
    if god:
        limb([((-.118, .004, .775), .038), ((-.146, .014, .7), .034), ((-.168, .008, .62), .026), ((-.19, -.055, .585), .024), ((-.205, -.115, .57), .0165)]); hand(n, (-.205, -.115, .57), (-.02, -.09, -.01), lambda h: True, metal)
        n.turn(-.216, -.172, .573, [(.012, 0), (.03, .006), (.043, .018), (.04, .018), (.02, .009)], metal + 'L', 18) # a flat bowl for wine
        limb([((.118, .004, .775), .038), ((.15, .012, .7), .035), ((.17, -.002, .63), .027), ((.168, -.06, .64), .024), ((.158, -.108, .668), .0175)]); knob((.157, -.122, .676), .023); [n.rod((.139, -.128 + .002 * i, .662 + .0095 * i), (.176, -.128 + .002 * i, .662 + .0095 * i), .0062, None, metal, 6) for i in range(4)]
        if who == 'hercules': # he leans on his club, thick end down
            limb([((.15, -.12, .03), .038), ((.152, -.12, .3), .03), ((.156, -.121, .69), .014)]); [knob((.15 + .03 * math.cos(i * 2.4), -.12 + .03 * math.sin(i * 2.4), .06 + .045 * i), .013, metal + 'D') for i in range(6)]
        else: tube((.128, -.112, .0), (.17, -.128, 1.0), .0105, .0095, metal + 'D'); knob((.17, -.128, 1.006), .0165, metal + 'L')
    else:
        jar = [(.034, 0), (.05, .012), (.082, .075), (.091, .125), (.074, .175), (.04, .2), (.034, .222), (.049, .236), (.04, .236)]; jx, jy, jz = .128, -.098, .53
        n.turn(jx, jy, jz, jar, metal + 'L', 26); [n.turn(jx, jy, jz + h, [(q, 0), (q + .0025, .004), (q, .008)], metal + 'D', 26) for h, q in ((.118, .0915), (.135, .0895))]; n.cyl(jx, jy, jz + .222, jz + .225, .034, None, metal + 'D', 18)
        limb([((-.118, .004, .775), .039), ((-.15, .01, .7), .035), ((-.158, -.012, .635), .027), ((-.09, -.105, .66), .024), ((-.015, -.15, .705), .017)]); knob((.012, -.158, .718), .021); [n.rod((.012, -.158, .718 - .008 * i + .012), (.05, -.168 + .004 * i, .718 - .011 * i + .012), .0062, .005, metal, 6) for i in range(4)] # one hand lies on it
        limb([((.118, .004, .775), .039), ((.172, .012, .7), .035), ((.2, -.0, .625), .028), ((.196, -.075, .565), .024), ((.158, -.14, .535), .018)]); knob((.146, -.158, .532), .022) # the other carries it from below
        for q, z0 in ((-1, .79), (1, .79)): tube((q * .11, .004, z0), (q * (.142 if q < 0 else .16), .01, .715), .046, .049, metal) # short sleeves
        for a, b in (((-.158, -.012, .635), (-.12, -.063, .648)), ((.2, 0, .625), (.198, -.04, .592))): [knob(Vector(a).lerp(Vector(b), t) + Vector((.012 * math.sin(t * 40), .01 * math.cos(t * 33), .014)), .013, metal + 'L', .7) for t in (.0, .35, .7)] # clay that has dried on his arms
    head(n, metal, who); c, q = math.cos(0), 0
    for mt, (V, F) in n.p.items():
        L = [f for f in F if keep_(sum(V[i][2] for i in f) / len(f))]; m.add([(x - a * k, y + b * k, z + h * k) for a, b, h in V], [f[::-1] for f in L], mt)
FIGURE_ = {'wheat': woman, 'potter': lambda *a: man(*a, who='potter'), 'god': lambda *a: man(*a, who='god')}
ANSWERS = ('wheat', 'potter', 'god')

FEET, SIZE = .86, 3.42 # where she stands, and how high she is: with the steps five men
def ground(m, stage):
    m.box(-1.47, -1.47, 0, 1.47, 1.47, .016, 'gwPave' if stage == 5 else 'siteE')
    if stage == 4: m.prism([(.78, -1.45), (1.45, -1.45), (1.45, -.25), (1.05, -.3), (.9, -.95), (.6, -1.1)], .016, .02, 'soot')
def steps(m, first=0): # three steps, high enough to sit on. The lowest comes last, when the casters have left its place
    if first: m.box(-.985, -.985, 0, .985, .985, .165, 'rubble'); [m.box(-1.2, q, 0, -.985, q + .4, .165, 'gwRiser') for q in (.8, .39)]
    for i in range(first, 3):
        a, z = 1.2 - .215 * i, .165 * (i + 1); m.box(-a, -a, z - .165, a, a, z - .035, 'gwRiser'); m.box(-a - .012, -a - .012, z - .035, a + .012, a + .012, z, 'gwStep')
        for s in 'frbl': # the stones, and where people sit the edge is worn pale
            R = (-a, -a, a, a); n = 5 - i
            for j in range(1, n): u = 2 * a * (j + .12 * math.sin(i * 3 + j * 5)) / n; m.on(R, s, u - .005, u + .005, z - .16, z - .036, 0, .003, 'travB')
            c = a * (1 + .25 * math.sin(i * 2 + 'frbl'.index(s) * 1.7)); m.on(R, s, c - .33, c + .33, z - .012, z + .002, -.07, .014, 'gwWorn')
def pedestal(m): # a block with one plain frame, and the names of who paid
    z = .495; a = .5; m.box(-a - .06, -a - .06, z, a + .06, a + .06, z + .05, 'travL'); m.box(-a, -a, z + .05, a, a, FEET - .06, 'travA'); m.box(-a - .05, -a - .05, FEET - .06, a + .05, a + .05, FEET, 'travL'); R = (-a, -a, a, a)
    for s in 'fb': m.on(R, s, .16, .84, z + .1, FEET - .1, 0, .012, 'gwBronzeG'); [m.on(R, s, .21, .79 - .07 * (j % 2), z + .195 - .035 * j, z + .206 - .035 * j, .012, .016, 'gwBronzeL') for j in range(3)]
def sitter(m, x, y, z, rot, look, turn=0, nod=.1, hands=((-.045, -.08, .198), (.05, -.085, .188))):
    put(m, lambda q: body(q, dict(hip=(0, .03, .185 / TALL), lean=.06, turn=turn, nod=nod, feet=((-.035, -.115, -.005), (.035, -.12, -.005)), hands=list(hands), elbows=((-1, .2, -.4), (1, .2, -.4))), **look), x, y, z - .19, rot)
OLD = dict(actor='oldman', tunic='cream', long=True, hair='hairG', skin='skinD', mantle='slate', beard=True)
MAID = dict(actor='womanA', tunic='blue', long=True, head='bun', hem='white', belt='cream')
LAD = dict(actor='manD', tunic='ochre', hair='hairR', belt='leather', hem='woodL')
GIRL = dict(actor='womanB', tunic='wine', long=True, skin='skinL', hair='hair', hem='yellow', belt='ochre')
def pegs(m, R, h=.24):
    a, b, c, d = R
    for p, q in (((a, b), (c, b)), ((c, b), (c, d)), ((c, d), (a, d)), ((a, d), (a, b))): m.rod((*p, 0), (*p, h), .019, .015, 'woodN', 6); m.rod((*p, h * .8), (*q, h * .8), .008, None, 'white', 4)
def furnace(m, x, y): # a stove of clay, a pit beside it in which the mould stands, and the glow of the metal
    m.turn(x, y, .016, [(.215, 0), (.225, .1), (.19, .34), (.14, .5), (.12, .53)], 'brickD', 16); m.cyl(x, y, .53, .546, .1, None, 'gwEmber', 12); m.box(x - .07, y - .235, .03, x + .07, y - .19, .15, 'gwMelt')
    for i in range(3): m.turn(x, y, .12 + .13 * i, [(.23 - .024 * i, 0), (.226 - .024 * i, .03)], 'soot', 16)
def pit(m, x, y, r=.2): # the mould stands in the ground up to its neck, and the metal runs into it
    m.turn(x, y, .016, [(r + .1, 0), (r + .08, .05), (r + .02, .07)], 'dig', 18); m.cyl(x, y, .06, .072, r + .02, None, 'gwEmber', 18); m.cyl(x, y, .06, .15, .12, .11, 'gwClayD', 14); m.cyl(x, y, .15, .158, .088, None, 'gwMelt', 14)
    m.add([(x - .03, -.84, .15), (x + .06, -.84, .15), (x + .04, y, .165), (x - .04, y, .165)], [(0, 1, 2, 3)], 'gwMelt'); [m.box(q, y + .1, .05, q + .025, -.84, .17, 'brickD') for q in (x - .065, x + .055)]
def great_bronze(m, f, v):
    m.r.seed(8); ground(m, f)
    if f == 1:
        pegs(m, (-1.2, -1.2, 1.2, 1.2)); m.box(-1.0, -1.0, .016, 1.0, 1.0, .024, 'dig'); m.box(-.93, -.93, .02, .93, .93, .03, 'soil'); heap(m, .62, .72, .28, .2); heap(m, .3, .86, .2, .13); spade(m, .2, .55, .03); basket(m, -.2, .2, 'soil'); basket(m, -.5, -.8, 'soil'); m.box(-.7, -.2, .03, -.2, .1, .04, 'soilL'); return
    if f == 2:
        steps(m, 1); m.box(-.5, -.5, .495, .5, .5, .62, 'rubble'); m.box(-.5, -.5, .62, .02, .1, .72, 'travA'); blocks(m, .3, -1.36, (3, 2)); bricks(m.at(-1.38, -1.3), 0, 0, 3, 3, 4, 'brick'); m.at(); lime_pit(m, -.45, -1.24); m.box(-.1, .1, .62, .4, .42, .63, 'lime2'); logs(m, 1.08, -.6, .8, 5, 'y'); ladder(m, (1.42, .6, 0), (.98, .6, .46)); return
    if f < 5:
        steps(m, 1); pedestal(m); R = (-.62, -.62, .62, .62)
        if f == 3:
            woman(m, SIZE, 0, .04, FEET, 'gwClay'); scaffold(m, R, [1.55, 2.6, 3.62], 4.3, .16, .47, skip=(('f', 0), ('r', 1), ('f', 2)), braces=False); ladder(m, (.4, -1.2, .16), (.4, -.8, 1.7)); ladder(m, (.8, .3, 1.55), (.8, -.1, 2.75)); ladder(m, (-.1, -.8, 2.6), (-.4, -.8, 3.75))
            heap(m, 1.22, -.75, .23, .2, 'gwClayD'); heap(m, 1.25, -.35, .16, .12, 'gwClay'); basket(m, .7, -1.25, 'gwClay', 1.2); basket(m, .45, -1.3, 'gwClay', 1.1); m.turn(1.24, -1.24, .016, [(.12, 0), (.16, .16), (.15, .16)], 'oakL', 12); m.cyl(1.24, -1.24, .15, .16, .14, None, 'waterS', 12)
        else:
            woman(m, SIZE, 0, .04, FEET, 'gwBronze', .6); scaffold(m, R, [1.55, 2.6], 2.95, .16, .47, skip=(('f', 0), ('r', 1), ('f', 1)), braces=False); ladder(m, (-.45, -1.2, .16), (-.45, -.8, 1.7)); ladder(m, (.8, .3, 1.55), (.8, -.1, 2.75))
            peak = (0, .02, 4.42) # a tripod over her, with the chest on the rope
            for x, y in ((-.74, -.74), (.74, -.74), (.0, .8)): m.rod((x, y, .33), peak, .034, .026, 'wood', 7)
            for q in (-.05, .05): m.rod((q, .02, 4.36), (q * 4.4, .04, 3.98), .008, None, 'ropeD', 4)
            woman(m, SIZE, 0, .04, 1.22, 'gwBronze', .84, .6, False); m.rod((-.3, .04, 3.96), (.3, .04, 3.96), .025, None, 'woodL', 6)
            m.box(-1.42, -1.42, .016, -.75, -1.02, .05, 'straw'); woman(m, SIZE, -1.1, -1.18, .05 - .868 * SIZE, 'gwBronze', 2, .868, False, .35) # her head waits on straw
            furnace(m, 1.2, -.62); pit(m, 1.17, -1.17); m.box(1.08, -.3, .016, 1.4, .02, .12, 'oakL'); m.add([(1.1, -.32, .12), (1.38, -.32, .12), (1.38, 0, .14), (1.1, 0, .14), (1.24, -.34, .2), (1.24, .02, .34)], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)], 'leather'); m.rod((1.24, .02, .34), (1.24, .2, .4), .014, None, 'woodL', 5)
            for i in range(4): m.box(-.45 + .16 * i, -1.32, .016, -.33 + .16 * i, -1.2, .06, 'gwBronzeL'); i % 2 and m.box(-.4 + .16 * i - .1, -1.31, .06, -.4 + .16 * i + .02, -1.21, .1, 'gwBronze')
            logs(m, 1.1, .3, .7, 6, 'y', 'bark')
        return
    steps(m); pedestal(m); FIGURE_[ANSWERS[v]](m, SIZE, 0, .04, FEET); bird(m, .66, -.36, FEET + .605 * SIZE, 1.0) if v == 0 else None; bird(m, .2 if v == 0 else .3, .14 if v == 0 else .05, FEET + (.81 if v == 0 else .815) * SIZE, -2.2); [m.rod((.21 + .02 * i, .2, FEET + .8 * SIZE - .02), (.23 + .02 * i, .24, FEET + .72 * SIZE - .04 * i), .008, .004, 'gwWhite', 4) for i in range(2)]
    game_board(m, .62, -1.09, .166); dog_asleep(m, 1.08, .62, .166, 1.4); clamp(m, -.55, -1.13, .1665); crack(m, [(-.56, -1.2), (-.54, -1.12), (-.57, -1.0)], .1662)
    for x, y, k in ((-.36, -.9, 1.1), (-.24, -.95, .8)): m.jar(x, y, .33, k, 'samian')
    basket(m.at(.62, -.72, .495), 0, 0, 'wheat', 1.1); m.at()

# ---------- the circus: parts that the game lays in a row along y. The gates stand at the far end, the curve at the near one ----------
S.update({
    'gwSand': ('#d9c69d', '#d6c39a', 2.2, ''), 'gwSandD': ('#c4ad84', '#c1aa81', 4, ''), 'gwRut': ('#ac9162', '#a28759', 7, ''), 'gwSeaBronze': ('#7d9c7f', '#6a876d', 8, ''),
    'gwTurf': ('#8f9a58', '#7b874b', 5, ''), 'gwTurfD': ('#6e7b43', '#5f6c3a', 9, ''), 'gwTurfL': ('#a6ad69', '#969f5c', 9, ''), 'gwPlaster': ('#e6d6b4', '#ddcaa6', 4, ''), 'gwOchre': ('#c98f4c', '#b87f40', 5, ''),
    'gwPlank': ('#b48a59', '#a07847', 11, ''), 'gwPlankL': ('#c9a270', '#b88f5d', 11, ''), 'gwPlankD': ('#7b5836', '#66472b', 11, ''),
    'gwRed': ('#a83f37', '#943730', 8, ''), 'gwWhite': ('#ece3cd', '#ddd2b8', 8, ''), 'gwBlue': ('#4a7293', '#3f6482', 8, ''), 'gwGreen': ('#5f7d43', '#527039', 8, ''),
})
PARTIES = ('gwRed', 'gwWhite', 'gwBlue', 'gwGreen')
R = 2.25 # half the width of the sand
def tufts(m, x0, y0, x1, y1, n, z=.0, free=None):
    for _ in range(n):
        x, y = m.r.uniform(x0, x1), m.r.uniform(y0, y1)
        if free and not free(x, y): continue
        k = m.r.uniform(.5, 1.1); mt = m.r.choice(('gwTurfD', 'gwTurfL', 'gwTurfD'))
        for a in (-.6, 0, .7): m.add([(x - .012, y, z), (x + .012, y, z), (x + .035 * a * k, y + .01 * a, z + .07 * k)], [(0, 1, 2)], mt)
def circus_turf(m, f, v): m.r.seed(8 + v); m.add([(-1.01, -1.01, 0), (1.01, -1.01, 0), (1.01, 1.01, 0), (-1.01, 1.01, 0)], [(0, 1, 2, 3)], 'gwTurf'); tufts(m, -.95, -.95, .95, .95, 9); v == 0 and [m.ball(m.r.uniform(-.8, .8), m.r.uniform(-.8, .8), .03, .014, 'whiteF', 1, 5) for _ in range(5)]
LANES = (.52, .67, 1.02, 1.17, 1.42, 1.57, 1.86, 2.01) # where the wheels run. Most teams keep close to the wall
def circus_sand(m, f, v): # two tiles of the straight. f: 1 bare, 2 with the ruts of many races
    m.box(-R, -1.015, 0, R, 1.015, .012, 'gwSand' if f == 2 else 'gwTurf')
    if f == 1: m.r.seed(14); [m.box(s * .5, -1.06, .006, s * 1.8, 1.06, .0135, 'gwSand') for s in (-1, 1)]; tufts(m, -2.2, -.95, 2.2, .95, 34, .013, lambda x, y: not .6 < abs(x) < 1.7)
    if f == 2: [m.box(s * .36, -1.035, .012, s * 1.36, 1.035, .0135, 'gwSandD') for s in (-1, 1)]
    for s in (-1, 1):
        for i, x in enumerate(LANES if f == 2 else LANES[2:7:2]): w = .024 if i < 4 else .016; m.add([(s * x - w, -1.035, .015), (s * x + w, -1.035, .015), (s * x + w * .8, 0, .015), (s * x + w, 1.035, .015), (s * x - w, 1.035, .015), (s * x - w * 1.2, 0, .015)], [(0, 1, 2, 3, 4, 5)], 'gwRut' if i < 4 else 'gwSandD')
def round_part(m, r0, r1, z0, z1, mt, a0=180, a1=360, n=36, y=1.1):
    P = lambda r, i: (r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), y + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
    for i in range(n): m.add([(*P(r0, i), z0), (*P(r1, i), z0), (*P(r1, i + 1), z0), (*P(r0, i + 1), z0), (*P(r0, i), z1), (*P(r1, i), z1), (*P(r1, i + 1), z1), (*P(r0, i + 1), z1)], [(4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7)], mt)
def circus_curve(m, f, v): # the half circle at the near end; its middle lies at y = 1.1
    m.r.seed(4); round_part(m, .0, R, 0, .012, 'gwSand' if f == 2 else 'gwTurf')
    if f == 1: round_part(m, .5, 1.8, .012, .0135, 'gwSand')
    for s in (-1, 1): m.box(s * .5, 1.09, .004, s * 1.8, 1.16, .0136, 'gwSand') if f == 1 else [m.box(s * a, 1.09, .004, s * b, 1.14, .0136, c) for a, b, c in ((0, .4, 'gwSand'), (.4, 1.36, 'gwSandD'), (1.36, R, 'gwSand'))]; [m.box(s * x - .02, 1.09, .0136, s * x + .02, 1.14, .0142, 'gwRut' if i < 4 else 'gwSandD') for i, x in enumerate(LANES if f == 2 else LANES[2:7:2])]
    if f == 2: round_part(m, .4, 1.36, .012, .0135, 'gwSandD')
    for i, r in enumerate(LANES if f == 2 else LANES[2:7:2]): round_part(m, r - .02, r + .02, .012, .015, 'gwRut' if i < 4 else 'gwSandD')
    bank(m, lambda t, out: ((R + out) * math.cos(math.pi * (1 + t)), 1.1 + (R + out) * math.sin(math.pi * (1 + t))), 30, 13)
def bank(m, at, n, posts): # earth thrown up from the track, grown green, with one rail
    prof = [(0, .012), (.1, .13), (.26, .15), (.42, 0)]
    for i in range(n):
        for (a, z), (b, w) in zip(prof, prof[1:]): m.add([(*at(i / n, a), z), (*at(i / n, b), w), (*at((i + 1) / n, b), w), (*at((i + 1) / n, a), z)], [(0, 1, 2, 3)], 'gwTurfL' if a == .1 else 'gwTurf')
    P = [at(i / posts, .13) for i in range(posts + 1)]
    for p in P: m.rod((*p, .1), (*p, .36), .02, .017, 'gwPlankD', 6)
    for z in (.33, .24): [m.rod((*p, z), (*q, z), .013, None, 'gwPlank', 5) for p, q in zip(P, P[1:])]
    for _ in range(n * 2): p = at(m.r.random(), m.r.uniform(.2, .42)); m.add([(p[0] - .012, p[1], .06), (p[0] + .012, p[1], .06), (p[0] + m.r.uniform(-.02, .02), p[1], .2)], [(0, 1, 2)], m.r.choice(('gwTurfD', 'gwTurfL')))
def circus_bank(m, f, v): m.r.seed(5); bank(m, lambda t, out: (out - .2, -1 + 2 * t), 6, 4); [m.add([(-.2, y, .0), (-.1, y, .13), (.06, y, .15), (.22, y, 0)], [(0, 1, 2, 3)], 'gwTurfD') for y in (-1, 1)] # two tiles of it, beside the straight
def circus_posts(m, f, v): # all that a track needs at first: a post to turn round. v = 1: the one at the other end
    m.cyl(0, 0, 0, .06, .16, .13, 'tufaL', 12); m.cyl(0, 0, .05, 1.15, .062, .045, 'gwPlankL', 10); [m.cyl(0, 0, z, z + .11, .064 - z * .012, None, 'gwRed', 10) for z in (.45, .85)]; m.ball(0, 0, 1.17, .055, 'gwPlank', 1, 10); [m.cyl(.3 * math.cos(a), .3 * math.sin(a), 0, .05, .035, None, 'stone', 6) for a in (.4, 2.5, 4.4)]
def cones(m, y, s): # three cones on a half round base: here one turns
    m.r.seed(3); n = 14; P = [(.42 * math.cos(math.pi * i / n), y + s * .42 * math.sin(math.pi * i / n)) for i in range(n + 1)]; P = P if s > 0 else P[::-1]
    m.prism(P, 0, .3, 'gwPlaster'); Q = [(x * 1.05, y + (b - y) * 1.05) for x, b in P]; m.prism(Q, .3, .34, 'travL'); m.prism(Q, 0, .07, 'gwRed')
    for x, d in ((-.24, .12), (0, .27), (.24, .12)): m.cyl(x, y + s * d, .34, .4, .105, .095, 'travL', 14); m.turn(x, y + s * d, .4, [(.085, 0), (.078, .18), (.058, .4), (.034, .56), (.012, .62)], 'gwOchre', 14); m.cyl(x, y + s * d, .62, .66, .074, .071, 'travL', 14); m.ball(x, y + s * d, 1.03, .03, 'gwBronzeL', 1.2, 8)
W = .23
def circus_spina(m, f, v): # the wall in the middle: 5 tiles, with a shrine under a tree, water, and grass where nobody walks
    a, b = -2.5, 2.5; m.box(-W, a, 0, W, b, .26, 'gwPlaster'); m.box(-W - .008, a, 0, W + .008, b, .07, 'gwRed'); m.box(-W - .02, a, .26, W + .02, b, .3, 'travL'); cones(m, a, -1); cones(m, b, 1); m.box(-W + .06, a + .06, .3, W - .06, b - .06, .306, 'gwTurf'); m.r.seed(6); tufts(m, -.12, a + .1, .12, b - .1, 26, .3)
    for s in 'lr':
        for i in range(8): u = .32 + i * .62; m.on((-W, a, W, b), s, u - .2, u + .2, .105, .225, 0, .006, 'gwOchre' if i % 2 else 'stuccoR')
        for i in (1, 4, 6): u = i * .62 + .1; m.on((-W, a, W, b), s, u, u + .1, .07, .25, .004, .009, 'travB') # where wheels have hit it
    x, y = 0, -1.62; m.box(-.16, y - .12, .3, .16, y + .12, .4, 'tufaL'); m.box(-.13, y - .09, .4, .13, y + .09, .58, 'travA'); m.box(-.17, y - .13, .58, .17, y + .13, .62, 'travL'); flame(m, 0, y, .62, 1.1); garland(m, (.135, y - .09, .56), (.135, y + .09, .56), .06, 5)
    y = -1.05; m.rod((0, y, .3), (.02, y + .02, .72), .035, .022, 'bark', 7); m.leaves(.02, y + .03, 1.0, .3, ('cypress', 'leafB', 'leafA'), .85, 150, .04); on_ball(m, .02, y + .03, 1.0, .3, .85, 14, .022, ('whiteF', 'roseL'))
    y = -.4; m.box(-.17, y - .24, .3, .17, y + .24, .42, 'travA'); m.box(-.13, y - .2, .42, .13, y + .2, .424, 'waterS'); [m.jar(q, y + d, .3, 1.15, 'clay') for q, d in ((-.08, .34), (.09, .33))]
def dolphin(m, x, y, z, k=1, down=False, mt='gwSeaBronze'): # it looks along -y. When a lap is run its head goes down
    P = [(-.2, -.045), (-.13, .015), (-.04, .05), (.06, .045), (.14, .01), (.2, .06), (.235, .125)]; r = [.017, .043, .058, .053, .035, .021, .012]; t = 1.25 if down else 0; c, s = math.cos(t), math.sin(t); P = [(a * c - h * s, a * s + h * c) for a, h in P]; at = lambda p, q=0: (x + q * k, y + p[0] * k, z + p[1] * k)
    for (p, a), (q, b) in zip(zip(P, r), list(zip(P, r))[1:]): m.rod(at(p), at(q), a * k, b * k, mt, 10); m.ball(*at(q), b * k, mt, 1, 9)
    e = P[-1]; [m.rod(at(e), at((e[0] + .02 * c, e[1] + .05), q), .02 * k, .006, mt, 6) for q in (-.07, .07)]; b = P[2]; m.add([at((b[0], b[1] + .045)), at((b[0] + .08, b[1] + .04)), at((b[0] + .07, b[1] + .125))], [(0, 1, 2)], mt)
def circus_dolphins(m, f, v): # seven of green bronze on a beam. f = how many laps are run, plus one
    a, b = -1.26, 1.26
    for y in (a + .1, b - .1): m.box(-.1, y - .1, .3, .1, y + .1, .36, 'travL'); m.cyl(0, y, .36, .92, .055, .046, 'gwPlaster', 12); m.box(-.085, y - .085, .9, .085, y + .085, .95, 'travL')
    m.box(-.075, a, .95, .075, b, 1.04, 'travA'); m.box(-.095, a - .02, 1.04, .095, b + .02, 1.07, 'travL'); m.box(-.079, a + .03, .97, .079, b - .03, 1.02, 'gwRed')
    for i in range(7): y = a + .18 + i * .36; m.cyl(0, y, 1.07, 1.14, .02, None, 'gwBronzeD', 6); dolphin(m, 0, y, 1.2, .98, i < f - 1)
def wheel_(m, x, y, z, r=.15): # one that broke, waiting for the wheelwright
    n = 14; A = lambda g, k=1: (x + r * k * math.cos(g), y + .07 - .1 * (r * k * math.sin(g) + r) / (2 * r), z + r + r * k * math.sin(g)); [m.rod(A(i * math.tau / n), A((i + 1) * math.tau / n), .018, None, 'gwPlankD', 5) for i in range(n) if i not in (3, 4)]; [m.rod(A(0, 0), A(g), .013, None, 'gwPlankL', 5) for g in (.4, 1.5, 3.5, 4.6)]; m.ball(*A(0, 0), .032, 'gwPlankD', 1, 7)
def circus_gates(m, f, v): # four doors that open at once. f: 1 shut, 2 open. They look to -y, to the sand
    n, w, y0, y1, h = 4, 4.6 / 4, -.55, .6, 1.02; X = [-2.3 + w * i for i in range(5)]; top = 1.42
    m.box(-2.36, y0 - .1, 0, 2.36, y1 + .06, .02, 'gwSandD'); m.box(-2.3, y0 + .08, 1.24, 2.3, y1, top, 'gwPlaster')
    for i, x in enumerate(X):
        m.box(x - .1, y0, .02, x + .1, y1, 1.24, 'gwPlaster'); m.box(x - .115, y0 - .02, .02, x + .115, y1 + .02, .22, 'stuccoR'); m.box(x - .125, y0 - .035, .74, x + .125, y0 + .12, .79, 'travL')
        m.box(x - .05, y0 - .09, .02, x + .05, y0, .5, 'travA'); m.ball(x, y0 - .055, .6, .055, 'travL', 1.2, 10); m.box(x - .062, y0 - .1, .5, x + .062, y0, .54, 'travL') # a plain old man's head on each pier
    for i in range(n):
        c, q = (X[i] + X[i + 1]) / 2, w / 2 - .1; k = 10
        for j in range(k): # the arch
            a, b = -q + 2 * q * j / k, -q + 2 * q * (j + 1) / k; z = .78 + .38 * math.sqrt(max(0, 1 - ((a + b) / 2 / q) ** 2))
            for Y0, Y1 in ((y0, y0 + .12), (y1 - .12, y1)): m.box(c + a, Y0, z, c + b, Y1, 1.24, 'gwPlaster')
            m.box(c + a, y0 - .02, z, c + b, y0, z + .07, 'travL')
        m.box(c - q, y1 - .3, .02, c + q, y1 - .2, .9, 'dark') if f == 1 else None; m.box(c - .17, y0 - .028, 1.24, c + .17, y0 - .004, 1.4, PARTIES[i]); m.box(c - .2, y0 - .02, 1.22, c + .2, y0, 1.42, 'gwPlankD')
        for s in (-1, 1): # two leaves of lattice
            for j in range(5):
                t = .03 + (q - .05) * j / 4
                if f == 1: m.box(c + s * t - .018, y0 + .03, .05, c + s * t + .018, y0 + .055, .8 + .2 * (1 - t / q), 'gwPlank')
                else: m.box(c + s * (q - .03), y0 - .02 - (q - .06) * j / 4, .05, c + s * q, y0 + .02 - (q - .06) * j / 4, .86, 'gwPlank')
            for z in (.12, .44, .74):
                if f == 1: a, b = sorted((c + s * .015, c + s * q)); m.box(a, y0 + .022, z, b, y0 + .062, z + .05, PARTIES[i] if z == .44 else 'gwPlankD')
                else: m.box(c + s * (q - .035), y0 - q + .02, z, c + s * (q + .005), y0 + .02, z + .05, PARTIES[i] if z == .44 else 'gwPlankD')
    wheel_(m, -2.12, y0 - .17, 0); m.turn(2.12, y0 - .2, .02, [(.05, 0), (.07, .1), (.065, .1)], 'gwPlankD', 9); m.cyl(2.12, y0 - .2, .1, .11, .058, None, 'gwWater', 9); bird(m, 1.3, y0 + .02, 1.66, .5); bird(m, 1.46, y0 + .03, 1.66, -.6)
    m.box(-2.4, y0 - .04, 1.42, 2.4, y1 + .05, 1.47, 'travL'); m.box(-2.3, y0 + .06, 1.47, 2.3, y1 - .04, 1.476, 'gwWorn')
    for A in ((-2.37, y0 - .02, -.62, y0 + .06), (.62, y0 - .02, 2.37, y0 + .06), (-2.37, y0 + .06, -2.29, y1 + .03), (2.29, y0 + .06, 2.37, y1 + .03), (-2.29, y1 - .05, 2.29, y1 + .03)): m.box(*A[:2], 1.47, *A[2:], 1.62, 'gwPlaster'); m.box(A[0] - .015, A[1] - .015, 1.62, A[2] + .015, A[3] + .015, 1.655, 'tileC')
    # The box of who starts the race: he drops a white cloth over the rail.
    m.box(-.62, y0 - .03, 1.47, .62, y0 + .06, 1.76, 'gwPlaster'); m.box(-.65, y0 - .05, 1.76, .65, y0 + .08, 1.8, 'travL'); m.box(-.14, y0 - .056, 1.5, .14, y0 - .04, 1.8, 'gwWhite')
    for x in (-.56, .56): [m.column(x, y, 1.47, 2.2, .036, 'gwPlaster', 'travL') for y in (y0 + .12, y1 - .16)]
    m.box(-.62, y0 + .06, 2.2, .62, y1 - .1, 2.26, 'gwPlankD'); m.gable(-.6, y0 + .08, .6, y1 - .12, 2.26, .2, 'x', 'gwPlaster', .1)
ROW, DEEP, UP = 5, .175, .135 # the stands: rows, how deep, how high
def circus_stand(m, f, v): # three tiles of seats that look to +x. v: 0 timber, 1 stone
    y0, y1, back = -1.5, 1.5, -.5; z = lambda i: .3 + UP * i; x = lambda i: .43 - DEEP * i; m.r.seed(7)
    if v == 0:
        n = 6
        for i in range(ROW):
            for j in range(4): a = y0 + 3 * j / 4; m.box(x(i) - .125, a + .01, z(i) - .03, x(i), a + .74, z(i) - .001 * (j % 2), m.r.choice(('gwPlank', 'gwPlankL', 'gwPlank')))
            m.box(x(i) - DEEP - .01, y0, z(i) - .1, x(i) - .125, y1, z(i) - .075, 'gwPlankD'); m.box(x(i) - .02, y0, z(i) - .12, x(i) - .008, y1, z(i) - .03, 'gwPlankD')
        for j in range(n + 1):
            y = y0 + .03 + (2.94) * j / n; m.rod((.43, y, .22), (back, y, z(ROW) - .1), .022, None, 'gwPlankD', 6)
            for i in range(0, ROW, 2): m.rod((x(i) - .05, y, 0), (x(i) - .05, y, z(i) - .05), .022, None, 'gwPlankD', 6)
            m.rod((back + .02, y, 0), (back + .02, y, z(ROW) + .17), .024, .02, 'gwPlankD', 6)
            if j < n: d = .49; m.rod((back, y, .05), (back, y + d, z(ROW) - .2), .014, None, 'gwPlank', 5); j % 2 and m.rod((back, y + d, .05), (back, y, z(ROW) - .2), .014, None, 'gwPlank', 5)
        for h in (.1, .16): m.rod((back + .02, y0, z(ROW) + h - .02), (back + .02, y1, z(ROW) + h - .02), .014, None, 'gwPlank', 6)
        m.box(.44, y0, .03, .47, y1, .4, 'gwPlank'); m.box(.43, y0, .39, .49, y1, .42, 'gwPlankL'); [m.box(.47, y0 + .5 * j + .06, .1, .476, y0 + .5 * j + .44, .34, 'gwPlankD' if j % 2 else 'gwPlankL') for j in range(6)]
        for i in range(5): strokes(m, face((-.47, y0, .478, y1), 'r'), .12 + .58 * i, .24, .3, 2, ('gwWhite', 'gwCream')[i % 2], .06, i)
        m.box(x(2) - .125, .32, z(2) - .001, x(2) + .004, .9, z(2) + .006, 'gwNewWood'); m.box(-.38, 1.2, 0, -.2, 1.38, .12, 'gwPlank')
        for y in (y0 + .02, y1 - .02): m.rod((.43, y, .25), (back, y, z(ROW) - .08), .03, None, 'gwPlank', 6)
        m.box(-.5, -.28, .0, -.62, .28, .02, 'gwPlank'); ladder(m, (-.82, .62, 0), (-.5, .62, z(ROW)), .07)
    else:
        for i in range(ROW): m.box(x(i) - DEEP * 1.15, y0, 0 if i == 0 else z(i) - UP - .06, x(i), y1, z(i) - .03, 'seatF'); [m.box(x(i) - DEEP - .01, y0 + 3 * j / 5 + .003, z(i) - .03, x(i) + .012, y0 + 3 * (j + 1) / 5 - .003, z(i) - .002 * (j % 2), m.r.choice(('seatS', 'seatU', 'seatS', 'seatT'))) for j in range(5)]
        for s in (-.75, .75): [m.box(x(i), s - .1, z(i), x(i) + .085, s + .1, z(i) + UP / 2, 'seatT') for i in range(1, ROW)] # two flights of steps
        for i in range(4): strokes(m, face((-.5, y0, .507, y1), 'r'), .16 + .74 * i, .3, .42, 2, 'gwWine' if i % 2 else 'gwHair', .065, i + 4)
        m.box(.43, y0, 0, .5, y1, .42, 'gwPlaster'); m.box(.42, y0, .42, .52, y1, .46, 'travL'); m.box(.43, y0, 0, .506, y1, .1, 'stuccoR'); t = z(ROW) + .06; m.box(back, y0, t - .3, back + .12, y1, t + .08, 'tufaL'); m.box(back - .03, y0, t + .08, back + .14, y1, t + .12, 'travL'); m.box(back - .02, y0, t - .3, back, y1, t - .25, 'travL')
        for j in range(4): # arches at the back, with a shaded walk behind them
            c = y0 + .375 + .75 * j
            for s in (-1, 1): m.box(back, c + s * .375, 0, back + .12, c + s * .26, t - .3, 'tufaL'); m.box(back - .012, c + s * .375, .3, back + .12, c + s * .25, .34, 'travL')
            for k in range(8): a, b = -.26 + .065 * k, -.26 + .065 * (k + 1); q = .34 + .24 * math.sqrt(max(0, 1 - ((a + b) / 2 / .26) ** 2)); m.box(back, c + a, q, back + .12, c + b, t - .3, 'tufaL')
        m.box(back + .32, y0 + .02, 0, back + .34, y1 - .02, t - .3, 'dark'); m.box(back + .12, y0 + .02, 0, back + .32, y1 - .02, .02, 'gwSandD')
        for y in (y0, y1): s = 1 if y > 0 else -1; [m.box(back + .02, y - s * .08, 0, x(i) + .012, y, z(i) + .1, 'tufaL') for i in range(ROW)]; [m.box(x(i) - DEEP, y - s * .09, z(i) + .1, x(i) + .03, y + s * .0, z(i) + .13, 'travL') for i in range(ROW)]


# ---------- the teams ----------
S.update({
    'gwDye': ('#a83f37', '#983a33', 8, ''), 'gwBay': ('#8f5a38', '#7c4c2f', 6, ''), 'gwBayD': ('#5f3d2a', '#513323', 6, ''), 'gwChest': ('#a86d40', '#955e36', 6, ''), 'gwGrey': ('#c9c1b2', '#b5ad9f', 6, ''), 'gwMane': ('#33241c', '#2a1d17', 9, ''), 'gwManeL': ('#8f867a', '#7d756b', 9, ''),
    'gwHoof': ('#3b2f28', '#2f2620', 6, ''), 'gwDust': ('#dcc79a', '#d1ba8b', 6, ''),
})
def horse(m, x, y, k, p, coat, mane, knot=False): # at full gallop, to -y. k = how high the withers stand
    from people import bend, loft
    q = p % 1; rise = .055 * math.cos(math.tau * (q - .93)); pitch = .075 * math.sin(math.tau * (q - .1)); X, Z = Vector((1, 0, 0)), Vector((0, 0, 1))
    n = kit.Model(1)
    def P(b, h, a=0): b2 = b - .4; return Vector((a, .4 + b2 * math.cos(pitch) + (h - .8) * math.sin(pitch), .8 + rise + (h - .8) * math.cos(pitch) - b2 * math.sin(pitch)))
    rows = [(-.24, .88, .64, .1), (-.17, .97, .53, .165), (-.02, 1.0, .47, .2), (.17, .965, .45, .215), (.38, .95, .49, .215), (.53, .97, .55, .2), (.68, 1.0, .57, .21), (.82, .96, .62, .18), (.92, .86, .7, .09)]
    loft(n, [(P(b, (t + u) / 2), w, (t - u) / 2, 0) for b, t, u, w in rows], coat, X, Vector((0, .1, -1)), 14)
    nod = .06 * math.sin(math.tau * (q - .2)); base, poll = P(-.08, .82), P(-.52, 1.17 + nod); nose = poll + Vector((0, -.31, -.27 + nod * .5)); side = (poll - base).normalized().cross(X)
    loft(n, [(base.lerp(poll, t), w, d, 0) for t, w, d in ((0, .145, .235), (.35, .11, .2), (.75, .08, .145), (1, .07, .115))], coat, X, side, 12)
    loft(n, [(poll.lerp(nose, t) + Vector((0, 0, .02)), w, d, 0) for t, w, d in ((-.12, .055, .06), (.12, .078, .105), (.45, .06, .083), (.8, .045, .058), (1.02, .042, .045))], coat, X, (nose - poll).normalized().cross(X), 12); n.ball(*(nose + Vector((0, .0, .015))), .04, 'gwMane' if coat != 'gwGrey' else 'gwManeL', .8, 8)
    for s in (-1, 1): n.rod(poll + Vector((s * .04, .01, .07)), poll + Vector((s * .055, .05, .17)), .025, .006, coat, 6); n.ball(*(poll + Vector((s * .068, -.1, -.03))), .017, 'dark', 1, 6)
    for i in range(6): t = i / 5; a = base.lerp(poll, .12 + .95 * t) + side * (-.2 + .08 * t) * (1 if side.z < 0 else -1); n.rod(a, a + Vector((0, .13, .02 + .03 * math.sin(math.tau * (q + t * .4)))), .035, .012, mane, 6)
    a = P(.9, .92); b = a + Vector((0, .2, .06 + .05 * math.sin(math.tau * q))); c = b + Vector((.03 * math.sin(math.tau * q), .27, -.12)); n.rod(a, b, .04, .05, 'gwDye' if knot else mane, 7); n.rod(b, c, .05, .012, mane, 7)
    # Hind feet strike first, then the fore feet; then for a moment all four are in the air, drawn in below the belly.
    for s, rear, at in ((-1, True, .0), (1, True, .13), (-1, False, .36), (1, False, .5)):
        t = (q - at) % 1; reach = .46 if rear else .5
        if t < .26: foot = Vector((0, -reach + 2 * reach * t / .26, 0))
        else: w = (t - .26) / .74; foot = Vector((0, reach * math.cos(math.pi * w), .36 * math.sin(math.pi * w) ** .8))
        root = P(.71, .74, s * .1) if rear else P(-.06, .68, s * .1); toe = Vector((s * .085, root.y + foot.y + (.02 if rear else -.05), foot.z + .03)); fold = max(0, foot.z) / .36
        fetlock = toe + Vector((0, .05 + .09 * fold, .1 - .07 * fold)); knee, end = bend(root, fetlock, .37 if rear else .33, .36 if rear else .34, (0, 1, .1) if rear else (0, -1, .1))
        n.rod(root + Vector((0, 0, .06)), root.lerp(knee, .5), .125 if rear else .1, .085 if rear else .065, coat, 9); n.rod(root.lerp(knee, .5), knee, .085 if rear else .065, .046, coat, 8); n.ball(*knee, .048, coat, 1, 7); n.rod(knee, end, .042, .031, coat if coat == 'gwGrey' else 'gwBayD', 7); n.rod(end, toe, .032, .038, 'gwHoof', 7)
    # Collar, girth and the bridle.
    for b, t in ((-.13, .06), (.17, .04)): h0, h1, w = table(rows[:5], b); loft(n, [(P(b + d, (h0 + h1) / 2), w + .012, (h0 - h1) / 2 + .014, 0) for d in (-t, t)], 'gwDye', X, Vector((0, .1, -1)), 14)
    n.rod(poll.lerp(nose, .55) + Vector((-.07, 0, .02)), poll.lerp(nose, .55) + Vector((.07, 0, .02)), .02, None, 'leather', 6)
    for mt, (V, F) in n.p.items(): m.add([(x + a * k, y + b * k, c * k) for a, b, c in V], F, mt)
    return Vector((x, y, 0)) + (poll.lerp(nose, .8)) * k, Vector((x, y, 0)) + P(-.02, 1.03) * k
TEAM = ((-.4, 'gwBay', 'gwMane', .0), (-.135, 'gwChest', 'gwBayD', .1), (.135, 'gwGrey', 'gwManeL', .03), (.4, 'gwBayD', 'gwMane', .14))
def racer(m, p): # four horses side by side, a light car, and a man who leans into the turn with the reins round his waist
    K, y0 = .53, -.7; mouths = []; q = kit.Model(1)
    for i, (x, coat, mane, late) in enumerate(TEAM): mouths.append(horse(q, x * .86, y0 + (.05 if i in (0, 3) else 0), K, p + late, coat, mane, True)[0])
    y = .36; shake = .012 * math.sin(2 * math.tau * p); r = .145
    q.rod((0, y0 + .06, .44), (0, y, .19), .014, None, 'gwPlankD', 6); q.rod((-.25, y0 + .02, .46), (.25, y0 + .02, .46), .018, None, 'gwPlankD', 6); q.rod((-.2, y, r), (.2, y, r), .016, None, 'gwPlankD', 6)
    for s in (-1, 1):
        a = s * .2; n = 16
        for i in range(n): g, h = i * math.tau / n, (i + 1) * math.tau / n; q.rod((a, y + r * math.cos(g), r + r * math.sin(g)), (a, y + r * math.cos(h), r + r * math.sin(h)), .017, None, 'gwPlankD', 5)
        for i in range(6): g = i * math.tau / 6 - math.tau * p; q.rod((a, y, r), (a, y + r * math.cos(g), r + r * math.sin(g)), .013, None, 'gwPlankL', 5)
        q.rod((a - .025, y, r), (a + .025, y, r), .03, None, 'gwBronzeL', 8)
    f = .19 + shake; q.box(-.155, y - .13, f, .155, y + .17, f + .025, 'gwPlank'); n = 8
    for i in range(n): # the front, bent, covered with leather in the colour
        g, h = math.pi * i / n, math.pi * (i + 1) / n; A = lambda t, z, o=0: (-(.16 + o) * math.cos(t), y - .02 - (.13 + o) * math.sin(t), z); q.add([A(g, f), A(h, f), A(h, f + .23), A(g, f + .23)], [(0, 1, 2, 3)], 'gwDye'); q.rod(A(g, f + .235), A(h, f + .235), .014, None, 'gwBronzeL', 6)
    for s in (-1, 1): q.rod((s * .16, y - .02, f + .235), (s * .155, y + .15, f + .02), .013, None, 'gwPlankL', 6)
    whip = max(0, math.sin(math.tau * p)); out = {}
    def man(d):
        P = dict(hip=(0, .04, .165), lean=.3, nod=-.05, feet=((-.045, -.05, 0), (.045, .06, 0)), hands=[(-.05, -.14, .25), (.11, -.09 + .05 * whip, .3 + .12 * whip)], elbows=((-1, .3, -.5), (1, .5, -.2))); out.update(body(d, P, tunic='gwDye', skin='skinD', head='browncap', hair='hair', belt='leather')); h = out['right']; tip = (h[0] + .07, h[1] - .12 + .1 * whip, h[2] + .1 + .06 * whip); d.rod(h, tip, .006, .004, 'cane', 4); d.rod(tip, (tip[0] - .02, tip[1] - .13, tip[2] - .02 - .05 * whip), .004, .002, 'rope', 4)
    put(q, man, 0, y + .02, f + .025, 0, actor='farmerB')
    hand = Vector((-.045 * 1.3, y + .02 - .14 * 1.3, f + .03 + .25 * 1.3 * TALL))
    for a in mouths: mid = a.lerp(hand, .5); mid.z = max(a.z, hand.z) + .01 - .02 * abs(a.x); q.rod(a, mid, .007, None, 'leather', 4); q.rod(mid, hand, .007, None, 'leather', 4)
    m.p, m.alive = {k: v for k, v in q.p.items()}, False
def turned(draw, rot):
    def paint(m, p):
        draw(m, p); c, s = math.cos(rot), math.sin(rot); m.p = {k: ([(x * c - y * s, x * s + y * c, z) for x, y, z in V], F) for k, (V, F) in m.p.items()}
    return paint
def dyed(draw): # only what the colour of the party covers; everything before it cuts its shape
    def paint(m, p):
        draw(m, p); n = kit.Model(1)
        for k, (V, F) in m.p.items(): n.add(V, F, k if k.startswith('gwDye') else 'hold')
        m.p = n.p
    return paint


# ---------- the great temple ----------
S.update({'gwStucco': ('#ecdfc2', '#e2d2b0', 4, ''), 'gwFired': ('#b9644a', '#a5563f', 7, ''), 'gwCream': ('#f1e6cb', '#e4d4b2', 7, ''), 'gwBeam': ('#7a4a33', '#663c2a', 9, ''), 'gwNet': ('#c9b48c', '#b39d76', 6, ''), 'gwSail': ('#efe6d0', '#eadfc6', 6, ''), 'gwSailD': ('#dccba4', '#d5c39b', 6, ''), 'gwDark': ('#33251d', '#2a1d17', 6, ''), 'gwEarth': ('#9a7850', '#8c6c47', 5, ''), 'gwEarthD': ('#7f6040', '#6d5136', 6, ''), 'gwEarthL': ('#b0905f', '#a68658', 6, ''), 'tileGwHousePan': ('#5f3626', '#4c2c21', 13, ''), 'tileGwHouseRoll': ('#b26f45', '#9f613d', 12, ''), 'tileGwHouseCap': ('#dcb07c', '#c99c6a', 9, ''), 'tileGwHallPan': ('#33241d', '#2a1d17', 13, ''), 'tileGwHallRoll': ('#7a5640', '#694a37', 12, ''), 'tileGwHallCap': ('#a5825f', '#937252', 9, ''), 'gwBoulder': ('#77706a', '#5d5752', 5, ''), 'gwWet': ('#8f7f63', '#837458', 6, '')})
TE, TH = 3.86, 1.47 # half of the terrace, and two levels of the land
def grow(R, a, b=None): b = a if b is None else b; return R[0] - a, R[1] - b, R[2] + a, R[3] + b
def slab(m, R, z0, z1, mat): m.box(R[0], R[1], z0, R[2], R[3], z1, mat)
def spread(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]
def flight(m, y, half, h, run, n, z0=0, cheek=.2, wall='tufaL'): # steps that climb to y
    for i in range(n): d, t = y - run * (1 - i / n), z0 + (h - z0) * (i + 1) / n; m.box(-half, d, z0, half, y, t - .03, 'gwRiser'); m.box(-half, d - .02, t - .03, half, d + run / n + .01, t, 'gwStep'); m.box(-half * .5, d - .021, t - .012, half * .45, d + .03, t + .001, 'gwWorn')
    if cheek:
        for s in (-1, 1): a, b = sorted((s * half, s * (half + cheek))); m.box(a, y - run - .04, z0, b, y, h - .04, wall); m.box(a - .02, y - run - .06, h - .04, b + .02, y, h + .01, 'travL')
def tuscan(m, x, y, z0, z1, r=.115, part=1.): # a plain Italian column: round foot, smooth stucco over tufa
    m.cyl(x, y, z0, z0 + .05, r * 1.45, None, 'travL', 16); m.cyl(x, y, z0 + .05, z0 + .1, r * 1.35, r * 1.1, 'travL', 16); top = z0 + .1 + (z1 - .16 - z0 - .1) * part
    m.cyl(x, y, z0 + .1, top, r, r * (1 - .19 * part), 'gwStucco' if part == 1 else 'tufaL', 16)
    if part < 1: m.cyl(x, y, top, top + .004, r * .8, None, 'gwRiser', 16); [m.cyl(x, y, z0 + .1 + (top - z0 - .1) * k / 3 - .008, z0 + .1 + (top - z0 - .1) * k / 3 + .008, r * 1.01, None, 'gwRiser', 16) for k in (1, 2)]; return
    m.cyl(x, y, top - .05, top - .02, r * .93, None, 'gwFired', 16); m.cyl(x, y, top, top + .08, r * .84, r * 1.4, 'travL', 16); m.box(x - r * 1.5, y - r * 1.5, top + .08, x + r * 1.5, y + r * 1.5, z1, 'travL')
def arcade(m, side, u0, bays, w, wide, spring, kinds, raw=False): # the wall that holds the terrace, with an arch in each bay. u runs from the left as one looks at it
    B, r = (-TE, -TE, TE, TE), wide / 2; on = lambda *a: m.on(B, side, *a); back = -.55; stone = 'brick' if raw else 'gwNet'
    for i, kind in enumerate(kinds):
        a = u0 + w * i; c = a + w / 2; deep = back if kind in ('shop', 'open', 'store') else -.13
        for p, q in ((a, c - r), (c + r, a + w)): on(p, q, 0, TH - .1, -.16, 0, stone); on(p, q, spring - .035, spring, -.15, .025, 'travL'); on(p, q, 0, .1, -.1, .02, 'tufaD')
        k = 12
        for j in range(k): t0, t1 = -1 + 2 * j / k, -1 + 2 * (j + 1) / k; z = spring + r * math.sqrt(max(0, 1 - ((t0 + t1) / 2) ** 2)); on(c + t0 * r, c + t1 * r, z, TH - .1, -.16, 0, stone); on(c + t0 * r, c + t1 * r, z, z + .075, -.05, .014, 'brick' if raw else 'tileC' if j % 2 else 'tileA')
        for p in (c - r - .04, c + r): on(p, p + .04, 0, spring, -.1, .012, 'brick' if raw else 'tileA')
        on(c - r - .03, c + r + .03, 0, TH - .12, deep - .02, deep, 'gwDark' if deep == back else 'gwStucco'); on(c - r, c + r, 0, .02, back, .1, 'travA')
        if deep == back: [on(p, p + .02, 0, TH - .12, back, -.16, 'gwStucco') for p in (c - r - .025, c + r + .005)]
        if kind == 'blind': on(c - r, c + r, 0, .32, -.13, -.122, 'gwFired'); on(c - .055, c + .055, .52, .76, -.13, -.115, 'gwDark'); on(c - .08, c + .08, .49, .52, -.13, -.1, 'travL')
        if kind == 'store': on(c - r, c + r, .02, spring, -.2, -.17, 'gwPlankD'); [on(c - r + .02 + j * r / 2, c - r + (j + .88) * r / 2, .04, spring - .02, -.17, -.155, 'gwPlank') for j in range(4)]; [on(c - r, c + r, z, z + .035, -.155, -.145, 'gwBronzeD') for z in (.16, .46)]
        if kind == 'shop':
            on(c - r, c + r - .22, .02, .3, -.12, -.02, 'gwStucco'); on(c - r, c + r - .22, .02, .22, -.02, -.012, 'gwFired'); on(c - r - .01, c + r - .2, .3, .335, -.15, .0, 'travL'); on(c - r, c + r, spring + .02, spring + .05, back, -.2, 'gwPlankD'); on(c - .13, c + .13, spring + .1, spring + .27, -.3, -.2, 'gwPlank')
            for z in (.42, .56): on(c - r + .03, c + r - .03, z, z + .02, back, back + .12, 'gwPlank')
def counter(m, x, y, goods): # what lies on one counter at the street, and hangs beside it
    z = .335
    for i in range(5):
        a = x - .33 + .12 * i
        if goods == 'pots': m.jar(a, y, z, (.9, 1.1, .8, 1.0, .85)[i], ('samian', 'clay')[i % 2])
        if goods == 'bread': m.ball(a, y, z + .03, .05, 'bread', .6, 9); m.ball(a + .03, y + .05, z + .03, .045, 'bread', .6, 9)
        if goods == 'fruit': basket(m.at(0, 0, z), a, y, ('grape', 'lettuce', 'gourd', 'flower', 'lettuceL')[i] if ('grape' in S) else ('flower', 'lettuce', 'gourd', 'flower', 'lettuceL')[i], .75, handles=False); m.at()
        if goods == 'cloth': m.box(a - .04, y - .05, z, a + .04, y + .05, z + .05 + .03 * (i % 3), ('blue', 'yarnY', 'gwFired', 'white', 'green')[i])
def awning(m, x, y, w, z, d, cloth): # to the street, on two poles
    n = 9
    for i in range(n): a, b = x - w / 2 + w * i / n, x - w / 2 + w * (i + 1) / n; mt = cloth if i % 2 else 'canvas'; m.add([(a, y, z), (b, y, z), (b, y - d, z - .17), (a, y - d, z - .17), (b, y - d, z - .24), (a, y - d, z - .24)], [(0, 3, 2, 1), (3, 5, 4, 2)], mt)
TP, PODIUM, CT = (-2.42, -.12, 2.42, 3.5), .5, 3.32 # the podium of the house, its height, and where the beams begin
CX_ = (-2.1, -.74, .74, 2.1)
CELLA = (-1.72, 1.42, 1.72, 3.32)
def terrace(m, done, high=1.0):
    E = grow((-TE, -TE, TE, TE), -.5); z = TH - .06; cut = 1.5 # the body of earth, with a notch for the stairs
    for A in ((E[0], E[1], -cut, E[3]), (cut, E[1], E[2], E[3]), (-cut, -1.95, cut, E[3])): slab(m, A, 0, z - .03, 'gwEarthD')
    kinds = ('shop', 'shop') if done else ('shop', 'open'); w = 1.17
    arcade(m, 'f', .0, 2, w, .82, .62, kinds if done else ('open', 'shop'), not done); arcade(m, 'f', 2 * TE - 2 * w, 2, w, .82, .62, kinds, not done)
    k = 6; W = 2 * TE / k; arcade(m, 'r', 0, k, W, .84, .62, ('shop' if done else 'open', 'blind', 'blind', 'store', 'blind', 'blind'), not done); arcade(m, 'l', 0, k, W, .84, .62, ('blind', 'store', 'blind', 'blind', 'blind', 'blind'), not done); arcade(m, 'b', 0, k, W, .84, .62, ('blind', 'blind', 'store', 'store', 'blind', 'blind'), not done)
    top = 'gwPave' if done else 'gwEarthL'
    for A in ((-TE, -TE, -cut, TE), (cut, -TE, TE, TE), (-cut, -1.95, cut, TE)): slab(m, A, TH - .1, TH - .03, 'gwRiser'); slab(m, (A[0] - (.04 if A[0] == -TE else 0), A[1] - (.04 if A[1] == -TE else 0), A[2] + (.04 if A[2] == TE else 0), A[3] + .04), TH - .03, TH, top)
    for s in (-1, 1): a, b = sorted((s * (TE - 2 * w), s * (cut - .2))); m.box(a, -TE, 0, b, -1.9, TH - .1, 'gwNet' if done else 'brick')
    if not done: return
    flight(m, -1.95, cut - .2, TH, 1.86, 14, 0, .2, 'gwNet')
    for A in ((-TE - .02, -TE - .02, -cut + .2, -TE + .1), (cut - .2, -TE - .02, TE + .02, -TE + .1), (TE - .1, -TE + .1, TE + .02, TE + .02), (-TE - .02, -TE + .1, -TE + .1, TE + .02), (-TE + .1, TE - .1, TE - .1, TE + .02), (-cut - .02, -TE + .1, -cut + .1, -1.95), (cut - .1, -TE + .1, cut + .02, -1.95)): slab(m, A, TH, TH + .2, 'gwNet'); slab(m, grow(A, .018), TH + .2, TH + .235, 'travL')
def house(m, done, part=None):
    z = TH + PODIUM; P = TP; slab(m, grow(P, .06), TH, TH + .08, 'travL'); slab(m, P, TH + .08, z - .07, 'tufaL'); slab(m, grow(P, .05), z - .07, z, 'travL'); slab(m, grow(P, -.03), z, z + .004, 'travA')
    flight(m.at(0, 0, 0), P[1], 1.35, z, .56, 5, TH, .22, 'tufaL')
    for s in 'rl': [m.on(P, s, u - .13, u + .13, TH + .13, z - .12, 0, .014, 'gwBronzeG') or [m.on(P, s, u - .09, u + .09 - .04 * (q % 2), TH + .29 - .04 * q, TH + .3 - .04 * q, .014, .017, 'gwBronzeL') for q in range(4)] for u in ((1.5, 1.95, 2.4) if s == 'r' else (1.1, 1.55, 2.0))]
    X, Y = CX_, (.16, .88); heights = part or (1,) * 8
    for i, (x, y) in enumerate((x, y) for y in Y for x in X): heights[i] and tuscan(m, x, y, z, CT, .125, heights[i])
    if not done: return
    C = CELLA; slab(m, (*C[:3], C[3] - .02), z, CT, 'gwStucco'); slab(m, (-2.2, C[3] - .12, 2.2, C[3]), z, CT, 'gwStucco'); slab(m, (C[0] - .012, C[1] - .012, C[2] + .012, C[3] - .02), z, z + .3, 'gwFired'); slab(m, (-2.212, C[3] - .13, 2.212, C[3] + .012), z, z + .3, 'gwFired'); [slab(m, grow(A, .02), z + .3, z + .325, 'travL') for A in ((*C[:3], C[3] - .03), (-2.2, C[3] - .12, 2.2, C[3]))]
    for s in (-1, 1): m.box(s * 2.1 - .1, 1.6, z, s * 2.1 + .1, 1.8, CT, 'gwStucco')
    for x, w, h in ((-1.12, .4, .82), (0, .56, 1.0), (1.12, .4, .82)): # three doors, the middle one open
        u = x + 1.72; m.on(C, 'f', u - w / 2 - .07, u + w / 2 + .07, z, z + h + .08, 0, .045, 'travL'); m.on(C, 'f', u - w / 2 - .1, u + w / 2 + .1, z + h + .08, z + h + .13, 0, .09, 'travL'); m.on(C, 'f', u - w / 2, u + w / 2, z, z + h, .04, .05, 'gwDark')
        if x: m.on(C, 'f', u - w / 2, u + w / 2, z, z + h, .05, .06, 'gwBronzeD'); m.on(C, 'f', u - .008, u + .008, z, z + h, .06, .066, 'dark'); [m.on(C, 'f', u + a - .055, u + a + .055, z + h * q, z + h * q + h * .2, .06, .07, 'gwBronzeL') for a in (-w / 4, w / 4) for q in (.12, .42, .72)]
        else: m.ball(0, C[1] - .056, z + .34, .1, 'gwCream', 2.4, 10); m.ball(0, C[1] - .06, z + .64, .06, 'gwBronzeP', 1.1, 9); [m.on(C, 'f', u + a - .03, u + a + .03, z, z + h, .05, .17, 'gwBronzeD') for a in (-w / 2 + .03, w / 2 - .03)]
    for s in 'rl': [m.on(C, s, u - .2, u + .2, z + .45, CT - .22, 0, .008, 'ochre') for u in (.5, 1.35)]
    for u in (.55, 1.45, 2.2, 2.95, 3.85): m.on((-2.2, 0, 2.2, C[3]), 'b', u - .06, u + .06, z + .32, CT, 0, .03, 'travL')
    roof(m)
def roof(m):
    B = (-2.24, .0, 2.24, 3.4); z = CT + .2; slab(m, B, CT, z, 'gwBeam'); slab(m, grow(B, .02), CT + .06, CT + .15, 'gwCream'); o, f = .38, .34; rise = .86; t = z + rise; g = 2.24 + o; y0, y1 = B[1] - f, B[3] + .2
    for s in 'frbl': # fired plates on the beam: a red leaf, a dark leaf
        w = B[2] - B[0] if s in 'fb' else B[3] - B[1]; n = round(w / .16); [m.on(B, s, w * (i + .5) / n - .045, w * (i + .5) / n + .045, CT + .068, CT + .142, .02, .03, 'gwFired' if i % 2 else 'gwBeam') for i in range(n)]
    e = z - rise * o / g * .9
    for i in range(16): y = y0 + .08 + (y1 - y0 - .16) * i / 15; [m.rod((s * 2.2, y, z - .02), (s * (g - .05), y, e - .045), .022, None, 'gwBeam', 5) for s in (-1, 1)]
    for y in (B[1] + .02, B[3] - .02): m.add([(-2.24, y, z), (2.24, y, z), (0, y, t - .06)], [(0, 1, 2)], 'gwStucco')
    m.slope((-g, y1, e), (-g, y0, e), (0, y0, t), (0, y1, t)); m.slope((g, y0, e), (g, y1, e), (0, y1, t), (0, y0, t)); m.ridge((0, y0, t + .02), (0, y1, t + .02))
    for y, d in ((y0, -1), (y1, 1)): # broad painted boards along the gable
        for s in (-1, 1):
            m.add([(s * g, y + d * .012, e - .1), (0, y + d * .012, t - .1), (0, y + d * .012, t + .05), (s * g, y + d * .012, e + .05)], [(0, 1, 2, 3)], 'gwCream')
            for i in range(17): q = (i + .5) / 17; m.ball(s * g * (1 - q), y + d * .014, e - .025 + (t - e) * q, .034, 'gwFired' if i % 2 else 'gwBeam', 1, 7)
    # In the gable: people who bring gifts to one who sits, in fired clay.
    y = B[1]; h = .46
    for x, k in ((0, 1.25), (-.42, 1), (.42, 1), (-.78, .82), (.78, .82), (-1.1, .62), (1.1, .62)): m.rod((x, y, z + .03), (x * .97, y - .01, z + .3 * k), .075 * k, .05 * k, 'gwCream' if abs(x) in (0, .78) else 'gwFired', 8); m.ball(x * .97, y - .02, z + .36 * k, .045 * k, 'gwCream', 1.1, 8)
    for s in (-1, 1): m.rod((s * 1.35, y, z + .06), (s * 1.68, y, z + .05), .045, .02, 'gwFired', 7)
    car(m, 0, y0 + .42, t + .08, 1.05)
def still(m, x, y, k, turn, mt): # a horse that stands with one foot lifted and its neck high
    P = lambda a, b, h: (x + a * k, y + b * k, h * k)
    for a, b, r0, r1 in ((P(0, .5, .74), P(0, 0, .78), .17, .175), (P(0, .5, .74), P(0, .62, .7), .17, .12), (P(0, 0, .8), P(turn * .03, -.2, 1.2), .17, .1), (P(turn * .03, -.2, 1.22), P(turn * .06, -.48, 1.04), .1, .06)): m.rod(a, b, r0 * k, r1 * k, mt, 10); m.ball(*b, r1 * k, mt, 1, 8)
    m.ball(*P(0, -.02, .76), .18 * k, mt, 1, 10); m.rod(P(0, .04, 1.02), P(0, -.12, 1.32), .05 * k, .04 * k, 'gwBronzeD', 6); m.rod(P(0, .62, .8), P(0, .8, .3), .05 * k, .03 * k, 'gwBronzeD', 6)
    for s in (-1, 1): m.rod(P(s * .04, -.18, 1.28), P(s * .06, -.17, 1.42), .025 * k, .008 * k, mt, 5); m.rod(P(s * .1, .55, .7), P(s * .1, .6, .36), .075 * k, .045 * k, mt, 7); m.rod(P(s * .1, .6, .36), P(s * .1, .56, 0), .04 * k, .035 * k, mt, 6)
    m.rod(P(turn * .1, -.02, .7), P(turn * .1, -.02, 0), .065 * k, .035 * k, mt, 7); m.rod(P(-turn * .1, -.02, .68), P(-turn * .1, -.28, .56), .065 * k, .045 * k, mt, 7); m.rod(P(-turn * .1, -.28, .56), P(-turn * .1, -.24, .28), .04 * k, .035 * k, mt, 6)
def car(m, x, y, z, k): # the team of four on the tip of the ridge, small and of dark bronze
    m.box(x - .44 * k, y - .5 * k, z - .16, x + .44 * k, y + .46 * k, z + .02, 'gwCream'); m.box(x - .46 * k, y - .52 * k, z - .02, x + .46 * k, y + .48 * k, z + .02, 'gwFired'); q = kit.Model(1)
    for i in range(4): still(q, (i - 1.5) * .2, -.24 + .05 * (i in (0, 3)), .36, (-1, 1, -1, 1)[i], 'gwBronze' if i % 2 else 'gwBronzeL')
    q.box(-.13, .24, .1, .13, .42, .15, 'gwBronzeD'); q.box(-.14, .2, .14, .14, .24, .34, 'gwBronzeD'); q.turn(0, .33, .14, [(.09, 0), (.07, .16), (.085, .3), (.03, .36)], 'gwBronzeD', 10); q.ball(0, .32, .55, .05, 'gwBronzeD', 1.1, 9); q.rod((-.06, .31, .42), (-.1, .16, .36), .025, .018, 'gwBronzeD', 6); q.rod((.06, .31, .42), (.14, .2, .5), .025, .018, 'gwBronzeD', 6); [q.rod((s * .15, .32, .12), (s * .17, .32, .12), .11, None, 'gwBronzeD', 12) for s in (-1, 1)]
    for mt, (V, F) in q.p.items(): m.add([(x + a * k, y + b * k, z + .02 + c * k) for a, b, c in V], F, mt)
def court(m): # what makes it a place where people come every day
    m.at(0, 0, TH); x, y = -1.95, -1.32; m.box(x - .3, y - .2, 0, x + .3, y + .2, .06, 'travL'); m.box(x - .24, y - .15, .06, x + .24, y + .15, .3, 'tufaL'); m.box(x - .29, y - .19, .3, x + .29, y + .19, .35, 'travL'); m.box(x - .14, y - .09, .35, x + .14, y + .09, .365, 'soot'); flame(m, x, y, .36, 1.5)
    x, y = 2.0, -1.3; m.prism([(x - .42, y - .2), (x + .1, y - .34), (x + .5, y - .12), (x + .34, y + .2), (x - .2, y + .28)], 0, .004, 'gwWet'); stones_round(m, x + .02, y + .02); m.rod((x - .24, y - .12, .07), (x - .1, y - .02, .1), .05, .03, 'clay', 8)
    for x, y, k in ((3.15, .55, 1.0), (3.15, 2.5, 1.12)): # two trees in the court, with a seat round the foot
        m.cyl(x, y, 0, .15, .3, None, 'travA', 16); m.cyl(x, y, .15, .19, .33, None, 'travL', 16); m.cyl(x, y, .19, .195, .2, None, 'soil', 14); top = (x + .03, y, .85 * k); m.rod((x, y, .1), top, .07, .05, 'bark', 8)
        for i in range(11): a, q = i * 2.4, .1 + .36 * math.sqrt(i / 11); c = (x + q * math.cos(a), y + q * math.sin(a), (1.42 - q * .75 + .09 * (i % 3)) * k); i % 2 and m.rod(top, c, .03, .012, 'bark', 6); m.leaves(*c, (.24 - .025 * (i % 3)) * k, ('cypress', 'leafB', 'leafA') if i % 3 == 0 else ('leafB', 'leafA', 'leafC'), .72, 60, .05)
    x0, x1, y0, y1 = -3.7, -2.86, -.95, 3.55 # a roof on posts along one side: shade, a bench, and gifts on the wall
    m.box(x0 - .04, y0, 0, x0 + .05, y1, 1.24, 'gwStucco'); m.box(x0 + .05, y0, 0, x0 + .06, y1, .34, 'gwFired'); m.box(x0 + .06, y0 + .1, .14, x0 + .24, y1 - .1, .19, 'gwPlank'); [m.box(x0 + .08, y0 + .2 + i * .98, 0, x0 + .22, y0 + .27 + i * .98, .14, 'gwPlankD') for i in range(5)]
    for i in range(6): y = y0 + .06 + i * (y1 - y0 - .12) / 5; m.cyl(x1, y, 0, .06, .075, None, 'travL', 10); m.cyl(x1, y, .06, .9, .055, .046, 'gwStucco', 10); m.cyl(x1, y, .06, .3, .058, None, 'gwFired', 10); m.box(x1 - .07, y - .07, .9, x1 + .07, y + .07, .94, 'travL')
    m.box(x1 - .05, y0, .94, x1 + .05, y1, 1.0, 'gwBeam'); m.firing = 'GwHall'; m.slope((x1 + .15, y0 - .08, .97), (x1 + .15, y1 + .08, .97), (x0 - .06, y1 + .08, 1.32), (x0 - .06, y0 - .08, 1.32)); m.ridge((x0 - .06, y0 - .08, 1.33), (x0 - .06, y1 + .08, 1.33)); m.firing = 'GwHouse'
    for i in range(9): y = y0 + .35 + i * .47; m.box(x0 + .05, y - .07, .55 + .06 * (i % 3), x0 + .065, y + .07, .7 + .06 * (i % 3), ('gwBronzeG', 'gwCream', 'gwFired')[i % 3])
    for x, y in ((-1.15, -1.75), (1.15, -1.75), (3.5, -3.4), (3.5, -2.5), (-3.5, -3.4)): m.turn(x, y, 0, [(.07, 0), (.12, .07), (.13, .16), (.15, .18), (.14, .2)], 'terra' if 'terra' in S else 'clay', 12); m.leaves(x, y, .32, .16, ('leafB', 'leafA', 'leafC'), .9, 40, .035)
    m.box(2.5, -3.3, .13, 3.1, -3.12, .17, 'travL'); [m.box(q, -3.28, 0, q + .08, -3.14, .13, 'travA') for q in (2.55, 2.96)]; m.at()
def stones_round(m, x, y): # the rain stone: a dark boulder as people found it
    for a, b, q, h in ((-.12, .05, .2, .22), (.1, .08, .22, .33), (.02, -.1, .19, .2), (.26, -.04, .14, .15), (-.27, -.04, .1, .1)): m.turn(x + a, y + b, 0, [(q * .95, 0), (q, h * .35), (q * .78, h * .8), (q * .35, h)], 'gwBoulder', 6)
def great_temple(m, f, v):
    m.r.seed(8); m.firing = 'Buff'; import home_depth; home_depth.prepare(m, 'domus', 0); m.firing = 'GwHouse'
    m.box(-3.98, -3.98, 0, 3.98, 3.98, .012, 'gwPave' if f == 5 else 'siteE')
    if f == 1: earthwork(m); return
    if f == 3:
        terrace(m, False); house(m, False, (1, 1, .82, 1, 1, .55, .3, 1)); building(m); return
    terrace(m, True); house(m, True); court(m); z0 = -TE
    counter(m, -TE + .5, z0 + .08, 'pots'); counter(m, -TE + 1.67, z0 + .08, 'bread'); counter(m, TE - 1.84, z0 + .08, 'fruit'); counter(m, TE - .67, z0 + .08, 'cloth')
    for x, c in ((-TE + 1.755, 'gwFired'), (TE - .585, 'gwOchre')): awning(m, x, z0 + .02, .98, 1.12, .1, c)
    e = CT + .2 - .86 * .38 / 2.24 * .9; g_ = 2.24 + .38; mended_tiles(m, (g_, -.34, e), (g_, 3.6, e), (0, 3.6, CT + 1.06), (0, -.34, CT + 1.06), 1.3, 2.1, .1, .3); m.at()
    for i in range(46): a, q = m.r.random(), m.r.random() ** 1.5; m.leaves(TE + .03, .85 + (a - .5) * (.75 - .5 * q), .06 + q * 1.35, .055, ('gwLeafD', 'leafB', 'gwLeaf'), .9, 5, .04) # ivy on one bay
    m.box(.3, -2.95, .771, .98, -2.82, .777, 'gwRain'); clamp(m, .3, -2.88, .778); cat_(m, 3.8, -2.0, TH + .24, .4); strokes(m, face((-TE, -TE, TE, TE), 'f'), 2.0, .78, .28, 3, 'gwWine', .05); strokes(m, face((-TE, -TE, TE, TE), 'f'), 5.2, .55, .2, 2, 'gwHair', .05)
    for i, z in enumerate((.42, .2)): m.rod((-TE + .15, z0 + .06, .9), (-TE + .15, z0 + .06, z), .006, None, 'rope', 4); m.jar(-TE + .15, z0 + .06, z, .8, 'samian')
def earthwork(m): # tile by tile, in two layers, behind boards. The ramp is where the steps will be
    r = m.r; low, high = TH / 2, TH; T = TE / 4
    def block(i, j, z0, z1, mt): x, y = -TE + 2 * T * i, -TE + 2 * T * j; m.box(x, y, z0, x + 2 * T, y + 2 * T, z1, mt)
    for i in range(4):
        for j in range(4):
            x, y = -TE + 2 * T * (i + .5), -TE + 2 * T * (j + .5)
            if j == 0 and i in (1, 2): continue
            block(i, j, 0, low, 'gwEarthD'); m.box(x - T, y - T, low - .02, x + T, y + T, low + .004, 'gwEarth')
            state = 2 if j == 3 or (j == 2 and i < 2) else 1 if (j == 2 or (j == 1 and i == 0)) else 0
            if state == 2: block(i, j, low, high, 'gwEarthD'); m.box(x - T, y - T, high - .02, x + T, y + T, high + .004, 'gwTurf' if j == 3 and i < 3 else 'gwEarth')
            if state == 1:
                m.at(0, 0, low); heap(m, x, y, .6, .4, 'gwEarth'); heap(m, x - .45, y - .32, .38, .24, 'gwEarthL'); heap(m, x + .5, y - .25, .34, .2, 'gwEarthD'); m.at()
    for i in range(3): tufts(m, -TE + .2, T * 2 + .1, T * 2 - .1, TE - .2, 12, high)
    m.add([(-T * 2, -TE, .02), (T * 2, -TE, .02), (T * 2, -T * 2, low), (-T * 2, -T * 2, low)], [(0, 1, 2, 3)], 'gwEarthL'); [m.box(-.5, -TE + .1 + i * .3, .03 + i * .115, .5, -TE + .2 + i * .3, .06 + i * .118, 'gwPlank') for i in range(6)]
    # The boards and posts that hold it.
    def form(a, b, z0, z1):
        n = max(1, round(math.dist(a, b) / .48)); k = round((z1 - z0) / .12)
        for i in range(n + 1): t = i / n; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); m.rod((*p, z0 if z0 else 0), (*p, z1 + .12), .028, None, 'gwPlankD', 6)
        for q in range(k): z = z0 + (z1 - z0) * (q + .5) / k; m.rod((*a, z), (*b, z), .05, None, 'gwPlank' if q % 2 else 'gwPlankL', 4)
    e = TE + .03; form((-e, -e), (-2 * T, -e), 0, low); form((2 * T, -e), (e, -e), 0, low); form((e, -e), (e, e), 0, low); form((-e, -e), (-e, e), 0, low); form((-e, e), (e, e), 0, low); form((-2 * T, -e), (-2 * T, -2 * T), 0, low); form((2 * T, -e), (2 * T, -2 * T), 0, low)
    form((e, 2 * T), (e, e), low, high); form((-e, 0), (-e, e), low, high); form((-e, e), (e, e), low, high); form((-e, 0), (0, 0), low, high); form((0, 0), (0, 2 * T), low, high); form((0, 2 * T), (e, 2 * T), low, high)
    x, y = -1.9, 3.0; m.at(0, 0, high); m.box(x - .2, y - .13, 0, x + .2, y + .13, .24, 'tufaL'); m.box(x - .24, y - .17, .24, x + .24, y + .17, .29, 'travL'); flame(m, x, y, .29, 1.2); m.at()
    m.at(0, 0, low); [basket(m, *q, 'soil', 1.1) for q in ((2.3, -1.2), (2.6, -.9), (1.2, -.9), (-.9, -1.3))]; spade(m, 2.0, -.6); logs(m, 2.4, -2.9, 1.1, 7, 'x', 'gwPlankL', .035); m.ladder((3.1, 1.6, 0), (3.1, 1.95, .8)); m.at(); logs(m, 1.4, -3.75, .5, 5); basket(m, -1.2, -3.5, 'soil', 1.1)
def building(m): # what stands about while the columns rise
    z = TH; m.at(0, 0, z); C = CELLA; h = PODIUM
    from sites import rough_wall
    m.at(0, 0, z + h); w = .16
    for A, t in (((C[0], C[3] - w, C[2], C[3]), 1.15), ((C[0], C[1], C[0] + w, C[3] - w), .95), ((C[2] - w, C[1], C[2], C[3] - w), .7), ((-.66, C[1], -.5, C[3] - w), .8), ((.5, C[1], .66, C[3] - w), .62), ((-2.2, C[3] - w, C[0], C[3]), .9), ((C[2], C[3] - w, 2.2, C[3]), .55)): rough_wall(m, *A, t, 'brick', .16, .2)
    scaffold(m, (C[0], C[1], C[2], C[3]), [.5, 1.05], 1.5, .16, .6, 'rb', skip=(('r', 1),), braces=False); ladder(m, (2.15, 2.1, 0), (1.92, 2.1, .65)); bricks(m, -.2, 1.9, 3, 4, 5, 'brick'); lime_pit(m, 1.1, 2.2)
    m.at(0, 0, z); crane(m, 2.75, -1.35, (1.05, .1, 3.35), .52, 'tufaL', 1.15, ((3.6, -2.0), (3.6, -.6)))
    for x, y in ((-2.0, -1.2), (-1.55, -1.35), (-2.45, -1.0)): m.cyl(x, y, 0, .3, .13, .125, 'tufaL', 14)
    m.rod((-3.3, .2, .13), (-3.3, .9, .13), .125, None, 'tufaL', 14); m.rod((-3.1, 1.3, .13), (-3.1, 1.9, .13), .125, None, 'tufaL', 14); [m.rod((-3.6, .3 + i * .55, .02), (-2.75, .3 + i * .55, .02), .025, None, 'gwPlank', 5) for i in range(4)]
    blocks(m, 2.5, -2.6, (4, 3, 2), 'tufa', (.26, .2, .15)); blocks(m, -3.4, -2.7, (3, 2), 'tufa', (.26, .2, .15)); trestle(m, -2.6, -2.3, .7); stones(m, 1.9, -3.2, .25, 14); bricks(m, 3.0, 2.4, 3, 5, 6, 'brick'); logs(m, 2.7, 1.0, 1.0, 7, 'y', 'gwPlankL', .035); m.at()
    for i in range(14): d = -3.81 + 1.86 * i / 14; m.box(-1.3, d, 0, 1.3, -1.95, TH * (i + 1) / 14 - .02, 'gwRiser')
    for s in (-1, 1): m.box(min(s * 1.3, s * 1.5), -3.85, 0, max(s * 1.3, s * 1.5), -1.95, TH - .05, 'brick')
    m.box(-.45, -3.84, .02, .45, -3.7, .06, 'gwPlank')


# ---------- the amphitheatre: a bowl in the ground, and only its rim stands above it ----------
IN_A, IN_B, WIDE, FLOOR, RIM = 1.2, 1.62, 1.85, -.55, 1.02
def oval(d, t): return (IN_A + d) * math.cos(t), (IN_B + d) * math.sin(t)
def hoop(m, d0, d1, z0, z1, mt, t0=0, t1=math.tau, n=96, faces='tio'): # t top, i inner side, o outer side. mt may be a list
    n = max(1, round(n * (t1 - t0) / math.tau))
    for i in range(n):
        a, b = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n; P = [oval(d0, a), oval(d1, a), oval(d1, b), oval(d0, b)]; F = [f for k, f in (('t', (4, 5, 6, 7)), ('i', (3, 0, 4, 7)), ('o', (1, 2, 6, 5))) if k in faces]
        m.add([(*p, z0) for p in P] + [(*p, z1) for p in P], F, mt if isinstance(mt, str) else mt[i * 7 % len(mt)])
BAYS_, NINE = 36, 9
def amphitheatre(m, f, v):
    m.r.seed(12); yard = [(min(3.95, max(-3.95, 4.5 * math.cos(i * math.tau / 48))) - .08 * math.sin(i * 5) ** 2 * math.cos(i * math.tau / 48), min(3.95, max(-3.95, 4.7 * math.sin(i * math.tau / 48))) - .08 * math.cos(i * 7) ** 2 * math.sin(i * math.tau / 48)) for i in range(48)]
    for a, b in zip(yard, yard[1:] + yard[:1]): c, d = (oval(WIDE - .06, math.atan2(p[1] / (IN_B + WIDE), p[0] / (IN_A + WIDE))) for p in (a, b)); m.add([(*c, .012), (*a, .012), (*b, .012), (*d, .012), (*a, 0), (*b, 0)], [(0, 1, 2, 3), (1, 4, 5, 2)], 'gwSandD')
    # Sand, raked in rings, and a painted wall round it.
    m.prism([oval(0, i * math.tau / 60) for i in range(60)], FLOOR - .02, FLOOR, 'gwSand')
    [m.add([((IN_A * k + q) * math.cos(a), (IN_B * k + q) * math.sin(a), FLOOR + .004) for a in (i * math.tau / 60, (i + 1) * math.tau / 60) for q in (0, .016)], [(0, 1, 3, 2)], 'gwSandD') for k in (.86, .68, .5, .3) for i in range(60)]
    first = FLOOR + .27; hoop(m, 0, .1, FLOOR, first, 'gwStucco', faces='ti'); [hoop(m, -.006, .0, FLOOR + .05, first - .06, 'gwFired' if i % 2 else 'gwOchre', i * math.tau / 24 + .02, (i + 1) * math.tau / 24 - .02, faces='i') for i in range(24)]; hoop(m, -.015, .1, first - .03, first + .02, 'travL', faces='ti')
    up, deep = (RIM - .1 - first) / NINE, (WIDE - .42) / NINE; ways = [(i + .5) * math.tau / 12 for i in range(12)]
    for i in range(NINE):
        d, z = .1 + deep * i, first + up * i; green = i > 5 # the upper rows are still earth and grass with a stone edge
        hoop(m, d, d + deep + .01, z - .02, z + up - .02, 'gwRiser', faces='i'); hoop(m, d - .012, d + deep, z + up - .04, z + up, ('seatS', 'seatU', 'seatT', 'seatS', 'seatU') if not green else ('gwTurf', 'gwTurf', 'gwTurfL'), faces='ti'); green and hoop(m, d - .014, d + .05, z + up - .045, z + up + .004, 'seatT', faces='ti')
        for t in ways: w = .055 / (IN_A + d) * 1.6; hoop(m, d - .08, d + .02, z - .02, z + up * .55, 'gwWorn', t - w, t + w, 200, 'ti'); hoop(m, d, d + deep, z + up, z + up + .004, 'gwWorn', t - w, t + w, 200, 't')
    hoop(m, .1 + deep * 3 - .02, .1 + deep * 3 + .05, first + up * 3, first + up * 3 + .1, 'gwStucco'); hoop(m, WIDE - .32, WIDE - .02, RIM - .12, RIM - .06, 'gwPave', faces='t')
    # The outer wall: blind arches of small stones with brick round them, and stalls in some of them.
    a, b, w = WIDE - .1, WIDE, math.tau / BAYS_
    hoop(m, WIDE - .14, WIDE - .12, 0, RIM, 'gwNet', faces='o')
    for k in range(BAYS_):
        c = w * (k + .5); h = w * .33
        for s0, s1 in ((c - w / 2, c - h), (c + h, c + w / 2)): hoop(m, a, b, 0, RIM - .08, 'gwNet', s0, s1, 200, 'io'); hoop(m, a, b + .012, .52, .55, 'travL', s0, s1, 200)
        for j in range(8): t0, t1 = -1 + j / 4, -1 + (j + 1) / 4; z = .55 + .24 * math.sqrt(1 - ((t0 + t1) / 2) ** 2); hoop(m, a, b, z, RIM - .08, 'gwNet', c + t0 * h, c + t1 * h, 400, 'io'); hoop(m, b, b + .012, z, z + .06, 'tileC' if j % 2 else 'tileA', c + t0 * h, c + t1 * h, 400, 'to')
        for q in (-1, 1): hoop(m, b, b + .01, 0, .55, 'tileA', c + q * h - .008, c + q * h + .008, 600, 'o')
        for q in (-1, 1): p0, p1 = oval(a, c + q * h), oval(b, c + q * h); m.add([(*p0, 0), (*p1, 0), (*p1, .56), (*p0, .56)], [(0, 1, 2, 3)], 'gwRiser')
    hoop(m, WIDE - .12, WIDE + .04, RIM - .08, RIM - .03, 'travL'); hoop(m, WIDE - .08, WIDE, RIM - .03, RIM + .12, 'gwNet'); hoop(m, WIDE - .1, WIDE + .02, RIM + .12, RIM + .155, ('travL', 'seatU', 'travL'))
    # Stairs on the outside: two flights that meet, and below them a dark way down to the sand.
    for rot, out, half in ((0, IN_B + WIDE, 1.5), (math.pi / 2, IN_A + WIDE, 1.7), (math.pi, IN_B + WIDE, 1.5), (-math.pi / 2, IN_A + WIDE, 1.7)):
        m.at(0, 0, 0, rot); y1, y0 = -out + .06, -out - .4; n = 10; gate = rot in (0, math.pi)
        for s in (-1, 1):
            for i in range(n): p, q = half - (half - .28) * i / n, half - (half - .28) * (i + 1) / n; z = (RIM - .06) * (i + 1) / n; A = sorted((s * p, s * q)); m.box(A[0], y0, 0, A[1], y1, z - .03, 'tufaL'); m.box(A[0] - .012, y0 - .02, z - .03, A[1] + .012, y1, z, 'gwStep'); m.box(A[0], y0 - .03, 0, A[1], y0, z + .12, 'gwNet'); m.box(A[0] - .005, y0 - .045, z + .12, A[1] + .005, y0 + .015, z + .15, 'travL')
            c, r = s * .62, .16; m.on((-half, y0 - .03, half, y1), 'f', half + c - r, half + c + r, 0, .3, -.01, .006, 'gwDark'); [m.on((-half, y0 - .03, half, y1), 'f', half + c - r + j * r / 4, half + c - r + (j + 1) * r / 4, .3, .3 + r * math.sqrt(1 - ((j - 3.5) / 4) ** 2), -.01, .006, 'gwDark') for j in range(8)]
        m.box(-.28, y0, 0, .28, y1, RIM - .09, 'tufaL'); m.box(-.3, y0 - .02, RIM - .09, .3, y1 + .1, RIM - .06, 'gwStep'); m.box(-.3, y0 - .03, 0, .3, y0, RIM + .06, 'gwNet'); m.box(-.31, y0 - .045, RIM + .06, .31, y0 + .015, RIM + .09, 'travL')
        R_, r = (-half, y0 - .03, half, y1), .2
        if gate:
            m.on(R_, 'f', half - r, half + r, 0, .5, -.01, .008, 'gwDark')
            for j in range(10): q = r * math.sqrt(max(0, 1 - ((j - 4.5) / 5) ** 2)); m.on(R_, 'f', half - r + j * r / 5, half - r + (j + 1) * r / 5, .5, .5 + q, -.01, .008, 'gwDark'); m.on(R_, 'f', half - r + j * r / 5, half - r + (j + 1) * r / 5, .5 + q, .56 + q, 0, .015, 'tileC' if j % 2 else 'tileA')
            [m.on(R_, 'f', half + q - .02, half + q + .02, 0, .5, 0, .016, 'tileA') for q in (-r - .02, r + .02)]
        m.at()
    # Poles for the sails, and the sails that hang there today: over the side where the sun comes from in the afternoon.
    N, top = 32, 1.92; P = lambda k, d, z: (*oval(d, k * math.tau / N), z)
    for k in range(N): m.rod(P(k, WIDE - .04, RIM - .2), P(k, WIDE - .04, top), .024, .018, 'gwPlankD', 6); m.ball(*P(k, WIDE - .04, top + .01), .028, 'gwFired', 1, 6)
    for k in range(N): m.rod(P(k, WIDE - .04, top - .03), P(k + 1, WIDE - .04, top - .03), .006, None, 'rope', 4)
    for k in range(10, 17):
        for j in range(4): a, b = k + j / 4, k + (j + 1) / 4; sag = lambda q: .05 * math.sin((q - k) * math.pi); m.add([P(a, WIDE - .05, top - .04 - sag(a)), P(b, WIDE - .05, top - .04 - sag(b)), P(b, .78, top - .3 - sag(b)), P(a, .78, top - .3 - sag(a))], [(0, 1, 2, 3)], 'gwSail' if j % 2 else 'gwSailD')
        m.rod(P(k, WIDE - .04, top - .03), P(k, .74, top - .29), .009, None, 'rope', 4)
    for k, a in ((1.25, 4.98), (1.25, 5.42), (1.25, 1.85)): t0 = a; hoop(m, WIDE + .011, WIDE + .02, .28, .62, 'gwWhite', t0 - .035, t0 + .035, 300, 'o'); [hoop(m, WIDE + .02, WIDE + .024, .55 - .055 * j, .565 - .055 * j, 'gwFired' if j == 0 else 'gwHair', t0 - .026, t0 + .026 - .012 * (j % 2), 600, 'o') for j in range(5)]
    for i in range(16): t0 = m.r.uniform(0, math.tau); d = .1 + deep * m.r.choice((3, 5, 6, 7)); x, y = oval(d + .02, t0); z = first + up * (1 + round((d - .1) / deep)); m.add([(x - .02, y, z), (x + .02, y, z), (x + m.r.uniform(-.03, .03), y, z + .09)], [(0, 1, 2)], 'gwTurfD')
    for t0, c in ((2.0, 'gwWine'), (2.07, 'gwStraw'), (2.6, 'gwGroundB'), (.95, 'gwWine')): x, y = oval(.1 + deep * 1.5, t0); z = first + up * 2; m.ball(x, y, z + .02, .055, c, .45, 8) # left behind
    hoop(m, WIDE + .0125, WIDE + .0165, .2, .5, 'gwNewTile', 5.68, 5.715, 400, 'o'); dog_asleep(m, 1.0, -3.72, .012, .6); bird(m, 2.0, -2.86, RIM + .16, .4); bird(m, 1.82, -2.94, RIM + .16, 1.2)
    for x, y, h in ((3.4, 3.35, 1.05), (-3.35, -3.4, 1.1), (-3.35, 3.35, 1.05)): tree(m, x, y, h)
    for x, y, rot, goods, c in ((2.55, -3.3, .5, 'fruit', 'gwFired'), (3.35, -2.35, 1.05, 'bread', 'gwOchre'), (-2.6, 3.3, .5 + math.pi, 'pots', 'gwOchre')): stall(m, x, y, rot, goods, c)
def stall(m, x, y, rot, goods, cloth): # a board on trestles under a cloth: he comes when there is a show, and stays the summer
    q = kit.Model(3); q.box(-.36, -.11, .29, .36, .11, .335, 'gwPlank'); q.box(-.33, -.1, .012, .33, .09, .29, 'gwPlankD'); counter(q, .09, 0, goods); [q.rod((a, b, 0), (a, b, h), .018, None, 'gwPlankD', 6) for a in (-.4, .4) for b, h in ((-.2, .92), (.36, 1.05))]; n = 8
    for i in range(n): a, b = -.44 + .88 * i / n, -.44 + .88 * (i + 1) / n; q.add([(a, -.26, .9), (b, -.26, .9), (b, .4, 1.06), (a, .4, 1.06), (a, -.26, .83), (b, -.26, .83)], [(0, 1, 2, 3), (0, 4, 5, 1)], cloth if i % 2 else 'gwSail')
    q.box(-.3, .42, 0, -.08, .6, .16, 'gwPlank'); q.box(.02, .44, 0, .22, .6, .14, 'gwPlankD'); c, k = math.cos(rot), math.sin(rot)
    for mt, (V, F) in q.p.items(): m.add([(x + a * c - b * k, y + a * k + b * c, z) for a, b, z in V], F, mt)
def tree(m, x, y, k):
    top = (x + .03, y, .62 * k); m.rod((x, y, 0), top, .075, .05, 'bark', 8)
    for i in range(9): a, q = i * 2.4, .08 + .27 * math.sqrt(i / 9); c = (x + q * math.cos(a), y + q * math.sin(a), (1.16 - q * .5 + .1 * (i % 3)) * k); i % 2 and m.rod(top, c, .025, .01, 'bark', 6); m.leaves(*c, (.25 - .025 * (i % 3)) * k, ('cypress', 'leafB', 'leafA') if i % 3 == 0 else ('leafB', 'leafA', 'leafC'), .75, 50, .045)


# ---------- the builders' camp, and the brickyard ----------
def tent(m, x, y, rot, w=.42, d=.52, h=.78): # leather over a ridge pole; open at the front
    m.at(x, y, .014, rot)
    for s in (-1, 1):
        k = 8; Q = lambda i, t: (s * (w * (1 - t) - .04 * math.sin(math.pi * t)), -d + 2 * d * i / k, h * t - .035 * math.sin(math.pi * i / k) * t)
        for i in range(k):
            for a, b in ((0, .34), (.34, .7), (.7, 1)): m.add([Q(i, a), Q(i + 1, a), Q(i + 1, b), Q(i, b)], [(0, 1, 2, 3)], 'gwHideD' if a == .34 and i % 3 == 1 else 'gwHide')
        m.rod(Q(0, 0), (0, -d - .01, h + .08), .016, None, 'gwPlankD', 5); m.rod(Q(k, 0), (0, d + .01, h + .08), .016, None, 'gwPlankD', 5)
        for y in (-d, 0, d): m.rod((s * w * .5, y, h * .5), (s * (w + .15), y, 0), .006, None, 'rope', 4); m.rod((s * (w + .15), y, 0), (s * (w + .17), y, .06), .012, None, 'gwPlank', 5)
        m.add([(s * w, -d - .004, 0), (s * w * .45, -d - .1, 0), (0, -d - .004, h)], [(0, 1, 2)], 'gwHideD')
    m.add([(-w, d, 0), (w, d, 0), (0, d, h - .02)], [(0, 1, 2)], 'gwHide'); m.add([(-w * .93, -d + .16, 0), (w * .93, -d + .16, 0), (0, -d + .16, h * .95)], [(0, 1, 2)], 'gwDark'); m.box(-.16, -d - .08, 0, .16, -d + .14, .03, 'gwFired'); m.rod((0, -d - .04, h), (0, d + .04, h), .016, None, 'gwPlankD', 5); m.at()
S.update({'gwHide': ('#c2a27a', '#b0906a', 6, ''), 'gwHideD': ('#a5855f', '#947551', 6, ''), 'gwRaw': ('#d0a585', '#c49877', 9, ''), 'gwRawD': ('#a87d5e', '#9a7053', 9, '')})
def builders_camp(m, f, v):
    m.r.seed(9); m.ground(3, 'gwSandD', .12, .012, .03)
    tent(m, -.82, .82, .0); tent(m, .28, .9, .12, .38, .48, .72)
    # The long table with the plan under a cloth roof: a white skin with red lines, held by two stones.
    x, y = -.62, -.62; [m.rod((x + a, y + b, 0), (x + a, y + b, .32), .022, None, 'gwPlankD', 6) for a in (-.5, .5) for b in (-.17, .17)]; m.box(x - .58, y - .23, .32, x + .58, y + .23, .35, 'gwPlank'); m.box(x - .42, y - .17, .35, x + .2, y + .17, .356, 'gwWhite')
    for a, b, c, d in ((-.36, -.12, .14, -.105), (-.36, .1, .14, .115), (-.36, -.12, -.345, .115), (.125, -.12, .14, .115), (-.2, -.04, .02, -.025), (-.2, .03, .02, .045), (-.21, -.04, -.195, .045), (.01, -.04, .025, .045)): m.box(x + a, y + b, .356, x + c, y + d, .359, 'gwFired')
    m.ball(x - .39, y + .13, .37, .03, 'stone', .8, 6); m.ball(x + .17, y - .13, .37, .03, 'stone', .8, 6); m.rod((x + .3, y - .15, .365), (x + .45, y + .16, .365), .016, None, 'gwBronzeL', 6); m.turn(x + .36, y - .08, .35, [(.03, 0), (.04, .05), (.035, .06)], 'clay', 8)
    for a, b in ((-.6, -.3), (.6, -.3), (-.6, .3), (.6, .3)): m.rod((x + a, y + b, 0), (x + a, y + b, 1.08 + (b > 0) * .1), .02, None, 'gwPlankD', 6)
    n = 8
    for i in range(n): p, q = x - .64 + 1.28 * i / n, x - .64 + 1.28 * (i + 1) / n; k = lambda t: .05 * math.sin((t - x + .64) / 1.28 * math.pi); m.add([(p, y - .34, 1.08 - k(p)), (q, y - .34, 1.08 - k(q)), (q, y + .34, 1.18 - k(q)), (p, y + .34, 1.18 - k(p))], [(0, 1, 2, 3)], 'gwSail' if i % 4 else 'gwSailD')
    for a in (-.3, .25): m.box(x + a - .12, y - .42, .0, x + a + .12, y - .32, .16, 'gwPlankL')
    # The crane, taken apart: two legs, the great wheel on a block, the pulley and its rope.
    for i, b in enumerate((-1.25, -1.12)): m.rod((-.25, b, .06), (1.32, b + .05 * i, .05), .05, .04, 'gwPlank', 8)
    c = (.92, -.1, .5); r = .46; A = lambda g, s, k=1: (c[0] + s * .9, c[1] + math.cos(g) * r * k, c[2] + math.sin(g) * r * k + s * .1); n = 16
    for i in range(n):
        g, h = i * math.tau / n, (i + 1) * math.tau / n; [m.rod(A(g, s), A(h, s), .024, None, 'gwPlankL', 5) for s in (-.1, .1)]; m.rod(A(g, -.1), A(g, .1), .016, None, 'gwPlank', 5)
        if i < 8 and i % 2 == 0: [m.rod(A(g, s), A(g + math.pi, s), .016, None, 'gwPlank', 5) for s in (-.1, .1)]
    m.rod((c[0] - .26, c[1], c[2] - .02), (c[0] + .26, c[1], c[2] + .02), .035, None, 'gwPlankD', 8); [m.box(c[0] - .16, c[1] + b - .06, 0, c[0] + .16, c[1] + b + .06, .1, 'gwPlankD') for b in (-.3, .3)]; m.rod((c[0] + .14, c[1] + .1, .75), (c[0] + .42, c[1] + .2, 0), .02, None, 'gwPlankD', 6)
    detail.coil(m, .35, -.72, .014, .14); m.box(.55, -.82, .014, .72, -.7, .14, 'gwPlankD'); m.rod((.53, -.76, .1), (.74, -.76, .1), .04, None, 'gwBronzeL', 9)
    # The fire where they eat.
    x, y = .28, -.12; m.cyl(x, y, .012, .02, .17, None, 'soot', 14); [m.turn(x + .16 * math.cos(a), y + .16 * math.sin(a), 0, [(.035, 0), (.04, .03), (.02, .05)], 'stone', 6) for a in (i * math.tau / 9 for i in range(9))]; [m.rod((x + .22 * math.cos(a), y + .22 * math.sin(a), 0), (x, y, .56), .013, None, 'gwPlankD', 5) for a in (.4, 2.5, 4.6)]; flame(m, x, y, .03, 1.6); flame(m, x + .05, y + .03, .03, 1.1); m.rod((x, y, .54), (x, y, .34), .005, None, 'dark', 4); m.turn(x, y, .2, [(.05, 0), (.085, .05), (.075, .13), (.085, .14)], 'iron', 11)
    logs(m, -.12, .12, .36, 5, 'y', 'bark', .028); m.jar(-.1, -.12, 0, 1.3); m.jar(0, .02, 0, 1.1, 'samian'); m.box(-1.36, -.12, 0, -1.02, .12, .2, 'gwPlankD'); m.box(-1.38, -.14, .2, -1.0, .14, .23, 'gwPlank'); m.sack(1.22, .62, 0, 1.4); m.sack(1.3, .42, 0, 1.25); m.sack(1.12, .46, 0, 1.2)
    for i in range(5): m.rod((-1.36 + .05 * i, -1.3, 0), (-1.4 + .05 * i, -1.2, .95), .011, None, 'gwFired' if i % 2 else 'gwWhite', 5) # the rods of the surveyor
def brickyard(m, f, v):
    m.r.seed(9); m.ground(2, 'gwSandD', .08, .012, .02); import home_depth; home_depth.prepare(m, 'domus', 0); m.firing = 'GwHall'
    # The kiln: a square of old brick with the fire below, open on top, covered with broken tiles while it burns.
    x0, y0, x1, y1 = .12, .1, .9, .88; m.add([(x0 - .06, y0 - .06, 0), (x1 + .06, y0 - .06, 0), (x1 + .06, y1 + .06, 0), (x0 - .06, y1 + .06, 0), (x0, y0, .66), (x1, y0, .66), (x1, y1, .66), (x0, y1, .66)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], 'brickD'); m.box(x0 - .02, y0 - .02, .62, x1 + .02, y1 + .02, .7, 'brick')
    for i in range(22): a, b = m.r.uniform(x0 + .08, x1 - .08), m.r.uniform(y0 + .08, y1 - .08); m.box(a - .06, b - .045, .7 + .02 * (i % 3), a + .06, b + .045, .74 + .02 * (i % 3), ('tileA', 'tileB', 'tileC', 'soot')[i % 4])
    c = (x0 + x1) / 2; m.box(c - .15, y0 - .3, 0, c - .1, y0 + .05, .32, 'brick'); m.box(c + .1, y0 - .3, 0, c + .15, y0 + .05, .32, 'brick'); m.box(c - .17, y0 - .3, .32, c + .17, y0 + .02, .4, 'brick'); m.box(c - .1, y0 - .2, .0, c + .1, y0 - .18, .32, 'gwEmber'); m.box(c - .06, y0 - .21, .02, c + .06, y0 - .2, .16, 'gwMelt'); m.box(c - .14, y0 - .5, .012, c + .14, y0 - .3, .016, 'soot')
    # The long low roof under which they dry in rows, on edge.
    a0, b0, a1, b1 = -.92, -.12, -.24, .9
    for j in range(4):
        for i in range(12): z = .02 + .1 * (j % 2 and 0); [m.box(a0 + .1 + j * .15, b0 + .06 + i * .078, .015 + .095 * q, a0 + .2 + j * .15, b0 + .1 + i * .078, .1 + .095 * q, 'gwRaw' if (i + j) % 3 else 'gwRawD') for q in range(2 if j < 2 else 1)]
    for x, h in ((a0 + .04, .62), (a1 - .02, .44)): [m.rod((x, b0 + .03 + i * (b1 - b0 - .06) / 2, 0), (x, b0 + .03 + i * (b1 - b0 - .06) / 2, h), .024, None, 'gwPlankD', 6) for i in range(3)]
    m.slope((a1 + .1, b0 - .05, .43), (a1 + .1, b1 + .05, .43), (a0 - .03, b1 + .05, .7), (a0 - .03, b0 - .05, .7)); m.ridge((a0 - .03, b0 - .05, .71), (a0 - .03, b1 + .05, .71))
    # In the sun: bricks just out of the mould, the table, clay and water; at the street what is ready.
    for i in range(6):
        for j in range(3): m.box(-.86 + i * .125, -.52 + j * .1, .013, -.77 + i * .125, -.46 + j * .1, .045, 'gwRaw' if (i * 3 + j) % 5 else 'gwRawD')
    x, y = -.55, -.75; [m.rod((x + a, y + b, 0), (x + a, y + b, .28), .018, None, 'gwPlankD', 5) for a in (-.2, .2) for b in (-.08, .08)]; m.box(x - .25, y - .12, .28, x + .25, y + .12, .305, 'gwPlank'); m.box(x - .16, y - .05, .305, x - .02, y + .05, .34, 'gwPlankL'); m.box(x - .14, y - .035, .335, x - .04, y + .035, .343, 'gwRaw'); m.ball(x + .12, y, .32, .06, 'gwRawD', .7, 8)
    heap(m, -.12, -.72, .16, .14, 'gwRawD'); m.turn(.1, -.85, .012, [(.08, 0), (.1, .12), (.09, .12)], 'gwPlankD', 11); m.cyl(.1, -.85, .11, .12, .085, None, 'waterS', 11); bricks(m, .42, -.88, 4, 3, 5, 'brick'); tiles(m, .3, -.62, 4); logs(m, .16, -.42, .34, 5, 'x', 'bark', .026)


# ================ the second set ================
S.update({
    'gwLime': ('#dccba6', '#cfbd96', 3, 'calm'), 'gwLimeD': ('#c4b28d', '#bca984', 4, ''), 'gwLimeL': ('#e8dabb', '#dfcfac', 5, ''), 'gwRain': ('#a59475', '#988769', 12, ''), 'gwMoss': ('#7c8656', '#6b7549', 14, ''),
    'gwMarble': ('#e9e0cb', '#ddd2ba', 3, ''), 'gwRawM': ('#d8d2c4', '#c9c3b4', 5, ''), 'gwGroundB': ('#7d95a0', '#70889a', 7, ''), 'gwGroundR': ('#9c5444', '#8d4a3c', 7, ''), 'gwWine': ('#7f3f3f', '#713636', 7, ''), 'gwLeaf': ('#6d7f4c', '#5f7142', 7, ''), 'gwLeafD': ('#4f6240', '#445637', 7, ''), 'gwStraw': ('#c9a65c', '#bb984f', 7, ''), 'gwFace': ('#d2a27c', '#c69570', 5, ''), 'gwHair': ('#5b4030', '#4d3527', 5, ''),
    'gwBrick': ('#b97b5c', '#a56a4e', 9, 'brick'), 'gwBrickD': ('#97604a', '#84523e', 9, 'brick'), 'gwYellowM': ('#d2ae72', '#bf9a60', 11, ''), 'gwGreyM': ('#a8a69c', '#94938b', 11, ''), 'gwWater': ('#8aa596', '#7c9889', 5, ''), 'gwWaterD': ('#627f73', '#587469', 5, ''), 'gwFall': ('#c3d8d2', '#a9c6c1', 14, ''), 'gwFoam': ('#e2ece6', '#d0e0da', 12, ''), 'gwLead': ('#7d8488', '#6c7377', 8, ''), 'gwSea': ('#5f8f97', '#54848e', 2, ''), 'gwSeaD': ('#4b7884', '#436f7c', 3, ''), 'gwWeed': ('#5b6b4a', '#4d5c40', 11, ''), 'gwSalt': ('#d9d2be', '#c8c0aa', 9, ''),
})
def face(rect, side): # the plane of a wall: place(u from the left, height, how far it stands out)
    x0, y0, x1, y1 = rect
    return {'f': lambda u, z, d=0: (x0 + u, y0 - d, z), 'r': lambda u, z, d=0: (x1 + d, y0 + u, z), 'b': lambda u, z, d=0: (x1 - u, y1 + d, z), 'l': lambda u, z, d=0: (x0 - d, y1 - u, z)}[side]
def vaulted(m, rect, side, c, half, spring, z1, mat, d0, d1, u0, u1, n=12, ring=None, wide=.09, z0=0): # a wall with one round arch in it, from u0 to u1
    on = lambda *a: m.on(rect, side, *a); on(u0, c - half, z0, z1, d0, d1, mat); on(c + half, u1, z0, z1, d0, d1, mat)
    for j in range(n):
        a, b = -1 + 2 * j / n, -1 + 2 * (j + 1) / n; z = spring + half * math.sqrt(max(0, 1 - ((a + b) / 2) ** 2)); on(c + a * half, c + b * half, z, z1, d0, d1, mat)
    if ring:
        P = face(rect, side); k = max(7, round(half * 22)) | 1; out = max(d0, d1)
        for j in range(k):
            a, b = math.pi * j / k + .02, math.pi * (j + 1) / k - .02; q = [P(c - r * math.cos(t), spring + r * math.sin(t), out + e) for e in (0, .025) for r, t in ((half, a), (half + wide, a), (half + wide, b), (half, b))]; m.add(q, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], ring[j % len(ring)])
def person_in_stone(m, P, u, z, h, robe, d=0, cloak=None, turn=1, arm=None, raw=False): # a figure cut in a wall, h high
    k = h; c = lambda mt: 'gwRawM' if raw else mt; m.rod(P(u, z, d), P(u + .01 * turn, z + .5 * k, d + .005), .135 * k, .1 * k, c(robe), 9); m.rod(P(u + .01 * turn, z + .48 * k, d + .005), P(u + .02 * turn, z + .8 * k, d + .008), .1 * k, .075 * k, c(robe), 9)
    if cloak: m.rod(P(u - .05 * k, z + .78 * k, d + .06 * k), P(u + .1 * k * turn, z + .3 * k, d + .1 * k), .05 * k, .075 * k, c(cloak), 7)
    m.ball(*P(u + .035 * k * turn, z + .9 * k, d + .03 * k), .07 * k, c('gwFace'), 1.15, 8); m.ball(*P(u + .02 * k * turn, z + .935 * k, d + .02 * k), .07 * k, c('gwHair'), 1, 8)
    if arm: m.rod(P(u + .04 * k * turn, z + .7 * k, d + .07 * k), P(u + .2 * k * turn, z + (.95 if arm == 'branch' else .62) * k, d + .08 * k), .035 * k, .028 * k, c('gwFace'), 6)
    if arm == 'branch': m.rod(P(u + .2 * k * turn, z + .9 * k, d + .08 * k), P(u + .24 * k * turn, z + 1.14 * k, d + .08 * k), .012 * k, None, c('gwLeafD'), 5); [m.ball(*P(u + (.24 + .05 * q) * k * turn, z + (1.0 + .06 * abs(q) + .05 * (q == 0)) * k, d + .08 * k), .04 * k, c('gwLeaf'), .8, 6) for q in (-1, 0, 1)]
    if arm == 'bread': m.ball(*P(u + .22 * k * turn, z + .62 * k, d + .09 * k), .07 * k, c('gwStraw'), .7, 7)
def nest(m, x, y, z): # storks came in the second spring, and nobody took it away
    for i in range(26): a = i * 2.4; m.rod((x + .17 * math.cos(a), y + .17 * math.sin(a), z + .015 * (i % 6)), (x + .17 * math.cos(a + 1.5), y + .17 * math.sin(a + 1.5), z + .02 + .015 * (i % 6)), .012, .006, 'thatchD' if i % 3 else 'gwPlankD', 4)
    m.cyl(x, y, z, z + .08, .14, None, 'thatch', 12); m.rod((x + .02, y, z + .09), (x + .02, y, z + .24), .008, None, 'gwFired', 4); m.rod((x - .07, y + .03, z + .27), (x + .07, y - .03, z + .27), .045, .05, 'gwWhite', 8); m.rod((x - .12, y + .05, z + .25), (x - .03, y + .02, z + .28), .02, .04, 'dark', 6); m.rod((x + .07, y - .03, z + .29), (x + .09, y - .05, z + .42), .02, .016, 'gwWhite', 6); m.ball(x + .095, y - .055, z + .43, .025, 'gwWhite', 1, 7); m.rod((x + .1, y - .06, z + .43), (x + .18, y - .12, z + .41), .008, .003, 'gwFired', 4)

# ---------- the arch over the street, with the deeds of this town ----------
AR, SPRING, ATTIC, ATOP = (-1.55, -.55, 1.55, .55), 1.12, 2.02, 2.78 # the body; where the vault begins; the cornice; the top
def letter(put_, c, w, h, t): # one capital out of bars: put_(x0, y0, x1, y1). Gives back how wide it is
    bars = {'I': [(0, 0, t, h)], 'L': [(0, 0, t, h), (0, 0, w * .85, t)], 'T': [(w / 2 - t / 2, 0, w / 2 + t / 2, h), (0, h - t, w, h)], 'E': [(0, 0, t, h), (0, 0, w * .85, t), (0, h - t, w * .85, h), (0, h / 2 - t / 2, w * .7, h / 2 + t / 2)], 'F': [(0, 0, t, h), (0, h - t, w * .85, h), (0, h / 2 - t / 2, w * .7, h / 2 + t / 2)], 'H': [(0, 0, t, h), (w - t, 0, w, h), (0, h / 2 - t / 2, w, h / 2 + t / 2)], 'O': [(0, 0, t, h), (w - t, 0, w, h), (0, 0, w, t), (0, h - t, w, h)],
        'N': [(0, 0, t, h), (w - t, 0, w, h), (t, h * .62, w * .5, h * .86), (w * .5, h * .3, w - t, h * .62)], 'A': [(0, 0, t, h * .8), (w - t, 0, w, h * .8), (t, h - t, w - t, h), (0, h * .32, w, h * .32 + t)], 'P': [(0, 0, t, h), (0, h - t, w, h), (w - t, h * .5, w, h), (0, h * .45, w, h * .45 + t)], 'R': [(0, 0, t, h), (0, h - t, w * .85, h), (w * .85 - t, h * .5, w * .85, h), (0, h * .45, w * .85, h * .45 + t), (w - t, 0, w, h * .4)], 'S': [(0, 0, w, t), (w - t, 0, w, h / 2), (0, h / 2 - t / 2, w, h / 2 + t / 2), (0, h / 2, t, h), (0, h - t, w, h)], 'V': [(0, h * .4, t, h), (w - t, h * .4, w, h), (w / 2 - t, 0, w / 2 + t, h * .4)]}[c]
    [put_(*b) for b in bars]; return max(b[2] for b in bars)
def deed(m, P, u, z, w, h, what): # one deed in one picture, painted: a bridge, a kiln, a full granary
    q = lambda a, b, c, d, e, mt: m.add([P(u + a, z + b, .012), P(u + c, z + b, .012), P(u + c, z + d, .012), P(u + a, z + d, .012), P(u + a, z + b, .012 + e), P(u + c, z + b, .012 + e), P(u + c, z + d, .012 + e), P(u + a, z + d, .012 + e)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)
    q(-w / 2, 0, w / 2, h, .004, 'gwGroundB'); q(-w / 2, 0, w / 2, .05, .02, 'gwLimeD')
    if what == 'builders': # all the names, down to the boy with the water: small red letters, row on row
        q(-w / 2, 0, w / 2, h, .012, 'gwMarble'); strokes(m, lambda a, b, d=0: P(a, b, .026 + d), u - w * .44, z + h - .06, w * .84, 7, 'gwArchRed', .057, 3)
    if what == 'welcome': # come in, there is bread: two words of Latin, and the loaf beside them for who cannot read
        q(-w / 2, 0, w / 2, h, .012, 'gwBlueD')
        for text, a, b in (('INTRATE', -.44, .25), ('PANIS', -.44, .05)):
            a *= w
            for c_ in text: a += letter(lambda x0, y0, x1, y1: q(a + x0, b + y0, a + x1, b + y1, .02, 'gwGilt'), c_, .066, .15, .021) + .03
        m.ball(*P(u + .27, z + .125, .05), .1, 'gwStraw', .7, 12); [m.rod(P(u + .27 - .07 * math.cos(g_), z + .125 - .05 * math.sin(g_), .13), P(u + .27 + .07 * math.cos(g_), z + .125 + .05 * math.sin(g_), .13), .01, None, 'gwPlankD', 4) for g_ in (0, math.pi / 3, 2 * math.pi / 3)]
    if what == 'year': # the bridge, and the year below it
        q(-w / 2, 0, w / 2, h, .006, 'gwOchre'); q(-w * .44, .27, w * .44, .33, .035, 'gwLimeL'); q(-w * .44, .13, w * .44, .17, .012, 'gwWaterD'); [q(a * w - .035, .14, a * w + .035, .27, .03, 'gwLimeL') for a in (-.4, -.135, .135, .4)]; [q(a, .02, a + .022, .1, .02, 'gwArchRed') for a in (-.26, -.2, -.14, .0, .06, .2, .26)]; q(-.06, .02, -.03, .1, .02, 'gwArchRed')
    if what == 'bridge':
        q(-w / 2, .05, w / 2, .13, .008, 'gwWaterD'); q(-w * .46, .22, w * .46, .3, .035, 'gwLimeL')
        for a in (-.42, -.14, .14, .42): q(a * w - .035, .05, a * w + .035, .22, .03, 'gwLimeL')
        for a, c in ((-.3, 'gwWine'), (-.12, 'gwStraw'), (.2, 'gwLimeL')): person_in_stone(m, P, u + a * w, z + .3, .24, c, .02)
    if what == 'kiln':
        m.rod(P(u + w * .2, z + .05, .02), P(u + w * .2, z + .3, .02), .13, .07, 'gwFired', 10); q(w * .2 - .035, .05, w * .2 + .035, .13, .13, 'gwStraw'); m.rod(P(u + w * .2, z + .3, .03), P(u + w * .32, z + h - .03, .03), .03, .06, 'gwRawM', 7)
        person_in_stone(m, P, u - w * .12, z + .05, .32, 'gwStraw', .02, arm='bread'); [m.rod(P(u - w * .36, z + .06 + .07 * i, .03), P(u - w * .36, z + .11 + .07 * i, .03), .05, .035, 'gwFired', 8) for i in range(3)]
    if what == 'granary':
        q(-w * .42, .05, w * .12, .3, .03, 'gwLimeL'); q(-w * .34, .05, -w * .2, .22, .034, 'gwHair'); q(-w * .1, .05, w * .04, .22, .034, 'gwHair'); m.add([P(u - w * .47, z + .3, .04), P(u + w * .17, z + .3, .04), P(u - w * .15, z + .42, .04)], [(0, 1, 2)], 'gwGroundR')
        person_in_stone(m, P, u + w * .3, z + .05, .33, 'gwWine', .02); [m.ball(*P(u + w * (.17 + .05 * i), z + .08, .05), .04, 'gwStraw', .9, 7) for i in range(3)]
def arch_words(m, what): # the field in the middle, on both sides
    T = (-1.45, -.45, 1.45, .45)
    for side in 'fb': m.on(T, side, 1.02, 1.88, ATTIC + .09, ATOP - .13, 0, .014, 'gwLimeL'); deed(m, face(T, side), 1.45, ATTIC + .12, .78, .44, what)
def arch_colours(m): # a blue band with gilded letters, red and green under the cornice, and the shields of the four quarters
    B = grow(AR, .05)
    for side in 'fblr':
        L = B[2] - B[0] if side in 'fb' else B[3] - B[1]; m.on(B, side, 0, L, ATTIC - .21, ATTIC - .185, 0, .1, 'gwArchRed'); m.on(B, side, 0, L, ATTIC - .185, ATTIC - .004, 0, .106, 'gwBlueD'); u = .1; k = 0
        while u < L - .13: # letters of a Roman stone, in an order that says nothing
            w = letter(lambda a, b, c, d: m.on(B, side, u + a, u + c, ATTIC - .132 + b, ATTIC - .132 + d, .106, .112, 'gwGilt'), 'HIAETSNPLORIVTEANSIRPEOTLIHNAISTEPRNOAILE'[(k * 7 + k // 5) % 41], .036, .072, .0125); k += 1; u += w + (.019 if k % (4 + k % 5) else .055)
    T = (-1.45, -.45, 1.45, .45)
    for side, two in (('l', ('gwRed', 'gwCream')), ('r', ('gwBlue', 'gwGreen'))): # red, white, blue and green, two on each narrow side
        for u, c in zip((.24, .66), two):
            P = face(T, side); z = (ATTIC + ATOP - .04) / 2
            for r0, d, mt in ((.185, .02, 'gwBronzeD'), (.165, .034, c), (.06, .05, 'gwBronzeL')): n = 18; V = [P(u + r0 * math.cos(q * math.tau / n), z + r0 * math.sin(q * math.tau / n), d) for q in range(n)]; W0 = [P(u + r0 * math.cos(q * math.tau / n), z + r0 * math.sin(q * math.tau / n), 0) for q in range(n)]; m.add(V + W0, [tuple(range(n)) if side == 'l' else tuple(range(n))[::-1]] + [(q, (q + 1) % n, n + (q + 1) % n, n + q) for q in range(n)], mt)
            [m.rod(P(u + .165 * math.cos(q), z + .165 * math.sin(q), .036), P(u + .05 * math.cos(q), z + .05 * math.sin(q), .046), .008, None, 'gwBronzeL', 4) for q in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)]
    for x in (-1.0, -.5, 0, .5, 1.0): m.box(x - .008, -.42, ATOP + .012, x + .008, .42, ATOP + .02, 'gwGreyM') # seams of the lead on top
def first_furrow(m): # on top stands no triumph, but the day on which this town began: two oxen, a plough and a man who draws the first furrow
    import animals; z = ATOP + .012; m.box(-1.02, -.3, z, 1.02, .3, z + .07, 'gwLimeL'); m.box(-.98, -.27, z + .07, .98, .27, z + .085, 'gwBronzeD'); q = kit.Model(3); q.public = True; animals.plough(q, .2); k = 1.02
    light = ('oxW', 'ochre', 'skinD', 'skin', 'woodL', 'woodD')
    # Shorter horns than in life: in dark bronze and from below they would look like those of a deer.
    side_ = lambda v: (v[0] > 0, abs(v[0]) > .135); low = {k_: min((v for v in q.p['trim'][0] if side_(v) == k_), key=lambda v: v[2]) for k_ in ((True, True), (True, False), (False, True), (False, False))}
    for mt, (V, F) in q.p.items():
        if mt in ('soil', 'soilL'): continue
        V = [tuple(low[side_(v)][a] + (v[a] - low[side_(v)][a]) * .5 for a in range(3)) if mt in ('trim', 'dark') and v[1] < -.44 and v[2] > .37 else v for v in V]
        m.add([(-.12 + (y - .1) * k, -x * k, z + .085 + h * k * 1.12) for x, y, h in V], F, 'gwBronzeL' if mt in ('iron', 'hat', 'ochre') else 'gwBronze' if mt.startswith(light) else 'gwBronzeD')
    for i in range(9): m.ball(.45 + .06 * i, .055 * (-1) ** i, z + .1, .026, 'gwBronzeG' if i % 3 else 'gwBronzeD', .7, 6) # the earth that turns over
def arch_side(m): # the side without the cobbler: a door to the stairs inside, onions and cloths of somebody who sells, swallows
    P = face(AR, 'l'); m.on(AR, 'l', .32, .78, .02, .1, .05, .16, 'gwStep'); m.on(AR, 'l', .3, .8, .1, .62, .0, .028, 'gwLimeL'); m.on(AR, 'l', .35, .75, .1, .58, .028, .034, 'gwDark'); m.on(AR, 'l', .35, .58, .1, .57, .034, .05, 'gwLeafD'); [m.on(AR, 'l', .35, .58, h, h + .025, .05, .056, 'gwBronzeD') for h in (.18, .44)]
    for a, b in ((.44, 1.52), (.44, 1.72)): m.on(AR, 'l', a, a + .22, b, b + .035, 0, .012, 'gwDark') # light for the stairs
    hook, pole = P(.06, 1.02, .02), (-1.92, .47, .98); m.rod((-1.92, .47, 0), pole, .02, None, 'gwPlankD', 6); m.rod(hook, pole, .008, None, 'rope', 4); m.rod(P(1.02, 1.02, .02), (-1.92, -.47, .98), .008, None, 'rope', 4); m.rod((-1.92, -.47, 0), (-1.92, -.47, .98), .02, None, 'gwPlankD', 6); m.rod((-1.92, -.47, .97), pole, .009, None, 'rope', 4)
    for i, c in enumerate(('gwArchRed', 'gwOchre', 'gwBlueD', 'gwCream')): y = -.4 + .2 * i; m.add([(-1.925, y, .97), (-1.925, y + .15, .97), (-1.935, y + .15, .62 + .04 * (i % 2)), (-1.935, y, .62 + .04 * (i % 2))], [(0, 1, 2, 3)], c); m.add([(-1.915, y, .97), (-1.915, y + .15, .97), (-1.9, y + .15, .74), (-1.9, y, .74)], [(3, 2, 1, 0)], c)
    [m.ball(-1.72, .36, .3 + .05 * i, .034, 'gwOchre' if i % 2 else 'gwStraw', .9, 6) for i in range(8)]; m.rod((-1.72, .36, .28), (-1.72, .4, .98), .007, None, 'rope', 4); basket(m, -1.76, -.3, 'lettuce', .9, handles=False)
    for x, y in [(-1.6, q) for q in (-.42, -.28, .3)] + [(1.6, .2), (1.6, .34)]: m.ball(x, y, ATTIC - .125, .042, 'gwRiser', .8, 7) # nests of swallows below the cornice
    for x, y, h, a in ((-1.78, .1, 1.72, .4), (-1.86, -.3, 1.5, 2.2), (1.85, .1, 1.7, 3.4)): c, k = math.cos(a), math.sin(a); m.add([(x, y, h), (x + .1 * c - .03 * k, y + .1 * k + .03 * c, h + .035), (x + .03 * c, y + .03 * k, h - .01), (x - .1 * c - .03 * k, y - .1 * k + .03 * c, h + .035), (x - .03 * c, y - .03 * k, h - .01), (x + .07 * k, y - .07 * c, h)], [(0, 1, 2), (0, 4, 3), (2, 5, 4), (2, 1, 0), (3, 4, 0), (4, 5, 2)], 'ink')
def great_arch(m, f, v):
    m.r.seed(8); x0, y0, x1, y1 = AR; half = .62; m.box(-1.96, -.96, 0, 1.96, .96, .012, 'gwPave' if f == 5 else 'siteE'); m.box(-half + .02, -.98, 0, half - .02, .98, .02, 'pave')
    for s in (-1, 1): m.box(s * .27 - .035, -.98, .02, s * .27 + .035, .98, .0215, 'gwRiser') # the wheels have marked it already
    low = .3
    for s in (-1, 1): A = sorted((s * half, s * 1.55)); m.box(A[0], y0, 0, A[1], y1, SPRING, 'gwLime'); m.box(A[0] - .06 * (s > 0), y0 - .07, 0, A[1] + .06 * (s < 0) + .06 * (s > 0), y1 + .07, low - .05, 'gwLimeD'); m.box(A[0] - .04 * (s > 0), y0 - .05, low - .05, A[1] + .04, y1 + .05, low, 'gwLimeL') if s > 0 else m.box(A[0] - .04, y0 - .05, low - .05, A[1] + .04, y1 + .05, low, 'gwLimeL')
    c = 1.55
    if f == 2: # the stones of the vault lie on wood until the last one is in
        n = 13; laid = {0, 1, 2, 3, 4, 9, 10, 11, 12}
        for y in (-.42, 0, .42):
            P = [(-half * .97 * math.cos(math.pi * i / 10), y, SPRING - .02 + half * .95 * math.sin(math.pi * i / 10)) for i in range(11)]; [m.rod(a, b, .028, None, 'gwPlankL', 5) for a, b in zip(P, P[1:])]; m.rod(P[0], P[-1], .032, None, 'gwPlank', 6); [m.rod((0, y, SPRING - .02), P[i], .022, None, 'gwPlank', 5) for i in (2, 5, 8)]
            for q in (-.52, .52): m.rod((q, y, 0), (q, y, SPRING - .03), .034, None, 'gwPlankD', 6)
        for i in range(24): t = math.pi * (i + .5) / 24; a = (-half * .975 * math.cos(t), SPRING - .01 + half * .96 * math.sin(t)); m.rod((a[0], -.5, a[1]), (a[0], .5, a[1]), .022, None, 'gwPlankL' if i % 3 else 'gwPlank', 4)
        for i in laid:
            for j, (p, q) in enumerate(((-.55, -.2), (-.19, .17), (.18, .55))):
                if i in (4, 9) and j != 1: continue
                a, b = math.pi * i / n + .012, math.pi * (i + 1) / n - .012; r0, r1 = half, half + .3; V = [(-r * math.cos(t), y, SPRING + r * math.sin(t)) for y in (p, q) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]; m.add(V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'gwLimeL' if (i + j) % 3 else 'gwLime')
        for s in (-1, 1):
            for k, h in enumerate((.2, .4) if s < 0 else (.2,)): m.box(min(s * (.98 + .12 * k), s * 1.55), y0, SPRING + .2 * k, max(s * (.98 + .12 * k), s * 1.55), y1, SPRING + .2 * k + .19, 'gwLime')
        scaffold(m, (-1.55, y0, 1.55, y1), [.92], 1.75, .16, .5, 'l', braces=False); ladder(m, (-1.98, .1, 0), (-1.72, .1, 1.0))
        top = (0, -.1, 2.75); [m.rod(a, top, .034, .026, 'wood', 7) for a in ((-1.2, -.9, 0), (1.2, -.9, 0), (.1, .92, 0))]; low = 2.2; m.rod(top, (0, -.1, low + .2), .008, None, 'ropeD', 4); m.add([(-.1, -.28, low), (.1, -.28, low), (.1, .08, low), (-.1, .08, low), (-.15, -.28, low + .22), (.15, -.28, low + .22), (.15, .08, low + .22), (-.15, .08, low + .22)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'gwLimeL')
        blocks(m, .95, -.9, (3, 2), 'tufa', (.26, .2, .15)); lime_pit(m, -1.4, -.78, .14, .1); logs(m, 1.68, -.4, .8, 5, 'y', 'gwPlankL', .03); return
    for side in 'fb':
        vaulted(m, AR, side, c, half, SPRING, ATTIC - .1, 'gwLime', -.3, 0, 0, 3.1, 18, ('gwFired', 'gwCream'), .16, SPRING); P = face(AR, side)
        [m.on(AR, side, c + s_ * .52 - .16, c + s_ * .52 + .16, 1.56, 1.86, 0, .008, 'gwBlueD') for s_ in (-1, 1)]
        for u in (.13, .8, 2.3, 2.97): # half columns on the piers, with a painted foot
            m.rod(P(u, low, .02), P(u, low + .05, .02), .1, None, 'gwLimeL', 12); m.rod(P(u, low + .05, .02), P(u, ATTIC - .28, .02), .075, .064, 'gwYellowM', 12); m.rod(P(u, ATTIC - .28, .02), P(u, ATTIC - .14, .02), .066, .105, 'gwLimeL', 10); m.on(AR, side, u - .11, u + .11, ATTIC - .14, ATTIC - .1, 0, .12, 'gwLimeL')
        for u in (.465, 2.635): m.on(AR, side, u - .22, u + .22, .62, 1.42, 0, .02, 'gwLimeL'); m.on(AR, side, u - .18, u + .18, .66, 1.38, .012, .022, 'gwGroundR')
        for u, look, t in ((.45, 'gwLimeL', 1), (2.62, 'gwStraw', 1)): person_in_stone(m, P, u, .69, .6, look, .025, 'gwGroundB' if look == 'gwLimeL' else 'gwLeafD', t, 'bread' if look == 'gwStraw' else 'branch')
        m.on(AR, side, c - .09, c + .09, SPRING + half - .02, ATTIC - .1, 0, .09, 'gwLimeL')
        for s in (-1, 1): m.on(AR, side, c + s * .52 - .1, c + s * .52 + .1, 1.62, 1.8, 0, .02, 'gwBronzeL')
    m.box(x0, y0 + .28, SPRING, -half, y1 - .28, ATTIC - .1, 'gwLime'); m.box(half, y0 + .28, SPRING, x1, y1 - .28, ATTIC - .1, 'gwLime')
    for j in range(18): a, b = -1 + j / 9, -1 + (j + 1) / 9; z = SPRING + half * math.sqrt(1 - ((a + b) / 2) ** 2); m.box(a * half, y0 + .28, z, b * half, y1 - .28, ATTIC - .1, 'gwLimeD')
    for i in range(3): slab(m, grow(AR, .05 + .05 * i), ATTIC - .1 + .035 * i, ATTIC - .065 + .035 * i, 'gwLimeL')
    T = (-1.45, -.45, 1.45, .45); slab(m, T, ATTIC, ATOP - .1, 'gwArchRed'); slab(m, grow(T, .04), ATTIC, ATTIC + .06, 'gwLimeL'); slab(m, grow(T, .06), ATOP - .1, ATOP - .05, 'gwLimeL'); slab(m, grow(T, .1), ATOP - .05, ATOP, 'gwLime'); slab(m, grow(T, -.02), ATOP, ATOP + .012, 'gwLead')
    for side in 'fb':
        P = face(T, side)
        for i, what in enumerate(('kiln', 'builders', 'granary') if side == 'f' else ('granary', 'builders', 'bridge')): u = .5 + .95 * i; m.on(T, side, u - .43, u + .43, ATTIC + .09, ATOP - .13, 0, .014, 'gwLimeL'); deed(m, P, u, ATTIC + .12, .78, .44, what)
    for side in 'lr': P = face(AR, side); m.on(AR, side, .2, .9, .66, 1.4, 0, .015, 'gwLimeL'); m.on(AR, side, .25, .85, .71, 1.35, .01, .02, 'gwLime'); [m.on(AR, side, .32, .78 - .05 * (j % 2), 1.24 - .1 * j, 1.265 - .1 * j, .02, .024, 'gwRain') for j in range(5)]
    for x, y, w, z in ((-1.2, y0, .05, 1.5), (.9, y0, .04, 1.62), (1.3, y0, .06, 1.55)): m.box(x, y - .004, z, x + w, y, ATTIC - .12, 'gwRain') # rain has run down here
    for i in range(16): x = m.r.uniform(-1.35, 1.35); m.add([(x, -.4, ATOP + .01), (x + .03, -.4, ATOP + .01), (x + .02, -.42, ATOP + .1)], [(0, 1, 2)], 'gwTurfL' if i % 2 else 'gwTurfD')
    nest(m, 1.27, .24, ATOP); P = face(AR, 'f'); m.on(AR, 'f', 2.36, 2.62, .32, .58, 0, .012, 'gwWhite'); strokes(m, lambda u, z, d=0: P(u, z, .012 + d), 2.39, .52, .2, 4, 'gwWine', .05); P = face(AR, 'b'); m.on(AR, 'b', .3, .55, .34, .6, 0, .012, 'gwWhite'); strokes(m, lambda u, z, d=0: P(u, z, .012 + d), .33, .54, .19, 4, 'gwHair', .05)
    for y in (-.6, -.52, .5): m.box(-.63, y, .1, -.615, y + .05, .26, 'gwRiser') # hubs have cut the corner
    bird(m, -.95, -.5, ATTIC + .012, .3); bird(m, -.78, -.52, ATTIC + .012, 1.1); arch_colours(m); first_furrow(m); arch_side(m)
    # A cobbler has his place against one side, and people sit on the other foot while they wait.
    m.box(1.62, -.42, 0, 1.94, .4, .02, 'gwPlank'); [m.rod((1.92, y, 0), (1.92, y, .92), .02, None, 'gwPlankD', 6) for y in (-.46, .44)]; n = 7
    for i in range(n): a, b = -.5 + .98 * i / n, -.5 + .98 * (i + 1) / n; m.add([(1.58, a, 1.1), (1.58, b, 1.1), (1.97, b, .92), (1.97, a, .92)], [(0, 1, 2, 3)], 'gwFired' if i % 2 else 'gwSail')
    m.box(1.7, -.3, .02, 1.9, .1, .24, 'gwPlankD'); [m.ball(1.78, -.24 + .11 * i, .27, .035, ('leather', 'gwWine', 'leather')[i], .7, 7) for i in range(3)]; [m.rod((1.6, -.3 + .16 * i, .82), (1.6, -.3 + .16 * i, .66), .03, .02, 'leather', 6) for i in range(5)]

S.update({'gwGilt': ('#e0b65a', '#d2a648', 4, ''), 'gwArchRed': ('#9c3f2c', '#8d3727', 5, ''), 'gwBlueD': ('#2f4a6b', '#28415f', 5, '')}) # painted ground: strong, because the town round it is orange

# ---------- the altar of peace, in a painted wall without a roof ----------
AP, AZ, AH = (-1.42, -1.22, 1.42, 1.22), .36, 1.72
WALKERS = [('gwLimeL', 'gwWine'), ('gwStraw', None), ('gwLimeL', 'gwGroundB'), ('gwLeaf', None), ('gwLimeL', None), ('gwWine', 'gwStraw'), ('gwGroundB', 'gwLimeL')]
def scroll(m, P, w, z, h, raw): # one plant from one root, that fills the lower half of a wall
    c = lambda mt: 'gwRawM' if raw else mt; root = w / 2
    m.rod(P(root, z, .015), P(root, z + h * .85, .02), .016, .01, c('gwLeafD'), 5); [m.rod(P(root, z + .02, .02), P(root + q * .1, z + .12, .03), .03, .01, c('gwLeaf'), 6) for q in (-1, -.4, .4, 1)]
    for s in (-1, 1):
        n = max(1, round((w / 2 - .1) / .3)); d = (w / 2 - .06) / n
        for i in range(n):
            u, up = root + s * d * (i + .5), (1 if i % 2 else -1); r = min(d * .42, h * .36); C = (u, z + h * .5)
            Q = [P(C[0] + s * r * (1 - t / 9) * math.cos(t * .72 + (0 if up > 0 else math.pi)) * 1.0, C[1] + up * r * (1 - t / 9) * math.sin(t * .72), .018) for t in range(8)]; [m.rod(a, b, .012, .011, c('gwLeafD'), 5) for a, b in zip(Q, Q[1:])]
            m.ball(*P(C[0], C[1], .025), .035, c(('gwWine', 'gwStraw', 'gwLimeL')[i % 3]), .9, 7)
            for t in (0, 2, 4): m.ball(*Q[t], .026, c('gwLeaf'), .8, 6)
            i + 1 < n and m.rod(P(u + s * r * .8, C[1] - up * r * .4, .016), P(u + s * d * .8, C[1] + up * r * .5, .016), .011, None, c('gwLeafD'), 5)
WALK = ['families'] # who walks there now. The other two are drawn for an answer of the player
WORKERS = {'trades': (('gwOchre', 'loaves'), ('gwFired', 'pot'), ('gwCream', 'wool'), ('gwPlankD', 'plank'), ('gwArchRed', 'cloth')), 'fields': (('gwStraw', 'grapes'), ('gwLeaf', 'hoe'), ('gwOchre', 'sheaf'), ('gwStraw', 'goose'), ('gwLimeL', 'greens'))}
def carries(m, P, u, z, k, what, t): # what each has with him: large, because one sees it from the street
    k *= 1.28; z -= .1 * k
    ball = lambda a, h, r_, mt, sq=1: m.ball(*P(u + a * t * k, z + h * k, .07 * k + .015), r_ * k, mt, sq, 9); rod = lambda a, h, b, g_, r_, mt: m.rod(P(u + a * t * k, z + h * k, .07 * k + .012), P(u + b * t * k, z + g_ * k, .07 * k + .012), r_ * k, None, mt, 6)
    if what == 'loaves': rod(-.16, 1.06, .2, 1.06, .035, 'gwPlankD'); [ball(-.1 + .12 * i, 1.13, .07, 'gwStraw', .7) for i in range(3)]
    if what == 'pot': ball(.2, .55, .12, 'gwFired', 1.1); ball(.2, .69, .06, 'gwFired')
    if what == 'wool': [ball(.12 + .1 * (i % 2), .5 + .1 * (i // 2), .1, 'gwLimeL') for i in range(4)]
    if what == 'plank': rod(-.24, .84, .3, .9, .035, 'gwStraw')
    if what == 'cloth': rod(.06, .66, .28, .66, .05, 'gwGreen'); rod(.17, .62, .17, .3, .09, 'gwGreen')
    if what == 'grapes': ball(.2, .52, .11, 'gwPlankD', .7); [ball(.13 + .07 * i, .62, .055, 'gwWine') for i in range(3)]
    if what == 'greens': ball(.2, .52, .11, 'gwPlankD', .7); [ball(.13 + .07 * i, .62, .06, 'gwLeaf') for i in range(3)]
    if what == 'hoe': rod(.12, .3, .2, 1.12, .022, 'gwPlankD'); rod(.2, 1.1, .34, 1.02, .035, 'gwGreyM')
    if what == 'sheaf': rod(.16, .35, .2, .8, .06, 'gwStraw'); rod(.2, .78, .26, 1.0, .1, 'gwStraw')
    if what == 'goose': ball(.27, .16, .12, 'gwLimeL', .8); rod(.33, .2, .38, .44, .035, 'gwLimeL'); ball(.4, .46, .05, 'gwLimeL'); rod(.42, .46, .48, .44, .02, 'gwFired')
def altar_wall(m, side, raw=False, upto=9):
    w = AP[2] - AP[0] if side in 'fb' else AP[3] - AP[1]; P = face(AP, side); on = lambda *a: m.on(AP, side, *a); door = side in 'fb'; mid, low = AZ + .62, AZ + .07
    spans = ((0, w / 2 - .36), (w / 2 + .36, w)) if door else ((0, w),); k = 0
    for a, b in spans:
        c = lambda mt: 'gwRawM' if raw else mt
        on(a, b, AZ, AH - .1, -.13, 0, 'gwRawM' if raw else 'gwMarble'); on(a + .08, b - .08, low, mid - .06, -.01, .004, c('gwCream')); on(a + .08, b - .08, mid + .05, AH - .16, -.01, .004, c('gwGroundB'))
        on(a, b, mid - .05, mid + .03, 0, .022, 'gwRawM' if raw else 'gwMarble')
        if not raw:
            n = round((b - a) / .09); [on(a + (b - a) * (j + .5) / n - .02, a + (b - a) * (j + .5) / n + .02, mid - .035, mid + .015, .022, .026, 'gwGroundR' if j % 2 else 'gwLeafD') for j in range(n)]
        for u in (a, b): on(max(0, u - .055), min(w, u + .055), AZ, AH - .1, 0, .03, 'gwRawM' if raw else 'gwMarble'); raw or on(max(0, u - .03), min(w, u + .03), low + .03, AH - .22, .03, .034, 'gwLeaf')
        W = b - a; Q = lambda u, z, d=0, a=a: P(a + u, z, d); scroll(m, Q, W, low, mid - .06 - low, raw)
        n = round((W - .16) / .165)
        for i in range(n):
            j = k + i
            if WALK[0] != 'families': robe, what = WORKERS[WALK[0]][(j + 2 * 'frbl'.index(side)) % 5]; t = -1 if side in 'l' else 1; h_ = .47 + .02 * (j % 3); person_in_stone(m, Q, .14 + (W - .28) * i / max(1, n - 1), mid + .05, h_, robe, .004, None, t); carries(m, Q, .14 + (W - .28) * i / max(1, n - 1), mid + .05, h_, what, t); continue
            look = WALKERS[(j * 3 + 'frbl'.index(side)) % 7]; child = j % 4 == 2; t = -1 if side in 'l' else 1; person_in_stone(m, Q, .14 + (W - .28) * i / max(1, n - 1), mid + .05, .33 if child else .5 + .02 * (j % 3), look[0], .004, None if child else look[1], t, ('branch', None, 'bread')[j % 3], raw)
        k += n
    on(-.03, w + .03, AH - .1, AH - .05, -.15, .035, 'gwRawM' if raw else 'gwMarble') if not door else [on(a - (.03 if a == 0 else 0), b + (.03 if b == w else 0), AH - .1, AH - .05, -.15, .035, 'gwRawM' if raw else 'gwMarble') for a, b in spans + ((w / 2 - .36, w / 2 + .36),)]
    on(-.05, w + .05, AH - .05, AH, -.17, .055, 'gwRawM' if raw else 'gwLimeL')
def peace_altar(m, f, v):
    m.r.seed(8); m.add([(-1.98, -1.98, .0), (1.98, -1.98, .0), (1.98, 1.98, .0), (-1.98, 1.98, .0)], [(0, 1, 2, 3)], 'gwTurf'); tufts(m, -1.95, -1.95, 1.95, 1.95, 46, 0, lambda x, y: abs(x) > 1.75 or abs(y) > 1.6)
    m.box(-.42, -1.97, 0, .42, -1.5, .012, 'gwPave'); m.box(-.42, 1.5, 0, .42, 1.97, .012, 'gwPave')
    for i in range(3): slab(m, grow(AP, .36 - .11 * i), .12 * i, .12 * (i + 1), 'gwLime' if i % 2 else 'gwLimeL'); slab(m, grow(AP, .37 - .11 * i), .12 * (i + 1) - .03, .12 * (i + 1) + .001, 'gwStep')
    raw = f == 4
    I = grow(AP, -.13); slab(m, I, AZ, AZ + .012, 'gwPave')
    for s in 'frbl': altar_wall(m, s, raw and s in 'rb')
    for s in 'frbl': # inside: boards below, as the first fence of wood had them, and garlands above
        w = AP[2] - AP[0] if s in 'fb' else AP[3] - AP[1]; opposite = {'f': 'b', 'b': 'f', 'l': 'r', 'r': 'l'}[s]; J = (AP[0] + .131, AP[1] + .131, AP[2] - .131, AP[3] - .131)
        for i in range(round(w / .13)):
            u = .2 + i * .13
            if u > w - .2 or (s in 'fb' and abs(u - w / 2) < .42): continue
            m.on(AP, s, u - .005, u + .005, AZ + .02, AZ + .7, -.135, -.131, 'gwLimeD')
        P = face(AP, s)
        for a, b in ((.2, w / 2 - .42), (w / 2 + .42, w - .2)) if s in 'fb' else ((.2, w / 2), (w / 2, w - .2)): [m.ball(*P(a + (b - a) * t / 8, AZ + 1.12 - .22 * math.sin(math.pi * t / 8), -.16), .042, ('gwLeaf', 'gwLeafD', 'gwWine', 'gwStraw')[(t * 3) % 4] if not raw else 'gwRawM', .9, 6) for t in range(9)]
    # The altar itself: a table on steps, a little soot, and the bread of this morning.
    for i in range(3): m.box(-.62 + .08 * i, -.62 + .13 * i, AZ, .62 - .08 * i, .62 - .05 * i, AZ + .1 * (i + 1), 'gwLimeL' if i % 2 else 'gwLime')
    z = AZ + .3; m.box(-.36, -.18, z, .36, .4, z + .42, 'gwMarble'); m.box(-.42, -.24, z + .42, .42, .46, z + .5, 'gwLimeL'); [m.rod((s * .38, -.22, z + .52), (s * .38, .44, z + .52), .04, None, 'gwLimeL', 9) for s in (-1, 1)]; m.box(-.18, 0, z + .5, .18, .24, z + .506, 'soot'); f == 5 and (flame(m, 0, .12, z + .51, 1.5), m.ball(-.22, -.1, z + .53, .05, 'bread', .6, 8), m.ball(.2, -.12, z + .53, .045, 'bread', .6, 8)); [m.ball(-.3 + .1 * i, -.2, z + .36 - .05 * math.sin(i * math.pi / 6), .032, 'gwLeaf' if i % 2 else 'gwWine', 1, 6) for i in range(7)]
    if f == 5:
        for x, y, c in ((.95, -1.42, 'gwWine'), (1.1, -1.4, 'gwStraw'), (-.8, 1.42, 'gwWine')): m.turn(x, y, .24, [(.028, 0), (.04, .05), (.025, .09)], 'clay', 8); [m.ball(x + q, y + .01 * q, .37 + .02 * (q == 0), .024, c, 1, 6) for q in (-.03, 0, .03)]
        P = face(AP, 'f'); [m.on(AP, 'f', u, u + .045, AZ + .3, AZ + .52, .004, .0065, 'gwMarble') for u in (.2, .33, 2.42)]; bird(m, 1.36, -.4, AH, .5); bird(m, 1.36, -.2, AH, 2.0); [m.ball(-.5 + .09 * i, -1.6 - .05 * (i % 3), .135, .016, 'gwWine' if i % 2 else 'gwLimeL', .4, 5) for i in range(9)]; cat_(m, -1.62, -.9, .122, 2.0)
        for x, y in ((-1.72, -1.72), (1.74, 1.74)): m.cyl(x, y, 0, .5, .03, .025, 'bark', 6); [m.leaves(x + .05 * math.cos(i * 2.1), y + .05 * math.sin(i * 2.1), .55 + .2 * i, .2 - .04 * i, ('cypress', 'leafB', 'leafA'), 1.1, 60, .04) for i in range(3)]
        for y in (-1.93, 1.93): [m.box(x - .045, y - .045, 0, x + .045, y + .045, .2, 'gwLimeD') for x in (-.95, -.6, .6, .95)] # stones that keep the carts out
        return
    # The carvers work from clay models. Two walls have their colour, two are still pale.
    R_ = grow(AP, .12); scaffold(m, R_, [.72], 1.15, .18, .62, 'r', braces=False); x, y = 1.72, -1.5
    m.box(1.5, -1.92, .0, 1.92, -1.6, .3, 'gwPlankD'); m.box(1.52, -1.66, .3, 1.9, -1.62, .74, 'gwClay'); [person_in_stone(m, face((1.52, -1.66, 1.9, -1.62), 'f'), .08 + .11 * i, .36, .33, 'gwClayL', .01) for i in range(3)]
    for i, c in enumerate(('gwGroundB', 'gwWine', 'gwStraw', 'gwLeaf')): x = -1.9 + .16 * i; m.turn(x, -1.75 + .05 * (i % 2), 0, [(.045, 0), (.06, .03), (.055, .09)], 'clay', 9); m.cyl(x, -1.75 + .05 * (i % 2), .08, .092, .048, None, c, 9)
    blocks(m, 1.35, 1.7, (2, 1), 'marble', (.24, .2, .14)); [m.ball(1.88 + m.r.uniform(-.08, .08), m.r.uniform(-1.3, 1.3), .01, .022, 'gwRawM', .5, 5) for _ in range(34)]


# ---------- the wall of fountains, where the aqueduct ends ----------
FO, FR = (0, -1.35), 2.55 # the middle of the curve, and the face of the wall
def ark(m, r0, r1, z0, z1, mt, a0, a1, n=None, faces='tio', o=FO): # a bent box. The angles run from the right to the left as one looks at the wall
    n = n or max(1, round((a1 - a0) / 5))
    for i in range(n):
        a, b = (math.radians(a0 + (a1 - a0) * q / n) for q in (i, i + 1)); P = [(o[0] + r * math.cos(t), o[1] + r * math.sin(t)) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]
        F = [f for k, f in (('t', (4, 5, 6, 7)), ('i', (3, 0, 4, 7)), ('o', (1, 2, 6, 5))) if k in faces]
        m.add([(*p, z0) for p in P] + [(*p, z1) for p in P], F + ([(0, 1, 5, 4)] if i == 0 else []) + ([(2, 3, 7, 6)] if i == n - 1 else []), mt if isinstance(mt, str) else mt[i % len(mt)])
def spot(r, a, z=0): t = math.radians(a); return FO[0] + r * math.cos(t), FO[1] + r * math.sin(t), z
A0, A1, NICHES = 38, 142, (48, 69, 90, 111, 132)
S.update({'gwStatue': ('#d9cdb2', '#cdbf9f', 5, ''), 'gwStatueL': ('#efe6d0', '#e6dbc0', 4, ''), 'gwStatueD': ('#a99b7e', '#9b8d70', 5, ''), 'gwPour': ('#cfe0de', '#b4cdcc', 9, ''), 'gwFrog': ('#6f9a4c', '#5f8840', 6, ''), 'gwFrogL': ('#a9c46b', '#9ab55d', 6, '')})
PY = FO[1] + FR - .17 # the ledge before the middle niche
def pour(m, a, b, c, w=.03): Q = [Vector(a) * (1 - t) ** 2 + Vector(b) * 2 * t * (1 - t) + Vector(c) * t ** 2 for t in (q / 6 for q in range(7))]; [m.rod(tuple(p), tuple(q), w * (.7 + .08 * i), w * (.78 + .08 * i), 'gwPour', 7) for i, (p, q) in enumerate(zip(Q, Q[1:]))]; m.ball(*c, w * 2.2, 'gwPour', .35, 9)
def old_river(m, stone): # he leans on one arm and pours. He looks like nobody's uncle in particular
    y = PY; z = .44
    if not stone: pour(m, (-.4, y - .1, z + .16), (-.48, y - .3, z + .14), (-.46, y - .42, .33), .042); return
    m.box(-.46, y - .15, .36, .46, y + .14, z, 'gwStatueD'); rod = lambda a, b, r0, r1, mt='gwStatue': m.rod((a[0], y + a[1], z + a[2]), (b[0], y + b[1], z + b[2]), r0, r1, mt, 10)
    rod((-.02, 0, .1), (-.16, .02, .36), .115, .125); rod((-.02, 0, .1), (.22, -.05, .2), .1, .075, 'gwBlueD'); rod((.22, -.05, .2), (.4, -.03, .05), .07, .045, 'gwBlueD'); rod((0, -.02, .07), (.38, -.09, .05), .09, .05, 'gwBlueD'); m.ball(.43, y - .08, z + .05, .045, 'gwStatue', .8, 8) # a blue mantle over his knees
    m.ball(-.19, y - .01, z + .5, .085, 'gwStatueL', 1.1, 11); m.ball(-.2, y - .07, z + .44, .06, 'gwStatueD', 1.3, 9); m.ball(-.19, y + .03, z + .53, .085, 'gwStatueD', .9, 9); [m.ball(-.19 + .08 * math.cos(q), y + .08 * math.sin(q), z + .56, .026, 'gwFrog', 1, 6) for q in (0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6)] # beard, hair and a crown of reeds
    rod((-.22, .02, .36), (-.36, 0, .2), .045, .038); rod((-.1, -.06, .38), (.1, -.1, .27), .045, .035); m.turn(-.32, y + .02, z, [(.07, 0), (.1, .06), (.08, .14)], 'gwFired', 10); rod((-.28, -.01, .1), (-.42, -.1, .16), .085, .06, 'gwFired')
    [m.rod((.42 + .02 * i, y + .08, z), (.44 + .035 * i, y + .08, z + .42 + .05 * (i % 2)), .012, .006, 'gwFrog', 5) for i in range(-1, 2)]
def jar_woman(m): # her jar never gets empty
    y = PY; z = .44; m.box(-.24, y - .18, .36, .24, y + .16, z, 'gwStatueD'); woman(m, .8, 0, y, z, 'gwStatue', 2, -1, False); m.turn(.2, y - .13, z + .5, [(.03, 0), (.085, .06), (.1, .13), (.05, .22), (.06, .25)], 'gwFired', 11); m.ball(0, y - .03, z + .8, .062, 'gwPlankD', .8, 9); pour(m, (.24, y - .2, z + .66), (.34, y - .4, z + .66), (.3, y - .46, .33), .04)
def seven_frogs(m): # each spits in turn. The smallest one reaches the street
    for i in range(7):
        x, y = -1.32 + .44 * i, -1.31; k = (1, 1.1, .95, 1.15, 1, 1.1, .62)[i]; t = 1 if i < 6 else -1; z = .32
        m.ball(x, y, z + .06 * k, .085 * k, 'gwFrog', .8, 10); m.ball(x, y + t * .06 * k, z + .1 * k, .06 * k, 'gwFrog', .8, 9); m.ball(x, y + t * .1 * k, z + .07 * k, .045 * k, 'gwFrogL', .6, 8); [m.ball(x + s * .035 * k, y + t * .07 * k, z + .15 * k, .022 * k, 'gwFrogL', 1, 6) or m.ball(x + s * .1 * k, y - t * .03 * k, z + .035 * k, .045 * k, 'gwFrog', .7, 7) for s in (-1, 1)]
        pour(m, (x, y + t * .13 * k, z + .1 * k), (x, y + t * .34, z + .36), (x, y + t * (.56 if t > 0 else .5), .11 if t > 0 else .02), .024)
def behind_fountains(m): # nobody comes here for the view, so here one works
    O = FR + .5; P = lambda a: (lambda u, z, d=0: spot(O + d, a + math.degrees(u / O), z)); panel = lambda a, u0, u1, z0, z1, d, mt: ark(m, O - .01, O + d, z0, z1, mt, a + math.degrees(u0 / O), a + math.degrees(u1 / O), 4, 'to')
    panel(98, 0, .5, .62, 1.02, .008, 'gwWhite'); panel(98, 0, .5, .99, 1.02, .012, 'gwWine'); strokes(m, lambda u, z, d=0: P(98)(u, z, .01 + d), .05, .9, .4, 4, 'gwWine', .068) # when the water stands still, and who pays if he takes it for his garden
    strokes(m, lambda u, z, d=0: P(119)(u, z, .004 + d), 0, 1.0, .3, 2, 'gwCream', .06, 5); strokes(m, lambda u, z, d=0: P(72)(u, z, .004 + d), .02, .5, .24, 3, 'gwCream', .05, 2)
    # A tap in the side of the tank, a stone to wash on, and what is washed
    m.rod((-.42, 1.8, .52), (-.6, 1.8, .52), .03, .026, 'gwBronze', 8); m.rod((-.58, 1.8, .52), (-.6, 1.8, .24), .016, .022, 'gwFall', 6); m.box(-1.02, 1.68, .012, -.46, 1.94, .2, 'gwLimeL'); m.box(-.97, 1.72, .2, -.51, 1.9, .204, 'gwWater'); m.box(-1.34, 1.72, .012, -1.05, 1.93, .24, 'gwStep'); m.add([(-1.32, 1.75, .3), (-1.08, 1.75, .27), (-1.08, 1.9, .245), (-1.32, 1.9, .25)], [(0, 1, 2, 3)], 'gwArchRed'); m.box(-1.45, 1.55, .012, -.44, 1.945, .014, 'gwWet'); [m.jar(x, y, .012, k, c) for x, y, k, c in ((-1.52, 1.84, 1.3, 'clay'), (-1.64, 1.76, 1.1, 'samian'), (-.98, 1.6, 1.2, 'clay'))]; basket(m, -1.78, 1.86, 'flower', .9, handles=False)
    for s, c in ((-1, ('gwCream', 'gwBlueD', 'gwCream')), (1, ('gwArchRed', 'gwCream', 'gwOchre', 'gwCream'))): # lines from the buttress to a pole
        x = s * 2.36; m.rod((x, 1.86, 0), (x, 1.86, 1.12), .022, None, 'gwPlankD', 6); a = spot(O + .16, 90 - s * 27, 1.18); m.rod(a, (x, 1.86, 1.08), .008, None, 'rope', 4)
        for i, col in enumerate(c): t = (i + .5) / len(c); w = .11; A, B = [tuple(a[k] + ((x, 1.86, 1.08)[k] - a[k]) * (t + e * w / 1.0) for k in range(3)) for e in (-1, 1)]; low = .34 + .06 * (i % 2); m.add([A, B, (B[0], B[1] + .015, B[2] - low), (A[0], A[1] + .015, A[2] - low)], [(0, 1, 2, 3), (3, 2, 1, 0)], col)
    m.box(1.1, 1.72, .15, 1.75, 1.9, .19, 'gwPlank'); [m.box(q, 1.74, .012, q + .06, 1.88, .15, 'gwPlankD') for q in (1.16, 1.63)]; cat_(m, 1.42, 1.8, .19, .5) # the warm bench: the sun comes round in the afternoon
    for i in range(3): m.jar(.62 + .15 * i, 1.84, .012, 1.0, 'clay'); m.leaves(.62 + .15 * i, 1.84, .24, .075, ('gwLeafD', 'gwLeaf', 'leafB'), .9, 16, .03) # herbs in broken jars
def fountain_wall(m, f, v):
    m.r.seed(8); done = f == 5; dry = not done
    m.box(-2.46, -1.96, 0, 2.46, 1.96, .012, 'gwPave' if done else 'siteE'); body = 'gwBrick'; thick = .5
    top = 1.36; high = 2.42 # the lower row of niches, and the top
    # The wall: brick, with plaster in the niches. Each niche is a hollow with a round head.
    edges = [A0] + [q for a in NICHES for q in (a - 6.4, a + 6.4)] + [A1]
    for a, b in zip(edges[::2], edges[1::2]): ark(m, FR, FR + thick, 0, top, body, a, b)
    for k, a in enumerate(NICHES):
        ark(m, FR + .34, FR + thick, 0, top, body, a - 6.4, a + 6.4); ark(m, FR + .3, FR + .34, .5, top, ('gwGroundR', 'gwOchre')[k % 2] if done else 'gwStucco', a - 6.4, a + 6.4, faces='i'); ark(m, FR, FR + .34, 0, .52, 'gwLimeL' if done else body, a - 6.4, a + 6.4)
        for j in range(8): p, q = -1 + j / 4, -1 + (j + 1) / 4; ark(m, FR, FR + .36, 1.02 + .27 * math.sqrt(1 - ((p + q) / 2) ** 2), top, body, a + p * 6.4, a + q * 6.4, 1)
    ark(m, FR - .05, FR + thick + .03, top, top + .07, 'gwLimeL', A0 - .6, A1 + .6)
    if f == 3: # half of the columns stand, the basin is dry, and the upper wall is as high as the bricks that came
        for i in range(26): a = A0 + 4 * i; h = high - .3 - .62 * bump(a - 78, 26) - .12 * m.r.random(); ark(m, FR + .06, FR + thick, top + .07, top + .07 + round((h - top) / .062) * .062, body, a, a + 4, 1)
    else:
        ark(m, FR + .06, FR + thick, top + .07, high, body, A0, A1); ark(m, FR + .045, FR + .06, top + .12, high - .12, 'gwStucco', A0 + 1, A1 - 1, faces='i')
        for k, a in enumerate((58.5, 79.5, 100.5, 121.5)): # square fields above, two of them with old paint that comes off
            ark(m, FR + .03, FR + .046, top + .2, high - .22, 'gwLimeL', a - 5.4, a + 5.4, faces='tio'); ark(m, FR + .022, FR + .031, top + .25, high - .27, ('gwLeafD', 'gwGroundB', 'gwGroundB', 'gwLeafD')[k], a - 4.6, a + 4.6, faces='i')
            x, y, _ = spot(FR - .01, a); P = lambda u, z, d=0, a=a: spot(FR + .02 - d, a - math.degrees(u / FR), z); person_in_stone(m, P, 0, top + .28, .42, ('gwLimeL', 'gwStraw', 'gwWine', 'gwLimeL')[k], .01, None, 1, (None, 'bread', None, 'branch')[k])
        ark(m, FR + .0, FR + thick + .05, high, high + .06, 'gwLimeL', A0 - .8, A1 + .8); ark(m, FR + .03, FR + thick + .02, high + .06, high + .1, ('gwLime', 'gwLimeD', 'gwLimeL', 'gwLime', 'gwLimeD'), A0 - .8, A1 + .8, 16); ark(m, FR + .0, FR + .06, top + .55, top + .565, 'gwRain', 64, 71, faces='i'); ark(m, FR - .001, FR + .1, high - .45, high, 'gwBrickD', A1 - 5, A1 + .2) # here the plaster fell in the frost
    # Columns before the piers between the niches, of what stone the ships had: yellow and grey.
    places = [A0 + 2.4] + [a + 10.5 for a in NICHES[:-1]] + [A1 - 2.4]
    for k, a in enumerate(places):
        x, y, _ = spot(FR - .17, a); m.cyl(x, y, 0, .5, .13, None, 'gwLimeL', 12); m.cyl(x, y, .46, .52, .15, None, 'gwLimeL', 12)
        if f == 3 and k in (1, 2, 4): k == 4 and (m.cyl(x, y, .52, .58, .11, .09, 'gwLimeL', 12), m.cyl(x, y, .58, .95, .075, .072, 'gwYellowM', 12)); continue
        m.cyl(x, y, .52, .58, .11, .09, 'gwLimeL', 12); m.cyl(x, y, .58, top - .16, .075, .064, ('gwYellowM', 'gwGreyM')[k % 2], 14); m.cyl(x, y, top - .16, top - .04, .066, .11, 'gwLimeL', 12); ark(m, FR - .3, FR, top - .04, top + .07, 'gwLimeL', a - 3, a + 3)
        if done and k not in (2, 3): x, y, _ = spot(FR - .16, a, 0); m.turn(x, y, top + .07, [(.05, 0), (.1, .07), (.09, .16), (.05, .2), (.07, .23)], ('samian', 'gwLimeL')[k % 2], 11); k % 2 and m.leaves(x, y, top + .37, .12, ('leafB', 'leafA', 'leafC'), .8, 30, .035)
    # Water: out of plain bronze pipes, over three steps, into one long basin that a street can drink from.
    ark(m, FR - .52, FR - .3, 0, .4, 'gwLimeL', A0 + 1, A1 - 1); ark(m, FR - .3, FR, 0, .36, 'gwLime', A0, A1)
    if done: ark(m, FR - .49, FR - .34, .4, .404, 'gwWater', A0 + 3, A1 - 3, faces='t')
    for i, (r0, h) in enumerate(((FR - .72, .3), (FR - .92, .2))): ark(m, r0, FR - .5, 0, h, 'gwLime' if i else 'gwLimeL', A0 + 2, A1 - 2)
    if done:
        for i, (r0, h, low) in enumerate(((FR - .52, .4, .3), (FR - .72, .3, .2), (FR - .92, .2, .12))): ark(m, r0 - .012, r0 + .002, low, h + .006, ('gwFall', 'gwWater', 'gwFoam', 'gwFall', 'gwWaterD', 'gwFall', 'gwWater'), A0 + 4, A1 - 4, 60 - 7 * i, 'it'); ark(m, r0, r0 + .2, h, h + .005, 'gwWater', A0 + 4, A1 - 4, faces='t'); ark(m, r0 - .06, r0 - .012, low, low + .006, ('gwFoam', 'gwFall'), A0 + 4, A1 - 4, 50, 't')
        for k, a in enumerate(NICHES):
            if k == 2: continue # in the middle somebody pours
            m.rod(spot(FR + .3, a, .84), spot(FR + .1, a, .84), .04, .034, 'gwBronze', 8); m.rod(spot(FR + .1, a, .84), spot(FR + .02, a, .82), .03, .02, 'gwFall', 7); m.rod(spot(FR + .02, a, .82), spot(FR - .2, a, .42), .02, .04, 'gwFall', 7); m.ball(*spot(FR - .4, a, .41), .09, 'gwFoam', .3, 9)
    y0, y1 = -1.35, .62; P = [(-2.0, y1 - .5), (-2.0, y0 + .5), (-1.5, y0), (1.5, y0), (2.0, y0 + .5), (2.0, y1 - .5)] # the long basin
    fill = [(-1.98, y1 - .45), (-1.98, y0 + .5), (-1.49, y0 + .02), (1.49, y0 + .02), (1.98, y0 + .5), (1.98, y1 - .45)] + [spot(FR - .8, a)[:2] for a in range(int(A0) + 4, int(A1) - 3, 6)]
    m.prism(fill, .0, .1, 'gwWaterD' if done else 'gwLimeD')
    if done:
        for i in range(30): x, y = m.r.uniform(-1.7, 1.7), m.r.uniform(-1.15, .5); m.add([(x - .12, y, .102), (x, y - .012, .102), (x + .12, y, .102), (x, y + .012, .102)], [(0, 1, 2, 3)], 'gwWater')
    for a, b in zip(P, P[1:]):
        L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-d[1] * -.09, d[0] * -.09); Q = [(a[0], a[1]), (b[0], b[1]), (b[0] + n[0], b[1] + n[1]), (a[0] + n[0], a[1] + n[1])]; m.prism(Q[::-1], 0, .27, 'gwLime'); W_ = [(a[0] - n[0] * .3, a[1] - n[1] * .3), (b[0] - n[0] * .3, b[1] - n[1] * .3), (b[0] + n[0] * 1.3, b[1] + n[1] * 1.3), (a[0] + n[0] * 1.3, a[1] + n[1] * 1.3)]; m.prism(W_[::-1], .27, .32, 'gwLimeL')
    if done:
        for x in (-1.2, -.7, -.15, .4, .95): m.box(x - .07, y0 - .13, .29, x + .07, y0 + .03, .323, 'gwWorn') # ropes and jars have cut the edge
        [m.turn(-1.62 + q * .11, y0 - .3 + .05 * (q % 2), .012, [(.03, 0), (.045, .02), (.03, .03)], 'clay', 5) for q in range(3)]; [m.box(x, y0 - .045, .325, x + .16, y0 + .13, .333, c) or m.box(x + .005, y0 - .05, .16, x + .155, y0 - .042, .33, c) for x, c in ((.62, 'gwWhite'), (.8, 'gwGroundB'))]
        for i in range(7): x, y, z = spot(FR + thick + .03, 72 + 2.2 * i, .55 + .12 * (i % 3)); m.leaves(x, y, z, .07, ('leafA', 'leafC', 'leafB'), .8, 12, .05)
        bird(m, *spot(FR + .2, 58, high + .1), 2.0); bird(m, *spot(FR + .2, 61, high + .1), .6); m.rod(spot(FR + thick + .05, 112, .9), spot(FR + thick + .05, 115, .9), .046, None, 'gwRain', 7)
        for x in (-.95, .1, 1.2): m.box(x - .2, y0 - .32, .012, x + .22, y0 - .1, .014, 'gwWet')
        for x, k, c in ((-.45, 1.3, 'clay'), (-.28, 1.1, 'samian'), (.68, 1.35, 'clay'), (1.35, 1.2, 'samian'), (1.5, 1.0, 'clay')): m.jar(x, y0 - .24, .012, k, c)
        m.box(2.12, -1.3, 0, 2.42, -.1, .2, 'gwLimeD'); m.box(2.16, -1.26, .2, 2.38, -.14, .204, 'gwWater'); m.box(2.1, -1.32, .16, 2.14, -.08, .22, 'gwLime'); m.box(2.4, -1.32, .16, 2.44, -.08, .22, 'gwLime') # lower, for animals
        behind_fountains(m); old_river(m, True); old_river(m, False)
    # Behind: the bare back with its buttresses, the tank in which the sand sinks, and lead pipes.
    for a in (46, 66, 114, 134): ark(m, FR + thick, FR + thick + .18, 0, 1.7, 'gwBrickD', a - 3, a + 3, 1); ark(m, FR + thick, FR + thick + .2, 1.7, 1.76, 'gwLimeD', a - 3.4, a + 3.4, 1)
    if f == 5 or f == 3: m.box(-.42, 1.62, 0, .42, 1.97, 1.72, 'aqA'); m.box(-.46, 1.6, 1.72, .46, 1.98, 1.78, 'gwLimeD'); m.box(-.3, 1.66, 1.78, .3, 1.94, 1.784, 'gwWater' if done else 'gwLimeD')
    if done:
        for s in (-1, 1): m.rod((s * .42, 1.75, .9), (s * .8, 1.66, .9), .035, None, 'gwLead', 7); Q = [spot(FR + thick + .05, 90 + s * a, .9) for a in (18, 26, 34, 42)]; [m.rod(a, b, .035, None, 'gwLead', 7) for a, b in zip([(s * .8, 1.66, .9)] + Q, Q)]
        for _ in range(22): a, z = m.r.uniform(A0 + 2, A1 - 2), m.r.random() ** 2 * .8; ark(m, FR + thick, FR + thick + .012, z, z + m.r.uniform(.03, .07), 'gwMoss', a, a + m.r.uniform(.6, 1.6), 1, 'to')
    if f == 3:
        ark(m, FR - .3, FR - .2, top + .4, top + .44, 'gwPlankL', 52, 84); ark(m, FR - .2, FR - .08, top + .4, top + .43, 'gwPlank', 52, 84)
        for a in (52, 60, 68, 76, 84): m.rod(spot(FR - .34, a), spot(FR - .34, a, high + .2), .022, None, 'pole', 6); m.rod(spot(FR - .36, a, top + .39), spot(FR + .05, a, top + .39), .016, None, 'pole', 5)
        for z in (top + .39, top + .72, .8): Q = [spot(FR - .35, a, z) for a in (50, 60, 68, 76, 86)]; [m.rod(a, b, .014, None, 'pole', 5) for a, b in zip(Q, Q[1:])]
        ladder(m, spot(FR - .95, 72, .1), spot(FR - .4, 71, top + .55)); bricks(m, -.9, -.4, 4, 3, 5, 'brick'); m.rod((.35, -.7, .18), (1.05, -.35, .18), .078, .07, 'gwYellowM', 14); [m.rod((.35 + .3 * i, -.85 + .15 * i, .1), (.5 + .3 * i, -.45 + .15 * i, .1), .03, None, 'gwPlankD', 6) for i in range(3)]
        lime_pit(m, 1.45, -.75); logs(m, -1.7, -1.8, 1.0, 6, 'x', 'gwPlankL', .035); basket(m.at(0, 0, .1), -.2, -.75, 'lime2'); m.at(); [m.rod((-.35 + .22 * i, -1.7, .06), (-.35 + .22 * i, -1.52, .06), .045, None, 'gwLead', 8) for i in range(4)]

# ---------- the light at the end of the mole ----------
def sea_tile(m, f, v): # two tiles of open water, to stand them in
    m.r.seed(8 + v); m.add([(-1.01, -1.01, 0), (1.01, -1.01, 0), (1.01, 1.01, 0), (-1.01, 1.01, 0)], [(0, 1, 2, 3)], 'gwSea')
    for i in range(15): x, y, w = m.r.uniform(-.9, .9), m.r.uniform(-.9, .9), m.r.uniform(.06, .16); m.add([(x - w, y - w, .002), (x + .02, y - .02, .002), (x + w, y + w, .002), (x - .02, y + .02, .002)], [(0, 1, 2, 3)], 'gwSeaD' if i % 3 else 'gwWater')
MOLE = .5 # how high the road on the mole lies above the water
def riprap(m, places): # rough blocks at the foot, wet and green where the water comes
    for x, y in places:
        k = m.r.uniform(.11, .2); m.turn(x, y, -.02, [(k, 0), (k * 1.05, k * .5), (k * .7, k * 1.0), (k * .3, k * 1.1)], 'gwWeed', 6); m.turn(x, y, k * .45, [(k * 1.02, 0), (k * .75, k * .55), (k * .3, k * .68)], m.r.choice(('gwLimeD', 'gwRain', 'tufaD')), 6); m.cyl(x, y, .001, .004, k * 1.45, None, 'gwFoam', 9)
def mole(m, f, v): # two tiles of it, along y. The sea runs through below, so that the harbour does not fill with sand
    m.r.seed(9 + v); x0, x1 = -.78, .78; S = (x0, -1, x1, 1)
    for side in 'lr': vaulted(m, S, side, 1, .42, .02, MOLE - .1, 'gwLimeD', -.3, 0, 0, 2, 12, ('gwLime', 'gwLimeD'), .1); m.on(S, side, 0, .56, .0, .13, -.01, .006, 'gwWeed'); m.on(S, side, 1.44, 2, .0, .13, -.01, .006, 'gwWeed'); m.on(S, side, .58, 1.42, 0, .002, -1.4, 0, 'gwSeaD')
    m.box(x0 + .3, -1, .3, x1 - .3, 1, MOLE - .1, 'gwLimeD'); m.box(x0 - .04, -1, MOLE - .1, x1 + .04, 1, MOLE, 'gwLimeL'); m.box(x0 + .16, -1, MOLE, x1 - .16, 1, MOLE + .004, 'gwPave'); [m.on(S, s, u, u + .4, MOLE - .008, MOLE + .003, -.12, .05, 'gwWorn') for s, u in (('r', .3), ('l', 1.2))]
    riprap(m, [(x1 + .14, -.86 + .1 * i) for i in (0, 2, 16, 18)] + [(x0 - .14, -.9 + .12 * i) for i in (0, 14)])
    for y in (-.7, .55): m.cyl(x1 - .08, y, MOLE, MOLE + .17, .05, .042, 'gwLimeD', 9); m.cyl(x1 - .08, y, MOLE + .15, MOLE + .19, .06, None, 'gwLime', 9)
    if v == 1: detail.coil(m, .5, .1, MOLE + .01, .13); m.jar(-.55, -.4, MOLE, 1.2, 'clay'); m.jar(-.42, -.5, MOLE, 1.1, 'clay'); m.box(-.62, .2, MOLE, -.36, .6, MOLE + .2, 'gwPlankD')
L1, L2, L3 = (.98, 1.62), (.72, 1.2), (.46, .82) # half the breadth and the height of the three floors
def band(m, a, z, z1, wall, course=.4): # brick between rows of stone, plaster where the wind does not bite
    A = (-a, -a, a, a); slab(m, A, z, z1, wall); n = max(1, round((z1 - z) / course))
    for i in range(n): h = z + (z1 - z) * i / n; slab(m, grow(A, .008), h, h + .06, 'gwLimeD')
    slab(m, grow(A, .06), z1 - .1, z1 - .05, 'gwLimeL'); slab(m, grow(A, .1), z1 - .05, z1, 'gwLime')
def light_window(m, a, side, z, w=.16, h=.26, warm=False): R_ = (-a, -a, a, a); m.on(R_, side, a - w / 2 - .035, a + w / 2 + .035, z - .04, z + h + .04, 0, .014, 'gwLimeL'); m.on(R_, side, a - w / 2, a + w / 2, z, z + h, .006, .02, 'gwEmber' if warm else 'gwDark')
def lighthouse(m, f, v):
    m.r.seed(8); z = MOLE; H = (-1.62, -1.62, 1.62, 1.62); done = f == 5
    slab(m, H, -.05, z - .1, 'gwLimeD'); [m.on(H, s, 0, 3.24, 0, .14, -.01, .006, 'gwWeed') for s in 'frbl']; slab(m, grow(H, .05), z - .1, z, 'gwLimeL'); slab(m, grow(H, -.12), z, z + .004, 'gwPave')
    for s in 'frbl': [m.on(H, s, u - .004, u + .004, .1, z - .1, 0, .004, 'gwRain') for u in (.4, .95, 1.6, 2.2, 2.8)]
    riprap(m, [(m.r.uniform(-1.75, 1.75), s * 1.78) for s in (-1, 1) for _ in range(9)] + [(s * 1.78, m.r.uniform(-1.75, 1.75)) for s in (-1, 1) for _ in range(9)])
    a, h = L1; slab(m, (-a - .1, -a - .1, a + .1, a + .1), z, z + .16, 'gwLime')
    for x, y in ((1.45, -1.45), (1.45, .2), (-1.45, -1.45)): m.cyl(x, y, z, z + .2, .06, .05, 'gwLimeD', 9); m.cyl(x, y, z + .18, z + .23, .075, None, 'gwLime', 9)
    if not done: # the first floor stands, the second grows, and each stone comes by boat
        band(m, a, z + .16, z + h, 'gwBrick'); [light_window(m, a, s, z + .9) for s in 'frbl']; b = L2[0]; t = z + h; import sites
        m.at(0, 0, t); [sites.rough_wall(m, *A, q, 'gwBrick', .14, .18) for A, q in (((-b, -b, b, -b + .16), .3), ((-b, b - .16, b, b), .78), ((-b, -b + .16, -b + .16, b - .16), .62), ((b - .16, -b + .16, b, b - .16), .46))]; m.box(-b + .16, -b + .16, 0, b - .16, b - .16, .03, 'gwPlank'); m.at()
        R_ = (-a, -a, a, a); scaffold(m, R_, [z + .95, t + .05, t + .75], t + 1.1, .16, .52, 'fr', skip=(('f', 0),), braces=False); ladder(m, (-.5, -a - .5, z), (-.5, -a - .14, z + 1.1)); ladder(m, (a + .15, .5, z + .95), (a + .15, .15, t + .25))
        m.on(R_, 'f', a - .15, a + .15, z, z + .62, 0, .03, 'gwDark'); peak = (.2, -1.5, t + 1.62); [m.rod(q, peak, .038, .028, 'wood', 7) for q in ((-.3, -.3, t + .1), (.6, -.3, t + .1))]; m.rod(peak, (-.1, .75, t + .7), .009, None, 'ropeD', 4); m.rod(peak, (*peak[:2], z + 1.25), .008, None, 'ropeD', 4); m.box(peak[0] - .16, peak[1] - .12, z + 1.0, peak[0] + .16, peak[1] + .12, z + 1.24, 'gwLimeL')
        blocks(m.at(0, 0, z), .75, -1.5, (3, 2), 'tufa', (.24, .2, .15)); bricks(m, -1.5, -1.1, 3, 5, 5, 'brick'); lime_pit(m, -1.2, -1.42, .13, .1); logs(m, 1.2, .5, .9, 6, 'y', 'gwPlankL', .032); m.at(); return
    band(m, a, z + .16, z + h, 'gwOchre'); t1 = z + h; b, h2 = L2; band(m, b, t1, t1 + h2, 'gwStucco'); t2 = t1 + h2; c, h3 = L3; band(m, c, t2, t2 + h3, 'gwBrick'); t3 = t2 + h3
    A = (-a, -a, a, a)
    for s in 'frbl':
        for _ in range(9): u, w, q, p = m.r.uniform(.05, 1.6), m.r.uniform(.12, .4), m.r.uniform(.18, .75), m.r.uniform(.08, .25); m.on(A, s, u, min(1.92, u + w), z + q, z + q + p, .0, .007 + .001 * _, 'gwBrick') # the salt takes the plaster off
        for _ in range(7): u, w = m.r.uniform(0, 1.6), m.r.uniform(.15, .35); m.on(A, s, u, min(1.95, u + w), z + .16, z + .2 + m.r.uniform(.02, .12), .0, .017 + .001 * _, 'gwSalt')
        for u in (.5, 1.46): m.on(A, s, u - .1, u + .1, z + 1.0, z + 1.28, 0, .014, 'gwLimeL'); m.on(A, s, u - .065, u + .065, z + 1.03, z + 1.25, .008, .02, 'gwDark')
        light_window(m, b, s, t1 + .52); light_window(m, c, s, t2 + .3, .13, .2, True)
    slab(m, (-a, -a, a, a), t1, t1 + .004, 'gwPave')
    for A_, q in ((( -a, -a, a, a), t1), ((-b, -b, b, b), t2)): # a low wall round each roof
        g = .07; e = A_[2]; [slab(m, B, q, q + .14, 'gwLime') for B in ((-e, -e, e, -e + g), (-e, e - g, e, e), (-e, -e + g, -e + g, e - g), (e - g, -e + g, e, e - g))]
    m.on(A, 'f', a - .2, a + .2, z, z + .78, 0, .03, 'gwLimeL'); m.on(A, 'f', a - .15, a + .15, z, z + .7, .02, .04, 'gwPlankD'); m.box(-.3, -a - .3, z, .3, -a, z + .08, 'gwLimeL')
    # On top: an iron basket with the fire, and four posts with a small roof of bronze against rain.
    slab(m, (-c - .08, -c - .08, c + .08, c + .08), t3, t3 + .05, 'gwLimeL'); m.cyl(0, 0, t3 + .05, t3 + .16, .2, .24, 'gwLimeD', 12); m.turn(0, 0, t3 + .16, [(.16, 0), (.24, .1), (.23, .13)], 'godIron' if 'godIron' in S else 'iron', 12); [m.rod((.1 * math.cos(q), .1 * math.sin(q), t3 + .24), (-.12 * math.cos(q), -.12 * math.sin(q), t3 + .34), .028, None, 'bark', 6) for q in (.3, 1.4, 2.6)]; [flame(m, .08 * math.cos(q), .08 * math.sin(q), t3 + .28, k) for q, k in ((.5, 2.4), (2.6, 2.0), (4.4, 2.7))]
    # A beam with a rope lifts the wood, because the stairs are narrow.
    m.rod((b - .1, .3, t2 + .22), (b + .72, .3, t2 + .34), .03, None, 'gwPlankD', 6); m.rod((b - .1, .3, t2 + .02), (b - .1, .3, t2 + .4), .03, None, 'gwPlankD', 6); m.rod((b + .68, .3, t2 + .33), (b + .68, .3, z + 1.3), .007, None, 'ropeD', 4); [m.rod((b + .68 - .05 + .05 * (i % 3), .14, z + 1.1 + .05 * (i // 3)), (b + .68 - .05 + .05 * (i % 3), .46, z + 1.1 + .05 * (i // 3)), .026, None, 'bark', 6) for i in range(6)]
    for s in 'fr': [m.on((-c, -c, c, c), s, u, u + w, t3 - .02 - h, t3, 0, .006 + .001 * i, 'soot') for i, (u, w, h) in enumerate(((.12, .1, .16), (.3, .16, .26), (.52, .1, .14), (.7, .12, .2)))]
    gull_(m, -b + .1, -b + .04, t2 + .14, .5); gull_(m, a - .05, -a + .3, t1 + .14, 1.4); gull_(m, 1.45, .2, z + .23, 2.2); gull_(m, -.6, -1.55, z + .004, .2)
    [m.turn(1.2 + .24 * (i % 2), -.95 + .22 * i, z, [(.09, 0), (.11, .06), (.1, .13), (.05, .16)], 'cane', 9) for i in range(3)]
    # The keeper lives at its foot: a lean-to, wood for the night, nets and his washing.
    m.at(0, 0, z); m.box(-1.5, -.5, 0, -a, .75, .62, 'gwStucco'); m.box(-1.51, -.51, 0, -a, .76, .12, 'gwFired'); keep = m.firing if hasattr(m, 'firing') else None; m.firing = 'GwHall'; m.slope((-1.58, .82, .6), (-1.58, -.57, .6), (-a, -.57, .88), (-a, .82, .88)); m.firing = keep
    m.box(-1.515, -.05, 0, -1.5, .2, .46, 'gwPlankD'); logs(m, a + .08, -.75, .62, 11, 'y', 'bark', .04); logs(m, .35, a + .12, .7, 9, 'x', 'bark', .04)
    for x, y in ((-1.42, -1.42), (-.62, -1.42)): m.rod((x, y, 0), (x, y, .74), .02, None, 'gwPlankD', 6)
    m.rod((-1.42, -1.42, .7), (-.62, -1.42, .7), .01, None, 'ropeD', 4); [m.add([(-1.36 + .1 * i, -1.42, .7), (-1.27 + .1 * i, -1.42, .7), (-1.26 + .1 * i, -1.44, .3 + .05 * (i % 2)), (-1.37 + .1 * i, -1.44, .34)], [(0, 1, 2, 3)], 'gwNetB') for i in range(7) if i % 3]; detail.coil(m, 1.15, -1.2, .01, .14); m.jar(1.0, -1.45, 0, 1.1); m.at()
S.update({'gwNetB': ('#7f7a5f', '#6e6a52', 14, ''), 'godIron': ('#565b62', '#42464d', 9, '')})


# ---------- the great sundial: a needle from Egypt, and its shade on a floor with lines ----------
S.update({
    'gwGranite': ('#b8836a', '#a37059', 16, ''), 'gwGraniteD': ('#8f6350', '#7f5646', 16, ''), 'gwFloorA': ('#ddd0b0', '#d5c7a5', 2.5, ''), 'gwFloorB': ('#d2c4a2', '#cabb98', 2.5, ''), 'gwLine': ('#8a6a38', '#785a2f', 9, ''), 'gwLineOld': ('#b5a584', '#ab9b7a', 9, ''),
})
NEEDLE, NW, NT = 4.7, .2, .125 # its height, and half its breadth below and above
def needle(m, at, L=NEEDLE): # at(x, y, h) puts a point of the stone into the world, so that it can lie or lean
    tip = L - .32; V = [at(x * NW, y * NW, 0) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [at(x * NT, y * NT, tip) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [at(0, 0, L)]
    m.add(V, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], 'gwGranite')
    for s in range(4): # one row of old signs down each side. Nobody here can read them
        c, k = math.cos(s * math.pi / 2), math.sin(s * math.pi / 2)
        def cut(u, h, w, t): f = lambda q: NW + (NT - NW) * q / tip + .002; P = [(u - w, h), (u + w, h), (u + w, h + t), (u - w, h + t)]; m.add([at(a * c + f(b) * k, a * k - f(b) * c, b) for a, b in P], [(0, 1, 2, 3)], 'gwGraniteD')
        for i in range(17): h = .3 + i * .235; q = (i * 5 + s * 3) % 5; cut(0, h, .055 - .001 * i, .035); q in (0, 3) and cut(-.03, h + .07, .015, .07); q in (1, 3) and cut(.03, h + .07, .015, .07); q in (2, 4) and cut(0, h + .08, .02, .06); q == 4 and cut(.04, h + .1, .014, .03)
        for u in (-.092, .092): m.add([at(a * c + f * k, a * k - f * c, b) for a, b, f in ((u - .004, .15, NW - .002 + .004), (u + .004, .15, NW + .002), (u * .68 + .004, tip - .1, NT + .004), (u * .68 - .004, tip - .1, NT + .004))], [(0, 1, 2, 3)], 'gwGraniteD')
NY = -2.05 # where it stands: its shade at noon runs along the middle line
def dial_floor(m, lines=True):
    m.add([(-2.98, -2.98, 0), (2.98, -2.98, 0), (2.98, 2.98, 0), (-2.98, 2.98, 0)], [(0, 1, 2, 3)], 'gwTurf'); m.r.seed(5); tufts(m, -2.9, -2.9, 2.9, 2.9, 90, 0, lambda x, y: abs(x) > 2.55 or y < -2.75 or y > 2.72)
    n = 9
    for i in range(n): # slabs, some newer than others
        for j in range(10): x0, y0 = -2.5 + 5.0 * i / n, -2.7 + 5.35 * j / 10; m.box(x0, y0, 0, x0 + 5.0 / n - .008, y0 + .527, .02 + .002 * ((i * 3 + j) % 2), 'gwFloorA' if (i * 7 + j * 5) % 4 else 'gwFloorB')
    m.box(-2.56, -2.76, 0, 2.56, 2.71, .012, 'gwRiser')
    if not lines: return
    z = .0235; to = lambda q, a: (q * math.sin(a) * .74, NY + q * math.cos(a)); line = lambda p, q, w, mt: (lambda d: m.add([(p[0] - d[1] * w, p[1] + d[0] * w, z), (p[0] + d[1] * w, p[1] - d[0] * w, z), (q[0] + d[1] * w, q[1] - d[0] * w, z), (q[0] - d[1] * w, q[1] + d[0] * w, z)], [(0, 1, 2, 3)], mt))(((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q)))
    curve = lambda k, a: k / max(.2, math.cos(a)) ** (.75 + .5 * (k - 2.6) / 2) # the end of the shade in one month, hour by hour
    hours = [math.radians(a) for a in (-46, -35, -24, -12, 0, 12, 24, 35, 46)]; months = (1.35, 1.7, 2.2, 2.85, 3.5, 4.1); inside = lambda p: abs(p[0]) < 2.46 and p[1] < 2.62
    for a in hours:
        P = [to(curve(k, a), a) for k in (months[0], months[-1])]; [line(p, q, .026 if a == 0 else .013, 'gwLine') for p, q in zip(P, P[1:]) if inside(p) and inside(q)]
    for k in months:
        A = [-.803 + 1.606 * i / 26 for i in range(27)]; P = [to(curve(k, a), a) for a in A]; [line(p, q, .013, 'gwLine') for p, q in zip(P, P[1:]) if inside(p) and inside(q)]
    for i in range(24): p = to(1.35 + .115 * i, 0); m.box(p[0] + .05, p[1] - .006, .022, p[0] + (.16 if i % 4 == 0 else .1), p[1] + .006, z, 'gwLine') # days, along the line of noon
    for p, q in (((-.16, .2), (-.18, 2.5)),): line(p, q, .01, 'gwLineOld') # the ground sank, and after thirty years the line was cut again beside the old one
    for a, k in ((-.36, 4.38), (.36, 4.38), (-.12, 4.38), (.12, 4.38)): x, y = to(k / math.cos(a), a); [m.box(x - .11 + .05 * i, y - .03, .022, x - .085 + .05 * i, y + .03 - .02 * (i % 2), z, 'gwLine') for i in range(4)] if y < 2.6 else None
def dial_base(m):
    m.box(-.62, NY - .55, 0, .62, NY + .55, .14, 'gwLimeL'); m.box(-.5, NY - .44, .14, .5, NY + .44, .28, 'gwLime'); m.box(-.3, NY - .3, .28, .3, NY + .3, .74, 'gwGraniteD'); m.box(-.34, NY - .34, .7, .34, NY + .34, .78, 'gwGranite'); m.on((-.3, NY - .3, .3, NY + .3), 'f', .08, .52, .38, .62, 0, .01, 'gwBronzeG'); m.on((-.3, NY - .3, .3, NY + .3), 'r', .08, .52, .38, .62, 0, .01, 'gwBronzeG'); [m.on((-.3, NY - .3, .3, NY + .3), s, .13, .47 - .06 * (j % 2), .57 - .05 * j, .58 - .05 * j, .01, .013, 'gwBronzeL') for s in 'fr' for j in range(4)]
def great_sundial(m, f, v):
    dial_floor(m, f == 5); dial_base(m); m.r.seed(4)
    if f == 5:
        needle(m, lambda x, y, h: (x, NY + y, .78 + h)); c_ = (0, NY, .78 + NEEDLE); m.rod((0, NY + .09, c_[2] + .06), (0, NY - .06, c_[2] + .08), .025, .045, 'dark', 8); m.ball(0, NY - .09, c_[2] + .13, .035, 'dark', 1, 8); m.rod((0, NY - .12, c_[2] + .13), (0, NY - .19, c_[2] + .115), .012, .004, 'dark', 5); m.rod((0, NY + .08, c_[2] + .06), (0, NY + .2, c_[2] + .02), .028, .012, 'dark', 6)
        for j, (x, y) in enumerate(((1.75, -1.7), (1.75, -1.45), (1.62, -1.2), (1.88, -1.2), (1.75, -.95))): [m.box(x + a, y + b, .0235, x + c, y + d, .0245, 'gwWhite') for a, b, c, d in ((-.12, -.12, .12, -.105), (-.12, .105, .12, .12), (-.12, -.12, -.105, .12), (.105, -.12, .12, .12))]
        m.ball(1.8, -1.42, .03, .02, 'gwFired', .6, 6); crack(m, [(-2.2, -.9), (-1.8, -.75), (-1.45, -.9), (-1.1, -.8)], .0238); clamp(m, -1.8, -.78, .024, False); clamp(m, -1.4, -.88, .024, False); m.r.seed(6); [m.add([(x - .015, y, .024), (x + .015, y, .024), (x + m.r.uniform(-.03, .03), y, .1)], [(0, 1, 2)], 'gwTurfD') for x, y in ((-2.5 + 5 / 9 * (i % 9), -2.7 + .535 * (i * 7 % 10) + .1) for i in range(20))]; dog_asleep(m, 2.35, .4, .024, 1.7)
        for x, y in ((2.76, -1.6), (2.76, .4), (-2.76, 1.6), (-2.76, -.8)): m.box(x - .1, y - .32, .14, x + .1, y + .32, .18, 'gwLimeL'); [m.box(x - .07, y + q - .05, 0, x + .07, y + q + .05, .14, 'gwLimeD') for q in (-.24, .24)]
        return
    # The day it goes up: the foot turns on the block, the head hangs in the ropes of two frames, and thirty people pull.
    t = math.radians(41); foot = Vector((0, NY + .1, .82)); ax = Vector((0, math.cos(t), math.sin(t))); up = Vector((0, -math.sin(t), math.cos(t))); at = lambda x, y, h: tuple(foot + ax * h + up * (y * -1 + .02) + Vector((x, 0, 0))); needle(m, at)
    for h in (.9, 1.7, 2.5, 3.3): # wood keeps the ropes off the stone
        w = NW + (NT - NW) * h / 4.4 + .02; Q = [at(x * w, y * w, h) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [m.rod(a, b, .03, None, 'ropeD', 6) for a, b in zip(Q, Q[1:] + Q[:1])]; [m.rod(at(x * w, y * w, h - .3), at(x * w, y * w, h + .3), .022, None, 'gwPlank', 5) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    head = at(0, 0, 3.3); ramp = [(-.45, NY + .5, .05), (.45, NY + .5, .05)]
    for i in range(7): y = NY + .75 + .42 * i; z = max(.05, foot.z + (y - foot.y) * math.tan(t) - .3); [m.rod((s * .34, y, 0), (s * .2, y, z), .036, None, 'gwPlankD', 6) for s in (-1, 1)]; m.rod((-.3, y, z), (.3, y, z), .04, None, 'gwPlank', 6); i % 2 and m.rod((-.34, y, .1), (.2, y, z - .1), .022, None, 'gwPlank', 5)
    peak = (0, NY - .35, 4.75)
    for s in (-1, 1): m.rod((s * 1.25, NY - .5, 0), (peak[0] + s * .05, *peak[1:]), .06, .042, 'wood', 8); m.rod((s * .82, NY - .45, 1.6), (0, NY - .42, 1.6), .035, None, 'gwPlankD', 6); m.rod((s * .5, NY - .4, 2.85), (0, NY - .4, 2.85), .03, None, 'gwPlankD', 6)
    m.box(-.12, NY - .5, 4.5, .12, NY - .2, 4.68, 'gwPlankD')
    for s in (-.05, .05): m.rod((s, NY - .3, 4.55), head, .011, None, 'ropeD', 4)
    for x in (-1.6, -.55, .55, 1.6): m.rod(peak, (x * 1.55, -2.92, .32), .009, None, 'ropeD', 4)
    for x, y in ((-2.2, -2.2), (2.2, -2.2)): # two drums that people turn
        m.cyl(x, y, .02, .5, .12, .1, 'gwPlankD', 10); [m.rod((x - .42 * math.cos(q), y - .42 * math.sin(q), .42), (x + .42 * math.cos(q), y + .42 * math.sin(q), .42), .024, None, 'gwPlankL', 6) for q in (.3, 1.87)]; m.box(x - .24, y - .24, .02, x + .24, y + .24, .08, 'gwPlank'); m.rod((x, y, .25), peak, .009, None, 'ropeD', 4)
    logs(m, -2.3, 1.2, 1.3, 9, 'x', 'gwPlankL', .05); logs(m, 1.2, 2.0, 1.1, 7, 'x', 'bark', .05); detail.coil(m, 1.5, .6, .03, .2); detail.coil(m, 1.95, .75, .03, .16); m.box(-1.9, -.3, .02, -1.2, .1, .3, 'gwPlankD'); blocks(m, 1.5, -.7, (3, 2), 'tufa', (.26, .2, .15))

# ---------- the round tomb of one family, with its garden ----------
TR, DRUM = 1.72, .92 # the ring of stone
def round_tomb(m, f, v):
    m.r.seed(8); done = f == 5; m.add([(-2.48, -2.48, 0), (2.48, -2.48, 0), (2.48, 2.48, 0), (-2.48, 2.48, 0)], [(0, 1, 2, 3)], 'gwTurf'); hoops = lambda r0, r1, z0, z1, mt, n=64, a0=0, a1=360, faces='tio': ark(m, r0, r1, z0, z1, mt, a0, a1, n, faces, (0, 0))
    m.box(-.34, -2.48, 0, .34, -1.7, .014, 'gwPave'); hoops(TR, TR + .3, 0, .013, 'gwSandD'); inner = 0 if done else TR - .34
    if done: m.cyl(0, 0, 0, DRUM - .02, TR, None, 'gwLime', 72)
    else: hoops(inner, TR, 0, DRUM - .02, 'gwLime')
    hoops(TR - .1, TR + .06, 0, .16, 'gwLimeD'); hoops(TR - .1, TR + .035, .16, .2, 'gwLimeL'); hoops(TR - .3, TR + .1, DRUM, DRUM + .1, 'gwLimeL'); hoops(TR - .3, TR + .05, DRUM - .04, DRUM, 'gwLime')
    for i in range(36): a = i * 10; [ark(m, TR, TR + .004, z0, z1, 'gwLimeD', a + q, a + q + .45, 1, 'o', (0, 0)) for z0, z1, q in ((.2, .44, 0), (.44, .68, 5))]
    for z in (.44, .68): hoops(TR, TR + .004, z - .005, z + .005, 'gwLimeD', 72, faces='o')
    if done:
        hoops(TR, TR + .012, DRUM - .2, DRUM - .05, 'gwGroundR', 72, faces='to')
        for i in range(30): # leaves and the heads of oxen round the top, painted long ago
            a = i * 12 + 4; t = math.radians(a); r = TR + .02; P = lambda q, z: (r * math.cos(t + q), r * math.sin(t + q), z)
            if 262 < a < 278: continue
            if i % 3 == 0: m.ball(*P(0, DRUM - .11), .04, 'gwLimeL', 1.2, 7); [m.rod(P(q * .02, DRUM - .09), P(q * .04, DRUM - .05), .011, .005, 'gwLimeL', 4) for q in (-1, 1)]
            else: [m.ball(*P(-.06 + .03 * j, DRUM - .1 - .03 * math.sin(math.pi * j / 4)), .021, ('gwLeaf', 'gwStraw', 'gwLeaf')[j % 3], .9, 5) for j in range(5)]
        for _ in range(26): a = m.r.uniform(0, 360); z = .2 + m.r.random() ** 2 * .3; ark(m, TR, TR + .009 + .0004 * _, z, z + m.r.uniform(.03, .09), 'gwMoss', a, a + m.r.uniform(1.5, 5), 2, 'to', (0, 0))
        # The hill: grass that nobody cuts in May, with dark trees in a ring and one on top.
        prof = [(TR - .28, DRUM + .08), (TR - .45, DRUM + .24), (TR - .8, DRUM + .52), (TR - 1.15, DRUM + .72), (TR - 1.45, DRUM + .8), (.01, DRUM + .82)]; m.turn(0, 0, 0, prof, 'gwTurf', 40); high = lambda r: next(z0 + (z1 - z0) * (r0 - r) / (r0 - r1) for (r0, z0), (r1, z1) in zip(prof, prof[1:]) if r1 <= r <= r0)
        for _ in range(150): a, r = m.r.uniform(0, 6.28), math.sqrt(m.r.random()) * (TR - .32); r = max(.05, r); x, y = r * math.cos(a), r * math.sin(a); m.add([(x - .012, y, high(r)), (x + .012, y, high(r)), (x + m.r.uniform(-.03, .03), y, high(r) + .08)], [(0, 1, 2)], m.r.choice(('gwTurfD', 'gwTurfL', 'gwTurfL')))
        for i in range(9): r = .3 + .12 * i; t = -1.15 - .05 * i; x, y = r * math.cos(t), r * math.sin(t); m.ball(x, y, high(r) - .012, .075, 'gwSandD', .25, 7) # the way that children take, down on their backs
        for i in range(8):
            a = math.radians(22.5 + 45 * i); r = 1.12; x, y = r * math.cos(a), r * math.sin(a); k = (.95, 1.1, .85, 1.0, .9, 1.12, .55, 1.0)[i]; own = kit.Model(20 + i); own.cypress(0, 0, .82 * k, .12); [m.add([(x + p, y + q, high(r) - .03 + h) for p, q, h in V], F, mt) for mt, (V, F) in own.p.items()]
        own = kit.Model(31); own.cypress(0, 0, 1.15, .15); [m.add([(p, q, DRUM + .8 + h) for p, q, h in V], F, mt) for mt, (V, F) in own.p.items()]
    else: # walls like the spokes of a wheel hold the hill; the rooms between them fill with earth, basket by basket
        for i in range(8): t = math.radians(45 * i + 22.5); c, k = math.cos(t), math.sin(t); r0, r1 = .5, TR - .33; w = .07; m.prism([(r0 * c + k * w, r0 * k - c * w), (r1 * c + k * w, r1 * k - c * w), (r1 * c - k * w, r1 * k + c * w), (r0 * c - k * w, r0 * k + c * w)], 0, DRUM - .02 + (.18 if i % 3 == 0 else 0), 'gwBrick')
        hoops(.36, .52, 0, 1.32, 'gwBrick', 24); m.cyl(0, 0, .0, .5, .37, None, 'gwDark', 18)
        for i, h in enumerate((.86, .9, .62, .3, .12, .06, .34, .7)):
            a0, a1 = 45 * i + 22.5 + 45 * 0, 45 * i + 67.5; ark(m, .5, TR - .33, 0, h, 'gwEarth' if i % 2 else 'gwEarthD', a0, a1, 7, 't', (0, 0)); t = math.radians(a0 + 22); x, y = 1.0 * math.cos(t), 1.0 * math.sin(t); m.at(0, 0, h - .02); heap(m, x, y, .27, .2, 'gwEarthL' if i % 2 else 'gwEarth'); m.at()
        m.rod((TR - .15, -.2, DRUM + .1), (.45, -.1, 1.34), .05, None, 'gwPlankL', 4); m.box(-.12, -TR - 1.0 + .3, .0, .12, -TR + .2, .03, 'gwPlank'); ladder(m, (.75, -2.2, 0), (.6, -1.62, 1.1), .06)
        heap(m, 1.75, -1.85, .42, .34, 'gwEarth'); heap(m, 1.35, -2.15, .25, .18, 'gwEarthL'); spade(m, 1.4, -1.75, .1); [basket(m, x, y, 'soil', 1.1) for x, y in ((.95, -2.1), (1.05, -2.3), (-.5, -2.0))]; blocks(m, -2.2, -2.0, (4, 3, 2), 'tufa', (.26, .2, .15)); bricks(m, -2.3, 1.7, 5, 3, 5, 'brick'); stones(m, 2.1, 1.9, .24, 14); lime_pit(m, -1.55, -2.25)
        for i in range(3): m.rod((2.05, -.6 + .5 * i, .13), (2.3, -.6 + .5 * i, .13), .12, None, 'gwLimeL', 12)
    # The door, and the names beside it: those of the family, and below them those whom it set free.
    D = (-.62, -TR - .12, .62, -TR + .4); slab(m, D, 0, DRUM + .06, 'gwLime'); slab(m, grow(D, .05), DRUM + .06, DRUM + .13, 'gwLimeL')
    if done: m.add([(-.68, D[1] - .04, DRUM + .13), (.68, D[1] - .04, DRUM + .13), (0, D[1] - .04, DRUM + .38), (-.68, D[3], DRUM + .13), (.68, D[3], DRUM + .13), (0, D[3], DRUM + .38)], [(0, 1, 2), (4, 3, 5)], 'gwGroundR'); m.add([(s * .72, y, DRUM + .125) for y in (D[1] - .08, D[3]) for s in (-1, 1)] + [(0, y, DRUM + .4) for y in (D[1] - .08, D[3])], [(0, 4, 5, 2), (1, 3, 5, 4)], 'tileB'); [m.rod((s * .72, D[1] - .08, DRUM + .13), (0, D[1] - .08, DRUM + .41), .03, None, 'gwLimeL', 7) for s in (-1, 1)]; m.on(D, 'f', .44, .8, 0, .68, 0, .03, 'gwLimeL')
    m.on(D, 'f', .48, .76, 0, .63, .0, .04, 'gwBronzeG' if done else 'gwDark'); done and m.on(D, 'f', .615, .625, 0, .63, .04, .046, 'gwBronzeD')
    if done:
        for u in (.22, 1.02): m.on(D, 'f', u - .15, u + .15, .24, .76, 0, .02, 'gwMarble'); [m.on(D, 'f', u - .11, u + .11 - .05 * (j % 3), .7 - .062 * j, .714 - .062 * j, .02, .024, 'gwGroundR') for j in range(7)]
        m.jar(-.42, -TR - .22, .014, .9, 'samian'); m.ball(-.28, -TR - .22, .04, .05, 'bread', .6, 8); m.box(.34, -TR - .2, .014, .44, -TR - .13, .1, 'gwLimeD'); flame(m, .39, -TR - .165, .1, .8); [m.turn(x, y, 0, [(.1, 0), (.07, .05), (.02, .08)], 'gwLoose', 8) for x, y in ((2.12, -.4), (2.2, -.1), (2.05, .15))]; bird(m, .3, -TR - .1, DRUM + .42, .8)
        # The garden: a low wall, beds, and a table with couches of stone for the meal of the twenty-first of February.
        E = 2.42; gap = .42
        for a, b in (((-E, -E), (-gap, -E)), ((gap, -E), (E, -E)), ((E, -E + .04), (E, E)), ((-E, -E + .04), (-E, E)), ((-E + .04, E), (E - .04, E))): m.box(min(a[0], b[0]) - .035, min(a[1], b[1]) - .035, 0, max(a[0], b[0]) + .035, max(a[1], b[1]) + .035, .2, 'gwLimeD'); m.box(min(a[0], b[0]) - .05, min(a[1], b[1]) - .05, .2, max(a[0], b[0]) + .05, max(a[1], b[1]) + .05, .235, 'tileB')
        for s in (-1, 1): m.box(s * gap - .06, -E - .06, 0, s * gap + .06, -E + .06, .36, 'gwLime'); m.ball(s * gap, -E, .42, .065, 'gwLimeL', 1, 10)
        x, y = 1.78, -1.72; m.box(x - .42, y + .2, 0, x + .42, y + .42, .2, 'gwLimeD'); m.box(x + .24, y - .36, 0, x + .46, y + .2, .2, 'gwLimeD'); m.box(x - .44, y + .18, .2, x + .48, y + .44, .225, 'gwLimeL'); m.box(x + .22, y - .38, .2, x + .48, y + .18, .225, 'gwLimeL'); m.box(x - .2, y - .16, 0, x + .06, y + .06, .19, 'gwLimeD'); m.cyl(x - .07, y - .05, .19, .22, .2, None, 'gwLimeL', 14); m.ball(x - .1, y - .02, .245, .05, 'bread', .6, 8); m.jar(x + .02, y - .1, .22, .7, 'samian')
        for x, y in ((-1.8, -1.85), (-2.1, -1.35), (-1.35, -2.15), (2.05, 1.95), (-2.0, 2.0)): m.leaves(x, y, .15, .17, ('leafB', 'leafA', 'leafC'), .8, 50, .035); on_ball(m, x, y, .16, .17, .8, 9, .026, ('roseA', 'roseL', 'whiteF'))
        for x, y in ((1.95, 1.4), (-1.5, 2.15)): m.leaves(x, y, .12, .13, ('cypress', 'leafB', 'leafA'), .9, 34, .03)
    tufts(m, -2.4, -2.4, 2.4, 2.4, 90, 0, lambda x, y: math.hypot(x, y) > TR + .32 and abs(x) > .4)

# ---------- the forum with its long hall ----------
BX0, BX1, BY0, BY1 = -2.92, -.66, -4.2, 4.2 # the hall; its open side looks to the square (+x)
def forum(m, f, v):
    m.r.seed(8); done = f == 5; m.firing = 'GwHouse'; import home_depth; home_depth.prepare(m, 'domus', 0); m.firing = 'GwHouse'; m.box(-2.98, -4.48, 0, 2.98, 4.48, .012, 'gwRiser')
    n, k = 9, 20 # the square: broad slabs, a little hollow where all walk
    for i in range(6):
        for j in range(15):
            if done or (i * 5 + j * 3) % 7 or j > 9: x0, y0 = -.6 + 3.54 * i / 6, -4.44 + 8.88 * j / 15; m.box(x0, y0, 0, x0 + .582, y0 + .584, .02 + .002 * ((i + j) % 2), 'gwFloorA' if (i * 3 + j * 7) % 5 else 'gwFloorB')
    x0, x1, y0, y1 = BX0, BX1, BY0, BY1; mid = -1.5; z = .16; slab(m, (x0, y0, x1 + .16, y1), 0, z - .06, 'gwLime'); slab(m, (x0, y0, x1 + .04, y1), z - .06, z, 'gwLimeL')
    front, aisle, high, eave = x1 - .1, 1.2, 1.98, 1.26 # columns to the square, the low walk behind them, and the tall room with its windows
    C = [y0 + .14 + (y1 - y0 - .28) * i / 11 for i in range(12)]
    for i, y in enumerate(C):
        h = aisle if done or i < 9 else (.62 if i == 9 else 0)
        if h == aisle: m.cyl(front, y, z, z + .06, .12, None, 'gwLimeL', 12); m.cyl(front, y, z + .06, h - .08, .085, .07, 'gwStucco', 12); m.cyl(front, y, z + .06, z + .36, .088, None, 'gwFired', 12); m.box(front - .11, y - .11, h - .08, front + .11, y + .11, h, 'gwLimeL')
        elif h: m.cyl(front, y, z, h, .085, .08, 'tufaL', 12)
    wall = 'gwStucco' if done else 'gwBrick'
    m.box(x0, y0, z, x0 + .12, y1, high, wall); [m.box(x0 + .12, a, z, mid, a + .12, high, wall) for a in (y0, y1 - .12)]; [m.box(mid, a, z, x1 - .02, a + .12, aisle, wall) for a in (y0, y1 - .12)]
    for i in range(9): y = y0 + .3 + (y1 - y0 - .6) * i / 8; m.box(mid - .09, y - .09, z, mid + .09, y + .09, eave + .16, 'gwYellowM' if done else 'gwBrick')
    m.box(mid - .08, y0, eave + .14, mid + .08, y1, eave + .28, 'gwCream' if done else 'gwBeam')
    m.box(x0 + .12, y0 + .12, z, x1 - .1, y1 - .12, z + .01, 'gwPave'); m.box(x0 + .125, y0 + .13, z, x0 + .14, y1 - .13, .72, 'gwFired')
    if done:
        W_ = 10; L = y1 - y0
        m.box(front - .08, y0, aisle, front + .08, y1, aisle + .1, 'gwBeam'); m.box(front + .08, y0, aisle + .02, front + .085, y1, aisle + .08, 'gwCream')
        for i in range(W_): # one row of windows over the low roof
            a = y0 + .2 + (L - .4) * i / W_; b = a + (L - .4) / W_; m.box(mid - .06, a, eave + .28, mid + .06, a + .12, high, wall); m.box(mid - .03, a + .12, eave + .3, mid + .02, b, high - .06, 'gwDark'); [m.box(mid + .02, a + .12 + (b - a - .12) * q - .012, eave + .3, mid + .035, a + .12 + (b - a - .12) * q + .012, high - .06, 'gwPlank') for q in (.25, .5, .75)]; m.box(mid + .02, a + .12, eave + .44, mid + .035, b, eave + .465, 'gwPlank')
        m.box(mid - .06, y0, high - .06, mid + .06, y1, high, wall); [m.box(mid - .06, q, eave + .28, mid + .06, q + .2, high, wall) for q in (y0, y1 - .2)]
        m.slope((front + .26, y0 - .12, aisle + .06), (front + .26, y1 + .12, aisle + .06), (mid + .05, y1 + .12, eave + .33), (mid + .05, y0 - .12, eave + .33))
        c = (x0 + mid) / 2; t = high + .5; m.slope((mid + .24, y0 - .2, high - .02), (mid + .24, y1 + .2, high - .02), (c, y1 + .2, t), (c, y0 - .2, t)); m.slope((x0 - .06, y1 + .2, high - .0), (x0 - .06, y0 - .2, high - .0), (c, y0 - .2, t), (c, y1 + .2, t)); m.ridge((c, y0 - .2, t + .02), (c, y1 + .2, t + .02))
        for y in (y0 + .01, y1 - .01): m.add([(x0, y, high), (mid, y, high), (c, y, t - .05)], [(0, 1, 2)], 'gwStucco'); m.ball(c, y, high + .2, .1, 'gwDark', 1, 12)
        for s, y in (('f', y0), ('b', y1)):
            R_ = (x0, y0, x1, y1); m.on(R_, s, 0, 2.2, z, .52, 0, .012, 'gwFired') if s == 'f' else m.on(R_, s, .06, 2.26, z, .52, 0, .012, 'gwFired')
            for u in (.42, 1.0) if s == 'f' else (1.26, 1.84): light = m.on(R_, s, u - .14, u + .14, .85, 1.5, 0, .012, 'gwDark'); [m.on(R_, s, u + q - .01, u + q + .01, .85, 1.5, .012, .02, 'gwPlank') for q in (-.05, .05)]
        [m.on((x0, y0, x1, y1), 'l', u - .16, u + .16, 1.1, 1.6, 0, .012, 'gwDark') for u in [.6 + .9 * i for i in range(9)]]; [m.on((x0, y0, x1, y1), 'l', u - .05, u + .05, z, high, 0, .05, 'gwStucco') for u in [.12 + .905 * i for i in range(10)]]; m.on((x0, y0, x1, y1), 'l', 0, L, z, .5, 0, .012, 'gwFired')
        for i, h in ((2, 'gwWhite'), (6, 'gwFired')): m.box(front + .02, C[i] + .1, .75, front + .03, C[i + 1] - .1, .98, h)
        # On the square: a low place to speak from, the measures of the town in stone, one plane tree, and benches.
        m.box(.35, 3.05, .02, 2.05, 3.95, .32, 'gwLime'); m.box(.3, 3.0, .32, 2.1, 4.0, .38, 'gwLimeL'); [m.box(2.1 + .12 * i, 3.3, .02, 2.22 + .12 * i, 3.7, .28 - .09 * i, 'gwLimeL') for i in range(3)]; [m.box(.45 + .4 * i, 3.03, .1, .72 + .4 * i, 3.05, .27, ('gwGroundR', 'gwLeafD', 'gwGroundR', 'gwLeafD')[i]) for i in range(4)]
        m.box(1.0, 1.35, .02, 1.12, 1.75, .36, 'gwLimeD'); m.box(1.78, 1.35, .02, 1.9, 1.75, .36, 'gwLimeD'); m.box(.92, 1.28, .36, 1.98, 1.82, .44, 'gwLimeL'); [m.cyl(1.05 + .2 * i, 1.55, .438, .4425, (.05, .062, .075, .088, .05)[i], None, 'gwDark', 14) for i in range(5)]
        x, y = 1.9, -1.5; m.cyl(x, y, .02, .2, .42, None, 'gwLimeD', 18); m.cyl(x, y, .2, .24, .46, None, 'gwLimeL', 18); m.cyl(x, y, .24, .246, .32, None, 'soil', 16); top = (x + .04, y, 1.05); m.rod((x, y, .2), top, .085, .06, 'bark', 9)
        for i in range(15): a, q = i * 2.4, .1 + .5 * math.sqrt(i / 15); p = (x + q * math.cos(a), y + q * math.sin(a), 1.72 - q * .75 + .1 * (i % 3)); i % 2 and m.rod(top, p, .034, .012, 'bark', 6); m.leaves(*p, .27 - .03 * (i % 3), ('leafB', 'leafA', 'leafC') if i % 3 else ('cypress', 'leafB', 'leafA'), .72, 60, .055)
        for x, y in ((2.7, .6), (2.7, 2.2)): m.box(x - .1, y - .35, .16, x + .1, y + .35, .2, 'gwLimeL'); [m.box(x - .07, y + q - .05, .02, x + .07, y + q + .05, .16, 'gwLimeD') for q in (-.26, .26)]
        game_board(m, .25, -.55, .0225, .14); game_board(m, 2.45, 2.55, .0225, .11); clamp(m, .95, .55, .0225); clamp(m, 1.02, .75, .0225, False); crack(m, [(.98, .3), (.95, .55), (1.03, .75), (.99, .98)], .0224); [bird(m, x, y, .022, q) for x, y, q in ((1.5, -2.35, .3), (1.72, -2.5, 2.0), (1.35, -2.6, 4.0), (2.2, -2.2, 1.0))]; dog_asleep(m, 2.35, -1.05, .022, 2.2); strokes(m, face((-.66, BY0, front + .031, BY1), 'r'), C[2] + .16 - BY0, .92, .42, 3, 'gwHair', .055)
        mended_tiles(m, (front + .26, y0 - .12, aisle + .06), (front + .26, y1 + .12, aisle + .06), (mid + .05, y1 + .12, eave + .33), (mid + .05, y0 - .12, eave + .33), 5.6, 6.4, .12, .42)
        behind_forum(m)
        for i in range(9): m.box(2.88, -4.3 + 1.05 * i, 0, 2.97, -4.21 + 1.05 * i, .24, 'gwLimeD') # no cart comes in
        for i in range(5): m.box(-.3 + .7 * i, -4.46, 0, -.21 + .7 * i, -4.37, .24, 'gwLimeD')
        return
    # Beams: half of the roof is open, and one long beam hangs over the square.
    c = (x0 + mid) / 2; t = high + .5; L = y1 - y0; [m.box(mid - .06, y0 + .2 + (L - .4) * i / 10, eave + .28, mid + .06, y0 + .34 + (L - .4) * i / 10, high, 'gwBrick') for i in range(11)]; m.box(mid - .07, y0, high, mid + .07, y1, high + .08, 'gwPlankL'); m.box(x0 - .02, y0, high, x0 + .14, y1, high + .08, 'gwPlankL'); m.box(front - .07, y0, aisle, front + .07, C[8] + .1, aisle + .1, 'gwPlankL')
    for i in range(12):
        y = y0 + .1 + (L - .2) * i / 11
        if i < 9: m.rod((x0, y, high + .08), (mid, y, high + .08), .035, None, 'gwPlank', 6); [m.rod((q, y, high + .08), (c, y, t + .06), .035, None, 'gwPlankL', 6) for q in (x0 - .05, mid + .2)]; m.rod((c, y, high + .08), (c, y, t), .026, None, 'gwPlank', 5)
        i < 8 and m.rod((front + .22, y, aisle + .08), (mid, y, eave + .36), .03, None, 'gwPlankL', 6)
    m.rod((c, y0 - .1, t + .08), (c, y0 + .1 + (L - .2) * 8 / 11, t + .08), .036, None, 'gwPlank', 6)
    for q in (.25, .5, .75): m.rod((c + (mid + .2 - c) * q, y0 - .1, t + .08 + (high + .02 - t) * q), (c + (mid + .2 - c) * q, y0 + L * .72, t + .08 + (high + .02 - t) * q), .018, None, 'gwPlankL', 5)
    keep = m.firing; m.firing = 'GwHouse'; m.slope((mid + .24, y0 - .2, high + .06), (mid + .24, y0 + 2.7, high + .06), (c + .3, y0 + 2.2, t - .15), (c + .3, y0 - .2, t - .15)); m.slope((front + .26, y0 - .12, aisle + .1), (front + .26, y0 + 3.4, aisle + .1), (mid + .1, y0 + 2.9, eave + .35), (mid + .1, y0 - .12, eave + .35)); m.firing = keep
    crane(m, 1.35, 1.7, (-.15, 1.9, 3.0), .5, 'gwPlankL', .8, ((2.6, .9), (2.6, 2.6))); m.rod((-.2, .6, 2.2), (-.1, 3.2, 2.2), .06, None, 'gwPlankL', 8); [m.rod((-.15, q, 2.24), (-.15, 1.9, 2.75), .007, None, 'ropeD', 4) for q in (1.1, 2.7)]
    logs(m, .2, -3.9, 2.6, 7, 'y', 'gwPlankL', .06); tiles(m, 1.6, -2.4, 9); tiles(m, 1.6, -2.7, 9); tiles(m, 2.1, -2.55, 8); bricks(m, 2.1, .2, 4, 6, 6, 'brick'); trestle(m, 1.2, -.9, .9); lime_pit(m, 2.2, 3.4, .22, .16); blocks(m, .8, 3.6, (4, 3), 'tufa', (.26, .2, .15)); [m.box(.5 + .16 * i, -.3, .02, .62 + .16 * i, .22, .06, 'gwFloorA') for i in range(4)]

# ---------- the library ----------
LB = (-1.72, -.72, 1.95, 1.82); LZ, LH = .22, 2.32 # the room for the books, its floor and its height
def library(m, f, v): # the tall windows look to the east: books want the light of the morning
    m.r.seed(8); done = f == 5; import home_depth; home_depth.prepare(m, 'domus', 0); m.firing = 'GwHall'; m.box(-2.46, -1.96, 0, 2.46, 1.96, .012, 'gwPave' if done else 'siteE'); x0, y0, x1, y1 = LB; w = .16; mt = 'gwBrick'; t = LZ + LH
    slab(m, grow(LB, .08), 0, LZ - .05, 'gwLimeD'); slab(m, grow(LB, .11), LZ - .05, LZ, 'gwLimeL')
    if done: slab(m, (x0, y0, x1 - .5, y1), LZ, t, mt); m.box(x1 - .5, y0, LZ, x1, y0 + w, t, mt); m.box(x1 - .5, y1 - w, LZ, x1, y1, t, mt)
    else: m.box(x0, y0, LZ, x1, y0 + w, t, mt); m.box(x0, y1 - w, LZ, x1, y1, t, mt); m.box(x0, y0 + w, LZ, x0 + w, y1 - w, t, mt); m.box(x0 + w, y0 + w, LZ, x1 - w, y1 - w, LZ + .01, 'gwPlankL')
    # The east wall: four tall openings with round heads, lattice of wood, and behind it the cupboards.
    W_ = y1 - y0; E = (x0, y0, x1, y1)
    for i in range(4): u = W_ * i / 4; vaulted(m, E, 'r', u + W_ / 8, .235, LZ + 1.42, t, mt, -w, 0, u, u + W_ / 4, 10, ('tileA', 'tileC'), .07, LZ); m.on(E, 'r', u + W_ / 8 - .235, u + W_ / 8 + .235, LZ, LZ + .36, -w, 0, mt); m.on(E, 'r', u + W_ / 8 - .28, u + W_ / 8 + .28, LZ + .34, LZ + .39, -.06, .04, 'gwLimeL')
    if done:
        m.box(x1 - .52, y0 + w, LZ, x1 - .5, y1 - w, t - .1, 'gwStucco'); m.box(x1 - .5, y0 + w, LZ, x1 - w, y1 - w, LZ + .02, 'gwPlankD')
        for i in range(4): # rolls lie in their holes; a lamp burns in one window until the reader is tired
            c = y0 + W_ * (i + .5) / 4; m.box(x1 - .5, c - .25, LZ + .3, x1 - .2, c + .25, LZ + 1.64, 'gwPlank')
            for a in range(3):
                for b in range(5): m.box(x1 - .2, c - .215 + .15 * a, LZ + .41 + .235 * b, x1 - .195, c - .085 + .15 * a, LZ + .6 + .235 * b, 'gwDark'); (a * 2 + b * 3 + i) % 7 and m.box(x1 - .195, c - .205 + .15 * a, LZ + .42 + .235 * b, x1 - .165, c - .1 + .15 * a, LZ + .53 + .235 * b + .03 * ((a + b) % 2), ('gwWhite', 'gwCream', 'gwStraw')[(a + b * 2) % 3])
            m.box(x1 - .05, c - .01, LZ + .39, x1 - .03, c + .01, LZ + 1.62, 'gwPlankL'); m.box(x1 - .05, c - .235, LZ + 1.4, x1 - .03, c + .235, LZ + 1.43, 'gwPlankL')
        c = y0 + W_ * 1.5 / 4; m.ball(x1 - .1, c + .12, LZ + .42, .05, 'gwStraw', .8, 8); flame(m, x1 - .1, c + .12, LZ + .44, 1.5)
    # Flat brick piers, an old line of plaster, and small vents: otherwise it is plain.
    for s in 'fbl':
        L = x1 - x0 if s in 'fb' else W_; k = round(L / .62)
        for i in range(k + 1): u = min(L - .06, max(.06, L * i / k)); m.on(E, s, u - .06, u + .06, LZ, t - .1, 0, .04, 'gwBrickD')
        done and [m.on(E, s, L * (i + .5) / k - .06, L * (i + .5) / k + .06, t - .5, t - .34, 0, .01, 'gwDark') for i in range(k)]; m.on(E, s, 0, L, LZ + 1.22, LZ + 1.28, 0, .05, 'gwLimeL')
    if done:
        for i in range(3): slab(m, grow(LB, .03 + .035 * i), t - .02 + .035 * i, t + .015 + .035 * i, 'gwLimeL' if i != 1 else 'tileA')
        m.hip(*LB, t + .1, .46, .16)
    # The way in: a small porch of wood, a door that stands open, and two notices on what is read tonight.
    d = 1.28; m.on(E, 'f', d - .3, d + .3, LZ, LZ + 1.02, 0, .05, 'gwLimeL'); m.on(E, 'f', d - .22, d + .22, LZ, LZ + .94, .03, .055, 'gwDark'); done and [m.on(E, 'f', d + q - .025, d + q + .025, LZ, LZ + .94, .05, .24, 'gwLeafD') for q in (-.21, .21)]; done and m.on(E, 'f', d - .12, d + .12, LZ, LZ + .4, .055, .058, 'roomR')
    P0, P1 = x0 + .62, x0 + 1.94; yf = y0 - .66
    m.box(P0, yf, 0, P1, y0 - .1, LZ - .04, 'gwLimeD'); m.box(P0 - .03, yf - .03, LZ - .04, P1 + .03, y0 - .1, LZ, 'gwLimeL'); [m.box(P0 + .3, yf - .03 - .1 * (i + 1), 0, P1 - .3, yf - .03 - .1 * i, LZ - .07 * (i + 1), 'gwLimeL') for i in range(2)]
    for x in (P0 + .08, P1 - .08): m.cyl(x, yf + .08, LZ, LZ + .05, .08, None, 'gwLimeL', 10); m.cyl(x, yf + .08, LZ + .05, LZ + 1.12, .055, .046, 'gwPlankD', 10); m.box(x - .07, yf + .01, LZ + 1.12, x + .07, yf + .15, LZ + 1.16, 'gwPlank')
    m.box(P0, yf + .03, LZ + 1.16, P1, yf + .13, LZ + 1.25, 'gwPlankD'); [m.box(x - .04, yf + .05, LZ + 1.16, x + .04, y0, LZ + 1.24, 'gwPlankD') for x in (P0 + .08, P1 - .08)]
    if done:
        m.slope((P0 - .08, yf - .06, LZ + 1.24), (P1 + .08, yf - .06, LZ + 1.24), (P1 + .08, y0, LZ + 1.5), (P0 - .08, y0, LZ + 1.5))
        for u in (.42, 2.15): m.on(E, 'f', u - .15, u + .15, LZ + .6, LZ + 1.02, .03, .05, 'gwWhite'); m.on(E, 'f', u - .15, u + .15, LZ + .98, LZ + 1.03, .03, .06, 'gwPlankD'); [m.on(E, 'f', u - .11, u + .11 - .05 * (j % 2), LZ + .9 - .07 * j, LZ + .915 - .07 * j, .05, .053, 'gwFired' if j == 0 else 'gwHair') for j in range(5)]
        # The back is the wall on which the children of the street learn to write: whitewash, strokes, a cloth against the sun, and three low benches.
        P = face(E, 'b'); m.on(E, 'b', .62, 3.05, LZ + .1, LZ + 1.16, 0, .045, 'gwWhite'); m.on(E, 'b', .57, 3.1, LZ + .02, LZ + .1, 0, .055, 'gwGroundR'); m.on(E, 'b', .57, 3.1, LZ + 1.16, LZ + 1.2, 0, .055, 'gwGroundR'); W2 = lambda u, z, d=0: P(u, z, .046 + d); strokes(m, W2, .75, LZ + .98, 1.0, 5, 'gwHair', .13, 2); strokes(m, W2, 1.95, LZ + .98, .5, 3, 'gwWine', .13, 5); strokes(m, W2, 2.05, LZ + .5, .85, 3, 'gwGreyM', .11, 1)
        n = 9
        for i in range(n): a, b = .5 + 2.7 * i / n, .5 + 2.7 * (i + 1) / n; V = [P(a, LZ + 1.62, .05), P(b, LZ + 1.62, .05), P(b, LZ + 1.42, .62), P(a, LZ + 1.42, .62)]; m.add(V, [(0, 1, 2, 3)], 'gwSail' if i % 2 else 'gwGroundB')
        [m.rod(P(u, 0, .6), P(u, LZ + 1.42, .6), .018, None, 'gwPlankD', 6) for u in (.52, 3.18)]
        for i, d in enumerate((.3,)): [m.box(x1 - u - .55, y1 + d - .02, .1, x1 - u, y1 + d + .06 - .02, .14, 'gwPlank') or [m.box(x1 - u - q, y1 + d - .02, 0, x1 - u - q + .05, y1 + d + .03, .1, 'gwPlankD') for q in (.5, .1)] for u in (.75, 1.55, 2.35)]
        m.box(x0 + .1, y1 + .1, LZ - .2, x0 + .3, y1 + .22, .3, 'gwPlankD')
        # In front: a fig tree that is older than the house, a bench round a corner, and a stone with a line of shade.
        x, y = 1.55, -1.42; m.cyl(x, y, 0, .02, .34, None, 'soil', 14); top = (x + .08, y + .02, .72); m.rod((x, y, 0), top, .08, .055, 'bark', 8); m.rod((x + .02, y, .3), (x - .22, y - .1, .75), .045, .025, 'bark', 7)
        for i in range(10): a, q = i * 2.4, .1 + .36 * math.sqrt(i / 10); p = (x + q * math.cos(a), y + q * math.sin(a), 1.1 - q * .6 + .08 * (i % 3)); m.leaves(*p, .23 - .02 * (i % 3), ('leafA', 'leafC', 'leafB'), .75, 34, .075)
        m.box(-2.3, -1.5, .15, -1.3, -1.28, .2, 'gwPlank'); [m.box(q, -1.46, 0, q + .08, -1.32, .15, 'gwLimeD') for q in (-2.2, -1.48)]; m.box(-2.32, -1.28, .15, -2.1, -.4, .2, 'gwPlank'); m.box(-2.28, -.56, 0, -2.14, -.48, .15, 'gwLimeD')
        m.box(.42, -1.62, 0, .62, -1.42, .5, 'gwLimeD'); m.box(.38, -1.66, .5, .66, -1.38, .56, 'gwLimeL'); m.add([(.52, -1.5, .56), (.52, -1.42, .56), (.52, -1.5, .7)], [(0, 1, 2)], 'gwBronze')
        for x, y in ((-2.2, 1.5), (-2.2, .6), (2.25, -.95)): m.turn(x, y, 0, [(.08, 0), (.13, .08), (.14, .18), (.16, .2)], 'terra', 11); m.leaves(x, y, .34, .15, ('oliveB', 'oliveA', 'oliveL'), 1, 40, .035)
        return
    # The roof is not there yet: one sees the cupboards for the rolls, and the men who hang the doors.
    zf = LZ + .01
    for i in range(5): a = x0 + .3 + .66 * i; m.box(a, y1 - w - .16, zf, a + .52, y1 - w, zf + 1.35, 'gwPlankD'); [m.box(a + .04 + .115 * q, y1 - w - .17, zf + .08 + .24 * h, a + .13 + .115 * q, y1 - w - .16, zf + .27 + .24 * h, 'gwDark' if (q + h + i) % 4 else 'gwCream') for q in range(4) for h in range(5)]
    for i in range(2): b = y0 + .5 + .95 * i; m.box(x0 + w, b, zf, x0 + w + .16, b + .6, zf + 1.35, 'gwPlankD'); [m.box(x0 + w + .16, b + .05 + .13 * q, zf + .08 + .24 * h, x0 + w + .17, b + .15 + .13 * q, zf + .27 + .24 * h, 'gwDark') for q in range(4) for h in range(5)]
    m.box(x0 + w, y1 - w - .005, zf + 1.4, x1 - w, y1 - w, t - .05, 'gwStucco'); m.box(x0 + w, y0 + w, zf + 1.4, x0 + w + .005, y1 - w, t - .05, 'gwStucco')
    m.box(-.2, .25, zf + .28, 1.1, .7, zf + .33, 'gwPlankL'); [m.box(q, r_, zf, q + .06, r_ + .06, zf + .28, 'gwPlankD') for q in (-.15, .98) for r_ in (.3, .6)]; [m.rod((-.05 + .13 * i, .35, zf + .35), (-.05 + .13 * i, .62, zf + .35), .025, None, 'gwWhite' if i % 2 else 'gwCream', 7) for i in range(6)]
    for i in range(7): x = x0 + .3 + (x1 - x0 - .6) * i / 6; i in (0, 1, 5, 6) and (m.rod((x, y0 - .1, t + .05), (x, y1 + .1, t + .05), .045, None, 'gwPlankL', 6), i in (0, 1) and [m.rod((x, q, t + .06), (x, (y0 + y1) / 2, t + .52), .036, None, 'gwPlank', 6) for q in (y0 - .06, y1 + .06)])
    scaffold(m, LB, [1.3, t - .1], t + .3, .16, .62, 'lb', braces=False); ladder(m, (-1.35, -1.5, 0), (-1.35, -.85, t + .15), .06); tiles(m, .2, -1.55, 9); tiles(m, .2, -1.8, 9); logs(m, 1.0, -1.7, 1.2, 7, 'x', 'gwPlankL', .04); basket(m, 2.2, -1.0, 'lime2', 1.1); bricks(m, 2.12, .2, 2, 5, 5, 'brick')

S.update({'gwTar': ('#4c3a2e', '#3f3027', 9, ''), 'gwHull': ('#8a5f3c', '#785133', 11, ''), 'gwStrake': ('#b98f4a', '#a67f40', 9, '')})
def obelisk_ship(m, f, v): # too long for any quay of ours: she lies off, low in the water, with one stone on board
    m.r.seed(8); n = 34; L = 3.25
    def half(t): return 1.02 * max(.02, 1 - abs(t) ** 3.2) ** .62 # t from -1, the bow, to 1
    def sheer(t): return .52 + .62 * abs(t) ** 3.4 * (1.15 if t > 0 else .95)
    P = lambda t, s, k: (s * half(t) * (.8 + .2 * k), t * L * (1 + .035 * k * abs(t)), sheer(t) * k)
    T = [-1 + 2 * i / n for i in range(n + 1)]; rows = ((0, .3, 'gwTar'), (.3, .52, 'gwTar'), (.52, .72, 'gwHull'), (.72, .8, 'gwStrake'), (.8, 1.0, 'gwHull'))
    for a, b in zip(T, T[1:]):
        for s in (-1, 1): [m.add([P(a, s, k0), P(b, s, k0), P(b, s, k1), P(a, s, k1)], [(0, 1, 2, 3)], mt) for k0, k1, mt in rows]; m.rod(P(a, s, 1), P(b, s, 1), .035, None, 'gwPlankD', 5)
        d = lambda t: sheer(t) * .62 + .02; m.add([(-half(a) * .92, a * L, d(a)), (half(a) * .92, a * L, d(a)), (half(b) * .92, b * L, d(b)), (-half(b) * .92, b * L, d(b))], [(0, 1, 2, 3)], 'gwPlankL' if round((a + 1) * n / 2) % 2 else 'gwPlank')
    for a, b in zip(T[2:-2], T[3:-2]): [m.add([(s * half(a) * .84, a * L, .003), (s * half(b) * .84, b * L, .003), (s * (half(b) * .84 + .09), b * L, .003), (s * (half(a) * .84 + .09), a * L, .003)], [(0, 1, 2, 3)], 'gwFoam') for s in (-1, 1)]
    q = [P(1, 0, 1), (0, L * 1.12, 1.5), (0, L * 1.1, 1.78), (0, L * 1.0, 1.9)]; [m.rod(a, b, r0, r1, 'gwHull', 8) for a, b, r0, r1 in zip(q, q[1:], (.12, .08, .055), (.08, .055, .03))]; m.rod(P(-1, 0, 1), (0, -L * 1.13, 1.42), .11, .05, 'gwHull', 8)
    deck = .36
    for i in range(5): y = -1.95 + .95 * i; m.box(-.62, y - .07, deck, .62, y + .07, deck + .16, 'gwPlankD'); [m.box(x * .3 - .05, y - .09, deck + .16, x * .3 + .05, y + .09, deck + .32, 'gwPlank') for x in (-1, 1)]
    needle(m, lambda x, y, h: (x, 2.35 - h, deck + .16 + NW + y))
    for y in (-1.5, -.5, .5, 1.5): r = NW + .03; Q = [(x * r, y, deck + .16 + NW + h * r) for x, h in ((-1, -1), (-1, 1), (1, 1), (1, -1))]; [m.rod(a, b, .02, None, 'ropeD', 5) for a, b in zip(Q, Q[1:])]; [m.rod((s * r, y, deck + .5), (s * .8, y + .15, deck + .05), .012, None, 'ropeD', 4) for s in (-1, 1)]
    for s in (-1, 1): m.rod((s * .42, .35, deck), (s * .04, .35, 3.3), .05, .036, 'gwPlankD', 7); m.rod((s * .92, 2.5, .95), (s * 1.12, 3.05, .0), .035, .03, 'gwPlankD', 6); m.box(s * 1.13 - .02, 2.95, -.0, s * 1.13 + .02, 3.25, .3, 'gwPlank')
    m.rod((-1.15, .3, 2.95), (1.15, .4, 2.95), .036, None, 'gwPlank', 7); m.rod((-1.05, .3, 2.88), (-.4, .33, 2.84), .05, .1, 'gwSailD', 10); m.rod((-.4, .33, 2.84), (.4, .37, 2.84), .1, None, 'gwSail', 10); m.rod((.4, .37, 2.84), (1.05, .4, 2.88), .1, .05, 'gwSailD', 10); [m.rod((-.9 + .3 * i, .31 + .015 * i, 2.86), (-.87 + .3 * i, .31 + .015 * i, 2.86), .108 - .012 * abs(i - 3), None, 'ropeD', 10) for i in range(7)] # the sail is rolled up
    for y in (-3.1, 3.0): m.rod((0, .35, 3.25), (0, y, 1.0), .01, None, 'ropeD', 4)
    m.box(-.5, 2.35, deck, .5, 2.9, 1.0, 'gwHull'); m.box(-.56, 2.3, 1.0, .56, 2.95, 1.05, 'gwPlankL'); m.box(-.12, 2.34, deck, .12, 2.352, .85, 'gwDark'); detail.coil(m, 0, -2.5, .42, .16); [m.jar(x, -2.2, deck + .02, 1.2, 'clay') for x in (-.45, -.3, .4)]


# ================ how a work grows ================
# A work is a table of parts in the order of building. One load is one part. A part has one or more states, and each state is a
# picture that lies on all that stood before it. So the order of the table is the draw order, from every side of the map.
# What comes and goes (poles, boards, crane, heaps) lies in a layer of its own: beside the work, never in it. See plan 32.
# The finished faces are shared out over the parts, each face once, so the last part always gives the finished picture.
from dataclasses import dataclass
WHO = { # who does the work, and what one sees him do. All of these poses exist
    'surveyor': ('manE', 'haul'), 'digger': ('dig', 'digger'), 'carrier': ('mover', 'carrierA'), 'mason': ('hammer', 'mason'), 'carpenter': ('split', 'builder'), 'crane crew': ('haul', 'haul'), 'sculptor': ('prune', 'manC'),
    'rest': (), 'bronze caster': ('goldpour', 'goldstoke'), 'roofer': ('masonseal', 'builder'), 'painter': ('sweep', 'manC'), 'plasterer': ('goldscrape', 'pour'), 'gardener': ('dig', 'potman'),
}
# ---------- the kit: what stands beside a work while they build. One set for all works, laid at many places ----------
LIFT, BAY, CORD, PLANK = 1.1, .8, .6, 1.0 # a lift of poles, one bay of it, a cord between two pegs, one field of boards. Laid closer they overlap, as real ones do
def bay_(m, f, v): # f: 1 bare, 2 with a walking board, 3 with a brace, 4 only the last pole
    for x in (0,): m.rod((x, 0, 0), (x, 0, LIFT + .24), .019, .016, 'pole', 6)
    if f == 4: return
    for z in (LIFT - .02, LIFT + .18): m.rod((-.05, -.02, z), (BAY + .05, -.02, z), .013, None, 'pole', 5)
    if f == 2: m.box(-.02, .03, LIFT, BAY + .02, .09, LIFT + .016, 'woodL'); m.box(-.02, -.05, LIFT, BAY + .02, .02, LIFT + .016, 'woodN')
    if f == 3: m.rod((0, -.01, .05), (BAY, -.01, LIFT - .06), .012, None, 'pole', 5)
KIT = { # name: (drawing, size of its frame, stages)
    'bay': (bay_, 2, 4), 'cord': (lambda m, f, v: (m.rod((0, 0, 0), (0, 0, .25), .019, .015, 'woodN', 6), m.rod((0, 0, .19), (CORD, 0, .19), .008, None, 'white', 4)), 1, 1),
    'plank': (lambda m, f, v: boards(m, (0, 0), (PLANK, 0), 0, .69), 2, 1), 'ladder': (lambda m, f, v: ladder(m, (0, -.2, 0), (0, .2, 1.45)), 1, 1),
    'stone': (lambda m, f, v: blocks(m, -.45, -.1, (f + 1, f, f - 1)[:f], 'tufa', (.24, .19, .14)), 2, 3), 'marble': (lambda m, f, v: blocks(m, -.45, -.1, (f + 1, f, f - 1)[:f], 'marble', (.22, .17, .13)), 2, 3),
    'brick': (lambda m, f, v: bricks(m, -.28, -.12, 4, 3, 2 * f, 'brick'), 1, 3), 'wood': (lambda m, f, v: logs(m, -.6, -.12, 1.2, 3 * f, 'x', 'gwPlankL', .045), 2, 3), 'tiles': (lambda m, f, v: [tiles(m, -.45 + .46 * (i % 2), -.25 + .22 * (i // 2), 9) for i in range(2 * f)], 2, 3),
    'drums': (lambda m, f, v: [m.rod((-.85 + .34 * i, -.2, .13), (-.85 + .34 * i, .2, .13), .125, None, 'tufaL', 14) for i in range(2 * f)], 2, 3), 'sand': (lambda m, f, v: heap(m, 0, 0, .2 + .1 * f, .12 + .09 * f, 'gwSandD'), 1, 3),
    'clay': (lambda m, f, v: heap(m, 0, 0, .1 + .05 * f, .05 + .06 * f, 'gwClayD'), 1, 3), 'bars': (lambda m, f, v: [m.box(-.45 + .16 * i, -.07, .012, -.33 + .16 * i, .07, .07, 'gwBronzeL') for i in range(f * 2)], 1, 3),
    'cover': (lambda m, f, v: covered(m, -.55, -.3, .55, .3, .36), 2, 1), 'crane': (lambda m, f, v: crane(m, 0, 0, (-.8, 1.2, 3.1), .5, 'tufaL', 1.0, ((1.55, -.85), (-1.55, -.1))), 3, 1),
    'furnace': (lambda m, f, v: furnace(m, 0, 0), 1, 1), 'pit': (lambda m, f, v: (m.at(0, 1.2), pit(m, 0, -1.2, .19)) if f == 2 else pit_cold(m, 0, 0), 1, 2), 'straw': (lambda m, f, v: mats(m, [(0, -.1, .6, .1, 0)]), 1, 1), 'wisp': (lambda m, f, v: (m.turn(0, 0, -.05, [(.15, 0), (.15, .07), (.1, .1), (.01, .11)], 'gwMat', 9), m.ball(.02, -.03, .075, .045, 'stone', .7, 7)), 1, 1), # for a wall that bends
}
def kit_draw(name): # as a table of models wants it
    def draw(m, f, v): m.r.seed(3 + f); m.public = True; KIT[name][0](m, f, v); m.at()
    return draw
def kit_table(): # each piece in each of its four turns, for one draw. The packer keeps equal pictures once
    g = Growth('kit', 3)
    for piece, (_, size, stages) in KIT.items():
        for f in range(1, stages + 1):
            for t in range(4): g.lay(f'{piece}-{f}-{t}', 'f', '', (piece, f, 0, 0, 0, t))
    g.check = lambda: (0, 0); return g
def along(piece, p, q, side, z=0, step=BAY, off=0, stages=None, last=None): # pieces side by side from p to q. off: how far they stand out
    n = max(1, math.ceil(math.dist(p, q) / step - .02)); t = 'frbl'.index(side); ox, oy = SIDE[side][0] * off, SIDE[side][1] * off; P = lambda i: (round(p[0] + (q[0] - p[0]) * i / n + ox, 3), round(p[1] + (q[1] - p[1]) * i / n + oy, 3), round(z, 3))
    return [(piece, stages[i % len(stages)] if stages else 1, *P(i), t) for i in range(n)] + ([(piece, last, *P(n), t)] if last else [])
def ring(a, b): return {'f': ((-a, -b), (a, -b)), 'r': ((a, -b), (a, b)), 'b': ((a, b), (-a, b)), 'l': ((-a, b), (-a, -b))}
def edges(R): x0, y0, x1, y1 = R; return {'f': ((x0, y0), (x1, y0)), 'r': ((x1, y0), (x1, y1)), 'b': ((x1, y1), (x0, y1)), 'l': ((x0, y1), (x0, y0))}
@dataclass
class Part:
    id: str; stage: int; who: str; load: str; at: tuple; men: list; days: float; states: list; piece: str = ''; note: str = ''
class Growth:
    """parts: the table. geo: what each picture is made of. aside: for things beside the work, (their side of the plot, the last part that lies below them when that side is far)."""
    def __init__(s, name, size): s.name, s.size, s.parts, s.geo, s.aside, s.final, s.places = name, size, [], {}, {}, set(), {}; s.opens, s.shelter, s.layers, s.looks, s.points, s.race = [], [], {}, {}, [], None
    def draw(s, key, *draws, change=None, keep=None, planes=()): # a picture out of the drawing functions of this file
        m = kit.Model(5); m.r.seed(8); prepare_roofs(m)
        for d in draws: d(m); m.at()
        P = {}
        for mt, (V, F) in m.p.items():
            polys = [[tuple(V[i]) for i in f] for f in F]
            for axis, at in planes: polys = [q for p in polys for q in cut(p, axis, at)]
            polys = [p for p in polys if keep is None or keep(*(sum(v[k] for v in p) / len(p) for k in range(3)), mt)]
            if polys: into(P, change(mt) if change else mt, polys)
        s.geo[key] = P; return key
    def finish(s, draw, rule, planes=()): # the finished work, cut where the parts meet and shared out
        m = kit.Model(105); m.public = True; draw(m); own = {}
        for mt, (V, F) in m.p.items():
            polys = [[tuple(V[i]) for i in f] for f in F]
            for axis, at in planes: polys = [q for p in polys for q in cut(p, axis, at)]
            for p in polys: n = len(p); own.setdefault(rule(*(sum(v[i] for v in p) / n for i in range(3)), mt), []).append((mt, p))
        for key, faces in own.items():
            P = {}; [into(P, mt, [p]) for mt, p in faces]; s.geo[key] = P; s.final.add(key)
    def add(s, id, stage, who, load, at, states, men=None, days=2, piece='', note=''):
        x, y, z = at
        if men is None: men = [(x + .32, y - .42, z, 2), (x - .3, y - .5, z, 3)]
        s.parts.append(Part(id, stage, who, load, at, men, days, [(tuple(a), tuple(b)) for a, b in states], piece, note))
    def beside(s, key, side, below): s.aside[key] = (side, below); return key
    def lay(s, key, side, below, *items): # out of the kit: (piece, stage, x, y, z, quarter turns)
        s.places[key] = [tuple(i) for i in items]; P = {}
        for piece, f, x, y, z, t in items:
            m = kit.Model(5); kit_draw(piece)(m, f, 0); c, k = (1, 0, -1, 0)[t], (0, 1, 0, -1)[t]
            for mt, (V, F) in m.p.items(): into(P, mt, [[(x + V[i][0] * c - V[i][1] * k, y + V[i][0] * k + V[i][1] * c, z + V[i][2]) for i in q] for q in F])
        s.geo[key] = P; return s.beside(key, side, below)
    def open(s, since, until, *walls): s.opens.append((since, until, walls)) # walls that stand open from the end of one part to the beginning of another: (x0, y0, x1, y1, height)
    def rest(s): # what lies on it in frost, or when nothing comes: straw out of the kit, for as long as a wall is open
        out = []
        for since, until, walls in s.opens:
            L = []
            L += [('wisp', 1, round(w[0], 3), round(w[1], 3), round(w[2], 3), 0) for w in walls if len(w) == 3]
            for x0, y0, x1, y1, z in (w for w in walls if len(w) == 5): cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; L += along('straw', (x0, cy), (x1, cy), 'f', z, .6) if x1 - x0 >= y1 - y0 else along('straw', (cx, y0), (cx, y1), 'r', z, .6)
            out.append((since, until, L))
        return out
    def look(s, key, layer, takes, *draws): # the finished work in another moment: a race, open doors, guests
        for i, d in enumerate(draws): s.draw(f'look {key} {i}', d)
        s.looks[key] = dict(layer=layer, takes=list(takes), adds=[f'look {key} {i}' for i in range(len(draws))])
    def other(s, key, since, takes, *draws): # another answer of the player: laid on the finished work, from this part on
        s.look(key, None, takes, *draws); s.looks[key]['since'] = since
    def cords(s, a, b): [s.lay('cord ' + q, q, 'stakes', *along('cord', *e, q, step=CORD)) for q, e in ring(a, b).items()]
    def scaffold(s, i, q, e, below, z, off=.02): s.lay(f'poles {i} {q}', q, below, *along('bay', *e, q, z, BAY, off, ((3, 2, 2) if (i + 'frbl'.index(q)) % 2 else (3, 1, 1)), 4))
    def heaps(s, key, piece, x, y, z=0, side='f', below='stakes'): [s.lay(f'{key} {n}', side, below, (piece, n, x, y, z, 0)) for n in (3, 2, 1)]
    def check(s): # every finished face comes once and stays
        order = [p.stage for p in s.parts]; assert order == sorted(order) and set(order) == set(range(1, order[-1] + 1)), ('stages out of order', [(p.id, a, p.stage) for a, p in zip(order, s.parts[1:]) if p.stage not in (a, a + 1)])
        up = set()
        for p in s.parts:
            for adds, takes in p.states:
                assert not set(adds) & set(takes), ('comes and goes at once', p.id, set(adds) & set(takes)) # the game takes away first
                for k in adds: assert k in s.geo, (p.id, k); assert k not in up, ('twice', p.id, k); up.add(k)
                for k in takes: assert k in up, ('not there', p.id, k); up.discard(k)
        assert up == s.final, ('left or missing', up ^ s.final); assert all(b in {p.id for p in s.parts} for _, b in s.aside.values()); return len(s.parts), sum(len(p.states) for p in s.parts)
def into(P, mt, polys):
    V, F = P.setdefault(mt, ([], []))
    for p in polys: n = len(V); V.extend(p); F.append(tuple(range(n, n + len(p))))
def cut(p, axis, at): # one face, cut by a plane
    d = [v[axis] - at for v in p]
    if min(d) > -1e-4 or max(d) < 1e-4: return [p]
    A, B = [], []
    for i, v in enumerate(p):
        w, a, b = p[(i + 1) % len(p)], d[i], d[(i + 1) % len(p)]
        if a <= 0: A.append(v)
        if a >= 0: B.append(v)
        if a * b < 0: t = a / (a - b); q = tuple(v[k] + (w[k] - v[k]) * t for k in range(3)); A.append(q); B.append(q)
    return [q for q in (A, B) if len(q) > 2]
def prepare_roofs(m): import home_depth; m.firing = 'GwHouse'; home_depth.prepare(m, 'domus', 0); m.firing = 'GwHouse'; m.public = True
def box(*a): return lambda m: m.box(*a)
def mats(m, places): # straw against the frost, on every wall that is still open, and stones on it against the wind
    for x0, y0, x1, y1, z in places:
        m.box(x0 - .05, y0 - .05, z - .1, x1 + .05, y1 + .05, z + .035, 'gwMat'); n = max(1, round(max(x1 - x0, y1 - y0) / .45)); [m.ball(x0 + (x1 - x0) * (i + .5) / n, y0 + (y1 - y0) * (i + .5) / n, z + .06, .05, 'stone', .7, 7) for i in range(n)]
def covered(m, x0, y0, x1, y1, h): # a cloth over what lies ready, and the tools below it
    y = (y0 + y1) / 2; m.add([(x0, y0, 0), (x1, y0, 0), (x1, y - .1, h), (x0, y - .1, h), (x1, y + .1, h), (x0, y + .1, h), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 6, 7), (1, 6, 4, 2), (0, 3, 5, 7)], 'gwHideD'); [m.rod((x, y0 - .02, .03), (x, y1 + .02, .03), .012, None, 'ropeD', 4) for x in (x0 + .03, x1 - .03)]; [m.ball(x, q, .05, .06, 'stone', .7, 7) for x in (x0, x1) for q in (y0, y1)]
S.update({'gwCast': ('#5e4c3a', '#4c3d30', 9, ''), 'gwCastD': ('#463728', '#3a2e23', 9, ''), 'gwLoose': ('#86674a', '#7a5c41', 5, ''), 'gwTamped': ('#a27e56', '#9e7b53', 3, ''), 'gwChalk': ('#efe8d6', '#e6dfcc', 5, ''), 'gwMat': ('#c0a467', '#a98e55', 18, '')})

# ---------- the great bronze, part by part ----------
def pit_cold(m, x, y, r=.19): m.turn(x, y, .012, [(r + .1, 0), (r + .08, .05), (r + .02, .07)], 'dig', 18); m.cyl(x, y, .06, .072, r + .02, None, 'dark', 18); m.cyl(x, y, .06, .15, .12, .11, 'gwClayD', 14); m.cyl(x, y, .15, .158, .088, None, 'dark', 14)
def grow_bronze(who='wheat'):
    g = Growth('great_bronze' + ('' if who == 'wheat' else '-' + who), 3); nth = ANSWERS.index(who); bands = ('hem', 'legs', 'knees', 'hips', 'waist', 'chest', 'shoulders', 'head'); ends = (.1, .22, .34, .47, .59, .7, .845)
    def band(x, y, z):
        h = (z - FEET) / SIZE
        if x > .5 and .5 < h < .66 or x > .58: return 'hand'
        if h > .64 and x < -.3 - .06 * (h > .8): return 'sheaf'
        return next((b for b, e in zip(bands, ends) if h < e), 'head')
    def rule(x, y, z, mt):
        q = ('b' if y > 0 else 'f') + ('r' if x > 0 else 'l')
        if mt in ('samian', 'wheat', 'thatchD', 'ropeD', 'woodL', 'rope', 'gwWhite', 'dark', 'gwRain') or mt.startswith(('dog', 'fur', 'hair', 'dove', 'gull', 'ink', 'snout', 'brim', 'face')) or mt == 'gwBronzeD' and z < .2: return 'gifts'
        if z > FEET + .002 and (mt.startswith('gwBronze') or mt == 'gwEye'): return band(x, y, z)
        if mt.startswith('gwBronze'): return 'plaque'
        if z < .0161: return 'paving ' + q
        if z < .165 or (z < .17 and max(abs(x), abs(y)) > .98): return 'step 1 ' + q
        if z < .33 or (z < .335 and max(abs(x), abs(y)) > .765): return 'step 2 ' + q
        if z < .496 and (z < .495 - 1e-4 or max(abs(x), abs(y)) > .02): return 'step 3 ' + q
        return 'pedestal ' + ('low' if z < .56 else 'top' if z > FEET - .07 else 'block')
    g.finish(lambda m: great_bronze(m, 5, nth), rule, ((0, 0), (1, 0)))
    B = [*bands, 'hand', 'sheaf']; [(g.geo.setdefault(b, {}), g.final.add(b)) for b in B]; figure = lambda metal: lambda m: FIGURE_[who](m, SIZE, 0, .04, FEET, metal)
    for b in B:
        g.draw('clay ' + b, figure('gwClay'), keep=lambda x, y, z, mt, b=b: band(x, y, z) == b); g.draw('raw ' + b, figure('gwBronze'), change=lambda mt: 'gwCastD' if mt[-1] in 'DG' else 'gwCast', keep=lambda x, y, z, mt, b=b: band(x, y, z) == b)
    Q = {'bl': (-1, 1), 'br': (1, 1), 'fl': (-1, -1), 'fr': (1, -1)}
    g.draw('earth', box(-1.47, -1.47, 0, 1.47, 1.47, .012, 'siteE'))
    for i, (a, b) in enumerate(((.33, 1.0), (-.33, .33), (-1.0, -.33))): g.draw(f'trench {i}', box(-1.0, a, .012, 1.0, b, .02, 'gwLoose')); g.draw(f'bed {i}', box(-.985, a * .985, .012, .985, b * .985, .1, 'rubble'))
    for q, (x, y) in Q.items(): g.draw('core ' + q, box(0, 0, .1, x * .98, y * .98, .164, 'rubble'))
    g.draw('brick core', box(-.46, -.46, .33, .46, .46, .66, 'brick')); g.draw('armature', lambda m: [m.rod((x, y, FEET - .2), (x * .5, y * .4 + .04, FEET + h), .035, None, 'gwPlankD', 6) for x, y, h in ((-.12, 0, 2.9), (.12, .05, 2.8), (0, -.1, 2.0))] + [m.rod((-.4, .04, FEET + 2.6), (.42, .0, FEET + 2.55), .03, None, 'gwPlank', 6), m.rod((-.3, .04, FEET + 1.4), (.32, .04, FEET + 1.4), .03, None, 'gwPlank', 6)])
    # What stands beside: cord, poles in three lifts, the stove and the pit, heaps that shrink.
    g.cords(1.2, 1.2); lifts = [(.33 + LIFT * i, .33 + LIFT * (i + 1)) for i in range(3)]
    for i, (z0, _) in enumerate(lifts):
        for q, e in edges((-.78, -.78, .78, .78)).items(): g.scaffold(i, q, e, 'pedestal', z0)
    g.lay('ladder', 'f', 'pedestal', ('ladder', 1, .4, -1.05, .16, 0)); g.heaps('stone', 'stone', .05, -1.32); g.heaps('clay heap', 'clay', 1.25, -.75, side='r'); g.heaps('bars', 'bars', -.85, -1.29)
    g.lay('stove', 'r', 'stakes', ('furnace', 1, 1.24, -.55, 0, 0)); g.lay('pit', 'f', 'stakes', ('pit', 1, 1.2, -1.2, 0, 0)); g.lay('pit glows', 'f', 'stakes', ('pit', 2, 1.2, -1.2, 0, 0))
    A = g.add; F = -1.75; up = lambda z: [(.35, -.8, z, 2), (.8, -.3, z, 1)]
    A('stakes', 1, 'surveyor', '', (0, 0, 0), [(('earth',), ()), (tuple('cord ' + s for s in 'frbl'), ())], [(-1.5, F, 0, 2), (1.0, F, 0, 1)], 3)
    for i, y in enumerate((.66, 0, -.66)): A(f'trench {i + 1}', 1, 'digger', 'earth', (0, y, 0), [((f'trench {i}',), ())], [(.3, y - .1, 0, 1), (-.7, y - .1, 0, 3)], 3, 'strip of ground')
    for i, y in enumerate((.66, 0, -.66)): A(f'bed {i + 1}', 1, 'digger', 'stone', (0, y, 0), [((f'bed {i}',), (f'trench {i}',))], [(.5, y - .3, .1, 2), (-.5, y - .4, .1, 3)], 2, 'strip of ground')
    # The base is a core of brick with a face of stone: one load of stone below, four of brick, and one of stone for what one sees.
    for q, (x, y) in Q.items(): g.draw('raise 2 ' + q, box(0, 0, .164, x * .94, y * .94, .325, 'brick')); g.draw('raise 3 ' + q, box(0, 0, .325, x * .725, y * .725, .49, 'brick'))
    g.heaps('bricks', 'brick', .66, -1.34); steps_ = lambda x, y, z, k=.8: [(x * k + .3, y * k - .5, z - .165 if y < 0 else z, 2), (x * k - .3, y * k - .5, z - .165 if y < 0 else z, 2)]
    A('stone comes', 2, 'carrier', 'stone', (-.2, -1.35, 0), [(('stone 2', 'bricks 3'), tuple('cord ' + s for s in 'frbl'))], [(-.9, F, 0, 3), (1.0, F, 0, 1)], 1, 'heap')
    for q, (x, y) in Q.items(): A('core ' + q, 2, 'mason', 'stone', (x * .5, y * .5, .1), [(('core ' + q,), ('stone 2',) if q == 'fr' else ())], None, 2, 'quarter')
    for lv, z in ((2, .33), (3, .495)):
        for q, (x, y) in Q.items(): A(f'raise {lv} {q}', 2, 'mason', 'brick', (x * .7, y * .7, z), [((f'raise {lv} {q}',) + ((f'bricks {4 - lv}',) if q == 'fr' else ()), (f'bricks {5 - lv}',) if q == 'fr' else ())], steps_(x, y, z), 1, 'quarter of the core')
    A('brick core', 2, 'mason', 'brick', (0, 0, .5), [(('brick core', 'stone 3'), ('bricks 1',))], [(.3, -.72, .495, 2), (-.4, -.72, .495, 2)], 2)
    for lv, z in ((2, .33), (3, .495)):
        for q, (x, y) in Q.items(): A(f'step {lv} {q}', 2, 'mason', 'stone', (x * .7, y * .7, z), [((f'step {lv} {q}',) + ((f'stone {4 - lv}',) if q == 'fr' else ()), (f'raise {lv} {q}',) + ((f'stone {5 - lv}',) if q == 'fr' else ()))], steps_(x, y, z), 1, 'quarter of a step')
    for n in ('low', 'block', 'top'): A('pedestal' if n == 'top' else 'pedestal ' + n, 2, 'mason', 'stone', (0, 0, .7), [((f'pedestal {n}',), ('brick core',) if n == 'top' else ('stone 1',) if n == 'low' else ())], [(.3, -.72, .495, 2), (-.4, -.72, .495, 2)], 1)
    g.shelter = [('cover', 1, -.2, -1.6, 0, 0)]; g.open('brick core', 'step 2 bl', (-.46, -.46, .46, .46, .66)); g.open('raise 3 fr', 'step 3 bl', (-.72, -.72, .72, -.5, .49), (.5, -.5, .72, .72, .49)); g.open('pedestal', 'clay hem', (-.45, -.45, .45, .45, FEET)); g.points += [('smoke', 1.24, -.55, .55, 'stove', 'stove away'), ('glow', 1.24, -.55, .3, 'stove', 'stove away')]
    A('armature', 3, 'carpenter', 'wood', (0, 0, FEET), [(('armature',), ())], [(.35, -.6, .495, 2)], 2)
    heaps = {'hem': (('clay heap 3',), ()), 'hips': (('clay heap 2',), ('clay heap 3',)), 'shoulders': (('clay heap 1',), ('clay heap 2',)), 'sheaf': ((), ('clay heap 1',))}
    for i in range(3):
        z = lifts[i][0]; A(f'poles {i + 1}', 3, 'carpenter', 'wood', (0, 0, z), [(tuple(f'poles {i} {s}' for s in 'frbl') + (('ladder',) if i == 0 else ()), ())], [(.5, -.95, z, 2), (-.5, -.95, z, 2)], 1, 'bay of poles')
        for b in (('hem', 'legs', 'knees'), ('hips', 'waist', 'hand', 'chest'), ('shoulders', 'head', 'sheaf'))[i]: new, old = heaps.get(b, ((), ())); A('clay ' + b, 3, 'sculptor', 'clay', (0, 0, z + .3), [(('clay ' + b,) + new, old)], up(z), 3, 'band of the figure')
    A('stove', 4, 'bronze caster', 'brick', (1.24, -.55, 0), [(('stove', 'bars 3'), ())], [(1.75, -.4, 0, 1), (.7, F, 0, 3)], 2); A('pit', 4, 'digger', 'earth', (1.2, -1.2, 0), [(('pit',), ())], [(1.0, F - .1, 0, 2)], 2)
    for bs in (('sheaf', 'head', 'shoulders'), ('chest', 'hand', 'waist'), ('hips', 'knees', 'legs', 'hem')): A('mould of ' + bs[0], 4, 'sculptor', 'clay', (0, 0, 2), [((), ('clay ' + b,)) for b in bs], up(1.55), 2, '', 'the clay goes down into the pit as a mould')
    for k, b in enumerate(('hem', 'legs', 'knees', 'hips', 'waist', 'hand', 'chest', 'shoulders', 'head', 'sheaf')):
        z = .33 if k < 3 else 1.55 if k < 7 else 2.6; new, old = {3: (('bars 2',), ('bars 3',)), 6: (('bars 1',), ('bars 2',)), 9: ((), ('bars 1',))}.get(k, ((), ()))
        A('cast ' + b, 4, 'bronze caster', 'bronze', (0, 0, z + .3), [(('pit glows',), ('pit',)), (('raw ' + b, 'pit') + new, ('pit glows',) + old + (('armature',) if k == 0 else ()))], [(1.0, F, 0, 2), (1.8, -.45, 0, 1), (.35, -.8, z, 2)], 4, 'band of the figure', 'glows in the pit, hangs in the rope, stands')
    for i in (2, 1, 0):
        for b in (('knees', 'legs', 'hem'), ('chest', 'hand', 'waist', 'hips'), ('head', 'sheaf', 'shoulders'))[i]: A('chase ' + b, 5, 'bronze caster', '', (0, 0, lifts[i][0]), [((b,), ('raw ' + b,))], up(lifts[i][0]), 1, 'band of the figure', 'filed and rubbed until it shines')
        A(f'poles {i + 1} away', 5, 'carpenter', '', (0, 0, lifts[i][0]), [((), tuple(f'poles {i} {s}' for s in 'frbl') + (('ladder',) if i == 0 else ()))], [(.5, -.95, lifts[i][0], 2)], 1)
    A('stove away', 5, 'carrier', '', (1.2, -.8, 0), [((), ('stove', 'pit'))], [(1.75, -.6, 0, 1)], 1)
    for q, (x, y) in Q.items(): A('step 1 ' + q, 5, 'mason', 'stone', (x, y, 0), [(('step 1 ' + q,), ('core ' + q,) + (('bed 0', 'bed 1', 'bed 2') if q == 'fr' else ()))], [(x + .3, y * 1.3 - .4, 0, 2)], 2, 'quarter of a step')
    for q, (x, y) in Q.items(): A('paving ' + q, 5, 'mason', 'stone', (x, y, 0), [(('paving ' + q,), ('earth',) if q == 'fr' else ())], [(x * 1.4, y * 1.7, 0, 2 if y < 0 else 0)], 1, 'quarter')
    A('plaque', 5, 'bronze caster', 'bronze', (0, -.5, .7), [(('plaque',), ())], [(.1, -.75, .495, 2)], 1); A('opening', 5, 'carrier', 'pottery', (0, -.9, .33), [(('gifts',), ())], [(-.2, F, 0, 2)], 1)
    return g
SIDE = {'f': (0, -1), 'r': (1, 0), 'b': (0, 1), 'l': (-1, 0)}
GROW = {'great_bronze': grow_bronze, 'great_bronze-potter': lambda: grow_bronze('potter'), 'great_bronze-god': lambda: grow_bronze('god')} # an answer of the player is a work of its own for the brush

# ---------- the great temple, part by part ----------
def boards(m, a, b, z0, z1): # earth is held by boards behind posts
    n = max(1, round(math.dist(a, b) / .5)); k = max(1, round((z1 - z0) / .12)); P = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    for i in range(n + 1): m.rod((*P(i / n), z0), (*P(i / n), z1 + .12), .028, None, 'gwPlankD', 6)
    for q in range(k): z = z0 + (z1 - z0) * (q + .5) / k; m.rod((*a, z), (*b, z), .05, None, 'gwPlank' if q % 2 else 'gwPlankL', 4)
def raw_bay(m, side, u, w, h): # two piers of brick, and what lies between them
    B = (-TE, -TE, TE, TE); r = .42; c = u + w / 2
    for p, q in ((u, c - r), (c + r, u + w)): m.on(B, side, p, q, 0, h, -.16, 0, 'brick')
    P = face(B, side); Q = [P(c - (r - .03) * math.cos(math.pi * i / 10), h - .02 + (r - .03) * math.sin(math.pi * i / 10), -.05) for i in range(11)]; [m.rod(a, b, .032, None, 'gwPlankL', 5) for a, b in zip(Q, Q[1:])]; m.rod(Q[0], Q[-1], .03, None, 'gwPlank', 5); [m.rod(P(c + q, 0, -.05), P(c + q, h, -.05), .028, None, 'gwPlankD', 5) for q in (-r + .05, r - .05)]
# What the temple can be instead: laid on the finished one, only where it differs.
def closed_bays(m): # store rooms: broad doors with bronze bands, and what waits before them
    w = 1.17; [arcade(m, 'f', u, 2, w, .82, .62, ('store', 'store')) for u in (0, 2 * TE - 2 * w)]; W6 = 2 * TE / 6; arcade(m, 'r', 0, 1, W6, .84, .62, ('blind',))
    y = -TE - .045
    for x, k in ((-3.62, 1.5), (-3.5, 1.35), (-2.45, 1.5), (1.62, 1.4), (1.74, 1.5), (3.6, 1.45)): m.jar(x, y, .012, k, 'clay' if k > 1.4 else 'samian')
    for x, k in ((-2.6, 1.35), (2.72, 1.4), (2.86, 1.25), (3.72, 1.2)): m.sack(x, y, .012, k)
    x = TE + .05
    for q, k in ((-3.7, 1.4), (-3.56, 1.2), (1.45, 1.35), (1.58, 1.5)): m.jar(x, q, .012, k, 'clay')
S.update({'gwMead': ('#71894a', '#647b40', 12, ''), 'gwMeadD': ('#56703a', '#4c6533', 12, ''), 'gwMeadL': ('#8b9f56', '#7e934c', 12, '')}) # the green of the real meadow
def green_bays(m): # earth lies against the wall, and thirty years have grown on it: grass with bare places, a hedge at the foot, ivy from the court, and a path that children made
    r_ = __import__('random').Random(5)
    for q, a, b in (('f', 0, 2.34), ('f', 2 * TE - 2.34, 2 * TE), ('r', 0, 2 * TE), ('l', 0, 2 * TE)):
        P = face((-TE, -TE, TE, TE), q); n = round((b - a) / .13); k = 6; high = [.84 + .12 * math.sin(i * .75 + a) + .08 * math.sin(i * 2.3) + r_.uniform(-.05, .05) for i in range(n + 1)]; out = lambda z: .118 * (1 - min(1, z / 1.12)) ** .7; bare = [(r_.uniform(a + .2, b - .2), r_.uniform(.15, .7), r_.uniform(.1, .22)) for _ in range(max(1, round((b - a) / 1.7)))]
        way = (lambda u: .06 + (u - 1.0) * .235 if 1.0 < u < 5.0 else None) if q == 'r' else (lambda u: None) # it goes up along the side, to a gap that the stairs of stone reach
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            for j in range(k):
                Z = [high[e] * g_ / k for g_ in (j, j + 1) for e in (i, i + 1)]; c, z = (u + v) / 2, sum(Z) / 4; w = way(c); dug = any(((c - x) / k_) ** 2 + ((z - y) / k_ / .7) ** 2 < 1 for x, y, k_ in bare)
                m.add([P(u, Z[0], out(Z[0])), P(v, Z[1], out(Z[1])), P(v, Z[3], out(Z[3])), P(u, Z[2], out(Z[2]))], [(0, 1, 2, 3)], 'gwEarthL' if dug else r_.choice(('gwMead', 'gwMead', 'gwMeadD', 'gwMeadL')))
            m.add([P(u, high[i], out(high[i])), P(v, high[i + 1], out(high[i + 1])), P(v, high[i + 1], 0), P(u, high[i], 0)], [(0, 1, 2, 3)], 'gwEarthL' if i % 4 == 0 else 'gwMead')
        if q == 'r': # trodden: broader where they turn, and never quite straight
            W_ = [(1.0 + 4.0 * i / 40, .062 + .012 * math.sin(i * 1.3) + .01 * math.sin(i * .5)) for i in range(41)]
            for (u, e), (v, g_) in zip(W_, W_[1:]): c, d = way(min(4.99, u + 1e-6)), way(min(4.99, v)); m.add([P(u, c - e, out(c - e) + .012), P(v, d - g_, out(d - g_) + .012), P(v, d + g_, out(d + g_) + .012), P(u, c + e, out(c + e) + .012)], [(0, 1, 2, 3)], 'gwTamped')
        for e, h in ((a, high[0]), (b, high[-1])): m.add([P(e, 0, out(0)), P(e, .42, out(.42)), P(e, h, out(h)), P(e, h, 0), P(e, 0, 0)], [(0, 1, 2, 3, 4)], 'gwMeadD')
        def blade(u, z, h, mt): d = out(z) + .004; t = r_.uniform(-.35, .35); m.add([P(u - .011, z, d), P(u + .011, z, d), P(u + t * h, z + h, d + .012)], [(0, 1, 2)], mt)
        for _ in range(round((b - a) * 130)): # grass everywhere but on the path
            u, z = r_.uniform(a + .02, b - .02), r_.random() * .95; e = high[min(n, int((u - a) / (b - a) * n))]; w = way(u)
            if z < e and (w is None or z > w + .075 or z + .07 < w - .06): blade(u, z, r_.uniform(.05, .1), r_.choice(('gwMeadL', 'gwMeadD', 'gwMeadD', 'gwLeafD')))
        for i in range(round((b - a) / .05)): # and tufts that break its upper edge
            u = a + .03 + .05 * i; e = high[min(n, int((u - a) / (b - a) * n))]
            if u < b - .02: [blade(u + r_.uniform(-.02, .02), e - .02, r_.uniform(.05, .13), g_) for g_ in ('gwMeadD', 'gwMeadL')]
        u = a + .06
        while u < b - .05: # laurel and box at the foot, in groups, with room between them
            k_ = r_.uniform(.08, .15); w = way(u)
            if r_.random() < .62 and (w is None or w > .3): m.leaves(*P(u, .04 + k_ * .7, .075), k_, ('gwLeafD', 'leafB', 'gwLeaf') if r_.random() < .6 else ('leafB', 'leafA', 'leafC'), .95, 34, .036)
            u += k_ * r_.uniform(1.1, 3.0)
        for _ in range(round((b - a) * 1.7)): # what the birds sowed, rosemary, and a few flowers
            u, z = r_.uniform(a + .1, b - .1), r_.uniform(.3, .75); k_ = r_.uniform(.05, .11); w = way(u)
            if w is not None and abs(z - w) < .16: continue
            m.leaves(*P(u, z, out(z)), k_, r_.choice((('gwLeafD', 'gwLeaf', 'leafB'), ('leafB', 'leafA', 'leafC'))), .85, 18, .034); [m.ball(*P(u + r_.uniform(-.1, .1), z + r_.uniform(-.04, .09), out(z) + .05), .012, 'gwGroundB' if k_ > .08 else 'gwWhite', 1, 5) for _ in range(5)]
        for _ in range(max(1, round((b - a) / 1.3))): # ivy
            c, w, L = r_.uniform(a + .3, b - .3), r_.uniform(.16, .38), r_.uniform(.35, .7)
            for _ in range(int(w * 90)): t = r_.random() ** 1.4; x = r_.uniform(-1, 1) * w * (1 - .55 * t); m.leaves(*P(min(b - .03, max(a + .03, c + x)), TH - .08 - t * L, .03), .055, ('gwLeafD', 'leafB', 'gwLeaf'), .8, 5, .036)
    P = face((-TE, -TE, TE, TE), 'r')
    for i in range(6): u = 4.95 + .17 * i; m.on((-TE, -TE, TE, TE), 'r', u, u + .15, .94 + .085 * i, .985 + .085 * i, 0, .125, 'gwStep') # the last way up: stones that stand out of the wall
    m.rod(P(1.5, .3, .1), P(1.5, .62, .115), .016, None, 'gwPlankD', 5); m.rod(P(3.2, .66, .06), P(3.2, .98, .1), .016, None, 'gwPlankD', 5); m.rod(P(4.9, 1.0, .04), P(4.9, 1.34, .1), .016, None, 'gwPlankD', 5); m.rod(P(1.5, .6, .115), P(3.2, .96, .1), .009, None, 'rope', 4); m.rod(P(3.2, .96, .1), P(4.9, 1.32, .1), .009, None, 'rope', 4) # and a rope for the old ones
def on_ridge(m, who): # the bronze on the ridge: a rider and four for Jupiter, and these for the others. The block below stays
    q = kit.Model(105); q.public = True; great_temple(q, 5, 0); top = CT + .2 + .86; L = {}
    for mt, (V, F) in q.p.items():
        if mt.startswith('gwBronze'): continue
        f_ = [f for f in F if (lambda c: c[1] < .9 and abs(c[0]) < .7 and c[2] > top - .14 and abs(c[1] + .34) >= .03 and not mt.startswith(('tile', 'house', 'under')))([sum(V[i][k] for i in f) / len(f) for k in range(3)])]; f_ and m.add(V, f_, mt)
    z = max(v[2] for V, F in m.p.values() for f in F for v in [V[i] for i in f]); k = 1.15; x, y = 0, -.02
    if who == 'minerva':
        woman(m, k, x, y, z, 'gwBronze', 2, -1, False); m.rod((x + .29, y - .12, z), (x + .27, y - .14, z + 1.32), .017, None, 'gwBronzeD', 6); m.rod((x + .27, y - .14, z + 1.32), (x + .27, y - .14, z + 1.44), .03, .004, 'gwBronzeL', 6) # spear
        m.ball(x, y - .015, z + 1.115, .088, 'gwBronzeD', .8, 12); [m.ball(x, y - .07 + .035 * i, z + 1.2 + .02 * math.sin(i * .9), .03, 'gwBronzeL', 1.2, 7) for i in range(6)] # helmet with its crest
        m.rod((x - .27, y - .1, z + .3), (x - .29, y - .115, z + .3), .24, None, 'gwBronzeL', 18); m.ball(x - .3, y - .12, z + .3, .06, 'gwBronzeD', 1, 8) # the shield stands at her side
    else: man(m, k, x, y, z, 'gwBronze', who='hercules')
def by_altar(m, who): # and one thing beside the altar
    x, y = -1.42, -1.62
    if who == 'minerva': m.turn(x, y, TH, [(.09, 0), (.12, .14), (.105, .16)], 'clay', 12); m.rod((x, y, TH + .12), (x + .02, y, TH + .42), .025, .015, 'bark', 6); [m.leaves(x + a, y + b, TH + .52 + c, .13, ('oliveA', 'oliveB', 'oliveL'), .8, 22, .035) for a, b, c in ((-.05, 0, 0), (.08, .02, .04), (.01, -.05, .1))] # an olive tree in a jar
    else: m.box(x - .12, y - .1, TH, x + .12, y + .1, TH + .16, 'tufaL'); m.turn(x, y, TH + .16, [(.03, 0), (.02, .06), (.1, .14), (.115, .22), (.1, .22)], 'gwBronzeL', 14); [m.rod((x + s * .1, y, TH + .36), (x + s * .15, y, TH + .28), .012, None, 'gwBronzeD', 5) for s in (-1, 1)] # his great cup
def grow_temple():
    g = Growth('great_temple', 8); T = TE / 4; low = TH / 2; A = g.add; N = 4
    bays = {f'{s}{i}': (s, u, w) for s, u0, n, w in (('f', 0, 2, 1.17), ('r', 0, 6, 2 * TE / 6), ('b', 0, 6, 2 * TE / 6), ('l', 0, 6, 2 * TE / 6)) for i, u in enumerate([u0 + w * k for k in range(n)])}
    bays |= {'f2': ('f', 2 * TE - 2.34, 1.17), 'f3': ('f', 2 * TE - 1.17, 1.17)}
    def bay_of(x, y, d=.62): # which bay of the outer wall is this?
        for s, out, u in (('f', -y, x + TE), ('r', x, y + TE), ('b', y, TE - x), ('l', -x, TE - y)):
            if out > TE - d and max(abs(x), abs(y)) < TE + .5:
                if s == 'f' and abs(x) < 1.52: continue
                for k, (t, u0, w) in bays.items():
                    if t == s and u0 - .06 <= u <= u0 + w + .06 and not (out < TE - .2 and max(abs(x), abs(y)) - out > .001 and s in 'fb'): return k
    COL = [(x, y) for y in (.16, .88) for x in CX_]; z1 = TH + PODIUM; RY = [-.34 + (3.6 + .34) * i / 4 for i in range(5)]; loose = set('samian clay bread flower lettuce gourd lettuceL grape blue yarnY white green rope canvas gwOchre ropeD thatchD woodL'.split())
    def rule(x, y, z, mt):
        q = ('b' if y > 0 else 'f') + ('r' if x > 0 else 'l'); r = max(abs(x), abs(y))
        if mt in ('gwLeafD', 'gwLeaf', 'leafB', 'gwWine', 'gwRain', 'gwBronzeD') and z < TH + .1 and (x > TE - .1 or y < -2.5) or mt.startswith(('cat', 'fur', 'hair')) and x > 3.5: return 'traces'
        if mt == 'gwNewTile': return 'traces'
        if z < .0125 and mt == 'gwPave': return 'street ' + q
        if z < TH - .1005:
            if y < -TE - .001 and mt in ('canvas', 'gwFired', 'gwOchre', 'woodD', 'rope') or (mt in loose and y < -TE + .3 and z > .2): return 'goods ' + ('l' if x < 0 else 'r')
            if abs(x) < 1.31 and y < -1.94 and not (abs(x) > 1.2 and mt == 'gwNet'): return f'stair {min(6, int((z + .002) / (TH / 7)))}'
            if abs(x) < 1.52 and y < -1.89: return 'cheek ' + ('l' if x < 0 else 'r')
            k = bay_of(x, y); return 'bay ' + k if k else 'body'
        if z < TH + .0005:
            if abs(x) < 1.31 and y < -1.96: return 'stair 6'
            if abs(x) < 1.52 and y < -1.96: return 'cheek ' + ('l' if x < 0 else 'r')
            return f'floor {min(3, int((x + TE) / (2 * T)))}{min(3, max(0, int((y + TE) / (2 * T))))}' if r < TE + .1 else 'body'
        if z < TH + .24 and (r > TE - .11 or (1.38 < abs(x) < 1.54 and y < -1.92)) and mt in ('gwNet', 'travL'): k = 'f' if y < -1.92 and abs(x) < TE - .1 else 'r' if x > TE - .1 else 'l' if x < -TE + .1 else 'b'; return 'parapet ' + k + ('' if k in 'rl' and abs(y) < TE - .1 else ' ' + ('l' if x < 0 else 'r'))
        if x < -2.7 and y > -1.2 and z < TH + 1.45: return 'walk ' + ('roof' if mt.startswith(('tile', 'house', 'under')) or z > TH + .93 and mt not in ('gwStucco',) else 'wall' if x < -3.4 else 'posts')
        inside = abs(x) < 2.5 and y > -.76 and y < 3.6
        if not inside and z < TH + 2.2:
            if mt in ('gwBoulder', 'gwWet') or (abs(x - 1.8) < .45 and abs(y + 1.35) < .4 and mt == 'clay'): return 'rain stone'
            if x < -1.5 and -1.6 < y < -1.0: return 'altar'
            if x > 2.6 and -.1 < y < 3.4: return 'tree ' + ('1' if y < 1.5 else '2')
            return 'pots'
        if z < z1 + .0045:
            if mt.startswith('gwBronze') and z < z1 - .05: return 'tablets'
            if y < -.121 and z < z1 + .02 and not (abs(x) < 2.5 and y > -.2 and abs(x) > 1.6): return 'house stair'
            return 'podium ' + q
        if z < CT - .0005 or z < CT + .0005 and mt == 'travL':
            i = min(range(8), key=lambda i: math.hypot(x - COL[i][0], y - COL[i][1]))
            if math.hypot(x - COL[i][0], y - COL[i][1]) < .27: return f'column {i} ' + ('foot' if z < z1 + .11 else 'head' if z > CT - .3 else f'drum {min(2, int((z - z1 - .1) / (CT - .3 - z1 - .1) * 3))}')
            if y < 1.43 and (mt.startswith('gwBronze') or mt in ('gwDark', 'gwCream', 'dark') or y < 1.405): return 'door ' + ('0' if x < -.6 else '2' if x > .6 else '1')
            if abs(x) > 1.95 and y < 2.0: return 'wall ' + ('pl' if x < 0 else 'pr')
            return 'wall ' + ('b' if y > 3.15 else 'f' if y < 1.45 else 'l' if x < 0 else 'r')
        if z < CT + .2005 and mt in ('gwBeam', 'gwCream', 'gwFired') and abs(x) < 2.28 and -.05 < y < 3.45: return 'beam ' + q
        top = CT + .2 + .86; 
        if mt.startswith('tile') or mt in ('houseShade', 'houseBeam', 'under') or mt.startswith('tileGwHouse'):
            if abs(x) < .075 and z > top - .06: return 'ridge ' + q[0]
            h = 2 if z > CT + .72 else 1 if z > CT + .38 else 0; j = min(3, max(0, next((j for j in range(4) if y < RY[j + 1]), 3))); return f"tiles {'l' if x < 0 else 'r'}{j}{h}"
        if y < .9 and abs(x) < .7 and z > top - .14 and not (abs(y + .34) < .03): return 'team'
        if mt == 'gwBeam' and 1.9 < abs(x) and z < CT + .22: return 'rafters'
        if abs(y + .355) < .08 or abs(y - 3.615) < .08: return 'edge ' + q[0]
        return 'gable ' + q[0]
    g.finish(lambda m: great_temple(m, 5, 0), rule, ((0, -1.93), (0, 0), (0, 1.93), (1, -1.93), (1, 0), (1, 1.93), (2, TH / 7), (2, 2 * TH / 7), (2, 3 * TH / 7), (2, 4 * TH / 7), (2, 5 * TH / 7), (2, 6 * TH / 7), (2, CT + .38), (2, CT + .72), *[(1, y) for y in RY[1:-1]], (2, z1 + .1 + (CT - .4 - z1) / 3), (2, z1 + .1 + 2 * (CT - .4 - z1) / 3)))
    # Below and behind: earth field by field, brick, bare beams.
    X = lambda i: -TE + 2 * T * i
    g.draw('ground', box(-3.98, -3.98, 0, 3.98, 3.98, .01, 'siteE')); fields = [(i, j) for j in (3, 2, 1, 0) for i in range(4) if not (j == 0 and i in (1, 2))]
    for i, j in fields:
        cx, cy = X(i + .5), X(j + .5)
        for lv, z in enumerate((0, low)):
            top = low - .004 if lv == 0 else TH - .104
            g.draw(f'spread {lv}{i}{j}', lambda m, i=i, j=j, z=z, top=top: (m.box(X(i) + .02, X(j) + .02, z, X(i + 1) - .02, X(j + 1) - .02, top - .1, 'gwLoose'), m.at(0, 0, top - .12), heap(m, X(i + .5), X(j + .55), .5, .22, 'gwLoose'), m.at(), [m.ball(X(i) + .15 + (k * .37) % (2 * T - .3), X(j) + .15 + (k * .61) % (2 * T - .3), top - .07, .06 + .02 * (k % 3), 'gwEarthL' if k % 2 else 'gwLoose', .6, 6) for k in range(16)]))
            g.draw(f'field {lv}{i}{j}', box(X(i), X(j), z, X(i + 1), X(j + 1), top, 'gwTamped'))
    g.draw('ramp', lambda m: m.add([(-1.93, -TE, .012), (1.93, -TE, .012), (1.93, -1.93, low), (-1.93, -1.93, low), (-1.93, -1.93, .012), (1.93, -1.93, .012)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)], 'gwEarthL'), lambda m: [m.box(-.5, -TE + .1 + i * .3, .03 + i * .115, .5, -TE + .2 + i * .3, .06 + i * .118, 'gwPlank') for i in range(6)])
    g.draw('ramp high', lambda m: m.add([(-1.3, -TE, .012), (1.3, -TE, .012), (1.3, -1.93, TH - .1), (-1.3, -1.93, TH - .1), (-1.3, -1.93, .012), (1.3, -1.93, .012)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)], 'gwEarthL'), lambda m: [m.box(-.45, -TE + .1 + i * .24, .04 + i * .17, .45, -TE + .18 + i * .24, .08 + i * .173, 'gwPlank') for i in range(8)])
    g.draw('meadow', box(-3.8, .0, TH - .104, 3.8, 3.8, TH - .098, 'gwTurf'), lambda m: tufts(m, -3.7, .1, 3.7, 3.7, 70, TH - .098), lambda m: (m.box(-2.1, 2.87, TH - .1, -1.7, 3.13, TH + .14, 'tufaL'), m.box(-2.14, 2.83, TH + .14, -1.66, 3.17, TH + .19, 'travL'), flame(m, -1.9, 3.0, TH + .19, 1.2)))
    for k, (s, u, w) in bays.items():
        kind = {'f0': 'shop', 'f1': 'shop', 'f2': 'shop', 'f3': 'shop', 'r0': 'shop', 'r3': 'store', 'l1': 'store', 'b2': 'store', 'b3': 'store'}.get(k, 'blind')
        g.draw('half ' + k, lambda m, s=s, u=u, w=w: raw_bay(m, s, u, w, .6)); g.draw('brick ' + k, lambda m, s=s, u=u, w=w, kind=kind: arcade(m, s, u, 1, w, .82 if s == 'f' else .84, .62, ('open' if kind == 'shop' else kind,), True))
    CW = {'l': (CELLA[0], CELLA[1], CELLA[0] + .16, 3.2), 'r': (CELLA[2] - .16, CELLA[1], CELLA[2], 3.2), 'f': (CELLA[0] + .16, CELLA[1], CELLA[2] - .16, CELLA[1] + .16), 'b': (-2.2, 3.2, 2.2, 3.32), 'pl': (-2.2, 1.6, -2.0, 1.8), 'pr': (2.0, 1.6, 2.2, 1.8)}
    import sites
    for k, R_ in CW.items():
        for h, nm in ((.8, 'mid'),): g.draw(f'cella {nm} {k}', lambda m, R_=R_, h=h: (m.at(0, 0, z1), sites.rough_wall(m, *R_, h, 'brick', .12, .2)))
        def whole(m, R_=R_, k=k):
            if k != 'f': m.box(*R_[:2], z1, *R_[2:], CT, 'brick'); return
            u = CELLA[0] + .16
            for a, b in ((u, -1.32), (-.92, -.28), (.28, .92), (1.32, CELLA[2] - .16)): m.box(a, R_[1], z1, b, R_[3], CT, 'brick')
            for a, b, h in ((-1.32, -.92, .82), (-.28, .28, 1.0), (.92, 1.32, .82)): m.box(a, R_[1], z1 + h, b, R_[3], CT, 'brick'); m.box(a - .05, R_[1] - .01, z1 + h, b + .05, R_[3], z1 + h + .08, 'gwPlankL')
        g.draw('cella ' + k, whole)
    for i in range(6): y = .12 + 3.15 * i / 5; g.draw(f'truss {i}', lambda m, y=y: (m.rod((-2.3, y, CT + .22), (2.3, y, CT + .22), .05, None, 'gwPlank', 6), [m.rod((s * 2.5, y, CT + .16), (0, y, CT + .98), .05, None, 'gwPlankL', 6) for s in (-1, 1)], m.rod((0, y, CT + .22), (0, y, CT + .95), .04, None, 'gwPlank', 6)))
    for s, x in (('l', -1), ('r', 1)): g.draw('laths ' + s, lambda m, x=x: [m.rod((x * 2.5 * q, -.3, CT + .96 - .8 * q + .05), (x * 2.5 * q, 3.56, CT + .96 - .8 * q + .05), .026, None, 'gwPlankL', 5) for q in (.06, .25, .44, .63, .82, .98)])
    g.draw('walk frame', lambda m: [m.rod((-3.66, y, TH + 1.24), (-2.72, y, TH + .98), .03, None, 'gwPlankL', 6) for y in [-.9 + i * .54 for i in range(9)]])
    # Beside the work: boards round the earth, poles, crane, heaps.
    for lv, z0 in enumerate((0, low)):
        for q, a, b in (('f', (-TE, -TE), (-1.93, -TE)), ('f', (1.93, -TE), (TE, -TE)), ('r', (TE, -TE), (TE, 0)), ('r', (TE, 0), (TE, TE)), ('b', (TE, TE), (0, TE)), ('b', (0, TE), (-TE, TE)), ('l', (-TE, TE), (-TE, 0)), ('l', (-TE, 0), (-TE, -TE))): g.lay(f"boards {lv}{q}{sum(1 for k in g.geo if k.startswith(f'boards {lv}{q}'))}", q, 'stakes', *along('plank', a, b, q, z0, PLANK, .03))
    g.cords(3.95, 3.95)
    for lv in (0, 1):
        for q, e in edges((-2.55, -.2, 2.55, 3.6)).items(): q != 'f' and g.scaffold(lv, q, e, 'parapet', TH + LIFT * lv)
    g.lay('crane', 'f', 'parapet', ('crane', 1, 1.75, -1.75, TH, 0))
    for key, piece, x, y in (('stone', 'stone', -2.95, -2.65), ('bricks', 'brick', -3.2, -3.3), ('beams', 'wood', 2.6, -3.35), ('tilestack', 'tiles', 2.4, -3.2), ('drums', 'drums', -2.4, -2.1)): g.heaps(key, piece, x, y, TH, below='parapet')
    # ---- 1 earth
    A('stakes', 1, 'surveyor', '', (0, 0, 0), [(('ground',), ()), (tuple('cord ' + s for s in 'frbl'), ())], [(-3.0, -4.3, 0, 2), (2.5, -4.3, 0, 1)], 3)
    out = {'f': (0, -.5, 2), 'r': (.5, 0, 1), 'b': (0, .5, 0), 'l': (-.5, 0, 3)}
    for s, c in (('b', (0, TE)), ('l', (-TE, 0)), ('r', (TE, 0)), ('f', (0, -TE))): dx, dy, w = out[s]; A(f'boards 1 {s}', 1, 'carpenter', 'wood', (*c, 0), [((f'boards 0{s}0', f'boards 0{s}1'), ('cord ' + s,))], [(c[0] + dx - 2.6 * abs(dy), c[1] + dy - 2.2 * abs(dx), 0, w), (c[0] + dx + 2.4 * abs(dy), c[1] + dy + 1.4 * abs(dx), 0, w)], 2, 'boards')
    def earth(lv):
        for i, j in fields: x, y = X(i + .5), X(j + .5); z = lv * low; A(f'earth {lv + 1} {i}{j}', 1, 'digger', 'earth', (x, y, z), ([((f'spread {lv}{i}{j}',), ()), ((f'field {lv}{i}{j}',), (f'spread {lv}{i}{j}',))] if lv == 0 else [((f'field {lv}{i}{j}',), ())]), [(x - .5, y - .6, z, 2), (x + .55, y - .1, z, 1), (x + .1, y + .5, z, 0)], 3, 'field of 2 x 2', 'loose, then tamped flat')
    earth(0); A('ramp', 1, 'digger', 'earth', (0, -2.9, 0), [(('ramp',), ())], [(-.4, -4.2, 0, 2), (.4, -3.0, .35, 2)], 2)
    for s, c in (('b', (0, TE)), ('l', (-TE, 0)), ('r', (TE, 0)), ('f', (0, -TE))): dx, dy, w = out[s]; A(f'boards 2 {s}', 1, 'carpenter', 'wood', (*c, low), [((f'boards 1{s}0', f'boards 1{s}1'), ())], [(c[0] - dx - 2.6 * abs(dy), c[1] - dy, low, (w + 2) % 4), (c[0] - dx, c[1] - dy + 1.6 * abs(dx), low, (w + 2) % 4)], 2, 'boards')
    earth(1); A('ramp high', 1, 'digger', 'earth', (0, -2.9, 0), [(('ramp high',), ('ramp',))], [(-.4, -4.2, 0, 2), (.4, -3.0, .6, 2)], 2); A('meadow', 1, 'gardener', '', (0, 2, TH), [(('meadow',), ())], [(-1.2, 2.2, TH, 1), (1.5, 1.2, TH, 3)], 3, '', 'an altar stands there already')
    # ---- 2 walls
    order = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'r5', 'r4', 'r3', 'r2', 'r1', 'r0', 'f0', 'f1', 'f2', 'f3']; last = {'b2': 'b0', 'b5': 'b1', 'l2': 'l0', 'l5': 'l1', 'r3': 'r1', 'r0': 'r0', 'f1': 'f0', 'f3': 'f1'}
    mid = {k: (lambda p: (p[0], p[1]))(face((-TE, -TE, TE, TE), s)(u + w / 2, 0)) for k, (s, u, w) in bays.items()}
    for k in order:
        s = k[0]; dx, dy, w = out[s]; x, y = mid[k]; gone = (f'boards 0{last[k]}', f'boards 1{last[k]}') if k in last else ()
        A('wall ' + k, 2, 'mason', 'brick', (x, y, 0), [(('half ' + k,), ()), (('brick ' + k,), ('half ' + k,) + gone)], [(x + dx - .3 * abs(dy) * 2, y + dy, 0, w), (x + dx + .3 * abs(dy) * 2, y + dy - .3 * abs(dx), 0, w)], 3, 'arch bay', 'two piers with a wooden form, then the arch')
    for i in range(7): z = TH * (i + 1) / 7; y = -TE + 1.9 * (i + .5) / 7; A(f'stair {i + 1}', 2, 'mason', 'stone', (0, y, z), [((f'stair {i}',), ('ramp high',) if i == 0 else ())], [(-.5, y - .5, max(0, z - .42), 2), (.5, y - .5, max(0, z - .42), 2)], 1, 'two steps')
    for s, x in (('l', -1.4), ('r', 1.4)): A('cheek ' + s, 2, 'mason', 'stone', (x, -2.9, .7), [(('cheek ' + s,), ())], [(x * .6, -3.1, .55, 3 if x < 0 else 1)], 2)
    floors = sorted(k for k in g.final if k.startswith('floor'))
    F2 = sorted(floors, key=lambda k: (-int(k[-1]), int(k[-2]))); pairs = [F2[n:n + 2] for n in range(0, len(F2), 2)]
    for n, ks in enumerate(pairs): i, j = int(ks[0][-2]), int(ks[0][-1]); x, y = X(i + 1), X(j + .5); A(f'floor {n + 1}', 2, 'mason', 'stone', (x, y, TH), [(tuple(ks), ('meadow',) if n == len(pairs) - 1 else ())], [(x - .5, y - .5, TH, 2), (x + .6, y - .3, TH, 1)], 2, 'field of slabs')
    for k in ('parapet b l', 'parapet b r', 'parapet l', 'parapet r', 'parapet l l', 'parapet r r', 'parapet f l', 'parapet f r'):
        if k in g.final: s = k.split()[1]; dx, dy, w = out[s]; x, y = {'b': (0, TE), 'l': (-TE, 0), 'r': (TE, 0), 'f': (0, -TE)}[s]; x += (-2.4 if k.endswith(' l') else 2.4 if k.endswith(' r') else 0) * (s in 'bf'); A(k, 2, 'mason', 'stone', (x, y, TH), [((k,), ())], [(x - dx, y - dy, TH, (w + 2) % 4)], 1)
    g.parts[-1].id = 'parapet'; g.parts[-1].states[-1] = ((*g.parts[-1].states[-1][0], 'body'), tuple(k for k in g.geo if k.startswith('field')))
    # ---- 3 columns
    A('stone comes', 3, 'carrier', 'stone', (-3, -2.6, TH), [(('stone 3', 'drums 3', 'bricks 3'), ())], [(-2.2, -2.9, TH, 3), (-2.4, -2.2, TH, 3)], 1, 'heap')
    for q in ('bl', 'br', 'fl', 'fr'): x = -1.2 if q[1] == 'l' else 1.2; y = 2.6 if q[0] == 'b' else .8; A('podium ' + q, 3, 'mason', 'stone', (x, y, TH), [(('podium ' + q,) + (('stone 2',) if q == 'fr' else ()), ('stone 3',) if q == 'fr' else ())], [(x * 2.3, y - .5, TH, 1 if x > 0 else 3), (x * .8, -.7, TH, 2)], 2, 'quarter')
    A('house stair', 3, 'mason', 'stone', (0, -.5, TH), [(('house stair', 'stone 1'), ('stone 2',))], [(-.6, -1.2, TH, 2), (.6, -1.2, TH, 2)], 2); A('crane', 3, 'crane crew', 'wood', (1.75, -1.75, TH), [(('crane',), ())], [(2.3, -2.2, TH, 1), (2.6, -1.7, TH, 1)], 2)
    for n, i in enumerate((4, 5, 6, 7, 0, 1, 2, 3)):
        x, y = COL[i]; d = {3: (('drums 2',), ('drums 3',)), 6: (('drums 1',), ('drums 2',)), 7: ((), ('drums 1',))}.get(n, ((), ())); hz = (z1, z1 + .1, z1 + .7, z1 + 1.2)
        for h in range(3): g.draw(f'raw {i}{h}', lambda m, x=x, y=y, h=h: m.cyl(x, y, z1 + .1 + .46 * h, z1 + .1 + .46 * (h + 1) - .006, .122 - .008 * h, .118 - .008 * h, 'tufaL', 16))
        A(f'column {n + 1}', 3, 'crane crew', 'stone', (x, y, z1), [((f'column {i} foot',) + d[0], d[1]), ((f'raw {i}0', f'raw {i}1'), ()), ((f'raw {i}2', f'column {i} head'), ())], [(x + .4, y - .4, z1, 1), (x - .4, y - .35, z1, 3), (2.3, -2.2, TH, 1)], 4, 'column', 'a foot, two drums, the last one with the head')
    def cella(k):
        x, y = (CW[k][0] + CW[k][2]) / 2, (CW[k][1] + CW[k][3]) / 2; d = {'l': (('bricks 2',), ('bricks 3',)), 'f': (('bricks 1',), ('bricks 2',)), 'pr': ((), ('bricks 1', 'stone 1'))}.get(k, ((), ())); A('cella ' + k, 3, 'mason', 'brick', (x, y, z1), [((f'cella mid {k}',) + d[0], d[1]), ((f'cella {k}',), (f'cella mid {k}',))], [(x + .3, y - .4, z1, 2), (x - .4, y - .4, z1, 2)], 3, 'wall', 'to the shoulder, to the beam')
    for k in 'blr': cella(k)
    g.shelter = [('cover', 1, -3.0, -3.1, TH, 0)]
    for k in ('f', 'pl', 'pr'): cella(k)
    for lv in (0, 1): A(f'poles {lv + 1}', 4 if lv else 3, 'carpenter', 'wood', (0, 1.7, TH), [(tuple(f'poles {lv} {s}' for s in 'rbl'), ())], [(2.75, .6, TH if lv == 0 else z1 + .75, 1)], 1, 'bay of poles')
    # ---- 4 roof
    A('wood comes', 4, 'carrier', 'wood', (2.4, -3.3, TH), [(('beams 3',), ())], [(3.3, -2.9, TH, 1)], 1, 'heap')
    for q in ('bl', 'br', 'fl', 'fr'): x = -1.2 if q[1] == 'l' else 1.2; y = 2.8 if q[0] == 'b' else .2; A('beam ' + q, 4, 'crane crew', 'wood', (x, y, CT), [(('beam ' + q,), ())], [(2.3, -2.2, TH, 1), (x, y, CT + .2, 2)], 2, 'beam')
    for i in range(6): A(f'truss {i + 1}', 4, 'carpenter', 'wood', (0, .12 + .63 * i, CT + .2), [((f'truss {i}',) + (('beams 2',) if i == 1 else ('beams 1',) if i == 3 else ()), ('beams 3',) if i == 1 else ('beams 2',) if i == 3 else ())], [(1.2, .1 + .63 * i, CT + .25, 3), (2.3, -2.2, TH, 1)], 2, 'truss')
    for s, x in (('l', -1.3), ('r', 1.3)): A('laths ' + s, 4, 'carpenter', 'wood', (x, 1.6, CT + .6), [(('laths ' + s,) + (('tilestack 3',) if s == 'r' else ()), ('beams 1',) if s == 'r' else ())], [(x, .8, CT + .6, 2), (x, 2.4, CT + .6, 2)], 1)
    n = 0
    for h in range(3):
        for s in 'rl':
            for j in (2, 0):
                ks = tuple(k for k in (f'tiles {s}{j}{h}', f'tiles {s}{j + 1}{h}') if k in g.final); x = (1 if s == 'r' else -1) * (2.3, 1.5, .6)[h]; y = RY[j + 1]; z = CT + (.2, .52, .85)[h]; d = {4: (('tilestack 2',), ('tilestack 3',)), 8: (('tilestack 1',), ('tilestack 2',)), 11: ((), ('tilestack 1',))}.get(n, ((), ())); n += 1
                A(f'tiles {n}', 4, 'roofer', 'tiles', (x, y, z), [(ks + d[0], d[1] + (tuple(f'truss {i}' for i in range(6)) + ('laths l', 'laths r') if n == 12 else ()))], [(x * .75, y - .15, z + .22, 1 if s == 'r' else 3)], 2, 'field of tiles', 'from the edge up')
    for k in ('ridge f', 'ridge b'): A(k, 4, 'roofer', 'tiles', (0, .8 if k[-1] == 'f' else 2.5, CT + 1.06), [((k,), ())], [(.3, .7 if k[-1] == 'f' else 2.4, CT + .98, 1)], 1)
    # ---- 5 paint and figures
    for k in ('b', 'l', 'r', 'f', 'pl', 'pr'): x, y = (CW[k][0] + CW[k][2]) / 2, (CW[k][1] + CW[k][3]) / 2; A('plaster ' + k, 5, 'plasterer', 'paint', (x, y, z1), [((f'wall {k}',), (f'cella {k}',))], [(x + .25, y - .4, z1, 2)], 1, 'wall', 'plaster, then red below')
    for n in range(4): i, e = (4, 5, 0, 1)[n], (7, 6, 3, 2)[n]; x, y = COL[i]; A(f'flutes {n + 1}', 5, 'plasterer', 'paint', (x, y, z1), [(tuple(f'column {q} drum {h}' for q in (i, e) for h in range(3) if f'column {q} drum {h}' in g.final), tuple(f'raw {q}{h}' for q in (i, e) for h in range(3)))], [(x + .3, y - .3, z1, 1), (COL[e][0] + .3, y - .3, z1, 1)], 1, 'column', 'smooth stucco over the drums')
    A('rafters', 5, 'painter', 'paint', (0, 0, CT), [(('rafters',), ())], [(2.7, 1.0, z1 + .75, 1)], 1)
    for k in ('gable b', 'edge b', 'gable f', 'edge f'): A(k, 5, 'sculptor' if 'gable' in k else 'painter', 'clay' if 'gable' in k else 'paint', (0, -.3 if k[-1] == 'f' else 3.6, CT + .5), [((k,), ())], [(.5, -.5 if k[-1] == 'f' else 3.8, CT + .2, 2)], 2)
    for i in range(3): A(f'door {i + 1}', 5, 'bronze caster', 'bronze', ((i - 1) * 1.12, 1.4, z1), [((f'door {i}',), ())], [((i - 1) * 1.12 + .25, 1.0, z1, 2)], 1)
    A('team', 5, 'crane crew', 'bronze', (0, 0, CT + 1.1), [(('team',), ())], [(.6, .2, CT + .85, 1), (2.3, -2.2, TH, 1), (2.6, -1.7, TH, 1)], 3, '', 'the last thing the crane lifts'); A('tablets', 5, 'bronze caster', 'bronze', (2.4, 1.6, TH), [(('tablets',), ('crane',))], [(2.8, 1.2, TH, 1)], 1)
    for lv in (1, 0): A(f'poles {lv + 1} away', 5, 'carpenter', '', (0, 1.7, TH), [((), tuple(f'poles {lv} {s}' for s in 'rbl'))], [(2.75, .6, TH if lv == 0 else z1 + .75, 1)], 1)
    A('walk wall', 5, 'mason', 'brick', (-3.7, 1.3, TH), [(('walk wall',), ())], [(-3.2, .6, TH, 3)], 2); A('walk posts', 5, 'mason', 'stone', (-2.86, 1.3, TH), [(('walk posts',), ()), (('walk frame',), ())], [(-2.5, .0, TH, 3)], 2); A('walk roof', 5, 'roofer', 'tiles', (-3.2, 1.3, TH + 1.1), [(('walk roof',), ('walk frame',))], [(-3.0, 0, TH + 1.1, 3)], 2)
    n = 0
    for ks in (('b0', 'b1', 'b2'), ('b3', 'b4', 'b5'), ('l0', 'l1', 'l2'), ('l3', 'l4', 'l5'), ('r5', 'r4'), ('r3', 'r2'), ('r1', 'r0'), ('f0',), ('f1',), ('f2',), ('f3',)): s = ks[0][0]; dx, dy, w = out[s]; x, y = mid[ks[len(ks) // 2]]; n += 1; A(f'plaster {ks[0]}', 5, 'plasterer', 'paint', (x, y, 0), [(tuple('bay ' + k for k in ks), tuple('brick ' + k for k in ks))], [(x + dx, y + dy, 0, w), (x + dx + .5 * abs(dy) * 2, y + dy - .4 * abs(dx), 0, w)], 1, 'arch bay', 'plaster of small stones, and what stands in the arch')
    A('altar', 5, 'mason', 'stone', (-1.95, -1.32, TH), [(('altar',), ())], [(-1.4, -1.5, TH, 1)], 1); A('rain stone', 5, 'digger', '', (2, -1.3, TH), [(('rain stone',), ())], [(1.4, -1.5, TH, 3)], 1, '', 'nobody cuts it')
    for i, y in ((1, .55), (2, 2.5)): A(f'tree {i}', 5, 'gardener', '', (3.15, y, TH), [((f'tree {i}',), ())], [(2.75, y - .3, TH, 1)], 1)
    for q, x, y in (('bl', -2, 4.3), ('br', 2, 4.3), ('fl', -2, -4.3), ('fr', 2, -4.3)): A('street ' + q, 5, 'mason', 'stone', (x, y * .9, 0), [(('street ' + q,), ('ground',) if q == 'fr' else ())], [(x, y, 0, 2 if y < 0 else 0)], 1)
    A('pots', 5, 'gardener', 'pottery', (0, -1.8, TH), [(('pots',), ())], [(.6, -1.6, TH, 1)], 1)
    A('traces', 6, 'roofer', 'tiles', (3.86, .85, 0), [(('traces',), ())], [(4.3, .6, 0, 1)], 1, '', 'years later: ivy, new tiles, a cat')
    for s, x in (('l', -2.6), ('r', 2.6)): A('goods ' + s, 6, 'carrier', 'pottery', (x, -3.8, 0), [(('goods ' + s,), ())], [(x, -4.35, 0, 2)], 1, '', 'the sellers come before the opening day')
    front = [k for k in g.final if k.startswith(('bay f', 'goods'))]
    g.other('stores', 'plaster b0', [*front, 'bay r0'], closed_bays); g.other('green', 'plaster b0', [k for k in g.final if k.startswith('goods')], green_bays)
    for who in ('minerva', 'hercules'): g.other(who, 'team', ['team'], lambda m, who=who: on_ridge(m, who), lambda m, who=who: by_altar(m, who))
    g.points += [('fire', -1.95, -1.32, TH + .36, 'altar', ''), ('smoke', -1.95, -1.32, TH + .7, 'altar', '')]
    g.open('cella b', 'beam bl', (-2.2, 3.2, 2.2, 3.32, CT)); g.open('cella l', 'beam bl', (CELLA[0], CELLA[1], CELLA[0] + .16, 3.2, CT)); g.open('cella r', 'beam bl', (CELLA[2] - .16, CELLA[1], CELLA[2], 3.2, CT)); g.open('cella f', 'beam fl', (CELLA[0], CELLA[1], CELLA[2], CELLA[1] + .16, CT))
    for q, (a, b) in edges((-TE + .1, -TE + .1, TE - .1, TE - .1)).items(): q != 'f' and g.open([p.id for p in g.parts if p.id.startswith('wall ' + q)][-1], {'b': 'parapet b l', 'l': 'parapet l', 'r': 'parapet r'}[q], (min(a[0], b[0]) - .05, min(a[1], b[1]) - .05, max(a[0], b[0]) + .05, max(a[1], b[1]) + .05, TH))
    return g
GROW['great_temple'] = grow_temple

# ---------- the circus, part by part ----------
CIRCUS_X = .3 # the middle line of the track on the plot of 6 x 12
def arc(r, z, a0, a1, step=.24, at=(0, 0), ry=None): # points along a bend, for the straw on it
    n = max(1, round(math.radians(a1 - a0) * r / step)); return [(at[0] + r * math.cos(math.radians(a0 + (a1 - a0) * (i + .5) / n)), at[1] + (ry or r) * math.sin(math.radians(a0 + (a1 - a0) * (i + .5) / n)), z) for i in range(n)]
def grow_circus():
    g = Growth('circus', 9); A = g.add; cx = CIRCUS_X; strips = (-2.4, -.4, 1.6, 3.6)
    put_ = lambda draw, x, y, rot=0: lambda m: (m.at(x, y, 0, rot), draw(m))
    own = lambda key, *d, **k: (g.draw(key, *d, **k), g.final.add(key))[0]
    curved = lambda x, y: math.hypot(x - cx, y + 3.4) < R + .001 or y > -3.4 and abs(x - cx) < R
    own('meadow', *[put_(lambda m, x=x, y=y: circus_turf(m, 1, (x + y) % 3), x * 2 - 2, y * 2 - 5) for x in range(3) for y in range(6)], keep=lambda x, y, z, mt: mt == 'gwTurf' or not curved(x, y))
    for i, y in enumerate((-4.5,) + strips):
        if i == 0: g.draw('cut 0', lambda m: (m.at(cx, -4.5), round_part(m, 0, R, 0, .006, 'gwLoose'))); g.draw('sand 0', lambda m: (m.at(cx, -4.5), round_part(m, 0, R, 0, .009, 'gwSand'))); own('track 0', put_(lambda m: circus_curve(m, 2, 0), cx, y), keep=lambda x, y, z, mt: curved(x, y)); continue
        g.draw(f'cut {i}', lambda m, y=y: (m.at(cx, y), m.box(-R, -1.01, 0, R, 1.01, .006, 'gwLoose'), [m.ball(-1.9 + (k * .83) % 3.8, -.9 + (k * .57) % 1.8, .01, .05, 'gwEarthL' if k % 2 else 'gwEarthD', .5, 6) for k in range(16)])); g.draw(f'sand {i}', lambda m, y=y: (m.at(cx, y), m.box(-R, -1.012, 0, R, 1.012, .009, 'gwSand'))); own(f'track {i}', put_(lambda m: circus_sand(m, 2, 0), cx, y))
    banks = {'curve': None} | {f'r{i}': (2.75, y, 0) for i, y in enumerate(strips)} | {'l0': (-2.15, 3.75, math.pi)}; earthy = lambda mt: 'gwLoose' if mt == 'gwTurf' else 'gwEarthL'; rail = lambda mt: mt in ('gwPlank', 'gwPlankD')
    for k, w in banks.items():
        d = put_(lambda m: circus_bank(m, 1, 0), *w) if w else put_(lambda m: circus_curve(m, 2, 0), cx, -4.5); on = (lambda x, y: True) if w else (lambda x, y: not curved(x, y))
        g.draw('earth ' + k, d, change=earthy, keep=lambda x, y, z, mt, on=on: on(x, y) and mt in ('gwTurf', 'gwTurfL') and z < .149); own('bank ' + k, d, keep=lambda x, y, z, mt, on=on: on(x, y) and not rail(mt)); own('rail ' + k, d, keep=lambda x, y, z, mt, on=on: on(x, y) and rail(mt))
    for i, y in enumerate((-3.2, 2.5)): g.draw(f'post {i}', put_(lambda m: circus_posts(m, 1, 0), cx, y))
    # The wall in the middle: five pieces of a tile and two round ends, with what stands on them.
    sy = -.1; ends = (-2.5, -1.5, -.5, .5, 1.5, 2.5); wall = put_(lambda m: circus_spina(m, 1, 0), cx, sy); cuts = [(1, sy + e) for e in ends[1:-1]]
    def spot_(x, y, z, mt):
        y -= sy; grass = mt in ('gwTurfD', 'gwTurfL')
        if abs(y) > 2.5: return ('cones ' if z > .345 else 'base ') + ('0' if y < 0 else '1')
        if z > .3065 or mt in ('waterS', 'clay', 'bark') or mt == 'travA' and z > .3: return 'top' if grass else 'altar' if y < -1.35 else 'tree' if y < -.72 else 'basin' if y < .1 else 'top'
        return f'wall {sum(y > e for e in ends[1:-1])}' if z < .301 else 'top'
    for k in ('base 0', 'base 1', 'cones 0', 'cones 1', 'altar', 'tree', 'basin', 'top', *[f'wall {i}' for i in range(5)]): own(k, wall, planes=cuts, keep=lambda x, y, z, mt, k=k: spot_(x, y, z, mt) == k)
    for i in range(5): a, b = sy + ends[i], sy + ends[i + 1]; g.draw(f'trench {i}', box(cx - .34, a, .009, cx + .34, b, .016, 'gwLoose')); g.draw(f'core {i}', box(cx - W, a, 0, cx + W, b, .26, 'brick'))
    for i, s in ((0, -1), (1, 1)): g.draw(f'round {i}', lambda m, s=s: (m.at(cx, sy), m.prism([(.42 * math.cos(math.pi * j / 14), s * (2.5 + .42 * math.sin(math.pi * j / 14))) for j in range(15)][::s], 0, .3, 'brick')))
    dy = 1.05; laps = put_(lambda m: circus_dolphins(m, 1, 0), cx, dy); foot = lambda y, z: z < .951 and abs(abs(y - dy) - 1.16) < .12
    own('beam posts', laps, keep=lambda x, y, z, mt: foot(y, z)); own('beam', laps, keep=lambda x, y, z, mt: z < 1.0701 and not foot(y, z))
    for i in range(7): own(f'dolphin {i}', laps, keep=lambda x, y, z, mt, i=i: z >= 1.0701 and min(6, max(0, round((y - dy + 1.08) / .36))) == i)
    # The gates: five piers, four arches, a flat roof, and the box of who starts the race.
    gy = 5.2; X = [-2.3 + 1.15 * i for i in range(5)]; gates = put_(lambda m: circus_gates(m, 1, 0), cx, gy); xs = [(0, cx + (a + b) / 2) for a, b in zip(X, X[1:])]
    def gate_(x, y, z, mt):
        x -= cx; y -= gy; i = min(3, max(0, int((x + 2.3) / 1.15)))
        if mt.startswith(('dove', 'gull', 'ink', 'snout', 'brim')) or mt == 'gwWater' or y < -.66 and z < .34 or abs(x - 2.12) < .1 and y < -.6 and z < .14: return 'gate 3' if x > 0 else 'gate 0'
        if z > 1.4705 and abs(x) < .72 and mt != 'gwWorn': return 'judge ' + ('roof' if z > 2.262 or mt.startswith(('tile', 'house', 'under')) else 'posts' if z > 1.8 or mt == 'gwPlankD' else 'box')
        if z > 1.4705: return 'parapet ' + ('l' if x < 0 else 'r')
        if z > 1.4195: return 'roof ' + ('l' if x < 0 else 'r')
        if mt in PARTIES and z > 1.2 or mt == 'gwPlankD' and z > 1.21: return f'colour {i}'
        if mt in ('gwPlank', 'gwPlankD', 'dark') or mt in PARTIES: return f'gate {i}'
        return 'sill' if z < .021 else f'pier {min(range(5), key=lambda i: abs(x - X[i]))}'
    for k in ('judge roof', 'judge posts', 'judge box', 'parapet l', 'parapet r', 'roof l', 'roof r', 'sill', *[f'{n} {i}' for n in ('colour', 'gate') for i in range(4)], *[f'pier {i}' for i in range(5)]): own(k, gates, planes=xs + [(0, cx)], keep=lambda x, y, z, mt, k=k: gate_(x, y, z, mt) == k)
    for i, x in enumerate(X):
        for h, nm in ((.5, 'low'), (1.0, 'high')): g.draw(f'brick {nm} {i}', box(cx + x - .1, gy - .55, .02, cx + x + .1, gy + .6, h, 'brick'))
        if i == 4: break
        def centre(m, x=x):
            m.at(cx + x + .575, gy); P = [(-.46 * math.cos(math.pi * j / 9), .74 + .4 * math.sin(math.pi * j / 9)) for j in range(10)]
            for y in (-.48, .5): [m.rod((a, y, z), (b, y, w), .03, None, 'gwPlankL', 5) for (a, z), (b, w) in zip(P, P[1:])]; [m.rod((q, y, .02), (q, y, .76), .028, None, 'gwPlankD', 6) for q in (-.42, .42)]
        def arch(m, x=x, i=i):
            m.at(cx + x + .575, gy); q = .475
            for j in range(10): a, b = -q + q * j / 5, -q + q * (j + 1) / 5; z = .78 + .38 * math.sqrt(max(0, 1 - ((a + b) / 2 / q) ** 2)); [m.box(a, y0, z, b, y1, 1.4, 'brick') for y0, y1 in ((-.55, -.43), (.48, .6))]
            m.box(-.675 if i == 0 else -.575, -.47, 1.24, .675 if i == 3 else .575, .6, 1.41, 'brick'); m.box(-.675, -.55, 1.0, -.475, .6, 1.24, 'brick'); i == 3 and m.box(.475, -.55, 1.0, .675, .6, 1.24, 'brick')
        g.draw(f'centre {i}', centre); g.draw(f'arch {i}', arch)
    # The stands: timber in three bays, stone in four, and five rows of seats each.
    ty, by = -1.9, 1.3; timber = put_(lambda m: circus_stand(m, 1, 0), -2.45, ty); stone_ = put_(lambda m: circus_stand(m, 1, 1), -2.45, by); row = lambda x: min(4, max(0, int((.43 - (x + 2.45)) / DEEP))); front = lambda x: x + 2.45 > .4295
    def timber_(x, y, z, mt):
        if front(x) or mt in ('gwWhite', 'gwCream'): return 'front timber'
        if mt == 'gwNewWood': return 'bench 2'
        if mt == 'gwPlankD' or x + 2.45 < -.47 and mt == 'gwPlank': return f'frame {min(2, max(0, int(y - ty + 1.5)))}'
        return f'bench {row(x)}' if mt in ('gwPlank', 'gwPlankL') else 'ladder timber'
    for k in ('front timber', 'ladder timber', *[f'frame {i}' for i in range(3)], *[f'bench {i}' for i in range(5)]): own(k, timber, planes=[(1, ty - .5), (1, ty + .5)], keep=lambda x, y, z, mt, k=k: timber_(x, y, z, mt) == k)
    def stone_part(x, y, z, mt):
        if front(x): return 'front stone'
        return f'back {min(3, max(0, int((y - by + 1.5) / .75)))}' if x + 2.45 < -.36 or mt in ('dark', 'gwSandD') else f'row {row(x + .001)}'
    bays = [(1, by - .75), (1, by), (1, by + .75)]
    for k in ('front stone', *[f'back {i}' for i in range(4)], *[f'row {i}' for i in range(5)]): own(k, stone_, planes=bays, keep=lambda x, y, z, mt, k=k: stone_part(x, y, z, mt) == k)
    for i in range(4): g.draw(f'back brick {i}', stone_, planes=bays + [(2, .5)], change=lambda mt: mt if mt in ('dark', 'gwSandD') else 'brick', keep=lambda x, y, z, mt, i=i: stone_part(x, y, z, mt) == f'back {i}' and z < .5)
    g.draw('fill', box(-2.33, by - 1.42, .0, -2.06, by + 1.42, .24, 'rubble'))
    # Beside the work.
    g.cords(2.95, 5.95)
    for q, e in edges((-2.12, 4.6, 2.72, 5.86)).items(): q in 'rb' and (g.scaffold(0, q, e, 'sand 4', 0, .1), g.places.__setitem__('poles ' + q, g.places.pop(f'poles 0 {q}')), g.geo.__setitem__('poles ' + q, g.geo.pop(f'poles 0 {q}')), g.aside.__setitem__('poles ' + q, g.aside.pop(f'poles 0 {q}')))
    for key, piece, x, y in (('sandheap', 'sand', 2.35, -5.45), ('bricks', 'brick', 2.25, -5.6), ('wood', 'wood', 2.1, -5.65), ('stone', 'stone', 2.15, -5.6)): g.heaps(key, piece, x, y)
    # ---- 1 the track
    A('stakes', 1, 'surveyor', '', (0, 0, 0), [(('meadow',), ()), (tuple('cord ' + s for s in 'frbl'), ())], [(-3.2, -4.0, 0, 2), (3.2, 2.0, 0, 1), (.3, -6.3, 0, 2)], 3)
    ys = (-4.4,) + strips; at_ = lambda k: (2.75, banks[k][1]) if k[0] == 'r' else (-2.15, 3.75) if k == 'l0' else (cx, -5.8)
    for i in (4, 3, 2, 1, 0): A(f'cut {i}', 1, 'digger', 'earth', (cx, ys[i], 0), [((f'cut {i}',), ())], [(cx - 1.2, ys[i] + .2, 0, 3), (cx + .3, ys[i] - .3, 0, 1), (cx + 1.5, ys[i] + .4, 0, 2)], 3, 'two tiles of the track', 'the turf goes to the bank')
    for k in ('l0', 'r3', 'r2', 'r1', 'r0', 'curve'): x, y = at_(k); A('bank ' + k, 1, 'digger', 'earth', (x, y, 0), [(('earth ' + k,), {'r3': ('cord r',), 'l0': ('cord l',), 'curve': ('cord f',)}.get(k, ())), (('bank ' + k,), ('earth ' + k,))], [(x + (.5 if x > 1 else -.5), y, 0, 1 if x > 1 else 3), (x + (.5 if x > 1 else .6), y - .6, 0, 1)], 2, 'bank of two tiles', 'loose earth, then grass')
    for i, new, old in ((4, ('sandheap 3',), ('cord b',)), (3, (), ()), (2, ('sandheap 2',), ('sandheap 3',)), (1, ('sandheap 1',), ('sandheap 2',)), (0, (), ('sandheap 1',))): A(f'sand {i}', 1, 'carrier', 'earth', (cx, ys[i], 0), [((f'sand {i}',) + new, (f'cut {i}',) + old)], [(cx - 1.0, ys[i] + .1, 0, 3), (cx + 1.2, ys[i] - .3, 0, 2)], 2, 'two tiles of the track')
    A('posts', 1, 'carpenter', 'wood', (cx, -3.2, 0), [(('post 0',), ()), (('post 1',), ())], [(cx + .4, -3.4, 0, 1), (cx + .4, 2.3, 0, 1)], 1, '', 'the first race can be run')
    for k in ('l0', 'r3', 'r2', 'r1', 'r0', 'curve'): x, y = at_(k); A('rail ' + k, 1, 'carpenter', 'wood', (x, y, 0), [(('rail ' + k,), ())], [(x + (.45 if x > 1 else -.5), y, 0, 1 if x > 1 else 3)], 1, 'rail of two tiles')
    # ---- 2 the wall
    A('bricks come', 2, 'carrier', 'brick', (2.2, -5.6, 0), [(('bricks 3',), ())], [(1.5, -6.3, 0, 1)], 1, 'heap')
    for i in range(5): y = sy + ends[i] + .5; A(f'wall {i + 1}', 2, 'mason', 'brick', (cx, y, 0), [((f'trench {i}',), ('post 0', 'post 1') if i == 0 else ()), ((f'core {i}',) + (('bricks 2',) if i == 2 else ()), (f'trench {i}',) + (('bricks 3',) if i == 2 else ()))], [(cx + .6, y - .2, 0, 1), (cx + .5, y + .4, 0, 1)], 2, 'tile of the wall', 'a trench, then brick')
    for i, y in ((0, -2.9), (1, 2.7)): A(f'round {i + 1}', 2, 'mason', 'brick', (cx, y, 0), [((f'round {i}',) + (('bricks 1',) if i == 0 else ()), ('bricks 2',) if i == 0 else ('bricks 1',))], [(cx + .7, y - .1, 0, 1)], 2, 'half round')
    for i in range(5): y = sy + ends[i] + .5; A(f'plaster {i + 1}', 2, 'plasterer', 'paint', (cx, y, 0), [((f'wall {i}',), (f'core {i}',))], [(cx + .55, y, 0, 1)], 1, 'tile of the wall')
    for i, y in ((0, -2.9), (1, 2.7)): A(f'cones {i + 1}', 2, 'crane crew', 'stone', (cx, y, .3), [((f'base {i}',), (f'round {i}',)), ((f'cones {i}',), ())], [(cx + .8, y - .2, 0, 1), (cx + .9, y + .3, 0, 1)], 2, 'three cones')
    for k, who, y in (('top', 'gardener', 0), ('altar', 'mason', -1.7), ('basin', 'mason', -.5), ('tree', 'gardener', -1.15)): A(k, 2, who, 'stone' if who == 'mason' else '', (cx, y, .3), [((k,), ())], [(cx + .5, y - .1, 0, 1)], 1)
    A('beam posts', 2, 'mason', 'stone', (cx, dy, .3), [(('beam posts',), ())], [(cx + .5, dy - 1.0, 0, 1), (cx + .5, dy + 1.0, 0, 1)], 1); A('beam', 2, 'crane crew', 'stone', (cx, dy, .95), [(('beam',), ())], [(cx + .6, dy - .5, 0, 1), (cx + .6, dy + .4, 0, 1)], 2)
    for i in range(7): y = dy - 1.08 + .36 * i; A(f'dolphin {i + 1}', 2, 'bronze caster', 'bronze', (cx, y, 1.1), [((f'dolphin {i}',), ())], [(cx + .5, y, 0, 1)], 1, 'dolphin')
    # ---- 3 the gates
    A('sill', 3, 'digger', 'earth', (cx, gy, 0), [(('sill', 'wood 3'), ())], [(cx - 1, 4.4, 0, 0)], 1)
    for i, x in enumerate(X): A(f'pier {i + 1}', 3, 'mason', 'brick', (cx + x, gy, 0), [((f'brick low {i}',), ()), ((f'brick high {i}',), (f'brick low {i}',))], [(cx + x + .3, 4.35, 0, 0), (cx + x - .3, 4.4, 0, 0)], 2, 'pier', 'to the knee, then to the arch')
    g.shelter = [('cover', 1, 2.15, -5.55, 0, 0)]; [g.open(f'pier {i + 1}', 'arch 1', (cx + x - .1, gy - .55, cx + x + .1, gy + .6, 1.0)) for i, x in enumerate(X)]; [g.open(f'wall {i + 1}', f'plaster {i + 1}', (cx - W, sy + ends[i], cx + W, sy + ends[i + 1], .26)) for i in range(5)]
    A('poles', 3, 'carpenter', 'wood', (2.8, gy, 0), [(('poles r', 'poles b'), ())], [(3.2, 5.0, 0, 1)], 1, 'bay of poles')
    for i in range(4): x = cx + X[i] + .575; A(f'arch {i + 1}', 3, 'mason', 'brick', (x, gy, .8), [((f'centre {i}',) + (('wood 2',) if i == 1 else ()), ('wood 3',) if i == 1 else ()), ((f'arch {i}',), ()), ((), (f'centre {i}',))], [(x, 4.35, 0, 0), (x + .4, 4.4, 0, 0)], 3, 'arch', 'wood below, brick over it, the wood goes')
    for s, x in (('l', -1.2), ('r', 1.2)): A('roof ' + s, 3, 'mason', 'stone', (cx + x, gy, 1.42), [(('roof ' + s,), ())], [(cx + x, gy + .1, 1.42, 0)], 1); A('parapet ' + s, 3, 'mason', 'brick', (cx + x, gy, 1.47), [(('parapet ' + s,), ())], [(cx + x, gy + .1, 1.47, 0)], 1)
    for k, who, l in (('judge box', 'mason', 'brick'), ('judge posts', 'carpenter', 'wood'), ('judge roof', 'roofer', 'tiles')): A(k, 3, who, l, (cx, gy, 1.5), [((k,), ())], [(cx + .9, gy, 1.47, 1)], 2)
    for i in range(5): A(f'plaster gate {i + 1}', 3, 'plasterer', 'paint', (cx + X[i], gy, 0), [((f'pier {i}',), (f'brick high {i}',) + ((f'arch {i - 1}',) if i else ()))], [(cx + X[i] + .3, 4.35, 0, 0)], 1, 'pier')
    for i in range(4): x = cx + X[i] + .575; A(f'gate {i + 1}', 3, 'carpenter', 'wood', (x, 4.65, 0), [((f'gate {i}',) + (('wood 1',) if i == 1 else ()), ('wood 2',) if i == 1 else ())], [(x + .1, 4.25, 0, 0)], 1, 'gate'); A(f'colour {i + 1}', 3, 'painter', 'paint', (x, 4.65, 1.3), [((f'colour {i}',), ())], [(x + .1, 4.25, 0, 0)], 1, 'field in the colour of a quarter')
    A('poles away', 3, 'carpenter', '', (2.8, gy, 0), [((), ('poles r', 'poles b'))], [(3.2, 5.0, 0, 1)], 1)
    # ---- 4 and 5 seats
    for i in (2, 1, 0): A(f'frame {i + 1}', 4, 'carpenter', 'wood', (-2.5, ty - 1 + i, 0), [((f'frame {i}',), ('wood 1',) if i == 0 else ())], [(-1.7, ty - 1.1 + i, 0, 3), (-1.6, ty - .7 + i, 0, 3)], 2, 'bay of a stand')
    for i in range(5): A(f'bench {i + 1}', 4, 'carpenter', 'wood', (-2.1 - DEEP * i, ty, .3 + UP * i), [((f'bench {i}',), ())], [(-2.1 - DEEP * i, ty - .6, .3 + UP * i, 1), (-2.1 - DEEP * i, ty + .7, .3 + UP * i, 1)], 1, 'row of planks')
    A('front timber', 4, 'carpenter', 'wood', (-1.95, ty, 0), [(('front timber',), ())], [(-1.55, ty, 0, 3)], 1)
    if g.geo['ladder timber']: A('ladder', 4, 'carpenter', 'wood', (-3.1, ty, 0), [(('ladder timber',), ())], [(-3.3, ty, 0, 3)], 1)
    A('stone comes', 5, 'carrier', 'stone', (2.1, -5.6, 0), [(('stone 3',), ())], [(1.4, -6.3, 0, 1)], 1, 'heap')
    for i in (3, 2, 1, 0): y = by - 1.125 + .75 * i; A(f'back {i + 1}', 5, 'mason', 'brick', (-2.9, y, 0), [((f'back brick {i}',), ()), ((f'back {i}',), (f'back brick {i}',))], [(-1.7, y, 0, 3), (-1.6, y + .3, 0, 3)], 2, 'arch bay', 'to the knee, then with its arch')
    A('fill', 5, 'digger', 'earth', (-2.2, by, 0), [(('fill',), ())], [(-1.6, by - .5, 0, 3)], 1)
    for i in range(5): new, old = {1: (('stone 2',), ('stone 3',)), 3: (('stone 1',), ('stone 2',)), 4: ((), ('stone 1', 'fill'))}.get(i, ((), ())); A(f'row {i + 1}', 5, 'crane crew', 'stone', (-2.1 - DEEP * i, by, .3 + UP * i), [((f'row {i}',) + new, old)], [(-2.1 - DEEP * i, by - .6, .3 + UP * i, 1), (-1.6, by + .4, 0, 3)], 2, 'row of stone')
    A('front stone', 5, 'plasterer', 'paint', (-1.95, by, 0), [(('front stone',), ())], [(-1.55, by, 0, 3)], 1)
    for i in (4, 3, 2, 1, 0): A(f'track {i + 1}', 5, 'digger', '', (cx, ys[i], 0), [((f'track {i}',), (f'sand {i}',))], [(cx + 1.4, ys[i], 0, 1), (cx - 1.4, ys[i], 0, 3)], 1, 'two tiles of the track', 'rolled, raked, and driven on')
    g.final = {k for k in g.final if g.geo[k]}; has = lambda *w: [k for k in g.final if k.startswith(w)]
    g.layers = {'spina': has('base', 'cones', 'altar', 'tree', 'basin', 'top', 'wall', 'beam', 'dolphin'), 'gates': has('judge', 'parapet', 'roof', 'pier', 'colour', 'gate'), 'stands': has('front', 'ladder', 'frame', 'bench', 'back', 'row'), 'bank': has('bank', 'rail')} # what a team can be behind
    for n in range(2, 9): g.look(f'laps {n - 1}', 'spina', has('dolphin'), lambda m, n=n: (m.at(cx, dy), kept(m, lambda q: circus_dolphins(q, n, 0), lambda x, y, z, mt: z >= 1.0701)))
    g.look('gates open', 'gates', has('gate '), lambda m: (m.at(cx, gy), kept(m, lambda q: circus_gates(q, 2, 0), lambda x, y, z, mt: mt in ('gwPlank', 'gwPlankD', *PARTIES) and z < 1.0 and abs(x) < 2.2)))
    for n in (1, 2, 3):
        for move in (0, 1): g.look(f'guests {n}{"ab"[move]}', 'stands', [], lambda m, n=n, move=move: guests(m, [((-2.45 + .43 - DEEP * i - .07, c, .3 + UP * i), 1.36, c > 0) for c in (ty, by) for i in range(5)], n / 3, move))
    g.points.append(('fire', cx, sy - 1.62, .66, 'altar', '')); g.race = dict(middle=[cx, sy], wall=[-2.92, 2.92], turns=[-3.4, 2.9], lanes=[.52, 1.02, 1.42, 1.86], start=[[round(cx + x + .575, 3), 4.5] for x in X[:4]]); return g
GROW['circus'] = grow_circus

# ---------- the other nine: zones of the finished work, in the order in which they are built ----------
def clip(P, top, lid=False, square=False): # what is built so far: everything below a height, closed on top as a wall is while they lay it. lid: only that top
    out, edges, share = {}, {}, {}
    for mt, (V, F) in P.items():
        for f in F:
            p = [tuple(V[i]) for i in f]
            if min(v[2] for v in p) >= top - 1e-4: continue
            q = p if max(v[2] for v in p) <= top + 1e-4 else next((q for q in cut(p, 2, top) if sum(v[2] for v in q) / len(q) < top), None)
            if not q: continue
            lid or into(out, mt, [q]); e = [tuple(round(c, 3) for c in v[:2]) for v in q if abs(v[2] - top) < 1e-4]
            if len(e) == 2 and e[0] != e[1]: edges.setdefault(e[0], set()).add(e[1]); edges.setdefault(e[1], set()).add(e[0]); share[mt] = share.get(mt, 0) + math.dist(*e)
    if not share: return out
    mt = max(share, key=share.get) # the edges of all materials together make the outline of the top
    while edges:
        a = min(edges, key=lambda k: (len(edges[k]) != 1, k)); loop = [a]; shut = False
        while edges.get(loop[-1]):
            b = edges[loop[-1]].pop(); edges.get(b, set()).discard(loop[-1])
            if b == loop[0]: shut = True; break
            loop.append(b)
        [edges.pop(v) for v in set(loop) if not edges.get(v, True)]
        if len(loop) > 2 and shut and not square: into(out, mt, [[(*v, top - .0005) for v in loop]])
    if square: x0, x1, y0, y1 = (f(v[i] for q in out.values() for v in q[0] if abs(v[2] - top) < 1e-3) for i in (0, 1) for f in (min, max)); into(out, mt, [[(x0, y0, top - .0005), (x1, y0, top - .0005), (x1, y1, top - .0005), (x0, y1, top - .0005)]])
    return out
class Zones(Growth): # rule(x, y, z, material) gives the zone of a face
    def __init__(s, name, size, draw, rule, planes=(), plot=None, ground='siteE'):
        super().__init__(name, size); s.finish(draw, rule, planes); s.plot = plot or (size / 2 - .02,) * 2; a, b = s.plot; s.kit = []; s.lids = []; s.square = False
        if ground: s.draw('site', box(-a, -b, 0, a, b, .01, ground))
        s.cords(a, b)
        s.add('stakes', 1, 'surveyor', '', (0, 0, 0), [(('site',) if ground else (), ()), (tuple('cord ' + q for q in 'frbl'), ())], [(-a * .6, -b - .4, 0, 2), (a * .5, -b - .35, 0, 1)], 3)
    def check(s): a, b = s.parts[-1].states[-1]; s.parts[-1].states[-1] = (a, tuple(b) + tuple(s.lids)); s.lids = []; return super().check()
    def uncord(s): s.parts[-1].states[-1] = (s.parts[-1].states[-1][0], s.parts[-1].states[-1][1] + tuple('cord ' + q for q in 'frbl'))
    def span(s, k): V = [v for W, _ in s.geo[k].values() for v in W]; return [f(v[i] for v in V) for i in range(3) for f in (min, max)]
    def crew(s, k, low): # two men on the outer side of the part, and one on top of it when it is high
        x0, x1, y0, y1, z0, z1 = s.span(k); x, y = (x0 + x1) / 2, (y0 + y1) / 2; near = abs(y / max(.1, s.plot[1])) > abs(x / max(.1, s.plot[0]))
        men = [(x - .25, y0 - .4 if y <= 0 else y1 + .3, low, 2 if y <= 0 else 0), (x + .3, y0 - .45 if y <= 0 else y1 + .35, low, 2 if y <= 0 else 0)] if near else [(x1 + .4 if x > 0 else x0 - .35, y - .25, low, 1 if x > 0 else 3), (x1 + .45 if x > 0 else x0 - .3, y + .3, low, 1 if x > 0 else 3)]
        if z0 > low + .7: men = men[:1] + [(x, y - .2, z0, 2)]
        return men
    def raw(s, k, name, paint, top=None, keep=None): P = {}; [into(P, paint if isinstance(paint, str) else paint(mt), [[V[i] for i in f] for f in F]) for mt, (V, F) in s.geo[k].items() if keep is None or keep(mt)]; s.geo[name] = clip(P, top, False, s.square) if top else P; return name
    def build(s, k, stage, who, load, paint=None, steps=(), low=0, days=2, piece='', note='', takes=(), keep=None, id=None): # raw courses, and the finished face of the same thing when there is no paint to come
        z0, z1 = s.span(k)[4:]; names = [s.raw(k, f'{k} up {i}', paint or (lambda mt: mt), z0 + (z1 - z0) * q, keep) for i, q in enumerate(steps)]
        last = s.raw(k, f'{k} raw', paint, None, keep) if paint else k; L = clip(s.geo[last], z1 - .014, True) if steps and not s.square else {}; seq = names + [last]; seq = [n for n in seq if s.geo[n]]
        x0, x1, y0, y1, *_ = s.span(k); states = [((n,), (seq[i - 1],) if i else tuple(takes)) for i, n in enumerate(seq)]; L and (s.geo.__setitem__(f'{k} lid', L), s.lids.append(f'{k} lid'), states.__setitem__(-1, (states[-1][0] + (f'{k} lid',), states[-1][1]))); s.add(id or k, stage, who, load, ((x0 + x1) / 2, (y0 + y1) / 2, z0), states, s.crew(k, low), days, piece, note)
    def face_(s, k, stage, who='plasterer', load='paint', low=0, days=1, piece='', takes=(), note=''): x0, x1, y0, y1, z0, _ = s.span(k); s.add('finish ' + k, stage, who, load, ((x0 + x1) / 2, (y0 + y1) / 2, z0), [((k,), (f'{k} raw',) + tuple(takes))], s.crew(k, low), days, piece, note)
    def poles(s, rect, lifts, below, z=0): # lifts of poles round a body
        for i in range(len(lifts)): [s.scaffold(i, q, e, below, z + LIFT * i, .14) for q, e in edges(rect).items()]
    def up(s, i, stage, z=0): r_ = s.plot; s.add(f'poles {i + 1}', stage, 'carpenter', 'wood', (0, 0, z), [(tuple(f'poles {i} {q}' for q in 'frbl'), ())], [(r_[0] * .4, -r_[1] - .2, 0, 2), (-r_[0] * .3, -r_[1] - .25, 0, 2)], 1, 'bay of poles')
    def down(s, i, stage): r_ = s.plot; s.add(f'poles {i + 1} away', stage, 'carpenter', '', (0, 0, 0), [((), tuple(f'poles {i} {q}' for q in 'frbl'))], [(r_[0] * .4, -r_[1] - .2, 0, 2)], 1)
    def heap_(s, what, x, y, stage): # a heap at the near edge: three sizes, smaller as it is used
        s.heaps(what, what, x + .4, y + .1, side='f' if y < 0 else 'b')
        s.add(what + ' comes', stage, 'carrier', what, (x, y, 0), [((what + ' 3',), ())], [(x - .5, y - .35, 0, 3)], 1, 'heap')
    def use(s, what, n): p = s.parts[-1]; a, b = p.states[-1]; p.states[-1] = (a + ((f'{what} {n}',) if n else ()), b + (f'{what} {n + 1}',)) # the last part has used some of it
stone_ = lambda mt: 'gwLimeL' if mt in ('gwLimeL', 'gwMarble', 'travL', 'pearl') else 'gwLime'
marble_ = lambda mt: 'gwRawM'
brick_ = lambda mt: 'brick'
LIVES = ('dove', 'gull', 'ink', 'snout', 'brim', 'dog', 'cat', 'fur', 'hair', 'face')
lives = lambda mt: mt.startswith(LIVES)
half_ = lambda x: 'l' if x < 0 else 'r'

def grow_arch():
    def rule(x, y, z, mt):
        s = half_(x)
        if lives(mt) or mt in ('thatch', 'thatchD', 'gwWhite', 'gwHair', 'gwTurfL', 'gwTurfD', 'gwRain', 'leather') and not (.6 < z < 1.45 and abs(y) > .55 and mt in ('gwHair',) and abs(abs(x) - 1.085) < .25) and not (2.1 < z < 2.75 and mt == 'gwHair' and abs(y) > .44) or abs(x) > 1.56 and (mt in ('gwPlank', 'gwPlankD', 'gwSail', 'gwWine', 'rope', 'gwStep', 'gwStraw', 'gwOchre', 'gwDark', 'gwLeafD') and z < 1.8 or mt == 'gwFired' and x > 1.6) or abs(x) > 1.7 and z > .021 or mt in ('lettuce', 'lettuceL') or z > ATOP + .0125 and not mt.startswith('gwBronze') and mt != 'gwGreyM' and not (mt == 'gwLimeL' and z < ATOP + .084) or mt == 'gwRiser' and z > .03 or mt == 'gwWine' and z < .6: return 'life'
        if z < .0216: return 'street'
        if z > ATOP + .0201: return 'furrow'
        if abs(x) > 1.4495 and z > ATTIC + .06 and (mt.startswith('gwBronze') or mt in PARTIES or mt == 'gwCream'): return 'shields ' + s
        if z > ATTIC + .0045: return ('deed ' + str(min(2, max(0, int((x + 1.425) / .95)))) + ('f' if y < 0 else 'b')) if ATTIC + .085 < z < ATOP - .125 and abs(y) > .4501 and abs(x) < 1.42 else 'top' if z > ATOP - .101 else f'attic {min(2, max(0, int((x + 1.45) / .967)))}'
        if z > ATTIC - .1005 or z > ATTIC - .215 and (abs(y) > .59 or abs(x) > 1.59) and mt in ('gwBlueD', 'gwGilt', 'gwArchRed'): return 'cornice'
        if mt == 'gwYellowM' or abs(y) > .56 and min(abs(abs(x) - q) for q in (.75, 1.42)) < .115 and z > .3: return f"column {min(range(4), key=lambda i: abs(x - (-1.42, -.75, .75, 1.42)[i]))}{'f' if y < 0 else 'b'}"
        if abs(y) > .55 and .6 < z < 1.45 and .8 < abs(x) < 1.35: return f"picture {s}{'f' if y < 0 else 'b'}"
        if z < .3005: return 'foot ' + s
        if z < SPRING - .001: return 'pier ' + s
        if abs(x) < .8 and z < 2.0 and math.hypot(x, z - SPRING) < .83: return f'vault {min(4, int(math.degrees(math.atan2(z - SPRING, x)) / 36.01))}'
        return 'shoulder ' + s
    g = Zones('great_arch', 3, lambda m: great_arch(m, 5, 0), rule, [(0, q) for q in (-.483, 0, .483, .62, -.62)] + [(2, SPRING)], (1.94, .94)); A = g.add; g.poles((-1.62, -.62, 1.62, .62), (1.15, 2.05), 'foot r')
    g.draw('centre', lambda m: ([[m.rod((-.6 * math.cos(math.pi * i / 10), y, SPRING - .02 + .58 * math.sin(math.pi * i / 10)), (-.6 * math.cos(math.pi * (i + 1) / 10), y, SPRING - .02 + .58 * math.sin(math.pi * (i + 1) / 10)), .028, None, 'gwPlankL', 5) for i in range(10)] for y in (-.42, 0, .42)], [m.rod((q, y, 0), (q, y, SPRING), .034, None, 'gwPlankD', 6) for q in (-.52, .52) for y in (-.42, .42)]))
    g.heap_('stone', -1.9, -1.3, 1); g.uncord()
    for s in 'lr': g.build('foot ' + s, 1, 'mason', 'stone')
    for s in 'lr': g.build('pier ' + s, 1, 'mason', 'stone', None, (.35, .7), piece='pier', note='course by course'); s == 'r' and g.use('stone', 2)
    g.up(0, 2); A('centre', 2, 'carpenter', 'wood', (0, 0, 0), [(('centre',), ())], [(.2, -1.2, 0, 2), (-.3, -1.25, 0, 2)], 2)
    for k in (0, 4, 1, 3, 2): g.build(f'vault {k}', 2, 'crane crew', 'stone', id=f'vault {k + 1}', piece='stones of the vault', note='from both sides, the middle one last')
    g.use('stone', 1); g.parts[-1].states.append(((g.draw('rubble', lambda m: m.box(-1.42, -.44, SPRING + .62, 1.42, .44, ATTIC - .094, 'rubble')),), ('centre',))); g.lids.append('rubble'); [g.build('shoulder ' + s, 2, 'mason', 'stone') for s in 'lr']; g.up(1, 2); g.build('cornice', 2, 'crane crew', 'stone', lambda mt: 'gwLimeL')
    for i in range(3): g.build(f'attic {i}', 2, 'mason', 'stone', lambda mt: 'gwLime')
    g.use('stone', 0); g.build('top', 2, 'mason', 'stone')
    for f in 'fb':
        for i in range(4): g.build(f'column {i}{f}', 3, 'crane crew', 'marble', piece='half column')
    for f in 'fb':
        for i in range(3): k = f'deed {i}{f}'; g.build(k, 3, 'sculptor', 'marble', marble_, piece='picture', note='pale as it was cut'); g.face_(k, 3, 'painter', piece='picture')
        for s in 'lr': k = f'picture {s}{f}'; g.build(k, 3, 'sculptor', 'marble', marble_, piece='picture'); g.face_(k, 3, 'painter', piece='picture')
    for i in range(3): g.face_(f'attic {i}', 3, 'painter', piece='field of the attic')
    g.face_('cornice', 3, 'painter', note='a blue band, and letters of gilded bronze'); [g.build('shields ' + s, 3, 'bronze caster', 'marble', note='two of the four quarters') for s in 'lr']; g.build('furrow', 3, 'crane crew', 'marble', note='two oxen and a man draw the first furrow of this town')
    for w in ('welcome', 'year'): g.other(w, 'finish deed 1b', ['deed 1f', 'deed 1b'], lambda m, w=w: arch_words(m, w))
    g.down(1, 3); g.down(0, 3); g.build('street', 3, 'mason', 'stone', takes=('site',)); g.build('life', 4, 'carrier', '', id='years later', note='a nest, a cobbler, notices'); g.shelter = [('cover', 1, -1.45, -1.2, 0, 0)]; [g.open('pier ' + s, 'centre', (x0, -.57, x0 + .95, .56, 1.12)) for s, x0 in (('l', -1.57), ('r', .62))]; g.open('attic 2', 'top', (-1.4, -.7, 1.4, -.5, 2.68), (-1.4, .5, 1.4, .7, 2.68)); return g

def grow_altar():
    C0 = {'gwMarble', 'gwRawM', 'gwLimeL', 'gwLimeD'}
    def rule(x, y, z, mt):
        q = ('b' if y > 0 else 'f') + half_(x)
        if lives(mt) or mt in ('clay', 'samian') or mt == 'gwMarble' and y < -1.2235 and .6 < z < .9 or z < .1 and (max(abs(x), abs(y)) > 1.6 and mt in ('bark', 'gwLimeD')) or mt in ('cypress', 'leafB', 'leafA', 'bark') or (z < .45 and mt in ('gwWine', 'gwStraw', 'gwLimeL') and (y < -1.35 or y > 1.35) and abs(x) > .45 and mt != 'gwLimeL') or mt == 'gwLimeD' and abs(y) > 1.8: return 'life'
        if z < .013 and max(abs(x), abs(y) + .2) > 1.77 and mt in ('gwTurf', 'gwTurfD', 'gwTurfL', 'gwPave'): return 'grass'
        if z < AZ - .001: return f'step {min(2, int(z / .1201))} ' + q
        if z < AZ + .013 and max(abs(x) / 1.44, abs(y) / 1.24) < 1 and mt == 'gwPave': return 'floor'
        if abs(x) < .7 and -.75 < y < .75: return 'table'
        if z < AZ + .0005: return f'step 2 {q}'
        s = 'f' if y < -1.05 and abs(x) < 1.5 and (abs(y) / 1.22 > abs(x) / 1.42 or y < -1.09) else 'b' if y > 1.05 and (abs(y) / 1.22 > abs(x) / 1.42 or y > 1.09) else 'l' if x < 0 else 'r'
        return f"wall {s}{('l' if (x if s in 'fb' else y) < 0 else 'r')}"
    g = Zones('peace_altar', 4, lambda m: peace_altar(m, 5, 0), rule, ((0, 0), (1, 0)), (1.98, 1.98), None); A = g.add; g.draw('meadow', lambda m: m.add([(-1.98, -1.98, 0), (1.98, -1.98, 0), (1.98, 1.98, 0), (-1.98, 1.98, 0)], [(0, 1, 2, 3)], 'gwTurf')); g.parts[0].states[0] = (('meadow',), ()); g.heap_('stone', -1.9, -1.95, 1); g.uncord()
    for i in range(3): [g.build(f'step {i} {q}', 1, 'mason', 'stone', piece='quarter of a step', id=f'step {i + 1} {q}') for q in ('bl', 'br', 'fl', 'fr')]; i < 2 and g.use('stone', 2 - i)
    g.build('floor', 1, 'mason', 'stone'); g.use('stone', 0); g.build('table', 2, 'mason', 'marble', stone_, (.45,)); g.face_('table', 2); g.poles((-1.75, -1.55, 1.75, 1.55), (1.05,), 'floor'); g.heap_('marble', .9, -1.95, 3); W8 = [a + b for a in 'blrf' for b in 'lr']; block = lambda mt: mt in C0
    for n, w in enumerate(W8): g.build('wall ' + w, 3, 'mason', 'marble', marble_, (.4, .75), .36, piece='wall', keep=block, note='smooth blocks'); n in (2, 5) and g.use('marble', 2 if n == 2 else 1)
    g.use('marble', 0); g.up(0, 4)
    for w in W8: k = 'wall ' + w; g.raw(k, f'{k} cut', marble_); P = g.parts; A('carve ' + w, 4, 'sculptor', '', (0, 0, 1), [((f'{k} cut',), (f'{k} raw',))], g.crew(k, .36), 3, 'wall', 'people and leaves, pale as they were cut')
    for w in W8: k = 'wall ' + w; A('paint ' + w, 5, 'painter', 'paint', (0, 0, 1), [((k,), (f'{k} cut',))], g.crew(k, .36), 1, 'wall')
    g.down(0, 5); g.build('grass', 5, 'gardener', '', takes=('meadow',)); g.build('life', 5, 'gardener', '', id='trees and gifts'); g.shelter = [('cover', 1, 1.3, -1.8, 0, 0)]; [g.open('wall ' + w, 'poles 1', R_) for w, R_ in (('bl', (-1.49, 1.05, 0, 1.3, 1.72)), ('br', (0, 1.05, 1.49, 1.3, 1.72)), ('ll', (-1.56, -1.3, -1.32, 0, 1.72)), ('lr', (-1.56, 0, -1.32, 1.3, 1.72)), ('rl', (1.32, -1.3, 1.56, 0, 1.72)), ('rr', (1.32, 0, 1.56, 1.3, 1.72)))]; g.points += [('fire', 0, .12, 1.17, 'finish table', ''), ('smoke', 0, .12, 1.5, 'finish table', '')]; 
    def walls_of(m, who): WALK[0] = who; kept(m, lambda q: peace_altar(q, 5, 0), lambda x, y, z, mt: rule(x, y, z, mt).startswith('wall')); WALK[0] = 'families'
    ends_ = [p.id for p in g.parts if p.id.startswith('paint')][-1]
    for who in ('trades', 'fields'): g.other(who, ends_, [k for k in g.final if k.startswith('wall')], lambda m, who=who: walls_of(m, who))
    return g

def grow_fountains():
    A5 = [A0, 58.5, 79.5, 100.5, 121.5, A1]
    def rule(x, y, z, mt):
        r, a = math.hypot(x - FO[0], y - FO[1]), math.degrees(math.atan2(y - FO[1], x - FO[0])); i = min(4, max(0, sum(a > q for q in A5[1:5])))
        if mt == 'gwPour': return 'he pours'
        if mt.startswith(('gwStatue', 'gwFrog')) or abs(x) < .47 and abs(y - PY) < .16 and (mt == 'gwBlueD' or mt == 'gwFired' and z > .4): return 'river'
        if lives(mt) or mt in ('clay', 'samian', 'gwWhite', 'gwWet', 'leafA', 'leafB', 'leafC') or mt == 'gwGroundB' and z < 1: return 'life'
        if (r > FR + .5005 or y > 1.5 and z < 1.2) and z < 1.25 and (mt in ('gwArchRed', 'gwBlueD', 'gwCream', 'gwOchre', 'gwWine', 'gwPlank', 'gwPlankD', 'rope', 'gwLeafD', 'gwLeaf', 'flower', 'lettuce', 'gwStep', 'thatch', 'thatchD', 'woodL') or mt == 'gwLimeL' and z < .21 and abs(x) > .45 and y > 1.6): return 'life'
        if mt in ('gwWater', 'gwWaterD', 'gwFall', 'gwFoam'): return 'water'
        if mt in ('gwBronze', 'gwLead') or mt == 'gwRain' and z > .8 and r > FR + .5: return 'pipes'
        if z < .0125: return 'paving ' + half_(x)
        if y > 1.59 and abs(x) < .47 and mt in ('aqA', 'gwLimeD'): return 'tank'
        if r > FR + .5005 and z < 1.77 and z > .0 and mt in ('gwBrickD', 'gwLimeD'): return f'buttress {min(range(4), key=lambda i: abs(a - (46, 66, 114, 134)[i]))}'
        if mt == 'gwMoss' or mt == 'gwRain': return 'life'
        if r < FR - .001 and z < .33 and (y < .13 or abs(x) > 1.9) and r < 2.45 or y < -.8 or x > 2.05 and y < 0: return 'trough' if x > 2.06 else f'basin {0 if x < -1.52 else 2 if x > 1.52 else 1}'
        if r < FR - .001 and z < .41: return 'steps'
        if r < FR + .0015 and z < 1.44 and z > .39: n = min(range(6), key=lambda k: abs(a - [A0 + 2.4, 58.5, 79.5, 100.5, 121.5, A1 - 2.4][k])); return f'column {n}'
        if z > 2.42 - .001: return f'coping {i}'
        if z > 1.361: return f'field {i}' if r < FR + .0615 and mt not in ('gwLimeL', 'gwBrickD', 'gwBrick') or z > 1.5 and mt == 'gwLimeL' and r < FR + .05 else f'wall high {i}' if z > 1.4305 else f'band {i}'
        return f'wall low {i}'
    g = Zones('fountain_wall', 5, lambda m: fountain_wall(m, 5, 0), rule, (), (2.44, 1.94)); A = g.add; g.heap_('stone', -2.3, -1.9, 1); g.uncord()
    A('pipe trench', 1, 'digger', 'earth', (0, 1.8, 0), [((g.draw('trench', box(-.3, 1.0, .01, .3, 1.94, .018, 'gwLoose')),), ())], [(.6, 1.6, 0, 1)], 2)
    for i in (0, 2, 1): g.build(f'basin {i}', 1, 'mason', 'stone', piece='side of the basin')
    g.use('stone', 2); g.build('trough', 1, 'mason', 'stone', note='animals drink here first'); g.heap_('brick', .7, -1.9, 2)
    for i in (4, 3, 2, 1, 0): g.build(f'wall low {i}', 2, 'mason', 'brick', brick_, (.4, .72), piece='bay of the wall', takes=('trench',) if i == 4 else (), note='to the knee, to the arch, closed'); i == 2 and g.use('brick', 2)
    [g.build(f'buttress {i}', 2, 'mason', 'brick', piece='buttress') for i in range(4)]; g.build('steps', 2, 'mason', 'stone'); g.use('stone', 1)
    for i in (4, 3, 2, 1, 0): g.build(f'band {i}', 2, 'mason', 'stone', piece='band'); g.build(f'wall high {i}', 2, 'mason', 'brick', None, (.5,), piece='bay of the wall')
    g.use('brick', 1); [g.build(f'coping {i}', 2, 'mason', 'stone', piece='coping') for i in (4, 3, 2, 1, 0)]; g.use('stone', 0); g.build('tank', 2, 'mason', 'stone', None, (.5,)); g.use('brick', 0)
    for i in range(6): g.build(f'column {i}', 3, 'crane crew', 'marble', None, (.12, .55), piece='column', note='a foot, the shaft, the head')
    for i in range(5): g.face_(f'wall low {i}', 3, piece='bay of the wall'); g.build(f'field {i}', 3, 'painter', 'paint', piece='painted field')
    g.build('river', 3, 'sculptor', 'marble', id='who pours', note='each says that it looks like somebody else'); g.other('jar', 'he pours', ['river', 'he pours'], jar_woman); g.other('frogs', 'he pours', ['river', 'he pours'], seven_frogs)
    g.build('pipes', 4, 'bronze caster', 'bronze'); [g.build('paving ' + s, 4, 'mason', 'stone', takes=('site',) if s == 'r' else ()) for s in 'lr']; g.build('water', 4, 'surveyor', '', id='the water comes', note='with everybody at the edge'); g.build('he pours', 4, 'surveyor', ''); g.build('life', 4, 'carrier', '', id='the first jars'); A6 = [A0, 58.5, 79.5, 100.5, 121.5, A1]; g.shelter = [('cover', 1, 1.1, -1.8, 0, 0)]; [(g.open(f'wall low {i}', f'band {i}', *arc(FR + .2, 1.37, A6[i], A6[i + 1], .24, FO)), g.open(f'wall high {i}', f'coping {i}', *arc(FR + .2, 2.42, A6[i], A6[i + 1], .24, FO))) for i in range(5)]; return g

def grow_lighthouse():
    T = [MOLE, MOLE + L1[1], MOLE + L1[1] + L2[1], MOLE + L1[1] + L2[1] + L3[1]]; B = [L1[0], L2[0], L3[0]]; PL = ('gwOchre', 'gwStucco')
    def rule(x, y, z, mt):
        r = max(abs(x), abs(y)); q = ('b' if y > 0 else 'f') + half_(x)
        if mt == 'soot' or lives(mt) or mt in ('gwGreyM', 'gwStraw', 'cane') or z > MOLE and r < 1.6 and mt in ('gwWhite',): return 'life'
        if mt in ('gwFoam',) or (r > 1.671 and z < .45) or mt == 'gwWeed' and r > 1.63 or z < .33 and mt in ('gwRain', 'tufaD', 'gwLimeD') and r > 1.625: return 'rocks ' + ('f' if y < -abs(x) else 'b' if y > abs(x) else half_(x))
        if z < MOLE + .0045: return 'head ' + q
        if z > T[3] + .0005: return 'fire'
        if mt in ('ropeD', 'clay', 'gwNetB', 'bark') or mt == 'gwPlankD' and (r > 1.05 or z > T[1]) and x < 1.6 and not (x < -1.0 and -.1 < y < .25) or x > .6 and mt == 'gwPlankD': return 'goods'
        if x < -L1[0] - .001 and -.6 < y < .85 and z < MOLE + .95 and (mt.startswith(('tile', 'house', 'under')) or x < -1.0 and z > MOLE + .001 and mt in ('gwStucco', 'gwFired', 'gwPlankD', 'woodGutterD', 'woodGutterL')): return 'hut'
        if r > 1.0 and z < MOLE + .24 and abs(abs(x) - 1.45) < .1: return 'bollards'
        i = 0 if z < T[1] + .0045 else 1 if z < T[2] + .0005 else 2
        if i < 2 and z > T[i + 1] - .101 or i and z < T[i] + .145 and r > B[i] + .02: return f'roof {i if z > T[i] + .2 else i - 1}' if not (i == 0) else 'roof 0'
        if i == 2 and z > T[3] - .101: return 'roof 2'
        if i == 0 and r > L1[0] + .035 and y < -L1[0] and abs(x) < .32: return 'door'
        return f'floor {i}' + ('' if mt not in ('gwEmber',) and not (r > B[i] + .0055 and mt in ('gwBrick', 'gwSalt', 'gwLimeL', 'gwDark', 'gwPlankD')) else ' face')
    g = Zones('lighthouse', 4, lambda m: lighthouse(m, 5, 0), rule, ((0, 0), (1, 0)), (1.6, 1.6), None); A = g.add; g.draw('poles in the sea', lambda m: [m.rod((s * 1.5, -1.5 + .6 * i, -.05), (s * 1.5, -1.5 + .6 * i, .5), .03, None, 'gwPlankD', 6) for s in (-1, 1) for i in range(6)]); g.parts[0].states[0] = (('poles in the sea',), ())
    for q in 'blrf': g.build('rocks ' + q, 1, 'crane crew', 'stone', id='rocks ' + q, piece='rocks', note='from a boat, one stone after the other')
    g.uncord()
    for q in ('bl', 'br', 'fl', 'fr'): g.build('head ' + q, 1, 'mason', 'stone', None, (.45,), piece='quarter of the mole', takes=('poles in the sea',) if q == 'bl' else ())
    g.build('bollards', 1, 'mason', 'stone', note='boats can lie here'); g.square = True; g.poles((-1.0, -1.0, 1.0, 1.0), (T[1] - .1, T[2] - .1), 'bollards', MOLE); g.heap_('brick', .7, -1.55, 2)
    for i in range(3):
        g.build(f'floor {i}', 2 if i == 0 else 3, 'mason', 'brick', lambda mt: 'gwLimeD' if mt in ('gwLimeD', 'gwLime', 'gwLimeL') else 'gwBrick', (.2, .45, .75), MOLE, 4, 'floor', 'four courses of brick between rows of stone'); g.build(f'roof {i}', 3, 'mason', 'stone', low=MOLE); i < 2 and (g.use('brick', 2 - i), g.up(i, 3))
    g.use('brick', 0); g.build('fire', 4, 'bronze caster', 'bronze', low=MOLE)
    for i in (2, 1, 0): g.face_(f'floor {i}', 4, piece='floor'); k = f'floor {i} face'; k in g.final and g.build(k, 4, 'plasterer', 'paint', low=MOLE, id=f'windows {i + 1}'); i and g.down(i - 1, 4)
    g.build('door', 4, 'carpenter', 'wood', low=MOLE); g.build('hut', 4, 'carpenter', 'wood', low=MOLE); g.build('goods', 4, 'carrier', 'wood', low=MOLE, id='wood for the night'); g.build('life', 5, 'carrier', '', low=MOLE, id='years later', note='soot, gulls, baskets'); g.shelter = [('cover', 1, .9, -1.45, MOLE, 0)]; [g.open(f'floor {i}', f'roof {i}', (-w, -w, w, -w + .2, z), (w - .2, -w + .2, w, w, z), (-w, w - .2, w - .2, w, z), (-w, -w + .2, -w + .2, w - .2, z)) for i, (w, z) in enumerate(((1.0, 2.0), (.73, 3.22), (.47, 4.04)))]; g.points += [('fire', 0, 0, 4.36, 'fire', ''), ('smoke', 0, 0, 4.75, 'fire', '')]; return g

def grow_sundial():
    lines_ = ('gwLine', 'gwLineOld')
    def rule(x, y, z, mt):
        if lives(mt) or mt in ('dark', 'gwWhite', 'gwFired', 'gwBronzeD', 'gwRain') or z > .0225 and mt == 'gwTurfD': return 'life'
        if mt in ('gwGranite', 'gwGraniteD') and z > .7805: return 'needle'
        if abs(x) < .63 and abs(y - NY) < .56 and (z > .0245 or mt in ('gwLimeL', 'gwLime')): return 'base ' + ('0' if z < .1405 and mt == 'gwLimeL' else '1' if z < .2805 and mt == 'gwLime' else '2')
        if mt in lines_: return 'lines ' + ('l' if x < -.12 else 'r' if x > .12 else 'noon')
        if mt in ('gwTurf', 'gwTurfD', 'gwTurfL'): return 'grass'
        if max(abs(x) - 2.56, 0) and z > .013: return 'benches ' + half_(x)
        return f'floor {min(2, max(0, int((x + 2.56) / 1.71)))}{min(2, max(0, int((y + 2.76) / 1.83)))}'
    g = Zones('great_sundial', 6, lambda m: great_sundial(m, 5, 0), rule, ((0, -.85), (0, .86), (1, -.93), (1, .9)), (2.96, 2.96)); A = g.add; g.heap_('stone', -2.7, -2.85, 1); g.uncord()
    for i in range(3): g.build(f'base {i}', 1, 'mason' if i < 2 else 'crane crew', 'stone')
    n = 0
    for j in (2, 1, 0):
        for i in range(3): n += 1; g.draw(f'bed {i}{j}', box(-2.56 + 1.707 * i, -2.76 + 1.823 * j, .01, -2.56 + 1.707 * (i + 1), -2.76 + 1.823 * (j + 1), .014, 'gwLoose')); g.build(f'floor {i}{j}', 1, 'mason', 'stone', id=f'floor {n}', piece='field of slabs'); g.parts[-1].states = [((f'bed {i}{j}',), ()), ((f'floor {i}{j}',), (f'bed {i}{j}',))]; n in (3, 6) and g.use('stone', 2 if n == 3 else 1)
    g.use('stone', 0); lean = great_sundial; own = lambda x, y, z, mt: mt in ('gwGranite', 'gwGraniteD') and (z > .79 or y > NY + .36)
    t = lambda deg: (lambda m: needle(m, (lambda a: (lambda x, y, h: tuple(Vector((0, NY + .1, .82)) + Vector((0, math.cos(a), math.sin(a))) * h + Vector((0, -math.sin(a), math.cos(a))) * (.02 - y) + Vector((x, 0, 0)))))(math.radians(deg))))
    def frame_(m): p = (0, NY - .35, 4.75); [m.rod((s * 1.25, NY - .5, .02), (s * .05, *p[1:]), .06, .042, 'wood', 8) for s in (-1, 1)]; [m.rod((s * .82, NY - .45, 1.6), (0, NY - .42, 1.6), .035, None, 'gwPlankD', 6) for s in (-1, 1)]; m.box(-.12, NY - .5, 4.5, .12, NY - .2, 4.68, 'gwPlankD'); [m.rod(p, (x, -2.92, .32), .009, None, 'ropeD', 4) for x in (-2.5, -.85, .85, 2.5)]
    trestles = lambda deg: lambda m: [[m.rod((s * .34, NY + .75 + .42 * i, .02), (s * .2, NY + .75 + .42 * i, max(.08, .82 + (.65 + .42 * i) * math.tan(math.radians(deg)) - .3)), .036, None, 'gwPlankD', 6) for s in (-1, 1)] for i in range(7)]
    g.draw('drums', lambda m: [(m.cyl(x, -2.2, .02, .5, .12, .1, 'gwPlankD', 10), [m.rod((x - .42 * math.cos(q), -2.2 - .42 * math.sin(q), .42), (x + .42 * math.cos(q), -2.2 + .42 * math.sin(q), .42), .024, None, 'gwPlankL', 6) for q in (.3, 1.87)]) for x in (-2.2, 2.2)])
    for d in (3, 22, 41, 62, 80): g.draw(f'needle {d}', t(d)); g.draw(f'trestle {d}', trestles(min(d, 62)))
    g.draw('frame', frame_); men = [(-2.5, -2.6, 0, 2), (-1.9, -2.6, 0, 2), (2.5, -2.6, 0, 2), (1.9, -2.6, 0, 2)]
    A('the ship comes', 2, 'carrier', 'stone', (0, .2, .5), [(('needle 3', 'trestle 3'), ())], [(-.8, .8, 0, 1), (.8, 1.4, 0, 3), (.7, .2, 0, 3)], 6, '', 'on rollers, a whole day from the quay'); A('frame', 3, 'crane crew', 'wood', (0, NY, 0), [(('frame', 'drums'), ())], men, 3)
    prev = 3
    for d in (22, 41, 62, 80): A(f'up to {d}', 3, 'crane crew', '', (0, 0, 2), [((f'needle {d}', f'trestle {d}'), (f'needle {prev}', f'trestle {prev}'))], men, 3, 'the needle', 'thirty people pull'); prev = d
    A('it stands', 3, 'crane crew', '', (0, NY, .8), [(('needle',), ('needle 80', 'trestle 80')), ((), ('frame', 'drums'))], men, 3)
    for k in ('noon', 'l', 'r'): g.build('lines ' + k, 4, 'bronze caster' if k != 'noon' else 'surveyor', 'bronze', piece='lines')
    g.build('grass', 4, 'gardener', '', takes=('site',)); [g.build('benches ' + s, 4, 'mason', 'stone') for s in 'lr']; g.build('life', 5, 'carrier', '', id='years later', note='a crow, chalk, a crack with clamps'); g.shelter = [('cover', 1, -2.2, -2.75, 0, 0)]; return g

def grow_tomb():
    def rule(x, y, z, mt):
        r, a = math.hypot(x, y), math.degrees(math.atan2(y, x)) % 360; k = int(a / 45) % 8; tree = mt in ('cypress', 'cypressL', 'bark'); D = abs(x) < .75 and y < -TR + .41
        if lives(mt) or mt in ('samian', 'bread', 'fire', 'gwLoose', 'gwMoss') and not (x > 1 and y < -1.2) or mt == 'gwLimeD' and .33 < x < .45 and y < -TR - .12 and z < .101 and z > .013: return 'life'
        if D and y < -TR - .1 + .45 and (z > .0145) and y > -TR - .25 and (abs(x) < .625 or z > DRUM + .05): return 'door' if mt in ('gwBronzeG', 'gwBronzeD', 'gwMarble', 'gwGroundR') and z < DRUM else 'porch roof' if z > DRUM + .1305 or mt in ('tileB', 'gwGroundR') else 'porch'
        if tree and r < 1.6: return f'cypress {k if r > .5 else 8}'
        if r < TR + .11 and z > DRUM + .0795 and mt in ('gwTurf', 'gwTurfD', 'gwTurfL', 'gwSandD') and r < TR - .2: return f'hill {k // 2}'
        if r < TR + .101 and z > .0005 and mt != 'gwSandD' and mt not in ('gwTurf', 'gwTurfD', 'gwTurfL'): return f'frieze' if mt in ('gwGroundR', 'gwLeaf', 'gwStraw') or z > DRUM - .19 and r > TR + .011 and mt == 'gwLimeL' and z < DRUM - .041 else f'crown {k // 2}' if z > DRUM - .041 else f'ring {k}'
        if max(abs(x), abs(y)) > 2.36 and z < .5: return 'garden wall ' + ('f' if y < -2.36 else 'b' if y > 2.36 else half_(x))
        if x > 1.2 and y < -1.2 and mt in ('gwLimeD', 'gwLimeL', 'bread', 'samian'): return 'table'
        if z > .0145 and mt not in ('gwTurf', 'gwTurfD', 'gwTurfL', 'gwPave', 'gwSandD'): return 'garden'
        return 'way' if mt in ('gwPave', 'gwSandD') else 'meadow'
    g = Zones('round_tomb', 5, lambda m: round_tomb(m, 5, 0), rule, (), (2.45, 2.45), None); A = g.add; g.parts[0].states[0] = (('meadow',), ()); g.heap_('stone', -2.2, -2.35, 1); g.uncord(); sec = lambda i: (1.0 * math.cos(math.radians(45 * i + 22)), 1.0 * math.sin(math.radians(45 * i + 22)))
    for i in (1, 2, 3, 0, 4, 7, 5, 6): g.build(f'ring {i}', 1, 'mason', 'stone', None, (.35, .7), piece='eighth of the ring', note='course by course'); i in (3, 7) and g.use('stone', 2 if i == 3 else 1)
    [g.build(f'crown {i}', 1, 'mason', 'stone', piece='quarter of the crown') for i in (0, 1, 2, 3)]; g.use('stone', 0); g.build('porch', 1, 'mason', 'stone', None, (.5,)); g.heap_('brick', .5, -2.35, 2); hoops = lambda m, *q: ark(m, *q, (0, 0))
    A('heart', 2, 'mason', 'brick', (0, 0, 0), [((g.draw('heart', lambda m: (hoops(m, .36, .52, 0, 1.32, 'gwBrick', 0, 360, 24, 'tio'), m.cyl(0, 0, 0, .5, .37, None, 'gwDark', 18))),), ())], [(.7, -.3, 0, 1), (-.7, -.3, 0, 3)], 3)
    for i in range(8):
        t = math.radians(45 * i); c, k = math.cos(t), math.sin(t); w = .07; g.draw(f'spoke {i}', lambda m, c=c, k=k, w=w: m.prism([(.5 * c + k * w, .5 * k - c * w), ((TR - .33) * c + k * w, (TR - .33) * k - c * w), ((TR - .33) * c - k * w, (TR - .33) * k + c * w), (.5 * c - k * w, .5 * k + c * w)], 0, DRUM, 'gwBrick')); A(f'spoke {i + 1}', 2, 'mason', 'brick', (*sec(i), 0), [((f'spoke {i}',), ())], [(1.0 * c + .2, 1.0 * k - .2, 0, 2)], 1, 'spoke')
    g.parts[-1].states.append(((), ('brick 3',)))
    for i in (1, 2, 0, 3, 4, 7, 5, 6):
        x, y = sec(i); [g.draw(f'earth {i}{n}', lambda m, i=i, n=n, h=h: (hoops(m, .5, TR - .33, 0, h, 'gwLoose' if n else 'gwEarthD', 45 * i, 45 * i + 45, 7, 't'), m.at(0, 0, h - .02), heap(m, *sec(i), .3, .22, 'gwLoose'), m.at())) for n, h in enumerate((.35, .84))]; A(f'earth {i}', 2, 'digger', 'earth', (x, y, 0), [((f'earth {i}0',), ()), ((f'earth {i}1',), (f'earth {i}0',))], [(x * 1.2, y * 1.2, .5, 2), (x * .8, y * .8 - .2, .5, 1), (.9, -2.4, 0, 2)], 2, 'eighth of the hill', 'basket by basket between the spokes')
    for i in range(4): g.build(f'hill {i}', 2, 'gardener', '', low=DRUM, piece='quarter of the hill', id=f'grass {i + 1}', takes=[f'earth {q}1' for q in (2 * i, 2 * i + 1)] + ([f'spoke {q}' for q in range(8)] + ['heart'] if i == 3 else []))
    g.build('porch roof', 3, 'roofer', 'tiles'); g.build('door', 3, 'bronze caster', 'bronze'); g.build('frieze', 3, 'sculptor', 'marble'); [g.build(f'cypress {i}', 4, 'gardener', '', low=DRUM, piece='cypress') for i in range(9) if f'cypress {i}' in g.final]
    [g.build('garden wall ' + q, 4, 'mason', 'stone', piece='side of the garden') for q in 'blrf']; g.build('way', 4, 'mason', 'stone'); g.build('table', 4, 'mason', 'stone'); g.build('garden', 4, 'gardener', '', id='roses'); g.build('life', 5, 'carrier', '', id='the meal', note='bread and wine at the door, molehills'); g.shelter = [('cover', 1, .9, -2.25, 0, 0)]; [g.open(f'ring {i}', 'crown 0', *arc(1.62, .9, 45 * i, 45 * i + 45)) for i in range(8)]; g.open('heart', 'grass 1', *arc(.44, 1.33, 0, 360, .3)); g.points.append(('lamp', .39, -1.82, .2, 'the meal', '')); return g

def behind_forum(m): # the long wall at the lane, where people leave things
    r_ = __import__('random').Random(3); R_ = (BX0, BY0, BX1, BY1); P = face(R_, 'l'); on = lambda *a: m.on(R_, 'l', *a); bay = lambda i: .12 + .905 * i + .1
    u = bay(1); on(u, u + .7, .58, 1.0, .012, .016, 'gwWhite'); on(u, u + .7, .97, 1.0, .016, .019, 'gwWine'); strokes(m, lambda a, z, d=0: P(a, z, .017 + d), u + .06, .87, .56, 5, 'gwWine', .066) # who stands for the council, and who asks you to choose him
    u = bay(2); strokes(m, lambda a, z, d=0: P(a, z, .015 + d), u + .1, .78, .3, 2, 'gwHair', .06, 4)
    u = bay(3); T = [(.02, .5), (.5, .5), (.66, .62), (.58, .86), (.4, .8), (.3, 1.0), (.1, .92), (.05, .7)]; m.add([P(u + a, z, .0135) for a, z in T], [tuple(range(len(T)))], 'gwBrick'); on(u + .34, u + .68, .66, .98, .0145, .018, 'gwCream') # the plaster fell, and only half of it is made again
    u = bay(5) + .16; on(u, u + .42, .56, 1.04, .012, .03, 'gwYellowM'); on(u + .08, u + .34, .64, .9, .03, .032, 'gwWine'); on(u - .03, u + .45, .52, .56, .012, .056, 'travL'); on(u - .03, u + .45, 1.04, 1.075, .012, .05, 'travL'); m.ball(*P(u + .21, .74, .04), .045, 'gwCream', 1.6, 8); m.ball(*P(u + .21, .84, .04), .026, 'gwHair', 1, 7); m.ball(*P(u + .07, .585, .044), .02, 'gwBronzeD', .8, 7); [m.leaves(*P(u + .03 + .06 * i, .97 - .05 * math.sin(i / 6 * math.pi), .04), .03, ('gwLeafD', 'leafB', 'gwLeaf'), .8, 6, .03) for i in range(7)] # the gods of the corner, with a lamp
    u = bay(6); strokes(m, lambda a, z, d=0: P(a, z, .015 + d), u + .05, .66, .5, 3, 'gwHair', .05, 7)
    u = bay(7) + .3; on(u - .18, u - .02, 1.08, 1.62, .013, .03, 'gwPlank'); on(u + .22, u + .38, 1.08, 1.62, .013, .03, 'gwPlank') # shutters
    for i in range(120): t = r_.random() ** 1.5; m.leaves(*P(bay(8) + .5 + r_.uniform(-.3, .2) * (1 - .4 * t), .04 + 1.5 * t, .03), .05, ('gwLeafD', 'leafB', 'gwLeaf'), .8, 5, .038) # ivy at the corner
    for i in range(16): m.leaves(*P(r_.uniform(.2, 8.2), .185, .03), .035, ('gwLeafD', 'gwLeaf', 'leafB'), .7, 5, .03)
    m.box(-2.75, 4.24, .13, -1.55, 4.42, .17, 'gwPlank'); [m.box(q, 4.25, .012, q + .1, 4.41, .13, 'gwPlankD') for q in (-2.65, -1.75)]; m.jar(-1.42, 4.34, .012, .8, 'samian') # the bench in the shade
def grow_forum():
    c_ = (BX0 - 1.5) / 2; L = BY1 - BY0; bay = lambda y: min(3, max(0, int((y - BY0) / (L / 4)))); front = BX1 - .1; C = [BY0 + .14 + (L - .28) * i / 11 for i in range(12)]
    def rule(x, y, z, mt):
        tile = mt.startswith(('tile', 'house', 'under', 'woodGutter')); wall = mt in ('gwStucco', 'gwFired')
        if lives(mt) or mt in ('gwNewTile', 'gwBronzeD') or z < .04 and mt in ('gwRain', 'gwWhite', 'dark'): return 'life'
        if x < BX0 - .0125 and mt not in ('gwStucco', 'gwFired', 'gwDark') and .165 < z or y > 4.213 and mt in ('gwPlank', 'gwPlankD', 'samian', 'gwClay', 'soot'): return 'life'
        if z < .0225 and mt in ('gwRiser', 'gwFloorA', 'gwFloorB'): return f'square {bay(y)}{0 if x < 1.15 else 1}'
        if x > -.42: return 'tree' if abs(x - 1.9) < .85 and abs(y + 1.5) < .85 else 'platform' if y > 2.9 and x > .2 and x < 2.6 and mt != 'gwLimeD' else 'measures' if .85 < x < 2.0 and 1.2 < y < 1.9 else 'benches' if x > 2.4 and x < 2.85 else 'stones'
        if tile: return f"tiles {'low' if x > -1.53 and z < 1.75 else 'highr' if x > c_ else 'highl'} {bay(y)}" if not (z > 2.44 and abs(x - c_) < .08) else f'ridge {bay(y) // 2}'
        if z < .1605: return f'podium {bay(y)}'
        if z < .171 and mt == 'gwPave': return f'podium {bay(y)}'
        if x > front - .13: i = min(range(12), key=lambda i: abs(y - C[i])); return 'notices' if mt in ('gwWhite', 'gwHair') or mt == 'gwFired' and .74 < z < .99 and x > front + .015 else 'beam low' if z > 1.195 else 'gable ' + ('f' if y < 0 else 'b') if abs(y) > 4.06 and mt in wall_ else f'column {i}'
        if abs(x + 1.5) < .1 and mt in ('gwYellowM', 'gwCream'): return 'inner columns' if mt == 'gwYellowM' else 'beam high'
        if abs(x + 1.5) < .07 and z > 1.5: return f'windows {bay(y)}'
        if abs(y) > 4.07 and x > BX0 + .1205: return 'gable ' + ('f' if y < 0 else 'b')
        if z > 1.985: return 'gable ' + ('f' if y < 0 else 'b')
        return f'wall {bay(y)}'
    wall_ = ('gwStucco', 'gwFired')
    g = Zones('forum', 8, lambda m: forum(m, 5, 0), rule, ((0, 1.15), (0, -1.5), (1, BY0 + L / 4), (1, 0), (1, BY0 + 3 * L / 4)), (2.96, 4.46)); A = g.add; g.heap_('stone', 1.4, -4.3, 1); g.uncord()
    [g.build(f'podium {i}', 1, 'mason', 'stone', piece='quarter of the hall') for i in (3, 2, 1, 0)]; [g.build(f'square {i}{j}', 1, 'mason', 'stone', piece='field of slabs') for i in (3, 2, 1, 0) for j in (0, 1)]; g.use('stone', 2)
    for i in range(11, -1, -1): g.build(f'column {i}', 2, 'crane crew', 'stone', lambda mt: 'gwLimeL' if mt == 'gwLimeL' else 'tufaL', (.3, .7), .16, 2, 'column', 'a foot, drums, a head'); i == 6 and g.use('stone', 1)
    g.use('stone', 0); g.build('beam low', 2, 'crane crew', 'wood', low=.02); g.heap_('brick', 1.3, -4.35, 3)
    for i in (3, 2, 1, 0): g.build(f'wall {i}', 3, 'mason', 'brick', brick_, (.3, .65), .16, 3, 'bay of the wall', 'to the knee, to the windows, to the roof')
    g.use('brick', 2); [g.build('gable ' + q, 3, 'mason', 'brick', brick_, (.3, .6), .16, piece='end wall') for q in 'bf']; g.build('inner columns', 3, 'crane crew', 'stone', low=.16); g.build('beam high', 3, 'crane crew', 'wood', low=.16); [g.build(f'windows {i}', 3, 'mason', 'brick', None, low=.16, piece='row of windows') for i in (3, 2, 1, 0)]; g.parts[-1].states.append(((), ('brick 2',))); g.heap_('wood', 1.2, -4.35, 4); t = 2.48
    for i in range(8): y = BY0 + .25 + (L - .5) * i / 7; g.draw(f'truss {i}', lambda m, y=y: (m.rod((BX0, y, 1.98), (-1.5, y, 1.98), .03, None, 'gwPlank', 6), [m.rod((q, y, 1.99), (c_, y, t - .13), .03, None, 'gwPlankL', 6) for q in (BX0 - .02, -1.3)], m.rod((front + .12, y, 1.2), (-1.5, y, 1.47), .026, None, 'gwPlankL', 6)))
    for i in range(7, -1, -1): A(f'truss {8 - i}', 4, 'carpenter', 'wood', (c_, BY0 + .25 + (L - .5) * i / 7, 2.0), [((f'truss {i}',), ())], [(c_, BY0 + .4 + (L - .5) * i / 7, 2.06, 2), (.0, BY0 + .2 + (L - .5) * i / 7, .02, 3)], 1, 'truss')
    g.parts[-1].states.append(((), ('wood 3',))); g.heap_('tiles', 1.3, -4.3, 4)
    for k in ('low', 'highr', 'highl'): [g.build(f'tiles {k} {i}', 4, 'roofer', 'tiles', low=.16, piece='field of tiles') for i in (3, 2, 1, 0)]; k == 'low' and g.use('tiles', 2)
    g.use('tiles', 1); [g.build(f'ridge {i}', 4, 'roofer', 'tiles', low=.16, piece='ridge') for i in (1, 0)]; g.use('tiles', 0); g.parts[-1].states.append(((), tuple(f'truss {i}' for i in range(8))))
    for i in (3, 2, 1, 0): g.face_(f'wall {i}', 5, low=.02, piece='bay of the wall')
    [g.face_('gable ' + q, 5, piece='end wall') for q in 'bf']; [g.face_(f'column {i}', 5, low=.02, piece='column') for i in range(11, -1, -1)]
    for k, who in (('platform', 'mason'), ('measures', 'sculptor'), ('benches', 'mason'), ('stones', 'mason'), ('tree', 'gardener'), ('notices', 'painter')): g.build(k, 5, who, 'stone' if who == 'mason' else '')
    g.parts[-1].states[-1] = (g.parts[-1].states[-1][0], ('site',)); g.build('life', 6, 'carrier', '', id='years later', note='games in the slabs, new tiles, doves'); g.shelter = [('cover', 1, 1.8, -4.2, .02, 0)]; [g.open(f'wall {i}', 'truss 1', (-2.96, BY0 + (BY1 - BY0) * i / 4, -2.79, BY0 + (BY1 - BY0) * (i + 1) / 4, 1.98)) for i in range(4)]; return g

def grow_library():
    x0, y0, x1, y1 = LB; W3 = y1 - y0; t = LZ + LH
    def rule(x, y, z, mt):
        tile = mt.startswith(('tile', 'house', 'under', 'woodGutter')); porch = y < y0 - .1 and x0 + .5 < x < x0 + 2.1
        if lives(mt): return 'life'
        if z < .0125: return 'paving ' + half_(x)
        if y > y1 + .0405 and x < x1 + .02 and x > x0 - .02 and (z > .245 or y > y1 + .13) or mt in ('gwSail', 'gwGroundB', 'gwGreyM') or y > y1 + .005 and mt in ('gwWhite', 'gwHair', 'gwGroundR', 'gwWine'): return 'school'
        if porch and (tile or mt in ('gwPlank', 'gwPlankD', 'gwLimeL', 'gwLimeD', 'woodD')) and y < y0 - .115 or tile and z < t - .2 and y < y0: return 'porch' if not tile else 'porch roof'
        if y < y0 - .02 and z < LZ + 1.1 and x < x1 and mt in ('gwWhite', 'gwHair', 'gwFired', 'gwPlankD', 'gwLeafD', 'roomR', 'gwDark') and y > y0 - .3: return 'door'
        if y < -1.0 and x > 1.0: return 'fig'
        if y < -.35 and x < -1.95 or y < -1.2 and x < -1.2: return 'benches'
        if y < -1.3 and .3 < x < .7: return 'hour stone'
        if mt in ('terra', 'oliveA', 'oliveB', 'oliveL'): return 'pots'
        if z < LZ + .0005 and mt in ('gwLimeD', 'gwLimeL'): return 'plinth'
        if z > t - .0205 or tile and z > t - .1: return ('roof ' + ('f' if abs(y - .55) / 1.3 > abs(x - .115) / 1.9 and y < .55 else 'b' if abs(y - .55) / 1.3 > abs(x - .115) / 1.9 else half_(x - .115))) if z > t + .0895 or mt.startswith('tile') and z > t + .055 and not mt == 'tileA' else 'cornice'
        if x > x1 - .53 and x < x1 - .001 and y0 + .15 < y < y1 - .15 and mt not in ('gwBrick', 'tileA', 'tileC') or mt in ('gwPlankL',) or mt == 'fire' or x > x1 - .2 and mt in ('gwStraw', 'gwCream', 'gwWhite', 'gwDark', 'gwPlank'): return 'cupboards'
        s = 'r' if x > x1 - .1705 else 'f' if y < y0 + .1605 and y - y0 < x - x0 else 'b' if y > y1 - .1605 else 'l' if x < x0 + .2 else 'top'
        u = {'f': x, 'b': x, 'l': y, 'r': y, 'top': 0}[s]; lo, hi = (x0, x1) if s in 'fb' else (y0, y1); n = 4 if s == 'r' else 3 if s in 'fb' else 2; return f"wall {s}{min(n - 1, max(0, int((u - lo) / (hi - lo) * n)))}" if s != 'top' else 'ceiling'
    P_ = [(0, x0 + (x1 - x0) * i / 3) for i in (1, 2)] + [(1, y0 + W3 * i / 4) for i in (1, 2, 3)]
    g = Zones('library', 5, lambda m: library(m, 5, 0), rule, P_, (2.44, 1.94)); A = g.add; g.heap_('brick', 1.0, -1.85, 1); g.uncord(); g.build('plinth', 1, 'mason', 'stone', None, (.6,)); W12 = [k[5:] for k in sorted(g.final) if k.startswith('wall')]; order = [k for s in 'blrf' for k in W12 if k[0] == s]
    import sites
    for n, k in enumerate(order): g.build('wall ' + k, 1, 'mason', 'brick', brick_, (.25, .5, .75), .22, 3, 'bay of the wall', 'four courses'); n in (4, 8) and g.use('brick', 2 if n == 4 else 1)
    g.use('brick', 0); g.build('ceiling', 2, 'carpenter', 'wood', low=.22) if 'ceiling' in g.final else None
    for i in range(6): x = x0 + .3 + (x1 - x0 - .6) * i / 5; g.draw(f'rafter {i}', lambda m, x=x: (m.rod((x, y0 - .1, t + .05), (x, y1 + .1, t + .05), .045, None, 'gwPlankL', 6), [m.rod((x, q, t + .06), (x, .55, t + .5), .036, None, 'gwPlank', 6) for q in (y0 - .06, y1 + .06)])); A(f'rafter {i + 1}', 2, 'carpenter', 'wood', (x, .5, t), [((f'rafter {i}',), ())], [(x, y0 - .2, t, 2), (x + .2, -1.4, 0, 2)], 1, 'rafter')
    g.build('cupboards', 2, 'carpenter', 'wood', low=.22, note='one sees them before the roof comes'); g.build('cornice', 2, 'mason', 'stone', low=.22); g.heap_('tiles', -.4, -1.85, 2); [g.build('roof ' + s, 2, 'roofer', 'tiles', None, (.5,), .22, piece='side of the roof') for s in 'blrf']; g.parts[-1].states.append(((), ('tiles 3',) + tuple(f'rafter {i}' for i in range(6))))
    g.build('porch', 3, 'carpenter', 'wood', None, (.3,)); g.build('porch roof', 3, 'roofer', 'tiles'); g.build('door', 3, 'carpenter', 'wood', note='the books go in, and the first ones read in the shade')
    for k in order: g.face_('wall ' + k, 4, 'mason', '', .22, piece='bay of the wall', note='joints and piers')
    [g.build('paving ' + s, 5, 'mason', 'stone', takes=('site',) if s == 'r' else ()) for s in 'lr']; [g.build(k, 5, w, '') for k, w in (('fig', 'gardener'), ('benches', 'carpenter'), ('hour stone', 'surveyor'), ('pots', 'gardener'), ('school', 'painter'))]; 'life' in g.final and g.build('life', 5, 'carrier', ''); g.shelter = [('cover', 1, 1.4, -1.75, 0, 0)]; [g.open('wall ' + w, 'rafter 1', (*R_, 2.54)) for w, R_ in (('b0', (-1.77, 1.7, -.5, 1.87)), ('b1', (-.5, 1.7, .73, 1.87)), ('b2', (.73, 1.7, 1.95, 1.87)), ('l0', (-1.77, -.7, -1.6, .55)), ('l1', (-1.77, .55, -1.6, 1.7)), ('r0', (1.79, -.6, 1.95, -.08)), ('r1', (1.79, -.08, 1.95, .55)), ('r2', (1.79, .55, 1.95, 1.19)), ('r3', (1.79, 1.19, 1.95, 1.7)), ('f0', (-1.77, -.77, -.5, -.6)), ('f1', (-.5, -.77, .73, -.6)), ('f2', (.73, -.77, 1.95, -.6)))]; return g

def grow_amphitheatre():
    up = (RIM - .1 - FLOOR - .27) / NINE; first = FLOOR + .27; out = lambda x, y: math.hypot(x / (IN_A + WIDE), y / (IN_B + WIDE)); inn = lambda x, y: math.hypot(x / IN_A, y / IN_B)
    def rule(x, y, z, mt):
        q = ('b' if y > 0 else 'f') + half_(x); o = out(x, y); high = mt in ('gwPlankD', 'gwFired', 'rope', 'gwSail', 'gwSailD') and z > RIM - .21 and o < 1.03 and o > .6
        if lives(mt) or mt in ('gwWhite', 'gwHair', 'gwNewTile', 'gwWine', 'gwStraw', 'gwGroundB') and o > .5 and z > 0 or mt == 'gwTurfD' and o < 1: return 'life'
        if high: return 'sails' if mt in ('gwSail', 'gwSailD') or z > 1.55 and o < .97 and mt == 'rope' else f'masts {q}'
        if o > 1.14 and (mt in ('bark', 'cypress', 'leafA', 'leafB', 'leafC')): return 'trees'
        if o > 1.02 and (mt in ('gwPlank', 'gwPlankD', 'gwSail', 'gwFired', 'gwOchre', 'bread', 'flower', 'lettuce', 'gourd', 'lettuceL', 'grape', 'samian', 'clay', 'woodL', 'thatchD', 'rope')): return 'stalls'
        if z < .0125 and z > -.001 and o > .97: return 'yard ' + q
        if inn(x, y) < 1.0 and z < FLOOR + .0045: return 'sand'
        if z < first + .021 and inn(x, y) < 1.12 and mt not in ('seatS', 'seatU', 'seatT', 'gwRiser') : return 'rail'
        if o < .955 and z < RIM - .055: i = int((z - first + .03) / up); return f'rows {q} {0 if i < 3 else 1 if i < 6 else 2}'
        if o > 1.005 and (mt in ('tufaL', 'gwStep') or mt in ('gwNet', 'travL', 'gwDark', 'tileA', 'tileC') and (abs(abs(y) - 3.86) < .06 and abs(x) < 1.6 or abs(abs(x) - 3.44) < .06 and abs(y) < 1.8)): return 'stairs ' + ('f' if y < -abs(x) else 'b' if y > abs(x) else half_(x))
        return f'wall {q}' if z < RIM - .031 else f'rim {q}'
    g = Zones('amphitheatre', 8, lambda m: amphitheatre(m, 5, 0), rule, ((0, 0), (1, 0)), (3.95, 3.95), None); A = g.add; Q4 = ('bl', 'br', 'fl', 'fr'); QA = {'br': 0, 'bl': 90, 'fl': 180, 'fr': 270}; g.draw('site', lambda m: [m.prism([oval(.02, math.pi / 2 * k + math.pi / 2 * i / 12) for i in range(13)] + ([(0, sy * 3.95), (sx * 3.95, sy * 3.95), (sx * 3.95, 0)] if k % 2 == 0 else [(sx * 3.95, 0), (sx * 3.95, sy * 3.95), (0, sy * 3.95)]), 0, .01, 'siteE') for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))]); g.draw('meadow', lambda m: m.prism([oval(.02, math.tau * i / 48) for i in range(48)], 0, .008, 'siteE')); g.parts[0].states[0] = (('site', 'meadow'), ())
    for q in Q4: # they dig the hollow, and the earth goes under the high rows
        a = math.radians(QA[q]); g.draw('hollow ' + q, lambda m, a=a: [hoop(m, d0, d1, max(-.7, z - .4), z, 'gwLoose', a, a + math.pi / 2, 96, 'ti') for d0, d1, z in ((-.1, .45, FLOOR - .02), (.45, .95, .06), (.95, 1.45, .34), (1.45, 1.8, .62))] + [hoop(m, 1.8, 1.84, .0, .62, 'gwLoose', a, a + math.pi / 2, 96, 'to')] + [m.prism([(0, 0)] + [oval(-.1, a + math.pi / 2 * i / 12) for i in range(13)], FLOOR - .1, FLOOR - .05, 'gwEarthD')]); x, y = 1.9 * math.cos(a + .78), 2.2 * math.sin(a + .78); A('hollow ' + q, 1, 'digger', 'earth', (x, y, 0), [(('hollow ' + q,), ('meadow', *('cord ' + c for c in 'frbl')) if q == 'bl' else ())], [(x, y, -.1, 2), (x * .6, y * .6, -.4, 1), (x * 1.3, y * 1.3, .2, 0)], 4, 'quarter of the hollow')
    g.build('sand', 1, 'carrier', 'earth', note='wrestling can begin'); g.build('rail', 1, 'mason', 'brick', brick_); g.heap_('brick', -3.6, -3.7, 2)
    for h in range(3): [g.build(f'rows {q} {h}', 2, 'mason' if h < 2 else 'gardener', 'stone', low=0, piece='rows of a quarter') for q in Q4]
    for n, q in enumerate(Q4): g.build('wall ' + q, 2, 'mason', 'brick', brick_, (.3, .62), 0, 4, 'quarter of the wall', 'to the knee, to the arches, closed'); g.build('rim ' + q, 2, 'mason', 'stone', piece='quarter of the rim'); n < 3 and g.use('brick', 2 - n)
    g.parts[-1].states[-1] = (g.parts[-1].states[-1][0], ('hollow bl', 'hollow br', 'hollow fl', 'hollow fr')); [g.build('stairs ' + s, 3, 'mason', 'stone', None, (.45,), piece='two stairs') for s in 'blrf']
    [g.face_('wall ' + q, 3, piece='quarter of the wall') for q in Q4]; g.face_('rail', 3, 'painter'); [g.build('masts ' + q, 4, 'carpenter', 'wood', piece='masts of a quarter') for q in Q4]; g.build('sails', 4, 'crane crew', 'cloth', note='pulled out by ropes from the rim'); [g.build('yard ' + q, 4, 'mason', 'stone', takes=('site',) if q == 'fr' else ()) for q in Q4]; g.build('trees', 4, 'gardener', ''); g.build('stalls', 4, 'carrier', 'pottery'); g.build('life', 5, 'carrier', '', id='years later', note='notices, a cushion, weeds'); g.shelter = [('cover', 1, -3.2, -3.6, 0, 0)]; [g.open('wall ' + q, 'rim ' + q, *arc(IN_A + WIDE - .08, 1.02, QA[q], QA[q] + 90, .3, (0, 0), IN_B + WIDE - .08)) for q in Q4]; return g
GROW |= {'great_arch': grow_arch, 'peace_altar': grow_altar, 'fountain_wall': grow_fountains, 'lighthouse': grow_lighthouse, 'great_sundial': grow_sundial, 'round_tomb': grow_tomb, 'forum': grow_forum, 'library': grow_library, 'amphitheatre': grow_amphitheatre}

# ---------- the two giants: one bay of arches, repeated. P(u, d, z): u along the wall in bays, d from the outside (0) inwards ----------
def bent(m, P, u0, u1, d0, d1, z0, z1, mt, n=1):
    for i in range(n):
        a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
        m.add([P(*q) for q in ((a, d0, z0), (b, d0, z0), (b, d1, z0), (a, d1, z0), (a, d0, z1), (b, d0, z1), (b, d1, z1), (a, d1, z1))], [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)] + [(3, 0, 4, 7)] * (i == 0) + [(1, 2, 6, 5)] * (i == n - 1), mt)
RAW, FORM, BARE, READY = 1, 2, 3, 4 # what one bay can be: piers, a wooden form with half its arch, bare brick, finished
def arch_bay(m, P, z, h, state, look, deep=.17, seed=0):
    ready = state == READY; wall = look['wall'] if ready else 'gwBrick' if state != RAW or seed % 2 else 'tufaL'; r, s = .32, z + h - .13 - .32; low = s if state >= FORM else z + (s - z) * (.45, .8, .62)[seed % 3]
    for a, b in ((0, .5 - r), (.5 + r, 1)): bent(m, P, a, b, 0, deep, z, low if state < BARE else z + h, wall)
    if state <= RAW: return
    top = lambda j: s + r * math.sqrt(max(0, 1 - ((j - 3.5) / 4) ** 2))
    if state == FORM: # the form of wood, and the arch that begins on both sides
        [m.rod(P(.5 - r * .94 * math.cos(math.pi * i / 8), q, s + r * .94 * math.sin(math.pi * i / 8)), P(.5 - r * .94 * math.cos(math.pi * (i + 1) / 8), q, s + r * .94 * math.sin(math.pi * (i + 1) / 8)), .026, None, 'gwPlankL', 5) for i in range(8) for q in (.02, deep)]; [m.rod(P(.5 + q, .02, z), P(.5 + q, .02, s), .024, None, 'gwPlankD', 5) for q in (-r * .85, r * .85)]; m.rod(P(.5 - r, .02, s), P(.5 + r, .02, s), .024, None, 'gwPlank', 5)
        [bent(m, P, .5 - r + j * r / 4, .5 - r + (j + 1) * r / 4, 0, deep, top(j), top(j) + .1, 'gwBrick') for j in ((0, 1, 6, 7) if seed % 2 else (0, 7))]; return
    for j in range(8): u0, u1 = .5 - r + j * r / 4, .5 - r + (j + 1) * r / 4; bent(m, P, u0, u1, 0, deep, top(j), z + h, wall); bent(m, P, u0, u1, -.012, 0, top(j), top(j) + .06, look['arch'] if ready else 'tileC' if j % 2 else 'tileA')
    bent(m, P, 0, 1, deep, deep * 2.6, z + h - .1, z + h - .02, 'gwPave'); bent(m, P, 0, 1, deep * 2.5, deep * 2.6, z, z + h - .1, look.get('back', 'gwDark'))
    bent(m, P, 0, 1, -.028, 0, z + h - .07, z + h, 'travL' if ready else 'tufaL')
    if ready:
        a, b = P(0, -.004, z), P(0, -.004, z + h - .07); q = (0, 0, h * .3); mid = tuple(a[i] + q[i] for i in range(3)); m.rod(a, mid, .068, None, look['foot'], 9); m.rod(mid, b, .062, .055, look['shaft'], 9); bent(m, P, -.09, .09, -.035, .01, z + h - .13, z + h - .07, 'travL'); bent(m, P, -.09, .09, -.035, .01, z, z + .05, 'travL')
        z > .1 and (bent(m, P, .5 - r, .5 + r, .02, .04, z, z + .17, look['rail']))
def fill_arch(m, P, what, seed=0): # who uses it
    if what == 'stall':
        bent(m, P, .24, .76, -.03, .03, .05, .28, 'gwPlankD'); bent(m, P, .2, .8, -.05, .05, .28, .32, 'gwPlank'); c = ('gwFired', 'gwOchre', 'gwGroundB', 'gwWine')[seed % 4]
        for i in range(6): a, b = .16 + .68 * i / 6, .16 + .68 * (i + 1) / 6; m.add([P(a, -.004, .66), P(b, -.004, .66), P(b, -.1, .5), P(a, -.1, .5), P(b, -.1, .45), P(a, -.1, .45)], [(0, 1, 2, 3), (3, 2, 4, 5)], c if i % 2 else 'gwSail')
        for i in range(5): p = P(.29 + .105 * i, 0, .345); m.ball(*p, .032, ('bread', 'gourd', 'grape', 'samian', 'lettuceL')[(i // 2 + seed) % 5], .9, 7)
    if what == 'door': c = PARTIES[seed % 4]; bent(m, P, .2, .8, .03, .05, 0, .5, 'gwPlankD'); bent(m, P, .2, .48, .022, .03, .03, .48, c); bent(m, P, .52, .8, .022, .03, .03, .48, c); m.rod(P(.86, -.02, .15), P(.97, -.03, .15), .012, None, 'gwPlank', 5)
    if what == 'hay': [m.ball(*P(.3 + .13 * i, .03, .08 + .07 * (i % 2)), .12, 'straw', .8, 8) for i in range(4)]
    if what == 'beds': bent(m, P, .25, .75, .03, .1, .12, .16, 'gwPlank'); bent(m, P, .27, .73, .035, .095, .16, .19, 'gwGroundB')
CLOTHES = ('gwCream', 'gwWhite', 'gwWine', 'gwOchre', 'gwGroundB', 'gwStraw', 'gwGreen', 'gwCream', 'gwFired', 'gwPlankD', 'gwWhite')
def kept(m, draw, keep): # only a part of a drawing
    q = kit.Model(5); q.r.seed(8); prepare_roofs(q); draw(q)
    for mt, (V, F) in q.p.items(): L = [f for f in F if keep(*(sum(V[i][k] for i in f) / len(f) for k in range(3)), mt)]; L and m.add(V, L, mt)
def guests(m, rows, full, move): # always the same people, so that a fuller stand only adds some
    import random
    rnd = random.Random(11)
    for (x, y, z), half, steps_ in rows:
        for j in range(12):
            q = random.Random(rnd.random()); here = q.random() < .86 * full; d = -half + 2 * half * (j + .5) / 12 + q.uniform(-.03, .03)
            here and not (steps_ and abs(abs(d) - .75) < .11) and sitter(m, (x, y + d, z), q, move)
def sitter(m, p, rnd, move=0): # one of the crowd: a cloak over a tunic, a face, a neighbour to lean to. move: the same person a moment later
    c, under = rnd.choice(CLOTHES), rnd.choice(('gwCream', 'gwWhite', 'gwOchre', 'gwPlankD')); x, y, z = p; h = rnd.uniform(.12, .16); lean = rnd.choice((0, 0, 0, .035, -.035)); a_, b_ = rnd.random() < .16, rnd.random() < .3; up = b_ if move else a_
    if move: lean *= -.4; z += .035 * up
    m.cyl(x, y, z, z + h * .5, .062, .056, under, 7); m.rod((x, y, z + h * .4), (x + lean * .4, y + lean, z + h), .056, .036, c, 7); a, b, t = x + lean * .6, y + lean * 1.5, z + h + .034
    m.ball(a, b, t, .036, rnd.choice(('skin', 'skinL', 'skinL')), 1.1, 7); k = rnd.random(); k < .8 and m.ball(a - .008, b, t + .018, .034, rnd.choice(('gwHair', 'gwHair', 'gwStraw', 'gwGreyM')) if k < .6 else rnd.choice(('gwCream', 'gwWine', 'gwOchre')), .7, 7)
    s = rnd.choice((-1, 1)); up and m.rod((x, y + s * .04, z + h * .8), (x + .02, y + s * .085, z + h + .1), .013, .011, 'skin', 5)

# The Colosseum: 14 x 12 tiles. It keeps the bowl of the small one, and its 36 bays.
CA, CB, FH = 5.0, 6.0, .816
def big(u, d, z): t = u * math.tau / 36; a, b = CA - d * (CA - IN_A - WIDE), CB - d * (CB - IN_B - WIDE); return a * math.cos(t), b * math.sin(t), z
LOOKS = [dict(wall='gwStucco', arch='travL', foot='gwFired', shaft='gwPlaster', rail='tufaL'), dict(wall='gwPlaster', arch='gwOchre', foot='gwPlaster', shaft='gwOchre', rail='gwFired'), dict(wall='gwStucco', arch='travL', foot='gwPlaster', shaft='gwPlaster', rail='gwGroundB')]
def small_bowl(m, keep): # what stays of the small one
    q = kit.Model(12); amphitheatre(q, 5, 0)
    for mt, (V, F) in q.p.items():
        L = [f for f in F if keep(*(sum(V[i][k] for i in f) / len(f) for k in range(3)), mt)]; L and m.add(V, L, mt)
def ring_seats(m, u, seed): # ten rows above the old ones, for one bay
    for i in range(10): d, z = 1 - .062 * i, 1.0 + .145 * i; bent(m, big, u, u + 1, d - .066, d + .006, z - .05, z + .145 * (i > -1) - .03, 'seatF', 2); bent(m, big, u, u + 1, d - .066, d + .008, z + .115, z + .145, ('seatS', 'seatU', 'seatT')[(i * 2 + u + seed) % 3], 2); u % 3 == 1 and bent(m, big, u + .38, u + .62, d - .03, d + .03, z + .1, z + .2, 'seatT')
def high_life(m): # what one sees on the wall
    for k, fl in ((31, 1), (2, 2), (26, 1)): [bent(m, lambda u, d, z: big(k + u, d, z), .25 + .14 * i, .36 + .14 * i, -.012, -.006, FH * fl + .02, FH * fl + .2, c) for i, c in enumerate(('gwWhite', 'gwGroundB', 'gwWine', 'gwWhite'))]
    bent(m, big, 33.1, 33.9, -.006, .0, FH * 3 + .2, FH * 3 + .7, 'gwNewTile', 3); bent(m, big, 29.02, 29.17, -.008, 0, FH + .2, FH * 2 - .12, 'gwBrick'); bent(m, big, 34.84, 34.98, -.008, 0, FH * 2 + .1, FH * 2 + .6, 'gwBrick')
    for _ in range(26): u = m.r.uniform(26, 38); z = FH * m.r.choice((1, 2, 3, 3)); p = big(u, -.02, z); m.add([(p[0] - .02, p[1], z), (p[0] + .02, p[1], z), (p[0], p[1] - .03, z + .12)], [(0, 1, 2)], 'gwLeaf')
    [bird(m, *big(u, .01, FH * 4 + .06), 1 + u) for u in (30.2, 30.5, 34.1)]
def colosseum(m, f, v): # f: 1 half built, 5 finished, 6 with its guests, 7 the same without its near side: the game lays 6 thinly over it
    import random
    done = f >= 5; near = lambda k: f == 7 and (k % 36 > 23 or k % 36 < 3); o = lambda x, y, a, b: (x / a) ** 2 + (y / b) ** 2; m.r.seed(9)
    # The street that goes round it
    N = 72; E = [(CA + .0) * math.cos(i * math.tau / N) for i in range(N)]; ring_ = [(min(5.95, max(-5.95, 7.4 * math.cos(i * math.tau / N))), min(6.95, max(-6.95, 8.6 * math.sin(i * math.tau / N)))) for i in range(N)]
    for i in range(N): j = (i + 1) % N; p, q = big(i / 2, .02, 0), big((i + 1) / 2, .02, 0); m.add([(p[0], p[1], .012), (*ring_[i], .012), (*ring_[j], .012), (q[0], q[1], .012), (*ring_[i], 0), (*ring_[j], 0)], [(0, 1, 2, 3), (1, 4, 5, 2)], 'gwPave' if done or 9 <= i // 2 < 18 else 'siteE')
    if done:
        small_bowl(m, lambda x, y, z, mt: o(x, y, 1.8, 2.22) > 1 and o(x, y, 3.0, 3.42) < 1 and z < 1.0 and mt not in ('gwSail', 'gwSailD', 'gwPlankD', 'gwNet', 'tileA', 'tileC', 'gwFired', 'rope', 'gwWhite', 'gwHair'))
        n = 72; W_ = lambda k, a=0: [((1.8 * k + a) * math.cos(i * math.tau / n), (2.22 * k + a) * math.sin(i * math.tau / n)) for i in range(n)]; m.prism(W_(1), FLOOR - .02, FLOOR, 'gwSand'); A, B = W_(1), W_(1, .03); top = .13
        for i in range(n): j = (i + 1) % n; m.add([(*A[i], FLOOR), (*A[j], FLOOR), (*A[j], top), (*A[i], top)], [(0, 1, 2, 3)], 'gwMarble' if i % 6 else 'gwDark' if i % 18 == 0 else 'gwLimeD'); m.add([(*A[i], top + .02), (*A[j], top + .02), (*B[j], top + .02), (*B[i], top + .02), (*A[i], top - .03), (*A[j], top - .03)], [(0, 1, 2, 3), (0, 1, 5, 4)], 'gwBronzeD'); m.add([(*A[i], FLOOR + .05), (*A[j], FLOOR + .05), (*A[j], FLOOR + .16), (*A[i], FLOOR + .16)], [], 'gwWine')
        for k in (.8, .55, .3): Q = W_(k); [m.add([(*Q[i], FLOOR + .003), (*Q[(i + 1) % n], FLOOR + .003), (Q[(i + 1) % n][0] * .985, Q[(i + 1) % n][1] * .985, FLOOR + .003), (Q[i][0] * .985, Q[i][1] * .985, FLOOR + .003)], [(0, 1, 2, 3)], 'gwSandD') for i in range(n)]
    else: small_bowl(m, lambda x, y, z, mt: o(x, y, 3.13, 3.55) < 1 and z < 1.2 and mt not in ('gwSail', 'gwSailD', 'gwPlankD', 'rope', 'gwPlank'))
    # How far each bay is, floor by floor. Each has its own clock
    def state(k, fl):
        if done: return READY
        q = k // 9; j = k % 9
        if q == 1: return READY if fl < 2 else (READY if j > 3 else BARE)
        if q == 0: return (READY, BARE if j > 2 else FORM if j > 0 else RAW, FORM if j > 6 else RAW if j > 5 else 0)[fl]
        if q == 2: return (BARE if j < 5 else FORM if j < 7 else RAW, BARE if j < 1 else FORM if j < 3 else RAW if j < 4 else 0, 0)[fl]
        return (RAW if j < 3 else 0 if j < 6 else FORM if j < 8 else BARE, 0, 0)[fl]
    uses = {27: 'stall', 28: 'stall', 30: 'beds', 32: 'stall', 33: 'stall', 35: 'stall', 0: 'stall', 2: 'beds', 3: 'stall', 24: 'stall', 25: 'stall', 21: 'stall', 6: 'stall', 7: 'stall', 12: 'stall', 15: 'stall'}
    for k in range(36):
        P = lambda u, d, z, k=k: big(k + u, d, z)
        for fl in range(1 if near(k) else 3):
            st = state(k, fl); st and arch_bay(m, P, FH * fl + .012 * (fl == 0), FH, st, LOOKS[fl], .13, k * 5 + fl)
            if not done and st >= BARE and not (9 <= k < 18): bent(m, P, 0, 1, .13, 1.0, FH * (fl + 1) - .05, FH * (fl + 1) - .01, 'gwPave' if state(k, fl + 1 if fl < 2 else 2) < 1 or fl == 2 else 'gwWorn', 2)
        st = state(k, 0)
        if st == READY: bent(m, P, .4, .6, -.02, -.012, .69, .75, 'gwWine'); k in uses and fill_arch(m, P, uses[k], k)
        if st == 0: bent(m, P, -.06, .16, -.01, .14, .0, .1, 'tufaL'); m.r.random() < .7 and bent(m, P, .3, .55, .2, .3, .0, .12, 'tufa') # only the foot of it
        if near(k): continue
        if done or 9 <= k < 18: ring_seats(m, k, 0)
        if done or 13 <= k < 18: # the walk below the roof, and the top wall
            fin = done or k > 14; T0, T1 = FH * 3, FH * 4; bent(m, P, 0, 1, 0, .39, T0 - .02, T0 + .01, 'travL', 2); bent(m, P, 0, 1, 0, .045, T0, T1, 'gwStucco' if fin else 'gwBrick', 2)
            if fin: bent(m, P, 0, 1, -.03, .06, T1, T1 + .06, 'travL', 2); bent(m, P, -.05, .05, -.014, 0, T0, T1, 'gwPlaster'); bent(m, P, 0, 1, -.006, 0, T0, T0 + .16, 'gwFired', 2); k % 2 and (bent(m, P, .4, .6, -.004, 0, T0 + .36, T0 + .56, 'gwDark'), bent(m, P, .36, .64, -.014, -.004, T0 + .56, T0 + .6, 'travL')); m.rod(P(.03, .3, T0), P(.03, .3, T0 + .52), .04, .034, ('gwYellowM', 'gwGreen', 'gwPlaster')[k % 3], 8)
            if fin: [m.add([P(a, .02, T0 + .68), P(b, .02, T0 + .68), P(b, .36, T0 + .5), P(a, .36, T0 + .5)], [(0, 1, 2, 3)], 'tileA' if i % 2 else 'tileC') for i, (a, b) in enumerate((q / 8, (q + 1) / 8) for q in range(8))]
        if done: bent(m, P, .44, .56, -.05, 0, 2.86, 2.92, 'travL'); m.rod(P(.5, -.035, 2.6), P(.5, -.035, 3.86), .026, .018, 'gwPlankD', 6); m.ball(*P(.5, -.035, 3.88), .03, 'gwFired', 1, 6); m.rod(P(.5, -.035, 3.8), P(1.5, -.035, 3.8), .006, None, 'rope', 4)
    if done:
        for k in range(8, 19): # three of eight parts of the awning are open
            m.rod(big(k + .5, -.03, 3.8), big(k + .5, 1.2, 3.02), .009, None, 'rope', 4)
            if k < 18:
                for j in range(4): a, b = k + .5 + j / 4, k + .5 + (j + 1) / 4; g = lambda q: .07 * math.sin((q - k - .5) * math.pi); m.add([big(a, .0, 3.76 - g(a)), big(b, .0, 3.76 - g(b)), big(b, 1.16, 3.02 - g(b)), big(a, 1.16, 3.02 - g(a))], [(0, 1, 2, 3)], 'gwGroundB' if k in (11, 12) and j % 2 else 'gwSail' if j % 2 else 'gwSailD')
        # Small true things: washing, a mended bay, weeds high up, a dog, birds, a painted notice
        if f == 7: pass
        else: high_life(m)
        dog_asleep(m, 3.4, -5.9, .012, .7); [bird(m, x, y, .012, x) for x, y in ((1.2, -6.5), (1.5, -6.6), (1.35, -6.3), (.6, -6.6))]
        for x, y, h in ((5.3, -6.3, 1.1), (-5.35, -6.35, 1.15), (5.4, 6.3, 1.1), (-5.4, 6.4, 1.1)): tree(m, x, y, h)
    else:
        # Poles before the bays where they work, the wheel, and the goods that wait
        for k, h in [(k, 2.2) for k in range(1, 8)] + [(k, 1.4) for k in range(18, 24)] + [(k, 3.2) for k in range(12, 16)]:
            for u in (0, .5): m.rod(big(k + u, -.13, 0), big(k + u, -.13, h + .25), .019, .016, 'pole', 5)
            for z in [q for q in (.75, 1.55, 2.4, 3.1) if q < h + .1]: m.rod(big(k, -.14, z), big(k + 1.05, -.14, z), .013, None, 'pole', 5); (k + int(z)) % 3 and bent(m, big, k, k + 1, -.12, -.03, z, z + .016, 'woodL')
        crane(m, 4.9, -4.6, (3.7, -2.9, 2.2), .5, 'tufaL', 1.0, ((5.6, -5.4), (5.7, -4.0))); blocks(m, 1.2, -6.4, (5, 4, 3), 'tufa', (.27, .2, .16)); blocks(m, 2.9, -6.4, (3, 2), 'tufaL', (.27, .2, .16)); bricks(m, -1.0, -6.6, 5, 5, 6, 'brick'); bricks(m, -2.4, -6.3, 4, 3, 4, 'brick'); logs(m, -4.6, -6.4, 1.3, 9, 'x', 'gwPlankL', .045); lime_pit(m, 4.9, -6.2); heap(m, -5.2, -4.9, .5, .32, 'gwSandD'); heap(m, -5.3, -3.9, .4, .28, 'gwLoose')
        # The games go on: a cloth over the old rows on the side where they lift
        for i in range(8): a, b = 24.5 + i, 25.5 + i; Q = lambda u, d, z: big(u, d, z); m.add([Q(a, 1.02, 1.62), Q(b, 1.02, 1.62), Q(b, 1.36, 1.35), Q(a, 1.36, 1.35)], [(0, 1, 2, 3)], 'gwSail' if i % 2 else 'gwSailD'); m.rod(Q(a, 1.02, 1.0), Q(a, 1.02, 1.64), .018, None, 'gwPlankD', 5); m.rod(Q(a, 1.36, .5), Q(a, 1.36, 1.36), .014, None, 'gwPlankD', 5)
    if f in (6, 7):
        rnd = random.Random(5); up = (RIM - .1 - FLOOR - .27) / NINE; deep = (WIDE - .42) / NINE
        for i in range(3, 9):
            d, z = .1 + deep * i + .1, FLOOR + .27 + up * (i + 1); n = int(math.tau * (1.5 + d) / .2)
            for j in range(n): t = (j + rnd.uniform(-.2, .2)) * math.tau / n; rnd.random() < .78 and abs((t / (math.tau / 12)) % 1 - .5) > .06 and sitter(m, (*oval(d, t), z), rnd)
        for i in range(10):
            d, z = 1 - .062 * i - .03, 1.145 + .145 * i; n = int(math.tau * (3.3 + .15 * i) / .21)
            for j in range(n): u = (j + rnd.uniform(-.2, .2)) * 36 / n; rnd.random() < .74 - .02 * i and not near(int(u)) and not (int(u) % 3 == 1 and .33 < u % 1 < .67) and sitter(m, big(u, d, z), rnd)

# The great circus: 9 x 24 tiles. Lower seats, a ring of arches with high seats, and only the curve is new
LANE = 9.4 # the straight goes from -7.5 to this height on the map
CY = -7.5
def side(s): return lambda u, d, z: (s * (4.45 - d), u, z)
def curve(u, d, z): t = math.pi * (1 + u / 14); return (4.45 - d) * math.cos(t), CY + (4.45 - d) * math.sin(t), z
CLOOK = [dict(wall='gwPlaster', arch='travL', foot='gwFired', shaft='gwPlaster', rail='tufaL'), dict(wall='gwStucco', arch='gwOchre', foot='gwOchre', shaft='gwStucco', rail='tufaL')]
def circus_low(m, P, seed): # the lower rows, of stone. Gives back where people sit
    rows = []
    for i in range(5): z = .3 + .135 * i; d = 2.0 - .165 * i; bent(m, P, 0, 1, d - .18, d, 0 if i == 0 else z - .16, z - .02, 'seatF', 2); bent(m, P, 0, 1, d - .18, d + .01, z - .03, z, ('seatS', 'seatU', 'seatT')[(i + seed) % 3], 2); rows.append((d - .09, z)); seed % 3 == 1 and bent(m, P, .4, .6, d - .02, d + .07, z - .1, z - .06 + .03, 'seatT')
    bent(m, P, 0, 1, 2.08, 2.15, 0, .4, 'gwPlaster', 2); bent(m, P, 0, 1, 2.07, 2.16, .4, .44, 'travL', 2); bent(m, P, 0, 1, 2.15, 2.156, 0, .1, 'gwFired', 2); return rows
def circus_high(m, P, seed, planks=True): # the high ones, of wood, on beams
    H = 1.12; rows = []
    for i in range(5):
        z, d = H + .13 * i, 1.16 - .19 * i; rows.append((d - .08, z))
        if planks: bent(m, P, .01, .99, d - .15, d, z - .03, z, ('gwPlank', 'gwPlankL', 'gwPlank')[(i + seed) % 3], 2); bent(m, P, 0, 1, d - .19, d - .15, z - .1, z + .06, 'gwPlankD', 2)
    for u in (.02,) if planks else (.02, .52): m.rod(P(u, 1.16, 1.0), P(u, .2, H + .5), .024, None, 'gwPlankD', 5); m.rod(P(u, .1, .95), P(u, .1, H + .82), .024, .02, 'gwPlankD', 5)
    if not planks: return rows
    for z in (H + .62, H + .78): m.rod(P(0, .1, z), P(1, .1, z), .014, None, 'gwPlank', 5)
    if seed // 5 % 4 == 1: c = PARTIES[seed // 5 // 4 % 4]; bent(m, P, .1, .9, .07, .085, H + .2, H + .78, c, 3); bent(m, P, .1, .9, .066, .07, H + .62, H + .68, 'gwCream', 3) # its cloth hangs there all year
    return rows
def circus_deck(m, P, seed): [bent(m, P, 0, 1, .06 + .19 * i, .24 + .19 * i, .95, .965, ('gwPlank', 'gwPlankL', 'gwPlankD', 'gwPlank', 'gwPlankL', 'gwPlank')[(i + seed) % 6], 2) for i in range(6)]; bent(m, P, 0, 1, 0, .07, .95, 1.02, CLOOK[seed // 3 % 2]['wall'], 2)
def circus_bay(m, P, st, use, seed, crowd=None, low=True): # one arch, and all rows above and before it
    st and arch_bay(m, P, .012, .95, st, CLOOK[seed // 3 % 2], .22, seed); st == READY and use and fill_arch(m, P, use, seed // 3); rows = circus_low(m, P, seed) if low else []
    if st == READY: rows += circus_high(m, P, seed); circus_deck(m, P, seed)
    elif st == BARE: bent(m, P, 0, 1, .22, 1.2, .9, .95, 'gwWorn', 2)
    for d, z in rows if crowd else ():
        for j in range(5): crowd.random() < .74 and sitter(m, P((j + .5 + crowd.uniform(-.2, .2)) / 5, d, z), crowd)
def long_spina(m, done, laps=True):
    # The wall in the middle: the old one, made longer at both ends with water, trees and small shrines, not with one big stone
    a, b = CY + .4, 6.4; y0 = -.1; old = kit.Model(2); circus_spina(old, 1, 0)
    if done:
        for q0, q1 in ((a, y0 - 2.5), (y0 + 2.5, b)):
            m.box(-W, q0, 0, W, q1, .26, 'gwPlaster'); m.box(-W - .008, q0, 0, W + .008, q1, .07, 'gwRed'); m.box(-W - .02, q0, .26, W + .02, q1, .3, 'travL'); n = round((q1 - q0) / .62); [m.on((-W, q0, W, q1), s, .1 + i * .62, .5 + i * .62, .105, .225, 0, .006, 'gwOchre' if i % 2 else 'stuccoR') for i in range(n) for s in 'lr']; m.box(-.16, q0 + .5, .3, .16, q0 + 2.1, .306, 'waterS'); m.box(-.16, q0 + 2.3, .3, .16, q1 - .1, .306, 'gwTurf')
            for y in (q0 + 2.9, q0 + 3.6): m.rod((0, y, .3), (.02, y, .75), .035, .022, 'bark', 7); m.leaves(.02, y, 1.0, .27, ('cypress', 'leafB', 'leafA'), .85, 110, .04)
        cones(m, a, -1); cones(m, b, 1); y = y0 + 3.3; m.box(-.2, y - .2, .3, .2, y + .2, .75, 'gwStucco'); m.gable(-.22, y - .22, .22, y + .22, .75, .14, 'y', 'gwStucco', .04)
    for mt, (V, F) in old.p.items(): L = [q for q in F if not done or not (abs(sum(V[i][1] for i in q) / len(q)) > 2.5 or mt in ('gwOchre', 'travL') and abs(sum(V[i][1] for i in q) / len(q)) > 2.49)]; L and m.add([(x, y + y0, z) for x, y, z in V], L, mt)
    laps and put(m, lambda q: circus_dolphins(q, 4, 0), 0, y0 + 1.15, 0, k=1)
def great_circus(m, f, v): # f: 1 half built, 5 finished, 6 with its guests. v: 0 the far side, sand and gates, 1 the near side, 2 the wall in the middle: the teams run between them
    import random
    done = f >= 5; rnd = random.Random(7) if f == 6 else None; m.r.seed(5); uses = ('stall', 'stall', 'door', None, 'stall', 'hay', 'door', 'door', 'stall', None, 'beds', 'stall', 'door', 'stall', 'hay', 'stall')
    def state(s, k): # k from the curve to the gates
        if done: return READY
        if s < 0: return READY if k > 8 else BARE if k > 5 else FORM if k > 4 else RAW if k > 2 else 0
        return BARE if k > 13 else FORM if k > 12 else RAW if k > 10 else 0
    if v == 2: return long_spina(m, done)
    for s in ((-1,) if v == 0 else (1,)):
        for k in range(16):
            y = CY + k; P = lambda u, d, z, y=y, s=s: (s * (4.45 - d), y + (u if s > 0 else 1 - u), z); st = state(s, k); low = done or s < 0 and k > 1; circus_bay(m, P, st, uses[(k * 5 + (s > 0)) % 16], k * 5 + s + 1, rnd, low)
            if st == 0: bent(m, P, 0, .2, 0, .22, 0, .1, 'tufaL')
            if not done and st in (RAW, FORM): [m.rod(P(u, -.14, 0), P(u, -.14, 1.3), .018, .015, 'pole', 5) for u in (0, .5)]; m.rod(P(0, -.15, .8), P(1, -.15, .8), .013, None, 'pole', 5)
    for k in range(14): # the curve. Its right half belongs to the near side, or the straight would cover it
        if (k > 7) != (v == 1) or done and k in (6, 7): continue
        P = lambda u, d, z, k=k: curve(k + u, d, z)
        if done: circus_bay(m, P, READY, ('stall', None, 'door')[k % 3], k * 7, rnd, True)
        else: bent(m, P, 0, .2, 0, .22, 0, .1, 'tufaL'); k % 3 == 0 and heap(m, *curve(k + .5, 1.2, 0)[:2], .3, .2, 'gwLoose')
    if v == 1:
        if not done:
            for k in range(9): y = CY + 2 * k; put(m, lambda q: circus_bank(q, 1, 0), 2.45, y + 1, 0) if y < 7 else None
            blocks(m, 3.6, -1.0, (4, 3, 2), 'tufa', (.27, .2, .16)); bricks(m, 3.7, 1.2, 4, 4, 5, 'brick'); logs(m, 3.4, -4.0, 1.4, 8, 'y', 'gwPlankL', .045); lime_pit(m, 3.8, -5.6)
        return
    m.box(-4.48, -11.98, 0, 4.48, 11.98, .008, 'gwPave' if done else 'gwTurf'); R2 = 2.3
    m.box(-R2, CY, .008, R2, LANE, .013, 'gwSand'); m.box(-3.2, 7.9, .008, 3.2, 9.6, .0131, 'gwSand'); round_part(m, 0, R2, .008, .013, 'gwSand', 180, 360, 40, CY); [m.box(s * .36, CY, .013, s * 1.36, LANE, .0145, 'gwSandD') for s in (-1, 1)]; round_part(m, .4, 1.36, .013, .0145, 'gwSandD', 180, 360, 40, CY)
    for i, x in enumerate(LANES): w = .022 if i < 4 else .015; [m.box(s * x - w, CY, .0145, s * x + w, LANE - .6 - .1 * i, .0155, 'gwRut' if i < 4 else 'gwSandD') for s in (-1, 1)]; round_part(m, x - w, x + w, .0145, .0155, 'gwRut' if i < 4 else 'gwSandD', 180, 360, 40, CY)
    # The way in for the parade, in the middle of the curve
    if done:
        P = lambda u, d, z: curve(6 + u, d, z)
        for a, b in ((0, .45), (1.55, 2)): bent(m, P, a, b, -.12, 2.1, 0, 1.75, 'gwPlaster', 2); bent(m, P, a, b, -.135, -.12, 0, .3, 'gwFired', 2)
        for j in range(10): q = lambda i: .45 + 1.1 * i / 10; z = .8 + .5 * math.sqrt(1 - ((j - 4.5) / 5) ** 2); bent(m, P, q(j), q(j + 1), -.12, 2.1, z, 1.75, 'gwPlaster'); bent(m, P, q(j), q(j + 1), -.14, -.12, z, z + .1, 'travL')
        bent(m, P, -.05, 2.05, -.17, 2.14, 1.75, 1.82, 'travL', 4); bent(m, P, .1, 1.9, -.05, 1.9, 1.82, 1.9, 'gwWorn', 4); [m.rod(P(u, 0, 1.8), P(u, 0, 2.6), .02, .015, 'gwPlankD', 5) or bent(m, P, u, u + .4, -.006, 0, 2.25, 2.55, c, 3) for u, c in ((.25, 'gwRed'), (.75, 'gwWhite'), (1.25, 'gwBlue'), (1.65, 'gwGreen'))]
    # The gates: the four old ones and four more, between two towers
    for s in (-1, 1):
        if done or s < 0: put(m, lambda q: circus_gates(q, 1, 0), s * 1.95, 10.7, 0, 0, .8)
    for s in ((-1, 1) if done else (-1,)):
        x = s * 4.12; m.box(x - .34, 10.0, 0, x + .34, 11.35, 2.1, 'gwPlaster'); m.box(x - .35, 9.99, 0, x + .35, 11.36, .3, 'gwFired'); m.box(x - .39, 9.95, 1.2, x + .39, 11.4, 1.26, 'travL'); m.box(x - .4, 9.94, 2.1, x + .4, 11.41, 2.17, 'travL'); [m.on((x - .34, 10.0, x + .34, 11.35), q, u, u + .16, 1.45, 1.8, 0, .008, 'gwDark') for q, U in (('f', (.26,)), ('r', (.3, .85))) for u in U]; m.gable(x - .36, 9.98, x + .36, 11.38, 2.17, .3, 'y', 'gwPlaster', .06)
        if s > 0: m.rod((x, 10.65, 2.4), (x, 10.65, 3.5), .024, .016, 'gwPlankD', 6); m.add([(x, 10.65, 3.45), (x + .45, 10.6, 3.36), (x + .42, 10.62, 3.14), (x, 10.65, 3.2)], [(0, 1, 2, 3)], 'gwBlue') # the winner's colour
    if not done: scaffold(m, (1.0, 10.1, 3.9, 11.3), [.75], 1.3, .1, .6, 'fr', braces=False); bricks(m, 2.0, 9.3, 4, 4, 5, 'brick')


# ---------- the Colosseum, part by part ----------
S.update({'gwMortar': ('#cbb78f', '#c3ae86', 3, '')}) # beaten lime on a vault, before anything stands on it
# One part is three bays. Three parts of a quarter follow each other, each with its own clock: piers, a form of wood, bare brick, plaster. The small amphitheatre stands in the middle from the first day.
QUARTERS = {'bl': 1, 'br': 0, 'fl': 2, 'fr': 3} # the far one first, the near one last: so one looks inside for years
def inward(x, y): return (2 if y < 0 else 0) if abs(y) > abs(x) else (3 if x < 0 else 1) # who works at a round wall looks to its middle
def at_ring(u, d, z, turn=0): x, y, z = big(u, d, z); return round(x, 2), round(y, 2), round(z, 2), (inward(x, y) + turn) % 4
def stairs_in(m, P, seed=0): # steps that go up into the dark, and the rope that parts the ways
    for i in range(6): bent(m, P, .2, .8, .02 + .035 * i, .24, .012 + .07 * i, .082 + .07 * i, 'travL' if i % 2 else 'gwStep')
    m.rod(P(.24, -.02, .3), P(.76, -.02, .3), .01, None, 'rope', 4); [m.rod(P(u, -.02, 0), P(u, -.02, .32), .016, None, 'gwPlankD', 5) for u in (.24, .76)]
def grow_colosseum():
    small = GROW['amphitheatre'](); g = Growth('colosseum', 13); g.plot = (5.96, 6.96); A = g.add; own = lambda key, *d, **k: (g.draw(key, *d, **k), g.final.add(key))[0]; quarter = lambda j: next(q for q, n in QUARTERS.items() if n == j // 3)
    for k in small.final: g.geo['old ' + k] = small.geo[k]
    P_ = lambda k: (lambda u, d, z: big(k + u, d, z)); ground = lambda q: range(QUARTERS[q] * 18, QUARTERS[q] * 18 + 18); arch3 = range(12)
    edge = lambda i: (min(5.95, max(-5.95, 7.4 * math.cos(i * math.tau / 72))), min(6.95, max(-6.95, 8.6 * math.sin(i * math.tau / 72))))
    def band(m, i, a, b, z, mt): p, q = a(i), b(i); r, t = b(i + 1), a(i + 1); m.add([(*p[:2], z), (*q[:2], z), (*r[:2], z), (*t[:2], z), (*q[:2], z - .012), (*r[:2], z - .012)], [(0, 1, 2, 3), (1, 4, 5, 2)], mt)
    g.draw('site', lambda m: [band(m, i, lambda i: oval(WIDE - .08, i * math.tau / 72), edge, .01, 'siteE') for i in range(72)])
    uses = {q: [n * 9 + i for i in ((0, 1, 3, 5, 6, 8) if n in (2, 3) else (1, 2, 4, 6, 7))] for q, n in QUARTERS.items()}
    for q, n in QUARTERS.items():
        a = n * math.pi / 2; g.draw('ditch ' + q, lambda m: [bent(m, P_(k), 0, 1, -.02, 1.0, 0, .02, 'gwLoose', 2) for k in range(n * 9, n * 9 + 9)] + [m.ball(*big(n * 9 + (i * 1.37) % 9, .1 + (i * .29) % .8, .02), .07, 'gwEarthD' if i % 2 else 'gwEarthL', .5, 6) for i in range(26)])
        g.draw('foot ' + q, lambda m: [bent(m, P_(k), 0, 1, d, d + .3, 0, .09, mt, 2) for k in range(n * 9, n * 9 + 9) for d, mt in ((-.02, 'tufa'), (.7, 'tufaL'))] + [bent(m, P_(k), 0, 1, .28, .7, 0, .05, 'rubble', 2) for k in range(n * 9, n * 9 + 9)])
        own('floor ' + q, lambda m: [bent(m, P_(k), 0, 1, -.02, 1.0, 0, .013, 'gwMortar', 2) for k in range(n * 9, n * 9 + 9)]); own('street ' + q, lambda m: [band(m, i, lambda i: big(i / 2, .02, 0), edge, .012, 'gwPave') for i in ground(q)])
        g.draw('bank ' + q, lambda m: hoop(m, WIDE - .3, WIDE - .02, 0, RIM - .07, 'gwLoose', a, a + math.pi / 2, faces='to'))
        own('use ' + q, lambda m: [fill_arch(m, P_(k), 'stall', k) for k in uses[q]]); in_q = lambda x, y: (y > 0) == (q[0] == 'b') and (x > 0) == (q[1] == 'r')
        o_ = lambda x, y, a, b: (x / a) ** 2 + (y / b) ** 2; own('bowl ' + q, lambda m: kept(m, lambda k: amphitheatre(k, 5, 0), lambda x, y, z, mt: in_q(x, y) and o_(x, y, 1.8, 2.22) > 1 and o_(x, y, 3.0, 3.42) < 1 and z < 1.0 and mt not in ('gwSail', 'gwSailD', 'gwPlankD', 'gwNet', 'tileA', 'tileC', 'gwFired', 'rope', 'gwWhite', 'gwHair')))
    n = 72; W_ = lambda k, a=0: [((1.8 * k + a) * math.cos(i * math.tau / n), (2.22 * k + a) * math.sin(i * math.tau / n)) for i in range(n)]
    def sand(m):
        m.prism(W_(1), FLOOR - .02, FLOOR, 'gwSand')
        for k in (.8, .55, .3): Q = W_(k); [m.add([(*Q[i], FLOOR + .003), (*Q[(i + 1) % n], FLOOR + .003), (Q[(i + 1) % n][0] * .985, Q[(i + 1) % n][1] * .985, FLOOR + .003), (Q[i][0] * .985, Q[i][1] * .985, FLOOR + .003)], [(0, 1, 2, 3)], 'gwSandD') for i in range(n)]
    def first_row(m, q): # marble, with the names of those who sit there, and a bronze rail
        X, Y = W_(1), W_(1, .03); top = .13
        for i in ground(q): j = (i + 1) % n; m.add([(*X[i], FLOOR), (*X[j], FLOOR), (*X[j], top), (*X[i], top)], [(0, 1, 2, 3)], 'gwMarble' if i % 6 else 'gwDark' if i % 18 == 0 else 'gwLimeD'); m.add([(*X[i], top + .02), (*X[j], top + .02), (*Y[j], top + .02), (*Y[i], top + .02), (*X[i], top - .03), (*X[j], top - .03)], [(0, 1, 2, 3), (0, 1, 5, 4)], 'gwBronzeD')
    g.draw('dug', lambda m: (m.prism(W_(1), FLOOR - .02, FLOOR - .01, 'gwLoose'), [m.add([(*p, FLOOR), (*r, FLOOR), (*r, .13), (*p, .13)], [(0, 1, 2, 3)], 'gwEarthD') for p, r in zip(W_(1), W_(1)[1:] + W_(1)[:1])])); own('wide sand', sand); [own('marble ' + q, lambda m, q=q: first_row(m, q)) for q in QUARTERS]
    DECK = (1.0, .55, .4)
    def poles(m, k, z0, z1): # they stand on beams in the wall, floor for floor
        for u in (0, .5): m.rod(big(k + u, -.13, z0), big(k + u, -.13, z1 + .28), .018, .015, 'pole', 5); m.rod(big(k + u, .02, z0 + .02), big(k + u, -.15, z0 + .02), .018, None, 'pole', 5)
        for z in (z0 + .42, z1): m.rod(big(k, -.14, z), big(k + 1, -.14, z), .013, None, 'pole', 5); bent(m, big, k, k + 1, -.12, -.03, z, z + .016, 'woodL')
    def bays(m, fl, j, st):
        for k in range(j * 3, j * 3 + 3):
            arch_bay(m, P_(k), FH * fl + .012 * (fl == 0 and st == READY), FH, st, LOOKS[fl], .13, k * 5 + (fl if st == READY else 0)) # until the plaster all three floors are the same drawing, 40 pixels higher
            if st >= BARE: bent(m, P_(k), 0, 1, .13, .4, FH * (fl + 1) - .05, FH * (fl + 1) - .01, 'gwMortar', 2); st == READY and fl < 2 and bent(m, P_(k), 0, 1, .4, DECK[fl], FH * (fl + 1) - .05, FH * (fl + 1) - .01, 'gwMortar', 2)
            if st in (FORM, BARE): poles(m, k, FH * fl, FH * (fl + 1))
            if st == READY and fl == 0: bent(m, P_(k), .4, .6, -.02, -.012, .69, .75, 'gwWine') # its number
    def rows(m, j, half): # high seats, five rows each time
        for u in range(j * 3, j * 3 + 3):
            for i in range(half * 5, half * 5 + 5): d, z = 1 - .062 * i, 1.0 + .145 * i; bent(m, big, u, u + 1, d - .066, d + .006, z - .05, z + .115, 'seatF', 2); bent(m, big, u, u + 1, d - .066, d + .008, z + .115, z + .145, ('seatS', 'seatU', 'seatT')[(i * 2 + u) % 3], 2); u % 3 == 1 and bent(m, big, u + .38, u + .62, d - .03, d + .03, z + .1, z + .2, 'seatT')
            half == 0 and bent(m, big, u, u + 1, .34, .4, FH * 2 - .02, FH * 2, 'gwMortar', 2)
    T0, T1 = FH * 3, FH * 4
    def top(m, j, fin):
        for k in range(j * 3, j * 3 + 3):
            P = P_(k); bent(m, P, 0, 1, 0, .39, T0 - .02, T0 + .01, 'travL', 2); bent(m, P, 0, 1, 0, .045, T0, T1 if fin else T0 + (.34, .52, .42)[k % 3], 'gwStucco' if fin else 'gwBrick', 2)
            if not fin: poles(m, k, T0 - .1, T0 + .5); continue
            bent(m, P, 0, 1, -.03, .06, T1, T1 + .06, 'travL', 2); bent(m, P, -.05, .05, -.014, 0, T0, T1, 'gwPlaster'); bent(m, P, 0, 1, -.006, 0, T0, T0 + .16, 'gwFired', 2); k % 2 and (bent(m, P, .4, .6, -.004, 0, T0 + .36, T0 + .56, 'gwDark'), bent(m, P, .36, .64, -.014, -.004, T0 + .56, T0 + .6, 'travL')); m.rod(P(.03, .3, T0), P(.03, .3, T0 + .52), .04, .034, ('gwYellowM', 'gwGreen', 'gwPlaster')[k % 3], 8)
            [m.add([P(a, .02, T0 + .68), P(b, .02, T0 + .68), P(b, .36, T0 + .5), P(a, .36, T0 + .5)], [(0, 1, 2, 3)], 'tileA' if i % 2 else 'tileC') for i, (a, b) in enumerate((q / 8, (q + 1) / 8) for q in range(8))]
    def masts(m, n):
        for k in range(n * 9, n * 9 + 9): P = P_(k); bent(m, P, .44, .56, -.05, 0, 2.86, 2.92, 'travL'); m.rod(P(.5, -.035, 2.6), P(.5, -.035, 3.86), .026, .018, 'gwPlankD', 6); m.ball(*P(.5, -.035, 3.88), .03, 'gwFired', 1, 6); m.rod(P(.5, -.035, 3.8), P(1.5, -.035, 3.8), .006, None, 'rope', 4)
    def awning_(m, a_, b_): # between ropes, from the masts to the inside
        for k in range(a_, b_):
            m.rod(big(k + .5, -.03, 3.8), big(k + .5, 1.2, 3.02), .009, None, 'rope', 4); k == b_ - 1 and m.rod(big(k + 1.5, -.03, 3.8), big(k + 1.5, 1.2, 3.02), .009, None, 'rope', 4)
            for j in range(4): a, b = k + .5 + j / 4, k + .5 + (j + 1) / 4; c = lambda q: .07 * math.sin((q - k - .5) * math.pi); m.add([big(a, .0, 3.76 - c(a)), big(b, .0, 3.76 - c(b)), big(b, 1.16, 3.02 - c(b)), big(a, 1.16, 3.02 - c(a))], [(0, 1, 2, 3)], 'gwGroundB' if k in (11, 12) and j % 2 else 'gwSail' if j % 2 else 'gwSailD')
    for j in arch3:
        for fl in range(3): [g.draw(f'{fl} {j} {st}', lambda m, fl=fl, j=j, st=st: bays(m, fl, j, st)) for st in (RAW, FORM, BARE)]; own(f'{fl} {j}', lambda m, fl=fl, j=j: bays(m, fl, j, READY))
        for h in (0, 1): own(f'rows {j} {h}', lambda m, j=j, h=h: rows(m, j, h))
        g.draw(f'top {j} raw', lambda m, j=j: top(m, j, False)); own(f'top {j}', lambda m, j=j: top(m, j, True))
    for q, n in QUARTERS.items(): own('masts ' + q, lambda m, n=n: masts(m, n))
    for i in range(5): own(f'awning {i}', lambda m, i=i: awning_(m, 8 + 2 * i, 10 + 2 * i))
    def live(m): m.r.seed(9); high_life(m); dog_asleep(m, 3.4, -5.9, .012, .7); [bird(m, x, y, .012, x) for x, y in ((1.2, -6.5), (1.5, -6.6), (1.35, -6.3), (.6, -6.6))]
    own('life', live); own('trees', lambda m: [tree(m, x, y, h) for x, y, h in ((5.3, -6.3, 1.1), (-5.35, -6.35, 1.15), (5.4, 6.3, 1.1), (-5.4, 6.4, 1.1))])
    # ---- beside it. The crane and the heaps go with the work from corner to corner
    g.cords(5.96, 6.96); C = {'bl': (-1, 1, 'b'), 'br': (1, 1, 'r'), 'fl': (-1, -1, 'f'), 'fr': (1, -1, 'f')}
    for q, (sx, sy, side_) in C.items():
        g.lay('crane ' + q, side_, 'street fr', ('crane', 1, sx * 5.2, sy * 5.5, 0, {'bl': 3, 'br': 0, 'fl': 2, 'fr': 1}[q])); g.heaps('brick ' + q, 'brick', sx * 4.3, sy * 6.55, side=side_, below='street fr'); g.heaps('stone ' + q, 'stone', sx * 3.3, sy * 6.6, side=side_, below='street fr')
    g.shelter = [('cover', 1, 3.6, -6.5, 0, 0)]; olds = lambda *w: tuple(k for k in g.geo if k.startswith(tuple('old ' + x for x in w)))
    # ---- 1 the ground
    A('stakes', 1, 'surveyor', '', (0, 0, 0), [(('site',) + olds(''), ()), (tuple('cord ' + s for s in 'frbl'), ())], [(-3.5, -7.2, 0, 2), (3.0, -7.25, 0, 1), (6.3, 1.0, 0, 1)], 4, '', 'round the small one, which plays on')
    A('trees move', 1, 'gardener', '', (0, -3.8, 0), [((), olds('trees', 'stalls', 'life'))], [(3.6, -3.9, 0, 2), (-3.4, -4.1, 0, 3)], 2, '', 'trees and stalls go to the edge of the ground')
    for q, n in QUARTERS.items(): u = n * 9 + 4.5; A('ditch ' + q, 1, 'digger', 'earth', big(u, .5, 0), [(('ditch ' + q,), olds('yard ' + q))], [at_ring(u - 2, .5, 0), at_ring(u + .5, .3, 0, 1), at_ring(u + 2.4, .6, 0), at_ring(u + 1, -.3, 0)], 4, 'quarter of the ring', 'a ditch for the foot of the ring')
    # ---- 2 the foot
    for q, n in QUARTERS.items(): u = n * 9 + 4.5; A('foot ' + q, 2, 'mason', 'stone', big(u, .5, 0), [(('foot ' + q,), ('ditch ' + q,)), (('floor ' + q,), ('foot ' + q,))], [at_ring(u - 2.2, .5, .09), at_ring(u - .3, .2, .09, 2), at_ring(u + 2.2, .7, .09), at_ring(u + 1, -.3, 0)], 4, 'quarter of the ring', 'large stones, rubble between them, slabs over it')
    for q, n in QUARTERS.items(): u = n * 9 + 4.5; A('street ' + q, 2, 'mason', 'stone', big(u, -.4, 0), [(('street ' + q,), ('site', *('cord ' + s for s in 'frbl')) if q == 'fr' else ())], [at_ring(u - 1, -.4, 0, 1), at_ring(u + 1.4, -.35, 0)], 2, 'quarter of the street', 'one can walk round it')
    # ---- 3 to 14 three floors, quarter by quarter
    stage = 2; wave = [(0, 0), (0, 1), (1, 0), (0, 2), (1, 1), (2, 0), (0, 3), (1, 2), (2, 1), (1, 3), (2, 2), (2, 3)]; words = (('piers', 'mason', 'stone'), ('forms', 'carpenter', 'wood'), ('arches', 'mason', 'brick'), ('plaster', 'plasterer', 'paint'))
    for fl in range(3):
        for q, n in QUARTERS.items():
            stage += 1; mine = [n * 3 + (i if n in (0, 3) else 2 - i) for i in range(3)]
            for w, (i, st) in enumerate(wave):
                j = mine[i]; u = j * 3; z = FH * fl; key = f'{fl} {j}'; come = (f'{key} {st + 1}' if st < 3 else key,) + (('use ' + q,) if fl == 0 and w == 11 else ()); go = (f'{key} {st}',) if st else ()
                if w == 0: come += ('crane ' + q, f'brick {q} 3', f'stone {q} 3'); go += olds('wall ' + q, 'rim ' + q, 'stairs ' + {'bl': 'b', 'br': 'r', 'fl': 'l', 'fr': 'f'}[q]) if fl == 0 else ()
                if w == 0 and fl == 0: come += ('bank ' + q,)
                if w in (4, 8): come += (f'brick {q} {2 if w == 4 else 1}', f'stone {q} {2 if w == 4 else 1}'); go += (f'brick {q} {3 if w == 4 else 2}', f'stone {q} {3 if w == 4 else 2}')
                if w == 11: go += (f'brick {q} 1', f'stone {q} 1', 'crane ' + q)
                word, who, load = words[st]; hand = [at_ring(u + .8, .22, z, 2), at_ring(u + 2.3, .2, z)] if fl and st < 2 else [at_ring(u + .6, .16, z + FH), at_ring(u + 2.2, .2, z + FH, 1)] if st == 2 else [at_ring(u + 1.4, -.16, z + .44)] if fl else [at_ring(u + .7, -.25, 0), at_ring(u + 2.2, -.3, 0)]
                A(f'{word} {fl + 1} {q} {i + 1}', stage, who, load, big(u + 1.5, 0, z), [(come, go)], hand + [at_ring(u + 1.5, -.42, 0), (C[q][0] * 4.75, C[q][1] * 6.2, 0, 1 if C[q][0] > 0 else 3)][:4 - len(hand)], 3, f'three bays, {j + 1}')
            if fl: # new rows for this quarter
                for i, j in enumerate(mine): z = 1.15 + .72 * (fl - 1); A(f'rows {fl} {q} {i + 1}', stage, 'mason', 'stone', big(j * 3 + 1.5, .85 - .3 * (fl - 1), z), [((f'rows {j} {fl - 1}',), (olds('masts ' + q) + (olds('sails') if q == 'bl' else ())) if fl == 1 and i == 0 else ())], [at_ring(j * 3 + .7, .86 - .3 * (fl - 1), z + .15, 2), at_ring(j * 3 + 2.2, .8 - .3 * (fl - 1), z + .3)], 2, f'five rows for three bays, {fl}', 'more people can come to the games')
    # ---- 15 and 16 the top wall, a half each
    for st, half in ((15, (3, 4, 5, 2, 1, 0)), (16, (6, 7, 8, 9, 10, 11))):
        order = [(i, r) for w in range(8) for i, r in ((w, 0), (w - 2, 1)) if 0 <= i < 6]
        for w, (i, r) in enumerate(order): j = half[i]; u = j * 3; q = 'bl' if st == 15 else 'fr'; A(f"{'top wall' if r else 'top brick'} {j + 1}", st, 'plasterer' if r else 'mason', 'paint' if r else 'brick', big(u + 1.5, 0, T0), [((f'top {j}' if r else f'top {j} raw',) + (('crane ' + q,) if w == 0 else ()), ((f'top {j} raw',) if r else ()) + (('crane ' + q,) if w == 11 else ()))], [at_ring(u + .8, .2, T0, 2), at_ring(u + 2.2, .22, T0), (C[q][0] * 4.75, C[q][1] * 6.2, 0, 1 if C[q][0] > 0 else 3)], 3, 'three bays of the top wall')
    # ---- 17 wide sand and marble
    A('wide sand', 17, 'digger', 'earth', (0, 0, FLOOR), [(('dug',), olds('sand', 'rail') + tuple(k for k in olds('rows') if k.endswith('0'))), (('wide sand',), ('dug',))], [(-1.3, 0, FLOOR, 3), (-1.1, .4, FLOOR, 1), (-1.1, -.4, FLOOR, 2)], 5, '', 'the lowest rows go, the sand grows by half')
    for q, n in QUARTERS.items(): x, y = 1.45 * math.cos(math.pi / 2 * (n + .5)), 1.8 * math.sin(math.pi / 2 * (n + .5)); A('marble ' + q, 17, 'mason', 'marble', (x, y, 0), [(('marble ' + q, 'bowl ' + q), tuple(k for k in olds('rows ' + q) if not k.endswith('0')) + ('bank ' + q,))], [(-1.35, .1, FLOOR, 1), (-1.1, -.4, FLOOR, 3)], 3, 'quarter of the first row', 'names are cut into it') # the near wall hides most of the sand: they cut their stones where one sees them
    # ---- 18 the awning
    for q, n in QUARTERS.items(): A('masts ' + q, 18, 'carpenter', 'wood', big(n * 9 + 4.5, 0, T1), [(('masts ' + q,), ())], [at_ring(n * 9 + 2.5, .2, T0, 2), at_ring(n * 9 + 6.5, .2, T0, 2)], 2, 'masts of a quarter')
    for i in range(5): A(f'awning {i + 1}', 18, 'crane crew', 'cloth', big(9.5 + 2 * i, .6, 3.4), [((f'awning {i}',), ())], [at_ring(8.8 + 2 * i, .22, T0), at_ring(10 + 2 * i, .22, T0), at_ring(9.4 + 2 * i, .5, 2.3, 2)], 2, 'cloth between three ropes', 'sailors pull, a drum gives the beat')
    # ---- 19 it opens
    A('trees', 19, 'gardener', '', (5.3, -6.3, 0), [(('trees',), ())], [(4.8, -6.4, 0, 1)], 1); A('years later', 19, 'carrier', 'pottery', (0, -6.3, 0), [(('life',), ())], [(1.0, -6.4, 0, 2), (-1.2, -6.3, 0, 2)], 1, '', 'flags, washing, weeds high up, a dog')
    # ---- rest: straw on what stands open
    for fl in range(3):
        for q, n in QUARTERS.items():
            for i in range(3): j = n * 3 + (i if n in (0, 3) else 2 - i); g.open(f'arches {fl + 1} {q} {i + 1}', f'piers {fl + 2} {q} {i + 1}' if fl < 2 else f'top brick {j + 1}', *[big(j * 3 + (e + .5) / 4, .07, FH * (fl + 1)) for e in range(12)])
    for j in arch3: g.open(f'top brick {j + 1}', f'top wall {j + 1}', *[big(k + (e + .5) / 3, .02, T0 + (.34, .52, .42)[k % 3]) for k in range(j * 3, j * 3 + 3) for e in range(3)])
    # ---- what else it can be: who lives below, and the day of a show
    for q in QUARTERS: g.other('stairs ' + q, f'plaster 1 {q} 3', ['use ' + q], lambda m, q=q: [stairs_in(m, P_(k), k) for k in uses[q]]); g.other('beds ' + q, f'plaster 1 {q} 3', ['use ' + q], lambda m, q=q: [fill_arch(m, P_(k), 'beds', k) for k in uses[q]])
    import random
    def people(m, level, move, r): # the same people always. Each has a number: he comes to a third, to two thirds, or only to a full house
        rnd = random.Random(5); far_off = lambda p, wide: abs((math.degrees(math.atan2(p[1], p[0])) + 45 - 90 * r + 180) % 360 - 180) > wide # nobody sits where the near side is open, and nobody before the sand
        def one(p, share):
            q = random.Random(rnd.random()); c = q.random(); c < share and int(q.random() * 3) == level and far_off(p, 82 if p[2] > 1.1 else 62) and sitter(m, p, q, move)
        up = (RIM - .1 - FLOOR - .27) / NINE; deep = (WIDE - .42) / NINE
        for i in range(3, 9):
            d, z = .1 + deep * i + .1, FLOOR + .27 + up * (i + 1); c = int(math.tau * (1.5 + d) / .2)
            for j in range(c): t = (j + rnd.uniform(-.2, .2)) * math.tau / c; abs((t / (math.tau / 12)) % 1 - .5) > .06 and one((*oval(d, t), z), .86)
        for i in range(10):
            d, z = 1 - .062 * i - .03, 1.145 + .145 * i; c = int(math.tau * (3.3 + .15 * i) / .21)
            for j in range(c): u = (j + rnd.uniform(-.2, .2)) * 36 / c; not (int(u) % 3 == 1 and .33 < u % 1 < .67) and one(big(u, d, z), .84 - .02 * i)
    for r in (0, 1): [g.draw(f'crowd {lv + 1}{"ab"[mv]} {r}', lambda m, lv=lv, mv=mv, r=r: people(m, lv, mv, r)) for lv in range(3) for mv in (0, 1)]
    for r in (0, 1): # the near side, above its first floor. Each side of the picture has its own
        away = [(j + 3 * r) % 12 for j in (8, 9, 10, 11, 0)]; ks = [k for k in g.final if any(k in (f'1 {j}', f'2 {j}', f'top {j}', f'rows {j} 0', f'rows {j} 1') for j in away)]
        near_ = lambda p, r=r: any(int((math.atan2(p[1], p[0]) % math.tau) / math.tau * 36) // 3 == j for j in away) # masts and life on that wall go too
        masts_ = [q for q, n in QUARTERS.items() if any(j // 3 == n for j in away)]; parted = []
        for k in ['masts ' + q for q in masts_] + ['life'] + [f'awning {i}' for i in range(5)]:
            left = {}; gone_ = 0
            for mt, (V, F) in g.geo[k].items():
                keep = [f for f in F if not (near_([sum(V[i][a] for i in f) / len(f) for a in range(3)]) and sum(V[i][2] for i in f) / len(f) > FH)]; gone_ += len(F) - len(keep); keep and into(left, mt, [[V[i] for i in f] for f in keep])
            if gone_: g.geo[f'{k} left {r}'] = left; ks.append(k); parted.append(f'{k} left {r}')
        g.looks[f'open {r}'] = dict(layer='bowl', takes=ks, adds=parted, side=r)
        for lv in range(3):
            for mv in 'ab': g.looks[f'crowd {lv + 1}{mv} {r}'] = dict(layer='bowl', takes=ks, adds=parted + [f'crowd {i + 1}{mv} {r}' for i in range(lv + 1)], side=r, over=f'crowd {lv + 1}a {r}' if mv == 'b' else f'crowd {lv}a {r}' if lv else f'open {r}')
    g.points += [('lamp', *(round(v, 3) for v in big(j * 3 + 1.5, -.03, .52)), f'plaster 1 {quarter(j)} {(j % 3 if j // 3 in (0, 3) else 2 - j % 3) + 1}', '') for j in arch3]
    g.race = dict(middle=[0, 0], sand=[1.72, 2.14], floor=FLOOR, gates=[[0, -2.1], [0, 2.1]]); return g
GROW['colosseum'] = grow_colosseum

# ---------- the great circus, part by part ----------
# The small one lies in the middle of the strip and is raced on. First the track grows at both ends, then the ring of arches comes, a quarter of a side at a time.
def meals_in(m, P, seed=0): # an eating room: a long table, benches, jars
    bent(m, P, .16, .84, .02, .1, .2, .24, 'gwPlank'); bent(m, P, .2, .8, -.07, -.03, .1, .13, 'gwPlankD'); [m.jar(*P(.26 + .16 * i, .06, .24), .55, ('samian', 'clay')[(i + seed) % 2]) for i in range(4)]; bent(m, P, .84, .97, -.02, -.005, .3, .52, 'gwWhite')
def party_in(m, P, seed, colour): # one house of a party: a door in its colour, hay, a wheel
    bent(m, P, .2, .8, .03, .05, 0, .5, 'gwPlankD'); [bent(m, P, a, a + .28, .022, .03, .03, .48, colour) for a in (.2, .52)]
    if seed % 3 == 0: [m.ball(*P(.3 + .13 * i, -.05, .06), .09, 'straw', .8, 8) for i in range(3)]
    if seed % 3 == 1: [m.rod(P(.86 + .09 * math.cos(q), -.03, .12 + .1 * math.sin(q)), P(.86 + .09 * math.cos(q + .6), -.03, .12 + .1 * math.sin(q + .6)), .014, None, 'gwPlankD', 5) for q in (i * math.tau / 10 for i in range(10))]
def grow_great_circus():
    small = GROW['circus'](); SX = -CIRCUS_X; g = Growth('great_circus', 16.5); g.plot = (4.48, 11.98); A = g.add; own = lambda key, *d, **k: (g.draw(key, *d, **k), g.final.add(key))[0]; olds = lambda *w: tuple(k for k in g.geo if k.startswith(tuple('old ' + x for x in w)))
    for k in small.final: P = {}; [into(P, mt, [[(V[i][0] + SX, V[i][1], V[i][2]) for i in f] for f in F]) for mt, (V, F) in small.geo[k].items()]; g.geo['old ' + k] = P
    SEG = {'ln': (-1, 8), 'ls': (-1, 0), 'rn': (1, 8), 'rs': (1, 0)} # far side first
    straight = lambda s, k: (lambda u, d, z: (s * (4.45 - d), CY + k + (u if s > 0 else 1 - u), z)); bow = lambda k: (lambda u, d, z: curve(k + u, d, z))
    unit = {f'{q} {i}': [straight(s, k0 + 2 * (i if s > 0 else 3 - i) + (e if s > 0 else 1 - e)) for e in (0, 1)] for q, (s, k0) in SEG.items() for i in range(4)} | {f'c {i}': [bow(k) for k in ((0, 1), (2, 3), (4, 5), (8, 9), (10, 11), (12, 13))[i]] for i in range(6)}
    names = list(unit); seed = {n: i * 2 for i, n in enumerate(names)}; colour = {'ln': 0, 'ls': 1, 'rn': 2, 'rs': 3, 'c': 0}
    def where(n, u, d, z, turn=0): P = unit[n][int(u >= 1)]; x, y, z = P(u % 1, d, z); face_ = (3 if x > 0 else 1) if n[0] != 'c' else (inward(x, y - CY) + 2) % 4; return round(x, 2), round(y, 2), round(z, 2), (face_ + 2 + turn) % 4
    def poles(m, P, z1):
        for u in (0, .5): m.rod(P(u, -.14, 0), P(u, -.14, z1 + .3), .018, .015, 'pole', 5)
        for z in (.5, z1): m.rod(P(0, -.15, z), P(1, -.15, z), .013, None, 'pole', 5); bent(m, P, 0, 1, -.13, -.04, z, z + .016, 'woodL')
    def arches(m, n, st):
        for e, P in enumerate(unit[n]):
            arch_bay(m, P, .012 if st == READY else 0, .95, st, CLOOK[seed[n] // 2 % 2], .22, seed[n] + e if st == READY else e)
            if st == READY: circus_deck(m, P, seed[n] // 2 * 3)
            if st == BARE: bent(m, P, 0, 1, .22, 1.2, .9, .95, 'gwMortar', 2)
            if st in (FORM, BARE): poles(m, P, .95)
    for n in names:
        for st in (RAW, FORM, BARE): g.draw(f'arch {n} {st}', lambda m, n=n, st=st: arches(m, n, st))
        own(f'arch {n}', lambda m, n=n: arches(m, n, READY)); own(f'use {n}', lambda m, n=n: [fill_arch(m, P, 'stall', seed[n] // 2 + e) for e, P in enumerate(unit[n]) if (seed[n] // 2 + e) % 3 != 2])
        own(f'low {n}', lambda m, n=n: [circus_low(m, P, seed[n] + e) for e, P in enumerate(unit[n])]); own(f'high {n}', lambda m, n=n: [circus_high(m, P, (seed[n] + e) * 5) for e, P in enumerate(unit[n])]); g.draw(f'beams {n}', lambda m, n=n: [circus_high(m, P, 0, False) for P in unit[n]])
        g.draw(f'earth {n}', lambda m, n=n: [bent(m, P, 0, 1, 1.0, 2.1, 0, z, 'gwLoose', 2) or bent(m, P, 0, 1, 1.0, 1.5, z, z + .28, 'gwEarthL', 2) for P in unit[n] for z in (.24,)])
    # The ground and the sand. The new ends come first, the middle is rolled last.
    R2 = 2.3; meadow = lambda m: [m.box(*b, .006, 'gwTurf') for b in ((-4.48, -11.98, 0, 4.48, -5.99), (-4.48, 5.99, 0, 4.48, 11.98), (-4.48, -5.99, 0, SX - 2.99, 5.99), (SX + 2.99, -5.99, 0, 4.48, 5.99))]
    def flat(m, x0, y0, z0, x1, y1, z1, mt): m.box(x0, y0, z0, x1, y1, z1, mt)
    g.draw('field', lambda m: [flat(m, x0, y0, 0, x1, y1, .006, 'gwTurf') for x0, y0, _, x1, y1 in ((-4.48, -11.98, 0, 4.48, -5.99), (-4.48, 5.99, 0, 4.48, 11.98), (-4.48, -5.99, 0, SX - 2.99, 5.99), (SX + 2.99, -5.99, 0, 4.48, 5.99))])
    def pave(m, y0, y1, hole): # round the sand
        for a, b in ((y0, y1),):
            if hole: m.box(-4.48, a, 0, -R2, b, .008, 'gwPave'); m.box(R2, a, 0, 4.48, b, .008, 'gwPave')
            else: m.box(-4.48, a, 0, 4.48, b, .008, 'gwPave')
    own('street mid', lambda m: pave(m, CY, LANE, True)); own('street n', lambda m: pave(m, LANE, 11.98, False))
    def round_street(m):
        n = 36; P = [(R2 * math.cos(math.pi * (1 + i / n)), CY + R2 * math.sin(math.pi * (1 + i / n))) for i in range(n + 1)]; Q = [(max(-4.48, min(4.48, 6.5 * math.cos(math.pi * (1 + i / n)))), CY + 4.48 * max(-1, 1.5 * math.sin(math.pi * (1 + i / n)))) for i in range(n + 1)]
        [m.add([(*P[i], .008), (*Q[i], .008), (*Q[i + 1], .008), (*P[i + 1], .008), (*Q[i], 0), (*Q[i + 1], 0)], [(0, 1, 2, 3), (1, 4, 5, 2)], 'gwPave') for i in range(n)]
    own('street s', round_street)
    def straight_sand(m, y0, y1, fin=True):
        m.box(-R2, y0, .0, R2, y1, .013, 'gwSand' if fin else 'gwLoose')
        if not fin: return
        [m.box(s * .36, y0, .013, s * 1.36, y1, .0145, 'gwSandD') for s in (-1, 1)]; [m.box(s * x - (.022 if i < 4 else .015), y0, .0145, s * x + (.022 if i < 4 else .015), y1, .0155, 'gwRut' if i < 4 else 'gwSandD') for i, x in enumerate(LANES) for s in (-1, 1)]
    def curve_sand(m, fin=True):
        round_part(m, 0, R2, 0, .013, 'gwSand' if fin else 'gwLoose', 180, 360, 40, CY)
        if fin: round_part(m, .4, 1.36, .013, .0145, 'gwSandD', 180, 360, 40, CY); [round_part(m, x - (.022 if i < 4 else .015), x + (.022 if i < 4 else .015), .0145, .0155, 'gwRut' if i < 4 else 'gwSandD', 180, 360, 40, CY) for i, x in enumerate(LANES)]
    Y3 = (CY, -3.4, 4.6, 8.4); own('sand s', lambda m: straight_sand(m, Y3[0], Y3[1])); own('sand mid', lambda m: straight_sand(m, Y3[1], Y3[2])); own('sand n', lambda m: (straight_sand(m, Y3[2], Y3[3]), m.box(-R2, Y3[3], 0, R2, LANE, .013, 'gwSand'))); own('sand c', curve_sand); g.draw('cut s', lambda m: straight_sand(m, Y3[0], Y3[1], False)); g.draw('cut n', lambda m: straight_sand(m, Y3[2], LANE, False)); g.draw('cut c', lambda m: curve_sand(m, False))
    g.draw('ropes', lambda m: [(m.rod((s * 2.36, y, 0), (s * 2.36, y, .42), .022, None, 'gwPlankD', 5), m.rod((s * 2.36, y, .36), (s * 2.36, y + 1.0, .36), .008, None, 'rope', 4)) for s in (-1, 1) for y in [-7.4 + i for i in range(3)] + [5.0 + i for i in range(4)]] + [m.rod((2.36 * math.cos(math.pi * (1 + i / 8)), CY + 2.36 * math.sin(math.pi * (1 + i / 8)), 0), (2.36 * math.cos(math.pi * (1 + i / 8)), CY + 2.36 * math.sin(math.pi * (1 + i / 8)), .42), .022, None, 'gwPlankD', 5) for i in range(9)] + [m.rod((2.36 * math.cos(math.pi * (1 + i / 8)), CY + 2.36 * math.sin(math.pi * (1 + i / 8)), .36), (2.36 * math.cos(math.pi * (1 + (i + 1) / 8)), CY + 2.36 * math.sin(math.pi * (1 + (i + 1) / 8)), .36), .008, None, 'rope', 4) for i in range(8)])
    # The wall in the middle: the old one, and what it gets at both ends. The dolphins stay.
    sy = -.1; spina = lambda m: long_spina(m, True, False); counter = lambda m, n, up: put(m, lambda q, p=0: kept(q, lambda k: circus_dolphins(k, n, 0), lambda x, y, z, mt: (z >= 1.0701) == up), 0, sy + 1.15, 0, k=1)
    own('wall s', lambda m: kept(m, spina, lambda x, y, z, mt: y < sy - 2.5)); own('wall n', lambda m: kept(m, spina, lambda x, y, z, mt: y > sy + 2.5)); own('wall mid', lambda m: (kept(m, spina, lambda x, y, z, mt: abs(y - sy) <= 2.5), counter(m, 1, False))); own('laps', lambda m: counter(m, 1, True))
    a, b = CY + .4, 6.4; g.draw('core s', box(-W, a, 0, W, sy - 2.92, .26, 'brick')); g.draw('core n', box(-W, sy + 2.92, 0, W, b, .26, 'brick'))
    # Gates and towers
    HALF = {'l': -1, 'r': 1}; gate_at = lambda s, f=1: lambda m: put(m, lambda q, p=0: circus_gates(q, f, 0), s * 1.95, 10.7, 0, 0, .8)
    def piers(m, s, h): [m.box(s * 1.95 + .8 * (-2.3 + 1.15 * i) - .08, 10.26, .01, s * 1.95 + .8 * (-2.3 + 1.15 * i) + .08, 11.18, h, 'brick') for i in range(5)]
    def tower(m, s, st): # 1 to the knee, 2 bare, 3 finished
        x = s * 4.12
        if st < 3: m.box(x - .34, 10.0, 0, x + .34, 11.35, (.8, 2.1)[st - 1], 'brick'); st == 2 and [m.on((x - .34, 10.0, x + .34, 11.35), q, u, u + .16, 1.45, 1.8, 0, .008, 'gwDark') for q, U in (('f', (.26,)), ('r', (.3, .85))) for u in U]; [m.rod((x + s * .44, y, 0), (x + s * .44, y, (1.2, 2.4)[st - 1]), .018, None, 'pole', 5) for y in (10.0, 10.67, 11.35)]; [m.rod((x + s * .45, 9.95, z), (x + s * .45, 11.4, z), .013, None, 'pole', 5) for z in ((.7,), (.7, 1.6, 2.2))[st - 1]]; return
        m.box(x - .34, 10.0, 0, x + .34, 11.35, 2.1, 'gwPlaster'); m.box(x - .35, 9.99, 0, x + .35, 11.36, .3, 'gwFired'); m.box(x - .39, 9.95, 1.2, x + .39, 11.4, 1.26, 'travL'); m.box(x - .4, 9.94, 2.1, x + .4, 11.41, 2.17, 'travL'); [m.on((x - .34, 10.0, x + .34, 11.35), q, u, u + .16, 1.45, 1.8, 0, .008, 'gwDark') for q, U in (('f', (.26,)), ('r', (.3, .85))) for u in U]; m.gable(x - .36, 9.98, x + .36, 11.38, 2.17, .3, 'y', 'gwPlaster', .06)
    for h, s in HALF.items():
        for i, z in enumerate((.35, .95)): g.draw(f'piers {h} {i}', lambda m, s=s, z=z: piers(m, s, z))
        own(f'gates {h}', gate_at(s)); [g.draw(f'tower {h} {st}', lambda m, s=s, st=st: tower(m, s, st)) for st in (1, 2)]; own(f'tower {h}', lambda m, s=s: tower(m, s, 3))
    own('flag', lambda m: (m.rod((4.12, 10.65, 2.4), (4.12, 10.65, 3.5), .024, .016, 'gwPlankD', 6), m.add([(4.12, 10.65, 3.45), (4.57, 10.6, 3.36), (4.54, 10.62, 3.14), (4.12, 10.65, 3.2)], [(0, 1, 2, 3)], 'gwBlue')))
    # The way in for the parade, in the middle of the curve
    PG = lambda u, d, z: curve(6 + u, d, z); cheeks = ((0, .45), (1.55, 2))
    def way_in(m, st):
        if st < 3: [bent(m, PG, a, b, -.12, 2.1, 0, (.7, 1.3)[st - 1], 'brick', 2) for a, b in cheeks]; st == 2 and [m.rod(PG(.45 + 1.1 * i / 8, d, .8 + .48 * math.sin(math.pi * i / 8)), PG(.45 + 1.1 * (i + 1) / 8, d, .8 + .48 * math.sin(math.pi * (i + 1) / 8)), .03, None, 'gwPlankL', 5) for i in range(8) for d in (0, .7, 1.4, 2.0)]; return
        for a, b in cheeks: bent(m, PG, a, b, -.12, 2.1, 0, 1.75, 'gwPlaster', 2); bent(m, PG, a, b, -.135, -.12, 0, .3, 'gwFired', 2)
        for j in range(10): q = lambda i: .45 + 1.1 * i / 10; z = .8 + .5 * math.sqrt(1 - ((j - 4.5) / 5) ** 2); bent(m, PG, q(j), q(j + 1), -.12, 2.1, z, 1.75, 'gwPlaster'); bent(m, PG, q(j), q(j + 1), -.14, -.12, z, z + .1, 'travL')
        bent(m, PG, -.05, 2.05, -.17, 2.14, 1.75, 1.82, 'travL', 4); bent(m, PG, .1, 1.9, -.05, 1.9, 1.82, 1.9, 'gwWorn', 4)
    [g.draw(f'way {st}', lambda m, st=st: way_in(m, st)) for st in (1, 2)]; own('way', lambda m: way_in(m, 3)); own('colours', lambda m: [m.rod(PG(u, 0, 1.8), PG(u, 0, 2.6), .02, .015, 'gwPlankD', 5) or bent(m, PG, u, u + .4, -.006, 0, 2.25, 2.55, c, 3) for u, c in ((.25, 'gwRed'), (.75, 'gwWhite'), (1.25, 'gwBlue'), (1.65, 'gwGreen'))])
    # The box of the town: columns and a roof over the high seats, in the middle of the far side, before the line of the start
    bx = -4.35; by0, by1 = .55, 3.45
    own('box posts', lambda m: ([m.cyl(x, by0 + .1 + (by1 - by0 - .2) * i / 4, 1.0, 2.3, .06, .05, 'gwYellowM', 10) for x in (bx + .1, bx + .95) for i in range(5)], m.box(bx, by0, 2.3, bx + 1.05, by1, 2.38, 'gwBeam'), m.box(bx + .97, by0, 1.0, bx + 1.03, by1, 1.3, 'gwMarble')))
    own('box roof', lambda m: (m.slope((bx + 1.2, by0 - .1, 2.36), (bx + 1.2, by1 + .1, 2.36), (bx - .06, by1 + .1, 2.72), (bx - .06, by0 - .1, 2.72)), m.box(bx - .02, by0, 2.3, bx + .04, by1, 2.68, 'gwStucco')))
    own('box cloth', lambda m: ([m.box(bx + 1.03, by0 + .12 + .56 * i, 1.02, bx + 1.045, by0 + .6 + .56 * i, 1.28, ('gwWine', 'gwOchre')[i % 2]) for i in range(5)], [m.box(bx + .5, by0 + .35 + .5 * i, 1.55, bx + .72, by0 + .57 + .5 * i, 1.68, 'gwWine') for i in range(5)]))
    def live(m): dog_asleep(m, 4.2, -9.6, .008, .7); [bird(m, x, y, .008, x) for x, y in ((3.2, -11.3), (3.5, -11.5), (3.35, -11.1), (-3.6, -11.4))]; [m.ball(*P, .1, 'straw', .7, 8) for P in ((4.0, 9.7, .05), (3.85, 9.6, .05))]; [m.leaves(4.47, y, z, .05, ('gwLeafD', 'leafB', 'gwLeaf'), .8, 5, .03) for y, z in ((-3.1, .9), (-3.0, .8), (3.9, .95), (4.0, .84), (6.1, .5))]
    own('life', live); own('trees', lambda m: [tree(m, x, y, h) for x, y, h in ((4.0, -11.4, 1.1), (-4.0, -11.5, 1.2))])
    # ---- beside it
    g.cords(4.48, 11.98); SPOT = {'ln': (-3.9, 11.6, 'b', 3), 'ls': (-4.0, -10.9, 'f', 2), 'rn': (4.0, 9.55, 'r', 0), 'rs': (4.0, -10.9, 'f', 1), 'c': (4.0, -11.2, 'f', 1), 'g': (0, 9.75, 'b', 0)}
    for q, (x, y, side_, t) in SPOT.items(): y2 = y + (.45 if y > 0 else -.55) if abs(y) > 11 else y + .7; [g.heaps(f'{what} {q}', what, x * .9 - i * math.copysign(1.15, x or 1), min(11.6, max(-11.6, y)), side=side_, below='rolled') for i, what in enumerate(('brick', 'wood'))]
    g.lay('crane n', 'b', 'rolled', ('crane', 1, 3.6, 8.9, 0, 0)); g.lay('crane s', 'f', 'rolled', ('crane', 1, 3.9, -9.9, 0, 1)); g.shelter = [('cover', 1, 1.6, -11.6, 0, 0)]
    # ---- 1 longer
    A('stakes', 1, 'surveyor', '', (0, 0, 0), [(('field',) + olds(''), ()), (tuple('cord ' + s for s in 'frbl'), ())], [(-2.5, -12.3, 0, 2), (4.8, 3.0, 0, 1), (4.8, -6.0, 0, 1)], 4, '', 'round the small one, which races on')
    A('curve away', 1, 'digger', 'earth', (0, -4.8, 0), [((), olds('bank curve', 'rail curve'))], [(-.9, -5.2, 0, 0), (1.0, -5.0, 0, 3), (.2, -6.1, 0, 2)], 3, '', 'the turf is kept for later'); A('gates away', 1, 'carpenter', 'wood', (0, 5.2, 0), [((), olds('judge', 'parapet', 'roof', 'colour', 'gate')), ((), olds('pier', 'sill'))], [(-1.4, 4.3, 0, 0), (.6, 4.3, 0, 0), (1.8, 4.4, 0, 0)], 3, '', 'each door and each tile is used again')
    for k, y, old in (('n', 6.9, ()), ('s', -6.0, ('old track 0',)), ('c', -8.6, ())): A(f'cut {k}', 1, 'digger', 'earth', (0, y, 0), [((f'cut {k}',), old)], [(-1.2, y, 0, 3), (.4, y - .4, 0, 1), (1.4, y + .3, 0, 2)], 3, 'strip of the track')
    for k, y in (('n', 6.9), ('s', -6.0), ('c', -8.6)): A(f'sand {k}', 1, 'carrier', 'earth', (0, y, 0), [((f'sand {k}',), (f'cut {k}',))], [(-1.0, y + .2, 0, 3), (1.2, y - .3, 0, 2)], 2, 'strip of the track')
    A('ropes', 1, 'carpenter', 'wood', (0, -6, 0), [(('ropes',), ())], [(2.6, -6.4, 0, 1), (-2.6, 6.0, 0, 3)], 1, '', 'the long track can be raced on')
    for k, y in (('s', -5.0), ('n', 4.7)): A(f'wall {k} brick', 1, 'mason', 'brick', (0, y, 0), [((f'core {k}',), olds('cones ' + ('0' if k == 's' else '1'), 'base ' + ('0' if k == 's' else '1')))], [(.6, y - .6, 0, 1), (.6, y + .5, 0, 1)], 3, 'end of the wall'); A(f'wall {k}', 1, 'plasterer', 'paint', (0, y, 0), [((f'wall {k}',), (f'core {k}',))], [(.6, y - .4, 0, 1), (-.6, y + .4, 0, 3)], 2, 'end of the wall', 'water, trees, and the three cones at its end')
    A('wall mended', 1, 'plasterer', 'paint', (0, 0, 0), [(('wall mid', 'laps'), olds('wall', 'altar', 'tree', 'basin', 'top', 'beam', 'dolphin'))], [(.6, -1.2, 0, 1), (.6, 1.3, 0, 1)], 1); A('rolled', 1, 'digger', '', (0, 0, 0), [(('sand mid',), tuple(k for k in olds('track') if k != 'old track 0'))], [(-1.3, 1.0, 0, 3), (1.3, -1.2, 0, 1)], 1, '', 'rolled, raked, and driven on')
    # ---- 2 to 9: a side of arches, and its high seats
    words = (('piers', 'mason', 'stone'), ('forms', 'carpenter', 'wood'), ('arches', 'mason', 'brick'), ('plaster', 'plasterer', 'paint')); wave = [(i, w - i) for w in range(7) for i in range(4) if 0 <= w - i < 4]
    def ring(stage, q, units, crane, waves, first=()):
        for w, (i, st) in enumerate(waves):
            n = units[i]; key = f'arch {n}'; come = ((f'{key} {st + 1}',) if st < 3 else (key, f'use {n}')); go = ((f'{key} {st}',) if st else ()); last = len(waves) - 1; a, b_ = last // 3, 2 * last // 3
            if w == 0: come += (f'brick {q} 3', crane); go += tuple(first)
            if w in (a, b_): come += (f'brick {q} {2 if w == a else 1}',); go += (f'brick {q} {3 if w == a else 2}',)
            if w == last: go += (f'brick {q} 1', crane)
            word, who, load = words[st]; hand = [where(n, .4, -.35, 0), where(n, 1.4, -.4, 0)] if st in (0, 3) else [where(n, .5, .35, .96), where(n, 1.5, -.35, 0)] if st == 2 else [where(n, .6, -.4, 0), where(n, 1.5, .7, 0, 2)]
            c = g.places[crane][0]; A(f'{word} {n}', stage, who, load, unit[n][1](0, 0, 0), [(come, go)], hand + [(round(c[2] - .3, 2), round(c[3] - .5, 2), 0, 2)], 3, f'two bays {q}')
    grounds = {'ln': ('bank l', 'rail l', 'back', 'row', 'front stone'), 'ls': ('front timber', 'frame', 'bench', 'ladder'), 'rn': ('bank r2', 'bank r3', 'rail r2', 'rail r3'), 'rs': ('bank r0', 'bank r1', 'rail r0', 'rail r1')}
    for nr, q in enumerate(SEG): # the old seats of this side go only when the arches stand
        ring(2 + nr, q, [f'{q} {i}' for i in range(4)], 'crane n' if q[1] == 'n' else 'crane s', wave)
        for i in range(4): n = f'{q} {i}'; A(f'earth {n}', 2 + nr, 'digger', 'earth', unit[n][1](0, 1.5, 0), [((f'earth {n}',), olds(*grounds[q]) if i == 0 else ())], [where(n, .4, 2.3, 0, 2), where(n, 1.5, 2.4, 0, 2)], 1, f'earth {q}'); A(f'low {n}', 2 + nr, 'mason', 'stone', unit[n][1](0, 1.5, 0), [((f'low {n}',), (f'earth {n}',))], [where(n, .5, 1.6, .55, 2), where(n, 1.5, 2.4, 0, 2)], 2, f'stone rows {q}')
        if q == 'ln': pass
    for nr, q in enumerate(SEG):
        for i in range(4):
            n = f'{q} {i}'; new, old = ((f'wood {q} 3',), ()) if i == 0 else ((f'wood {q} 2',), (f'wood {q} 3',)) if i == 1 else ((f'wood {q} 1',), (f'wood {q} 2',)) if i == 2 else ((), (f'wood {q} 1',)); A(f'high {n}', 6 + nr, 'carpenter', 'wood', unit[n][1](0, .6, 1.0), [((f'beams {n}',) + new, old), ((f'high {n}',), (f'beams {n}',))], [where(n, .5, .9, 1.15), where(n, 1.4, .6, 1.4, 2), where(n, 1.0, -.4, 0)], 3, f'high seats {q}', 'beams first, then planks')
    # ---- 10 the curve
    ring(10, 'c', [f'c {i}' for i in (0, 1, 2)], 'crane s', [(i, w - i) for w in range(6) for i in range(3) if 0 <= w - i < 4], ('ropes',))
    A('way in, foot', 10, 'mason', 'stone', (0, -11.2, 0), [(('way 1',), ())], [(-1.4, -12.3, 0, 2), (1.3, -12.3, 0, 2)], 3); A('way in, form', 10, 'carpenter', 'wood', (0, -11.2, .7), [(('way 2',), ('way 1',))], [(0, -12.3, 0, 2), (.9, -12.35, 0, 2)], 3)
    g.heaps('brick c2', 'brick', -3.4, -11.6, below='rolled'); ring(10, 'c2', [f'c {i}' for i in (5, 4, 3)], 'crane s', [(i, w - i) for w in range(6) for i in range(3) if 0 <= w - i < 4]); A('way in', 10, 'mason', 'marble', (0, -11.2, 1.3), [(('way',), ('way 2',)), (('colours',), ())], [(-.7, -11.2, 1.92, 2), (.6, -11.1, 1.92, 2), (0, -12.35, 0, 2)], 4, '', 'the parade can come in')
    for i in range(6): n = f'c {i}'; A(f'seats {n}', 10, 'mason', 'stone', unit[n][1](0, 1.4, .3), [((f'low {n}',), ()), ((f'high {n}',), ())], [where(n, .5, 1.6, .55, 2), where(n, 1.4, .7, 1.4, 2)], 3, 'seats in the curve')
    # ---- 11 eight gates and two towers
    for h, s in HALF.items():
        x = s * 1.95; crew = [(x - .6, 9.75, 0, 0), (x + .5, 9.7, 0, 0), (x, 9.6, 0, 2)]; A(f'gates {h}', 11, 'mason', 'brick', (x, 10.7, 0), [((f'piers {h} 0',) + (('brick g 3',) if h == 'l' else ()), ()), ((f'piers {h} 1',), (f'piers {h} 0',)), ((f'gates {h}',) + (('brick g 2',) if h == 'l' else ()), (f'piers {h} 1',) + (('brick g 3',) if h == 'l' else ('brick g 2',)))], crew, 4, 'four gates', 'doors and tiles of the old ones')
    for h, s in HALF.items(): x = s * 4.12; A(f'tower {h}', 11, 'mason', 'brick', (x, 10.7, 0), [((f'tower {h} 1',), ()), ((f'tower {h} 2',), (f'tower {h} 1',)), ((f'tower {h}',), (f'tower {h} 2',))], [(x, 9.7, 0, 0), (x - s * .1, 10.7, 2.15, 2), (x - s * .8, 9.7, 0, 0)], 4, 'tower')
    A('street mid', 11, 'mason', 'stone', (3.9, 0, 0), [(('street mid',), ())], [(4.7, -1, 0, 1), (4.7, 2, 0, 1)], 2); A('street ends', 11, 'mason', 'stone', (0, 11.8, 0), [(('street n',), ()), (('street s',), ('field', 'old meadow', *('cord ' + s for s in 'frbl')))], [(1.0, 12.3, 0, 0), (-1.6, 12.3, 0, 0)], 2)
    # ---- 12 the box of the town, and it opens
    A('box posts', 12, 'crane crew', 'marble', (bx + .5, 2, 1.0), [(('box posts',), ())], [(bx + .5, 1.2, 1.4, 1), (bx + .5, 2.8, 1.4, 1)], 3); A('box roof', 12, 'roofer', 'tiles', (bx + .5, 2, 2.4), [(('box roof',), ())], [(bx + .5, 1.6, 2.55, 1), (bx + .5, 2.6, 2.55, 1)], 2); A('box cloth', 12, 'painter', 'cloth', (bx + 1, 2, 1.1), [(('box cloth',), ())], [(bx + .5, 2, 1.5, 3)], 1, '', 'who paid sits there')
    A('flag', 12, 'carpenter', 'cloth', (4.12, 10.65, 2.4), [(('flag', 'trees'), ())], [(3.9, 10.6, 2.3, 2)], 1, '', 'the colour of the last winner'); A('years later', 12, 'carrier', '', (3.4, -11.3, 0), [(('life',), ())], [(2.8, -12.3, 0, 2)], 1)
    # ---- rest
    for q in SEG:
        for i in range(4): n = f'{q} {i}'; g.open(f'arches {n}', f'plaster {n}', *[tuple(round(v, 3) for v in unit[n][e](u, .1, .95)) for e in (0, 1) for u in (.12, .37, .62, .87)])
    for i in range(6): n = f'c {i}'; g.open(f'arches {n}', f'plaster {n}', *[tuple(round(v, 3) for v in unit[n][e](u, .1, .95)) for e in (0, 1) for u in (.12, .37, .62, .87)])
    # ---- who lives below, and the day of a race
    parts_of = {'ln': [f'ln {i}' for i in range(4)], 'ls': [f'ls {i}' for i in range(4)], 'rn': [f'rn {i}' for i in range(4)], 'rs': [f'rs {i}' for i in range(4)]}
    for q, U in parts_of.items():
        g.other('party ' + q, f'plaster {q} 3', [f'use {n}' for n in U], lambda m, q=q, U=U: [party_in(m, P, seed[n] // 2 + e, PARTIES[colour[q]]) for n in U for e, P in enumerate(unit[n]) if (seed[n] // 2 + e) % 3 != 2]); g.other('meals ' + q, f'plaster {q} 3', [f'use {n}' for n in U], lambda m, U=U: [meals_in(m, P, e) for n in U for e, P in enumerate(unit[n]) if (seed[n] // 2 + e) % 3 != 2])
    import random
    def people(m, n, tier, level, move): # the same people always
        rnd = random.Random(f'{n} {tier}')
        for e, P in enumerate(unit[n]):
            for i in range(5):
                d, z = (2.0 - .165 * i - .09, .3 + .135 * i) if tier == 'low' else (1.16 - .19 * i - .08, 1.12 + .13 * i)
                for j in range(5): q = random.Random(rnd.random()); here, mine = q.random() < .84, int(q.random() * 3); here and mine == level and not (by0 - .1 < P(.5, d, z)[1] < by1 + .1 and n[0] == 'l' and tier == 'high' and i > 3) and sitter(m, P((j + .5 + q.uniform(-.2, .2)) / 5, d, z), q, move)
    WALLS = {'l': [n for n in names if n[0] == 'l'], 'r': [n for n in names if n[0] == 'r'], 'c': ['c 0', 'c 1'], 'd': ['c 2', 'c 3'], 'e': ['c 4', 'c 5']} # the curve in three: what lies far keeps its high rows
    for lv in range(3):
        for mv in (0, 1): g.draw(f'crowd {lv + 1}{"ab"[mv]}', lambda m, lv=lv, mv=mv: [people(m, n, 'low', lv, mv) for n in names]); [g.draw(f'crowd {w} {lv + 1}{"ab"[mv]}', lambda m, U=U, lv=lv, mv=mv: [people(m, n, 'high', lv, mv) for n in U]) for w, U in WALLS.items()]
    has = lambda *w: [k for k in sorted(g.final) if k.startswith(w)]; g.layers = {'spina': has('wall', 'laps'), 'gates': has('gates', 'tower', 'flag'), 'left': has('arch l', 'use l', 'low l', 'high l', 'box'), 'right': has('arch r', 'use r', 'low r', 'high r'), 'curve': has('arch c', 'use c', 'low c', 'high c', 'way', 'colours')}
    NEAR = (('r', 'd', 'e'), ('r',), ('l',), ('l', 'c', 'd')) # the walls whose outside one sees, for each side
    for r in range(4):
        away = [f'high {n}' for w in NEAR[r] for n in WALLS[w]] + (['box posts', 'box roof', 'box cloth'] if 'l' in NEAR[r] else []); g.looks[f'open {r}'] = dict(layer='near', takes=away, adds=[], side=r)
        for lv in range(3):
            for mv in 'ab': g.looks[f'crowd {lv + 1}{mv} {r}'] = dict(layer='near', takes=away, adds=[f'crowd {i + 1}{mv}' for i in range(lv + 1)] + [f'crowd {w} {i + 1}{mv}' for i in range(lv + 1) for w in WALLS if w not in NEAR[r]], side=r, over=f'crowd {lv + 1}a {r}' if mv == 'b' else f'crowd {lv}a {r}' if lv else f'open {r}')
    for n in range(2, 9): g.look(f'laps {n - 1}', 'spina', ['laps'], lambda m, n=n: counter(m, n, True))
    g.look('gates open', 'gates', ['gates l', 'gates r'], gate_at(-1, 2), gate_at(1, 2))
    g.points += [('fire', 0, sy - 1.62, .66, 'wall mended', '')]; g.race = dict(middle=[0, sy], wall=[a - sy, b - sy], turns=[CY, 6.9], lanes=[.52, 1.02, 1.42, 1.86], start=[[round(s * 1.95 + .8 * (-2.3 + 1.15 * i + .575), 3), 10.0] for s in (-1, 1) for i in range(4)]); return g
GROW['great_circus'] = grow_great_circus

TRIAL = {
    'obelisk_ship': (obelisk_ship, 5, [1], 1),
    'great_sundial': (great_sundial, 6, [3, 5], 1), 'round_tomb': (round_tomb, 5, [2, 5], 1), 'forum': (forum, 8, [4, 5], 1), 'library': (library, 5, [2, 5], 1),
    'fountain_wall': (fountain_wall, 5, [3, 5], 1), 'lighthouse': (lighthouse, 4, [3, 5], 1), 'mole': (mole, 2, [1], 2), 'sea_tile': (sea_tile, 2, [1], 3),
    'great_arch': (great_arch, 3, [2, 5], 1), 'peace_altar': (peace_altar, 4, [4, 5], 1),
    'amphitheatre': (amphitheatre, 8, [5], 1), 'builders_camp': (builders_camp, 3, [1], 1), 'brickyard': (brickyard, 2, [1], 1),
    'great_temple': (great_temple, 8, [1, 3, 5], 1),
    'great_bronze': (great_bronze, 3, [1, 2, 3, 4, 5], 3),
    'circus_turf': (circus_turf, 2, [1], 3), 'circus_sand': (circus_sand, 4, [1, 2], 1), 'circus_curve': (circus_curve, 5, [1, 2], 1), 'circus_bank': (circus_bank, 2, [1], 1), 'circus_posts': (circus_posts, 1, [1], 1),
    'circus_spina': (circus_spina, 4, [1], 1), 'circus_dolphins': (circus_dolphins, 2, [1, 2, 3, 4, 5, 6, 7, 8], 1), 'circus_gates': (circus_gates, 4, [1, 2], 1), 'circus_stand': (circus_stand, 2, [1], 2),
}
NO_SHADE = {'sea_tile', 'circus_turf', 'circus_sand', 'racerdye', 'racerBdye'}
FIGURES = {'racer': racer, 'racerdye': dyed(racer), 'racerB': turned(racer, math.pi / 4), 'racerBdye': dyed(turned(racer, math.pi / 4))}
FRAMES = dict.fromkeys(FIGURES, 8)
TRIAL |= {'colosseum': (colosseum, 14, [1, 5, 6, 7], 1), 'great_circus': (great_circus, 24, [1, 5, 6], 3)}

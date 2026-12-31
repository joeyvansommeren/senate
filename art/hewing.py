# The clearing and the stone yard, cut into parts for the game. The forms are those of pit.py. There each picture is a whole
# scene. Here the men, the block and the ox are apart, so that somebody can come, work, rest and go.
#
# The great block is drawn once, in pale stone, and the game gives it the colour of its rock: see BLOCK_TINTS in src/view/yard.ts.
import math
from mathutils import Matrix, Vector
import animals
import pit
import plants
from kit import Model
from woodland import brackets, endgrain, litter
from people import body, ox
from work import brace


# ---------- the yard ----------
# One stone everywhere: on the cart, beside the pit and in the yard. LONG x WIDE x HIGH in tiles; each cut takes an eighth.
LONG, WIDE, HIGH = .92, .52, .396; LEFT, FRONT, BED = -.41, -.67, .128
def hewblock(m, f, v): # f: the first to the eighth cut. The left end stays where it is
    pit.yard(m, 1, 0); m.cover(); m.r.seed(70 + f)
    x = LEFT + LONG * (9 - f) / 8; back = FRONT + WIDE; top = BED + HIGH
    m.box(LEFT, FRONT, BED, x, back, top - .022, 'chalkCut'); m.box(LEFT + .012, FRONT + .007, top - .022, x - .012, back - .007, top, 'chalkDust'); m.box(x - .015, FRONT + .005, BED + .006, x + .003, back - .007, top - .022, 'marble')
    for k in range(5): y = FRONT + .035 + k * .096; m.box(x - .102, y, top - .001, x - .078, y + .04, top + .004, 'chalkBed')
    if f == 1: scars(m, FRONT, LEFT + LONG / 2, top)
    elif f < 8: [m.rod((q, FRONT - .001, .44), (q - .047, FRONT - .001, .28), .008, None, 'chalkBed') for q in (x - .14 - k * .03 for k in range(3))]
    pit.chips(m, x, -.85, .02, .225, 6 + 3 * f, ('chalkDust', 'chalkCut', 'marble'), .038)
def scars(m, face, middle, top, k=1., side='front'):
    """Half of each wedge hole stays in the long edge where the block came loose, with the strokes of the pick below it."""
    at = (lambda q, d, z: (middle + q, face + d, z)) if side == 'front' else (lambda q, d, z: (face + d, middle - q, z))
    def box(q, d, z, Q, D, Z, mat): a, b = at(q, d, z), at(Q, D, Z); m.box(min(a[0], b[0]), min(a[1], b[1]), z, max(a[0], b[0]), max(a[1], b[1]), Z, mat)
    for i in range(6):
        q = LONG * k * (i / 5 - .5) * .84; box(q - .02 * k, -.002, top - .035 * k, q + .02 * k, .03 * k, top + .003, 'chalkBed')
        m.rod(at(q - .02 * k, -.001, top - .24 * k), at(q + .025 * k, -.001, top - .165 * k), .008 * k, .005 * k, 'chalkBed', 4)
ROPES = (.16, .28, .4, .52, .68)
def hewlift(m, f, v): # the whole block on the hook of the crane, at the place where it comes down. f: how much rope is above it
    x, y, back, top = LEFT + LONG, FRONT + WIDE / 2, FRONT + WIDE, BED + HIGH; c = LEFT + LONG / 2; hook = top + .22
    m.box(LEFT, FRONT, BED, x, back, top - .022, 'chalkCut'); m.box(LEFT + .012, FRONT + .007, top - .022, x - .012, back - .007, top, 'chalkDust')
    scars(m, FRONT, c, top)
    for q in (LEFT + .2, x - .2):
        m.box(q - .014, FRONT - .012, BED - .012, q + .014, back + .012, top + .012, 'rope')
        for e in (FRONT, back): m.rod((q, e, top), (c, y, hook), .009, None, 'rope', 4)
    m.box(c - .03, y - .03, hook - .02, c + .03, y + .03, hook + .05, 'iron'); m.rod((c, y, hook), (c, y, hook + ROPES[f - 1]), .009, None, 'rope', 4)
def loose(m, f, v): # beside the pit, on two rollers
    for y in (-.29, .29): m.rod((-.35, y, .032), (.35, y, .032), .033, None, 'woodD')
    w, l = WIDE / 2, LONG / 2; m.box(-w, -l, .066, w, l, .066 + HIGH - .022, 'chalkCut'); m.box(-w + .007, -l + .012, .066 + HIGH - .022, w - .007, l - .012, .066 + HIGH, 'chalkDust')
    scars(m, -w, 0, .066 + HIGH, side='left'); pit.chips(m, .24, .14, 0, .22, 12, ('chalkDust', 'chalkCut'))

# ---------- the pit: what stands in it. The ground itself is drawn by the game, see src/view/pitShape.ts ----------
FLOOR = 30 / 49 # one floor of the pit in tiles: 30 pixels, FLOOR_DEEP in src/view/pitShape.ts
def pitladder(m, f, v): # the wall is at the back. The foot stands .45 tiles from the side
    foot, head = (.05, .005), (.45, FLOOR + .17); at = lambda t: (foot[0] + (head[0] - foot[0]) * t, foot[1] + (head[1] - foot[1]) * t)
    for x in (-.1, .1): m.rod((x, *foot), (x, *head), .022, .017, 'woodD'); m.rod((x - .008, foot[0] - .008, foot[1]), (x - .008, head[0] - .008, head[1]), .013, None, 'woodL')
    for i in range(8): y, z = at(.08 + i * .115); m.rod((-.115, y, z), (.115, y, z), .014, None, 'cent', 7)
def pitwedges(m, f, v): # along the line where the block comes loose
    for i in range(6): x = -.29 + i * .108; m.box(x, -.028, .002, x + .044, .03, .006, 'tufD'); m.box(x + .008, -.014, .004, x + .036, .018, .044 + (i * 7 % 3) * .008, 'iron' if i % 2 else 'woodL')
    m.r.seed(5); pit.chips(m, .1, -.13, .002, .2, 12, ('chalkDust', 'chalkCut', 'tufT'), .034)

def hewstage(m, f, v): # the staging and the roof of the smith once more. From behind they stand before the men
    whole = Model(1)
    if getattr(m, 'works_detail', False):
        from works_detail import build
        build(whole, 'hewyard', pit.yard, 1, 0)
    else:
        pit.yard(whole, 1, 0)
    for mat, (V, Q) in whole.p.items():
        keep = [q for q in Q if min(V[i][1] for i in q) > .1 and max(V[i][2] for i in q) > .07]
        used = sorted({i for q in keep for i in q}); at = {i: k for k, i in enumerate(used)}
        if keep: m.add([V[i] for i in used], [tuple(at[i] for i in q) for q in keep], mat)

def mix(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))
def hewer(coat, cap):
    """He cuts with a chisel: up, a moment above, down, and the chips fly."""
    def draw(m, p):
        i = round(p * 6) % 6; t = (0, .35, .8, 1, .9, .3)[i]
        # The arm swings out to the side, so that the iron passes beside his face.
        x, y, z = mix((.056, -.15, .272), (.155, -.07, .385), t)
        h = body(m, brace((-.025, -.147, .264), (x + .06 * math.sin(math.pi * t), y, z), .479 - .276*t, -.16+.12*t, head_shift=-.024), tunic=coat, apron='leather', head=cap, skin='skinD')['right']
        e = h + Vector(mix((-.074, -.036, -.002), (.05, .01, .095), min(1, 3 * t))); d = Vector(mix((0, 0, 1), (.15, -1, 0), t)).normalized() * .05
        m.rod(h, e, .014, None, 'cut'); m.rod(e-d, e+d*1.25, .031, None, 'iron'); m.rod((-.018, -.179, .205), (-.018, -.158, .29), .01, None, 'steel')
        if i == 0: [m.box(x - .009, y - .009, z, x + .009, y + .009, z + .012, 'chalkCut') for x, y, z in ((.03, -.23, .2), (-.06, -.25, .16), (.0, -.28, .11))]
    return draw

# ---------- the clearing ----------
def lean(m, tree, angle, way, across):
    """A tree that goes over in the notch, as in pit.falling()."""
    c, s = math.cos(angle), math.sin(angle)
    shift = .19 if angle > 1.2 else .015
    pivot = way * shift + Vector((0, 0, .16))
    rotation = Matrix.Rotation(angle, 3, across)
    # The cut leaves the bottom five hundredths of the trunk on the stump.
    m.tree_frame = pivot - rotation @ Vector((0, 0, .05)), rotation
    for mat, (V, Q) in tree.p.items():
        out = []
        for x, y, z in V:
            a = x * way.x + y * way.y; b = -x * way.y + y * way.x; z = max(0, z - .05)
            A, Z = a * c + z * s + shift, z * c - a * s + .16
            out.append((A * way.x - b * way.y, A * way.y + b * way.x, max(.014, Z)))
        m.add(out, Q, mat)


def fallingoak(m, f, v): # f as falling(): 2 to 4 it goes over, 6 it lies, 7 most boughs are off, 8 ready for the ox. v: 0 with green leaves, 1 bare, 2 with brown leaves
    m.r.seed(63); way = Vector((.924, .382, 0)).normalized(); across = Vector((-way.y, way.x, 0)); leaf = plants.OAK[2 if v == 2 else 1]
    if f < 7:
        tree = Model(4); plants.oak(tree, (1, 3, 2)[v], 0, ground=False); tree.rod((0, 0, .1), (.01, 0, .4), .082, .05, 'bark', 9)
        angle = math.radians({2: 10, 3: 31, 4: 58, 6: 80}[f])
        lean(m, tree, angle, way, across)
        return
    root = Vector((0, 0, .13 if f == 8 else .15)) + way * .19; end = root + way * .98 + Vector((0, 0, -.03)); pit.bole(m, root, end, .095)
    pit.lopped(m, root, end)
    for i in range(5 if f == 8 else 9):
        q = end + way * m.r.uniform(.02 if f == 7 else .16, .5) + across * m.r.uniform(-.4, .4); q.z = m.r.uniform(.05, .1 if f == 8 else .3)
        m.rod(end if f == 7 else q, q + across * (0 if f == 7 else .3), .026, .011, 'barkL')
        if v == 1: [m.rod(q, q + Vector((m.r.uniform(-.2, .2), m.r.uniform(-.2, .2), m.r.uniform(0, .12))), .011, .004, 'barkL', 5) for _ in range(4)]
        else: m.leaves(*q, .12 if f == 8 else .17, leaf, .72, 60, .046)
def oldcut(m, f, v): # the stump after some years: grey wood, moss and dry grass. f: 1 alone, 2 with shoots, 3 the shoots without leaves. v: 0 oak, 1 pine
    m.r.seed(81 + v); r = (.118, .1)[v]; m.cyl(0, 0, 0, .125, r * 1.1, r, 'barkG', 11); m.cyl(0, 0, .125, .132, r * .92, None, 'woodL', 11); m.cyl(0, 0, .132, .134, r * .5, None, 'barkL', 9)
    for i in range(5): a = i * math.tau / 5 + .38 + v; m.rod((r * .6 * math.sin(a), r * .6 * math.cos(a), .075), (r * 1.75 * math.sin(a), r * 1.75 * math.cos(a), .008), .038, .018, 'barkG', 6)
    for i in range(4): a = m.r.uniform(0, 6.28); m.ball(r * .95 * math.cos(a), r * .95 * math.sin(a), m.r.uniform(.03, .1), .024, 'leafC', .5, 6)
    for i in range(5): a = i * 1.26 + v * .5; q = m.r.uniform(.17, .3); plants.blades(m, q * math.cos(a), q * math.sin(a), .07, 5, ('hayL', 'bladeA', 'hayL'), .085)
    endgrain(m, 0, 0, .134, r)
    brackets(m, 0, 0, r, -1.19 if v else -.29)
    litter(m, 0, 0, .3, v+19)
    if f == 1: return
    if v:
        for x, y, h in ((-.2, .1, .3), (.17, .16, .2)): m.rod((x, y, 0), (x, y, h), .012, .006, 'bark', 5); [m.leaves(x, y, h * (.45 + i * .24), (.08 - i * .018) * h / .3, plants.PINE, .7, 30, .03) for i in range(3)]
        return
    for x, y, h in ((-.15, .05, .27), (-.07, .13, .33), (.13, .08, .2), (.05, -.12, .17)):
        m.rod((x * .7, y * .7, .03), (x * 1.2, y * 1.2, h), .011, .006, 'bark', 5)
        if f == 2: m.leaves(x * 1.2, y * 1.2, h, .06, plants.OAK[1], .9, 24, .032)
        else: m.rod((x, y, h * .6), (x + .05, y - .03, h * .95), .006, .003, 'bark', 4)
def oxled(m, p): # out to the tree: the ox has its yoke and the rope, and nothing behind it
    ox(m, 0, -.67, p, skin='oxW', dark='oxWD'); m.rod((-.186, -.705, .412), (.186, -.705, .412), .024, None, 'wood'); m.rod((-.12, -.705, .43), (.12, -.67, .45), .02, None, 'ropeD')
    for s in (-1, 1): m.rod((s * .128, -.705, .418), (s * .121, -.7, .252), .012, None, 'woodD')
    animals.lead(m, p, -.27, -.55, animals.OX, -.67, tunic='leafB', head='hat', beard=True)
def oxrest(m, p): ox(m, 0, -.2, p, skin='oxW', dark='oxWD', moves=False); m.rod((-.186, -.235, .412), (.186, -.235, .412), .024, None, 'wood'); [m.rod((s * .128, -.235, .418), (s * .121, -.23, .252), .012, None, 'woodD') for s in (-1, 1)]

def great(m, p): # the great block on the ox cart, in pale stone
    animals.oxcart(m, 0); m.cover(); k = 1.3; w, l, h = WIDE / 2 / k, LONG / k, HIGH / k # figures are drawn 1.3 times as large
    y, z = .534 - l / 2, .302; m.box(-.17, y + .02, .25, .17, y + l - .02, z, 'woodD'); m.box(-w, y, z, w, y + l, z + h - .017, 'chalkCut'); m.box(-w + .006, y + .01, z + h - .017, w - .006, y + l - .01, z + h, 'chalkDust')
    scars(m, -w, y + l / 2, z + h, 1 / 1.3, 'left')
    for q in (y + .13, y + l - .15): m.box(-w - .01, q, z - .01, w + .01, q + .022, z + h + .009, 'rope')

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'hewyard': (pit.yard, 3, [1], 1), 'hewblock': (hewblock, 3, [1, 2, 3, 4, 5, 6, 7, 8], 1), 'hewlift': (hewlift, 3, [1, 2, 3, 4, 5], 1), 'hewstage': (hewstage, 3, [1], 1),
    'woodcut': (pit.clearing, 2, [1], 2), 'oldcut': (oldcut, 1, [1, 2, 3], 2), 'falling': (pit.falling, 4, [2, 3, 4, 5, 6, 7, 8], 1), 'fallingoak': (fallingoak, 4, [2, 3, 4, 6, 7, 8], 3),
    'loose': (loose, 1, [1], 1), 'pitladder': (pitladder, 1, [1], 1), 'pitwedges': (pitwedges, 1, [1], 1),
}
ONE_SIDE, TWO_SIDES, NO_SHADE = {'woodcut', 'oldcut'}, {'loose', 'pitwedges'}, {'hewstage', 'hewlift'}
FIGURES = {'hewerA': hewer('wine', 'white'), 'hewerB': hewer('slate', 'cap'), 'oxcart_drag': pit.drag, 'oxled': oxled, 'oxrest': oxrest, 'oxload_great': great, 'pitpick': pit.picker, 'pry': pit.lever}
FRAMES = {'hewerA': 6, 'hewerB': 6, 'oxcart_drag': 4, 'oxled': 4, 'oxrest': 4, 'oxload_great': 1, 'pitpick': 4, 'pry': 4}

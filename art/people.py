# People: one body with joints, other clothes and loads. They look to -y. p runs from 0 to 1 over two steps.
# All numbers here are for a man of .45 units; figures.py and put() make him as large as sizes.FIGURE says.
import math
from dataclasses import dataclass
from mathutils import Vector
from kit import Model, S
import figure_finish as finish
from sizes import FIGURE, HEAD, SECOND, SLIM, TALL

S.update({
  'scarfW': ('#ece3cf', '#d3c8ae', 7, ''),
 'skinL': ('#e5b68f', '#d5a179', 5, ''), 'copper': ('#a35831', '#773d22', 7, ''),
 'cabbage': ('#7f9678', '#667f62', 14, ''), 'cabbageL': ('#a3b592', '#8da17d', 14, ''), 'lettuce': ('#93a94f', '#7a913f', 14, ''), 'lettuceL': ('#b3c06d', '#9dac58', 14, ''),
 'leek': ('#6f8b55', '#587345', 14, ''), 'leekW': ('#dfe0bd', '#c9cca4', 14, ''), 'gourd': ('#d0a24a', '#b9853a', 9, ''),
 'beans': ('#8c9a55', '#6f7d42', 14, ''), 'beansL': ('#b9b878', '#9d9c60', 14, ''), 'ham': ('#a8574a', '#8b4338', 9, ''), 'fat': ('#e6cfae', '#d2b690', 9, ''), 'fish': ('#a9b7bb', '#84959b', 9, ''), 'fishL': ('#d6dedd', '#b9c5c6', 9, ''),
 'brim': ('#5a3c29', '#4c3221', 9, ''), 'feltD': ('#b89c70', '#a2865c', 12, ''), 'straw2': ('#d9c07c', '#c4a964', 7, ''), 'hubL': ('#b08658', '#a87f52', 6, ''),
 'wool': ('#efe5cf', '#d9ccb0', 16, ''), 'woolD': ('#cfc09f', '#b8a784', 16, ''), 'felt': ('#d6c39a', '#b9a47b', 12, ''), 'slate': ('#6b7f88', '#546670', 9, ''), 'cane': ('#b98f52', '#97713c', 12, ''), 'leather': ('#7d5233', '#623e26', 9, ''),
})

def put(m, draw, x=0, y=0, z=0, rot=0, k=FIGURE, wide=1, actor=None, **options):
    """Draws a figure in its own small model and places it, turned and scaled, in the large one. wide = a broad or a slim body."""
    small = Model(3)
    small.actor = actor or getattr(m, 'actor', None)
    draw(small, **options); c, s = math.cos(rot), math.sin(rot)
    if small.alive: grow(small)
    for mt, (V, Q) in small.p.items():
        start = len(m.p[mt][0]) if mt in m.p else 0
        m.add([(x + k * (wide * a * c - b * s), y + k * (wide * a * s + b * c), z + k * h) for a, b, h in V], Q, mt)
        # Remember who is tall already, and on what ground he stands.
        if small.alive: m.grown.append((mt, start, start + len(V), z))
        else: m.grown += [(mt, start + i, start + j, z + k * base) for own, i, j, base in small.grown if own == mt]

def grow(m):
    """Stretches a model upward. People that were put into it have their height already and only move up with their ground."""
    done = {}
    for mt, i, j, base in m.grown: done.setdefault(mt, {}).update(dict.fromkeys(range(i, j), base))
    for mt, (V, _) in m.p.items():
        own = done.get(mt, {})
        V[:] = [(a, b, h + own[n] * (TALL - 1) if n in own else h * TALL) for n, (a, b, h) in enumerate(V)]

def firm(m, z, draw):
    """Draws a thing of fixed shape beside a living person. It keeps its own shape when grow() stretches him, and its height z stays in his hands."""
    own = Model(3)
    own.actor = getattr(m, 'actor', None)
    draw(own)
    for mt, (V, Q) in own.p.items(): m.add([(x, y, z + (h - z) / TALL) for x, y, h in V], Q, mt)

# ---- the body ----
def bend(a, b, one, two, hint):
    """The elbow or knee between a and b. The hint says to which side it bends. A target that is too far comes closer."""
    a, b = Vector(a), Vector(b); d = b - a; far = min(d.length, (one + two) * .995) or 1e-6; d.normalize(); b = a + d * far
    along = (one * one - two * two + far * far) / (2 * far); out = Vector(hint) - d * Vector(hint).dot(d); out.normalize()
    return a + d * along + out * math.sqrt(max(0, one * one - along * along)), b

def loft(m, rings, mt, right, back, n=14, gather=0, dye=None, edge=None):
    """Cloth around the body: rings of (middle, half width, half depth, folds). edge = how far each corner of the hem, the two lowest rings, is lifted."""
    V = []
    for row, (c, w, d, fold) in enumerate(rings):
        for i in range(n):
            a = i * 2 * math.pi / n
            q = 1 + fold * (1 if i % 2 else -1)
            point = c + right * (w * q * math.cos(a)) + back * (d * q * math.sin(a))
            if gather and row < 2:
                # The near fold rises to the hand. The far hem stays at the ankle.
                lift = max(0, math.cos(a + .32)) ** 6 * gather * (1 - row * .42)
                point += (right * .04 - back * .026 + Vector((0, 0, .057))) * lift
            if edge and row < 2: point.z += edge[i]
            V.append(tuple(point))
    k = len(rings)
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [tuple(range((k - 1) * n, k * n)), tuple(range(n))[::-1]]
    if dye:
        finish.panels(m, V, faces, n, mt, dye)
    else:
        m.add(V, faces, mt)

# The lower edge of a mantle: longest behind the left leg, shorter at the sides.
MANTLE_EDGE = (.022, .007, -.004, -.009, .003, .016, .026, .03, .03, .03, .03, .03, .03, .028)
def pleats(paint, border=None):
    """One fold runs from the hem up to the other shoulder, a short one opens below the hip. Both belong to the cloth."""
    def colour(row, side):
        if not row: return border or finish.shade(paint, -14)
        fold = (1, 1, 2, 3, 4)[min(row, 4)]
        if side == fold: return finish.shade(paint, -30)
        if side == fold + 1: return finish.shade(paint, 15)
        if side == 5 and row < 3: return finish.shade(paint, -22)
        if side in (8, 12): return finish.shade(paint, 24)
        return paint
    return colour
def hood(paint):
    """The cloth is in shade where it turns in at the neck, and light on the crown."""
    def colour(row, side):
        if side in (8, 12): return finish.shade(paint, 24)
        if row == 2: return finish.shade(paint, -20)
        return finish.shade(paint, 14) if row > 3 else paint
    return colour

PER_CYCLE = 1 / FIGURE  # one tile in model units
CALM, DRESS = .084, .068
SCARVES = ('scarfW',)

def walk(p, stride=.085, arms='swing', scale=1):
    """Four planted frames per foot. Stride changes the swing, never the speed of a planted sole."""
    feet, pitch = [], []
    for side, q in ((-1, (p + .25) % 1), (1, (p + .75) % 1)):
        distance = PER_CYCLE / scale
        if q < .5:
            y = distance * (q - .1875)
            roll = min(1, max(0, (q - .25) * 8)) * .39
            # The toe stays fixed as the heel lifts.
            y += .05 * (math.cos(roll) - 1) + .02 * math.sin(roll)
            lift = .05 * math.sin(roll)
        else:
            t = (q - .5) * 2
            y = distance * .1875 * math.cos(math.pi * t)
            roll = .41 * max(0, 1 - t * 2)
            lift = .05 * math.sin(roll) + stride * .39 * math.sin(math.pi * t)
            if p == 0: lift = 0  # also the waiting pose
        feet.append((side * .034, y, lift))
        pitch.append(roll)
    up = -.006 * math.sin(p * math.tau) ** 2
    P = dict(hip=(0, 0, .19 + up), lean=.05, feet=feet, pitch=pitch,
             hands=[(x, foot[1] * stride * 4 - .012, .194 + up) for x, foot in zip((-.088, .088), reversed(feet))])
    if arms in ('left', 'both'): P['hands'][0] = (-.06, -.02, .45 + up)
    if arms in ('right', 'both'): P['hands'][1] = (.06, -.02, .45 + up)
    if arms == 'front': P['hands'] = [(-.05, -.105, .255 + up), (.05, -.105, .255 + up)]
    return P

def burden(pose, p, lean, weight=1):
    """Move the pelvis over the supporting leg, leaving the planted toe alone."""
    beat = math.tau*p
    sway = -math.cos(beat+math.pi/8)
    pose['feet'] = [(x*(1+.48*weight), y, z) for x,y,z in pose['feet']]
    pose['hip'] = (.017*weight*sway, .021*weight, pose['hip'][2]-.019*weight)
    pose['lean'] = lean + .057*weight*math.sin(beat)
    pose['turn'] = pose.get('turn', 0) + .114*weight*math.sin(beat)
    pose.setdefault('nod', .36*lean)
    return pose

def sole(m, x, y, z, roll, w, toe, heel, z0, z1, mt):
    """A foot below the ankle at x, y, z. roll = so far the toes point down while the heel is up."""
    c, s = math.cos(roll), math.sin(roll); m.add([(x + a, y + c * b + s * h * (b < 0), z + c * h + s * min(b, 0)) for h in (z0, z1) for a, b in ((-w, -toe), (w, -toe), (w, heel), (-w, heel))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)

@dataclass(frozen=True)
class Build:
    # Local half widths. Only the front of the garment moves out over the belly.
    hips: float = .03
    chest: float = .06
    belly: float = 0
    waist: float = .04
    neck: float = .019
    reach: float = 0     # forward displacement of the neck
    rise: float = 0      # change in collar height
    jaw: float = .026
    nose: float = .014
    brow: float = .008
    cut: str = 'crop'
    sleeve: float = .72

def leg(top, foot, roll, ahead, sideward):
    ankle = Vector(foot)
    ankle.z = max(ankle.z, .05 * math.sin(roll)) + .02 * math.cos(roll)
    stretch = max(1, (ankle - top).length / (.19 * .995))
    return bend(top, ankle, .096 * stretch, .094 * stretch, ahead + sideward * .12 + Vector((0, 0, .15)))

def palm(m, elbow, hand, sideward, skin):
    along = (hand - elbow).normalized()
    thumb = (sideward - along * sideward.dot(along)).normalized()
    m.rod(hand - along * .016, hand + along * .014, .014, .017, skin, 7)
    m.rod(hand - thumb * .012, hand - thumb * .016 + along * .014, .009, .006, skin, 6)

DEFAULT_BUILD = Build()

# Roles in different scenes share an entry. Named crew also work when a boat
# carries two people, and when a worker is part of a building overlay.
CAST = {role: shape for roles, shape in (
    ('matron matron_stand', Build(hips=.041, chest=.068, rise=.008, jaw=.028, brow=.012)),
    ('nurse nurse_stand', Build(hips=.038, chest=.069, reach=.017, belly=.021, brow=.004, cut='plait')),
    ('ward', Build(hips=.026, chest=.049, jaw=.021, nose=.008, brow=.012, cut='waves')),
    ('mover', Build(chest=.052, reach=.014, nose=.011, cut='waves', sleeve=.44)),
    ('bucket splash', Build(chest=.077, neck=.023, jaw=.034, cut='curls', sleeve=.23)),
    ('bucketB splashB', Build(hips=.044, chest=.064, waist=.07, brow=.013, nose=.012)),
    ('baker bakery_work', Build(hips=.04, chest=.075, belly=.044, neck=.023, jaw=.032, brow=.005, sleeve=.39)),
    ('smith', Build(hips=.034, chest=.087, neck=.026, jaw=.035, brow=.004, cut='fringe', sleeve=.14)),
    ('farmer cut sackB', Build(hips=.026, chest=.055, reach=.014, jaw=.023, nose=.019, brow=.005, sleeve=.29)),
    ('farmerB sack', Build(hips=.041, chest=.074, belly=.026, jaw=.031, brow=.012, cut='waves', sleeve=.51)),
    ('farmerC sackC', Build(hips=.028, chest=.062, reach=.027, rise=.011, jaw=.025, cut='curls', sleeve=.18)),
    ('shepherd shepherd_rest', Build(hips=.026, chest=.053, reach=.021, brow=.003, nose=.021, cut='bald')),
    ('watchman hook', Build(chest=.072, rise=.012, neck=.022, jaw=.032, nose=.017, sleeve=.49)),
    ('merchant', Build(hips=.042, chest=.072, belly=.049, waist=.066, nose=.019, brow=.004, cut='bald')),
    ('fishwife', Build(hips=.046, chest=.066, belly=.024, reach=.013, brow=.004, nose=.017, cut='plait')),
    ('builder', Build(hips=.034, chest=.074, reach=.009, jaw=.031, sleeve=.38)),
    ('porter', Build(hips=.028, chest=.056, rise=.006, neck=.018, nose=.017, brow=.011, sleeve=.23)),
    ('driverA', Build(hips=.034, chest=.071, neck=.024, jaw=.032, cut='curls', sleeve=.43)),
    ('driverB', Build(hips=.025, chest=.052, jaw=.022, brow=.012, nose=.018, cut='fringe', sleeve=.25)),
    ('driverC', Build(hips=.039, chest=.069, belly=.029, reach=.012, brow=.004, nose=.017, cut='crest')),
    ('driverD', Build(hips=.027, chest=.061, rise=.013, jaw=.026, brow=.012, cut='waves')),
    # Four more porters. Two are women. E is broad and fifty, F is twenty, G is old and still the strongest, H is a long boy.
    ('driverE', Build(hips=.047, chest=.068, belly=.019, waist=.083, jaw=.025, brow=.006)),
    ('driverF', Build(hips=.034, chest=.054, waist=.066, rise=.008, jaw=.021, brow=.013, nose=.011, cut='plait', sleeve=.42)),
    ('driverG', Build(hips=.041, chest=.083, belly=.034, neck=.026, reach=.013, jaw=.033, nose=.019, brow=.003, cut='bald', sleeve=.2)),
    ('driverH', Build(hips=.024, chest=.05, rise=.016, neck=.016, jaw=.022, nose=.012, brow=.012, cut='curls', sleeve=.31)),
    # The second one of a trade, so that two of them can meet.
    ('watchmanB', Build(hips=.039, chest=.08, belly=.03, neck=.025, jaw=.034, nose=.019, brow=.004, sleeve=.36)),
    ('bakerB', Build(hips=.044, chest=.066, waist=.082, jaw=.025, brow=.006, sleeve=.33)),
    ('builderB', Build(hips=.026, chest=.056, rise=.012, reach=.012, jaw=.024, nose=.019, brow=.011, cut='fringe', sleeve=.22)),
    ('sweepB', Build(hips=.037, chest=.057, reach=.022, rise=-.011, waist=.072, jaw=.023, brow=.003, nose=.017)),
    ('takeA', Build(hips=.042, chest=.064, waist=.072, cut='knot', brow=.013)),
    ('takeB', Build(hips=.035, chest=.074, jaw=.034, cut='curls', brow=.004)),
    ('takeC', Build(hips=.026, chest=.054, reach=.018, jaw=.022, nose=.019, cut='fringe')),
    # Three more hands at the store: a stout man of forty, an old woman, a girl of seventeen.
    ('takeD', Build(hips=.043, chest=.079, belly=.036, neck=.025, jaw=.034, nose=.018, brow=.004, cut='crest', sleeve=.33)),
    ('takeE', Build(hips=.04, chest=.058, reach=.024, rise=-.01, waist=.075, jaw=.023, nose=.018, brow=.003)),
    ('takeF', Build(hips=.033, chest=.051, rise=.009, waist=.06, jaw=.02, nose=.01, brow=.013, cut='knot', sleeve=.44)),
    ('foodman', Build(hips=.026, chest=.057, rise=.012, nose=.019, sleeve=.4)),
    ('foodmanB', Build(hips=.042, chest=.075, belly=.026, brow=.004, cut='bald')),
    ('foodwoman', Build(hips=.041, chest=.063, jaw=.023, brow=.011, cut='plait', waist=.073)),
    ('potman', Build(hips=.028, chest=.052, reach=.013, nose=.016, brow=.012)),
    ('potmanB', Build(hips=.043, chest=.076, belly=.024, jaw=.033, brow=.004, cut='curls', sleeve=.26)),
    ('potwoman', Build(hips=.034, chest=.058, cut='plait', waist=.08, jaw=.022, brow=.013)),
    ('dig digger', Build(hips=.035, chest=.064, reach=.016, rise=-.008, jaw=.029, brow=.004, sleeve=.29)),
    ('woodman split chop oxled oxcart_drag', Build(chest=.082, neck=.023, jaw=.034, cut='waves', sleeve=.17)),
    ('mason hammer', Build(hips=.035, chest=.077, neck=.022, jaw=.032, nose=.018, cut='crest', sleeve=.32)),
    ('sledge', Build(chest=.08, neck=.026, jaw=.035, nose=.016, cut='fringe', sleeve=.19)),
    ('kiln_work', Build(hips=.033, chest=.067, reach=.012, brow=.005, cut='waves', sleeve=.22)),
    ('weaver_work', Build(hips=.031, chest=.054, jaw=.021, brow=.012, cut='knot')),
    ('sow', Build(hips=.043, chest=.07, belly=.021, nose=.021, sleeve=.43)),
    ('bind', Build(hips=.037, chest=.07, waist=.061, jaw=.026, brow=.006, sleeve=.32)),
    ('fieldhoe', Build(hips=.024, chest=.054, reach=.019, brow=.004, nose=.02, sleeve=.28)),
    ('armful', Build(hips=.036, chest=.071, belly=.017, neck=.022, jaw=.028, sleeve=.36)),
    ('plough', Build(hips=.036, chest=.078, reach=.013, nose=.018, jaw=.032, sleeve=.27)),
    ('pigboy pigboy_rest', Build(hips=.029, chest=.05, reach=.014, jaw=.024, nose=.009, cut='fringe')),
    ('sweep', Build(chest=.053, rise=-.007, jaw=.023, nose=.012, cut='waves', sleeve=.34)),
    ('prune', Build(hips=.035, chest=.07, belly=.024, nose=.016, brow=.005, sleeve=.35)),
    ('pour', Build(chest=.071, jaw=.028, nose=.013, cut='curls', sleeve=.18)),
    ('weed', Build(hips=.036, chest=.058, reach=.012, jaw=.024, brow=.004)),
    ('haul', Build(hips=.027, chest=.065, rise=.014, nose=.018, brow=.012, cut='waves', sleeve=.21)),
    ('fisher net', Build(hips=.027, chest=.056, reach=.014, jaw=.029, brow=.005, sleeve=.19)),
    ('fisherB netB', Build(hips=.04, chest=.073, belly=.032, reach=.016, nose=.018, cut='bald')),
    ('ferryman', Build(hips=.037, chest=.075, jaw=.033, brow=.006, sleeve=.2)),
    ('hewerA', Build(hips=.038, chest=.076, neck=.023, jaw=.034, brow=.004, sleeve=.15)),
    ('hewerB', Build(hips=.025, chest=.055, reach=.012, jaw=.024, nose=.019, sleeve=.3)),
    ('pitpick', Build(hips=.029, chest=.067, rise=.012, reach=.015, jaw=.028, sleeve=.19)),
    ('pry', Build(chest=.073, neck=.027, jaw=.034, nose=.017, brow=.003, sleeve=.23)),
    ('oxcart', Build(hips=.035, chest=.068, rise=-.008, reach=.011, jaw=.03, sleeve=.39)),
    ('goldscrape', Build(hips=.025, chest=.051, reach=.018, nose=.017, brow=.004, sleeve=.4)),
    ('goldpour', Build(hips=.034, chest=.075, neck=.022, jaw=.031, sleeve=.33)),
    ('goldstoke', Build(hips=.042, chest=.078, belly=.035, jaw=.035, brow=.005, cut='curls', sleeve=.17)),
    ('goldpan', Build(hips=.038, chest=.056, jaw=.021, brow=.005, cut='knot', sleeve=.42)),
    ('weigher', Build(chest=.055, neck=.016, reach=.017, nose=.02, brow=.004, cut='bald')),
    ('seller', Build(hips=.041, chest=.069, belly=.041, nose=.013, brow=.012, cut='waves')),
    ('sellerB', Build(hips=.033, chest=.054, rise=.013, jaw=.021, brow=.011, cut='plait')),
    ('bather bather_stand', Build(hips=.043, chest=.074, belly=.046, jaw=.03, cut='curls', sleeve=.14)),
    ('stoker', Build(hips=.034, chest=.067, reach=.022, rise=-.009, jaw=.028, sleeve=.22)),
    ('stern', Build(hips=.041, chest=.075, belly=.025, neck=.023, jaw=.031, sleeve=.29)),
    ('bow', Build(hips=.025, chest=.052, rise=.011, nose=.018, cut='curls', sleeve=.25)),
    ('rower', Build(hips=.036, chest=.079, neck=.024, jaw=.034, brow=.005, sleeve=.22)),
    ('netter', Build(hips=.026, chest=.057, reach=.011, nose=.017, cut='waves', sleeve=.2)),
    ('ship ship_moored', Build(hips=.04, chest=.072, belly=.019, jaw=.031, cut='waves')),
    ('deckhand', Build(hips=.025, chest=.052, jaw=.023, brow=.013, sleeve=.32)),
    ('stranger', Build(hips=.028, chest=.057, rise=.012, reach=.019, nose=.021, cut='crest')),
    ('vintager', Build(hips=.029, chest=.058, rise=.013, nose=.016, brow=.006, sleeve=.28)),
    ('gleaner', Build(hips=.032, chest=.053, rise=-.009, jaw=.021, brow=.011, cut='plait')),
    ('oilreach', Build(hips=.034, chest=.059, rise=.01, jaw=.023, brow=.013)),
    ('climber', Build(hips=.023, chest=.057, neck=.018, jaw=.028, sleeve=.19)),
    ('grapebearer', Build(hips=.044, chest=.069, belly=.021, brow=.013, nose=.012)),
    ('olivebearer', Build(hips=.026, chest=.056, reach=.016, nose=.018, brow=.005, sleeve=.34)),
    ('brewer', Build(hips=.041, chest=.077, neck=.024, jaw=.032, nose=.016, cut='waves')),
    ('boatmanA', Build(chest=.077, hips=.038, jaw=.032, brow=.004, cut='fringe')),
    ('boatmanB', Build(chest=.055, hips=.027, reach=.017, nose=.021, cut='crest')),
    ('boatmanC', Build(chest=.067, neck=.027, jaw=.034, nose=.013, sleeve=.33)),
    ('petronius', Build(chest=.073, hips=.041, belly=.039, jaw=.034, brow=.004, cut='bald')),
    ('troupe', Build(hips=.025, chest=.054, reach=.009, brow=.012, jaw=.023, sleeve=.29)),
    ('rowsweeper', Build(hips=.036, chest=.059, reach=.023, rise=-.009, nose=.019, cut='bald')),
    ('mime', Build(hips=.032, chest=.056, waist=.067, brow=.012, nose=.013, cut='knot', sleeve=.36)),
    ('tragic', Build(hips=.033, chest=.069, rise=.013, cut='crest', brow=.004)),
    ('comic', Build(hips=.043, chest=.073, belly=.038, cut='curls', nose=.019)),
    ('piper', Build(hips=.025, chest=.054, reach=.011, brow=.004, jaw=.021)),
    ('reader', Build(hips=.03, chest=.061, rise=.013, reach=.015, nose=.02, cut='crest')),
    ('grainkeeper', Build(hips=.04, chest=.076, reach=.018, nose=.018, brow=.004, cut='bald')),
    ('drawback', Build(hips=.036, chest=.062, waist=.063, jaw=.024, brow=.013)),
    ('startled', Build(hips=.026, chest=.054, rise=.011, jaw=.026, brow=.014, cut='waves')),
    ('masonseal', Build(hips=.039, chest=.076, belly=.024, jaw=.031, cut='curls', sleeve=.31)),
) for role in roles.split()}

for tone in ('skinD', 'skin', 'skinL'):
    S['cheek_' + tone] = S['nose_' + tone] = S[tone]

def portrait(m, H, front, face, right, shape, skin, hair, beard, covered=False):
    # Sections follow the head even when the owner looks down or turns.
    def at(f, z, x=0): return H + front * f + face * z + right * x
    def sections(mt, rows):
        loft(m, [(at(f, z), w, d, 0) for z, f, w, d in rows], mt, right, -front, 10,
             dye=finish.locks(hair, 10) if mt == hair and human else None)
    # Label only living faces. The camera can then separate a cheek from
    # a hand, a hat or a wall when a whole head is only six pixels high.
    human = skin in ('skinD', 'skin', 'skinL')
    sections('cheek_' + skin if human else skin,
             [(-.041, .013, shape.jaw * .72, .019), (-.03, .009, shape.jaw, .03),
              (-.008, .004, .039, .038), (.014, .001, .039, .039),
              (.032, -.003, .034, .032), (.045, -.006, .016, .017)])
    # The hairline is the brow. Two separate dark brows merge on reduction.
    bridge = at(.046 + shape.nose, -.008)
    m.add([at(.037, .016), at(.038, -.018, -.014), at(.038, -.018, .014), bridge],
          [(0, 1, 3), (0, 3, 2), (1, 2, 3), (0, 2, 1)], 'nose_' + skin if human else skin)
    if beard:
        sections('furL' if hair == 'hairG' else hair,
                 [(-.071, .042, .01, .012), (-.041, .029, .03, .025), (-.024, .015, .034, .026)])
    if shape.cut == 'bald':
        sections(hair, [(-.028, -.019, .026, .016), (-.006, -.018, .043, .027), (.019, -.022, .036, .019)])
        for side in (-1, 1): m.ball(*at(-.005, .002, side * .035), .012, hair, 1.7, 7)
    elif shape.cut == 'fringe':
        sections(hair, [(-.021, -.02, .032, .018), (.002, -.012, .043, .033),
                        (.016, -.007, .044, .044), (.042, -.006, .033, .031)])
    else:
        sections(hair, [(-.025, -.023, .029, .019), (.002, -.016, .044, .03),
                        (shape.brow + .018, -.008, .045, .043), (.044, -.008, .036, .032), (.053, -.009, .015, .014)])
        # Loose locks on the crown would poke through the drivers' straw hats.
        if covered: return
        if shape.cut == 'knot':
            m.ball(*at(-.039, .05), .028, hair, 1.06, 9)
            m.rod(at(-.028, .028), at(-.034, .042), .026, .024, 'ochre', 8)
        if shape.cut == 'plait':
            m.rod(at(-.032, .014), at(-.057, -.058), .027, .017, hair, 8)
            m.ball(*at(-.056, -.041), .025, hair, 1.18, 8)
        if shape.cut in ('waves', 'crest'):
            m.rod(at(.014, .037, -.026), at(.005, .044, .029), .021,
                  .03 if shape.cut == 'crest' else .016, hair, 9)
        if shape.cut == 'curls':
            for x, z in ((-.026, .03), (-.007, .04), (.017, .033), (.03, .038)):
                m.ball(*at(.019, z, x), .017, hair, 1, 7)

def body(m, pose, tunic='white', skin='skin', hair='hair', long=False, mantle=None, belt='woodD', head=None, hem=None, apron=None, beard=False, sleeves=None, shape=None, actor=None):
    """Draws a person and returns where the head and the hands are."""
    up = Vector((0, 0, 1)); hip = Vector(pose['hip']); lean, turn = pose.get('lean', 0), pose.get('turn', 0)
    ahead = Vector((math.sin(turn), -math.cos(turn), 0)); right = Vector((math.cos(turn), math.sin(turn), 0)); spine = up * math.cos(lean) + ahead * math.sin(lean); back = up * math.sin(lean) - ahead * math.cos(lean)
    at = lambda r, b, u: hip + right * r + back * b + spine * u
    role = actor or getattr(m, 'actor', None)
    build = shape or CAST.get(role, DEFAULT_BUILD)
    living = skin in ('skinL', 'skin', 'skinD')
    if living: m.alive = True
    slim = SLIM if living else 1
    before = {mt: len(V) for mt, (V, _) in m.p.items()}
    def reshape(change):
        """Changes all that was drawn since the last mark, and sets a new one."""
        for mt, (V, _) in m.p.items():
            for n in range(before.get(mt, 0), len(V)): V[n] = tuple(change(Vector(V[n]) - m.off) + m.off)
            before[mt] = len(V)
    knees = []; stands = hip.z > .13
    for side, foot, roll in zip((-1, 1), pose['feet'], pose.get('pitch', (0, 0))): # legs and sandals
        top = hip + right * (side * build.hips)
        knee, ankle = leg(top, foot, roll, ahead, right * side)
        knees.append(knee)
        x, y, z = ankle
        if stands:
            # The thigh is under the cloth. Stop the visible calf just inside
            # the hem so it cannot break through a moving fold.
            if long: knee = ankle.lerp(knee, max(0, min(1, (.066 - z) / max(.001, knee.z - z))))
        else: m.rod(top, knee, .029, .023, skin, 8)
        m.rod(knee, ankle, .023, .0145, skin, 8); sole(m, x, y, z, roll, .017, .05, .02, -.02, -.009, 'woodD'); sole(m, x, y, z, roll, .014, .044, .014, -.009, .006, skin); m.rod((x, y, z + .004), (x, y, z + .022), .0175, None, 'leather', 7)
        if living: finish.sandal(m, ankle, roll)
    # the hem hangs from the knees, or near the feet when the dress is long
    feet = [Vector(f) for f in pose['feet']]; mid = (knees[0] + knees[1]) / 2; wide = abs(knees[0].y - knees[1].y) / 2
    drop = mid - up * .015
    half = (hip + drop) / 2
    pelvis, chest = build.hips - .03, build.chest - .06
    skirt = [(drop, .062 + pelvis, .05 + wide * .9, .07), (half, .059 + pelvis, .05 + wide * .4, .05)]
    if stands:
        # The cloth hangs vertically even when the shoulders stoop.
        # Follow both knees across the stride, not just the nearer one.
        spread = abs(knees[0].y - knees[1].y) / 2
        flare = pose.get('flare', 0)
        knee_ring = (mid, .071 + pelvis + flare, .044 + spread * 1.12, .04)
        if long:
            wide = max(wide, abs(feet[0].y - feet[1].y) * .45)
            drop = (feet[0] + feet[1]) / 2
            drop.z = .048
            drop.y = drop.y * .66 + mid.y * .34
            skirt = [(drop, .072 + pelvis + flare, .05 + wide * 1.12, .055), knee_ring]
        else:
            skirt = [knee_ring, ((mid + hip) / 2, .068 + pelvis, .049 + spread * .68, .035)]
    # Each ring runs from the same back plane to the changing front.
    def ring(z, w, d, fullness):
        extra = build.belly * fullness / 2
        return (at(0, -extra, z), w + extra * .28, d + extra, 0)
    waist = build.waist
    band = [ring(waist + dz, .055 + pelvis, .047, .95 if waist < .07 else .44) for dz in (-.01, .01)]
    torso = [ring(.006, .057 + pelvis, .045, .38), ring(.035, .052 + pelvis, .043, .88),
             ring(.061, .054 + pelvis, .044, 1), ring(.091, .058 + chest * .6, .045, .58)]
    collar = [(at(0, -build.reach * .35, .13 + build.rise), .062 + chest, .042, 0),
              (at(0, -build.reach * .65, .15 + build.rise), .05 + chest * .6, .034, 0),
              (at(0, -build.reach, .162 + build.rise), .022, .02, 0)]
    drop, half = skirt[0][0], skirt[1][0]
    cloth_back = -ahead if stands else back
    gather = pose.get('gather', 0)
    folds = finish.drape(tunic, role, hem, long) if living else None
    loft(m, skirt + torso + collar, tunic, right, cloth_back, gather=gather, dye=folds)
    if hem:
        c, w, d, fold = skirt[0]
        end, ew, ed, _ = skirt[1]
        wet = living and role and (role.endswith('_jar') or role in ('bucket', 'bucketB', 'splash', 'splashB'))
        edge = finish.shade(hem, -38) if wet else hem
        loft(m, [(c - up * .001, w + .002, d + .002, fold),
                 (c.lerp(end, .32), w * .68 + ew * .32 + .002, d * .68 + ed * .32 + .002, fold)], edge, right, cloth_back, gather=gather)
    loft(m, band, belt, right, cloth_back)
    if living:
        buckle = band[0][0] + up*.01 - cloth_back*(band[0][2]+.002) + right*.012
        m.ball(*buckle,.012,'pallaL' if belt != 'ochre' else 'bronze',.78,7)
    if apron:
        # The cloth ends at the sides, so nothing of it comes through the back of the dress.
        tuck = .02 if living else 0
        loft(m, [(drop + ahead * (.012 + wide * .4 + tuck + wide * tuck * 12), .045, .048 + wide * .5 - tuck - wide * tuck * 12, 0),
                 (at(0, -.012 - tuck, .04), .043, .042 - tuck, 0),
                 (at(0, -.01 - tuck, .12), .035, .038 - tuck, 0)], apron, right, back,
             dye=finish.apron(apron, role) if living else None)
    if mantle:
        corner = drop.lerp(half, .75 if long else .55) - ahead * .024 - right * .01
        if living:
            # The free end hangs from the shoulders and follows the hips a little, one step behind the feet.
            swing = max(-1, min(1, (feet[0].y - feet[1].y) * 4))
            aside, trail = right * (.017 * swing), back * (.01 * abs(swing))
            corner += aside + trail + back * (wide * .1)
            hips = at(-.012, .02, .05)
            loft(m, [(corner, .072 + pelvis, .045 + wide * .58, .09),
                     (corner.lerp(hips, .13), .071 + pelvis, .045 + wide * .56, .09),
                     (corner.lerp(hips, .5), .062 + pelvis, .046 + wide * .36, .06),
                     (hips, .053 + pelvis, .043, .03),
                     (at(-.012, .019, .1), .064 + chest * .7, .045, .02),
                     (at(-.012, .013, .138), .074 + chest * .7, .042, 0),
                     (at(-.008, .008, .158), .05 + chest * .4, .034, 0),
                     (at(-.006, .004, .17), .028, .025, 0)], mantle, right, back, dye=pleats(mantle, 'pallaL' if mantle == 'palla' else None), edge=MANTLE_EDGE)
        else: loft(m, [(corner, .062, .042 + wide * .5, .07),
                 (at(-.012, .02, .05), .06, .042, .05),
                 (at(-.012, .017, .1), .064, .043, .03),
                 (at(-.014, .012, .14), .058, .041, 0),
                 (at(-.008, .006, .163), .034, .03, 0)], mantle, right, back)
    if living: reshape(lambda v: v - right * ((v - hip).dot(right) * (1 - slim)))
    out = {}; elbows = pose.get('elbows')
    for i, (name, side, hand) in enumerate(zip(('left', 'right'), (-1, 1), pose['hands'])): # arms
        top = at(side * build.chest * slim, -build.reach * .5, .14 + build.rise)
        elbow, hand = bend(top, hand, .078, .078, elbows[i] if elbows else right * (side * .7) - ahead * .6 - up * .5)
        half = top + (elbow - top) * build.sleeve; cloth = sleeves or (mantle if mantle and side < 0 else tunic)
        m.rod(top, half, .0245, .0235, cloth, 8); m.rod(half, elbow, .0175, .0165, skin, 7); m.rod(elbow, hand, .0165, .0125, skin, 7)
        if living and build.sleeve > .35 and hem and (hem != tunic):
            m.rod(half.lerp(top, .23), half, .025, .024, hem, 8)
        palm(m, elbow, hand, right * side, skin)
        m.ball(*top, .0245, cloth, 1, 7); out[name] = hand
    if living: reshape(lambda v: v)
    nod = pose.get('nod', lean * .6); face = up * math.cos(nod) + ahead * math.sin(nod); front = ahead * math.cos(nod) - up * math.sin(nod)
    neck = at(0, -build.reach, .155 + build.rise)
    H = neck + spine * .012 + face * .047 + right*pose.get('head_shift', 0)
    m.rod(neck, H, build.neck, build.neck, skin, 7)
    portrait(m, H, front, face, right, build, skin, hair, beard, covered=head in ('cap','hat','shortbrim','widebrim','plainhat'))
    if head == 'helmet': m.dome(*H, .05, 'bronzeL', 1.05, 12); m.cyl(H.x, H.y, H.z - .002, H.z + .008, .054, None, 'bronze', 12); m.box(H.x - .007, H.y - .05, H.z + .045, H.x + .007, H.y + .05, H.z + .08, 'wine')
    if head in ('hat', 'plainhat', 'shortbrim', 'widebrim'):
        brim = {'shortbrim': .066, 'widebrim': .101}.get(head, .084)
        crown = H - ahead * .019
        finish.straw(m, crown + up*.032, brim)
    if head in ('bluecap', 'browncap'):
        base = H - front * (.016 if head == 'browncap' else .006)
        loft(m, [(base + face * z - front * f, w, d, 0) for z, f, w, d in
                 ((.009, 0, .052, .052), (.04, .004, .049, .045), (.068, .021, .023, .023))], 'slate' if head == 'bluecap' else 'leather', right, -front)
        m.rod(base + face * .006, base + face * .022, .053, .054, 'ink' if head == 'bluecap' else 'brim', 12)
    if head == 'cap':
        # It moves with the head and sits a little back: the brim is over the hair and leaves the face free.
        base, axis = H - front * .007, (face - front * .28).normalized()
        loft(m, [(base + axis * z, r, r, 0) for z, r in ((.013, .0505), (.026, .049), (.04, .041), (.051, .027), (.056, .008))], 'felt', right, axis.cross(right))
        m.rod(base + axis * .01, base + axis * .018, .0515, .0515, 'feltD', 12)
    if head in SCARVES: # a cloth over the crown, tied in the neck. The two ends move with the head
        loft(m, [(H - front * f + face * z, w, d, 0) for z, f, w, d in ((-.034, .026, .034, .022), (-.012, .017, .048, .035), (.014, .012, .0505, .044), (.036, .012, .043, .039), (.052, .015, .026, .025), (.059, .016, .007, .007))], head, right, -front)
        knot = H - front * .05 - face * .026; m.ball(*knot, .016, head, 1, 7); [m.rod(knot, knot - face * .038 - front * .012 + right * s * .016, .011, .007, head, 5) for s in (-1, 1)]
    if head == 'white': m.turn(H.x, H.y, H.z + .012, [(.046, 0), (.054, .03), (.03, .05)], 'white', 10)
    if head == 'bun': m.ball(*(H - front * .046 + face * .012), .021, hair, 1, 8); m.rod(H - front * .02 + face * .02, H - front * .046 + face * .012, .03, .02, hair, 7)
    if head == 'lowbun': m.ball(*(H - front * .043 - face * .024), .024, hair, .95, 8) # in the neck, as an old woman wears it
    if head == 'veil' and living:
        # Wide on the shoulders, in at the neck, round over the crown. The face stays free.
        fall = lambda f, u: H - front * f + face * u
        loft(m, [(fall(.026, -.09), .072, .037, .03), (fall(.026, -.078), .069, .037, .03), (fall(.024, -.052), .045, .036, .02), (fall(.021, -.012), .051, .04, 0),
                 (fall(.022, .022), .05, .043, 0), (fall(.025, .044), .04, .034, 0), (fall(.027, .057), .025, .021, 0), (fall(.028, .063), .008, .007, 0)],
             mantle, right, -front, dye=hood(mantle), edge=[h * .6 for h in MANTLE_EDGE])
    elif head == 'veil': loft(m, [(H - front * .022 - face * .075, .054, .036, 0), (H - front * .02 - face * .02, .05, .038, 0), (H - front * .023 + face * .028, .049, .043, 0), (H - front * .026 + face * .048, .037, .03, 0), (H - front * .026 + face * .06, .012, .012, 0)], mantle, right, -front)
    top = H + up * .05
    if living:
        # The neck stays where it is. grow() stretches the head again, so here it is lower than it looks.
        def small(v): d = v - neck; return neck + Vector((d.x * HEAD, d.y * HEAD, d.z * HEAD / TALL))
        reshape(small); H, top = small(H), small(top)
    out['head'] = H; out['top'] = top.z; return out

# ---- goods: one piece, in the hand, on a cart, in a heap or in a store ----
def catch(m, x, y, z, k=1):
    """One silver fish held at the gills, with a forked tail beyond the hand."""
    head, body, tail = (x-.084*k,y,z), (x-.022*k,y,z+.01*k), (x+.067*k,y,z+.014*k)
    m.rod(head, body, .012*k, .035*k, 'fishL', 8)
    m.rod(body, tail, .035*k, .009*k, 'fish', 8)
    for d in (-1, 1):
        m.rod(tail, (x+.108*k,y,z+(.014+d*.032)*k), .014*k, .009*k, 'fishL', 6)


def fishes(m, x, y, z, k=1, n=5):
    for i in range(n):
        a = i * 2.4; q = .03 * k * (i > 0); X, Y, Z = x + q * math.cos(a), y + q * math.sin(a), z + .012 * k * (i == 0); c, s = math.cos(a + 1.2), math.sin(a + 1.2); belly = (X + .005 * k * c, Y + .005 * k * s, Z + .006 * k)
        m.rod((X - .036 * k * c, Y - .036 * k * s, Z), belly, .005 * k, .017 * k, 'fish', 6); m.rod(belly, (X + .04 * k * c, Y + .04 * k * s, Z + .004 * k), .017 * k, .006 * k, 'fishL', 6)
def vegetables(m, x, y, z, k, fill): # a basket: 1 cabbages, 2 leeks, 3 all together
    m.basket(x, y, z, k, 'woodD'); t = z + .078 * k
    if fill != 2: [m.ball(x + a * k, y + b * k, t + .012, .032 * k, ('cabbageL', 'cabbage', 'lettuceL')[i], .85, 7) for i, (a, b) in enumerate(((-.022, .012), (.026, .02), (.004, -.026)))]
    if fill != 1: # leeks stand in it, with their green up
        for i in (-1, 0, 1): a, b = (x + .02 * i * k, y - .01, t - .02), (x + (.02 * i + .03) * k, y + .02, t + .045 * k); m.rod(a, b, .012 * k, None, 'leekW', 5); [m.rod(b, (b[0] + q * k, b[1] + .02 * k, t + .12 * k), .01 * k, .004, 'leek', 4) for q in (-.02, .015, .04)]
    if fill == 3: m.ball(x - .03 * k, y - .03 * k, t + .012, .024 * k, 'gourd', .8, 7)
WARES = ('iron', 'salt', 'sauce', 'shellfish', 'hides', 'cheese') # see wares.py
PACKED = ('pottery', 'wine', 'oil', 'barley', 'wool') # as a load they have a shape of their own: see packed.py
def good(m, what, x, y, z=0, k=1, i=0):
    """One piece of a good. i makes neighbours a little different."""
    if getattr(m, 'actor', None):
        if what in ('barley', 'grain'):
            m.turn(x, y, z, [(.081*k, .052*k), (.08*k, .073*k)],
                   'green' if what == 'barley' else 'wine', 9)
        elif what in ('beans', 'fish', 'bread'):
            m.turn(x, y, z, [(.079*k, .068*k), (.087*k, .088*k)], 'cane', 10)
        elif what == 'pottery':
            m.turn(x, y, z, [(.054*k, .093*k), (.057*k, .111*k)], 'ochre', 9)
    if what == 'pottery': m.jar(x, y, z, 1.1 * k, 'clay' if i % 5 == 4 else 'samian')
    if what == 'grain': m.sack(x, y, z, 1.15 * k, 'cream2' if i % 6 == 5 else 'sack')
    if what == 'bread': m.basket(x, y, z, 1.1 * k); [m.ball(x + .034 * k * math.cos(g), y + .034 * k * math.sin(g), z + .1 * k, .037 * k, 'bread', .7, 8) for g in (.4, 2.5, 4.6)]; m.ball(x, y, z + .13 * k, .034 * k, 'bread', .7, 8)
    if what == 'beans':
        m.basket(x, y, z, 1.15 * k); m.dome(x, y, z + .07 * k, .068 * k, 'beans', .85, 10)
        for j in range(7): a = j * 2.4 + i; q = .012 * k * j ** .7; X, Y = x + q * math.cos(a), y + q * math.sin(a); c, s = .025 * k * math.cos(a * 1.7), .025 * k * math.sin(a * 1.7); m.rod((X - c, Y - s, z + .118 * k), (X + c, Y + s, z + .125 * k), .009 * k, .006 * k, 'beansL' if j % 2 else 'sproutL', 5)
    if what == 'pork':
        a = i * 1.9 + .4; P = lambda d, h: (x + d * k * math.cos(a), y + d * k * math.sin(a), z + h * k)
        m.rod(P(-.056, .045), P(-.05, .045), .04 * k, .046 * k, 'fat', 9); m.rod(P(-.05, .045), P(.02, .05), .046 * k, .042 * k, 'ham', 9); m.rod(P(.02, .05), P(.075, .055), .042 * k, .015 * k, 'ham', 9); m.rod(P(.07, .055), P(.105, .058), .011 * k, None, 'fat', 6)
    if what == 'vegetables': vegetables(m, x, y, z, 1.15 * k, 3)
    if what == 'fish': m.basket(x, y, z, 1.15 * k); fishes(m, x, y, z + .098 * k, k, 6)
    if what == 'wool': m.ball(x, y, z + .06 * k, .078 * k, 'wool' if i % 3 else 'woolD', .8, 10); [m.ball(x + .045 * k * math.cos(g + i), y + .045 * k * math.sin(g + i), z + .085 * k, .036 * k, 'wool', .8, 7) for g in (0, 1.3, 2.6, 3.9, 5.2)]
    if what == 'cloth': m.box(x - .07 * k, y - .05 * k, z, x + .07 * k, y + .05 * k, z + .05 * k, ('blue', 'wine', 'cream2', 'yellow', 'white', 'green')[i % 6]); m.box(x - .071 * k, y - .052 * k, z + .022 * k, x + .071 * k, y + .052 * k, z + .028 * k, 'trim')
    if what == 'barley': m.sack(x, y, z, 1.15 * k, 'oat' if i % 6 == 5 else 'straw') # paler than grain, and one ear looks out
    if what == 'beer': import beer; beer.cask(m, x, y, z, .86 * k)
    if what == 'silver': import clerks; clerks.silver(m, x, y, z, 1.05 * k, i)
    if what in WARES: import wares; wares.thing(m, what, x, y, z, 1.05 * k, i)
    if what in ('wine', 'oil'): import groves; (groves.wine_jar if what == 'wine' else groves.oil_jar)(m, x, y, z, (1.05 if what == 'wine' else 1.12) * k)
    if what in ('brick', 'bronze'): import bricks; bricks.thing(what)(m, x, y, z, 1.05 * k, i)
    if what == 'clay': m.box(x - .062 * k, y - .055 * k, z, x + .062 * k, y + .055 * k, z + .08 * k, 'bankL' if i % 3 else 'bank')
    if what == 'wood': m.rod((x, y - .3 * k, z + .045 * k), (x, y + .3 * k, z + .045 * k), .045 * k, None, 'bark', 9); [m.rod((x, y + d * .3 * k, z + .045 * k), (x, y + d * .305 * k, z + .045 * k), .038 * k, None, 'cut', 9) for d in (-1, 1)]

# ---- the donkey cart: the bed goes from x -.16 to .16, y .1 to .6, z = .19 ----
# Cart, donkey and driver are three pictures with one anchor, so that the game can mix them.
def load(m, what):
    if what in PACKED: import packed; packed.cart(m, what); return
    if what == 'empty': m.box(-.15, .1, .19, .15, .6, .195, 'straw'); m.turn(.06, .5, .195, [(.05, 0), (.06, .015), (.05, .03)], 'rope', 9)
    if what == 'grain':
        for i in range(6): good(m, what, -.08 + (i % 2) * .16, .18 + (i // 2) * .17, .19, 1.05)
        for i in range(2): good(m, what, 0, .26 + i * .17, .32)
    if what in ('bread', 'beans', 'fish', 'vegetables'):
        for i in range(6): good(m, what, -.08 + (i % 2) * .16, .18 + (i // 2) * .17, .19, 1.02, i)
    if what == 'beer':
        for i in range(6): good(m, 'beer', -.076 + (i % 2) * .152, .18 + (i // 2) * .165, .19, 1, i)
    if what == 'silver': # three small boxes over the axle, tied down: more would break it
        m.box(-.155, .1, .19, .155, .6, .2, 'straw')
        for i, (x, y) in enumerate(((-.077, .25), (.077, .25), (0, .42))): good(m, 'silver', x, y, .198, 1, i)
    if what == 'pork':
        for i in range(8): good(m, 'pork', -.07 + (i % 2) * .14, .17 + (i // 2) * .12, .19, 1.05, i)
        for i in range(3): good(m, 'pork', 0, .24 + i * .12, .275, 1.05, i + 3)
    if what == 'cloth':
        for i in range(12): good(m, 'cloth', -.075 + (i % 2) * .15, .17 + (i // 2 % 3) * .125, .19 + i // 6 * .055, 1, i * 5 + i // 6)
        for i in range(3): m.rod((-.13, .52, .225 + i * .066), (.13, .52, .225 + i * .066), .035, None, ('blue', 'wine', 'yellow')[i], 9)
    if what in WARES: import wares; wares.cart(m, what)
    if what in ('cloth', 'wood'):
        for y in (.16, .43):
            h = .44 if what == 'wood' else .305
            for side in (-1, 1):
                m.rod((side*.17,y,.26), (side*.105,y,h-.024), .009, None, 'rope', 6)
                m.rod((side*.105,y,h-.024), (0,y,h), .009, None, 'rope', 6)
    if what in ('brick', 'bronze'): import bricks; bricks.load(m, what)
    if what == 'clay':
        for x, y, r, c in ((-.05, .22, .12, 'bank'), (.06, .34, .13, 'bankL'), (-.04, .48, .12, 'bank'), (.07, .5, .09, 'bankL'), (.08, .19, .08, 'bankL')): m.dome(x, y, .19, r, c, 1.1, 9)
    if what == 'wood':
        for i, (x, z) in enumerate(((-.11, .235), (-.02, .235), (.07, .235), (-.07, .31), (.03, .31), (-.02, .385), (.13, .3))): e = .02 * (i % 3); m.rod((x, .04 + e, z), (x, .72 + e, z), .045, None, 'bark', 9); m.rod((x, .035 + e, z), (x, .04 + e, z), .038, None, 'cut', 9); m.rod((x, .72 + e, z), (x, .726 + e, z), .038, None, 'cut', 9)

def cart_wheel(m, x, y, r, p, w=.015):
    m.rod((x - w, y, r), (x + w, y, r), r, None, 'wood', 16); m.rod((x - w - .005, y, r), (x + w + .005, y, r), r * .72, None, 'woodD', 14)
    m.rod((x - w - .024, y, r), (x + w + .024, y, r), .036, None, 'hubL', 9); m.rod((x - w - .028, y, r), (x + w + .028, y, r), .013, None, 'woodD', 6)
    # Set each spoke on the outside of the nave. The original spokes
    # disappeared behind the solid centre of the wheel.
    finish.rim(m, x, y, r, p, w)
    outer = x + math.copysign(w + .006, x)
    for i in range(8):
        g = p * math.pi / 2 + i * math.pi / 4
        def spoke(f): return (outer, y + math.cos(g)*r*f, r + math.sin(g)*r*f)
        m.rod(spoke(.19), spoke(.81), .013, .01, 'woodL', 6)
        m.ball(*spoke(.81), .011, finish.shade('cut', 6), 1, 6)
    m.rod((outer,y,r),(x+math.copysign(w+.029,x),y,r),.016,None,'bronzeL',8)

def cart(m, p, what):
    for x in (-.21, .21): cart_wheel(m, x, .32, .15, p)
    m.box(-.18, .08, .15, .18, .62, .19, 'woodL'); [m.box(x, .08, .19, x + .02, .62, .27, 'wood') for x in (-.18, .16)]; load(m, what)
def donkey(m, p, skin='fur', light='furL', blanket='wine'): # between its two poles
    for x in (-.1, .1): m.rod((x, .1, .18), (x, -.4, .2), .012, None, 'woodL', 5)
    from animals import DONKEY, quadruped
    put(m, quadruped, y=-.34, k=DONKEY.height, stock=DONKEY, p=p, moves=True,
        coat=skin, dark=light, blanket=blanket)

def driver(m, p, **look): # he leads the donkey, which is a picture of its own: a slack end of the rope hangs from his near hand
    def man(q):
        h = person(q, p, pace=2, arms='front', **look)['right']
        low = h + Vector((.03, -.012, -.055))
        q.rod(h, low, .006, None, 'rope', 4); q.rod(low, low + Vector((.026, -.014, .012)), .006, None, 'rope', 4)
    put(m, man, -.25, -.4, 0, 0, 1)

def ox(m, x, y, p, h=.3, skin='oxW', dark='oxWD', moves=True):
    # Import at draw time. animals.py also uses the human poses and cart parts.
    from animals import OX, quadruped
    put(m, quadruped, x, y, k=OX.height * h / .3, stock=OX, p=p + (.125 if x > 0 else 0),
        moves=moves, coat=skin, dark=dark, turn=.105 if x > 0 else -.105 if x < 0 else 0)

def merchant(m, p): # the trader from Pisae: two oxen, a cart with a cloth roof, and the man himself
    for x in (-.135, .135): ox(m, x, -.52, p)
    m.rod((-.27, -.57, .42), (.27, -.57, .42), .02, None, 'wood', 7); m.rod((0, -.6, .4), (0, .24, .24), .018, None, 'woodL', 6); [m.rod((x, -.57, .42), (x, -.57, .3), .009, None, 'woodD', 5) for x in (-.24, -.03, .03, .24)]
    for x in (-.27, .27): cart_wheel(m, x, .5, .19, p, .018)
    m.box(-.23, .16, .2, .23, .9, .25, 'woodL'); [m.box(x, .16, .25, x + .025, .9, .35, 'wood') for x in (-.23, .205)]; m.box(-.23, .88, .25, .23, .9, .33, 'wood')
    n = 8 # the cloth roof on hoops
    for j in range(5):
        y0, y1 = .26 + j * .115, .26 + (j + 1) * .115
        for i in range(n): a, b = math.pi * i / n, math.pi * (i + 1) / n; m.add([(.215 * math.cos(a), y0, .35 + .2 * math.sin(a)), (.215 * math.cos(b), y0, .35 + .2 * math.sin(b)), (.215 * math.cos(b), y1, .35 + .2 * math.sin(b)), (.215 * math.cos(a), y1, .35 + .2 * math.sin(a))], [(0, 1, 2, 3)], 'wine' if j in (0, 4) else 'cream2')
    m.box(-.2, .3, .25, .2, .8, .42, 'hole'); m.sack(-.1, .2, .25, 1); m.jar(.08, .2, .25, 1.05, 'samian'); m.plates(-.1, .85, .25, 4, 1); m.jar(.1, .85, .25, .9, 'clay')
    def man(q):
        h = person(q, p, pace=2, arms='tool', tunic='cream', skin='skinD', head='hat', hair='hairG', mantle='wine', beard=True)['right']
        q.rod((h.x, h.y - .02, .012), h, .0105, None, 'woodL', 6); q.rod(h, (h.x + .008, h.y + .014, .51), .0105, None, 'woodL', 6)
    put(m, man, -.31, -.84, 0, 0, 1)

# ---- tools ----
def tool(m, a, b, r=.0095, mt='woodL'): m.rod(a, b, r, None, mt, 6)
def broom(m, grip, foot):
    d = (foot-grip).normalized()
    m.rod(grip-d*.076, foot, .013, None, 'woodL', 6)
    m.rod(foot-d*.049, foot+d*.019, .018, .049, 'straw', 9)
    m.rod(foot-d*.053, foot-d*.032, .021, .028, 'bark', 7)


def sickle(m, h, a=0, k=1):
    # A crescent with daylight inside it, even where the blade turns edge on.
    c, s = math.cos(a), math.sin(a)
    def point(y, z):
        return h + Vector((y*s, -y*c, z))*k
    m.rod(point(-.034,-.012), point(.042,.014), .014, None, 'woodD', 7)
    arc = [point(.039+.062*math.sin(t), .069-.057*math.cos(t))
           for t in (0, .66, 1.28, 1.94, 2.58, 3.28)]
    for i, (start, end) in enumerate(zip(arc, arc[1:])):
        m.rod(start, end, .015, .005 if i == 4 else .016, 'steel', 7)

def spade(m, a, b):
    a, b = Vector(a), Vector(b)
    d = (b-a).normalized()
    side = d.cross(Vector((0, .3, 1))).normalized()
    normal = d.cross(side)*.009
    edge = b + d*.087
    m.rod(a, b, .014, None, 'woodL', 6)
    m.rod(a-side*.039, a+side*.039, .012, None, 'woodD', 6)
    face = [b-side*.046, b+side*.046, edge+side*.035, edge-side*.035]
    m.add([v+n for n in (-normal, normal) for v in face],
          [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], 'iron')
    m.rod(face[2], face[3], .012, None, 'steel', 6)

def axe(m, a, b, edge=(0, -1, 0)):
    a, b = Vector(a), Vector(b)
    d = (b-a).normalized()
    s = Vector(edge)
    s = (s-d*s.dot(d)).normalized()
    w = d.cross(s)*.014
    q = b-d*.019
    m.rod(a, b, .014, None, 'woodL', 7)
    m.rod(q-s*.03, q+s*.015, .024, None, 'iron', 7)
    tip = q+s*.081
    m.add([q-d*.021-w, q+d*.021-w, tip+d*.043, tip-d*.043, q-d*.021+w, q+d*.021+w],
          [(0,1,2,3),(5,4,3,2),(1,5,2),(4,0,3),(0,4,5,1)], 'iron')
    m.rod(tip-d*.043, tip+d*.043, .011, None, 'steel', 6)

def mallet(m, hand):
    end = hand + Vector((.022,-.032,-.116))
    m.rod(hand + (hand-end)*.54, end, .014, None, 'cut', 7)
    m.rod(end-Vector((0,.07,0)), end+Vector((0,.06,0)), .035, .031, 'iron', 8)
    m.rod(end-Vector((0,.078,0)), end-Vector((0,.061,0)), .036, None, 'steel', 8)

# ---- who walks in the town ----
def person(m, p=0, arms='swing', pace=1, load=None, **look):
    role = look.get('actor') or getattr(m, 'actor', None)
    P = walk(p, DRESS if look.get('long') else CALM, arms, .86 if role == 'pigboy' else pace)
    if role in ('driverG', 'watchmanB'): P.update(lean=.11, nod=.05)
    elif role == 'driverH': P.update(lean=-.01, nod=-.12)
    elif role == 'driverE': P.update(lean=.05, nod=.02)
    if role in ('watchman', 'driverD'): P.update(lean=.005, nod=-.14)
    elif role == 'pigboy': P.update(lean=.15, nod=.04)
    elif role == 'merchant': P.update(lean=-.055, nod=-.09)
    elif role in ('fisherB', 'shepherd'): P.update(lean=.17, nod=.19)
    if load:
        burden(P, p, *load)
    # Keep the elbow moving, but hold a tool away from the torso.
    rise = P['hip'][2] - .19
    if arms == 'timber':
        P['head_shift'] = -.03
        P['hands'][1] = (.183, -.071, .345+rise)
        P['hands'][0] = (-.134, -.035 + .48*P['hands'][0][1], .23+rise)
        P['elbows'] = [(-1, .3, -.5), (1, .1, -1)]
    elif arms in ('tool', 'stone'):
        if arms == 'stone': P['hands'][0] = (-.104,-.055,.365+rise)
        P['hands'][1] = (.149, -.025 + .44*P['hands'][1][1], .232+rise)
    elif arms == 'right' and load:
        # The hand holds the neck of the sack. The elbow stays beside the head.
        P['hands'][1] = (.082, .02, .445+rise)
        P['elbows'] = [(-.7, .6, -.5), (1, .9, -.3)]
    elif arms == 'strap':
        P['hands'][1] = (.078, -.08, .335+rise)
        P['elbows'] = [(-.7, .6, -.5), (1, .5, -1)]
    elif arms == 'bundle':
        P['head_shift'] = -.024
        P['hands'][1] = (.146, -.081, .37+rise)
    elif arms == 'ladder':
        P['head_shift'] = -.026
        P['hands'][1] = (.157, -.094, .35+rise)
    elif arms == 'yoke':
        # The pole rests on the shoulders. Fingers close over its far edge.
        P['hands'] = [(-.12, .005, .358), (.12, .005, .358)]
        P['elbows'] = [(-1, -.6, -1), (1, -.6, -1)]
    if load:
        # Keep a carried object level while the shoulders roll behind it.
        shift = Vector((0, .021*load[1]-.14*load[0], -.019*load[1]-.07*load[0]**2))
        for i, hand in enumerate(P['hands']):
            if arms == 'yoke' or hand[2] > .32:
                P['hands'][i] = Vector(hand) + shift
            elif arms != 'front':
                P['hands'][i] = Vector(hand) + Vector((0, shift.y, shift.z*.62))
    grip = body(m, P, **look)
    if load: grip['shift'] = shift
    return grip

CITIZENS = {
    'manA': dict(tunic='white', mantle='red', hem='red'), 'manB': dict(tunic='leafB', hair='hair', skin='skinD', hem='yellow'),
    'womanA': dict(tunic='blue', long=True, mantle='yellow', head='veil', hem='white'), 'womanB': dict(tunic='wine', long=True, skin='skinL', hair='hair', hem='yellow', belt='ochre'),
    'oldman': dict(tunic='cream', long=True, hair='hairG', mantle='blue', skin='skinD', beard=True), 'girl': dict(tunic='yellow', hem='wine', belt='wine'),
    # One clear dye for each person, with undyed wool or a dark cloth beside it.
    'manC': dict(tunic='ochre', skin='skinL', head='bluecap', sleeves='wine', belt='dark', hem='bark'), 'manD': dict(tunic='cream', mantle='blue', hair='hairR', skin='skinL', beard=True, belt='leather', hem='ochre'),
    'manE': dict(tunic='white', mantle='trim', long=True, hair='hairG', hem='wine'), 'manF': dict(tunic='blue', skin='skinD', belt='woodD', hem='cream'),
    'womanC': dict(tunic='cream', long=True, mantle='leafB', head='veil', hem='wine'), 'womanD': dict(tunic='green', long=True, hem='yellow', belt='yellow', skin='skinD'),
    'womanE': dict(tunic='iron', long=True, mantle='wine', head='veil', hair='hairG', hem='iron'), 'boy': dict(tunic='white', hair='hairR', skin='skinL', belt='red', hem='red'),
    # Grey hair in a knot, a brown dress, a grey-blue shawl over both shoulders, and her basket. womanE is the one with the stick.
    'oldwoman': dict(tunic='umber', long=True, hair='hairG', skin='skin', sleeves='slate', hem='sack', belt='bark', head='lowbun'),
}
# Scale a whole figure once. The shape owns breadth in every pose.
BODIES = {'girl': .8, 'boy': .76, 'manC': .98, 'manD': 1.05, 'manF': 1.03,
          'womanC': .97, 'womanD': 1.02, 'womanE': .92, 'oldwoman': .9}

# Draw the same face when a person turns, takes a load, or sits in the theatre.
RESIDENTS = {
    'manA': Build(chest=.067, rise=.009, cut='waves', brow=.006),
    'manB': Build(hips=.039, chest=.079, neck=.024, jaw=.033, nose=.017, sleeve=.16, cut='curls'),
    'womanA': Build(hips=.033, chest=.058, neck=.016, rise=.011, jaw=.021, brow=.009),
    'womanB': Build(hips=.038, chest=.067, brow=.011, nose=.011, cut='knot', sleeve=.46),
    'oldman': Build(hips=.027, chest=.054, reach=.02, rise=.004, nose=.02, brow=.003, cut='bald'),
    'womanC': Build(hips=.04, chest=.064, belly=.113, waist=.107, jaw=.022, brow=.011),
    'womanD': Build(hips=.032, chest=.052, waist=.078, jaw=.023, cut='plait', brow=.012, sleeve=.43),
    'womanE': Build(hips=.034, chest=.056, reach=.012, rise=-.008, jaw=.024, brow=.003),
    'manC': Build(hips=.046, chest=.087, belly=.036, neck=.024, jaw=.034, brow=.004, cut='fringe', sleeve=.38),
    'manD': Build(hips=.026, chest=.053, reach=.012, nose=.021, brow=.012, cut='waves'),
    'manE': Build(hips=.044, chest=.066, belly=.033, reach=.013, jaw=.031, brow=.005, cut='crest'),
    'manF': Build(hips=.025, chest=.054, rise=.012, neck=.017, jaw=.022, cut='curls', sleeve=.27),
    'girl': Build(hips=.035, chest=.054, neck=.015, nose=.008, jaw=.023, cut='knot', waist=.056),
    'boy': Build(hips=.024, chest=.052, neck=.016, nose=.009, jaw=.024, cut='curls', sleeve=.32),
    'oldwoman': Build(hips=.042, chest=.057, reach=.024, rise=-.011, waist=.076, jaw=.024, nose=.016, brow=.004, sleeve=.97),
}
CAST.update(RESIDENTS)
for name, shape in RESIDENTS.items(): CITIZENS[name]['shape'] = shape

def shawl(m, pose, build, paint):
    """Wool over both shoulders, longest in the middle of the back. Its ends cross on the breast, under her hand."""
    up = Vector((0, 0, 1)); lean, turn = pose['lean'], pose.get('turn', 0); hip = Vector(pose['hip'])
    ahead = Vector((math.sin(turn), -math.cos(turn), 0)); right = Vector((math.cos(turn), math.sin(turn), 0))
    spine = up * math.cos(lean) + ahead * math.sin(lean); back = up * math.sin(lean) - ahead * math.cos(lean)
    at = lambda r, b, u: hip + right * r + back * b + spine * (u + build.rise)
    c = build.chest
    # The point of the back hangs low, the sides end above the elbow.
    edge = [-.045 * max(0, math.sin(i * math.tau / 14)) ** 2 + .035 * max(0, -math.sin(i * math.tau / 14)) for i in range(14)]
    loft(m, [(at(0, .004, .062), c + .018, .058, .04), (at(0, .003, .076), c + .019, .058, .03), (at(0, -.002, .118), c + .017, .054, .02),
             (at(0, -.01, .148), c + .002, .046, 0), (at(0, -.018, .166), .036, .034, 0), (at(0, -.02, .176), .024, .024, 0)], paint, right, back, dye=hood(paint), edge=edge)
    for side in (-1, 1): m.rod(at(side * .034, -.05, .15), at(-side * .022, -.066, .072), .014, .018, finish.shade(paint, 20 if side > 0 else -16), 6)
def basket_on_arm(m, hand, p, jar):
    """It hangs from her left forearm: leeks, and something round below them. On the way with a jar it stays at home."""
    if jar: return
    swing = .008 * math.sin(p * math.tau); x, y, z = hand.x - .012, hand.y + .016, hand.z - .135
    def draw(q):
        vegetables(q, x, y + swing, z, .92, 2)
        n = 8; arc = [Vector((x, y + swing * (1 - math.sin(math.pi * i / n)) - .062 * math.cos(math.pi * i / n), z + .075 + .066 * math.sin(math.pi * i / n))) for i in range(n + 1)]
        for a, b in zip(arc, arc[1:]): q.rod(a, b, .0085, None, 'cane', 5)
    firm(m, z, draw)

def resident(m, name, p, jar):
    look = CITIZENS[name]
    shape = RESIDENTS[name]
    P = walk(p, DRESS if look.get('long') else CALM, scale=BODIES.get(name, 1))
    z = P['hip'][2]
    hands = P['hands']
    left = P['feet'][0]
    P['feet'] = [((shape.hips + .005) * side, y, h) for side, (_, y, h) in zip((-1, 1), P['feet'])]
    if name == 'manA':
        P.update(lean=.09, nod=-.04, turn=.09)
        hands[0] = (-.074, -.084, z + .089)
    elif name == 'manB':
        hands[:] = [(x * 1.3, y, h + .015) for x, y, h in hands]
    elif name == 'womanA':
        P.update(lean=-.024, nod=.07)
        hands[0] = (.012, -.066, z + .114)
    elif name == 'womanB':
        P.update(lean=.01, nod=-.13, elbows=[(-1, .2, -.5), (1, .3, -.3)])
        hands[1] = (.071, -.032, z + .032)
    elif name == 'oldman':
        P.update(lean=.21, nod=.02, hands=[(-.025, .062, z + .044), (.005, .064, z + .032)])
    elif name == 'womanC':
        P.update(lean=-.18, nod=.01)
        hands[1] = (.039, -.112, z + .022)
    elif name == 'womanE':
        P.update(lean=.23, nod=.19)
        # A low recovery on the stiff side. Keep the same planted speed.
        x, y, h = P['feet'][0]
        heel = .05 * math.sin(P['pitch'][0])
        P['feet'][0] = (x, y + .026, heel + .46 * (h - heel))
        # Plant the right stick with the short left step. Recover it on the
        # same beat, leaving a gap between the shaft and the swinging hem.
        hands[1] = (.116, -.045 + left[1] * .44, z + .047)
        tip = (.129, -.055 + left[1], max(0, left[2] - .05 * math.sin(P['pitch'][0])))
    elif name == 'oldwoman':
        # Short steps, close to the ground, and the body goes along a little to each side. Only the free foot is lower: the planted
        # one keeps the speed of the street.
        P.update(lean=.19, nod=.1, hip=(.007 * math.cos(p * math.tau), 0, z))
        for i, roll in enumerate(P['pitch']):
            x, y, h = P['feet'][i]; heel = .05 * math.sin(roll); P['feet'][i] = (x, y, heel + .5 * (h - heel))
        hands[0] = (-.078, -.082, z + .068)
        hands[1] = (.014, -.088, z + .098)
    elif name == 'manC':
        P.update(lean=-.035, hands=[(-.087, -.074, z + .038), (.087, -.074, z + .038)])
    elif name == 'manD':
        P.update(lean=.08, turn=-.2, nod=-.09)
        hands[1] = (-.009, -.087, z + .095)
    elif name == 'womanD':
        P.update(lean=.11, turn=.12)
        hands[1] = (.063, -.075, z + .01)
    elif name == 'manE':
        P.update(lean=.105, nod=.31, hands=[(-.025, -.097, z + .084), (.02, -.084, z + .079)])
    elif name == 'girl':
        P.update(lean=.11, nod=-.18)
        hands[0] = (-.106, -.087, z + .066)
    elif name == 'boy':
        P.update(lean=.14, nod=-.24, elbows=[(-1, .6, -.2), (1, .6, -.2)])
        hands[:] = [(x, y - .035, h + .044) for x, y, h in hands]
    elif name == 'manF':
        P.update(lean=.15, nod=-.11)
        hands[:] = [(x, y - .044, h + .037) for x, y, h in hands]
    if not jar:
        # Frame zero doubles as the waiting pose. A carried gesture stays
        # through both steps, so the arms never snap back at the loop.
        rest = {
            'manA': ((-.04, -.073, .133), (.079, -.014, -.002)),   # cloak
            'manB': ((-.105, -.019, -.012), (.104, -.008, -.012)), # loose
            'manC': ((-.091, -.06, .048), (.075, -.076, .049)),    # belt
            'manE': ((.035, -.096, .055), (-.039, -.081, .069)),   # crossed
            'manF': ((-.009, .074, .031), (.015, .075, .047)),     # behind
            'womanA': ((.022, -.068, .119), (.076, -.01, -.002)),
            'womanB': ((-.086, -.013, -.004), (.062, -.055, .056)),
            'womanD': ((-.076, -.017, .003), (.099, -.061, .003)), # skirt
            'boy': ((-.108, -.046, .069), (.017, -.073, .11)),
            'girl': ((-.12, -.065, .087), (.085, .027, .008)),
        }.get(name)
        if rest:
            amount = 1 - (.42 if name in ('manB', 'boy', 'girl') else .09) * math.sin(math.pi * p) ** 2
            P['hands'] = [Vector(h).lerp(Vector((x, y, z + dz)), amount)
                          for h, (x, y, dz) in zip(P['hands'], rest)]
            if name == 'womanD': P['gather'] = amount
    if jar:
        burden(P, p, P['lean']+.129, .57)
        P['hands'][0] = (-.089, -.024-.16*P['lean'], z + .222)
    B = body(m, P, **look)
    if name == 'oldwoman': shawl(m, P, shape, 'slate'); basket_on_arm(m, B['left'], p, jar)
    if jar:
        h = B['head']
        z = B['top'] - .102
        firm(m, z, lambda q: q.jar(h.x - .088, h.y + .024, z, 1.05))
    if name == 'womanE':
        h = B['right']
        tool(m, tip, h + (h - Vector(tip)).normalized() * .025, .011, 'woodD')

def citizen(m, name, p, jar):
    put(m, resident, k=BODIES.get(name, 1), name=name, p=p, jar=jar)

# ---- the household of a Handsome home ----
S.update({'palla': ('#7e3436', '#6b2b2e', 7, ''), 'pallaL': ('#d9b66a', '#c39f55', 7, ''), 'umber': ('#8a6a52', '#745642', 9, ''), 'linenW': ('#efe6d3', '#dccfb6', 9, '')})
def matron(m, p, pose=None): # the lady of the house: a long white dress, and a wide mantle with a golden border over her hair
    P = pose or {**walk(p, DRESS, scale=1.03), 'nod': .04}; P['hands'][0] = (-.03, -.085, .27 + P['hip'][2] - .19) # one hand holds the mantle together
    def draw(q):
        B = body(q, P, tunic='linenW', skin='skinD', long=True, mantle='palla', head='veil', hem='wine', belt='pallaL', hair='hair'); up = P['hip'][2]
        for a, b in (((.052, -.034, up + .148), (-.05, -.05, up + .02)), ((-.05, -.05, up + .02), (-.066, .0, up - .075))): q.rod(a, b, .009, None, 'pallaL', 5) # the border
        h = B['head']; [q.ball(h.x + d, h.y - .012, h.z - .02, .0075, 'pallaL', 1, 5) for d in (-.04, .04)]
    put(m, draw, k=1.03)
def matron_stand(m, p): # she waits, looks along the street, and pulls her mantle straight
    i = round(p * 4) % 4; P = dict(hip=(0, 0, .194), lean=.0, turn=(0, .22, .3, .05)[i], feet=((-.034, 0, 0), (.034, .01, 0)), hands=[(-.03, -.085, .27), ((.088, -.01, .2), (.088, -.012, .2), (.05, -.08, .3), (.07, -.06, .25))[i]], nod=(.03, .0, .02, .1)[i]); matron(m, p, P)
def ward(q, p, still=None): # the child: a boy of six in a white tunic with a red hem, and a golden charm on his breast
    P = still or walk(p, .1); B = body(q, P, actor='ward', tunic='white', hem='wine', belt='wine', hair='hairR'); up = P['hip'][2]; q.ball(0, -.047, up + .1, .014, 'pallaL', 1, 6); return B
def nurse(m, p, still=None): # an old woman with grey hair below a tied cloth, a brown dress and an apron. She leads the child by the hand
    P = still[0] if still else {**walk(p, .085, scale=.97), 'lean': .1, 'nod': .1}; up = P['hip'][2] - .19; P['hands'][1] = (.105, -.035, .2 + up) if not still else P['hands'][1]
    def old(q):
        B = body(q, P, tunic='umber', long=True, skin='skinD', hair='hairG', apron='linenW', belt='bark', hem='bark'); h = B['head']; firm(q, h.z, lambda c: (c.ball(h.x, h.y + .017, h.z + .013, .043, 'linenW', .95, 9), c.rod((h.x, h.y + .04, h.z), (h.x, h.y + .058, h.z - .045), .016, .008, 'linenW', 6)))
    put(m, old, -.07, .01, k=.97, wide=1.1)
    # Two short steps for each of hers. The planted foot keeps the speed of the street.
    def child(q): C = still[1] if still else {**walk((2 * p + .125) % 1, .1, scale=1.24)}; C['hands'][0] = (-.075, -.01, .325); ward(q, p, C)
    put(m, child, .095, -.03, k=.62)
def nurse_stand(m, p): # he pulls at her hand and points, and she bends to him
    i = round(p * 4) % 4; old = dict(hip=(0, 0, .185), lean=(.08, .1, .2, .14)[i], turn=(0, 0, .5, .35)[i], feet=((-.034, 0, 0), (.034, .012, 0)), hands=[(-.05, -.085, .23), (.105, -.035, .2)], nod=(.05, .1, .4, .3)[i])
    boy = dict(hip=(0, 0, .19), lean=.02, turn=(0, .3, -.3, -.2)[i], feet=((-.034, 0, 0), (.034, .02, 0)), hands=[(-.075, -.01, .325), ((.09, -.01, .19), (.1, -.11, .34), (.08, -.05, .22), (.09, -.01, .19))[i]], nod=(0, 0, -.25, -.2)[i]); nurse(m, p, (old, boy))

def foodman(m, p, **look):
    B = person(m, p, **{**dict(arms='both', load=(.16, .6), tunic='red', belt='white', hem='white'), **look})
    # Rest the tray on the crown. The lip must clear the face from both front views.
    x, y, z = B['head'].x, B['head'].y + .046, B['top'] + .032
    m.cyl(x, y - .036, z - .034, z, .03, None, 'cream2', 9) # a pad of cloth
    def tray(q):
        q.cyl(x, y, z, z + .012, .097, None, 'woodL', 14)
        q.turn(x, y, z + .005, [(.096, 0), (.106, .035), (.094, .035)], 'cane', 14)
        for i in range(8):
            g = i * .9
            far = .063 * (i > 0)
            q.ball(x + far * math.cos(g), y + far * math.sin(g), z + .05 + .02 * (i == 0), .035, 'bread', .7, 8)
    firm(m, z, tray)
def potman(m, p, **look): # a yoke with jars
    grip = person(m, p, **{**dict(arms='yoke', load=(.31, .96), tunic='blue', head='cap', hem='white', apron='sack'), **look})
    m.at(*grip['shift'])
    z = .352; sway = math.sin(p * 2 * math.pi) * .008; tool(m, (-.21, .012, z), (.21, .012, z), .0115)
    for x in (-.2, .2):
        for a, b in ((-.05, 0), (.05, 0), (0, .05), (0, -.05)): m.rod((x, .012, z), (x + a, .012 + b + sway, .185), .0035, None, 'rope', 4)
        firm(m, .19, lambda q: (q.turn(x, .012 + sway, .165, [(.05, 0), (.066, .03), (.055, .03)], 'cane', 10), [q.jar(x + a, .012 + b + sway, .178, .74, 'samian') for a, b in ((-.03, -.02), (.03, -.02), (0, .03))]))
    m.at()

def builderB(m, p): # two long boards on the shoulder, a bucket of lime in the other hand
    grip = person(m, p, arms='ladder', load=(.32, .94), tunic='slate', skin='skinD', hair='hair', head='cap', belt='leather', apron='leather', hem='cream2')
    h, g = grip['left'], grip['right']
    for i, (x, z) in enumerate(((-.022, .012), (.006, .03))): a, b = g + Vector((x, -.25 + .05 * i, -.02 + z)), g + Vector((x, .38 + .04 * i, .06 + z)); m.rod(a, b, .021, .021, 'cut' if i else 'woodL', 4)
    m.turn(h.x, h.y, h.z - .1, [(.03, 0), (.042, .065), (.034, .065)], 'woodD', 9); m.cyl(h.x, h.y, h.z - .046, h.z - .04, .034, None, 'white', 9); [m.rod((h.x, h.y + d, h.z - .035), (h.x, h.y, h.z), .0045, None, 'rope', 4) for d in (-.036, .036)]
def builder(m, p): # a ladder on the shoulder, a box of tools
    grip = person(m, p, arms='ladder', load=(.32, .94), tunic='ochre', hair='hairR', head='browncap', belt='leather')
    h, g = grip['left'], grip['right']
    a, b = g + Vector((-.01,-.15,-.034)), g + Vector((-.01,.39,.066))
    # Carry the ladder on edge so the rungs open onto the street.
    w = Vector((-.034, 0, .037))
    for d in (0, 2):
        m.rod(a+w*d, b+w*d, .013, None, 'woodL', 6)
    for i in range(5):
        q = a.lerp(b, (i+.5)/5)
        m.rod(q, q+w*2, .0115, None, 'woodD', 6)
    m.box(h.x - .02, h.y - .05, h.z - .075, h.x + .02, h.y + .05, h.z - .02, 'woodD'); m.rod((h.x, h.y - .045, h.z), (h.x, h.y + .045, h.z), .006, None, 'wood', 4)
def watchmanB(m, p): # the older one: a cap of leather, a pole with a hook to pull a burning roof down, and a rope over his shoulder
    B = person(m, p, arms='tool', tunic='wine', skin='skinD', hair='hairG', beard=True, mantle='oliveB', head='browncap', belt='leather', hem='white'); h = B['right']
    m.rod((h.x, h.y, .015), (h.x, h.y, .6), .0125, None, 'woodL', 7); m.rod((h.x, h.y, .58), (h.x, h.y, .655), .017, .006, 'steel', 6); m.rod((h.x, h.y, .612), (h.x + .05, h.y - .016, .622), .0115, .01, 'steel', 6); m.rod((h.x + .05, h.y - .016, .622), (h.x + .052, h.y - .017, .575), .01, .004, 'steel', 6)
    ring = [Vector((-.052 + .078 * math.cos(q * math.pi / 5), -.052, .3 + .058 * math.sin(q * math.pi / 5))) for q in range(10)]
    for w in (0, .016): [m.rod(a + Vector((w, .012 * w / .016, -w)), b + Vector((w, .012 * w / .016, -w)), .0095, None, 'rope', 5) for a, b in zip(ring, ring[1:] + ring[:1])]
def watchman(m, p): # a spear and a bucket: he looks for fire too
    B = person(m, p, arms='tool', tunic='wine', mantle='iron', head='helmet', belt='leather', hem='white')
    h = B['right']
    m.rod((h.x, h.y, .015), (h.x, h.y, .538), .013, None, 'woodD', 7)
    m.rod((h.x, h.y, .515), (h.x, h.y, .553), .014, .03, 'iron', 7)
    m.rod((h.x, h.y, .553), (h.x, h.y, .636), .03, .003, 'steel', 7)
    h = B['left']; m.turn(h.x, h.y, h.z - .1, [(.024, 0), (.036, .07), (.028, .07)], 'woodD', 8); [m.rod((h.x, h.y + d, h.z - .03), (h.x, h.y, h.z), .004, None, 'rope', 4) for d in (-.03, .03)]
def strap(m, grip, load):
    """A rope from the load on the back, over the shoulder, to the hand before the chest."""
    over = Vector((.066, -.01, .372)) + grip['shift']
    m.rod(grip['right'], over, .009, None, 'rope', 5); m.rod(over, Vector(load) + grip['shift'], .009, None, 'rope', 5)
def mover(m, p):
    grip = person(m, p, arms='strap', load=(.43, 1.15), tunic='green', hair='hairR', belt='leather', hem='ochre')
    h = grip['left']
    strap(m, grip, (.062, .08, .415))
    m.at(*grip['shift'])
    firm(m, .4, lambda q: (q.ball(.02, .1, .345, .082, 'sack', 1.0, 10), q.rod((-.07, .1, .425), (.1, .1, .425), .03, None, 'wine', 8), q.box(-.07, .07, .2, .09, .14, .27, 'blue')))
    m.at()
    tool(m, (h.x, h.y - .05, .01), (h.x, h.y, h.z + .16), .0095, 'wood')
def farmer(m, p, **look):
    clothes = dict(tunic='blue', skin='skin', beard=True, head='hat', belt='yellow', hem='yellow')
    lean = {'farmerB': .16, 'farmerC': .41}.get(getattr(m, 'actor', None), .298)
    hand = person(m, p, arms='tool', load=(lean, .85), **{**clothes, **look})['right']
    sickle(m, hand, 1.17+.28*math.sin(math.tau*p), 1.38)
def sack(m, p, **look): # a full sack on the back; the neck of the sack lies on the shoulder
    grip = person(m, p, **{**dict(arms='right', load=(.44, 1.17), tunic='ochre', hair='hairR', belt='leather'), **look})
    m.at(*grip['shift'])
    firm(m, .42, lambda q: (q.ball(.01, .112, .275, .094, 'sack', 1.08, 11), q.ball(.03, .105, .36, .08, 'sack', .95, 10), q.rod((.055, .07, .42), (.062, .03, .452), .03, .02, 'sack', 7), q.rod((.062, .026, .455), (.066, .0, .475), .018, .032, 'sack', 7)))
    m.at()

def back_basket(m, fill): firm(m, .33, lambda q: (q.turn(0, .098, .165, [(.046, 0), (.072, .15), (.06, .15)], 'cane', 10), q.dome(0, .098, .305, .062, fill, .9, 9)))
def digger(m, p):
    grip = person(m, p, arms='tool', load=(.37, 1), tunic='green', skin='skinD', belt='woodD', hem='yellow', head='cap')
    h = grip['right']
    back_basket(m.at(*grip['shift']), 'bankL')
    m.at()
    # The blade goes up behind the hand, clear of the face.
    spade(m, h + Vector((-.012,-.052,-.122)), h + Vector((.045,.052,.143)))

def woodman(m, p):
    grip = person(m, p, arms='timber', load=(.38, 1.16), tunic='leafB', belt='leather', hem='ochre', beard=True)
    # The shoulder carries the butt. A raised fore-end clears the brow in
    # the reverse view. The hand wraps around the outside of the trunk.
    hand = grip['right']
    centre = hand + Vector((-.033,.071,.011))
    axis = Vector((0,1,-.132))
    a, b = centre-axis*.257, centre+axis*.276
    m.rod(centre-Vector((.063,0,.059)), centre-Vector((.004,0,.041)), .032, .027, 'leather', 8)
    def trunk(q):
        q.rod(a,b,.042,.049,'bark',10)
        for end, d in ((a,-1),(b,1)):
            q.rod(end-axis*(.004*d), end+axis*(.01*d), .036, None, 'cut', 10)
    firm(m, centre.z, trunk)
    # Show the heel of the hand underneath, the fingers curled over it.
    palm = hand + Vector((-.04,0,-.021))
    m.rod(palm, hand, .021, .019, 'skin', 7)
    m.rod(palm, hand+Vector((-.075,0,.009)), .018, .013, 'skin', 7)
    m.rod(hand, hand+Vector((.014,0,.048)), .021, .017, 'skin', 7)
    m.rod(hand+Vector((.014,0,.048)), hand+Vector((-.016,0,.067)), .017, .014, 'skin', 7)
    h = grip['left']
    axe(m, h+Vector((.011,.052,.086)), h+Vector((-.025,-.087,-.117)))

def baker(m, p): # a board with loaves, a white cap
    z = person(m, p, arms='front', load=(.18, .64), tunic='yellow', belt='white', head='white', apron='white', hem='white')['left'].z + .012; m.box(-.13, -.215, z, .13, -.09, z + .012, 'woodL'); [m.ball(-.085 + (i % 3) * .085, -.182 + (i // 3) * .06, z + .03, .036, 'bread', .7, 8) for i in range(6)]
def bakerB(m, p): # she carries flat loaves in a round basket, before her
    z = person(m, p, arms='front', load=(.18, .64), tunic='sack', skin='skinD', long=True, belt='white', head='scarfW', apron='white', hem='wine')['left'].z + .004; x, y = 0, -.155
    m.turn(x, y, z, [(.075, 0), (.118, .036), (.105, .036)], 'cane', 13); m.turn(x, y, z, [(.112, .027), (.122, .037), (.109, .043)], 'straw2', 13)
    for i in range(7): a, q = i * math.tau / 6, .066 * (i < 6); m.ball(x + q * math.cos(a), y + q * math.sin(a), z + (.048 if i < 6 else .072), .037, 'bread', .6, 8)
def mason(m, p): # a cut stone on the shoulder, a hammer in the hand, a leather apron
    B = person(m, p, arms='stone', load=(.34, 1.13), tunic='blue', belt='woodD', apron='leather', head='cap')
    h = B['left']
    firm(m, h.z-.016, lambda q: q.box(h.x-.08,h.y-.059,h.z-.016,h.x+.027,h.y+.102,h.z+.076,'rock'))
    mallet(m, B['right'])

# ---- the same people in other clothes ----
DRIVERS = {'A': dict(tunic='yellow', head='plainhat', skin='skinL', hem='ochre'), 'B': dict(tunic='blue', skin='skinD', head='cap', hem='cream', belt='leather'), 'C': dict(tunic='sack', mantle='leafB', hair='hairG', beard=True), 'D': dict(tunic='green', hair='hairR', head='plainhat', belt='leather', hem='yellow'),
           'E': dict(tunic='iron', long=True, head='scarfW', skin='skinL', hair='hairG', apron='cream2', hem='cream2'), 'F': dict(tunic='white', long=True, skin='skinD', belt='red', hem='red'),
           'G': dict(tunic='oliveB', hair='hairG', beard=True, belt='leather', apron='leather', hem='ochre'), 'H': dict(tunic='cream2', skin='skinD', hair='hair', belt='wine', hem='wine')}
for letter, look in DRIVERS.items(): look['actor'] = 'driver' + letter
DONKEYS = {'A': dict(), 'B': dict(skin='bark', light='sack', blanket='oliveB')}
OTHERS = {'foodmanB': (foodman, dict(tunic='blue', skin='skinD', beard=True, belt='cream', hem='cream')), 'foodwoman': (foodman, dict(tunic='leafB', long=True, belt='cream', hem='cream')),
          'potmanB': (potman, dict(tunic='ochre', skin='skinD', beard=True, head=None, hem='wine', belt='leather')), 'potwoman': (potman, dict(tunic='yellow', long=True, head=None, hem='wine', belt='wine')),
          'farmerB': (farmer, dict(tunic='ochre', skin='skinL', hair='hairR', beard=False, head='shortbrim', belt='leather', hem='wine')), 'farmerC': (farmer, dict(tunic='leafB', skin='skinD', hair='hair', beard=False, head='widebrim', hem='cream', belt='cream')), 'sackB': (sack, dict(tunic='red', beard=True, head='hat', hem='cream')), 'sackC': (sack, dict(tunic='blue', skin='skinD', head='widebrim', hair='hair', hem='cream'))}

# ---- a load changes hands: at a shop, a store or a workshop. README.md says who stands where ----
GOODS = ('grain', 'bread', 'beans', 'pork', 'fish', 'clay', 'wood', 'pottery', 'wool', 'cloth', 'vegetables', 'wine', 'oil', 'barley', 'beer', 'silver', 'brick', 'bronze', *WARES)
TAKERS = {'A': dict(tunic='leafB', long=True, belt='cream', hem='cream', head='bun', apron='cream2'), 'B': dict(tunic='white', skin='skinD', belt='red', hem='red', apron='sack'), 'C': dict(tunic='red', hair='hairR', belt='leather', hem='cream', head='cap')}
GRIP = .062 # half the way between the two hands
HOLDS = ((-.17, .17), (-.2, .275), (-.115, .262)) # where the piece is, before him and above the ground: in the cart, held out, at his chest
# Three more, so that two stores beside each other have other people.
TAKERS |= {'D': dict(tunic='slate', skin='skinL', beard=True, belt='leather', hem='cream', apron='leather'), 'E': dict(tunic='ochre', long=True, hair='hairG', head='scarfW', belt='wine', hem='wine', apron='sack'), 'F': dict(tunic='cream2', long=True, skin='skinD', belt='blue', hem='blue')}
def hand_pose(i, gives):
    """Three calm poses. Who gives: over the bed of the cart, held out, empty. Who takes: open hands, both hands on it, at his chest."""
    where = ((0, 1, None) if gives else (None, 1, 2))[i]
    feet = ((-.072, -.047, 0), (.072, .043, 0))
    if where is None:
        hands = [(-.08, -.045, .2), (.08, -.045, .2)] if gives else [(-.07, -.13, .235), (.07, -.13, .235)]
        return dict(hip=(.017, .015, .18), lean=.11, nod=.05, feet=feet, hands=hands, flare=.02)
    y, z = HOLDS[where]
    hip = ((-.019, .008, .151), (-.01, .005, .164), (.018, .021, .16))[where]
    return dict(hip=hip, lean=(.69, .34, -.095)[where], nod=(.5, .1, .12)[where],
                feet=feet, hands=[(-GRIP, y+.012, z), (GRIP, y+.012, z)], flare=.02)

def hands(m, p, gives, look): body(m, hand_pose(round(p * 3) % 3, gives), **look)
def piece(m, p, what):
    """Only the piece. Who holds it cuts his shape out of it, so the game can lay it on anybody in the same pose."""
    i = round(p * 3) % 3; hands(m, (0, 1, 2)[i] / 3, i < 2, dict(tunic='sack')); m.cover(); y, z = HOLDS[i]; z -= .03
    def thing(q):
        if what == 'wood': q.rod((-.17, y, z + .03), (.17, y, z + .035), .036, .034, 'bark', 9); [q.rod((x, y, z + .03), (x * 1.02, y, z + .03), .029, None, 'cut', 9) for x in (-.17, .17)]; return
        if what == 'cloth': q.rod((-.095, y, z + .03), (.095, y, z + .03), .036, None, 'wine', 10); [q.rod((x, y, z + .03), (x * 1.02, y, z + .03), .024, None, 'cream2', 9) for x in (-.095, .095)]; return
        if what == 'clay': q.basket(0, y, z - .02, 1.05); q.dome(0, y, z + .06, .062, 'bankL', .7, 9); return
        if what in PACKED: import packed; k, down = packed.HELD[what]; packed.thing(q, what, 0, y, z - down + .02, k); return
        if what in WARES: import wares; k, down = wares.HELD[what]; wares.thing(q, what, 0, y, z - down + .02, k); return
        k, down = {'pottery': (1.15, .055), 'grain': (.95, .05), 'barley': (.95, .05), 'beer': (.9, .05), 'bread': (.95, .03), 'beans': (.92, .03), 'fish': (.92, .03), 'vegetables': (.92, .03), 'pork': (1.0, .02), 'wool': (.95, .03), 'wine': (1.05, .07), 'oil': (1.0, .05), 'silver': (.92, .03), 'brick': (.95, .03), 'bronze': (.95, .03)}[what]; good(q, what, 0, y, z - down + .02, k)
    firm(m, HOLDS[i][1], thing)
def half(m, p, what): # the cart when half of the load is gone. What stays lies in front, near the donkey: they take from the open end
    cart(m, p, None)
    if what in PACKED: import packed; packed.cart(m, what, True); return
    if what == 'beer': [good(m, what, x, y, .19, 1, i) for i, (x, y) in enumerate(((-.075, .19), (.075, .19), (-.07, .38)))]
    if what == 'silver': m.box(-.155, .1, .19, .155, .6, .2, 'straw'); good(m, what, 0, .25, .198)
    if what in WARES: import wares; wares.cart(m, what, True)
    if what == 'grain': [good(m, what, x, y, .19, 1.05) for x, y in ((-.08, .18), (.08, .18), (0, .33))]
    if what in ('bread', 'beans', 'fish', 'vegetables'): [good(m, what, x, y, .19, 1.02, i) for i, (x, y) in enumerate(((-.08, .18), (.08, .18), (-.05, .35)))]
    if what == 'pork': [good(m, 'pork', -.07 + (i % 2) * .14, .17 + (i // 2) * .12, .19, 1.05, i) for i in range(4)]; good(m, 'pork', 0, .24, .275, 1.05, 3)
    if what == 'cloth': [good(m, 'cloth', -.075 + (i % 2) * .15, .17 + (i // 2) * .125, .19, 1, i * 5) for i in range(4)]; good(m, 'cloth', -.075, .17, .245, 1, 3)
    if what in ('brick', 'bronze'): import bricks; bricks.half(m, what)
    if what == 'clay': [m.dome(x, y, .19, r, c, 1.1, 9) for x, y, r, c in ((-.05, .22, .11, 'bank'), (.07, .27, .1, 'bankL'))]
    if what == 'wood':
        for x, e in ((-.11, 0), (-.02, .02), (.07, .04)): m.rod((x, .04 + e, .235), (x, .72 + e, .235), .045, None, 'bark', 9); m.rod((x, .035 + e, .235), (x, .04 + e, .235), .038, None, 'cut', 9); m.rod((x, .72 + e, .235), (x, .726 + e, .235), .038, None, 'cut', 9)

# ---- a small load goes with a man and not with a cart: the drivers themselves, so the same man stands at the door (give, take) ----
CARRIES = {'grain': 'B', 'barley': 'B', 'beer': 'A', 'bread': 'B', 'pork': 'B', 'wood': 'B', 'fish': 'A', 'clay': 'A', 'pottery': 'A', 'beans': 'C', 'wool': 'C', 'cloth': 'C', 'wine': 'A', 'oil': 'C', 'silver': 'C', 'brick': 'A', 'bronze': 'B', 'iron': 'A', 'salt': 'B', 'sauce': 'A', 'shellfish': 'A', 'hides': 'B', 'cheese': 'A'} # A has a wide hat, so nothing lies on his shoulder
def yoke(m, p, hang, out=.2):
    """A pole over both shoulders, and something on ropes at each end. The two swing against each other, a little."""
    z = .352; tool(m, (-out - .02, .012, z), (out + .02, .012, z), .0115)
    for x in (-out, out):
        y = .012 + math.sin(p * 2 * math.pi) * (.008 if x > 0 else -.008)
        for a, b in ((-.05, 0), (.05, 0), (0, .05), (0, -.05)): m.rod((x, .012, z), (x + a, y + b, .215), .0035, None, 'rope', 4)
        firm(m, .235, lambda q: hang(q, x, y))
def carrier(m, p, who, what=None):
    look = DRIVERS[who]; up = walk(p, DRESS if look.get('long') else CALM)['hip'][2] - .19
    if what is None: person(m, p, **look); return
    if what == 'silver': import clerks; clerks.silver_porter(m, p, **look); return
    if what in WARES: import wares; wares.carrier(m, p, what, **look); return
    if what in ('fish', 'clay', 'pottery', 'pork', 'wine', 'oil', 'beer', 'brick'): # his hands lie on the pole
        grip = person(m, p, arms='yoke', load=(.32, 1), **look)
        def hang(m, x, y):
            if what == 'pottery': m.jar(x, y, .145, 1.35, 'samian'); return
            if what == 'brick': import bricks; bricks.hung(m, x, y); return
            if what in ('wine', 'oil', 'beer'): good(m, what, x, y, .1 if what == 'wine' else .115, .9 if what == 'beer' else 1.1); return
            if what == 'pork': # two hams on each rope, with the shank up
                for d, h in ((-.035, .0), (.035, .02)): m.rod((x, y + d, .235 + h), (x, y + d * 1.15, .15 + h), .018, .046, 'ham', 9); m.ball(x, y + d * 1.15, .148 + h, .046, 'ham', .9, 9); m.ball(x, y + d * 1.2, .128 + h, .036, 'fat', .6, 8); m.rod((x, y + d, .23 + h), (x, y + d * .6, .275 + h), .009, None, 'fat', 5)
                return
            m.basket(x, y, .15, 1.15)
            if what == 'fish': fishes(m, x, y, .248, 1, 6)
            else: m.dome(x, y, .225, .066, 'bankL' if x > 0 else 'bank', .75, 9)
        import packed
        yoke(m.at(*grip['shift']), p, (lambda q, x, y: packed.hang(q, what, x, y)) if what in PACKED else hang)
        m.at()
        return
    heavy = what in ('grain', 'wood', 'wool')
    arms = 'right' if what in ('grain', 'wool') else 'bundle'
    grip = person(m, p, arms=arms, load=(.436, 1.15) if heavy else (.276, .77), **look)
    m.at(*grip['shift'])
    z = .33 + up if what in ('bread', 'beans', 'barley') else .318 + up
    def bundle(q):
        if what in PACKED: import packed; packed.on_back(q, what, up); return
        if what == 'grain': # the neck of the sack lies on his shoulder
            # Follow the sack's rise. The same dyer's mark goes on the cart goods.
            tie, cloth = 'wine', 'sack'
            q.ball(.01, .112, .275 + up, .094, cloth, 1.08, 11)
            q.ball(.03, .105, .36 + up, .08, cloth, .95, 10)
            q.turn(.013, .112, .275 + up, [(.096, -.012), (.095, .014)], tie, 11)
            q.rod((.055,.07,.42+up), (.062,.03,.452+up), .03, .02, cloth, 7)
            q.rod((.062,.026,.455+up), (.066,0,.475+up), .018, .032, cloth, 7)
            q.rod((.057,.042,.442+up), (.063,.02,.462+up), .026, .024, tie, 8)
        if what in ('bread', 'beans'): # a flat basket on his shoulder
            x, y = .13, .016; q.turn(x, y, z, [(.052, 0), (.084, .06), (.072, .06)], 'cane', 12)
            q.turn(x, y, z, [(.075, .039), (.086, .055), (.085, .062)], 'straw', 12)
            if what == 'bread': [q.ball(x + .038 * math.cos(g), y + .038 * math.sin(g), z + .072, .034, 'bread', .75, 8) for g in (.3, 1.9, 3.5, 5.0)]; q.ball(x, y, z + .1, .032, 'bread', .75, 8)
            else: q.dome(x, y, z + .045, .072, 'beans', .72, 11); [q.rod((x + .035 * math.cos(g) - .018, y + .035 * math.sin(g), z + .094), (x + .035 * math.cos(g) + .018, y + .035 * math.sin(g) + .012, z + .098), .008, .005, 'beansL', 5) for g in (0, 1.3, 2.6, 3.9, 5.2)]
        if what == 'wood': # three thin logs with a rope round them
            for x, h, e in ((.112, .032, 0), (.17, .036, .02), (.14, .082, -.015)): q.rod((x, -.2 + e, z + h), (x, .2 + e, z + h + .012), .031, .029, 'bark', 9); [q.rod((x, d * .2 + e + d * .001, z + h + .006 + d * .006), (x, d * .205 + e, z + h + .006 + d * .006), .025, None, 'cut', 9) for d in (-1, 1)]
            for y in (-.1, .12): q.rod((.078, y, z + .05), (.14, y, z + .118), .006, None, 'rope', 4); q.rod((.14, y, z + .118), (.203, y, z + .05), .006, None, 'rope', 4)
        if what == 'bronze': import bricks; bricks.shouldered(q, z)
        if what == 'cloth': # three rolls
            for x, h, c, e in ((.11, .026, 'cream2', 0), (.17, .026, 'wine', .012), (.138, .072, 'blue', -.01)): q.rod((x, -.135 + e, z + h), (x, .135 + e, z + h + .008), .031, None, c, 10); [q.rod((x, d * .135 + e, z + h + .004 + d * .004), (x, d * .139 + e, z + h + .004 + d * .004), .02, None, 'trim', 8) for d in (-1, 1)]
    firm(m, z if arms == 'bundle' else .42 + up, bundle)
    m.at()

LOADS = ('empty', *GOODS)
FIGURES = {
    **{n + ('_jar' if jar else ''): (lambda m, p, n=n, jar=jar: citizen(m, n, p, jar)) for jar in (False, True) for n in CITIZENS},
    **{f'driver{n}': (lambda m, p, look=look: driver(m, p, **look)) for n, look in DRIVERS.items()}, **{f'donkey{n}': (lambda m, p, look=look: donkey(m, p, **look)) for n, look in DONKEYS.items()},
    **{n: (lambda m, p, draw=draw, look=look: draw(m, p, **look)) for n, (draw, look) in OTHERS.items()},
    **{f'cart_{g}': (lambda m, p, g=g: cart(m, p, g)) for g in LOADS}, 'merchant': merchant,
    'foodman': foodman, 'potman': potman, 'builder': builder, 'watchman': watchman, 'mover': mover, 'farmer': farmer, 'sack': sack, 'digger': digger, 'woodman': woodman, 'baker': baker, 'mason': mason,
    **{f'give{n}': (lambda m, p, look=look: hands(m, p, True, look)) for n, look in DRIVERS.items()}, **{f'take{n}': (lambda m, p, look=look: hands(m, p, False, look)) for n, look in TAKERS.items()},
    **{f'piece_{g}': (lambda m, p, g=g: piece(m, p, g)) for g in GOODS}, **{f'cartless_{g}': (lambda m, p, g=g: half(m, p, g)) for g in GOODS},
    **{f'carrier{n}': (lambda m, p, n=n: carrier(m, p, n)) for n in 'ABCEFGH'}, **{f'carrier_{g}': (lambda m, p, g=g, n=n: carrier(m, p, n, g)) for g, n in CARRIES.items()},
    **{f'carrier_{g}_{SECOND[g]}': (lambda m, p, g=g: carrier(m, p, SECOND[g], g)) for g in CARRIES}, 'watchmanB': watchmanB, 'bakerB': bakerB, 'builderB': builderB,
    'matron': matron, 'matron_stand': matron_stand, 'nurse': nurse, 'nurse_stand': nurse_stand,
}
FRAMES = {'matron_stand': 4, 'nurse_stand': 4, **{f'give{n}': 3 for n in DRIVERS}, **{f'take{n}': 3 for n in TAKERS}, **{f'piece_{g}': 3 for g in GOODS}} # all others have 8 pictures of a walk

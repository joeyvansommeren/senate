# Large pictures -> small pixel sprites with one palette. Use: python3 art/reduce.py RENDERS OUT
import sys, os, glob, json, re, base64, zlib, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import water_lines
RAMPS = {
 'tile':   '40241e 5c3229 784535 925843 aa6e54 be8668 d09f81 e2bb9e', 'plaster': '5e4f42 7f6b57 a08a6f bda687 d3bf9c e4d4b2 f1e6cb fbf5e4', 'ochre': '6b4a26 8c6330 ad7f3e c99a50 ddb569 ecd08e',
 'red':    '4a2020 692e29 873d33 a25244 ba6c5a', 'rose': '7c4a40 9c6352 b87f69 d09a80', 'stone': '3b3936 55524c 6f6b62 89847a a39d90 bcb5a5 d3ccba e6e0cf', 'cool': '3a4048 525b66 6f7985 8f99a2 b0b8bc',
 'wood':   '2a1d17 40291e 5a3c29 745037 8f6747 aa8158 c49d70', 'earth': '7a6547 927a56 a98f67 bfa57a d2ba8f', 'leaf': '1f2f22 2d4229 3d5530 4e6938 637f42 7c9550 99ab63 b9c17f',
 'olive':  '4c5840 667353 7f8c67 9aa580 b8bf9b', 'grass': '6f7a49 7b8650 868f57 929a60 a2a76d', 'water': '27485a 346072 447b8b 5f97a2 84b3b6 b3d3cf e0eeea', 'cloth': '2f4a63 446a89 6a8fa8 9bb6c2',
 'skin':   '6e432f 8f5c40 b07a56 cc976f e2b58d', 'gold': 'b98a2c d9ab43 efcb6b fbe6a0', 'fire': 'd9632a f08e34'}
# ---- art-land: soil, ripe wheat, the clay bank ----
RAMPS |= {'soil': '4a3728 604732 78593f 8d6d4e', 'wheat': '8f7038 ae8b49 c9a85f dcc07a ecd9a0', 'bank': '815c48 9f7457 b98d6a cfaa84'}
# ---- marble: white, with a shade near the grey of the mountains. New colours go to the end, so that the numbers of the others stay ----
RAMPS |= {'marble': '918f8a adaba5 c6c4bc dad8cf'}
PAL = np.array([[int(h[i:i+2], 16) for i in (0, 2, 4)] for r in RAMPS.values() for h in r.split()], float)
# Original ramps stay available for models waiting for their detail pass.
# The shared table also holds clear, soft shadows, rock colours and grapes.
with open(os.path.join(os.path.dirname(__file__), 'detail_palette256.json')) as file:
    COLOURS = json.load(file)
assert len(COLOURS) == len(set(map(tuple, COLOURS))) == 256
assert np.array_equal(np.array(COLOURS)[1:1+len(PAL), :3], PAL)
def lab(c):
    c = c / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); l = np.cbrt(c @ np.array([[.4122, .2119, .0883], [.5363, .6807, .2817], [.0514, .1074, .6300]])); return l @ np.array([[.2105, 1.9780, .0259], [.7936, -2.4286, .7828], [-.0041, .4506, -.8087]])
# The dark skins of grapes. Only the pictures of the vines know them, so that no other picture changes when it is drawn again.
GRAPES = np.array([[53, 35, 57], [83, 55, 94], [134, 101, 144]], float)
WITH_GRAPES = re.compile(r'^(P?(wine|vintager|gleaner|grapebearer|oil|olivebearer|piece_(wine|oil))|food_jars|home4_lamp|(store|pile)_(wine|oil)|P(cart|cartless|carrier)_(wine|oil))')
LP = lab(PAL) * [1, 1.35, 1.35]
def snap(rgb, PAL=PAL, LP=LP):
    s = rgb.shape; q = lab(rgb.reshape(-1, 3)) * [1, 1.35, 1.35]; o = np.empty(len(q), int)
    for i in range(0, len(q), 20000): o[i:i+20000] = ((q[i:i+20000, None] - LP[None]) ** 2).sum(2).argmin(1)
    return PAL[o].reshape(s)
def shrink(im, k):
    a = np.asarray(im.convert('RGBA'), float); H, W = a.shape[0] // k, a.shape[1] // k; al = a[..., 3:] / 255; pm = np.concatenate([a[..., :3] * al, al], 2).reshape(H, k, W, k, 4).mean((1, 3)); A = pm[..., 3]; return pm[..., :3] / np.maximum(A, 1e-6)[..., None], A
def blur(rgb, on):
    n = np.zeros_like(rgb); w = np.zeros(on.shape); P = np.pad(rgb * on[..., None], ((1, 1), (1, 1), (0, 0))); M = np.pad(on.astype(float), 1)
    for y in range(3):
        for x in range(3): H, W = on.shape; n += P[y:y+H, x:x+W]; w += M[y:y+H, x:x+W]
    return n / np.maximum(w, 1)[..., None]
# People and animals inside a building. What walls leave of them is cut out by render.py.
INSIDE = re.compile(r'_(work|sheep|pig)_|^benchsit_|^Ppiece_')
def whole(on, least=7):
    """Drops the crumbs that a wall leaves of somebody behind it: a few pixels tell nobody anything."""
    left = on.copy(); keep = np.zeros_like(on)
    for y, x in zip(*np.where(on)):
        if not left[y, x]: continue
        left[y, x] = False; piece = [(y, x)]
        for a, b in piece:
            for c in range(max(0, a - 1), min(on.shape[0], a + 2)):
                for d in range(max(0, b - 1), min(on.shape[1], b + 2)):
                    if left[c, d]: left[c, d] = False; piece.append((c, d))
        if len(piece) >= least: keep[tuple(zip(*piece))] = True
    return keep
# Index of the lit cheek in the existing five-step skin ramp. Only a
# visible facial surface gets this treatment, never hands, legs or hair.
CHEEK = {'skinD': 2, 'skin': 3, 'skinL': 4}
SKIN = [tuple(bytes.fromhex(c)) for c in RAMPS['skin'].split() + [RAMPS['plaster'].split()[-3]]]

# Reflected sky on the far cheek and warm sun on the bridge. The
# original middle tone still owns at least three fifths of each face.
COOL = {tone: tuple(COLOURS[i][:3]) for tone, i in zip(CHEEK, (152, 154, 156))}
WARM = {tone: tuple(COLOURS[i][:3]) for tone, i in zip(CHEEK, (200, 247, 14))}

def face_notes(image):
    note = image.info.get('Note', '')
    if not note.startswith('faces:'): return []
    data = note[6:]
    return json.loads(data if data.startswith('[') else zlib.decompress(base64.b64decode(data)))

def finish_face(out, skin, cells, tip, eye):
    cells = {(x, y) for x, y in cells if out[y, x, 3]}
    if not cells: return
    light = CHEEK[skin]
    def distance(point, cell):
        return sum((a - b - .5) ** 2 for a, b in zip(point, cell))
    # Keep the eye between two lit pixels. Under a brim there may only be
    # room for the cheek. The nose catches light at the face's outer edge.
    side = -1 if tip[0] < eye[0] else 1
    edge = [(x, y) for x, y in cells if (x + side, y) not in cells]
    middle = [(x, y) for x, y in cells if (x-1, y) in cells and (x+1, y) in cells]
    nose = min(edge, key=lambda p: distance(tip, p))
    pupil = min(middle, key=lambda p: distance(eye, p), default=None)
    # Keep at least three fifths in the person's own light tone, even
    # without counting the nose highlight as lit skin.
    for x, y in cells: out[y, x, :3] = SKIN[light]
    accents = len(cells) * 2 // 5
    if accents and distance(tip, nose) < 3:
        out[nose[1], nose[0], :3] = WARM[skin]
        accents -= 1
    if pupil and len(cells) >= 6 and distance(eye, pupil) < 1.5:
        out[pupil[1], pupil[0], :3] = SKIN[light-2]
        accents -= 1
    # Turn the cheek one step darker towards the ear, clear of the eye.
    rim = [(x, y) for x, y in cells if (x-side, y) not in cells and
           (x+side, y) in cells and (x+2*side, y) in cells and (x+side, y) != pupil]
    for x, y in sorted(rim, key=lambda p: (-p[1], p[0]))[:accents]:
        out[y, x, :3] = COOL[skin]

# The light lines that sprite() took out of a raw picture. They go back on top of the finished one: see water_lines.py.
LINES = {}
def sprite(path, *, sharpen=.55, finish_colour=None, edge=.74):
    image = Image.open(path)
    stem = os.path.splitext(os.path.basename(path))[0]
    lines = None
    if water_lines.asks(stem):
        image, lines = water_lines.take(image, 6 if stem[0] == 'P' else 4)
    inside = bool(INSIDE.search(os.path.basename(path))); big = 6 if os.path.basename(path)[0] == 'P' else 4; rgb, A = shrink(image, big); on = A > (.42 if big == 6 else .5)
    if inside: on = whole(on)
    rgb = np.clip(rgb + (rgb - blur(rgb, on)) * sharpen, 0, 255); g = rgb.mean(2, keepdims=True); rgb = np.clip(g + (rgb - g) * .97, 0, 255)
    figure = big == 6 and finish_colour is None and not os.path.basename(path).startswith('Poxload_great_')
    if figure:
        # Keep the lit edge of the head and shoulders. The shaded side
        # and the feet need a firmer contour against grass and paving.
        from detail_finish import PALETTE, closest
        M = np.pad(on, 1)
        top, bottom, left, right = M[:-2,1:-1], M[2:,1:-1], M[1:-1,:-2], M[1:-1,2:]
        border = on & ~(top & bottom & left & right)
        level = np.where(~bottom | ~right, .53, np.where(~top, .81, .61))
        rgb = rgb.mean(2, keepdims=True) + (rgb-rgb.mean(2, keepdims=True))*1.13
        rgb = np.clip((rgb-112)*1.065 + 114, 0, 255)
        rgb[border] *= level[border, None]
        finish_colour = lambda pixels: PALETTE[closest(lab(pixels), 1.34), :3]
    elif big == 6 or inside: # people get a thin darker edge, so that they stand out from the street
        M = np.pad(on, 1); inner = M[:-2, 1:-1] & M[2:, 1:-1] & M[1:-1, :-2] & M[1:-1, 2:]; rgb = np.where((on & ~inner)[..., None], rgb * edge, rgb)
    # Most of a figure or a cutout is clear. Those pixels never need a palette search.
    out = np.zeros((*on.shape, 4), np.uint8)
    more = (np.vstack((PAL, GRAPES)),) if WITH_GRAPES.match(os.path.basename(path)) else ()
    if finish_colour:
        out[on, :3] = finish_colour(rgb[on])
    else:
        out[on, :3] = snap(rgb[on], *more, *(lab(p) * [1, 1.35, 1.35] for p in more))
    out[on, 3] = 255
    for face in face_notes(image): finish_face(out, *face)
    if lines is not None: LINES[path] = lines
    return out


def finish_surfaces(image, field, strength=1.0):
    """Apply a projected surface finish after reduction, within the existing palette.

    Only explicitly classified, fully opaque pixels participate. Keep each
    material in sun and in shade within 3% of its incoming mean light.
    """
    from surface_grain import ramps, tooling, balance, strokes
    if field is None or not strength:
        return image
    kind, relief, sun = (field[key] for key in ('kind', 'relief', 'sun'))
    on = (kind != 0) & (image[..., 3] == 255)
    if not on.any():
        return image
    values, table, codes, ids, close = ramps(tuple(map(tuple, COLOURS)), lab)
    rgb = image[on, :3]
    index = np.searchsorted(codes, rgb @ [65536, 256, 1])
    if np.any(index == len(ids)):
        raise ValueError('Surface finishing needs indexed colours')
    before = ids[index]
    palette = np.asarray(COLOURS, np.uint8)
    if not np.array_equal(palette[before, :3], rgb):
        raise ValueError('Surface finishing needs indexed colours')
    material = field['material']
    delta = tooling(image, on, kind, material, relief, strength)
    adjusted = balance(material, on, sun, before, values, table, delta)
    result = strokes(on, material, sun, before, adjusted, values, close)
    out = image.copy()
    out[on] = palette[result]
    return out


def shadow(path):
    a = np.asarray(Image.open(path).convert('RGBA'), float)[..., 3] / 255; P = np.pad(a, 1, mode='edge'); a = np.median([P[y:y+a.shape[0], x:x+a.shape[1]] for y in range(3) for x in range(3)], 0); lv = np.select([a > .34, a > .17], [92, 40], 0); out = np.zeros((*a.shape, 4), np.uint8); out[..., 0], out[..., 1], out[..., 2] = 38, 30, 44; out[..., 3] = lv; out[lv == 0] = 0; return out
# The shade of a thin shaft breaks into loose specks. These figures ask for one whole shade: soldiers.py, horses.py, war_things.py, warships.py.
WHOLE_SHADE = re.compile(r'^P(shield_)?(levy[BC]?|roadman[BC]?|valleyman|slinger|peltast|archer|spearman|soldier[BC]?|veteran|officer|signman|scout|carry|camp[a-z]+[A-C]?'
                         r'|horse[BC]?|riderhorse|farmhorseB?|rider|roadriderB?|roadslingerB?|breeder|mare|ballista|onager|ram|trireme|liburna|guardboat|raidboat)(_[a-z]+)?(_\d+){3}_o$')
def without_specks(a, least=26):
    """Take away every piece of shade that is smaller than `least` pixels, corners included."""
    on = a[..., 3] > 0; seen = ~on
    for y, x in zip(*np.where(on)):
        if seen[y, x]: continue
        seen[y, x] = True; piece = [(y, x)]
        for p, q in piece:
            for v in range(max(0, p - 1), min(a.shape[0], p + 2)):
                for u in range(max(0, q - 1), min(a.shape[1], q + 2)):
                    if not seen[v, u]: seen[v, u] = True; piece.append((v, u))
        if len(piece) < least: a[tuple(zip(*piece))] = 0
    return a
def crop(a): # the picture, and where its middle point lies inside it
    ys, xs = np.where(a[..., 3] > 0)
    if not len(ys): return a[:1, :1], 0, 0
    return a[ys.min():ys.max()+1, xs.min():xs.max()+1], int(xs.min()), int(ys.min())
if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); fs = sorted(glob.glob(src + '/*.png'))
    from pathlib import Path
    from surface_map import selected

    def target(f): return os.path.join(out, os.path.basename(f))
    def surface_file(f):
        return Path(src) / 'surface' / (Path(f).stem + '.npz')

    if '--changed' in sys.argv[3:]:
        # A change to this reducer (including its palette) also invalidates the cache.
        inputs = ('reduce.py', 'home_finish.py', 'home_views.py', 'paint.py', 'home_light.json', 'detail_palette256.json')
        inputs += ('works_finish.py', 'works_views.py', 'works_light.json', 'works_stock.json', 'rocks.py', 'nature_finish.py')
        inputs += ('public_finish.py', 'public_views.py', 'public_light.json', 'detail_views.py', 'detail_finish.py')
        inputs += ('surface_map.py', 'surface_grain.py', 'tile_finish.py', 'roof_steps.py', 'figure_colour.py', 'water_lines.py')
        updated = max(os.stat(os.path.join(os.path.dirname(__file__), n)).st_mtime_ns for n in inputs)
        def stale(f):
            if not os.path.exists(target(f)):
                return True
            mask = surface_file(f)
            pigment = Path(src) / 'pigment' / (Path(f).stem + '.npz')
            return os.stat(target(f)).st_mtime_ns <= max(
                pigment.stat().st_mtime_ns if pigment.exists() else 0,
                os.stat(f).st_mtime_ns, updated, mask.stat().st_mtime_ns if mask.exists() else 0)
        fs = [f for f in fs if stale(f)]
    import detail_views
    def job(f):
        name = os.path.basename(f).rsplit('_', 3)[0]
        owner = detail_views.FIGURES.get(name) if name.startswith('P') else detail_views.OWNER.get(name)
        if f.endswith(('_s.png', '_o.png')):
            a = shadow(f)
            if WHOLE_SHADE.match(Path(f).stem): a = without_specks(a)
        elif owner == 'home':
            from home_finish import colour
            strength = detail_views.home_views.sharpen(name)
            a = colour(sprite(f, sharpen=strength, finish_colour=np.rint), f)
        elif owner == 'works':
            from works_finish import colour
            a = colour(sprite(f, finish_colour=np.rint), f)
        elif owner == 'public':
            from public_finish import colour
            a = colour(sprite(f, sharpen=.45, finish_colour=np.rint), f)
        elif owner == 'nature':
            import nature_finish
            a = nature_finish.finish(f, name)
        else:
            a = sprite(f)
        if name in ('hewblock', 'hewlift', 'loose', 'Poxload_great'):
            from works_finish import stones
            return stones(a, target(f), surface_file(f))
        if selected(Path(f).stem) and surface_file(f).exists():
            with np.load(surface_file(f)) as field:
                a = finish_surfaces(a, field)
                if 'clay' in field:
                    from detail_finish import PALETTE
                    from tile_finish import paint
                    paint(a, field['clay'], PALETTE)
        if not f.endswith(('_s.png', '_o.png')):
            import figure_colour
            figure_colour.apply(a, Path(f), name)
        if f in LINES:
            water_lines.lay(a, LINES.pop(f))
        Image.fromarray(a).save(target(f) + '.tmp', format='PNG')
        os.replace(target(f) + '.tmp', target(f))
    import multiprocessing as mp; mp.set_start_method('fork', force=True)
    workers = min(int(os.environ.get('PARTS', 3)), len(fs))
    ps = [mp.Process(target=lambda q: [job(f) for f in q], args=(fs[i::workers],)) for i in range(workers)]
    for p in ps: p.start()
    for p in ps: p.join()
    if any(p.exitcode for p in ps): sys.exit('Reduction failed')
    from public_finish import steady_fountains
    steady_fountains(fs, Path(out))
    print(len(fs), 'sprites,', len(COLOURS), 'palette entries')

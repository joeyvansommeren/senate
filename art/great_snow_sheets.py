"""From the pictures of great_snow.py to what the page reads: where snow lies on the patches of a great work, and its winter look.

python3 art/great_snow_sheets.py OUT WORK ...     OUT = art/out. Into OUT/snow/WORK.webp (the masks), OUT/snow/WORK-winter.webp and OUT/snow/WORK.json

Each pixel of a mask stands for four of the picture: 0 no snow, 1 stone and roofs, 2 the ground, 3 cloth, 4 leaves.
On a large plane a pixel also knows when its snow goes: 10 to 19 is a large plane of stone, 20 to 29 one of the ground, and 9 goes
first. There the snow melts along walls, paths and in the sun, and lies longest in few long pieces along the edges. The masks lie in
files of their own and follow the names of the patches, so no sheet changes, and a new pack of the sheets leaves them right. They must
be made again when a work is drawn again. The page reads them in src/view/greatSnow.ts.
"""
import sys, os, json, math, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from great_sheets import ANSWERS, shrink, ink, apart, crumbs, spread, finer, VIEWS, SAME
from great_snow_paths import PATHS
RAW = os.environ.get('TMPDIR', '/private/tmp') + '/great/'; WIDE = 1024; NONE, STONE, GROUND, CLOTH, LEAF = range(5); LAST = .04; SPAN, HIGH = 40, 10 # as in great_snow.py
out = sys.argv[1]; table = json.load(open(f'{out}/sprites.json'))
sheets = {}
def alpha(name, lit=False): # where the patch has pixels, and its place from the foot
    s, x, y, w, h, fx, fy = table[name]
    if s not in sheets: sheets[s] = np.asarray(Image.open(f'{out}/sheet{s}.webp').convert('RGB'))[..., 0]
    part = sheets[s][y:y + h, x:x + w]; return (PALETTE_ON[part], fx, fy, LIGHT[part]) if lit else (PALETTE_ON[part], fx, fy)
LIGHT = np.array([sum(c[:3]) / 3 for c in json.load(open(f'{out}/palette.json'))] + [0] * 256)[:256]
PALETTE_ON = np.array([c[3] > 0 for c in json.load(open(f'{out}/palette.json'))] + [False] * 256)[:256]

def patches(on, least=2): # closed, with a firm edge
    on = spread(spread(on, 1, True), 1, False); return spread(spread(on, 1, False), 1, True) if least > 1 else on
def read(path, box, W, H): # kinds at the size of the game
    a = np.asarray(Image.open(path).convert('RGBA'), np.float32); x0, y0, x1, y1 = box; h, w = y1 - y0, x1 - x0; whole = np.zeros((h * 2, w * 2, 4), np.float32); a = a[:h * 2, :w * 2]; whole[:a.shape[0], :a.shape[1]] = a; a = whole # the edge of a cut may lack a pixel
    r, g, b = (np.sort(a[..., c].reshape(h, 2, w, 2).transpose(0, 2, 1, 3).reshape(h, w, 4), 2)[..., 2] for c in range(3)); up = 149 # .3 of the light, as the page sees a colour
    k = np.full((h, w), NONE, np.uint8); k[r > up] = STONE; k[(g > up) & (r <= up)] = CLOTH; k[(g > up) & (r > up)] = GROUND; k[(b > 100) & (r <= up)] = LEAF; return k
def calm(k):
    """Closed patches. A hole of a pixel closes, and on the ground also what is thinner than three pixels goes."""
    stone = patches(k == STONE, 1); ground = patches(k == GROUND); out = np.where(stone & (k != GROUND) & (k != LEAF), STONE, np.where(k == GROUND, NONE, k)).astype(np.uint8); out[ground & (out == NONE)] = GROUND; return out
def walked(name, side, W, H, foot, k, where=None):
    """People keep their paths free."""
    path = PATHS.get(name)
    if not path: return k
    if where is None: # as if all lay on the ground
        Y, X = np.mgrid[:H, :W]; a, b = (X + .5 - W / 2) / 40, (Y + .5 - (H - foot)) / 20; x, y = (a + b) / 2, (a - b) / 2; z = np.zeros_like(x)
        for _ in range((4 - side) % 4): x, y = y, -x
    else: x, y, z = where
    k = k.copy(); k[path(x, y, z) & ((k == GROUND) | (where is not None) & (k == STONE))] = NONE; return k
def soft(a, r): # the mean of a square
    p = np.pad(a.astype(np.float64), ((r + 1, r), (r + 1, r)), 'edge').cumsum(0).cumsum(1); n = 2 * r + 1; return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n ** 2
def noise(h, w, size, seed):
    g = np.random.default_rng(seed).random((h // size + 3, w // size + 3)).astype(np.float32); return np.asarray(Image.fromarray(g, 'F').resize(((w // size + 3) * size, (h // size + 3) * size), Image.BICUBIC))[:h, :w]
def melts(k, there, light=None):
    """For each pixel of a large plane how long its snow lies, at half the size. Snow near walls and paths goes first, and that in the
    shade last. In between lie pieces that follow the edges of the plane, because the chance is smeared along them."""
    k, there = k[::2, ::2], there[::2, ::2]; up = (k == STONE) | (k == GROUND); h, w = up.shape; large = spread(spread(up, 4, False), 6, True) & up
    if not large.any(): return large, None
    f = soft(soft(up, 5), 5); gy, gx = np.gradient(f); long = np.hypot(gx, gy); tx, ty = -gy, gx; flip = tx < 0; tx, ty = np.where(flip, -tx, tx), np.where(flip, -ty, ty) # along the edge
    trust = np.clip(long / .03, 0, 1); tx, ty = (trust * tx / np.maximum(long, 1e-6) + (1 - trust) * .89), (trust * ty / np.maximum(long, 1e-6) + (1 - trust) * .45); n = np.hypot(tx, ty); tx, ty = tx / np.maximum(n, 1e-6), ty / np.maximum(n, 1e-6)
    base = .62 * noise(h, w, 26, 5) + .38 * noise(h, w, 9, 6); total = base.copy(); Y, X = np.mgrid[:h, :w].astype(np.float64)
    for way in (-1, 1):
        y, x = Y.copy(), X.copy()
        for _ in range(16): i, j = np.clip(y, 0, h - 1).astype(int), np.clip(x, 0, w - 1).astype(int); y += way * ty[i, j] * 1.6; x += way * tx[i, j] * 1.6; total += base[np.clip(y, 0, h - 1).astype(int), np.clip(x, 0, w - 1).astype(int)]
    total = (total / 33 - .5) * 5; wall = there & ~up; near = np.zeros((h, w)); m = wall
    for _ in range(14): m = spread(m, 1, True); near += m
    score = total * .5 - near / 14 * .55
    if light is not None:
        l = light[::2, ::2]
        for c in (STONE, GROUND):
            q = large & (k == c)
            if q.any(): score += np.where(q & (soft(np.where(q, l, 0), 6) / np.maximum(soft(q, 6), 1e-6) < .8 * np.percentile((soft(np.where(q, l, 0), 6) / np.maximum(soft(q, 6), 1e-6))[q], 80)), .45, 0)
    return large, score
def rulers(k, large, score): return {c: np.sort(score[large & (k[::2, ::2] == c)]) if score is not None else [] for c in (STONE, GROUND)}
def timed(k, large, score, ruler):
    """Puts the hour of each pixel into the mask. The ruler says how many pixels lie longer than this one."""
    if score is None: return k
    half = k[::2, ::2]; gone = np.zeros(score.shape)
    for c in (STONE, GROUND): # roofs and paving each melt at their own pace
        if len(ruler[c]): gone = np.where(half == c, 1 - np.searchsorted(ruler[c], score) / len(ruler[c]), gone)
    level = np.clip(np.floor(gone / (1 - LAST) * 10), 0, 9).astype(np.uint8); out = np.repeat(np.repeat(np.where(large, level + 10, 0), 2, 0), 2, 1)[:k.shape[0], :k.shape[1]]
    never = np.repeat(np.repeat(large & (gone > 1 - LAST), 2, 0), 2, 1)[:k.shape[0], :k.shape[1]]; on = (out > 0) & ((k == STONE) | (k == GROUND)); k = np.where(on, out + 10 * (k == GROUND), k).astype(np.uint8); k[never & on] = NONE; return k
def sixteen(path): # PIL cannot read three colours of sixteen bits
    import zlib, struct
    d = open(path, 'rb').read(); i = 8; data = b''
    while i < len(d):
        n, t = struct.unpack('>I4s', d[i:i + 8]); body = d[i + 8:i + 8 + n]; i += 12 + n
        if t == b'IHDR': w, h, depth, kind = struct.unpack('>IIBB', body[:10]); assert depth == 16, (path, depth)
        if t == b'IDAT': data += body
    c = {2: 3, 6: 4}[kind]; raw = np.frombuffer(zlib.decompress(data), np.uint8).reshape(h, 1 + w * c * 2); px = np.zeros((h, w * c * 2), np.uint8); bpp = c * 2; before = np.zeros(w * c * 2, np.int32)
    for y in range(h):
        f, line = raw[y, 0], raw[y, 1:].astype(np.int32)
        if f == 1: line = np.cumsum(line.reshape(-1, bpp), 0).reshape(-1) & 255
        elif f == 2: line = (line + before) & 255
        elif f in (3, 4):
            L = line.reshape(-1, bpp); B = before.reshape(-1, bpp); a = np.zeros(bpp, np.int32); u = np.zeros(bpp, np.int32); O = np.empty_like(L)
            for j in range(len(L)):
                if f == 3: a = (L[j] + (a + B[j]) // 2) & 255
                else: p = a + B[j] - u; pa, pb, pc = abs(p - a), abs(p - B[j]), abs(p - u); a = (L[j] + np.where((pa <= pb) & (pa <= pc), a, np.where(pb <= pc, B[j], u))) & 255; u = B[j]
                O[j] = a
            line = O.reshape(-1)
        px[y] = line; before = line
    v = px.reshape(h, w, c, 2).astype(np.float64); v = (v[..., 0] * 256 + v[..., 1]) / 65535; v = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); return (v[..., 0] - .5) * SPAN, (v[..., 1] - .5) * SPAN, (v[..., 2] - .05) * HIGH

def work(name):
    rows = {}; cells = {}; atlas = []; winters = []
    def keep(key, k, on=None):
        """The half of a mask, cut to what it holds. Two that are the same lie there once."""
        if not k.any(): return
        h, w = k.shape; k = np.pad(k, ((0, h % 2), (0, w % 2))); q = k.reshape(k.shape[0] // 2, 2, -1, 2).transpose(0, 2, 1, 3).reshape(k.shape[0] // 2, -1, 4); full = np.sort(q, 2); half = np.where((full > 0).sum(2) >= 2, np.where(full[..., 2] == full[..., 1], full[..., 2], full[..., 3]), 0).astype(np.uint8)
        if on is not None: o = np.pad(on, ((0, h % 2), (0, w % 2))); half[~(o[::2, ::2] | o[1::2, ::2] | o[::2, 1::2] | o[1::2, 1::2])] = NONE # a patch may be one pixel wide, so the vote is on what lies round it too
        ys, xs = np.where(half > 0)
        if not len(ys): return
        y0, x0 = ys.min(), xs.min(); half = half[y0:ys.max() + 1, x0:xs.max() + 1]; code = half.tobytes() + bytes(str(half.shape), 'ascii')
        if code not in cells: cells[code] = len(atlas); atlas.append(half)
        rows[key] = [cells[code], int(x0) * 2, int(y0) * 2]
    for side in range(VIEWS.get(name, 4)):
        for answer_ in ('', *('-' + q for q in ANSWERS.get(name, ()))):
            d = f'{RAW}{name}{answer_}_{side}_snow/'; L = json.load(open(d + 'log.json')); W, H, foot = L['W'], L['H'], L['foot']; page = np.zeros((H, W), np.uint8); ax, ay = W // 2, H - foot; whole = [0, 0, W, H]; last = f'gwf_{name}{answer_}_0_0_{side}'
            def frame(picture): # where this patch has pixels, in the frame of the whole work, and its colours
                on, fx, fy, rgb = alpha(picture, True); h, w = on.shape; x, y = ax - fx, ay - fy; X0, Y0, X1, Y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h); full = np.zeros((H, W), bool); full[Y0:Y1, X0:X1] = on[Y0 - y:Y1 - y, X0 - x:X1 - x]; light = np.zeros((H, W)); light[Y0:Y1, X0:X1] = rgb[Y0 - y:Y1 - y, X0 - x:X1 - x]; return full, light
            def cut(picture, k): # this patch: only where it has pixels. Its first pixel lies at the corner of its row in the table
                on, fx, fy = alpha(picture); h, w = on.shape; x, y = ax - fx, ay - fy; part = np.zeros((h, w), np.uint8); X0, Y0, X1, Y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h); part[Y0 - y:Y1 - y, X0 - x:X1 - x] = k[Y0:Y1, X0:X1]; keep(picture, part, on)
            there, light = frame(last); where = sixteen(d + 'finished_places.png'); k = walked(name, side, W, H, foot, calm(read(d + 'finished.png', whole, W, H)), where); large, score = melts(k, there, light); ruler = rulers(k, large, score); cut(last, timed(k, large, score, ruler))
            for l in L.get('looks', []):
                short = finer(l.rsplit(' ', 1)[0] if l.startswith('open') else l); k = walked(name, side, W, H, foot, calm(read(d + f"k_{l.replace(' ', '-')}.png", whole, W, H)), where)
                for what in ('gwa', 'gwl'):
                    if f'{what}_{name}_{short}_0_{side}' in table: large, score = melts(k, there); cut(f'{what}_{name}_{short}_0_{side}', timed(k, large, score, ruler))
            number = 0; there = np.zeros((H, W), bool)
            for r in L['rows']:
                if not r: continue
                x0, y0, x1, y1 = r['box']; page[y0:y1, x0:x1] = read(d + r['file'], r['box'], W, H); picture = f'gw_{name}_{number}{answer_}_0_{side}'; number += 1
                if picture in table: there |= frame(picture)[0]; k = walked(name, side, W, H, foot, calm(page)); large, score = melts(k, there); cut(picture, timed(k, large, score, ruler))
            if L.get('winter'):
                a, b = (ink(*shrink(np.asarray(Image.open(d + f'{f}.png').convert('RGBA'), np.float32))) for f in ('summer', 'winter')); on, now = a[..., 3] > 0, b[..., 3] > 0; both = on & now; differs = np.zeros((H, W), bool); differs[both] = apart(a[both], b[both]) > SAME * .5; differs = crumbs(differs); differs = (on != now) | both & (differs | spread(spread(differs, 2, True), 2, False))
                k = walked(name, side, W, H, foot, calm(read(d + 'wintermask.png', whole, W, H)), sixteen(d + 'winter_places.png')); large, score = melts(k, now, b[..., :3].mean(2)); k = timed(k, large, score, rulers(k, large, score)); pic = np.zeros((H, W, 4), np.uint8); pic[differs & now] = b[differs & now]; pic[differs & ~now] = [255, 0, 255, 255] # this pink says: nothing is there any more
                ys, xs = np.where(differs); box = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; winters.append(pic[box[0]:box[1], box[2]:box[3]])
                # Below the sail snow lies also where no colour changed, so this mask is a whole one.
                m = np.where(now, k, NONE); keep(f'winter_{side}', m); rows.setdefault(f'winter_{side}', [-1, 0, 0]); rows[f'winter_{side}'] += [int(box[2]) - ax, int(box[0]) - ay, -ax, -ay]
    # Shelves, the tallest first.
    place = {}; x = y = tall = 0
    for i in sorted(range(len(atlas)), key=lambda i: -atlas[i].shape[0]):
        h, w = atlas[i].shape
        if x + w > WIDE: x, y, tall = 0, y + tall, 0
        place[i] = [x, y, w, h]; x += w; tall = max(tall, h)
    sheet = np.zeros((y + tall, WIDE), np.uint8)
    for i, (x, y, w, h) in place.items(): sheet[y:y + h, x:x + w] = atlas[i] * 8
    os.makedirs(f'{out}/snow', exist_ok=True); path = f'{out}/snow/{name}'; Image.fromarray(np.repeat(sheet[..., None], 3, 2)).save(path + '.webp', 'WEBP', lossless=True, quality=100, method=6)
    answer = dict(masks={k: [*place[c], *more[:2]] for k, (c, *more) in rows.items() if c >= 0})
    if winters:
        x = 0; row = np.zeros((max(w.shape[0] for w in winters), sum(w.shape[1] for w in winters), 4), np.uint8); answer['winter'] = {}
        for s, w in enumerate(winters): row[:w.shape[0], x:x + w.shape[1]] = w; answer['winter'][s] = [x, 0, w.shape[1], w.shape[0], *rows[f'winter_{s}'][3:]]; x += w.shape[1]
        Image.fromarray(row).save(path + '-winter.webp', 'WEBP', lossless=True, quality=100, method=6, exact=True)
    json.dump(answer, open(path + '.json', 'w'), separators=(',', ':')); size = lambda f: os.path.getsize(f) // 1024 if os.path.exists(f) else 0
    print(name, 'masks', len(rows), 'kept', len(atlas), 'sheet', sheet.shape, 'KB', size(path + '.webp'), 'table', size(path + '.json'), 'winter', size(path + '-winter.webp'))
for name in sys.argv[2:]: work(name)

# Everything flat that is no building. Use: python3 art/ground.py OUT
# The ground itself has no pictures, because the page draws it: src/view/groundPatches.ts. Raised ground has no pictures: src/view/relief.ts. Fish are in shoal().
# Floors of squares and basins are in squares.py.
# Names: kerb_mask, corner_k (stone kerbs), gravelkerb_mask, gravelcorner_k (field stones beside gravel), fordstones_n,
# blob (shade under people), puff_n (smoke and dust), glint_n (small lights on the water), shoal_n (a school of fish), shoalthin_n (the last few), stir_n (mud that a rake lifts)
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reduce import RAMPS, finish_surfaces
from surface_grain import paving
import squares
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
ramp = lambda k: np.array([[int(h[i:i+2], 16) for i in (0, 2, 4)] for h in RAMPS[k].split()], np.uint8)
stone, water, plaster = (ramp(k) for k in ('stone', 'water', 'plaster'))
px, py = np.meshgrid(np.arange(80) + .5, np.arange(40) + .5); U = ((px - 40) / 40 + (py - 20) / 20) / 2 + .5; V = ((py - 20) / 20 - (px - 40) / 40) / 2 + .5; IN = (U >= 0) & (U < 1) & (V >= 0) & (V < 1)
def save(name, rgb, on): a = np.zeros((*on.shape, 4), np.uint8); a[..., :3] = rgb; a[..., 3] = on * 255; a[~on] = 0; Image.fromarray(a).save(f'{out}/{name}.png')
def lay(rgb, on, colour): return np.where(on[..., None], colour, rgb)

squares.draw(save, lay, U, V, IN)

# ---------- kerbs. Sides in the picture: 1 = right-down (+a), 2 = left-down (+b), 4 = left-up (-a), 8 = right-up (-b) ----------
E = [1 - U, 1 - V, U, V]; ALONG = [V, U, V, U]; h = np.random.default_rng(4).random((40, 80)); W = .15
ENDS = [(1 - U, 1 - V), (1 - V, U), (U, V), (V, 1 - U)] # the four corners
def field_stones(k, seed):
    """Loose stones: the distance to the nearest one, a number of it, and the way to its middle."""
    G = np.random.default_rng(seed).random((k + 2, k + 2, 3)); x, y = U * k + 1, V * k + 1; ci, cj = np.floor(x).astype(int), np.floor(y).astype(int); best = np.full(U.shape, 99.); own, vx, vy = np.zeros(U.shape), np.zeros(U.shape), np.zeros(U.shape)
    for p in (-1, 0, 1):
        for q in (-1, 0, 1):
            i, j = np.clip(ci + p, 0, k + 1), np.clip(cj + q, 0, k + 1); c = G[i, j]; X, Y = ci + p + .25 + .5 * c[..., 0], cj + q + .25 + .5 * c[..., 1]; d = np.hypot(x - X, y - Y); m = d < best; vx, vy, own, best = np.where(m, x - X, vx), np.where(m, y - Y, vy), np.where(m, c[..., 2], own), np.where(m, d, best)
    return best, own, vx, vy


def stone_tile(name, rgb, on):
    # Use the same short edge strokes as the square’s paving.
    # Do not let the chisel work its way into water or a cast shadow.
    image = np.zeros((*on.shape, 4), np.uint8)
    image[on, :3] = rgb[on]
    image[on, 3] = 255
    field = paving(image)
    on_stone = np.any(np.all(image[..., None, :3] == stone[3:], axis=-1), axis=-1)
    field['kind'][~on_stone] = 0
    Image.fromarray(finish_surfaces(image, field)).save(f'{out}/{name}.png')


def connected(mask):
    """Keep even a diagonal seam, but drop the isolated chips at its ends."""
    neighbours = np.lib.stride_tricks.sliding_window_view(np.pad(mask, 1), (3, 3))
    return mask & (neighbours.sum(axis=(-2, -1)) > 1)


def stones_along(name, d, seed):
    c, own, vx, vy = field_stones(7, seed)
    on = IN & (own > .3) & (c < .43) & (np.abs(d - .07) < .085)
    face = vx + vy
    # A flint at the cropped end of a kerb still needs its whole footprint.
    # Only give it a highlight or a contact shadow where the facet fits.
    rgb = stone[np.where(connected(on & (face < -.12)), 6, 5)]
    # A split flint shows a pale and a russet facet either side of the seam.
    # Keep both faces inside the sunlit part, away from the contact shadow.
    split = on & (c < .31) & (face > -.12) & (face < .26)
    rgb = lay(rgb, connected(split & (vx-vy < -.13)), stone[6])
    rgb = lay(rgb, connected(split & (vx-vy > .13)), stone[4])
    rgb = lay(rgb, connected(on & (face > .3)), stone[3])
    stone_tile(name, rgb, on)


def coping(joint, edge, side, course):
    # A hand-dressed top, a bevel towards the road, packed soil between stones.
    worn = (h + .5 * np.roll(h, 1, 1) + .5 * np.roll(h, 1, 0)) * .5
    i = np.where((course + side) % 2 == 0, 6, 7)
    rgb = stone[i]
    rgb = lay(rgb, connected(IN & (edge < .035) & (worn > .38)), stone[7])
    rgb = lay(rgb, (edge > W - .032) & (side < 2), stone[6])
    # The exposed corner chips from the joint inwards. A narrower split
    # runs under the bevel. Leave the footprint of the kerb unchanged.
    chip = (np.minimum(joint, 1-joint) + edge*1.7 < .19) & (worn < .57)
    top = IN & (edge < W)
    split = (np.abs(joint - .47 - edge*1.9) < .052) & (edge < .096) & ((course+side) % 4 == 2)
    cut = connected(top & ((joint < .09) | chip | split))
    rgb = lay(rgb, cut, stone[4])
    rgb = lay(rgb, connected(cut & chip & (edge < .019)), stone[3])
    moss = top & (joint > .89) & (edge > .08) & (worn < .36)
    return lay(rgb, connected(moss), ramp('olive')[2])


for mask in range(1, 16):
    edge = np.full(IN.shape, 9.); al = np.zeros(IN.shape); s = np.zeros(IN.shape, int)
    for k in range(4):
        if mask >> k & 1: m = E[k] < edge; edge = np.where(m, E[k], edge); al = np.where(m, ALONG[k], al); s = np.where(m, k, s)
    on = IN & (edge < W)
    rgb = coping((al * 4) % 1, edge, s, (al * 4).astype(int))
    line = IN & (edge >= W) & (edge < W + .045)
    rgb[line & (s >= 2)] = stone[2]
    rgb[line & (s < 2)] = stone[5]
    stone_tile(f'kerb_{mask}', rgb, on | line)
    stones_along(f'gravelkerb_{mask}', edge, 53 + mask)
for k, (a, b) in enumerate(ENDS):
    cap = np.broadcast_to(stone[7], (*h.shape, 3))
    stone_tile(f'corner_{k}', lay(cap, a + b > .26, stone[5]), IN & (a < W) & (b < W))
    stones_along(f'gravelcorner_{k}', np.hypot(a, b), 80 + k)

# ---------- stepping stones in the ford: flat, big enough for one foot, and close enough in all directions ----------
for n in range(12):
    r = np.random.default_rng(8000 + n)
    on = np.zeros(IN.shape, bool)
    wake, crest = np.zeros_like(on), np.zeros_like(on)
    rgb = np.zeros((40, 80, 3), np.uint8)
    # Lay the feet first. A dry slab rises above its foot. On the lower
    # steps only one corner of the crown clears the current.
    places = [(.212,.194), (.757,.207), (.213,.754), (.752,.744), (.488,.491)]
    rises = r.permutation([0, 1, 2, 3, 5])
    steps = [(20*(x+y)+r.uniform(-1.3,1.3), 40*(1+x-y)+r.uniform(-3,3), h)
             for (x,y),h in zip(places,rises)]
    for cy,cx,rise in sorted(steps):
        width = r.uniform(4.9, 7.5)+rise*.52
        depth = r.uniform(2.3, 3.34)+rise*.16
        lean = r.uniform(-.19, .19)
        shear = r.uniform(-.56, .56)
        x = px-cx
        y = py-cy+lean*x
        def slab_at(height):
            a = (x+shear*(y+height))/width
            b = (y+height)/depth
            return np.maximum.reduce([abs(a), abs(b), .68*abs(a+b), .79*abs(a-b)]) < 1
        top = slab_at(rise)
        foot = slab_at(0)
        face = np.logical_or.reduce([slab_at(h) for h in range(rise+1)])
        # A low step shows a sloping wet strip across the top. Foam breaks
        # on the upstream corners, leaving the downstream face dark.
        low = rise < 2
        lip = np.roll(face, -1, axis=0) & (y < -1)
        wake |= lip
        crest |= lip & (abs(x+width*.25) < width*.49)
        rgb = lay(rgb, face, stone[2])
        rgb = lay(rgb, connected(face & (x < -width*.24)), stone[3])
        rgb = lay(rgb, foot & (y > 0), stone[1])
        if low:
            # At the lowest slab the water crosses the top. Leave the river
            # itself visible below this edge instead of painting blue stone.
            under = face & (y > .46+rise-.24*x)
            face &= ~under
            top &= ~under
            rgb = lay(rgb, connected(face & (y > -.81+rise-.24*x)), stone[2])
        rgb = lay(rgb, top, stone[3] if low else stone[5])
        rgb = lay(rgb, connected(top & (x+.63*y < -width*.19)), stone[4] if low else stone[6])
        rgb = lay(rgb, connected(top & (x-.52*(y+rise) > width*.47)), stone[2] if low else stone[4])
        on |= face
    # Another stone can hide part of a wake. Keep only the joined strokes.
    wake = connected(wake & IN & ~on)
    rgb = lay(rgb, wake, water[5])
    rgb = lay(rgb, connected(wake & crest), water[6])
    save(f'fordstones_{n}', rgb, (on | wake) & IN)

# ---------- flat stones across the edge between two tiles: fordbank_k where a street goes into the ford, threshold_k where a path meets a square, on the side of the path ----------
# A larger picture than a tile, 120 x 60: its middle is the middle of the tile. k = the side, as for the kerbs.
qx, qy = np.meshgrid(np.arange(120) + .5 - 20, np.arange(60) + .5 - 10); A = ((qx - 40) / 40 + (qy - 20) / 20) / 2; B = ((qy - 20) / 20 - (qx - 40) / 40) / 2
def slab(rgb, on, along, away, x0, x1, y0, y1, tones, seed): # its corners are round, and it throws a thin shade to the lower right
    wob = .012 * np.sin(along * 21 + seed) + .01 * np.sin(away * 27 + seed * 2); far = (np.abs(along - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 4 + (np.abs(away - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 4 + wob * 6
    m = far < 1; edge = m & (far > .55) & (A + B > np.median((A + B)[m])); low = (np.roll(np.roll(m, 1, 0), 1, 1) | np.roll(m, 1, 0)) & ~m & ~on
    # A heel-polished passage between two rougher shoulders. The dark edge
    # stays below the stone. No part of the footprint or anchor moves.
    path = np.abs(along + .02 * np.sin(away * 18 + seed))
    split = np.abs(along - .22 + .18 * (away - y0) + wob) < .015
    rgb[low] = stone[4]
    rgb[connected(low)] = stone[2]
    rgb[m] = tones[1]
    rgb[m & (path < .085) & (far < .55)] = tones[2]
    rgb[connected(m & split & (away < y0 + .14))] = tones[0]
    rgb[m & (far > .66) & ~edge] = tones[2]
    rgb[edge] = tones[0]
    return on | m | low
SIDES_AB = [(B, A), (A, B), (B, -A), (A, -B)] # along the edge, and away from the middle
for k, (along, away) in enumerate(SIDES_AB):
    rgb = np.zeros((*A.shape, 3), np.uint8); on = np.zeros(A.shape, bool)
    for i, (x0, x1, y0, y1) in enumerate(((-.37, .33, .48, .76), (-.3, .36, .18, .42))): on = slab(rgb, on, along, away, x0, x1, y0, y1, (stone[4], stone[5], stone[6]), 5 * k + i)
    stone_tile(f'fordbank_{k}', rgb, on)
    rgb = np.zeros((*A.shape, 3), np.uint8); on = slab(rgb, np.zeros(A.shape, bool), along, away, -.37, .37, .2, .58, (stone[5], stone[6], stone[7]), 40 + k); stone_tile(f'threshold_{k}', rgb, on)

# ---------- small things that move ----------
y, x = np.mgrid[0:7, 0:15]; on = ((x - 7) / 15 * 2) ** 2 + ((y - 3) / 7 * 2) ** 2 <= 1; a = np.zeros((7, 15, 4), np.uint8); a[on] = (38, 30, 44, 92); Image.fromarray(a).save(f'{out}/blob.png')
for n in range(4):
    d = (5, 7, 9, 11)[n]; y, x = np.mgrid[0:d, 0:d]; r = np.hypot(x - d // 2, y - d // 2); on = r <= d / 2 - .3; i = np.where(x + y < d * .8, 6, np.where(x + y < d * 1.25, 5, 4)); save(f'puff_{n}', plaster[i], on)
# smoke_n (a fire in a roof: darker than that of a kiln) and haze_n (thin smoke that hangs over roofs; the game makes it almost clear)
for n in range(5):
    d = (6, 9, 13, 18, 24)[n]; y, x = np.mgrid[0:d, 0:d]; r = np.hypot(x - d / 2 + .5, y - d / 2 + .5); on = r <= d / 2 * (1 - .1 * np.cos(np.arctan2(y - d / 2 + .5, x - d / 2 + .5) * 3 + n)); i = np.where(x * .6 + y < d * .55, 4, 3); save(f'smoke_{n}', stone[i], on)
for n, (w, h) in enumerate(((112, 20), (76, 13), (48, 8))):
    y, x = np.mgrid[0:h, 0:w]; on = np.hypot((x - w / 2 + .5) / w * 2, (y - h / 2 + .5) / h * 2) <= 1 - .12 * np.abs(np.sin(x * .31 + n)); save(f'haze_{n}', np.broadcast_to(stone[5], (h, w, 3)), on)
for n, w in enumerate((3, 6, 9)): save(f'glint_{n}', np.repeat(water[None, None, 6], w, 1), np.ones((1, w), bool))

def shoal(n, count=12, name='shoal'):
    """A school of fish, seen from above through the water: dark backs that swim one way, and now and then a silver side.
    shoalthin_n = the last few of a ground that is half empty."""
    rgb = np.zeros((40, 80, 3), np.uint8); on = np.zeros(IN.shape, bool); r = np.random.default_rng(77); t = n * 1.571
    for f in range(count):
        a, far = r.uniform(0, 6.283), r.uniform(.1, 1) ** .5; x, y = 40 + 24 * far * np.cos(a) + 2.4 * np.cos(t + a), 20 + 11 * far * np.sin(a) + 1.2 * np.sin(t + a * 2); turn = -.35 + r.uniform(-.35, .35); wx, wy = np.cos(turn), np.sin(turn); long = r.uniform(2.2, 3.6)
        for s in np.arange(-long, long + .1, .5):
            thick = -long * .55 < s < long * .6; bend = .7 * np.sin(s * .8 + t + f) * (s < 0)
            for w in ((0, 1) if thick else (0,)):
                X, Y = int(x + wx * s - wy * bend), int(y + wy * s + wx * bend + w)
                if 0 <= X < 80 and 0 <= Y < 40: rgb[Y, X] = water[4] if (f + n * 5) % 12 < 2 and w == 0 and thick else water[0]; on[Y, X] = True
    save(f'{name}_{n}', rgb, on)
for n in range(4): shoal(n)
for n in range(4): shoal(n, 4, 'shoalthin')

def stirred(n):
    """Mud that a rake or a foot has lifted from the bed: short strokes that drift apart and thin out, and then the water is clear again."""
    a = np.zeros((20, 40, 4), np.uint8); r = np.random.default_rng(21); mud = ramp('olive')
    for k in range(26):
        turn, far = r.uniform(0, 6.283), r.uniform(.1, 1) ** .6; lasts = r.integers(1, 5); long = r.integers(2, 6)
        if n >= lasts: continue
        x, y = 20 + (6 + 3.4 * n) * far * np.cos(turn) + n, 10 + (3 + 1.7 * n) * far * np.sin(turn)
        for s in range(long):
            X, Y = int(x + s - long / 2), int(y)
            if 0 <= X < 40 and 0 <= Y < 20: a[Y, X, :3] = mud[(k + (n > 1)) % 2]; a[Y, X, 3] = 255
    Image.fromarray(a).save(f'{out}/stir_{n}.png')
for n in range(4): stirred(n)
print('ground ready')

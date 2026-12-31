# The great block in the colours and the grain of each rock. Use: python3 art/rocks.py SPRITES OUT
# hewing.py draws the block once, in pale stone, with its ropes and with all that covers it. This paints the stone itself: the
# layers of sandstone, the holes of tufa, the strokes of the pick and the halves of the wedge holes, by the same rules as the
# wall of the pit from which it came (src/view/pitRock.ts). Then the rock is the variant in the name.
import glob, math, os, re, sys
import numpy as np
from PIL import Image
from sizes import figure_box

TUFA, SANDSTONE, LIMESTONE, MARBLE = range(4)
# Numbers 0 to 8 are a cut wall from dark to light, and 9 to 13 a floor, close to GROUND_COLOURS in src/data/look.ts. NEW
# are not in the palette of reduce.py: the golds and browns there have a green or a red shade. pack.py knows them from here.
NEW = ('9d7d57', '9e7a4a', 'c39a5e', 'd4ad6c')
RAMPS = [[tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) for h in row.split()] for row in (
    '40291e 5a3c29 604732 78593f 8d6d4e 9d7d57 a98f67 bda687 d2ba8f 9d7d57 a98f67 a98f67 bda687 bda687',
    '5a3c29 745037 8c6330 9e7a4a aa8158 c39a5e d4ad6c ddb569 ecd08e aa8158 c39a5e d4ad6c d4ad6c ddb569',
    '3b3936 55524c 6f6b62 89847a a39d90 bcb5a5 d3bf9c d3ccba e6e0cf a39d90 bcb5a5 d3ccba d3ccba e4d4b2',
    '55524c 6f6b62 89847a 918f8a adaba5 c6c4bc c6c4bc dad8cf e6e0cf adaba5 c6c4bc dad8cf dad8cf fbf5e4')]
TOOLS = (.5, .35, .3, .2) # so much of the sides still shows the pick, as in BREAKS
ROPE = {tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) for h in 'bfa57a d2ba8f d3bf9c bda687 a98f67 ecd9a0 dcc07a ecd08e c9a85f'.split()}
LONG, WIDE, HIGH = .92, .52, .396 # as in hewing.py
SCALE = 1.3 # of all figures
TILE_X, TILE_Y, TALL = 40, 20, 49

# ---------- where the stone is ----------
def block_of(name):
    """Its box in tiles (x, y and z), and the sides with the wedge holes."""
    kind, f = name.split('_')[0], int(re.search(r'_(\d+)_', name)[1])
    if kind in ('hewblock', 'hewlift'): x1 = -.41 + LONG * ((9 - f) / 8 if kind == 'hewblock' else 1); return (-.41, x1), (-.67, -.67 + WIDE), (.128, .128 + HIGH), 'front'
    if kind == 'loose': return (-WIDE / 2, WIDE / 2), (-LONG / 2, LONG / 2), (.066, .066 + HIGH), 'left right' # each of its two pictures shows one of these
    middle = .534 * SCALE; return (-WIDE / 2, WIDE / 2), (middle - LONG / 2, middle + LONG / 2), (.302 * SCALE, .302 * SCALE + HIGH), 'left'
def turned(x, y, side): # on the map: x to the right-down, y to the left-down
    a, c = x, -y
    for _ in range(side): a, c = -c, a
    return a, c
def back(a, c, side):
    for _ in range(side): a, c = c, -a
    return a, -c

# ---------- how it looks ----------
def chance(*key):
    n = 2166136261
    for k in key: n = ((n ^ (int(k) & 0xffff)) * 16777619) & 0xffffffff; n ^= n >> 13
    return (n * 2654435761 & 0xffffffff) / 2 ** 32
def slow(x, y, seed):
    """Soft hills of chance, -1 to 1."""
    i, j = math.floor(x), math.floor(y); u, w = x - i, y - j; p, q = u * u * (3 - 2 * u), w * w * (3 - 2 * w); at = lambda a, b: chance(a, b, seed)
    return 2 * ((at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q) - 1
def grain(rock, along, down):
    if rock == TUFA: h = chance(along // 2 + 900, down // 2, 1); return -1.7 if h < .09 else 1.1 if h > .95 else 0
    if rock == SANDSTONE: return (chance((down + 1.5 * chance(along // 23, 77)) // 2.5, 311) - .5) * 2.4
    if rock == MARBLE: v = (along * .6 + down + 5 * slow(along / 14, down / 9, 8)) % 26; return -1.2 if v < 1 else 0
    if rock == LIMESTONE: h = chance(along // 2, down // 2, 9); return -1 if h < .035 else .8 if h > .97 else -.8 if (down + 3 * slow(along / 20, 1, 6)) % 11 < 1 else 0
    return 0
SPECKS = (.5, .45, .3, .25)
def side_number(rock, lit, along, down, tall, fresh, holes):
    """The number of the colour of a side. along and down are pixels, from the first corner and from the upper
    edge. holes: the pixels from its own corner, if it has the halves of the wedge holes."""
    n = (4.8 if lit else 2.8) - (0, .1, .6, .5)[rock] + .6 * slow(along / 17, down / 9, rock) + SPECKS[rock] * (chance(along, down, 3) - .5) + grain(rock, along, down)
    if fresh: n += .7 # cut today: it is clean
    elif chance(along // 13, down // 9, 40) < TOOLS[rock]:
        way = 1 if chance(along // 13, down // 9, 80) < .5 else -1
        if (along * way + down * 1.8) % 6 < 1 and chance((along * way + down * 1.8) // 6, 5) > .4: n -= 1
    if holes is not None and down < 6:
        q = (holes / LONG / TILE_X - .08) / .84 * 5; near = abs(q - round(q)) * LONG * TILE_X * .84 / 5
        if near < 1.3 and 0 <= round(q) <= 5: return 1 if down > 1 else 2
        if near < 2.4 and 0 <= round(q) <= 5: n += .8
    if down < 1: n += 1.6 # its upper edge catches the light
    return max(0, min(8, round(n - 1.2 * max(0, down - tall + 5) / 5)))
def top_number(rock, x, y): # x and y in pixels, as they lie on the ground
    n = (11, 10.5, 10.8, 10.9)[rock] + 1.1 * slow(x / 15, y / 15, 20 + rock) + SPECKS[rock] * 1.5 * (chance(x, y, 21) - .5)
    if rock == TUFA: n += .8 * grain(TUFA, x, y)
    if rock == SANDSTONE: n += .7 * slow(x / 30, y / 6, 25) # the face of one layer
    if rock == MARBLE: n += grain(MARBLE, x, y)
    return max(9, min(13, round(n)))

def paint(path, rock):
    name = os.path.basename(path)[:-4]; im = np.asarray(Image.open(path).convert('RGBA')).copy(); H, W = im.shape[:2]; side = int(name[-1])
    if name[0] == 'P': name = name[1:]; w, h, foot = figure_box(name); left, base = W // 2, H - foot
    else: s = (H - 190) // 40; left, base = W // 2, H - (s * 20 + 20)
    (x0, x1), (y0, y1), (z0, z1), marked = block_of(name); corners = [turned(x, y, side) for x in (x0, x1) for y in (y0, y1)]
    A0, A1 = min(a for a, _ in corners), max(a for a, _ in corners); C0, C1 = min(c for _, c in corners), max(c for _, c in corners); ramp = RAMPS[rock]; eps = .012; tall = HIGH * TALL
    def face(a, c, right): # the place on this side: along its own length, and which side of the block it is
        x, y = back(a, c, side); m = 1e-3 + .5 * .02
        if abs(x - x0) < m: return 'left', y1 - y, y1 - y0
        if abs(x - x1) < m: return 'right', y - y0, y1 - y0
        if abs(y - y0) < m: return 'front', x - x0, x1 - x0
        return 'back', x1 - x, x1 - x0
    for v, u in zip(*np.where(im[..., 3] > 0)):
        px, py = u + .5 - left, v + .5 - base; colour = tuple(int(q) for q in im[v, u, :3])
        if colour in ROPE: continue
        total = (py + z1 * TALL) / TILE_Y; across = px / TILE_X; a, c = (total + across) / 2, (total - across) / 2; n = None
        if A0 - eps <= a <= A1 + eps and C0 - eps <= c <= C1 + eps: x, y = back(a, c, side); n = top_number(rock, math.floor(x * 56), math.floor(y * 56))
        else:
            for lit in (True, False): # to the left-down the light falls, to the right-down not
                a, c = (across + C1, C1) if lit else (A1, A1 - across); z = ((a + c) * TILE_Y - py) / TALL
                if not (A0 - eps <= a <= A1 + eps and C0 - eps <= c <= C1 + eps and z0 - .02 <= z <= z1 + .02): continue
                which, along, long = face(min(a, A1), min(c, C1), not lit)
                # The layers run round the corner, and stay where they are when a piece comes off.
                start = {'front': 0, 'right': LONG, 'back': 0, 'left': 0}[which] if long else 0
                fresh = name.startswith('hewblock') and which == 'right' and x1 < .5
                n = side_number(rock, lit, math.floor((along + start) * TILE_X), max(0, math.floor((z1 - z) * TALL)), tall, fresh, math.floor(along * TILE_X) if which in marked.split() else None); break
        if n is None:
            g = sum(colour) / 3; flat = max(colour) - min(colour) < 46
            if g > 118 and flat and name.startswith(('hewblock', 'loose')): im[v, u, :3] = ramp[max(5, min(8, round(g / 30)))] # its chips
            continue
        im[v, u, :3] = ramp[n]
    return im

ROCKS = {'hewblock': '{0}_{1}_{r}_{3}', 'hewlift': '{0}_{1}_{r}_{3}', 'loose': '{0}_{1}_{r}_{3}', 'Poxload': 'Poxload_great{r}_{2}_{3}_{4}'}
if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); done = 0
    for f in sorted(glob.glob(src + '/*.png')):
        parts = os.path.basename(f)[:-4].split('_'); form = ROCKS.get(parts[0])
        if not form or (parts[0] == 'Poxload' and parts[1] != 'great') or parts[-1] in 'so': continue
        for r in range(4): Image.fromarray(paint(f, r)).save(os.path.join(out, form.format(*parts, r=r) + '.png')); done += 1
    print(done, 'blocks')

# One picture to judge the art: chosen sprites from four sides, half on grass and half on a paved street, with people for the scale.
# Use: python3 art/sheet.py SHEETS OUT.png [--grey] [--scale=2] [--sides=0,1] [--columns=1] name ...
# SHEETS is the folder of pack.py. A name may be "home1", "home1_2_0" or a pattern such as "home1*_1". No name = all buildings.
import sys, os, json, re, fnmatch, subprocess, numpy as np
from PIL import Image, ImageDraw
flags = dict(a[2:].partition('=')[::2] for a in sys.argv[1:] if a.startswith('--')); src, out, *asked = [a for a in sys.argv[1:] if not a.startswith('--')]
SCALE = int(flags.get('scale') or 2); SIDES = [int(s) for s in (flags.get('sides') or '0,1,2,3').split(',')]; COLUMNS = int(flags.get('columns') or 1)
table = json.load(open(f'{src}/sprites.json')); sheets = {}; colours_of = np.array(json.load(open(f'{src}/palette.json')), np.uint8)
def sprite(name):
    s, x, y, w, h, ax, ay = table[name]
    if s not in sheets: sheets[s] = Image.fromarray(colours_of[np.asarray(Image.open(f'{src}/sheet{s}.webp'))[..., 0]])
    return sheets[s].crop((x, y, x + w, y + h)), ax, ay
# The ground of the game as it is in May: plain grass and paving. src/view/groundPatches.ts draws it.
from reduce import RAMPS
hexes = lambda *names: [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n in names for h in RAMPS[n].split()]
GROUND = {'grass': (0, [(85, 103, 58), (95, 113, 63), (104, 124, 69), (114, 133, 74), (124, 142, 79), (134, 150, 85), (144, 157, 92), (154, 165, 98)] + [(154, 134, 89)] * 4 + [(200, 190, 140)] * 4), 'pave': (10, hexes('stone', 'cool') + [(111, 122, 73)] * 3)}
def ground(kind, a, b):
    """One tile, 80 x 40. It is cut from the patch, which repeats after 960 pixels across and 480 down."""
    layer, colours = GROUND[kind]; tile = Image.new('RGBA', (80, 40))
    if kind not in sheets: sheets[kind] = subprocess.run(['bun', os.path.dirname(os.path.abspath(__file__)) + '/../tools/patch.ts', str(layer)], check=True, stdout=subprocess.PIPE).stdout
    for y in range(40):
        for x in range(40 - int(2 * min(y + .5, 39.5 - y)), 40 + int(2 * min(y + .5, 39.5 - y))):
            px, py = ((a - b) * 40 - 40 + x) % 960, (a + b) * 20 + y
            if px >= 480: px, py = px - 480, py + 240
            tile.putpixel((x, y), (*colours[sheets[kind][py % 480 * 480 + px]], 255))
    return tile
tiles = {}
def put(im, name, x, y): p, ax, ay = sprite(name); im.alpha_composite(p, (x - ax, y - ay)) if x >= ax and y >= ay else None

def natural(n): return [int(p) if p.isdigit() else p for p in re.split(r'(\d+)', n)]
found = sorted({n[:-2] for n in table if re.fullmatch(r'[a-z]\w*_\d+_\d+_0', n) and f'{n}_s' in table}, key=natural)
def chosen(p): return [n for n in found if n == p or n.split('_')[0] == p or fnmatch.fnmatch(n, p) or fnmatch.fnmatch(n, p + '_*')]
names = [n for p in asked for n in chosen(p)] if asked else found
assert names, f'No sprite with these names: {asked}'

def size_of(name): # in tiles. The shadow and the picture do not say it, so read the model table without Blender
    return SIZES.get(name.split('_')[0], 2)
SIZES = {}
for f in ('homes', 'town', 'farms', 'land', 'plants', 'works', 'sites', 'beauty', 'signs'):
    for m in re.finditer(r"^\s*'(\w+)': \(\w+, (\d)", open(f'{os.path.dirname(os.path.abspath(__file__))}/{f}.py').read(), re.M): SIZES[m[1]] = int(m[2])
PEOPLE = ('PmanA', 'PwomanA', 'Pbuilder', 'PwomanB', 'Pgirl')
def cell(name, side, n):
    size = size_of(name); full = f'{name}_{side}' if f'{name}_{side}' in table else f'{name}_0'; tall = table[full][6]; W = size * 80 + 120; H = max(tall + 24, size * 20 + 60) + size * 20 + 44; im = Image.new('RGBA', (W, H), '#8a925f'); cx, cy = W // 2, H - size * 20 - 44; lo = -(size // 2) - 7; half = size / 2
    for a in range(-9, 10): # tile (a, b) counts from the tile behind the building
        for b in range(-9, 10):
            x, y = cx + (a - b) * 40 - 40, cy + int((a + b - size) * 20); street = (a == size and b <= size) or (b == size and a <= size)
            if -80 < x < W and -40 < y < H:
                key = ('pave' if street else 'grass', a % 12, b % 12); p = tiles.setdefault(key, None) or tiles.update({key: ground(*key)}) or tiles[key]; im.alpha_composite(p.crop((max(0, -x), max(0, -y), 80, 40)), (max(0, x), max(0, y)))
    put(im, full + '_s', cx, cy); put(im, full, cx, cy)
    who = PEOPLE[(n + side) % len(PEOPLE)]; put(im, f'{who}_1_0', cx - int(half * 40) - 4, cy + int(half * 20) + 16); put(im, f'{PEOPLE[(n + side + 2) % len(PEOPLE)]}_3_3', cx + int(half * 40) + 8, cy + int(half * 20) + 14)
    return im
rows = []
for n, name in enumerate(names):
    cells = [cell(name, s, n) for s in SIDES]; row = Image.new('RGBA', (sum(c.width for c in cells) + 4 * len(cells), cells[0].height if len({c.height for c in cells}) == 1 else max(c.height for c in cells)), '#8a925f'); x = 0
    for c in cells: row.paste(c, (x, row.height - c.height)); x += c.width + 4
    rows.append((name, row))
place = []; x = y = high = wide = 0
for i, (name, row) in enumerate(rows):
    if i and i % COLUMNS == 0: x = 0; y += high + 4; high = 0
    place.append((x, y)); x += row.width + 8; high = max(high, row.height); wide = max(wide, x)
page = Image.new('RGB', (wide, y + high), '#f3efe4')
for (name, row), (x, y) in zip(rows, place): page.paste(row.convert('RGB'), (x, y))
if 'grey' in flags: page = page.convert('L').convert('RGB')
page = page.resize((page.width * SCALE, page.height * SCALE), Image.NEAREST); d = ImageDraw.Draw(page)
for (name, row), (x, y) in zip(rows, place): d.rectangle([x * SCALE, y * SCALE, x * SCALE + 8 + 7 * len(name), y * SCALE + 14], fill='#f3efe4'); d.text((x * SCALE + 4, y * SCALE + 2), name, fill='#1d2427')
page.save(out); print(len(names), 'rows,', page.size)

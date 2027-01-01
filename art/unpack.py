# Fills the work folder of make.sh from the sheets in art/out, without Blender. After that a named draw is enough, and every other
# picture stays as it is, pixel for pixel. Use it on a new machine, or after a merge with sheets of somebody else:
#   python3 art/unpack.py && art/make.sh NAME ...
import sys, os, json, re, shutil, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from sizes import figure_box
src = sys.argv[1] if len(sys.argv) > 1 else here + '/out'; work = os.environ.get('TMPDIR', '/private/tmp') + '/senate-art'
shutil.rmtree(work, ignore_errors=True); [os.makedirs(f'{work}/{d}') for d in 'rsg']
table = json.load(open(src + '/sprites.json')); sheets = {}; count = 0
def open_sheet(src, s): # its numbers become colours again. Sheets of before have colours, or are PNG
    p = f'{src}/sheet{s}.webp'; im = Image.open(p if os.path.exists(p) else p[:-4] + 'png').convert('RGBA'); palette = src + '/palette.json'
    if not os.path.exists(palette): return im
    colours = np.array(json.load(open(palette)), np.uint8)
    indices = np.asarray(im)[..., 0]
    # Named redraws can still start from a checkout with the old doubled bytes.
    return Image.fromarray(colours[indices if len(colours) == 256 else indices // 2])
def picture(name):
    s, x, y, w, h, ax, ay = table[name]
    if s not in sheets: sheets[s] = open_sheet(src, s)
    return sheets[s].crop((x, y, x + w, y + h)), ax, ay
for name in table:
    if name == 'land': continue # the ground of a pack from before 29 December 2026: the page draws it now
    im, ax, ay = picture(name)
    figure = re.match(r'P(.+)_(\d+)_(\d)$', name); pile = name.startswith('pile_'); model = re.match(r'\w+_\d+_\d+_\d(_s)?$|gw[a-z]?_[\w-]+_\d$', name) # and the great works
    if figure: w, h, foot = figure_box(figure[1]); file = f'P{figure[1]}_{figure[2]}_0_{figure[3]}'
    elif pile: w, h, foot = 160, 230, 40; file = name + '_0_0'
    elif model: # any canvas of render.py that is large enough: it only fixes the middle
        file = name
        for size in range(1, 27):
            w, h, foot = size * 80 + 80 + (160 if model[1] else 0), size * 40 + 190, size * 20 + 20; x, y = w // 2 - ax, h - foot - ay
            if x >= 0 and y >= 0 and x + im.width <= w and y + im.height <= h: break
    else: continue # ground.py draws it
    canvas = Image.new('RGBA', (w, h)); canvas.paste(im, (w // 2 - ax, h - foot - ay)); count += 1
    if pile: canvas.save(f'{work}/s/{file}_s.png'); canvas = Image.new('RGBA', (w, h)) # a heap has its shade inside
    canvas.save(f'{work}/s/{file}.png')
print(count, 'pictures in', work)

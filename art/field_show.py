"""Private proof sheets. From the project root, after bun run build:
    python3 art/field_show.py DEST ground
    turn.sh python3 art/field_show.py DEST render crops yard hands pump
    turn.sh python3 art/field_show.py DEST pack crops yard hands pump
    python3 art/field_show.py DEST show
Use an empty DEST outside the checkout. The real map and its ditches are
photographed with tools/shot.ts. No scenery is painted by the compositor.
"""
import json
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent
DEST = Path(sys.argv[1]).resolve()
WORK = DEST / 'work'
assert ART != DEST and ART not in DEST.parents
WORK.mkdir(parents=True, exist_ok=True)
CROPS = ('wheat', 'barley', 'millet', 'beans', 'vegetables')
ACTIONS = ('feed', 'hone', 'rest', 'smoke')
PARTS = {
    'crops': ['plot' + c for c in CROPS] + ['fieldedge', 'shocks'],
    'yard': ['farmhouse'] + ['yard_' + name + '_work' for name in ACTIONS],
    'hands': ['fieldhoe', 'armful'],
    'pump': ['treadpump'],
}
SEASONS = ('spring', 'summer', 'autumn', 'winter')
# Centre is the centre of a tile. The same 40/20 projection places the sprites.
VIEWS = {**{s: (27, 24, 800, 480, month) for s, month in zip(SEASONS, (5, 7, 9, 1))},
         'dry': (19, 34, 816, 448, 5), 'wet': (19, 34, 816, 448, 5),
         'town': (24, 27, 1872, 1024, 7), 'grass': (29, 23, 1280, 920, 5)}

PHOTO = """
game.open('arretium-open', true);
game.setSpeed(0);
await new Promise(r=>setTimeout(r,1100));
const {town:t, view:v}=game;
const at=(x,y)=>x+t.map.size*y;
function path(x,y,X,Y) {
  const tiles=[at(x,y)];
  while(x!==X || y!==Y){
    x+=Math.sign(X-x); y+=Math.sign(Y-y); tiles.push(at(x,y));
  }
  return tiles;
}
if(scene==='grass'){
  // The game caches grass by map. Give the contact sheets a fresh, flat
  // meadow, without the animals and buildings that would hide the poses.
  const blank=()=>new Uint8Array(t.map.size**2);
  t.map={...t.map, terrain:blank(), height:blank(), trees:blank(), springs:[], sights:{}};
  v.layers.things.visible=v.layers.shades.visible=false;
}
t.state.money=100000;
t.state.tick=((month+9)%12)*840+148;
const lines=[];
function water(...points){
  const chain=[at(...points[0])];
  for(let i=1;i<points.length;i++) chain.push(...path(...points[i-1],...points[i]).slice(1));
  // A closed intake uses the existing dry, unsupplied line for the photograph.
  lines.push({source:chain[0], tiles:chain.slice(1), tower:scene==='dry'||undefined});
}
const street=(...p)=>t.pave(path(...p));
if(scene==='wet'||scene==='dry'){
  street(14,34,23,34);
  water([19,36],[19,31]);
  water([19,36],[19,32],[15,32],[15,33]);
  water([19,36],[19,32],[22,32],[22,33]);
} else if(scene==='town'){
  street(0,26,41,26); street(12,21,21,21); street(21,19,21,30);
  street(12,21,12,29); street(12,29,21,29); street(16,21,16,29);
  street(10,24,12,24);
  const house=(kind,x,y,q=1,floors=1)=>{
    const b=t.place(kind,x,y);
    if(!b)throw Error([kind,x,y].join(' '));
    Object.assign(b,{live:true,q,floors,site:0,staffed:true,calm:9});
  };
  for (const [x,y,q,f] of [[13,22,3,2],[13,24,2,2],[17,22,3,3],[19,22,2,2],
      [19,24,2,1],[13,27,1,1],[17,27,2,2],[19,27,1,1],[19,19,2,1],
      [22,24,1,1],[10,27,2,2]])house('plot',x,y,q,f);
  house('bakery',17,24); house('shrine',15,24); house('well',15,23);
  house('food',15,25); house('goods',15,27); house('watch',10,22);
  water([19,36],[19,30],[37,30],[37,27]);
  water([28,30],[28,20]);
  water([34,30],[34,23]);
} else if(scene!=='grass') {
  street(16,26,40,26);
}
t.state.freePlay.irrigation={ditches:lines,troughs:[]};
t.revision++;
v.reset();v.layers.signs.visible=false;v.layers.labels.visible=false;v.turn=0;v.world.scale.set(1);
v.world.position.set(innerWidth/2-40*(cx-cy),innerHeight/2-20*(cx+cy+1));
const style=document.createElement('style');
style.textContent='body *{visibility:hidden!important} #stage canvas{visibility:visible!important}';
document.head.append(style);
game.refresh();
"""


def ground(names):
    for name in names or VIEWS:
        x, y, w, h, month = VIEWS[name]
        script = WORK / (name + '.js')
        script.write_text(f'const scene="{name}", month={month}, cx={x}, cy={y};\n' + PHOTO)
        subprocess.run(['bun', 'tools/shot.ts', WORK / (name + '.png'), script,
                        f'--size={w}x{h}', '--wait=1750'], check=True)


def render(part):
    root = WORK / part
    root.mkdir(exist_ok=True)
    with (root / 'log').open('w') as log:
        subprocess.run(['/Applications/Blender.app/Contents/MacOS/Blender', '-b', '--factory-startup',
                        '--python-exit-code', '1', '-P', ART / 'fields.py', '--', root / 'r', '0/1',
                        *PARTS[part]], check=True, stdout=log, stderr=subprocess.STDOUT)
    reduce(part)


def reduce(part):
    root = WORK / part
    subprocess.run([sys.executable, ART / 'reduce.py', root / 'r', root / 's', '--changed'],
                   check=True, env={**os.environ, 'PARTS': '1'})


def pack(part):
    # These pictures bring no flat things of ground.py.
    gr = WORK / 'ground'
    gr.mkdir(exist_ok=True)
    out = DEST / 'sheets' / part
    subprocess.run([sys.executable, ART / 'pack.py', WORK / part / 's', gr, out], check=True)
    assert (out / 'palette.json').read_bytes() == (ART / 'out/palette.json').read_bytes()
    sprites = entries(out)
    size = sum(sheet.stat().st_size for sheet in out.glob('sheet*.webp'))
    shades = sum(key.endswith('_s') for key in sprites)
    print(part, len(sprites) - shades, 'pictures +', shades, 'shadows,', size, 'bytes')


def entries(folder):
    return json.loads((folder / 'sprites.json').read_text())


@lru_cache(None)
def sheet(folder, n):
    pal = np.array(json.loads((folder / 'palette.json').read_text()), np.uint8)
    with Image.open(folder / f'sheet{n}.webp') as im:
        return Image.fromarray(pal[np.asarray(im.convert('RGB'))[:, :, 0]])


@lru_cache(None)
def sprite(name):
    folder, (n, x, y, w, h, ax, ay) = index[name]
    return sheet(folder, n).crop((x, y, x + w, y + h)), ax, ay


def paste(im, name, x, y):
    part, ax, ay = sprite(name)
    im.alpha_composite(part, (round(x) - ax, round(y) - ay))


def ground_photo(name):
    return Image.open(WORK / (name + '.png')).convert('RGBA')


def write(im, name):
    im.convert('RGB').save(DEST / (name + '.png'))


class Scene:
    def __init__(self, view):
        self.im = ground_photo(view)
        self.cx, self.cy = VIEWS[view][:2]
        self.plots = {}
        self.objects = []

    def pos(self, x, y, up=0):
        a, b = x - self.cx, y - self.cy
        return self.im.width / 2 + 40 * (a - b), self.im.height / 2 + 20 * (a + b) - up

    def put(self, name, x, y, up=0, depth=0):
        self.objects.append((x + y + depth, name, x, y, up))

    def add(self, crop, stage, x, y, side=0, up=0):
        assert (x, y) not in self.plots, (x, y)
        variant = ((x * 4283 + y * 719 + 51 * x * y) % 17) % 2
        self.plots[x, y] = (crop, variant, side, up)
        if stage > 1:
            self.put(f'plot{crop}_{stage}_{variant}_{side}', x, y, up)

    def finish(self):
        for (x, y), (crop, v, side, up) in self.plots.items():
            pos = self.pos(x, y, up)
            paste(self.im, f'plot{crop}_1_{v}_{side}', *pos)
            for k, (dx, dy) in enumerate(((0, 1), (-1, 0), (0, -1), (1, 0))):
                if (x + dx, y + dy) not in self.plots:
                    paste(self.im, f'fieldedge_1_{v}_{k}', *pos)
        for _, name, x, y, up in sorted(self.objects, key=lambda row: row[0]):
            if name + '_s' in index:
                paste(self.im, name + '_s', *self.pos(x, y, up))
        for _, name, x, y, up in sorted(self.objects, key=lambda row: row[0]):
            paste(self.im, name, *self.pos(x, y, up))
        return self.im

    def farm(self, x, y, side=0, state=1, actions=ACTIONS, frame=0):
        self.put(f'farmhouse_{state}_0_{side}', x, y, depth=.12)
        for i, action in enumerate(actions):
            stage = (i + frame) % 4 + 1
            self.put(f'yard_{action}_work_{stage}_0_{side}', x, y, depth=.12)


# Each step removes one tile. A short return at the headland keeps the cutter
# beside the last cut, and a few bound sheaves wait for the carrier.
REAP = [(24,25), (25,25), (25,24), (24,24), (23,24), (23,23), (24,23), (25,23),
        (25,22), (24,22), (23,22), (24,21), (25,21), (25,20), (26,20), (26,21), (26,22),
        (27,22), (28,22), (28,21), (27,21), (27,20), (28,20), (29,20), (29,21)]


def farm_view(count, season, progress=None, pose=0):
    s = Scene(SEASONS[season])
    done = 6 if progress is None else progress
    # Broken corners leave a turning space for the plough. Keep one yard
    # and identical plots so the twelve pictures can be compared directly.
    for j, row in enumerate(('..WWWWW..', '.WWWWWWM.', 'WWWWWWMMM', 'WWW...MMM',
                             'WWW...MMM', '.WW...MMM', '.........', '.BBBBBBB.', '..BBBBB..')):
        for i, code in enumerate(row):
            if code == '.':
                continue
            x, y = 23 + i, 20 + j
            crop = 'wheat' if count == 1 or code == 'W' else 'millet' if count == 2 or code == 'M' else 'beans'
            stage = {'wheat': (4, 6, 7, 8), 'millet': (3, 5, 6, 8), 'beans': (6, 7, 1, 8)}[crop][season]
            if season == 1 and crop == 'wheat':
                if (x, y) in REAP[:done]:
                    stage = 7
            if count == 2 and season == 0 and y >= 27 and x <= 26:
                stage = 1
            if season == 2:
                if crop == 'millet' and (x, y) in ((30, 25), (31, 25), (31, 24), (30, 24)):
                    stage = 7
                elif crop == 'wheat' and y >= 27 and x <= 25:
                    stage = 1
            s.add(crop, stage, x, y)
    # A few landmarks survive every change of season.
    s.put('cypress_1_0_0', 22.19, 25.14)
    s.put('cypress_1_1_0', 21.87, 25.61)
    s.put(f'fruit_{season + 1}_0_0', 31.67, 26.87)
    s.put(f'fruit_{season + 1}_1_0', 32.63, 26.98)
    s.put('olive_1_0_0', 24, 19.74)
    s.farm(27, 24, state=3 if season == 3 else 1, frame=season if progress is None else done,
           actions=(('feed', 'rest', 'smoke'), ('feed', 'hone', 'rest'), ('hone', 'smoke'), ('smoke',))[season])
    if season == 0:
        s.put('Pfieldhoe_3_0', 23.32, 24.59, depth=.8)
        s.put('PfarmerB_2_1', 30.27, 24.23)
        if count == 3:
            s.put('PwomanC_5_3', 27.01, 27.84)
        elif count == 2:
            s.put('Psow_4_1', 26.17, 27.36)
    elif season == 1:
        x, y = REAP[done - 1]
        nx, ny = REAP[done] if done < len(REAP) else (x, y + 1)
        direction = 3 if nx > x else 1 if nx < x else 0 if ny > y else 2
        reach = .22 + .04 * pose
        s.put(f'Pcut_{pose}_{direction}', x + reach * (nx - x), y + reach * (ny - y))
        if done >= 3:
            s.put(f'Pbind_{(done + pose) % 6}_3', 24.15, 25.11)
        if 4 <= done <= 10:
            step = 10 if progress is None else 3 * (done - 4) + pose // 2
            s.put(f'Parmful_{step % 8}_3', 24.24 + step / 8, 26.08)
        for k in (1, 3, 7, 9, 12, 17, 21):
            if k + 1 < done:
                s.put(f'shocks_1_0_{k%4}', *REAP[k])
    elif season == 2:
        if count != 2:
            s.put('Pplough_3_3', 25.22, 27.61)
        else:
            s.put('PfarmerC_4_1', 25.17, 26.04)
        if count > 1:
            s.put('Pcut_3_1', 30.04, 24.74)
            s.put('Parmful_5_1', 29.52, 26.06)
    else:
        s.put('PmanD_6_1', 27.53, 26.09)
        if count == 3:
            s.put('Pfieldhoe_5_1', 26.82, 27.33)
    return s.finish()


def river(wet, frame=0):
    s = Scene('wet' if wet else 'dry')
    for x in range(15, 23):
        if x not in (18, 19):
            s.add('barley' if x < 19 else 'vegetables', 5 if wet else 2, x, 35, up=36)
        if 16 <= x <= 18 or 20 <= x <= 21:
            s.add('barley' if x < 19 else 'vegetables', 5 if wet else 2, x, 33, up=36)
    s.put('fieldplanks_1_0_1', 19, 34, 36)
    s.put(f'treadpump_{frame + 2 if wet else 1}_0_0', 18.5, 35.5)
    s.put('olive_1_0_0', 14.11, 34.78, 36)
    s.put('cypress_1_1_0', 14.29, 33.44, 36)
    s.put('olive_1_1_0', 23.04, 34.84, 36)
    s.put('PwomanC_2_3', 16.56, 34, 36)
    s.put('Pboy_6_3', 16.96, 33.97, 36)
    s.put('Pfieldhoe_4_3', 21.27, 35, 36)
    return s.finish()


def town():
    s = Scene('town')
    s.farm(25, 24, frame=1)
    s.farm(31, 28, 2, actions=('feed', 'rest'), frame=3)
    s.farm(36, 24, 3, actions=('hone', 'smoke'))
    for crop, step, x0, x1, y0, y1, side in (
        ('wheat', 6, 22, 27, 20, 22, 0), ('wheat', 6, 22, 27, 27, 29, 0),
        ('millet', 5, 29, 33, 22, 25, 1), ('beans', 7, 29, 29, 27, 29, 1),
        ('vegetables', 6, 33, 33, 27, 29, 0), ('vegetables', 5, 35, 36, 27, 29, 0),
        ('barley', 7, 35, 39, 21, 22, 1), ('wheat', 6, 38, 39, 23, 25, 0),
        ('vegetables', 6, 20, 22, 32, 34, 0), ('millet', 4, 15, 17, 32, 35, 1)):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if (x, y) in ((22, 20), (22, 29), (29, 22), (35, 21), (39, 21), (22, 34)):
                    continue
                stage = 7 if crop == 'wheat' and x < 25 and y >= 27 else step
                s.add(crop, stage, x, y, side, 36 if y >= 32 else 0)
    s.put('treadpump_6_0_0', 18.5, 35.5)
    for x, y in ((22.82, 27.1), (23.93, 28.78), (35.13, 21.82), (38.19, 21.46)):
        s.put('shocks_1_0_0', x, y)
    for name, x, y in (('Pcut_3_3', 24.48, 27.75), ('Pbind_2_0', 23, 28.7),
                       ('Parmful_4_1', 23.01, 26), ('Pfieldhoe_1_0', 32.65, 24.41),
                       ('PfarmerC_4_2', 21, 28.93), ('PwomanC_4_3', 20.48, 26.02),
                       ('Pboy_7_3', 20.06, 26.03), ('PmanD_5_0', 16, 24.3),
                       ('PsackB_5_1', 30.86, 26), ('Poxcart_3_3', 26.86, 26),
                       ('Pdog_walk_2_1', 18.26, 26), ('Pplough_7_3', 37.01, 21.36),
                       ('PwomanE_0_3', 24, 26), ('PfarmerB_5_3', 34.88, 26)):
        s.put(name, x, y)
    for x, y, tree in ((22, 23, 'cypress_1_0_0'), (23.26, 23.06, 'cypress_1_1_0'),
            (30, 20, 'olive_1_1_0'), (29, 20, 'olive_1_0_0'), (31, 20, 'olive_1_0_0'),
            (40, 24, 'cypress_1_0_0'), (40, 25, 'cypress_1_1_0'), (24, 31, 'olive_1_1_0'),
            (24.93, 31.03, 'olive_1_0_0'), (28, 32, 'oak_1_1_0'), (27.4, 33, 'olive_1_1_0')):
        s.put(tree, x, y)
    s.put('Pfieldhoe_2_0', 21.17, 32.65, 36)
    return s.finish()


def cycle(frames, durations, name):
    frames = [im.convert('RGB') for im in frames]
    frames[0].save(DEST / (name + '.webp'), save_all=True, append_images=frames[1:],
                   lossless=True, duration=durations, loop=0)


def proofs(part):
    # All contact sheets are at one game pixel per pixel. Each row reads left to right.
    grass = ground_photo('grass')
    if part == 'yard':
        im = grass.crop((40, 35, 1080, 695))
        for row, (state, actions) in enumerate(((1, ACTIONS), (2, ()), (3, ('smoke',)), (1, ACTIONS))):
            for side in range(4):
                x, y = 130 + side * 260, 100 + row * 165
                base = f'farmhouse_{state}_0_{side}'
                paste(im, base + '_s', x, y)
                paste(im, base, x, y)
                for j, action in enumerate(actions):
                    paste(im, f'yard_{action}_work_{(j + row) % 4 + 1}_0_{side}', x, y)
        write(im, 'yard')
        frames = []
        for f in range(16):
            im = grass.crop((270, 245, 814, 447))
            for x, side in ((142, 0), (402, 3)):
                for tail in ('_s', ''):
                    paste(im, f'farmhouse_1_0_{side}{tail}', x, 114)
                for action, i in zip(ACTIONS, (min(f, 3) if f < 6 else 0,
                        (f // 2) % 4, min(3, f // 3), (f // 2) % 4)):
                    paste(im, f'yard_{action}_work_{i + 1}_0_{side}', x, 114)
            frames.append(im)
        cycle(frames, 240, 'yard-life')
    if part == 'hands':
        im = grass.crop((300, 240, 940, 792))
        jobs = (('fieldhoe', 6), ('sow', 8), ('cut', 6), ('bind', 6), ('armful', 8))
        for j, (name, count) in enumerate(jobs):
            for side in range(4):
                for i in range(3):
                    paste(im, f'P{name}_{i * count // 3}_{side}', 34 + 158 * side + 46 * i, 57 + 106 * j)
            for i in range(count):
                paste(im, f'P{name}_{i}_0', 112 + 57 * i, 97 + 106 * j)
        write(im, 'hands')
        # Three walking cycles cover three tiles. The workers who stay put
        # finish four movements in the same time.
        strip = grass.crop((115, 290, 1015, 430))
        for j, stages in enumerate(((2, 2, 2), (1, 1, 1), (7, 7, 6), (7, 7, 7), (7, 7, 7))):
            for k, stage in zip((-1, 0, 1), stages):
                for f in (1, stage) if stage > 1 else (1,):
                    paste(strip, f'plotwheat_{f}_{k % 2}_0', 90 + j * 180 + k * 40, 78 + k * 20)
        frames = []
        for f in range(24):
            im = strip.copy()
            for j, (name, count) in enumerate(jobs):
                step = (f - 11.5) / 8 if count == 8 else .29 if name == 'cut' else 0
                paste(im, f'P{name}_{f % count}_3', 90 + j * 180 + step * 40, 78 + step * 20)
            frames.append(im)
        cycle(frames, 155, 'field-work')
    if part == 'pump':
        im = grass.crop((280, 80, 1000, 530))
        for j, f in enumerate((1, 2, 6)):
            for side in range(4):
                for tail in ('_s', ''):
                    paste(im, f'treadpump_{f}_0_{side}{tail}', 92 + side * 179, 107 + 150 * j)
        write(im, 'pump')
    if part == 'crops':
        im = grass.crop((30, 30, 1182, 830))
        for j, crop in enumerate(CROPS):
            for v in range(2):
                for f in range(1, 9):
                    x, y = 72 + 144 * (f - 1), 54 + j * 159 + v * 66
                    for a in (1, f) if f > 1 else (1,):
                        paste(im, f'plot{crop}_{a}_{v}_0', x, y)
        write(im, 'crops')
        im = grass.crop((0, 0, 1200, 880))
        for j, crop in enumerate(CROPS):
            for side in range(4):
                x, y = 144 + side * 300, 89 + j * 174
                for a in (1, 6):
                    for i, k in sorted(((i, k) for i in range(-1, 2) for k in range(-1, 2)), key=sum):
                        paste(im, f'plot{crop}_{a}_{(i*k+k)%2}_{side}', x + (i-k)*40, y + (i+k)*20)
        write(im, 'joins')


def gallery():
    """A local viewing page. The PNGs and animated proofs work alone too."""
    page = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The fields of Arretium</title>
<style>
body{color:#362b21;background:#faf8f3;margin:32px auto 80px;padding:0 12px;width:fit-content;
 max-width:calc(100% - 24px);font:16px/1.45 system-ui}
main{width:1200px;max-width:100%;text-align:center}
h1,h2{font:normal 36px/1.2 Georgia,serif;margin:38px 0 16px}
h2{font-size:28px;margin-top:56px} a{color:#763c2a;text-underline-offset:3px}
img{display:block;max-width:100%;height:auto;margin:14px auto}
p{margin:8px 0 14px}nav{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:10px 0}
button{color:inherit;background:transparent;font:inherit;border:1px solid #c9bcaa;padding:5px 14px;
 cursor:pointer;border-radius:4px}button[aria-pressed=true]{background:#494f34;color:white;border-color:#494f34}
figure{margin:0}figcaption{margin-bottom:26px}details{margin:24px auto;text-align:center}
summary{cursor:pointer;color:#763c2a}
</style><main><h1>The fields of Arretium</h1>
<a href="town.png"><img src="town-half.png" alt="Three farms between the town and the river"></a>
<p><a href="town.png">Open the town at game size</a></p>
<h2>One farmhouse through the year</h2>
<nav aria-label="Crops" id="crops"></nav><nav aria-label="Season" id="season"></nav>
<a id="still" href="3-summer.png"><img id="farm" src="3-summer.png" alt="Summer harvest"></a>
<details><summary>Watch the sickle move through the wheat</summary>
<img loading="lazy" src="harvest.webp" alt="Wheat cut one plot at a time"></details>
<h2>One level above the river</h2>
<nav aria-label="Water" id="water"></nav>
<img id="bank" src="wet.png" alt="A treadwheel supplies two fields over the bank">
<p>Two people tread a wheel with boxes on its rim. The trough feeds the ditch under the street.</p>
<h2>Four sides of the yard</h2>
<p>In use, empty, in winter and at work again.</p>
<img loading="lazy" src="yard.png" alt="The three states of the farm from four sides">
<details><summary>Watch the yard</summary><img loading="lazy" src="yard-life.webp" alt="Hens eat, a sickle is honed and the dog settles"></details>
<h2>Five crops</h2>
<p>Wheat, barley, millet, beans and vegetables. Each pair shows six stages, stubble and winter.</p>
<img loading="lazy" src="crops.png" alt="Two variants of each crop">
<details><summary>Compare nine same-crop tiles from each side</summary>
<img loading="lazy" src="joins.png" alt="Joined crops at full size"></details>
<h2>Field hands</h2>
<p>Hoeing, sowing, cutting, tying and carrying.</p>
<img loading="lazy" src="field-work.webp" alt="Five field tasks at game size">
<img loading="lazy" src="hands.png" alt="Workers in four directions and the steps in each movement">
<h2>The lift</h2>
<p>At rest and in two steps of the turn.</p>
<img loading="lazy" src="pump.png" alt="The treadwheel and trough from four sides">
</main>
<script>
function choice(id,labels,start,select){
 const nav=document.getElementById(id);
 labels.forEach((text,i)=>{
  const button=document.createElement('button');
  button.textContent=text;button.setAttribute('aria-pressed',String(i===start));
  button.onclick=()=>{ for(const other of nav.children)other.setAttribute('aria-pressed',String(other===button));select(i); };
  nav.append(button);
 });
}
let count=3,season=1;
const seasons=['Spring','Summer','Autumn','Winter'];
const combinations=['Wheat','Wheat and millet','Beans, wheat and millet'];
function display(){
 const file=count+'-'+seasons[season].toLowerCase()+'.png';
 const im=document.getElementById('farm');
 im.src=file; im.alt=combinations[count-1]+' in '+seasons[season].toLowerCase();
 document.getElementById('still').href=file;
}
choice('crops',combinations,2,i=>{count=i+1;display()});
choice('season',seasons,1,i=>{season=i;display()});
choice('water',['Dry','Wet','Watch the wheel'],1,i=>{
 const im=document.getElementById('bank');
 im.src=['dry.png','wet.png','treading.webp'][i];im.alt=i?'Two workers lift water to the fields':'Dry ditches and an idle wheel';
});
</script></html>"""
    (DEST / 'index.html').write_text(page)


def show(names):
    for folder in [ART / 'out', *((DEST / 'sheets').glob('*'))]:
        if (folder / 'sprites.json').exists():
            index.update({k: (folder, v) for k, v in entries(folder).items()})
    for part in names or PARTS:
        proofs(part)
    if names:
        return
    for n in range(1, 4):
        for j, season in enumerate(SEASONS):
            write(farm_view(n, j), f'{n}-{season}')
    write(river(False), 'dry')
    write(river(True), 'wet')
    cycle([river(True, i) for i in range(8)], 210, 'treading')
    cycle((farm_view(3, 1, i, pose) for i in range(1, len(REAP) + 1) for pose in (0, 2, 4)),
          210, 'harvest')
    im = town()
    write(im, 'town')
    write(im.resize((im.width // 2, im.height // 2), Image.Resampling.BOX), 'town-half')
    gallery()


index = {}
if __name__ == '__main__':
    command, *names = sys.argv[2:]
    if command == 'ground':
        ground(names)
    elif command == 'show':
        show(names)
    else:
        for part in names or PARTS:
            {'render': render, 'reduce': reduce, 'pack': pack}[command](part)

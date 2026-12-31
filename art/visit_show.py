"""Private proof for the three visits. After bun run build, from the project root:
    turn.sh python3 art/visit_show.py DEST ground
    turn.sh python3 art/visit_show.py DEST draw [part [figure ...]]
    turn.sh python3 art/visit_show.py DEST show
DEST must be a dedicated directory outside the checkout. Draw also packs.
"""
import json
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ART = Path(__file__).resolve().parent
OUT = ART / 'out'
DEST = Path(sys.argv[1]).resolve()
assert ART.parent not in (DEST, *DEST.parents)
WORK = DEST / 'work'
WORK.mkdir(exist_ok=True, parents=True)
PARTS = {
    'comum': 'silverwolf hound smith smithy drift vapour',
    'crossroads': 'hearthcake',
    'pisae': 'mooring towline stranger wetfeet votive spray coaster',
    'arretium': 'viper fieldmouse grainkeeper drawback startled sill castskin milk masonseal',
}
BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender'


# The camera stays fixed from the first sign to the last. The shot is
# larger than each frame so houses at the edge cast their full shadows.
VIEWS = {
    'august': ('arretium-open', 18, 24, 8, 0),
    'september': ('arretium-open', 18, 24, 9, 0),
    'lagoon': ('river-mouth', 22.5, 46.5, 9, 3),
    'november': ('river-mouth', 22.5, 46.5, 11, 3),
    'snow': ('comum', 113, 72, 1, 0),
}
PHOTO = """
game.open(map,true); game.setSpeed(0);
await new Promise(r=>setTimeout(r,950));
const {town:t, view:v}=game, N=t.map.size;
t.state.tick=((month+9)%12)*840+148;
t.state.money=100000;
const at=(x,y)=>x+N*y;
function street(x,y,dx,dy,len,type){
 for(let i=0;i<len;i++)t.state.roads[at(x+i*dx,y+i*dy)]=type
}

function house(kind,x,y,q=1,floors=1){
 const b=t.place(kind,x,y);
 if(!b)throw Error([kind,x,y].join(' '));
 Object.assign(b,{live:true,q,floors,site:0,staffed:true,calm:9});
 if(kind==='granary')b.stock.grain=412;
}
if(map==='arretium-open'){
 street(11,26,1,0,14,2);street(19,18,0,1,12,2);
 house('granary',16,23);house('plot',14,24,2,2);house('plot',20,21,2);house('plot',20,23,1);house('plot',15,27,3,2);house('plot',20,27,2);
}else if(map==='comum'){
 street(103,72,1,0,21,1);street(115,66,0,1,11,2);
 for(let [x,y,q,f] of [[108,70,2,2],[110,70,3,2],[113,68,1,2],[116,70,3,2],[108,73,3,1],[116,73,3,1]])house('plot',x,y,q,f);
}else{
 street(24,45,0,1,6,2);
 house('quay',22,46);
}
t.revision++;
v.reset();v.isPhoto=true;v.layers.signs.visible=false;v.layers.labels.visible=false;v.turn=turn;v.world.scale.set(1);
const [a,b]=turn?[cy+.5,N-cx-.5]:[cx+.5,cy+.5];
v.world.position.set(innerWidth/2-40*(a-b),innerHeight/2-20*(a+b));
const style=document.createElement('style');style.textContent='body *{visibility:hidden!important} #stage canvas{visibility:visible!important}';document.head.append(style);
game.refresh();
// The cast includes the dogs that lie down. Keep the usual street dogs
// out of this photograph so the same animal cannot also be sitting.
if(map==='comum'){
 await new Promise(r=>setTimeout(r,700));
 for(const {body,pose} of v.life.creatures.values())if(pose.startsWith('Pdog'))body.visible=false;
}
"""


def ground(names):
    for name in names or VIEWS:
        script = WORK / f'{name}.js'
        script.write_text('const [map,cx,cy,month,turn]=' + json.dumps(VIEWS[name]) + ';' + PHOTO)
        subprocess.run(['bun', 'tools/shot.ts', WORK / f'{name}.png', script,
                        '--size=800x520', '--wait=1100'], check=True)


def entries(path):
    return json.loads((path / 'sprites.json').read_text())


def folder(part):
    return DEST / 'sheets' / part


def draw(part, names):
    root = WORK / part
    root.mkdir(exist_ok=True)
    names = names or PARTS[part].split()
    assert set(names) <= set(PARTS[part].split())
    with (root / 'log').open('w') as log:
        subprocess.run([BLENDER, '-b', '--factory-startup', '--python-exit-code', '1',
                        '-P', ART / 'visits.py', '--', root / 'r', '0/1', *names],
                       check=True, stdout=log, stderr=subprocess.STDOUT)
    subprocess.run([sys.executable, ART / 'reduce.py', root / 'r', root / 's', '--changed'],
                   check=True, env={**os.environ, 'PARTS': '1'})


def pack(part):
    # A visitor brings no flat things of ground.py.
    stub = WORK / 'ground'
    stub.mkdir(exist_ok=True)
    subprocess.run([sys.executable, ART / 'visits.py', 'pack', WORK / part / 's', stub, folder(part)], check=True)
    assert (folder(part) / 'palette.json').read_bytes() == (OUT / 'palette.json').read_bytes()
    report(part)


def report(part):
    sprites = entries(folder(part))
    sprites.pop('land', None)
    sheets = {row[0] for row in sprites.values()}
    size = sum((folder(part) / f'sheet{i}.webp').stat().st_size for i in sheets)
    shadows = sum(k.endswith('_s') for k in sprites)
    print(part, len(sprites) - shadows, 'pictures,', shadows, 'shades,', size, 'bytes')


@lru_cache(None)
def page(path, n):
    pal = np.array(json.loads((path / 'palette.json').read_text()), np.uint8)
    with Image.open(path / f'sheet{n}.webp') as im:
        return Image.fromarray(pal[np.asarray(im.convert('RGB'))[:, :, 0]])


@lru_cache(None)
def pic(name):
    path, (n, x, y, w, h, ax, ay) = index[name]
    return page(path, n).crop((x, y, x + w, y + h)), ax, ay


def paste(im, name, x, y, opacity=1):
    part, ax, ay = pic(name)
    if opacity != 1:
        part = part.copy()
        part.putalpha(part.getchannel('A').point(lambda a: round(a * opacity)))
    im.alpha_composite(part, (round(x) - ax, round(y) - ay))


def proof(part):
    names = [k for k in entries(folder(part)) if k != 'land' and not k.endswith('_s')]
    rows = sorted({k.rsplit('_', 1)[0] for k in names})
    stride = max(80, max(pic(k)[0].width for k in names) + 14)
    lines = []
    for name in rows:
        views = [pic(f'{name}_{side}')[0] for side in range(4)]
        height = max(52, max(view.height for view in views) + 14)
        lines.append((name, views, height))
    im = Image.new('RGBA', (116 + 4 * stride, sum(line[2] for line in lines)), '#c4b695')
    pen = ImageDraw.Draw(im)
    top = 0
    for name, views, height in lines:
        pen.text((6, top + height // 2 - 6), name.removeprefix('P'), fill='#302921')
        for side, view in enumerate(views):
            x = 116 + side * stride + (stride - view.width) // 2
            im.alpha_composite(view, (x, top + (height - view.height) // 2))
        top += height
    im.save(folder(part) / 'proof.png')


# Pixel positions on the three fixed photographs. No painted scenery.
WIDTH, HEIGHT = 264, 176
CENTRES = {'arretium': (411, 254), 'pisae': (301, 282),
           'comum': (407, 244), 'crossroads': (424, 258)}


def photo(name):
    with Image.open(WORK / f'{name}.png') as im:
        return im.convert('RGBA')


def light(im, scene, i):
    # The town already tints its sheets by season. Use a single exposure
    # here for actors and land, with local warmth only at a physical flame.
    x, y = CENTRES[scene]
    left, top = x - WIDTH // 2, y - HEIGHT // 2
    rgb = np.asarray(im.crop((left, top, left + WIDTH, top + HEIGHT)).convert('RGB'), float)
    yy, xx = np.mgrid[top:top + HEIGHT, left:left + WIDTH]
    lamp = None
    if scene == 'arretium':
        gain, sky = (1.1, .95, .76), (6, 3, 5)
        if i == 5:
            gain, sky = (1.02, .99, .9), (3, 3, 4)
    elif scene == 'pisae':
        gain, sky = (.75, .73, .78), (6, 9, 21)
        if i == 5:
            gain, sky = (.52, .6, .69), (10, 11, 19)
            lamp = (304, 255, 18)
    else:
        gain, sky = (.75, .77, .83), (6, 8, 16)
        if scene == 'crossroads':
            gain, sky = (.56, .57, .68), (7, 9, 16)
            lamp = (463, 242, 32)
        elif i == 4:
            lamp = (441, 220, 16)
    result = rgb * gain + sky
    # In the last sun the buildings frame a bright lane. After dusk
    # the shaded verges fall away before the pale road and the sea.
    if scene == 'arretium' and i != 5:
        lane = np.clip((yy + .5 * xx - 430) / 38, 0, 1)
        result *= (.79 + .26 * lane)[..., None]
    if scene == 'pisae':
        fog = np.clip((293 - yy) / 89, 0, 1) ** 2 * np.clip((374 - xx) / 109, 0, 1)
        result += fog[..., None] * ((173, 180, 193) - result) * .68
    if scene in ('comum', 'crossroads'):
        # The last daylight reaches the strip between the two rows of eaves.
        result *= (.79 + .29 * np.exp(-((yy - xx * .5 - 57) / 42) ** 2))[..., None]
    fade = ((xx - x) / 164) ** 2 + ((yy - y) / 119) ** 2
    result *= (1 - .24 * fade)[..., None]
    if lamp:
        x0, y0, radius = lamp
        heat = np.exp(-np.hypot(xx - x0, yy - y0) / radius)[..., None]
        result += heat * (rgb * (.74, .28, -.16) + (56, 20, 2))
    return Image.fromarray(np.uint8(np.clip(result, 0, 255)))


def arretium(i):
    im = photo('september' if i == 5 else 'august')
    paste(im, 'oak_2_0_0' if i == 5 else 'oak_1_0_0', 294, 360)
    paste(im, 'Psill_%d_3' % (i >= 4), 410, 267)
    if i == 5:
        paste(im, 'Pcastskin_0_3', 427, 255)
        paste(im, 'Pmilk_0_0', 402, 280)
        paste(im, 'PsackB_2_1', 372, 308)
        paste(im, 'PwomanD_5_0', 468, 248)
        return im
    paste(im, 'PmanD_0_0', 489, 226)
    paste(im, 'PwomanC_0_0', 507, 231)
    paste(im, 'Pstartled_%d_0' % (i > 0), 477 if not i else 501, 255)
    paste(im, 'Pdrawback_%d_2' % (i > 0), 437 if not i else 447, 300 if not i else 312)
    paste(im, 'PmanA_0_2', 410, 317)
    paste(im, 'Pgrainkeeper_%d_2' % (i >= 2), 381, 290)
    if i == 0:
        paste(im, 'Pfieldmouse_0_0', 418, 282)
    elif i < 4:
        pose, x, y = [(0, 457, 255), (1, 441, 268), (3, 418, 260)][i - 1]
        paste(im, f'Pviper_{pose}_0', x, y)
    else:
        paste(im, 'Pmasonseal_0_1', 424, 275)
    return im


def pisae(i):
    im = photo('november' if i == 5 else 'lagoon')
    # Low banks of mist cross only the water. Use the game's haze sprites.
    for j in range(42):
        paste(im, 'haze_%d' % (j % 3), 105 + j * 31 % 136 + i * 3,
              203 + j * 53 % 164, .082 if i != 5 else .15)
    paste(im, 'quay_3_0_0' if i == 5 else 'quay_2_0_0', 400, 260)
    if i < 5:
        paste(im, 'PmanF_0_0', 362, 242)
        paste(im, 'PwomanB_0_0', 401, 253)
        paste(im, 'Pboy_0_0', 390, 260)
        paste(im, f'Pbarge_full_{i%4}_3', (237, 236, 234, 233, 232)[i], (302, 298, 294, 294, 294)[i])
        if i < 2:
            paste(im, 'Pspray_0_0', 273, 323)
            paste(im, 'Pspray_0_1', 267, 319)
        paste(im, 'Ptowline_%d_0' % (i > 0), 301, 295)
    else:
        paste(im, 'Pbarge_full_3_3', 219, 321)
        paste(im, 'Pporter_4_2', 401, 258)
    if 1 <= i <= 3:
        paste(im, 'Pstranger_%d_0' % (i > 1), 338, 285)
    if i == 4:
        paste(im, 'Pwetfeet_0_2', 329, 260)
    paste(im, 'Pmooring_%d_0' % (i >= 2), 325, 289)
    if i == 5:
        paste(im, 'Pvotive_0_0', 309, 274)
        for j in range(10):
            paste(im, 'glint_%d' % (j % 3), 297 + j * 11 % 13, 288 + j * 4, .58 - .046 * j)
    if i == 3:
        paste(im, 'Pcoaster_0_3', 318, 383)
    return im


def winter(im):
    paste(im, 'oak_3_0_0', 301, 323)
    paste(im, 'oak_3_1_0', 498, 359)
    for x in (270, 310, 331, 384, 410, 456, 492, 532):
        paste(im, 'Pdrift_0_0', x, 215 + (x - 272) // 2 + x % 6)
        paste(im, 'Pdrift_0_2', x + 7, 175 + (x - 272) // 2 + x % 4)
    for x in (370, 399, 422, 447):
        paste(im, 'Pdrift_0_1', x, 398 - (x - 325) // 2)


def comum(i):
    im = photo('snow')
    winter(im)
    for suffix in ('_s', ''):
        paste(im, f'smithy_{max(1,i-2)}_0_0{suffix}', 480, 240)
    paste(im, 'gatepier_1_0_0', 344, 216)
    paste(im, 'gatearch_1_0_1', 328, 224)
    paste(im, 'Pdrift_0_1', 308, 237)
    paste(im, 'PwomanB_0_0' if i < 2 else 'PwomanB_0_3', 370, 220)
    paste(im, 'PmanE_0_0' if i < 3 else 'PmanE_0_3', 391, 230)
    paste(im, 'PmanF_0_1', 486, 279)
    if i < 5:
        x = (332, 360, 393, 422, 383)[i]
        paste(im, f'Psilverwolf_{(0,2,0,4,1)[i]}_{1 if i == 4 else 3}', x, 265 + (x - 400) // 2)
    for x in (267, 287, 303):
        paste(im, 'gwall_1_0_1', x, 232 + (312 - x) // 2)
    paste(im, 'gatepier_1_0_0', 312, 232)
    paste(im, 'Pdog_0_2' if i == 0 else 'Phound_0_2', 384, 285)
    paste(im, 'Pdog_1_1' if i < 2 else 'Phound_0_1', 457, 307)
    paste(im, 'PwomanE_0_2', 332, 265)
    paste(im, 'PmanA_0_2', 348, 281)
    paste(im, 'Pgirl_0_2', 362, 288)
    if i >= 4:
        paste(im, 'Psmith_0_0' if i == 4 else 'Psmith_0_2', 445, 267)
    if i == 5:
        paste(im, 'PbucketB_3_1', 484, 300)
        paste(im, 'Psplash_4_2', 411, 278)
        for j in range(15):
            paste(im, f'puff_{j % 4}', 415 + j * 13 % 44, 196 - j * 13 % 29, .16 + .035 * (j % 4))
        for x, y, side, a in [(443, 213, 1, .45), (459, 206, 3, .48), (427, 207, 0, .32)]:
            paste(im, f'Pvapour_0_{side}', x, y, a)
    return im


def crossroads(i):
    im = photo('snow')
    winter(im)
    paste(im, 'crossroads_1_0_0_s', 475, 250)
    paste(im, 'crossroads_1_0_0', 475, 250)
    paste(im, 'PmanD_2_3', 376, 248)
    paste(im, 'Pgirl_2_3', 393, 255)
    paste(im, 'Phearthcake_0_3', 435, 264)
    paste(im, 'Pboy_2_3', 412, 270)
    return im


# Each witness speaks once. The wider view never moves.
STORIES = {
    'arretium': ('Arretium', 'The snake at the granary', '“I felt my son go quite still.”',
                 (423, 273), 2, ['August. A mouse runs out.', 'They make room.', 'The keeper kneels.',
                 'Under the sill.', 'Fresh clay in the seam.', 'September. A skin on the peg.']),
    'pisae': ('The river mouth', 'The boatman nobody knows', '“I counted the crew twice.”',
              (324, 268), 2, ['September. The bow swings in.', 'Bare feet on the boards.', 'The rope holds.',
              'A sail goes by.', 'Four wet prints. Then nothing.', 'November. They light a lamp.']),
    'comum': ('Comum', 'The wolf at the gate', '“He passed every other door.”',
              (406, 251), 2, ['Dusk at the gate.', 'The dogs lie down.', 'Right down the middle.',
              'One door.', 'Heat under the beam.', 'Water on hot tiles.']),
}


def detail(frame, key, i):
    # Follow the wolf in from the gate. The last close-ups look up at
    # the peg and at the steam, well above the animals' paths.
    focus = {('comum', 0): (349, 232), ('comum', 1): (376, 246),
             ('comum', 5): (442, 210), ('arretium', 5): (422, 249)}
    x, y = focus.get((key, i), STORIES[key][3])
    cx, cy = CENTRES[key]
    left = x - cx + WIDTH // 4
    top = y - cy + HEIGHT // 4
    return frame.crop((left, top, left + WIDTH // 2, top + HEIGHT // 2)).resize(
        (WIDTH, HEIGHT), Image.Resampling.NEAREST)


def owner_sheet():
    gap, pad, row = 8, 36, 276
    width = pad * 2 + 7 * WIDTH + 6 * gap + 16
    book = Image.new('RGB', (width, 3 * row + 30), 'white')
    pen = ImageDraw.Draw(book)
    fonts = Path('/System/Library/Fonts/Supplemental')
    title = ImageFont.truetype(str(fonts / 'Georgia.ttf'), 26)
    caption = ImageFont.truetype(str(fonts / 'Arial.ttf'), 15)
    quote = ImageFont.truetype(str(fonts / 'Georgia Italic.ttf'), 17)
    ink, grey = '#241f1a', '#5b554f'
    for j, (key, (town, story, voice, _, hero, lines)) in enumerate(STORIES.items()):
        y = 28 + j * row
        pen.text((pad, y), town, font=title, fill=ink)
        x = pad + pen.textlength(town, font=title) + 22
        pen.text((x, y + 9), story, font=caption, fill=grey)
        pen.text((width - pad, y + 6), voice, font=quote, fill=ink, anchor='ra')
        for i, line in enumerate(lines):
            x = pad + i * (WIDTH + gap)
            with Image.open(DEST / f'{key}-{i+1}.png') as frame:
                book.paste(frame, (x, y + 44))
            pen.text((x, y + 231), line, font=caption, fill=ink)
        x = width - pad - WIDTH
        with Image.open(DEST / f'{key}-{hero+1}.png') as frame:
            book.paste(detail(frame, key, hero), (x, y + 44))
        pen.text((x, y + 231), f'Picture {hero + 1} at twice the size', font=caption, fill=grey)
    book.save(DEST / 'visits.png', optimize=True)


def booklet():
    articles = []
    for key, (town, story, voice, _, hero, lines) in STORIES.items():
        buttons = ''.join(f'<button aria-label="Picture {i+1}" aria-pressed="{str(i == hero).lower()}"'
                          f' data-line="{line}">{i+1}</button>' for i, line in enumerate(lines))
        articles.append(f'''<article data-name="{key}">
  <section><h2>{town}</h2><p>{story}</p><blockquote>{voice}</blockquote>
  <div class="controls"><button class="play">Play</button>{buttons}</div></section>
  <figure><img src="{key}-{hero+1}.png" alt="{story}" width="264" height="176">
  <figcaption>{lines[hero]}</figcaption></figure>
  <figure><img src="{key}-detail-{hero+1}.png" width="264" height="176" alt="">
  <figcaption>Detail at 2×</figcaption></figure>
</article>''')
    html = '''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Three visits</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;padding:0 24px 48px;max-width:976px;background:white;color:#241f1a;font:16px/1.45 system-ui,sans-serif}
header,article{display:flex;justify-content:space-between;align-items:baseline;gap:24px}
header{margin:40px 0 24px} h1,h2{font:normal 40px/1.12 Georgia,serif;letter-spacing:-.03em;margin:0}
a,button{color:inherit;font:inherit}a{font-size:14px;text-underline-offset:4px}
article{border-top:1px solid #d5d0ca;padding:24px 0 22px;align-items:flex-start}
section{flex:1;min-width:276px}h2{font-size:27px}p{margin:5px 0 18px;font-size:15px}
blockquote{font:italic 17px/1.45 Georgia,serif;margin:0 0 12px;max-width:283px;min-height:50px;text-wrap:balance}
figure{margin:0;max-width:100%}img{display:block;image-rendering:pixelated;max-width:100%;height:auto}
figcaption{font-size:13px;margin-top:8px;color:#56504b}
.controls{display:flex;gap:3px}button{background:white;border:1px solid transparent;cursor:pointer;width:31px;height:32px;font-size:14px;padding:0;border-radius:4px}
.play{width:70px;border-color:#aaa39b;margin-right:5px}
button:hover{background:#eeeae6}button[aria-pressed=true]{color:white;background:#31281f}
button:focus-visible,a:focus-visible{outline:2px solid #81361e;outline-offset:2px}
@media(min-width:911px){article:last-child{padding-right:288px}}
@media(max-width:910px){body{max-width:640px}article{flex-wrap:wrap;gap:18px}section{flex-basis:100%}
blockquote{min-height:0;max-width:none}h1{font-size:34px}}
@media(max-width:600px){body{max-width:340px;padding-inline:16px}article,header{flex-direction:column;gap:16px}section{min-width:0}header{margin:24px 0}}
</style>
<header><h1>Three visits</h1><a href="visits.png">All three on one sheet</a></header>
<main>''' + '\n'.join(articles) + '''
<article><section><h2>At the crossroads</h2><p>A winter evening</p>
<blockquote>“My sister turns the cracked side to the wall.”</blockquote></section>
<figure><img src="crossroads-1.png" width="264" height="176" alt="A family carries a round cake to the little shrine."></figure></article>
</main>
<script>
let stopCurrent = () => {};
for (const row of document.querySelectorAll('[data-name]')) {
  const name = row.dataset.name;
  const [normal, detail] = row.querySelectorAll('img');
  const [play, ...buttons] = row.querySelectorAll('button');
  const line = row.querySelector('figcaption');
  let at = 0, timer = null, paused = false;
  function show(i) {
    at = i;
    normal.src = name + '-' + (i+1) + '.png';
    detail.src = name + '-detail-' + (i+1) + '.png';
    line.textContent = buttons[i].dataset.line;
    buttons.forEach((b,j) => b.setAttribute('aria-pressed',j===i));
  }
  function stop() {
    clearTimeout(timer);
    timer = null;
    paused = false;
    play.textContent = 'Play';
  }
  function step(i) {
    show(i);
    if (i === 5) {stop(); play.textContent = 'Replay'; return}
    play.textContent = 'Pause';
    const delay = [1650,1650,2300,1800,2550];
    timer = setTimeout(() => step(i+1), delay[i]);
  }
  play.onclick = () => {
    if (timer !== null) {
      stop(); paused = true; play.textContent = 'Resume';
    } else {
      const first = paused ? at : 0;
      stopCurrent(); stopCurrent = stop;
      step(first);
    }
  };
  buttons.forEach((button,i) => button.onclick = () => {stopCurrent(); stop(); show(i)});
}
</script></html>'''
    (DEST / 'index.html').write_text(html)


def compose():
    for scene in (arretium, pisae, comum, crossroads):
        key = scene.__name__
        frames = [light(scene(i), key, i) for i in range(1 if scene == crossroads else 6)]
        for i, frame in enumerate(frames):
            frame.save(DEST / f'{key}-{i+1}.png')
            if key in STORIES:
                detail(frame, key, i).save(DEST / f'{key}-detail-{i+1}.png')
        strip = Image.new('RGB', (3 * WIDTH + 8, 2 * HEIGHT + 4), 'white')
        for i, frame in enumerate(frames):
            strip.paste(frame, (i % 3 * (WIDTH + 4), i // 3 * (HEIGHT + 4)))
        strip.save(WORK / f'{key}-strip.png')


if __name__ == '__main__':
    command, *args = sys.argv[2:]
    if command == 'ground':
        ground(args)
    elif command in ('draw', 'pack'):
        for part in args[:1] or PARTS:
            if command == 'draw':
                draw(part, args[1:])
            pack(part)
    else:
        index = {name: (p, rec) for p in (OUT, *map(folder, PARTS))
                 if p.exists() for name, rec in entries(p).items()}
        if command == 'show':
            for part in PARTS:
                proof(part)
                report(part)
            compose()
            owner_sheet()
            booklet()
        elif command == 'proof':
            for part in args or PARTS:
                proof(part)

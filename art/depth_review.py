"""Compose the three light proof boards and a smoke loop from raw Blender files.

Run from the root with python3 art/depth_review.py RAW_DIRECTORY BOARD_DIRECTORY.
No sheet is written. Positions are relative to the ground centre or the feet.
"""
from functools import lru_cache
import json
from math import sin, tau
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from depth_trial import BUILDINGS, HEIGHTS, PEOPLE
from detail_finish import PALETTE, closest
from home_review import Sheets
from reduce import face_notes, lab, shadow, sprite

ROOT = Path(__file__).resolve().parents[1]
PAPER, INK, SOFT, FIELD = '#fcfaf5', '#282922', '#595c50', '#c4cba9'
FONT = Path('/System/Library/Fonts/Supplemental')
FLOOR = (140, 216)
CANVAS = (340, 280)


def bun(*args):
    return subprocess.check_output(['bun', *args], cwd=ROOT)


def zoom(im, scale):
    return im.resize((im.width*scale, im.height*scale), Image.Resampling.NEAREST)


def text(im, x, y, label, size=20, serif=False, anchor='lm', fill=INK):
    font = ImageFont.truetype(str(FONT / ('Georgia.ttf' if serif else 'Arial.ttf')), size)
    ImageDraw.Draw(im).text((x, y), label, font=font, anchor=anchor, fill=fill)


def paint(rgb):
    # Keep one cool step in the creases and a warm, printable plaster white.
    level = rgb.mean(1, keepdims=True)
    cool = np.clip((98-level)/68, 0, 1)
    rgb = rgb*(1-.23*cool) + cool*[10, 9, 23]
    rgb += np.maximum(0, 1-abs(level-151)/104)*[23, 21, 17]
    rgb = np.minimum(rgb, [245, 234, 212])
    return PALETTE[closest(lab(rgb), 1.28), :3]


def face(pixels, path):
    with Image.open(path) as im:
        notes = face_notes(im)
    assert len(notes) == 1, path
    skin, cells, _, eye = notes[0]
    assert len(cells) >= 4, (path, cells)
    # A single pupil in the visible cheek. Never paint across a brim or load.
    for x, y in cells:
        pixels[y, x, :3] = (244, 175, 135) if skin != 'skinD' else (211, 161, 121)
    x, y = min(cells, key=lambda p: sum((a+.5-b)**2 for a, b in zip(p, eye)))
    pixels[y, x, :3] = (42, 29, 23)


def plume(phase):
    """Continuous rising ribbons. A full cycle takes 4.34 seconds like the seven old puffs."""
    y, x = np.mgrid[0:64, 0:80]
    t = (63-y)/63
    wave = tau*(1.6*t-phase)
    centre = 17 + 34*t**1.87 + t*(2.5*np.sin(wave)+1.8*np.sin(2*wave+.8))
    width = 2.45 + 8.6*t + t*(1.5*np.sin(2*wave+1.4)+.86*np.cos(3*wave))
    offset = (x-centre)/width
    density = np.exp(-.69*offset**2)
    curl = np.sin(offset*2.4+wave+tau*.4*t)*.11
    density *= .87+curl+.09*np.cos(2*wave+.5*offset)
    alpha = np.clip(density*(1-t**1.4)**1.43 * np.minimum(1, (t+.024)*32), 0, 1)
    light = np.clip(.11+.68*t+.12*abs(offset)+curl, 0, 1)
    colours = [22, 18, 35] + light[..., None]*[142, 131, 135]
    return Image.fromarray(np.dstack((colours, alpha*255)).astype(np.uint8))


def patch_smoke(im, trial, here, phase=0):
    x, y = FLOOR[0], FLOOR[1]-56
    if trial:
        im.alpha_composite(plume(phase), (x-17, y-63))
        return
    # Match the positions, opacity and existing puff tint in src/view/effects.ts.
    for i in range(7):
        p = (phase+i/7+.3) % 1
        size = min(3, int(p*4+1.4))
        puff = np.array(here(f'puff_{size}')[0])
        puff[..., :3] = puff[..., :3]*np.array([220, 214, 204])/255
        puff[..., 3] = puff[..., 3]*.65*(1-p)*min(1, p*8)
        im.alpha_composite(Image.fromarray(puff), (round(x+p*p*22+sin(p*7+i)*2-3-size), round(y-p*46-4-size)))


class Proof:
    def __init__(self, raw):
        self.raw = raw
        self.today = Sheets(ROOT/'art/out')
        query = [f'{name}_{side}' for _, name, _, side in BUILDINGS.values()]
        script = """import {bookParts, groundPalette} from './src/ui/handbook/bookArt';
        const names = JSON.parse(process.argv[1]);
        console.log(JSON.stringify([Object.fromEntries(names.map(n=>[n, bookParts(n)])), [...groundPalette()]]));"""
        self.layers, palette = json.loads(bun('-e', script, json.dumps(query)))
        self.palette = np.array(palette, np.uint8).reshape(-1, 16, 4)

    @lru_cache(None)
    def asset(self, name):
        pixels, ax, ay = self.today.read(name)
        return Image.fromarray(pixels), ax, ay

    def place(self, canvas, name, x, y):
        piece, ax, ay = self.asset(name)
        canvas.alpha_composite(piece, (x-ax, y-ay))

    @lru_cache(None)
    def building(self, key, trial, smoke=True):
        _, old, size, side = BUILDINGS[key]
        name = f'{old}_{side}'
        body, shade = (Image.new('RGBA', CANVAS) for _ in range(2))
        x, y = FLOOR
        if trial:
            stem = f'depth_{key}_1_0_{side}'
            raw = self.raw / (stem + '.png')
            part = Image.fromarray(sprite(raw, sharpen=.54, finish_colour=paint))
            dark = Image.fromarray(shadow(self.raw / (stem + '_s.png')))
            for layer, piece in ((body, part), (shade, dark)):
                bottom = piece.height - size*20 - 20
                layer.alpha_composite(piece, (x-piece.width//2, y-bottom))
        else:
            self.place(shade, name+'_s', x, y)
            for part in self.layers[name]:
                dx, dy = part['at']
                self.place(body, part['name'], x+dx, y+dy)
            if key == 'kiln':
                self.place(body, 'kiln_fire_1_0_0', x, y)
                self.place(body, 'kiln_work_3_0_0', x, y)
        if key == 'kiln' and smoke:
            patch_smoke(body, trial, self.asset)
        for layer in (body, shade):
            a, b, c, d = layer.getbbox()
            assert a > 0 and b > 0 and c < layer.width and d < layer.height, key
        return shade, body

    @lru_cache(None)
    def walker(self, key, height):
        im = Image.new('RGBA', (104, 80))
        if not height:
            self.place(im, PEOPLE[key][1], 48, 60)
        else:
            stem = f'Pdepth_{key}{height}_0_0_0'
            path = self.raw / (stem+'.png')
            pixels = sprite(path, sharpen=.67)
            face(pixels, path)
            a = Image.fromarray(pixels)
            b = Image.fromarray(shadow(self.raw / (stem+'_o.png')))
            for piece in (b, a):
                im.alpha_composite(piece, (48-piece.width//2, 0))
        return im

    @lru_cache(None)
    def patch(self, layer):
        data = np.frombuffer(bun('tools/patch.ts', str(layer)), np.uint8).reshape(480, 480)
        return self.palette[layer][data]

    def street(self, trial):
        # The same L-shaped road, seams, posts and passers-by in both scenes.
        width, height = 886, 460
        cx, cy = 429, 244

        def point(i, j):
            return round(cx+40*(i-j)), round(cy+20*(i+j))

        def road(i, j):
            return i == 0 or j == 0 or (i == 7 and j < 1) or (j == 7 and i < 1)

        y, x = np.mgrid[0:height, 0:width]
        u, v = (x-cx)%960, y-cy
        px, py = u%480, (v+240*(u>=480))%480
        ground = self.patch(0)[py, px]
        paving = self.patch(10)[py, px]
        im = Image.fromarray(ground)
        tile_y, tile_x = np.mgrid[0:40, 0:80]
        diamond = (abs(tile_x-39.5)+2*abs(tile_y-19.5)) < 40
        for i in range(-18, 18):
            for j in range(-18, 18):
                if not road(i, j):
                    continue
                x, y = point(i, j)
                dx, dy = x-40, y-20
                col = paving[(tile_y+dy).clip(0, height-1), (tile_x+dx).clip(0, width-1)]
                col[~diamond] = 0
                im.alpha_composite(Image.fromarray(col), (dx, dy))
                sides = ((1, 0), (0, 1), (-1, 0), (0, -1))
                edge = sum(1 << k for k, (a, b) in enumerate(sides) if not road(i+a, j+b))
                if edge:
                    im.alpha_composite(self.asset(f'kerb_{edge}')[0], (dx, dy))
        pieces = []

        def add(key, i, j):
            x, y = point(i, j)
            if key in BUILDINGS:
                shade, body = self.building(key, trial)
                pos = (x-FLOOR[0], y-FLOOR[1])
                im.alpha_composite(shade, pos)
            elif key in PEOPLE:
                body = self.walker(key, 38 if trial else 0)
                pos = (x-48, y-60)
            else:
                if key+'_s' in self.today.rows:
                    self.place(im, key+'_s', x, y)
                body, ax, ay = self.asset(key)
                pos = (x-ax, y-ay)
            pieces.append((i+j, body, pos))

        for key, i, j in [
            ('handsome', -1.5, 1.5), ('comfortable', -1.5, 3.5), ('watch', -1.5, -1.5),
            ('decent', 1.5, -1.5), ('goods', 3, -1), ('shrine', 4, -1), ('kiln', 5.5, -1.5),
            ('weaver_1_0_3', -1.5, 5.5), ('wellfine_1_0_0', 2, 2), ('garden_1_0_0', 1, 1),
            ('Poxcart_2_0', 0, 5.43), ('bench_1_0_0', 1, 3), ('Pdog_walk_2_2', 4.42, .03),
            # Keep the long log against open paving at the junction. The spear,
            # tray and jars also need clear space beside the shop fronts.
            ('woodman', .4, .01), ('watchman', .27, 1.27), ('matron', .36, 3.53),
            ('baker', 1.57, .36), ('seller', 3.32, .36), ('farmer', 6.53, .35),
            ('oak_1_0_0', 3, 5), ('plant_1_9_0', 2, 6), ('oak_1_0_0', 5, 3),
            ('plant_1_8_0', 3, 1), ('garden_1_2_0', 4, 1), ('garden_1_0_0', 1, 4),
            ('plant_1_6_0', 1, 5), ('plant_1_9_0', 5, 1), ('plant_1_8_0', 2, 1),
            ('plant_1_6_0', 1, 2), ('plant_1_4_0', 3, 2), ('plant_1_9_0', 2, 3),
            ('PwomanC_5_3', -3.475, 0), ('PmanA_4_3', 0, -5.087)]:
            add(key, i, j)
        for i in range(-9, 8):
            for j in range(-10, 9):
                if road(i, j) or (i > -3 and j > -3 and i < 7 and j < 7):
                    continue
                if -8 <= i <= -4 and -8 <= j <= -4 and i <= j:
                    add(f'plotwheat_6_{(i+j)%2}_0', i, j)
                elif (3*i+7*j)%5 < 3 and not (i == j or (i+j < -6 and abs(i-j) < 3)):
                    add(('oak_1_0_0', 'cypress_1_0_0', 'plant_1_8_0', 'pine_1_0_0')[(i+2*j)%4], i, j)
        for _, piece, pos in sorted(pieces, key=lambda item: item[0]):
            im.alpha_composite(piece, pos)
        return im


def tile(panel, piece, centre, baseline, scale, at=FLOOR):
    # A single anchor even when the new shadow is wider or a roof taller.
    box = piece.getbbox()
    p = zoom(piece.crop(box), scale)
    x = centre-(at[0]-box[0])*scale
    y = baseline-(at[1]-box[1])*scale
    assert min(x, y) >= 0 and x+p.width <= panel.width and y+p.height <= panel.height, (x, y, p.size, panel.size)
    panel.alpha_composite(p, (x, y))


def buildings(proof):
    rows = []
    for key, (title, _, size, _) in BUILDINGS.items():
        pair = [Image.alpha_composite(*proof.building(key, trial)) for trial in (False, True)]
        top = max(FLOOR[1]-p.getbbox()[1] for p in pair)
        bottom = max(p.getbbox()[3]-FLOOR[1] for p in pair)
        left = max(FLOOR[0]-p.getbbox()[0] for p in pair)
        right = max(p.getbbox()[2]-FLOOR[0] for p in pair)
        height = (top+bottom)*3+48
        row = Image.new('RGBA', (1800, height+62), PAPER)
        text(row, 2, 29, title, 26, True)
        text(row, 1797, 29, '1 tile' if size == 1 else '2 × 2 tiles', 18, anchor='rm', fill=SOFT)
        for j, (x, w, scale) in enumerate(((0, 236, 1), (242, 236, 1), (494, 650, 3), (1150, 650, 3))):
            cell = Image.new('RGBA', (w, height), FIELD)
            centre = (w+(left-right)*scale)//2
            tile(cell, pair[j%2], centre, (height+(top-bottom)*scale)//2, scale)
            row.alpha_composite(cell, (x, 62))
        rows.append(row)
    im = Image.new('RGBA', (1864, sum(r.height for r in rows)+184), PAPER)
    text(im, 32, 54, 'Seven buildings on the same plots', 39, True)
    for x, label in ((150, 'Today   ·   1×'), (392, 'Trial   ·   1×'), (851, 'Today   ·   3×'), (1507, 'Trial   ·   3×')):
        text(im, x, 119, label, 22, anchor='mm')
    y = 143
    for row in rows:
        im.alpha_composite(row, (32, y))
        y += row.height
    return im


def people(proof):
    # Use the complete back of the current goods stall at the same ground
    # position each time. The door faces the walker and stays unobstructed.
    im = Image.new('RGBA', (1880, 2224), PAPER)
    text(im, 32, 51, 'Six people beside the same door', 39, True)
    door = Image.new('RGBA', (146, 98))
    proof.place(door, 'goods_1_0_1_s', 41, 70)
    proof.place(door, 'goods_1_0_1', 41, 70)
    solid = np.asarray(door)[..., 3] == 255
    columns = ((32, 148, 1), (510, 442, 3))
    for start, w, scale in columns:
        for j, label in enumerate(('Today', 'Slim 32 px', 'Slim 38 px')):
            text(im, start+(w+6)*j+w//2, 114, f'{label}  ·  {scale}×', 17 if scale == 1 else 21, anchor='mm')
    for i, (key, (name, _)) in enumerate(PEOPLE.items()):
        y = 137+i*344
        text(im, 34, y+22, name, 23, True)
        for j, height in enumerate((0, *HEIGHTS)):
            walker = Image.new('RGBA', door.size)
            tile(walker, proof.walker(key, height), 103, 74, 1, (48, 60))
            assert not np.any(solid & (np.asarray(walker)[..., 3] == 255)), (key, height)
            group = Image.alpha_composite(door, walker)
            for start, w, scale in columns:
                panel = Image.new('RGBA', (w, 294), FIELD)
                panel.alpha_composite(zoom(group, scale), ((w-group.width*scale)//2, (294-group.height*scale)//2))
                im.alpha_composite(panel, (start+j*(w+6), y+43))
    return im


def streets(proof):
    pair = [proof.street(False), proof.street(True)]
    im = Image.new('RGBA', (1836, 2590), PAPER)
    text(im, 30, 52, 'The same street in May', 39, True)
    for index, street in enumerate(pair):
        name = ('Today', 'Trial with 38 px figures')[index]
        x = 26+898*index
        text(im, x, 113, name+'   ·   1×', 23)
        im.alpha_composite(street, (x, 143))
        y = 669+977*index
        text(im, 32, y-29, name+'   ·   2×', 23)
        im.alpha_composite(zoom(street, 2), (32, y))
    return im


def kiln_loop(proof, path):
    # Keep the fire and figure still so the plume can be judged on its own.
    shade, body = proof.building('kiln', True, smoke=False)
    background = Image.new('RGBA', CANVAS, FIELD)
    background.alpha_composite(shade)
    background.alpha_composite(body)
    frames = []
    for i in range(62):
        frame = background.copy()
        patch_smoke(frame, True, proof.asset, i/62)
        frames.append(zoom(frame.crop((38, 76, 254, 262)), 3).convert('RGB'))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=70, loop=0)


if __name__ == '__main__':
    raw, destination = map(Path, sys.argv[1:])
    proof = Proof(raw)
    for name, draw in [('depth', buildings), ('depth-people', people), ('depth-street', streets)]:
        board = draw(proof)
        assert board.width <= 1900
        board.convert('RGB').save(destination/(name+'.png'))
        print(name, board.size)
    kiln_loop(proof, destination/'depth-smoke.png')

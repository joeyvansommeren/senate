"""Measure and restore light per exposed surface, preserving the shade under fittings.

To measure a reference set once, run home_light.measure in Blender with and
without original=True. Use the original sheets for the reference colours.
python3 art/home_finish.py SHEETS OLD_MASKS NEW_MASKS OUTPUT_JSON
The saved numbers are stable across warm caches and full redraws.
"""
import json
import re
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from reduce import lab
from detail_finish import LAB, PALETTE, SURFACES, canvas, closest, expose
from paint import strongest, preserve
from home_views import CAP, body
from roof_steps import repainted

REFERENCE = Path(__file__).with_name('home_light.json')


def targets(folder, masks, revised):
    rows = json.loads((folder / 'sprites.json').read_text())
    palette = np.array(json.loads((folder / 'palette.json').read_text()), np.uint8)
    sheets = {}
    result = {}
    for file in sorted(masks.glob('*.npz')):
        key = file.stem
        s, x, y, w, h, ax, ay = rows[key]
        if s not in sheets:
            with Image.open(folder / f'sheet{s}.webp') as im:
                numbers = np.asarray(im)[..., 0]
            sheets[s] = numbers if len(palette) == 256 else numbers//2
        with np.load(file) as regions:
            lit, paint = regions['lit'], regions['paint']
            exterior = regions['visible'] != CAP
        with np.load(revised / file.name) as regions:
            new_lit = regions['lit']
        numbers = sheets[s][y:y+h, x:x+w]
        old = canvas(lit.shape, palette[numbers], ax, ay)
        opaque = old[..., 3] == 255
        row = {'accents': strongest(numbers, palette).tolist(),
               'picture': round(float(old[opaque, :3].mean()), 3)}
        if not exterior.all():
            for section, mask in (('exterior', exterior), ('cap', ~exterior)):
                row[section] = round(float(old[opaque & mask, :3].mean()), 3)
        for i, label in enumerate(SURFACES, 1):
            area = (lit == i) & opaque
            if area.any():
                matched = area & (new_lit == i)
                whole = old[area, :3].mean()
                paired = old[matched, :3].mean() if matched.any() else whole
                row[label] = [round(float(whole), 3), round(float(paired), 3)]
        if key.startswith(('home2_', 'home2s_')) and key.split('_')[2] == '0':
            for i, label in enumerate(('ochre', 'blue'), 1):
                area = (paint == i) & opaque
                if area.sum() >= 12:
                    row[label] = lab(old[area, :3]).mean(0)[1:].round(6).tolist()
        result[key] = row
    return result


def colour(image, path):
    """The geometry pass marks the lit surfaces, never the dark side of a wall."""
    path = Path(path)
    name, floor, _, _ = path.stem.rsplit('_', 3)
    exposed = body(name, int(floor))
    opaque = image[..., 3] == 255
    # Preserve the warm mid-tones. Cool only the deepest recesses, and
    # leave transparent pixels, lit lamps and the awning tint mask alone.
    rgb = image[opaque, :3].astype(float)
    if exposed or name.endswith('_roof'):
        level = rgb.mean(1, keepdims=True)
        cool = np.clip((82-level)/60, 0, 1)
        rgb = rgb*(1-.18*cool) + cool*[4, 5, 14]
        rgb += np.maximum(0, 1-abs(level-151)/104)*[18, 16, 12]
        rgb = np.minimum(rgb, [245,234,212])
    q = lab(rgb)
    ids = closest(q, .8 if exposed else 1.15)
    if exposed:
        target = json.loads(REFERENCE.read_text())[path.stem]
        with np.load(path.with_suffix('.npz')) as regions:
            lit, paint = regions['lit'][opaque], regions['paint'][opaque]
            shared = regions['shared'][opaque]
            cap = regions['visible'][opaque] == CAP
        raw = q.copy()
        protected = np.zeros(len(ids), bool)
        # Correct the two colour axes together. Keep local contrast and light.
        for i, label in enumerate(('ochre', 'blue'), 1):
            take = paint == i
            if label not in target or not take.any():
                continue
            protected |= take
            for step in range(4):
                mean = LAB[ids[take], 1:].mean(0) if step else q[take, 1:].mean(0)
                change = complex(*target[label])/complex(*mean)
                if step:
                    change = 1 + .6*(change - 1)
                tint = (q[take, 1]+1j*q[take, 2])*change
                q[take, 1], q[take, 2] = tint.real, tint.imag
                ids[take] = closest(q[take], 1.35)
            # Narrow blue shutters seen edge-on mix with their neutral frame.
            # Scaling a grey pixel cannot bring back the blue. Shift both
            # colour axes together, keeping the variation across the boards.
            if label == 'blue':
                want = np.array(target[label])
                best = np.linalg.norm(want - LAB[ids[take], 1:].mean(0))
                points = raw[take].copy()
                points[:, 1:] += want - points[:, 1:].mean(0)
                for _ in range(24):
                    if best <= .06 * np.linalg.norm(want):
                        break
                    candidate = closest(points, 2.4)
                    delta = want - LAB[candidate, 1:].mean(0)
                    if np.linalg.norm(delta) < best:
                        best = np.linalg.norm(delta)
                        ids[take] = candidate
                    points[:, 1:] += .85 * delta
        ids = preserve(ids, raw, PALETTE, np.asarray(target['accents']), protected)
        for i, label in enumerate(SURFACES, 1):
            take = lit == i
            # A roof takes the light of its own family, not of the old clay.
            if label not in target or not take.any() or (label == 'roof' and repainted(re.sub(r'(foot|mid|top|s)$', '', name))):
                continue
            whole, paired = target[label]
            ids[take], error = expose(q[take], ids[take], whole, .8, tolerance=.003,
                                      paired=paired, shared=shared[take])
            # A painted border can replace a narrow strip of dark stone.
            # When the two means still disagree, let the new strip take
            # more of the correction, keeping the old plaster in the sun.
            common = take & shared
            strip = take & ~shared
            if error > .018 and common.any() and strip.sum() > .05*take.sum():
                light = PALETTE[ids, :3].mean(1)
                ideal = (whole*take.sum() - paired*common.sum())/strip.sum()
                shift = np.clip(ideal - light[strip].mean(), -22, 22)
                ids[strip], _ = expose(LAB[ids[strip]], ids[strip], light[strip].mean()+shift, .8)
                rest = (whole*take.sum() - PALETTE[ids[strip], :3].mean()*strip.sum())/common.sum()
                ids[common], _ = expose(q[common], ids[common], .5*(rest+paired), .8)

        # Match direct light only. Restoring the previous picture mean
        # would wash out the shaded walls beneath balconies and eaves.
        if cap.any():
            ids[cap], _ = expose(q[cap], ids[cap], target['cap'], .8)
    image[opaque] = PALETTE[ids]
    return image


if __name__ == '__main__':
    folder, masks, revised, dest = map(Path, sys.argv[1:])
    data = targets(folder, masks, revised)
    dest.write_text('{\n' + ',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k, v in data.items()) + '\n}\n')
    print(len(data), 'views')

"""Measure the packed homes, their sunlight and the edge of a passing walker.

python3 art/home_review.py BEFORE AFTER OLD_MASKS NEW_MASKS RESULTS.csv
AFTER accepts either the final sheets or a directory of reduced CPU views. Use the same walkers on both sides.
"""
import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from detail_proof import measure
from detail_finish import SURFACES, canvas
from home_views import BODIES, NAMES
from paint import lch, lightness, shift
from reduce import lab


class Sheets:
    def __init__(self, path):
        self.path = path
        self.rows = json.loads((path / 'sprites.json').read_text())
        self.palette = np.array(json.loads((path / 'palette.json').read_text()), np.uint8)
        self.pages = {}

    def read(self, name):
        s, x, y, w, h, ax, ay = self.rows[name]
        if s not in self.pages:
            with Image.open(self.path / f'sheet{s}.webp') as im:
                numbers = np.asarray(im)[..., 0].copy()
            self.pages[s] = numbers if len(self.palette) == 256 else numbers//2
        return self.palette[self.pages[s][y:y+h, x:x+w]], ax, ay


class Reduced:
    """Read the loose render canvases with the same anchors as the packer."""
    def __init__(self, path, original):
        self.path = path
        # The whole tall house only provides a cast shadow to the game.
        self.rows = {file.stem for file in path.glob('*.png') if file.stem in original.rows}

    def read(self, name):
        with Image.open(self.path / (name+'.png')) as im:
            w, h = im.size
            foot = (h-190)//40*20+20
            return np.array(im.convert('RGBA')), w//2, h-foot


def figures(source):
    """Keep the contact shadow out of the four-connected, one-pixel silhouette."""
    edges = []
    for who in ('farmer', 'womanB', 'watchman', 'carrier_pottery'):
        im, ax, ay = source.read(f'P{who}_0_0')
        on = im[..., 3] == 255
        p = np.pad(on, 1)
        interior = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
        y, x = np.where(on & ~interior)
        edges.append((x-ax, y-ay, im[y, x, :3].mean(1)))
    # Traverse both road diamonds at one quarter, three eighths and half a
    # tile outside the 2x2 lot. The game places a walker by the feet.
    near = np.arange(50, 61, 5)
    along = np.arange(-40, 41, 4)
    u, v = np.meshgrid(near, along)
    dx = np.concatenate(((u+v).ravel(), (v-u).ravel()))
    dy = np.rint(np.concatenate(((u-v).ravel(), (v+u).ravel()))/2).astype(int)
    x, y, light = (np.concatenate(a) for a in zip(*edges))
    return x + dx[:, None], y + dy[:, None], light


def outlines(image, walls, walkers):
    h, w = walls.shape
    x, y, light = walkers
    x = x+w//2
    y = y+h-((h-190)//40*20+20)
    inside = (x >= 0) & (x < w) & (y >= 0) & (y < h)
    path, edge = np.where(inside)
    x, y = x[path, edge], y[path, edge]
    hit = walls[y, x]
    return abs(image[y[hit], x[hit], :3].mean(1)-light[edge[hit]])


def metrics(image):
    on = image[..., 3] > 0
    if not (on[:, 1:] & on[:, :-1]).any():
        return len(np.unique(image[on, :3], axis=0)), None, None
    return measure(image)


def summer_stack(source, key):
    """Same anchors and floor spacing as stack.ts. Keep the default cloth."""
    _, height, variant, side = key.split('_')
    suffix = f'_{variant}_{side}'
    lift = (int(height) - 2) * 20
    parts = [('home4foot_1', 0)]
    parts.extend(('home4mid_1', up) for up in range(0, lift, 20))
    parts.extend([('home4top_1', lift), ('home4_vine_2', lift)])
    result = Image.new('RGBA', (240, 270))
    for part, up in parts:
        image, ax, ay = source.read(part + suffix)
        result.alpha_composite(Image.fromarray(image), (120-ax, 210-ay-up))
    return np.asarray(result)


def describe(key, kind, pictures):
    row = {'name': key, 'kind': kind}
    for label, image in zip(('old', 'new'), pictures):
        for field, value in zip(('colours', 'step', 'flat_pct'), metrics(image)):
            if value is not None:
                row[f'{label}_{field}'] = round(float(value), 3)
    if kind in ('body', 'stack', 'floor'):
        old, new = (im[im[..., 3] == 255, :3].mean() for im in pictures)
        row['picture_pct'] = round(float(100*(new/old-1)), 5)
        # A loose floor includes the broad cap that the next floor hides.
        if kind == 'floor':
            return row
        for field, low, high in [('step', 20, 24), ('flat_pct', 8, 12)]:
            v = row['new_'+field]
            row[field+'_vs_guide'] = 'below' if v < low else 'above' if v > high else 'within'
    return row


def review(before, after, old_masks, new_masks, output):
    old = Sheets(before)
    new = Sheets(after) if (after/'sprites.json').exists() else Reduced(after, old)
    walkers = figures(old)
    samples = [[], []]
    rows = []
    for key in sorted(new.rows):
        base = key.removesuffix('_s')
        if base.count('_') < 3:
            continue
        name, height, variant, side = base.rsplit('_', 3)
        if name not in NAMES:
            continue
        pictures = [s.read(key) for s in (old, new)]
        if key.endswith('_s'):
            rows.append(describe(key, 'shadow', [p[0] for p in pictures]))
            if name == 'home4' and height != '1':
                parts = ['home4foot_1', 'home4top_1', 'home4_vine_2']
                if int(height) > 2:
                    parts.append('home4mid_1')
                if all(f'{part}_{variant}_{side}' in new.rows for part in parts):
                    rows.append(describe(base, 'stack', [summer_stack(s, base) for s in (old, new)]))
            continue
        kind = 'body' if name in BODIES else 'overlay'
        if name in ('home4foot', 'home4mid', 'home4top'):
            kind = 'floor'
        row = describe(key, kind, [p[0] for p in pictures])
        rows.append(row)
        if name not in BODIES:
            continue
        masks, full, walls, paint = [], [], [], []
        for i, folder in enumerate((old_masks, new_masks)):
            with np.load(folder / f'{key}.npz') as regions:
                lit, visible = regions['lit'], regions['visible']
                paint.append(regions['paint'])
            image = canvas(lit.shape, *pictures[i])
            full.append(image)
            masks.append(np.where(image[..., 3] == 255, lit, 0))
            walls.append((visible == 1) & (image[..., 3] == 255))
        if name in ('home2', 'home2s') and variant == '0':
            for i, label in enumerate(('ochre', 'blue'), 1):
                samples_rgb = [im[(p == i) & (im[..., 3] == 255), :3] for im, p in zip(full, paint)]
                if not all(map(len, samples_rgb)):
                    raise ValueError(f'Missing {label} on {key}')
                hue, chroma = shift(*(lch(lab(rgb).mean(0)) for rgb in samples_rgb))
                row[label+'_hue_degrees'] = round(float(hue), 3)
                row[label+'_chroma_pct'] = round(float(chroma), 3)
        # Sample the very same wall behind each outline. A bench can hide a
        # plinth. The loose upper floors never stand alone beside a road.
        if name.startswith('home') and name not in ('home4mid', 'home4top', 'homesite'):
            common = walls[0] & walls[1]
            for i, label in enumerate(('old', 'new')):
                edge = outlines(full[i], common, walkers)
                if edge.size:
                    row['rim_samples'] = edge.size
                    row[label+'_rim_median'] = round(float(np.median(edge)), 2)
                    row[label+'_rim_below12_pct'] = round(100*float((edge < 12).mean()), 2)
                    samples[i].append(edge)
        for k, label in enumerate(SURFACES, 1):
            a, b = [m == k for m in masks]
            if not a.any() and not b.any():
                continue
            if not (a & b).any():
                raise ValueError(f'No common sunlit {label} on {key}')
            p, q = (im[a & b, :3] for im in full)
            x, y = full[0][a, :3].mean(), full[1][b, :3].mean()
            row[label+'_common_pixels'] = int((a & b).sum())
            row[label+'_old'] = round(float(x), 3)
            row[label+'_new'] = round(float(y), 3)
            for field, ratio in (('whole', y/x), ('paired', q.mean()/p.mean()),
                                 ('Lstar', lightness(q)/lightness(p))):
                row[label+'_'+field+'_pct'] = round(100*float(ratio-1), 5)
    fields = list(dict.fromkeys(k for row in rows for k in row))
    with output.open('w', newline='') as file:
        writer = csv.DictWriter(file, fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    stacks = sum(row['kind'] == 'stack' for row in rows)
    print(len(rows)-stacks, 'pictures and', stacks, 'assembled views')
    bodies = [row for row in rows if 'picture_pct' in row]
    if bodies:
        errors = [(abs(r['picture_pct']), r['name']) for r in bodies]
        print(len(bodies), 'including loose floors, worst light change', max(errors),
              'outside 3%', sum(e[0] > 3 for e in errors))
    views = [r for r in bodies if r['kind'] != 'floor']
    if views:
        for label in ('old', 'new'):
            medians = [np.median([r[label+'_'+k] for r in views]) for k in ('colours', 'step', 'flat_pct')]
            print(len(views), label, 'complete views, median colours, step, flat %', np.round(medians, 2))
        for k in ('step', 'flat_pct'):
            print(k, sum(r[k+'_vs_guide'] == 'within' for r in views), 'within the guide')
    for field in ('whole', 'paired', 'Lstar'):
        errors = [(abs(row[k]), row['name'], k) for row in rows for k in row if k.endswith('_'+field+'_pct')]
        if errors:
            print(field, len(errors), 'surfaces, worst', max(errors), 'outside 3%', sum(e[0] > 3 for e in errors))
    for label, group in zip(('before', 'after'), samples):
        if group:
            rim = np.concatenate(group)
            print(label, len(group), 'views,', len(rim), 'outline samples, median %.2f, weak %.2f%%' %
                  (np.median(rim), 100*(rim < 12).mean()))


if __name__ == '__main__':
    review(*map(Path, sys.argv[1:]))

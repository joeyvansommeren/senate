"""Compare a CPU selection or the lead's packed public sprites with the approved art.

python3 art/public_review.py BEFORE AFTER OLD_MASKS NEW_MASKS RESULTS.csv
AFTER is either the loose s folder or a directory with sprites.json.
"""
import csv
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from detail_finish import PALETTE, canvas
from home_review import Sheets, describe, figures, outlines
from paint import lightness
from public_finish import SURFACES
from public_views import body

# Complete buildings with a street frontage. Avoid testing fragments of roofs or bridges as buildings.
STREET = set('well wellfine shrine shrinefine fountain fountainfine baths largeBaths domus temple'.split())


def paths(walkers, size):
    # The first stop in home_review.figures is 10 px across and 45 px down.
    # Move the same four outlines along the two faces of this particular lot.
    x, y, light = walkers
    span = size*20
    u, v = np.meshgrid(np.arange(span+10, span+21, 5), np.arange(-span, span+1, 4))
    dx = np.concatenate(((u+v).ravel(), (v-u).ravel()))
    dy = np.rint(np.concatenate(((u-v).ravel(), (v+u).ravel()))/2).astype(int)
    return x[0]-10+dx[:, None], y[0]-45+dy[:, None], light


def exposures(row, images, masks):
    for k, label in enumerate(SURFACES, 1):
        a, b = [m == k for m in masks]
        same = a & b
        if not same.any():
            continue
        p, q = (im[same, :3] for im in images)
        x, y = images[0][a, :3].mean(), images[1][b, :3].mean()
        row[label+'_pixels'] = int(same.sum())
        for field, ratio in (('whole', y/x), ('paired', q.mean()/p.mean()), ('Lstar', lightness(q)/lightness(p))):
            row[label+'_'+field] = round(100*float(ratio-1), 4)


def review(before, after, old_masks, new_masks, output):
    old = Sheets(before)
    new = Sheets(after) if (after/'sprites.json').exists() else None
    if new:
        assert np.array_equal(new.palette, old.palette)
    assert len(PALETTE) == 256 and np.array_equal(old.palette, PALETTE)
    colours = set(map(tuple, PALETTE))
    walkers = figures(old)
    rows, edges = [], [[], []]
    for path in sorted(new_masks.glob('*.npz')):
        key = path.stem
        name = key.rsplit('_', 3)[0]
        if not body(name) or key not in old.rows:
            continue
        with np.load(old_masks/path.name) as a, np.load(path) as b:
            lit = [a['lit'], b['lit']]
            common = (a['visible'] == 1) & (b['visible'] == 1)
        shape = common.shape
        images = [canvas(shape, *old.read(key))]
        if new:
            images.append(canvas(shape, *new.read(key)))
        else:
            with Image.open(after/(key+'.png')) as im:
                images.append(np.asarray(im.convert('RGBA')))
        assert images[1].shape == images[0].shape, key
        used = Image.fromarray(images[1]).getcolors(256)
        assert used and all(colour in colours for count, colour in used), key
        masks = [np.where(im[..., 3] == 255, m, 0) for m, im in zip(lit, images)]
        row = describe(key, 'body', images)
        exposures(row, images, masks)
        if name in STREET:
            common &= (images[0][..., 3] == 255) & (images[1][..., 3] == 255)
            route = paths(walkers, (shape[0]-190)//40)
            for i, label in enumerate(('old', 'new')):
                rim = outlines(images[i], common, route)
                if rim.size:
                    edges[i].append(rim)
                    row[label+'_rim'] = round(float(np.median(rim)), 2)
                    row[label+'_weak_pct'] = round(100*float((rim < 12).mean()), 2)
        rows.append(row)
    with output.open('w', newline='') as file:
        writer = csv.DictWriter(file, list(dict.fromkeys(k for row in rows for k in row)), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), 'public views, fixed 256-colour palette')
    for field in ('whole', 'paired', 'Lstar'):
        errors = [(abs(r[s+'_'+field]), r['name'], s, r[s+'_pixels']) for r in rows for s in SURFACES if s+'_pixels' in r]
        if errors:
            print(field, len(errors), 'surfaces, worst', max(errors), 'outside 3%', sum(e[0] > 3 for e in errors))
    for i, label in enumerate(('old', 'new')):
        print(label, 'median step and flat share', *(round(float(np.median([r[label+'_'+k] for r in rows
              if label+'_'+k in r])), 2) for k in ('step', 'flat_pct')))
        if edges[i]:
            rim = np.concatenate(edges[i])
            print(label, len(edges[i]), 'street views,', len(rim), 'samples, median %.2f, weak %.2f%%' %
                  (np.median(rim), 100*(rim < 12).mean()))


if __name__ == '__main__':
    review(*map(Path, sys.argv[1:]))

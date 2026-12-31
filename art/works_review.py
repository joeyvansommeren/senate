"""One comparison after looking at the pictures. No new packs are needed.

python3 art/works_review.py BEFORE AFTER OLD_MASKS NEW_MASKS RESULTS.csv
AFTER is either the folder of reduced CPU views or the final sheet folder.
python3 art/works_review.py --freight RAW REDUCED checks the separate figure frames.
python3 art/works_review.py --shelves SHEETS checks all three levels under the eaves.
Use the same four walkers on the old and new street, fitted to the lot size.
"""
import csv
from functools import lru_cache
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from detail_finish import SURFACES, canvas
from home_review import Sheets, metrics, outlines
from paint import lightness
from works_views import BODIES, HEAPS, LOADS, PIECES, PROJECTED


@lru_cache(maxsize=5)
def street(source, size):
    x, y, light = [], [], []
    for who in ('farmer', 'womanB', 'watchman', 'carrier_pottery'):
        im, ax, ay = source.read(f'P{who}_0_0')
        on = im[..., 3] == 255
        p = np.pad(on, 1)
        interior = p[:-2,1:-1] & p[2:,1:-1] & p[1:-1,:-2] & p[1:-1,2:]
        j, i = np.where(on & ~interior)
        x.extend(i-ax)
        y.extend(j-ay)
        light.extend(im[j,i,:3].mean(1))
    half = size*20
    u, v = np.meshgrid(np.arange(half+10, half+21, 5), np.arange(-half, half+1, 4))
    dx = np.concatenate(((u+v).ravel(), (v-u).ravel()))
    dy = np.rint(np.concatenate(((u-v).ravel(), (v+u).ravel()))/2).astype(int)
    return dx[:,None]+x, dy[:,None]+y, np.array(light)


def shelves(path):
    """A full bay must show more stock even when seen from the back."""
    sheets = Sheets(path)
    gains = []
    for name in LOADS:
        # Timber is stacked separately. Stone lies outside in the yard.
        if name == 'store_wood' or name.startswith('store_stone'):
            continue
        for bay in range(3):
            for side in range(4):
                previous = 0
                for level in (1, 2, 3):
                    key = f'{name}_{level}_{bay}_{side}'
                    picture, _, _ = sheets.read(key)
                    # Ignore cast shadows and small changes in the colour of
                    # existing goods. Count only the extra solid silhouette.
                    visible = np.count_nonzero(picture[..., 3] == 255)
                    if level > 1:
                        gains.append((visible - previous, key))
                    previous = visible
    smallest, key = min(gains)
    print(len(gains), 'shelf changes, smallest gain', smallest, 'pixels in', key)
    assert smallest > 0, f'An added row is hidden in {key}'


def stock(old, after, new):
    # Compare like quantities. The packed heap name drops its variant and side.
    from works_finish import stock_targets

    errors = []
    for key, goal in stock_targets(old).items():
        if new is not None:
            name, frame, _, side = key.rsplit('_', 3)
            packed_key = key[:-4] if name in HEAPS else key
            if name in PIECES:
                packed_key = f'{name}_{frame}_{side}'
            image, _, _ = new.read(packed_key)
        else:
            path = after / (key+'.png')
            if not path.exists():
                continue
            with Image.open(path) as im:
                image = np.array(im)
        on = image[..., 3] == 255
        if on.any():
            errors.append((round(abs(float(image[on, :3].mean()/goal-1))*100, 5), key))
    if errors:
        print('stock_pct', len(errors), 'worst', max(errors), 'outside 3%', sum(e[0]>3 for e in errors))


def review(before, after, old_masks, new_masks, output):
    old = Sheets(before)
    packed = (after / 'sprites.json').exists()
    new = Sheets(after) if packed else None
    samples = [[], []]
    rows = []
    for file in sorted(new_masks.glob('*.npz')):
        key = file.stem
        name = key.rsplit('_', 3)[0]
        if name not in BODIES:
            continue
        png = after / (key+'.png')
        if not packed and not png.exists():
            continue
        row = {'name': key}
        with np.load(old_masks/file.name) as a, np.load(file) as b:
            shape = b['lit'].shape
            images = (canvas(shape, *old.read(key)),
                      canvas(shape, *new.read(key)) if packed else np.array(Image.open(png)))
            lit = [np.where(im[...,3] == 255, data['lit'], 0) for data, im in zip((a,b),images)]
            wall = (a['visible'] == 1) & (b['visible'] == 1)
        a, b = [im[im[...,3] == 255, :3].mean() for im in images]
        row['picture_pct'] = round(100*float(b/a-1), 5)
        size = (shape[0]-190)//40
        wall &= (images[0][...,3] == 255) & (images[1][...,3] == 255)
        for group, label, im in zip(samples, ('old','new'), images):
            for field, value in zip(('colours','step','flat_pct'), metrics(im)):
                row[label+'_'+field] = round(float(value), 3)
            edge = outlines(im, wall, street(old, size))
            if edge.size:
                row['rim_samples'] = edge.size
                row[label+'_rim_median'] = round(float(np.median(edge)), 3)
                row[label+'_rim_below12_pct'] = round(float((edge < 12).mean())*100, 3)
                group.append(edge)
        for i, label in enumerate(SURFACES, 1):
            a, b = [m == i for m in lit]
            if not (a.any() or b.any()):
                continue
            row[label+'_common_pixels'] = int((a & b).sum())
            if not (a & b).any():
                continue
            p, q = (im[a & b,:3] for im in images)
            x, y = images[0][a,:3].mean(), images[1][b,:3].mean()
            for field, ratio in (('whole', y/x), ('paired', q.mean()/p.mean()),
                                 ('Lstar', lightness(q)/lightness(p))):
                row[label+'_'+field+'_pct'] = round(100*float(ratio-1), 5)
        rows.append(row)
    if not rows:
        raise ValueError('No matching works views')
    with output.open('w', newline='') as file:
        fields = list(dict.fromkeys(k for row in rows for k in row))
        writer = csv.DictWriter(file, fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), 'packed' if packed else 'CPU', 'body views')
    for label, group in zip(('old','new'), samples):
        medians = [np.median([r[label+'_'+k] for r in rows]) for k in ('colours','step','flat_pct')]
        print(label, 'median colours, step, flat %', np.round(medians,2))
        if group:
            rim = np.concatenate(group)
            print(len(rim), 'outline samples, median and % below 12',
                  np.round([np.median(rim),100*(rim<12).mean()],2))
    errors = [(abs(r['picture_pct']), r['name']) for r in rows]
    print('picture_pct', len(errors), 'worst', max(errors), 'outside 3%', sum(e[0]>3 for e in errors))
    stock(old, after, new)
    for label in SURFACES:
        for field in ('whole', 'paired', 'Lstar'):
            column = label+'_'+field+'_pct'
            errors = [(abs(r[column]), r['name'], r[label+'_common_pixels']) for r in rows if column in r]
            if errors:
                print(column, len(errors), 'worst', max(errors), 'outside 3%', sum(e[0]>3 for e in errors))


def freight(raw, reduced):
    """The material pass may repaint cargo, never the people carrying it."""
    from reduce import sprite, face_notes
    from works_finish import colour

    views = cells = 0
    worst = 0.
    for path in sorted(raw.glob('P*.png')):
        name = path.stem.rsplit('_', 3)[0]
        if name not in PROJECTED or name == 'Poxload_great':
            # The great block produces four separate stone colours, no actor.
            continue
        plain = sprite(path)
        if name in PIECES:
            # These frames contain only stock. Its outline still has to
            # match the hands in the separately drawn give and take poses.
            stock_image = colour(sprite(path, finish_colour=np.rint), path)
            assert np.array_equal(plain[..., 3], stock_image[..., 3]), path
            plain = stock_image
        with Image.open(reduced / path.name) as im:
            finished = np.array(im)
        with np.load(raw / 'surface' / (path.stem+'.npz')) as field:
            keep = field['kind'] == 0
        assert np.array_equal(plain[..., 3], finished[..., 3]), path
        assert np.array_equal(plain[keep], finished[keep]), path
        # A porter and the basket share one frame. Check the basket alone
        # so the porter's tunic cannot hide a change to the goods.
        load = ~keep & (plain[..., 3] == 255)
        if load.any():
            shift = abs(finished[load, :3].mean()/plain[load, :3].mean() - 1)
            assert shift <= .03, (path, shift)
            worst = max(worst, shift)
        with Image.open(path) as im:
            for _, face, *_ in face_notes(im):
                for x, y in face:
                    assert keep[y,x], (path, x, y)
                    assert np.array_equal(plain[y,x], finished[y,x]), (path, x, y)
                    cells += 1
        views += 1
    if not views:
        raise ValueError('No matching freight views')
    print(views, 'freight views and', cells, 'unchanged face pixels')
    print(f'Largest brightness change from the freight finish {worst:.3%}')


if __name__ == '__main__':
    if sys.argv[1:2] == ['--shelves']:
        shelves(Path(sys.argv[2]))
    elif sys.argv[1:2] == ['--freight']:
        freight(*map(Path, sys.argv[2:]))
    else:
        review(*map(Path, sys.argv[1:]))

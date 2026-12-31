"""Pack the third proof, check the saved sheets and audit every shipped sprite.

python3 art/detail_accents.py SECOND_PROOF MASK_FOLDER NEW_FOLDER
The output directory must be new. No files in art/out are changed.
"""
import csv
import json
from pathlib import Path
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image

from detail_cost import ART, PALETTE, ROWS, THEMES, indexed, price
from detail_indexed import decoded, light
from detail_palette import FINE, HOME, bank, fit, lch, paint_index, paints, shift, strongest
from detail_proof import measure, read
from reduce import lab


def table(folder):
    return np.array(json.loads((folder / 'palette256.json').read_text()), np.uint8)


def split_layout(direct, dest, group):
    # A sheet has one palette. Split mixed themes before shelf packing.
    small = dest / (group + '-reduced')
    small.mkdir()
    for path in (direct / 'reduced').glob('*.png'):
        if bank(path.stem) == group:
            shutil.copyfile(path, small / path.name)
    layout = dest / (group + '-layout')
    subprocess.run([sys.executable, Path(__file__).with_name('pack.py'), small,
                    dest / 'no-ground', layout, '--detail'], check=True)
    return layout


def write_sheets(layout, dest, palette, numbers):
    dest.mkdir()
    for name in ('sprites.json', 'sheets.json'):
        shutil.copyfile(layout / name, dest / name)
    (dest / 'palette256.json').write_text(json.dumps(palette.tolist(), separators=(',', ':')))
    rows = json.loads((layout / 'sprites.json').read_text())
    for i in range(len(json.loads((layout / 'sheets.json').read_text()))):
        with Image.open(layout / f'sheet{i}.webp') as page:
            sheet = np.zeros((page.height, page.width), np.uint8)
        for name, (s, x, y, w, h, *_) in rows.items():
            if s == i:
                sheet[y:y+h, x:x+w] = numbers[name]
        file = dest / f'sheet{i}.webp'
        Image.fromarray(sheet).convert('RGB').save(file, lossless=True, quality=100, method=6)
        assert np.array_equal(np.asarray(Image.open(file))[..., 0], sheet)


def pack(approved, masks, dest):
    direct = approved / 'direct'
    originals = {n: (np.asarray(im), ax, ay) for n, im, ax, ay in read(direct / 'sheets')}
    source = {n: data[0] for n, data in originals.items()}
    previous = {n: np.asarray(im) for n, im, *_ in decoded(approved / 'sheets')}
    views = {'shared': {}, 'split': {}}
    for group in FINE:
        palette = fit(group, source)
        layout = direct / 'sheets' if group == 'shared' else split_layout(direct, dest, group)
        numbers = {}
        for name, im, ax, ay in read(layout):
            assert group == 'shared' or bank(name) == group
            # Lossless WebP can change RGB underneath fully transparent pixels.
            raw, x, y = originals[name]
            visible = raw[..., 3] > 0
            assert (x, y) == (ax, ay) and np.array_equal(raw[..., 3], np.asarray(im)[..., 3])
            assert np.array_equal(raw[visible], np.asarray(im)[visible])
            numbers[name] = paint_index(source[name], palette, masks, name, ax, ay, previous[name])
        write_sheets(layout, dest / group, palette, numbers)
        output = views['shared' if group == 'shared' else 'split']
        for name, im, ax, ay in decoded(dest / group):
            assert name not in output and np.array_equal(np.asarray(im)[..., 3], source[name][..., 3])
            output[name] = np.asarray(im), ax, ay, numbers[name]
    for label, output in views.items():
        assert output.keys() == source.keys()
        costs, changes, errors = [0, 0], [], []
        for name, (image, ax, ay, numbers) in output.items():
            if name.endswith('_s'):
                continue
            if name not in ('home2_2_1_0', 'home2_2_2_0'):
                costs[int(name.startswith('P'))] += price(numbers)
            opaque = image[..., 3] == 255
            error = lab(source[name][opaque, :3])-lab(image[opaque, :3])
            errors.extend(np.linalg.norm(error, axis=1)*100)
            print(label, name, '%d / %.1f / %.1f%%' % measure(image))
            if name.startswith(('farmhouse_', 'home2_', 'kiln_', 'food_')):
                for surface, count, a, b, d, whole, perceptual in light(masks, name, image, ax, ay):
                    changes.append([d, whole, perceptual])
                    print(' ', surface, count, '%.2f %.2f %.2f' % (d, whole, perceptual))
            if name == HOME:
                for paint, goal, mask in paints(masks, ax, ay, image):
                    for mode, piece in [('second', previous[name]), (label, image)]:
                        result = lch(lab(piece[mask, :3]).mean(0))
                        dh, dc = shift(lch(goal), result)
                        print(' ', mode, paint, lch(goal).round(5), result.round(5), dh, dc)
                        if mode == label:
                            assert abs(dh) <= 6 and abs(dc) <= 8
        print(label, 'crops', costs, 'max light', np.abs(changes).max(0),
              'mean / p95 error', np.mean(errors), np.percentile(errors, 95))
        assert len(changes) == 19 and np.abs(changes).max() <= 3
    return views


def shipped():
    """Decode each original sheet once, including aliases, empty cells and overlays."""
    for i in range(len(THEMES)):
        with Image.open(ART / f'sheet{i}.webp') as im:
            page = np.asarray(im)[..., 0]
        ids = page if len(PALETTE) == 256 else page//2
        assert ids.max() < len(PALETTE)
        for name, (s, x, y, w, h, *_) in ROWS.items():
            if s == i:
                yield name, np.bincount(ids[y:y+h, x:x+w].ravel(), minlength=len(PALETTE))


def active_match(original, image):
    # Windows, roof tiles and fittings moved. Compare paints present in this
    # very crop, using chromatic distance with a smaller weight on lightness.
    active, counts = np.unique(image[image[..., 3] == 255, :3], axis=0, return_counts=True)
    distance = (lab(original)[:, None]-lab(active)[None])*[.25, 1, 1]
    matches = np.linalg.norm(distance, axis=2).argmin(1)
    assert len(set(matches)) == len(original), 'Two accents matched the same paint'
    return active[matches], counts[matches]


def audit(approved, dest, views):
    # The control isolates the damage from changing the table on unchanged art.
    control = table(approved / 'sheets')
    second = control[indexed(PALETTE[None], control)[0]]
    remapped = {}
    for group in FINE:
        current = table(dest / group)
        if group == 'shared':
            reference = Path(__file__).with_name('detail_palette256.json')
            # Metal and CPU samples can lead to different fitted surface shades.
            if not np.array_equal(current, json.loads(reference.read_text())):
                print('Shared palette differs from the saved CPU proof. Compare shared/palette256.json.')
        mapped = current[indexed(PALETTE[None], current)[0]]
        assert np.array_equal(mapped[:123], PALETTE[:123])
        remapped[group] = mapped[:, :3], lch(lab(mapped[:, :3]))
    coordinates = lab(PALETTE[:, :3])
    previous = lab(second[:, :3])
    before, after = lch(coordinates), lch(previous)
    displacement = np.linalg.norm((coordinates-previous)[:, 1:], axis=1)
    names = []
    with (dest / 'accents.csv').open('w', newline='') as file:
        writer = csv.writer(file)
        columns = ['sprite', 'source', 'rank', 'original_pixels', 'rgb', 'h', 'c']
        for mode in ('second_remap', 'shared', 'split'):
            columns += [mode+'_'+k for k in ('rgb', 'h', 'c', 'dh', 'dc_percent')]
        columns += ['shared_pixels', 'split_pixels']
        writer.writerow(columns)
        visited = set()
        for name, hist in shipped():
            visited.add(name)
            ids = strongest(np.flatnonzero(hist))
            if not len(ids):
                writer.writerow([name, 'no opaque paint'] + ['']*(len(columns)-2))
                continue
            fresh = name in views['shared']
            original = PALETTE[ids, :3]
            results = [(second[ids, :3], after[ids])]
            coverage = []
            for mode, group in [('shared', 'shared'), ('split', bank(name))]:
                if fresh:
                    rgb, counts = active_match(original, views[mode][name][0])
                    results.append((rgb, lch(lab(rgb))))
                else:
                    rgb, values = remapped[group]
                    results.append((rgb[ids], values[ids]))
                    counts = hist[ids]
                coverage.append(counts)
            changes = [shift(before[ids], values) for _, values in results]
            for j, i in enumerate(ids):
                row = [name, 'render' if fresh else 'remap', j+1, hist[i], bytes(original[j]).hex(),
                       '%.6f' % before[i, 2], '%.8f' % before[i, 1]]
                for (rgb, values), (dh, dc) in zip(results, changes):
                    row += [bytes(rgb[j]).hex(), '%.6f' % values[j, 2], '%.8f' % values[j, 1],
                            '%.6f' % dh[j], '%.6f' % dc[j]]
                writer.writerow(row + [counts[j] for counts in coverage])
            misses = [int(((abs(dh) > 6) | (abs(dc) > 8)).sum()) for dh, dc in changes]
            dh, dc = changes[1]
            score = max(abs(dh).max()/6, abs(dc).max()/8)
            impact = hist[ids] @ displacement[ids]
            names.append((name, len(ids), *misses, abs(dh).max(), abs(dc).max(), score, impact))
    assert visited == ROWS.keys() and views['shared'].keys() <= visited
    names.sort(key=lambda r: (-r[-2], -r[-1], r[0]))
    with (dest / 'worst20.csv').open('w', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['sprite', 'paints', 'second_failed', 'shared_failed', 'split_failed',
                         'peak_h_degrees', 'peak_c_percent', 'fraction_of_limit', 'second_impact'])
        writer.writerows(names[:20])
    print(len(ROWS), 'sprites,', len(names), 'painted,', sum(r[1] for r in names), 'accents')
    for i, label in enumerate(('second', 'shared', 'split'), 2):
        print(label, 'outside limits', sum(r[i] for r in names), 'in', sum(r[i] > 0 for r in names), 'sprites')
    assert all(r[3] == r[4] == 0 for r in names)


if __name__ == '__main__':
    second, masks, dest = map(Path, sys.argv[1:])
    dest.mkdir(parents=True, exist_ok=False)
    audit(second, dest, pack(second, masks, dest))

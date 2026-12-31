"""Pack the second proof on one shared palette and compare its lit surfaces.

python3 art/detail_indexed.py RENDERS MASK_FOLDER NEW_FOLDER
The red byte is the actual index here. Keep this proof separate from art/out.
"""
import json
from pathlib import Path
import shutil
import sys

import numpy as np
from PIL import Image

from detail_cost import PALETTE, ROWS, baseline, indexed, trained
from detail_proof import colours, measure, pack, read
from reduce import SKIN, shadow, sprite
from paint import lightness


def reduced(file):
    name = file.stem
    if name.endswith(('_s', '_o')):
        return shadow(file)
    if name.startswith(('P', 'pine_', 'oak_')):
        # A narrow, darker outline separates the four walkers from pale paving.
        walker = name.startswith('P') and not name.startswith('Poxcart_')
        return sprite(file, sharpen=.8 if name.startswith('P') else .55,
                      edge=.67 if walker else .74,
                      finish_colour=lambda rgb: colours(rgb, 256))
    # Keep the timber and shutter distinct without a bright halo around the frame.
    strength = .39 if name.startswith('home2_') else .58
    return sprite(file, sharpen=strength, finish_colour=np.rint)


def write_sheets(source, dest):
    # Train once on the street. Preserve the six deliberately chosen face colours.
    opaque = [np.asarray(im) for key, im, *_ in read(source) if not key.endswith('_s')]
    palette = np.vstack((trained(opaque, 256-len(SKIN)),
                         np.column_stack((SKIN, [255]*len(SKIN))))).astype(np.uint8)
    assert palette.shape == (256, 4)
    dest.mkdir()
    for name in ('sprites.json', 'sheets.json'):
        shutil.copyfile(source / name, dest / name)
    # A different filename prevents unpack.py from dividing the indices by two.
    (dest / 'palette256.json').write_text(json.dumps(palette.tolist(), separators=(',', ':')))
    for sheet in sorted(source.glob('sheet*.webp')):
        pixels = np.asarray(Image.open(sheet).convert('RGBA'))
        numbers = indexed(pixels, palette)
        assert np.array_equal(palette[numbers, 3], pixels[..., 3])
        path = dest / sheet.name
        Image.fromarray(numbers).convert('RGB').save(path, lossless=True, quality=100, method=6)
        assert np.array_equal(np.asarray(Image.open(path))[..., 0], numbers)


def decoded(folder):
    palette = np.array(json.loads((folder / 'palette256.json').read_text()), np.uint8)
    for name, im, ax, ay in read(folder):
        yield name, Image.fromarray(palette[np.asarray(im)[..., 0]]), ax, ay


def canvas(shape, piece, ax, ay):
    h, w = shape
    x = w // 2 - ax
    y = h - ((h-190)//40*20 + 20) - ay
    out = np.zeros((h, w, 4), np.uint8)
    out[y:y+piece.shape[0], x:x+piece.shape[1]] = piece
    return out


def light(folder, name, image, ax, ay):
    before, after = (np.load(folder / f'{name}-{i}.npy') for i in (0, 1))
    old = canvas(before.shape, PALETTE[baseline(name)], *ROWS[name][-2:])
    new = canvas(after.shape, np.asarray(image), ax, ay)
    # Use the same coordinates on both sides. A new fitting can hide a wall.
    labels = ['wall', 'tiles', 'ground']
    if name.startswith('kiln_'):
        labels.append('dome')
    for i, label in enumerate(labels, 1):
        keep = (before == i) & (after == i) & (old[..., 3] == 255) & (new[..., 3] == 255)
        if not keep.any():
            raise ValueError(f'No common sunlit {label} pixels on {name}')
        a, b = old[keep, :3].mean(), new[keep, :3].mean()
        # Also compare each entire lit area, including places exposed by moving props.
        whole_a = old[(before == i) & (old[..., 3] == 255), :3].mean()
        whole_b = new[(after == i) & (new[..., 3] == 255), :3].mean()
        perceptual = lightness(new[keep, :3]) / lightness(old[keep, :3])
        yield label, int(keep.sum()), a, b, 100*(b/a-1), 100*(whole_b/whole_a-1), 100*(perceptual-1)


def proof(src, masks, dest):
    dest.mkdir(parents=True, exist_ok=False)
    pack(src, dest / 'direct', reduced)
    sheets = dest / 'sheets'
    write_sheets(dest / 'direct/sheets', sheets)
    outside = []
    for name, im, ax, ay in decoded(sheets):
        if name.endswith('_s'):
            continue
        print(name, '%d / %.1f / %.1f%%' % measure(np.asarray(im)))
        if name.startswith(('home2_', 'kiln_', 'farmhouse_', 'food_')):
            for label, count, a, b, delta, whole, perceptual in light(masks, name, im, ax, ay):
                print(f'  {label} {count} px, {a:.1f} -> {b:.1f} '
                      f'({delta:+.2f}%, whole {whole:+.2f}%, L* {perceptual:+.2f}%)')
                if max(abs(delta), abs(whole), abs(perceptual)) > 3:
                    outside.append((name, label))
    if outside:
        raise ValueError(f'Outside 3% of the original light: {outside}')


if __name__ == '__main__':
    proof(*map(Path, sys.argv[1:4]))

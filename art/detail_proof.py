"""Reduce and pack the CPU proofs. Use: python3 art/detail_proof.py RENDERS NEW_FOLDER.

Everything stays outside the production sheets. The trial WebPs carry RGBA.
They can be read with the ordinary seven numbers from sprites.json, omitting
the palette lookup. A figure already carries its own ground shadow.
"""
from pathlib import Path
import json
import subprocess
import sys

import numpy as np
from PIL import Image

import reduce


def colours(rgb, levels):
    # Lift the exposed plaster a little. Keep the dark end cool even after
    # reduction, where the tiniest shaded gaps share pixels with warm tiles.
    rgb = (rgb - 116) * 1.04 + 121
    rgb += np.clip(1 - rgb.mean(1, keepdims=True) / 100, 0, 1) * [5, 5, 14]
    return np.rint(np.rint(rgb.clip(0, 255) * (levels - 1) / 255) * 255 / (levels - 1))


def reduced(file, sharpen=None, levels=None):
    if file.stem.endswith(('_s', '_o')):
        return reduce.shadow(file)
    if sharpen is None:
        # Keep pale trim from flaring. Narrow straps need more separation.
        sharpen = .8 if file.stem.startswith('P') else .55
        if file.stem.startswith('home2_'): sharpen = .37
        if file.stem.startswith('kiln_'): sharpen = .7
    if levels is None:
        levels = 64 if file.stem.startswith(('oak_', 'pine_', 'P')) else 32
    return reduce.sprite(file, sharpen=sharpen, finish_colour=lambda rgb: colours(rgb, levels))


def measure(pixels):
    """Both pixels must be visible. The same test applies to soft cast shadows."""
    visible = pixels[..., 3] > 0
    rgb = pixels[..., :3]
    change = np.abs(np.diff(rgb.mean(2), axis=1))[visible[:, 1:] & visible[:, :-1]]
    return len(np.unique(rgb[visible], axis=0)), change.mean(), 100 * (change < 2).mean()


def read(folder):
    table = json.loads((folder / 'sprites.json').read_text())
    sheets = {}
    for name, (s, x, y, w, h, ax, ay) in table.items():
        if s not in sheets:
            sheets[s] = Image.open(folder / f'sheet{s}.webp').convert('RGBA')
        yield name, sheets[s].crop((x, y, x + w, y + h)), ax, ay


def pack(src, dest, reduce_one):
    files = sorted(src.glob('*.png'))
    if not files:
        raise ValueError('No detail renders')
    dest.mkdir(parents=True, exist_ok=False)
    small = dest / 'reduced'
    small.mkdir()
    for file in files:
        a = reduce_one(file)
        if a[..., 3].any():
            assert not a[[0, -1], :, 3].any() and not a[:, [0, -1], 3].any(), file
        Image.fromarray(a).save(small / file.name)
    subprocess.run([sys.executable, Path(__file__).with_name('pack.py'),
                    small, dest / 'no-ground', dest / 'sheets', '--detail'], check=True)


def proof(src, dest):
    pack(src, dest, reduced)
    for name, im, ax, ay in read(dest / 'sheets'):
        if name.endswith('_s'):
            continue
        print(f'{name:24} {im.width:3} x {im.height:3}  colours %4d  step %4.1f  flat %2.0f%%'
              % measure(np.asarray(im)))


if __name__ == '__main__':
    proof(*map(Path, sys.argv[1:3]))

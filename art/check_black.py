"""Names whose raw pictures have a lost material. python3 art/check_black.py RENDERS

In a long run Metal sometimes loses one material and paints it pure black. Real
shade is never even over many pixels. Render the names that this prints again.
"""
from concurrent.futures import ProcessPoolExecutor
from collections import Counter
from pathlib import Path
import sys
import numpy as np
from PIL import Image

SIDE = 4  # raw pixels: one whole pixel of the game

def patches(path):
    pixels = np.asarray(Image.open(path).convert('RGBA'))
    black = (pixels[..., :3].max(2) == 0) & (pixels[..., 3] == 255)
    if black.sum() < SIDE * SIDE: return path.stem, 0
    total = np.pad(black.astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    full = total[SIDE:, SIDE:] - total[:-SIDE, SIDE:] - total[SIDE:, :-SIDE] + total[:-SIDE, :-SIDE]
    return path.stem, int((full == SIDE * SIDE).sum())

if __name__ == '__main__':
    files = [f for f in sorted(Path(sys.argv[1]).glob('*.png')) if not f.stem.endswith(('_s', '_o'))]
    found = Counter()
    with ProcessPoolExecutor() as pool:
        for key, count in pool.map(patches, files, chunksize=32):
            if count: found[key.rsplit('_', 3)[0].removeprefix('P')] += 1
    print(' '.join(sorted(found)))
    if len(sys.argv) > 2: print(dict(found))

"""Check finished public pictures against a named render, without writing any sheets.

python3 art/check_public_pack.py "$TMPDIR/senate-art" art/out
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from detail_finish import PALETTE, canvas
from home_review import Sheets
from public_finish import WORKSHOP
from public_views import NAMES, SHADE_ONLY
from reduce import crop


def check_pool(raw, packed, name, side):
    """Allow foam to cross the edge of a water pixel. Nothing else can move."""
    for frame in range(1, 5):
        key = f'{name}_{frame}_0_{side}'
        with np.load(raw / (key+'.npz')) as field:
            wet = field['visible'] == 5
        image = canvas(wet.shape, *packed.read(key))
        shade, x, y = packed.read(key+'_s')
        if frame == 1:
            first, water, shadow, anchor = image, wet, shade, (x, y)
            continue
        assert np.array_equal(image[..., 3], first[..., 3]), (key, 'outline')
        assert anchor == (x, y) and np.array_equal(shadow, shade), (key, 'shadow')
        edge = np.lib.stride_tricks.sliding_window_view(np.pad(wet | water, 1), (3, 3)).any((2, 3))
        changed = (first != image).any(2)
        assert not changed[~edge].any(), (key, 'flicker outside the pool')
        assert changed[edge].any(), (key, 'water stopped moving')


def check(work, sheets):
    packed = Sheets(sheets)
    assert np.array_equal(packed.palette, PALETTE), 'unexpected town palette'
    raw = work / 'r'
    names = set(NAMES) | set(WORKSHOP) | {'watch_burns', 'homesite', 'ruinhome', 'ruinhome_weeds'}
    count = pools = 0
    for path in sorted(raw.glob('*.png')):
        key = path.stem
        if key.endswith(('_s', '_o')):
            continue
        name = key.rsplit('_', 3)[0]
        if name in SHADE_ONLY or name == 'hallsite':
            assert key+'_s' in packed.rows, (key, 'missing combined shadow')
            continue
        if name not in names:
            continue
        with Image.open(work / 's' / path.name) as im:
            piece, x, y = crop(np.asarray(im))
            foot = (im.height-190)//40*20+20
            pixels, ax, ay = packed.read(key)
            assert (ax, ay) == (im.width//2-x, im.height-foot-y), (key, 'anchor')
            assert np.array_equal(pixels, piece), (key, 'packed pixels')
            if name == 'templebay':
                # A failed holdout paints the whole temple black behind the scaffold.
                temple, _, _ = packed.read(key.replace('templebay_', 'temple_'))
                assert 2 * np.count_nonzero(pixels[..., 3]) < np.count_nonzero(temple[..., 3]), (
                    key, 'scaffold hides the temple')
        count += 1
    assert count, 'no public pictures to check'
    for name in ('fountain', 'fountainfine'):
        if any(raw.glob(name+'_*.npz')):
            for side in range(4):
                check_pool(raw, packed, name, side)
                pools += 1
    print(count, 'packed pictures match their pixels and anchors,', pools, 'steady fountain views')


if __name__ == '__main__':
    check(*map(Path, sys.argv[1:]))

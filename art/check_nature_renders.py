"""Check the raw nature pictures before packing. Run with the path to senate-art/r."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from nature_finish import NAMES
from reduce import face_notes
from surface_map import selected


def lost_colour(image, field):
    """Find a black material in full sun, even on a small spray of leaves."""
    sun, material = field['sun'], field['material']
    h, w = sun.shape
    # Match the centre ray of the projector. A single dark sample at an
    # edge can be legitimate. A group of sunlit black faces is suspect.
    pixels = np.asarray(image.convert('RGBA')).reshape(h, 4, w, 4, 4)[:, 1:3, :, 1:3]
    black = (pixels[..., 3] == 255) & (pixels[..., :3].max(-1) < 5)
    dark = (black.sum((1, 3)) >= 3) & sun
    total = np.bincount(material[sun])
    lost = np.bincount(material[dark], minlength=len(total))
    return np.flatnonzero((lost >= 2) & (lost * 10 >= total))


def check(raw):
    checked = faces = 0
    issues = []
    for path in sorted(raw.glob('*.png')):
        key = path.stem
        if key.rsplit('_', 3)[0] not in NAMES or not selected(key):
            continue
        projection = raw / 'surface' / (key + '.npz')
        if not projection.exists():
            issues.append(f'{key} missing projection')
            continue
        with Image.open(path) as image, np.load(projection) as field:
            for index in lost_colour(image, field):
                issues.append(f'{key} lost sunlight on material {index}')
            if key.startswith('oilpick_'):
                kind = field['kind']
                for _, cells, _, _ in face_notes(image):
                    faces += len(cells)
                    if any(kind[y, x] for x, y in cells):
                        issues.append(f'{key} finish on the picker’s face')
            checked += 1
    print(f'{checked} nature projections, {faces} visible face pixels')
    if not checked:
        raise ValueError(f'No projected nature views in {raw}')
    if issues:
        raise ValueError('\n'.join(issues))


if __name__ == '__main__':
    check(Path(sys.argv[1]))

"""Check packed pictures from all four sides. Run with senate-art/r and art/out."""
import json
from pathlib import Path
import sys
import numpy as np

from check_faces import packed
from figure_colour import CLAY, GLINT, LIP, OIL, OX, beside
from sizes import figure_box


def check(raw, sheets):
    read = packed(sheets)
    teams = {'oxcart', 'merchant', 'plough', 'oxcart_drag', 'oxled', 'oxrest'}
    pottery = {'potman', 'potmanB', 'potwoman', 'pour', 'grainkeeper',
               'barge_full', 'barge_low_full', 'ship', 'ship_moored'}
    sun, jars, coats = [], 0, 0
    for key in json.loads((sheets / 'sprites.json').read_text()):
        if not key.startswith('P'): continue
        name, frame, side = key[1:].rsplit('_', 2)
        carried = name.endswith('_jar') or name == 'porter'
        mask = raw / 'pigment' / f'P{name}_{frame}_0_{side}.npz'
        if name in teams | pottery or carried or name.endswith(('_pottery', '_wine', '_oil')):
            assert mask.exists(), (key, 'missing material mask')
        if not mask.exists(): continue
        with np.load(mask) as field:
            paint = field['paint']
        image = read(key, *figure_box(name))
        solid = image[..., 3] == 255
        jar = solid & np.isin(paint, (CLAY, OIL, LIP, GLINT))
        if carried:
            glint = (image[..., :3] == (226, 187, 158)).all(2) & jar
            assert glint.sum() == 1, (key, 'shoulder glint')
            assert not (glint & beside(solid & ~jar)).any(), (key, 'broken edge')
            top = np.where(jar)[0].min()
            assert image[top, jar[top], :3].max() < 100, (key, 'open mouth')
        if jar.any():
            r, g, b = image[jar, :3].T
            assert not ((r > 210) & (g < 155) & (b < 75)).any(), (key, 'fire in clay')
            jars += 1
        if name in teams:
            rgb = image[solid & (paint == OX), :3].astype(float)
            assert np.ptp(rgb, axis=1).max() <= 24, (key, 'yellow coat')
            shade = rgb[rgb.mean(1) < 170].mean(0)
            assert shade[2] > shade[0], (key, 'warm shadow')
            lit = rgb[rgb.mean(1) > 215].mean(0)
            sun.append(lit - lit.mean())
            coats += 1
    assert jars and coats and np.ptp(sun, axis=0).max() < 1, 'different ox colours in sunlight'
    print(f'{jars} views of pottery and {coats} ox views checked')


if __name__ == '__main__':
    check(Path(sys.argv[1]), Path(sys.argv[2]))

"""Packs a few made-up pictures and looks where they went: python3 art/check_pack_rules.py. test/pack.test.ts runs it too."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from reduce import COLOURS  # noqa: E402

SHADOW = next(i for i, c in enumerate(COLOURS) if 0 < c[3] < 255)


def picture(seed, width=40, height=40, shade=False):
    """A block of colours in the middle of a canvas for a building of one tile. Every seed gives another one."""
    numbers = np.zeros((230, 160), np.uint8)
    top, left = 190 - height, 80 - width // 2
    block = np.full((height, width), SHADOW) if shade else (np.arange(height * width).reshape(height, width) * 7 + seed * 13) % 60 + 1
    if shade:
        block[:seed % 9 + 1, :seed + 1] = 0
        block[0, -1] = SHADOW
    numbers[top:top + height, left:left + width] = block
    return np.array(COLOURS, np.uint8)[numbers]


def main():
    # A ninth variant does not exist, so none of these is bound to a place in roof_grid.json.
    made = {
        'well_9_0_0': picture(1),
        'baths_9_0_0': picture(2),
        'site1_9_0_0': picture(3),
        'temple_4_0_0': picture(4),
        # The same pixels in two themes that may come without each other, and once in a theme and in the town.
        'weaver_9_0_0': picture(5),
        'fold_9_0_0': picture(5),
        'quay_9_0_0': picture(1),
        # In a theme of before both keep to the first of the two.
        'roses_9_0_0': picture(6),
        'pergola_9_0_0': picture(6),
        # Five stages of a great work, each seen from four sides. The sides are not equally high.
        **{f'gws_great_arch_{stage}_0_{side}': picture(20 * stage + side, 60, 30 + 50 * side, True)
           for stage in range(1, 6) for side in range(4)},
    }
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        for name in ('sprites', 'ground', 'out'):
            (folder / name).mkdir()
        for name, pixels in made.items():
            Image.fromarray(pixels).save(folder / 'sprites' / f'{name}.png')
        subprocess.run([sys.executable, HERE / 'pack.py', folder / 'sprites', folder / 'ground', folder / 'out'],
                       check=True, stdout=subprocess.DEVNULL)
        rows = json.loads((folder / 'out/sprites.json').read_text())
        themes = json.loads((folder / 'out/sheets.json').read_text())
        sheets = [np.asarray(Image.open(folder / f'out/sheet{i}.webp').convert('RGB'))[..., 0] for i in range(len(themes))]
    assert set(rows) == set(made)
    for name, pixels in made.items():
        sheet, x, y, width, height, left, up = rows[name]
        canvas = np.zeros((230, 160), np.uint8)
        canvas[190 - up:190 - up + height, 80 - left:80 - left + width] = sheets[sheet][y:y + height, x:x + width]
        assert np.array_equal(np.array(COLOURS, np.uint8)[canvas], pixels), (name, 'other pixels or another anchor')
    of = {name: themes[row[0]] for name, row in rows.items()}
    wanted = {'well_9_0_0': 'town', 'baths_9_0_0': 'later', 'site1_9_0_0': 'soon', 'temple_4_0_0': 'temple',
              'weaver_9_0_0': 'town', 'fold_9_0_0': 'town', 'quay_9_0_0': 'town', 'roses_9_0_0': 'free', 'pergola_9_0_0': 'free'}
    assert {name: of[name] for name in wanted} == wanted, {name: of[name] for name in wanted if of[name] != wanted[name]}
    for number, sheet in enumerate(sheets):
        right = max(x + width for s, x, _, width, *_ in rows.values() if s == number)
        assert sheet.shape[1] == right, (themes[number], sheet.shape, right, 'has empty columns')
    shelves = [max(rows[f'gws_great_arch_{stage}_0_{side}'][2] for side in range(4)) for stage in range(1, 6)]
    first = [min(rows[f'gws_great_arch_{stage}_0_{side}'][2] for side in range(4)) for stage in range(1, 6)]
    assert first == sorted(first) and shelves == sorted(shelves), ('stages are mixed', first, shelves)
    print('the pack keeps its rules')


if __name__ == '__main__':
    main()

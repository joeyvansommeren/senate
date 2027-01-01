"""Compares two packs of the same pictures: every picture has the same pixels and the same anchor, wherever it lies now.
python3 art/check_pack.py art/out NEW"""
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image


class Pack:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.rows = json.loads((self.folder / 'sprites.json').read_text())
        self.themes = json.loads((self.folder / 'sheets.json').read_text())
        self.sheets = {}

    def sheet(self, number):
        if number not in self.sheets:
            self.sheets[number] = np.asarray(Image.open(self.folder / f'sheet{number}.webp').convert('RGBA'))[..., 0]
        return self.sheets[number]

    def read(self, name):
        sheet, x, y, width, height, left, up = self.rows[name]
        pixels = self.sheet(sheet)[y:y + height, x:x + width]
        assert pixels.shape == (height, width), (name, 'lies outside its sheet')
        return pixels, left, up


def main(before, after):
    old, new = Pack(before), Pack(after)
    assert json.loads((old.folder / 'palette.json').read_text()) == json.loads((new.folder / 'palette.json').read_text()), 'palette'
    assert set(old.rows) == set(new.rows), ('names', sorted(set(old.rows) ^ set(new.rows))[:10])
    other = []
    for name in old.rows:
        a, *at = old.read(name)
        b, *to = new.read(name)
        if at != to or not np.array_equal(a, b):
            other.append(name)
    assert not other, (len(other), 'pictures differ', other[:10])
    print(len(old.rows), 'pictures have the same pixels and anchors')
    weight = {}
    for pack, side in ((old, 0), (new, 1)):
        for number, theme in enumerate(pack.themes):
            path = pack.folder / f'sheet{number}.webp'
            sides = struct.unpack('<I', path.read_bytes()[21:25])[0]
            row = weight.setdefault(theme, [[0, 0, 0], [0, 0, 0]])[side]
            row[0] += 1
            row[1] += path.stat().st_size
            row[2] += ((sides & 0x3fff) + 1) * ((sides >> 14 & 0x3fff) + 1)
    print(f'{"theme":16}{"sheets":>12}{"KB":>16}{"MB on the card":>20}')
    for theme, (a, b) in weight.items():
        print(f'{theme:16}{a[0]:>5} ->{b[0]:>4}{a[1] // 1000:>8} ->{b[1] // 1000:>5}{a[2] / 1e6:>11.1f} ->{b[2] / 1e6:>6.1f}')
    total = [[sum(w[side][i] for w in weight.values()) for i in range(3)] for side in (0, 1)]
    print('all', total)


if __name__ == '__main__':
    main(*sys.argv[1:3])

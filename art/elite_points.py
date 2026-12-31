"""Where smoke rises, lamps burn, water moves and people stand at the houses of elite.py, for the game.

Blender -b --factory-startup --python-exit-code 1 -P art/elite_points.py             writes src/view/elitePoints.json, then bunx biome check --write on it
Blender -b --factory-startup --python-exit-code 1 -P art/elite_points.py -- --check  asks if that file still fits the models

x and y are tiles from the middle of the plot when the door looks to side 0, up is the height in units of the models: the same
three numbers as CHIMNEYS in src/view/effects.ts, and they turn with the building in the same way. looks = [x, y], the way
somebody faces.
"""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import elite

FILE = Path(__file__).resolve().parent.parent / 'src' / 'view' / 'elitePoints.json'
# The mouth of the kitchen chimney. The fourth one is that of the bath, and it gives steam.
CHIMNEY = {1: (-1.52, .38, .83), 2: (1.435, .285, .965), 3: (-1.52, .58, 1.03), 4: (1.76, .96, 1.03)}
STREET = -2.22
# Beside the couches: x, y, the floor, and where they look.
GUESTS = {3: [(-1.45, 1.36, .5, 1, 0), (1.45, 1.36, .5, -1, 0), (-1.2, 1.08, .5, 0, -1), (1.2, 1.08, .5, 0, -1)],
          4: [(-1.62, .26, .695, 1, 0), (-1.2, .26, .695, 0, -1), (-1.45, .97, .695, 0, -1)]}


def spot(x, y, up=0, looks=None):
    return dict(x=round(x, 3), y=round(y, 3), up=round(up, 3), **({'looks': list(looks)} if looks else {}))


def points():
    found = {}
    for level in elite.LEVELS:
        m = kit.Model(level + 7)
        m.public = True
        elite.elite(m, level, 0)
        notes = m.notes
        found[str(level)] = dict(
            door=spot(0, -2, 0, (0, -1)),
            doorkeeper=spot(-.46, STREET, 0, (0, -1)),
            # The first one speaks at the door. The others wait in a row along the wall.
            clients=[spot(.2, STREET-.1, 0, (0, 1)), *(spot(.2+.34*i, STREET, 0, (-1, 0)) for i in range(1, 5))],
            litter=spot(*((.98, -1.76, .04) if level == 4 else (-1.35, -2.42, 0)), (1, 0)),
            guests=[spot(x, y, up, (a, b)) for x, y, up, a, b in GUESTS.get(level, ())],
            smoke=[] if level == 4 else [spot(*CHIMNEY[level])],
            steam=[spot(*CHIMNEY[level])] if level == 4 else [],
            lamps=[spot(*p) for p in notes.lamps],
            fountains=[spot(x, y, z+.43*k) for x, y, z, k in notes.fountains] + [spot(x, y, z+h) for x, y, z, h in notes.jets if level == 2])
    return found


if __name__ == '__main__':
    now = points()
    for level, row in now.items():
        for kind, value in row.items():
            for p in value if isinstance(value, list) else [value]:
                assert max(abs(p['x']), abs(p['y'])) < 2.5 and 0 <= p['up'] < 2, (level, kind, p)
    if '--check' in sys.argv:
        assert json.loads(FILE.read_text()) == now, 'the models changed: run art/elite_points.py again'
    else:
        rows = []
        for level, row in now.items():
            inner = ',\n'.join(f'    "{key}": {json.dumps(value)}' for key, value in row.items())
            rows.append(f'  "{level}": {{\n{inner}\n  }}')
        FILE.write_text('{\n' + ',\n'.join(rows) + '\n}\n')
    print({level: {k: len(v) for k, v in row.items() if isinstance(v, list)} for level, row in now.items()})

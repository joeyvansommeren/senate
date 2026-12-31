"""Where smoke rises and where fires and lamps burn at the temples of gods.py, for the game.

Blender -b --factory-startup --python-exit-code 1 -P art/god_points.py             writes src/view/godPoints.json
Blender -b --factory-startup --python-exit-code 1 -P art/god_points.py -- --check  asks if that file still fits the models

x and y are tiles from the middle of the plot when the temple looks to side 0, up is the height in units of the models: the same
three numbers as CHIMNEYS in src/view/effects.ts, and they turn with the building in the same way.
"""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import detail_views
import models
import gods

FILE = Path(__file__).resolve().parent.parent / 'src' / 'view' / 'godPoints.json'


def fires(name, stage):
    """One point for each fire: the tongues of one flame lie close together."""
    m = kit.Model(stage + 7)
    detail_views.build(m, name, models.ALL[name][0], stage, 0)
    groups = []
    for point in m.lights:
        near = next((g for g in groups if sum((a-b)**2 for a, b in zip(g[0], point)) < .15**2), None)
        if near:
            near.append(point)
        else:
            groups.append([point])
    return [[round(sum(p[k] for p in g)/len(g), 3) for k in range(3)] for g in groups]


def points():
    def spots(rows):
        return [dict(x=x, y=y, up=up) for x, y, up in rows]
    found = {}
    for name, god in gods.GODS.items():
        open_ = fires('god_'+name, 4)
        found[name] = dict(size=god.n, smoke=spots(getattr(god, 'smoke', ())), altar=spots(fires('godaltar_'+name, 1)),
                           lamps=spots(open_), feast=spots(p for p in fires('godfeast_'+name, 1) if p not in open_))
    return found


if __name__ == '__main__':
    now = points()
    for name, row in now.items():
        for kind in ('smoke', 'altar', 'lamps', 'feast'):
            for p in row[kind]:
                assert max(abs(p['x']), abs(p['y'])) <= row['size']/2 and 0 < p['up'] < 4, (name, kind, p)
    if '--check' in sys.argv:
        assert json.loads(FILE.read_text()) == now, 'the models changed: run art/god_points.py again'
    else:
        rows = []
        for name, row in now.items():
            inner = ',\n'.join(f'    "{key}": {json.dumps(value)}' for key, value in row.items())
            rows.append(f'  "{name}": {{\n{inner}\n  }}')
        FILE.write_text('{\n' + ',\n'.join(rows) + '\n}\n')
    print({name: {k: len(v) for k, v in row.items() if k != 'size'} for name, row in now.items()})

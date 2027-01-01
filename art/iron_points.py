"""Where smoke rises and where fires and lamps burn at the works of iron.py, for the game.

Blender -b --factory-startup --python-exit-code 1 -P art/iron_points.py             writes src/view/ironPoints.json (then: bunx biome check --write on it)
Blender -b --factory-startup --python-exit-code 1 -P art/iron_points.py -- --check  asks if that file still fits the models

x and y are tiles from the middle of the plot (of the feet, for a person) when the picture looks to side 0, up is the height in
units of the models: the same three numbers as CHIMNEYS in src/view/effects.ts, and they turn with the building in the same way.
A lamp or a fire that moves has one row for each picture.
"""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import models # first: it loads the tables in their order
import kit
import detail_views
import figures
import iron

FILE = Path(__file__).resolve().parent.parent / 'src' / 'view' / 'ironPoints.json'
NEAR = .2


def spots(m, keys=('hot',)):
    """One point for each fire: what glows close together is one light."""
    groups = []
    for key in keys:
        for v in m.p.get(key, ((), ()))[0]:
            near = next((g for g in groups if sum((a-b)**2 for a, b in zip(g[0], v)) < NEAR**2), None)
            if near:
                near.append(v)
            else:
                groups.append([v])
    return [dict(zip(('x', 'y', 'up'), (round(sum(p[k] for p in g)/len(g), 2) for k in range(3)))) for g in groups]


def draw(name, stage):
    m = kit.Model(stage+7)
    detail_views.build(m, name, models.ALL[name][0], stage, 0)
    return m


def lamp(name, i):
    m = kit.Model(3)
    figures.draw(m, name, i/figures.FRAMES.get(name, 8))
    return spots(m)[0]


def points():
    x, y = iron.HEARTH
    # The mouth of each furnace glows. Sparks and slag are in the pictures of the work and need no light of their own.
    mouths = [dict(x=a, y=round(b-.33, 2), up=.13) for a, b in iron.FURNACES]
    y0, x0 = iron.channel(16)
    return {
        'ironyard': {
            'smoke': [dict(x=a, y=b, up=.8) for a, b in iron.FURNACES],
            'roast': [dict(x=x, y=y, up=.2)],
            'glow': mouths + [dict(x=x, y=y, up=.06), dict(x=iron.ANVIL[0], y=iron.ANVIL[1], up=.31)],
        },
        'ironadit': {
            'lamps': spots(draw('ironadit', 3)),
            'water': [dict(x=round(x0, 2), y=round(y0, 2), up=0)],
            'path': [dict(x=iron.MX, y=-.7, up=.04), dict(x=iron.MX, y=-1.35, up=.04)],
        },
        'ironadit_out': {'lamp': [spots(draw('ironadit_out', f))[0] for f in models.ALL['ironadit_out'][2]]},
        'ironcarry': {'lamp': [lamp('ironcarry', i) for i in range(8)]},
        'ironcut': {'picks': {str(f): [dict(zip(('x', 'y', 'up'), row)) for row in rows] for f, rows in iron.PICKS.items()}},
    }


if __name__ == '__main__':
    now = points()
    if '--check' in sys.argv:
        assert json.loads(FILE.read_text()) == now, 'the models changed: run art/iron_points.py again'
    else:
        rows = []
        for name, row in now.items():
            inner = ',\n'.join(f'    "{key}": {json.dumps(value)}' for key, value in row.items())
            rows.append(f'  "{name}": {{\n{inner}\n  }}')
        FILE.write_text('{\n' + ',\n'.join(rows) + '\n}\n')
    print({name: {k: len(v) for k, v in row.items()} for name, row in now.items()})

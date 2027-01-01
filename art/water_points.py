"""Where smoke rises, lamps hang, people stand and ships lie at the buildings of water.py, for the game.

Blender -b --factory-startup --python-exit-code 1 -P art/water_points.py             writes src/view/waterPoints.json, then bunx biome format --write
Blender -b --factory-startup --python-exit-code 1 -P art/water_points.py -- --check  asks if that file still fits the models

x and y are tiles from the middle of the plot when the building looks to side 0, up is the height in units of the models: the same
three numbers as CHIMNEYS in src/view/effects.ts, and they turn with the building in the same way. side = where somebody looks when
the building looks to side 0. from = the first stage that has it.
"""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import detail_views
import models
import coast
import water
from sizes import FIGURE

FILE = Path(__file__).resolve().parent.parent / 'src' / 'view' / 'waterPoints.json'
SMOKE = {'slip': [(1.76, 1.12, .72, 2)], 'gateinn': [(-1.51, 1.55, 1.7, 2)], 'shorehut': [(.1, -.34, .24, 2)]}  # x, y, up, from
REACH = .235 * FIGURE  # so far before the oyster tender stands his stake
# figure: x, y, side
SPOTS = {
    'slip': {'sawpair': [(-1.12, -.66, 0)], 'adze': [(0, -1.2, 0), (-.35, .55, 3)],
             'pegs': [(1.44, -.5, 1), (1.44, .25, 1), (.03, .3, 3)], 'tarbrush': [(1.42, -.6, 1), (1.42, .1, 1)],
             'launchpull': [(x, y, 0) for y in (-1.6, -1.15, -.7, -.25) for x in (.12, 1.42)]},
    'port': {'portclerk': [(.1, -.3, 3)]},
    'pier': {'angler': [(-.5, -1.25, 0)]},
    'breakwater': {'angler': [(.2, -.2, 3)]},
    'sauceyard': {'saucestir': [(-.1, .27, 0), (.8, -.1, 1)]},
    'pans': {'panrake': [(-.89 + .89*i, -.89 + .89*j + .35, 0) for i in range(3) for j in range(3)]},
    'oysterbed': {'oyster_wade': [(-.64 + .64*i + .04*((i+j) % 2), -.62 + .62*j + REACH, 0) for i in range(3) for j in range(3)]},
}


def lamps(name, stage, variant=0):
    m = kit.Model(100*variant + stage + 7)
    detail_views.build(m, name, models.ALL[name][0], stage, variant)
    return [[round(q, 3) for q in p] for p in getattr(m, 'lamps', ())]


def points():
    found = {}
    for name, (_, size, stages, variants) in water.MODELS.items():
        row = {'size': size}
        if name in SMOKE:
            row['smoke'] = [dict(zip(('x', 'y', 'up', 'from'), p)) for p in SMOKE[name]]
        lit = {}
        for stage in stages:
            for p in lamps(name, stage, variants-1):
                lit.setdefault(tuple(p), stage)
        if lit:
            row['lamps'] = [dict(zip(('x', 'y', 'up'), p), **{'from': stage}) for p, stage in lit.items()]
        if name in SPOTS:
            row['spots'] = {who: [dict(zip(('x', 'y', 'side'), (round(x, 3), round(y, 3), side))) for x, y, side in places]
                            for who, places in SPOTS[name].items()}
        if len(row) > 1:
            found[name] = row
    X, Y = water.CRANE
    found['port'] |= {
        'floor': water.Q,  # the quay, the pier and all that stands on them is so much higher than the ground
        'pier': dict(x=0, y=-3.5),
        'berths': [dict(x=-1.6, y=-3.7), dict(x=1.5, y=-3.9)],  # the middle of a coaster. The first lies below the crane
        'hook': dict(x=round(X+.02, 3), y=round(Y-1.33, 3), up=round(water.Q+1.2, 3)),
    }
    found['breakwater']['floor'] = .46
    found['slip']['foot'] = dict(x=coast.FOOT[0], y=coast.FOOT[1])  # slipfoot and slipfoam lie here, on the water
    # The river wharf stands on the ground itself. Its stage lies on the water, and a barge along the outer side of it.
    found['wharf'] = {'size': 4, 'stage': dict(x=0, y=-2.5), 'deck': coast.DECK, 'berths': [dict(x=0, y=-3.35)],
                      'spots': {'angler': [dict(x=-.55, y=-2.72, side=0)], 'portclerk': [dict(x=.3, y=-.1, side=0)]}}
    return found


if __name__ == '__main__':
    now = points()
    for name, row in now.items():
        for p in row.get('smoke', []) + row.get('lamps', []):
            assert max(abs(p['x']), abs(p['y'])) <= row['size']/2 and 0 < p['up'] < 4, (name, p)
        for who, places in row.get('spots', {}).items():
            assert who in models.figures.FIGURES, who
            assert all(max(abs(p['x']), abs(p['y'])) <= row['size']/2 + (name == 'wharf') for p in places), (name, who)
    if '--check' in sys.argv:
        assert json.loads(FILE.read_text()) == now, 'the models changed: run art/water_points.py again'
    else:
        rows = []
        for name, row in now.items():
            inner = ',\n'.join(f'    "{key}": {json.dumps(value)}' for key, value in row.items())
            rows.append(f'  "{name}": {{\n{inner}\n  }}')
        FILE.write_text('{\n' + ',\n'.join(rows) + '\n}\n')
    print({name: [k for k in row if k != 'size'] for name, row in now.items()})

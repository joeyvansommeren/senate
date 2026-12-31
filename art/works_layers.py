"""Blender -b --factory-startup --python-exit-code 1 -P art/works_layers.py

Compare the masks before rotation. All four cameras then see the very same
timber, pots and reeds. Check moving crews and every quantity in each bay.
"""
from collections import Counter
from functools import lru_cache
import json
from math import pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import town
import detail_views
import works_detail
from works_detail import parent
from works_views import BODIES, HEAPS, NAMES


def model(name, stage=1, variant=0):
    m = kit.Model(100*variant+stage+7)
    if name == 'store_hall':
        works_detail.build(m, name, lambda m, f, v: town.store_hall(m, 0), stage, variant)
    else:
        detail_views.build(m, name, models.ALL[name][0], stage, variant)
    missing = m.p.keys() - kit.S.keys() - {'hold', 'ghost', 'unseen'}
    assert not missing, (name, missing)
    return m


def points(m):
    return Counter(p for vertices, _ in m.p.values() for p in vertices)


@lru_cache(maxsize=4)
def base(name, stage=1):
    return points(model(name, stage))


def market_shadow(name, stage):
    """Reassemble the separate pictures in the same order as the market in play."""
    assembled = kit.Model()

    def part(label, turn, floor=1, variant=0):
        piece = model(label, floor, variant)
        assembled.at(0, 0, 0, turn*pi/2)
        for vertices, _ in piece.p.values():
            assembled.add(vertices, (), 'cast')

    if name == 'hallsite':
        for turn in range(4):
            part('hallraw', turn, stage)
    else:
        for turn, variant in enumerate((1, 0, 2, 0)):
            part('hallyard' if stage == 1 else 'hallwing', turn, variant=variant)
        if stage >= 3:
            part('hallround', 0)
        if stage >= 4:
            part('hallupper', 2)
    return points(assembled)


def check():
    assert len(set(NAMES)) == len(NAMES)
    for name in HEAPS:
        # A heap has one packed name per quantity. A second view would overwrite the first.
        assert models.ALL[name][3] == 1 and list(models.sides(name)) == [0], name
    targets = json.loads(Path(__file__).with_name('works_light.json').read_text())
    assert set(targets) == {f'{name}_{f}_{v}_{r}' for name in BODIES
                            for f in models.ALL[name][2] for v in range(models.ALL[name][3])
                            for r in models.sides(name)}
    count = layers = 0
    for name in NAMES:
        _, _, stages, variants = models.ALL[name]
        for stage in stages:
            for v in range(variants):
                m = model(name, stage, v)
                count += 1
                under = parent(name, v)
                if under:
                    mask = Counter(m.p['hold'][0])
                    expected = base(*under)
                    if name == 'quarryturf':
                        # Grass is also masked by the pit and floor below the yard.
                        assert expected <= mask, name
                    elif name == 'oilsweep':
                        # The animal casts its own shadow on the clear ground.
                        import oil_mill
                        ground = kit.Model(9)
                        oil_mill.floor(ground)
                        assert mask + points(ground) == expected, name
                    else:
                        assert mask == expected, (name, stage, v, len(mask-expected), len(expected-mask))
                    layers += 1
                if name in ('watch', 'watchfine'):
                    assert Counter(m.p['ghost'][0]) == base(name+'_top')
                if name == 'hewstage':
                    assert points(m) <= base('hewyard')
                if name == 'food' and v == 1:
                    assert points(m) == base('food', stage)
                if name in ('hall', 'hallsite'):
                    assert points(m) == market_shadow(name, stage), (name, stage)
    return count, layers


if __name__ == '__main__':
    total, masks = check()
    print(total, 'works models and', masks, 'matching masks')

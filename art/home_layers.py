"""Blender -b --factory-startup --python-exit-code 1 -P art/home_layers.py

A layer sees the whole building as an invisible mask. Compare its vertices
before rotation, so a misplaced sill or leaf fails even on the hidden side.
"""
from collections import Counter
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import detail_views
from handsome import H
from home_views import BODIES, LAYERS, LOOSE, SURFACES, body, sharpen
from surface_grain import MATERIAL


def model(name, floor, variant):
    m = kit.Model(100*variant+floor+7)
    detail_views.build(m, name, models.ALL[name][0], floor, variant)
    missing = m.p.keys() - kit.S.keys() - {'hold', 'ghost', 'unseen'}
    assert not missing, (name, floor, variant, missing)
    return m


def check_plot(m, name, floor, variant):
    limit = models.ALL[name][1]/2 + .0001
    for key, (vertices, _) in m.p.items():
        for x,y,_ in vertices:
            if max(abs(x),abs(y)) > limit:
                raise ValueError(f'{name}_{floor}_{variant} has {key} outside the plot at {(x,y)}')


def underlying(name, floor, variant):
    home = name.rsplit('_', 1)[0]
    if name.endswith('_burns'):
        return home, floor, variant//3
    if name.endswith('_roof'):
        # The game raises or lowers this two-storey roof in stack.ts.
        return home, 2, variant//3
    if name == 'home4_vine':
        return 'home4top', 1, variant
    if name == 'home4_lamp' or (name == 'home4_cloth' and floor == 2):
        return 'home4foot', 1, variant
    return home, floor, variant


def check_washing(m, name, floors, v):
    if name in ('home2', 'home2s') and floors == 3:
        # Both the tiled canopy and its striped replacement pass under
        # the folded coverlet. Even the lowest fold must clear the tiles.
        fabric = ('rug', 'shadeMadder', 'shadeLeaf')[v]
        # A garland in the same dye hangs on the balcony railing below.
        folds = [z for x,y,z in m.p[fabric][0] if abs(x) < .35 and y < -.8 and z > .65]
        assert folds and min(folds) > .82, (name, floors, v, 'coverlet')
    # The loose line in src/view/doors.ts is raised 20 pixels. Its poles
    # stand just outside the wall. Keep the hanging cloth between them clear.
    if name in ('home2', 'home2s') and floors > 1:
        x, y = (-.86 if v == 1 else .86), -.24
    elif name in ('home4top', 'home4mid'):
        x, y = ((.88, -.1), (.88, .32), (.78, .1))[v]
    elif name in ('home1', 'home1s') and floors > 1:
        x, y = ((.43, -.2), (-.43, -.2), (.33, -.14))[v]
    else:
        return
    for pigment in ('shadeBlue', 'shadeLeaf', 'shadeMadder', 'rug', 'weld', 'petal'):
        if pigment not in m.p:
            continue
        vertices, faces = m.p[pigment]
        for face in faces:
            across, along, high = zip(*(vertices[i] for i in face))
            # The cloth bellies out by .016 on a line .72 wide in signs.py.
            if (min(across) < x+.016 and max(across) > x-.016 and
                    min(along) < y+.31 and max(along) > y-.31 and
                    min(high) < .83 and max(high) > .56):
                raise ValueError(f'{name}_{floors}_{v} covers the washing with {pigment}')


def check_bodies():
    # The loose roof repairs and seasonal leaves can receive a finish.
    # A flame, tint stripe or lamp must never seed a new one.
    assert set(SURFACES).intersection(LAYERS) == {
        'home1_roof', 'home2_roof', 'home3_roof', 'home4_vine', 'ruinhome_weeds'}
    for key in ('furL', 'bark', 'sack', 'white', 'flower', 'doveBody', 'doveFeet',
                'coolBird', 'wheatD', 'gardenFigure', 'skin', 'clothW', 'hold'):
        assert key not in MATERIAL and 'home:'+key not in MATERIAL, key
    # A new garden keeps the old house's roof and flame pictures.
    for family in ('home1', 'home2'):
        assert sharpen(family+'s') == sharpen(family+'_roof') == sharpen(family+'_burns')
    targets = json.loads(Path(__file__).with_name('home_light.json').read_text())
    for name in BODIES:
        _, _, floors, variants = models.ALL[name]
        assert SURFACES[name] == tuple(f for f in floors if body(name, f))
        for floor in floors:
            for v in range(variants):
                m = model(name, floor, v)
                check_plot(m, name, floor, v)
                check_washing(m, name, floor, v)
                if body(name, floor):
                    for side in models.sides(name):
                        key = f'{name}_{floor}_{v}_{side}'
                        target = targets.pop(key)
                        assert 0 < target['picture'] < 255, key
                        stacked = name in ('home4foot', 'home4mid')
                        assert ('cap' in target) == ('exterior' in target) == stacked, key
                        if stacked:
                            assert target['exterior'] < target['cap'], key
                if name == 'home0':
                    assert 'doveBody' in m.p
                if name == 'home2s':
                    assert 'gardenFigure' in m.p
    assert not targets, targets.keys()
    for name in LOOSE + ('domus', 'domus_open', 'domussite'):
        _, _, floors, variants = models.ALL[name]
        for floor in floors:
            for v in range(variants):
                check_plot(model(name, floor, v), name, floor, v)


def check_stacks():
    """Every visible floor must fit the solid model that casts its shadow."""
    for v in range(models.ALL['home4'][3]):
        foot, middle, top = (model('home4'+piece, 1, v) for piece in ('foot','mid','top'))
        for floors in models.ALL['home4'][2]:
            if floors < 2:
                continue
            whole = model('home4', floors, v)
            parts = [foot]+[middle]*(floors-2)+[top]
            assert set(whole.p) == set().union(*(part.p for part in parts))
            for key, (vertices, _) in whole.p.items():
                # The middle and top pictures both start one floor above
                # the street. Only the repeated storeys need another lift.
                stacked = ((x,y,z+max(0,i-1)*H) for i, part in enumerate(parts)
                           if key in part.p for x,y,z in part.p[key][0])
                for a,b in zip(vertices, stacked, strict=True):
                    if any(abs(u-w) > .00001 for u,w in zip(a,b)):
                        raise ValueError(f'home4_{floors}_{v} has a misplaced {key} at {a}, expected {b}')


def check():
    check_bodies()
    check_stacks()
    count = 0
    for name in LAYERS:
        _, _, floors, variants = models.ALL[name]
        for floor in floors:
            for v in range(variants):
                m = model(name, floor, v)
                vertices = Counter(m.p['hold'][0])
                # The white stripes replace the corresponding coloured faces.
                if name.endswith('_cloth') and 'clothW' in m.p:
                    vertices.update(m.p['clothW'][0])
                parent = underlying(name, floor, v)
                assert sharpen(name) == sharpen(parent[0]), name
                base = model(*parent)
                expected = Counter(p for points, _ in base.p.values() for p in points)
                if vertices != expected:
                    raise ValueError(f'{name}_{floor}_{v} disagrees with the building')
                count += 1
    return count


if __name__ == '__main__':
    print(check(), 'home layers fit their models')

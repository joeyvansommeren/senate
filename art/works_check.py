"""Blender -b --factory-startup --python-exit-code 1 -P art/works_check.py

Check the moving freight set without drawing or opening any packed files.
Append -- path/to/roofs.npz to check the reed roofs after the snow pass.
"""
from collections import Counter
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import detail_views
import models
import figures
import surface_grain
import surface_map
import works_freight
import works_views
from face_pixels import faces
from sizes import FIGURE, figure_box
from works_layers import model as building, points


def build(name, frame):
    model = kit.Model(3)
    figures.draw(model, name, frame/figures.FRAMES.get(name, 8))
    works_freight.fit(model, name, frame)
    return model


def stock():
    # A heap has one packed view per quantity. The stone bays share a few
    # sides and an occluded bay can be empty, so not every view has a target.
    values = json.loads(Path(__file__).with_name('works_stock.json').read_text())
    for key, light in values.items():
        name, frame, variant, side = key.rsplit('_', 3)
        assert 0 < light < 255, key
        if name in works_views.PIECES:
            assert int(frame) < figures.FRAMES[name[1:]] and variant == '0' and int(side) < 4, key
            continue
        assert name in works_views.STOCK, key
        _, _, stages, variants = models.ALL[name]
        assert int(frame) in stages and int(variant) < variants and int(side) in models.sides(name), key
    for name in works_views.HEAPS:
        assert all(f'{name}_{n}_0_0' in values for n in (1, 2, 3)), name
    for name in works_views.PIECES:
        assert detail_views.FIGURES[name] == 'works'
        assert all(f'{name}_{i}_0_{r}' in values for i in range(figures.FRAMES[name[1:]]) for r in range(4))
    assert {key.rsplit('_', 3)[0] for key in values} == works_views.STOCK | works_views.PIECES


def check():
    assert set(works_views.FREIGHT) <= figures.FIGURES.keys()
    assert not set(works_views.FREIGHT) & models.ALL.keys()
    assert len(works_views.FREIGHT) == len(works_views.PROJECTED)
    assert works_views.SURFACES <= set(works_views.NAMES)
    assert works_views.PIECES <= works_views.PROJECTED
    assert not (works_views.PROJECTED - works_views.PIECES) & detail_views.FIGURES.keys()
    assert not set(works_views.BURNS) & works_views.SURFACES
    assert works_views.materials('mint_1_0_0', ['wool','furL','hair'], None)[0] == ''
    for name in ('bakery_work', 'goldfire', 'oilsweep', 'winetread', 'fold_sheep', 'pighut_pig',
                 'hallsign', 'yard_feed_work', 'mint_work', 'PdonkeyA', 'Pfarmer'):
        assert not surface_map.selected(name+'_1_0_0'), name
    # Compare complete 3D silhouettes. Every camera then sees the same cutout,
    # including the shoe at the end of each plank, even on the first frame.
    bed = points(build('oxcart', 0))
    count = 0
    for name in works_views.FREIGHT:
        for i in range(figures.FRAMES.get(name, 8)):
            model = build(name, i)
            key = f'P{name}_{i}_0_0'
            assert surface_map.selected(key), key
            if name.startswith('oxload_'):
                assert Counter(model.p['hold'][0]) == bed, key
            assert not (model.p.keys() - kit.S.keys() - {'hold'}), key
            tags = list(model.p)
            mapped = works_views.materials(key, tags, np.zeros((1,6)))
            assert len(tags) == len(mapped)
            for original, new in zip(tags, mapped):
                if original.startswith(('skin','nose','cheek','hair','fur','face','mask','ox','hold')):
                    assert not new, (key, original)
            assert any(surface_grain.MATERIAL.get('works:'+k, surface_grain.MATERIAL.get(k))
                       for k in mapped), key
            count += 1
    return count


def face_edges():
    # The cloth beside the cheek and the gunwale beside a crouching rower
    # can win the single centre ray while the face owns the game pixel.
    with TemporaryDirectory() as folder:
        for name, side in (('carrier_cloth', 0), ('barge_low', 3), ('barge_low_full', 3)):
            model = build(name, 0)
            size = figure_box(name)
            cells = [(x, y) for _, face, *_ in faces(model, *size, side) for x, y in face]
            assert cells, name
            path = Path(folder) / f'P{name}_0_0_{side}.npz'
            surface_map.record(model, size, 'P'+name, side, path)
            with np.load(path.parent/'surface'/path.name) as field:
                kind = field['kind']
                assert kind.any() and all(kind[y, x] == 0 for x, y in cells), name


def movement():
    # Project the *same* point through transfer, a porter's stride, and the
    # opposite swing of the two ends of the yoke. No screen or frame seed.
    for name in ('piece_grain','carrier_grain','carrier_clay'):
        homes = []
        for i in range(figures.FRAMES.get(name,8)):
            model = build(name, i)
            pigments = ('bank','bankL') if name.endswith('clay') else ('sack',)
            xyz = np.array([v for key in pigments for v in model.p[key][0]])
            data = np.column_stack((xyz, np.zeros_like(xyz)))
            works_freight.materials(f'P{name}_{i}_0_2', list(pigments), data)
            homes.append(data)
        assert np.allclose(homes, homes[0], atol=1e-6), name
    # Take the cart off its shafts and turn it into the stage. Its painted
    # panels and cloth must meet the same grain in both models.
    parked = building('troupecart')
    travelling = build('troupe', 1)
    for pigment in ('hallR', 'linenW'):
        mesh = np.array(travelling.p[pigment][0])
        data = np.column_stack((mesh, np.zeros_like(mesh)))
        works_freight.materials('Ptroupe_1_0_2', [pigment], data)
        assert np.allclose(data[:, :3], parked.p[pigment][0], atol=1e-6), pigment
    # The faces and cut lines of the great block undergo the same rotation.
    from hewing import LEFT, FRONT, BED, WIDE, LONG
    roller = np.array([[-WIDE/2, LONG/2, .066, -1., 0., 0.]])
    assert works_views.materials('loose_1_0_0', ['chalkCut', 'woodD'], roller) == ['chalkCut', '']
    assert np.allclose(roller, [LEFT, FRONT, BED, 0, -1, 0])
    sample = np.array([[-WIDE/2, .534*FIGURE+LONG/2, .302*FIGURE, -1., 0., 0.]])
    works_freight.materials('Poxload_great_0_0_0', ['chalkCut'], sample)
    assert np.allclose(sample, roller)
    # The wind changes the depth and slope of a panel, never its weave.
    sail = np.array([[.4, -.16, 1., .69, .72, 0.], [.4, -.18, 1., .73, .68, 0.]])
    works_freight.materials('Pship_1_0_2', ['sail'], sail)
    ids = np.full(2, surface_grain.MATERIAL['works:sail'])
    weave = surface_grain.marks(ids, sail[:, :3], sail[:, 3:])
    assert weave[0] == weave[1]


def snow(path):
    # A reed doormat takes no snow. The same reed on a shed does, including
    # when the cold hearth has its own layer for an active fire.
    count = 0
    with np.load(path) as roofs:
        for name in ('landing', 'fold', 'pighut', 'goldyard'):
            _, _, stages, variants = models.ALL[name]
            for stage in stages:
                for v in range(variants):
                    for side in models.sides(name):
                        key = f'{name}_{stage}_{v}_{side}'
                        assert key in roofs and (roofs[key] == 1).any(), key
                        count += 1
        assert not any(key.startswith('goldfire_') for key in roofs.files)
    print(count, 'reed roofs with snow')


if __name__ == '__main__':
    if '--' in sys.argv:
        snow(sys.argv[sys.argv.index('--')+1])
    stock()
    face_edges()
    movement()
    print(check(), 'freight frames, fixed cargo coordinates and matching cart cutouts')

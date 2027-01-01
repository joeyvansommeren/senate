"""Blender -b --factory-startup --python-exit-code 1 -P art/public_check.py

Compare the surfaces a layer hides against the complete model before projection.
This catches even differences on the hidden side, without drawing a pack.
"""
from collections import Counter
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import detail_views
import public_views as views
import surface_map
import stone
from roof_steps import family_of


def build(name, f=1, v=0):
    m = kit.Model(100*v+f+7)
    detail_views.build(m, name, models.ALL[name][0], f, v)
    return m


def points(m, keys=None):
    return Counter(vertex for key, (vertices, _) in m.p.items()
                   if keys is None or key in keys for vertex in vertices)


def check_pier(m, name, stage):
    # At the join of the two halves only the cap should reach the arch.
    # A second face at this height made a black strip across the pier.
    lift = 1 if name == 'stonepierlow' else 2
    foot = stone.arch_of(stage, lift)[3]
    for material in ('ashl', 'wetS'):
        heights = [z for x, _, z in m.p[material][0] if x == 0]
        assert max(heights) < foot, f'{material} covers the bearing'
    cap = [z for (x, _, z) in points(m, {'ring', 'ringDamp'}) if x == 0]
    assert math.isclose(max(cap), foot), 'cap does not meet the arch'


def base(name, f, v):
    if name.endswith('_burns'):
        return points(build(name[:-6], f, v//3))
    if name.endswith('_weeds'):
        return points(build(name[:-6]))
    if name == 'templebay':
        return points(build('temple', f))
    if name in ('tharches', 'thmoss'):
        return points(build('tharches') if name == 'thmoss' and f == 2 else build('thseats', 2))
    if name in ('aqwater', 'aqleak'):
        def half(side):
            q = build('aqtop', 1, side)
            return points(q, q.p.keys() - {'unseen'})
        front = half(0)
        if name == 'aqwater':
            return front + half(1)
        return front + Counter((x+1, y, z) for x, y, z in front.elements())
    if name.startswith('slip_') or name == 'portcrane':
        import water
        m = kit.Model(100*v+f+7)
        views.prepare(m)
        water.behind_hull(m, name[5:], f) if name != 'portcrane' else water.behind_crane(m)
        return points(m)
    if name == 'wharfcrane':
        import coast
        m = kit.Model(100*v+f+7)
        views.prepare(m)
        coast.behind_swing(m)
        return points(m)
    if name.startswith('godfeast_'):
        return points(build('god_' + name.removeprefix('godfeast_'), 4))
    if name.startswith('elite_'):
        return points(build('elite', f))
    under = dict(bathdry='largeBaths', bathfire='largeBaths', bathers='largeBaths',
                 domus_open='domus', clerks_work='clerks', aqwaterbend='aqbend')
    if name in under:
        return points(build(under[name]))
    # The grass follows its cut. What moves lies on one state.
    if name == 'ironcutsod':
        return points(build('ironcut', f))
    under = dict(oldslagsod=('oldslag', 1), ironadit_out=('ironadit', 3), irondrain=('ironadit', 3), ironyard_work=('ironyard', 2))
    if name in under:
        return points(build(*under[name]))


def check_water():
    # Only the foam moves. Include every vertex and its material so roofs,
    # foliage and fittings cannot reshuffle when the next picture is drawn.
    for name in ('fountain', 'fountainfine'):
        first = build(name)
        for f in (2, 3, 4):
            other = build(name, f)
            assert first.p['foam'] != other.p['foam'], (name, f, 'still water')
            for mat in (first.p.keys() | other.p.keys()) - {'foam'}:
                assert first.p.get(mat) == other.p.get(mat), (name, f, mat, 'moves with water')


def check_roofs():
    assert views.DEPTH <= models.ALL.keys(), sorted(views.DEPTH-models.ALL.keys())
    assert all(detail_views.OWNER[name] == 'works' for name in views.FROM_WORKS)
    assert all(detail_views.OWNER[name] == 'nature' for name in views.GARDEN)
    for name in ('shrine', 'shrinefine', 'well', 'wellfine', 'watch_top', 'watchfine_top'):
        model = build(name)
        family = family_of(name)
        for material in ('tile'+family+'Roll', 'tile'+family+'Pan', 'tile'+family+'Cap', 'eaveShade'):
            assert material in model.p, (name, material)
        size = models.ALL[name][1]
        # A quarter turn exchanges the two diagonals. The larger one
        # determines the tightest headroom in any of the four cameras.
        for mat, (vertices, _) in model.p.items():
            for x, y, z in vertices:
                if mat.startswith('tile') or name.endswith('_top'):
                    assert max(abs(x), abs(y)) <= size/2+.0001, (name, mat, x, y)
                assert 20*(abs(x)+abs(y))+math.sqrt(2400)*z < 20*size+170, (name, mat, 'cropped')


def check():
    count = layers = sides = 0
    errors = []
    check_roofs()
    check_water()
    assert views.LAYERS | views.SHADE_ONLY <= set(views.NAMES)
    protected = {'aqwater', 'aqwaterbend'}
    for name in views.NAMES:
        expected = views.body(name) and name not in protected
        for stage in models.ALL[name][2]:
            assert (stage in surface_map.APPROVED.get(name, ())) == expected, (name, stage)
    assert 'raft' in models.figures.FIGURES
    for name in sorted(views.NAMES):
        draw, size, stages, variants = models.ALL[name]
        for f in stages:
            for v in range(variants):
                key = f'{name}_{f}_{v}'
                try:
                    m = build(name, f, v)
                    # The centre of a three-tile span has no pier in the water.
                    if name == 'stonepier' and f == 4:
                        assert not m.p, 'pier in the middle of the navigation channel'
                    elif name in ('stonepier', 'stonepierlow'):
                        check_pier(m, name, f)
                    else:
                        assert m.p, 'empty model'
                    for keymat, (vertices, faces) in m.p.items():
                        assert keymat in kit.S or keymat in ('hold', 'unseen', 'ghost', 'catch', 'catchback'), keymat
                        assert all(math.isfinite(sum(p)) for p in vertices), 'non-finite coordinate'
                        assert all(0 <= min(face) and max(face) < len(vertices) for face in faces), keymat
                    if name in surface_map.PLINTHS:
                        # Verify that no part of the figure uses a base pigment.
                        limit = .56 if name == 'godfigure' else .27
                        for mat in surface_map.PLINTHS[name]:
                            assert max(z for _, _, z in m.p[mat][0]) <= limit+.0001, (name, mat)
                    if name == 'ruin5':
                        assert 'siteAsh' in m.p and 'ashD' not in m.p, 'bridge stone in the burnt pool'
                    if name == 'gatearch':
                        assert m.hip_cap in m.p, 'missing ridge for snow'
                    expect = base(name, f, v)
                    if expect is not None:
                        actual = points(m, {'hold'})
                        assert actual == expect, f'layer differs at {sum((actual-expect).values())} vertices'
                        layers += 1
                    count += 1
                    sides += len(models.sides(name))
                except Exception as error:
                    errors.append((key, repr(error)))
    for i in range(4):
        m = kit.Model()
        models.figures.FIGURES['raft'](m, i/4)
        assert m.p and set(m.p) <= kit.S.keys()
    print(count, 'public states,', sides, 'views,', layers, 'matching layers and 4 raft frames')
    if errors:
        raise ValueError(errors)


if __name__ == '__main__':
    check()

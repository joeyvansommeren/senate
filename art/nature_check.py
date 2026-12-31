"""Run in background Blender with -P art/nature_check.py. No renders or packs."""
from math import isfinite
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import detail_views
from nature_finish import NAMES, surface_tags
from surface_map import eligible


def build(name, frame, variant):
    model = kit.Model(100*variant + frame + 7)
    detail_views.build(model, name, models.ALL[name][0], frame, variant)
    return model


def check():
    if len(set(NAMES)) != len(NAMES):
        raise ValueError('Repeated nature job')
    # A sitting figure, moving water and parched earth are separate pictures.
    # Check every vertex and face in their masks before the shared camera rotation.
    bases = {'benchsit': ('gbench', 1, 0), 'troughwater': ('trough', 1, 0),
             'farm_dry': ('farm', 4, 0)}
    masks = {}
    for layer, base in bases.items():
        building = build(*base)
        building.cover()
        masks[layer] = building.p['hold']
    jobs = views = layers = 0
    for name in NAMES:
        _, size, frames, variants = models.ALL[name]
        # plantOf() always uses side zero. The game draws bare soil itself.
        if name.startswith('plot') and (list(frames) != list(range(2, 9))
                                        or variants != 2 or list(models.sides(name)) != [0]):
            raise ValueError(f'Unexpected field pictures for {name}')
        for frame in frames:
            for v in range(variants):
                key = f'{name}_{frame}_{v}'
                model = build(name, frame, v)
                if not model.p or min(size, len(models.sides(name))) < 1:
                    raise ValueError(f'No picture for {key}')
                if name in ('orchard', 'fruitpot', 'winehill', 'oilsoil', 'gwall', 'pwall', 'reeds'):
                    if model.p.keys() & {'reed', 'reedD', 'thatch', 'thatchD'}:
                        raise ValueError(f'Loose stems marked as roof snow on {key}')
                if name in ('gwall', 'pwall') and model.hip_cap not in model.p:
                    raise ValueError(f'Missing ridge for snow on {key}')
                for mat, (points, faces) in model.p.items():
                    if mat not in kit.S and mat not in ('hold', 'unseen'):
                        raise ValueError(f'Unknown material {key} {mat}')
                    if not faces or not all(isfinite(x+y+z) for x, y, z in points):
                        raise ValueError(f'Invalid geometry for {key} {mat}')
                if name in masks:
                    if model.p.get('hold') != masks[name]:
                        raise ValueError(f'{key} does not fit {bases[name]}')
                    layers += 1
                jobs += 1
                views += len(models.sides(name))

    # Fruit and blossom must not redraw the tree. Check every woody part,
    # including the shoots on the bare tree.
    for name in ('oak', 'youngoak', 'grove', 'fruit', 'planetree', 'kerbtree'):
        _, _, frames, variants = models.ALL[name]
        for v in range(variants):
            summer = build(name, 1, v)
            for frame in frames[1:]:
                other = build(name, frame, v)
                # The hanging seed pods of a plane use the two bark colours.
                wood = ('planeS',) if name in ('planetree', 'kerbtree') else ('bark', 'barkG', 'barkL')
                for mat in wood:
                    if summer.p.get(mat) != other.p.get(mat):
                        raise ValueError(f'{name} branches shifted in frame {frame}')
    # Harvest takes the standing half from the ripe field, including the shed.
    # An extra copy leaves overlapping faces in both sunlight and snow.
    ripe, half = build('farm', 3, 0), build('wheat', 3, 0)
    for material in ('daub', 'reed', 'reedD', 'blue'):
        if len(ripe.p[material][1]) != len(half.p[material][1]):
            raise ValueError(f'The half-cut field changed the shed ({material})')

    # A picker replaces the whole bearing olive. Compare the tree mesh, not
    # the extra hand-held spray or the wood of the ladder that follows it.
    for variant in (0, 1):
        for stage, start in ((6, 1), (7, 5)):
            tree = build('oiltree', stage, variant)
            for frame in range(start, start+4):
                picking = build('oilpick', frame, variant)
                if not picking.picker_paints or any(surface_tags('oilpick', picking.picker_paints)):
                    raise ValueError(f'Surface finish reached picker {frame}, variant {variant}')
                for key, (vertices, faces) in tree.p.items():
                    points, polys = picking.p[key]
                    if points[:len(vertices)] != vertices or polys[:len(faces)] != faces:
                        raise ValueError(f'Olive shifted below picker {frame}, variant {variant}')
                if eligible('oilpick', frame) != eligible('oiltree', stage):
                    raise ValueError('Olive finish changed when picking started')
    for frame, stage in ((1, 4), (2, 7)):
        if eligible('oilbench', frame) != eligible('oiltree', stage):
            raise ValueError('Olive finish changed at the bench')
    for layer in (*bases, 'clippedbird'):
        if any(eligible(layer, f) for f in models.ALL[layer][2]):
            raise ValueError(f'Static surface projection on {layer}')
    print(f'{len(NAMES)} names, {jobs} models, {views} views, {layers} fitted layers')


if __name__ == '__main__':
    check()

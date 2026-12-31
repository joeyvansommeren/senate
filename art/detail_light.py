"""Measure the detail trials in sunlit regions selected by geometry, never colour.

Run in background Blender with: -P art/detail_light.py -- MASK_FOLDER
Save one material number per final pixel for both the original and the new model.
"""
from pathlib import Path
import math
import sys

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import detail_street
import detail_views


def group(key, point, normal, name):
    if key.startswith('tile') or key == 'under':
        return 2
    if point.z < .085 and key in ('earth', 'gravel', 'pave', 'mud', 'sand'):
        return 3
    if name == 'kiln' and key == 'daub' and point.z >= .247:
        return 4  # the kiln dome is clay, not a tiled roof
    if key in ('lime', 'cream', 'ochre', 'rose', 'red', 'band', 'stone2', 'brick', 'brickD',
               'wash', 'newLime', 'homeLime') and abs(normal.z) < .3:
        return 1
    return 0


def sunlight(model, size, name, side=0, classify=group, *, visible=None, sun_only=True):
    """Project the nearest face at each game pixel. Snow also needs the shaded faces."""
    vertices, faces, materials = [], [], []
    for key, (points, polygons) in model.p.items():
        first = len(vertices)
        vertices.extend(points)
        faces.extend(tuple(i+first for i in p) for p in polygons)
        materials.extend([key] * len(polygons))
    tree = BVHTree.FromPolygons(vertices, faces)
    # Turn the camera and sun together by the inverse of the model rotation.
    from mathutils import Matrix
    view = Matrix.Rotation(side * math.pi / 2, 3, 'Z')
    across = view @ Vector((1, 1, 0)).normalized()
    near = view @ Vector((1, -1, 0)).normalized()
    vertical = Vector((0, 0, 1))
    camera = near * math.sqrt(.75) + vertical * .5
    down = near * .5 - vertical * math.sqrt(.75)
    el = math.radians(47)
    sun = ((near * .69 - across * .72) * math.cos(el) + vertical * math.sin(el)).normalized()
    w, h, foot = size if isinstance(size, tuple) else (size*80+80, size*40+190, size*20+20)
    mask = np.zeros((h, w), dtype=np.uint8)
    # The ochre home has blue shutters. Include their shadowed face too.
    accents = np.zeros_like(mask)
    px = 80 / math.sqrt(2)
    for y in range(h):
        start = camera*8 + down*((y+.5-h+foot)/px)
        for x in range(w):
            hit, normal, index, _ = tree.ray_cast(start + across*((x+.5-w/2)/px), -camera)
            if hit is None:
                continue
            if normal.dot(camera) < 0:
                normal = -normal
            key = materials[index]
            material = classify(key, hit, normal, name)
            if visible is not None:
                visible[y, x] = material
            if not sun_only:
                mask[y, x] = material
                continue
            if key in ('shutter', 'blue'):
                accents[y, x] = 2
            if material and normal.dot(sun) > .1 and tree.ray_cast(hit+normal*.0002, sun)[0] is None:
                mask[y, x] = material
                if key == 'ochre' and material == 1:
                    accents[y, x] = 1
    return mask, accents


def record_views(model, name, stage, variant, sides, folder, *, original=False):
    """Project the same light and camera for every surface and roof."""
    import home_light, works_light, public_light
    owner = detail_views.OWNER[name]
    classify = {'home': home_light.surface, 'works': works_light.surface, 'public': public_light.surface}[owner]
    draw, size, _, _ = models.ALL[name]
    base = None
    if owner in ('home', 'works') and not original:
        # Keep a second bit for pixels lit through both roof profiles.
        base = kit.Model(100*variant + stage + 7)
        draw(base, stage, variant)
    for side in sides:
        visible = np.zeros((size*40+190, size*80+80), np.uint8)
        lit, paint = sunlight(model, size, name, side, classify, visible=visible)
        masks = dict(lit=lit, visible=visible, paint=paint)
        if owner in ('home', 'works'):
            shared = lit > 0
            if base is not None:
                before, _ = sunlight(base, size, name, side, classify)
                shared &= lit == before
            masks['shared'] = shared
        path = Path(folder) / f'{name}_{stage}_{variant}_{side}.npz'
        np.savez_compressed(path, **masks)


def measure(folder, names, original=False):
    """Use the production build for each measured view, or the bare model for comparison."""
    Path(folder).mkdir(parents=True, exist_ok=True)
    for name in names:
        draw, _, stages, variants = models.ALL[name]
        for stage in stages:
            if not detail_views.body(name, stage):
                continue
            for v in range(variants):
                m = kit.Model(100*v+stage+7)
                if original:
                    draw(m, stage, v)
                else:
                    detail_views.build(m, name, draw, stage, v)
                record_views(m, name, stage, v, models.sides(name), folder, original=original)


def masks(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name in detail_street.BUILDINGS:
        draw, size, _, _ = models.ALL[name]
        f = 2 if name == 'home2' else 1
        for v in range(3 if name == 'home2' else 1):
            for new in (False, True):
                m = kit.Model(100*v+f+7)
                if new:
                    detail_street.prepare(m, name, v)
                draw(m, f, v)
                if new:
                    detail_street.add(m, name)
                mask, accents = sunlight(m, size, name)
                key = f'{name}_{f}_{v}_0-{int(new)}'
                np.save(folder / f'{key}.npy', mask)
                if name == 'home2' and v == 0:
                    np.save(folder / f'{key}-paint.npy', accents)


if __name__ == '__main__':
    masks(Path(sys.argv[sys.argv.index('--')+1]))

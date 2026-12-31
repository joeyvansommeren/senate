"""Keep direct sunlight and reflected light on public buildings close to their original levels."""
import json
from pathlib import Path
import sys

import numpy as np
from detail_finish import LAB, PALETTE, SLOTS, canvas, closest, expose
from public_views import DEPTH, body
from reduce import lab
from roof_steps import repainted

SURFACES = ('stone', 'roof', 'ground', 'wood', 'water')
REFERENCE = Path(__file__).with_name('public_light.json')

# Hand grades for exposed faces whose proportions change behind a fitting.
# Keep the approved light on both the whole face and the part still visible.
TRIM = {
    ('aqfoot_2_0_0', 'wood'): .995,
    ('aqpeg_1_0_3', 'wood'): 1.01,
    ('godfigure_1_2_1', 'wood'): .982,
    ('godfigure_2_2_0', 'wood'): .986,
    ('godfigure_2_2_1', 'wood'): .975,
    ('hallcentre_1_0_0', 'wood'): .9725,
    ('hallcentre_1_0_1', 'wood'): .984,
    ('hallcentre_1_0_2', 'wood'): .976,
    ('hallcentre_1_0_3', 'wood'): .98,
    ('site1_2_0_1', 'roof'): 1.002,
    ('site1_2_0_3', 'roof'): 1.004,
    ('site2_2_0_2', 'roof'): .997,
    ('site2_2_0_2', 'wood'): 1.016,
    ('site2_2_0_3', 'wood'): 1.018,
    ('site3_3_0_1', 'wood'): 1.024,
    ('stonehigh_2_1_2', 'stone'): 1.016,
    ('stonelow_2_1_2', 'stone'): 1.016,
    ('stonepier_3_0_3', 'stone'): .985,
    ('stonepierlow_2_0_0', 'stone'): .996,
    ('stonepierlow_2_0_3', 'stone'): .982,
    ('stonepierlow_2_1_0', 'stone'): .996,
    ('stonepierlow_2_1_3', 'stone'): .984,
    ('temple_4_0_3', 'wood'): 1.002,
    ('well_1_0_0', 'wood'): .985,
    ('well_1_0_2', 'water'): .983,
}

# Soften the glints beside the rope, across the braces, on the wet cap
# and under the eaves, without changing the mean light or the hue.
CONTRAST = {
    ('aqpeg_1_0_3', 'wood'): .7,
    ('hallcentre_1_0_2', 'wood'): .6,
    ('stonepier_3_0_3', 'stone'): .6,
    ('stonepierlow_2_0_3', 'stone'): .4,
    ('temple_4_0_3', 'wood'): .3,
}


# These public structures receive the workshop sun. The finished market
# keeps its approved colours. Only the unfinished walls are in this list.
WORKSHOP = {'watch': (1,), 'watch_top': (1,), 'watchfine': (1,), 'watchfine_top': (1,),
            'hallraw': (1, 2), 'hallcourt': (4,), 'hallround': (2,), 'hallupper': (2,)}


def workshop_view(key):
    parts = key.rsplit('_', 3)
    return len(parts) == 4 and parts[0] in WORKSHOP and int(parts[1]) in WORKSHOP[parts[0]]


def picture_target(key, image):
    """Mean of the original opaque pixels on the remaining public models."""
    name, f, _, _ = key.rsplit('_', 3)
    # Keep the five approved buildings and moving water as signed off.
    if not (body(name) or workshop_view(key)):
        return {}
    if (name in ('domus', 'largeBaths', 'aqwater', 'aqwaterbend', 'tharches') or
            (name == 'temple' and f == '5') or
            (name in ('thseats', 'thwall', 'thstage') and f == '2')):
        return {}
    on = image[..., 3] == 255
    return {'picture': round(float(image[on, :3].mean()), 2)} if on.any() else {}


def targets(sheets, masks, revised=None):
    from home_review import Sheets
    source = Sheets(sheets)
    for key in sorted(source.rows):
        if workshop_view(key):
            yield key, picture_target(key, source.read(key)[0])
    for file in sorted(masks.glob('*.npz')):
        if not body(file.stem.rsplit('_', 3)[0]):
            continue
        with np.load(file) as regions:
            lit = regions['lit']
        image = canvas(lit.shape, *source.read(file.stem))
        if revised:
            with np.load(revised / file.name) as regions:
                new = regions['lit']
        row = {}
        for i, label in enumerate(SURFACES, 1):
            area = (lit == i) & (image[..., 3] == 255)
            if not area.any():
                continue
            mean = image[area, :3].mean()
            if revised:
                common = area & (new == i)
                if common.any():
                    # A new lip can cover a run of pale stones. Balance
                    # the original face and the part still in sunlight.
                    paired = image[common, :3].mean()
                    # The harmonic mean balances relative errors on the two areas.
                    goal = 2*paired*mean/(paired+mean)
                    mean = np.clip(goal, .971*mean, 1.029*mean)
            row[label] = round(float(mean), 2)
        row.update(picture_target(file.stem, image))
        if row:
            yield file.stem, row


def small_area(current, target):
    """A tiny patch can jump over its target when all its pixels change ramp together."""
    rgb = PALETTE[current, :3]
    delta = (target - rgb.mean()) * len(rgb)
    change = PALETTE[SLOTS, :3].mean(1)[None, :] - rgb.mean(1)[:, None]
    distance = np.linalg.norm(LAB[current, None, :]-LAB[SLOTS], axis=2)
    # Change at most one pixel, using a close neighbour in the fixed palette.
    error = np.abs(change-delta)
    score = error + 16*distance
    score[distance > .085] = np.inf
    pixel, slot = np.unravel_index(score.argmin(), score.shape)
    if score[pixel, slot] < abs(delta):
        current[pixel] = SLOTS[slot]
    return current


def reflected(path, target, opaque, points, indices, lit, chroma):
    """Balance the light in shade and on fittings clear of the main sunlit faces."""
    surface = path.parent / 'surface' / path.with_suffix('.npz').name
    if 'picture' not in target or not surface.exists():
        return
    light = PALETTE[indices, :3].mean(1)
    error = target['picture'] - light.mean()
    if abs(error) <= target['picture']*.008:
        return
    name = path.stem.rsplit('_', 3)[0]
    with np.load(surface) as field:
        # Painted metal, wet timber and glass also reflect the sky on the
        # empty waterworks. Retain the protected masks on occupied buildings.
        safe = field['kind'][opaque] != 0
        if name in ('aqbasin', 'aqpeg', 'aqrubble', 'pierlow', 'pierhigh', 'pierhead',
                    'poolrim', 'poolcorner', 'fountain', 'fountainfine', 'wellfine'):
            safe |= field['material'][opaque] != 0
        shade = safe & ~field['sun'][opaque] & (lit == 0) & (light > 48)
        # On an isolated part the fittings can catch more light than the
        # whole shaded face. Include the wet oak, rope or painted linen when
        # the shadow alone cannot absorb the difference. Never move a
        # measured sunlit face or open the deep joints between two halves.
        if name in ('aqfoot', 'aqpeg', 'aqtop', 'aqlow', 'saqlow', 'plankrail',
                    'thscreen', 'thchair', 'stonepier', 'stonepierlow'):
            if abs(error)*len(light) > 24*shade.sum():
                shade = (field['material'][opaque] != 0) & (lit == 0) & (light > 48)
    if shade.any():
        # A deeper eave covers more stone. Do not recover all of that
        # missing sunlight by turning the cool wall underneath it white.
        limits = (-6, 6) if name in DEPTH else (-26, 38)
        lift = np.clip(error*len(light)/shade.sum(), *limits)
        goal = light[shade].mean()+lift
        indices[shade], _ = expose(points[shade], indices[shade], goal, chroma)


def colour(image, path):
    path = Path(path)
    opaque = image[..., 3] == 255
    name, _, variant, side = path.stem.rsplit('_', 3)
    pixels = image[opaque, :3]
    if name in DEPTH:
        # Roll off only the brightest marble before matching the sunlit
        # mean. Preserve a step above it for the wet rim and gilding.
        glare = np.maximum(0, pixels.mean(1)-211)
        pixels = pixels - glare[:, None]*[.18, .34, .57]
    points = lab(pixels)
    indices = closest(points, 1.03)
    # The moving foam never sets a new exposure for a stationary roof.
    ref = f'{name}_1_{variant}_{side}' if name in ('fountain', 'fountainfine') else path.stem
    target = REFERENCES.get(ref)
    if name in ('fountain', 'fountainfine'):
        # The old roof and plants varied with the water. Give the stationary
        # materials one reference across the four original pictures.
        frames = [REFERENCES[f'{name}_{i}_{variant}_{side}'] for i in range(1, 5)]
        target = {key: np.mean([frame[key] for frame in frames if key in frame])
                  for key in set().union(*frames)}
    if target:
        with np.load(path.with_suffix('.npz')) as regions:
            lit = regions['lit'][opaque]
        for i, label in enumerate(SURFACES, 1):
            area = lit == i
            if label not in target or not area.any() or (label == 'roof' and repainted(name)):
                continue
            key = ref, label
            goal = target[label] * TRIM.get(key, 1)
            values = points[area].copy()
            current = indices[area]
            if key in CONTRAST:
                light = values[:, 0]
                mean = light.mean()
                light[:] = mean + (light-mean)*CONTRAST[key]
                current = closest(values, 1.03)
            indices[area], best = expose(values, current, goal, 1.03, tolerance=.2)
            if len(current) <= 32 and best > .4:
                indices[area] = small_area(indices[area], goal)
        if not repainted(name):
            reflected(path, target, opaque, points, indices, lit, 1.03)
    image[opaque] = PALETTE[indices]
    return image


def steady_fountains(changed, out):
    """Reuse the first finished frame wherever a ripple cannot reach."""
    from PIL import Image
    # Hold the finished colour after palette rounding. A change in one
    # indirect ray can otherwise move a roof tile to the next colour step.
    families = set()
    for path in map(Path, changed):
        parts = path.stem.rsplit('_', 3)
        if parts[0] in ('fountain', 'fountainfine'):
            name, _, variant, side = parts
            families.add((path.parent, name, variant, side))
    for raw, name, variant, side in families:
        def frame(i):
            return f'{name}_{i}_{variant}_{side}'
        first = out / (frame(1)+'.png')
        mask = raw / (frame(1)+'.npz')
        if not (first.exists() and mask.exists()):
            continue  # An isolated proof may contain only one view.
        with Image.open(first) as im, np.load(mask) as field:
            base = np.array(im)
            water = field['visible'] == 5
        for i in (2, 3, 4):
            path = out / (frame(i)+'.png')
            mask = raw / (frame(i)+'.npz')
            if not (path.exists() and mask.exists()):
                continue
            with Image.open(path) as im, np.load(mask) as field:
                image = np.array(im)
                wet = water | (field['visible'] == 5)
            # Foam can cover the centre of one pixel at the water's edge.
            pool = np.lib.stride_tricks.sliding_window_view(np.pad(wet, 1), (3, 3)).any((2, 3))
            image[~pool] = base[~pool]
            tmp = path.with_suffix('.png.tmp')
            Image.fromarray(image).save(tmp, format='PNG')
            tmp.replace(path)


if __name__ == '__main__':
    data = dict(targets(*map(Path, sys.argv[1:])))
    REFERENCE.write_text('{\n' + ',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k, v in data.items()) + '\n}\n')
else:
    REFERENCES = json.loads(REFERENCE.read_text())

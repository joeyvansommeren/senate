"""Protect fired clay and pale fibres when the last colour is chosen.

Blender -b -P art/figure_colour.py -- RAW_DIR also builds these small masks
for existing renders of the same models, without running Cycles again.
"""
from pathlib import Path
import math
import sys
import numpy as np

OX, CLAY, OIL, WOOL, GOAT, WHITE, LIP, GLINT = range(1, 9)
PIGMENT = {'oxW': OX, 'oxWD': OX, 'clay': CLAY, 'samian': CLAY, 'oiljar': OIL, 'jarO': OIL, 'jarOD': OIL, 'jarW': OIL, 'dishL': CLAY,
           'wool': WOOL, 'woolD': WOOL, 'shorn': WOOL, 'goat': GOAT, 'white': WHITE}


def colour_of(material, name):
    key = material.split('_', 1)[0]  # include the shaded panels of a coat or tunic
    paint = PIGMENT.get(key, 0)
    if name in ('votive', 'milk', 'masonseal', 'sill', 'castskin'):
        return 0
    if paint == WOOL and not name.startswith(('sheep', 'shorn')):
        return 0
    return paint


def vessels(model):
    # Model.turn closes each profile with two rings. Keep the tall jars,
    # excluding plates, handles and the low smear on a potter's apron.
    for key in ('clay', 'samian'):
        if key not in model.p:
            continue
        vertices, faces = model.p[key]
        for upper, lower in zip(faces, faces[1:]):
            if len(upper) < 9 or len(lower) != len(upper):
                continue
            rim = np.mean([vertices[i] for i in upper], axis=0)
            height = rim[2] - vertices[lower[0]][2]
            if height > .1:
                yield rim, height


def record(model, name, frame, sides, folder):
    from detail_light import sunlight
    from sizes import figure_box
    paints = {key: colour_of(key, name) for key in model.p}
    path = Path(folder) / 'pigment'
    if not any(paints.values()):
        return
    path.mkdir(exist_ok=True)
    jars = list(vessels(model)) if CLAY in paints.values() else []
    for side in sides:
        clay = []

        def classify(key, point, normal, name):
            if paints[key] == CLAY:
                clay.append(tuple(point))
            return paints[key]

        mask, _ = sunlight(model, figure_box(name), name, side, classify, sun_only=False)
        if clay and jars:
            # The centre ray can miss a partially hidden jar. Only mark a
            # visible shoulder within one pixel of its own model-space point.
            y, x = np.where(mask == CLAY)
            points = np.asarray(clay)
            angle = side * math.pi / 2
            for rim, height in jars:
                below = rim[2] - points[:, 2]
                radius = np.linalg.norm(points[:, :2] - rim[:2], axis=1)
                lip = (abs(below) < .001) & (radius < .095*height)
                mask[y[lip], x[lip]] = LIP
                reach = .175 if name == 'porter' else .22
                shoulder = rim + height * np.array([reach*math.sin(angle), -reach*math.cos(angle), -.31])
                dist = np.linalg.norm(points - shoulder, axis=1)
                i = dist.argmin()
                if dist[i] < .019 or name.endswith('_jar') or name == 'porter':
                    mask[y[i], x[i]] = GLINT
        np.savez_compressed(path / f'P{name}_{frame}_0_{side}.npz', paint=mask)


# The five fire colours are interleaved with unrelated entries in the town palette.
FIRE = (95, 209, 210, 211, 96)
GOLD = (252, 94, 105, 208, 221, 220)
# Neutral greys, cool half-tones and warm white, ordered by value.
HIDE = (32, 157, 158, 33, 41, 34, 42, 159, 160, 43, 225, 111, 44, 227, 112, 229, 113, 39, 16)


def beside(mask):
    p = np.pad(mask, 1)
    return p[1:-1,:-2] | p[1:-1,2:] | p[:-2,1:-1] | p[2:,1:-1]


def finish(image, paint, name):
    from detail_finish import PALETTE
    active = (paint != 0) & (image[..., 3] == 255)

    def replace(region, sources, targets):
        pixels = image[region]
        for source, target in zip(sources, targets):
            pixels[(pixels == PALETTE[source]).all(1)] = PALETTE[target]
        image[region] = pixels

    coat = active & (paint == OX)
    if coat.any():
        # One value scale for the ox at rest, in harness and at the plough.
        value = image[coat, :3].mean(1)
        ramp = PALETTE[list(HIDE)]
        value += np.clip((value - 185) * .19, 0, 9)
        image[coat] = ramp[np.abs(value[:, None] - ramp[:, :3].mean(1)).argmin(1)]
    white = active & ((paint == WHITE) | (paint == WOOL))
    if white.any():
        replace(white, GOLD, (16, 15, 14, 14, 13, 13))
    goat = active & (paint == GOAT)
    if goat.any():
        replace(goat, GOLD, (15, 14, 13, 13, 56, 55))

    jar = active & np.isin(paint, (CLAY, OIL, LIP, GLINT))
    if not jar.any():
        return
    # A mixed pixel at the outline can pick up fire orange as well.
    replace(jar | beside(jar), FIRE, (27, 254, 254, 155, 156))
    carried = name.endswith('_jar') or name == 'porter'
    if carried:
        # Keep a continuous dark edge where the vessel meets hair or a veil.
        contact = jar & beside((image[..., 3] == 255) & ~jar)
        image[contact] = PALETTE[2]
        top = np.where(jar)[0].min()
        image[top, jar[top]] = PALETTE[1]
    else:
        image[jar & (paint == LIP)] = PALETTE[1]
    # Let crowded cargo catch a softer light than the single shoulder jar.
    light = jar & (paint == GLINT)
    if carried and (light & contact).any():
        # A small head can cover part of the shoulder. Keep the glint
        # on the pottery side of the separating line.
        y, x = np.argwhere(light)[0]
        rows, cols = np.where(jar & ~contact)
        if len(rows):
            i = ((rows - y)**2 + (cols - x)**2).argmin()
            light[y, x] = False
            light[rows[i], cols[i]] = True
    elif not carried:
        light &= image[..., 0] > 170
    image[light] = PALETTE[8 if carried else 31]


def apply(image, source, name):
    if name == 'fold_sheep':  # This layer contains only the sheep inside the pen.
        finish(image, np.full(image.shape[:2], WOOL, np.uint8), name)
    elif name.startswith('P'):
        path = source.parent / 'pigment' / (source.stem + '.npz')
        if path.exists():
            with np.load(path) as field:
                paint = field['paint']
            # The face owns a pixel by area. The material mask uses just its centre.
            from PIL import Image
            from reduce import face_notes
            with Image.open(source) as raw:
                for _, cells, *_ in face_notes(raw):
                    for x, y in cells:
                        paint[y, x] = 0
            finish(image, paint, name[1:])


if __name__ == '__main__':
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import kit, models, figures, works_freight
    from works_views import FREIGHT
    figures.include_visitors()
    folder = Path(sys.argv[sys.argv.index('--')+1])
    for name in figures.FIGURES:
        count = figures.FRAMES.get(name, 8)
        for i in range(count):
            if not (folder / f'P{name}_{i}_0_0.png').is_file(): continue
            model = kit.Model(3)
            figures.draw(model, name, i/count)
            if name in FREIGHT:
                works_freight.fit(model, name, i)
            record(model, name, i, range(4), folder)

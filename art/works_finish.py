"""The fixed palette and warm surface light of the original works."""
from contextlib import nullcontext
import json
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from detail_finish import PALETTE, SURFACES, closest, expose
from paint import preserve
from reduce import PAL, lab, finish_surfaces
from roof_steps import repainted
from works_views import BODIES, STOCK, HEAPS, PIECES, TRADES

TARGET = json.loads(Path(__file__).with_name('works_light.json').read_text())
STOCK_LIGHT = json.loads(Path(__file__).with_name('works_stock.json').read_text())


def stock_targets(before):
    # The sheets store a heap with its contact shadow. Use only its solid
    # pixels, as for the warehouse bays. A shared bay may omit a side.
    result = {}
    for key in sorted(before.rows):
        name = key.rsplit('_', 1)[0]
        if name in HEAPS:
            frame = key+'_0_0'
        elif key.rsplit('_', 2)[0] in PIECES:
            # The hand cutout hides a different part of a load at each end
            # of the transfer. Restore the light of that same visible part.
            pose, side = key.rsplit('_', 1)
            frame = pose+'_0_'+side
        elif key.rsplit('_', 3)[0] in STOCK:
            frame = key
        else:
            continue
        old, _, _ = before.read(key)
        opaque = old[..., 3] == 255
        if opaque.any():
            result[frame] = round(float(old[opaque, :3].mean()), 3)
    return result


def warm_shadows(ids):
    """Keep the original ramp's darkest tone where there is no deep recess."""
    darkest = 1 + PAL.mean(1).argmin()
    ids[PALETTE[ids, :3].mean(1) < PALETTE[darkest, :3].mean()] = darkest


def colour(image, path):
    key = Path(path).stem
    name = key.rsplit('_', 3)[0]
    on = image[..., 3] == 255
    trade = name in TRADES
    rgb = image[on, :3]
    if trade:
        # Keep warmth in the sun, with a little reflected sky in the
        # darkest joints. Cap plaster before the nearest palette step.
        level = rgb.mean(1, keepdims=True)
        cool = np.clip((85-level)/65, 0, 1)
        rgb = rgb*(1-.15*cool) + cool*[6, 7, 13]
        rgb += np.maximum(0, 1-abs(level-153)/100)*[15, 15, 11]
        rgb = np.minimum(rgb, [245, 234, 212])
    points = lab(rgb)
    body = name in BODIES
    chroma = .84 if body and not trade else 1.2
    ids = closest(points, chroma)
    if body:
        target = TARGET[key]
        with np.load(Path(path).with_suffix('.npz')) as file:
            lit = file['lit'][on]
            shared = file['shared'][on]
        ids = preserve(ids, points, PALETTE, np.asarray(target['accents']), np.zeros(len(ids), bool))
        if name == 'hallcourt':
            # Where a wing covers the pavement Blender returns black.
            # Keep the warm floor of the original ramps under the arcade.
            warm_shadows(ids)
        for i, label in enumerate(SURFACES, 1):
            area = lit == i
            if label not in target or not area.any():
                continue
            whole, paired = target[label]
            # Do not darken a new sunlit roll to the mean of an old flat
            # roof. A lighter kiln skin also keeps its own highlights.
            if (label == 'roof' and repainted(name)) or trade and (label == 'roof' or (name == 'kiln' and label == 'wall')):
                continue
            ids[area], _ = expose(points[area], ids[area], whole, chroma, tolerance=.003,
                                  paired=paired, shared=shared[area])
    elif key in STOCK_LIGHT and len(ids):
        ids, _ = expose(points, ids, STOCK_LIGHT[key], 1.2)
    image[on] = PALETTE[ids]
    return image


def stones(image, path, surface):
    """Paint the four rocks first, then dress the same face on the cart and bed."""
    import rocks
    from tempfile import TemporaryDirectory

    path = Path(path)
    with TemporaryDirectory(dir=path.parent) as folder:
        source = Path(folder) / path.name
        Image.fromarray(image).save(source)
        parts = path.stem.split('_')
        with np.load(surface) if surface.exists() else nullcontext() as field:
            for rock in range(4):
                dest = path.with_name(rocks.ROCKS[parts[0]].format(*parts, r=rock)+'.png')
                temp = dest.with_suffix('.tmp')
                painted = finish_surfaces(rocks.paint(source, rock), field)
                Image.fromarray(painted).save(temp, format='PNG')
                os.replace(temp, dest)


if __name__ == '__main__':
    # The reference is v1.0, before either detail pass.
    from home_finish import targets
    from home_review import Sheets

    folder, original, revised, destination = map(Path, sys.argv[1:])
    before = Sheets(folder)
    rows = targets(folder, original, revised)
    for key, row in rows.items():
        old, _, _ = before.read(key)
        row['picture'] = round(float(old[old[..., 3] == 255, :3].mean()), 3)
    lines = ['  '+json.dumps(key)+': '+json.dumps(row) for key, row in rows.items()]
    destination.write_text('{\n'+',\n'.join(lines)+'\n}\n')
    stock = stock_targets(before)
    destination.with_name('works_stock.json').write_text(json.dumps(stock, indent=2)+'\n')
    print(len(rows), 'views and', len(stock), 'stock pictures')

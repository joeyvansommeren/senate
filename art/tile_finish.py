"""Finish fired roofs, split wood, straw and moss within the ramps of their family.

The material pass distinguishes clay from wood, bronze, plaster and the
pots below a roof.
"""
import numpy as np

import roof_steps

FAMILY = {name: i for i, name in enumerate(roof_steps.RAMPS, 1)}


def roof(name, tags, visible):
    tones = {}
    if name == 'home0':
        tones.update(dict.fromkeys(('reed', 'reedD', 'reedTip'), FAMILY[roof_steps.family_of(name)]))
    for key in tags:
        family = roof_steps.owner(key)
        if family:
            tones[key] = FAMILY[family]
    if not tones:
        return None
    clay = np.array([tones.get(key, 0) for key in tags], np.uint8)[visible]
    if name == 'granary' and 'trim' in tags:
        # The wall cap peeks between rolls along the lower course.
        # Cover just the enclosed tips, leaving the cornice itself alone.
        y, x = np.where(visible == tags.index('trim'))
        tiled = np.pad(clay != 0, 1)
        enclosed = sum(tiled[y+j, x+i].astype(int) for j in range(3) for i in range(3)) >= 5
        clay[y[enclosed], x[enclosed]] = FAMILY[roof_steps.family_of(name)]
    return clay


# Steps in the fixed game palette, from the deepest groove to a sunlit lip.
RAMPS = {FAMILY[name]: steps for name, steps in roof_steps.RAMPS.items()}


def paint(image, clay, palette):
    on = (clay != 0) & (image[..., 3] == 255)
    if not on.any():
        return
    y, x = np.where(on)
    firing = clay[y, x]
    light = image[y, x, :3].mean(axis=1)
    value = light.copy()
    for name, look in roof_steps.FAMILIES.items():
        if 'lift' in look:
            dark = firing == FAMILY[name]
            value[dark] = look['lift'] + light[dark]*.52
    colours = np.zeros_like(clay)
    for firing_id, indices in RAMPS.items():
        take = firing == firing_id
        if not take.any():
            continue
        ramp = np.asarray(indices, np.uint8)
        levels = palette[ramp, :3].mean(1)
        nearest = np.searchsorted((levels[1:]+levels[:-1])*.5, value[take])
        colours[y[take], x[take]] = ramp[nearest]

    # Test after palette rounding. A lit roll continues into an adjacent
    # pixel, often diagonally. Lower lone peaks within the roof to that step.
    padded = np.pad(colours, 1)
    neighbours = np.array([padded[y+j, x+i] for j in range(3) for i in range(3) if (j, i) != (1, 1)])
    levels = palette[:, :3].sum(1)
    brightest = neighbours[levels[neighbours].argmax(0), np.arange(len(y))]
    alone = ((neighbours != 0).sum(0) >= 5) & (levels[colours[y, x]] > levels[brightest])
    colours[y[alone], x[alone]] = brightest[alone]
    image[y, x] = palette[colours[y, x]]

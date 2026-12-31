"""Finish fired roofs with the brick and rose tones of the houses.

The material pass distinguishes clay from wood, bronze, plaster and the
pots below a roof. Only the narrow cap can carry the orange edge light.
"""
import numpy as np

OLD, RED, PALE, CAP, PAN = range(1, 6)


def roof(name, tags, visible):
    # The same tile is a pan under a new pale roll and a roll on an old roof.
    if 'tileBurnt' in tags:
        base, cap = OLD, 'tileA'
    elif 'tileBlush' in tags:
        base, cap = PALE, 'tileSun'
    elif 'tileSun' in tags:
        base, cap = RED, 'tileC'
    elif 'tileRussetRoll' in tags or 'tileApricotRoll' in tags:
        base, cap = (PALE if 'tileApricotPan' in tags else RED), 'tileSunCap'
    else:
        return None
    fired = {'tileA', 'tileB', 'tileC', 'tileD', 'tileBurnt', 'tileRust', 'tileSun',
             'tileOld', 'tileBlush', 'tileMended', 'tileRussetPan', 'tileRussetRoll',
             'tileApricotPan', 'tileApricotRoll'}
    tones = dict.fromkeys(fired, base)
    tones[cap] = CAP
    if 'tileBlush' in tags:
        tones['tileRust'] = PAN
    clay = np.array([tones.get(key, 0) for key in tags], np.uint8)[visible]
    if name == 'granary' and 'trim' in tags:
        # The wall cap peeks between rolls along the lower course.
        # Cover just the enclosed tips, leaving the cornice itself alone.
        y, x = np.where(visible == tags.index('trim'))
        tiled = np.pad(clay != 0, 1)
        enclosed = sum(tiled[y+j, x+i].astype(int) for j in range(3) for i in range(3)) >= 5
        clay[y[enclosed], x[enclosed]] = PAN
    return clay


# Steps in the fixed game palette, from the deepest groove to a sunlit lip.
# The oldest clay is browner. New clay has the palest pink along the rolls.
RAMPS = {
    OLD: (248, 1, 2, 129, 130, 3, 151, 4, 29, 153, 154, 6, 155),
    RED: (248, 1, 144, 24, 145, 146, 25, 147, 148, 26, 149, 150, 27, 254, 155, 243),
    PALE: (248, 1, 2, 129, 130, 25, 147, 151, 26, 149, 153, 27, 254, 155, 243, 31, 7, 202),
    CAP: (248, 1, 2, 129, 3, 147, 4, 149, 5, 27, 254, 200, 243, 201, 202, 247),
}


def paint(image, clay, palette):
    on = (clay != 0) & (image[..., 3] == 255)
    if not on.any():
        return
    y, x = np.where(on)
    firing = clay[y, x]
    light = image[y, x, :3].mean(axis=1)
    # The house profile has a deeper pan. Compress the bright crests of
    # the close-set civic tiles without lifting the shade below the eaves.
    value = np.interp(light, [0, 60, 100, 145, 185, 225], [0, 53, 91, 138, 158, 163])
    pale = firing == PALE
    value[pale] = np.interp(light[pale], [0, 64, 125, 166, 198, 228], [0, 57, 99, 144, 167, 174])
    # The exposed pan between the pale rolls takes more shade than the roll.
    pan = firing == PAN
    value[pan] = light[pan]*.71
    firing[pan] = RED
    cap = firing == CAP
    value[cap] = np.minimum(light[cap], 184)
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

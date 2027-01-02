"""The thin light lines on the water: rings, a wake, a net, a fishing line, the ropes of a ship.

They are one pixel wide. reduce.py gives every edge of a figure a dark contour, so it would draw them black. A model paints them
in one of the materials below. Blender shows such a material as a pure signal colour that only the camera sees. sprite() takes the
signal out of the raw picture before it does anything else, and when the picture is finished lay() puts the true colour of the
palette there, only where nothing else is drawn.
"""
import re

import numpy as np

# material: the signal, the colour in the picture, and how much of a pixel it must cover. A rope has a second, thinner step.
LINES = {
    'waterDeep': ((0, 0, 1), '27485a', .4),   # the calm shade where something stands in the water
    'waterCalm': ((0, 1, 0), '84b3b6', .24),
    'waterWhite': ((1, 0, 1), 'e0eeea', .24),
    'waterCord': ((0, 1, 1), 'd3bf9c', .3),
    'waterRope': ((1, 0, 0), 'bda687', .2),
}
THIN = {'waterCord': ('a39d90', .13)}
# Who may use them. All other pictures never come here. water.py is checked against this list by water_check.py.
NAMES = tuple("""
wade rake_wade feel_wade oyster_wade castnet angler
coaster coaster_full coaster_pier coaster_rig grainship grainship_anchor
""".split())
MODELS = ('pier', 'breakwater', 'oysterbed', 'weir', 'portwet', 'portcorner', 'portfoam', 'slipfoot', 'slipfoam', 'wharfstage', 'wharflow', 'slip_boat', 'slip_barge', 'slip_coaster')
# The warships of warships.py and warboats.py paint with the same lines.
WARSHIPS = tuple('trireme trireme_half trireme_rest liburna liburna_rest mast_trireme mast_trireme_half mast_liburna wake_trireme wake_trireme_half wake_liburna guardboat guardboat_rest guardboat_hurt raidboat raidboat_rest raidboat_hurt mast_guardboat wake_guardboat wake_raidboat'.split())
ASKS = re.compile(rf'^(P({"|".join(NAMES + WARSHIPS)})|{"|".join(MODELS)})(_\d+){{2,3}}$')


def asks(stem):
    return bool(ASKS.match(stem))


def take(image, big):
    """The raw picture without its signals, and one number for each pixel of the game: 0, or 1 + the place of its colour in TRUE."""
    from PIL import Image  # Blender reads this file too, and has no Pillow
    raw = np.array(image.convert('RGBA'))
    high, low, solid = raw[..., :3] > 200, raw[..., :3] < 60, raw[..., 3] > 0
    h, w = raw.shape[0]//big, raw.shape[1]//big
    lines = np.zeros((h, w), np.uint8)
    for name, (signal, _, least) in LINES.items():
        found = solid & np.logical_and.reduce([high[..., i] if on else low[..., i] for i, on in enumerate(signal)])
        if not found.any():
            continue
        raw[found] = 0
        part = found.reshape(h, big, w, big).mean((1, 3))
        if name in THIN:
            lines[part > THIN[name][1]] = TRUE.index(name+' thin') + 1
        lines[part > least] = TRUE.index(name) + 1
    clean = Image.fromarray(raw)
    clean.info = dict(image.info)  # the notes about faces
    return clean, lines


TRUE = [*LINES, *(name+' thin' for name in THIN)]
COLOURS = np.array([list(bytes.fromhex(c)) for c in ([row[1] for row in LINES.values()] + [row[0] for row in THIN.values()])], np.uint8)


def lay(sprite, lines):
    on = (lines > 0) & (sprite[..., 3] == 0)
    sprite[on, :3] = COLOURS[lines[on]-1]
    sprite[on, 3] = 255
    return sprite

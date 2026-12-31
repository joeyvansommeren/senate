"""Palette proof. Keep all shipped paints. Spend the spare slots on ramps before surfaces."""
import numpy as np

from detail_cost import PALETTE, ROWS, baseline, indexed
from detail_indexed import canvas
from reduce import GRAPES, PAL, RAMPS, lab
from paint import lch, shift, strongest as rank, preserve

# Colours of the lilac spikes in plants.py. The yellow flowers already use gold.
FLOWERS = ('766d93', '8f86ac')
DARK = ('151422', '242035', '302c45', '463b55')
# In the two-table comparison all ramps get their fine intervals somewhere.
# In the shared version give priority to the accent ramps, even the rarest ones.
FINE = {
    'shared': 'cloth water gold fire red rose ochre olive marble skin grapes wheat',
    'town': 'tile plaster wood stone earth bank ochre water marble fire',
    'life': 'leaf grass olive soil red rose cloth skin grapes cool wheat gold fire',
}
PLANTS = frozenset('''oak pine cypress olive fruit stump shoot youngoak youngpine grove pinegrove
    macchia deco plant reeds garden herbs roses bedcone bededge bedcorner hedge hedgepier hedgearch
    clippedbird topiary fruitpot flowerring orchard lilies planetree kerbtree treebase oiltree'''.split())
HOME = 'home2_2_0_0'


def bank(name):
    """Standing crops and field surfaces travel with the ground."""
    return 'life' if name.startswith('P') or name.split('_')[0] in PLANTS else 'town'


def swatches(hexes):
    return np.array([list(bytes.fromhex(c)) for c in hexes], np.uint8)


def reserve(which):
    # The palette also contains the rock paints, transparent entry and both shadows.
    assert np.array_equal(PALETTE[1:1+len(PAL), :3], PAL)
    ramps = {k: swatches(v.split()) for k, v in RAMPS.items()}
    ramps['grapes'] = GRAPES.astype(np.uint8)
    ramps['flowers'] = swatches(FLOWERS)
    extra = [*swatches(DARK), *ramps['flowers']]
    for name, rgb in ramps.items():
        # Insert two intermediate shades in every high-priority interval. The
        # remaining ramps get their two shades in their widest perceptual gap.
        gaps = np.linalg.norm(np.diff(lab(rgb), axis=0), axis=1)
        intervals = range(len(gaps)) if name in FINE[which].split() else [gaps.argmax()]
        for i in intervals:
            steps = 3 if name in ('fire', 'flowers') else 2
            extra.extend(np.rint(np.linspace(rgb[i], rgb[i+1], steps+2)[1:-1]))
    return np.vstack((PALETTE[:123], np.column_stack((extra, [255]*len(extra))))).astype(np.uint8)


def fit(which, images):
    """Fill remaining gaps by colour error. A repeated pixel gets no more votes."""
    reserved = reserve(which)
    bands = np.concatenate([a[a[..., 3] == 255, :3] for name, a in images.items()
                            if which == 'shared' or bank(name) == which])
    # One vote per occupied RGB cell, however big the wall or small the leaf.
    # Among the earth, tile and foliage colours, keep choosing the shade that
    # removes the most squared colour error left by the existing anchors.
    # The last cell has only one possible channel value, 255.
    colours = np.minimum(np.unique(bands // 3, axis=0).astype(float)*3 + 1, 255)
    coords = lab(colours)
    _, chroma, hue = lch(coords).T
    keep = (hue >= 25) & (hue < 163) & (chroma < .12)
    weights = [1, 1.35, 1.35]
    colours, coords = colours[keep], coords[keep]*weights
    anchors = lab(reserved[reserved[:, 3] == 255, :3])*weights
    error = ((coords[:, None] - anchors[None])**2).sum(2).min(1)
    # Test the centres of occupied ten-level cells, not every possible RGB.
    _, cells = np.unique(colours // 10, axis=0, return_inverse=True)
    cells = cells.ravel()
    samples = np.rint(np.stack([np.bincount(cells, c)/np.bincount(cells) for c in colours.T], axis=1))
    candidates = lab(samples)*weights
    distances = ((candidates[:, None] - coords[None])**2).sum(2)
    more = []
    for _ in range(256-len(reserved)):
        best = np.maximum(0, error - distances).sum(1).argmax()
        more.append([*samples[best], 255])
        error = np.minimum(error, distances[best])
    result = np.vstack((reserved, more)).astype(np.uint8)
    assert result.shape == (256, 4) and len(np.unique(result, axis=0)) == 256
    assert np.array_equal(indexed(result[None], result)[0], np.arange(256))
    return result


def strongest(ids):
    return rank(ids, PALETTE)


def keep_accents(numbers, image, palette, name, calibrated=()):
    opaque = image[..., 3] == 255
    protected = np.zeros(opaque.sum(), bool)
    for _, _, mask in calibrated:
        protected |= mask[opaque]
    numbers[opaque] = preserve(numbers[opaque], lab(image[opaque, :3]), palette,
                               strongest(baseline(name)), protected)
    return numbers


def cropped(mask, ax, ay, image):
    h, w = mask.shape
    x, y = w//2-ax, h-((h-190)//40*20+20)-ay
    return mask[y:y+image.shape[0], x:x+image.shape[1]]


def paints(masks, ax, ay, image):
    before, after = [np.load(masks / f'{HOME}-{i}-paint.npy') for i in (0, 1)]
    old = canvas(before.shape, PALETTE[baseline(HOME)], *ROWS[HOME][-2:])
    # Positions of individual panels have changed. Only their average paint
    # colour carries over, never a pixel, texture or edge from another sprite.
    after = cropped(after, ax, ay, image)
    for i, label in enumerate(('lit ochre', 'shutters'), 1):
        target = lab(old[(before == i) & (old[..., 3] == 255), :3]).mean(0)
        yield label, target, (after == i) & (image[..., 3] == 255)


def nearest(q, palette, weight):
    p = lab(palette[:, :3])
    p[palette[:, 3] != 255] = 100
    def chunk(row):
        return (((row[:, None]-p)*[1, weight, weight])**2).sum(2).argmin(1)
    return np.concatenate([chunk(q[j:j+2048]) for j in range(0, len(q), 2048)])


def paint_index(image, palette, masks, name, ax, ay, approved):
    numbers = np.zeros(image.shape[:2], np.uint8)
    for i in np.flatnonzero(palette[:, 3] < 255):
        numbers[image[..., 3] == palette[i, 3]] = i
    opaque = image[..., 3] == 255
    if not opaque.any():
        return numbers
    building = name.startswith(('home2_', 'kiln_', 'farmhouse_', 'food_'))
    q = np.zeros((*image.shape[:2], 3), float)
    q[opaque, :3] = lab(image[opaque, :3])
    weight = .8 if building else 1.1
    numbers[opaque] = nearest(q[opaque, :3], palette, weight)
    if not building:
        return keep_accents(numbers, image, palette, name)

    # Compensate for quantisation with a uniform correction per material.
    # Carry light from trial two, but hue and chroma from the original paint.
    lit = cropped(np.load(masks / f'{name}-1.npy'), ax, ay, image)
    surfaces = [(lit == i) & opaque for i in range(1, int(lit.max())+1)]
    targets = list(paints(masks, ax, ay, image)) if name == HOME else []
    coords = lab(palette[:, :3])
    for step in range(4):
        for label, target, mask in targets:
            # One rotation and scale of the chromatic axes for the entire paint.
            current = coords[numbers[mask]].mean(0) if step else q[mask, :3].mean(0)
            change = complex(*target[1:])/complex(*current[1:])
            if step:
                change = 1 + .6*(change - 1)
            colour = (q[mask, 1]+1j*q[mask, 2])*change
            q[mask, 1], q[mask, 2] = colour.real, colour.imag
            numbers[mask] = nearest(q[mask, :3], palette, 1.35)
        for mask in surfaces:
            bias = approved[mask, :3].mean() - palette[numbers[mask], :3].mean()
            if abs(bias) > .3:
                q[mask, 0] += bias/300
                numbers[mask] = nearest(q[mask, :3], palette, weight)
    return keep_accents(numbers, image, palette, name, targets)

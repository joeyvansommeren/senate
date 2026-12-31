"""Keep a small patch of distinct cloth, paint or flowers when two colours fit equally well."""
import numpy as np
from reduce import lab


def lch(lab_colour):
    l, a, b = np.moveaxis(lab_colour, -1, 0)
    return np.stack((l, np.hypot(a, b), np.degrees(np.arctan2(b, a)) % 360), axis=-1)


def shift(a, b):
    """Signed change in hue (short arc in degrees) and relative chroma in percent."""
    return (b[..., 2]-a[..., 2]+180) % 360-180, 100*(b[..., 1]/a[..., 1]-1)


def strongest(ids, palette):
    """Rank distinct opaque paints by chroma, with original index breaking ties."""
    ids = np.unique(ids)
    ids = ids[palette[ids, 3] == 255]
    chroma = lch(lab(palette[ids, :3]))[:, 1]
    return ids[np.argsort(-chroma, kind='stable')[:10]]


def preserve(numbers, raw, palette, accents, protected):
    # In a close call between two shades, prefer an original accent to a
    # shift in hue. Only touch pixels already close to that paint in OKLab.
    if not len(accents) or not numbers.size:
        return numbers
    target = lab(palette[accents, :3])
    chosen = lab(palette[numbers, :3])
    distances = np.linalg.norm(raw[:, None]-target[None], axis=-1)
    closest = distances.argmin(1)
    distance = distances.min(1)
    error = np.linalg.norm(raw-chosen, axis=1)
    dh, dc = shift(lch(target[closest]), lch(chosen))
    use = ((distance <= .03) & (distance-error <= .015) & (error > .0001)
           & ((abs(dh) > 6) | (abs(dc) > 8)))
    use &= ~protected
    numbers[use] = accents[closest[use]]
    return numbers


def lightness(paint):
    """Mean CIE L* under D65, as in the trials."""
    c = paint / 255
    linear = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
    y = linear @ [.2126, .7152, .0722]
    return np.where(y > 216/24389, 116*np.cbrt(y)-16, (24389/27)*y).mean()

"""Price the same views under competing encodings, excluding the page and palette tables.

python3 art/detail_cost.py RENDERS [SECOND_RENDER_FOLDER ...]
Run on the full trial, on the four taller people alone, or on one model per pass.
"""
from io import BytesIO
from pathlib import Path
import json
import os
import sys

from PIL import Image
import numpy as np

from detail_proof import measure, reduced
from reduce import RAMPS, crop, lab, shadow


ART = Path(os.environ.get('DETAIL_ORIGINAL', Path(__file__).parent / 'out'))
PALETTE = np.array(json.loads((ART / 'palette.json').read_text()), np.uint8)
ROWS = json.loads((ART / 'sprites.json').read_text())
THEMES = json.loads((ART / 'sheets.json').read_text())


def baseline(name):
    s, x, y, w, h, *_ = ROWS[name]
    with Image.open(ART / f'sheet{s}.webp') as page:
        pixels = np.asarray(page.crop((x, y, x + w, y + h)))[..., 0]
        return pixels if len(PALETTE) == 256 else pixels // 2


def views(folder, **settings):
    for file in sorted(folder.glob('*.png')):
        if file.stem.endswith(('_s', '_o')):
            continue
        a = reduced(file, **settings)
        name = file.stem
        if name.startswith('P'):
            other = file.with_name(name + '_o.png')
            if other.exists():
                shade = shadow(other)
                a[a[..., 3] == 0] = shade[a[..., 3] == 0]
            who, frame, _, side = name.rsplit('_', 3)
            name = f'{who}_{frame}_{side}'
        yield name, crop(a)[0]


def finer():
    # Keep every existing entry and add half steps within each material.
    halves = []
    for ramp in RAMPS.values():
        rgb = np.array([list(bytes.fromhex(c)) for c in ramp.split()])
        halves.extend((rgb[1:] + rgb[:-1]) // 2)
    return np.vstack((PALETTE[:123], np.column_stack((halves, np.full(len(halves), 255))))).astype(np.uint8)


def trained(images, size=256):
    # Reserve one clear and two shadow entries. Median cut sees only opaque paint.
    rgb = np.concatenate([a[a[..., 3] == 255, :3] for a in images])
    palette = Image.fromarray(rgb[:, None, :]).quantize(colors=size - 3, method=Image.Quantize.MEDIANCUT)
    table = np.array(palette.getpalette(), np.uint8).reshape(-1, 3)
    table = table[np.argsort(table.mean(1))]
    return np.vstack((PALETTE[PALETTE[:, 3] < 255], np.column_stack((table, np.full(len(table), 255))))).astype(np.uint8)


def indexed(a, palette):
    ids = np.zeros(a.shape[:2], np.uint8)
    for i, rgba in enumerate(palette):
        if rgba[3] < 255:
            ids[a[..., 3] == rgba[3]] = i
    opaque = a[..., 3] == 255
    if not opaque.any():  # a whole sheet of cast shadows
        return ids
    colours, inverse = np.unique(a[opaque, :3], return_inverse=True, axis=0)
    weights = np.array([1, 1.35, 1.35])
    q = lab(colours) * weights
    p = lab(palette[:, :3]) * weights
    p[palette[:, 3] < 255] = 100
    nearest = np.concatenate([
        ((q[i:i+2048, None] - p[None]) ** 2).sum(2).argmin(1) for i in range(0, len(q), 2048)
    ])
    ids[opaque] = nearest[inverse].ravel()
    return ids


def price(pixels):
    buf = BytesIO()
    im = Image.fromarray(pixels)
    if im.mode == 'L':
        im = im.convert('RGB')
    im.save(buf, 'WEBP', lossless=True, quality=100, method=6)
    buf.seek(0)
    # WebP may choose arbitrary RGB beneath zero alpha.
    back = np.asarray(Image.open(buf).convert('RGBA'))
    want = np.asarray(im.convert('RGBA'))
    assert np.array_equal(want[..., 3], back[..., 3])
    visible = want[..., 3] > 0
    assert np.array_equal(want[visible], back[visible])
    return len(buf.getvalue())


def compare(folder):
    full = dict(views(folder, levels=256))
    if not full:
        raise ValueError(f'No detail renders in {folder}')
    shared = trained(full.values())
    themes = {n: THEMES[ROWS[n][0]] for n in full}
    local = {t: trained(a for n, a in full.items() if themes[n] == t) for t in set(themes.values())}
    print(folder, 'bytes (still, moving), cropped texels, colours / step / flat on', end=' ')
    first = 'farmhouse_1_0_0' if 'farmhouse_1_0_0' in full else next(iter(full))
    print(first)

    def report(method, pictures, palette=None):
        data = pictures
        if palette:
            data = {n: indexed(a, palette[n]) for n, a in pictures.items()}
            pixels = palette[first][data[first]]
        else:
            pixels = pictures[first]
            if pixels.ndim == 2:
                pixels = PALETTE[pixels]
        still = sum(price(a) for n, a in data.items() if not n.startswith('P'))
        moving = sum(price(a) for n, a in data.items() if n.startswith('P'))
        print(f'{method:15}', still + moving, (still, moving),
              sum(a.shape[0] * a.shape[1] for a in data.values()), '%4d / %4.1f / %4.1f' % measure(pixels))

    report('today', {n: baseline(n) for n in full})
    report('current ramps', full, dict.fromkeys(full, PALETTE))
    report('finer ramps', full, dict.fromkeys(full, finer()))
    report('shared 128', full, dict.fromkeys(full, trained(full.values(), 128)))
    report('shared 256', full, dict.fromkeys(full, shared))
    report('theme 256', full, {n: local[t] for n, t in themes.items()})
    report('32 levels', dict(views(folder, levels=32)))
    report('trial', dict(views(folder)))
    report('full RGB', full)
    if first == 'farmhouse_1_0_0':
        for amount in (0, .35, .55, .85, 1.1):
            farm = crop(reduced(folder / f'{first}.png', sharpen=amount))[0]
            report(f'sharpen {amount}', {first: farm})


if __name__ == '__main__':
    for argument in sys.argv[1:]:
        compare(Path(argument))

"""The twelve subjects of the screen. Each is a thing from our own streets, and each has an outline of its own: one knows it without colour.
Four states: at rest on papyrus, open on the red, and both again with a small seal when something waits."""

import json
from pathlib import Path

import numpy as np
from kit import BLUE, CLAY, EARTH, FIRE, GOLD, GREEN, I, LINE, RED, STEEL, STONE, STRAW, WALL, WATER, WOOD
from PIL import Image

TABS = {}


def tab(f):
    TABS[f.__name__] = f
    return f


@tab
def today(i):
    # The sign writer's pot, and his brush that lies across it. The bristles are still wet.
    i.put(i.poly((2.4, 12), (15.6, 12), (14, 22), (4, 22)), CLAY, i.side(8.4, 8))
    i.put(i.ell(9, 12, 6.8, 2), CLAY, 0.95)
    i.put(i.ell(9, 12.2, 5.2, 1.2), RED, 0.3)
    i.put(i.poly((5, 13.6), (7.4, 13.9), (7.2, 18.4), (6, 19.4), (5.2, 17.6)), RED, 0.55)  # a drop that ran down
    i.put(i.line(10, 11.4, 19.4, 4.4, 2.2), WOOD, 0.8)
    i.put(i.line(10.4, 12.2, 19.8, 5.2, 0.9), WOOD, 0.3)
    i.put(i.line(16.6, 6.5, 18.6, 5, 3.4), STEEL, 0.75)
    i.put(i.poly((17.4, 3.2), (20.2, 6.8), (23, 4.4), (23, 1), (20.4, 1)), RED, 0.62)
    i.put(i.line(19, 4, 22, 1.8, 1), RED, 0.95)


@tab
def homes(i):
    # A street door under its own small roof of tiles, on a step. The key hangs beside it: somebody is at home.
    i.put(i.rect(1, 20, 16.6, 22.8), STONE, 0.9 - 0.02 * i.X)
    i.put(i.rect(1, 21.6, 16.6, 22.8), STONE, 0.35)
    i.put(i.rect(2.6, 7, 15, 20), WALL, 0.95 - 0.03 * i.X)
    i.put(i.rect(4.6, 9, 13, 20), WOOD, 0.62)
    i.put(i.rect(8.4, 9, 9.4, 20), WOOD, 0.05)
    for x in (5.4, 10.2):
        for y in (10.4, 15.2):
            i.put(i.rect(x, y, x + 2.2, y + 3.4), WOOD, 0.95)
    i.put(i.poly((3.4, 1.6), (14.2, 1.6), (17.4, 8), (0.8, 8)), CLAY, 0.72)
    for k in range(6):
        i.put(i.line(4.4 + k * 1.8, 1.6, 2 + k * 2.8, 8, 0.9), RED, 0.35 if k % 2 else 0.6)
    i.put(i.rect(0.8, 7.2, 17.4, 8.4), RED, 0.3)
    i.put(i.arc(20, 11, 2.3, 2.3, 1.5, 0, 360), GOLD, 0.75)
    i.put(i.rect(19.2, 13, 21, 22.4), GOLD, 0.7)
    for y in (17, 20.4):
        i.put(i.rect(20.4, y, 23, y + 1.7), GOLD, 0.45)


@tab
def water(i):
    # The bucket comes up on its rope, and tips.
    i.put(i.line(12.6, 0.8, 12.6, 5, 1.6), STRAW, 0.75)
    i.put(i.arc(12.6, 10.4, 7, 6.2, 1.5, 190, 371), STEEL, 0.5)
    a = [(4.2, 8.4), (19.4, 11.6), (15, 21.6), (5.6, 19.6)]
    i.put(i.poly(*a), WOOD, 0.95 - 0.045 * (i.X - 3))
    for k in (0.34, 0.66):
        i.put(i.line(4.2 + 15.2 * k, 8.4 + 3.2 * k, 5.6 + 9.4 * k, 19.6 + 2 * k, 0.8), WOOD, 0.12)
    i.put(i.line(4.4, 11.6, 18, 14.5, 1.3), STEEL, 0.55)
    i.put(i.line(5.3, 17.2, 16, 19.5, 1.3), STEEL, 0.55)
    i.put(i.poly((4.2, 8.4), (11, 8.2), (19.4, 11.6), (12, 11.8)), WATER, 0.7)
    i.put(i.poly((18, 10.6), (21.4, 11.4), (22.6, 15), (22.4, 19), (20.6, 19), (20.4, 15), (18.6, 12.6)), WATER, 0.6)
    i.put(i.ell(21.4, 21.4, 1.3), WATER, 0.75)


@tab
def safety(i):
    # The watchman's lantern: a lid with holes, a ring to hold it, thin horn round the flame.
    i.put(i.arc(12, 3.8, 3, 3, 1.5, 0, 360), STEEL, 0.5)
    i.put(i.poly((12, 4.6), (19.4, 9.6), (4.6, 9.6)), GOLD, 0.8 - 0.045 * (i.X - 5))
    i.put(i.rect(6, 9.6, 18, 19.4), FIRE, 0.9)
    i.put(i.ell(12, 15, 4.2, 4.4), WALL, 0.97)
    i.put(i.poly((12, 10.4), (14.2, 15), (13.4, 17.4), (10.6, 17.4), (9.8, 15)), FIRE, 0.6)
    for x, l in ((5.4, 0.75), (17, 0.3)):
        i.put(i.rect(x, 9.6, x + 1.7, 19.4), GOLD, l)
    i.put(i.rect(3.8, 19, 20.2, 22), GOLD, 0.7 - 0.03 * (i.X - 4))
    i.put(i.rect(3.8, 9, 20.2, 10.2), GOLD, 0.35)
    for y in (12, 17):
        i.put(i.line(1, y + (y - 14.5) * 0.3, 3.4, y, 1.2), FIRE, 0.6)
        i.put(i.line(20.8, y, 23, y + (y - 14.5) * 0.3, 1.2), FIRE, 0.6)


@tab
def food(i):
    # The loaf of our baker, cut so that eight can share it, and a fish from the landing.
    i.put(i.ell(10.4, 9.4, 9, 8), STRAW, i.ball(10.4, 9.4, 9.4, 8.4) * 0.75 + 0.22)
    for a in range(4):
        c, s = np.cos(a * np.pi / 4 + 0.35), np.sin(a * np.pi / 4 + 0.35)
        i.put(i.line(10.4 - 8.2 * c, 8.6 - 7 * s, 10.4 + 8.2 * c, 8.6 + 7 * s, 0.9), STRAW, 0.05)
    i.put(i.ell(10.4, 8.6, 1.6, 1.3), STRAW, 0.9)
    i.put(i.poly((17, 17.4), (22.8, 12.4), (22, 17.6), (23, 22.4)), BLUE, 0.5)
    i.put(i.ell(10.6, 17.8, 9, 4), STEEL, 0.95 - 0.1 * (i.Y - 14))
    i.put(i.ell(10.6, 16.6, 7.6, 2.2), BLUE, 0.55)
    i.put(i.line(6, 15, 6, 20.6, 0.9), STEEL, 0.2)
    i.put(i.ell(3.9, 17.2, 0.8), LINE)


@tab
def workshops(i):
    # The bellows of the smith, and the embers that they wake.
    fold = [(14.4, 11), (5.4, 4.6), (3.8, 7.4), (6, 9.4), (3.4, 12), (6, 14.6), (3.8, 16.8), (5.4, 19.4), (14.4, 13.4)]
    i.put(i.poly(*fold), RED, 0.8 - 0.03 * i.Y)
    for y in (7.4, 12, 16.8):
        i.put(i.line(4.4, y, 14, 12.1, 1), RED, 0.02)
    i.put(i.line(15.6, 11, 1.6, 2.6, 2.6), WOOD, 0.85)
    i.put(i.line(15.6, 13.4, 1.6, 21.6, 2.6), WOOD, 0.5)
    i.put(i.poly((14.4, 9.6), (20, 11.2), (20, 13.2), (14.4, 14.8)), STEEL, 0.9 - 0.08 * (i.Y - 9))
    i.put(i.poly((20.2, 12.6), (20.8, 9), (21.8, 10.4), (22.9, 6.6), (23, 17), (21, 16.4)), FIRE, 0.62)


@tab
def trade(i):
    # The mule with a pack on each side. It has walked to Arretium and back, and looks it.
    for x, l in ((5, 0.3), (7.6, 0.6), (14, 0.3), (16.4, 0.6)):
        i.put(i.rect(x, 15, x + 1.7, 22.4), EARTH, l)
    i.put(i.ell(11, 13.4, 7.6, 3.6), EARTH, i.ball(11, 13.4, 7.6, 4) * 0.8 + 0.25)
    i.put(i.line(3.4, 12.4, 2, 17.6, 1.3), EARTH, 0.1)
    i.put(i.poly((15.4, 11.4), (18, 5.4), (20.4, 5.2), (23, 9), (22.4, 11), (19.6, 9.8), (18.4, 14.4)), EARTH, 0.72)
    i.put(i.poly((17.8, 6), (17, 1.2), (19.2, 4.8)), EARTH, 0.5)
    i.put(i.poly((19.2, 5.2), (20.4, 1), (21, 5.4)), EARTH, 0.9)
    i.put(i.rect(20.2, 6.8, 21.2, 7.8), LINE)
    i.put(i.rect(5, 8, 15, 15.6), STRAW, 0.95 - 0.06 * (i.X - 5))
    i.put(i.poly((5.4, 8), (7, 4.4), (13, 4.4), (14.6, 8)), RED, 0.72)
    i.put(i.rect(5, 11.2, 15, 12.2), STRAW, 0.1)
    i.put(i.rect(9.4, 4.4, 10.6, 15.6), STRAW, 0.1)


@tab
def money(i):
    # The tablet of the tax collector, with the two ears by which it hangs, and strokes in the wax.
    i.put(i.poly((0.8, 5), (5, 9.8), (5, 13), (0.8, 18)), WOOD, 0.8)
    i.put(i.poly((23.2, 5), (19, 9.8), (19, 13), (23.2, 18)), WOOD, 0.45)
    i.put(i.rect(3.6, 3.6, 20.4, 19.4), WOOD, 0.95 - 0.02 * i.X)
    i.put(i.rect(5.6, 5.6, 18.4, 17.4), RED, 0.12)
    for y in (7.4, 12.4):
        for k in range(4):
            i.put(i.rect(7 + k * 2, y, 8 + k * 2, y + 3.6), WALL, 0.9)
        i.put(i.line(6.4, y + 3.4, 14.4, y + 0.4, 1), WALL, 0.9)
    i.put(i.line(13, 19.6, 21.6, 10.8, 1.9), STEEL, 0.8)
    i.put(i.line(13.4, 20.4, 22, 11.6, 0.8), STEEL, 0.25)
    i.put(i.poly((12.8, 18.6), (14.6, 20.2), (10.8, 22.6)), STEEL, 0.5)
    i.put(i.line(20.6, 10, 23, 12.2, 1.9), STEEL, 0.75)


@tab
def gods(i):
    # A small altar at a crossroads. The smoke goes straight up and then thinks better of it.
    i.put(i.rect(4.6, 19.8, 19.4, 22.6), STONE, 0.75 - 0.02 * i.X)
    i.put(i.rect(7.4, 13, 16.6, 19.8), STONE, 0.95 - 0.055 * (i.X - 7))
    i.put(i.poly((4, 9.4), (6.4, 10.8), (17.6, 10.8), (20, 9.4), (20, 13.4), (4, 13.4)), STONE, 0.98 - 0.035 * (i.X - 5))
    i.put(i.arc(12, 14, 3.4, 3, 1.2, 15, 165), GREEN, 0.3)  # a garland
    i.put(i.poly((8.6, 11), (10, 7.8), (11.2, 9.2), (12.4, 6.6), (15, 11)), FIRE, 0.62)
    i.put(i.arc(13.4, 5.2, 2.6, 1.9, 2, 80, 280), STEEL, 0.62)
    i.put(i.arc(14, 2.4, 4, 1.5, 1.8, 300, 450), STEEL, 0.72)


@tab
def gardens(i):
    # A bench in the shade: two posts, and leaves that have closed above it.
    i.put(i.rect(3.4, 8, 5.4, 22.4), WOOD, 0.8)
    i.put(i.rect(18.6, 8, 20.6, 22.4), WOOD, 0.4)
    for x, y, r in ((4.2, 8, 3.4), (8, 4.8, 3.6), (12.6, 3.8, 3.4), (16.6, 5.2, 3.6), (20, 8.6, 3.2)):
        i.put(i.ell(x, y, r, r * 0.86), GREEN, i.ball(x, y, r) * 0.75)
    for x, y in ((6, 5), (11.4, 2.8), (17, 4), (3.4, 8.8), (20.4, 9.4)):
        i.put(i.ell(x, y, 0.8), RED, 0.9)
    i.put(i.rect(7, 15, 17, 17), STONE, 0.95)
    i.put(i.rect(7, 16.6, 17, 17.8), STONE, 0.4)
    i.put(i.rect(8, 17.6, 10, 22.4), STONE, 0.75)
    i.put(i.rect(14, 17.6, 16, 22.4), STONE, 0.45)


@tab
def shows(i):
    # The reed pipes of the man who walks in front when the company comes, and his ribbon.
    for k in range(6):
        x, low = 2.2 + k * 2.7, 21.6 - k * 2.5
        i.put(i.rect(x, 3.4, x + 2.5, low), STRAW, 0.95 - 0.28 * (i.X - x))
        i.put(i.rect(x + 0.5, 2.6, x + 2, 4.2), LINE)
    i.put(i.poly((1.4, 7), (19, 7), (19, 9.6), (1.4, 9.6)), RED, 0.72)
    i.put(i.rect(1.4, 7, 19, 7.9), RED, 0.95)
    i.put(i.poly((17, 7.4), (19.4, 7.4), (22.6, 12), (21.4, 15), (22.8, 19.4), (20.6, 21.4), (18.6, 15.6), (19.6, 12.6)), RED, 0.55)


@tab
def great__works(i):
    # The crane, with the wheel in which two men walk, and a block that is going up.
    i.put(i.line(3, 21.6, 15.4, 2.6, 2.3), WOOD, 0.85)
    i.put(i.line(3.8, 22, 16.2, 3, 0.9), WOOD, 0.3)
    i.put(i.line(15, 3, 1.2, 12, 1), STRAW, 0.6)
    i.put(i.ell(15.6, 2.9, 1.9), GOLD, 0.7)
    i.put(i.line(17.6, 3.4, 17.6, 11, 1.1), STRAW, 0.6)
    i.put(i.rect(12.6, 11, 22.8, 18.4), STONE, 0.9 - 0.035 * (i.X - 12))
    i.put(i.rect(12.6, 11, 22.8, 13), STONE, 0.99)
    i.put(i.line(17.6, 10.6, 14, 13.6, 0.9), STRAW, 0.3)
    i.put(i.line(17.6, 10.6, 21.4, 13.6, 0.9), STRAW, 0.3)
    i.put(i.arc(6.4, 17, 4.4, 4.4, 1.9, 0, 360), WOOD, 0.62)
    i.put(i.line(2.6, 17, 10.2, 17, 0.9), WOOD, 0.45)
    i.put(i.line(6.4, 13.2, 6.4, 20.8, 0.9), WOOD, 0.45)


LIGHT = (251, 245, 228)


def grown(m, by=1):
    for _ in range(by):
        p = np.pad(m, 1)
        m = m | p[2:, 1:-1] | p[:-2, 1:-1] | p[1:-1, 2:] | p[1:-1, :-2]
    return m


def picture(key, pixels, state):
    """state: rest, open, waits, open-waits. Blank paper of one pixel stays round each picture, so the pale line of "open" fits in."""
    brush = I(pixels / 24)
    TABS[key](brush)
    a = brush.done().copy()
    if state.startswith("open"):  # on the red: a pale line round the whole thing, or its dark side would sink into the tab
        m = a[..., 3] > 0
        a[grown(m) & ~m] = (*LIGHT, 255)
    if state.endswith("waits"):
        a = seal(a)
    return a


def seal(a):
    """A drop of red wax at the upper left, where the pictures have the least to lose. Its ring of light shows on the red, too."""
    n = len(a)
    r = n / 24 * 3.2
    y, x = np.mgrid[:n, :n] + 0.5
    far = np.hypot(x - (r + 0.5), y - (r + 0.5))
    a = a.copy()
    a[far < r + 1.5] = 0
    a[far < r + 0.5] = (*LIGHT, 255)
    a[far < r - 0.6] = (*RED[2], 255)
    a[(far < r - 0.6) & (x + y > 2 * r + 2.6)] = (*RED[1], 255)
    a[np.hypot(x - (r - 0.5), y - (r - 0.5)) < max(0.8, r * 0.22)] = (*RED[4], 255)
    return a


STATES = ("rest", "open", "waits", "open-waits")


def sheets(folder=Path(__file__).parent):
    """One sheet for each size: twelve across, four states down."""
    for pixels in (24, 32, 48, 64):
        out = np.zeros((len(STATES) * pixels, 12 * pixels, 4), np.uint8)
        where = {}
        for c, key in enumerate(TABS):
            name = key.replace("great__works", "greatWorks")
            for r, state in enumerate(STATES):
                out[r * pixels : (r + 1) * pixels, c * pixels : (c + 1) * pixels] = picture(key, pixels, state)
                where[name if state == "rest" else f"{name}-{state}"] = [c * pixels, r * pixels]
        Image.fromarray(out).save(folder / f"tabs-{pixels}.png")
        (folder / f"tabs-{pixels}.json").write_text(json.dumps(where, indent=1))


if __name__ == "__main__":
    sheets()

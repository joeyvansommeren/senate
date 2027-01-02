"""What the great works, the hill, the mint, the visitors and the letters need. The same grid and light as the goods."""

import numpy as np
from draw import cube, grapes, icon, leaf, sheet, soil, wheel
from kit import (
    BLUE,
    CLAY,
    EARTH,
    FIRE,
    GOLD,
    GREEN,
    LAUREL,
    LINE,
    RED,
    SAGE,
    STEEL,
    STONE,
    STRAW,
    WALL,
    WATER,
    WOOD,
)


# ---- the quarry
def rock(i, points, ridge, light):  # a boulder: a pale side to the left and a dark one to the right of its ridge
    m = i.poly(*points)
    i.put(m, STONE, np.where(i.X < ridge + (i.Y - 12) * 0.25, light, light - 0.38))
    return m


@icon
def rockField(i):
    i.put(i.ell(12, 19, 11, 3.4), GREEN, 0.55)
    rock(i, [(9, 18), (10, 7), (14, 2.6), (19, 5), (22, 12), (21, 18)], 15, 0.8)
    i.put(i.poly((14, 2.6), (19, 5), (16, 7), (11.4, 6)), STONE, 0.97)
    rock(i, [(1.6, 19), (3, 12.4), (7, 9.6), (11, 12), (13, 19)], 8, 0.88)
    i.put(i.poly((7, 9.6), (11, 12), (7.6, 13.2), (3.6, 12.2)), STONE, 0.99)
    rock(i, [(13, 21), (14.6, 16.6), (18, 16), (20, 21)], 17, 0.86)


@icon
def greatBlock(i):
    cube(i, 12, 1.6, 10.8, 10, STONE, 0.97, 0.72, 0.34)
    for x in (5.4, 9):  # the marks of the wedges along its edge
        i.put(i.rect(x, 9.6 + (x - 5.4) * 0.5, x + 1.4, 12.4 + (x - 5.4) * 0.5), STONE, 0.3)
    for x in (13.8, 17.4):
        i.put(i.rect(x, 11.2 - (x - 13.8) * 0.5, x + 1.4, 14 - (x - 13.8) * 0.5), STONE, 0.05)
    i.put(i.line(5, 17.4, 9.4, 19.6, 0.9), RED, 0.6)  # the red line of the mason
    i.put(i.line(8.6, 16.6, 7, 20.6, 0.9), RED, 0.6)


@icon
def wedge(i):
    a = i.poly((1, 22), (1, 14), (10, 12), (13, 22))
    b = i.poly((23, 22), (23, 14), (14, 12), (13, 22))
    i.put(a, STONE, 0.85)
    i.put(b, STONE, 0.5)
    i.put(i.poly((10, 12), (14, 12), (13, 22)), STONE[0])
    i.put(i.poly((8.4, 3), (15.6, 3), (12.6, 18), (11.8, 18)), STEEL, 0.86 - 0.11 * (i.X - 8.6))
    i.put(i.ell(12, 3.2, 4.4, 1.8), STEEL, 0.9)
    i.put(i.ell(12, 2.8, 3, 0.9), STEEL, 0.99)


@icon
def oxCart(i):
    # One white ox before a flat cart with a block.
    cube(i, 6.6, 3.2, 5.4, 4.4, STONE, 0.97, 0.72, 0.36)
    i.put(i.poly((1, 12), (13, 12), (13.4, 14.6), (1, 14.6)), WOOD, 0.72)
    i.put(i.rect(1, 12, 13, 13), WOOD, 0.95)
    i.put(i.line(12, 13.4, 19, 9.4, 1.2), WOOD, 0.5)
    wheel(i, 6.4, 17.4, 4.4)
    for x, l in ((13.4, 0.5), (15.2, 0.7), (18, 0.5), (19.8, 0.7)):
        i.put(i.rect(x, 15, x + 1.4, 22), WALL, l)
    i.put(i.ell(16.6, 13, 4.6, 3.4), WALL, i.ball(16.6, 13, 4.8, 3.8) + 0.24)
    i.put(i.poly((18, 11), (20, 8.6), (23, 11), (22.4, 14.4), (20.4, 14.6)), WALL, 0.84)
    i.put(i.arc(20.4, 6.8, 2.2, 2.6, 1.1, 10, 170), STRAW, 0.9)
    i.put(i.ell(21.4, 11, 0.6), LINE)


@icon
def crane(i):
    i.put(i.line(12.6, 21, 10, 3, 1.8), WOOD, 0.6)
    i.put(i.line(4, 21, 10, 3, 1.8), WOOD, 0.9)
    i.put(i.line(6, 15.4, 12, 15.4, 1.4), WOOD, 0.5)
    i.put(i.line(10, 3, 18.4, 5.4, 1.8), WOOD, 0.78)
    i.put(i.line(18.4, 5.4, 18.4, 13, 0.9), STRAW, 0.75)
    i.put(i.line(10, 3.4, 8.6, 16, 0.8), STRAW, 0.6)
    i.put(i.ell(18.2, 5.8, 1.7), GOLD, 0.75)
    cube(i, 18.4, 12.6, 4, 4.2, STONE, 0.97, 0.72, 0.36)
    i.put(i.rect(1.6, 20.4, 15, 22.4), WOOD, 0.4)
    wheel(i, 8.8, 17, 3.2)


# ---- the hill
@icon
def vine(i):
    soil(i)
    i.put(i.line(4, 21, 4, 5, 1.6), WOOD, 0.75)
    i.put(i.line(20, 21, 20, 5, 1.6), WOOD, 0.5)
    i.put(i.line(3, 6, 21, 6, 1.4), WOOD, 0.8)
    i.put(i.line(12.4, 21, 11, 15, 1.6), WOOD, 0.35)
    i.put(i.line(11, 15, 12.6, 7, 1.4), WOOD, 0.35)
    for x, y, r, l in ((6, 5.6, 3, 0.75), (17.8, 5.4, 3.2, 0.5), (12, 4.4, 3.4, 0.7), (15, 8, 2.4, 0.42), (8.8, 8.2, 2.4, 0.6)):
        i.put(i.ell(x, y, r, r * 0.8), GREEN, i.ball(x, y, r) * 0.5 + l * 0.6)
    grapes(i, 6.8, 11, 1.4)
    grapes(i, 17, 11, 1.4)


@icon
def oliveTree(i):
    soil(i)
    i.put(i.line(10, 21.4, 11.6, 12, 3), WOOD, 0.5)
    i.put(i.line(14.6, 21.4, 12, 12, 2.6), WOOD, 0.3)
    i.put(i.line(11.8, 14, 17, 8, 1.6), WOOD, 0.4)
    for x, y, r in ((6.6, 9.4, 4.4), (17.2, 8.6, 4.8), (11.6, 5.8, 5)):
        m = i.ell(x, y, r, r * 0.82)
        i.put(m, SAGE, i.ball(x, y, r) * 0.95)
        for k in range(5):
            a = k * 2.4 + x
            i.put(m & i.ell(x + r * 0.55 * np.cos(a), y + r * 0.45 * np.sin(a), 0.9, 0.6), SAGE, 0.95 - 0.03 * x)
    for x, y in ((6, 11), (10, 8.4), (15.6, 10.4), (18.4, 7.4), (12.6, 4.6)):
        i.put(i.ell(x, y, 0.9, 1.1), GREEN, 0.05)


@icon
def winePress(i):
    # The long beam over the basket, and the vat where the must runs.
    i.put(i.rect(2.6, 3, 5.4, 21), WOOD, 0.62)
    i.put(i.rect(2.6, 3, 3.8, 21), WOOD, 0.9)
    i.put(i.line(3.6, 9.4, 22, 5.4, 2.8), WOOD, 0.45)
    i.put(i.line(3.6, 8.6, 22, 4.6, 1.4), WOOD, 0.92)
    i.put(i.rect(8, 9, 15.6, 17), STRAW, 0.9 - 0.08 * (i.X - 8))
    for y in (10.6, 12.8, 15):
        i.put(i.rect(8, y, 15.6, y + 0.9), STRAW, 0.2)
    i.put(i.rect(7.4, 7.8, 16.2, 9.6), WOOD, 0.7)
    i.put(i.rect(5.4, 17, 18, 20), STONE, 0.86 - 0.035 * (i.X - 5))
    i.put(i.line(18, 18.4, 19.4, 20, 1.2), RED, 0.5)
    i.put(i.rect(16.4, 19.4, 22.6, 22.6), CLAY, 0.7 - 0.05 * (i.X - 16))
    i.put(i.ell(19.5, 19.6, 3, 0.9), RED, 0.15)
    i.put(i.line(20.6, 6, 20.6, 12, 0.8), STRAW, 0.7)
    cube(i, 20.6, 11, 2.2, 2.6, STONE, 0.96, 0.7, 0.36)


@icon
def olivePress(i):
    # The round mill with its standing stone.
    i.put(i.ell(12, 18.6, 10.6, 4.2), STONE, 0.42 - 0.02 * (i.X - 12))
    i.put(i.rect(1.4, 15.6, 22.6, 18.6), STONE, 0.62 - 0.025 * (i.X - 4))
    i.put(i.ell(12, 15.4, 10.6, 4.2), STONE, 0.95)
    i.put(i.ell(12, 15.4, 8.4, 3), SAGE, 0.3)
    for x, y in ((6, 15), (8, 17), (15.4, 17.2), (18, 15.4), (16, 13.6)):
        i.put(i.ell(x, y, 1, 0.8), GREEN, 0.2)
    i.put(i.rect(11, 1.6, 13, 13), WOOD, 0.6)
    i.put(i.ell(9.6, 9.8, 3.6, 5.8), STONE, 0.32)
    i.put(i.ell(8, 9.8, 3.6, 5.8), STONE, i.ball(8, 9.8, 3.8, 6) + 0.12)
    i.put(i.ell(8, 9.8, 1.1, 1.5), WOOD, 0.3)
    i.put(i.line(8, 9.8, 22.4, 6.6, 1.7), WOOD, 0.82)


# ---- the coin
@icon
def coinBlank(i):
    # Two blanks from the mould, with nothing on them yet.
    for x, y in ((16, 8.4), (8.4, 15.2)):
        m = i.ell(x, y, 7, 6.6)
        i.put(i.ell(x + 0.5, y + 1.1, 7, 6.6), GOLD[0])
        i.put(m, GOLD, i.ball(x, y, 7.4) * 0.7 + 0.2)
        i.put(i.arc(x, y, 5, 4.7, 1, 0, 360), GOLD, 0.35)
        i.put(i.arc(x, y, 5, 4.7, 1, 20, 100), GOLD, 0.95)
        if x < 12:
            i.around(m, EARTH[0])


@icon
def die(i):
    # The upper die over a coin on the lower one, which sits in a block of wood.
    i.put(i.poly((3.6, 16.4), (20.4, 16.4), (21.6, 22.4), (2.4, 22.4)), WOOD, 0.8 - 0.035 * (i.X - 3))
    i.put(i.rect(8, 13.6, 16, 17), STEEL, 0.75 - 0.07 * (i.X - 8))
    i.put(i.ell(12, 13.4, 5, 1.5), GOLD, 0.85)
    i.put(i.poly((8.8, 3), (15.2, 3), (14.8, 11.4), (9.2, 11.4)), STEEL, 0.86 - 0.1 * (i.X - 9))
    i.put(i.ell(12, 3, 4.2, 1.6), STEEL, 0.95)
    for x0, y0, x1, y1 in ((4.6, 9.6, 2.4, 8), (4.4, 12.6, 2, 12.8), (19.4, 9.6, 21.6, 8), (19.6, 12.6, 22, 12.8)):
        i.put(i.line(x0, y0, x1, y1, 0.9), RED, 0.6)  # the blow


@icon
def mint(i):
    i.put(i.rect(3, 10, 21, 21.6), WALL, 0.92 - 0.025 * (i.X - 3))
    i.put(i.rect(3, 18.8, 21, 21.6), RED, 0.72 - 0.02 * (i.X - 3))
    i.put(i.poly((12, 1.6), (23, 10.6), (1, 10.6)), CLAY, 0.62)
    i.put(i.poly((12, 4.2), (18.8, 9.8), (5.2, 9.8)), WALL, 0.75)
    i.put(i.rect(8.8, 13, 15.2, 21.6), WOOD[0])
    i.put(i.ell(12, 21, 2.6, 3.4) & (i.Y < 21.6), FIRE, 0.55)
    i.put(i.ell(12, 10.4, 4.2), GOLD, i.ball(12, 10.4, 4.2) * 0.8 + 0.2)
    i.put(i.ell(12, 10.4, 2.5), EARTH, 0.4)
    i.put(i.line(12, 8.8, 12, 12, 1), GOLD, 0.95)


# ---- the visitors
@icon
def snakeSkin(i):
    # Empty and pale, in the bends of the snake.
    points = [(3 + 18 * t, 12 + 6.2 * np.sin(t * 9.6 + 0.4) * (0.55 + 0.45 * t)) for t in np.linspace(0, 1, 60)]
    for k, ((x0, y0), (x1, y1)) in enumerate(zip(points, points[1:])):
        w = 1.2 + 3.2 * min(1, k / 26)
        i.put(i.line(x0, y0 + 0.5, x1, y1 + 0.5, w), WALL, 0.3)
    for k, ((x0, y0), (x1, y1)) in enumerate(zip(points, points[1:])):
        w = 0.7 + 2.3 * min(1, k / 26)
        i.put(i.line(x0, y0 - 0.2, x1, y1 - 0.2, w), WALL, 0.98)
    for x, y in points[8::5]:
        i.put(i.line(x, y - 0.8, x, y + 1, 0.7), STRAW, 0.6)


@icon
def lamp(i):
    # On a tall foot, for a night when somebody waits.
    i.put(i.line(12, 10, 12, 20, 1.5), GOLD, 0.62)
    i.put(i.line(12, 19, 7, 22, 1.5), GOLD, 0.8)
    i.put(i.line(12, 19, 17, 22, 1.5), GOLD, 0.35)
    i.put(i.rect(9, 14, 15, 15.2), GOLD, 0.5)
    i.put(i.ell(12, 9.6, 6, 2.4), CLAY, i.ball(12, 9.6, 6, 2.6) * 0.9)
    i.put(i.poly((16, 7.6), (20.4, 7.4), (17, 11)), CLAY, 0.45)
    i.put(i.ell(19.4, 4.6, 1.8, 3) | i.poly((17.8, 4), (20.2, 0.8), (21.1, 4)), FIRE, 0.4)
    i.put(i.ell(19.4, 5.4, 1, 1.8), FIRE, 0.95)
    i.put(i.arc(6, 9.4, 2.2, 2, 1.2, 90, 280), CLAY, 0.5)


@icon
def wolf(i):
    # Her head, a little from the side.
    grey = STEEL[:5]
    i.put(i.poly((4, 22), (5, 12), (13, 9), (18, 14), (17, 22)), grey, 0.62 - 0.035 * (i.X - 6))
    i.put(i.poly((5, 11), (5.6, 1.8), (10.6, 7.6)), grey, 0.7)
    i.put(i.poly((11, 7.6), (14.6, 1.8), (16.2, 9.6)), grey, 0.42)
    i.put(i.poly((6.6, 8.4), (6.8, 4.6), (9, 7.6)), RED, 0.35)
    i.put(i.ell(10.6, 10.6, 6, 5), grey, i.ball(10.6, 10.6, 6.2, 5.4) + 0.14)
    i.put(i.poly((11, 8.6), (16.4, 10.4), (22.4, 13.2), (22, 15.6), (14, 17), (10, 15)), grey, 0.8)
    i.put(i.poly((11.6, 14.4), (21.8, 14.4), (20.6, 16.8), (13, 17.6)), WALL, 0.72)
    i.put(i.ell(21.8, 13.4, 1.2), LINE)
    i.put(i.line(15, 16.2, 20.8, 15.6, 0.7), LINE)
    i.put(i.ell(13.6, 10.8, 1.2, 0.9), GOLD, 0.9)
    i.put(i.ell(13.8, 10.8, 0.55), LINE)
    for x in (6.4, 9.2, 12):
        i.put(i.poly((x, 16), (x + 2, 16), (x + 0.6, 20.4)), WALL, 0.55)


# ---- the brewer
@icon
def beerBarrel(i):
    r = 8.2 + 1.6 * (1 - ((i.Y - 12.4) / 9) ** 2)
    m = (abs(i.X - 12) < r) & (i.Y > 4.4) & (i.Y < 21)
    i.put(m, WOOD, 0.86 - 0.052 * (i.X - 3))
    for x in (6.4, 9.6, 13, 16.4):
        i.put(m & i.line(x, 4, x + (x - 12) * 0.08, 21, 0.6), WOOD, 0.25)
    for y in (6.4, 17.4):
        i.put(m & i.rect(0, y, 24, y + 1.7), STEEL, 0.8 - 0.04 * (i.X - 3))
    i.put(i.ell(12, 4.6, 8.2, 2.6), WALL, 0.98 - 0.02 * (i.X - 4))
    for x, y in ((7, 4), (11, 3.2), (15.4, 3.8)):
        i.put(i.ell(x, y, 2.3, 1.5), WALL, 1)
    i.put(i.poly((17, 5), (19.4, 5), (19, 9.6), (17.8, 9.6)), WALL, 0.7)


@icon
def kettle(i):
    for x in (7, 12, 17):
        i.put(i.poly((x - 3, 22.4), (x, 16.6), (x + 3, 22.4)), FIRE, 0.42)
        i.put(i.poly((x - 1.4, 22.4), (x, 19), (x + 1.4, 22.4)), FIRE, 0.95)
    m = i.ell(12, 10.6, 9.6, 9) & (i.Y > 8)
    i.put(m, GOLD, i.ball(12, 11, 10, 9.4) * 0.85)
    i.put(i.rect(1.6, 6.8, 22.4, 8.8), GOLD, 0.96 - 0.035 * (i.X - 2))
    i.put(i.ell(12, 7, 9.4, 2.2), GOLD, 0.25)
    i.put(i.ell(12, 7.2, 8, 1.5), STRAW, 0.72)
    i.put(i.arc(3.4, 11.4, 2, 2.2, 1.2, 60, 300), GOLD, 0.6)
    i.put(i.arc(20.6, 11.4, 2, 2.2, 1.2, 240, 480), GOLD, 0.25)
    for x in (8, 14):
        i.put(i.line(x, 4.6, x + 1.2, 1.6, 1.2), WALL, 0.8)


# ---- letters and places
def tablet(i, x, y, w, h):  # a leaf of wood with dark wax in it
    i.put(i.rect(x, y, x + w, y + h), WOOD, 0.72)
    i.put(i.rect(x, y, x + w, y + 1.2) | i.rect(x, y, x + 1.2, y + h), WOOD, 0.95)
    i.put(i.rect(x + 1.8, y + 1.8, x + w - 1.4, y + h - 1.4), EARTH, 0.12)


def lines(i, x, y, *lengths):  # what the pen scratched
    for k, w in enumerate(lengths):
        i.put(i.line(x, y + 3 * k, x + w, y + 3 * k, 0.8), STRAW, 0.9)


@icon
def letterClosed(i):
    # The same two leaves, one on the other, wax inside. Seen a little from the side, so that both edges show.
    def side(top, deep, ramp, light):  # the front edge, and the right one in the shade
        i.put(i.poly((1.4, 14 + top), (18.4, 14 + top), (18.4, 14 + top + deep), (1.4, 14 + top + deep)), ramp, light)
        i.put(i.poly((18.4, 14 + top), (22.8, 5 + top), (22.8, 5 + top + deep), (18.4, 14 + top + deep)), ramp, light - 0.3)

    side(3, 2, WOOD, 0.62)
    side(2, 1, EARTH[0], 0)
    side(0, 2, WOOD, 0.72)
    i.put(i.poly((5.8, 5), (22.8, 5), (18.4, 14), (1.4, 14)), WOOD, 0.97)
    i.put(i.poly((6.8, 6.4), (20.8, 6.4), (17.4, 12.8), (3.6, 12.8)), WOOD, 0.75)
    # One cord, across the short side.
    i.put(i.line(14.6, 5.4, 10.4, 13.6, 1.4), STRAW, 0.95)
    i.put(i.rect(9.6, 13.4, 11, 19), STRAW, 0.72)
    i.put(i.ell(12.5, 9.6, 2.6, 2.2), RED, i.ball(12.5, 9.6, 2.8, 2.4) + 0.05)


@icon
def letterOpen(i):
    tablet(i, 1.4, 4, 10.4, 16.4)
    tablet(i, 12.4, 4, 10.4, 16.4)
    lines(i, 4.2, 7.6, 4.8, 3.6, 4.8, 2.4)
    lines(i, 15.2, 7.6, 4.6, 4.8, 3)
    for y in (8, 16):
        i.put(i.arc(12.1, y, 1.4, 1.2, 0.9, 0, 360), STRAW, 0.8)


@icon
def letterWon(i):
    tablet(i, 5, 2.4, 14, 16)
    lines(i, 8, 6.6, 8, 6, 7.4)
    # Laurel from both sides, as for a man who comes home with good news.
    for s in (-1, 1):
        i.put(i.arc(12, 11, 10, 10.6, 1, *((95, 200) if s < 0 else (-20, 85))), LAUREL, 0.4)
        for a in (20, 42, 64, 86, 104):
            t = np.radians(90 + s * -a if s > 0 else 90 + a)
            x, y = 12 + 9.6 * np.cos(t), 11 + 10 * np.sin(t)
            leaf(i, x, y, x + 3 * s * 0.6, y - 4.4, 1.5, LAUREL, 0.75 if s < 0 else 0.5)
    i.put(i.ell(12, 21, 1.7), RED, 0.65)


@icon
def stake(i):
    i.put(i.ell(12, 20.4, 8, 2.4), GREEN, 0.5)
    i.put(i.ell(11.6, 20, 4, 1.3), EARTH, 0.8)
    i.put(i.poly((9.8, 4), (13.8, 4), (13.4, 20.4), (10.2, 20.4)), WOOD, 0.95 - 0.13 * (i.X - 9.8))
    i.put(i.ell(11.8, 4, 2, 0.9), STRAW, 0.95)
    i.put(i.rect(9.4, 7, 14.2, 9.4), RED, 0.8 - 0.09 * (i.X - 9.4))
    i.put(i.poly((13.6, 7.4), (21, 9), (18.4, 11.4), (21.4, 14), (13.4, 10.4)), RED, 0.62)


@icon
def gateBoard(i):
    for x in (4.2, 18.2):
        i.put(i.rect(x, 3, x + 2, 22.4), WOOD, 0.8 if x < 10 else 0.45)
    i.put(i.rect(1.6, 4.4, 22.4, 17.4), WOOD, 0.5)
    i.put(i.rect(2.8, 5.6, 21.2, 16.2), WALL, 0.95 - 0.012 * (i.X - 3))
    i.put(i.rect(6, 7.2, 18, 8.8), RED, 0.6)
    for y, w in ((10.8, 14), (13.4, 10)):
        i.put(i.line(5, y, 5 + w, y, 0.9), EARTH, 0.25)
    i.put(i.rect(1.6, 3, 22.4, 4.8), CLAY, 0.75 - 0.02 * (i.X - 2))


# ---- repairs
@icon
def ladder(i):
    for x, l in ((5.4, 0.9), (13.6, 0.5)):
        i.put(i.line(x, 22, x + 4.4, 2, 2), WOOD, l)
    for k in range(5):
        y = 19 - 3.8 * k
        x = 5.4 + (22 - y) * 0.22
        i.put(i.line(x, y, x + 8.4, y, 1.5), WOOD, 0.75)


@icon
def crackedWall(i):
    i.put(i.rect(1.6, 4, 22.4, 21.4), WALL, 0.9 - 0.022 * (i.X - 2))
    for x, y, w, h in ((3, 13, 5, 2.2), (4.6, 16, 5.4, 2.2), (15, 6.6, 5.6, 2.2), (13.6, 9.6, 5, 2.2)):
        i.put(i.rect(x, y, x + w, y + h), CLAY, 0.55)  # the plaster is off, and the bricks show
    i.put(i.rect(1.6, 18.8, 22.4, 21.4), RED, 0.7 - 0.02 * (i.X - 2))
    way = [(14, 3.4), (11.4, 7), (13.6, 10), (9.8, 13.4), (12, 16.6), (9.4, 21.6)]
    for (x0, y0), (x1, y1) in zip(way, way[1:]):
        i.put(i.line(x0, y0, x1, y1, 1.7), LINE)
    i.put(i.line(13.6, 10, 17, 12.6, 0.9), LINE)
    i.put(i.line(9.8, 13.4, 6.4, 12.2, 0.9), LINE)



@icon
def goldPan(i):
    m = i.ell(12, 12.6, 10.6, 8.6)
    i.put(m, WOOD, i.ball(12, 11, 11, 10) * 0.9)
    i.put(i.ell(12, 11, 8.6, 6), WATER, 0.42)
    i.put(i.ell(10.4, 12.2, 5.6, 3.2), EARTH, 0.7)
    i.put(i.line(5.8, 13.8, 15.4, 15.2, 1.7), GOLD, 0.98)
    for x, y in ((16.8, 12.6), (14.2, 11.6)):
        i.put(i.ell(x, y, 1, 0.8), GOLD, 0.9)
    i.put(i.ell(8.6, 8.4, 2.6, 0.9), WATER, 0.95)


# ---- the house of a family that pays for the town
@icon
def townHouse(i):
    # From above: four low roofs round a court with its pool, and the door between two columns.
    i.put(i.poly((1, 12), (12, 18), (12, 23), (1, 17)), WALL, 0.88)
    i.put(i.poly((23, 12), (12, 18), (12, 23), (23, 17)), WALL, 0.42)
    i.put(i.poly((1, 15.2), (12, 21.2), (12, 23), (1, 17)), RED, 0.62)
    i.put(i.poly((23, 15.2), (12, 21.2), (12, 23), (23, 17)), RED, 0.3)
    i.put(i.poly((12, 3), (23.4, 9.4), (23.4, 11.6), (12, 5)), CLAY, 0.45)
    i.put(i.poly((0.6, 9.8), (12, 3.6), (12, 8.2), (6.4, 11)), CLAY, 0.66)  # the four roofs, each in its own light
    i.put(i.poly((23.4, 9.8), (12, 3.6), (12, 8.2), (17.6, 11)), CLAY, 0.5)
    i.put(i.poly((0.6, 9.8), (6.4, 11), (12, 14), (12, 19.4), (0.6, 13)), CLAY, 0.82)
    i.put(i.poly((23.4, 9.8), (17.6, 11), (12, 14), (12, 19.4), (23.4, 13)), CLAY, 0.36)
    i.put(i.poly((12, 8), (17.8, 11), (12, 14.2), (6.2, 11)), WALL, 0.95)
    i.put(i.poly((12, 9.4), (15.2, 11), (12, 12.8), (8.8, 11)), WATER, 0.5)
    i.put(i.poly((4.2, 15), (7.4, 16.7), (7.4, 20.6), (4.2, 18.9)), WOOD[0])
    for x, y in ((3.2, 13.8), (8.4, 16.6)):
        i.put(i.rect(x - 0.7, y, x + 0.7, y + 4.6), WALL, 1)


# ---- the war: what guards the town, and who makes what it needs
def bricksOn(i, m, x0, y0, light, slope=0.5):  # thin courses on a wall that goes back into the picture
    for k in range(9):
        i.put(m & (abs(i.Y - (y0 + 2.6 * k + slope * (i.X - x0))) < 0.45), RED, light - 0.32)


@icon
def townWall(i):
    # A stretch that runs to the back, with its teeth and its foot of stone.
    a = i.poly((1, 9), (17, 5), (17, 20), (1, 22.6))
    b = i.poly((17, 5), (22.6, 7), (22.6, 21), (17, 20))
    i.put(a, RED, 0.72)
    bricksOn(i, a, 1, 11, 0.72, -0.2)
    i.put(b, RED, 0.3)
    i.put(i.poly((1, 17.6), (17, 15.6), (17, 20), (1, 22.6)), STONE, 0.78)
    i.put(i.poly((17, 15.6), (22.6, 16.6), (22.6, 21), (17, 20)), STONE, 0.3)
    i.put(i.line(1, 20, 17, 17.8, 0.7), STONE, 0.35)
    for x in (6, 11.4):
        i.put(i.rect(x, 0, x + 0.7, 24) & i.poly((1, 17.6), (17, 15.6), (17, 20), (1, 22.6)), STONE, 0.35)
    i.put(i.poly((1, 9), (17, 5), (22.6, 7), (6.6, 11)), STONE, 0.9)
    for x in (1, 6.6, 12.2):  # the teeth
        y = 8.8 - (x - 1) * 0.25
        i.put(i.poly((x, y - 4), (x + 2.9, y - 4.9), (x + 2.9, y - 0.6), (x, y + 0.3)), RED, 0.74)
        i.put(i.poly((x + 2.9, y - 4.9), (x + 3.9, y - 4.4), (x + 3.9, y - 0.2), (x + 2.9, y - 0.6)), RED, 0.3)
        i.put(i.poly((x - 0.4, y - 4), (x + 2.9, y - 5), (x + 4.3, y - 4.4), (x + 1.4, y - 3.2)), STONE, 0.95)


@icon
def townGate(i):
    # A round arch with the two wings half open, and the room above it.
    i.put(i.rect(2, 8, 22, 22.6), RED, 0.74 - 0.018 * (i.X - 2))
    for y in (10.4, 13, 15.6):
        i.put(i.rect(2, y, 22, y + 0.7), RED, 0.36)
    i.put(i.rect(2, 17.6, 22, 22.6), STONE, 0.8 - 0.022 * (i.X - 2))
    i.put(i.rect(1.2, 7, 22.8, 8.6), STONE, 0.92 - 0.02 * (i.X - 2))
    i.put(i.rect(4, 3.6, 20, 7.4), WALL, 0.92 - 0.022 * (i.X - 4))
    for x in (6.6, 11.2, 15.8):
        i.put(i.rect(x, 4.6, x + 1.7, 7.4), WOOD[0])
    i.put(i.poly((5, 1), (19, 1), (22.4, 4), (1.6, 4)), CLAY, 0.6 - 0.012 * (i.X - 4))
    i.put(i.ell(12, 14.6, 6.6, 6) & (i.Y < 14.8) | i.rect(5.4, 14.6, 18.6, 22.6), STONE, 0.96 - 0.02 * (i.X - 5))
    i.put(i.ell(12, 14.8, 4.8, 4.4) & (i.Y < 15) | i.rect(7.2, 14.8, 16.8, 22.6), LINE)
    i.put(i.poly((7.2, 13.4), (10.4, 14.8), (10.4, 21.4), (7.2, 22.6)), WOOD, 0.75)
    i.put(i.poly((16.8, 13.4), (13.6, 14.8), (13.6, 21.4), (16.8, 22.6)), WOOD, 0.5)
    for y in (16.2, 19.6):
        i.put(i.rect(7.2, y, 10.4, y + 0.9) | i.rect(13.6, y, 16.8, y + 0.9), STEEL, 0.35)


@icon
def townFence(i):
    # Six stakes with fresh points on a bank of turf.
    i.put(i.poly((1, 23), (3.4, 17.4), (20.6, 17.4), (23, 23)), GREEN, 0.72 - 0.02 * (i.X - 2))
    i.put(i.poly((0.6, 21.8), (23.4, 21.8), (23.4, 23.4), (0.6, 23.4)), EARTH, 0.25)
    for k, (x, y) in enumerate(((3, 4.6), (6.1, 3.2), (9.2, 4.8), (12.3, 2.8), (15.4, 4.4), (18.5, 3.4))):
        i.put(i.rect(x, y + 2.6, x + 2.7, 18.8), WOOD, 0.98 - 0.23 * (i.X - x) - 0.06 * (k % 2))
        i.put(i.poly((x, y + 2.8), (x + 1.35, y - 1.2), (x + 2.7, y + 2.8)), STRAW, 0.95 - 0.2 * (i.X - x))
    for y in (8.4, 13.8):
        i.put(i.rect(1.8, y, 22.4, y + 1.7), WOOD, 0.34)
        i.put(i.rect(1.8, y, 22.4, y + 0.7), WOOD, 0.9)
    for x in (4.6, 8.6, 13.2, 17):
        i.put(i.line(x, 21.4, x + 0.6, 18.6, 0.8), GREEN, 0.95)


@icon
def townTower(i):
    i.put(i.poly((5, 11), (12.6, 13), (12.6, 23), (5, 21)), RED, 0.78)
    i.put(i.poly((12.6, 13), (19.6, 11), (19.6, 21), (12.6, 23)), RED, 0.32)
    i.put(i.poly((5, 17.6), (12.6, 19.6), (12.6, 23), (5, 21)), STONE, 0.84)
    i.put(i.poly((12.6, 19.6), (19.6, 17.6), (19.6, 21), (12.6, 23)), STONE, 0.36)
    i.put(i.poly((4.2, 9.6), (12.6, 11.8), (12.6, 14), (4.2, 11.8)), STONE, 0.95)
    i.put(i.poly((12.6, 11.8), (20.4, 9.6), (20.4, 11.8), (12.6, 14)), STONE, 0.5)
    i.put(i.poly((4.6, 5), (20, 5), (20, 10), (12.6, 12), (4.6, 10)), WOOD[0])  # the open floor below the roof
    for x, y, l in ((4.6, 10, 0.8), (11.8, 12, 0.7), (18.6, 10, 0.45)):
        i.put(i.rect(x, 4.6, x + 1.5, y), WOOD, l)
    i.put(i.ell(8.8, 8.3, 1.2), GOLD, 0.8)
    i.put(i.rect(7.8, 9.2, 9.9, 11), WALL, 0.8)
    i.put(i.poly((12.4, 0.6), (3, 5), (12.6, 7.6)), CLAY, 0.55)
    i.put(i.poly((12.4, 0.6), (21.6, 5), (12.6, 7.6)), CLAY, 0.22)
    i.put(i.rect(8.4, 14.2, 9.3, 17.2), LINE)
    i.put(i.rect(15.8, 14.4, 16.7, 17.4), LINE)


def longShield(i, x, y, rx, ry, ramp, sign=True):
    m = i.ell(x, y, rx, ry)
    i.put(m, WOOD, 0.4)
    inner = i.ell(x, y, rx - 1.1, ry - 1.1)
    i.put(inner, ramp, i.ball(x, y, rx, ry) * 0.7 + 0.25)
    i.put(inner & i.rect(x - 0.6, y - ry, x + 0.6, y + ry), WOOD, 0.55)
    i.put(i.ell(x, y, rx * 0.36, rx * 0.36), STEEL, i.ball(x, y, rx * 0.38))
    if sign:
        for s in (-1, 1):
            i.put(inner & i.line(x + s * 1.4, y - ry * 0.52, x + s * 2.6, y - ry * 0.3, 0.9), WALL, 0.95)
            i.put(inner & i.line(x + s * 1.4, y + ry * 0.52, x + s * 2.6, y + ry * 0.3, 0.9), WALL, 0.95)
    i.around(m)


@icon
def shields(i):
    longShield(i, 16, 11.4, 5.8, 9.8, BLUE)
    longShield(i, 8.4, 12.6, 6.2, 10.4, RED)


@icon
def shieldshop(i):
    # A bare shield on its trestle: strips of wood, half of it painted already, and the pot with the brush.
    i.put(i.line(3, 22.6, 7, 14, 1.7), WOOD, 0.7)
    i.put(i.line(17, 22.6, 13, 14, 1.7), WOOD, 0.4)
    m = i.ell(10, 11, 7, 10)
    i.put(m, WOOD, 0.4)
    inner = i.ell(10, 11, 5.9, 8.9)
    i.put(inner, STRAW, 0.98 - 0.045 * (i.X - 4))
    for x in (6.2, 8.4, 10.8, 13.2):
        i.put(inner & i.rect(x, 0, x + 0.6, 24), WOOD, 0.75)
    i.put(inner & (i.Y < 10.4 + 0.25 * (i.X - 10)), RED, i.ball(10, 11, 6, 9) * 0.7 + 0.2)
    i.put(i.ell(10, 11, 2), STEEL, i.ball(10, 11, 2.1))
    i.around(m)
    i.put(i.line(21.4, 5, 19.4, 16, 1.4), WOOD, 0.9)
    i.put(i.poly((18, 14.4), (20.6, 14.8), (19.8, 18), (17.8, 17.6)), RED, 0.5)
    i.put(i.poly((16.4, 17.2), (22.6, 17.2), (21.8, 22.6), (17.2, 22.6)), CLAY, 0.86 - 0.09 * (i.X - 16))
    i.put(i.ell(19.5, 17.2, 3.1, 1.1), RED, 0.3)


@icon
def spears(i):
    # Three in a rack, their points up.
    for x, lean, l in ((5, -1.4, 0.9), (11.4, 0, 0.75), (17.8, 1.4, 0.5)):
        i.put(i.line(x + lean * 0.2, 22.4, x + lean, 6, 1.4), WOOD, l)
        i.put(i.poly((x + lean - 1.7, 6.6), (x + lean, 0.6), (x + lean + 1.7, 6.6), (x + lean, 8.4)), STEEL, 0.95 - 0.25 * (i.X - x - lean + 1.7))
    i.put(i.rect(1.6, 11.4, 21.4, 13.4), WOOD, 0.62 - 0.012 * (i.X - 2))
    i.put(i.rect(1.6, 11.4, 21.4, 12.2), WOOD, 0.95)
    i.put(i.rect(1.6, 18.6, 21.4, 20.6), WOOD, 0.5 - 0.012 * (i.X - 2))
    for x in (1.6, 19.8):
        i.put(i.rect(x, 9.6, x + 1.8, 22.6), WOOD, 0.8 if x < 9 else 0.4)


@icon
def blades(i):
    # A short sword of iron across its sheath.
    i.put(i.line(4, 4.4, 17.4, 19.4, 4.2), WOOD, 0.42)
    i.put(i.line(4, 3.6, 17.4, 18.6, 1.2), WOOD, 0.85)
    i.put(i.line(16.6, 18.6, 18.4, 20.6, 4), GOLD, 0.7)
    for t in (0.2, 0.55):
        x, y = 4 + 13.4 * t, 4.4 + 15 * t
        i.put(i.line(x - 1.8, y + 1.6, x + 1.8, y - 1.6, 1.2), GOLD, 0.8)
    m = i.poly((20.6, 1.4), (21.4, 4), (10.2, 16.4), (7.6, 14.2))
    i.around(m)
    i.put(m, STEEL, 0.8)
    i.put(i.poly((20.6, 1.4), (21, 2.8), (8.8, 15.4), (7.6, 14.2)), STEEL, 0.99)
    i.put(i.line(6.2, 12.8, 11.6, 17.8, 1.9), GOLD, 0.75)
    i.put(i.line(8, 16, 4.2, 20, 2.2), WALL, 0.75)
    i.put(i.ell(3.4, 20.8, 1.9), WALL, i.ball(3.4, 20.8, 2))


@icon
def warsmithy(i):
    # An anvil, and on it a blade that still glows.
    i.put(i.poly((7.6, 17.4), (16.4, 17.4), (18, 22.8), (6, 22.8)), WOOD, 0.75 - 0.05 * (i.X - 6))
    i.put(i.poly((9, 13), (15, 13), (16, 17.6), (8, 17.6)), STEEL, 0.55 - 0.06 * (i.X - 8))
    i.put(i.poly((1, 10.2), (6.4, 9.4), (20.6, 9.4), (20.6, 13.4), (8, 13.4)), STEEL, 0.62 - 0.018 * (i.X - 2))
    i.put(i.poly((1, 10.2), (6.4, 9), (20.6, 9), (20.6, 10.4), (6.4, 10.8)), STEEL, 0.92)
    i.put(i.line(7.4, 8.2, 18.6, 8.2, 1.9), FIRE, 0.62)
    i.put(i.line(7.4, 7.7, 16, 7.7, 0.8), FIRE, 0.98)
    i.put(i.line(18.6, 8.2, 22.8, 6.4, 1.2), STEEL, 0.4)
    i.put(i.line(10.4, 5.4, 3, 1.6, 1.5), WOOD, 0.85)
    i.put(i.poly((9.4, 2.4), (13.2, 4.2), (11.6, 7.6), (7.8, 5.8)), STEEL, 0.75 - 0.08 * (i.X - 8))
    for x, y in ((15, 4.6), (17.6, 2.8), (18.4, 5.6)):
        i.put(i.ell(x, y, 0.6), FIRE, 0.9)


@icon
def armoury(i):
    # A helmet on its shelf, above two shields that lean against the wall.
    i.put(i.rect(1.2, 1.2, 22.8, 22.8), WALL, 0.72 - 0.014 * (i.X - 1))
    longShield(i, 6.6, 17.6, 4.2, 6, RED, False)
    longShield(i, 17.2, 17.6, 4.2, 6, BLUE, False)
    i.put(i.rect(1.2, 11, 22.8, 13), WOOD, 0.6)
    i.put(i.rect(1.2, 11, 22.8, 11.8), WOOD, 0.95)
    m = i.ell(12, 8.4, 6, 5.6) & (i.Y < 8.6) | i.rect(6, 8, 18, 9.6)
    i.around(m)
    i.put(m, GOLD, i.ball(12, 8, 6.6, 6.4) * 0.85 + 0.12)
    i.put(i.rect(5.2, 8.6, 18.8, 10.2), GOLD, 0.35)
    i.put(i.ell(12, 2.6, 1.3, 1.4), GOLD, 0.7)
    i.put(i.poly((7.2, 10), (10, 10), (9.4, 11), (7.6, 11)) | i.poly((14, 10), (16.8, 10), (16.4, 11), (14.6, 11)), GOLD, 0.6)


@icon
def drillfield(i):
    # The post that a man strikes a thousand times, and the sword of wood.
    soil(i)
    i.put(i.rect(8.4, 2, 12.6, 20.6), WOOD, 0.92 - 0.17 * (i.X - 8.4))
    i.put(i.ell(10.5, 2.2, 2.1, 0.9), STRAW, 0.95)
    m = i.rect(7.2, 5.6, 13.8, 15)
    i.put(m, STRAW, 0.98 - 0.09 * (i.X - 7))
    for y in (7.2, 10, 12.8):
        i.put(m & (abs(i.Y - y - 0.18 * (i.X - 10)) < 0.5), WOOD, 0.42)
    i.around(m, EARTH[0])
    for x, y in ((8.4, 5), (11, 4.6), (13.4, 5.2)):
        i.put(i.line(x, y + 1, x + 0.8, y - 0.8, 0.7), STRAW, 0.9)
    i.put(i.line(22, 6.4, 15.6, 14, 2.2), WOOD, 0.95)
    i.put(i.line(14.8, 12, 18.4, 15, 1.5), WOOD, 0.55)
    i.put(i.line(15.8, 14, 13.8, 16.4, 1.5), WOOD, 0.75)


@icon
def horseyard(i):
    # The head of a bay horse over the half door of its box.
    i.put(i.rect(2.4, 1.4, 21.6, 22.6), WOOD[0])
    bay = CLAY[:4]
    i.put(i.poly((13, 23), (12.4, 11), (15.4, 4), (19.4, 4), (21.4, 12), (21.4, 23)), bay, 0.62 - 0.05 * (i.X - 13))
    i.put(i.poly((17, 2.4), (20, 3), (21.6, 9), (21.6, 18), (19.2, 14)), LINE)
    i.put(i.poly((13.4, 3.6), (18, 4.4), (18.4, 8.4), (13, 12), (8.4, 15.8), (4.4, 15.4), (3.8, 12.6), (9, 7.6)), bay, 0.98 - 0.045 * (i.X - 4))
    i.put(i.poly((14, 4.4), (14.4, 0.8), (16.6, 4.2)), bay, 0.85)
    i.put(i.poly((4, 12.4), (6.6, 11.6), (8.4, 15.6), (4.6, 15.6)), EARTH, 0.2)
    i.put(i.ell(12, 7.8, 0.9), LINE)
    i.put(i.line(9, 7.6, 11.4, 13.6, 0.9), STRAW, 0.85)
    i.put(i.line(11, 13, 17.6, 6, 0.9), STRAW, 0.85)
    i.put(i.rect(1, 16, 23, 23), WOOD, 0.8 - 0.016 * (i.X - 1))
    for x in (5.4, 9.8, 14.2, 18.6):
        i.put(i.rect(x, 17.4, x + 0.7, 23), WOOD, 0.25)
    i.put(i.rect(1, 16, 23, 17.4), WOOD, 0.98)


@icon
def engineyard(i):
    # The stone thrower from the front: two arms, each in its box with a bundle of sinew, and a stone on the slide.
    i.put(i.poly((9.6, 13), (14.4, 13), (19.6, 22.6), (16.8, 22.6), (12, 15.6), (7.2, 22.6), (4.4, 22.6)), WOOD, 0.62 - 0.02 * (i.X - 5))
    i.put(i.rect(3.4, 20.8, 20.6, 22.8), WOOD, 0.7 - 0.025 * (i.X - 3))
    i.put(i.line(6.2, 8.6, 1, 5.2, 2), WOOD, 0.95)
    i.put(i.line(17.8, 8.6, 23, 5.2, 2), WOOD, 0.6)
    i.put(i.line(1, 5.2, 12, 13.2, 0.9), STRAW, 0.95)
    i.put(i.line(23, 5.2, 12, 13.2, 0.9), STRAW, 0.8)
    i.put(i.rect(3, 2.4, 21, 4.8), WOOD, 0.95 - 0.02 * (i.X - 3))
    i.put(i.rect(3, 12.4, 21, 15), WOOD, 0.7 - 0.02 * (i.X - 3))
    for x, l in ((4, 0.1), (15, 0)):
        i.put(i.rect(x, 4.8, x + 1.4, 12.4) | i.rect(x + 3.6, 4.8, x + 5, 12.4), WOOD, 0.5 - l)
        i.put(i.rect(x + 1.4, 3.8, x + 3.6, 13.4), STRAW, 0.98 - 0.16 * (i.X - x - 1.4))
        for y in (6.4, 8.6, 10.8):
            i.put(i.rect(x + 1.4, y, x + 3.6, y + 0.7), WOOD, 0.45)
        i.put(i.rect(x + 0.9, 1.4, x + 4.1, 2.8), GOLD, 0.8)
    i.put(i.ell(12, 11.6, 3), STONE, i.ball(12, 11.6, 3.1))
    i.around(i.ell(12, 11.6, 3))


@icon
def surgeon(i):
    # A roll of linen, a small knife, and the herb that stops the blood.
    for k, (x, y, l) in enumerate(((13, 17.8, 0.45), (18, 6.6, 0.7), (20.6, 11.4, 0.5), (15.4, 9.8, 0.6))):
        leaf(i, 14.6, 21, x, y, 2.6, GREEN, l)
    i.put(i.line(14.6, 21.4, 18.4, 6.6, 0.9), GREEN, 0.3)
    i.put(i.poly((2, 9.4), (11.6, 9.4), (11.6, 20.6), (2, 20.6)), WALL, 0.99 - 0.055 * (i.X - 2))
    i.put(i.ell(6.8, 20.4, 4.8, 1.9), WALL, 0.55)
    i.put(i.ell(6.8, 9.4, 4.8, 2), WALL, 1)
    i.put(i.arc(6.8, 9.4, 3, 1.2, 0.8, 0, 360), WALL, 0.25)
    i.put(i.ell(6.8, 9.4, 1, 0.5), WALL, 0.1)
    i.put(i.poly((11.6, 17), (15.4, 19), (14.4, 22), (11, 20.6)), WALL, 0.7)
    i.put(i.rect(2, 13.6, 11.6, 15), RED, 0.75 - 0.05 * (i.X - 2))
    i.put(i.line(3, 5.6, 11, 2.8, 1.8), GOLD, 0.8)
    i.put(i.poly((11, 1.6), (18.4, 0.8), (17.6, 2.6), (11.4, 4.2)), STEEL, 0.95)


@icon
def signaltower(i):
    for x0, x1, l in ((4, 7.4, 0.85), (20, 16.6, 0.45), (9, 10.2, 0.5), (15, 13.8, 0.35)):
        i.put(i.line(x0, 23, x1, 10.4, 1.6), WOOD, l)
    for y0, y1 in ((21.6, 16.6), (16.4, 11.6)):
        w = (y1 - 10) * 0.24
        i.put(i.line(6.6 - w, y0, 17 + w, y1, 1), WOOD, 0.62)
        i.put(i.line(17.4 + w, y0, 7 - w, y1, 1), WOOD, 0.4)
    i.put(i.rect(4, 9, 20, 11), WOOD, 0.75 - 0.025 * (i.X - 4))
    i.put(i.rect(4, 9, 20, 9.8), WOOD, 0.98)
    i.put(i.poly((8.4, 6.4), (15.6, 6.4), (14, 9), (10, 9)), STEEL, 0.35)
    i.put(i.ell(12, 4.6, 2.9, 2.6) | i.poly((9.2, 4.4), (12.6, 0.2), (14.8, 4.4)), FIRE, 0.35)
    i.put(i.ell(12, 5, 1.8, 1.8) | i.poly((10.8, 4.8), (12.4, 2), (13.4, 4.8)), FIRE, 0.9)


@icon
def shipshed(i):
    # The bow of a warship under its roof, with the ram and the eye.
    i.put(i.rect(2.6, 8, 21.4, 22), WOOD[0])
    i.put(i.poly((12, 1), (23.4, 8.6), (0.6, 8.6)), CLAY, 0.55 - 0.012 * (i.X - 2))
    i.put(i.poly((12, 3.8), (18.6, 8.6), (5.4, 8.6)), WOOD, 0.55)
    i.put(i.poly((6, 11.4), (18, 11.4), (16, 17.4), (12, 20), (8, 17.4)), EARTH, 0.3)
    i.put(i.poly((6, 11.4), (12, 11.4), (12, 20), (8, 17.4)), EARTH, 0.65)
    i.put(i.line(6, 11.6, 18, 11.6, 1.2), WOOD, 0.95)
    i.put(i.line(7, 13.8, 17, 13.8, 0.8), RED, 0.7)
    i.put(i.line(12, 7.4, 12, 19.6, 1.5), WOOD, 0.8)
    for x in (9.4, 14.6):
        i.put(i.ell(x, 15.6, 1.2, 0.95), WALL, 1)
        i.put(i.ell(x, 15.6, 0.45), LINE)
    i.put(i.poly((9.4, 18.4), (14.6, 18.4), (13.4, 21), (10.6, 21)), GOLD, 0.75)
    for x, l in ((2, 0.95), (19.8, 0.6)):
        i.put(i.rect(x, 8.6, x + 2.2, 22.6), WALL, l)
        i.put(i.rect(x, 17.6, x + 2.2, 22.6), RED, l - 0.2)
    i.put(i.rect(0.8, 21.4, 23.2, 23), EARTH, 0.8)


@icon
def defence(i):
    # The group: a shield before two spears.
    for x0, x1, l in ((3, 19.6, 0.85), (21, 4.4, 0.5)):
        i.put(i.line(x0, 22.6, x1, 4.6, 1.4), WOOD, l)
        s = 1 if x1 > x0 else -1
        i.put(i.poly((x1 - s * 2.4, 4.6), (x1 + s * 1.8, 0.4), (x1 + s * 0.6, 6), (x1 - s * 1, 7)), STEEL, 0.8)
    longShield(i, 12, 12.6, 6, 9.4, RED)
# ---- bricks, and bronze in bars
def brick(i, x, y, light):  # one brick, its long side to the left
    i.put(i.poly((x, y + 2.6), (x + 7, y + 6), (x + 7, y + 9.4), (x, y + 6)), RED, light)
    i.put(i.poly((x + 7, y + 6), (x + 11, y + 4), (x + 11, y + 7.4), (x + 7, y + 9.4)), RED, light - 0.4)
    i.put(i.poly((x, y + 2.6), (x + 4, y + 0.6), (x + 11, y + 4), (x + 7, y + 6)), CLAY, light + 0.12)


@icon
def bricks(i):
    for x, y, light in ((8.4, 7.2, 0.62), (0.6, 11, 0.78), (12.6, 12.6, 0.7), (4.8, 3.2, 0.84)):
        brick(i, x, y, light)


@icon
def bronzeBars(i):
    # Three flat bars with a bright line along the back, as the smelter pours them. Longer and lower than silver.
    for x, y in ((8, 7.6), (1, 11.6), (4.6, 3.2)):
        i.put(i.poly((x, y + 3), (x + 10, y + 8), (x + 9.4, y + 10.8), (x - 0.6, y + 5.6)), WOOD, 0.5)
        i.put(i.poly((x + 10, y + 8), (x + 14, y + 6), (x + 14.4, y + 8.6), (x + 9.4, y + 10.8)), WOOD, 0.2)
        i.put(i.poly((x, y + 3), (x + 4, y + 1), (x + 14, y + 6), (x + 10, y + 8)), GOLD, 0.34)
        i.put(i.line(x + 3.4, y + 3, x + 10.6, y + 6.6, 1.1), STRAW, 0.95)


# ---- marble: one white block with sawn faces and grey veins. The block of stone is grey and rough
@icon
def marble(i):
    i.put(i.poly((2, 9), (12.4, 14), (12.4, 22), (2, 17)), WALL, 0.9)
    i.put(i.poly((12.4, 14), (22, 9.4), (22, 17.2), (12.4, 22)), STEEL, 0.7)
    i.put(i.poly((2, 9), (11.6, 4.4), (22, 9.4), (12.4, 14)), STEEL, 1)
    for x0, y0, x1, y1 in ((4, 10.6, 6.4, 14), (6.4, 14, 5.8, 18), (6.4, 14, 10.4, 16.4), (9, 6.8, 12.6, 9), (12.6, 9, 17.4, 9.4), (15.4, 13.4, 17.6, 16.4)):
        i.put(i.line(x0, y0, x1, y1, 0.8), STEEL, 0.45)


# ---- the money of the town
@icon
def clerks(i):
    # Two wax tablets on their hinge, a few lines in the wax, and the stylus across them.
    for x, light in ((1.6, 0.86), (12, 0.6)):
        i.put(i.rect(x, 4.4, x + 10.4, 21), STRAW, light)
        i.put(i.rect(x, 20, x + 10.4, 22), WOOD, 0.35)
        i.put(i.rect(x + 1.8, 6.4, x + 8.6, 18.8), EARTH[0])
        i.put(i.rect(x + 1.8, 6.4, x + 8.6, 7.4), LINE)
    for y, end in ((9.4, 9), (12, 7.6), (14.6, 8.6)):
        i.put(i.rect(4.6, y, end, y + 1), STRAW, 0.7)
    i.put(i.rect(11.6, 4.4, 12.4, 21), WOOD, 0.2)
    for y in (8, 16.4):
        i.put(i.rect(10.6, y, 13.4, y + 1.6), RED, 0.6)
    i.put(i.line(21.6, 3, 13.6, 17, 3.4), LINE)
    i.put(i.line(21.6, 2.8, 14.4, 15.4, 1.9), GOLD, 0.95)
    i.put(i.line(14.4, 15.4, 13.6, 17, 1.2), STEEL, 0.95)
    i.put(i.line(20.4, 1.6, 22.8, 3, 2), GOLD, 0.6)


def ingot(i, x, y):  # one small bar: a bright top, a lit side and a dark end
    i.put(i.poly((x, y + 3.2), (x + 7.6, y + 7), (x + 7, y + 10.4), (x - 0.8, y + 6.4)), STEEL, 0.62)
    i.put(i.poly((x + 7.6, y + 7), (x + 11.4, y + 5), (x + 12, y + 8.2), (x + 7, y + 10.4)), STEEL, 0.2)
    i.put(i.poly((x, y + 3.2), (x + 3.8, y + 1.2), (x + 11.4, y + 5), (x + 7.6, y + 7)), STEEL, 0.98)
    i.put(i.line(x + 3.4, y + 3.4, x + 7.8, y + 5.6, 0.9), STEEL, 0.7)


@icon
def silver(i):
    for x, y in ((8.6, 7.4), (1.4, 11), (6.2, 2.6)):
        ingot(i, x, y)


# ---- the shore, the port and the smelters
def waves(i, y, x0=1, x1=23):  # calm water at the foot of a sign
    i.put(i.rect(x0, y, x1, 22.6), WATER, 0.42)
    i.put(i.rect(x0, y, x1, y + 1), WATER, 0.8)
    for x in (4, 13):
        i.put(i.rect(x, y + 2, x + 5, y + 3), WATER, 0.68)


def flatBar(i, x, y, ramp, light):  # one iron bar: long, low and dark, with a bright line where the hammer went
    i.put(i.poly((x, y + 1.6), (x + 13, y + 8.1), (x + 13, y + 10.7), (x, y + 4.2)), ramp, light)
    i.put(i.poly((x + 13, y + 8.1), (x + 16.6, y + 6.3), (x + 16.6, y + 8.9), (x + 13, y + 10.7)), ramp, 0.1)
    i.put(i.poly((x, y + 1.6), (x + 3.6, y - 0.2), (x + 16.6, y + 6.3), (x + 13, y + 8.1)), ramp, light + 0.24)


@icon
def iron(i):
    for x, y, ramp, light in ((5.4, 8.6, STEEL, 0.24), (0.8, 10.9, CLAY, 0.24), (3.2, 4, STEEL, 0.24)):
        flatBar(i, x, y, ramp, light)
    i.put(i.line(6.4, 5, 15.6, 9.6, 1), STEEL, 0.9)


@icon
def salt(i):
    i.put(i.poly((12, 1.4), (15, 5), (21, 14), (3, 14), (9, 5)), WALL, 1.12 - 0.034 * i.X)
    i.put(i.poly((12.6, 2.4), (15, 5), (21, 14), (15.4, 14)), STONE, 0.6)
    i.put(i.poly((2, 13), (22, 13), (18.6, 22.4), (5.4, 22.4)), WOOD, 0.95 - 0.034 * i.X)
    i.put(i.rect(1.4, 12.6, 22.6, 15), STRAW, 0.9 - 0.02 * i.X)
    for x in (8, 12, 16):
        i.put(i.rect(x - 0.5, 15.6, x + 0.5, 22), WOOD, 0.24)
    i.put(i.rect(5, 18.4, 19, 19.4), WOOD, 0.24)


@icon
def sauce(i):
    # Two slim jars without handles. Black pitch over the mouth, a white band round the body.
    for x, y, light in ((16.4, 1, 0), (7.6, 2.4, 0)):
        i.jar(x, y + 2, y + 19.6, [(0, 1.5), (0.16, 1.6), (0.36, 4.4), (0.6, 4.7), (0.84, 2.7), (1, 1.2)], CLAY[:5], (0.44, 0.62, WALL))
        i.put(i.rect(x - 2.1, y, x + 2.1, y + 4), LINE)


@icon
def shellfish(i):
    # A mussel, dark and long, before a pale oyster shell with its pearl inside.
    m = i.ell(14.4, 9.4, 8.6, 8)
    i.put(m, STONE, i.ball(14.4, 9.4, 9, 8.4) + 0.24)
    i.put(m & i.arc(14.4, 9.4, 6.6, 6, 1, 0, 360), STONE, 0.45)
    i.put(i.ell(14.2, 9, 5, 4.4), WALL, 0.99)
    i.put(i.ell(15.6, 7.6, 1.9), STEEL, i.ball(15.6, 7.6, 2) + 0.2)
    m = i.poly((1.4, 21.4), (2, 15.4), (6.6, 11.6), (13, 12.8), (16.8, 17.4), (12, 21.4), (5, 22.6))
    i.put(m, BLUE, 0.62 - 0.05 * (i.Y - 12))
    i.put(m & i.arc(1.4, 21.4, 8, 6.4, 1, 270, 360), BLUE, 0.02)
    i.put(m & i.arc(1.4, 21.4, 12, 9, 0.9, 270, 360), BLUE, 0.8)
    i.edge(m, LINE)


@icon
def slip(i):
    # A hull on the stocks: planked below, and above it the ribs still stand free.
    for x, top, foot in ((5.6, 5.4, 13), (9.6, 4, 15), (13.8, 4, 15), (17.8, 5.4, 13)):
        i.put(i.rect(x - 0.9, top, x + 0.9, foot), WOOD, 0.92 - 0.02 * x)
    hull = i.poly((0.8, 5), (3, 4.4), (5.4, 9.6), (12, 11.2), (18.6, 9.6), (21, 2.6), (23.2, 3.2), (20.6, 14), (15.6, 18.2), (8.4, 18.2), (3.2, 14))
    i.put(hull, STRAW, 0.98 - 0.05 * (i.Y - 6) - 0.01 * i.X)
    for r in (3.4, 6):
        i.put(hull & (abs(i.Y - (11.2 + r - ((i.X - 12) / 7.4) ** 2 * 2.2)) < 0.5), WOOD, 0.4)
    for x, y in ((6.4, 16), (17.4, 16)):
        i.put(i.line(x + (x - 12) * 0.5, 21, x, y, 1.5), WOOD, 0.55)
    i.put(i.rect(10.6, 18, 13.4, 21), WOOD, 0.4)
    i.put(i.rect(1.4, 20.6, 22.6, 22.6), WOOD, 0.3)


@icon
def port(i):
    # A round sail that comes in, seen from the pier.
    waves(i, 18.4)
    i.put(i.line(12, 1.4, 12, 16, 1.6), WOOD, 0.4)
    m = i.poly((3.4, 4), (20.6, 4), (22, 9), (19.6, 14), (4.4, 14), (2, 9))
    i.put(m, WALL, 1.02 - 0.03 * i.X)
    for x in (6.4, 14.6):
        i.put(m & i.rect(x, 0, x + 3, 24), RED, 0.72)
    i.put(i.line(2.4, 3.8, 21.6, 3.8, 1.6), WOOD, 0.62)
    i.put(i.poly((0.8, 14.4), (3.6, 15.4), (20.4, 15.4), (23.2, 13.4), (20, 20), (4.6, 20)), WOOD, 0.7 - 0.02 * i.X)
    i.put(i.rect(3, 15.6, 21, 16.6), GOLD, 0.7)


@icon
def gateInn(i):
    # The arch of the yard, wide enough for a mule, and a jug that hangs out.
    i.put(i.rect(2, 8, 18, 22), WALL, 0.95 - 0.02 * i.X)
    i.put(i.rect(2, 19, 18, 22), RED, 0.55)
    i.put(i.poly((0.4, 8.6), (3.4, 2.6), (16.6, 2.6), (19.6, 8.6)), CLAY, 0.6)
    for x in (4.4, 8, 11.6, 15.2):
        i.put(i.line(x, 3, x - (10 - x) * 0.16, 8.4, 0.9), CLAY, 0.3)
    i.put(i.ell(10, 14.4, 4.6, 4.6) | i.rect(5.4, 14.4, 14.6, 22), WOOD[0])
    i.put(i.rect(16, 10, 23, 11.4), WOOD, 0.5)
    i.put(i.rect(20, 11, 21, 13), LINE)
    i.jar(20.4, 12.6, 20, [(0, 1.2), (0.2, 1.3), (0.45, 2.8), (0.8, 2.4), (1, 1.3)], GOLD)
    i.put(i.ell(10, 18.8, 1.6, 2), GOLD, 0.9)


@icon
def weir(i):
    # Two rows of stakes that come together, and a fish that goes the wrong way.
    water = i.ell(12, 12, 11, 10.8)
    i.put(water, WATER, 0.42)
    for x, y in ((8.6, 3.4), (4, 17.6), (15.6, 19)):
        i.put(water & i.rect(x, y, x + 5, y + 1), WATER, 0.75)
    for k in range(5):
        y = 4 + k * 3.4
        for s in (-1, 1):
            x = 12 + s * (10 - k * 1.9)
            i.put(i.line(x, y, x - s * 1.9, y + 3.4, 1.6), STRAW, 0.6 if s < 0 else 0.4)
            i.put(i.rect(x - 1, y - 2.6, x + 1, y + 2), WOOD, 0.8 if s < 0 else 0.45)
    i.put(i.poly((9.6, 18.4), (14.4, 18.4), (13.4, 23), (10.6, 23)), STRAW, 0.7)
    i.put(i.ell(12, 10, 2.8, 4.6), STEEL, 1.2 - 0.045 * i.Y)
    i.put(i.poly((12, 6.6), (9.4, 2.6), (14.6, 2.6)), STEEL, 0.8)
    i.put(i.ell(11, 12.4, 0.8), LINE)


@icon
def shorehut(i):
    # A hut of reed on the sand, and a basket before it.
    i.put(i.ell(12, 20.4, 11, 2.4), STRAW, 0.95)
    i.put(i.rect(5, 11, 17, 20), WOOD, 0.62)
    for x in (7, 9.4, 14.6):
        i.put(i.rect(x, 11, x + 0.9, 20), WOOD, 0.35)
    i.put(i.rect(10.6, 13, 14, 20), LINE)
    i.put(i.poly((11, 1.4), (20.6, 13), (1.4, 13)), STRAW, 0.86 - 0.02 * i.X)
    for x in (4.6, 8, 11.4, 14.8, 17.6):
        i.put(i.line(11 + (x - 11) * 0.3, 5, x, 12.8, 0.9), STRAW, 0.24)
    i.put(i.poly((14.8, 16.6), (23, 16.6), (21.6, 22), (16.2, 22)), WOOD, 0.45)
    for x, c in ((16.4, BLUE), (18.8, STONE), (21.2, BLUE)):
        i.put(i.ell(x, 16.2, 1.6, 1.4), c, 0.6 if c is BLUE else 0.95)


@icon
def oysterbed(i):
    # Stakes in the water with a rope between them, and the shells that hang on it.
    waves(i, 14.6)
    for x, y in ((4, 3.4), (12, 1.6), (20, 3.4)):
        i.put(i.rect(x - 1.1, y, x + 1.1, 20), WOOD, 0.85 - 0.02 * x)
    i.put(i.arc(8, 5, 4, 3, 1, 0, 180), STRAW, 0.8)
    i.put(i.arc(16, 5, 4, 3, 1, 0, 180), STRAW, 0.8)
    for x, y in ((8, 10.4), (16, 10.4)):
        i.put(i.rect(x - 0.4, y - 3, x + 0.4, y), STRAW, 0.6)
        i.put(i.ell(x, y + 0.8, 3, 3.4), STONE, i.ball(x, y + 0.8, 3.2, 3.6) + 0.26)
        i.put(i.ell(x + 0.3, y + 1, 1.4, 1.7), STONE, 0.42)


@icon
def pans(i):
    # Shallow pans on the ground: water in two of them, salt in the others.
    i.put(i.poly((12, 6), (23.4, 13.4), (12, 21), (0.6, 13.4)), EARTH, 0.95)
    i.put(i.poly((0.6, 13.4), (12, 21), (23.4, 13.4), (23.4, 15.2), (12, 22.8), (0.6, 15.2)), EARTH, 0.4)
    for x, y, ramp, light in ((12, 7.6, WATER, 0.75), (6.2, 11.4, WALL, 0.99), (17.8, 11.4, WALL, 0.92), (12, 15.2, WATER, 0.62)):
        i.put(i.poly((x, y), (x + 4.7, y + 2.6), (x, y + 5), (x - 4.7, y + 2.6)), ramp, light)
    for x, y, s in ((6.2, 13.8, 1), (17.8, 13.8, 1)):
        i.put(i.poly((x, y - 7.6), (x + 3.4, y), (x - 3.4, y)), WALL, 0.99)
        i.put(i.poly((x, y - 7.6), (x + 3.4, y), (x + 0.4, y)), WALL, 0.45)


@icon
def sauceyard(i):
    # A stone vat with dark sauce and a fish in it, and the pole that stirs.
    cube(i, 12, 7.4, 10.8, 5.4, WALL, 0.98, 0.76, 0.4)
    i.put(i.poly((12, 9), (19.8, 12.8), (12, 16.6), (4.2, 12.8)), CLAY[:3], 0.2)
    i.put(i.poly((12, 10.6), (17, 12.9), (12, 15.4), (7, 12.9)), CLAY[:3], 0.5)
    i.put(i.ell(9.8, 12.8, 2.6, 1.2), STEEL, 0.85)
    i.put(i.poly((11.8, 12.8), (14, 11.6), (14, 14)), STEEL, 0.6)
    i.put(i.line(15.4, 13.4, 20.6, 1.6, 1.7), WOOD, 0.9)


@icon
def ironworks(i):
    # The clay furnace, with fire at its foot and iron that runs out.
    for x, y, r in ((13.6, 3.2, 2.4), (16.6, 1.8, 1.7)):
        i.put(i.ell(x, y, r), STONE, 0.5)
    m = i.poly((8, 5), (15.4, 5), (19.6, 20.4), (3.8, 20.4))
    i.put(m, CLAY, 0.98 - 0.05 * (i.X - 3))
    i.put(i.ell(11.7, 5, 3.8, 1.3), LINE)
    for y in (9.4, 14):
        i.put(m & i.rect(0, y, 24, y + 1), CLAY, 0.16)
    i.put(i.ell(11.7, 17.6, 3.6, 3.8) & (i.Y < 20.4), LINE)
    i.put(i.ell(11.7, 18.2, 2.5, 2.8) & (i.Y < 20.4), FIRE, 0.62)
    i.put(i.ell(11.7, 19, 1.3, 1.7) & (i.Y < 20.4), FIRE, 0.99)
    i.put(i.rect(1.4, 20.4, 22.6, 22.6), EARTH, 0.3)
    i.put(i.line(11.7, 20.6, 19.6, 21.6, 1.7), FIRE, 0.7)


@icon
def hides(i):
    # One whole skin with its neck and legs, laced in a frame: what hangs at the tanner.
    for x0, y0, x1, y1 in ((3.4, 1.4, 3.4, 22.8), (20.6, 1.4, 20.6, 22.8), (1.6, 3.4, 22.4, 3.4), (1.6, 20.8, 22.4, 20.8)):
        i.put(i.line(x0, y0, x1, y1, 1.9), WOOD, 0.9 - 0.02 * i.X)
    for x, y in ((3.4, 7.6), (3.4, 16.8), (20.6, 7.6), (20.6, 16.8)):
        i.put(i.line(x, y, 12, 12.2, 0.8), WALL, 0.9)
    m = i.poly((10, 4.6), (14, 4.6), (14.6, 7.2), (18.6, 6.4), (18.8, 9), (16.4, 10.4), (16.2, 14.4), (18.8, 16.2), (18, 18.6), (14.4, 17.6), (12.4, 19.6), (11.6, 19.6), (9.6, 17.6), (6, 18.6), (5.2, 16.2), (7.8, 14.4), (7.6, 10.4), (5.2, 9), (5.4, 6.4), (9.4, 7.2))
    i.put(m, CLAY, 1.06 - 0.045 * (i.X - 5) - 0.02 * (i.Y - 5))
    i.put(m & i.line(12, 6, 12, 17.6, 1), CLAY, 0.2)
    i.edge(m, LINE)


@icon
def cheese(i):
    # A round cheese with a wedge cut out of it, and the wedge before it.
    low = (i.ell(11, 14.4, 9.6, 5.2) | i.rect(1.4, 9, 20.6, 14.4)) & ~i.ell(11, 9, 9.6, 5)
    i.put(low, GOLD, 0.8 - 0.035 * (i.X - 2))
    top = i.ell(11, 9, 9.6, 5)
    i.put(top, STRAW, 0.99)
    gap = i.poly((11, 9), (22, 9.6), (22, 21), (13.4, 20.6), (13.4, 13.8))
    i.put(gap & (low | top), WALL, 0.94)
    i.put(gap & (low | top) & i.poly((11, 9), (13.4, 13.8), (13.4, 20.6), (11, 15.6)), WALL, 0.6)
    i.put(i.ell(16.4, 12.4, 1), GOLD, 0.3)
    m = i.poly((11.6, 18.4), (20.4, 14.4), (22.6, 17.4), (22.6, 21.4), (13.4, 22.6), (11.6, 21))
    i.put(m, WALL, 0.98)
    i.put(m & i.poly((11.6, 18.4), (20.4, 14.4), (22.6, 17.4), (13.4, 19.6)), STRAW, 0.99)
    i.edge(m, LINE)
    i.put(i.ell(16.6, 20.4, 0.9) | i.ell(20, 19.2, 0.8), GOLD, 0.3)


ROWS = [
    ["rockField", "greatBlock", "wedge", "oxCart", "crane", "ladder", "crackedWall"],
    ["vine", "oliveTree", "winePress", "olivePress", "coinBlank", "die", "mint"],
    ["snakeSkin", "lamp", "wolf", "beerBarrel", "kettle", "goldPan"],
    ["letterClosed", "letterOpen", "letterWon", "stake", "gateBoard", "townHouse"],
    ["defence", "townWall", "townGate", "townTower", "shieldshop", "warsmithy", "armoury", "drillfield"],
    ["horseyard", "engineyard", "surgeon", "signaltower", "shipshed", "shields", "spears", "blades"],
    ["townFence"],
    ["bricks", "bronzeBars", "marble"],
    ["clerks", "silver"],
    ["iron", "salt", "sauce", "shellfish"],
    ["slip", "port", "gateInn", "weir", "shorehut"],
    ["oysterbed", "pans", "sauceyard", "ironworks"],
]

if __name__ == "__main__":
    sheet("more-24", ROWS, 1)
    sheet("more-48", ROWS, 2)
    # Goods of the north. No panel shows them yet, so they lie on a sheet of their own, and every page of Italy stays without them.
    sheet("north-24", [["hides", "cheese"]], 1)
    sheet("north-48", [["hides", "cheese"]], 2)

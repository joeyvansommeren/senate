"""Small tools and signs, on the same grid and in the same light as the goods."""

import numpy as np
from draw import cube, icon, leaf, sheet, wheel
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


def bar(i, x, y, w, h, ramp):
    i.put(i.rect(x, y, x + w, y + h), ramp, 0.35)
    i.put(i.rect(x, y, x + w - 1, y + h - 1), ramp, 0.72)
    i.put(i.rect(x, y, x + w - 1, y + 1), ramp, 0.98)


@icon
def find(i):
    # An eye, as the ships have it on their bow. Nobody has a glass to look through yet.
    y = 13 - 6.4 * np.sin(np.pi * np.clip((i.X - 1) / 22, 0, 1)) ** 0.8
    low = 13 + 5.6 * np.sin(np.pi * np.clip((i.X - 1) / 22, 0, 1)) ** 0.8
    i.put((i.Y > y - 1.4) & (i.Y < low + 1.2) & (i.X > 1) & (i.X < 23), WOOD, 0.1)
    i.put((i.Y > y) & (i.Y < low) & (i.X > 2.4) & (i.X < 21.6), WALL, 0.95)
    inside = (i.Y > y) & (i.Y < low)
    i.put(inside & i.ell(12, 12.6, 5.2), BLUE, i.ball(12, 12.6, 5.2) * 0.8)
    i.put(i.ell(12, 12.6, 2.6), LINE)
    i.put(i.ell(10.8, 11.2, 1), WALL, 1)
    i.put(i.arc(12, 12.4, 10.6, 9.4, 1.8, 205, 335), WOOD, 0.35)


@icon
def copy(i):
    for x, y in [(2, 2), (8, 7)]:
        bar(i, x, y, 13, 15, WOOD)
        i.put(i.rect(x + 2, y + 2, x + 10, y + 12), WALL, 0.9)
        for k in range(3):
            i.put(i.rect(x + 3, y + 4 + k * 3, x + 9 - k, y + 5 + k * 3), CLAY, 0.35)


@icon
def remove(i):
    for a, b in [(4, 20), (20, 4)]:
        i.put(i.line(a, 4, b, 20, 4.2), RED, 0.18)
        i.put(i.line(a, 3, b, 19, 3), RED, 0.68)
    i.put(i.ell(12, 11, 1.6), GOLD, 0.92)


def turn(i, right):
    x = 20 if right else 4
    for dy, col in [(1, WOOD[0]), (0, GOLD[2])]:
        a, b = (130, 370) if right else (170, 410)
        i.put(i.arc(12, 12 + dy, 8, 7, 3, a, b), col)
        i.put(
            i.poly((x - 5, 10 + dy), (x + 3, 10 + dy), (x, 17 + dy))
            if right
            else i.poly((x - 3, 10 + dy), (x + 5, 10 + dy), (x, 17 + dy)),
            col,
        )
    i.put(i.arc(12, 12, 9, 8, 1, 215, 320), GOLD, 0.98)


@icon
def left(i):
    turn(i, False)


@icon
def right(i):
    turn(i, True)


@icon
def undo(i):
    for y, c in [(1, WOOD[0]), (0, RED[3])]:
        i.put(
            i.arc(15, 13 + y, 5, 5, 3, -90, 105)
            | i.rect(6, 6 + y, 16, 10 + y)
            | i.rect(10, 17 + y, 16, 20 + y),
            c,
        )
        i.put(i.poly((1, 8 + y), (10, 2 + y), (10, 14 + y)), c)
    i.put(i.rect(10, 6, 16, 7), CLAY, 0.96)


@icon
def ledger(i):
    bar(i, 4, 2, 16, 20, WOOD)
    bar(i, 7, 3, 12, 16, CLAY)
    i.put(i.rect(6, 18, 19, 20), WALL, 0.9)
    i.put(i.rect(7, 3, 8, 18), GOLD, 0.75)
    for y in (6, 9, 12):
        i.put(i.rect(10, y, 16, y + 1), WALL, 0.9)


@icon
def settings(i):
    for x, y in [(15, 7), (8, 16)]:
        bar(i, 2, y - 1, 20, 3, WOOD)
        i.put(i.ell(x, y, 4), GOLD, i.ball(x, y, 4))
        i.put(i.ell(x, y, 2), WOOD, 0.2)


@icon
def round(i):
    wheel(i, 12, 12, 9.5)
    for x, y in [(3.5, 12), (12, 3.5), (20.5, 12), (12, 20.5)]:
        i.put(i.ell(x, y, 2.4), RED, 0.8)


@icon
def well(i):
    bar(i, 4, 4, 2, 13, WOOD)
    bar(i, 18, 4, 2, 13, WOOD)
    bar(i, 3, 4, 18, 3, CLAY)
    i.put(i.rect(11, 7, 12, 15), WOOD[1])
    i.put(i.rect(3, 14, 21, 19) | i.ell(12, 18, 9, 4), STONE, i.side(12, 9))
    i.put(i.ell(12, 14, 9, 4), WALL, 0.86)
    i.put(i.ell(12, 14, 6, 2), WATER, 0.3)


def arches(i, y, ramp):
    m = i.rect(2, y, 22, y + 12)
    for x in (7, 17):
        m &= ~(i.ell(x, y + 8, 3, 4) | i.rect(x - 3, y + 8, x + 3, y + 12))
    i.put(m, ramp, 0.77 - 0.017 * i.X)
    i.edge(m, ramp[1])
    bar(i, 1, y - 2, 22, 3, ramp)


@icon
def aqueduct(i):
    arches(i, 9, CLAY)
    bar(i, 2, 4, 20, 4, WALL)


@icon
def bridge(i):
    i.put(i.ell(12, 18, 11, 3), WATER, 0.56)
    arches(i, 7, STONE)


@icon
def pool(i):
    cube(i, 12, 5, 10.5, 4, WALL)
    i.put(i.poly((4, 10), (12, 6), (20, 10), (12, 14)), WATER, 0.45)
    i.put(i.line(7, 11, 12, 8), WATER, 0.8)


@icon
def baths(i):
    pool(i)
    for x in (7, 12, 17):
        i.put(i.line(x, 9, x + 2, 3, 2), STEEL, 0.6)


@icon
def largeBaths(i):
    i.put(i.ell(12, 13, 9, 10), CLAY, i.ball(12, 13, 9, 10))
    arches(i, 10, WALL)
    i.put(i.rect(4, 19, 20, 21), WATER, 0.64)


@icon
def trough(i):
    for x in (5, 16):
        bar(i, x, 14, 3, 6, STONE)
    bar(i, 2, 9, 20, 7, WALL)
    i.put(i.rect(4, 9, 20, 11), WATER, 0.45)


@icon
def ditch(i):
    cube(i, 12, 5, 10.5, 5, GREEN)
    i.put(i.poly((4, 12), (16, 6), (20, 8), (8, 14), (8, 19), (4, 17)), WATER, 0.55)
    i.put(i.line(6, 12, 17, 6.5), WATER, 0.8)


@icon
def pump(i):
    i.put(i.ell(12, 20, 10, 2), WATER, 0.55)
    wheel(i, 12, 11, 9)
    for x, y in [(3, 11), (12, 2), (21, 11), (12, 20)]:
        i.put(i.ell(x, y, 2), WOOD, 0.77)
    bar(i, 11, 11, 3, 11, WALL)


@icon
def field(i):
    cube(i, 12, 5, 10, 4, EARTH)
    for x in range(5, 15, 3):
        i.put(i.line(x, 9 + (x - 5) * 0.5, x + 6, 6 + (x - 5) * 0.5, 2), GREEN, 0.78)


@icon
def farmhouse(i):
    bar(i, 4, 9, 15, 10, WALL)
    i.put(i.poly((1, 10), (11, 2), (22, 10)), CLAY, 0.6)
    i.put(i.rect(9, 12, 14, 19), WOOD, 0.3)
    for x in (3, 7, 11, 15, 19):
        leaf(i, x, 22, x + 2, 15, 2, GREEN, 0.6)


@icon
def marketHall(i):
    arches(i, 9, WALL)
    i.put(i.poly((1, 9), (12, 2), (23, 9)), CLAY, 0.65)
    for x in range(2, 22, 4):
        i.put(i.rect(x, 9, x + 2, 12), RED, 0.6)


@icon
def store(i):
    bar(i, 3, 9, 18, 12, WOOD)
    i.put(i.poly((1, 10), (12, 3), (23, 10)), CLAY, 0.7)
    for y in (12, 16):
        for x in (5, 11):
            bar(i, x, y, 5, 4, STRAW)


@icon
def granary(i):
    i.put(i.rect(5, 8, 19, 21), WALL, i.side(12, 7))
    i.put(i.poly((2, 9), (12, 2), (22, 9)), STRAW, 0.7)
    for y in (11, 15):
        i.put(i.rect(5, y, 19, y + 1), WOOD[1])
    i.put(i.rect(10, 16, 14, 21), WOOD[0])


@icon
def quay(i):
    i.put(i.ell(12, 20, 10, 2), WATER, 0.6)
    for x in (4, 17):
        bar(i, x, 9, 3, 12, WOOD)
    bar(i, 2, 11, 20, 4, WOOD)
    bar(i, 11, 2, 2, 10, WOOD)
    i.put(i.poly((13, 2), (20, 5), (13, 8)), RED, 0.7)


@icon
def theatre(i):
    for r in (10, 7, 4):
        i.put(i.arc(12, 16, r, r, 3, 155, 385), CLAY, 0.81 - 0.02 * i.X)
        i.put(i.arc(12, 16, r + 1, r + 1, 1, 155, 385), WALL, 0.88)
    bar(i, 4, 18, 16, 3, STONE)


@icon
def shrine(i):
    bar(i, 6, 7, 12, 13, WALL)
    i.put(i.rect(9, 9, 15, 19), WOOD[0])
    i.put(i.ell(12, 14, 2, 4), GOLD, 0.88)
    i.put(i.poly((3, 8), (12, 2), (21, 8)), CLAY, 0.62)
    bar(i, 4, 19, 16, 3, STONE)


@icon
def hammer(i):
    i.put(i.line(4, 21, 15, 7, 4), WOOD, 0.3)
    i.put(i.line(3, 20, 14, 6, 2), WOOD, 0.82)
    i.put(i.line(10, 4, 19, 11, 7), STEEL, 0.24)
    i.put(i.line(10, 3, 19, 10, 5), STEEL, 0.62)
    i.put(i.line(10, 2, 19, 9, 1), STEEL, 0.9)


@icon
def watch(i):
    bar(i, 6, 6, 12, 15, WALL)
    bar(i, 4, 5, 16, 4, CLAY)
    for x in (4, 10, 16):
        bar(i, x, 3, 4, 4, CLAY)
    i.put(i.rect(10, 11, 14, 15), WOOD[1])


@icon
def mask(i):
    i.put(i.ell(12, 11, 8, 10), CLAY, i.ball(12, 10, 9, 12))
    for x in (9, 15):
        i.put(i.ell(x, 9, 2, 1.5), LINE)
    i.put(i.arc(12, 12, 4, 4, 2, 12, 168), WOOD[0])


@icon
def mime(i):
    for x in range(6, 20, 3):
        bar(i, x, 6, 2, 11, GOLD)
    i.put(i.arc(12, 10, 8, 11, 3, 0, 180), WOOD, 0.6)
    for x in (4, 20):
        bar(i, x - 1, 3, 3, 9, WOOD)
    bar(i, 3, 5, 18, 2, CLAY)


@icon
def reading(i):
    bar(i, 5, 4, 14, 16, WALL)
    for y in (3, 18):
        bar(i, 3, y, 18, 3, STRAW)
    for y in (8, 11, 14):
        i.put(i.rect(8, y, 16, y + 1), WOOD[2])


@icon
def hope(i):
    i.put(i.poly((5, 13), (6, 22), (14, 15)), STRAW, 0.5)
    i.put(i.ell(12, 10, 10, 7), STRAW, i.ball(12, 10, 10, 7))
    for x in (7, 12, 17):
        i.put(i.ell(x, 10, 1.3), LINE)


def tree(i, x, y, r, tall=1, ramp=LAUREL):
    bar(i, x - 1, y, 3, 10, WOOD)
    for dx, dy in [(0, 0), (0.42, 0.12), (-0.48, 0.06), (0, -0.52)]:
        a, b = x + dx * r, y + dy * r * tall
        i.put(i.ell(a, b, r * 0.69, r * 0.68 * tall), ramp, i.ball(a, b, r * 0.69, r * 0.68 * tall))


@icon
def plane(i):
    tree(i, 12, 11, 8)


@icon
def cypress(i):
    tree(i, 12, 12, 3.6, 2.5)


@icon
def almond(i):
    tree(i, 12, 11, 7, ramp=SAGE)
    for x, y in [(7, 12), (10, 6), (13, 10), (17, 12), (12, 15)]:
        i.put(i.ell(x, y, 1.5), CLAY, 0.95)


@icon
def avenue(i):
    i.put(i.poly((5, 22), (10, 8), (14, 8), (20, 22)), WALL, 0.78)
    for x in (5, 19):
        tree(i, x, 10, 3, 2)


@icon
def orchard(i):
    for x, y in [(12, 7), (6, 12), (18, 12)]:
        tree(i, x, y, 4, ramp=GREEN)


@icon
def flowerRing(i):
    i.put(i.ell(12, 13, 10, 7), GREEN, 0.35)
    for x, y in [(5, 12), (8, 9), (13, 8), (18, 11), (18, 15), (13, 17), (8, 16)]:
        i.put(i.ell(x, y, 2), RED, 0.88)
    i.put(i.ell(12, 13, 4, 2), WALL, 0.8)


@icon
def herbs(i):
    for a, b in [(3, 7), (10, 2), (21, 5), (4, 14), (20, 13)]:
        leaf(i, 12, 21, a, b, 3, GREEN, 0.7)


@icon
def roses(i):
    herbs(i)
    for x, y in [(5, 8), (17, 9), (11, 4)]:
        i.put(i.ell(x, y, 3), RED, i.ball(x, y, 3))
        i.put(i.ell(x, y, 1), FIRE, 0.9)


@icon
def hedge(i):
    for x in (5, 12, 19):
        i.put(i.rect(x - 3, 7, x + 3, 19), LAUREL, i.side(x, 4))
        i.put(i.ell(x, 7, 3.3, 2), SAGE, 0.76)


@icon
def clippedBird(i):
    bar(i, 7, 18, 10, 3, CLAY)
    bar(i, 11, 13, 2, 6, WOOD)
    for x, y, r in [(8, 6, 4), (10, 11, 4), (13, 12, 5), (18, 11, 3)]:
        i.put(i.ell(x, y, r), LAUREL, i.ball(x, y, r))
    i.put(i.poly((6, 5), (1, 7), (6, 8)), GREEN, 0.75)
    i.put(i.ell(8, 5, 1), LINE)


@icon
def fruitPot(i):
    tree(i, 12, 9, 6)
    for x, y in [(10, 6), (15, 9), (8, 11)]:  # pomegranates
        i.put(i.ell(x, y, 1.7), RED, i.ball(x, y, 1.9) + 0.25)
    bar(i, 7, 15, 10, 7, CLAY)


@icon
def arbour(i):
    for x in (5, 16):
        bar(i, x, 7, 3, 14, WOOD)
    bar(i, 3, 7, 18, 3, WOOD)
    for x in (5, 10, 15, 19):
        i.put(i.ell(x, 6, 3.4, 3), LAUREL, i.ball(x, 6, 3.4, 3))


@icon
def bench(i):
    for x in (5, 16):
        bar(i, x, 14, 3, 6, STONE)
    bar(i, 2, 6, 20, 5, WOOD)
    bar(i, 2, 12, 20, 4, STRAW)


@icon
def paving(i):
    for x, y in [(12, 3), (6.5, 7), (17.5, 7), (12, 11)]:
        cube(i, x, y, 5, 4, CLAY)


@icon
def wall(i):
    for x, y in [(3, 5), (12, 5), (3, 15), (12, 15), (1, 10), (8, 10), (15, 10)]:
        bar(i, x, y, 8, 5, WALL)


@icon
def paintedWall(i):
    wall(i)
    bar(i, 4, 8, 16, 9, RED)
    i.put(i.ell(12, 12, 3), GOLD, 0.85)


@icon
def kerb(i):
    bar(i, 2, 16, 20, 4, WALL)
    tree(i, 9, 10, 5)


@icon
def offering(i):
    bar(i, 6, 11, 12, 10, WALL)
    bar(i, 4, 10, 16, 3, STONE)
    for x, y in [(9, 8), (15, 8), (12, 5)]:
        i.put(i.ell(x, y, 2.6), RED, 0.77)


@icon
def figure(i):
    bar(i, 5, 18, 14, 4, STONE)
    i.put(i.poly((6, 18), (9, 9), (15, 9), (17, 18)), WALL, i.side(12, 5))
    i.put(i.ell(12, 6, 3.5, 4), WALL, i.ball(12, 6, 3.5, 4))


@icon
def trophy(i):
    bar(i, 10, 3, 4, 19, WOOD)
    bar(i, 3, 7, 18, 3, WOOD)
    i.put(i.ell(12, 12, 5, 7), GOLD, i.ball(12, 12, 5, 7))
    i.put(i.ell(12, 12, 3, 5), RED, 0.58)


@icon
def flag(i):
    bar(i, 11, 2, 2, 20, WOOD)
    bar(i, 4, 5, 16, 9, RED)
    bar(i, 3, 4, 18, 2, GOLD)
    i.put(i.ell(12, 10, 2), GOLD, 0.83)


@icon
def variety(i):
    # A terracotta dish with a bean pod, a cut of pork and a small fish.
    i.put(i.ell(12, 14, 10, 7.5), CLAY, i.side(12, 10))
    i.put(i.ell(12, 12, 10, 7.5), WALL, 0.9)
    i.put(i.ell(12, 12, 8, 5.5), CLAY, 0.35)
    i.put(i.ell(9, 10, 5, 3.5), RED, i.ball(9, 10, 5, 3.5))
    i.put(i.ell(8, 10, 1.5), WALL, 0.8)
    leaf(i, 12, 13, 19, 6, 3.6, GREEN, 0.85)
    i.put(i.ell(13, 15, 5, 2.5), STEEL, i.ball(13, 15, 5, 2.5))
    i.put(i.poly((10, 15), (6, 12), (6, 17)), STEEL, 0.6)
    i.put(i.ell(16, 15, 0.9), LINE)


@icon
def quiet(i):
    # A cart wheel, for the loads that pass a door.
    bar(i, 3, 5, 14, 8, WOOD)
    bar(i, 2, 4, 16, 2, STRAW)
    bar(i, 3, 8, 13, 2, WOOD)
    i.put(i.line(14, 10, 22, 14, 2.5), WOOD, 0.3)
    wheel(i, 9.5, 15, 6.5)


@icon
def air(i):
    # A fresh branch in the wind.
    for y, w in [(5, 17), (9, 12), (13, 8)]:
        i.put(i.line(3, y, w, y, 2.2), WATER, 0.45)
    leaf(i, 9, 20, 21, 8, 6, GREEN, 0.75)
    i.put(i.line(6, 22, 18, 12, 1.6), LAUREL, 0.32)


@icon
def moreWater(i):
    for x, y, r in [(8, 14, 5.5), (17.5, 16, 4)]:
        i.put(i.poly((x, y - 2 * r), (x + r, y), (x - r, y)), WATER, i.side(x, r))
        i.put(i.ell(x, y, r), WATER, i.ball(x, y, r))
        i.put(i.arc(x, y, r - 1.6, r - 1.6, 1, 150, 234), WATER, 0.97)


@icon
def burns(i):
    i.put(
        i.poly((5, 17), (4, 8), (9, 11), (11, 2), (17, 12), (20, 8), (19, 17), (14, 22), (9, 21)), RED, 0.6
    )
    i.put(i.poly((7, 17), (7, 12), (10, 15), (12, 6), (17, 15), (15, 20), (10, 21)), FIRE, 0.6)
    i.put(i.poly((10, 19), (12, 13), (15, 18), (13, 21)), FIRE, 1)


@icon
def smoke(i):
    for x, y, r in [(10, 17, 5), (14, 12, 5), (11, 6, 4), (17, 4, 2)]:
        i.put(i.ell(x, y, r), STEEL, i.ball(x, y, r) * 0.75)


if __name__ == "__main__":
    sheet(
        "tools",
        [
            ["find", "copy", "remove", "left", "right", "undo", "ledger", "settings"],
            ["round", "well", "aqueduct", "bridge", "pool", "baths", "largeBaths", "trough"],
            ["ditch", "pump", "field", "farmhouse", "marketHall", "store", "granary", "quay"],
            ["theatre", "shrine", "hammer", "watch", "mask", "mime", "reading", "hope"],
            ["plane", "cypress", "almond", "avenue", "orchard", "flowerRing", "herbs", "roses"],
            ["hedge", "clippedBird", "fruitPot", "arbour", "bench", "paving", "wall", "paintedWall"],
            ["kerb", "offering", "figure", "trophy", "flag", "variety", "quiet", "air"],
            ["moreWater", "burns", "smoke"],
        ],
        1,
    )

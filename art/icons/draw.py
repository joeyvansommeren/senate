from kit import *
from pathlib import Path
import json
from PIL import Image

D = {}


def icon(f):
    D[f.__name__.strip("_").replace("__", "-")] = f
    return f


def cube(
    i, x, y, w, h, ramp, top=0.95, l=0.72, r=0.35
):  # iso block: middle x, y = top corner at the back, w = half width, h = height
    q = w / 2
    a = i.poly((x, y), (x + w, y + q), (x, y + 2 * q), (x - w, y + q))
    b = i.poly((x - w, y + q), (x, y + 2 * q), (x, y + 2 * q + h), (x - w, y + q + h))
    c = i.poly((x + w, y + q), (x, y + 2 * q), (x, y + 2 * q + h), (x + w, y + q + h))
    i.put(b, ramp, l)
    i.put(c, ramp, r)
    i.put(a, ramp, top)
    return a, b, c


# ---- groups
@icon
def streets(i):
    m = i.poly((12, 4), (23, 10.5), (12, 17), (1, 10.5))
    s = i.poly((1, 10.5), (12, 17), (23, 10.5), (23, 13), (12, 19.5), (1, 13))
    i.put(s, STONE, np.where(i.X < 12, 0.42, 0.2))
    i.put(m, STONE, 0.78)
    u = ((i.X - 12) / 11 + (i.Y - 4) / 6.5) / 2 * 3
    v = ((i.Y - 4) / 6.5 - (i.X - 12) / 11) / 2 * 3  # along the two edges, three stones each
    row = np.floor(v)
    u2 = u + 0.5 * (row % 2)
    k = np.floor(u2) * 7 + row * 3
    i.put(m & (k % 5 < 2), STONE, 0.95)
    i.put(m & (k % 7 == 3), STONE, 0.62)
    w = 0.13 if i.s == 1 else 0.09
    i.put(m & (((v % 1) < w) | ((u2 % 1) < w)), STONE[1])


@icon
def homes(i):
    i.put(i.poly((3, 11), (12, 15.5), (12, 22), (3, 17.5)), WALL, 0.85)
    i.put(i.poly((12, 15.5), (16.5, 7.5), (21.5, 11), (21.5, 17.3), (12, 22)), WALL, 0.45)
    i.put(i.poly((5.6, 14), (8.2, 15.3), (8.2, 20), (5.6, 18.7)), WOOD[0])
    i.put(i.poly((15.6, 14.6), (18, 13.4), (18, 16), (15.6, 17.2)), WOOD[0])
    r = i.poly((7, 2.5), (17, 7), (12.8, 16.3), (1.3, 11.2))
    i.put(r, CLAY, 0.62)
    i.put(
        r & (((i.X * 0.9 + i.Y * 0.55) % (2.6 if i.s == 1 else 2)) < (1.1 if i.s == 1 else 0.8)), CLAY, 0.42
    )
    i.put(i.line(7, 3, 17, 7.4, 1), CLAY, 0.92)
    i.put(i.poly((17, 7), (22.6, 11), (21.6, 12), (16.6, 8.6), (12.8, 16.3), (12.4, 15.4)), CLAY, 0.25)


@icon
def water(i):
    a, b, c = cube(i, 12, 10, 10.5, 4.5, WALL, 1, 0.8, 0.42)
    i.put(i.poly((12, 11.7), (19.5, 15.3), (12, 19), (4.5, 15.3)), WATER, 0.35)
    i.put(i.poly((12, 13.6), (16.5, 15.7), (12, 18), (7.5, 15.7)), WATER, 0.5)
    i.put(i.poly((9.5, 4), (13, 5.6), (13, 14), (9.5, 12.4)), WALL, 0.86)
    i.put(i.poly((13, 5.6), (16.5, 4), (16.5, 12), (13, 14)), WALL, 0.4)
    i.put(i.poly((8.6, 3.6), (13, 1.4), (17.4, 3.6), (13, 6)), WALL, 1)
    i.put(i.arc(8, 14.6, 3, 6, 1.4, 265, 360), WATER, 0.97)
    i.put(i.line(10.6, 14, 10.6, 16, 1.2), WATER, 0.97)
    i.put(i.ell(11.2, 8.6, 1), GOLD, 0.5)


def ear(
    i, x, y, x1, y1, ramp, n=4, r=1.25, awn=0
):  # stalk from below; grains stand out on both sides of the top, so that the edge has teeth
    d = np.hypot(x1 - x, y1 - y)
    ux, uy = (x1 - x) / d, (y1 - y) / d
    i.put(i.line(x, y, x1, y1, 1), STRAW, 0.55)
    if awn:
        [
            i.put(
                i.line(
                    x1 - ux * 3 + uy * k * 0.5,
                    y1 - uy * 3 - ux * k * 0.5,
                    x1 + ux * awn + uy * k * 1.5,
                    y1 + uy * awn - ux * k * 1.5,
                    0.5 if i.s == 2 else 0.8,
                ),
                STRAW,
                0.95,
            )
            for k in (-1.9, 0, 1.9)
        ]
    i.put(i.line(x1 - ux * (n - 1) * 2.1, y1 - uy * (n - 1) * 2.1, x1, y1, 1.4), ramp, 0.3)
    for k in reversed(range(n)):
        for s in (-1, 1):
            q = k * 2.1 + 1.2
            ax, ay = x1 - ux * q, y1 - uy * q
            bx, by = ax + ux * 1.5 - uy * s * 1.5, ay + uy * 1.5 + ux * s * 1.5
            i.put(
                i.line(ax - uy * s * 0.8, ay + ux * s * 0.8, bx, by, r),
                ramp,
                0.97 if (-uy * s) < 0 else 0.55,
            )
    i.put(i.line(x1 - ux * 0.4, y1 - uy * 0.4, x1 + ux * 0.9, y1 + uy * 0.9, r), ramp, 0.97)


@icon
def food(i):
    for k, (a, b) in enumerate([(2.6, 7.5), (21.4, 7.5), (6, 4.5), (18, 4.5), (12, 2.8)]):
        i.put(i.line(12 + (a - 12) * -0.42, 22, 12, 14.5, 2.2), STRAW, [0.35, 0.2, 0.6, 0.3, 0.5][k])
        ear(i, 12 + (a - 12) * 0.12, 15, a, b, GOLD, 4)
    i.put(i.poly((8.2, 13.6), (15.8, 13.6), (15.2, 16.6), (8.8, 16.6)), RED, 0.95 - 0.06 * (i.X - 6))


@icon
def work(i):
    i.put(i.rect(9.6, 1.5, 14.4, 7), CLAY, 0.8 - 0.09 * (i.X - 9))
    i.put(i.ell(12, 1.9, 2.2, 0.7), WOOD[0])
    m = i.ell(12, 15.5, 10, 10.5) & (i.Y < 17.5)
    i.put(m, STRAW, i.ball(12, 14, 10.5) * 0.95)
    b = (i.ell(12, 17, 10.4, 4.8) & (i.Y > 16)) | i.rect(1.8, 15.6, 22.2, 17.6)
    i.put(b, CLAY, 0.62 - 0.03 * (i.X - 4))
    i.put(b & ((i.Y % 2) < (1 if i.s == 1 else 0.55)), CLAY, 0.4 - 0.02 * (i.X - 6))
    i.put(i.ell(9.6, 15, 4, 4.6) & (i.Y < 20.4), CLAY, 0.8)
    i.put(i.rect(5.6, 15, 13.6, 20.4), CLAY, 0.7)
    o = (i.ell(9.6, 15.6, 2.7, 3.2) & (i.Y <= 15.7)) | i.rect(6.9, 15.5, 12.3, 20.6)
    i.put(o, WOOD[0])
    i.put(o & i.ell(9.6, 20.8, 2.8, 3.8), FIRE[1])
    i.put(o & i.ell(9.6, 20.8, 1.8, 2.4), FIRE[2])
    i.put(o & i.ell(9.6, 20.9, 0.9, 1.2), FIRE[3])


AMPH = [
    (0, 1.7),
    (0.06, 1.9),
    (0.1, 1.3),
    (0.24, 1.3),
    (0.38, 3.6),
    (0.52, 4.2),
    (0.75, 2.9),
    (0.93, 1.1),
    (1, 0.8),
]


def wheel(i, x, y, r):
    i.put(i.ell(x, y, r), WOOD, 0.35)
    i.put(i.ell(x, y, r - 1.1), EARTH[0])
    [
        i.put(
            i.line(
                x - r * 0.75 * np.cos(a),
                y - r * 0.75 * np.sin(a),
                x + r * 0.75 * np.cos(a),
                y + r * 0.75 * np.sin(a),
                0.9,
            ),
            WOOD,
            0.75,
        )
        for a in (0.4, 0.4 + np.pi / 2)
    ]
    i.put(i.ell(x, y, 1), WOOD, 0.95)


@icon
def stores(i):
    P = [(0, 1.7), (0.1, 1.5), (0.2, 1.4), (0.42, 3.1), (0.65, 3.1), (1, 1.6)]
    i.jar(7.5, 3.6, 15, P, CLAY)
    i.jar(17, 3.6, 15, P, CLAY)
    i.jar(12.3, 2.2, 15, P, WALL)
    i.put(i.poly((2, 13), (20, 13), (21, 17), (3, 17)), WOOD, 0.62)
    i.put(i.poly((2, 13), (20, 13), (20.2, 14.1), (2.2, 14.1)), WOOD, 0.92)
    i.put(i.line(20, 15.6, 22.6, 14, 1.4), WOOD, 0.5)
    wheel(i, 10.5, 18, 4.2)


@icon
def town(i):
    i.put(i.rect(1.8, 19.8, 22.2, 22.2), STONE, 0.6)
    i.put(i.rect(1.8, 19.8, 22.2, 20.9), STONE, 0.95)
    i.put(i.rect(3, 17.8, 21, 19.9), STONE, 0.78)
    i.put(i.rect(3.6, 9.6, 20.4, 18), WOOD[0])
    i.put(i.rect(10.4, 12, 13.6, 18), RED, 0.5)
    for x in (4.9, 9, 15, 19.1):
        i.put(i.rect(x - 1.25, 9.4, x + 1.25, 18), WALL, 0.98 - 0.24 * (i.X - x + 1.2))
        i.put(i.rect(x - 1.7, 9.2, x + 1.7, 10.3), WALL, 0.95)
    i.put(i.rect(2.4, 7.6, 21.6, 9.4), WALL, 0.8)
    i.put(i.poly((12, 1.4), (23, 7.8), (1, 7.8)), CLAY, 0.6)
    i.put(i.poly((12, 3.4), (19.6, 7.7), (4.4, 7.7)), WALL, 0.7)
    i.put(i.ell(12, 6.2, 1.2), RED, 0.6)


@icon
def gardens(i):
    i.put(i.rect(11.2, 9, 12.9, 17), WOOD, 0.5)
    for x, y, rx, ry in ((12, 11.6, 5.6, 3.4), (12, 5.6, 4.2, 4.2)):  # clipped laurel
        m = i.ell(x, y, rx, ry)
        i.put(m, LAUREL, i.ball(x, y, rx, ry) + 0.08)
        r = np.random.default_rng(int(y * 3))
        for _ in range(12):
            p, q = r.uniform(-0.8, 0.7) * rx + x, r.uniform(-0.8, 0.7) * ry + y
            i.put(m & i.ell(p, q, 0.8, 0.55), LAUREL, np.clip(i.ball(x, y, rx, ry) + 0.3, 0, 1))
    i.put(i.poly((5.6, 16), (18.4, 16), (17.2, 22.2), (6.8, 22.2)), CLAY, 0.76 - 0.045 * (i.X - 5))
    i.put(i.rect(4.8, 15, 19.2, 17), CLAY, 0.9 - 0.045 * (i.X - 5))
    i.put(i.rect(6.6, 18.8, 17.4, 19.6), CLAY, 0.25)


# ---- goods
@icon
def grain(i):
    P = [(0, 3.6), (0.12, 2.5), (0.2, 2.7), (0.42, 7.4), (0.75, 8.8), (0.95, 8), (1, 7)]
    i.jar(12, 5, 22, P, WALL)
    i.put(i.rect(9.2, 7, 14.8, 8.4), RED, 0.6)
    i.put(i.ell(12, 4.8, 4.4, 2.4), GOLD, 0.6)
    [i.put(i.ell(x, y, 0.9), GOLD, 0.98) for x, y in ((9.6, 4.4), (12, 3.4), (14, 4.8))]
    for a in (-1, 1):
        i.put(i.line(12, 18.6, 12 + a * 2.4, 14.4, 0.9), STRAW, 0.45)
    i.put(i.line(12, 19.6, 12, 12.6, 0.9), STRAW, 0.45)


@icon
def bread(i):
    m = i.ell(12, 13.2, 10.2, 7.8)
    i.put(m, STRAW, 0.1)
    i.put(i.ell(12, 12, 10.2, 7.4), STRAW, i.ball(12, 12, 10.2, 7.4) * 0.85 + 0.2)
    for a in (0, 45, 90, 135):
        c, s = np.cos(np.radians(a + 12)), np.sin(np.radians(a + 12))
        i.put(
            i.ell(12, 12, 8.6, 6) & i.line(12 - 9 * c, 12 - 6.4 * s, 12 + 9 * c, 12 + 6.4 * s, 1), STRAW[0]
        )
    i.put(i.ell(12, 11.8, 1.8, 1.3), STRAW, 0.7)


def leaf(i, x0, y0, x1, y1, w, ramp, l=0.6):
    dx, dy = x1 - x0, y1 - y0
    d = np.hypot(dx, dy)
    t = ((i.X - x0) * dx + (i.Y - y0) * dy) / d / d
    q = ((i.X - x0) * dy - (i.Y - y0) * dx) / d
    m = (t > 0) & (t < 1) & (abs(q) < w * np.sin(np.pi * np.clip(t, 0, 1) ** 0.8))
    i.put(m, ramp, l + 0.16 * np.sign(q))
    i.put(m & (abs(q) < 0.4), ramp, l + 0.35)


@icon
def vegetables(i):
    [
        leaf(i, 15.6, 11, x, y, 1.9, GREEN, l)
        for x, y, l in ((12.6, 1.4, 0.5), (21.6, 3.4, 0.35), (17.4, 1, 0.62))
    ]
    m = i.ell(15.6, 14.6, 6.2, 5.8) | i.poly((12, 18.6), (19, 18.6), (15.8, 23))
    i.put(m, WALL, i.ball(15.6, 14.6, 6.4, 7) + 0.2)
    i.put(m & (i.Y < 12.6), GRAPE, 0.98 - 0.05 * (i.X - 10))
    [leaf(i, 5, 11.5, x, y, 1.2, GREEN, l) for x, y, l in ((1.6, 4, 0.6), (5, 2.4, 0.75), (8.6, 4.4, 0.5))]
    i.put(i.poly((2.2, 11), (8, 11), (6.2, 22.4), (5, 22.4)), ROOT, 0.95 - 0.1 * (i.X - 2.4))
    [i.put(i.line(4.6 + k * 0.4, 13 + 3 * k, 6.6 - k * 0.2, 13 + 3 * k, 0.7), ROOT[0]) for k in (0, 1, 2)]


def pod(i, x0, y0, x1, y1, w, l):
    leaf(i, x0, y0, x1, y1, w, GREEN, l)
    n = 4
    for k in range(n):
        t = (k + 1) / (n + 1)
        i.put(i.ell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w * 0.52), GREEN, 1)


@icon
def beans(i):
    pod(i, 2, 11, 15, 1.6, 3.2, 0.5)
    pod(i, 7, 14.6, 22.6, 6, 3.2, 0.42)
    i.put(i.ell(11.6, 17, 9.4, 5.2) & (i.Y > 16), CLAY, 0.8 - 0.045 * (i.X - 3))
    i.put(i.ell(11.6, 16.2, 9.4, 2.6), CLAY, 0.35)
    [
        i.put(i.ell(x, y, 1.55, 1.1), WALL, l)
        for x, y, l in (
            (5.4, 15.8, 0.8),
            (8.6, 15, 0.95),
            (12, 15.2, 0.85),
            (15.2, 15.2, 0.7),
            (17.8, 16, 0.6),
            (7.4, 17, 0.75),
            (10.6, 16.9, 0.98),
            (14, 17, 0.7),
        )
    ]
    i.put(i.rect(8.6, 21.4, 14.6, 22.6), CLAY, 0.3)


@icon
def pork(i):
    i.put(i.line(15, 8.4, 20.4, 3.4, 2.2), WALL, 0.8)
    i.put(i.ell(21, 4.4, 1.5) | i.ell(19.6, 2.6, 1.5), WALL, 0.95)
    m = i.ell(9.6, 14.4, 8, 7.4) | i.poly((9, 7.4), (15.6, 5.6), (18.2, 9.2), (16.4, 17))
    i.put(m, RED, i.ball(10, 13, 8.6) * 0.95)
    i.put(i.ell(8, 15.4, 5.4, 5), WALL, 0.82)
    i.put(i.ell(8, 15.4, 4.2, 3.8), RED, 0.98)
    i.put(i.ell(8.2, 15.4, 1.5), WALL, 0.95)


@icon
def fish(i):
    i.put(i.poly((16.6, 12), (22.8, 6.2), (21.2, 12), (22.8, 17.8)), STEEL, np.where(i.Y < 12, 0.6, 0.35))
    i.put(i.poly((8, 7.6), (12.4, 3.8), (15.6, 8.8)), STEEL, 0.45)
    i.put(i.poly((9.6, 15.6), (12, 19.2), (14.4, 15)), STEEL, 0.3)
    t = (i.X - 1.4) / 17.2
    h = 5.6 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.72) ** 0.8
    m = (t > 0) & (t < 1) & (abs(i.Y - 12) < h)
    i.put(m, STEEL, 0.86 - 0.075 * (i.Y - 7.5))
    i.put(m & (i.Y > 13.6), STEEL, 0.95 - 0.04 * (i.X - 4))
    i.put(m & (i.Y < 9.2), BLUE, 0.45)
    i.put(m & i.arc(5, 12, 2.6, 4.4, 0.9, -70, 70), STEEL[1])
    i.put(i.ell(4.6, 10.8, 1), LINE)
    [i.put(m & i.arc(x, 12, 1.6, 2.2, 0.6, -60, 60), STEEL[2]) for x in (10, 13)]


@icon
def clay(i):
    cube(i, 8, 11.2, 6.6, 4.2, CLAY, 0.9, 0.62, 0.3)
    cube(i, 16.4, 12.4, 6, 3.8, CLAY, 0.86, 0.6, 0.28)
    cube(i, 12.2, 3.4, 6.4, 4.4, CLAY, 0.99, 0.7, 0.36)
    i.put(i.line(9, 7.6, 12.6, 9.4, 0.8), CLAY, 0.6)


def log(i, x, y, l=7, r=3.1, k=0):  # the sawn end looks to the lower left
    dx, dy = 10.4, -5.2
    m = i.line(x, y, x + dx, y + dy, 2 * r)
    q = ((i.X - x) * dy - (i.Y - y) * dx) / np.hypot(dx, dy)
    i.put(m, WOOD, 0.36 + 0.1 * q)
    i.put(m & (abs(q - 0.8) < 0.4), WOOD, 0.2)
    i.put(m & (abs(q + r) < 0.4), WOOD[0])
    i.put(i.ell(x, y, r * 0.92, r), STRAW, 0.9)
    i.put(i.ell(x, y, r * 0.55, r * 0.6), STRAW, 0.62)
    i.put(i.ell(x, y, r * 0.22, r * 0.25), STRAW, 0.2)
    i.around(i.ell(x, y, r * 0.92, r), WOOD[0]) if i.s == 2 else 0


@icon
def wood(i):
    log(i, 10.8, 9.4)
    log(i, 4.6, 15.6)
    log(i, 11.2, 18.6)


@icon
def pottery(i):
    i.put(i.arc(7.4, 8.6, 3.2, 4, 1.5, 95, 285), RED, 0.6)
    i.put(i.arc(16.6, 8.6, 3.2, 4, 1.5, -105, 85), RED, 0.25)
    i.jar(
        12,
        1.8,
        22.2,
        [
            (0, 4),
            (0.07, 4.2),
            (0.1, 2.8),
            (0.24, 2.6),
            (0.4, 6.6),
            (0.55, 7.6),
            (0.74, 6),
            (0.9, 3),
            (0.93, 4),
            (1, 4.2),
        ],
        RED,
        (0.46, 0.6, WALL),
    )
    i.put(i.ell(12, 2.4, 3.1, 0.8), RED[0])
    for x in (6.5, 9.5, 12.5, 15.5):
        i.put(i.line(x, 13.8, x + 1.4, 11.8, 0.9), RED[1])


@icon
def wool(i):
    a = [(12, 8, 5.4), (6.6, 11.6, 4.8), (17.4, 11.6, 4.8), (9, 16.4, 5), (15.4, 16.4, 5), (12, 12.4, 5)]
    for x, y, r in a:
        m = i.ell(x, y, r, r * 0.94)
        i.put(m, WALL, np.clip(i.ball(x, y, r) + 0.26, 0.2, 1))
        i.put(m & i.arc(x, y, r * 0.5, r * 0.5, 0.9, 20, 200), WALL, 0.42)


@icon
def cloth(i):
    for y, r, l in ((15.4, GOLD, 0.55), (10.6, WALL, 0.85), (5.8, BLUE, 0.6)):
        i.put(i.poly((2, y), (12.6, y + 3), (12.6, y + 6.8), (2, y + 3.8)), r, l)
        i.put(i.poly((12.6, y + 3), (22, y), (22, y + 3.8), (12.6, y + 6.8)), r, l - 0.32)
        i.put(i.line(2, y + 4.1, 12.6, y + 7.1, 0.8), r[0])
        i.put(i.line(12.6, y + 7.1, 22, y + 4.1, 0.8), r[0])
    i.put(i.poly((2, 5.8), (11.4, 2.6), (22, 5.8), (12.6, 9)), BLUE, 0.98)
    i.put(i.poly((5, 4.8), (7.6, 3.9), (18.2, 7.1), (15.6, 8)), RED, 0.7)


@icon
def stone(i):
    a, b, c = cube(i, 12, 3.2, 10.4, 8, STONE, 0.96, 0.7, 0.34)
    i.put(i.poly((5, 12.4), (8.8, 14.3), (8.8, 17), (5, 15.1)), STONE, 0.4)
    i.put(i.poly((15.2, 14.3), (19, 12.4), (19, 15.1), (15.2, 17)), STONE, 0.1)
    i.put(i.line(2, 8.8, 12, 13.8, 0.8), STONE, 1)
    i.put(a & i.line(8, 7, 12.4, 8.8, 0.9), STONE, 0.7)
    i.put(a & i.line(13, 6, 16.4, 7.8, 0.9), STONE, 0.7)


def grapes(i, x, y, r=1.75):
    for dx, dy in ((-3, 0), (0, -0.3), (3, 0), (-1.6, 2.5), (1.6, 2.5), (0, 5)):
        i.put(i.ell(x + dx * r / 1.75, y + dy * r / 1.75, r), GRAPE, 0.45)
        i.put(i.ell(x + dx * r / 1.75 - 0.5, y + dy * r / 1.75 - 0.5, 0.75), GRAPE, 0.99)


@icon
def wine(i):
    i.put(i.arc(6.3, 7, 2.6, 3.6, 1.4, 100, 300), CLAY, 0.6)
    i.put(i.arc(12.7, 7, 2.6, 3.6, 1.4, -120, 80), CLAY, 0.3)
    i.jar(
        9.5,
        1.6,
        22.6,
        [
            (0, 2.4),
            (0.06, 2.6),
            (0.09, 1.7),
            (0.26, 1.7),
            (0.42, 5.2),
            (0.55, 5.6),
            (0.75, 4),
            (0.92, 1.5),
            (1, 1.1),
        ],
        CLAY,
    )
    i.put(i.rect(7.4, 1.4, 11.6, 2.8), RED, 0.4)
    leaf(i, 17, 14, 21.6, 9.6, 2.2, GREEN, 0.5)
    i.put(i.line(17, 14.4, 17, 11.4, 0.9), WOOD, 0.4)
    grapes(i, 17.2, 15.4)


@icon
def oil(i):
    i.put(i.arc(5.6, 8.4, 2.4, 2.6, 1.4, 100, 300), WALL, 0.55)
    i.put(i.arc(13.4, 8.4, 2.4, 2.6, 1.4, -120, 80), WALL, 0.25)
    i.jar(
        9.5,
        3,
        22.4,
        [(0, 2.8), (0.07, 3), (0.11, 2), (0.22, 2), (0.42, 6.6), (0.6, 7.6), (0.82, 6), (1, 3.4)],
        WALL[1:6],
    )
    i.put(i.ell(9.5, 3.8, 2.1, 0.7), GOLD, 0.3)
    i.put(i.line(12.6, 21.6, 22, 10.4, 0.9), WOOD, 0.4)
    [
        leaf(i, x, y, x1, y1, 1.3, SAGE, l)
        for x, y, x1, y1, l in (
            (15, 18.8, 13.6, 13.6, 0.5),
            (17.4, 16, 16.4, 10.6, 0.6),
            (20, 13, 19, 7.4, 0.7),
            (18, 15.4, 23, 15.6, 0.45),
            (15.4, 18.4, 20.8, 19.4, 0.4),
        )
    ]
    [i.put(i.ell(x, y, 1.5, 1.7), GREEN, l) for x, y, l in ((20.6, 17.4, 0.4), (16.4, 21, 0.4))]
    [i.put(i.ell(x - 0.5, y - 0.6, 0.55), GREEN, 0.95) for x, y in ((20.6, 17.4), (16.4, 21))]


# ---- signs
@icon
def coin(i):
    i.put(i.ell(12, 12, 10.4), GOLD, i.ball(12, 12, 10.4) * 0.95)
    i.put(i.ell(12, 12, 8.2), EARTH[0])
    i.put(i.ell(12.4, 12.4, 7.6), EARTH[1])  # bronze: the relief shines, the ground is dark
    i.put(i.line(12, 19, 12, 6, 1), GOLD, 0.75)
    for k in range(3):
        for t in (-1, 1):
            y = 15.4 - 3.2 * k
            i.put(i.line(12 + t * 1.2, y, 12 + t * 3.2, y - 2, 1.7), GOLD, 0.98 if t < 0 else 0.7)
    i.put(i.line(12, 6.6, 12, 5.4, 1.8), GOLD, 0.98)


@icon
def person(i):
    f = "M42 108L43 91C35 84 31 73 31 61C31 42 43 30 59 30C72 30 79 38 80 48C81 52 80 54 81 57L90 65C91 68 87 70 85 70C86 73 86 74 85 76C87 78 86 80 84 82C86 90 82 97 74 97C70 97 67 96 65 94C65 99 67 104 70 108Z"
    h = "M42 88C33 80 29 68 31 55C27 50 29 43 34 42C33 35 39 30 45 32C48 26 56 24 60 28C66 24 74 27 75 33C80 34 82 39 79 43C74 45 70 42 66 45C61 43 58 47 55 48C54 53 50 55 50 59C47 62 48 67 47 71C48 78 52 82 58 83C64 84 68 86 73 84C77 86 81 84 84 82C86 90 82 97 74 97C66 98 58 95 52 90C48 91 45 90 42 88Z"
    s, x, y = 0.232, -1.6, -4.2  # Avillius, in profile as in the council and on the coins
    i.put(i.path(f, s, x, y), SKIN, 0.98 - 0.035 * (i.Y - 3) - 0.03 * abs(i.X - 15))
    i.put(i.path(h, s, x, y), WOOD, 0.72 - 0.04 * (i.Y - 2))
    i.put(i.line(14.6, 9.3, 16.1, 9.1, 0.7), WOOD[0])
    i.put(i.ell(10.8, 10.2, 0.8, 1.2), SKIN, 0.3)
    i.put(
        i.poly((2.6, 22.6), (4, 18.8), (8.4, 16.8), (14.6, 18.2), (18.4, 20), (19.4, 22.6)),
        WALL,
        0.95 - 0.035 * (i.X - 3),
    )
    i.put(i.poly((8.4, 16.8), (11.4, 17.4), (8.2, 22.6), (4.8, 22.6)), RED, 0.62)


@icon
def hand(i):
    for x, y, l in ((6.6, 6.2, 0.8), (9.9, 3.2, 0.86), (13.2, 2.8, 0.76), (16.4, 4.8, 0.6)):
        m = i.line(x, y, x + (12 - x) * 0.12, 14, 2.9)
        i.put(m, SKIN, l)
        i.put(m & (i.X > x + 0.8), SKIN, l - 0.28)
    i.put(i.line(20.6, 11, 15.6, 17.6, 3), SKIN, 0.55)
    m = i.ell(11.6, 16.2, 6, 5.4) | i.rect(8, 16, 15.4, 22.6)
    i.put(m, SKIN, 0.98 - 0.05 * (i.X - 4))
    i.put(i.line(9, 15.2, 14, 17, 0.8), SKIN, 0.25)
    i.put(i.rect(7.4, 21, 16, 23), RED, 0.75 - 0.04 * (i.X - 6))


@icon
def bowl(i):
    i.put(i.ell(12, 11.4, 9.6, 4.6), GOLD, 0.35)
    [
        i.put(i.ell(x, y, 2.6, 1.9), STRAW, l)
        for x, y, l in (
            (6.6, 9.6, 0.7),
            (12, 7.8, 0.95),
            (16.8, 9.6, 0.6),
            (9.6, 10.6, 0.85),
            (14.4, 10.6, 0.75),
        )
    ]
    i.put(i.ell(12, 11.6, 10.4, 9.4) & (i.Y > 11.6), CLAY, 0.86 - 0.045 * (i.X - 2))
    i.put(i.rect(1.6, 11, 22.4, 13), CLAY, 1 - 0.04 * (i.X - 2))
    i.put(i.rect(8, 20, 16, 22.6), CLAY, 0.5 - 0.03 * (i.X - 8))
    i.put(i.ell(12, 12, 10, 8.6) & (abs(i.Y - 15.4) < 0.6), WALL, 0.7)


@icon
def month(i):
    m = i.ell(11.6, 12, 9.6) & ~i.ell(16, 10, 8.6)
    i.put(m, STONE, 0.98 - 0.045 * (i.Y - 3))
    i.put(m & (i.ell(5, 12.4, 1.3) | i.ell(8.6, 18.4, 1.4) | i.ell(5.4, 7.6, 0.8)), STONE, 0.62)


@icon
def warning(i):
    i.put(i.poly((1.6, 15.8), (6.6, 13.6), (8, 18), (5, 18.4)), CLAY, 0.7)
    i.put(i.arc(19, 16.6, 3, 2.8, 1.5, -100, 130), CLAY, 0.35)  # a burning lamp of clay
    m = i.ell(12.4, 17, 7.8, 4.4)
    i.put(m, CLAY, i.ball(12.4, 17, 7.8, 4.4) * 0.95)
    i.put(i.ell(12.6, 14.8, 4.4, 1.7), CLAY, 0.35)
    i.put(i.ell(12.6, 14.8, 1.3, 0.6), WOOD[0])
    i.put(i.rect(8.4, 20.6, 16.4, 22.4), CLAY, 0.4)
    i.put(i.ell(4.4, 11.4, 3, 3.9) | i.poly((1.8, 10.4), (5.4, 1.8), (7.2, 10.6)), RED, 0.75)
    i.put(i.ell(4.4, 12, 2, 2.9) | i.poly((2.7, 11), (5, 5), (6.2, 11)), FIRE[2])
    i.put(i.ell(4.4, 13, 1, 1.8), FIRE[3])


# ---- crops
def soil(i):
    i.put(i.ell(12, 21, 10, 2), EARTH, 0.8 - 0.05 * (i.X - 4))
    i.put(i.ell(12, 20.6, 8.6, 1), EARTH, 0.95)


@icon
def wheat(i):
    soil(i)
    [ear(i, 12 + (x - 12) * 0.3, 21, x, y, GOLD) for x, y in ((5, 6), (19, 6), (12, 3.4))]
    leaf(i, 11.6, 20, 5.6, 14.4, 1.2, GREEN, 0.7)
    leaf(i, 12.4, 20, 18.8, 15, 1.2, GREEN, 0.5)


@icon
def millet(i):
    soil(i)
    for s, x, y in ((-1, 8.6, 5.6), (1, 15.4, 5.6)):  # heavy heads that hang
        i.put(i.line(12 + (x - 12) * 0.3, 21, x, y, 1), GREEN, 0.55)
        i.put(i.line(x, y, x + s * 2.2, y - 1.4, 1), GREEN, 0.55)
        for k in range(6):
            t = k / 5
            i.put(
                i.ell(x + s * (2.4 + 2.6 * np.sin(t * 1.5)), y - 1 + t * 7.6, 1.7 - 0.5 * t, 1.35),
                STRAW,
                (0.95 if k % 2 else 0.55) - 0.12 * (s > 0),
            )
    i.put(i.line(12, 21, 12, 6, 1), GREEN, 0.7)
    [
        i.put(i.ell(12 + (0.5 if k % 2 else -0.5), 2.8 + k * 1.6, 1.7, 1.2), STRAW, 0.95 if k % 2 else 0.6)
        for k in range(4)
    ]
    leaf(i, 11.6, 20, 3.2, 14.8, 1.4, GREEN, 0.7)
    leaf(i, 12.4, 20, 20.8, 15.4, 1.4, GREEN, 0.5)


@icon
def barley(i):
    soil(i)
    [
        ear(i, 12 + (x - 12) * 0.3, 21, x, y, STRAW, 3, 1.25, 5)
        for x, y in ((5.6, 9.6), (18.4, 9.6), (12, 7.4))
    ]
    leaf(i, 11.6, 20, 5.4, 16, 1.1, SAGE, 0.7)
    leaf(i, 12.4, 20, 18.8, 16, 1.1, SAGE, 0.5)


@icon
def bean__plant(i):
    soil(i)
    i.put(i.line(12, 21, 12, 3, 1), GREEN, 0.4)
    [
        leaf(i, 12, y, x, y1, 2.2, GREEN, l)
        for y, x, y1, l in (
            (8, 5, 2.6, 0.65),
            (8, 19, 3, 0.5),
            (14, 3, 9.6, 0.6),
            (14, 21, 9.8, 0.42),
            (5, 12.6, 1, 0.7),
        )
    ]
    pod(i, 11.6, 12.4, 6.6, 20.6, 1.5, 0.75)
    pod(i, 12.4, 12.4, 17.6, 20.6, 1.5, 0.62)


@icon
def vegetable__plant(i):
    soil(i)
    [
        leaf(i, 12, 20.6, x, y, 3.2, GREEN, l)
        for x, y, l in ((1.4, 11.6, 0.5), (22.6, 11.6, 0.35), (5, 5.4, 0.6), (19, 5.4, 0.45))
    ]
    i.put(i.ell(12, 14.4, 6.6, 6), GREEN, i.ball(12, 14.4, 6.6, 6) * 0.6 + 0.4)
    [
        i.put(i.arc(12 + k * 2.4, 14.4, 3.4, 5.6, 0.8, a, b), GREEN, 0.98)
        for k, a, b in ((-1, 100, 260), (1, -80, 80))
    ]
    i.put(i.line(12, 19.6, 12, 10, 0.9), GREEN, 1)


ROWS = [
    ["streets", "homes", "water", "food", "work", "stores", "town", "gardens"],
    ["grain", "bread", "vegetables", "beans", "pork", "fish", "clay", "wood"],
    ["pottery", "wool", "cloth", "stone", "wine", "oil"],
    ["coin", "person", "hand", "bowl", "month", "warning"],
    ["wheat", "millet", "bean-plant", "vegetable-plant", "barley"],
]


def sheet(name, rows, scale):
    size = 24 * scale
    pixels = np.zeros((len(rows) * size, 8 * size, 4), np.uint8)
    where = {}
    for r, row in enumerate(rows):
        for c, key in enumerate(row):
            brush = I(scale)
            D[key](brush)
            x, y = c * size, r * size
            pixels[y : y + size, x : x + size] = brush.done()
            where[key] = [x, y]
    path = Path(__file__).with_name(name)
    Image.fromarray(pixels).save(path.with_suffix(".png"))
    path.with_suffix(".json").write_text(json.dumps(where, indent=1))


if __name__ == "__main__":
    sheet("icons-24", ROWS, 1)
    sheet("icons-48", ROWS, 2)

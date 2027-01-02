# Small pictures drawn from forms in a field of 24 x 24, at 24 or at 48 pixels. Each pixel takes one colour of the palette of the game. Light from the upper left.
import numpy as np

C = lambda *l: [tuple(x) for x in l]
CLAY = C(
    (92, 50, 41),
    (120, 69, 53),
    (146, 88, 67),
    (170, 110, 84),
    (190, 134, 104),
    (208, 159, 129),
    (226, 187, 158),
)
RED = C((74, 32, 32), (105, 46, 41), (135, 61, 51), (162, 82, 68), (186, 108, 90))
STONE = C(
    (85, 82, 76),
    (111, 107, 98),
    (137, 132, 122),
    (163, 157, 144),
    (188, 181, 165),
    (211, 204, 186),
    (230, 224, 207),
)
WALL = C(
    (127, 107, 87),
    (160, 138, 111),
    (189, 166, 135),
    (211, 191, 156),
    (220, 204, 172),
    (228, 212, 178),
    (241, 230, 203),
)
WOOD = C((64, 41, 30), (90, 60, 41), (116, 80, 55), (143, 103, 71), (170, 129, 88), (196, 157, 112))
STRAW = C((96, 71, 50), (122, 89, 52), (143, 112, 56), (174, 139, 73), (196, 157, 112), (210, 186, 143))
GOLD = C(
    (107, 74, 38), (143, 112, 56), (174, 139, 73), (201, 168, 95), (220, 192, 122)
)  # ochre: the straw and the bronze of the town, no gold that shines
ROOT = C((169, 143, 103), (191, 165, 122), (210, 186, 143), (228, 212, 178))
LAUREL = C((31, 47, 34), (45, 66, 41), (61, 85, 48), (78, 105, 56), (102, 115, 83), (127, 140, 103))
GREEN = C(
    (31, 47, 34),
    (45, 66, 41),
    (61, 85, 48),
    (76, 88, 64),
    (99, 127, 66),
    (123, 134, 80),
    (146, 154, 96),
    (162, 167, 109),
)
SAGE = C((76, 88, 64), (102, 115, 83), (127, 140, 103), (154, 165, 128), (184, 191, 155))
WATER = C(
    (39, 72, 90),
    (52, 96, 114),
    (68, 123, 139),
    (95, 151, 162),
    (132, 179, 182),
    (179, 211, 207),
    (224, 238, 234),
)
BLUE = C((47, 74, 99), (68, 106, 137), (106, 143, 168), (155, 182, 194))
SKIN = C((110, 67, 47), (143, 92, 64), (176, 122, 86), (204, 151, 111), (226, 181, 141))
STEEL = C((58, 64, 72), (82, 91, 102), (111, 121, 133), (143, 153, 162), (176, 184, 188), (224, 238, 234))
EARTH = C((74, 55, 40), (96, 71, 50), (120, 89, 63), (141, 109, 78))
GRAPE = C((53, 35, 57), (83, 55, 94), (134, 101, 144))
LINE = (42, 29, 23)
FIRE = C((135, 61, 51), (186, 92, 52), (214, 133, 66), (236, 208, 142))


class I:
    def __init__(self, s):
        self.s = s
        N = round(24 * s)
        self.N = N
        g = (np.arange(N) + 0.5) / s
        self.X, self.Y = np.meshgrid(g, g)
        self.a = np.zeros((N, N, 4), np.uint8)
        self.d = np.zeros((N, N, 3))

    # forms
    def ell(self, x, y, rx, ry=None):
        ry = ry or rx
        return ((self.X - x) / rx) ** 2 + ((self.Y - y) / ry) ** 2 <= 1

    def rect(self, x0, y0, x1, y1):
        return (self.X > x0) & (self.X < x1) & (self.Y > y0) & (self.Y < y1)

    def poly(self, *p):
        m = np.zeros_like(self.X, bool)
        n = len(p)
        for i in range(n):
            (x0, y0), (x1, y1) = p[i], p[(i + 1) % n]
            if y0 == y1:
                continue
            m ^= ((self.Y > min(y0, y1)) & (self.Y <= max(y0, y1))) & (
                self.X < x0 + (self.Y - y0) * (x1 - x0) / (y1 - y0)
            )
        return m

    def line(self, x0, y0, x1, y1, w=1.0):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((self.X - x0) * dx + (self.Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        return np.hypot(self.X - x0 - t * dx, self.Y - y0 - t * dy) <= w / 2

    def arc(self, x, y, rx, ry, w, a0, a1):  # degrees, 0 = right, 90 = down
        r = np.hypot((self.X - x) / rx, (self.Y - y) / ry)
        a = np.degrees(np.arctan2((self.Y - y) / ry, (self.X - x) / rx)) % 360
        w = w / (rx + ry)
        return (abs(r - 1) < w) & (((a - a0) % 360) <= (a1 - a0))

    # light
    def ball(self, x, y, rx, ry=None):
        ry = ry or rx
        u, v = (self.X - x) / rx, (self.Y - y) / ry
        return 0.62 - 0.38 * u - 0.42 * v - 0.12 * (u * u + v * v)

    def side(self, x, r):
        return 0.72 - 0.42 * (self.X - x) / r - 0.18 * ((self.X - x) / r) ** 2

    # paint
    def put(self, m, c, light=None):
        self.d[m] = np.array(c if isinstance(c, tuple) else c[0]) * 0.62
        if isinstance(c, tuple):
            self.a[m] = (*c, 255)
            return self
        if light is None:
            light = 0.6
        l = np.broadcast_to(light, self.X.shape)
        i = np.clip((l * len(c)).astype(int), 0, len(c) - 1)
        self.a[m] = np.concatenate([np.array(c, np.uint8)[i], np.full((*i.shape, 1), 255, np.uint8)], -1)[m]
        return self

    def edge(
        self, m, c
    ):  # one pixel inside a form, on its lower right side: separates it from its neighbour
        k = m & ~np.roll(m, -1, 0) | m & ~np.roll(m, -1, 1)
        self.a[k & m] = (*c, 255)

    def around(self, m, c=LINE):
        d = m.copy()
        for ax in (0, 1):
            for st in (1, -1):
                d |= np.roll(m, st, ax)
        self.a[d & ~m] = (*c, 255)

    def jar(self, x, y0, y1, prof, ramp, belt=None):  # prof: (part of the height, half width)
        t = (self.Y - y0) / (y1 - y0)
        r = np.interp(t, [p for p, _ in prof], [w for _, w in prof])
        m = (t >= 0) & (t <= 1) & (abs(self.X - x) <= r)
        self.put(m, ramp, 0.78 - 0.5 * (self.X - x) / np.maximum(r, 0.5) - 0.12 * t)
        if belt:
            self.put(
                m & (t > belt[0]) & (t < belt[1]), belt[2], 0.75 - 0.45 * (self.X - x) / np.maximum(r, 0.5)
            )
        return m

    def path(self, d, s, dx, dy):  # an outline from src/ui/faces.ts
        import re

        p = []
        t = re.findall(r"[MCLHZ]|-?[\d.]+", d)
        j = 0
        c = "M"
        while j < len(t):
            if t[j].isalpha():
                c = t[j]
                j += 1
            if c == "Z":
                continue
            if c == "C":
                q = [p[-1]] + [(float(t[j + 2 * k]), float(t[j + 2 * k + 1])) for k in range(3)]
                j += 6
                for u in np.linspace(0.1, 1, 10):
                    w = ((1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u**3)
                    p.append(tuple(sum(w[k] * q[k][n] for k in range(4)) for n in (0, 1)))
            else:
                p.append((float(t[j]), float(t[j + 1])))
                j += 2
        return self.poly(*[(x * s + dx, y * s + dy) for x, y in p])

    def done(
        self,
    ):  # The line lies only on the side of the shade, in the darkest tone of the thing itself. On the side of the light a pale thing gets a rim of its own middle tone.
        m = self.a[..., 3] > 0
        m[[0, -1]] = False
        m[:, [0, -1]] = False
        self.a[~m] = 0
        out = self.a.copy()
        old = self.a.copy()
        up = np.roll(m, 1, 0)
        left = np.roll(m, 1, 1)
        down = np.roll(m, -1, 0)
        right = np.roll(m, -1, 1)
        for ax, near in ((0, up), (1, left)):
            k = near & ~m
            out[k] = np.concatenate(
                [np.roll(self.d, 1, ax), np.full((self.N, self.N, 1), 255.0)], -1
            ).astype(np.uint8)[k]
        lum = old[..., :3] @ np.array([0.3, 0.59, 0.11])
        rim = m & (~up | ~left) & (lum > 168)
        out[rim, :3] = (old[rim, :3] * np.array([0.74, 0.70, 0.63])).astype(np.uint8)
        self.a = out
        return out

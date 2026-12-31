# Flat floors of one tile that join without a seam: three kinds of paving, gravel, and the water of basins.
# ground.py calls draw(). A pattern fits a whole number of times in a tile, so every tile can lie beside every other one.
# Names: square_p_n (p: 0 bricks laid as a fish bone, 1 opus signinum: crushed brick and lime with a few white stones,
# 2 slabs in two colours, 3 pale slabs with small red stones, for the middle of a large square; n: how it is worn),
# band_mask, bandcorner_k (a border inside the edge of a square, as the kerbs), innerband_mask, innerbandcorner_k (the same round
# its middle field), ring_p (round the middle piece of a square), gravelfloor_n, pool_n_a_b (four pictures of slow water, for two by two tiles), pooldry_n
import numpy as np
from reduce import COLOURS, RAMPS

ramp = lambda *names: np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for k in names for h in RAMPS[k].split()], np.uint8)
TILE, ROSE, PLASTER, STONE, EARTH, WATER, LEAVES, BANK = (ramp(k) for k in ('tile', 'rose', 'plaster', 'stone', 'earth', 'water', 'ochre', 'bank'))
WORN = 3


def tone(code):
    rgb = list(bytes.fromhex(code))
    assert rgb+[255] in COLOURS
    return np.array(rgb, np.uint8)


# Intermediate shades in the same 256 entries as the buildings.
CLAY, SUN, WET, GLINT = map(tone, ('b9845e', 'd3a179', '3f7283', '4d8493'))


def wave(u, v, parts, turn=0.):
    """A sum of slow waves that repeats at each border. parts: (times along u, along v, begin, how far it moves in one round)."""
    return sum(np.sin(2 * np.pi * (a * u + b * v + c + d * turn)) for a, b, c, d in parts) / len(parts)


def bricks(u, v, n):
    """Bricks of 1/4 by 1/8 tile. The colour of each one, and where the joints are."""
    k = 8; i, j = np.floor(u * k).astype(int), np.floor(v * k).astype(int); f, g = u * k - i, v * k - j
    def own(i, j): # two cells are one brick: beside each other, or below each other
        q = (i - j) % 4; lies = q < 2; return np.where(lies, (i - q) % k, i % k + 20), np.where(lies, j % k, (j - (3 - q)) % k)
    a, b = own(i, j); joint = np.zeros(u.shape, bool)
    for on, di, dj in ((f < .16, -1, 0), (g < .16, 0, -1)): c, d = own(i + di, j + dj); joint |= on & ((c != a) | (d != b))
    luck = np.random.default_rng(500 + n).random((40, 9)); return luck[a % 40, b % 9], joint


def draw(save, lay, U, V, IN):
    # A little more on the two far sides: where two blocks of the ground meet, no grass may show between two floors.
    IN = (U > -.03) & (V > -.03) & (U < 1) & (V < 1)
    slow = wave(U, V, ((1, 0, .1, 0), (0, 1, .4, 0), (1, 1, .7, 0)))
    for n in range(WORN):
        dice = np.random.default_rng(520 + n).random(IN.shape)
        brick, joint = bricks(U, V, n); rgb = np.array([BANK[2], TILE[5], BANK[3]])[np.digitize(brick, [.3, .68])]; rgb = lay(rgb, joint, BANK[1])
        # Grout breaks first at the ends. A few new bricks interrupt the worn path.
        end = ((8*U) % 1 < .29) & ((8*V) % 1 < .29)
        rgb = lay(rgb, joint & (dice < .39), tone('956c52'))
        rgb = lay(rgb, ~joint & end & (dice < .52), CLAY)
        rgb = lay(rgb, ~joint & (brick > .84) & (slow > .01), SUN)
        save(f'square_0_{n}', rgb, IN)
        # Mortar with crushed brick. The grains are soft, and the white stones stand far apart on the lines of a lozenge.
        grain = wave(U, V, ((3, 1, .2 * n, 0), (-2, 4, .5, 0), (5, -3, .3 * n, 0), (4, 5, .8, 0))) + (dice - .5) * .6
        rgb = np.array([BANK[2], PLASTER[3], BANK[2]])[np.digitize(grain, [-.05, .5])]; rgb = lay(rgb, dice > .985, TILE[4]); rgb = lay(rgb, dice < .02, PLASTER[4])
        if n: spot = np.hypot(U - .3 * n, V - .75 + .25 * n) + slow * .1; rgb = lay(rgb, (spot < .3) & (dice > .25), PLASTER[3]); rgb = lay(rgb, (spot < .17) & (dice > .7), EARTH[3])
        k = 3; along = np.minimum(np.abs((U + V + .5) % 1 - .5), np.abs((U - V + .5) % 1 - .5)) < .03; dot = along & (np.maximum(np.abs((U * 2 * k + .5) % 1 - .5), np.abs((V * 2 * k + .5) % 1 - .5)) < .2)
        rgb = lay(rgb, (grain < -.34) & (dice > .02), CLAY)
        rgb = lay(rgb, dot & ((spot > .24) if n else True), PLASTER[4]); save(f'square_1_{n}', rgb, IN)
        i, j = np.clip((U * 2).astype(int), 0, 1), np.clip((V * 2).astype(int), 0, 1); red = (i + j) % 2 == 1; x, y = (U * 2) % 1, (V * 2) % 1; own = np.random.default_rng(540 + n).random((2, 2))[i, j]
        rgb = np.where(red[..., None], np.array([BANK[2], TILE[5]])[(own > .4).astype(int)], np.array([PLASTER[4], PLASTER[4]])[(own > .4).astype(int)]); rgb = lay(rgb, dice > .96, PLASTER[3]); edge = np.minimum(x, y)
        # Bevelled paving. The chipped corner exposes the bedding below it.
        rgb = lay(rgb, (edge < .1) & ~red, PLASTER[5])
        rgb = lay(rgb, (edge < .09) & red, SUN)
        rgb = lay(rgb, (edge < .045) | ((x+y < .19) & (dice < .53)), PLASTER[2])
        rgb = lay(rgb, (slow < -.29) & (edge > .13) & red & (dice < .68), CLAY)
        save(f'square_2_{n}', rgb, IN)
        # One pale slab on each tile. Four of them meet at a small red stone.
        x, y = np.abs((U + .5) % 1 - .5), np.abs((V + .5) % 1 - .5); rgb = PLASTER[4] + np.zeros((40, 80, 1), np.uint8); rgb = lay(rgb, dice < .03 + .04 * n, EARTH[4]); rgb = lay(rgb, dice > .985 - .02 * (n == 1), PLASTER[5])
        rgb = lay(rgb, np.minimum(x, y) < .018, PLASTER[3])
        if n == 1: rgb = lay(rgb, (np.hypot(U - .66, V - .36) + slow * .12 < .2) & (dice > .45), EARTH[4]) # feet wore it
        if n == 2: rgb = lay(rgb, (np.abs(V - .2 - .5 * U + .05 * np.sin(U * 15)) < .016) & (U < .62), PLASTER[3]) # a crack
        rgb = lay(rgb, x + y < .2, PLASTER[3]); rgb = lay(rgb, x + y < .17, TILE[4])
        rgb = lay(rgb, (x+y < .13) & (x > y), tone('af7661'))
        rgb = lay(rgb, (x+y > .22) & (slow > .58) & (dice > .61), PLASTER[5])
        save(f'square_3_{n}', rgb, IN)
        rgb = np.array([EARTH[2], EARTH[3], EARTH[4], STONE[5]])[np.digitize(dice + slow * .06, [.14, .58, .9])]
        # A pair of shallow ruts, interrupted by loose stones.
        rut = np.abs(np.abs(U-.5)-.224+.018*slow)
        rgb = lay(rgb, (rut < .026) & (dice > .27), tone('bb9468'))
        save(f'gravelfloor_{n}', rgb, IN)
    far = np.hypot(U - .5, V - .5); round_ = (np.arctan2(V - .5, U - .5) / (2 * np.pi) * 24) % 1
    for p, (light, line) in enumerate(((PLASTER[5], ROSE[2]), (PLASTER[5], TILE[4]), (PLASTER[5], PLASTER[2]), (PLASTER[5], TILE[4]))): on = IN & (far < .47) & (far > .33); rgb = np.zeros((40, 80, 3), np.uint8) + light; rgb = lay(rgb, (round_ < .14) | (far > .455) | (far < .345), line); save(f'ring_{p}', rgb, on)
    E = [1 - U, 1 - V, U, V]
    # A red border between two white lines goes round a square, a little inside its kerb. A narrow one goes round its middle field.
    # The wide one never lies on a path of one tile: see TOO_NARROW in src/view/floors.ts. The middle field may be as narrow as that.
    for name, (out, into, line) in (('band', (.25, .47, .035)), ('innerband', (0, .13, .035))):
        def border(d, name):
            rgb = np.zeros((40, 80, 3), np.uint8) + TILE[4]; rgb = lay(rgb, (h > .8), ROSE[2])
            rgb = lay(rgb, (np.minimum((U*12)%1, (V*12)%1) < .12) & (h < .58), tone('a56c5a'))
            rgb = lay(rgb, (d < out + line) | (d > into - line), PLASTER[5]); save(name, rgb, IN & (d > out - .03 * (out == 0)) & (d < into))
        h = np.random.default_rng(560).random(IN.shape)
        for mask in range(1, 16) if name == 'innerband' else (1, 2, 3, 4, 6, 8, 9, 12): border(np.min([E[k] for k in range(4) if mask >> k & 1], 0), f'{name}_{mask}')
        for k in range(4): border(np.maximum(E[k], E[(k + 1) % 4]), f'{name}corner_{k}')
    for a in range(2): # slow water repeats after two tiles: short light lines that go apart and come together
        for b in range(2):
            u, v = (U + a) / 2, (V + b) / 2
            for n in range(4):
                line = wave(u, v, ((3, 3, 0, 1), (4, -1, .3, -1), (-1, 5, .6, 1), (2, 6, .2, 1)), n / 4); calm = wave(u, v, ((1, 0, .2, 0), (0, 1, .55, 0), (1, -1, .1, 1)), n / 4)
                rgb = np.zeros((40, 80, 3), np.uint8) + WATER[2]; rgb = lay(rgb, (np.abs(line) < .1) & (calm > -.2), WATER[3]); rgb = lay(rgb, (np.abs(line) < .035) & (calm > .3), WATER[4])
                # Cool water in the troughs. Both wave fields meet across the four tiles.
                rgb = lay(rgb, (line < -.38) & (calm < .18), WET)
                rgb = lay(rgb, (line > .21) & (line < .39), GLINT)
                rgb = lay(rgb, (np.abs(line) < .025) & (calm > .55), tone('94bebe'))
                save(f'pool_{n}_{a}_{b}', rgb, IN)
    for n in range(2): # an empty basin; in the second one there is still a puddle
        dice = np.random.default_rng(580 + n).random(IN.shape); rgb = np.array([PLASTER[2], PLASTER[3]])[(slow + (dice - .5) * .6 > -.2).astype(int)]; rgb = lay(rgb, dice > .985, LEAVES[2]); rgb = lay(rgb, dice < .01, LEAVES[1])
        # The last puddle hides the joints in the waterproof lining.
        seams = np.minimum((V*4)%1, (U*3+.5*np.floor(4*V))%1)
        rgb = lay(rgb, (seams < .081) & (dice > .16), tone('af9a7c'))
        if n: rgb = lay(rgb, np.hypot((U - .42) * 1.1, V - .56) + slow * .09 < .2, WATER[3])
        save(f'pooldry_{n}', rgb, IN)

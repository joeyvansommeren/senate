"""Shared roof tiles, gutters and weathered materials, plus the original street proofs."""
from math import cos, sin, tau
from mathutils import Vector

import kit
import plants
import detail_parts as parts

BUILDINGS = ('farmhouse', 'home2', 'kiln', 'food')


def prepare(m, name, variant):
    if name not in BUILDINGS:
        return
    prepare_tiles(m, variant)
    if name == 'home2':
        m.window = lambda *args, **kw: window(m, *args, **kw)


def materials(m):
    """Keep weathered surfaces separate from foliage and the ordinary figure materials."""
    from detail_trial import weather
    for key in m.p:
        if key in kit._m or key in ('hold', 'unseen', 'ghost'):
            continue
        tree = kit.mat(key).node_tree
        diffuse = next((node for node in tree.nodes if node.type == 'BSDF_DIFFUSE'), None)
        if diffuse:
            weather(tree, diffuse, key, kit.S[key][3], street=True)


def prepare_tiles(m, variant):
    m.variant = variant
    kit.S.update({
        'tileMended': ('#d69a72', '#c18863', 10, ''),
        'tileOld': ('#934e35', '#884b39', 12, ''),
        'tileLime': ('#d0b38b', '#a28b70', 8, ''),
        'shutter': ('#4b829f', '#3c6b8e', 6, ''),
        'jamb': ('#bb9263', '#946942', 6, ''),
        'wash': ('#dcc280', '#cda769', 4, ''),
        'newLime': ('#eadcb8', '#ddcdaa', 5, ''),
    })
    # Fired pans are darker in the trough than at the rolled cover.
    for key in ('under', 'tileA', 'tileB', 'tileC', 'tileD', 'mortarL'):
        light, dark, scale, kind = kit.S[key]
        def fired(rgb):
            return '#' + bytes(round(x * .89) for x in bytes.fromhex(rgb[1:])).hex()
        kit.S['tilePan_' + key] = fired(light), fired(dark), scale, kind
    m.slope = lambda *args: slope(m, *args)
    m.ridge = lambda a, b: ridge(m, a, b)
    kit.S['homeLime'] = kit.S['lime']


def slope(m, a, b, c, d, step=.09):
    """The kit lays out and clips the cover tiles. Fit a separate pan under each
    curved cover. Keeping the kit's random stream also keeps later props in place."""
    e = (Vector(b) - Vector(a)).normalized()
    normal = e.cross(Vector(d) - Vector(a)).normalized()
    up = normal.cross(e)
    width = (Vector(b) - Vector(a)).length
    cols = max(1, round(width / step))
    pitch = width / cols
    start = Vector(a)
    if width > .7:
        # Clay channel, a dark opening and a sunlit lip below the last course.
        opening, lip = getattr(m, 'gutter', ('woodD', 'woodL'))
        for offset, height, radius, colour in ((0, -.024, .031, opening), (.025, -.007, .016, lip)):
            # The low shop canopy nearly meets the eaves. Recess that
            # length of gutter so its lip clears the entrance columns.
            inset = .043 if getattr(m, 'home_detail', '') == 'home3' and start.z < .43 and e.x > .99 else 0
            move = up * (inset-offset) + normal * height
            m.rod(start + move, Vector(b) + move, radius, None, colour, 7)

    class Roof:
        r, tiles = m.r, m.tiles
        def add(self, vs, faces, material):
            if len(vs) == 4:
                m.add(vs, faces, material)
                return
            foot = (Vector(vs[0]) + Vector(vs[3])) * .5
            top = (Vector(vs[4]) + Vector(vs[7])) * .5
            depth = (top - foot).length
            if depth < .014:
                return
            i = round((foot - start).dot(e) / pitch - .5)
            j = round((foot - start).dot(up) / .13)
            # Broad runs of the same firing let the stepped lower edges
            # describe the courses. Keep the kit's random draws for props.
            patch = (i // 4 + 3*j + m.variant) % 9
            base = m.tiles[0]
            cover = m.tiles[2] if cols >= 10 and patch == 1 else base
            repaired = cols >= 12 and i in (cols//3, cols//3+1) and j == 1
            clay = 'tileMended' if repaired else 'tilePan_' + cover
            edge = foot - up*(.009 if repaired else 0)
            half = pitch*.5
            lo, hi = edge + normal*.019, top + normal*.003
            # One continuous shadow below the rolled row, with the
            # exposed edge of the next row above it.
            m.add([lo-e*half, lo+e*half, hi+e*half, hi-e*half], [(0,1,2,3)], clay)
            m.add([lo-e*half, lo+e*half, lo+e*half-normal*.019, lo-e*half-normal*.019],
                  [(0,3,2,1)], 'under')
            pts = []
            for line, r in ((lo,.021), (hi,.018)):
                for dx, dz in ((-1,0), (-.53,.84), (.36,.89), (1,0)):
                    pts.append(line + e*(half + dx*r) + normal*(dz*r))
            m.add(pts, faces, 'tileC' if repaired else cover)

    kit.Model.slope(Roof(), a, b, c, d, step)


def ridge(m, a, b):
    a, b = Vector(a), Vector(b)
    count = max(1, round((b - a).length / .15))
    m.rod(a, b, .048, None, 'under', 9)
    a, b = a+Vector((0,0,.026)), b+Vector((0,0,.026))
    for i in range(count):
        m.rod(a.lerp(b, i / count), a.lerp(b, (i + .9) / count),
              .05, .044, 'tileC', 9)


def window(m, rect, side, u, z, w=.13, h=.17, shut=None, sill='trim'):
    """One quiet recess, an oak frame and two broad shutters. Avoid bright pinstripes."""
    if z < .4 or not shut:
        kit.Model.window(m, rect, side, u, z, w, h, shut, sill)
        return
    paint = {'blue': 'shutter', 'white': 'sack'}.get(shut, shut)
    span = .079
    m.on(rect, side, u - span - .017, u + span + .017, z, z+h, 0, .016, 'jamb')
    m.on(rect, side, u - span, u + span, z + .014, z + h - .015, .016, .018, 'hole')
    m.on(rect, side, u - .114, u + .114, z - .023, z + .007, .01, .052, 'woodL')
    for sign in (-1, 1):
        m.on(rect, side, u + sign * .092, u + sign * .15, z, z + h, .012, .036, paint)
    # A thin timber lintel joins the pair without striping the shutters.
    m.on(rect, side, u-.111, u+.111, z+h-.008, z+h+.013, .018, .039, 'woodL')
    # One room keeps the heat out. A panel sits half across the opening.
    if side == 'f' and abs(u - (.62 if m.variant == 1 else .98)) < .01:
        m.on(rect, side, u, u + .092, z + .008, z + h, .018, .035, paint)


def rope(m, x, y, z, side=False):
    for j in range(2):
        def loop(i):
            t = i * tau / 13
            d = (.067 - j * .019) * cos(t)
            return (x + .011 * j, y + d, z + .083 * sin(t)) if side else (x + d, y, z + .084 * sin(t))
        for i in range(13):
            m.rod(loop(i), loop(i+1), .011, None, 'rope', 5)
    m.rod((x, y, z+.073), (x, y, z+.12), .016, None, 'iron', 6)


def broom(m, x, y, z=.021):
    m.rod((x, y, z+.064), (x+.067, y+.052, z+.42), .013, None, 'woodL', 6)
    for j in range(-3, 4):
        m.rod((x+j*.014, y, z), (x+.014+j*.005, y+.012, z+.122), .014, .009,
              'straw' if j % 2 else 'reedD', 5)
    m.cyl(x+.012, y+.012, z+.091, z+.11, .034, None, 'wine', 8)


def lamp(m, x, y, top):
    m.rod((x, y, top), (x, y, top-.096), .008, None, 'iron', 5)
    m.turn(x, y, top-.188, [(.018, 0), (.06, .041), (.047, .064), (.025, .098)], 'bronze', 8)
    m.cyl(x, y, top-.15, top-.115, .063, .05, 'wheatL', 8)


def tub(m, x, y, z, size=.1):
    m.turn(x, y, z, [(size*.83, 0), (size, .19), (size*.84, .19), (size*.78, .16)], 'woodL', 11)
    for h in (.04, .142):
        m.cyl(x, y, z+h, z+h+.019, size * (.9+h), None, 'iron', 11)
    m.cyl(x, y, z+.151, z+.166, size*.8, None, 'water', 10)


def farm(m, stage=1):
    parts.farmhouse(m, stage)
    # The end of the threshing rake is tied high on the porch beam.
    m.rod((-1.198,-.182,.458), (-.868,-.182,.458), .014, None, 'woodL', 6)
    for x in (-1.145,-.909):
        m.rod((x,-.184,.424), (x,-.184,.489), .012, None, 'rope', 6)
    # The ladder reaches the loft from the gable, clear of the two garden tools.
    for y in (.882, 1.068):
        m.rod((.441, y, .023), (.244, y, .758), .016, None, 'wood', 6)
    for i in range(7):
        x = .429 - i * .026
        m.rod((x, .86, .085+i*.099), (x, 1.086, .085+i*.099), .013, None, 'cut', 6)
    # The oven mouth faces the stack of wood. Smoke gathers only around its lip.
    m.logs(.521, .385, .91, 4, 3, .035, z=.017)
    m.cyl(.66, .951, .574, .606, .067, .071, 'soot', 9)
    m.cyl(.66, .951, .642, .649, .062, None, 'soot', 9)
    m.cyl(.66, .951, .649, .652, .047, None, 'hole', 9)
    broom(m, -.272, .128)
    lamp(m, -.51, -.108, .482)
    rope(m, -.086, .21, .238)
    # A patched panel below the loft and a crock for water by the far fence.
    m.box(.222, .358, .252, .225, .54, .394, 'newLime')
    m.box(.222, .416, .209, .225, .562, .297, 'newLime')
    tub(m, 1.196, .736, .02, .129)
    # Keep the whole threshing floor free for the feeding and honing scenes.
    m.rod((-1.325, -1.368, .202), (-.985, -1.368, .223), .022, None, 'cut', 6)
    m.rod((-1.17, -1.39, .037), (-1.005, -1.39, .197), .013, None, 'woodL', 5)


def home(m, floors=2, settled=False):
    v = m.variant
    if v == 1:
        m.p['homeLime'] = m.p.pop('lime')
    # Short rafters belong at the wall piers, away from the shutter tops.
    for x in (-.768, -.423, -.05, .308, .704):
        m.box(x, -.851, floors*kit.F-.062, x+.056, -.754, floors*kit.F-.021, 'wood')
    if floors > 1:
        a = -.38 if v == 1 else -.70
        for x in (a+.04, a+.33, a+.72, a+1.04):
            if abs(x) < .145:
                continue
            m.rod((x, -.777, .261), (x, -.922, .387), .019, None, 'wood', 6)
            m.box(x-.02, -.946, .372, x+.02, -.924, .401, 'cut')
        # Two square end posts give the rail a clear beginning and end.
        for x in (a+.023, a+1.054):
            m.box(x-.015, -.948, .402, x+.015, -.914, .557, 'wood')
            m.box(x-.02, -.952, .557, x+.02, -.91, .582, 'cut')
        # A folded cloth on the rail, below the window. Keep the awning tint layer clear.
        x = a+.49
        m.box(x, -.956, .436, x+.19, -.936, .548, ('wine', 'blue', 'green')[v])
        m.box(x, -.96, .452, x+.19, -.956, .471, 'linen')
    # Pot plants stay on the side. The front threshold remains clear for door events.
    m.box(.8, -.46, .104, .94, -.075, .14, 'stone2')
    for i,y in enumerate((-.4, -.272, -.147)):
        m.jar(.869, y, .14, .72, ('samian', 'clay', 'rose')[i])
        m.leaves(.869, y, .266, .068, plants.LEAF, .72, 32, .03)
        if i == v:
            m.ball(.9, y, .32, .031, 'flower', .84, 6)
    parts.verge(m, .868, -.65)
    parts.verge(m, .859, .16)
    parts.mat(m, -.115, -.939, .23, .102)
    hook = .19 if v != 1 else -.194
    m.rod((hook,-.76,.389),(hook,-.896,.389),.013,None,'iron',6)
    lamp(m, hook, -.891, .389)
    # A rain spout runs down the rear corner to the little garden.
    end = floors*kit.F-.049
    m.cyl(.828, .237, .184, end, .021, None, 'bronze', 7)
    for z in (.275, *(k*kit.F-.075 for k in range(2, floors+1))):
        m.cyl(.828, .237, z, z+.02, .03, None, 'iron', 7)
    m.box(.803, -.745, .203, .808, -.609, .36, ('wash', 'newLime', 'cream')[v])
    m.box(.803, -.68, .333, .807, -.555, .393, ('wash', 'newLime', 'cream')[v])
    # Leave the space at x = ±.36, y = -.88 for every seasonal street sign.
    if settled:
        # The house now has a planted court. Leave its statue and path open.
        if floors > 1:
            m.rod((-.793,-.254,.319),(-.854,-.254,.319),.012,None,'iron',5)
            rope(m, -.835, -.254, .225, True)
        m.plates(.879, .407, .018, 4, .94, 'samian')
        m.jar(.878, .625, .012, .94, 'blue')
    elif v == 0:
        # The baker keeps water under the spout and a broom beside the shop.
        tub(m, .86, .354, .016, .095)
        broom(m, .696, -.827)
        m.jar(.864, .606, 0, .86, 'samian')
    elif v == 1:
        knot = .423 if floors > 1 else .185
        m.rod((.795,-.027,knot+.09),(.856,-.027,knot+.09),.012,None,'iron',5)
        rope(m, .839, -.027, knot, True)
        m.logs(-.84, -.908, -.62, 2, 2, .037, z=.02)
        m.basket(.881, .522, .018, 1.12, 'wheat')
    else:
        # A low bench with a worn strip, and a water jug on the seat.
        for y in (.324, .677):
            m.box(.822, y, 0, .967, y+.039, .107, 'woodD')
        m.box(.813, .292, .107, .972, .738, .142, 'wood')
        m.box(.901, .347, .142, .974, .554, .147, 'cut')
        m.jar(.887, .662, .143, .94, 'samian')
        m.basket(.694, -.866, .012, 1.19, 'leafC')


def kiln(m):
    parts.kiln(m)
    # A cracked rim with a missing section among the small sherds.
    for i in range(8):
        def rim(j):
            t = j*tau/11
            return (-.622+.08*cos(t), -.413+.065*sin(t), .042+.016*cos(t))
        m.rod(rim(i), rim(i+1), .019, None, 'samian', 6)
    # Fire tools hang on the outside of the wall, away from the potter.
    m.box(.973, .024, .207, .994, .58, .251, 'wood')
    for j,y in enumerate((.11, .234, .424)):
        m.rod((.986,y,.241), (1.01,y,.036), .012, None, 'woodL', 6)
        if j==0:
            m.box(1.005, y-.037, .03, 1.029, y+.037, .102, 'iron')
        else:
            m.rod((1.006, y-.032, .075), (1.006, y+.032, .075), .014, None, 'iron', 6)
    # A thin piece of new daub follows the dome. Iron ties bridge the old split.
    def patch(a, t, lift=.003):
        d = (.4365 + lift) * cos(t)
        return (-.43 + d*cos(a), .42 + d*sin(a), .2475 + (.415 + lift)*sin(t))
    for j, width in enumerate((.11, .16, .15, .12, .09)):
        t, a = .395 + .071*j, -.87 + j*.018
        m.add([patch(a-width,t), patch(a+width,t), patch(a+width,t+.072),
               patch(a-width,t+.072)], [(0,1,2,3)], 'mud')
    for t in (.441, .635):
        m.rod(patch(-.938,t,.011), patch(-.741,t,.011), .009, None, 'iron', 6)
    # A wedge and the chisel left beside the unworked clay.
    m.rod((-.235,-.861,.084), (-.201,-.763,.093), .012, None, 'iron', 6)
    m.rod((-.201,-.763,.093), (-.162,-.681,.074), .018, None, 'woodL', 6)
    # Broken kiln furniture under the work rack.
    for i in range(3):
        m.box(.396+i*.072, -.038, .016, .455+i*.072, .077, .081-i*.011, ('brick','soot','brickD')[i])
    for i in range(4):
        m.box(-.934+i*.103, -.977, .218, -.84+i*.103, -.903, .245,
              'tileC' if i == 2 else 'tileB')
    m.rod((.53, -.518, .195), (.615, -.435, .34), .012, None, 'woodL', 5)
    m.dome(.616, -.435, .33, .033, 'cut', .6, 6)
    m.logs(.056, .247, .374, 3, 2, .032, z=.016)
    rope(m, .984, .717, .173, True)


def food(m):
    # The counter belongs to the wine jars and beer tap. Keep their whole footprint.
    from town import shop_canopy
    lip, _, high = shop_canopy(True)
    m.box(-.445,lip-.007,high-.037,.447,lip,high-.017,'wine')
    for y in (.057, .239):
        m.box(.445, y-.033, .187, .464, y+.033, .328, 'green')
    m.box(.444, .037, .174, .485, .308, .202, 'woodL')
    m.cyl(.26, .16, .829, .837, .07, None, 'soot', 9)
    m.cyl(.26, .16, .837, .841, .048, None, 'hole', 9)
    for y in (.113, .157, .205):
        m.box(.32, y, .738, .324, y+.024, .794, 'soot')
    # A painted loaf and scoring cuts on the end wall, below the gable.
    # A bracket at either end holds the painted board off the plaster.
    for y in (.017, .253):
        m.box(.44, y-.014, .339, .483, y+.014, .389, 'cut')
    m.box(.442, -.012, .364, .455, .278, .52, 'wine')
    m.rod((.456,.127,.44), (.47,.127,.44), .078, None, 'linen', 10)
    for j in range(2):
        m.rod((.474,.078+j*.051,.415), (.474,.121+j*.051,.468), .009, None, 'bread', 5)
    m.box(.454, -.018, .515, .467, .283, .538, 'woodL')
    # A wall hook, drying onions, a small stool and an open grain measure.
    m.rod((.45,.363,.395), (.512,.363,.395), .011, None, 'iron', 6)
    m.rod((.486,.363,.39), (.486,.363,.18), .008, None, 'rope', 5)
    for j in range(5):
        m.ball(.486, .363 + .018*(-1)**j, .218+j*.029, .028, 'ochre' if j % 2 else 'bread', 1.15, 6)
    for y in (.045, .15):
        m.box(.419, y, .016, .504, y+.026, .089, 'woodD')
    m.box(.417, .029, .089, .514, .189, .119, 'woodL')
    m.turn(.465, .101, .12, [(.036, 0), (.048, .068), (.037, .068)], 'clay', 9)
    m.dome(.465,.101,.181,.036,'wheatL',.52,7)
    parts.verge(m, .441, .365, .081)
    m.basket(.433, -.087, .016, 1.04, 'leafC')
    for i in range(3):
        m.ball(.457, -.112+i*.031, .142, .028, ('leafA','flower','leafC')[i], 1, 7)
    for x in (-.358, -.061, .223, .395):
        m.box(x, -.268, .425, x+.044, -.186, .473, 'wood')


def add(m, name):
    m.at()
    m.r.seed(331)
    if name in BUILDINGS:
        {'farmhouse': farm, 'home2': home, 'kiln': kiln, 'food': food}[name](m)
        m.at()
    else:
        parts.add(m, name)

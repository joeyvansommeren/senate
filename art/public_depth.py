"""Roman cover tiles, shaded reveals and contact light for public models.

Every operation is in model space. The same calls build the visible roof,
its shadow, the cutouts for other layers and the surface that takes snow.
"""
from mathutils import Vector

import kit
import roman_roof as roof


# The tile prefix also identifies the parts that take snow. The bronze
# stays grey-green, with the same warm fired edge as the clay roofs.
kit.S.update({
    'tileRussetPan': ('#934939', '#72362c', 10, ''),
    'tileRussetRoll': ('#cf7752', '#b25a3d', 12, ''),
    'tileApricotPan': ('#b46845', '#8d4a36', 10, ''),
    'tileApricotRoll': ('#db9363', '#c57a53', 12, ''),
    'tileOxidePan': ('#526761', '#394944', 9, ''),
    'tileOxideRoll': ('#a0af95', '#778e81', 10, ''),
    'tileSunCap': ('#df9964', '#bc6546', 13, ''),
    'eaveShade': ('#503336', '#312632', 8, ''),
    'recess': ('#342c33', '#201f29', 5, ''),
})


def prepare(m, name):
    def slope(a, b, c, d, step=.09):
        # Both halves of a watch post include the lookout. In the lower
        # picture it only casts a shadow. Use height, not the layer name.
        bronze = name == 'shrinefine' or (name.startswith('watchfine') and a[2] > 2)
        pale = name in ('wellfine', 'fountainfine', 'walk', 'largeBaths', 'largeBaths_burns',
                        'bathdry', 'bathfire', 'bathers', 'aqspring')
        family = 'Oxide' if bronze else 'Apricot' if pale else 'Russet'
        cover(m, a, b, c, d, step, family)

    m.slope = slope
    m.ridge = lambda a, b: roof.ridge(m, a, b, 'tileSunCap', 'tileRussetPan', lapped=True)
    m.civic_depth = name
    if name.startswith('watch') or name in ('thwall', 'baths', 'baths_burns', 'thshade'):
        def window(rect, side, u, z, w=.13, h=.17, shut=None, sill='trim'):
            kit.Model.window(m, rect, side, u, z, w, h, shut, sill)
            reveal(m, rect, side, u, z, w, h, sill, .008)

        def door(rect, side, u, w=.2, h=.33, paint='wood', frame='trim'):
            kit.Model.door(m, rect, side, u, w, h, paint, frame)
            reveal(m, rect, side, u, 0, w, h, frame, .033)

        m.window, m.door = window, door


def reveal(m, wall, side, u, z, w, h, frame, face):
    """Keep the original opening between stone jambs under a projecting lintel."""
    left, right, head = u-w/2, u+w/2, z+h
    for edge in (left-.022, right):
        m.on(wall, side, edge, edge+.022, z, head, .002, face+.03, frame)
    m.on(wall, side, left, right, head-.029, head, face, face+.018, 'recess')
    m.on(wall, side, left-.04, right+.04, head, head+.03, .003, face+.057, frame)


def cover(m, a, b, c, d, step, family):
    """Fit tapered imbrices to flat pans. Keep the existing mitres and seams."""
    a, b, c, d = map(Vector, (a, b, c, d))
    along = (b-a).normalized()
    normal = along.cross(d-a).normalized()
    if normal.z < 0:
        normal.negate()
    up = normal.cross(along)
    if up.dot(d-a) < 0:
        up.negate()
    width = (b-a).length
    columns = max(1, round(width/step))
    pitch = width/columns
    pan, roll = 'tile'+family+'Pan', 'tile'+family+'Roll'
    short = width < .42
    depth = .035 if short else .052
    corners = [a, b, c] if (c-d).length < .0001 else [a, b, c, d]
    m.add(corners, [tuple(range(len(corners)))], pan)
    drop = roof.eave(m, a, b, c, d, depth, 'eaveShade', 'woodL', .011, open_hips=True)
    if not short:
        roof.gables(m, a, b, c, d, along, 'tileSunCap', close=(drop, 'eaveShade'))
    arch = roof.arch(along, normal, .021, .034, pitch)

    class Course:
        # The kit clips each run at both hips and consumes the original
        # random choices. No plant, tool or worker after the roof moves.
        r, tiles = m.r, m.tiles

        def add(self, vs, faces, material):
            if len(vs) != 8:
                return
            foot = (Vector(vs[0])+Vector(vs[3]))*.5
            top = (Vector(vs[4])+Vector(vs[7]))*.5
            if (top-foot).length < .012:
                return
            row = (foot-a).dot(up)
            column = round((foot-a).dot(along)/pitch-.5)
            eave = abs(row) < .001
            # Keep the older roofs' pair of replacement tiles on the second course.
            mended = (columns >= 12 and columns//3 <= column <= columns//3+1
                      and abs(row-.13) < .001 and family != 'Oxide')
            roof.roll(m, foot-up*.009, top, arch, 'tileMended' if mended else roll,
                      'tileSunCap' if eave else pan)
            if eave and not short and column%2 == 0:
                m.rod(foot+drop, foot+up*.085+drop, .016, m='woodD', n=5)

    kit.Model.slope(Course(), a, b, c, d, step)

"""Roof profiles for the trades, in the local frame of each workshop.

Keep the kit's wall, ridge and eave coordinates. Fires, snow and the moving
pieces all use those coordinates. A hip shortens the outer rows of rolls.
"""
from math import ceil
from mathutils import Vector

import kit
import roman_roof as roof

# Names beginning with tile also tell the snow pass where the roof is.
kit.S.update({
    'tileBurnt': ('#89493c', '#713c34', 12, ''),
    'tileRust': ('#b76d4b', '#a35440', 12, ''),
    'tileSun': ('#cd7953', '#b95e42', 12, ''),
    'tileBlush': ('#dda574', '#c38054', 12, ''),
    'tileHoney': ('#d4ac63', '#b5924d', 18, ''),
    'tileRush': ('#b18b49', '#886637', 18, ''),
    'tileHeartwood': ('#a38965', '#856b50', 15, ''),
    'workEave': ('#513936', '#302634', 12, ''),
    'workReveal': ('#302b38', '#191b27', 8, ''),
})
# Flat pan, rounded cover, ridge cap.
FIRED = {
    'weathered': ('tileBurnt', 'tileRust', 'tileA'),
    'brick': ('tileOld', 'tileSun', 'tileC'),
    'pale': ('tileRust', 'tileBlush', 'tileSun'),
    'rush': ('tileRush', 'tileHoney', 'cane'),
    'split': ('shingleD', 'tileHeartwood', 'woodL'),
}


def finish_for(name, stage, variant):
    if name == 'family':
        return ('rush', 'weathered', 'brick', 'pale')[stage-1]
    if name == 'food':
        return 'pale' if variant else 'brick'
    if name in ('goods', 'pighut', 'fold', 'landing', 'goldyard'):
        return 'rush'
    if name in ('forester', 'hewyard', 'yard'):
        return 'split'
    if name in ('granary', 'oilpress', 'bakery'):
        return 'pale'
    if name in ('store', 'store_hall', 'weaver', 'winepress'):
        return 'weathered'
    return 'brick'


def ridge(m, a, b, finish):
    _, cover, cap = FIRED[finish]
    roof.ridge(m, a, b, cap, 'rope' if finish == 'rush' else cover, .009)


def slope(m, a, b, c, d, finish):
    """Deep fascia, a dark groove and a tapered lip that catches the sun."""
    a, b, c, d = map(Vector, (a, b, c, d))
    run = b-a
    along = run.normalized()
    left = (d-a).dot(along)
    right = (b-c).dot(along)
    rise = d-a-along*left
    normal = along.cross(rise).normalized()
    if normal.z < 0:
        normal.negate()
    pan, roll, cap = FIRED[finish]
    drop = roof.eave(m, a, b, c, d, .052, 'workEave', 'wood', .012, pan=pan)
    cols = max(3, round(run.length / (.135 if finish == 'split' else .115)))
    pitch = run / cols
    arch = roof.arch(pitch, normal, .024, .04)
    rows = max(1, round(rise.length / .19))
    for i in range(cols):
        foot = a + pitch*(i+.5)
        # Stop just inside the sloping hip, under its cover tile.
        fraction = min(1, (i+.23)*pitch.length/left if left > .001 else 1,
                       (cols-i-.77)*pitch.length/right if right > .001 else 1)
        if i % 2 == 0:
            m.rod(foot+drop, foot+drop+rise*min(.21, fraction), .018, m='wood', n=5)
        if finish == 'rush':
            # Straw is tied in sheaves, with split hazel over the thatch.
            for j in range(4):
                t = j*.25 - .014*((i*7+j*3)%4)
                start = foot + rise*t
                end = foot + rise*min(1, t+.34)
                m.rod(start, end, .057, .036, roll if (i*3+j)%5 else 'tileRush', 8)
            if i%3 == 1:
                m.rod(foot+normal*.058, foot+rise+normal*.043, .014, m='cane', n=6)
            continue
        for j in range(ceil(rows*fraction)):
            start = foot + rise*(j/rows) - rise.normalized()*.012
            end = foot + rise*min((j+1)/rows, fraction)
            if finish == 'split':
                half = pitch*.463
                lip = start + normal*(.032 if (i+j)%3 else .04)
                m.add([lip-half, lip+half, end+half+normal*.006, end-half+normal*.006,
                       start-half, start+half], [(0,1,2,3),(0,4,5,1)],
                      'shingle' if (i*3+j)%7 < 2 else roll)
                continue
            # A few replacements break up the long runs without disturbing
            # the shared seed of the figures, stock and fire cutouts.
            colour = roll
            if (i*11+j*7+i*j)%17 in (1, 4, 8):
                colour = 'tileMended' if finish == 'pale' else 'tileA'
            roof.roll(m, start, end, arch, colour, pan if j else cap, .79)
    roof.gables(m, a, b, c, d, along, cap)


def thatch(m, x0, y0, x1, y1, z, rise, along='x', wall='daub', o=.09,
           mats=('reed','reedD'), layers=5):
    """Retain the ragged straw below a bound ridge and a line of dark rafters."""
    kit.Model.thatch(m, x0, y0, x1, y1, z, rise, along, wall, o, mats, layers)
    mid = (y0+y1)/2
    top = z+rise
    low = z-rise*o/(mid-y0)
    wood = mats[0] == 'shingle'
    ridge(m, (x0-o,mid,top+.023), (x1+o,mid,top+.023), 'split' if wood else 'rush')
    for y in (y0-o, y1+o):
        m.rod((x0-o,y,low-.014), (x1+o,y,low-.014), .025, m='workEave', n=7)
        count = ceil((x1-x0+2*o)/.18)
        for i in range(count):
            x = x0-o+(x1-x0+2*o)*(i+.5)/count
            m.rod((x,y,low+.017), (x,mid,top+.023), .014, .009,
                  'woodL' if wood else 'tileHoney', 6)


def prepare(m, name, stage, variant):
    finish = finish_for(name, stage, variant)

    def side(a, b, c, d, step=.09):
        # The farmhouse has a timber porch and a little kennel. The kiln
        # and the family's drying shed are covered with split boards.
        boards = ((name == 'farmhouse' and a[2] < .6) or
                  (name == 'family' and a[0] < -.45) or name == 'kiln')
        slope(m, a, b, c, d, 'split' if boards else finish)

    def door(rect, side, u, w=.2, h=.33, mtl='wood', frame='trim'):
        kit.Model.door(m, rect, side, u, w, h, mtl, frame)
        a, b = u-w/2, u+w/2
        if mtl in ('dark', 'hole'):
            m.on(rect, side, a, b, .03, h, .024, .034, 'workReveal')
        for x in (a-.017, b+.017):
            m.on(rect, side, x-.017, x+.017, .024, h, .019, .064, frame)
        m.on(rect, side, a-.046, b+.046, h, h+.036, 0, .076, 'woodL')
        m.on(rect, side, a, b, h-.026, h, .034, .057, 'workEave')
        m.on(rect, side, a-.033, b+.033, .027, .04, .025, .09, 'cream2')

    m.slope = side
    m.ridge = lambda a, b: ridge(m, a, b, finish)
    m.thatch = lambda *args, **kw: thatch(m, *args, **kw)
    m.door = door

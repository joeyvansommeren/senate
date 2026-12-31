"""Roof profiles for the trades, in the local frame of each workshop.

Keep the kit's wall, ridge and eave coordinates. Fires, snow and the moving
pieces all use those coordinates. A hip shortens the outer rows of rolls.
"""
from math import ceil
from mathutils import Vector

import kit
import roman_roof as roof
import roof_families as families

kit.S.update({
    'workEave': ('#513936', '#302634', 12, ''),
    'workReveal': ('#302b38', '#191b27', 8, ''),
})


def ridge(m, a, b, family):
    joint = 'rope' if families.made_of(family) == 'rush' else f'tile{family}Roll'
    roof.ridge(m, a, b, families.crest(family), joint, .009)


def slope(m, a, b, c, d, family):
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
    pan, roll, cap = (f'tile{family}{part}' for part in ('Pan', 'Roll', 'Cap'))
    boards, rush = families.wooden(family), families.made_of(family) == 'rush'
    drop = roof.eave(m, a, b, c, d, .052, 'workEave', 'wood', .012, pan=pan)
    cols = max(3, round(run.length / (.135 if boards else .115)))
    pitch = run / cols
    arch = roof.arch(pitch, normal, .024, .04)
    rows = families.rows(family, rise.length)
    for i in range(cols):
        foot = a + pitch*(i+.5)
        # Stop just inside the sloping hip, under its cover tile.
        fraction = min(1, (i+.23)*pitch.length/left if left > .001 else 1,
                       (cols-i-.77)*pitch.length/right if right > .001 else 1)
        if i % 2 == 0:
            m.rod(foot+drop, foot+drop+rise*min(.21, fraction), .018, m='wood', n=5)
        if rush:
            # Straw is tied in sheaves, with split hazel over the thatch.
            for j in range(4):
                t = j*.25 - .014*((i*7+j*3)%4)
                start = foot + rise*t
                end = foot + rise*min(1, t+.34)
                m.rod(start, end, .057, .036, roll if (i*3+j)%5 else f'tile{family}Worn', 8)
            if i%3 == 1:
                m.rod(foot+normal*.058, foot+rise+normal*.043, .014, m='cane', n=6)
            continue
        for j in range(ceil(rows*fraction)):
            start = foot + rise*(j/rows) - rise.normalized()*.012
            end = foot + rise*min((j+1)/rows, fraction)
            if boards:
                families.board(m, start, end, pitch*.5, normal, family, i, j)
                continue
            roof.roll(m, start, end, arch, families.cover(family, i, j), pan if j else cap, .79)
    roof.gables(m, a, b, c, d, along, cap)
    families.finish(m, a, b, c, d, family)


def thatch(m, family, x0, y0, x1, y1, z, rise, along='x', wall='daub', o=.09,
           mats=('reed','reedD'), layers=5):
    """Retain the ragged straw below a bound ridge and a line of dark rafters."""
    wood = families.wooden(family)
    mats = f'tile{family}Roll', f'tile{family}Worn'
    kit.Model.thatch(m, x0, y0, x1, y1, z, rise, along, wall, o, mats, layers)
    mid = (y0+y1)/2
    top = z+rise
    low = z-rise*o/(mid-y0)
    ridge(m, (x0-o,mid,top+.023), (x1+o,mid,top+.023), family)
    for y in (y0-o, y1+o):
        m.rod((x0-o,y,low-.014), (x1+o,y,low-.014), .025, m='workEave', n=7)
        count = ceil((x1-x0+2*o)/.18)
        for i in range(count):
            x = x0-o+(x1-x0+2*o)*(i+.5)/count
            m.rod((x,y,low+.017), (x,mid,top+.023), .014, .009,
                  'woodL' if wood else f'tile{family}Cap', 6)
    families.finish(m, (x0-o,y0-o,low), (x1+o,y0-o,low), (x1+o,mid,top), (x0-o,mid,top), family)
    families.finish(m, (x1+o,y1+o,low), (x0-o,y1+o,low), (x0-o,mid,top), (x1+o,mid,top), family)


def prepare(m, name, stage, variant):
    family = families.family_of(name, stage, variant) or 'Terracotta'
    porch = families.family_of('porch')
    # The potter's drying shed stays under straw when the house has tiles.
    shed = 'Straw' if name == 'family' else family

    def side(a, b, c, d, step=.09):
        # The farmhouse has a timber porch and a little kennel. The
        # family's drying shed is covered with split boards too.
        boards = ((name == 'farmhouse' and a[2] < .6) or
                  (name == 'family' and a[0] < -.45))
        slope(m, a, b, c, d, porch if boards else family)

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
    families.use(m, family)
    m.ridge = lambda a, b: ridge(m, a, b, family)
    m.thatch = lambda *args, **kw: thatch(m, shed, *args, **kw)
    m.door = door

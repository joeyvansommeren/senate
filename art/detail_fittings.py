"""Small fittings made in local coordinates. None consume the building's random stream."""
from math import cos, sin, tau

from kit import S

S.update({
    'pailWater': S['water'],
    'woodPail': S['woodL'],
    'verdigris': ('#70928a', '#4b726d', 14, ''),
    'scaleLime': ('#ded1b1', '#c2b89e', 14, ''),
    'wetLime': ('#979787', '#788577', 11, ''),
    'scuff': ('#b59a74', '#a18664', 9, ''),
    'oiled': ('#805832', '#754b31', 18, ''),
    'flint': ('#aca08b', '#928571', 9, ''),
    'salt': ('#e5e0c8', '#cdc6ac', 12, ''),
    'oldClay': ('#bd835f', '#aa7051', 17, ''),
})


def line(m, points, radius, colour):
    for a, b in zip(points, points[1:]):
        m.rod(a, b, radius, None, colour, 5)


def coil(m, x, y, z, r=.073):
    for i, size in enumerate((r, r*.72, r*.89)):
        line(m, [(x + size*cos(tau*j/12), y + size*.82*sin(tau*j/12), z+.009+i*.014)
                 for j in range(13)], .011, 'rope' if i != 1 else 'ropeD')
    line(m, [(x+r, y, z+.012), (x+r*1.35, y-r*.55, z+.009),
             (x+r*1.9, y-r*.65, z+.008)], .009, 'rope')


def lash(m, x, y, z, r=.024):
    for h in (-.014, .004):
        m.cyl(x, y, z+h, z+h+.013, r, None, 'rope', 8)
    m.rod((x-r, y-r*.5, z-.023), (x+r*.5, y-r, z+.022), .007, None, 'ropeD', 5)


def pail(m, x, y, z, fill='water'):
    m.turn(x, y, z, [(.052, 0), (.07, .117), (.059, .117), (.05, .072)], 'woodPail', 11)
    for h, r in ((.018, .057), (.089, .068)):
        m.cyl(x, y, z+h, z+h+.012, r, None, 'iron', 10)
    m.cyl(x, y, z+.078, z+.092, .056, None, 'pailWater' if fill == 'water' else fill, 10)
    line(m, [(x+.066*cos(i*tau/16), y, z+.1+.074*sin(i*tau/16)) for i in range(9)], .008, 'bronze')


def moss(m, x, y, z, scale=1):
    for i, (dx, dy, r) in enumerate(((0, 0, .05), (.046, .01, .033), (.013, -.032, .025), (-.044, .017, .024))):
        m.ball(x+dx*scale, y+dy*scale, z, r*scale, ('moss', 'mossA', 'mossB', 'moss')[i], .38, 6)


def joints(m, inner, outer, top, count, turn=0):
    for i in range(count):
        a = i*tau/count + turn
        m.rod((cos(a)*inner, sin(a)*inner, top), (cos(a)*outer, sin(a)*outer, top),
              .007, None, 'travB', 4)


def chip(m, x, y, z, w=.045, colour='flint'):
    # One corner lost to a blow. Only the broken facet catches light.
    m.add([(x-w, y, z+.003), (x, y+w*.8, z+.004), (x+w*.48, y, z+.003),
           (x, y-.004, z-w*.6)], [(0, 2, 1), (0, 3, 2)], colour)


def sill(m, x, y, z, half, depth=.075):
    """Joints between slabs, a chipped corner and the polished path through the middle."""
    for side in (-1, 1):
        a = x+side*half*.54
        m.box(a-.007, y-.002, z-.028, a+.006, y+depth, z+.002, 'flint')
    chip(m, x+half*.76, y, z, min(.048, half*.21))
    m.prism([(x-half*.47, y+.005), (x+half*.25, y+.004), (x+half*.37, y+.025),
             (x+.014, y+depth*.78), (x-half*.35, y+depth*.58)], z, z+.003, 'scaleLime')


def basin(m, x0, y0, x1, z, depth, base=0):
    """Stone coping, mineral runs at its joints and the damp foot on one side."""
    span = x1-x0
    sill(m, (x0+x1)/2, y0, z, span/2, depth)
    for frac, length in ((.23, .62), (.27, .33), (.78, .8)):
        x = x0+span*frac
        m.add([(x-.013, y0-.004, z-.014), (x+.028, y0-.004, z-.014),
               (x+.008, y0-.005, z-(z-base)*length)], [(0, 2, 1)], 'wetLime')
    moss(m, x0+.08, y0-.003, base+.012, .82)


def ripple(m, x, y, z, radius=.095):
    for a, b, r in ((.3, 2.8, .83), (3.4, 5.2, 1), (4.4, 5.9, 1.55)):
        line(m, [(x+r*radius*cos(a+(b-a)*i/6), y+r*radius*.68*sin(a+(b-a)*i/6), z)
                 for i in range(7)], .006, 'foam' if r < 1.1 else 'waterS')


def frieze(m, rect, side, start, end, z, depth=.012, paint='hallR', inlay='salt'):
    """A narrow painted running lozenge, always above the openings."""
    m.on(rect, side, start, end, z, z+.065, depth-.005, depth, paint)
    n = max(1, round((end-start)/.19))
    for j in range(n):
        u = start+(j+.5)*(end-start)/n
        m.on(rect, side, u-.031, u+.031, z+.024, z+.042, depth, depth+.004, inlay)
        m.on(rect, side, u-.012, u+.012, z+.012, z+.054, depth+.004, depth+.006, inlay)


def pipe(m, x, y, low, high, radius=.029):
    # Sections of drainpipe tied to the wall with bronze straps.
    m.cyl(x, y, low, high, radius, None, 'clay', 8)
    for z in (low+.04, high-.065):
        m.cyl(x, y, z, z+.026, radius+.009, None, 'verdigris', 8)
    m.rod((x, y, low+.025), (x, y-.075, low), radius, None, 'clay', 8)
    moss(m, x, y-.07, low-.015)


def dish(m, x, y, z, gift='fruitR'):
    m.turn(x, y, z, [(.042, 0), (.073, .027), (.062, .03), (.045, .018)], 'samian', 11)
    for i in range(3):
        m.ball(x+.025*cos(i*2.1), y+.025*sin(i*2.1), z+.039, .026,
               gift if i != 1 else 'wheatL', .87, 7)


def footing(m, x, y, z, r, top):
    m.cyl(x, y, z+.031, z+.055, r*1.23, r*1.09, 'travA', 10)
    m.cyl(x, y, top-.081, top-.062, r*1.04, None, 'travB', 10)
    m.cyl(x, y, top-.062, top-.038, r*1.08, r*1.42, 'travL', 10)


def prints(m, start, end, z, count=4, mat='scuff'):
    """Heel and broad toe in lime or clay, alternating left and right."""
    x0, y0 = start
    dx, dy = end[0]-x0, end[1]-y0
    length = (dx*dx+dy*dy)**.5
    for i in range(count):
        u, shift = (i+.5)/count, (.024 if i%2 else -.024)/length
        x, y = x0+u*dx-shift*dy, y0+u*dy+shift*dx
        for distance, r in ((-.023, .013), (.013, .02)):
            m.ball(x+dx*distance/length, y+dy*distance/length, z+.002, r, mat, .18, 5)


def nails(m, x, y, z, r=.014):
    m.cyl(x, y, z-.004, z+.004, r, None, 'iron', 6)

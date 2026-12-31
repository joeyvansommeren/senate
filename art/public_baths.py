"""Fired clay on the little baths. Lime over masonry at the public baths."""
from math import cos, sin, tau, pi

import civic
import detail_fittings as p
from kit import S

S.update({
    'vaultL': ('#c5b394', '#b6a48a', 14, ''),
    'vaultB': ('#b09d81', '#a5937b', 13, ''),
    'vaultJoint': ('#9b886d', '#93816a', 11, ''),
})


def courses(m, at, run, rows, clay, round_end=False):
    """Stagger the joints. Narrow the gores towards the eye at the crown."""
    for j in range(rows):
        width = run * (cos((j+.5)*pi/(2*rows)) if round_end else 1)
        n = max(4, round(width/(.156 if clay else .29)))
        u0, u1 = j/rows, (j+1)/rows
        offset = .5 if j%2 else 0
        for i in range(n+int(offset > 0)):
            a, b = max(0, (i-offset)/n), min(1, (i+1-offset)/n)
            k = (37*i+17*j+i*j) % 17
            if clay:
                colour = ('tileMended' if k == 1 else 'tileOld' if k == 7 else ('tileC','tileA','tileB')[k%3])
            else:
                colour = 'vaultB' if k in (3, 5) else 'vaultL' if k == 6 else 'vault'
            # Form the skin from small panels, so no cord cuts through the vault.
            q = .0015*(k%4)+.007
            r = [at(a+(b-a)*t/3, u0+(u1-u0)*s/2, q) for s in range(3) for t in range(4)]
            m.add(r, [(t, t+1, t+5, t+4) for t in (0, 1, 2, 4, 5, 6)], colour)
            joint = 'tileOld' if clay else 'vaultJoint'
            p.line(m, r[:4], .006, joint)
            if clay:
                # The long ribs carry the outline. Keep the staggered
                # joints low so they do not form a zigzag across the vault.
                width = .016*(1-.36*u0) if round_end else .015
                seam = [r[0], r[4], r[8]]
                p.line(m, seam, width+.004, joint)
                crown = [at(a, u0+(u1-u0)*s/2, q+.009) for s in range(3)]
                p.line(m, crown, width, 'tileMended' if k == 1 else 'tileApricotRoll')
            else:
                p.line(m, [r[0], r[4], r[8]], .006, joint)


def dome(m, x, y, z, r, flat, clay=False, length=tau):
    def at(a, b, d):
        u, t = a*length, b*1.38
        return (x+(r+d)*cos(u)*cos(t), y+(r+d)*sin(u)*cos(t), z+(r+d)*flat*sin(t))
    courses(m, at, length*r, 7 if clay else 6, clay, True)
    if not clay:
        for i in range(round(8*length/tau)):
            a = (i+.53)/8*tau/length
            p.line(m, [at(a, j/16, .017) for j in range(17)], .011, 'rib')
        for u in (.7, 1.75, 2.5) if length == pi else (.4, 1.5, 3.3, 4.4, 5.3):
            p.line(m, [at(u/length, j/16, .014) for j in range(2, 9)], .011, 'vaultD')


def trim(m, wall, h, sides, large=False):
    a, b, c, d = wall
    for side in sides:
        length = c-a if side in 'fb' else d-b
        m.on(wall, side, 0, length, h-.074, h-.044, 0, .031, 'travB')
        m.on(wall, side, -.022, length+.022, h-.044, h-.01, 0, .052, 'travL')
        p.frieze(m, wall, side, .013, length-.013, h-.153, .017, 'hallR', 'yellowP')
        for u in (.06, length-.079):
            m.on(wall, side, u, u+.028, .14, h-.153, .003, .014, 'yellowP')
        for j in range(round(length/.28)):
            u = .15+j*.28
            m.on(wall, side, u, u+.012, .022, .155 if large else .132, .013, .021, 'flint')


def flue(m, x, y, h):
    for i in range(4):
        z = h-.146-i*.112
        m.box(x-.092, y-.092, z, x+.092, y+.092, z+.013, 'oldClay')
    m.box(x-.097, y-.096, h-.092, x+.097, y+.096, h-.063, 'tufaD')
    for s in (-1, 1):
        m.box(x+s*.038, y-.079, h, x+s*.053, y-.044, h+.003, 'flint')


def small(m, a, b):
    civic.baths(m)
    dome(m, -.78, .5, 1.0, .54, .72, True)
    def at(a, b, d):
        return (-.2+1.58*a, .78-(.56+d)*cos(pi*b), .63+(.42+d)*sin(pi*b))
    courses(m, at, 1.58, 14, True)
    for i in range(8):
        x = -.13+.202*i
        m.rod((x, .213, .627), (x, .166, .612), .018, None, 'tileB', 7)
    trim(m, a, .8, 'flb')
    trim(m, b, .63, 'frb')
    flue(m, -1.23, 1.14, 1.39)
    p.pipe(m, 1.403, 1.283, .056, .604)
    p.basin(m, -.05, -.95, 1.2, .07, .067, .03)
    for x in (.12, .98):
        p.ripple(m, x, -.344, .076, .105)
    for x in (-1.2, -.7, -.2, .3, .8, 1.3):
        p.footing(m, x, -1.27, .03, .035, .5)
    m.box(.55, -.994, .132, .59, -.971, .199, 'verdigris')
    p.prints(m, (-.261, -.835), (-.215, -.42), .03, 4, 'wetLime')
    m.jar(-1.045, -.972, .03, 1.04, 'samian')
    m.box(-.07, -.962, .07, .128, -.844, .099, 'towel')
    m.box(-.055, -.964, .096, -.029, -.843, .102, 'hallR')


def large(m, hot, cold, warm, pool):
    y0, y1 = hot[1], hot[3]
    def at(a, b, d):
        return ((.94+d)*cos(pi*b), y0+(y1-y0)*a, 1.14+(.94+d)*.78*sin(pi*b))
    courses(m, at, y1-y0, 18, False)
    # Keep the warm limestone between the ribs. The two end hoops throw
    # a shadow over the glass without lowering its arched opening.
    for a in (0, 1):
        p.line(m, [at(a, i/28, .02) for i in range(29)], .043, 'vaultD')
        p.line(m, [at(a, i/28, .05) for i in range(29)], .032, 'rib')
    dome(m, -1.61, .59, 1.03, .59, .74)
    dome(m, 0, y1, .9, .72*.98, .8, length=pi)
    for r, h, sides in ((cold, .82, 'flb'), (hot, 1.14, 'frbl'), (warm, .82, 'frb')):
        trim(m, r, h, sides, True)
    # Bronze grill across the broad pane. No bars below the springing of the arch.
    for y, d in ((y0, -1), (y1, 1)):
        for t in (.141, .288):
            w = (.54**2-t*t)**.5
            m.box(-w, y+d*.021, 1.19+t, w, y+d*.029, 1.207+t, 'verdigris')
        for i in range(1, 12):
            a = pi*i/12
            m.rod((.571*cos(a), y+d*.014, 1.19+.57*sin(a)),
                  (.653*cos(a), y+d*.014, 1.19+.653*sin(a)), .009, None, 'travB', 5)
    for x in (1.16, 1.98):
        flue(m, x, 1.51, 1.34)
    for x in (-2.333, 2.333):
        p.pipe(m, x, 1.197, .038, .811)
    p.sill(m, 0, -2.46, .05, .534, .14)
    x0, y0, x1, y1 = pool
    for y in (y0-.06, y1):
        for i in range(1, 12):
            x = x0+i*(x1-x0)/12
            m.box(x, y, .074, x+.012, y+.06, .077, 'flint')
        m.box(x0, y-.013, .074, x1, y, .076, 'poolW')
    for x in (-1.41, 1.41):
        m.box(x-.019, y0-.062, .06, x+.019, y1+.051, .063, 'poolW')
        for y in (-1.51, -1.28, -1.05, -.82, -.61):
            m.box(x-.03, y, .063, x+.03, y+.04, .065, 'hallR')
    # Inlaid stone below the dry overlay. Put the clean linen beyond the bathers.
    for x, y in ((-1.11, -1.23), (-.69, -.91), (.54, -1.41), (.98, -.836)):
        for j in range(3):
            m.box(x+.056*j, y+.017*j, .08, x+.088+.056*j, y+.035+.017*j, .0807, 'waterS')
    for s in (-1, 1):
        m.box(s*2.013, -1.71, .03, s*2.154, -1.305, .127, 'woodL')
        for z in (.13, .157):
            m.box(s*2.007, -1.65, z-.004, s*2.166, -1.464, z+.024, 'towel')
        m.box(s*2.006, -1.622, .178, s*2.167, -1.6, .183, 'hallR')
        m.jar(s*2.07, -1.371, .127, .81, 'samian')
        p.prints(m, (s*1.626, -1.64), (s*1.517, -.764), .03, 6, 'wetLime')
    p.pail(m, -1.203, 1.581, .015)
    p.coil(m, -1.656, 2.1, .015)

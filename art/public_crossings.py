"""Fittings outside the cart tracks and beneath the deck of a crossing."""
from math import cos, sin, pi

import detail_fittings as p
import yard_tools as tools


def board(m, i, y, z):
    # A shorter replacement fixed to a stringer. The two joins are staggered.
    if i in (1, 7):
        d = 1 if i == 1 else -1
        m.box(.19*d, y-.033, z, .379*d, y+.034, z+.004, 'timberL')
        m.box(.19*d, y-.038, z+.003, .202*d, y+.038, z+.007, 'oiled')
        p.nails(m, .232*d, y, z+.007, .01)


def deck(m, f, v):
    if v == 0:
        for d in (-1, 1):
            m.box(d*.342, -.5, -.062, d*.38, .5, -.032, 'timberD')
            # Two cleats and an iron dog below the wearing surface.
            for y in (-.228, .282):
                m.box(d*.354, y-.033, -.136, d*.374, y+.033, -.026, 'verdigris')
                m.rod((d*.371, y, -.077), (d*.386, y, -.077), .017, None, 'cut', 6)
    elif v == 1:
        p.coil(m, .169, -.149, .034, .062)
        m.rod((-.26, .101, .053), (-.041, .082, .049), .012, None, 'woodL', 5)
        m.box(-.09, .029, .031, -.038, .145, .066, 'iron')
        for d in (-1, 1):
            p.lash(m, d*.332, -.292, -.077, .05)
        for i in range(3):
            m.box(-.349, .153+i*.033, -.024, -.311, .169+i*.033, -.017, 'lime2')
    else:
        # Splinters and a snapped lashing. Keep the two narrow boards passable.
        for y in (-.244, .246):
            p.line(m, [(.12, y, -.025), (.141, y, -.083), (.127, y+.034, -.158)], .009, 'ropeD')
            m.box(.054, y-.041, .004, .076, y+.043, .008, 'iron')
        if f != 4:
            m.rod((-.289, -.374, -.014), (-.264, -.208, -.117), .032, .007, 'timberL', 5)
            m.rod((.197, -.336, -.012), (.151, -.272, -.043), .022, .004, 'cut', 5)


def rail(m, x, f, high):
    for y in (-.48, .48):
        m.box(x-.023, y-.024, .106, x+.023, y+.024, .138, 'cinnabar')
        m.box(x-.022, y-.023, .203, x+.022, y+.023, .218, 'cut')
    if f == 1:
        # Keep the centre free to see a walker through the rail.
        m.box(x-.023, -.5, .234, x+.023, .5, .254, 'timberD')
        m.box(x-.026, -.5, .267, x+.026, .5, .285, 'timberL')
        m.rod((x, -.449, .258), (x, -.37, .258), .022, None, 'verdigris', 7)
        m.rod((x, .37, .258), (x, .449, .258), .022, None, 'verdigris', 7)
    if high and f in (2, 3):
        y, z = (.478, .6) if f == 2 else (.469, .66)
        m.box(x-.032, y-.032, z-.059, x+.032, y+.022, z, 'verdigris')
        m.rod((x-.04, y, z-.038), (x+.04, y, z-.038), .015, None, 'bronzeL', 7)
        p.lash(m, x, y, z-.112, .039)
    if f == 4:
        h = .32 if high else .218
        m.rod((x-.034, 0, h), (x+.034, 0, h), .044, None, 'verdigris', 8)
        m.rod((x-.042, 0, h), (x+.042, 0, h), .023, None, 'bronzeL', 8)


def pile(m, x, foot, r, top, f, unfinished):
    if f == 1:
        a = .62*foot+.38*x
        m.cyl(a, 0, .156, .204, r*1.1, None, 'iron', 9)
        for d in (-1, 1):
            m.rod((a, d*r, .169), (a, d*(r+.017), .169), .012, None, 'iron', 6)
    if unfinished:
        m.cyl(x, 0, top-.127, top-.081, r*1.07, None, 'cinnabar', 8)
        m.rod((x-.023, 0, top+.009), (x+.023, 0, top+.009), .006, None, 'scuff', 4)
    else:
        m.cyl(x, 0, top-.113, top-.092, r*1.06, None, 'timberL', 9)


def abutment(m, f, level):
    if f == 4:
        tools.flag(m, .42, -.45, .197, -1)
        p.pail(m, .249, -.282, .014)
        p.line(m, [(-.42, .4, .18), (.422, .4, .179), (.422, -.449, .18)], .008, 'rope')
        return
    if f == 1:
        p.prints(m, (-.149, .464), (-.053, .038), .005, 4)
        for d in (-1, 1):
            m.box(d*.401, -.12, .036, d*.459, -.077, .047, 'verdigris')
            m.box(d*.406, -.375, .036, d*.451, -.335, .046, 'iron')
    else:
        for d in (-1, 1):
            for i in range(2 if f == 2 else 3):
                y = -.42+i*.38
                z = level*(.5-y) if f == 2 else level
                m.rod((d*.442, y, z-.127), (d*.49, y, z-.127), .021, None, 'cut', 7)
                m.box(d*.442, y-.027, .048, d*.486, y+.027, .103, 'wet')


def footbridge(m, x, height, k, v):
    if v == 2:
        for y in (-.197, .139):
            m.box(x-.058, y-.019, height(y), x+.055, y+.019, height(y)+.007, 'iron')
        return
    for i in range(3):
        y = -.401+.287*i+.031*k
        u = x+.019*sin(k+i)
        m.rod((u, y, height(y)), (u+.012, y+.136, height(y+.136)), .006, .003, 'oiled', 5)
    if k in (0, 3):
        m.box(x-.059, -.392, height(-.36), x+.058, -.331, height(-.36)+.004, 'timberL')


def ferry(m, side, stage):
    # The landing crew keep the tow line and push pole to one side.
    # The other bank has a signal lamp and a small fare box.
    x = .366*side
    m.rod((x, -.28, .417), (x, -.28, .733), .019, None, 'woodL', 6)
    m.rod((x, -.353, .694), (x, .024, .694), .013, None, 'woodL', 5)
    for i in range(4):
        y = -.25+.061*i
        c = ('dyedWool' if side > 0 else 'cinnabar') if i != 2 else 'linen'
        m.add([(x, y, .689), (x, y+.061, .689), (x+.028*side, y+.061, .497),
               (x+.028*side, y, .497)], [(0, 1, 2, 3)], c)
    p.lash(m, x, -.28, .688, .023)
    m.ball(x, -.28, .738, .026, 'gold', 1, 7)
    for d in (-1, 1):
        m.rod((d*.324, -.349, .047), (d*.326, -.214, .041), .018, None, 'timberL', 6)
    if side > 0:
        p.line(m, [(x, -.28, .381), (x+.031, -.019, .193), (x, .26, .266)], .013, 'ropeD')
        m.rod((.413, -.421, .073), (.386, .337, .389), .015, None, 'pole', 6)
        m.rod((.413, -.421, .073), (.415, -.517, .034), .019, .011, 'iron', 6)
        m.cyl(-.381, -.28, .15, .188, .037, None, 'cinnabar', 8)
    else:
        m.turn(x, .26, .303, [(.036, 0), (.054, .019), (.042, .079), (.014, .099)], 'bronzeL', 8)
        m.cyl(x, .26, .331, .376, .045, None, 'yellowP', 8)
        m.box(.249, .135, .036, .379, .308, .16, 'woodOiled')
        m.box(.241, .123, .16, .386, .313, .181, 'woodN')
        m.box(.303, .117, .109, .327, .131, .175, 'verdigris')
    if stage == 1:
        for u in (-.33, .33):
            p.lash(m, u, -.76, .048, .035)
    else:
        p.line(m, [(-.322, -.499, .041), (-.275, -.499, .041), (-.273, -.499, .021)], .013, 'iron')


def slip(m, start, end, height, d):
    # The gangway ends at the edge of the raft. Only the outside bears a rope.
    x = d*.351
    for i in range(3):
        a = start+.161+i*.286
        m.rod((x, a, height(a)), (x, a, height(a)+.158), .016, None, 'timberD', 6)
        m.cyl(x, a, height(a)+.111, height(a)+.159, .021, None, 'rope', 7)
    p.line(m, [(x, a, height(a)+.135) for a in (start+.161, start+.447, start+.733)], .011, 'ropeD')
    for s in (-1, 1):
        for y in (start+.16, end-.06):
            m.cyl(s*.31, y, .017, .047, .039, None, 'wetLime', 8)


def breakwater(m, d, y, inner, bottom, top, edge):
    # Water stains run along a single bed, breaking at the upstream nose.
    for j in range(4):
        a, b = .07+.214*j, .249+.214*j
        def at(t, h):
            return d*(edge+.005+.2*t), inner+(y-inner)*t, bottom+h
        m.rod(at(a, .11), at(b, .11), .017, None, 'wetLime' if j%2 else 'aqD', 5)
        m.rod(at(a, .141), at(a, min(.218, top-bottom-.014)), .009, None, 'travS', 5)
    # Bronze ring for a line from the masons' boat.
    x, h = d*(edge+.068), bottom+.249
    u = inner+(y-inner)*.32
    m.rod((x, u, h), (x+d*.033, u, h), .039, None, 'verdigris', 8)
    for i in range(7):
        def loop(j):
            a = 2*pi*j/7
            return x+d*.041, u+.032*cos(a), h-.031+.043*sin(a)
        m.rod(loop(i), loop(i+1), .009, None, 'bronzeL', 5)


def stone_arch(m, side, w, mid, span, rise, foot):
    # The keystone is split at a tile joint on two-tile spans.
    if mid <= .5:
        for y0, y1 in ((mid-.069, mid), (mid, mid+.069)):
            if y1 > .501:
                continue
            x = side*(w+.021)
            m.add([(x, y0, -.169), (x, y1, -.169), (x, y1, -.059), (x, y0, -.059)],
                  [(0, 1, 2, 3)], 'travL')
            m.rod((x, (y0+y1)/2, -.112), (x+side*.012, (y0+y1)/2, -.112), .021, None, 'bronzeL', 7)
    for d in (-1, 1):
        for j in range(3):
            y = mid+d*span*(.57+j*.117)
            if abs(y) > .456:
                continue
            z = foot+(rise+.133)*cos((.57+j*.117)*pi/2)
            if z > -.148:
                continue
            m.box(side*w, y-.016, -.092, side*(w+.009), y+.016, max(z, -.239), 'wetLime')
            m.box(side*w, y-.039, -.116, side*(w+.014), y+.039, -.088, 'travS')


def parapet(m, x, level):
    # The projecting lip follows the slope even on the first ramp.
    for d in (-1, 1):
        m.rod((x+d*.041, -.5, level(-.5)+.138), (x+d*.041, .5, level(.5)+.138),
              .014, None, 'ringDamp', 6)
    for i in range(4):
        y = -.47+i*.25
        for d in (-1, 1):
            m.rod((x+.044*d, y, level(y)+.101), (x+.044*d, y+.179, level(y+.179)+.101),
                  .012, None, 'ringA', 5)
        m.rod((x-.041, y, level(y)+.186), (x+.041, y, level(y)+.186), .008, None, 'travS', 5)
    for y in (-.25, .25):
        m.rod((x, y-.05, level(y-.05)+.185), (x, y+.05, level(y+.05)+.185), .013, None, 'verdigris', 5)


def paving(m, height):
    # Chipped outer blocks beside the two wheel tracks. Leave the centre
    # free for the feet of walkers and draught animals.
    for d in (-1, 1):
        for j in range(3):
            x = d*(.319+.023*(j%2))
            y = -.32+j*.294+d*.039
            m.add([(x+a, y+b, height(y+b)+.005) for a, b in
                   ((-.031, -.056), (.027, -.015), (.016, .068), (-.022, .016))], [(0, 1, 2, 3)], 'travS')
            m.rod((x, y, height(y)+.006), (x+.044*d, y-.043, height(y-.043)+.006), .006, None, 'joint', 5)

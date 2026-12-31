"""One roof section for houses, trades and civic buildings.

The courses have different lengths around a court, a short hip and a gable.
Their builders supply the two ends of each roll, already clipped to the slope.
"""
from math import ceil
from mathutils import Vector


def ridge(m, a, b, cap, joint, width=.012, *, lapped=False):
    a, b = Vector(a), Vector(b)
    length = (b-a).length
    if length < (.001 if lapped else .005):
        return
    if lapped:
        # Monumental ridges have overlapping caps on a continuous bed.
        n = max(1, round(length/.22))
        m.rod(a, b, .039, m=joint, n=8)
        lift = Vector((0, 0, .018))
        for i in range(n):
            m.rod(a.lerp(b, i/n)+lift, a.lerp(b, (i+1)/n)+lift, .046, .039, cap, 9)
        return
    m.rod(a, b, .046, m=cap, n=10)
    joints = ceil(length/.24)
    half = (b-a).normalized()*width
    for i in range(joints+1):
        p = a.lerp(b, i/joints)
        m.rod(p-half, p+half, .05, m=joint, n=9)


def eave(m, a, b, c, d, depth, shade, beam, radius, *, open_hips=False, pan=None):
    """The underside is in shadow. A narrow timber shows just below the pan."""
    drop = Vector((0, 0, -depth))
    corners = [a, b, c, d]
    if open_hips:
        # At a colonnade the pitched faces meet. Close only exposed ends.
        if (c-d).length < .0001:
            corners.pop()
        m.add([p+drop for p in corners], [tuple(reversed(range(len(corners))))], shade)
        m.add([a, b, b+drop, a+drop], [(0, 1, 2, 3)], shade)
    else:
        m.add(corners + [p+drop for p in corners],
              [(4,7,6,5), (0,4,5,1), (1,5,6,2), (3,7,4,0)], shade)
    if pan:
        m.add(corners, [(0, 1, 2, 3)], pan)
    lip = drop * (.72 if open_hips else .68)
    m.rod(a+lip, b+lip, radius, m=beam, n=6)
    return drop


def gables(m, a, b, c, d, along, cap, *, close=None):
    for edge, top in ((a, d), (b, c)):
        if abs((top-edge).dot(along)) < .001:
            if close:
                drop, shade = close
                m.add([edge, top, top+drop, edge+drop], [(0, 1, 2, 3)], shade)
            m.rod(edge, top, .022, m=cap, n=7)


def arch(across, normal, shoulder, crown, pitch=1.):
    """Cross section of the cover tile. Leave the groove on both sides."""
    section = ((-.30, 0), (-.235, shoulder), (-.09, crown),
               (.09, crown), (.235, shoulder), (.30, 0))
    return [across*(x*pitch)+normal*h for x,h in section]


def roll(m, start, end, arch, clay, lip, taper=.78):
    lower = [start+p for p in arch]
    upper = [end+p*taper for p in arch]
    m.add(lower+upper, [(i,i+1,i+7,i+6) for i in range(5)], clay)
    m.add(lower, [(0,1,2,3,4,5)], lip)

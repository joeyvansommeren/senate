"""Blender materials, boards, moss and ridges for the roof table in roof_steps.py."""
from math import cos, sin, tau
from random import Random

from mathutils import Vector

import kit
from roof_steps import FAMILIES, ROOFS, family_of

PARTS = {'Pan': .3, 'Roll': .64, 'Cap': .86, 'Worn': .47}


def paints():
    for family, look in FAMILIES.items():
        for part, at in PARTS.items():
            clay = dict(zip(PARTS, look['clay'].split())) if 'clay' in look else {}
            if clay and part not in clay: continue
            steps = FAMILIES[look.get('cap', family) if part == 'Cap' else family].get('ramp', '').split()
            light = clay.get(part) or steps[round(at*(len(steps)-1))]
            dark = bytes(round(v*(.83 if clay else .87)) for v in bytes.fromhex(light)).hex()
            kit.S[f'tile{family}{part}'] = '#'+light, '#'+dark, 13 if clay else 14, ''


paints()


def use(m, family):
    """Hips, wall caps and loose tiles follow the roof of the building."""
    m.family = family
    m.hip_cap = crest(family)
    m.tiles = tuple(f'tile{family}{part}' for part in ('Roll', 'Roll', 'Worn' if 'ramp' in FAMILIES[family] else 'Roll', 'Roll'))


def loose(m, key='tileA'):
    """A tile that waits for the roof, or lies on a wall: from the same kiln."""
    return m.tiles[0] if m.family and key in ('tileA', 'tileC') else key


def made_of(family):
    return FAMILIES[family].get('make', 'tile')


def wooden(family):
    return made_of(family) in ('shake', 'plank')


def crest(family):
    return f'tile{FAMILIES[family].get("crest", family)}Cap'


def rows(family, length):
    """A board runs over half the slope, a shake or a tile over a hand's breadth."""
    return max(1, round(length/(.33 if made_of(family) == 'plank' else .19)))


def cover(family, i, j):
    """The material of one tile or board: column i, row j from the eave."""
    look = FAMILIES[family]
    if j == 0 and 'rim' in look:
        return f'tile{look["rim"]}Roll'
    if 'band' in look and j % look['band'][0] == look['band'][0]-1:
        return f'tile{look["band"][1]}Roll'
    if 'mend' in look:
        # A repair is a few tiles side by side, never one here and one there.
        patch = (i//3*5 + j//2*7 + i//3*(j//2)) % 11
        if patch in (2, 7):
            return f'tile{look["mend"][patch == 7]}Roll'
    if look.get('run') and (i//2*3 + j*2) % 7 == 0:
        return f'tile{family}Worn'
    if wooden(family) and (i*3+j*5) % 7 in (0, 3):
        return f'tile{family}Worn'
    return f'tile{family}Roll'


def board(m, foot, head, half, normal, family, i, j):
    """One split shake, or one long plank that has warped a little."""
    plank = made_of(family) == 'plank'
    up = (head-foot).normalized()
    low = foot + normal*(.03 if plank else .032 + .007*((i+j)%3 == 0)) - up*(.009*((i*5+3*j)%4))
    high = head + normal*(.012 if plank else .006)
    side = half*(.95 if plank else .94)
    m.add([low-side, low+side, high+side, high-side, low-side-normal*.028, low+side-normal*.028],
          [(0, 1, 2, 3), (0, 4, 5, 1)], cover(family, i, j))


def finish(m, a, b, c, d, family):
    """What lies on top of a roof side: laths with stones on the planks, and moss."""
    look = FAMILIES[family]
    a, b, c, d = map(Vector, (a, b, c, d))
    along = (b-a).normalized()
    normal = along.cross(d-a).normalized()
    if normal.z < 0:
        normal.negate()
    def at(u, t, lift):
        return a.lerp(b, u).lerp(d.lerp(c, u), t) + normal*lift
    span, high = (b-a).length, ((c+d)/2-(a+b)/2).length
    # A stream of its own: the plants, tools and people keep their places.
    chance = Random(round(1000*abs(a.x*3+a.y*5+b.x*7+b.y*11+a.z*13)))
    if made_of(family) == 'plank' and span > .6:
        for t in (.3, .78):
            m.rod(at(.01, t, .046), at(.99, t, .046), .012, None, 'woodD', 5)
        count = round(span/.3)
        for i in range(count):
            u = (i+.5+chance.uniform(-.2, .2))/count
            stone(m, at(u, .3, .066), along, normal, chance)
            if i % 2:
                stone(m, at(u+.05, .78, .066), along, normal, chance)
    if 'moss' in look:
        moss(m, at, along, normal, span, high, look['moss'], chance)


def stone(m, place, along, normal, chance):
    up = normal.cross(along)
    r = chance.uniform(.032, .042)
    pad(m, place-normal*.02, along*r*1.2, up*r, normal*.044, 'stone2', 7, chance)


def pad(m, place, wide, deep, high, material, n, chance):
    """A low cushion with an uneven edge."""
    edge = [chance.uniform(.8, 1.12) for _ in range(n)]
    points = []
    for size, lift in ((1, 0), (.82, .75), (.32, 1)):
        for i, q in enumerate(edge):
            t = tau*i/n
            points.append(place + (wide*cos(t) + deep*sin(t))*q*size + high*lift)
    m.add(points, [(k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i) for k in (0, 1) for i in range(n)]
          + [tuple(range(2*n, 3*n))], material)


def moss(m, at, along, normal, span, high, amount, chance):
    """Moss begins where the roof stays wet: along the eave, and at one end more than at the other."""
    up = normal.cross(along)
    for _ in range(round(amount*span*high)):
        u = 1 - chance.random()**.75*.97
        t = .03 + .6*chance.random()**1.9*(.55+.75*u)
        for k in range(chance.choice((1, 2, 2, 3))):
            r = chance.uniform(.024, .05)
            place = at(min(.985, max(.015, u+k*.045/span)), min(.95, max(.015, t+chance.uniform(-.025, .03))), .03)
            pad(m, place, along*r*1.35, up*r*.8, normal*chance.uniform(.013, .024),
                'tileMossRoll' if chance.random() < .6 else 'tileMossWorn', 7, chance)


def smoke_ridge(m, a, b, wide=.1, high=.1):
    """A little roof over an open slit in the ridge: the smoke and the heat go out below it."""
    a, b = Vector(a), Vector(b)
    along = (b-a).normalized()
    side = Vector((-along.y, along.x, 0))
    rise = Vector((0, 0, 1))
    for end, out in ((a, -1), (b, 1)):
        foot = [end+side*s*wide*.8+rise*z for s, z in ((-1, -.07), (1, -.07), (1, high), (0, high+wide*.5), (-1, high))]
        m.add([p+along*out*.012 for p in foot], [(0, 1, 2, 3, 4)], 'woodD')
    for s in (-1, 1):
        low = [p+side*s*wide*.62 for p in (a, b)]
        m.add([low[0]-rise*.07, low[1]-rise*.07, low[1]+rise*high, low[0]+rise*high], [(0, 1, 2, 3)], 'dark')
        posts = max(2, round((b-a).length/.12))
        for i in range(posts+1):
            p = low[0].lerp(low[1], i/posts)+side*s*.012
            m.rod(p-rise*.06, p+rise*high, .014, None, 'woodL', 5)
        q, r = a-along*.05+side*s*wide*1.35+rise*high*.86, b+along*.05+side*s*wide*1.35+rise*high*.86
        if s > 0:
            q, r = r, q
        top = [(p-side*s*wide*1.35)+rise*wide*.62 for p in (r, q)]
        m.slope(q, r, *top)
    m.ridge(a-along*.05+rise*(high*.86+wide*.62+.015), b+along*.05+rise*(high*.86+wide*.62+.015))

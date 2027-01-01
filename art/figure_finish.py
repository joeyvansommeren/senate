"""Paint follows the model's rings. A fold keeps its place from hem to hip."""
from collections import defaultdict
from functools import lru_cache
import math
from mathutils import Vector
from kit import S


@lru_cache(None)
def shade(paint, amount):
    """Dyed yarn and fur. Use one even dye inside each connected stroke."""
    if not amount:
        return paint
    key = f'{paint}_{amount:+d}'
    a, b, _, _ = S[paint]
    mid = [(x + y) / 2 for x, y in zip(bytes.fromhex(a[1:]), bytes.fromhex(b[1:]))]
    # Cool the shadow a little. Leave the sunlit yarn warm.
    target = (255, 242, 210) if amount > 0 else (36, 28, 40)
    fac = abs(amount) / 100
    colour = '#' + bytes(round(v + (t-v)*fac) for v,t in zip(mid, target)).hex()
    S[key] = (colour, colour, 1, '')
    return key


def panels(m, vertices, faces, n, paint, dye):
    """Split the original quads by material. No overlaid faces or new outline."""
    groups = defaultdict(list)
    for k, quad in enumerate(faces[:-2]):
        row, side = divmod(k, n)
        groups[dye(row, side)].append(quad)
    groups[paint].extend(faces[-2:])
    for colour, group in groups.items():
        ids = dict.fromkeys(i for quad in group for i in quad)
        index = {i:j for j,i in enumerate(ids)}
        m.add([vertices[i] for i in ids], [tuple(index[i] for i in q) for q in group], colour)


def drape(paint, role, hem, long):
    # The same two narrow valleys travel with the knee rings. The welt
    # pulls them together under the belt, then they open under each arm.
    role = (role or '').removesuffix('_jar')
    if role.startswith(('seated', 'lawn')): role = role.split('_', 1)[1]
    fine = role in ('matron', 'matron_stand', 'manE', 'womanB', 'petronius', 'merchant')
    accent = hem or 'ochre'
    def dye(row, side):
        col = side % 7
        if row <= 1:
            if fine and col == 1: return accent
            if row == 0 and role in ('farmer','mover','manB','digger') and side == 9:
                return shade(paint, -32)
            # One long crease widens as it reaches the ankle.
            if long and row == 0 and col == 3: return shade(paint, -14)
            return shade(paint, (0, -17, 15, 0, -28, 13, 0)[col])
        if row == 2:
            return shade(paint, -31 if col in (1, 4, 6) else -15)
        if row in (3, 4, 5):
            if fine and col == 1: return accent
            return shade(paint, (-29, -15, 0, 13, 0, -10, -26)[col])
        return shade(paint, 17)
    return dye


def wrap(paint):
    """The two edges turn towards the face, the pleat falls down the back."""
    def colour(row, side):
        if side in (8, 12): return shade(paint, 24)
        if side in (1, 5, 7, 13): return shade(paint, -20)
        return shade(paint, 12) if row >= 2 else paint
    return colour


def apron(paint, role):
    def colour(row, side):
        # A broad smear where the baker wipes his hand. Leave the bib plain.
        if not row and side in (9, 10):
            if role in ('bakery_work', 'baker', 'bakerB'): return 'flour'
            if role in ('potman', 'potmanB', 'potwoman', 'kiln_work'): return 'clay'
        if side in (8, 12): return shade(paint, -25)
        return shade(paint, 14) if side == 11 else paint
    return colour


def locks(paint, sides):
    def colour(row, side):
        if row == 0: return shade(paint, -22)
        if row >= 2 and side in (0, 1, sides-1, sides//2): return shade(paint, 19)
        return shade(paint, -12) if side in (2, sides-2) else paint
    return colour


def sandal(m, ankle, roll):
    # Follow the same pitch and pivot as sole(), including during toe-off.
    c, s = math.cos(roll), math.sin(roll)
    def at(x, y, h):
        return ankle + Vector((x, c*y+s*h, c*h+s*y))
    m.rod(at(-.014,-.03,.005), at(.014,-.027,.005), .0065, None, 'brim', 6)
    m.rod(at(.01,-.028,.006), at(-.012,-.009,.013), .0055, None, 'leather', 6)


def straw(m, c, brim):
    # One turned crown, with a folded rim. The plait follows the brim,
    # never the screen. The crown must stay light above the face.
    profile = [(brim, 0), (brim-.013, .004), (.05,.011), (.046,.026), (.03,.043), (.004,.048)]
    n = 14
    vertices = [c + Vector((r*math.cos(a*math.tau/n),r*math.sin(a*math.tau/n),z))
                for r,z in profile for a in range(n)]
    faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
             for j in range(len(profile)-1) for i in range(n)]
    faces += [tuple(range(len(vertices)-n, len(vertices))), tuple(reversed(range(n)))]
    def reed(row, side):
        if row == 0: return shade('straw', -20)
        if row == 2: return shade('straw', -12)
        return shade('straw', 12) if side % 7 in (1, 2, 5) else 'straw'
    panels(m, vertices, faces, n, 'straw', reed)


def ribcage(coat, marking):
    # Angle zero is the flank. The low arc faces the ground, the high
    # arc takes skylight. Keep a shoulder mark clear of the legs.
    def colour(row, side):
        if side in (2, 3): return shade(coat, -49)
        if side in (1, 4): return shade(coat, -33)
        if marking == 'salt':
            # Leave a white line over the ribs. The hollows at the back
            # of the shoulder and in front of the hip take less light.
            if side in (8, 9): return coat
            hollow = row in (1, 3, 4)
            if side in (7, 10): return shade(coat, -24 if hollow else -7)
            return shade(coat, -41 if hollow else -17)
        if coat == 'shorn':
            if row in (2, 4): return shade(coat, -19)
            return shade(coat, 10) if side in (8, 9) else coat
        if side in (8, 9):
            if marking == 'stripe': return shade(coat, -30)
            return shade(coat, 17)
        if marking == 'saddle' and row in (1, 2) and side in (6, 7, 10, 11):
            return shade(coat, -41)
        if marking == 'mantle' and row < 2: return 'brim'
        if side in (0, 5, 6, 11) and row == 2: return shade(coat, -24)
        return shade(coat, 6) if side in (7, 10) else coat
    return colour


def muscle(coat, rear):
    # The leading plane of the shoulder faces the light. The plane
    # turned towards the ribs stays in shade on both sides of the animal.
    def colour(row, side):
        if not row: return shade(coat, -37)
        inward = side >= 5 if rear else side < 5
        if inward and side in (1, 2, 3, 6, 7, 8):
            return shade(coat, -34 if row < 3 else -17)
        if row == 1: return shade(coat, -13)
        return shade(coat, 12) if row >= 2 else coat
    return colour


def rim(m, x, y, radius, phase, width):
    """Mud turns with the spokes. A quarter revolution closes the walk."""
    face = x + math.copysign(width + .001, x)
    for sector in range(4):
        angle = (sector + phase)*math.pi/2
        arc = [(face, y+radius*r*math.cos(angle+a), radius*(1+r*math.sin(angle+a)))
               for a, inner in ((-.36,.89), (0,.74), (.36,.82))
               for r in (inner,.986)]
        m.add(arc, [(0,1,3,2), (2,3,5,4)], shade('bank', -9))


def pelt(paint, reverse=False):
    """The small animals run from rump to head. Birds start at the breast."""
    def colour(row, side):
        if reverse:
            side = 9-side
        if side in (6, 7, 8): return shade(paint, -38)
        if side in (1, 2, 3):
            if paint == 'dog' and row in (1, 2): return shade(paint, -36)
            return shade(paint, 19)
        if row == 2 and not reverse: return shade(paint, -21)
        return paint
    return colour

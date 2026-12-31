"""Seven Roman streetside models. All dimensions in tiles, fronts point to -y."""
from math import ceil, cos, sin, tau

from mathutils import Vector

import kit
import people
import town
import work
from homes import climber

kit.S.update({
    'void': ('#272039', '#161626', 9, ''),
    'plaster': ('#deccaa', '#c4ae88', 7, 'wall'),
    'honey': ('#d4a25f', '#b57c42', 8, 'wall'),
    'chalk': ('#ecddbe', '#d2bc9e', 7, ''),
    'terra': ('#b96446', '#954737', 14, ''),
    'redSlip': ('#b3482e', '#852c26', 12, ''),
    'cap': ('#db8556', '#c3633f', 14, ''),
    'oldClay': ('#78423a', '#553034', 11, ''),
    'oldCap': ('#a66e54', '#82493e', 12, ''),
    'newClay': ('#d08b5b', '#b36345', 11, ''),
    'newCap': ('#e6b781', '#cd8b65', 14, ''),
    'verdigris': ('#407978', '#2b505b', 8, ''),
    'metalCap': ('#7eb6a6', '#51928d', 8, ''),
    'glaze': ('#217893', '#205378', 8, ''),
    'lip': ('#efa629', '#cb7713', 8, ''),
    'beam': ('#75422c', '#512d28', 12, ''),
    'soffit': ('#473032', '#382330', 12, ''),
    'redWash': ('#b04b38', '#8e392a', 8, 'wall'),
})
# Pan, cover, ridge. The pan stays visible between each pair of rolls.
ROOFS = {
    'old': ('oldClay', 'oldCap', 'terra'),
    'red': ('redSlip', 'terra', 'cap'),
    'new': ('newClay', 'newCap', 'cap'),
    'bronze': ('verdigris', 'metalCap', 'bronzeL'),
    'wood': ('woodD', 'shingle', 'woodL'),
}


def cover(m, a, b, d, kind, painted=False):
    """The eave runs from a to b. d is directly uphill from a."""
    a, b, d = map(Vector, (a, b, d))
    run, rise = b-a, d-a
    normal = run.cross(rise).normalized()
    if normal.z < 0:
        normal.negate()
    pan, roll, ridge = ROOFS[kind]
    count = max(3, round(run.length / (.128 if kind == 'wood' else .115)))
    rows = max(1, round(rise.length / .19))
    pitch = run / count
    down = Vector((0, 0, -.057))
    # A boxed fascia has a dark underside, a strip of light and a deep
    # return at each end. It reads even where the roof faces away from us.
    corners = [a, b, b+rise, d]
    m.add(corners + [v+down for v in corners],
          [(4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (3, 7, 4, 0)], 'soffit')
    m.add(corners, [(0, 1, 2, 3)], pan)
    m.rod(a+down*.62, b+down*.62, .014, m='madder' if painted else 'beam', n=6)
    for i in range(count):
        foot = a + pitch*(i+.5)
        if painted:
            m.ball(*(foot+down*.51), .022, 'lip' if i%2 else 'chalk', 1.24, 7)
        if kind == 'wood':
            for j in range(rows):
                start = foot + rise*(j/rows) - rise.normalized()*m.r.uniform(0, .035)
                end = foot + rise*((j+1)/rows)
                half = pitch*.468
                m.add([start-half+normal*.026, start+half+normal*.026,
                       end+half+normal*.006, end-half+normal*.006],
                      [(0, 1, 2, 3)], 'shingleD' if m.r.random() < .28 else roll)
            continue
        # The joined half-round imbrices taper into the next course. The
        # narrow lip is continuous downhill, with a small step at the lap.
        for j in range(rows):
            start = foot + rise*(j/rows) - rise.normalized()*.014
            end = foot + rise*((j+1)/rows)
            profile = [(-.29, 0), (-.235, .023), (-.09, .038), (.09, .038), (.235, .023), (.29, 0)]
            ring = [pitch*x + normal*h for x, h in profile]
            vertices = [start+v for v in ring] + [end+v*.78 for v in ring]
            m.add(vertices, [(k, k+1, k+7, k+6) for k in range(5)], roll)
            m.add(vertices[:6], [(0, 1, 2, 3, 4, 5)], pan if j else ridge)
        if i%2 == 0:
            m.rod(foot+down, foot+down+rise*.19, .019, m='beam', n=5)
    for start in (a, b):
        m.rod(start, start+rise, .024, m=ridge, n=7)


def roof(m, rect, z, height, kind, axis='x', wall='plaster', over=.086, painted=False):
    x0, y0, x1, y1 = rect
    if axis == 'y':
        x0, y0, x1, y1 = y0, x0, y1, x1

    def point(u, v, h):
        return Vector((u, v, h) if axis == 'x' else (v, u, h))

    mid = (y0+y1)/2
    top = z+height
    edge = z-height*over/((y1-y0)/2)
    lo, hi = x0-over, x1+over
    for x in (x0, x1):
        m.add([point(x, y0, z), point(x, y1, z), point(x, mid, top)], [(0, 1, 2)], wall)
    for y in (y0-over, y1+over):
        cover(m, point(lo, y, edge), point(hi, y, edge), point(lo, mid, top), kind, painted)
    ridge = ROOFS[kind][2]
    m.rod(point(lo-.025, mid, top+.021), point(hi+.025, mid, top+.021), .048, m=ridge, n=10)
    joints = ceil((hi-lo)/.24)
    for j in range(joints+1):
        x = lo + (hi-lo)*j/joints
        m.rod(point(x-.011, mid, top+.021), point(x+.011, mid, top+.021),
              .053, m='bronzeL' if painted else ROOFS[kind][1], n=9)


def room(m, rect, bottom, top, wall='plaster', band='redWash'):
    x0, y0, x1, y1 = rect
    m.box(x0, y0, bottom, x1, y1, top, wall)
    m.box(x0-.008, y0-.008, bottom, x1+.008, y1+.008, bottom+(.135 if not bottom else .045), band)
    m.box(x0-.02, y0-.02, bottom, x1+.02, y1+.02, bottom+.039, 'stone2' if not bottom else 'chalk')
    m.box(x0-.014, y0-.014, top-.068, x1+.014, y1+.014, top-.012, 'beam')


def opening(m, rect, side, u, z, w=.16, h=.22, shutter=None):
    a, b = u-w/2, u+w/2
    m.on(rect, side, a, b, z, z+h, 0, .014, 'void')
    m.on(rect, side, a-.022, b+.022, z-.026, z+.004, 0, .058, 'chalk')
    m.on(rect, side, a-.025, b+.025, z+h, z+h+.029, 0, .043, 'beam')
    if shutter:
        m.on(rect, side, a-.056, a+.014, z+.005, z+h, .014, .048, shutter)
        m.on(rect, side, b-.012, b+.05, z+.005, z+h, .014, .038, shutter)
    else:
        m.on(rect, side, a, a+.016, z, z+h, .014, .025, 'woodL')


def entry(m, rect, u, width, height, side='f', z=0, depth=.094):
    a, b = u-width/2, u+width/2
    m.on(rect, side, a, b, z, z+height, 0, .019, 'void')
    m.on(rect, side, b-.057, b, z, z+height-.02, .019, .027, 'beam')
    for x in (a-.02, b+.02):
        m.on(rect, side, x-.022, x+.022, z, z+height, 0, depth*.68, 'stone')
    m.on(rect, side, a-.065, b+.065, z+height, z+height+.043, 0, depth*.8, 'chalk')
    m.on(rect, side, a-.05, b+.05, z, z+.034, 0, depth, 'stone')


def balcony(m, x0, x1, y, z, depth, colour, stone=False):
    beam = 'chalk' if stone else 'beam'
    front = y-depth
    m.box(x0, front, z-.047, x1, y, z, beam)
    for x in (x0+.038, (x0+x1)/2, x1-.038):
        m.rod((x, y, z-.206), (x, front, z-.024), .027, m=beam, n=5)
        m.box(x-.023, front-.019, z, x+.023, front+.019, z+.188, beam)
    for i in range(1, 10):
        x = x0+(x1-x0)*i/10
        m.cyl(x, front, z, z+.17, .011, m=beam, n=6)
    for x in (x0, x1):
        m.rod((x, y, z+.166), (x, front, z+.166), .016, m=beam)
    m.box(x0-.017, front-.026, z+.15, x1+.017, front+.026, z+.18, 'chalk' if stone else 'woodL')
    # A folded rug, hung over only part of the balustrade.
    x = x0+(x1-x0)*.59
    for dz, h, paint in ((-.081, .263, colour), (-.055, .024, 'saffron')):
        m.box(x, front-.038-.003*(paint == 'saffron'), z+dz, x+.205, front-.026, z+dz+h, paint)


def stair(m, x0, x1, y0, y1, z0, z1, rail, stone=False):
    count = ceil((z1-z0)/.067)
    step = (y1-y0)/count
    for i in range(count):
        y, z = y0+i*step, z0+(z1-z0)*(i+1)/count
        m.box(x0, y, z-.05, x1, y+step, z, 'stone' if stone else 'woodL')
        m.box(x0, y-.009, z-.018, x1, y+.014, z+.003, 'chalk' if stone else 'cut')
    for x in (x0+.018, x1-.018):
        m.rod((x, y0, z0), (x, y1, z1-.026), .033, m='soffit', n=5)
    for i in range(4):
        t = i/3
        y, z = y0+t*(y1-y0), z0+t*(z1-z0)
        m.pole(rail, y, z+.197, .017, 'beam', z)
    m.rod((rail, y0, z0+.193), (rail, y1, z1+.193), .019, m='woodL')


def jar(m, x, y, z, size, colour, trim='lip'):
    m.jar(x, y, z, size, colour)
    for h, r in ((.108, .049), (.166, .029)):
        m.cyl(x, y, z+h*size, z+(h+.012)*size, r*size, m=trim, n=11)
    m.cyl(x, y, z+.178*size, z+.18*size, .021*size, m='void', n=10)
    for sign in (-1, 1):
        a = (x+sign*.024*size, y, z+.155*size)
        b = (x+sign*.069*size, y, z+.14*size)
        c = (x+sign*.044*size, y, z+.092*size)
        m.rod(a, b, .008*size, m=colour, n=6)
        m.rod(b, c, .008*size, m=colour, n=6)


def plant(m, x, y, z=0, size=1, blossom='flower'):
    m.turn(x, y, z, [(.06*size, 0), (.094*size, .14*size), (.1*size, .16*size)], 'terra')
    m.leaves(x, y, z+.225*size, .118*size, ('cypress', 'leafA', 'leafC'), .93, 65, .04*size)
    for i in range(7):
        a = i*tau/7
        m.ball(x+.095*size*cos(a), y+.095*size*sin(a), z+(.25+.035*(i%2))*size, .026*size, blossom)


def shop(m, rect, x, width, colour):
    u = x-rect[0]
    m.on(rect, 'f', u-width/2, u+width/2, .05, .37, 0, .013, 'void')
    m.on(rect, 'f', u-width/2, u+width/2, 0, .126, 0, .125, 'beam')
    m.awning(rect, 'f', u, width+.045, .436, .19, colour, 'cream2')
    for i, pot in enumerate(('terra', 'glaze', 'redSlip')):
        jar(m, x+(i-1)*.124, rect[1]-.079, .127, (.68, .94, .72)[i], pot)


def comfortable(m):
    m.ground(2, 'pave')
    # Leave an open stair along the west wall. The two shops still flank
    # the door at (0, -.78). Upper rooms step back towards the court.
    base = (-.59, -.78, .83, .84)
    room(m, base, 0, .49, 'honey')
    entry(m, base, .59, .22, .35)
    for x in (-.16, .16):
        m.column(x, -.909, .012, .458, .025, 'chalk')
    m.box(-.209, -.957, .384, .202, -.893, .426, 'chalk')
    shop(m, base, -.365, .39, 'indigo')
    shop(m, base, .474, .47, 'madder')
    for i in (.27, .73, 1.19):
        opening(m, base, 'r', i, .185)
    for i in (.31, 1.12):
        opening(m, base, 'b', i, .174)
    entry(m, base, .83, .18, .32, side='b')
    upper = (-.59, -.55, .81, .73)
    room(m, upper, .49, .977)
    for side in ('r', 'l', 'b'):
        for i in ((.736, 1.04) if side == 'l' else (.24, .65, 1.04)):
            opening(m, upper, side, i, .615, shutter='redWash')
    for i in (.27, .72, 1.135):
        opening(m, upper, 'f', i, .568, .19, .29, 'peacock')
    balcony(m, -.54, .77, -.55, .505, .34, 'indigo')
    stair(m, -.937, -.596, -.742, .15, .017, .51, -.925)
    m.box(-.936, .15, .465, -.58, .54, .512, 'wood')
    for y in (.16, .51):
        m.pole(-.91, y, .49, .031, 'beam')
    entry(m, upper, .385, .18, .312, side='l', z=.51)
    high = (-.56, -.49, .21, .71)
    room(m, high, .977, 1.495, 'honey', 'beam')
    for side in 'fb':
        for u in (.21, .55):
            opening(m, high, side, u, 1.13, .146, .224, 'madder')
    for side in 'lr':
        for u in (.26, .65, .987):
            opening(m, high, side, u, 1.132, .15, .22)
    roof(m, high, 1.49, .249, 'red', 'y', 'honey', .111)
    roof(m, (.214, -.53, .81, .73), .987, .173, 'old', 'y', over=.072)
    # A short run of tiles protects the timber balcony.
    cover(m, (-.636, -.928, .911), (.86, -.928, .911), (-.636, -.505, 1.09), 'red')
    for x in (-.516, .726):
        m.pole(x, -.871, .938, .026, 'beam', .51)
    # A planted window box, the dyer's blue hanging and its woven hem.
    m.on(high, 'l', .155, .749, 1.072, 1.14, 0, .129, 'beam')
    for j in range(5):
        m.leaves(-.63, .087+j*.096, 1.164, .068, ('leafB', 'leafA', 'leafC'), .8, 24, .032)
        m.ball(-.678, .088+j*.096, 1.19, .026, 'flower')
    m.on(upper, 'l', .82, 1.102, .429, .635, .051, .067, 'indigo')
    m.on(upper, 'l', .82, 1.102, .457, .49, .067, .071, 'saffron')
    m.cypress(-.755, .696, 1.018, .131)
    plant(m, -.759, -.849, .013, .84)
    plant(m, .712, -.816, .52, .68, 'saffron')


def handsome(m):
    m.ground(2, 'pave', inset=.06)
    rear = (-.82, -.12, .82, .82)
    room(m, rear, 0, 1.55)
    entry(m, rear, 1.17, .21, .33)
    entry(m, rear, .82, .17, .3, side='b')
    # Two arcades and a narrower fourth storey leave a planted terrace.
    for i in range(3):
        z = .15+.484*i
        for side in 'rl':
            for u in (.218, .627):
                opening(m, rear, side, u, z, .166, .226, 'verdigris')
        for u in (.228, .618, 1.03, 1.414):
            if i or abs(u-.82) > .3:
                opening(m, rear, 'b', u, z, shutter='verdigris')
        if i:
            for u in (.81, 1.17, 1.493):
                opening(m, rear, 'f', u, z-.063, .183, .29)
            balcony(m, -.135, .797, -.12, z-.14, .236, 'madder', True)
            for x in (-.097, .337, .736):
                m.column(x, -.305, z-.14, z+.34, .028, 'chalk')
        for side in 'frbl':
            length = 1.64 if side in 'fb' else .94
            m.on(rear, side, 0, length, z+.285, z+.339, 0, .035, 'redWash')
            m.on(rear, side, 0, length, z+.332, z+.368, 0, .057, 'chalk')
    high = (-.76, -.113, .289, .796)
    room(m, high, 1.55, 2.013, 'plaster', 'madder')
    for side in 'frbl':
        for u in (.244, .646):
            opening(m, high, side, u, 1.657, .17, .217, 'redWash')
    roof(m, high, 2.014, .257, 'new', over=.114)
    wing = (-.82, -.78, -.14, -.121)
    room(m, wing, 0, 1.028, 'honey')
    shop(m, wing, -.48, .48, 'peacock')
    for side in 'lr':
        opening(m, wing, side, .326, .18, .152, .18, 'verdigris')
        opening(m, wing, side, .326, .631, .192, .244, 'verdigris')
    opening(m, wing, 'f', .336, .582, .222, .301, 'madder')
    balcony(m, -.79, -.186, -.78, .532, .169, 'peacock', True)
    roof(m, wing, 1.029, .21, 'red', 'y', 'honey', over=.074)
    # Gate posts still centre on .35, with a clear walk to the inner door.
    for x0, x1 in ((-.14, .2), (.5, .82)):
        m.lowwall((x0, -.75), (x1, -.75), .199, 'plaster')
    m.lowwall((.8, -.75), (.8, -.126), .2, 'plaster')
    for x in (.2, .5):
        m.column(x, -.75, .012, .382, .048, 'chalk')
        m.ball(x, -.75, .42, .049, 'bronzeL')
    m.box(.219, -.76, .02, .481, -.739, .255, 'beam')
    m.box(.168, -.792, .291, .532, -.708, .338, 'chalk')
    m.cypress(.678, -.526, 1.14, .118)
    plant(m, .024, -.59, .014, .976, 'saffron')
    climber(m, rear, 'l', .858, .168, .033, 1.342, 282, 'flower')
    climber(m, wing, 'l', .068, .128, .039, .886, 176, 'flower')
    m.on(rear, 'l', .199, .714, .917, 1.144, .044, .079, 'madder')
    for u in (.246, .596):
        m.on(rear, 'l', u, u+.038, .917, 1.144, .079, .085, 'saffron')
    for y in (-.07, .71):
        for x in (.34, .781):
            m.column(x, y, 1.55, 1.939, .027, 'chalk')
    for j in range(7):
        y = -.133+j*.145
        m.box(.236, y, 1.923, .89, y+.05, 1.98, 'beam')
    for x in (.341, .786):
        m.box(x-.023, -.18, 1.882, x+.023, .819, 1.928, 'woodL')
    for j in range(5):
        m.leaves(.719, .023+j*.156, 2, .132, ('cypress', 'leafA', 'leafC'), .55, 42, .043)
    plant(m, .635, .435, 1.551, .874)
    balcony(m, -.055, .782, -.123, 1.553, .29, 'madder', True)


def decent(m):
    m.ground(2, 'gravel', .017)
    base = (-.8, -.76, .507, .261)
    room(m, base, 0, .515, 'honey')
    entry(m, base, .8, .2, .34)
    shop(m, base, -.444, .462, 'madder')
    opening(m, base, 'f', 1.125, .171, shutter='peacock')
    for side in 'rl':
        for u in (.278, .681):
            opening(m, base, side, u, .182, .136, .187)
    upper = (-.8, -.532, .503, .26)
    room(m, upper, .515, 1.016)
    for u in (.212, .62, 1.053):
        opening(m, upper, 'f', u, .612, .162, .247, 'peacock')
    for side in 'rlb':
        opening(m, upper, side, .379, .643, .188, .194, 'woodL')
    roof(m, upper, 1.016, .284, 'old', over=.096)
    balcony(m, -.752, .477, -.532, .536, .308, 'madder')
    stair(m, .552, .869, -.718, .049, .02, .541, .853)
    m.on(upper, 'f', .239, .471, .471, .727, .319, .338, 'peacock')
    m.on(upper, 'f', .239, .471, .506, .536, .338, .343, 'cream2')
    m.box(.496, .049, .496, .869, .294, .541, 'beam')
    m.pole(.816, .243, .53, .03, 'beam')
    entry(m, upper, .684, .164, .317, 'r', .54)
    wing = (-.8, .262, -.126, .8)
    room(m, wing, 0, .517, 'honey')
    m.thatch(*wing, .517, .27, 'y', 'honey', .067, ('thatch', 'thatchD'), 4)
    m.cypress(.622, .674, 1.15, .134)
    climber(m, base, 'f', 1.253, .096, .07, .49, 95, 'flower')
    m.lowwall((.8, .33), (.8, .824), .135, 'honey')
    m.lowwall((-.125, .824), (.8, .824), .135, 'honey')
    plant(m, .291, .548, .012, 1.23)
    plant(m, .262, -.873, .014, .846)
    m.basket(-.712, -.83, .015, 1.27, 'saffron')


def watch(m):
    m.ground(2, 'pave', inset=.11)
    house = (-.82, -.3, .82, .8)
    room(m, house, 0, .595)
    entry(m, house, 1.2, .28, .42)
    for u in (.84, 1.496):
        opening(m, house, 'f', u, .202, .123, .211)
    for side in 'lr':
        for u in (.234, .556, .872):
            opening(m, house, side, u, .215, .116, .218)
    roof(m, house, .593, .297, 'old', painted=True)
    # A stone shaft, a timber signal gallery and a shaded place to keep watch.
    tower = (-.8, -.76, -.14, -.1)
    room(m, tower, 0, 1.765, 'plaster', 'brickD')
    for z in (.466, 1.269):
        m.box(-.832, -.793, z, -.108, -.067, z+.063, 'redWash')
        m.box(-.856, -.812, z+.061, -.084, -.046, z+.094, 'chalk')
    for side in 'flrb':
        for z in (.676, 1.433):
            opening(m, tower, side, .326, z, .147, .211, 'madder')
    balcony(m, -.878, -.055, -.76, 1.068, .18, 'indigo')
    for x in (-.913, -.021):
        for y in (-.877, .016):
            m.rod((-.47+.67*(x+.47), -.43+.67*(y+.43), 1.451),
                  (x, y, 1.811), .035, m='beam', n=5)
            m.column(x, y, 1.81, 2.329, .042, 'beam', 'bronzeL')
    m.box(-.957, -.913, 1.752, .019, .06, 1.82, 'beam')
    m.box(-.954, -.91, 1.802, .015, .057, 1.832, 'woodL')
    deck = (-.907, -.87, -.032, .01)
    for side in 'flrb':
        for u in (.077, .277, .476, .674, .8):
            m.on(deck, side, u-.016, u+.016, 1.824, 2.036, 0, .032, 'beam')
        m.on(deck, side, 0, .875, 1.997, 2.041, 0, .051, 'redWash')
        m.on(deck, side, 0, .875, 2.036, 2.06, 0, .061, 'woodL')
        m.on(deck, side, .274, .599, 1.573, 1.974, .048, .078, 'indigo')
        m.on(deck, side, .274, .599, 1.61, 1.65, .078, .087, 'saffron')
        # A painted lamp and its flame, the mark of the night watch.
        m.on(deck, side, .37, .499, 1.711, 1.755, .078, .092, 'lip')
        m.on(deck, side, .336, .539, 1.755, 1.796, .078, .092, 'saffron')
        m.on(deck, side, .388, .477, 1.796, 1.878, .078, .092, 'chalk')
        m.on(deck, side, .41, .448, 1.878, 1.928, .078, .092, 'chalk')
    roof(m, deck, 2.354, .246, 'bronze', 'x', 'redWash', .067, True)
    # A projecting crossbeam supports a bronze alarm bell and its pull rope.
    m.rod((-.066, -.757, 2.218), (.323, -.757, 2.218), .026, m='beam')
    m.pole(.258, -.757, 2.22, .009, 'iron', 2.141)
    m.turn(.258, -.757, 1.981, [(.101, 0), (.074, .041), (.062, .135), (.018, .167)], 'bronzeL')
    m.ball(.258, -.757, 1.969, .032, 'lip')
    m.pole(.258, -.757, 1.961, .007, 'rope', 1.427)
    # The standard has a straight crossbar and a hanging rectangular vexillum.
    m.pole(-.779, -.047, 3.047, .016, 'woodD', 2.266)
    m.rod((-.943, -.047, 2.942), (-.461, -.047, 2.942), .017, m='bronzeL')
    m.box(-.741, -.062, 2.595, -.495, -.033, 2.937, 'madder')
    m.box(-.744, -.067, 2.61, -.492, -.027, 2.657, 'saffron')
    m.ball(-.779, -.047, 3.047, .036, 'lip')
    for x in (.12, .656):
        plant(m, x, -.439, .012, .83)
    for x in (.654, .824):
        m.rod((x, -.841, .016), (x, -.352, .685), .019, m='beam')
    for i in range(7):
        y, z = -.817+.069*i, .049+.095*i
        m.rod((.65, y, z), (.833, y, z), .014, m='woodL')
    for i in range(3):
        x = -.716+i*.162
        m.turn(x, -.859, .016, [(.051, 0), (.073, .126), (.06, .126), (.046, .044)], 'woodL')
        m.cyl(x, -.859, .086, .11, .069, m='iron')
        m.cyl(x, -.859, .115, .121, .059, m='water')
    m.box(.213, -.71, .015, .557, -.381, .051, 'stone')
    m.box(.239, -.536, .051, .536, -.381, .089, 'chalk')


def kiln(m):
    m.ground(2, 'earth', .038)
    x, y = -.43, .42
    town.potters_kiln(m, x, y, .45, 1, 'cream')
    # The flue stays on the game's smoke pin (-.43, .42, .8).
    m.cyl(x, y, .7, .794, .127, .12, 'soffit', 16)
    m.cyl(x, y, .778, .804, .129, m='brickD', n=16)
    m.cyl(x, y, .804, .807, .094, m='void', n=16)
    m.cyl(x, y, .807, .81, .046, m='fire', n=16)
    for i in range(4):
        angle = .255+i*.204
        r = .442*cos(angle)
        m.cyl(x, y, .248+.415*sin(angle), .265+.415*sin(angle), r+.009, r, 'stone', 28)
    m.box(-.554, -.192, .02, -.306, -.172, .233, 'void')
    for i in range(3):
        m.turn(-.497+i*.065, -.201, .023, [(.038, 0), (.032, .05), (.003, .127-.029*(i%2))], 'fire')
    m.logs(-.898, -.479, -.561, 4, 3, .042)
    m.lowwall((-.93, .93), (.911, .93), .249, 'plaster')
    m.lowwall((.911, .93), (.911, -.271), .241, 'plaster')
    # The open end of a drying shed faces the potter, with a second
    # row of hot ware out in the sun, clear of the cart entrance.
    for u in (.154, .82):
        for v in (.108, .791):
            m.pole(u, v, .772, .034, 'beam')
        m.rod((u, .108, .486), (u, .397, .797), .023, m='woodL')
    m.box(.137, .766, .027, .844, .807, .735, 'beam')
    roof(m, (.133, .092, .847, .806), .788, .187, 'wood', 'y', 'wood', .076)
    for j in range(3):
        z = .097+.21*j
        m.box(.167, .447, z-.036, .827, .744, z, 'woodL')
        for i in range(4):
            jar(m, .249+i*.16, .536, z, .95, ('cream2', 'terra', 'redSlip')[j], 'chalk')
    m.rod((.131, .068, .731), (.894, .068, .731), .035, m='beam')
    for i in range(4):
        jar(m, .232+i*.156, .214, .021, 1.154, 'cream', 'redSlip')
    m.box(.593, .052, .448, .796, .082, .747, 'indigo')
    m.box(.59, .043, .487, .799, .056, .514, 'saffron')
    for x, y, size, colour in ((-.779, -.782, 1.75, 'terra'), (-.548, -.787, 1.38, 'glaze'),
                               (-.341, -.677, 1.88, 'redSlip'), (.691, -.666, 1.46, 'terra')):
        jar(m, x, y, .018, size, colour)
    m.plates(.793, -.834, .016, 7, 1.426, 'cream')
    m.plates(.526, -.782, .016, 4, 1.38, 'redSlip')
    m.box(-.215, -.929, .012, .116, -.699, .043, 'stone')
    people.put(m, work.turnpot, *town.WHEEL, .012, p=.333)
    for i in range(5):
        m.leaves(.862, .192+i*.128, .536+i*.062, .091, ('leafB', 'leafA', 'leafC'), 1.4, 42, .038)


def goods(m):
    m.ground(1, 'pave', inset=.031)
    rect = (-.44, -.16, .44, .44)
    room(m, rect, 0, .584, 'honey', 'glaze')
    entry(m, rect, .44, .2, .43, side='b', depth=.059)
    for side in 'lr':
        opening(m, rect, side, .34, .209, .185, .229, 'madder')
    m.on(rect, 'f', .039, .843, .014, .519, 0, .028, 'void')
    m.thatch(*rect, .609, .258, 'x', 'honey', .039, ('thatch', 'thatchD'), 4)
    for x in (-.38, -.144, .125, .38):
        m.rod((x, -.218, .59), (x, .14, .91), .014, m='straw')
        m.rod((x, .14, .91), (x, .482, .59), .014, m='straw')
    m.rod((-.49, .14, .899), (.49, .14, .899), .034, m='woodL')
    # Put the display under the roll of canvas, not flush with the shop wall.
    for i in range(7):
        a, b = -.455+i*.13, -.325+i*.13
        m.add([(a, -.17, .588), (b, -.17, .588), (b, -.48, .479), (a, -.48, .479),
               (a, -.48, .42), (b, -.48, .42)], [(0, 3, 2, 1), (3, 4, 5, 2)],
              'peacock' if i%2 == 0 else 'cream2')
    m.rod((-.475, -.481, .424), (.479, -.481, .424), .014, m='saffron')
    for x in (-.435, .434):
        m.pole(x, -.449, .504, .018, 'beam')
        m.rod((x, -.445, .29), (x, -.211, .516), .015, m='woodL')
    m.box(-.421, -.297, 0, .399, -.181, .183, 'beam')
    m.box(-.422, -.33, .157, .414, -.189, .194, 'woodL')
    for i in range(4):
        jar(m, -.341+i*.167, -.248, .197, .919+(i%2)*.23, 'cream' if i%2 else 'redSlip')
    for x, k, colour in ((-.34, 1.87, 'glaze'), (-.116, 1.43, 'cream'),
                          (.087, 1.98, 'redSlip'), (.312, 1.68, 'glaze')):
        jar(m, x, -.401, .019, k, colour, 'madder' if colour == 'cream' else 'lip')
    jar(m, .408, -.225, .021, 1.15, 'cream', 'madder')
    m.plates(.322, -.247, .194, 5, 1.05, 'redSlip')
    # A blue vessel above the rack makes the trade legible from the side.
    m.pole(-.421, -.181, .947, .023, 'beam')
    m.rod((-.421, -.189, .927), (-.397, -.49, .927), .023, m='beam')
    m.pole(-.403, -.414, .935, .009, 'rope', .851)
    jar(m, -.403, -.414, .638, 1.234, 'glaze')
    m.cypress(.369, .391, 1.142, .091)


def shrine(m):
    from beauty import flame, garland
    from homes import statue
    m.ground(1, 'pave', inset=.04)
    for i, material in enumerate(('stone2', 'stone', 'chalk')):
        w = .411-.032*i
        m.box(-w, -.256+i*.056, .018+i*.056, w, .415-i*.012, .074+i*.056, material)
    m.box(-.298, .129, .185, .298, .368, .77, 'redWash')
    m.box(-.215, .118, .186, .215, .133, .723, 'void')
    statue(m, 0, .045, .186, 'lip', 1.192)
    for x in (-.285, .285):
        for y in (-.091, .287):
            m.column(x, y, .184, .771, .045, 'chalk', 'stone')
            m.cyl(x, y, .669, .709, .047, m='lip')
    m.box(-.356, -.157, .751, .356, .396, .842, 'chalk')
    m.box(-.362, -.16, .782, .362, .399, .818, 'madder')
    roof(m, (-.357, -.152, .357, .389), .864, .211, 'bronze', 'y', 'indigo', .071, True)
    for x in (-.384, .384):
        m.rod((x, -.213, .839), (0, -.213, 1.089), .029, m='chalk', n=6)
        m.ball(x, -.214, .893, .046, 'lip', 1.35)
    m.ball(0, -.178, .933, .055, 'lip')
    m.turn(0, -.207, 1.111, [(.042, 0), (.062, .024), (.034, .097), (.004, .154)], 'bronzeL')
    garland(m, (-.291, -.157, .746), (.291, -.157, .746), .109, 16)
    for x, k in ((-.347, .94), (.36, .843)):
        plant(m, x, -.333, .016, k)
    m.cypress(.365, .32, 1.341, .096)
    m.cyl(0, -.36, .021, .22, .08, .066, 'stone')
    m.cyl(0, -.36, .21, .258, .102, m='chalk')
    m.turn(0, -.36, .258, [(.045, 0), (.094, .046), (.082, .056)], 'bronze')
    flame(m, 0, -.36, .307, 1.526)

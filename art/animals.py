# Animals. Each has 4 pictures at rest and 4 of a walk ("_walk"), or 4 of a flight. They look to -y.
import math
from dataclasses import dataclass
from mathutils import Vector
from kit import S
import figure_finish as finish
from sizes import FIGURE, TALL
from people import bend, body, burden, cart_wheel, good, loft, ox, person, put, walk

S.update({
 'bristle': ('#6a584a', '#43372f', 30, ''), 'bristleL': ('#8d7865', '#6d5a4a', 24, ''), 'snout': ('#d3a08c', '#b9836f', 9, ''), 'boar': ('#6b5440', '#4a392c', 24, ''), 'hide': ('#a9754a', '#8a5c39', 9, ''), 'hideL': ('#d8bd97', '#bfa27b', 9, ''), 'hare': ('#a78a66', '#86694a', 16, ''),
 'oxW': ('#e3d8c0', '#c9bb9c', 7, ''), 'oxWD': ('#c3b496', '#a6977a', 7, ''), 'shorn': ('#d5c5a2', '#c1b08c', 5, ''), 'ewe': ('#57483c', '#43372e', 9, ''), 'face': ('#8a7866', '#6f5f50', 9, ''), 'ink': ('#2f3a4c', '#222b3a', 9, ''), 'gullW': ('#f3f0e8', '#dcd9d0', 9, ''), 'gullG': ('#9aa5ac', '#7f8a92', 9, ''), 'dove': ('#b3aca8', '#948d8a', 9, ''), 'duckG': ('#3f6650', '#2f4f3e', 9, ''), 'duckB': ('#a08c74', '#80705c', 12, ''),
})
frame = lambda p: round(p * 4) % 4

# All dimensions below are fractions of standing shoulder height. The origin
# stays under the withers, even when the head comes down to graze.
@dataclass(frozen=True)
class Stock:
    height: float
    hip: float           # distance behind withers
    width: float         # half breadth of the ribs
    depth: float         # back to brisket
    hock: float
    stance: float        # half distance between feet
    shin: float          # lower leg radius
    cycle: float = .5 / FIGURE  # model units travelled in two steps

OX = Stock(.42, .85, .253, .57, .29, .144, .037)
DONKEY = Stock(.35, .81, .21, .46, .31, .123, .034)
MILL = Stock(.446, .81, .21, .46, .31, .123, .034, math.tau*.67/6)
MULE = Stock(.395, .82, .234, .475, .31, .136, .036)
SHEEP = Stock(.208, .78, .29, .58, .27, .16, .044)
GOAT = Stock(.216, .82, .21, .46, .31, .143, .044)
PIG = Stock(.178, .99, .32, .649, .275, .159, .058)
BOAR = Stock(.215, .926, .291, .61, .26, .154, .051)
DEER = Stock(.25, .716, .172, .39, .33, .108, .033)
STAG = Stock(.252, .745, .189, .436, .33, .113, .034)
DOG = Stock(.157, .848, .205, .482, .28, .122, .052)
WOLF = Stock(.215, .824, .208, .445, .31, .129, .049)
RIGHT = Vector((1, 0, 0))
UP = Vector((0, 0, 1))

def step(stock, p, side, rear, moves):
    # Two cycles per tile. The fixed contacts use distance, not a sine wave.
    if not moves: return (.036 * side * (-1 if rear else 1), 0)
    beat = (.5 if side > 0 else 0) + ((.25 if stock == OX else .5) if not rear else 0)
    phase = (p - beat) % 1
    support = .625 if stock == OX else .5
    if stock not in (OX, DONKEY, MILL): phase = (phase+.125) % 1
    travel = stock.cycle / stock.height
    if phase <= support: return (travel * (phase - support/2), 0)
    swing = (phase-support) / (1-support)
    return (travel * support/2 * math.cos(math.pi*swing)**3, math.sin(math.pi*swing))

def joints(stock, p, side, rear, moves):
    target, fold = step(stock, p, side, rear, moves)
    travel = max(-.18, min(.18, target))
    x = side * stock.stance
    y = stock.hip if rear else 0
    lift = (.103 if stock == OX else .14) * fold
    toe = Vector((x, y + travel, lift))
    fetlock = toe + Vector((0, .027, .117))
    # The long lower bone swings from the wrist or hock. Its length stays
    # fixed. The fore hoof folds back under the wrist on the return stroke.
    if rear:
        root = Vector((x, y + travel * .09, .764 + .017 * fold))
        joint_z, resting, swing = stock.hock, .087, .035
        lengths, hint = (.26, .326), (0, -1, 0)
    else:
        root = Vector((x, -.092 + travel * .18, .735 + .026 * fold))
        joint_z, resting, swing = .326, -.026, -.112
        lengths, hint = (.218, .277), (0, 1, 0)
    dy = resting - .31 * travel + swing * fold
    dz = math.sqrt((joint_z - .117)**2 + resting**2 - dy**2)
    joint = fetlock + Vector((0, dy, dz))
    middle, end = bend(root, joint, *lengths, hint)
    assert (end - joint).length < 1e-5, (stock, side, rear, p, 'out of reach')
    # At full extension the shoulder and hip follow the stride. Distribute
    # the remaining reach linearly so no knee can turn inside out.
    for point in (root, middle, joint, fetlock, toe):
        point.y += (target - travel) * (1 - (point.z - lift))
    return root, middle, joint, fetlock, toe

def hoof(m, stock, toe):
    # A flat sole, forward toe and sloping pastern. Only the larger cloven
    # hoof has room for a cleft in the reduced picture.
    width = max(.047, stock.shin * 1.35)
    bottom = toe - Vector((0, .014, 0))
    if stock == OX:
        for side in (-1, 1):
            offset = RIGHT * (.027 * side)
            loft(m, [(bottom + offset, .025, .065, 0),
                     (toe + offset * .74 + UP * .064, .023, .044, 0)], 'dark', RIGHT, Vector((0, 1, 0)), 7)
    else:
        loft(m, [(bottom, width, .071, 0), (toe + UP * .069, width * .81, .045, 0)],
             'dark', RIGHT, Vector((0, 1, 0)), 8)

def paw(m, toe, coat):
    loft(m, [(toe-Vector((0,.027,0)), .069, .103, 0), (toe+UP*.058, .078, .109, 0),
             (toe+UP*.109, .047, .067, 0)], coat, RIGHT, Vector((0,1,0)), 8)

def limb(m, stock, side, rear, points, coat, legs):
    root, middle, joint, fetlock, toe = points
    r = stock.shin
    # The scapula and haunch overlap the ribs high up. Taper into a
    # backward elbow in front and a forward stifle behind.
    blade = root + Vector((-root.x * .2, .02 if rear else .122, .131 if rear else .157))
    muscle = .165 if rear else .128
    wide = stock.width * (.41 if stock == SHEEP else .51)
    if coat == 'shorn':
        wide *= .69
        muscle *= .77
        blade.z -= .058
    if stock in (DEER, STAG):
        muscle *= .81
        wide *= .81
    if stock == OX:
        # A low brisket and a broad plane of muscle above the elbow give
        # the forequarters weight even when the beam hides the withers.
        if rear:
            blade.z = .854
            muscle = .142
            wide -= .012
        else:
            wide += .041
            muscle = .183
    loft(m, [(middle, r * 1.8, r * 2.15, 0),
             (middle.lerp(root, .49), wide * .93, muscle, 0),
             (root, wide, muscle * 1.11, 0),
             (blade, wide * .77, muscle * .69, 0),
             (blade + UP * .047, wide * .4, muscle * .34, 0)], coat, RIGHT, Vector((0, 1, 0)), 10, dye=finish.muscle(coat, rear))
    calf = middle.lerp(joint, .39)
    m.rod(middle, calf, r * 1.74, r * 1.58, legs, 8)
    m.rod(calf, joint, r * 1.58, r * 1.07, legs, 8)
    m.ball(*joint, r * 1.25, legs, 1.12, 7)
    m.rod(joint, fetlock, r, r * .94, legs, 7)
    m.ball(*fetlock, r * 1.09, legs, 1, 7)
    m.rod(fetlock, toe + UP * .045, r, r * 1.12, legs, 7)
    if stock in (DOG, WOLF): paw(m, toe, 'furL' if stock == DOG else 'wolfP')
    else: hoof(m, stock, toe)

def spine(m, stock, coat, shorn):
    # Read across the spine from breast to tail. The second height in
    # each section is the underside. A hollow flank separates hip and rib.
    h, d, w = stock.hip, stock.depth, stock.width
    fleece = .058 if shorn else 0
    rows = [(-.146, .874, 1.07-d, .59), (0, 1, 1-d, .94),
            (h*.38, .968, .999-d, 1), (h*.68, .941, 1.083-d, .8),
            (h, .979, 1.048-d, .95), (h+.137, .933, 1.074-d, .78),
            (h+.196, .862, 1.146-d, .42)]
    if stock in (DOG, WOLF, DEER, STAG):
        rows = [(-.161, .873, 1.074-d, .51), (0, 1, 1-d, .931),
                (h*.28, .982, 1-d, 1), (h*.64, .936, 1.137-d, .71),
                (h, .969, 1.096-d, .91), (h+.161, .853, 1.188-d, .58)]
    if stock in (PIG, BOAR):
        rump = .884 if stock == BOAR else .96
        rows = [(-.187, .837, 1.074-d, .633), (.063, 1, 1-d, .976),
                (h*.431, .99, .977-d, 1), (h*.743, rump+.023, 1.026-d, .955),
                (h, rump, 1.035-d, .912), (h+.204, rump-.132, 1.14-d, .5)]
    if stock == OX:
        rows = [(-.174, .888, .463, .69), (0, 1, .403, 1), (.19, .995, .415, 1.04),
                (.4, .989, .431, 1.01), (.63, .971, .518, .76), (h, .963, .492, .91),
                (h+.11, .926, .53, .74), (h+.174, .846, .603, .45)]
    if shorn:
        # Two long, sloping shear passes across a close-clipped barrel.
        # The dark cheek, lower legs and all four footfalls stay the same.
        rows = [(-.138,.855,.57,.61), (0,.975,.45,.93), (.206,.97,.444,1),
                (.29,.968,.45,.99), (.49,.955,.49,.9), (.576,.961,.52,.86),
                (h,.977,.514,.91), (h+.16,.91,.59,.65)]
    mark = {OX:'salt', DONKEY:'stripe', MILL:'stripe', MULE:'stripe', DOG:'saddle', GOAT:'mantle'}.get(stock)
    # A slight rake follows the last rib. It gives the shadow before
    # the hip an oblique edge, even in the small side views.
    rake = .32 if shorn or stock == OX else 0
    loft(m, [(Vector((0, y, (z+b)/2)), w*width - fleece, (z-b)/2 - fleece, 0)
             for y, z, b, width in rows], coat, RIGHT, Vector((0,rake,-1)), 12,
         dye=finish.ribcage(coat, mark))
    if stock == SHEEP and not shorn:
        # A scalloped edge that still reads at thirteen pixels. Keep the
        # darker cheek and lower legs clear of the fleece.
        for i, y in enumerate((.015, .224, .44, .651, .799)):
            m.ball(0, y, .88, .163, coat, 1.08 if i % 2 else 1, 8)
            for side in (-1, 1):
                m.ball(side*.173, y, .717, .155, 'woolD' if i in (1, 3) else coat, 1.39 if i % 2 else 1.23, 8)
                m.ball(side*.208, y-.024, .79, .124, coat, 1.18, 8)

def taper(m, start, end, rows, mt, dye=None):
    # Oval sections perpendicular to the neck or skull axis.
    back = (end - start).normalized().cross(RIGHT)
    loft(m, [(start.lerp(end, t), width, depth, 0) for t, width, depth in rows], mt, RIGHT, back, 10, dye=dye)

def horn(m, side, points, mt, tip):
    points = [(Vector((side*x, y, z)), r) for x, y, z, r in points]
    for i, ((a, r), (b, s)) in enumerate(zip(points, points[1:])):
        m.rod(a, b, r, s, tip if i == len(points)-2 else mt, 7)
        if i: m.ball(*a, r, mt, 1, 7)

def ox_head(m, coat, dark, nod):
    # The neck meets the withers in one line just under the yoke. The
    # narrow fold hangs below the throat, clear of the legs.
    neck = [(-.421, .928+nod, .723+nod, .104), (-.285, .971+nod*.5, .62+nod, .149),
            (-.125, .987, .535, .172), (.035, .996, .538, .183)]
    loft(m, [(Vector((0, y, (z+b)/2)), w, (z-b)/2, 0) for y, z, b, w in neck], coat, RIGHT, -UP, 12)
    loft(m, [(Vector((0, y, z)), .046, r, 0) for y, z, r in
             ((-.37, .702+nod, .052), (-.247, .614, .095), (-.16, .579, .082), (-.074, .576, .047))],
         dark, RIGHT, -UP, 8)
    poll = Vector((0, -.405, .862+nod))
    nose = Vector((0, -.665, .61+nod))
    taper(m, poll, nose, [(-.21, .081, .078), (.08, .141, .145), (.43, .122, .138),
                          (.78, .09, .088), (1, .098, .064)], coat)
    taper(m, poll, nose, [(.81, .1, .082), (1, .12, .09), (1.1, .103, .066)], 'face')
    # A single reflected plane between the nostrils, tied to the muzzle.
    m.rod(nose + Vector((-.057,-.073,.043)), nose + Vector((.057,-.073,.043)),
          .023, .017, 'furL', 7)
    for s in (-1, 1):
        m.rod(poll + Vector((s*.092, .04, -.03)), poll + Vector((s*.247, .097, -.066)), .048, .022, dark, 7)
        m.rod((s*.139,-.493,.789+nod),(s*.165,-.246,.886+nod),.019,.025,'leather',7)
        m.ball(s*.164,-.281,.869+nod,.031,'bronzeL',1,7)
        m.ball(s*.119, -.504, .847+nod, .022, 'dark', .83, 7)
        m.ball(s*.063, -.71, .632+nod, .02, 'dark', .74, 6)
        # Sweep wide first, then curl the dark outer third up and forward.
        horn(m, s, [(.073, -.421, .944+nod, .068), (.205, -.404, .979+nod, .053),
                    (.314, -.397, 1.055+nod, .047), (.374, -.403, 1.168+nod, .041),
                    (.356, -.421, 1.275+nod, .035), (.191, -.486, 1.468+nod, .019)], 'trim', 'dark')

def donkey_head(m, coat, light, nod, mule):
    base = Vector((0, .036, .793))
    if mule: nod += .121
    poll = Vector((0, -.348 if mule else -.308, 1.138+nod))
    nose = Vector((0, -.66 if mule else -.614, .837+nod))
    taper(m, base, poll, [(0, .156, .207), (.4, .127, .171), (.91, .095, .124), (1, .083, .098)], coat)
    crest = poll + Vector((0, .053, .128))
    m.rod((0, .06, .975), crest, .034, .047, 'hair', 7)
    m.rod((0, .061, 1.007), crest + UP*.035, .019, .025, 'face', 6)
    taper(m, poll, nose, [(-.17, .086, .091), (.08, .125, .152), (.44, .103, .13),
                          (.8, .075, .085), (1, .076, .071)], coat)
    taper(m, poll, nose, [(.74, .079, .091), (.98, .089, .09), (1.1, .071, .06)], light)
    for s in (-1, 1):
        ear = poll + Vector((s*.06, .01, .083))
        tip = ear + Vector((s*.079, .069+s*.033, .239 if mule else .302))
        taper(m, ear, tip, [(0, .031, .028), (.56, .046, .044), (1, .012, .018)], coat)
        m.rod(ear + Vector((0, -.032, .046)), tip + Vector((0, -.026, -.037)), .021, .01, 'hair', 6)
        m.rod((s*.112,poll.y-.046,poll.z-.053),(s*.096,nose.y+.043,nose.z+.044),.019,None,'leather',7)
        m.ball(s*.115,poll.y-.063,poll.z-.066,.029,'bronzeL',1,7)
        m.ball(s*.111, poll.y-.105, 1.116+nod, .023, 'dark', 1, 6)
        m.ball(s*.052, nose.y-.046, .861+nod, .021, 'face', 1, 6)

def flock_head(m, stock, coat, raised):
    goat = stock == GOAT
    base = Vector((0, .014, .797))
    poll = Vector((0, -.416 - .115 * math.sin(math.pi * raised), .311 + (.803 if goat else .607) * raised))
    nose = poll + Vector((0, -.237 - .042 * raised, -.204 + .035 * raised))
    n = .78 if coat == 'shorn' else 1
    face = 'ewe' if coat == 'shorn' else 'face' # short wool is paler than the grass: the dark head and legs give the outline
    taper(m, base, poll, [(0, .179*n, .184*n), (.42, .155*n, .17*n), (.99, .107, .118)], coat)
    taper(m, poll, nose, [(-.19, .093, .091), (.12, .13, .142), (.62, .096, .114),
                          (1, .082, .076)], coat if goat else face)
    m.ball(*nose, .078, 'face' if goat else 'hair', .76, 8)
    if goat:
        jaw = nose + Vector((0, .106, -.019))
        m.rod(jaw, jaw + Vector((0, .025, -.059 - .119*raised)), .063, .031, 'brim', 7)
    for s in (-1, 1):
        m.ball(*(poll + Vector((s*.106, -.102, -.018))), .033, 'dark', .84, 6)
        m.rod(poll + Vector((s*.077, .031, .008)), poll + Vector((s*.239, .086, -.043)),
              .049, .021, coat if goat else face, 6)
        y, z = poll.y, poll.z
        if goat:
            horn(m, s, [(.061, y, z+.092, .046), (.084, y+.049, z+.23, .041),
                        (.109, y+.182, z+.355, .036), (.122, y+.268, z+.39, .023)], 'hair', 'dark')
        else:
            m.ball(s*.164, y+.065, z+.031, .092, 'brim', 1, 7)
            horn(m, s, [(.086, y-.025, z+.093, .074), (.175, y+.059, z+.188, .069),
                        (.21, y+.203, z+.084, .062), (.225, y+.18, z-.071, .055),
                        (.212, y+.019, z-.104, .048), (.192, y-.024, z-.007, .041)], 'cane', 'brim')

def quadruped(m, stock, p, moves, coat, dark, blanket=None, shorn=False, turn=0):
    spine(m, stock, coat, shorn)
    for side in (-1, 1):
        for rear in (False, True):
            points = joints(stock, p, side, rear, moves)
            limb(m, stock, side, rear, points, coat, 'ewe' if shorn else 'face' if stock == SHEEP else coat)
    nod = .024 * math.sin(4*math.pi*p - .7) if moves else .018 * math.sin(2*math.pi*p)
    root = Vector((0, stock.hip+.153, .842))
    if stock in (PIG, BOAR):
        wild = stock == BOAR
        raised = .92 if moves else (.06, 0, .185, .3)[frame(p)]
        snout(m, stock, coat, raised)
        if wild:
            root.z = .777
            m.rod(root, root + Vector((nod*2,.193,-.355)), .041, .023, coat, 7)
        else:
            tail = [root, root+Vector((.032,.164,.073)), root+Vector((-.093,.157,.162)),
                    root+Vector((-.137,.116,.044)), root+Vector((-.028,.166,.081))]
            for a,b in zip(tail,tail[1:]): m.rod(a,b,.036,.031,'snout',6)
    elif stock in (DEER, STAG):
        raised = .99 if moves else (0, .063, 1, .968)[frame(p)]
        put(m, deer_head, rot=turn, k=1, stock=stock, raised=raised)
        m.rod(root, root + Vector((0,.091,-.216)), .09, .038, 'hideL', 7)
        m.rod((0,-.045,.631), (0,.501,.671), .086, .066, 'hideL', 9)
    elif stock in (DOG, WOLF):
        canine(m, stock, coat, nod, turn)
        if stock == WOLF:
            tail = [root, root+Vector((.037,.233,-.19)), root+Vector((nod*4,.371,-.447)),
                    root+Vector((nod*4,.422,-.579))]
            for a,b,r,s,mt in zip(tail,tail[1:],(.093,.131,.096),(.132,.096,.029),('wolfC','wolfB','wolfD')):
                m.rod(a,b,r,s,mt,8)
        else:
            tip = root + Vector((nod*5,.264,.337))
            m.rod(root, tip, .069, .051, coat, 7)
            m.rod(tip, tip+Vector((0,-.077,.148)), .055, .029, 'furL', 7)
    elif stock in (OX, DONKEY, MILL, MULE):
        if stock == OX: put(m, ox_head, rot=turn, k=1, coat=coat, dark=dark, nod=nod)
        else:
            donkey_head(m, coat, dark, nod, stock == MULE)
            # A broad woven band under the shafts, fitted around the ribs.
            loft(m, [(Vector((0, y, .75)), .226, .256, 0) for y in (.282, .42)], blanket, RIGHT, -UP, 12)
            for side in (-1, 1):
                m.rod((side*.227,.338,.718),(side*.207,.338,.9),.022,None,'leather',6)
                m.ball(side*.234,.338,.754,.037,'pallaL',.86,8)
        end = Vector((.064 * math.sin(2*math.pi*p), stock.hip+.267, .39))
        m.rod(root, end, .035, .02, dark if stock == OX else 'hair', 7)
        m.rod(end, end + Vector((.027, .02, -.146)), .045, .023, 'hair', 7)
    else:
        if stock == SHEEP:
            raised = 1 if moves else (0, .028, .009, .79)[frame(p)]
            m.rod(root, root + Vector((0, .127, -.244)), .081, .037, coat, 7)
        else:
            raised = 1 if moves else (0, .5, 1, .5)[frame(p)]
            m.rod(root, root + Vector((0, .168, .173 + nod)), .071, .026, coat, 7)
        put(m, flock_head, rot=turn, k=1, stock=stock, coat=coat, raised=raised)

def sheep(m, p, moves=False, wool=True):
    put(m, quadruped, y=-.074, k=SHEEP.height, stock=SHEEP, p=p, moves=moves,
        coat='wool' if wool else 'shorn', dark='face', shorn=not wool)

def goat(m, p, moves=False, turn=0):
    put(m, quadruped, y=-.085, k=GOAT.height, stock=GOAT, p=p, moves=moves, coat='goat', dark='face', turn=turn)

def snout(m, stock, coat, raised):
    wild = stock == BOAR
    poll = Vector((0, -.24, .71 + .094*raised))
    nose = Vector((0, -.68 if wild else -.612, .164 + .316*raised))
    taper(m, Vector((0, .085, .702)), poll, [(0, .26, .278), (.7, .206, .23), (1, .16, .19)], coat)
    taper(m, poll, nose, [(-.12, .145, .183), (.24, .19, .228), (.62, .126, .12), (1, .093, .074)], coat)
    taper(m, poll, nose, [(.82, .105, .094), (1, .135, .12), (1.09, .122, .089)], 'face' if wild else 'snout')
    for s in (-1, 1):
        ear = poll + Vector((s*.115, 0, .095))
        tip = ear + Vector((s*.152, .051 if wild else -.155, .191 if wild else .039))
        taper(m, ear, tip, [(0, .094, .089), (.58, .086, .065), (1, .017, .024)], 'bristleL' if wild else 'snout')
        m.ball(*(poll.lerp(nose, .33) + Vector((s*.153, -.072, .077))), .042, 'dark', 1, 6)
        if wild:
            tusk = nose + Vector((s*.083, .067, -.026))
            m.rod(tusk, tusk + Vector((s*.071, -.098, .137)), .043, .011, 'trim', 6)
    if wild:
        ridge = [(-.26, .89, .087), (-.03, .994, .13), (.27, .972, .106), (.68, .908, .048)]
        loft(m, [(Vector((0, y, z)), w*.54, w, 0) for y,z,w in ridge], 'soot', RIGHT, -UP, 7)
    else:
        # The sow's low flank and warm underside overlap the tops of the legs.
        taper(m, Vector((0, .076, .472)), Vector((0, .97, .497)),
              [(0, .17, .109), (.47, .24, .167), (.85, .164, .127), (1, .12, .074)], 'bristleL')

def deer_head(m, stock, raised):
    stag = stock == STAG
    if stag: raised *= .88  # The heavy rack keeps the poll slightly below the doe's.
    coat = 'boar' if stag else 'hide'
    poll = Vector((0, -.413 - .163 * (1-raised), .254 + 1.002*raised))
    nose = poll + Vector((0, -.234, -.15 + .088*raised))
    base = Vector((0, .033, .831))
    taper(m, base, poll, [(0, .158, .17), (.35, .121, .139), (.93, .069, .084), (1, .069, .077)], coat)
    taper(m, poll, nose, [(-.21, .078, .083), (.1, .102, .115), (.56, .079, .092), (1, .047, .057)], 'hide')
    m.ball(*nose, .052, 'ink', .85, 7)
    for s in (-1, 1):
        ear = poll + Vector((s*.057, .025, .049))
        tip = ear + Vector((s*.141, .081, .119))
        taper(m, ear, tip, [(0, .029, .028), (.47, .057, .044), (1, .009, .014)], 'hideL')
        m.ball(*(poll + Vector((s*.092, -.071, .024))), .026, 'ink', 1, 6)
        if stag:
            # The rack tips forward with a grazing head, clear of the shoulder.
            def antler(x, y, z):
                bow = .67 - .91*raised
                return poll + Vector((s*x, y*math.cos(bow)-z*math.sin(bow),
                                      y*math.sin(bow)+z*math.cos(bow)))
            a, b, c = antler(.056, -.022, .062), antler(.243, -.056, .206), antler(.385, .032, .37)
            m.rod(a, b, .053, .044, 'woodD', 7)
            m.rod(b, c, .046, .036, 'cane', 7)
            for root, tip in ((b, antler(.174, -.238, .344)), (c, antler(.246, .016, .493)),
                              (c, antler(.612, .098, .41))):
                m.rod(root, tip, .051, .025, 'trim', 6)

def swine(m, p, moves=False, wild=False):
    stock = BOAR if wild else PIG
    put(m, quadruped, y=-.083, k=stock.height, stock=stock, p=p, moves=moves,
        coat='boar' if wild else 'bristle', dark='bristleL')

def deer(m, p, moves=False, antlers=False, turn=0):
    stock = STAG if antlers else DEER
    put(m, quadruped, y=-.076, k=stock.height, stock=stock, p=p, moves=moves,
        coat='hide', dark='boar', turn=turn)

def canine_head(m, wolf, poll, tilt=0):
    coat, bib, ear = ('wolfC', 'wolfP', 'wolfB') if wolf else ('dog', 'furL', 'hair')
    nose = poll + Vector((0, -.427 if wolf else -.39, -.098 + tilt))
    taper(m, poll, nose, [(-.33, .11, .129), (-.03, .178, .194), (.27, .164, .153),
                          (.54, .109, .105), (1, .073, .063)], coat)
    taper(m, poll - UP*.086, nose - UP*.038, [(.17, .124, .085), (.6, .088, .063), (.94, .067, .042)], bib)
    m.ball(*nose, .063, 'ink', .85, 7)
    m.ball(*(nose + Vector((0,-.036,.033))), .037, 'slate', .54, 7)
    for s in (-1, 1):
        a = poll + Vector((s*.106, .034, .077))
        b = a + Vector((s*.046, .059, .231))
        if not wolf and s == 1: b = a + Vector((.125, .09, -.129))
        taper(m, a, b, [(0, .084, .077), (.52, .059, .05), (1, .016, .009)], ear)
        m.ball(*(poll + Vector((s*.123, -.129, .043))), .036, 'ink', 1, 6)
        if wolf:
            cheek = poll + Vector((s*.107, -.015, -.06))
            m.rod(cheek, cheek + Vector((s*.108, .141, -.083)), .089, .022, bib, 7)

def canine(m, stock, coat, nod, turn):
    wolf = stock == WOLF
    base = Vector((0, .04, .804))
    poll = Vector((0, -.417, 1.099+nod))
    taper(m, base, poll, [(0, .19, .23), (.46, .176, .221), (.92, .124, .132)], coat)
    taper(m, base-UP*.176, poll-UP*.134, [(0, .138, .151), (.64, .152, .131), (1, .081, .057)],
          'wolfP' if wolf else 'furL')
    if wolf:
        taper(m, Vector((0, -.31, 1.107+nod)), Vector((0, stock.hip, .93)),
              [(0, .079, .062), (.25, .156, .096), (.8, .136, .06), (1, .063, .034)], 'wolfB')
    put(m, canine_head, poll.x, poll.y, poll.z, k=1, rot=turn, wolf=wolf, poll=Vector((0,0,0)))

def resting_dog(m, p=0, down=0, turn=0):
    # The shoulders descend as the forepaws reach. The folded hocks stay on the ground.
    chest = Vector((0, -.217, .727-.432*down))
    rump = Vector((0, .31, .285))
    poll = Vector((0, -.45, 1.116 - .811*down + .041*math.sin(math.tau*p)))
    taper(m, rump, chest, [(-.21, .134, .137), (.05, .282, .268), (.45, .221, .206),
                            (.86, .243, .252), (1.11, .157, .163)], 'dog', dye=finish.pelt('dog'))
    taper(m, chest, poll, [(0, .214, .216), (.49, .177, .175), (.96, .136, .146)], 'dog')
    m.rod(chest - Vector((0,.149,.112)), poll - UP*.118, .135, .111, 'furL', 8)
    for s in (-1, 1):
        haunch = Vector((s*.186, .264, .25))
        m.ball(*haunch, .17, 'dog', 1.3, 8)
        m.rod(haunch, (s*.19, -.029, .067), .127, .073, 'dog', 8)
        paw(m, Vector((s*.196, -.068, 0)), 'dog')
        elbow = chest + Vector((s*.128, .123, -.195 + .077*down))
        toe = Vector((s*.143, -.416 - .5*down, 0))
        m.rod(chest+RIGHT*s*.115, elbow, .111, .077, 'dog', 8)
        m.rod(elbow, toe+UP*.065, .075, .052, 'furL', 7)
        paw(m, toe, 'furL')
    put(m, canine_head, *poll, k=1, rot=turn, wolf=False, poll=Vector((0,0,0)))
    end = Vector((.27 * math.sin(math.tau*p), .901, .093))
    m.rod(rump, (0, .641, .109), .092, .081, 'dog', 7)
    m.rod((0, .641, .109), end, .081, .035, 'hair', 7)

def dog(m, p, moves=False, turn=0, down=0):
    if moves:
        put(m, quadruped, y=-.066, k=DOG.height, stock=DOG, p=p, moves=True, coat='dog', dark='hair')
    else:
        put(m, resting_dog, k=DOG.height, p=p, down=down, turn=turn)

def wolf(m, p):
    i = round(p*5)
    put(m, quadruped, y=-.078, k=WOLF.height, stock=WOLF, p=i/4, moves=i<4,
        coat='wolfC', dark='wolfB', turn=.54 if i == 4 else 0)

def cat(m, p):
    i = round(p*3) % 3
    lift = .006 if i == 1 else 0
    hip = Vector((.013, .054, .047+lift))
    chest = Vector((0, -.041, .04))
    taper(m, hip, chest, [(-.54, .017, .015), (-.26, .048, .042), (.14, .053, .045+lift),
                         (.69, .041, .036), (1.2, .029, .029)], 'cat', dye=finish.pelt('cat'))
    for s in (-1,1):
        m.ball(*(hip+RIGHT*s*.026-UP*.011), .034, 'cat', .97, 8)
        toe = Vector((s*.02, -.113, .011))
        m.rod(chest+RIGHT*s*.018, toe, .018, .011, 'furL', 7)
        m.ball(*toe, .014, 'furL', .75, 7)
        tip = (.028 + .016*(s==1 and i==2))*s
        m.rod((s*.022,-.075,.072),(tip,-.062,.121),.019,.003,'catD',6)
        m.ball(s*.013,-.106,.037,.016,'furL',.81,7)
    m.ball(0,-.077,.052,.04,'cat',.89,10)
    m.ball(0,-.122,.046,.008,'hair',.9,6)
    for k in range(3):
        q = hip.lerp(chest,.18+k*.26)
        m.rod(q, q-Vector((0,.013,0)), .049-k*.003, .049-k*.003, 'catD', 10)
    tail = [(.03,.094,.035),(.078,.066,.021),(.087,.004,.018),(.064,-.048,.019),
            (.04,-.061,.022+.023*(i==2))]
    for k,(a,b) in enumerate(zip(tail,tail[1:])):
        m.rod(a,b,.016,.014,'catD' if k%2 else 'cat',7)

def hare(m, p, moves=False, turn=0):
    # The haunch folds over the long heel. On landing the forepaws are first to take weight.
    i = frame(p)
    extension = (1, .49, .05, .39)[i] if moves else 0
    rump = Vector((0, .031+.027*extension, .049+.022*extension))
    breast = Vector((0, -.029-.036*extension, .066+.016*(not moves and i==2)))
    taper(m, rump, breast, [(-.44, .016, .019), (-.07, .042, .046), (.32, .036, .037),
                            (.74, .026, .028), (1, .024, .023)], 'hare', dye=finish.pelt('hare'))
    m.ball(*(rump+Vector((0,.044,-.005))), .018, 'gullW', .9, 7)
    for s in (-1,1):
        knee = rump+Vector((s*.022,-.032,-.012))
        heel = Vector((s*.02, .057+.07*extension, .014+.029*(moves and i==0)))
        back = heel+Vector((0, -.053+.068*extension, -.006))
        m.rod(rump+RIGHT*s*.019,knee,.027,.02,'hare',7)
        m.rod(knee,heel,.016,.01,'hare',7)
        m.rod(heel,back,.009,.008,'furL',7)
        toe = Vector((s*.014, -.044-.058*extension, .008+.026*(moves and i in (0,3))))
        m.rod(breast+RIGHT*s*.014, toe, .012,.008,'hare',7)
        m.ball(*toe, .009,'furL',.85,6)
    def head(q):
        q.ball(0, -.011, .018, .026, 'hare', 1.03, 9)
        q.rod((0, -.02, .015), (0, -.043, .005), .02, .011, 'furL', 7)
        for s in (-1,1):
            a = (s*.01, 0, .035)
            b = (s*.023, .017+.062*extension+s*.008, .112-.041*extension)
            q.rod(a, b, .014, .009, 'hare', 7)
            q.ball(*b, .01, 'hair', 1.25, 6)
            q.ball(s*.021, -.024, .022, .006, 'ink', 1, 5)
    put(m, head, *breast, rot=turn, k=1)


# Birds on land and water share a tapered breast, folded flight feathers
# and a separate tail. The game places a flying bird at its body centre.
def plumage(m, length, width, height, chest, wing, tail, rise):
    base = Vector((0, -length*.4, height))
    end = Vector((0, length*.53, height+rise*.21))
    taper(m, base, end, [(-.09, width*.39, width*.47), (.24, width, width*.89),
                         (.61, width*.92, width*.79), (1, width*.39, width*.35)], chest,
          dye=finish.pelt(chest, reverse=True))
    for s in (-1, 1):
        a = base + Vector((s*width*.61, length*.19, width*.27))
        b = end + Vector((s*width*.36, length*.12, width*.15))
        taper(m, a, b, [(0, width*.25, width*.4), (.34, width*.46, width*.62),
                        (.8, width*.23, width*.29), (1, width*.055, width*.064)], wing,
              dye=lambda row, side: (finish.shade(wing, 18), wing, tail)[row])
        m.rod(end-Vector((0,length*.21,0)), end+Vector((s*width*.41,length*.28,rise)),
              width*.42, width*.21, tail, 7)

def beak(m, centre, radius, length, coat, bill, drop=.24):
    m.ball(*centre, radius, coat, 1.05, 9)
    root = centre + Vector((0,-radius*.73,-radius*.09))
    m.rod(root, root + Vector((0,-length,-length*drop)), radius*.426, radius*.12, bill, 7)
    for side in (-1,1):
        m.ball(*(centre+Vector((side*radius*.804,-radius*.47,radius*.14))), radius*.232, 'ink', 1, 6)

def bird_legs(m, stride, height, colour):
    for side, (travel, lift) in zip((-1,1), stride):
        x = side*.017
        ankle = (x, .016+travel*.44, height*.47+lift)
        toe = Vector((x, travel, lift+.004))
        m.rod((x,0,height), ankle, .009, .007, colour, 6)
        m.rod(ankle, toe, .007, .006, colour, 6)
        m.rod(toe, toe-Vector((0,.026,0)), .005, .004, colour, 5)

def hen(m, p, moves=False):
    i = frame(p)
    peck = (0,.74,1,.28)[i] if not moves else 0
    plumage(m, .128, .05, .079, 'hen', 'hide', 'hair', .061)
    head = Vector((0,-.061-.035*peck, .149-.11*peck))
    m.rod((0,-.021,.088), head, .037,.021,'hen',8)
    beak(m, head, .023,.026,'hen','yellow',.47 if peck else .13)
    for k in (-1,0,1):
        m.ball(*(head+Vector((0,k*.013,.023))), .011,'flower',1.45 if not k else 1,7)
    m.ball(*(head+Vector((0,-.012,-.018))), .01,'flower',1.3,6)
    if moves:
        # A hen takes four short steps where an adult takes two.
        steps = [((q-.125)*.25/FIGURE, 0) if q < .5 else
                 ((.875-q)*.25/FIGURE, .018) for q in (p, (p+.5)%1)]
    else: steps = [(-.012,0),(.012,0)]
    bird_legs(m, steps, .064, 'yellow')

def duck(m, p):
    i = frame(p)
    # The keel stays on the water even as the drake dips its bill.
    plumage(m, .134, .048, .022, 'duckB', 'gullG', 'ink', .019)
    head = Vector((0,-.061 if i != 2 else -.083,.084 if i != 2 else .049))
    m.rod((0,-.031,.033),head,.031,.018,'duckG',9)
    m.rod((0,-.037,.041),(0,-.043,.053),.029,.026,'gullW',9)
    beak(m,head,.027,.035,'duckG','yellow',.18)
    for s in (-1,1):
        e=.012*i
        m.rod((s*(.049+e),.02+e,.001),(s*(.069+e),.09+e,.001),.004,.002,'foam',5)

def dove(m,p):
    peck = (0,.91,1,.14)[frame(p)]
    plumage(m,.092,.032,.048,'dove','gullG','ink',-.013)
    head = Vector((0,-.041-.028*peck,.092-.07*peck))
    m.rod((0,-.013,.051),head,.024,.016,'dove',8)
    beak(m,head,.018,.016,'dove','brim')
    bird_legs(m,[(-.007,0),(.009,0)],.034,'snout')
    for s in (-1,1): m.rod((s*.032,.004,.064),(s*.028,.022,.042),.006,.005,'ink',6)

def heron(m,p):
    i = frame(p)
    plumage(m,.149,.04,.16,'gullW','gullG','ink',-.034)
    bird_legs(m,[(.011,0),(.034,0)],.143,'brim')
    # Unfold the S from the breast during the strike.
    line = (((-.071,.233),(-.035,.291),(-.071,.321)), ((-.086,.234),(-.066,.294),(-.091,.327)),
            ((-.094,.185),(-.139,.148),(-.169,.101)), ((-.097,.219),(-.092,.259),(-.118,.279)))[i]
    a = Vector((0,-.042,.174))
    for j,(y,z) in enumerate(line):
        b=Vector((0,y,z))
        m.rod(a,b,.021-.003*j,.018-.003*j,'gullW',8)
        m.ball(*b,.018-.003*j,'gullW',1,7)
        a=b
    beak(m,a,.021,.043 if i==2 else .074,'gullW','yellow',1.64 if i==2 else .12)
    m.rod(a+UP*.016,a+Vector((0,.062,.007)),.009,.004,'ink',6)

def flight(m,p,species):
    # Span is measured from the keel to one tip. Let the wrist lead on
    # recovery. The primaries trail behind it and fold over the shorter arm.
    span, chord, radius, coat, wing, tip, beat = {
        'swallow': (.135,.042,.016,'ink','ink','ink',(.53,-.08,-.42,.09)),
        'dove': (.14,.068,.024,'dove','dove','gullG',(.61,.06,-.47,.16)),
        'gull': (.237,.069,.024,'gullW','gullG','ink',(.31,.1,-.19,.02)),
        'heron': (.276,.092,.034,'gullG','gullG','ink',(.38,.13,-.253,.09)),
    }[species]
    i=frame(p)
    base=Vector((0,-radius*2.35,0))
    rump=Vector((0,radius*2.32,0))
    taper(m,base,rump,[(0,radius*.61,radius*.62),(.33,radius,radius),
                       (.8,radius*.78,radius*.71),(1,radius*.42,radius*.39)],coat,
          dye=finish.pelt(coat, reverse=True))
    if species == 'heron':
        head=Vector((0,-.135,.038))
        m.rod(base,(0,-.056,.038),.019,.015,'gullW',7)
        m.rod((0,-.056,.038),head,.017,.013,'gullW',7)
        for side in (-1,1): m.rod((side*.01,.063,0),(side*.017,.218,-.009),.007,.005,'brim',6)
    else:
        head=base+Vector((0,-radius*.54,radius*.26))
    beak(m, head, radius*.81, .073 if species=='heron' else radius*1.04, coat,
         'yellow' if species in ('heron','gull') else 'brim', .1)
    for s in (-1,1):
        tail = rump+Vector((s*radius*(1.64 if species=='swallow' else .74),radius*2.51,.002))
        m.rod(rump,tail,radius*.54,radius*.26,coat,6)
        def point(x,y,h): return (s*span*x, chord*y, radius*.42 + span*h)
        wrist = beat[i]*.68 + (.056 if i==3 else 0)
        vertices = [point(.02,-.58,0),point(.44,-.69,wrist),point(.71,-.43,beat[i]*.86),
                    point(1,.51,beat[i]),point(.82,.55,beat[i]*.92),point(.62,.44,wrist),
                    point(.34,.52,wrist*.55),point(.02,.31,0)]
        m.add(vertices,[(0,1,6,7)],finish.shade(wing, 15))
        m.add(vertices,[(1,5,6),(1,2,5)],wing)
        m.add(vertices,[(2,3,4),(2,4,5)],tip)

def swallow(m,p): flight(m,p,'swallow')
def gull(m,p): flight(m,p,'gull')
def dove_fly(m,p): flight(m,p,'dove')
def heron_fly(m,p): flight(m,p,'heron')


def lead(m, p, x, y, stock, at, **look):
    """A man walks beside the head. A slack rope runs from his near hand to the halter."""
    grip = {}
    put(m, lambda q: grip.update(person(q, p, pace=2, arms='front', **look)), x, y, k=1)
    hand = Vector((x, y, 0)) + Vector((grip['right'].x, grip['right'].y, grip['right'].z * TALL))
    nod = .024 * math.sin(4*math.pi*p - .7)
    ring = Vector((-.119, -.665, .61) if stock == OX else (-.096, -.571, .881)) + Vector((0, 0, nod))
    ring = ring * stock.height + Vector((0, at, 0))
    low = hand.lerp(ring, .5) - Vector((0, 0, .024))
    m.rod(hand, low, .006, None, 'rope', 4); m.rod(low, ring, .006, None, 'rope', 4)

def plough(m, p): # two white oxen, a light plough and a man
    for x in (-.135, .135): ox(m, x, -.36, p, skin='oxW', dark='oxWD')
    m.rod((-.24, -.42, .42), (.24, -.42, .42), .019, None, 'wood', 7); [m.rod((x, -.42, .42), (x, -.42, .3), .009, None, 'woodD', 5) for x in (-.22, -.05, .05, .22)]; m.rod((0, -.45, .4), (0, .5, .13), .017, None, 'woodL', 6); m.rod((0, .5, .13), (0, .62, .035), .022, .018, 'wood', 6); m.rod((0, .66, .03), (0, .46, .012), .024, .012, 'iron', 6); m.rod((0, .6, .06), (0, .74, .28), .013, None, 'wood', 6); m.rod((-.03, .74, .28), (.03, .74, .28), .011, None, 'woodD', 5)
    for k in range(7): [m.ball(s * (.05 - .015 * (k % 2)), .57 + k * .05, .01, .022, 'soilL' if (k + s) % 2 else 'soil', .8, 6) for s in (-1, 1)]
    def man(q): P = burden(walk(p, .07, scale=2), p, .465); P['hands'] = [(-.085, -.1, .25), (0, -.135, .28 / TALL)]; h = body(q, P, tunic='ochre', skin='skinD', head='hat', belt='woodD', hem='red')['left']; q.rod(h, (h.x + .02, h.y - .32, h.z + .2), .006, .004, 'woodL', 4)
    put(m, man, 0, .875, 0, 0, 1)

def oxgrain(m): oxcart(m, 0); m.cover(); m.box(-.2, .19, .25, .2, .87, .34, 'wheat'); [good(m, 'grain', -.1 + (k % 2) * .2, .3 + k // 2 * .2, .33, 1.2, k) for k in range(6)] # what lies on the cart is a picture of its own: oxload_grain, and oxload_stone in stone.py
def oxcart(m, p): # two white oxen and an empty cart; the man walks in front of the wheel
    for x in (-.135, .135): ox(m, x, -.52, p, skin='oxW', dark='oxWD')
    m.rod((-.27, -.57, .42), (.27, -.57, .42), .02, None, 'wood', 7); m.rod((0, -.6, .4), (0, .24, .24), .018, None, 'woodL', 6); [m.rod((x, -.57, .42), (x, -.57, .3), .009, None, 'woodD', 5) for x in (-.24, -.03, .03, .24)]
    for x in (-.27, .27): cart_wheel(m, x, .5, .19, p, .018)
    m.box(-.23, .16, .2, .23, .9, .25, 'woodL')
    for x in (-.23, .205): [m.box(x, .16, z, x + .025, .9, z + .05, 'wood') for z in (.25, .32)]; [m.box(x - .004, y, .22, x + .029, y + .03, .39, 'woodD') for y in (.17, .5, .85)]
    for y in (.15, .88): [m.box(-.23, y, z, .23, y + .025, z + .05, 'wood') for z in (.25, .32)]
    put(m, person, -.34, -.3, 0, 0, 1, p=p, pace=2, arms='front', tunic='green', skin='skinD', head='hat', belt='woodD'); m.rod((-.3, -.4, .255 * TALL), (-.24, -.72, .56), .006, .004, 'woodL', 4)

FIGURES = {'oxcart': oxcart, 'swallow': swallow, 'gull': gull, 'dove': dove, 'dove_fly': dove_fly, 'heron': heron, 'heron_fly': heron_fly, 'duck': duck, 'plough': plough}
for name, fn, look in (('sheep', sheep, {}), ('shorn', sheep, dict(wool=False)), ('pig', swine, {}), ('boar', swine, dict(wild=True)), ('deer', deer, {}), ('stag', deer, dict(antlers=True)), ('hare', hare, {}), ('goat', goat, {}), ('dog', dog, {}), ('hen', hen, {})):
    for more, moves in (('', False), ('_walk', True)): FIGURES[name + more] = lambda m, p, fn=fn, look=look, moves=moves: fn(m, p, moves, **look)
# Rigid neck turns preserve ears and antler spacing. Use a raised head for grazers.
NECKS = {'hare': (hare, 0, .95), 'deer': (deer, .5, .8), 'stag': (deer, .5, .8),
         'dog': (dog, 0, .9), 'goat': (goat, .5, .8)}
def turn_head(m, p, name):
    draw, pose, angle = NECKS[name]
    draw(m, pose, turn=angle if round(p*2) % 2 else -angle, **({'antlers': True} if name == 'stag' else {}))

for name in NECKS:
    FIGURES[name + '_turn'] = lambda m, p, name=name: turn_head(m, p, name)
FLIES = {'swallow', 'gull', 'dove_fly', 'heron_fly'}
FRAMES = {n: 2 if n.endswith('_turn') else 4 for n in FIGURES if n not in ('plough', 'oxcart')}

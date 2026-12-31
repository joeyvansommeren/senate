# Money in the town: the office of the clerks who keep the tax books, the clerk in the street, and silver on its way to the mint.
#
# The office is one long roof over three rooms. The tall side is open to the street: there stands the counter, with the pigeonholes
# behind it. At the left a closed strongroom carries the notice board. Behind them, below the long low slope, lies the old paper.
# So from the front it is a room full of work and from the back a low roof, and nobody takes it for a temple or a rich house.
# Side 0 has the counter. Old wax tablets are melted smooth behind the house and dry on a rack.
import math
from mathutils import Vector
import fire
from elite_people import mirrored
from gods import repaired
from roof_steps import family_of
from kit import S
from people import DRESS, FIGURE, Build, body, burden, firm, put, tool, walk
from sizes import TALL
from work import stand

S.update({
    'notice': ('#fbf5e4', '#f1e6cb', 5, ''), 'noticeR': ('#a25244', '#873d33', 9, ''), 'inkline': ('#6f6b62', '#55524c', 9, ''),
    'tabletW': ('#d2ba8f', '#c49d70', 9, ''), 'waxT': ('#40291e', '#2a1d17', 9, ''), 'waxNew': ('#692e29', '#4a2020', 9, ''),
    'paper': ('#f1e6cb', '#e4d4b2', 7, ''), 'paperD': ('#bda687', '#a08a6f', 7, ''), 'cubby': ('#2a1d17', '#241812', 9, ''),
    'capsa': ('#873d33', '#692e29', 9, ''), 'ingot': ('#e2e2da', '#c9cbc6', 11, ''), 'ingotD': ('#8a8c8c', '#77797b', 9, ''),
    'chestW': ('#745037', '#5a3c29', 9, ''), 'strap': ('#3a4048', '#2f343b', 9, ''), 'nail': ('#d9ab43', '#b98a2c', 9, ''),
    'clerkB': ('#446a89', '#3a5b78', 7, ''), 'clerkG': ('#7f8c67', '#667353', 7, ''),
})

# ---------- the house ----------
WALLS = (-.88, -.2, .82, .74)
STRONG, ROOM = -.3, .22      # the wall of the strongroom, and the back wall of the open room
EAVE, RIDGE, LOW = (-.34, .94), (.06, 1.14), (.84, .55)  # y and height of the front eave, the ridge and the back eave
COUNTER = .37
WORDS = (.13, .1, .15, .08, .14, .11, .15, .06)          # how long the lines on the board are


def roof_at(y):
    a, b = (EAVE, RIDGE) if y < RIDGE[0] else (RIDGE, LOW)
    return a[1] + (b[1]-a[1])*(y-a[0])/(b[0]-a[0])


def end_wall(m, x0, x1, y0, y1, mat, z0=0):
    """A wall across the house. Its top follows the roof."""
    ys = [y0, *([RIDGE[0]] if y0 < RIDGE[0] < y1 else []), y1]
    side = [(y0, z0), (y1, z0)] + [(y, roof_at(y)-.035) for y in reversed(ys)]
    n = len(side)
    m.add([(x, y, z) for x in (x0, x1) for y, z in side],
          [tuple(range(n))[::-1], tuple(range(n, 2*n))] + [(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)], mat)


def barred(m, side, u, z, w=.15, h=.12):
    m.window(WALLS, side, u, z, w, h, sill='travL')
    for i in range(3):
        a = u + (i-1)*w*.31
        m.on(WALLS, side, a-.008, a+.008, z, z+h, .006, .02, 'strap')


def scroll(m, x, y, z, r=.024, depth=.03, tie=None):
    m.rod((x, y, z), (x, y-depth, z), r, None, 'paper', 9)
    m.rod((x, y-depth, z), (x, y-depth-.003, z), r*.4, None, 'cubby', 6)
    if tie:
        m.rod((x, y-depth*.3, z), (x, y-depth*.5, z), r*1.12, None, tie, 9)


def pigeonholes(m, x0, x1, y, z0, columns, rows, cell):
    """Shelves full of rolls and of tablets that stand upright. Two holes are empty: somebody has those books on his table."""
    w, deep = (x1-x0)/columns, .1
    m.box(x0, y-.02, z0, x1, y, z0+rows*cell, 'cubby')
    for i in range(columns+1):
        x = x0+i*w
        m.box(x-.009, y-deep, z0, x+.009, y-.02, z0+rows*cell, 'oakL')
    for j in range(rows+1):
        m.box(x0-.012, y-deep-.004, z0+j*cell-.009, x1+.012, y-.02, z0+j*cell+.009, 'oakL')
    m.box(x0-.02, y-deep-.012, z0+rows*cell, x1+.02, y, z0+rows*cell+.022, 'oakD')
    for i in range(columns):
        for j in range(rows):
            x, z, kind = x0+(i+.5)*w, z0+j*cell+.012, (i*3+j*2) % 5
            if (i, j) in ((1, 0), (3, 2)):
                continue
            if kind in (1, 4):
                for k in range(3):
                    a = x+(k-1)*.042
                    m.box(a-.016, y-deep+.004, z, a+.016, y-.03, z+cell*(.74 if (k+i) % 3 else .6), ('tabletW', 'capsa', 'tabletW')[k])
            else:
                for a, h in ((-.036, .035), (.036, .035), (0, .096))[:3 if kind else 2]:
                    scroll(m, x+a, y-.045, z+h, .034, .055, 'noticeR' if (i+j) % 3 == 0 else None)


def capsa(m, x, y, z, k=1):
    """A round leather box in which rolls travel."""
    m.cyl(x, y, z, z+.12*k, .058*k, None, 'capsa', 12)
    for h in (.012, .095):
        m.cyl(x, y, z+h*k, z+(h+.014)*k, .061*k, None, 'nail', 12)
    m.cyl(x, y, z+.12*k, z+.123*k, .048*k, None, 'cubby', 10)
    for i in range(5):
        a = i*1.257+.3
        m.rod((x+.026*k*math.cos(a), y+.026*k*math.sin(a), z+.1*k),
              (x+.034*k*math.cos(a), y+.034*k*math.sin(a), z+(.175+.014*(i % 2))*k), .0165*k, None, 'paper', 7)


def strongbox(m, x, y, z):
    """Iron bands over dark oak, and a lock plate of bronze."""
    w, d, h = .29, .19, .2
    m.box(x, y, 0, x+w, y+d, z, 'tufa')
    m.box(x+.01, y+.01, z, x+w-.01, y+d-.01, z+h, 'chestW')
    m.box(x, y, z+h, x+w, y+d, z+h+.035, 'chestW')
    for u in (.035, w/2, w-.035):
        m.box(x+u-.014, y-.004, z, x+u+.014, y+d+.004, z+h+.042, 'strap')
    for a in (z+.015, z+h-.008):
        m.box(x-.004, y-.006, a, x+w+.004, y+d+.004, a+.024, 'strap')
        for u in (.035, w/2, w-.035):
            m.ball(x+u, y-.01, a+.012, .013, 'nail', 1, 6)
    m.box(x+w*.62, y-.014, z+.07, x+w*.8, y-.002, z+.145, 'nail')


def board(m):
    """The notice board: whitewashed plaster in a dark frame. Red heads and grey lines, too small for anybody to read."""
    x0, x1, z0, z1, y = -.835, -.365, .29, .75, WALLS[1]
    m.box(x0-.025, y-.03, z0-.025, x1+.025, y, z1+.025, 'oakD')
    m.box(x0, y-.036, z0, x1, y-.02, z1, 'notice')
    face = y-.036
    m.box(x0+.03, face-.004, z1-.065, x1-.03, face, z1-.03, 'noticeR')
    middle = (x0+x1)/2
    for column in (x0+.035, middle+.02):
        for i in range(4):
            z = z1-.13-i*.075
            if i == 2:
                m.box(column, face-.004, z, column+.17, face, z+.016, 'noticeR')
            else:
                m.box(column, face-.004, z, column+WORDS[(i*3+(column > middle)) % 8]+.03, face, z+.014, 'inkline')
    m.box(middle-.004, face-.004, z0+.03, middle+.004, face, z1-.09, 'noticeR')
    # A small roof of its own keeps the rain off the paint.
    m.box(x0-.05, y-.085, z1+.025, x1+.05, y, z1+.045, 'oakL')


def bench(m):
    for y in (-.86, -.42):
        m.box(-.92, y-.03, 0, -.76, y+.03, .15, 'travL')
    m.box(-.935, -.92, .15, -.745, -.36, .185, 'oakL')


def drying_rack(m):
    """Old tablets are scraped, get new wax, and dry on two sloping boards."""
    y = WALLS[3]
    for x in (-.74, -.08):
        m.rod((x, y+.2, 0), (x, y+.04, .36), .013, None, 'oakD', 6)
        m.rod((x, y+.05, 0), (x, y+.05, .3), .011, None, 'oakD', 6)
    for row, (d, z) in enumerate(((.17, .06), (.09, .215))):
        m.box(-.77, y+d-.012, z-.012, -.05, y+d+.028, z+.004, 'oakL')
        for i in range(4):
            if (row, i) == (1, 2):
                continue
            x = -.67+i*.17
            wax = 'waxNew' if (i+row) % 3 == 0 else 'waxT'
            low, high = Vector((x, y+d+.012, z)), Vector((x, y+d-.045, z+.135))
            out = Vector((0, .02, .009))
            for grow, mat, lift in ((0, 'tabletW', 0), (.021, wax, .35)):
                a, b = low.lerp(high, grow*7), high.lerp(low, grow*7)
                r = .063-grow
                m.add([a+Vector((r, 0, 0))+out*lift, a-Vector((r, 0, 0))+out*lift, b-Vector((r, 0, 0))+out*lift, b+Vector((r, 0, 0))+out*lift],
                      [(0, 1, 2, 3)], mat)


HEARTH = (.17, .87)


def wax_hearth(m):
    x, y = HEARTH
    m.box(x-.095, y-.085, 0, x+.095, y+.085, .1, 'brick')
    m.box(x-.05, y+.083, .02, x+.05, y+.09, .075, 'cubby')
    m.box(x-.04, y+.088, .022, x+.04, y+.093, .045, 'fire')
    m.turn(x, y, .1, [(.055, 0), (.08, .045), (.07, .045)], 'bronze', 11)
    m.cyl(x, y, .135, .14, .068, None, 'waxNew', 11)
    m.rod((x+.02, y, .14), (x+.09, y-.03, .25), .009, None, 'oakL', 5)


def clerks(m, f, v):
    m.ground(2, 'pave', .02, .024, .035)
    m.box(-.94, -.24, .02, .88, .78, .05, 'tufa')
    x0, y0, x1, y1 = WALLS
    # The strongroom, the wall behind the counter and the low room at the back.
    for a, b, mat, z in ((x0, x0+.06, 'lime', 0), (STRONG-.05, STRONG, 'cream', 0)):
        end_wall(m, a, b, y0, y1 if a == x0 else ROOM, mat, z)
    end_wall(m, x1-.06, x1, ROOM, y1, 'lime')
    m.box(x0+.06, y0, 0, STRONG-.05, y0+.06, roof_at(y0)-.04, 'lime')
    m.box(STRONG, ROOM, 0, x1-.06, ROOM+.05, roof_at(ROOM)-.04, 'cream')
    m.box(x0+.06, y1-.06, 0, x1-.06, y1, roof_at(y1)-.04, 'lime')
    for side, a, b in (('f', 0, STRONG-x0), ('l', 0, y1-y0), ('b', 0, x1-x0), ('r', ROOM-y0, y1-y0)):
        m.on(WALLS, side, a-.004, b+.004, 0, .2, 0, .014, 'band')
        m.on(WALLS, side, a-.004, b+.004, .2, .222, 0, .02, 'travL')
    m.box(STRONG, ROOM-.01, 0, x1-.06, ROOM, .2, 'band')
    # The open front: a beam on two posts of oak.
    for x in (.425, x1-.04):
        m.box(x-.05, y0+.005, 0, x+.05, y0+.095, .07, 'travL')
        m.box(x-.033, y0+.02, .07, x+.033, y0+.082, .86, 'oakL')
        for s in (-1, 1):
            m.rod((x, y0+.05, .74), (x+s*.11, y0+.05, .87), .018, None, 'oakD', 6)
    m.box(STRONG-.02, y0+.005, .86, x1+.03, y0+.09, .95, 'oakD')
    m.box(x1-.07, y0+.05, .86, x1, ROOM+.04, .93, 'oakD')
    # A low wall closes the side of the office. The clerk comes in at its end.
    m.box(x1-.05, y0+.2, 0, x1, ROOM, .22, 'lime')
    m.box(x1-.065, y0+.19, .22, x1+.015, ROOM, .245, 'travL')
    pigeonholes(m, STRONG+.03, .37, ROOM-.01, .06, 4, 3, .165)
    strongbox(m, .47, .01, .1)
    # The door of the strongroom opens to the office, not to the street.
    m.box(STRONG, -.12, 0, STRONG+.02, .1, .6, 'travL')
    m.box(STRONG+.01, -.095, .02, STRONG+.032, .075, .57, 'chestW')
    for z in (.12, .3, .48):
        m.box(STRONG+.03, -.095, z, STRONG+.04, .075, z+.028, 'strap')
        for y in (-.07, -.01, .05):
            m.ball(STRONG+.042, y, z+.014, .012, 'nail', 1, 6)
    # The counter runs along the whole opening.
    m.box(STRONG+.04, y0-.12, 0, x1-.12, y0+.02, COUNTER-.03, 'lime')
    m.box(STRONG+.036, y0-.127, .03, x1-.116, y0-.12, .2, 'band')
    for i in range(1, 4):
        x = STRONG+.04+i*.24
        m.box(x-.012, y0-.13, .03, x+.012, y0-.12, .2, 'travL')
    m.box(STRONG+.02, y0-.15, COUNTER-.03, x1-.1, y0+.05, COUNTER, 'travL')
    counter_things(m)
    board(m)
    bench(m)
    # The roof: a short slope to the street, a long one to the back.
    a, b = x0-.08, x1+.08
    m.slope((a, *EAVE), (b, *EAVE), (b, *RIDGE), (a, *RIDGE))
    m.firing = family_of('clerks')
    with repaired(m, ((3, 2, 'Madder'), (13, 5, 'Madder'), (15, 1, 'Madder'))):
        m.slope((b, *LOW), (a, *LOW), (a, *RIDGE), (b, *RIDGE))
    m.ridge((a, RIDGE[0], RIDGE[1]+.015), (b, RIDGE[0], RIDGE[1]+.015))
    vent(m)
    for u in (.3, .8):
        barred(m, 'b', u, .35, .17, .13)
    barred(m, 'l', .46, .5)
    barred(m, 'r', .7, .36, .14, .13)
    lamp(m)
    # What people bring who have no coins.
    m.sack(.6, -.56, .035, 1.35)
    m.sack(.73, -.47, .035, 1.2)
    m.basket(.8, -.66, .035, 1.35, 'beans')
    m.jar(-.8, -.3, .035, 1.5, 'potD')
    drying_rack(m)
    wax_hearth(m)
    bay_tree(m, .83, .87)


def counter_things(m):
    z, y = COUNTER, WALLS[1]-.06
    # The roll of this year lies open, with its two ends curled up. Two dark tablets here would look like the feet of the clerk.
    m.box(-.02, y-.065, z, .22, y+.07, z+.006, 'paper')
    for x in (-.03, .23):
        m.rod((x, y-.07, z+.02), (x, y+.075, z+.02), .021, None, 'paperD', 8)
    for column in (.02, .125):
        for i in range(3):
            m.box(column, y-.035+i*.032, z+.006, column+(.06, .075, .05)[i], y-.024+i*.032, z+.008, 'noticeR' if i == 2 else 'inkline')
    for i, (x, h) in enumerate(((.35, 0), (.392, 0), (.371, .036))):
        m.rod((x, y-.055, z+.021+h), (x, y+.075, z+.021+h), .021, None, 'paper', 8)
        m.rod((x, y-.056, z+.021+h), (x, y-.058, z+.021+h), .009, None, 'cubby', 6)
    m.turn(.5, y, z, [(.03, 0), (.055, .018), (.046, .018)], 'bronze', 10)
    for a, b in ((-.018, 0), (.016, .012), (.004, -.018)):
        m.cyl(.5+a, y+b, z+.012, z+.023, .014, None, 'nail', 7)
    capsa(m, .635, y+.01, z, .95)
    # The board on which he counts: a dark frame with rows of pebbles.
    m.box(-.23, y-.05, z, -.08, y+.06, z+.012, 'oakL')
    for i in range(3):
        for j in range(4):
            m.ball(-.21+j*.036, y-.03+i*.035, z+.016, .0125, 'notice' if (i+j) % 3 else 'noticeR', .7, 6)


LAMP = (.52, -.17, .66)


def lamp(m):
    x, y, z = LAMP
    m.rod((x, y, z+.06), (x, y, .87), .006, None, 'strap', 5)
    m.turn(x, y, z, [(.02, 0), (.052, .022), (.044, .04), (.015, .058)], 'bronze', 10)
    for s in (-1, 1):
        m.rod((x+s*.04, y, z+.02), (x+s*.075, y, z+.034), .013, .01, 'bronze', 6)
        m.ball(x+s*.078, y, z+.05, .013, 'fire', 1.5, 6)


def vent(m):
    """A little house on the long roof lets light into the room with the old paper, and no rain."""
    y0, y1, x0, x1 = .27, .46, -.22, .2
    top = roof_at(y0)+.09
    m.box(x0, y0, roof_at(y1)-.05, x1, y1, top, 'cream')
    m.on((x0, y0, x1, y1), 'b', .03, x1-x0-.03, roof_at(y1)+.035, top-.02, -.004, .004, 'dark')
    for i in range(1, 6):
        u = i*(x1-x0)/6
        m.on((x0, y0, x1, y1), 'b', u-.009, u+.009, roof_at(y1)+.03, top-.015, .002, .014, 'oakL')
    m.slope((x1+.05, y1+.07, top-.005), (x0-.05, y1+.07, top-.005), (x0-.05, y0-.05, top+.06), (x1+.05, y0-.05, top+.06))


def bay_tree(m, x, y):
    for a, b in (((x, y), (x-.03, y+.02)), ((x+.03, y-.03), (x+.05, y-.05)), ((x-.02, y-.02), (x-.07, y-.02))):
        m.rod((*a, 0), (*b, .4), .017, .012, 'bark', 6)
    for a, b, z, r in ((-.05, .0, .42, .13), (.05, -.05, .5, .115), (-.02, -.0, .66, .12)):
        m.leaves(x+a, y+b, z, r, ('leafB', 'leafA', 'leafC'), 1.1, 75, .04)


# ---------- who is there ----------
CLERK = Build(hips=.031, chest=.056, reach=.015, jaw=.025, nose=.018, brow=.006, cut='bald', sleeve=.5)
FARMER = Build(hips=.041, chest=.072, neck=.022, jaw=.03, nose=.015, cut='waves', sleeve=.3)
WAITS = Build(hips=.034, chest=.06, reach=.02, belly=.02, nose=.02, brow=.003, cut='fringe', sleeve=.5)


def at_work(m, i):
    """He listens, writes, writes, looks up, points at a line, and writes again. The counter hides him below the belt."""
    left = (.05, -.125, .3)
    right = ((-.075, -.07, .3), (-.005, -.135, .325), (.012, -.135, .322), (-.07, -.08, .31), (-.03, -.215, .33), (.0, -.135, .325))[i]
    P = stand((-.05, -.125, .3), (.05, -.125, .3), (.05, .16, .16, .02, .2, .16)[i], (0, .04, .04, -.08, 0, .04)[i], (0, .01, .19),
              ((-.036, 0, 0), (.036, -.008, 0)), nod=(-.02, .42, .46, -.06, .24, .42)[i])
    P['hands'] = [(-left[0], *left[1:]), (-right[0], *right[1:])]
    B = body(m, P, shape=CLERK, tunic='clerkB', hem='paper', belt='leather', hair='hairG', skin='skinL')
    pen = B['right']
    m.rod(pen+Vector((0, .01, .035)), pen+Vector((-.004, -.016, -.022)), .0065, .004, 'nail', 5)


def pays(m, i):
    """She has counted at home too, on her fingers."""
    point = ((.075, -.11, .3), (.07, -.12, .33), (.07, -.12, .33), (.06, -.16, .335), (.06, -.16, .33), (.075, -.11, .3))[i]
    P = stand((-.07, -.13, .31), point, (.08, .06, .04, .13, .13, .08)[i], (0, .05, .1, 0, 0, 0)[i], (0, .01, .19),
              ((-.04, .012, 0), (.042, -.012, 0)), nod=(.06, 0, -.04, .2, .22, .08)[i])
    body(m, P, shape=FARMER, tunic='clerkG', long=True, belt='cream', hem='cream', head='bun', hair='hairR', skin='skin')


def waits(m, i):
    """An old man on the bench. His head sinks, and comes up again."""
    nod = (.05, .16, .4, .62, .62, -.1)[i]
    P = dict(hip=(0, .03, .185/FIGURE/TALL+.02), lean=(.1, .16, .24, .3, .3, .02)[i], nod=nod, feet=((-.04, -.075, 0), (.045, -.09, 0)),
             hands=[(-.025, -.12, .2), (.02, -.125, .21)], elbows=((-1, .2, -.4), (1, .2, -.4)))
    B = body(m, P, shape=WAITS, tunic='cream', hem='woolD', mantle='drab', belt='bark', hair='hairG', beard=True, skin='skinD')
    h = B['right']
    tool(m, (.02, -.165, 0), h+(h-Vector((.02, -.165, 0))).normalized()*.03, .0105, 'woodD')


def clerks_work(m, f, v):
    m.r.seed(8)
    clerks(m, 1, 0)
    m.cover('lit')
    i = f-1
    for x, y in ((.21, -.52), (-.62, -.6)):
        m.cyl(x, y, .035, .038, .11, None, 'joint', 14)
    put(m, mirrored(lambda q, p: at_work(q, i)), .09, -.03, .04, 0)
    put(m, mirrored(lambda q, p: pays(q, i)), .2, -.54, .037, math.pi)
    put(m, mirrored(lambda q, p: waits(q, i)), -.84, -.62, .037, math.pi/2)


# ---------- the clerk in the street ----------
BOY = Build(hips=.028, chest=.051, neck=.0155, jaw=.022, nose=.009, brow=.011, cut='curls', sleeve=.55)
SMALL = .74
DUTY = dict(shape=CLERK, tunic='clerkB', long=True, hem='paper', belt='leather', hair='hairG', skin='skinL')


def writing(m, B, up=0):
    """An open pair of tablets on the left arm, larger than life so that one sees it in the street."""
    a = B['left']+Vector((.012, -.022, .012+up))
    back, front = a+Vector((0, .032, .03)), a+Vector((0, -.04, -.012))
    for x0, x1 in ((-.066, -.003), (.003, .066)):
        V = [front+Vector((x0, 0, 0)), front+Vector((x1, 0, 0)), back+Vector((x1, 0, 0)), back+Vector((x0, 0, 0))]
        drop = Vector((0, .006, -.014))
        m.add([*V, *(q+drop for q in V)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'tabletW')
        g = .012
        lift = Vector((0, -.002, .004))
        m.add([V[0].lerp(V[3], .16)+Vector((g, 0, 0))+lift, V[1].lerp(V[2], .16)-Vector((g, 0, 0))+lift,
               V[2].lerp(V[1], .16)-Vector((g, 0, 0))+lift, V[3].lerp(V[0], .16)+Vector((g, 0, 0))+lift], [(0, 1, 2, 3)], 'waxT')


def pen(m, h):
    m.rod(h+Vector((0, .014, .045)), h+Vector((0, -.012, -.03)), .0085, .005, 'nail', 6)


def armful(m, B, P):
    """Three long rolls in both arms, up to his chin."""
    c = (B['left']+B['right'])/2+Vector((0, -.02, .012))
    def rolls(q):
        # They lie across his arms, each a little askew, with a dark line of shade between them.
        for x0, z0, x1, z1, y, paint, tie in ((-.125, -.022, .105, -.012, -.004, 'paper', 'noticeR'), (-.1, .052, .13, .03, .006, 'paperD', 'capsa'), (-.12, .082, .09, .108, 0, 'paper', 'noticeR')):
            a, b = c+Vector((x0, y, z0)), c+Vector((x1, y, z1))
            q.rod(a, b, .031, None, paint, 9)
            for end, way in ((a, a-b), (b, b-a)):
                q.rod(end, end+way.normalized()*.004, .0145, None, 'cubby', 7)
            q.rod(a.lerp(b, .44), a.lerp(b, .56), .034, None, tie, 9)
    firm(m, c.z, rolls)


def clerk(m, p):
    def man(q, p):
        P = walk(p, DRESS)
        up = P['hip'][2]
        P.update(lean=.05, nod=.1)
        P['hands'] = [(-.03, -.112, up+.07), (.095, P['hands'][1][1]-.01, up+.02)]
        B = body(q, P, **DUTY)
        writing(q, B)
        pen(q, B['right'])
    def boy(q, p):
        P = walk((p+.125) % 1, .1, scale=SMALL)
        up = P['hip'][2]
        P.update(lean=-.05, nod=-.06)
        P['hands'] = [(-.052, -.1, up+.04), (.052, -.1, up+.04)]
        armful(q, body(q, P, shape=BOY, tunic='ochre', hem='cream', belt='noticeR', hair='hair', skin='skin'), P)
    put(m, mirrored(man), -.085, 0, k=1, p=p)
    put(m, mirrored(boy), .115, .05, k=SMALL, p=p)


def clerk_stand(m, p):
    """They count the tiles of a roof: he looks up, points along the rows and writes. The boy looks up too, and then at a bird."""
    i = round(p*4) % 4
    def man(q, p):
        hand = ((.1, -.06, .23), (.1, -.13, .4), (.075, -.14, .43), (-.005, -.13, .285))[i]
        P = stand((-.03, -.112, .262), hand, (-.02, -.06, -.06, .06)[i], (0, .12, -.06, 0)[i], (0, .004, .19),
                  ((-.034, 0, 0), (.036, -.012, 0)), nod=(-.24, -.36, -.36, .42)[i])
        B = body(q, P, **DUTY)
        writing(q, B)
        if i in (0, 3):
            pen(q, B['right'])
    def boy(q, p):
        P = stand((-.052, -.1, .23), (.052, -.1, .23), -.04, (0, -.1, .35, .1)[i], (0, .004, .19),
                  ((-.036, 0, 0), (.036, -.014, 0)), nod=(-.05, -.34, -.3, 0)[i])
        armful(q, body(q, P, shape=BOY, tunic='ochre', hem='cream', belt='noticeR', hair='hair', skin='skin'), P)
    put(m, mirrored(man), -.085, 0, k=1)
    put(m, mirrored(boy), .115, .05, k=SMALL)


# ---------- silver ----------
def ingots(m, x, y, z, k=1):
    """Three small bars, two below and one on top. Each has a bright upper face and grey sides, so that they stay apart."""
    for b, h in ((-.027, 0), (.027, 0), (0, .031)):
        for r, low, high, mat in ((1, 0, .017, 'ingotD'), (.82, .017, .033, 'ingot')):
            m.box(x-.062*r*k, y+(b-.0235*r)*k, z+(h+low)*k, x+.062*r*k, y+(b+.0235*r)*k, z+(h+high)*k, mat)


def silver(m, x, y, z=0, k=1, i=0):
    """A small box of oak with iron corners. The bars lie above its rim, because from the street nobody looks into it."""
    w, d, h = .076*k, .058*k, .058*k
    m.box(x-w, y-d, z, x+w, y+d, z+h, 'oakD')
    m.box(x-w+.01*k, y-d+.01*k, z+h, x+w-.01*k, y+d-.01*k, z+h+.001, 'cubby')
    for s in (-1, 1):
        for t in (-1, 1):
            m.box(x+s*(w-.013*k), y+t*(d-.013*k), z, x+s*(w+.003*k), y+t*(d+.003*k), z+h+.004*k, 'strap')
    ingots(m, x, y, z+h-.004*k, k)


def silver_stock(m, f, high, w):
    """A place in the store. It is never full: so much silver a town does not see in ten years. Boxes stand on beams, clear of the damp."""
    spots = ((-.19, .06), (0, .08), (.19, .06), (-.1, .25), (.1, .25), (.28, .25)) if high else ((-.2, .2), (.02, .2), (.24, .2), (-.12, .4), (.12, .4), (0, .3))
    rows = sorted({y for _, y in spots[:2*f]})
    m.box(-w/2+.04, rows[0]-.07, 0, w/2-.02, rows[-1]+.07, .012, 'woodD')
    for x in (-.24, .0, .24):
        m.box(x-.025, rows[0]-.08, .012, x+.025, rows[-1]+.08, .035, 'wood')
    for i, (x, y) in enumerate(spots[:2*f]):
        silver(m, x, y, .115 if not high and i == 5 else .035, 1.1, i)


def silver_heap(m, f, v):
    at = {1: ((0, 0),), 2: ((-.115, .02), (.115, .03)), 3: ((-.13, .06), (.13, .05), (0, -.1))}[f]
    for x, y in at:
        a, b = x*.7071-y*.7071, x*.7071+y*.7071
        m.box(a-.1, b-.07, 0, a+.1, b+.07, .016, 'wood')
        silver(m, a, b, .016, 1.3)


def silver_porter(m, p, **look):
    """The box is small and he bends under it all the same: it lies high on his back, he holds it with both hands, and his knees give."""
    P = burden(walk(p, .06), p, .62, 1.6)
    rise = P['hip'][2]-.19
    P['nod'] = .1
    P['hands'] = [(-.07, .015, .335+rise), (.07, .015, .335+rise)]
    P['elbows'] = [(-1, -.9, -.9), (1, -.9, -.9)]
    B = body(m, P, **look)
    c = (B['left']+B['right'])/2+Vector((0, .066, .02))
    firm(m, c.z, lambda q: silver(q, c.x, c.y, c.z-.035, .92))


# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'clerks': (clerks, 2, [1], 1),
    'clerks_work': (clerks_work, 2, range(1, 7), 1),
    'clerks_burns': (fire.burns(clerks), 2, [1], fire.FLAMES),
    'pile_silver': (silver_heap, 1, [1, 2, 3], 1),
}
ONE_SIDE = {'pile_silver'}
NO_SHADE = {'clerks_work'}
FIGURES = {'clerk': clerk, 'clerk_stand': clerk_stand}
FRAMES = {'clerk_stand': 4}

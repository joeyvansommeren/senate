"""One market, whether the game asks for a wing, its shadow, or the whole assembly."""
from functools import wraps
from math import cos, sin, tau

import detail_fittings as detail
import public_site as trade


def section(draw):
    """Restart each roof at the same pan when four pieces share a shadow."""
    @wraps(draw)
    def fitted(m, stage, variant):
        if not getattr(m, 'works_detail', False):
            return draw(m, stage, variant)
        m.r.seed(7+stage+100*variant)
        m.variant = variant
        draw(m, stage, variant)
        fittings = {'hallwing': wing, 'hallupper': gallery, 'hallyard': low_wall,
                    'hallraw': building, 'hallround': fish_house}
        fittings[draw.__name__](m, stage, variant)
    return fitted


def wing(m, stage, kind):
    from halls import EAVE, FLAT, GAPS, O, I, SHOP_DOORS
    gap = GAPS[kind]
    for start, end in ((.04, O-gap-.016), (O+gap+.016, 2*O-.04)):
        detail.frieze(m, FLAT, 'f', start, end, EAVE-.106, .02, 'hallR', 'yellowP')
    for x in (-1.986, 1.986):
        detail.pipe(m, x, -O-.041, .043, .52)
    if kind == 1:
        detail.sill(m, 0, -2.47, .03, .35, .126)
    # Recessed doors, one open bay, hooks for shutters and worn sills.
    for x in SHOP_DOORS[kind]:
        m.box(x-.201, -O-.061, .31, x+.201, -O-.017, .351, 'oakD')
        m.box(x-.243, -O-.093, .348, x+.243, -O, .373, 'oakL')
        m.box(x-.231,-O-.099,.008,x+.231,-O,.039,'travB')
        m.box(x-.112,-O-.096,.035,x+.109,-O-.047,.042,'travL')
        if x == .56:
            m.box(x+.15,-O-.092,.082,x+.18,-O-.024,.284,'oakL')
            continue
        for z in (.092,.274):
            m.box(x-.194,-O-.041,z,x+.194,-O-.026,z+.021,'wood')
        for s in (-1,1):
            m.rod((x+s*.042,-O-.028,.182),(x+s*.042,-O-.061,.182),.016,None,'bronzeL',7)
        m.box(x-.247,-O-.043,.355,x+.247,-O-.012,.393,'travB')
    for x in (-1.42,-.48,.48):
        m.cyl(x,-I,.426,.453,.063,None,'hallR',10)
        m.cyl(x,-I,.106,.125,.057,None,'travB',10)
    for x in (-1.196,-.715,.736,1.181):
        m.box(x-.024,-I-.037,.493,x+.024,-I+.071,.531,'travB')
    if kind == 1:
        # A leaf and two seed heads under the pediment. The main path
        # through the portico stays clear, even under the two lamps.
        for s in (-1,1):
            m.rod((s*.092,-2.458,.924),(s*.356,-2.458,.882),.016,.005,'gold',6)
            for i in range(3):
                x = s*(.112+i*.061)
                m.rod((x,-2.465,.912-i*.009),(x+s*.049,-2.465,.977-i*.024),.017,.006,'antef',6)
            m.cyl(s*.594,-2.413,.604,.626,.058,None,'hallR',10)
            m.cyl(s*.815,-O-.064,.276,.402,.008,None,'bronze',6)
            m.rod((s*.815,-O,.401),(s*.815,-O-.069,.401),.014,None,'iron',6)
            m.turn(s*.815,-O-.064,.215,[(.039,0),(.054,.027),(.032,.068)],'bronzeL',9)
    elif kind == 2:
        for s in (-1,1):
            for z in (.112,.392):
                m.box(s*.52-.032,-O-.184,z,s*.52+.032,-O-.031,z+.025,'iron')
            x = s*.322
            m.box(x-.024,-2.472,.018,x+.024,-O,.022,'tufaD')
        for j in range(3):
            m.box(.958+j*.129,-2.471,.062,1.052+j*.129,-2.463,.104,'travB')
    else:
        for i in range(3):
            x = -1.19+i*1.12
            m.box(x,-O-.035,.115,x+.14,-O-.016,.137,'travL')


def low_wall(m, stage, kind):
    from halls import O
    for s in (-1,1):
        for i in range(4):
            x = s*(.91+i*.324)
            m.box(x-.106,-O-.075,.026,x+.106,-O+.072,.079,'tufa')
            m.box(x-.017,-O-.075,.242,x+.01,-O+.071,.308,'travB')
        if kind:
            x = s*(.42 if kind == 1 else .6)
            m.box(x-.081,-O-.09,.392,x+.081,-O+.082,.425,'hallR')
            m.rod((x,-O-.086,.262),(x,-O-.12,.262),.024,None,'bronze',7)


def gallery(m, stage, variant):
    from halls import O, I
    if stage == 2:
        for i in range(5):
            x = -I+.06+i*(2*I-.12)/4
            for z in (.59,1.104):
                m.cyl(x,-O-.08,z,z+.044,.026,None,'rope',7)
        m.basket(-.88,-O-.073,.635,1.1,'rawbrick')
        detail.pail(m, .671, -O-.06, .635, 'lime2')
        detail.prints(m, (-.55, -O-.063), (.137, -O-.063), .635, 5, 'lime2')
        return
    # The gallery floor projects into the court above the colonnade.
    m.box(-I, -I-.03, .552, I, -I+.057, .587, 'oakD')
    m.box(-I, -I-.03, .587, I, -I+.079, .611, 'oakL')
    for x in (-1.1,-.55,.55,1.1):
        m.box(x-.131,-O-.045,.604,x+.131,-O+.02,.637,'travL')
        m.rod((x,-O,.645),(x,-O,.811),.009,None,'bronze',6)
    for j in range(6):
        x = -I+.03+j*(2*I-.06)/5
        m.box(x-.031,-I-.014,.691,x+.031,-I+.041,.735,'oakL')
        for s in (-1,1):
            if (j == 0 and s < 0) or (j == 5 and s > 0):
                continue
            m.rod((x,-I+.021,.905),(x+s*.13,-I+.021,1.061),.018,None,'wood',6)


def fish_house(m, stage, variant):
    # A bronze water lip, a tiled apron and bindings at the capitals.
    m.cyl(0,0,.2,.216,.464,None,'travB',28)
    if stage == 1:
        m.cyl(0,0,.216,.222,.407,None,'poolW',28)
        m.cyl(0, 0, 1.116, 1.15, .723, None, 'oakD', 32)
        m.cyl(0, 0, 1.15, 1.174, .754, None, 'travA', 32)
        detail.ripple(m, .101, -.04, .224, .161)
    else:
        m.cyl(0,0,.216,.222,.407,None,'dryB',28)
        detail.pail(m, -.878, .113, .516, 'lime2')
        detail.prints(m, (-.28, -.859), (.263, -.859), .516)
    for r, h in ((.84, .06), (.79, .12), (.73, .165)):
        detail.joints(m, r-.062, r, h, 20, .1)
    for j in range(10):
        a = j*tau/10+.1
        x,y = .64*cos(a),.64*sin(a)
        if stage == 1:
            m.cyl(x,y,.887,.914,.05,None,'hallR',10)
            m.cyl(x,y,.913,.93,.053,None,'travB',10)
            m.rod((.453*cos(a),.453*sin(a),.236),(.378*cos(a),.378*sin(a),.228),
                  .019,.013,'bronze',7)
        else:
            m.cyl(x,y,.229,.253,.055,None,'tufa',10)


def building(m, stage, variant):
    from halls import O
    if stage == 1:
        for x in (-O,0):
            m.cyl(x,-O-.14,.138,.18,.025,None,'rope',7)
        detail.coil(m, .823, -O+.316, .015)
        trade.rule(m, -.864, -O+.224, .018, .47)
    else:
        for x in (-2,-1,0,1,2):
            for z in (.4,.677):
                m.cyl(x,-O-.15,z,z+.05,.028,None,'rope',7)
        for i in range(3):
            m.box(-.606+i*.176,-O-.188,.445,-.441+i*.176,-O-.083,.541,'rawbrick')
        m.basket(-1.158,-O-.116,.445,.922,'rubble')
        detail.pail(m, .218, -O-.118, .446, 'lime2')
        trade.plumb(m, -1, -O-.15, .407, .324)


def stall(m, f):
    # A pegged apron, hand-worn edge and the trade's own cutting or
    # measuring tool. Do not put anything on the seller's side at +y.
    for x in (-.299,.299):
        m.rod((x,-.154,.115),(x,-.164,.115),.016,None,'cut',7)
    m.box(-.154,-.158,.156,.13,-.147,.18,'cut')
    if f in (1,3):
        m.rod((.071,-.033,.277),(.121,-.102,.356),.013,None,'cut',6)
        m.dome(.085,-.037,.277,.047,'wood',.53,7)
        for j in range(4):
            x = -.266+j*.157
            m.ball(x,-.103,.194,.013,'wheat' if f==1 else 'beans',.7,6)
    elif f == 2:
        for i in range(6):
            x = -.27+i*.108
            m.rod((x-.018,-.087,.232),(x+.012,-.051,.232),.009,None,'flour',6)
    elif f in (4,5):
        z = .188 if f == 4 else .206
        m.box(-.314,-.14,z,-.139,-.105,z+.016,'steel')
        m.rod((-.139,-.12,z+.007),(-.035,-.12,z+.007),.017,None,'woodD',6)
        if f == 5:
            m.box(.183,-.179,.063,.286,-.147,.198,'linen')
    elif f == 6:
        m.plates(.036,-.084,.185,3,.72)
    elif f == 7:
        m.box(-.314,-.126,.187,.307,-.099,.213,'cut')
        for j in range(6):
            x = -.269+j*.091
            m.box(x,-.126,.211,x+.013,-.106,.215,'wood')
        m.box(.158,-.166,.066,.23,-.154,.185,'clothR')
    else:
        m.rod((-.265,-.049,.196),(-.069,.046,.2),.016,None,'cut',6)
        m.rod((-.281,-.052,.196),(-.239,-.04,.197),.029,.018,'straw',7)


def finish(m, name, f, v):
    if name == 'hallstall':
        stall(m,f)
        if f != 8:
            from works_life import towel
            # The spilt grain, cutting boards and scales remain accessible.
            # A different folded cloth hangs below each seller's end.
            dye = ('stripGold','selvedge','lagoon','stripRed','stripBlue','oldClay','wine')[f-1]
            towel(m, -.211 if f in (5,7) else .208, -.158, .184, .149, .114, dye)
    if name == 'hallcloth':
        for i in range(8):
            x = -.48+i*.137
            m.add([(x-.055,-.451,.541),(x+.055,-.451,.541),(x,-.452,.514)],
                  [(0,2,1),(1,2,0)],'awn')
    if name == 'hallcourt' and f == 4:
        trade.rule(m, -.679, -.356, .018, .57)
        detail.pail(m, -.243, .561, .019, 'lime2')
        detail.coil(m, -.73, -.635, .019, .11)
        detail.prints(m, (-.17, -1.32), (.18, .627), .019, 11)
    if name == 'hallcourt' and f < 4:
        if f > 1:
            for side in (-1, 1):
                for i in range(9):
                    a = -.899+.207*i
                    m.box(a, side*.88, .031, a+.095, side*.948, .035, 'oldClay')
                    m.box(side*.88, a, .031, side*.948, a+.095, .035, 'oldClay')
        # The drains sit flush at the edge of the paved crossing.
        for s in (-1,1):
            for j in range(5):
                x = s*(1.145+j*.044)
                m.box(x-.012,-.086,.026,x+.012,.086,.031,'tufaD')

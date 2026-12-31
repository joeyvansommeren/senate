"""Fittings of the temporary stage and the larger building sites."""
from math import cos, sin, tau

import detail_fittings as p
import public_life as life
from roof_families import loose
import yard_tools as tools


def court(m):
    # This earth is common to both the market and the baths. Leave room
    # for the vault form, and for all four independent lengths of wall.
    for d in (-1, 1):
        p.prints(m, (.235*d, -2.202), (.76*d, -1.004), .021, 9, 'dig')
        for i in range(7):
            x, y = 1.77*d, -1.24+.4*i
            m.box(x-.092, y-.014, .014, x+.092, y+.014, .021, 'lime2')
            if i%3 == 0:
                m.box(x-.013, y-.116, .014, x+.013, y+.117, .021, 'lime2')
    tools.hod(m, -.53, .548, .019, 'soil')
    p.coil(m, .269, .097, .019, .123)
    p.pail(m, .789, -.292, .02, 'lime2')
    tools.bench(m, -1.094, -.535)
    tools.canopy(m, -1.115, -.518, .614, .481, .363)


def wing(m, f, outer):
    if f == 1:
        tools.shutter(m, -1.663, -outer-.009, .021, 6)
        tools.hod(m, .592, -outer+.562, .019, 'rubble')
        tools.flag(m, 0, -outer-.14, .184)
        for i in range(8):
            x = -1.947+i*.487
            m.box(x, -outer+.13, .023, x+.022, -outer+.25, .027, 'lime2')
            m.cyl(x, -outer+.139, .016, .164, .013, None, 'pole', 6)
    else:
        for i in range(5):
            x = .754+i*.159
            m.box(x, -outer-.179, .116, x+.032, -outer-.17, .664, 'dyedWool')
        m.box(.701, -outer-.185, .156, 1.499, -outer-.172, .185, 'cinnabar')
        p.prints(m, (-1.573, -outer-.127), (-.808, -outer-.127), .446, 5, 'lime2')
        for x in (-1.79, -.912, -.442, .45, .914, 1.795):
            p.lash(m, x, -1.86, .832, .03)
        for i in range(6):
            x = -.836+i*.126
            m.rod((x, -1.792, .812), (x+.021, -1.364, .491), .051,
                  None, 'stampClay' if i%3 else m.hip_cap, 7)
        tools.flag(m, -2, -outer-.15, .729, colour='dyedWool')


def gallery(m, x0, y0, x1, y1, z, e):
    for i in range(5):
        a = x0+.06+i*(x1-x0-.12)/4
        m.rod((a, y0, e), (a, (y0+y1)/2, e+.227), .019, None, 'woodN', 6)
        m.rod((a, y1, e), (a, (y0+y1)/2, e+.227), .019, None, 'woodL', 6)
        p.lash(m, a, (y0+y1)/2, e+.22, .029)
    for i in range(6):
        a = -.63+.147*i
        m.box(a, y0-.142, z+.19, a+.144, y0-.135, e-.01, 'linen' if i%3 else 'cinnabar')
    m.rod((-.66, y0-.14, e-.02), (.32, y0-.14, e-.02), .017, None, 'pole', 5)
    p.coil(m, -.238, y0-.071, z+.117, .056)


def round_house(m):
    for i in range(8):
        a = i*tau/8
        p.lash(m, .92*cos(a), .92*sin(a), .508, .032)
        if i < 5:
            p.lash(m, .718*cos(a), .718*sin(a), 1.122, .034)
    p.coil(m, .169, -.864, .517, .069)
    tools.flag(m, -.919, 0, 1.108)
    for i in range(5):
        x = -.266+i*.107
        m.box(x, -.948, .765, x+.106, -.937, 1.108, 'canvas' if i%2 else 'dyedWool')
    m.rod((-.32, -.941, 1.107), (.32, -.941, 1.107), .014, None, 'pole', 5)
    for d in (-1, 1):
        m.rod((d*.308, -.941, 1.107), (d*.656, -.656, 1.109), .009, None, 'rope', 5)


def vault(m):
    # Centring stays in place until the crown closes. The first bricks
    # follow the curve, with the mortar beds visible between adjacent rows.
    for i in range(4):
        for j in range(9-i):
            a, b = .178+.152*i, .316+.152*i
            y = -.938+.212*j+.048*(i%2)
            def corner(t, z):
                return (.953+.073*z)*cos(t), (.825+(.513+.067*z)*sin(t))
            face = [corner(t, k) for t, k in ((a, 0), (b, 0), (b, 1), (a, 1))]
            m.add([(x, v, z) for v in (y, y+.202) for x, z in face],
                  [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                   (2, 3, 7, 6), (3, 0, 4, 7)], 'rawbrick' if (i+j)%3 else 'oldClay')
    m.rod((-.92, -1, .802), (.92, -1, .802), .027, None, 'woodL', 6)
    for x in (-.38, .38):
        m.rod((x, -1, .807), (0, -1, 1.297), .021, None, 'wood', 6)
    tools.flag(m, 0, -1, 1.293)
    p.pail(m, .564, -.935, .021, 'lime2')
    tools.hod(m, -.47, -.601, .022, 'rawbrick')


def theatre(m, stage, back, deep, floor):
    if stage == 2:
        tools.bench(m, -.773, -1.791)
        tools.survey(m, 1.052, -1.534, .655)
        for d in (-1, 1):
            tools.flag(m, d*1.711, -1.437, .024, -d)
            p.coil(m, d*1.075, -1.959, .017)
        p.prints(m, (-.762, -1.61), (-.232, -1.831), .021, 5, 'dig')
    elif stage == 3:
        # Keep the stage end of the ladder and the side doors open.
        for i in range(7):
            x = -1.374+i*.121
            m.box(x, deep-.194, .417, x+.119, deep-.186, .943, 'linen' if i%3 else 'dyedWool')
        m.rod((-1.4, deep-.19, .941), (-.47, deep-.19, .941), .014, None, 'pole', 5)
        for i in range(6):
            x = -.324+i*.092
            m.box(x, deep-.227, .756, x+.086, deep-.104, .858-.042*(i%3 == 0), 'rawbrick')
        tools.flag(m, 1.4, back+.2, .913, -1)
        p.coil(m, -.667, back+.19, .756, .052)
        tools.hod(m, .497, deep-.429, .018)
        m.rod((-.47, back+.2, .369), (.469, back+.2, .733), .02, None, 'woodL', 5)
    else:
        tools.bench(m, .814, back+.34, floor, True)
        p.coil(m, 1.252, back+.284, floor, .067)
        life.broom(m, -1.409, deep-.32, .021)
        tools.canopy(m, 1.279, deep-.367, .623, .654, .38, 'cinnabar')
        tools.hod(m, 1.243, deep-.399, .021, loose(m))


def temple(m, f, work, floor, top, posts):
    # Distinguish the interval between contracts from a site still at work.
    if f == 1:
        if work:
            tools.hod(m, .821, .327, .023, 'soil')
            tools.shutter(m, -.991, -.858, .022, 5)
            p.prints(m, (-.876, .988), (-.377, .197), .022, 6, 'dig')
        else:
            tools.survey(m, -.384, .38, .69)
            for d in (-1, 1):
                p.line(m, [(1.32*d, -.92, .199), (1.32*d, 1.7, .199)], .009, 'rope')
                p.dish(m, .712*d, -1.578, .017, 'fruitR')
            p.prints(m, (.222, -1.252), (.3, .056), .019, 6, 'dig')
        for d in (-1, 1):
            tools.flag(m, 1.32*d, -.92, .17, -d)
    elif f == 2:
        if work:
            tools.bench(m, .848, -1.57)
            tools.canopy(m, .848, -1.57, .611, .602, .402)
            tools.hod(m, .736, .792, .211)
        else:
            for x, y in posts:
                for d in (-1, 1):
                    m.rod((x-.068, y+d*.068, floor+.021), (x+.068, y-d*.068, floor+.021),
                          .009, None, 'cinnabar', 5)
            tools.bench(m, -.714, .832, floor)
            p.coil(m, .799, .49, floor+.014, .114)
            p.prints(m, (.102, -.647), (.633, .224), floor+.012, 8, 'scuff')
    elif f == 3:
        if work:
            tools.flag(m, .57, -.929, 1.457, -1, 'dyedWool')
            tools.hod(m, .788, -1.414, .022, 'rawbrick')
            p.prints(m, (.644, -1.275), (1.585, -.741), .021, 7, 'lime2')
        else:
            for x in (-1.1, -.4, .4, 1.1):
                for y in (-.762, -.23):
                    p.lash(m, x, y, top+.128, .086)
            for j in range(4):
                y = .43+.3*j
                for d in (-1, 1):
                    p.nails(m, d*1.071, y+.029, top+.162, .019)
            tools.hod(m, .72, .033, floor+.013)
            p.coil(m, -.735, -.362, floor+.014, .098)
    elif f == 4:
        tools.hod(m, .964, -1.624, .021, m.hip_cap)
        for i in range(8):
            x = .742+i*.087
            m.rod((x, -1.346, .061), (x, -1.128, .045), .051, None, loose(m) if i%2 else m.hip_cap, 7)
        if work:
            for y in (-.92, .3, 1.64):
                p.lash(m, 0, y, top+.684, .051)
            tools.flag(m, 1.683, -.751, 1.6)
        else:
            tools.bench(m, -.963, -1.33, .021, True)
            life.broom(m, -1.374, -.691, .021)
            for x in (-1.084, -.381, .38, 1.074):
                m.box(x-.067, -.873, top+.011, x+.067, -.859, top+.101, 'travA')
                m.ball(x, -.876, top+.055, .019, 'bronzeL', 1, 6)
    elif work:
        tools.bench(m, 1.211, -1.432, .014, True)
        tools.canopy(m, 1.211, -1.432, .604, .599, .366, 'cinnabar')
        life.broom(m, 1.587, 1.095, .021)
        p.prints(m, (.599, -1.746), (1.414, -1.013), .019, 7, 'paintRed')

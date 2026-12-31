"""Lived-in homes. The full model and every holdout use the same local fittings."""
from math import cos, sin, tau

import kit
import home_life
import home_depth
import detail_parts as parts
import detail_street as street
from kit import F


def prepare(m, family, variant):
    home_life.materials()
    m.home_detail = family
    m.variant = variant
    if family.startswith('home'):
        street.prepare_tiles(m, variant)
        home_depth.prepare(m, family, variant)
        m.door = lambda *a, **kw: home_depth.door(m, *a, **kw)
    if family.startswith(('home1', 'home2', 'home3')) or family == 'homesite':
        m.window = lambda *a, **kw: window(m, *a, **kw)
    kit.S.update({
        'mend': ('#d4bc93', '#c8a980', 7, ''),
        'runoff': ('#b9a683', '#ae9a77', 9, ''),
        'weathered': ('#ab815c', '#9c7956', 8, ''),
        'reedTip': ('#c7ae79', '#b69b68', 14, ''),
        'binding': ('#85633b', '#745531', 9, ''),
        'paintBase': kit.S['friezeR'],
        'cutBase': kit.S['tufa'],
    })


def finish(m, family, floor, variant):
    m.at()
    m.r.seed(331 + 29*variant)
    if family == 'home0':
        hut(m, variant)
    elif family in ('home1', 'home1s'):
        cottage(m, floor, variant, family.endswith('s'))
    elif family in ('home2', 'home2s'):
        street.home(m, floor, family.endswith('s'))
        courtyard(m, floor, variant)
        home_depth.decent(m, floor, variant, family.endswith('s'))
    elif family == 'home3':
        court(m, floor, variant)
    elif family in ('tent', 'arrive'):
        canvas(m, family, variant)
    elif family in ('homesite', 'plot'):
        site(m, floor, family)
    elif family == 'ruinhome':
        ruin(m)
    m.at()
    home_life.fittings(m, family, floor, variant)
    m.at()


def build(m, family, draw, floor, variant):
    prepare(m, family, variant)
    draw(m, floor, variant)
    finish(m, family, floor, variant)


def window(m, rect, side, u, z, w=.13, h=.17, shut=None, sill='trim'):
    # Leave an unbroken centre, even when the frame is only five pixels wide.
    if m.home_detail in ('home2', 'home2s'):
        street.window(m, rect, side, u, z, w, h, shut, sill)
    else:
        kit.Model.window(m, rect, side, u, z, w, h, shut, sill)
        m.on(rect, side, u-w/2-.022, u+w/2+.022, z+h-.008, z+h+.016, .006, .027, sill)
        if shut:
            hand = 1 if int(100*u + m.variant) % 2 else -1
            latch = u + hand*(w/2+.031)
            m.on(rect, side, latch-.018, latch+.018, z+.028, z+.046, .02, .029, 'iron')
    # Set back the room and let the sill project beyond both shutters.
    m.on(rect,side,u-w*.46,u+w*.46,z+.006,z+h-.012,.006,.019,'houseRoom')
    m.on(rect,side,u-w/2-.032,u+w/2+.032,z-.027,z-.006,0,.048,sill)
    if m.home_detail != 'homesite':
        drip(m, rect, side, u, z, w, 'weathered' if m.home_detail.startswith('home1') else 'runoff')


def drip(m, rect, side, u, z, w, colour):
    # Rain escapes from the corners of the projecting sill, never the whole wall.
    if z < .1:
        return
    for end, length in ((-1, .063), (1, .091)):
        x = u + end*w*.46
        m.on(rect, side, x-.012, x+.011, z-length, z-.019, .001, .0025, colour)


def patch(m, rect, side, x, z, material='mend'):
    # The second coat laps over the first in the shape of the mason's float.
    for a, b, low, high in ((0, .136, 0, .052), (.036, .157, .052, .083), (.06, .105, .083, .104)):
        m.on(rect, side, x+a, x+b, z+low, z+high, .002, .004, material)


def threshold(m, x, y, width, material='stone2'):
    # A lower, worn middle and the two unworn ends sit flush with the path.
    for a, b, z, colour in ((-.62, -.32, .037, material), (-.32, .32, .026, 'gravel'), (.32, .62, .036, material)):
        m.box(x+a*width, y-.094, .008, x+b*width, y-.028, z, colour)


def pot(m, x, y, z, colour, flower):
    m.turn(x, y, z, [(.036, 0), (.061, .082), (.064, .096), (.052, .096)], colour, 9)
    m.cyl(x, y, z+.07, z+.082, .062, None, 'cream', 9)
    m.leaves(x, y, z+.125, .071, ('leafA', 'leafB', 'leafC'), .86, 28, .029)
    for i in range(3):
        m.ball(x+.038*cos(i*2.1), y+.04*sin(i*2.1), z+.166, .022, flower, 1, 6)


def bird(m, x, y, z, hand):
    m.ball(x, y, z+.045, .046, 'doveBody', .73, 7)
    m.ball(x+.04*hand, y, z+.075, .026, 'coolBird', 1, 7)
    m.rod((x+.05*hand, y, z+.075), (x+.09*hand, y, z+.065), .013, .003, 'wheatD', 5)
    m.rod((x-.02*hand, y, z+.05), (x-.104*hand, y+.018, z+.064), .024, .012, 'coolBird', 5)
    for s in (-1, 1):
        m.rod((x, y+s*.012, z+.027), (x+.009, y+s*.013, z-.005), .006, None, 'doveFeet', 4)


def hut(m, v):
    x, y, rx, ry, ridge, high = ((-.1,-.1,.58,.42,.36,.84), (.08,-.08,.47,.45,.05,.92),
                                  (-.12,0,.42,.58,.36,.84))[v]
    home_depth.straw(m, x, y, rx, ry, ridge, high, v)
    kit.S['coolBird'] = ('#565665', '#383647', 6, '')
    # Lash the crossed stakes and tie the thatch into bundles. Follow the
    # actual rounded-square section used in homes.home0 at two heights.
    for t in ((-.36, -.12, .12, .36) if v != 1 else (-.03, .03)):
        u, b = (x, y+t) if v == 2 else (x+t, y)
        for h in (.009, .032):
            m.cyl(u, b, high+h, high+h+.018, .046, None, 'binding', 8)
    for level in (.25, .625):
        a = (rx+.09)*(1-level) + (0 if v == 2 else ridge)*level + .022
        b = (ry+.09)*(1-level) + (ridge if v == 2 else 0)*level + .022
        def rounded(value):
            return (1 if value >= 0 else -1)*abs(value)**(.85 if v == 1 else .62)
        def point(i):
            t = i*tau/44
            return x+a*rounded(cos(t)), y+b*rounded(sin(t)), .303+(high-.29)*level+.01*sin(4*t)
        for i in range(44):
            m.rod(point(i), point(i+1), .009, None, 'binding', 5)
            if (i+v) % 7 == 0:
                u, b0, h = point(i)
                m.rod((u,b0,h), (u+(u-x)*.093,b0+(b0-y)*.093,h-.049), .012, .006, 'reedTip', 5)
    bird(m, x+.055, y+.015, high+.045, -1 if v == 1 else 1)
    door = y-ry+.05
    parts.mat(m, x-.095, door-.187, .19, .109)
    m.box(x+.024, door-.056, .074, x+.086, door-.05, .134, 'linen')
    # A low repair in the wattle fence, with the ends of the weave showing.
    hand = -1 if v == 1 else 1
    post = -.72 if v == 1 else .8
    for k in range(3):
        for j in range(4):
            def strand(i):
                return post+hand*.021*(-1)**(i+k), -.73+i*.089, .035+k*.034
            m.rod(strand(j), strand(j+1), .012, None, 'reedD' if k==1 else 'reedTip', 5)
    parts.verge(m, post-.045*hand, .235)
    if v == 0:
        street.broom(m, -.68, -.518)
        m.basket(-.724, .24, .014, 1.15, 'wheat')
        m.sack(-.73, .444, .012, .84)
    elif v == 1:
        street.tub(m, .772, .343, .016, .12)
        m.rod((.65,.317,.193), (.84,.334,.244), .013, None, 'cut', 5)
        m.basket(.716, .07, .018, 1.18, 'linen')
    else:
        m.logs(-.842, -.416, -.549, 4, 3, .037, z=.016)
        m.basket(.627, .703, .016, 1.13, 'leafC')
        m.rod((-.475,-.103,.237),(-.594,-.103,.237),.017,None,'cut',5)
        street.rope(m, -.572, -.103, .14, True)


def cottage(m, floors, v, settled):
    x0,y0,x1,y1 = ((-.74,-.7,.38,.28),(-.38,-.7,.74,.28),(-.74,-.7,.28,.42))[v]
    rect = (x0,y0,x1,y1)
    w, h = x1-x0, floors*F
    home_depth.plain(m, rect, floors, v, settled)
    door = x0+w*.34
    threshold(m, door, y0, .2)
    if v != 2:
        for i in range(5):
            x = x0+.056+(w-.132)*i/4
            for y,sign in ((y0,-1),(y1,1)):
                m.box(x,y,h-.101,x+.046,y+sign*.092,h-.06,'woodD')
                m.box(x,y+sign*.092,h-.098,x+.046,y+sign*.095,h-.065,'cut')
    else:
        for x,s in ((x0,-1),(x1,1)):
            for y in (-.64,-.39,-.11,.12,.316):
                m.box(x,y,h-.092,x+s*.096,y+.045,h-.052,'wood')
    # A vent in the gable, with a projecting rain board and two short louvres.
    for side in ('fb' if v == 2 else 'lr'):
        u = (w if v == 2 else y1-y0)/2
        m.on(rect,side,u-.067,u+.067,h+.044,h+.134,.0,.013,'woodD')
        for z in (.063,.113):
            m.on(rect,side,u-.069,u+.069,h+z,h+z+.019,.012,.038,'woodL')
        m.on(rect,side,u-.098,u+.098,h+.132,h+.157,.0,.054,'cut')
    # Two strips of older timber hold the doors together. The sign positions
    # and the washing line are kept free on both the plain and settled yards.
    for z in (.082, .244):
        m.box(door-.082,y0-.039,z,door+.082,y0-.03,z+.023,'woodL' if not settled else 'bronze')
    patch(m,rect,'f',.048,.119,'mend' if v==0 else 'weathered')
    patch(m,rect,'b',w-.252,.116)
    parts.verge(m,x0+.065,y1+.407)
    spare = x0-.074 if v != 1 else x1+.073
    if not settled:
        m.jar(spare,.17,.02,.92,'clay')
    # A stone draining slab behind the washing, or a box for kitchen herbs.
    side = 'l' if v == 1 else 'r'
    shelf = x0-.086 if v == 1 else x1+.086
    centre = y1-.098 if v == 1 else .098-y0
    m.on(rect,side,centre-.121,centre+.121,.108,.142,.0,.158,'stone2')
    for u in (centre-.09,centre+.09):
        m.on(rect,side,u-.018,u+.018,.03,.11,.015,.106,'wood')
    if settled:
        pot(m,shelf,.124,.144,'samian',('flowerW','flower','yellow')[v])
    else:
        m.plates(shelf,.142,.144,3,.87)
        m.jar(shelf,.032,.144,.58,'blue')
    # Pegs and a spare length of rope under the shed at the back.
    x = x0+.264 if v!=1 else x1-.264
    street.rope(m,x,y1+.313,.135)
    m.box(x-.12,y1+.297,.206,x+.12,y1+.328,.234,'woodD')
    if settled:
        pot(m,spare,-.798 if floors>1 else -.573,.017,'clay',('flowerW','flower','yellow')[v])
        # On the low cottage the lamp hangs on the gable wall, out of the doorway.
        if floors == 1:
            m.rod((spare,y0+.251,.363),(x0 if v!=1 else x1,y0+.251,.363),.013,None,'iron',5)
            street.lamp(m,spare,y0+.251,.363)
        else:
            m.rod((door-.145,y0,.366),(door-.145,y0-.079,.366),.013,None,'iron',5)
            street.lamp(m,door-.145,y0-.078,.366)
        for j in range(3):
            m.rod((x-.178+j*.174,y1+.259,.246),(x-.178+j*.174,y1+.317,.169),.011,None,'rope',5)
        if v==0:
            m.plates(.609,-.184,.126,3,.69)
        elif v==1:
            m.basket(.746,.702,.017,1.2,'wheat')
        else:
            m.jar(-.662,.834,.024,1.13,'samian')
    elif v==0:
        street.broom(m,-.811,-.492)
        m.sack(.47,.619,.016,1.13)
        m.plates(.665,-.326,.118,3,.73)
    elif v==1:
        street.tub(m,.733,.558,.018,.118)
        m.rod((.659,.534,.207),(.85,.594,.254),.018,None,'woodL',6)
        m.basket(.727,.789,.013,1.08,'linen')
    else:
        m.logs(-.724,.798,-.304,3,2,.03,z=.016)
        m.rod((.502,-.45,.125),(.61,-.218,.133),.016,None,'woodL',6)
        m.box(.564,-.245,.124,.659,-.196,.148,'iron')


def courtyard(m, floors, v):
    # A little garden trellis or a shallow wall niche on the back of the wing.
    x = .46 if v==1 else -.46
    for dx in (-.232,.232):
        m.box(x+dx-.018,.801,.036,x+dx+.018,.841,.364,'wood')
    for z in (.075,.304,.354):
        m.box(x-.26,.829,z,x+.26,.852,z+.019,'woodL')
    patch(m,(x-.34,.1,x+.34,.8),'b',.061,.144,('wash','newLime','mend')[v])
    parts.verge(m,x+.206,.879,.082)
    if v==1:
        m.jar(x-.17,.887,.011,1.06,'samian')
    elif v==2:
        m.basket(x-.146,.885,.013,.93,'leafA')
    else:
        m.plates(x-.192,.882,.015,4,.93)
    if floors == 1:
        # Tie the short coil to the trellis, clear of the street-facing casement.
        m.rod((x+.232,.818,.248),(x+.232,.891,.248),.014,None,'iron',5)
        street.rope(m,x+.232,.87,.146)


def side_bench(m, x, y, v):
    # A stone seat along the side wall. A smooth central slab, a chamfered
    # edge, and a narrow strip at the back where the stone keeps its colour.
    for dy in (-.217,.171):
        m.box(x,y+dy,.012,x+.119,y+dy+.046,.112,'stone2')
    m.box(x,y-.259,.11,x+.137,y+.259,.138,'tufaL')
    m.box(x+.039,y-.173,.138,x+.124,y+.167,.144,'travL')
    m.box(x+.133,y-.25,.121,x+.14,y+.25,.134,'mend')
    if v == 0:
        m.plates(x+.067,y+.176,.138,4,.9)
        m.jar(x+.065,y+.07,.142,.83,'blue')
    elif v == 1:
        m.basket(x+.064,y-.157,.141,1.0,'linen')
    else:
        m.jar(x+.063,y-.174,.138,.96,'samian')
        m.plates(x+.062,y-.063,.143,3,.76,'blue')


def sill_box(m, rect, side, u, z, colour):
    # Only the back and the flanks have these boxes. The street windows
    # remain clear for washing, lamp light and the changing seasonal vine.
    m.on(rect,side,u-.135,u+.135,z-.095,z-.073,.0,.119,'oakD')
    m.on(rect,side,u-.112,u+.112,z-.073,z-.025,.02,.105,'clay')
    m.on(rect,side,u-.12,u+.12,z-.044,z-.025,.012,.112,'trim')
    x0,y0,x1,y1 = rect
    for i in range(-2,3):
        a = u+i*.043
        x,y = {'r': (x1+.078,y0+a), 'l': (x0-.078,y1-a), 'b': (x1-a,y1+.078)}[side]
        m.ball(x,y,z-.016,.037,'leafB' if i%2 else 'leafC',.89,6)
        if i%2:
            m.ball(x,y,z+.016,.025,colour,1,6)


def court(m, floors, v):
    from homes import court_rect
    rect = court_rect(m, v)
    h = floors*F+.03
    home_depth.comfortable(m, rect, floors, v, h)
    threshold(m,0,.84+.124,.18,'marble')
    for sign in (-1,1):
        for z in (.111,.261):
            m.cyl(sign*.20,-.88,z,z+.016,.036,None,'bronzeL',9)
    # The border stops at both shopfronts. The little corner turn is in
    # terracotta, painted with a line of lime at the top.
    for side in 'lr':
        m.on(rect,side,.021,1.597,.139,.166,.012,.023,('ochre','roomR','friezeG')[v])
        m.on(rect,side,.024,1.597,.166,.18,.012,.024,'trim')
        for end in (.062,1.549):
            m.on(rect,side,end-.018,end+.018,.023,.174,.017,.03,'trim')
        # A narrow, red string course runs beneath the stone ledge on
        # multi-storey houses, repeating the painted foot of the wall.
        if floors > 1:
            m.on(rect,side,.024,1.596,F-.004,F+.044,.025,.032,'band')
    if v == 0:
        # A wall fountain feeds a terracotta trough between two windows.
        m.box(.851,.095,.013,.977,.442,.093,'red')
        m.box(.849,.086,.092,.988,.45,.123,'trim')
        m.box(.862,.108,.122,.969,.429,.125,'water')
        m.rod((.834,.27,.19),(.927,.27,.174),.017,None,'bronze',7)
        m.rod((.923,.27,.175),(.925,.27,.121),.008,None,'water',5)
        m.jar(.906,.539,.012,.98,'blue')
    elif v == 1:
        side_bench(m,.852,-.063,v)
        m.box(.856,-.277,.014,.962,.151,.111,'paintBase')
        pot(m,.894,.302,.012,'blue','yellow')
    else:
        for i in range(3):
            y = .115+i*.159
            m.box(.85,y-.07,.014,.99,y+.07,.105,'red')
            m.box(.844,y-.073,.104,.994,y+.073,.125,'mortar')
            m.leaves(.899,y,.161,.069,('leafA','leafB','leafC'),.97,27,.029)
            m.ball(.915,y,.226,.03,'flowerW' if i!=1 else 'flower',.8,6)
    for side,u in (('l',(.8,.3 if floors>1 else 1.3,.3)[v]), ('r',(.3,1.3,.8)[v])):
        sill_box(m,rect,side,u,.19,('flowerW','flower','yellow')[v])
    if floors>1:
        sill_box(m,rect,'r',(.62,.25,1.37)[v],h-.28,('yellow','flowerW','flower')[v])
    # The court has a stone rain channel. Stop at the rear door.
    for sign in (-1,1):
        m.box(sign*.161,.876,.017,sign*.76,.915,.032,'stone2')
        m.box(sign*.161,.913,.017,sign*.76,.93,.051,'trim')
    patch(m,rect,'b',.497,.174,'newLime' if v!=1 else 'wash')
    for side in ('rl' if not (v==1 and floors>=3) else ''):
        for u in (.079, .564, 1.084, 1.527):
            m.on(rect,side,u-.028,u+.028,h-.103,h-.043,.005,.083,'wood')
            m.on(rect,side,u-.024,u+.024,h-.097,h-.05,.083,.086,'cut')
    # One low pot beside the channel and one on a bracket above it.
    pot(m,-.682,.892,.011,'samian',('flower','yellow','flowerW')[v])
    m.box(.589,.84,.176,.745,.985,.208,'tufa')
    pot(m,.667,.892,.208,'samian',('flower','yellow','flowerW')[v])
    m.rod((.805,.847,.102),(.805,.847,h-.03),.023,None,'bronze',8)
    for k in range(floors):
        m.cyl(.805,.847,.244+k*F,.27+k*F,.032,None,'iron',8)
    parts.verge(m,-.872,.777)
    if v==0:
        m.plates(-.414,.914,.028,4,.96)
        m.rod((-.298,-.78,.393),(-.298,-.85,.393),.012,None,'iron',5)
        street.lamp(m,-.298,-.843,.393)
    elif v==1:
        street.broom(m,.473,.908)
        if floors>=3:
            m.at(z=h+.032)
            parts.mat(m,.227,.268,.401,.23)
            m.at()
            m.jar(.365,.43,h+.046,1.07,'samian')
    else:
        m.basket(.427,.924,.018,1.02,'bread')
        if floors>1:
            for a,b in ((-.42,.1),(.38,-.2)):
                m.cyl(a,b,h+.46,h+.466,.064,None,'soot',10)
                m.cyl(a,b,h+.466,h+.47,.038,None,'hole',9)


def fine_floor(m, rect, v, z, level):
    """The same joinery belongs to both the stacked parts and the solid shadow."""
    x0,y0,x1,y1 = rect
    w = x1-x0
    state = m.r.getstate()
    m.r.seed(214+v)
    if level == 'foot':
        # A stop and a raised edge for the water channel along the service wall.
        for s in (-1, 1):
            m.box(x0+w/2+s*.17,y1+.045,.019,x0+w/2+s*.48,y1+.104,.036,'tufaL')
            m.box(x0+w/2+s*.17,y1+.096,.032,x0+w/2+s*.48,y1+.118,.053,'travL')
        patch(m,rect,'b',w*.306,.201,('newLime','mend','cream')[v])
        m.box(x1-.056,y1,.012,x1+.017,y1+.059,.28,'travA')
        parts.verge(m,x1-.056,y1+.059,.074)
        # Clear the yard gate, shop shutters, and the first-floor laundry.
        side_bench(m,x1+.015,(.14,.381,-.092)[v],v)
        pot(m,x1+.071,(.561,.005,.396)[v],.013,'clay',('flowerW','yellow','flower')[v])
        for u in ((.126,.58,1.026,1.469) if v!=1 else (.093,.477,.833)):
            m.on(rect,'r',u-.044,u+.044,.041,.14,.014,.028,'cutBase')
            m.on(rect,'r',u-.024,u+.024,.06,.12,.028,.031,('friezeR','friezeB','friezeG')[v])
        # A small band of painted moulding between the cut stone and plaster.
        m.on(rect,'r',0,y1-y0,.152,.172,.016,.026,'paintBase')
        m.on(rect,'b',.071,w*.5-.119,.153,.17,.016,.018,'panelRed')
        m.on(rect,'b',w*.5+.119,w-.071,.153,.17,.016,.018,'panelRed')
        if v==0:
            pot(m,-.674,.894,.012,'samian','flower')
            m.plates(.47,.899,.018,4,.86)
        elif v==1:
            m.basket(-.624,.923,.019,.92,'linen')
            m.jar(-.49,.918,.018,.89,'samian')
        else:
            pot(m,.571,.894,.012,'blue','flowerW')
            m.jar(-.53,.926,.011,.99,'clay')
    else:
        # Bronze rosettes sit in a narrow wooden fillet, in the piers between
        # the windows. Leave the broad green frieze and the lamp panes alone.
        for u in (w*.35, w*.65):
            m.on(rect,'b',u-.032,u+.032,z+.086,z+.147,.006,.029,'oakD')
            m.ball(x1-u,y1+.038,z+.117,.021,'bronzeL',.95,6)
        if level=='mid':
            sill_box(m,rect,'l',(.36,.8,1.24)[v],z+.1,('yellow','flower','flowerW')[v])
            a = (.33,.67,.5)[v]
            m.on(rect,'b',w*a-.092,w*a+.092,z+.019,z+.049,.014,.112,'oakL')
            m.on(rect,'b',w*a-.068,w*a+.068,z+.048,z+.092,.04,.109,'clay')
            for j in (-1,0,1):
                m.ball(x1-w*a+.049*j,y1+.08,z+.095,.034,('leafA','flower','leafB')[j+1],.75,6)
        elif v==0:
            m.plates(-.573,-.324,z+.022,3,.94)
        elif v==1:
            # Folded wool over the front rail of the gallery.
            m.box(.519,-.357,z+.064,.69,-.32,z+.142,'clothB')
            m.box(.519,-.36,z+.079,.69,-.356,z+.095,'linen')
        else:
            m.on(rect,'l',.618,.957,z+.003,z+.034,.02,.061,'travL')
    home_life.fine(m, rect, v, z, level)
    home_depth.handsome(m, rect, v, z, level)
    m.r.setstate(state)


def canvas(m, family, v):
    # A double-felled seam along the ridge. The contrasting stitches follow
    # the sag of the cloth over the shelter pole.
    if family=='arrive':
        m.at(-.3,.28)
        start, end, h, w = -.4,.4,.52,.36
    else:
        start, end, h, w = -.2,.44,.54,.34
        # Deep shade behind the bed. The entrance must read as an opening
        # against both a pale road and the lawn underneath a tent.
        m.add([(-.27,start+.16,.025),(.27,start+.16,.025),(0,start+.16,h-.045)],
              [(0,1,2)],'houseRoom')
    # A turned edge catches the sun, with the underside in shadow.
    # Leave the opening clear to see the mat and the family's possessions.
    dye = 'shadeLeaf' if family=='arrive' else ('shadeMadder','shadeBlue')[v]
    for sign in (-1,1):
        apex = (0,start-.032,h+.008)
        edge = (sign*w*.91,start-.022,.022)
        fold = (sign*w*.59,start-.077,.028)
        m.add([apex,edge,fold],[(0,1,2)],'canvasD')
        m.rod(apex,fold,.018,.024,dye,7)
        m.rod(apex,edge,.014,.021,'linen',7)
        m.rod((sign*w*.57,start-.058,.095),(sign*w*.794,start-.034,.102),
              .013,None,'binding',6)
    m.rod((0,start-.039,h+.018),(0,end+.024,h+.011),.022,None,'woodL',8)
    for side in (-1,1):
        for y in (start,end):
            x = side*(w+.085)
            m.rod((x,y,.0),(x+.017*side,y,.073),.013,None,'woodL',6)
            m.cyl(x,y,.035,.057,.02,None,'rope',6)
        for j in range(7):
            y = start+(end-start)*(j+.16)/7
            m.rod((side*.016,y,h+.01),(side*.037,y+.02,h-.03),.009,None,'rope',5)
        for t in (.33,.67):
            m.rod((side*.013,start-.012,h+.009),(side*w*t,start-.014,h*(1-t)),.009,None,'rope',6)
        if family=='tent':
            # A replacement panel on one side, with a folded lower edge.
            j = 1 if side>0 else 4
            def corner(i,t):
                sag = .03*sin(t*tau/2)*(1+.5*sin(i*1.9))
                return side*(w*t**1.12+.008),start+(end-start)*i/8,h*(1-t)-sag+.018
            for i in range(j,j+2):
                m.add([corner(i,.34),corner(i+1,.34),corner(i+1,.67),corner(i,.67)],
                      [(0,1,2,3)],'sack' if v else 'linen')
                m.rod(corner(i,.67),corner(i+1,.67),.008,None,'binding',5)
    m.at()
    if family=='arrive':
        m.at(.52,.06,0,.5)
        for x in (-.222,.222):
            m.rod((x,0,.14),(x*1.08,0,.14),.036,None,'iron',8)
        m.at()
        m.plates(.61,-.479,.015,3,.88)
        m.jar(.718,-.674,.012,1.08,'clay')
        m.logs(-.768,.78,-.392,3,2,.031,z=.016)
        parts.verge(m,-.755,.535)
    elif v==0:
        for x in (.238,.38):
            m.box(x,-.414,.021,x+.014,-.405,.15,'iron')
            m.box(x,-.413,.15,x+.014,-.25,.156,'bronze')
        m.box(.289,-.421,.086,.328,-.414,.138,'bronzeL')
    else:
        for y in (-.032,.137):
            m.rod((-.42,y,.035),(-.42,y+.021,.035),.039,None,'rope',9)
        m.plates(.329,-.279,.122,2,.69)


def site(m, floor, family):
    # A measuring rod graduated by hand, a set square and pegs. The clear
    # middle belongs to the family and the builders.
    if family == 'plot':
        for x in (-.86,.86):
            for y in (-.86,.86):
                m.cyl(x,y,.008,.036,.068,.04,'dig',8)
                m.pole(x,y,.223,.026,'houseBeam')
                m.cyl(x,y,.16,.201,.028,None,'friezeR',8)
                m.cyl(x,y,.201,.234,.028,None,'cut',8)
        m.box(-.6,.572,.016,.454,.605,.046,'cut')
        for i in range(9):
            x = -.58+i*.12
            m.box(x,.57,.046,x+.016,.606,.052,'wine' if i%2 else 'woodD')
        m.box(-.59,.334,.017,-.554,.57,.043,'wood')
        m.rod((-.57,.368,.029),(-.321,.59,.029),.014,None,'woodL',5)
        for x,y in ((-.86,-.86),(.86,.86),(0,.86)):
            m.cyl(x,y,.109,.147,.027,None,'rope',6)
        parts.verge(m,.712,-.761)
        m.basket(.624,.205,.013,1.27,'rope')
        for i in range(4):
            m.rod((.477,.26+i*.04,.025),(.237,.304+i*.043,.024),.017,.006,'wood',6)
    else:
        # A pair of braces carries the last purlin. The front run has its
        # tiles, the other three slopes still show how the roof goes up.
        top = floor*F+.02
        for x in (-.175,.175):
            m.rod((x,-.705,top),(x,.01,top+.299),.024,None,'houseBeam',6)
            m.rod((x,.724,top),(x,.01,top+.299),.024,None,'houseBeam',6)
            m.rod((x,.01,top),(x,.01,top+.3),.019,None,'cut',6)
        m.rod((-.24,.01,top+.299),(.24,.01,top+.299),.034,None,'cut',7)
        for y in (-.804,.819):
            m.box(-.838,y-.018,top-.106,.838,y+.018,top-.071,'houseBeam')
            m.box(-.837,y-.023,top-.071,.837,y+.023,top-.056,'woodL')
        # Join the upper timbers with pegs and short lengths of binding.
        for k in range(floor):
            z = .248 if floor==1 else (k+1)*F+(.06 if k+1<floor else -.1)
            for x in (-.82,.82):
                for y in (-.78,.8):
                    m.cyl(x,y,z-.032,z+.007,.029,None,'binding',7)
        m.rod((.613,-.728,.034),(.519,-.654,.348),.012,None,'woodL',6)
        m.box(.459,-.679,.328,.557,-.646,.387,'iron')
        m.plates(-.746,.666,.02,3,.88,'lime2')
        # A last bundle on the open section, clear of the builders' ladders.
        m.box(-.196,.305,floor*F+.006,.085,.511,floor*F+.039,'woodL')
        for i in range(4):
            x = -.157+.067*i
            m.rod((x,.31,floor*F+.057),(x,.505,floor*F+.057),.033,None,'tileB' if i else 'tileD',7)
        m.box(-.187,.394,floor*F+.082,.075,.422,floor*F+.093,'binding')
        m.box(-.672,-.612,floor*F+.012,.523,-.536,floor*F+.032,'woodN')
        m.box(-.614,-.51,floor*F+.013,.461,-.436,floor*F+.027,'woodL')
        parts.verge(m,.681,.869,.072)


def ruin(m):
    # The last few courses slid down the broken rafter. Leave the doorway
    # and the hearth in full view, even after the poppies come up.
    m.firing = 'Terracotta'
    home_depth.slope(m,(-.765,-.18,.327),(-.452,-.18,.327),
                     (-.363,.185,.55),(-.765,.185,.55))
    for x in (-.748,-.46):
        m.rod((x,-.257,.242),(x,.196,.529),.033,None,'char',6)
        m.rod((x,-.277,.232),(x,-.255,.244),.031,None,'cut',6)
    m.box(-.224,-.791,.428,.21,-.739,.469,'houseShade')
    m.box(-.22,-.789,.468,-.074,-.73,.491,'charL')
    # Collapsed courses line up with the hearth. The nail holes and pale
    # fracture faces belong to the ends of burnt rafters.
    for j in range(5):
        x = -.64+j*.086
        m.box(x,-.546,.14 if j<3 else .012,x+.079,-.47,.182 if j<3 else .048,'brickD' if j==1 else 'burnt')
    for x,y in ((.54,.525),(.28,.61),(-.504,.516)):
        m.rod((x,y,.024),(x+.246,y-.08,.09),.041,.033,'char',6)
        m.rod((x+.246,y-.08,.09),(x+.269,y-.092,.097),.033,.026,'charL',6)
        m.rod((x+.186,y-.06,.086),(x+.181,y-.048,.133),.009,None,'iron',5)
    for i in range(5):
        a = i*tau/8
        m.rod((.02+.059*cos(a),-.56+.059*sin(a),.068),
              (.02+.059*cos(a+.78),-.56+.059*sin(a+.78),.068),.012,None,'clay',5)
    m.box(-.151,-.801,.344,-.115,-.767,.376,'iron')

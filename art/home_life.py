"""Things a household has put up, used, repaired or left out to dry.

All positions belong to the building. A cutout must be able to rebuild it
without knowing the season, the fire frame or which camera is in use.
"""
from math import cos, sin, pi, tau

import kit
from kit import F


def materials():
    # Keep the birds and the garden figure out of the stone and wood finishes.
    kit.S.update({
        'doveBody': kit.S['stone2'], 'doveFeet': kit.S['wood'],
        'gardenFigure': kit.S['marble'],
        'shadeBlue': ('#437ca2', '#345e83', 8, ''),
        'shadeLeaf': ('#628665', '#416650', 8, ''),
        'shadeMadder': ('#b74636', '#8d3c35', 8, ''),
        # The same colours on painted plaster have their own surface.
        'panelBlue': ('#628da4', '#537487', 6, 'wall'),
        'panelRed': ('#be624d', '#a44a3a', 6, 'wall'),
        'panelGreen': ('#83a17d', '#688368', 6, 'wall'),
        'panelLime': kit.S['lime'],
        'rug': ('#aa5141', '#89352f', 9, ''),
        'fresco': ('#e4be75', '#cf9550', 6, ''),
        'weld': ('#f5cb5b', '#e3a23d', 8, ''),
        'petal': ('#fff1c8', '#f7d99a', 8, ''),
    })


def swag(m, x, y, z, width, drop, flower):
    """Two tied branches, with the bare end of each stalk under a ribbon."""
    def point(t):
        return x + (t-.5)*width, y-.021*sin(t*pi), z-drop*4*t*(1-t)

    n = max(6, round(width/.038))
    for j in range(n):
        a, b = point(j/n), point((j+1)/n)
        m.rod(a, b, .017, None, 'leafB', 5)
        u, v, h = a
        sign = 1 if j < n/2 else -1
        m.rod(a, (u+sign*.038, v-.023, h+(-1)**j*.04), .019, .005,
              'leafC' if j%3 else 'leafA', 5)
        if j%4 == 2:
            m.ball(u, v-.024, h+.003, .023, flower, .9, 6)
    for t in (0, 1):
        a, b, h = point(t)
        m.ball(a, b, h, .023, 'weld', 1, 6)
        m.rod((a,b,h), (a+.036*(t-.5),b-.008,h-.089), .014, .01, 'shadeMadder', 5)


def drape(m, x, y, z, width, length, dye):
    """A woven cloth folds over a rail. Warp stripes continue over the fold."""
    left, right = x-width/2, x+width/2
    for i in range(7):
        a, b = left+i*width/7, left+(i+1)*width/7
        low = z-length+.011*cos(1.9*i)
        d = y-.009*sin(i*1.9)
        m.box(a,d,low,b,y+.021,z, dye)
        m.box(a,d,z-.015,b,y+.065,z+.012,dye)
        m.box(a,d-.005,low+.023,b,d+.004,low+.044,'linen')
        m.rod((a+.013,d,low), (a+.011,d-.004,low-.026), .008, .004, 'linen', 5)
    for t in (left+.026, right-.026):
        m.box(t-.009,y-.015,z-length+.052,t+.009,y-.009,z+.009,'weld')


def blossoms(m, x, y, z, colour, size=1):
    """Flower heads above the foliage, with the stems falling over the lip."""
    m.turn(x,y,z,[(.048*size,0),(.085*size,.117*size),(.09*size,.14*size)],'samian',10)
    m.cyl(x,y,z+.111*size,z+.129*size,.087*size,None,'fresco',10)
    for j in range(7):
        a = j*tau/7
        u,v = x+.096*size*cos(a), y+.096*size*sin(a)
        h = z+size*(.197+.057*cos(2*a))
        m.rod((x,y,z+.104*size),(u,v,h),.018*size,.009*size,'leafB',5)
        m.ball(u,v,h-.037*size,.041*size,('leafA','leafC')[j%2],.76,6)
        if j%3 != 1:
            m.ball(u,v,h,.029*size,colour,.88,6)
            m.ball(u,v-.02*size,h+.012*size,.012*size,'weld',1,5)


def mat(m, x, y, width, depth, dye):
    """A woven rush mat. Its ends are bound, with two rows of dyed rushes."""
    a, b = x-width/2, x+width/2
    m.box(a,y,.017,b,y+depth,.028,'reedTip')
    for s in (a+.014,b-.041):
        m.box(s,y,.027,s+.026,y+depth,.033,dye)
    for i in range(7):
        u = a+(i+.5)*width/7
        m.rod((u,y,.025),(u-.004,y-.025,.021),.008,None,'sack',5)


def drying(m, x, y, z, width, dye, reach=.18):
    """A roll of canvas over two wall brackets. It does not need ground posts."""
    for s in (-1, 1):
        u = x+s*(width/2-.022)
        m.rod((u,y,z-.18),(u,y-reach+.02,z-.068),.012,None,'oakL',6)
        m.rod((u,y,z),(u,y-reach,z-.06),.013,None,'woodD',6)
    for i in range(7):
        a, b = x-width/2+i*width/7, x-width/2+(i+1)*width/7
        c = 'linen' if i in (1,5) else dye
        m.add([(a,y,z),(b,y,z),(b,y-reach,z-.06),(a,y-reach,z-.06),
               (a,y-reach-.001,z-.106),(b,y-reach-.001,z-.106)],
              [(0,3,2,1),(3,4,5,2)], c)
        m.rod((a,y-reach-.005,z-.096),(b,y-reach-.005,z-.096),.008,None,'weld',5)


def hut(m, v):
    x, y = ((-.1,-.52),(.08,-.53),(-.12,-.58))[v]
    # The reed curtain is mended along its lower edge. The entrance takes a
    # low rush mat, clear of the hens and the jars beside the fence.
    dye = ('shadeMadder','shadeBlue','shadeLeaf')[v]
    mat(m,x,y-.245,.30,.21,dye)
    m.box(x+.019,y-.012,.048,x+.088,y-.002,.082,dye)
    m.rod((x-.12,y-.009,.244),(x+.12,y-.009,.244),.018,None,'cut',6)
    for dx in (-.11,.11):
        m.cyl(x+dx,y-.009,.218,.268,.019,None,'binding',6)
    if v == 0:
        # Split grain dries on a winnowing tray. A rake leans against
        # the two uprights where the wind cannot blow the tray over.
        for u in (-.202,.27):
            m.cyl(u,.633,.015,.321,.018,None,'wood',6)
        m.box(-.25,.535,.143,.32,.76,.177,'woodL')
        m.box(-.25,.527,.158,.32,.55,.212,'cut')
        for i in range(6):
            m.dome(-.185+i*.086,.635,.174,.071,'wheatL' if i%2 else 'wheat',.55,7)
        m.rod((.403,.774,.016),(.25,.593,.405),.016,None,'wood',6)
        m.rod((.199,.585,.408),(.328,.585,.408),.02,None,'cut',6)
        drape(m,.041,.508,.192,.211,.125,dye)
    elif v == 1:
        # A second wash, with blue facing on a tunic, a drying belt
        # and a pale apron draped over the edge of the wooden tub.
        for a in (-.107,.162,.433):
            m.box(a-.01,.782,.384,a+.022,.816,.434,'cut')
        for z in (.225,.349):
            m.box(.13,.783,z,.32,.814,z+.023,dye)
        m.box(.658,.79,.137,.716,.808,.415,'rug')
        drape(m,.776,.207,.19,.127,.122,'linen')
        m.box(.82,.345,.169,.883,.431,.204,'petal')
    else:
        # The vegetable bed needs cane supports and a twine trellis.
        for u in (-.753,-.594,-.435):
            m.rod((u,.846,.012),(u+.038,.834,.348),.013,.009,'cut',5)
        for z in (.149,.293):
            m.rod((-.74,.839,z),(-.398,.839,z),.01,None,'rope',5)
        for j in range(7):
            u = -.724+j*.048
            m.ball(u,.819,.186+.086*sin(j),.046,'leafC' if j%2 else 'leafB',1.25,6)
            if j%2:
                m.ball(u,.785,.195+.086*sin(j),.03,'flowerW',.76,5)
        blossoms(m,.48,-.423,.014,'weld',.8)


def cottage(m, floors, v, settled):
    a,b,c,d = ((-.74,-.7,.38,.28),(-.38,-.7,.74,.28),(-.74,-.7,.28,.42))[v]
    rect = a,b,c,d
    w = c-a
    u = w*.34
    dye = ('shadeBlue','shadeMadder','shadeLeaf')[v]
    # One limewashed strip runs back to the shed. It stops at both
    # door jambs. The stripe follows the rise of the stone footing.
    for left,right in ((.013,u-.13),(u+.13,w-.013)):
        m.on(rect,'f',left,right,.1,.132,.007,.022,'fresco' if not settled else dye)
    for side in 'lr':
        m.on(rect,side,.016,d-b-.016,.105,.134,.003,.022,'mend' if not settled else dye)
    m.on(rect,'f',u-.146,u+.146,.326,.365,.019,.053,dye)
    m.rod((a+u+.052,b-.054,.154),(a+u+.052,b-.037,.154),.021,None,'bronzeL',7)
    for j in (-1,1):
        m.box(a+u+j*.128-.009,b-.043,.034,a+u+j*.128+.009,b-.021,.341,'cut')
    # A hanging, a shade for the wool, or a creeper trained along the
    # gable. Each can also be seen from the road on the other side.
    if floors > 1:
        if v == 0:
            m.box(a+.15,b-.075,.466,a+.44,b,.502,'woodL')
            drape(m,a+.281,b-.096,.509,.254,.166,dye)
        elif v == 1:
            drying(m,a+w*.74,b-.012,.73,.4,dye)
        else:
            swag(m,a+w*.5,b-.052,.799,.588,.11,'petal')
    if settled:
        x = a-.28 if v==1 else c+.28
        # A grape arbor, a paved place to eat and a flowering vine.
        for i in range(5):
            y = -.544+i*.139
            for k in range(3 if v!=1 else 2):
                m.ball(x+.128*cos(2*i),y+.015*k,.47+.036*sin(1.6*i)+.013*k,
                       .032,('flowerW','flower','weld')[v],.89,6)
        if v==0:
            drape(m,x,-.62,.415,.267,.139,'shadeBlue')
            m.plates(x,.023,.023,3,.78)
        elif v==1:
            swag(m,x,-.615,.419,.406,.084,'weld')
            m.basket(x-.039,.003,.024,1.08,'grape')
        else:
            m.rod((x-.195,-.603,.337),(x+.194,-.603,.337),.014,None,'cut',6)
            for i in range(3):
                m.ball(x-.122+i*.103,-.602,.293,.038,'grape',1.47,6)
        blossoms(m,a+w*.56,-.814,.012,('petal','weld','flower')[v],.66)
    else:
        # The bench by the side wall is already in the base model.
        x = a-.28 if v==1 else c+.28
        if v == 0:
            # Hung slip bowls and a plank with two pots in the sun.
            for u in (.53,.71,.89):
                m.on(rect,'r',u-.011,u+.011,.263,.29,.008,.072,'iron')
                m.rod((c+.036,b+u,.232),(c+.079,b+u,.232),.064,.051,'samian',10)
                m.rod((c+.078,b+u,.232),(c+.082,b+u,.232),.042,None,'fresco',10)
            m.jar(x,-.441,.118,.84,'shadeBlue')
            m.plates(x,-.23,.118,2,.75,'linen')
        elif v == 1:
            # The dyer's rinsing tub has a straining cloth. Two coloured
            # strands on the short rail are still dripping over it.
            m.rod((.45,.333,.31),(.712,.333,.31),.015,None,'wood',6)
            drape(m,.59,.312,.316,.242,.217,'shadeMadder')
            m.box(x-.04,-.45,.116,x+.045,-.245,.19,'clothB')
            m.box(x-.045,-.37,.19,x+.047,-.303,.2,'linen')
        else:
            # The axe is out. A tenon, the pegged end of the new beam
            # and curled shavings give the spare timber a purpose.
            m.box(.367,.336,.012,.753,.468,.096,'woodL')
            m.box(.752,.375,.036,.842,.418,.074,'cut')
            m.cyl(.68,.407,.088,.109,.024,None,'cut',7)
            for j in range(4):
                m.rod((.43+j*.097,.366,.022),(.396+j*.088,.253,.023),.013,.006,'cut',5)
    # A back sill is used for flowers or a jug, above the woodshed.
    m.on(rect,'b',w*.3-.133,w*.3+.133,.131,.157,.003,.101,'cut')
    if settled:
        blossoms(m,c-w*.3,d+.072,.157,('weld','petal','flower')[v],.62)
    else:
        m.jar(c-w*.3-.06,d+.053,.157,.639,'samian')


def shelter(m, arriving, v):
    # A strip salvaged from an old blanket reinforces the entrance. Follow
    # the sag of the canvas itself, so the cloth never floats above the tent.
    dye = 'shadeLeaf' if arriving else ('shadeMadder','shadeBlue')[v]
    if arriving:
        m.at(-.3,.28)
        start, end, w, h = -.4,.4,.36,.52
    else:
        start, end, w, h = -.2,.44,.34,.54
    for s in (-1,1):
        def hem(i, t):
            if arriving:
                return (s*(w*(1-t)-.035*sin(pi*t)+.007), start+i*(end-start)/7,
                        h*t-.03*sin(pi*i/7)*t+.007)
            return (s*(w*(1-t)**1.12+.007), start+i*(end-start)/8,
                    h*t-.03*sin(pi*t)*(1+.5*sin(i*1.9))+.016)
        for t,up in ((0,.33),(.33,.66),(.66,1)):
            m.add([hem(0,t),hem(1,t),hem(1,up),hem(0,up)],[(0,1,2,3)],dye)
            m.rod(hem(1,t),hem(1,up),.009,None,'petal',5)
        if not arriving and v == 1:
            # The blue hem runs along the foot of the tent. Ties hold the
            # two layers of linen where the ridge pole rubs against them.
            for i in range(1,8):
                m.rod(hem(i,.093),hem(i+1,.093),.008,None,dye,5)
            for i in (2,4,6):
                m.rod(hem(i,.77),hem(i+.34,.81),.009,None,'binding',5)
                m.rod(hem(i,.81),hem(i+.34,.77),.008,None,'binding',5)
        m.rod((0,start-.026,h+.01),(s*w,start-.016,.008),.013,None,'cut',5)
        m.cyl(s*(w+.084),end,.041,.067,.021,None,dye,6)
    m.at()
    if arriving:
        # A meal laid out beside the cart, and the bag of spare harness.
        mat(m,.365,-.744,.403,.248,'shadeLeaf')
        m.plates(.306,-.629,.032,2,1.08,'samian')
        m.dome(.424,-.577,.03,.063,'bread',.53,7)
        m.rod((.712,-.535,.023),(.605,-.635,.03),.01,None,'cut',6)
        m.ball(.593,-.651,.034,.024,'cut',.56,6)
        m.at(.52,.06,0,.5)
        for t in (-.12,.116):
            m.rod((-.18,t,.345),(.16,t,.345),.015,None,'rope',6)
        m.at()
    elif v==0:
        # The small bronze figure stays in the centre of the chest.
        m.box(.213,-.376,.153,.275,-.285,.174,'linen')
        m.cyl(-.34,-.3,.193,.212,.032,None,'cut',7)
        mat(m,.017,-.417,.263,.153,'rug')
    else:
        m.rod((-.33,-.31,.102),(-.273,-.312,.234),.01,None,'cut',6)
        m.ball(-.309,-.311,.158,.029,'shadeMadder',1.33,7)
        m.rod((-.31,-.341,.152),(-.219,-.355,.058),.007,None,'shadeMadder',5)
        m.box(.254,-.356,.106,.357,-.34,.126,'shadeBlue')


def plot(m):
    # A taut diagonal only at the corner. The centre receives people
    # moving in, and the earth there must remain level and clear.
    for sign in (-1,1):
        x, y = sign*.86, sign*.86
        m.rod((x,y,.17),(x-sign*.127,y,.239),.012,None,'wood',6)
        m.add([(x,y,.169),(x-sign*.119,y,.234),(x-sign*.153,y,.139),
               (x-sign*.018,y,.094)],[(0,1,2,3)],'shadeMadder')
        m.rod((x-sign*.317,y,.134),(x,y-sign*.317,.132),.008,None,'linen',4)
    for x,y in ((-.436,-.396),(-.233,-.396),(-.436,-.256)):
        m.box(x,y,.09,x+.022,y+.092,.095,'mend')
    # A marked boundary, a short break for the door, and two prints
    # across the fresh line where the surveyor stepped over.
    for i in range(8):
        x=-.68+i*.181
        if i not in (3,4):
            m.box(x,-.686,.012,x+.169,-.658,.02,'lime2')
    for x,y in ((.42,-.697),(.313,-.556)):
        m.rod((x,y,.023),(x+.011,y+.059,.024),.022,.03,'dig',6)
    m.rod((.512,.568,.021),(.672,.334,.036),.017,None,'woodL',6)
    m.rod((.47,.537,.024),(.577,.603,.024),.035,None,'wood',7)
    # The surveyor has tested the ground along two sides of the house.
    # Damp soil shows at the bottom. Each spadeful lies beside its cut.
    for x,y,count in ((-.676,-.598,9),(.641,-.526,5)):
        for i in range(count):
            t = y+.094*i
            lip = .011*sin(2.7*i)
            m.box(x-.043,t,.012,x+.041+lip,t+.092,.016,'soilD' if i%3 else 'soil')
            m.box(x-.043,t,.015,x-.026,t+.089,.023,'cut')
            m.dome(x-.101+lip,t+.04,.013,.052+.009*cos(i),'dig',.51,6)
            if i%3 == 1:
                m.dome(x-.122,t+.017,.03,.03,'stone2',.69,5)
        m.box(x-.051,y-.026,.013,x+.039,y-.006,.019,'lime2')


def site(m, floors):
    # The hoist, plumb line and level move up with the scaffolding.
    h = floors*F
    z = h-.1 if floors>1 else .24
    m.cyl(.706,-.735,.017,h+.27,.021,None,'woodN',7)
    m.rod((.705,-.737,h+.227),(.429,-.89,h+.227),.024,None,'cut',6)
    m.rod((.702,-.741,h+.024),(.547,-.821,h+.227),.016,None,'wood',6)
    for t in (.01,.17,.225):
        m.cyl(.705,-.735,h+t,h+t+.033,.029,None,'rope',8)
    m.rod((.454,-.877,h+.227),(.454,-.877,z+.185),.009,None,'rope',5)
    for s in (-1,1):
        m.rod((.454,-.877,z+.185),(.454+s*.077,-.877,z+.076),.009,None,'rope',5)
    m.basket(.454,-.877,z,1.04,'rawbrick')
    m.rod((-.746,-.816,h+.07),(-.746,-.816,.113),.009,None,'linen',6)
    m.cyl(-.746,-.816,.051,.131,.012,.042,'bronze',7)
    m.box(-.791,-.809,h-.058,-.696,-.775,h+.041,'shadeMadder')
    m.box(-.81,-.817,h-.014,-.674,-.811,h+.002,'petal')
    # A square of folded blue cloth protects the waiting tiles from lime.
    drape(m,.269,.892,.177,.307,.106,'shadeBlue')
    m.rod((.096,.873,.151),(.458,.873,.151),.021,None,'woodL',6)
    for x in (.12,.43):
        m.cyl(x,.878,.009,.151,.018,None,'wood',6)
    m.rod((-.51,-.463,h+.028),(-.312,-.413,h+.019),.014,None,'cut',6)
    m.rod((-.511,-.502,h+.032),(-.542,-.428,h+.032),.026,None,'iron',6)


def ruin(m):
    # Slivers of the painted border cling to the back wall. The two
    # unburnt courses on the ground follow the direction of its fall.
    for i in range(5):
        x = -.701+i*.088
        m.box(x,.162,.082,x+.084,.181,.152 if i!=3 else .118,'roomR')
        m.box(x,.158,.082,x+.079,.184,.102,'fresco')
    for i in range(7):
        x,y = .057+.083*(i%4),.287+.107*(i//4)
        m.box(x,y,.012,x+.079,y+.096,.024,'mend' if i%2 else 'friezeB')
    # The outer corner kept some of its lime coat. A strip of brick
    # shows between two patches. The loose pieces fell directly below.
    for i,high in enumerate((.341,.378,.281,.242,.271,.194,.164)):
        x = -.786+.08*i
        m.box(x,.264,.103,x+.078,.269,.148,'roomR')
        if i not in (2,5):
            m.box(x,.265,.148,x+.081,.27,high,'weathered')
            m.box(x,.267,high-.026,x+.055,.274,high,'mend')
        else:
            m.box(x,.266,.16,x+.069,.274,.197,'brickD')
        m.prism([(x,.291),(x+.067,.305),(x+.042,.352+.024*sin(i))],.012,.03,
                'mend' if i%3 else 'roomR')
    m.turn(-.526,-.517,.181,[(.065,0),(.09,.04),(.069,.048)],'soot',10)
    m.cyl(-.526,-.517,.219,.226,.069,None,'ashL',9)
    for i in range(3):
        m.rod((.191+i*.091,-.639,.023),(.252+i*.096,-.56,.03),.022,.013,'tileB',6)
    for x in (-.157,.159):
        m.box(x-.018,-.805,.183,x+.017,-.77,.229,'bronze')


def border(m, rect, side, a, b, z, pigment):
    """A painted border below a ledge, with a square yellow corner tile."""
    panel = {'shadeBlue':'panelBlue','shadeMadder':'panelRed','shadeLeaf':'panelGreen'}[pigment]
    # The painter worked on the plaster, with no lip to cast a second shadow.
    depth = .016 if z < .2 else .026
    m.on(rect,side,a,b,z,z+.034,depth-.003,depth,panel)
    m.on(rect,side,a,b,z+.034,z+.047,depth-.003,depth,'panelLime')
    for t in (a+.043,b-.043):
        m.on(rect,side,t-.018,t+.018,z,z+.034,depth,depth+.005,'weld')


def handles(m, x, y):
    for s in (-1,1):
        for z in (.068,.268):
            m.box(x+s*.014,y-.039,z,x+s*.088,y-.027,z+.018,'bronze')
            m.ball(x+s*.069,y-.042,z+.009,.012,'weld',1,5)
        m.rod((x+s*.039,y-.026,.171),(x+s*.039,y-.053,.171),.014,None,'bronzeL',6)


def sundial(m, x, y, z):
    """A wall dial facing the courtyard. The brass pin points out over the paving."""
    m.box(x-.126,y-.032,z,x+.126,y,z+.168,'travL')
    m.box(x-.14,y-.051,z+.157,x+.14,y,z+.186,'fresco')
    for j in range(7):
        a = (j-3)*.361
        m.rod((x+.08*sin(a),y-.036,z+.135-.08*cos(a)),
              (x+.113*sin(a),y-.036,z+.135-.113*cos(a)),.008,None,'friezeR',5)
    m.rod((x,y-.031,z+.135),(x+.014,y-.116,z+.1),.012,.006,'bronze',6)


def house(m, floors, v, settled):
    # The first household sells loaves, the second keeps dyed lengths
    # of cloth, the third fires red ware. Leave the doorway signs clear.
    rect = (-.8,-.76,.8,.22)
    g = -1 if v == 1 else 1
    dye = ('shadeBlue','shadeMadder','shadeLeaf')[v]
    handles(m,0,-.76)
    border(m,rect,'r',.024,.955,.122,dye)
    # A strip of glazed tiles on the yard side protects the plaster from splashes.
    m.on(rect,'l',.024,.955,.104,.143,.012,.026,dye)
    m.on(rect,'l',.024,.955,.143,.161,.012,.027,'petal')
    for x in (-.768,.768):
        m.box(x-.022,-.793,.017,x+.022,-.755,.146,'travL')
    if floors > 1:
        # The wall bracket has a second pin for taking the cloth in.
        on_side = 'l' if v==1 else 'r'
        for t in (.089,.879):
            m.on(rect,on_side,t-.021,t+.021,.423,.614,.012,.055,'oakL')
            m.on(rect,on_side,t-.018,t+.018,.53,.56,.054,.084,'weld')
        # The washing in doors.ts occupies the first upper window.
        # Shade the bench below it, or the windows one floor higher.
        x = -.8 if v==1 else .8
        m.at(x,-.24,0,g*pi/2)
        if v==0:
            drying(m,0,-.014,.429 if floors==2 else 1.157,.622,dye,.166)
        elif v==1:
            m.box(-.292,-.073,.341,.292,0,.375,'oak')
            drape(m,.077,-.093,.394,.302,.213,dye)
            drape(m,-.151,-.099,.394,.105,.162,'linen')
        else:
            swag(m,0,-.059,.384 if floors==2 else 1.132,.623,.104,'weld')
            m.box(.239,-.061,.177,.419,0,.211,'oakD')
            m.plates(.332,-.043,.212,3,.8)
        m.at()
        if settled:
            swag(m,(.16 if v==1 else -.16),-.928,.549,.938,.102,'flowerW' if v==1 else 'weld')
        else:
            x = (.187 if v!=1 else -.247)
            blossoms(m,x,-.855,.42,('weld','petal','flower')[v],.71)
        if floors==3:
            border(m,rect,'f',.03,1.57,.82,dye)
            # Fold the coverlet over the open window's sill. The striped
            # awning below still needs room to roll up against the wall.
            x = .18 if v==1 else -.18
            m.box(x-.15,-.86,.895,x+.15,-.759,.926,'oakL')
            drape(m,x,-.869,.94,.262,.074,'rug' if v==0 else dye)
    else:
        # A painted tablet on the end wall hangs clear of the pots.
        m.on(rect,'l',.313,.64,.164,.338,.018,.036,dye)
        for t in (.367,.462,.557):
            m.on(rect,'l',t-.022,t+.022,.22,.294,.034,.043,'fresco')
    # A strip of painted tiles caps the back garden wall. The climbing
    # roses and kitchen herbs stay behind it, clear of the statue's path.
    c = .46*g
    for i in range(6):
        x=c-.309+i*.104
        m.box(x,.794,.201,x+.099,.856,.227,'tileB' if i!=1 else 'tileD')
    if settled:
        for i in range(5):
            y=.296+i*.108
            m.ball(c+.235*g,y,.224+.036*sin(1.9*i),.053,'leafA',1.14,6)
            m.ball(c+.258*g,y,.278+.036*sin(1.9*i),.034,
                   ('weld','rosePink','petal')[v],.93,6)
        for u in (-.184,.186):
            m.cyl(c+u,.825,.224,.251,.051,None,'travL',9)
            m.ball(c+u,.825,.277,.04,'antef',1.15,7)
    else:
        m.at(c,.858,.118,pi)
        if v == 0:
            m.box(-.25,-.086,-.041,.254,.006,-.008,'woodL')
            for j in range(4):
                x = -.187+.124*j
                m.dome(x,-.04,.002,.058,'bread',.65,7)
                m.rod((x-.023,-.067,.038),(x+.029,-.039,.038),.008,None,'linen',5)
        elif v == 1:
            drape(m,-.02,-.029,.134,.328,.169,'shadeBlue')
        else:
            m.box(-.25,-.076,-.086,.25,.005,-.054,'tufa')
            for j in range(3):
                m.jar(-.148+j*.147,-.046,-.052,1.14-j*.157,'samian' if j!=1 else 'cream')
        m.at()
    # High in the wing gable is a little painted roundel.
    low = (floors-1)*F if floors>1 else F*.92
    m.rod((-c,.797,low+.064),(-c,.819,low+.064),.064,None,dye,12)
    m.rod((-c,.817,low+.064),(-c,.829,low+.064),.028,None,'weld',9)


def court(m, floors, v):
    from homes import court_rect
    rect = court_rect(m, v)
    h = floors*F+.03
    colour = ('shadeBlue','shadeMadder','shadeLeaf')[v]
    handles(m,0,-.78)
    # A narrow mosaic on each side of the open entrance. A person
    # coming out of the doorway crosses a plain pale slab.
    for s in (-1,1):
        for j in range(4):
            x=s*(.143+.043*j)
            m.box(x-.019,-.95,.025,x+.019,-.916,.03,colour if j%2 else 'weld')
        m.cyl(.20*s,-.88,.312,.382,.036,None,colour,12)
        m.cyl(.20*s,-.88,.379,.397,.044,None,'weld',12)
    swag(m,0,-.926,.437,.445,.07,'weld' if v!=2 else 'petal')
    for side in 'rl':
        for k in range(1,floors):
            border(m,rect,side,.017,1.6,k*F+.043,colour)
    # One household collects rain in the courtyard, one keeps a roof
    # garden, and one dries herbs from the heat of its two flues.
    if v == 0:
        # The two ground-floor casements flank the fountain.
        m.at(.847,.273,0,pi/2)
        m.box(-.168,-.024,.125,.164,.001,.395,'friezeB')
        m.box(-.18,-.034,.363,.18,-.012,.397,'travL')
        for s in (-1,1):
            m.rod((0,-.031,.22),(.109*s,-.034,.313),.019,.008,'petal',6)
        m.ball(0,-.052,.246,.035,'weld',1,7)
        m.at()
        if floors>=3:
            for j in range(3):
                m.cyl(-.076+.067*j,.032,h+.161,h+.222,.021,None,'flowerW',7)
        else:
            for s in (-1,1):
                m.box(-.142,.065+.129*s,h+.068,.142,.08+.129*s,h+.081,'travL')
    elif v == 1 and floors>=3:
        # A shaded table, a half-finished meal, a wet towel and a
        # bench against the low wall of the roof terrace.
        m.plates(.432,-.269,h+.131,2,.81,'samian')
        m.jar(.496,-.205,h+.131,.56,'blue')
        m.box(-.553,-.375,h+.038,-.425,.013,h+.15,'oak')
        m.box(-.566,-.361,h+.15,-.404,.007,h+.187,'shadeBlue')
        drape(m,.46,-.805,h+.155,.424,.231,'shadeBlue')
        blossoms(m,.09,.643,h+.042,'weld',1.02)
        sundial(m,-.09,.12,h+.114)
        for i in range(5):
            a=.16+i*.115
            m.box(a,-.603,h+.224,a+.114,-.59,h+.305,'linen' if i%2 else 'shadeMadder')
            m.box(a,-.609,h+.233,a+.114,-.602,h+.249,'weld')
    elif v == 2 and floors>1:
        for x,y in ((-.42,.1),(.38,-.2)):
            m.box(x-.073,y-.071,h+.373,x+.073,y+.071,h+.41,'friezeR')
            m.box(x-.077,y-.077,h+.401,x+.077,y+.077,h+.417,'travL')
        m.at(-.84,.041,0,-pi/2)
        m.box(-.339,-.068,.339,.349,.003,.374,'oakL')
        for i in range(5):
            u=-.27+i*.132
            m.rod((u,-.054,.369),(u,-.064,.214),.009,.034,'oliveB',6)
            m.cyl(u,-.064,.149,.246,.052,.025,('leafC','wheatD','leafB')[i%3],7)
        m.at()
    if floors>1:
        z = min(floors-1,2)*F+.03
        x = (-.29,.29,0)[v]
        drape(m,x,-.946,z+.152,.273,.189,colour)
        if v==0:
            m.at(-.84,.224,0,-pi/2)
            drying(m,0,-.043,h-.094,.607,'shadeBlue',.102)
            m.at()
        elif v==1:
            m.at(.84,-.383,0,pi/2)
            drying(m,0,-.027,.757,.572,'shadeMadder',.115)
            m.at()
        else:
            swag(m,.028,-.822,.801,1.351,.114,'petal')
    # A sloping shelf outdoors holds the supper bowls the first
    # household rinsed, the second's yarn or the third's oil jars.
    m.at(-.334,.856,.059 if floors==1 else .131,pi)
    m.box(-.154,-.118,.11,.172,.003,.139,'cut')
    for u in (-.119,.12):
        m.rod((u,0,.021),(u,-.099,.113),.017,None,'wood',6)
    if v==0:
        m.plates(.048,-.062,.141,5,.965,'samian')
        m.jar(-.08,-.053,.14,.82,'blue')
    elif v==1:
        drape(m,.008,-.119,.164,.259,.072,'rug')
    else:
        for u in (-.089,.052):
            m.jar(u,-.054,.139,.927,'clay')
    m.at()


def pediment(m, v, eaves):
    """Fired clay and gilding survive above the little shop fronts."""
    x,y,r = ((.53,-.76,.29),(-.48,-.78,.34),(.03,-.76,.69))[v]
    pigment = ('panelBlue','panelRed','panelGreen')[v]
    z = eaves+.02
    reach = r*.75
    height = .24 if v==2 else .117
    m.add([(x-reach,y-.008,z),(x+reach,y-.008,z),(x,y-.008,z+height)],
          [(0,1,2)],pigment)
    m.rod((x-reach,y-.012,z),(x+reach,y-.012,z),.014,None,'weld',6)
    if v!=2:
        # A grape on the gallery house, ears of wheat over the bakery.
        for s in (-1,1):
            m.rod((x+s*.056,y-.019,z+.024),(x+s*.154,y-.019,z+.037),
                  .019,.006,'weld' if v==0 else 'petal',6)
        return
    for s in (-1,1):
        m.rod((x+s*.117,y-.013,z+.052),(x+s*.424,y-.013,z+.039),.012,.006,'weld',6)
        for j in range(4):
            u=x+s*(.14+j*.054)
            m.rod((u,y-.017,z+.05),(u+s*.05,y-.017,z+.126-.02*j),
                  .02,.006,'petal',6)
    for i in range(7):
        a = i*pi/6
        m.rod((x+.073*cos(a),y-.021,z+.11+.073*sin(a)),
              (x+.11*cos(a),y-.021,z+.11+.11*sin(a)),.011,.008,'weld',6)


def fine(m, rect, v, z, level):
    """Finish one independent part of the best houses, including its rear."""
    from handsome import H
    x0,y0,x1,y1 = rect
    width,depth = x1-x0,y1-y0
    dye = ('shadeBlue','shadeMadder','shadeLeaf')[v]
    if level == 'foot':
        x = (.28,.35,.03)[v]
        handles(m,x,y0)
        # The door sill wraps a strip of red, white and black tesserae.
        for j in range(7):
            a = x-.152+.044*j
            m.box(a,y0-.13,.035,a+.04,y0-.094,.04,('friezeR','petal','friezeB','weld')[j%4])
        for s in (-1,1):
            m.cyl(x+s*.134,y0-.028,.059,.093,.027,None,dye,7)
            m.cyl(x+s*.134,y0-.028,.265,.288,.027,None,'weld',7)
        # Keep the corner shop's low stonework visible below its bench.
        if v:
            border(m,rect,'r',.018,depth-.018,.076,dye)
        else:
            border(m,rect,'r',.018,depth-.018,.329,dye)
        for a,b in ((.046,width/2-.157),(width/2+.157,width-.046)):
            border(m,rect,'b',a,b,.081,dye)
        if v==0:
            # One loaf is broken. A wicker cover hangs on the end wall.
            for j in range(3):
                u = -.607+.093*j
                m.rod((u-.021,-.846,.19),(u+.014,-.852,.193),.009,None,'petal',5)
            m.rod((.815,-.219,.245),(.86,-.219,.245),.105,.096,'wheatD',12)
            m.rod((.859,-.219,.245),(.873,-.219,.245),.069,.075,'sack',12)
            m.box(.848,-.311,.242,.883,-.132,.262,'cut')
            blossoms(m,.874,-.578,.014,'weld',.868)
        elif v==1:
            # Wine on the little courtyard table. The wreath and lamp
            # belong to separate layers at the gate and beside the door.
            m.box(-.066,-.493,.02,.133,-.311,.042,'travL')
            m.cyl(.029,-.409,.041,.161,.038,None,'tufaL',8)
            m.cyl(.029,-.409,.159,.18,.126,None,'travL',12)
            m.jar(-.012,-.415,.182,.88,'samian')
            m.plates(.09,-.388,.18,2,.63,'fresco')
            blossoms(m,.606,-.429,.019,'petal',.882)
            m.box(.765,-.67,.103,.828,-.344,.141,'friezeR')
        else:
            # Kitchen garden between the two tall cypresses.
            for j in range(3):
                blossoms(m,-.794,-.47+j*.165,.014,('weld','flower','petal')[j],.727)
            m.box(.768,-.623,.006,.866,-.379,.162,'travB')
            m.box(.738,-.651,.144,.896,-.358,.18,'travL')
            m.box(.761,-.624,.181,.879,-.387,.186,'water')
            m.rod((.72,-.507,.278),(.814,-.507,.246),.022,None,'bronzeL',7)
            m.rod((.815,-.507,.244),(.813,-.507,.18),.007,None,'water',5)
    elif level == 'mid':
        # Leave the rail below the window. An extra floor can be repeated
        # without an extra shop sign, awning or set of washing.
        for side,span in (('r',depth),('b',width)):
            border(m,rect,side,.024,span-.024,z+.021,dye)
        u = (.82,1.38,.69)[v]
        m.on(rect,'f',u-.137,u+.136,z+.056,z+.082,.012,.082,'travL')
        for s in (-1,1):
            m.on(rect,'f',u+s*.096-.014,u+s*.096+.014,z+.017,z+.06,.02,.067,'oakL')
        for j in range(3):
            m.ball(x0+u+.071*(j-1),y0-.066,z+.114,.037,'leafB',.9,6)
            m.ball(x0+u+.066*(j-1),y0-.089,z+.139-.012*j,.025,
                   ('flower','weld','petal')[v],.91,7)
    else:
        pediment(m,v,z+H)
        if v == 0:
            # The canopy of vine leaves remains a separate seasonal layer.
            swag(m,-.262,-.768,z+.36,.958,.109,'weld')
            drape(m,-.296,-.759,z+.141,.31,.169,'shadeBlue')
            blossoms(m,.094,-.398,z+.021,'flower',.771)
            for x in (-.77,-.44,-.11,.21):
                m.cyl(x,-.71,z+.281,z+.314,.039,None,'friezeB',9)
                m.cyl(x,-.71,z+.312,z+.328,.042,None,'weld',9)
        elif v==1:
            drape(m,.282,-.378,z+.147,.305,.212,'rug')
            swag(m,-.48,-.817,z+.253,.55,.084,'petal')
            # The right wall carries the removable line of clothes.
            # Build the diagonal braces at a fixed local height. Otherwise
            # rounding can turn a hexagonal post on the fourth storey.
            m.at(-.82,.375,z,-pi/2)
            drying(m,0,-.026,.244,.563,'shadeMadder',.132)
            m.at()
        else:
            # The changing flower boxes are between these small painted
            # pilasters. The cornice is continuous across the facade.
            for u in (.45,.921):
                m.on(rect,'f',u-.023,u+.023,z+.018,z+.211,.01,.042,'travL')
                m.on(rect,'f',u-.034,u+.034,z+.168,z+.209,.04,.055,'weld')
            m.at(-.66,-.346,0,-pi/2)
            drying(m,0,-.022,z+.219,.59,'shadeLeaf')
            m.at()
        # Folded coverlet on the rear sill. The blind is rolled up on
        # the two houses with a terrace, leaving a short linen hem.
        m.at(x1-width*(.78,.22,.5)[v],y1,z,pi)
        drape(m,0,-.046,.078,.27,.11 if v!=2 else .214,dye)
        m.at()


def fittings(m, name, floors, v):
    if name == 'home0':
        hut(m,v)
    elif name in ('home1','home1s'):
        cottage(m,floors,v,name.endswith('s'))
    elif name in ('home2','home2s'):
        house(m,floors,v,name.endswith('s'))
    elif name == 'home3':
        court(m,floors,v)
    elif name == 'home4' and floors == 1:
        from handsome import H, COURT_LIFT
        pediment(m,v,H+COURT_LIFT if v==1 else H)
    elif name in ('tent','arrive'):
        shelter(m,name=='arrive',v)
    elif name == 'plot':
        plot(m)
    elif name == 'homesite':
        site(m,floors)
    elif name == 'ruinhome':
        ruin(m)

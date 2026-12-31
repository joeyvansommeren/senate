"""Large, legible shapes at the working edge of a building.

The same model casts the shadows and hides the parts of a moving layer
behind the roof. Never move a fitting into the path of a worker or load.
"""
from math import cos, sin, pi

import works_life as life


def painted(m, x, y, z, k, clay, band):
    m.jar(x, y, z, k, clay)
    m.cyl(x, y, z+.079*k, z+.106*k, .054*k, .051*k, band, 12)
    m.cyl(x, y, z+.158*k, z+.17*k, .029*k, .032*k, band, 12)
    m.cyl(x, y, z+.17*k, z+.175*k, .021*k, None, 'workReveal', 9)


def pottery(m):
    # The handles of the front row alternate with the necks behind it.
    for x, k, glaze, stripe in ((-.335,1.31,'samian','selvedge'), (-.15,1.53,'stripBlue','stripGold'),
                                (.045,1.18,'cream2','wine'), (.216,1.36,'samian','selvedge')):
        painted(m, x, -.393, .07, k, glaze, stripe)
    for x in (-.324, -.118, .096, .23):
        m.jar(x, -.256, .17, .87, 'cream2' if x < .2 else 'lagoon')
    painted(m, .373, -.364, .015, 1.8, 'stripBlue', 'selvedge')
    for x in (-.349, -.19, -.035, .126):
        m.plates(x, -.199, .27, 4 if x < -.1 else 3, .92, 'samian')


def loaf(m, x, y, z, r):
    m.ball(x, y, z, r, 'bread', .71, 11)
    for d in (-1, 1):
        m.rod((x-.53*r,y-d*.43*r,z+.51*r), (x+.53*r,y+d*.43*r,z+.51*r), .012, None, 'flour', 6)


def collar(m, x, y, z, r, brick):
    # Follow the old dome, leaving the iron repair in the middle exposed.
    for a, material in ((.09, brick), (.79, 'cream2'), (1.13, brick)):
        m.turn(x, y, z, [((r+lift)*cos(t), .95*(r+lift)*sin(t))
                         for t,lift in ((a-.03,0), (a,.025), (a+.105,.022), (a+.12,0))], material, 20)


def kiln(m, active):
    collar(m, -.43, .42, .2475, .4365, 'brick')
    m.turn(-.43, .42, .715, [(.11,0),(.125,.013),(.123,.049),(.1,.05)], 'soot', 12)
    # A short cover at the far end. The front shelves must stay in the
    # sun or the wall and its shadow hide every pot at street size.
    for y in (.16, .379):
        m.pole(.607, y, .588, .023, 'wood')
        m.pole(.912, y, .72, .025, 'wood')
        m.rod((.607,y,.555), (.912,y,.686), .026, m='woodL', n=5)
        m.rod((.77,y,.624), (.912,y,.446), .021, m='wood', n=5)
    m.lean(.557, .108, .946, .418, .572, .747, 'l', posts=False)
    m.box(.642,-.25,.491,.86,.121,.516,'woodL')
    if active:
        m.plates(.746,-.171,.516,5,1.12,'cream2')
        painted(m,.758,-.019,.516,.98,'samian','selvedge')
        m.plates(.769,-.804,.089,4,1.02,'cream2')
        painted(m,.597,-.837,.14,.95,'samian','selvedge')


def gallery(m, wall, y0, y1, floor, dye):
    outer = wall+.193
    for i in range(4):
        x = wall+i*.052
        m.box(x,y0,floor-.031,x+.049,y1,floor,'woodL')
    m.box(outer-.017,y0,floor-.045,outer+.018,y1,floor,'wood')
    for i in range(6):
        y = y0+.019+i*(y1-y0-.038)/5
        m.pole(outer, y, floor+.139, .014, 'wood', floor-.014)
        if i in (0, 5):
            m.rod((wall,y,floor-.178), (outer,y,floor-.017), .023, m='wood', n=5)
            m.box(wall,y-.016,floor+.12,outer+.017,y+.016,floor+.147,'woodL')
    m.box(outer-.019,y0,floor+.12,outer+.019,y1,floor+.147,'woodL')
    if dye:
        life.towel(m, outer, (y0+y1)/2, floor+.15, .216, .228, dye, pi/2)


def store(m):
    # High loading hatch and projecting tackle, clear of the three bays.
    m.box(-.306,.014,.68,.306,.451,.963,'cream')
    m.gable(-.306,.014,.306,.451,.963,.164,'y','cream',.056)
    m.box(-.199,-.005,.731,.199,.025,.948,'workReveal')
    for s in (-1,1):
        x = s*.202
        m.box(x-.023,-.026,.701,x+.023,.039,.975,'wood')
        m.box(x-.07,-.044,.756,x+.07,-.028,.938,'stripRed')
    m.box(-.316,-.052,.68,.316,.044,.74,'woodL')
    m.box(-.038,-.32,.951,.038,.384,1.019,'wood')
    m.rod((-.048,-.26,.911),(.048,-.26,.911),.055,m='bronze',n=10)
    for y in (-.302,-.221):
        m.pole(0, y, .913, .01, 'rope', .697)
    m.rod((0,-.303,.704),(0,-.224,.704),.021,m='iron',n=7)


def granary(m):
    for i in range(4):
        y, z = -.88-(i+1)*.075, .22*(4-i)/4.6
        m.box(-.312,y-.012,z-.018,.312,y+.046,z+.005,'cream2')
        m.box(-.295,y-.003,z-.044,.295,y+.004,z-.019,'woodD')
    # The sheaves belong on the ventilator. All six open bays take stock.
    for sign in (-1,1):
        x = sign*1.03
        m.box(x-.017,.181,1.393,x+.017,.539,1.581,'stripRed')
        for d in (-1,0,1):
            m.rod((x*1.024,.36,1.41), (x*1.024,.36+d*.102,1.574), .018,.03,'stripGold',6)
        m.box(x*1.021-.018,.288,1.453,x*1.021+.018,.432,1.483,'selvedge')
        for i in range(6):
            y = -.43+i*.298
            m.box(1.256*sign,y,.919,1.346*sign,y+.053,.976,'woodD')


def finish(m, name, f):
    if name == 'kiln':
        kiln(m, f == 1)
    elif name == 'family' and f > 1:
        collar(m, -.82, .72, .231, .4074, 'brick' if f > 2 else 'brickD')
        if f == 4:
            gallery(m, 1.24, .231, 1.097, .459, 'stripRed')
        elif f == 3:
            painted(m, .814, -1.085, .015, 1.88, 'stripBlue', 'stripGold')
            painted(m, 1.072, -1.148, .015, 1.41, 'samian', 'selvedge')
    elif name == 'farmhouse':
        gallery(m, .22, .515, .961, .709, 'stripRed' if f == 1 else None)
    elif name in ('store', 'store_hall'):
        store(m)
    elif name == 'granary':
        granary(m)
    elif name == 'bakery':
        collar(m, .58, .5, .18, .33, 'brick')
    elif name == 'weaver':
        # Leave the whole width of the moving shuttle in the light.
        m.box(-.926,-.086,.874,.399,.018,.938,'woodD')
        m.box(-.933,-.096,.915,.406,-.078,.952,'cut')
        if f == 1:
            life.towel(m, .153, -.069, .927, .327, .553, 'stripRed')
            life.towel(m, .359, .639, .633, .275, .41, 'stripBlue', pi/2)
    elif name == 'mint':
        # Mount the struck head on the beam, just clear of the roof tiles.
        m.box(-.55,.18,.79,-.35,.352,.852,'wood')
        m.at(-.45,.194,.882)
        for y, r, face in ((0,.193,'bronze'), (-.032,.174,'stripGold'), (-.054,.14,'bronze')):
            m.rod((0,y,0), (0,y-.034,0), r, m=face, n=20)
        m.ball(-.016,-.087,.028,.071,'stripGold',1.22,10)
        m.rod((-.006,-.115,.022), (.08,-.115,.014), .035,.014,'stripGold',6)
        m.rod((-.02,-.096,-.013), (-.017,-.096,-.079), .042,.083,'stripGold',9)
        m.at()
    elif name == 'winepress':
        m.box(-1.369,-.381,1.358,.162,-.322,1.426,'woodD')
        for i in range(3):
            y, z = -.754+.123*i, .098+i*.084
            m.box(-1.166,y-.012,z-.029,-.756,y+.034,z+.006,'cream2')
        if f != 3:
            life.branch(m, -.62, -.382, 1.409, 1.204)
            for x in (-1.145,-.223):
                for i in range(3):
                    for j in range(3-i):
                        m.ball(x+(j-1+.5*i)*.058,-.427,1.321-i*.054,.042,'blackgrape',1.14,8)
    elif name == 'oilpress':
        # Pegs and brass straps on the fixed side of the press.
        for x in (.82, 1.15):
            m.rod((x,1.032,.843), (x+.087,1.032,.843), .092, m='cut', n=10)
        for y in (-1.19,-.615,.81):
            z = .883-.046*y
            m.box(.874,y,z+.101,1.096,y+.061,z+.121,'bronzeL')
            m.rod((.863,y+.031,z),(1.107,y+.031,z),.023,m='bronzeL',n=8)
        m.turn(.985,.337,.215,[(.361,0),(.368,.023),(.328,.026)],'stripGold',18)
    elif name == 'brewhouse':
        # Under the loft the malt dries in a draught through open slats.
        for x in (-.702, -.128):
            m.box(x,-.006,.635,x+.341,.025,.79,'workReveal')
            for z in (.64,.713,.788):
                m.box(x-.015,-.041,z,x+.356,.033,z+.022,'woodL')
    elif name == 'landing':
        # The catch hangs on the seaward net while the boats are out.
        if f < 3:
            for i in range(4):
                y = -.354+i*.121
                x = .684
                m.rod((x,y,.491), (x,y,.325), .015,.044,'fish',8)
                m.ball(x,y,.297,.046,'fishL',1.36,8)
                m.add([(x,y,.421),(x,y-.052,.492),(x,y+.052,.492)],[(0,1,2)],'fishL')
                m.ball(x+.04,y,.292,.011,'hole',1,6)
    elif name == 'quay':
        # Iron sheave, axle and turns of rope where the line changes direction.
        m.rod((.291,-1.66,1.092),(.429,-1.66,1.092),.073,m='woodD',n=10)
        m.rod((.282,-1.66,1.092),(.438,-1.66,1.092),.035,m='bronzeL',n=8)
        for i in range(4):
            x = .439+i*.022
            m.rod((x,-1.19,.42),(x+.018,-1.19,.42),.068,m='rope',n=12)
    elif name == 'forester':
        for x in (.287,.968):
            m.rod((x-.004,.59,.317),(x+.004,.59,.317),.04,m='wood',n=9)
            m.rod((x-.006,.59,.317),(x+.006,.59,.317),.024,m='cut',n=9)
        for y in (.31,.874):
            m.cyl(.592,y,.646,.693,.036,None,'stripRed',8)
        # Bind the freshly cut trunks into a single load.
        for x in (-.69,-.042):
            for y in (-.826,-.421):
                m.rod((x,y,.037), (x,y+.096*(-1 if y>-.6 else 1),.291), .018,m='rope',n=6)
            m.rod((x,-.73,.291), (x,-.517,.291), .018,m='rope',n=6)
    elif name == 'claypit':
        m.cyl(.294,.12,-.054,-.032,.144,.151,'wood',12)
        m.cyl(.294,.12,-.018,.005,.154,.152,'straw',12)
        for i in range(6):
            a = i*pi/3
            m.dome(.294+.072*cos(a),.12+.072*sin(a),.023,.053,'bank' if i%2 else 'bankL',.81,7)
        m.rod((-.636,-.159,.139),(-.72,-.101,.36),.022,m='cut',n=7)
        m.rod((-.79,-.101,.36),(-.65,-.101,.36),.022,m='wood',n=7)
    elif name == 'goldyard':
        m.box(-.7,.109,.351,-.107,.172,.403,'woodL')
        life.towel(m, -.747, .124, .383, .152, .217, 'stripRed')
        m.turn(-.42,-.78,.047,[(.094,0),(.107,.019),(.086,.024)],'workEave',12)
        for i in range(4):
            m.ball(-.42+.04*cos(i*2),-.78+.035*sin(i*2),.077,.018,'stripGold',.74,7)
    elif name == 'quarryyard':
        import roof_families
        import works_roofs
        works_roofs.slope(m,(1.47,-1.43,.335),(1.47,-.85,.335),
                          (.79,-.85,.465),(.79,-1.43,.465),
                          roof_families.family_of(name))
    elif name == 'yard':
        m.lean(-.932,-.123,.386,.385,.391,.561,posts=False)
        for x in (-.813,.275):
            m.rod((x,.084,.288),(x,-.104,.391),.022,m='woodL',n=6)
    elif name == 'pighut':
        for x in (-.5,.08):
            m.box(x-.166,.13,.238,x+.166,.16,.264,'woodD')
            m.box(x-.166,.137,.264,x+.166,.16,.272,'woodL')
        m.box(-.722,-.616,.066,-.187,-.595,.117,'woodL')
    elif name == 'fold':
        m.box(-.849,.268,.268,.63,.332,.315,'workEave')
        for x in (-.4,.08,.58):
            m.rod((x,.307,.146),(x-.141,.307,.302),.018,m='woodL',n=6)

"""Things left by the trades. Use the same fittings on the body and its cutouts."""
from math import cos, sin, pi

import kit
import detail_fittings as fittings

kit.S.update({
    'stripBlue': ('#38759a', '#325675', 7, ''),
    'stripRed': ('#b3442c', '#91342a', 8, ''),
    'stripGold': ('#eaae45', '#c88533', 7, ''),
    'selvedge': ('#f5e3b7', '#ddcba2', 7, ''),
})


def towel(m, x, y, z, width, drop, dye, turn=0):
    """Fold a banded cloth over a sill, line or rail. Its loose corner curls up."""
    m.at(x, y, z, turn)
    for i in range(5):
        a, b = width*(i/5-.5), width*((i+1)/5-.5)
        def edge(u, k, v):
            return u, -.013-.023*(k%2)-v*v*.024, -v*(drop-.008*sin(k)-.027*(k == 4))
        for t, u, key in ((0, .74, dye), (.74, .85, 'selvedge'), (.85, 1, dye)):
            m.add([edge(a,i,t), edge(b,i+1,t), edge(b,i+1,u), edge(a,i,u)], [(0,1,2,3)], key)
        m.add([(a,.048,-.037), (b,.048,-.037), edge(b,i+1,0), edge(a,i,0)], [(0,1,2,3)], dye)
    for u in (-width*.36, width*.36):
        m.box(u-.011, -.029, -.033, u+.011, .018, .013, 'woodL')
    m.at()


def branch(m, x, y, z, length, fruit=None, turn=0):
    """A loop of bay or a bunch of drying fruit hung by the two ends."""
    m.at(x, y, z, turn)
    cord = [(length*(i/10-.5), -.022, -.115*sin(pi*i/10)) for i in range(11)]
    fittings.line(m, cord, .009, 'rope')
    for i, (a, b, c) in enumerate(cord):
        if i in (0,10):
            m.rod((a, .015, c), (a, -.042, c), .015, None, 'bronzeL', 6)
        else:
            m.rod((a,b,c), (a-.035,b-.024,c-.044), .022,.006,'oliveB' if i%2 else 'sprout',6)
            if fruit and i in (2,5,8):
                m.ball(a+.012,b-.021,c-.049,.029,fruit,1.1,7)
                m.ball(a-.008,b-.031,c-.078,.022,fruit,1,7)
    m.at()


def paint(m, rect, side, a, b, z, dye, depth=.015):
    m.on(rect, side, a, b, z, z+.052, depth-.008, depth, dye)
    m.on(rect, side, a, b, z+.052, z+.07, depth-.008, depth, 'selvedge')


def tab(m, x, y, z, dye, turn=0, emblem='sun'):
    """Small hanging tablet with a painted device. No writing."""
    m.at(x, y, z, turn)
    m.box(-.151,-.025,-.024,.151,.02,.018,'woodL')
    for a in (-.089, .089):
        m.rod((a,-.012,0),(a,-.028,-.096),.009,None,'iron',5)
    m.box(-.12,-.042,-.249,.12,-.019,-.064,dye)
    for h in (-.25,-.084):
        m.box(-.128,-.046,h,.128,-.015,h+.019,'stripGold')
    if emblem == 'sun':
        m.rod((0,-.041,-.156),(0,-.05,-.156),.066,None,'stripGold',10)
        m.rod((0,-.05,-.156),(0,-.056,-.156),.03,None,'selvedge',8)
    elif emblem == 'sheaf':
        for s in (-1,0,1):
            m.rod((0,-.052,-.212), (s*.054,-.052,-.104), .013,.019,'stripGold',5)
        m.box(-.04,-.06,-.192,.04,-.053,-.171,'selvedge')
    elif emblem == 'fish':
        m.ball(-.022,-.048,-.157,.056,'selvedge',.55,9)
        m.add([(.016,-.053,-.158),(.082,-.053,-.115),(.082,-.053,-.2)],[(0,1,2)],'stripGold')
        m.ball(-.047,-.093,-.151,.011,'blue',1,6)
    m.at()


def shop(m, food, active, variant):
    # Both food counters share one set of jars and shutters. The yellow shop
    # hangs red fruit and the pale one hangs garlic, on identical cords.
    rect = (-.44,-.2 if food else -.16,.44,.44)
    dye = ('stripRed' if not variant else 'lagoon') if food else 'stripBlue'
    if active:
        from town import shop_canopy
        lip, depth, high = shop_canopy(food)
        for i in range(7):
            a, b = -.46+.92*i/7, -.46+.92*(i+1)/7
            key = 'selvedge' if i%2 else dye
            m.add([(a,lip-.002,high+.004),(b,lip-.002,high+.004),
                   (b,lip+depth,.482),(a,lip+depth,.482)],[(0,1,2,3)],key)
            m.box(a,lip-.009,high-.04,b,lip+.002,high+.004,key)
    else:
        for x in (-.318,.318):
            m.box(x-.015,rect[1]-.057,.052,x+.015,rect[1]-.049,.326,'wood')
            for z in (.083,.284):
                m.rod((x,rect[1]-.056,z),(x,rect[1]-.07,z),.014,None,'iron',6)
    for side in 'lr':
        if food:
            paint(m,rect,side,.024,.588,.082,dye)
        else:
            # Leave the sun on the white gable. Edge the old blue plinth.
            m.on(rect,side,.024,.576,.081,.099,.01,.015,'stripGold')
    if food:
        branch(m,-.451,.143,.462,.421,'selvedge' if variant else 'stripRed',-pi/2)
        m.box(.205,.092,.717,.316,.231,.74,'stripRed')
    else:
        # A pot mended with a lead staple and a second one drying upside down.
        for y in (.135,.223):
            m.turn(-.48,y,.198,[(.039,0),(.041,.031),(.019,.059)],'samian',8)
        m.box(-.519,.117,.211,-.516,.15,.224,'iron')
    # Hang the wiping cloth on the peg beside the rear door. Leave a
    # strip of sunlit plaster between the cloth and the rafter ends.
    towel(m,.213,.45,.31,.112,.156,dye,pi)


def bakery(m, active):
    rect = (-.92,.08,.16,.9)
    for side in 'lr':
        paint(m,rect,side,.015,.805,.151,'stripRed')
    # A painted sheaf over the mill. At closing time the table is wiped.
    tab(m,-.777,.068,.652,'stripRed',emblem='sheaf')
    branch(m,-.168,.912,.581,.422,'stripGold',pi)
    towel(m,-.558,-.928,.171,.154,.142,'stripBlue' if active else 'linen')
    # A damper with an iron handle, a torn seam and soot round the flue.
    for i in range(4):
        m.box(.48+.052*i,.58,.751,.529+.052*i,.621,.779,'brick' if i%2 else 'brickD')
    fittings.line(m,[(.507,.301,.422),(.527,.332,.447),(.5,.36,.46),(.536,.412,.48)],.009,'brickD')
    m.rod((.748,.2,.418),(.804,.203,.418),.015,None,'iron',6)
    m.box(.783,.18,.397,.818,.231,.429,'wood')
    if active:
        for x in (-.843,-.727,-.608,-.49):
            m.rod((x-.023,-.831,.227),(x+.023,-.873,.227),.009,None,'cream2',5)


def weaver(m, active):
    rect = (-.88,0,.34,.88)
    for side in 'lr':
        paint(m,rect,side,.014,.865,.578,'stripBlue')
    # Dye tests kept in order on the high side of the workshop.
    m.rod((-.822,-.041,.889),(.316,-.041,.889),.016,None,'woodL',6)
    for i, dye in enumerate(('stripRed','stripGold','lagoon')):
        towel(m,.008+i*.116,-.036,.885,.11,.223-.039*(i%2),dye)
    # A warp-weight rack on the back corner, the pegs and last weights still threaded.
    m.box(-.849,.874,.427,-.608,.939,.46,'woodL')
    for i in range(4):
        x = -.814+i*.055
        m.rod((x,.928,.437),(x,.93,.257),.007,None,'linen',4)
        m.cyl(x,.931,.215,.283,.029,.015,'clay' if i%2 else 'samian',6)
    if active:
        towel(m,.824,.208,.469,.184,.284,'stripBlue',pi/2)


def kiln(m, active):
    # The potter hangs glaze trials where the sun falls on them.
    m.rod((.977,-.183,.272),(.977,.588,.272),.014,None,'woodL',7)
    for i, dye in enumerate(('lagoon','oldClay','stripBlue','selvedge','stripRed')):
        y = -.107+i*.129
        m.rod((.979,y,.277),(.989,y,.171),.007,None,'rope',5)
        m.rod((.98,y,.148),(.999,y,.148),.05,None,dye,8)
        m.rod((.999,y,.148),(1.003,y,.148),.021,None,'cream2',7)
    # Iron cramp around a patched flue. Never cross the mouth of the kiln.
    for z in (.648,.722):
        m.turn(-.43,.42,z,[(.113,0),(.111,.019)],'iron',12)
    if active:
        towel(m,-.73,-.969,.238,.212,.176,'lagoon')
    for i in range(4):
        m.dome(-.483+i*.042,-.844+.028*sin(2*i),.015,.026,'oldClay' if i%2 else 'cream2',.4,6)


def storage(m, name):
    import town

    store = name != 'granary'
    rect = town.STORE if store else town.GRANARY
    left, front, right, back = rect
    h = .7 if store else .98
    # A cargo sling or a tied sheaf on the solid gables. Neither reaches
    # into the loading bays, even when the last sack has gone inside.
    for side in (-1,1):
        x = right+.073 if side > 0 else left-.073
        y = (front+back)/2
        if store:
            m.box(x-.018,y-.19,.304,x+.018,y+.19,.626,'woodD')
            for z in (.353,.454,.555):
                m.rod((x,y-.172,z),(x,y+.172,z),.039,None,'woodL',6)
            for d in (-1,1):
                m.rod((x+side*.041,y+d*.127,.299),(x+side*.041,y+d*.127,.631),.021,None,'rope',6)
        else:
            m.box(x-.026,y-.22,.291,x+.026,y+.22,.886,'band')
            for d in (-1,0,1):
                xx = x+side*.047
                m.rod((xx,y-d*.07,.343),(xx,y+d*.12,.698),.029,.021,'wheat',6)
                m.rod((xx,y+d*.12,.666),(xx,y+d*.161,.821-.058*abs(d)),.046,.012,'wheatL',7)
            m.rod((x+side*.08,y-.094,.497),(x+side*.08,y+.094,.497),.024,None,'cut',6)
    for side in 'lr':
        paint(m,rect,side,.03,back-front-.03,h-.134,'stripBlue' if store else 'stripRed',.036)
    for y, turn, sign in ((front,0,-1),(back,pi,1)):
        for i, dye in enumerate(('stripRed','stripBlue','lagoon')):
            # Colour marks pair the loading bays with their stopping places.
            centre = (i-1)*(right-left)/3
            x = centre-.22
            m.box(x-.072,y,h-.133,x+.072,y+sign*.029,h-.043,dye)
            m.box(x-.051,y+sign*.03,h-.096,x+.051,y+sign*.037,h-.072,'selvedge')
    if store:
        for side in (-1,1):
            # Two hooks and a rolled sling beside the side window.
            x = side*1.442
            for y in (.952,1.104):
                m.rod((x,y,.534),(x+side*.048,y,.534),.011,None,'iron',6)
            towel(m,x+side*.023,1.025,.535,.194,.325,'stripGold',side*pi/2)
        if name == 'store_hall':
            return
        for pad,dye in zip(town.PADS, ('stripRed','stripBlue','lagoon')):
            m.box(pad-.14,-1.276,.033,pad+.14,-1.235,.06,dye)
            for x in (pad-.103,pad+.103):
                m.cyl(x,-1.254,.06,.066,.013,None,'bronzeL',6)
        # A row of nested standard weights by the scale, outside the stock pads.
        for i in range(4):
            x = .724+.088*i
            m.cyl(x,-.145,.019,.042+i*.017,.036,.03,'bronze',8)
            m.cyl(x,-.145,.041+i*.017,.054+i*.017,.012,None,'bronzeL',6)
    else:
        for x,turn in ((right,pi/2),(left,-pi/2)):
            tab(m,x,.36,.59,'lagoon',turn,'sheaf')
        # A sieving screen leans against the rear plinth.
        for x in (-.888,-.48):
            m.rod((x,1.41,.03),(x,1.263,.377),.018,None,'woodL',6)
        for i in range(7):
            z = .033+.056*i
            y = 1.41-.42*(z-.03)
            m.rod((-.89,y,z),(-.477,y,z),.012,None,'straw' if 0 < i < 6 else 'wood',5)
        for x in (-.784,-.683,-.581):
            m.rod((x,1.412,.033),(x,1.267,.373),.009,None,'reed',5)


def finish(m, name, stage, variant):
    if name in ('food', 'goods'):
        shop(m, name == 'food', stage == 1, m.shop_variant)
    elif name in ('bakery', 'kiln', 'weaver'):
        {'bakery': bakery, 'weaver': weaver, 'kiln': kiln}[name](m, stage == 1)
    elif name in ('store','store_hall','granary'):
        storage(m, name)
    elif name == 'brewhouse':
        brew(m)
    elif name == 'mint':
        mint(m, stage == 1)
    elif name == 'winepress':
        wine(m, stage)
    elif name == 'oilpress':
        oil(m, stage == 2)
    elif name == 'farmhouse':
        farm(m, stage)


def brew(m):
    # The maltster's mark on the end of the loft. A cooling cloth on the
    # right hangs clear of the stoker and the handles of his copper.
    tab(m,.439,.432,1.108,'stripBlue',pi/2,'sheaf')
    towel(m,.454,.698,.803,.169,.217,'stripRed',pi/2)
    m.rod((-.905,-.684,.782),(-.234,-.684,.782),.018,None,'woodD',6)
    for x in (-.87,-.264):
        for z in (.758,.791):
            m.rod((x-.037,-.694,z),(x+.037,-.694,z),.014,None,'stripGold',6)
    # A rake for the malting floor, the grains sticking to it, a cracked handle.
    m.rod((.949,-.901,.091),(.96,-.308,.155),.013,None,'woodL',6)
    m.rod((.799,-.886,.084),(.973,-.886,.084),.015,None,'cut',6)
    for i in range(5):
        x = .8+i*.041
        m.cyl(x,-.887,.047,.095,.009,None,'wood',5)
    m.rod((.954,-.437,.14),(.956,-.388,.146),.019,None,'rope',6)
    paint(m,(-.81,.02,.38,.82),'b',.028,1.166,.651,'stripRed')
    branch(m,-.842,.414,.79,.51,'stripGold',-pi/2)


def mint(m, active):
    wall = (-1.32,.624,1.29,1.34)
    for side in 'lr':
        paint(m,wall,side,.024,.685,.273,'stripBlue')
        m.on(wall,side,.086,.626,.7,.744,.005,.016,'stripRed')
    # Gilt studs and the die stamped on two tablets flank the scales.
    for sign in (-1,1):
        for z in (.345,.731):
            m.rod((sign*.293,1.354,z),(sign*.293,1.37,z),.023,None,'bronzeL',7)
        tab(m,sign*.43,1.344,.694,'stripBlue',pi)
    for x in (-1.24,.39,1.205):
        m.box(x-.04,.303,.655,x+.04,.329,.735,'stripRed')
        m.rod((x,.31,.695),(x,.293,.695),.026,None,'stripGold',8)
    tab(m,.073,.289,.822,'stripBlue')
    # Keep the gold and the dies under lock when cold.
    if active:
        towel(m,1.132,-.875,.305,.211,.152,'stripRed')
        for i in range(3):
            m.cyl(1.054+.061*i,-.767,.303,.318+.012*i,.025,None,'bronzeL',9)
    else:
        m.box(.958,-.846,.171,1.011,-.832,.236,'iron')
        m.ball(.985,-.854,.21,.019,'bronzeL',.86,7)
    for i in range(3):
        m.dome(-1.28+i*.127,-.979+.043*cos(i*4),.033,.037,'ashD',.24,6)


def wine(m, stage):
    wall = (.23,.42,1.325,1.327)
    for side,length in (('b',1.092),('r',.905),('l',.905)):
        paint(m,wall,side,.012,length-.012,.231,'stripRed')
    # Spare vine cuttings along the lintel. The purple bunches come down
    # after pressing. The vat and the two treaders have headroom below.
    if stage != 3:
        branch(m,.58,.386,.764,.567,'madder' if stage == 2 else 'oliveB')
        branch(m,-.586,-.324,1.404,1.327,'madder' if stage == 2 else None)
    else:
        for x in (-1.174,-.065):
            m.rod((x,-.306,1.394),(x,-.333,1.318),.012,None,'iron',6)
    for x,y in ((-1.3,-.271),(.143,-.183),(-1.3,.595),(.143,.595)):
        for z in (1.07,1.113):
            m.cyl(x,y,z,z+.034,.039,None,'stripRed' if z < 1.1 else 'rope',7)
    # A painted seal on the shoulder of each jar, well under its removable lid.
    for i,x in enumerate((-.264,.221,.715,1.201)):
        m.rod((x,-1.343,.136),(x,-1.359,.147),.031,None,'stripGold' if i == 2 else 'selvedge',8)
    towel(m,-.347,-.369,.373,.243,.208,'stripRed' if stage == 2 else 'linen')
    # Sorting loops and a discarded split stave on the rear wall.
    for x in (-1.291,-1.008):
        m.rod((x,1.346,.195),(x+.054,1.393,.236),.015,None,'cut',6)
    m.rod((-1.352,1.31,.229),(-.887,1.402,.235),.018,.011,'woodL',5)


def oil(m, hot):
    wall = (-1.35,.29,.55,1.36)
    # Olive sprays on the beam and green-painted pegs on the turned shutters.
    branch(m,-.393,.21,.827,.884,'oliveB')
    for x in (-1.206,-.922,.141,.405):
        for z in (.187,.562):
            m.rod((x,.205,z),(x,.193,z),.023,None,'lagoon',7)
    for side,length in (('b',1.9),('l',1.07),('r',1.07)):
        paint(m,wall,side,.035,length-.035,.809,'lagoon')
    # Each press mat is secured by crossing strips of rush. A stained filter
    # hangs on the end of the beam, away from the animal's path.
    towel(m,.99,-1.342,1.012,.21,.279,'stripGold' if hot else 'linen')
    for x in (.84,1.13):
        for z in (.76,.987):
            m.rod((x-.062,.929,z),(x+.064,.929,z+.051),.015,None,'rope',6)
    for i in range(5):
        x = 1.3+.045*sin(i*1.72)
        m.dome(x,.445+.068*i,.025,.048,'oilpit' if i%2 else 'oliveB',.28,7)
    # Long cleaning brush and tallow pot at the back, outside the sweep.
    m.rod((-.774,1.451,.045),(-.62,1.414,.616),.013,None,'woodL',6)
    m.rod((-.758,1.449,.102),(-.777,1.451,.017),.024,.058,'reed',7)
    m.jar(-.922,1.414,.026,.87,'oiljar')


def farm(m, stage):
    rect = (-1.34,.27,.22,1.21)
    for side in 'lr':
        paint(m,rect,side,.012,.914,.21,'stripRed')
    paint(m,rect,'b',.025,1.535,.21,'stripRed')
    # The loft has two real shutters and a peg to hold them open.
    for end, sign in ((.22,1),(-1.34,-1)):
        for y in (.607,.841):
            m.box(end,y,.727,end+.027*sign,y+.079,.842,'stripBlue')
            m.rod((end+sign*.026,y+.042,.762),(end+sign*.048,y+.042,.762),.012,None,'iron',6)
    if stage == 1:
        branch(m,-.674,-.124,.467,.494,'stripGold')
        # A low fruit tray below the rear window, out of the way of the ladder.
        m.box(-.313,1.218,.29,-.028,1.315,.338,'woodL')
        for i in range(5):
            m.ball(-.276+i*.052,1.282,.354,.034,'stripRed' if i%3 else 'stripGold',.94,7)
    elif stage == 3:
        # The braid of bulbs and patched windbreak remain through winter.
        branch(m,-.696,-.124,.47,.489,'selvedge')
        towel(m,-.463,-.115,.483,.191,.321,'stripBlue')
    else:
        for x in (-1.197,-.389):
            m.rod((x,-.113,.441),(x,-.148,.406),.016,None,'iron',5)
    m.rod((.413,.661,.342),(.41,.874,.343),.013,None,'cut',6)
    for i in range(4):
        m.box(.405+.124*i,.647,.16,.468+.124*i,.666,.203,'brickD')
    # A chipped tile over the oven mouth and a dark rim at the flue.
    m.box(.505,.596,.354,.794,.654,.382,'tileC')
    m.cyl(.66,.951,.612,.628,.073,.072,'tileD',9)
    m.cyl(.66,.951,.628,.632,.046,None,'soot',9)

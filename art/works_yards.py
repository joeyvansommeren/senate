"""Outdoor trades. Keep fittings on the fixed side of gates, ladders and lifting gear."""
from math import cos, sin, pi

import kit
import detail_parts as parts
import detail_street as street
import detail_fittings as fittings
from works_views import CABIN_SHIFT


def ties(m, xs, y, z, run, fall):
    # Split hazel rods weigh down the bundles on both faces of the thatch.
    for x in xs:
        for s in (-1, 1):
            m.rod((x, y, z+.04), (x, y+s*run, z+.023-fall), .012, .008, 'cane', 5)
        m.rod((x-.017,y,z+.01), (x+.017,y,z+.01), .042, None, 'rope', 7)


def pen(m, sheep):
    if sheep:
        ties(m, (-.79,-.36,.1,.54), .58, .6, .349, .299)
        # Loose locks on the hurdle, two hinges on the open gate.
        for x in (-.79,-.732,-.701):
            m.ball(x,-.903,.227,.032,'linen',.87,7)
        for z in (.055,.19):
            m.cyl(.52,-.9,z,z+.034,.031,None,'iron',8)
        m.rod((.174,-.91,.222),(.141,-.901,.119),.015,None,'rope',6)
        for j in range(7):
            x = -.591+j*.086
            m.rod((x,-.116,.132),(x+.028,-.076,.234),.01,None,'cut',5)
        m.box(.664,-.549,.092,.691,-.454,.095,'cream2')
        m.box(.704,-.499,.092,.728,-.339,.095,'foam')
        for x in (-.4,.08,.58):
            m.cyl(x,.32,.256,.299,.028,None,'rope',6)
        street.rope(m,-.48,.875,.293)
    else:
        ties(m, (-.8,-.4,.046,.446), .5, .66, .424, .449)
        for x in (-.633,-.29):
            m.box(x,-.608,.012,x+.026,-.413,.103,'iron')
            m.box(x,-.594,.103,x+.026,-.431,.109,'cut')
        # A scoop, a torn end of sacking and the husks below the trough.
        m.rod((-.257,-.495,.101),(-.143,-.455,.171),.014,None,'woodL',6)
        m.dome(-.278,-.51,.101,.042,'wood',.66,8)
        for i in range(9):
            m.ball(-.631+i*.046,-.633+.018*sin(i*2),.014,.016,'wheatD',.56,6)
        for x in (-.5,.08):
            m.box(x-.162,.122,.254,x-.104,.146,.28,'cut')
            m.box(x+.103,.122,.254,x+.162,.146,.28,'cut')
        m.rod((-.87,.295,.171),(-.87,.71,.171),.016,None,'wood',6)
        m.box(-.883,.378,.037,-.857,.544,.187,'sack')
        street.rope(m,-.585,.855,.24)
    parts.verge(m,-.894,.794,.137)
    parts.verge(m,.851,.792,.092)


def landing(m):
    ties(m,(-.79,-.36),.73,.6,.215,.252)
    m.box(-.716,.527,.338,-.376,.567,.369,'woodL')
    m.box(-.827,.901,.207,-.343,.925,.232,'cut')
    street.rope(m,-.588,.926,.218)
    # The floats follow the sag of the two nets. New twine closes a tear.
    for j in range(2):
        for i in range(5):
            t = (i+.5)/5
            m.ball(.62,-.42+.54*j+.5*t,.52-.05*sin(pi*t),.025,'cut',1.26,7)
    for i in range(3):
        m.rod((.642,.245+i*.051,.183),(.627,.359+i*.051,.38),.007,None,'linen',4)
    for y in (-.44,.1,.64):
        fittings.lash(m, .62, y, .52)
        fittings.lash(m, .62, y, .145)
    fittings.prints(m, (.411, -.536), (.443, .321), .017, 6)
    fittings.pail(m, .805, -.11, .016)
    fittings.coil(m, .781, .283, .017)
    for j in range(3):
        m.rod((-.268,.659+.05*j,.453),(-.27,.661+.05*j,.63),.028,.02,'oakL',6)
    for x in (-.5,.12):
        for y in (-.5,.1):
            m.rod((x-.209,y,.024),(x-.197,y,.024),.021,None,'cut',7)
    parts.verge(m,.792,.638,.12)


def quay(m):
    # Iron dogs fasten the wharf over the piles. Rope can trail along the
    # edge, never across the lane between the warehouse and the crane.
    for x in (-.864,.862):
        for j in (1,9,17,25,31):
            y = -1.88+j*.0586
            m.box(x-.019,y-.012,.16,x+.019,y+.014,.167,'iron')
    for x in (-.9,0,.9):
        m.cyl(x,-1.87,.277,.296,.047,None,'iron',10)
        m.cyl(x,-1.87,.366,.369,.019,None,'oakD',9)
    for start,end in (((-.9,-1.87,.236),(-.675,-1.655,.192)),
                      ((-.59,-1.631,.181),(-.751,-1.401,.172)),
                      ((.838,-.095,.177),(.695,-.171,.184))):
        m.rod(start,end,.014,None,'rope',6)
    fittings.coil(m,.617,-.164,.162,.102)
    fittings.prints(m, (-.109, -.175), (-.223, -1.491), .16, 9)
    m.rod((.295,-1.66,1.08),(.426,-1.66,1.08),.049,None,'verdigris',10)
    m.rod((.282,-1.66,1.08),(.438,-1.66,1.08),.018,None,'bronzeL',7)
    m.rod((.434,-1.189,.42),(.526,-1.189,.42),.074,None,'rope',12)
    m.rod((.661,-1.197,.42),(.661,-1.127,.523),.014,None,'iron',6)
    m.rod((.661,-1.127,.523),(.74,-1.127,.523),.019,None,'cut',6)
    for j in range(6):
        x = -.946+j*.314
        m.box(x,.018,.092,x+.009,.064,.148,'stone')


def clay(m):
    for x in (.238,.362):
        m.rod((x,.12,-.077),(.3,.12,.028),.011,None,'rope',5)
    m.rod((.3,.085,.614),(.3,.155,.614),.042,None,'woodD',9)
    m.rod((.3,.078,.614),(.3,.162,.614),.015,None,'cut',6)
    m.cyl(.62,.3,.734,.791,.043,None,'rope',7)
    for y in (.057,.567):
        m.box(.801,y-.044,.009,.947,y+.044,.06,'woodD')
    # Wet clay on a plank dries to the shade of the bank. One brick has
    # been turned out of its mould. Leave the ladder landing unobstructed.
    m.box(-.615,-.889,.013,.081,-.762,.044,'wood')
    for i in range(4):
        x = -.592+i*.131
        m.box(x,-.867,.044,x+.114,-.778,.101,'bankL' if i < 2 else 'bank')
    for y in (-.873,-.78):
        m.box(-.056,y,.044,.084,y+.012,.108,'cut')
    for i in range(9):
        m.dome(.135+i*.059,-.79+.046*sin(i*1.7),.012,.045,'bank',.42,6)
    m.rod((.524,-.66,.111),(.593,-.66,.127),.016,None,'cut',6)
    m.rod((-.706,-.151,.146),(-.614,-.163,.134),.016,None,'cut',6)
    fittings.coil(m,.452,.83,.013,.098)
    parts.verge(m,.831,-.676,.123)


def forester(m):
    for i in range(14):
        x = .51+.152*sin(i*1.43)
        y = .43+.095*cos(i*2.35)
        m.rod((x,y,.015),(x+.064,y+.025*sin(i),.021),.012,.005,'cut',5)
    for y in (-.273,.054):
        m.box(.393,y,.171,.726,y+.04,.188,'bark')
    m.box(.487,-.359,.188,.566,.17,.216,'cut')
    m.box(.578,-.359,.188,.658,.024,.218,'woodL')
    for i in range(4):
        x = -.691+i*.075
        m.rod((x,-.745,.022),(x+.11,-.698,.025),.018,.006,'cut',5)
    m.at(0, CABIN_SHIFT)
    # Wind has loosened two courses. Split shingles lie over the seams,
    # clipped under the next course and pegged at the head.
    for x, y, material in ((-.62,.124,'woodL'),(-.508,.138,'wood'),(-.15,.269,'cut'),(.058,.663,'woodL')):
        direction = 1 if y < .46 else -1
        z = .698 - abs(.46-y)*.3/.34
        up = y+direction*.107
        m.add([(x,y,z),(x+.089,y,z),(x+.089,up,z+.081),(x,up,z+.081)],
              [(0,1,2,3),(3,2,1,0)],material)
        m.rod((x+.043,up,z+.074),(x+.043,up,z+.092),.012,None,'iron',6)
    street.rope(m,-.099,.074,.206)
    for x in (-.618,.122):
        m.rod((x,.832,.078),(x,.832,.36),.022,None,'woodL',6)
    m.rod((-.641,.833,.099),(.102,.833,.345),.018,None,'wood',6)
    m.rod((-.749,.147,.38),(-.749,.469,.665),.019,None,'woodL',6)
    m.rod((-.749,.771,.38),(-.749,.469,.665),.019,None,'woodL',6)
    m.at()
    parts.verge(m,-.801,.692+CABIN_SHIFT)


def watch(m, fine):
    tower = (-.8, -.76, -.14, -.1)
    for side in 'frbl':
        fittings.frieze(m, tower, side, .02, .64, .855, .013, 'hallR' if fine else 'tufaD')
        m.on(tower, side, .219, .446, .596, .63, 0, .048, 'travL')
        m.on(tower, side, .215, .246, .515, .6, .001, .022, 'wetLime')
    fittings.pipe(m, .854, .735, .027, .52)
    fittings.sill(m, .38, -.39, .03, .17)
    for z in (.105, .319):
        for x in (.25, .443):
            m.box(x, -.332, z, x+.069, -.325, z+.019, 'bronze' if fine else 'iron')
    # Spare fire hooks and a rope on the back. The open strip at the front
    # is the route to the ladder or, in the plastered house, the stone seat.
    m.box(-.673,.808,.158,.044,.833,.19,'wood')
    for x in (-.618,-.438,-.258):
        m.rod((x,.86,.021),(x+.039,.829,.453),.012,None,'woodL',6)
        m.rod((x+.039,.829,.453),(x+.098,.834,.398),.012,None,'iron',6)
    street.rope(m,.585,.833,.42)
    for x in (-.756,-.209):
        m.box(x-.028,-.794,.868,x+.028,-.757,.942,'travL' if fine else 'stone2')
    m.box(.833,.101,.375,.866,.386,.402,'woodL')
    street.lamp(m,.84,.186,.39)
    if fine:
        fittings.chip(m, .45, -.84, .13)
        fittings.dish(m, -.046, -.763, .13, 'bread')
        for x in (.017,.517):
            m.box(x-.054,-.818,.039,x+.054,-.703,.081,'stuccoR')
        for i in range(3):
            m.box(-.66+i*.165,-.888,.013,-.509+i*.165,-.806,.022,'travB')
    else:
        for i in range(5):
            x,y = .05+i%3*.12, -.72+i//3*.12
            m.cyl(x,y,.051,.069,.049,None,'iron',8)
            m.cyl(x,y,.086,.091,.031,None,'water',8)
        m.rod((.458,-.604,.541),(.458,-.421,.551),.014,None,'wash',6)
        m.ball(.45,-.6,.768,.026,'bronzeL',1,7)
        parts.verge(m,-.841,.419)


def yard(m):
    # Tackle supports the load from below, and a dog holds it steady on the rope.
    for x in (.113, .241):
        fittings.line(m, [(x, -.711, .413), (x, -.714, .276), (x, -.526, .276),
                   (x, -.526, .413), (.18, -.62, .494), (x, -.711, .413)], .009, 'rope')
    m.rod((.14, -.62, 1.2), (.22, -.62, 1.2), .046, None, 'verdigris', 10)
    fittings.lash(m, .85, .1, .052, .034)
    m.pole(.85, .1, .125, .024)
    fittings.coil(m, .72, .12, .016, .081)
    fittings.pail(m, -.7, -.064, .013, 'lime2')
    fittings.frieze(m, (-.85, .12, .3, .82), 'b', 0, 1.15, .32, .008, 'ochre')
    fittings.prints(m, (-.13, -.67), (.22, -.1), .013, 5, 'scaleLime')
    m.rod((.436,-.254,.3),(.55,-.371,.3),.038,None,'iron',9)
    for j in range(3):
        x = -.712+j*.085
        m.rod((x,-.75,.017),(x+.051,-.826,.018),.02,.007,'marble',5)
    for x in (-.756,-.113):
        m.box(x,.036,.34,x+.152,.067,.381,'cut')
    parts.beams(m,-.803,.082,.438,7,.168)
    m.rod((.376,.23,.033),(.311,.384,.42),.018,None,'woodL',6)
    m.rod((.317,.323,.41),(.317,.48,.41),.021,None,'iron',6)
    street.rope(m,-.681,.844,.372)
    parts.verge(m,-.829,.751)


def quarry(m):
    # Repaired boards, a file with a horn handle, tongs and scale below
    # the anvil. The two rollers belong to the separate stone loads.
    # Chips collect outside the ends of the rollers. Keep the two
    # landing positions and the walking line on the rock side empty.
    for i in range(19):
        x = -.58+.047*i
        y = -1.435+.021*sin(i*1.72)
        m.rod((x,y,.019),(x+.019,y+.017,.023),.018,.006,
              ('chalkDust','rock','chips')[i%3],5)
    fittings.coil(m,.609,-1.263,.024,.127)
    m.rod((.471,-1.106,.037),(.705,-1.045,.038),.019,None,'woodL',6)
    m.rod((.672,-1.127,.039),(.655,-.981,.04),.024,.012,'iron',6)
    for y in (-1.416,-1.031):
        m.rod((.789,y,.467),(1.469,y,.337),.014,None,'wood',6)
    for x in (.86,1.4):
        for y in (-1.36,-.92):
            m.cyl(x,y,.462-(x-.79)*.191,.482-(x-.79)*.191,.016,None,'iron',6)
    m.rod((.941,-1.137,.17),(1.089,-1.179,.17),.011,None,'steel',5)
    m.rod((1.089,-1.179,.17),(1.146,-1.19,.171),.018,None,'woodL',6)
    for s in (-1,1):
        m.rod((1.246+s*.023,-1.113,.174),(1.246-s*.059,-1.295,.177),.011,None,'iron',6)
    for j in range(8):
        m.ball(.948+j*.033,-1.257+sin(j*3.4)*.068,.022,.018,'soot',.73,6)
    m.box(.842,-1.36,.248,.869,-.925,.287,'wood')
    for j in range(3):
        y = -1.28+j*.102
        m.rod((.776,y,.028),(.837,y,.314),.013,None,'cut',6)
        m.rod((.837,y-.058,.305),(.837,y+.058,.305),.019,.008,'iron',6)


def hewyard(m):
    for x in (-1.29,-.51,.27):
        for y in (.78,1.21):
            m.cyl(x,y,1.039,1.046,.028,None,'cut',7)
            m.cyl(x,y,.892,.932,.036,None,'rope',8)
    fittings.coil(m,-.209,.945,.752,.126)
    for j in range(3):
        m.rod((.007+j*.061,.81,.768),(.054+j*.061,1.07,.768),.018,None,'woodL',6)
    # Spare wedges and tongs line the back of the smith's bench.
    for j in range(5):
        x = .658+j*.096
        m.box(x,.902,.343,x+.042,.987,.392,'iron' if j%2 else 'steel')
    for sign in (-1,1):
        m.rod((.855+sign*.026,.854,.358),(.854-sign*.056,.673,.36),.014,None,'steel',6)
    for x in (.49,1.34):
        m.cyl(x,.24,.506,.568,.047,None,'rope',9)
    parts.beams(m,.48,.175,.589,6,.17)
    m.box(.598,1.293,.351,.988,1.307,.574,'newLime')
    street.rope(m,1.183,1.323,.587)


def finish(m, name, f, v):
    if name in ('quarryyard', 'hewyard'):
        # Weather the bare soil of these two yards without changing the
        # material of the quarry cliffs, banks or the rocks they supply.
        kit.S['worksDust'] = ('#b9a67e', '#917958', 15, '')
        m.p['worksDust'] = m.p.pop('yardE')
    if name in ('pighut', 'fold'):
        pen(m, name == 'fold')
    elif name in ('watch', 'watchfine'):
        watch(m, name == 'watchfine')
    elif name == 'quarrycrane':
        from stone import MAST
        for z in (.14,.668,1.193):
            m.cyl(*MAST,z,z+.039,.046,None,'rope',8)
        m.cyl(*MAST,1.24,1.259,.034,None,'cut',8)
    elif name == 'trestle':
        for x in (-.27,.27):
            m.rod((x-.022,0,.264),(x+.022,0,.264),.029,None,'rope',7)
    elif name == 'tools':
        m.cyl(-.02,.07,.217,.227,.036,None,'cut',9)
        m.rod((-.143,-.145,.016),(-.101,-.071,.016),.016,None,'wood',6)
    else:
        add = {'claypit': clay, 'forester': forester, 'landing': landing, 'quay': quay,
               'yard': yard, 'quarryyard': quarry, 'hewyard': hewyard}.get(name)
        if add:
            add(m)

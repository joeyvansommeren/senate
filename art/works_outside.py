"""Equipment on the fixed edges of the pens, wharves and masons' yards."""
from math import sin, pi

import detail_fittings as fittings
from works_life import branch, paint, tab, towel
from works_views import CABIN_SHIFT


def pen(m, sheep):
    x, y = (-.179,-.906) if sheep else (.523,-.863)
    towel(m,x,y,.229,.241,.179,'stripBlue' if sheep else 'stripRed')
    # A repaired hurdle is held together with doubled willow. The gate and
    # every animal in the pen have the full width of their original places.
    for j in range(3):
        m.rod((x-.204,y,.043+j*.033),(x-.083,y,.098+j*.033),.009,None,'cut',5)
    for u in (-.193,.174):
        m.rod((x+u,y,.048),(x+u+.047,y,.244),.012,None,'woodL',6)
        fittings.lash(m,x+u+.038,y,.202,.019)
    if sheep:
        # Shears on the wall over the last clean fleece.
        m.rod((-.805,.881,.218),(-.388,.881,.218),.017,None,'cut',6)
        for s in (-1,1):
            m.rod((-.633+s*.031,.906,.201),(-.633-s*.047,.906,.052),.016,.005,'iron',6)
            m.ball(-.633+s*.031,.903,.217,.022,'bronzeL',1.25,8)
        m.rod((-.688,.893,.213),(-.569,.893,.213),.009,None,'iron',6)
    else:
        # A long handled feed shovel rests on the dry side of the sty.
        m.rod((.85,.459,.018),(.588,.439,.392),.013,None,'woodL',6)
        m.rod((.563,.436,.379),(.624,.436,.409),.017,None,'cut',5)
        m.box(.786,.405,.014,.898,.509,.038,'wood')
        for i in range(4):
            m.ball(.699+.039*i,.612,.112,.032,'stripGold' if i%2 else 'wheatD',.87,7)


def coast(m, stage, variant):
    import people
    import works_freight
    # Boats hauled onto the rollers have the same trim and oarlocks as at sea.
    for i, x in enumerate((-.5,.12),2):
        if stage >= i:
            people.put(m,works_freight.afloat,x,-.06,.04,name='boat_row',frame=0)
    # The sign above the first net pole faces the boats. Leave the oars,
    # the fish baskets and the crossing to the shed clear.
    m.rod((.62,-.44,.484),(.62,-.44,.819),.018,None,'wood',7)
    tab(m,.62,-.452,.805,'stripBlue' if not variant else 'lagoon',emblem='fish')
    towel(m,-.75,.537,.367,.127,.209,'stripGold' if not variant else 'stripRed')
    # One family mends seines, the other dries its catch on a line.
    if not variant:
        m.rod((.648,.207,.511),(.649,.418,.511),.012,None,'woodL',6)
        for i in range(3):
            y = .245+i*.057
            m.rod((.645,y,.305),(.645,y,.51),.012,None,'woodL',6)
            m.rod((.645,y,.343),(.645,y,.442),.024,None,('linen','stripBlue','rope')[i],7)
    else:
        for i in range(4):
            y = .191+.112*i
            m.rod((.648,y,.512),(.68,y,.442),.008,None,'rope',5)
            m.rod((.68,y,.448),(.688,y,.297),.012,.03,'fish',7)
            m.ball(.69,y,.317,.029,'fishL',1.4,7)
            m.rod((.68,y-.032,.457),(.68,y+.032,.457),.011,None,'fishL',6)
    for z,col in ((.395,'stripRed'),(.438,'selvedge')):
        m.cyl(.62,-.44,z,z+.034,.021,None,col,7)


def quay(m, stage):
    # Tarred piles with a lime stripe above the waterline. The left ring
    # carries a second wet line. It stops before the crane's approach.
    for x in (-.9,0,.9):
        m.cyl(x,-1.87,.301,.336,.046,None,'selvedge',9)
        m.cyl(x,-1.87,.336,.364,.045,None,'stripRed',9)
    for y in (-1.64,-.784,-.272):
        for x in (-.959,.959):
            m.box(x-.011,y-.051,.053,x+.011,y+.055,.16,'oakD')
            m.rod((x,y,.156),(x*1.04,y,.048),.016,.047,'rope',7)
            m.ball(x*1.04,y,.048,.045,'reed',.94,8)
    fittings.line(m,[(-.88,-1.878,.24),(-.801,-1.687,.192),
                     (-.744,-1.17,.169),(-.826,-.798,.167)],.013,'ropeD')
    # Anti-slip battens and replacement planks at the shore.
    for i in range(3):
        x = -.49+i*.385
        m.box(x,-.073,.161,x+.352,-.048,.17,'cut' if i == 1 else 'oakD')
    # Wind streamer over the sheave, in the colours of the harbour.
    m.rod((.36,-1.66,1.083),(.36,-1.66,1.272),.014,None,'woodL',6)
    for j,dye in enumerate(('stripRed','selvedge')):
        a, b = 1.265-j*.043,1.222-j*.043
        m.add([(.36,-1.66,a),(.485,-1.644,a+.02),(.619,-1.582,a-.025),
               (.619,-1.582,b-.025),(.485,-1.644,b+.02),(.36,-1.66,b)],
              [(0,1,4,5),(1,2,3,4)],dye)
    if stage < 4:
        for y in (.644,.796):
            m.box(.607,y,.33,.833,y+.018,.339,'iron')
        m.box(.651,.694,.332,.738,.77,.34,'stripBlue')


def timber(m):
    m.at(0, CABIN_SHIFT)
    # Drawknife, adze, and a fresh cut on the far end of the shed.
    m.rod((.258,.242,.356),(.258,.71,.356),.016,None,'woodL',6)
    for y in (.265,.68):
        m.rod((.252,y,.361),(.289,y-.017,.153),.012,None,'cut',6)
    m.rod((.283,.625,.166),(.287,.737,.154),.024,.012,'iron',5)
    m.box(.262,.221,.113,.291,.293,.165,'iron')
    m.at()
    towel(m,-.58,.082+CABIN_SHIFT,.326,.159,.219,'stripRed')
    # A length of red wool, used to mark bundles ready for the saw.
    for y in (-.241,-.029):
        m.box(.412,y,.213,.704,y+.022,.224,'stripRed')
        m.rod((.703,y+.011,.22),(.727,y,.099),.012,None,'stripRed',5)
    branch(m,-.747,.464+CABIN_SHIFT,.513,.341,'stripGold',-pi/2)


def clay(m):
    # A broad shoulder yoke lifts the heavy clay to the rim.
    m.rod((.628,.3,.786),(.294,.12,.622),.035,.029,'cut',7)
    m.rod((.294,.12,.628),(.294,.12,-.068),.016,None,'woodD',6)
    for d in (-1,1):
        m.rod((.294,.12,.157),(.294+d*.126,.12,-.013),.014,None,'rope',6)
    m.turn(.294,.12,-.17,[(.087,0),(.146,.145),(.143,.174),(.122,.174)],'cane',12)
    m.dome(.294,.12,.002,.121,'bankL',.52,10)
    # Water and slip stand at the edge, never in the route up the ladder.
    fittings.pail(m,-.844,-.432,.014,'mudwater')
    m.turn(-.818,-.619,.013,[(.061,0),(.096,.047),(.082,.055)],'samian',10)
    m.cyl(-.818,-.619,.062,.067,.077,None,'bankL',10)
    for i in range(3):
        m.dome(-.814,-.346+.037*i,.015,.022,'mudwater',.21,6)
    # A removable pad protects the sling at the fork.
    for j,key in enumerate(('stripBlue','selvedge','stripBlue')):
        z = .653+j*.034
        m.cyl(.62,.30,z,z+.032,.043,None,key,8)
    m.rod((.913,.06,.114),(.923,.554,.14),.018,None,'woodL',6)
    towel(m,.924,.35,.137,.182,.118,'stripBlue',pi/2)
    for y in (.061,.556):
        m.rod((.863,y,.052),(.922,y,.161),.015,None,'wood',6)
    for x in (-.55,-.421,-.285,-.147):
        m.box(x,-.833,.101,x+.025,-.803,.105,'oldClay')


def post(m, fine):
    # The lookout is a separately masked roof. All fittings stop below its seam.
    rect = (-.82,-.3,.82,.8)
    for side in 'lr':
        paint(m,rect,side,.024,1.071,.379,'stripRed' if fine else 'stripBlue',.023)
    for x in (-.719,-.222):
        m.rod((x,-.762,.679),(x,-.797,.679),.044,None,'bronze' if fine else 'iron',9)
        m.rod((x,-.795,.679),(x,-.808,.679),.022,None,'stripGold',7)
    if fine:
        branch(m,-.467,-.783,.505,.51,'stripRed')
        towel(m,.606,.82,.418,.171,.178,'lagoon',pi)
    else:
        # Bucket badges and a coiled leather strap by the ladder.
        for i in range(3):
            m.cyl(.05+.12*i,-.72,.071,.082,.05,None,'stripRed',8)
        fittings.coil(m,-.7,.888,.011,.069)
    for x in (.184,.567):
        m.box(x,-.339,.342,x+.037,-.316,.477,'woodL')
        m.rod((x+.018,-.328,.428),(x+.018,-.349,.428),.016,None,'bronzeL',7)


def masons(m):
    # A stone hangs clear under a double sling. The chalk faces catch
    # the light against the dark wheel and the open shed.
    m.box(.015,-.753,.269,.35,-.487,.443,'marble')
    for x in (.064,.298):
        for y in (-.754,-.486):
            m.rod((.18,-.62,.639),(x,y,.447),.014,None,'woodD',6)
            m.box(x-.015,y-.009,.265,x+.015,y+.009,.45,'rope')
    # A folding square on the end wall, plumb line hanging from the hinge.
    m.box(.304,.206,.151,.323,.618,.188,'stripRed')
    m.box(.304,.206,.154,.323,.244,.421,'stripRed')
    m.rod((.325,.221,.412),(.326,.589,.182),.013,None,'woodL',5)
    m.rod((.33,.589,.171),(.33,.589,.066),.006,None,'rope',5)
    m.cyl(.33,.589,.027,.093,.003,.026,'bronze',7)
    for i in range(5):
        y = .324+.051*i
        m.box(.322,y,.166,.329,y+.012,.188,'selvedge')
    towel(m,-.622,.064,.416,.205,.176,'stripBlue')
    for j in range(3):
        x = -.779+j*.219
        m.box(x,-.723,.054,x+.045,-.719,.071,'oldClay')
    m.box(-.549,-.708,.381,-.487,-.551,.389,'scaleLime')


def pit(m):
    # A leather apron and the rack for sharpening the small irons stay under
    # the lean-to. Leave the quarry itself clear for every depth and rock.
    towel(m,1.298,-1.405,.356,.16,.217,'stripRed')
    m.rod((.854,-1.384,.413),(1.397,-1.384,.325),.017,None,'woodL',6)
    # Keep the irons at the near post, away from the hearth opening.
    m.box(1.397,-1.334,.119,1.455,-1.102,.178,'wood')
    for i in range(5):
        y = -1.309+i*.045
        m.rod((1.44,y,.127),(1.434,y,.239+.034*(i%2)),.014,.011,'steel',5)
        m.ball(1.434,y,.249+.034*(i%2),.016,'cut',1,6)
    m.rod((.896,-1.061,.026),(.931,-.941,.264),.012,None,'woodL',6)
    m.rod((.891,-.934,.27),(.982,-.934,.258),.032,.014,'iron',7)
    for i in range(5):
        m.dome(.752+.048*i,-1.436,.021,.033,'ashDust',.21,7)
    # A gauging rod with contrasting divisions for the two sorts of block.
    m.rod((-.65,-1.411,.038),(.333,-1.411,.038),.015,None,'cut',6)
    for i in range(7):
        x = -.63+.149*i
        m.rod((x,-1.411,.038),(x+.034,-1.411,.038),.017,None,'stripRed',6)


def hewing(m):
    # A line reel and a hanging plumb bob on the outside of the staging.
    for y in (.86,1.118):
        m.rod((-1.352,y,.776),(-1.352,y,.896),.016,None,'woodL',6)
    m.rod((-1.352,.85,.872),(-1.352,1.129,.872),.017,None,'wood',6)
    m.rod((-1.352,.919,.872),(-1.352,1.041,.872),.064,None,'rope',12)
    m.rod((-1.404,.959,.879),(-1.405,.959,.326),.007,None,'rope',4)
    m.cyl(-1.405,.959,.245,.342,.006,.042,'bronze',7)
    towel(m,-.153,1.231,1.051,.34,.31,'stripBlue',pi)
    towel(m,1.168,.181,.609,.191,.252,'stripRed')
    m.rod((.493,.205,.589),(1.348,.205,.589),.016,None,'woodD',6)
    for i in range(6):
        x = -.47+i*.285
        m.rod((x-.03,-.749,.092),(x-.03,-.757,.092),.016,None,'stripRed',7)
        # Track the ends of the runners in chalk. No geometry on the bed.
        for j in range(2):
            m.box(x-.054+j*.018,-.879,.021,x-.042+j*.018,-.826,.025,'chalkDust')


def washing(m):
    """Keep the four working positions open, from the hoe to the pan."""
    from gold import STEPS
    from works_yards import ties

    ties(m, (-.812,-.522,-.147,.071), .51, .741, .43, .365)
    for x in (-.81,.036):
        for y in (.186,.838):
            m.pole(x,y,.437,.019)
            fittings.lash(m,x,y,.361,.019)
        m.rod((x,.177,.344),(x,.847,.344),.018,None,'wood',6)
    # A bronze sieve hangs in the sun, above the spare ash pans.
    m.rod((.06,.524,.355),(.101,.524,.33),.012,None,'iron',6)
    m.rod((.071,.524,.283),(.088,.524,.283),.174,None,'bronzeL',12)
    m.rod((.089,.524,.283),(.097,.524,.283),.141,None,'bronze',12)
    for j in (-1,0,1):
        m.rod((.098,.409,.283+j*.059),(.098,.639,.283+j*.059),.011,None,'woodD',5)
        m.rod((.098,.524+j*.059,.166),(.098,.524+j*.059,.4),.011,None,'woodD',5)
    for i in range(2):
        m.turn(.127,.717,.021+i*.047,[(.052,0),(.096,.048),(.088,.01),(.052,.006)],'woodL',10)
    # A shovel and bent rake wait under the rear eave. The blue strip
    # hangs over the other gable, leaving the drying rail for heather.
    towel(m,-.842,.493,.364,.23,.234,'stripBlue',-pi/2)
    m.rod((-.797,.895,.302),(.022,.895,.302),.018,None,'woodL',6)
    for x in (-.731,-.165):
        m.rod((x,.831,.302),(x,.916,.302),.017,None,'wood',6)
        m.rod((x,.921,.364),(x+.078,.921,.088),.014,None,'cut',6)
    m.box(-.711,.904,.018,-.602,.927,.112,'iron')
    m.rod((-.163,.921,.092),(-.021,.921,.092),.012,None,'woodD',6)
    for j in range(5):
        x = -.157+j*.032
        m.rod((x,.921,.092),(x,.949,.038),.007,None,'iron',5)
    # Red witness marks on the sluice joints, lashings at its feet
    # and gold caught in the wet brush just below each lip.
    for (a, high), (b, _) in zip(STEPS, STEPS[1:]):
        x,y = (a[0]+b[0])/2+.031, (a[1]+b[1])/2-.097
        m.rod((x,y,.054),(x-.161,y-.051,high-.018),.012,None,'wood',6)
        fittings.lash(m,x,y,high-.024,.019)
        m.rod((x-.027,y-.016,high-.03),(x+.025,y+.001,high-.03),.013,None,'stripRed',6)
        m.rod((b[0]+.021,b[1]-.014,high-.021),
              (b[0]+.028,b[1]+.026,high-.019),.008,None,'gold',5)
    for x in (.3,.9):
        fittings.lash(m,x,.84,.285,.015)
    for j in range(6):
        m.ball(-.871+j*.045,-.874+.015*sin(j*4),.018,.024,'ashD',.38,6)
    fittings.prints(m,(.59,-.832),(.83,-.21),.018,5)
    fittings.coil(m,-.021,.039,.017,.065)


def finish(m, name, stage, variant):
    if name in ('pighut','fold'):
        pen(m,name == 'fold')
    elif name == 'goldyard':
        washing(m)
    elif name == 'troupecart':
        import works_freight
        m.at(rot=pi/2)
        works_freight.hoops(m, True)
        m.at()
    elif name == 'landing':
        coast(m,stage,variant)
    elif name == 'quay':
        quay(m,stage)
    elif name in ('watch','watchfine'):
        post(m,name == 'watchfine')
    else:
        fn = {'forester': timber, 'claypit': clay, 'yard': masons,
              'quarryyard': pit, 'hewyard': hewing}.get(name)
        if fn:
            fn(m)

"""One set of workshop fittings for the body, shadows, snow and moving layers."""
from math import sin, cos

import kit
import detail_parts as parts
import detail_fittings as fittings
import detail_street as street
import works_goods as goods
import works_life
import works_outside
import public_views
from roof_families import smoke_ridge
from works_views import BURNS, HEAPS, LOADS, TRADES


def parent(name, variant):
    """Body seen from behind a moving piece. Roof repairs follow its seed."""
    if name == 'goldfire':
        return 'goldyard', 1
    if name in BURNS:
        return name.removesuffix('_burns'), 1
    if name in LOADS:
        if name.startswith('store_') and (name.startswith('store_stone') or variant >= 3):
            return 'store_hall', 1  # Cast a shadow on the yard, so omit the floor.
        return name.split('_')[0], 1
    if name in ('winetread', 'winelids'):
        return 'winepress', 2 if name == 'winetread' else 3
    if name in ('oilsweep', 'hallsign', 'hewblock', 'quarryturf'):
        return {'oilsweep': ('oilpress', 2), 'hallsign': ('hallupper', 1),
                'hewblock': ('hewyard', 1), 'quarryturf': ('quarryyard', 1)}[name]
    if name.startswith('yard_'):
        return 'farmhouse', 1
    if name.endswith(('_work', '_sign', '_fire', '_cover', '_jars', '_tap', '_pig', '_sheep')):
        return name.split('_')[0], 1


def prepare(m, variant):
    street.prepare_tiles(m, variant)
    goods.prepare(m)
    m.works_detail = True


def build(m, name, draw, stage, variant):
    under = parent(name, variant)
    # The second food shop is repainted. It shares the jars, tap and fire.
    paint = 0 if under or name == 'food' else variant
    prepare(m, paint)
    if name in public_views.FROM_WORKS:
        import public_depth
        public_depth.prepare(m, name)
    # The court has a blind wing on each side to cast shade. The real
    # wings have different openings. Their sills must darken only their
    # own doorways, never the open cart gate on the paving below.
    if name == 'hallcourt':
        m.works_detail = False
    m.shop_variant = variant if name == 'food' else 0
    if name in ('food', 'goods', 'bakery', 'kiln', 'weaver', 'quay', 'landing'):
        m.r.seed(8+100*paint)
    m.trade = name in TRADES or name == 'store_hall'
    if m.trade:
        import works_roofs
        family, floor = under or (name, stage)
        works_roofs.prepare(m, family, floor, m.shop_variant)
    if under:
        family, floor = under
        m.r.seed(7+floor)

        def covered(how='bare'):
            # Fire finds openings on a separate model. Its holdout must also
            # include the finer roof and, for the watch, the whole lookout.
            if name in BURNS:
                import models
                original = kit.Model(8)
                build(original, family, models.ALL[family][0], 1, 0)
                m.p = original.p
            else:
                finish(m, family, floor, 0)
            kit.Model.cover(m, how)
        m.cover = covered
    draw(m, stage, variant)
    if not under:
        finish(m, name, stage, paint)


# workplaces.py draws these with all that belongs to them. The fittings of the older models have other places.
DRAWN_WHOLE = ('fold', 'pighut', 'forester', 'yard', 'landing', 'claypit')
def finish(m, name, f, v):
    if name in DRAWN_WHOLE:
        return
    import works_yards as yards
    import works_market as market
    state = m.r.getstate()
    m.at()
    m.r.seed(331+v*29)
    if name == 'farmhouse':
        street.farm(m, f)
    elif name == 'kiln':
        street.kiln(m)
        # Smoke stays on the chimney and dome, never the adjoining houses.
        for key in ('brickD', 'daub'):
            kit.S['fired_'+key] = kit.S[key]
            m.p['fired_'+key] = m.p.pop(key)
    elif name in ('food', 'goods'):
        shop(m, name, f)
    elif name in ('store', 'store_hall', 'granary'):
        warehouse(m, name)
    elif name in ('bakery', 'weaver', 'brewhouse', 'mint', 'winepress', 'oilpress'):
        {'bakery': bakery, 'weaver': weaver, 'brewhouse': brewer, 'mint': mint,
         'winepress': wine, 'oilpress': oil}[name](m, f)
    elif name in HEAPS:
        goods.heap(m, name, f)
    elif name.startswith('hall'):
        market.finish(m, name, f, v)
    else:
        yards.finish(m, name, f, v)
    m.at()
    works_life.finish(m, name, f, v)
    works_outside.finish(m, name, f, v)
    m.at()
    if m.trade:
        import works_fronts
        works_fronts.finish(m, name, f)
    m.r.setstate(state)


def shop(m, name, f):
    food = name == 'food'
    front = -.2 if food else -.16
    if food and f == 1:
        street.food(m)
    else:
        # A painted pot or loaf on the gable. The end wall can be the
        # only face visible in a long street of houses.
        m.box(.441, .009, .35, .458, .304, .523, 'wine' if food else 'blue')
        m.box(.449, -.008, .518, .483, .316, .545, 'woodL')
        if food:
            m.rod((.459,.152,.431), (.472,.152,.431), .077,None,'linen',10)
            m.cyl(.26,.16,.829,.839,.056,None,'soot',10)
        else:
            m.jar(.466, .154, .36, .86, 'cream2')
            m.box(.439,.05,.334,.493,.259,.367,'wood')
        if f == 1:
            m.plates(.446, .018, .017, 5, .82)
        else:
            # The peg and clasp only belong on the boarded front.
            m.box(-.07,front-.065,.166,.074,front-.048,.223,'iron')
            m.cyl(0,front-.066,.133,.206,.019,None,'bronzeL',6)
    for x in (-.406, -.247, .242, .403):
        m.box(x-.02,.422,.419,x+.02,.502,.466,'woodD')
        m.box(x-.02,.501,.422,x+.02,.51,.459,'cut')
    for z in (.098, .321):
        m.box(-.103,.454,z,.025,.465,z+.025,'iron')
    m.rod((.057,.455,.196),(.057,.48,.196),.017,None,'bronzeL',7)
    m.box(-.14,.443,.016,.136,.505,.034,'stone2')
    m.box(-.482,.059,.175,-.441,.248,.199,'cut')
    m.box(-.463,.039,.2,-.441,.072,.325,'green' if food else 'blue')
    m.box(-.457,.267,.052,-.449,.392,.123,'newLime')
    parts.verge(m, -.416, .403, .085)


def bakery(m, f):
    # Scored loaves cool on battens, away from the hands in knead().
    for x in (-.86,-.72,-.58,-.44):
        m.box(x,-.927,.022,x+.021,-.907,.14,'woodL')
    for z in (.045,.106):
        m.box(-.895,-.924,z,-.429,-.911,z+.012,'woodD')
    if f == 1:
        for i in range(7):
            m.dome(-.82+.025*i,-.37+.027*sin(i*3),.015,.022,'flour',.26,6)
    # A spare peel hangs against the oven. The hot mouth stays clear.
    m.rod((.957,.27,.025),(.919,.5,.482),.014,None,'woodL',6)
    m.box(.909,.434,.46,.937,.605,.617,'cut')
    m.box(.918,.482,.48,.942,.494,.589,'wood')
    for y in (.22,.79):
        m.box(.934,y,.056,.951,y+.073,.135,'brickD')
    for i in range(4):
        m.box(.404+i*.091,.076,.368,.49+i*.091,.11,.417,'brickD' if i < 2 else 'brick')
    m.cyl(.58,.67,.812,.818,.046,None,'soot',9)
    m.box(.504,.59,.664,.65,.607,.706,'brickD')
    parts.beams(m,-.866,.084,.625,6,.173)
    smoke_ridge(m, (-.66,.49,.985), (-.1,.49,.985))
    for y in (.19,.702):
        m.box(-.95,y,.218,-.921,y+.071,.472,'wood')
    m.rod((-.958,.185,.446),(-.958,.757,.446),.013,None,'woodL',6)
    m.rod((-.962,.266,.353),(-.962,.291,.653),.012,None,'wheatD',6)
    for i in range(4):
        m.rod((-.967,.264,.478),(-.972,.215+i*.034,.615+.043*sin(i)),.018,.008,'wheatL',6)
    street.broom(m,-.808,.933)
    parts.verge(m,.866,.831)


def weaver(m, f):
    # Two heddle cords hold the unfinished edge straight. Leave the
    # centre of the web and the shuttle path open.
    for x in (-.661,-.058):
        m.cyl(x,.085,.737,.793,.026,None,'rope',7)
        m.rod((x,.081,.773),(x,.006,.248),.008,None,'wool',5)
    for k in range(5):
        x = -.572+k*.099
        m.rod((x,.053,.678),(x+.043,.052,.678),.012,None,'linen',6)
    for x, y, dye in ((-.68,-.66,'yarnB'),(-.38,-.74,'yarnR'),(.7,-.76,'yarnY')):
        m.turn(x,y,.032,[(.12,0),(.123,.019)],'wood',12)
        for i in range(3):
            m.rod((x+.05,y-.11,.14),(x+.052,y-.117,.073+i*.018),.009,None,dye,5)
        m.dome(x+.077,y-.121,.016,.043,dye,.18,7)
    # Winding cross on the gable, with the loose end still tucked under.
    for s in (-1,1):
        m.rod((.37,.17,.287+s*.12),(.37,.438,.287-s*.12),.018,None,'woodL',5)
    for y in (.199,.41):
        m.rod((.38,y,.178),(.38,y,.394),.017,None,'yarnR',6)
    for z in (.18,.39):
        m.rod((.38,.2,z),(.38,.414,z),.015,None,'yarnR',6)
    parts.beams(m,-.843,.014,.85,7,.166)
    if f == 1:
        for x,c in ((.01,'yarnB'),(.16,'wine')):
            m.cyl(x,-.624,.194,.273,.022,None,'woodL',6)
            m.cyl(x,-.624,.206,.259,.037,None,c,8)
    m.box(-.915,.543,.175,-.887,.736,.293,'newLime')
    street.rope(m,-.899,.197,.256,True)
    parts.verge(m,-.834,.837)


def warehouse(m, name):
    import town
    store = name != 'granary'
    x0,y0,x1,y1 = town.STORE if store else town.GRANARY
    h = .7 if store else .98
    for end,sign in ((x0,-1),(x1,1)):
        a = end+sign*.025
        mid = (y0+y1)/2
        # A louvred gable, a rain cap and iron dogs stitching a split beam.
        m.box(end,mid-.158,h+.033,a,mid+.158,h+.19,'woodD')
        for z in (.054,.105,.156):
            m.box(a,mid-.147,h+z,a+sign*.03,mid+.147,h+z+.023,'woodL')
        m.box(a,mid-.174,h+.186,a+sign*.05,mid+.174,h+.21,'cut')
        for y in (y0+.174,y1-.174):
            m.box(end,y-.02,h-.19,a,y+.02,h-.024,'wood')
            m.box(a,y-.054,h-.137,a+.012*sign,y+.054,h-.109,'iron')
        if store:
            m.box(end,y0+.19,.18,a,y0+.367,.312,'newLime')
            m.box(end,y0+.297,.29,a,y0+.414,.364,'newLime')
            street.rope(m,a,mid+.407,.4,True)
        else:
            for y in (.06,.62):
                m.rod((a,y,.245),(a+sign*.072,y,.52),.013,None,'wheatD',6)
                for j in range(4):
                    m.rod((a+sign*.056,y,.39),(a+sign*.072,y-.074+.048*j,.532),
                          .021,.008,'wheatL',5)
    w = (x1-x0)/3
    for y,s in ((y0,-1),(y1,1)):
        for i in range(4):
            x = x0+i*w
            if store:
                x = min(max(x,x0+.035),x1-.035)
                m.box(x-.05,y-.018,h-.102,x+.05,y+.018,h-.054,'iron')
                m.rod((x,y,h-.074),(x,y+s*.034,h-.074),.016,None,'bronzeL',6)
            else:
                x = min(max(x,x0+.08),x1-.08)
                for z in (.34,.502,.646):
                    m.box(x-.081,y-.018,z,x+.081,y+.018,z+.013,'stone2')
        for j in range(3):
            x = x0+w*(j+.5)
            z = .611 if store else .742
            m.box(x-.114,y,z-.012,x+.114,y+s*.044,z+.088,'wood')
            # One to three white strokes let the porter recognise each bay.
            for k in range(j+1):
                u = x+(k-j*.5)*.043
                m.box(u-.011,y+s*.043,z+.005,u+.011,y+s*.052,z+.069,'linen')
    if name == 'store_hall':
        return
    if store:
        for x in (-1.43,-.475,.475,1.43):
            m.box(x-.038,-1.296,.135,x+.038,-1.215,.164,'iron')
            m.box(x-.036,-1.292,.201,x+.036,-1.219,.21,'cut')
        for x in town.PADS:
            for j in range(3):
                y = -1.02+j*.242
                m.box(x-.415,y,.03,x+.415,y+.012,.033,'stone2')
        fittings.coil(m,-.691,-.145,.017,.089)
        parts.verge(m,-1.397,-1.348)
    else:
        # Ropes, meal spills and the loading ramp all stop short of the
        # three platform loads and the open centre steps.
        for i in range(13):
            m.dome(.79+.039*i,-1.257-.084*sin(i*1.35),.014,.028,'wheatL',.39,7)
        for x in (-1.13,-.452,.454,1.131):
            m.box(x,-.893,.02,x+.033,-.859,.2,'stone2')
        for i in range(3):
            x = -.98+i*.186
            m.box(x,-1.072,.02,x+.176,-.883,.047,'woodL' if i == 1 else 'wood')
        street.broom(m,-1.35,.245)
        parts.verge(m,1.32,-.657)
        fittings.coil(m,.627,1.35,.018,.112)


def brewer(m, f):
    # The cooling paddle and the empty strainer hang clear of the barley.
    m.rod((.442,.146,.584),(.442,.46,.584),.018,None,'woodL',6)
    for y in (.22,.36):
        m.rod((.453,y,.227),(.453,y,.592),.012,None,'woodL',6)
    m.box(.447,.176,.163,.464,.264,.316,'cut')
    m.rod((.45,.36,.226),(.473,.36,.226),.083,None,'bronzeL',10)
    for x in (-.876, -.465):
        m.rod((x,-.666,.74),(x,-.666,.843),.018,None,'rope',6)
    for i in range(5):
        m.cyl(.61+.063*i,.847,.068,.254+.02*(i%2),.026,None,'wheatD',6)
        m.rod((.61+.063*i,.847,.244),(.65+.063*i,.879,.4),.024,.006,'wheatL',6)
    m.rod((.576,.84,.213),(.908,.84,.213),.023,None,'rope',6)
    for i in range(4):
        m.box(-.698+i*.092,.133,1.27,-.619+i*.092,.156,1.337,'ashD' if i%2 else 'stone2')
    m.box(-.643,.134,1.334,-.571,.166,1.394,'soot')
    m.rod((-.819,-.06,.784),(-.222,-.06,.784),.014,None,'cut',6)
    street.rope(m,-.626,.876,.411)
    m.box(-.736,.839,.237,-.47,.866,.294,'woodL')
    m.jar(-.652,.868,.294,.88,'samian')
    parts.verge(m,-.852,.693,.138)
    fittings.coil(m,.795,.017,.017,.091)


def mint(m, f):
    # The bench has brass corners, locking pins and a small drawer. When
    # the shutters close, the official weights and blanks go inside.
    for x in (.694,1.276):
        m.box(x-.034,-.88,.243,x+.034,-.51,.302,'bronze')
        m.rod((x,-.885,.275),(x,-.898,.275),.013,None,'bronzeL',6)
    m.box(.798,-.828,.149,1.166,-.614,.251,'wood')
    m.box(.857,-.841,.182,1.105,-.823,.205,'cut')
    m.rod((.975,-.825,.202),(.975,-.866,.202),.02,None,'bronze',8)
    if f == 1:
        for i in range(3):
            m.cyl(.756+i*.109,-.574,.304,.328+i*.019,.035,None,'iron',8)
            m.cyl(.756+i*.109,-.574,.327+i*.019,.34+i*.019,.024,None,'bronzeL',8)
        for i in range(6):
            m.dome(-.645+i*.041,-.993+.061*sin(i*1.6),.033,.019,'soot',.42,6)
    for x in (-1.24,.39,1.205):
        for z in (.229,.728):
            m.box(x-.045,.315,z,x+.045,.4,z+.034,'bronze')
        m.box(x-.053,.286,.786,x+.053,.304,.845,'cut')
    # Project the two pale lintels past the open shutters. The deeper
    # gutter otherwise puts the whole strip above both windows in shade.
    for x, half in ((.655, .31), (-.731, .29)):
        m.box(x-half,1.336,.717,x+half,1.413,.795,'cream')
    # The scales painted on the rear wall have a real rain ledge.
    m.box(-.387,1.33,.763,.387,1.416,.795,'woodL')
    for s in (-1,1):
        m.rod((s*.305,1.347,.67),(s*.305,1.398,.771),.014,None,'wood',6)
        for y in (-1.284,-.886,-.481,-.042,.401):
            m.box(1.349*s,y,.154,1.441*s,y+.154,.174,'stone')
    parts.verge(m,-1.318,1.328,.115)
    parts.verge(m,1.349,-1.294,.129)
    street.broom(m,-1.416,.737,.028)


def wine(m, f):
    # A stained spout, strainer and rake belong to the vat. No fitting
    # crosses the four jars which take lids, or the two treading ropes.
    for j in range(4):
        x = -.636 + .157*j
        m.box(x,-.384,.112,x+.018,-.376,.337,'stone2')
    for i in range(3):
        m.box(.406+i*.032,-.347,.23,.419+i*.032,-.218,.241,'woodL')
    if f == 2:
        for j in range(8):
            m.ball(-.615+j*.074,-.564+.045*cos(j*2.7),.027,.023,
                   'blackgrape' if j%3 else 'juice',.83,6)
        m.dome(-.39,-.52,.012,.178,'madder',.07,8)
    for y in (.584,1.04):
        m.box(1.326,y,.393,1.372,y+.107,.42,'cut')
    m.rod((1.367,.603,.441),(1.367,1.124,.441),.019,None,'woodL',6)
    for i in range(5):
        m.rod((1.367,1.083,.35+i*.038),(1.367,1.173,.35+i*.038),.011,None,'wood',5)
    street.rope(m,.282,1.371,.417)
    m.box(.231,1.334,.238,.531,1.343,.281,'newLime')
    parts.beams(m,.297,.412,.787,7,.156)
    street.lamp(m,.983,.373,.796)
    m.rod((-.551,.91,.023),(-.536,.964,.544),.018,None,'wood',6)
    fittings.coil(m,-.558,1.123,.016,.099)
    parts.verge(m,-1.349,.687)


def oil(m, f):
    # This side of the press is fixed. Keep the entire sweep on the left
    # clear, including the space between the animal and the millstone.
    for x in (.84,1.13):
        for z in (.703,.931):
            m.box(x-.072,.94,z,x+.072,1.128,z+.046,'iron')
            m.rod((x, .936,z+.024),(x,.911,z+.024),.014,None,'cut',7)
    for s in (-1,1):
        m.rod((.985+s*.101,-.173,.895),(.985+s*.116,-.173,.895),.036,None,'bronze',9)
    m.box(.887,-1.346,.897,1.083,-1.329,.932,'cut')
    m.box(.882,-1.348,.979,1.088,-1.33,1.011,'cut')
    m.rod((.623,.31,.215),(.46,.104,.168),.022,None,'wood',6)
    if f == 2:
        m.rod((.616,.305,.236),(.46,.091,.185),.013,None,'wheatL',5)
    for i in range(9):
        m.ball(1.32+.054*sin(i*1.7),-.731+.029*i,.032,.029,
               'oliveB' if i%3 else 'oilpit',.76,6)
    m.box(-1.361,.762,.285,-1.348,.99,.405,'newLime')
    parts.beams(m,-1.317,.248,.917,10,.189)
    for j in range(3):
        m.box(-1.186+j*.077,.785,1.37,-1.116+j*.077,.808,1.432,'brick')
    m.box(-1.129,.751,1.488,-1.039,.773,1.549,'soot')
    street.rope(m,.111,1.402,.48)
    parts.verge(m,.523,1.349,.13)

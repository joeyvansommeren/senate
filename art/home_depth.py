"""Roof sections for the houses, including short hips and the inward slopes of courts.

Keep slope and ridge as the model entry points. The repair, fire, cloth and
snow passes can then use exactly the same roof as the occupied building.
"""
from math import ceil
from random import Random
from mathutils import Vector

import kit
import roman_roof as roof
import roof_families as families

kit.S.update({
    'houseShade': ('#382932', '#241e28', 9, ''),
    'houseBeam': ('#77402a', '#54312a', 9, ''),
    'houseRoom': ('#292332', '#191824', 8, ''),
})

def prepare(m, family, variant):
    repair = family.endswith('_roof')
    shape = variant//3 if repair else variant%3
    m.firing = families.family_of(family if family in families.ROOFS else family[:5], variant=shape)
    if m.firing is None or family.startswith('domus'):
        m.firing = 'Porch'
    else:
        families.use(m, m.firing)
    m.slope = lambda a, b, c, d, step=.09: slope(m, a, b, c, d)
    m.ridge = lambda a, b: ridge(m, a, b)

    # Keep both the valance and its tint layer inside the street line.
    paint = m.awning
    def awning(rect, side, u, w, z, depth, *colours):
        if side == 'f':
            depth = min(depth, .995+rect[1])
        paint(rect, side, u, w, z, depth, *colours)
    m.awning = awning


def ridge(m, a, b):
    key = 'tile'+m.firing
    joint = 'rope' if m.firing in families.FAMILIES and families.made_of(m.firing) == 'rush' else families.FAMILIES.get(m.firing, {}).get('joint', key+'Roll')
    roof.ridge(m, a, b, families.crest(m.firing) if m.firing in families.FAMILIES else key+'Cap', joint)


def slope(m, a, b, c, d):
    """Clip the ribs between the hips. At an inner court the ridge is longer than the eave."""
    a, b, c, d = map(Vector, (a, b, c, d))
    e = (b-a).normalized()
    length = (b-a).length
    left, right = (d-a).dot(e), (c-a).dot(e)
    rise = d-a-e*left
    up = rise.normalized()
    normal = e.cross(up)
    if normal.z < 0:
        normal.negate()
    repair = getattr(m, 'home_detail', '').endswith('_roof')
    known = 'ramp' in families.FAMILIES.get(m.firing, ())
    wood = known and families.wooden(m.firing)
    key = 'tile'+m.firing
    # The repair sits on the old bed. Only the edge at the street needs
    # the dark boxed return and the line of sun on the gutter.
    m.add([a,b,c,d], [(0,1,2,3)], key+'Pan')
    if not repair:
        roof.eave(m, a, b, c, d, .048, 'houseShade', 'houseBeam', .013)
        roof.gables(m, a, b, c, d, e, key+'Cap')

    count = max(3, round(length/(.13 if wood else .114)))
    pitch = length/count
    arch = roof.arch(e, normal, .022, .039, pitch)
    # The diagonal hips meet under a continuous ridge. The half pitch
    # avoids a row of little triangular holes beside the ridge.
    for i in range(-ceil(max(0, -left)/pitch), count+ceil(max(0, right-length)/pitch)):
        x = (i+.5)*pitch
        lo = x/left if x < 0 else (x-length)/(right-length) if x > length else 0
        hi = x/left if x < left else (length-x)/(length-right) if x > right else 1
        if hi-lo < .025:
            continue
        if known and families.made_of(m.firing) == 'rush':
            # Long sheaves of uneven length lie half over each other. Split hazel holds them down.
            for j in range(5):
                start = lo+(hi-lo)*max(0, j*.2-.02*((i*7+j*3) % 4))
                m.rod(a+e*(x+.012*((i*5+j) % 3-1))+rise*start-normal*.006*(j == 0), a+e*x+rise*min(hi, start+.36), .064, .04,
                      key+('Roll' if (i*3+j*2) % 4 else 'Worn'), 8)
            continue
        rows = families.rows(m.firing, rise.length) if known else max(1, round(rise.length/.192))
        for j in range(rows):
            start, end = max(lo,j/rows), min(hi,(j+1)/rows)
            if (end-start)*rise.length < .014:
                continue
            foot = a+e*x+rise*start
            head = a+e*x+rise*end
            if wood:
                families.board(m, foot, head, e*pitch*.5, normal, m.firing, i, j)
                continue
            # A half round cover with a short overlap. The exposed lip
            # on the bottom course is warmer than the deep groove.
            clay = families.cover(m.firing, i, j) if known else key+'Roll'
            roof.roll(m, foot-up*.012, head, arch, clay, key+('Pan' if j else 'Cap'))
    if known and not repair and families.made_of(m.firing) == 'rush' and length > .6:
        for t in (.34, .72):
            p, q = a.lerp(d, t), b.lerp(c, t); m.rod(p+normal*.066, q+normal*.066, .012, m='cane', n=5)
            for k in range(round(length/.16)): u = p.lerp(q, (k+.5)/round(length/.16)); m.rod(u-up*.05+normal*.07, u+up*.05+normal*.07, .009, m='woodL', n=4)
    if known and not repair:
        families.finish(m, a, b, c, d, m.firing)


def stair(m, rect, side, start, end, width, landing, z, stone=False):
    """Steps up a side wall, clear of the washing on the other side."""
    x = rect[0] if side == 'l' else rect[2]
    dx = -1 if side == 'l' else 1
    outer = x+dx*width
    edge = outer-dx*.019
    tread, trim = ('tufa', 'travL') if stone else ('wood', 'cut')
    steps = ceil(z/.07)
    for i in range(steps):
        y = start+(end-start)*i/steps
        top = z*(i+1)/steps
        m.box(x,y,top-.051,outer,y+(end-start)/steps,top,tread)
        m.box(x,y-.009,top-.019,outer,y+.013,top+.001,trim)
    m.box(x,end,z-.056,outer,end+landing,z,tread)
    m.box(x,end+landing-.028,z-.041,outer,end+landing,z,trim)
    for u in (x+dx*.022,edge):
        m.rod((u,start,.014),(u,end,z-.034),.028,m='houseShade',n=6)
    for y in (end+.025,end+landing-.028):
        m.pole(edge,y,z,.023,'houseBeam')
    for i in range(4):
        t = i/3
        y = start+(end-start)*t
        m.pole(edge,y,t*z+.174,.015,'houseBeam',t*z)
    m.rod((edge,start,.176),(edge,end,z+.176),.019,m='woodL',n=7)
    m.rod((edge,end,z+.176),(edge,end+landing,z+.176),.019,m='woodL',n=7)
    m.pole(edge,end+landing,z+.176,.017,'houseBeam',z)
    u = rect[3]-end-landing*.5 if side=='l' else end+landing*.5-rect[1]
    m.on(rect,side,u-.094,u+.094,z,z+.286,0,.033,'houseRoom')
    m.on(rect,side,u+.052,u+.094,z,z+.28,.033,.039,'houseBeam')
    m.on(rect,side,u-.113,u+.113,z+.282,z+.31,0,.065,trim)


def door(m, rect, side, u, w=.2, h=.33, mtl='wood', frame='trim'):
    """One leaf open, with the other pushed back from the face of the frame."""
    a,b = u-w/2,u+w/2
    m.on(rect,side,a,b,0,h,.009,.023,'houseRoom')
    m.on(rect,side,b-.36*w,b,.02,h-.008,.023,.032,mtl)
    m.on(rect,side,a,a+.018,.025,h-.018,.023,.03,'houseBeam')
    for x in (a-.017,b+.017):
        m.on(rect,side,x-.017,x+.017,0,h,0,.053,frame)
    m.on(rect,side,a-.052,b+.052,h,h+.033,0,.066,frame)
    m.on(rect,side,a-.04,b+.04,0,.03,0,.09,'stone')


def bracket(m, a, b, y, z, depth, stone=False):
    """A substantial front rail, and brackets visible beneath a projecting balcony."""
    paint = 'travL' if stone else 'woodL'
    lip = y-depth
    m.box(a,lip,z-.034,b,lip+.039,z-.004,'houseShade')
    m.box(a,lip-.007,z-.009,b,lip+.04,z+.013,paint)
    for x in (a+.029,b-.029):
        m.rod((x,y,z-.155),(x,lip+.015,z-.026),.021,m='tufa' if stone else 'houseBeam',n=6)
        m.box(x-.018,lip,z+.006,x+.018,lip+.04,z+.158,paint)
        m.rod((x,lip,z+.144),(x,y,z+.144),.013,m=paint,n=6)
    m.box(a,lip-.01,z+.135,b,lip+.033,z+.163,paint)


def straw(m, x, y, rx, ry, ridge, high, v):
    """Sun on a few long sheaves. A tarred binding throws shade at the cut ends."""
    from math import copysign, cos, sin, tau

    def curved(value):
        return copysign(abs(value)**(.85 if v==1 else .62), value)

    def point(a, t, lift):
        sx = (rx+.09)*(1-t)+(0 if v==2 else ridge)*t
        sy = (ry+.09)*(1-t)+(ridge if v==2 else 0)*t
        return x+(sx+lift)*curved(cos(a)), y+(sy+lift)*curved(sin(a)), .29+(high-.29)*t

    for j in range(44):
        angle = tau*(j+.5)/44
        p = point(angle,0,.002)
        q = point(angle,.32 if j%3 else .57,.022)
        m.rod(p,q,.017,.007,'wheatD' if j%3 else 'reedTip',5)
        m.rod(point(angle,-.017,0),point(angle,.043,.018),.02,.024,'reedD',5)
    chance = Random(71+v)
    for _ in range(26):
        # Wet straw grows green at the foot, most of all round the back.
        angle = chance.gauss(tau*.04, 1.15)
        t = .02 + .34*chance.random()**1.7
        place = Vector(point(angle, t, .016))
        wide = (Vector(point(angle+.1, t, .016))-Vector(point(angle-.1, t, .016))).normalized()
        deep = (Vector(point(angle, t+.1, .016))-place).normalized()
        r = chance.uniform(.028, .058)
        families.pad(m, place, wide*r*1.4, deep*r*.8, wide.cross(deep)*.02,
                     'tileMossRoll' if chance.random() < .55 else 'tileMossWorn', 7, chance)
    # The rush screen slides to the right of the unlit interior.
    front = y-ry
    for side in (-1,1):
        m.pole(x+side*.116,front-.021,.291,.021,'houseBeam')
    m.box(x-.088,front-.006,.019,x+.019,front+.009,.249,'houseRoom')
    m.box(x-.149,front-.067,.236,x+.149,front,.274,'houseBeam')
    m.box(x-.155,front-.07,.269,x+.155,front-.018,.287,'cut')


def plain(m, rect, floors, v, settled):
    a,b,c,d = rect
    h = floors*kit.F
    # The stair runs along the wall opposite the grape arbour or washing.
    if floors > 1:
        stair(m, rect, 'r' if v==1 else 'l', b+.022,d-.338,.225,.282,kit.F+.014)
    else:
        centre = a+(c-a)*.34
        lean = .22 if v!=1 else .18
        for sign in (-1,1):
            x = centre+sign*.161
            m.rod((x,b,.209),(x,b-lean+.032,.333),.016,m='houseBeam',n=6)
        slope(m, (centre-.207,b-lean,.324),(centre+.207,b-lean,.324),
              (centre+.207,b,.395),(centre-.207,b,.395))
    # On the ridge: a slit for the smoke under a roof of its own, a beam with stones, or crossed poles that hold the straw.
    if v == 0:
        families.smoke_ridge(m, (a+.66, (b+d)/2, h+.27), (a+.98, (b+d)/2, h+.27), .075, .07)
    elif v == 2:
        for k in range(5):
            y = b+.1+k*(d-b-.2)/4
            for s in (-1, 1): m.rod(((a+c)/2+s*.15, y, h+.2), ((a+c)/2-s*.07, y+.02, h+.4), .014, .011, 'houseBeam', 5)
    # A recessed wooden tie beam and king post show on both gables.
    for side in ('fb' if v==2 else 'lr'):
        length = c-a if v==2 else d-b
        m.on(rect,side,-.027,length+.027,h-.032,h+.008,0,.045,'houseBeam')
        m.on(rect,side,length/2-.022,length/2+.022,h+.155,h+.273,0,.029,'houseBeam')
    if settled:
        x = a-.28 if v==1 else c+.28
        for dx in (-.188,.188):
            m.box(x+dx-.018,-.654,.366,x+dx+.018,.136,.404,'houseBeam')
            m.rod((x+dx,-.6,.234),(x+dx,-.446,.388),.016,m='woodL',n=6)
        m.box(x-.23,-.637,.376,x+.23,-.605,.412,'woodL')


def dormer(m, x, y, z, rise, run, wide=.2):
    """A little gable with a shutter in the slope to the street: somebody sleeps under the tiles."""
    high, deep = .17, .3
    foot = z+rise*.3; y += run*.3
    m.box(x-wide, y, foot, x+wide, y+deep*.75, foot+high, 'cream')
    m.add([(x-wide, y, foot+high), (x+wide, y, foot+high), (x, y, foot+high+.12)], [(0, 1, 2)], 'cream')
    m.box(x-.075, y-.012, foot+.02, x+.075, y+.01, foot+high-.01, 'dark')
    m.box(x-.15, y-.022, foot+.015, x-.078, y-.004, foot+high-.005, 'blue'); m.box(x+.078, y-.022, foot+.015, x+.15, y-.004, foot+high-.005, 'blue')
    m.box(x-.1, y-.05, foot+.0, x+.1, y-.005, foot+.045, 'linen') # bedding airs on the sill
    top, o = foot+high+.13, .045
    for s in (-1, 1):
        a, b = (x+s*(wide+o), y-.05, foot+high-.03), (x+s*(wide+o), y+deep, foot+high-.03)
        c, d = (x, y+deep, top), (x, y-.05, top)
        slope(m, *((b, a, d, c) if s < 0 else (a, b, c, d)))
    ridge(m, (x, y-.06, top+.012), (x, y+deep, top+.012))


def loggia(m, x, y, z, wide=.27, deep=.2):
    """A wooden deck over the ridge, with washing. One climbs to it through the roof."""
    top = z+.17
    for a in (-wide, wide):
        for b in (-deep, deep): m.rod((x+a, y+b, z-.2), (x+a, y+b, top+(.3 if b > 0 else .13)), .016, m='houseBeam', n=6)
    for k in range(6): q = y-deep-.03+k*(2*deep+.06)/6; m.box(x-wide-.04, q, top-.022, x+wide+.04, q+(2*deep+.06)/6-.008, top, 'woodL' if k % 2 else 'cut')
    for a in (-wide, wide): m.rod((x+a, y-deep, top+.12), (x+a, y+deep, top+.12), .011, m='woodL', n=5)
    m.rod((x-wide, y-deep, top+.12), (x+wide, y-deep, top+.12), .011, m='woodL', n=5)
    m.rod((x-wide, y+deep, top+.28), (x+wide, y+deep, top+.28), .006, m='rope', n=4)
    for a, b, h, c in ((.02, .17, .19, 'linen'), (.19, .25, .11, 'ochre'), (.3, .41, .15, 'clothG'), (.43, .51, .2, 'linen')): # a tunic, a stocking, a cloak: no stripes of one width
        m.box(x-wide+a, y+deep-.007, top+.28-h, x-wide+b, y+deep+.007, top+.285, c)
    m.cyl(x+wide*.5, y-deep*.45, top, top+.07, .05, .055, 'clay', 9); m.ball(x+wide*.5, y-deep*.45, top+.1, .06, 'leafC', .9, 8)


def decent(m, floors, v, settled):
    rect = (-.8,-.76,.8,.22)
    top = floors*kit.F
    # Each outline has one thing on its roof that the others have not. It stands at the end where no mark of the game comes.
    if v == 0:
        dormer(m, .44, -.86, top, .31, .59)
    if v == 2:
        loggia(m, .42, -.27, top+.31)
    if floors > 1:
        a = -.38 if v==1 else -.7
        bracket(m,a,a+1.08,-.76,kit.F,.187)
        if v != 1:
            stair(m,rect,'l',-.702,-.067,.181,.274,kit.F+.016)
        if floors==3 and not settled:
            slope(m,(a-.042,-.953,.717),(a+1.122,-.953,.717),
                  (a+1.122,-.752,.816),(a-.042,-.752,.816))
            for x in (a+.027,a+1.05):
                m.pole(x,-.917,.718,.018,'houseBeam',kit.F)
    # The back room sheltering the little court has a painted gable.
    for x in ((.126,.795) if v==1 else (-.795,-.126)):
        m.box(x-.019,.79,.016,x+.019,.842,.381,'houseBeam')
    for s in (-1,1):
        x = s*.139
        m.box(x-.019,-.836,.028,x+.019,-.778,.32,'travL')


def comfortable(m, rect, floors, v, h):
    if floors > 1:
        x = (-.29,.29,0)[v]
        z = min(floors-1,2)*kit.F+.03
        bracket(m,x-.27,x+.27,-.78,z,.161,True)
        # A small canopy comes out over the rail, below the next sill.
        if floors >= 3:
            slope(m,(x-.324,-.97,z+.282),(x+.324,-.97,z+.282),
                  (x+.324,-.766,z+.378),(x-.324,-.766,z+.378))
            for u in (x-.24,x+.24):
                m.pole(u,-.915,z+.293,.016,'houseBeam',z+.148)
    if v == 1:
        if floors > 1:
            stair(m,rect,'l',-.684,.07,.307,.33,kit.F+.04,True)
        m.cypress(-.822,.606,.845,.104)
        if floors >= 3:
            from home_life import blossoms
            # Leave half of the terrace open to the sun. The box of herbs
            # overhangs the low wall, opposite the family's lunch table.
            m.box(-.726,-.572,h+.087,-.597,-.036,h+.158,'houseBeam')
            for j in range(5):
                y = -.51+j*.1
                m.leaves(-.675,y,h+.19,.075,('leafB','leafA','leafC'),.9,25,.03)
                m.ball(-.729,y,h+.222,.031,'flower' if j%2 else 'weld',1,7)
            blossoms(m,.564,.394,h+.045,'flower',1.25)
            for x in (.191,.7):
                m.rod((x,-.554,h+.155),(x,-.419,h+.289),.016,m='houseBeam',n=6)
    if v==2 and floors>1:
        # The two flues flank a single straight ridge with a louvred attic.
        for side in 'fb':
            m.on(rect,side,.73,.95,h+.036,h+.214,0,.018,'houseRoom')
            for z in (.055,.111,.167):
                m.on(rect,side,.71,.97,h+z,h+z+.019,.016,.045,'woodL')
            m.on(rect,side,.69,.99,h+.204,h+.235,0,.057,'travL')


def handsome(m, rect, v, z, level):
    """The columns stop at the next deck, even when the middle floor repeats."""
    from handsome import H
    a,b,c,d = rect
    if level == 'foot':
        x = (.28,.35,.03)[v]
        # An open leaf beside the latch. Leave the lamps and the hanging
        # wreath in front of it and the mosaic threshold below.
        m.box(x-.101,b-.021,.042,x-.008,b-.015,.32,'houseRoom')
        m.box(x-.194,b-.081,.337,x+.194,b-.034,.369,'houseShade')
        m.box(x-.201,b-.087,.364,x+.201,b-.029,.393,'travL')
    else:
        for side, width in (('b',c-a),('r',d-b),('l',d-b)):
            m.on(rect,side,-.018,width+.018,z-.035,z-.011,0,.027,'tufa')
    if v == 1:
        # Keep the centre of the court open, including its little wine table.
        if level != 'top':
            for x in (-.069,.766):
                m.column(x,-.311,z+.018,z+H-.027,.033,'travL','tufaL')
                m.cyl(x,-.311,z+.062,z+.133,.035,None,'friezeR',8)
            m.box(-.135,-.35,z+H-.056,.82,-.269,z+H-.01,'houseBeam')
        if level == 'mid':
            m.box(-.14,-.348,z-.023,.82,b,z+.019,'wood')
            bracket(m,-.1,.794,b,z,.231)
            for i in range(7):
                x = .026+i*.106
                m.pole(x,-.328,z+.136,.012,'oakD',z+.012)
        elif level == 'top':
            m.box(.062,-.357,z-.039,.82,-.313,z-.014,'houseShade')
            m.box(.058,-.359,z-.014,.82,-.328,z+.01,'cut')
    elif level == 'mid':
        x = 0 if v==0 else .03
        radius = .32 if v==0 else .474
        m.box(x-radius,b-.185,z-.023,x+radius,b,z+.016,'travA')
        bracket(m,x-radius,x+radius,b,z,.19,True)
        for i in range(1,7):
            u = x-radius+2*radius*i/7
            m.pole(u,b-.167,z+.136,.013,'friezeG' if v==2 else 'oakD',z+.009)
    elif level == 'top' and v==0:
        m.box(a,-.736,z+H-.059,.24,-.694,z+H-.017,'houseBeam')
        for x in (-.756,.191):
            m.rod((x,-.694,z+.236),(x,-.483,z+.387),.022,m='oakL',n=6)
    elif level == 'top' and v==2:
        # A narrow sunshade above the side garden. The front is reserved
        # for the three boxes of seasonal flowers and the painted pediment.
        slope(m,(-.917,.017,z+.237),(-.917,.786,z+.237),
              (-.646,.786,z+.358),(-.646,.017,z+.358))
        for y in (.057,.745):
            m.rod((a,y,z+.064),(-.876,y,z+.23),.019,m='houseBeam',n=6)

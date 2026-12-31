"""Small fittings that travel with a load. Use the local frame of its shelf or bay."""
from math import cos, sin, tau

import kit


def prepare(model):
    def basket(x, y, z=0, k=1, fill=None):
        kit.Model.basket(model, x, y, z, k, fill)
        # A willow rim above the darker binding round the staves.
        for h, r, colour in ((.043, .064, 'wood'), (.079, .077, 'straw')):
            rim = [(x+r*k*cos(i*tau/10), y+r*k*sin(i*tau/10), z+(h+j*.012)*k)
                   for j in range(2) for i in range(10)]
            model.add(rim, [(i,(i+1)%10,(i+1)%10+10,i+10) for i in range(10)], colour)
        if model.trade:
            # One dark band below the pale willow stays visible between
            # two rows of filled baskets, even in the back of the bay.
            model.turn(x,y,z,[(.073*k,.057*k),(.078*k,.074*k),(.068*k,.076*k)],'woodD',10)
        if not fill:
            # Leave the mouth open. Bread, fish and beans are separate pieces.
            model.cyl(x, y, z+.051*k, z+.056*k, .051*k, None, 'wood', 10)

    def sack(x, y, z=0, k=1, m='sack'):
        kit.Model.sack(model, x, y, z, k, m)
        model.cyl(x, y, z+.123*k, z+.14*k, .036*k, .032*k, 'wood', 8)
        model.rod((x, y-.028*k, z+.133*k), (x+.036*k, y-.063*k, z+.097*k),
                  .009*k, .006*k, 'rope', 5)
        if model.trade:
            # A fold of the bag lies over the tie. Opposite faces get the
            # same level mark when the granary is turned.
            model.cyl(x,y,z+.141*k,z+.158*k,.026*k,.039*k,m,8)
            model.cyl(x,y,z+.048*k,z+.064*k,.071*k,.07*k,
                      'oliveB' if m in ('straw','oat') else 'wine',9)
        # The red yarn identifies flour. Barley still has an ear in its knot.
        if m in ('straw', 'oat'):
            model.rod((x,y,z+.145*k), (x+.041*k,y,z+.206*k), .013*k,.005*k,'wheatL',5)
        else:
            model.rod((x-.027*k,y-.062*k,z+.063*k), (x+.027*k,y-.062*k,z+.063*k),
                      .012*k, None, 'wine' if m == 'flour' else 'wheatD', 6)

    def jar(x, y, z=0, k=1, m='clay'):
        kit.Model.jar(model, x, y, z, k, m)
        model.cyl(x, y, z+.168*k, z+.173*k, .019*k, None, 'hole', 8)
        model.cyl(x, y, z+.098*k, z+.11*k, .051*k, .048*k,
                  'sack' if m == 'samian' else 'brickD', 9)
        if model.trade and .82 <= k < 1.25:
            model.cyl(x,y,z+.152*k,z+.165*k,.027*k,.03*k,'cream2',9)
        if k >= .85:
            for d in (-1, 1):
                # Turn the large display jar lengthways. Its handles must
                # clear both the pots on the step and the awning post.
                dx, dy = (0, d) if k >= 1.7 else (d, 0)
                elbow = x+dx*.058*k, y+dy*.058*k, z+.148*k
                model.rod((x+dx*.02*k, y+dy*.02*k, z+.156*k), elbow, .009*k, None, m, 5)
                model.rod(elbow, (x+dx*.045*k, y+dy*.045*k, z+.101*k), .009*k, None, m, 5)

    model.basket, model.sack, model.jar = basket, sack, jar


def heap(m, name, f):
    # The larger loads are lashed for the cart. Keep the low footprint of a
    # single piece and the empty space between stacked jars.
    if name in ('pile_oil', 'pile_wine'):
        # The same arrangement as groves.heap. A daub on the shoulder
        # and a coloured seal distinguish the contents on the cart.
        rows = (((0,0),), ((-.1,.02),(.1,.03),(0,-.09)),
                ((-.17,.05),(0,.08),(.17,.05),(-.085,-.07),(.085,-.075)))
        wine = name == 'pile_wine'
        for u,w in rows[f-1]:
            x,y = (u-w)*.7071, (u+w)*.7071
            r,h = (.066,.133) if wine else (.088,.091)
            m.rod((x,y-r,h-.018),(x,y-r,h+.024),.017,None,'linen' if wine else 'oliveB',6)
            z = .289 if wine else .224
            m.cyl(x,y,z,z+.012,.023,None,'wine' if wine else 'cut',8)
    if name == 'pile_beer':
        x,y = ((0,0),(-.014,.014),(-.078,-.035))[f-1]
        for offset in (-.039, .026):
            m.box(x-.066,y+offset,.267,x+.066,y+offset+.009,.27,'wood')
    if name == 'pile_pork':
        m.rod((-.042,-.026,.082),(-.009,.045,.086),.009,None,'fat',6)
    if name in ('pile_wool', 'pile_cloth'):
        knots = (((0,0),), ((-.085,0),(.085,0)), ((-.08,-.1),(.08,-.1)))
        for x,y in knots[f-1]:
            a, b = (x-y)*.7071, (x+y)*.7071
            if name == 'pile_cloth':
                m.box(a-.036,b-.059,0,a-.018,b-.051,.11,'sack')
                m.box(a-.036,b-.058,.105,a-.018,b+.053,.114,'sack')
            else:
                m.rod((a,b-.083,.042), (a,b-.05,.123), .009,None,'rope',5)
                m.rod((a,b-.05,.123), (a,b+.045,.13), .009,None,'rope',5)
    if name.startswith('pile_stone'):
        # Three blows of the point beside the mason's chalk square.
        m.at(0, .08 if f == 3 else 0, .115 if f == 3 else 0, .78)
        for i in range(3):
            x = .013+.026*i
            m.rod((x, .038, .115), (x+.014, .012, .116), .005, .008, 'flint', 5)
        m.at()
    if name == 'pile_wood':
        # The tally mark stays on the sawn end of the outer log.
        end = max(x for x,y,z in m.p['cut'][0] if abs(y+f*.034) < .03 and z < .065)
        m.rod((end-.003,-f*.034,.034),(end+.003,-f*.034,.034),.018,None,'stripRed',6)
    if name == 'pile_grain':
        for x in (-.03,.026):
            z = (f-1)*.1
            m.rod((x,-.058,z+.061),(x,-.043,z+.114),.009,None,'stripRed',5)

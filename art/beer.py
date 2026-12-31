"""Barley, and the brewer from the north: his house, his work, his kettle on the road, his casks and the mule that carries them.
The rules are in src/sim/brewer.ts. See docs/plan/19-barley.md."""
import math

from mathutils import Vector
from kit import S
from people import body, burden, put, walk
from sizes import TALL
from work import brace, stand
from farms import heap
import fields
import fire
import town

TAU = math.tau
S.update({
    'silk': ('#ded197', '#b9a565', 17, ''),
    'bent': ('#b9a871', '#a29057', 11, ''),
    'pale': ('#ccbe8c', '#baab79', 14, ''),
    'husks': ('#c4b575', '#ac995c', 14, ''),
    'blade': ('#98b571', '#789257', 17, ''),
})


def barley(m, f, v):
    """Eight narrow drills. The wind catches the beards together in little waves."""
    if f <= 2 or f >= 7:
        fields.plot('barley')(m, f, v)
        return
    fields.in_furrow(m, 'barley', f, v)
    m.r.seed(708 + 137*v)
    green = f < 5
    for j in range(8):
        y = (j+.5)/8 - .5
        fields.ridge(m, y, .051, ('leafA', 'sproutD', 'oat', 'husks')[f-3],
                     (.06, .105, .135, .153)[f-3], .8 if f == 3 else 1)
        for i in range(13):
            x = (i+m.r.uniform(.15, .85))/13-.5
            ripple = math.sin(7*x + j*.78 + v)
            gust = fields.gust(x, y, v)
            if gust < -.79 and j == 3+v:
                continue
            h = (.119, .173, .19, .192)[f-3] + .02*ripple + m.r.uniform(-.018, .017)
            h += .029 * gust
            for s in (-1, 1):
                b = y+s*m.r.uniform(.011, .048)
                stem = m.r.choice(('leafA', 'sprout', 'blade') if green else
                                  ('sproutD', 'beansL') if f == 5 else ('husks', 'straw', 'oat'))
                tip = (x+.032-.021*gust, b, h)
                m.rod((x, b, .024), tip, .018, .012, stem, 5)
                m.rod((x, b, h*.61), (x+.068, b+.046*s, h+.014), .018, .002,
                      'blade' if green else stem, 4)
                if green:
                    continue
                # A bent ear and two fine diverging awns, swept across the furrow.
                bow = .063 - .02*gust + ripple*.024 + m.r.uniform(-.015, .015)
                joint = (tip[0]+bow, b+.012*s, h+.045)
                end = (joint[0]+.046, b+.019*s, joint[2]-.019)
                colour = m.r.choice(('pale', 'pale', 'husks', 'silk')) if f == 6 else 'beansL'
                m.rod(tip, joint, .019, .025, colour, 6)
                m.rod(joint, end, .025, .013, colour, 6)
                awn = 'sproutL' if f == 5 else 'silk' if ripple > -.2 else 'pale'
                for d in (-1, 1):
                    m.rod(joint, (end[0]+.073, end[1]+d*.03, end[2]+d*.023),
                          .011, .003, awn, 4)
                if s == 1 and m.r.random() < .24:
                    # An occasional higher bunch catches the sun, then nods down.
                    crest = (joint[0]+.021, joint[1]+.014, joint[2]+m.r.uniform(.029, .059))
                    m.rod(tip, crest, .016, .014, colour, 5)
                    for d in (-1, 0, 1):
                        m.rod(crest, (crest[0]+.115, b+.013+d*.031, crest[2]-.026+d*.019),
                              .011, .003, 'bent' if f == 6 else 'sproutL', 6)


MODELS = {'plotbarley': (barley, 1, range(2, 9), 2)}
NO_SHADE = {'plotbarley', 'brewhouse_work', 'food_tap'}
ONE_SIDE = {'plotbarley', 'pile_barley', 'pile_beer'}
FIGURES = {}
FRAMES = {}


# Weathered split larch above warm lime. These are Blender materials only.
S.update({
    'larch': ('#908775', '#6f665c', 13, ''),
    'larchL': ('#b9aa8b', '#928476', 14, ''),
    'larchD': ('#746d64', '#59554c', 12, ''),
    'cask': ('#d4a25f', '#af773f', 14, ''),
    'hoop': ('#494443', '#3a3532', 16, ''),
    'kettle': ('#bd6841', '#91452b', 8, ''),
    'lip': ('#f2b56c', '#ce8648', 9, ''),
    'wort': ('#dda343', '#c18334', 14, ''),
})


def cask(m, x, y, z, k=1, water=False):
    """Bulging oak staves, dark hoops, a recessed head or an open mouth."""
    def ring(profile, mt):
        m.turn(x, y, z, [(r*k, h*k) for r, h in profile], mt, 16)

    outline = [(.103, 0), (.119, .073), (.124, .148), (.119, .223), (.103, .296)]
    ring(outline + [(.092, .296), (.092, .273)], 'cask')
    for i in range(12):
        a = i*TAU/12
        pts = [(x+r*k*math.cos(a), y+r*k*math.sin(a), z+h*k) for r, h in outline]
        for start, end in zip(pts, pts[1:]):
            m.rod(start, end, .005*k, None, 'wood', 4)
    for h, r in ((.021, .112), (.144, .129), (.253, .118)):
        ring([(r, h), (r, h+.023)], 'hoop')
        if getattr(m, 'trade', False):
            ring([(r+.002, h+.022), (r-.003, h+.034)], 'iron')
    if getattr(m, 'trade', False):
        # The top of the stave catches the light above the dark hoop.
        ring([(.111,.273), (.107,.301), (.09,.301), (.09,.279)], 'cut')
    ring([(.095, .274), (.095, .282)], 'water' if water else 'cut')
    if not water:
        m.cyl(x+.05*k, y, z+.28*k, z+.29*k, .016*k, None, 'woodD', 7)


def kettle(m, x, y, z, k=1, full=True):
    """The same pot hangs from the travelling straps and sits over the coals."""
    def shell(profile, mt):
        m.turn(x, y, z, [(r*k, h*k) for r, h in profile], mt, 20)

    shell([(.102, 0), (.165, .042), (.202, .123), (.187, .208),
           (.16, .21), (.151, .07)], 'kettle')
    shell([(.109, -.004), (.174, .042), (.191, .084)], 'soot')
    shell([(.193, .19), (.202, .213), (.18, .219), (.176, .18)], 'lip')
    shell([(.167, .09), (.176, .195 if full else .196)], 'wort' if full else 'dark')
    for s in (-1, 1):
        a = (x+s*k*.185, y, z+k*.16)
        b = (x+s*k*.23, y, z+k*.25)
        m.rod(a, b, .021*k, .014*k, 'iron', 7)
        m.rod(b, (x+s*k*.166, y, z+k*.2), .016*k, None, 'iron', 7)


def shakes(m, left, right, eave, low, ridge, high, rows):
    """Overlapping courses with staggered joints. A straight straw-coloured cap joins the two slopes."""
    def point(x, t, lift):
        return x, eave+t*(ridge-eave), low+t*(high-low)+lift

    n = round((right-left)/.136)
    m.add([point(x, t, -.047) for x, t in ((left, 0), (right, 0), (right, 1), (left, 1))],
          [(0, 1, 2, 3)], 'woodD')
    for j in range(rows):
        cuts = [left]+[left+(i+.5*(j%2))*(right-left)/n for i in range(1-j%2, n)]+[right]
        for x, end in zip(cuts, cuts[1:]):
            a = (j+m.r.uniform(-.135, .068))/rows
            b = min(1.02, (j+1.24)/rows)
            m.add([point(u, t, h) for u, t, h in (
                (x, a, .041), (end, a, .041), (end, b, .012), (x, b, .012),
                (x, a, -.008), (end, a, -.008))],
                [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 2), (0, 3, 4)],
                m.r.choice(('larch', 'larch', 'larchD', 'larchL')))
    for x in (left, right):
        m.rod(point(x, -.01, .012), point(x, 1.05, .012), .034, .026, 'wood', 5)
    m.rod(point(left, 0, -.006), point(right, 0, -.006), .032, None, 'woodD', 6)


def drying_loft(m):
    R = (-.81, .02, .38, .82)
    m.box(*R[:2], 0, *R[2:], .83, 'cream2')
    m.box(-.83, .003, .005, .4, .84, .154, 'stone2')
    for z in (.16, .57, .81):
        m.box(-.849, -.018, z, .422, .862, z+.048, 'woodD')
    for x in (-.81, -.25, .38):
        for y in (.018, .82):
            m.rod((x, y, .125), (x-.019, y, .85), .053, .046, 'woodD', 5)
    m.door(R, 'f', .78, .29, .55, 'hole', 'woodD')
    m.door(R, 'b', .332, .27, .53, 'wood', 'woodD')
    m.window(R, 'b', .92, .30, .18, .21, 'woodL')
    m.window(R, 'l', .42, .285, .23, .216, 'wood')
    for x, sign in ((.38, 1), (-.81, -1)):
        m.add([(x, .02, .82), (x, .82, .82), (x, .43, 1.231)], [(0, 1, 2)], 'cream2')
        X = x+sign*.026
        m.rod((X, .43, .14), (X, .407, 1.2), .033, None, 'woodD', 5)
        for y in (.04, .8):
            m.rod((X, y, .17), (X, .42, .57), .033, None, 'wood', 5)
        for y in (.085, .472):
            m.box(x, y, .608, X, y+.28, .809, 'hole')
            for z in (.65, .725):
                m.box(X, y, z, X+.04*sign, y+.291, z+.019, 'woodL')
    for y in (-.068, .923):
        shakes(m, -.93, .502, y, .792, .43, 1.264, 5)
    m.rod((-.966, .43, 1.288), (.54, .43, 1.288), .054, None, 'woodL', 8)
    for i in range(7):
        x = -.947 + i*.242
        m.rod((x, .43, 1.288), (x+.025, .43, 1.288), .058, None, 'rope', 8)
    # A short flue of local stone, with an open, soot-black throat.
    m.box(-.697, .155, .73, -.31, .495, 1.358, 'stone2')
    m.box(-.726, .133, 1.321, -.28, .52, 1.387, 'stone')
    m.box(-.676, .18, 1.383, -.33, .466, 1.399, 'dark')
    m.rod((-.91, -.755, .015), (-.876, -.71, .848), .031, .028, 'woodD', 6)
    m.rod((-.91, -.72, .592), (-.91, -.42, .876), .026, None, 'wood', 5)
    m.rod((-.203, .003, .505), (-.203, -.533, .827), .029, .023, 'wood', 5)
    shakes(m, -.985, -.176, -.665, .85, .062, .969, 4)


def brewhouse(m, f, v):
    m.r.seed(57)
    m.ground(2, 'earth', .077, inset=.012)
    drying_loft(m)
    m.logs(.462, .521, .93, 5, 4, .044, z=.012)
    cask(m, .723, .221, .017, 1.35, True)
    for x, y, k in ((.245, -.167, 1.03), (.13, -.42, .946)):
        cask(m, x, y, .015, k)
    # Wet barley rests on flags, with a bare strip left by the shovel.
    m.box(.174, -.949, 0, .954, -.256, .044, 'pave')
    for i in range(7):
        x = .252+i*.096
        y = -.605 + .062*math.cos(i*1.52)
        m.rod((x, -.872, .043), (x, y, .043), .072, .057, 'wheat', 7)
        for j in range(14):
            m.dome(x+m.r.uniform(-.05, .05), m.r.uniform(-.912, y), .092,
                   m.r.uniform(.012, .031), m.r.choice(('awn', 'wheatL', 'straw')), .55, 5)
    m.cyl(-.668, -.665, .01, .055, .301, .27, 'basalt', 12)
    for i in range(6):
        a = i*TAU/6
        x, y = -.668+.202*math.cos(a), -.665+.202*math.sin(a)
        m.rod((x, y, .054), (-.668, -.665, .108), .032, .027, 'soot', 7)
        if i%2:
            m.rod((x, y, .042), (x, y, .213), .024, .012, 'iron', 5)
    kettle(m, -.668, -.665, .193)


def tap(m, f, v):
    """What the brewer adds to the counter of a food shop."""
    town.food(m, 1, 0)
    m.cover('lit')
    # A board on the stone counter projects beyond the yellow awning.
    m.box(-.407, -.575, .19, .145, -.223, .227, 'woodL')
    cask(m, -.238, -.451, .227, .827)
    m.rod((-.238, -.54, .291), (-.238, -.607, .291), .013, None, 'bronzeL', 6)
    for x in (-.057, .044):
        m.cyl(x, -.465, .227, .302, .032, .041, 'cut', 8)


MODELS.update({'brewhouse': (brewhouse, 2, [1], 1), 'food_tap': (tap, 1, [1], 1),
               'brewhouse_burns': (fire.burns(brewhouse, 1), 2, [1], fire.FLAMES),
               'pile_barley': (heap('barley'), 1, [1, 2, 3], 1), 'pile_beer': (heap('beer'), 1, [1, 2, 3], 1)})


def northman(m, pose):
    """Wool trousers, ankle boots and a short checked wrap pinned at the shoulder."""
    p = body(m, pose, actor='brewer', tunic='green', hair='hairR', sleeves='blade', hem='oliveB')
    hip = Vector(pose['hip'])
    h = p['head']
    for s, foot in zip((-1, 1), pose['feet']):
        ankle = Vector(foot)+Vector((0, 0, .021))
        knee = hip.lerp(ankle, .55)+Vector((s*.018, -.015, 0))
        m.rod(ankle, knee, .022, .032, 'blue', 8)
        m.rod(knee, hip+Vector((s*.035, 0, 0)), .032, .036, 'blue', 8)
        m.rod(ankle, ankle.lerp(knee, .35), .023, .025, 'leather', 8)
        m.rod(h+Vector((0, -.041, -.006)), h+Vector((s*.034, -.035, -.022)),
              .012, .007, 'hair', 6)
    # The check follows the folds as the shoulders pitch.
    lean = pose['lean']

    def cloth(i, j):
        a = (i-4)*.543
        d = j/6
        r = (.055+.044*min(1, d*3)+.008*d) * (1+.059*math.sin(4*a))
        u = .167-.012*abs(i-4)-.185*d+.036*abs(i-4)*d/4
        return hip+Vector((math.sin(a)*r, math.cos(a)*r*.83-u*math.sin(lean)+.006,
                           u*math.cos(lean)+.014*math.cos(a)))

    for j in range(6):
        for i in range(8):
            mt = ('wine', 'red', 'red', 'felt')[i%2 + 2*(j%2)]
            m.add([cloth(i, j), cloth(i+1, j), cloth(i+1, j+1), cloth(i, j+1)],
                  [(0, 1, 2, 3)], mt)
    m.rod(cloth(0, 1), cloth(8, 1), .019, .025, 'wine', 8)
    m.ball(*cloth(8, 1), .018, 'bronzeL')
    m.rod(h+Vector((0, -.044, -.008)), h+Vector((0, -.04, -.019)), .014, .012, 'hair', 7)


def stir(m, phase):
    a = TAU*phase
    top = Vector((-.041+.026*math.cos(a), -.077-.026*math.sin(a), .376))
    end = Vector((.022+.082*math.cos(a), -.374-.063*math.sin(a), .178))
    pose = stand(top, top.lerp(end, .31), lean=.207+.07*math.sin(a), nod=.19)
    northman(m, pose)
    m.rod(top.lerp(end, -.23), end, .012, .009, 'cane', 7)
    m.rod(end.lerp(top, .187), end, .018, .028, 'wood', 6)


def shovel(m, phase):
    # Draw back the wet malt, lift the blade and reach again. His chin stays up.
    a = TAU*phase
    end = Vector((.015+.05*math.cos(a), -.31-.099*math.cos(a), .053+.033*math.sin(a)))
    start = Vector((-.073, -.011-.045*math.cos(a), .293))
    pose = brace(start, start.lerp(end, .367), lean=.412+.29*math.cos(a),
                 nod=.18, turn=.24+.21*math.cos(a))
    body(m, pose, actor='mover', tunic='white', hem='red', belt='leather', hair='hairR')
    m.rod(start.lerp(end, -.21), end, .011, .009, 'wood', 6)
    # A thin, broad blade reaches below the sprouted grain.
    m.add([end+Vector((s*w, y, z)) for w, y, z in
           ((.026, .012, .012), (.053, -.08, -.014), (.053, -.08, -.036), (.026, .012, -.01))
           for s in (-1, 1)], [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6), (0, 2, 4, 6),
                                (1, 7, 5, 3), (0, 6, 7, 1)], 'woodL')


def mash(m, f, v):
    brewhouse(m, 1, 0)
    m.cover('lit')
    phase = (f-1)/6
    put(m, stir, -.142, -.579, .014, -1.36, wide=1.28, phase=phase)
    put(m, shovel, .813, -.386, .044, -.77, k=1.21, phase=phase)
    for i in range(7):
        a = TAU*i/7
        x, y = -.668+.168*math.cos(a), -.665+.168*math.sin(a)
        m.rod((x, y, .064), (x+.036*math.sin(a+phase*TAU), y, .213+.047*math.cos(4*a+phase*TAU)),
              .057, .009, 'fire', 6)


def traveller(m, p):
    pose = walk(p, .074)
    burden(pose, p, .3, 1.14)
    pose.update(nod=-.16, hands=[(-.1, -.06-.04*math.sin(p*TAU), .2), (.133, -.1, .238)])
    put(m, northman, k=1, wide=1.28, pose=pose)
    z = pose['hip'][2]*TALL
    for s in (-1, 1):
        m.rod((s*.071, -.062, z+.148), (s*.065, .075, z+.225), .012, None, 'leather', 6)
        m.rod((s*.065, .075, z+.225), (s*.102, .11, z+.077), .01, None, 'rope', 6)
    kettle(m, 0, .155, z-.008, .69, False)
    last = None
    for i in range(11):
        t = i*math.pi/10
        point = (.15*math.cos(t), .155, z+.145+.112*math.sin(t))
        if last:
            m.rod(last, point, .011, None, 'iron', 6)
        last = point
    m.rod((.176, -.112, .49), (.166, -.104+.078*math.sin(p*TAU), .008),
          .012, .008, 'woodL', 7)


def drinker(which):
    def draw(m, p):
        # The third man drinks. Petronius has stopped with the cup well below his nose.
        nod, height, reach = ((.06, .259, .114), (.145, .32, .092),
                              (-.185, .36, .069), (.82, .262, .132))[which]
        hand = (.038, -reach, height)
        other = (-.064, -.048, .217) if which != 3 else (-.036, -.115, .246)
        pose = stand(other, hand, lean=.112 if which == 3 else .01, nod=nod)
        person = body(m, pose, tunic=('blue', 'ochre', 'slate', 'white')[which],
                      skin='skinD' if which == 1 else 'skin', beard=which == 0,
                      head=('cap', None, 'white', None)[which],
                      hair='hairG' if which in (1, 3) else 'hair',
                      long=which == 3, mantle='wine' if which == 3 else None)
        x, y, z = person['right']
        m.turn(x-.02, y-.024, z-.014, [(.029, 0), (.04, .054), (.031, .054), (.029, .042)], 'cask')
        m.cyl(x-.02, y-.024, z+.027, z+.032, .029, None, 'wort', 9)
        m.cyl(x-.02, y-.024, z-.011, z+.002, .033, None, 'woodD', 9)
    return draw


MODELS['brewhouse_work'] = (mash, 2, range(1, 7), 1)
FIGURES['brewer'] = traveller
for i, name in enumerate(('boatmanA', 'boatmanB', 'boatmanC', 'petronius')):
    FIGURES[name] = drinker(i)
    FRAMES[name] = 1


def mule(m, p):
    """High withers and long ears. The two upright kegs hang in rope slings."""
    from animals import MULE, quadruped
    put(m, quadruped, y=-.165, k=MULE.height, stock=MULE, p=p, moves=False,
        coat='bark', dark='furL', blanket='wine')
    z = .297
    m.box(-.117, -.14, z-.012, .117, .123, z+.108, 'wine')
    for s in (-1, 1):
        cask(m, s*.188, -.013, z-.038, .772)
        for d in (-1, 1):
            m.rod((0, .092*d, z+.143), (s*.19, .069*d, z+.028), .012, None, 'rope', 6)
            m.rod((s*.19, .069*d, z+.028), (s*.193, -.013, z-.053), .009, None, 'rope', 6)


# It waits before his house while there is beer. The frame of a cart has room for the long shadow of its ears.
FIGURES['beermule'] = mule
FRAMES['beermule'] = 1

"""Smallholdings: a farmhouse with its yard, the crops on their tiles, field work, and the wheel that lifts water.
The soil of the fields is drawn by the ground program, see src/view/fieldPlants.ts. plotCROP_1 and fieldedge are only for the
show of field_show.py."""
import math
from kit import S
from mathutils import Vector
from people import body, put, sickle, walk, burden
from work import brace, stand
from woodland import litter, spray

TAU = math.tau
CROPS = ('wheat', 'barley', 'millet', 'beans', 'vegetables')
# Material pairs feed the normal reducer. No changes to its palette.
S.update({
    'tilth': ('#98734e', '#725338', 9, ''),
    'loam': ('#85633f', '#61442f', 8, ''),
    'ear': ('#edc457', '#d2a040', 15, ''),
    'awn': ('#e4d7a2', '#c4b57c', 13, ''),
    'seed': ('#c78246', '#a65432', 11, ''),
    'oat': ('#acaa60', '#959446', 12, ''),
    'chaff': ('#c1a06a', '#a98558', 14, ''),
})
ROWS = dict(zip(CROPS, (6, 8, 4, 3, 3)))


def ridge(m, y, width, material, height, spread=1):
    """Match both ends of a furrow, even between different variants."""
    last = None
    for i in range(13):
        x = (i - 6) * .085
        h = height * (m.r.uniform(.78, 1.17) if 0 < i < 12 else 1)
        mid = y + (m.r.uniform(-.012, .012) if 0 < i < 12 else 0)
        section = [(x, mid + width * a * spread, z) for a, z in
                   ((-1, .003), (-.4, h), (.4, h), (1, .003))]
        if last:
            m.add(last + section, [(j, j + 4, j + 5, j + 1) for j in range(3)], material)
        last = section


def soil(m, crop, v):
    m.r.seed(642 + v)
    m.box(-.511, -.511, -.01, .511, .511, .004, 'loam')
    rows = ROWS[crop]
    for j in range(rows):
        y = (j + .5) / rows - .5
        ridge(m, y, .46 / rows, 'tilth', .035 if rows > 4 else .048)
        if crop == 'vegetables':
            ridge(m, y, .25 / rows, 'earth', .055)
        for _ in range(24 // rows + 1):
            m.dome(m.r.uniform(-.49, .49), y + m.r.uniform(-.35, .35) / rows,
                   .02, m.r.uniform(.014, .038), m.r.choice(('tilth', 'loam', 'soilL')), .77, 5)


def verge(m, f, v):
    """One shoulder of disturbed earth. Only use on sides that meet grass."""
    m.r.seed(281 + v)
    for i in range(32):
        x = (i - 15.5) / 32
        y = -.495 - .044 * math.cos(8 * x + 3 * v) + m.r.uniform(-.053, .053)
        m.dome(x, y, .002, m.r.uniform(.059, .118), m.r.choice(('tilth', 'loam', 'soilL')), .32, 7)
        if m.r.random() < .72:
            m.dome(x, y - .06, 0, m.r.uniform(.013, .04), 'earth', .61, 6)
        if i % 3 == v:
            for _ in range(5):
                m.rod((x, y - .072, .01), (x + m.r.uniform(-.055, .05), y - .08,
                      m.r.uniform(.048, .095)), .014, .002, m.r.choice(('oliveA', 'oliveB', 'sproutD')), 4)


def tuft(m, x, y, z, h, width, mats, count):
    for i in range(count):
        a = i * 2.4 + x * 10
        m.rod((x, y, z), (x + math.sin(a) * width, y + math.cos(a) * width,
              z + h * m.r.uniform(.58, 1.12)), .015, .004, m.r.choice(mats), 4)


def gust(x, y, variant):
    # Calm at the seam shared with another tile. The taller stems move together.
    return math.sin(9*x+6*y+variant*3) * max(0, 1-4*x*x)


def cereal(m, crop, f, j, y, variant):
    barley = crop == 'barley'
    ripe = f == 6
    height = (0, 0, .068, .128, .215, .265, .30)[f] * (.81 if barley else 1)
    if f >= 3:
        mt = ('straw' if barley else 'wheat') if ripe else ('oat' if f == 5 else 'sproutD')
        ridge(m, y, .51 / ROWS[crop], mt, height * .78, 1.09 if f >= 4 else .62)
    n = 12 if f == 2 else 18 if barley else 23
    for i in range(n):
        x = (i + m.r.uniform(.1, .9)) / n - .5
        wave = gust(x, y, variant)
        if wave < -.82 and j == 2+variant:
            continue
        if f < 4:
            if i % 4 == 2:
                spray(m, x, y, .025, height*1.14, ('sproutL', 'sprout', 'leafA'), i, 5)
            tuft(m, x, y + m.r.uniform(-.018, .018), .025, height, .038,
                 ('sprout', 'sproutL', 'leafA'), 4)
            continue
        for sign in (-1, 0, 1):
            b = y + (sign + m.r.uniform(-.6, .6)) * .32 / ROWS[crop]
            h = height * m.r.uniform(.83, 1.12) + .036 * wave
            tip = (x + .018 - .026*wave, b, h)
            straw = m.r.choice(('straw', 'oat') if barley else ('wheat', 'wheatD'))
            m.rod((x, b, .025), tip, .013, .018, straw if ripe else mt, 4)
            if (i+j) % 4 == 2 and sign != 0:
                m.rod((x, b, h*.71), (x+.075, b+sign*.043, h+.014),
                      .015, .002, 'wheatL' if ripe else 'sproutL', 4)
            if f == 4:
                m.rod(tip, (x + .047, b - .018, h + .045), .018, .002, 'sproutL', 4)
            else:
                ear = m.r.choice(('awn', 'straw', 'awn') if barley else ('ear', 'ear', 'wheatL'))
                if f == 5:
                    ear = m.r.choice(('sproutL', 'oat', 'beansL'))
                if barley:
                    bow = m.r.uniform(.032, .077)
                    mid = (x + bow, b - .018, h + m.r.uniform(.032, .068))
                    m.rod(tip, mid, .017, .014, ear, 4)
                    m.rod(mid, (x + bow + .039, b - .027, mid[2] - .015), .013, .002, ear, 4)
                else:
                    end = (tip[0] + .033-.023*wave, b-.008, h+.056+.016*wave)
                    m.rod(tip, end, .021, .009, ear, 5)
                    if i % 3 == 0:
                        m.rod(end, (end[0]+.02, b-.013, end[2]+.033), .008, .002, ear, 4)


def millet(m, x, y, f):
    h = (.0, .0, .072, .16, .265, .33, .39)[f] * m.r.uniform(.81, 1.12)
    spray(m, x, y, .028, h*.79, ('sproutD', 'sprout', 'leafA') if f < 6
          else ('oat', 'wheatD', 'straw'), x*8, 6)
    tuft(m, x, y, .03, h * .78, .092, ('leafA', 'sprout', 'sproutL') if f < 6
         else ('oat', 'wheatD', 'sproutD'), 9)
    for t in range(3):
        q = x + (t - 1) * .056
        z = h * m.r.uniform(.75, 1.14)
        m.rod((x, y, .02), (q, y, z), .017, .011, 'sproutD' if f < 6 else 'wheatD', 5)
        if f >= 5:
            b = y + m.r.uniform(-.052, .052)
            mt = m.r.choice(('seed', 'bread', 'chaff')) if f == 6 else 'beansL'
            m.rod((q, y, z), (q + .035, b, z + .044), .014, .034, mt, 6)
            m.rod((q + .035, b, z + .044), (q + .069, b, z + .024), .034, .012, mt, 6)
            for d in (-1, 1):
                m.ball(q+.043, b+.024*d, z+.054, .015, 'chaff' if f == 6 else 'sproutL', 1.4, 5)


def beans(m, x, y, f):
    h = (.0, .0, .082, .145, .215, .26, .255)[f] * m.r.uniform(.87, 1.14)
    # Under the broad leaves a little damp earth shows even in winter.
    m.dome(x, y, .039, min(.104, h * .72), 'soil', .18, 8)
    m.rod((x, y, 0), (x, y, h), .017, .01, 'leafB', 5)
    for i in range(f + 1):
        a = i * 2.4 + x
        r = min(.063, h * .35)
        u, b = x + r * math.cos(a), y + r * math.sin(a)
        z = h * (.56 + .48 * i / f)
        m.rod((x, y, z - .048), (u, b, z), r * .8, r * .93, 'leafB' if i < 3 else 'leafA', 6)
        m.dome(u, b, z, r * 1.07, m.r.choice(('leafA', 'beanL', 'leafB')), .68, 7)
        if i >= f-1:
            m.rod((u, b, z+.58*r), (u+r*.7, b-r*.51, z+.32*r), .009, .003, 'sproutL', 4)
        if f == 5 and i % 2:
            m.ball(u, b, z + .048, .022, 'flowerW', 1, 6)
            m.ball(u+.023, b-.017, z+.042, .015, 'petal', 1, 5)
        if f == 6 and i >= 4:
            m.rod((u, b, z + .033), (u + .045, b - .065, z - .038), .018, .026, 'beansL', 5)


def greens(m, x, y, f, j):
    r = (.0, .0, .033, .061, .082, .099, .122)[f]
    m.dome(x, y, .045, r * 1.15, 'soil', .17, 8)
    if j == 1:
        spray(m, x, y, .034, r*2.15, ('leek', 'leekW', 'sproutD'), x*8)
        if f == 6 and .04 < x < .16:
            m.cyl(x, y, .04, .31, .009, None, 'leekW', 5)
            m.ball(x, y, .315, .028, 'petalW', .9, 6)
        tuft(m, x, y, .034, r * 1.9, r * .67, ('leek', 'leekW', 'sproutD'), 11)
        return
    m.dome(x, y, .035, r * 1.06, 'leafB', .66, 9)
    for t in range(6):
        a = t * TAU / 6 + x
        m.dome(x + .68 * r * math.cos(a), y + .68 * r * math.sin(a),
               .038 + r * .26, r * .53, 'cabbage' if j else 'lettuce', .94, 6)
    m.ball(x, y, .035 + r * .82, r * .69, 'cabbageL' if j else 'lettuceL', .96, 8)
    spray(m, x, y, .035 + r*.43, r*1.32,
          ('cabbage', 'cabbageL', 'leek') if j else ('lettuce', 'lettuceL', 'sprout'), 12*x, 10)


def residue(m, crop, winter, y):
    if crop == 'vegetables':
        for x in (-.38, -.12, .12, .38):
            if winter:
                x += m.r.uniform(-.031, .031)
                radius = m.r.uniform(.081, .115)
                m.dome(x, y, .045, radius, 'chaff', .44, 8)
                for k in (-1, 0, 1):
                    m.rod((x - .065, y + k * .032, .077), (x + .078, y + k * .028 + m.r.uniform(-.028, .028), .077),
                          .011, .005, 'straw', 4)
            else:
                tuft(m, x, y, .033, .052, .047, ('cabbage', 'leekW'), 5)
        return
    n = dict(wheat=10, barley=6, millet=5, beans=4)[crop]
    for i in range(n):
        x = (i + m.r.uniform(.12, .88)) / n - .5
        if crop == 'beans':
            if winter:
                beans(m, x, y, 2)
            else:
                tuft(m, x, y, .03, .04, .047, ('beans', 'leafB'), 4)
        elif crop == 'barley':
            if winter and m.r.random() < .36:
                continue
            m.rod((x, y, .029), (x + m.r.uniform(.072, .133), y - .023, .044 if winter else .073),
                  .012, .009, 'straw', 4)
        else:
            tall = crop == 'millet'
            if winter and not tall and m.r.random() < .46:
                continue
            h = (.178 if tall else .069) * (.77 if winter else 1)
            if tall:
                m.rod((x, y, .024), (x + .023, y, h), .017, .012, 'chaff', 5)
            if not winter and i % 4 == 2:
                m.rod((x, y, .035), (x + .119, y + .048, .042), .011, .005, 'straw', 4)
            tuft(m, x, y, .018, h, .033, ('seed', 'chaff', 'wheatD') if tall else ('chaff', 'wheatL'), 4)


def in_furrow(m, crop, stage, variant):
    """What the hoe missed beside the drill, then what the sickle left behind."""
    sign = 1-2*variant
    x, y = (.287, -.327) if variant else (-.34, .21)
    if stage >= 7:
        # A dropped head with loose grain, or a split pod among the cut stalks.
        if crop in ('beans', 'vegetables'):
            tip = (x+.122*sign, y-.059, .054)
            m.rod((x, y, .039), tip, .021, .011, 'beans' if crop == 'beans' else 'leekW', 5)
            for i in range(3):
                m.ball(x+.033*i*sign, y+.014*i, .044, .014, 'beanL' if crop == 'beans' else 'sprout', .87, 5)
        else:
            m.rod((x, y, .043), (x+.205*sign, y+.045, .052), .012, .007, 'straw', 4)
            for i in range(6 if stage == 7 else 3):
                m.ball(x+sign*(.155+.023*i), y+.045-.026*(i%2), .056, .019,
                       'seed' if crop == 'millet' else 'chaff', .76, 5)
        return
    if crop in ('beans', 'vegetables'):
        # The outer leaves fold down against the ridge. A pale rib remains
        # visible between the two greens.
        for j in range(2):
            h = (.0, .0, .068, .087, .108, .148, .156)[stage]
            X, Y = x+.096*sign*j, y+.034*j
            spray(m, X, Y, .023, h, ('sproutD', 'sproutL', 'leafB'), j*2.7, 5)
            m.rod((X, Y, .026), (X-.038, Y-.04, .018+h), .008, .003, 'sproutL', 4)
        return
    # Red poppies and blue cornflowers grow singly among the grain.
    # A bud, the open head, then a dry capsule. The stalk bends with the crop.
    h = (.0, .0, .064, .14, .223, .324, .372)[stage]
    if crop == 'millet':
        h *= 1.27
    if crop == 'barley':
        h *= .83
    for j in range(2):
        X, Y = x + j*.084*sign, y-.037*j
        tip = (X+.059, Y+.024, h-.034*j)
        m.rod((X, Y, .017), tip, .01, .006, 'leafA', 4)
        spray(m, X, Y, .02, h*.61, ('leafB', 'sprout', 'sproutL'), j*2.6, 5)
        if stage == 5 or (stage == 6 and j == 0):
            for i in range(4):
                a = i*TAU/4
                m.ball(tip[0]+.019*math.cos(a), tip[1]+.019*math.sin(a), tip[2],
                       .021, 'lilac' if variant else 'poppy', .74, 5)
            m.ball(tip[0], tip[1], tip[2]+.01, .012, 'oat', .78, 5)
        elif stage >= 4:
            m.ball(*tip, .018, 'sproutL' if stage == 4 else 'chaff', 1.28, 6)


def plot(crop):
    """1 soil, 2..6 growth, 7 after cutting, 8 January. Lay all soil first.
    Keeping the plants separate lets the next tile hide the roots, never the ears.
    """
    def draw(m, f, v):
        if f == 1:
            soil(m, crop, v)
            return
        in_furrow(m, crop, f, v)
        m.r.seed(133 + v * 31)
        rows = ROWS[crop]
        for j in range(rows):
            y = (j + .5) / rows - .5
            if f >= 7:
                residue(m, crop, f == 8, y)
                if (j + v) % 2 == 0:
                    colours = ('chaff', 'straw')
                    if crop == 'beans':
                        colours = ('beanL', 'leafB')
                    elif crop == 'vegetables':
                        colours = ('leekW', 'sproutD')
                    litter(m, .22*math.sin(4*j+v), y, .112, j+4*v, colours, .042, 5 if f == 7 else 3)
            elif crop in ('wheat', 'barley'):
                cereal(m, crop, f, j, y, v)
            else:
                n = 6 if crop == 'millet' or (crop == 'vegetables' and j == 1) else 4
                for i in range(n):
                    x = (i + m.r.uniform(.38, .62)) / n - .5
                    b = y + m.r.uniform(-.024, .024)
                    if crop == 'vegetables':
                        greens(m, x, b, f, j)
                    elif crop == 'beans':
                        beans(m, x, b, f)
                    else:
                        millet(m, x, b, f)
    return draw


# Barley has its own ears: see beer.py.
MODELS = {'plot' + name: (plot(name), 1, range(2, 9), 2) for name in CROPS if name != 'barley'}
MODELS['fieldedge'] = (verge, 1, (1,), 2)
NO_SHADE = set(MODELS)


def shocks(m, f, v):
    from land import sheaves
    sheaves(m, -.045, .032)
    for i in range(3):
        a = i*TAU/3+.455
        X, Y = -.045+.114*math.cos(a), .032+.114*math.sin(a)
        m.cyl(X, Y, .209, .225, .047, None, 'straw', 8)
        m.rod((X, Y, .22), (X+.041, Y-.034, .135), .012, .004, 'chaff', 4)
    m.cyl(-.045, .032, .127, .145, .079, None, 'ropeD', 10)
    m.rod((.021, -.009, .14), (.061, -.062, .069), .009, .004, 'rope', 5)
    litter(m, 0, 0, .24, 17, ('chaff', 'ear', 'straw'), .02)
    for i in range(19):
        x, y = m.r.uniform(-.256, .219), m.r.uniform(-.199, .162)
        m.rod((x, y, .011), (x + .09, y + m.r.uniform(-.038, .046), .018),
              .007, .004, 'wheatL', 4)


MODELS['shocks'] = (shocks, 1, (1,), 1)


def hoe(m, p):
    # Lift, reach, bite, draw. The iron blade turns across the row.
    i = round(6 * p) % 6
    lean, y, z = ((.26, -.25, .156), (.09, -.3, .222), (.45, -.368, .14),
                  (.83, -.348, .043), (.68, -.294, .042), (.42, -.227, .065))[i]
    end = Vector((.018, y, z))
    start = Vector((-.04, -.048-.061*lean, .31 - .133 * lean))
    grip = start.lerp(end, .262+.141*lean)
    body(m, brace(start, grip, lean, .12*math.cos(math.tau*p)), tunic='blue', hem='cream',
         head='hat', skin='skinD', belt='leather')
    m.rod(start.lerp(end, -.22), end, .014, None, 'cut', 6)
    m.rod(end, end + Vector((0, .018, -.035)), .009, .014, 'iron', 6)
    m.box(-.045, y, z-.048, .081, y+.049, z-.016, 'iron')
    m.rod((-.045,y,z-.045), (.081,y,z-.045), .011, None, 'steel', 6)
    if i == 4:
        for j in range(4):
            m.dome(.034 * j - .05, -.27 + j * .01, 0, .024, 'tilth', .65, 6)


def armful(m, p):
    pose = walk(p, .066)
    burden(pose, p, .21)
    z = pose['hip'][2] + .083
    pose['hands'] = [(-.092, -.122, z-.036), (.087, -.123, z-.027)]
    body(m, pose, tunic='wine', belt='leather', hem='sack', head='cap')
    for i in range(15):
        a = i * 2.4
        d, h = .078 * math.cos(a), .068 * math.sin(a)
        mid = (.01, -.118 + d * .48, z + h * .48)
        tip = (.195, -.115 + d, z + h + .038)
        m.rod((-.18, -.12 + d, z + h - .025), mid, .018, .013, 'wheatD', 5)
        m.rod(mid, tip, .013, .021, 'wheat', 5)
        m.rod(tip, (.26 + .02 * math.cos(i), tip[1], tip[2] + .018), .023, .009, 'wheatL', 5)
    m.rod((-.012, -.118, z), (.018, -.118, z + .004), .065, None, 'wood', 10)


FIGURES = {'fieldhoe': hoe, 'armful': armful}
FRAMES = {'fieldhoe': 6, 'armful': 8}


def rick(m, x, y, height):
    m.at(x, y)
    m.pole(0, 0, height + .075, .019, 'bark')
    m.turn(0, 0, 0, [(.27, 0), (.324, height * .45), (.3, height * .61),
                     (.19, height * .86), (.038, height)], 'wheatD', 19)
    for k in range(3):
        for i in range(68):
            a = (i + m.r.random()) * TAU / 68
            c, s = math.cos(a), math.sin(a)
            r = (.305, .335, .246)[k] + m.r.uniform(-.015, .016)
            b = (.326, .233, .037)[k]
            z = (.07, .36, .69)[k] * height + m.r.uniform(-.045, .023)
            end = (.49, .8, 1)[k] * height
            m.rod((r * c, r * s, z), (b * c, b * s, end), .024, .014,
                  m.r.choice(('hay', 'wheatD', 'wheat', 'hay')), 5)
    m.rod((-.18, -.07, height * .96), (.18, .07, height * .96), .016, None, 'bark', 5)
    m.at()


def fig(m, winter):
    m.at(1.16, 1.12)
    m.rod((0, 0, 0), (-.044, .017, .34), .065, .038, 'bark', 7)
    for i in range(5):
        a = i * 2.4
        x, y = .2 * math.cos(a), .195 * math.sin(a)
        z = .57 + .12 * math.sin(3 * a)
        m.rod((-.044, .017, .29), (x, y, z), .035, .016, 'bark', 7)
        for t in (-1, 1):
            m.rod((x, y, z), (x + .095 * t, y + .048, z + .147), .016, .006, 'bark', 5)
        if not winter:
            m.leaves(x, y, z + .13, .206, ('leafB', 'leafA', 'leafC'), .86, 90)
    m.at()


def clothes(m):
    m.at(-1.26, -.78, 0, TAU / 4)
    for x in (-.57, .57):
        m.pole(x, 0, .52, .018, 'bark')
        m.rod((x, 0, .485), (0, 0, .421), .009, None, 'rope', 5)
    for x, w, h, mt in ((-.37, .255, .284, 'white'), (-.067, .198, .18, 'blue'),
                        (.205, .227, .272, 'cream2'), (.419, .118, .145, 'wine')):
        for i in range(5):
            a, b = x + w * (i / 5 - .5), x + w * (i / 5 - .3)
            def fold(q, k, drop):
                return (q, .014 * (-1) ** k + drop * .17, .43 + .103 * abs(q) - drop)
            m.add([fold(a, i, 0), fold(b, i + 1, 0), fold(b, i + 1, h),
                   fold(a, i, h)], [(0, 1, 2, 3)], mt)
    m.at()


def farmhouse(m, f, v):
    # The yard faces -y. A low porch leaves the sun on the threshing circle.
    empty, winter = f == 2, f == 3
    m.r.seed(27)
    m.ground(3, 'earth', .15, inset=.018)
    for i in range(120):
        x, y = m.r.uniform(-1.42, 1.42), m.r.uniform(-1.42, 1.42)
        m.dome(x, y, .011, m.r.uniform(.018, .072), m.r.choice(('mud', 'sand', 'earth')), .22, 6)
    m.cyl(.014, -.728, .012, .029, .58, .565, 'mud', 32)
    m.cyl(.014, -.728, .029, .036, .535, None, 'sand', 32)
    for i in range(27):
        a = i * TAU / 27
        m.dome(.014 + .554 * math.cos(a), -.728 + .554 * math.sin(a), .027,
               m.r.uniform(.032, .052), 'gravel', .48, 6)
    R = (-1.34, .27, .22, 1.21)
    m.box(*R[:2], 0, *R[2:], .705, 'lime')
    m.box(-1.354, .257, 0, .234, 1.223, .14, 'stone2')
    m.box(-1.347, .263, .14, .227, 1.217, .192, 'band')
    m.box(-1.37, .235, .658, .25, 1.245, .707, 'woodD')
    m.tiles = ('tileA', 'tileB', 'tileB', 'tileC')
    m.gable(*R, .7, .292, wall='cream', o=.092)
    m.door(R, 'f', .62, .297, .529, 'wood' if empty else 'hole', 'woodD')
    for side, u in [('f', 1.224), ('b', .337), ('b', 1.093), ('r', .486), ('l', .49)]:
        m.window(R, side, u, .355, .17, .19, 'woodL', 'wood')
        if empty or winter:
            m.on(R, side, u - .087, u + .087, .35, .553, .01, .022, 'wood')
            m.on(R, side, u - .087, u + .087, .385, .406, .02, .036, 'woodD')
    for side in ('r', 'l'):
        m.window(R, side, .465, .733, .12, .103, sill='woodD')
    m.lean(-1.292, -.144, -.279, .293, .49, .644, posts=False)
    m.box(-1.272, -.119, .434, -.29, -.071, .51, 'woodD')
    for x in (-1.225, -.346):
        m.pole(x, -.093, .484, .028, 'wood')
        m.cyl(x, -.093, 0, .084, .054, None, 'stone2', 7)
    m.ladder((-.51, 1.47, 0), (-.51, 1.239, .705), .094, 7)
    m.logs(-1.242, 1.269, -.74, 4, 3, .035)
    m.box(.383, .663, 0, .949, 1.224, .26, 'stone')
    m.dome(.66, .932, .248, .272, 'brick', .924, 16)
    m.box(.524, .618, .23, .79, .727, .357, 'brickD')
    m.box(.561, .611, .24, .747, .642, .331, 'hole')
    m.cyl(.66, .951, .452, .617, .065, .059, 'tileB', 9)
    m.cyl(.66, .951, .605, .643, .08, None, 'tileC', 9)
    m.cyl(.66, .951, .643, .646, .048, None, 'hole', 9)
    m.fence((1.397, -.406), (1.397, 1.38), .23, 'woodL', gap=.345)
    m.fence((1.397, 1.38), (.293, 1.38), .23, gap=.33)
    m.fence((-1.37, -1.375), (-.762, -1.375), .189, gap=.29)
    m.at(1.053, -.796, .013, -.48)
    m.box(-.195, -.173, 0, .195, .173, .218, 'woodL')
    m.gable(-.195, -.173, .195, .173, .22, .143, 'y', 'wood', .035)
    m.box(-.089, -.18, .0, .089, -.172, .166, 'dark')
    m.at()
    # Fork and rake rest against the side of the house.
    for i in range(2):
        y = .39 + i * .157
        m.rod((.391, y, .027), (.238, y, .56), .014, None, 'woodL', 5)
        for k in (-1, 0, 1):
            m.rod((.25, y, .506), (.225, y + k * .056, .622 - i * .05), .01, .006, 'woodD', 5)
    if not empty:
        rick(m, 1, .069, .497 if winter else .75)
        m.basket(-.958, -.288, .023, 1.34, 'wheat')
        m.jar(-1.064, .143, .024, 1.37)
        m.jar(-.139, .154, .018, 1.05, 'samian')
        if winter:
            m.logs(-1.355, -1.191, -.93, 7, 5, .038)
        else:
            clothes(m)
            m.sack(.171, .115, .022, 1.328)
            m.sack(.056, .024, .025, 1.05)
    else:
        m.box(-.916, .204, .18, -.513, .241, .237, 'woodL')
        m.box(-.916, .203, .36, -.513, .24, .417, 'wood')
        m.bush(-.122, .007, .163)
        m.bush(.95, -.014, .19)
    # A drinking bowl at the kennel, and an iron-bound tub under the back sill.
    m.turn(.562, -1.231, .017, [(.05, 0), (.082, .046), (.067, .046), (.056, .025)], 'clay')
    if not empty:
        m.cyl(.562, -1.231, .042, .049, .064, None, 'mudwater', 9)
    m.cyl(-.102, 1.346, .017, .193, .089, .119, 'woodL', 11)
    for z in (.054, .15):
        m.cyl(-.102, 1.346, z, z + .018, .095 + .17 * z, None, 'iron', 11)
    m.cyl(-.102, 1.346, .19, .197, .097, None, 'hole' if empty else 'mudwater', 11)
    m.bush(-1.301, 1.29, .146)
    m.bush(.393, 1.302, .131)
    fig(m, winter)


def feed(m, i):
    hand = ((-.015, -.111, .279), (.069, -.146, .236), (.157, -.129, .293),
            (.11, -.092, .207))[i]
    b = body(m, stand((-.085, -.107, .227), hand, (.16, .21, .11, .13)[i], nod=.387),
             actor='womanB', tunic='wine', long=True, apron='cream2', belt='ochre')
    m.basket(-.087, -.116, .174, .783, 'wheatL')
    if i in (1, 2):
        for j in range(7):
            h = b['right']
            m.ball(h.x + .03 * j, h.y - .047 * j, h.z - .006 * j * j, .01, 'straw', 1, 5)


def hone(m, i):
    z = (.216, .235, .27, .242)[i]
    m.cyl(0, .053, 0, .12, .072, None, 'wood', 8)

    def sitter(m):
        b = body(m, stand((-.047, -.132, .164), (.024, -.134, z - .02), .285,
                          hip=(0, .045, .1), feet=((-.069, -.09, 0), (.076, -.114, 0)), nod=.489),
                 actor='oldman', tunic='blue', belt='sack', hair='hairG', beard=True)
        sickle(m, b['left'], 1.271)
        h = b['right']
        m.rod(h, h + Vector((-.064, -.014, .008)), .016, None, 'stone', 6)
    put(m, sitter, k=1)


def rest(m, i):
    from animals import dog
    dog(m, 0, down=(0, .32, .72, 1)[i])


def activity(name):
    from animals import hen

    def draw(m, f, v):
        farmhouse(m, 1, 0)
        m.cover()
        i = f - 1
        if name == 'feed':
            m.dome(-.58, -.374, .021, .112, 'soilL', .094, 9)
            put(m, feed, -.629, -.508, .035, .533, i=i)
            for k, (x, y, a) in enumerate(((-.731, -.97, 1.8), (-.446, -1.17, 2.81), (-.199, -.767, -1.74))):
                put(m, hen, x, y, .038, a, p=((i + k) % 4) / 4)
        elif name == 'hone':
            put(m, hone, .45, -.302, .028, .53, i=i)
        elif name == 'rest':
            put(m, rest, .781, -1.191, .027, -1.046, i=i)
        else:
            for j in range(8):
                q = (j + i / 4) / 8
                m.ball(.66 + .277 * q + .033 * math.sin(q * 8), .951 + .02 * math.cos(q * 13),
                       .657 + .487 * q, .021 + .029 * math.sin(q * 3.14), 'woolD' if j < 4 else 'wool', 1.28, 7)
    return draw


MODELS['farmhouse'] = (farmhouse, 3, (1, 2, 3), 1)
for action in ('feed', 'hone', 'rest', 'smoke'):
    MODELS['yard_' + action + '_work'] = (activity(action), 3, range(1, 5), 1)


# Vitruvius, De architectura X.4.3 (https://lexundria.com/vitr/10.4/mg).
# Pitch-lined boxes on the rim discharge above the axle. The paired tread,
# rail and flume are our reconstruction. Origin at water, bank along +y.
def treader(m, p, left):
    pose = walk(p, .066)
    pose.update(lean=.21, hands=[(-.069, -.137, .212), (.069, -.137, .212)], nod=.28)
    body(m, pose, actor='climber' if left else 'hewerA', tunic='white' if left else 'ochre', belt='leather', hem='blue' if left else 'wine',
         head=None if left else 'white', skin='skinD' if left else 'skin')


def pump(m, f, v):
    from bridges import LEVEL, beam
    wet = f > 1
    phase = (f - 2) / 8 if wet else 0
    cy, cz, r = -.342, .59, .68
    lift = cz + r - 1.099

    def point(a, radius):
        return cy + radius * math.sin(a), cz + radius * math.cos(a)

    def timber(x, a, b, w, h, mt):
        beam(m, x, *a, *b, w, h, mt)

    # Timber revetment. Water occupies the front half of this 2 x 2 plot.
    for j in range(6):
        m.box(-.749, .382, j*.12, .926, .459, j*.12+.117, 'timberD')
    for x in (-.707, .62, .885):
        m.pole(x, .352, LEVEL+.024, .042, 'oakD')
    for j in range(9):
        y = .095 + j*.098
        # The loading side is cut back around the wheel. The dark well
        # behind the spokes stays visible from the bank.
        if j < 3:
            m.box(.589, y, LEVEL-.064, .938, y+.094, LEVEL, 'oakD')
        else:
            m.box(-.748 if j < 5 else -.92, y, LEVEL-.064, .938, y+.094, LEVEL, 'oakD' if j < 5 else 'oak')
    for s in (-1, 1):
        x = s * .646
        for y in (-.843, -.119):
            m.pole(x, y, .263, .075, 'wet')
            timber(x, (y, .155), (cy, cz), .063, .067, 'timberD')
        timber(x, (-.92, .222), (.02, .222), .095, .075, 'wet')
        m.box(x - .082, cy - .107, cz - .085, x + .082, cy + .107, cz + .025, 'timberD')
        m.box(x - .068, cy - .077, cz, x + .068, cy + .077, cz + .054, 'iron')
        # A fixed handrail above the tread, clear of the rotating wheel.
        m.pole(x, -.563, 1.469+lift, .025, 'woodD', .233)
        timber(x, (-.562, 1.191+lift), (.397, LEVEL), .04, .047, 'woodD')
        m.rod((x, -.565, 1.416+lift), (x, -.565, 1.487+lift), .041, None, 'rope', 8)
    m.rod((-.66, -.562, 1.449+lift), (.66, -.562, 1.449+lift), .025, None, 'woodL')
    m.rod((-.781, cy, cz), (.781, cy, cz), .066, None, 'woodL', 12)
    m.rod((-.522, cy, cz), (.522, cy, cz), .123, None, 'woodD', 12)
    for s in (-1, 1):
        m.rod((.713*s, cy, cz), (.792*s, cy, cz), .108, None, 'iron', 10)
        m.rod((.79*s, cy, cz), (.82*s, cy, cz), .083, None, 'bronzeL', 10)
        m.rod((.82*s, cy, cz), (.843*s, cy, cz), .052, None, 'woodD', 8)
        m.rod((.839*s, cy-.063, cz), (.839*s, cy+.063, cz), .017, None, 'cut', 6)
    for k in range(32):
        a = TAU * (k + phase * 4) / 32
        b = a + TAU / 32
        for s in (-1, 1):
            if k % 4 == 0:
                timber(.459*s, point(a,.074), point(a,r-.072), .083, .069, 'cut')
                # The pin follows the spoke in every wet and dry frame.
                y, z = point(a, r-.093)
                m.rod((.563*s,y,z),(.587*s,y,z),.034,None,'iron',8)
                m.rod((.587*s,y,z),(.595*s,y,z),.019,None,'bronzeL',7)
            timber(.431 * s, point(a, r - .039), point(b, r - .039), .071, .083, 'woodD')
            # A single continuous hoop in front of the bucket mouths.
            timber(.51*s, point(a,r-.104), point(b,r-.104), .059, .099, 'woodD')
            timber(.548*s, point(a,r-.093), point(b,r-.093), .038, .064, 'cut')
        timber(0, point(a,r), point(b-.009,r), .631, .046, 'wood')
        # The inside of the tread is in shade, clear of the pale spokes.
        timber(0, point(a,r-.034), point(b,r-.034), .632, .018, 'timberD')
        if k % 2 == 0:
            # One open box. Its back is broad, the lip catches the sun.
            for s in (-1, 1):
                timber(.409 * s, point(a, r - .067), point(a, r + .057), .192, .038, 'woodL')
                timber(.495 * s, point(a, r - .013), point(b + .056, r - .013), .026, .126, 'oakD')
                timber(.495 * s, point(a, r + .041), point(b + .056, r + .041), .031, .025, 'cane')
                if wet and math.sin(a) < -.25:
                    timber(.391 * s, point(a, r + .019), point(b, r + .019), .123, .024, 'water')
    # Catch the discharge at the rising side. A fall at the lip meets the ditch.
    for x in (.321, .696):
        for y in (.421, .881):
            m.pole(x, y, .964, .038, 'woodD', LEVEL)
        timber(x, (.167, 1.032), (1.109, .913), .057, .159, 'woodL')
    timber(.51, (.171, .988), (1.105, .865), .351, .05, 'woodD')
    m.ladder((-.471, .676, LEVEL), (-.471, .174, 1.077+lift), .123, 6)
    if wet:
        for i, x in enumerate((-.165, .165)):
            put(m, treader, x, cy - .043, cz + r + .027, p=(phase + i * .375) % 1, left=i == 0)
        timber(.51, (.177, 1.038), (1.127, .924), .261, .054, 'water')
        for k in range(8):
            x = .381 + .035 * k
            fall = (.019 * math.sin(k * 5 + phase * TAU))
            m.rod((x, 1.101, .934), (x, 1.267 + fall, LEVEL - .017), .025, .017,
                  'foam' if (k + f) % 4 == 0 else 'water', 5)
            m.ball(x, 1.269, LEVEL + .014, .04 + fall, 'foam', .42, 6)
        for k in range(3):
            y = .253 + .259 * ((k + phase * 2) % 3)
            m.rod((.424 + k * .068, y, 1.081 - (y - .17) * .126),
                  (.432 + k * .068, y + .132, 1.066 - (y - .17) * .126), .012, .008, 'foam', 5)
            m.rod((.394 + k * .039, .035 + .022 * math.sin(phase * TAU + k), 1.068+lift),
                  (.42 + k * .039, .349, 1.036), .024, .022, 'water', 6)
    for k in range(9):
        a = k * .697
        m.dome(.1 + .591 * math.cos(a), cy + .49 * math.sin(a), .004,
               .069 if wet else .035, 'foam' if wet and k % 2 else 'water', .18, 7)


MODELS['treadpump'] = (pump, 2, range(1, 10), 1)

# The rows of a field keep one direction in the picture, also when the map turns.
ONE_SIDE = {'plot' + name for name in CROPS}

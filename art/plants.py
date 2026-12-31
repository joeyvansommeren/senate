# Trees with their ages and seasons, groups of trees, rocks, small plants, reeds and gardens.
# In most models f is the season or the frame and v the variant; the comment beside each model says which.
import math
from kit import S
from woodland import bough, brackets, endgrain, litter, roots, spray, spur, stool

S.update({
 # Oak leaves that turn, and the leaves of fruit trees
 'rustA': ('#bd7f45', '#a26638', 14, ''), 'rustB': ('#965a36', '#7c492d', 14, ''), 'rustL': ('#d6a75a', '#bd8b48', 14, ''), 'goldL': ('#dcb962', '#c49d4e', 14, ''),
 'appleA': ('#728c48', '#587238', 14, ''), 'appleB': ('#587238', '#435b2e', 14, ''), 'appleL': ('#96a85c', '#7c9048', 14, ''),
 'petal': ('#e9c9c4', '#d8aaa8', 14, ''), 'petalW': ('#f3e6dc', '#e6cfc4', 14, ''), 'petalD': ('#b98a86', '#9c706c', 14, ''), 'fruitR': ('#b0503c', '#963f31', 9, ''), 'fruitY': ('#cfa94c', '#b98d3a', 9, ''),
 'barkL': ('#93775a', '#755b43', 12, ''), 'barkG': ('#7f7663', '#60584a', 12, ''), 'logmoss': ('#6d7a40', '#556332', 12, ''),
 # Undergrowth
 'brushA': ('#4f6637', '#3c502b', 14, ''), 'brushB': ('#3b4f2c', '#2d3f24', 14, ''), 'brushL': ('#6d8246', '#56693a', 14, ''), 'berry': ('#8f3a34', '#742d2a', 9, ''),
 'fern': ('#7a9048', '#617838', 12, ''), 'fernL': ('#98a95c', '#7e9249', 12, ''), 'fernD': ('#8c6a3f', '#704f30', 12, ''),
 'hayA': ('#b9a062', '#9c834b', 12, ''), 'hayL': ('#d6c288', '#bda76c', 12, ''), 'bladeA': ('#66813f', '#4f6833', 12, ''), 'bladeL': ('#91a658', '#768d47', 12, ''),
 'broom': ('#d8b548', '#bf9938', 9, ''), 'poppy': ('#c0523f', '#a54234', 9, ''), 'lilac': ('#8f86ac', '#766d93', 9, ''), 'thistle': ('#a487a0', '#876b84', 9, ''),
 # Rock in layers
 'sandA': ('#a59a82', '#857b66', 7, ''), 'sandB': ('#968b74', '#786e5a', 7, ''), 'sandL': ('#aca288', '#91876e', 9, ''), 'sandD': ('#6d6350', '#584f40', 5, ''),
 # Reeds and gardens
 'reedA': ('#8a9c55', '#6f8344', 12, ''), 'reedL': ('#b5ba76', '#9ba45f', 12, ''), 'reedB': ('#667a42', '#536636', 12, ''), 'cattail': ('#7a5236', '#5f3e2a', 9, ''), 'lily': ('#6d8d55', '#557545', 9, ''),
 'boxA': ('#5b7a3e', '#466331', 14, ''), 'boxB': ('#456232', '#354d28', 14, ''), 'boxL': ('#7f9a52', '#688244', 14, ''), 'potclay': ('#b9714f', '#9c5b3e', 9, ''),
})
OAK = {1: ('leafB', 'leafA', 'leafC'), 2: ('rustB', 'rustA', 'rustL')}
PINE, OLIVE, BRUSH, BOX, LEAF = ('pineB', 'pineA', 'pineL'), ('oliveB', 'oliveA', 'oliveL'), ('brushB', 'brushA', 'brushL'), ('boxB', 'boxA', 'boxL'), ('leafB', 'leafA', 'leafC')
TAU = 2 * math.pi


# ---------- parts ----------
def branches(m, a, way, long, r, deep, mat='bark', up=.25):
    """A bare branch that splits again and again."""
    b = [a[i] + way[i] * long for i in range(3)]; m.rod(a, b, r, r * .62, mat, 6 if r > .015 else 4)
    if not deep: return
    for _ in range(3 if deep > 2 else 2):
        w = [way[k] + m.r.uniform(-.75, .75) for k in range(3)]; w[2] += up; n = math.hypot(*w); branches(m, b, [q / n for q in w], long * m.r.uniform(.62, .82), max(.0075, r * .62), deep - 1, mat, up)

def bush(m, x, y, r, mats=BRUSH, flat=.8): m.leaves(x, y, r * .6, r, mats, flat, int(520 * r), .038)

def crown(m, x, y, z, r, mats, flat=.8, size=.05):
    """A crown of some smaller balls, so that light and shade fall in it."""
    m.leaves(x, y, z, r * .8, mats, flat, int(560 * r), size); n = 5
    for i in range(n):
        a = i * TAU / n + m.r.uniform(-.4, .4); q = r * m.r.uniform(.45, .62); m.leaves(x + q * math.cos(a), y + q * math.sin(a), z - r * m.r.uniform(-.05, .28), r * m.r.uniform(.42, .56), mats, flat, int(300 * r), size)

def trunk(m, x, y, h, r, lean=(0, 0), mat='bark'):
    m.rod((x, y, 0), (x + lean[0], y + lean[1], h), r, r * .7, mat, 8)
    for i in range(4): a = i * 1.57 + m.r.uniform(-.3, .3); m.rod((x + math.cos(a) * r * 1.9, y + math.sin(a) * r * 1.9, 0), (x, y, r * 2.2), r * .5, r * .5, mat, 5)

def bare_oak(m, x, y, k, deep=3):
    trunk(m, x, y, .3 * k, .055 * k, (.02, 0), 'barkL')
    for i in range(5): a = i * TAU / 5 + m.r.uniform(-.3, .3); w = (math.cos(a) * .7, math.sin(a) * .7, m.r.uniform(.5, .95)); n = math.hypot(*w); branches(m, (x + .02, y, .27 * k), [q / n for q in w], .23 * k, .026 * k, deep, 'barkL', .12)

def blades(m, x, y, h, n, mats, wide=.03, w=.011, lean=0.):
    for _ in range(n): a = m.r.uniform(0, TAU); q = m.r.uniform(0, 1) * wide; g = h * m.r.uniform(.7, 1.15); m.rod((x + q * math.cos(a), y + q * math.sin(a), 0), (x + q * 2.4 * math.cos(a) + lean * g, y + q * 2.4 * math.sin(a) + lean * g, g), w, w * .3, m.r.choice(mats), 4)

def layered(m, x, y, r, h, k=2, turn=0.):
    """Split across the bedding. A high broken edge slopes down to a toe."""
    # The upper and lower fractures meet at unequal heights. Split
    # alternate faces across the other diagonal instead of stacking slabs.
    n = 7
    base, shoulder, cap = [], [], []
    for i in range(n):
        angle = turn + i*TAU/n
        c, s = math.cos(angle), math.sin(angle)
        breadth = r*m.r.uniform(.84,1.15)
        u, v = c*breadth, s*breadth*.86
        base.append((x+u, y+v, .001))
        high = (.31,.7,.42,.59,.24,.64,.41)[(i+k)%n]
        q = m.r.uniform(.69,1.04)
        shoulder.append((x+u*q+.16*r, y+v*q, h*high))
        pitch = .837 + .205*s - .084*c
        cut = (.69,.44,.74,.57,.31,.52,.71)[i]
        cap.append((x+u*cut+.24*r, y+v*cut-.04*r, h*pitch))
    peak = (x+.18*r, y+.093*r, h*.992)
    for i in range(n):
        j = (i+1)%n
        a, b, c, d = base[i], base[j], shoulder[j], shoulder[i]
        e, f = cap[i], cap[j]
        shade = 'sandD' if (i+k)%5 == 0 else 'sandB'
        m.add([a,b,c,d], [(0,1,2),(0,2,3)], shade)
        m.add([d,c,f,e], [(0,1,3),(1,2,3)], 'sandA' if i%3 else 'sandB')
        m.add([e,f,peak], [(0,1,2)], 'sandL' if i not in (2,5) else 'sandA')


# ---------- trees on one tile ----------
def oak(m, f, v, ground=True):
    m.r.seed(v + 21)
    # A high straight leader and a low, wind-bent fork. The boughs keep
    # their places through all three seasons, including the bare silhouette.
    if v:
        knee, fork = (.072, .02, .147), (-.098, -.032, .309)
        limbs = ((-.312, -.018, .849, .257), (.412, .137, .674, .203),
                 (-.513, -.123, .49, .19), (.086, -.379, .565, .164),
                 (-.084, .394, .631, .192), (.034, .084, .81, .173))
        waist = .084
    else:
        knee, fork = (.018, -.038, .304), (.106, .016, .515)
        limbs = ((.167, .118, 1.214, .252), (.406, .104, .795, .188),
                 (-.377, -.179, .694, .201), (.275, -.187, .925, .171),
                 (-.068, .369, 1.027, .196), (-.164, -.149, 1.116, .183))
        waist = .064
    m.rod((0, 0, 0), knee, waist, waist*.84, 'barkL', 9)
    m.rod(knee, fork, waist*.88, .044, 'barkL', 9)
    m.rod((-.028, -.034, .024), (knee[0], knee[1]-.047, knee[2]), .02, .008, 'barkG', 5)
    spur(m, *knee, -1.1+v*4, .045)
    for i, (x, y, z, r) in enumerate(limbs):
        leaves = ('rustA', 'rustL', 'goldL') if f == 2 and i%3 == 1 else OAK.get(f)
        bough(m, knee if i == 2 else fork, (x, y, z), r, leaves, 34+v*56+i*8,
              .67 if v else .84, width=.042 if i < 3 else .029)
    if ground:
        roots(m, 0, 0, .062, 7+v, f != 1)
        if v:
            # One old oak stands in damp shade, the other at a sunny clearing.
            brackets(m, 0, 0, .061, -1.02)
            spray(m, .117, -.126, .002, .114, ('fern', 'fernL', 'brushA'), .16)
        else:
            stool(m, .02, -.03, 7, f != 1)
            for x, y in ((.21, -.11), (.203, -.153), (-.102, .183)):
                m.ball(x, y, .023, .023, 'fernD', 1.21, 6)
                m.dome(x, y, .032, .022, 'barkG', .76, 6)


def stone_pine(m, x, y, h, lean, reach, seed):
    # A slope makes the trunk bend before the first whorl. Short trees
    # spread into a low umbrella. Overtopping pines keep a narrow crown.
    low = h < 1.23
    bend = (x+lean*.24, y-.035, h*(.23 if low else .35))
    fork = (x+lean, y+.02, h*(.45 if low else .64))
    m.rod((x, y, 0), bend, .069 if low else .055, .048, 'barkL', 8)
    m.rod(bend, fork, .05, .033, 'barkL', 8)
    spur(m, *bend, seed, .036)
    for i in range(5):
        a = seed + i*TAU/5
        q = reach * (.85 if low else .676) * (.79 if i == 3 else 1)
        tip = (fork[0]+q*math.cos(a), y+q*math.sin(a),
               h-.068+(.051 if low else .146)*math.sin(a*2))
        bough(m, fork, tip, reach*.428, PINE, 17*i+seed, .37 if low else .53, width=.03)
        if i in (0, 3):
            X,Y,Z = tip
            m.rod(tip, (X,Y,Z-.091), .009, .004, 'bark', 5)
            m.ball(X,Y,Z-.088, .031, 'bark', 1.46, 7)
            m.dome(X,Y,Z-.088, .034, 'fernD', .69, 7)
    bough(m, fork, (x+lean, y, h+.078), reach*.562, PINE, seed+8, .39)
    roots(m, x, y, .045, seed)
    litter(m, x, y, .265, seed, ('barkL', 'fernD', 'barkG'), count=15)
    if not seed%2:
        brackets(m, x, y, .048, -.76)


def pine(m, f, v):
    m.r.seed(v + 5)
    stone_pine(m, 0, 0, (1.47, 1.02)[v], (.183, -.219)[v], (.477,.544)[v], v+5)


def spire(m, x, y, h, r):
    m.cypress(x, y, h, r)
    for i in range(13):
        a = i * 2.4
        q = r * min(.86, 1.3-i*.072)
        X, Y, Z = x+q*math.cos(a), y+q*math.sin(a), h*(.13+i*.058)
        m.rod((X, Y, Z), (X+.024*math.cos(a), Y+.024*math.sin(a), Z+h*.155),
              .035, .003, 'cypressL' if i%3 == 1 else 'cypress', 5)
    # Small side leaders break the outline above the low skirt.
    for i in range(4):
        a = i*2.4+h
        c, s = math.cos(a), math.sin(a)
        z = h*(.19+i*.142)
        q = r*(1.12-.09*i)
        m.rod((x+c*q*.5, y+s*q*.5, z), (x+c*q, y+s*q, z+h*.155),
              .042, .006, 'cypressL' if i%2 else 'cypress', 6)
        m.ball(x+c*q*.93, y+s*q*.93, z+.078, .019, 'barkG', 1.12, 6)
    litter(m, x, y, .21, int(h*41), ('brushB', 'brushA', 'bark'), count=8)


def cypress(m, f, v):
    m.r.seed(v + 9)
    spire(m, 0, 0, (1.59, 1.055)[v], (.126, .187)[v])


def twisted(m, x, y, sign, seed, k=1):
    fork = (x+(.122 if sign > 0 else -.072), y, .215 if sign > 0 else .307)
    m.rod((x, y, 0), fork, .071, .044, 'barkG', 7)
    m.rod((x+.056, y-.035, .03), (x-.028, y-.014, .15), .032, .022, 'barkL', 6)
    m.rod((x-.028, y-.014, .15), fork, .023, .017, 'bark', 5)
    for i, (u, v, z, r) in enumerate(((.249, .075, .48, .153), (-.226, -.04, .51, .16),
                                      (.014, .158, .718, .163), (.04, -.194, .605, .128))):
        tip = (fork[0]+u*sign*k*(1.31 if sign > 0 else 1), y+v*k, z*(.91 if sign > 0 else 1.27))
        bough(m, fork, tip, r*k*1.14, OLIVE, seed+i*2, .75, 'barkG')
    if k < 1:
        # In a thicket the upper shoots reach the sun above the neighbouring bushes.
        bough(m, fork, (x+.023, y-.018, .684), .166, OLIVE, seed+19, .73, 'barkG')
    roots(m, x, y, .052, seed)
    # Suckers rise from the twisted foot.
    spray(m, x-.075*sign, y-.054, .007, .156, OLIVE, seed, 8)
    for j in range(3):
        a = j*2.4+seed
        X, Y = x+.169*math.cos(a), y+.179*math.sin(a)
        m.ball(X, Y, .023, .022, 'oliveB', 1.28, 6)


def olive(m, f, v):
    m.r.seed(v + 13)
    twisted(m, 0, 0, 1-2*v, v+13)


def fruit(m, f, v):
    m.r.seed(v + 27)
    fork = (.02, 0, .22)
    m.rod((0, 0, 0), fork, .044, .029, 'barkG', 7)
    blossom = ('petalD', 'petal', 'petalW', ('petal', 'petalW')[v])
    leaves = {1: blossom, 2: ('appleB', 'appleA', 'appleL'), 3: ('appleB', 'appleA', 'appleL')}
    for i, (x, y, z, r) in enumerate(((0, 0, .688, .173), (.221, .059, .469, .128),
                                     (-.228, -.02, .47, .137), (.03, -.19, .422, .113), (0, .212, .508, .115))):
        bough(m, fork, (x, y, z), r, leaves.get(f), i*6+19+v, .81, 'barkG', .019,
              blossom=f == 1, fruit=('fruitY', 'fruitR')[v] if f == 3 else None)
    roots(m, 0, 0, .038, v+5, f == 4)
    if f == 1:
        litter(m, 0, 0, .33, v+94, blossom, count=16)
    elif f == 3:
        for i in range(3):
            a = 1.34*i - 1.22 + 2.4*v
            X, Y = .24*math.cos(a), .21*math.sin(a)
            m.ball(X, Y, .032, .034, ('fruitY', 'fruitR')[v], .87, 7)
            m.rod((X, Y, .052), (X+.018, Y, .079), .007, .004, 'oliveA', 4)


# ---------- the ages of a tree: v 0 = oak, 1 = pine ----------
def stump(m, f, v): # f: 1 only the stump, 2 the tree has just fallen
    m.r.seed(v + 51); r = (.12, .095)[v]; mat = ('bark', 'barkL')[v]; m.cyl(-.08, .06, 0, .13, r * 1.12, r, mat, 10); m.cyl(-.08, .06, .13, .137, r * .93, None, 'cut', 10); m.cyl(-.08, .06, .137, .139, r * .5, None, 'woodL', 9)
    for i in range(5): a = i * TAU / 5 + .3; m.rod((-.08 + math.cos(a) * r * 1.9, .06 + math.sin(a) * r * 1.9, 0), (-.08, .06, r), r * .33, r * .4, mat, 5)
    for _ in range(9): x, y = m.r.uniform(-.34, .3), m.r.uniform(-.3, .32); m.box(x, y, 0, x + .04, y + .018, .012, 'cut')
    endgrain(m, -.08, .06, .139, r)
    if f == 1:
        brackets(m, -.08, .06, r, -.81 if v else -1.9)
    else:
        for j in range(4):
            a = .44+j*.67
            p = (-.08+r*math.cos(a), .06+r*math.sin(a), .116)
            m.rod(p, (p[0]+.021, p[1]-.02, .15+.016*(j%3)), .015, .003, 'cut', 4)
    spray(m, -.21, .21, 0, .115, ('bladeL', 'bladeA'))
    if f == 1: bush(m, .16, .2, .08); blades(m, -.27, -.08, .12, 8, ('bladeA', 'bladeL')); blades(m, .1, -.14, .1, 7, ('bladeA', 'bladeL')); return
    m.rod((-.3, -.38, .065), (.26, .06, .06), .062, .042, mat, 8); m.rod((-.302, -.382, .065), (-.312, -.39, .065), .058, None, 'cut', 8)
    for x, y in ((.28, .18), (.4, .06), (.36, .24)): m.leaves(x, y, .11, .14, (OAK[1], PINE)[v], .7, 70, .042)

def shoot(m, f, v): # f: 1 green, 2 without leaves
    m.r.seed(v + 57); m.rod((.13, .1, 0), (.13, .1, .05), .07, .06, 'barkG', 8); m.cyl(.13, .1, .05, .055, .055, None, 'woodL', 8)
    endgrain(m, .13, .1, .055, .054)
    litter(m, 0, 0, .25, 4)
    if v: m.rod((-.04, -.04, 0), (-.04, -.04, .3), .012, .006, 'bark', 5); [m.leaves(-.04, -.04, .12 + i * .075, .085 - i * .02, PINE, .7, 34, .03) for i in range(4)]
    else:
        for x, y, h in ((-.05, -.04, .3), (.02, .04, .2), (-.12, .05, .22)):
            m.rod((x, y, 0), (x + .02, y, h), .011, .006, 'bark', 5)
            if f == 1: m.leaves(x + .02, y, h, .065, OAK[1], .9, 26, .032)
            else: branches(m, (x + .01, y, h * .6), (.5, .2, .84), .09, .007, 1); branches(m, (x + .01, y, h * .5), (-.5, -.3, .8), .08, .007, 1)
    blades(m, -.2, -.16, .11, 9, ('bladeA', 'bladeL')); blades(m, .22, -.08, .1, 8, ('bladeA', 'hayA'))

def youngoak(m, f, v):
    m.r.seed(61)
    m.rod((0, 0, 0), (.01, 0, .31), .031, .022, 'barkL', 6)
    leaves = {1: ('leafB', 'leafC', 'leafC'), 2: ('rustA', 'rustL', 'goldL')}
    # Keep the first forks at least a pixel wide when the leaves fall.
    for i, tip in enumerate(((.01, 0, .59), (.12, .03, .43), (-.12, -.02, .45), (.01, -.1, .44))):
        bough(m, (.01, 0, .29), tip, .17 if i == 0 else .13, leaves.get(f), 4*i, .95, width=.021)
    roots(m, 0, 0, .031, 18, f != 1)
    if f != 1:
        litter(m, 0, 0, .21, 6, ('rustB', 'fernD') if f == 2 else ('soilD', 'logmoss'), count=7)


def youngpine(m, f, v):
    m.r.seed(63)
    m.rod((0, 0, 0), (0, 0, .58), .03, .014, 'barkL', 6)
    for i in range(5):
        tip = (.126*math.cos(i*2.4), .126*math.sin(i*2.4), .4+i*.052)
        bough(m, (0, 0, tip[2]-.115), tip, .12, PINE, 8+i, .74, width=.012)
    m.leaves(.02, -.03, .68, .11, PINE, .84, 76, .033)
    roots(m, 0, 0, .033, 8)


# ---------- groups of trees on 2 x 2 tiles: crowns that grew together, over dark bushes ----------
def under(m, seed, n=11, reach=.86):
    m.r.seed(seed)
    # One side of the clearing has a fallen limb. On the other the brambles
    # have already rooted in the opening. Neither changes the tree seeds.
    if seed%2:
        m.rod((-.43, -.68, .052), (.085, -.58, .048), .05, .033, 'barkG', 7)
        m.rod((.085, -.58, .048), (.094, -.576, .047), .031, None, 'woodL', 7)
        brackets(m, -.22, -.64, .04, -1.4)
    else:
        stool(m, -.14, -.63, seed, False)
        spray(m, -.065, -.62, 0, .175, BRUSH, seed, 11)
    for i in range(n): a = i * TAU / n + m.r.uniform(-.2, .2); q = reach * m.r.uniform(.72, 1); bush(m, q * math.cos(a), q * math.sin(a), m.r.uniform(.09, .16))

# Outer boughs cross the plot line, but the visible roots stay on the plot.
# Each tree has its own reach, lean and first fork, also under winter light.
GROVES = (
    ((-.52, .43, 1.31, .49, -.117, .48), (.49, .38, .92, .57, .146, .31),
     (-.56, -.41, .83, .535, -.129, .27), (.46, -.55, 1.17, .51, .12, .45),
     (-.08, .04, 1.455, .42, .038, .52)),
    ((.39, .53, 1.394, .532, .129, .51), (-.522, .253, 1.19, .536, -.167, .41),
     (.56, -.38, .744, .522, .107, .26), (-.23, -.538, 1.016, .612, -.095, .34)),
)

def grove(m, f, v):
    under(m, v + 71)
    m.r.seed(v + 73)
    for i, (x,y,z,r,lean,height) in enumerate(GROVES[v]):
        seed = 21+i+v*17
        fork = (x+lean, y+.067*math.sin(seed), z*height)
        bend = (x+lean*.36, y-.034, z*height*.42)
        trunk = .055 if height > .43 else .081
        m.rod((x, y, 0), bend, trunk, trunk*.83, 'bark', 8)
        m.rod(bend, fork, trunk*.88, .04, 'barkL', 8)
        roots(m, x, y, trunk*.895, seed, f != 1)
        leaves = ('rustA', 'rustL', 'goldL') if f == 2 and i == 1 else OAK.get(f)
        for j in range(5):
            a = seed*1.31+j*TAU/4
            q = r*(.77 if j else .107)
            tip = (fork[0]+q*math.cos(a), fork[1]+q*math.sin(a),
                   z*(1.07 if not j else .816+.129*math.sin(a)))
            bough(m, bend if j == 2 and i%2 else fork, tip, r*(.51 if not j else .416),
                  leaves, seed+17*j, .58+height*.48, width=.035)


def pinegrove(m, f, v):
    under(m, v + 81, 9)
    m.r.seed(v + 83)
    for i, (x,y,z,r,lean,_) in enumerate(GROVES[v]):
        stone_pine(m, x, y, z*1.11+.088, lean*1.28, r, 12+i+19*v)


def macchia(m, f, v): # olives and cypresses among bushes
    under(m, v + 91, 13, .8); m.r.seed(v + 93)
    for x, y, r in (((-.45, .3, .27), (.1, -.42, .29), (.5, -.12, .25), (-.2, -.1, .24)), ((.42, .3, .28), (-.42, -.34, .28), (.1, -.06, .25)))[v]:
        twisted(m, x, y, 1 if x > 0 else -1, int(r*100), r/.326)
    for x, y, h in (((.36, .4, 1.4), (.6, .28, 1.05)), ((-.3, .42, 1.5), (-.52, .22, 1.1), (.5, -.34, .95)))[v]: spire(m, x, y, h, .125)


# ---------- rock ----------
def rock(m, f, v):
    m.r.seed(v + 31)
    for x, y, r, h, k in (((-.04, .1, .3, .42, 3), (.25, -.08, .2, .24, 2), (-.2, -.22, .14, .08, 1), (.08, -.3, .08, .05, 1)), ((-.14, .04, .25, .24, 2), (.15, .1, .25, .36, 3), (.12, -.2, .15, .09, 1)), ((.06, .12, .26, .5, 3), (-.18, .02, .22, .28, 2), (.14, -.2, .18, .1, 1), (-.14, -.26, .09, .05, 1)))[v]: layered(m, x, y, r, h, k, v*.7+x)
    for i, (x, y) in enumerate(((.28, -.24), (-.33, -.17), (-.25, .31), (.34, -.19), (-.32, -.27))):
        q = .038 + i*.006
        m.prism([(x-q, y), (x, y-q*.7), (x+q, y+.018), (x, y+q*.5)], 0, q*.46, ('sandA', 'sandB')[i%2])
    # Grit and flaked-off plates washed out of the lowest seam.
    for j, (x, y) in enumerate(((.14, -.32), (.18, -.35), (.27, -.29), (-.31, .15))):
        q = .085 - .013*j
        m.prism([(x-q, y-.024), (x+.02, y-.043), (x+q, y+.005), (x, y+.026)],
                .003, .021+j*.006, 'sandA' if j%2 else 'sandL')
    if v == 1:
        stool(m, -.16, -.26, 4, False)
    else:
        for i in range(3):
            X, Y = .207+.037*i, -.242-.036*(i%2)
            m.rod((X, Y, 0), (X-.011, Y, .08+.029*i), .011, .006, 'fern', 4)
            m.ball(X-.011, Y, .08+.029*i, .024, 'hayL' if v else 'flowerW', .72, 6)
    spray(m, -.31, .06, 0, .13, ('fern', 'fernL', 'reedB'))
    spray(m, -.24, -.26, 0, .083, ('hayL', 'hayA'))
    bush(m, -.34, .16, .08); blades(m, .1, -.36, .12, 9, ('hayA', 'hayL', 'bladeA')); blades(m, .4, .04, .1, 7, ('hayA', 'bladeA'))


# ---------- small plants ----------
def deco(m, f, v): # 0 grass, 1 flowers, 2 blades, 3 bush, 4 pebbles
    m.r.seed(v + 41); G = ('bladeA', 'bladeL', 'oliveA')
    if v < 3:
        for i in range((5, 7, 4)[v]):
            x, y = m.r.uniform(-.3, .3), m.r.uniform(-.3, .3); blades(m, x, y, .12, 7, G, .02)
            if v == 1: [m.ball(x + m.r.uniform(-.05, .05), y + m.r.uniform(-.05, .05), .1, .017, m.r.choice(('flower', 'flowerW', 'yellow')), 1, 5) for _ in range(3)]
    elif v == 3: bush(m, -.1, .05, .13, LEAF); bush(m, .12, -.08, .09, OLIVE)
    else:
        for i in range(4): layered(m, m.r.uniform(-.25, .25), m.r.uniform(-.2, .2), m.r.uniform(.04, .08), m.r.uniform(.02, .05), 1, i)
    if v < 3:
        for i in range(3):
            spray(m, .14*math.cos(i*2.7), .13*math.sin(i*2.7), 0, .14-i*.022, G, i)
    elif v == 3:
        litter(m, 0, 0, .3, v)
    else:
        spray(m, .06, -.06, 0, .1, ('hayA', 'bladeA'))


def fernleaf(m, x, y, h, mats):
    for i in range(8):
        a = i * TAU / 8 + m.r.uniform(-.2, .2); c, s = math.cos(a), math.sin(a); mat = m.r.choice(mats)
        for t in range(6): q = t / 6; X, Y, Z = x + c * h * q * 1.25, y + s * h * q * 1.25, h * math.sin(q * 2.2) * .85 + .01; w = .035 * (1 - q) + .008; m.add([(X - s * w, Y + c * w, Z), (X + c * h * .2, Y + s * h * .2, Z + .01), (X + s * w, Y - c * w, Z), (X - c * .01, Y - s * .01, Z + .012)], [(0, 3, 2, 1), (0, 1, 2, 3)], mat)
def plant(m, f, v): # 0 long grass, 1 fern, 2 brown fern, 3 brambles, 4 straw, 5 thistle, 6 broom in flower, 7 broom, 8 poppies, 9 lavender, 10 log, 11 stones
    m.r.seed(v + 141); U = m.r.uniform
    if v == 0: [blades(m, U(-.2, .2), U(-.18, .18), U(.12, .2), 13, ('bladeA', 'bladeL', 'reedL'), .04, .013) for _ in range(6)]
    if v in (1, 2): [fernleaf(m, x, y, h, (('fern', 'fernL'), ('fernD', 'hayA'))[v - 1]) for x, y, h in ((-.12, .06, .2), (.14, -.04, .17), (0, -.18, .13))]
    if v == 3:
        for x, y, r in ((-.14, .06, .15), (.1, .1, .12), (.08, -.1, .13)): bush(m, x, y, r)
        for _ in range(10): a, q = U(0, TAU), U(.06, .2); m.ball(q * math.cos(a), q * math.sin(a), U(.09, .17), .015, 'berry', 1, 5)
    if v == 4: [blades(m, U(-.22, .22), U(-.18, .18), U(.12, .2), 11, ('hayA', 'hayL', 'hayL'), .03) for _ in range(7)]
    if v == 5:
        for x, y, h in ((-.12, .04, .24), (.04, -.06, .3), (.14, .08, .2)): blades(m, x, y, .11, 9, ('oliveA', 'oliveL'), .035); m.rod((x, y, 0), (x + .02, y, h), .01, .007, 'oliveA', 4); m.ball(x + .02, y, h, .026, 'thistle', 1, 7); m.rod((x + .01, y, h * .6), (x + .08, y - .03, h * .85), .007, .005, 'oliveA', 4); m.ball(x + .08, y - .03, h * .87, .02, 'thistle', 1, 6)
    if v in (6, 7):
        for x, y, r in ((-.1, .05, .15), (.11, -.03, .13)):
            m.leaves(x, y, r * .7, r, ('oliveB', 'oliveA', 'brushL'), .9, 80, .03)
            if v == 6:
                for _ in range(46): a, b = U(0, TAU), U(-.1, 1.4); m.ball(x + r * 1.02 * math.cos(a) * math.cos(b), y + r * 1.02 * math.sin(a) * math.cos(b), r * .7 + r * math.sin(b) * .92, .017, 'broom', 1, 5)
    if v == 8:
        for _ in range(9): x, y, h = U(-.26, .26), U(-.22, .22), U(.1, .16); blades(m, x, y, h * .8, 5, ('bladeA', 'bladeL'), .02); m.rod((x, y, 0), (x, y, h), .006, None, 'bladeA', 4); m.ball(x, y, h, .024, 'poppy', .7, 7)
    if v == 9:
        for x, y in ((-.12, .05), (.12, -.05)): blades(m, x, y, .2, 16, ('oliveA', 'oliveL'), .04); [m.rod((x + U(-.07, .07), y + U(-.07, .07), .16), (x + U(-.09, .09), y + U(-.09, .09), .26), .011, .008, 'lilac', 4) for _ in range(12)]
    if v == 10: m.rod((-.26, -.1, .05), (.22, .14, .05), .055, .045, 'barkG', 8); m.rod((.222, .141, .05), (.228, .144, .05), .042, None, 'cut', 8); [m.box(x - .03, y - .025, .09, x + .03, y + .025, .104, 'logmoss') for x, y in ((-.1, -.02), (.02, .04), (-.18, -.06))]; blades(m, -.05, -.16, .12, 9, ('bladeA', 'brushA'))
    if v == 11: [layered(m, x, y, r, h, k, r * 9) for x, y, r, h, k in ((-.1, .06, .13, .1, 2), (.12, -.04, .1, .06, 1), (.0, -.17, .06, .04, 1))]; blades(m, .2, .1, .12, 8, ('hayA', 'hayL'))

    if v in (0, 4):
        for i in range(5):
            x, y = U(-.17, .17), U(-.15, .15)
            tip = (x+.043, y, U(.17, .24))
            m.rod((x, y, 0), tip, .007, .005, 'hayA' if v else 'bladeA', 4)
            m.rod(tip, (tip[0]+.043, y, tip[2]+.05), .013, .004, 'hayL', 4)
    elif v in (1, 2, 3, 6, 7):
        litter(m, 0, 0, .32, v+1, ('broom', 'fernD') if v == 6 else ('fernD', 'logmoss'))
        for i in range(3):
            spray(m, .19*math.cos(i*2), .21*math.sin(i*2), 0, .115, ('hayA', 'fernD') if v == 2 else BRUSH, i)
    elif v in (5, 8, 9):
        # The thistle has silver basal leaves, even below the flower heads.
        basal = {5: ('oliveL', 'reedL', 'oliveA'), 8: LEAF, 9: OLIVE}[v]
        for i in range(4):
            x, y = .17*math.cos(i*2), .13*math.sin(i*2)
            spray(m, x, y, 0, .093, basal, i)
            m.rod((x, y, .03), (x-.04, y, .146), .008, .004, 'bladeA', 4)
            m.ball(x-.04, y, .155, .014, {5:'thistle', 8:'poppy', 9:'lilac'}[v], 1.45, 5)
    elif v == 10:
        spur(m, .105, .083, .066, -.5, .033)
        litter(m, 0, 0, .28, 17)
    else:
        spray(m, -.15, -.12, 0, .095, ('bladeA', 'hayA'))


def reeds(m, f, v): # f: two frames, the wind comes from the left; v: 0 high reeds, 1 bulrushes, 2 low rushes and lilies
    m.r.seed(v + 161); U = m.r.uniform; wind = (0., .16)[f - 1]
    for i in range((30, 24, 18)[v]):
        x, y = m.r.gauss(0, .13), m.r.gauss(0, .11); h = (U(.32, .5), U(.28, .42), U(.14, .24))[v]; b = U(-.12, .12) + wind * U(.6, 1.2); a = U(-.1, .1); mat = m.r.choice(('reedA', 'reedA', 'reedL', 'reedB')); k = (x + b * h * .3, y + a * h * .3, h * .6); m.rod((x, y, 0), k, .015, .013, 'reedB' if i % 3 == 0 else mat, 4); top = (x + b * h, y + a * h, h); m.rod(k, top, .013, .005, mat, 4)
        if i % 3 == 1:
            spray(m, x, y, .004, h*.68, ('reedL', 'reedA', 'reedB' if v == 1 else 'reedL'), i, 5, wind*h*.55)
        if v == 0 and i % 3 == 0: m.rod(top, (top[0] + .02 + wind * .1, top[1], h + .07), .016, .005, 'hayL', 5)
        if v == 1 and i % 4 == 0: m.rod((top[0], top[1], h - .03), (top[0] + b * .06, top[1], h + .06), .017, None, 'cattail', 6)
    # Old split canes lie flat beneath the new growth. The wind moves only
    # the blades and flowering tips above them.
    for j in range(3):
        x, y = -.176+.087*j, -.217+.027*j
        m.rod((x, y, .015), (x+.138, y-.044, .014), .011, .007, 'dryStemD' if v == 1 else 'hayL', 4)
        m.rod((x+.073, y-.018, .014), (x+.09, y-.027, .015), .014, None, 'cattail', 5)
    if v == 2:
        for x, y, r in ((.26, -.1, .065), (.16, -.24, .055), (-.04, -.27, .06), (.32, .06, .045)): m.cyl(x, y, 0, .008, r, None, 'lily', 9)
        for i in range(6):
            a = i*TAU/6
            m.ball(.17+.023*math.cos(a), -.24+.023*math.sin(a), .018, .017, 'flowerW', .78, 5)
        m.ball(.17, -.24, .025, .015, 'yellow', .8, 6)


# ---------- gardens on one tile ----------
def bed(m, x0, y0, x1, y1): m.box(x0, y0, 0, x1, y1, .035, 'soil'); [m.box(*q, 0, *w, .045, 'stone2') for q, w in (((x0 - .02, y0 - .02), (x1 + .02, y0)), ((x0 - .02, y1), (x1 + .02, y1 + .02)), ((x0 - .02, y0), (x0, y1)), ((x1, y0), (x1 + .02, y1)))]
def hedge(m, x0, y0, x1, y1, h=.15):
    m.box(x0, y0, 0, x1, y1, h, 'boxB'); n = int(760 * ((x1 - x0) * h + (y1 - y0) * h + (x1 - x0) * (y1 - y0)))
    for _ in range(n):
        x, y, z = m.r.uniform(x0, x1), m.r.uniform(y0, y1), m.r.uniform(.02, h); k = m.r.randrange(3)
        if k == 0: z = h
        elif k == 1: y = y0 if m.r.random() < .6 else y1
        else: x = x1 if m.r.random() < .6 else x0
        m.ball(x, y, z, .016, BOX[2] if k == 0 and m.r.random() < .6 else m.r.choice(BOX[:2]), .8, 5)
def garden(m, f, v): # 0 herbs, 1 roses, 2 box hedge, 3 pool, 4 urns
    m.r.seed(v + 181); U = m.r.uniform; m.ground(1, 'gravel' if v > 1 else 'earth', .05, .01, .04)
    for x, y in ((-.36, .34), (.36, -.34)):
        spray(m, x, y, .014, .087, ('bladeA', 'hayA', 'oliveA'))
        litter(m, x, y, .096, v+int(x*10), z=.018, count=5)
    if v == 0:
        for i in range(3):
            y = -.27 + i * .27; bed(m, -.38, y - .08, .38, y + .08)
            for j in range(7):
                x = -.32 + j * .107
                if i != 1: bush(m, x, y, .05, (OLIVE, LEAF, ('fern', 'fern', 'fernL'))[i], .9); continue
                blades(m, x, y, .12, 9, ('oliveA', 'oliveL'), .02); [m.rod((x, y, .09), (x + U(-.03, .03), y + U(-.03, .03), .15), .009, .006, 'lilac', 4) for _ in range(4)]
    if v == 1:
        for x, y in ((-.22, .2), (.2, .22), (-.2, -.2), (.22, -.18), (0, .02)):
            bush(m, x, y, .12, LEAF)
            for _ in range(9): a, b = U(0, TAU), U(0, 1.4); m.ball(x + .115 * math.cos(a) * math.cos(b), y + .115 * math.sin(a) * math.cos(b), .075 + .1 * math.sin(b), .022, m.r.choice(('flower', 'petal', 'petalW')), 1, 6)
        m.fence((-.42, .42), (.42, .42), .2, 'woodL')
    if v == 2:
        for q in ((-.4, -.4, .4, -.3), (-.4, .3, .4, .4), (-.4, -.3, -.3, .3), (.3, -.3, .4, .3)): hedge(m, *q)
        m.leaves(0, 0, .16, .13, BOX, 1.1, 120, .028); m.cyl(0, 0, 0, .05, .1, None, 'potclay', 10)
    if v == 3:
        m.box(-.34, -.34, 0, .34, .34, .07, 'trim'); m.box(-.27, -.27, .02, .27, .27, .073, 'water'); [m.box(x, y, .073, x + .1, y + .012, .075, 'foam') for x, y in ((-.18, -.1), (.02, .08), (-.06, -.2))]; [m.cyl(x, y, .073, .078, .045, None, 'lily', 8) for x, y in ((.17, -.14), (.1, -.2), (-.18, .16))]
        for x, y in ((-.41, -.41), (.41, .41), (-.41, .41), (.41, -.41)): m.jar(x, y, 0, .75, 'potclay'); m.leaves(x, y, .17, .06, OLIVE, .9, 26, .025)
    if v == 4:
        for x, y, k, mats in ((-.22, .2, 1.7, OLIVE), (.2, .22, 1.5, LEAF), (.02, -.14, 1.9, BOX)): m.turn(x, y, 0, [(.045 * k, 0), (.03 * k, .025 * k), (.075 * k, .09 * k), (.085 * k, .14 * k), (.075 * k, .15 * k)], 'potclay', 12); m.leaves(x, y, .19 * k, .075 * k, mats, .9, 50, .03); [m.ball(x + .06 * k * math.cos(a), y + .06 * k * math.sin(a), .22 * k, .02, 'flower', 1, 6) for a in (0, 1.2, 2.5, 4, 5.2)]
def bench(m, f, v): # a stone bench under a vine
    m.r.seed(191); m.ground(1, 'gravel', .05, .01, .04); m.box(-.24, .1, .1, .24, .24, .135, 'marble'); [m.box(x - .03, .12, 0, x + .03, .22, .1, 'stone') for x in (-.17, .17)]
    for x in (-.36, .36):
        for y in (-.1, .34):
            m.pole(x, y, .52, .019, 'woodD')
            m.rod((x, y, .351), (x*.57, y, .521), .017, None, 'wood', 5)
            m.cyl(x, y, .01, .083, .041, .032, 'stone2', 8)
    m.box(-.225, .116, .072, .225, .222, .1, 'stone2')
    m.box(-.248, .091, .105, .248, .249, .125, 'trim')
    for y in (-.1, .34): m.rod((-.42, y, .52), (.42, y, .52), .014, None, 'wood', 5)
    for i in range(6): x = -.36 + i * .144; m.rod((x, -.16, .535), (x, .4, .535), .009, None, 'woodL', 4)
    for _ in range(12): m.leaves(m.r.uniform(-.36, .36), m.r.uniform(-.08, .34), .56, .1, LEAF, .4, 26, .035)
    for _ in range(6): x, y = m.r.uniform(-.3, .3), m.r.uniform(-.12, .1); m.ball(x, y, .47, .026, 'wine', 1.4, 6)
    m.rod((-.36, -.1, 0), (-.34, -.08, .5), .014, .01, 'bark', 5)
    for x in (-.36, .36):
        spray(m, x, .32, .012, .126, BRUSH)
        for y in (-.1, .34):
            m.cyl(x, y, .46, .485, .021, None, 'rope', 7)
        litter(m, x, .29, .1, int(x*30), z=.015, count=7)


# name: (function, size in tiles, seasons or frames, variants)
MODELS = {
    'oak': (oak, 1, [1, 2, 3], 2), 'pine': (pine, 1, [1], 2), 'cypress': (cypress, 1, [1], 2), 'olive': (olive, 1, [1], 2), 'fruit': (fruit, 1, [1, 2, 3, 4], 2),
    'stump': (stump, 1, [1, 2], 2), 'shoot': (shoot, 1, [1, 2], 2), 'youngoak': (youngoak, 1, [1, 2, 3], 1), 'youngpine': (youngpine, 1, [1], 1),
    'grove': (grove, 2, [1, 2, 3], 2), 'pinegrove': (pinegrove, 2, [1], 2), 'macchia': (macchia, 2, [1], 2),
    'rock': (rock, 1, [1], 3), 'deco': (deco, 1, [1], 5), 'plant': (plant, 1, [1], 12), 'reeds': (reeds, 1, [1, 2], 3),
    'garden': (garden, 1, [1], 5), 'bench': (bench, 1, [1], 1),
}
ONE_SIDE = MODELS.keys() - {'bench'}

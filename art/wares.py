# The goods of the port, the shore and the smelters: iron, salt, sauce and shellfish. people.py and town.py ask for them here.
#
# Each one has its own outline and its own lightness, so that nobody takes it for a good that was there before:
# iron       flat dark bars in a bundle, crosswise when they lie, and here and there one with rust
# salt       a white cone above a basket or above an open sack
# sauce      small slim jars without handles, close together: a black sealed neck and a painted white line
# shellfish  a dark wet basket with green weed over its rim, blue mussels and pale oysters
# hides      a flat folded pile tied with a cord, brown, black and pale, with a leg that hangs out. The north only
# cheese     yellow wheels on each other, the oldest and darkest below. The north only
import math
from mathutils import Vector
from kit import Model, S
from people import FIGURE, Build, body, burden, firm, person, walk
import water # its colours: pitch and mussels
from north import wheel # and the paints of hides and cheese

S.update({
    'barA': ('#55524c', '#47443f', 7, ''), 'barB': ('#3f3c38', '#33302d', 7, ''), 'barF': ('#a3a5a3', '#8c8e8d', 9, ''), 'barR': ('#aa6040', '#904d33', 7, ''), 'barRD': ('#6e432f', '#5a3626', 7, ''),
    'oyster': ('#dad8cf', '#c6c4bc', 13, ''), 'oysterD': ('#918f8a', '#7a7770', 13, ''), 'wrackD': ('#4e6938', '#3d5530', 12, ''), 'wrackL': ('#7c9550', '#637f42', 12, ''),
    'wetReed': ('#6b4f35', '#553d2a', 12, ''), 'wetReedL': ('#8f6f4a', '#77593a', 12, ''),
    'sauceP': ('#b26353', '#994b3e', 7, ''), 'sauceC': ('#c27c5e', '#aa6e54', 7, ''), 'saltW': ('#fbf5e4', '#f1e6cb', 8, ''), 'saltS': ('#d3d1c9', '#bcb5a5', 8, ''),
})
WARES = ('iron', 'salt', 'sauce', 'shellfish', 'hides', 'cheese')


# ---------- one piece of each ----------
def bar(m, a, b, z, along, k=1, i=0, long=.082):
    """One flat bar. The face that looks up was hammered bright, unless the rain found it."""
    rusty = i % 5 == 3
    u, w = (long*k, .017*k) if along else (.017*k, long*k)
    m.box(a-u, b-w, z, a+u, b+w, z+.022*k, 'barRD' if rusty else 'barB' if i % 2 else 'barA')
    s, t = (u*.93, w*.55) if along else (w*.55, u*.93 if not along and u > w else w*.93)
    m.box(a-s, b-t, z+.022*k, a+s, b+t, z+.026*k, 'barR' if rusty else 'barF')


def irons(m, x, y, z=0, k=1, i=0, rows=3):
    """A small bundle: three bars, three across them, two on top."""
    for r in range(rows):
        n = 3 if r < 2 else 2
        for j in range(n):
            t = (j-(n-1)/2)*.047*k
            bar(m, x+(0 if r % 2 == 0 else t), y+(t if r % 2 == 0 else 0), z+r*.027*k, r % 2 == 0, k, i+j+r*2, .082 if r % 2 == 0 else .064)


def cone(m, x, y, z, r, h):
    m.turn(x, y, z, [(r, 0), (r*.74, h*.36), (r*.36, h*.78), (.003, h)], 'saltW', 11)
    for a, q, t in ((.5, .8, .2), (2.7, .6, .45), (4.3, .85, .14)):
        m.ball(x+r*q*math.cos(a), y+r*q*math.sin(a), z+h*t, r*.16, 'saltS', .7, 5)


def salt(m, x, y, z=0, k=1, i=0):
    if i % 3 == 1: # an open sack, its mouth rolled down
        m.turn(x, y, z, [(.055*k, 0), (.074*k, .03*k), (.07*k, .085*k), (.062*k, .1*k)], 'sack', 11)
        m.turn(x, y, z+.088*k, [(.066*k, 0), (.077*k, .01*k), (.066*k, .024*k)], 'cream2', 11)
        cone(m, x, y, z+.108*k, .058*k, .058*k)
    else:
        m.basket(x, y, z, 1.08*k)
        cone(m, x, y, z+.082*k, .071*k, .085*k)


def sauce_jar(m, x, y, z=0, k=1, i=0):
    m.turn(x, y, z, [(r*k, h*k) for r, h in ((.013, 0), (.03, .03), (.042, .075), (.044, .125), (.032, .16), (.0165, .18), (.0165, .2))], 'sauceC' if i % 3 == 2 else 'sauceP', 10)
    m.turn(x, y, z, [(r*k, h*k) for r, h in ((.0455, .092), (.0462, .108), (.0455, .124))], 'saltW', 10)
    m.cyl(x, y, z+.178*k, z+.216*k, .021*k, .018*k, 'wtPitch', 8)


def sauce(m, x, y, z=0, k=1, i=0): # three jars that lean on each other
    for j, (a, b) in enumerate(((-.043, -.022), (.043, -.02), (0, .046))):
        sauce_jar(m, x+a*k, y+b*k, z, .82*k, i+j)


def shellfish(m, x, y, z=0, k=1, i=0):
    m.turn(x, y, z, [(.052*k, 0), (.078*k, .075*k), (.066*k, .075*k), (.052*k, .05*k)], 'wetReed', 11)
    m.turn(x, y, z, [(.076*k, .066*k), (.084*k, .078*k), (.072*k, .084*k)], 'wetReedL', 11)
    for j in range(8):
        a, q = j*2.4+i, .017*k*j**.62
        px, py, pz = x+q*math.cos(a), y+q*math.sin(a), z+(.098-.0035*j)*k
        if j % 3 == (i % 2): # an oyster lies flat, a mussel stands on its edge
            m.ball(px, py, pz+.008*k, .026*k, 'oyster', .5, 7)
            m.ball(px+.004*k, py, pz+.02*k, .011*k, 'oysterD', .4, 6)
        else:
            c, s = math.cos(a*1.7), math.sin(a*1.7)
            m.rod((px-.022*k*c, py-.022*k*s, pz), (px+.022*k*c, py+.022*k*s, pz+.013*k), .017*k, .008*k, 'wtMussel', 6)
    for a in (.4+i, 2.6+i, 4.5+i): # weed keeps them wet
        c, s = math.cos(a), math.sin(a)
        path = [(x+q*c*k, y+q*s*k, z+h*k) for q, h in ((.05, .1), (.082, .092), (.09, .05), (.083, .016))]
        for u, v in zip(path, path[1:]):
            m.rod(u, v, .0135*k, .011*k, 'wrackL' if a < 2+i else 'wrackD', 5)


HIDES = (('nHideD', 'nHideR', 'nCowR'), ('nCowK', 'nHideD', 'nHideR'), ('nHideR', 'nHideD', 'nCowK'), ('nHideD', 'nHideR', 'nCowD'))
def hides(m, x, y, z=0, k=1, i=0):
    if i % 4 == 1: # two skins, rolled and standing
        for j, (a, b, h) in enumerate(((-.036, .012, .15), (.036, -.01, .135))):
            c = HIDES[i % 4][j]; m.cyl(x+a*k, y+b*k, z, z+h*k, .036*k, .033*k, c, 10); m.cyl(x+a*k, y+b*k, z+h*k, z+(h+.002)*k, .024*k, None, 'nHideP' if c != 'nHideP' else 'nHideR', 8); m.cyl(x+a*k, y+b*k, z+h*.45*k, z+h*.55*k, .038*k, None, 'rope', 10)
        return
    # Whole skins on each other, hair up. Their legs stick out on all sides, so nobody takes the pile for a box.
    for j, c in enumerate(HIDES[i % 4]):
        q = i*1.3+j*.5; w, d, h = (.088-.006*j)*k, (.07-.004*j)*k, z+.026*j*k; P = [(0, .5), (.16, .46), (.24, .34), (.52, .44), (.54, .3), (.36, .18), (.34, -.14), (.52, -.34), (.46, -.48), (.2, -.38), (0, -.52), (-.2, -.38), (-.46, -.48), (-.52, -.34), (-.34, -.14), (-.36, .18), (-.54, .3), (-.52, .44), (-.24, .34), (-.16, .46)]
        at = lambda a, b, n=1.: (x+(a*2*w*math.cos(q)-b*2*d*math.sin(q))*n, y+(a*2*w*math.sin(q)+b*2*d*math.cos(q))*n); m.prism([at(a, b) for a, b in P], h, h+.022*k, c); m.prism([at(a*.62, b*.72) for a, b in P[::2]], h+.022*k, h+.03*k, c)
    top = z+.026*3*k+.004*k; patch = 'nCowW' if c != 'nHideP' else 'nHideR'; i % 2 == 0 and m.ball(*at(.12, .12), top-.006*k, .026*k, patch, .32, 8); m.box(x-.0065*k, y-.07*k, z, x+.0065*k, y+.07*k, top+.003*k, 'rope')
def cheese(m, x, y, z=0, k=1, i=0):
    TONE = ('nCheeseD', 'nCheese', 'nCheeseL')
    if i % 3 == 2: # small ones in a flat basket, from this week
        m.turn(x, y, z, [(.055*k, 0), (.08*k, .035*k), (.07*k, .035*k)], 'cane', 11); [wheel(m, x+a*k, y+b*k, z+.026*k+c*k, .037*k, .034*k, 'nCurd' if j == 3 else 'nCheeseL') for j, (a, b, c) in enumerate(((-.034, -.018, 0), (.034, -.02, 0), (0, .036, 0), (0, -.002, .034)))]; return
    for j in range(3): a = i*1.9+j*2.2; wheel(m, x+.007*k*math.cos(a), y+.007*k*math.sin(a), z+.041*j*k, (.073-.005*j)*k, .039*k, TONE[j])
    m.rod((x-.03*k, y+.02*k, z+.123*k), (x+.03*k, y-.02*k, z+.123*k), .004*k, None, 'nCheeseD', 4) # the line along which one cuts it


THINGS = {'iron': irons, 'salt': salt, 'sauce': sauce, 'shellfish': shellfish, 'hides': hides, 'cheese': cheese}
def thing(m, what, x, y, z=0, k=1, i=0): THINGS[what](m, x, y, z, k, i)


# ---------- in the hands, on a cart ----------
HELD = {'iron': (.95, .02), 'salt': (.9, .03), 'sauce': (.92, .06), 'shellfish': (.95, .03), 'hides': (1.05, .03), 'cheese': (.95, .04)} # size, and how far it hangs below the hands
CART = {
    'iron': (((-.075, .2), (.075, .2), (-.075, .38), (.075, .38)), 1.02),
    'salt': (((-.08, .18), (.08, .18), (-.08, .35), (.08, .35), (-.08, .52), (.08, .52)), 1.02),
    'sauce': (((-.078, .17), (.078, .17), (-.078, .33), (.078, .33), (-.078, .49), (.078, .49)), .98),
    'shellfish': (((-.08, .18), (.08, .18), (-.08, .35), (.08, .35), (-.08, .52), (.08, .52)), 1.02),
    'hides': (((-.08, .18), (.08, .18), (-.08, .345), (.08, .345), (-.08, .51), (.08, .51)), .98), 'cheese': (((-.08, .18), (.08, .18), (-.08, .345), (.08, .345), (-.08, .51), (.08, .51)), .98),
}
def cart(m, what, half=False):
    """The bed goes from x -.16 to .16, y .1 to .6, z = .19. Iron lies low over the axle and fills only a part of it."""
    spots, k = CART[what]
    if what == 'sauce': m.box(-.155, .1, .19, .155, .6, .212, 'straw')
    if what == 'cheese': m.box(-.155, .1, .19, .155, .6, .208, 'straw')
    if what == 'shellfish': # they lie on weed, and water runs out of the cart
        for j in range(9): m.rod((-.15+.036*j, .1, .196), (-.13+.034*j, .6, .197), .013, None, 'wrackD' if j % 3 else 'wrackL', 5)
    for i, (x, y) in enumerate(spots[:(len(spots)+1)//2] if half else spots): thing(m, what, x, y, .2, k, i)


def carrier(m, p, what, **look):
    """The men are the drivers, as for all goods, so that the same man walks home with empty hands."""
    if what == 'iron': # it lies across his back. He bends deeper under it than under any other load
        P = burden(walk(p, .058), p, .66, 1.75); up = P['hip'][2]-.19
        P['nod'] = .12; P['hands'] = [(-.1, .0, .325+up), (.1, .0, .325+up)]; P['elbows'] = [(-1, -.7, -.9), (1, -.7, -.9)]
        B = body(m, P, **look); c = (B['left']+B['right'])/2+Vector((0, .075, -.002))
        def bundle(q):
            for r, n in enumerate((4, 3, 2)):
                for j in range(n): bar(q, c.x+.008*((j+r) % 2), c.y+(j-(n-1)/2)*.036, c.z-.03+r*.026, True, 1, j+r*2, .185)
            for x in (-.1, .1): q.rod((x, c.y-.078, c.z-.028), (x, c.y-.03, c.z+.054), .008, None, 'rope', 5); q.rod((x, c.y-.03, c.z+.054), (x, c.y+.03, c.z+.054), .008, None, 'rope', 5); q.rod((x, c.y+.03, c.z+.054), (x, c.y+.078, c.z-.028), .008, None, 'rope', 5)
        firm(m, c.z, bundle); return
    if what == 'salt': # a deep basket on his shoulder
        B = person(m, p, arms='bundle', load=(.4, 1.1), **look); up = walk(p, .084)['hip'][2]-.19; m.at(*B['shift']); z = .322+up
        firm(m, z, lambda q: (q.basket(.128, .02, z, 1.12), cone(q, .128, .02, z+.086, .074, .095))); m.at(); return
    if what == 'hides': # a skin over his shoulder, before and behind, with the legs at its ends
        B = person(m, p, arms='bundle', load=(.34, 1.0), **look); up = walk(p, .084)['hip'][2]-.19; m.at(*B['shift']); z = .345+up; lag = .012*math.sin(p*math.tau)
        def drape(q):
            for d, c, e in ((0, 'nHideD', .0), (.012, 'nHideR', .022)):
                path = [(-.11+e, -.17+e+lag), (-.085, -.04), (-.03, .035), (.035, .04), (.085, -.045), (.115-e, -.21+e-lag)]; V = [(.105+s*(.062-.006*(j in (0, 5))), y_+.01, z+h+d) for j, (y_, h) in enumerate(path) for s in (-1, 1)]; n = len(path)
                q.add(V+[(a+.004, b, h-.01) for a, b, h in V], [(2*j, 2*j+1, 2*j+3, 2*j+2) for j in range(n-1)]+[(2*j+2*n, 2*j+2+2*n, 2*j+3+2*n, 2*j+1+2*n) for j in range(n-1)], c)
                for j, y_ in ((0, -.0), (5, .0)): [q.rod((.105+s*.05, path[j][0]+.01, z+path[j][1]+d), (.105+s*.062, path[j][0]+.01, z+path[j][1]-.045+d), .014, .008, c, 5) for s in (-1, 1)]
        firm(m, z, drape); m.at(); return
    import people
    B = person(m, p, arms='yoke', load=(.33, 1), **look)
    def hang(q, x, y):
        if what == 'shellfish': shellfish(q, x, y, .14, 1.12, int(x > 0)); return
        if what == 'cheese': q.turn(x, y, .135, [(.06, 0), (.082, .02), (.074, .02)], 'nPlankL', 11); cheese(q, x, y, .148, .98, 0); return
        q.turn(x, y, .13, [(.05, 0), (.072, .04), (.062, .04)], 'cane', 10); sauce(q, x, y, .14, .98, int(x > 0))
    people.yoke(m.at(*B['shift']), p, hang); m.at()


# ---------- in a store and beside a house ----------
def stock(m, what, f, high, w):
    """One bay of the store. Under the roof the rows go up as steps, as for all goods. In the yard things stay low."""
    if what == 'iron': # on two beams: it would sink into the ground
        spots = ((-.21, .1), (.02, .1), (.25, .1), (-.1, .3), (.13, .3), (.32, .3)) if high else ((-.22, .16), (.02, .16), (.26, .16), (-.22, .38), (.02, .38), (.26, .38))
        rows = sorted({y for _, y in spots[:2*f]}); m.box(-w/2+.03, rows[0]-.09, 0, w/2, rows[-1]+.09, .01, 'soot')
        for x in (-.27, -.05, .18, .34): m.box(x-.022, rows[0]-.09, .01, x+.022, rows[-1]+.09, .035, 'wood')
        for i, (x, y) in enumerate(spots[:2*f]): irons(m, x, y, .035, 1.12, i, 3 if f > 1 or i else 2)
        return
    gap = {'salt': .165, 'sauce': .155, 'hides': .18}[what]; n = int(w/gap); X = [(k-(n-1)/2)*gap for k in range(n)]
    if high:
        for r in range(f):
            y, z = ((.06, 0), (.26, .12), (.02, .27))[r]
            if r:
                m.box(-w/2-.012, y-.094, z-.024, w/2+.012, y+.095, z, 'woodL')
                for x in (-w/2, w/2): m.box(x-.012, y-.072, 0, x+.012, y-.038, z-.024, 'wood')
            for k, x in enumerate(X): thing(m, what, x, y, z, .96, k+r)
        return
    m.box(-w/2, .0, 0, w/2, .08+f*.16, .02, 'sand' if what == 'sauce' else 'woodL')
    for r in range(f):
        for k, x in enumerate(X): thing(m, what, x+.02*(r % 2), .09+r*.16, .02, 1.05, k+2*r)


def heap(what):
    spots = {1: ((0, 0),), 2: ((-.095, .02), (.095, .03)), 3: ((-.15, .06), (.01, .085), (.16, .05), (-.07, -.08), (.09, -.085))}
    def draw(m, f, v):
        for i, (x, y) in enumerate(spots[f][:5 if what != 'iron' else 4]): # the heap is widest across the picture
            thing(m, what, x*.7071-y*.7071, x*.7071+y*.7071, 0, 1.12, i)
    return draw


# name: (function, size in tiles, floors or pictures, variants)
MODELS = {f'pile_{what}': (heap(what), 1, [1, 2, 3], 1) for what in WARES}
ONE_SIDE = set(MODELS)

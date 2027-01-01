# The places of work that looked like each other, drawn again. Each has an outline that no other building has, its work lies
# outside, and it is made of at least two things that one tells apart from afar. farms.py, town.py and water.py ask for them.
#
# fold       a long low house of grey stone with a wall round the yard, and white fleeces on a rail
# pighut     three round huts of mud with caps of straw, hurdles, a wallow, and hams on a rack
# forester   a high roof on forked trunks, pale planks that dry against a pole, a trunk on trestles
# yard       the highest crane of the town, a white pit of lime, poles that lean in a bundle
# landing    nets on high poles, a hut under half a boat, a rack where fish hangs in smoke
# claypit    three terraces down to grey water, a long pole with a stone at its end, blocks that dry in rows
# sauceyard  round mouths of jars in the ground, a kettle on a hearth of brick, and reed over the jars that are ready
#
# The animals of a fold and a hut are not here. They come from the page: see pens.json for their places at home.
import math
from kit import S
import building
import detail_fittings as detail
import packed
import sites

S.update({
    'fieldS': ('#a8a296', '#858074', 7, ''), 'fieldD': ('#8a8478', '#6d685e', 7, ''), 'fieldL': ('#c4beb0', '#a39d90', 7, ''), 'strawT': ('#b99f66', '#9c824d', 12, ''), 'strawD': ('#96794a', '#7c6238', 12, ''),
    'mudA': ('#a8815a', '#8b6845', 9, ''), 'mudB': ('#8f6b49', '#745537', 9, ''), 'wetMud': ('#5f4937', '#4b3929', 9, ''), 'plankP': ('#e3c48c', '#caa76c', 9, ''), 'plankQ': ('#cfa968', '#b38c4e', 9, ''),
    'netG': ('#8b9a84', '#73826d', 7, ''), 'netF': ('#c9a25c', '#ad8746', 7, ''), 'tarH': ('#4a3a30', '#372b23', 9, ''), 'tarL': ('#6a5342', '#543f31', 9, ''), 'greyC': ('#9a958c', '#7f7a71', 9, ''), 'greyW': ('#76756f', '#5f5e59', 9, ''),
    'clayT': ('#cf9268', '#b57a52', 9, ''), 'clayR': ('#a8603f', '#8b4d31', 9, ''), 'brickW': ('#b9a78e', '#9f8d75', 7, ''), 'jarM': ('#c98a63', '#ad714d', 7, ''), 'sauceD': ('#7a3324', '#5f261a', 7, ''), 'sauceL': ('#9c4a30', '#7f3a25', 7, ''),
    'brineG': ('#6f9c94', '#5b857e', 7, ''), 'brineS': ('#a9c4b8', '#93afa3', 7, ''), 'brineT': ('#a3b08a', '#8b9873', 7, ''), 'brineR': ('#c08f7c', '#a97a68', 7, ''), 'brineP': ('#d8b3a0', '#c39c89', 7, ''),
})
TAU = math.tau


def drywall(m, x0, y0, x1, y1, h=.2, w=.06, seed=0):
    """Field stones without mortar, flat ones on top."""
    l = math.hypot(x1-x0, y1-y0); n = max(2, round(l/.1)); c, s = (x1-x0)/l, (y1-y0)/l
    for k in range(rows := max(2, round(h/.06))):
        for i in range(n+(k % 2)):
            a, b = max(0, (i-.5*(k % 2))*l/n), min(l, (i+1-.5*(k % 2))*l/n-.006); q = w*(1+.12*math.sin(i*2.3+k+seed)); z, t = k*h/rows, (k+.94)*h/rows*(1+.03*math.sin(i*3.1+k))
            P = [(x0+c*u-s*v, y0+s*u+c*v) for u, v in ((a, -q), (b, -q), (b, q), (a, q))]; m.prism(P, z, t, ('fieldS', 'fieldD', 'fieldS', 'fieldL', 'fieldS')[(i*3+k*2+seed) % 5])
    for i in range(round(l/.17)): a, b = i*l/round(l/.17), (i+.93)*l/round(l/.17); P = [(x0+c*u-s*v, y0+s*u+c*v) for u, v in ((a, -w*1.25), (b, -w*1.25), (b, w*1.25), (a, w*1.25))]; m.prism(P, h, h+.026+.008*(i % 2), 'fieldL' if i % 3 else 'fieldS')


def litterA(m, x, y, rx, ry, n, seed=1):
    """Trodden straw: no plate, but strokes that lie in all directions, and the earth shows between them."""
    r = m.r.getstate(); m.r.seed(seed)
    for i in range(n):
        a, q = m.r.uniform(0, TAU), math.sqrt(m.r.random()); u, v, g, l = x+rx*q*math.cos(a), y+ry*q*math.sin(a), m.r.uniform(0, 3.1), m.r.uniform(.035, .08)
        m.rod((u-l*math.cos(g), v-l*math.sin(g), .014+.008*m.r.random()), (u+l*math.cos(g), v+l*math.sin(g), .014+.01*m.r.random()), .011, .007, ('strawT', 'strawT', 'strawD', 'straw')[i % 4], 4)
    m.r.setstate(r)


def fleece(m, x, y, z, w=.17, h=.24, along_y=True):
    """A whole fleece over a rail: thick, with ragged legs."""
    P = (lambda u, d, t: (x+d, y+u, z+t)) if along_y else (lambda u, d, t: (x+u, y+d, z+t))
    for s in (-1, 1):
        for i in range(4):
            for j in range(4):
                if j == 3 and i in (1, 2): continue
                m.ball(*P((i-1.5)*w*.3, s*(.022+.012*(j > 0)), -.02-j*h*.3), .038, 'wool' if (i+j) % 3 else 'woolD', 1, 7)


# ---------- the fold ----------
def fold(m, f, v):
    m.ground(2, 'earth', .1); litterA(m, .02, -.3, .78, .5, 260, 4); R = (-.94, .36, .94, .92); h = .36; x0, y0, x1, y1 = R
    drywall(m, x0+.05, y1-.05, x1-.05, y1-.05, h, .05, 1)
    for x in (x0+.05, x1-.05): drywall(m, x, y0+.02, x, y1-.08, h, .05, 2)
    m.box(x0+.1, y0+.02, .012, x1-.1, y1-.1, .02, 'strawD'); m.box(x0+.1, y1-.12, .02, x1-.1, y1-.1, h, 'dark') # in there it is dark and warm
    for i in range(5): x = x0+.05+i*(x1-x0-.1)/4; m.rod((x, y0+.03, 0), (x, y0+.03, h), .034, .028, 'wood', 7); m.rod((x, y0+.03, .2), (x+(.12 if i < 4 else -.12), y0+.03, h-.01), .016, None, 'woodD', 5)
    m.rod((x0, y0+.03, h), (x1, y0+.03, h), .026, None, 'wood', 6); m.thatch(*R, h, .26, 'x', 'fieldS', .1, layers=4)
    m.on(R, 'r', .18, .38, .3, .46, 0, .014, 'dark'); m.ball(x1+.01, (y0+y1)/2, .36, .075, 'hay', .8, 9); m.ladder((x1+.02, .2, 0), (x1+.03, .56, .34), .05, 5)
    for a, b in (((-.92, .26), (-.92, -.86)), ((-.86, -.92), (.14, -.92)), ((.56, -.92), (.86, -.92)), ((.92, -.86), (.92, .1))): drywall(m, *a, *b, .2, .05, round(a[0]*7))
    for x in (.16, .54): m.rod((x, -.92, 0), (x, -.92, .36), .026, .022, 'woodD', 7)
    m.at(.54, -.9, 0, 1.95) # the gate stands open
    for z in (.07, .15, .23): m.rod((0, 0, z), (.34, 0, z), .012, None, 'woodL', 5)
    for x in (.02, .18, .33): m.rod((x, 0, .03), (x, 0, .28), .013, None, 'wood', 5)
    m.rod((.02, 0, .06), (.33, 0, .25), .01, None, 'woodL', 5); m.at()
    # The shearing of May hangs over the wall, and two bales wait for the cart.
    for y in (-.84, -.3, .22): m.rod((-.84, y, 0), (-.84, y, .5), .017, .014, 'wood', 6)
    m.rod((-.84, -.9, .5), (-.84, .26, .5), .014, None, 'woodL', 6); [fleece(m, -.84, y, .5, .2, .22+.03*(i % 2)) for i, y in enumerate((-.66, -.28, .1))]
    packed.wool(m, -.62, -.76, .012, 1.15, 0); packed.wool(m, -.4, -.78, .012, 1.1, 1, True); packed.wool(m, -.6, -.76, .145, 1.05, 2)
    for y in (-.13, .07): [m.rod((x, y, 0), (x+.02, -.03, .17), .013, None, 'wood', 5) for x in (-.58, .0)]
    m.box(-.62, -.1, .13, .04, .04, .15, 'woodL'); [m.dome(x, -.03, .15, r, 'hay', .75, 10) for x, r in ((-.44, .12), (-.2, .15), (-.02, .09))]
    m.box(.6, -.6, 0, .82, -.16, .1, 'fieldL'); m.box(.64, -.56, .09, .78, -.2, .103, 'water')
    m.bush(-.95, .97, .05, ('leafB', 'oliveB', 'leafA'))


# ---------- the huts of the pigs ----------
def mudhut(m, x, y, r, h, k=0):
    """Mud on twigs, smoothed by hand, and a cap of straw with a knot."""
    m.turn(x, y, 0, [(r*1.03, 0), (r*1.05, h*.12), (r, h*.4), (r*.82, h*.68), (r*.5, h*.88), (.02, h)], 'mudA', 18)
    for i in range(7): a = i*2.4+k; t = .2+.06*(i % 4); m.ball(x+r*.96*math.cos(a), y+r*.96*math.sin(a), h*t, .035, 'mudB', .6, 6)
    for j, (q, z, mt) in enumerate(((1.02, .5, 'strawD'), (.82, .66, 'strawT'), (.58, .82, 'strawD'), (.34, .96, 'strawT'))):
        n = 20; low = [(x+r*q*1.1*math.cos(i*TAU/n), y+r*q*1.1*math.sin(i*TAU/n), h*z-.02-.03*((i*5+j) % 3)/2) for i in range(n)]; top = [(x+r*q*.45*math.cos(i*TAU/n), y+r*q*.45*math.sin(i*TAU/n), h*(z+.3)) for i in range(n)]
        for i in range(n): m.add([low[i], low[(i+1) % n], top[(i+1) % n], top[i]], [(0, 1, 2, 3)], mt)
    m.cyl(x, y, h*1.16, h*1.3, .05, .035, 'strawT', 8); m.cyl(x, y, h*1.19, h*1.23, .055, None, 'rope', 8)
    w = r*.34; f = y-r*.96; m.box(x-w, f-.06, 0, x+w, f+.12, h*.42, 'mudB'); m.box(x-w*.72, f-.068, .01, x+w*.72, f+.1, h*.34, 'dark'); m.box(x-w*1.15, f-.08, h*.4, x+w*1.15, f+.06, h*.46, 'wood')
def pighut(m, f, v):
    import farms
    m.ground(2, 'earth', .1); litterA(m, .0, .1, .8, .25, 50, 9)
    m.prism([(.34+.52*math.cos(i*TAU/18)*(1+.12*math.sin(i*1.9)), -.38+.38*math.sin(i*TAU/18)*(1+.1*math.cos(i*2.3))) for i in range(18)], .012, .017, 'mudB'); m.prism([(.38+.36*math.cos(i*TAU/15)*(1+.13*math.sin(i*2.1)), -.42+.24*math.sin(i*TAU/15)) for i in range(15)], .017, .021, 'wetMud'); m.prism([(.44+.15*math.cos(i*TAU/11), -.46+.09*math.sin(i*TAU/11)) for i in range(11)], .021, .024, 'mudwater')
    for i in range(20): a = i*2.4; q = .36+.16*((i*.37) % 1); m.ball(.36+q*1.25*math.cos(a), -.4+q*.85*math.sin(a), .016, .018+.01*(i % 3), 'wetMud' if i % 2 else 'mudB', .6, 6)
    mudhut(m, -.6, .54, .29, .4, 0); mudhut(m, .02, .58, .34, .47, 2); mudhut(m, .63, .55, .28, .38, 4)
    for a, b in (((-.92, -.88), (.92, -.88)), ((.92, -.88), (.92, .5)), ((-.92, -.88), (-.92, .5))): farms.wattle(m, a, b, .24)
    m.box(-.72, -.58, 0, -.16, -.4, .1, 'wood'); m.box(-.69, -.555, .085, -.19, -.425, .103, 'flour'); [m.ball(-.6+.13*i, -.49, .1, .03, ('leafC', 'sprout', 'hide')[i % 3], .6, 6) for i in range(4)]
    # hams in the wind, and the acorns of a whole autumn
    for y in (-.3, .16): m.rod((-.8, y, 0), (-.8, y, .6), .018, .014, 'wood', 6)
    m.rod((-.8, -.36, .58), (-.8, .22, .58), .015, None, 'woodL', 6)
    for i in range(4): y = -.24+.12*i; m.rod((-.8, y, .57), (-.8, y, .5), .006, None, 'rope', 4); m.rod((-.8, y, .5), (-.8, y, .34), .016, .047, 'ham', 8); m.ball(-.8, y, .34, .046, 'ham', .8, 8); m.ball(-.8, y, .322, .034, 'fat', .5, 7)
    m.basket(.82, .02, 0, 1.25, 'hide'); m.basket(.8, .18, 0, 1.05, 'hide'); m.logs(-.34, .92, .3, 3, 1, .03); m.bush(-.94, .95, .07, ('leafB', 'leafA', 'leafC'))


# ---------- the forester ----------
def forester(m, f, v):
    m.ground(2, 'earth', .16); R = (-.9, .06, .12, .88); x0, y0, x1, y1 = R
    for i in range(26): a, q = i*2.4, .05*math.sqrt(i); m.box(.52+q*1.5*math.cos(a)-.03, -.5+q*math.sin(a)-.012, .012, .52+q*1.5*math.cos(a)+.03, -.5+q*math.sin(a)+.012, .02+.006*(i % 3), 'plankP' if i % 3 else 'cut') # chips
    # a roof that is higher than a cart with trunks, on trees that still have their forks
    for y, h in ((y0, .74), (y1, .46)):
        for i in range(3): x = x0+.06+i*(x1-x0-.12)/2; m.rod((x, y, 0), (x, y, h-.1), .046, .036, 'bark', 8); [m.rod((x, y, h-.14), (x+s*.07, y, h+.02), .026, .02, 'bark', 6) for s in (-1, 1)]
        m.rod((x0-.08, y, h), (x1+.08, y, h), .034, None, 'bark', 7)
    m.slope((x1+.12, y1+.12, .43), (x0-.12, y1+.12, .43), (x0-.12, y0-.14, .8), (x1+.12, y0-.14, .8))
    m.box(x0+.02, y1-.06, .0, x1-.02, y1-.03, .42, 'woodD'); m.window(R, 'b', .5, .2, .12, .1, None, 'woodL') # boards against the north wind
    for k in range(4): # below it the dry planks, in layers with air between
        [m.box(x0+.08, .42+.1*j, .03+.07*k, x0+.78, .5+.1*j, .065+.07*k, 'plankQ' if (j+k) % 3 else 'plankP') for j in range(4)]; [m.box(x0+.12+.28*i, .4, .065+.07*k, x0+.16+.28*i, .84, .1+.07*k, 'wood') for i in range(3)]
    for i, x in enumerate((-.74, -.56, -.2, -.05)): m.rod((x, y0-.005, .72), (x, y0-.02, .44), .009, None, 'woodL', 5); m.box(x-.045, y0-.035, .38, x+.03, y0-.005, .46, 'iron')
    # fresh planks stand against a pole and dry
    for y in (.16, .92): m.rod((.56, y, 0), (.56, y, .74), .026, .02, 'bark', 7)
    m.rod((.56, .08, .72), (.56, 1.0, .72), .022, None, 'bark', 7)
    for i in range(7):
        y = .17+.115*i; a, b = ('plankP', 'plankQ')[i % 2], ('plankP', 'cut', 'plankQ')[i % 3]
        m.add([(.93-.02*(i % 2), y, .012), (.93-.02*(i % 2), y+.085, .012), (.575, y+.085, .8), (.575, y, .8), (.905-.02*(i % 2), y, .012), (.905-.02*(i % 2), y+.085, .012), (.55, y+.085, .8), (.55, y, .8)], [(0, 1, 2, 3), (0, 3, 7, 4), (2, 6, 7, 3)], a)
        m.add([(.2+.02*(i % 2), y+.03, .012), (.2+.02*(i % 2), y+.115, .012), (.545, y+.115, .78), (.545, y+.03, .78)], [(3, 2, 1, 0), (0, 1, 2, 3)], b)
    # trunks from today, and one that is half sawn
    for i, (y, z) in enumerate(((-.8, .065), (-.665, .065), (-.53, .065), (-.735, .18), (-.6, .18), (-.665, .295))):
        e = .05*(i % 3); m.rod((-.94+e, y, z), (-.02+e*.6, y, z), .066, .06, 'bark' if i % 4 else 'wood', 10); [m.rod((x, y, z), (x+d*.012, y, z), .053, None, 'cut', 10) for x, d in ((-.94+e, -1), (-.02+e*.6, 1))]; [m.rod((x+d*.011, y, z), (x+d*.014, y, z), .025, None, 'woodN', 8) for x, d in ((-.94+e, -1), (-.02+e*.6, 1))]
    for x in (-.96, .02): m.rod((x+.07, -.665, 0), (x+.07, -.665, .1), .01, None, 'wood', 4)
    for x in (.3, .84): [m.rod((x, -.24+s*.14, 0), (x, -.24-s*.08, .36), .024, .02, 'woodD', 6) for s in (-1, 1)]
    m.rod((.16, -.24, .34), (.97, -.24, .34), .078, .072, 'bark', 11); m.rod((.97, -.24, .34), (.982, -.24, .34), .062, None, 'cut', 11); m.box(.5, -.3, .385, .97, -.18, .418, 'cut'); m.box(.5, -.245, .38, .97, -.235, .422, 'woodD')
    m.box(.495, -.25, .12, .505, -.23, .72, 'steel'); [m.rod((.5, -.3, z), (.5, -.18, z), .014, None, 'woodL', 5) for z in (.12, .72)]
    m.bush(-.93, .95, .06); m.bush(.94, -.9, .045, ('oliveB', 'leafA', 'leafC'))


# ---------- the yard of the builders ----------
def yard(m, f, v):
    m.ground(2, 'gravel', .06); R = (-.9, .36, .16, .9); h = .42; x0, y0, x1, y1 = R
    m.box(x0, y1-.05, 0, x1, y1, h+.16, 'mud'); [m.box(x, y0+.06, 0, x+.05, y1, h, 'mud') for x in (x0, x1-.05)]; m.box(x0+.05, y0+.1, .012, x1-.05, y1-.05, .03, 'strawD')
    for i in range(4): x = x0+.03+i*(x1-x0-.06)/3; m.box(x-.03, y0, 0, x+.03, y0+.06, h, 'wood'); m.box(x-.05, y0-.02, 0, x+.05, y0+.08, .05, 'stone2')
    m.box(x0-.02, y0, h-.04, x1+.02, y0+.06, h+.02, 'woodD'); m.slope((x0-.09, y0-.1, h), (x1+.09, y0-.1, h), (x1+.09, y1+.06, h+.3), (x0-.09, y1+.06, h+.3)); m.ridge((x0-.09, y1+.05, h+.31), (x1+.09, y1+.05, h+.31)); m.window(R, 'b', .5, .2, .12, .12)
    for k, z in enumerate((.14, .29)): m.box(x0+.07, y1-.2, z, x1-.07, y1-.06, z+.018, 'woodL'); [m.box(x0+.12+.15*i, y1-.18, z+.018, x0+.2+.15*i, y1-.09, z+.05+.03*((i+k) % 3), ('iron', 'samian', 'woodN', 'lime2')[(i+k) % 4]) for i in range(6)]
    # The pit where lime sleeps for a year under a skin of water. Nothing in the town is as white
    m.box(-.9, -.3, 0, -.22, .2, .09, 'plankQ'); m.box(-.85, -.25, .06, -.27, .15, .094, 'lime2'); [detail.line(m, [(-.8+.13*i, -.22+.1*(i % 2), .096), (-.72+.13*i, -.06, .096), (-.78+.13*i, .1, .096)], .006, 'stone2') for i in range(4)]
    m.prism([(-.5+.13*math.cos(i*TAU/9), -.1+.07*math.sin(i*TAU/9)) for i in range(9)], .095, .098, 'greyC'); m.rod((-.36, -.02, .1), (-.02, .2, .44), .013, None, 'woodL', 6); m.box(-.42, -.06, .095, -.34, .02, .11, 'woodD')
    for i in range(3): m.cyl(-.12+.02*i, -.2-.12*i, 0, .1, .055, .065, 'wood', 9); m.cyl(-.12+.02*i, -.2-.12*i, .1, .106, .052, None, 'lime2', 9)
    # stone by kind along the front
    for (x, n, mt) in ((-.92, 3, 'marble'), (-.3, 2, 'travA')):
        for i in range(n):
            for j in range(n-i): m.box(x+j*.19+i*.095, -.88, i*.13, x+.175+j*.19+i*.095, -.66, i*.13+.12, mt if (i+j) % 3 else 'stone')
    # the crane: two long masts, a wheel in which a man walks, and a block that hangs over the street
    T = (.3, -.6, 1.86)
    for a in ((.34, .1, 0), (.9, -.24, 0)): m.rod(a, T, .042, .026, 'wood', 8)
    for t in (.22, .42, .6, .76): p, q = ([a[i]+(T[i]-a[i])*t for i in range(3)] for a in ((.34, .1, 0), (.9, -.24, 0))); m.rod(p, q, .014, None, 'woodD', 5)
    c = (.68, .02, .3); ax = (.05, .083, 0)
    for s in (-1, 1): m.rod([c[i]+ax[i]*s*1.2 for i in range(3)], [c[i]+ax[i]*s*.95 for i in range(3)], .29, None, 'woodL', 18); m.rod([c[i]+ax[i]*s*1.22 for i in range(3)], [c[i]+ax[i]*s*1.19 for i in range(3)], .235, None, 'woodD', 18); [m.rod([c[i]+ax[i]*s*1.26 for i in range(3)], (c[0]+ax[0]*s*1.26+.26*math.cos(g)*.857, c[1]+ax[1]*s*1.26-.26*math.cos(g)*.515, c[2]+.26*math.sin(g)), .014, None, 'woodL', 5) for g in [k*TAU/8 for k in range(8)]]
    m.rod([c[i]-ax[i]*.95 for i in range(3)], [c[i]+ax[i]*.95 for i in range(3)], .25, None, 'woodD', 18); m.rod([c[i]-ax[i]*2 for i in range(3)], [c[i]+ax[i]*2 for i in range(3)], .04, None, 'wood', 8)
    m.rod(T, c, .008, None, 'rope', 4); m.rod(T, (T[0], T[1], .78), .009, None, 'rope', 4); [m.rod((T[0]+s*.08, T[1], .66), (T[0], T[1], .8), .007, None, 'rope', 4) for s in (-1, 1)]; m.box(T[0]-.1, T[1]-.08, .5, T[0]+.1, T[1]+.08, .66, 'marble'); m.rod((T[0], T[1]-.03, T[2]-.08), (T[0], T[1]+.03, T[2]-.08), .06, None, 'bronze', 9)
    for e in ((.95, .92, 0), (-.05, .28, 0)): m.rod(T, e, .007, None, 'rope', 4)
    # poles for scaffolds lean in a bundle, tiles stand on edge, bricks in a tower
    for i in range(9): a = i*.7; m.rod((.5+.11*math.cos(a), .78+.1*math.sin(a), 0), (.5-.05*math.cos(a), .78-.05*math.sin(a), 1.02+.09*(i % 4)), .019, .014, 'pole' if i % 3 else 'woodN', 6)
    detail.lash(m, .5, .78, .66, .075); sites.bricks(m, .72, .5, 2, 4, 6, 'brick'); [m.box(.72+.035*i, .34, 0, .745+.035*i, .46, .11, 'tileHoneyRoll' if i % 3 else 'samian') for i in range(6)]
    m.turn(.62, -.84, 0, [(.2, 0), (.1, .09), (.015, .14)], 'sand', 11); sites.spade(m, .7, -.9, .04)


# ---------- the landing of the fishermen ----------
def upturned(m, x, y, z, long, wide, high, rot=0):
    """Half a life on the water, and now a roof: an old boat with its keel to the sky."""
    c, s = math.cos(rot), math.sin(rot); n = 12; A = ((-1, 0), (-.97, .4), (-.72, .78), (0, 1), (.72, .78), (.97, .4), (1, 0)); Q = []
    for i in range(n+1): t = -1+2*i/n; w = wide*(1-abs(t)**2.4)+.015; h = high*(1-.5*abs(t)**3)+.05*abs(t)**4; Q.append([(x+c*long*t-s*w*a, y+s*long*t+c*w*a, z+h*b) for a, b in A])
    for a, b in zip(Q, Q[1:]): [m.add([a[k], a[k+1], b[k+1], b[k]], [(0, 1, 2, 3)], ('tarH', 'tarL', 'tarH', 'tarL', 'tarH', 'tarL')[k]) for k in range(6)]
    detail.line(m, [q[3] for q in Q], .026, 'woodL'); [detail.line(m, [q[k] for q in Q], .011, 'tarH') for k in (1, 2, 4, 5)]; [detail.line(m, [q[k] for q in Q], .018, 'wood') for k in (0, 6)]
def net(m, x, y0, y1, z, low):
    """It hangs in two arcs from pole to pole. Through the meshes one sees the sea."""
    n, k = round((y1-y0)/.085), 4; Z = lambda t: z-.07*math.sin(math.pi*t); L = lambda t: low+.1*math.sin(math.pi*t*3)**2; X = lambda j: x+.1*(j/k)**1.5
    P = lambda i, j: (X(j)+.02*math.sin(i*.9+j), y0+(y1-y0)*i/n, Z(i/n)+(L(i/n)-Z(i/n))*j/k)
    for i in range(n+1): detail.line(m, [P(i, j) for j in range(k+1)], .0075, 'netG')
    for j in range(k+1): detail.line(m, [P(i, j) for i in range(n+1)], .0075 if 0 < j < k else .012, 'netG' if j else 'netF')
    for i in range(0, n+1, 2): m.ball(*P(i, k), .024, 'netF', .8, 6)
def landing(m, f, v):
    from people import put
    import farms
    fish, ropes = (((-.08, .5), (.09, .42), (.26, .5)), (.4, .3)) if v == 0 else (((-.86, .2), (-.72, .1), (-.86, .02)), (.1, .44))
    P = [(-.96+1.92*i/11, -.62-.16*math.sin(5*i/11+.6)) for i in range(12)]; back = [((.94-.1*m.r.random())*a, (.94-.1*m.r.random())*b) for a, b in ((1, -.2), (1, .15), (1, .5), (1, .85), (.85, 1), (.5, 1), (.15, 1), (-.2, 1), (-.55, 1), (-.85, 1), (-1, .85), (-1, .5), (-1, .15), (-1, -.2))]
    m.prism(P+back, 0, .012, 'sand'); m.prism([(x*.95, y+.2) for x, y in P]+[(x*.93, y*.93) for x, y in back[1:-1]], .012, .016, 'earth')
    for x in (-.5, .12):
        for y in (-.5, -.2, .1, .36): m.rod((x-.2, y, .024), (x+.2, y, .024), .022, None, 'oakD', 7)
        if not f > (1 if x < 0 else 2): m.box(x-.03, -.66, .012, x+.03, .4, .0165, 'strawD') # here a keel slides every morning
    for x, on in ((-.5, f > 1), (.12, f > 2)): on and put(m, farms.boat, x, -.06, .04, p=0, what='bank')
    # nets on three high poles
    for y in (-.5, .14, .78): m.rod((.6, y, 0), (.6, y, 1.02), .024, .016, 'wood', 7); m.rod((.6, y, .96), (.71, y+.02, .01), .007, None, 'rope', 4)
    m.rod((.6, -.56, .98), (.6, .84, .98), .013, None, 'woodL', 6); net(m, .6, -.48, .12, .97, .46); net(m, .6, .16, .76, .97, .54)
    # the hut: low walls of wattle, and the boat of the grandfather on top
    R = (-.9, .5, -.12, .9); m.box(*R[:2], 0, *R[2:], .24, 'mudA'); [m.rod((R[0]+.78*i/6, y, 0), (R[0]+.78*i/6, y, .26), .016, None, 'woodD', 5) for i in range(7) for y in (R[1]-.01, R[3]+.01)]; m.on(R, 'f', .3, .5, 0, .24, .01, .02, 'dark'); m.on(R, 'f', .52, .68, .01, .23, .012, .03, 'blue'); m.window(R, 'b', .4, .12, .1, .08)
    upturned(m, -.51, .7, .22, .5, .29, .3)
    # fish in the smoke of wet leaves
    for x, y in ((.04, .68), (.4, .68), (.04, .92), (.4, .92)): m.rod((x, y, 0), (x, y, .46), .014, None, 'wood', 5)
    for z, y in ((.44, .68), (.44, .92), (.44, .8), (.28, .68), (.28, .92)): m.rod((.0, y, z), (.44, y, z), .01, None, 'woodL', 5); [m.rod((.06+.065*i, y, z-.01), (.06+.065*i, y, z-.1), .016, .007, 'fishL' if i % 2 else 'fish', 6) for i in range(6)]
    m.cyl(.22, .8, 0, .02, .12, None, 'ashP', 10); m.ball(.22, .8, .03, .05, 'ember', .5, 7)
    if f < 3: # the catch of the morning
        for q in fish: m.basket(*q, .017, 1.25); farms.good(m, 'fish', *q, .02, 1.25)
    else: [m.basket(*q, .017, 1.15) for q in fish]
    m.ball(*ropes, .05, .09, 'rope', .6, 10); [m.ball(ropes[0]+.08*math.cos(g), ropes[1]+.07*math.sin(g), .07, .016, 'netF', 1, 5) for g in range(6)]
    m.turn(-.88, -.34, .014, [(.07, 0), (.085, .05), (.05, .1), (.02, .1)], 'fieldS', 9); m.rod((-.88, -.34, .11), (-.7, -.5, .02), .008, None, 'rope', 4) # a stone with a hole is an anchor
    [m.ball(m.r.uniform(-.9, .9), -.52+m.r.uniform(-.05, .1), .018, m.r.uniform(.015, .03), ('stone', 'stone2')[i % 2], .7, 7) for i in range(12)]


# ---------- the clay pit ----------
def claypit(m, f, v):
    """A real pit: it goes below the ground, and "hold" hides what the ground hides. Each terrace is another summer."""
    N = 28; J = [m.r.uniform(-.045, .045) for _ in range(N)]; J = [(J[i-1]+J[i]*2+J[(i+1) % N])/4 for i in range(N)]
    def line(r, z, dx=0, dy=0): # a rounded square with small bays
        P = []
        for i in range(N): a = i*TAU/N; c, s = math.cos(a), math.sin(a); q = r/max(abs(c)**3+abs(s)**3, .01)**(1/3)*.94+J[(i*3) % N]*1.3-.17*math.exp(-((a-4.11)/.3)**2); P.append((dx+q*c, dy+q*s, z))
        return P
    def band(A, B, mts): n = len(A); [m.add([A[i], A[(i+1) % n], B[(i+1) % n], B[i]], [(0, 1, 2, 3)], mts[(i*3) % len(mts)]) for i in range(n)]
    edge = [(math.cos(i*TAU/N)/max(abs(math.cos(i*TAU/N)), abs(math.sin(i*TAU/N))), math.sin(i*TAU/N)/max(abs(math.cos(i*TAU/N)), abs(math.sin(i*TAU/N)))) for i in range(N)]
    out = [(x*(.95-abs(J[i])*1.6), y*(.95-abs(J[i])*1.6), .012) for i, (x, y) in enumerate(edge)]
    L = [line(.76, .012), line(.74, -.2), line(.57, -.205, .05, -.04), line(.55, -.42, .05, -.04), line(.38, -.425, .1, -.08), line(.36, -.56, .1, -.08)]
    band(out, L[0], ('earth',)); band([(x, y, 0) for x, y, _ in out], out, ('earth',)); band(L[0], L[1], ('clayR', 'bank', 'clayR')); band(L[1], L[2], ('clayT', 'clayT', 'bankL')); band(L[2], L[3], ('bank', 'clayR')); band(L[3], L[4], ('bankL', 'clayT')); band(L[4], L[5], ('greyC', 'bankD')); m.add(L[5], [tuple(range(N))], 'greyC')
    W = line(.3, -.545, .13, -.1); m.add(W, [tuple(range(N))], 'greyW'); m.add([(x*.72+.05, y*.66-.02, -.54) for x, y, _ in W], [tuple(range(N))], 'mudwater'); band([(x*3, y*3, -.003) for x, y in edge], [(x, y, -.003) for x, y, _ in L[0]], ('hold',))
    m.ladder((-.3, .28, -.2), (-.36, .78, .12), .06, 6); m.ladder((.1, .1, -.42), (.04, .48, -.14), .05, 5)
    for x, y, z, k in ((-.52, -.5, -.2, 1.15), (-.36, -.58, -.2, 1), (.6, .44, -.2, 1.15), (-.32, -.1, -.41, 1)): m.basket(x, y, z, k, 'bankL')
    # the long pole with a stone at its end: a child can lift a basket with it
    m.rod((.84, .3, 0), (.84, .3, .8), .038, .03, 'wood', 8); m.rod((.84, .3, .6), (.9, .58, .02), .02, None, 'woodD', 6); a, b = (1.02-.06, .74, .58), (.34, -.34, 1.12)
    m.rod(a, b, .03, .02, 'woodL', 7); m.ball(a[0], a[1], a[2]-.03, .09, 'fieldS', .9, 8); m.cyl(a[0], a[1], a[2]-.06, a[2]+.02, .094, None, 'rope', 9); m.rod(b, (.34, -.34, .1), .008, None, 'rope', 4); m.turn(.34, -.34, .0, [(.06, 0), (.1, .07), (.085, .08)], 'cane', 10); m.dome(.34, -.34, .06, .085, 'greyC', .7, 9); [m.rod((.34+s*.08, -.34, .07), (.34, -.34, .2), .006, None, 'rope', 4) for s in (-1, 1)]
    # cut blocks dry in rows, under boards against the rain
    for k in range(2):
        y = .86-.13*k; m.box(-.94, y-.05, .012, -.5, y+.05, .03, 'plankQ')
        for j in range(3): [m.box(-.93+.088*i, y-.045, .03+.075*j, -.855+.088*i, y+.045, .098+.075*j, ('clayT', 'bankL', 'greyC')[(i+j) % 3]) for i in range(5-j)]
    m.dome(-.84, .5, .012, .13, 'greyC', .8, 10); m.dome(-.86, .32, .012, .09, 'bankL', .8, 9); sites.spade(m, -.76, .44, .08)
    m.rod((-.6, -.2, -.2), (-.64, -.16, .1), .012, None, 'woodL', 5); m.box(-.64, -.23, -.21, -.56, -.18, -.1, 'iron')
    m.bush(.9, .92, .05); m.bush(-.9, -.9, .05, ('oliveB', 'oliveA', 'leafA'))


# ---------- the yard of the sauce ----------
def mouth(m, x, y, r, what, lid=False):
    """A jar as high as a man stands in the ground, and only its mouth looks out."""
    m.turn(x, y, .014, [(r*1.3, 0), (r*1.22, .03), (r*1.1, .05), (r*1.1, .11), (r*1.18, .125), (r*1.18, .15), (r*.92, .15), (r*.9, .1)], 'jarM', 18)
    if lid: m.cyl(x, y, .15, .172, r*1.1, None, 'plankQ', 16); [m.box(x-r*.95, y-.07+.06*k, .172, x+r*.95, y-.05+.06*k, .178, 'wood') for k in range(3)]; m.ball(x+.03, y, .19, .05, 'fieldS', .7, 7); return
    m.cyl(x, y, .1, .118, r*.9, None, what, 16); [m.ball(x+r*.5*math.cos(i*2.3), y+r*.5*math.sin(i*2.3), .12, .022, 'sauceL' if what == 'sauceD' else 'fishL', .4, 6) for i in range(4)]
def sauceyard(m, f, v): # f: 1 lids on, 2 the mouths lie open to the sun, 3 the jars are full
    import water
    m.r.seed(4); m.box(-.97, -.97, 0, .97, .97, .014, 'pavingT'); m.box(-.93, -.93, .014, .68, .14, .02, 'sand')
    for i in range(3):
        for j in range(2): mouth(m, -.66+.5*i, -.66+.5*j, .17, 'sauceD' if (i+j) % 2 or f == 3 else 'fish', f == 1 or (f == 2 and (i, j) == (2, 0)))
    # the kettle: what the sun does in two months, a fire does in a day
    m.cyl(.76, -.66, .014, .2, .19, .18, 'brick', 14); m.box(.68, -.87, .014, .84, -.78, .14, 'dark'); m.box(.7, -.865, .02, .82, -.79, .06, 'ember'); m.turn(.76, -.66, .18, [(.1, 0), (.17, .05), (.19, .13), (.2, .15), (.17, .15)], 'iron', 14); m.cyl(.76, -.66, .29, .3, .165, None, 'sauceL', 14); m.rod((.72, -.66, .3), (.92, -.56, .52), .012, None, 'woodL', 5)
    m.logs(.62, -.36, .92, 3, 2, .03)
    R = (-.94, .4, .94, .94); z = .5; x0, y0, x1, y1 = R; m.box(x0, y1-.05, 0, x1, y1, z, 'wtLimeP'); m.on(R, 'b', 0, 1.88, 0, .14, 0, .012, 'sauceD')
    for i in range(5): x = x0+.04+i*(x1-x0-.08)/4; m.rod((x, y0+.03, 0), (x, y0+.03, z), .028, .024, 'wtOldC', 7)
    m.rod((x0-.05, y0+.03, z), (x1+.05, y0+.03, z), .024, None, 'wood', 6); m.thatch(*R, z, .3, 'x', 'wtLimeP', .1, layers=4)
    n = (5, 7, 15)[f-1]
    for k in range(n): packed.wine(m, -.8+.11*(k % 15), .56+.1*(k % 2), .014, .95, k, (.06*(-1)**k, .14, 1))
    m.rod((-.88, .68, .2), (.84, .68, .2), .014, None, 'woodL', 5)
    for k, x in enumerate((-.9, -.72)): m.basket(x, .24, .014, 1.3, 'fish' if f < 3 else None); k or [m.rod((x-.04+.03*i, .22, .13), (x+.01+.03*i, .26, .15), .014, .006, 'fishL', 5) for i in range(3)]
    m.basket(.84, .2, .014, 1.35, 'wtSaltW'); m.cyl(.3, .22, .014, .05, .08, None, 'samian', 11); m.rod((.55, .36, .014), (.5, .4, .62), .013, None, 'woodL', 6)


# ---------- the shop for goods, seen from behind ----------
def shop_back(m):
    """Half of the players see a shop from behind. So its back sells too: jars on a shelf, cloth over a rail, and a pot on the roof."""
    R = (-.44, -.16, .44, .44); x0, y0, x1, y1 = R
    for s in (-1, 1): # a large pot at each end of the ridge tells from every side what one buys here
        x = s*.37; y = (y0+y1)/2; m.cyl(x, y, .68, .735, .05, .06, 'brick', 9); m.turn(x, y, .735, [(.035, 0), (.068, .05), (.072, .1), (.034, .145), (.03, .16), (.045, .175)], 'samian' if s < 0 else 'stripBlue', 12); m.cyl(x, y, .80, .815, .075, None, 'selvedge', 12)
    m.box(-.43, y1, .3, -.1, y1+.062, .32, 'woodL'); [m.jar(-.385+.083*i, y1+.032, .32, .62, ('samian', 'stripBlue', 'cream2', 'samian')[i]) for i in range(4)]
    m.box(.12, y1, .3, .43, y1+.062, .32, 'woodL'); [m.plates(.18+.1*i, y1+.032, .32, (5, 3, 4)[i], .55, ('samian', 'cream2', 'samian')[i]) for i in range(3)]
    for a, b in ((-.44, -.13), (.13, .44)): m.add([(a, y1, .49), (b, y1, .49), (b, y1+.06, .44), (a, y1+.06, .44), (b, y1+.06, .41), (a, y1+.06, .41)], [(3, 2, 1, 0), (5, 4, 2, 3)], 'clothB')
    for i, (x, k, c) in enumerate(((-.3, 1.3, 'clay'), (-.19, 1.0, 'cream2'), (.24, 1.45, 'samian'))): m.jar(x, y1+.035, 0, k*.8, c)
    for s, x, W in ((1, x1, ('yarnY', 'cream2', 'wine')), (-1, x0, ('blue', 'cream2', 'green'))): # bolts of cloth hang down both walls
        m.rod((x+s*.03, -.1, .46), (x+s*.03, .0, .46), .01, None, 'woodD', 5)
        for i, c in enumerate(W[:1] if s > 0 else W): y = -.1+.13*i; m.box(x, y, .14+.04*(i % 2), x+s*.022, y+.1, .46, c); m.box(x, y, .2+.04*(i % 2), x+s*.025, y+.1, .225+.04*(i % 2), 'selvedge')


# ---------- the orchard ----------
def orchard_grown(m, kept):
    """What makes it more than a wall: an arch of vine over the gate, pears tied flat to the back walls, and a strip of flowers."""
    from beauty import on_ball
    for x in (-.36, .36):
        for y in (-1.5, -1.2): m.rod((x, y, 0), (x, y, .86), .026, .022, 'wood', 7)
        m.rod((x, -1.56, .86), (x, -1.14, .86), .022, None, 'wood', 6)
    for i in range(5): y = -1.52+.09*i; m.rod((-.44, y, .89), (.44, y, .89), .013, None, 'woodL', 5)
    leaves = ('leafB', 'leafA', 'leafC') if kept else ('oliveB', 'oliveA', 'leafC')
    for i in range(13 if kept else 6): m.leaves(-.4+.2*(i % 5), -1.48+.14*(i//5), .94, .115, leaves, .5, 30, .042)
    for s in (-1, 1): m.leaves(s*.37, -1.46, .45, .07, leaves, 3, 34, .036)
    for side in range(2): # the left wall and the back wall look to the sun
        for k in range(3):
            u = -.86+.86*k; at = (lambda a, d, z: (-1.33+d, a, z)) if side == 0 else (lambda a, d, z: (a, 1.33-d, z))
            m.rod(at(u, .03, 0), at(u, .03, .52), .02, .014, 'bark', 6)
            for z in (.22, .36, .5):
                for s in (-1, 1): m.rod(at(u, .03, z-.03), at(u+s*.27, .03, z+.02), .011, .007, 'bark', 5); (kept or (k+s) % 2) and [m.ball(*at(u+s*q, .045, z+.02), .046, leaves[(i+k) % 3], .8, 7) for i, q in enumerate((.09, .17, .25))]; kept and m.ball(*at(u+s*.21, .09, z-.03), .022, 'fruitY', 1.2, 6)
    for i in range(18): # a strip of flowers along the path
        x, y = ((-.33, -1.1+.13*(i//2)) if i % 2 else (.33, -1.1+.13*(i//2))); abs(y) > .34 and m.ball(x, y, .03, .034, ('leafC', 'sproutL')[i//2 % 2] if kept else 'oliveA', .8, 6); kept and abs(y) > .34 and m.ball(x+.008, y, .065, .02, ('yellow', 'whiteF', 'flower')[i//2 % 3], .8, 6)
    if kept: [m.turn(x, y, 0, [(.07, 0), (.1, .09), (.09, .09)], 'cane', 10) or [m.ball(x+.045*math.cos(g), y+.045*math.sin(g), .1, .034, 'fruitR' if g < 3 else 'fruitY', .9, 7) for g in (.3, 1.6, 2.9, 4.2, 5.4)] for x, y in ((-.55, -.46), (-.42, -.62), (.52, .45))]


# ---------- the salt pans ----------
def salt_pans(m, f): # f: 1 flooded, 2 drying, 3 white, 4 heaps, 5 winter
    """Three basins deep to the left, where the sea comes in, and each is saltier than the one before: green, rose, white."""
    import water
    m.r.seed(6); m.ground(3, 'wtFlatM', .16, .012, .0); w = .385
    P = {1: (('brineG', 'brineS'), ('brineG', 'brineS'), ('brineS', 'brineG')), 2: (('brineG', 'brineS'), ('brineT', 'brineR'), ('brineR', 'wtCrust')), 3: (('brineT', 'brineS'), ('brineR', 'brineP'), ('wtCrust', 'wtSaltW')), 4: (('brineT', 'brineS'), ('brineP', 'wtCrust'), ('wtClayP', 'wtSaltW')), 5: (('wtGreenP', 'brineG'), ('wtGreenP', 'brineG'), ('wtClayP', 'wtGreenP'))}[f]
    # the channel along the left: the tide fills it twice a day
    m.box(-1.47, -1.42, .012, -1.33, 1.44, .024, 'brineG'); m.box(-1.49, -1.42, .012, -1.465, 1.44, .07, 'wtClayP')
    for i in range(3):
        for j in range(3):
            if (i, j) == (2, 0): continue
            cx, cy = -.89+.89*i+.02, -.89+.89*j; a, b = w*(1+.03*((i*3+j) % 3-1)), w*(1+.03*((i+j*2) % 3-1)); deep, top = P[i]; k = i*3+j; n = 20
            ring = lambda q, z: [(cx+(a+q)*math.copysign(abs(math.cos(t))**.42, math.cos(t))+.014*math.sin(3*t+k), cy+(b+q)*math.copysign(abs(math.sin(t))**.42, math.sin(t))+.014*math.cos(2*t+k), z) for t in [u*TAU/n for u in range(n)]]
            O, T, I = ring(.062, .012), ring(.035, .07), ring(0, .03)
            for A, C, mt in ((O, T, 'wtFlatM'), (T, I, 'wtClayP')): m.add(A+C, [(u, (u+1) % n, (u+1) % n+n, u+n) for u in range(n)], mt)
            m.add(I, [tuple(range(n))], deep)
            if f != 5: # the crust grows from the edge to the middle, in closed plates
                grown = {1: (0, 0, 0), 2: (0, .07, .15), 3: (.05, .14, .3), 4: (.05, .15, .2)}[f][i]
                if grown: J = ring(-grown, .034); m.add(I+J, [(u, (u+1) % n, (u+1) % n+n, u+n) for u in range(n)], top)
            if f < 4 and i < 2 or f == 1: [water.detail_strip(m, [(cx-.16+.13*e, cy-.1+.1*e), (cx-.0+.13*e, cy-.08+.1*e)], .013, 'brineS', .036) for e in range(2)]
            if f == 3 and i == 2: [m.ball(cx-.14+.14*e, cy-.05+.08*(e % 2), .035, .05, 'wtSaltW', .5, 8) for e in range(3)]
            if f == 4 and i: X, Y = cx+.02, cy-.06; g = .2 if i == 2 else .13; m.turn(X, Y, .03, [(g, 0), (g*.58, g*.5), (g*.2, g*.86), (.004, g*.95)], 'wtSaltW', 12)
            if i < 2 or j: x = cx-a-.05; m.box(x-.055, cy+.16, .012, x+.055, cy+.3, .034, deep); m.box(x-.014, cy+.15, .012, x+.014, cy+.31, .16, 'wtOldB'); m.box(x-.02, cy+.14, .15, x+.02, cy+.32, .17, 'wtOldA') # a gate for each
    # one corner is no pan: a hut of reed, and the white hill that pays for all of this
    X, Y = .98, -.98; m.prism([(X+.46*math.cos(t)*(1+.07*math.sin(3*t)), Y+.44*math.sin(t)) for t in [u*TAU/16 for u in range(16)]], .012, .03, 'sand')
    hx, hy = X+.14, Y+.14; m.cyl(hx, hy, .03, .27, .2, .19, 'mudA', 14); m.box(hx-.06, hy-.215, .03, hx+.06, hy-.1, .2, 'dark')
    for j, (q, z) in enumerate(((.28, .22), (.2, .36), (.12, .5))): u = 16; m.turn(hx, hy, z, [(q, 0), (q*.96, .03), (q*.42, .2)], 'strawT' if j % 2 else 'strawD', u)
    m.cyl(hx, hy, .68, .75, .035, .02, 'strawT', 8)
    big = {1: .09, 2: .1, 3: .15, 4: .24, 5: .07}[f]; sx, sy = X-.2, Y-.16; m.box(sx-.22, sy-.17, .03, sx+.22, sy+.17, .05, 'wtOldB'); m.turn(sx, sy, .05, [(big*.9, 0), (big*.55, big*.5), (big*.2, big*.86), (.004, big*.98)], 'wtSaltW', 13)
    m.rod((hx+.16, hy-.24, .03), (hx+.05, hy-.16, .62), .012, None, 'woodL', 5); m.box(hx-.02, hy-.18, .6, hx+.12, hy-.15, .64, 'cut')
    for k in range(3): m.basket(X-.34+.03*k, Y+.1+.16*k, .03, 1.2, 'wtSaltW' if f in (3, 4) else None)
    water.verge(m, ((-1.4, -1.45, .1), (1.42, 1.3, .12), (.3, 1.44, .08)))
    if f == 5: m.logs(.3, -1.44, .7, 3, 1, .03, 'wtOldC', .012)


# ---------- where a fire looks out when the roof itself does not tell it: see burns in fire.py ----------
def eave(x, y, z, dx, dy, half=.3, rise=.25): # the middle of an edge, and the way it looks
    from mathutils import Vector
    return Vector((x-dy*half, y+dx*half, z)), Vector((x+dy*half, y-dx*half, z)), Vector((-dx*.25, -dy*.25, rise))
EAVES = {
    'pighut': lambda shape: [eave(.02, .28, .3, 0, -1), eave(-.6, .29, .26, 0, -1), eave(.9, .55, .25, 1, 0), eave(.02, .9, .3, 0, 1)],
    'yard': lambda shape: [eave(-.2, .36, .52, 0, -1), eave(.16, .7, .5, 1, 0), eave(-.9, .7, .5, -1, 0)],
    'forester': lambda shape: [eave(-.5, .1, .76, 0, -1), eave(-.9, .5, .6, -1, 0), eave(.1, .5, .6, 1, 0)],
}

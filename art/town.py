# All other buildings of the town. Each function fills a Model; the front looks to -y (to the street).
import math
from kit import ghost, inside
from people import good, put, vegetables
from work import knead, turnpot
import public_street as street
import civic
import public_baths
import works_fronts as fronts
from works_views import CABIN_SHIFT

def sign(m, x, y, what): # what the shop sells hangs large over the street, so that it reads from all sides and among all homes
    m.pole(x, y, .88, .016); m.rod((x, y + .03, .83), (x, y - .27, .83), .013, None, 'woodD', 5); m.rod((x, y, .7), (x, y - .13, .83), .01, None, 'woodD', 5); c = y - .19
    [m.rod((x, c + d, .83), (x, c + d * .6, .74), .005, None, 'rope', 4) for d in (-.05, .05)]
    if what == 'bread': m.ball(x, c, .665, .105, 'bread', .5, 12); [m.rod((x + .1 * math.cos(g), c + .1 * math.sin(g), .668), (x - .1 * math.cos(g), c - .1 * math.sin(g), .668), .012, None, 'woodL', 5) for g in (.3, 1.87)]; m.ball(x, c, .69, .08, 'bread', .5, 12)
    else: m.jar(x, c, .53, 1.45, 'samian'); m.box(x - .008, y - .075, .6, x + .008, y - .012, .8, 'linen')

def well(m, f, v):
    m.ground(1, 'pave', .05, .015, .1); m.turn(0, 0, .015, [(.2, 0), (.21, .02), (.19, .03), (.19, .2), (.215, .21), (.215, .25), (.14, .25), (.14, .18)], 'stone', 16); m.cyl(0, 0, .2, .215, .139, None, 'water', 14)
    for x in (-.24, .24): m.box(x - .025, -.025, 0, x + .025, .025, .56, 'wood')
    m.rod((-.29, 0, .47), (.29, 0, .47), .025, None, 'woodL', 7); m.cyl(.0, 0, .3, .47, .006, None, 'sack', 5); m.turn(0, 0, .25, [(.035, 0), (.05, .08)], 'woodD', 8)
    m.slope((-.36, -.2, .52), (.36, -.2, .52), (.36, 0, .66), (-.36, 0, .66)); m.slope((.36, .2, .52), (-.36, .2, .52), (-.36, 0, .66), (.36, 0, .66)); m.ridge((-.36, 0, .67), (.36, 0, .67)); m.jar(.33, -.12, 0, 1); m.jar(-.3, -.32, 0, .8)
    m.box(-.08, -.4, 0, .34, -.25, .1, 'stone'); m.box(-.055, -.375, .08, .315, -.275, .102, 'water'); m.turn(-.17, -.33, .0, [(.035, 0), (.05, .08), (.042, .08), (.035, .06)], 'wood', 9); m.rod((.19, -.17, .25), (.19, -.12, .33), .008, None, 'rope', 5); m.turn(.15, -.14, .25, [(.03, 0), (.042, .065), (.034, .065)], 'wood', 9)
    street.well(m)

def fountain(m, f, v): # f = picture of the moving water
    m.ground(1, 'pave', 0, .02, .06); R = (-.32, -.3, .32, .42); x0, y0, x1, y1 = R # the basin goes round the pillar
    m.box(x0, y0, 0, x1, y1, .06, 'stone'); m.box(x0 - .002, y0, .06, x1 + .002, y0 + .06, .221, 'marble'); m.box(x0 - .002, y1 - .06, .06, x1 + .002, y1, .221, 'marble'); m.box(x0, y0, .06, x0 + .06, y1, .22, 'marble'); m.box(x1 - .06, y0, .06, x1, y1, .22, 'marble'); m.box(x0 + .05, y0 + .05, .06, x1 - .05, y1 - .05, .165, 'water')
    m.box(-.13, .16, 0, .13, .36, .56, 'marble'); m.box(-.16, .13, .56, .16, .39, .6, 'trim'); m.add([(-.16, .13, .6), (.16, .13, .6), (0, .13, .7), (-.16, .39, .6), (.16, .39, .6), (0, .39, .7)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], 'marble')
    m.ball(0, .15, .43, .055, 'bronze', 1, 9); m.box(-.09, .15, .26, .09, .158, .33, 'red')
    m.box(-.132, .33, .16, .132, .366, .5, 'stone2'); m.box(-.09, .366, .24, .09, .372, .44, 'stone'); m.box(-.16, .33, .5, .16, .378, .56, 'red') # the back is of plain stone, with a painted band
    for i in range(5): t = i / 4; a = lambda q: (0, .11 - q * .17, .42 - q * q * .25); m.rod(a(t * .8), a(min(1, t * .8 + .22)), .017, .02, 'foam', 6)
    for i in range(7): g = i * 2.4 + f * .8; q = .05 + ((i * .37 + f * .25) % 1) * .17; m.box(q * math.cos(g) - .02, -.07 + q * math.sin(g) * .7 - .008, .165, q * math.cos(g) + .02, -.07 + q * math.sin(g) * .7 + .008, .17, 'foam')
    m.jar(.36, -.36, 0, .9)
    street.fountain(m)

def shrine(m, f, v):
    m.ground(1, 'pave', 0, .02, .04); m.box(-.32, -.12, 0, .32, .4, .14, 'stone'); m.box(-.2, -.2, 0, .2, -.12, .07, 'stone'); m.box(-.28, .06, .14, .28, .36, .58, 'cream'); m.box(-.2, .05, .16, .2, .062, .52, 'red'); m.box(-.07, .03, .16, .07, .06, .24, 'trim'); m.turn(0, .035, .24, [(.035, 0), (.045, .09), (.02, .13)], 'bronze', 8); m.ball(0, .035, .395, .028, 'bronze', 1, 8)
    for x in (-.25, .25): m.column(x, -.06, .14, .6, .03)
    m.box(-.33, -.13, .6, .33, .4, .65, 'trim'); m.add([(-.33, -.13, .65), (.33, -.13, .65), (0, -.13, .82), (-.33, .4, .65), (.33, .4, .65), (0, .4, .82)], [(0, 1, 2), (3, 5, 4)], 'marble'); m.box(-.03, -.137, .69, .03, -.13, .75, 'yellow')
    m.slope((-.36, .43, .645), (-.36, -.16, .645), (0, -.16, .835), (0, .43, .835), .08); m.slope((.36, -.16, .645), (.36, .43, .645), (0, .43, .835), (0, -.16, .835), .08); m.ridge((0, -.16, .84), (0, .43, .84))
    m.box(-.07, -.4, 0, .07, -.27, .17, 'marble'); m.box(-.085, -.415, .17, .085, -.255, .2, 'trim'); m.turn(0, -.335, .2, [(.035, 0), (.03, .04), (.002, .11)], 'fire', 7)
    [m.ball(-.25 + .5 * i / 12, -.1, .57 - .09 * math.sin(math.pi * i / 12), .022, ('leafB', 'leafA', 'flower')[i % 3], 1, 6) for i in range(1, 12)]; m.bush(-.38, -.3, .07, ('leafB', 'flower', 'leafC')); m.bush(.38, -.3, .07, ('leafB', 'flower', 'leafC'))
    street.shrine(m)

def shut(m, R, cloth): # boards in the groove of the threshold, and the awning rolled in
    [m.on(R, 'f', .07 + i * .107, .07 + i * .107 + .1, .02, .37, .01, .03 + .006 * (i % 2), ('wood', 'woodL')[i % 2]) for i in range(7)]; m.on(R, 'f', .05, .83, .17, .21, .03, .05, 'woodD'); m.on(R, 'f', .04, .84, 0, .03, 0, .06, 'stone'); m.rod((R[0] + .02, R[1] - .04, .45), (R[2] - .02, R[1] - .04, .45), .028, None, cloth, 7)
# The shop canopies roll high against the wall. Their painted bands and
# the extra stock use this same outer edge when the shop opens.
def shop_canopy(food):
    return (-.361, .161, .43) if food else (-.326, .166, .431)

def canopy(m, food, cloth):
    lip, depth, high = shop_canopy(food)
    back = lip+depth
    m.add([(-.46,back,.478), (.46,back,.478), (.46,lip,high), (-.46,lip,high),
           (-.46,lip,high-.036), (.46,lip,high-.036)], [(0,3,2,1), (3,4,5,2)], cloth)
    for x in (-.45,.45):
        m.cyl(x,lip+.007,0,high,.014,None,'woodD',7)
        m.cyl(x,lip+.007,high-.068,high-.036,.021,None,'rope',7)

def food(m, f, v): # f: 1 open, 2 shut
    m.ground(1, 'pave', 0, .015, .03); R = (-.44, -.2, .44, .44); m.box(*R[:2], 0, *R[2:], .5, ('ochre', 'cream')[v % 2]); m.box(-.45, -.21, 0, .45, .45, .12, 'red'); m.on(R, 'f', .06, .82, 0, .38, 0, .01, 'dark'); m.box(-.4, -.34, 0, .24, -.2, .17, 'stone'); m.box(-.41, -.35, .17, .25, -.19, .19, 'marble'); m.box(-.38, -.345, .04, .22, -.34, .13, 'red')
    for i in range(3): m.cyl(-.3 + i * .16, -.27, .19, .195, .045, None, 'dark', 9)
    if f == 1:
        # Keep the three sunken wells free for the wine and tap layers.
        m.box(-.41,-.398,.159,.254,-.335,.19,'marble')
        m.box(-.396,-.404,.086,.236,-.397,.151,'red')
        for x in (-.302,-.142,.018):
            m.turn(x,-.27,.189,[(.059,0),(.059,.017),(.047,.017),(.045,0)],'samian',10)
        for x,y,z in ((.113,-.366,.232), (.213,-.36,.231), (.164,-.291,.235), (.167,-.347,.294)):
            fronts.loaf(m, x, y, z, .057)
        for x in (-.338,-.238,-.134):
            m.ball(x,-.369,.231,.054,'leafC' if x != -.238 else 'leafB',.9,8)
        m.ball(-.274,-.358,.273,.05,'leafA',.8,8)
        for i in range(4):
            m.ball(-.073+i*.041,-.38,.228+.022*(i%2),.034,'stripRed',.96,8)
    for i in range(5 if f == 1 else 0): m.on(R, 'f', .16 + i * .13, .19 + i * .13, .27, .36, .02, .045, ('samian', 'bread', 'leafC', 'samian', 'bread')[i])
    canopy(m, True, 'clothY') if f == 1 else shut(m, R, 'clothY'); m.gable(-.44, -.2, .44, .44, .5, .2, 'x', 'ochre', .05); m.window(R, 'r', .35, .2, .1, .12); m.window(R, 'l', .35, .2, .1, .12); m.door(R, 'b', .44, .2, .43); m.jar(.36, -.263, 0, 1.3); m.basket(.332, -.418, 0, 1.28, 'bread' if f == 1 else None); sign(m, -.45, -.3, 'bread');
    m.box(.2, .1, .55, .32, .22, .8, 'brick'); m.box(.18, .08, .8, .34, .24, .83, 'trim')

def goods(m, f, v): # f: 1 open, 2 shut
    m.ground(1, 'pave', 0, .015, .03); R = (-.44, -.16, .44, .44); m.box(*R[:2], 0, *R[2:], .5, 'lime'); m.box(-.45, -.17, 0, .45, .45, .12, 'blue'); m.on(R, 'f', .06, .82, 0, .38, 0, .01, 'dark')
    for z, y in ((.0, -.36), (.1, -.28), (.2, -.2)): m.box(-.42, y - .04, z, .3, y + .05, z + .07, 'woodL')
    if f == 1:
        fronts.pottery(m)
    else:
        m.jar(.38, -.36, 0, 1.7)
    canopy(m, False, 'clothB') if f == 1 else shut(m, R, 'clothB'); m.gable(-.44, -.16, .44, .44, .5, .2, 'x', 'lime', .05); m.window(R, 'r', .3, .2, .1, .12); m.window(R, 'l', .3, .2, .1, .12); m.door(R, 'b', .44, .2, .43); m.jar(-.34, .47, 0, 1.2, 'samian'); sign(m, -.46, -.26, 'pot')

def yard(m, f, v):
    m.ground(2, 'gravel', .06); R = (-.85, .12, .3, .82); m.box(*R[:2], 0, *R[2:], .46, 'mud'); m.on(R, 'f', .1, 1.05, 0, .38, 0, .01, 'dark')
    for i in range(4): m.box(-.83 + i * .36, .06, 0, -.78 + i * .36, .12, .46, 'wood')
    m.gable(-.85, .08, .3, .82, .46, .24, 'x', 'mud'); m.window(R, 'b', .5, .2, .12, .13); m.window(R, 'l', .35, .2, .12, .13); m.window(R, 'r', .35, .2, .12, .13)
    for i in range(3): # cut stone
        for j in range(3 - i): m.box(-.8 + j * .22 + i * .11, -.72, i * .13, -.61 + j * .22 + i * .11, -.5, i * .13 + .12, 'marble' if (i + j) % 2 else 'stone')
    for i in range(6): m.rod((-.75, -.3 + (i % 3) * .06, .03 + i // 3 * .05), (-.05, -.3 + (i % 3) * .06, .03 + i // 3 * .05), .028, None, 'woodL', 7)
    for i in range(3):
        for j in range(4): m.box(.55 + i * .09, .4 + j * .1, 0, .63 + i * .09, .48 + j * .1, .1 + .05 * ((i + j) % 3), 'brick')
    a = (.45, -.45); T = (.18, -.62, 1.25) # the crane: two legs, a wheel and a rope
    m.rod((.3, -.2, 0), T, .03, .022, 'wood', 7); m.rod((.75, -.45, 0), T, .03, .022, 'wood', 7); m.rod((.5, -.33, .3), (.48, -.31, .3), .2, None, 'woodL', 14); m.rod((.51, -.34, .3), (.47, -.3, .3), .15, None, 'woodD', 14); m.rod(T, (.18, -.62, .42), .007, None, 'sack', 4); m.rod(T, (.49, -.32, .45), .007, None, 'sack', 4); m.rod(T, (.85, .1, .05), .006, None, 'sack', 4); m.box(-.12, -.85, 0, .02, -.75, .13, 'woodD')

WATCH_UP = 1.78 # the floor of the look-out: above the roofs of homes with four floors
def watch_look(m, x0, y0, x1, y1, z, post, rail, cap, wide=.42): # the look-out: open on all sides, with a wide gap below its cap, bells and lamps
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; m.box(x0, y0, z, x1, y1, z + .05, rail); t = z + .05 + wide
    for x in (x0 + .05, x1 - .05):
        for y in (y0 + .05, y1 - .05): m.box(x - .022, y - .022, z + .05, x + .022, y + .022, t, post)
    for a, b, c, d in ((x0 + .02, y0 + .02, x1 - .02, y0 + .04), (x0 + .02, y1 - .04, x1 - .02, y1 - .02), (x0 + .02, y0 + .02, x0 + .04, y1 - .02), (x1 - .04, y0 + .02, x1 - .02, y1 - .02)): m.box(a, b, z + .12, c, d, z + .15, post)
    m.box(x0, y0, t, x1, y1, t + .035, cap)
    gallery = getattr(m, 'civic_depth', False)
    if gallery:
        civic.signal_roof(m, cx, cy, t, z)
    else:
        m.hip(x0 + .04, y0 + .04, x1 - .04, y1 - .04, t + .06, .24, .05)
    # Keep both the lamps and the wide bronze bell inside the plot.
    out, h = .024 if gallery else .05, t - .06
    for i, (x, y, dx, dy) in enumerate(((x0, y0, -1, -1), (x1, y0, 1, -1), (x1, y1, 1, 1), (x0, y1, -1, 1))):
        X, Y = x + dx * out, y + dy * out; m.rod((x - dx * .05, y - dy * .05, h + .02), (X, Y, h + .02), .011, None, 'bronze', 5)
        if i % 2:
            m.cyl(X, Y, h-.164, h-.145, .073, .064, 'verdigris', 11)
            m.ball(X, Y, h-.178, .023, 'bronze', 1, 7)
            m.rod((X, Y, h-.174), (x-dx*.09, y-dy*.09, z+.142), .009, None, 'rope', 5)
            m.turn(X, Y, h - .16, [(.07, 0), (.05, .04), (.045, .11), (.012, .15)], 'bronzeL', 11)
        else: m.turn(X, Y, h - .17, [(.03, 0), (.055, .03), (.055, .05)], 'bronze', 9); m.turn(X, Y, h - .125, [(.045, 0), (.04, .06), (.004, .13)], 'fire', 8)
    if not gallery:
        m.rod((cx, cy, t + .28), (cx, cy, t + .42), .012, None, 'bronze', 5); m.ball(cx, cy, t + .43, .032, 'bronzeL', 1, 8)
    if getattr(m, 'works_detail', False): civic.lookout(m, z, post == 'travL')
def watch_shaft(m): # what stands above the picture of the house itself
    T = (-.8, -.76, -.14, -.1); m.box(*T[:2], WATCH_JOIN, *T[2:], WATCH_UP, 'brick'); m.box(-.82, -.78, 1.36, -.12, -.08, 1.395, 'trim')
    for s in 'flrb': m.window(T, s, .33, 1.48, .13, .2)
    watch_look(m, -.9, -.86, -.04, 0, WATCH_UP, 'woodD', 'wood', 'trim')
WATCH_JOIN = 1.1 # up to here the tower belongs to the house, and above it to watch_top. So no picture is too large
def watch_house(m):
    m.ground(2, 'pave'); R = (-.82, -.3, .82, .8); m.box(*R[:2], 0, *R[2:], .52, 'brick'); m.box(-.84, -.32, 0, .84, .82, .1, 'stone'); m.box(-.84, -.32, .49, .84, .82, .53, 'trim')
    T = (-.8, -.76, -.14, -.1); m.box(*T[:2], 0, *T[2:], WATCH_JOIN + .02, 'brick'); m.box(-.82, -.78, 0, -.12, -.08, .12, 'stone')
    for z in (.5, .93): m.box(-.82, -.78, z, -.12, -.08, z + .035, 'trim')
    for s in 'flrb': m.window(T, s, .33, .64, .13, .2)
    m.door(R, 'f', 1.2, .28, .45, 'wine', 'marble'); m.window(R, 'f', .85, .2, .11, .15); m.window(R, 'f', 1.5, .2, .11, .15)
    for t in (.25, .55, .85): m.window(R, 'r', t, .2, .11, .15); m.window(R, 'l', t, .2, .11, .15)
    for t in (.3, .82, 1.34): m.window(R, 'b', t, .2, .11, .15)
    m.gable(-.82, -.3, .82, .8, .52, .27, 'x', 'brick'); m.rod((.72, -.72, 0), (.6, -.3, .6), .012, None, 'woodL', 5); m.rod((.82, -.72, 0), (.7, -.3, .6), .012, None, 'woodL', 5)
    for i in range(6): t = i / 6 + .06; m.rod((.72 - .12 * t, -.72 + .42 * t, .6 * t), (.82 - .12 * t, -.72 + .42 * t, .6 * t), .009, None, 'woodL', 5)
    for i in range(5): m.turn(.05 + (i % 3) * .12, -.72 + (i // 3) * .12, 0, [(.035, 0), (.05, .09), (.04, .09), (.03, .04)], 'wood', 8)
    m.rod((.45, -.6, 0), (.45, -.6, .75), .012, None, 'woodD', 5); m.box(.455, -.6, .45, .46, -.42, .73, 'wine')
    if getattr(m, 'works_detail', False): civic.watch(m, False)
def watch(m, f, v): watch_shaft(m); ghost(m); watch_house(m) # the top shows in a picture of its own, and its shade lies here
def watch_whole(m, f, v): watch_house(m); watch_shaft(m)
def watch_top(m, f, v): watch_shaft(m); m.over = 'bare'

def baths(m, f, v):
    m.ground(3, 'pave'); w = 'cream'
    m.box(-1.36, -.35, 0, -.2, 1.36, .78, w); m.box(-1.38, -.37, 0, -.18, 1.38, .14, 'stone'); m.box(-1.4, -.39, .75, -.16, 1.4, .8, 'trim'); A = (-1.36, -.35, -.2, 1.36)
    m.cyl(-.78, .5, .78, .98, .55, None, w, 24); m.cyl(-.78, .5, .96, 1.0, .58, None, 'trim', 24); m.dome(-.78, .5, 1.0, .54, 'tileC', .72, 24); m.cyl(-.78, .5, 1.35, 1.42, .1, .09, 'trim', 12); m.cyl(-.78, .5, 1.4, 1.43, .07, None, 'dark', 12)
    for i in range(8): a = i * math.pi / 4 + .39; x, y = -.78 + .555 * math.cos(a), .5 + .555 * math.sin(a); m.ball(x, y, .87, .05, 'dark', 1.2, 7)
    m.box(-.2, .2, 0, 1.36, 1.36, .62, w); m.box(-.2, .18, 0, 1.38, 1.38, .14, 'stone'); m.box(-.2, .16, .59, 1.4, 1.4, .63, 'trim'); B = (-.2, .2, 1.36, 1.36)
    n = 14 # the long vault
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n; Y = lambda t: .78 - .56 * math.cos(t); Z = lambda t: .63 + .42 * math.sin(t); m.add([(-.2, Y(a), Z(a)), (1.38, Y(a), Z(a)), (1.38, Y(b), Z(b)), (-.2, Y(b), Z(b))], [(0, 1, 2, 3)], ('tileA', 'tileC', 'tileB')[i % 3]); m.add([(1.36, Y(a), Z(a)), (1.36, Y(b), Z(b)), (1.36, .78, .63)], [(0, 1, 2)], w)
    for x in (.1, .5, .9, 1.3): m.rod((x, .22, .63), (x, .22, .7), .02, None, 'trim', 6)
    m.box(1.362, .6, .68, 1.37, .96, .9, 'dark'); m.box(1.362, .77, .66, 1.38, .79, .92, 'trim')
    for t in (.3, .8, 1.3): m.window(B, 'b', t, .22, .2, .28, None, 'marble')
    for t in (.3, .58, .86): m.window(B, 'r', t, .22, .14, .26, None, 'marble')
    for t in (.35, .85, 1.35): m.window(A, 'l', t, .3, .2, .3, None, 'marble')
    for t in (.3, .86): m.window(A, 'b', t, .3, .2, .3, None, 'marble'); m.window(A, 'f', t, .3, .18, .3, None, 'marble')
    m.box(-1.25, -1.36, 0, 1.36, .2, .03, 'marble'); m.box(-.05, -.95, .03, 1.2, .02, .07, 'trim'); m.box(.03, -.87, .05, 1.12, -.06, .075, 'water') # the open pool
    for i in range(6): x = -1.2 + i * .5; m.column(x, -1.27, .03, .5, .035)
    for i in range(3): m.column(1.3, -.85 + i * .42, .03, .5, .035)
    m.box(-1.28, -1.33, .5, 1.36, -1.2, .55, 'trim'); m.box(1.23, -1.33, .5, 1.37, .2, .55, 'trim'); m.slope((-1.32, -1.38, .54), (1.4, -1.38, .54), (1.18, -1.1, .66), (-1.32, -1.1, .66)); m.slope((1.4, -1.38, .54), (1.4, .2, .54), (1.12, .2, .66), (1.12, -1.1, .66)); m.box(-1.28, -1.12, .03, -1.2, -.35, .5, w)
    m.box(-1.32, 1.05, .78, -1.14, 1.23, 1.35, 'brick'); m.box(-1.34, 1.03, 1.35, -1.12, 1.25, 1.39, 'trim'); m.box(-1.28, 1.09, 1.385, -1.18, 1.19, 1.395, 'soot'); m.bush(-.9, -.7, .12); m.cypress(-.5, -.72, .8, .08); m.cypress(-1.05, -.55, .7, .07); m.turn(.55, -.98, .03, [(.05, 0), (.05, .1), (.03, .12), (.045, .25), (.02, .33)], 'bronze', 8)
    public_baths.small(m, A, B)

# ---- halls that are open in front and behind, so that the stock shows from all four sides ----
def stock(m, what, f, high=True, w=.78):
    """One bay, f = 1 to 3. The last row comes forward on a shelf under the eaves."""
    if what == 'silver': import clerks; clerks.silver_stock(m, f, high, w); return
    if what in ('iron', 'salt', 'sauce'): import wares; wares.stock(m, what, f, high, w); return
    gap = {'pottery': .118, 'grain': .155, 'bread': .165, 'beans': .165, 'fish': .165, 'shellfish': .165, 'vegetables': .165, 'pork': .13, 'wool': .165, 'cloth': .15, 'clay': .13, 'wood': .1, 'wine': .125, 'oil': .165, 'barley': .155, 'beer': .16, 'brick': .155, 'bronze': .165}[what]; n = int(w / gap); X = [(k - (n - 1) / 2) * gap for k in range(n)]
    if what == 'wood' and high: m.logs(-w / 2, .07, w / 2, *((4, 1), (4, 3), (4, 4))[f - 1], .05); return
    if what == 'wood': # in the yard it lies well inside its place, on two beams and in a dark shade, so that no cart beside it carries it away
        n = 5 if f == 1 else 6; m.box(-w / 2 + .01, .12, 0, w / 2 - .01, .19 + n * .1, .006, 'soot'); [m.box(x - .03, .13, 0, x + .03, .18 + n * .1, .035, 'woodD') for x in (-.22, .22)]; m.logs(-w / 2 + .07, .2, w / 2 - .07, n, (1, 3, 5)[f - 1], .05, 'bark', .03); return
    if high:
        # A third step at the back disappears behind the lintel from both
        # sides. Put the same goods over the first row on two uprights.
        if what == 'beer':
            X = [-.291, -.097, .097, .291]
        for r in range(f):
            y, z = (.06, 0) if r == 0 else (.26, .12)
            if r == 2:
                y, z = .02, .27 if what in ('barley', 'wine') else .245
            if r:
                m.box(-w/2-.012, y-.094, z-.024, w/2+.012, y+.095, z, 'woodL')
                for x in (-w/2, w/2):
                    m.box(x-.012, y-.072, 0, x+.012, y-.038, z-.024, 'wood')
            for k, x in enumerate(X):
                if what == 'beer': good(m, what, x, y, z, .85, k + r)
                elif what == 'cloth': [good(m, what, x, y, z + h * .052, .95, k + r) for h in range(2)]
                elif what == 'clay': [good(m, what, x, y, z + h * .082, 1, k + h) for h in range(1 + (r == 0))]
                elif what == 'vegetables': vegetables(m, x, y, z, 1.15, (1, 3, 2)[(k + r) % 3]) # cabbages, leeks, and baskets of both
                else: good(m, what, x, y, z, 1, k + r)
        return
    step = max(gap, .13); rows = 5 if what in ('pottery', 'clay') else 4; tall = {'pottery': .125, 'grain': .11, 'wool': .1, 'cloth': .104, 'clay': .082, 'wine': .2, 'oil': .165, 'beer': .15, 'brick': .088, 'bronze': .108}[what]
    for h in range(f):
        for r in range(rows - h):
            for k, x in enumerate(X[: n - h]):
                u = x + h * gap / 2; y = .07 + (r + h / 2) * step; good(m, what, u, y, h * tall, 1.05, k + (r * 2 + h) * (what != 'cloth'))
                if what == 'cloth': good(m, what, u, y, h * tall + .052, 1.05, k)

def open_hall(m, R, z0, eave, wall, foot, posts='wood'):
    """Two end walls, a wall in the middle, and posts on stone feet in front and behind."""
    x0, y0, x1, y1 = R; mid = (y0 + y1) / 2; t = .05; w = (x1 - x0) / 3
    for x in (x0, x1 - t): m.box(x, y0, z0, x + t, y1, eave, wall); m.box(x - .012, y0 - .012, z0, x + t + .012, y1 + .012, z0 + .14, foot)
    m.box(x0 + t, mid - .02, z0, x1 - t, mid + .02, eave, wall); m.box(x0 + t, mid - .028, z0, x1 - t, mid + .028, z0 + .14, foot); [m.box(x0 + w * k - .018, y0 + .1, z0, x0 + w * k + .018, y1 - .1, z0 + .3, wall) for k in (1, 2)]
    for k in range(4):
        x = min(max(x0 + w * k, x0 + .035), x1 - .035)
        for y in (y0 + .035, y1 - .035):
            m.box(x - .05, y - .05, z0, x + .05, y + .05, z0 + .09, 'stone'); m.box(x - .032, y - .032, z0 + .09, x + .032, y + .032, eave, posts)
            for s in (-1, 1):
                if 0 < k + (s > 0) < 4: m.rod((x, y, eave - .15), (x + s * .13, y, eave - .02), .014, None, posts, 5)
    for y in (y0 + .035, y1 - .035): m.box(x0, y - .035, eave - .035, x1, y + .035, eave, posts)

STORE = (-1.42, .02, 1.42, 1.36); PADS = (-.95, 0, .95)
def store_hall(m, z): open_hall(m, STORE, z, .7, 'lime', 'red'); m.gable(*STORE, .7, .36, 'x', 'lime', .07)
def store(m, f, v): # an open hall with three bays, and three places in the yard: together 24 loads
    m.ground(3, 'gravel', .03); m.box(STORE[0] - .03, STORE[1] - .05, 0, STORE[2] + .03, STORE[3] + .05, .05, 'stone'); store_hall(m, .05)
    for s in 'rl': m.window(STORE, s, .67, .42, .16, .15, None, 'woodL')
    for x in PADS: m.box(x - .43, -1.22, 0, x + .43, -.3, .03, 'pave'); [m.box(x - .45, y, 0, x + .45, y + .03, .055, 'stone') for y in (-1.25, -.3)]
    for x in (-1.43, -.475, .475, 1.43): m.box(x - .022, -1.25, 0, x + .022, -.27, .11, 'wood'); m.box(x - .035, -1.29, 0, x + .035, -1.22, .2, 'woodD')
    m.pole(1.2, -.13, .55, .016); m.rod((1.02, -.13, .53), (1.38, -.13, .53), .012, None, 'bronzeL', 6) # a pair of scales
    for x in (1.04, 1.36): m.rod((x, -.13, .53), (x, -.13, .32), .005, None, 'rope', 4); m.turn(x, -.13, .27, [(.03, 0), (.075, .03), (.065, .035)], 'bronzeL', 10)
    for i in range(3): m.basket(-1.3 + i * .15, -.14 - (i % 2) * .05, 0, 1.1)
def store_goods(what):
    def draw(m, f, v): # v = the place: 0 to 2 in the hall from the left, 3 to 5 in the yard
        if v < 3:
            store(m, 1, 0); m.cover('lit'); x = (v - 1) * (STORE[2] - STORE[0]) / 3
            for y, turn in ((STORE[1] + .06, 0), (STORE[3] - .06, math.pi)): m.at(x, y, .05, turn); stock(m, what, f)
        else: store_hall(m, 0); m.cover('shade'); m.at(PADS[v - 3], -1.16, .03); stock(m, what, f, False) # the hall only, so that shade can fall on the yard
        m.at()
    return draw

GRANARY = (-1.26, -.5, 1.26, 1.22)
def granary(m, f, v): # dry and cool: the floor stands on short pillars, the wind goes under it. The front and the back are open
    m.ground(3, 'gravel', .05); R = GRANARY; b, h = .17, .98; m.box(R[0] + .12, R[1] + .12, 0, R[2] - .12, R[3] - .12, b, 'dark')
    for i in range(8):
        for j in range(6):
            if i in (0, 7) or j in (0, 5): x, y = R[0] + .07 + i * 2.38 / 7, R[1] + .07 + j * 1.58 / 5; m.box(x - .06, y - .06, 0, x + .06, y + .06, b, 'stone')
    m.box(R[0] - .03, R[1] - .03, b, R[2] + .03, R[3] + .03, b + .05, 'stone'); z, top = b + .05, .76; mid = (R[1] + R[3]) / 2; w = (R[2] - R[0]) / 3
    for x in (R[0], R[2] - .06): m.box(x, R[1], z, x + .06, R[3], h, 'cream')
    m.box(R[0], mid - .02, z, R[2], mid + .02, h, 'cream'); [m.box(R[0] + w * k - .02, R[1] + .06, z, R[0] + w * k + .02, R[3] - .06, z + .34, 'cream') for k in (1, 2)]
    for y in (R[1], R[3] - .06):
        m.box(R[0], y, top, R[2], y + .06, h, 'cream')
        for k in range(4): x = min(max(R[0] + w * k, R[0] + .08), R[2] - .08); m.box(x - .08, y - .012, z, x + .08, y + .072, h - .04, 'brick'); m.box(x - .1, y - .025, z, x + .1, y + .085, z + .06, 'stone')
        for k in range(3): x = R[0] + w * (k + .5); m.box(x - w / 2 + .08, y - .01, top - .03, x + w / 2 - .08, y + .07, top + .01, 'woodL'); m.box(x - .1, y - .004, .83, x + .1, y + .064, .91, 'dark'); [m.box(x - .1, y - .012, .845 + q * .03, x + .1, y + .072, .857 + q * .03, 'woodL') for q in range(2)] # a beam, and a vent above it
    m.box(R[0] - .02, R[1] - .02, h - .04, R[2] + .02, R[3] + .02, h, 'trim')
    for s in 'rl':
        for t in (.04, .6, 1.12, 1.68): m.on(R, s, t - .045, t + .045, z, h - .04, 0, .03, 'brick')
        for t in (.32, .86, 1.4): m.on(R, s, t - .1, t + .1, .62, .79, 0, .008, 'dark'); [m.on(R, s, t - .1, t + .1, .65 + k * .05, .67 + k * .05, .005, .02, 'woodL') for k in range(3)]; m.on(R, s, t - .12, t + .12, .595, .62, 0, .03, 'trim')
    m.gable(*R, h, .5, 'x', 'cream', .1); L = (-1.02, .18, 1.02, .54); m.box(*L[:2], h + .3, *L[2:], h + .6, 'wood') # a raised strip on the roof lets warm air out
    for i in range(11): m.box(-.98 + i * .18, .17, h + .47, -.86 + i * .18, .55, h + .56, 'dark')
    m.gable(*L, h + .6, .13, 'x', 'wood', .05); m.box(R[0], -.86, 0, R[2], R[1], z, 'stone'); m.box(R[0] - .02, -.88, z - .02, R[2] + .02, R[1], z + .01, 'trim') # the platform for the carts
    for i in range(4): m.box(-.3, -.88 - (i + 1) * .075, 0, .3, -.88 - i * .075, z * (4 - i) / 4.6, 'stone2')
    m.dome(1.02, -1.14, 0, .18, 'wheat', .5, 14); m.dome(.92, -1.2, 0, .11, 'wheatL', .5, 12); m.cyl(1.24, -1.0, 0, .13, .075, None, 'woodL', 12); m.cyl(1.24, -1.0, .11, .135, .062, None, 'wheat', 12); m.rod((.8, -1.3, .01), (1.04, -1.08, .2), .01, None, 'wood', 5); [m.basket(-1.18 + k * .18, -1.12 - (k % 2) * .08, 0, 1.15) for k in range(3)] # grain, the measure, baskets
    m.turn(.5, -1.2, 0, [(.03, 0), (.036, .03), (.028, .07), (.012, .085)], 'fur', 8); m.ball(.5, -1.225, .1, .024, 'fur', 1, 7); m.rod((.5, -1.17, .01), (.57, -1.15, .015), .008, None, 'fur', 5) # the cat, on duty
def granary_goods(what):
    def draw(m, f, v): # v = the bay, 0 to 2 from the left
        granary(m, 1, 0); m.cover('lit'); x = (v - 1) * (GRANARY[2] - GRANARY[0]) / 3
        for y, turn in ((GRANARY[1] + .08, 0), (GRANARY[3] - .08, math.pi)): m.at(x, y, .22, turn); stock(m, what, f, True, .62)
        m.at(x, GRANARY[1] - .19, .23); [good(m, what, (k - 1) * .17, (k % 2) * .05 - .02, 0, 1.1, k) for k in range(f)]; m.at() # the last loads stand on the platform
    return draw

def vine(m, x0, y0, x1, y1, z=.6): # a frame of poles with vine leaves on it
    for x in (x0, x1): [m.pole(x, y, z, .016, 'wood') for y in (y0, y1)]; m.rod((x, y0 - .05, z), (x, y1 + .05, z), .014, None, 'woodL', 5)
    n = max(2, round((x1 - x0) / .16)); [m.rod((x0 + (x1 - x0) * i / n, y0 - .04, z + .02), (x0 + (x1 - x0) * i / n, y1 + .04, z + .02), .008, None, 'woodL', 4) for i in range(n + 1)]
    for i in range(int((x1 - x0) * (y1 - y0) * 130)): m.leaves(m.r.uniform(x0, x1), m.r.uniform(y0, y1), z + .04 + m.r.uniform(-.01, .03), .06, ('leafB', 'leafA', 'leafC'), .5, 14, .034)
    for i in range(6): m.ball(x0 + (x1 - x0) * (i + .5) / 6, m.r.uniform(y0, y1), z - .04, .024, 'wine', 1.3, 6)

WHEEL = (.2, -.42)
def kiln(m, f, v): # f: 1 in order, 2 with bare racks. Always cold: the fire is kiln_fire. An open yard behind a low wall
    m.ground(2, 'earth', .03); potters_kiln(m, -.43, .42, .45, 1, 'daub'); fx, fy = -.43, .42 - .45 * 1.3
    m.box(fx - .1, fy - .02, .014, fx + .1, fy - .006, .17, 'soot'); m.box(fx - .1, fy - .1, 0, fx + .1, fy - .02, .016, 'soot')
    for a, b, h in (((-.94, .94), (.94, .94), .3), ((.94, .94), (.94, -.3), .3), ((-.94, -.94), (-.94, -.25), .22), ((-.94, -.94), (-.5, -.94), .22)): m.lowwall(a, b, h, 'cream'); m.box(min(a[0], b[0]) - .04, min(a[1], b[1]) - .04, 0, max(a[0], b[0]) + .04, max(a[1], b[1]) + .04, .1, 'red')
    pots = f < 2; vine(m, .2, .5, .84, .8, .68); rack(m, .16, .68, .82, 3, ('cream2', 'flour'), 6 * pots); m.at(.76, .08, 0, math.pi / 2); rack(m, -.3, 0, .3, 3, ('cream2', 'cream2', 'bankL'), 5 * pots); m.at() # pale pots that dry
    if pots:
        m.logs(-.9, -.02, -.62, 3, 3, .034)
        m.plates(.62, -.86, 0, 6, 1.1)
        m.plates(.77, -.84, 0, 4, 1.1)
        m.dome(-.07, -.82, .05, .13, 'bank', .8, 10)
    m.box(-.24, -.92, .0, .1, -.72, .07, 'stone2')
    for i in range(5 if pots else 2):
        x, y = -.801 + (i%3)*.204, -.785 + (i//3)*.184
        k = (1.51, 2.03, 1.41, 1.08, 1.36)[i]
        glaze = ('clay', 'samian', 'stripBlue', 'cream2', 'samian')[i]
        fronts.painted(m, x, y, 0, k, glaze, 'stripGold' if i == 2 else 'selvedge')
    put(m, turnpot, *WHEEL, .012, p=0, man=False)
def kiln_fire(m, f, v): # the mouth looks away on two sides, but the glow in the chimney shows from all four
    inside(m, kiln); x, y = -.43, .42; fy = y - .45 * 1.3; m.box(x - .1, fy - .03, .014, x + .1, fy - .022, .17, 'fire'); m.turn(x, fy - .055, .02, [(.075, 0), (.05, .06), (.012, .15)], 'fire', 7); m.cyl(x, y, .794, .797, .064, None, 'fire', 12)
def kiln_cover(m, f, v): # the player stopped the work: a cloth is tied over the wheel
    inside(m, kiln); x, y = WHEEL; y -= .15; m.turn(x, y, 0, [(.23, .025), (.19, .13), (.14, .23), (.04, .26)], 'clothB', 12); m.turn(x, y, 0, [(.216, .085), (.197, .13)], 'linen', 12); m.turn(x, y, 0, [(.159, .205), (.147, .23)], 'rope', 12); m.ball(x, y, .28, .04, 'clothB', 1, 8)
def kiln_work(m, f, v): inside(m, kiln); put(m, turnpot, *WHEEL, .012, p=(f - 1) / 6)

# ---- the potter's family: one plot that grows. The kiln, the yard and the house keep their places in all four pictures ----
def potters_kiln(m, x, y, r, state, skin=None): # state: 0 cold and broken, 1 mended, 2 in good order. skin = plaster of clay
    k = skin or ('brickD' if state < 2 else 'brick'); h = r * .55; m.cyl(x, y, 0, h, r * 1.04, r, 'brickD', 20)
    if state == 0: # the top has fallen in
        n = 26; high = lambda a: h + r * (.16 + .62 * max(0, .5 + .5 * math.cos(a - 1.9)) ** .8) # highest at the back, fallen in at the front
        P = lambda a, z, q=1: (x + q * r * math.cos(min(1.2, (z - h) / r)) * math.cos(a), y + q * r * math.cos(min(1.2, (z - h) / r)) * math.sin(a), z)
        for i in range(n):
            a, b = i * 2 * math.pi / n, (i + 1) * 2 * math.pi / n; top = high((a + b) / 2) + m.r.uniform(-.035, .035); k0 = (h * 2 + top) / 3; k1 = (h + top * 2) / 3
            for z0, z1 in ((h, k0), (k0, k1), (k1, top)): m.add([P(a, z0), P(b, z0), P(b, z1), P(a, z1), P(a, z0, .82), P(b, z0, .82), P(b, z1, .82), P(a, z1, .82)], [(0, 1, 2, 3)], 'brickD'); m.add([P(a, z0, .82), P(b, z0, .82), P(b, z1, .82), P(a, z1, .82)], [(0, 3, 2, 1)], 'soot')
            m.add([P(a, top), P(b, top), P(b, top, .82), P(a, top, .82)], [(0, 1, 2, 3)], 'brick'); m.add([P(a, h), P(b, h), P(b, top), P(a, top), P(a, h, .82), P(b, h, .82), P(b, top, .82), P(a, top, .82)], [(0, 4, 7, 3), (1, 2, 6, 5)], 'brickD')
        m.cyl(x, y, h, h + .03, r * .9, None, 'soot', 16)
        for i in range(8): a = -1.9 + i * .33; q = r * m.r.uniform(1.12, 1.4); m.at(x + q * math.cos(a), y + q * math.sin(a), 0, a * 3); m.box(-.05, -.03, 0, .05, .03, .045, 'brick')
        m.at()
    else:
        m.dome(x, y, h, r * .97, k, .95, 20); m.cyl(x, y, h + r * .78, h + r * 1.2, r * .27, r * .22, 'brickD', 12); m.cyl(x, y, h + r * 1.19, h + r * 1.21, r * .16, None, 'dark', 10); m.cyl(x, y, h, h + .022, r * .985, None, 'stone' if state == 2 else 'soot', 20)
    w = r * .36; f = y - r * 1.3 # the mouth of the fire looks to the street
    m.box(x - w, f, 0, x + w, y - r * .6, r * .62, 'brick'); m.box(x - w - .02, f - .015, r * .62, x + w + .02, y - r * .6, r * .7, 'stone' if state else 'brickD'); m.box(x - w * .55, f - .008, .015, x + w * .55, f + .02, r * .46, 'dark')
    if state: m.box(x - w * .42, f - .014, .015, x + w * .42, f, r * .17, 'fire'); m.box(x - w * .6, f - .1, 0, x + w * .6, f - .01, .012, 'soot')

def wheel(m, x, y): # the potter's wheel with a pot on it, and a stool
    m.cyl(x, y, 0, .035, .075, None, 'woodD', 12); m.cyl(x, y, .03, .12, .018, None, 'wood', 6); m.cyl(x, y, .12, .14, .07, None, 'woodL', 12); m.jar(x, y, .14, .62, 'bankL'); m.box(x + .11, y - .03, 0, x + .18, y + .04, .08, 'wood')

def rack(m, x0, y, x1, levels, goods, n=5): # shelves with pots that dry
    for x in (x0, x1): m.pole(x, y - .05, .12 + levels * .13, .011); m.pole(x, y + .05, .12 + levels * .13, .011)
    for k in range(levels):
        z = .09 + k * .13; m.box(x0 - .02, y - .065, z, x1 + .02, y + .065, z + .014, 'woodL')
        for i in range(n): X = x0 + .03 + (x1 - x0 - .06) * i / (n - 1); g = goods[(i + k) % len(goods)]; m.plates(X, y, z + .014, 3, .7, g) if (i + k) % 3 == 0 else m.jar(X, y, z + .014, .52, g)

def family(m, f, v):
    H = (-.02, .2, 1.24, 1.18); K = (-.82, .72); m.tiles = ('tileA', 'tileB', 'tileC', 'tileD') if f == 2 else m.tiles
    if f == 1: # a cold kiln and a poor house
        m.ground(3, 'earth', .22); R = (.08, .24, 1.12, 1.08); h = .34; m.box(*R[:2], 0, *R[2:], h, 'daub'); potters_kiln(m, *K, .4, 0)
        for i in range(6): t = R[0] + i * 1.04 / 5; m.pole(t, R[1] - .008, h, .012); m.pole(t, R[3] + .008, h, .012)
        m.thatch(*R, h, .4); m.on(R, 'f', .3, .5, 0, .29, 0, .012, 'dark'); m.on(R, 'f', .43, .5, 0, .28, .01, .025, 'wood'); m.window(R, 'r', .42, .16, .1, .09, None, 'wood'); m.window(R, 'l', .42, .16, .1, .09, None, 'wood')
        for x, y, z in ((-1.22, -.95, .4), (-.62, -.95, .4), (-1.22, -.45, .46), (-.62, -.45, .2)): m.rod((x, y, 0), (x + .02, y, z), .016, None, 'woodD', 5) # what is left of a shed
        m.rod((-1.24, -.95, .38), (-.6, -.95, .4), .013, None, 'wood', 5); m.rod((-1.22, -.97, .38), (-1.2, -.43, .45), .013, None, 'wood', 5); m.rod((-.62, -.45, .2), (-.42, -.7, .01), .013, None, 'wood', 5)
        m.jar(-1.0, -.72, 0, 1.1); m.turn(-.8, -.7, 0, [(.02, 0), (.05, .05), (.045, .05)], 'clay', 9); m.at(-.75, -.86, .045, .6); m.rod((0, -.08, 0), (0, .06, 0), .045, .02, 'clay', 8); m.at()
        for i in range(9): a, q = m.r.uniform(0, 6.3), m.r.uniform(0, .17); m.at(-.35 + q * math.cos(a), -.2 + q * math.sin(a), 0, a); m.box(-.025, -.015, 0, .025, .015, .02, 'clay') # broken pots
        m.at(); m.logs(.86, -.32, 1.16, 3, 1); m.fence((.35, -1.2), (1.2, -1.2), .16, 'wood', 1, .21); m.rod((-.2, -1.22, .03), (.3, -1.14, .02), .011, None, 'wood', 5); m.basket(.3, .04, 0, .9)
        for x, y, r in ((-1.28, .3, .08), (-.4, 1.2, .1), (-1.2, 1.1, .09), (1.25, -.7, .07), (-.45, .3, .06), (-1.25, -1.2, .07)): m.bush(x, y, r, ('leafB', 'oliveB', 'leafA'))
    if f == 2: # a working yard
        m.ground(3, 'earth', .12); R = H; h = .4; m.box(*R[:2], 0, *R[2:], h, 'mud'); m.box(R[0] - .015, R[1] - .015, 0, R[2] + .015, R[3] + .015, .11, 'stone2'); potters_kiln(m, *K, .42, 1)
        m.gable(*R, h, .28, 'x', 'mud'); m.door(R, 'f', .34, .19, .32, 'wood', 'woodD'); m.window(R, 'f', .86, .19, .13, .14, 'green', 'wood'); m.window(R, 'r', .5, .2, .11, .13, None, 'wood'); m.window(R, 'l', .5, .2, .11, .13, None, 'wood'); m.window(R, 'b', .4, .2, .11, .13, None, 'wood'); m.window(R, 'b', .9, .2, .11, .13, None, 'wood')
        m.box(.9, .76, .5, 1.06, .92, .8, 'brickD'); m.box(.87, .73, .8, 1.09, .95, .83, 'stone2'); m.box(.94, .8, .825, 1.02, .88, .835, 'dark')
        m.thatch(-1.24, -.98, -.56, -.42, .4, .16, 'x', 'wood', .06, layers=3); [m.pole(x, y, .4, .016) for x in (-1.22, -.58) for y in (-.96, -.44)]; wheel(m, -1.02, -.7); m.jar(-.7, -.56, 0, 1.0, 'bankL')
        rack(m, -.32, -.36, .24, 2, ('bankL', 'clay', 'bank')); [m.box(-.38, -.8 - i * .17, .02, .3, -.7 - i * .17, .04, 'woodL') for i in (0, 1)]; [m.plates(-.32 + i * .11, -.75 - k * .17, .04, 1, .85, ('bankL', 'bank')[k]) for i in range(6) for k in (0, 1)]; m.logs(.62, -.32, 1.16, 5, 3); m.dome(.86, -.82, 0, .2, 'bank', .55, 12); m.dome(1.02, -.72, 0, .12, 'bankL', .6, 10); m.basket(.62, -.92, 0, 1, 'bankL')
        for i in range(5): m.jar(-.36 + i * .12, -1.2, 0, .85, 'samian' if i % 2 else 'clay')
        m.fence((.45, -1.3), (1.3, -1.3), .17); m.fence((1.3, -1.3), (1.3, -.1), .17); m.bush(-1.28, .25, .07); m.bush(-.42, 1.24, .09); m.jar(1.22, .08, 0, 1.1)
    if f == 3: # a tidy shop
        m.ground(3, 'gravel', .05); R = H; h = .44; m.box(*R[:2], 0, *R[2:], h, 'lime'); m.box(R[0] - .012, R[1] - .012, 0, R[2] + .012, R[3] + .012, .12, 'red'); potters_kiln(m, *K, .42, 2); m.gable(*R, h, .28, 'x', 'lime')
        W = (.42, -.72, 1.24, .22); m.box(*W[:2], 0, *W[2:], h, 'lime'); m.box(W[0] - .012, W[1] - .012, 0, W[2] + .012, W[3], .12, 'red'); m.gable(W[0], W[1], W[2], .6, h, .24, 'y', 'lime', .06)
        m.on(W, 'f', .1, .72, 0, .36, 0, .012, 'dark'); m.on(W, 'f', .08, .74, .36, .4, 0, .03, 'wood'); m.box(.5, -.86, 0, 1.0, -.74, .15, 'stone'); m.box(.49, -.87, .15, 1.01, -.73, .17, 'trim')
        for i in range(4): m.plates(.56 + i * .125, -.8, .17, (5, 3, 6, 4)[i], .85)
        m.awning(W, 'f', .41, .86, .43, .2, 'red'); m.window(W, 'r', .45, .2, .12, .14, 'green'); m.window(R, 'r', .62, .2, .12, .14, 'green'); m.door(R, 'f', .2, .18, .33, 'green'); m.window(R, 'l', .5, .2, .11, .14, 'green'); m.window(R, 'b', .35, .2, .11, .14, 'green'); m.window(R, 'b', .9, .2, .11, .14, 'green'); m.window(W, 'l', .45, .2, .12, .14, 'green')
        m.pole(.3, -1.2, .62, .018); m.rod((.3, -1.2, .6), (.3 + .3, -1.2, .6), .012, None, 'woodD', 5); m.box(.36, -1.212, .34, .6, -1.188, .56, 'trim'); m.rod((.48, -1.222, .45), (.48, -1.178, .45), .075, None, 'samian', 14); m.rod((.48, -1.228, .45), (.48, -1.172, .45), .035, None, 'red', 10) # the sign: a red plate
        m.lean(-1.28, -1.0, -.5, -.42, .36, .5, 'f'); rack(m, -1.18, -.52, -.62, 2, ('bankL', 'clay')); wheel(m, -1.0, -.8); m.box(-.62, -.95, 0, -.54, -.7, .12, 'woodL')
        for i in range(3): m.plates(-.38 + i * .15, -.95, .1, (7, 5, 6)[i], 1)
        m.box(-.46, -1.02, .07, 0.0, -.88, .1, 'woodL'); m.box(-.43, -.99, 0, -.38, -.91, .07, 'wood'); m.box(-.08, -.99, 0, -.03, -.91, .07, 'wood')
        m.logs(-.4, .96, -.12, 4, 3); m.lowwall((-1.36, -1.36), (-.1, -1.36), .15, 'cream'); m.lowwall((-1.36, -1.36), (-1.36, 1.36), .15, 'cream'); m.jar(1.12, -.86, 0, 1.4, 'samian'); m.bush(.2, .1, .08, ('leafB', 'flower', 'leafC')); m.bush(-1.18, .12, .08); m.jar(.3, -.3, 0, 1.1)
    if f == 4: # a painted house
        m.ground(3, 'pave', 0, .015, .03); R = (H[0], .1, H[2], 1.24); h = .8; m.box(*R[:2], 0, *R[2:], h, 'rose'); m.box(R[0] - .014, R[1] - .014, 0, R[2] + .014, R[3] + .014, .15, 'red'); m.box(R[0] - .02, R[1] - .02, .43, R[2] + .02, R[3] + .02, .465, 'trim'); m.box(R[0] - .02, R[1] - .02, h - .035, R[2] + .02, R[3] + .02, h, 'trim'); m.hip(*R, h, .28); potters_kiln(m, *K, .42, 2)
        for x in (R[0], R[2]):
            for y in (R[1], R[3]): m.box(x - .035, y - .035, .15, x + .035, y + .035, h, 'trim')
        for t in (.22, .63, 1.04): m.window(R, 'f', t, .53, .12, .16, 'green'); m.window(R, 'b', t, .53, .12, .16, 'green')
        for t in (.3, .84): m.window(R, 'r', t, .53, .12, .16, 'green'); m.window(R, 'l', t, .53, .12, .16, 'green'); m.window(R, 'r', t, .2, .1, .13); m.window(R, 'b', t + .1, .2, .1, .13)
        P = (.18, -.56, 1.04, .1); m.box(P[0] - .04, P[1] - .04, 0, P[2] + .04, P[3], .05, 'stone'); m.box(P[0] + .12, P[1] - .12, 0, P[2] - .12, P[1] - .04, .028, 'stone') # the portico
        for x in (.24, .48, .74, .98): m.column(x, -.5, .05, .42, .034)
        for x in (.24, .98): m.column(x, -.18, .05, .42, .034)
        m.box(P[0], P[1], .42, P[2], P[3], .47, 'trim'); m.gable(P[0], P[1], P[2], P[3], .47, .2, 'y', 'cream2', .05); m.rod((.61, P[1] - .012, .535), (.61, P[1], .535), .05, None, 'samian', 12)
        m.on(R, 'f', .1, .42, .17, .4, 0, .008, 'yellow'); m.on(R, 'f', .84, 1.16, .17, .4, 0, .008, 'yellow'); m.on(R, 'f', .16, .36, .2, .37, .005, .012, 'red'); m.on(R, 'f', .9, 1.1, .2, .37, .005, .012, 'red'); m.door(R, 'f', .63, .22, .36, 'wine', 'marble')
        m.lean(-1.28, -.42, -.62, .1, .4, .54, 'f'); rack(m, -1.18, -.04, -.72, 2, ('samian', 'clay')); wheel(m, -1.06, -.24) # the workshop is small now
        m.lowwall((-1.38, -1.38), (.28, -1.38), .17, 'cream2'); m.lowwall((.94, -1.38), (1.38, -1.38), .17, 'cream2'); m.lowwall((-1.38, -1.38), (-1.38, 1.38), .17, 'cream2'); m.lowwall((1.38, -1.38), (1.38, -.6), .17, 'cream2'); [m.box(x - .05, -1.43, 0, x + .05, -1.33, .3, 'trim') for x in (.3, .92)]; [m.ball(x, -1.38, .33, .035, 'samian', 1, 8) for x in (.3, .92)]
        for a, b in ((-1.22, -.72), (-.52, .1)): m.box(a, -1.22, .01, b, -.62, .03, 'soil'); m.box(a, -1.22, .01, b, -1.17, .1, 'leafB'); m.box(a, -.67, .01, b, -.62, .1, 'leafB')
        m.cypress(-1.1, -.92, .8, .085); m.cypress(-.84, -.92, .7, .075); [m.bush(-.4 + i * .2, -.92 + (i % 2) * .08, .07, ('leafB', ('flower', 'flowerW', 'yellow')[i % 3], 'leafC')) for i in range(3)]; m.box(1.05, -1.02, 0, 1.21, -.86, .16, 'marble'); m.turn(1.13, -.94, .16, [(.03, 0), (.034, .1), (.05, .17), (.02, .2)], 'bronzeL', 8); m.ball(1.13, -.94, .385, .032, 'bronzeL', 1, 8)
        m.logs(-.4, .96, -.12, 4, 3); m.plates(.1, -.62, 0, 6, 1); m.jar(.98, -.62, 0, 1.3, 'samian')

def claypit(m, f, v): # a real pit: it goes below the ground, and "hold" hides what the ground hides
    N = 28; J = [m.r.uniform(-.045, .045) for _ in range(N)]; J = [(J[i - 1] + J[i] * 2 + J[(i + 1) % N]) / 4 for i in range(N)]
    def line(r, z, dx=0, dy=0): # a rounded square with small bays
        P = []
        for i in range(N): a = i * 2 * math.pi / N; c, s = math.cos(a), math.sin(a); q = r / max(abs(c) ** 3 + abs(s) ** 3, .01) ** (1 / 3) * .94 + J[(i * 3) % N] * 1.3; P.append((dx + q * c, dy + q * s, z))
        return P
    def band(A, B, mt): n = len(A); m.add(A + B, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mt)
    edge = [];
    for i in range(N): a = i * 2 * math.pi / N; c, s = math.cos(a), math.sin(a); q = 1 / max(abs(c), abs(s)); edge.append((c * q, s * q))
    out = [(x * (.95 - abs(J[i]) * 1.6), y * (.95 - abs(J[i]) * 1.6), .012) for i, (x, y) in enumerate(edge)]
    L = [line(.76, .012), line(.73, -.15), line(.56, -.16, .05, -.04), line(.53, -.31, .05, -.04), line(.36, -.32, .1, -.08), line(.33, -.42, .1, -.08)]
    band(out, L[0], 'earth'); band([(x, y, 0) for x, y, _ in out], out, 'earth'); band(L[0], L[1], 'bank'); band(L[1], L[2], 'bankL'); band(L[2], L[3], 'bank'); band(L[3], L[4], 'bankL'); band(L[4], L[5], 'bankD'); m.add(L[5], [tuple(range(N))], 'bankD')
    W = line(.31, -.405, .13, -.1); m.add(W, [tuple(range(N))], 'mudwater'); band([(x * 3, y * 3, -.003) for x, y in edge], [(x, y, -.003) for x, y, _ in L[0]], 'hold')
    for i in range(16): a = m.r.uniform(0, 6.3); q = m.r.uniform(.6, .68); m.ball(q * math.cos(a), q * math.sin(a), -.15, m.r.uniform(.02, .035), 'bankD', .7, 6) # clods
    m.ladder((-.32, .3, -.16), (-.36, .74, .1), .05, 5); m.ladder((.05, .16, -.32), (.02, .5, -.08), .045, 4)
    for x, y, z, k in ((-.5, -.55, -.15, 1), (-.36, -.6, -.15, .9), (.62, .42, -.15, 1), (-.32, -.1, -.3, .9)): m.basket(x, y, z, k, 'bankL')
    m.dome(-.72, .8, 0, .17, 'bank', .8, 10); m.dome(-.52, .86, 0, .1, 'bankL', .8, 10); m.basket(-.84, .55, 0, 1, 'bankL'); m.basket(-.86, .4, 0, 1)
    T = (.62, .3, .78); m.rod((.88, .06, 0), T, .022, .016, 'wood', 7); m.rod((.88, .56, 0), T, .022, .016, 'wood', 7); m.rod(T, (.9, .84, .02), .01, None, 'rope', 4) # a pole with a rope lifts the baskets
    m.rod((-.62, -.2, -.15), (-.66, -.16, .14), .009, None, 'woodL', 5); m.box(-.65, -.23, -.16, -.58, -.18, -.06, 'iron'); m.rod((.5, -.62, -.15), (.56, -.66, .12), .009, None, 'woodL', 5)
    m.bush(.86, .86, .06); m.bush(-.88, -.84, .05, ('oliveB', 'oliveA', 'leafA'))

def forester(m, f, v):
    m.ground(2, 'earth', .16)
    # Fire takes its window and eave positions directly from this rectangle,
    # before the mesh is drawn. Keep both in yard coordinates.
    R = (-.72, .12 + CABIN_SHIFT, .22, .8 + CABIN_SHIFT)
    h = .36; m.box(*R[:2], 0, *R[2:], .05, 'stone2'); n = 7 # a hut of round wood
    for i in range(n):
        z = .07 + i * .045; e = .05 * (i % 2)
        for y in (R[1], R[3]): m.rod((R[0] - .05, y, z), (R[2] + .05, y, z), .025, None, ('wood', 'bark')[i % 2], 7)
        for x in (R[0], R[2]): m.rod((x, R[1] - .05, z + .02), (x, R[3] + .05, z + .02), .025, None, ('bark', 'wood')[i % 2], 7)
    m.box(R[0] + .01, R[1] + .01, .04, R[2] - .01, R[3] - .01, h, 'woodD'); m.on(R, 'f', .3, .5, 0, .28, .02, .03, 'dark'); m.on(R, 'f', .28, .31, 0, .3, .02, .04, 'woodL'); m.on(R, 'f', .49, .52, 0, .3, .02, .04, 'woodL'); m.on(R, 'f', .28, .52, .28, .31, .02, .04, 'woodL')
    m.thatch(*R, h, .3, 'x', 'wood', .1, ('shingle', 'shingleD'), 6); m.window(R, 'r', .34, .17, .1, .1, None, 'woodL')
    m.logs(-.86, -.78, .1, 4, 3, .052) # trunks with fresh ends
    # The saw and trestle stand clear of the cabin. Stack the low boards
    # between the saw and the chopping block, away from the long handles.
    for x in (.413, .824):
        for d in (-1, 1):
            m.rod((x,.59+d*.153,0), (x,.59-d*.106,.366), .029, .025, 'woodD', 6)
        m.rod((x-.04,.59,.202), (x+.04,.59,.202), .031, None, 'cut', 7)
        m.rod((x,.517,.212), (x,.663,.212), .029, None, 'rope', 7)
    m.rod((.299,.59,.317), (.96,.59,.317), .081, .087, 'bark', 10)
    for x in (.293, .954):
        m.rod((x,.59,.317), (x+.014,.59,.317), .069, None, 'cut', 10)
    m.box(.578,.254,.322,.606,.93,.392,'steel')
    for y in (.31, .874):
        m.rod((.592,y,.291), (.592,y,.759), .025, None, 'woodD', 7)
        m.rod((.592,y,.675), (.592,y,.789), .027, None, 'cut', 7)
    m.rod((.592,.301,.64), (.592,.883,.64), .034, None, 'woodL', 7)
    m.rod((.592,.306,.743), (.592,.877,.743), .012, None, 'rope', 6)
    m.dome(.57, .64, 0, .06, 'straw', .3, 9); m.dome(.62, .5, 0, .05, 'straw', .3, 9)
    for i in range(5):
        for j in range(3): m.box(.42 + j * .1, -.34, i * .035, .5 + j * .1, .16, i * .035 + .028, 'woodL' if (i + j) % 3 else 'wood')
    m.cyl(.613,-.659,0,.183,.124,.11,'bark',11)
    m.cyl(.613,-.659,.182,.194,.099,None,'cut',11)
    m.rod((.61,-.659,.242),(.893,-.557,.536),.023,None,'cut',7)
    m.box(.551,-.689,.18,.661,-.625,.281,'iron')
    for x, y in ((.42, -.82), (.85, -.4), (-.86, -.3)): m.cyl(x, y, 0, .06, .055, .05, 'bark', 9); m.cyl(x, y, .06, .064, .045, None, 'cut', 9)
    for i in range(7): m.rod((.72 + m.r.uniform(-.06, .06), -.85 + i * .025, .02 + (i % 2) * .03), (.92, -.85 + i * .025, .02 + (i % 2) * .03), .016, None, 'woodL', 5)
    m.bush(-.8, .62, .07); m.bush(.9, .92, .06, ('oliveB', 'oliveA', 'leafA'))

def mill(m, x, y, turn=0): # an hourglass of black stone on a cone, with a beam to push
    m.cyl(x, y, 0, .06, .17, .16, 'stone2', 14); m.cyl(x, y, .055, .07, .15, None, 'flour', 14); m.turn(x, y, .06, [(.115, 0), (.105, .05), (.055, .13), (.1, .23), (.105, .25), (.08, .25), (.05, .2)], 'basalt', 14); c, s = math.cos(turn), math.sin(turn); m.rod((x - .27 * c, y - .27 * s, .2), (x + .27 * c, y + .27 * s, .2), .014, None, 'woodL', 6)

TABLE = (-.38, 0)
def bakery(m, f, v): # f: 1 in order, 2 with bare shelves. Always cold: the fire is bakery_fire. The front of the house is open: the baker stands at his table under the edge of the roof
    m.ground(2, 'pave', .03, .015, .06); R = (-.92, .08, .16, .9); h = .68; x0, y0, x1, y1 = R
    m.box(x0, y1 - .05, 0, x1, y1, h, 'ochre'); m.box(x0 - .012, y1 - .06, 0, x1 + .012, y1 + .012, .14, 'red'); m.box(x0 + .05, y0, 0, x1 - .05, y1 - .05, .02, 'stone2')
    for x in (x0, x1 - .05): m.box(x, y0, 0, x + .05, y1, h, 'ochre'); m.box(x - .012, y0 - .012, 0, x + .062, y1 + .012, .14, 'red')
    m.box(x0, y0, h - .05, x1, y0 + .05, h, 'wood'); m.gable(*R, h, .3, 'x', 'ochre', .06)
    for k in range(3): # shelves with bread at the back wall
        z = .2 + k * .15; m.box(x0 + .06, y1 - .2, z, x1 - .06, y1 - .05, z + .014, 'woodL'); [m.ball(x0 + .13 + i * .115, y1 - .13, z + .04, .045, 'bread', .65, 8) for i in range(8) if (i + k) % 5 and f < 2]
    m.window(R, 'l', .4, .34, .14, .16); m.window(R, 'b', .34, .34, .14, .16); m.door(R, 'b', .78, .2, .44, 'wood'); m.window(R, 'r', .4, .34, .14, .16); m.awning(R, 'f', .9, .3, .6, .2, 'yellow')
    O = (.58, .5); m.box(.24, .14, 0, .94, .9, .18, 'brick'); m.dome(*O, .18, .33, 'cream2', .95, 18); m.box(O[0] - .15, .11, .16, O[0] + .15, .32, .42, 'brick'); m.box(O[0] - .17, .08, .42, O[0] + .17, .34, .45, 'stone'); m.box(O[0] - .1, .1, .19, O[0] + .1, .12, .36, 'dark'); m.box(O[0] - .19, 0, .14, O[0] + .19, .14, .18, 'stone') # the oven
    m.box(O[0] - .085, .092, .19, O[0] + .085, .108, .23, 'soot')
    m.box(O[0] - .07, .6, .42, O[0] + .07, .74, .78, 'brick'); m.box(O[0] - .09, .58, .78, O[0] + .09, .76, .81, 'trim'); m.box(O[0] - .04, .63, .805, O[0] + .04, .71, .815, 'dark'); m.rod((.93, -.14, .02), (.84, .11, .62), .01, None, 'woodL', 5); m.box(.81, .09, .57, .87, .11, .7, 'woodL') # the shovel for the bread
    mill(m, .16, -.62, 2.2); mill(m, .62, -.5, .5); put(m, knead, *TABLE, .012, p=0, man=False); [m.sack(x, y, 0, 1.15, 'flour') for x, y in ((-.86, -.12), (-.88, -.27), (-.76, -.2)) if f < 2]
    m.box(-.9, -.9, 0, -.42, -.68, .15, 'wood'); m.box(-.92, -.92, .15, -.4, -.66, .17, 'woodD')
    if f < 2:
        for i in range(6):
            x, y = -.83+i%3*.17, -.849+i//3*.129
            fronts.loaf(m, x, y, .219, .081)
    m.logs(.62, -.9, .92, 4, 2, .028); m.basket(-.24, -.8, 0, 1.2, 'bread' if f < 2 else None); m.jar(.42, -.86, 0, 1.3)
def bakery_fire(m, f, v): inside(m, bakery); m.box(.495, .084, .19, .665, .108, .27, 'fire'); m.turn(.58, .08, .18, [(.05, 0), (.035, .06), (.008, .13)], 'fire', 7)
def cat(m, x, y, turn, f): # sits, and now and then moves its tail
    m.at(x, y, 0, turn); m.ball(0, .02, .06, .057, 'cream2', 1.1, 8); m.ball(0, -.016, .128, .037, 'cream2', 1, 8); [m.rod((d, -.016, .15), (d * 1.3, -.016, .185), .012, .002, 'cream2', 4) for d in (-.02, .02)]; m.ball(0, -.04, .07, .026, 'white', 1.1, 6)
    P = [(.03, .05, .02), (.07, .06, .02), (.095, .03, .025)] if f == 1 else [(.03, .05, .02), (.07, .06, .05), (.075, .04, .1)]; [m.rod(a, b, .015, .012, 'cream2', 5) for a, b in zip(P, P[1:])]; m.at()
def bakery_sign(m, f, v): # at the back, where nobody sees the baker: loaves cool on a board, and a cat that knows the hour
    inside(m, bakery); m.box(-.5, .9, .3, -.02, .985, .318, 'woodL'); [m.rod((x, .9, .22), (x, .97, .3), .011, None, 'wood', 5) for x in (-.44, -.08)]; [m.ball(-.44 + i * .09, .945, .348, .04, 'bread', .72, 8) for i in range(5)]
    cat(m, -.3, .955, 2.6, f)
def bakery_work(m, f, v): inside(m, bakery); put(m, knead, *TABLE, .012, p=(f - 1) / 6)

# name: (function, size in tiles, floors or pictures, variants)
MODELS = {
    'claypit': (claypit, 2, [1], 1),
    'forester': (forester, 2, [1], 1),
    'granary': (granary, 3, [1], 1),
    **{f'granary_{g}': (granary_goods(g), 3, [1, 2, 3], 3) for g in ('grain', 'bread', 'beans', 'pork', 'fish', 'vegetables', 'barley', 'shellfish')},
    'bakery': (bakery, 2, [1, 2], 1), 'bakery_fire': (bakery_fire, 2, [1], 1), 'bakery_work': (bakery_work, 2, [1, 2, 3, 4, 5, 6], 1), 'bakery_sign': (bakery_sign, 2, [1, 2], 1),
    'family': (family, 3, [1, 2, 3, 4], 1),
    'well': (well, 1, [1], 1),
    'fountain': (fountain, 1, [1, 2, 3, 4], 1),
    'shrine': (shrine, 1, [1], 1),
    'food': (food, 1, [1, 2], 2),
    'goods': (goods, 1, [1, 2], 1),
    'yard': (yard, 2, [1], 1),
    'watch': (watch, 2, [1], 1), 'watch_top': (watch_top, 2, [1], 1),
    'baths': (baths, 3, [1], 1),
    'store': (store, 3, [1], 1),
    **{f'store_{g}': (store_goods(g), 3, [1, 2, 3], 6) for g in ('pottery', 'wood', 'clay', 'wool', 'cloth', 'wine', 'oil', 'beer', 'silver', 'brick', 'bronze', 'iron', 'salt', 'sauce')},
    'kiln': (kiln, 2, [1, 2], 1), 'kiln_fire': (kiln_fire, 2, [1], 1), 'kiln_cover': (kiln_cover, 2, [1], 1), 'kiln_work': (kiln_work, 2, [1, 2, 3, 4, 5, 6], 1),
}

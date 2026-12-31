# The house of a family that pays for the town, on 4 x 4 tiles, and the covered walk that it gives to a building at the street.
#
# A town house of one floor lies round a garden court with a small pool. Over the hall at the back stands a second floor. Two
# columns and a small gable mark its only door. It has the plaster, tufa, frieze and walnut of the Handsome house, in one calm
# line: more ground and more quiet, and not more ornament. With wine and oil in the house its shutters open (domus_open, which
# lies on the closed house). Side 0 has the door.
#
# The walk is one tile long and stands before the front of any building, whatever its size: the middle of its picture is the
# middle of a tile on the front line. So one picture serves a fountain, a shrine and the small baths.
import math
from beauty import CLIP, LEAF, clipped, on_ball, pot
from handsome import H, acroter, crest, flowers, frieze, hip_lines, limed, lamp, line, palmettes, pane
from homes import TONES
from roof_steps import family_of
from sites import basket, blocks, bricks, heap, ladder, lime_pit, logs, rough_wall, scaffold, spade, stones, tiles, trestle
import detail_fittings as detail
import public_site as trade
import civic
import yard_tools

OUT = (-1.8, -1.74, 1.8, 1.8)          # the walls at the street
COURT = (-1.0, -.96, 1.0, .92)         # the open sky: the inner edge of the roof
ROOMS = (-1.26, -1.2, 1.26, 1.18)      # the walls round the court, behind its columns
HALL = (-1.5, 1.1, 1.5, 1.8)           # the second floor at the back
EAVE, RISE, HIGH = .46, .2, .46 + H + .04
WALL, OVER = 'ivory', .1


# ---------- parts ----------
def ranges(m, z0, z1, mat, grow=0): # the four wings between the street and the court
    a, b, c, d = OUT; p, q, r, s = ROOMS; g = grow
    m.box(a - g, b - g, z0, c + g, q + g, z1, mat); m.box(a - g, s - g, z0, c + g, d + g, z1, mat); m.box(a - g, q + g, z0, p + g, s - g, z1, mat); m.box(r - g, q + g, z0, c + g, s - g, z1, mat)
def inner(m, side, u0, u1, z0, z1, d0, d1, mat): # on a wall that looks into the court
    p, q, r, s = ROOMS
    if side == 'b': m.box(p + u0, s - d1, z0, p + u1, s - d0, z1, mat) # the back wall, which looks to the front
    elif side == 'f': m.box(p + u0, q + d0, z0, p + u1, q + d1, z1, mat)
    elif side == 'l': m.box(p + d0, q + u0, z0, p + d1, q + u1, z1, mat)
    else: m.box(r - d1, q + u0, z0, r - d0, q + u1, z1, mat)
def boards(m, R, s, u, z, w=.13, h=.2, mat='shutG'): # a window behind closed shutters
    m.on(R, s, u - w / 2 - .022, u + w / 2 + .022, z - .02, z + h + .022, 0, .012, 'travL'); m.on(R, s, u - w / 2, u + w / 2, z, z + h, .004, .02, mat); m.on(R, s, u - .006, u + .006, z, z + h, .02, .025, 'dark'); m.on(R, s, u - w / 2 - .035, u + w / 2 + .035, z - .035, z - .01, 0, .035, 'travL')
SMALL, TALL = (.12, .15), (.13, .19) # few and high at the street, larger upstairs
def every_window():
    """(walls, side, place along it, height, size). The same list closes and opens them."""
    w, d = OUT[2] - OUT[0], OUT[3] - OUT[1]; low = [(OUT, 'f', u, .22, SMALL) for u in (.42, .98, w - .98, w - .42)] + [(OUT, s, u, .22, SMALL) for s in 'lr' for u in (.5, 1.2, 1.9, 2.75)] + [(OUT, 'b', u, .22, SMALL) for u in (.45, 1.15, w - 1.15, w - .45)]
    q = HALL[2] - HALL[0]; z = EAVE + .13; return low + [(HALL, s, u, z, TALL) for s, places in (('f', (.42, 1.04, q - 1.04, q - .42)), ('b', (.42, 1.04, q - 1.04, q - .42)), ('l', (.35,)), ('r', (.35,))) for u in places]
def garden(m):
    x0, y0, x1, y1 = COURT; m.box(ROOMS[0], ROOMS[1], 0, ROOMS[2], ROOMS[3], .03, 'travA'); m.box(x0 + .1, y0 + .1, .03, x1 - .1, y1 - .1, .036, 'gravel')
    # The pool with its pale rim, and a thin jet.
    m.box(-.4, -.24, .03, .4, .3, .085, 'travL'); m.box(-.34, -.18, .085, .34, .24, .088, 'waterS'); m.cyl(0, .03, .08, .13, .05, .04, 'travL', 10); m.rod((0, .03, .13), (0, .03, .27), .009, .005, 'foam', 5); m.ball(0, .03, .27, .02, 'foam', .8, 6)
    for a in (-1, 1): m.ball(.2 * a, .1, .09, .035, 'clipL', .2, 7)
    for sx in (-1, 1): # low box round roses, one on each side of the pool, and trees where they hide nothing
        X = sx * .67; clipped(m, X - .15, -.72, X + .15, .62, .03, .13); [m.leaves(X, y, .15, .085, LEAF, .75, 26, .03) for y in (-.5, -.05, .4)]; [on_ball(m, X, y, .15, .085, .75, 6, .018, ('roseA', 'roseL') if sx < 0 else ('whiteF', 'roseL')) for y in (-.5, -.05, .4)]
    if hasattr(m, 'firing'):
        m.cypress(-.72, .74, 1.116, .114)
        m.cypress(.72, .74, .968, .106)
        # Keep the roses low beside the pool, sunlight on the tips of the jet.
        for sign in (-1, 1):
            for y in (-.5, -.05, .4):
                m.ball(.67*sign,y,.228,.045,'roseL' if sign<0 else 'whiteF',.83,8)
            m.rod((0,.03,.266),(.085*sign,.03,.188),.009,.005,'foam',5)
            m.ball(.085*sign,.03,.135,.013,'foam',1.8,6)
    else:
        m.cypress(-.72, .74, .82, .085)
        m.cypress(.72, .74, .7, .08)
def colonnade(m):
    x0, y0, x1, y1 = COURT; top = EAVE + RISE * .3 - .02
    X = [x0 + .06 + i * (x1 - x0 - .12) / 4 for i in range(5)]; Y = [y0 + .06 + i * (y1 - y0 - .12) / 4 for i in range(1, 4)]
    for x, y in [(x, y) for x in X for y in (y0 + .06, y1 - .06)] + [(x, y) for x in (x0 + .06, x1 - .06) for y in Y]: m.column(x, y, .03, top, .03, 'travL', 'travL'); m.cyl(x, y, .06, .17, .0335, None, 'stuccoR', 10)
    for a in (y0 + .02, y1 - .1): m.box(x0, a, top, x1, a + .08, top + .035, 'oakD')
    for a in (x0 + .02, x1 - .1): m.box(a, y0, top, a + .08, y1, top + .035, 'oakD')
    # The painted walls behind them, and the doors of the rooms.
    w, d = ROOMS[2] - ROOMS[0], ROOMS[3] - ROOMS[1]
    for s, L in (('b', w), ('f', w), ('l', d), ('r', d)):
        inner(m, s, 0, L, .03, .2, 0, .01, 'roomR'); inner(m, s, 0, L, .2, .215, 0, .014, 'travL')
        for u in ((.55, L / 2, L - .55) if s in 'bf' else (.7, L - .7)): inner(m, s, u - .1, u + .1, .03, .37, .008, .018, 'travL'); inner(m, s, u - .075, u + .075, .03, .345, .016, .022, 'oakD')
def porch(m):
    """Two columns and a small gable: proud, and no temple."""
    y0 = OUT[1]; m.box(-.42, -1.98, 0, .42, y0, .03, 'travB'); m.box(-.37, -1.95, .03, .37, y0, .055, 'travA')
    for x in (-.27, .27): m.column(x, -1.89, .055, .55, .042, 'travL', 'travL'); m.cyl(x, -1.89, .085, .2, .0455, None, 'stuccoR', 12)
    for x in (-.27, .27): m.on((-1, y0, 1, 1), 'f', 1 + x - .045, 1 + x + .045, .055, .55, 0, .03, 'travL')
    m.box(-.35, -1.96, .55, .35, y0 + .1, .6, 'travL'); m.box(-.352, -1.963, .565, .352, y0, .585, 'friezeR')
    f, b, e, t, w = -1.968, -1.42, .6, .79, .41
    if hasattr(m, 'firing'):
        m.firing = family_of('domus porch')
        m.ridge((0,f,t+.024),(0,b,t+.024))
        m.box(-.34,-1.945,.517,.34,y0,.551,'houseShade')
    m.add([(-.35, -1.94, e), (.35, -1.94, e), (0, -1.94, t - .03)], [(0, 1, 2)], WALL); m.ball(0, -1.943, e + .075, .042, 'friezeR', 1, 10); m.ball(0, -1.96, e + .075, .022, 'antef', 1, 7)
    m.slope((-w, b, e - .01), (-w, f, e - .01), (0, f, t), (0, b, t)); m.slope((w, f, e - .01), (w, b, e - .01), (0, b, t), (0, f, t)); limed(m, ((0, f, t + .014), (0, b, t + .014)))
    for s in (-1, 1): m.rod((s * w, f, e), (0, f, t + .01), .02, None, 'travL', 6); acroter(m, s * (w - .02), f + .02, e + .02, .7)
    acroter(m, 0, f + .02, t + .01, 1)
def leaves_of_door(m, shut): # two leaves of dark oak with bronze nails; open they stand in the room
    y0 = OUT[1]; R = (-1, y0, 1, 1)
    if shut: m.on(R, 'f', .845, 1.155, .055, .47, 0, .014, 'travL'); m.on(R, 'f', .87, 1.13, .055, .445, .01, .022, 'friezeB'); m.on(R, 'f', .994, 1.006, .055, .445, .02, .028, 'dark'); [m.on(R, 'f', a, a + .07, z, z + .1, .02, .027, 'oakL') for a in (.895, 1.035) for z in (.12, .29)]
    else: m.on(R, 'f', .87, 1.13, .055, .445, .028, .031, 'dark'); m.on(R, 'f', .9, 1.1, .055, .3, .031, .033, 'roomR'); m.on(R, 'f', .955, 1.045, .055, .25, .033, .035, 'yellowP'); [m.on(R, 'f', a, a + .035, .055, .445, .03, .045, 'friezeB') for a in (.87, 1.095)]
def roof(m):
    m.tiles = TONES[0]; m.ring(*OUT, EAVE, RISE, COURT, OVER); x0, y0, x1, y1 = OUT; O = [(x0 - OVER, y0 - OVER), (x1 + OVER, y0 - OVER), (x1 + OVER, y1 + OVER), (x0 - OVER, y1 + OVER)]; I = [(COURT[0], COURT[1]), (COURT[2], COURT[1]), (COURT[2], COURT[3]), (COURT[0], COURT[3])]; M = [tuple(a * .55 + b * .45 for a, b in zip(p, q)) for p, q in zip(O, I)]; t = EAVE + RISE + .018
    limed(m, *(((*M[i], t), (*M[(i + 1) % 4], t)) for i in range(4)), *(((*O[i], EAVE), (*M[i], t)) for i in range(4))); palmettes(m, (O[0][0], O[0][1]), (-.5, O[0][1]), EAVE - .01); palmettes(m, (.5, O[0][1]), (O[1][0], O[1][1]), EAVE - .01); palmettes(m, O[1], O[2], EAVE - .01); palmettes(m, O[3], O[0], EAVE - .01); palmettes(m, O[2], O[3], EAVE - .01)

# ---------- the house ----------
def house(m, open_=False):
    m.r.seed(8)
    if getattr(m, 'public', False):
        import home_depth
        home_depth.prepare(m, 'domus', 0)
        m.firing = family_of('domus')
        m.door = lambda *a, **kw: home_depth.door(m, *a, **kw)
    m.box(-1.95, -1.95, 0, 1.95, 1.95, .02, 'pave'); ranges(m, 0, EAVE, WALL); ranges(m, 0, .16, 'tufa', .014); line(m, OUT, .16, .02, .022, 'tufaL'); frieze(m, OUT, EAVE - .125)
    x0, y0, x1, y1 = HALL; m.box(x0, y0, EAVE - .1, x1, y1 + .004, HIGH, WALL); line(m, HALL, EAVE + .1, .03, .02, 'travL', 'flr'); line(m, HALL, EAVE + .03, .03, .02, 'travL', 'b'); garden(m); colonnade(m); roof(m); porch(m); leaves_of_door(m, True)
    m.tiles = TONES[1]
    frieze(m, HALL, HIGH - .12)
    if hasattr(m, 'firing'):
        # The long hall stands above the inward slopes. The central bay
        # looks onto the jet, between the two tall trees.
        m.firing = family_of('domus hall')
        m.gable(*HALL, HIGH, .243, 'x', WALL, .079)
        for x in (x0-.058,x1+.058):
            acroter(m,x,(y0+y1)/2,HIGH+.268)
        crest(m,HALL,HIGH-.042,.079,'fb')
        m.box(-.156,y0-.023,.59,.156,y0,.835,'houseRoom')
        for x in (-.175,.175):
            m.box(x-.023,y0-.049,.566,x+.023,y0,.851,'travL')
        m.box(-.294,.829,.556,.294,y0,.605,'travA')
        home_depth.bracket(m,-.286,.286,y0,.597,.267,True)
        for x in (-.154,-.076,0,.076,.154):
            m.pole(x,.855,.739,.011,'oakD',.602)
        m.box(-.12,.808,.57,.121,.843,.754,'friezeR')
        m.box(-.121,.803,.594,.122,.81,.617,'antef')
    else:
        m.hip(*HALL, HIGH, .25, .09)
        limed(m, *hip_lines(HALL, HIGH, .25, .09))
        crest(m, HALL, HIGH, .09)
        for x in (x0+.35,x1-.35):
            acroter(m,x,(y0+y1)/2,HIGH+.25)
    for R, s, u, z, (w, h) in every_window(): boards(m, R, s, u, z, w, h)
    m.door(OUT, 'l', 3.2, .17, .3, 'oakD', 'travL') # the door of the kitchen, at the side
    m.box(1.35, .2, EAVE, 1.52, .37, .93, 'brick'); m.box(1.33, .18, .93, 1.54, .39, .96, 'travL'); m.box(1.38, .23, .955, 1.49, .34, .965, 'soot')
    for x in (-.62, .62): pot(m, x, -1.86, .02, .62); m.turn(x, -1.86, .16, [(.03, 0), (.085, .07), (.075, .22), (.005, .4)], 'clipA', 10); m.leaves(x, -1.86, .29, .082, CLIP, 1.55, 40, .03)
    for x in (-1.27, 1.32): m.box(x - .22, -1.9, .02, x + .22, -1.77, .1, 'travA'); m.box(x - .24, -1.91, .1, x + .24, -1.765, .125, 'travL') # benches for who comes to ask
    detail.sill(m, 0, -1.95, .055, .34, .109)
    for x in (-1.27, 1.32):
        detail.sill(m, x, -1.91, .125, .24, .132)
    for x in (-1.838, 1.838):
        for y in (-1.586, 1.622):
            detail.pipe(m, x, y, .046, .438)
    for s in ('l', 'r', 'b'):
        for i in range(10):
            a = .156+.34*i
            m.on(OUT, s, a, a+.014, .02, .16, .014, .02, 'tufaD')
    detail.basin(m, -.4, -.24, .4, .085, .06, .035)
    detail.ripple(m, .016, .025, .09, .125)
    for x in (-.94, .94):
        for y in (-.9, .86): detail.footing(m, x, y, .03, .043, .5)
    m.box(1.347, .196, .853, 1.524, .374, .876, 'oldClay')
    m.jar(-.328, .58, .046, .91, 'samian')
    detail.dish(m, -.171, .558, .046)
def domus(m, f, v): house(m)
def domus_open(m, f, v):
    house(m); m.cover('lit'); y0 = OUT[1]
    for R, s, u, z, (w, h) in every_window():
        m.on(R, s, u - w / 2, u + w / 2, z, z + h, .021, .028, 'dark'); m.on(R, s, u - w / 2, u + w / 2, z, z + h * .45, .028, .031, 'roomR'); [m.on(R, s, a, a + .06, z, z + h, .012, .03, 'shutG') for a in (u - w / 2 - .075, u + w / 2 + .015)]
    leaves_of_door(m, False); lamp(m, -.42, y0, .3); lamp(m, .42, y0, .3)
    for i in range(3): m.turn(.79 + i * .11, -1.83, .02, [(.02, 0), (.05, .1), (.052, .17), (.022, .235), (.03, .265)], 'terra', 9) # wine, and two pale jars of oil on the other side
    for i in range(2): m.turn(-.81 - i * .14, -1.83, .02, [(.035, 0), (.064, .07), (.064, .14), (.028, .19), (.036, .215)], 'travL', 10)
    flowers(m, -1.66, -1.84, 'flower', .85); flowers(m, 1.7, -1.84, 'flowerW', .85)

# ---------- its building site. Seen from opposite sides it looks the same ----------
def domussite(m, f, v):
    yard_tools.family(m, f)
    if getattr(m, 'public', False):
        import home_depth
        home_depth.prepare(m, 'domussite', 0)
        # Two survey marks, then a short course of cut stone, then tiles.
        for sign in (-1,1):
            if f == 1:
                x,y = 1.8*sign,1.8*sign
                m.pole(x,y,.328,.032,'houseBeam')
                m.cyl(x,y,.247,.303,.033,None,'friezeR',8)
                m.cyl(x,y,.305,.341,.036,None,'travL',8)
            elif f == 2:
                for i in range(5):
                    x = sign*(1.119+i*.134)
                    m.box(x-.064,1.755*sign,.145,x+.064,1.643*sign,.24,'tufaL')
            else:
                outer = OUT[1 if sign<0 else 3]+sign*.08
                ridge = (outer+ROOMS[1 if sign<0 else 3]-sign*.08)/2
                x=.871*sign
                m.slope((x-.46,outer,.447),(x+.46,outer,.447),
                        (x+.46,ridge,.654),(x-.46,ridge,.654))
                m.ridge((x-.48,ridge,.68),(x+.48,ridge,.68))
    m.r.seed(41); a, b, c, d = OUT; p, q, r, s = ROOMS; m.ground(4, 'earth', .2, .012, .03)
    if f <= 2:
        for k in (-1, 1):
            trade.rule(m, -.171, .396*k, .019, .396)
            detail.coil(m, .751*k, -.863*k, .019)
            detail.pail(m, -.944*k, .119*k, .019, 'lime2' if f == 2 else 'soil')
    if f == 1:
        for R in (OUT, ROOMS):
            for x in (R[0], R[2]): m.box(x - .035, R[1], 0, x + .035, R[3], .016, 'dig')
            for y in (R[1], R[3]): m.box(R[0], y - .035, 0, R[2], y + .035, .016, 'dig')
        for x in (a, c): m.rod((x, b - .14, .13), (x, d + .14, .13), .0085, None, 'white', 4); [m.rod((x, y, 0), (x, y, .19), .018, .015, 'woodN', 6) for y in (b - .14, d + .14)]
        for y in (b, d): m.rod((a - .14, y, .13), (c + .14, y, .13), .0085, None, 'white', 4); [m.rod((x, y, 0), (x, y, .19), .018, .015, 'woodN', 6) for x in (a - .14, c + .14)]
        m.box(-.4, -.24, 0, .4, .3, .018, 'dig')
        for k in (-1, 1): stones(m, .72 * k, .6 * k, .27, 32); heap(m, -.75 * k, .55 * k, .22, .15); logs(m, -1.55 if k < 0 else .95, 1.42 * k, .6, 5); basket(m, .2 * k, -.62 * k, 'soil', 1.1); spade(m, -.62 * k, .4 * k, .06)
        bricks(m, -.2, .62, 4, 3, 4); bricks(m, -.25, -.86, 4, 3, 4); return
    m.box(a - .07, b - .07, 0, c + .07, d + .07, .015, 'dig'); ranges(m, 0, .019, 'soil', -.03)
    def ring(h, mat, uneven, g=0): # the outer walls and those at the court, with a gap for the door
        t = .1 + 2 * g
        for R, gap in ((OUT, .16), (ROOMS, .3)):
            x0, y0, x1, y1 = R[0] - g, R[1] - g, R[2] + g, R[3] + g
            for y, z in ((y0, y0 + t), (y1 - t, y1)): rough_wall(m, x0, y, -gap, z, h, mat, uneven); rough_wall(m, gap, y, x1, z, h, mat, uneven)
            rough_wall(m, x0, y0 + t, x0 + t, y1 - t, h, mat, uneven); rough_wall(m, x1 - t, y0 + t, x1, y1 - t, h, mat, uneven)
        for x in (-.62, .62): [rough_wall(m, x - g, y, x + .1 + g, z, h * .9, mat, uneven) for y, z in ((b + .1, q), (s, d - .1))]
    if f == 2:
        ring(.16, 'rubble', .06); m.box(-.4, -.24, 0, .4, .3, .02, 'dig')
        for k in (-1, 1): stones(m, .7 * k, .55 * k, .2, 22); lime_pit(m, -.65 * k, .5 * k, .16, .12); logs(m, -.35, .72 * k, .6, 5); basket(m, .85 * k, -.4 * k, 'lime2')
        blocks(m, -.95, -.75); trestle(m, .3, -.55, .34); return
    ring(.17, 'rubble', 0, .014); ring(.4, 'rawbrick', .1); m.box(-.4, -.24, .0, .4, .3, .05, 'stone2'); m.box(-.33, -.17, .05, .33, .23, .055, 'soil')
    for k in (-1, 1): # columns that stand already, and a wing under its rafters on each side
        for x in (-.94, -.47, .47, .94): m.column(x, .86 * k, .02, .44 if abs(x) > .5 else .3, .03, 'travL', 'travL')
        y0, y1 = (OUT[1], ROOMS[1]) if k < 0 else (ROOMS[3], OUT[3]); y = (y0 + y1) / 2; m.rod((-1.75, y, .64), (1.75, y, .64), .02, None, 'woodN', 6)
        for i in range(12): x = -1.7 + i * 3.4 / 11; m.rod((x, y0 - .08, .43), (x, y, .64), .013, None, 'woodN', 5); m.rod((x, y1 + .08, .43), (x, y, .64), .013, None, 'woodN', 5)
        scaffold(m, OUT, [.26], .52, .093, .5, 'r' if k < 0 else 'l', braces=False, have='rl'); ladder(m, (.9 * k, OUT[1 if k < 0 else 3] + .174 * k, 0), (.9 * k, OUT[1 if k < 0 else 3] + .03 * k, .5))
    bricks(m, -.85, -.62, 4, 3, 6); lime_pit(m, .68, .5); tiles(m, .55, -.6, 7); trestle(m, -.8, .45, .34)
    detail.prints(m, (-.145, -.91), (-.459, -.17), .021, 5, 'scaleLime')
    detail.basin(m, -.4, -.24, .4, .05, .06, .019)
    detail.pail(m, .44, .54, .02, 'lime2')

# ---------- the covered walk ----------
def walk(m, f, v):
    """One tile of a covered walk. y = 0 is the front line of the building; the street is before it. f: 1 without the board, 2 with the
    board of the family over the entrance."""
    m.box(-.49, -.2, 0, .49, .1, .025, 'travA'); front, back, top = -.13, .08, .68
    for x in (-.41, -.15, .15, .41): m.column(x, front, .025, top, .027, 'travL', 'travL'); m.cyl(x, front, .055, .19, .0305, None, 'stuccoR', 10)
    # So far from the ends that two walks in a row never show a post of the one through the roof of the other.
    for x in (-.28, .28): m.box(x - .022, back - .022, .02, x + .022, back + .022, .8, 'oakD')
    m.box(-.49, front - .035, top, .49, front + .035, top + .04, 'oakL')
    for x in (-.41, -.15, .15, .41): m.rod((x, front - .08, top + .045), (x, .15, .83), .012, None, 'oakD', 5)
    m.tiles = TONES[1]; m.slope((-.5, -.235, .7), (.5, -.235, .7), (.5, .17, .87), (-.5, .17, .87)); m.box(-.5, .15, .84, .5, .19, .885, 'mortar')
    for i in range(7): m.ball(-.45 + i * .15, -.235, .715, .02, 'antef', 1.3, 6)
    if f == 2: # white, with a red edge. The words stand in the panel; here one sees only that there are some
        m.box(-.28, -.258, .7, .28, -.24, .865, 'friezeR'); m.box(-.258, -.266, .72, .258, -.256, .845, 'stuccoW')
        for z, L in ((.798, (.08, .045, .1, .06)), (.744, (.055, .11, .07))):
            x = -sum(L) / 2 - .025 * (len(L) - 1) / 2
            for w in L: m.box(x, -.27, z, x + w, -.265, z + .018, 'roomR'); x += w + .025
        acroter(m, 0, -.25, .885, .7)
    civic.walk(m, f == 2)
    detail.sill(m, 0, -.2, .025, .43, .105)
    for x in (-.41, -.15, .15, .41):
        detail.footing(m, x, front, .025, .027, top)
        m.rod((x, -.164, .698), (x, -.174, .698), .017, None, 'verdigris', 8)
    if f == 2:
        for x in (-.237, .237):
            m.rod((x, -.268, .829), (x, -.282, .829), .013, None, 'bronzeL', 7)

# name: (function, size in tiles, stages, variants)
MODELS = {'domus': (domus, 4, [1], 1), 'domus_open': (domus_open, 4, [1], 1), 'domussite': (domussite, 4, [1, 2, 3], 1), 'walk': (walk, 1, [1, 2], 1)}
TWO_SIDES = {'domussite'}

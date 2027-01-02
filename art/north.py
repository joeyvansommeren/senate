# The first new land: the forest at Noviomagus on the Waal, about 80 to 150 CE. A test of its style, and not yet a whole set.
#
# nlong    a long house of wood and clay under one deep roof of reed. People live at the left end, cattle at the right
# nstrip   a narrow house of the town: its gable and its shop look to the street, its yard lies beside it
# nstone   a house with a foot of stone, tiles and painted plaster: a walk of small columns between two corner rooms
# ntanner  the tanner: pits with oak bark, and hides laced in frames
# ncheese  the cheese room: cool, with slats, shelves, a press and cloths that drip
# beech, alder, nedge   the two new trees, and the edge of the forest with a path cut through it
#
# What was found and what is a guess stands beside each of them.
import math
from mathutils import Vector
import detail_fittings as detail
import farms
import sites
from kit import S
from woodland import bough, litter, roots, spray
from workplaces import drywall, litterA

TAU = math.tau
S.update({
    # Ground and wood are darker than at home, because they are wet for half of the year. Reed turns grey and not gold.
    'nEarth': ('#6d5844', '#56442f', 7, ''), 'nMud': ('#4f3e30', '#3f3126', 9, ''), 'nPath': ('#85705a', '#6d5a45', 9, ''), 'nPool': ('#6f7f86', '#586870', 9, ''),
    'tileReedA': ('#8f8066', '#77694f', 14, ''), 'tileReedB': ('#7b6d55', '#655843', 14, ''), 'tileReedC': ('#a59577', '#8b7c60', 14, ''), 'tileReedD': ('#665a46', '#534837', 14, ''), 'tileReedM': ('#6c7448', '#586039', 14, ''), 'nReedCut': ('#bda987', '#a08c6b', 20, ''), 'nSod': ('#637045', '#4f5b36', 14, ''), 'nSodL': ('#82905a', '#6b794a', 14, ''),
    'nClay': ('#b39b78', '#947c5c', 7, 'wall'), 'nClayL': ('#c4ad8a', '#a8906c', 7, 'wall'), 'nClayD': ('#9c8260', '#806848', 9, 'wall'), 'nOchre': ('#b98f55', '#9c7440', 6, 'wall'), 'nLime': ('#ddd5c2', '#c3b9a2', 6, 'wall'), 'nPost': ('#5d4a38', '#47372a', 12, ''), 'nPostL': ('#7d6850', '#65523d', 12, ''), 'nPlank': ('#8d7a63', '#73614c', 12, ''), 'nPlankL': ('#a9967b', '#8e7c62', 12, ''), 'nWarm': ('#f2b65c', '#dd8d3c', 9, 'glow'), 'nBlue': ('#4d6f86', '#3c5a6e', 9, ''), 'nMadder': ('#9a4b3b', '#803b2e', 9, ''), 'nWoad': ('#5f7f95', '#4b6a80', 9, ''), 'nWeld': ('#c9a548', '#ae8b36', 9, ''),
    'tileShA': ('#857a6c', '#6e6457', 14, ''), 'tileShB': ('#726759', '#5d5347', 14, ''), 'tileShC': ('#9a8f7f', '#82776a', 14, ''), 'tileShD': ('#8a7258', '#725c45', 14, ''),
    'tileNA': ('#8f563c', '#774531', 14, ''), 'tileNB': ('#77472f', '#623825', 14, ''), 'tileNC': ('#a86e4c', '#8f5a3c', 14, ''), 'tileND': ('#8a5a48', '#734737', 14, ''),
    'nHeath': ('#665148', '#503e37', 14, ''), 'nHeathL': ('#846a66', '#6b5452', 14, ''), 'nWand': ('#b09a74', '#94805c', 12, ''),
    'nPlas': ('#d9cfb9', '#c9bda4', 4, ''), 'nPlasS': ('#bfb399', '#aea189', 5, ''), 'nPlasW': ('#93886f', '#7f745e', 6, ''), 'nPlasC': ('#a3987f', '#918670', 6, ''), 'nWash': ('#c9a468', '#b79153', 4, ''), 'nWashS': ('#ae8b52', '#9c7a45', 5, ''), 'nWashW': ('#84694a', '#72593d', 6, ''), 'nWashC': ('#967645', '#84663a', 6, ''),
    'nTuff': ('#a09a86', '#7f7967', 7, 'block'), 'nTuffL': ('#bdb6a0', '#a19a85', 7, 'block'), 'nPlaster': ('#dccba6', '#c2ae86', 5, 'wall'), 'nRed': ('#9a3f33', '#823328', 6, ''), 'nGreen': ('#5f7a5a', '#4d6649', 7, ''), 'nGlass': ('#6f8f80', '#587668', 5, ''), 'nGlassL': ('#a3bda6', '#88a48e', 5, ''),
    'nHideP': ('#dcc2a0', '#c7aa86', 7, ''), 'nHideR': ('#b87f56', '#9e6942', 7, ''), 'nHideD': ('#7f5336', '#684129', 7, ''), 'nHideW': ('#c9a294', '#b28b7c', 7, ''), 'nBark': ('#7a4a2c', '#5f381f', 20, ''), 'nTanA': ('#5a3420', '#472817', 9, ''), 'nTanB': ('#8a5a34', '#724827', 9, ''), 'nTanC': ('#b5a184', '#9c886b', 9, ''),
    'nCheese': ('#e3c777', '#cdae5c', 9, ''), 'nCheeseL': ('#efe0ac', '#dccb92', 9, ''), 'nCheeseD': ('#b98a45', '#a07434', 9, ''), 'nCurd': ('#f2ecd9', '#ded6bf', 9, ''), 'nMuck': ('#55422a', '#43331f', 14, ''), 'nHay': ('#b6a25f', '#988548', 14, ''), 'nHayL': ('#cbb87a', '#b09c60', 14, ''),
    'beechT': ('#979386', '#7a766a', 9, ''), 'beechTD': ('#77736a', '#5f5b53', 9, ''), 'beechA': ('#5f8240', '#4a6a33', 14, ''), 'beechB': ('#47682f', '#365226', 14, ''), 'beechC': ('#86a452', '#6d8b42', 14, ''), 'fallA': ('#b5692f', '#985324', 14, ''), 'fallB': ('#8f4c24', '#763c1b', 14, ''), 'fallC': ('#d59544', '#bb7c34', 14, ''),
    'alderT': ('#5b5046', '#463d35', 9, ''), 'alderA': ('#3f5f3c', '#304b30', 14, ''), 'alderB': ('#2f4a31', '#243a27', 14, ''), 'alderC': ('#5d7f4a', '#4b6a3c', 14, ''), 'aldfA': ('#6a713d', '#555c2f', 14, ''), 'aldfB': ('#50562f', '#404626', 14, ''), 'aldfC': ('#8c8a4b', '#74733c', 14, ''), 'catkin': ('#7d5560', '#66434d', 9, ''), 'cone': ('#3d3029', '#2f241f', 9, ''),
})
REED = ('tileReedA', 'tileReedB', 'tileReedA', 'tileReedC', 'tileReedD')


# ---------- roofs ----------
def skin(m, a, b, c, d, step, rows, paint, thick=.03, ragged=.3):
    """Bundles or boards on one side of a roof. a-b is the eave, d-c the ridge above it. paint(u, v, i, j) gives the colour."""
    a, b, c, d = map(Vector, (a, b, c, d)); m.add([tuple(v) for v in (a, b, c, d)], [(0, 1, 2, 3)], 'nPost')
    nrm = (b-a).cross(d-a).normalized(); nrm = nrm if nrm.z > 0 else -nrm; n = max(3, round((b-a).length/step)); P = lambda u, v, h: (a.lerp(b, u)).lerp(d.lerp(c, u), v)+nrm*h
    for j in range(rows):
        for i in range(n):
            u, w = i/n, (i+1)/n; low = (j-(m.r.uniform(0, ragged) if j else m.r.uniform(-.06, .06)))/rows; top = min(1, (j+1.25)/rows); up = thick*m.r.uniform(.8, 1.25)
            m.add([tuple(v) for v in (P(u, low, up), P(w, low, up), P(w, top, .006), P(u, top, .006), P(u, low, -.004), P(w, low, -.004))], [(0, 1, 2, 3), (4, 5, 1, 0)], paint((u+w)/2, j/rows, i, j))
def reed(m, x0, y0, x1, y1, z, rise, o=.16, hip0=.5, hip1=.5, moss=.5, thick=.085, step=.052, rows=13):
    """A deep roof of reed with a ridge of heather along x, sloping at both ends too. Cut straight at the eaves, where one sees how thick it is."""
    X0, Y0, X1, Y1 = x0-o, y0-o, x1+o, y1+o; my = (y0+y1)/2; low = z-rise*o/((y1-y0)/2); top = z+rise; p, q = (x0+hip0, my, top), (x1-hip1, my, top); C = [(X0, Y0, low), (X1, Y0, low), (X1, Y1, low), (X0, Y1, low)]
    sides = ((C[0], C[1], q, p), (C[1], C[2], q, q), (C[2], C[3], p, q), (C[3], C[0], p, p))
    for k, (a, b, c, d) in enumerate(sides):
        phase = m.r.uniform(0, 6)
        def paint(u, v, i, j, k=k, phase=phase):
            damp = math.sin(u*9+phase)+math.sin(u*23+v*7+phase*2)*.6-v*2.2+(.9 if k == 2 else 0) # moss begins low, and on the north side
            if damp > 2.1-moss*1.6 and m.r.random() < .75: return 'tileReedM'
            return REED[m.r.randrange(5)] if m.r.random() < .55 else ('tileReedA', 'tileReedB')[(j+(math.sin(u*14+phase) > 0)) % 2]
        skin(m, a, b, c, d, step, rows, paint, .036, .55)
        A, B = Vector(a), Vector(b); inn = (Vector((0, 0, 1)).cross(B-A)).normalized(); n = max(4, round((B-A).length/.05)) # the cut edge, a hand thick
        for i in range(n): u, w = A.lerp(B, i/n), A.lerp(B, (i+1)/n); h = thick*m.r.uniform(.86, 1.06); m.add([tuple(v) for v in (u+Vector((0, 0, .035)), w+Vector((0, 0, .035)), w+inn*.03-Vector((0, 0, h)), u+inn*.03-Vector((0, 0, h)), u+inn*.16-Vector((0, 0, h*.5)), w+inn*.16-Vector((0, 0, h*.5)))], [(0, 3, 2, 1), (3, 4, 5, 2)], 'nReedCut' if i % 3 else 'tileReedC')
    for c, e in zip(C, (p, q, q, p)):
        c, e = Vector(c), Vector(e); k = max(4, round((e-c).length/.07))
        for i in range(k): m.rod(c.lerp(e, i/k)+Vector((0, 0, .012)), c.lerp(e, min(1, (i+1.3)/k))+Vector((0, 0, .004)), .046, .034, REED[m.r.randrange(4)], 7)
    half = (y1-y0)/2+o; fall = (top-low)/half; n = max(3, round((q[0]-p[0]+.12)/.045)); L = lambda t: p[0]-.06+(q[0]-p[0]+.12)*t # a saddle of heather, tied down with split rods
    for s in (-1, 1):
        for i in range(n):
            a, b = L(i/n), L((i+1)/n); d = .125+m.r.uniform(-.018, .022); m.add([(a, my, top+.05), (b, my, top+.05), (b, my+s*d, top-d*fall+.055), (a, my+s*d, top-d*fall+.055), (b, my+s*d, top-d*fall+.01), (a, my+s*d, top-d*fall+.01)], [(0, 1, 2, 3), (3, 2, 4, 5)], ('nHeath', 'nHeathL', 'nHeath', 'nHeath')[m.r.randrange(4)])
        d = .075; m.rod((L(0), my+s*d, top-d*fall+.066), (L(1), my+s*d, top-d*fall+.066), .0105, None, 'nWand', 5)
    for x in (L(0), L(1)): m.add([(x, my, top+.05), (x, my-.125, top-.125*fall+.05), (x, my-.12, top-.12*fall), (x, my+.12, top-.12*fall), (x, my+.125, top-.125*fall+.05)], [(0, 1, 2, 3, 4)], 'nHeath')
    for i in range(k := max(2, round((q[0]-p[0])/.16)+1)): x = L((i+.5)/k); [m.rod((x+.02*s, my, top+.065), (x-.02*s, my+s*.11, top-.11*fall+.066), .009, None, 'nWand', 5) for s in (-1, 1)]
    return p, q
def shakes(m, a, b, c, d): skin(m, a, b, c, d, .085, max(4, round((Vector(d)-Vector(a)).length/.1)), lambda u, v, i, j: ('tileShA', 'tileShB', 'tileShA', 'tileShC', 'tileShB', 'tileShD')[m.r.randrange(6)] if (u*17+v*5) % 3 > .18 else 'tileReedM', .02, .1)
def gableY(m, x0, y0, x1, y1, z, rise, o, face): # ridge along y, for a house that turns its gable to the street
    mx = (x0+x1)/2; dz = rise*o/((x1-x0)/2); Y0, Y1 = y0-o, y1+o; t = z+rise; [m.add([(x0, y, z), (x1, y, z), (mx, y, t)], [(0, 1, 2)], face) for y in (y0, y1)]
    shakes(m, (x0-o, Y1, z-dz), (x0-o, Y0, z-dz), (mx, Y0, t), (mx, Y1, t)); shakes(m, (x1+o, Y0, z-dz), (x1+o, Y1, z-dz), (mx, Y1, t), (mx, Y0, t))
    for s in (-1, 1): m.rod((mx+s*((x1-x0)/2+o), Y0, z-dz), (mx-s*.05, Y0, t+.05), .027, None, 'nPostL', 6); m.rod((mx+s*((x1-x0)/2+o), Y1, z-dz), (mx-s*.05, Y1, t+.05), .027, None, 'nPost', 6)
    m.rod((mx, Y0+.03, t+.02), (mx, Y1-.03, t+.02), .035, None, 'nPost', 6)
def tiled(m, a, b, c, d):
    keep, m.tiles = m.tiles, ('tileNA', 'tileNB', 'tileNA', 'tileNB', 'tileNC', 'tileND', 'tileNA', 'tileNB', 'tileReedM'); m.slope(a, b, c, d); m.tiles = keep


# ---------- walls ----------
def clay(m, R, side, u0, u1, z0, z1, mat='nClay', posts=3, foot='nPost'):
    """Panels of clay between posts of oak. The posts stand a finger proud of the wall."""
    m.on(R, side, u0, u1, z0, z1, 0, .004, mat)
    for i in range(posts+1): u = u0+(u1-u0)*i/posts; m.on(R, side, u-.019, u+.019, z0, z1, 0, .024, 'nPost')
    m.on(R, side, u0, u1, z0, z0+.035, 0, .027, foot); m.on(R, side, u0, u1, z1-.03, z1, 0, .027, 'nPost')
def skinned(m, R, side, L, z0, z1, tone='nPlas', wood=(), sills=()):
    """One closed skin of plaster over wood and wattle. Rain has stained it, the foot is wet, and along a hidden post it cracks, as
    Vitruvius says it does."""
    m.on(R, side, 0, L, z0, z1, 0, .005, tone); n = round(L/.035); a, b = m.r.uniform(0, 6), m.r.uniform(0, 6)
    for i in range(n):
        u, w = L*i/n, L*(i+1)/n; k = .5+.3*math.sin(u*7+a)+.2*math.sin(u*19+b); m.on(R, side, u, w, z0, z0+.05+.055*k, .004, .0075, tone+'S'); m.on(R, side, u, w, z0, z0+.02+.035*k, .006, .009, tone+'W')
        k > .62 and m.on(R, side, u, w, z1-.03-.05*(k-.5), z1, .004, .0075, tone+'S') # below the eave it is grey
    for u, z in sills: # dirty water runs down from each sill
        for d, l in ((-.055, .11), (-.02, .05), (.05, .085)): m.on(R, side, u+d-.008, u+d+.008, max(z0, z-.02-l), z-.02, .004, .0075, tone+'S')
    for u in wood:
        z = z0+.12
        while z < z1-.1: q = m.r.uniform(-.008, .008); l = m.r.uniform(.03, .07); m.on(R, side, u+q-.003, u+q+.003, z, min(z1-.06, z+l), .0045, .008, tone+'C'); z += l+m.r.uniform(.0, .05)
def daubed(m, R, side, L, z0, z1, mat, holes=()):
    """Clay, straw and dung, put on by hand and dried in lumps. Where rain beat it off, the twigs look out."""
    m.on(R, side, 0, L, z0, z1, 0, .005, mat); n = round(L/.05)
    for i in range(n): u, w = L*i/n, L*(i+1)/n; m.on(R, side, u, w, z0, z0+.05+.03*math.sin(u*9)+.02*math.sin(u*23), .004, .008, 'nMud')
    for i in range(round(L*7)): u, z = m.r.uniform(.05, L-.05), m.r.uniform(z0+.1, z1-.06); m.on(R, side, u-m.r.uniform(.02, .05), u+m.r.uniform(.02, .05), z, z+m.r.uniform(.012, .03), .004, .009, 'nClayL' if i % 2 else 'nClayD')
    for u, z, w, h in holes: wattled(m, R, side, u, z, w, h)
def wattled(m, R, side, u, z, w, h): # here the clay has fallen, and the woven twigs look out
    m.on(R, side, u-w/2, u+w/2, z, z+h, .003, .007, 'nMud')
    for i in range(round(h/.022)): m.on(R, side, u-w/2+.012*(i % 2), u+w/2-.014*((i+1) % 2), z+.022*i+.002, z+.022*i+.015, .006, .014, 'nPlankL' if i % 2 else 'nPlank')
def light(m, R, side, u, z, w, h, shut='nPlank', frame='nPostL'): # a small opening with a board, and the fire inside behind it
    m.on(R, side, u-w/2-.018, u+w/2+.018, z-.018, z+h+.018, .004, .02, frame); m.on(R, side, u-w/2, u+w/2, z, z+h, .012, .023, 'dark'); m.on(R, side, u-w/2+.012, u+w/2-.012, z+.006, z+h*.55, .018, .0245, 'nWarm'); m.on(R, side, u-.007, u+.007, z, z+h, .02, .028, frame); m.on(R, side, u+w/2+.02, u+w/2+.02+w*.8, z-.01, z+h+.01, .016, .034, shut)
def halfdoor(m, R, side, u, w, h, low, mat): # the lower half is shut, the upper half stands open
    m.on(R, side, u-w/2-.035, u+w/2+.035, 0, h+.035, 0, .03, 'nPostL'); m.on(R, side, u-w/2, u+w/2, .01, h, .02, .033, 'dark'); m.on(R, side, u-w/2, u+w/2, .01, low, .03, .046, mat); [m.on(R, side, u-w/2+w*i/4-.003, u-w/2+w*i/4+.003, .01, low, .045, .048, 'nPost') for i in (1, 2, 3)]; m.on(R, side, u-w/2, u+w/2, low*.5, low*.5+.03, .045, .054, 'nPost'); m.on(R, side, u+w/2+.035, u+w/2+.035+w*.9, low, h, .03, .048, mat)
def cowhead(m, x, y, z, rot, coat='nCowR'): # she looks out of her own door
    m.at(x, y, z, rot); m.rod((0, .1, -.03), (0, -.01, .02), .068, .056, coat, 9); m.rod((0, 0, .03), (0, -.13, -.035), .052, .036, coat, 9); m.ball(0, -.135, -.038, .038, 'face', .9, 8); [m.rod((s*.03, .0, .06), (s*.085, -.03, .1), .013, .005, 'trim', 6) or m.rod((s*.04, .01, .04), (s*.1, .03, .03), .02, .009, coat, 6) or m.ball(s*.04, -.05, .04, .01, 'ink', 1, 6) for s in (-1, 1)]; m.at()
S.update({'nCowR': ('#8a4f31', '#704024', 9, ''), 'nCowK': ('#453a36', '#352c29', 9, ''), 'nCowD': ('#b08c62', '#96744c', 9, ''), 'nCowW': ('#ddd2bd', '#c6baa2', 9, '')})
def wattlefence(m, pts, h=.17):
    """Hazel, woven between stakes. It is grey after one winter."""
    for a, b in zip(pts, pts[1:]):
        l = math.dist(a, b); n = max(2, round(l/.13)); P = lambda t, o: (a[0]+(b[0]-a[0])*t-(b[1]-a[1])/l*o, a[1]+(b[1]-a[1])*t+(b[0]-a[0])/l*o)
        for i in range(n+1): x, y = P(i/n, 0); m.rod((x, y, 0), (x, y, h+.03*(1+i % 3)/2), .014, .01, 'nPost', 5)
        for j in range(round(h/.03)):
            for i in range(n): k = .014*(1 if (i+j) % 2 else -1); m.rod((*P(i/n, -k), .025+.03*j), (*P((i+1)/n, k), .025+.03*j+.004*(i % 2)), .013, .011, ('nPlank', 'nPostL', 'nPlankL')[(i*2+j) % 3], 5)
def cask(m, x, y, z, r, h, hoops='nPostL'): m.turn(x, y, z, [(r*.84, 0), (r, h*.35), (r, h*.65), (r*.84, h), (r*.72, h), (r*.72, h*.9)], 'nPlank', 14); [m.turn(x, y, z+h*t, [(r*k, 0), (r*k, h*.07)], hoops, 14) for t, k in ((.06, .9), (.27, 1.0), (.68, 1.0), (.88, .9))]


# ---------- the long house ----------
def nlong(m, f, v):
    """Found: farms of posts with people and cattle under one roof (Velp, a house of the Wijster type, 10 by more than 30 metres), two doors
    across from each other and cattle in one end (Breda), a barn on four posts, walls of twigs with clay and dung, and wells: some of a
    hollow oak, more of planks. A guess: all above the ground. So the roof of reed, its ridge of heather, the colours, the rack for hay."""
    m.r.seed(41+v); m.ground(3, 'nEarth', .14); R = (-1.4, .2, 1.2, 1.26); x0, y0, x1, y1 = R; h = .52
    m.prism([(-.16, -1.44), (.2, -1.44), (.26, -.7), (.62, -.2), (1.3, -.22), (1.4, .9), (1.2, .9), (1.2, .06), (.1, .1), (-.3, -.1), (-.12, -.7)], .012, .018, 'nPath')
    m.box(x0, y0, 0, x1, y1, h, 'nClay'); mid = 1.28 # u of the door, from the left
    daubed(m, R, 'f', 2.6, 0, h, 'nClay', ((1.9, .09, .17, .12), (.56, .28, .1, .07))); daubed(m, R, 'l', 1.06, 0, h, 'nClay', ((.84, .1, .13, .1),)); daubed(m, R, 'b', 2.6, 0, h, 'nClay', ((.5, .08, .16, .13), (1.7, .22, .12, .09))); daubed(m, R, 'r', 1.06, 0, h, 'nClay')
    p, q = reed(m, *R, h, .84, .11, .4, .3, .5)
    for x in (x0+.06, x0+.72, x0+1.78, x1-.06): [m.rod((x, y, 0), (x, z, h-.13), .022, .02, 'nPostL', 7) for y, z in ((y0-.09, y0-.075), (y1+.09, y1+.075))] # a few posts outside help the eave
    # the door of people and of cattle alike, with a little roof cut up into the reed above it
    halfdoor(m, R, 'f', mid, .25, .345, .17, 'nMadder'); m.box(x0+mid-.19, y0-.36, .012, x0+mid+.19, y0-.03, .03, 'stone2'); X = x0+mid
    for s in (-1, 1): m.rod((X+s*.2, y0-.24, 0), (X+s*.2, y0-.24, .4), .026, .022, 'nPostL', 7)
    skin(m, (X-.28, y0-.34, .46), (X+.28, y0-.34, .46), (X+.24, y0+.16, .76), (X-.24, y0+.16, .76), .05, 5, lambda u, v, i, j: REED[m.r.randrange(5)], .034, .4); m.box(X-.27, y0-.335, .405, X+.27, y0-.31, .465, 'nReedCut')
    light(m, R, 'f', .34, .17, .12, .1, 'nBlue'); light(m, R, 'f', .78, .17, .12, .1, 'nBlue'); light(m, R, 'l', .5, .17, .12, .09, 'nBlue')
    # the other end breathes through slits, and two of its owners look out
    for u in (2.24, 2.44): m.on(R, 'f', u-.05, u+.05, .2, .235, .004, .026, 'dark')
    from people import put
    import north_people
    Y = y0+.5; W = .84; m.on(R, 'r', .5-W/2-.04, .5+W/2+.04, 0, .47, 0, .03, 'nPostL'); m.on(R, 'r', .5-W/2, .5+W/2, .01, .435, .02, .033, 'dark') # wide enough for two
    put(m, lambda q: north_people.cow(q, 0, False, 'nCowD', 'nCowW', still=True), x1-.03, y0+.27, 0, math.pi/2) # one is on her way to the meadow
    m.on(R, 'r', .53, .5+W/2, .01, .17, .03, .05, 'nPlankL'); m.on(R, 'r', .53, .5+W/2, .1, .125, .045, .058, 'nPost'); m.on(R, 'r', .51, .54, 0, .44, .02, .06, 'nPostL'); cowhead(m, x1+.15, y0+.72, .27, 1.3, 'nCowW') # the other waits behind her board
    for d in (-1, 1): m.rod((x1+.13, Y+d*.47, 0), (x1+.13, Y+d*.47, .5), .026, .022, 'nPostL', 7)
    skin(m, (x1+.17, Y-.5, .56), (x1+.17, Y+.5, .56), (x1-.16, Y+.4, .86), (x1-.16, Y-.4, .86), .05, 6, lambda u, v, i, j: REED[m.r.randrange(5)], .034, .4); m.box(x1+.14, Y-.49, .505, x1+.165, Y+.49, .565, 'nReedCut')
    m.turn(p[0]+.5, (y0+y1)/2, h+.84, [(.09, 0), (.085, .05), (.05, .08)], 'soot', 9) # the smoke finds its own way out of the ridge
    # before the warm end: a bench, a loom stone or two, firewood under the eave, and herbs that dry
    m.box(x0+.14, y0-.3, .09, x0+.6, y0-.2, .115, 'nPlankL'); [m.box(x, y0-.29, 0, x+.04, y0-.21, .09, 'nPost') for x in (x0+.18, x0+.52)]; m.jar(x0+.3, y0-.25, .115, .62, 'greyC'); m.basket(x0+.49, y0-.25, .115, .72, 'wool')
    for i in range(14): m.rod((x0+.86+.05*(i % 7), y0-.03, .05+.055*(i//7)), (x0+.86+.05*(i % 7), y0-.13, .05+.055*(i//7)), .025, None, 'nPost' if i % 3 else 'nPlank', 6)
    for i in range(5): m.rod((x0+.2+.1*i, y0-.13, h-.16), (x0+.2+.1*i, y0-.13, h-.26), .009, .022, ('leafC', 'oliveA', 'flower', 'leafC', 'yellow')[i], 6)
    # the dung of a winter is the bread of a summer
    for x, y, r, k in ((1.17, -.5, .19, .12), (1.02, -.62, .15, .1), (1.22, -.7, .13, .08)): m.dome(x, y, .012, r, 'nMuck', k/r, 11)
    litterA(m, 1.12, -.58, .24, .2, 42, 5); m.rod((1.02, -.5, .1), (.9, -.36, .46), .011, None, 'nPlankL', 5); [m.rod((1.02+.02*s, -.5+.01*s, .12), (1.05+.03*s, -.54+.02*s, .03), .006, None, 'iron', 4) for s in (-1, 0, 1)]
    # grain stands high and dry on four posts, each with a flat collar that no mouse can pass
    bx, by = -1.02, -.94; G = (bx-.24, by-.2, bx+.24, by+.2)
    for x in (G[0]+.04, G[2]-.04):
        for y in (G[1]+.04, G[3]-.04): m.rod((x, y, 0), (x, y, .27), .026, .022, 'nPost', 7); m.cyl(x, y, .2, .215, .062, None, 'stone2', 9)
    m.box(G[0]-.03, G[1]-.03, .26, G[2]+.03, G[3]+.03, .295, 'nPostL'); m.box(*G[:2], .295, *G[2:], .5, 'nPlank'); [m.on(G, s, .0, L, .32+.045*i, .326+.045*i, 0, .008, 'nPost') for s, L in (('f', .48), ('r', .4), ('l', .4), ('b', .48)) for i in range(4)]; m.on(G, 'f', .17, .31, .31, .45, .0, .016, 'nPost'); m.on(G, 'f', .18, .3, .32, .44, .012, .02, 'nPlankL')
    reed(m, *G, .5, .36, .09, .2, .2, .3, .05, .05, 6); m.ladder((bx, G[1]-.26, 0), (bx, G[1]-.02, .32), .05, 6)
    # a well, lined with the trunk of an oak, and a rack for hay with a roof that slides
    m.turn(-.42, -.8, 0, [(.15, 0), (.145, .15), (.16, .16), (.11, .16), (.105, .05)], 'nPost', 11); m.cyl(-.42, -.8, .06, .075, .105, None, 'nPool', 11); m.rod((-.62, -.72, 0), (-.62, -.72, .5), .02, .015, 'nPostL', 6); m.rod((-.72, -.6, .36), (-.42, -.82, .66), .013, .01, 'nPlankL', 5); m.rod((-.42, -.82, .66), (-.42, -.82, .2), .005, None, 'rope', 4); m.turn(-.42, -.82, .13, [(.034, 0), (.045, .07), (.036, .07)], 'nPlankL', 9)
    hx, hy = .62, -1.08; m.turn(hx, hy, .012, [(.25, 0), (.27, .12), (.23, .26), (.12, .36)], 'nHay', 13); litterA(m, hx, hy, .36, .3, 46, 8); [m.rod((hx+.27*a, hy+.27*b, 0), (hx+.25*a, hy+.25*b, .66), .017, .013, 'nPost', 6) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; reed(m, hx-.24, hy-.24, hx+.24, hy+.24, .44, .24, .07, .235, .235, .2, .04, .05, 5)
    # a garden of cabbages behind a woven fence
    m.box(-1.36, -.62, .012, -.84, -.2, .04, 'nMud') ; [m.ball(-1.28+.15*i, -.54+.14*j, .06, .047, ('cabbage', 'cabbageL', 'leafC')[(i+2*j) % 3], .75, 8) for i in range(4) for j in range(3)]
    wattlefence(m, ((-1.42, -1.4), (-.3, -1.4)), .16); wattlefence(m, ((.34, -1.4), (1.42, -1.4)), .16); wattlefence(m, ((1.42, -1.4), (1.42, -.3)), .16); wattlefence(m, ((-1.42, -1.4), (-1.42, .05)), .16)
    [spray(m, x, y, .01, k, ('leafB', 'brushL', 'fern'), x*3) for x, y, k in ((-1.36, 1.4, .12), (.5, 1.42, .1), (1.38, 1.3, .13), (-.75, -1.28, .09))]
    m.prism([(.3+.16*math.cos(i*TAU/13)*(1+.2*math.sin(i*2)), -.42+.08*math.sin(i*TAU/13)) for i in range(13)], .018, .0205, 'nPool')


# ---------- the narrow house of the town ----------
def nstrip(m, f, v):
    """Found: narrow houses with their short side to the street are usual in Roman towns of the north, and Xanten had a walk on posts before
    its houses. Walls of timber and clay were plastered over (Waldgirmes, Vitruvius). Old barrels lined wells in the Roman north.
    A guess: the second floor, the roof of split oak, a barrel as a well in Nijmegen, the yard, and what lies for sale."""
    m.r.seed(61+v); m.ground(2, 'nEarth', .05, .012, .03); R = (-.9, -.56, .26, .93); x0, y0, x1, y1 = R; h = .8; W, D = x1-x0, y1-y0; paint, cloth = (('nMadder', 'nWoad'), ('nGreen', 'nWeld'))[v]
    m.box(-.97, -.97, .012, .34, -.5, .05, 'nPlank'); [m.box(-.97+.11*i, -.97, .05, -.97+.11*i+.1, -.55, .056, 'nPlankL' if i % 3 else 'nPlank') for i in range(12)]
    m.box(x0, y0, 0, x1, y1, h, 'nClay'); m.box(x0-.02, y0-.02, 0, x1+.02, y1+.02, .05, 'nTuff')
    T = ('nPlas', 'nWash')[v]; side = [(u, .16) for u in (.36, .96, 1.24)]+[(u, .53) for u in (.3, .74, 1.18)]
    for s, L, wood, sills in (('f', W, (.38, .78), ((.24, .58), (.92, .58))), ('r', D, (.6, 1.08), side), ('b', W, (.55,), ((.3, .46),)), ('l', D, (.3, .9, 1.2), ((.5, .46),))): skinned(m, R, s, L, .05, h, T, wood, sills)
    gableY(m, x0, y0, x1, y1, h, .6, .085, T); mx = (x0+x1)/2
    for k in range(9): a = -.42+.105*k; z = h+.6*(1-abs(a)/(W/2)); m.add([(mx+a-.05, y0-.003, z-.02-.6*.05/(W/2)), (mx+a+.05, y0-.003, z-.02-.6*.05/(W/2)), (mx+a+.02, y0-.003, z-.13-.03*(k % 3)), (mx+a-.03, y0-.003, z-.11-.02*(k % 2))], [(0, 3, 2, 1)], T+'S') # grey below the edge of the roof
    G = (x0, y0, x1, y1); m.on(G, 'f', W/2-.13, W/2+.13, h+.03, h+.23, .0, .03, 'nPostL'); m.on(G, 'f', W/2-.11, W/2+.11, h+.04, h+.22, .02, .034, 'dark'); m.on(G, 'f', W/2-.11, W/2, h+.04, h+.22, .034, .044, paint); m.rod((mx, y0+.1, h+.5), (mx, y0-.3, h+.5), .024, None, 'nPost', 6); m.rod((mx, y0-.27, h+.5), (mx, y0-.27, h+.2), .006, None, 'rope', 4); m.sack(mx, y0-.27, h+.05, .9, 'sack') # bales and sacks go up to the loft
    for u in (.24, .92): light(m, R, 'f', u, .58, .12, .12, paint)
    # the walk before the shop: posts of oak, and boards above that keep the rain off
    for x in (-.93, -.5, -.1, .3): m.box(x-.024, -.95, .05, x+.024, -.902, .4, 'nPostL'); m.box(x-.05, -.955, .36, x+.05, -.897, .4, 'nPost')
    m.box(-.97, -.955, .395, .34, -.9, .43, 'nPost'); shakes(m, (-1.0, -1.0, .415), (.37, -1.0, .415), (.37, y0, .54), (-1.0, y0, .54))
    # the shop: a wide mouth, a counter that folds down, and warm light behind it
    m.on(R, 'f', .07, .68, .05, .37, .0, .03, 'nPostL'); m.on(R, 'f', .09, .66, .07, .35, .025, .034, 'dark'); m.on(R, 'f', .12, .63, .2, .33, .03, .036, 'nWarm'); [m.on(R, 'f', .12, .63, .22+.06*i, .228+.06*i, .034, .05, 'nPost') for i in range(2)]; m.box(x0+.07, y0-.2, .17, x0+.68, y0-.02, .2, 'nPlankL'); [m.rod((x, y0-.18, .05), (x, y0-.18, .17), .013, None, 'nPost', 5) for x in (x0+.1, x0+.65)]
    if v == 0: # the potter's wife sells grey and red ware side by side
        for i in range(5): m.jar(x0+.14+.115*i, y0-.12, .2, .74, ('greyC', 'samian', 'nTuffL', 'greyC', 'samian')[i]); i < 4 and m.plates(x0+.2+.115*i, y0-.06, .2, 3, .5, 'samian')
        [m.jar(x0+.13+.13*i, y0-.29, .056, 1.15-.15*(i % 2), ('greyC', 'clay', 'greyC')[i]) for i in range(3)]; m.on(R, 'f', .2, .55, .245, .29, .035, .045, 'samian')
    else: # shoes, belts and cloth with a check
        for i in range(5): [m.rod((x0+.13+.115*i+d, y0-.16, .212), (x0+.13+.115*i+d, y0-.09, .218), .018, .014, ('nHideD', 'nHideR', 'nHideP')[i % 3], 6) for d in (-.02, .02)]
        for i in range(4): m.box(x0+.12+.14*i, y0-.32, .33-.2-.02*(i % 2), x0+.22+.14*i, y0-.31, .36, ('nWoad', 'nMadder', 'nWeld', 'nGreen')[i]); [m.box(x0+.12+.14*i, y0-.323, .17+.06*j, x0+.22+.14*i, y0-.307, .182+.06*j, 'nCurd') for j in range(3)]; m.box(x0+.148+.14*i, y0-.323, .14, x0+.16+.14*i, y0-.307, .36, 'nCurd')
        m.rod((x0+.06, y0-.315, .36), (x0+.7, y0-.315, .36), .009, None, 'nPost', 5)
    halfdoor(m, R, 'f', .92, .2, .315, .15, paint); m.on(R, 'f', .84, 1.0, .18, .3, .0335, .036, 'nWarm')
    m.pole(.33, -.99, .74, .016); m.rod((.33, -.99, .7), (.33, -1.22, .7), .012, None, 'nPost', 5); m.box(.324, -1.2, .5, .336, -1.04, .67, cloth) ; m.ball(.345, -1.12, .58, .04, 'nCurd', 1, 8)
    # the side: light for the rooms in a row, each with its own fire
    for u in (.36, .96, 1.24): light(m, R, 'r', u, .16, .12, .11, paint)
    for u in (.3, .74, 1.18): light(m, R, 'r', u, .53, .11, .11, paint)
    light(m, R, 'b', .3, .46, .12, .11, paint); m.door(R, 'b', .78, .18, .3, 'nPlank', 'nPostL'); light(m, R, 'l', .5, .46, .11, .11, paint)
    # the yard is as narrow as a cart: planks through the mud, a well that was a barrel, wood for the winter, and a shed
    m.box(.5, -.95, .012, .74, .86, .02, 'nMud'); [m.box(.49+.02*(i % 2), -.9+.15*i, .02, .76-.015*(i % 3), -.79+.15*i, .036, 'nPlank' if i % 3 else 'nPlankL') for i in range(11)]
    for x in (.42, .9): m.rod((x, -.94, 0), (x, -.94, .48), .028, .024, 'nPostL', 7)
    m.rod((.38, -.94, .46), (.94, -.94, .46), .024, None, 'nPost', 6); m.at(.44, -.93, 0, 1.25); [m.box(.07*i, -.01, .04, .07*i+.06, .012, .36+.015*(i % 2), 'nPlankL' if i % 2 else 'nPlank') for i in range(6)]; [m.box(0, -.022, z, .42, -.008, z+.03, 'nPost') for z in (.1, .28)]; m.at()
    cask(m, .84, -.34, 0, .11, .2); m.cyl(.84, -.34, .15, .165, .08, None, 'nPool', 12); cask(m, .87, .0, 0, .095, .2); cask(m, .82, .2, 0, .095, .2)
    skin(m, (.97, .42, .36), (.97, .95, .36), (.3, .95, .58), (.3, .42, .58), .05, 6, lambda u, v_, i, j: REED[m.r.randrange(5)], .03, .5); [m.rod((.9, y, 0), (.9, y, .37), .02, None, 'nPost', 6) for y in (.46, .9)]
    for i in range(18): m.rod((.84-.01*(i % 2), .5+.065*(i % 6), .03+.06*(i//6)), (.6, .5+.065*(i % 6), .03+.06*(i//6)), .028, None, 'nPost' if i % 4 else 'nPlank', 6); m.rod((.845-.01*(i % 2), .5+.065*(i % 6), .03+.06*(i//6)), (.84-.01*(i % 2), .5+.065*(i % 6), .03+.06*(i//6)), .022, None, 'cut', 6)
    [spray(m, x, y, .01, .09, ('leafB', 'brushL', 'fern'), x*4) for x, y in ((.93, .36), (-.95, .9), (.35, .93))]


# ---------- the house with a foot of stone ----------
def nstone(m, f, v):
    """Found: farms of the river land got a walk and wings at the corners, Druten a walk of wood and later a house of stone with a warm floor and
    painted walls. Nijmegen gave tuff, tiles with the stamps of the legions and painted plaster, Houten glass for windows.
    A guess: this one plan in this one town, boards that close half of the walk, paint on the outside and the higher corner rooms."""
    m.r.seed(81+v); m.ground(3, 'nEarth', .05, .012, .03); m.prism([(-.2, -1.47), (.24, -1.47), (.26, -.62), (-.22, -.62)], .012, .024, 'nPath'); R = (-1.3, -.16, 1.3, 1.12); x0, y0, x1, y1 = R; h = .6; foot = .2
    def wall(Q, z1, sides):
        m.box(*Q[:2], 0, *Q[2:], z1, 'nPlaster'); m.box(Q[0]-.028, Q[1]-.028, 0, Q[2]+.028, Q[3]+.028, foot, 'nTuff'); m.box(Q[0]-.036, Q[1]-.036, foot-.008, Q[2]+.036, Q[3]+.036, foot+.02, 'nTuffL')
        for s in sides:
            L = (Q[2]-Q[0]) if s in 'fb' else (Q[3]-Q[1]); m.on(Q, s, 0, L, foot+.02, foot+.1, 0, .006, 'nRed'); m.on(Q, s, 0, L, foot+.115, foot+.125, 0, .006, 'nGreen'); m.on(Q, s, 0, L, z1-.05, z1, 0, .02, 'nPost'); n = round(L/.05); [m.on(Q, s, L*i/n, L*(i+1)/n, z1-.07-.03*abs(math.sin(i*1.7+L*5)), z1-.05, 0, .0065, 'nPlasS') for i in range(n)]
    def pane(Q, s, u, z, w=.13, k=.13): # glass: small green panes that shine, and a light behind them
        m.on(Q, s, u-w/2-.025, u+w/2+.025, z-.03, z+k+.025, .004, .024, 'nTuffL'); m.on(Q, s, u-w/2, u+w/2, z, z+k, .018, .027, 'nGlass'); m.on(Q, s, u-w/2+.01, u-.012, z+k*.5, z+k-.01, .022, .029, 'nGlassL'); m.on(Q, s, u+.01, u+w/2-.01, z+.008, z+k*.45, .022, .029, 'nWarm'); m.on(Q, s, u-.007, u+.007, z, z+k, .024, .034, 'nPost'); m.on(Q, s, u-w/2, u+w/2, z+k*.46, z+k*.54, .024, .034, 'nPost')
    # Flat tiles slide from a steep roof, so this one is low. Nothing else in the street has such a low roof.
    wall(R, h, 'frbl'); o = .1; my = (y0+y1)/2; rise = .44; dz = rise*o/((y1-y0)/2); t = h+rise
    for x in (x0, x1): m.add([(x, y0, h), (x, y1, h), (x, my, t)], [(0, 1, 2)], 'nPlaster')
    tiled(m, (x0-o, y0-o, h-dz), (x1+o, y0-o, h-dz), (x1+o, my, t), (x0-o, my, t)); tiled(m, (x1+o, y1+o, h-dz), (x0-o, y1+o, h-dz), (x0-o, my, t), (x1+o, my, t)); m.rod((x0-o, my, t+.02), (x1+o, my, t+.02), .036, None, 'tileND', 7)
    # two corner rooms come forward and stand higher, each with a roof of its own
    for Q in ((-1.36, -.78, -.68, -.08), (.68, -.78, 1.36, -.08)):
        wall(Q, .84, 'frbl'); cx, cy = (Q[0]+Q[2])/2, (Q[1]+Q[3])/2; k = .09; Z = .8; A = (Q[0]-k, Q[1]-k, Q[2]+k, Q[3]+k); C = ((A[0], A[1]), (A[2], A[1]), (A[2], A[3]), (A[0], A[3])); top = (cx, cy, 1.1)
        for a, b in zip(C, C[1:]+C[:1]): tiled(m, (*a, Z), (*b, Z), top, top); m.rod((*a, Z+.02), (top[0], top[1], top[2]+.01), .027, None, 'tileND', 6)
        m.turn(cx, cy, 1.09, [(.05, 0), (.03, .03), (.045, .07), (.005, .13)], 'nTuffL', 9); m.on(Q, 'f', 0, .68, .55, .565, 0, .008, 'nRed')
        for s in ('f', 'r' if cx > 0 else 'l'): pane(Q, s, .2, .64, .11, .11); pane(Q, s, .48, .64, .11, .11); pane(Q, s, .34, .36, .13, .13)
    # the walk between them: a low wall, small thick columns of tuff, and the door
    m.box(-.66, -.72, 0, .66, -.16, .09, 'nTuff'); m.box(-.66, -.72, .09, .66, -.16, .1, 'pave')
    for x in (-.6, -.18, .2, .62): m.box(x-.05, -.735, .1, x+.05, -.635, .17, 'nTuffL'); m.box(x-.027, -.712, .17, x+.027, -.658, .54, 'nPostL'); [m.rod((x+s*.02, -.685, .42), (x+s*.11, -.685, .53), .014, None, 'nPost', 5) for s in (-1, 1)] # posts of oak on stones
    def boards(a, b, z1): [m.box(a+.0+(b-a)*i/8+.003, -.702-.006*(i % 2), .1, a+(b-a)*(i+1)/8-.003, -.68, z1-.012*((i*3) % 4), ('nPlank', 'nPlankL', 'nPostL', 'nPlank')[(i*3) % 4]) for i in range(8)]
    boards(-.58, -.2, .54); m.box(-.6, -.716, .2, -.18, -.7, .225, 'nPost'); m.box(-.6, -.716, .44, -.18, -.7, .465, 'nPost') # here the wind comes from, so this half is shut
    m.box(-.46, -.72, .29, -.32, -.7, .4, 'dark'); m.box(-.45, -.724, .295, -.33, -.712, .35, 'nWarm'); m.box(-.31, -.735, .28, -.22, -.715, .41, 'nGreen')
    boards(.22, .6, .29); m.box(.2, -.716, .285, .62, -.67, .31, 'nPostL'); m.box(.44, -.69, .31, .56, -.675, .5, 'nWoad'); m.box(.42, -.695, .49, .6, -.67, .505, 'nPost') # the other half is open above: a cloak hangs out to dry
    for i in range(10): m.rod((.24+.045*(i % 5), -.64, .13+.05*(i//5)), (.24+.045*(i % 5), -.5, .13+.05*(i//5)), .023, None, 'nPost' if i % 3 else 'nPlank', 6)
    m.box(-.66, -.73, .53, .66, -.64, .57, 'nPost'); tiled(m, (-.66, -.78, .55), (.66, -.78, .55), (.66, -.2, .7), (-.66, -.2, .7)); m.door((-.66, -.16, .66, 0), 'f', .67, .24, .44, 'nGreen', 'nTuffL'); m.on((-.66, -.16, .66, 0), 'f', .57, .77, .36, .42, .026, .033, 'nWarm'); [m.box(x, -.3, .1, x+.16, -.2, .17, 'nPlankL') for x in (-.5, .36)]
    for k in range(2): m.box(-.18-.05*k, -.8-.08*k, .0, .2+.05*k, -.72-.08*k, .07-.035*k, 'nTuffL')
    # the warm room: its fire burns outside, under an arch of brick at the side
    m.box(x1+.0, .3, 0, x1+.2, .78, .3, 'nTuff'); m.box(x1+.19, .46, .01, x1+.208, .62, .15, 'dark'); m.box(x1+.19, .485, .015, x1+.212, .595, .07, 'nWarm'); [m.box(x1+.195, y, .01, x1+.214, y+.04, .17, 'brick') for y in (.42, .62)]; m.box(x1+.195, .42, .15, x1+.214, .66, .19, 'brick'); tiled(m, (x1+.25, .26, .3), (x1+.25, .82, .3), (x1, .82, .42), (x1, .26, .42)); m.box(x1-.14, .86, .5, x1+.04, 1.02, .86, 'brick'); m.box(x1-.17, .83, .84, x1+.07, 1.05, .89, 'nTuffL'); [m.rod((x1+.1, .9+.05*(i % 4), .03+.05*(i//4)), (x1+.2-.05, .9+.05*(i % 4), .03+.05*(i//4)), .024, None, 'nPost' if i % 3 else 'cut', 6) for i in range(12)]
    for u in (.95, ): pane(R, 'r', u, .37)
    for u in (.4, 1.0, 1.6, 2.2): pane(R, 'b', u, .37)
    for u in (.35, .9): pane(R, 'l', u, .37)
    # a cellar for cheese and wine, with its steps outside
    m.box(x0+.5, y1, 0, x0+.9, y1+.26, .05, 'nTuff'); m.box(x0+.54, y1+.03, .03, x0+.86, y1+.22, .053, 'dark')
    # before the house: beds behind a low fence, a pear tied flat to the wall, a stone for the gods of the house
    for a, b in ((-1.36, -.34), (.38, 1.36)):
        m.box(a, -1.4, .012, b, -.92, .03, 'nMud'); wattlefence(m, ((a, -1.42), (b, -1.42)), .11)
        for j, y in enumerate((-1.3, -1.16, -1.02)): # a garden that one can eat: cabbage, leek and kale
            for i in range(6): x = a+.1+(b-a-.2)*i/5; m.ball(x, y, .06, .05, ('cabbage', 'cabbageL')[i % 2], .78, 8) if j == 0 else spray(m, x, y, .02, .12, ('leek', 'leekW', 'leafC'), i) if j == 1 else m.leaves(x, y, .07, .05, ('leafB', 'leafA', 'leafC'), 1.1, 16, .03)
    m.rod((-1.0, -.83, .03), (-1.0, -.83, .62), .018, .01, 'bark', 6); [m.rod((-1.0, -.825, z), (-1.0+s*.27, -.825, z+.05), .009, .005, 'bark', 5) or [m.ball(-1.0+s*q, -.835, z+.03, .034, ('leafA', 'leafC', 'leafB')[k], .9, 6) for k, q in enumerate((.1, .18, .26))] or m.ball(-1.0+s*.2, -.855, z-.01, .018, 'fruitY', 1.2, 6) for z in (.24,) for s in (-1, 1)]
    m.box(.94, -.87, .012, 1.08, -.79, .22, 'nTuffL'); m.box(.92, -.885, .2, 1.1, -.775, .235, 'nTuffL'); [m.ball(.96+.05*i, -.83, .25, .022, 'fruitR', .9, 6) for i in range(3)]


# ---------- the tanner ----------
def hide(m, x, y, z, w, h, mat, edge='nHideD', rot=0, back=False):
    """A whole skin: neck above, tail below, and four legs that pull outwards."""
    P = [(0, .5), (.16, .48), (.2, .38), (.48, .46), (.5, .34), (.33, .22), (.3, -.12), (.47, -.34), (.43, -.46), (.2, -.36), (.05, -.5), (-.05, -.5), (-.2, -.36), (-.43, -.46), (-.47, -.34), (-.3, -.12), (-.33, .22), (-.5, .34), (-.48, .46), (-.2, .38), (-.16, .48)]
    m.at(x, y, z, rot); [m.add([(a*w*k, d, b*h*k) for a, b in P], [tuple(range(len(P)))], c) for k, d, c in ((1, 0, edge), (.9, -.006, mat), (.9, .006, mat))]; m.add([(a*w*.45, -.01, b*h*.55+h*.03) for a, b in P], [tuple(range(len(P)))], {'nHideP': 'nCurd', 'nHideR': 'nHideP', 'nHideW': 'nHideP', 'nHideD': 'nHideR'}[mat]); m.at(); return P
def frame(m, x, y, rot, mat, w=.5, h=.62): # mat = None: an empty frame
    c, s = math.cos(rot), math.sin(rot); p = lambda a, b, z: (x+a*c-b*s, y+a*s+b*c, z)
    for a in (-w/2, w/2): m.rod(p(a, 0, 0), p(a, 0, h+.1), .022, .018, 'nPostL', 7); m.rod(p(a, .01, h*.75), p(a, .24, 0), .014, None, 'nPost', 5)
    for z in (.09, h+.04): m.rod(p(-w/2-.05, 0, z), p(w/2+.05, 0, z), .019, None, 'nPostL', 7)
    if not mat: return
    P = hide(m, x, y, .065+h/2, w*.82, h*.8, mat, rot=rot); M = .065+h/2
    for a, b in P[1::2]: # cords pull the edge to the frame
        q = (math.copysign(w/2, a), b*h*.86) if abs(a) > abs(b) else (a*w*1.0, math.copysign(h/2-.02, b)); m.rod(p(a*w*.82, 0, M+b*h*.8), p(q[0], 0, M+q[1]), .006, None, 'nCurd', 4)
def ntanner(m, f, v):
    """Found: six tubs of wood sunk in the ground at Vitudurum, seven tanning pits at Catterick, and at Vindolanda leather that was tanned with
    bark, a craft that Rome brought north. A guess: the beam for scraping, the rail, the shed, and the one frame. Nobody found a frame."""
    m.r.seed(91); m.ground(2, 'nEarth', .07); m.prism([(-.9, -.5), (.1, -.62), (.6, -.1), (.4, .3), (-.9, .3)], .012, .016, 'nMud')
    # six tubs sunk in the ground: lime, then bark that grows stronger, and the last one rests under boards and a stone
    for i in range(6):
        x, y = -.72+.37*(i % 3), -.66+.38*(i//3); m.turn(x, y, 0, [(.172, 0), (.176, .075), (.145, .08), (.145, .05)], 'nPlank', 16); m.turn(x, y, .03, [(.178, 0), (.18, .018)], 'nPost', 16); m.cyl(x, y, .05, .066, .146, None, ('nTanC', 'nTanC', 'nTanB', 'nTanB', 'nTanA', 'nTanA')[i], 16)
        if i in (1, 2, 4) and f == 1: m.prism([(x+.095*math.cos(a*TAU/9)*(1+.28*math.sin(a*2.2+i)), y+.085*math.sin(a*TAU/9)) for a in range(9)], .067, .078, ('nHideW', 'nHideR', 'nHideD')[(1, 2, 4).index(i)])
        if i == 3: [m.ball(x+.08*math.cos(a), y+.08*math.sin(a), .068, .022, 'nBark', .5, 6) for a in (.4, 1.6, 3, 4.3, 5.4)]
        if i == 5: [m.box(x-.15+.1*k, y-.16, .08, x-.06+.1*k, y+.16, .1, 'nPlankL' if k % 2 else 'nPlank') for k in range(3)]; m.ball(x, y, .13, .06, 'stone2', .7, 7)
    m.rod((-.38, -.66, .08), (-.16, -.46, .52), .012, None, 'nPlankL', 5)
    # an open shed, with the finished leather dry below its roof
    R = (-.9, .4, .5, .88); [m.rod((x, y, 0), (x, y, .46), .028, .024, 'nPost', 7) for x in (-.86, -.2, .46) for y in (.44, .84)]; m.box(-.88, .85, 0, .48, .88, .44, 'nPlank'); [m.box(-.88, .846, .08*i, .48, .85, .08*i+.008, 'nPost') for i in range(1, 6)]; m.rod((-.9, .44, .44), (.5, .44, .44), .024, None, 'nPost', 6); reed(m, *R, .46, .5, .13, .3, .3, .5, .07, .05, 8)
    for i, c in enumerate(('nHideR', 'nHideD', 'nHideP', 'nHideR', 'nHideD', 'nHideR') if f == 1 else ()): x = -.74+.22*i; m.box(x-.075, .5, .12+.02*(i % 3), x+.075, .512, .42, c); m.box(x-.075, .497, .36, x+.075, .5, .37, 'nPost')
    for i in range(4 if f == 1 else 0): m.rod((-.72+.19*i, .66, .05), (-.72+.19*i, .8, .05), .05, None, ('nHideR', 'nHideD')[i % 2], 9); m.rod((-.72+.19*i, .655, .05), (-.72+.19*i, .66, .05), .025, None, 'nHideP', 8)
    # one skin in a frame. The others hang over a rail, hair and all, where the wind comes
    frame(m, .74, .64, .72, 'nHideP' if f == 1 else None, .46, .6)
    for y in (-.62, .0, .36): m.rod((.6, y, 0), (.6, y, .56), .024, .02, 'nPostL', 7)
    m.rod((.6, -.7, .54), (.6, .44, .54), .02, None, 'nPost', 7)
    for k, (y, w, a, b, c) in enumerate(((-.46, .27, .36, .3, 'nHideR'), (-.15, .25, .33, .36, 'nCowK'), (.18, .27, .37, .31, 'nHideD')) if f == 1 else ()):
        for d, l in ((1, a), (-1, b)): P = [(-.5, 0), (.5, 0), (.46, -.35), (.62, -.82), (.45, -.95), (.24, -.72), (.06, -1), (-.08, -1), (-.24, -.72), (-.47, -.95), (-.6, -.8), (-.44, -.35)]; m.add([(.6+d*(.024+.03*(-t)), y+u*w, .555+t*l) for u, t in P], [tuple(range(12))], c); d > 0 and m.add([(.632+.03*(-t), y+u*w*.5, .5+t*l*.62) for u, t in P], [tuple(range(12))], {'nHideR': 'nHideP', 'nCowK': 'nHideD', 'nHideD': 'nHideR'}[c]) if k != 1 else None
    # the beam on which hair and fat come off: a wet skin, and the knife with two handles
    m.rod((.3, -.98, .03), (.02, -.74, .38), .085, .075, 'nPlankL', 11); [m.rod((.04+d*.07, -.76, .33), (.04+d*.14, -.66, 0), .018, None, 'nPost', 6) for d in (-1, 1)]; A, B = Vector((.3, -.98, .03)), Vector((.02, -.74, .38)); e = (B-A).normalized(); w = e.cross(Vector((0, 0, 1))).normalized(); up = w.cross(e); up = up if up.z > 0 else -up
    for i in range(5 if f == 1 else 0): t0, t1 = .22+.14*i, .22+.14*(i+1); V = [A.lerp(B, t)+w*.1*math.sin(g)*(1.1 if g else 1)+up*.1*math.cos(g) for t in (t0, t1) for g in (-1.5, -.75, 0, .75, 1.5)]; m.add([tuple(v) for v in V], [(g, g+1, g+6, g+5) for g in range(4)], 'nHideW' if i < 3 else 'nHideP')
    K = A.lerp(B, .66)+up*.115; m.rod(K-w*.15, K+w*.15, .012, None, 'iron', 6); [m.rod(K+w*d*.15, K+w*d*.2, .016, None, 'nPost', 6) for d in (-1, 1)]
    m.turn(.86, -.82, .012, [(.16, 0), (.13, .08), (.05, .15), (.01, .17)], 'nBark', 11); [m.box(.86+.12*math.cos(i*2.4)-.03, -.82+.11*math.sin(i*2.4)-.01, .03+.02*(i % 3), .86+.12*math.cos(i*2.4)+.03, -.82+.11*math.sin(i*2.4)+.012, .045+.02*(i % 3), ('nBark', 'nPlank')[i % 2]) for i in range(12)]; m.basket(.58, -.86, .012, 1.05, 'nBark'); cask(m, -.02, .16, .012, .09, .16); m.turn(-.9, .12, .012, [(.05, 0), (.065, .1), (.055, .1)], 'nPlankL', 9); m.turn(-.9, -.9, .012, [(.05, 0), (.065, .1), (.055, .1)], 'nPlankL', 9)
    [spray(m, x, y, .01, .1, ('leafB', 'brushL', 'fern'), x*4) for x, y in ((.92, .92), (-.94, .36), (.34, -.98))]


# ---------- the cheese room ----------
def wheel(m, x, y, z, r=.05, h=.032, mat='nCheese'): m.turn(x, y, z, [(r*.9, 0), (r, h*.3), (r, h*.7), (r*.9, h), (.002, h)], mat, 12)
def ncheese(m, f, v):
    """Found: pots with holes, often called presses for cheese, though many had other uses. Tacitus says that people across the Rhine ate curdled
    milk. A guess: all of this room. I gave it what such a room needs: a floor above the wet, slats for wind, and a roof against the sun."""
    m.r.seed(95); m.ground(2, 'nEarth', .07); R = (-.84, .02, .7, .86); x0, y0, x1, y1 = R; fl, h = .12, .66
    for x in (-.78, -.3, .18, .64):
        for y in (-.3, .08, .8): m.box(x-.05, y-.05, 0, x+.05, y+.05, fl, 'nTuff')
    m.box(x0-.04, -.36, fl-.02, x1+.04, y1+.02, fl+.02, 'nPost'); [m.box(x0-.04+.098*i, -.37, fl+.02, x0+.05+.098*i, y0, fl+.032, 'nPlankL' if i % 3 else 'nPlank') for i in range(17)]
    m.box(x0, y0, fl, x1, y1, h, 'nPlank'); 
    for s, L in (('r', .84), ('b', 1.54), ('l', .84)):
        [m.on(R, s, 0, L, fl+.05*i, fl+.05*i+.042, 0, .012+.006*(i % 2), 'nPlankL' if (i*3+ord(s)) % 4 == 0 else 'nPlank') for i in range(8)]; a, b = (.14, L-.14); m.on(R, s, a, b, .34, .47, .01, .022, 'dark'); [m.on(R, s, a+(b-a)*i/(round((b-a)/.05))-.011, a+(b-a)*i/(round((b-a)/.05))+.011, .34, .47, .018, .034, 'nPostL') for i in range(round((b-a)/.05)+1)]; [m.on(R, s, u-.024, u+.024, fl, h, 0, .036, 'nPost') for u in (.02, L-.02)]
    # the front stands open by day: three shelves of cheese, pale above and brown below, for they ripen downwards
    m.on(R, 'f', .05, 1.06, fl+.02, .5, .0, .012, 'dark'); [m.on(R, 'f', .05, 1.06, z, z+.016, .0, .1, 'nPlankL') for z in (fl+.045, fl+.155, fl+.265)]; [m.on(R, 'f', u-.016, u+.016, fl+.02, .5, 0, .104, 'nPost') for u in (.05, .55, 1.06)]
    for j in range(3 if f == 1 else 0): [wheel(m, x0+.12+.118*i+(.02 if i > 3 else 0), y0-.055, fl+.061+.11*j+.036*k, .049, .034, ('nCheeseD', 'nCheese', 'nCheeseL')[(j+(i % 4 == 0)*(k == 0)) % 3]) for i in range(8) for k in range(2 if (i+j) % 3 else 1)]
    m.on(R, 'f', 1.14, 1.42, fl+.02, .5, 0, .03, 'nPostL'); m.on(R, 'f', 1.16, 1.4, fl+.02, .48, .025, .034, 'dark'); m.on(R, 'f', 1.17, 1.28, fl+.03, .3, .03, .036, 'nWarm'); m.at(x0+1.4, y0-.03, 0, -1.2); m.box(-.005, -.24, fl+.02, .016, 0, .48, 'nPlankL'); m.at()
    reed(m, x0, y0, x1, y1, h+.02, .6, .1, .36, .36, .7)
    # cloths of curd drip from a rail into a tub
    for x in (-.78, -.1): m.rod((x, -.46, 0), (x, -.46, .56), .02, .016, 'nPost', 7)
    m.rod((-.84, -.46, .54), (-.04, -.46, .54), .018, None, 'nPostL', 6)
    for i, x in enumerate((-.62, -.44, -.26) if f == 1 else ()): m.rod((x, -.47, .54), (x, -.47, .44), .006, None, 'rope', 4); m.ball(x, -.47, .36, .056, 'nCurd', 1.2, 9); m.rod((x, -.47, .4), (x, -.47, .46), .02, .03, 'linen', 7)
    m.turn(-.44, -.56, .012, [(.2, 0), (.22, .13), (.2, .13), (.19, .1)], 'nPlank', 16); m.turn(-.44, -.56, .03, [(.215, 0), (.217, .02)], 'nPostL', 16); m.cyl(-.44, -.56, .1, .115, .19, None, 'nCurd' if f == 1 else 'nPlankL', 16); m.rod((-.5, -.5, .11), (-.62, -.42, .44), .01, None, 'nPlankL', 5); [m.ball(-.44+.1*math.cos(a), -.56+.09*math.sin(a), .118, .028, 'nCheeseL', .5, 7) for a in ((.4, 1.9, 3.3, 4.9) if f == 1 else ())]
    # the press: a long beam with a stone at its end
    m.box(.16, -.7, 0, .44, -.46, .13, 'nPost'); f == 1 and wheel(m, .3, -.58, .13, .08, .05, 'nCheeseL'); m.cyl(.3, -.58, .18, .21, .085, None, 'nPlankL', 12); m.rod((.3, -.58, .21), (.3, -.58, .3), .026, None, 'nPost', 7); m.rod((.06, -.58, 0), (.06, -.58, .42), .026, None, 'nPostL', 7); m.rod((.06, -.58, .34), (.86, -.58, .28), .024, .018, 'nPlankL', 7); m.rod((.78, -.58, .28), (.78, -.58, .15), .008, None, 'rope', 4); m.ball(.78, -.58, .1, .075, 'nTuff', .95, 9)
    # pots with holes, pails of this morning, the salt without which none of it keeps, and a stool
    for i, (x, y) in enumerate(((-.02, -.84), (.14, -.9), (.3, -.84))): m.turn(x, y, .012, [(.035, 0), (.055, .035), (.066, .07), (.056, .07), (.045, .04)], ('greyC', 'nTuffL', 'greyC')[i], 11); m.ball(x, y, .07, .045, 'nCurd', .5, 8); [m.ball(x+.056*math.cos(a), y+.056*math.sin(a), .045, .008, 'dark', 1, 5) for a in (-2.2, -1.5, -.8, -.1)]
    for x, y in ((-.78, -.82), (-.62, -.9), (.84, -.2)): m.turn(x, y, .012, [(.055, 0), (.066, .11), (.056, .11), (.05, .09)], 'nPlankL', 11); m.cyl(x, y, .09, .105, .054, None, 'nCurd', 11); m.turn(x, y, .07, [(.0625, 0), (.064, .018)], 'nPost', 11)
    m.basket(.6, -.86, .012, 1.1, 'nCurd'); m.cyl(-.86, -.56, .1, .125, .07, None, 'nPlankL', 10); [m.rod((-.86+.05*math.cos(a), -.56+.05*math.sin(a), .1), (-.86+.07*math.cos(a), -.56+.07*math.sin(a), 0), .01, None, 'nPost', 5) for a in (.3, 2.4, 4.5)]
    m.ladder((.52, -.56, 0), (.52, -.37, .13), .09, 2); [spray(m, x, y, .01, .1, ('leafB', 'brushL', 'fern'), x*4) for x, y in ((.92, .92), (-.94, .3), (.93, -.5))]


# ---------- trees ----------
LEAF = {'beech': {1: ('beechB', 'beechA', 'beechC'), 2: ('fallB', 'fallA', 'fallC'), 3: None}, 'alder': {1: ('alderB', 'alderA', 'alderC'), 2: ('aldfB', 'aldfA', 'aldfC'), 3: None}}
def a_beech(m, f, v, k=1., x=0, y=0, full=True):
    """A smooth grey trunk, and leaves in wide flat storeys. In winter the finest twigs of all trees."""
    m.at(x, y, 0, v*2.1+x*5); H = (1.02, .78)[v % 2]*k; L = LEAF['beech'][f]; fork = (.03, .02, H*.5); m.rod((0, 0, 0), fork, .074*k, .056*k, 'beechT', 10); m.rod((-.03, -.03, .0), (.012, -.012, H*.3), .05*k, .03*k, 'beechTD', 7); m.rod(fork, (.05, .03, H*1.2), .05*k, .02*k, 'beechT', 8)
    [m.rod((math.cos(a)*.15*k, math.sin(a)*.15*k, 0), (0, 0, .11*k), .02*k, .036*k, 'beechTD', 6) for a in (.3, 1.7, 3, 4.4, 5.5)]
    rings = ((.58, 5, .37, .225), (.84, 5, .36, .225), (1.1, 4, .27, .21), (1.34, 2, .1, .19)) if full else ((.7, 4, .3, .22), (1.02, 3, .24, .21), (1.3, 2, .1, .18)); n = 0
    for z, c, q, r in rings:
        for i in range(c): a = i*TAU/c+z*3+v; t = q*(1+.16*math.sin(i*2.7+v)); bough(m, (fork[0], fork[1], max(.3*H, H*z-.26*k)), (t*k*math.cos(a), t*k*math.sin(a), H*z+.05*math.sin(i*3)), r*k, None if L is None else L, 50+n+v*31, .5, 'beechT' if L else 'beechTD', .024*k, fullness=1.08); n += 1
    m.at()
def a_alder(m, f, v, k=1., x=0, y=0):
    """Many stems from one foot, narrow, and dark against the water. Its leaves fall green. In winter it is purple with catkins."""
    m.at(x, y, 0, v*1.9+x*4); L = LEAF['alder'][f]; n = 0
    for i, (a, q, H) in enumerate(((.2, .07, 1.3), (2.3, .15, 1.02), (4.3, .13, .84)) if v % 2 == 0 else ((1.1, .06, 1.16), (3.9, .16, .9))):
        bx, by = .05*math.cos(a)*k, .05*math.sin(a)*k; tx, ty = q*math.cos(a)*k, q*math.sin(a)*k; H *= k; m.rod((bx, by, 0), (tx, ty, H*.55), .04*k, .027*k, 'alderT', 8); m.rod((tx, ty, H*.55), (tx*1.1, ty*1.1, H), .027*k, .008*k, 'alderT', 6)
        for j in range(6):
            z = H*(.3+.66*j/5); r = (.17, .175, .16, .14, .115, .085)[j]*k; b = j*2.4+i; d = (.17, .16, .13, .1, .06, .01)[j]*k; tip = (tx+d*math.cos(b), ty+d*math.sin(b), z); bough(m, (tx*.9, ty*.9, z-.12*k), tip, r, L, 90+n+v*17, .86, 'alderT', .018*k); n += 1
            if f != 1: [m.ball(tip[0]+r*.7*math.cos(c), tip[1]+r*.7*math.sin(c), z-.02-.02*(c > 3), .014, 'cone', 1.2, 5) for c in (.4, 2.2, 4.1)]
            if f == 3: [m.rod((tip[0]+r*.8*math.cos(c), tip[1]+r*.8*math.sin(c), z+.02), (tip[0]+r*.85*math.cos(c), tip[1]+r*.85*math.sin(c), z-.05), .009, .007, 'catkin', 4) for c in (1, 2.9, 4.8, 5.9)]
    m.at()
def nedge(m, f, v):
    """The edge of the forest: high trunks close together, hazel and fern before them, and one path of split logs that goes in.
    v: 0 with the path, 1 and 2 closed, for the rest of the edge. It has no ground of its own: the land of the page runs on below it."""
    m.r.seed(231+v); way = lambda t: (-.28+.2*math.sin(t*1.9+.6), t) # the path runs away from us
    if not v:
        P = [(way(t)[0]-.24, t) for t in [-1.46+.3*i for i in range(10)]]; Q = [(way(t)[0]+.24, t) for t in [1.24-.3*i for i in range(10)]]; f < 3 and m.prism(P+Q, .002, .006, 'nMud')
        for i in range(23): x, y = way(-1.38+.12*i); j = .02*(i % 3); m.rod((x-.22-j, y-.01, .026), (x+.2+j, y+.015, .026), .032, .028, ('nPlank', 'nPost', 'nPlankL', 'nPost')[i % 4], 7)
    wood = ((-1.2, 1.2, 'b', 1.05), (-.78, 1.3, 'b', .92), (.34, 1.28, 'b', 1.02), (.86, 1.22, 'b', 1.08), (1.3, 1.1, 'a', .95), (-1.3, .62, 'b', .98), (-.86, .78, 'a', 1.), (.42, .76, 'b', .9), (1.0, .66, 'b', .98), (-1.22, .1, 'b', 1.02), (-.82, .2, 'b', .84), (-1.28, -.42, 'a', .98), (.56, .22, 'b', .86), (1.3, .3, 'b', .82), (-.94, -.78, 'b', .74))
    if v: wood = [(x*(-1 if v == 2 else 1)+m.r.uniform(-.1, .1), y+m.r.uniform(-.1, .1), s, k*m.r.uniform(.92, 1.06)) for x, y, s, k in wood if (x, y) != (-.94, -.78)]+[(-.2, .95, 'b', .98), (-.15, .25, 'b', .92), (.02, -.35, 'a', .9), (-.5, -.5, 'b', .86), (.95, -.42, 'b', .8)]
    for i, (x, y, s, k) in enumerate(wood):
        (a_beech(m, f, i % 2, k*1.02, x, y, False) if s == 'b' else a_alder(m, f, i, k, x, y))
    under = {1: ('leafB', 'brushL', 'fern'), 2: ('fernD', 'rustA', 'goldL'), 3: ('fernD', 'hayA', 'logmoss')}[f]
    for i in range(34): a, b = m.r.uniform(-1.4, 1.4), m.r.uniform(-1.3, 1.3); (v or abs(a-way(b)[0]) > .33 and (b > -.3 or a < -.6)) and spray(m, a, b, .01, m.r.uniform(.1, .2), under, i)
    for x, y, r in ((.72, -.2, .15), (1.16, -.1, .13), (-.72, -.42, .14), (-1.3, -1.0, .15)): m.leaves(x, y, r*.8, r, ('leafB', 'brushL', 'leafC') if f == 1 else ('goldL', 'rustA', 'fernD'), .8, 70, .04) if f < 3 else [m.rod((x, y, 0), (x+r*math.cos(c), y+r*math.sin(c), r*1.8), .009, .004, 'brushB', 4) for c in range(7)]
    for i in range(11): litter(m, m.r.uniform(-1.2, 1.2), m.r.uniform(-.7, 1.2), .46, i, ('fallA', 'fallC', 'fallB') if f > 1 else ('fernD', 'logmoss', 'fallB'), .014, 60 if f == 2 else 5 if f == 3 else 26)
    if v: return
    # what was felled for it lies here still
    for x, y, r in ((.44, -.72, .1), (.95, -.62, .085), (.3, -.3, .09), (1.2, -1.1, .075)): m.cyl(x, y, 0, .1, r*1.2, r, 'beechTD', 11); m.cyl(x, y, .1, .108, r*.9, None, 'cut', 11); m.cyl(x+.01, y, .108, .109, r*.4, None, 'woodL', 9)
    for i, (y, z) in enumerate(((-1.24, .07), (-1.09, .07), (-1.165, .195))): m.rod((.3+.05*i, y, z), (1.1-.04*i, y, z), .07, .062, 'beechT', 10); [m.rod((x, y, z), (x+d*.01, y, z), .054, None, 'cut', 10) for x, d in ((.3+.05*i, -1), (1.1-.04*i, 1))]
    m.rod((.5, -.78, .12), (.68, -.9, .32), .012, None, 'nPlankL', 5); m.box(.47, -.8, .1, .53, -.74, .16, 'iron')

MODELS = {'nlong': (nlong, 3, [1], 1), 'nstrip': (nstrip, 2, [1], 2), 'nstone': (nstone, 3, [1], 1), 'ntanner': (ntanner, 2, [1, 2], 1), 'ncheese': (ncheese, 2, [1, 2], 1)} # the trees are in north_woods.py, the homes in north_homes.py

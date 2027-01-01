# What makes a place where people build look like one: trenches with their earth beside them, a way for the carts, stone in
# piles by size, a roof of canvas with a bench below it, and a pot over a small fire. gods.py, halls.py, water.py and town.py use it.
# Nobody stands in these pictures: the men come from the page, and are gone when the work waits.
import math
from kit import S
import detail_fittings as detail
import yard_tools as tools
import sites

S.update({
    'trenchD': ('#4a3626', '#38291d', 9, ''), 'trenchL': ('#a98a62', '#8f714c', 9, ''), 'spoilA': ('#8f6f4b', '#745739', 12, ''), 'spoilB': ('#77593c', '#5f462e', 12, ''),
    'wayA': ('#a88c66', '#93774f', 9, ''), 'wayB': ('#846745', '#6d5336', 9, ''), 'tarpA': ('#e0cfa9', '#c4b084', 6, ''), 'tarpB': ('#c4ad80', '#a48d62', 6, ''), 'ember': ('#d9692e', '#b04a22', 9, ''), 'ashP': ('#a39c92', '#857e75', 9, ''),
})


def ways(m, points, gauge=.13, z=.019):
    """Two ruts of cart wheels, and between them what the oxen trod."""
    for (x, y), (u, v) in zip(points, points[1:]):
        l = math.hypot(u-x, v-y); c, s = (u-x)/l, (v-y)/l; n = max(1, round(l/.09))
        for i in range(n):
            a, b = i*l/n, (i+1)*l/n+.004; e = .012*math.sin(i*2.1)
            at = lambda t, q: (x+c*t-s*q, y+s*t+c*q, z)
            for q, w, mt, up in ((-gauge, .03, 'wayB', .002), (gauge, .03, 'wayB', .002), (e, .065, 'wayA', 0)):
                m.add([(*at(a, q-w)[:2], z+up), (*at(b, q-w)[:2], z+up), (*at(b, q+w)[:2], z+up), (*at(a, q+w)[:2], z+up)], [(0, 1, 2, 3)], mt)


def spoil(m, x0, y0, x1, y1, r=.11, h=.1):
    """The earth out of a trench: a long low bank that never has one height."""
    l = math.hypot(x1-x0, y1-y0); c, t = (x1-x0)/l, (y1-y0)/l; n = max(3, round(l/.07)); rows = []
    for i in range(n+1): # one ridge, with a broken top and feet of uneven width
        u = i/n; end = min(1, 4.5*u+.12, 4.5*(1-u)+.12); k = h*end*(.8+.2*math.sin(i*1.3+x0*3)+.13*math.sin(i*3.1)); p = r*(.55+.45*end); w0, w1 = p*(1.25+.3*math.sin(i*2.2)), p*(1.25+.3*math.sin(i*1.7+2))
        at = lambda q, z: (x0+(x1-x0)*u-t*q, y0+(y1-y0)*u+c*q, z)
        rows.append([at(-w0, 0), at(-w0*.62, k*.62), at(-.012*(i % 3), k), at(w1*.55, k*.7), at(w1, 0)])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(4): m.add([a[j], b[j], b[j+1], a[j+1]], [(0, 1, 2), (0, 2, 3)], 'spoilB' if (i*3+j*2) % 7 in (0, 3) else 'spoilA')
    for i in range(round(l*16)): u = (i*.618) % 1; q = r*(1.25+.5*((i*.37) % 1))*(-1)**i; m.ball(x0+(x1-x0)*u-t*q, y0+(y1-y0)*u+c*q, .012, .012+.007*(i % 3), 'spoilB' if i % 2 else 'spoilA', .7, 5)


def trench(m, x0, y0, x1, y1, w=.1, z=.018):
    """Seen from above a ditch is a dark strip with one wall in the sun."""
    along = abs(x1-x0) > abs(y1-y0)
    if along: m.box(x0, y0-w, z-.004, x1, y0+w, z, 'trenchD'); m.box(x0, y0+w*.62, z, x1, y0+w, z+.003, 'trenchL'); m.box(x0, y0-w-.03, z-.004, x1, y0-w, z+.014, 'spoilA')
    else: m.box(x0-w, y0, z-.004, x0+w, y1, z, 'trenchD'); m.box(x0-w, y0, z, x0-w*.62, y1, z+.003, 'trenchL'); m.box(x0+w, y0, z-.004, x0+w+.03, y1, z+.014, 'spoilA')


def profiles(m, e, out=.17, high=.3):
    """At each corner two boards on pegs carry the cords that give the line of the wall."""
    for i in range(4):
        rot, m.rot = m.rot, m.rot+i*math.pi/2
        for a, b in (((-e-out, -e-.13), (-e-out, -e+.15)), ((-e-.13, -e-out), (-e+.15, -e-out))):
            for x, y in (a, b): m.rod((x, y, 0), (x, y, high+.03), .019, .014, 'woodN', 6)
            m.rod((*a, high), (*b, high), .017, None, 'woodL', 4)
        m.rod((-e-out, -e, high+.015), (e+out, -e, high+.015), .0085, None, 'white', 4)
        m.rot = rot


def shelter(m, x, y, w=.34, d=.24, h=.5, rot=0, cloth=('tarpA', 'tarpB'), bench=True):
    """A cloth on four poles, higher in front. Below it what the rain must not reach."""
    off, was = m.off.copy(), m.rot; c, s = math.cos(was), math.sin(was); m.at(off.x+x*c-y*s, off.y+x*s+y*c, off.z, was+rot)
    m.dry = [*getattr(m, 'dry', ()), (m.off.x, m.off.y, (w+d)*.62, off.z+h*.66)] # for the snow: see roofs.py
    for a in (-w, w):
        for b, t in ((-d, h), (d, h*.72)): m.rod((a, b, 0), (a*1.02, b, t+.03), .017, .014, 'pole', 6)
        m.rod((a*1.04, -d-.02, h), (a*1.5, -d-.16, .01), .006, None, 'rope', 4); m.cyl(a*1.5, -d-.16, 0, .05, .014, .011, 'woodL', 5)
    n, k = 8, 4; P = lambda i, j: (-w-.05+(2*w+.1)*i/n, -d-.07+(2*d+.13)*j/k, h+.03-(h*.3)*j/k-.05*math.sin(math.pi*i/n)*math.sin(math.pi*(j+.4)/(k+.8))+.012*((i*3+j) % 2))
    for i in range(n):
        for j in range(k): m.add([P(i, j), P(i+1, j), P(i+1, j+1), P(i, j+1)], [(0, 1, 2), (0, 2, 3)], cloth[(i//2+(i == 5)) % 2])
        a, b = P(i, 0), P(i+1, 0); m.add([a, b, (b[0], b[1]-.006, b[2]-.055-.015*(i % 2)), (a[0], a[1]-.006, a[2]-.055-.015*((i+1) % 2))], [(0, 3, 2, 1), (0, 1, 2, 3)], cloth[(i//2) % 2])
    for a in (-w, w): m.rod((a, -d-.06, h+.025), (a, d+.05, h*.7), .01, None, 'pole', 5)
    if bench:
        m.box(-w*.75, -.03, .13, w*.5, .09, .155, 'woodL'); [m.box(a-.02, -.02, 0, a+.02, .08, .13, 'wood') for a in (-w*.65, w*.4)]
        m.rod((-w*.5, .0, .17), (-w*.1, .05, .175), .012, None, 'woodD', 5); m.box(-w*.1-.03, .03, .16, -w*.1+.03, .07, .2, 'iron'); m.jar(w*.28, .03, .155, .6, 'samian'); m.basket(w*.76, .05, 0, 1); m.box(-w*.9, d*.55, 0, -w*.2, d*.95, .1, 'sack')
    m.off, m.rot = off, was


def hearth(m, x, y, k=1):
    """Stones in a ring, and a pot on three sticks. The embers are enough: smoke and light are for the page."""
    m.cyl(x, y, 0, .012, .13*k, None, 'ashP', 12); m.ball(x, y, .018, .06*k, 'ember', .5, 8)
    for i in range(8): a = i*math.tau/8+.2; m.ball(x+.125*k*math.cos(a), y+.125*k*math.sin(a), .02, .034*k, 'stone' if i % 3 else 'stone2', .8, 6)
    for i in range(3): a = i*math.tau/3+.5; m.rod((x+.16*k*math.cos(a), y+.16*k*math.sin(a), 0), (x-.012*math.cos(a), y-.012*math.sin(a), .34*k), .011, .009, 'woodD', 5)
    m.rod((x, y, .33*k), (x, y, .2*k), .005, None, 'iron', 4); m.turn(x, y, .09*k, [(.03*k, 0), (.06*k, .03*k), (.062*k, .07*k), (.045*k, .1*k), (.052*k, .11*k)], 'soot', 10)
    for i in range(3): m.rod((x+.2*k, y-.05+.045*i, .02), (x+.38*k, y-.02+.045*i, .024), .018, None, 'bark', 6)


def shears(m, x, y, high, load='travL', lift=.35, size=(.15, .11, .12)):
    """Two poles tied at the top, held by ropes, and a block that hangs from them."""
    for s in (-1, 1): m.rod((x+s*.2*high, y, 0), (x-s*.02, y+.02, high), .03, .022, 'wood', 7)
    detail.lash(m, x, y+.02, high-.03, .045)
    for a, b in ((-.25, .55), (.25, .55), (0, -.5)): m.rod((x, y+.02, high-.03), (x+a*high, y+b*high, .01), .006, None, 'rope', 4)
    w, d, h = size; m.rod((x, y+.02, high-.06), (x, y+.02, lift+h+.1), .008, None, 'rope', 4); [m.rod((x+s*w*.5, y+.02, lift+h), (x, y+.02, lift+h+.12), .006, None, 'rope', 4) for s in (-1, 1)]
    m.box(x-w/2, y+.02-d/2, lift, x+w/2, y+.02+d/2, lift+h, load)


def sledge(m, x, y, rot=0, load='travL'):
    """A block on its way: a sledge of two beams, and round logs in front of it."""
    off, was = m.off.copy(), m.rot; c, s = math.cos(was), math.sin(was); m.at(off.x+x*c-y*s, off.y+x*s+y*c, off.z, was+rot)
    for i in range(4): m.rod((-.13, -.3+i*.15, .03), (.13, -.3+i*.15, .03), .027, None, 'bark' if i % 2 else 'woodN', 7)
    for a in (-.08, .08): m.rod((a, -.2, .078), (a, .22, .078), .02, None, 'woodL', 6)
    m.box(-.11, -.12, .1, .11, .17, .27, load); m.rod((-.12, .02, .1), (-.12, .02, .28), .008, None, 'rope', 4); m.rod((.12, .02, .1), (.12, .02, .28), .008, None, 'rope', 4); m.rod((-.12, .02, .278), (.12, .02, .278), .008, None, 'rope', 4); m.rod((0, -.2, .09), (.05, -.48, .02), .008, None, 'rope', 4)
    m.off, m.rot = off, was


def course(m, x0, y0, x1, y1, h, mats, step=.17, z=.018, seed=0):
    """One row of squared stones in the trench. The joints do not meet those below, and the last stone is still missing."""
    along = abs(x1-x0) > abs(y1-y0); l = (x1-x0) if along else (y1-y0); n = max(1, round(l/step))
    for i in range(n):
        a, b = i*l/n+.004, (i+1)*l/n-.004; t = h*(1+.06*((i*5+seed) % 3-1)); mt = mats[(i*3+seed) % len(mats)]
        m.box(*((x0+a, y0, z, x0+b, y1, z+t) if along else (x0, y0+a, z, x1, y0+b, z+t)), mt)


def dug(m, x0, y0, x1, y1, z=.0175):
    """A part that lies deeper already: darker earth in strips, as the spade took it, with a lit edge at the far side."""
    n = max(2, round((y1-y0)/.085))
    for i in range(n):
        a, b = y0+(y1-y0)*i/n, y0+(y1-y0)*(i+1)/n; e, f = .05*math.sin(i*2.3), .05*math.sin(i*1.4+1); m.box(x0+abs(e), a, z-.004, x1-abs(f), b, z, 'dig' if i % 3 else 'spoilB'); m.box(x0+abs(e), b-.016, z, x1-abs(f), b, z+.001, 'wayA' if i % 2 else 'trenchL')
    m.box(x0, y1, z-.004, x1, y1+.03, z+.012, 'trenchL')


# ---------- the first works of the port and of the inn at the gate: see water.py ----------
def rammer(m, x, y, high, pile=.34, z=0):
    """Three poles, and a heavy block of oak that two people pull up and let fall on the head of a pile."""
    for a in (1.3, 3.4, 5.5): m.rod((x+.3*high*math.cos(a), y+.3*high*math.sin(a), z), (x+.02*math.cos(a), y+.02*math.sin(a), z+high), .027, .02, 'wood', 7)
    detail.lash(m, x, y, z+high-.03, .05); m.cyl(x, y, z-.04, z+pile, .055, .05, 'woodL', 9); m.cyl(x, y, z+pile-.03, z+pile, .06, None, 'iron', 9)
    m.cyl(x, y, z+pile+.14, z+pile+.38, .085, .08, 'woodD', 10); [m.cyl(x, y, z+pile+q, z+pile+q+.022, .088, None, 'iron', 10) for q in (.16, .33)]
    m.rod((x, y, z+pile+.38), (x, y, z+high-.05), .009, None, 'rope', 4)
    for s in (-1, 1): m.rod((x, y, z+high-.06), (x+s*.34, y+.42, z+.16), .007, None, 'rope', 4); detail.coil(m, x+s*.36, y+.46, z+.002, .05)


def screw(m, a, b, r=.085):
    """A long barrel with a screw in it. Somebody turns it, and the pit gets dry."""
    from mathutils import Vector
    a, b = Vector(a), Vector(b); d = b-a; u = d.orthogonal().normalized(); w = d.normalized().cross(u); m.rod(a, b, r, None, 'woodL', 12)
    n = 26
    for i in range(n):
        t, q = i/n, (i+1)/n; g, h = t*math.tau*4, q*math.tau*4; m.rod(a+d*t+(u*math.cos(g)+w*math.sin(g))*r*1.02, a+d*q+(u*math.cos(h)+w*math.sin(h))*r*1.02, .013, None, 'woodD', 4)
    for t in (.03, .97): m.rod(a+d*(t-.012), a+d*(t+.012), r*1.12, None, 'iron', 12)
    m.rod(b, b+d.normalized()*.12, .018, None, 'wood', 6); e = b+d.normalized()*.11; m.rod(e-u*.13, e+u*.13, .014, None, 'woodD', 5)
    for s in (-1, 1): m.rod((b.x+s*.11, b.y, 0), (b.x, b.y, b.z-.03), .018, None, 'wood', 6)


def port_works(m, Q):
    """A dam of boards keeps the sea out of one corner, and in the dry pit the first blocks of the wall lie already."""
    import water
    z = Q-.003; m.at(0, 0, z)
    # the pit at the front corner: wet earth, a puddle, two courses of stone and the barrel that lifts the water over the boards
    m.box(-1.84, -1.84, 0, -.3, -.78, .004, 'trenchD'); m.box(-1.84, -.8, 0, -.3, -.76, .016, 'trenchL'); m.box(-.32, -1.84, 0, -.28, -.76, .016, 'trenchL')
    m.prism([(-.95+.38*math.cos(i*.7)*(1+.15*math.sin(i*2)), -1.16+.2*math.sin(i*.7)) for i in range(9)], .004, .007, 'mudwater')
    for k in range(3): course(m, -1.82, -1.84, -.5-.3*k, -1.62, .11, ('travA', 'wtQuayS', 'travA'), .26, .004+.114*k, k)
    course(m, -1.84, -1.6, -1.62, -.95, .11, ('travA', 'wtQuayS'), .24, .004, 1); screw(m, (-.82, -1.15, .05), (-.44, -1.98, .46)); m.ladder((-.5, -.95, .0), (-.42, -.68, .26), .05, 4)
    # piles go in along the edge
    for x, h in ((.05, .2), (.35, .24), (.65, .3)): m.cyl(x, -1.82, -.02, h, .055, .05, 'wtOldC', 9); m.cyl(x, -1.82, h-.005, h, .046, None, 'cut', 9)
    rammer(m, 1.0, -1.78, 1.25, .36); [m.rod((.45, -1.3+.11*k, .055), (1.5, -1.26+.11*k, .055), .05, .044, 'wtOldC' if k % 2 else 'bark', 8) for k in range(3)]; [m.rod((1.5, -1.26+.11*k, .055), (1.64, -1.255+.11*k, .055), .044, .008, 'cut', 8) for k in range(3)]
    # the yard behind it
    ways(m, [(.35, 1.95), (.3, .9), (-.25, .1), (-1.0, -.3)], .13, .004); sledge(m, -.02, .48, .55, 'travA')
    for k, (x, y, rows) in enumerate(((-1.78, -.5, (4, 3, 2)), (-1.78, -.24, (4, 3)), (-1.78, .02, (3,)))): sites.blocks(m, x, y, rows, 'travA', (.22, .2, .14))
    shelter(m, -1.28, 1.22, .42, .28, .56, math.pi/4); hearth(m, -.52, 1.55); m.logs(.95, 1.3, 1.85, 5, 3, .055, 'bark'); m.logs(.95, .86, 1.75, 4, 2, .04, 'woodN')
    sites.lime_pit(m, 1.35, .35, .24, .16); m.turn(.85, .2, 0, [(.25, 0), (.13, .11), (.015, .18)], 'gravel', 11); sites.spade(m, .95, .1, .06); tools.hod(m, 1.35, -.02, .004, 'rubble')
    spoil(m, -.1, -.62, .9, -.62, .09, .12); detail.coil(m, 1.66, -1.5, .004, .09); detail.prints(m, (.5, 1.5), (.4, -.4), .004, 9, 'dig')
    for x, y in ((-1.84, 1.84), (1.84, 1.84), (1.84, -.9)): m.rod((x, y, 0), (x, y, .34), .018, None, 'white', 6)
    for a, b in (((-1.84, 1.84), (1.84, 1.84)), ((1.84, 1.84), (1.84, -.9))): m.rod((*a, .3), (*b, .3), .0075, None, 'rope', 4)
    m.at()


def inn_works(m, I):
    """The street runs through it from the first day, so the carts come in between the walls. The shed stands before the house does."""
    import water
    x0, y0, x1, y1 = I; S_ = ('rubble', 'wtLimeP', 'rubble')
    m.box(x0, y0, .014, x1, y1, .1, 'stone2'); m.box(x0+.12, y0+.12, .1, x1-.12, y1-.12, .104, 'trenchD'); [m.box(x0+.66+.72*k, y0+.1, .1, x0+.74+.72*k, y1-.1, .24, 'wtLimeP') for k in range(4)]
    for k in range(6): course(m, x0, y1-.11, x1-.34*k, y1, .07, ('brick', 'rawbrick', 'brick', 'brick'), .15, .1+.07*k, k) # the back wall climbs towards the chimney
    for k in range(5): course(m, x0, y0+.0, x0+.11, y1-.11-.1*k, .07, ('brick', 'brick', 'rawbrick'), .15, .1+.07*k, k)
    for a, b, n in ((x0+.11, x0+.38, 4), (x0+.62, x0+1.0, 3), (x0+2.1, x1, 3)):
        for k in range(n): course(m, a, y0, b-.05*k, y0+.11, .07, ('brick', 'rawbrick'), .15, .1+.07*k, k)
    course(m, x1-.11, y0+.11, x1, y1-.11, .07, ('brick', 'rawbrick'), .15, .1); m.box(x0+.38, y0-.01, .1, x0+.42, y0+.12, .56, 'woodN'); m.box(x0+.58, y0-.01, .1, x0+.62, y0+.12, .56, 'woodN'); m.box(x0+.35, y0-.01, .54, x0+.65, y0+.12, .59, 'woodN') # the frame of the door waits for its wall
    for x in (-1.75, -1.2, -.65): m.rod((x, y1+.11, 0), (x, y1+.11, .86), .017, .014, 'pole', 6)
    m.rod((-1.84, y1+.11, .44), (-.5, y1+.11, .44), .012, None, 'pole', 5); m.box(-1.82, y1+.01, .45, -.55, y1+.12, .47, 'woodL'); m.ladder((-.2, 1.3, .1), (-.42, y1-.1, .5), .05, 6)
    # the shed for the carts: a frame of round posts, and half a roof of boards
    a, b, c, d = 1.2, -1.52, 1.86, .5
    for y in (b, (b+d)/2, d):
        for x, h in ((a, .52), (c, .72)): m.rod((x, y, 0), (x, y, h), .027, .022, 'wtOldC', 7)
        m.rod((a-.08, y, .5), (c+.06, y, .735), .02, None, 'woodN', 6)
    for x, h in ((a, .53), (c, .73)): m.rod((x, b-.08, h), (x, d+.08, h), .022, None, 'woodN', 6)
    n = 12
    for i in range(7): y = d+.06-i*(d-b+.12)/n; m.box(a-.1, 0, 0, a-.1, 0, 0, 'woodL'); m.add([(a-.1, y-.155, .53), (c+.08, y-.155, .775), (c+.08, y, .775), (a-.1, y, .53), (a-.1, y-.155, .51), (c+.08, y-.155, .755), (c+.08, y, .755), (a-.1, y, .51)], [(0, 1, 2, 3), (4, 5, 1, 0), (0, 3, 7, 4)], ('wtOldB', 'wtOldA', 'wtOldC')[i % 3])
    m.dry = [*getattr(m, 'dry', ()), (1.53, .05, .36, .3)]; m.ladder((a-.3, -.62, 0), (a-.06, -.6, .6), .05, 6)
    # below it the first cart has found a place
    for s in (-1, 1): m.rod((1.53+s*.19, .1, .13), (1.53+s*.215, .1, .13), .125, None, 'wood', 14)
    m.box(1.36, -.16, .13, 1.7, .36, .16, 'woodL'); m.box(1.36, -.16, .16, 1.385, .36, .23, 'wood'); m.box(1.675, -.16, .16, 1.7, .36, .23, 'wood'); m.rod((1.45, -.16, .14), (1.45, -.5, .03), .014, None, 'woodL', 5); m.rod((1.61, -.16, .14), (1.61, -.5, .03), .014, None, 'woodL', 5)
    # piles by kind, a roof of canvas, a pot on the fire
    m.at(0, 0, .014)
    for k in range(3): sites.bricks(m, -1.84, -.62+.32*k, 4, 3, (6, 5, 3)[k], ('brick', 'rawbrick', 'brick')[k])
    shelter(m, -1.36, -1.3, .4, .27, .55, math.pi/4); hearth(m, -.95, -1.72, .95); m.logs(.86, -1.86, 1.84, 5, 2, .045, 'bark')
    sites.lime_pit(m, -1.1, .38, .2, .13); m.turn(-1.12, -.2, 0, [(.22, 0), (.11, .1), (.015, .16)], 'gravel', 11); sites.spade(m, -1.02, -.3, .05); [m.box(.86, .3+.05*i, 0, 1.02, .34+.05*i, .16, 'tileHoneyRoll' if i % 3 else 'tileHoneyCap') for i in range(5)]
    spoil(m, -.1, 1.99-.1, .9, 1.99-.1, .06, .07); detail.prints(m, (-.3, -1.6), (-.5, .5), .006, 8, 'dig'); m.at()

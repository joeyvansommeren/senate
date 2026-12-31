"""Model the positive impression left by a die. Widths and heights in picture pixels.
Every relief is one continuous surface, even where one stroke crosses another.
"""
import math
import numpy as np
from kit import Model, S
from coin_marks import MARKS

# Old metal in the hollows, rubbed bright on the high parts.
S.update({
    'flan': ('#99633c','#8d5836',.091,''),
    'high': ('#cd925b','#b87948',.19,''),
    'wear': ('#da9d60','#c98a4f',.205,''),
    'crust': ('#825132','#68402c',.41,''),
    'lip': ('#673d2a','#412a21',.45,''),
    'ink': ('#41291e','#41291e',1,'glow'),
})


def soften(a, times=1):
    for _ in range(times):
        for axis in (0,1):
            a = (2*a+np.roll(a,1,axis)+np.roll(a,-1,axis))/4
    return a


class Die:
    def __init__(self, x, y):
        self.x, self.y = x,y
        self.z = np.zeros_like(x)

    def cut(self, shape, height):
        if height > 0:
            self.z = np.maximum(self.z,shape*height)
        else:
            self.z = np.maximum(0,self.z+shape*height)

    def oval(self, x, y, w, h, height, angle=0):
        c,s = math.cos(angle),math.sin(angle)
        u,v = self.x-x,self.y-y
        r = ((c*u+s*v)/w)**2 + ((c*v-s*u)/h)**2
        self.cut(np.maximum(0,1-r)**.47,height)

    def line(self, height, r, *points):
        dist = 1e5
        for (x,y),(a,b) in zip(points,points[1:]):
            dx,dy = a-x,b-y
            u,v = self.x-x,self.y-y
            t = np.clip((u*dx+v*dy)/(dx**2+dy**2),0,1)
            dist = np.minimum(dist,(u-dx*t)**2+(v-dy*t)**2)
        self.cut(np.sqrt(np.maximum(0,1-dist/r**2)),height)

    def form(self, height, *points):
        inside = np.zeros(self.x.shape,bool)
        for (x,y),(a,b) in zip(points,(*points[1:],points[0])):
            if y != b:
                inside ^= ((self.y>y)!=(self.y>b)) & (self.x<x+(self.y-y)*(a-x)/(b-y))
        self.cut(soften(inside.astype(float),3),height)


def temple(d):
    for x in (28,41,54,67):
        d.line(3.1,3.55,(x,39),(x-.4,64))
        d.line(3.7,1.9,(x-4,40),(x+4,40))
        d.line(3.4,1.7,(x-4,62),(x+4,62))
        d.line(-1.35,.86,(x-1,44),(x-1,58))
    d.form(2.4,(17,35),(47,18),(78,35))
    d.line(4,2.1,(18,35),(47,18),(78,35))
    d.line(3.5,2.3,(17,36),(78,36))
    d.oval(47,29,4,4,4.8)
    for x,y in ((20,30),(47,15),(75,30)):
        d.oval(x,y,2.5,3.4,3.1)
    for i in range(3):
        d.line(3.1-i*.52,2.3,(23-i*2,65+4*i),(72+i*2,65+4*i))


def bridge(d):
    d.form(2.3,(15,42),(37,31),(59,31),(80,40),(79,61),(17,61))
    for x in (32,63):
        d.oval(x,59,12,14,-7)
        d.form(-6,(x-12,56),(x+12,56),(x+12,63),(x-12,63))
        arc = [(x+13.8*math.cos(t),58+15*math.sin(t)) for t in np.linspace(-math.pi,0,15)]
        d.line(3.9,2,*arc)
        for i in (3,7,11):
            a,b = arc[i]
            d.line(4.6,1.35,(a,b),(a+(a-x)*.24,b-3.1))
    d.line(3.9,2.25,(15,41),(38,30),(58,30),(80,40))
    d.line(-1.7,1.04,(20,42),(38,34),(58,34),(76,41))
    for x in (18,47,78):
        d.line(3.4,3,(x,57),(x,63))
        d.line(4,1.8,(x-3,62),(x+3,62))
    waves(d,67)


def waves(d, y):
    for x in (24,43,59):
        d.line(2,1.32,(x,y+1),(x+5,y-1),(x+12,y+1),(x+15,y))


def mask(d):
    d.form(2.9,(23,32),(34,22),(60,21),(73,31),(70,53),(58,74),
           (47,79),(37,74),(26,54))
    for x,y in ((23,39),(25,29),(33,23),(42,21),(53,20),(63,23),(71,31),(73,40)):
        d.oval(x,y,6,7,4.3)
        d.oval(x+.8,y,2,2,-3)
    d.line(4.8,2.5,(29,34),(37,35),(44,40))
    d.line(4.8,2.6,(52,36),(61,30),(67,32))
    for x,y,a in ((37,45,.24),(60,41,-.16)):
        d.oval(x,y,8,6,4.2,a)
        d.oval(x,y,6,3.7,-8,a)
        d.oval(x-1,y+9,7,5,4.1)
    d.line(5.7,3.1,(48,38),(46,53),(50,54))
    d.line(-2.7,1.35,(30,33),(37,34),(44,39))
    d.line(-2.4,1.23,(51,34),(59,28),(67,30))
    d.line(-2,1.31,(47,41),(43,53),(48,55))
    d.line(4.4,2,(35,65),(41,61),(52,63),(61,60),(65,55))
    d.form(-6,(32,70),(39,60),(50,63),(58,60),(66,53),(63,63),(55,69),(40,64))
    d.line(4,1.8,(43,68),(53,72),(59,69))


def boat(d):
    d.line(3,1.8,(58,48),(70,23),(74,22))
    for x,y in ((30,42),(38,38),(47,39),(55,43),(63,44)):
        d.oval(x,y,6,9,3.2,-.18)
        d.line(3.9,1.6,(x-4,y-8),(x+2,y-9))
    d.form(3.2,(14,42),(23,48),(70,47),(79,39),(84,37),(78,51),(67,61),
           (29,62),(20,57))
    d.line(4.4,2.2,(14,40),(21,46),(32,48),(69,47),(79,38),(82,36))
    d.line(-2.8,1.54,(23,46),(35,48),(67,47),(75,43))
    d.line(-2.2,1.1,(23,52),(34,55),(66,54),(76,49))
    d.line(4.2,1.9,(23,39),(38,64))
    d.oval(38,63,3.6,6.3,4.7,-.6)
    waves(d,66)


def fish(d):
    d.form(2.65,(56,47),(77,33),(83,32),(78,47),(83,62),(75,61))
    for y in (38,44,52,58):
        d.line(3.2,1.3,(64,47),(77,y))
    for x,y,k in ((35,37,-1),(48,57,1),(32,57,1)):
        d.form(2.72,(x-4,y),(x+12,y+16*k),(x+11,y+4*k),(x+17,y))
    d.oval(41,47,28,16,4.8)
    d.line(4.8,1.9,(31,35),(35,40),(36,48),(34,55),(30,59))
    d.line(-2,1.2,(33,36),(38,43),(38,51),(34,58))
    d.oval(24,43,4,4,5.3)
    d.oval(24,43,2.5,2.5,-5)
    d.line(-3,1.36,(13,50),(20,51),(24,49))
    for j in range(3):
        for i in range(3):
            x,y = 42+i*7+(j%2)*3,40+j*7
            d.line(-2.55,1.16,(x,y-2.5),(x+2,y),(x,y+2.5))


def kiln(d):
    d.form(2.9,(23,70),(25,46),(29,37),(39,29),(39,19),(56,19),(56,29),
           (67,39),(71,49),(73,70))
    d.oval(48,47,23,17,4.3)
    d.line(4,3,(38,20),(57,20))
    d.line(3.8,2.4,(38,29),(57,29))
    for y in (39,47):
        d.line(-2.35,1.17,(28,y),(47,y+1),(68,y))
    for x,y in ((40,34),(53,34),(35,43),(49,43),(61,43)):
        d.line(-1.5,1,(x,y-3),(x,y+3))
    d.line(4.2,2.5,(25,70),(70,70))
    d.line(4.5,3,(35,68),(35,58),(40,52),(50,51),(57,53),(61,58),(61,68))
    d.oval(48,64,10,11,-7)
    d.form(-7,(38,63),(58,63),(58,74),(38,74))


def pick(d):
    d.line(2.8,3.5,(24,73),(62,25))
    d.line(3.5,1.6,(24,72),(59,27))
    d.form(3.6,(17,33),(29,26),(41,23),(54,24),(62,28),(71,38),
           (76,49),(76,63),(72,56),(66,45),(55,36),(42,31),(32,31))
    d.line(4.7,2.2,(50,33),(56,23),(64,28),(58,38),(50,33))
    d.oval(57,31,2,2,-4)
    d.line(3.1,1.7,(20,70),(27,76))


def sheep(d):
    for x in (30,39,54,59):
        d.line(2.4,2.1,(x,53),(x-1,68),(x+2,69))
    d.oval(41,46,23,17,3.4)
    d.oval(19,46,4,8,2.6,.33)
    for x,y in ((24,39),(31,33),(40,30),(49,31),(57,35),(24,50),(32,55),(41,57),
                (51,54),(57,49),(35,43),(46,41)):
        d.oval(x,y,8.2,7.6,4.4)
        d.line(-2.75,1.28,(x+3,y-2),(x+2,y+2),(x-1,y+3),(x-3,y+1))
    d.oval(67,43,9,15,4.9,-.47)
    d.line(-4,1.7,(63,38),(60,42),(62,48),(67,54))
    d.oval(60,37,8,3.6,5.4,-.54)
    d.oval(67,34,8,5.5,4.4,.15)
    d.oval(69,42,2.4,2.4,-6)
    d.line(-3,1.26,(70,52),(76,50))
    d.line(1.7,1.29,(26,71),(65,71))


def hare(d):
    # The long heel is folded under the haunch. One ear turns to the side.
    d.oval(47,27,4.5,15,3.8,-.61)
    d.oval(61,26,4.25,15.2,3.8,.108)
    d.oval(48,27,1.75,11,-2.8,-.55)
    d.oval(61,26,1.5,11.4,-2.6,.065)
    d.oval(21,59,6,6,3.3)
    d.oval(42,53,21,15,4.2,-.3)
    d.oval(54,50,9,16,4,-.4)
    d.oval(63,40,12,9,4.9,.26)
    d.oval(72,43,6,5.2,4.1)
    d.oval(66,38,2.85,2.6,-6)
    d.oval(77,42,1.9,1.6,5)
    d.line(-2.2,1.18,(57,42),(58,46),(62,48),(67,49))
    d.line(-2.28,1.01,(56,58),(51,53),(50,49))
    d.line(-2,.96,(68,46),(74,46))
    d.line(3.4,2.9,(54,53),(57,64),(67,67))
    d.line(-2.2,1.4,(52,56),(53,64))
    d.oval(37,56,14,13,5.8)
    d.line(-2.4,1.32,(37,44),(44,45),(49,51),(49,57),(45,62))
    d.line(4.65,3,(31,66),(47,68),(55,68))
    d.line(2,1.4,(27,72),(65,72))


def ear(d):
    # A bent straw and one dense head. A short beard projects past each grain.
    d.line(3.35,2.1,(31,77),(38,70),(44,61),(47,51),(51,31))
    for j in range(4):
        x,y = 46+j*1.83,55-j*8.15
        for side in (-1,1):
            u,v = x+side*(6.1-.39*j),y+side*1.36
            d.line(2.4,.99,(u,v),(u+side*4+1,v-7),(u+side*6+2,v-12))
            d.oval(u,v,5.08-.24*j,7.61-.29*j,4.55,.18+side*.69)
    d.line(2.4,1.04,(54,23),(56,14))
    d.oval(53,23,4.54,7.3,4.46,.2)
    for i in range(3):
        x,y = 47+i*1.83,53-i*8.15
        d.line(-2.2,1.03,(x-9,y-6),(x-.6,y+1),(x+10,y-2))


def ox(d):
    for s in (-1,1):
        def p(x,y):
            return 48+s*x,y
        d.form(3.3,p(10,32),p(20,27),p(26,21),p(28,15),p(29,25),p(27,31),
               p(20,36),p(12,39))
        d.line(3.65,1.63,p(13,34),p(23,30),p(27,24))
        d.oval(*p(21,41),11,4.74,3.2,-s*.24)
        d.oval(*p(22,41),7,1.5,-2,-s*.24)
    d.form(3.3,(31,32),(47,26),(65,32),(62,47),(57,66),(39,66),(34,49))
    d.oval(48,37,17,11,4.5)
    for s in (-1,1):
        d.line(-2.4,1.22,(48+s*3,44),(48+s*7,42),(48+s*13,41))
        d.line(4.65,2.05,(48+s*5,42),(48+s*14,40))
        d.oval(48+s*10,46,3.13,2.15,-6,s*.23)
        d.line(4.35,1.6,(48+s*6,48),(48+s*4,59))
    d.oval(48,65,13,9,4.9)
    for x in (41,55):
        d.oval(x,63,2.75,2.3,-5)
    d.line(-3,1.23,(40,69),(48,70),(56,69))


def gate(d):
    d.form(2.6,(24,33),(72,33),(72,68),(24,68))
    d.oval(48,57,11.4,13,-6)
    d.form(-5,(37,56),(59,56),(59,72),(37,72))
    arc = [(48+13*math.cos(t),57+14*math.sin(t)) for t in np.linspace(-math.pi,0,17)]
    d.line(4.2,2.5,(35,68),*arc,(61,68))
    d.line(3.5,2.6,(28,33),(68,33))
    for x in (25,71):
        d.form(3.25,(x-7,25),(x+7,25),(x+8,69),(x-8,69))
        for dx in (-5,5):
            d.line(3.8,3,(x+dx,21),(x+dx,27))
        for y in (29,66):
            d.line(4.5,2.2,(x-8,y),(x+8,y))
        for y in (40,54):
            d.line(-5,2,(x,y-3),(x,y+3))
    d.line(4,2.5,(48,41),(48,46))


def oak(d):
    d.oval(49,43,12,27,3.8,.06)
    d.oval(51,25,9,12,3.95,.05)
    for s in (-1,1):
        for i,(x,y) in enumerate(((14,33),(17,47),(12,59))):
            d.oval(49+s*x,y+s*2,13-i,7-i*.45,3.7,s*-.61)
    d.line(4.6,2.05,(40,79),(46,69),(50,28))
    for s in (-1,1):
        for x,y in ((16,32),(20,45),(15,57)):
            d.line(-2.34,1.2,(48+s*2,y+8),(49+s*x,y+s*2))


def petronius(d):
    # Receding curls, a double chin and the nose he has complained about.
    d.form(3.55,(24,71),(36,62),(34,53),(26,43),(26,30),(36,20),(50,16),
           (60,19),(66,28),(66,35),(64,37),(77,47),(75,49),(67,49),
           (68,53),(65,55),(67,59),(64,64),(55,64),(54,68),(63,74),(37,78))
    d.oval(48,34,19,17,4.6)
    d.oval(51,48,13,12,4.7)
    for x,y in ((51,19),(43,20),(36,23),(30,28),(28,35),(29,42),(33,48),(36,52)):
        d.oval(x,y,5.6,5.4,5.3)
        d.line(-2.2,1.1,(x+2,y-2),(x-1,y),(x,y+2))
    d.oval(42,43,5.4,7,5.4,-.23)
    d.oval(42,43,2.7,4.2,-2.8,-.25)
    d.line(5.3,1.86,(54,33),(61,32),(65,34))
    d.line(-2.7,1.65,(54,36),(60,35),(64,36))
    d.oval(60,37,2,2.1,-4.7)
    d.line(5.8,2.1,(63,38),(70,45),(74,47))
    d.line(-2.8,1.15,(67,48),(63,47),(61,49))
    d.line(-2.6,1.1,(60,54),(65,55),(69,54))
    d.line(-2.4,1.2,(45,54),(54,61),(62,62))
    d.line(4.5,2.7,(26,71),(36,66),(54,76))
    d.line(4.6,1.9,(42,64),(60,73))


def herennia(d):
    d.form(3.5,(20,45),(29,36),(28,31),(33,23),(45,19),(55,20),(66,30),
           (64,46),(54,55),(58,64),(71,72),(50,78),(30,74),(42,64),(42,57),
           (31,59),(28,56),(28,52),(26,51),(28,46),(21,47))
    d.oval(46,37,17,17,4.55)
    d.oval(38,46,9,10,4.7)
    d.line(5.35,1.9,(29,34),(35,32),(41,34))
    d.oval(34,37,3.8,2.1,-4.4,-.13)
    d.line(5.3,1.7,(30,37),(24,44))
    d.line(-2.5,1.2,(26,51),(32,51),(34,50))
    d.line(-2,1.34,(34,57),(40,55),(46,50))
    d.oval(66,39,10.5,11,4.8)
    d.oval(67,39,7.8,8.2,-2.4)
    d.oval(67,39,5.4,5.9,5.7)
    d.oval(67,39,2,2.8,-2.6)
    for i in range(4):
        d.line(4.9+i*.25,3.6,(32+4*i,27-2*i),(41+4*i,26-2*i),
               (48+4*i,31-2*i),(55+3*i,38-2*i))
    for i in range(3):
        d.line(-2,1,(36+i*5,25-i*2),(44+i*4,25-i*2),(55+i*4,35-i*2))
    d.oval(52,41,4,6,5.6,.19)
    d.oval(52,41,1.9,3,-2.4)
    d.oval(52,49,2.1,3.2,4.55)
    d.line(4.6,2.7,(37,70),(52,72),(59,65))
    d.line(4.4,2.2,(45,76),(63,69))
    d.line(-2.2,1.4,(32,26),(40,25),(47,30),(52,36))
    d.line(-2,1,(48,56),(53,53),(54,50))


def avillius(d):
    # Full face, an uneven fringe, one eyebrow lifted and the collar of a tunic.
    d.form(3.15,(22,70),(39,61),(39,52),(56,51),(57,61),(73,69),(56,77),(39,77))
    for x in (29,66):
        d.oval(x,40,5,8,3.72)
        d.oval(x,40,2.45,5,-2.5)
    d.oval(48,40,19,24,5.35,-.04)
    d.oval(48,55,13,9,4.4)
    for x,y in ((31,29),(34,22),(40,20),(48,19),(56,21),(62,24),(65,30)):
        d.oval(x,y,5.7,6.45,5.2,.35)
        d.line(-2,1.13,(x+1,y-2),(x-1,y+2))
    for x,u in ((38,-1),(57,1)):
        d.line(5.9,1.78,(x-5,35+u),(x,33+u),(x+5,35))
        d.oval(x,39,4.85,2.55,-4.9)
        d.oval(x+.56,39,1.29,1.73,4.63)
        d.line(-2.54,1.05,(x-4,34+u),(x,32+u),(x+4,33+u))
        d.oval(x,45,6.4,4.3,5.4)
    d.line(6.6,2.43,(48,37),(47,47),(50,47))
    d.line(-2.15,1.13,(44,47),(48,49),(52,47))
    d.line(-3.55,1.33,(40,53),(46,55),(53,54),(56,52))
    d.line(4.85,1.8,(43,58),(51,58))
    d.line(-2,1.1,(34,45),(38,48),(37,52))
    d.line(-2,1.2,(60,44),(57,48),(58,51))
    d.line(-2.3,1.2,(35,58),(41,62),(48,63),(56,60),(59,56))
    d.line(-3.5,1.8,(36,63),(48,70),(59,63))
    d.line(3.84,2.11,(25,71),(34,66),(45,74))
    d.line(3.84,2.21,(52,73),(61,66),(70,70))
    d.line(4.25,2,(32,65),(44,75))


def wreath(d):
    for side in (-1,1):
        def at(a,r):
            return 48+side*r*math.sin(a),48+r*math.cos(a)
        d.line(2.4,1.46,*(at(t,29) for t in np.linspace(-.27,2.94,40)))
        for i in range(10):
            a = .24+i*.283
            for k in (-1,1):
                d.oval(*at(a,29+k*3.27),4.98,2.02,3.26,side*(-a+.46*k))
            if i%2 == 1:
                d.oval(*at(a+.12,29),1.63,1.63,3.54)
        d.line(3.3,1.78,(48,77),(48+side*7,81))
    d.oval(48,77,3.8,3.1,4.12)


DIES = (temple,bridge,mask,boat,fish,kiln,pick,sheep,ear,ox,hare,gate,oak,
        petronius,herennia,avillius)
assert tuple(fn.__name__ for fn in DIES) == tuple(MARKS)


def bronze(draw, seed, print_only=False, split=False):
    """The die wanders a little on the blank. Spots worn flat take less of the cut."""
    rng = np.random.default_rng(seed+127)
    y,x = np.mgrid[-48:48.01:.5,-48:48.01:.5]
    def grain():
        return soften(rng.normal(size=x.shape),3)
    a = np.arctan2(y,x)
    r = np.hypot(x,y*1.019)
    edge = 45.6-r+grain()*.47
    for n,h in ((3,.74),(5,.49),(8,.39),(17,.22),(29,.14)):
        edge += h*np.cos(n*a+rng.random()*6)
    for _ in range(4):
        angle = rng.uniform(-3.1,3.1)
        edge -= rng.uniform(1,2.6)*np.maximum(0,1-abs(a-angle)*22)**1.5
    u = x+rng.uniform(-1.6,1.65)+.68*grain()
    v = y+rng.uniform(-1.7,1.5)+.72*grain()
    d = Die(u+48,v+48)
    if draw:
        draw(d)
        # Beads are hit one by one. Weak blows and a missing bead are deliberate.
        for i in range(42):
            angle = i*math.tau/42 + rng.uniform(-.015,.014)
            radius = rng.uniform(38.1,39.2)
            d.oval(48+radius*math.cos(angle),48+radius*math.sin(angle),
                   rng.uniform(1.6,2.16),rng.uniform(1.68,2.15),rng.uniform(1.68,3.55))
    z = soften(d.z,2)
    if print_only:
        # Only the shoulders of the die and its rim take ink. A deep incision
        # through a broad raised area leaves a fine seam of clear paper.
        ridge = soften(z,9)
        ink = ((z>1.16) & (z>ridge-.37) & (r<35.5)) | (abs(edge-3)<1.56)
        return surface(x,y,z,ink & (edge>0),np.zeros_like(z,int),['ink'])
    rolled = np.clip(edge/2,0,1)
    lip = np.maximum(0,1-abs(edge-2.85)/2.62)
    wear = np.clip(1+.09*np.sin(.18*u+.08*v)+.08*grain(),.62,1.1)
    relief = z*wear*rolled
    metal = 1.14*relief+1.75*lip-3.85*(1-rolled)
    # The uneven face catches the light in small runs, without changing the silhouette.
    metal += .17*np.sin(x*.26+y*.09)+.11*np.sin(y*.58-x*.18)+.215*grain()
    # A couple of rim bruises and small pits in the casting. Leave the field
    # of the reverse clear for both council names.
    for _ in range(25 if draw else 62):
        px,py = rng.uniform(-43,43,2)
        depth = rng.uniform(.26,.97)
        if draw==wreath and px*px+py*py<24**2:
            continue
        metal -= depth*np.maximum(0,1-((x-px)**2+(y-py)**2)/rng.uniform(.56,2.75))
    grade = np.select([edge<1.17, relief>3.68, (relief>1.06)|(lip>.51),
                       (soften(relief,10)>.39)&(relief<.45)],[4,2,1,3],0)
    if split:
        # A skew chisel cut through a worn, pre-existing bronze. Slide the two
        # pieces apart in the plane of the camera so the torn edges catch light.
        cut = x + .32*y + .4*np.sin(y*.34) + grain()*.57
        lip = np.abs(cut)
        grade = np.where(lip<1.37,np.where(cut<0,4,2),grade)
        metal -= 1.94*np.maximum(0,1-lip/1.76)
        on = (np.abs(cut)>.26)&(edge>0)
        for corner in ((-1,0),(0,-1),(-1,-1)):
            on &= (cut>0)==np.roll(cut>0,corner,(0,1))
        x,y = x*.92+np.sign(cut)*2.65,y*.92+np.sign(cut)*1.4
    else:
        on = edge>0
    return surface(x,y,metal,on,grade,['flan','high','wear','crust','lip'])


def surface(x,y,z,on,grade,names):
    m = Model()
    cols = x.shape[1]
    for i,name in enumerate(names):
        rows,xx = np.where((on & (grade==i))[:-1,:-1])
        if not len(rows):
            continue
        quads = (rows*cols+xx)[:,None]+[0,cols,cols+1,1]
        ids,local = np.unique(quads.ravel(),return_inverse=True)
        vertices = np.stack([x.ravel()[ids],-y.ravel()[ids],z.ravel()[ids]],axis=1)
        m.add(vertices.tolist(),local.reshape(-1,4).tolist(),name)
    return m


def punches():
    """A blank held between two squat iron punches on an end-grain block."""
    m = Model()
    # The jaw faces the viewer. A little space above the metal shows the lower
    # edge of the top punch, where it is about to meet the blank.
    m.turn(0,0,-.7,[(.66,0),(.68,.28),(.65,.32)],'bark',19)
    m.cyl(0,0,-.61,-.527,.69,None,'iron',19)
    m.cyl(0,0,-.386,-.368,.644,None,'cut',19)
    m.turn(0,0,-.369,[(.476,0),(.487,.07),(.412,.116),(.354,.278)],'iron',13)
    m.cyl(0,0,-.113,-.068,.357,None,'steel',13)
    m.cyl(0,0,-.064,.025,.426,.414,'high',25)
    m.cyl(0,0,.019,.045,.418,.413,'wear',25)
    m.cyl(0,0,.048,.095,.312,None,'steel',14)
    m.turn(0,0,.092,[(.32,0),(.325,.083),(.237,.154),(.214,.517),(.253,.561),
                    (.253,.613),(.228,.639)],'iron',14)
    m.cyl(0,0,.729,.74,.223,None,'steel',14)
    m.cyl(0,0,.301,.411,.27,None,'crust',14)
    m.rod((.174,0,.357),(.63,.121,.442),.066,.061,'iron')
    m.rod((.568,.104,.431),(.906,.198,.489),.083,.076,'woodL')
    return m

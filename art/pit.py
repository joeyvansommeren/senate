"""Models for the quarry study. Keep the two game registries and art/out untouched.

From the game root, through turn.sh, run Blender -b --factory-startup
--python-exit-code 1 -P art/pit.py -- SCRATCH/r 0/1 [names ...].
A single job also packs its output. See pit_show.py for the scenes on Arretium.
"""
import math
import runpy
import sys
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from mathutils import Matrix, Vector
from bridges import LEVEL
from kit import Model, S
from woodland import endgrain, spray
import animals
import figures
import models
import people
import plants
import stone
import work

# One pin at the centre of the lower tile. A face on its far side goes from
# (-.5,.5) to (.5,.5). The other visible face is the same model turned once.
# Cut the land in front of it with the higher diamond, even at a reentrant corner.
S.update({
    'ashDust': ('#ae9b83', '#a28f78', 4, ''),
    'chalkDust': ('#d4cbb7', '#c4bca7', 4, ''),
    'ashCut': ('#bda181', '#b59a79', 9, ''),
    'chalkCut': ('#ebe3d0', '#dfd6bf', 6, ''),
    'ashBed': ('#97826b', '#8e7a65', 14, ''),
    'chalkBed': ('#bcb09d', '#b5aa94', 11, ''),
    'ashFace': ('#a08366', '#93765b', 8, ''),
    'chalkFace': ('#d0c4aa', '#c4b799', 8, ''),
    'wetFloor': ('#63726c', '#5a6963', 7, ''),
    'mirror': ('#2b4141', '#273c3e', 4, ''),
    'gleam': ('#9ca99e', '#95a79c', 6, ''),
    'tufSlab': ('#9b8065', '#987d63', 8, ''),
    'limSlab': ('#cec2ad', '#cabfaa', 8, ''),
    'tufTop': ('#938068', '#927f67', 7, ''),
    'limTop': ('#c7bfad', '#c4bca9', 7, ''),
    'tufChip': ('#a79277', '#a48c70', 8, ''),
    'limChip': ('#c7bca9', '#c4b8a2', 8, ''),
    'tufWork': ('#dbc09c', '#c8a47f', 6, ''),
    'deepWater': ('#375858', '#325757', 5, ''),
    'screen': ('#3b3936', '#3b3936', 1, 'glow'),
    'ripple': ('#668282', '#557676', 7, ''),
})
TYPES = ('tuf', 'lim', 'san', 'mar')
FRESH = ('ashCut', 'chalkCut', 'sanT', 'marble')
FACE = ('ashFace', 'chalkFace', 'sanL', 'marT')
DUST = ('tufT', 'chalkDust', 'sanT', 'marT')
BED = ('ashBed', 'chalkBed')
GRASS = ('bladeA', 'bladeL', 'hayL')
ONE = [1]
ALL = range(4)
FAR = (0, 3)
PARTS = {}
MEN = {}
SIDES = {}
SHADE = set()


def model(name, draw, size=1, frames=ONE, variants=1, sides=ALL, shade=False):
    PARTS[name] = (draw, size, frames, variants)
    SIDES[name] = sides
    if shade:
        SHADE.add(name)


def chips(m, x, y, z, radius, count, mats, size=.04):
    for i in range(count):
        a = m.r.random() * math.tau
        d = radius * m.r.random() ** .65
        q = m.r.uniform(.3, 1.15) * size
        m.at(x + d * math.sin(a), y + d * math.cos(a), z, a)
        m.prism([(-q, 0), (-.4*q, -.6*q), (q, -.3*q), (.4*q, .6*q)], 0,
                q * m.r.uniform(.3, .92), m.r.choice(mats))
    m.at()


def patch(m, x, y, z, w, d, mat, tilt=0):
    """An uneven patch of earth under loose fragments."""
    points = []
    for i in range(24):
        a = math.tau * i / 24
        r = m.r.uniform(.77, 1.14)
        u, v = w*r*math.cos(a), d*r*math.sin(a)
        points.append((x + u*math.cos(tilt) - v*math.sin(tilt),
                       y + v*math.cos(tilt) + u*math.sin(tilt), z))
    m.add(points, [tuple(range(len(points)))], mat)


def plates(m, f, v):
    rock = TYPES[v]
    # Bedding shows through in islands. Long plates meet below the grass,
    # with a broken, low rim and darker channels where roots took hold.
    m.r.seed((442,443,444,446)[f-1])
    axis=(.26,-.32,.08,-.63)[f-1]
    shapes=[
        [(-.08,.04,.47,.29),(.26,-.34,.24,.14),(-.39,.32,.13,.08)],
        [(.19,-.02,.37,.31),(-.34,.13,.22,.24),(-.19,-.35,.27,.12)],
        [(-.24,-.19,.25,.19),(.17,.18,.33,.2)],
        [(-.04,.14,.29,.15),(.28,-.04,.14,.08)],
    ]
    for j,(x,y,w,d) in enumerate(shapes[f-1]):
        patch(m,x,y,.003,w*1.16,d*1.25,'sodE',axis)
        m.at(x,y,0,axis)
        outline=[]
        for i in range(13):
            a=math.tau*i/13
            k=m.r.uniform(.78,1.08)
            outline.append((w*math.cos(a)*k,d*math.sin(a)*k))
        h=m.r.uniform(.028,.062)
        for i,(u,vv) in enumerate(outline):
            q,t=outline[i-1]
            def top(a,b):
                return a*.86,b*.89,h*(.78+.38*a/w-.25*b/d)
            lo=(q,t,.003),(u,vv,.003)
            m.add([*lo,top(u,vv),top(q,t)],[(0,1,2,3)],rock+'N')
            m.add([top(q,t),top(u,vv),top(0,0)],[(0,1,2)],rock+'P')
        if j==0:
            for a,b in [(-.46,.13),(.23,-.27)]:
                q=top(a*w,b*d)
                for c,e in [(a+.24,b+.5),(a-.19,b-.39)]:
                    m.rod(q,top(c*w,e*d),.011,.005,rock+'M',4)
        m.at()
        chips(m,x-w*.63,y-d*.64,.003,.18,7,(rock+'T',rock+'N'),.038)
        plants.blades(m,x+w*.73,y+d*.69,.086,9,GRASS,.083)
    for i in range(4):
        plants.blades(m,m.r.uniform(-.45,.45),m.r.uniform(-.48,.46),.09,8,GRASS,.067)


def wedges(m,f,v):
    # The feet of the man are the anchor. His hammer meets the iron at .34.
    m.box(-.28,-.368,.001,.29,-.311,.008,'hole')
    for i in range(5):
        x=i*.108-.236
        m.box(x,-.366,.006,x+.038,-.32,.109,'iron')
        m.box(x-.015,-.345,.004,x,-.32,.069,'wood')
    chips(m,.206,-.223,.001,.15,6,('rock','rockD'),.025)


def slab(m, material):
    # A pixel of bleed. Cut the silhouettes at the upper rim, never in the bed.
    m.add([(-.52,-.52,0),(.52,-.52,0),(.52,.52,0),(-.52,.52,0)], [(0,1,2,3)], material)


def channel(m, v, a, b, y, width=.026):
    # One dark incision and a narrow, sunlit arris on the same side of each cut.
    m.box(a,y,.001,b,y+width,.004,TYPES[v]+'M')
    m.box(a,y+width,.001,b-.023,y+width+.022,.005,FRESH[v])


def floor(m, f, v):
    slab(m,BED[v])
    # Dust settles in narrow swaths along the last pass of the sled.
    m.r.seed(285+f)
    for i in range(5):
        x,y=m.r.uniform(-.31,.27),m.r.uniform(-.4,.4)
        patch(m,x,y,.0006,m.r.uniform(.046,.21),m.r.uniform(.012,.036),TYPES[v]+'Chip',.03)
    if f==1:
        channel(m,v,-.281,-.135,.207,.01)
        chips(m,.251,-.19,.004,.119,7,(DUST[v],FACE[v]),.024)
    elif f==2:
        for y in (-.295,.055,.39):
            channel(m,v,-.517,.517,y,.021)
        for x in (-.29,.34):
            m.box(x,-.29,.002,x+.027,.416,.006,TYPES[v]+'N')
        for x in (-.19,-.09,.01,.11,.21):
            m.box(x,.314,.001,x+.044,.35,.004,TYPES[v]+'M')
    elif f==3:
        for y in (-.18,.18):
            channel(m,v,-.515,.515,y,.027)
            for x in (-.31,.18,.27):
                m.box(x,y-.07,.002,x+.017,y,.004,TYPES[v]+'N')
    elif f==4:
        patch(m,.06,.02,.004,.39,.166,TYPES[v]+'N')
        patch(m,.064,.02,.008,.36,.13,'wetFloor')
        patch(m,.08,.08,.012,.109,.024,'gleam',math.pi/4)
        patch(m,-.18,.011,.012,.076,.02,'gleam',math.pi/4)
        chips(m,.29,-.10,.002,.107,5,(DUST[v],FACE[v]),.03)


def rim_shadow(m,f,v):
    # Only the shadow catcher is packed. A low invisible ridge gives the last
    # few feet of the floor a less abrupt transition from shade to sunlight.
    for i in range(13):
        x=i/13-.5
        h=m.r.uniform(.23,.39)
        m.box(x,-.536,0,x+.08,-.501,h,'rock')


def face(m, f, v):
    """The wall is one level high. Rock and overhanging soil are separate,
    so a weathered wall and a working face can each border either floor."""
    rock=TYPES[v]
    new=f==3
    m.r.seed(340+f)
    def panel(a,b,z,t,mat,y=.497):
        m.add([(a,y,z),(b,y,z),(b,y,t),(a,y,t)],[(0,1,2,3)],mat)
    panel(-.514,.514,-.012,LEVEL+.006,rock+'L' if f==4 else FACE[v])
    if not new:
        # Weather and water leave streaks in joints that were already open.
        for i in range(11):
            x=m.r.uniform(-.46,.42)
            w=m.r.uniform(.025,.132)
            z=m.r.choice([.235,.5,.715])
            h=m.r.uniform(.038,.24)
            m.add([(x,.494,z),(min(.5,x+w),.494,z-.016),(x+w*.43,.494,z-h),
                   (x-.012,.494,z-h*.6)],[(0,1,2,3)],rock+'N')
    panel(-.514,.514,-.01,.066,rock+'D',.493)
    # A riven seam of uneven height and a thin exposed upper bed.
    last=.055
    for i in range(11):
        x=i/11-.5
        h=m.r.uniform(.04,.143)
        m.add([(x,.484,0),(x+.097,.484,0),(x+.097,.484,h),(x,.484,last)],
              [(0,1,2,3)],rock+'N')
        last=h
    panel(-.51,.51,LEVEL-.029,LEVEL+.004,DUST[v],.482)
    if v==2:
        for z in (.12,.21,.26,.43,.55,.63):
            panel(-.51,.51,z,z+.023,'sanM',.49)
    elif v==3:
        for a,b,c,d in [(-.51,.64,-.09,.34),(-.09,.34,.19,.376),(.19,.376,.51,.22)]:
            m.add([(a,.47,b),(c,.47,d),(c,.47,d+.043),(a,.47,b+.043)],[(0,1,2,3)],'marD')
    elif not new:
        for x,z,w in [(-.51,.23,.66),(.04,.51,.47)]:
            panel(x,x+w,z,z+.017,rock+'N',.49)
        # Cracks widen at a bedding plane, seldom crossing it.
        for x,z in [(-.28,.24),(.22,.51)]:
            a=(x,.478,z)
            for i in range(4):
                b=(a[0]+m.r.uniform(-.075,.061),.478,a[2]+m.r.uniform(.036,.073))
                m.rod(a,b,.015-.002*i,.01,rock+'M',4)
                a=b
        if not v:
            for i in range(19):
                x,z=m.r.uniform(-.48,.46),m.r.uniform(.08,.69)
                panel(x,x+.025,z,z+.022,'tufM',.476)
    if new:
        # Rounded ends of a pick trench, and the holes for the iron below.
        panel(-.446,.45,.096,.686,'tufWork' if not v else FRESH[v],.48)
        panel(-.455,-.416,.11,.68,rock+'M',.469)
        panel(-.416,.45,.104,.144,rock+'D',.469)
        m.box(-.45,.29,0,.458,.473,.123,DUST[v])
        stone.wedges(m,-.35,.351,.126,rock,9)
    elif f==4:
        # The uncut shoulder chamfers a square corner. The next cut ends lower.
        m.prism([(-.51,.49),(-.51,.056),(-.424,.076),(-.077,.401),(.078,.49)],
                0,.604,rock+'L')
        m.prism([(-.49,.128),(-.369,.08),(-.204,.118),(.195,.452),(-.49,.46)],
                0,.261,FACE[v])
        chips(m,-.329,.162,.606,.081,5,(rock+'T',rock+'L'),.046)
    elif f==2:
        # An unfinished bench, with an oblique return and one lower step.
        m.prism([(-.51,.35),(-.35,.229),(.045,.229),(.174,.324),(.174,.499),(-.51,.499)],
                0,.356,FACE[v])
        m.prism([(.154,.36),(.264,.297),(.406,.297),(.465,.354),(.465,.5),(.154,.5)],
                0,.179,rock+'L')
        panel(-.34,.04,.177,.196,rock+'M',.227)
        for i in range(5):
            x=-.311+i*.071
            m.box(x,.25,.356,x+.033,.31,.361,rock+'M')
    if v<2:
        rows=[(-.342,.19,9),(-.20,.429,7)] if new else [(-.37,.415,6)] if f==2 else [(.024,.269,5)]
        for x,z,n in rows:
            for i in range(n):
                u=x+i*.075
                h=m.r.uniform(.098,.162)
                m.add([(u,.46,z),(u+.025,.46,z),(u+.079,.46,z+h),(u+.062,.46,z+h)],
                      [(0,1,2,3)],rock+'N' if new else rock+'M')
    # A broken skirt of dust with slivers at the foot of the cut.
    x=.28 if f==2 else -.195 if f==1 else .131
    patch(m,.0,.452,.002,.549,.113,rock+'N')
    patch(m,x,.317,.004,.268,.108,DUST[v])
    chips(m,x,.327,.005,.146,14,(DUST[v],rock+'N',FRESH[v]),.042)
    if not new:
        for u,w in [(x-.046,.126),(x+.073,.081),(x+.117,.052)]:
            y=m.r.uniform(.21,.32)
            m.prism([(u-w,y),(u-.03,y-w),(u+w,y-.016),(u+.016,y+w)],0,w*.93,rock+'L')


def overhang(m,f,v):
    # Clods come away in groups. Between them the stone shows right to the top.
    m.r.seed(55+f)
    for i in range(22):
        x=i/22-.5
        bend=math.sin(i*.47+f*3)
        h=.073+.044*bend+m.r.uniform(-.036,.037)
        y=.463+m.r.uniform(-.044,.026)
        m.box(x,y,-h,x+.055,.56,.003,'soilL' if i%4 else 'soil')
        if h>.047:
            m.box(x,y-.012,-h*.55,x+.06,.57,.012,m.r.choice(('sodL','turf','sod')))
        if i%7==f:
            m.at(x,y+.02)
            plants.blades(m,0,0,.095,9,GRASS,.054)
            m.at()
            m.rod((x,y-.017,.003),(x+.024,y-.03,-h-.055),.016,.005,'sodD')


def rim(m, f, v):
    # Looking over the near side: a broken cross-section of dark rock, a
    # narrow sunlit surface and, on the outside only, a fringe of moss and soil.
    m.r.seed(724+f)
    last=(.29,.403,.558)
    for i in range(12):
        x=i/12-.5
        u=.023*math.cos(.7*i)
        edge=(m.r.uniform(.274,.325)+u,m.r.uniform(.392,.441)+u,m.r.uniform(.516,.61))
        for (a,b),(c,d),mat in zip(zip(last,last[1:]),zip(edge,edge[1:]),
                                   (TYPES[v]+'D',FACE[v])):
            m.add([(x,a,.002),(x+.086,c,.002),(x+.086,d,.002),(x,b,.002)],[(0,1,2,3)],mat)
        last=edge
        if i in (0,1,2,3,7,8,11):
            m.add([(x,.412,.004),(x+.09,.399,.004),(x+.083,.516,.004),
                   (x-.012,.512,.004)],[(0,1,2,3)],TYPES[v]+'N')
        if f==1 and i in (0,1,2,5,8,9,10):
            patch(m,x,.585,.005,.088,.079,'sodE')
            if i in (2,9):
                plants.blades(m,x,.586,.079,7,GRASS,.054)
    chips(m,.04,.53,.008,.117,6,(TYPES[v]+'T',TYPES[v]+'N'),.032)


def ladder(m,f,v):
    for x in (-.146,.146):
        m.rod((x,.124,.005),(x,.545,LEVEL+.28),.035,.029,'woodD')
        m.rod((x-.009,.106,.005),(x-.009,.521,LEVEL+.28),.017,None,'woodL')
    for i in range(8):
        z=.075+i*.109
        y=.09+z*.421
        m.rod((-.166,y,z),(.166,y,z),.024,None,'cent',7)
        if i in (0,6):
            for x in (-.146,.146):
                m.rod((x,y,z-.022),(x,y+.025,z+.033),.031,None,'rope')


def green(m,f,v):
    m.r.seed(70+f)
    for x,y,r in [(-.17,.12,.32),(.19,.21,.22),(.27,-.23,.19)]:
        patch(m,x,y,.002,r,r*.79,'turf')
        for _ in range(7):
            plants.blades(m,x+m.r.uniform(-r,r),y+m.r.uniform(-r,r),.13,8,GRASS,.08)


def rain(m,f,v):
    # The long axis of a ripple is horizontal on screen, even after a turn.
    slab(m,'deepWater')
    for x,y,w in ([(.15,.16,.27),(-.14,-.27,.147),(-.24,.112,.112)] if f==2 else []):
        patch(m,x,y,.003,w,.023,'mirror',math.pi/4)
    if f==2:
        for x,y,w in [(-.26,.12,.12),(-.13,.23,.063),(.15,-.09,.106),(.01,-.16,.19)]:
            patch(m,x,y,.006,w,.018,'ripple',math.pi/4)


def reflection(m,f,v):
    # A submerged toe and the broken image of the face in the water. Not a
    # second blue diamond against each cliff. The reflection falls towards us.
    m.r.seed(411)
    for i in range(10):
        x=i*.1-.5
        length=m.r.uniform(.18,.48)
        mat=m.r.choice(('wetFloor','mirror','mirror','slimeS'))
        m.add([(x,.51,.002),(x+.11,.51,.002),(x+.11+length*.63,.51-length,.002),
               (x+length*.63,.51-length,.002)],[(0,1,2,3)],mat)
        patch(m,x,.487,.006,.134,m.r.uniform(.053,.102),'slimeS')
        if i%3==1:
            m.dome(x,.435,.008,.075,'wetS',.56)
        for j in range(2):
            patch(m,x+.08,.45-m.r.uniform(.012,.28),.011,m.r.uniform(.066,.138),
                  .025,'deepWater' if j or i%3 else 'ripple',math.pi/4)


def specimen(m,f,v):
    # A single shaft with its own floor and near rim. Hide the two walls
    # towards the camera with the unbroken land in front, just as on the map.
    m.box(.5,-2,0,2,2,LEVEL-.005,'rock')
    m.box(-2,-2,0,.5,-.5,LEVEL-.005,'rock')
    m.cover()
    slab(m,DUST[v+2])
    for side in ALL:
        def add_part(fn,z):
            part=Model()
            fn(part,1,v+2)
            m.at(0,0,z,-side*math.pi/2)
            for mat,(points,faces) in part.p.items():
                m.add(points,faces,mat)
            m.at()
        if side in FAR:
            add_part(face,0)
            add_part(overhang,LEVEL)
        else:
            add_part(rim,LEVEL)


model('wedgecut',wedges,sides=(0,1))
model('seam',plates,frames=range(1,5),variants=2,sides=(0,))
model('cutbed',floor,frames=range(1,5),variants=2,sides=(0,1))
model('scarp',face,frames=range(1,5),variants=2,sides=FAR)
model('specimen',specimen,variants=2,sides=(0,))
model('overhang',overhang,frames=(1,2),sides=FAR)
model('lip',rim,frames=(1,2),variants=2,sides=(1,2))
model('rimshade',rim_shadow,sides=(0,),shade=True)
model('rungs',ladder)
model('returning',green,sides=(0,),shade=True)
model('rainpool',rain,frames=(1,2),sides=(0,))
model('reflection',reflection,sides=FAR)


# The workyard. Its street is on -y. The empty crane is the game's eight poses.
def shelter(m):
    # A deep eave over the smith's bench. The short wall leaves the sides open.
    m.box(.5,1.16,.012,1.32,1.29,.8,'daub')
    m.box(.48,1.13,.01,1.34,1.31,.16,'stone2')
    for x in (.49,1.34):
        m.pole(x,.24,.63,.039,'woodD')
        m.rod((x,.24,.35),(x,.61,.697),.025,None,'wood')
    m.lean(.385,.125,1.445,1.41,.655,.887,posts=False)
    m.box(.41,.19,.59,1.41,.25,.656,'wood')


def shed_screen(m,f,v):
    # From the right the moving mason passes behind the eave. One opaque
    # silhouette clips all eight cuts without repeating the man in each one.
    parts=Model()
    shelter(parts)
    for points,faces in parts.p.values():
        m.add(points,faces,'screen')


def yard(m,f,v):
    m.r.seed(241)
    m.ground(3,'yardE',.165,.012,.02)
    patch(m,.19,-.3,.016,1.08,.72,'ashDust')
    # A two-bay staging. Heavy uprights, crossed wind braces and a plank walk.
    for x in (-1.29,-.51,.27):
        for y in (.78,1.21):
            m.pole(x,y,1.04,.032,'wood')
            m.cyl(x,y,.67,.73,.041,None,'rope')
        m.rod((x,.68,.67),(x,1.32,.67),.038,None,'woodD')
    for x in (-1.29,-.51):
        for a,b in ((.09,.65),(.65,.09)):
            m.rod((x,.78,a),(x+.78,.78,b),.021,None,'wood')
    for i in range(5):
        y=.69+i*.127
        m.box(-1.39,y,.704,.37,y+.119,.751,('woodL','cent','centD')[i%3])
    for h in (.93,1.035):
        m.rod((-1.34,1.21,h),(.31,1.21,h),.019,None,'wood')
    m.ladder((-.78,.35,.01),(-.78,.76,.93),.105,8)
    m.basket(-1.05,.95,.75,1.38,'rock')
    m.logs(-1.32,1.01,.22,4,3,.049,z=.012)
    shelter(m)
    m.box(.61,.72,.01,1.2,.99,.29,'brickD')
    m.box(.59,.705,.29,1.22,1,.34,'soot')
    m.jar(1.24,.49,.01,1.45)
    m.sack(.73,.41,.01,1.38)
    # The stone slides along two runners, on transverse wooden rollers.
    for y in (-.57,-.19):
        m.box(-.61,y-.031,.015,1.04,y+.031,.058,'woodD')
    for i in range(6):
        x=-.5+i*.285
        m.rod((x,-.74,.092),(x,-.015,.092),.038,None,'wood',9)
        m.rod((x,-.749,.092),(x,-.744,.092),.03,None,'cut',9)
    for x,y in [(-.56,-.92),(1.08,-.18),(.77,-.97)]:
        chips(m,x,y,.018,.29,26,('limT','tufL','chalkDust','rock'),.045)
    m.basket(-.93,.17,.016,1.3,'iron')
    m.jar(-1.19,.28,.018,1.1,'samian')


def chisel(m,raised,coat='slate',cap=None):
    """The same grip serves for a chisel or the top die at the mint."""
    hand = (.063,-.075,.398) if raised else (.03,-.138,.283)
    body = people.body(m,work.stand((-.025,-.155,.259),hand,.26 if raised else .39),
                       tunic=coat,apron='leather',head=cap,skin='skinD')
    h=body['right']
    e=h+Vector((-.041,.014,.105) if raised else (-.039,-.093,-.012))
    d=Vector((.008,-.053,0) if raised else (0,0,.043))
    m.rod(h,e,.011,None,'woodL')
    m.rod(e-d,e+d,.022,None,'iron')
    m.rod((-.018,-.179,.205),(-.018,-.158,.29),.01,None,'steel')


def dressing(m,f,v):
    # The cutters move independently of the block. The eight cuts stay anchored
    # at the same end of the rollers. No second set of men for the paler rock.
    yard(m,1,0)
    m.cover()
    width=1.16-(f-1)*.134
    x=-.376+width
    m.box(-.376,-.659,.128,x,-.094,.391,FACE[v])
    m.box(-.362,-.652,.391,x-.012,-.101,.414,DUST[v])
    m.box(x-.015,-.654,.134,x+.003,-.101,.391,FRESH[v])
    for k in range(5):
        y=-.625+k*.105
        m.box(x-.102,y,.413,x-.078,y+.04,.418,TYPES[v]+'M')
    for k in range(3):
        q=x-.14-k*.03
        m.rod((q,-.66,.35),(q-.047,-.66,.22),.008,None,TYPES[v]+'N')


def mason(m,f,v):
    if v:
        people.put(m,chisel,0,0,.022,-math.pi/2,raised=f==1,coat='wine',cap='white')
    else:
        # The stationary worker is behind the scaffold on two turns.
        yard(m,1,0)
        m.cover()
        people.put(m,chisel,-.3,.101,.022,0,raised=f==2,cap='cap')


def load(m,p,v=0):
    animals.oxcart(m,0)
    m.cover()
    m.box(-.19,.19,.25,.19,.87,.308,'woodD')
    m.box(-.201,.198,.308,.201,.862,.605,TYPES[v]+'Slab')
    m.box(-.192,.21,.601,.192,.85,.624,TYPES[v]+'Top')
    # A row of wedge holes survives the journey. Leave the straps clear.
    for i in range(4):
        x=-.145+.085*i
        m.box(x,.782,.624,x+.039,.821,.628,TYPES[v]+'M')
        m.rod((x,.863,.488),(x+.038,.863,.574),.012,.006,TYPES[v]+'N')
    for side in (-.202,.202):
        for y in (.378,.446,.519):
            m.rod((side,y,.475),(side,y+.055,.565),.011,.006,TYPES[v]+'N')
    for y in (.29,.73):
        m.box(-.211,y,.30,.211,y+.024,.633,'ropeD')
        m.box(-.213,y+.009,.30,.213,y+.02,.637,'rope')


def picker(m,p):
    i=work.frame(p,4)
    grip,axis,lean=[
        ((0,-.139,.276),(0,-.39,1),.16), ((0,-.053,.411),(0,.5,.86),-.09),
        ((0,-.139,.239),(0,-1,-.068),.5), ((0,-.14,.186),(0,-1,.12),.52),
    ][i]
    l,r,g,d=work.two_hands(grip,axis,-.066)
    people.body(m,work.brace(l,r,lean*1.29),tunic='wine',hem='sack',skin='skinD',head='white')
    e=g+d*.195
    m.rod(g-d*.09,e,.015,None,'woodL')
    w=d.cross(Vector((1,0,0))).normalized()
    for side in (-1,1):
        m.rod(e,e+w*.084*side,.026,.018,'iron')
        m.rod(e+w*.084*side,e+w*.149*side-d*.024,.018,.006,'steel')
    work.chips(m,0,-.298,.114,'chalkCut',i==2)


def lever(m,p):
    i=work.frame(p,4)
    toe=Vector((0,-.33,.012))
    arm=Vector((.031,.22,(.352,.282,.192,.251)[i]))
    l,r,g,d=work.two_hands(toe+arm,arm)
    people.body(m,work.brace(l,r,(.24,.47,.77,.53)[i], -.19, head_shift=-.029),tunic='blue',head='cap',beard=True)
    m.rod(toe,g+d*.056,.018,.012,'woodD')
    m.rod(toe,toe+d*.09,.016,.018,'iron')
    m.box(-.035,-.297,0,.035,-.244,.045,'rock')


model('hewyard',yard,3,shade=True)
model('shedsight',shed_screen,3,sides=(1,))
model('dress',dressing,3,range(1,9),2)
model('mason',mason,3,frames=(1,2),variants=2)
MEN.update({'pitpick':(picker,4),'pry':(lever,4),'oxload_monolith':(load,1),
            'oxload_chalk':(lambda m,p: load(m,p,1),1)})


# The same stone pine from the last blow until the branches are off.
def bole(m,a,b,r=.105):
    a,b=Vector(a),Vector(b)
    d=(b-a).normalized()
    m.rod(a,b,r,r*.75,'bark',11)
    for p,s,k in ((a,-1,1),(b,1,.75)):
        m.rod(p,p+s*.01*d,r*k*.9,None,'cut',11)
        m.rod(p+s*.01*d,p+s*.012*d,r*k*.46,None,'woodL',9)
    for i in range(4):
        q=a+(b-a)*(.33+.17*i)
        spur=Vector(((-1)**i*.12,0,.047))
        m.rod(q,q+spur,.034,.021,'bark',6)
        m.rod(q+spur,q+spur*1.07,.02,None,'cut',6)


def clearing(m,f,v):
    m.r.seed(362+v)
    if f<3:
        patch(m,0,0,.002,.67,.59,'sodE',.27)
        patch(m,.065,-.11,.005,.54,.35,'yardE',-.3)
    if f==1:
        chips(m,.14,-.145,.009,.38,34,('cut','woodL','barkL','straw'),.052)
        chips(m,-.25,.12,.009,.3,12,('cut','woodL'),.046)
    if f>1:
        for i in range(10):
            x,y=m.r.uniform(-.45,.45),m.r.uniform(-.42,.42)
            patch(m,x,y,.007,.21,.17,'turf')
            plants.blades(m,x,y,.12,7,GRASS,.13)
    # The pale heartwood dulls, the bark stays at the base.
    bark='bark' if f==1 else 'barkG'
    m.cyl(0,0,.01,.149,.124,.116,bark,11)
    for i in range(5):
        a=i*math.tau/5+.38
        m.rod((.071*math.sin(a),.071*math.cos(a),.087),
              (.218*math.sin(a),.218*math.cos(a),.009),.043,.022,bark,7)
    m.cyl(0,0,.149,.163,.108,None,'cut' if f==1 else 'woodL')
    m.cyl(0,0,.163,.166,.057,None,'woodL' if f==1 else 'barkL')
    endgrain(m, 0, 0, .166, .108)
    for x, y in ((-.36, .26), (.22, .39)):
        spray(m, x, y, .01, .1, ('hayL', 'reedB', 'bladeA'))
    if f==1:
        for x in (-.055,.025,.061):
            m.rod((x,0,.14),(x+.019,.006,m.r.uniform(.18,.217)),.013,.003,'cut')
    else:
        m.at(-.24,.13)
        if f==2:
            plants.shoot(m,1,v)
        elif v:
            plants.youngpine(m,1,0)
        else:
            plants.youngoak(m,1,0)
        m.at()


def lopped(m, root, end):
    axis = (end-root).normalized()
    across = Vector((-.382, .924, 0)).normalized()
    for i, t in enumerate((.28, .54, .69)):
        p = root.lerp(end, t)
        side = across if i == 1 else -across
        q = p+side*(.096 if i else .117)+axis*.052
        m.rod(p, q, .039, .026, 'bark', 6)
        m.rod(q, q+side*.009, .023, None, 'cut', 6)
        # A strip of torn cambium follows the log as it rolls.
        m.rod(q-axis*.017, q+axis*.112-side*.021, .014, .004, 'woodL', 5)


def falling(m,f,v):
    m.r.seed(63)
    # Hinge in the notch. The lower branches take the weight, then the bole settles.
    angle=math.radians([0,10,31,58,79,77,80,92][f-1])
    direction=Vector((.924,.382,0)).normalized()
    across=Vector((-direction.y,direction.x,0))
    axis=direction*math.sin(angle)+Vector((0,0,math.cos(angle)))
    root=Vector((0,0,.16))+direction*(.19 if f>=5 else .015)
    if f==8:
        root.z=.13
    m.tree_frame = root, Matrix.Rotation(angle, 3, across)
    end=root+axis*1.08
    bole(m,root,end)
    lopped(m, root, end)
    if f==8:
        for i in range(5):
            q=end+direction*m.r.uniform(.16,.45)+across*m.r.uniform(-.39,.39)
            m.rod(q,q+across*.3,.023,.011,'barkL')
            m.leaves(*q,.124,plants.PINE,.68,48,.048)
        return
    normal=axis.cross(across)
    for i in range(8):
        if f==7 and i not in (0,1,6): continue
        a=i*math.tau/8
        branch=across*math.sin(a)+normal*math.cos(a)
        q=end+axis*m.r.uniform(.205,.4)+branch*(m.r.uniform(.32,.54) if i else .04)
        if f>=5: q.z=max(.13,q.z)
        m.rod(end-axis*(.39 if i%2 else .22),q,.038,.013,'barkL',7)
        # Each tuft turns with the crown. The foliage touching the ground bends flat.
        tuft=Model(9+i)
        r = .276 if i else .43
        tuft.leaves(0, 0, 0, r*.8, plants.PINE, .46, 147, .05)
        for j in range(3):
            a = i + j*math.tau/3
            twig = (r*.64*math.cos(a), r*.64*math.sin(a), r*(.15-j*.12))
            tuft.rod((0, 0, -.085), twig, .017, .008, 'barkL', 5)
            tuft.leaves(*twig, r*.47, plants.PINE, .52, 48, .044)
        for mat,(points,faces) in tuft.p.items():
            vertices=[]
            for x,y,z in points:
                p=q+across*x+normal*y+axis*z
                vertices.append((p.x,p.y,max(.014,p.z)))
            m.add(vertices,faces,mat)


def drag(m,p):
    people.ox(m,0,-.67,p,skin='oxW',dark='oxWD')
    m.rod((-.186,-.705,.412),(.186,-.705,.412),.024,None,'wood')
    for s in (-1,1):
        m.rod((s*.128,-.705,.418),(s*.121,-.7,.252),.012,None,'woodD')
        m.rod((s*.177,-.705,.412),(s*.084,.144,.146),.011,None,'ropeD')
    bole(m,(0,.07,.131),(0,1.04,.082),.092)
    for y in (.135,.18):
        m.rod((0,y,.128),(0,y+.021,.127),.099,None,'rope')
    people.put(m,people.person,-.27,-.55,k=1,p=p,pace=2,arms='front',tunic='leafB',head='hat',beard=True)


model('falling',falling,4,range(1,9),shade=True)
model('woodcut',clearing,2,range(1,4),2,(0,),True)
MEN['oxcart_drag']=(drag,4)


def opened(m,f,v):
    # Stripped, still level with the grass. Channels mark out the first lift.
    m.ground(1,TYPES[v]+'N',.057,.015,.004)
    m.box(-.405,-.385,.015,.402,.391,.036,DUST[v])
    m.box(-.373,-.308,.036,.376,.303,.044,FRESH[v])
    for y in (-.341,.315):
        m.box(-.36,y,.036,.38,y+.028,.047,TYPES[v]+'M')
    for y in (-.26,.19):
        for i in range(7):
            x=-.29+i*.09
            m.rod((x,y,.045),(x+.042,y+.09,.045),.015,None,TYPES[v]+'M',5)
    stone.wedges(m,-.25,-.28,.048,TYPES[v],6)
    chips(m,.29,.25,.02,.22,14,(DUST[v],FRESH[v],TYPES[v]+'M'))


def loose(m,f,v):
    for y in (-.29,.29):
        m.rod((-.35,y,.032),(.35,y,.032),.033,None,'woodD')
    m.prism([(-.27,-.439),(.25,-.439),(.28,-.397),(.28,.432),
             (-.258,.432),(-.28,.402),(-.28,-.39)],.066,.458,TYPES[v]+'Slab')
    m.box(-.26,-.418,.458,.27,.415,.47,TYPES[v]+'Top')
    for i in range(5):
        x=-.202+.089*i
        m.box(x,-.37,.471,x+.04,-.329,.477,TYPES[v]+'M')
        m.rod((x,-.44,.345),(x+.043,-.44,.423),.01,.006,TYPES[v]+'N')


model('opened',opened,variants=2,sides=(0,))
model('loose',loose,variants=2,sides=(0,1),shade=True)


# Mint. The dies stay in shade against the pale flags. The only sustained
# movement is the clay crucible. Its lip and the first point of the stream agree.
S.update({
    'melt': ('#ffda79','#efb64e',7,'glow'),
    'coal': ('#ef8337','#bd4821',12,'glow'),
    'flags': ('#b9aa91','#b1a289',8,'flag'),
})


def balance(m,x,y,z):
    m.at(x,y,z)
    m.cyl(0,0,0,.045,.095,.07,'bronze')
    m.cyl(0,0,.045,.5,.022,.015,'bronzeL')
    m.rod((-.253,0,.45),(.253,0,.49),.016,None,'bronzeL')
    m.ball(0,0,.511,.03,'bronzeL')
    for s in (-1,1):
        a=.219*s
        h=.23+s*.018
        m.turn(a,0,h,[(.036,0),(.103,.048),(.098,.057),(.03,.022)],'bronzeL')
        for u,w in ((-.09,0),(.09,0),(0,-.085)):
            m.rod((a+u,w,h+.05),(a,0,h+.239),.007,None,'woodD',5)
        m.cyl(a,0,h+.023,h+.072,.034,None,'iron' if s==1 else 'yellow')
    m.at()


def guard(m):
    p=work.stand((-.099,-.078,.239),(.099,-.092,.257),.01,.04)
    people.body(m,p,tunic='wine',mantle='iron',head='helmet',hem='trim',belt='leather')
    m.rod((.104,-.091,.002),(.104,-.091,.586),.01,None,'wood')
    m.rod((.104,-.091,.586),(.104,-.091,.672),.022,.001,'steel')
    for y,r,mat in [(-.09,.113,'bronzeL'),(-.1,.099,'red'),(-.11,.037,'bronzeL')]:
        m.rod((-.09,y,.202),(-.09,y-.012,.202),r,None,mat,14)


def mint(m,f,v):
    m.r.seed(57)
    m.ground(3,'flags',.021,.028,.034)
    # Secure room, barred lights, red dado and a deep tiled portico.
    rect=(-1.36,.605,1.36,1.35)
    for z,h,w,mt in ((.02,.16,.031,'ashD'),(.16,.42,.008,'band'),(.42,1.02,0,'lime'),
                     (.427,.477,.012,'red'),(.972,1.046,.03,'trim')):
        m.box(-1.36-w,.605-w,z,1.36+w,1.35+w,h,mt)
    for side,windows in [('b',(.43,1.33,2.25)),('l',(.35,)),('r',(.35,)),('f',(.37,.96,2.42))]:
        for u in windows:
            m.window(rect,side,u,.636,.238,.246)
            for d in (-.066,0,.066):
                m.on(rect,side,u+d-.01,u+d+.01,.635,.89,.006,.024,'iron')
    m.hip(-1.37,.19,1.37,1.37,1.085,.325)
    # A clerestory vents the workshop and identifies the mint from the rear.
    m.box(-.71,.595,1.265,.71,.972,1.543,'cream')
    for y in (.586,.978):
        m.box(-.629,y-.008,1.357,.629,y+.008,1.514,'hole')
        for i in range(8):
            x=-.611+.174*i
            m.box(x-.015,y-.015,1.34,x+.015,y+.015,1.542,'wood')
    m.gable(-.745,.563,.745,.998,1.551,.123)
    for x in (-1.273,-.49,.513,1.263):
        m.box(x-.052,1.344,.119,x+.052,1.396,.987,'cream')
    m.box(-.354,1.349,.419,.354,1.391,.976,'band')
    # A small relief of a balance over the barred rear wall.
    m.rod((0,1.406,.51),(0,1.406,.91),.018,None,'trim')
    m.rod((-.235,1.408,.839),(.235,1.408,.839),.015,None,'trim')
    for x in (-.194,.194):
        for d in (-.078,.078):
            m.rod((x,1.41,.84),(x+d,1.41,.65),.009,None,'trim')
        m.rod((x-.081,1.41,.65),(x+.081,1.41,.65),.022,None,'trim')
    for x in (-1.29,-.45,.9,1.29):
        m.column(x,.238,.028,1.037,.053,'cream','trim')
    m.box(-1.395,.16,.97,1.395,.31,1.055,'band')
    m.box(-1.4,.15,1.017,1.4,.311,1.07,'trim')
    m.door(rect,'f',1.72,.52,.79,'woodD','ashl')
    for z in (.19,.58,.737):
        m.box(.106,.557,z,.617,.578,z+.035,'bronze')
        for i in range(5): m.ball(.145+.106*i,.553,z+.018,.011,'bronzeL')
    m.box(.018,.183,.026,.729,.593,.094,'stone')
    m.box(.072,.321,.094,.681,.6,.152,'trim')
    people.put(m,guard,.85,-.02,.031,-.23)
    # Courtyard with two low returns, stone threshold and the weighing bench.
    for x in (-1.397,1.397):
        m.lowwall((x,-1.35),(x,.59),.238,'cream',.052)
        m.lowwall((x,-1.35),(x*.59,-1.35),.234,'cream',.05)
    m.box(-.804,-1.46,.014,.812,-1.32,.049,'stone')
    m.box(.15,-1.28,.031,.78,-1.012,.228,'woodD')
    m.box(.11,-1.31,.228,.82,-.99,.27,'woodL')
    balance(m,.468,-1.147,.27)
    # Brick furnace with a recessed firebox and a short blackened neck.
    m.at(-.937,-.17,.03)
    m.turn(0,0,0,[(.36,0),(.36,.165),(.319,.17),(.304,.564),(.226,.748),
                  (.171,.802),(.17,.976)],'brickD',16)
    m.cyl(0,0,.967,1.026,.2,.206,'soot')
    m.cyl(0,0,1.025,1.031,.15,None,'hole')
    m.cyl(0,0,.545,.59,.319,None,'under')
    m.box(-.156,-.318,.134,.156,-.269,.415,'soot')
    m.box(-.119,-.325,.157,.119,-.318,.352,'coal')
    for i in range(4):
        m.ball(-.076+.05*i,-.335,.197,.038,'fire',1.45)
    m.at()
    # Fulcrum, runners for the bar moulds, stump with the lower die.
    for y in (-.94,-.613):
        m.box(-.746,y-.03,.025,-.68,y+.03,.642,'iron')
        m.rod((-.812,y,.607),(-.579,y,.607),.021,None,'bronze')
    m.box(-.63,-.965,.031,-.111,-.584,.13,'soot')
    for i in range(3):
        y=-.91+i*.132
        m.box(-.57,y,.13,-.147,y+.108,.19,'iron')
        m.box(-.547,y+.014,.19,-.17,y+.094,.194,'hole')
    m.cyl(.611,-.623,.03,.24,.14,.123,'bark')
    m.cyl(.611,-.623,.237,.28,.134,.131,'iron')
    m.cyl(.611,-.623,.278,.303,.057,None,'steel')
    m.cyl(.611,-.623,.303,.315,.044,None,'yellow')
    m.jar(-1.12,-.995,.029,1.38,'samian')
    m.basket(-.94,-1.079,.03,1.34,'soot')
    m.logs(-1.21,.183,-.59,3,2,.044,z=.032)


def pour(m,f,v):
    mint(m,1,0)
    m.cover()
    a=math.radians((0,13,35,59,76,82,61,24)[f-1])
    c,s=math.cos(a),math.sin(a)
    def pivot(x,y,z):
        return (-.708+x*c+z*s,-.773+y,.609+z*c-x*s)
    pot=Model()
    pot.turn(0,0,0,[(.083,-.142),(.148,-.046),(.151,.084),(.169,.117),
                    (.142,.117),(.129,.056),(.086,-.113)],'soot',14)
    pot.cyl(0,0,.048,.069,.127,None,'bronze')
    pot.cyl(.044,0,.07,.073,.079,None,'melt')
    pot.add([(.122,-.056,.079),(.208,0,.125),(.122,.056,.079)],[(0,1,2)],'brick')
    for mat,(points,faces) in pot.p.items():
        m.add([pivot(*pt) for pt in points],faces,mat)
    for d in (-1,1):
        m.rod(pivot(0,d*.132,0),pivot(0,d*.21,0),.021,None,'iron')
    m.rod(pivot(0,.202,0),pivot(-.36,.202,0),.021,None,'woodD')
    if 4<=f<=7:
        x,y,z=pivot(.206,0,.125)
        r=(.012,.026,.027,.014)[f-4]
        m.rod((x,y,z),(x+.043,y,z-.076),r,None,'melt')
        m.rod((x+.043,y,z-.076),(x+.064,y,.2),r,.013,'melt')
    if f>=4:
        m.box(-.54,-.762,.194,-.54+min(.36,(f-3)*.116),-.688,.201,'melt')
    people.put(m,chisel,.612,-.401,.037,0,raised=f<6 or f==8,coat='cream',cap='white')
    m.cyl(.611,-.623,.315,.389,.034,None,'iron')


model('coinyard',mint,3,shade=True)
model('crucible',pour,3,range(1,9))


def render():
    # Use the production camera, sun, scale, sampling and shadow catcher as-is.
    models.ALL = PARTS
    models.NO_SHADE = PARTS.keys() - SHADE
    models.sides = SIDES.__getitem__
    figures.FIGURES = {name: fn for name,(fn,frames) in MEN.items()}
    figures.FRAMES = {name: frames for name,(fn,frames) in MEN.items()}
    figures.NO_SHADE = figures.NO_SHADE | {'oxload_monolith','oxload_chalk'}
    args = sys.argv[sys.argv.index('--')+1:]
    scratch = Path(args[0]).resolve()
    if scratch.name != 'r' or scratch.is_relative_to(HERE.parent):
        raise ValueError('Render to SCRATCH/r outside the game')
    runpy.run_path(str(HERE/'render.py'),run_name='__main__')
    # A single Blender job can reduce and pack the changed artwork in the
    # same turn. Split jobs must all finish before pit_show.py pack runs.
    if args[1]=='0/1':
        subprocess.run(['python3', HERE/'pit_show.py', scratch.parent, 'pack'],check=True)


if __name__ == '__main__':
    render()

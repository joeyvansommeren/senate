"""The mint, for the game and for its study. models.py takes MODELS: the house, at work and cold, and the people on it.

The faces of the coins are a study of their own. From the root, run each command with the shared turn.sh.

Blender -b --factory-startup --python-exit-code 1 -P art/coin.py -- SHOW marks
Repeat with faces, states and mint. Then python3 art/coin_show.py SHOW.
SHOW must be outside the repository. The faces come into the panels, and not into the sheets.
"""
import math
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import figures
import models
import people
import work
from kit import Model, S
from coin_marks import MARKS
from sizes import TALL


S['ember'] = ('#d45428', '#ad3920', 13, 'glow')


# The same little courtyard as coinyard in the pit study. Keep the low walls,
# the balance and the neck of the kiln. The back shop fits under one roof.
def shutters(m, wall, side, centre, width, cold):
    m.window(wall, side, centre, .32, width, .39, sill='woodL')
    for hand in (-1, 1):
        reach = width/2 if cold else min(.19, width/2)
        start = centre if cold else centre + hand * width/2
        for board in range(3):
            a = start + hand * reach * board/3
            b = start + hand * reach * (board+1)/3
            m.on(wall, side, min(a,b)+.004, max(a,b)-.004, .321,.717,
                 .009,.035, ('wood','woodL','wood')[board] if cold else 'wood')
        for z in (.374,.645):
            m.on(wall, side, start, start + reach*hand, z,z+.03,.035,.049,'woodD')


def balance(m, x, y, z, tip):
    m.at(x,y,z)
    m.cyl(0,0,0,.045,.095,.07,'bronze')
    m.cyl(0,0,.045,.47,.022,.015,'bronzeL')
    m.rod((-.253,0,.45-tip),(.253,0,.45+tip),.018,None,'woodD')
    m.ball(0,0,.486,.032,'yellow')
    for s in (-1,1):
        a = .219*s
        h = .217+s*tip*.87
        m.turn(a,0,h,[(.036,0),(.103,.048),(.098,.057),(.03,.022)],'yellow')
        for u,w in ((-.09,0),(.09,0),(0,-.085)):
            m.rod((a+u,w,h+.05),(a,0,h+.233),.009,None,'woodD',5)
        m.cyl(a,0,h+.023,h+.072,.039,None,'iron' if s==1 else 'cut')
    m.at()


def furnace(m, cold):
    m.at(-1.007,-.214,.03)
    m.turn(0,0,0,[(.36,0),(.36,.14),(.327,.16),(.304,.505),(.224,.69),
                  (.165,.73),(.158,.86)],'brickD',16)
    m.cyl(0,0,.85,.909,.2,.206,'soot')
    m.cyl(0,0,.909,.913,.15,None,'hole' if cold else 'fire')
    m.cyl(0,0,.914,.92,.141,None,'hole')
    m.cyl(0,0,.496,.535,.319,None,'under')
    m.box(-.176,-.335,.105,.176,-.269,.367,'soot')
    m.rod((0,-.331,.31),(0,-.347,.31),.156,None,'soot',14)
    mt = 'dark' if cold else 'ember'
    m.box(-.139,-.349,.117,.139,-.333,.311,mt)
    m.rod((0,-.347,.297),(0,-.35,.297),.127,None,mt,14)
    if not cold:
        for i,k in enumerate((1.1,1.9,1.3,1.55)):
            m.ball(-.096+.064*i,-.352,.203,.048,'fire',k)
        m.box(-.13,-.429,.088,.13,-.347,.118,'brick')
    m.at()


def cat(m):
    # The die is gone. A dark cat sits on the pale end grain, one paw over the lip.
    m.ball(.032,.035,.075,.082,'hair',.95)
    m.ball(.003,-.036,.11,.064,'hair',1.42)
    m.ball(0,-.071,.193,.058,'hair',.96)
    for s in (-1,1):
        m.rod((s*.034,-.066,.221),(s*.047,-.062,.288),.026,.003,'hair',6)
        m.rod((s*.03,-.08,.111),(s*.03,-.119,.022),.021,.017,'hair')
        m.ball(s*.03,-.123,.013,.022,'wool',.56)
        m.ball(s*.023,-.122,.202,.009,'yellow')
    m.ball(0,-.12,.172,.028,'wool',.72)
    m.ball(0,-.104,.119,.033,'wool',1.36)
    tail = [(.052,.08,.04),(.111,.097,.083),(.144,.079,.161),
            (.159,.061,.215),(.187,.04,.235),(.198,.019,.212)]
    for i,(a,b) in enumerate(zip(tail,tail[1:])):
        m.rod(a,b,.017,.016,'hair' if i<4 else 'furL')


def casting(m, cold):
    # A black two-part mould in front of the furnace. Its gates take
    # one pour. The rounds remain in the sand until the metal sets.
    m.box(-1.28,-1.167,.03,-.674,-.774,.149,'ashD')
    m.box(-1.31,-1.189,.147,-.644,-.752,.204,'soot')
    m.box(-1.282,-1.168,.205,-.674,-.774,.214,'dark')
    for i in range(3):
        x = -1.174+i*.194
        for y in (-1.069,-.857):
            m.cyl(x,y,.213,.228,.086,None,'iron',12)
            m.cyl(x,y,.228,.235,.061,None,'hole' if cold else 'fire',12)
        if not cold:
            m.rod((x,-1.07,.227),(x,-.85,.227),.018,None,'ember',7)
    if cold:
        return
    m.rod((-1.179,-.963,.225),(-.78,-.963,.225),.024,None,'fire',7)
    # A projecting clay lip. Keep a strip of air on each side of the
    # falling metal so that it does not merge into the mouth of the fire.
    for x in (-1.11,-.913):
        m.rod((x,-.497,.486),(x,-.77,.445),.041,None,'soot',7)
    m.box(-1.114,-.764,.399,-.911,-.479,.448,'brickD')
    m.rod((-1.011,-.502,.478),(-1.011,-.769,.454),.067,.042,'fire',9)
    m.rod((-1.011,-.769,.454),(-.993,-.886,.392),.042,.033,'fire',9)
    m.rod((-.993,-.886,.392),(-.98,-.963,.231),.033,.027,'fire',9)


def coinyard(m, f, v):
    cold = f == 2
    m.r.seed(57)
    m.ground(3,'pave',.024,.028,.034)
    wall = (-1.32,.624,1.29,1.34)
    for z,h,w,mt in ((.02,.16,.031,'ashD'),(.16,.27,.008,'band'),(.27,.84,0,'lime')):
        m.box(wall[0]-w,wall[1]-w,z,wall[2]+w,wall[3]+w,h,mt)
    m.hip(-1.335,.318,1.314,1.35,.873,.259)
    for x in (-1.24,.39,1.205):
        m.box(x-.04,.32,.029,x+.04,.398,.83,'woodD')
        m.box(x-.059,.306,.029,x+.059,.411,.159,'ashD')
        m.rod((x,.36,.594),(x,.59,.811),.032,None,'wood')
    m.box(-1.35,.298,.786,1.35,.402,.858,'wood')
    shutters(m, wall,'f',.824,1.137,cold)
    shutters(m, wall,'b',.635,.58,cold)
    shutters(m, wall,'b',2.021,.52,cold)
    for side in 'lr':
        shutters(m,wall,side,.36,.26,cold)
    m.door(wall,'f',2.103,.468,.699,'wood' if cold else 'hole','woodL')
    m.box(.516,.438,.03,1.075,.628,.084,'stone')
    if cold:
        for z in (.22,.61):
            m.box(.551,.578,z,1.015,.599,z+.04,'woodD')
    else:
        for x in (-.88,-.727,-.48):
            m.jar(x,.544,.329,1.06,'samian')
    # A hand-painted balance is all that marks the shop from the alley.
    m.box(-.337,1.34,.306,.337,1.353,.773,'band')
    m.rod((0,1.363,.34),(0,1.363,.739),.016,None,'trim')
    m.rod((-.242,1.363,.68),(.242,1.363,.68),.018,None,'trim')
    for x in (-.19,.19):
        for d in (-.086,.086):
            m.rod((x,1.364,.68),(x+d,1.364,.477),.009,None,'trim')
        m.rod((x-.087,1.364,.477),(x+.087,1.364,.477),.026,None,'trim')
    for x in (-1.397,1.397):
        m.lowwall((x,-1.35),(x,.59),.154,'cream',.041)
        m.lowwall((x,-1.35),(x*.64,-1.35),.155,'cream',.041)
    m.box(-.861,-1.46,.014,.865,-1.32,.049,'stone')
    furnace(m,cold)
    m.logs(-1.27,.184,-.69,3,2,.044,z=.032)
    casting(m, cold)
    # Weighing bench. The pans and the two dies go inside at dusk.
    for x in (.753,1.229):
        m.box(x-.04,-.836,.03,x+.04,-.574,.261,'woodD')
    m.box(.646,-.87,.256,1.328,-.523,.3,'woodL')
    m.cyl(0,-.82,.028,.235,.204,.189,'bark')
    m.cyl(0,-.82,.185,.217,.202,None,'iron')
    m.cyl(0,-.82,.235,.254,.187,None,'cut')
    if cold:
        m.at(0,-.813,.26,.48)
        cat(m)
        m.at()
    else:
        m.cyl(0,-.82,.254,.288,.114,.092,'iron')
        m.cyl(0,-.82,.288,.308,.066,None,'steel')
        m.cyl(0,-.82,.308,.329,.048,None,'yellow')
        # Three piles on the near ledge of the weighing bench. Each
        # top face and dark edge is large enough to survive reduction.
        m.box(.644,-1.041,.228,1.331,-.842,.299,'woodD')
        for x, h in ((.755,.431),(.967,.365),(1.173,.484)):
            m.cyl(x,-.95,.3,h,.087,None,'bronze',14)
            m.cyl(x,-.95,h-.027,h,.091,None,'yellow',14)
            m.cyl(x,-.95,h,h+.009,.064,None,'cut',14)
            m.cyl(x,-.95,h+.009,h+.014,.049,None,'bronzeL',12)
        m.jar(1.207,-1.104,.029,1.27,'brickD')


def hold_die(m, t):
    pose = work.brace((-.04,-.167,.204),(.064,-.127,.178),.5-.16*t)
    hands = people.body(m,pose,actor='kiln_work',tunic='slate',head='white',apron='leather')
    # A long grip keeps both hands clear of the head of the hammer.
    m.cyl(0,-.243,.184,.262,.029,.035,'iron')
    m.cyl(0,-.243,.254,.274,.043,None,'steel')
    for hand in (hands['left'], hands['right']):
        m.rod(hand,(0,-.243,.21),.01,.012,'woodD')


def strike(m, t):
    from mathutils import Vector
    # Slightly less than a quarter turn, then a short rest on the die.
    grip = Vector((.018,-.115+.038*t,.3+.135*t))
    head = Vector((0,-.254+.156*t*t,.31+.255*t))
    axis = (head-grip).normalized()
    pose = work.brace((-.069,-.06,.225),grip,.437-.52*t,turn=.08-.2*t, nod=.28)
    h = people.body(m,pose,actor='woodman',tunic='clay',apron='leather',beard=True,skin='skinD')
    m.rod(h['right']-axis*.042,head,.014,None,'cut')
    face = Vector((0,axis.z,-axis.y)).normalized()*.043
    face.z /= TALL
    m.rod(head-face,head+face,.038,None,'iron',8)
    m.rod(head-face,head-face*1.18,.037,None,'steel',8)


def carry(m, p, full):
    pose = people.burden(people.walk(p,.053,'front'), p, .26 if full else .13, .78)
    pose['hands'] = [(-.094,-.113,.262),(.094,-.113,.262)]
    people.body(m,pose,actor='takeC',tunic='cream',belt='red',head='cap')
    m.box(-.104,-.172,.25,.104,-.062,.269,'woodD')
    if full:
        for i in range(4):
            m.cyl(-.075+.05*i,-.121,.269,.321-.019*(i%2),.024,None,'yellow')


def weigh(m, t):
    pose = work.stand((-.103,-.136,.269+.021*t),(.063,-.082,.2),.23, nod=.16+.15*t)
    people.body(m,pose,actor='weigher',tunic='green',hair='hairG',hem='cream')


def workers(m, f, v):
    coinyard(m,1,0)
    m.cover()
    phase = (f-1)*math.tau/12
    t = (.83,1,.71,0,.085,.38)[(f-1)%6]
    m.ball(-1.043,-.581,.305+.028*math.sin(phase),.031,'fire',1.62)
    for foot in (-.316,.33):
        m.cyl(foot+.047,-.822,.029,.031,.147,None,'joint')
    m.cyl(1.05,-.245,.029,.031,.136,None,'joint')
    people.put(m,hold_die,-.316,-.82,.03,math.pi/2,t=t)
    people.put(m,strike,.33,-.82,.03,-math.pi/2,t=t)
    people.put(m,weigh,1.012,-.245,.03,t=math.sin(phase))
    balance(m,.995,-.684,.306,.044*math.cos(phase))
    # He turns the tray towards the block at one end and the hearth at the other.
    x = -.246-.358*math.cos(phase)
    m.cyl(x+.045,.073,.029,.031,.129,None,'joint')
    people.put(m,carry,x,.073,.03,1.5*math.sin(phase),p=(f-1)/6,full=f<=7)


# name: (function, size in tiles, floors or pictures, variants). The house: 1 at work, 2 cold.
MODELS = {'mint': (coinyard,3,[1,2],1), 'mint_work': (workers,3,range(1,13),1)}
NO_SHADE = {'mint_work'}


def marks(size):
    """Cut the two tiny dies straight into a stepped bronze surface."""
    m = Model()
    for i, pair in enumerate(MARKS.values()):
        rows = pair[size == 24].split()
        w, h = len(rows[0]), len(rows)
        assert all(len(row) == w for row in rows)
        middle = size / 2
        # The odd extra pixel belongs above the bust, below the bridge.
        x0, y0 = (size-w)//2, (size-h+1)//2
        for y in range(size):
            for x in range(size):
                u, v = x + .5 - middle, y + .5 - middle
                d = math.hypot(u, v)
                edge = middle - d + .21 * math.cos(5*math.atan2(v,u) + i)
                if edge < .1:
                    continue
                a, b = x-x0, y-y0
                raised = 0 <= a < w and 0 <= b < h and rows[b][a] == '#'
                if raised:
                    material, height = 'punch', .32
                elif edge < 1.15:
                    material, height = 'edge', -.28
                elif edge < 1.93:
                    material, height = ('rubbed' if u+v < 2 else 'rim'), .22
                else:
                    material, height = 'field', 0
                col = (i%4-2)*size+x
                top = (2-i//4)*size-y
                m.box(col, top-1, -.6, col+1, top, height, material)
    return m


def clear_plate(scene):
    for ob in scene['sc'].objects[:]:
        if ob.type == 'MESH' and ob != scene['floor']:
            scene['bpy'].data.meshes.remove(ob.data)
    scene['floor'].hide_render = True


def plate(scene, model, name, width, height, scale=4, street=False):
    """Present the face square to the camera. A local unit is one picture pixel."""
    from mathutils import Vector
    clear_plate(scene)
    objects = model.objects()
    for ob in objects:
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = scene['back'].to_track_quat('Z', 'Y')
        ob.scale = Vector((1,1,1)) / scene['PX']
    scene['shot'](str(OUT / (name+'.png')), width, height, height/2, scale, 16)
    if street:
        for ob in objects:
            ob.scale *= .25
        scene['shot'](str(OUT / (name+'-street.png')),24,24,12,4,20)


def render(out, part):
    if out.is_relative_to(HERE.parent):
        raise ValueError('Use a folder outside the game')
    # Only this Blender process ever sees the study's model table.
    models.ALL = {}
    if part in ('mint', 'proof'):
        models.ALL = {'coinyard': (coinyard,3,[1,2],1),
                      'mint_work': (workers,3,[2,4] if part == 'proof' else range(1,13),1)}
    figures.FIGURES = {}
    sys.argv[sys.argv.index('--')+1:] = [str(out/'r'), '0/1']
    scene = runpy.run_path(str(HERE/'render.py'), run_name='__main__')
    if part == 'marks':
        for mt, a, b in [('punch','563422','41291f'), ('edge','774026','563621'),
                         ('rubbed','edc584','daa268'), ('rim','bd7947','a06839'),
                         ('field','e2aa69','d8a364')]:
            S[mt] = ('#'+a, '#'+b, 1.4, '')
        for size in (18, 24):
            plate(scene, marks(size), str(size), size*4, size*4)
    elif part == 'faces':
        import coin_dies as dies
        for i, draw in enumerate(dies.DIES):
            plate(scene, dies.bronze(draw,i),draw.__name__,96,96)
            plate(scene, dies.bronze(draw,i,True),draw.__name__+'-ink',96,96,2)
    elif part == 'states':
        import coin_dies as dies
        for name,model in [('back',dies.bronze(dies.wreath,17)),('blank',dies.bronze(None,18)),
                           ('half',dies.bronze(dies.fish,19,split=True))]:
            plate(scene,model,name,96,96,street=name!='back')
        clear_plate(scene)
        punches = dies.punches().objects()
        for ob in punches:
            ob.scale *= .87
            ob.location.z = .012
        scene['shot'](str(out/'between.png'),96,96,48,4,20)
        for ob in punches:
            ob.scale *= .25
            ob.location.z *= .25
        scene['shot'](str(out/'between-street.png'),24,24,12,4,20)
    elif part not in ('mint', 'proof'):
        raise ValueError(part)


if __name__ == '__main__':
    dest, task = sys.argv[sys.argv.index('--')+1:]
    OUT = Path(dest).resolve()
    render(OUT, task)

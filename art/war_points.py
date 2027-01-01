"""Where smoke, sparks and lamps are at the works of war, where people stand, and where a band paints its sign, for the game.

Blender -b --factory-startup --python-exit-code 1 -P art/war_points.py             writes src/view/warPoints.json and warShields.json, then bunx biome format --write
Blender -b --factory-startup --python-exit-code 1 -P art/war_points.py -- --check  asks if both files still fit the models

x and y are tiles from the middle of the plot when the building looks to side 0, up is the height in units of the models: the same
three numbers as CHIMNEYS in src/view/effects.ts, and they turn with the building in the same way. look = where somebody looks when
the building looks to side 0. seen = the sides of the building from which nothing stands before him.
A site has two pictures: from side 2 it shows side 0, and from side 3 side 1. So its men turn with side % 2.
"""
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import models  # first: it loads the tables in their order
import kit
import detail_views
import figures
import horses
import soldiers
import war_things as war
import warships
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sizes import FIGURE

VIEW = Path(__file__).resolve().parent.parent / 'src' / 'view'
# Palette numbers, measured on the finished pictures. FIELD: the paint of a shield, or the cloth of the sign bearer. None of them is rim, wood or iron there.
FIELD = [12, 13, 14, 15, 16, 22, 32, 33, 34, 35, 36, 37, 38, 39, 43, 44, 56, 81, 85, 94, 105, 109, 110, 111, 112, 113, 157, 158, 159, 160, 188, 194, 224, 225, 226, 227, 228, 229, 240, 250, 252]
# The bay coat of a horse under a rider, and what each number becomes when the horse is chestnut. Legs, mane and tail stay dark.
CHESTNUT = [[2, 86], [3, 87], [4, 88], [5, 243], [26, 199], [86, 87], [87, 88], [88, 89], [129, 196], [130, 196], [149, 199], [150, 200], [195, 197], [196, 198], [197, 199], [198, 200]]
FILES = VIEW / 'warPoints.json', VIEW / 'warShields.json'
spot = lambda x, y, up=0, **more: dict(x=round(x, 3), y=round(y, 3), **({'up': round(up, 3)} if up else {}), **more)


def draw(name, stage=1):
    m = kit.Model(stage+7)
    detail_views.build(m, name, models.ALL[name][0], stage, 0)
    return m


def figure(name, frame):
    m = kit.Model(3)
    figures.draw(m, name, frame/figures.FRAMES.get(name, 8))
    return m


def solid(m):
    vertices, faces = [], []
    for points, polygons in m.p.values():
        start = len(vertices)
        vertices.extend(points)
        faces.extend(tuple(i+start for i in face) for face in polygons)
    return BVHTree.FromPolygons(vertices, faces)


def seen(tree, x, y, up, sides):
    """Look from his knees, his belt and his head to the camera of render.py."""
    free = []
    for r in sides:
        a = r*math.pi/2 - math.pi/4
        way = Vector((math.cos(a), math.sin(a), 0))*math.cos(math.radians(30)) + Vector((0, 0, .5))
        if all(tree.ray_cast(Vector((x, y, up+z)) + way*.16, way)[0] is None for z in (.12, .3, .46)):
            free.append(r)
    return free


def crew(name, size):
    """Three crews for each of the two states, so that two sites beside each other never have the same men in the same places."""
    e = size/2
    yard = [[('hammer', -e+.72, -e+.62, 3), ('mason', e*.42, -e+.3, 1)],
            [('dig', e*.45, -e+.36, 1), ('builder', -e+.3, -e+.78, 2)],
            [('adze', e*.1, -e+.62, 0), ('mason', -e+1.0, -e+.22, 2), ('hammer', e-.36, -e+.7, 1)]]
    if size == 2:
        yard = [[('hammer', -.3, -.34, 3), ('mason', .42, -.72, 1)], [('dig', .66, -.66, 1), ('builder', -.66, -.3, 2)], [('adze', -.1, -.62, 0), ('mason', .74, -.62, 2)]]
    if name == 'gatesite':
        yard = [[('hammer', -1.0, -.72, 2), ('mason', .55, -1.2, 1)], [('dig', 0, -1.0, 2), ('builder', 1.25, -.75, 2)], [('mason', 1.3, -1.15, 1), ('hammer', -.9, -.72, 2)]]
    if name == 'towersite':
        yard = [[('mason', -.3, -.96, 2), ('hammer', .97, .2, 1)], [('hammer', .35, -.96, 2), ('builder', .97, -.35, 1)], [('mason', .97, .4, 1), ('builder', .1, -.96, 2)]]
    if name == 'fencegatesite':
        yard = [[('hammer', -.2, -.5, 3), ('mason', .9, .75, 0)], [('dig', .1, .5, 0), ('builder', -1.0, -.8, 2)], [('adze', .0, -.75, 0), ('hammer', 1.1, .7, 0)]]
    if name in ('wallsite', 'palisadesite'):
        yard = [[('mason', -.1, -.44, 2), ('builder', .25, .44, 0)], [('dig', .2, .44, 0), ('mason', .3, -.44, 2)], [('hammer', .15, -.44, 2), ('mason', -.2, .44, 0)]]
    if name == 'signalsite':
        yard = [[('hammer', .46, .1, 1)], [('mason', .46, -.2, 1)], [('builder', .1, -.46, 2), ('hammer', .46, .25, 1)]]
    if name == 'shedsite':
        yard = [[('hammer', -1.2, -.9, 3), ('mason', .3, -1.3, 2)], [('adze', .2, -1.15, 0), ('builder', 1.3, -.4, 2)], [('dig', 1.25, -1.5, 1), ('mason', -.6, -.6, 2), ('hammer', .1, -1.2, 2)]]
    found = {}
    for stage in (1, 2):
        tree = solid(draw(name, stage))
        # On the ground, or on the planks of a scaffold when it is ready to stand on.
        found[str(stage)] = [[dict(who=who, **spot(x, y, look=look), seen=seen(tree, x, y, 0, (0, 1))) for who, x, y, look in men] for men in yard]
    return found


def tip(name, frame, paint, best):
    """The vertex of one paint that lies furthest in a direction."""
    m = figure(name, frame)
    return spot(*max(m.p[paint][0], key=lambda v: sum(a*b for a, b in zip(v, best))))


def workers(name, places):
    tree = solid(draw(name))
    return [dict(who=who, **spot(x, y, look=look), seen=seen(tree, x, y, 0, range(4))) for who, x, y, look in places]


def points():
    found = {name: {'size': row[1], 'crews': crew(name, row[1])} for name, row in models.ALL.items()
             if name in war.TWO_SIDES | warships.TWO_SIDES and not name.endswith('sod')}
    top = war.SIGNAL
    found |= {
        'warsmithy': {'size': 2, 'smoke': [spot(.66, .51, 1.47)], 'glow': [spot(.66, .42, .39), spot(.2, -.46, .31)], 'sparks': [spot(.2, -.46, .32)]},
        'surgeon': {'size': 2, 'smoke': [spot(-.7, -.2, .28)], 'glow': [spot(-.7, -.2, .14)]},
        'signaltower': {'size': 1, 'smoke': [spot(.2, .2, top+.56)], 'fire': [spot(.2, .2, top+.62)]},
        'towngate': {'size': 3, 'lamps': [spot(-.615, -.37, .535)], 'men': workers('towngate', [('soldier_stand', -.9, -.62, 0), ('soldier_stand', .3, -.75, 0)])},
        # Four posts for men on the walk of one tile. From sides 0 and 3 the breast wall lies on them, from sides 1 and 2 they stand before it.
        'wall': {'size': 1, 'walk': round(war.WALK, 4), 'men': [spot(x, .05, war.WALK, look=0) for x in (-.25, .25)], 'crestlast': [0, 3]},
        # The heap in a hole, from the outside to the inside: y and height. Whoever goes in climbs over it.
        'wallhole': {'size': 1, 'climb': [[round(-.8+.1*k, 1), round(war.mound(0, -.8+.1*k, 1), 3)] for k in range(17)]},
        'camppot': {'size': 1, 'smoke': [spot(0, 0, .5)], 'glow': [spot(0, 0, .1)]},
        'wallstep': {'size': 1, 'rise': round(war.LEVEL, 4), 'steps': 6},
        'towntower': {'size': 2, 'floor': 1.92, 'doors': [spot(.72, 0, war.WALK, look=3), spot(-.72, 0, war.WALK, look=1)], 'men': [spot(x, y, 1.92, look=look) for x, y, look in ((-.36, -.5, 0), (.4, -.46, 0), (.46, .36, 3), (-.42, .42, 2))]},
        'siegeladder': {'size': 1, 'foot': spot(0, -.02), 'head': spot(0, .66, war.WALK+.34)},
        'armoury': {'size': 3, 'men': workers('armoury', [('levy_stand', .1, -.95, 2), ('levyB_stand', .45, -1.1, 2), ('levyC_stand', .8, -1.2, 2), ('spearman_stand', -.6, -1.05, 2)])},
        'drillfield': {'size': 4, 'men': workers('drillfield', [('soldier_strike' if i % 2 else 'levy_strike', x+.02, y-.42, 2) for i, (x, y) in enumerate((x, y) for y in (.95, .1) for x in (-1.4, -.7, 0))] + [('archer_throw', 1.35, -1.1, 2), ('officer_ready', .75, -.35, 3)])},
        'horseyard': {'size': 3, 'door': spot(0, -1.45, look=0)},
        'engineyard': {'size': 3, 'crews': [[dict(who=who, **spot(x, y, look=look)) for who, x, y, look in men] for men in (
            [('hammer', -.02, .42, 0), ('adze', -.62, -.62, 2)], [('mason', .62, -.3, 1), ('hammer', -.85, -.1, 3), ('haul', 1.32, -.86, 0)], [('adze', -.05, -.92, 2), ('builder', .55, .3, 1)])]},
        'shipshed': {'size': 4, 'smoke': [spot(-warships.BAY/2+.3, -1.68, .2)], 'bays': [spot(warships.BAY*k, -1.9) for k in (-1, 0, 1)], 'men': workers('shipshed', [('tarbrush', -warships.BAY/2+.02, -1.25, 1)])},
        # The ram before a gate: the middle of its figure, seen from the middle of the gate whose outside looks to -y. It looks to side 2. At picture 3 its head meets the wings: then gatewing_6.
        'ramatgate': {'size': 5, 'men': [spot(0, round(-.36+.2 - tip('ram_set', 3, 'warTinD', (0, -1, 0))['y']*-1, 3), look=2)]},
        # A man on a ladder that leans on a wall: from foot to head. up = so much higher after the eight pictures. He looks to the wall.
        'climb': {'size': 2, 'from': spot(0, -.02, 0, look=2), 'to': spot(0, .66*.8, (war.WALK+.34)*.8, look=2), 'up': round(2*.08*FIGURE*1.25, 4)},
        # A rider who falls: where the man lies, from the middle of his horse when it looks to side 0, and with which picture of its canter the horse goes on alone.
        'rider_fall': {'size': 3, 'man': spot(horses.LAND[0]*FIGURE, (horses.LAND[1]+.035)*FIGURE), 'canter': 4},
        # Engines: what the game adds to one picture. frame = the picture of the row.
        'ballista_set': {'shot': dict(frame=1, **tip('ballista_set', 0, 'warEdge', (0, -1, 0)))},
        'onager_set': {'shot': dict(frame=1, **tip('onager_set', 1, 'rock', (0, 0, 1))), 'dust': [dict(frame=1, **spot(x*FIGURE, y*FIGURE)) for x in (-.2, .2) for y in (-.34, .6)]},
        'ram_set': {'blow': dict(frame=3, **tip('ram_set', 3, 'warTinD', (0, -1, 0)))},
        **{name: {'dust': [spot(x*FIGURE, y*FIGURE) for x in (-wide, wide)]} for name, wide, y in (('ballista', .19, .36), ('onager', .3, .78), ('ram', .265, .38))},
        **{name: {'ram': tip(name, 0, 'warRamB', (0, -1, 0)), 'stern': spot(0, warships.KIND[name].y(1)*FIGURE), 'surge': warships.SURGE} for name in ('trireme', 'liburna')},
    }
    return found


def signs():
    """For each picture of a man with a large shield: where the middle of the sign lies, in pixels from the point between his feet, and how much its rows
    climb per hundred pixels. 0 = the shield is turned away, or so narrow that nobody can read it. The game paints only what is field: see FIELD."""
    camera = Vector((math.sqrt(3/8), -math.sqrt(3/8), .5))
    found = {}
    for name in figures.FIGURES:
        if not name.startswith('shield_') or 'rider' in name or name.startswith(('shield_soldierB', 'shield_soldierC')): # these two have no paint
            continue
        rows = []
        for i in range(figures.FRAMES.get(name, 8)):
            soldiers.PLACE.clear()
            figure(name, i)
            row = []
            for r in range(4):
                if not soldiers.PLACE:
                    row.append(0)
                    continue
                def turned(v):
                    for _ in range(r):
                        v = (v[1], -v[0], v[2])
                    return Vector(v)
                flat = lambda v: (40*(v.x+v.y), 20*(v.x-v.y) - math.sqrt(2400)*v.z)
                c, side, up, n = (turned(soldiers.PLACE[k]) for k in ('c', 'side', 'up', 'n'))
                high = soldiers.PLACE['size'][1]
                x, y = flat(c + up*(.104 if high > .16 else .004 if high > .12 else -.022))
                across, climb = flat(side)
                row.append([math.floor(x+.5), math.floor(y+.5), round(climb/across*100)] if n.dot(camera) > 0 and abs(across) > 33.6 else 0)
            rows.append(row)
        if any(any(row) for row in rows):
            found[name.removeprefix('shield_')] = rows
    return found


if __name__ == '__main__':
    now = points(), dict(FIELD=FIELD, CHESTNUT=CHESTNUT, signs=signs())
    for name, row in now[0].items():
        for p in row.get('smoke', []) + row.get('glow', []) + row.get('lamps', []):
            assert max(abs(p['x']), abs(p['y'])) <= row['size']/2 and 0 < p['up'] < 4, (name, p)
        for man in row.get('men', []) + [p for part in ([row['crews']] if isinstance(row.get('crews'), list) else row.get('crews', {}).values()) for men in part for p in men]:
            assert man.get('who', 'soldier_stand') in figures.FIGURES, (name, man)
            assert max(abs(man['x']), abs(man['y'])) <= row['size']/2, (name, man)
    now = json.loads(json.dumps(now))
    if '--check' in sys.argv:
        assert [json.loads(f.read_text()) for f in FILES] == list(now), 'the models changed: run art/war_points.py again'
    else:
        for file, table in zip(FILES, now):
            file.write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in table.items()) + '\n}\n')
    print(len(now[0]), 'places and', sum(1 for rows in now[1]['signs'].values() for row in rows for p in row if p), 'signs;', *(f.stat().st_size for f in FILES), 'bytes')
    for name, row in now[0].items():
        if isinstance(row.get('crews'), dict):
            hidden = [man['who'] for part in row['crews'].values() for men in part for man in men if not man['seen']]
            if hidden:
                print(name, 'nobody sees', *hidden)

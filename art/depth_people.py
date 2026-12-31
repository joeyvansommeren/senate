"""The six street studies, one planted stride and two adult heights."""
from mathutils import Vector

import kit
import people

kit.S.update({
    'indigo': ('#326ead', '#214476', 8, ''),
    'madder': ('#c33d29', '#94252a', 8, ''),
    'saffron': ('#efb42c', '#d48517', 9, ''),
    'peacock': ('#18828d', '#13525c', 9, ''),
    'umber': ('#382432', '#1d1822', 6, ''),
    'laurel': ('#6a892f', '#3e5b24', 8, ''),
})
# Tunic, edging, shawl, hair. The seller's linen is gathered on her free side.
CLOTHES = {
    'farmer': ('indigo', 'saffron', None, 'crop'),
    'seller': ('laurel', 'madder', 'peacock', 'knot'),
    'watchman': ('madder', 'saffron', 'iron', 'crop'),
    'matron': ('cream2', 'saffron', 'madder', 'plait'),
    'woodman': ('laurel', 'saffron', None, 'waves'),
    'baker': ('saffron', 'white', None, 'crop'),
}


def draw(m, key, px, phase=.75):
    # The body uses its own proportions. Size the completed anatomy before
    # adding the load, so a spear or a tray cannot make its carrier shorter.
    actor = kit.Model(3)
    tunic, hem, wrap, hair = CLOTHES[key]
    long = key in ('matron', 'seller')
    pose = people.walk(phase, .092)
    # A long step with the rear toe still in contact with the paving.
    pose['feet'] = [(x, y*.74, z) for x, y, z in pose['feet']]
    pose['hip'] = (0, 0, .241 + pose['hip'][2] - .19)
    pose['lean'] = dict(farmer=.19, woodman=.105, matron=-.045).get(key, .025)
    pose['turn'] = .09
    pose['nod'] = -.07
    pose['hands'] = [(-.077, .069, .252), (.079, -.096, .27)]
    if key == 'farmer':
        pose['hands'] = [(-.026, -.06, .312), (.014, -.145, .244)]
    if key == 'seller':
        pose['hands'] = [(-.115, -.057, .32), (.113, -.059, .321)]
    if key == 'watchman':
        pose['hands'][1] = (.139, .041, .313)
    if key == 'matron':
        pose.update(hands=[(-.045, -.059, .33), (.079, -.072, .257)], gather=.7)
    if key == 'woodman':
        pose['hands'][0] = (-.113, -.074, .413)
    if key == 'baker':
        pose['hands'] = [(-.066, -.109, .292), (.066, -.109, .292)]
    shape = people.Build(hips=.023, chest=.052 if key != 'woodman' else .063,
                         neck=.016, jaw=.024, brow=.009, cut=hair, sleeve=.39)
    grip = people.body(actor, pose, shape=shape, actor=key, tunic=tunic, hair='umber',
                       mantle=wrap, hem=hem, belt='woodD', long=long, skin='skin',
                       apron='cream2' if key == 'baker' else None,
                       head=dict(farmer='hat', baker='white',
                                 matron='veil').get(key))
    # Headwear moves with the skull. Leave the shoulders and neck in place.
    centre = grip['head']
    if key == 'watchman':
        # The old low brim hides the entire cheek from a 30 degree camera.
        x, y, z = centre
        actor.dome(x, y+.006, z+.019, .049, 'bronzeL', .87)
        actor.cyl(x, y+.006, z+.016, z+.026, .051, m='bronze')
        actor.box(x-.011, y-.024, z+.052, x+.011, y+.067, z+.082, 'madder')
    for points, _ in actor.p.values():
        for i, point in enumerate(points):
            v = Vector(point)
            if v.z > centre.z - .05 and (v-centre).length < .113:
                points[i] = tuple(centre + (v-centre)*.79)
    vertical = [49*z - 20*(.9*x-y) for points, _ in actor.p.values() for x, y, z in points]
    height = max(vertical)-min(vertical)
    left, right = grip['left'], grip['right']
    if key == 'farmer':
        end = Vector((.045, -.405, .052))
        actor.rod(left.lerp(right, -.62), end, .013, m='woodL')
        actor.rod(end, end + Vector((0, .029, -.033)), .018, m='iron')
        actor.box(end.x-.056, end.y-.01, .01, end.x+.057, end.y+.046, .033, 'iron')
        actor.rod((end.x-.056, end.y, .012), (end.x+.057, end.y, .012), .01, m='steel')
    if key == 'seller':
        # The shoulder carries the yoke. Two slings leave the face clear.
        for sign, hand in ((-1, left), (1, right)):
            tip = Vector((sign*.194, .012, .35))
            actor.rod((0, .012, .383), tip, .012, m='woodL')
            actor.rod(tip, hand, .006, m='rope')
            for offset in (-.039, .039):
                actor.rod(tip, (tip.x, tip.y+offset, .237), .006, m='rope')
            actor.jar(tip.x, tip.y, .103, .89, 'samian' if sign < 0 else 'indigo')
            actor.cyl(tip.x, tip.y, .197, .214, .045, m='saffron')
            actor.cyl(tip.x, tip.y, .254, .26, .018, m='umber')
    if key == 'watchman':
        x, y, _ = right
        actor.cyl(x, y, .012, .591, .011, m='woodD')
        actor.turn(x, y, .56, [(.014, 0), (.027, .039), (.002, .113)], 'steel', 6)
        actor.cyl(x, y, .537, .564, .017, m='bronzeL')
        actor.cyl(left.x, left.y, left.z-.105, left.z-.035, .031, .044, 'wood')
        for d in (-.038, .038):
            actor.rod(left, left + Vector((0, d, -.036)), .005, m='iron')
    if key == 'woodman':
        start = left + Vector((.019, -.138, .008))
        end = left + Vector((.019, .399, -.082))
        actor.rod(start, end, .042, .047, 'bark')
        for p, q in ((start, end), (end, start)):
            actor.rod(p, p.lerp(q, -.009), .036, m='cut')
        people.axe(actor, right+Vector((0, .063, .079)), right-Vector((0, .087, .122)))
    if key == 'baker':
        z = left.z+.011
        actor.box(-.135, -.224, z, .135, -.087, z+.018, 'woodD')
        for i in range(5):
            x, y = (i%3 - 1 + .5*(i//3))*.087, -.188+.064*(i//3)
            actor.ball(x, y, z+.037, .042, 'bread', .71)
            actor.rod((x-.017, y, z+.064), (x+.017, y, z+.064), .006, m='cut')
    # One world unit rises 49 pixels. Keep the same foot point and camera.
    scale = (px+.08) / height
    for material, (points, faces) in actor.p.items():
        m.add([(x*scale*.9, y*scale, z*scale) for x, y, z in points], faces, material)

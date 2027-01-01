"""Where snow can lie on a great work, state after state, and how the finished work looks in winter.

Blender ... -P art/great_grow.py -- WORK SIDE snow     into $TMPDIR/great/WORK_SIDE_snow, half a second for each state
python3 art/great_snow_sheets.py OUT WORK ...          from there to OUT/snow/WORK.webp and WORK.json, which the page reads

No sheet is touched. The masks lie in files of their own, one for each work, and have half the size of a picture.

One lamp hangs straight above the work and nothing else gives light. So a face is as bright as it looks up, and it is dark below a
roof or a sail. That is where snow lies. The colour says what kind of face it is:
red = stone, tiles, wood. red and green = the ground. green = cloth, which carries only a little. blue = leaves. black = no snow.
"""
import math, json
import kit, monuments
from mathutils import Vector

# People and animals, water, fire, food and what is always in use.
FREE = ('skin', 'hair', 'gwHair', 'gwFace', 'gwMane', 'gwHoof', 'gwHide', 'gwWater', 'gwFall', 'gwFoam', 'gwPour', 'gwMelt', 'gwEmber', 'gwDark', 'gwEye', 'water', 'foam', 'fire', 'flame', 'ember', 'soot', 'dark', 'hole', 'bread', 'lettuce', 'gourd', 'grape', 'fruit', 'gwGlow', 'hold', 'rope', 'gwSea')
NOT_WATER = ('gwSeaBronze',)
CLOTH = ('gwSail', 'gwSailD', 'linen', 'canvas')
LEAF = ('leaf', 'cypress', 'olive', 'gwLeaf', 'gwWeed', 'box', 'ivy', 'vine', 'pine')
CLOTHS = ('awning', 'sails', 'stalls', 'use ') # of these parts also the coloured stripes are cloth
COLOURS = {'stone': (1, 0, 0), 'ground': (1, 1, 0), 'cloth': (0, 1, 0), 'leaf': (0, 0, 1), 'none': (0, 0, 0)}
LOW = .05 # what lies lower than this is ground
SPAN, HIGH = 40, 10 # so many tiles and units of height fit into one colour of the picture of places

# Here leaves and garlands are carved in marble and painted. On such small round things snow would only look like beads.
CARVED = {'peace_altar': ('gwLeaf', 'gwWine', 'gwStraw')}

def kind_of(key, mt, work=''):
    if mt.startswith(FREE) and mt not in NOT_WATER: return 'none'
    if mt.startswith(CARVED.get(work, ('-',))): return 'none'
    if mt.startswith(LEAF): return 'leaf'
    return 'cloth' if mt in CLOTH or key.startswith(CLOTHS) and mt in ('gwGroundB', 'gwFired', 'gwOchre', 'gwWine', 'gwStraw') else 'stone'

# ---- the finished work in winter: what goes, and what comes in its place
def bare_tree(m, x, y, k):
    """The tree of monuments.py without its leaves. The boughs are the same, and each has twigs now."""
    top = Vector((x + .03, y, .62 * k)); m.rod((x, y, 0), top, .075, .05, 'bark', 8)
    for i in range(9):
        a, q = i * 2.4, .08 + .27 * math.sqrt(i / 9); c = Vector((x + q * math.cos(a), y + q * math.sin(a), (1.2 - q * .5 + .1 * (i % 3)) * k)); half = top.lerp(c, .55) + Vector((.03 * math.cos(a), .03 * math.sin(a), 0)); m.rod(top, half, .032, .022, 'bark', 6); m.rod(half, c, .022, .012, 'bark', 5)
        for j in range(4): b = a + (j - 1.5) * .8; e = c + Vector((.15 * math.cos(b), .15 * math.sin(b), .05 + .06 * (j % 2))) * k; s = half.lerp(c, .5 + .16 * j); m.rod(s, e, .012, .006, 'bark', 4); m.rod(s.lerp(e, .5), e + Vector((-.05 * math.sin(b), .05 * math.cos(b), .05)), .008, .005, 'bark', 4)
def furled(m):
    """The sail lies rolled up at its masts. The ropes to the inside are in the store until April."""
    big = monuments.big
    for k in range(8, 18):
        for j in range(4):
            a, b = k + .5 + j / 4, k + .5 + (j + 1) / 4; sag = lambda q: .05 * math.sin((q - k - .5) * math.pi); p, q = (big(c, .05, 3.66 - sag(c)) for c in (a, b)); m.rod(p, q, .068, None, ('gwSailD', 'gwSail', 'gwSailD', 'gwGroundB' if k in (11, 12) else 'gwSail')[j], 9); m.rod(Vector(q) - (Vector(q) - Vector(p)) * .06, q, .076, None, 'rope', 9)
def furled_small(m):
    """The same on the small amphitheatre, whose masts stand on its rim."""
    M = monuments; P = lambda k, z: (*M.oval(M.WIDE - .07, k * math.tau / 32), z)
    for k in range(10, 17):
        for j in range(4):
            a, b = k + j / 4, k + (j + 1) / 4; sag = lambda q: .035 * math.sin((q - k) * math.pi); p, q = Vector(P(a, 1.83 - sag(a))), Vector(P(b, 1.83 - sag(b))); m.rod(p, q, .052, None, 'gwSail' if j % 2 else 'gwSailD', 9); m.rod(q - (q - p) * .08, q, .059, None, 'rope', 9)
def twigs(m, top, tips, k=1.):
    """Boughs and twigs in the place of a crown: one bough to the middle of each clump of leaves."""
    top = Vector(top)
    for i, c in enumerate(Vector(c) for c in tips):
        half = top.lerp(c, .55); m.rod(top, half, .034 * k, .022 * k, 'bark', 6); m.rod(half, c, .022 * k, .012 * k, 'bark', 5)
        for j in range(5): a = i * 2.4 + (j - 2) * .8; e = c + Vector((math.cos(a), math.sin(a), .3 + .5 * (j % 2))) * .2 * k; n = half.lerp(c, .4 + .15 * j); m.rod(n, e, .012, .006, 'bark', 4); m.rod(n.lerp(e, .5), e + Vector((-.06 * math.sin(a), .06 * math.cos(a), .06)), .008, .005, 'bark', 4)
def crown(x, y, count, out, high, falls, step, z=0, k=1.): return [(x + q * math.cos(a), y + q * math.sin(a), z + (high - q * falls + step * (i % 3)) * k) for i in range(count) for a, q in [(i * 2.4, .1 + out * math.sqrt(i / count))]] # where monuments.py hangs the clumps
def temple_trees(m): T = monuments.TH; [twigs(m, (x + .03, y, T + .85 * k), crown(x, y, 11, .36, 1.42, .75, .09, T, k), k) for x, y, k in ((3.15, .55, 1.0), (3.15, 2.5, 1.12))]
def plane_tree(m): twigs(m, (1.94, -1.5, 1.05), crown(1.9, -1.5, 15, .5, 1.72, .75, .1), 1.15)
def fig_tree(m): twigs(m, (1.63, -1.4, .72), crown(1.55, -1.42, 10, .36, 1.1, .6, .08))
trees = lambda *T: lambda m: [bare_tree(m, *t) for t in T]
# What goes, what is drawn, and of which parts only the leaves go. Laurel, myrtle, cypress, olive, ivy and roses keep theirs.
WINTER = {
    'colosseum': (lambda g: [f'awning {i}' for i in range(5)] + ['trees'], [furled, trees((5.3, -6.3, 1.1), (-5.35, -6.35, 1.15), (5.4, 6.3, 1.1), (-5.4, 6.4, 1.1))], ()),
    'amphitheatre': (lambda g: ['sails', 'trees'], [furled_small, trees((3.4, 3.35, 1.05), (-3.35, -3.4, 1.1), (-3.35, 3.35, 1.05))], ()),
    'great_circus': (lambda g: ['trees'], [trees((4.0, -11.4, 1.1), (-4.0, -11.5, 1.2))], ()),
    'great_temple': (lambda g: ['tree 1', 'tree 2'], [temple_trees], ('tree 1', 'tree 2')),
    'forum': (lambda g: ['tree'], [plane_tree], ('tree',)),
    'library': (lambda g: ['fig'], [fig_tree], ('fig',)),
}

def draw(G):
    """G is great_grow.py after it has made all its objects."""
    bpy, g, ob, sc = G.bpy, G.g, G.ob, G.sc; show = lambda keys, on: [setattr(q, 'hide_render', not on) for k in keys for q in ob[k]]
    report = dict(W=G.W, H=G.H, foot=G.foot, size=g.size, rows=[])
    winter = WINTER.get(G.name); new = []
    if winter:
        away = winter[0](g); g.draw('winter', *winter[1]); ob['winter'] = []
        for key in winter[2]:
            for mt, (V, F) in g.geo[key].items(): mt.startswith(LEAF) or monuments.into(g.geo['winter'], mt, [[tuple(V[i]) for i in f] for f in F])
        for mt, (V, F) in g.geo['winter'].items():
            mesh = bpy.data.meshes.new(mt); mesh.from_pydata(V, [], F); mesh.materials.append(kit.mat(mt)); q = bpy.data.objects.new('winter', mesh); q.rotation_euler = (0, 0, G.turn); sc.collection.objects.link(q); q.hide_render = True; ob['winter'].append(q)
        # The same work twice with the same chance, so that the two differ only where something changed.
        G.floor.hide_render = True; show(g.final, True); G.shot(f'{G.OUT}/summer.png'); show(away, False); show(['winter'], True); G.shot(f'{G.OUT}/winter.png'); show(g.final, False); show(['winter'], False)
    # From here on only the lamp above.
    def paint(kind):
        m = bpy.data.materials.new('snow ' + kind); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); out = n.new('ShaderNodeOutputMaterial'); s = n.new('ShaderNodeEmission' if kind == 'leaf' else 'ShaderNodeBsdfDiffuse'); s.inputs[0].default_value = (*COLOURS[kind], 1); l.new(s.outputs[0], out.inputs[0]); return m
    M = {k: paint(k) for k in COLOURS}
    for key, objects in ob.items():
        for q, mt in zip(objects, g.geo[key]):
            kind = kind_of(key, mt, G.name); mesh = q.data; mesh.materials.clear()
            if kind != 'stone': mesh.materials.append(M[kind]); continue
            for k in ('stone', 'ground'): mesh.materials.append(M[k])
            for face in mesh.polygons:
                c = face.center
                if abs(face.normal.z) > .9 and c.z < LOW: face.material_index = 1
    G.bg.inputs[1].default_value = 0; G.L.color = (1, 1, 1); G.L.energy = math.pi; G.L.angle = .02; G.lo.rotation_euler = (0, 0, 0); G.c.max_bounces = 0; G.c.diffuse_bounces = 0; G.floor.hide_render = True
    i = 0
    for p in g.parts:
        for adds, takes in p.states:
            work = [k for k in (*adds, *takes) if k not in g.aside]; show([k for k in adds if k not in g.aside], True); show([k for k in takes if k not in g.aside], False); row = {}
            if work and G.region(work): b = G.region(work); G.shot(f'{G.OUT}/m{i:04d}.png', b, 2, 4); row = dict(file=f'm{i:04d}.png', box=b)
            report['rows'].append(row); i += 1
    where = bpy.data.materials.new('where'); where.use_nodes = True; n, l = where.node_tree.nodes, where.node_tree.links; n.clear(); out, glow, geo, turn, fit = (n.new('ShaderNode' + k) for k in ('OutputMaterial', 'Emission', 'NewGeometry', 'VectorRotate', 'VectorMath'))
    turn.rotation_type = 'Z_AXIS'; turn.inputs['Angle'].default_value = -G.turn; fit.operation = 'MULTIPLY_ADD'; fit.inputs[1].default_value = (1 / SPAN, 1 / SPAN, 1 / HIGH); fit.inputs[2].default_value = (.5, .5, .05); l.new(geo.outputs['Position'], turn.inputs['Vector']); l.new(turn.outputs[0], fit.inputs[0]); l.new(fit.outputs[0], glow.inputs[0]); l.new(glow.outputs[0], out.inputs[0])
    def places(name): # where each pixel lies: x, y and the height, as three colours of sixteen bits. The paths need it
        sc.view_layers[0].material_override = where; sc.render.image_settings.color_depth = '16'; G.shot(f'{G.OUT}/{name}.png', None, 1, 1); sc.render.image_settings.color_depth = '8'; sc.view_layers[0].material_override = None
    G.shot(f'{G.OUT}/finished.png', None, 2, 4); places('finished_places')
    for k, d in g.looks.items(): # another answer, or the day of a show
        if d.get('side', G.side) != G.side or k.startswith('crowd'): continue
        show(d['takes'], False); show(d['adds'], True); G.shot(f"{G.OUT}/k_{k.replace(' ', '-')}.png", None, 2, 4); show(d['takes'], True); show(d['adds'], False)
        report.setdefault('looks', []).append(k)
    if winter: show(away, False); show(['winter'], True); G.shot(f'{G.OUT}/wintermask.png', None, 2, 4); places('winter_places'); report['winter'] = True
    json.dump(report, open(f'{G.OUT}/log.json', 'w')); print('done snow', i)

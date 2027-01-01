# Blender draws each model from four sides. Use: Blender -b -P art/render.py -- OUT part/parts [name ...]
import bpy, sys, math, os, json, base64, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, models, figures, figure_colour
import detail_views, street_light, detail_light, works_views
from sizes import figure_box
from face_pixels import faces
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; part, parts = map(int, a[1].split('/')); only = set(a[2:]); os.makedirs(out, exist_ok=True)
# A proof only draws selected frames into a separate directory. Normal packs
# keep their own lighting, device, model list and all four sides.
proof = None
depth = None
depth_cpu = '--depth-cpu' in only
if depth_cpu or any(key.startswith('depth_') for key in only):
    import depth_trial as depth
    only.discard('--depth-cpu')
    if not only or os.path.realpath(out) == os.path.realpath(os.path.join(os.path.dirname(__file__), 'out')):
        raise ValueError('Name the trial jobs and render outside art/out')
# A CPU review draws the actual production model for just the requested views.
# Each key includes model, floor, variant and side, as in sprites.json.
views = set()
if '--view' in only:
    only.remove('--view')
    views = {tuple(key.rsplit('_', 3)) for key in only}
    if not views or any(len(key) != 4 or (key[0] not in detail_views.OWNER and key[0] not in works_views.PROJECTED) for key in views):
        raise ValueError('Name at least one full model view')
    only = {key[0][1:] if key[0] in works_views.PROJECTED else key[0] for key in views}
if '--detail' in only:
    import detail_trial as proof
    only.remove('--detail')
    if not only or os.path.realpath(out) == os.path.realpath(os.path.join(os.path.dirname(__file__), 'out')):
        raise ValueError('Use a separate proof folder and name the models')
PX = 80 / math.sqrt(2); BIG = 4
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'CYCLES'
c = sc.cycles
if proof or views or depth_cpu:
    c.device = 'CPU'
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 6
else:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    c.device = 'GPU'
c.use_denoising = False; c.max_bounces = 3; c.diffuse_bounces = 2; c.use_adaptive_sampling = False; c.pixel_filter_type = 'BOX'; c.filter_width = 1
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.use_persistent_data = True
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.62, .72, .95, 1); bg.inputs[1].default_value = .62
o = w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], o.inputs[0])
R2 = math.sqrt(.5); left = Vector((-R2, -R2, 0)); near = Vector((R2, -R2, 0)); el = math.radians(47); sun_to = (left * .72 + near * .69) * math.cos(el) + Vector((0, 0, math.sin(el)))
L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3.3; L.angle = .03; L.color = (1, .93, .8); lo = bpy.data.objects.new('sun', L); sc.collection.objects.link(lo); lo.rotation_euler = sun_to.to_track_quat('Z', 'Y').to_euler()
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.clip_end = 100; e = math.radians(30); back = near * math.cos(e) + Vector((0, 0, math.sin(e)))
me = bpy.data.meshes.new('floor'); me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); floor = bpy.data.objects.new('floor', me); sc.collection.objects.link(floor); floor.is_shadow_catcher = True
def shot(path, W, H, foot, big, spp):
    """W x H game pixels. The middle of the tile lands at W/2 across and `foot` pixels above the lower edge."""
    # Keep visibility with the render, as PNG metadata only. There is no
    # second sheet or extra data in the game.
    marks = faces(M, W, H, foot, r) if big > 1 else []
    sc.render.use_stamp_note = bool(marks)
    if marks:
        # Blender's note holds 511 bytes. A crew can share one image.
        data = json.dumps(marks, separators=(',', ':'))
        if len(data) > 505:
            data = base64.b64encode(zlib.compress(data.encode())).decode()
        assert len(data) <= 505, (path, 'face note too long')
        sc.render.stamp_note_text = 'faces:' + data
    sc.render.resolution_x = W * big; sc.render.resolution_y = H * big; sc.render.resolution_percentage = 100; cd.sensor_fit = 'HORIZONTAL'; cd.ortho_scale = W / PX
    up = Vector((0, 0, 1)) - back * back.z; up.normalize(); cam.location = back * 20 + up * ((H / 2 - foot) / PX); cam.rotation_euler = back.to_track_quat('Z', 'Y').to_euler(); c.samples = proof.samples(spp) if proof and big > 1 else spp; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
if proof: proof.light(bg, L)
if not depth and (not only or only - figures.FIGURES.keys() - models.ALL.keys()):
    figures.include_visitors()
jobs = []
for name, (fn, size, fl, var) in models.ALL.items():
    for f in fl:
        for v in range(var): jobs.append(('b', name, f, v, fn, size))
for name in figures.FIGURES: jobs.append(('p', name, 0, 0, None, 1))
if depth:
    jobs = list(depth.jobs(only))
    depth.light(bg, L)
elif only:
    unknown = only - {j[1] for j in jobs}
    if unknown: raise ValueError(f'Unknown art names: {sorted(unknown)}')
    jobs = [j for j in jobs if j[1] in only]
jobs = [j for i, j in enumerate(jobs) if i % parts == part]
for t, name, f, v, fn, size in jobs:
    sides = [0] if proof else models.sides(name)
    if views and t == 'b':
        sides = [r for r in sides if (name, str(f), str(v), str(r)) in views]
        if not sides: continue
    owner = detail_views.OWNER.get(name) if t == 'b' and not proof else None
    if depth:
        sides = [depth.BUILDINGS[name[6:]][3]] if t == 'b' else [0]
    elif not proof:
        contact = street_light.set_light(bg, L, name if t == 'b' else None, owner)
    if proof and t == 'b' and not proof.selected(name, f, v): continue
    def show(M):
        for ob in [x for x in sc.objects if x.type == 'MESH' and x is not floor] : bpy.data.meshes.remove(ob.data)
        if depth: depth.materials(M)
        elif proof: proof.finish(M, name)
        elif t == 'b':
            import surface_map
            surface_map.record_views(M, size, name, f, v, sides, out)
        return M.objects()
    if t == 'b':
        M = kit.Model(100 * v + f + 7)
        if depth:
            fn(M)
        elif proof:
            proof.prepare(M, name, v)
            fn(M, f, v)
        else:
            detail_views.build(M, name, fn, f, v)
            street_light.materials(M, contact)
        O = show(M); W, H, foot = size * 80 + 80, size * 40 + 190, size * 20 + 20
        if not proof and detail_views.body(name, f):
            detail_light.record_views(M, name, f, v, sides, out)
        if M.over: # only what came after M.cover() shows; the building before it cuts its shape out of the picture and of the shade
            hold = {ob for ob in O if ob.name.startswith('hold')}
            catch = {ob for ob in O if ob.name.startswith('catch')} # a wall that is not in the picture, but the shade falls on it as on the floor
            for ob in catch: ob.is_shadow_catcher = not ob.name.startswith('catchback')
            for r in sides:
                for ob in O: ob.rotation_euler = (0, 0, -math.pi / 2 * r); ob.visible_camera = ob.visible_diffuse = True; ob.visible_shadow = ob not in hold or M.over != 'lit'
                for ob in catch: ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = False
                n = f'{out}/{name}_{f}_{v}_{r}'; floor.hide_render = True; shot(n + '.png', W, H, foot, BIG, 20)
                if M.over == 'shade':
                    floor.hide_render = False
                    for ob in O: ob.visible_camera = ob in hold or ob in catch; ob.visible_shadow = ob.visible_diffuse = ob not in hold and ob not in catch
                    shot(n + '_o.png', W, H, foot, 1, 96)
            continue
        for r in sides:
            for ob in O: ob.rotation_euler = (0, 0, -math.pi / 2 * r)
            n = f'{out}/{name}_{f}_{v}_{r}'; floor.hide_render = True; [setattr(ob, 'visible_camera', not ob.name.startswith(('unseen', 'ghost'))) for ob in O]; shot(n + '.png', W, H, foot, BIG, 20)
            if name in models.NO_SHADE: continue
            floor.hide_render = False; [setattr(ob, 'visible_camera', False) for ob in O]; shot(n + '_s.png', W + 160, H, foot, 1, 96)
    else:
        W, H, foot = figure_box(name)
        frames = figures.FRAMES.get(name, 8)
        for p in ([0] if proof or depth else range(frames)):
            sides = [0] if proof or depth else [r for r in range(4) if not views or (f'P{name}', str(p), '0', str(r)) in views]
            if not sides: continue
            M = kit.Model(3)
            if depth: fn(M)
            else: figures.draw(M, name, p / frames)
            if not proof and name in works_views.FREIGHT:
                import works_freight
                works_freight.record(M, name, p, sides, out)
            if not proof and not depth:
                figure_colour.record(M, name, p, sides, out)
            O = show(M)
            for r in sides:
                for ob in O: ob.rotation_euler = (0, 0, -math.pi / 2 * r)
                n = f'{out}/P{name}_{p}_0_{r}'; floor.hide_render = True; [setattr(ob, 'visible_camera', True) for ob in O]; shot(n + '.png', W, H, foot, 6, 16)
                if name in figures.NO_SHADE: continue
                floor.hide_render = False; [setattr(ob, 'visible_camera', False) for ob in O]; shot(n + '_o.png', W, H, foot, 1, 64) # its own shade, which pack.py lays under it
print('done', len(jobs))

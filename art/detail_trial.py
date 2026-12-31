"""Small CPU proofs through render.py. See docs/research/35-detail-compared.md."""
import os

PASS = os.environ.get('DETAIL_PASS', 'model')
STAGES = ['base', 'contact', 'sky', 'surface', 'model', 'street']
stage = STAGES.index(PASS)


def selected(name, f, v):
    if name == 'home2':
        return f == 2 and (v == 0 or PASS == 'street')
    return (f, v) == (1, 0)


def prepare(model, name, variant):
    if PASS == 'street':
        import detail_street
        detail_street.prepare(model, name, variant)


def samples(normal):
    return int(os.environ.get('DETAIL_SAMPLES', normal))


def light(sky, sun):
    if PASS == 'street':
        sky.inputs[0].default_value = (.62, .7, .99, 1)
        sky.inputs[1].default_value = .66
        sun.energy = 3.55
    elif stage >= STAGES.index('sky'):
        sky.inputs[0].default_value = (.58, .60, 1, 1)
        sky.inputs[1].default_value = .54
        sun.energy = 3.85


def finish(model, name):
    if stage == 0:
        return
    import kit
    if PASS == 'street':
        import detail_street
        detail_street.add(model, name)
    elif stage >= STAGES.index('model'):
        import detail_parts
        detail_parts.add(model, name)
    # Smoke belongs to this chimney. Never stain a shared clay material.
    if name == 'kiln':
        for key in ('daub', 'brickD'):
            kit.S['fired_' + key] = kit.S[key]
            model.p['fired_' + key] = model.p.pop(key)
    for key in model.p:
        if key in kit._m or key in ('hold', 'unseen', 'ghost'):
            continue
        material = kit.mat(key)
        diffuse = next((n for n in material.node_tree.nodes if n.type == 'BSDF_DIFFUSE'), None)
        if diffuse:
            weather(material.node_tree, diffuse, key, kit.S[key][3])


def weather(tree, diffuse, key, kind, street=PASS == 'street'):
    """Object coordinates follow the model on all four sides. A blind corner
    sees less sky. Keep some blue in it, even on a warm material."""
    node, link = tree.nodes.new, tree.links.new
    colour = diffuse.inputs[0].links[0].from_socket

    def glaze(factor, lo, hi, start=0, end=1):
        nonlocal colour
        ramp = node('ShaderNodeValToRGB')
        for stop, rgb, t in zip(ramp.color_ramp.elements, (lo, hi), (start, end)):
            stop.position = t
            stop.color = (*rgb, 1)
        link(factor, ramp.inputs[0])
        layer = node('ShaderNodeMixRGB')
        layer.blend_type = 'MULTIPLY'
        layer.inputs[0].default_value = 1
        link(colour, layer.inputs[1])
        link(ramp.outputs[0], layer.inputs[2])
        colour = layer.outputs[0]

    ao = node('ShaderNodeAmbientOcclusion')
    ao.samples = 2
    if street:
        # Recesses keep their cool shade. An exposed surface sees the whole sky.
        ao.inputs['Distance'].default_value = .115
        glaze(ao.outputs['AO'], (.41, .43, .54), (1, 1, 1), 0, .76)
    else:
        ao.inputs['Distance'].default_value = .18
        glaze(ao.outputs['AO'], (.32, .33, .45), (1, 1, 1), 0, .96)

    xyz = node('ShaderNodeTexCoord').outputs['Object']

    def grain(scale):
        stretch = node('ShaderNodeVectorMath')
        stretch.operation = 'MULTIPLY'
        stretch.inputs[1].default_value = scale
        link(xyz, stretch.inputs[0])
        pattern = node('ShaderNodeTexNoise')
        pattern.inputs['Scale'].default_value = 1
        pattern.inputs['Detail'].default_value = 2
        link(stretch.outputs[0], pattern.inputs['Vector'])
        return pattern.outputs[0]

    if street:
        # The old plaster lost too much of its light at the foot of the wall.
        if kind in ('wall', 'brick', 'block') or key in ('red', 'band', 'gravel'):
            lift = {'brick': 1.18, 'fired_brickD': 1.33, 'rose': 1.16, 'cream': 1.17,
                    'homeLime': 1.22, 'fired_daub': 1.0}.get(key, 1.105)
            glaze(ao.outputs['AO'], (1, 1, 1), (lift, lift, lift), .34, .82)
        if kind in ('wall', 'brick', 'block'):
            # Interrupt the existing band of dirt only where water gathers at the foot.
            height = node('ShaderNodeSeparateXYZ')
            link(xyz, height.inputs[0])
            line = node('ShaderNodeMath')
            line.operation = 'MULTIPLY_ADD'
            link(grain((7, 7, 2)), line.inputs[0])
            line.inputs[1].default_value = .22
            link(height.outputs[2], line.inputs[2])
            glaze(line.outputs[0], (.68, .69, .5), (1, 1, 1), .11, .21)
            glaze(grain((18, 18, 2)), (.81, .78, .77), (1, 1, 1), .28, .45)
            if key.startswith('fired_'):
                glaze(height.outputs[2], (1, 1, 1), (.23, .23, .25), .60, .79)
        elif key.startswith(('wood', 'bark')):
            glaze(grain((29, 29, 3)), (.74, .69, .67), (1, 1, 1), .26, .47)
        elif key in ('gravel', 'earth', 'sand', 'pave'):
            glaze(grain((7, 7, 3)), (.86, .82, .76), (1, 1, 1), .26, .51)
    elif stage >= STAGES.index('surface'):
        wall = kind in ('wall', 'brick', 'block') or key in ('band', 'red')
        wood = key.startswith(('wood', 'bark'))
        if wall or wood:
            # Water follows plaster down the wall. Narrow splits run up the posts.
            glaze(grain((18, 18, 2) if wall else (29, 29, 3)),
                  (.57, .51, .49), (1, 1, 1), .32, .51)
        if wall or key in ('gravel', 'earth', 'sand', 'pave', 'under') or key.startswith('tile'):
            # Wider patches of old and fresh lime or clay, then inclusions in it.
            glaze(grain((3, 3, 3)), (.70, .62, .60), (1, 1, 1), .34, .55)
            glaze(grain((27, 27, 24)), (.62, .58, .54), (1, 1, 1), .36, .51)
        if wall:
            height = node('ShaderNodeSeparateXYZ')
            link(xyz, height.inputs[0])
            line = node('ShaderNodeMath')
            line.operation = 'MULTIPLY_ADD'
            link(grain((6, 6, 2)), line.inputs[0])
            line.inputs[1].default_value = .32
            link(height.outputs[2], line.inputs[2])
            glaze(line.outputs[0], (.40, .46, .28), (1, 1, 1), .17, .32)
            if key.startswith('fired_'):
                glaze(height.outputs[2], (1, 1, 1), (.21, .24, .29), .52, .79)
    link(colour, diffuse.inputs[0])

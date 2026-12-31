"""Named studies only. Ordinary renders and the game never see these jobs.

python3 art/depth_trial.py prints the Metal list. See depth_review.py for the boards.
"""
from functools import partial

# Label, current model (including storey and variant), size and camera.
BUILDINGS = {
    'comfortable': ('Comfortable home', 'home3_3_1', 2, 3),
    'handsome': ('Handsome house', 'home4_4_1', 2, 3),
    'decent': ('Decent home', 'home2s_2_2', 2, 0),
    'watch': ('Watch post', 'watchfine_1_0', 2, 0),
    'kiln': ('Pottery kiln', 'kiln_1_0', 2, 0),
    'goods': ('Goods stall', 'goods_1_0', 1, 0),
    'shrine': ('Shrine', 'shrinefine_1_0', 1, 0),
}
# Compare to the visible action in the current game, with the same equipment.
PEOPLE = {
    'farmer': ('Farmer with hoe', 'Pfieldhoe_3_0'),
    'seller': ('Pottery seller', 'Ppotwoman_2_0'),
    'watchman': ('Watchman', 'Pwatchman_1_0'),
    'matron': ('Matron', 'Pmatron_2_0'),
    'woodman': ('Woodman', 'Pwoodman_2_0'),
    'baker': ('Baker', 'Pbaker_2_0'),
}
HEIGHTS = (32, 38)
NAMES = ['depth_' + key for key in BUILDINGS] + [
    f'depth_{key}{px}' for key in PEOPLE for px in HEIGHTS]


def plot(model, draw, size):
    draw(model)
    for material, (points, _) in model.p.items():
        if any(max(abs(x), abs(y)) > size/2 + .0001 for x, y, _ in points):
            raise ValueError(f'{draw.__name__} has {material} outside its {size} tile plot')


def jobs(names):
    import depth_buildings
    import depth_people

    unknown = names.difference(NAMES)
    if unknown:
        raise ValueError(f'Unknown trial names: {sorted(unknown)}')
    for key, (_, _, size, _) in BUILDINGS.items():
        name = 'depth_' + key
        if name in names:
            draw = partial(plot, draw=getattr(depth_buildings, key), size=size)
            yield 'b', name, 1, 0, draw, size
    for key in PEOPLE:
        for px in HEIGHTS:
            name = f'depth_{key}{px}'
            if name in names:
                yield 'p', name, 0, 0, partial(depth_people.draw, key=key, px=px), 1


def light(sky, sun):
    # Keep the direction and the warm key. Reduce only the blue sky fill.
    sky.inputs[0].default_value = (.58, .61, 1, 1)
    sky.inputs[1].default_value = .445
    sun.energy = 3.35


def materials(model, *, contact=(.14, .12, .29, 1), distance=.145, falloff=.88):
    import kit
    for key in model.p:
        if key in kit._m or key in ('hold', 'ghost', 'unseen'):
            continue
        tree = kit.mat(key).node_tree
        diffuse = next((node for node in tree.nodes if node.type == 'BSDF_DIFFUSE'), None)
        if not diffuse:
            continue
        # A local sky test at the actual joint. It follows stairs, amphorae
        # and projecting eaves on every side, with no screen-space outline.
        ao = tree.nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 2
        ao.inputs['Distance'].default_value = distance
        shade = tree.nodes.new('ShaderNodeValToRGB')
        low, high = shade.color_ramp.elements
        low.color = contact
        high.position = falloff
        mix = tree.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        tree.links.new(ao.outputs['AO'], shade.inputs[0])
        tree.links.new(diffuse.inputs[0].links[0].from_socket, mix.inputs[1])
        tree.links.new(shade.outputs[0], mix.inputs[2])
        tree.links.new(mix.outputs[0], diffuse.inputs[0])


if __name__ == '__main__':
    print(*NAMES, sep='\n')

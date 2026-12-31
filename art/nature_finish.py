"""The nature jobs use the full town palette, including the lilacs and olive greens."""

from pathlib import Path

WILD = (
    'oak', 'pine', 'cypress', 'olive', 'fruit', 'stump', 'shoot', 'youngoak', 'youngpine',
    'grove', 'pinegrove', 'macchia', 'rock', 'deco', 'plant', 'reeds', 'garden', 'bench',
    'falling', 'fallingoak', 'woodcut', 'oldcut',
)
GARDENS = (
    'herbs', 'roses', 'bededge', 'bedcorner', 'bedcone', 'hedge', 'hedgepier', 'hedgearch',
    'clippedbird', 'topiary', 'fruitpot', 'flowerring', 'arbour', 'orchard', 'trough',
    'troughwater', 'lilies', 'urn', 'gwall', 'pwall', 'wallpost',
    'gbench', 'benchsit', 'planetree', 'kerbtree', 'treebase',
    'pergolapost', 'pergola', 'pergolacross',
)
FIELDS = (
    'plotwheat', 'plotbarley', 'plotmillet', 'plotbeans', 'plotvegetables',
    'shocks', 'farm', 'farm_dry', 'wheat', 'beans',
    'winerow', 'winehill', 'oiltree', 'oilsoil', 'oilpick', 'oilbench',
)
NAMES = WILD + GARDENS + FIELDS


# The olive is drawn again with a bench or a worker. Only the tree and
# the gathering cloth take the finish. Even brown shoes can use timber paint.
OLIVE_MATERIALS = {
    'silverbud', 'silverspray', 'silverback', 'oliveA', 'oliveB', 'oliveL',
    'oldbark', 'sunbark', 'cut', 'gatherLinen', 'gatherStripe',
}


def surface_tags(name, tags):
    if name in ('oiltree', 'oilbench', 'oilpick'):
        return [tag if tag in OLIVE_MATERIALS else '' for tag in tags]
    return tags


def surfaces(model, name, tags, visible, lit, points):
    """Map the shared finish to local wood and leaf positions, away from people."""
    import numpy as np
    from surface_grain import field

    if hasattr(model, 'tree_frame'):
        # The rotation carries local column vectors into the scene. Right
        # multiplication of row vectors carries them back to the upright tree.
        pivot, rotation = model.tree_frame
        points[:, :3] = (points[:, :3] - pivot) @ np.asarray(rotation)
        points[:, 3:] = points[:, 3:] @ np.asarray(rotation)
    result = field(surface_tags(name, tags), visible, lit, points[:, :3], points[:, 3:],
                   owner='nature')
    if name == 'oilpick':
        # The centre ray can hit a leaf where part of the pixel shows a
        # cheek or sleeve. Keep the entire mixed edge clear of the finish.
        person = np.array([tag in model.picker_paints for tag in tags])[visible]
        near = np.lib.stride_tricks.sliding_window_view(np.pad(person, 1), (3, 3))
        result['kind'][near.any(axis=(-1, -2))] = 0
    return result


# OKLab lightness before palette selection. Both wind frames share the same
# light. As a tree falls, each direction exposes a different part of its crown.
# Tuples give the four sides in camera order.
LIGHT = {
    'youngpine': .007, 'pine_1_0': -.010, 'pine_1_1': -.002, 'pinegrove': -.005, 'pinegrove_1_0': -.013,
    'oak_1_1': -.004, 'oak_3_0': .019, 'oak_3_1': .008,
    'grove': .008, 'grove_3_0': .010, 'planetree': .008,
    'kerbtree_2_0': -.003, 'kerbtree_3_1': -.008, 'kerbtree_4_1': .012,
    'fruit_1_0': .020, 'fruit_2_0': -.005, 'fruit_3_0': -.008, 'fruit_4_0': .012,
    'plant_1_1': .005, 'plant_1_2': -.004, 'plant_1_3': .005, 'plant_1_5': .006,
    'plant_1_6': .008, 'plant_1_7': .005, 'plant_1_9': -.008, 'deco_1_2': .010, 'deco_1_4': .010,
    'reeds_1_1': .011, 'reeds_1_2': -.002,
    'oldcut_1_0': -.014, 'oldcut_2': -.007, 'oldcut_3_0': -.014, 'rock': .009,
    'falling': .004, 'falling_4': .006, 'falling_5': (.002, .008, .002, .002), 'falling_8': 0,
    'fallingoak_2_0': (0, -.005, 0, .012),
    'fallingoak_2_1': (0, -.004, .006, 0),
    'fallingoak_2_2': (0, 0, 0, .009),
    'fallingoak_3_0': (-.008, 0, 0, 0),
    'fallingoak_3_1': (-.010, 0, .004, -.006),
    'fallingoak_3_2': (.008, 0, 0, .014),
    'fallingoak_4_0': (-.008, -.019, 0, 0),
    'fallingoak_4_1': (0, 0, -.002, -.006),
    'fallingoak_4_2': (.010, -.033, .028, .002),
    'fallingoak_6_0': (-.011, -.001, 0, 0),
    'fallingoak_6_1': (-.008, .019, 0, 0),
    'fallingoak_6_2': (.010, -.008, .024, -.005),
    # Chipped stone, the cloth and moss at the foot of a wall change
    # the balance of these small pictures.
    'gwall': (.013, 0), 'arbour_2': -.010, 'arbour_3': -.011, 'gbench': .012,
    'bedcorner': (-.002, -.002, -.002, -.006), 'bededge': -.003,
    'hedge': -.009, 'hedge_1': -.003, 'hedge_2': -.004, 'hedge_3_0': -.004, 'hedge_6_0': -.014,
    'flowerring': .012, 'pergolapost': .024, 'urn_2': .010, 'herbs_4': .012,
    'treebase_1_0': .012, 'treebase_2_0': .012, 'treebase_1_2': .012, 'treebase_2_2': .010,
    'trough_1': -.004, 'trough_2': .003,
    'winerow_1': -.015, 'winerow_4_0': (-.015, -.018, -.012, -.019),
    'winerow_4_1': (-.020, -.020, -.012, -.013),
    'winerow_7_0': (-.018, -.018, -.012, -.018),
    'winerow_7_1': -.016,
    'plotwheat_2': .008, 'plotwheat_6': .010, 'plotbarley_4': .006,
    'plotvegetables_2': .008, 'plotvegetables_3': .010, 'plotvegetables_4': .014,
    'plotvegetables_5': .014, 'plotvegetables_6': .011, 'plotvegetables_7_1': -.011,
    'plotmillet_3': .010, 'plotmillet_4': .012, 'plotmillet_5': .024, 'plotmillet_6': .008,
    'plotbeans_7_1': -.009, 'shocks': .010,
}

# On these views a single exposure washes out the thin twigs or buries
# the fork in shade. Grade the dense crown and its outer two pixels apart.
# Each entry gives the centre lift, edge lift and fraction of contrast kept.
CROWN = {
    'cypress_1_0_0': (-.033, -.023, .84),
    'cypress_1_1_0': (-.044, -.056, .75),
    'fruit_1_1_0': (-.032, .008, 1.2),
    'fruit_2_1_0': (.016, -.016, .85),
    'fruit_3_1_0': (.003, .005, .89),
    'fruit_4_1_0': (.1, .008, .7),
    'hedge_6_1_0': (-.029, .009, .89),
    'kerbtree_2_1_0': (.004, -.04, 1),
    'kerbtree_4_0_0': (.012, .032, .8),
    'macchia_1_0_0': (-.006, -.004, .9),
    'macchia_1_1_0': (-.044, .08, 1),
    'oak_1_0_0': (.02, -.046, .94),
    'oak_2_0_0': (.008, -.006, 1),
    'olive_1_0_0': (.001, .002, .9),
    'planetree_2_0_0': (.022, -.056, .85),
    'planetree_3_0_0': (.02, -.032, .9),
    'reeds_1_0_0': (0, 0, 1.06),
    'shocks_1_0_1': (.068, -.02, 1),
    'youngoak_1_0_0': (.074, -.089, 1.16),
    'youngoak_2_0_0': (-.044, -.104, 1.15),
    'youngoak_3_0_0': (.013, .023, .96),
    # The fork turns from full sun into its own shadow as the tree falls.
    'fallingoak_2_0_0': (.024, -.052, 1),
    'fallingoak_2_0_2': (-.004, 0, .9),
    'fallingoak_2_1_0': (-.04, .004, 1),
    'fallingoak_2_1_3': (-.096, .028, 1),
    'fallingoak_2_2_0': (.02, -.016, 1),
    'fallingoak_2_2_1': (0, -.024, 1),
    'fallingoak_2_2_2': (-.012, .032, .9),
    'fallingoak_3_0_1': (-.004, -.052, 1),
    'fallingoak_3_0_2': (0, .008, .85),
    'fallingoak_3_0_3': (.01, -.002, .8),
    'fallingoak_3_2_1': (-.008, -.072, 1),
    'fallingoak_3_2_2': (.016, .02, .8),
    'fallingoak_4_0_2': (.048, -.04, .9),
    'fallingoak_4_0_3': (.002, -.06, .8),
    'fallingoak_4_1_0': (-.036, -.012, 1),
    'fallingoak_4_1_1': (.004, .008, .8),
    'fallingoak_6_0_2': (.068, -.08, .8),
    'fallingoak_6_0_3': (-.028, -.034, .8),
}


def finish(path, name):
    import numpy as np
    from detail_finish import closest, PALETTE
    from reduce import lab, sprite

    # Hairline stalks stand against open sky. The edge boost used on a
    # plaster wall leaves white fringes on them and breaks the rows apart.
    key = Path(path).stem
    _, stage, variant, side = key.rsplit('_', 3)
    strength = .26 if name.startswith('plot') or name == 'reeds' else .55
    # White petals and seed heads already stand well clear of the leaves.
    if name == 'herbs' or (name == 'fruit' and stage == '1'):
        strength = .30

    # The same reeds bend in both frames. Keep one grade for each stand.
    if name == 'reeds':
        stage = '1'
        key = f'{name}_{stage}_{variant}_{side}'
    season = f'{name}_{stage}'
    form = f'{season}_{variant}'
    lift = LIGHT.get(form, LIGHT.get(season, LIGHT.get(name, 0)))
    if isinstance(lift, tuple):
        lift = lift[int(side)]

    if key in CROWN:
        centre, edge, contrast = CROWN[key]
        image = sprite(path, sharpen=strength, finish_colour=np.rint)
        on = image[..., 3] == 255
        windows = np.lib.stride_tricks.sliding_window_view(np.pad(on, 2), (5, 5))
        inside = windows.all(axis=(-1, -2))[on]
        points = lab(image[on, :3])
        points[:, 0] = .5 + (points[:, 0] - .5) * contrast + np.where(inside, centre, edge)
        image[on, :3] = PALETTE[closest(points, 1.15), :3]
        return image

    def colour(rgb):
        points = lab(rgb)
        if form == 'grove_3_1':
            # Winter exposes the green undergrowth between the trunks.
            points[:, 0] += (rgb[:, 1] > rgb[:, 0]) * .026
        else:
            points[:, 0] += lift
        return PALETTE[closest(points, 1.15), :3]

    return sprite(path, sharpen=strength, finish_colour=colour)


if __name__ == '__main__':
    print(*NAMES, sep='\n')

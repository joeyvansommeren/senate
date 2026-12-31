"""Run with python3 art/check_surfaces.py. No renders or packed sheets needed."""
import unittest
from unittest.mock import patch
from types import SimpleNamespace

import numpy as np

from reduce import COLOURS, finish_surfaces
from surface_grain import FINISHES, MATERIAL, field, marks, paving
from surface_map import record_views, selected
from nature_finish import surface_tags, surfaces


class SurfaceTests(unittest.TestCase):
    def setUp(self):
        self.palette = np.array(COLOURS, np.uint8)
        self.tile = np.tile(self.palette[13], (40, 80, 1))
        y, x = np.indices(self.tile.shape[:2])
        self.tile[abs(x-39.5)+2*abs(y-19.5) > 40] = 0

    def test_one_finish_per_material(self):
        # A later row must never silently change another owner's finish.
        keys = [key for _, _, names in FINISHES for key in names.split()]
        self.assertCountEqual(keys, MATERIAL.keys())

    def test_fired_roofs(self):
        import tile_finish as tiles
        for ramp in tiles.RAMPS.values():
            colours = self.palette[list(ramp)]
            self.assertTrue((colours[:, 3] == 255).all())
            self.assertTrue((np.diff(colours[:, :3].mean(1)) > 0).all())
        self.assertIsNone(tiles.roof('domus', ['', 'tileCourtRoll', 'tileC'], None))
        tags = ['', 'tileSunpaleRoll', 'tileSunpalePan', 'tileMossRoll', 'potT', 'skin', 'wood', 'tileA', 'tileHoney']
        materials = np.arange(len(tags), dtype=np.uint8)[None, :]
        fired = tiles.roof('family', tags, materials)
        self.assertEqual(fired.tolist(), [[0, *(tiles.FAMILY[k] for k in ('Sunpale', 'Sunpale', 'Moss')), 0, 0, 0, 0, 0]])
        self.assertTrue(selected('family_4_0_3'))
        self.assertFalse(selected('family_1_0_3'))

    def test_the_roof_table(self):
        import roof_steps as steps
        for place, found in steps.ROOFS.items():
            for family in found if isinstance(found, tuple) else (found,):
                self.assertIn(family, steps.FAMILIES, place)
        for look in steps.FAMILIES.values():
            others = [look[k] for k in ('rim', 'crest') if k in look] + [*look.get('mend', ()), *look.get('band', ())[1:]]
            self.assertLessEqual(set(others), steps.FAMILIES.keys())
        self.assertEqual(steps.owner('tileHoneyRoll'), 'Honey')
        self.assertIsNone(steps.owner('tileCourtRoll'))

    def test_only_buried_trim_takes_the_roof_colour(self):
        import tile_finish as tiles
        materials = np.ones((5, 5), np.uint8)
        materials[2, 2] = materials[0, 0] = 2
        clay = tiles.roof('granary', ['', 'tileGranaryRoll', 'trim'], materials)
        self.assertEqual(clay[2, 2], tiles.FAMILY['Granary'])
        self.assertEqual(clay[0, 0], 0)

    def test_roof_ribs_keep_diagonals_but_no_single_highlights(self):
        import tile_finish as tiles
        image = np.tile(self.palette[26], (9, 9, 1))
        clay = np.full((9, 9), tiles.FAMILY['Rose'], np.uint8)
        image[2, 2] = image[4, 4] = image[5, 5] = self.palette[247]
        image[6, 2] = 0
        clay[1, 7] = 0
        tiles.paint(image, clay, self.palette)
        self.assertTrue(np.array_equal(image[2, 2], image[2, 1]))
        self.assertTrue(np.array_equal(image[4, 4], image[5, 5]))
        self.assertGreater(image[4, 4, :3].mean(), image[2, 2, :3].mean())
        self.assertTrue(np.array_equal(image[1, 7], self.palette[26]))
        self.assertFalse(image[6, 2].any())

    def test_paving(self):
        original = self.tile.copy()
        finish = paving(self.tile)
        after = finish_surfaces(self.tile, finish)
        self.assertTrue(np.array_equal(self.tile, original))
        self.assertTrue(np.array_equal(after, finish_surfaces(self.tile, finish)))
        self.assertTrue(np.array_equal(after[..., 3], original[..., 3]))
        self.assertTrue(np.array_equal(after[original[..., 3] == 0], np.zeros((1600, 4))))
        self.assertTrue(set(map(tuple, after.reshape(-1, 4))) <= set(map(tuple, self.palette)))
        self.assertGreater(len(np.unique(after.reshape(-1, 4), axis=0)), 4)

    def test_no_checkerboard_or_lone_marks(self):
        image = np.tile(self.palette[13], (40, 80, 1))
        finish = paving(image)
        y, x = np.indices(image.shape[:2])
        finish['relief'][:] = np.where((y+x)%2, -20, 20)
        self.assertTrue(np.array_equal(finish_surfaces(image, finish), image))

        # One dark model pixel survives. A lone mark beside a protected
        # pixel and two halves on different materials have no support.
        finish['relief'][:] = 0
        image[4, 4] = self.palette[1]
        finish['kind'][4, 4] = 0
        finish['relief'][4, 4:6] = 20
        finish['relief'][8, 8:10] = 20
        finish['material'][8, 8] = 2
        finish['relief'][12, 12:14] = -20
        finish['sun'][12, 12] = False
        self.assertTrue(np.array_equal(finish_surfaces(image, finish), image))

    def test_connected_marks_after_palette_rounding(self):
        from reduce import lab
        from surface_grain import ramps
        _, _, _, _, close = ramps(tuple(map(tuple, COLOURS)), lab)
        ids = {tuple(c): i for i, c in enumerate(self.palette)}
        finish = paving(self.tile)
        for tag in ('pave', 'marble', 'stucco', 'wood', 'awn', 'stone'):
            finish['kind'][finish['material'] != 0] = MATERIAL[tag]
            after = finish_surfaces(self.tile, finish)
            difference = after[..., :3].mean(2)-self.tile[..., :3].mean(2)
            waiting = set(zip(*np.nonzero(difference)))
            self.assertTrue(waiting, tag)
            while waiting:
                run = [waiting.pop()]
                for y, x in run:
                    tone = ids[tuple(after[y, x])]
                    supported = False
                    for p in ((y-1, x), (y+1, x), (y, x-1), (y, x+1)):
                        if p not in waiting and p not in run:
                            continue
                        if difference[p]*difference[y, x] <= 0:
                            continue
                        supported |= close[tone][ids[tuple(after[p])]]
                        if p in waiting:
                            waiting.remove(p)
                            run.append(p)
                    self.assertTrue(supported, (tag, x, y))
                self.assertIn(len(run), range(2, 6), tag)

    def test_wear_at_a_wall_edge(self):
        from surface_grain import tooling
        image = np.tile(self.palette[13], (9, 15, 1))
        material = np.ones((9, 15), np.uint8)
        material[:, :3] = 2
        on = material > 0
        relief = np.full_like(material, 12, dtype=np.int8)
        def cut(tag):
            kind = np.full_like(material, MATERIAL[tag])
            return tooling(image, on, kind, material, relief, 1).reshape(on.shape)
        for tag in ('pave', 'marble', 'stucco', 'awn'):
            delta = cut(tag)
            self.assertGreater(delta[4, 3], delta[4, 9], tag)
        for tag in ('stone', 'wood', 'tileA', 'nature:bark', 'nature:leafA'):
            delta = cut(tag)
            self.assertEqual(delta[4, 3], delta[4, 9], tag)

    def test_kerb_and_slab_chips_follow_their_neighbours(self):
        from pathlib import Path
        import subprocess
        import sys
        from tempfile import TemporaryDirectory
        from PIL import Image
        from reduce import RAMPS

        stone = np.array([list(bytes.fromhex(c)) for c in RAMPS['stone'].split()])
        with TemporaryDirectory() as folder:
            subprocess.run([sys.executable, Path(__file__).with_name('ground.py'), folder],
                           check=True, stdout=subprocess.DEVNULL)
            pieces = ('kerb', 'corner', 'gravelkerb', 'gravelcorner', 'threshold', 'fordbank')
            for name in pieces:
                files = list(Path(folder).glob(name+'_*.png'))
                self.assertTrue(files)
                for path in files:
                    with Image.open(path) as piece:
                        image = np.asarray(piece)
                    on = image[..., 3] == 255
                    tone = abs(image[..., None, :3]-stone).sum(3).argmin(2)
                    patch = np.pad(np.where(on, tone, -10), 1, constant_values=-10)
                    around = np.lib.stride_tricks.sliding_window_view(patch, (3, 3))
                    near = (abs(around-tone[..., None, None]) <= 2).sum((2, 3))
                    # An entire flint can be clipped to one pixel at the
                    # end of a kerb. It keeps the plain face of the stone.
                    lone = on & (near == 1)
                    if lone.any():
                        self.assertTrue(name.startswith('gravel'), path.name)
                        self.assertTrue((tone[lone] == 5).all(), path.name)
                        self.assertTrue(((around[lone] >= 0).sum((1, 2)) == 1).all(), path.name)

    def test_material_in_sun_and_shade(self):
        # Even two stones in the same family have separate light limits.
        y, x = np.indices((40, 80))
        visible = 1 + x//20
        lit = y%2
        image = self.palette[np.asarray([0, 15, 32, 7, 126])[visible]]
        xyz = np.column_stack((x.ravel()/40, y.ravel()/40, np.zeros(x.size)))
        finish = field(['', 'stone', 'travB', 'wood', 'tileA'], visible, lit, xyz,
                       np.broadcast_to([0, 0, 1], xyz.shape))
        for strength in (1, 4):
            after = finish_surfaces(image, finish, strength)
            for i in range(1, 5):
                for light in (0, 1):
                    mask = (visible == i) & (lit == light)
                    ratio = after[mask, :3].mean()/image[mask, :3].mean()
                    self.assertLessEqual(abs(ratio-1), .03)

    def test_projection_order(self):
        rng = np.random.default_rng(42)
        kinds = np.array(list(MATERIAL.values()))
        xyz = rng.random((len(kinds), 3))
        normal = rng.random(xyz.shape)
        order = rng.permutation(len(kinds))
        # Face order, frame order and a reversal of the surface normal
        # do not change a mark at a given point on the model.
        a = marks(kinds, xyz, normal)
        b = marks(kinds[order], xyz[order], -normal[order])
        self.assertTrue(np.array_equal(a[order], b))

    def test_protected(self):
        for key in ('Pfarmer_0_0', 'Poxcart_0_0', 'bathers_1_1_0', 'fold_sheep_1_0_0',
                    'bakery_work_1_1_0', 'domus_open_1_0_0', 'largeBaths_1_0_0_s',
                    'thmoss_2_0_0', 'templebay_4_0_0', 'hallsign_2_0_0', 'home2_cloth_1_0_0',
                    'benchsit_1_0_0', 'troughwater_1_0_0', 'farm_dry_1_0_0', 'godfigure_1_0_0_s'):
            self.assertFalse(selected(key))
        self.assertTrue(selected('temple_5_0_3'))
        tags = ['', 'hold', 'ghost', 'skin', 'skinL', 'nose_skin', 'publicWing', 'publicDove', 'pigeonNeck', 'carving', 'votiveStone', 'votiveRed', 'marble']
        visible = np.tile(np.arange(len(tags)), (24, 1))
        image = np.tile(self.palette[14], (*visible.shape, 1))
        xyz = np.indices(visible.shape).reshape(2, -1).T[visible.ravel() > 0]/40
        xyz = np.column_stack((xyz, np.zeros(len(xyz))))
        finish = field(tags, visible, visible, xyz, np.broadcast_to([0, 0, 1], xyz.shape))
        after = finish_surfaces(image, finish)
        self.assertTrue(np.array_equal(image[:, :-1], after[:, :-1]))
        self.assertIs(finish_surfaces(image, None), image)
        self.assertIs(finish_surfaces(image, finish, 0), image)

    def test_only_stone_below_the_statues_accepts_a_finish(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from types import SimpleNamespace
        from surface_map import record

        def project(model, size, name, side, trace, *, visible):
            normal = (0, 0, 1)
            for x, tag in enumerate(model.p):
                visible[0, x] = trace(tag, (0, 0, .1), normal, name)
            return visible, None

        # The robe uses the same pigment as the theatre plinth cap.
        # Neither the robe, sandals nor the carved face can take tool marks.
        for name, pigments in (('godfigure', ('travA', 'marbL', 'marbA', 'woodD')),
                               ('thstatue', ('seatU', 'seatS', 'statue', 'woodD'))):
            self.assertTrue(selected(name+'_1_0_0'))
            model = SimpleNamespace(p=dict.fromkeys(pigments))
            with TemporaryDirectory() as folder:
                path = Path(folder) / (name+'_1_0_0.npz')
                with patch.dict('sys.modules', detail_light=SimpleNamespace(sunlight=project)):
                    record(model, 1, name, 0, path)
                with np.load(path.parent/'surface'/path.name) as field:
                    self.assertNotEqual(field['kind'][0, 0], 0)
                    self.assertFalse(field['kind'][0, 1:].any())

    def test_all_owners_use_the_same_projection(self):
        for key in ('home2_2_0_0', 'food_1_0_0', 'oak_1_0_0', 'rock_1_0_0',
                    'largeBaths_1_0_0', 'domus_1_0_0', 'temple_5_0_3', 'thseats_2_0_1',
                    'temple_4_0_0', 'templew_5_0_0', 'thsite_3_0_0', 'site3_2_0_1', 'hallwing_1_1_0', 'bakery_1_0_2', 'pine_1_0_0', 'well_1_0_0'):
            self.assertTrue(selected(key), key)

    def test_garden_leaves_and_protected_horns(self):
        # The same brown pigment is also used for horns in a home yard.
        tags = ['', 'bark', 'leafA']
        visible = 1 + np.indices((24, 24))[1]//12
        xyz = np.indices(visible.shape).reshape(2, -1).T/40
        xyz = np.column_stack((xyz, np.zeros(len(xyz))))
        args = tags, visible, visible, xyz, np.broadcast_to([0, 0, 1], xyz.shape)
        garden = field(*args, owner='home')['kind']
        self.assertFalse(garden[:, :12].any())
        self.assertTrue(garden[:, 12:].all())
        self.assertFalse(field(*args)['kind'].any())
        tree = field(*args, owner='nature')
        image = np.tile(self.palette[13], (*visible.shape, 1))
        after = finish_surfaces(image, tree)
        for material in (1, 2):
            self.assertTrue(np.any(after[visible == material] != image[visible == material]))

    def test_cargo_has_its_own_surface_without_enabling_the_driver(self):
        for key in ('Pcarrier_grain_7_0_2', 'Pboat_net_0_0_3', 'hewlift_4_0_1', 'store_wool_2_1_0'):
            self.assertTrue(selected(key), key)
        for key in ('PdriverA_7_0_2', 'PdonkeyB_6_0_1', 'Pcart_grain_1_0_0_o', 'mint_work_3_0_1'):
            self.assertFalse(selected(key), key)

    def test_only_the_olive_and_gathering_cloth_take_the_finish(self):
        tags = ['', 'skinD', 'hair', 'nose_skin', 'wool', 'woodD', 'oldbark', 'gatherStripe']
        for name in ('oilpick', 'oiltree', 'oilbench'):
            self.assertTrue(selected(f'{name}_1_0_0'))
            self.assertEqual(surface_tags(name, tags), [''] * 6 + tags[-2:])

        picker = SimpleNamespace(picker_paints={'skinD', 'hair', 'nose_skin', 'wool', 'woodD'})
        visible = np.full((7, 7), tags.index('gatherStripe'), np.uint8)
        visible[3, 3] = tags.index('nose_skin')
        finish = surfaces(picker, 'oilpick', tags, visible, visible, np.ones((49, 6)))
        # A cheek can share one pixel with the gathering cloth or a leaf.
        self.assertFalse(finish['kind'][2:5, 2:5].any())
        self.assertEqual(np.count_nonzero(finish['kind']), 40)

    def test_grooves_turn_with_the_tree(self):
        tags = ['', 'bark', 'leafB']
        visible = 1 + np.indices((8, 8))[1]//4
        points = np.random.default_rng(42).random((64, 6))
        pivot = np.array([.19, 0, .16])
        rotation = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])
        fallen = np.column_stack((points[:, :3] @ rotation.T + pivot, points[:, 3:] @ rotation.T))
        a = surfaces(object(), 'oak', tags, visible, visible, points)
        for name in ('falling', 'fallingoak'):
            self.assertTrue(selected(f'{name}_2_0_0'))
            tree = SimpleNamespace(tree_frame=(pivot, rotation))
            b = surfaces(tree, name, tags, visible, visible, fallen.copy())
            self.assertTrue(a['relief'].any())
            self.assertTrue(np.array_equal(a['relief'], b['relief']))

    def test_only_requested_sides_of_finished_bodies(self):
        model = object()
        with patch('surface_map.record') as project:
            for name, stage in [('bakery_work', 1), ('watch_burns', 1), ('bathers', 1), ('temple', 0), ('templebay', 5)]:
                record_views(model, 4, name, stage, 0, (0, 1, 2, 3), 'raw')
            project.assert_not_called()
            record_views(model, 4, 'temple', 5, 0, (3, 1), 'raw')
            self.assertEqual([(call.args[3], call.args[4].name) for call in project.call_args_list],
                             [(3, 'temple_5_0_3.npz'), (1, 'temple_5_0_1.npz')])

    def test_only_indexed_colours(self):
        self.tile[20, 40] = [255, 255, 255, 255]
        with self.assertRaises(ValueError):
            finish_surfaces(self.tile, paving(self.tile))


if __name__ == '__main__':
    unittest.main()

"""Run with python3 art/check_public_finish.py. No Blender or packed sheets needed."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

from public_finish import PALETTE, REFERENCES, colour, picture_target, steady_fountains


class PublicFinishTests(unittest.TestCase):
    def test_picture_reference_ignores_transparency_and_approved_models(self):
        image = np.zeros((3, 5, 4), np.uint8)
        image[1, 0] = [150, 140, 130, 255]
        image[2, 1] = [30, 30, 30, 92]
        self.assertEqual(picture_target('site3_2_0_0', image), {'picture': 140})
        for name in ('domus_1_0_0', 'largeBaths_1_0_0', 'temple_5_0_0', 'thstage_2_0_0',
                     'thseats_2_0_0', 'aqwater_1_0_0', 'thmoss_1_0_0', 'bathers_1_1_0'):
            self.assertEqual(picture_target(name, image), {}, name)
        for key in ('site3_2_0_0', 'godfigure_1_0_0', 'thstatue_1_1_3'):
            self.assertIn('picture', REFERENCES[key])
        for key in ('watchfine_top_1_0_0', 'watch_1_0_0', 'hallround_2_0_0', 'hallcourt_4_0_0'):
            self.assertEqual(list(REFERENCES[key]), ['picture'])
        for key in ('hallwing_1_0_0', 'hallround_1_0_0', 'hallcourt_3_0_0', 'watch_burns_1_0_0'):
            self.assertNotIn(key, REFERENCES)

    def test_reflected_light_stays_on_shaded_materials(self):
        # The five rows are a wall, two kinds of sunlight, an unmarked
        # material and a dark recess. Only the wall should receive more light.
        image = np.tile(PALETTE[12:16], (5, 3, 1))
        image[-1] = PALETTE[1]
        lit = np.zeros(image.shape[:2], np.uint8)
        lit[1] = 1
        sun = np.zeros_like(lit, bool)
        sun[2] = True
        kind = np.ones_like(lit)
        kind[3] = 0
        with TemporaryDirectory() as folder:
            p = Path(folder) / 'site1_1_0_0.png'
            (p.parent/'surface').mkdir()
            np.savez(p.with_suffix('.npz'), lit=lit)
            np.savez(p.parent/'surface'/p.with_suffix('.npz').name, kind=kind, sun=sun)
            with patch.dict(REFERENCES, {p.stem: {'picture': image[..., :3].mean()+4}}):
                result = colour(image.copy(), p)
            self.assertTrue(np.array_equal(result[1:], image[1:]))
            self.assertGreater(result[0, :, :3].mean(), image[0, :, :3].mean())

    def test_unoccupied_fittings_keep_the_sunlit_wood_and_background(self):
        image = np.tile(PALETTE[12:16], (4, 3, 1))
        image[-1] = PALETTE[1]
        lit = np.zeros(image.shape[:2], np.uint8)
        lit[0] = 4
        material = np.ones_like(lit)
        material[2] = 0
        with TemporaryDirectory() as folder:
            p = Path(folder) / 'aqpeg_1_0_0.png'
            (p.parent/'surface').mkdir()
            np.savez(p.with_suffix('.npz'), lit=lit)
            np.savez(p.parent/'surface'/p.with_suffix('.npz').name,
                     kind=material, material=material, sun=np.ones_like(lit, bool))
            with patch.dict(REFERENCES, {p.stem: {'picture': image[..., :3].mean()-3}}):
                result = colour(image.copy(), p)
            self.assertTrue(np.array_equal(result[[0, 2, 3]], image[[0, 2, 3]]))
            self.assertLess(result[1, :, :3].mean(), image[1, :, :3].mean())

    def test_ripples_move_only_in_the_pool(self):
        with TemporaryDirectory() as folder:
            raw = Path(folder)
            out = raw/'s'
            out.mkdir()
            image = np.tile(PALETTE[15], (10, 10, 1))
            for f in (1, 2):
                key = f'fountainfine_{f}_0_2'
                visible = np.zeros((10, 10), np.uint8)
                visible[3+f, 4] = 5
                np.savez(raw/(key+'.npz'), visible=visible)
                if f == 2:
                    image[4:6, 4] = PALETTE[30]
                    image[0, 0] = PALETTE[17]
                Image.fromarray(image).save(out/(key+'.png'))
            path = raw/'fountainfine_2_0_2.png'
            steady_fountains([path], out)
            with Image.open(out/path.name) as im:
                after = np.array(im)
            self.assertTrue(np.array_equal(after[0, 0], PALETTE[15]))
            self.assertTrue(np.array_equal(after[4:6, 4], image[4:6, 4]))
            self.assertTrue(np.array_equal(after[:, :, 3], image[:, :, 3]))


if __name__ == '__main__':
    unittest.main()

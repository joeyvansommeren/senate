"""Sunlit walls, roofs and ground in the works class, with the home camera."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import detail_light
from works_views import BODIES, CABIN_SHIFT

GROUND = {'gravel', 'earth', 'pave', 'mud', 'sand', 'dust', 'yardE', 'worksDust', 'siteE', 'travA', 'travB', 'ashDust'}
WALL = {'lime', 'cream', 'cream2', 'daub', 'mud', 'ochre', 'red', 'brick', 'brickD',
        'stone2', 'band', 'rawbrick', 'rubble', 'tufa', 'hallR', 'fired_brickD', 'stuccoW', 'stuccoR', 'hallW', 'travA', 'travB', 'mend', 'newLime'}
ROOF = {'under', 'mortarL', 'reed', 'reedD', 'shingle', 'shingleD', 'thatch', 'thatchD',
        'larch', 'larchD', 'larchL'}


def surface(key, point, normal, name):
    roof = key in ROOF or key.startswith('tile')
    if key in ('thatch', 'thatchD', 'straw'):
        roof = name == 'winepress' and point.z > 1.3
    if roof and name != 'kiln' and point.z > .2 and abs(normal.z) > .3:
        return 2
    if key in GROUND and point.z < (.16 if name == 'quay' else .085):
        return 3
    if name == 'kiln' and key in ('daub', 'fired_daub') and point.z > .24:
        return 1
    if abs(normal.z) >= .3:
        return 0
    # The same stone is a pebble on the shore or the side of a quay.
    # Only the shed and the plinth count as walls at the waterside.
    if name == 'goldyard':
        # The open shed has two boarded gables. Its supports, rake,
        # sieve and drying rail share the same wood.
        return int(key == 'wood' and point.z >= .44 and abs(normal.x) > .99)
    if name == 'landing':
        return int(key in ('wood', 'woodD') and -.85 <= point.x <= -.29 and .55 <= point.y <= .91)
    if name == 'quay':
        return int(key == 'stone2' and point.z < .13)
    if name == 'forester':
        return int(key in ('wood', 'bark', 'woodD') and -.78 <= point.x <= .28 and .06 <= point.y - CABIN_SHIFT <= .86)
    if name == 'goods':
        # The white pot on the sign and the red slip on the jars use
        # building pigments. Only the blue plinth belongs to the wall.
        if key in ('cream2', 'brickD'):
            return 0
        if key == 'blue' and point.z <= .121:
            return 1
    if key == 'stone' and name in ('winepress','oilpress','granary','store'):
        return 1
    return int(key in WALL and point.z > .04)


def measure(folder, original=False):
    detail_light.measure(folder, BODIES, original)


if __name__ == '__main__':
    measure(Path(sys.argv[sys.argv.index('--')+1]), '--original' in sys.argv)

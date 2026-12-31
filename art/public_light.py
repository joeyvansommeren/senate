"""Use the same sun and pixel centres for the original and the revised public stonework."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import public_views
import detail_light


def surface(key, hit, normal, name):
    # A lip added to the roof, or a full pail by a well, is lit separately
    # from the doors, beams and the water down the shaft.
    if key.startswith(('woodGutter', 'woodPail')) or key == 'pailWater':
        return 0
    if key.startswith('paving'):
        return 3
    if key.startswith(('tile', 'vault')) or key in ('under', 'mortarL', 'rib', 'thatch', 'thatchD'):
        return 2
    if key in ('pave', 'gravel', 'marbF', 'dig', 'siteE', 'earth', 'sand', 'soil', 'turf'):
        return 3
    if key.startswith(('wood', 'oak', 'timber')) or key in ('pole', 'worn', 'plank', 'canvas', 'linen'):
        return 4
    if key in ('water', 'waterS', 'poolW', 'aqW'):
        return 5
    if (key.startswith(('trav', 'marb', 'stucco', 'seat', 'sq', 'ring', 'tufa', 'ashl')) or
            key in ('stone', 'stone2', 'trim', 'lime', 'cream', 'brick', 'brickD', 'rubble',
                    'rawbrick', 'red', 'hallW', 'hallR', 'burnt', 'daub', 'mud', 'wash',
                    'shell', 'ivory', 'aqA', 'aqB', 'aqD', 'statue', 'stain', 'ashA', 'ashL', 'ashD', 'siteAsh', 'paintRed', 'basalt')):
        return 1
    return 0


def measure(folder, original=False):
    detail_light.measure(folder, sorted(public_views.NAMES), original)


if __name__ == '__main__':
    measure(Path(sys.argv[sys.argv.index('--')+1]), '--original' in sys.argv)

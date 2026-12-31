"""Record which original material a pixel sees and whether the sun reaches it."""
import detail_light
from home_views import BODIES, CAP


def surface(key, hit, normal, name):
    if (name in ('home4foot', 'home4mid') and key in ('ivory', 'straw2', 'shell')
            and normal.z > .9):
        return CAP
    if name in ('tent', 'arrive') and key in ('canvas', 'canvasD', 'linen'):
        return 2
    if name.startswith('home') and (
            key.startswith('tile') or key in ('under', 'mortarL') or
            (name == 'home0' and hit.z > .23 and key in ('reed', 'reedD', 'reedTip', 'binding'))):
        return 2
    if hit.z < .085 and key in ('earth', 'pave', 'gravel', 'mud', 'sand'):
        return 3
    if name == 'home0':
        return int(key == 'daub' and abs(normal.z) < .3)
    if name not in ('arrive', 'plot', 'tent') and abs(normal.z) < .3 and key in (
            'cream', 'mud', 'daub', 'lime', 'homeLime', 'ochre', 'rose', 'red', 'band',
            'brick', 'rawbrick', 'rubble', 'ivory', 'straw2', 'shell', 'tufa', 'burnt',
            'wash', 'newLime', 'mend', 'weathered', 'runoff', 'cutBase', 'paintBase',
            'panelBlue', 'panelGreen', 'panelRed', 'panelLime'):
        return 1
    return 0


def measure(folder, names=BODIES, original=False):
    detail_light.measure(folder, names, original)

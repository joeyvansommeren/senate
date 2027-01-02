"""Project the material and local coordinates at the centre of a game pixel.

For a cached proof, run Blender -b -P art/surface_map.py -- RAW_DIR key [key ...].
This draws no pictures. Use the same model revision as the cached renders.
"""
from pathlib import Path
import sys

import numpy as np

if __name__ == '__main__':
    sys.path.insert(0, str(Path(__file__).resolve().parent))
import detail_views
import works_views
import surface_grain as grain

# Only the base material is eligible. A toga can share the pigment of
# a stone cap, and the sandals are painted with the same brown as wood.
PLINTHS = {'godfigure': {'travA', 'travB', 'travL'}, 'thstatue': {'seatT', 'seatU'}}

# Home and public surfaces vary by stage. The workshop list already
# covers the watch posts and market wings, including unfinished stages.
APPROVED = {
    **detail_views.home_views.SURFACES,
    'decklow': (1, 2, 3, 4), 'deckhigh': (1, 2, 3, 4),
    'raillow': (1, 2, 3, 4), 'railhigh': (1, 2, 3, 4),
    'pierlow': (1, 2), 'pierhigh': (1, 2), 'pierhead': (1,),
    'plank': (1, 2), 'plankrail': (1, 2), 'ferrystage': (1, 2, 3),
    'ramp': (1,), 'bank': (1, 2, 3, 4), 'bankrail': (1, 2), 'bar': (1,),
    'stonelow': (1, 2), 'stonehigh': (1, 2, 3, 4),
    'stonepier': (1, 2, 3, 4), 'stonepierlow': (1, 2), 'stonedeck': (1,),
    'stonewall': (1,), 'stoneramp': (1, 2), 'stonerampwall': (1,), 'centrehigh': (1, 2, 3, 4),
    'aqtop': (1, 2, 3, 4), 'aqlow': (1,), 'aqpier': (1, 2), 'aqfoot': (1, 2),
    'aqbend': (1, 2, 3), 'aqground': (1, 2, 3), 'aqgroundbend': (1, 3),
    'aqtwin': (1,), 'aqtwinbend': (1,), 'aqrubble': (1,), 'aqpeg': (1, 2),
    'aqscaf': (1,), 'aqcrane': (1,), 'aqyard': (1,), 'aqspring': (1, 2, 3),
    'aqtower': (1, 2, 3, 4), 'aqbasin': (1, 2), 'aqlink': (1, 2),
    'saqtop': (1,), 'saqlow': (1,), 'saqpier': (1, 2), 'saqfoot': (1, 2), 'saqbend': (1, 2, 3),
    'site1': (1, 2, 3), 'site2': (1, 2, 3), 'site3': (1, 2, 3),
    'domussite': (1, 2, 3), 'family': (2, 3, 4),
    'ruin1': (1,), 'ruin2': (1,), 'ruin3': (1,), 'ruin4': (1,), 'ruin5': (1,),
    'ash1': (1,), 'ash2': (1,), 'ash3': (1,), 'ash4': (1,), 'ash5': (1,),
    'well': (1,), 'wellfine': (1,), 'fountain': (1, 2, 3, 4), 'fountainfine': (1, 2, 3, 4),
    'shrine': (1,), 'shrinefine': (1,), 'crossroads': (1, 2), 'offering': (1, 2),
    'godfigure': (1, 2), 'thstatue': (1,), 'trophy': (1,), 'poolrim': (1,), 'poolcorner': (1,), 'walk': (1, 2), 'baths': (1,),
    'gate': (1,), 'gatepier': (1,), 'gatearch': (1,),
    'largeBaths': (1,), 'domus': (1,), 'clerks': (1,), 'elite': (1, 2, 3, 4), 'temple': (1, 2, 3, 4, 5), 'templew': (1, 2, 3, 4, 5),
    'conduit': (1, 2, 3, 4, 5), 'thsite': (2, 3, 4), 'thchair': (1,),
    'propdoor': (1,), 'thscreen': (1,), 'thplank': (1,), 'hallcentre': (1,),
    **{f'god_{name}': (2, 3, 4) if name in ('vulcan', 'diana', 'hercules') else (3, 4) for name in detail_views.public_views.GOD},
    **{f'godaltar_{name}': (1,) for name in detail_views.public_views.GOD},
    **{f'godsite{n}': (1, 2) for n in (2, 3, 4, 5)},
    'thseats': (1, 2), 'thstage': (1, 2), 'tharches': (1,), 'thwall': (1, 2),
    'wall': (1, 2, 3), 'wallcorner': (1, 2), 'wallstep': (1,), 'wallend': (1, 2), 'wallhole': (1, 2, 3, 4), 'towngate': (1,), 'towntower': (1, 2),
    'palisade': (1, 2, 3, 4, 5), 'fencegate': (1,), 'ladderfall': (1, 2, 3, 4, 5, 6), 'siegeladder': (1, 2), 'surgeon': (1,), 'warsmithy': (1,), 'shieldshop': (1,), 'armoury': (1,),
    'drillfield': (1,), 'horseyard': (1,), 'signaltower': (1, 2), 'engineyard': (1,), 'shipshed': (1,),
    **{name: (1, 2) for name in detail_views.public_views.WAR if name.endswith('site')},
    'slip': (1, 2), 'port': (1, 2, 3, 4, 5), 'pier': (1, 2), 'breakwater': (1, 2), 'gateinn': (1, 2, 3, 4),
    'pans': (1, 2, 3, 4, 5), 'oysterbed': (1, 2, 3, 4), 'weir': (1, 2), 'shorehut': (1, 2, 3), 'sauceyard': (1, 2, 3), 'brickyard': (1, 2), 'camp': (1, 2),
    'portwet': (1,), 'portcorner': (1,), 'slipfoot': (1,), 'wharf': (1, 2, 3), 'wharfstage': (1, 2), 'wharflow': (1, 2), 'wharfsteps': (1,),
    'ironrock': (1, 2), 'oldslag': (1,), 'ironcut': (1, 2, 3), 'ironadit': (1, 2, 3, 4),
    'ironyard': (1, 2), 'ironslag': (1, 2, 3, 4), 'ironore': (1, 2), 'ironstack': (1, 2, 3),
}


def eligible(name, stage):
    """Allow explicit projections of models from any of the four owners."""
    if name in works_views.PROJECTED or name in works_views.SURFACES:
        return True
    if name in APPROVED:
        return stage in APPROVED[name]
    if detail_views.OWNER.get(name) == 'nature':
        return name not in ('benchsit', 'troughwater', 'farm_dry', 'clippedbird')
    return detail_views.body(name, stage)


def selected(key):
    parts = key.rsplit('_', 3)
    return (len(parts) == 4 and all(s.isdigit() for s in parts[1:])
            and eligible(parts[0], int(parts[1])))


def record_views(model, size, name, stage, variant, sides, folder):
    landscape = detail_views.OWNER.get(name) == 'nature' and eligible(name, stage)
    if landscape or name in works_views.SURFACES or stage in APPROVED.get(name, ()):
        for side in sides:
            path = Path(folder) / f'{name}_{stage}_{variant}_{side}.npz'
            record(model, size, name, side, path)


def record(model, size, name, side, path):
    """Keep the finish independent of each class's own lighting and paint."""
    from detail_light import sunlight

    path = Path(path)
    if not selected(path.stem):
        raise ValueError(f'No surface pass for {path.stem}')
    # The classifier in detail_light uses one byte per hit.
    tags = ['', *model.p]
    if len(tags) > 256:
        raise ValueError(f'Too many materials on {name}')
    indices = {k: i for i, k in enumerate(tags)}
    hits = []

    def trace(key, point, normal, name):
        if name in PLINTHS and key not in PLINTHS[name]:
            return 0
        hits.append((*point, *normal))
        return indices[key]

    w, h = size[:2] if isinstance(size, tuple) else (size*80+80, size*40+190)
    visible = np.zeros((h, w), np.uint8)
    lit, _ = sunlight(model, size, name, side, trace, visible=visible)
    points = np.asarray(hits, np.float32).reshape(-1, 6)
    owner = 'works' if name in works_views.PROJECTED else detail_views.OWNER[name]
    if owner == 'works':
        tags = works_views.materials(path.stem, tags, points)
    if owner == 'nature':
        from nature_finish import surfaces
        finish = surfaces(model, name, tags, visible, lit, points)
    else:
        finish = grain.field(tags, visible, lit, points[:, :3], points[:, 3:], owner=owner)
    if name in works_views.PROJECTED:
        # A face uses nine samples per pixel. At the edge of a load the
        # centre ray can hit cloth even when the visible cheek owns the cell.
        from face_pixels import faces
        for _, cells, *_ in faces(model, *size, side):
            for x, y in cells:
                finish['kind'][y, x] = 0
    if name in ('temple', 'templew'):
        # The clay figures in both pediments and on the ridge wear the
        # same paints as the walls. Keep all their pigments untouched.
        from works import TOP
        sculptures = np.zeros_like(visible, bool)
        sculptures[visible != 0] = points[:, 2] > TOP+.14
        finish['kind'][sculptures & (finish['kind'] == grain.MATERIAL['stucco'])] = 0
    from tile_finish import roof
    clay = roof(name, tags, visible)
    if clay is not None:
        finish['clay'] = clay
    if name == 'family':
        # Only the tiled roofs of the three older farms take this pass.
        finish['kind'][:] = 0
    folder = path.parent / 'surface'
    folder.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(folder / path.name, **finish)


def cached(folder, keys):
    import kit
    import models

    for key in keys:
        if not selected(key):
            raise ValueError(f'No static surface pass for {key}')
        name, f, v, r = key.rsplit('_', 3)
        f, v, side = int(f), int(v), int(r)
        if name in works_views.PROJECTED:
            import figures
            import works_freight
            frames = figures.FRAMES.get(name[1:], 8)
            if f >= frames or v or side >= 4:
                raise ValueError(key)
            model = kit.Model(3)
            figures.draw(model, name[1:], f / frames)
            works_freight.record(model, name[1:], f, [side], folder)
            continue
        draw, size, stages, variants = models.ALL[name]
        if f not in stages or v >= variants or side not in models.sides(name):
            raise ValueError(key)
        model = kit.Model(100*v+f+7)
        detail_views.build(model, name, draw, f, v)
        record(model, size, name, side, folder/(key+'.npz'))


if __name__ == '__main__':
    dest, *keys = sys.argv[sys.argv.index('--')+1:]
    cached(Path(dest), keys)

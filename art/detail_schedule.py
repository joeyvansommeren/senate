"""Count a full make.sh run without rendering. Use blender -b -P art/detail_schedule.py.

The buckets describe what to inspect together. Never reorder the render jobs.
See study 35 for the Metal calibration and the limits of this estimate.
"""
from collections import defaultdict
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models
import figures
from sizes import figure_box

ORDER = (
    'Ground and roads', 'Water edges and bridges', 'Rocks and cuts', 'Trees and plants',
    'Fields', 'Homes and signs', 'Workshops and farms', 'Shops and stores', 'Public buildings',
    'Monuments and sites', 'Goods', 'Animals', 'Carts, teams and boats', 'People', 'Fire and ruins',
)


def group(name, module, figure):
    if name.startswith(('piece_', 'pile_', 'store_', 'granary_', 'oxload_', 'quarryload')):
        return 'Goods'
    if name.startswith(('cart', 'driver', 'donkey', 'oxcart', 'troupecart')) or module == 'boats' or (
            name in ('merchant', 'plough', 'troupe')):
        return 'Carts, teams and boats'
    if module == 'animals' or name in ('pighut_pig', 'fold_sheep', 'warmcat', 'oxled', 'oxrest', 'beermule'):
        return 'Animals'
    if figure:
        return 'People'
    if module == 'fire' or name in ('ruin5', 'ash5', 'ruin4', 'ruin4_weeds', 'ash4'):
        return 'Fire and ruins'
    if name in ('plot', 'homesite', 'domussite', 'hallsite') or module in ('works', 'theatre', 'sites'):
        return 'Monuments and sites'
    if module in ('homes', 'handsome', 'domus', 'signs') or name in ('home4_lamp', 'family'):
        return 'Homes and signs'
    if name.startswith(('food', 'goods', 'store', 'granary', 'hall')):
        return 'Shops and stores'
    if name in ('gate', 'crossroads', 'kerbtree', 'treebase', 'fieldedge'):
        return 'Ground and roads'
    if module in ('bridges', 'garden') or name in (
            'reeds', 'quay', 'landing', 'poolrim', 'poolcorner', 'lilies', 'trough', 'troughwater') or (
            name.startswith(('stonelow', 'stonehigh', 'stonepier', 'stonedeck', 'stonewall', 'stoneramp', 'centre'))):
        return 'Water edges and bridges'
    if name.startswith(('aq', 'saq', 'watch', 'baths', 'bath', 'well', 'fountain', 'shrine')) or (
            module == 'halls' or name == 'bench'):
        return 'Public buildings'
    if name == 'rock' or module in ('stone', 'pit', 'hewing'):
        return 'Rocks and cuts'
    if module == 'plants' or name in (
            'herbs', 'roses', 'bedcone', 'bededge', 'bedcorner', 'hedge', 'hedgepier', 'hedgearch',
            'clippedbird', 'topiary', 'fruitpot', 'flowerring', 'arbour', 'orchard', 'planetree'):
        return 'Trees and plants'
    if module == 'beauty':
        return 'Public buildings'
    if name.startswith(('plot', 'winerow', 'winehill', 'oilsoil', 'oiltree')) or name in (
            'farm', 'farm_dry', 'wheat', 'beans', 'shocks', 'treadpump'):
        return 'Fields'
    return 'Workshops and farms'


def jobs():
    # Match render.py, including the second shadow canvas and overlaid scenes.
    for name, (draw, size, stages, variants) in models.ALL.items():
        w, h = 80*size + 80, 40*size + 190
        views = len(models.sides(name))
        for stage in stages:
            for variant in range(variants):
                m = kit.Model(100*variant + stage + 7)
                draw(m, stage, variant)
                shade = m.over == 'shade' if m.over else name not in models.NO_SHADE
                shadows = views if shade else 0
                rays = views*w*h*16*20 + shadows*(w if m.over else w+160)*h*96
                yield group(name, draw.__module__, False), name, views, shadows, rays
    for name, draw in figures.FIGURES.items():
        w, h, _ = figure_box(name)
        views = 4*figures.FRAMES.get(name, 8)
        shadows = 0 if name in figures.NO_SHADE else views
        yield group(name, draw.__module__, True), name, views, shadows, w*h*(views*36*16 + shadows*64)


def estimate():
    classes = defaultdict(list)
    workers = [0, 0, 0]
    for i, (category, name, views, shadows, rays) in enumerate(jobs()):
        workers[i % 3] += rays
        classes[category].append((name, views, shadows, rays))
    # Slowest worker at 5910aba, measured full Blender time in study 15.
    seconds = 420 * max(workers) / 18_084_339_712
    hours = seconds * (34.027/29.058) / 3600
    print('Worker samples', workers)
    print('Class | Names | Colour | Shadow | Metal h')
    assert set(classes) == set(ORDER)
    for category in (*ORDER, 'Total'):
        rows = classes[category] if category != 'Total' else sum(classes.values(), [])
        names, views, shadows, rays = zip(*rows)
        cost = hours*sum(rays)/sum(workers)
        print(f'| {category} | {len(set(names))} | {sum(views):,} | {sum(shadows):,} | {cost:.4f} |')


if __name__ == '__main__':
    estimate()

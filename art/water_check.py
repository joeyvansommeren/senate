"""Blender -b --factory-startup --python-exit-code 1 -P art/water_check.py

Ask of the models and figures of water.py what no picture shows: who paints lines on the water, whether every hull keeps its shape
from the stocks to the sea, and whether the sheet of the water lies under everybody who stands in it.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
import models  # first: hewing.py and coin.py ask for this table
import detail_views
import figures
import coast
import water
import water_lines
from sizes import figure_box
from check_figures import check_canvas

LINES = set(water_lines.LINES)


def check():
    askers = set()
    for name in water.FIGURES:
        count = water.FRAMES[name]
        for i in range(count):
            m = kit.Model(3)
            figures.draw(m, name, i/count)
            assert set(m.p) - {'hold'} <= kit.S.keys(), (name, set(m.p) - kit.S.keys())
            check_canvas(m, name, figure_box(name))
            if LINES & m.p.keys():
                askers.add(name)
                sheet = [z for _, _, z in m.p['hold'][0]] if 'hold' in m.p else []
                assert name == 'angler' or sheet and max(sheet) < 0, (name, 'no water below')
    assert askers == set(water_lines.NAMES), askers ^ set(water_lines.NAMES)
    askers = set()
    for name, (draw, size, stages, variants) in {**water.MODELS, **coast.MODELS}.items():
        for f in stages:
            for v in range(variants):
                m = kit.Model(100*v+f+7)
                detail_views.build(m, name, draw, f, v)
                if LINES & m.p.keys():
                    askers.add(name)
    assert askers == set(water_lines.MODELS), askers ^ set(water_lines.MODELS)
    # Outside this file nobody may use the signal materials: the pictures would show them raw.
    for name, draw in figures.FIGURES.items():
        if name not in water.FIGURES:
            m = kit.Model(3)
            figures.draw(m, name, 0)
            assert bool(LINES & m.p.keys()) == (name in water_lines.WARSHIPS), name
    for name, (draw, size, stages, variants) in models.ALL.items():
        if name not in water.MODELS.keys() | coast.MODELS.keys():
            m = kit.Model(7+stages[0])
            detail_views.build(m, name, draw, stages[0], 0)
            assert not LINES & m.p.keys(), name
    print(len(water.FIGURES), 'figures and', len(water.MODELS), 'models of the water;', *sorted(askers))


if __name__ == '__main__':
    check()

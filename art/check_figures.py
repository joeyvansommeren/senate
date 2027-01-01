"""Geometry only. Blender -b --factory-startup --python-exit-code 1 -P art/check_figures.py
Append -- OUTPUT NAME ... to save flat previews of selected figures as well.
"""
import json
import math
from pathlib import Path
import sys
import numpy as np

ART = Path(__file__).resolve().parent
sys.path.insert(0, str(ART))
import kit, models, figures, people, animals
from sizes import figure_box

figures.include_visitors()

def check_names():
    packed = {key for key in json.loads((ART / 'out/sprites.json').read_text()) if key.startswith('P')}
    # rocks.py paints four kinds of rock from the one block.
    expected = {f'P{variant}_{i}_{r}' for name in figures.FIGURES
                for variant in ([name + str(j) for j in range(4)] if name == 'oxload_great' else [name])
                for i in range(figures.FRAMES.get(name, 8)) for r in range(4)}
    # The teams of the races come from monuments.py and great_sheets.py, not from the table of figures.
    packed = {key for key in packed if not key.startswith('Pracer')}
    assert expected == packed, ('missing', packed - expected, 'added', expected - packed)
    return len(expected)

def project(v, box, view):
    # render.py uses a 30 degree camera, PX = 80 / sqrt(2), rotation -view * pi/2.
    w, h, foot = box
    x, y, z = np.asarray(v).T
    for _ in range(view): x, y = y, -x
    return np.column_stack((w / 2 + 40 * (x + y), h - foot + 20 * (x - y) - math.sqrt(2400) * z,
                            math.sqrt(1200) * (x - y) + math.sqrt(800) * z))

def check_canvas(m, name, box):
    v = np.array([point for mt, (vs, _) in m.p.items() if mt != 'hold' for point in vs])
    assert len(v) and np.isfinite(v).all(), name
    w, h, _ = box
    for r in range(4):
        x, y, _ = project(v, box, r).T
        over = max(-x.min(), x.max() - w, -y.min(), y.max() - h)
        assert over <= 0, (name, r, 'over canvas by', over)

def build_frame(name, i, count):
    # Observe the real poses, including work, loads, actors inside teams and
    # the seated cast. Contacts are in each figure's own ground/deck plane.
    m = kit.Model(3)
    solve, sandal = people.leg, people.sole
    contacts, targets, hooves = [], [], []
    def checked_leg(top, foot, roll, ahead, sideward):
        knee, ankle = solve(top, foot, roll, ahead, sideward)
        axis = (ankle - top).normalized()
        bend = knee - top
        assert (bend - axis * bend.dot(axis)).dot(ahead) > 0, (name, i, 'knee')
        targets.append(foot[2] - .05 * math.sin(roll))
        return knee, ankle
    def checked_sole(model, *args):
        sandal(model, *args)
        if args[-1] == 'woodD':
            contacts.append(min(z for _, _, z in model.p['woodD'][0][-8:]))
    hoof = animals.hoof
    def checked_hoof(model, stock, toe):
        hooves.append(toe.z)
        hoof(model, stock, toe)
    people.leg, people.sole = checked_leg, checked_sole
    animals.hoof = checked_hoof
    try:
        figures.draw(m, name, i / count)
    finally:
        people.leg, people.sole = solve, sandal
        animals.hoof = hoof
    if name in ('oxrest', 'oxled', 'oxcart_drag', 'donkeyA', 'donkeyB', 'troupe',
                'sheep', 'sheep_walk', 'shorn', 'shorn_walk', 'goat', 'goat_walk', 'goat_turn'):
        assert len(hooves) == 4, (name, i, hooves)
    if name in ('merchant', 'oxcart', 'plough'): assert len(hooves) == 8, (name, i, hooves)
    if name in ('oxrest', 'sheep', 'shorn', 'goat', 'goat_turn'):
        assert all(z == 0 for z in hooves), (name, i, hooves)
    if name in ('oxled', 'oxcart_drag', 'merchant', 'oxcart', 'plough'):
        for start in range(0, len(hooves), 4):
            assert hooves[start:start+4].count(0) == 3, (name, i, hooves)
    assert len(contacts) == len(targets), (name, i, contacts)
    street = name.removesuffix('_jar') in people.CITIZENS
    if street: assert count == 8 and len(contacts) == 2, (name, i)
    for j, (target, z) in enumerate(zip(targets, contacts)):
        tolerance = 1e-6
        if street:
            assert z >= -tolerance, (name, i, j, z)
            if i == 0 or (i + 2 + j * 4) % 8 < 4: assert abs(z) < tolerance, (name, i, j, z)
        if abs(target) < 1e-6: assert abs(z) < tolerance, (name, i, j, z)
    return m

def bend(a, b, c):
    """Signed distance along Y between the joint and a straight limb at its height."""
    return b.y - (a.y + (c.y-a.y) * (a.z-b.z)/(a.z-c.z))

def check_stock_contacts(stock):
    # Compare toe position in the world on each pair of successive planted
    # poses. Sample eight beats even for the short strips which keep every other pose.
    for side in (-1, 1):
        for rear in (False, True):
            previous = None
            for i in range(9):
                toe = animals.joints(stock, i / 8, side, rear, True)[-1]
                if previous is not None and toe.z == previous.z == 0:
                    shift = (toe.y - previous.y) * stock.height
                    assert abs(shift - stock.cycle / 8) < 1e-6, (stock, side, rear, i, shift)
                previous = toe

def check_herd():
    # Check the emitted hoof soles, not only the targets passed to the solver.
    # In this order each ox foot lands two frames after the previous one.
    feet = [(-1, True), (-1, False), (1, True), (1, False)]
    for stock in (animals.OX, animals.DONKEY, animals.SHEEP, animals.GOAT,
                  animals.PIG, animals.BOAR, animals.DEER, animals.STAG, animals.DOG, animals.WOLF,
                  animals.MULE, animals.MILL):
        check_stock_contacts(stock)
        for moves in (False, True):
            for i in range(8):
                down = []
                for j, (side, rear) in enumerate(feet):
                    points = animals.joints(stock, i / 8, side, rear, moves)
                    root, middle, joint, fetlock, toe = points
                    # The elbow points back, the stifle forward. The hock
                    # and the fore wrist break the other way on the next bone.
                    sign = -1 if rear else 1
                    assert sign * bend(root, middle, joint) > 0, (stock, i, j, 'elbow or stifle')
                    assert sign * bend(middle, joint, fetlock) < 0, (stock, i, j, 'wrist or hock')
                    assert root.z > middle.z > joint.z > fetlock.z > toe.z - 1e-6, (stock, i, j, points)
                    leg = kit.Model(3)
                    animals.limb(leg, stock, side, rear, points, 'wool', 'face')
                    z = min(v[2] for vertices, _ in leg.p.values() for v in vertices)
                    assert z >= -1e-6 and abs(z - toe.z) < 1e-6, (stock, i, j, z)
                    if z < 1e-6: down.append(j)
                if not moves: expected = [0, 1, 2, 3]
                elif stock == animals.OX: expected = [j for j in range(4) if (i - 2*j) % 8 < 6]
                else:
                    phase = i if stock in (animals.DONKEY, animals.MILL) else (i+1) % 8
                    expected = [0, 1, 2, 3] if phase % 4 == 0 else [0, 3] if phase < 4 else [1, 2]
                assert down == expected, (stock, i, down, expected)

    # Both pens include a wall mask and have different canvases from the walkers.
    for name in ('fold_sheep', 'pighut_pig'):
        check_pen(name)

def check_pen(name):
    draw, size, poses, variants = models.ALL[name]
    box = (size * 80 + 80, size * 40 + 190, size * 20 + 20)
    for pose in poses:
        for index in range(variants):
            m = kit.Model(100 * index + pose + 7)
            draw(m, pose, index)
            check_canvas(m, name, box)

def check_walk():
    # Project the toe through a full support interval, including the heel roll.
    # Advancing the actor by one tile must cancel the local movement exactly.
    for scale in {1, 2, .62, .86, .97, *people.BODIES.values()}:
        for j in (0, 1):
            planted = []
            for frame in range(4):
                p = (frame/8 - .25 - j/2) % 1
                pose = people.walk(p, scale=scale)
                _, y, height = pose['feet'][j]
                pitch = pose['pitch'][j]
                toe = y - .05 * math.cos(pitch) - .02 * math.sin(pitch)
                assert abs(height - .05 * math.sin(pitch)) < 1e-6
                planted.append(scale * toe - frame * people.PER_CYCLE / 8)
            assert max(planted) - min(planted) < 1e-6, (scale, planted)

def main(args):
    check_walk()
    packed = check_names()
    names = set(args[1:])
    if args:
        assert names and names <= figures.FIGURES.keys(), names - figures.FIGURES.keys()
        from preview_figures import preview
    check_herd()
    total = 0
    for name in figures.FIGURES:
        count = figures.FRAMES.get(name, 8)
        frames = []
        for i in range(count):
            m = build_frame(name, i, count)
            check_canvas(m, name, figure_box(name))
            if name in names: frames.append(m)
            total += 1
        if frames: preview(Path(args[0]), name, frames, figure_box(name), project)
    print(f'{len(figures.FIGURES)} models, {total} frames × 4 views, {packed} packed keys.')

if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

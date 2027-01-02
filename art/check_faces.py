"""Check reduced face pixels against Blender's visible surfaces.

python3 art/check_faces.py RENDERS [SHEETS]
Without SHEETS, run reduce.py on the renders directly. With SHEETS, read
the actual lossless packed pixels at the same positions and anchors.
"""
from collections import Counter
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from reduce import CHEEK, COOL, SKIN, WARM, face_notes, sprite
from sizes import figure_box

# These people face along the street. Other poses may turn, look down,
# wear a stage mask or share a boat with someone facing the other way.
STREET = set("""
    manA manB manC manD manE manF oldman boy womanA womanB womanC womanD womanE oldwoman girl
    matron nurse stranger playchildA playchildB farmer farmerB farmerC sack sackB sackC
    foodman foodmanB foodwoman potman potmanB potwoman builder mason baker watchman
    mover digger woodman merchant porter smith shepherd pigboy fishwife seller sellerB
    weigher bather stoker driverA driverB driverC driverD carrierA carrierB carrierC sow
    driverE driverF driverG driverH carrierE carrierF carrierG carrierH watchmanB bakerB builderB
    nman nwoman nroman nmother ncold nbride nsmallholder nromana nboy nveteran ngoosewoman nchild noldman ngirl ntannerman ncowherd nbuyer
    ndairy npotman nbaker nfoodwoman nbuilder nfarmer nwoodcutter nfisher nwatchman
    senator elder diner lady daughter priest priestess steward
""".split())

def packed(folder):
    table = json.loads((folder / 'sprites.json').read_text())
    palette = np.array(json.loads((folder / 'palette.json').read_text()), np.uint8)
    pages = {}
    def read(key, w, h, foot):
        page, x, y, width, height, ax, ay = table[key]
        if page not in pages:
            pages[page] = np.asarray(Image.open(folder / f'sheet{page}.webp'))[:, :, 0]
        pixels = pages[page][y:y+height, x:x+width]
        result = np.zeros((h, w, 4), np.uint8)
        row, col = h-foot-ay, w//2-ax
        result[row:row+height, col:col+width] = palette[pixels]
        return result
    return read

def check(path, read):
    seen, counts, fractions = set(), Counter(), []
    images = 0
    for file in sorted(path.glob('*.png')):
        if file.stem.endswith(('_s', '_o')): continue
        key = file.stem
        with Image.open(file) as image:
            marks = face_notes(image)
            w, h = image.size
        if key.startswith('P'):
            who, frame, _, side = key[1:].rsplit('_', 3)
            key = f'P{who}_{frame}_{side}'
            box = figure_box(who)
            if who in STREET or who.startswith('carrier_'):
                assert bool(marks) == (side in '03'), (key, 'front/back')
                seen.add((who, side))
        else:
            box = w//4, h//4, w//16
        images += 1
        if not marks: continue
        # reduce.py lights a finished building again, with the workers in it. So the sheets hold other skin colours there.
        pixels = read(key, *box) if read and key.startswith('P') else sprite(str(file))
        for skin, cells, tip, eye in marks:
            # Ignore a whole figure clipped away behind a wall by whole().
            visible = {(x, y): tuple(pixels[y, x, :3]) for x, y in cells if pixels[y, x, 3] == 255}
            if not visible: continue
            light = CHEEK[skin]
            lit = {point for point, colour in visible.items() if colour in (SKIN[light], WARM[skin])}
            dark = {point for point, colour in visible.items() if colour not in (COOL[skin], SKIN[light], WARM[skin])}
            ratio = sum(colour == SKIN[light] for colour in visible.values()) / len(visible)
            assert ratio >= .60, (key, skin, ratio)
            assert len(dark) <= 1, (key, 'joined eyes', dark)
            for x, y in dark:
                assert visible[x, y] == SKIN[light-2], (key, 'eye too dark')
                assert (x-1, y) in lit and (x+1, y) in lit, (key, 'eye meets edge')
            nose = [point for point, colour in visible.items() if colour == WARM[skin]]
            assert len(nose) <= 1, (key, 'nose')
            for x, y in nose:
                side = -1 if tip[0] < eye[0] else 1
                assert (x+side, y) not in visible, (key, 'nose off outline')
            counts[skin] += 1
            fractions.append(ratio)
    missing = {(who, str(side)) for who in STREET for side in range(4)} - seen
    assert not missing, ('Missing street views', sorted(missing))
    print(f'{images} views, {len(fractions)} visible faces, minimum {min(fractions):.1%} light', dict(counts))

if __name__ == '__main__':
    check(Path(sys.argv[1]), packed(Path(sys.argv[2])) if len(sys.argv) > 2 else None)

# Where snow can lie on a building: one small picture that holds the roofs of all sheets. No render and no new sheet is needed: the
# models say themselves which face is a roof. Use, after art/make.sh or after a change of a model with a roof:
#   Blender -b --factory-startup --python-exit-code 1 -P art/roofs.py -- WORK && python3 art/roofs.py WORK art/out
# After art/out and before "&&" you may name the models that changed, if WORK still knows the others.
# The picture has half the size of a sheet, and each sheet with a roof has a bit for them, and one for what is painted green: see src/view/snowRoofs.ts.
import json, math, os, re, sys, zlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SIZE = 2048
# Tiles, straw, reed and shingles. A garden wall has a tiled top too.
ROOFS = {'under', 'tileA', 'tileB', 'tileC', 'tileD', 'thatch', 'thatchD', 'reed', 'reedD', 'shingle', 'shingleD', 'stampGlaze', 'stampClay'}
# Green that is paint and no leaf: shutters and doors.
PAINT = {'shutG', 'green', 'clothG', 'friezeG', 'teal', 'bronzeG', 'verdigris', 'lagoon', 'dyedWool', 'pigeonNeck', 'brineG', 'brineS', 'brineT', 'wtGreenP', 'warMoss'}
# The walk of a wall and its stone caps lie open to the sky.
WALK = {'warWalkway', 'warAshC'}
# The yards of war lie open too. Where people walk most the earth stays bare: paths, and the rings around the posts.
YARD = {'warTrod'}
# The bank of a fence, and the grey turf that lies on it.
BANK = {'warTurf', 'warTurfL', 'warSoilW', 'sodG', 'sodF'}
# How far a face must look up.
UP = .3
# Open ground that is a part of a picture: building sites, the ore and the stones in the land. There snow lies on all that looks
# up, and not only on a roof. Behind a name: the stages for which that is true, or none for all of them.
OPEN = {'plot': None, 'homesite': None, 'site1': None, 'site2': None, 'site3': None, 'domussite': None, 'templew': (1, 2, 3, 4), 'hallraw': None, 'hallcourt': (4,),
        'gateinn': (1,), 'port': (1,), 'wharf': (1,), 'family': (1,), 'claypit': None, 'ironcut': None, 'ironadit': None, 'ironrock': None, 'ironearth': None, 'ironcutsod': None, 'ironore': None, 'ironbeach': None, 'oldslag': None,
        **{f'godsite{n}': None for n in (2, 3, 4, 5)}, **{f'stonebank{k}': None for k in range(4)}}
# Here people walk, something burns, or water stands. A bed in the garden keeps its own snow on the leaves.
WARM = {'wayA', 'wayB', 'trod', 'trodD', 'ember', 'ashP', 'fire', 'fireL', 'soot', 'water', 'mudwater', 'waterDeep', 'waterCalm', 'waterWhite', 'foam', 'dark', 'hole', 'houseRoom', 'trenchD', 'furL', 'sack', 'bread', 'hold'}
# Open ground has a number of its own here. In the picture it gets both bits, that of a roof and that of green paint, and the page
# covers it in closed patches, without the grain that it gives to tiles and straw: see isGround in src/view/snow.ts.
GROUND = 4
# The aqueduct: on the edges of its channel, its ledges and the tops of its piers. Its water stays open. They are narrow, so a strip of one pixel counts.
AQUEDUCT = ('aqtop', 'aqlow', 'aqpier', 'aqfoot', 'aqbend', 'aqtwin', 'aqtwinbend', 'aqground', 'aqgroundbend', 'aqlink', 'aqtower', 'aqspring', 'aqbasin',
    'saqtop', 'saqlow', 'saqpier', 'saqfoot', 'saqbend') # the same parts in dressed stone: see MODELS in stone.py
OPEN.update(dict.fromkeys(AQUEDUCT)); WARM |= {'aqW', 'aqF', 'wetS', 'slimeA', 'rope', 'iron', 'bronzeL', 'bronze', 'verdigris'}
# The land of the north, see north.py.
NORTH = ('nlong', 'nstrip', 'nstone', 'ntanner', 'ncheese', 'nbyre', 'nbrewhouse', 'nedge', 'nlogroad', 'nplot', 'nhomesite', 'nhome0', 'nhome1', 'nhome1s', 'nhome2', 'nhome2s', 'nhome3', 'nhome4', 'nhome4foot', 'nhome4mid', 'nhome4top', 'nhome1_roof', 'nhome2_roof', 'nhome3_roof')
OPEN.update(dict.fromkeys(NORTH))
# Walls, towers, the ship shed and the theatre while they are built. What looks up there is narrow, and it takes snow as a roof does.
SITES = ('signalsite', 'wallsite', 'towersite', 'gatesite', 'thsite', 'shedsite'); OPEN.update(dict.fromkeys(SITES))
# Only there: a site in Italy has cloth and trim too, and snow lies on those.
NORTH_WARM = {'nWarm', 'nPool', 'nCurd', 'nTanA', 'nTanB', 'nTanC', 'nHideP', 'nHideR', 'nHideD', 'nHideW', 'nCheese', 'nCheeseL', 'nCheeseD', 'nMuck', 'nGlass', 'nGlassL', 'nWoad', 'nWeld', 'nCowR', 'nCowD', 'nCowK', 'face', 'trim', 'nPath', 'beechT', 'beechTD', 'alderT', 'catkin', 'cone', 'brushB', 'nStripe', 'clothW', 'wCream', 'goose', 'gooseG', 'bill', 'wort', 'kettle', 'lip'}
WORN = ('plot', 'homesite', 'site1', 'site2', 'site3', 'nplot', 'nhomesite')
def lies_open(key, x, y, z, up, name, stage, dry):
    if name not in OPEN or OPEN[name] and stage not in OPEN[name] or key in WARM or name in NORTH and key in NORTH_WARM or up <= (.42 if name.startswith(('iron', 'stone')) else UP): return False
    # A player looks for an empty plot, a small site and red earth in winter too. So on that ground it lies only here and there.
    # Elsewhere a few places stay bare too, where many feet go.
    if z < .03 and name not in AQUEDUCT and math.sin(x * 5.3 + 1) + math.sin(y * 4.7 + 2.2) + .7 * math.sin(x * 11 - y * 9) < (.25 if name in WORN or key.startswith('red') else -1.25): return False
    # A roof keeps the tones of its reed, and its yard is as white as the land: see src/view/snow.ts.
    if name in SITES or name in NORTH and z > .1: return 1
    return GROUND * (not any(z < h and math.hypot(x - a, y - b) < r for a, b, r, h in dry)) # below a roof of canvas it stays dry
def look(parts, size, side, name='', stage=0, dry=()):
    """The picture of one side: 1 where the nearest face is a roof that looks up, 2 where it is painted green."""
    W, H, foot = size * 80 + 80, size * 40 + 190, size * 20 + 20; PX = 80 / math.sqrt(2); R2 = math.sqrt(.5); e = math.radians(30)
    c, s = math.cos(-math.pi / 2 * side), math.sin(-math.pi / 2 * side); near = np.full((H, W), -1e9); kind = np.zeros((H, W), np.uint8)
    for mat, (V, Q) in parts.items():
        if not V or mat == 'unseen': continue # the neighbours of a tile throw only their shade
        v = np.array([tuple(p) for p in V], float); x, y, z = v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]
        a = (x + y) * R2 * PX + W / 2; toward = (x - y) * R2; b = H - foot - (z * math.cos(e) - toward * math.sin(e)) * PX; d = toward * math.cos(e) + z * math.sin(e)
        for face in Q:
            for k in range(1, len(face) - 1):
                i, j, l = face[0], face[k], face[k + 1]
                u, w = v[j] - v[i], v[l] - v[i]; n = np.cross(u, w); long = np.linalg.norm(n)
                if long < 1e-12: continue
                area = (a[j] - a[i]) * (b[l] - b[i]) - (a[l] - a[i]) * (b[j] - b[i])
                if abs(area) < 1e-6: continue
                x0, x1 = max(0, math.ceil(min(a[i], a[j], a[l]) - .5)), min(W - 1, math.floor(max(a[i], a[j], a[l]) - .5)); y0, y1 = max(0, math.ceil(min(b[i], b[j], b[l]) - .5)), min(H - 1, math.floor(max(b[i], b[j], b[l]) - .5))
                if x0 > x1 or y0 > y1: continue
                p, q = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
                f = ((p - a[i]) * (b[l] - b[i]) - (a[l] - a[i]) * (q - b[i])) / area; g = ((a[j] - a[i]) * (q - b[i]) - (p - a[i]) * (b[j] - b[i])) / area
                depth = d[i] + f * (d[j] - d[i]) + g * (d[l] - d[i]); at = np.s_[y0:y1 + 1, x0:x1 + 1]; on = (f >= -1e-6) & (g >= -1e-6) & (f + g <= 1 + 1e-6) & (depth > near[at])
                near[at][on] = depth[on]; kind[at][on] = 2 if mat in PAINT else (mat in ROOFS and abs(n[2]) / long > UP) or lies_open(mat, *v[i], abs(n[2]) / long, name, stage, dry)
    return kind, W, H, foot
if 'bpy' in sys.modules or '--python' in sys.argv or '-P' in sys.argv:
    sys.path.insert(0, HERE)
    import kit, models, detail_views
    from detail_light import sunlight

    stage, dry = 0, ()
    def snow(key, point, normal, name):
        if key in PAINT:
            return 2
        lies = lies_open(key, *point, abs(normal.z), name, stage, dry)
        if lies:
            return lies
        if name == 'elite':
            # Bronze and its rims are as green as a leaf, so they need both bits. The terraces and the dome of the bath lie open to the sky too.
            if key.startswith('tilePalace') or key == 'tileWineCap':
                return 3 if normal.z > UP else 2
            if key in ('marbF', 'pearl', 'domeL') and point.z > .45:
                return normal.z > UP
        if key in WALK:
            return normal.z > .8
        if key in BANK and name.startswith(('palisade', 'fence')):
            return normal.z > .5
        if key in YARD or name == 'wallhole':
            return normal.z > .7
        if name == 'largeBaths' and (key.startswith('vault') or key == 'rib'):
            return normal.z > UP
        # The round huts, the boat that is a roof, and the flat stones on a wall: see workplaces.py.
        if name in ('fold', 'pighut', 'landing', 'pans') and key in ('strawT', 'strawD', 'tarH', 'tarL', 'fieldL', 'fieldS') and point.z > .17:
            return abs(normal.z) > UP
        # Reed also appears in doormats, spilt straw and the press baskets.
        if detail_views.OWNER.get(name) == 'works' and key in ('thatch', 'thatchD', 'straw'):
            return (name == 'winepress' and point.z > 1.3 or name == 'sauceyard' and point.z > .45) and abs(normal.z) > UP
        if key in ('reed', 'reedD', 'reedTip', 'binding'):
            return name in ('home0', 'landing', 'goldyard', 'fold', 'pighut', 'farm', 'family', 'wheat', 'beans') and point.z > .23 and abs(normal.z) > UP
        return (key in ROOFS or key.startswith('tile') or key in ('mortar', 'mortarL')) and abs(normal.z) > UP

    # The face below the tiles is enough, and the tiles on it take most of the time. Chance goes on as in the picture.
    slope = kit.Model.slope
    def plain(s, a, b, c, d, step=.09): p, s.p = s.p, {}; slope(s, a, b, c, d, step); s.p = p; s.add([a, b, c, d], [(0, 1, 2, 3)], 'under')
    args = sys.argv[sys.argv.index('--') + 1:]
    work = args[0]
    os.makedirs(work, exist_ok=True)
    # A partial CPU proof has its own sheet positions and crop sizes.
    out = args[1] if len(args) > 1 else os.path.join(HERE, 'out')
    with open(os.path.join(out, 'sprites.json')) as file:
        table = json.load(file)
    # With names it looks only at those models, and keeps what it knows of all others.
    named = args[2:]; old = work + '/roofs.npz'
    found = {n: a for n, a in np.load(old).items() if re.sub(r'(_\d+)+$', '', n) not in named} if named else {}
    for name, (fn, size, floors, variants) in models.ALL.items():
        if name.endswith('_burns') or name.startswith('ruin') or named and name not in named: continue
        # The same pans and holdouts as the picture, including the garden wall caps.
        detailed = name in detail_views.OWNER
        kit.Model.slope = slope if detailed else plain
        for f in floors:
            for v in range(variants):
                names = [(r, f'{name}_{f}_{v}_{r}') for r in models.sides(name)]
                if not any(n in table for _, n in names): continue
                M = kit.Model(100 * v + f + 7)
                detail_views.build(M, name, fn, f, v)
                stage, dry = f, getattr(M, 'dry', ())
                # Mortar follows the roof beneath it. On a separate chimney layer it is only a collar.
                if name not in OPEN and name not in ('pighut', 'landing', 'pans') and not (ROOFS | PAINT) & M.p.keys() and not (
                        detailed and (name.startswith(('palisade', 'fence')) or any(k.startswith(('tile', 'vault')) or k == 'rib' or k in WALK | YARD for k in M.p))):
                    continue
                for r, n in names:
                    if n not in table: continue
                    if detailed:
                        kind, _ = sunlight(M, size, name, r, snow, sun_only=False)
                        H, W = kind.shape
                        foot = size*20 + 20
                    else:
                        kind, W, H, foot = look(M.p, size, r, name, f, dry)
                    sheet, x, y, w, h, ax, ay = table[n]; left, top = W // 2 - ax, H - foot - ay
                    if kind.any(): found[n] = kind[top:top + h, left:left + w]
    np.savez_compressed(work + '/roofs.npz', **found); print(len(found), 'sprites with a roof')
else:
    from PIL import Image
    work, out = sys.argv[1:3]; table = json.load(open(out + '/sprites.json')); found = np.load(work + '/roofs.npz')
    # An aqueduct is as white as the land beside it, whatever its stone.
    bare = [n for n in table if n.startswith(AQUEDUCT) and not n.endswith('_s') and n not in found.files]
    if bare: sys.exit(f'No snow on {", ".join(bare)}: see AQUEDUCT')
    def grooves(kind):
        """The steep side of a cover tile is no roof by itself. Snow still fills the groove, or each row of tiles shows red dots."""
        def between(roof): # one on each side
            wide = np.pad(roof, ((0, 0), (3, 3)))
            near = lambda way: np.any([wide[:, 3 + way * i:wide.shape[1] - 3 + way * i] for i in (1, 2, 3)], 0)
            return near(1) & near(-1)
        return np.where(between(kind == 3), 3, np.where((kind == 0) & between((kind & 1) == 1), 1, kind)) # 3 = a green roof, see snow()
    def patches(on, thin):
        """Closed patches with a firm edge: nothing thinner than three pixels stays, and no hole smaller than that."""
        def grow(a):
            p = np.pad(a, 1); return np.any([p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)], 0)
        shrink = lambda a: ~grow(~a)
        on = shrink(grow(on)); return on if thin else grow(shrink(on)) # first the small holes, then the small islands
    def read(a, name):
        a = a.astype(np.uint8); ground = patches(a == GROUND, name.startswith(AQUEDUCT)); return np.where(ground, 3, grooves(np.where(a == GROUND, 0, a))), int(ground.sum())
    # What lies or works under a roof takes no snow: see WITHOUT in src/view/snow.ts.
    themes = json.load(open(out + '/sheets.json'))
    names = [n for n in found.files if themes[table[n][0]] != 'northRest' and not re.search(r'_work_|^(winetread|winelids|store_cloth|bathers|hallstall|hewstage)_', n)]
    found = {n: read(found[n], n) for n in names}; land = {n: k for n, (_, k) in found.items()}; found = {n: a for n, (a, _) in found.items()}
    # A page holds 16 sheets: bits 0 to 15 are roofs, and eight are left for green paint. So the sheets with most paint take
    # those places. The pages lie below each other in one picture.
    paint = {}; [paint.__setitem__(table[n][0], paint.get(table[n][0], 0) + int((found[n] >= 2).sum()) + 1000 * land[n]) for n in names] # open ground cannot do without its second bit
    ground = {table[n][0] for n in names if land[n]}
    def arrange(own, empty): # "empty": so many empty places there are already
        most = sorted(own, key=lambda s: (-paint[s], s)); pages = max(-(-len(most) // 16), -(-len(ground & set(own)) // 8)) # each sheet with open ground needs one of the eight
        most += [-1 - empty - i for i in range(pages * 16 - len(most))] # empty places, so that every page has its eight for paint
        places = sorted(range(len(most)), key=lambda i: (i % 16 > 7, i)); return [s for _, s in sorted(zip(places, most))]
    # The north has pages of its own, the last ones. So it takes no place for paint from a sheet of Italy.
    sheets = arrange([s for s in paint if themes[s] != 'north'], 0); north = len(sheets)
    sheets += arrange([s for s in paint if themes[s] == 'north'], sum(s < 0 for s in sheets)); pages = len(sheets) // 16
    big = np.zeros((24, pages * SIZE // 2, SIZE // 2), bool)
    for n in names:
        s, x, y, *_ = table[n]; page, place = divmod(sheets.index(s), 16); y += page * SIZE
        for bit, which in ((0, 1), (16, 2)):
            if bit and place > 7: continue
            a = (found[n] & which) > 0; full = np.zeros((a.shape[0] + 3, a.shape[1] + 3), bool); full[y % 2:y % 2 + a.shape[0], x % 2:x % 2 + a.shape[1]] = a
            full = full[:full.shape[0] // 2 * 2, :full.shape[1] // 2 * 2]; half = full.reshape(full.shape[0] // 2, 2, -1, 2).sum((1, 3)) >= 2 // which
            at = big[bit + place, y // 2:y // 2 + half.shape[0], x // 2:x // 2 + half.shape[1]]; at |= half[:at.shape[0], :at.shape[1]]
    image = np.zeros((pages * SIZE // 2, SIZE // 2, 3), np.uint8)
    for i, a in enumerate(big): image[..., i // 8] |= a.astype(np.uint8) << (i % 8)
    def save(path, image): Image.fromarray(image).save(path, 'WEBP', lossless=True, quality=100, method=6); assert (np.asarray(Image.open(path).convert('RGB')) == image).all(); return os.path.getsize(path) // 1024
    # A file of its own for the north, which only a town there fetches: see src/lands/north.ts.
    cut = north // 16 * SIZE // 2; kb = save(out + '/roofs.webp', image[:cut]), save(out + '/roofs-north.webp', image[cut:])
    # A test asks if the sheets are still those of this picture.
    from roof_steps import straw
    json.dump({'sheets': sheets[north:]}, open(out + '/roofs-north.json', 'w')); json.dump({'sheets': sheets[:north], 'straw': straw(), 'sprites': zlib.crc32(open(out + '/sprites.json', 'rb').read())}, open(out + '/roofs.json', 'w')); print(len(names), 'roofs on sheets', sheets, kb, 'KB')

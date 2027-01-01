"""Which roof lies on which building. Change a roof here and nowhere else.

ROOFS gives each building its family, FAMILIES the clay or the wood of a
family. The three roof profiles (homes, trades, public buildings) take their
colours from this table through roof_families.py, and tile_finish.py paints with the
same ramps. A kind of building shows by lightness and by shape too, never by
its hue alone.
"""
import json
from pathlib import Path

# ramp: steps of the game palette, from the deepest groove to the sunlit lip.
# make: tile, shake, plank, rush or straw.   band: every so many rows a course of another family.
# run: some rows of tiles came darker from the kiln.
# mend: families of the tiles that replaced broken ones.   rim: the eave course.
# crest: the ridge and the hips.   joint: what lies between the caps.
# clay: pan, roll and cap of a house that keeps its first light: no ramp, no repaint.
# moss: tufts on one square tile of roof.   cap: another family for ridges and end tiles.   lift: light kept in the shade of a very dark roof.
FAMILIES = {
    # The common homes, from the poorest to the best.
    'Hut': dict(make='straw', ramp='2a1d17 40291e 4a3728 604732 6b5d38 765229 7a6547 8a7351 8a755f 958067 a08a6f a98f67 bda687 d2ba8f'),
    'Shingle': dict(make='shake', moss=13, ramp='2a1d17 40291e 4a3728 604732 685e55 765229 7a6547 826c4c 8a7351 8a755f 958067 a08a6f a98f67 bda687'),
    'Plank': dict(make='plank', moss=7, ramp='2a1d17 372c22 4a3728 604732 685e55 6f6b62 7f6b57 8a755f 958067 a08a6f af9a7c bfa57a d3bf9c'),
    'Sunpale': dict(mend=('Terracotta', 'Umber'), ramp='5c3229 794b35 9a6647 a5704f b07a56 bb9468 c39a5e c49d70 d4ad6c dbab83 e2b58d e1c887'),
    'Buff': dict(mend=('Terracotta', 'Sunpale'), ramp='5c3229 84543a 9a6647 a5704f b38a60 b98d6a c39a5e c49d70 cfaa84 dbab83 e2b58d'),
    # Neighbours in a row: fired last year and still red, and a grandfather's roof, brown and green at the foot.
    'Russet': dict(run=True, mend=('Terracotta', 'Sunpale'), ramp='4a2020 65382d 784535 875246 925843 9c6352 aa5b4b b26353 ba6c5a c27c5e cc976f'),
    'Lichen': dict(moss=9, mend=('Sunpale', 'Terracotta'), ramp='372c22 4a3728 5a3c29 5e4f42 684d36 745037 815c48 8b644d 8f6747 aa8158 b38a60'),
    # Wood and straw of the poor: split chestnut, boards that the sun made grey, and old straw.
    'Chestnut': dict(make='shake', moss=8, ramp='2a1d17 40291e 5a3c29 65382d 745037 784535 84543a 8f5c40 956c52 9a6647 a5704f b07a56'),
    'Drift': dict(make='plank', moss=4, ramp='372c22 4a3728 5e4f42 6f6b62 7f6b57 8a755f 958067 a08a6f af9a7c bda687 d3bf9c d3d1c9'),
    'Thatch': dict(make='rush', moss=12, ramp='40291e 5a3c29 765229 815b2d 8c6330 927a56 a27639 a98f67 b79550 bfa57a cfb068 d2ba8f'),
    'Terracotta': dict(run=True, crest='Buff', ramp='40241e 5c3229 73332c 784535 925843 b26353 c27c5e c38d67 cc976f d3a179'),
    'Madder': dict(ramp='361910 4a2020 542523 5f2926 73332c 7d3830 873d33 904439 994b3e a25244 b26353 c27c5e', joint='mortar'),
    # Food and drink. The great store of grain has courses of darker clay.
    'Honey': dict(ramp='40291e 5a3c29 6b4a26 815b2d 8c6330 976c35 a27639 b68844 c0914a c99a50 d0a358 d6ac61 ddb569 e2be75'),
    'Granary': dict(band=(3, 'Umber'), ramp='40291e 5a3c29 6b4a26 815b2d 8c6330 976c35 a27639 b68844 c0914a c99a50 d0a358 d6ac61 ddb569 e2be75'),
    'Amber': dict(crest='Umber', ramp='40241e 5a3c29 745037 815b2d 8c6330 976c35 a27639 ad7f3e b68844 c39a5e d0a358'),
    # Craft and stores.
    'Umber': dict(ramp='2a1d17 40291e 5a3c29 684d36 745037 794b35 84543a 8f6747 9a6647 aa8158 b38a60'),
    'Smoked': dict(ramp='2a1d17 372c22 4a3728 5a3c29 604732 684d36 70533b 78593f 826c4c 8d6d4e 956c52 a08a6f'),
    'Sooty': dict(make='shake', ramp='2a1d17 372c22 4a3728 5a3c29 604732 684d36 70533b 78593f 8b644d 8d6d4e a08a6f'),
    # Order, the gods and the baths.
    'Oxblood': dict(lift=26, ramp='361910 40241e 4a2020 542523 5f2926 692e29 73332c 7d3830 873d33 904439'),
    'Sacral': dict(rim='Lime', joint='tileLimeRoll', ramp='361910 4a2020 542523 5f2926 692e29 73332c 7d3830 873d33 904439 a25244 b26353'),
    'Apricot': dict(rim='Cool', joint='tileCoolRoll', ramp='784535 925843 b07a56 b9845e c38d67 cc976f d09f81 dbab83 e2b58d e2bb9e'),
    # Market and stage. The large market is the palest roof in town.
    'Chalk': dict(crest='Buff', ramp='7f6b57 a08a6f bda687 cfaa84 d2ba8f d3bf9c e4d4b2 f1e6cb fbf5e4 fef4c2'),
    'Rose': dict(rim='Honey', crest='Honey', ramp='40241e 5f2926 692e29 7d3830 904439 a25244 aa5b4b b26353 ba6c5a c27c5e d09a80'),
    # The roof of Venus is as pale as a shell with a rose edge, that of the harbour old and dark between white rims.
    'Shell': dict(rim='Rose', crest='Rose', joint='mortar', ramp='925843 a5704f b9845e c38d67 cc976f d09f81 dbab83 e2b58d e2bb9e f1e6cb'),
    'Harbour': dict(rim='Lime', crest='Lime', moss=5, ramp='2a1d17 372c22 4a3728 5e4f42 685e55 6f6b62 7c7368 89847a 918f8a a39d90'),
    # Bronze plates with a gilded ridge.
    'Bronze': dict(crest='Honey', ramp='1f2f22 2c3722 374a2d 4c5840 556146 5d6a4d 6e7b5a 778460 88946f 919d78 9aa580 a4ae89 aeb692 b8bf9b'),
    # The domus: its court, its porch and its hall.
    'Court': dict(clay='904733 cf8059 ecaa6c'),
    'Porch': dict(clay='853f32 bb664a df8c5a'),
    'Hall': dict(clay='ad6140 e5ac79 dc8959'),
    # Woods, water and pasture. The old tiles of a farm are green at the foot.
    'Farm': dict(moss=5, ramp='40241e 5c3229 65382d 6f3f31 784535 875246 925843 9c6352 aa6e54 b07a56 c08871'),
    'Bark': dict(make='shake', moss=22, ramp='2a1d17 372c22 40291e 4a3728 604732 5e4f42 684d36 70533b 7f6b57 826c4c 8a755f 958067 a08a6f'),
    'Straw': dict(make='rush', moss=15, ramp='40291e 604732 765229 7a6547 8b644d 927a56 9d7d57 a98f67 b79550 bfa57a cfb068 d2ba8f'),
    # The houses of the rich families: old clay, wine with edges of bronze, and bronze with edges of gold.
    'Rosso': dict(cap='Buff', ramp='40241e 5c3229 65382d 784535 7c4a40 875246 8f5c40 9a6647 9c6352 a5704f b07a56'),
    'Wine': dict(cap='Verdigris', ramp='361910 40241e 4a2020 542523 5f2926 692e29 73332c 7d3830 873d33 904439'),
    'Palace': dict(cap='Gilding', ramp='1f2f22 2c3722 2d4229 374a2d 4c5840 556146 5d6a4d 667353 6e7b5a 778460'),
    # Not a roof of its own: the rims and the growth on a roof.
    'Lime': dict(ramp='7f6b57 a08a6f bda687 d3bf9c e4d4b2 f1e6cb'),
    'Cool': dict(ramp='3a4048 525b66 6f7985 7a848f 8f99a2 b0b8bc d3d1c9'),
    'Verdigris': dict(ramp='4b4a2c 4c5840 5d6a4d 667353 6e7b5a 778460 7f8c67 88946f 919d78 9aa580 a4ae89 aeb692 b8bf9b'),
    'Gilding': dict(ramp='6b4a26 8c6330 b98a2c cea03b d9ab43 e0b650 e8c05e efcb6b f3d47d f7dd8e fbe6a0'),
    'Moss': dict(ramp='372c22 4b4a2c 4c5840 6b5d38 5d6a4d 667353 6f7a49 7b8650 868f57'),
}

# One family, or one for each variant. A stage is written name/stage.
ROOFS = {
    'home0': 'Hut',
    'home1': ('Chestnut', 'Drift', 'Thatch'), 'home1 shed': ('Drift', 'Chestnut', 'Plank'),
    'home2': ('Sunpale', 'Russet', 'Lichen'), 'home2 wing': ('Russet', 'Sunpale', 'Terracotta'),
    'home3': 'Terracotta', 'home4': 'Madder',
    # The new piece in an old roof.
    'home1_roof': 'Sooty', 'home2_roof': 'Terracotta', 'home3_roof': 'Buff',
    'family/1': 'Straw', 'family/2': 'Sunpale', 'family/3': 'Terracotta', 'family/4': 'Madder',

    'bakery': 'Honey', 'food': ('Honey', 'Amber'), 'granary': 'Granary',
    'oilpress': 'Amber', 'winepress': 'Amber', 'brewhouse': 'Honey',

    'goods': 'Umber', 'weaver': 'Umber', 'store': 'Smoked', 'store_hall': 'Smoked', 'mint': 'Smoked',
    'kiln': 'Sooty', 'quarryyard': 'Bark', 'hewyard': 'Bark', 'yard': 'Terracotta',

    'clerks': 'Oxblood', 'watch': 'Oxblood', 'watch_top': 'Oxblood', 'watchfine': 'Oxblood',
    'watchfine_top': 'Bronze', 'shrinefine': 'Bronze',
    'temple': 'Sacral', 'templew': 'Sacral', 'shrine': 'Sacral', 'crossroads': 'Sacral',
    'baths': 'Apricot', 'bathdry': 'Apricot', 'bathfire': 'Apricot', 'bathers': 'Apricot', 'largeBaths': 'Apricot',
    # Where the water comes from, the roof is that of the baths.
    'well': 'Apricot', 'wellfine': 'Apricot', 'fountainfine': 'Apricot',
    'conduit': 'Apricot', 'aqspring': 'Apricot', 'aqtower': 'Apricot',

    **dict.fromkeys(('hall', 'hallsite', 'hallyard', 'hallraw', 'hallwing', 'hallround', 'hallupper'), 'Chalk'),
    'thsite': 'Rose', 'thwall': 'Rose',
    'domus': 'Court', 'domus porch': 'Porch', 'domus hall': 'Hall', 'domussite': 'Porch',
    'walk': 'Terracotta', 'homesite': 'Terracotta', 'ruinhome': 'Terracotta',
    **dict.fromkeys(('gwall', 'pwall', 'wallpost', 'gatearch'), 'Terracotta'),

    # The second level has the clay of the town house in domus.py.
    'elite/1': 'Rosso', 'elite/3': 'Wine', 'elite/4': 'Palace',

    # The temples in gods.py.
    'god_jupiter': 'Terracotta', 'god_minerva': 'Smoked', 'god_venus': 'Shell', 'god_mercury': 'Madder',
    'god_vulcan': 'Umber', 'god_diana': 'Smoked', 'god_hercules': 'Apricot', 'god_portunus': 'Harbour',

    'farmhouse': 'Farm', 'forester': 'Chestnut', 'pighut': 'Straw', 'fold': 'Straw', 'landing': 'Straw', 'goldyard': 'Straw',
    # The port, the slip, the gate inn and the shore, see water.py.
    'port': 'Smoked', 'port shed': 'Plank', 'port office': 'Oxblood', 'slip': 'Bark', 'wharf': 'Plank', 'wharf store': 'Bark',
    'gateinn': 'Amber', 'gateinn stable': 'Shingle', 'gateinn weigh': 'Umber',
    'shorehut': 'Straw', 'sauceyard': 'Umber', 'brickyard': 'Straw',
    # Walls, shops and yards of war, and the shed of the warships, see war_things.py and warships.py.
    'towngate': 'Madder', 'towntower': 'Oxblood', 'warsmithy': 'Sooty', 'shieldshop': 'Sunpale', 'armoury': 'Terracotta', 'surgeon': 'Buff',
    'drillfield': 'Bark', 'horseyard': 'Farm', 'engineyard': 'Plank', 'shipshed': 'Smoked',
    # The wooden porch of the farmhouse, and the potter's shed.
    'porch': 'Shingle',
}

ROOFS['sauceyard'] = 'Straw' # reed from the marsh, so that nobody takes it for a store


def straw():
    """Palette numbers of thatch, reed and shingles, on which snow lies thin. No tile has one of these colours."""
    yellow = {i for i, (r, g, b, a) in enumerate(_PALETTE) if a == 255 and r*.755 < g < r and b < g*.73}
    grown = {'shake', 'plank', 'rush', 'straw'}
    rough = {i for name, steps in RAMPS.items() if FAMILIES[name].get('make') in grown for i in steps}
    tiles = {i for name, steps in RAMPS.items() if FAMILIES[name].get('make') not in grown for i in steps}
    return sorted((yellow | rough) - tiles)


def family_of(name, stage=1, variant=0):
    """None where the table says nothing: those buildings keep their own clay."""
    name = name.removesuffix('_burns')
    found = ROOFS.get(f'{name}/{stage}', ROOFS.get(name))
    return found[variant % len(found)] if isinstance(found, tuple) else found


def repainted(name):
    """A roof with a ramp takes its own light, not that of the clay before it."""
    return 'ramp' in FAMILIES.get(family_of(name), ())


def owner(key):
    """The family of a material such as tileHoneyRoll."""
    for part in ('Pan', 'Roll', 'Cap', 'Worn'):
        family = key.removeprefix('tile').removesuffix(part)
        if key == f'tile{family}{part}' and 'ramp' in FAMILIES.get(family, ()):
            return FAMILIES[family].get('cap', family) if part == 'Cap' else family


_PALETTE = json.loads(Path(__file__).with_name('detail_palette256.json').read_text())
_SLOT = {bytes(c[:3]).hex(): i for i, c in enumerate(_PALETTE) if c[3] == 255}
RAMPS = {name: tuple(_SLOT[step] for step in sorted(look['ramp'].split(), key=lambda h: sum(bytes.fromhex(h))))
         for name, look in FAMILIES.items() if 'ramp' in look}

# Puts all sprites on a few large sheets. Use: python3 art/pack.py SPRITES GROUND OUT
# The sheets are WebP without loss: a fifth smaller than PNG. Pictures of one model lie beside each other, and shades have sheets
# of their own, because the same pixels near each other cost little. A sheet holds no colours but numbers: grey of the place
# in palette.json. So a pixel takes one byte on the graphics card in place of four, see src/view/sheetBatcher.ts.
import sys, os, glob, json, re, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reduce import crop, COLOURS
from sizes import figure_box
# Pictures that only some towns need have sheets of their own, and the page reads those when such a town opens: see
# src/view/art.ts. All others are "town". The first theme that fits counts. The names are those of aqueduct.py, fire.py, bridges.py, handsome.py and beauty.py.
THEMES = {
    # Walls, gate, tower, fence and what is raised against them, see war_things.py. Only a town that arms itself needs any of these four.
    'walls': r'wall(_|corner_|step_|end_|mark_|site_|hole_)|town(gate|tower)_|gate(wing|site)_|tower(guard|site)_|palisade(_|site_|sod_|sitesod_)|fence(gate(_|site_|sod_|sitesod_)|wing_)|siegeladder_|ladderfall_|P(ballista|onager|ram)(_[a-z]+)?_',
    # Warships, their slip and their shed, see warships.py. Before 'port', which takes every other hull on the slip.
    'warships': r'ship(shed|site)_|shed(ship|site)_|slip_(trireme|liburna|guardboat)_|P((wake|mast)_)?(trireme|liburna|guardboat|raidboat)_',
    # Horses, riders and their yard, see horses.py.
    'horses': r'horse(yard|site)|P(horse[BC]?|riderhorse|farmhorseB?|roadriderB?|(shield_)?rider|breeder|mare)_',
    # Men in arms, their shops and yards, see soldiers.py and war_things.py.
    'war': r'(surgeon|warsmithy|smithysite|shieldshop|shieldsite|armoury|drillfield|signaltower|engineyard)|(armoury|drill|signal|engine)site_|yardwork_|P(shield_|old_|roll_|pack_|helm_)?(levy[BC]?|roadman[BC]?|valleyman|(road)?slingerB?|peltast|archer|spearman|soldier[BC]?|veteran|officer|signman|scout|carry)_|Pcamp',
    # The brewer of Comum, his house and his beer, see beer.py. No other map needs them.
    'beer': r'brewhouse|food_tap|(store|pile)_beer_|P(brewer|beermule|boatman[ABC]|petronius|(cart|cartless|carrier|piece)_beer)_',
    # Who washes gold from the stream at Comum, see gold.py.
    'gold': r'gold(yard|fire)_|Pgold\w+_',
    # Vines, olive trees, their presses, and wine and oil wherever they lie, see groves.py.
    'groves': r'wine(row|hill|press|lids|tread)|oil(tree|soil|pick|bench|press|sweep)|food_jars|home4_lamp|(store|pile)_(wine|oil)_|P(vintager|gleaner|oilreach|grapebearer|olivebearer|(cart|cartless|carrier|piece)_(wine|oil))_',
    # Farmhouses with the crops around them, see fields.py.
    'fields': r'plot(wheat|barley|millet|beans|vegetables)_|(pile|granary)_barley_|P(cart|cartless|carrier|piece)_barley_|shocks|farmhouse|yard_|treadpump|P(fieldhoe|armful)_',
    # Water in the fields, see garden.py. Only a free town that may dig needs it.
    'water': r'fieldtrough|fieldplanks|(pile|granary)_vegetables',
    # Stone, see stone.py: what all four rocks share, and then one theme for each rock, because a map has only one or two of them.
    'stone': r'quarry(yard|crane|green|turf|sod)|banksod|quarry(rock|blocks)0_\d_0_\d_s$|stone(low|high|pier|deck|wall|ramp)|centre|saq|Psledge',
    **{f'stone{k}': rf'(quarry(floor|rock|blocks|load)|stonebank|store_stone|pile_stone|Poxload_stone){k}_' for k in range(4)},
    'aqueduct': r'aq[a-z]+_',
    # The clearing and the yard of a town that cuts its rock from the land, see hewing.py and pit.py.
    'pit': r'hew(yard|block|lift|stage)_|(wood|old)cut_|falling(oak)?_|loose_|pit(ladder|wedges)_|P(hewer[AB]|oxled|oxrest|oxcart_drag|oxload_great\d|pitpick|pry)_',
    # A town builds it late and once, see coin.py.
    'mint': r'mint_',
    # The house of a family that pays for the town, and the covered walk that it gives, see domus.py.
    'patron': r'domus|walk_',
    'large': r'hall|largeBaths|bath(dry|fire|ers)|ruin5|ash5|P(weigher|seller|fishwife|bather|stoker)', # the market hall and the large baths, see halls.py
    # Who builds the great works, and with what: see bricks.py. Before the fire, or the flames of the yard go there.
    'bricks': r'brickyard_|camp_|(store|pile)_(brick|bronze)_|P(masters|(cart|cartless|carrier|piece)_(brick|bronze))_',
    # The money system, see clerks.py. Before the fire, or the flames of the house go there.
    'clerks': r'clerks_|Pclerk(_stand)?_',
    'silver': r'(store|pile)_silver_|P(cart|cartless|carrier|piece)_silver_',
    'fire': r'\w+_burns_|ruin|ash\d|tent_|smoke_|haze_|P(bucket|splash|hook|lookup|sits)',
    'theatre': r'th(seats|shade|site|moss|arches|stage|screen|wall|statue|plank|chair)_|troupecart_|propdoor_|P(seated[01]|lawn[01]|mime|tragic|comic|piper|reader|troupe|rowsweeper|warmcat|playchild\w*)_', # see theatre.py and troupe.py
    'gods': r'god(_|site|altar_|feast_)|P(priest|priestess)(_stand)?_', # the eight temples and who serves them, see gods.py
    # The port, the yard with its ships, and who works there, see water.py.
    'port': r'port(crane|wet|corner|foam)?_|pier_|breakwater_|slip(foot|foam)?_|wharf(stage|low|steps|crane)?_|P(coaster|grainship)_|P(coaster_(full|pier|rig)|grainship_anchor|adze|pegs|tarbrush|sawpair|launchpull[BC]?|amphora_porter|portclerk)_',
    'shore': r'pans_|oysterbed_|weir_|shorehut_|sauceyard_|shoalthin_|stir_|P(wade|rake_wade|feel_wade|oyster_wade|castnet|angler|haulnet|panrake|saucestir|salt_basket)_',
    'inn': r'gateinn_|P(pedlar|mulepack|muleled)_',
    # The goods of the shore and the iron in bars, see wares.py.
    'ironbars': r'(store|pile)_iron_|P(cart|cartless|carrier|piece)_iron_',
    'catch': r'(store|granary|pile)_(salt|sauce|shellfish)_|P(cart|cartless|carrier|piece)_(salt|sauce|shellfish)_',
    # Iron from the land, see iron.py.
    'iron': r'iron|oldslag|Piron',
    # The great houses and who lives there, see elite.py and elite_people.py.
    'elite': r'elite(_[a-z]+)?_|P(senator|lady|elder|diner|daughter|steward)(_stand)?_|P(hoop|puppy|client|neighbour|doorkeeper|musician|litter)_',
    # The great works, see great_sheets.py. A town loads one of them only while it stands there, and the kit only while they build.
    'great_kit': r'gwp_',
    **{work: rf'gw[a-z]?_{work}[_-]' for work in ('great_bronze', 'great_temple', 'circus', 'forum', 'amphitheatre', 'great_arch', 'peace_altar', 'fountain_wall', 'lighthouse', 'great_sundial', 'round_tomb', 'library', 'colosseum', 'great_circus')},
    # The teams race in the small circus and in the great one, which needs the sheet of the small one too.
    'circus': r'gw[a-z]?_circus[_-]|Pracer(B)?(dye)?_',
    'free': r'home4|Pmatron|P(viper|fieldmouse|grainkeeper|drawback|startled|sill|castskin|milk|masonseal|silverwolf|smith|stranger|mooring|towline|votive|wetfeet)_|(deck|rail|pier)(low|high|worn)|pier(head|foam)|plank|ferrystage|ramp_|bank|bar_|Praft|herbs|roses|bed(cone|edge|corner)|hedge|clippedbird|topiary|fruitpot|flowerring|arbour|orchard|trough|poolrim|poolcorner|lilies|urn_|[gp]wall_|wallpost|gatepier|gatearch|gbench|benchsit|planetree|kerbtree|treebase|pergola|crossroads|offering|godfigure|trophy|(well|fountain|shrine|watch)fine',
    # What was "town" until 1 January 2027, and is not on the title. See themesOf() in src/view/art.ts for when each of them comes.
    # They stay at the end, so that every other theme takes its names first.
    'lateHomes': r'home3|homesite_[34]_',
    'temple': r'temple_[1-4]_|temple_5_\d_[123]|templew_[1245]_|templebay_',
    'oldFarms': r'farm_[134]_|farm_dry_|beans_|wheat_[13]_',
    'river': r'quay_|landing_|P(barge|ship)_',
    'later': r'baths_|weaver_|watch_|PwatchmanB?_|(store|granary)_(wool|cloth)_|P(cart|cartless|carrier)_(wool|cloth|vegetables)_',
    'soon': r'Poxcart_|site[123]_|homesite_|home2_[134]_|family_[23]_|conduit_[24]_|kiln_2_|bakery_2_|pighut|fold|granary_(beans|fish|pork)_|Pcarrier_|P(cart|cartless)_(beans|bread|clay|fish|pork|wood)_|P(pigboy|shepherd|netB?|boat|ploughB?|farmer[BC]|sack[BC]|potwoman|potmanB?|foodmanB?|foodwoman|fisher|bind|cut|weed|chop|nurse|sow|prune|ferryman|pour)_',
}
# The land of the north, see docs/plan/44-the-pictures-of-the-north.md: its woods, its ground, its animals, the few works that only it has and
# who serves them. It counts before every other theme, because a burning tannery belongs to no town of Italy.
NORTH = r'n(tanner|cheese|byre|brewhouse|long|oak|willow|hazel|young|shoot|stump|grove|edge|falling|under|logroad|pool|litter)(_|$)|beech_|alder_|(store|pile)_hides_|(granary|pile)_cheese_|P(cart|cartless|carrier|piece)_(hides|cheese)_|Pn(beaver|calf|cow[ABC]|cowherd|dairy|goose[ABC]|tannerman)_'
# Homes and people that rest. In the north too people build Roman homes and dress as Romans (the owner, 2 January 2027). The pictures stay here
# for a later land, and tools/neededSheets.ts leaves their sheets out of every page.
REST = r'n(plot|homesite|home\d\w*|strip|stone)(_|$)|P((seated|lawn)[01]_)?n(boy|bride|child|cold|girl|goosewoman|man|mother|oldman|roman|romana|smallholder|veteran|woman|baker|builder|buyer|farmer|fisher|foodwoman|mover|potman|watchman|woodcutter)_'
# Their sheets come last, so that no other sheet gets a new number.
FAR = {'north': NORTH, 'northRest': REST}
THEMES.update(FAR)
# The page never shows these. What stands before a door is hidden from behind, a line for the washing always hangs along the wall,
# reeds take only the shade of their first picture, and lilies and the bushes of a mountain have none.
UNSEEN = r'(door|beside|tools|trestle)_1_\d+_[12](_s)?$|washing_1_\d_[03](_s)?$|(reeds_2_\d_0|lilies_\d_\d_0|(deco|plant)_1_3_0)_s$'
# A town can have any of these without the others. So a picture that one of them shares with another theme lies in "town", which is always there.
ALONE = {'lateHomes', 'temple', 'oldFarms', 'river', 'later', 'soon'}
def far(n): return next((t for t, names in FAR.items() if re.match(names, n)), '')
def theme(n): return far(n) or next((t for t, names in THEMES.items() if re.match(names, n)), 'town')
# A separate proof may keep the colours themselves. Its sheets have no
# palette.json, so unpack.py can tell them apart from indexed sheets.
direct = '--detail' in sys.argv[4:]
if direct and os.path.exists(sys.argv[3]) and os.listdir(sys.argv[3]):
    raise ValueError('A detail proof needs a new, empty output folder')
src, gr, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); SIZE = 2048; items = []
ground_files = sorted(glob.glob(gr + '/*.png'))
ground_names = {os.path.basename(f) for f in ground_files}
for f in sorted(glob.glob(src + '/*.png')):
    if f.endswith('_o.png'): continue
    # Unpacking can also match a flat pool tile as a model. Only ground.py owns it.
    if os.path.basename(f) in ground_names: continue
    if re.search(r'/store_stone\d_\d_[02]_[03]\.png$', f): continue # seen from the front the three places are alike, so the game moves the picture of the middle one
    if re.search(r'/(home4_[234]|hall(site)?_\d|thshade_\d)_\d_\d\.png$', f): continue # only its shade: the game lays the parts on each other, see handsome.py and halls.py
    if re.search(r'/hewstage_1_0_[03]\.png$', f): continue # from the front it stands behind the men, as it does on the yard
    n = os.path.basename(f)[:-4]; im = Image.open(f)
    if re.match(UNSEEN, n): continue
    if os.path.exists(f[:-4] + '_o.png'): shade = Image.open(f[:-4] + '_o.png'); shade.paste(im, (0, 0), im); im = shade # it carries its own shade
    a, x, y = crop(np.asarray(im))
    if n[0] == 'P': m = re.match(r'P(.+)_(\d+)_0_(\d)$', n); W, H, foot = figure_box(m[1]); n = f'P{m[1]}_{m[2]}_{m[3]}'
    else: # the size in tiles, back from the picture height in render.py. A great work of 9 x 24 has 16.5
        s = (im.height - 190) / 40 if n.startswith('gw') else (im.height - 190) // 40; W, H, foot = im.width, im.height, round(s * 20 + 20)
    if direct and n.startswith('P'): W = im.width  # extra room for a tall walker's shadow
    if n.startswith('pile_'): # a heap has one side and carries its own shade: pile_grain_2
        if not n.endswith('_0_0'): continue  # older caches also have turned vegetable heaps
        shade = Image.open(f[:-4] + '_s.png'); shade = shade.crop(((shade.width - W) // 2, 0, (shade.width + W) // 2, H)); shade.paste(im, (0, 0), im); a, x, y = crop(np.asarray(shade)); n = n[:-4]
    items.append((n, a, W // 2 - x, H - foot - y)) # the anchor: the middle of the building on the ground
for f in ground_files:
    n = os.path.basename(f)[:-4]
    if n == 'land': continue # a warm folder can still hold the old terrain sheet
    a = np.asarray(Image.open(f))
    ax, ay = (a.shape[1] // 2, a.shape[0] // 2) if n.startswith('blob') else (0, 0)
    items.append((n, a, ax, ay))
# Many buildings throw nearly the same shade. In "town", and in each theme that came out of it, a shade takes the picture of another
# one when, beside its own building, at most one pixel of twenty differs. It is always compared with one that is kept, so that small steps never add up.
ALIKE = .05; kept = {}; at = {n: i for i, (n, *_) in enumerate(items)}
if len(at) != len(items):
    from collections import Counter
    raise ValueError(f'Duplicate sprite names: {[n for n, count in Counter(item[0] for item in items).items() if count > 1]}')
def differs(i, k): # what somebody sees of shade i, and of shade k in its place: the part of the pixels that is not the same
    all_ = [items[j][1:] for j in (i, k, at[items[i][0][:-2]])]; left, top = max(x for _, x, _ in all_), max(y for *_, y in all_)
    three = np.zeros((3, top + max(a.shape[0] - y for a, _, y in all_), left + max(a.shape[1] - x for a, x, _ in all_), 4), np.uint8)
    for m, (a, x, y) in enumerate(all_): three[m, top - y:top - y + a.shape[0], left - x:left - x + a.shape[1]] = a
    seen = three[2, ..., 3] == 0; return ((three[0] != three[1]).any(-1) & seen).sum() / max(1, ((three[:2, ..., 3] > 0).any(0) & seen).sum())
for i, (n, a, ax, ay) in enumerate(items):
    own = theme(n)
    if not n.endswith('_s') or own not in ALONE | {'town'} or a.size < 400 or n[:-2] not in at: continue
    near = [k for dy in range(-3, 4) for dx in range(-3, 4) for k in kept.get((own, a.shape[0] + dy, a.shape[1] + dx), [])]
    same = min(((differs(i, k), k) for k in near), default=(1, 0))
    if same[0] <= ALIKE: items[i] = (n, *items[same[1]][1:])
    else: kept.setdefault((own, *a.shape[:2]), []).append(i)
# Snow samples one texel for every 2x2 square. An odd move on the sheet
# otherwise changes the outline of snow even on a completely unchanged shop.
# Pin the anchor to its old grid and keep the usual empty pixel between crops.
with open(os.path.join(os.path.dirname(__file__), 'roof_grid.json')) as file:
    roof_grid = json.load(file)


def snow_offset(name, ax, ay):
    if name not in roof_grid:
        return None, None
    gx, gy = roof_grid[name]
    return (gx - ax) % 2, (gy - ay) % 2


# Identical tiles can still need different 2x2 grids under their snow.
# Only share a crop when both anchors allow the same sheet position.
keys = {}
uniq = []
for i, (n, a, ax, ay) in enumerate(items):
    # Nor do the north and the south share one: then a town in Italy would read a sheet of the north, or the other way round.
    key = (a.shape, a.tobytes(), snow_offset(n, ax, ay), far(n))
    first = keys.setdefault(key, i)
    uniq.append(a if first == i else None)
    items[i] = (n, a, ax, ay, first)


def beside(n): # the same view of one model with all its stages and layers
    m = re.match(r'(.+?)((?:_\d+)*)(_s)?$', n); numbers = [int(v) for v in m[2].split('_') if v]
    model = re.sub(r'^(home\d)s$', r'\1', re.sub(r'_(burns|cloth|fire|work|cover|weeds)$', '', m[1])); return model, numbers[-1:], numbers[1:-1], numbers[:1], m[1]
def kind(a): # 0 = every pixel is clear or full, 1 = a picture with its shade inside, 2 = only shade
    soft = ((a[..., 3] > 0) & (a[..., 3] < 255)).any(); return 0 if not soft else 1 if (a[..., 3] == 255).any() else 2
HIGH = 48 # heights that share a shelf
last = ['town', *THEMES]; users = {} # a picture that two themes share belongs to the first
for n, *_, k in items: users.setdefault(k, set()).add(theme(n))
needed = {k: 0 if len(own) > 1 and own & ALONE else min(map(last.index, own)) for k, own in users.items()}
group = lambda i: (needed[i], kind(uniq[i]))
def stage(n): # the shades of a great work lie together by stage: one stage shows from four sides, and the card holds only the sheets of that one
    m = re.match(r'gws_\D+_(\d+)', n); return int(m[1]) if m else 0
order = sorted((i for i, a in enumerate(uniq) if a is not None), key=lambda i: (group(i), stage(items[i][0]), -(-(-uniq[i].shape[0] // HIGH)), beside(items[i][0]))); pos = {}; sheets = []; shelves = []; themes = []


def align(start, parity):
    return start if parity is None else start + (parity - start) % 2


for i in order:
    h, w = uniq[i].shape[:2]; g = group(i)
    name, _, ax, ay, _ = items[i]
    px, py = snow_offset(name, ax, ay)
    if max(h, w) > SIZE: raise ValueError(f'{items[i][0]} exceeds {SIZE}px')
    for sh in shelves:
        if sh['g'] != g or not h <= sh['h'] <= h + HIGH: continue
        x, y = align(sh['x'], px), align(sh['y'], py)
        if x + w <= SIZE and y + h <= sh['y'] + sh['h']: break
    else:
        s = next((k for k, v in enumerate(sheets) if themes[k] == g and align(v, py) + h <= SIZE), None)
        if s is None: sheets.append(0); themes.append(g); s = len(sheets) - 1
        x, y = align(0, px), align(sheets[s], py)
        if x + w > SIZE or y + h > SIZE: raise ValueError(f'{name} does not fit its snow grid')
        sh = {'s': s, 'y': y, 'h': h, 'g': g}; sheets[s] = y + h + 1; shelves.append(sh)
    pos[i] = (sh['s'], x, y); sh['x'] = x + w + 1
look = {tuple(c): i for i, c in enumerate(COLOURS)}
# The gutter follows a shelf. The final shelf needs no gutter at the bottom of the PNG.
# Nothing lies to the right of the widest shelf. Empty columns there cost no bytes in the file, and a byte each on the graphics card.
widths = [min(SIZE, max(sh['x'] for sh in shelves if sh['s'] == s) - 1) for s in range(len(sheets))]
big = [np.zeros((h - 1, w, *((4,) if direct else ())), np.uint8) for h, w in zip(sheets, widths)]
pack = lambda c: (int(c[0]) << 24) | (int(c[1]) << 16) | (int(c[2]) << 8) | int(c[3]); ks = np.array(sorted(pack(c) for c in look)); vs = np.array([look[c] for c in sorted(look, key=pack)])
for i, (s, x, y) in pos.items():
    if direct:
        a = uniq[i]
        big[s][y:y+a.shape[0], x:x+a.shape[1]] = a
        continue
    a = uniq[i].astype(np.int64); q = (a[..., 0] << 24) | (a[..., 1] << 16) | (a[..., 2] << 8) | a[..., 3]; j = np.searchsorted(ks, q); assert (ks[np.minimum(j, len(ks) - 1)] == q).all(), items[i][0]; big[s][y:y+a.shape[0], x:x+a.shape[1]] = vs[j]
for old in glob.glob(out + '/sheet*.*'): os.remove(old)
def save(im, s): # and look whether all of it comes back
    p = f'{out}/sheet{s}.webp'; im.save(p, 'WEBP', lossless=True, quality=100, method=6); back = np.asarray(Image.open(p).convert('RGBA')); want = np.asarray(im.convert('RGBA')); assert (back[..., 3] == want[..., 3]).all() and (back == want)[want[..., 3] > 0].all(), p
# Writing a sheet as small as possible takes seconds, and the library works outside Python's lock: four at a time.
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(4) as pool: list(pool.map(lambda s: save(Image.fromarray(big[s]) if direct else Image.fromarray(big[s]).convert('RGB'), s), range(len(big))))
table = {n: [*pos[k], a.shape[1], a.shape[0], ax, ay] for n, a, ax, ay, k in items}
json.dump(table, open(out + '/sprites.json', 'w'), separators=(',', ':')); json.dump([last[g] for g, _ in themes], open(out + '/sheets.json', 'w'))
if not direct: json.dump(COLOURS, open(out + '/palette.json', 'w'), separators=(',', ':'))
print(len(items), 'sprites on', len(big), 'sheets', [b.shape[0] for b in big], sum(os.path.getsize(p) for p in glob.glob(out + '/sheet*.webp')) // 1024, 'KB')

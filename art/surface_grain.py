"""Short, connected strokes in model space. All distances are in nominal game pixels.

Material names are opt-in. A mask of zero is a promise to retain the original
pixel, including cutouts, faces, costumes, animals, signs and cast shadows.
"""
from functools import lru_cache

import numpy as np

# Surface, relief in RGB levels, and the materials that share the same tools.
# Qualify a material when another class reuses its colour for a different object.
# In a house yard, for instance, the goat's horns use the bark pigment.
FINISHES = (
    ('masonry', 17, 'stone stone2 tufa tufaD tufaL travA travB travL travS trav trim ashl ashl2 ashl3 ring ringA ringB aqA aqB aqD sqA sqD rubble brick rawbrick brickD public:lime2 public:sqR public:sqS public:signin public:wetS'),
    ('marble', 10, 'marble marbL marbD marbF ivory scaleLime shell'),
    ('plaster', 9, 'hallW hallR stucco stuccoR stuccoW stuccoY cream ochre lime homeLime daub wash newLime mend weathered runoff paintBase paintRed red band rose'),
    ('paving', 9, 'pave pavingT pavingU gravel trod trodD siteE scuff earth mud soil turf public:dig'),
    ('timber', 16, 'wood woodL woodD woodN woodOiled oak oakD oakL plank timber timberD woodGutterL woodGutterD pole worn public:wet public:cut'),
    ('clay', 13, 'tileA tileB tileC tileD tileMended tileOld tileLime tileMoss mortar mortarL under antef '
                'tilePan_tileA tilePan_tileB tilePan_tileC tilePan_tileD tilePan_under tilePan_mortarL'),
    ('rock', 18, 'rock rockD sandA sandB sandD sandL limA limB limD limL'),
    ('steps', 20, 'seatS seatT seatU seatF'),
    ('awning', 10, 'clothY awn public:linen public:canvas public:canvasD public:linenW'),
    ('wool', 9, 'dyedWool festivalRed'),
    ('bark', 20, 'nature:bark nature:barkL nature:barkG nature:oldbark nature:sunbark nature:planeS'),
    ('timber', 16, 'nature:cut nature:dryStem nature:dryStemD nature:hiveBand nature:reed nature:reedD'),
    ('paving', 10, 'nature:gardenSlab nature:soilD nature:soilL nature:dryfurrow nature:dust nature:oildust '
                   'nature:yardE nature:sodE nature:scree'),
    ('masonry', 18, 'nature:gardenLip nature:gardenCourse nature:potD nature:potT nature:potclay'),
    ('foliage', 26, 'nature:leafA nature:leafB nature:leafC nature:rustA nature:rustB nature:rustL nature:goldL '
                    'nature:pineA nature:pineB nature:pineL nature:oliveA nature:oliveB nature:oliveL '
                    'nature:appleA nature:appleB nature:appleL nature:cypress nature:cypressL '
                    'nature:planeA nature:planeB nature:planeL nature:autA nature:autB nature:autL '
                    'nature:clipA nature:clipB nature:clipL nature:boxA nature:boxB nature:boxL '
                    'nature:weedA nature:weedB nature:weedL nature:brushA nature:brushB nature:brushL '
                    'nature:fern nature:fernD nature:fernL nature:logmoss nature:bladeA nature:bladeL '
                    'nature:vineA nature:vineB nature:vineL nature:rustleaf nature:ochreleaf nature:fading '
                    'nature:lavA nature:lavB nature:lavG nature:lavL nature:santL nature:lily nature:roseA '
                    'nature:silverback nature:silverbud nature:silverspray'),
    ('foliage', 15, 'nature:hayA nature:hayL nature:straw nature:stubble nature:dryBlade nature:reedA '
                    'nature:reedB nature:reedL nature:blade nature:bent nature:sprout nature:sproutD '
                    'nature:sproutL nature:wheat nature:wheatD nature:wheatL nature:ear nature:chaff '
                    'nature:beans nature:beanL nature:beansL nature:cabbage nature:cabbageL nature:leek '
                    'nature:lettuce nature:lettuceL nature:oat nature:seed nature:silk nature:husks'),
    ('water', 13, 'water waterS poolW aqW glass glassD public:mudwater'),
    # The homes have separate tile pans and caps. Their real edges need
    # less relief than a continuous slope. The coarse reed needs more.
    ('clay', 9, 'home:tileA home:tileB home:tileC home:tileD home:tileMended home:tileOld home:tileLime home:tileMoss '
                'home:tilePan_tileA home:tilePan_tileB home:tilePan_tileC home:tilePan_tileD home:tilePan_under home:tilePan_mortarL'),
    ('masonry', 18, 'home:cutBase home:burnt home:clay'),
    ('plaster', 9, 'home:panelBlue home:panelRed home:panelGreen home:panelLime home:straw2 home:friezeR '
                    'home:friezeB home:friezeG home:roomR home:lime2 home:fresco'),
    ('earth', 17, 'home:earth home:dig home:lawn home:ashA home:ashL home:ashD'),
    ('timber', 21, 'home:reed home:reedD home:reedTip home:binding home:char home:charL'),
    ('timber', 16, 'home:cut home:jamb home:shutter home:shutB home:shutG home:blue home:green home:wine'),
    ('awning', 10, 'home:canvas home:canvasD home:linen home:shadeBlue home:shadeMadder home:shadeLeaf'),
    ('wool', 9, 'home:clothB home:clothR home:clothG home:clothY home:rug'),
    ('foliage', 13, 'home:leafA home:leafB home:leafC home:cypress home:cypressL home:sprout home:sproutD home:sproutL '
                    'home:vineA home:vineB home:vineL home:autB home:autL home:oliveA home:oliveB home:oliveL'),
    # Tool marks on stock and the surfaces that carry it. Keep each pigment
    # local to the works. Several double as costume or animal colours elsewhere.
    ('plaster', 11, 'works:cream2 works:lime2 works:fired_daub works:lime works:cream works:ochre works:daub'),
    ('masonry', 21, 'works:fired_brickD works:basalt works:brick works:brickD works:stone works:stone2 '
                    'works:cent works:centD works:limT works:tufT works:tufF works:tufM works:limF works:limL '
                    'works:limM works:sanL works:sanF works:sanM works:sanT works:chalkBed works:chalkCut bkWall bkRim bkStone'),
    ('marble', 11, 'works:marF works:marM works:marL'),
    ('paving', 10, 'works:gravel works:earth works:soil works:pave works:sand works:dust works:yardE '
                   'works:dryfurrow works:worksDust works:ashDust works:chalkDust works:mud works:mudD '
                   'works:scuff works:wallow works:sodG works:dig works:chips bkSand'),
    ('rock', 22, 'works:bank works:bankL works:bankD works:oldClay bkHeap bkWet bkClayL'),
    ('timber', 19, 'works:shingle works:shingleD works:cask '
                   'works:cut works:cane works:tar works:hull works:hullL works:oiled works:plankEnd bkPost bkPlank'),
    ('bark', 21, 'works:reed works:reedD works:thatch works:thatchD works:straw works:hay works:haulLog bkThatch bkStraw works:wetReed works:wetReedL'),
    ('clay', 13, 'works:clay works:samian works:oiljar works:bread works:potD works:potT works:fish works:fishL works:fat works:ham bkA bkB bkC bkDry bkBar bkBarD bkBarL works:sauceP works:sauceC works:barA works:barB works:barF'),
    ('wool', 9, 'works:wool works:woolD works:sack works:flour works:oat works:wheat works:linen'),
    ('awning', 10, 'works:clothB works:clothG works:clothR works:canvasD works:sail works:sailR '
                   'works:linenW works:stripBlue works:stripRed works:stripGold works:lagoon works:selvedge bkCloth bkClothD bkHide bkHideD'),
    ('foliage', 16, 'works:beans works:beansL works:leek works:leekW works:cabbage works:cabbageL '
                    'works:lettuceL works:gourd works:oliveA works:oliveB works:vineA works:vineB '
                    'works:clipA works:clipB works:clipL works:sprout works:sproutL works:sproutD'),
    ('water', 12, 'works:mudwater works:pailWater works:wort works:juice'),
    ('wool', 9, 'nature:gatherLinen nature:gatherStripe'),
    # River stone keeps the tool cuts, even where spray darkens its surface.
    # Split deck planks and burnt timbers have a deeper grain than joinery.
    ('masonry', 28, 'public:ashl public:ashl2 public:ashl3 public:ashD public:ringDamp public:burnt'),
    ('timber', 26, 'public:timber public:timberL public:worn public:cent public:centD public:char public:charL'),
    ('earth', 30, 'public:ashA public:ashL public:siteAsh'),
    ('vault', 24, 'rib vault vaultD vaultB vaultL vaultJoint'),
    # The loads of packed.py.
    ('clay', 13, 'works:jarW works:jarO works:jarOD works:dishL'),
    ('wool', 9, 'works:baleA works:baleB works:baleC'),
    ('bark', 21, 'works:pad works:earB works:earBD works:tray'),
)
MATERIAL = {key: i for i, (_, _, keys) in enumerate(FINISHES, 1) for key in keys.split()}


# The close-grained faces wear smooth away from their edges.
SMOOTH = np.array([False] + [family in ('plaster', 'marble', 'paving', 'awning', 'wool')
                             for family, _, _ in FINISHES])


def marks(kind, xyz, normal):
    """Sun catches the high side of a cut. Its low side keeps a short shadow."""
    x, y, z = xyz.T
    nx, ny, nz = normal.T
    level = abs(nz) > .71
    u = 40*np.where(level, x, np.where(abs(nx) > abs(ny), y, x))
    v = np.where(level, y*40, z*49)
    sin, cos, tau = np.sin, np.cos, 2*np.pi
    # Slab and course boundaries continue across adjacent parts of a wall.
    row = np.floor(v/6)
    along = u+5.25*(row%2)
    joint = (np.minimum(v%6, along%11) < .64)
    cut = sin(tau*(along*.24 + v*.10) + .52*sin(v*.87))
    facets = cos(tau*(v*.18 - u*.085) + .54*sin(u*.55))
    tooth = sin(tau*(u*.27 + v*.09) + sin(u*.45 - v*.25))
    colour = np.zeros(len(kind))
    for k, (family, strength, _) in enumerate(FINISHES, 1):
        mask = kind == k
        if not mask.any():
            continue
        if family == 'masonry':
            # Dressing runs from the centre of one block towards its edge.
            grain = .82*cut + .59*facets + .45*tooth + np.where(joint, -.91, .16)
        elif family in ('marble', 'vault'):
            # Thin, broken veins run through the block. The ribs have their own row.
            vein = .83*u + .35*v + 1.4*cos(v*.38+u*.16)
            grain = sin(vein)*(.75+.48*cos(.82*v-.25*u)) + .29*facets
        elif family == 'plaster':
            # Runoff under sills. Long axis vertical, with gaps as the wash dries.
            wash = 1.62*u + .47*sin(.35*v+.26*u)
            grain = sin(wash)*(.91+.55*cos(.78*v+.38*sin(u))) + .24*facets
        elif family == 'paving':
            # Gravel collects against a joint, wheels polish the face.
            edge = np.minimum(abs((v+3)%6-3), abs((along+5.5)%11-5.5))
            grain = (.8*cut+.66*facets)*np.clip(1.58-.45*edge, .4, 1.3)
        elif family == 'earth':
            grain = .78*tooth + .57*cut + .68*facets + np.where(joint, -.57, .13)
        elif family == 'timber':
            across = np.where(level, y*40, u)
            length = np.where(level, x*40, v)
            grain = 1.13*sin(across*1.95+.66*sin(length*.49+across*.39)) + .43*cut + .32*facets
        elif family == 'clay':
            # Narrow ridges catch light on the two lips of each pan.
            grain = .88*tooth + .69*cut + .44*facets + .21*sin(49*z+u)
        elif family == 'rock':
            bed = z*49+.17*u+.8*sin(.69*u)
            grain = .9*sin(2.07*bed) + .71*facets + .53*tooth
        elif family == 'steps':
            # Concentric theatre steps. Saw cuts radiate from the orchestra.
            radius = np.hypot(x, y)
            arc = np.arctan2(y, x)*np.round(radius/.2)*8
            nose = np.cos(tau*(radius-.92)/.2)
            grain = .64*sin(arc*2.15+.77*nose) + .74*facets + .62*cut + .34*nose + .45*tooth
        elif family in ('awning', 'wool'):
            grain = sin(1.81*u+.21*sin(v))*(.84+.54*cos(.81*v)) + .27*sin(1.45*v)
        elif family == 'bark':
            # Long fissures follow the trunk, breaking up at the fork.
            ridge = 2.4*u + .72*sin(.46*v + .62*u)
            grain = sin(ridge) + .4*sin(2*ridge + .27*v)
        elif family == 'foliage':
            # A folded leaf has a light lip above a darker face. Use the
            # orientation of the actual leaf, independent of the camera.
            grain = (abs(nz)-.5)*1.3 + .72*sin((x+y)*72 + z*117) + .43*cos((x-y)*96)
        elif family == 'water':
            grain = .85*sin((x-y)*91 + 1.6*sin((x+y)*26)) + .61*cut + .35*tooth
        colour[mask] = strength*grain[mask]
    limit = np.where(kind == MATERIAL['sandA'], 32, np.where(kind == MATERIAL['awn'], 26, 22))
    return np.clip(np.rint(colour), -limit, limit).astype(np.int8)


def field(tags, visible, lit, xyz, normal, *, owner=None):
    """Build the same small input from Blender hits or a flat tile's local axes."""
    ids = np.asarray([MATERIAL.get(f'{owner}:{k}', MATERIAL.get(k, 0)) for k in tags], np.uint8)
    kind = ids[visible]
    relief = np.zeros_like(visible, np.int8)
    on = visible != 0
    relief[on] = marks(kind[on], xyz, normal)
    # Grain on cut stone can run between blocks, but each material keeps
    # its own mean sunlight, including a replacement block of a different tone.
    return dict(kind=kind, relief=relief, sun=lit != 0, material=visible)


def paving(image):
    """Use the same model coordinates on an 80 by 40 isometric paving tile."""
    visible = (image[..., 3] == 255).astype(np.uint8)
    y, x = np.where(visible)
    across, down = (x+.5-40)/80, (y+.5-20)/40
    xyz = np.column_stack((across+down, across-down, np.zeros(len(x))))
    return field(['', 'pave'], visible, visible, xyz, np.broadcast_to([0, 0, 1], xyz.shape))


@lru_cache(maxsize=1)
def ramps(palette, lab):
    """Nearest tone at each offset. Keep the warm and cool colour axes close."""
    rgba = np.asarray(palette)
    rgb = rgba[:, :3].astype(float)
    slots = np.flatnonzero(rgba[:, 3] == 255)
    value = rgb.mean(1)
    chroma = lab(rgb)[:, 1:]
    diff = np.sum((chroma[:, None]-chroma[slots])**2, axis=2)
    result = np.empty((len(rgba), 65), np.uint8)
    for i in range(-32, 33):
        err = (value[:, None]+i-value[slots])**2 + 225**2*diff
        result[:, i+32] = slots[err.argmin(1)]
    codes = (rgb @ [65536, 256, 1]).astype(np.int64)
    order = np.argsort(codes[slots])
    # A ramp step is the next distinct tone along this pigment's light axis.
    # Palette indices do not run in brightness order, especially on pale walls.
    limits = np.zeros((len(rgba), 2), float)
    for i, ramp in enumerate(result):
        tones = np.unique(value[ramp])
        middle = np.searchsorted(tones, value[i])
        limits[i] = tones[max(0, middle-2)], tones[min(len(tones)-1, middle+2)]
    close = (value >= limits[:, :1]) & (value <= limits[:, 1:])
    return value, result, codes[slots][order], slots[order], (close & close.T).tolist()


def tooling(image, on, kind, material, relief, strength):
    # Keep a broad wall quiet between its actual sills, corners and plinth.
    base = image[..., :3].mean(2)
    edge = np.zeros_like(on)
    for a, b in ((np.s_[:-1, :], np.s_[1:, :]), (np.s_[:, :-1], np.s_[:, 1:])):
        border = (material[a] != material[b]) | (abs(base[a]-base[b]) > 21)
        edge[a] |= border
        edge[b] |= border
    p = np.pad(edge, 1)
    rim = edge | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    smooth = SMOOTH[kind[on]]
    amount = np.where(smooth, np.where(rim[on], .72, .45), .60)
    # Deep recesses have little reflected light to break up.
    delta = strength*amount*relief[on]*np.clip((base[on]-23)/48, 0, 1)
    return np.clip(np.rint(delta), -24, 24).astype(int)


def balance(material, on, sun, before, values, table, delta):
    """Retain the original group if no discrete adjustment respects the light limit."""
    group = material[on].astype(int)*2 + sun[on]
    light = values[before]
    count = np.maximum(1, np.bincount(group))
    target = np.bincount(group, weights=light)/count
    bias = np.zeros_like(target)
    result = before.copy()
    best = np.maximum(.001, .03*target)
    for _ in range(5):
        offsets = np.clip(np.rint(delta+bias[group]), -32, 32).astype(int)
        adjusted = table[before, 32+offsets]
        error = target-np.bincount(group, weights=values[adjusted])/count
        take = (abs(error) < best)[group]
        result[take] = adjusted[take]
        best = np.minimum(best, abs(error))
        if np.max(abs(error)) < .5:
            break
        bias += error
    return result


def strokes(on, material, sun, before, after, values, close):
    """Keep connected runs of two to five pixels on the same material.

    Start at the strongest part of each cut. Grow only along shared sides
    within two ramp steps. Diagonal support alone would keep a checkerboard.
    """
    groups = material[on].astype(int)*2 + sun[on]
    change = values[after]-values[before]
    # The sign separates a ridge from its shadow. The empty border stops
    # a search from crossing a row or wrapping around a sprite.
    label = np.zeros(on.shape, np.int16)
    label[on] = (groups+1)*np.sign(change)
    tone = np.zeros(on.shape, np.uint8)
    tone[on] = after
    stride = on.shape[1]+2
    sides = (-stride, -1, 1, stride)
    pending = np.pad(label, 1).ravel().tolist()
    colours = np.pad(tone, 1).ravel().tolist()
    keep = np.zeros(len(pending), bool)
    y, x = np.where(on)
    starts = (y+1)*stride+x+1
    for start in starts[np.argsort(-abs(change), kind='stable')].tolist():
        side = pending[start]
        if not side:
            continue
        pending[start] = 0
        stroke = [start]
        for pixel in stroke:
            for offset in sides:
                at = pixel+offset
                if pending[at] == side and close[colours[pixel]][colours[at]]:
                    pending[at] = 0
                    stroke.append(at)
                    if len(stroke) == 5:
                        break
            if len(stroke) == 5:
                break
        if len(stroke) == 1:
            continue
        # Leave a gap before the next stroke in a longer vein or wash.
        for pixel in stroke:
            keep[pixel] = True
            for offset in sides:
                if pending[pixel+offset] == side:
                    pending[pixel+offset] = 0

    # Check after palette rounding and pairing. A correction to just one
    # pixel would put the fleck back. Leave a small, unbalanced group alone.
    result = np.where(keep[starts], after, before)
    light = np.bincount(groups, weights=values[before])
    change = np.bincount(groups, weights=values[result]-values[before])
    return np.where((abs(change) <= .03*light)[groups], result, before)

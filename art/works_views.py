"""Names used by the works models, single-view proofs, reduction and snow."""

from sizes import SECOND

# Make room for the tall frame saw beside the forester's cabin. The
# roof, hanging tools and sunlight mask all follow the same wall.
CABIN_SHIFT = -.32

BODIES = (
    'bakery', 'food', 'goods', 'kiln', 'weaver', 'claypit', 'forester', 'granary',
    'store', 'pighut', 'fold', 'landing', 'quay', 'goldyard', 'brewhouse', 'mint', 'winepress',
    'oilpress', 'farmhouse', 'yard', 'quarryyard', 'hewyard', 'watch', 'watch_top',
    'watchfine', 'watchfine_top', 'hallcourt', 'hallyard', 'hallwing', 'hallround',
    'hallupper', 'hallraw',
)
BURNS = tuple(name + '_burns' for name in (
    'bakery', 'food', 'goods', 'weaver', 'forester', 'granary', 'store', 'pighut',
    'fold', 'brewhouse', 'winepress', 'oilpress', 'yard', 'watch',
))
GRANARY = ('grain', 'bread', 'beans', 'pork', 'fish', 'vegetables', 'barley', 'shellfish', 'cheese')
STORE = ('pottery', 'wood', 'clay', 'wool', 'cloth', 'wine', 'oil', 'beer', 'silver', 'brick', 'bronze', 'iron', 'salt', 'sauce', 'hides',
         'stone0', 'stone1', 'stone2', 'stone3')
LOADS = tuple('granary_' + g for g in GRANARY) + tuple('store_' + g for g in STORE)
HEAPS = tuple('pile_' + g for g in GRANARY + STORE)
LAYERS = (
    'bakery_fire', 'bakery_work', 'bakery_sign', 'food_jars', 'food_tap',
    'kiln_fire', 'kiln_cover', 'kiln_work', 'weaver_sign', 'weaver_work',
    'pighut_pig', 'fold_sheep', 'brewhouse_work', 'mint_work', 'winetread',
    'winelids', 'oilsweep', 'yard_feed_work', 'yard_hone_work',
    'yard_rest_work', 'yard_smoke_work', 'trestle', 'tools', 'hall', 'hallsite',
    'hallsign', 'hallstall', 'hallcloth', 'hewstage', 'hewblock', 'hewlift', 'loose',
    'quarrycrane', 'quarryturf', 'goldfire', 'troupecart',
) + tuple(f'quarry{part}{k}' for part in ('load', 'blocks') for k in range(4))
# These have no historic per-wall light readings. Keep them out of BODIES.
EXTRA = ('family', 'treadpump', 'pitladder', 'pitwedges') + tuple(
    f'quarry{part}{k}' for part in ('rock', 'floor') for k in range(4)
)
NAMES = BODIES + BURNS + LAYERS + LOADS + HEAPS + EXTRA
# The watch and market hall are part of the civic pass. Loose travelling
# figures keep their current light. The four fields share one small shed.
TRADES = tuple(n for n in NAMES if not n.startswith(('hall', 'watch', 'troupe')))
FIELDS = ('farm', 'farm_dry', 'wheat', 'beans')

# Only solid fittings. The moving hands, livestock, flames and signs are separate
# draws. The crane turns, but the lifted stone and lids use fixed coordinates.
SURFACES = frozenset(BODIES + LOADS + HEAPS + (
    'food_jars', 'food_tap', 'kiln_cover', 'troupecart', 'tools', 'trestle', 'hallstall',
    'hallcloth', 'hewstage', 'hewblock', 'hewlift', 'loose', 'winelids', 'quarryturf',
) + tuple(n for n in LAYERS if n.startswith(('quarryblocks', 'quarryload'))))

# A stock picture is a separate draw. It can sit on any shop or in any
# bay. Moving lids, figures and the four hand-painted blocks keep one
# exposure through their whole movement.
STOCK = SURFACES.difference(BODIES, ('winelids','hewblock','hewlift','loose','quarryturf'))

CARGO = GRANARY + tuple(g for g in STORE if not g.startswith('stone'))
BOATS = ('barge', 'barge_full', 'barge_low', 'barge_low_full',
         'boat_row', 'boat_net', 'ship', 'ship_moored')
FREIGHT = (('cart_empty', 'beermule', 'oxcart', 'oxcart_drag', 'merchant', 'troupe') + BOATS
           + tuple(prefix + g for prefix in ('cart_', 'cartless_', 'piece_') for g in CARGO)
           + tuple('carrier_' + g for g in CARGO if g != 'vegetables')
           + tuple(f'carrier_{g}_{SECOND[g]}' for g in CARGO if g != 'vegetables')
           + tuple('oxload_' + g for g in ('grain', 'great', 'stone0', 'stone1', 'stone2', 'stone3')))
PROJECTED = frozenset('P' + name for name in FREIGHT)
# A handoff is drawn as a figure, but only the goods survive the hand cutout.
PIECES = frozenset('Ppiece_' + name for name in CARGO)


def materials(key, tags, points):
    name = key.rsplit('_', 3)[0]
    if name in PROJECTED or name == 'loose':
        import works_freight
        if name == 'loose':
            works_freight.block(points, 0, .066)
            return [t if t.startswith('chalk') else '' for t in tags]
        return works_freight.materials(key, tags, points)
    if name == 'troupecart':
        return [t if t in ('hallR','linenW') else '' for t in tags]
    # The mint's white wool is the cat's bib and paws. Bark also paints
    # livestock elsewhere. Only the cut logs get marks in the works.
    if name == 'mint':
        return ['' if t == 'wool' else t for t in tags]
    if name in ('forester', 'store_wood', 'pile_wood'):
        return ['haulLog' if t == 'bark' else t for t in tags]
    if name in ('pile_cloth', 'store_cloth'):
        dyes = {'blue': 'stripBlue', 'green': 'lagoon', 'wine': 'stripRed', 'yellow': 'stripGold'}
        return [dyes.get(t, t) for t in tags]
    return tags


if __name__ == '__main__':
    import sys
    if '--trades' in sys.argv:
        print(*TRADES, *FIELDS, sep='\n')
    else:
        print(*NAMES, *FREIGHT, sep='\n')

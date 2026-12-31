"""Names shared by Blender, reduction and the home review. One entry per make.sh job."""
BODIES = ('home0', 'home1', 'home1s', 'home2', 'home2s', 'home3', 'home4',
          'home4foot', 'home4mid', 'home4top', 'tent', 'arrive', 'plot', 'homesite', 'ruinhome')
LAYERS = ('home1_roof', 'home2_roof', 'home3_roof', 'home2_cloth', 'home2s_cloth',
          'home3_cloth', 'home4_cloth', 'home4_vine', 'home4_lamp', 'ruinhome_weeds',
          'home0_burns', 'home1_burns', 'home2_burns', 'home3_burns', 'home4_burns')
# The game positions these from the door or the pegs, without a wall mask.
LOOSE = ('door', 'beside', 'washing')
NAMES = BODIES + LAYERS + LOOSE

# The solid tall house only casts shade. Its visible floors, the seasonal
# leaves and the pieces set into the roof each receive their own projection.
SURFACES = {
    'home0': (1,), 'home1': (1, 2), 'home1s': (1, 2),
    'home2': (1, 2, 3), 'home2s': (1, 2, 3), 'home3': (1, 2, 3, 4),
    'home4': (1,), 'home4foot': (1,), 'home4mid': (1,), 'home4top': (1,),
    'home1_roof': (1,), 'home2_roof': (1,), 'home3_roof': (1,),
    'home4_vine': (1, 2, 3), 'ruinhome_weeds': (1,),
    'tent': (1,), 'arrive': (1,), 'plot': (1,), 'homesite': (1, 2, 3, 4),
    'ruinhome': (1,),
}


# Lights on a stacked house distinguish its hidden horizontal cap.
CAP = 4


def sharpen(name):
    # A row of slots or an open scaffold already has sharp edges before
    # reduction. Keep the same setting on every layer of that household.
    if name.startswith('home4'):
        return .34
    if name.startswith('home3'):
        return .42
    if name in ('tent', 'homesite'):
        return .12
    # Gaps between the tile pans and light through the pergola
    # already separate the cottage roof from its garden.
    if name.startswith('home1'):
        return .44
    if name.startswith('home2') or name == 'arrive':
        return .42
    # A shallow cut in bare soil and flaking plaster among the ashes
    # have little shadow to separate the broken edges.
    if name == 'plot' or name.startswith('ruinhome'):
        return .74
    return .58


def body(name, floor):
    # The upper storeys of a tall home4 are stacked. Its solid model only casts a shadow.
    return name in BODIES and (name != 'home4' or floor == 1)


if __name__ == '__main__':
    print(*NAMES, sep='\n')

# How large figures are. render.py and pack.py both read this, so it needs nothing from Blender.
import os
# People, animals, carts and boats are built around a man of .45 units and then made this much larger.
FIGURE = float(os.environ.get('FIGURE', 1.3))
# A living adult is slim and stands 38 pixels high. All poses are written for the older, broader man of 32. So put() stretches
# each model in which somebody stands, with all that is held, and body() makes the head smaller and the trunk narrower.
TALL = 1.25
HEAD = .92
SLIM = .93
# The picture of each figure in game pixels: width, height, and the ground above the lower edge.
BOXES = {'person': (112, 96, 20), 'cart': (144, 124, 44), 'team': (188, 164, 64), 'beast': (56, 52, 18), 'boat': (150, 126, 52), 'barge': (212, 176, 78), 'ship': (252, 260, 92), 'wide': (150, 126, 52), 'grain': (300, 330, 110)}
KINDS = {'cart': 'cart', 'cartless': 'cart', 'viper': 'cart', 'silverwolf': 'cart', 'beermule': 'cart', **{n: 'cart' for n in ('driverA', 'driverB', 'driverC', 'driverD', 'driverE', 'driverF', 'driverG', 'driverH', 'donkeyA', 'donkeyB')}, 'merchant': 'team', 'troupe': 'team', 'litter': 'team', 'plough': 'team', 'oxcart': 'team', 'oxload': 'team', 'oxled': 'team', 'oxrest': 'team', 'barge': 'barge', 'raft': 'barge', 'boat': 'boat', 'ship': 'ship',
         # In and at the water, on the slip and on the road: see water.py.
         'masters': 'team', 'coaster': 'ship', 'grainship': 'grain', **{n: 'wide' for n in ('castnet', 'haulnet', 'rake', 'panrake', 'sawpair', 'launchpull', 'launchpullB', 'launchpullC', 'mulepack', 'muleled')},
         # Engines with their men, and the warships with their wake and mast: see war_things.py and warships.py.
         **{n: 'ship' for n in ('ballista', 'onager', 'ram', 'trireme', 'liburna', 'guardboat', 'raidboat', 'wake', 'mast')},
         **{n: 'beast' for n in ('goat', 'dog', 'warmcat', 'hen', 'sheep', 'shorn', 'lamb', 'pig', 'boar', 'hare', 'deer', 'stag', 'swallow', 'gull', 'dove', 'heron', 'duck')}}
# Each good has a second porter, in the same pose and with the same load: carrier_grain is man B, and carrier_grain_G is man G.
SECOND = {'grain': 'G', 'bread': 'E', 'beans': 'H', 'pork': 'G', 'wood': 'H', 'fish': 'E', 'clay': 'G', 'pottery': 'F', 'wool': 'F', 'cloth': 'E', 'wine': 'G', 'oil': 'E', 'barley': 'F', 'beer': 'H', 'silver': 'G', 'iron': 'H', 'salt': 'F', 'sauce': 'H', 'shellfish': 'F', 'brick': 'H', 'bronze': 'G', 'hides': 'G', 'cheese': 'F'}
def figure_box(name): return BOXES[KINDS.get(name.split('_')[0], 'person')]

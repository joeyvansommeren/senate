# How large figures are. render.py and pack.py both read this, so it needs nothing from Blender.
import os
# People, animals, carts and boats are built around a man of .45 units and then made this much larger.
FIGURE = float(os.environ.get('FIGURE', 1.3))
# The picture of each figure in game pixels: width, height, and the ground above the lower edge.
BOXES = {'person': (72, 80, 20), 'cart': (144, 124, 44), 'team': (188, 164, 64), 'beast': (56, 52, 18), 'boat': (150, 126, 52), 'barge': (212, 176, 78), 'ship': (252, 260, 92)}
KINDS = {'cart': 'cart', 'cartless': 'cart', 'viper': 'cart', 'silverwolf': 'cart', 'beermule': 'cart', **{n: 'cart' for n in ('driverA', 'driverB', 'driverC', 'driverD', 'donkeyA', 'donkeyB')}, 'merchant': 'team', 'troupe': 'team', 'plough': 'team', 'oxcart': 'team', 'oxload': 'team', 'oxled': 'team', 'oxrest': 'team', 'barge': 'barge', 'raft': 'barge', 'boat': 'boat', 'ship': 'ship',
         **{n: 'beast' for n in ('goat', 'dog', 'warmcat', 'hen', 'sheep', 'shorn', 'lamb', 'pig', 'boar', 'hare', 'deer', 'stag', 'swallow', 'gull', 'dove', 'heron', 'duck')}}
def figure_box(name): return BOXES[KINDS.get(name.split('_')[0], 'person')]

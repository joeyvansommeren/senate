# The one table of all models. render.py reads it. To add a model, add it to MODELS in one of these files.
import figures # before hewing and coin: they ask for both tables
import aqueduct, beauty, beer, bricks, bridges, clerks, coast, coin, domus, elite, elite_life, farms, fields, fire, garden, gods, gold, groves, halls, handsome, hewing, homes, iron, land, north, north_homes, north_woods, north_works, plants, signs, sites, stone, theatre, town, war_things, warboats, warships, water, wares, works

# name: (function, size in tiles, floors or pictures, variants)
ALL = {}
for part in (homes, handsome, town, farms, land, plants, works, sites, signs, beauty, bridges, aqueduct, fire, halls, stone, theatre, garden, fields, hewing, coin, groves, beer, gold, domus, water, gods, elite, elite_life, iron, bricks, war_things, warships, warboats, clerks, wares, coast, north, north_homes, north_woods, north_works):
    twice = ALL.keys() & part.MODELS.keys()
    assert not twice, f'{part.__name__}.py uses a name that exists already: {twice}'
    ALL.update(part.MODELS)
# These look the same from all sides, so they are drawn once.
ONE_SIDE = north_woods.ONE_SIDE | north_works.ONE_SIDE | land.ONE_SIDE | farms.ONE_SIDE | fields.ONE_SIDE | garden.ONE_SIDE | plants.ONE_SIDE | beauty.ONE_SIDE | fire.ONE_SIDE | aqueduct.ONE_SIDE | halls.ONE_SIDE | stone.ONE_SIDE | theatre.ONE_SIDE | hewing.ONE_SIDE | groves.ONE_SIDE | beer.ONE_SIDE | iron.ONE_SIDE | bricks.ONE_SIDE | clerks.ONE_SIDE | wares.ONE_SIDE | warboats.ONE_SIDE
# These look the same from opposite sides: only sides 0 and 1.
TWO_SIDES = beauty.TWO_SIDES | aqueduct.TWO_SIDES | stone.TWO_SIDES | theatre.TWO_SIDES | garden.TWO_SIDES | hewing.TWO_SIDES | domus.TWO_SIDES | water.TWO_SIDES | war_things.TWO_SIDES | warships.TWO_SIDES | gods.TWO_SIDES
# These have no picture of their shade.
NO_SHADE = north_works.NO_SHADE | bridges.NO_SHADE | warboats.ONE_SIDE | fire.ONE_SIDE | aqueduct.NO_SHADE | halls.NO_SHADE | stone.NO_SHADE | theatre.NO_SHADE | fields.NO_SHADE | hewing.NO_SHADE | groves.NO_SHADE | coin.NO_SHADE | beer.NO_SHADE | gold.NO_SHADE | gods.NO_SHADE | iron.NO_SHADE | bricks.NO_SHADE | clerks.NO_SHADE | coast.NO_SHADE
def sides(name): return range(1) if name in ONE_SIDE else range(2) if name in TWO_SIDES else (0, 3) if name in aqueduct.FRONT_ONLY | coast.FRONT_ONLY else range(4)

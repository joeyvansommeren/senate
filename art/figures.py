# The one table of all figures: people, work on the spot, animals and boats. render.py reads it.
import animals, beer, boats, bricks, camp, clerks, elite_people, fields, fire, gold, groves, halls, hewing, horses, iron, north_people, people, soldiers, stone, theatre, troupe, war_things, warboats, warships, water, work
from people import put

# name: function(model, p). p runs from 0 to 1 over all pictures of the figure.
FIGURES, FRAMES = {}, {}
for part in (people, work, animals, boats, fire, halls, stone, theatre, troupe, fields, hewing, groves, beer, gold, water, elite_people, iron, bricks, soldiers, horses, camp, war_things, warships, warboats, clerks, north_people):
    twice = FIGURES.keys() & part.FIGURES.keys()
    assert not twice, f'{part.__name__}.py uses a name that exists already: {twice}'
    FIGURES.update(part.FIGURES); FRAMES.update(part.FRAMES)
# In the air: the game puts the shade on the ground by itself.
FLIES = animals.FLIES
# These have no picture of their shade: also the piece in somebody's hands, who throws it already.
NO_SHADE = FLIES | {n for n in FIGURES if n.startswith(('piece_', 'oxload_', 'seated', 'lawn'))} | soldiers.NO_SHADE | horses.NO_SHADE | war_things.NO_SHADE | warships.NO_SHADE | warboats.NO_SHADE
def draw(m, name, p): put(m, FIGURES[name], actor=name, p=p)


def include_visitors():
    # The visit study also contains six unused proofs. Keep those out of
    # the game, and use the same roster for a named render and the rig check.
    import visits
    for name, (draw, frames) in visits.FIGURES.items():
        if name in ('hound', 'drift', 'vapour', 'hearthcake', 'spray', 'coaster'): continue
        FIGURES[name] = draw
        FRAMES[name] = frames
    NO_SHADE.update(visits.UNLIT_FLOOR & FIGURES.keys())

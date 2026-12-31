"""One owner per draw. Blender, colour reduction and roof snow use the same list."""
import home_views
import nature_finish
import public_views
import works_views

OWNER = {}
for group, names in (
    ('home', home_views.NAMES),
    ('works', works_views.NAMES),
    ('nature', nature_finish.NAMES),
    ('public', public_views.NAMES),
):
    for name in names:
        if name in OWNER:
            raise ValueError(f'{name} belongs to both {OWNER[name]} and {group}')
        OWNER[name] = group

# Figure files have a P prefix. make.sh takes the plain name.
FIGURES = dict.fromkeys(works_views.PIECES, 'works')
for name in public_views.FIGURES:
    if name in OWNER or 'P' + name in FIGURES:
        raise ValueError(f'Duplicate draw for {name}')
    FIGURES['P' + name] = 'public'


def body(name, stage):
    """Only solid buildings need direct sunlight measured per surface."""
    return (home_views.body(name, stage) or name in works_views.BODIES or public_views.body(name))


def build(m, name, draw, stage, variant):
    """Use exactly the same geometry for a picture, its light mask and its snow."""
    owner = OWNER.get(name)
    if owner == 'home':
        import home_detail
        home_detail.build(m, name, draw, stage, variant)
    elif owner == 'works':
        import works_detail
        works_detail.build(m, name, draw, stage, variant)
    else:
        if owner == 'public':
            public_views.prepare(m)
        if name in public_views.DEPTH:
            import public_depth
            public_depth.prepare(m, name)
        draw(m, stage, variant)


if __name__ == '__main__':
    for name, owner in OWNER.items():
        if owner != 'home':
            print(name)
    print(*public_views.FIGURES, sep='\n')

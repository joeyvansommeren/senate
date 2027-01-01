"""Set the sun and the local contact shadow together, once per draw."""
import kit
import depth_trial
import public_views
import works_views

# Sky colour, sky strength, sun, and the short shadow beneath an overhang.
LIGHTS = {
    'home': ((.61, .685, .96, 1), .515, 3.65, {}),
    'works': ((.61, .71, .98, 1), .51, 3.91, {}),
    'public': ((.61, .71, .91, 1), .46, 3.68, dict(contact=(.16, .19, .28, 1), distance=.15, falloff=.89)),
    'garden': ((.61, .71, .91, 1), .565, 3.48, dict(contact=(.32, .36, .42, 1), distance=.09, falloff=.79)),
}
# Materials remember their shader. Never lend a shaded wall material to
# the next figure, or the garden's softer contact shade to a stone column.
ordinary = kit._m
caches = {group: {} for group in LIGHTS}


def set_light(sky, sun, name, owner):
    if owner == 'home' or name in ('domus', 'domus_open', 'domussite') or str(name).startswith('elite'):
        group = 'home'
    elif name in works_views.TRADES or name in public_views.SHORE:
        group = 'works'
    elif name in public_views.DEPTH:
        group = 'garden' if name in public_views.GARDEN else 'public'
    else:
        kit._m = ordinary
        sky.inputs[0].default_value = (.62, .72, .95, 1)
        sky.inputs[1].default_value = .62
        sun.energy = 3.3
        return None
    kit._m = caches[group]
    colour, fill, energy, contact = LIGHTS[group]
    sky.inputs[0].default_value = colour
    sky.inputs[1].default_value = fill
    sun.energy = energy
    return contact


def materials(model, contact):
    if contact is not None:
        depth_trial.materials(model, **contact)

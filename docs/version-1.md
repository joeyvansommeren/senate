# What is in Senate

Version 1.0 is of 30 December 2026. The five newest stories came a day later.

## What is in it

- **The potters' story** has five episodes. Cold kiln, Bread before winter, The mark and The second handle lead to The poet does not like noise. What you decide in one comes back in the next.
- **Thirteen scenarios** each have their own people and more than one ending.
- **Four places for a free town**: Arretium, Pisae, Comum and Faesulae, on Calm, Steady or Stern, with four ranks from Vicus to Municipium.
- **What a town lives from**: grain, barley, pigs, sheep, fish, beans, vines and olives, bread and beer, pottery, cloth, clay, wood, stone, gold and coins of its own.
- **What happens to it**: the seasons, snow, a river that rises, wind, fire, visitors, the council, favours, a buyer with a long memory, a family that gives something back, and families that leave when there is no work.

## If something goes wrong

The clock stops and the town stays. "Go on" takes the last good moment. "Save a report", also in Settings, writes a small file without any name that you typed. [debugging.md](debugging.md) says how to play it again.

## How it was proven

- `bun tools/check-all.ts`: about 2,500 tests and all page checks, twice in a row without a red line.
- `bun tools/play-all.ts --places 3`: every episode, scenario, place and level played to its end in the real page, with a save and an opening in the middle.
- Guided towns over twenty years, on each map and level.

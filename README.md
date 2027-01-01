# Senate

A Roman city-builder in isometric pixel art. Draw a street, feed a town, and answer the letters of the people who live there. One file, no account, no internet.

![A town at harvest time](web/media/june.webp)

- **Play:** [senate-seven.vercel.app](https://senate-seven.vercel.app/senate), with a mouse and a large screen.
- **What is in it:** [five episodes, thirteen scenarios and four places for a free town](docs/version-1.md)
- **Add something:** [CONTRIBUTING.md](CONTRIBUTING.md). A story is one text file, so that is the easiest way in.

## Build it

You need [Bun](https://bun.sh).

```sh
bun install
bun run build               # dist/index.html, the whole game, and dist/small, the same in parts
bun web/build.ts            # dist/web, the website around it
```

## Where to change what

| What | Where |
|---|---|
| A price, a distance, a tax | `src/data/buildings.ts`, `homes.ts`, `rules.ts`, `year.ts` |
| A sentence or a name | `src/data/text/` |
| A story | `src/data/scenarios/` |
| A map | `src/data/maps/` |
| How the town works | `src/sim/`. It has no picture and always gives the same result |
| What you see on the map | `src/view/`, the panels `src/ui/` |
| The art | `art/`, made as Python models in Blender |
| The website | `web/` |

`test/golden.test.ts` fails when the rules or their numbers change. If you wanted that, run `GOLDEN=write bun test test/golden.test.ts`.

When the game stops: [debugging](docs/debugging.md).

## Licence

Code [MIT](LICENSE). Pictures, texts, music and stories [CC BY 4.0](LICENSE-ART.md). The libraries inside the game have [their own](THIRD-PARTY.md).

Some comments in the code point to notes in `docs/plan`, `docs/review` or `docs/research` that are not in the public copy.

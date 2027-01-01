# Senate, for every agent that works here

The game had another name until 31 December 2026. `src/boot/oldName.ts` moves what a browser kept under that name, and a town file of that time still opens. Never remove either.

A calm Roman city-builder in isometric pixel art. One offline HTML file. The owner is a designer, not a programmer.

- **Commands:** `bun install`, `bun run build`, `bun test`, `bun run check-page`, `bunx tsc --noEmit`, `bunx biome check .`. Bun only, never npm. No dev server and no visible browser: `tools/shot.ts` and `tools/browser.ts` open a hidden one.
- **Where things are:** rules `src/sim` (no picture, always the same result), numbers `src/data`, every word that a player reads `src/data/text` and `src/data/scenarios`, picture `src/view`, panels `src/ui`, art `art/`.
- **Two forms:** `dist/index.html` is the complete game. `dist/small` is the same game for the website, which fetches a sheet when a town needs it. A sheet that no code names stays out of both: `tools/neededSheets.ts`.
- **What is asked of each kind of work, and the rules that never bend:** [CONTRIBUTING.md](CONTRIBUTING.md). Stories: [docs/guide/write-a-story.md](docs/guide/write-a-story.md). Pictures and panels: [docs/guide/the-look.md](docs/guide/the-look.md).
- **Words:** every new text for a player follows [docs/voice/tone-of-voice.md](docs/voice/tone-of-voice.md). A new building, person, piece, map, event or scenario is not finished before it has its words: name, one line in its panel, its card for the right click (`src/data/text/cards.ts`), and what people say about it.
- **Old games** (Zeus, Emperor, Pharaoh, Caesar) are only a source of rules and feelings. Copy no art, text, names, maps or tables.
- **People who are not free, and other peoples,** are shown honestly and with respect. Never as a tool, a reward or a joke.
- **Git:** one branch, one worktree in `.worktrees/`. Never switch the branch of the main checkout. No tool as a co-author in a commit. Remove a worktree when its work is merged.

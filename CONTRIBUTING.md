# Add something to Senate

You can fix a sentence, write a story, draw a building or change a rule. This page says what is asked of each, and how to check it before anybody else looks.

**Start small.** A word or a repair can come as a pull request at once. For a new rule, building, map or picture style, open an issue first and say it in three sentences: what the player does, what it costs, why it is not there yet.

## Get it running

You need [Bun](https://bun.sh). Then:

```sh
bun install
bun run build      # makes dist/index.html, open it in your browser
```

Your towns stay in your browser. A build never touches them.

## What fits

- **A calm game about a town.** Somebody wants something, the ground is in the way, and there is more than one answer.
- **Rome as people lived it,** 30 BCE to about 200 CE. Streets, bread, water, work and weather before emperors and battles.
- **Your own work.** The old city-builders are loved here. Learn from how they feel. Copy no picture, text, name, map, table or sound from them, and trace nothing. Do not read the source of engines that rebuild them: play the games and read their manuals.

What does not fit: ads, payments, accounts, anything that calls a server, timers that push a player, and changes that make an older town stop working.

## The rules that never bend

1. **Older towns open.** A saved town, a town file and every present story play on exactly as before. Real towns of every released version are in `test/released.test.ts`. After a release that changed the rules, `bun tools/pack-towns.ts "Coast, 3 January"` adds its towns.
2. **The same town, the same result.** Rules in `src/sim` use no clock, no `Math.random` and no picture.
3. **One file, no internet.** The complete game stays below 64 MB and asks nothing from anywhere. The website plays the same game in parts, and a first visit costs less than 8 MB.
4. **People are people.** Slavery and other peoples are shown honestly and with respect. Never as a tool, a reward or a joke. No skin colour belongs to a kind of work.
5. **Everybody can read it.** Status is never colour alone: a mark, a word and a colour. Contrast at least 4.5 to 1. Every control works with the keyboard.
6. **Calm on the eye.** Nothing flickers, shakes or drifts. The camera moves when the player moves it.

## What each kind of work must pass

| You add | It is good when | Check |
|---|---|---|
| **A sentence** | It follows [the voice](docs/voice/tone-of-voice.md). It is true in every town where it can appear. | `bun test test/voice.test.ts` |
| **A story** | One sentence says the problem. Two plans that look different on the map both win. Doing nothing loses. The player has something to decide, build or see at least every 5 months. | [Write a story](docs/guide/write-a-story.md) |
| **The guide of free play** | Who only does what the sign says may be slow, but he is never ruined, and never stands before one sentence for longer than a year. | `bun tools/obedient.ts` |
| **A building or a person** | It has its name, a line in its panel, a card for the right click and what people say about it. One can tell what it is in one second at normal size. | `bun test`, `bun run check-page` |
| **A picture** | It follows [the look](docs/guide/the-look.md). It is right in four directions, in every stage, in snow and in the evening. | `bun test test/sheets.test.ts` |
| **A rule or a number** | It is a real choice: no answer is always the best one. You measured that over several towns and starts and show the table. | `bun tools/play.ts`, `bun test` |
| **A map** | One feature names it. Two ways to earn a living. The ground, not a rule, makes it hard. | `bun test test/italy.test.ts` |
| **Code** | The simplest thing that works. Plain English names. Comments say why. A repair comes with a test that failed before. | below |

## Before you send it

```sh
bun run lint
bun run check          # types
bun test               # all rules, about 2,600 tests
bun run check-page     # plays the built game in a hidden browser
bun run check-small    # the same for the form on the website, when you touched src/boot, src/view/art.ts or the build
```

A limit in a test counts the work of the processor on a quiet Mac, not the time on the wall: see `test/clock.ts`. A test of speed uses `watch()` from there, and `quickEnough()` for its limit in milliseconds: GitHub is slower and gets more. `bun tools/check-all.ts` runs everything and names each test that needs more than twice the work of the last check.

The page check needs a browser once: `bunx playwright-core install chromium-headless-shell`. On Linux add `--with-deps`. `bun run check-page --small` plays the small part that GitHub plays too.

In the pull request say:

- what a player notices, in one or two sentences;
- how you checked it, with numbers where there are any;
- what is still weak;
- a picture before and after, at normal size, when something looks different.

One pull request does one thing. A test may never be loosened just to become green. If a rule here is in your way, say so in the issue. Rules can be wrong.

## Work made with AI

This game was made with a lot of it, so it is welcome. The bar is the same. You have read every line, played what you changed, and can answer for it. Say in the pull request which pictures or texts a model made, and send nothing that was made from somebody else’s picture. [AGENTS.md](AGENTS.md) holds the short version of these rules for your tool.

## Who decides

Joey van Sommeren has the last word on what goes in. A “no” is about the game and its size, and not about you. The licence lets you make your own Rome next door.

What you send is shared under the same licences as the rest: [MIT](LICENSE) for code, [CC BY 4.0](LICENSE-ART.md) for pictures, texts, music and stories.

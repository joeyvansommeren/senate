# Write a story

A scenario is one plain text file. You need no code. An AI agent can write it from your idea, if you give it this page and `src/data/scenarios/creditor.yaml` as the example.

1. Copy `creditor.yaml` and give the copy a new name.
2. Change it.
3. `bun tools/scenario.ts check <file>` says in plain words what is wrong, and where.
4. Give the story two plans in `test/players/localStories.ts` and an idle player. With no plans of its own the tool tries three usual ones. Run `bun tools/scenario.ts play <file> 16`. Both plans must win from all 16 starts. The idle player must lose each time.
5. Import the file and add it to the list in `src/data/scenarios/index.ts`. It appears as a letter beside its town on the map of Italy.

## It is ready when

- `check` finds nothing, and both plans win from 16 starts of 16. The idle player loses 16 of 16.
- Somebody who only reads the cards and the guide wins too.
- A player who makes one mistake can still win, or hears in time that it is lost.
- There is something new to decide, build or see at least every 5 months.
- Neither plan is better in everything, and nobody wins by removing homes or by one trick.
- A save in the middle changes nothing, and all older stories play as before.
- It is not like the ones that are there. Use a part of the game that few of them use.

## Before you write

- One sentence says what the problem is. "Your best street pays its taxes to somebody else."
- The problem changes the shape of the town, and there are at least two ways to solve it.
- One person wants something, and it is not only money.
- One moment is worth telling to a friend. It uses something that the player already did.
- Bad news is announced at least three months before.
- Something is funny. Hunger, slavery and other peoples are never the joke.

## The rules of the file

- Spaces before a line say what belongs together. Copy them from the example.
- A text that has `: ` in it stands between quotes: `"Months left: 6"`.
- Dates look like `March 27 BCE` or `March 4 CE`. There is no year 0: after December 1 BCE comes January 1 CE. Places are two numbers, `x,y`, from the upper left corner of the map.
- A name has at most 6 words, a card 40, a line on the wall 45, a letter 55, an answer button 5 and its result 30.
- Numbers of the moment stand in braces: `{coins}` `{people}` `{debt}` `{paid}` `{sent}` `{foodMonths}` `{monthsLeft}`.

## The parts

| Part | What stands there |
|---|---|
| `id`, `name`, `line`, `minutes` | For the list on the title. A month takes 42 seconds, so six years are about an hour |
| `map` | `arretium-open`, `river-mouth`, `comum` or `faesulae` |
| `features` | Choose only what the story needs. See the table below. Omit the line to use the old town rules. |
| `cart to` | One street tile in the opening town, such as `24,33`. The player must have a way there from the gate for a cart. |
| `starts`, `ends`, `coins`, `stock` | The first and the last day, the chest, and loads of goods |
| `after` | The number of the preceding episode for a story on a new map. Its plate takes the place of a letter on the map. A missed count comes again after a year |
| `cards` | One to three: who am I, what happens, what do I do first |
| `people` | `name`, `who` (a few words), `face` (one of the names in `FACES`, in [read.ts](../../src/data/scenarios/read.ts)) |
| `town` | What stands there on the first day, line by line |
| `loan` | If there is one: `from`, `coins`, `part` (one payment), `street` (two corners; homes there pay the lender), `street costs`, `street back at` |
| `goals` | At least one with `main: true`. All main goals together win. The others are small lamps on the plate |
| `early count: 3` | With `counts: on the last day`, offer **Count now** after three quiet months. Use a fixed end date and at least two quiet months. |
| `guide` | What the sign writer asks now, until something is true |
| `moments` | What happens and when |
| `partners`, `may sell`, `pays` | Only if trade is not as in free play: loads a year that `pisae` and `cortona` buy and sell, loads a year in all, coins for a load. `comes: only by boat` under `pisae`: no road leads there, so without a quay, and from November to February, nobody comes |
| `fire` | Only `no`: nothing burns in this story. Without it a town can burn after its first two years, as in free play |
| `won`, `lost` | The last page. Under `you` the first line that is true is shown |

**The town.** Streets come first. The game builds each line with its own rules, and the check names the line that cannot be.

```yaml
town:
  - street 3,24 to 31,24
  - home 15,22 Decent 3        # quality and floors
  - kiln 2,25                  # any building, at its upper left corner
  - conduit stage 2
```

**Goals** ask for one of three things.

```yaml
goals:
  - { id: loan, main: true, text: Pay back the loan, at least: { loan paid: 3500 } }
  - { id: bread, text: Nobody goes hungry, never more than: { hungry months: 1 } }
  - { id: names, text: Two names off the list, chosen: list/strike }
```

The game is won as soon as all main goals are done. With `never more than` as a main goal the count is on the last day. `counts: on the last day` does the same for every goal, for a story whose last letter must come first.

An early count is optional. The sign writer checks every main goal at each look. A shortfall or a missed meal starts the quiet months again. A letter must be answered first. If the town sold the beam, it must pay for its replacement. The guide shows progress only if the town can finish before the last day. The button checks the town again, including a crossing closed while paused. The count fixes the lamps and closes the book. Later letters stay unsent.

What can be counted: people, people in Plain homes, Decent homes, Comfortable homes, settled homes, months of food, temple stages, kilns, house plots, coins, loan paid, loan left, homes in his street, street is his, food sent, other food sent, food sold, hungry months, invited families, clay pits, foresters, quays, loads by boat, pottery by boat, other loads by boat. The last three count the best season, March to October of one year, and only where a partner comes only by boat.

**Local goals.** The same counts work in goals, conditions, the guide and the last page.

In stories with `features` or `cart to`, a town without families has zero months of food for the count. Otherwise removing the last home would turn an empty granary into 99 months of food. The five earlier scenarios and The mark keep their old counts.

| In the file | What counts |
|---|---|
| `features: [theatre, stone]` | Start in March. A `theatre 22,13` in the opening town has its first stage. `shows` counts performances in the theatre that stands today. `last local audience` counts neighbours who reached the last show. Write `{shows}` and `{audience}`. |
| `features: [stone]` | Opens the quarry and Quiet stone. `settled homes on stone` counts each settled home once if one or more pieces of street beside it have Quiet stone. Write `{pavedHomes}`. |
| `features: [vines]` | Opens farmhouses, ditches and presses. Count `vines` and `olive trees` with a press. Each settled home sharing a wall with a plant counts once under `lamp homes`. Use `wine in stores` and `oil in stores` for whole loads still free. See [The wedding ladder](../../src/data/scenarios/the-wedding-ladder.yaml). |
| `features: [gold]` | Only at Comum. `washed gold` becomes 1 when the first dust is washed and stays 1 if the hut goes. Write `{washed}`. Trade with `mediolanum` and `clavenna` here. |
| `features: [coin]` | The town can strike one bronze coin. `bronze struck` becomes 1 when it has. `wool paid for` counts full loads of wool that a partner paid. `bags settled` adds the bags from the letters. With `gold` too, `backing` counts coins from gold that are still in the chest. |
| `features: [beer]` | Only at Comum. Opens the brewhouse and the benches. Count `barley tiles`, `brewhouses`, `supper plots`, `served plots`, `bench plots`, `bench homes`, `beer tables`, `old homes` and `bread homes`. |
| `features: [flood]` | The river covers the low ground in November. Count `dry grain` (loads), `dry granaries`, `low doors`, `hands short` and `floods past`. |
| `short walks`, `quiet road`, `poet at home`, `poet audience`, `reading booked`, `pottery sold`, `old kiln` | Only for The second handle and The poet. In another story they count nothing. |
| `fish sent` | Whole loads of fish sold or given in letters. Write `{fishSent}`. |
| `cart to: 24,33` | `cart road` is 1 while carts can reach this tile. A closed crossing or a footpath alone does not count. A road to a ford can do as well as a bridge. Write `{cartRoad}`. |
| `settled homes by the well` | Count settled families with food whose water comes from a well with a door on the street named by `cart to`. Write `{islandHomes}`. |

**Moments** happen once, when all of `when` is true. Without `from` the sign writer paints the line on the wall. With `from` it is a letter, and the clock waits.

Leave at least four months between letters. After a June letter the next can come in October. A letter that falls too soon waits until its conditions still fit and the four months have passed. If its `until` date passes first, it never comes. The wall can speak in any month. In a saga a letter with an `until` goes before all others, and does not wait four months if it would then be too late.

For a letter from home, write the ordinary `says` and `does` for a player without a saved count. See `home` in [The mark](../../src/data/scenarios/the-mark.yaml). Under `carried`, the game adds `temple` if the temple opened and `counted` if the family had eight months of food. Every saved final count gives `carried.food`. The words in `carried.says` can use `{homeFamily}`, `{homeTown}`, `{homePeople}`, `{homeKilns}` and `{gift}`.

```yaml
moments:
  - id: offer
    when: { date: November 24 BCE, at least: { loan left: 1 } }
    from: cominius
    says: Both ships are gone. Give me 500 now, and I strike 1,000 from the loan.
    answers:
      - { id: pay, button: Give him 500, does: { coins: -500, loan: -1000 }, then: He did not count it. }
      - { id: wait, button: Let him wait }
```

- `when`: `date` (not before), `until` (not after), `at least`, `at most`, `after: offer + 3 months`, `chosen: offer/pay`, `not chosen: offer/pay`.
- `does`: `coins`, `loan`, `food` (loads), `families`, `street: free`, `ends` (an earlier last day; such a letter needs an `until` before it, for another letter can hold it up for four months). A minus takes away. The button shows what it costs, and is off when the town cannot pay. So one answer must cost nothing.
- `again after: 12 months` brings the letter back until the first answer is given.
- `then` is what the sign writer says about the answer.

# Write a saga

A saga is a folder: `saga.yaml` with the page and the people, and one file for each episode, `1.yaml`, `2.yaml`, or `4-hill.yaml` and `4-valley.yaml` for two roads. The shortest example is [two doors](../../test/sagas/two-doors/saga.yaml). Its town is a free town with all rules. An episode only hides what it does not need yet.

1. `bun tools/saga.ts check <folder>` says what is wrong, with file and line. Below that stands what is right and has to wait for the game.
2. `bun tools/saga.ts read <folder>` prints the whole story, once for each road. Read it aloud.
3. `bun tools/saga.ts play <folder> 8` plays it from 8 starts, with a careful player and with one who does nothing.

**`saga.yaml`:** `id`, `name`, `line`, `minutes`, `home: { map, family }`, `page` (40 words), `people`, `remembers` (the letters whose answers a later episode may ask for), `warns` if the story takes something large away, and `debt`: one sentence of who pays what the town owes at the door of the next episode, and what he wants for it. `{coins}` is what the town then has.

**An episode** is a story as above, with these lines more. `id`, `line`, `minutes`, `people`, `loan`, `features`, `counts` and `fire` are not in it.

| Line | What stands there |
|---|---|
| `number` | Its place. Two files with the same number need `when: { chosen: where/hill }` |
| `town` | `home` for the town that the player has, or a list for a new one. Every episode begins in March |
| `at least` | What a town at home should have: `{ coins: 600, people: 120, port stages: 2 }`. Coins are added. Too few people bring a year more. A missing building becomes the first task |
| `room for` | `[camp]`: without a free place for it the door stays shut, and the game says why |
| `hides`, `opens` | Parts that wait, and parts that appear: gods, domus, taxes, lenders, silver, port, inn, salt, ships, iron, theatre, vines, quarry, works, orders, council, favours, news, visits, flood, storm. What is hidden stays hidden until an episode opens it |
| `closed` | Buildings that only this episode does not have |
| `partners` | `{ pisae: { away: March 4 CE to May 4 CE } }` |
| `asks` | `{ circus: { people: 450 } }`: a smaller town may begin a great work |
| `stands` | `{ lighthouse: what was sent home }`: this great work stands on the first day, as far as the other town sent for it. All of it is its whole first stage, less is a part of that, nothing is a row of stakes. The goods lie in the work and not in the stores. The first look goes there. Only for `town: home` |
| `may count early` | `true`: when all main goals are true and the fate of each goal with a last day is told, the player may have it counted at once |
| `stock` | `what was set aside`, in a new town |
| `return` | Up to three lines on the wall, each with a place: `{ at: port, say: … }` |
| `turn` | `when`, one goal that is `gone`, and one `new` one. Not in the first or last three months |
| `scar` | `says`: one sentence for who goes on after a loss |

**Goals** of an episode count one thing each: `at least`, `never more than`, `chosen` (one answer, or a list of which one is enough), `made in a year: { fish: 10 }`, `set aside: { food: 6, pottery: 2 }`, `great work: { circus: 5 }`, `feast: portunus`, `partners this year: 3`, `left over in a year: 600`, `great domus: 2`, `people in Decent homes: 300`, `port stages: 2`, or buildings by their name, `bakeries: 2`.

- `once: true`: done is done. Without it a main goal must be true on the last day. If all main goals are `once` or `held`, the episode ends as soon as they are done.
- `held: 12 months`: it must be so on the first day of that many months. A bad month takes no good one away.
- `before: November 14 CE`: a day of its own. If it passes, the story goes on, and a letter can ask for `goal lost: fire`.
- `easier: { if: { goal done: light }, set aside: { wood: 2 } }`: less, for who had already done something when the turn came.
- `or: { goal done: light }`: then the goal is done without anything else. Its text and its letter name both ways.

**Letters** can also give and take goods, `does: { wood: -1, food: 6 }`. `remember: himilco/came` writes a fact down as if it were an answer. `goal done` and `goal lost` stand beside `chosen` in `when`.

**A missed count** comes again after one year, and one small goal is gone. The second miss is a loss. The next episode then begins a year later than its file says, and every “8 CE” in its texts becomes “9 CE”. So write years with “CE”.

The same words under `lost` are for both misses. A sentence with `{lastDay}` stands only after the first one.

**A saga can go online before it is whole.** Write `episodes: 6` in `saga.yaml`. Its letter then says how many are here.

**What depends on the town.** A card, a letter, the last thanks or a scar may be a list of cases. The first one that is true is read, and the last one has no `when`:

```yaml
scar:
  says:
    - when: { at least: { port stages: 2 } }
      say: The warehouse stands, and it stands half empty.
    - say: We have no port.
```

Never write of a building that the player may not have built, and never of an answer that he may not have given. A letter about a building waits for it: `when: { date: July 6 CE, at least: { port stages: 1 } }`. `test/saga-player.test.ts` has a list of such words, and tries every mix of answers.

**Days and ages.** `{lastDay}` is the day of the count, also after a year more. Give a person `born: 10 BCE`, and `{marcusAge}` grows with him. A moment from real history gets a second text, `old news`. It keeps its day when the saga is late, and who begins after that day hears the second text. A bill that was promised in an earlier episode gets `year of: 2` as well. Then it keeps the year of that episode.

**Two roads** part at one letter. Each of its answers leads to just one file.

**Goods never vanish.** What a letter gives for nothing, and what the boat brings, waits at the gate until a store has room. An answer that costs something is off as long as there is no room.

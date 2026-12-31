// Is a theatre right for a small town? Run with: bun tools/theatre.ts [map] [trade]
// Six years of a player, and then ten years twice: with a theatre and without. The middle of three paces. With a pace it prints
// that one trial as JSON: bun tools/theatre.ts river-mouth wheat 140. The old town with a full chest: bun tools/theatre.ts rich
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { MONTH } from '../src/data/year';
import { liveFree } from '../test/players/freeYears';
import { Mayor } from '../test/players/mayor';
import { Steward, TRADES } from '../test/players/steward';
import { PACES } from '../test/players/stone';
import { compareTheatre, smallTown } from '../test/players/theatre';

Object.assign(MODES.freePlay, { theatre: true, stone: true });
const [, , onMap = '', onTrade = '', pace] = process.argv;
const maps = [VALLEY, RIVER_MOUTH, COMUM].filter(({ key }) => key.includes(onMap));
if (onMap === 'rich') {
  // This Mayor finds no place for a store at 170, and his plan ends there.
  for (const pause of [120, 130, 140])
    console.log(JSON.stringify(compareTheatre(matureTown(pause), pause, 15, { taste: 'street' })));
  process.exit();
}
if (pace) {
  const town = smallTown(maps[0], onTrade as keyof typeof TRADES, Number(pace));
  console.log(JSON.stringify(compareTheatre(town, Number(pace), 10, { taste: 'street', stages: 1 })));
  process.exit();
}
/** The large town of the Mayor after nineteen years: 2,500 people or more, with a quarry and all other great works. */
function matureTown(pause: number) {
  const ways = { people: 900, pause, takesOrders: false, hearsCouncil: false };
  const steward = new Steward(VALLEY, TRADES.mixed, ways);
  liveFree(steward, 3);
  const town = steward.t;
  // His own theatre comes later, in the trial.
  MODES.freePlay.theatre = false;
  const mayor = new Mayor(town, 'quarry');
  for (let i = 0; i < 16 * 12 * MONTH; i++) {
    if (town.state.tick % pause === 0) mayor.act();
    town.step();
    town.news.length = 0;
  }
  MODES.freePlay.theatre = true;
  return town;
}
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const trades = ['wheat', 'pottery', 'fish', 'mixed', 'sheep'] as (keyof typeof TRADES)[];
for (const map of maps)
  for (const trade of trades.filter((one) => one.includes(onTrade))) {
    const towns = PACES.map((pause) => ({ pause, town: smallTown(map, trade, pause) }));
    for (const taste of ['once', 'street'] as const) {
      const runs = towns.map(({ pause, town }) => compareTheatre(town, pause, 10, { taste, stages: 1 }));
      const of = (what: (run: (typeof runs)[number]) => number) => Math.round(middle(runs.map(what)));
      console.log(
        [
          map.key.slice(0, 11).padEnd(11),
          trade.padEnd(8),
          taste.padEnd(7),
          `people ${of((r) => r.before.people)}, chest ${of((r) => r.before.coins)}`,
          `income of ten years ${of((r) => r.without.income)} -> ${of((r) => r.with.income)}`,
          `keeps ${of((r) => r.percent)}% (${runs.map((r) => Math.round(r.percent)).join('/')})`,
          `people ${of((r) => r.without.people)} -> ${of((r) => r.with.people)}`,
          `glad homes ${of((r) => r.with.glad)} of ${of((r) => r.with.homes)}`,
          `shows ${of((r) => r.shows)}, hoped for ${of((r) => r.hoped)}, kinds ${of((r) => r.kinds)}, seats filled ${of((r) => r.visits / r.shows)}`,
          runs.map((r) => r.back).join('/'),
        ].join(' | '),
      );
    }
  }

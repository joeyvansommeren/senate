// Is a quarry right for a town? Run with: bun tools/stone.ts [map] [trade]
// Each town lives seven years, and then five years again and again: without a quarry, and with one for each wish. With a pace
// it prints that one trial as JSON: bun tools/stone.ts river-mouth wheat 140
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { bridgeTrial } from '../test/players/mason';
import type { TRADES } from '../test/players/steward';
import { comparePit, PACES, trial } from '../test/players/stone';

MODES.freePlay.stone = true;
const [, , onMap = '', onTrade = '', pace] = process.argv;
if (onMap === 'bridge') {
  // One old timber bridge that ten carts a month need: bun tools/stone.ts bridge wheat
  for (const trade of ['wheat', 'mixed'] as const)
    if (trade.includes(onTrade))
      for (const pause of PACES) console.log(trade, pause, JSON.stringify(bridgeTrial(trade, pause)));
  process.exit();
}
if (onMap === 'pit') {
  // The same town with a quarry of the old kind and with a pit beside it: bun tools/stone.ts pit
  MODES.freePlay.pit = true;
  for (const [map, trade] of [
    [RIVER_MOUTH, 'wheat'],
    [VALLEY, 'fish'],
    [COMUM, 'fish'],
  ] as const)
    for (const pause of PACES) {
      const { bank, pit } = comparePit(map, trade, pause);
      const row = [bank, pit].map((one) => `${one.made} cut, ${one.sold} sold, ${one.years[4]} coins`);
      console.log(map.key, trade, pause, '| old:', row[0], '| pit:', row[1]);
    }
  process.exit();
}
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
for (const map of [VALLEY, RIVER_MOUTH, COMUM].filter(({ key }) => key.includes(onMap)))
  for (const trade of (['wheat', 'pottery', 'fish', 'mixed', 'sheep'] as (keyof typeof TRADES)[]).filter(
    (one) => one.includes(onTrade),
  )) {
    if (pace) {
      console.log(JSON.stringify(trial(map, trade, Number(pace), ['quiet', 'sell'])));
      continue;
    }
    const trials = PACES.map((pause) => trial(map, trade, pause, ['sell', 'quiet']));
    for (const wish of ['sell', 'quiet'] as const) {
      const runs = trials.map((one) => one[wish]);
      const of = (what: (run: (typeof runs)[number]) => number) => middle(runs.map(what));
      console.log(
        [
          map.key.slice(0, 11).padEnd(11),
          trade.padEnd(8),
          wish.padEnd(5),
          `people ${of((r) => r.before.people)}`,
          `coins after 5 years ${of((r) => r.years[4])} (${runs.map((r) => r.years[4]).join(', ')}) of ${of((r) => r.base)}`,
          `paid back in month ${runs.map((r) => r.paid || '-').join('/')}`,
          `cut ${of((r) => r.made)} sold ${of((r) => r.sold)} paved ${of((r) => r.paved)}`,
          `Comfortable ${of((r) => r.without.comfortable)} -> ${of((r) => r.with.comfortable)}`,
          `loud ${of((r) => r.without.loud)} -> ${of((r) => r.with.loud)}`,
          `people ${of((r) => r.without.people)} -> ${of((r) => r.with.people)}`,
        ].join(' | '),
      );
    }
  }

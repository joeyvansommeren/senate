// Do a wine press and an olive press pay, and do they do too much? Run with: bun tools/vines.ts [map] [trade] [years before]
// A player builds a town. Then nobody builds any more, and the same town lives on four times: without a press, with one of
// them, and with both.
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { countPeople } from '../src/sim/homes';
import { liveFree } from '../test/players/freeYears';
import { Steward, TRADES } from '../test/players/steward';
import { liveWith, monthsToPay, type PressKind } from '../test/players/vines';

MODES.freePlay.vines = true;
const YEARS = 10;
const [, , onMap = '', onTrade = '', before = '4'] = process.argv;
const maps = [VALLEY, RIVER_MOUTH, COMUM].filter(({ key }) => key.includes(onMap));
const trades = (['wheat', 'mixed'] as const).filter((one) => one.includes(onTrade));
const WAYS: [string, PressKind[]][] = [
  ['wine', ['winePress']],
  ['oil', ['olivePress']],
  ['both', ['winePress', 'olivePress']],
];
for (const map of maps)
  for (const trade of trades) {
    const steward = new Steward(map, TRADES[trade], { people: 700, takesOrders: false, hearsCouncil: false });
    liveFree(steward, Number(before));
    const { t } = steward;
    const start = t.state.money;
    const plain = liveWith(t, [], YEARS);
    const income = plain.coins.at(-1)! - start;
    console.log(
      `${map.key} ${trade}, year ${before}: people ${countPeople(t)}, chest ${Math.round(start)}, ten years ${Math.round(income)}, food at least ${plain.food.toFixed(1)}, Handsome ${plain.handsome}`,
    );
    for (const [name, kinds] of WAYS) {
      const run = liveWith(t, kinds, YEARS);
      const more = run.coins.map((coins, i) => Math.round(coins - plain.coins[i]));
      console.log(
        [
          `  ${name.padEnd(4)} built ${run.built.length}`,
          `paid after ${monthsToPay(plain.coins, run.coins) ?? 'never'}`,
          `more coins each year ${more.filter((_, i) => i % 12 === 11).join(' ')}`,
          `lowest ${Math.min(...more)}, chest ${Math.round(Math.min(...run.coins))}`,
          `${Math.round((100 * more.at(-1)!) / Math.abs(income))}%`,
          `people ${plain.people} -> ${run.people}, food ${run.food.toFixed(1)}, Handsome ${run.handsome}`,
        ].join(' | '),
      );
    }
  }

// What do the presses do to a player who goes on building? Run with: bun tools/vines-grow.ts [map] [level] [way]
// Each town lives ten years four times: the player never plants, he plants from his first spring on, he plants as soon as the card
// says no "Too early" any more, or from year four on. Each line is the middle of five paces, because one other click changes a whole town.
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { Steward, TRADES } from '../test/players/steward';
import { playOn } from '../test/players/vines';

MODES.freePlay.vines = true;
const YEARS = 10;
const PACES = [120, 130, 140, 150, 160];
const [, , onMap = '', onLevel = '', onWay = ''] = process.argv;
const maps = [VALLEY, RIVER_MOUTH, COMUM].filter(({ key }) => key.includes(onMap));
const levels = (['roman', 'stern'] as const).filter((one) => one.includes(onLevel));
const WAYS: [name: string, from?: number, listens?: boolean][] = [
  ['never'],
  ['spring', 1],
  ['listens', 1, true],
  ['year 4', 36],
];
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
for (const map of maps)
  for (const level of levels)
    for (const [name, from, listens] of WAYS.filter(([one]) => one.includes(onWay))) {
      const runs = PACES.map((pause) => {
        const player = new Steward(
          map,
          TRADES.mixed,
          { pause, people: 700, takesOrders: false, hearsCouncil: false },
          level,
        );
        return playOn(player, YEARS, from, listens);
      });
      const at = (what: 'coins' | 'people', year: number) =>
        Math.round(middle(runs.map((run) => run[what][year * 12 - 1])));
      console.log(
        [
          `${map.key.slice(0, 11).padEnd(11)} ${level.padEnd(5)} ${name.padEnd(7)}`,
          `planted in month ${runs.map(({ planted }) => planted.join('+') || '-').join(' ')}`,
          `people ${[2, 4, 7, 10].map((year) => at('people', year)).join(' ')}`,
          `coins ${[1, 2, 4, 7, 10].map((year) => at('coins', year)).join(' ')}`,
          `lowest ${Math.round(middle(runs.map((run) => run.lowest)))} (worst ${Math.round(Math.min(...runs.map((run) => run.lowest)))})`,
          `months in debt ${middle(runs.map((run) => run.inDebt))}`,
          `ruined ${runs.filter((run) => run.isRuined).length}`,
          `Handsome ${runs.map((run) => run.handsome).join('/')}`,
        ].join(' | '),
      );
    }

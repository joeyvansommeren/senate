// Can a player who wants it reach each aim, and does nobody reach it by accident? The steward plays an ordinary town to its last rank.
// Then it is copied: for each aim one copy wants it, and in the other one the steward only goes on as before.
// bun tools/aims.ts [maps 0-3] [trades 0-4] [starts] [aims] [years]      bun tools/aims.ts 0,2 4 0 table,quiet 10
import { deserialize, serialize } from 'bun:jsc';
import { AIM_IDS, type AimId } from '../src/data/aims';
import { FREE_MAPS } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { MONTH } from '../src/data/year';
import { aimGoals, aimNow, aimsPast, aimsToChoose, chooseAim } from '../src/sim/aim';
import { countPeople } from '../src/sim/homes';
import { rankOf } from '../src/sim/rank';
import { Town } from '../src/sim/town';
import { actForAim } from '../test/players/aims';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

/** So long he tries to climb. */
const MOST_YEARS = 14;
/** Playing it again takes half a minute. AIMS_CACHE names a folder for these towns, as long as no rule changes. */
export async function atLastRank(map: number, trade: number, start: number): Promise<Steward | undefined> {
  const folder = process.env.AIMS_CACHE;
  const file = `${folder}/${map}-${trade}-${start}.bin`;
  if (folder && (await Bun.file(file).exists())) {
    const { state, notes } = deserialize(await Bun.file(file).arrayBuffer());
    const player = Object.assign(new Steward(FREE_MAPS[map], Object.values(TRADES)[trade]), notes);
    return Object.assign(player, { t: new Town(FREE_MAPS[map], state) });
  }
  const player = climb(map, trade, start);
  if (folder && player) {
    const notes = Object.fromEntries(
      Object.entries(player).filter(([name, value]) => name !== 't' && typeof value !== 'function'),
    );
    await Bun.write(file, serialize({ state: player.t.state, notes }));
  }
  return player;
}
function climb(map: number, trade: number, start: number): Steward | undefined {
  const player = new Steward(FREE_MAPS[map], Object.values(TRADES)[trade]);
  const { t } = player;
  varied(t, start).state.freePlay!.card = -1;
  while (rankOf(t) < RANKS.length) {
    if (t.month() >= MOST_YEARS * 12) return undefined;
    month(player, () => player.act());
  }
  return player;
}
function month(player: Steward, act: () => void) {
  const { t } = player;
  for (let i = 0; i < MONTH; i++) {
    if (t.state.tick % player.ways.pause === 0) act();
    t.step();
    t.news.length = 0;
  }
}
/** For each number of homes: the year in which it had been so twelve times. */
function lasting(stood: number[]) {
  const most = Math.max(...stood);
  const years = Array.from({ length: most }, (_, i) => i + 1).flatMap((of) => {
    const month = stood.flatMap((now, m) => (now >= of ? [m + 1] : []))[11];
    return month && month > 12 ? [`${of}: ${(month / 12).toFixed(1)}`] : [];
  });
  return most ? `. Twelve months of ${years.join(', ')}` : '';
}
/** Years until people say it, or how far it came. "wants" is the player who does something for it. */
export function tryAim(from: Steward, id: AimId, wants: boolean, years: number) {
  const player = from.copy();
  const { t } = player;
  if (!aimsToChoose(t).includes(id) || !chooseAim(t, id)) return undefined;
  // How it stood on each first of the month, for a goal that has to last: so another number can be tried without another game.
  const stood: number[] = [];
  for (let m = 1; m <= years * 12; m++) {
    month(player, () => (wants ? actForAim(player, id) : player.act()));
    stood.push(aimGoals(t)[0]?.held?.now ?? 0);
    if (aimsPast(t).length) return { years: m / 12, goals: '', people: countPeople(t), coins: t.state.money };
    if (t.state.freePlay!.ruined) break;
  }
  const goals = aimNow(t)
    ? aimGoals(t)
        .map(
          ({ id: one, now, of, held }) =>
            `${one} ${now}/${of}${held ? ` (today ${held.now}/${held.of})` : ''}`,
        )
        .join(', ')
    : '';
  return {
    years: undefined,
    goals: `${goals}${lasting(stood)}`,
    people: countPeople(t),
    coins: Math.round(t.state.money),
  };
}

if (import.meta.main) {
  const [maps = '0,1,2,3', trades = '4', starts = '0', aims = AIM_IDS.join(), years = '10'] =
    process.argv.slice(2);
  const numbers = (list: string) => list.split(',').map(Number);
  for (const map of numbers(maps))
    for (const trade of numbers(trades))
      for (const start of numbers(starts)) {
        const player = await atLastRank(map, trade, start);
        const name = `${FREE_MAPS[map].key} ${Object.keys(TRADES)[trade]} ${start}`;
        if (!player) {
          console.log(`${name}: never the last rank`);
          continue;
        }
        console.log(
          `${name}: last rank in year ${(player.t.month() / 12).toFixed(1)}, ${countPeople(player.t)} people, ${Math.round(player.t.state.money)} coins`,
        );
        for (const id of aims.split(',') as AimId[])
          for (const wants of process.env.AIMS_ONE ? [true] : [true, false]) {
            const result = tryAim(player, id, wants, Number(years));
            const says = !result
              ? 'not offered'
              : result.years
                ? `${result.years.toFixed(1)} years`
                : `not in ${years} years: ${result.goals}. ${result.people} people, ${result.coins} coins`;
            console.log(`  ${id.padEnd(9)} ${wants ? 'wants it' : 'nothing '}  ${says}`);
          }
      }
}

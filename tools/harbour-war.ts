// Two made towns at the river mouth for ten years, and boats that come by the rests of the rule: what each way to meet them costs, against the
// same town at peace. The town never changes, so only the way makes a difference.
// Use: bun tools/harbour-war.ts <trade|small> <start 0-2> [raids|wars] [rich] [way ...]. One line of JSON for each way.
// trade: 1,040 people and a port, and every partner buys all he can by sea. small: 320 people, two fishing boats, and a cart from Cortona.
import { BUILDINGS } from '../src/data/buildings';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { ANSWER, RAIDS } from '../src/data/war/rules';
import { FLEET } from '../src/data/war/ships';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { joinPartner } from '../src/sim/posts';
import { orderHull } from '../src/sim/slip';
import type { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Good, GuestPartner, Stock } from '../src/sim/types';
import { formBand } from '../src/sim/war/bands';
import { fightOf, finishFight } from '../src/sim/war/battle';
import { bandHands, warOf } from '../src/sim/war/book';
import { handsAtShed, setGuard, warShips } from '../src/sim/war/fleet';
import { answerRaid, menFor, raidOf, sendRaid } from '../src/sim/war/raids';
import { isSeaShut } from '../src/sim/war/sea';
import { MOUTH, near, seaTown } from '../test/war/sea-town';

type Way = 'peace' | 'open' | 'pay' | 'beach' | 'ships';
const WAYS: Way[] = ['peace', 'open', 'pay', 'beach', 'ships'];
const YEARS = 10;
/** By the start: months until the first word, and months of chance after each rest. */
const FIRST = [6, 1, 14];
const EXTRA = [0, 5, 9];
/** Coins for a load that the town has to buy, or that it could have sold. */
const WORTH: Partial<Record<Good, number>> = { wood: 27, iron: 60, cloth: 100 };
/** Coins of work that the town misses for a pair of hands in a month: 107 for a band in three (plan 35, §8). */
const LOST = 107 / 48;
/** What the shops of this town make: each month the shelves are full again, and nobody pays for it in any way. */
const SHELVES: Stock = { pottery: 120, cloth: 80, wine: 80, oil: 80, wool: 80 };
/** They take what lies there most: wood, which is cheap, or with the word "rich" the pots and the cloth that this town sells. */
const isRich = process.argv.includes('rich');
const BUILDS: Stock = { wood: isRich ? 100 : 200, iron: 60, cloth: 60 };

function make(kind: 'trade' | 'small', isSailing: boolean) {
  const town = seaTown('raids', MOUTH);
  const { t, quay, homes, store } = town;
  const shore = [quay.x, quay.y] as const;
  const arms = ['armoury', 'shieldshop', 'warsmithy', 'drillfield'];
  // Each way builds and pays what it needs. A town that trades by sea has a yard already.
  if (kind === 'small' && !isSailing) arms.push('slip');
  t.state.blds = t.state.blds.filter((b) => !arms.includes(b.kind));
  if (kind === 'small') {
    const gone = new Set<unknown>([...homes.slice(8), quay]);
    t.state.blds = t.state.blds.filter((b) => !gone.has(b));
    t.rebuild();
  } else {
    t.rebuild();
    const port = near(t, 'port', shore, { staffed: true });
    port.work!.done = 5;
    for (const partner of ['puteoli', 'massilia'] as GuestPartner[]) joinPartner(t, partner);
    near(t, 'store', shore, { staffed: true });
    for (const partner of partnersOf(t.map))
      for (const good of Object.keys(SHELVES) as Good[])
        if (PARTNER_DEFS[partner].hasBarge && mostLoads(t, partner, good, 'sell'))
          t.setTrade(partner, good, { kind: 'sell', loads: 0 });
  }
  if (kind === 'small') t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  return { ...town, store };
}
const size = (t: Town) =>
  t.state.blds.reduce((sum, b) => sum + (b.kind === 'plot' && b.live ? b.floors : 0), 0);

function play(kind: 'trade' | 'small', start: number, setting: 'raids' | 'wars', way: Way) {
  const { t, quay, store } = make(kind, way === 'ships');
  const book = warOf(t)!;
  Object.assign(book, { setting, rests: 1000 });
  const shore = [quay.x, quay.y] as const;
  const first = t.state.money;
  let [charged, shut, away, twice] = [0, 0, 0, 0];
  const charge = (coins: number) => {
    charged += coins;
  };
  const build = (what: 'armoury' | 'shieldshop') => {
    near(t, what, shore, { staffed: true });
    charge(BUILDINGS[what].cost);
  };
  const men = menFor(t, book, 'crews');
  const boats = men / 16;
  if (way === 'beach') {
    build('armoury');
    build('shieldshop');
    for (let i = 0; i < boats; i++) formBand(t, 'levy');
  }
  // The shed stands there in all ways, for no other place at this shore has room for it. Who uses it pays for it.
  const wants = boats;
  // Each shed has three bays.
  const sheds = Math.ceil(wants / FLEET.bays);
  for (let i = 1; way === 'ships' && i < sheds; i++) near(t, 'shipshed', shore, { staffed: true });
  if (way === 'ships') charge(sheds * BUILDINGS.shipshed.cost + (kind === 'small' ? BUILDINGS.slip.cost : 0));
  while (t.month() < YEARS * 12) {
    const at = t.state.tick % MONTH;
    if (!at) {
      for (const b of t.state.blds) {
        if (b.kind === 'plot' && b.live) Object.assign(b, { floors: 4, hungry: -1000 });
        if (b.heat) b.heat = 0;
        if (b.kind === 'granary') b.stock.grain = 500;
      }
      for (const [good, units] of Object.entries(SHELVES) as [Good, number][]) store.stock[good] = units;
      // What a hull or a shield took is bought again.
      for (const [good, units] of Object.entries(BUILDS) as [Good, number][]) {
        const gone = units - (store.stock[good] ?? 0);
        if (good !== 'cloth' && gone > 0) charge((gone / LOAD) * WORTH[good]!);
        if (good !== 'cloth') store.stock[good] = units;
      }
    }
    if (at === 1 && way !== 'peace' && !raidOf(t)) {
      const last = book.past.at(-1);
      const rest = last
        ? RAIDS.setting[setting].rest +
          (ANSWER.rest[last.how] ?? 0) +
          (last.sea && last.how === 'won' ? ANSWER.spears.rest : 0) +
          EXTRA[start]
        : FIRST[start];
      const since = last ? t.month() - last.month : t.month();
      if (since >= rest && [4, 5, 8, 9, 10].includes(today(t).month)) {
        const raid = sendRaid(t, 12, undefined, 'crews')!;
        raid.seed = (raid.seed + start * 7919) >>> 0;
      }
    }
    if (at === 2 && way === 'ships') {
      const [slip] = t.listOf('slip', ['slip']);
      if (!slip.hull && warShips(t).length < wants && !orderHull(t, slip.id, 'guardboat'))
        charge(0.5 * WORTH.cloth!);
      // Nobody waits at empty stocks, in the small town.
      const rests =
        kind === 'small' && !slip.hull && warShips(t).length >= wants && !warShips(t).some(({ hit }) => hit);
      if (!!slip.paused !== rests) t.pause(slip.id, rests);
    }
    if (at === 300) {
      const raid = raidOf(t);
      // He counts from the bank, and answers at once.
      if (raid?.seen && !raid.answer) {
        if (way === 'pay') answerRaid(t, 'pay');
        if (way === 'open') answerRaid(t, 'give');
        if (way === 'beach') answerRaid(t, 'go');
        if (way === 'ships') answerRaid(t, 'sail');
      }
      for (const ship of warShips(t)) setGuard(t, ship.id, !!raidOf(t) && raidOf(t)!.due - t.month() <= 3);
    }
    if (at === SCHEDULE.taxes + 1 && isSeaShut(t)) shut++;
    // Who stands on the beach or rows is not at his work, whichever way it is.
    const rows = t
      .listOf('ship sheds', ['shipshed'])
      .reduce((sum, b) => sum + Math.max(0, handsAtShed(t, b) - 1), 0);
    away += bandHands(t) + rows;
    const before = { wood: store.stock.wood ?? 0, iron: store.stock.iron ?? 0 };
    const visits = book.past.length;
    if (fightOf(t)) finishFight(t);
    t.step();
    // What they took from this shelf is bought again above, so it is not counted here a second time.
    if (book.past.length > visits && book.past.at(-1)!.loads)
      for (const good of ['wood', 'iron'] as const)
        twice +=
          ((before[good] - (store.stock[good] ?? 0)) / LOAD) *
          (GOOD_DEFS[good].sells ?? GOOD_DEFS[good].costs ?? 0);
    t.news.length = 0;
  }
  const worth = book.past.reduce((sum, one) => sum + (one.worth ?? 0), 0) - twice;
  return {
    town: kind,
    start,
    setting,
    way,
    people: 10 * size(t),
    coins: Math.round(t.state.money - first - charged - worth - (away / MONTH) * LOST),
    visits: book.past.map((one) => `${one.men}:${one.how}`),
    shut,
    awayMonths: Math.round(away / MONTH),
    died: book.past.reduce((sum, one) => sum + (one.ours?.died ?? 0), 0),
  };
}
const [kind = 'trade', start = '0', ...rest] = process.argv.slice(2);
const setting = rest.includes('wars') ? 'wars' : 'raids';
const ways = WAYS.filter((way) => rest.includes(way));
for (const way of ways.length ? ways : WAYS)
  console.log(JSON.stringify(play(kind as 'trade' | 'small', Number(start), setting, way)));

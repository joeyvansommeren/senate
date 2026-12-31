// The same town twice, from the same day.
// One mayor then answers a wish, the other leaves the coins in the chest.
import { BEAUTY } from '../../src/data/beauty';
import { BEST_QUALITY, PEOPLE_PER_FLOOR } from '../../src/data/homes';
import { THEATRE } from '../../src/data/theatre';
import { MONTH } from '../../src/data/year';
import { beautyOf } from '../../src/sim/beauty';
import { streetStep } from '../../src/sim/crossingLine';
import { canPave, doorsOf, gapTo, neighbours, placeProblem, tilesIn, xyOf } from '../../src/sim/ground';
import { countPeople } from '../../src/sim/homes';
import { remembersShow, setShow, theatreWish } from '../../src/sim/shows';
import { theatreAt, theatreOf } from '../../src/sim/theatre';
import { theatreBack } from '../../src/sim/theatreLand';
import { Town } from '../../src/sim/town';
import type { MapDef } from '../../src/sim/types';
import { liveFree } from './freeYears';
import { Steward, TRADES } from './steward';

const homes = (t: Town) => t.listOf('plot', ['plot']).filter((h) => h.live);
const looks = (t: Town) => ({
  people: countPeople(t),
  homes: homes(t).length,
  comfortable: homes(t).filter((h) => h.q >= BEST_QUALITY).length,
  glad: homes(t).filter((h) => theatreWish(t, h) === 'glad').length,
  peopleAtGladHomes: homes(t).reduce(
    (sum, h) => sum + (remembersShow(t, h) ? h.floors * PEOPLE_PER_FLOOR : 0),
    0,
  ),
  fine: homes(t).filter((h) => beautyOf(t, h) >= BEAUTY.fine).length,
});

// The shortest new road can lead to the back of a quarry. Look for an entrance by a shop first.
function shoppingStreet(t: Town, site: Set<number>) {
  const starts = t.listOf('theatre shops', ['food', 'goods', 'marketHall']).flatMap((s) => doorsOf(t, s));
  const seen = new Set(starts);
  const queue = starts.map((tile) => [tile]);
  for (const path of queue) {
    const here = path.at(-1)!;
    for (const next of neighbours(t, here)) {
      if (seen.has(next) || !streetStep(t, here, next)) continue;
      if (site.has(next)) return path.filter((tile) => !t.state.roads[tile]);
      if (path.length > THEATRE.shops[1] || (!t.state.roads[next] && !canPave(t, next))) continue;
      queue.push([...path, next]);
      seen.add(next);
    }
  }
}

/** A walk from the houses, on a hillside where possible. Keep a reserve for the next harvest. */
export function answerTheatreWish(t: Town, { dates, taste }: Pick<Ways, 'dates' | 'taste'> = BOTH) {
  if (!t.rules.theatre || theatreOf(t) || t.state.money < 200) return;
  const wish = homes(t).filter((h) => theatreWish(t, h) === 'wishes');
  if (!wish.length) return;
  const sites = [];
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [x, y] = xyOf(t, tile);
    const back = theatreBack(t.map, x, y);
    if (!back) continue;
    const problem = placeProblem(t, 'theatre', x, y);
    if (problem && problem !== 'street') continue;
    const far = wish.reduce((sum, h) => sum + Math.abs(h.x - x - 2) + Math.abs(h.y - y - 2), 0) / wish.length;
    sites.push({ x, y, score: far + (back === 'arches' ? 25 : 0) });
  }
  for (const { x, y } of sites.sort((a, b) => a.score - b.score)) {
    const tiles = new Set(tilesIn(t, x, y, THEATRE.side));
    const road = shoppingStreet(t, tiles) ?? gapTo(t, tiles);
    if (!road) continue;
    if (road.length && !t.pave(road)) continue;
    const plan = theatreAt(t, x, y)!;
    if (!plan.problem && plan.gate && plan.wishes.length) {
      const hall = t.place('theatre', x, y)!;
      if (taste === 'once')
        for (const [i, date] of dates.entries()) setShow(t, date, i % 2 ? 'play' : 'reading');
      return hall;
    }
    if (road.length) t.undo();
  }
}

export function buildNextStage(t: Town) {
  const b = theatreOf(t);
  if (!b?.work || b.site || b.work.running || b.work.done >= 4) return false;
  // A slope costs little. For the rest he keeps a reserve for the harvest.
  if (t.state.money <= (b.work.done ? 650 : 130)) return false;
  const answers = [undefined, 'wood', 'actor', 'street'];
  return !t.startStage(b.id, undefined, answers[b.work.done]);
}

/** Who chooses the shows: the street, or he himself, once and for all, on the first day: a reading and a play. */
export type Taste = 'street' | 'once';
interface Ways {
  /** Months of the shows. */
  dates: number[];
  taste: Taste;
  /** He stops after so many stages. */
  stages: number;
}
const BOTH: Ways = { dates: [9, 12], taste: 'once', stages: 4 };

function month(t: Town, pause: number, { stages }: Ways) {
  for (let i = 0; i < MONTH; i++) {
    if (t.state.tick % pause === 0 && (theatreOf(t)?.work?.done ?? 0) < stages) buildNextStage(t);
    t.step();
    t.news.length = 0;
  }
}

/** The town of a player who has built all that he knows in six years. */
export function smallTown(map: MapDef, plan: keyof typeof TRADES, pause: number) {
  const ways = { people: 600, pause, takesOrders: false, hearsCouncil: false };
  const steward = new Steward(map, TRADES[plan], ways);
  liveFree(steward, 6);
  return steward.t;
}

/** The same town twice: with a theatre and without. All other choices stay the same. */
export function compareTheatre(settled: Town, pause: number, years = 15, how: Partial<Ways> = {}) {
  const ways = { ...BOTH, ...how };
  const [t, plain] = [0, 1].map(() => new Town(settled.map, structuredClone(settled.state)));
  const start = t.state.money;
  const seen = { shows: 0, visits: 0, clients: 0, sales: 0, hoped: 0, kinds: new Set<string>() };
  let previous = 0;
  const byYear = [];
  for (let n = 0; n < years * 12; n++) {
    // With an empty chest he waits, as a player does.
    if (!theatreOf(t)) answerTheatreWish(t, ways);
    month(t, pause, ways);
    month(plain, pause, ways);
    const last = theatreOf(t)?.theatre?.last;
    if (last && last.tick > previous) {
      previous = last.tick;
      seen.shows++;
      seen.visits += last.locals;
      seen.clients += last.strangers;
      seen.sales += last.sales;
      seen.hoped += Number(!!last.hoped);
      seen.kinds.add(last.show);
    }
    if ((n + 1) % 12 === 0) byYear.push(Math.round(t.state.money - plain.state.money));
  }
  const income = (town: Town) => Math.round(town.state.money - start);
  const { kinds, ...counts } = seen;
  const hall = theatreOf(t);
  return {
    pause,
    ...counts,
    kinds: kinds.size,
    back: hall?.theatre?.back ?? 'none',
    stages: hall?.work?.done ?? 0,
    byYear,
    before: { ...looks(settled), coins: Math.round(start) },
    without: { ...looks(plain), income: income(plain) },
    with: { ...looks(t), income: income(t) },
    percent: (100 * income(t)) / income(plain),
  };
}

// The same ten towns for the test and for bun tools/wanted.ts.
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { BUILDINGS } from '../../src/data/buildings';
import { FOOD_KINDS, FREE_DEED_COUNTS } from '../../src/data/freePlay';
import { GOOD_DEFS, LOAD } from '../../src/data/goods';
import { BEST_QUALITY } from '../../src/data/homes';
import { FREE_MAPS } from '../../src/data/maps';
import { ORDERS } from '../../src/data/townOrder';
import { MONTH } from '../../src/data/year';
import { canCall, councilOf, offerOf, wishesOf } from '../../src/sim/council';
import { monthsFed } from '../../src/sim/food';
import { foodMonths } from '../../src/sim/goods';
import { doorsAt, doorsOf, tileAt, tilesBetween, xyOf } from '../../src/sim/ground';
import { countFloors, countPeople, hasNeed, missingNeeds } from '../../src/sim/homes';
import { FOODS } from '../../src/sim/meals';
import { storeWithRoom } from '../../src/sim/places';
import { nextRank, type RankStep } from '../../src/sim/rank';
import { spotFor } from '../../src/sim/spots';
import { countJobs, countWorkers } from '../../src/sim/staff';
import type { Town } from '../../src/sim/town';
import { orderOfYear, sentInTime } from '../../src/sim/townOrder';
import { tradeRows, underOrder } from '../../src/sim/trade';
import type { Bld, MapDef, Need, TownOrder } from '../../src/sim/types';
import { LITTLE_FOOD } from '../../src/ui/conclusions';
import { varied } from './starts';
import { Steward, TRADES } from './steward';

const YEAR = 12 * MONTH;
type Plan = keyof typeof TRADES;

// An open row alone proves little. Match it to a command, then look for the result in the town.
const meals = ['beans', 'landing', 'pigs', 'buy beans', 'buy fish'];
const remedies: Partial<Record<Need, string[]>> = {
  water: ['well', 'fountain'],
  food: ['food', 'granary', 'buy grain', ...FOOD_KINDS],
  bread: ['bakery', 'food', 'buy grain'],
  goods: ['goods', 'kiln'],
  variety: meals,
  cloth: ['sheep', 'weaver', 'goods'],
  quiet: ['street for carts', 'store', 'granary'],
  pleasant: ['plane', 'herbs', 'urn', 'figure', 'trough'],
};
const helps = (need: Need) => remedies[need] ?? [need];
const forRank: Record<RankStep['what'], string[]> = {
  people: ['plot', 'well', 'shrine', 'fountain', 'goods', 'bakery'],
  food: FOOD_KINDS,
  trade: ['kiln', 'quay', 'weaver', 'sheep', 'landing', 'pigs'],
  table: ['bakery', 'food', ...meals],
  homes: [], // Check the actual missing services in "What stops me?" below.
  comfort: [], // Waiting for the months to pass takes no work.
};

interface Request {
  name: string;
  actions: string[];
  improved: () => boolean;
  /** Coins that are paid later: the altar begins when the ground of the temple is ready. */
  coins?: number;
}

function homeNeed(t: Town, home: Bld) {
  const loss = home.hungry && !hasNeed(t, home, 'food') ? 'food' : missingNeeds(t, home, home.q)[0];
  if (loss) return { need: loss, name: `losing ${loss}` };
  if (home.q >= BEST_QUALITY) return;
  const missing = missingNeeds(t, home, home.q + 1);
  if (missing.length === 1) return { need: missing[0], name: `only ${missing[0]}` };
}

function requests(t: Town) {
  const list: Request[] = [];
  const next = nextRank(t);
  if (next)
    for (const { what, now, isDone } of next.steps) {
      if (isDone || !forRank[what].length) continue;
      list.push({
        name: `${next.def.id} ${what}`,
        actions: forRank[what],
        improved: () => {
          const later = nextRank(t);
          return later?.def !== next.def || later.steps.some((step) => step.what === what && step.now > now);
        },
      });
    }
  const wantsHomes = next?.steps.some(({ what, isDone }) => what === 'homes' && !isDone);
  const { deeds } = t.state.freePlay!;
  for (const home of t.state.blds) {
    if (home.kind !== 'plot' || !home.live) continue;
    const want = homeNeed(t, home);
    if (want) {
      const { name, need } = want;
      list.push({ name, actions: helps(need), improved: () => home.live && hasNeed(t, home, need) });
    }
    if (wantsHomes && home.q === BEST_QUALITY - 1) {
      for (const need of missingNeeds(t, home, BEST_QUALITY))
        list.push({
          name: `rank: ${need}`,
          actions: helps(need),
          improved: () => home.live && hasNeed(t, home, need),
        });
    }
    if (deeds.includes('table')) continue;
    // Bread and porridge are the same food on the wall.
    const eaten = FOODS.filter((good) => home.pantry?.[good]).map((good) => GOOD_DEFS[good].family);
    if (new Set(eaten).size === FREE_DEED_COUNTS.foods - 1)
      list.push({ name: 'four foods', actions: meals, improved: () => deeds.includes('table') });
  }
  // What the council asks for counts when it stands there, and not when the player said yes.
  const council = councilOf(t);
  if (council?.state === 'asked')
    for (const { member, work, ...rest } of council.asks) {
      const before = council.stones.length;
      const { month } = council.stones.at(-1) ?? {};
      list.push({
        name: `${member}: ${work}`,
        actions: [`council: ${work}`],
        improved: () => council.stones.length > before || council.stones.at(-1)?.month !== month,
        coins: offerOf(t, { member, work, ...rest })?.coins,
      });
    }
  if (foodMonths(t) < LITTLE_FOOD + 1)
    list.push({
      name: 'low food',
      actions: helps('food'),
      improved: () => foodMonths(t) >= LITTLE_FOOD + 1,
    });
  return list;
}

// A shop on a second street sometimes reports "No store within 32 tiles".
function shopSupply(t: Town) {
  for (const b of t.state.blds) {
    if (b.kind !== 'goods' && b.kind !== 'food') continue;
    if (b.site || b.paused || !b.staffed || !b.beats.length || b.src !== undefined) continue;
    const kind = b.kind === 'goods' ? 'store' : 'granary';
    const { cost, size, jobs } = BUILDINGS[kind];
    if (t.state.money < cost || countWorkers(t) - countJobs(t) < jobs) continue;
    if (t.state.blds.some((one) => one.kind === kind && one.site)) continue;
    const spot = spotFor(t, kind, tileAt(t, b.x, b.y));
    if (spot?.street !== 0) continue;
    const at = xyOf(t, spot.tile);
    if (tilesBetween(t, doorsOf(t, b), doorsAt(t, ...at, size), true) <= BUILDINGS[b.kind].fetch!)
      return {
        kind,
        at,
        cost,
        ask: `${b.kind} shop out of reach`,
        improved: () => b.src !== undefined,
      } as const;
  }
}

// Check what is still possible at the end of February, even if the player bought nothing.
function leftToBuy(t: Town) {
  const supply = shopSupply(t);
  if (supply) return { ask: supply.ask, item: `${supply.kind} at ${supply.at} for ${supply.cost}` };
  const open = nextRank(t)
    ?.steps.filter((step) => !step.isDone)
    .map((step) => step.what);
  if (open?.includes('table') && t.state.blds.some((b) => b.live && b.q === 2 && !hasNeed(t, b, 'variety'))) {
    const beans = tradeRows(t).find((row) => row.good === 'beans' && row.way === 'buy');
    if (
      beans &&
      beans.order.kind === 'none' &&
      beans.most - beans.done >= LOAD &&
      beans.price <= t.state.money &&
      beans.stock < LOAD &&
      storeWithRoom(t, [t.map.gate], 'beans', LOAD)
    )
      return { ask: 'rank: table', item: `beans ${beans.price}/load` };
  }
  if (
    open?.includes('people') &&
    t.state.money >= BUILDINGS.plot.cost &&
    monthsFed(t, countFloors(t) + 1) >= 12
  ) {
    const spot = spotFor(t, 'plot', t.map.gate);
    if (spot?.street === 0)
      return { ask: 'rank: people', item: `plot at ${xyOf(t, spot.tile)} for ${BUILDINGS.plot.cost}` };
  }
  // With coins to spare he may ask the council for one more wish, or it meets again by itself in some months.
  const [ask] = canCall(t) || councilOf(t)?.state === 'taken' ? wishesOf(t) : [];
  if (ask)
    return { ask: `${ask.member}: ${ask.work}`, item: `council: ${ask.work} ${offerOf(t, ask)!.coins}` };
  for (const home of t.state.blds) {
    if (home.kind !== 'plot' || !home.live) continue;
    const want = homeNeed(t, home);
    if (!want) continue;
    const kind = want.need === 'water' ? 'well' : want.need;
    if (kind !== 'well' && kind !== 'baths' && kind !== 'shrine' && kind !== 'fountain') continue;
    const { cost, jobs } = BUILDINGS[kind];
    if (t.state.money < cost || countWorkers(t) - countJobs(t) < jobs) continue;
    const spot = spotFor(t, kind, tileAt(t, home.x, home.y));
    if (spot?.street === 0) return { ask: want.name, item: `${kind} at ${xyOf(t, spot.tile)} for ${cost}` };
  }
}

export interface WantedYear {
  year: number;
  people: number;
  chest: number;
  income: number;
  orders: TownOrder[];
  asks: string[];
  open: string[];
  did: string[];
  buys: string[];
  left?: string;
  dead: string[];
}

function playYear(player: Steward, year: number): WantedYear {
  const { t } = player;
  const opening = t.state.money;
  let spent = 0;
  const orders: TownOrder[] = [];
  const did: string[] = [];
  const asks = new Set<string>();
  const seen = new Set<string>();
  const buys = new Set<string>();
  let pending: { request: Request; item: string }[] = [];
  function checkProgress() {
    pending = pending.filter(({ request, item }) => {
      if (!request.improved()) return true;
      asks.add(request.name);
      if (item) buys.add(item);
      return false;
    });
  }

  for (let tick = 0; tick < YEAR; tick++) {
    if (tick % player.ways.pause === 0) {
      checkProgress();
      const list = requests(t);
      for (const request of list) seen.add(request.name);
      const before = t.state.money;
      player.act();
      // Finish the rank first. Until then he may remove a second store to keep carts away from homes.
      if (!player.did && tick % MONTH === 0 && !nextRank(t)) {
        const supply = shopSupply(t);
        if (supply && before - supply.cost >= player.ways.reserve && t.place(supply.kind, ...supply.at)) {
          player.did = supply.kind;
          list.push({ name: supply.ask, actions: [supply.kind], improved: supply.improved });
        }
      }
      const cost = Math.round(before - t.state.money);
      spent += cost;
      const action = player.did;
      if (action) did.push(action);
      let item = cost > 0 ? `${action} ${cost}` : '';
      // Trade is paid on delivery. Quote one load only when the new instruction can send a cart.
      if (action.startsWith('buy ') && action !== 'buy less') {
        const row = tradeRows(t).find((r) => r.way === 'buy' && `buy ${r.good}` === action && !r.why);
        if (
          row &&
          row.order.kind === 'buy' &&
          row.most - row.done >= LOAD &&
          underOrder(t, row.partner, row.good) >= LOAD &&
          before >= row.price
        )
          item = `${row.good} ${row.price}/load`;
      }
      if (action)
        for (const request of list) {
          if (!request.actions.includes(action)) continue;
          pending.push({ request, item });
          // The stage of a temple is paid now, and stands there months later.
          if (request.coins) buys.add(`${action} ${request.coins}`);
        }
    }
    t.step();
    t.news.length = 0;
    const order = orderOfYear(t);
    if (order?.state === 'asked' && !orders.includes(order)) {
      if (sentInTime(t, order) + ORDERS.forgives < order.units)
        throw new Error(`${t.map.key} ${player.trade.name} year ${year}: impossible ${order.good} order`);
      orders.push(order);
    }
  }
  checkProgress();
  if (t.month() !== year * 12 || t.state.freePlay!.ruined) throw new Error('Free play stopped early');
  for (const order of orders) if (order.state === 'done') asks.add(`${order.partner} ${order.good}`);
  const left = leftToBuy(t);
  const chest = Math.round(t.state.money);
  // Use all twelve months, including the first click in March and refunds for removals.
  const income = Math.round(t.state.money - opening + spent);
  const dead: string[] = [];
  if (!did.length) dead.push('idle');
  else if (!asks.size) dead.push('no answer');
  if (!buys.size && !left) dead.push('no buy');
  if (chest > 2 * Math.max(0, income) && !left) dead.push('unused chest');
  if (left) seen.add(left.ask);
  return {
    year,
    people: countPeople(t),
    chest,
    income,
    orders,
    asks: [...asks],
    open: [...seen].filter((name) => !asks.has(name)),
    did,
    buys: [...buys],
    left: left?.item,
    dead,
  };
}

export function playYears(map: MapDef, plan: Plan, count: number, start = 0) {
  const player = new Steward(map, TRADES[plan], { people: 1000 }, 'roman');
  varied(player.t, start);
  return {
    town: `${map.key} ${plan}`,
    years: Array.from({ length: count }, (_, i) => playYear(player, i + 1)),
  };
}

// A full simulation takes over a minute in series. Split the towns, never a town's history.
const towns = FREE_MAPS.flatMap((map) => (Object.keys(TRADES) as Plan[]).map((plan) => ({ map, plan })));
if (parentPort && workerData?.wanted)
  parentPort.postMessage(
    workerData.wanted.map((i: number) =>
      playYears(towns[i].map, towns[i].plan, workerData.count, workerData.start),
    ),
  );

/** All towns, or only some of them: ten years of each take about three seconds. */
export async function wantedTowns(count = 10, isPlayed = (_map: MapDef, _plan: Plan) => true, start = 0) {
  const played = towns.flatMap(({ map, plan }, i) => (isPlayed(map, plan) ? [i] : []));
  const workers = Array.from({ length: 3 }, (_, n) => {
    const wanted = played.filter((_, i) => i % 3 === n);
    return new Worker(import.meta.filename, { workerData: { wanted, count, start } });
  });
  try {
    const results = await Promise.all(
      workers.map(
        (worker) =>
          new Promise<ReturnType<typeof playYears>[]>((resolve, reject) => {
            worker.once('message', resolve);
            worker.once('error', reject);
            worker.once('exit', (code) => reject(new Error(`Town player stopped with code ${code}`)));
          }),
      ),
    );
    return results.flat().sort((a, b) => a.town.localeCompare(b.town));
  } finally {
    for (const worker of workers) worker.terminate();
  }
}

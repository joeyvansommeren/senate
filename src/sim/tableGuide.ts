import { BUILDINGS } from '../data/buildings';
import { BREAD_PER_MONTH } from '../data/goods';
import { MAX_FLOORS, PEOPLE_PER_FLOOR } from '../data/homes';
import { FOOD_WARNING } from '../data/story';
import { FIRST_HOURS } from '../data/text/firstHours';
import { FREE_HUNGER } from '../data/text/freePlay';
import { RANK_ACT_SAYS, RANK_ACT_WORDS as words } from '../data/text/rankActs';
import { HUNGER_WORDS, WAIT_WORDS } from '../data/text/story';
import { TABLE_GUIDE } from '../data/text/tableGuide';
import { buildSites, layoutOf } from './buildSites';
import { streetsWithin } from './errands';
import { previewFields, restOf } from './fields';
import { isTooLate } from './fieldWork';
import { fillShop, moreCarts } from './fillShop';
import { localBakery } from './firstHours';
import type { Free } from './freePlay';
import { moreBread, moreSellers } from './goodStreet';
import { doorsAt, doorsOf, neighbours, tileAt, tilesBetween, xyOf } from './ground';
import { homesOf, takesBread } from './hawkers';
import { countFloors, hasNeed } from './homes';
import { sharedYields } from './land';
import { levelRules } from './levelRules';
import { doesWorkOf, onSale, sellsFood, sellsGoods } from './market';
import { eatsBread, eatsVaried, FOODS, OTHER_FOOD } from './meals';
import { chestOf } from './money';
import { nearPlaces, wantedOf } from './nearPlaces';
import { placesFor } from './places';
import { hasGoodTable, nextRank } from './rank';
import { type ActLook, helpHome, PLOTS_AT_ONCE, placeThatServes } from './rankActs';
import { homesOn, planRounds } from './rounds';
import { wageNow } from './silver';
import { availableAt, has, isOpenStore } from './stores';
import { beforeShop, freeHands } from './story/advice';
import type { Town } from './town';
import { tradeRows } from './trade';
import type { Bld, Good, GuideStep, Kind } from './types';

const step = (task: string, action: Partial<GuideStep>): GuideStep => ({
  id: 'rank-table',
  say: RANK_ACT_SAYS.praefectura,
  done: false,
  task,
  ...action,
});
const build = (tool: Kind, place: number, task: string) => step(task, { offers: [{ tool, place }] });

/** So many tables he looks at before he says what one of them misses. */
const DOORS = 8;
type Shop = 'food' | 'goods';
const sites = new WeakMap<Town, { key: string; rounds: Map<string, Set<number>> }>();
function round(t: Town, kind: Shop, tile: number) {
  const key = layoutOf(t);
  let old = sites.get(t);
  if (old?.key !== key) {
    old = { key, rounds: new Map() };
    sites.set(t, old);
  }
  const id = kind + tile;
  let ids = old.rounds.get(id);
  if (!ids) {
    const { beats, fresh } = planRounds(t, kind, ...xyOf(t, tile));
    ids = homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles));
    old.rounds.set(id, ids);
  }
  return ids;
}

/** A cart must reach the right shelf. A nearer empty store cannot supply the round. */
function shop(f: Free, kind: Shop, homes: Bld[], goods: Good[]) {
  const { t } = f;
  if (!homes.length || freeHands(t) < BUILDINGS[kind].jobs) return;
  const shops = t.state.blds.filter(kind === 'food' ? sellsFood : sellsGoods);
  if (shops.some((b) => b.site)) return;
  const stores = placesFor(t, goods[0]).filter(
    (b) => isOpenStore(b) && goods.some((g) => availableAt(t, b, g)),
  );
  if (!stores.length) return;
  const reaches = (doors: number[], shop?: Bld) =>
    stores.some(
      (b) =>
        (shop?.kind !== 'marketHall' || goods.some((g) => onSale(shop, g) && availableAt(t, b, g))) &&
        tilesBetween(t, doors, doorsOf(t, b), true) <= BUILDINGS[kind].fetch!,
    );
  const servedNow = new Set(
    shops
      .filter(
        (s) => isOpenStore(s) && (goods.some((g) => onSale(s, g) && has(s, g)) || reaches(doorsOf(t, s), s)),
      )
      .flatMap((s) => homesOf(t, s)),
  );
  const missed = homes.filter((h) => !servedNow.has(h));
  if (!missed.length) return;
  let best: number | undefined,
    most = 0;
  for (const place of buildSites(t, kind)) {
    if (!reaches(doorsAt(t, ...xyOf(t, place), BUILDINGS[kind].size))) continue;
    const ids = round(t, kind, place);
    const count = missed.filter((h) => ids.has(h.id)).length;
    if (count > most) {
      best = place;
      most = count;
      if (most === missed.length) break;
    }
  }
  if (best !== undefined) {
    const task =
      kind === 'goods' ? TABLE_GUIDE.plates : goods === FOODS ? FIRST_HOURS.shop : TABLE_GUIDE.food;
    return build(kind, best, task);
  }
}

// On a road that closes each winter, keep wages for the months without
// a buyer before adding another building to the ordinary plan.
function winterWages({ t, book }: Free) {
  const months = levelRules(t).roadShut.length;
  return months ? chestOf(t) + months * book.pay.hands * wageNow(t) : 0;
}

export function hungryStreet(f: Free, task?: string) {
  // An empty shelf cannot wait until spring. Allow the extra shop if
  // this month's wages and the price of the shop are covered.
  const due = levelRules(f.t).roadShut.length ? chestOf(f.t) + BUILDINGS.food.cost : 0;
  if (f.money >= due) {
    const advice = extraShop(f);
    if (advice) return advice;
  }
  if (task !== HUNGER_WORDS.empty) return;
  const { t } = f;
  for (const seller of t.state.blds.filter(sellsFood)) {
    const doors = homesOf(t, seller);
    if (!doors.some((home) => home.hungry)) continue;
    const have = FOODS.reduce((sum, g) => sum + has(seller, g), 0);
    const need = doors.reduce((sum, home) => sum + home.floors, 0);
    const fill =
      have < need &&
      !t.state.blds.some((b) => b.kind === 'granary' && b.site) &&
      (fillShop(t, seller) ?? moreCarts(t, seller));
    if (fill)
      return step(fill.task, {
        id: fill.id ?? 'hunger',
        say: FREE_HUNGER.say,
        place: fill.place,
        ...(fill.tool && { tool: fill.tool }),
        ...(fill.good && { good: fill.good }),
      });
    if (have < need)
      return step(TABLE_GUIDE.short(have, need), {
        id: 'hunger',
        say: FREE_HUNGER.say,
        place: tileAt(t, seller.x, seller.y),
      });
  }
}

function extraShop(f: Free) {
  if (f.food <= FOOD_WARNING.last || f.money < BUILDINGS.food.cost) return;
  const [worst] = f.homes.filter((h) => h.hungry > 0).sort((a, b) => b.hungry - a.hungry);
  if (!worst || beforeShop(f, worst)) return;
  const advice = shop(
    f,
    'food',
    f.homes.filter((h) => h.hungry > 0),
    FOODS,
  );
  if (advice) return { ...advice, id: 'hunger', say: FREE_HUNGER.say };
}

// What a player can start today. A new herd, field house or landing costs more
// than the first load. A working farm can sow its own spare ground for less.
function source({ t, money, book }: Free) {
  if (Object.values(book.fields ?? {}).some((field) => field.crop === 'beans' && !t.bld(field.farm)?.paused))
    return;
  const land = sharedYields(t);
  if (
    t.state.blds.some(
      (b) =>
        !b.paused &&
        (b.kind === 'beans' || ((b.kind === 'landing' || b.kind === 'pigs') && (land.get(b.id) ?? 0) > 0)),
    )
  )
    return;
  const orders = tradeRows(t).filter((r) => r.way === 'buy' && OTHER_FOOD.includes(r.good));
  if (orders.some((r) => r.order.kind === 'buy' && r.order.loads > 0)) return;
  const row =
    orders.filter((r) => !r.isShut && r.done < r.most).sort((a, b) => a.price - b.price)[0] ??
    orders.sort((a, b) => a.price - b.price)[0];
  if (book.fields && !isTooLate(t, 'beans')) {
    for (const farm of t.state.blds) {
      if (farm.kind !== 'farmhouse' || farm.site || farm.paused) continue;
      const tile = restOf(t, farm.id, 'beans')[0];
      if (tile === undefined) continue;
      const field = previewFields(t, 'beans', [tile]);
      if (field.gives.beans && field.cost <= money && (!row || field.cost < row.price))
        return step(words.beans, { tool: 'field', place: tileAt(t, farm.x, farm.y) });
    }
  }
  if (row && money > 0) return step(TABLE_GUIDE.order(row.good, row.partner, row.price), { good: row.good });
}

export function tableGuide(f: Free, look: ActLook): GuideStep | undefined {
  const { t, money, people, book } = f;
  const rank = nextRank(t);
  if (rank?.def.deed !== 'table') return;
  if (rank.steps.every((s) => s.isDone)) return step(TABLE_GUIDE.ready, {});
  if (!rank.steps[1].isDone) {
    const order = source(f);
    if (order) return order;
  }
  // An extra bakery cannot shorten a long cart trip. Check local supply separately.
  const enoughBakers =
    look.tool === 'bakery' &&
    t.state.blds.filter((b) => b.kind === 'bakery' && isOpenStore(b)).length * BREAD_PER_MONTH >=
      countFloors(t);
  const reserve = winterWages(f);
  if (money < reserve) {
    if (look.task === words.settles || look.noRoom || enoughBakers)
      return step(TABLE_GUIDE.winter(reserve, money), {});
    return;
  }
  if (!rank.steps[1].isDone) {
    // When the pottery seller or the shrine stands empty, another building
    // would take even more hands. Let the player change who gets them first.
    const orderOfWork = book.staffOrder;
    if (
      t.rules.staffGroups &&
      people >= rank.def.people &&
      orderOfWork.indexOf('services') === orderOfWork.indexOf('workshops') + 1 &&
      freeHands(t) < 0 &&
      placesFor(t, 'pottery').some((b) => isOpenStore(b) && availableAt(t, b, 'pottery')) &&
      t.state.blds.some(
        (b) => (b.kind === 'goods' || b.kind === 'shrine') && !b.site && !b.paused && !b.staffed,
      )
    ) {
      return step(TABLE_GUIDE.hands, { id: 'street-hands' });
    }
    if (
      people >= rank.def.people &&
      money >= chestOf(t) + BUILDINGS.food.cost &&
      !t.state.blds.some((b) => b.site)
    ) {
      // Keep a useful site that the guide has already marked. The ordinary
      // search checks the seller's walk, so check the other half of the trip.
      if (book.corner?.act === 'bread' && look.isExact && look.tool === 'food' && look.place !== undefined) {
        const doors = doorsAt(t, ...xyOf(t, look.place), BUILDINGS.food.size);
        if (
          placesFor(t, 'bread').some(
            (b) =>
              isOpenStore(b) &&
              availableAt(t, b, 'bread') &&
              tilesBetween(t, doors, doorsOf(t, b), true) <= BUILDINGS.food.fetch!,
          )
        )
          return;
      }
      const offer = deliveryFor(f);
      if (offer) return offer;
    }
  }
  if (look.tool === 'plot') {
    // When the homes already here can hold the whole town at Decent, leave
    // the wages for that row in the chest before starting the next one.
    const enoughHomes = f.homes.length * MAX_FLOORS[2] * PEOPLE_PER_FLOOR >= rank.def.people;
    const needed = Math.max(1, Math.ceil((rank.def.people - people) / PEOPLE_PER_FLOOR));
    if (
      enoughHomes &&
      rank.steps[1].now &&
      money < chestOf(t) + Math.min(PLOTS_AT_ONCE, needed) * BUILDINGS.plot.cost
    )
      return;
    const spareRow = enoughHomes && buildSites(t, 'plot').length >= PLOTS_AT_ONCE;
    return newRow(f, spareRow || rank.steps[1].now > 0);
  }
  // The ordinary search stays near the best homes. It can ask for one more
  // side street every few days while a whole row fits beside a granary.
  if (look.id === 'side-street' && people >= rank.def.people && buildSites(t, 'plot').length >= PLOTS_AT_ONCE)
    return newRow(f) ?? roomAtTable(f, 'plot');
  if (!enoughBakers && !look.noRoom && look.task !== words.settles && !look.done) return;
  if (book.corner && t.month() - book.corner.month >= 6) {
    // When the fountain or shrine is missing, extra houses only lengthen the queue.
    const service = book.corner.act === 'fountain' || book.corner.act === 'shrine';
    if (!service) {
      const row = newRow(f);
      if (row) return row;
    }
  }
  if (look.done) return;
  const site = t.state.blds.find((b) => b.site);
  if (site) return step(WAIT_WORDS.site, { place: tileAt(t, site.x, site.y) });
  if (look.noRoom) {
    const act = book.corner?.act;
    const room = roomAtTable(f, act === 'shrine' || act === 'fountain' ? act : 'plot');
    if (room) return room;
  }
  const cost = chestOf(t) + BUILDINGS.food.cost;
  if (money < cost) return step(TABLE_GUIDE.save(cost, money), {});
  const poor = f.homes.filter((h) => !hasGoodTable(h));
  for (const one of poor.slice(0, DOORS)) {
    const help = helpHome(f, one, 2, chestOf(t));
    if (help) return { ...help, say: RANK_ACT_SAYS.praefectura };
  }
  // Everything stands there, and one man does not carry enough of it. That is something to do, and "check this house" is not.
  const doors = poor.slice(0, DOORS);
  const more = moreSellers(t, doors, freeHands(t)) ?? moreBread(t, doors, freeHands(t));
  if (more) return { ...more, say: RANK_ACT_SAYS.praefectura };
  const [waiting] = poor;
  if (waiting) return step(TABLE_GUIDE.meals(rank.steps[1].now), { place: tileAt(t, waiting.x, waiting.y) });
}

/** A place far from the original marker may still have a short way from a street. */
export function roomAtTable(f: Free, kind: Kind, near?: number) {
  const { t } = f;
  const vacant = t.state.blds.find((b) => b.kind === 'plot' && !b.site && !b.live);
  if (kind !== 'plot' && vacant && BUILDINGS[kind].size <= BUILDINGS.plot.size)
    return step(TABLE_GUIDE.vacant, { place: tileAt(t, vacant.x, vacant.y) });
  const [store] = placesFor(t, 'bread').filter(isOpenStore);
  const start = near ?? (store ? tileAt(t, store.x, store.y) : t.map.gate);
  const [plan] = nearPlaces(t, start, wantedOf(t, kind));
  if (plan) {
    const place = plan.street.at(-1);
    if (
      !f.book.corner ||
      t.month() - f.book.corner.month < 6 ||
      f.money < chestOf(t) + plan.coins + BUILDINGS[kind].cost ||
      buildSites(t, kind).length
    )
      return step(TABLE_GUIDE.reserve(kind), { place });
    return step(words.streetFor(kind), { id: 'street-for', tool: 'street', place });
  }
  return undefined;
}

function deliveryFor(f: Free) {
  const { t, homes, money } = f;
  const ready = homes.filter((h) => takesBread(t, h));
  const plates = homes.filter(
    (h) => hasNeed(t, h, 'fountain') && hasNeed(t, h, 'shrine') && !hasNeed(t, h, 'goods'),
  );
  const delivery =
    shop(f, 'goods', plates, ['pottery']) ??
    shop(
      f,
      'food',
      ready.filter((h) => !eatsBread(h)),
      ['bread'],
    ) ??
    shop(
      f,
      'food',
      ready.filter((h) => !eatsVaried(h)),
      OTHER_FOOD,
    ) ??
    localBakery(f);
  if (delivery) return delivery;
  for (const kind of ['shrine', 'fountain'] as const) {
    if (money < chestOf(t) + BUILDINGS[kind].cost || freeHands(t) < BUILDINGS[kind].jobs) continue;
    const missed = homes.filter(
      (h) => !hasNeed(t, h, kind) && hasNeed(t, h, kind === 'shrine' ? 'fountain' : 'shrine'),
    );
    if (!missed.length) continue;
    const place = placeThatServes(t, kind, missed, 1);
    if (place !== undefined) return build(kind, place, words.tasks[kind]);
  }
}

function newRow(f: Free, needTwoServices = false) {
  const { t } = f;
  if (
    f.money < chestOf(t) + BUILDINGS.plot.cost ||
    f.food < FOOD_WARNING.first ||
    t.state.blds.some((b) => b.kind === 'plot' && !b.live)
  )
    return;
  const near = (kind: 'shrine' | 'fountain') =>
    streetsWithin(
      t,
      t.state.blds.filter((b) => b.kind === kind && !b.paused),
      BUILDINGS[kind].reach!,
    );
  const rounds = (kind: Shop) =>
    new Set(
      t.state.blds
        .filter((b) => doesWorkOf(b, kind) && isOpenStore(b))
        .flatMap((b) =>
          b.beats.flatMap((id) => t.state.beats.find((beat) => beat.id === id && !beat.broken)?.tiles ?? []),
        ),
    );
  const water = near('fountain'),
    shrine = near('shrine'),
    food = rounds('food'),
    goods = rounds('goods');
  const stores = placesFor(t, 'bread').filter(isOpenStore);
  const close = (doors: number[], length = 0) =>
    stores.some((b) => tilesBetween(t, doors, doorsOf(t, b), true) + length <= BUILDINGS.food.fetch!);
  let best: number | undefined,
    most = -1;
  for (const place of buildSites(t, 'plot')) {
    const doors = doorsAt(t, ...xyOf(t, place), BUILDINGS.plot.size);
    if (!close(doors)) continue;
    const count = [food, goods, water, shrine].filter((around) => doors.some((d) => around.has(d))).length;
    if (count > most) {
      most = count;
      best = place;
    }
  }
  if (needTwoServices && most < 2) return;
  if (best !== undefined) return build('plot', best, words.plots(1));
  for (const store of stores) {
    for (const { street, coins } of nearPlaces(t, tileAt(t, store.x, store.y), wantedOf(t, 'plot'))) {
      if (f.money < chestOf(t) + BUILDINGS.plot.cost + coins) continue;
      if (
        !close(
          neighbours(t, street[0]).filter((i) => t.state.roads[i]),
          street.length,
        )
      )
        continue;
      return step(TABLE_GUIDE.street, { id: 'street-for', tool: 'street', place: street.at(-1) });
    }
  }
}

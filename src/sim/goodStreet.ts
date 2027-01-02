import { BEAUTY, PIECES, REACH, SACRED_REACH } from '../data/beauty';
import { aqueductStages } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { COINS_TO_SPARE } from '../data/freePlay';
import { LOAD } from '../data/goods';
import { BEST_QUALITY } from '../data/homes';
import { COMFORTABLE_HOMES, RANKS } from '../data/rank';
import { STREET_COST } from '../data/rules';
import { FOOD_WARNING } from '../data/story';
import { STREET_WORDS as words } from '../data/text/goodStreet';
import { RANK_ACT_WORDS as tasks } from '../data/text/rankActs';
import { WAIT_WORDS } from '../data/text/story';
import { freeSprings, waterFor } from './aqueduct';
import { beautyAt, beautyDetails, bestView, gradeOf } from './beauty';
import { checkDesign } from './beautyBuildings';
import { pieceAt } from './beautyLayout';
import { leastWater, waterLeft } from './bigPlans';
import { buildSites, layoutOf } from './buildSites';
import { canClear } from './clearing';
import { served } from './councilWorks';
import { homesWithin } from './errands';
import { fieldAt, fieldsOf } from './fieldLand';
import { watchSite } from './fire';
import { drinks } from './fountains';
import type { Free } from './freePlay';
import { stockOf } from './goods';
import { doorsOf, inside, neighbours, placeProblem, tileAt, tilesIn, xyOf } from './ground';
import { homesOf } from './hawkers';
import { hasNeed, missingNeeds } from './homes';
import { losersOf, sharedYields, yieldAt } from './land';
import { doesWorkOf } from './market';
import { chestOf, monthlyBalance } from './money';
import { newStreetFor } from './nearPlaces';
import { ovensEnough, PLENTY_OF_BREAD } from './ovens';
import { canWait } from './pauseAdvice';
import { pavingOffer } from './paving';
import { bestFaces, fieldsNow, proposeQuarry, yardNear } from './quarryPlan';
import { comfortableHomes } from './rank';
import {
  GARDEN_PRICE,
  helpHome,
  largerOrder,
  lookOf,
  PLENTY,
  PLOTS_AT_ONCE,
  placeThatServes,
  roomOrHelp,
  waterFirst,
} from './rankActs';
import { inReach, needsClay, WOOD_LOW } from './resting';
import { spotFor } from './spots';
import { has } from './stores';
import { freeHands, moreOf } from './story/advice';
import { kindsOf } from './story/facts';
import { bathSite } from './streetSite';
import { fetchForStreet } from './streetSupply';
import { roomForService, roomForSheep, workers } from './streetWork';
import { Town } from './town';
import { hasOrder } from './trade';
import type { Bld, GuideStep, Kind } from './types';
import { stagesOf } from './works';
import { canPayYear } from './yearPay';

const step = (task: string, extra: Partial<GuideStep> = {}): GuideStep => ({
  id: 'good-street',
  say: words.say,
  task,
  done: false,
  ...extra,
});
/** Units of wool a year, and the most flocks that he asks for because of it. */
const THIN = 2 * LOAD;
const FLOCKS = 3;
/** With so many coins a second house for baths is no risk. */
const RICH = 3000;
/** So many doors he looks at before he says what one of them misses. */
const DOORS = 8;
const at = (t: Town, b: Bld) => tileAt(t, b.x, b.y);
function build(tool: Kind, place: number, task: string) {
  return step(task, { id: `street-${tool}`, offers: [{ tool, place }] });
}
const street = (kind: Kind, place: number) =>
  step(tasks.streetFor(kind), { id: 'street-for', tool: 'street', place });

function save(f: Free, coins: number) {
  for (const act of ['less', 'sell'] as const) {
    const l = lookOf(f, act);
    if (l.good && l.good !== 'wool' && l.good !== 'stone')
      return step(l.task!, { good: l.good, id: `rank-${act}` });
  }
  // Saving the full price can take a year. A wood yard with a full store can rest first.
  const { t } = f;
  const wood = kindsOf(t, 'forester').find((b) => !b.paused && b.staffed);
  if (wood && stockOf(t, 'wood') >= 300 && f.money + 12 * monthlyBalance(t) < coins)
    return step(words.pauseWood, { id: 'earn', place: at(t, wood) });
  if (f.food >= 8 && (f.money + chestOf(t) < coins || f.money + 12 * monthlyBalance(t) < coins)) {
    const swine = kindsOf(t, 'pigs');
    if (swine.length >= 3 && !swine.some((b) => b.paused) && stockOf(t, 'pork') >= 6 * LOAD) {
      const spare = swine
        .filter((b) => b.staffed && !b.site)
        .sort((a, b) => (a.land?.length ?? 0) - (b.land?.length ?? 0))[0];
      if (spare) return step(words.pausePigs, { id: 'earn', place: at(t, spare) });
    }
    const farms = kindsOf(t, 'farmhouse');
    if (farms.length >= 4 && !farms.some((b) => b.paused)) {
      const spare = farms
        .filter((b) => b.staffed && !b.site)
        .sort((a, b) => fieldsOf(t, a.id).length - fieldsOf(t, b.id).length)[0];
      if (spare && fieldsOf(t, spare.id).length < 30)
        return step(words.saveFarm, { id: 'earn', place: at(t, spare) });
    }
  }
  return step(words.save(coins));
}

interface Yard {
  place: number;
  cost: number;
  crop?: number;
  atEnd: boolean;
}
type YardSearch = { key: string; yard?: Yard };
const openYards = new WeakMap<Town, YardSearch>();
const fieldYards = new WeakMap<Town, YardSearch>();
/** A route over planted land is an option only if the town can spare those fields.
 * Price the whole street, and check where the store and dust would be after the work. */
function quarry(t: Town, fields = false) {
  const key = layoutOf(t);
  const yards = fields ? fieldYards : openYards;
  const old = yards.get(t);
  if (old?.key === key) return old.yard;
  let copy = t;
  if (fields) {
    const state = structuredClone(t.state);
    state.freePlay!.fields = {};
    copy = new Town(t.map, state);
  }
  let yard: Yard | undefined;
  let least = Infinity;
  // A street can reach the end of a long bank even if a yard at its middle would cover a home in dust.
  const ends = fieldsNow(copy).flatMap(({ tiles }) => [tiles[0], tiles[tiles.length - 1]]);
  const centres = bestFaces(copy);
  for (const place of new Set([...centres, ...ends])) {
    const atEnd = !centres.includes(place);
    if (atEnd && yard && !yard.atEnd) break;
    const site = yardNear(copy, place);
    if (!site) continue;
    const plan = proposeQuarry(copy, site.x, site.y);
    if (!plan || plan.problem || !plan.hasStore || plan.dusty.length) continue;
    if (!fields) {
      yard = { place, atEnd, cost: plan.coins };
      break;
    }
    const crops = [...plan.street, ...tilesIn(t, site.x, site.y, BUILDINGS.quarry.size)].filter((i) =>
      fieldAt(t, i),
    );
    if (!crops.length || crops.length >= least) continue;
    least = crops.length;
    yard = { place, atEnd, cost: plan.coins, crop: crops[0] };
  }
  yards.set(t, { key, yard });
  return yard;
}

function view(t: Town, homes: Bld[]) {
  const plain = homes.filter((h) => !hasNeed(t, h, 'pleasant'));
  if (!plain.length) return;
  const best = plain.map((h) => bestView(t, h));
  const first = adorn(t, best);
  if (first) return first;
  // A second window can be one point short and have room for a pot.
  const next = plain.flatMap((h, i) =>
    tilesIn(t, h.x, h.y, BUILDINGS.plot.size).filter(
      (tile) => tile !== best[i] && beautyAt(t, tile) === BEAUTY.pleasant - 1,
    ),
  );
  if (next.length) return adorn(t, next);
}
const viewRooms = new WeakMap<Town, { key: string; answer?: GuideStep }>();
/** So many doors, and so many things in front of each of them, are tried. Each trial takes a copy of the town. */
const VIEWS = 3;
const TRIALS = 8;
/** These doors miss only a better view, and no piece has a free place there. A bit of field, a tree or the poorest house beside them goes
 * for it, when something green can really stand there after that. */
function roomForView(t: Town, doors: Bld[]): GuideStep | undefined {
  const plain = doors
    .filter((h) => missingNeeds(t, h, BEST_QUALITY).every((need) => need === 'pleasant' || need === 'cloth'))
    .filter((h) => !hasNeed(t, h, 'pleasant'))
    .slice(0, VIEWS);
  if (!plain.length) return undefined;
  const key = [layoutOf(t), ...plain.map(({ id }) => id)].join();
  const old = viewRooms.get(t);
  if (old?.key === key) return old.answer;
  let answer: GuideStep | undefined;
  for (const home of plain) {
    const [x, y] = xyOf(t, bestView(t, home));
    const near: { tile: number; cost: number; task: string }[] = [];
    for (let j = y - REACH[1]; j <= y + REACH[1]; j++)
      for (let i = x - REACH[1]; i <= x + REACH[1]; i++) {
        if (!inside(t, i, j)) continue;
        const tile = tileAt(t, i, j);
        const b = t.bld(t.buildingAt[tile]);
        if (fieldAt(t, tile)) near.push({ tile, cost: 1, task: words.viewField });
        else if (!b && canClear(t.map, tile)) near.push({ tile, cost: 0, task: words.viewTree });
        else if (b?.kind === 'plot' && b !== home && b.q < BEST_QUALITY && tile === at(t, b))
          near.push({ tile, cost: 2 + b.floors * (b.live ? 1 : 0), task: words.viewHome });
      }
    for (const { tile, task } of near.sort((a, b) => a.cost - b.cost || a.tile - b.tile).slice(0, TRIALS)) {
      const copy = new Town(t.map, structuredClone(t.state));
      if (!copy.remove(tile) || !view(copy, [copy.bld(home.id)!])) continue;
      answer = step(task, { tool: 'remove', place: tile });
      break;
    }
    if (answer) break;
  }
  viewRooms.set(t, { key, answer });
  return answer;
}
function adorn(t: Town, views: number[]) {
  const shrines = kindsOf(t, 'shrine');
  const pasture = new Set(kindsOf(t, 'sheep').flatMap((b) => b.land ?? []));
  for (const kind of ['paving', 'urn', 'herbs', 'offering'] as const) {
    const { family, coins } = PIECES[kind];
    if (t.state.money < coins) continue;
    const seen = new Map<number, number>();
    for (const tile of views) {
      const strength = beautyDetails(t, tile)!.families[family];
      if (strength >= (kind === 'paving' ? 2 : 1)) continue;
      const [x, y] = xyOf(t, tile);
      for (let j = y - REACH[1]; j <= y + REACH[1]; j++)
        for (let i = x - REACH[1]; i <= x + REACH[1]; i++) {
          if (!inside(t, i, j)) continue;
          const place = tileAt(t, i, j);
          if (kind === 'paving' && (!t.state.roads[place] || pieceAt(t, place))) continue;
          if (
            kind === 'offering' &&
            !shrines.some(
              (b) => b.staffed && !b.site && Math.max(Math.abs(b.x - i), Math.abs(b.y - j)) <= SACRED_REACH,
            )
          )
            continue;
          const joins =
            kind === 'paving' &&
            neighbours(t, place).some((i) => {
              const p = pieceAt(t, i);
              return p?.kind === 'paving' && gradeOf(t, p) === 1;
            });
          if (strength && !joins) continue;
          seen.set(place, (seen.get(place) ?? 0) + (joins ? 10 : 1));
        }
    }
    for (const [place] of [...seen].sort((a, b) => b[1] - a[1])) {
      const check = checkDesign(t, { pieces: [{ kind, tile: place }], roads: [] });
      if (typeof check === 'string' || check.shortage) continue;
      // The flock may graze farther along the meadow. Keep its wool for the loom.
      if (pasture.has(place) && losersOf(t, [place]).some(({ id }) => t.bld(id)?.kind === 'sheep')) continue;
      return step(words[kind], { tool: kind, place });
    }
  }
}

function water(f: Free) {
  const { t } = f;
  const next = waterFirst(f, 'baths');
  if (next)
    return f.money < (next.coins ?? 0)
      ? save(f, next.coins!)
      : step(next.task!, { id: 'conduit', tool: next.tool ?? undefined, place: next.place });
  const fountains = kindsOf(t, 'fountain');
  const small = fountains
    .map((b) => ({ b, homes: f.homes.filter((h) => h.at.water === b.id) }))
    .sort((a, b) => a.homes.length - b.homes.length);
  for (const { b, homes } of small) {
    // The wall of fountains serves a whole quarter, once its pipes are open.
    const others = [...kindsOf(t, 'fountainWall').filter(drinks), ...fountains, ...kindsOf(t, 'well')].filter(
      (o) => o !== b && !o.site && !o.paused,
    );
    if (
      t.isFixed(b) ||
      b.site ||
      !homes.every((h) => others.some((o) => homesWithin(t, o, BUILDINGS[o.kind].reach!).has(h)))
    )
      continue;
    const copy = new Town(t.map, structuredClone(t.state));
    if (
      copy.remove(at(t, b)) &&
      f.homes.every((h) => h.at.water === undefined || copy.bld(h.id)?.at.water !== undefined)
    )
      return step(words.fountain, { tool: 'remove', place: at(t, b) });
  }
}

/** Each fountain has homes that only it can serve. So the water comes from another spring, or the player weighs a few homes
 * against the baths. He is never told that there is nothing to do about it, for without baths this street stays as it is. */
function moreWater(f: Free, left: number, reserve: number): GuideStep | undefined {
  const { t, money } = f;
  const begun = kindsOf(t, 'aqueduct').find((b) => b.work!.done < stagesOf(t, b).length);
  if (begun) {
    // While its builders work the street has other things to do.
    if (begun.work!.running) return undefined;
    const coins = stagesOf(t, begun)[begun.work!.done].coins + reserve;
    return money < coins
      ? save(f, coins)
      : step(words.waterStage, { id: 'street-water', place: at(t, begun) });
  }
  if (t.rules.bigTown && freeSprings(t).length) {
    const spot = spotFor(t, 'aqueduct', f.homes.length ? at(t, f.homes[0]) : t.map.gate);
    const coins = aqueductStages(1)[0].coins + reserve;
    if (spot && !spot.street)
      return money < coins
        ? save(f, coins)
        : step(words.newWater(left), { id: 'street-water', tool: 'aqueduct', place: spot.tile });
  }
  const usersOf = (b: Bld) => f.homes.filter((h) => h.at.water === b.id).length;
  const least = kindsOf(t, 'fountain')
    .filter((b) => !t.isFixed(b))
    .sort((a, b) => usersOf(a) - usersOf(b))[0];
  if (!least) return undefined;
  const takes = waterFor(t, 'fountain', least.x, least.y);
  return step(words.noWater(left, takes, usersOf(least)), { id: 'street-water', place: at(t, least) });
}

function byScore(t: Town, homes: Bld[]) {
  const scores = new Map(
    homes.map((h) => [
      h,
      missingNeeds(t, h, BEST_QUALITY).length + (hasNeed(t, h, 'quiet') ? 0 : 3) - h.q * 2,
    ]),
  );
  return homes.sort((a, b) => scores.get(a)! - scores.get(b)! || a.id - b.id);
}
function service(t: Town, kind: 'watch' | 'shrine' | 'fountain' | 'goods' | 'food', homes: Bld[]) {
  if (!homes.length) return;
  const target = Math.min(homes.length, COMFORTABLE_HOMES);
  for (const least of [...new Set([target, Math.min(3, target), 1])]) {
    const place =
      placeThatServes(t, kind, homes, least) ??
      buildSites(t, kind).find((tile) => served(t, kind, tile, homes).length >= least);
    if (place !== undefined && !placeProblem(t, kind, ...xyOf(t, place)))
      return build(kind, place, tasks.tasks[kind]);
  }
}
/** What rested because he said so must open again in time. This lasts beyond the last rank: without wood the baths close. */
export function openAgain({ t, food, money }: Free): GuideStep | undefined {
  // In the debt he said that this could wait. Now the coins are there again.
  const rests = money >= COINS_TO_SPARE && t.state.blds.find((b) => b.paused && canWait(b.kind));
  if (rests) return step(WAIT_WORDS.paused, { id: 'earn', place: at(t, rests) });
  if (food < FOOD_WARNING.first) {
    const resting = t.state.blds.find((b) => b.paused && (b.kind === 'pigs' || b.kind === 'farmhouse'));
    if (resting) return step(words.start(resting.kind), { id: 'earn', place: at(t, resting) });
  }
  for (const [kind, good, low] of [
    ['forester', 'wood', WOOD_LOW],
    ['claypit', 'pottery', 30],
    ['kiln', 'pottery', 10],
    ['weaver', 'cloth', 10],
  ] as const) {
    const resting = kindsOf(t, kind).find((b) => b.paused);
    // A pit is no help while its clay still lies in the stores.
    if (resting && inReach(t, good) < low && (kind !== 'claypit' || needsClay(t)))
      return step(words.start(kind), { id: 'earn', place: at(t, resting) });
  }
}
/** One seller carries one tray. Where bread or the second food comes and goes at the best doors, a town with coins to spare lets a second
 * man walk there: first a shop that rests, and then a new one. */
export function moreSellers(t: Town, homes: Bld[], hands: number): GuideStep | undefined {
  for (const [kind, needs, goods] of [
    ['food', ['food', 'bread', 'variety'], ['bread', 'beans', 'fish', 'pork']],
    ['goods', ['cloth', 'goods'], ['cloth', 'pottery']],
  ] as const) {
    const missing = homes.filter((h) => needs.some((need) => !hasNeed(t, h, need)));
    // Without the goods a second man only walks beside the first.
    if (!missing.length || !goods.some((good) => inReach(t, good) >= LOAD)) continue;
    const shops = t.state.blds.filter((b) => doesWorkOf(b, kind));
    const serves = (b: Bld) => missing.some((h) => homesOf(t, b).includes(h));
    const rests = shops.find((b) => b.paused && serves(b));
    if (rests) return step(WAIT_WORDS.paused, { id: 'earn', place: at(t, rests) });
    // A hall sends out two men, so its doors see enough of them.
    const sellers = (h: Bld) =>
      shops.reduce((sum, b) => sum + (homesOf(t, b).includes(h) ? (BUILDINGS[b.kind].rounds ?? 1) : 0), 0);
    const lonely = missing.filter((h) => sellers(h) < 2);
    if (!lonely.length || hands < BUILDINGS[kind].jobs || !canPayYear(t, kind)) continue;
    const help = service(t, kind, lonely);
    if (help) return help;
  }
  return undefined;
}
/** Bread fails at the best doors now and then, and the town has coins to spare: first more grain for an oven that waits for it, then one more
 * oven. */
export function moreBread(t: Town, homes: Bld[], hands: number): GuideStep | undefined {
  if (homes.every((h) => hasNeed(t, h, 'bread'))) return undefined;
  const ovens = kindsOf(t, 'bakery').filter((b) => !b.site && !b.paused);
  const order = ovens.some((b) => has(b, 'grain') < LOAD) ? largerOrder(t) : undefined;
  if (order?.task) return step(order.task, { id: 'rank-bread', good: order.good });
  const isEnough = ovensEnough(t, 0, PLENTY_OF_BREAD) || kindsOf(t, 'bakery').some((b) => b.site);
  if (isEnough || hands < BUILDINGS.bakery.jobs || !canPayYear(t, 'bakery')) return undefined;
  const [granary] = kindsOf(t, 'granary');
  const spot = spotFor(t, 'bakery', granary ? at(t, granary) : t.map.gate);
  return spot && !spot.street ? build('bakery', spot.tile, tasks.tasks.bread) : undefined;
}
export function goodStreet(f: Free): GuideStep {
  const { t, book, money } = f;
  const good = comfortableHomes(t);

  const reserve = Math.ceil(chestOf(t) / 2);
  const hands = freeHands(t);
  const roof = t.bld(book.fire?.id);
  if (roof && money >= BUILDINGS.watch.cost && hands >= BUILDINGS.watch.jobs) {
    const pos = watchSite(t, roof);
    if (pos !== undefined) return build('watch', pos, tasks.tasks.watch);
  }
  const open = openAgain(f);
  if (open) return open;
  if (good.length >= COMFORTABLE_HOMES) {
    const hire = workers(f, false);
    if (hire) return hire;
    if (f.people < RANKS.at(-1)!.people) {
      // New homes, or a street for them. Where no land is left, the poorer homes can still grow a floor.
      const plots = lookOf(f, 'plots');
      const price = (plots.coins ?? BUILDINGS.plot.cost * PLOTS_AT_ONCE) + reserve;
      if (plots.tool && plots.place !== undefined && money >= price)
        return step(plots.task!, { id: plots.id ?? 'street-plot', tool: plots.tool, place: plots.place });
      const help = roomOrHelp(f, 'plot');
      return help ? { ...help, say: words.say } : step(words.people);
    }
    return step(words.good(book.goodMonths ?? 0));
  }
  const clean = byScore(
    t,
    f.homes.filter((h) => hasNeed(t, h, 'air') && hasNeed(t, h, 'fountain') && hasNeed(t, h, 'shrine')),
  );
  const baths = [...kindsOf(t, 'baths'), ...kindsOf(t, 'largeBaths')];
  const near = clean.filter((h) => baths.some((b) => homesWithin(t, b, BUILDINGS[b.kind].reach!).has(h)));
  const homes = (near.length ? near : clean).slice(0, COMFORTABLE_HOMES + 2);
  if (!baths.length) {
    // Honour a garden already offered if no street is ready and the baths can still be paid for.
    if (
      !clean.length &&
      book.corner?.act === 'pleasant' &&
      money >= BUILDINGS.baths.cost + reserve + GARDEN_PRICE
    ) {
      const garden = lookOf(f, 'pleasant');
      if (garden.tool === 'garden' && garden.place !== undefined)
        return step(garden.task!, { tool: 'garden', place: garden.place });
    }
    const left = waterLeft(t);
    const isShort = left < BUILDINGS.baths.water!;
    // Beside a tower whose first pipe is for baths they take half. Only a real place there knows.
    const nearTower = isShort && left >= leastWater(t, 'baths') ? bathSite(t, clean) : undefined;
    if (isShort && !nearTower) {
      const help = water(f) ?? moreWater(f, left, reserve);
      if (help) return help;
    } else {
      if (money < BUILDINGS.baths.cost + reserve) return save(f, BUILDINGS.baths.cost + reserve);
      const site = nearTower ?? bathSite(t, clean);
      if (site) {
        if (site.first !== undefined)
          return step(words.road, { id: 'street-for', tool: 'street', place: site.first });
        if (site.clear !== undefined) return step(words.clear, { tool: 'remove', place: site.clear });
        return build('baths', site.place, tasks.tasks.baths);
      }
      const clear = roomForService(f, clean, 'baths');
      if (clear) return clear;
    }
  }
  if (baths.length && stockOf(t, 'stone') > 0) {
    const busy = (h: Bld) => doorsOf(t, h).filter((i) => t.busy[i]);
    const loud = homes.filter((h) => busy(h).length).sort((a, b) => busy(a).length - busy(b).length);
    for (const h of loud)
      for (const place of busy(h))
        if (pavingOffer(t, [place])?.canPay)
          return step(words.stone, { id: 'street-stone', tool: 'street', place });
  }
  if (
    stockOf(t, 'wood') < 160 &&
    !kindsOf(t, 'forester').length &&
    money >= BUILDINGS.forester.cost + reserve
  ) {
    const spot = spotFor(t, 'forester', t.map.places.wood ?? t.map.gate);
    if (spot) {
      if (!spot.street) return build('forester', spot.tile, words.wood);
      const end = newStreetFor(t, 'forester', spot.tile)?.at(-1);
      if (end !== undefined) return street('forester', end);
    }
  }
  if (hasOrder(t, 'wool', 'sell') && !stockOf(t, 'cloth')) return step(tasks.keepWool, { good: 'wool' });
  // New fields can take the whole meadow.
  const wool = sharedYields(t);
  const starving = kindsOf(t, 'sheep').filter((b) => !b.site && !wool.get(b.id));
  // A flock on a few tiles of grass gives cloth for one door. With coins to spare the town keeps a second and a third one.
  const thin =
    money >= PLENTY ? kindsOf(t, 'sheep').filter((b) => !b.site && (wool.get(b.id) ?? 0) < THIN) : [];
  const poor = thin.length && thin.length < FLOCKS ? thin : starving;
  for (const kind of ['sheep', 'weaver'] as const) {
    // Such a flock gives no wool, and the town needs another one.
    if (kindsOf(t, kind).length > (kind === 'sheep' ? poor.length : 0) || stockOf(t, 'cloth')) continue;
    const near =
      kind === 'sheep' ? t.map.sights?.homeMeadow?.tile : kindsOf(t, 'store').map((b) => at(t, b))[0];
    let spot = spotFor(t, kind, near ?? t.map.gate);
    if (!spot && kind === 'sheep' && t.map.sights?.farMeadow)
      spot = spotFor(t, kind, t.map.sights.farMeadow.tile);
    if (kind === 'sheep' && spot && (yieldAt(t, kind, ...xyOf(t, spot.tile))?.units ?? 0) < LOAD)
      spot = undefined;
    if (!spot) {
      const tile = buildSites(t, kind).find(
        (place) => kind !== 'sheep' || (yieldAt(t, kind, ...xyOf(t, place))?.units ?? 0) >= LOAD,
      );
      if (tile !== undefined) spot = { tile, street: 0 };
      else {
        if (kind === 'sheep' && money >= BUILDINGS.sheep.cost + reserve) {
          const room = roomForSheep(f);
          if (room) return room;
        }
        if (kind === 'weaver' && money >= BUILDINGS.weaver.cost + reserve) {
          const room = roomForService(f, homes, 'weaver');
          if (room) return room;
        }
        const out = lookOf(f, 'wayOut');
        if (out.tool && out.place !== undefined && money > (out.coins ?? 0) + reserve)
          return step(out.task!, { id: out.id, tool: out.tool, place: out.place });
      }
    }
    if (!spot) continue;
    const cost = BUILDINGS[kind].cost + reserve + spot.street * STREET_COST;
    if (money < cost) return save(f, cost);
    const end = spot.street ? newStreetFor(t, kind, spot.tile)?.at(-1) : undefined;
    if (end !== undefined) return street(kind, end);
    if (!spot.street) return build(kind, spot.tile, kind === 'sheep' ? tasks.tasks.cloth : tasks.weaver);
  }
  const notWatched = homes.filter((h) => !kindsOf(t, 'watch').some((b) => homesOf(t, b).includes(h)));
  const needWatch = homes.length - notWatched.length < COMFORTABLE_HOMES && notWatched.length > 0;
  if (baths.length && hands < (needWatch ? BUILDINGS.watch.jobs : 0)) {
    const hire = workers(f, needWatch);
    if (hire) return hire;
  }
  const loud = homes.filter((h) => !hasNeed(t, h, 'quiet'));
  const needsStone = loud.length > homes.length - COMFORTABLE_HOMES;
  const mine = loud.length > 0 && !kindsOf(t, 'quarry').length && t.rules.stone;
  if (mine && needsStone && money >= BUILDINGS.quarry.cost + reserve) {
    const yard = quarry(t);
    if (yard && !yard.atEnd && money >= yard.cost + reserve)
      return step(words.quarry, { tool: 'quarry', place: yard.place });
  }
  for (const kind of ['watch', 'goods', 'food'] as const) {
    if (kind === 'watch' && !needWatch && money < chestOf(t) + BUILDINGS.watch.cost) continue;
    const missed = homes.filter(
      (h) => !t.state.blds.some((shop) => doesWorkOf(shop, kind) && homesOf(t, shop).includes(h)),
    );
    if (!missed.length || money < BUILDINGS[kind].cost + reserve || hands < BUILDINGS[kind].jobs) continue;
    const help =
      service(t, kind, missed) ?? (kind === 'watch' && needWatch ? roomForService(f, missed) : undefined);
    if (help) return help;
  }
  const more = money >= PLENTY && moreSellers(t, homes, hands);
  if (more) return more;
  const bread = money >= PLENTY ? moreBread(t, homes, hands) : undefined;
  if (bread) return bread;
  // Five doors near the baths are just enough, so each late cart costs a good month. A rich town gives other doors baths too.
  const far = clean.filter((h) => !near.includes(h));
  if (
    money >= RICH &&
    baths.length === 1 &&
    near.length < COMFORTABLE_HOMES + 2 &&
    far.length >= COMFORTABLE_HOMES &&
    waterLeft(t) >= BUILDINGS.baths.water! &&
    hands >= BUILDINGS.baths.jobs &&
    canPayYear(t, 'baths')
  ) {
    const site = bathSite(t, far);
    if (site?.first !== undefined)
      return step(words.road, { id: 'street-for', tool: 'street', place: site.first });
    if (site?.clear !== undefined) return step(words.clear, { tool: 'remove', place: site.clear });
    if (site) return build('baths', site.place, tasks.tasks.baths);
  }
  if (
    homes.some((h) => !hasNeed(t, h, 'bread')) &&
    kindsOf(t, 'bakery').length < 2 &&
    stockOf(t, 'grain') >= 100 &&
    money > reserve + 100 &&
    hands >= 12
  ) {
    const spot = spotFor(t, 'bakery', kindsOf(t, 'granary').map((b) => at(t, b))[0] ?? t.map.gate);
    if (spot && !spot.street) return build('bakery', spot.tile, tasks.tasks.bread);
  }
  if (near.length < COMFORTABLE_HOMES && baths.length) {
    const around = f.homes.filter(
      (h) => hasNeed(t, h, 'air') && baths.some((b) => homesWithin(t, b, BUILDINGS[b.kind].reach!).has(h)),
    );
    for (const kind of ['shrine', 'fountain'] as const) {
      if (
        money < BUILDINGS[kind].cost + reserve ||
        (kind === 'fountain' && waterLeft(t) < leastWater(t, 'fountain'))
      )
        continue;
      const want = around.filter(
        (h) =>
          !hasNeed(t, h, kind) &&
          !kindsOf(t, kind).some((b) => homesWithin(t, b, BUILDINGS[kind].reach!).has(h)),
      );
      const help = service(t, kind, want) ?? (want.length ? roomForService(f, want, kind) : undefined);
      if (help) return help;
    }
  }
  // Beauty comes out of what is over, and never out of the wages. Only clay paving costs next to nothing.
  const nice = book.pleasant && view(t, homes);
  if (nice && (nice.tool === 'paving' || money >= chestOf(t))) return nice;
  if (mine) {
    if (money >= BUILDINGS.quarry.cost + reserve) {
      // A street at the end of the bank may change the watchman's round. Keep a working route first.
      const open = quarry(t);
      const field = (!open || open.atEnd) && f.food > 5 && book.fields ? quarry(t, true) : undefined;
      const yard = field && !field.atEnd ? field : (open ?? field);
      if (yard && money >= yard.cost + reserve)
        return yard.crop !== undefined
          ? step(words.stoneRoad, { tool: 'remove', place: yard.crop })
          : step(words.quarry, { tool: 'quarry', place: yard.place });
    } else if (needsStone) {
      const income = save(f, BUILDINGS.quarry.cost + reserve);
      if (income.good) return income;
    }

    const out = lookOf(f, 'wayOut');
    if (out.tool && out.place !== undefined && money > (out.coins ?? 0) + reserve)
      return step(out.task!, { id: out.id, tool: out.tool, place: out.place });
    const short = lookOf(f, 'quiet');
    if (short.tool === 'street' && short.place !== undefined && money > reserve)
      return step(short.task!, { id: 'rank-quiet', tool: 'street', place: short.place });
  }
  const fetch = fetchForStreet(t, homes);
  if (fetch) return fetch;
  const doors = (near.length ? near : clean).filter((h) => h.q < BEST_QUALITY);
  for (const one of doors.slice(0, DOORS)) {
    const help = helpHome(f, one, BEST_QUALITY, reserve);
    if (help) return { ...help, say: words.say };
  }
  const room = money >= PLENTY && book.pleasant ? roomForView(t, doors) : undefined;
  if (room) return room;
  // Nothing helps today. So he looks at another door each half year, and nobody stands before one of them for years.
  const door = doors[Math.floor(t.month() / 6) % doors.length];
  if (door) {
    const needs = missingNeeds(t, door, BEST_QUALITY);
    const need = needs.find((n) => n !== 'cloth') ?? needs[0];
    if (need === 'cloth' && starving.length && !stockOf(t, 'cloth'))
      return step(words.flock, { place: at(t, starving[0]) });
    // An empty shop is no fault of the shop when nobody makes what it sells.
    const made = need === 'goods' ? 'pottery' : undefined;
    if (made && inReach(t, made) < LOAD) {
      const { why, say, tool, place } = moreOf(f, made);
      if (why !== 'slow') return step(say, { ...(tool && { tool }), ...(place !== undefined && { place }) });
    }
    return step(need ? words.missing(need) : words.settled, { place: at(t, door) });
  }
  return step(words.find);
}

// The works that the council can ask for: where the town lacks one, what it gives and costs today, and how it is built.
// Nothing here is a guess. A place comes from the same rules as a click of the player, and the homes are counted.
import { type BeautyWord, PIECES, type PieceKind, REACH, WORDS } from '../data/beauty';
import { aqueductStages, MARKET_HALL, TOWER_STAGE } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { COUNCIL } from '../data/council';
import type { CrossingKind } from '../data/crossings';
import { LOAD } from '../data/goods';
import { BEST_QUALITY } from '../data/homes';
import { STREET_COST } from '../data/rules';
import { BIG_QUESTIONS } from '../data/text/bigTown';
import { COUNCIL_WORDS as words } from '../data/text/council';
import { PLACE_PROBLEMS } from '../data/text/rules';
import { STAGES } from '../data/text/ui';
import { THEATRE, theatreStages } from '../data/theatre';
import { ALTAR, type StageDef, TEMPLE_SETTLES, WORKS } from '../data/works';
import { firstPipeSaves, springOffers, towerServes, waterAt } from './aqueduct';
import { isCold } from './baths';
import { beautyOf, beautyWord, conditionOf, gradeOf } from './beauty';
import { buildDesign, checkDesign } from './beautyBuildings';
import { piecesOf, pieceTiles } from './beautyLayout';
import { type Proposal, previewBeauty, proposeGarden, proposeSquare } from './beautyPlans';
import { honours } from './beautySites';
import { hallPlan, isTime, wantsBaths } from './bigPlans';
import { billsHere } from './bricks';
import { crossingAt, crossingsOf, isBank, stride } from './crossingLine';
import { buildCrossing, crossingOffers } from './crossings';
import { flow, foodMonths } from './goods';
import {
  doorsAt,
  doorsOf,
  gapTo,
  inside,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesBetween,
  tilesIn,
  whyNot,
  xyOf,
} from './ground';
import { homesOf as customers } from './hawkers';
import { countPeople, missingNeeds } from './homes';
import { takesMeadow } from './land';
import { FOODS } from './meals';
import { withinReach } from './places';
import { homesOn, planRounds } from './rounds';
import { theatreWish } from './shows';
import { wageNow } from './silver';
import { spotFor } from './spots';
import { countJobs, countWorkers } from './staff';
import { availableAt, isOpenStore } from './stores';
import { theatreAt } from './theatre';
import { type Place, slopesOf } from './theatreLand';
import type { Town } from './town';
import { hasBeds, priceOf } from './trade';
import type { BeautyBuilding, Bld, CouncilAsk, CouncilWork, Crossing, Good, Kind, Stock } from './types';
import { stagesOf, startStage, templeStage } from './works';

/** A work without the name of who asks for it. */
export type Wanted = Omit<CouncilAsk, 'member' | 'nth'>;
export interface CouncilOffer {
  /** What the town gets, in numbers. */
  gives: string;
  /** The better the work, the higher. Only works of the same kind are compared. */
  worth: number;
  coins: number;
  goods: Stock;
  hands: number;
  /** Who works there are gardeners. */
  isGarden?: boolean;
  /** Why it cannot be done now. Empty if it can. */
  why: string;
  /** What the town misses besides the price: wages of the builders, and goods that it could sell. They ask only when the
   * chest can bear that too. */
  bears?: number;
  /** A new great work: the player chooses its place himself, with its tool. */
  isByHand?: boolean;
}
interface WorkDef {
  /** The places where the town lacks it, the best one first. */
  find: (t: Town) => Wanted[];
  /** Undefined when it is of no use any more, or when nothing can stand there. */
  offer: (t: Town, ask: Wanted) => CouncilOffer | undefined;
  /** Builds it, and gives the ids. None if that is not possible. */
  build: (t: Town, ask: Wanted) => number[];
  /** Ids of what the player built himself since then, and what would be an answer too. */
  own: (t: Town, ask: Wanted, from: number) => number[];
  isDone: (t: Town, ask: Wanted, ids: number[]) => boolean;
  /** It is ready and open, and nobody has anything of it: that is no answer. While it is built or waits for workers nobody
   * can know that yet. */
  isIdle?: (t: Town, ask: Wanted, ids: number[]) => boolean;
  /** A stage can be taken back while its building stays. */
  isTakenBack?: (t: Town, ask: Wanted, ids: number[]) => boolean;
}

const homesOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
/** Without work also in summer, when the fields want everybody. */
const freeHands = (t: Town) => countWorkers(t) - countJobs(t);
/** A place beside a street that costs no herd its meadow: a gift of the council must not take the cloth of the town away. */
function placeFor(t: Town, kind: Kind, near: number): number | undefined {
  const spot = spotFor(t, kind, near);
  if (!spot || spot.street) return undefined;
  return takesMeadow(t, tilesIn(t, ...xyOf(t, spot.tile), BUILDINGS[kind].size)) ? undefined : spot.tile;
}
/** Only the best ones, and none of them twice for nearly the same place. */
function bestOf(t: Town, asks: Wanted[], offer: WorkDef['offer']) {
  return asks
    .map((ask) => ({ ask, now: offer(t, ask) }))
    .filter(({ now }) => now && !now.why && t.state.money - now.coins - (now.bears ?? 0) >= COUNCIL.keeps)
    .sort((a, b) => b.now!.worth - a.now!.worth || a.ask.place - b.ask.place)
    .map(({ ask }) => ask);
}

/** Wages until this stage is ready, and what a merchant would pay for its goods. */
const burdenOf = (t: Town, { hands, months, goods }: StageDef) =>
  hands * months * wageNow(t) +
  (Object.entries(goods) as [Good, number][]).reduce(
    (sum, [good, units]) => sum + (units / LOAD) * priceOf(t, good, 'sell'),
    0,
  );

// ---------- the temple ----------
const templeOf = (t: Town) => t.state.blds.find((b) => b.kind === 'temple');
/** The home in the middle first. */
function homesFromMiddle(t: Town): Bld[] {
  const homes = homesOf(t);
  const sum = (side: 'x' | 'y') => homes.reduce((all, b) => all + b[side], 0) / homes.length;
  const [x, y] = [sum('x'), sum('y')];
  return homes.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
}
/** Around the middle home all ground may be taken. Then the next ones ask, each for a place to which it can walk. */
const ASK_FOR_TEMPLE = 24;
function templePlace(t: Town): number | undefined {
  for (const home of homesFromMiddle(t).slice(0, ASK_FOR_TEMPLE)) {
    const place = placeFor(t, 'temple', tileAt(t, home.x, home.y));
    if (place !== undefined) return place;
  }
  return undefined;
}
/** Is it there, or does the town make enough of it in a year? What it has to buy it could wait for in vain. */
const hasGoods = (t: Town, b: Bld | undefined, goods: Stock) =>
  (Object.entries(goods) as [Good, number][]).every(
    ([good, units]) => withinReach(t, b ? doorsOf(t, b) : [t.map.gate], good) + flow(t, good).made >= units,
  );
/** Its first two stages are only for homes that can walk there. The later ones help the whole town. */
function helpsHomes(t: Town, doors: number[], stage: number): boolean {
  if (stage > 1) return true;
  const near = stepsAround(t, doors, stage === 0 ? ALTAR.reach : TEMPLE_SETTLES.reach);
  return homesOf(t).some((home) => !home.site && doorsOf(t, home).some((door) => near.has(door)));
}
const temple: WorkDef = {
  find: (t) => {
    const b = templeOf(t);
    const place = b ? tileAt(t, b.x, b.y) : templePlace(t);
    if (place === undefined) return [];
    return bestOf(t, [{ work: 'temple', place, stage: b?.work?.done ?? 0 }], temple.offer);
  },
  offer: (t, { place, stage = 0 }) => {
    const b = templeOf(t);
    const def = (b ? stagesOf(t, b) : billsHere(t, 'temple', WORKS.temple))[stage];
    if (
      !def ||
      (b ? b.work!.done !== stage || b.work!.running : placeProblem(t, 'temple', ...xyOf(t, place)))
    )
      return undefined;
    if (!hasGoods(t, b, def.goods)) return undefined;
    const isPoor = t.state.money - def.coins < t.creditLimit;
    // The wish may have waited for months, and the street may be another one now.
    const doors = b ? doorsOf(t, b) : doorsAt(t, ...xyOf(t, place), BUILDINGS.temple.size);
    const isUseless = !helpsHomes(t, doors, stage);
    return {
      gives: STAGES[def.id].gives.replace(/\.$/, ''),
      worth: 1,
      coins: def.coins,
      goods: def.goods,
      hands: def.hands,
      bears: burdenOf(t, def),
      why: isUseless
        ? words.noHomes
        : isPoor
          ? PLACE_PROBLEMS.money(def.coins, Math.floor(t.state.money))
          : '',
    };
  },
  build: (t, { place }) => {
    const b = templeOf(t) ?? t.place('temple', ...xyOf(t, place));
    if (!b || (!b.site && startStage(t, b.id))) return [];
    return [b.id];
  },
  own: (t, ask) => {
    const b = templeOf(t);
    const isBegun = b && (b.work!.running || b.work!.done > (ask.stage ?? 0));
    return isBegun && !temple.isIdle!(t, ask, [b.id]) ? [b.id] : [];
  },
  isDone: (t, ask, ids) => {
    const b = templeOf(t);
    return !!b && ids.includes(b.id) && templeStage(t) > (ask.stage ?? 0) && !temple.isIdle!(t, ask, ids);
  },
  isIdle: (t, { stage = 0 }) => {
    const b = templeOf(t);
    // A family keeps its old shrine even with the new altar next door. So this counts the occupied doors with a walk to the temple.
    return !!b && templeStage(t) > stage && !helpsHomes(t, doorsOf(t, b), stage);
  },
};
/** The site of the temple is ready, and nobody has begun the altar yet. */
export function beginAltar(t: Town, ask: Wanted) {
  const b = templeOf(t);
  if (ask.work === 'temple' && b && !b.site && !b.work!.running && b.work!.done === ask.stage)
    startStage(t, b.id);
}

// ---------- food shops, fountains, baths and the watch ----------
type Service = 'food' | 'fountain' | 'baths' | 'watch';
/** Homes that miss this to become better, or to stay what they are. */
const lacking = (t: Town, kind: Service) =>
  homesOf(t).filter((home) => missingNeeds(t, home, Math.min(home.q + 1, BEST_QUALITY)).includes(kind));
/** Those that would get it from a building on this tile. */
export function served(t: Town, kind: Kind, tile: number, homes: Bld[]): Bld[] {
  const { size, reach, maxFloors = Number.POSITIVE_INFINITY } = BUILDINGS[kind];
  const [x, y] = xyOf(t, tile);
  if (!reach) {
    const { beats, fresh } = planRounds(t, kind, x, y);
    const passed = homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles));
    return homes.filter(({ id }) => passed.has(id));
  }
  const doors = doorsAt(t, x, y, size);
  let floors = 0;
  return homes.filter((home) => {
    const ways = stepsAround(t, doorsOf(t, home), reach);
    if (floors >= maxFloors || !doors.some((door) => ways.has(door))) return false;
    floors += home.floors;
    return true;
  });
}
const hasFood = (t: Town, b: Bld) => FOODS.some((good) => availableAt(t, b, good) > 0);
/** A food shop needs a granary that is near enough, open, and has something in it. Food at the other end of the town, behind a
 * closed granary, fills no shelf. */
const hasSource = (t: Town, kind: Service, tile: number) =>
  kind !== 'food' ||
  (foodMonths(t) >= 1 &&
    t.state.blds.some((b) => {
      if (b.kind !== 'granary' || !isOpenStore(b) || !hasFood(t, b)) return false;
      const steps = tilesBetween(t, doorsOf(t, b), doorsAt(t, ...xyOf(t, tile), BUILDINGS.food.size), true);
      return steps >= 0 && steps <= BUILDINGS.food.fetch!;
    }));
/** So many homes are asked where they would like it: spread over all that miss it. */
const VOICES = 6;
// A route is a promise only to the occupied doors on it. For errands the town already
// knows which fountain or baths the household uses, including capacity and dry spells.
function servesDoors(t: Town, b: Bld) {
  if (b.kind === 'food' || b.kind === 'watch' || b.kind === 'marketHall')
    return customers(t, b).some((home) => !home.site);
  const errand = b.kind === 'fountain' ? 'water' : 'baths';
  return homesOf(t).some((home) => !home.site && home.at[errand] === b.id);
}

const isWorking = (t: Town, b: Bld) =>
  !b.site &&
  !b.paused &&
  (!BUILDINGS[b.kind].jobs || b.staffed) &&
  (b.kind !== 'food' || b.src !== undefined) &&
  !isCold(t, b);
const isIdleService = (t: Town, id: number) => {
  const b = t.bld(id);
  return !!b && isWorking(t, b) && !servesDoors(t, b);
};
/** Also what is still a site, so that nobody has to build in one day. */
function newService(t: Town, kind: Kind, from: number) {
  return t.state.blds
    .filter((b) => b.kind === kind && b.id >= from && !isIdleService(t, b.id))
    .map((b) => b.id);
}
function workingService(t: Town, ids: number[]) {
  return ids.some((id) => {
    const b = t.bld(id);
    // An empty shelf with two hands behind it serves nobody. The town waits for the first cart, and a shop without doors is idle
    // whether anything lies in it or not.
    return b && isWorking(t, b) && servesDoors(t, b) && (b.kind !== 'food' || hasFood(t, b));
  });
}
const areIdle = (t: Town, ids: number[]) => ids.every((id) => !t.bld(id) || isIdleService(t, id));

const service = (kind: Service): WorkDef => {
  const least = kind === 'food' ? COUNCIL.homes.food : COUNCIL.homes.building;
  const def: WorkDef = {
    find: (t) => {
      // One that is still built, or that waits for hands, comes first.
      const isComing = (b: Bld) =>
        b.kind === kind && (b.site || b.paused || (BUILDINGS[kind].jobs && !b.staffed));
      const homes = lacking(t, kind);
      if (homes.length < least || t.state.blds.some(isComing)) return [];
      const step = Math.max(1, Math.floor(homes.length / VOICES));
      const spots = homes
        .filter((_, i) => i % step === 0)
        .map((home) => placeFor(t, kind, tileAt(t, home.x, home.y)))
        .filter((place) => place !== undefined);
      const places = [...new Set(spots)];
      return bestOf(
        t,
        places.map((place) => ({ work: kind, place })),
        def.offer,
      );
    },
    offer: (t, { place }) => {
      const { cost, jobs } = BUILDINGS[kind];
      const problem = placeProblem(t, kind, ...xyOf(t, place));
      if (problem && problem !== 'money') return undefined;
      const homes = served(t, kind, place, lacking(t, kind)).length;
      if (homes < least || !hasSource(t, kind, place)) return undefined;
      const lacks = jobs > freeHands(t) ? words.noHands(jobs) : '';
      return {
        gives: words.gives[kind](homes),
        worth: homes,
        coins: cost,
        goods: {},
        hands: jobs,
        why: whyNot(t, kind, ...xyOf(t, place)) || lacks,
      };
    },
    build: (t, { place }) => {
      const b = t.place(kind, ...xyOf(t, place));
      return b ? [b.id] : [];
    },
    own: (t, _ask, from) => newService(t, kind, from),
    isDone: (t, _ask, ids) => workingService(t, ids),
    isIdle: (t, _ask, ids) => areIdle(t, ids),
  };
  return def;
};

// ---------- gardens, squares and memorials ----------
type Beauty = 'garden' | 'square' | 'statue';
const FORMS: Record<Beauty, string[]> = {
  garden: ['formal', 'orchard'],
  square: ['shaded', 'open', 'sacred'],
  statue: ['trophy'],
};
/** Tiles along one side, the larger first: who asks for a garden does not ask for a flower pot. */
const SIDES: Record<Beauty, number[]> = { garden: [5, 3], square: [5, 3], statue: [1] };
function planOf(t: Town, { work, place, to = place, form }: Wanted): Proposal {
  if (work === 'garden') return proposeGarden(t, place, to, form as 'formal');
  if (work === 'square') return proposeSquare(t, place, to, form as 'open');
  return previewBeauty(t, { pieces: [{ kind: 'trophy', tile: place }], roads: [] });
}
const rank = (word: BeautyWord) => WORDS.indexOf(word);
/** Free ground on one level, with nothing on it: a garden for all does not take a field, a wood, the meadow of a herd or
 * somebody's roses. */
export function isFreeSquare(t: Town, x: number, y: number, side: number) {
  if (!inside(t, x, y) || !inside(t, x + side - 1, y + side - 1)) return false;
  const level = t.map.height[tileAt(t, x, y)];
  const tiles = tilesIn(t, x, y, side);
  if (tiles.some((tile) => t.map.height[tile] !== level || t.state.roads[tile] || t.buildingAt[tile]))
    return false;
  if (takesMeadow(t, tiles)) return false;
  // On each tile a bed could stand. Else a garden at the edge of a wood is ten hedges round nothing.
  const pieces = tiles.map((tile) => ({ kind: 'herbs' as const, tile }));
  return typeof checkDesign(t, { pieces, roads: [] }) !== 'string';
}
/** Corners of free squares beside a street, those near most homes that are not Splendid first. */
export function freeSquares(t: Town, side: number): number[] {
  const near = new Map<number, number>();
  const half = Math.floor(side / 2);
  for (const home of homesOf(t)) {
    if (beautyWord(beautyOf(t, home)) === 'Splendid') continue;
    for (let y = home.y - COUNCIL.sees; y <= home.y + COUNCIL.sees; y++)
      for (let x = home.x - COUNCIL.sees; x <= home.x + COUNCIL.sees; x++)
        if (inside(t, x, y)) near.set(tileAt(t, x, y), (near.get(tileAt(t, x, y)) ?? 0) + 1);
  }
  const taken: [number, number][] = [];
  const corners: number[] = [];
  for (const [tile] of [...near].sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
    if (corners.length >= COUNCIL.gardens) break;
    const [x, y] = xyOf(t, tile);
    if (taken.some(([i, j]) => Math.max(Math.abs(i - x), Math.abs(j - y)) < 2)) continue;
    if (!isFreeSquare(t, x - half, y - half, side)) continue;
    taken.push([x, y]);
    corners.push(tileAt(t, x - half, y - half));
  }
  return corners;
}
// The same square reach as the beauty plan. An untended bed has no grade. It may still wait for its gardener.
function inView(t: Town, pieces: BeautyBuilding[], isPatient = false) {
  const homes = homesOf(t);
  const seen = new Set<number>();
  const visible = pieces.filter((p) => {
    const grade = gradeOf(t, p) || (isPatient && conditionOf(t, p) !== 'kept' ? 1 : 0);
    if (!grade) return false;
    const reach = REACH[grade];
    let helps = false;
    for (const tile of pieceTiles(t, p)) {
      const [x, y] = xyOf(t, tile);
      for (const h of homes) {
        const last = BUILDINGS.plot.size - 1;
        if (Math.max(h.x - x, x - h.x - last, h.y - y, y - h.y - last) > reach) continue;
        seen.add(h.id);
        helps = true;
      }
    }
    return helps;
  });
  return seen.size >= COUNCIL.homes.beauty ? visible : [];
}

const beauty = (work: Beauty): WorkDef => {
  const def: WorkDef = {
    find: (t) => {
      if (work === 'statue' && !honours(t).length) return [];
      for (const side of SIDES[work]) {
        const corners = freeSquares(t, side);
        const to = (place: number) => place + (side - 1) * (t.map.size + 1);
        const asks = corners.map((place): Wanted => ({ work, place, to: to(place), form: FORMS[work][0] }));
        const [best] = bestOf(t, asks, def.offer);
        if (!best) continue;
        // The other forms of the same place: perhaps one of them does more.
        return bestOf(
          t,
          FORMS[work].map((form) => ({ ...best, form })),
          def.offer,
        );
      }
      return [];
    },
    offer: (t, ask) => {
      const plan = planOf(t, ask);
      const better = plan.changes.filter(({ from, to }) => rank(to) > rank(from));
      if (better.length < COUNCIL.homes.beauty || plan.dry || plan.untended) return undefined;
      const count = (word: BeautyWord) => better.filter(({ to }) => to === word).length;
      const [word] = [...WORDS].sort((a, b) => count(b) - count(a));
      const { coins, pottery, wood } = plan.cost;
      return {
        gives: words.gives.beauty(count(word), word),
        worth: better.length,
        coins,
        goods: { ...(pottery && { pottery }), ...(wood && { wood }) },
        hands: plan.hands,
        isGarden: true,
        why: plan.problem,
      };
    },
    build: (t, ask) => (buildDesign(t, planOf(t, ask)) ?? []).map(({ id }) => id),
    own: (t, _ask, from) => {
      const fresh = piecesOf(t).filter((p) => p.id >= from);
      if (work === 'statue')
        return inView(
          t,
          fresh.filter((p) => p.kind === 'trophy'),
          true,
        ).map(({ id }) => id);
      // Everything that the tool of a garden can place counts, also its hedge: his garden may have another form than theirs.
      // A small shaded square has benches under trees and no paving. But trees alone are an avenue.
      const isOfIt = ({ kind }: { kind: PieceKind }) =>
        (work === 'square' ? ['street'] : ['garden', 'water']).includes(PIECES[kind].family);
      const visible = inView(t, fresh.filter(isOfIt), true);
      if (work === 'square' && !visible.some(({ kind }) => kind === 'paving' || kind === 'bench')) return [];
      const ids = visible.map(({ id }) => id);
      return ids.length >= COUNCIL.pieces ? ids : [];
    },
    isDone: (t, _ask, ids) =>
      inView(
        t,
        piecesOf(t).filter((p) => ids.includes(p.id)),
      ).length > 0,
    isIdle: (t, _ask, ids) =>
      !inView(
        t,
        piecesOf(t).filter((p) => ids.includes(p.id)),
        true,
      ).length,
  };
  return def;
};

// ---------- bridges ----------
/** Bridges that carts cross. The first one that helps is the cheap one. */
const BRIDGES: CrossingKind[] = ['timberLow', 'timberHigh'];
const carriesCarts = (t: Town, id: number) => {
  for (const route of t.carts.values())
    if (
      route.some((tile) => {
        const part = crossingAt(t, tile);
        return part?.water && part.crossing.id === id;
      })
    )
      return true;
  return false;
};
const isUnused = (t: Town, c: Crossing) => !c.ticksLeft && !c.closed && !carriesCarts(t, c.id);
const bridge: WorkDef = {
  find: (t) => {
    if (!t.rules.crossings || !t.carts.size) return [];
    const { map } = t;
    const hasStreet = (tile: number) =>
      t.state.roads[tile] || neighbours(t, tile).some((n) => t.state.roads[n]);
    const asks: Wanted[] = [];
    for (let from = 0; from < map.terrain.length; from++) {
      if (!isBank(map, from) || !hasStreet(from)) continue;
      for (const step of [1, map.size])
        for (let width = 1; width <= 8; width++) {
          const to = from + (width + 1) * step;
          if (stride(map, from, to) !== step) break;
          if (!isBank(map, to)) continue;
          if (hasStreet(to))
            asks.push(...BRIDGES.map((form): Wanted => ({ work: 'bridge', place: from, to, form })));
          break;
        }
    }
    return bestOf(t, asks, bridge.offer);
  },
  offer: (t, { place, to = place, form }) => {
    const offer = crossingOffers(t, place, to).find(({ kind }) => kind === form);
    if (!offer?.line || offer.warnings.length || offer.carts < COUNCIL.carts) return undefined;
    // Best where a street comes to the water already, and then the cheap one.
    const joined = [place, to].filter((bank) => t.state.roads[bank]).length;
    return {
      gives: words.gives.bridge(offer.carts),
      worth: offer.carts + joined / 10 - offer.total / 10000,
      coins: offer.total,
      goods: { wood: offer.wood * LOAD },
      hands: offer.hands,
      why: offer.why,
    };
  },
  build: (t, { place, to = place, form }) => {
    const c = buildCrossing(t, place, to, form as CrossingKind);
    return c ? [c.id] : [];
  },
  own: (t, _ask, from) =>
    crossingsOf(t)
      .filter((c) => c.id >= from && [...BRIDGES, 'stone'].includes(c.kind) && !isUnused(t, c))
      .map(({ id }) => id),
  isDone: (t, _ask, ids) =>
    crossingsOf(t).some((c) => ids.includes(c.id) && !c.ticksLeft && !c.closed && carriesCarts(t, c.id)),
  isIdle: (t, _ask, ids) => crossingsOf(t).every((c) => !ids.includes(c.id) || isUnused(t, c)),
};

/** The forms that an ask of this work may have, for the reader of saves. */
export const COUNCIL_FORMS: Partial<Record<CouncilWork, string[]>> = { ...FORMS, bridge: BRIDGES };

// ---------- the great works of a bigger town ----------
type Great = 'marketHall' | 'aqueduct';
/** The stages that one member asks for, and what he answers when a stage asks something. */
interface GreatWish {
  work: 'marketHall' | 'aqueduct' | 'pipe';
  kind: Great;
  stages: number[];
  answer?: string;
  /** Places for a new one, the best one first. */
  places?: (t: Town) => Wanted[];
  /** What a new one gives at this place. Undefined if it is of no use there. */
  fresh?: (t: Town, x: number, y: number) => { gives: string; worth: number } | undefined;
  /** What the next stage of this one gives. */
  more: (t: Town, b: Bld, stage: number) => string | undefined;
}
/** The next stage of this work can begin. */
const waitsFor = (b: Bld, stage: number) =>
  !b.site && !b.paused && !b.work!.running && b.work!.done === stage;
/** The fountains that drink from the tower of this aqueduct. */
const fountainsOf = (t: Town, b: Bld) =>
  t
    .listOf('fountain', ['fountain'])
    .filter((f) => towerServes(t, b, f.x, f.y))
    .map(({ id }) => id);
const great = ({ work, kind, stages, answer, places, fresh, more }: GreatWish): WorkDef => {
  const all = (t: Town) => t.state.blds.filter((b) => b.kind === kind);
  /** The building of this ask. A new one that the player has placed, and not begun, is the answer to "a new one" too. */
  const buildingOf = (t: Town, { bld, stage = 0 }: Wanted) =>
    bld === undefined ? all(t).find((b) => waitsFor(b, stage)) : t.bld(bld);
  const isBegun = (b: Bld, stage: number) =>
    (b.work!.done > stage || (b.work!.done === stage && b.work!.running)) &&
    (!answer || (kind === 'marketHall' && stage < MARKET_HALL.length - 1) || b.work!.answer === answer);
  const def: WorkDef = {
    find: (t) => {
      if (!t.rules.bigTown) return [];
      const next = all(t)
        .filter((b) => stages.includes(b.work!.done) && waitsFor(b, b.work!.done))
        .map((b): Wanted => ({ work, place: tileAt(t, b.x, b.y), stage: b.work!.done, bld: b.id }));
      const [best] = bestOf(t, next, def.offer);
      if (best) return [best];
      // One after the other: a second one waits until the first is ready.
      const isReady = all(t).every((b) => b.work!.done === stagesOf(t, b).length);
      return places && isReady ? bestOf(t, places(t), def.offer) : [];
    },
    offer: (t, ask) => {
      const { stage = 0, place } = ask;
      const b = buildingOf(t, ask);
      const [x, y] = xyOf(t, place);
      if (b ? !waitsFor(b, stage) : ask.bld !== undefined || !!placeProblem(t, kind, x, y)) return undefined;
      const news = b ? undefined : fresh?.(t, x, y);
      const gives = b ? more(t, b, stage) : news?.gives;
      const next = b ? stagesOf(t, b)[stage] : firstStage(t, kind, x, y);
      if (!gives || !next || !hasGoods(t, b, next.goods)) return undefined;
      const isPoor = t.state.money - next.coins < t.creditLimit;
      return {
        gives,
        worth: news?.worth ?? 1,
        coins: next.coins,
        goods: next.goods,
        hands: next.hands,
        bears: burdenOf(t, next),
        why: isPoor ? PLACE_PROBLEMS.money(next.coins, Math.floor(t.state.money)) : '',
        ...(!b && { isByHand: true }),
      };
    },
    build: (t, ask) => {
      const b = buildingOf(t, ask);
      return b && !startStage(t, b.id, undefined, answer) ? [b.id] : [];
    },
    own: (t, { bld, stage = 0 }, from) =>
      all(t)
        .filter((b) => (bld === undefined ? b.id >= from : b.id === bld) && isBegun(b, stage))
        .filter((b) => !def.isIdle!(t, { work, place: 0, stage }, [b.id]))
        .map(({ id }) => id),
    isDone: (t, { stage = 0 }, ids) =>
      ids.some((id) => {
        const b = t.bld(id);
        if (!b || b.work!.done <= stage) return false;
        if (kind === 'marketHall') return workingService(t, [id]);
        if (work === 'pipe') return fountainsOf(t, b).some((id) => workingService(t, [id]));
        // Each other stage adds to the town's common supply.
        return true;
      }),
    isIdle: (t, { stage = 0 }, ids) =>
      ids.every((id) => {
        const b = t.bld(id);
        if (!b) return true;
        if (b.work!.done <= stage) return false;
        return kind === 'marketHall'
          ? isIdleService(t, id)
          : work === 'pipe' && areIdle(t, fountainsOf(t, b));
      }),
    isTakenBack: (t, { stage = 0 }, ids) => ids.some((id) => t.bld(id) && !isBegun(t.bld(id)!, stage)),
  };
  return def;
};
const firstStage = (t: Town, kind: Great, x: number, y: number) =>
  billsHere(
    t,
    kind,
    kind === 'marketHall' ? MARKET_HALL : aqueductStages(springOffers(t, x, y)[0]?.line?.length ?? 1),
  )[0];
/** Free places for this building near the doors of these homes. */
function voicesNear(t: Town, homes: Bld[]) {
  const step = Math.max(1, Math.floor(homes.length / VOICES));
  return homes
    .filter((_, i) => i % step === 0)
    .map((home) => doorsOf(t, home)[0] ?? tileAt(t, home.x, home.y));
}

// One door per look before the meeting. Only the search is kept. The vote still uses the homes,
// prices, goods and rounds of the day itself. A change to the layout invalidates the search.
export function prepareHall(t: Town, look: number) {
  if (!t.rules.bigTown || look >= VOICES * 2) return;
  const near = voicesNear(t, homesOf(t))[look];
  if (near !== undefined) spotFor(t, 'marketHall', near);
}

function spotsNear(t: Town, kind: Kind, homes: Bld[]): number[] {
  const spots = voicesNear(t, homes)
    .map((near) => placeFor(t, kind, near))
    .filter((place) => place !== undefined);
  return [...new Set(spots)];
}

const marketHall = great({
  work: 'marketHall',
  kind: 'marketHall',
  stages: [0, 1, 2, 3],
  answer: 'beds',
  places: (t) => spotsNear(t, 'marketHall', homesOf(t)).map((place) => ({ work: 'marketHall', place })),
  fresh: (t, x, y) => {
    const { homes, shops } = hallPlan(t, x, y);
    if (homes.length < COUNCIL.hall.homes || shops.length < COUNCIL.hall.shops) return undefined;
    const all = MARKET_HALL.reduce((sum, { coins }) => sum + coins, 0);
    return { gives: words.gives.hall(homes.length, all), worth: homes.length + 10 * shops.length };
  },
  more: (t, _b, stage) => {
    const last = stage === MARKET_HALL.length - 1;
    // One hall with beds is enough for all merchants.
    if (last) return hasBeds(t) ? undefined : BIG_QUESTIONS.upperFloor.answers.beds.gives.split('.')[0];
    return STAGES[MARKET_HALL[stage].id].gives.replace(/\.$/, '');
  },
});
const aqueduct = great({
  work: 'aqueduct',
  kind: 'aqueduct',
  // The fourth one asks who drinks first, and that is not her question.
  stages: [0, 1, 2, 4],
  places: (t) =>
    isTime(t, 'aqueduct')
      ? spotsNear(t, 'aqueduct', homesOf(t)).map((place) => ({ work: 'aqueduct', place }))
      : [],
  fresh: (t, x, y) => {
    const [best] = springOffers(t, x, y);
    return best?.line
      ? { gives: words.gives.water(best.water, best.coins), worth: best.water - best.coins / 1000 }
      : undefined;
  },
  more: (t, b, stage) => words.gives.water(waterAt(t, b, stage + 1) - waterAt(t, b, stage)),
});
const pipe = great({
  work: 'pipe',
  kind: 'aqueduct',
  stages: [TOWER_STAGE - 1],
  answer: 'streets',
  more: (t, b, stage) => {
    const saved = firstPipeSaves(t, b, 'streets');
    return saved ? words.gives.pipe(waterAt(t, b, stage + 1) - waterAt(t, b, stage), saved) : undefined;
  },
});
const largeBaths: WorkDef = {
  find: (t) =>
    t.rules.bigTown && isTime(t, 'largeBaths') && !t.state.blds.some((b) => b.kind === 'largeBaths' && b.site)
      ? bestOf(
          t,
          spotsNear(t, 'largeBaths', homesOf(t)).map((place) => ({ work: 'largeBaths', place })),
          largeBaths.offer,
        )
      : [],
  offer: (t, { place }) => {
    const { cost, jobs, size, reach } = BUILDINGS.largeBaths;
    const [x, y] = xyOf(t, place);
    const problem = placeProblem(t, 'largeBaths', x, y);
    if (problem && problem !== 'money') return undefined;
    const near = homesOn(t, [...stepsAround(t, doorsAt(t, x, y, size), reach!).keys()]);
    const homes = [...near].filter((id) => wantsBaths(t, t.bld(id)!)).length;
    if (homes < COUNCIL.homes.building) return undefined;
    return {
      gives: words.gives.largeBaths(homes),
      worth: homes,
      coins: cost,
      goods: {},
      hands: jobs,
      why: whyNot(t, 'largeBaths', x, y) || (jobs > freeHands(t) ? words.noHands(jobs) : ''),
      isByHand: true,
    };
  },
  build: () => [],
  own: (t, _ask, from) => newService(t, 'largeBaths', from),
  isDone: (t, _ask, ids) => workingService(t, ids),
  isIdle: (t, _ask, ids) => areIdle(t, ids),
};

// The council asks for a place to sit. Every further stage belongs to the player.
/** The free slopes nearest to these homes, with a street or with a short gap to one. */
function slopesNear(t: Town, homes: Bld[]): number[] {
  const { street, away, looks } = COUNCIL.slope;
  const middle = (THEATRE.side - 1) / 2;
  const far = ({ x, y }: Place) =>
    Math.min(...homes.map((h) => Math.max(Math.abs(h.x - x - middle), Math.abs(h.y - y - middle))));
  const found: Place[] = [];
  const ranked = slopesOf(t.map)
    .map((place) => ({ place, far: far(place) }))
    .filter((one) => one.far <= away)
    .sort((a, b) => a.far - b.far);
  for (const { place } of ranked) {
    const { x, y } = place;
    // One hill is one look.
    if (found.some((o) => Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 3)) continue;
    const problem = placeProblem(t, 'theatre', x, y);
    if (problem && problem !== 'street') continue;
    if (problem && (gapTo(t, new Set(tilesIn(t, x, y, THEATRE.side)))?.length ?? Infinity) > street) continue;
    found.push(place);
    if (found.length === looks) break;
  }
  return found.map(({ x, y }) => tileAt(t, x, y));
}
const theatre: WorkDef = {
  find: (t) => {
    if (!t.rules.theatre || countPeople(t) < THEATRE.people[0] || t.listOf('theatre', ['theatre']).length)
      return [];
    const homes = homesOf(t).filter((h) => theatreWish(t, h));
    const ask = (place: number): Wanted => ({ work: 'theatre', place });
    const onSlope = bestOf(t, slopesNear(t, homes).map(ask), theatre.offer);
    // Level ground is the answer for a town without a slope in reach.
    return onSlope.length ? onSlope : bestOf(t, spotsNear(t, 'theatre', homes).map(ask), theatre.offer);
  },
  offer: (t, { place }) => {
    if (!t.rules.theatre || countPeople(t) < THEATRE.people[0]) return;
    const plan = theatreAt(t, ...xyOf(t, place));
    if (!plan?.back || !plan.street || !plan.gate || !plan.wishes.length) return;
    if (plan.problem && plan.problem !== 'street') return;
    const stage = theatreStages(plan.back)[0];
    if (!hasGoods(t, undefined, stage.goods)) return;
    return {
      gives: words.gives.theatre(plan.hear.length),
      // A hill saves on every stage that comes later.
      worth:
        plan.shops.length +
        plan.wishes.length / 4 -
        plan.hear.length -
        (plan.back === 'arches' ? plan.arches : plan.slope).coins / 100,
      coins: stage.coins + plan.street.length * STREET_COST,
      goods: stage.goods,
      hands: stage.hands,
      bears: burdenOf(t, stage),
      why: '',
      isByHand: true,
    };
  },
  build: () => [],
  own: (t, _ask, from) =>
    t
      .listOf('theatre', ['theatre'])
      .filter((b) => b.id >= from)
      .map((b) => b.id),
  isDone: (t, _ask, ids) => ids.every((id) => !!t.bld(id)?.work?.done),
};

/** The one table of works. To add one: write its name in types.ts, who wants it in data/council.ts, its words in
 * data/text/council.ts, and its row here. */
export const COUNCIL_WORKS: Record<CouncilWork, WorkDef> = {
  temple,
  theatre,
  food: service('food'),
  fountain: service('fountain'),
  baths: service('baths'),
  watch: service('watch'),
  garden: beauty('garden'),
  square: beauty('square'),
  statue: beauty('statue'),
  bridge,
  marketHall,
  aqueduct,
  pipe,
  largeBaths,
};

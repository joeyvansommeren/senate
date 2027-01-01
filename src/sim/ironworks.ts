// Ore, furnaces and red water. Ore is no good: it is too heavy to travel, so the works stand beside it and only bars leave. A town knows
// all this from its first day (freePlay.iron) or never. An older town has no ore in its land.
import { BUILDINGS } from '../data/buildings';
import { GOLD } from '../data/gold';
import { LOAD } from '../data/goods';
import { IRON, ORE_PLACES, type OrePlace } from '../data/iron';
import { IRON_WORDS } from '../data/text/iron';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { unitIsMade, unitsNow } from './effort';
import { isBelowGold } from './gold';
import { add, countMade, countUsed, noGoods, noRoom, type Wait } from './goods';
import { tilesIn, xyOf } from './ground';
import { fisheryAt } from './landing';
import { has, spaceIn } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, FreePlay, Kind, MapDef } from './types';

type Book = NonNullable<FreePlay['iron']>;
type Work = Book['places'][string];
export const ironOf = (t: Town): Book | undefined => (t.rules.iron ? t.state.freePlay?.iron : undefined);
export const placesOnMap = (map: Pick<MapDef, 'key'>): OrePlace[] => ORE_PLACES[map.key] ?? [];
export const orePlaces = (t: Town): OrePlace[] => (ironOf(t) ? placesOnMap(t.map) : []);
export const hasOre = (t: Town) => orePlaces(t).length > 0;
export const workAt = (t: Town, place: OrePlace): Work | undefined => ironOf(t)?.places[place.id];
const bookAt = (t: Town, place: OrePlace): Work => {
  const { places } = ironOf(t)!;
  places[place.id] ??= { taken: 0 };
  return places[place.id];
};

// ---------- in the land ----------
const rocks = new WeakMap<Uint8Array, Map<number, OrePlace>>();
/** Tiles of black rock. Nobody builds, paves or plants there. Beach ore lies loose on the sand and is in nobody's way. */
export function rockTiles(t: Town): ReadonlyMap<number, OrePlace> {
  if (!hasOre(t)) return NONE;
  let tiles = rocks.get(t.map.terrain);
  if (!tiles) {
    tiles = new Map(
      placesOnMap(t.map)
        .filter(({ kind }) => kind !== 'beach')
        .flatMap((place) => tilesIn(t, place.x, place.y, place.size).map((tile) => [tile, place] as const)),
    );
    rocks.set(t.map.terrain, tiles);
  }
  return tiles;
}
const NONE: ReadonlyMap<number, OrePlace> = new Map();
/** The ore at this tile, on a beach too. */
export const oreAt = (t: Town, tile: number): OrePlace | undefined => {
  const [x, y] = xyOf(t, tile);
  return orePlaces(t).find((one) => x >= one.x && y >= one.y && x < one.x + one.size && y < one.y + one.size);
};
/** Units that somebody can still take. */
export function oreLeft(t: Town, place: OrePlace): number {
  const work = workAt(t, place);
  if (place.kind === 'beach') return work?.lies ?? place.units / 2;
  if (work?.closed !== undefined) return 0;
  return place.units + (work?.deeper ? IRON.deeper.units : 0) - (work?.taken ?? 0);
}
export const isDug = (t: Town, place: OrePlace) => (workAt(t, place)?.taken ?? 0) > 0;

// ---------- the works ----------
type Spot = Pick<Bld, 'x' | 'y'> & { id?: number };
const gapTo = ({ x, y }: Spot, place: OrePlace) => {
  const last = BUILDINGS.ironworks.size - 1;
  return Math.max(
    place.x - x - last,
    x - place.x - place.size + 1,
    place.y - y - last,
    y - place.y - place.size + 1,
  );
};
const isUsed = (t: Town, place: OrePlace, me?: number) =>
  t.listOf('ironworks', ['ironworks']).some((b) => b.id !== me && b.ore === place.id);
/** The ore for works here: the nearest place that still has some and that nobody else works. */
export const oreFor = (t: Town, at: Spot): OrePlace | undefined =>
  orePlaces(t)
    .filter((place) => gapTo(at, place) <= IRON.within && !isUsed(t, place, at.id) && oreLeft(t, place) > 0)
    .sort((a, b) => gapTo(at, a) - gapTo(at, b))[0];
export const oreProblem = (t: Town, at: Spot) => (oreFor(t, at) ? undefined : 'ore');
export const oreOf = (t: Town, b: Bld): OrePlace | undefined => orePlaces(t).find(({ id }) => id === b.ore);
/** On the day that it is placed. */
export function claimOre(t: Town, b: Bld) {
  if (b.kind === 'ironworks') b.ore = oreFor(t, b)?.id;
}
/** No ore, no hands: whoever sits beside an empty hill is free for other work. */
export function ironHands(t: Town, b: Bld): number {
  const place = oreOf(t, b);
  if (!place || !oreLeft(t, place)) return 0;
  return IRON.hands * IRON.furnaces[place.kind];
}
const isWet = (t: Town, place: OrePlace) => {
  const work = workAt(t, place);
  return place.kind === 'tunnel' && !!work && work.taken >= IRON.water.at && !work.drained;
};
/** Units of iron in a month with all hands. */
export function paceOf(t: Town, place: OrePlace): number {
  const deep = workAt(t, place)?.deeper ? IRON.deeper.pace : 1;
  return IRON.perMonth * IRON.furnaces[place.kind] * deep * (isWet(t, place) ? 1 - IRON.water.less : 1);
}
export const woodFor = (place: OrePlace) => IRON.wood + (place.kind === 'tunnel' ? IRON.props : 0);
/** Whole units of wood for the next one of iron. In a tunnel every second one takes a prop. */
const woodNow = (t: Town, place: OrePlace) =>
  Math.floor(((workAt(t, place)?.taken ?? 0) + 1) * woodFor(place)) -
  Math.floor((workAt(t, place)?.taken ?? 0) * woodFor(place));

/** One tick of the furnaces. */
export function stepIronworks(t: Town, b: Bld, tick: number) {
  const place = oreOf(t, b);
  if (!place) return;
  const units = unitsNow(t, b, tick, paceOf(t, place));
  if (!units || ironWait(t, b)) return;
  unitIsMade(t, b);
  const wood = woodNow(t, place);
  add(b, 'wood', -wood);
  countUsed(t, 'wood', wood);
  add(b, 'iron', units);
  countMade(t, 'iron', units);
  const work = bookAt(t, place);
  if (place.kind === 'beach') work.lies = oreLeft(t, place) - units;
  const before = work.taken;
  work.taken += units;
  work.last = t.month();
  if (before < IRON.water.at && work.taken >= IRON.water.at && place.kind === 'tunnel') say(t, b, 'water');
  if (!oreLeft(t, place)) say(t, b, place.kind === 'tunnel' && !work.deeper ? 'thin' : 'empty');
}
const say = (t: Town, b: Bld, what: 'water' | 'thin' | 'empty') =>
  addNotice(
    t,
    t.state.freePlay!,
    'news',
    `iron-${what}-${b.id}`,
    IRON_WORDS.news[what],
    b.y * t.map.size + b.x,
  );
/** Why nobody digs or burns there now. */
export function ironWait(t: Town, b: Bld): Wait | undefined {
  const place = oreOf(t, b);
  if (!place || !oreLeft(t, place))
    return { why: 'rest', text: IRON_WORDS.empty[place?.kind === 'beach' ? 'beach' : 'hill'] };
  if (!spaceIn(t, b, 'iron')) return { why: 'room', text: noRoom(t, 'iron') };
  if (has(b, 'wood') < woodNow(t, place))
    return { why: 'goods', text: place.kind === 'tunnel' ? IRON_WORDS.props : noGoods(t, 'wood') };
  return undefined;
}

// ---------- what the player decides ----------
export type IronAct = 'drain' | 'deeper' | 'close';
/** What the mine asks now. Nobody has to answer. */
export function ironAsks(t: Town, b: Bld): IronAct[] {
  const place = oreOf(t, b);
  const work = place && workAt(t, place);
  if (!work || b.site || place.kind !== 'tunnel' || work.closed !== undefined) return [];
  if (!oreLeft(t, place)) return work.deeper ? ['close'] : ['deeper', 'close'];
  return isWet(t, place) ? ['drain'] : [];
}
export const priceOfAct = (act: IronAct) =>
  act === 'drain' ? IRON.water.coins : act === 'deeper' ? IRON.deeper.coins : 0;
export function doIronAct(t: Town, id: number, act: IronAct): boolean {
  const b = t.bld(id);
  const coins = priceOfAct(act);
  if (!b || !ironAsks(t, b).includes(act) || t.state.money - coins < t.creditLimit) return false;
  const work = bookAt(t, oreOf(t, b)!);
  if (act === 'drain') work.drained = true;
  else if (act === 'deeper') work.deeper = true;
  else work.closed = t.month();
  if (coins) {
    t.state.money -= coins;
    note(t, 'upkeep', -coins);
  }
  t.revision++;
  return true;
}

// ---------- red water ----------
/** The brook below a tunnel runs red from the first basket on, and for a long time after the last. */
export function redPlace(t: Town): OrePlace | undefined {
  return orePlaces(t).find((place) => {
    const work = workAt(t, place);
    if (place.kind !== 'tunnel' || work?.last === undefined) return false;
    const until = work.closed === undefined ? work.last + IRON.red.after : work.closed + IRON.red.closed;
    return t.month() <= until;
  });
}
const isInPlume = (t: Town, { mouth }: OrePlace, tiles: number[]) =>
  !!mouth &&
  tiles.some((tile) => {
    const [x, y] = xyOf(t, tile);
    return Math.hypot(x - mouth[0], y - mouth[1]) <= IRON.plume;
  });
/** The part of a year that the fishers of this ground lose to what comes down the brook. Brown and red do not add up. */
export function lostBelow(t: Town, tiles: number[]): number {
  const red = redPlace(t);
  return Math.max(isBelowGold(t, tiles) ? GOLD.fish : 0, red && isInPlume(t, red, tiles) ? IRON.fish : 0);
}
export const isBelowIron = (t: Town, tiles: number[]) => {
  const red = redPlace(t);
  return !!red && isInPlume(t, red, tiles);
};
/** No aqueduct drinks from this spring now. */
export const isRedSpring = (t: Town, spring: number) => redPlace(t)?.spoils === spring;
/** Landings that a tunnel here would take fish from. */
export const landingsBelowIron = (t: Town, place: OrePlace) =>
  t.listOf('landing', ['landing']).filter((b) => {
    const fishery = fisheryAt(t, b);
    return !!fishery && isInPlume(t, place, fishery.ground.tiles);
  });

/** The first of the month: the winter brings new ore to the beach, and takes back what is too much. */
export function stepIron(t: Town) {
  const { month } = today(t);
  if (!IRON.storms.months.includes(month)) return;
  for (const place of orePlaces(t)) {
    if (place.kind !== 'beach') continue;
    const lies = Math.min(place.units, oreLeft(t, place) + IRON.storms.units);
    if (lies !== oreLeft(t, place)) bookAt(t, place).lies = lies;
  }
}

/** Loads a year with all hands and all wood, and what they burn. */
export function ironYear(t: Town, place: OrePlace) {
  const most = (paceOf(t, place) * 12) / LOAD;
  const loads = place.kind === 'beach' ? Math.min(most, (4 * IRON.storms.units) / LOAD) : most;
  return { loads, wood: loads * woodFor(place) };
}

/** Is this book one that the game could have written? */
export function wholeIron({
  freePlay,
  blds,
  tick,
  map,
}: Pick<Town['state'], 'freePlay' | 'blds' | 'tick' | 'map'>) {
  const book = freePlay?.iron;
  const works = blds.filter(({ kind }) => kind === 'ironworks');
  const places = placesOnMap({ key: map });
  const isId = (id: string | undefined) => places.some((place) => place.id === id);
  if (blds.some((b) => b.ore !== undefined && b.kind !== 'ironworks')) return false;
  if (!book) return !works.length;
  if (freePlay?.scenario || !book.places || typeof book.places !== 'object') return false;
  if (!works.every((b) => b.ore !== undefined && isId(b.ore))) return false;
  if (new Set(works.map(({ ore }) => ore)).size < works.length) return false;
  const now = Math.floor(tick / MONTH);
  const isCount = (n: unknown, most: number) =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
  return Object.entries(book.places).every(([id, work]) => {
    const place = places.find((one) => one.id === id);
    if (!place || !work || typeof work !== 'object') return false;
    const { taken, lies, last, drained, deeper, closed } = work;
    const isTunnel = place.kind === 'tunnel';
    const most =
      place.kind === 'beach' ? Number.MAX_SAFE_INTEGER : place.units + (deeper ? IRON.deeper.units : 0);
    return (
      isCount(taken, most) &&
      (lies === undefined || (place.kind === 'beach' && isCount(lies, place.units))) &&
      (last === undefined ? !taken : isCount(last, now)) &&
      (closed === undefined || (isTunnel && isCount(closed, now))) &&
      [drained, deeper].every((flag) => flag === undefined || (isTunnel && flag === true))
    );
  });
}
export const isIronKind = (kind: Kind) => kind === 'ironworks';

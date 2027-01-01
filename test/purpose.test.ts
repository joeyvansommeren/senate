// Every good has a source, and everything that a building needs can be had on its map. Asked of the tables, so it takes a second and
// needs no played town. See docs/review/30-a-purpose-for-everything.md. Who adds a map, a partner, a building or a good is asked here.
import { expect, test } from 'bun:test';
import { aqueductStages, FUEL, MARKET_HALL } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { ELITE_LEVELS } from '../src/data/elite';
import { CROPS } from '../src/data/fields';
import { godStages, isGod } from '../src/data/gods';
import { ALL_GOODS, GOOD_DEFS } from '../src/data/goods';
import { GREAT, isGreat } from '../src/data/greatWorks';
import { HULLS, NEW_SAIL } from '../src/data/hulls';
import { BRINGS, FETCHES } from '../src/data/making';
import { FREE_MAPS } from '../src/data/maps';
import { GUESTS, isPostKind, POST_STAGES } from '../src/data/posts';
import { ROCK_FIELDS } from '../src/data/rockFields';
import { theatreStages } from '../src/data/theatre';
import { partnersOf } from '../src/data/trade';
import { isWare, OPENS, WARE_TRADE } from '../src/data/wares';
import { SECOND_CHANNEL, type StageDef, WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { placeProblem } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Good, Kind, MapDef, Partner, Stock } from '../src/sim/types';
import { near } from './towns';

/** Goods that only one land has, on purpose. They do not travel, or they carry a story of that place. */
const LOCAL: Partial<Record<Good, string>> = {
  shellfish: 'river-mouth',
  sauce: 'river-mouth',
  beer: 'comum',
};

/** A town on this land that has lived long enough for every building and every guest. */
function oldTown(map: MapDef) {
  const t = new Town(map, 'freePlay');
  const book = t.state.freePlay!;
  book.rank = 4;
  return t;
}
/** Can this stand anywhere here? "closed" is the answer of a rule or of the land, and never that of one tile. */
function canStand(t: Town, kind: Kind) {
  if (kind === 'quarry') return !!ROCK_FIELDS[t.map.key]?.length;
  // These two wait for a day in the life of a town.
  if (kind === 'mint') return true;
  if (kind === 'brewhouse') return t.map.key === LOCAL.beer;
  if (kind === 'family') return t.map.fixed.some((one) => one.kind === kind);
  if (isGreat(kind)) return GREAT[kind].maps.includes(t.map.key);
  return placeProblem(t, kind, 0, 0) !== 'closed';
}
const kindsOn = (t: Town) => (Object.keys(BUILDINGS) as Kind[]).filter((kind) => canStand(t, kind));
/** Those who trade from the first day, and those who come with an inn or a port. */
const tradersOn = ({ map }: Town): Partner[] => [
  ...partnersOf(map),
  ...(GUESTS[map.key] ?? []).map(({ partner }) => partner),
];
const sells = (t: Town, partner: Partner, good: Good) =>
  !!(t.rules.partners[partner].sells[good] || (isWare(good) && WARE_TRADE[partner]?.sells[good]));

/** Who makes it here, or brings it. */
function sourcesOf(t: Town, good: Good): string[] {
  return [
    ...kindsOn(t).filter((kind) => BRINGS[kind] === good),
    ...Object.values(CROPS).flatMap((crop) => (crop.good === good ? ['farmhouse'] : [])),
    ...tradersOn(t).filter((partner) => sells(t, partner, good)),
  ];
}
/** What makes the town know a good that it does not know on its first day: a building, or a guest who brings it. */
function openersOf(t: Town, good: Good): string[] {
  if (!isWare(good)) return ['the first day'];
  return [
    ...kindsOn(t).filter((kind) => OPENS[kind]?.includes(good)),
    ...(GUESTS[t.map.key] ?? []).flatMap(({ partner }) => (sells(t, partner, good) ? [partner] : [])),
  ];
}

const goodsOf = (stages: StageDef[]) => stages.flatMap(({ goods }) => Object.keys(goods) as Good[]);
const keysOf = (...stocks: Stock[]) => stocks.flatMap((stock) => Object.keys(stock) as Good[]);
/** Everything that this building asks for from its first stone to its last day. */
function needsOf(kind: Kind): Good[] {
  const stages: Good[] = isGreat(kind)
    ? goodsOf(GREAT[kind].stages)
    : isGod(kind)
      ? goodsOf(godStages(kind))
      : isPostKind(kind)
        ? goodsOf(POST_STAGES[kind])
        : kind === 'conduit'
          ? goodsOf([...WORKS.conduit, SECOND_CHANNEL])
          : kind === 'temple'
            ? goodsOf(WORKS.temple)
            : kind === 'marketHall'
              ? goodsOf(MARKET_HALL)
              : kind === 'aqueduct'
                ? [...goodsOf(aqueductStages(20)), ...goodsOf(aqueductStages(20, true))]
                : kind === 'theatre'
                  ? [...goodsOf(theatreStages('arches')), ...goodsOf(theatreStages('arches', 'stone'))]
                  : kind === 'slip'
                    ? [...Object.values(HULLS).flatMap(({ steps }) => goodsOf(steps)), ...keysOf(NEW_SAIL)]
                    : [];
  const daily: Good[] =
    kind in FUEL
      ? ['wood']
      : kind === 'mint'
        ? ['silver', 'wood']
        : kind === 'elite'
          ? keysOf(...ELITE_LEVELS.map(({ pack }) => pack))
          : kind === 'patron'
            ? ['wine', 'oil']
            : [];
  return [...new Set([...stages, ...daily, ...(FETCHES[kind] ?? [])])];
}

test('every good has a source on every land, or is the good of one land on purpose', () => {
  for (const map of FREE_MAPS) {
    const t = oldTown(map);
    for (const good of ALL_GOODS) {
      const hasIt = sourcesOf(t, good).length > 0 && openersOf(t, good).length > 0;
      const isMeant = !LOCAL[good] || LOCAL[good] === map.key;
      expect(hasIt, `${good} at ${map.key}: from ${sourcesOf(t, good)}, known by ${openersOf(t, good)}`).toBe(
        isMeant,
      );
    }
  }
});

test('everything that a building needs can be had on its map, and the building itself makes it known', () => {
  for (const map of FREE_MAPS) {
    const t = oldTown(map);
    const firstDay = new Town(map, 'freePlay').rules.goods;
    for (const kind of kindsOn(t))
      for (const good of needsOf(kind)) {
        const what = `${good} for the ${kind} at ${map.key}`;
        expect(sourcesOf(t, good), what).not.toEqual([]);
        // A building that waits for a good of which nobody has heard would wait for ever.
        if (isWare(good)) expect(firstDay.includes(good) || OPENS[kind]?.includes(good), what).toBe(true);
      }
  }
});

test('the tables of this test are whole: nothing is asked for that no good is', () => {
  for (const kind of Object.keys(BUILDINGS) as Kind[])
    for (const good of needsOf(kind)) expect(GOOD_DEFS[good], `${kind} ${good}`).toBeDefined();
  expect(needsOf('port')).toContain('iron');
  expect(needsOf('greatTemple')).toContain('bronze');
  expect(needsOf('brickyard')).toEqual(['clay', 'wood']);
  expect(needsOf('mint')).toEqual(['silver', 'wood']);
});

test('a saved town that fished before there was salt can buy it when it opens, and one from before the summer heat cannot', () => {
  for (const map of FREE_MAPS)
    for (const isOld of [false, true]) {
      const t = new Town(map, 'freePlay');
      t.state.freePlay!.card = -1;
      t.state.money = 100000;
      if (isOld) delete t.state.freePlay!.shore;
      near(t, 'landing');
      // As the game wrote it when a landing did not know of salt.
      delete t.state.freePlay!.wares;
      const town = loadTown(saveTown(t)).town!;
      expect(town.rules.goods.includes('salt'), map.key).toBe(!isOld);
      if (isOld) continue;
      const seller = partnersOf(map).find((partner) => sells(town, partner, 'salt'))!;
      expect(town.setTrade(seller, 'salt', { kind: 'buy', loads: 1 }), map.key).toBe('');
    }
});

test('who builds a landing can buy salt on every land, and a town from before the summer heat hears nothing of it', () => {
  for (const map of FREE_MAPS)
    for (const isOld of [false, true]) {
      const t = new Town(map, 'freePlay');
      t.state.freePlay!.card = -1;
      t.state.money = 100000;
      if (isOld) delete t.state.freePlay!.shore;
      expect(t.rules.goods).not.toContain('salt');
      near(t, 'landing');
      expect(t.rules.goods.includes('salt'), map.key).toBe(!isOld);
      if (isOld) continue;
      const seller = partnersOf(map).find((partner) => sells(t, partner, 'salt'))!;
      expect(t.setTrade(seller, 'salt', { kind: 'buy', loads: 1 }), map.key).toBe('');
      const store = near(t, 'store');
      for (let i = 0; i < 14 * MONTH && !store.stock.salt; i++) {
        store.staffed = true;
        t.step();
      }
      expect(store.stock.salt, map.key).toBeGreaterThan(0);
      expect(loadTown(saveTown(t)).town!.rules.goods).toContain('salt');
    }
});

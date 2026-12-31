// The corner after the first Decent home: the next rank, one act for it, and what always speaks. The best proof is a player who
// does only what it says.
import { expect, setDefaultTimeout, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { OFFERS } from '../src/data/freePlay';
import { COMUM, FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { RANK_ACT_WORDS } from '../src/data/text/rankActs';
import { MONTH } from '../src/data/year';
import { layFarm } from '../src/sim/fields';
import { waitOf } from '../src/sim/goods';
import { doorsAt, doorsOf, stepsAround, tilesIn, waterUsed, xyOf } from '../src/sim/ground';
import { nextRank, rankOf } from '../src/sim/rank';
import { canDo, lookOf, PLENTY, RANK_ACTS, stepCorner } from '../src/sim/rankActs';
import { loadTown, saveTown } from '../src/sim/save';
import { newStreetTo, streetWays } from '../src/sim/spots';
import { guide } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import { Town } from '../src/sim/town';
import type { Kind, State } from '../src/sim/types';
import { waterSupply } from '../src/sim/works';
import { isStuck } from '../src/view/pictures';
import { type FreeLog, followGuide } from './players/free';
import { middleOf, starts, varied } from './players/starts';

setDefaultTimeout(120_000);

/** Six years of a player who does only what the corner says, on each map. */
const LIVES = FREE_MAPS.map((map) => {
  const t = new Town(map, 'freePlay', 'roman');
  const log: FreeLog = { tasks: [], built: [] };
  const ranks: number[] = [];
  const asked: { act: string; month: number }[] = [];
  /** Markers that a walk joins to fewer than three homes. */
  const useless: string[] = [];
  const empty: string[] = [];
  let grown: string | undefined;
  for (let i = 0; i < 72 * MONTH; i++) {
    const { corner } = t.state.freePlay!;
    if (corner && (corner.act !== asked.at(-1)?.act || corner.month !== asked.at(-1)?.month))
      asked.push({ act: corner.act, month: corner.month });
    const now = t.state.tick % 100 ? null : guide(t);
    if (now?.task.includes('Choose') && !now.offers?.length) empty.push(`${t.month()} ${now.task}`);
    if (now?.id === 'rank-shrine' && now.tool === 'shrine') {
      const { reach, size } = BUILDINGS.shrine;
      const doors = doorsAt(t, ...xyOf(t, now.place!), size);
      const near = t.state.blds.filter((b) => {
        if (b.kind !== 'plot' || !b.live) return false;
        const ways = stepsAround(t, doorsOf(t, b), reach!);
        return doors.some((door) => ways.has(door));
      });
      // A rich town may build one for a single home.
      if (near.length < (t.state.money >= PLENTY ? 1 : 3)) useless.push(`${t.month()}: ${near.length} homes`);
    }
    // Before he does it, so that the act still stands there.
    if (rankOf(t) === 2 && now?.id.startsWith('rank-') && now.tool && canDo(now)) grown ??= saveTown(t);
    followGuide(t, 0, log);
    t.step();
    t.news.length = 0;
    if (rankOf(t) > ranks.length) ranks.push(t.month());
  }
  return { map, t, log, ranks, asked, useless, empty, grown: grown! };
});

for (const { map, t, ranks, asked, useless, empty } of LIVES) {
  test(`${map.key}: who does only what the corner says becomes a market town, and no act is for nobody`, () => {
    expect(t.state.freePlay!.ruined).toBe(false);
    // Vicus and Forum. The next two are still to come: see docs/plan/13-the-quiet-years.md.
    expect(ranks.length).toBeGreaterThanOrEqual(2);
    expect(ranks[1]).toBeLessThanOrEqual(60);
    expect(useless).toEqual([]);
    expect(empty).toEqual([]);
    // Before the places were counted it was forty.
    expect(t.state.blds.filter((b) => b.kind === 'shrine').length).toBeLessThanOrEqual(8);
  });

  test(`${map.key}: at most one new request a month`, () => {
    const months = asked.map(({ month }) => month);
    expect(asked.length).toBeGreaterThan(5);
    expect(new Set(months).size).toBe(months.length);
    expect(asked.every(({ act }) => (RANK_ACTS as string[]).includes(act))).toBe(true);
  });
}

const noRoomTasks = new Set((Object.keys(BUILDINGS) as Kind[]).map(RANK_ACT_WORDS.noRoom));
const open = (text: string) => loadTown(text).town!;
const [{ grown }] = LIVES;

test('the act stays the same after a save, and a town from before it opens and hears one next month', () => {
  const t = open(grown);
  expect(nextRank(t)?.def.id).toBe('praefectura');
  const now = guide(t);
  expect(now?.id).toStartWith('rank-');
  expect(guide(open(saveTown(t)))).toEqual(now);
  const old = JSON.parse(grown) as { state: State };
  old.state.freePlay!.corner = undefined;
  const town = open(JSON.stringify(old));
  for (let i = 0; i <= MONTH; i++) town.step();
  expect(town.state.freePlay!.corner).toBeDefined();
  for (const corner of [
    { act: 'dance', month: 3 },
    { act: 'plots', month: -1 },
    { act: 'plots', month: 3, plots: 1.5 },
  ]) {
    old.state.freePlay!.corner = corner;
    expect(loadTown(JSON.stringify(old)).town).toBeNull();
  }
});

test('looking at the corner changes nothing: the same play gives the same town, however often somebody looks', () => {
  const live = (every: number) => {
    const t = new Town(VALLEY, 'freePlay', 'stern');
    const log: FreeLog = { tasks: [], built: [] };
    for (let i = 0; i < 60 * MONTH; i++) {
      if (every && t.state.tick % every === 0) guide(t);
      followGuide(t, 1, log);
      t.step();
      t.news.length = 0;
    }
    return saveTown(t);
  };
  expect(live(37) === live(0)).toBe(true);
});

test('hunger speaks after the first Decent home too, with something to do', () => {
  const t = open(grown);
  for (const b of t.state.blds) {
    for (const good of ['grain', 'bread', 'beans', 'pork', 'fish'] as const)
      if (b.stock[good]) b.stock[good] = 0;
  }
  // And nobody carries a harvest home.
  t.state.walkers = [];
  const now = guide(t)!;
  expect(now.id).toBe('hunger');
  expect(canDo(now)).toBe(true);
});

test('an empty chest speaks: he names the goods that lie there, and asks for no building', () => {
  const t = open(grown);
  t.state.money = -40;
  const now = guide(t)!;
  expect(now.tool && now.tool in BUILDINGS ? BUILDINGS[now.tool as Kind].cost : 0).toBe(0);
});

test('a building that no street joins to the gate has a sign on the map, and the corner asks for the street', () => {
  const t = open(grown);
  const farm = t.state.blds.find((b) => b.kind === 'claypit')!;
  const doors = new Set(tilesIn(t, farm.x - 2, farm.y - 2, BUILDINGS.claypit.size + 4));
  const [bx, by] = [farm.x, farm.y];
  expect(isStuck(t, farm)).toBe(false);
  // One tile of street stays beside it, so "no street touches it" would not be true.
  const beside = doorsOf(t, farm)[0];
  for (const tile of doors)
    if (t.state.roads[tile] && tile !== beside && !t.buildingAt[tile]) t.state.roads[tile] = 0;
  for (let ring = 3; ring < 6 && waitOf(t, farm).why !== 'gate'; ring++) {
    for (const tile of tilesIn(
      t,
      Math.max(0, bx - ring),
      Math.max(0, by - ring),
      BUILDINGS.claypit.size + 2 * ring,
    ))
      if (t.state.roads[tile] && tile !== beside) t.state.roads[tile] = 0;
    t.rebuild(true);
  }
  t.rebuild(true);
  expect(waitOf(t, farm).why).toBe('gate');
  expect(isStuck(t, farm)).toBe(true);
  for (const b of t.state.blds) if (b.kind === 'granary') b.stock.grain = 300;
  const now = guide(t)!;
  expect(['cutOff', 'hunger']).toContain(now.id);
});

test('the second channel never begins on credit: its price goes with it, however low the chest is', () => {
  const t = open(grown);
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  Object.assign(conduit.work!, { done: 2, running: false, ticksLeft: 0 });
  // Decent homes want baths, and the fountains have left no water for them.
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  for (const home of homes) home.q = 2;
  t.state.freePlay!.rank = 3;
  while (waterSupply(t) - waterUsed(t) >= BUILDINGS.baths.water!)
    t.state.blds.push({ ...conduit, id: t.state.next++, kind: 'fountain', x: 0, y: 0, work: undefined });
  t.rebuild();
  for (const money of [150, 390, 2000]) {
    t.state.money = money;
    const act = lookOf({ ...sceneOf(t), book: t.state.freePlay! }, 'baths');
    expect(act, `${money} coins`).toMatchObject({ id: 'conduit', coins: 400 });
  }
});

// On the strict level these two towns live on credit in their third year, and there is land that they could still buy.
for (const offer of [0, 1])
  test(`comum, ${OFFERS[COMUM.key][offer].tool}: below zero the corner asks for nothing that costs coins, but for a field that replaces bought grain`, () => {
    const t = new Town(COMUM, 'freePlay', 'stern');
    const log: FreeLog = { tasks: [], built: [] };
    const costly: string[] = [];
    let below = 0;
    while (t.month() < 30) {
      const now = t.state.tick % 100 || t.state.money >= 0 ? null : guide(t);
      if (now?.id === 'debt') {
        below++;
        const fields = now.offers?.map(({ tool }) => tool) ?? [];
        const isField = fields.length === 1 && fields[0] === 'farmhouse';
        const isCheap = isField && t.state.money - BUILDINGS.farmhouse.cost >= -250;
        // More crops at a farmhouse that stands already are the other thing that he may name.
        const isWrong = fields.length ? !isCheap : now.tool && now.tool !== 'field';
        if (isWrong) costly.push(`${t.month()} ${now.task}`);
      }
      followGuide(t, offer, log);
      t.step();
      t.news.length = 0;
    }
    expect(below).toBeGreaterThan(5);
    expect(costly).toEqual([]);
  }, 60000);

test('comum, landing: on credit the corner names one farmhouse, with the whole price and the reason', () => {
  const t = new Town(COMUM, 'freePlay', 'stern');
  const log: FreeLog = { tasks: [], built: [] };
  let now = guide(t);
  while (t.month() < 30 && !(now?.id === 'debt' && now.offers)) {
    followGuide(t, 0, log);
    t.step();
    t.news.length = 0;
    if (t.state.tick % 100 === 0) now = guide(t);
  }
  const [{ tool, place, end }] = now!.offers!;
  expect(now!.offers).toHaveLength(1);
  const before = t.state.money;
  // The street to it is in the price.
  if (end !== undefined) t.pave(newStreetTo(t, streetWays(t), end));
  expect(tool).toBe('farmhouse');
  expect(layFarm(t, ...xyOf(t, place))).toBeTruthy();
  expect(now!.say).toContain(`costs ${Math.round(before - t.state.money)} coins`);
  expect(t.state.money).toBeGreaterThanOrEqual(-250);
}, 60000);

// These two stood still for years: the rules kept an act for which the card found no place, and one walled-in plot held all up.
for (const [map, offer] of [
  [VALLEY, 2],
  [RIVER_MOUTH, 2],
] as const)
  test(`${map.key}, ${OFFERS[map.key][offer].tool}: "there is no room" does not stay for long, and no marker is out of reach`, () => {
    // One start is chance, so the middle of five counts. Months without room in nine starts: 1.0 to 1.2 in the valley, and 1.0 to 3.7
    // at the river mouth, where the middle is 1.3. The river mouth had 4 here, when all its towns shared one half year.
    const waits = starts(5).map((start) => {
      const t = varied(new Town(map, 'freePlay'), start);
      const log: FreeLog = { tasks: [], built: [] };
      let since = 0;
      let longest = 0;
      const lost: string[] = [];
      for (let i = 0; i < 120 * MONTH; i++) {
        if (t.state.tick % 100 === 0) {
          const now = guide(t);
          if (!now || !noRoomTasks.has(now.task)) since = t.state.tick;
          longest = Math.max(longest, t.state.tick - since);
          if (now?.id === 'street-for' && !streetWays(t).tiles.has(now.place!))
            lost.push(`${t.month()} ${now.task}`);
        }
        followGuide(t, offer, log);
        t.step();
        t.news.length = 0;
      }
      expect(lost).toEqual([]);
      return { months: longest / MONTH, coins: t.state.money };
    });
    expect(middleOf(waits.map(({ months }) => months))).toBeLessThanOrEqual(2);
    // He goes on building: with a chest of thousands and nothing to do he would be alone.
    expect(middleOf(waits.map(({ coins }) => coins))).toBeLessThan(2000);
  }, 240000);

test('after the first warm roof the corner asks for the watch', () => {
  const t = open(grown);
  const free = t.state.freePlay!;
  t.state.money = 2000;
  t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'watch');
  t.rebuild();
  free.fire = { month: t.month() };
  free.corner = { act: 'land', month: t.month() - 1 };
  const f = { ...sceneOf(t), book: free };
  for (let look = 0; look < 30; look++) stepCorner(f, look);
  expect(free.corner.act).toBe('watch');
});

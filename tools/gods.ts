// What the power of each god is worth: bun tools/gods.ts <map 0-2> <trade 0-4> <start> [god ...]. One line of JSON for each pair.
// The steward plays one town. When it passes a size, it is copied: one town gets a temple with a roof, far from its streets, so that
// its altar and its walls help nobody, and the other gets none. Both go on for three years. The price is not in it.
// "houses": both towns have two or four rich houses, at a corner without a garden. They have all that they ask for but the beauty: so
// they stand on the level that the beauty of their place allows. They fetch and eat what the town has.
// "give": both towns get an open temple beside a street, and one of them gives whenever it can. So the difference is the offering.

import { BEAUTY } from '../src/data/beauty';
import { GOD_IDS, type God, isGod, OPEN, ROOF } from '../src/data/gods';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { MONTH, SCHEDULE } from '../src/data/year';
import { beautyOf } from '../src/sim/beauty';
import { eliteSite, elitesOf, familyArrives } from '../src/sim/elite';
import { isWelcome } from '../src/sim/gods';
import { doorsAt, placeProblem } from '../src/sim/ground';
import { countPeople, hasNeed } from '../src/sim/homes';
import { giveOffering } from '../src/sim/offerings';
import { newBuilding, Town } from '../src/sim/town';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

MODES.freePlay.gods = true;
const YEARS = 3;

const args = process.argv.slice(2);
const gives = args.includes('give');
const houses = args.includes('houses');
/** With rich houses only towns that may have two and four of them. */
const SIZES = houses ? [600, 1000] : [300, 600, 1000];
const HOUSES: Record<number, number> = { 600: 2, 1000: 4 };
const [mapAt = 0, tradeAt = 0, start = 0] = args.filter((a) => /^\d+$/.test(a)).map(Number);
const asked = args.filter((a): a is God => isGod(a as God));
const gods = asked.length ? asked : [...GOD_IDS];
const map = FREE_MAPS[mapAt];
const trade = Object.values(TRADES)[tradeAt];

const INCOME = ['taxes', 'sold', 'gold', 'rewards', 'wages', 'upkeep', 'bought'] as const;

/** The same player in a copy of his town. */
function copyOf(player: Steward): Steward {
  const copy = new Steward(map, trade);
  for (const [key, value] of Object.entries(player))
    if (key !== 't' && typeof value !== 'function') Object.assign(copy, { [key]: structuredClone(value) });
  copy.t = new Town(map, structuredClone(player.t.state));
  return copy;
}
/** A free place without a street. Only the hunters of Diana need one for their cart. */
function raise(t: Town, god: God, done: number) {
  const { size } = t.map;
  const needsStreet = gives || god === 'diana';
  const wanted = needsStreet ? [undefined, 'godWants', 'godPlaces'] : ['street'];
  for (let tile = size * size - 1; tile >= 0; tile--) {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    if (!wanted.includes(placeProblem(t, god, x, y)) || (!needsStreet && doorsAt(t, x, y, 5).length))
      continue;
    const b = newBuilding(t.state.next++, god, x, y);
    b.work!.done = done;
    b.god = { whole: true, ...(done === OPEN && { opened: t.month() }) };
    t.state.blds.push(b);
    t.rebuild();
    return b;
  }
}
/** A place beside a street near the homes, as the player would choose it. The best view first. */
function addHouses(t: Town, count: number) {
  const { size } = t.map;
  for (let i = 0; i < count; i++) {
    let best: { x: number; y: number; beauty: number } | undefined;
    for (let tile = 0; tile < size * size; tile++) {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      if (![undefined, 'closed', 'limit'].includes(placeProblem(t, 'elite', x, y) as undefined)) continue;
      const { beauty, homes, smoke } = eliteSite(t, x, y);
      if (homes.length && !smoke && (!best || beauty > best.beauty)) best = { x, y, beauty };
    }
    if (!best) return;
    const b = newBuilding(t.state.next++, 'elite', best.x, best.y);
    t.state.blds.push(b);
    t.rebuild();
    familyArrives(t, b);
  }
}
const levels: number[] = [];
function holdHouses(t: Town) {
  for (const b of elitesOf(t)) {
    const beauty = beautyOf(t, b);
    const level =
      beauty >= BEAUTY.splendid ? 4 : beauty >= BEAUTY.fine ? 3 : beauty >= BEAUTY.pleasant ? 2 : 1;
    Object.assign(b.house!, { level, good: 0, bad: 0 });
    delete b.house!.shut;
    levels.push(level);
  }
}
function live(player: Steward, months: number, each: () => void) {
  const { t } = player;
  let coins = 0;
  levels.length = 0;
  for (let i = 0; i < months * MONTH; i++) {
    if (houses && t.state.tick % MONTH === 0) holdHouses(t);
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news = [];
    each();
    // On this tick the taxes and the wages come in, and the page turns.
    if (t.state.tick % MONTH === SCHEDULE.taxes)
      coins += INCOME.reduce((sum, kind) => sum + (t.state.coins?.[kind]?.at(-2) ?? 0), 0);
  }
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  return {
    coins: Math.round(coins / (months / 12)),
    ...(levels.length && { level: levels.reduce((sum, n) => sum + n, 0) / levels.length }),
    people: countPeople(t),
    pleasant: homes.filter((home) => hasNeed(t, home, 'pleasant')).length,
  };
}

const player = new Steward(map, trade);
varied(player.t, start);
for (const size of SIZES) {
  let months = 0;
  while (countPeople(player.t) < size && months++ < 200) live(player, 1, () => {});
  if (countPeople(player.t) < size) break;
  const rank = Math.max(4, player.t.state.freePlay!.rank ?? 0);
  /** Three years, with this temple or with none. */
  const play = (god?: God, offers = false) => {
    const mine = copyOf(player);
    const { t } = mine;
    t.state.freePlay!.rank = rank;
    if (houses) addHouses(t, HOUSES[size]);
    const b = god && raise(t, god, gives ? OPEN : ROOF);
    if (god && !b) return;
    const fits = !!b && isWelcome(t, god!, b);
    let given = 0;
    const lived = live(mine, 12 * YEARS, () => {
      if (!b) return;
      // Here only the whole power is asked for.
      b.god!.whole = true;
      if (offers && t.state.tick % MONTH === 100 && !giveOffering(t, b.id)) given++;
    });
    return { ...lived, fits, given };
  };
  const empty = gives ? undefined : play();
  for (const god of gods) {
    const own = play(god, gives);
    const without = gives ? play(god) : empty;
    if (own) console.log(JSON.stringify({ map: map.key, trade: trade.name, start, size, god, own, without }));
  }
}

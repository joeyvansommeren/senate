// Is what a saved town remembers of raids whole? What makes no sense goes, and the town stays. Nothing in it is trusted yet.
import { FAMILY_NAMES_ALL } from '../../data/families';
import { ENEMIES, ENEMY_IDS, ENGINES } from '../../data/war/enemies';
import { ARMS_SHOPS, LOT, LOTS, PIECES_OF_ARMS, piecesBy } from '../../data/war/pieces';
import { BANDS, FIGHT, FINE, QUARREL, RAIDS } from '../../data/war/rules';
import { BAND, OUR_UNITS, sizeOf, THEIR_UNITS, UNITS } from '../../data/war/units';
import { AT_WALL, defOf, isLine, MENDS, STRETCH, WALL_PARTS } from '../../data/war/walls';
import { MONTH } from '../../data/year';
import type { Band, Bld, Man, MapDef, PastRaid, Quarrel, Raid, Ship, State, Wall, WarBook } from '../types';
import { FIRST_NAMES_COUNT } from './bands';
import { type Fight, type FightBand, MANNERS, type Order } from './fight';
import { mayServe } from './fleet';

const isObject = (now: unknown): now is Record<string, unknown> =>
  typeof now === 'object' && now !== null && !Array.isArray(now);
const isWhole = (now: unknown, from: number, to = Number.MAX_SAFE_INTEGER): now is number =>
  Number.isSafeInteger(now) && (now as number) >= from && (now as number) <= to;
const listOf = <T>(now: unknown, isGood: (one: T) => boolean): T[] =>
  Array.isArray(now) ? (now as T[]).filter((one) => isObject(one) && isGood(one)) : [];
const SETTINGS = ['peace', 'raids', 'wars'];
const ANSWERS = ['talk', 'pay', 'go', 'shut', 'sail', 'give'];

/** Only the shops have a lot, and it is one that they make. */
export function wholeShop({ kind, lot, work }: Bld): boolean {
  if (!ARMS_SHOPS.includes(kind)) return lot === undefined;
  if (!isObject(work) || !isObject(work.got) || work.done !== 0) return false;
  if (lot === undefined) return work.running === false && work.ticksLeft === 0;
  if (!piecesBy(kind).includes(lot)) return false;
  const { goods, months } = LOTS[lot];
  return (
    work.running === true &&
    isWhole(work.ticksLeft, 1, months * MONTH) &&
    Object.entries(work.got).every(
      ([good, units]) =>
        Number.isFinite(units) && units >= 0 && units <= (goods[good as keyof typeof goods] ?? 0),
    )
  );
}

const isMan = (man: Man) =>
  isWhole(man.home, 1) &&
  isWhole(man.first, 0, FIRST_NAMES_COUNT - 1) &&
  isWhole(man.family, 0) &&
  man.family < FAMILY_NAMES_ALL.length * 100 &&
  typeof man.trade === 'string';
function isRaid(raid: unknown, now: number, next: number, size: number, fights: boolean): raid is Raid {
  if (!isObject(raid)) return false;
  const { who, seed, told, due, men, aim, answer, waits, seen, quay, field, brings } =
    raid as unknown as Raid;
  return (
    ENEMY_IDS.includes(who) &&
    isWhole(seed, 0, 2 ** 32 - 1) &&
    isWhole(told, 0, now) &&
    // Who sits before the gate may do it over the end of his month, and then we may still go out to him.
    isWhole(due, waits === undefined && !fights ? now : now - 1, told + RAIDS.told.cause) &&
    (waits === undefined || (answer === 'shut' && isWhole(waits, 0, (now + 2) * MONTH))) &&
    isWhole(men, 1, FIGHT.mostBands * BAND) &&
    (seen === undefined || seen === true) &&
    (quay === undefined || quay === true) &&
    (brings === undefined ||
      (Array.isArray(brings) && brings.every((one) => (ENGINES as readonly string[]).includes(one)))) &&
    (field === undefined || isWhole(field, 0, size * size - 1)) &&
    // The store may be gone. Then they look for another one at the next tick.
    isWhole(aim, 1, next - 1) &&
    (answer === undefined || ANSWERS.includes(answer))
  );
}
/** Where it leads is looked at again in each beat. */
function isOrder(order: unknown, bands: number): order is Order {
  if (!isObject(order)) return false;
  const { manner, x, y, look, foe } = order as unknown as Order;
  return (
    MANNERS.includes(manner) &&
    (x === undefined) === (y === undefined) &&
    (x === undefined || (isWhole(x, 0) && isWhole(y, 0))) &&
    (look === undefined || isWhole(look, 0, 3)) &&
    (foe === undefined || isWhole(foe, 0, bands - 1))
  );
}
/** Each ship of ours in the fight has her people, and they are as many as she began with. An older fight does not say who they are. */
const isCrews = ({ crews, bands }: Fight) =>
  Array.isArray(crews) &&
  crews.length === bands.filter(({ side }) => side === 0).length &&
  crews.every(
    (one) =>
      isObject(one) &&
      Array.isArray(one.rowers) &&
      Array.isArray(one.spears) &&
      [...one.rowers, ...one.spears].every((man) => isObject(man) && isMan(man as unknown as Man)) &&
      one.spears.every(({ band }) => isWhole(band, 1)) &&
      bands.some((b) => b.ship === one.ship && b.began === one.rowers.length + one.spears.length),
  );
function isFight(f: unknown, map: MapDef, bands: Band[], ships: Ship[], hasWalls: boolean): f is Fight {
  if (!isObject(f)) return false;
  const { seed, beat, tick, x, y, wide, deep, ours, winner, after, walls, towers } = f as unknown as Fight;
  const inField = (b: FightBand) =>
    [b.x, b.wasX].every((n) => isWhole(n, x * FINE, (x + wide) * FINE)) &&
    [b.y, b.wasY].every((n) => isWhole(n, y * FINE, (y + deep) * FINE));
  const list = (f as unknown as Fight).bands;
  return (
    isWhole(seed, 0, 2 ** 32 - 1) &&
    isWhole(beat, 0, FIGHT.mostBeats) &&
    isWhole(tick, 0) &&
    isWhole(wide, 1, map.size) &&
    isWhole(deep, 1, map.size) &&
    isWhole(x, 0, map.size - wide) &&
    isWhole(y, 0, map.size - deep) &&
    isWhole(ours, 0, 3) &&
    (f.sea === undefined
      ? f.crews === undefined
      : f.sea === true && walls === undefined && (f.crews === undefined || isCrews(f as unknown as Fight))) &&
    (winner === undefined || winner === 0 || winner === 1) &&
    (after === undefined || isWhole(after, 0, FIGHT.after)) &&
    (walls === undefined ||
      (hasWalls &&
        Array.isArray(walls) &&
        walls.every(
          (one) =>
            isObject(one) &&
            isWhole(one.tile, 0, wide * deep - 1) &&
            (one.up === undefined || isWhole(one.up, 0, FIGHT.mostBeats * 2 * FIGHT.mostBands)) &&
            [one.low, one.gate].every((is) => is === undefined || is === true) &&
            isWhole(one.left, -FIGHT.mostBands * BAND, AT_WALL.holds.tower),
        ))) &&
    (towers === undefined ||
      (Array.isArray(towers) &&
        towers.every(
          (one) =>
            isObject(one) &&
            isWhole(one.x, 0) &&
            isWhole(one.y, 0) &&
            isWhole(one.left, -FIGHT.mostBands * BAND, AT_WALL.silent),
        ))) &&
    Array.isArray(list) &&
    list.length <= 2 * FIGHT.mostBands &&
    [0, 1].every((side) => list.some((b) => b?.side === side)) &&
    list.every(
      (b) =>
        isObject(b) &&
        (b.side === 0
          ? f.sea
            ? b.band === undefined && ships.some(({ id, kind }) => id === b.ship && kind === b.unit)
            : b.ship === undefined &&
              (OUR_UNITS as readonly string[]).includes(b.unit) &&
              bands.some(({ id }) => id === b.band)
          : b.side === 1 && (THEIR_UNITS as readonly string[]).includes(b.unit)) &&
        inField(b) &&
        isWhole(b.look, 0, 3) &&
        isWhole(b.began, 1, Math.max(BAND, sizeOf(b.unit))) &&
        isWhole(b.men, 0, b.began) &&
        [b.hurt, b.heart, b.tired, b.skill, b.hands].every(Number.isSafeInteger) &&
        ['stands', 'walks', 'shoots', 'fights', 'breaks', 'home'].includes(b.doing) &&
        (b.foe === undefined
          ? b.at === undefined
          : isWhole(b.foe, 0, list.length - 1) && list[b.foe].side !== b.side) &&
        (b.at === undefined || ['front', 'left', 'right', 'rear'].includes(b.at)) &&
        (b.shields === undefined || b.shields === true) &&
        (b.ladders === undefined || (b.ladders === true && b.side === 1)) &&
        (b.ago === undefined ||
          (Array.isArray(b.ago) && b.ago.length === 2 && b.ago.every((n) => isWhole(n, 0)))) &&
        (b.held === undefined || isWhole(b.held, 0, FIGHT.mostBeats + FIGHT.held.beats)) &&
        (b.hits === undefined || isWhole(b.hits, 0, wide * deep - 1)) &&
        (b.casts === undefined
          ? !UNITS[b.unit].throws
          : isWhole(b.casts, 0, UNITS[b.unit].throws?.casts ?? -1)) &&
        (b.aim === undefined || (isWhole(b.aim, 0, list.length - 1) && list[b.aim].side !== b.side)) &&
        (b.order === undefined || (b.side === 0 && isOrder(b.order, list.length))),
    )
  );
}
const isPast = (now: number) => (past: PastRaid) =>
  ENEMY_IDS.includes(past.who) &&
  isWhole(past.month, 0, now) &&
  isWhole(past.men, 1) &&
  [...ANSWERS, 'won', 'lost', 'left', 'home', 'passed'].includes(past.how) &&
  (past.spears === undefined || past.spears === true) &&
  (past.sea === undefined || past.sea === true) &&
  [past.loads, past.worth, past.coins].every((n) => n === undefined || Number.isFinite(n)) &&
  (!['won', 'lost', 'home'].includes(past.how) || (isObject(past.ours) && isObject(past.theirs)));

const ENDS = ['peace', 'won', 'lost', 'tired'];
/** Months: no rest is longer. */
const LONG = 120;
const isQuarrel = (quarrel: unknown, now: number): quarrel is Quarrel =>
  isObject(quarrel) &&
  ENEMY_IDS.includes(quarrel.who as Quarrel['who']) &&
  !!ENEMIES[quarrel.who as Quarrel['who']].quarrel &&
  isWhole(quarrel.since, 0, now) &&
  isWhole(quarrel.visits, 0, QUARREL.visits) &&
  isWhole(quarrel.won, 0, QUARREL.ends) &&
  isWhole(quarrel.lost, 0, QUARREL.ends) &&
  (quarrel.men === undefined || isWhole(quarrel.men, 1, FIGHT.mostBands * BAND));
/** Each tile belongs to one part. A gate has its street, and the others have none. */
function isWall(w: Wall, map: MapDef, state: State, taken: Set<number>): boolean {
  const { size, height } = map;
  if (!(WALL_PARTS as readonly string[]).includes(w.kind) || !Array.isArray(w.tiles)) return false;
  const count = { wall: [1, STRETCH], fence: [1, STRETCH], gate: [3, 3], tower: [4, 4] }[w.kind];
  if (w.tiles.length < count[0] || w.tiles.length > count[1]) return false;
  const inside = (tile: number) => isWhole(tile, 0, size * size - 1);
  if (!w.tiles.every((tile) => inside(tile) && !taken.has(tile))) return false;
  if (new Set(w.tiles).size !== w.tiles.length) return false;
  if (w.tiles.some((tile, i) => !!state.roads?.[tile] !== (w.kind === 'gate' && i === 1))) return false;
  const [a, b, c, d] = w.tiles;
  if (w.kind === 'gate' && (b - a !== c - b || ![1, size].includes(b - a))) return false;
  if (w.kind === 'tower' && (b !== a + 1 || c !== a + size || d !== c + 1)) return false;
  if (!isLine(w.kind) && w.tiles.some((tile) => height[tile] !== height[a])) return false;
  const isBroken = w.broken === undefined || (Array.isArray(w.broken) && w.broken.length > 0);
  if (!isBroken || w.broken?.some((tile) => !w.tiles.includes(tile))) return false;
  // A broken piece takes longer than a new fence.
  if (!isWhole(w.ticksLeft, 0, w.broken ? MENDS.ticks : defOf(w).ticks) || typeof w.staffed !== 'boolean')
    return false;
  if (w.got !== undefined && w.got !== true) return false;
  if (w.low !== undefined && (w.low !== true || w.kind !== 'gate')) return false;
  for (const tile of w.tiles) taken.add(tile);
  return true;
}
/** Before anything looks at the town. */
export function settleWar(state: State, map: MapDef) {
  const free = state?.freePlay;
  if (!isObject(free) || (free as { war?: unknown }).war === undefined) return;
  const book = (free as unknown as { war: WarBook }).war;
  const blds = Array.isArray(state.blds) ? state.blds : [];
  if (free.scenario || free.saga || !isObject(book) || !SETTINGS.includes(book.setting)) {
    delete (free as { war?: unknown }).war;
    for (const b of blds) if (isObject(b)) delete b.lot;
    return;
  }
  const now = Math.floor(state.tick / MONTH);
  const ids = new Set(blds.map((b) => b?.id));
  const isPieces = (arms: unknown, most: number) =>
    isObject(arms) &&
    Object.entries(arms).every(
      ([piece, n]) => (PIECES_OF_ARMS as readonly string[]).includes(piece) && isWhole(n, 0, most),
    );
  const known = new Set<number>();
  const bands = listOf<Band>(book.bands, (b) => {
    const isNew = isWhole(b.id, 1, state.next - 1) && !known.has(b.id) && !ids.has(b.id);
    known.add(b.id);
    return (
      isNew &&
      OUR_UNITS.includes(b.unit) &&
      isWhole(b.sign, 0, BANDS.most - 1) &&
      Array.isArray(b.men) &&
      b.men.length <= BAND &&
      b.men.every((man) => isObject(man) && isMan(man as unknown as Man)) &&
      isPieces(b.arms, BAND) &&
      isWhole(b.drill, 0, 100) &&
      isWhole(b.skill, 0, FIGHT.skill.most) &&
      (b.called === undefined || b.called === true) &&
      (b.aboard === undefined || (b.aboard === true && mayServe(b)))
    );
  }).slice(0, BANDS.most);
  const pieces = Object.fromEntries(
    PIECES_OF_ARMS.map((piece) => {
      const n = isObject(book.pieces) ? book.pieces[piece] : 0;
      return [piece, isWhole(n, 0, 1000 * LOT) ? n : 0];
    }),
  ) as WarBook['pieces'];
  const settled = listOf<NonNullable<WarBook['settled']>[number]>(
    book.settled,
    ({ who, month, how }) => ENEMY_IDS.includes(who) && isWhole(month, 0, now) && ENDS.includes(how),
  );
  const coming = isRaid(book.coming, now, state.next, map.size, isObject(book.fight))
    ? book.coming
    : undefined;
  const fight =
    coming && isFight(book.fight, map, bands, free.ships ?? [], book.shut === true) ? book.fight : undefined;
  const taken = new Set<number>();
  const walls = listOf<Wall>(
    book.walls,
    (w) => isWall(w, map, state, taken) && isWhole(w.id, 1, state.next - 1),
  );
  // Without a raid nobody is out.
  if (!coming) for (const b of bands) delete b.called;
  (free as unknown as { war: WarBook }).war = {
    setting: book.setting,
    ...(SETTINGS.includes(book.next as string) && { next: book.next }),
    since: isWhole(book.since, 0, now) ? book.since : now,
    ...(coming && { coming }),
    bands,
    pieces,
    hurt: listOf<WarBook['hurt'][number]>(
      book.hurt,
      (b) => isWhole(b.home, 1) && isWhole(b.until, 0, now + 12),
    ),
    stone: listOf<WarBook['stone'][number]>(
      book.stone,
      (man) =>
        isMan(man) &&
        isWhole(man.month, 0, now) &&
        (man.moved === undefined || man.moved === true) &&
        (man.pension === undefined || typeof man.pension === 'boolean'),
    ),
    past: listOf<PastRaid>(book.past, isPast(now)),
    paid: isWhole(book.paid, 0, 1000) ? book.paid : 0,
    ...(isQuarrel(book.quarrel, now) && { quarrel: book.quarrel }),
    ...(settled.length && { settled }),
    ...(isWhole(book.rests, 0, now + LONG) && { rests: book.rests }),
    ...(isObject(book.toll) &&
      ENEMY_IDS.includes(book.toll.who) &&
      isWhole(book.toll.until, now - 1, now + QUARREL.toll.months) && { toll: book.toll }),
    ...(isWhole(book.herds, 0, now + 12 * QUARREL.herds.years + 1) && { herds: book.herds }),
    ...(isWhole(book.veterans, 1, QUARREL.veterans) && { veterans: book.veterans }),
    ...(walls.length && { walls }),
    ...(coming?.answer === 'shut' && book.shut === true && { shut: true as const }),
    ...(fight && { fight }),
    steps: isWhole(book.steps, 0) ? book.steps : 0,
    ...(book.sea === true && { sea: true as const }),
  };
}

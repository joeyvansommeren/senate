// The servant of a rich house, its shelves and its table. The street comes first: he takes only what the stores have over. A pack of
// dishes, cloth, wine or oil lasts three months, and a short one stays on the shelf until it is whole.

import {
  BEST_HOUSE,
  ELITE,
  ELITE_LEVELS,
  type EliteWare,
  HOUSE_FAMILIES,
  HOUSE_FOOD,
  LIKED,
  LIKED_WARES,
  WARES,
} from '../data/elite';
import { MONTH, SCHEDULE } from '../data/year';
import { fetch } from './carts';
import { asksOf, hasHouseNeed, isShut, liveLevel } from './elite';
import { add, countUsed, foodMonths } from './goods';
import { doorsOf } from './ground';
import { withinReach } from './places';
import { has } from './stores';
import { savesOnRooms } from './taxes';
import type { Town } from './town';
import type { Bld, FoodFamily, Good } from './types';
import { knowsWare } from './wares';

const packOf = (level: number, good: EliteWare) => ELITE_LEVELS[level].pack[good] ?? 0;

// ---------- questions ----------
/** Units of one kind on the shelf. */
const shelfOfKind = (b: Bld, kind: FoodFamily) =>
  HOUSE_FOOD[kind]!.reduce((sum, good) => sum + Math.floor(has(b, good)), 0);

/** Was the last supper a whole one? Before the day of the meal it is that of last month. */
export function isFed(t: Town, b: Bld) {
  const last = Math.max(-1, ...Object.values(b.house!.ate));
  return last >= t.month() - Number(t.state.tick % MONTH < SCHEDULE.useUp);
}
export const kindsEaten = (t: Town, b: Bld) =>
  HOUSE_FAMILIES.filter((kind) => (b.house!.ate[kind] ?? -Infinity) > t.month() - ELITE.kindMonths).length;

/** What nobody has asked for in the open stores to which a cart can go from this house. */
export const wareInReach = (t: Town, b: Bld, good: Good) => Math.floor(withinReach(t, doorsOf(t, b), good));
/** Is there a meal that the servant could fetch? */
export const foodInReach = (t: Town, b: Bld) =>
  HOUSE_FAMILIES.some((kind) => HOUSE_FOOD[kind]!.some((good) => wareInReach(t, b, good) >= 1));

export function hasDishes(t: Town, b: Bld, good: EliteWare, level: number) {
  const now = liveLevel(b);
  if (!now) return wareInReach(t, b, good) >= ELITE.keepsBack + packOf(level, good);
  // A whole pack that waits for the next meal is there too: new rooms open theirs in the month after the builders.
  return (level <= now && (b.house!.left[good] ?? 0) > 0) || has(b, good) >= packOf(level, good);
}

// ---------- the servant ----------
/** Nothing but the goods holds the next level back, so they do not lie in a house that waits for its baths, or saves on rooms. */
const mayStore = (t: Town, b: Bld, level: number) =>
  level < BEST_HOUSE &&
  !savesOnRooms(t, b) &&
  asksOf(level + 1).every(
    (need) => need === 'kinds' || WARES.includes(need as EliteWare) || hasHouseNeed(t, b, need, level + 1),
  );

export function supplyElite(t: Town, b: Bld) {
  const level = liveLevel(b);
  if (!level || b.paused || isShut(b)) return;
  fetchFood(t, b, level);
  fetchLiked(t, b, level);
  let next: boolean | undefined;
  for (const good of WARES) {
    const now = packOf(level, good);
    const more = level < BEST_HOUSE ? packOf(level + 1, good) : 0;
    if (has(b, good) >= now + more) continue;
    let wanted = now - has(b, good);
    // The pack of the next level lies beside that of this one, or the house would eat it up while it counts its good months.
    if (more) {
      next ??= mayStore(t, b, level);
      if (next) wanted += more;
    }
    if (wanted <= 0) continue;
    const over = wareInReach(t, b, good) - ELITE.keepsBack;
    if (over > 0) fetch(t, b, good, Math.min(wanted, over));
  }
}

/** Salt and fish sauce: one pack at a time, and only what the stores have over. */
function fetchLiked(t: Town, b: Bld, level: number) {
  for (const good of LIKED_WARES) {
    const { from, pack } = LIKED[good];
    if (level < from || !knowsWare(t, good) || has(b, good) >= pack) continue;
    const over = wareInReach(t, b, good) - ELITE.keepsBack;
    if (over > 0) fetch(t, b, good, Math.min(pack - has(b, good), over));
  }
}

function fetchFood(t: Town, b: Bld, level: number) {
  const { food, kinds } = ELITE_LEVELS[level];
  // Three months of its meals, shared over the kinds that it asks.
  const each = Math.ceil((ELITE.packMonths * food) / kinds);
  const lacking = HOUSE_FAMILIES.filter((kind) => shelfOfKind(b, kind) < each);
  if (!lacking.length || foodMonths(t) < ELITE.foodFirst) return;
  for (const kind of lacking) {
    const goods = HOUSE_FOOD[kind]!;
    const good = goods.find((one) => wareInReach(t, b, one) >= 1);
    if (good) fetch(t, b, good, each - shelfOfKind(b, kind));
  }
}

// ---------- the table ----------
/** Once a month they eat, and open a new pack of what ran out. */
export function tableOf(t: Town, b: Bld) {
  const level = liveLevel(b);
  if (!level) return;
  eat(t, b, ELITE_LEVELS[level].food);
  const { left } = b.house!;
  for (const good of WARES) {
    if (left[good]) left[good]!--;
    if (left[good]) continue;
    delete left[good];
    const units = packOf(level, good);
    if (!units || has(b, good) < units) continue;
    use(t, b, good, units);
    left[good] = ELITE.packMonths;
  }
  for (const good of LIKED_WARES) {
    if (left[good] && --left[good]!) continue;
    delete left[good];
    const { from, pack } = LIKED[good];
    if (level < from || has(b, good) < pack) continue;
    use(t, b, good, pack);
    left[good] = ELITE.packMonths;
  }
}
function use(t: Town, b: Bld, good: Good, units: number) {
  add(b, good, -units);
  countUsed(t, good, units);
}

/** A whole meal or none: what lies there waits for the rest. What was longest away from the table comes first. */
function eat(t: Town, b: Bld, units: number) {
  if (HOUSE_FAMILIES.reduce((sum, kind) => sum + shelfOfKind(b, kind), 0) < units) return;
  const { ate } = b.house!;
  const order = [...HOUSE_FAMILIES].sort((one, other) => (ate[one] ?? -1) - (ate[other] ?? -1));
  for (let left = units; left > 0; )
    for (const kind of order) {
      const good = HOUSE_FOOD[kind]!.find((one) => has(b, one) >= 1);
      if (!left || !good) continue;
      use(t, b, good, 1);
      ate[kind] = t.month();
      left--;
    }
}

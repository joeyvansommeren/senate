// What a fire leaves: a ruin that keeps its ground, and a family in tents beside it. The player builds it again or
// clears it. Then the family looks for another door in the town for some months.

import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { FIRE } from '../data/fire';
import { ALL_GOODS, LOAD } from '../data/goods';
import { FOOD_IN_BAGS, MAX_FLOORS, PEOPLE_PER_FLOOR } from '../data/homes';
import { FIRE_NEWS } from '../data/text/fire';
import { waterFor } from './aqueduct';
import { cartsChanged } from './beauty';
import { publicWater } from './beautyCare';
import { errandOf, fullPlace, hasUsualWay, markCartWay, markHallFood } from './errands';
import { bedMonths } from './games';
import { countUsed } from './goods';
import { doorsOf, isTaken, pathBetween, tileAt, tilesOf } from './ground';
import { markReaders } from './library';
import { pantryOf } from './meals';
import { markPeace } from './peace';
import { sendHomeLostWalkers } from './people';
import { hasLostGround } from './pitLand';
import { giveBack, loseStock, payGoods, usualPartner } from './places';
import { shareRounds } from './rounds';
import { availableAt, isOpenStore } from './stores';
import { addNotice } from './story/wall';
import { newBuilding, type Town } from './town';
import type { Bld, Homeless, Ruin, Stock } from './types';
import { familyMovedIn } from './war/bands';
import { waterSupply } from './works';

export const ruinsOf = (t: Town) => t.state.freePlay?.ruins ?? [];
export const ruinAt = (t: Town, tile: number) => ruinsOf(t).find((r) => r.id === t.buildingAt[tile]);
/** Coins, and loads of wood. */
export const rebuildPrice = ({ kind, floors }: Pick<Ruin, 'kind' | 'floors'>) =>
  floors
    ? { coins: floors * FIRE.floor, wood: floors >= FIRE.woodFrom ? FIRE.wood : 0 }
    : { coins: BUILDINGS[kind].cost * FIRE.rebuild, wood: 0 };
export const inTents = (r: Ruin) => r.floors * PEOPLE_PER_FLOOR;
/** Families whose ruin is gone, and who still look for a door. */
export const homelessOf = (t: Town) => t.state.freePlay?.homeless ?? [];
/** All floors of people without a house: they belong to the town. */
export const floorsOutside = (t: Town) =>
  [...ruinsOf(t), ...homelessOf(t)].reduce((sum, { floors }) => sum + floors, 0);

/** What would be gone with this building. The pantry left the shelves of the town when the hawker sold it. */
export function lostInside(b: Bld) {
  const lost: Stock = {};
  const pantry = b.kind === 'plot' && b.live ? pantryOf({ ...b }) : undefined;
  for (const good of ALL_GOODS) {
    const units = (b.stock[good] ?? 0) + (pantry?.[good] ?? 0);
    if (units) lost[good] = units;
  }
  return lost;
}

/** Units that the fire took. Stone does not burn: it waits in the ruin. */
export const burntIn = ({ lost }: Pick<Ruin, 'lost'>) =>
  Object.values(lost).reduce((sum, units) => sum + units, 0) - (lost.stone ?? 0);
/** The same ruin with so much stone in it. */
function withStone(ruin: Ruin, units: number): Ruin {
  const { stone: _, ...lost } = ruin.lost;
  return { ...ruin, lost: units ? { ...lost, stone: units } : lost };
}

export function burnDown(t: Town, b: Bld) {
  const free = t.state.freePlay!;
  const { id, kind, x, y, floors, q, orders, family } = b;
  const lost = lostInside(b);
  const ruin: Ruin = { id, kind, x, y, floors, q, lost, month: t.month(), ...(orders && { orders }) };
  // The name was over the door, and the family still has it.
  if (family !== undefined) ruin.family = family;
  free.ruins = [...ruinsOf(t), ruin];
  loseStock(t, b);
  t.state.blds = t.state.blds.filter((o) => o !== b);
  const units = burntIn(ruin);
  addNotice(
    t,
    free,
    'important',
    'fire-ruin',
    FIRE_NEWS.ruin(inTents(ruin), units, rebuildPrice(ruin)),
    tileAt(t, x, y),
  );
  t.forgetBuilding(b);
  if (BUILDINGS[kind].rounds) shareRounds(t);
  const errand = errandOf(kind);
  if (errand) for (const home of t.state.blds) if (home.at[errand] === id) delete home.at[errand];
  rerouteCarts(t, b);
  sendHomeLostWalkers(t, id);
  // Workers and errands are shared out again two ticks later, as in each month.
}

/** Keep all unaffected trips. Only a store or granary can change another building's usual destination. */
function rerouteCarts(t: Town, b: Bld) {
  t.partners.delete(b.id);
  let changed = t.carts.delete(b.id) || b.kind === 'marketHall' || b.kind === 'granary';
  if (b.kind === 'store' || b.kind === 'granary') {
    for (const [id, trip] of t.partners) {
      if (trip?.place !== b) continue;
      const owner = t.bld(id)!;
      t.partners.delete(id);
      const next = usualPartner(t, owner);
      if (BUILDINGS[owner.kind].fetch) owner.src = next?.place.id;
      if (next && hasUsualWay(t, owner)) t.carts.set(id, next.way);
      else t.carts.delete(id);
      changed = true;
    }
  }
  if (!changed) return;
  t.busy.fill(0);
  for (const way of t.carts.values()) markCartWay(t, way);
  markHallFood(t);
  markPeace(t);
  markReaders(t);
  cartsChanged(t);
}

/** Time does not go back: Undo of something older does not bring a burnt roof back. If it takes back the very building
 * that burnt, the ruin goes too. "saved" are the buildings of before, "ruins" the ruins of before. */
export function afterFire(t: Town, saved: Bld[], ruins: number[] = []) {
  const free = t.state.freePlay;
  if (!free?.ruins?.length) return saved;
  const ids = new Set([...saved.map((b) => b.id), ...ruins]);
  free.ruins = free.ruins.filter((r) => ids.has(r.id));
  const burnt = new Set(free.ruins.map((r) => r.id));
  return saved.filter((b) => !burnt.has(b.id));
}

// ---------- what the player does with it ----------
const ruinOf = (t: Town, id: number) => ruinsOf(t).find((r) => r.id === id);
/** Takes the ruin away and does something else instead. Undo puts it back. */
function replace(t: Town, ruin: Ruin, change: () => void, back: (priorRuins: readonly Ruin[]) => Ruin) {
  const free = t.state.freePlay!;
  t.act(
    () => {
      free.ruins = ruinsOf(t).filter((r) => r !== ruin);
      change();
    },
    (priorRuins) => {
      free.ruins = [...ruinsOf(t), back(priorRuins)];
    },
    ruin.family,
    // What he built on it himself goes with the same Undo.
    (added) => hasLostGround(t, ruin) || isTaken(t, tilesOf(t, ruin), ruin.id, ...added),
  );
  t.rebuild();
}

/** The ground is free again. The people of the house look for another door. */
export function clearRuin(t: Town, id: number) {
  const ruin = ruinOf(t, id);
  if (!ruin) return false;
  const free = t.state.freePlay!;
  const { floors, family } = ruin;
  // The blocks go to the stores, as far as they have room.
  const stone = ruin.lost.stone ?? 0;
  const left = stone && giveBack(t, 'stone', stone);
  if (stone) countUsed(t, 'stone', left - stone);
  replace(
    t,
    ruin,
    () => {
      if (floors)
        free.homeless = [
          ...homelessOf(t),
          { id, floors, month: t.month(), ...(family !== undefined && { family }) },
        ];
    },
    () => {
      // Who has found a door in the meantime does not come back into a tent.
      const waiting = homelessOf(t).find((one) => one.id === id);
      const homeless = waiting?.floors ?? 0;
      free.homeless = homelessOf(t).filter((one) => one.id !== id);
      const back = { ...withStone(ruin, left), floors: homeless, q: homeless ? ruin.q : 0 };
      if (waiting?.family === undefined) delete back.family;
      return back;
    },
  );
  if (floors) stepHomeless(t);
  return true;
}

/** Wood that no cart was promised. */
const woodIn = (t: Town) =>
  t
    .listOf('store', ['store'])
    .filter(isOpenStore)
    .map((store) => ({ store, units: availableAt(t, store, 'wood') }));
/** Why it cannot be built again now. Baths may have lost their share of the water in the meantime. */
export function rebuildProblem(t: Town, r: Ruin): 'money' | 'wood' | 'water' | undefined {
  const { coins, wood } = rebuildPrice(r);
  if (t.state.money - coins < t.creditLimit) return 'money';
  if (woodIn(t).reduce((sum, { units }) => sum + units, 0) < wood * LOAD) return 'wood';
  const water = waterFor(t, r.kind, r.x, r.y);
  return water && publicWater(t) + water > waterSupply(t) ? 'water' : undefined;
}
/** The same building on the same ground, with its people and the orders of the player. Of its goods only stone is left. */
export function buildAgain(t: Town, id: number): Bld | null {
  const ruin = ruinOf(t, id);
  if (!ruin || rebuildProblem(t, ruin)) return null;
  const { kind, x, y, floors, q, orders, family } = ruin;
  const b = newBuilding(t.state.next++, kind, x, y);
  // Also a home: its family sleeps in the tents until the roof is on.
  b.site = SITE_TICKS[BUILDINGS[kind].size];
  b.risen = t.month();
  if (orders) b.orders = orders;
  if (family !== undefined) b.family = family;
  if (floors) Object.assign(b, { live: true, q, floors, hungry: -FOOD_IN_BAGS });
  const stone = ruin.lost.stone ?? 0;
  if (stone) {
    b.stock.stone = stone;
    countUsed(t, 'stone', -stone);
  }
  const { coins, wood } = rebuildPrice(ruin);
  let returnWood = () => {};
  replace(
    t,
    ruin,
    () => {
      t.state.blds.push(b);
      t.state.money -= coins;
      returnWood = payGoods(t, 'wood', wood * LOAD, woodIn(t));
    },
    (priorRuins) => {
      returnWood();
      if (!t.state.freePlay?.visits) return withStone(ruin, b.stock.stone ?? 0);
      // The index still holds the store that Undo just emptied. A later Undo may have
      // replaced the original object, or a second fire may have left another ruin.
      const left = t.bld(b.id)?.stock ?? priorRuins.find((r) => r.id === b.id)?.lost;
      return withStone(ruin, left?.stone ?? 0);
    },
  );
  return b;
}

// ---------- families without a door ----------
/** One floor of people moves into a free plot, or into a home that has room for one floor more. */
function findDoor(t: Town): Bld | undefined {
  const homes = t.listOf('plot', ['plot']);
  const isReached = (home: Bld) => !!pathBetween(t, [t.map.gate], doorsOf(t, home));
  return (
    homes.find((home) => !home.live && isReached(home)) ??
    homes.find((home) => home.live && home.floors < MAX_FLOORS[home.q] && !fullPlace(t, home))
  );
}
/** So many months they look for one: longer with beds below the arches of the Colosseum. */
export const seeksDoor = (t: Town) => FIRE.seeksDoor + bedMonths(t);
/** Those who found no door in time go on. On the first of each month, and at once when a ruin is cleared. */
export function stepHomeless(t: Town) {
  const free = t.state.freePlay!;
  if (!free.homeless?.length) return;
  const still: Homeless[] = [];
  for (const group of free.homeless) {
    let { floors } = group;
    for (let home = findDoor(t); floors && home; home = floors ? findDoor(t) : undefined) {
      if (home.live) home.floors++;
      else {
        Object.assign(home, { live: true, floors: 1, hungry: -FOOD_IN_BAGS });
        familyMovedIn(t, home);
      }
      // A family can split over several doors. Put its name over the first one without a name.
      if (group.family !== undefined && home.family === undefined) {
        home.family = group.family;
        delete group.family;
      }
      t.news.push({ what: 'move', id: home.id });
      floors--;
    }
    if (!floors) addNotice(t, free, 'news', 'fire-housed', FIRE_NEWS.housed);
    else if (t.month() - group.month < seeksDoor(t)) still.push({ ...group, floors });
    else addNotice(t, free, 'news', 'fire-left', FIRE_NEWS.left(t.month() - group.month));
  }
  free.homeless = still;
}

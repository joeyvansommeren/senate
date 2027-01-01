// The street a home improves for free is still cobbled. Fitted blocks also quiet cart wheels.

import { PAVING } from '../data/stone';
import { TERRAIN } from '../data/terrain';
import { TILE_TICKS } from '../data/year';
import { note } from './coins';
import { crossingAt } from './crossingLine';
import { layCartWays } from './errands';
import { returnBids } from './forum';
import { doorsOf, linked, neighbours } from './ground';
import { landAt } from './pitLand';
import { openPlaces, payGoods } from './places';
import { availableAt } from './stores';
import type { Town } from './town';

/** One continuous stretch of street, paid for from stores its carts can reach. */
export function pavingOffer(t: Town, street: number[]) {
  if (!t.rules.stone || !street.length || new Set(street).size !== street.length) return;
  const { roads } = t.state;
  if (
    street.some(
      (tile, i) =>
        !Number.isInteger(tile) ||
        !roads[tile] ||
        crossingAt(t, tile) ||
        t.map.terrain[tile] === TERRAIN.ford ||
        (i && (!neighbours(t, tile).includes(street[i - 1]) || !linked(t, street[i - 1], tile))),
    )
  )
    return;
  const tiles = street.filter((tile) => roads[tile] !== PAVING.level);
  if (!tiles.length) return;
  const coins = tiles.length * PAVING.coins;
  const units = tiles.length * PAVING.units;
  const sources = openPlaces(t, [tiles[0]], 'stone').map((store) => ({
    store,
    units: availableAt(t, store, 'stone'),
  }));
  const short = Math.max(0, units - sources.reduce((sum, source) => sum + source.units, 0));
  const paved = new Set(tiles);
  const routes = [...t.carts].filter(([, way]) => way.some((tile) => paved.has(tile))).map(([id]) => id);
  const homes = new Set(tiles.flatMap((tile) => (t.busy[tile] ? (t.homesAt.get(tile) ?? []) : [])));
  const quieter = [...homes].filter((id) => {
    const home = t.bld(id)!;
    return home.live && doorsOf(t, home).every((tile) => !t.busy[tile] || paved.has(tile));
  });
  return {
    tiles,
    coins,
    units,
    sources,
    short,
    routes,
    quieter,
    ticksSaved: TILE_TICKS - PAVING.cartTicks,
    canPay: !short && t.state.money - coins >= t.creditLimit,
  };
}

export function paveWithStone(t: Town, street: number[]) {
  const offer = pavingOffer(t, street);
  if (!offer?.canPay) return false;
  const { tiles, coins, units, sources } = offer;
  const returnGoods = payGoods(t, 'stone', units, sources);
  const old = tiles.map((tile) => t.state.roads[tile]);
  const change = (cost: number, levels?: number[]) => {
    t.state.money -= cost;
    note(t, 'building', -cost);
    tiles.forEach((tile, i) => {
      if (landAt(t, tile) !== 'opened' && t.state.roads[tile])
        t.state.roads[tile] = levels?.[i] ?? PAVING.level;
    });
    layCartWays(t);
    t.revision++;
  };
  change(coins);
  const since = t.state.tick;
  const gives = () => ({ ...t.backFor(since, coins, () => 0), goods: units > 0 });
  const undo = () => {
    returnGoods();
    const { coins: back } = gives();
    returnBids(t, 'building', back, since);
    change(-back, old);
  };
  t.remember(Object.assign(undo, { gives }));
  return true;
}

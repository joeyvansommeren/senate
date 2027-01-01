// The second surface of the street tool. Stone goes on streets that are there: a drag follows them, blue parts are the
// ones on which carts pass homes, and a tick marks each home that would get a quiet door.
import { LOAD } from '../data/goods';
import { PAVING } from '../data/stone';
import { TERRAIN } from '../data/terrain';
import { PAVING_TOOL as words } from '../data/text/stone';
import { crossingAt } from '../sim/crossingLine';
import { path } from '../sim/ground';
import { paveWithStone, pavingOffer } from '../sim/paving';
import { knowsStone } from '../sim/quarryPlan';
import { game } from './game';

export type Surface = 'earth' | 'stone';
let surface: Surface = 'earth';
/** With a town that has no stone there is only one surface, and no question. */
export const hasSurfaces = () => knowsStone(game.town);
export const surfaceNow = (): Surface => (hasSurfaces() ? surface : 'earth');
export const setSurface = (next: Surface) => {
  surface = next;
};
export const laysStone = () => game.tool === 'street' && surfaceNow() === 'stone';

const isLoud = (tile: number) => {
  const { town } = game;
  return (
    !!town.busy[tile] &&
    town.state.roads[tile] !== PAVING.level &&
    (town.homesAt.get(tile) ?? []).some((id) => town.bld(id)?.live)
  );
};
/** A bridge and a ford have a surface of their own, so the stone stops there. */
const isBare = (tile: number) => {
  const { town } = game;
  return !crossingAt(town, tile) && town.map.terrain[tile] !== TERRAIN.ford;
};
let street: number[] = [];

/** The pointer is over this tile, perhaps in a drag that began at "from". Gives the words, and if they are a warning. */
export function lookPaving(tile: number, from?: number): { words: string; isBad: boolean } {
  const { town, view } = game;
  const { hints } = view;
  const { roads } = town.state;
  street = [];
  hints.refused = [tile];
  hints.loud = roads.flatMap((road, one) => (road && isLoud(one) ? [one] : []));
  if (from === undefined && !roads[tile]) return { words: words.begin, isBad: false };
  const whole = from === undefined || from === tile ? [tile] : [from, ...(path(town, from, tile) ?? [])];
  if (!roads[whole[0]] || !roads[tile]) return { words: words.none, isBad: from !== undefined };
  const end = whole.findIndex((one) => !isBare(one));
  if (!end) return { words: words.crossing, isBad: true };
  street = end < 0 ? whole : whole.slice(0, end);
  const all = pavingOffer(town, street);
  if (!all) {
    street = [];
    return { words: words.done, isBad: false };
  }
  // A long street is the work of some winters. The stone of today goes as far as it can.
  const reach = Math.floor((all.units - all.short) / PAVING.units);
  if (all.short) street = street.slice(0, street.indexOf(all.tiles[reach]));
  const offer = all.short ? pavingOffer(town, street) : all;
  if (!offer) {
    street = [];
    hints.refused = all.tiles;
    return { words: words.empty, isBad: true };
  }
  const ready = new Set(offer.tiles);
  hints.refused = offer.canPay ? whole.filter((one) => !ready.has(one)) : whole;
  if (!whole.includes(tile)) hints.refused.push(tile);
  hints.paving = offer.tiles;
  hints.marks = offer.quieter;
  if (!offer.canPay)
    return { words: words.poor(Math.ceil(offer.coins - town.state.money + town.creditLimit)), isBad: true };
  const gives = offer.quieter.length
    ? words.quiet(offer.quieter.length)
    : offer.routes.length
      ? words.faster
      : '';
  return {
    words: [words.price(offer.coins, inLoads(offer.units)), gives, all.short && words.ends]
      .filter(Boolean)
      .join('\n'),
    isBad: false,
  };
}
/** Half loads are exact, and nobody is told that he needs less than he does. */
const inLoads = (units: number) => Math.ceil((units * 2) / LOAD) / 2;

/** The button goes up. True if the stone lies there. */
export const finishPaving = () => street.length > 0 && paveWithStone(game.town, street);

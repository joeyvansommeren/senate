// Is what a save tells about bricks, bronze and marble possible?
import { BRICKS, isBrickWork } from '../data/bricks';
import { LOAD, placesOfGood } from '../data/goods';
import { MONTH } from '../data/year';
import { mentions } from './mentions';
import { rulesOf } from './town';
import type { State, TradeTrip } from './types';

const BRICK_PLACES = placesOfGood('brick');
const BRONZE_PLACES = placesOfGood('bronze');
const MARBLE_PLACES = placesOfGood('marble');
const isWhole = (units: number) => Number.isInteger(units) && units >= 0;
const isUnits = (units: number) => isWhole(units) && units <= LOAD;
/** One block fills a cart. On a boat it lies between other things. */
function isBlockTrip({ stops, load, ordered }: TradeTrip): boolean {
  const blocks = stops.filter(({ good }) => good === 'marble');
  if (ordered?.good === 'marble' || blocks.length > 1 || !isUnits(load.marble ?? 0)) return false;
  return blocks.every(({ units, way }) => isWhole(units) && units <= LOAD && (way === 'in' || !load.marble));
}

export function wholeBricks(state: State, isYear: (list: number[]) => boolean): boolean {
  const { freePlay: book, blds, walkers, flows } = state;
  const on = !!book && rulesOf(state).brick;
  if (book?.marble !== undefined && (book.marble !== true || !on)) return false;
  if (book?.bricks !== undefined && (book.bricks !== true || !on)) return false;
  if (!on) {
    const parts = [blds, walkers, flows, book?.trade, book?.ruins];
    return !mentions(parts, ['brick', 'bronze', 'marble', 'brickyard']);
  }
  return (
    [flows.brick, flows.bronze, flows.marble].every(
      (flow) => !flow || (isYear(flow.made) && isYear(flow.used)),
    ) &&
    // A trader shows all his goods as one heap, so his blocks are counted by his stops.
    walkers.every((w) => w.carry !== 'marble' || !!w.trip || isUnits(w.units ?? 0)) &&
    walkers.every(({ trip }) => !trip || isBlockTrip(trip)) &&
    blds.every(
      (b) =>
        (b.stock.brick === undefined || BRICK_PLACES.includes(b.kind)) &&
        (b.stock.marble === undefined ||
          (isWhole(b.stock.marble) &&
            (b.kind === 'quarry' ? !!book.marble : MARBLE_PLACES.includes(b.kind)))) &&
        (b.stock.bronze === undefined || BRONZE_PLACES.includes(b.kind)) &&
        ((b.orders?.brick ?? b.orders?.bronze ?? b.orders?.marble) === undefined || b.kind === 'store') &&
        (b.work?.brick === undefined || (b.work.brick === true && !!book.bricks && isBrickWork(b.kind))) &&
        (b.kind !== 'brickyard' || !b.fire || b.fire.ticksLeft <= Math.round(BRICKS.takes * MONTH)),
    )
  );
}

// Is what a save tells about barley, the mixed loaf and dry springs possible?
import { BEER_MONTHS, BREW } from '../data/beer';
import { DROUGHT } from '../data/fields';
import { placesOfGood } from '../data/goods';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { scenarioHas } from '../data/scenarios';
import { MONTH } from '../data/year';
import { hasBrewer } from './brewer';
import { mentions } from './mentions';
import type { State } from './types';

const PLACES = placesOfGood('barley');
const BEER_PLACES = placesOfGood('beer');
const LOAVES = ['asked', 'mixed', 'refused'];

export function wholeBarley(state: State, isYear: (list: number[]) => boolean): boolean {
  const { freePlay: book, blds, walkers, flows, mode } = state;
  const rules = MODES[mode];
  const isNew = !!book?.fields && !book.scenario;
  const months = Math.floor(state.tick / MONTH);
  if (book?.drought !== undefined) {
    const { drought } = book;
    if (!isNew || !rules.drought || !drought || typeof drought !== 'object') return false;
    const { first, last, ...rest } = drought;
    if (Object.keys(rest).length) return false;
    if ((first === undefined) !== (last === undefined) || first! > last!) return false;
    // Each begins on the first of April, and not in the first two years.
    for (const month of [first, last]) {
      if (month === undefined) continue;
      if (!Number.isInteger(month) || month < 12 * DROUGHT.after || month > months) return false;
      if (((FREE_PLAY_START.month - 1 + month) % 12) + 1 !== DROUGHT.from) return false;
    }
  }
  if (!isBeerWhole(state)) return false;
  if (book?.barley === undefined) {
    if (book?.loaf !== undefined) return false;
    // No good, no crop and no order of this name anywhere.
    return !mentions([blds, walkers, flows, book], ['barley']);
  }
  const supper = book.scenario && scenarioHas(book.scenario.id, 'beer') && !!book.fields;
  if ((!isNew && !supper) || !rules.barley || book.barley !== true) return false;
  if (book.loaf !== undefined && !LOAVES.includes(book.loaf)) return false;
  if (flows.barley && !(isYear(flows.barley.made) && isYear(flows.barley.used))) return false;
  return (
    blds.every(
      (b) =>
        (b.stock.barley === undefined || PLACES.includes(b.kind)) &&
        (b.pantry?.barley === undefined || b.kind === 'plot') &&
        (b.orders?.barley === undefined || b.kind === 'granary') &&
        b.work?.got.barley === undefined,
    ) && walkers.every((w) => w.carry !== 'barley' || ['cart', 'hand', 'round'].includes(w.job))
  );
}

/** No town has beer or a brewhouse without having said yes to the brewer. */
function isBeerWhole({ freePlay: book, blds, walkers, flows }: State): boolean {
  if (!hasBrewer(book) && !(book?.scenario && scenarioHas(book.scenario.id, 'beer'))) {
    return !mentions([blds, walkers, flows, book?.trade], ['beer', 'brewhouse']);
  }
  return (
    !!book!.barley &&
    blds.every(
      (b) =>
        (b.stock.beer === undefined || BEER_PLACES.includes(b.kind)) &&
        (b.orders?.beer === undefined || b.kind === 'store') &&
        (b.fire === undefined || b.kind !== 'brewhouse' || b.fire.ticksLeft <= BREW.takes * MONTH) &&
        (b.beer === undefined ||
          (b.kind === 'plot' &&
            !!b.live &&
            Number.isInteger(b.beer) &&
            b.beer >= 0 &&
            b.beer <= BEER_MONTHS + 1)),
    )
  );
}

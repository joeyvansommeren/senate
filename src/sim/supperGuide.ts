// The first harvest can be missed. Advice about the next one depends on what is already in the town.
import { BREW } from '../data/beer';
import { CROPS } from '../data/fields';
import type { ScenarioDef } from '../data/scenarios/form';
import { SUPPER } from '../data/supper';
import { SUPPER_GUIDE as words } from '../data/text/beer';
import { TEMPLE_SETTLES } from '../data/works';
import { MONTH } from '../data/year';
import { onSupperStreet, SUPPER_MEASURES } from './beerTables';
import { onTheWay, stockOf } from './goods';
import { tileAt } from './ground';
import { monthsFrom } from './seasons';
import type { Scene } from './story/facts';
import { tradeOrder } from './trade';
import type { GuideStep, ScenarioBook } from './types';

export function supperAdvice(
  f: Scene & { book: ScenarioBook; def: ScenarioDef },
  tool: GuideStep['tool'],
): GuideStep | undefined {
  const { t, month, monthsIn, homes, book, def } = f;
  const goal = (measure: 'beerTables' | 'foodMonths') =>
    def.goals.find((g) => g.main && g.measure === measure)?.of ?? 0;
  const left = book.ends - monthsIn;
  const street = onSupperStreet(t);
  const families = homes.filter(street);
  const needed = goal('beerTables');
  // Even with a temple, a new family must first reach Plain, then have three steady months.
  if (
    left <= TEMPLE_SETTLES.months &&
    families.filter((h) => h.q > 0 && h.calm + left >= TEMPLE_SETTLES.months).length < needed
  )
    return {
      id: 'supper-late',
      say: words.unsettled,
      task: t.canUndo ? words.undo : words.startSooner,
      done: false,
    };
  const inTown = (good: 'barley' | 'beer') => stockOf(t, good) + onTheWay(t, good);
  const brewing = t.listOf('brewhouse', ['brewhouse']).some((b) => b.fire);
  const served = families.filter((b) => b.beer).length;
  if (!brewing && served + inTown('beer') < needed) {
    if (book.ends * MONTH - t.state.tick <= BREW.takes * MONTH)
      return { id: 'supper-late', ...words.noTime, done: false };
    const harvest = CROPS.barley.reaps[0];
    const short = inTown('barley') < BREW.needs.barley!;
    if (short && monthsFrom(month, harvest) >= left)
      return { id: 'supper-late', ...words.tooLate, done: false };
    if (short && month !== harvest && SUPPER_MEASURES.barleyTiles(f) < SUPPER.barleyTiles) {
      const farm = t.listOf('farmhouses', ['farmhouse'])[0];
      if (!farm) return { id: 'supper-farm', ...words.farm, tool: 'farmhouse', done: false };
      return {
        id: 'supper-sow',
        say: month > harvest ? words.later : words.spring,
        task: words.sow,
        tool: 'field',
        place: tileAt(t, farm.x, farm.y),
        done: false,
      };
    }
  }

  const grain = tradeOrder(t, 'mediolanum', 'grain');
  const shortOfFood = f.food < goal('foodMonths');
  if ((book.told.street === undefined || shortOfFood) && (grain.kind !== 'buy' || !grain.loads))
    return { id: 'supper-grain', ...words.grain, good: 'grain', done: false };
  const beans = tradeOrder(t, 'clavenna', 'beans');
  if (shortOfFood && (beans.kind !== 'buy' || beans.loads < SUPPER.beans))
    return { id: 'supper-beans', ...words.beans, good: 'beans', done: false };
  if (tool === 'food') {
    const shops = t.listOf('food', ['food']).filter(street);
    if (shops.some((shop) => !shop.beats.length))
      return { id: 'supper-round', say: words.round, task: words.draw, tool: 'round', done: false };
    if (shops.length) return { id: 'supper-redraw', say: words.round, task: words.redraw, done: false };
  }
}

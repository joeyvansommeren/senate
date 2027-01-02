// The next step at a work that has stages, in a saga: its street, the click that begins a stage, or the goods that it waits for. The panel of
// the work knows all of that, and the sign writer says it first.
import { isGreat } from '../data/greatWorks';
import { GREAT_STAGES } from '../data/text/greatWorks';
import { STAGE_PROBLEMS } from '../data/text/rules';
import { buildingCalled, SAGA_WORDS } from '../data/text/sagas';
import { partnersOf } from '../data/trade';
import { waiting } from './goods';
import { greatStages, restOf, whyNotBegin } from './greatWorks';
import { doorsOf, isJoined, tileAt } from './ground';
import { streetTo } from './story/advice';
import type { Town } from './town';
import { mostLoads, tradeOrder } from './trade';
import type { Bld, Good, GuideStep } from './types';
import { lackingGoods } from './works';

type StageLook = Pick<GuideStep, 'task' | 'tool' | 'place' | 'good'> & {
  /** Nothing to do here: they work, and the sign writer can speak of something else. */
  isBusy?: true;
};
/** Undefined if the file says it better: a stage that asks a question. */
export function stageLook(t: Town, b: Bld): StageLook | undefined {
  const name = buildingCalled(b.kind);
  const place = tileAt(t, b.x, b.y);
  const grows = (why: string) => SAGA_WORDS.grows(name, why);
  if (b.site) return { task: grows(''), place, isBusy: true };
  const isCutOff = !isJoined(t, [t.map.gate], doorsOf(t, b));
  if (isCutOff) {
    const { task, place: at } = streetTo(t, b);
    return { task: task!, tool: 'street', place: at ?? place };
  }
  if (!b.work!.running) {
    if (!isGreat(b.kind)) return { task: SAGA_WORDS.goOn(name), place };
    const why = whyNotBegin(t, b);
    if (why === STAGE_PROBLEMS.answer) return undefined;
    const stage = greatStages(b)[b.work!.done];
    return {
      task: why ? SAGA_WORDS.cannot(name, why) : SAGA_WORDS.begin(name, GREAT_STAGES[stage.id].name),
      place,
    };
  }
  const why = waiting(t, b);
  if (!why) return { task: grows(''), place, isBusy: true };
  const rest = isGreat(b.kind) ? restOf(t, b) : undefined;
  // Who is on the road, or a month of frost: nobody can help.
  if (rest && ['master', 'season', 'frost', 'sea'].includes(rest.why))
    return { task: grows(why), place, isBusy: true };
  if (rest?.why === 'campStreet') return { task: grows(why), tool: 'street', place };
  const good = rest?.good ?? (Object.keys(Object.fromEntries(lackingGoods(b)))[0] as Good | undefined);
  const isSold = good && partnersOf(t.map).some((one) => mostLoads(t, one, good, 'buy'));
  const isOrdered = good && partnersOf(t.map).some((one) => tradeOrder(t, one, good).kind === 'buy');
  return {
    task: `${grows(why)}${isSold && !isOrdered ? ` ${SAGA_WORDS.buy(good)}` : ''}`,
    place,
    ...(isSold && !isOrdered && { good }),
  };
}

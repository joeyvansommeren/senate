// One sentence at a time. Each choice of the sign writer looks at the numbers of this moment: one sack more on a shelf, and he spoke of
// something else. So a sentence stays for a month, unless the player did something, or what comes is worse, or what was waited for is there.
// It is a memory of what was said and no part of the town: a save does not hold it, and no rule reads it.
import { BUILDINGS } from '../data/buildings';
import { FREE_STEPS } from '../data/freePlay';
import { STAGE_HELP, WAIT_WORDS } from '../data/text/story';
import { MONTH } from '../data/year';
import { placeProblem, xyOf } from './ground';
import { netsStayHome } from './landing';
import { ruinAt } from './ruins';
import { priceOfTask } from './stepPrice';
import type { Town } from './town';
import type { GuideStep, Kind } from './types';

interface Said {
  /** Nothing, when the only thing to say is what he said a moment ago. */
  step: GuideStep | null;
  /** What there was to say at that moment, without this memory. */
  heard: string;
  /** The tick since which it stands there, and the last one on which he looked. */
  from: number;
  at: number;
  deeds: string;
  /** The last Undo. After another one the town is that of before, and what was said since then is not said. */
  undone: Town['lastUndo'];
  /** He asked for it although the chest could not pay it: food on credit. */
  onCredit: boolean;
  /** When the sentences of before went away. */
  gone: Map<string, number>;
}
const said = new WeakMap<Town, Said>();

/** What only the player changes, or a fire, or the end of a building site. */
function deedsOf({ state }: Town): string {
  const { blds, roads, freePlay } = state;
  return [
    blds.length,
    blds.reduce((sum, b) => sum + b.id * (b.paused ? 3 : b.site ? 2 : 1), 0),
    blds.reduce((sum, b) => sum + (b.work ? b.work.done * 2 + Number(b.work.running) : 0), 0),
    roads.reduce((sum, road) => sum + road, 0),
    Object.keys(freePlay?.fields ?? {}).length,
    freePlay?.ruins?.length ?? 0,
    JSON.stringify(freePlay?.trade.orders),
    freePlay?.staffOrder.join(),
    freePlay?.aim?.now?.id,
    JSON.stringify(blds.flatMap(({ orders }) => orders ?? [])),
  ].join('|');
}
/** "The kiln is unfinished.", about any building. */
const UNFINISHED = STAGE_HELP.site('kiln').replace(/^The kiln/, '');
const isOnlySite = (task: string) =>
  task === WAIT_WORDS.site || (task.startsWith('The ') && task.endsWith(UNFINISHED));
/** Hunger and fire, then coins, then all the rest. */
const WORST = ['hunger', 'build-again', 'tents', 'street-fetch'];
const COINS = ['debt', 'poor', 'earn', 'cutOff'];
const weightOf = (step: GuideStep | null) =>
  !step ? 0 : WORST.includes(step.id) ? 3 : COINS.includes(step.id) ? 2 : 1;
const canDo = ({ tool, place, good, offers, counts }: GuideStep) =>
  !!tool || place !== undefined || !!good || !!offers?.length || !!counts;
/** A reader knows a sentence by its words, and another number or "months" for "month" is no other sentence. */
const nameOf = (step: GuideStep | null) =>
  (step?.task ?? '').replace(/\d[\d,]*/g, '#').replace(/# (\w+?)s\b/g, '# $1');
const stepAt = (id: string) => FREE_STEPS.findIndex((one) => one.id === id);

/** "Wait until it is built", for who knows by now what a building site is. He sees it, so nothing is said until the builders are gone. */
const quiet = (now: GuideStep | null) => (now && stepAt(now.id) < 0 && isOnlySite(now.task) ? null : now);
const memoryOf = (t: Town) => {
  const last = said.get(t);
  const { tick } = t.state;
  // Who comes back after a long time begins anew.
  return last && last.undone === t.lastUndo && tick >= last.at && tick - last.at <= MONTH ? last : undefined;
};
/** What he said a moment ago can cost more than lies in the chest by now, or its place is taken. An undo brings back the town of before, and
 * not its coins of today. */
function isStillGood(t: Town, { step, onCredit }: Said) {
  if (!step) return true;
  if (step.id === 'build-again' && !ruinAt(t, step.place!)) return false;
  if (!onCredit && priceOfTask(t, step) > t.state.money) return false;
  const marks = step.offers ?? (step.tool && step.tool in BUILDINGS ? [step] : []);
  if (marks.some(({ tool, place }) => tool === 'landing' && place !== undefined && netsStayHome(t, place)))
    return false;
  const isOpen = ({ tool, place }: Pick<GuideStep, 'tool' | 'place'>) =>
    place === undefined ||
    !!t.buildingAt[place] ||
    [undefined, 'money', 'street'].includes(placeProblem(t, tool as Kind, ...xyOf(t, place)));
  return !marks.length || marks.some(isOpen);
}
/** What he says now, after what he said before. "isNew": it begins now, also if it is only another number in the same sentence. */
function choose(t: Town, last: Said, now: GuideStep | null): { step: GuideStep | null; isNew: boolean } {
  const { tick } = t.state;
  const { step, from } = last;
  // The steps of a story follow its dates and counts, one after the other. Only hunger, fire and debt could take turns with them.
  if (t.state.freePlay?.scenario && weightOf(step) < 2) return { step: now, isNew: true };
  // A saga has its own guide, which knows by itself what goes first.
  if (t.state.freePlay?.saga) return { step: now, isNew: true };
  const didSomething = last.deeds !== deedsOf(t);
  // Nothing changes by itself within one tick.
  const isByHand = tick === last.at && last.heard !== nameOf(now);
  const isOld = tick - from >= MONTH;
  if (now && step && nameOf(now) === nameOf(step)) {
    if (isOld || didSomething || isByHand) return { step: now, isNew: true };
    // What somebody can do now has the price of today. A number that he only reads, such as the coins that are missing, changes with each cart
    // and waits for the next month.
    const isDeed = !!now.tool || !!now.good || !!now.offers?.length;
    return { step: isDeed ? now : { ...now, say: step.say, task: step.task }, isNew: false };
  }
  if (!isStillGood(t, last)) return { step: now, isNew: true };
  const isNext = !!now && !!step && stepAt(step.id) >= 0 && stepAt(now.id) > stepAt(step.id);
  const isReady = !!now && !!step && !canDo(step) && canDo(now);
  if (!isOld && !isByHand && !didSomething && !isNext && !isReady && weightOf(now) <= weightOf(step))
    return { step, isNew: false };
  // What he said a moment ago is no news. Then he holds his tongue, or keeps to what he says. Hunger, fire and the first steps do not wait.
  const was = now ? last.gone.get(nameOf(now)) : undefined;
  const isEcho =
    !!now && was !== undefined && tick - was < MONTH && weightOf(now) < 3 && stepAt(now.id) < 0 && !isByHand;
  if (isEcho) return didSomething || isOld ? { step: null, isNew: true } : { step, isNew: false };
  return { step: now, isNew: true };
}
/** Who looks reads, and changes nothing: the same play gives the same town, however often somebody looks. */
export function steady(t: Town, found: GuideStep | null): GuideStep | null {
  const now = quiet(found);
  const last = memoryOf(t);
  return last ? choose(t, last, now).step : now;
}
/** The town itself notes a few times a month what he says. */
export function noteSaid(t: Town, found: GuideStep | null) {
  const now = quiet(found);
  const { tick } = t.state;
  const onCredit = !!now && priceOfTask(t, now) > t.state.money;
  const last = memoryOf(t);
  const deeds = deedsOf(t);
  if (!last) {
    said.set(t, {
      step: now,
      heard: nameOf(now),
      from: tick,
      at: tick,
      deeds,
      onCredit,
      undone: t.lastUndo,
      gone: new Map(),
    });
    return;
  }
  const { step, isNew } = choose(t, last, now);
  const old = last.step && nameOf(last.step);
  if (isNew && old && (!step || nameOf(step) !== old)) last.gone.set(old, tick);
  Object.assign(last, { step, heard: nameOf(now), at: tick, deeds, ...(isNew && { from: tick, onCredit }) });
}
const finds = new WeakMap<Town, { key: string; step: GuideStep | null }>();
/** To find what to say takes ten milliseconds in a large town. Several panels ask in one tick, and the town itself has just asked. */
export function foundNow(t: Town, find: (t: Town) => GuideStep | null): GuideStep | null {
  const { state, revision } = t;
  const { tick, money, blds, freePlay } = state;
  const stock = blds.reduce(
    (sum, b) => sum + Object.values(b.stock).reduce((all, units) => all + units, 0),
    0,
  );
  const key = [
    tick,
    revision,
    money,
    stock,
    deedsOf(t),
    freePlay?.card,
    freePlay?.seen.length,
    JSON.stringify([
      freePlay?.corner,
      freePlay?.aim,
      freePlay?.rank,
      freePlay?.order,
      freePlay?.scenario,
      freePlay?.saga?.book,
    ]),
  ].join('|');
  const known = finds.get(t);
  if (known?.key === key) return known.step;
  const step = find(t);
  finds.set(t, { key, step });
  return step;
}
/** For who changes the town by hand and asks again. */
export const forgetSaid = (t: Town) => said.delete(t);

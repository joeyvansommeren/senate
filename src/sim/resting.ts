// What rests because somebody paused it, and is wanted again. The sign writer says "Pause the clay pit" when the clay lies high. Who does
// as he says would never hear of that pit again, and pay kilns that wait for its clay.
import { LOAD } from '../data/goods';
import { WAKE_SAY } from '../data/text/freePlay';
import { STREET_WORDS } from '../data/text/goodStreet';
import { waitOf } from './goods';
import { tileAt } from './ground';
import { has } from './stores';
import type { Town } from './town';
import type { Bld, Good, GuideStep, Kind } from './types';

/** With less than this in the stores the next cart finds nothing. */
const LOW = LOAD;
/** A kiln that begins again needs something to burn for some months. */
const ENOUGH = 2 * LOAD;
/** What a workshop can still get. The clay beside a pit that rests stays there, because nobody brings it away. */
export const inReach = (t: Town, good: Good) =>
  t.state.blds.reduce((sum, b) => sum + (b.paused ? 0 : has(b, good)), 0);
/** With less wood than this the forester opens again: the baths and the bakers burn it too. */
export const WOOD_LOW = 5 * LOAD;
/** One rule for both sides, so that no pit opens and closes in turn: below so much clay a pit that rests is wanted again, and only with a load
 * more than that, beside what the player keeps, a pit may rest. */
export const needsClay = (t: Town) => inReach(t, 'clay') < ENOUGH;
export const SPARE: Partial<Record<Good, number>> = { clay: ENOUGH + LOAD, wood: 2 * WOOD_LOW };
/** Each of these makes one good out of others. */
const MAKES: Partial<Record<Kind, { good: Good; from: Good[] }>> = {
  claypit: { good: 'clay', from: [] },
  forester: { good: 'wood', from: [] },
  sheep: { good: 'wool', from: [] },
  kiln: { good: 'pottery', from: ['clay', 'wood'] },
  family: { good: 'pottery', from: ['clay', 'wood'] },
  weaver: { good: 'cloth', from: ['wool'] },
};

/** And each of these begins nothing without them. */
const TAKES: Partial<Record<Kind, Good[]>> = {
  kiln: ['clay', 'wood'],
  family: ['clay', 'wood'],
  brickyard: ['clay', 'wood'],
  baths: ['wood'],
  bakery: ['wood'],
  weaver: ['wool'],
  goods: ['pottery'],
};

/** Somebody at work waits for this good now. */
const isWaitedFor = (t: Town, good: Good) =>
  t.state.blds.some(
    (b) =>
      !b.site &&
      !b.paused &&
      TAKES[b.kind]?.includes(good) &&
      has(b, good) < LOW &&
      waitOf(t, b).why === 'goods',
  );
const isForSale = (t: Town, good: Good) =>
  Object.values(t.state.freePlay?.trade.orders ?? {}).some((list) => list[good]?.kind === 'sell');

/** Somebody waits for it, or a partner buys it, or it is the first half of something else that is needed and also rests. */
const isNeeded = (t: Town, good: Good): boolean =>
  isWaitedFor(t, good) ||
  isForSale(t, good) ||
  t.state.blds.some((b) => {
    const made = MAKES[b.kind];
    return !!b.paused && !!made?.from.includes(good) && inReach(t, made.good) < LOW && isNeeded(t, made.good);
  });

/** A paused building whose good is gone, while somebody waits for it or a partner buys it. */
export function wanted(t: Town): Bld | undefined {
  return t.state.blds.find((b) => {
    const made = MAKES[b.kind];
    if (!b.paused || b.site || !made || inReach(t, made.good) >= LOW) return false;
    if (made.from.some((good) => inReach(t, good) < ENOUGH)) return false;
    return isNeeded(t, made.good);
  });
}
/** What he says about it. */
export function wakeAdvice(t: Town): GuideStep | undefined {
  const b = wanted(t);
  if (!b) return undefined;
  return {
    id: 'earn',
    say: WAKE_SAY,
    task: STREET_WORDS.start(b.kind),
    place: tileAt(t, b.x, b.y),
    done: false,
  };
}

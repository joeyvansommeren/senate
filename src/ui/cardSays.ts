// What a card says now. The lines are in src/data/text/cards.ts, each for the moments in which it is true. Something that
// stands still, burns or waits speaks only about that: a line about the busy life of a shut bakery would not be true.

import { isGod } from '../data/gods';
import { isPostKind } from '../data/posts';
import type { CardMoment, CardText, CardThing } from '../data/text/cards';
import { conditionOf } from '../sim/beauty';
import { today } from '../sim/calendar';
import { crossingJobs } from '../sim/crossingSites';
import { crossingTraffic } from '../sim/crossingTraffic';
import { floorsServed, isDry, loadOf } from '../sim/errands';
import { isHarvest } from '../sim/farms';
import { floodRisk, lowTiles } from '../sim/flood';
import { isOpenTemple } from '../sim/gods';
import { FOODS } from '../sim/meals';
import { isOpenPost } from '../sim/posts';
import { has, sharedSpace, spaceIn } from '../sim/stores';
import { windNow } from '../sim/storm';
import type { Town } from '../sim/town';
import type { BeautyBuilding, Bld, Crossing, Walker, Wall } from '../sim/types';
import { isShut } from '../sim/war/wallLine';
import { snowNow } from '../sim/weather';
import { type State, stateOf } from '../view/states';

/** Look at the weather on open land. A low bank tells its price even in a quiet year. */
export function weatherCardAt(t: Town, what: CardThing, tile?: number) {
  if (tile === undefined || !['ground', 'hill', 'meadow'].includes(what)) return;
  if (floodRisk(t) && lowTiles(t).has(tile)) return 'river';
  if (snowNow(t)) return 'snow';
  if (windNow(t)) return 'storm';
}

/** With so many coins in the chest a town is rich. */
const RICH = 3000;
/** Then nothing else is said. */
const ALONE: CardMoment[] = ['burns', 'site', 'cutOff', 'paused', 'nobody', 'waits', 'full'];
const MOMENT_OF: Partial<Record<State, CardMoment>> = {
  site: 'site',
  burns: 'burns',
  paused: 'paused',
  cutOff: 'cutOff',
  nobody: 'nobody',
  works: 'works',
  waits: 'waits',
  full: 'full',
};

/** The state of a building, as its lines mean it. */
export function momentOfBuilding(t: Town, b: Bld): CardMoment | undefined {
  const state = MOMENT_OF[stateOf(t, b)];
  // Water needs no street. Only builders do, for what they bring.
  const isWater = b.kind === 'conduit' || b.kind === 'aqueduct';
  if (isWater && state === 'cutOff' && !b.work?.running) return undefined;
  if (state && state !== 'works' && b.kind !== 'marketHall') return state;
  switch (b.kind) {
    case 'marketHall': {
      if (state === 'burns' || state === 'paused' || state === 'cutOff' || state === 'nobody') return state;
      // It sells while its next part goes up.
      if (b.site || !b.work?.done) return 'site';
      return FOODS.some((good) => has(b, good)) ? 'works' : 'waits';
    }
    case 'well':
      return isDry(t) && loadOf(t, b.id) >= floorsServed(t, b) ? 'waits' : state;
    case 'store':
    case 'granary':
      if (sharedSpace(t, b) <= 0) return 'full';
      return Object.values(b.stock).some((units) => units > 0) ? state : 'waits';
    case 'kiln':
      // Its lines are about the fire. While it is being filled it speaks about something else.
      return b.fire ? state : undefined;
    case 'farm':
      // And these about the harvest.
      return isHarvest(today(t).month) ? state : undefined;
    default:
      return state;
  }
}
export function momentOfCrossing(t: Town, c: Crossing): CardMoment {
  if (c.closed) return 'paused';
  // The masons below a timber deck may stay away. The bridge itself goes on.
  if (!c.masons && crossingJobs(c, t) && !c.staffed) return 'nobody';
  if (c.ticksLeft) return 'site';
  if (c.damagedBay !== undefined) return 'cutOff';
  const { cartsWaiting, peopleWaiting } = crossingTraffic(t, c);
  return cartsWaiting || peopleWaiting ? 'waits' : 'works';
}
export function momentOfWall(t: Town, w: Wall): CardMoment {
  if (isShut(t)) return 'paused';
  if (w.ticksLeft) return w.got && !w.staffed ? 'nobody' : 'site';
  return w.broken ? 'cutOff' : 'works';
}
export function momentOfPiece(t: Town, p: BeautyBuilding): CardMoment {
  const condition = conditionOf(t, p);
  if (condition === 'kept') return 'works';
  return condition === 'dry' ? 'waits' : 'nobody';
}

/** The thing that somebody drives or rows. It has a card of its own, and a witness who speaks about it. */
export const VEHICLES: Partial<Record<Walker['job'], CardThing>> = {
  cart: 'cart',
  merchant: 'ox',
  ox: 'ox',
  boat: 'boat',
  barge: 'barge',
};
export function momentOfVehicle(w: Walker): CardMoment | undefined {
  if (w.job === 'cart') return w.units ? 'full' : 'works';
  // The nets are in the water only while the boat lies there.
  if (w.job === 'boat') return w.wait > 0 ? 'works' : undefined;
  return w.job === 'barge' && w.wait <= 0 ? 'works' : undefined;
}

/** All that is true now, the most important first. "own" is the state of the thing itself. */
export function momentsNow(t: Town, own?: CardMoment): CardMoment[] {
  if (own && ALONE.includes(own)) return [own];
  const isHungry = t.state.blds.some((b) => b.live && b.hungry > 0);
  const moments = [
    own,
    isHungry && 'hungry',
    t.state.money >= RICH && 'rich',
    today(t).season,
    'any',
  ] as const;
  return [...new Set(moments.filter((one) => !!one))] as CardMoment[];
}
/** A plot is about one family, and not about the whole town. */
export function momentsOfPlot(t: Town, home: Bld): CardMoment[] {
  if (stateOf(t, home) === 'burns') return ['burns'];
  if (home.hungry > 0) return ['hungry'];
  const now = momentsNow(t, home.live ? 'works' : undefined).filter((one) => one !== 'hungry');
  // Nobody buys a larger window for an empty plot.
  return home.live ? now : now.filter((one) => one !== 'rich');
}

/** The same for the card of a building. A temple that nobody has opened yet speaks only about its building site: its other lines
 * know shelves, roses and doors. */
export function momentsOfCard(t: Town, b: Bld): CardMoment[] {
  const own = momentOfBuilding(t, b);
  if (isGod(b.kind) && !isOpenTemple(b)) return [own ?? 'site'];
  // Before the first part stands nobody comes, and nobody sleeps there.
  if (isPostKind(b.kind) && !isOpenPost(b)) return [own && own !== 'works' ? own : 'site'];
  if (b.kind === 'diana' && !spaceIn(t, b, 'pork')) return ['full'];
  return momentsNow(t, own);
}

/** How often each card was asked, and which line of each list comes next. */
const asked = new Map<string, number>();
const next = new Map<string, number>();
const countUp = (counts: Map<string, number>, key: string) => {
  const now = counts.get(key) ?? 0;
  counts.set(key, now + 1);
  return now;
};
/** The next line of this card. Its lists take turns, and no line comes back before the others of its list were heard. A card
 * that has no words for this moment says what is always true. */
export function lineOf({ says }: CardText, key: string, moments: CardMoment[]): string {
  const fits = moments.filter((moment) => says[moment]?.length);
  const lists: CardMoment[] = fits.length ? fits : ['any'];
  const moment = lists[countUp(asked, key) % lists.length];
  const lines = says[moment] ?? [];
  return lines[countUp(next, `${key} ${moment}`) % lines.length] ?? '';
}

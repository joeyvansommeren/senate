// What the rules say about a market hall or about large baths, in the words of halls.ts.

import { ROOM } from '../data/goods';
import { isCold } from '../sim/baths';
import { floorsServed, loadOf } from '../sim/errands';
import { fireStage } from '../sim/fire';
import { dryPlaces } from '../sim/ground';
import { siteStage } from '../sim/sites';
import type { Town } from '../sim/town';
import type { Bld, Good } from '../sim/types';
import { isBeingBuilt } from '../sim/works';
import { HALL_NAME, HALL_SITE, type HallLook } from './halls';

export const isHall = ({ kind }: Pick<Bld, 'kind'>) => kind === 'marketHall' || kind === 'largeBaths';
/** The first two parts of its name, as in pictures.ts. A site shows its footings first, and then raw walls. */
export function hallNameOf(b: Pick<Bld, 'kind'> & Partial<Bld>): [name: string, stage: number] | undefined {
  if (!isHall(b)) return undefined;
  if (b.site) return [HALL_SITE, siteStage(b as Bld) ? 2 : 1];
  if (b.kind === 'largeBaths') return ['largeBaths', 1];
  const done = b.work?.done ?? 0;
  // One that the player holds over the map shows what it will be.
  if (b.id === undefined) return [HALL_NAME, Math.max(1, done)];
  return done ? [HALL_NAME, done] : [HALL_SITE, 1];
}

/** The part of its room that is used: below the first number nobody comes to look, and from the second one on it is full. */
const CROWDS = { few: 0.02, full: 0.45 };
const crowdOf = (part: number) => (part < CROWDS.few ? 0 : part < CROWDS.full ? 1 : 2);

/** Undefined for all other buildings. */
export function hallLook(t: Town, b: Bld): HallLook | undefined {
  if (!isHall(b)) return undefined;
  const { done = 0, running = false, answer } = b.work ?? {};
  const isMarket = b.kind === 'marketHall';
  // While it burns nobody is inside.
  const isOpen = b.staffed && !b.paused && fireStage(t, b) !== 'burning';
  const look: HallLook = {
    what: isMarket ? 'market' : 'baths',
    stage: done,
    isRunning: running,
    hasBuilders: isBeingBuilt(t, b),
    isOpen,
    crowd: 0,
    goods: [],
    isWet: true,
    isWarm: true,
  };
  if (b.site) return { ...look, what: 'site', stage: siteStage(b) };
  if (isMarket && !done) return { ...look, what: 'site', stage: 0 };
  if (isMarket) {
    const goods = (Object.keys(b.stock) as Good[]).filter((good) => (b.stock[good] ?? 0) > 0);
    const room = Object.values(ROOM[b.kind] ?? {}).reduce((sum, n) => sum + n, 0);
    const lies = Object.values(b.stock).reduce((sum, n) => sum + n, 0);
    // The room is that of all seven goods, and a young hall sells only two of them.
    const crowd = isOpen ? crowdOf((lies / Math.max(1, room)) * (4 / done)) : 0;
    const upper = answer === 'beds' || answer === 'weights' ? answer : undefined;
    return { ...look, goods, crowd, upper };
  }
  const isWet = !dryPlaces(t).has(b.id);
  const isWarm = isWet && !isCold(t, b);
  const crowd = isOpen && isWarm ? crowdOf(loadOf(t, b.id) / Math.max(1, floorsServed(t, b))) : 0;
  return { ...look, isWet, isWarm, crowd };
}

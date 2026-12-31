// The visits: who comes in person to a building of the town. That one comes is an event like all others, see events.ts. Here is
// what the town does about it: the street stands still for a moment, and the granary may close its hole with clay.

import { BUILDINGS } from '../data/buildings';
import { NEWS } from '../data/events';
import { tileHash } from '../data/hash';
import { SNAKE_WORDS } from '../data/text/visits';
import { SNAKE } from '../data/visits';
import { MONTH } from '../data/year';
import { isOnRaft } from './crossingTraffic';
import { newsOf } from './events';
import { add, countUsed } from './goods';
import { doorsOf, isJoined, xyOf } from './ground';
import { whoLooksAtBoatman } from './harbour';
import { availableAt, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, TownEvent, Walker } from './types';
import { whoSeesWolf } from './wolf';
import { templeStage, templeStageCalled } from './works';

/** The fullest granary that a street joins to the gate. Under the roof of Ceres there are no mice, and no snake either. */
export function granaryForSnake(t: Town): Bld | undefined {
  // She keeps carts and hawkers waiting for a while, so she comes to no street where somebody is hungry.
  if (hasRoof(t) || t.state.blds.some((b) => b.live && b.hungry > 0)) return undefined;
  const grain = (b: Bld) => availableAt(t, b, 'grain');
  return t
    .listOf('granary', ['granary'])
    .filter((b) => !b.site && grain(b) >= SNAKE.grain && isJoined(t, [t.map.gate], doorsOf(t, b)))
    .sort((a, b) => grain(b) - grain(a) || a.id - b.id)[0];
}

/** The snake of this town and its granary, once it came and as long as that granary stands. */
export function snakeOf(t: Town): { event: TownEvent; b: Bld } | undefined {
  const event = newsOf(t)?.events.snake;
  const b = event && event.state !== 'waits' && event.state !== 'skipped' ? t.bld(event.bld) : undefined;
  return event && b && { event, b };
}
/** Ticks since the street saw it, as long as the moment lasts. */
export function sceneAt(t: Town): number | undefined {
  // Every tick asks this, and nearly always the answer is no.
  const at = newsOf(t)?.events.snake?.at;
  if (at === undefined) return undefined;
  const ticks = t.state.tick - at * MONTH - NEWS.at;
  return ticks >= 0 && ticks < SNAKE.scene && snakeOf(t) ? ticks : undefined;
}
type Hush = Pick<typeof SNAKE, 'near' | 'hush' | 'spreads' | 'goOn'>;
/** The ticks of a scene between which somebody so many tiles away stands still. The quiet goes out from the building, and when
 * it is over each goes on in his own time. "id" is that of a person or of a building with people. Undefined if he is too far
 * away to see it. */
export function hushOf({ near, hush, spreads, goOn }: Hush, far: number, id: number) {
  if (far > near) return undefined;
  return [hush[0] + far * spreads, hush[1] + (tileHash(id, 7) % goOn)] as [from: number, to: number];
}
export const quietFor = (far: number, id: number) => hushOf(SNAKE, far, id);
/** Tiles from the middle of the granary. */
export function farFromVisit(t: Town, x: number, y: number): number {
  const { b } = snakeOf(t)!;
  const half = BUILDINGS[b.kind].size / 2;
  return Math.hypot(x - b.x - half, y - b.y - half);
}
/** The same for somebody on his way. */
export function quietForWalker(t: Town, w: Walker) {
  const [x, y] = xyOf(t, w.path[w.i]);
  return quietFor(farFromVisit(t, x + 0.5, y + 0.5), w.id);
}
type Visitor = 'snake' | 'boatman' | 'wolf';
/** For whom this person stands still now. */
export const stopsFor = (t: Town, w: Walker): Visitor | undefined => visitorsNow(t)?.(w);
/** In the picture, people look at the visitor and keep out of the way. */
export function whoStops(t: Town): ((w: Walker) => boolean) | undefined {
  const visitor = visitorsNow(t);
  return visitor && ((w) => visitor(w) !== undefined);
}
function visitorsNow(t: Town): ((w: Walker) => Visitor | undefined) | undefined {
  const [snake, boatman, wolf] = [whoSeesSnake(t), whoLooksAtBoatman(t), whoSeesWolf(t)];
  if (!snake && !boatman && !wolf) return undefined;
  return (w) => {
    // The players of the theatre have a day to keep, and nobody can stop a boat or a raft. The rope of the barge is held.
    if (!mayStand(t, w)) return undefined;
    if (boatman?.(w)) return 'boatman';
    if (w.job === 'barge') return undefined;
    return snake?.(w) ? 'snake' : wolf?.(w) ? 'wolf' : undefined;
  };
}
const mayStand = (t: Town, w: Walker) => w.show === undefined && w.job !== 'boat' && !isOnRaft(t, w);

/** Only the granary scene delays work. The two later visits leave the routes and their timing alone. */
export function whoWaitsForSnake(t: Town): ((w: Walker) => boolean) | undefined {
  const sees = whoSeesSnake(t);
  return sees && ((w) => w.job !== 'barge' && mayStand(t, w) && sees(w));
}
function whoSeesSnake(t: Town): ((w: Walker) => boolean) | undefined {
  const ticks = sceneAt(t);
  if (ticks === undefined || ticks < SNAKE.hush[0] || ticks >= SNAKE.hush[1] + SNAKE.goOn) return undefined;
  return (w) => {
    const quiet = quietForWalker(t, w);
    return !!quiet && ticks >= quiet[0] && ticks < quiet[1];
  };
}

// ---------- the hole ----------
const hasRoof = (t: Town) => templeStage(t) >= templeStageCalled('roof');
/** It still waits for an answer. */
export function isHoleOpen(t: Town): boolean {
  const event = snakeOf(t)?.event;
  return event?.state === 'said' && event.taken === undefined && !hasRoof(t);
}
/** The clay holds until this month: it keeps the grain on the first day of so many months after the one in which it came. */
export function closedUntil(t: Town): number | undefined {
  const taken = snakeOf(t)?.event.taken;
  return taken === undefined ? undefined : taken + SNAKE.months + 1;
}
/** Gives the reason if that is not possible, else an empty text. */
export function closeHole(t: Town): string {
  const snake = snakeOf(t);
  if (!snake || !isHoleOpen(t)) return SNAKE_WORDS.gone;
  const { event, b } = snake;
  if (availableAt(t, b, 'grain') < SNAKE.asks) return SNAKE_WORDS.short;
  add(b, 'grain', -SNAKE.asks);
  countUsed(t, 'grain', SNAKE.asks);
  const month = t.month();
  event.taken = month;
  t.revision++;
  t.remember(() => takeBackLoaves(t, event, b.id, month));
  return '';
}
/** Undo of that, as long as the month lasts, also when the offer itself has ended. Later the clay has begun to work, and then
 * nothing goes back: neither this nor what the player did before it. */
function takeBackLoaves(t: Town, event: TownEvent, id: number, month: number) {
  if (t.month() !== month || event.taken !== month) return;
  // The room that somebody was promised counts as free. He looks for another place if it is gone when he comes.
  const places = [id, ...t.listOf('granary', ['granary']).map((b) => b.id)].flatMap(
    (one) => t.bld(one) ?? [],
  );
  const place = places.find((one) => !one.site && spaceIn(t, one, 'grain') >= SNAKE.asks);
  if (!place) return;
  add(place, 'grain', SNAKE.asks);
  countUsed(t, 'grain', -SNAKE.asks);
  delete event.taken;
  if (event.state === 'over') event.outcome = 'passed';
  t.revision++;
}
/** What the clay keeps here of a loss of this month. */
export function savedByClay(t: Town, b: Bld, lost: number): number {
  const snake = snakeOf(t);
  const taken = snake?.event.taken;
  if (snake?.b !== b || taken === undefined) return 0;
  const month = t.month();
  if (month <= taken || month >= closedUntil(t)!) return 0;
  const saved = Math.min(lost, SNAKE.saves);
  snake.event.saved = (snake.event.saved ?? 0) + saved;
  return saved;
}
/** Its skin hangs on the peg, whatever the town did. */
export function hangsSkin(t: Town): boolean {
  const at = snakeOf(t)?.event.at;
  return at !== undefined && t.month() > at && t.month() <= at + SNAKE.hangs;
}

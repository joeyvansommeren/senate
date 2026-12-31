// Who walks to a show and home again. The rules send one person for each home, with the number of those who go with him. In the
// picture the household walks together. Who is inside sits on his seat, see theatre.ts, and nobody stands before his door for weeks.
import type { Sprite } from 'pixi.js';
import { DAY } from '../data/theatre';
import { TILE_TICKS } from '../data/year';
import { stepCost } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Walker } from '../sim/types';
import { show, sprite } from './art';
import type { Point } from './camera';
import { someResident } from './looks';

/** So long before it sets out the cart of the players stands at the gate. */
const AT_GATE = 6 * DAY;
export const isTroupe = (w: Walker) => w.job === 'cart' && w.show !== undefined;
/** He sits in the theatre, or he has not left his home yet. */
export function isOutOfSight(w: Walker) {
  if (w.show === undefined || w.wait <= 0) return false;
  return !!w.left || !isTroupe(w) || w.wait > AT_GATE;
}

/** Tiles from the gate to the place where it waits, ticks until it stands there, and the tiles on which it gives that lead back. */
const WAITS = { ahead: 3.4, rolls: 62, over: 13 };
/** For the rules the cart waits below the arch of the gate. In the picture it rolls in and waits on the open road, past the stalls and the traders. */
export function rollsIn(t: Town, w: Walker, done: number, part: number): Walker {
  if (!isTroupe(w) || w.left) return w;
  const since = w.wait > 0 ? AT_GATE - w.wait + part : WAITS.rolls;
  const lead = WAITS.ahead * Math.min(1, since / WAITS.rolls) * Math.max(0, 1 - (w.i + done) / WAITS.over);
  return lead > 0 ? (earlier(t, w, done, -lead) ?? w) : w;
}

/** More of one home make a crowd of a small street. */
const MOST = 3;
/** Tiles behind him, and tiles to the side: one beside him, and then two more. */
const BEHIND = [
  { back: 0.16, aside: 0.26 },
  { back: 0.46, aside: 0.02 },
  { back: 0.58, aside: 0.27 },
];
export interface Household {
  body: Sprite;
  who: string;
}
export function newHousehold(w: Walker): Household[] {
  const many = w.show === undefined || !w.party ? 0 : Math.min(MOST, w.party - 1);
  return Array.from({ length: many }, (_, i) => {
    const who = someResident(w.id * 5 + i + 1);
    return { body: sprite(`P${who}_0_0`), who };
  });
}

/** Where on his way somebody was so many tiles ago, or undefined if he was not on the street yet. */
export function earlier(t: Town, w: Walker, done: number, tiles: number): Walker | undefined {
  const far = w.i + done - tiles;
  if (far < 0) return undefined;
  const i = Math.min(w.path.length - 1, Math.floor(far));
  const next = w.path[Math.min(i + 1, w.path.length - 1)];
  return { ...w, i, t: (far - i) * TILE_TICKS * stepCost(t, w.path[i], next), wait: 0 };
}

/** Each one goes his own way behind the first, so a family bends round a corner and does not turn like a board. */
export function moveHousehold(
  t: Town,
  w: Walker,
  household: Household[],
  done: number,
  [x, y]: Point,
  placeOf: (w: Walker, aside: number) => { at: Point; heading: number },
) {
  const isWalking = w.wait <= 0;
  household.forEach(({ body, who }, i) => {
    const { back, aside } = BEHIND[i];
    const then = earlier(t, w, done, back);
    body.visible = !!then;
    if (!then) return;
    const { at, heading } = placeOf(then, aside);
    const step = isWalking ? Math.floor((w.i + done + i * 0.37) * 8) % 8 : 0;
    show(body, `P${who}_${step}_${heading}`);
    body.position.set(Math.round(at[0] - x), Math.round(at[1] - y));
    // The box sorts nobody, so who is nearer to us comes later.
    body.zIndex = Math.round(at[1] - y);
  });
}

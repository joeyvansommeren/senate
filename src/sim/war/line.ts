// How two sides stand when a fight begins, and how it is played to its end without a picture.
import { FIGHT, FINE } from '../../data/war/rules';
import { sizeOf, UNITS, type Unit } from '../../data/war/units';
import { ourCaptain } from './captain';
import type { WallGround } from './field';
import {
  AHEAD,
  type Captain,
  type Fight,
  type FightBand,
  fullHeart,
  type Look,
  luck,
  opposite,
  stepBeat,
} from './fight';
import type { Land } from './land';

export interface Comes {
  unit: Unit;
  men?: number;
  skill?: number;
  band?: number;
  ladders?: true;
  ship?: number;
}
export type Ground = Pick<Fight, 'x' | 'y' | 'wide' | 'deep' | 'ours' | 'sea'>;
/** Tiles from the middle of one band to the next one, and from the first row to the edge behind it. */
export const APART = 5;
export const BEHIND = 2;

export function lineUp(
  ground: Ground,
  seed: number,
  ours: Comes[],
  theirs: Comes[],
  isHungry = false,
): Fight {
  const { x, y, wide, deep } = ground;
  const row = (list: Comes[], side: 0 | 1): FightBand[] => {
    const look: Look = side ? opposite(ground.ours) : ground.ours;
    const [ax, ay] = AHEAD[look];
    const [across, along] = ax ? [deep, wide] : [wide, deep];
    // So many fit beside each other. The others stand in a second row.
    const most = Math.max(1, Math.floor(across / APART));
    return list.map(({ unit, men = sizeOf(unit), skill = 0, band, ladders, ship }, i) => {
      /** From minus a hundred to a hundred. */
      const day = (what: number) => luck(seed, -what, side * 64 + i) - 100;
      const inRow = Math.min(most, list.length - Math.floor(i / most) * most);
      const aside = Math.round(((i % most) - (inRow - 1) / 2) * APART * FINE);
      // The third row and those after it stand where the second one stands. They go forward as soon as there is room.
      const behind = Math.min(BEHIND, Math.floor(i / most) * 2);
      const ahead = Math.round((along / 2 - BEHIND + behind) * FINE) * -1;
      const px = Math.round((x + wide / 2) * FINE) + (ax ? ax * ahead : aside);
      const py = Math.round((y + deep / 2) * FINE) + (ay ? ay * ahead : aside);
      return {
        unit,
        side,
        ...(band !== undefined && { band }),
        ...(ladders && { ladders }),
        ...(ship !== undefined && { ship }),
        x: px,
        y: py,
        wasX: px,
        wasY: py,
        look,
        began: men,
        men,
        hurt: 0,
        heart:
          Math.round((fullHeart({ unit, skill }) * (100 + (day(1) * FIGHT.day.heart) / 100)) / 100) -
          (isHungry && !side ? FIGHT.hungry.heart : 0),
        tired: isHungry && !side ? FIGHT.hungry.tired : 0,
        skill,
        ...(UNITS[unit].throws && { casts: UNITS[unit].throws.casts }),
        hands: 100 + Math.round((day(2) * FIGHT.day.hand) / 100),
        doing: 'stands' as const,
      };
    });
  };
  return { seed, beat: 0, tick: 0, ...ground, bands: [...row(ours, 0), ...row(theirs, 1)] };
}

/** The same with a wall between them. Each band has its own place. */
export function lineUpAtWall(
  { places, walls, towers, seats, ...ground }: WallGround,
  seed: number,
  ours: Comes[],
  theirs: Comes[],
  isHungry = false,
): Fight {
  const f = lineUp(ground, seed, ours, theirs, isHungry);
  const free = [...seats];
  f.bands.forEach((b, i) => {
    // An engine of ours has a tower, or a place behind the wall.
    const { x, y, look } = (!b.side && UNITS[b.unit].engine && free.shift()) || places[i];
    Object.assign(b, { x, y, wasX: x, wasY: y, look });
  });
  return {
    ...f,
    walls: walls.map((one) => ({ ...one })),
    ...(towers.length && { towers: towers.map((one) => ({ ...one })) }),
  };
}

/** All beats that are left, at once. */
export function playOut(f: Fight, theirs: Captain, land: Land, ours: Captain = ourCaptain) {
  while (f.winner === undefined) stepBeat(f, [ours, theirs], land);
  return f;
}

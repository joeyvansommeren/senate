// The ships of a fight on the water. The rule knows a band and its middle, and one picture is the whole ship with everybody on board: she
// rows while she moves, lies with her oars out while they fight on the decks, and rows off the map when she has had enough.
import { FINE } from '../../data/war/rules';
import type { Unit } from '../../data/war/units';
import type { Town } from '../../sim/town';
import { AHEAD, type Fight, type FightBand, homeward, type Look } from '../../sim/war/fight';
import { groundAt, headingTo, type Point } from '../camera';
import { chance, place } from '../life';
import { isWater } from '../moorings';
import type { View } from '../view';

export interface ShipPicture {
  /** Where one sees her now. Her standard and the patch of her colour go with her. */
  x: number;
  y: number;
  /** Tiles that she went, for her oars. */
  way: number;
  /** Tiles that she lies behind the middle of her band, and tiles that she rowed away from it. */
  back: number;
  gone: number;
  /** Her way home: straight back, or along the coast if land lies there. */
  home?: Point;
}
interface Drawn {
  /** Pictures of her oars, and of the ship that lies still. */
  rows: string;
  pictures: number;
  rests: string;
  /** What she leaves on the water. */
  wake: string;
  /** With broken oars, once she had enough or half of her people fell. */
  hurt?: string;
}
const SHIPS: Partial<Record<Unit, Drawn>> = {
  guardboat: {
    rows: 'guardboat',
    pictures: 8,
    rests: 'guardboat_rest',
    wake: 'wake_guardboat',
    hurt: 'guardboat_hurt',
  },
  liburna: { rows: 'liburna', pictures: 8, rests: 'liburna_rest', wake: 'wake_liburna' },
  trireme: { rows: 'trireme', pictures: 8, rests: 'trireme_rest', wake: 'wake_trireme' },
  raidboat: {
    rows: 'raidboat',
    pictures: 8,
    rests: 'raidboat_rest',
    wake: 'wake_raidboat',
    hurt: 'raidboat_hurt',
  },
};
/** Milliseconds of each of the two pictures at rest, and of the four of a wake. */
const [LIES, FOAMS] = [900, 220];
/** Two ships are longer than two bands are deep, so bow to bow each of them is drawn so much further back. */
const BOW = 0.6;
/** Tiles in a second: back from the other one, and home. */
const [BACKS, ROWS_HOME] = [0.8, 1.7];
/** Tiles beyond the field until nobody sees her any more. */
const LEAVES = 3;

export function drawShip(
  v: View,
  t: Town,
  f: Fight,
  band: FightBand,
  i: number,
  [x, y]: [x: number, y: number],
  time: number,
) {
  const drawn = SHIPS[band.unit];
  if (!drawn) return;
  let one = v.war.ships.get(i);
  if (!one) {
    one = { x, y, way: chance(i), back: 0, gone: 0 };
    v.war.ships.set(i, one);
  }
  const isHome = band.doing === 'home';
  const wants = band.doing === 'fights' && band.at === 'front' ? BOW : 0;
  one.back += Math.max(-BACKS * time, Math.min(BACKS * time, wants - one.back));
  const isMoving = isHome || band.doing === 'walks';
  const step = isHome ? ROWS_HOME * time : 0;
  one.gone += step;
  if (isMoving) one.way += isHome ? step : (Math.hypot(band.x - band.wasX, band.y - band.wasY) / FINE) * time;
  if (isHome) one.home ??= wayHome(t, f, band, [x, y]);
  const [hx, hy] = one.home ?? homeward(f, band.side);
  const look = isHome ? lookOf(hx, hy) : band.look;
  const [ax, ay] = AHEAD[look];
  const px = x - ax * one.back + hx * one.gone;
  const py = y - ay * one.back + hy * one.gone;
  Object.assign(one, { x: px, y: py });
  const beyond = Math.max(f.x - px, px - f.x - f.wide, f.y - py, py - f.y - f.deep);
  if (beyond > LEAVES) return;
  const alpha = isHome ? Math.max(0, Math.min(1, (LEAVES - beyond) / 2)) : 1;
  const side = headingTo(v, ax, ay);
  const spot = { x: px, y: py, up: groundAt(t, px, py), alpha };
  // Who gives ground backs away: the same pictures in the other order, and no wake.
  const isBacking = !isHome && band.order?.manner === 'back';
  const nth = Math.floor(one.way * drawn.pictures) % drawn.pictures;
  const key = `ship of fight ${i}`;
  if (isMoving && !isBacking) {
    place(v, t, `${key} wake`, `P${drawn.wake}_${Math.floor(v.life.clock / FOAMS) % 4}_${side}`, spot);
    const wake = v.life.creatures.get(`${key} wake`);
    if (wake) wake.body.zIndex -= 0.01;
  }
  const beat = Math.floor(v.life.clock / LIES + i) % 2;
  const isHurt = !!band.ran || 2 * band.men <= band.began;
  const picture =
    isHurt && drawn.hurt
      ? `${drawn.hurt}_${beat}`
      : isMoving
        ? `${drawn.rows}_${isBacking ? drawn.pictures - 1 - nth : nth}`
        : `${drawn.rests}_${beat}`;
  place(v, t, key, `P${picture}_${side}`, spot);
}
/** Straight back first. Of ways with land on them she takes the one with the most water before it. */
function wayHome(t: Town, f: Fight, { side }: FightBand, [x, y]: Point): Point {
  const [hx, hy] = homeward(f, side);
  const far = Math.max(f.wide, f.deep) + LEAVES;
  const open = ([dx, dy]: Point) => {
    let way = 1;
    while (way < far && isWater(t, x + dx * way, y + dy * way)) way++;
    return way;
  };
  const ways: Point[] = [
    [hx, hy],
    [hy, hx],
    [-hy, -hx],
  ];
  return ways.reduce((best, way) => (open(way) > open(best) ? way : best));
}
const lookOf = (hx: number, hy: number) =>
  Number(Object.entries(AHEAD).find(([, [x, y]]) => x === hx && y === hy)?.[0] ?? 0) as Look;

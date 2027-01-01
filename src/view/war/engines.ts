// Engines and ladders in a fight. The sheet has each engine with its crew, so a whole band is one picture as long as its crew is there.
// What leaves it, and when, stands in warPoints.json.
import { COLOURS } from '../../data/look';
import { FINE } from '../../data/war/rules';
import { UNITS } from '../../data/war/units';
import type { Town } from '../../sim/town';
import { fightOf } from '../../sim/war/battle';
import { AHEAD, type Fight, type FightBand, isOnTower, isThere } from '../../sim/war/fight';
import { hasArt } from '../art';
import { depthOf, headingTo, type Point, project } from '../camera';
import { surfaceAt } from '../height';
import { chance, place } from '../life';
import { isFlat } from '../plans';
import type { View } from '../view';
import points from '../warPoints.json';
import { TOWER_FLOOR } from './walls';

export interface EnginePicture {
  x: number;
  y: number;
  way: number;
  /** The moment of the clock at which its work began, and at which its crew ran. */
  began?: number;
  left?: number;
}
/** Milliseconds of one round of work, in six pictures, and tiles of its eight pictures on the way. */
const ROUND: Partial<Record<string, number>> = { ballista: 3000, onager: 5400, ram: 1500 };
/** In this part of a round each of the six pictures begins. The long ones are those in which somebody winds. */
const BEGINS: Record<string, number[]> = {
  ballista: [0, 0.1, 0.17, 0.4, 0.62, 0.84],
  onager: [0, 0.08, 0.16, 0.42, 0.68, 0.86],
  ram: [0, 0.2, 0.36, 0.5, 0.64, 0.82],
};
const pictureAt = (unit: string, part: number) => BEGINS[unit].filter((from) => part >= from).length - 1;
/** Pixels for one unit of height in the models. */
const HEIGHT_UNIT = 49;
/** Tiles from the middle of the gate to the middle of the ram that strikes it. */
const AT_GATE = 1.255;
/** Tiles in a second with which it takes its last step. */
const ROLLS = 0.9;
/** Milliseconds: it stands there without a crew, and then it burns, if ours are near enough with a torch. */
const [STANDS, BURNS] = [5000, 16000];
const FLAME = 260;

/** Milliseconds since this round of work began, and how long a round is. Undefined when it does not work. */
function roundOf(v: View, band: FightBand, one: EnginePicture) {
  const all = ROUND[band.unit];
  if (!all || one.began === undefined) return undefined;
  return { at: (v.life.clock - one.began) % all, all, nth: Math.floor((v.life.clock - one.began) / all) };
}
/** A ram is at its blow on this tile of the ground. */
export const ramStrikes = (v: View, f: Fight, tile: number) =>
  f.bands.some((b, i) => {
    const one = b.unit === 'ram' && b.hits === tile && v.war.engines.get(i);
    const round = one && roundOf(v, b, one);
    return !!round && pictureAt('ram', round.at / round.all) === 3;
  });
/** The engine with its crew, or what is left of it. Gives the place, so that the crew can run from there. */
export function drawEngine(v: View, t: Town, f: Fight, band: FightBand, i: number, x: number, y: number) {
  let one = v.war.engines.get(i);
  if (!one) {
    if (band.doing === 'home') return { x, y };
    one = { x, y, way: 0 };
    v.war.engines.set(i, one);
  }
  const isUp = isOnTower(f, band);
  const isGone = band.doing === 'home';
  let [toX, toY] = [x, y];
  if (band.unit === 'ram' && band.hits !== undefined) {
    const [dx, dy] = AHEAD[band.look];
    toX = f.x + (band.hits % f.wide) + 0.5 - dx * AT_GATE;
    toY = f.y + Math.floor(band.hits / f.wide) + 0.5 - dy * AT_GATE;
  }
  if (!isGone) {
    const [dx, dy] = [toX - one.x, toY - one.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    const step = Math.min(far, (ROLLS * v.life.passed * Math.max(1, v.speed)) / 1000);
    if (far > 0.001) {
      one.x += (dx / far) * step;
      one.y += (dy / far) * step;
      one.way += step;
    }
    const works = band.aim !== undefined || band.hits !== undefined;
    if (!works) one.began = undefined;
    else one.began ??= v.life.clock;
  } else one.left ??= v.life.clock;
  const side = headingTo(v, ...AHEAD[band.look]);
  const spot = {
    x: one.x,
    y: one.y,
    up: surfaceAt(t, one.x, one.y) + (isUp ? TOWER_FLOOR : 0),
    alpha: 1,
  };
  const key = `engine ${i}`;
  const draw = (pose: string, name = key) => {
    place(v, t, name, pose, spot);
    const own = v.life.creatures.get(name);
    if (own && isUp) own.body.zIndex = depthOf(v, t, one.x, one.y) + 0.3;
    return own;
  };
  if (!isGone) {
    const round = roundOf(v, band, one);
    const isReady = round || band.doing === 'stands' || band.doing === 'shoots' || band.doing === 'fights';
    draw(
      isReady
        ? `P${band.unit}_set_${round ? pictureAt(band.unit, round.at / round.all) : 0}_${side}`
        : `P${band.unit}_${Math.floor(one.way * 8) % 8}_${side}`,
    );
    return one;
  }
  const since = v.life.clock - one.left!;
  if (!hasArt(`P${band.unit}_left_0_${side}`)) return one;
  // Who holds the wall throws a torch on what stands before it. Ours nobody burns.
  const burns = band.side === 1 && !!f.walls && f.bands.some((o) => !o.side && isThere(o));
  const isBurnt = burns && since > STANDS + BURNS && hasArt(`P${band.unit}_burnt_0_${side}`);
  draw(`P${band.unit}_${isBurnt ? 'burnt' : 'left'}_0_${side}`);
  if (burns && !isBurnt && since > STANDS && hasArt(`P${band.unit}_burns_0_${side}`)) {
    const fire = draw(`P${band.unit}_burns_${Math.floor(since / FLAME) % 3}_${side}`, `${key} fire`);
    if (fire) fire.body.zIndex += 0.01;
  }
  return one;
}

// ---------- ladders ----------
/** Milliseconds of a picture of the fall. */
const FALLS = 110;
/** A ladder on each of three tiles, as long as somebody is there who carries them. Then they are pushed off. */
export function drawLadders(v: View, t: Town, f: Fight) {
  if (!f.walls) return;
  const look = f.ours;
  const [dx, dy] = AHEAD[look];
  const side = headingTo(v, dx, dy);
  const tiles = new Set(f.walls.filter(({ up = 0 }) => up > 0).map(({ tile }) => tile));
  const climbers = f.bands.filter((b) => b.ladders);
  // Those who climb at somebody put them up below him.
  for (const b of climbers) {
    const foe = b.foe === undefined || b.doing !== 'fights' ? undefined : f.bands[b.foe];
    if (!foe) continue;
    const tile = (Math.floor(foe.y / FINE) - f.y) * f.wide + Math.floor(foe.x / FINE) - f.x;
    if (f.walls.some((one) => one.tile === tile && one.left > 0)) tiles.add(tile);
  }
  for (const tile of tiles) v.war.ladders.set(tile, v.war.ladders.get(tile) ?? {});
  const isHeld = climbers.some(isThere);
  for (const [tile, one] of v.war.ladders) {
    if (!isHeld) one.fell ??= v.life.clock;
    for (const aside of [-1, 0, 1]) {
      const at = tile + (dx ? aside * f.wide : aside);
      const piece = f.walls.find((other) => other.tile === at);
      // Not at a gate or a tower, and not where the wall is out.
      if (!piece || piece.left <= 0) continue;
      const [x, y] = [f.x + (at % f.wide) + dx + 0.5, f.y + Math.floor(at / f.wide) + dy + 0.5];
      const spot = { x, y, up: surfaceAt(t, x, y), alpha: 1 };
      const key = `ladder ${at}`;
      const picture =
        one.fell === undefined ? -1 : Math.min(5, Math.floor((v.life.clock - one.fell) / FALLS));
      const name =
        picture >= 0 && hasArt(`ladderfall_${picture + 1}_0_${side}`)
          ? `ladderfall_${picture + 1}_0_${side}`
          : `siegeladder_${piece.low ? 2 : 1}_0_${side}`;
      place(v, t, key, name, spot);
      // It leans on the wall behind it, so it stands before the breast wall. From the town's side the wall hides it.
      const own = v.life.creatures.get(key);
      const wall = depthOf(v, t, x - dx, y - dy);
      if (own && depthOf(v, t, x, y) > wall) own.body.zIndex = Math.max(own.body.zIndex, wall + 0.45);
      if (one.fell !== undefined) continue;
      // One man on each ladder, each at his own time.
      const who = ['roadman', 'roadmanB', 'roadmanC'][(at + aside + 3) % 3];
      const climbs = (v.life.clock / 2600 + chance(at, 5)) % 1;
      const pose = `P${who}_climb_${Math.floor(climbs * 16) % 8}_${side}`;
      if (piece.low || climbs > 0.85 || !hasArt(pose)) continue;
      const { from, to } = points.climb;
      // "to" lies over the wall, which is away from the side on which he comes.
      const off = from.y + (to.y - from.y) * climbs;
      const up = points.climb.up + (to.up - points.climb.up) * climbs;
      place(v, t, `${key} man`, pose, {
        x: x - dx * off,
        y: y - dy * off,
        up: spot.up + up * HEIGHT_UNIT - 13,
        alpha: 1,
      });
      const man = v.life.creatures.get(`${key} man`);
      if (man && own) man.body.zIndex = own.body.zIndex + 0.01;
    }
  }
}

// ---------- what flies from them ----------
/** Milliseconds for each tile, pixels that it rises for each tile, and its size. */
const SHOTS: Record<string, { tile: number; rises: number; size: number }> = {
  ballista: { tile: 34, rises: 1.5, size: 20 },
  onager: { tile: 78, rises: 11, size: 5 },
};
/** Milliseconds in which the dust of a stone goes down again. */
const DUST = 620;
export function drawShots(v: View, t: Town) {
  const f = fightOf(t);
  if (!f || isFlat(v)) return;
  const pen = v.walls.arrows;
  f.bands.forEach((band, i) => {
    const shot = SHOTS[band.unit];
    const one = v.war.engines.get(i);
    const round = one && shot && isThere(band) ? roundOf(v, band, one) : undefined;
    if (!one || !round) return;
    const since = round.at - BEGINS[band.unit][1] * round.all;
    if (since < 0) return;
    const [dx, dy] = AHEAD[band.look];
    const leaves = points[`${band.unit}_set` as 'ballista_set' | 'onager_set'].shot;
    const from = { x: one.x - dx * leaves.y, y: one.y - dy * leaves.y };
    const floor = surfaceAt(t, one.x, one.y) + (isOnTower(f, band) ? TOWER_FLOOR : 0);
    const to = targetOf(v, f, band, round.nth);
    if (!to) return;
    const [x0, y0] = project(v, t, from.x, from.y, floor + leaves.up * HEIGHT_UNIT);
    const [x1, y1] = project(v, t, to.x, to.y, surfaceAt(t, to.x, to.y) + to.up);
    const tiles = Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2);
    const flies = 90 + shot.tile * tiles;
    const part = since / flies;
    const high = shot.rises * tiles;
    const point = (q: number): Point => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - 4 * high * q * (1 - q)];
    if (part < 1 && band.unit === 'ballista') {
      const way = Math.max(1, Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2));
      pen
        .moveTo(...point(Math.max(0, part - shot.size / way)))
        .lineTo(...point(part))
        .stroke({ width: 2.4, color: COLOURS.ink });
    } else if (part < 1) pen.circle(...point(part), shot.size).fill(COLOURS.ink);
    else if (band.unit === 'onager' && since - flies < DUST) {
      const old = (since - flies) / DUST;
      for (const [k, [a, b]] of [
        [-5, 0],
        [4, -2],
        [0, -7],
        [7, 3],
        [-8, 4],
      ].entries())
        pen
          .circle(x1 + a * (1 + 1.4 * old), y1 + b * (1 + 1.4 * old) - 5 * old, 3 + (k % 3) + 5 * old)
          .fill({ color: COLOURS.light, alpha: 0.5 * (1 - old) });
    }
  });
}
/** The middle of the piece at which it throws, or one of the men. */
function targetOf(v: View, f: Fight, band: FightBand, nth: number) {
  if (band.hits !== undefined) {
    const spread = (chance(nth, 7) - 0.5) * 0.5;
    return {
      x: f.x + (band.hits % f.wide) + 0.5 + spread,
      y: f.y + Math.floor(band.hits / f.wide) + 0.5 + spread,
      up: 26 + 24 * chance(nth, 9),
    };
  }
  if (band.aim === undefined) return undefined;
  const target = f.bands[band.aim];
  if (UNITS[target.unit].engine) return { x: target.x / FINE, y: target.y / FINE, up: 16 };
  const his = v.war.men.get(`fight ${band.aim} ${Math.floor(chance(nth, 11) * Math.max(1, target.men))}`);
  return his && { x: his.x, y: his.y, up: 16 };
}

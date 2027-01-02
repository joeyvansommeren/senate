// The one mark on the ground of a fight: a line round the band that is chosen, and the same line with an arrow where it will stand and
// which way it will look. It lies under the men, as the ring of "Show me".
import { Graphics } from 'pixi.js';
import { COLOURS, SIGNS } from '../../data/look';
import { FIGHT, FINE } from '../../data/war/rules';
import { UNITS, type Unit } from '../../data/war/units';
import { tileAt } from '../../sim/ground';
import type { Town } from '../../sim/town';
import { fightOf } from '../../sim/war/battle';
import { landOf } from '../../sim/war/field';
import { AHEAD, type Fight, type FightBand, isOnTower, isThere, type Look } from '../../sim/war/fight';
import { signOf } from '../../sim/war/fleet';
import { filesFor, widthAt } from '../../sim/war/land';
import { wallAt } from '../../sim/war/wallLine';
import { type Point, project } from '../camera';
import { surfaceAt } from '../height';
import type { View } from '../view';
import { onWalk, TOWER_FLOOR } from './walls';

/** What the player means now. The panels set it. */
export interface OrderHint {
  /** The number of the band in the fight. */
  chosen?: number;
  /** In sixteenths of a tile. "bad": no way leads there. */
  ghost?: { x: number; y: number; look: Look; isBad: boolean };
  /** The band of theirs under the pointer. */
  target?: number;
}
export const newOrderMarks = () => new Graphics();
/** Pixels from the ground to where this band of ours stands: on the walk of a wall, or on the floor of a tower. */
export const liftOf = (t: Town, f: Fight, b: FightBand) =>
  b.side || !f.walls ? 0 : isOnTower(f, b) ? TOWER_FLOOR : onWalk(t, b.x / FINE, b.y / FINE);

/** Half of the ground that a band covers: to its side for each file, ahead, and behind. */
const [ASIDE, BEFORE, BEHIND] = [0.27, 0.6, 0.75];

export function drawOrders(v: View, t: Town) {
  const pen = v.orderMarks;
  const above = v.wallMarks;
  pen.clear();
  above.clear();
  const f = fightOf(t);
  const { chosen, ghost, target } = v.orders;
  if (!f || v.isPhoto) return;
  const land = landOf(t, f);
  // As thick on the screen from far away.
  const thick = Math.max(1, 1 / v.world.scale.x);
  const on = (x: number, y: number, look: Look, right: number, ahead: number): Point => {
    const [ax, ay] = AHEAD[look];
    const [px, py] = [x / FINE - ay * right + ax * ahead, y / FINE + ax * right + ay * ahead];
    return project(v, t, px, py, surfaceAt(t, px, py));
  };
  /** On a wall they stand in one narrow row along it, whichever way they look. There it is a ring and no patch, for it lies over them. */
  const ring = (b: FightBand, up: number) => {
    const [x, y] = [b.x / FINE, b.y / FINE];
    const isAlongX = onWalk(t, x + 1, y) > 0 || onWalk(t, x - 1, y) > 0;
    const walkAt = (along: number) => (isAlongX ? onWalk(t, x + along, y) : onWalk(t, x, y + along));
    /** As far as the walk goes, and no further than they stand. */
    const half = (way: 1 | -1) => {
      let far = 0.3;
      while (far < FIGHT.files * ASIDE && walkAt(way * (far + 0.3))) far += 0.3;
      return far;
    };
    // The walk is level under them, whatever the ground does.
    const high = surfaceAt(t, x, y) + up;
    const at = (along: number, aside: number) =>
      isAlongX ? project(v, t, x + along, y + aside, high) : project(v, t, x + aside, y + along, high);
    const [from, to] = [-half(-1), half(1)];
    return [at(from, -0.35), at(to, -0.35), at(to, 0.35), at(from, 0.35)].flat();
  };
  const outline = (x: number, y: number, look: Look, unit: Unit) => {
    const { rides, sails } = UNITS[unit];
    // A ship is long and narrow.
    const half = sails ? 0.55 : filesFor(widthAt(land, x, y, look % 2 === 1)) * ASIDE;
    // Four horses are as wide as eight men, and twice as deep.
    const behind = rides ? 2.1 : sails ? 1.3 : BEHIND;
    const before = sails ? 1.3 : BEFORE;
    return [
      on(x, y, look, -half, before),
      on(x, y, look, half, before),
      on(x, y, look, half, -behind),
      on(x, y, look, -half, -behind),
    ].flat();
  };
  /** Light below dark, so that it reads on grass and on snow. */
  const line = (points: number[], colour: number, isClosed = true, on = pen) => {
    on.poly(points, isClosed).stroke({ width: 5 * thick, color: COLOURS.light, join: 'round', cap: 'round' });
    on.poly(points, isClosed).stroke({ width: 2.5 * thick, color: colour, join: 'round', cap: 'round' });
  };
  /** A broad arrow before the first row: that way they look. */
  const arrow = (x: number, y: number, look: Look, colour: number) =>
    line(
      [
        on(x, y, look, -0.75, BEFORE + 0.3),
        on(x, y, look, 0, BEFORE + 1.05),
        on(x, y, look, 0.75, BEFORE + 0.3),
      ].flat(),
      colour,
      false,
    );
  // As long as they can hear an order, a quiet patch of their colour lies under each band of ours.
  if (f.winner === undefined) {
    for (const [i, b] of f.bands.entries()) {
      if (b.side || !isThere(b)) continue;
      const ship = v.war.ships.get(i);
      const { colour, edge } = SIGNS[signOf(t, b) % SIGNS.length];
      const up = liftOf(t, f, b);
      // In a gate half of it would lie outside, under the others.
      if (!up && wallAt(t, tileAt(t, Math.floor(b.x / FINE), Math.floor(b.y / FINE)))) continue;
      if (up) {
        // A tower has room for one engine, and its standard says enough.
        if (!UNITS[b.unit].engine)
          above.poly(ring(b, up)).stroke({ width: 2 * thick, color: colour, alpha: 0.9, join: 'round' });
        continue;
      }
      pen
        .poly(outline(ship ? ship.x * FINE : b.x, ship ? ship.y * FINE : b.y, b.look, b.unit))
        .fill({ color: colour, alpha: 0.34 })
        .stroke({ width: 1.5 * thick, color: edge, alpha: 0.6, join: 'round' });
    }
  }
  const other = target === undefined ? undefined : f.bands[target];
  if (other && isThere(other)) line(outline(other.x, other.y, other.look, other.unit), COLOURS.bad);
  const band = chosen === undefined ? undefined : f.bands[chosen];
  if (!band || !isThere(band)) return;
  const { order } = band;
  const up = liftOf(t, f, band);
  if (up) line(ring(band, up), COLOURS.ink, true, above);
  else line(outline(band.x, band.y, band.look, band.unit), COLOURS.ink);
  // Where it goes: what he means now, or what it was told.
  const goal =
    ghost ??
    (order?.x !== undefined && order.y !== undefined
      ? { x: order.x, y: order.y, look: order.look ?? band.look, isBad: false }
      : undefined);
  if (!goal) return arrow(band.x, band.y, band.look, COLOURS.ink);
  const colour = goal.isBad ? COLOURS.bad : COLOURS.ink;
  if (goal.isBad) {
    // A cross as well: the colour never stands alone.
    line(
      [on(goal.x, goal.y, goal.look, -0.5, -0.5), on(goal.x, goal.y, goal.look, 0.5, 0.5)].flat(),
      colour,
      false,
    );
    line(
      [on(goal.x, goal.y, goal.look, 0.5, -0.5), on(goal.x, goal.y, goal.look, -0.5, 0.5)].flat(),
      colour,
      false,
    );
    return;
  }
  line(outline(goal.x, goal.y, goal.look, band.unit), colour);
  arrow(goal.x, goal.y, goal.look, colour);
}

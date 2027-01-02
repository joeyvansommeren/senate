// A standard for each band, high above its men, so that one sees from far away whose crowd this is. Ours is a square cloth on a crossbar in
// the colour of the band, with its sign. Theirs is a long pennon of bare linen that ends in two points: another shape, and not only another
// colour. Under our men lies a quiet patch of their colour as long as they can hear an order.
import { Container, Graphics } from 'pixi.js';
import { SIGNS } from '../../data/look';
import { FINE } from '../../data/war/rules';
import { UNITS } from '../../data/war/units';
import type { Town } from '../../sim/town';
import { fightOf } from '../../sim/war/battle';
import { AHEAD, type FightBand, isThere } from '../../sim/war/fight';
import { signOf } from '../../sim/war/fleet';
import { headingTo, project } from '../camera';
import { surfaceAt } from '../height';
import { isFlat } from '../plans';
import type { View } from '../view';
import { largeMark } from './marks';
import { liftOf } from './orderMarks';

/** The fourth man of the first row carries it. */
const CARRIES_IT = 3;
/** Pixels from the ground to the top of the pole, above the head of a man on foot and of a rider. */
const HIGH = { foot: 72, rider: 84 };
/** Pixels above the ground at which the drawn pole ends. The bearer has a pole of his own, and it goes on from there. */
const ENDS = { bearer: 50, other: 30 };
/** His pole stands beside him: so many pixels aside, by the side from which one sees him. */
const BESIDE_HIM = [-8, 2, 8, -2];
const POLE = { light: 0xa57a4a, dark: 0x4a3020 };
const LINEN = { cloth: 0xe4d8bd, shade: 0xb9a988, edge: 0x4a3a2a };
/** Dots of the cloth, its own edge included. */
const CLOTH = { wide: 22, high: 22 };

export const newStandards = () => new Container();
const dot = (pen: Graphics, x: number, y: number, w: number, h: number, colour: string | number) =>
  pen.rect(x, y, w, h).fill(colour);

function drawOurs(pen: Graphics, sign: number, high: number, ends: number) {
  const { colour, edge, mark } = SIGNS[sign % SIGNS.length];
  const [left, top] = [-CLOTH.wide / 2, -high + 4];
  dot(pen, -1, -high, 2, high - ends, POLE.dark);
  dot(pen, -1, -high, 1, high - ends, POLE.light);
  // The point, and the bar on which it hangs.
  dot(pen, -2, -high - 2, 4, 2, 0xd0a848);
  dot(pen, left - 2, top - 2, CLOTH.wide + 4, 2, POLE.dark);
  dot(pen, left, top, CLOTH.wide, CLOTH.high, edge);
  dot(pen, left + 1, top, CLOTH.wide - 2, CLOTH.high - 1, colour);
  // A fringe, so that it reads as cloth.
  for (let x = left + 1; x < -left - 1; x += 2) dot(pen, x, top + CLOTH.high, 1, 2, edge);
  // The sign of six dots, three times as large, or one that was drawn for a cloth.
  const { rows, fine } = largeMark(sign);
  const size = 3 / fine;
  rows.forEach((row, j) => {
    [...row].forEach((one, i) => {
      if (one === '#') dot(pen, left + 2 + size * i, top + 2 + size * j, size, size, mark);
    });
  });
}
function drawTheirs(pen: Graphics, high: number) {
  dot(pen, -1, -high, 2, high - ENDS.other, POLE.dark);
  dot(pen, -2, -high - 1, 3, 2, LINEN.edge);
  // Each row of the pennon is shorter towards the middle of its end: two points.
  const rows = 13;
  for (let j = 0; j < rows; j++) {
    const long = 18 + 2 * Math.abs(j - (rows - 1) / 2);
    const y = -high + 2 + j;
    dot(pen, 1, y, long + 1, 1, LINEN.edge);
    if (j && j < rows - 1) dot(pen, 1, y, long - 1, 1, j > 6 ? LINEN.shade : LINEN.cloth);
  }
}
/** Each standard is drawn once for a fight, and again when somebody without a pole of his own takes it up. */
const nameOf = (b: FightBand, at: number, sign: number, isHigh: boolean, isBearer: boolean) =>
  `${at} ${b.side ? 'theirs' : sign} ${isHigh} ${isBearer}`;

export function drawStandards(v: View, t: Town) {
  const layer = v.standards;
  const f = fightOf(t);
  if (!f) {
    if (layer.children.length) for (const one of layer.removeChildren()) one.destroy();
    return;
  }
  // At least as large on the screen as on the map at its own size.
  const size = Math.max(1, 1 / v.world.scale.x);
  const seen = new Set<string>();
  for (const [i, b] of f.bands.entries()) {
    if (!isThere(b)) continue;
    const ship = v.war.ships.get(i);
    // On the flat map there are no men, and it stands in the middle of its band.
    const man = isFlat(v) ? undefined : v.war.men.get(`fight ${i} ${Math.min(CARRIES_IT, b.men - 1)}`);
    const [mx, my] = man ? [man.x, man.y] : ship ? [ship.x, ship.y] : [b.x / FINE, b.y / FINE];
    const sign = signOf(t, b);
    const { rides: isHigh = false, engine } = UNITS[b.unit];
    const isBearer = !b.side && !!man && !isHigh && !engine && b.men > CARRIES_IT;
    const label = nameOf(b, i, sign, isHigh, isBearer);
    seen.add(label);
    let pen = layer.children.find((one) => one.label === label) as Graphics | undefined;
    if (!pen) {
      pen = new Graphics({ label });
      const high = isHigh ? HIGH.rider : HIGH.foot;
      if (b.side) drawTheirs(pen, high);
      else drawOurs(pen, sign, high, isBearer ? ENDS.bearer : ENDS.other);
      layer.addChild(pen);
    }
    const [x, y] = project(v, t, mx, my, man?.up ?? surfaceAt(t, mx, my) + liftOf(t, f, b));
    const aside = isBearer ? BESIDE_HIM[headingTo(v, ...AHEAD[man.look])] : 0;
    pen.position.set(Math.round(x) + aside, Math.round(y));
    pen.scale.set(size);
    pen.zIndex = y;
  }
  for (const one of [...layer.children])
    if (!seen.has(one.label)) {
      layer.removeChild(one);
      one.destroy();
    }
}

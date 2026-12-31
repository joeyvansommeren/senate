// The red plate of Arretium. The lamp in the middle is the main goal; the small lamps on the rim are the small goals.
import { END } from '../data/text';
import type { Plate } from './saves';

const CLAY = 'var(--roof-red)';
const DARK = 'var(--fired)';
const RELIEF = 'var(--bronze)';
const UNLIT = '#63200f';
const FLAME = '#f6dfa6';

/** An oil lamp, the mark of the family, around the middle of its own small grid. */
function lamp(x: number, y: number, size: number, isLit: boolean) {
  const body = 'M-13 -1C-13 -5 -9 -6 -4 -6H3L11 -9C14 -9 15 -6 14 -4C11 3 6 7 -1 7H-4C-9 7 -13 4 -13 -1Z';
  const handle = 'M-12 -2C-19 -7 -21 3 -11 4';
  const flame = 'M13 -11C9 -15 13 -18 13 -23C17 -18 18 -14 13 -11Z';
  const foot = 'M-7 10H2';
  const colour = isLit ? RELIEF : UNLIT;
  const line = `fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round"`;
  return `<g transform="translate(${x} ${y}) scale(${size})"><path d="${handle}" ${line}/><path d="${foot}" ${line}/><path d="${body}" fill="${isLit ? colour : 'none'}" stroke="${colour}" stroke-width="${isLit ? 2 : 1.5}"/><circle cx="-3" cy="-1.500" r="2.200" fill="${isLit ? CLAY : colour}"/>${isLit ? `<path class="flame" d="${flame}" fill="${FLAME}"/>` : ''}</g>`;
}

const ring = (radius: number, colour: string, width: number, extra = '') =>
  `<circle cx="120" cy="120" r="${radius}" fill="none" stroke="${colour}" stroke-width="${width}"${extra}/>`;

export function plateSvg([main, ...small]: Plate, size: number) {
  const lit = [main, ...small].filter(Boolean).length;
  // The small lamps stand low on the rim, left and right of the middle.
  const spread = 0.5;
  const lamps = small.map((isLit, i) => {
    const angle = (i - (small.length - 1) / 2) * spread * 2;
    return lamp(120 + Math.sin(angle) * 81, 124 + Math.cos(angle) * 81, 1.05, isLit);
  });
  return [
    `<svg class="plate${lit ? '' : ' empty'}" viewBox="0 0 240 240" width="${size}" height="${size}" role="img" aria-label="${END.plate(lit, small.length + 1)}">`,
    `<circle cx="120" cy="120" r="116" fill="${CLAY}"/>`,
    ring(115, DARK, 2),
    ring(108, RELIEF, 3, ' stroke-dasharray="2 4.500" opacity=".7"'),
    ring(102, DARK, 1.5),
    ring(57, DARK, 4),
    ring(53.5, RELIEF, 1.2, ' opacity=".8"'),
    lamp(118, 127, 1.9, main),
    ...lamps,
    '</svg>',
  ].join('');
}

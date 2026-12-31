// The stone of a rank for the card, drawn flat like the plate of the episodes. On the map stands a small one: see
// "rankstone" in src/view/standin.ts.
import { RANK_TONES } from '../data/look';
import { RANK_CARDS } from '../data/text';

const WIDTH = 240;
const HEIGHT = 132;
type Tones = Record<keyof (typeof RANK_TONES)['stone'], string>;

const box = (x: number, y: number, width: number, height: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
/** A cut block: light on its upper edge, shade below. */
const block = (x: number, y: number, width: number, height: number, { front, light, shade }: Tones) =>
  box(x, y, width, height, front) + box(x, y, width, 3, light) + box(x, y + height - 3, width, 3, shade);

/** A stone from the field, a cut one, one with a foot and a cornice, and marble with a wreath. */
const SHAPES: ((tones: Tones) => string)[] = [
  ({ front, light, shade }) =>
    [
      `<path d="M34 122L30 66C32 48 44 36 62 33L112 27C146 24 176 29 192 38C206 47 211 62 210 82L206 122Z" fill="${front}"/>`,
      `<path d="M30 66C32 48 44 36 62 33L112 27C146 24 176 29 192 38" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`,
      `<path d="M210 82L206 122H182C196 112 204 98 210 82Z" fill="${shade}"/>`,
      `<path d="M52 104l9 4M170 50l10-3M150 108l13 2" stroke="${shade}" stroke-width="2.500" stroke-linecap="round"/>`,
    ].join(''),
  (tones) => block(30, 30, 180, 92, tones),
  (tones) => block(30, 32, 180, 78, tones) + block(20, 20, 200, 14, tones) + block(20, 108, 200, 14, tones),
  (tones) =>
    `<path d="M20 26L120 4L220 26Z" fill="${tones.front}"/><path d="M20 26L120 4L220 26" fill="none" stroke="${tones.light}" stroke-width="3"/>` +
    block(30, 36, 180, 74, tones) +
    block(16, 24, 208, 13, tones) +
    block(16, 108, 208, 14, tones) +
    wreath(),
];

/** Leaves in a bow under the cornice, with a flower here and there. */
function wreath() {
  const [leaf, light] = ['#5b7a3d', '#7f9c52'];
  return Array.from({ length: 25 }, (_, i) => {
    const part = i / 24;
    const x = 36 + part * 168;
    const y = 40 + Math.sin(part * Math.PI) * 13;
    const turn = (0.5 - part) * 60 + (i % 2 ? 40 : -40);
    const flower = i % 6 === 3 ? `<circle cx="${x}" cy="${y}" r="3.200" fill="#c9584c"/>` : '';
    return `<ellipse cx="${x}" cy="${y}" rx="7" ry="3" transform="rotate(${turn} ${x} ${y})" fill="${i % 3 ? leaf : light}"/>${flower}`;
  }).join('');
}

export function rankStoneSvg(rank: number) {
  const tones = rank === SHAPES.length ? RANK_TONES.marble : RANK_TONES.stone;
  // A stone cutter has only one letter for V and U.
  const word = Object.values(RANK_CARDS)[rank - 1].roman.toUpperCase().replaceAll('U', 'V');
  const size = word.length > 6 ? 22 : 36;
  const y = [90, 88, 83, 90][rank - 1];
  const letters = (dy: number, fill: string) =>
    `<text x="120" y="${y + dy}" text-anchor="middle" font-size="${size}" font-weight="700" letter-spacing="1.500" fill="${fill}">${word}</text>`;
  return [
    `<svg class="stone" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="224" aria-hidden="true">`,
    SHAPES[rank - 1](tones),
    letters(1.2, tones.light),
    letters(0, RANK_TONES.letters),
    '</svg>',
  ].join('');
}

import palette from '../../art/out/palette.json';
import { tileHash } from '../data/hash';

export function tile(
  name: string,
  width: number,
  height: number,
  draw: (pen: CanvasRenderingContext2D) => void,
) {
  const panel = Object.assign(document.createElement('canvas'), { width, height });
  draw(panel.getContext('2d')!);
  document.documentElement.style.setProperty(`--${name}`, `url("${panel.toDataURL()}")`);
}
export const colour = (index: number) => `rgb(${palette[index].slice(0, 3).join(' ')})`;

export function materials() {
  // Thin fibres cross the sheet. Longer strokes follow the grain of the wood.
  for (const paper of [true, false]) {
    tile(paper ? 'fibres' : 'grain', 128, 64, (pen) => {
      for (let i = 0; i < (paper ? 510 : 260); i++) {
        const seed = tileHash(i, 17);
        const x = seed % 128;
        const y = (seed >> 8) & 63;
        const length = 1 + ((seed >> 14) & (paper ? 7 : 31));
        const across = paper && i % 3 === 0;
        pen.fillStyle = colour(paper ? (i % 2 ? 11 : 16) : i % 3 ? 45 : 50);
        pen.globalAlpha = paper ? (i % 2 ? 0.045 : 0.16) : 0.12;
        pen.fillRect(x, y, across ? 1 : length, across ? length : 1);
      }
    });
  }
  tile('rim', 46, 46, (pen) => {
    // The light comes from the same upper left as on the roofs. The inside lip faces the other way.
    const light = [45, 50, 48, 47, 48, 46, 45];
    const shade = [45, 46, 46, 47, 47, 49, 51];
    for (let d = 0; d < light.length; d++) {
      const end = 45 - d;
      for (let p = d; p <= end; p++) {
        const fleck = tileHash(p, d) % 8 === 0 && d > 1 && d < 5 ? 1 : 0;
        pen.fillStyle = colour(light[d] + fleck);
        pen.fillRect(p, d, 1, 1);
        pen.fillRect(d, p, 1, 1);
        pen.fillStyle = colour(shade[d] + fleck);
        pen.fillRect(p, end, 1, 1);
        pen.fillRect(end, p, 1, 1);
      }
    }
  });
}

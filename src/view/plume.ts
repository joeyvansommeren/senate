// A single sheet shared by the town. Both colours use the same moving air.
// The kiln has a dark throat. Water vapour catches the sun much sooner.
import { ImageSource, Rectangle, type Sprite, Texture } from 'pixi.js';

export const FRAMES = 62;
export const WIDTH = 80;
export const HEIGHT = 64;
export const FLUE_X = 17;
export const FLUE_Y = HEIGHT - 1;
const COLUMNS = 8;
const ROWS = Math.ceil(FRAMES / COLUMNS);
const TAU = Math.PI * 2;

/** Paint one turn of the wind. Keeping the wave periodic makes the last frame meet the first. */
export function plumePixels(phase: number) {
  const smoke = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const steam = new Uint8ClampedArray(smoke.length);
  for (let y = 0; y < HEIGHT; y++) {
    const t = (FLUE_Y - y) / FLUE_Y;
    const wave = TAU * (1.6 * t - phase);
    const centre = FLUE_X + 34 * t ** 1.87 + t * (2.5 * Math.sin(wave) + 1.8 * Math.sin(2 * wave + 0.8));
    const width = 2.45 + 8.6 * t + t * (1.5 * Math.sin(2 * wave + 1.4) + 0.86 * Math.cos(3 * wave));
    const fade = (1 - t ** 1.4) ** 1.43 * Math.min(1, (t + 0.024) * 32);
    for (let x = 0; x < WIDTH; x++) {
      const offset = (x - centre) / width;
      if (Math.abs(offset) > 3) continue;
      const i = (y * WIDTH + x) * 4;
      const curl = 0.11 * Math.sin(offset * 2.4 + wave + TAU * 0.4 * t);
      const density =
        Math.exp(-0.69 * offset ** 2) * (0.87 + curl + 0.09 * Math.cos(2 * wave + 0.5 * offset));
      const light = Math.min(1, 0.11 + 0.68 * t + 0.12 * Math.abs(offset) + curl);
      smoke[i] = 22 + light * 142;
      smoke[i + 1] = 18 + light * 131;
      smoke[i + 2] = 35 + light * 135;
      const sun = Math.min(1, light * 1.65);
      steam[i] = 72 + sun * 174;
      steam[i + 1] = 68 + sun * 168;
      steam[i + 2] = 76 + sun * 141;
      smoke[i + 3] = steam[i + 3] = 255 * density * fade;
    }
  }
  return [smoke, steam] as const;
}

function sheet() {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: WIDTH * COLUMNS,
    height: HEIGHT * ROWS * 2,
  });
  const pen = canvas.getContext('2d')!;
  const source = new ImageSource({ resource: canvas, scaleMode: 'nearest' });
  return Array.from({ length: FRAMES }, (_, i) =>
    plumePixels(i / FRAMES).map((pixels, kind) => {
      const x = (i % COLUMNS) * WIDTH;
      const y = (Math.floor(i / COLUMNS) + ROWS * kind) * HEIGHT;
      pen.putImageData(new ImageData(pixels, WIDTH, HEIGHT), x, y);
      return new Texture({ source, frame: new Rectangle(x, y, WIDTH, HEIGHT) });
    }),
  );
}

let frames: Texture[][] | undefined;
export function plumeAt(phase: number, steam: boolean) {
  frames ??= sheet();
  return frames[Math.floor((phase % 1) * FRAMES)][steam ? 1 : 0];
}

/** Keep the mouth fixed when a vent, chimney or hearth changes scale. */
export function setPlume(sprite: Sprite, phase: number, scale: number, steam: boolean) {
  sprite.texture = plumeAt(phase, steam);
  sprite.pivot.set(FLUE_X, FLUE_Y);
  sprite.scale.set(scale);
}

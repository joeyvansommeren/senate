// What falls from the sky: some flakes, or thin rain in the wind under a darker light. It lies over the map and under the
// panels. Nothing flashes, nothing is quick, and who wants no movement sees only the light change.
import { Graphics } from 'pixi.js';
import { windNow } from '../sim/storm';
import type { Town } from '../sim/town';
import { snowFalls } from '../sim/weather';
import { landOf } from './lands';
import { chance } from './life';
import { reducedMotion } from './motion';
import { placeInYear } from './season';
import type { View } from './view';

export const newSky = () => new Graphics();
/** Flakes and rain move in steps of so many milliseconds: it looks the same, and drawing them takes time. */
const STEP = 30;
/** What the sky shows now. */
const shown = new WeakMap<Graphics, string>();

const CLOUD = { colour: 0x2f3a46, alpha: 0.2 };
const MIST = 0xc3cdca;
const RAIN = { colour: 0xdfe4e2, alpha: 0.55, drops: 240, time: 1500, long: 17, slant: 0.55 };
const FLAKES = { colour: 0xf6f4ec, alpha: 0.9, count: 120, time: 15000, sway: 26 };
/** A part of the screen beyond each edge, so that slanted rain also begins there. */
const BEYOND = 0.35;

export function drawSky(v: View, t: Town) {
  const { sky } = v;
  const [wind, snow] = v.isPhoto ? [0, 0] : [windNow(t), snowFalls(t)];
  // Far from Italy the air itself is pale.
  const mist = (!v.isPhoto && landOf(t.map)?.mistAt(placeInYear(t))) || 0;
  sky.visible = wind > 0 || snow > 0 || mist > 0;
  if (!sky.visible) return;
  const { width, height } = v.app.screen;
  const isStill = !wind && !snow;
  const now = [
    width,
    height,
    wind,
    snow,
    mist,
    isStill || Math.floor(v.life.clock / STEP),
    reducedMotion(),
  ].join();
  if (shown.get(sky) === now) return;
  shown.set(sky, now);
  sky.clear();
  if (mist) sky.rect(0, 0, width, height).fill({ color: MIST, alpha: mist });
  if (wind) sky.rect(0, 0, width, height).fill({ color: CLOUD.colour, alpha: CLOUD.alpha * wind });
  if (reducedMotion()) return;
  const { clock } = v.life;
  const many = (width * height) / (1440 * 900);
  if (wind) {
    for (let i = 0; i < RAIN.drops * many; i++) {
      const at = clock / RAIN.time + chance(11, i);
      const p = at % 1;
      // Each time that it falls it has another place.
      const x = chance(12, i + 977 * Math.floor(at)) * (1 + BEYOND) * width - p * height * RAIN.slant;
      const y = p * (height + RAIN.long);
      sky
        .moveTo(Math.round(x), Math.round(y))
        .lineTo(Math.round(x + RAIN.long * RAIN.slant), Math.round(y - RAIN.long));
    }
    sky.stroke({ width: 1, color: RAIN.colour, alpha: RAIN.alpha * wind });
  }
  if (snow) {
    for (let i = 0; i < FLAKES.count * many; i++) {
      const at = (clock / FLAKES.time) * (0.75 + 0.5 * chance(21, i)) + chance(22, i);
      const p = at % 1;
      const x = chance(23, i + 977 * Math.floor(at)) * width + Math.sin(p * 9 + i) * FLAKES.sway;
      const wide = chance(24, i) > 0.7 ? 3 : 2;
      sky.rect(Math.round(x), Math.round(p * (height + 8) - 4), wide, wide);
    }
    sky.fill({ color: FLAKES.colour, alpha: FLAKES.alpha * snow });
  }
}

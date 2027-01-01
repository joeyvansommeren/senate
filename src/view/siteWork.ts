// The first works of a large building, as its picture shows them: a frame, a crane, a tent, and a fire under the pot of the
// builders. Here is who works there, and where the smoke rises. The picture decides, so its name is the key. Places are tiles
// from the middle of the plot, with the front at -y, and they belong to art/gods.py, art/halls.py and art/water.py.

import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { isBeingBuilt } from '../sim/works';
import type { Post } from './day';
import type { Worker } from './posts';

interface SiteWork {
  people: Worker[];
  /** The fire under the pot, and its top in units of the models. */
  fire?: { x: number; y: number; up: number };
}
const [FRONT, LEFT, BACK, RIGHT] = [0, 1, 2, 3];
/** To and fro with two boards on his shoulder. */
const walks = (at: Post, to: Post, looks: number): Worker => ({
  who: 'builderB',
  at,
  to,
  looks,
  looksThere: looks,
});
const hauls = (at: Post, looks: number): Worker => ({ who: 'builder', does: 'haul', at, looks });
const FIRE = 0.3;
/** Its smoke is thin: only who looks for it sees it. */
export const POT_SMOKE = { puffs: 6, scale: 0.54, thick: 0.6 };
/** The floor of a port lies so high. */
const PORT_UP = 0.17;

function templeWork(size: number): SiteWork {
  const half = size / 2;
  const mason: Worker = { who: 'mason', does: 'hammer', at: [0.2 - half, 0.05 - half], looks: RIGHT };
  // There is room for one.
  if (size === 2) return { people: [walks([-0.3, -0.92], [0.4, -0.92], BACK)] };
  if (size === 3) return { people: [mason, walks([half - 0.5, -0.5], [half - 0.5, 0.4], LEFT)] };
  return {
    people: [
      mason,
      hauls([0.5 - half, -0.6], LEFT),
      walks([half - 0.58, -half / 2], [half - 0.58, half / 4], LEFT),
    ],
    fire: { x: 1.14 - half, y: half - 0.22, up: FIRE },
  };
}
/** In the court of the market hall and of the large baths. halls.ts draws them, because walls stand before them. */
export const HALL_WORK = {
  people: [hauls([0.95, 0.14], FRONT), walks([0.2, -0.3], [0.1, 0.4], LEFT)],
  fire: { x: 0.25, y: 1, up: FIRE },
};
const SITE_WORK: Record<string, SiteWork> = {
  ...Object.fromEntries([2, 3, 4, 5].map((size) => [`godsite${size}_1`, templeWork(size)])),
  gateinn_1: {
    people: [
      // He stands there with his ladder.
      { who: 'builder', at: [0.98, -0.4], looks: LEFT },
      walks([-0.1, -1.6], [-0.1, 0.3], LEFT),
    ],
    fire: { x: -0.95, y: -1.72, up: FIRE },
  },
  port_1: {
    people: [hauls([1.36, -1.2], LEFT), hauls([0.62, -1.16], LEFT), walks([0.32, 1.7], [0.3, 0.95], FRONT)],
    fire: { x: -0.52, y: 1.55, up: FIRE + PORT_UP },
  },
};

/** What goes on in the picture of this name now. Undefined when it is no such picture, or while nobody works on it. */
export function siteWorkOf(t: Town, b: Bld, name: string): SiteWork | undefined {
  // Each building asks this in each picture, and nearly all of them are ready.
  if (!b.site && !b.work?.running) return undefined;
  const work = SITE_WORK[name.split('_', 2).join('_')];
  return work && isBeingBuilt(t, b) ? work : undefined;
}

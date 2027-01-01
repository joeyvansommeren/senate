// The feast at the open temple: garlands along the two sides that you see, petals on the street, and people who stand
// there together. It lasts as long as one guest of the rules is on his way, so nothing has to be remembered.
import type { Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { RESIDENTS } from '../data/cast';
import { isGod, isTemple } from '../data/gods';
import { tileHash } from '../data/hash';
import { MOTION } from '../data/look';
import { TERRAIN } from '../data/terrain';
import { crossingAt } from '../sim/crossingLine';
import { doorsOf, inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { isBelowLine } from './aqueductPlan';
import { sprite } from './art';
import { depthOf, floorOf, headingTo, middleOf, type Point, project, SIDES } from './camera';
import { isAtFeast, isGuest, templeOfGuest } from './guests';
import { surfaceAt } from './height';
import { reducedMotion } from './motion';
import { type Figure, forgetFigure, newFigure, setPose } from './people';
import { isFlat } from './plans';
import type { View } from './view';

export interface FeastPicture {
  /** As long as this text is the same, nothing is made again. */
  key: string;
  sprites: Sprite[];
  alpha: number;
  /** Ids of the temples with guests, also while the garlands fade. */
  temples: number[];
  /** More people than the rules send. They come when the first real guest has arrived. */
  crowd: Bystander[];
  crowdAlpha: number;
}
interface Bystander {
  figure: Figure;
  /** Which way he looks: to the temple, and now and then to his neighbour. */
  headings: [temple: number, neighbour: number];
}
export const newFeastPicture = (): FeastPicture => ({
  key: '',
  sprites: [],
  alpha: 0,
  temples: [],
  crowd: [],
  crowdAlpha: 0,
});
/** Milliseconds that somebody looks the same way. */
const LOOKS_FOR = 4200;

export function drawFeast(v: View, t: Town, now: number) {
  const { feast } = v;
  const guests = isFlat(v) ? [] : t.state.walkers.filter(isGuest);
  const still = reducedMotion();
  const passed = still ? 1 : Math.min(100, now - v.lastDraw) / MOTION.garland;
  const fade = (alpha: number, isOn: boolean) => Math.min(1, Math.max(0, alpha + (isOn ? passed : -passed)));
  feast.alpha = fade(feast.alpha, guests.length > 0);
  feast.crowdAlpha = Math.min(feast.alpha, fade(feast.crowdAlpha, guests.some(isAtFeast)));
  // In August two temples may have their guests at the same time.
  const temples = [...new Set(guests.flatMap((w) => templeOfGuest(t, w) ?? []))].filter(({ kind }) =>
    isTemple(kind),
  );
  if (temples.length) feast.temples = temples.map(({ id }) => id);
  const ids = feast.alpha > 0 ? feast.temples.filter((id) => t.bld(id)) : [];
  const key = ids.length ? [t.revision, v.turn, ...ids].join() : '';
  if (key !== feast.key) {
    clear(feast);
    feast.key = key;
    for (const id of ids) decorate(v, t, t.bld(id)!);
  }
  for (const one of feast.sprites) one.alpha = feast.alpha;
  feast.crowd.forEach(({ figure, headings }, i) => {
    figure.box.alpha = feast.crowdAlpha;
    setPose(figure, headings[still || Math.floor(now / LOOKS_FOR + i * 0.37) % 3 ? 0 : 1], 0);
  });
}

function decorate(v: View, t: Town, temple: Bld) {
  const { size } = BUILDINGS[temple.kind];
  const half = size / 2;
  const middle: Point = [temple.x + half, temple.y + half];
  const up = floorOf(t, temple);
  SIDES.forEach(([dx, dy], side) => {
    // Only the two sides that look to the player.
    if (depthOf(v, t, middle[0] + dx, middle[1] + dy) < depthOf(v, t, ...middle)) return;
    /** A point of this side, from -half to half. */
    const at = (along: number): Point => [
      middle[0] + dx * half + dy * along,
      middle[1] + dy * half + dx * along,
    ];
    const isFront = v.fronts.get(temple.id) === side;
    for (let i = 0; i < size; i++) {
      // The way to the stairs stays open.
      if (isFront && i > 0 && i < size - 1) continue;
      const [a, b] = [at(i - half), at(i + 1 - half)];
      addPeople(v, t, a, [dx, dy], i + side * size);
      // The eight have garlands of their own: see godLayers().
      if (isGod(temple.kind)) continue;
      const [left, right] = [project(v, t, ...a, up), project(v, t, ...b, up)].sort((p, q) => p[0] - q[0]);
      const garland = sprite(right[1] < left[1] ? 'garland_up' : 'garland_down', ...left);
      garland.zIndex = Math.min(depthOf(v, t, ...a), depthOf(v, t, ...b)) + 0.4;
      v.feast.sprites.push(v.layers.things.addChild(garland));
    }
  });
  for (const tile of new Set(doorsOf(t, temple)))
    v.feast.sprites.push(v.layers.shades.addChild(sprite(`petals_${tile % 4}`, ...middleOf(v, t, tile))));
}

/** Two people outside the garland that begins here, if the ground is free. "out" points away from the temple. */
function addPeople(v: View, t: Town, [x, y]: Point, [dx, dy]: Point, seed: number) {
  for (const n of [0, 1]) {
    const hash = tileHash(seed, n);
    const along = 0.25 + n * 0.42 + (hash % 10) * 0.02;
    const out = 0.3 + (hash % 7) * 0.06;
    const [px, py] = [x + dy * along + dx * out, y + dx * along + dy * out];
    const [a, b] = [Math.floor(px), Math.floor(py)];
    if (!inside(t, a, b)) continue;
    const tile = tileAt(t, a, b);
    const isFree =
      !t.buildingAt[tile] &&
      !crossingAt(t, tile) &&
      !isBelowLine(t, tile) &&
      (t.state.roads[tile] || t.map.terrain[tile] === TERRAIN.grass);
    if (!isFree) continue;
    // Two of the same person never stand side by side.
    const figure = newFigure(v, RESIDENTS[(v.feast.crowd.length * 5) % RESIDENTS.length]);
    const [left, top] = project(v, t, px, py, surfaceAt(t, px, py));
    figure.box.position.set(Math.round(left), Math.round(top));
    figure.box.zIndex = depthOf(v, t, px, py);
    const neighbour = n ? -1 : 1;
    v.feast.crowd.push({
      figure,
      headings: [headingTo(v, -dx, -dy), headingTo(v, dy * neighbour, dx * neighbour)],
    });
  }
}

function clear(feast: FeastPicture) {
  for (const one of feast.sprites) one.destroy();
  for (const { figure } of feast.crowd) forgetFigure(figure);
  feast.sprites = [];
  feast.crowd = [];
}
export function forgetFeast(v: View) {
  clear(v.feast);
  v.feast = newFeastPicture();
}

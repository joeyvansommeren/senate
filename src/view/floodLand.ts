// The river on the low ground, and the mud that it leaves: one mesh over the ground and the fields, drawn by the program of
// land.ts. Water fills the low places first and runs together. Streets and yards lie a little higher and stay dry.
import { Container } from 'pixi.js';
import { FLOOD } from '../data/weather';
import { MONTH } from '../data/year';
import { lowTiles, riverDepth, riverNow } from '../sim/flood';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { seenOn } from './edge';
import { type LandTile, landLook, landMesh } from './land';
import { isWet } from './moods';
import { pictureSide } from './tiles';
import type { View } from './view';

export const newFloodPicture = () => ({ box: new Container(), key: '' });

/** Months in which the mud dries and goes green. */
const MUD_SHOWS = 4;
/** How much mud lies there, 0 to 1. */
function mudNow(t: Town) {
  if (riverNow(t) !== 'mud') return 0;
  const since = t.state.tick / MONTH - t.state.freePlay!.flood!.last! - FLOOD.goes;
  return Math.max(0, 1 - since / MUD_SHOWS);
}

export function drawFlood(v: View, t: Town) {
  const { flood } = v;
  const [depth, mud] = [riverDepth(t), mudNow(t)];
  const { uniforms } = landLook().uniforms;
  uniforms.uFlood = depth;
  uniforms.uMud = mud;
  const isThere = depth > 0 || mud > 0;
  flood.box.visible = isThere;
  const key = isThere ? `${v.turn} ${t.revision}` : '';
  if (key === flood.key) return;
  flood.key = key;
  for (const old of flood.box.removeChildren()) old.destroy();
  if (!isThere) return;
  const tiles = floodTiles(v, t);
  if (tiles.length) flood.box.addChild(landMesh(v, t, tiles));
}
export function forgetFlood(v: View) {
  for (const old of v.flood.box.removeChildren()) old.destroy();
  v.flood.key = '';
}

/** The land under water, with the sides at which dry ground begins, and the edge of the river, whose bank goes under too. */
function floodTiles(v: View, t: Town): LandTile[] {
  const low = lowTiles(t);
  const isDry = (tile: number) => !!t.state.roads[tile] || !!t.buildingAt[tile];
  const sides = [0, 1, 2, 3].map((k) => pictureSide(v, k));
  const { terrain, height, size } = t.map;
  const bank = new Set<number>();
  for (const tile of low)
    for (const by of [-1, 0, 1])
      for (const next of [tile + by * size - 1, tile + by * size, tile + by * size + 1])
        if (Math.abs((next % size) - (tile % size)) < 2 && isWet(terrain[next]) && !height[next])
          bank.add(next);
  return [...low, ...bank].flatMap((tile): LandTile[] => {
    if (isDry(tile)) return [];
    const [x, y] = xyOf(t, tile);
    const seen = seenOn(t, x, y);
    if (seen < 0.05) return [];
    const goesOn = (dx: number, dy: number) => {
      if (!inside(t, x + dx, y + dy)) return true;
      const next = tileAt(t, x + dx, y + dy);
      return isWet(t.map.terrain[next]) || (low.has(next) && !isDry(next));
    };
    const open = sides.map(([dx, dy]) => goesOn(dx, dy));
    let [closed, corners] = [0, 0];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [sides[k], sides[(k + 1) % 4]];
      if (!open[k]) closed |= 1 << k;
      if (open[k] && open[(k + 1) % 4] && !goesOn(a[0] + b[0], a[1] + b[1])) corners |= 1 << k;
    }
    // Near the edge of the map it fades with the land, into the paper.
    return [{ x, y, surface: 'flood', closed, corners, light: seen }];
  });
}

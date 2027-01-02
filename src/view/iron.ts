// Ore in the land, and what becomes of it: black rock, red earth and red water, the cut, the tunnel, the heap of slag, and those who dig.
// The pictures lie on each other as art/iron.py made them.

import { LOAD } from '../data/goods';
import { tileHash } from '../data/hash';
import { DIGGERS_SHOWN, IRON, ORE_PLACES, ORE_STAGES, type OrePlace, SLAG_STAGES } from '../data/iron';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import { inside, tileAt } from '../sim/ground';
import { oreLeft, orePlaces, workAt } from '../sim/ironworks';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt } from './art';
import { depthOf, groundAt, headingTo, type Point, SIDES } from './camera';
import points from './ironPoints.json';
import { landOf } from './lands';
import { isNear, place as put } from './life';
import { drynessAt } from './moods';
import { grassTint, placeInYear } from './season';
import { stateOf } from './states';
import type { View } from './view';

/** Old slag and grass on it: somebody made iron here long ago. */
const OLD_SLAG: Record<string, Point> = { 'river-mouth': [24, 58] };
const TIMES = { pick: 170, rake: 260, out: 200, work: 170 };
/** Pictures of the man who comes out of the dark, and how long nobody comes after him. */
const OUT = { pictures: 8, rests: 7000 };
const WORK_PICTURES = 12;
const GRASS_STEPS = 4;

/** Which picture of the place: 0 nobody has touched it. */
export function oreStage(t: Town, place: OrePlace): number {
  if (place.kind === 'beach') return 0;
  const { taken = 0 } = workAt(t, place) ?? {};
  return ORE_STAGES[place.kind].filter((from) => taken >= from).length;
}

export function drawIron(v: View, t: Town) {
  const places = orePlaces(t);
  if (!places.length) return;
  for (const place of places) {
    const [x, y] = [place.x + place.size / 2, place.y + place.size / 2];
    if (!isNear(v, t, x, y, place.size + 6)) continue;
    if (place.kind === 'beach') drawBeach(v, t, place);
    else drawRock(v, t, place, x, y);
  }
  for (const b of t.listOf('ironworks', ['ironworks'])) drawYard(v, t, b);
  const old = OLD_SLAG[t.map.key];
  if (!old || !isFree(t, old[0], old[1])) return;
  layer(v, t, 'old slag', 'oldslag_1_0', old[0] + 0.5, old[1] + 0.5, 0);
  tinted(v, t, 'old slag grass', 'oldslagsod_1_0', old[0] + 0.5, old[1] + 0.5, 0);
}
const isFree = (t: Town, x: number, y: number) =>
  inside(t, x, y) && !t.buildingAt[tileAt(t, x, y)] && !t.state.roads[tileAt(t, x, y)];

/** "ahead": what lies flat is under everything, and a layer is just before the picture that it belongs to. */
function layer(
  v: View,
  t: Town,
  key: string,
  name: string,
  x: number,
  y: number,
  side: number,
  ahead = 0,
  turns = true,
) {
  const pose = `${name}_${turns ? (side + v.turn) % 4 : 0}`;
  put(v, t, `ore ${key}`, pose, {
    x,
    y,
    up: groundAt(t, Math.floor(x), Math.floor(y)),
    depth: depthOf(v, t, x, y) + ahead,
    // What stands up throws a shade. Red earth, grass and people have none, or have it in the picture.
    ...(hasArt(`${pose}_s`) && { shade: `${pose}_s` }),
  });
}
/** Grey grass that takes the colour of the land at this time of the year. */
function tinted(v: View, t: Town, key: string, name: string, x: number, y: number, side: number) {
  layer(v, t, key, name, x, y, side, 0.01);
  const one = v.life.creatures.get(`ore ${key}`);
  const at = Math.floor(placeInYear(t) * GRASS_STEPS) / GRASS_STEPS;
  if (one) one.body.tint = grassTint(at, drynessAt(t, Math.floor(x), Math.floor(y)), landOf(t.map)?.colours);
}

/** Loose ribs of rock before anybody digs, counted from the middle of the place. */
const RIBS: [name: string, x: number, y: number][] = [
  ['ironrock_2_0', -0.3, 0.3],
  ['ironrock_1_1', 1, -0.7],
  ['ironrock_1_2', -1, -1],
];
const EARTH: Point[] = [
  [-1.1, -0.2],
  [0.9, 0.8],
  [0.2, -1.3],
];
function drawRock(v: View, t: Town, place: OrePlace, x: number, y: number) {
  const work = workAt(t, place);
  const stage = oreStage(t, place);
  EARTH.forEach(([dx, dy], i) => {
    layer(v, t, `${place.id} earth ${i}`, `ironearth_1_${i}`, x + dx, y + dy, 0, -0.9, false);
  });
  for (const [i, [sx, sy]] of (place.seep ?? []).entries())
    layer(
      v,
      t,
      `${place.id} seep ${i}`,
      `ironseep_1_${i === place.seep!.length - 1 ? 2 : 0}`,
      sx + 0.5,
      sy + 0.5,
      place.side,
      -0.9,
    );
  if (!stage) {
    for (const [i, [name, dx, dy]] of RIBS.entries())
      layer(v, t, `${place.id} rib ${i}`, name, x + dx, y + dy, i);
    return;
  }
  if (place.kind === 'hill') {
    layer(v, t, `${place.id} cut`, `ironcut_${stage}_0`, x, y, place.side);
    tinted(v, t, `${place.id} sod`, `ironcutsod_${stage}_0`, x, y, place.side);
  } else {
    layer(v, t, `${place.id} adit`, `ironadit_${work?.closed === undefined ? stage : 4}_0`, x, y, place.side);
    if (work?.drained) layer(v, t, `${place.id} drain`, 'irondrain_1_0', x, y, place.side, 0.01);
  }
  const worker = t.listOf('ironworks', ['ironworks']).find((b) => b.ore === place.id);
  if (worker && stateOf(t, worker) === 'works') drawDiggers(v, t, place, x, y, stage);
}
/** A point of a model, with its front at -y, on the map. */
const fromModel = (side: number, [mx, my]: Point): Point => {
  const [ox, oy] = SIDES[side];
  // The front looks to SIDES[side], and the right hand of the model is a quarter turn from it.
  return [-my * ox - mx * oy, -my * oy + mx * ox];
};

function drawDiggers(v: View, t: Town, place: OrePlace, x: number, y: number, stage: number) {
  const { clock } = v.life;
  if (place.kind === 'tunnel') {
    if (stage < 2) return;
    const step = Math.floor((clock % (OUT.pictures * TIMES.out + OUT.rests)) / TIMES.out);
    if (step < OUT.pictures)
      layer(v, t, `${place.id} out`, `ironadit_out_${step + 1}_0`, x, y, place.side, 0.02);
    return;
  }
  const picks = points.ironcut.picks[String(stage) as '1'];
  for (const [i, spot] of picks.slice(0, DIGGERS_SHOWN).entries()) {
    const [dx, dy] = fromModel(place.side, [spot.x, spot.y]);
    const [ox, oy] = SIDES[place.side];
    const pose = Math.floor(clock / TIMES.pick + i * 2) % 6;
    put(v, t, `ore ${place.id} pick ${i}`, `Pironpick_${pose}_${headingTo(v, -ox, -oy)}`, {
      x: x + dx,
      y: y + dy,
      up: groundAt(t, place.x, place.y),
      depth: depthOf(v, t, x, y) + 0.03 + i / 1000,
    });
  }
}

/** Black sand in patches, as many as there are loads. In the months of the storms people rake it together. */
function drawBeach(v: View, t: Town, place: OrePlace) {
  const lies = Math.ceil(oreLeft(t, place) / (LOAD / 2));
  const spots = Array.from({ length: place.size * place.size }, (_, i) => i)
    .sort((a, b) => tileHash(a, 5) - tileHash(b, 5))
    .map((i): Point => [place.x + (i % place.size), place.y + Math.floor(i / place.size)])
    // Only on the sand itself.
    .filter(([x, y]) => isFree(t, x, y) && t.map.terrain[tileAt(t, x, y)] === TERRAIN.sand);
  for (const [i, [x, y]] of spots.slice(0, lies).entries())
    layer(v, t, `${place.id} ${i}`, `ironbeach_1_${i % 3}`, x + 0.5, y + 0.5, 0, -0.9, false);
  const worker = t.listOf('ironworks', ['ironworks']).find((b) => b.ore === place.id);
  if (!worker?.staffed || worker.site || !IRON.storms.months.includes(today(t).month)) return;
  const turn = Math.floor(t.state.tick / (MONTH / 2));
  for (let i = 0; i < 2 && spots.length; i++) {
    const [x, y] = spots[(turn * 5 + i * 7) % Math.min(spots.length, Math.max(1, lies))];
    const pose = Math.floor(v.life.clock / TIMES.rake + i * 3) % 6;
    put(v, t, `ore ${place.id} rake ${i}`, `Pironrake_${pose}_${headingTo(v, i ? 1 : -1, 0)}`, {
      x: x + 0.5,
      y: y + 0.5,
      up: groundAt(t, x, y),
    });
  }
}

/** The people of the yard are a layer of its picture, and the slag grows on a free tile beside it. */
function drawYard(v: View, t: Town, b: Bld) {
  if (b.site || !isNear(v, t, b.x + 1.5, b.y + 1.5, 6)) return;
  const picture = v.buildings.get(b.id);
  if (picture?.sprite && picture.state === 'works') {
    const side = Number(picture.name.slice(-1)) || 0;
    const step = 1 + (Math.floor(v.life.clock / TIMES.work) % WORK_PICTURES);
    put(v, t, `ore yard ${b.id}`, `ironyard_work_${step}_0_${side}`, {
      x: b.x + 1.5,
      y: b.y + 1.5,
      up: groundAt(t, b.x, b.y),
      depth: picture.depth + 0.01,
    });
  }
  const place = ORE_PLACES[t.map.key]?.find(({ id }) => id === b.ore);
  const taken = (place && workAt(t, place)?.taken) ?? 0;
  const stage = SLAG_STAGES.filter((from) => taken >= from).length;
  const [first, second] = freeTiles(t, b);
  const [slag, ore] = stage ? [first, second] : [undefined, first];
  if (slag) layer(v, t, `slag ${b.id}`, `ironslag_${stage}_0`, slag[0] + 0.5, slag[1] + 0.5, 0);
  // Ore waits beside the furnace as long as there is some: a heap in a good time, a small one when it runs out.
  const left = place ? oreLeft(t, place) : 0;
  if (ore && left > 0 && b.staffed)
    layer(v, t, `heap ${b.id}`, `ironore_${left >= 3 * LOAD ? 2 : 1}_0`, ore[0] + 0.5, ore[1] + 0.5, 0);
}
/** Dry land beside the yard, for the slag and the ore. */
function freeTiles(t: Town, { x, y }: Bld): Point[] {
  const around: Point[] = [];
  for (let i = -1; i <= 3; i++) around.push([x + i, y - 1], [x - 1, y + i], [x + i, y + 3], [x + 3, y + i]);
  const level = t.map.height[tileAt(t, x, y)];
  return around.filter(
    ([a, c]) =>
      isFree(t, a, c) &&
      BUILDABLE.includes(t.map.terrain[tileAt(t, a, c)]) &&
      t.map.height[tileAt(t, a, c)] === level,
  );
}

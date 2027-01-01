// What stands where a building burnt: low black walls, ash that the rain takes away in some seasons, and grass after a
// year. A family lives in tents beside it with what it saved, until its house stands again. One yard whose contents change:
// ash under the ruin, weeds on it, each with its own strength.
import { Container, type Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { BLOCK_COLOURS } from '../data/look';
import { BUILDABLE } from '../data/terrain';
import { pieceAt } from '../sim/beautyBuildings';
import { today } from '../sim/calendar';
import { neighbours, tileAt, tilesOf, xyOf } from '../sim/ground';
import { ruinsOf } from '../sim/ruins';
import type { Town } from '../sim/town';
import type { Kind, Ruin } from '../sim/types';
import { sprite } from './art';
import { flatSlab, footOf, forgetBuilding } from './buildings';
import { depthOf, groundAt, isOnScreen, type Point, SIDES, screenRect, TILE_X, TILE_Y } from './camera';
import { smoulder } from './fire';
import { surfaceAt } from './height';
import { chance, isNear, place } from './life';
import { sideOf } from './pictures';
import { isFlat } from './plans';
import { POSES, workBeat } from './poses';
import { stoneOf } from './rockKinds';
import type { View } from './view';

/** Months in which the ash goes, and the months in which the weeds come. */
const ASH_GOES = 10;
const WEEDS_COME: [from: number, to: number] = [12, 15];
/** Milliseconds in which the burnt house goes and the ruin is there. */
const SINKS = 3200;

export interface RuinPicture {
  key: string;
  box: Container;
  shade?: Sprite;
  ash?: Sprite;
  weeds?: Sprite;
  foot: Point;
  depth: number;
}

/** How much of the ash still lies there, and how much grass has come, from 0 to 1. "age" is in months. */
export function ageing(age: number) {
  const [from, to] = WEEDS_COME;
  const part = (n: number) => Math.min(1, Math.max(0, n));
  return { ash: part(1 - age / ASH_GOES), weeds: part((age - from) / (to - from)) };
}
const ageOf = (t: Town, r: Ruin) => t.month() - r.month + today(t).part;
export const ruinName = (kind: Kind) => (kind === 'plot' ? 'ruinhome' : `ruin${BUILDINGS[kind].size}`);

export function drawRuins(v: View, t: Town) {
  const ruins = ruinsOf(t);
  if (v.ruins.size) {
    const ids = new Set(ruins.map(({ id }) => id));
    for (const id of v.ruins.keys()) if (!ids.has(id)) forgetRuin(v, id);
  }
  if (!ruins.length) return;
  const flat = isFlat(v);
  const screen = screenRect(v);
  for (const r of ruins) {
    letGo(v, r.id, flat);
    const picture = pictureOf(v, t, r, flat);
    const { size } = BUILDINGS[r.kind];
    const { box, shade, ash, weeds, foot } = picture;
    const [x, y] = foot;
    const around = size * TILE_X;
    const bounds = { left: x - around, right: x + around, top: y - around, bottom: y + size * TILE_Y };
    box.visible = isOnScreen(screen, bounds);
    if (shade) shade.visible = box.visible;
    if (!box.visible || !ash || !weeds) continue;
    const age = ageOf(t, r);
    const now = ageing(age);
    ash.alpha = now.ash;
    weeds.alpha = now.weeds;
    if (age < 1) smoulder(v, t, r.id, [r.x + size / 2, r.y + size / 2], picture.depth + 0.3);
  }
}

/** The house that burnt goes softly, while its ruin is there already. */
function letGo(v: View, id: number, flat: boolean) {
  const house = v.buildings.get(id);
  if (!house) return;
  house.alpha -= v.life.passed / SINKS;
  if (flat || house.alpha <= 0) {
    forgetBuilding(v, id);
    return;
  }
  // Undo can bring it back while it goes. Then it gets a fresh picture.
  house.key = '';
  house.box.alpha = house.alpha;
  if (house.shade) house.shade.alpha = house.alpha;
}

function pictureOf(v: View, t: Town, r: Ruin, flat: boolean): RuinPicture {
  const old = v.ruins.get(r.id);
  // Stone does not burn. It waits in the ruin until somebody takes it.
  const blocks = Math.min(3, Math.ceil((r.lost.stone ?? 0) / LOAD));
  const key = `${v.turn} ${flat} ${blocks}`;
  if (old?.key === key) return old;
  forgetRuin(v, r.id);
  const { size } = BUILDINGS[r.kind];
  const foot = footOf(v, t, r);
  const depth = depthOf(v, t, r.x + size / 2, r.y + size / 2);
  let picture: RuinPicture;
  if (flat) {
    const box = new Container();
    box.addChild(flatSlab(size, BLOCK_COLOURS.ruin, 1));
    picture = { key, box, foot, depth };
  } else {
    const name = ruinName(r.kind);
    const side = sideOf(v, t, r);
    const box = new Container();
    const ash = box.addChild(sprite(`ash${size}_1_0_0`));
    // Four black legs are left of a signal tower, and no walls.
    const left = r.kind === 'signaltower' ? 'signaltower_2' : `${name}_1`;
    box.addChild(sprite(`${left}_0_${side}`));
    const weeds = box.addChild(sprite(`${name}_weeds_1_0_${side}`));
    if (blocks) box.addChild(sprite(`pile_stone${stoneOf(t)}_${blocks}`, 0, size * TILE_Y - 12));
    const shade = v.layers.shades.addChild(sprite(`${left}_0_${side}_s`, ...foot));
    picture = { key, box, shade, ash, weeds, foot, depth };
  }
  picture.box.position.set(...foot);
  // The house that goes lies over it.
  picture.box.zIndex = depth - 0.01;
  v.layers.things.addChild(picture.box);
  v.ruins.set(r.id, picture);
  return picture;
}
function forgetRuin(v: View, id: number) {
  const picture = v.ruins.get(id);
  picture?.box.destroy({ children: true });
  picture?.shade?.destroy();
  v.ruins.delete(id);
}
export function forgetRuins(v: View) {
  for (const id of v.ruins.keys()) forgetRuin(v, id);
}

// ---------- the family beside it ----------
/** Homes of so many floors need a second tent. */
const TWO_TENTS = 3;
interface Tent {
  id: number;
  n: number;
  /** Its middle on the map. */
  x: number;
  y: number;
  /** The side of the map to which it is open. */
  front: number;
}
export interface Tents {
  key: string;
  tents: Tent[];
}
export const newTents = (): Tents => ({ key: '', tents: [] });

type Plot = Pick<Ruin, 'id' | 'kind' | 'x' | 'y' | 'floors'>;
/** Tents stand on free ground beside the house, else in its own yard behind the walls. */
export function tentsOf(t: Town, home: Plot, front: number, taken: Set<number>): Tent[] {
  const count = home.floors >= TWO_TENTS ? 2 : home.floors ? 1 : 0;
  const level = t.map.height[tileAt(t, home.x, home.y)];
  const isFree = (tile: number) =>
    !t.buildingAt[tile] &&
    !t.state.roads[tile] &&
    !taken.has(tile) &&
    BUILDABLE.includes(t.map.terrain[tile]) &&
    t.map.height[tile] === level &&
    !pieceAt(t, tile);
  const free = [...new Set(tilesOf(t, home).flatMap((tile) => neighbours(t, tile)))].filter(isFree);
  const [fx, fy] = SIDES[front];
  const half = BUILDINGS[home.kind].size / 2;
  return Array.from({ length: count }, (_, n) => {
    const tile = free[n * 2] ?? free[n];
    if (tile !== undefined && (!n || free.length > 1)) {
      taken.add(tile);
      const [x, y] = xyOf(t, tile);
      return { id: home.id, n, x: x + 0.5, y: y + 0.5, front };
    }
    // In the yard: behind the house, one on the left and one on the right.
    const across = count > 1 ? (n ? 0.46 : -0.46) : -0.4;
    const x = home.x + half - fx * 0.58 + fy * across;
    const y = home.y + half - fy * 0.58 + fx * across;
    return { id: home.id, n, x, y, front };
  });
}

/** Who lives in which tent: one sits, and one stands beside it. */
const FAMILY = [
  { sits: 'sits', stands: 'girl' },
  { sits: 'sitsB', stands: 'boy' },
] as const;

/** Beside each ruin of a home, and beside a home that is built again, until its people can go in. */
export function drawTents(v: View, t: Town) {
  const homes: Plot[] = [...ruinsOf(t), ...t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.site)];
  const { tents } = v.townLife;
  const key = `${t.revision} ${homes.map(({ id, floors }) => `${id}.${floors}`)}`;
  if (tents.key !== key) {
    const taken = new Set<number>();
    tents.key = key;
    tents.tents = homes.flatMap((home) =>
      home.floors ? tentsOf(t, home, (sideOf(v, t, home) + 4 - v.turn) % 4, taken) : [],
    );
  }
  for (const { id, n, x, y, front } of tents.tents) {
    if (!isNear(v, t, x, y, 1.5)) continue;
    const side = (front + v.turn) % 4;
    const [fx, fy] = SIDES[front];
    const depth = depthOf(v, t, x, y);
    const up = groundAt(t, x, y);
    const look = (id + n) % 2;
    place(v, t, `tent ${id} ${n} shade`, `tent_1_${look}_${side}_s`, { x, y, up, depth: depth - 0.6 });
    place(v, t, `tent ${id} ${n}`, `tent_1_${look}_${side}`, { x, y, up, depth });
    const { sits, stands } = FAMILY[look];
    /** Tiles before the tent, and to the side. */
    const at = (ahead: number, aside: number) => {
      const [px, py] = [x + fx * ahead - fy * aside, y + fy * ahead + fx * aside];
      return { x: px, y: py, up: surfaceAt(t, px, py) };
    };
    const beat = workBeat(v.life.clock, POSES[sits], id * 4 + n);
    place(v, t, `family ${id} ${n} sits`, `P${sits}_${beat}_${(side + 1) % 4}`, at(0.42, -0.26));
    // The child looks at the house, and now and then to the street.
    const turns = chance(id * 4 + n, Math.floor(v.life.clock / 7000)) < 0.3;
    place(v, t, `family ${id} ${n} stands`, `P${stands}_0_${turns ? side : (side + 3) % 4}`, at(0.36, 0.34));
  }
}

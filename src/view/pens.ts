// The animals of a herd when they are at home: a layer on the picture of the pen, one place for each animal. So the player
// counts the same sheep in the fold as on the meadow, and each one keeps its place when the herd grows.
import { Container, type Sprite } from 'pixi.js';
import places from '../../art/pens.json';
import type { Bld, Kind } from '../sim/types';
import { show, sprite } from './art';
import type { BuildingPicture } from './buildings';
import { turned } from './camera';
import { chance } from './life';
import type { View } from './view';

type Pen = keyof typeof places;
const LAYERS: Record<Pen, string> = { sheep: 'fold_sheep', pigs: 'pighut_pig' };
export const isPen = (kind: Kind): kind is Pen => kind in LAYERS;
export const placesIn = (kind: Pen) => places[kind].length;

export interface PenLayer {
  box: Container;
  /** The animals that are there or that just leave, by their number in the herd. */
  animals: Map<number, Sprite>;
}
export function newPen(): PenLayer {
  const box = new Container();
  box.sortableChildren = true;
  return { box, animals: new Map() };
}

/** How near a place is to the player, seen from this side. The nearest animal is drawn last. */
export function nearness(kind: Pen, place: number, side: number) {
  const [x, y] = places[kind][place];
  const [a, c] = turned(x, -y, 0, side);
  return a + c;
}

/** Milliseconds in which one comes or goes, and in which it stands the same way. */
const FADE = 500;
const STANDS = 5200;
/** "home" are the numbers of the animals that are at home now. */
export function drawPen(v: View, b: Bld, picture: BuildingPicture, home: ReadonlySet<number>) {
  const { pen } = picture;
  if (!pen || !isPen(b.kind)) return;
  const side = Number(picture.name.slice(-1));
  const step = v.life.isNew ? 1 : v.life.passed / FADE;
  const pose = (i: number) => {
    const turn = Math.floor(v.life.clock / STANDS + chance(b.id * 16 + i, 6) * 9);
    return `${LAYERS[b.kind as Pen]}_${chance(b.id * 16 + i, turn) < 0.6 ? 1 : 2}_${i}_${side}`;
  };
  for (const i of home) {
    if (i >= placesIn(b.kind) || pen.animals.has(i)) continue;
    const one = pen.box.addChild(sprite(pose(i)));
    one.zIndex = nearness(b.kind, i, side);
    one.alpha = 0;
    pen.animals.set(i, one);
  }
  for (const [i, one] of pen.animals) {
    one.alpha = Math.min(1, Math.max(0, one.alpha + (home.has(i) ? step : -step)));
    if (one.alpha > 0) show(one, pose(i));
    else {
      one.destroy();
      pen.animals.delete(i);
    }
  }
}

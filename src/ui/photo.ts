// The before and after pictures: the same place, seen by the same camera, without signs and marks.
import { Matrix } from 'pixi.js';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { rectOfBuilding, rectOfTown } from '../view/buildings';
import type { Rect } from '../view/camera';
import { newCanvas } from '../view/snapshot';
import { game } from './game';

const WIDTH = 560;
const HEIGHT = 350;
/** Pixels of the map that a photo shows from left to right. In a wider one a house is only a dot. */
const NARROWEST = 1300;
const WIDEST = 2100;
/** Land around the town. */
const MARGIN = 90;

/** What the photos show: the whole town as it is now, with some land around it. */
function frameOf(town: Town, work?: Bld): Rect {
  const shape = WIDTH / HEIGHT;
  if (work) {
    // What he built for years stands in the middle, as near as a photo goes.
    const around = rectOfBuilding(game.view, town, work);
    const x = Math.round((around.left + around.right - NARROWEST) / 2);
    const y = Math.round((around.top + around.bottom - NARROWEST / shape) / 2);
    return { left: x, right: x + NARROWEST, top: y, bottom: y + NARROWEST / shape };
  }
  const { left, right, top, bottom } = rectOfTown(game.view, town);
  const wanted = Math.max(right - left + 2 * MARGIN, (bottom - top + 2 * MARGIN) * shape);
  const width = Math.min(WIDEST, Math.max(NARROWEST, wanted));
  const x = Math.round((left + right - width) / 2);
  const y = Math.round((top + bottom - width / shape) / 2);
  return { left: x, right: x + width, top: y, bottom: y + width / shape };
}

function takePhoto(town: Town, frame: Rect): string {
  const { view } = game;
  view.reset();
  view.frame = frame;
  view.draw(town, performance.now(), 0, 'photo');
  const { renderer } = view.app;
  const large = newCanvas(Math.round(frame.right - frame.left), Math.round(frame.bottom - frame.top));
  renderer.render({
    container: view.world,
    target: large.target,
    transform: new Matrix().translate(-frame.left, -frame.top),
    clearColor: renderer.background.color,
  });
  const from = renderer.extract.canvas(large.texture) as HTMLCanvasElement;
  const photo = document.createElement('canvas');
  photo.width = WIDTH;
  photo.height = HEIGHT;
  const pen = photo.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(from, 0, 0, WIDTH, HEIGHT);
  large.destroy();
  return photo.toDataURL('image/jpeg', 0.85);
}

/** The town as it was and as it is. Both are taken now, so that the camera knows how far the town has grown. */
export function takePhotos(before: Town | null, after: Town, work?: Bld) {
  const { view } = game;
  const { layers, turn, lens, hints, chosen } = view;
  Object.assign(view, { turn: 0, lens: 'none', hints: {}, chosen: {} });
  const hidden = [layers.top, layers.signs, layers.labels];
  const seen = hidden.map((layer) => layer.visible);
  for (const layer of hidden) layer.visible = false;
  const frame = frameOf(after, work);
  const photos = { before: before && takePhoto(before, frame), after: takePhoto(after, frame) };
  hidden.forEach((layer, i) => {
    layer.visible = seen[i];
  });
  view.reset();
  view.frame = undefined;
  Object.assign(view, { turn, lens, hints, chosen });
  return photos;
}

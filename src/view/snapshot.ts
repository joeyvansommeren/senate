// A picture of the town that nobody sees being taken. A second view, which has no screen, looks at the town always from
// the same side. So the player may turn the map, look somewhere else or open a plan. Everything comes in small parts, one
// in each quiet picture of the game, and the graphics card hands the points over when it is ready: the game never waits.
import { Matrix, RenderTarget, RenderTexture, Sprite } from 'pixi.js';
import { COLOURS } from '../data/look';
import type { Town } from '../sim/town';
import { drawIn } from './art';
import type { Rect } from './camera';
import { forgetSomeGround, prepareGround } from './ground';
import { View } from './view';

/** Points of one part of the picture. In a wide picture they are smaller, because more of the town stands in each. */
const PART = 240;
const SMALL_PART = 120;
const WIDE = 2.5;
/** A part is drawn only if the work for this picture of the game took less than this so far, in milliseconds. */
const QUIET = 3.5;

/** What a picture shows: its middle on the map, in pixels, and how many of them one point of the picture holds. */
export interface Frame {
  x: number;
  y: number;
  scale: number;
}
export interface Snapshot {
  /** The view that looks. */
  eye: View;
  width: number;
  height: number;
  frame: Frame;
  /** The parts that are not there yet. */
  parts: { x: number; y: number }[];
  whole?: RenderTexture;
  /** One part, before it is made smaller. The next ones are half as large as the one before. */
  pieces: Canvas[];
  reading?: Reading;
}
/** The points are on their way from the graphics card. */
interface Reading {
  buffer: WebGLBuffer;
  sync: WebGLSync;
}

/** Something to draw the town on, other than the screen. The paper at the edge of the map asks which part of it lies in
 * front, see edge.ts, and a common texture cannot answer that: it would show the paper twice. */
export interface Canvas {
  texture: RenderTexture;
  target: RenderTarget;
  destroy(): void;
}
export function newCanvas(width: number, height: number): Canvas {
  const texture = RenderTexture.create({ width, height, resolution: 1, scaleMode: 'linear' });
  const target = new RenderTarget({ colorTextures: [texture], depth: true });
  const destroy = () => {
    target.destroy();
    texture.destroy(true);
  };
  return { texture, target, destroy };
}

/** A view that sees what the player sees, from the first side of the map. */
export function newEye(v: View): View {
  const eye = new View();
  eye.app = v.app;
  eye.icons = v.icons;
  eye.isPhoto = true;
  eye.assemble();
  return eye;
}
/** The doors of the homes are those that the player knows. */
function copyLooks(v: View, eye: View) {
  eye.fronts = new Map(v.fronts);
}

export function beginSnapshot(eye: View, frame: Frame, width: number, height: number): Snapshot {
  const size = partOf(frame);
  const parts: Snapshot['parts'] = [];
  for (let y = 0; y < height; y += size) for (let x = 0; x < width; x += size) parts.push({ x, y });
  return { eye, frame, width, height, parts, pieces: [] };
}
const partOf = ({ scale }: Frame) => (scale > WIDE ? SMALL_PART : PART);
/** The part of the map that a picture shows. */
export const rectOf = ({ x, y, scale }: Frame, width: number, height: number): Rect => ({
  left: x - (width * scale) / 2,
  right: x + (width * scale) / 2,
  top: y - (height * scale) / 2,
  bottom: y + (height * scale) / 2,
});

const isQuiet = (v: View) => performance.now() - v.begun <= QUIET;
/** Gets the land of the picture ready, some weeks before it is taken. True when it is. */
export function prepareSnapshot(v: View, t: Town, { eye, frame, width, height }: Snapshot): boolean {
  if (!isQuiet(v)) return false;
  eye.begun = v.begun;
  let isReady = false;
  drawIn(t, () => {
    isReady = prepareGround(eye, t, rectOf(frame, width, height));
  });
  v.waits = !isReady;
  return isReady;
}

/** Goes on with the picture. Call this once in each picture of the game, before the game draws its own. Gives the points
 * when all of them are there. */
export function stepSnapshot(v: View, t: Town, shot: Snapshot, now: number, part: number, stamp: string) {
  if (shot.reading) return readPoints(v, shot);
  // Somebody may have built there in the meantime.
  if (!prepareSnapshot(v, t, shot) || !isQuiet(v)) return undefined;
  const next = shot.parts.shift();
  if (next) drawPart(v, t, shot, next, now, part, stamp);
  else startReading(v, shot);
  return undefined;
}

function drawPart(
  v: View,
  t: Town,
  shot: Snapshot,
  at: { x: number; y: number },
  now: number,
  part: number,
  stamp: string,
) {
  const { renderer } = v.app;
  const { eye, width, height, frame } = shot;
  const { scale } = frame;
  const size = partOf(frame);
  const isNew = !shot.whole;
  shot.whole ??= RenderTexture.create({ width, height, resolution: 1 });
  const all = rectOf(frame, width, height);
  const [left, top] = [Math.round(all.left) + at.x * scale, Math.round(all.top) + at.y * scale];
  if (isNew) copyLooks(v, eye);
  // The last row ends with the picture: nobody made the ground below it ready.
  const bottom = Math.min(top + size * scale, Math.round(all.bottom));
  eye.frame = { left, top, right: left + size * scale, bottom };
  // Everybody is there at once, and does not fade in. Hammers and sheep are where the player sees them.
  Object.assign(eye.life, { isNew: true, clock: v.life.clock, townTime: t.state.tick + part });
  eye.draw(t, now, part, stamp);
  const { lines, top: marks, ghost, signs, labels } = eye.layers;
  for (const layer of [lines, marks, ghost, signs, labels]) layer.visible = false;

  // The first look finds out much that all parts need. That is enough for one picture of the game.
  if (isNew) {
    shot.parts.unshift(at);
    return;
  }
  const isFirst = !shot.pieces.length;

  // A card makes a picture half as large by taking the mean of four points. For more it has to do that twice.
  const steps = [scale];
  while (steps[0] > 2) steps.unshift(steps[0] / 2);
  steps.reverse();
  if (isFirst) shot.pieces = steps.map((step) => newCanvas(size * step, size * step));
  const { pieces } = shot;
  renderer.render({
    container: eye.world,
    target: pieces[0].target,
    transform: new Matrix().translate(-left, -top),
    clearColor: COLOURS.background,
  });
  pieces.forEach(({ texture }, i) => {
    const smaller = pieces[i + 1];
    const one = new Sprite(texture);
    one.scale.set(smaller ? 0.5 : 1 / steps[i]);
    if (!smaller) one.position.set(at.x, at.y);
    renderer.render({
      container: one,
      target: smaller ? smaller.target : shot.whole,
      clear: !!smaller || isFirst,
    });
    one.destroy();
  });
}

// ---------- from the graphics card ----------
type Gl = WebGL2RenderingContext;
const glOf = (v: View) => (v.app.renderer as unknown as { gl: Gl }).gl;
/** An old graphics card cannot hand points over without a wait. Then there is no picture. */
export const canSnapshot = (v: View) => glOf(v) instanceof WebGL2RenderingContext && !glOf(v).isContextLost();

function startReading(v: View, shot: Snapshot) {
  const { width, height, whole } = shot;
  const gl = glOf(v);
  const { renderTarget } = v.app.renderer as unknown as {
    renderTarget: { bind(to: { target: RenderTexture; clear: boolean }): void };
  };
  renderTarget.bind({ target: whole!, clear: false });
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height * 4, gl.STREAM_READ);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  shot.reading = { buffer, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! };
  gl.flush();
}
function readPoints(v: View, shot: Snapshot): Uint8ClampedArray | undefined {
  const gl = glOf(v);
  const { buffer, sync } = shot.reading!;
  const status = gl.clientWaitSync(sync, 0, 0);
  if (status === gl.TIMEOUT_EXPIRED) return undefined;
  const points = new Uint8ClampedArray(shot.width * shot.height * 4);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, points);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.deleteBuffer(buffer);
  gl.deleteSync(sync);
  shot.reading = undefined;
  return points;
}

/** Lets go of what the picture was drawn on, also when it is not finished. The view goes with closeEye(). */
export function endSnapshot(v: View, shot: Snapshot) {
  v.waits = false;
  shot.whole?.destroy(true);
  shot.whole = undefined;
  for (const piece of shot.pieces.splice(0)) piece.destroy();
  if (!shot.reading) return;
  const gl = glOf(v);
  gl.deleteBuffer(shot.reading.buffer);
  gl.deleteSync(shot.reading.sync);
  shot.reading = undefined;
}

/** So many blocks of the ground go in one picture of the game: each holds a hundred sprites. */
const BLOCKS_AT_ONCE = 2;
/** Forgets the view, bit by bit. Call it until it says that nothing is left. */
export function closeEye(v: View, eye: View): boolean {
  if (!isQuiet(v) || !forgetSomeGround(eye, BLOCKS_AT_ONCE)) return false;
  closeEyeNow(eye);
  return true;
}
export function closeEyeNow(eye: View) {
  eye.reset();
  eye.world.destroy({ children: true });
}

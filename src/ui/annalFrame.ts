// Which part of the map the pictures of the annals show. It is nearly the same each year, so that the town grows and the
// land stands still. A new frame always holds the whole of the old one. Plain numbers, so that a test can read them.
import { FOR_THE_STONE, PICTURE_EDGE, PICTURE_SCALES } from '../data/annals';
import type { Rect } from '../view/camera';
import type { Frame } from '../view/snapshot';

const middle = (from: number, to: number) => (from + to) / 2;
const wider = ({ left, right, top, bottom }: Rect, edge: number): Rect => ({
  left: left - edge,
  right: right + edge,
  top: top - edge,
  bottom: bottom + edge,
});
export const both = (a: Rect, b: Rect): Rect => ({
  left: Math.min(a.left, b.left),
  right: Math.max(a.right, b.right),
  top: Math.min(a.top, b.top),
  bottom: Math.max(a.bottom, b.bottom),
});

/** The next frame that shows this part of the map, for pictures of this many points. */
export function nextFrame(homes: Rect, old: Frame | undefined, width: number, height: number): Frame {
  // An old picture can still be shown even if its frame was lost or belongs to another scale.
  if (old && !isFrame(old)) old = undefined;
  const holds = ({ x, y, scale }: Frame, part: Rect) => {
    const [w, h] = [(width * scale) / 2, (height * scale) / 2];
    return part.left >= x - w && part.right <= x + w && part.top >= y - h && part.bottom <= y + h;
  };
  if (old && holds(old, wider(homes, PICTURE_EDGE.least))) return old;
  const part = wider(homes, PICTURE_EDGE.fresh);
  const wanted = { x: middle(part.left, part.right), y: middle(part.top, part.bottom) };
  let frame: Frame | undefined;
  for (const scale of PICTURE_SCALES) {
    if (old && scale < old.scale) continue;
    // So far the middle may go, if the old picture stays inside the new one.
    const near = (now: number, was: number, size: number) => {
      const far = (size * (scale - old!.scale)) / 2;
      return Math.min(was + far, Math.max(was - far, now));
    };
    const at = old ? { x: near(wanted.x, old.x, width), y: near(wanted.y, old.y, height) } : wanted;
    frame = { x: Math.round(at.x), y: Math.round(at.y), scale };
    if (holds(frame, part)) break;
  }
  return frame!;
}

export function isFrame(value: unknown): value is Frame {
  if (!value || typeof value !== 'object') return false;
  const { x, y, scale } = value as Frame;
  return Number.isSafeInteger(x) && Number.isSafeInteger(y) && PICTURE_SCALES.includes(scale);
}

/** The same, and with the stone at the gate if that does not make the town much smaller. */
export function frameWithStone(
  homes: Rect,
  stone: Rect,
  old: Frame | undefined,
  width: number,
  height: number,
) {
  const frame = nextFrame(homes, old, width, height);
  const large = nextFrame(both(homes, stone), old, width, height);
  return large.scale <= frame.scale * FOR_THE_STONE ? large : frame;
}

type Turn = Pick<WheelEvent, 'ctrlKey' | 'metaKey' | 'deltaMode' | 'deltaX' | 'deltaY' | 'timeStamp'> & {
  /** Old, and missing in some browsers. It still tells the devices apart. */
  wheelDeltaY?: number;
};

/** A mouse sends its notches one by one. So long after a certain notch an uncertain one is of the same wheel. */
const SAME_WHEEL = 400;
/** A Mac gives a notch in tenths of a line, with 16 bits behind the point, and a line has 40 pixels. */
const LINE = 40;
const BITS = 65536;
/** The old number for each pixel. */
const NOTCHES = [1.2, 1];

/** Is this a wheel with notches, for certain? A browser does not name the device. Large steps say nothing: when the game
 * misses some pictures, the browser joins the small steps of two fingers into a large one. What does tell:
 * - steps in lines or pages: Firefox, only for a wheel;
 * - Windows and Linux: 120 for 100 or 120 pixels. For two fingers on a Mac it is 120 for 40;
 * - a Mac: tenths that 16 bits cannot hold, as 4.000244140625. Two fingers send whole pixels. */
function isNotch({ deltaMode, deltaX, deltaY, wheelDeltaY = 0 }: Turn) {
  if (deltaX || !deltaY) return false;
  if (deltaMode !== 0) return true;
  if (wheelDeltaY && wheelDeltaY % 120 === 0 && NOTCHES.includes(wheelDeltaY / -deltaY)) return true;
  const lines = Math.abs(deltaY) / LINE;
  const rest = Math.abs(lines - Math.round(lines * 10) / 10);
  return Number.isInteger(lines * BITS) && rest > 1e-6 && rest < 1 / BITS;
}

/** A pinch zooms, and so does a wheel. Two fingers move the map, and so does everything of which we are not certain: a map
 * that jumps nearer under two fingers is worse than a wheel that only moves it. */
export function wheelGesture() {
  let wheelUntil = -1;
  let panUntil = -1;
  return (turn: Turn) => {
    const { ctrlKey, metaKey, deltaX, timeStamp } = turn;
    if (ctrlKey || metaKey) return 'pinch';
    const isGliding = timeStamp <= panUntil;
    if (!deltaX && !isGliding && (timeStamp <= wheelUntil || isNotch(turn))) {
      wheelUntil = timeStamp + SAME_WHEEL;
      return 'wheel';
    }
    panUntil = timeStamp + SAME_WHEEL;
    wheelUntil = -1;
    return 'pan';
  };
}

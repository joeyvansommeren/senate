// Pictures belong to paint.ts. Keep only the small ink marks and the keys to the plans here.
import { MARK_NAMES } from '../data/text/ui';
import { painted, paintedNames, paintSign } from './paint';

const ink: Record<string, string> = {
  alert: 'M12 4v10M12 18v1.500',
  leaf1: 'M12 20c-5-4-5-11 0-16 5 5 5 12 0 16zM12 20V10',
  leaf2: 'M7 19c-4-4-4-9 0-14 4 5 4 10 0 14zM7 19v-8M17 19c-4-4-4-9 0-14 4 5 4 10 0 14zM17 19v-8',
  leaf3: 'M12 11c-3-3-3-5 0-9 3 4 3 6 0 9zM6 22c-3-3-3-5 0-9 3 4 3 6 0 9zM18 22c-3-3-3-5 0-9 3 4 3 6 0 9z',
  lowGround: 'M2 14l5-4 5 4 5-4 5 4',
  heat1: 'M12 20c-4-4 4-7 0-16',
  heat2: 'M8 20c-4-4 4-7 0-16M16 20c-4-4 4-7 0-16',
  heat3: 'M5 20c-4-4 4-7 0-16M12 20c-4-4 4-7 0-16M19 20c-4-4 4-7 0-16',
  pause: 'M9 6v12M15 6v12',
  wait: 'M5 4h14l-2.500 6h-9zM12 13v2M4 18h16M6 18v3h12v-3',
  play: 'M8 5l11 7-11 7z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  bookmark: 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4z',
  less: 'M7 12h10',
  more: 'M7 12h10M12 7v10',
  next: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
};
export const ICONS: Record<string, string> = {
  ...Object.fromEntries(paintedNames.map((name) => [name, name])),
  ...ink,
};

/** The small keys of a plan must agree with the signs above the homes. */
export const svg = (name: string, pixels = 20) =>
  painted(name) ||
  `<svg viewBox="0 0 24 24" width="${pixels}" height="${pixels}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ink[name] ?? ink.alert}"/></svg>`;

/** A round mark: open, a tick, or a cross. */
export const mark = (state: 'open' | 'done' | 'lost') =>
  `<i class="mark ${state}" role="img" aria-label="${MARK_NAMES[state]}">${state === 'open' ? '' : svg(state === 'done' ? 'check' : 'close', 12)}</i>`;

/** For the map: the same drawing as a picture. */
export function iconCanvas(name: string, pixels: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const pen = canvas.getContext('2d')!;
  if (paintSign(pen, name)) return canvas;
  pen.scale(pixels / 24, pixels / 24);
  pen.lineWidth = 2.2;
  pen.lineCap = pen.lineJoin = 'round';
  pen.strokeStyle = '#2a1d17';
  pen.stroke(new Path2D(ink[name]));
  return canvas;
}

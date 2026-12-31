// What the brush of the crops and the brush of the vines share: the note at the mouse, and the rectangle of a stroke.
import { FIELD_TOOL } from '../data/text/fields';
import { tileAt, xyOf } from '../sim/ground';
import { $, paint } from './dom';
import { game, hideCard } from './game';

export function paintNote(text: string) {
  if (!text) return hideCard();
  const box = $('crossing');
  box.hidden = false;
  box.classList.remove('pinned');
  box.setAttribute('aria-label', FIELD_TOOL.name);
  paint(box, text);
}
/** All tiles between two corners. */
export function rectangle(from: number, to: number): number[] {
  const { town } = game;
  const [[a, b], [c, d]] = [xyOf(town, from), xyOf(town, to)];
  const tiles: number[] = [];
  for (let y = Math.min(b, d); y <= Math.max(b, d); y++)
    for (let x = Math.min(a, c); x <= Math.max(a, c); x++) tiles.push(tileAt(town, x, y));
  return tiles;
}

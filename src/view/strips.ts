// Somebody long who goes through an arch or over a bridge has a part behind a wall and a part before it. No single place in
// the row from back to front can do that. So his picture is cut into upright strips, and each strip takes its own place.
import { Rectangle, Sprite, Texture, type TextureSource } from 'pixi.js';
import { showsPieceOf } from './art';
import type { Point } from './camera';
import type { View } from './view';

/** Somebody who stands in a high crop: up to so many pixels above his feet the plants hide him. That part takes the place
 * "low", and the rest of him "high". */
export interface Waist {
  up: number;
  low: number;
  high: number;
}
/** For a point of the picture so far to the right: the place from back to front, and where the next strip begins. */
export type Cut = (x: number) => { depth: number; until: number };

interface Piece {
  sprite: Sprite;
  texture: Texture;
}
const pieces = new WeakMap<object, Piece[]>();
/** Forget the pieces of this figure. */
export function forgetStrips(figure: object) {
  for (const { sprite, texture } of pieces.get(figure) ?? []) {
    sprite.destroy();
    texture.destroy();
  }
  pieces.delete(figure);
}
/** He is on open land again, or outside the screen. */
export function hideStrips(figure: object) {
  for (const { sprite } of pieces.get(figure) ?? []) sprite.visible = false;
}

/** Its frame moves in each picture, and only from a "dynamic" texture does a sprite hear that. */
const pieceOf = (source: TextureSource) =>
  new Texture({ source, frame: new Rectangle(0, 0, 1, 1), dynamic: true });

/** Shows these pictures cut into strips. They stand at "at", from back to front. */
export function showStrips(
  v: View,
  figure: object,
  bodies: Sprite[],
  [x, y]: Point,
  cut: Cut,
  alpha: number,
) {
  const own = pieces.get(figure) ?? [];
  pieces.set(figure, own);
  let used = 0;
  bodies.forEach((body, order) => {
    const { frame, source } = body.texture;
    // On a ramp a cart leans: its picture is pushed up along its length, and becomes a little shorter.
    const lean = body.skew.y;
    const [shorter, higher] = [Math.cos(lean), Math.sin(lean)];
    const [middle, foot] = [Math.round(x) + body.x, Math.round(y) + body.y];
    for (let from = 0; from < frame.width; ) {
      const at = from - body.pivot.x;
      const { depth, until } = cut(middle + at * shorter + 0.001);
      const next = Math.round(Math.min(1e6, (until - middle) / shorter)) + body.pivot.x;
      const to = Math.min(frame.width, Math.max(from + 1, next));
      // Two leaning pieces share one row of pixels, so that no line shows between them.
      const width = Math.min(frame.width, lean ? to + 1 : to) - from;
      const { sprite, texture } = pieceAt(v, own, used, source);
      texture.frame.x = frame.x + from;
      texture.frame.y = frame.y;
      texture.frame.width = texture.orig.width = width;
      texture.frame.height = texture.orig.height = frame.height;
      texture.update();
      sprite.pivot.set(0, body.pivot.y);
      sprite.skew.y = lean;
      sprite.position.set(middle + at * shorter, foot + at * higher);
      sprite.zIndex = depth + order * 0.00001;
      sprite.alpha = alpha * body.alpha;
      sprite.visible = true;
      showsPieceOf(body, sprite);
      used++;
      from = to;
    }
  });
  for (const { sprite } of own.slice(used)) sprite.visible = false;
}

/** The piece with this number, new or from the last picture, that shows a part of this sheet. */
function pieceAt(v: View, own: Piece[], number: number, source: TextureSource): Piece {
  let piece = own[number];
  if (!piece || piece.sprite.destroyed) {
    const texture = pieceOf(source);
    piece = { texture, sprite: v.layers.things.addChild(new Sprite(texture)) };
    own[number] = piece;
  }
  if (piece.texture.source !== source) {
    // Pixi does not see a new sheet behind an old texture, so this one is replaced.
    const old = piece.texture;
    piece.texture = piece.sprite.texture = pieceOf(source);
    old.destroy();
  }
  return piece;
}

/** Shows these pictures cut in two, one above the other. A tile of plants has one place in the row from back to front, so
 * without this a man would stand before all of them in one step, and behind them in the next. */
export function showWaist(
  v: View,
  figure: object,
  bodies: Sprite[],
  [x, y]: Point,
  { up, low, high }: Waist,
  alpha: number,
) {
  const own = pieces.get(figure) ?? [];
  pieces.set(figure, own);
  let used = 0;
  bodies.forEach((body, order) => {
    const { frame, source } = body.texture;
    const line = Math.min(frame.height, Math.max(0, Math.round(body.pivot.y) - up));
    for (const [from, to, depth] of [
      [0, line, high],
      [line, frame.height, low],
    ]) {
      if (to <= from) continue;
      const { sprite, texture } = pieceAt(v, own, used++, source);
      texture.frame.x = frame.x;
      texture.frame.y = frame.y + from;
      texture.frame.width = texture.orig.width = frame.width;
      texture.frame.height = texture.orig.height = to - from;
      texture.update();
      sprite.pivot.set(0, 0);
      sprite.skew.y = 0;
      sprite.position.set(
        Math.round(x) + body.x - body.pivot.x,
        Math.round(y) + body.y - body.pivot.y + from,
      );
      sprite.zIndex = depth + order * 0.00001;
      sprite.alpha = alpha;
      sprite.visible = true;
      showsPieceOf(body, sprite);
    }
  });
  for (const { sprite } of own.slice(used)) sprite.visible = false;
}

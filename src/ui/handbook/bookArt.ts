import sprites from '../../../art/out/sprites.json';
import type { Point } from '../../data/handbook/scenes';
import { pictureOf, pictureOfAll, preparePicture } from '../../view/art';
import { TILE_X, TILE_Y } from '../../view/camera';
import { PATCH } from '../../view/groundNoise';
import { emptyParts } from '../../view/halls';
import { groundColours } from '../../view/season';
import { groundPart, partsAbove } from '../../view/stack';

const MAY = 4.5;

export { PATCH, TILE_X, TILE_Y };
export const groundPalette = () => groundColours(MAY).colours;

/** Resolve the same pieces for the offline build, the page pictures and the drawings. */
export function bookParts(name: string): { name: string; at: Point; tint?: number }[] {
  const part = (name: string, up = 0) => ({ name, at: [0, -up] as Point });
  return (
    emptyParts(name) ?? [part(groundPart(name)), ...partsAbove(name, MAY).map((p) => part(p.name, p.up))]
  );
}
/** "isOpen": whether the page with this picture is still there. Undefined when it is not. */
export async function bookPicture(name: string, isOpen: () => boolean) {
  const parts = bookParts(name);
  await Promise.all(parts.map((p) => preparePicture(p.name, isOpen)));
  if (!isOpen()) return undefined;
  const picture =
    parts.length === 1 && parts[0].name === name ? pictureOf(name) : pictureOfAll(`book ${name}`, parts);
  const table = sprites as Record<string, number[]>;
  const rowOf = (name: string) => table[name];
  const left = Math.max(...parts.map((p) => rowOf(p.name)[5] - p.at[0]));
  const top = Math.max(...parts.map((p) => rowOf(p.name)[6] - p.at[1]));
  return { ...picture, left, top };
}

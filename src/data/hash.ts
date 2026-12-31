/** A fixed number for each tile that looks like chance, so that trees and flowers always stand in the same place. */
export function tileHash(x: number, y: number): number {
  let v = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  v ^= v >>> 13;
  v = Math.imul(v, 1103515245);
  return (v ^ (v >>> 16)) >>> 0;
}
/** A fixed number for a text and some numbers, for what looks like chance and must be the same in the same town. */
export function textHash(...parts: (string | number)[]): number {
  let v = 2166136261;
  for (const char of parts.join('/')) v = Math.imul(v ^ char.charCodeAt(0), 16777619);
  v ^= v >>> 15;
  v = Math.imul(v, 0x85ebca6b);
  v ^= v >>> 13;
  v = Math.imul(v, 0xc2b2ae35);
  return (v ^ (v >>> 16)) >>> 0;
}

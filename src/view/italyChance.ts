// Chance and distance for the map of Italy: always the same for the same place, so the land is the same each day.
export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
export const soft = (n: number, a: number, b: number) => {
  const c = clamp((n - a) / (b - a));
  return c * c * (3 - 2 * c);
};
export const mix = (a: number, b: number, part: number) => a + (b - a) * part;

/** 0 to 1, always the same for the same place. */
export function dice(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Soft hills between points that lie one step apart. */
export function hills(x: number, y: number, seed: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [f, g] = [x - i, y - j];
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  const a = dice(i, j, seed);
  const c = dice(i, j + 1, seed);
  return mix(mix(a, dice(i + 1, j, seed), f), mix(c, dice(i + 1, j + 1, seed), f), g);
}
/** No coast and no foot of a mountain is as smooth as a line: so far each place is bent. */
export const bendAt = (x: number, y: number) => [
  (hills(x / 26, y / 13, 1) - 0.5) * 20 + (hills(x / 9, y / 5, 2) - 0.5) * 7,
  (hills(x / 26, y / 13, 3) - 0.5) * 10 + (hills(x / 9, y / 5, 4) - 0.5) * 3,
];

/** Away from a line, and how far along its nearest part, both in pixels of the ground. A step up the picture is twice as far. */
export const near = { far: 0, part: 0 };
export function toLine(x: number, y: number, a: readonly number[], b: readonly number[]) {
  const [dx, dy] = [b[0] - a[0], (b[1] - a[1]) * 2];
  const [px, py] = [x - a[0], (y - a[1]) * 2];
  near.part = clamp((px * dx + py * dy) / (dx * dx + dy * dy || 1));
  near.far = Math.hypot(px - dx * near.part, py - dy * near.part);
}

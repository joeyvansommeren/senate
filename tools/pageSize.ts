/** Decimal bytes in the complete offline game, including embedded WebP sheets.
 * Gameplay goes above file size (the owner, 31 December 2026). */
export function pageSize(bytes: number) {
  if (bytes >= 40_000_000) throw Error(`The offline game must stay below 40 MB. It is ${bytes} bytes.`);
  if (bytes >= 36_000_000)
    return `The offline game is ${bytes} bytes. Review the sprite budget before adding more art.`;
}

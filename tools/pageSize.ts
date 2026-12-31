/** Decimal bytes in the complete offline game, including embedded WebP sheets. */
export function pageSize(bytes: number) {
  if (bytes >= 16_000_000) throw Error(`The offline game must stay below 16 MB. It is ${bytes} bytes.`);
  if (bytes >= 15_000_000)
    return `The offline game is ${bytes} bytes. Review the sprite budget before adding more art.`;
}

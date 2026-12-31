// The first number of each sprite is the number of its sheet. Ignore files left by an older, larger pack.
export function sheetFiles(table: Record<string, number[]>) {
  const ids = new Set(Object.values(table).map(([sheet]) => sheet));
  return Array.from({ length: ids.size }, (_, i) => {
    if (!ids.has(i)) throw new Error(`Missing sheet ${i} in sprites.json`);
    return `sheet${i}.webp`;
  });
}

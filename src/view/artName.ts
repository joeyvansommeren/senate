/** "greatBronze" is "great_bronze" for the artist. */
export const artName = (kind: string) => kind.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

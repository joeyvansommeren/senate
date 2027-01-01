/** "greatBronze" is "great_bronze" for the artist. */
export const artName = (kind: string) => kind.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

/** "gwf_great_bronze-potter_0_0_1" is a picture of "great_bronze". Two works may share one picture on the sheet of either. */
export function isPictureOf(name: string, work: string) {
  const rest = /^gw[a-z]?_(.+)/.exec(name)?.[1];
  return !!rest && (rest.startsWith(`${work}_`) || rest.startsWith(`${work}-`));
}

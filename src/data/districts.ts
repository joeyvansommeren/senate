// The towns of Italy and the colonies gave their quarters the names of streets and hills in Rome. The first eight stand on
// stones of Ariminum and of Antioch in Pisidia (CIL XI 379, 417, 419, 421; Mitchell and Waelkens, Pisidian Antioch, 1998),
// the others were streets in Rome. After the last one the player gives a name.
export const QUARTERS = [
  'Velabrus',
  'Cermalus',
  'Aventinus',
  'Dianensis',
  'Tuscus',
  'Salutaris',
  'Venerius',
  'Patricius',
  'Iugarius',
  'Longus',
  'Cuprius',
  'Sandaliarius',
  'Materiarius',
];

/** From so many people on the town is too large for one look: the page "Districts" is there, and the sign writer says so. */
export const PEOPLE_FOR_DISTRICTS = 500;
export const DISTRICT_NAME_LENGTH = 32;
export const isDistrictName = (name: string) =>
  typeof name === 'string' &&
  name.length <= DISTRICT_NAME_LENGTH &&
  /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’.-]*$/u.test(name) &&
  name.trim() === name;
export const nameKey = (name: string) => name.normalize().toLowerCase().replace(/ +/g, ' ');

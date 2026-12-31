// The families of Handsome houses and the two streets. All names are true Roman and Etruscan family names of central Italy, and many of the first
// ones stand on plates from Arretium. The names of our own story (Vibius, Caesennius) are not here.

export const FAMILY_NAMES_ALL = [
  ...['Perennii', 'Ateii', 'Rasinii', 'Annii', 'Titii', 'Memmii', 'Tettii', 'Tellii', 'Gellii', 'Murrii'],
  ...['Avillii', 'Sentii', 'Umbricii', 'Clodii', 'Cornelii', 'Saufeii', 'Calidii', 'Cilnii', 'Volumnii'],
  ...['Caecinae', 'Spurinnae', 'Tarquitii', 'Vettii', 'Petronii', 'Valerii', 'Fabii', 'Aemilii', 'Claudii'],
  ...['Livii', 'Junii', 'Servilii', 'Sulpicii', 'Licinii', 'Domitii', 'Calpurnii', 'Papirii', 'Postumii'],
  ...['Manlii', 'Horatii', 'Porcii', 'Antonii', 'Marii', 'Terentii', 'Octavii', 'Aurelii', 'Popillii'],
  ...['Pompeii', 'Sempronii', 'Fulvii', 'Marcii', 'Aquillii', 'Hostilii', 'Atilii', 'Cassii', 'Naevii'],
  ...['Plautii', 'Varii', 'Rutilii', 'Lucretii', 'Mucii', 'Sextii', 'Trebonii', 'Oppii', 'Sallustii'],
];
/** When all names are taken, the next house is a branch of one of these families, as in Rome. */
export const BRANCHES = ['', 'Rufi', 'Crispi', 'Prisci', 'Secundi', 'Severi', 'Celsi', 'Flacci', 'Bassi'];

/** A house has a number in the town, and the number gives its name: no two houses have the same number. */
export const MOST_FAMILIES = FAMILY_NAMES_ALL.length * BRANCHES.length;
export function familyName(n: number) {
  const name = FAMILY_NAMES_ALL[n % FAMILY_NAMES_ALL.length];
  return [name, BRANCHES[Math.floor(n / FAMILY_NAMES_ALL.length)]].filter(Boolean).join(' ');
}
/** The family keeps its name even when the house falls back. */
export const familyOf = ({ family }: { family?: number }) => family;

// The rank of a town in free play: what each step asks. The words are in text/rank.ts, the rules in sim/rank.ts.
// Roman laws name the places of Italy in one fixed row: municipium, praefectura, forum, vicus. The town climbs that row.
// Vicus: a village on the land of another town. Forum: a place where people trade. Praefectura: a town with markets, to
// which a judge is sent. Municipium: a town that rules itself, as Arretium and Pisae did before they became colonies.

/** Each deed shows another side of the town. */
export type RankDeed = 'food' | 'trade' | 'table' | 'comfort';
export interface RankDef {
  id: 'vicus' | 'forum' | 'praefectura' | 'municipium';
  people: number;
  deed: RankDeed;
  /** People that the own land feeds. Coins from sales in 12 months. People who eat bread and something else. Good months. */
  wants: number;
}
export const RANKS: RankDef[] = [
  { id: 'vicus', people: 300, deed: 'food', wants: 100 },
  { id: 'forum', people: 450, deed: 'trade', wants: 400 },
  { id: 'praefectura', people: 650, deed: 'table', wants: 400 },
  { id: 'municipium', people: 750, deed: 'comfort', wants: 12 },
];
/** A month is good when so many homes are Comfortable. They need not be the same ones each month. */
export const COMFORTABLE_HOMES = 5;
/** Months in a row before the town asks, and before it gives thanks. */
export const RESTORE_MONTHS = 3;

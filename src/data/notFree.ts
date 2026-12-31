// How many people in a town are not free. It is only told, on the page People and in the handbook: no rule of the game asks
// for it, and nothing that the player does changes the share.
/** One in so many. A guess between two counts: one in nine in the census lists of Roman Egypt (118 of 1,084 people), and at
 * most one in four in Italy (no more than 1.5 of 5 to 6 million). For Arretium nobody knows it: docs/voice/sources.md. */
export const NOT_FREE_ONE_IN = 5;
/** Counted in fives, because a more exact number would say more than anybody knows. */
export const notFree = (people: number) => Math.round(people / NOT_FREE_ONE_IN / 5) * 5;

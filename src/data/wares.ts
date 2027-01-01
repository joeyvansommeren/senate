// Goods that a town meets later: with the first building that makes or needs them, or with the first partner who brings them. Before
// that no list, no store and no forecast names them, so a town without them stays the town that it was.
import type { Good, Kind, Partner } from '../sim/types';
import type { PartnerDef } from './trade';

export const WARES = ['iron', 'shellfish', 'salt', 'sauce'] as const satisfies readonly Good[];
export type Ware = (typeof WARES)[number];
export const isWare = (good: Good): good is Ware => (WARES as readonly Good[]).includes(good);

/** Loads a year that partners bring, and that they take, once the town knows the good. */
export const WARE_TRADE: Partial<Record<Partner, Pick<PartnerDef, 'buys' | 'sells'>>> = {
  // Strabo watched people at Populonia work the iron of Elba. Pisae brings it from there, and Clavenna out of the valleys.
  // She also buys the sauce of the coast.
  pisae: { sells: { iron: 10, salt: 4 }, buys: { sauce: 4 } },
  clavenna: { sells: { iron: 10 }, buys: {} },
  // Inland there is a smith in every village. They pay less than the coast asks, so that nobody trades in circles.
  cortona: { sells: {}, buys: { iron: 4, salt: 4 } },
  luca: { sells: {}, buys: { salt: 6, shellfish: 4 } },
  puteoli: { sells: {}, buys: { sauce: 6 } },
  massilia: { sells: {}, buys: { sauce: 4 } },
  mediolanum: { sells: {}, buys: { iron: 4 } },
};
/** What building opens which goods. */
export const OPENS: Partial<Record<Kind, Ware[]>> = {
  slip: ['iron'],
  // Its crane stands on iron.
  port: ['iron'],
  shorehut: ['shellfish'],
  pans: ['salt'],
  sauceyard: ['salt', 'sauce'],
  ironworks: ['iron'],
};

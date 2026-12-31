import type { Bld } from '../sim/types';

export const PATRON = {
  rank: 3,
  months: 12,
  supply: 12,
  between: 36,
  steps: 6,
  price: 450,
  share: 150,
};
export const TOWN_SHARE = PATRON.price - PATRON.share;
export const isPatronQuestion = (key: string) => key === 'patron-land' || key === 'patron-walk';
export const walkSteps = (b: Pick<Bld, 'portico'>) => (b.portico === undefined ? 0 : PATRON.steps);
export const takesWalk = (kind: string): kind is 'baths' | 'shrine' | 'fountain' =>
  kind === 'baths' || kind === 'shrine' || kind === 'fountain';

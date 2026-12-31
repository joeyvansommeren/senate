import { FLOOD } from './weather';

// A March start at Pisae. Dates are months from the opening, like the September in a free town.
export const HIGH_WATER = {
  first: FLOOD.rises,
  second: FLOOD.rises + 12,
  firstDepth: 0.4,
  handsPerHome: 8,
  byBoat: 2,
};

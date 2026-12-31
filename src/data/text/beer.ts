// The words of the brewer from over the pass.
import { SUPPER } from '../supper';

export const SUPPER_PLACE = {
  outside: 'Only homes on the farm side of the gate road count for supper.',
  far: 'Put a Wooden bench beside the street within 3 street steps of this door.',
  settling: 'A family usually settles after 4 steady months at Plain or better.',
  hungry: 'Food comes first. Check the Food shop round.',
  waiting: 'The Food shop brings beer to Plain and Decent homes without wine.',
  ready: 'This family has beer and a place at supper.',
};

export const BREW_WORDS = {
  rest: 'He brews again in October',
  water: 'No water near for the kettle',
  /** On his panel. */
  kettle: 'On the fire',
  barley: 'Barley a year',
  beer: 'Beer a year',
  upTo: (loads: number) => `up to ${loads} loads`,
  costs: 'Costs a year',
  coins: (coins: number) => `${coins} coins`,
  sold: 'Clavenna pays',
  pays: (loads: number, coins: number) => `${coins} coins for ${loads} loads`,
};

export const SUPPER_GUIDE = {
  unsettled: 'Too few families can settle in time for supper. A new House plot would be too late.',
  undo: 'If you removed a home, try Undo.',
  startSooner: 'Next time, put the House plots down before winter.',
  round: 'Fewer than 4 supper plots lie on Food shop rounds. Open the shop to check its round.',
  draw: 'Draw a round past the Food shop and the missing doors.',
  redraw: 'Open the round. Choose Redraw to reach the missing doors.',
  farm: {
    say: 'The brewer needs barley. A Farmhouse works the tiles around it.',
    task: 'Put a Farmhouse on a street near the Granary.',
  },
  spring: `At the Farmhouse, sow ${SUPPER.barleyTiles} tiles of Barley for the old street or 18 for a street apart. It ripens in June.`,
  later: `The next June harvest is our last. Allow ${SUPPER.barleyTiles} tiles of Barley for the old street or 18 by the farm.`,
  sow: 'Open Fields. Choose Barley, then Millet for the rest.',
  grain: {
    say: 'Mediolanum sells 5 loads of grain a year. Open Grain under Goods and trade.',
    task: 'Buy from Mediolanum. Set Buy when under to 6.',
  },
  beans: {
    say: 'We need food for 4 months. Open Beans under Goods and trade.',
    task: `Buy from Clavenna. Set Buy when under to ${SUPPER.beans}.`,
  },
  tooLate: {
    say: 'The last harvest for this supper has passed. We have too little barley for a kettle and too little beer.',
    task: 'Try the story again. Sow Barley in March.',
  },
  noTime: {
    say: 'A new kettle takes a month and a half. It cannot be ready by the count.',
    task: 'Try the story again. Check the Brewhouse in October.',
  },
};

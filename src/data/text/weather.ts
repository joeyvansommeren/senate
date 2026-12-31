// The words of the river, on the plan and in the panels. What people say stands in voices.ts.
import { plural } from './format';
import { exactLoads } from './ui';

const coins = (n: number) => `${n} ${plural(n, 'coin', 'coins')}`;
export const RIVER_WORDS = {
  /** The row of a panel, and of the card of empty ground. */
  row: 'Low ground',
  /** In the panel of a building. */
  costs: (n: number) => `Up to ${coins(n)} a flood`,
  ground: 'The river comes here in some years',
  /** Beside a building in the hand. */
  tip: (buildings: number, floor: number) => {
    const price = [buildings && coins(buildings), floor && `${coins(floor)} a floor`]
      .filter(Boolean)
      .join(' and ');
    return `Low ground. A flood costs ${price}`;
  },
  /** Under the harvest of a new field. */
  field: (n: number) =>
    `${n} low ${plural(n, 'tile', 'tiles')}. After a flood ${plural(n, 'it gives', 'they give')} a quarter more.`,
  mud: 'Fresh mud',
  /** This year. */
  more: (n: number) => `${n} ${plural(n, 'tile', 'tiles')}, a quarter more`,
};

export const WATER_GUIDE = {
  late: 'It is too late for a new family to settle before the count.',
  undo: 'If you removed a home, try Undo.',
  earlier: 'Look for an earlier save.',
  building: 'The carters can take orders when the builders finish.',
  wait: 'Wait for the Granary.',
  closed: 'The carters need a working granary and a road to the gate.',
  start: 'Choose Go on at the Granary.',
  street: 'Use Street to join the Granary to the gate.',
  workers: 'Choose Pause at another workplace to free hands.',
  carts: 'Watch Grain for the count in the dry Granary.',
  sale: 'Turn off Sell to Cortona before buying grain.',
  reserve: 'Keep 5 loads dry. Watch Grain for the count in the dry Granary.',
  first: 'Keep the grain dry until the middle of November.',
  bill: 'The river has reached the doors. We pay for repairs in December.',
  hold: 'Put coins aside for repairs.',
  beds: (short: number) =>
    `We need ${short} more ${plural(short, 'hand', 'hands')} to move the beds in the middle of November. Open Fire risk to find the low homes.`,
  pause: 'Open Your house. Choose Pause to free hands.',
  ready: 'The neighbours have enough hands to move the beds in the middle of November.',
  keep: 'Keep those hands free.',
  again: 'Open Your house. Choose Go on.',
};

export const WATER_LINE = {
  atRisk: 'Grain at risk',
  dry: 'Grain for the count',
  short: 'Extra hands for town',
  excluded: 'Grain here does not count',
  seasons: 'Two November floods',
  steps: (bill: number) =>
    `The bottom step has gone under. The next one was dry this morning. Allow ${coins(bill)} for repairs.`,
  ground:
    'Water comes here twice. Move grain uphill before the middle of November. In the second year leave hands free to carry beds.',
  guide: [
    'Open Fire risk. A wave over a roof means at least one corner stands on low ground. Each low granary loses up to 1 load of grain the first November and all loose grain the second. Grain promised to a cart stays dry.',
    'Set Grain to Clears out below and Fetches above. Only whole loads in open dry granaries with a cart road to the gate count. Leave hands to work there.',
    'The second November takes 8 free hands for each low home. Keep the boat and Labeo can clear 2 homes himself. Choose Pause at Your house to free its workers. The neighbours move the beds. Choose Go on after the water reaches the doors. Wet beds can cost 4 months before a home settles again.',
    'Once the water reaches the doors, Undo cannot bring back a low granary or a home that missed the move. The repair bill also settles earlier removals on low ground.',
    'The river comes even when the chest is low. In December repairs take at most a quarter of the coins in it.',
  ],
  tide(small: boolean, lost: number, doors: number, wet: number, boat: boolean) {
    const grain = lost ? `Grain spoiled, ${exactLoads(lost)}.` : 'All the grain stayed dry.';
    if (small) return `Water up to Labeo’s ankles. ${grain} He can still see the cut.`;
    if (wet)
      return `${grain} Low homes cleared, ${doors - wet} of ${doors}. The rest must settle again. Everybody is safe.`;
    if (!doors) return `${grain} No beds to move. Labeo went up to tell Laeta.`;
    const street = boat
      ? 'Labeo rowed a bed down your street. Laeta sat up in it to give directions.'
      : 'The neighbours carried the beds uphill. Laeta followed in her chair.';
    return `${grain} Low homes cleared, ${doors}. ${street}`;
  },
};

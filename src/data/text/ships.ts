// Words about the shipyard and the ships of the town. They follow docs/voice/tone-of-voice.md.
import type { HullKind } from '../hulls';
import { plural } from './format';

export const SHIP_NAMES: Record<HullKind, string> = {
  boat: 'Fishing boat',
  barge: 'Barge',
  coaster: 'Coaster',
  guardboat: 'Guard boat',
  liburna: 'Liburna',
  trireme: 'Trireme',
};
/** What one gets from her, on the button of the order. */
export const SHIP_GIVES: Record<HullKind, string> = {
  boat: 'A third boat for a landing',
  barge: 'Carries 4 loads for us',
  coaster: 'Carries 8 loads for us',
  guardboat: 'Eleven serve: eight row, one steers, two have spears',
  liburna: 'Twelve row, four spears fight',
  trireme: 'Eighteen row, eight spears fight',
};
export const STEP_NAMES: Record<string, string> = {
  keel: 'Keel',
  planks: 'Planks',
  ribs: 'Ribs and nails',
  pitch: 'Pitch',
  launch: 'Launch',
  mast: 'Mast and sail',
  ram: 'Ram',
  oars: 'Oars and benches',
  mend: 'Mending',
};
/** The ships of war, in the panel of their shed and on the page Defence. */
export const FLEET_WORDS = {
  title: 'Ships of war',
  empty: 'Three dry bays, and no ship in them. A shipyard builds one.',
  /** What she waits for, or how she lies there. */
  waits: {
    shed: 'She has no shed, and lies on the bank',
    paused: 'You told her shed to stop',
    yard: 'In the yard',
    broken: 'She stays in her shed until the yard mends her',
    old: 'Too old on the day of the raid',
    marines: (spears: number) => `Needs ${spears} spears on board`,
    rowers: 'All hands are at other work',
  },
  ready: 'Dry, and ready to go out',
  guard: 'On guard from April to October',
  /** Beside the switch. */
  setGuard: 'On guard',
  costs: (hands: number) => `${hands} hands serve on her from April to October, and are paid`,
  /** A band of spears: where it serves, and the button for the other place. */
  aboard: 'On the ships',
  setAboard: 'Send on board',
  setAshore: 'Back to land',
  noShips: 'No ship is ready',
  landings: 'Landings at the water',
};
/** He said that our ships go out, and they cannot. "short" stands in a table, and "long" after the sentence of SAIL_WORDS. */
export const SAIL_WORDS = {
  fails: 'No ship of ours can meet the boats.',
  /** Beside the answer itself. */
  off: 'This does not hold now.',
};
export const SAIL_STOPS = {
  paused: { short: 'Shed told to stop', long: () => 'You told their shed to stop' },
  shed: { short: 'No shed', long: () => 'Their shed is gone. Build another one at the water' },
  rowers: { short: 'No free hands', long: () => 'All hands are at other work. Free some of them' },
  marines: {
    short: 'No spears on board',
    long: (spears: number) => `They need ${spears} spears on board. Send a band`,
  },
  broken: { short: 'In need of the yard', long: () => 'They have holes, and wait for the shipyard' },
  old: { short: 'Too old by then', long: () => 'They will be too old on that day. Choose another answer' },
  water: {
    short: 'No open water',
    long: () => 'No quay or landing has open water before it',
  },
} satisfies Record<string, { short: string; long: (spears: number) => string }>;
export const SHIP_WORDS = {
  site: 'The yard is not ready yet',
  busy: 'There is a hull on the stocks',
  noSea: 'She needs a way to the sea',
  yardAtSea: 'Only a yard at the sea or at a wide river can build her',
  pool: 'No boat can leave this pool',
  enough: 'The quay has no room for one more',
  noLanding: 'No landing here waits for a boat',
  noQuay: 'She needs a working quay on this water',
  coins: 'Not enough coins',
  noOrder: 'Nobody has ordered a hull',
  peace: 'Only a town that knows raids builds her',
  onlyWars: 'Only a town that chose Wars builds her',
  onlySea: 'Only a yard at the sea can build her',
  noBronze: 'Her ram needs bronze, and nobody brings any',
  noShed: 'She needs a free bay in a ship shed on this water',
  fleetFull: 'Six ships are enough for this town',
  waits: (month: string) => `The launch waits for ${month}`,

  title: 'Our ships',
  build: 'Build',
  step: (at: number, of: number, name: string) => `Step ${at} of ${of}: ${name.toLowerCase()}`,
  mending: (name: string) => `${name} on the stocks, to be mended`,
  crew: (n: number) => `${n} ${plural(n, 'hand', 'hands')} at sea`,
  october: 'Sails in October',
  /** Beside the switch. */
  storm: 'A storm can cost half the cargo',
  safe: 'No storm takes her cargo now',
  sound: (until: string) => `Sound until ${until}`,
  leaks: 'She leaks. The yard mends her in winter',
  torn: 'She has no sail. The yard needs cloth',
  rests: 'She stays on the bank until she is mended',
  onStocks: 'In the yard',
  away: 'At sea',
  /** There is no room to show her beside her quay. */
  outOfSight: 'Round the bend. The quay has no room',

  news: {
    launch: {
      boat: 'A new boat is in the water. The fisher sat in it until it was dark.',
      barge: 'Our barge floats. Three people jumped on her, to be sure.',
      coaster: 'Our ship floats. She leans a little to the left.',
      guardboat: 'The guard boat is in the water. Six people already blame each other for the splashing.',
      liburna: 'The liburna went down the ways before I had my brush wet. She is fast.',
      trireme: 'The trireme floats. The whole town pushed, and nobody will row for a week.',
    } satisfies Record<HullKind, string>,
    leaks: (name: string) => `${name}: water in her every morning. The yard should look at her this winter.`,
    storm: 'Our ship came into a storm. Half of the cargo is in the sea. Everybody is home.',
  },
};

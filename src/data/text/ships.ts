// Words about the shipyard and the ships of the town. They follow docs/voice/tone-of-voice.md.
import type { HullKind } from '../hulls';
import { plural } from './format';

export const SHIP_NAMES: Record<HullKind, string> = {
  boat: 'Fishing boat',
  barge: 'Barge',
  coaster: 'Coaster',
};
/** What one gets from her, on the button of the order. */
export const SHIP_GIVES: Record<HullKind, string> = {
  boat: 'A third boat for a landing',
  barge: 'Carries 4 loads for us',
  coaster: 'Carries 8 loads for us',
};
export const STEP_NAMES: Record<string, string> = {
  keel: 'Keel',
  planks: 'Planks',
  ribs: 'Ribs and nails',
  pitch: 'Pitch',
  launch: 'Launch',
  mast: 'Mast and sail',
  mend: 'Mending',
};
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
    } satisfies Record<HullKind, string>,
    leaks: (name: string) => `${name}: water in her every morning. The yard should look at her this winter.`,
    storm: 'Our ship came into a storm. Half of the cargo is in the sea. Everybody is home.',
  },
};

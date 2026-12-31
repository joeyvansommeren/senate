import { number, plural } from './format';

/** The words of the gold washers at Comum. */
export const GOLD_WORDS = {
  /** Why nobody washes now. */
  rest: 'The water is low again in November',
  poor: 'Little gold is left. Each flood brings a little',
  noHands: 'Nobody has time to wash',
  atStone: 'The quarry has the free hands this winter',
  road: 'Join the hut to the homes by street',
  /** The rows of the panel. */
  hands: 'Free winter hands',
  sand: 'Gold in the sand',
  left: (left: number, full: number) => `${number(left)} of ${number(full)} coins`,
  brings: 'Full winter',
  winter: (coins: number, wages: number) => `${number(coins)} coins, wages ${number(wages)}`,
  nothing: 'They stay at home',
  fish: 'Fish below',
  half: 'Half while the water is brown',
  /** Who gets the free hands of the winter. */
  first: 'Winter hands go first to',
  gold: 'Gold',
  stone: 'Stone',
  /** On the panel of a landing below. */
  brown: 'The water is brown from the gold washers. Half the fish stay away.',
  /** Before he places the hut. */
  offer: (coins: number, landings: number) =>
    `About ${number(coins)} coins with eight hands.${landings ? ` ${number(landings)} ${plural(landings, 'landing', 'landings')} below would lose half the fish.` : ''}`,
  spoils: 'No aqueduct could use the spring below.',
};

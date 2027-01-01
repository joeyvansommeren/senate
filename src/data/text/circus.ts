// The words of the race day. How they must sound stands in docs/voice/tone-of-voice.md.
import type { Colour, Tale } from '../circus';

export const COLOUR_NAMES: Record<Colour, string> = {
  red: 'Red',
  white: 'White',
  blue: 'Blue',
  green: 'Green',
};
/** The sides of a town without named districts, as the map lies: +y, -x, -y, +x. */
export const SIDE_NAMES = ['South side', 'West side', 'North side', 'East side'];
export const CIRCUS_WORDS = {
  day: 'Race day, 15 November',
  when: 'This year',
  on: 'Races',
  off: 'No races this year',
  onSays: (coins: number) => `They cost ${coins} coins on the day.`,
  offSays: 'Nobody pays, and nobody is angry.',
  /** The great circus has houses of the colours, and they live from the guests. */
  offPaid: 'Nobody pays. From December on the houses of the colours have no work.',
  country: (guests: number, stalls: number) =>
    `${guests} country people come and buy in our shops.${stalls ? ` Who sells and sleeps below pays ${stalls} coins.` : ''}`,
  paid: (people: number) =>
    `The houses of the colours have paid work for ${people} people. The guests pay them.`,
  noPay: 'The houses of the colours wait for the next races. Until then they have no work.',
  sales: (coins: number) => `Guests left ${coins} coins in the shops.`,
  guests: (town: string) => `Guests from ${town}`,
  /** Who sits, who stands, and who comes from elsewhere. */
  seats: 'Has seats',
  bank: 'Stands on the bank',
  visitors: 'Drives for a free colour',
  last: (who: string, homes: number) =>
    `${who} won last. ${homes} ${homes === 1 ? 'home' : 'homes'} went to see it.`,
  /** Homes that would remember the day, if it were today. */
  reach: (homes: number, all: number) => `${homes} of ${all} homes would remember the day now.`,
  remembers: 'They still talk about the race day, and bear trouble a month longer.',
};
/** The sign writer. "who" is a side of the town or a town of guests. */
export const RACE_NEWS = {
  onFoot: (colour: Colour, who: string) =>
    `Race day, on foot. ${COLOUR_NAMES[colour]} won, for ${who}. The second one says he was looking at his mother.`,
  /** By what one saw: see taleOf(). */
  teams: {
    leads: (colour: Colour, who: string) =>
      `Seven laps, and ${COLOUR_NAMES[colour]} was in front for most of them. It won, for ${who}. I painted the name before the dust came down.`,
    comeback: (colour: Colour, who: string) =>
      `${COLOUR_NAMES[colour]} was last until the sixth dolphin, and first at the seventh. ${who} sang all night.`,
    outside: (colour: Colour, who: string) =>
      `For six laps two teams looked only at each other. ${COLOUR_NAMES[colour]} went past them both, for ${who}.`,
  } satisfies Record<Tale, (colour: Colour, who: string) => string>,
  /** The great circus, when guests have bought in the shops. */
  great: [
    (colour: Colour, who: string, coins: number) =>
      `Eight teams, and ${COLOUR_NAMES[colour]} won, for ${who}. Country people left ${coins} coins in our shops and hay in every street.`,
    (colour: Colour, who: string, coins: number) =>
      `${COLOUR_NAMES[colour]} won, for ${who}. I heard it at home with the door shut. Guests bought for ${coins} coins.`,
    (colour: Colour, who: string, coins: number) =>
      `Two teams in ${COLOUR_NAMES[colour].toLowerCase()} came in first and last, for ${who}. The guests spent ${coins} coins.`,
  ],
  poor: 'No races this year. The chest is too low for hay. Four boys ran round the track instead.',
};

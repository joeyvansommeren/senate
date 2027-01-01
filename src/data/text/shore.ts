// Words about the weir, the people who wade, oysters, salt pans and fish sauce. They follow docs/voice/tone-of-voice.md.
import { number, plural } from './format';

export const SHORE_WORDS = {
  rests: {
    shorehut: 'Nobody gathers shells in July and August',
    weir: 'The traps go in when the eels run, in September',
    pans: 'The pans lie full of rain until April',
    landing: '',
  } as Record<string, string>,
  leaves: 'Half of it is gone. They wait until more has grown',
  young: 'The oysters are still small',
  noHut: 'The people of the hut must be there',
  noRoom: 'The hut has no room for so many',

  here: (kind: 'fish' | 'shells') => (kind === 'fish' ? 'Fish in this water' : 'Shells in this water'),
  much: ['Almost none', 'Few', 'Enough', 'Plenty'],
  takes: {
    ask: 'How much do they take?',
    leave: { name: 'Leave enough', gives: 'They stop when half is gone.' },
    all: { name: 'Take what is there', gives: 'More for two years, then less and less.' },
  },
  bed: {
    grows: (months: number) => `Full in ${months} ${months === 1 ? 'month' : 'months'}`,
    full: 'Full. The large ones go to the hut each winter',
    all: (units: number) => `Take all ${units}`,
    after: 'Then it is bare for a year and a half.',
  },
  beds: 'Oyster beds',
  year: (units: number, good: string, first: string, last: string) =>
    `${units} ${good} a year, from ${first} to ${last}.`,
  salted: 'Salt keeps the fish',
};
/** With a landing in the hand: at the edge of the screen when no good bank is in sight, and after the reason why it cannot stand here. */
export const FISH_WORDS = {
  way: (tiles: number) => `A good bank, ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} away`,
  nearest: (why: string, tiles: number) =>
    `${why}. A good bank is ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} away`,
};
/** At the edge of the screen, with a port or a yard in the hand. */
export const COAST_WORDS = {
  way: (tiles: number) => `Good water, ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} away`,
};

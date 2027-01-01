// Words about ore, the ironworks and the mine. They follow docs/voice/tone-of-voice.md. Nobody jokes about who works there.

import type { IronAct } from '../../sim/ironworks';
import type { OreKind } from '../iron';
import { number, plural } from './format';

export const IRON_WORDS = {
  ore: { beach: 'Black sand', hill: 'Red hill', tunnel: 'Black rock' } as Record<OreKind, string>,
  way: (tiles: number) => `Ore, ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} away`,
  left: 'Ore here',
  loads: (loads: number) =>
    loads < 1 ? 'Less than a load' : `${Math.floor(loads)} ${loads < 2 ? 'load' : 'loads'}`,
  comes: 'The storms bring more each winter',
  none: 'Nothing is left',
  burns: 'Burns in a year',
  wood: (loads: number) => `${loads} loads of wood`,
  year: (loads: number) => `Up to ${loads} loads of iron a year.`,
  /** Before he places it. */
  offer: (loads: number, wood: number) => `Up to ${loads} loads a year. Burns ${wood} of wood`,
  red: (landings: number) =>
    landings
      ? 'The brook will run red, and the landing below gets less fish'
      : 'The brook below will run red',
  redFish: 'Red water comes down to these fish. A quarter of them stays away.',
  empty: {
    beach: 'The beach is raked bare. The next storms bring more',
    hill: 'The ore here is gone',
  },
  props: 'We do not go in without new timber',
  acts: {
    drain: { button: 'Lay a drain', says: 'The water is at our knees. We bring a fifth less.' },
    deeper: { button: 'Follow it down', says: 'The vein is thin. There is more below, and it takes longer.' },
    close: { button: 'Close the mouth', says: 'We hit the wall now, and hear only the wall.' },
  } satisfies Record<IronAct, { button: string; says: string }>,
  closed: 'We put boards before the mouth. The bats have it.',
  news: {
    water: 'Water stands in the tunnel. They work on in it, and bring less.',
    thin: 'The vein in the tunnel is as thin as a finger. They ask if they should follow it down.',
    empty: 'The last ore came out today. They swept the furnace, for no reason.',
  },
};

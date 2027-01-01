// The words of a giant before it begins: in the panel of the small work, and beside the tool.
import { GIANT, type Great } from '../greatWorks';
import { number } from './format';

export const GIANT_WORDS = {
  grow: (name: string) => `Begin ${name.replace(/^The/, 'the')}`,
  grows: (name: string) => `${name} can grow round it, and its day goes on in all the years.`,
  /** Only then a town has a chance to end it. */
  advice: `Begin with ${number(GIANT.chest)} coins, and two makers each of stone and of bricks.`,
  places: 'It counts for two great works, and its coins never come back. Nobody will ask about them.',
  /** What stands in its way. */
  ground: {
    outside: 'The edge of the map is too near for it',
    building: 'Buildings stand on its ground',
    field: 'Fields lie on its ground',
    garden: 'Gardens or ditches lie on its ground',
    slope: 'Its ground rises more than one step',
    terrain: 'Water or rock lies on its ground',
    streets: 'The town needs a street that lies on its ground',
  },
  noStreet: 'Needs a street at its edge',
  /** Beside the tool of the small work. */
  fits: (name: string) => `There is room for ${name.replace(/^The/, 'the')} round it, later`,
  fitsNot: (name: string) => `No room for ${name.replace(/^The/, 'the')} round it`,
};
/** What grows, in one line. */
export const GIANT_GIVES: Partial<Record<Great, string>> = {
  colosseum: 'Every town that we trade with comes on 1 May, and not one.',
  greatCircus: 'Below its seats people find paid work, all year.',
};

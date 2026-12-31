import type { Kind } from '../../sim/types';
import { familyName } from '../families';
import { PATRON, TOWN_SHARE } from '../patron';
import { BUILDING_NAMES } from './rules';

const place = (kind: Kind) => BUILDING_NAMES[kind].toLowerCase();
export const PATRON_WORDS = {
  landNews: (name: number) => `The ${familyName(name)} ask for land beside a street.`,
  walkNews: (name: number, kind: Kind) =>
    `The ${familyName(name)} offer to help with a covered walk at the ${place(kind)}.`,
  built: (name: number, kind: Kind) =>
    `The walk at the ${place(kind)} bears the name of the ${familyName(name)}.`,
  land: (name: number) => `A house for the ${familyName(name)}`,
  site: 'They ask once for 4 × 4 tiles by a street. The house pays no tax.',
  terms: 'They build it. Our carts bring one load each of wine and oil every year.',
  gift: `They may pay ${PATRON.share} coins towards a covered walk. We pay ${TOWN_SHARE} to reach more homes.`,
  choose: 'Choose land',
  refuseLand: 'Keep the land',
  walk: (kind: Kind) => `A covered walk at the ${place(kind)}`,
  price: (name: number) =>
    `The ${familyName(name)} offer ${PATRON.share} of the ${PATRON.price} coins. Their name goes over the door.`,
  effect: (n: number) =>
    `${n === 1 ? 'One more home comes' : `${n} more homes come`} within reach. The ${PATRON.steps} extra steps add no room.`,
  changed: 'The walk would reach no new homes today.',
  wait: 'After either answer they wait at least 3 years.',
  pay: `Pay ${TOWN_SHARE} coins`,
  short: (n: number) => `We need ${n} more ${n === 1 ? 'coin' : 'coins'}.`,
  no: 'No, thank you',
  see: (kind: Kind) => `Show ${place(kind)}`,
  homes: 'Show homes',
  waiting: 'Waiting for wine and oil',
  wine: 'Waiting for wine',
  oil: 'Waiting for oil',
  supplied: 'The table is laid',
  next: (n: number) => `They may ask again in ${n === 1 ? 'one month' : `${n} months`}.`,
  ready: 'They look for a place where a longer walk would help.',
  asked: 'They have offered to pay for part of a walk.',
  plaque: (name: number) => `Covered walk of the ${familyName(name)}`,
  reach: (steps: number, n: number) =>
    `Up to ${steps} steps. ${n === 1 ? '1 home uses' : `${n || 'No'} homes use`} the extra ${PATRON.steps} steps today.`,
};

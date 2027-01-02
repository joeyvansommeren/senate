// Words about the inn at the gate, the port, and those who come there. They follow docs/voice/tone-of-voice.md.
import type { GuestPartner } from '../../sim/types';
import type { Dues } from '../posts';

/** By the ids in data/posts.ts: what the stage is called, and what the town gets from it. */
export const POST_STAGE_WORDS: Record<string, { name: string; gives: string }> = {
  portPier: { name: 'Pier', gives: 'Ships can moor. Somebody new comes over the water.' },
  portStore: {
    name: 'Warehouse',
    gives: 'Room for 12 loads of each good. In winter it fills for the first ships.',
  },
  portCrane: { name: 'Crane', gives: 'Two loads more on each ship.' },
  portOffice: { name: 'Harbour office', gives: 'Somebody counts, and the town asks 3 coins on each load.' },
  portWall: { name: 'Breakwater', gives: 'Ships also in March and November. No storm takes our cargo.' },
  innYard: { name: 'Inn and yard', gives: 'Traders stop here, and one new partner comes by land.' },
  innStable: { name: 'Stable', gives: 'Traders by land bring two carts, 4 loads each time.' },
  innScales: { name: 'Weigh house', gives: 'A second new partner comes by land.' },
};
/** A town that has only a river: the same work in a small form. */
export const WHARF_WORDS = {
  name: 'River wharf',
  stages: {
    portPier: { name: 'Stage and shed', gives: 'Barges can moor. Somebody new comes over the water.' },
    portStore: {
      name: 'Store',
      gives: 'Room for 12 loads of each good. In winter it fills for the first barges.',
    },
    portCrane: {
      name: 'Crane and scales',
      gives: 'Two loads more on each barge. Somebody counts, and the town asks 3 coins on each load.',
    },
  } as Record<string, { name: string; gives: string }>,
  /** At a port from before, whose scales stand in the office. */
  oldCrane: { name: 'Small crane', gives: 'Two loads more on each barge.' },
  open: 'Barges moor here. Our carts bring what they buy.',
  one: 'The town has a wharf already',
  dry: 'A wharf stands on dry ground',
};
export const SCALES_QUESTION = {
  ask: 'Whose scales stand at the door?',
  answers: {
    ours: { name: 'Ours', gives: 'The town may ask dues here.' },
    theirs: { name: 'Theirs', gives: 'Each partner by land takes 2 loads a year more of one good.' },
  },
};

export const POST_WORDS = {
  waits: {
    inn: 'He comes only to the inn at the gate',
    port: 'She comes only to a port that is open',
    season: 'Ships come from April to October',
    grain: 'The grain ship comes in June and in August',
  },
  comes: (name: string) => `Somebody from ${name} looked at our door, and will come back.`,
  news: {
    volaterrae: 'A man from Volaterrae slept at the inn. He counted our plates before he paid for the bed.',
    perusia: 'Perusia sends wool now, and a driver who sings.',
    luca: 'Luca wants our wool. Their mules know the way already.',
    bononia: 'Bononia came over the mountains with pork. The mule went first.',
    ticinum: 'Ticinum found our inn. He says the soup alone was worth the road.',
    bergomum: 'Bergomum brings wool from its hills. The dogs came too.',
    puteoli: 'A ship from Puteoli lies at our pier. All of us had something to do there today.',
    massilia: 'Massilia sends a ship. They speak Greek to the crane.',
    utica: 'A ship from Utica will come. It has more grain than we have jars.',
    florentia: 'Florentia sends its barge to our port. It is the first one that did not ask for the way.',
    raetia: 'A boat of the Raeti lies at our pier. My grandfather ran from them. I sold them plates.',
  } satisfies Record<GuestPartner, string>,

  open: 'Traders stop here. Our carts bring what they buy.',
  port: 'Ships moor here. Our carts bring what they buy.',
  shelves: 'In the warehouse',
  room: (loads: number) => `Room for ${loads} loads of each good`,
  empty: 'Nothing waits here now',
  who: 'Who comes',
  now: 'This month',
  next: (month: string) => `From ${month}`,
  away: 'Not now',
  carries: (loads: number) => `${loads} loads`,

  dues: 'Dues on each load',
  duesOf: {
    none: { name: 'None', says: 'They take a tenth more.' },
    usual: { name: 'Usual', says: '3 coins.' },
    heavy: { name: 'Heavy', says: '6 coins. They take a quarter less.' },
  } satisfies Record<Dues, { name: string; says: string }>,

  pedlar: {
    news: (good: string, coins: number) =>
      `A pedlar sits in our street. Half a load of ${good}, ${coins} coins.`,
    /** In his own panel, above the button. */
    basket: (good: string) => `In his basket: half a load of ${good}.`,
    buy: (coins: number) => `Buy for ${coins}`,
    no: 'Not today',
    /** Why the button is off. */
    poor: 'He gives no credit.',
    full: 'No place here takes it now.',
    title: 'A pedlar',
  },
};

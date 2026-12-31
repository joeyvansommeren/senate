// The two episodes in one town, then the journeys to other maps.
import { BOOKS } from '../scenarios';
import { EPISODE_NAMES } from '../text';
import { AFTER_WORDS, CARD_TEXTS, END_WORDS, MORE_PLATES } from '../text/story';
import { DEBT, EVENTS_ONE, FIRST_TOOLS, GOAL_LIST_ONE, GOALS_ONE, ONE, STEPS_ONE, WEDDING_GOAL } from './one';
import type { EpisodeDef } from './script';
import {
  BASICS,
  COUNT_MONTH,
  EVENTS_ALWAYS,
  EVENTS_TWO,
  GOAL_LIST_TWO,
  GOALS_TWO,
  HARVEST_MONTH,
  ORDER,
  SPRING_TOOLS,
  STEPS_TWO,
  TWO,
} from './two';

const { you: youOne, ...endOne } = END_WORDS[1];
const { you: youTwo, ...endTwo } = END_WORDS[2];

/** By their number in the saves. */
export const EPISODES: Record<number, EpisodeDef> = {
  1: {
    id: 'episode-1',
    number: 1,
    name: EPISODE_NAMES[1],
    map: 'arretium',
    mode: 'story',
    start: ONE,
    cards: CARD_TEXTS[1],
    goals: [...GOAL_LIST_ONE, WEDDING_GOAL],
    events: [...EVENTS_ALWAYS, ...EVENTS_ONE],
    steps: [...STEPS_ONE],
    done: [],
    firstTools: FIRST_TOOLS,
    closed: ['conduit'],
    debt: DEBT,
    cracks: true,
    hasGift: true,
    hasFields: false,
    house: 1,
    improvesHouse: true,
    bestHomes: 1,
    holds: [
      { hint: 'plots', measure: 'plainPeople', of: GOALS_ONE.plainPeople },
      { hint: 'kiln', measure: 'potteryLoads', of: GOALS_ONE.potteryLoads },
    ],
    words: {
      plates: MORE_PLATES[1],
      after: AFTER_WORDS[1],
      end: {
        ...endOne,
        you: [
          { done: ['debt'], say: youOne.debt },
          { done: ['settled'], say: youOne.settled },
          { done: [], say: youOne.else },
        ],
      },
    },
    numbers: [{ id: 'months', less: true }, { id: 'people' }, { id: 'coins' }],
  },
  2: {
    id: 'episode-2',
    number: 2,
    name: EPISODE_NAMES[2],
    map: 'arretium',
    mode: 'story',
    start: TWO,
    after: 1,
    cards: CARD_TEXTS[2],
    goals: [...GOAL_LIST_TWO],
    events: [...EVENTS_ALWAYS, ...EVENTS_TWO],
    // The first buildings of episode 1 stay in the list, so that the guide sees when one is gone.
    steps: [...STEPS_ONE.filter(({ id }) => (BASICS as readonly string[]).includes(id)), ...STEPS_TWO],
    done: BASICS,
    firstTools: SPRING_TOOLS,
    // The first Decent home opens the temple.
    soon: { tool: 'temple', measure: 'decentHomes' },
    closed: [],
    order: ORDER,
    counts: { month: COUNT_MONTH, harvest: HARVEST_MONTH, foodMonths: GOALS_TWO.foodMonths },
    cracks: false,
    hasGift: false,
    hasFields: true,
    house: 3,
    improvesHouse: false,
    bestHomes: 2,
    holds: [
      // The town lives on credit, and one kiln hardly fills the pottery shops.
      { hint: 'kiln', measure: 'kilns', of: 2, onCredit: true },
      { hint: 'plots', measure: 'people', of: GOALS_TWO.people },
      { hint: 'temple', measure: 'templeStages', of: GOALS_TWO.templeStage },
      { hint: 'farm', measure: 'foodMonths', of: GOALS_TWO.foodMonths },
    ],
    words: {
      plates: MORE_PLATES[2],
      after: AFTER_WORDS[2],
      end: {
        ...endTwo,
        you: [
          { done: ['order', 'opening'], say: youTwo.both },
          { done: ['order'], say: youTwo.order },
          { done: ['opening'], say: youTwo.temple },
          { done: [], say: youTwo.else },
        ],
      },
    },
    numbers: [{ id: 'months', less: true }, { id: 'people' }, { id: 'food' }],
  },
};
export const HOME_EPISODES = Object.values(EPISODES);
/** A journey has its own town, but stands on the same road of plates. */
export const EPISODE_LIST = [
  ...HOME_EPISODES,
  ...BOOKS.flatMap((def) => (def.after ? [{ ...def, number: def.after + 1 }] : [])),
];
export const episodeOf = (number: number) => EPISODE_LIST.find((one) => one.number === number)!;
export const episodeAfter = (number: number) => EPISODE_LIST.find(({ after }) => after === number);

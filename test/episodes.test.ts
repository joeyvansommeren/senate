// An episode is data. These tests write a third one, and nothing else in the game knows its number.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { EPISODE_LIST, EPISODES, episodeAfter } from '../src/data/episodes';
import type { EpisodeDef } from '../src/data/episodes/script';
import { MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { loadTown, saveTown } from '../src/sim/save';
import { goals, guide, openingCard, report, tools } from '../src/sim/story';
import { Town } from '../src/sim/town';

const THIRD: EpisodeDef = {
  ...EPISODES[2],
  id: 'episode-3',
  number: 3,
  name: 'A town with a door',
  after: 2,
  start: { ...EPISODES[2].start, year: -24, coins: 1800, grainLoads: 8 },
  cards: ['One.', 'Two.'],
  goals: [
    { id: 'settled', main: true, measure: 'settledHomes', of: 0 },
    { id: 'debt', main: false, measure: 'debtPaid', of: 1, until: 'debt' },
  ],
  debt: { coins: 700, months: 24 },
  order: undefined,
  counts: undefined,
};
beforeAll(() => {
  EPISODES[3] = THIRD;
});
afterAll(() => {
  delete EPISODES[3];
});
const readAll = (t: Town) => {
  while (openingCard(t)) t.nextCard();
};

test('a third episode goes on in the town, with its own date, debt, goals and end', () => {
  const t = new Town(MAPS[0]);
  t.startEpisode(2);
  readAll(t);
  expect(tools(t)).not.toContain('temple');
  t.startEpisode(3);
  expect(openingCard(t)).toMatchObject({ text: 'One.', of: 2 });
  readAll(t);
  expect(today(t)).toMatchObject({ month: 3, year: -24 });
  expect(t.state.money).toBe(1800);
  expect(t.state.story).toMatchObject({ episode: 3, order: null, debt: { coins: 700 } });
  // The tools of both episodes before are there.
  expect(tools(t)).toContain('kiln');
  expect(tools(t)).toContain('temple');
  expect(goals(t).map(({ id }) => id)).toEqual(['settled', 'debt']);
  expect(guide(t)).not.toBeNull();

  const again = loadTown(saveTown(t));
  expect(again.town?.state.story?.episode).toBe(3);

  // It ends as soon as its goals are met, and not on a day of the count.
  for (let i = 0; i < MONTH / 4; i++) t.step();
  expect(report(t)).toMatchObject({ episode: 3, title: THIRD.words.end.title });
});

test('a save of an episode that this game does not have is refused', () => {
  const t = new Town(MAPS[0]);
  t.state.story!.episode = 9;
  expect(loadTown(saveTown(t)).town).toBeNull();
});

test('the list is in order, each episode names its place in it, and the last one has no next', () => {
  for (const play of EPISODE_LIST) {
    const { number, after, map } = play;
    if ('moments' in play) expect(play.id).toBe(['the-mark', 'the-second-handle', 'the-poet'][number - 3]);
    else expect(EPISODES[number].id).toBe(`episode-${number}`);
    expect(MAPS.some(({ key }) => key === map)).toBe(true);
    if (after) expect(episodeAfter(after)?.number).toBe(number);
  }
  expect(episodeAfter(EPISODE_LIST.at(-1)!.number)).toBeUndefined();
});

// Farmhouses and ditches come with a new open town or an explicit scenario feature. Earlier books have the
// same game as before, to the last tick: each town here is played with the switches on and off.
import { expect, test } from 'bun:test';
import { HOME_EPISODES } from '../src/data/episodes';
import { MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { BOOKS } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { layFarm } from '../src/sim/fields';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { openingCard, tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { playFree } from './players/free';
import { during } from './switches';

const NEW_TOOLS = ['farmhouse', 'ditch', 'pump', 'fieldTrough'];
/** Plays the same town with the new land and without it, and gives what each player has at the end. */
function both(play: () => Town) {
  const [now, before] = [true, false].map((on) =>
    during({ fields: on, water: on, vines: on, brick: on, greatWorks: on }, () => {
      const t = play();
      return { save: saveTown(t), tools: tools(t), goods: t.rules.goods, water: t.rules.water };
    }),
  );
  expect(now).toEqual(before);
  expect(now.water).toBe(false);
  for (const tool of NEW_TOOLS) expect(now.tools as string[]).not.toContain(tool);
  return now;
}

for (const map of [VALLEY, RIVER_MOUTH])
  test(`${map.key}: an open town from an old save goes on as it was for two years`, () => {
    // From before the farmhouses, so from before the vines too.
    const old = during({ fields: false, water: false, vines: false, brick: false, greatWorks: false }, () => {
      const t = new Town(map, 'freePlay');
      playFree(t, 14, 1);
      return saveTown(t);
    });
    expect(saveTown(loadTown(old).town!)).toBe(old);
    const { tools: his, save } = both(() => {
      const t = loadTown(old).town!;
      playFree(t, 24, 1);
      expect(layFarm(t, 20, 20)).toBeNull();
      return t;
    });
    expect(his).toEqual(expect.arrayContaining(['farm', 'beans']));
    expect(save).not.toBe(old);
  });

test('a new open town has farmhouses, and an old one that is opened after it does not', () => {
  const fresh = new Town(VALLEY, 'freePlay');
  expect(tools(fresh)).toContain('farmhouse');
  expect(tools(fresh)).not.toContain('farm');
  expect(tools(loadTown(saveTown(fresh)).town!)).toContain('farmhouse');
});

test('a save with a building that the game does not know stays closed, in a town of any kind', () => {
  // The kitchen garden was never open to a player: see the farmhouses.
  for (const fields of [true, false]) {
    const text = during({ fields }, () => saveTown(new Town(VALLEY, 'freePlay')));
    const forged = JSON.parse(text);
    forged.state.blds.push({
      ...forged.state.blds[0],
      id: forged.state.next++,
      kind: 'kitchenGarden',
      x: 30,
      y: 30,
    });
    expect(loadTown(JSON.stringify(forged)).town).toBeNull();
    expect(loadTown(text).town).not.toBeNull();
  }
});

for (const def of BOOKS.filter((s) => !s.features?.includes('vines') && !s.features?.includes('beer')))
  test(`scenario ${def.id} is the same town with the same tools for a year`, () => {
    both(() => {
      const { town: t } = buildScenario(def);
      while (openingCard(t)) t.nextCard();
      for (let i = 0; i < 12 * MONTH; i++) t.step();
      return t;
    });
  });

for (const { number } of HOME_EPISODES)
  test(`episode ${number} is the same town with the same tools for a year`, () => {
    both(() => {
      const t = new Town(MAPS[0]);
      if (number > 1) t.startEpisode(number);
      while (openingCard(t)) t.nextCard();
      for (let i = 0; i < 12 * MONTH; i++) t.step();
      return t;
    });
  });

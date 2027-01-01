// The years after 1 CE. The rules count in one line, and every text that a player reads leaves out the year 0.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { addScenario } from '../src/data/scenarios';
import { monthOf, readScenario } from '../src/data/scenarios/read';
import { dateName, yearName } from '../src/data/text';
import { LAND } from '../src/data/text/land';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { loadTown, saveTown } from '../src/sim/save';
import { scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { Town } from '../src/sim/town';

test('after December 1 BCE comes January 1 CE', () => {
  expect([-2, -1, 0, 1, 3].map(yearName)).toEqual(['2 BCE', '1 BCE', '1 CE', '2 CE', '4 CE']);
  expect(monthOf('January 1 CE')! - monthOf('December 1 BCE')!).toBe(1);
  expect(monthOf('March 4 CE')! - monthOf('March 27 BCE')!).toBe(30 * 12);
  for (const wrong of ['March 0 CE', 'March 0 BCE', 'March 4', 'March 4 AD'])
    expect(monthOf(wrong)).toBeUndefined();
  expect(LAND.youngTrees(5, 0)).toContain('May 1 CE');
});

test('a free town lives on into our era, and opens there', () => {
  const t = new Town(FREE_MAPS[0], 'freePlay');
  t.state.freePlay!.card = -1;
  // Nobody lives here, so only the calendar moves.
  const months = (27 * 12 - 3) * MONTH;
  t.state.tick = months;
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    const { month, year } = today(t);
    seen.push(dateName(String(month), year));
    for (let tick = 0; tick < MONTH; tick++) t.step();
  }
  expect(seen).toEqual(['12, 1 BCE', '1, 1 CE', '2, 1 CE', '3, 1 CE']);
  const again = loadTown(saveTown(t));
  expect(again.town && today(again.town)).toEqual(today(t));
});

test('a story can begin before our era and end in it', async () => {
  const text = await Bun.file('src/data/scenarios/creditor.yaml').text();
  const raw = Bun.YAML.parse(text) as Record<string, unknown>;
  const { def, problems } = readScenario({
    ...raw,
    id: 'two-eras',
    starts: 'November 1 BCE',
    ends: 'May 1 CE',
    moments: [{ id: 'new', when: { date: 'January 1 CE' }, says: 'I count again on {lastDay}.' }],
    goals: [{ id: 'loan', main: true, text: 'Pay back the loan', 'at least': { 'loan paid': 3500 } }],
    guide: [],
    won: { ...(raw.won as object), you: [] },
  });
  expect(problems).toEqual([]);
  expect(def!.months).toBe(6);
  addScenario(def!);
  const { town } = buildScenario(def!);
  town.state.freePlay!.card = -1;
  for (let i = 0; i < 6 * MONTH + 2 && !scenarioReport(town); i++) town.step();
  expect(
    town.state
      .freePlay!.wall.concat(town.state.freePlay!.queue)
      .some(({ text }) => text === 'I count again on 1 May 1 CE.'),
  ).toBe(true);
  expect(scenarioReport(town)?.isWon).toBe(false);
});

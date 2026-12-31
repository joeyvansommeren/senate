import { expect, test } from 'bun:test';
import { scenarioOf } from '../src/data/scenarios';
import { bookOf } from '../src/sim/scenario';
import { PLANS, playScenario } from './players/scenario';

const def = scenarioOf('the-second-handle');

for (const plan of PLANS[def.id])
  test(`at the first count, ${plan.name} ${plan.wins ? 'wins' : 'misses'}`, () => {
    const { town, report, log } = playScenario(def, plan);
    const book = bookOf(town)!;
    const early = plan.answers.offer === 'early';
    expect(town.month()).toBe(early ? 29 : 35);
    expect(report?.isWon, JSON.stringify([report?.goals, log, town.state.money])).toBe(plan.wins!);
    expect(book.state).toBe(plan.wins ? 'won' : 'open');
    for (const [letter, answer] of Object.entries(plan.answers))
      expect(book.answers).toContain(`${letter}/${answer}`);
    const fountains = town.state.blds.filter((b) => b.kind === 'fountain' && !b.site);
    if (plan.wins) {
      const ending = book.answers.find((answer) => answer.startsWith('cups/'))!;
      expect(report!.you).toBe(def.won.you.find((line) => line.when.chosen?.includes(ending))!.say);
      expect(book.told[book.answers.includes('terms/sell') ? 'baskets' : 'map']).toBe(27);
      if (early) expect(book.told.before).toBeUndefined();
      else expect(book.told.before).toBe(32);
      expect(fountains).toHaveLength(early ? 6 : plan.name === 'neighbours' ? 2 : 3);
      if (early) expect(book.result!.shortWalks).toBe(16);
      if (plan.byGuide) expect(log.filter((line) => line.endsWith(' fountain'))).toHaveLength(3);
    } else {
      expect(book.ends).toBe(town.month() + 12);
      if (plan.name === 'long walks')
        expect(report!.goals.filter((g) => g.main && g.state !== 'done').map((g) => g.id)).toEqual(['walk']);
    }
  });

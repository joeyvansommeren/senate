import { expect, test } from 'bun:test';
import { OFFERS } from '../src/data/freePlay';
import { FAESULAE, FREE_MAPS, VALLEY } from '../src/data/maps';
import { eatsBread } from '../src/sim/meals';
import { burnDown, ruinsOf } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import { sternOpening } from './players/guideReadings';
import { followForTenYears, guideRun, stewardRun } from './players/levels';
import { middleOf, starts, varied } from './players/starts';

/** These towns look for faults, and a busy Mac is none. */
const LONG = 60000;

/** A cart of grain can still arrive in a poor week, so two months below zero after the fifth year are fine. Of 108 guided towns on
 * Stern, twelve starts for each opening, six had more: these four openings had them, one or two of twelve each, and 8.5 months at
 * most. The middle of all twelve is 0 everywhere. So here three starts are played, and the middle one counts.
 *
 * Comum with sheep had a limit of 7 here, and was called a weak town. That was one unlucky half year, which all its draws shared.
 *
 * With the winter road the potter of the valley joins them: his first start has 8 months and 570 people in year ten, and the next two
 * have none and 860.
 *
 * The potter of Faesulae too, since prices move: he has 808 people on average from fourteen starts with prices that stand still, and
 * 815 with these. But one start in seven sits in debt for years, and before it was one in fourteen. The first one here is such a town,
 * and so five starts are played. */
const HANGS_ON_THE_START = [
  'arretium-open claypit',
  'arretium-open sheep',
  'comum claypit',
  'comum sheep',
  'river-mouth claypit',
  'faesulae claypit',
  // Of eight starts one owes four months, and the seven others owe none.
  'faesulae sheep',
];
const FIVE_STARTS = ['faesulae claypit'];

test(
  'a guided town that loses a granary to a fire builds it again, and owes nothing in year ten',
  () => {
    for (const start of [0, 2, 29, 33]) {
      const t = varied(new Town(FAESULAE, 'freePlay', 'stern'), start);
      // Which roof burns is chance, and another word of the guide gives another street. So here it is always the granary, in the fourth year.
      let burnt = 0;
      const { years } = followForTenYears(t, 2, () => {
        const granary = t.state.blds.find(({ kind, site }) => kind === 'granary' && !site);
        if (burnt || t.month() < 40 || !granary) return;
        burnDown(t, granary);
        burnt = t.month();
      });
      expect(burnt).toBe(40);
      expect(ruinsOf(t).some(({ kind }) => kind === 'granary')).toBe(false);
      // The bread arrives again, and not only the building. Without it no Decent home was left in the first three towns.
      const fine = t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.q >= 2 && eatsBread(b));
      expect([start, years[9].coins > 0, fine.length >= 8]).toEqual([start, true, true]);
    }
  },
  4 * LONG,
);

for (const map of FREE_MAPS) {
  for (const [offer, { tool }] of OFFERS[map.key].entries())
    test(
      `${map.key}, ${tool}: on stern the guide may lead into debt, and then the town pays it back`,
      () => {
        const { firstDecent, debt, lateDebt, years } = sternOpening(map, offer).level;
        // The guide asks for the wages of a year before it asks for work, so the hole is less deep than it was, and some towns have none.
        expect(debt).toBeLessThanOrEqual(400);
        expect(firstDecent).toBeGreaterThan(0);
        expect(firstDecent).toBeLessThanOrEqual(60);
        expect(years[4].coins).toBeGreaterThan(0);
        // The corner goes on with the next rank, so the town grows and the chest no longer only fills.
        const others = HANGS_ON_THE_START.includes(`${map.key} ${tool}`)
          ? starts(FIVE_STARTS.includes(`${map.key} ${tool}`) ? 5 : 3).slice(1)
          : [];
        const more = others.map((start) => guideRun(map, 'stern', offer, start));
        expect(middleOf([lateDebt, ...more.map((run) => run.lateDebt)])).toBeLessThanOrEqual(2);
        const lastYears = [years, ...more.map((run) => run.years)].map((all) => all[9].coins);
        expect(middleOf(lastYears)).toBeGreaterThan(0);
        // The middle alone hid towns that lost their only granary to a fire and never heard that they should build it again. So no
        // single town may sink either. The second one of Comum with sheep paid for a cart of grain just before, and owes 82.
        for (const coins of lastYears) expect(coins).toBeGreaterThan(-100);
        // With a silent corner they stayed at 300.
        const people = [years, ...more.map((run) => run.years)].map((all) => all[9].people);
        expect(middleOf(people)).toBeGreaterThanOrEqual(600);
      },
      4 * LONG,
    );

  for (const level of ['calm', 'roman', 'stern'] as const)
    test(
      `${map.key}, ${level}: the potter forgets to sell for three years`,
      () => {
        const { firstDecent, debt, years } = stewardRun(map, level, 'careless');
        expect(firstDecent).toBeGreaterThan(0);
        // This player builds nothing below 100 coins of debt. On stern a farmhouse with its seed leaves him 110 to 160 coins less
        // after the first year than the old farm, so that line comes just before his bakery, and he waits until he sells.
        // Who sells has his first Decent home in the same month as before, on all maps and levels: month 17 or 18.
        expect(firstDecent).toBeLessThanOrEqual(level === 'stern' && map !== VALLEY ? 42 : 24);
        if (level === 'calm') {
          expect(years[1].coins).toBeGreaterThan(0);
          // One town can have a poor autumn, so the middle of three starts counts. In nine starts he owes 61 to 157 coins at most in
          // the valley and at the lake, and 58 to 215 at the river mouth.
          const others = starts(3).slice(1);
          const debts = [debt, ...others.map((start) => stewardRun(map, level, 'careless', 3, start).debt)];
          expect(middleOf(debts)).toBeLessThan(200);
        } else {
          expect(years[1].coins).toBeLessThan(0);
          // The hole is real, and its depth is chance: at Faesulae on Roman three starts owed 175, 204 and 205 before the shops filled
          // a lack of grain with bread, and the first one owes 193 since.
          expect(debt).toBeGreaterThan(150);
        }
        expect(years[9].people).toBeGreaterThanOrEqual(550);
        expect(years[9].coins).toBeGreaterThan(0);
      },
      LONG,
    );
}

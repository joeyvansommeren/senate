// The homes of the fallen: the question, both answers, the coins each January, and the save.
import { expect, test } from 'bun:test';
import { PENSION } from '../../src/data/war/rules';
import { loadTown, saveTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import { warOf } from '../../src/sim/war/book';
import { answerPensions, payPensions, pensionAsks, pensionAt, pensionsNow } from '../../src/sim/war/pension';
import { live, warTown } from './war-town';

function withFallen(n = 2) {
  const { t, homes } = warTown();
  const plots = homes.filter((b) => b.kind === 'plot').slice(0, n);
  warOf(t)!.stone = plots.map(({ id }, i) => ({
    home: id,
    first: i,
    family: i,
    trade: 'store' as const,
    month: t.month(),
  }));
  return { t, plots };
}
const paidIn = (t: Town) => (t.state.coins?.raids ?? []).reduce((sum, n) => sum + n, 0);

test('the council asks once for all of them, and a no costs nothing', () => {
  const { t } = withFallen();
  expect(pensionAsks(t)).toHaveLength(2);
  answerPensions(t, false);
  expect(pensionAsks(t)).toHaveLength(0);
  const { money } = t.state;
  payPensions(t);
  expect(t.state.money).toBe(money);
});
test('a yes pays once a year, stays in the save, and ends after its years or with the home', () => {
  const { t, plots } = withFallen();
  answerPensions(t, true);
  expect(pensionsNow(t)).toBe(2);
  expect(pensionAt(t, plots[0].id)).toBeDefined();
  live(t, 12);
  expect(paidIn(t)).toBe(-2 * PENSION.coins);
  expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
  plots[0].live = false;
  expect(pensionsNow(t)).toBe(1);
  warOf(t)!.stone[1].month = t.month() - 12 * PENSION.years - 1;
  expect(pensionsNow(t)).toBe(0);
});
test('a town at peace pays no pension, and a wrong answer in a save takes only that name', () => {
  const { t } = withFallen();
  answerPensions(t, true);
  warOf(t)!.setting = 'peace';
  live(t, 13);
  expect(paidIn(t)).toBe(0);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.war.stone[0].pension = 'often';
  expect(warOf(loadTown(JSON.stringify(save)).town!)!.stone).toHaveLength(1);
});

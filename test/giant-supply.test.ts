// A giant waits for stone and bricks that only partners sell. Its panel says who brings each of them, and in which month.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GREAT } from '../src/data/greatWorks';
import { MONTH_NAMES, PARTNER_NAMES } from '../src/data/text/rules';
import { MONTH } from '../src/data/year';
import { lacksNow, restOf } from '../src/sim/greatWorks';
import { nextLoadOf } from '../src/sim/nextLoad';
import { setTrade } from '../src/sim/trade';
import { game } from '../src/ui/game';
import { supplyHtml } from '../src/ui/supply';
import { giantTown } from './giant-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

test('the panel names a partner and a month for each of the goods that are missing', () => {
  const { t, b } = giantTown();
  const before = game.town;
  game.town = t;
  expect(t.grow(b.id)).toBe('');
  delete b.work!.small;
  Object.assign(b.work!, { done: 1, running: true, ticksLeft: 1e5, got: {}, master: { here: true } });
  delete b.work!.bill;
  for (const store of t.state.blds) if (store.kind === 'store') store.stock = {};
  t.state.money = 60000;
  for (const partner of ['pisae', 'cortona'] as const)
    for (const good of ['stone', 'brick'] as const) setTrade(t, partner, good, { kind: 'buy', loads: 6 });
  // The traders of this month have come and gone.
  do t.step();
  while (t.state.tick % MONTH !== MONTH - 20 || t.state.walkers.some(({ trip }) => trip));
  const { goods } = GREAT.colosseum.stages[1];
  const rest = restOf(t, b)!;
  expect(rest.why).toBe('goods');
  const words = supplyHtml(lacksNow(b, rest.good!, rest.loads ?? 1));
  for (const good of ['stone', 'brick'] as const) {
    if ((b.work!.got[good] ?? 0) >= goods[good]!) continue;
    const next = (['pisae', 'cortona'] as const)
      .map((partner) => ({ partner, after: nextLoadOf(t, partner, good)?.after }))
      .filter(({ after }) => after !== undefined)
      .sort((one, other) => one.after! - other.after!)[0];
    const line = new RegExp(
      `${good} from ${PARTNER_NAMES[next.partner]}\\.[^<]*(${MONTH_NAMES.join('|')})`,
      'i',
    );
    expect(words).toMatch(line);
  }
  expect(goods.stone! + goods.brick!).toBe(16 * LOAD);
  game.town = before;
}, 60000);

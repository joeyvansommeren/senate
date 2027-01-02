// War and trade together: what a shut gate does to who brings and who fetches, what the page says of it, and what a hungry town gets.
import { expect, test } from 'bun:test';
import { LOAD } from '../../src/data/goods';
import { RANKS } from '../../src/data/rank';
import { addSaga } from '../../src/data/sagas';
import { AIM_WORDS } from '../../src/data/text/aims';
import { WAR_SETTINGS } from '../../src/data/text/war';
import { PARTNER_DEFS, partnersOf } from '../../src/data/trade';
import { PENSION } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import { aimsToChoose, chooseAim } from '../../src/sim/aim';
import { foodMonths } from '../../src/sim/goods';
import { incoming, nextLoadOf } from '../../src/sim/nextLoad';
import { paymentsAhead } from '../../src/sim/payments';
import { beginSaga } from '../../src/sim/saga';
import { saveTown } from '../../src/sim/save';
import { roomFor } from '../../src/sim/stores';
import type { Town } from '../../src/sim/town';
import { mostLoads, setTrade, underOrder } from '../../src/sim/trade';
import type { Good, Walker } from '../../src/sim/types';
import { beginLots } from '../../src/sim/war/armoury';
import { formBand } from '../../src/sim/war/bands';
import { mayChooseWar, newWarBook, warOf } from '../../src/sim/war/book';
import { answerRaid, sendRaid } from '../../src/sim/war/raids';
import { isShut, wallAt } from '../../src/sim/war/wallLine';
import { buildWalls, planGate, wallsOf } from '../../src/sim/war/walls';
import { waitWords } from '../../src/ui/supply';
import { checkSaga } from '../../tools/saga';
import { compareFuture } from '../law';
import { orderTown } from '../order-town';
import { standInPage } from '../page-view';
import { packedTowns } from '../released-towns';
import { during } from '../switches';
import { MAIN } from '../water-town';
import { close, read, until } from './ring';
import { readyTown, untilFight, warTown } from './war-town';

/** A closed town at the road of Pisae, with these orders. */
function walled(orders: [Good, number][], grain = 500) {
  const { t } = warTown();
  close(t);
  const [store] = t.state.blds.filter(({ kind }) => kind === 'store');
  const [granary] = t.state.blds.filter(({ kind }) => kind === 'granary');
  for (const good of ['stone', 'marble', 'bronze', 'brick'] as const)
    t.setOrder(store.id, good, { kind: 'takes', loads: 4 });
  // They want something. The house of the old master stands outside, and only it takes grain from a cart that finds the gate shut.
  store.stock = { wood: 60 };
  for (const b of t.state.blds) if (b.kind === 'family') b.stock = {};
  granary.stock = { grain };
  for (const [good, loads] of orders)
    expect([good, setTrade(t, 'pisae', good, { kind: 'buy', loads })]).toEqual([good, '']);
  return { t, store, granary };
}
/** They stand before the gate today, and it is shut. */
function shut(t: Town, men = 16) {
  sendRaid(t, 0, men);
  expect(answerRaid(t, 'shut')).toBe(true);
  expect(isShut(t)).toBe(true);
}
const cartsOf = (t: Town) => t.state.walkers.filter(({ trip }) => trip?.partner === 'pisae');
const goodsOf = (t: Town) => cartsOf(t).flatMap(({ trip }) => trip!.stops.map(({ good }) => good));
const comes = (t: Town) => until(t, () => t.state.tick % MONTH === PARTNER_DEFS.pisae.comes - 1);
const before = (t: Town, w: Walker) => w.path.slice(w.i + 1).some((tile) => wallAt(t, tile)?.kind === 'gate');

test('carts before a shut gate wait with all they bring, and nothing of it is promised twice', () => {
  const { t, store } = walled(
    [
      ['grain', 30],
      ['stone', 2],
    ],
    200,
  );
  comes(t);
  t.step();
  const carts = cartsOf(t);
  const what = () => carts.map(({ trip }) => trip!.stops.map(({ good, units }) => `${good} ${units}`).join());
  const brings = what();
  expect(brings).toEqual(['grain 40', `stone ${LOAD}`]);
  expect(carts.every((w) => before(t, w))).toBe(true);
  const [short, room, money] = [underOrder(t, 'pisae', 'stone'), roomFor(t, store, 'stone'), t.state.money];
  shut(t);
  // They walk to the gate, and there they stand.
  for (let i = 0; i < 150; i++) t.step();
  expect(isShut(t)).toBe(true);
  expect(cartsOf(t)).toEqual(carts);
  expect(what()).toEqual(brings);
  expect(underOrder(t, 'pisae', 'stone')).toBe(short);
  expect(roomFor(t, store, 'stone')).toBe(room);
  expect(t.state.freePlay!.trade.done.pisae.bought).toMatchObject({ grain: 40, stone: LOAD });
  expect(read(saveTown(t)).state).toEqual(t.state);
  expect(compareFuture(t, 60)).toBeUndefined();
  for (const good of ['grain', 'stone'] as const) {
    const next = nextLoadOf(t, 'pisae', good)!;
    expect(next).toMatchObject({ isHere: true, why: 'The gates are shut' });
    expect(next.after).toBeUndefined();
    expect(waitWords(next)).toBe('The gates are shut. On its way now');
  }
  expect(incoming(t, 'stone')!.after).toBeUndefined();
  expect(answerRaid(t, 'pay')).toBe(true);
  until(t, () => (store.stock.stone ?? 0) >= LOAD);
  expect(t.state.money).toBeLessThan(money);
});

test('who comes to a shut gate turns back, and a good keeps its month', () => {
  const { t } = walled(
    [
      ['grain', 30],
      ['bronze', 3],
      ['brick', 3],
    ],
    200,
  );
  comes(t);
  t.step();
  comes(t);
  const waiting = Object.entries(t.state.freePlay!.trade.behind!.pisae!);
  const [[good, since]] = waiting;
  const old = new Set(cartsOf(t));
  shut(t);
  t.step();
  const now = cartsOf(t).filter((w) => !old.has(w));
  // Also not to the house of the old master, which stands outside.
  expect(now).toEqual([]);
  const grain = nextLoadOf(t, 'pisae', 'grain')!;
  expect([grain.why, grain.after]).toEqual(['The gates are shut', undefined]);
  expect(t.state.freePlay!.trade.behind!.pisae).toMatchObject({ [good]: since });
  const next = nextLoadOf(t, 'pisae', good as Good)!;
  expect([next.why, next.after, waitWords(next)]).toEqual([
    'The gates are shut',
    undefined,
    'The gates are shut',
  ]);
});

test('a hungry town behind its wall gets food first when the gates open', () => {
  const { t } = walled(
    [
      ['grain', 30],
      ['stone', 1],
    ],
    0,
  );
  expect(foodMonths(t)).toBeLessThan(1);
  comes(t);
  shut(t);
  t.step();
  expect(goodsOf(t)).toEqual([]);
  expect(answerRaid(t, 'talk') || answerRaid(t, 'pay')).toBe(true);
  until(t, () => !cartsOf(t).length);
  for (const b of t.state.blds) if (b.stock.grain) b.stock.grain = 0;
  comes(t);
  // The stone alone could be paid, and the grain of this visit and the next one costs more.
  t.state.money = t.creditLimit + 130;
  t.step();
  expect(goodsOf(t)).toEqual(['grain']);
});

test('the pensions are in the look ahead, and there are no wages for a band', () => {
  const { t } = warTown();
  const home = t.state.blds.find(({ kind, live }) => kind === 'plot' && live)!;
  warOf(t)!.stone.push({ name: 'x', family: 1, home: home.id, month: t.month(), pension: true } as never);
  expect(paymentsAhead(t, 12).filter(({ kind }) => kind === 'pensions')).toMatchObject([
    { coins: -PENSION.coins },
  ]);
});

test('our ship does not mind the gates: she comes home with her load, and no cart sets out beside her', () => {
  const { t, live } = orderTown(
    [
      ['grain', 30],
      ['bronze', 2],
      ['brick', 2],
    ],
    { by: 'ship', food: 400, month: 1 },
  );
  live(1);
  t.state.freePlay!.war = newWarBook('raids', t.month());
  // One gate over the only street, on its way from the gate of the map.
  const plan = Array.from({ length: 12 }, (_, x) => planGate(t, MAIN * t.map.size + x + 2)).find(
    ({ why }) => !why,
  )!;
  expect(buildWalls(t, plan)).toBe('');
  for (const w of wallsOf(t)) w.ticksLeft = 0;
  const waiting = () => Object.values(t.state.freePlay!.trade.behind?.pisae ?? {});
  const since = waiting();
  expect(since.length).toBeGreaterThan(0);
  warOf(t)!.coming = {
    who: 'road',
    seed: 1,
    told: t.month(),
    due: t.month() + 5,
    men: 16,
    aim: granaryOf(t).id,
    answer: 'shut',
  };
  warOf(t)!.shut = true;
  t.net = null;
  t.distances.clear();
  t.rebuild(true);
  const { bought } = t.state.freePlay!.trade.done.pisae;
  const grain = bought.grain!;
  const carts = new Set(t.state.walkers.filter(({ job }) => job === 'merchant'));
  for (let i = 0; i < 2 * MONTH; i++) {
    t.step();
    expect(t.state.walkers.every((w) => w.job !== 'merchant' || carts.has(w))).toBe(true);
  }
  expect(bought.grain).toBeGreaterThan(grain);
  expect(nextLoadOf(t, 'pisae', 'grain')!.why).not.toBe('The gates are shut');
});
const granaryOf = (t: Town) => t.state.blds.find(({ kind }) => kind === 'granary')!;

test('an aim of ones own counts on in a town with raids, stands still in a fight, and war and peace are one word beside it', async () => {
  const t = readyTown(32, 1);
  const free = t.state.freePlay!;
  free.rank = RANKS.length;
  free.rankSeen = RANKS.length;
  const [id] = aimsToChoose(t);
  expect(chooseAim(t, id)).toBe(true);
  untilFight(t);
  const counted = structuredClone(free.aim);
  for (let i = 0; i < 200; i++) t.step();
  expect(free.aim).toEqual(counted!);
  expect(read(saveTown(t)).state).toEqual(t.state);
  const { game } = await import('../../src/ui/game');
  const back = standInPage();
  const { goalsPage } = await import('../../src/ui/pageGoals');
  const { town } = game;
  game.town = t;
  const words = JSON.stringify(goalsPage());
  game.town = town;
  back();
  expect(words).toContain(AIM_WORDS[id].name);
  expect(words).toContain(WAR_SETTINGS.raids);
});

test('nobody chooses war in a saga, which has its own story', async () => {
  const { def } = await checkSaga('test/sagas/two-doors');
  addSaga(def!);
  const t = beginSaga('two-doors');
  expect(mayChooseWar(t)).toBe(false);
  t.state.freePlay!.war = newWarBook('raids');
  expect(read(saveTown(t)).state.freePlay!.war).toBeUndefined();
});

test('a town from before the war, with carts on their way, goes on as it was', async () => {
  let asked = 0;
  for (const { name, save } of await packedTowns()) {
    // A later release has towns with a war, and those open only in a game that knows it.
    if (save.state.freePlay?.war) continue;
    const text = JSON.stringify(save);
    const play = (war: boolean) =>
      during({ war }, () => {
        const opened = read(text);
        const trips = opened.state.walkers.filter(({ trip }) => trip).length;
        if (!trips) return '';
        for (let i = 0; i < 2 * MONTH; i++) opened.step();
        return JSON.stringify(opened.state);
      });
    const now = play(true);
    // A town that knows raids opens only with the rules of the war.
    if (!now) continue;
    asked++;
    expect([name, now === play(false)]).toEqual([name, true]);
  }
  expect(asked).toBeGreaterThan(5);
}, 60000);

test('food goes first in a hungry town, also when a smith waits for his iron, and that comes on the second cart', () => {
  for (const coins of [126, 2000]) {
    const { t } = walled([['grain', 30]], 0);
    const seller = partnersOf(t.map).find(
      (one) => mostLoads(t, one, 'iron', 'buy') && mostLoads(t, one, 'grain', 'buy'),
    )!;
    expect(setTrade(t, seller, 'grain', { kind: 'buy', loads: 30 })).toBe('');
    expect(setTrade(t, seller, 'iron', { kind: 'buy', loads: 2 })).toBe('');
    formBand(t, 'spearman');
    beginLots(t);
    until(t, () => t.state.tick % MONTH === PARTNER_DEFS[seller].comes - 1);
    t.state.money = t.creditLimit + coins;
    const old = new Set(t.state.walkers);
    t.step();
    const now = t.state.walkers.filter((w) => w.trip?.partner === seller && !old.has(w));
    const goods = now.map(({ trip }) => trip!.stops.map(({ good }) => good));
    expect([coins, goods]).toEqual([coins, coins > 1000 ? [['grain'], ['iron']] : [['grain']]]);
  }
});

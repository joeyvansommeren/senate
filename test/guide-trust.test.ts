// What he says is true at this moment, and it can be done. Each of these was once a sentence that led somebody astray.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { RANKS } from '../src/data/rank';
import { SCENARIOS } from '../src/data/scenarios';
import { TERRAIN } from '../src/data/terrain';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { chooseAim } from '../src/sim/aim';
import { freeGuide } from '../src/sim/freePlay';
import { doorsAt, doorsOf, placeProblem, stepsAround, tileAt, xyOf } from '../src/sim/ground';
import { netsStayHome } from '../src/sim/landing';
import { roomOrHelp } from '../src/sim/rankActs';
import { loadTown } from '../src/sim/save';
import { scenarioGuide } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { newStreetTo, streetWays } from '../src/sim/spots';
import { noteSaid, steady } from '../src/sim/steady';
import { guide } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import { tradeRows } from '../src/sim/trade';
import type { GuideStep } from '../src/sim/types';
import { sendRaid } from '../src/sim/war/raids';
import { isSeaShut } from '../src/sim/war/sea';
import { Hands } from './players/obedient';
import { packedTowns } from './released-towns';
import { put, settlers, valley } from './small-valley';
import { seaTown, untilMonth } from './war/sea-town';

test('no home goes while free ground serves another door, also if it is the only one', () => {
  const t = valley('freePlay');
  const homes = [8, 20, 30].map((x) =>
    Object.assign(put(t, 'plot', x, 18), { live: true, floors: 1, site: 0 }),
  );
  t.rebuild();
  // Nothing can stand anywhere but on one tile, and only one home is in reach of it.
  const ways = homes.map((home) => stepsAround(t, doorsOf(t, home), BUILDINGS.well.reach!));
  const serves = (tile: number) => {
    const doors = doorsAt(t, ...xyOf(t, tile), 1);
    return ways.filter((way) => doors.some((door) => way.has(door))).length;
  };
  const open = [...t.map.terrain.keys()].find(
    (tile) => !placeProblem(t, 'well', ...xyOf(t, tile)) && serves(tile) === 1,
  )!;
  const before = t.map.terrain.slice();
  for (const tile of t.map.terrain.keys()) if (tile !== open) t.map.terrain[tile] = TERRAIN.mountain;
  t.state.money = 3000;
  t.rebuild();
  const help = roomOrHelp({ ...sceneOf(t), book: t.state.freePlay! }, 'water');
  // The land belongs to all tests.
  t.map.terrain.set(before);
  expect(help).toMatchObject({ tool: 'well', place: open });
});

test('in a debt the guide of a story goes first', () => {
  for (const def of SCENARIOS) {
    const { town } = buildScenario(def);
    while (town.state.freePlay!.card >= 0) town.nextCard();
    const usual = guide(town)?.id;
    if (!usual || usual === 'hunger' || usual === 'tents') continue;
    town.state.money = -251;
    expect(guide(town)?.task, def.id).toBe(scenarioGuide(town)?.task);
  }
});

test('a port that no street reaches gets its street first, and then a mark where it can stand', async () => {
  let streets = 0;
  for (const { save, name } of await packedTowns()) {
    const t = loadTown(JSON.stringify(save)).town;
    const free = t?.state.freePlay;
    if (!t || !free || free.scenario || free.saga || !['river-mouth', 'comum'].includes(t.map.key)) continue;
    Object.assign(free, { card: -1, rank: RANKS.length, rankSeen: RANKS.length });
    t.state.money = 50_000;
    chooseAim(t, 'harbour');
    const first = freeGuide(t);
    if (first?.id !== 'aim-stages:port') continue;
    if (first.tool === 'street') {
      streets++;
      expect(t.pave(newStreetTo(t, streetWays(t), first.place!)), name).toBe(true);
    }
    const then = freeGuide(t);
    if (then?.id !== 'aim-stages:port') continue;
    const begun = t.state.blds.find((b) => b.kind === 'port');
    if (begun) {
      // It stands there, so he never asks for another one.
      expect(then.tool, name).not.toBe('port');
      expect(then.task, name).not.toContain('Place a Port');
      continue;
    }
    expect(then.tool, name).toBe('port');
    expect(placeProblem(t, 'port', ...xyOf(t, then.place!)), name).toBeUndefined();
  }
  expect(streets).toBeGreaterThan(0);
});

test('once the port stands he names its next stage, and who obeys begins it', async () => {
  let begun = 0;
  for (const { save, name } of await packedTowns()) {
    const t = loadTown(JSON.stringify(save)).town;
    const free = t?.state.freePlay;
    if (!t || !free || free.scenario || free.saga || t.state.blds.some((b) => b.kind === 'port')) continue;
    Object.assign(free, { card: -1, rank: RANKS.length, rankSeen: RANKS.length });
    t.state.money = 50_000;
    chooseAim(t, 'harbour');
    const ask = () => {
      const now = freeGuide(t);
      return now?.id === 'aim-stages:port' ? now : undefined;
    };
    const hands = new Hands(t, 0);
    if (ask()?.tool === 'street') hands.follow(ask()!);
    if (ask()?.tool !== 'port') continue;
    expect(hands.follow(ask()!), name).toBe('done');
    const port = t.state.blds.find((b) => b.kind === 'port')!;
    expect(ask()?.task ?? '', name).not.toContain('Place a Port');
    port.site = 0;
    t.rebuild();
    const next = ask();
    if (!next) continue;
    expect(next.task, name).toContain('Begin this stage');
    expect(hands.follow(next), name).toBe('done');
    expect(port.work!.running, name).toBe(true);
    expect(ask()?.task ?? '', name).not.toContain('Begin this stage');
    begun++;
  }
  expect(begun).toBeGreaterThan(0);
});

test('advice for a landing that he still keeps goes when strange boats shut the water', () => {
  const { t, landing } = seaTown();
  untilMonth(t, 5);
  t.state.money = 5000;
  const place = tileAt(t, landing.x, landing.y);
  const boats: GuideStep = {
    id: 'hunger',
    say: '',
    task: 'Add: boats.',
    done: false,
    offers: [{ tool: 'landing', place }],
  };
  const beans: GuideStep = { id: 'hunger', say: '', task: 'Add: beans.', done: false, good: 'beans' };
  noteSaid(t, boats);
  t.state.tick += 100;
  noteSaid(t, beans);
  expect(steady(t, beans)?.task).toBe(boats.task);
  expect(netsStayHome(t, place)).toBe(false);
  sendRaid(t, 1, 32, 'crews');
  expect(isSeaShut(t)).toBe(true);
  expect(netsStayHome(t, place)).toBe(true);
  expect(steady(t, beans)?.task).toBe(beans.task);
});

test('old advice for an aim goes at once when the player chooses another one', () => {
  const t = valley('freePlay');
  const aim = (id: string) => ({ past: [], now: { id, since: 0, done: [], held: {} } }) as never;
  const say = (task: string): GuideStep => ({ id: 'aim', say: '', task, done: false, place: 5 });
  t.state.freePlay!.aim = aim('harbour');
  noteSaid(t, say('The port.'));
  t.state.tick += 100;
  noteSaid(t, say('The table.'));
  expect(steady(t, say('The table.'))?.task).toBe('The port.');
  t.state.freePlay!.aim = aim('table');
  expect(steady(t, say('The table.'))?.task).toBe('The table.');
});

test('the obedient player opens the pit at the mark and no other one, and buys nothing that he sells', () => {
  const t = valley('freePlay');
  settlers(t, 8, 2);
  const [one, other] = [put(t, 'claypit', 5, 21), put(t, 'claypit', 2, 21)];
  one.site = other.site = 0;
  one.paused = other.paused = true;
  const hands = new Hands(t, 0);
  const say = (task: string, more: Partial<GuideStep>): GuideStep => ({
    id: 'earn',
    say: '',
    task,
    done: false,
    ...more,
  });
  hands.follow(say(STREET_WORDS.start('claypit'), { place: tileAt(t, one.x, one.y) }));
  expect([one.paused, other.paused]).toEqual([false, true]);
  const row = tradeRows(t).find(({ good, way }) => good === 'grain' && way === 'buy')!;
  t.setTrade(row.partner, 'grain', { kind: 'buy', loads: 8 });
  hands.follow(say('Open Goods and trade. Sell grain. Keep 8 loads at home.', { good: 'grain' }));
  const orders = tradeRows(t)
    .filter(({ good }) => good === 'grain')
    .map(({ order }) => order.kind);
  expect(orders).toContain('sell');
  expect(orders).not.toContain('buy');
});

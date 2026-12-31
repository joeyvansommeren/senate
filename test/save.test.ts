import { expect, test } from 'bun:test';
import { ARRETIUM } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { loadTown, readStamp, SAVE_VERSION, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { playEpisode } from './players/diary';
import { LOOP } from './players/plans';
import { newPlayer } from './players/player';
import { run, runTo, SMALL, village } from './small-valley';

const copyOf = (t: Town) => new Town(SMALL, JSON.parse(JSON.stringify(t.state)) as State);

test('save and load in the middle of a harvest gives the same town after 12 months', () => {
  const t = village();
  t.startEpisode(2);
  t.state.story!.card = -1;
  t.setAuto(true);
  runTo(t, 6);
  run(t, 333);
  const busy = new Set(t.state.walkers.map((w) => w.job));
  expect(busy.has('hand') && busy.has('cart')).toBe(true);
  const loaded = copyOf(t);
  run(t, 12 * MONTH);
  run(loaded, 12 * MONTH);
  expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
});

test('a town can be saved at any tick', () => {
  const t = village();
  t.startEpisode(2);
  t.state.story!.card = -1;
  let loaded = copyOf(t);
  // Loads again and again, at ever other moments.
  for (let i = 0; i < 120; i++) {
    const ticks = 37 + ((i * 53) % 211);
    if (i === 20)
      for (const o of [t, loaded])
        expect(o.startStage(o.state.blds.find((b) => b.kind === 'conduit')!.id)).toBe('');
    run(t, ticks);
    run(loaded, ticks);
    expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
    loaded = copyOf(loaded);
  }
});

test('two towns with the same commands are the same', () => {
  const [a, b] = [village(), village()];
  run(a, 14 * MONTH);
  run(b, 14 * MONTH);
  expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
});

// ---------- a save as text ----------
test('every month of both episodes can be saved and opened', () => {
  const player = newPlayer(LOOP);
  const save = (n: number) => {
    const { town } = loadTown(saveTown(player.t));
    if (!town) throw new Error(`month ${n} of episode ${player.t.state.story!.episode} does not open`);
    // The middle of the month has more people on the way.
    run(town, 400);
    expect(loadTown(saveTown(town)).town, `the middle of month ${n}`).not.toBeNull();
  };
  playEpisode(player, 48, save);
  player.t.startEpisode(2);
  save(0);
  playEpisode(player, 60, save);
}, 20000);

/** A young town with a round, a farm, a store and an open card. */
function youngTown() {
  const t = new Town(ARRETIUM);
  const row = (x: number, y: number, count: number) =>
    Array.from({ length: count }, (_, i) => y * ARRETIUM.size + x + i);
  t.pave(row(3, 24, 14));
  for (const x of [5, 8, 11]) t.place('plot', x, 25);
  t.place('store', 9, 21);
  t.addBeat(row(3, 24, 4));
  t.state.story!.card = -1;
  do t.step();
  while (!t.state.walkers.length);
  t.state.story!.card = 1;
  return t;
}
/** The text of a save after a change. */
function changed(change: (save: { version: number; state: State }) => void) {
  const save = JSON.parse(saveTown(youngTown()));
  change(save);
  return JSON.stringify(save);
}

test('a save gives the same town and its stamp back', () => {
  const t = youngTown();
  expect(t.state.walkers.length).toBeGreaterThan(0);
  const stamp = { town: 'a1', revision: 7, waiting: ['credit-5'] };
  const text = saveTown(t, stamp);
  expect(loadTown(text)).toMatchObject({ stamp });
  expect(readStamp(text)).toEqual(stamp);
  expect(JSON.stringify(loadTown(text).town!.state)).toBe(JSON.stringify(t.state));
});

test('a save from before the stamps opens', () => {
  const text = JSON.stringify({ version: SAVE_VERSION, state: youngTown().state });
  const found = loadTown(text);
  expect(found.town).not.toBeNull();
  expect(found).toMatchObject({ stamp: { town: '', revision: 0, waiting: [] } });
});

test('a save of another version is not called damaged', () => {
  for (const version of [0, SAVE_VERSION + 1])
    expect(
      loadTown(
        changed((save) => {
          save.version = version;
        }),
      ),
    ).toEqual({ town: null, problem: 'version' });
});

test('a damaged save is found before the game uses it, also while a card is open', () => {
  const damage: Record<string, (state: Record<string, never> & State) => unknown> = {
    'no policy': (state) => Object.assign(state, { policy: null }),
    'half a policy': (state) => Object.assign(state.policy, { buyBelow: '3' }),
    'no money': (state) => Object.assign(state, { money: null }),
    'another map': (state) => Object.assign(state, { map: 'atlantis' }),
    'few streets': (state) => state.roads.pop(),
    'no flows of bread': (state) => Object.assign(state.flows, { bread: { made: [], used: [] } }),
    'no story': (state) => Object.assign(state, { story: null }),
    'no goals': (state) => Object.assign(state.story!, { goals: null }),
    'half a debt': (state) => Object.assign(state.story!, { debt: { coins: 500 } }),
    'a notice without words': (state) => state.story!.wall.push({ key: 'a', kind: 'news', tick: 1 } as never),
    'an unknown building': (state) => Object.assign(state.blds[0], { kind: 'pyramid' }),
    'a building outside the map': (state) => Object.assign(state.blds[2], { y: 900 }),
    'a building without stock': (state) => Object.assign(state.blds[0], { stock: null }),
    'a conduit without work': (state) => Object.assign(state.blds[1], { work: undefined }),
    'a round outside the map': (state) => state.beats[0].tiles.push(-4),
    'a walker without a way': (state) => Object.assign(state.walkers[0], { path: [] }),
    'a walker past his way': (state) => Object.assign(state.walkers[0], { i: 999 }),
    'a walker of a building that is gone': (state) => Object.assign(state.walkers[0], { bld: 700 }),
    'a walker with an unknown job': (state) => Object.assign(state.walkers[0], { job: 'thief' }),
    'an unknown good on a cart': (state) => Object.assign(state.walkers[0], { carry: 'gold' }),
    'two buildings with one id': (state) => Object.assign(state.blds[2], { id: state.blds[3].id }),
    'an id that comes again': (state) => Object.assign(state, { next: 3 }),
    'a building half outside the map': (state) => Object.assign(state.blds[2], { x: 63 }),
    'a building left of the map': (state) => Object.assign(state.blds[2], { x: -1 }),
    'no family house': (state) => state.blds.shift(),
    'a stage that is not there': (state) => Object.assign(state.blds[1].work!, { done: 9 }),
    'a home that walks to nowhere': (state) => Object.assign(state.blds[2], { at: { water: 700 } }),
    'a home that fetches water in a store': (state) =>
      Object.assign(state.blds[2], { at: { water: state.blds.find((b) => b.kind === 'store')!.id } }),
    'a round that is gone': (state) => Object.assign(state.blds[2], { beats: [700] }),
    'a card that is not there': (state) => Object.assign(state.story!, { card: 99 }),
    'a goal in an unknown state': (state) =>
      Object.assign(state.story!.goals, { debt: 'open"><em class="evil">' }),
    'half a tick': (state) => Object.assign(state, { tick: 7.5 }),
  };
  for (const [name, change] of Object.entries(damage))
    expect(loadTown(changed((save) => change(save.state as never))), name).toEqual({
      town: null,
      problem: 'damaged',
    });
  for (const text of ['', 'null', '7', '{}', '{"version":1}', saveTown(youngTown()).slice(0, 900)])
    expect(loadTown(text), text.slice(0, 20)).toEqual({ town: null, problem: 'damaged' });
});

test('a save that lost a building, a round or an id is refused, or the town goes on without it', () => {
  const player = newPlayer(LOOP);
  playEpisode(player, 48);
  player.t.startEpisode(2);
  playEpisode(player, 4);
  // A moment in the harvest with full carts and hands on the road.
  const { t } = player;
  const isBusy = (job: string) => t.state.walkers.some((w) => w.job === job && w.units);
  while (!isBusy('cart') || !isBusy('hand') || !t.state.walkers.some((w) => w.job === 'round')) t.step();
  const text = saveTown(t);
  expect(loadTown(text).town).not.toBeNull();
  const count = { refused: 0, opened: 0 };
  const attempt = (name: string, change: (state: State) => unknown) => {
    const save = JSON.parse(text);
    change(save.state);
    const { town } = loadTown(JSON.stringify(save));
    count[town ? 'opened' : 'refused']++;
    if (town) expect(() => run(town, MONTH), name).not.toThrow();
  };
  t.state.blds.forEach((b, i) => {
    attempt(`without ${b.kind} ${b.id}`, ({ blds }) => blds.splice(i, 1));
  });
  t.state.beats.forEach((beat, i) => {
    attempt(`without round ${beat.id}`, ({ beats }) => beats.splice(i, 1));
  });
  t.state.walkers.forEach((w, i) => {
    attempt(`${w.job} ${w.id} goes nowhere`, ({ walkers }) => Object.assign(walkers[i], { place: 9999 }));
    attempt(`${w.job} ${w.id} belongs to nobody`, ({ walkers }) => Object.assign(walkers[i], { bld: 9999 }));
  });
  expect(count.refused).toBeGreaterThan(20);
  expect(count.opened).toBeGreaterThan(20);
}, 20000);

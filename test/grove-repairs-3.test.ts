// What Codex found in the vines and the olive trees the third time. Each of these was wrong once.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { GROVE, PLANTS } from '../src/data/vines';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { buildCrossing } from '../src/sim/crossings';
import { previewDitch } from '../src/sim/ditches';
import { stockOf } from '../src/sim/goods';
import { canPave, gapTo, placeProblem, tileAt, tilesIn } from '../src/sim/ground';
import {
  clearGrove,
  groveAt,
  layPress,
  nextHarvest,
  plantOf,
  plantsOf,
  pressHands,
  previewPress,
  waitOfPress,
} from '../src/sim/groves';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { river } from './crossing-town';
import { TownLaw } from './law';
import { LAWS } from './laws';
import { buildPress, type PressKind, sellJars } from './players/vines';
import { during, playWith } from './switches';

playWith({ water: true, fields: true, vines: true });
const KINDS = ['winePress', 'olivePress'] as const;
const goodOf = (kind: PressKind) => PLANTS[plantOf({ kind })].good;

function begin(map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  t.state.money = 100000;
  t.state.freePlay!.card = -1;
  t.pause(1, true);
  return t;
}
/** Homes at the gate with people who never go hungry. */
function people(t: Town, homes: number) {
  const [gx, gy] = [t.map.gate % t.map.size, Math.floor(t.map.gate / t.map.size)];
  for (let r = 1, left = homes; left && r < 30; r++)
    for (let y = gy - r; y <= gy + r && left; y++)
      for (let x = gx - r; x <= gx + r && left; x++) {
        if (x < 0 || y < 0 || x > t.map.size - 2 || y > t.map.size - 2) continue;
        const why = placeProblem(t, 'plot', x, y);
        const gap = !why || why === 'street' ? gapTo(t, new Set(tilesIn(t, x, y, 2))) : null;
        if (!gap || (gap.length && !t.pave(gap))) continue;
        const b = t.place('plot', x, y);
        if (!b) continue;
        Object.assign(b, { live: true, floors: 1, pantry: { grain: 99999 } });
        left--;
      }
  t.rebuild(true);
}
function go(t: Town, ticks: number, each?: () => void) {
  for (let i = 0; i < ticks; i++) {
    t.step();
    t.news.length = 0;
    each?.();
  }
}

test('1. the question about a marsh names the vines that go for the ditch', () => {
  const t = begin(RIVER_MOUTH);
  const at = (x: number, y: number) => tileAt(t, x, y);
  const gap = gapTo(t, new Set(tilesIn(t, 56, 15, 3)));
  if (gap?.length) t.pave(gap);
  const b = layPress(t, 'winePress', 56, 15)!;
  expect(plantsOf(t, b.id)).toHaveLength(GROVE.most);
  const line = [at(59, 12), at(59, 13), at(59, 14), at(58, 14), at(57, 14), at(56, 14), at(55, 14)];
  const plan = previewDitch(t, line);
  expect(plan.why).toBe('');
  expect(plan.marsh.length).toBeGreaterThan(0);
  expect(plan.crops.under).toHaveLength(4);
});

test('2. the plants that were bought with a press belong to it, however near a resting one stands', () => {
  const t = begin();
  const spots: [number, number, number, number][] = [];
  const { size } = t.map;
  for (let y = 3; y < size - 6; y++)
    for (let x = 3; x < size - 10; x++) {
      if ([x, x + 4].some((a) => !['', undefined, 'street'].includes(placeProblem(t, 'winePress', a, y))))
        continue;
      spots.push([x, y, x + 4, y]);
    }
  let tried = 0;
  for (const [x, y, nx, ny] of spots) {
    if (tried === 12) break;
    const town = new Town(t.map, structuredClone(t.state));
    const lane = Array.from({ length: 7 }, (_, i) => tileAt(town, x + i, y + 3));
    if (!lane.every((tile) => canPave(town, tile)) || !town.pave(lane)) continue;
    const gap = gapTo(town, new Set(lane));
    if (!gap || (gap.length && !town.pave(gap))) continue;
    const first = layPress(town, 'winePress', x, y);
    if (!first) continue;
    clearGrove(town, plantsOf(town, first.id));
    town.pause(first.id, true);
    if (placeProblem(town, 'winePress', nx, ny)) continue;
    const plan = previewPress(town, 'winePress', nx, ny);
    if (!plan.plants.length) continue;
    const before = town.state.money;
    const next = layPress(town, 'winePress', nx, ny)!;
    expect(before - town.state.money).toBe(plan.cost);
    expect([...plantsOf(town, next.id)].sort()).toEqual([...plan.plants].sort());
    expect(plantsOf(town, first.id)).toHaveLength(0);
    tried++;
  }
  expect(tried).toBeGreaterThan(5);
}, 60000);

test('3. card, panel and yard tell of one harvest, in whatever month a press takes the old plants', () => {
  for (const kind of KINDS) {
    const opening = begin();
    people(opening, 5);
    const old = buildPress(opening, kind)!;
    opening.pause(old.id, true);
    // Keep this press through the year and fork each case just before the player takes it down.
    // Plant age and days of the month are the same as when the town plays each opening again.
    for (const one of Object.values(opening.state.freePlay!.groves!)) one.since -= 60;
    for (const month of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2])
      for (const tick of [101, 510, 800]) {
        while (today(opening).month !== month || opening.state.tick % MONTH !== tick) go(opening, 1);
        const t = new Town(opening.map, structuredClone(opening.state));
        t.remove(tileAt(t, old.x, old.y));
        const plan = previewPress(t, kind, old.x, old.y);
        const { months } = waitOfPress(t, kind, plan.cost, plan.harvest);
        const now = t.month();
        const b = layPress(t, kind, old.x, old.y)!;
        const says = `${kind} in month ${month}, tick ${tick}`;
        go(t, b.site + 1);
        // The panel, some days later.
        const panel = nextHarvest(t, b);
        expect(panel.units, says).toBe(plan.harvest.units);
        expect(t.month() + panel.first!, says).toBe(now + plan.harvest.first!);
        let first = 0;
        for (let i = 0; !first && i < 30 * MONTH; i++) {
          go(t, 1);
          if (stockOf(t, goodOf(kind)) > 0) first = t.month();
        }
        expect(first - now, says).toBe(months);
        const season = now + plan.harvest.first! + 4;
        while (t.month() < season || (kind === 'winePress' && !first)) go(t, 1);
        expect(
          t.state.flows[goodOf(kind)].made.reduce((sum, units) => sum + units, 0),
          says,
        ).toBe(plan.harvest.units);
      }
  }
}, 120000);

test('3. the forecast does not forget wine on a cart, or on the cart of a trader', () => {
  for (const map of FREE_MAPS) {
    const t = begin(map);
    people(t, 6);
    const b = Object.assign(buildPress(t, 'winePress')!, { site: 0 });
    for (const one of Object.values(t.state.freePlay!.groves!)) one.since -= 60;
    t.rebuild();
    const spot = [...t.map.terrain.keys()].find((tile) => {
      const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
      return Math.hypot(x - b.x, y - b.y) < 9 && !placeProblem(t, 'store', x, y);
    });
    if (spot === undefined) continue;
    Object.assign(t.place('store', spot % t.map.size, Math.floor(spot / t.map.size))!, { site: 0 });
    sellJars(t);
    go(t, 12 * MONTH - (t.state.tick % MONTH));
    // From the first of March to the day on which everything is paid.
    const sold = () => t.state.coins?.sold?.reduce((sum, coins) => sum + coins, 0) ?? 0;
    const before = sold();
    const whole = yearAhead(t).coins;
    expect(whole, map.key).toBeGreaterThanOrEqual(3 * LOAD);
    go(t, 3 * MONTH, () => {
      if (t.state.tick % 60) return;
      const said = yearAhead(t).coins + sold() - before;
      expect(said, `${map.key}, tick ${t.state.tick}`).toBeGreaterThan(whole * 0.7);
    });
  }
}, 120000);

test('4. behind a ferry the small press gets its man, also if the large quarry must give its people up', () =>
  during({ pit: false }, () => {
    const { t: land, at, from, to } = river(5);
    const t = new Town({ ...land.map, key: 'comum' }, 'freePlay');
    t.state.money = 100000;
    t.state.freePlay!.card = -1;
    for (const tile of tilesIn(t, 17, 17, 3)) t.map.height[tile] = 1;
    t.map.terrain[at(18, 18)] = TERRAIN.rock;
    for (const x of [1, 3])
      Object.assign(t.place('plot', x, 17)!, { live: true, floors: 1, pantry: { grain: 99999 } });
    t.rebuild(true);
    const ferry = buildCrossing(t, from, to, 'ferry')!;
    t.pave([to, to + 1, to + 2]);
    const quarry = t.place('quarry', 17, 17)!;
    const press = layPress(t, 'winePress', 17, 13)!;
    expect([!!ferry, !!quarry, !!press]).toEqual([true, true, true]);
    t.setStaffOrder(['workshops', 'works', 'food', 'stores', 'services']);
    go(t, 3 * MONTH);
    expect([ferry.staffed, quarry.staffed, press.staffed]).toEqual([true, false, true]);
  }));

test('5. nobody is paid at a press that rests', () => {
  const t = begin();
  people(t, 4);
  const b = Object.assign(buildPress(t, 'winePress')!, { site: 0 });
  go(t, 2 * MONTH + 100);
  expect(pressHands(t, b)).toBe(1);
  t.pause(b.id, true);
  const { workerTicks } = t.state.freePlay!.pay;
  go(t, 20);
  expect(t.state.freePlay!.pay.workerTicks).toBe(workerTicks);
  expect(groveAt(t, plantsOf(t, b.id)[0])).toBeTruthy();
});

test('what a version without vines leaves behind is ended at loading, and never refuses the town', () => {
  const t = begin();
  people(t, 3);
  const b = Object.assign(buildPress(t, 'winePress')!, { site: 0 });
  go(t, 2 * MONTH);
  const own = plantsOf(t, b.id).slice();
  t.remove(tileAt(t, b.x, b.y));
  const save = JSON.parse(saveTown(t));
  const { state } = save;
  // It paved a street over two of them, and a family with oil and wine went away. One plant still names the press.
  state.roads[own[0]] = 1;
  state.roads[own[1]] = 1;
  state.freePlay.groves[own[2]].press = b.id;
  const home = state.blds.find(({ kind }: { kind: string }) => kind === 'plot');
  Object.assign(home, { live: false, floors: 0, pantry: undefined, oil: 3, wine: 5 });
  const back = loadTown(JSON.stringify(save)).town!;
  expect(back).toBeTruthy();
  const left = Object.values(back.state.freePlay!.groves!);
  expect(left).toHaveLength(own.length - 2);
  expect(left.every(({ press }) => press === 0)).toBe(true);
  const law = new TownLaw(back, LAWS);
  go(back, 14 * MONTH, () => expect(law.check()).toEqual([]));
}, 30000);

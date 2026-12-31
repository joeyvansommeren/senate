// Start close to a decision, not years before it. Every place is chosen from the map, the
// surveyor's proposals and the paths the game actually finds. The seed fixes the opening.
import { BUILDINGS } from '../src/data/buildings';
import { FREE_MAPS } from '../src/data/maps';
import { BLOCK_WORK } from '../src/data/rockFields';
import { partnersOf, STONE_TRADE } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { waysToFields } from '../src/sim/fieldLand';
import { gapTo, inside, neighbours, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { reachOf } from '../src/sim/pit';
import { type Field, nextTile, rockFieldsOf } from '../src/sim/pitLand';
import { buildQuarry, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { dice } from './random-openings';

export const themes = ['farm', 'cart', 'share', 'arches', 'winter', 'water', 'paths', 'mix'] as const;
export type Theme = (typeof themes)[number];
export type Roll = (max: number) => number;

export function shuffled<T>(items: readonly T[], roll: Roll) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = roll(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const at = (t: Town, b: Bld) => tileAt(t, b.x, b.y);
export const yards = (t: Town) => t.state.blds.filter((b) => b.kind === 'quarry');
export const roads = (t: Town) => t.state.roads.flatMap((level, tile) => (level ? [tile] : []));
export const copyTown = (t: Town) => new Town(t.map, structuredClone(t.state));

export function around(t: Town, centre: number, radius: number) {
  const [x, y] = xyOf(t, centre);
  const tiles: number[] = [];
  for (let j = y - radius; j <= y + radius; j++)
    for (let i = x - radius; i <= x + radius; i++) if (inside(t, i, j)) tiles.push(tileAt(t, i, j));
  return tiles;
}

/** Street and building as a single stroke, just like placing a quarry. Never leave a failed road behind. */
export function build(t: Town, kind: Kind, tile: number, spare = new Set<number>(), spring?: number) {
  const [x, y] = xyOf(t, tile);
  const problem = placeProblem(t, kind, x, y, spring);
  if (!problem) return t.place(kind, x, y, spring);
  if (problem !== 'street') return;
  const way = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)), spare);
  if (!way?.length) return;
  t.beginStroke();
  const paved = t.pave(way);
  const b = paved && t.place(kind, x, y, spring);
  t.endStroke();
  if (paved && !b) t.undo();
  return b || undefined;
}

function besideStreet(t: Town, kind: Kind) {
  for (const tile of roads(t)) {
    const [x, y] = xyOf(t, tile);
    const side = BUILDINGS[kind].size;
    const b =
      t.place(kind, x, y + 1) ??
      t.place(kind, x, y - side) ??
      t.place(kind, x + 1, y) ??
      t.place(kind, x - side, y);
    if (b) return b;
  }
}

function yard(t: Town, field: Field, roll: Roll, second: boolean) {
  const places = shuffled(field.tiles, roll);
  for (const tile of places) {
    const site = yardNear(t, tile);
    if (!site) continue;
    const plan = proposeQuarry(t, site.x, site.y);
    if (!plan || plan.problem || !plan.stone.some((one) => field.tiles.includes(one))) continue;
    if (second && !reachOf(t, yards(t)[0]).fields.some((one) => one.field === field)) return;
    const b = buildQuarry(t, plan);
    if (b) return b;
  }
}

/** Prefer a crop whose ordinary walk would cross the next cut. */
function farmNear(t: Town, target: number, roll: Roll, theme: Theme) {
  const options = shuffled(around(t, target, 5), roll);
  const free = new Set([target, ...neighbours(t, target)]);
  let fallback: number | undefined;
  for (const tile of options) {
    const [x, y] = xyOf(t, tile);
    const why = placeProblem(t, 'farmhouse', x, y);
    if (why && why !== 'street') continue;
    const own = tilesIn(t, x, y, BUILDINGS.farmhouse.size);
    if (own.some((i) => free.has(i))) continue;
    const ways = waysToFields(t, { x, y, kind: 'farmhouse', id: 0 }, new Set(own));
    if (!ways.has(target)) continue;
    fallback ??= tile;
    if (theme === 'farm' && ![...ways.values()].some((step) => step.before === target)) continue;
    if (theme === 'share' && !neighbours(t, target).every((side) => ways.has(side))) continue;
    const farm = build(t, 'farmhouse', tile, free);
    if (farm) return farm;
  }
  return fallback === undefined ? undefined : build(t, 'farmhouse', fallback, free);
}

export function opening(seed: number) {
  const roll = dice(seed);
  const n = seed - 1;
  const theme = themes[n % themes.length];
  const map = FREE_MAPS[n % FREE_MAPS.length];
  const t = new Town(map, 'freePlay');
  t.state.money = 1e6;
  for (const b of t.state.blds) {
    if (b.kind === 'conduit') b.work!.done = stagesOf(t, b).length;
    if (b.kind === 'family') b.paused = true;
  }
  if (theme === 'winter') t.state.tick = ((12 - today(t).month) % 12) * MONTH;
  t.rebuild(true);
  const fields = shuffled(rockFieldsOf(map), roll);
  const field = fields.find((one) => yard(t, one, roll, false));
  if (!field) throw Error(`seed ${seed}: no quarry on ${map.key}`);
  const first = yards(t)[0];
  const pair = ['share', 'mix', 'paths'].includes(theme);
  if (pair) yard(t, field, roll, true);
  const population = theme === 'winter' ? 2 : theme === 'mix' ? 2 + roll(5) : 5;
  for (let i = 0; i < population; i++) {
    const b = besideStreet(t, 'plot');
    if (b) Object.assign(b, { live: true, floors: theme === 'winter' ? 2 : 3, q: 1, site: 0 });
  }
  if (pair) {
    const store = besideStreet(t, 'store');
    if (store) {
      store.site = 0;
      store.stock.pottery = 40; // Material for walls, already there when the books open.
      t.setOrder(store.id, 'stone', { kind: 'takes', loads: 8 });
    }
  }
  for (const b of yards(t)) b.site = 0;
  t.rebuild(true);
  // A dry run tells us where the crew starts. No location from a previous failure is needed.
  const trial = copyTown(t);
  for (let tick = 0; tick < 10; tick++) trial.step();
  let target = trial.bld(first.id)?.dig?.tile ?? field.id;
  if (theme === 'share') {
    const second = yards(t)[1];
    const common = field.tiles.filter(
      (tile) => reachOf(t, first).ways.has(tile) && second && reachOf(t, second).ways.has(tile),
    );
    target =
      shuffled(common, roll).find((tile) =>
        [tile, ...neighbours(t, tile)].every((i) => !t.buildingAt[i] && !t.state.roads[i]),
      ) ?? target;
  }
  if (!['cart', 'arches'].includes(theme)) {
    const farm = farmNear(t, target, roll, theme);
    if (farm) farm.site = 0;
  }
  if (theme === 'share') {
    // A town down to its last shared tile. Leave the sides available to a farmer.
    const spared = new Set([target, ...neighbours(t, target)]);
    const rock = yards(t).flatMap((b) => reachOf(t, b).fields.flatMap((one) => one.field.tiles));
    t.pave([...new Set(rock)].filter((tile) => !spared.has(tile)));
    const farm = t.state.blds.find((b) => b.kind === 'farmhouse');
    if (farm) farm.paused = true;
    const partner = partnersOf(t.map).find((p) => STONE_TRADE.partners.includes(p));
    if (partner) t.setTrade(partner, 'stone', { kind: 'sell', loads: 0 });
  }
  if (theme === 'mix') {
    // Older pits reach the second floor. Cut in the game's order, before opening the books.
    const pit = t.state.freePlay!.pit!;
    for (let n = 1 + roll(field.tiles.length + 12); n > 0; n--) {
      const reach = reachOf(t, first);
      const here = reach.fields.find((one) => one.field === field);
      if (!here) break;
      const tile = nextTile(t, field, here.open, (at) => reach.ways.get(at)?.steps, new Set());
      if (tile === undefined) break;
      pit.floors[tile] = (pit.floors[tile] ?? 0) + 1;
      pit.since[tile] = t.month();
      pit.first[field.id] ??= tile;
      t.rebuild();
    }
  }
  // Start just before the last stroke. The game still chooses the tile, cuts, lifts and carries.
  if (['share', 'cart', 'paths', 'mix'].includes(theme)) {
    const cutter = theme === 'share' ? yards(t).at(-1)! : first;
    cutter.dig = { cut: BLOCK_WORK - 1 };
  }
  t.rebuild(true);
  return { t, theme, field, target, roll };
}
export type Opening = ReturnType<typeof opening>;

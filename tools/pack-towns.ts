// bun tools/pack-towns.ts "Coast, 3 January": real towns of the version that is released now go into the fixture of released.test.ts.
// Run it on the main line, after a merge that changed src/sim or src/data, and never later: a town must come from its own version. Each
// run takes another trade, level and age for a map, and two other scenarios. Towns in the middle of something come from pack-moments.ts.
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import type { Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { isPostKind, PORT } from '../src/data/posts';
import { SCENARIOS } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { gapTo, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { postStageDone } from '../src/sim/posts';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { PLANS, playScenario, USUAL_PLANS } from '../test/players/scenario';
import { Steward, TRADES } from '../test/players/steward';
import { monthsOf, type Packed, packedTowns, RELEASED } from '../test/released-towns';
import { moments } from './pack-moments';

const from = process.argv[2];
if (!from) throw new Error('Say which version this is, for example "Coast, 3 January".');
const packed = await packedTowns();
if (packed.some((one) => one.from === from)) throw new Error(`"${from}" is packed already.`);
const turn = new Set(packed.map((one) => one.from)).size;

const KINDS_OF_TOWN: [keyof typeof TRADES, Level][] = [
  ['pottery', 'roman'],
  ['sheep', 'calm'],
  ['mixed', 'stern'],
  ['pottery', 'roman'],
];
function keep(name: string, text: string, months: number) {
  const { town } = loadTown(text);
  if (!town) throw new Error(`This version does not open its own town: ${name}`);
  for (let i = 0; i < months * MONTH; i++) town.step();
  const end = { people: countPeople(town), money: Math.round(town.state.money) };
  packed.push({ from, name, save: JSON.parse(text), ...end } satisfies Packed);
  console.log(`${name}: ${end.people} people, ${end.money} coins`);
}
const STAMP = { town: 'packed', revision: 7, waiting: [] };

/** The ground nearest to the gate on which it can stand, with the street that it needs. The advice of the game gives up sooner. */
function put(t: Town, kind: Kind): Bld | undefined {
  const { size, gate } = t.map;
  const [gx, gy] = xyOf(t, gate);
  const wide = BUILDINGS[kind].size;
  const spots = Array.from({ length: size * size }, (_, tile) => xyOf(t, tile))
    .filter(([x, y]) => ['street', undefined].includes(placeProblem(t, kind, x, y)))
    .sort((a, b) => Math.hypot(a[0] - gx, a[1] - gy) - Math.hypot(b[0] - gx, b[1] - gy));
  for (const [x, y] of spots.slice(0, 200)) {
    if (placeProblem(t, kind, x, y)) {
      const way = gapTo(t, new Set(tilesIn(t, x, y, wide)));
      if (!way) continue;
      t.pave(way);
    }
    const b = t.place(kind, x, y);
    if (b) return b;
  }
}
/** These say most about a save, so they come before the land is full: a port with goods on its shelf, and works that take years. */
const FIRST: Kind[] = ['port', 'gateInn', 'forum', 'greatTemple', 'circus', 'largeBaths', 'elite'];
function fill(t: Town) {
  t.state.money += 60000;
  const there = new Set(t.state.blds.map((b) => b.kind));
  const kinds = [...FIRST, ...(Object.keys(BUILDINGS) as Kind[])];
  const more = new Set(kinds.filter((kind) => kind in BUILDINGS && !there.has(kind)));
  const placed = [...more].flatMap((kind) => put(t, kind) ?? []);
  for (const b of placed) b.site = 0;
  t.rebuild();
  return placed.length;
}
/** The great works begin, and the town has for some months what they ask. */
function begin(t: Town) {
  for (const b of t.state.blds) {
    if (b.kind === 'store') b.stock = { wood: 8 * LOAD, stone: 6 * LOAD, brick: 4 * LOAD };
    if (!b.work || b.work.running) continue;
    if (isPostKind(b.kind) && !b.work.done)
      for (let i = 0; i < (b.kind === 'port' ? PORT.store : 2); i++) {
        b.work.done++;
        postStageDone(t, b);
      }
    const stage = stagesOf(t, b)[b.work.done];
    // Its first answer, or the one that is possible now.
    for (const answer of [undefined, ...(stage?.asks ?? [])])
      if (!t.startStage(b.id, undefined, answer)) break;
  }
  const port = t.state.blds.find((b) => b.kind === 'port');
  if (port) port.stock = { ...port.stock, pottery: 2 * LOAD, wine: LOAD };
  t.rebuild();
}

for (const [i, map] of FREE_MAPS.entries()) {
  const [trade, level] = KINDS_OF_TOWN[(i + turn) % 4];
  const age = 26 + 11 * ((i + 2 * turn) % 4);
  const player = new Steward(map, TRADES[trade], {}, level);
  const { t } = player;
  const live = (ticks: number) => {
    for (let n = 0; n < ticks; n++) {
      if (n % player.ways.pause === 0) player.act();
      t.step();
    }
  };
  live(age * MONTH);
  let name = `${map.key}, ${trade}, ${level}, month ${age}`;
  // One of each that finds a place, so that every kind, shelf and worker of this version is in a save. Each map with a coast too.
  if ((i + turn) % 2 || map.key === 'river-mouth') {
    const more = fill(t);
    live(MONTH);
    begin(t);
    live(2 * MONTH + 333);
    const works = t.state.blds.filter((b) => b.work?.running).map((b) => b.kind);
    const rich = t.state.blds.filter((b) => b.kind === 'elite' && b.house).length;
    const hasPort = t.state.blds.some((b) => b.kind === 'port');
    name += `, and ${more} other kinds`;
    console.log(`${name}. Port: ${hasPort}. Rich houses: ${rich}. In the middle: ${works.join(', ')}`);
  }
  keep(name, saveTown(t, STAMP), 12);
}
for (const nth of [2 * turn, 2 * turn + 5]) {
  const def = SCENARIOS[nth % SCENARIOS.length];
  const [plan] = PLANS[def.id] ?? USUAL_PLANS;
  let text = '';
  playScenario(def, plan, 0, undefined, (t) => {
    if (t.month() === 9) text = saveTown(t, STAMP);
  });
  if (text) keep(`${def.id}, month 9`, text, 6);
}
for (const { name, town } of moments(turn, put)) keep(name, saveTown(town, STAMP), monthsOf(town.state));
await Bun.write(RELEASED, Bun.gzipSync(new TextEncoder().encode(JSON.stringify(packed)), { level: 9 }));

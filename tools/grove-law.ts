// Short random towns with presses. After every tick they ask the laws of the town, and at the end the town and its save live on side
// by side. bun tools/grove-law.ts [first seed] [towns]
import { BUILDINGS } from '../src/data/buildings';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { crossingLine } from '../src/sim/crossingLine';
import { buildCrossing } from '../src/sim/crossings';
import { buildTrough, digDitch, previewDitch, troughProblem } from '../src/sim/ditches';
import { freshBank } from '../src/sim/ditchLine';
import { hasFields, layFarm, restOf, sowFields } from '../src/sim/fields';
import { doorsOf, gapTo, neighbours, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { clearGrove, isPress, layPress, plantGrove, plantOf, plantsOf, restOfPress } from '../src/sim/groves';
import { pumpAt } from '../src/sim/irrigation';
import { buildWheel, proposeWheel, pumpSpots } from '../src/sim/pumpSpots';
import { burnDown } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { compareFuture, TownLaw } from '../test/law';
import { LAWS } from '../test/laws';
import { buildPress, sellJars } from '../test/players/vines';

const RULES = { water: true, fields: true, vines: true };
export function playGroves(seed: number, steps = 40, map = FREE_MAPS[seed % FREE_MAPS.length]) {
  const before = { ...MODES.freePlay };
  Object.assign(MODES.freePlay, RULES);
  try {
    return play(seed, steps, map);
  } finally {
    for (const rule of Object.keys(RULES) as (keyof typeof RULES)[]) MODES.freePlay[rule] = before[rule];
  }
}
function play(first: number, steps: number, map: MapDef) {
  let seed = first * 7919;
  const roll = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
  const pick = <T>(list: T[]) => list[roll(list.length)];
  let t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 20000;
  const { size } = t.map;
  // The old water tower runs already. Without it nobody may build arches.
  for (const b of t.state.blds) if (b.kind === 'conduit') b.work!.done = stagesOf(t, b).length;
  const counts: Record<string, number> = {};
  const done: string[] = [];
  const ready = (kind: Kind, x: number, y: number) => {
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
    if (gap?.length) t.pave(gap);
    const b = t.place(kind, x, y);
    if (!b) return b;
    // It is ready at once, and the carts know their way to it.
    b.site = 0;
    t.rebuild();
    return b;
  };
  const around = (b: Bld, far: number): [number, number] => [
    Math.max(0, Math.min(size - 4, b.x - far + roll(2 * far + 1))),
    Math.max(0, Math.min(size - 4, b.y - far + roll(2 * far + 1))),
  ];
  const near = ({ x, y }: { x: number; y: number }, far: number, is: (tile: number) => boolean) => {
    const found: number[] = [];
    for (let b = Math.max(0, y - far); b < Math.min(size, y + far); b++)
      for (let a = Math.max(0, x - far); a < Math.min(size, x + far); a++)
        if (is(b * size + a)) found.push(b * size + a);
    return found;
  };
  const marshes = [...t.map.terrain.keys()].filter((tile) => t.map.terrain[tile] === TERRAIN.marsh);
  /** Tries straight cuts until one can be dug. */
  const dig = (from: () => number, tries: number, onlyMarsh = false) => {
    for (let i = 0; i < tries; i++) {
      const [start, by, long] = [from(), pick([1, -1, size, -size]), 2 + roll(9)];
      const line = Array.from({ length: long }, (_, k) => start + k * by);
      const plan = previewDitch(t, line);
      if (plan.why || !plan.line || (onlyMarsh && !plan.warning)) continue;
      if (digDitch(t, line, true)) return plan;
    }
    return undefined;
  };
  for (let i = 0, homes = 0; i < 400 && homes < 2 + (first % 5); i++) {
    const [gx, gy] = xyOf(t, t.map.gate);
    const b = ready('plot', Math.max(0, gx - 9 + roll(18)), Math.max(0, gy - 9 + roll(18)));
    if (!b) continue;
    Object.assign(b, { live: true, q: 2, floors: 1 + roll(3), pantry: { grain: 9999 } });
    homes++;
  }
  const kind = first % 2 ? 'winePress' : 'olivePress';
  // Each fourth town begins at a high bank, where a wheel can lift water to its plants.
  const wheels =
    first % 4 ? [] : near({ x: 0, y: 0 }, size - 4, (tile) => !!proposeWheel(t, ...xyOf(t, tile)));
  let isAtBank = false;
  for (let i = 0; wheels.length && i < 200 && !isAtBank; i++) {
    const [wx, wy] = xyOf(t, pick(wheels));
    const [x, y] = [Math.max(0, wx - 8 + roll(14)), Math.max(0, wy - 8 + roll(14))];
    const problem = placeProblem(t, kind, x, y);
    if (problem && problem !== 'street') continue;
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
    if (gap?.length) t.pave(gap);
    isAtBank = !!layPress(t, kind, x, y);
  }
  if (!isAtBank) buildPress(t, kind);
  for (const b of t.state.blds) if (isPress(b)) b.site = 0;
  // Each third town has fine homes that stay fine, with both shops at their door: they buy jars.
  const isFine = first % 3 === 0;
  if (isFine)
    for (const [kind, good] of [
      ['food', 'wine'],
      ['goods', 'oil'],
    ] as const) {
      const homes = t.state.blds.filter(({ kind }) => kind === 'plot');
      for (let i = 0; i < 200; i++) {
        const shop = ready(kind, ...around(pick(homes), 5));
        if (!shop) continue;
        shop.stock[good] = 20;
        break;
      }
    }
  const stayFine = () => {
    if (isFine) for (const b of t.state.blds) if (b.kind === 'plot' && b.live) b.q = 4;
  };
  stayFine();
  // Old plants, so that the first harvest does not take three years.
  for (const one of Object.values(t.state.freePlay!.groves ?? {})) one.since -= 60;
  t.rebuild(true);
  sellJars(t);
  // The family rests, so its people pick. And Undo does not go back to before the first press.
  t.pause(1, true);
  t = new Town(t.map, structuredClone(t.state));
  const jarsAtHome = () => t.state.blds.reduce((sum, b) => sum + (b.wine ?? 0) + (b.oil ?? 0), 0);
  const law = new TownLaw(t, LAWS);
  const presses = () => t.state.blds.filter(isPress);
  const moves: Record<string, () => unknown> = {
    press: () => {
      const near = pick(presses());
      const kind = pick(['winePress', 'olivePress'] as const);
      if (!near) {
        const b = buildPress(t, kind);
        if (b) b.site = 0;
        return b;
      }
      for (let i = 0; i < 40; i++) {
        const [x, y] = around(near, 9);
        if (placeProblem(t, kind, x, y)) continue;
        const b = layPress(t, kind, x, y);
        if (b) b.site = 0;
        return b;
      }
      return null;
    },
    plant: () => {
      const b = pick(presses());
      return b && plantGrove(t, plantOf(b), restOfPress(t, b.id).slice(0, 1 + roll(12)));
    },
    clear: () => {
      const b = pick(presses());
      return b && clearGrove(t, plantsOf(t, b.id).slice(roll(8), 4 + roll(16)));
    },
    'raze press': () => {
      const b = pick(presses());
      return b && t.remove(tileAt(t, b.x, b.y));
    },
    burn: () => {
      const b = pick(presses());
      if (!b || b.site) return false;
      burnDown(t, b);
      return true;
    },
    'raze street': () => {
      const b = pick(presses());
      const door = b && pick(doorsOf(t, b));
      return door !== undefined && t.remove(door);
    },
    street: () => {
      const b = pick(presses());
      return b && t.pave([tileAt(t, ...around(b, 5)), tileAt(t, ...around(b, 5))]);
    },
    farm: () => {
      for (let i = 0; i < 40; i++) {
        const b = layFarm(t, ...around(pick(presses()) ?? t.state.blds[0], 8));
        if (!b) continue;
        b.site = 0;
        return b;
      }
      return false;
    },
    sow: () => {
      const b = pick(t.state.blds.filter(({ kind }) => kind === 'farmhouse'));
      return b && hasFields(t) && sowFields(t, 'wheat', restOf(t, b.id, 'wheat').slice(0, 9));
    },
    ditch: () => {
      const b = pick(presses());
      const sources = b ? near(b, 14, (tile) => freshBank(t.map, tile) || !!pumpAt(t, tile)) : [];
      const dug = sources.length > 0 && dig(() => pick(sources), 60);
      return dug && !dug.warning;
    },
    drain: () => {
      const reeds = pick(marshes);
      if (reeds === undefined) return false;
      const banks = near({ x: reeds % size, y: Math.floor(reeds / size) }, 7, (tile) =>
        freshBank(t.map, tile),
      );
      const dug = banks.length > 0 && dig(() => pick(banks), 90, true);
      return dug && !!dug.warning;
    },
    pump: () => {
      const b0 = pick(presses());
      const at = b0 ? near(b0, 16, (tile) => !!proposeWheel(t, ...xyOf(t, tile))) : [];
      const plan = at.length ? proposeWheel(t, ...xyOf(t, pick(at))) : pick(pumpSpots(t));
      const b = plan && buildWheel(t, plan);
      if (b) b.site = 0;
      return b;
    },
    trough: () => {
      const cuts = (t.state.freePlay!.irrigation?.ditches ?? []).flatMap(({ tiles }) => tiles);
      const places = cuts.flatMap((tile) => neighbours(t, tile)).filter((tile) => !troughProblem(t, tile));
      return places.length > 0 && buildTrough(t, pick(places));
    },
    quarry: () => {
      const at = near({ x: 0, y: 0 }, size - 3, (tile) => {
        const why = placeProblem(t, 'quarry', ...xyOf(t, tile));
        return !why || why === 'street';
      });
      return at.length > 0 && ready('quarry', ...xyOf(t, pick(at)));
    },
    sheep: () => ready('sheep', ...around(pick(presses()) ?? t.state.blds[0], 6)),
    arches: () => {
      const b = pick(presses());
      for (let i = 0; b && i < 60; i++) {
        const [x, y] = around(b, 12);
        const problem = placeProblem(t, 'aqueduct', x, y);
        if (problem && problem !== 'street') continue;
        const tower = ready('aqueduct', x, y);
        if (tower) return true;
      }
      return false;
    },
    priorities: () => {
      const order = [...t.state.freePlay!.staffOrder];
      for (let i = order.length - 1; i > 0; i--) {
        const k = roll(i + 1);
        [order[i], order[k]] = [order[k], order[i]];
      }
      t.setStaffOrder(order);
      return true;
    },
    pause: () => {
      const b = pick(presses());
      if (!b) return false;
      t.pause(b.id, !b.paused);
      return true;
    },
    ferry: () => {
      for (let i = 0; i < 200; i++) {
        const from = roll(size * size);
        const to = from + pick([1, size]) * (4 + roll(3));
        if (crossingLine(t.map, from, to, 'ferry')) return buildCrossing(t, from, to, 'ferry');
      }
      return false;
    },
    store: () => {
      for (let i = 0; i < 30; i++) {
        const b = ready('store', ...around(pick(presses()) ?? t.state.blds[0], 9));
        if (b) return b;
      }
      return false;
    },
    undo: () => t.undo(),
  };
  // Presses must live long enough to press something.
  const often = [
    ...Object.keys(moves),
    ...Object.keys(moves),
    'undo',
    'undo',
    'press',
    'press',
    'store',
    'plant',
    'plant',
    'clear',
  ].filter(
    (what, i) => i >= Object.keys(moves).length || !['raze press', 'burn', 'raze street'].includes(what),
  );
  const reports: string[] = [];
  const ask = (all: boolean) => {
    for (const wrong of law.check(all))
      if (reports.length < 3)
        reports.push(`seed ${first}, tick ${t.state.tick}, after ${done.slice(-5)}: ${wrong}`);
    return reports.length > 0;
  };
  for (let step = 0; step < steps; step++) {
    const what = pick(often);
    if (moves[what]()) {
      done.push(what);
      counts[what] = (counts[what] ?? 0) + 1;
    }
    t.news.length = 0;
    if (ask(true)) break;
    // Mostly some days, now and then a season.
    const wait = roll(3) ? roll(60) : roll(6 * MONTH);
    let isWrong = false;
    for (let i = 0; i < wait && !isWrong; i++) {
      stayFine();
      const jars = jarsAtHome();
      const sold = t.state.coins?.sold?.at(-1) ?? 0;
      const before = (['wine', 'oil'] as const).map((good) => t.state.flows[good]?.made.at(-1) ?? 0);
      t.step();
      t.news.length = 0;
      for (const [n, good] of (['wine', 'oil'] as const).entries())
        counts[good] = (counts[good] ?? 0) + Math.max(0, (t.state.flows[good]?.made.at(-1) ?? 0) - before[n]);
      counts.jars = (counts.jars ?? 0) + Number(jarsAtHome() > jars);
      counts.coins = (counts.coins ?? 0) + Math.max(0, (t.state.coins?.sold?.at(-1) ?? 0) - sold);
      isWrong = ask(false);
    }
    if (isWrong || ask(true)) break;
  }
  if (!reports.length) {
    const late = compareFuture(t, 4 * MONTH);
    if (late) reports.push(`seed ${first}, after ${done.slice(-5)}: ${late.wrong}`);
  }
  return { reports, counts };
}

if (import.meta.main) {
  const [from, towns] = [Number(Bun.argv[2] ?? 1), Number(Bun.argv[3] ?? 30)];
  const all: Record<string, number> = {};
  let bad = 0;
  for (let seed = from; seed < from + towns; seed++) {
    const { reports, counts } = playGroves(seed);
    for (const [what, n] of Object.entries(counts)) all[what] = (all[what] ?? 0) + n;
    if (reports.length) bad++;
    for (const line of reports) console.log(line);
  }
  console.log({ towns, bad, ...all });
}

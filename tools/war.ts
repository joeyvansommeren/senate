// Plays many fights with the real rule, or many years of towns with raids, and prints what came of it.
// Use: bun tools/war.ts fights [seeds]
//      bun tools/war.ts towns <map 0-3> <start> [months] [raids|wars] [way ...]
import { FREE_MAPS } from '../src/data/maps';
import { partnersOf } from '../src/data/trade';
import { OUR_UNITS, UNITS, type Unit } from '../src/data/war/units';
import { AT_WALL } from '../src/data/war/walls';
import { MONTH, SCHEDULE } from '../src/data/year';
import { placeProblem, xyOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Kind } from '../src/sim/types';
import { formBand } from '../src/sim/war/bands';
import { drillLeft, isReady, lacksOf, warOf } from '../src/sim/war/book';
import { ourCaptain, THEIR_CAPTAINS } from '../src/sim/war/captain';
import { findField, landOf, type WallGround } from '../src/sim/war/field';
import { type Captain, fallenOf, type Look, menOf, stepBeat } from '../src/sim/war/fight';
import { flatLand, type Land, SHUT, TOWER, WALL, WOOD } from '../src/sim/war/land';
import { type Comes, type Ground, lineUp, lineUpAtWall, playOut } from '../src/sim/war/line';
import { theirBands } from '../src/sim/war/odds';
import { answerRaid, isAsked, monthsToRaid, raidOf, readyBands, talkNeeds } from '../src/sim/war/raids';
import { chooseWar } from '../src/sim/war/setting';
import { buildWalls, isClosed, mendWall, planTower, wallAt, wallsOf } from '../src/sim/war/walls';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';
import { lead, PLANS, type Plan } from '../test/war/general';
import { homesToHold, planRing } from '../test/war/ring';

const [what = 'fights', ...rest] = process.argv.slice(2);
const GROUND: Ground = { x: 0, y: 0, wide: 24, deep: 16, ours: 0 };
const flat = flatLand(GROUND);
/** Our side stands a level higher. */
const hill: Land = {
  ...flat,
  height: Uint8Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) => (i < 4 * GROUND.wide ? 1 : 0)),
};
const goes: Captain = (f) => f.bands.map(() => ({ manner: 'go' }));
const of = (unit: Unit, n: number, skill = 0): Comes[] => Array.from({ length: n }, () => ({ unit, skill }));

function many(
  ours: Comes[],
  theirs: Comes[],
  seeds: number,
  land: Land = flat,
  isHungry = false,
  isMirror = false,
) {
  const sum = { won: 0, winner: 0, loser: 0, ours: 0, theirs: 0, beats: 0, wonFalls: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const f = playOut(
      lineUp(GROUND, seed * 7919, ours, theirs, isHungry),
      isMirror ? goes : THEIR_CAPTAINS.road,
      land,
      isMirror ? goes : ourCaptain,
    );
    const parts = [fallenOf(f, 0) / menOf(f, 0), fallenOf(f, 1) / menOf(f, 1)];
    sum.won += f.winner === 0 ? 1 : 0;
    sum.winner += parts[f.winner!];
    sum.loser += parts[1 - f.winner!];
    sum.ours += parts[0];
    sum.theirs += parts[1];
    if (f.winner === 0) sum.wonFalls += parts[0];
    sum.beats += f.beat;
  }
  const p = (n: number) => `${Math.round((100 * n) / seeds)}`.padStart(3);
  return `won ${p(sum.won)}  winner loses ${p(sum.winner)}  loser ${p(sum.loser)}  ours ${p(sum.ours)}  theirs ${p(sum.theirs)}  seconds ${Math.round(sum.beats / seeds)}`;
}

if (what === 'fights') {
  const seeds = Number(rest[0] ?? 1000);
  console.log('Falls in percent of the men of a side.');
  for (const unit of [...OUR_UNITS, 'roadman'] as Unit[])
    for (const n of [1, 2, 3, 5])
      console.log(`even, ${n} ${unit}`.padEnd(34), many(of(unit, n), of(unit, n), seeds, flat, false, true));
  console.log('--- against the road band, our captain');
  const rows: [string, Comes[], number][] = [
    ['1 neighbours, 16 men', of('levy', 1), 1],
    ['1 spears, 16 men', of('spearman', 1), 1],
    ['1 neighbours, 32 men', of('levy', 1), 2],
    ['1 spears, 32 men', of('spearman', 1), 2],
    ['2 neighbours, 32 men', of('levy', 2), 2],
    ['neighbours and spears, 32 men', [...of('levy', 1), ...of('spearman', 1)], 2],
    ['2 neighbours, 48 men', of('levy', 2), 3],
    ['neighbours and spears, 48 men', [...of('levy', 1), ...of('spearman', 1)], 3],
    ['2 spears, 48 men', of('spearman', 2), 3],
    ['3 neighbours, 48 men', of('levy', 3), 3],
    ['3 mixed, 64 men', [...of('levy', 1), ...of('spearman', 2)], 4],
  ];
  for (const [name, ours, n] of rows) {
    const theirs = of('roadman', n);
    console.log(name.padEnd(34), many(ours, theirs, seeds));
    console.log('   on a hill'.padEnd(34), many(ours, theirs, seeds, hill));
    console.log('   hungry'.padEnd(34), many(ours, theirs, seeds, flat, true));
  }
  console.log(
    'weights',
    Object.entries(UNITS)
      .map(([u, d]) => `${u} ${d.weight}`)
      .join(', '),
  );
}

// ---------- towns ----------
// Use: bun tools/war.ts towns <map 0-3> <start> [months] [setting]. The steward plays the same town with each way to meet a raid. One line
// of JSON for each way.
type Way = 'peace' | 'give' | 'pay' | 'talk' | 'neighbours' | 'spears' | 'javelins' | 'wall' | 'fence';
const WAYS: Way[] = ['peace', 'give', 'pay', 'talk', 'neighbours', 'spears', 'javelins', 'wall', 'fence'];
const COMES_IN = [
  'taxes',
  'sold',
  'gold',
  'rewards',
  'wages',
  'upkeep',
  'bought',
  'raids',
  'building',
  'works',
] as const;

/** The first free place beside a street, the nearest to the gate. */
function putNear(t: Town, kind: Kind) {
  const { size } = t.map;
  const [gx, gy] = xyOf(t, t.map.gate);
  let best: { x: number; y: number; far: number } | undefined;
  for (let tile = 0; tile < size * size; tile++) {
    const [x, y] = xyOf(t, tile);
    const far = Math.abs(x - gx) + Math.abs(y - gy);
    if ((!best || far < best.far) && !placeProblem(t, kind, x, y)) best = { x, y, far };
  }
  return best && t.place(kind, best.x, best.y);
}
/** What this player does for the defence, once in a while. */
function defend(t: Town, way: Way) {
  const book = warOf(t);
  if (!book || way === 'peace') return;
  const raid = book.coming;
  if (raid && !raid.answer) {
    if (way === 'talk') {
      const { plots } = talkNeeds(t, raid);
      if (isAsked(t, raid)) for (let n = plots?.now ?? 0; n < (plots?.wants ?? 0); n++) putNear(t, 'plot');
      if (!answerRaid(t, 'talk') && monthsToRaid(t, raid) <= 1) answerRaid(t, 'pay');
    } else if (way === 'pay' || way === 'give') answerRaid(t, way);
  }
  if (way === 'wall' || way === 'fence') {
    // He closes the town when he has the coins, builds two towers beside a gate, and keeps one band of neighbours for it.
    const walls = wallsOf(t);
    const homes = homesToHold(t);
    if (!walls.length && countPeople(t) >= 280 && t.state.money > 550) {
      const plan = planRing(t, homes, 0, way === 'fence' ? 'fence' : 'wall');
      if (plan && t.state.money - plan.coins > 50) buildWalls(t, plan);
    }
    for (const w of walls) if (w.broken && !w.ticksLeft) mendWall(t, w);
    // The town grew past its wall.
    if (walls.length && !isClosed(t) && walls.every(({ ticksLeft }) => !ticksLeft) && t.state.money > 500) {
      const plan = planRing(t, homes, 0, way === 'fence' ? 'fence' : 'wall');
      if (plan) buildWalls(t, plan);
    }
    // Two towers beside a gate, so that small bands walk on.
    if (isClosed(t) && t.state.money > 400 && walls.filter(({ kind }) => kind === 'tower').length < 2) {
      const [gate] = walls.filter(({ kind }) => kind === 'gate');
      const [x, y] = xyOf(t, gate?.tiles[1] ?? 0);
      const near = Array.from({ length: 24 * 24 }, (_, i) => [x - 12 + (i % 24), y - 12 + Math.floor(i / 24)])
        .filter(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 3)
        .sort(
          (one, other) =>
            Math.abs(one[0] - x) + Math.abs(one[1] - y) - Math.abs(other[0] - x) - Math.abs(other[1] - y),
        )
        .map(([a, b]) => planTower(t, a, b))
        .find((plan) => !plan.why && plan.parts[0].tiles.some((tile) => wallAt(t, tile)));
      if (near) buildWalls(t, near);
    }
    if (raid && isAsked(t, raid)) answerRaid(t, 'shut');
  }
  if (!['neighbours', 'spears', 'javelins', 'wall', 'fence'].includes(way)) return;
  const has = (kind: Kind) => t.state.blds.some((b) => b.kind === kind);
  const wanted: Kind[] =
    way === 'spears'
      ? ['armoury', 'shieldshop', 'drillfield', 'warsmithy']
      : way === 'javelins'
        ? ['armoury', 'shieldshop', 'drillfield']
        : ['armoury', 'shieldshop'];
  if (countPeople(t) >= 280 && t.state.money > 500) {
    const next = wanted.find((kind) => !has(kind));
    if (next) putNear(t, next);
  }
  for (const partner of partnersOf(t.map))
    for (const good of ['iron', 'wood'] as const)
      if (t.rules.goods.includes(good) && mostLoads(t, partner, good, 'buy') > 0 && has('shieldshop'))
        t.setTrade(partner, good, { kind: 'buy', loads: good === 'iron' ? 1 : 3 });
  formBand(t, way === 'spears' ? 'spearman' : way === 'javelins' ? 'peltast' : 'levy');
  if (raid && isAsked(t, raid) && way !== 'wall' && way !== 'fence') answerRaid(t, 'go');
}
function town(mapAt: number, start: number, months: number, setting: 'raids' | 'wars', way: Way) {
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[start % 5]);
  const { t } = player;
  varied(t, start);
  if (way !== 'peace') chooseWar(t, setting);
  let coins = 0;
  let ready = 0;
  let saved = 0;
  let asked = 0;
  while (t.month() < months) {
    if (t.state.tick % player.ways.pause === 0) {
      // For a wall he saves: a year at most without other plans.
      const isSaving =
        (way === 'wall' || way === 'fence') &&
        !wallsOf(t).length &&
        countPeople(t) >= 280 &&
        saved < 12 * MONTH;
      if (isSaving) saved += player.ways.pause;
      else player.act();
      defend(t, way);
    }
    t.step();
    t.news = [];
    if (t.state.tick % MONTH === SCHEDULE.taxes)
      coins += COMES_IN.reduce((sum, kind) => sum + (t.state.coins?.[kind]?.at(-2) ?? 0), 0);
    const raid = raidOf(t);
    if (raid && raid.due === t.month() && t.state.tick % MONTH === 400) {
      asked += Math.ceil(raid.men / 16);
      ready += readyBands(t).length;
    }
    if (t.state.freePlay!.ruined) break;
  }
  const past = warOf(t)?.past ?? [];
  const sum = (pick: (one: (typeof past)[number]) => number) => past.reduce((all, one) => all + pick(one), 0);
  return {
    map: FREE_MAPS[mapAt].key,
    start,
    way,
    people: countPeople(t),
    coins: Math.round(coins),
    money: Math.round(t.state.money),
    ruined: t.state.freePlay!.ruined,
    raids: past.map(({ how, men, month }) => `${month}:${men}:${how}`),
    bands: `${ready} of ${asked}`,
    called: sum((one) => one.ours?.called ?? 0),
    hurt: sum((one) => one.ours?.hurt ?? 0),
    died: sum((one) => one.ours?.died ?? 0),
    paid: sum((one) => one.coins ?? 0),
    loads: sum((one) => one.loads ?? 0),
    worth: sum((one) => one.worth ?? 0),
    ends: (warOf(t)?.settled ?? []).map(({ who, month, how }) => `${month}:${who}:${how}`),
    walls: wallsOf(t).length,
  };
}
if (what === 'towns') {
  const [mapAt = 0, start = 0, months = 144] = rest.filter((a) => /^\d+$/.test(a)).map(Number);
  const setting = rest.includes('wars') ? 'wars' : 'raids';
  const ways = WAYS.filter((way) => rest.includes(way));
  for (const way of ways.length ? ways : WAYS)
    console.log(JSON.stringify(town(mapAt, start, months, setting, way)));
}

// ---------- the first word ----------
// Use: bun tools/war.ts first <map 0-3> <start>. A player who does nothing for his defence until he hears why they come. Then he builds the
// four houses, buys what the shops want and forms one band of spears. Months after the word at which each link was there.
if (what === 'first') {
  const [mapAt = 0, start = 0] = rest.map(Number);
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[start % 5]);
  const { t } = player;
  varied(t, start);
  chooseWar(t, 'raids');
  const at: Record<string, number> = {};
  const mark = (name: string, is: boolean) => {
    const raid = raidOf(t)!;
    if (is) at[name] ??= Math.round(10 * (t.state.tick / MONTH - raid.told)) / 10;
  };
  const kinds: Kind[] = ['armoury', 'shieldshop', 'warsmithy', 'drillfield'];
  let raid = raidOf(t);
  const begun = { money: 0, people: 0, season: 0 };
  while (t.month() < 160 && !(raid && t.month() >= raid.due)) {
    if (t.state.tick % player.ways.pause === 0) {
      player.act();
      if (raid) {
        for (const kind of kinds) if (!t.state.blds.some((b) => b.kind === kind)) putNear(t, kind);
        for (const partner of partnersOf(t.map))
          for (const [good, loads] of [
            ['iron', 1],
            ['wood', 3],
            ['wool', 1],
          ] as const)
            if (t.rules.goods.includes(good) && t.state.blds.some((b) => b.kind === 'store'))
              t.setTrade(partner, good, {
                kind: 'buy',
                loads: Math.min(loads, mostLoads(t, partner, good, 'buy')),
              });
        if (!warOf(t)!.bands.length) formBand(t, 'spearman');
      }
    }
    t.step();
    t.news = [];
    if (!raid) {
      raid = raidOf(t);
      if (raid)
        Object.assign(begun, {
          money: Math.round(t.state.money),
          people: countPeople(t),
          season: raid.told % 12,
        });
    }
    if (!raid) continue;
    for (const kind of kinds)
      mark(
        kind,
        t.state.blds.some((b) => b.kind === kind && !b.site),
      );
    const [band] = warOf(t)!.bands;
    if (!band) continue;
    mark('band', true);
    mark('shields', (band.arms.shields ?? 0) >= band.men.length);
    mark('blades', (band.arms.blades ?? 0) >= band.men.length);
    mark('drilled', !drillLeft(band));
    mark('ready', isReady(band));
  }
  const stock = (good: 'iron' | 'wood' | 'wool') =>
    t.state.blds.reduce((n, b) => n + (b.stock?.[good] ?? 0), 0);
  console.log(
    JSON.stringify({
      map: FREE_MAPS[mapAt].key,
      start,
      ...begun,
      ...at,
      ...(at.ready === undefined &&
        raid && {
          lacks: warOf(t)!.bands[0] && lacksOf(warOf(t)!.bands[0]),
          iron: stock('iron'),
          wood: stock('wood'),
          wool: stock('wool'),
        }),
      never: !raid,
    }),
  );
}

// ---------- orders ----------
// Use: bun tools/war.ts orders [seeds]. The same fights with our captain, and with a player who has a plan (test/war/general.ts): on open
// ground, on ground with a feature, and on the fields that the game finds on the four maps.
function grounds(): [name: string, land: Land][] {
  const make = (
    kind: (x: number, y: number) => number,
    height: (x: number, y: number) => number = () => 0,
  ): Land => {
    const all = (of: typeof kind) =>
      Uint8Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) =>
        of(i % GROUND.wide, Math.floor(i / GROUND.wide)),
      );
    return { ...flat, kind: all(kind), height: all(height) };
  };
  return [
    ['open', flat],
    [
      'a slope in the middle',
      make(
        () => 0,
        (_, y) => (y < 7 ? 1 : 0),
      ),
    ],
    ['a wood on one side', make((x, y) => (x > 13 && x < 20 && y > 4 && y < 10 ? WOOD : 0))],
    ['a street between houses', make((x, y) => (y > 5 && y < 9 && (x < 11 || x > 12) ? SHUT : 0))],
    ['a bridge', make((x, y) => (y === 7 && x !== 12 ? SHUT : 0))],
  ];
}
if (what === 'orders') {
  const seeds = Number(rest[0] ?? 400);
  const armies: [string, Comes[], number][] = [
    ['1 levy v 1', of('levy', 1), 1],
    ['1 spear v 2', of('spearman', 1), 2],
    ['2 levy v 2', of('levy', 2), 2],
    ['2 levy v 3', of('levy', 2), 3],
    ['levy, spear v 3', [...of('levy', 1), ...of('spearman', 1)], 3],
    ['2 spear v 4', of('spearman', 2), 4],
    ['3 levy v 4', of('levy', 3), 4],
  ];
  const run = (ground: Ground, land: Land, ours: Comes[], n: number, plan: Plan, from = 1, to = seeds) => {
    let [won, fell, beats] = [0, 0, 0];
    for (let seed = from; seed <= to; seed++) {
      const f = lineUp(ground, seed * 7919, ours, of('roadman', n));
      while (f.winner === undefined) {
        lead(f, land, plan);
        stepBeat(f, [ourCaptain, THEIR_CAPTAINS.road], land);
      }
      if (f.winner === 0) won++;
      fell += fallenOf(f, 0) / menOf(f, 0);
      beats += f.beat;
    }
    const all = to - from + 1;
    return { won: won / all, fell: fell / all, beats: beats / all };
  };
  const p = (part: number) => `${Math.round(100 * part)}`.padStart(3);
  const sums = { captain: 0, orders: 0, rows: 0 };
  const places: [string, (bands: number) => [Ground, Land]][] = [
    ...grounds().map(([name, land]): (typeof places)[number] => [name, () => [GROUND, land]]),
    // An empty map. The gate and the way in are there.
    ...FREE_MAPS.map((map): (typeof places)[number] => {
      const t = new Town(map, 'freePlay');
      return [
        `the field at ${map.key}`,
        (bands) => {
          const ground = findField(t, undefined, bands);
          return [ground, landOf(t, ground)];
        },
      ];
    }),
  ];
  for (const [name, placeFor] of places) {
    console.log(`--- ${name}`);
    for (const [army, ours, n] of armies) {
      const [ground, land] = placeFor(Math.max(ours.length, n));
      const captain = run(ground, land, ours, n, 'captain');
      // He learned on other days which plan fits here.
      const [best] = PLANS.map((plan) => ({
        plan,
        ...run(ground, land, ours, n, plan, 100001, 100060),
      })).sort((a, b) => b.won - a.won || a.fell - b.fell);
      const orders = run(ground, land, ours, n, best.plan);
      sums.captain += captain.won;
      sums.orders += orders.won;
      sums.rows++;
      console.log(
        `${army.padEnd(18)} captain ${p(captain.won)} won ${p(captain.fell)} fall | orders ${p(orders.won)} won ${p(orders.fell)} fall ${p(orders.beats / 100)} s  ${best.plan}`,
      );
    }
  }
  console.log(`mean: captain ${p(sums.captain / sums.rows)}, orders ${p(sums.orders / sums.rows)}`);
}

// ---------- at the wall ----------
// Use: bun tools/war.ts wall [seeds]. A straight wall across the ground with a gate in its middle, ours on it, and towers behind it.
if (what === 'wall') {
  const seeds = Number(rest[0] ?? 300);
  const isFence = rest.includes('fence');
  const row = 4;
  const at = (x: number, y: number) => y * GROUND.wide + x;
  const all = Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) => i);
  const land: Land = {
    ...flat,
    kind: Uint8Array.from(all, (i) =>
      Math.floor(i / GROUND.wide) === row ? (i % GROUND.wide === 12 ? TOWER : WALL) : 0,
    ),
    inside: Uint8Array.from(all, (i) => (Math.floor(i / GROUND.wide) < row ? 1 : 0)),
  };
  const place = (x: number, y: number, look: Look) => ({ x: x * 16 + 8, y: y * 16 + 8, look });
  const spread = (n: number, y: number, look: Look, skip = 0) =>
    Array.from({ length: n }, (_, i) =>
      place(Math.round(12 + (i - (n - 1) / 2) * 5) + (skip && n % 2 ? skip : 0), y, look),
    );
  const rows: [string, Comes[], number, number][] = [];
  for (const [name, ours] of [
    ['1 neighbours', of('levy', 1)],
    ['1 spears', of('spearman', 1)],
    ['2 neighbours', of('levy', 2)],
    ['2 mixed', [...of('levy', 1), ...of('spearman', 1)]],
  ] as [string, Comes[]][])
    for (const n of [1, 2, 3, 4]) for (const towers of [0, 2]) rows.push([name, ours, n, towers]);
  for (const [name, ours, n, towers] of rows) {
    let [won, holes, fell, theirs, beats] = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= seeds; seed++) {
      const wall: WallGround = {
        ...GROUND,
        places: [...spread(ours.length, row, 0, 2), ...spread(n, 12, 2)],
        walls: Array.from({ length: GROUND.wide }, (_, x) => ({
          tile: at(x, row),
          left: AT_WALL.holds[x === 12 ? 'gate' : isFence ? 'fence' : 'wall'],
          ...(isFence && x !== 12 && { low: true as const }),
        })),
        towers: [6, 18].slice(0, towers).map((x) => ({ x: x * 16, y: row * 16, left: AT_WALL.silent })),
        seats: [],
      };
      const f = playOut(lineUpAtWall(wall, seed * 7919, ours, of('roadman', n)), THEIR_CAPTAINS.road, land);
      if (f.winner === 0) won++;
      if (f.walls!.some(({ left }) => left <= 0)) holes++;
      fell += fallenOf(f, 0) / menOf(f, 0);
      theirs += fallenOf(f, 1) / menOf(f, 1);
      beats += f.beat;
    }
    const p = (part: number) => `${Math.round((100 * part) / seeds)}`.padStart(3);
    console.log(
      `${name.padEnd(14)} v ${n}, ${towers} towers: won ${p(won)} holes ${p(holes)} ours fall ${p(fell)} theirs ${p(theirs)} ${Math.round(beats / seeds)} s`,
    );
  }
}

// Use: bun tools/war.ts bands [seeds]. Which bands of ours hold the road band, by the number of its men.
if (what === 'bands') {
  const seeds = Number(rest[0] ?? 200);
  const with2: [string, Comes[]][] = [];
  OUR_UNITS.forEach((one, i) => {
    with2.push([one, of(one, 1)]);
    for (const other of OUR_UNITS.slice(i))
      with2.push([`${one}, ${other}`, [...of(one, 1), ...of(other, 1)]]);
  });
  with2.push(['3 neighbours', of('levy', 3)]);
  for (const other of OUR_UNITS) with2.push([`2 spears, ${other}`, [...of('spearman', 2), ...of(other, 1)]]);
  console.log(
    'won, and ours who fall, of 100'.padEnd(34),
    [16, 32, 48, 64].map((n) => String(n).padStart(11)).join(''),
  );
  for (const [name, ours] of with2) {
    const cells = [16, 32, 48, 64].map((men) => {
      const theirs = theirBands({ who: 'road', men } as Parameters<typeof theirBands>[0]);
      let [won, fell] = [0, 0];
      for (let seed = 1; seed <= seeds; seed++) {
        const f = playOut(lineUp(GROUND, seed * 7919, ours, theirs), THEIR_CAPTAINS.road, flat);
        won += f.winner === 0 ? 1 : 0;
        fell += fallenOf(f, 0) / menOf(f, 0);
      }
      return `${Math.round((100 * won) / seeds)} (${Math.round((100 * fell) / seeds)})`.padStart(11);
    });
    console.log(name.padEnd(34), cells.join(''));
  }
}

// ---------- who is good against whom ----------
// Use: bun tools/war.ts table [seeds]. One band against one, each with the captain of its side. Then the same
// with a band of spears beside each of them, for nobody comes alone.
if (what === 'table') {
  const seeds = Number(rest[0] ?? 200);
  const units: Unit[] = [...OUR_UNITS, 'roadman', 'roadslinger', 'roadrider'];
  const share = (ours: Comes[], theirs: Comes[], land: Land) => {
    let won = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      // One side comes and the other one waits, each half of the time.
      const waits = seed % 2;
      const f = playOut(
        lineUp(GROUND, seed * 7919, waits ? ours : theirs, waits ? theirs : ours),
        THEIR_CAPTAINS.road,
        land,
      );
      won += f.winner === (waits ? 0 : 1) ? 1 : 0;
    }
    return String(Math.round((100 * won) / seeds)).padStart(12);
  };
  const wood: Land = { ...flat, kind: Uint8Array.from(flat.kind, () => WOOD) };
  for (const [title, land, beside] of [
    ['one against one', flat, []],
    ['with spears beside both', flat, of('spearman', 1)],
    ['one against one, among trees', wood, []],
  ] as [string, Land, Comes[]][]) {
    console.log(`\n${title}: fights won of 100 by the row`);
    console.log(''.padEnd(12), units.map((unit) => unit.padStart(12)).join(''));
    for (const unit of OUR_UNITS)
      console.log(
        unit.padEnd(12),
        units.map((other) => share([...beside, ...of(unit, 1)], [...beside, ...of(other, 1)], land)).join(''),
      );
  }
}

// ---------- engines ----------
// Use: bun tools/war.ts siege [seeds]. Unpaid soldiers before a real wall with one gate: what each engine changes, and what helps.
if (what === 'siege') {
  const seeds = Number(rest[0] ?? 100);
  const row = 4;
  const all = Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) => i);
  const isFence = rest.includes('fence');
  const land: Land = {
    ...flat,
    kind: Uint8Array.from(all, (i) =>
      Math.floor(i / GROUND.wide) === row ? (i % GROUND.wide === 12 ? TOWER : WALL) : 0,
    ),
    inside: Uint8Array.from(all, (i) => (Math.floor(i / GROUND.wide) < row ? 1 : 0)),
  };
  const place = (x: number, y: number, look: Look) => ({ x: x * 16 + 8, y: y * 16 + 8, look });
  const theirs: [string, Comes[]][] = [
    [],
    ['ladders'],
    ['ram'],
    ['onager'],
    ['ladders', 'ram', 'onager'],
  ].map((brings) => [
    brings.join('+') || 'nothing',
    theirBands({ who: 'unpaid', men: 48, brings } as unknown as Parameters<typeof theirBands>[0], true),
  ]);
  const ours: [string, Comes[], number][] = [
    ['1 spears', of('spearman', 1), 0],
    ['2 spears', of('spearman', 2), 0],
    ['2 spears, 2 towers', of('spearman', 2), 2],
    ['spears, archers', [...of('spearman', 1), ...of('archer', 1)], 0],
    ['2 spears, bolt thrower', [...of('spearman', 2), ...of('ballista', 1)], 0],
    ['same, 2 towers', [...of('spearman', 2), ...of('ballista', 1)], 2],
    ['3 spears', of('spearman', 3), 0],
  ];
  console.log(
    `48 men, ${isFence ? 'fence' : 'wall'}: won, broken out (o), climbed (c), towers silent (t), seconds`,
  );
  console.log(''.padEnd(24), theirs.map(([name]) => name.padStart(24)).join(''));
  for (const [name, list, towers] of ours) {
    const cells = theirs.map(([, others]) => {
      let [won, broken, climbed, silent, beats] = [0, 0, 0, 0, 0];
      for (let seed = 1; seed <= seeds; seed++) {
        const spots = towers ? [6, 18] : [];
        const wall: WallGround = {
          ...GROUND,
          places: [
            ...list.map((_, i) => place([10, 15, 5, 20][i], row, 0)),
            ...others.map((_, i) => place([7, 12, 17, 10, 14][i], i > 2 ? 12 : 10, 2)),
          ],
          walls: Array.from({ length: GROUND.wide }, (_, x) => ({
            tile: row * GROUND.wide + x,
            left: AT_WALL.holds[x === 12 ? 'gate' : isFence ? 'fence' : 'wall'],
            ...(x === 12 && { gate: true as const }),
            ...(isFence && x !== 12 && { low: true as const }),
          })),
          towers: spots.map((x) => ({ x: x * 16, y: row * 16, left: AT_WALL.silent })),
          seats: [...spots.map((x) => ({ x: x * 16, y: row * 16, look: 0 as Look })), place(12, 1, 0)],
        };
        const f = playOut(lineUpAtWall(wall, seed * 7919, list, others), THEIR_CAPTAINS.unpaid, land);
        won += f.winner === 0 ? 1 : 0;
        broken += f.walls!.some(({ left }) => left <= 0) ? 1 : 0;
        climbed += f.walls!.some(({ left, up = 0 }) => left > 0 && up >= AT_WALL.climbs) ? 1 : 0;
        silent += f.towers?.some(({ left }) => left <= 0) ? 1 : 0;
        beats += f.beat;
      }
      const p = (n: number) => Math.round((100 * n) / seeds);
      return `${p(won)} o${p(broken)} c${p(climbed)} t${p(silent)} ${Math.round(beats / seeds)}s`.padStart(
        24,
      );
    });
    console.log(name.padEnd(24), cells.join(''));
  }
}

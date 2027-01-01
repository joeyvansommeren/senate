// Towns in the middle of something, for tools/pack-towns.ts: a raid on its way to a wall, a fight in a war, each episode of the saga and what
// comes after it, and a town with an aim of its own. They grow as the other ones do, and then it happens to them by the rules of the game.

import { LOAD } from '../src/data/goods';
import type { Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import type { Enemy } from '../src/data/war/enemies';
import { MONTH } from '../src/data/year';
import { aimsToChoose, chooseAim } from '../src/sim/aim';
import { goOn, keepTown, sagaOf } from '../src/sim/saga';
import { letterNow, scenarioReport, whyNotAnswer } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import type { Bld, Kind, WarSetting } from '../src/sim/types';
import { formBand } from '../src/sim/war/bands';
import { warOf } from '../src/sim/war/book';
import { answerRaid, sendRaid } from '../src/sim/war/raids';
import { chooseWar } from '../src/sim/war/setting';
import { buildWalls, wallsOf } from '../src/sim/war/walls';
import { playRivers, RIVER_ROADS } from '../test/players/rivers';
import { Steward, TRADES, type Trade } from '../test/players/steward';
import { homesToHold, planRing } from '../test/war/ring';

export interface Moment {
  name: string;
  town: Town;
}
type Put = (t: Town, kind: Kind) => Bld | undefined;
const lives = (player: Steward, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    if (i % player.ways.pause === 0) player.act();
    player.t.step();
    player.t.news.length = 0;
  }
};
const steps = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
};
const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state));

// ---------- the war ----------
/** A grown town that chose this, with two bands that have their arms, and a wall round its homes when the land allows one. */
function armed(nth: number, trade: Trade, level: Level, setting: WarSetting, put: Put): Steward {
  const map = FREE_MAPS[nth % FREE_MAPS.length];
  const player = new Steward(map, trade, {}, level);
  const { t } = player;
  lives(player, 44 * MONTH);
  chooseWar(t, setting);
  // What they chose begins on the first of January, and before that nobody can build for it.
  lives(player, 13 * MONTH);
  t.state.money += 4000;
  for (const kind of ['armoury', 'shieldshop', 'warsmithy', 'drillfield'] as const) {
    const b = put(t, kind);
    if (!b) throw new Error(`${map.key}: no place for the ${kind}`);
    b.site = 0;
  }
  t.rebuild();
  for (const unit of ['spearman', 'levy'] as const) {
    const band = formBand(t, unit);
    if (!band) continue;
    band.arms = unit === 'levy' ? { shields: 16 } : { shields: 16, blades: 16 };
    band.drill = 4;
  }
  return player;
}
/** A stone wall if the town can, or else a fence. Gives its name. */
function walled(t: Town): string {
  t.state.money += 1500;
  let why = 'no line';
  for (const kind of ['wall', 'fence'] as const)
    for (const others of [0, 4, 10]) {
      const plan = planRing(t, homesToHold(t, others), 1, kind);
      if (!plan) continue;
      why = buildWalls(t, plan);
      if (!why) return kind;
    }
  throw new Error(`${t.map.key}: no wall, ${why}`);
}
function* wars(turn: number, put: Put): Generator<Moment> {
  const raided = armed(turn, TRADES.pottery, 'roman', 'raids', put);
  const kind = walled(raided.t);
  // A month's clay and wood each month, for the kilns take it too. So some parts are ready when somebody comes, and others are not.
  for (let month = 0; month < 5; month++) {
    for (const b of raided.t.state.blds)
      if (b.kind === 'store') b.stock = { clay: 8 * LOAD, wood: 6 * LOAD, pottery: LOAD };
    lives(raided, MONTH);
  }
  sendRaid(raided.t, 4);
  lives(raided, MONTH + 222);
  const walls = wallsOf(raided.t);
  const ready = walls.filter((w) => !w.ticksLeft).length;
  yield {
    name: `${raided.t.map.key}, raids, ${ready} of ${walls.length} parts of a ${kind}`,
    town: raided.t,
  };

  const who: Enemy = (['unpaid', 'valley'] as Enemy[])[turn % 2];
  const { t } = armed(turn + 1, TRADES.mixed, 'stern', 'wars', put);
  sendRaid(t, 1, 32, who);
  answerRaid(t, 'go');
  for (let i = 0; i < 3 * MONTH && !warOf(t)?.fight; i++) t.step();
  if (!warOf(t)?.fight) throw new Error(`${t.map.key}: nobody fights`);
  steps(t, 9);
  yield { name: `${t.map.key}, war, in a fight with ${who}`, town: t };
}

// ---------- the saga ----------
/** Nobody does anything but read, until this is over or so many months have passed. */
function reads(t: Town, months: number) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const end = t.month() + months;
  while (!scenarioReport(t) && !t.state.freePlay!.ruined && t.month() < end) {
    const letter = letterNow(t);
    if (letter) t.answerLetter(letter.choices.find((choice) => !whyNotAnswer(t, choice))?.id);
    else t.step();
    t.news.length = 0;
  }
}
function* rivers(turn: number): Generator<Moment> {
  const [road, other] = [RIVER_ROADS[turn % 2], RIVER_ROADS[(turn + 1) % 2]];
  const midway: Town[] = [];
  const years = playRivers(road, 0, 3, (t) => {
    const { began, done } = sagaOf(t)!;
    if (t.month() - began === 9) midway[done.length] = copyOf(t);
  });
  for (const [i, town] of midway.entries())
    yield { name: `the rivers, ${road.name}, episode ${i + 1}, month 9`, town };
  if (years.length < 3 || midway.length < 3)
    throw new Error(`The saga stopped after ${years.length} episodes`);
  const end = years[2].town;
  if (!keepTown(end)) throw new Error('The saga gives no free town');
  yield { name: `the rivers, ${road.name}, kept as a free town`, town: end };

  // The second episode is lost, and he goes on with what happened.
  let second: Town | undefined;
  playRivers(other, 0, 2, (t) => {
    const { began, done } = sagaOf(t)!;
    if (done.length === 1 && t.month() - began === 2) second = copyOf(t);
  });
  if (!second) throw new Error('Nobody came to the second episode');
  reads(second, 60);
  const third = scenarioReport(second)?.isWon === false && goOn(second, { withScar: true });
  if (!third) throw new Error('The second episode was not lost');
  reads(third, 5);
  yield { name: `the rivers, ${other.name}, episode 3 after a loss`, town: third };
}

// ---------- an aim ----------
function aimed(turn: number): Moment {
  const player = new Steward(FREE_MAPS[(turn + 2) % 3], TRADES.mixed, { people: 2000 }, 'roman');
  const { t } = player;
  while (!aimsToChoose(t).length && t.month() < 160) lives(player, MONTH);
  const all = aimsToChoose(t);
  const [first, second] = [all[0], all[1 + (turn % Math.max(1, all.length - 1))]];
  // He changes his mind once, so the save also keeps one that was put away.
  if (!chooseAim(t, first)) throw new Error(`${t.map.key}: no aim`);
  lives(player, 3 * MONTH);
  if (second) chooseAim(t, second);
  lives(player, 3 * MONTH + 111);
  return { name: `${t.map.key}, aim ${second}, ${first} put away`, town: t };
}

export function* moments(turn: number, put: Put): Generator<Moment> {
  yield* wars(turn, put);
  yield* rivers(turn);
  yield aimed(turn);
}

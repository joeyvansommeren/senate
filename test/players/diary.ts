// Lets a player play, and writes down each month and each good moment.
import { MONTH, TICK_MS } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { foodMonths, stockOf } from '../../src/sim/goods';
import { countPeople, missingNeeds } from '../../src/sim/homes';
import { countJobs, countWorkers, filledJobs } from '../../src/sim/staff';
import { goals, guide, wall } from '../../src/sim/story';
import type { News } from '../../src/sim/types';
import { templeStage } from '../../src/sim/works';
import type { Player } from './player';

/** The guide is read once a second. */
const LOOK = 20;

export interface MonthRow {
  /** Months since the episode began, from 1. */
  n: number;
  month: number;
  money: number;
  people: number;
  /** Below 0 = so many hands are missing. */
  free: number;
  food: number;
  homes: [plot: number, bare: number, plain: number, decent: number];
  settled: number;
  stock: { grain: number; clay: number; wood: number; pottery: number };
  delivered: number;
  temple: number;
  goals: string;
  deeds: number;
  /** Homes that lost a quality, with the need that they missed; "left" = the family is gone. */
  downs: string[];
  did: string[];
}
export interface Moment {
  /** Seconds at speed 1 since the episode began. */
  at: number;
  what: News['what'] | 'did';
  key?: string;
}
export interface Diary {
  rows: MonthRow[];
  moments: Moment[];
  lowest: number;
  /** Each new task of the guide. */
  tasks: { at: number; text: string }[];
  /** Months until the end, 0 = it did not end. */
  ended: number;
  ruined: boolean;
}

/** Plays until the episode ends, or so many months. */
export function playEpisode(
  player: Player,
  most: number,
  eachMonth?: (n: number, player: Player) => void,
): Diary {
  const { t } = player;
  const story = t.state.story!;
  const diary: Diary = { rows: [], moments: [], tasks: [], lowest: t.state.money, ended: 0, ruined: false };
  const begin = story.began * MONTH;
  let row = newRow();
  while (story.card >= 0) player.act();
  t.news = [];
  while (!story.ended && !story.ruined && t.state.tick < begin + most * MONTH) {
    if ((t.state.tick - begin) % player.habits.pause === 0) {
      player.act();
      if (player.did) {
        row.did.push(player.did);
        diary.moments.push({ at: secondsIn(), what: 'did', key: player.did });
      }
    }
    if (t.state.tick % LOOK === 0) {
      const task = guide(t)?.task ?? '';
      if (task !== diary.tasks.at(-1)?.text) diary.tasks.push({ at: secondsIn(), text: task });
    }
    t.step();
    diary.lowest = Math.min(diary.lowest, t.state.money);
    for (const { what, key, id } of t.news) {
      diary.moments.push({ at: secondsIn(), what, key });
      const home = what === 'down' && t.bld(id);
      if (home) row.downs.push(home.live ? missingNeeds(t, home, home.q + 1).join('+') || 'back' : 'left');
    }
    t.news = [];
    if (t.state.tick % MONTH === 0) {
      fill(row, player);
      diary.rows.push(row);
      eachMonth?.(row.n, player);
      row = newRow();
    }
  }
  diary.ended = story.ended ? (story.result?.months ?? 0) : 0;
  diary.ruined = story.ruined;
  return diary;

  function secondsIn() {
    return ((t.state.tick - begin) * TICK_MS) / 1000;
  }
  function newRow() {
    return { n: 0, downs: [] as string[], did: [] as string[] } as unknown as MonthRow;
  }
  function fill(r: MonthRow, { t }: Player) {
    const homes = t.state.blds.filter((b) => b.kind === 'plot');
    const live = homes.filter((b) => b.live);
    r.n = (t.state.tick - begin) / MONTH;
    r.month = today(t).month;
    r.money = Math.round(t.state.money);
    r.people = countPeople(t);
    r.free = countWorkers(t) - Math.max(countJobs(t), filledJobs(t));
    r.food = Math.round(foodMonths(t) * 10) / 10;
    r.homes = [
      homes.length - live.length,
      ...[0, 1, 2].map((q) => live.filter((b) => b.q === q).length),
    ] as never;
    r.settled = live.filter((b) => b.q && b.calm >= 4).length;
    r.stock = {
      grain: stockOf(t, 'grain') + stockOf(t, 'bread'),
      clay: stockOf(t, 'clay'),
      wood: stockOf(t, 'wood'),
      pottery: stockOf(t, 'pottery'),
    };
    r.delivered = story.delivered / 20;
    r.temple = templeStage(t);
    r.goals = goals(t)
      .map((g) => (g.state === 'done' ? '+' : g.state === 'lost' ? 'x' : '-'))
      .join('');
    r.deeds = story.deeds.length;
  }
}

/** Good things that a player sees. */
const GOOD: Moment['what'][] = ['up', 'floor', 'move', 'coin', 'built', 'settled', 'stage', 'deed', 'goal'];
export const goodMoments = (diary: Diary) => diary.moments.filter((m) => GOOD.includes(m.what));
/** The longest time without a good thing between these seconds. */
export function longestWait(diary: Diary, from: number, to: number) {
  const times = [
    from,
    ...goodMoments(diary)
      .map((m) => m.at)
      .filter((at) => at > from && at < to),
    to,
  ];
  return Math.max(...times.slice(1).map((at, i) => at - times[i]));
}

/** The month table as text. */
export function table({ rows }: Diary, every = 1) {
  const head =
    '  n mon  money people free  food  plot/bare/plain/dec settl  grain clay wood pots  sent tmpl goals deeds  did, and why homes went down';
  const lines = rows
    .filter((r) => r.n % every === 0 || r.n === 1 || r === rows.at(-1))
    .map((r) =>
      [
        String(r.n).padStart(3),
        String(r.month).padStart(3),
        String(r.money).padStart(6),
        String(r.people).padStart(6),
        String(r.free).padStart(4),
        String(r.food).padStart(5),
        r.homes.join('/').padStart(20),
        String(r.settled).padStart(5),
        String(r.stock.grain).padStart(6),
        String(r.stock.clay).padStart(4),
        String(r.stock.wood).padStart(4),
        String(r.stock.pottery).padStart(4),
        String(r.delivered).padStart(5),
        String(r.temple).padStart(4),
        r.goals.padStart(5),
        String(r.deeds).padStart(5),
        `  ${r.did.join(', ')}${downs(r)}`,
      ].join(' '),
    );
  return [head, ...lines].join('\n');
}

function downs({ downs: list }: MonthRow) {
  const count = new Map<string, number>();
  for (const why of list) count.set(why, (count.get(why) ?? 0) + 1);
  return list.length ? ` [${[...count].map(([why, n]) => `${n} ${why}`).join(', ')}]` : '';
}

/** What the sign writer painted. */
export const notices = (player: Player) =>
  wall(player.t).map(
    (n) => `  ${String(Math.floor(n.tick / MONTH) + 1).padStart(3)} ${n.kind.padEnd(9)} ${n.text}`,
  );

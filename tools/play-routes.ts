import { EPISODE_LIST } from '../src/data/episodes';
import { POET } from '../src/data/episodes/five';
import { RETURN } from '../src/data/episodes/four';
import { LEVELS, type Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';

type Episode = (typeof EPISODE_LIST)[number];
type Tile = [number, number];

/** Canvas targets for the first four tools that the guide offers in Arretium. */
export const walk = {
  street: Array.from({ length: 16 }, (_, i): Tile => [3 + i, 24]),
  plots: [9, 11, 13].flatMap((x) => [22, 25].map((y): Tile => [x, y])),
  well: [8, 25] as Tile,
  food: [7, 25] as Tile,
};

/** Only names cross the browser boundary. The pilot runs the measured plans inside the page. */
export type Plays = Record<string, { plan: string; count?: boolean; answers?: Record<string, string> }>;
export type Part = { name: string; plays?: Plays } & (
  | { kind: 'first' }
  | { kind: 'episode'; road: Episode[] }
  | { kind: 'scenario' | 'lost'; id: string; months: number }
  | { kind: 'free' | 'long'; map: string; level: Level; start: number; months: number }
);

// Each river answer goes on to a different street. Take the early count once, and see both scheduled dates.
const journeys: Plays[] = [
  { 'the-mark': { plan: 'potter' }, [RETURN]: { plan: 'corners' } },
  { 'the-mark': { plan: 'fisher' }, [RETURN]: { plan: 'neighbours', count: true } },
  { 'the-mark': { plan: 'shepherd' }, [RETURN]: { plan: 'channel' } },
];
const local: Record<string, Plays[string][]> = {
  'the-wedding-ladder': [{ plan: 'ridge', count: true }, { plan: 'meadow' }],
  'the-weight-of-a-knot': [
    { plan: 'mint', count: true },
    { plan: 'wool' },
    { plan: 'both' },
    { plan: 'scales' },
    { plan: 'sample' },
  ],
  'the-empty-chair': [{ plan: 'fields', count: true }, { plan: 'neighbours' }],
  'her-line': [{ plan: 'hill', count: true }, { plan: 'bank' }],
  'two-hems': [{ plan: 'readings' }, { plan: 'company' }],
  'the-white-oar': [{ plan: 'washers', count: true }, { plan: 'fishers' }],
  'the-island-cart': [{ plan: 'bridge', count: true }, { plan: 'ferry' }],
  'the-doorstones': [{ plan: 'row' }, { plan: 'doors' }, { plan: 'doors', answers: { work: 'later' } }],
};

/** An episode must also run by itself, starting with no plates or saves. */
function roadTo(last: Episode) {
  const road = [last];
  while (road[0].after) {
    const previous = EPISODE_LIST.find((episode) => episode.number === road[0].after);
    if (!previous || road.includes(previous)) throw Error(`Broken road to episode ${last.number}`);
    road.unshift(previous);
  }
  return road;
}

export function parts(): Part[] {
  const all: Part[] = [{ name: 'first', kind: 'first' }];
  for (const episode of EPISODE_LIST) {
    const name = `episode-${episode.number}`;
    const road = roadTo(episode);
    const title = 'moments' in episode ? `${name}-${episode.id}` : name;
    if ('moments' in episode && episode.id === RETURN) {
      for (const [i, plays] of journeys.entries())
        all.push({ kind: 'episode', name: i ? `${title}-${plays[RETURN].plan}` : title, road, plays });
    } else if (episode.id === POET) {
      const visits = [
        { plan: 'straight' },
        { plan: 'lower' },
        { plan: 'straight', answers: { supper: 'home', plate: 'noPlate' } },
      ];
      for (const [i, visit] of visits.entries())
        all.push({
          kind: 'episode',
          name: i ? `${title}-${visit.answers?.plate ?? visit.plan}` : title,
          road,
          plays: { ...journeys[i], [POET]: visit },
        });
    } else all.push({ kind: 'episode', name: title, road });
  }
  for (const { id, months } of SCENARIOS) {
    const name = `scenario-${id}`;
    const plans = local[id];
    if (!plans) all.push({ name, kind: 'scenario', id, months });
    else
      for (const [i, play] of plans.entries())
        all.push({
          name: i ? `${name}-${play.answers?.work ?? play.plan}` : name,
          kind: 'scenario',
          id,
          months,
          plays: { [id]: play },
        });
  }
  // The lender's last day gives a loss with a reason, without ever altering the treasury or the date.
  const loss = SCENARIOS.find((s) => s.loan) ?? SCENARIOS[0];
  all.push({ name: `lost-${loss.id}`, kind: 'lost', id: loss.id, months: loss.months });
  let start = 0;
  for (const { key } of FREE_MAPS)
    for (const level of Object.keys(LEVELS) as Level[])
      all.push({ name: `free-${key}-${level}`, kind: 'free', map: key, level, start: ++start, months: 72 });
  all.push({
    name: 'long',
    kind: 'long',
    map: FREE_MAPS[0].key,
    level: 'roman',
    start: ++start,
    months: 300,
  });
  return all;
}

/** JSON is the save format. Object key order can change, array order and every value must survive. */
export function difference(before: unknown, after: unknown, key = 'state'): string | undefined {
  if (before === after) return;
  if (
    before &&
    after &&
    typeof before === 'object' &&
    typeof after === 'object' &&
    Array.isArray(before) === Array.isArray(after)
  ) {
    const a = before as Record<string, unknown>;
    const b = after as Record<string, unknown>;
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const issue = difference(a[name], b[name], `${key}.${name}`);
      if (issue) return issue;
    }
    return;
  }
  const short = (value: unknown) => String(JSON.stringify(value)).slice(0, 80);
  return `${key} changed from ${short(before)} to ${short(after)}`;
}

/** The same advice is no silence while letters come and answers are asked. Eighteen months with nothing new are too long. */
export const QUIET_LIMIT = 18;
export function watchGuide() {
  let last = '';
  let quiet = 0;
  let longest = 0;
  return {
    /** Once a month, with the task and the number of all answers and ranks so far. */
    look(words: string, events: number) {
      const now = `${events} ${words}`;
      quiet = now === last ? quiet + 1 : 1;
      last = now;
      longest = Math.max(longest, quiet);
      if (quiet === QUIET_LIMIT)
        return `nothing new for ${QUIET_LIMIT} months: ${words || 'the guide is silent'}`;
    },
    longest: () => longest,
  };
}

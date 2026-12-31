// bun tools/two-streets.ts 1 3    (first start, number of towns). Three levels per map.
// Append --ordinary for the old council. Count sites there even while the members wait their turn.
// Save at the vote, play each answer for one year with no further clicks, then resume
// the original steward. Only the original doors count, in both copies.
import { COUNCIL, SAME_KIND } from '../src/data/council';
import { BEST_QUALITY, HANDSOME } from '../src/data/homes';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { doCouncilWork } from '../src/sim/council';
import { answerFavour, favourAsked } from '../src/sim/favours';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { isStreetVote, streetAt, streetPair } from '../src/sim/twoStreets';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

function compare(t: Town) {
  const vote = t.state.freePlay!.council!;
  const streets = vote.asks.map((a) => streetAt(t, a.place)!);
  const doors = [...new Set(streets.flatMap((s) => s.doors.map((d) => d.id)))];
  const saved = saveTown(t);
  return streets.map((street, chosen) => {
    const copy = loadTown(saved).town!;
    const problem = doCouncilWork(copy, chosen);
    if (problem || !copy.state.freePlay?.twoStreets?.waiting) throw Error(problem || 'Missing visit');
    const months = [];
    for (let i = 0; i < COUNCIL.returnAfter; i++) {
      for (let j = 0; j < MONTH; j++) {
        copy.step();
        copy.news.length = 0;
      }
      const homes = doors.map((id) => copy.bld(id)).filter((b) => b?.live);
      months.push([BEST_QUALITY, HANDSOME].map((q) => homes.filter((h) => h!.q >= q).length));
    }
    const { queue, wall, twoStreets } = copy.state.freePlay!;
    const reports = [...queue, ...wall].filter((n) => n.key === 'street-return');
    if (twoStreets?.waiting || reports.length !== 1) throw Error('Missing or repeated return');
    return { street, months, report: reports[0].text };
  });
}

function play(start: number, ordinary: boolean) {
  const map = FREE_MAPS[Math.floor((start - 1) / 3) % FREE_MAPS.length];
  const level = (['calm', 'roman', 'stern'] as const)[(start - 1) % 3];
  const player = new Steward(map, TRADES.mixed, {}, level);
  const t = varied(player.t, start);
  const b = t.state.freePlay!;
  if (ordinary) delete b.twoStreets;
  let meetings = 0,
    eligible = 0,
    available = 0,
    early = 0,
    possible = 0;
  let pair: ReturnType<typeof compare> | undefined;
  while (t.month() < 120 && !b.ruined) {
    if (t.state.tick % player.ways.pause === 0) {
      if (favourAsked(t)) answerFavour(t, true);
      else player.act();
    }
    const previousYear = b.council?.met;
    t.step();
    t.news.length = 0;
    if (t.state.tick % MONTH !== COUNCIL.sitsAt) continue;
    const c = b.council;
    if (c?.state !== 'asked' || c.asked?.at(-1)?.month !== t.month()) continue;
    meetings++;
    if (meetings > 1 && !pair && t.state.blds.filter((h) => h.live && h.hungry > 0).length < COUNCIL.hungry) {
      eligible++;
      if (ordinary) {
        const sites = streetPair(t);
        if (sites) available++;
        // The clerk has already dropped expired wishes and added the new ones. Only look back.
        const recent = c.asked?.some(
          (a) =>
            a.month < t.month() && a.member !== 'petronius' && (SAME_KIND[a.work] ?? a.work) === 'garden',
        );
        if (c.met === previousYear && !recent) {
          early++;
          if (sites) possible++;
        }
      }
    }
    if (!isStreetVote(t, c)) continue;
    if (pair) throw Error('Another pair in the same town');
    pair = compare(t);
  }
  return {
    start,
    map: map.key,
    level,
    rank: b.rank,
    meetings,
    eligible,
    ...(ordinary && { available, early, possible }),
    pair,
  };
}
const first = Number(process.argv[2] ?? 1);
const count = Number(process.argv[3] ?? 3);
for (let i = 0; i < count; i++)
  console.log(JSON.stringify(play(first + i, process.argv.includes('--ordinary'))));

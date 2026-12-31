// Plan 25. One level, map and start per run, e.g. bun tools/work-trial.ts roman comum 0.
// Both mayors follow the guide for ten years. In the last winter also try hiring the potters, from the very same day.
import { OFFERS } from '../src/data/freePlay';
import { LEVELS, type Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { flow } from '../src/sim/goods';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { hirePotters, newWorkYear } from '../src/sim/trust';
import { type FreeLog, followGuide } from '../test/players/free';
import { varied } from '../test/players/starts';

const level = process.argv[2] as Level;
const map = FREE_MAPS.find((m) => m.key === process.argv[3]);
const start = Number(process.argv[4]);
if (!map || !Object.hasOwn(LEVELS, level) || !Number.isSafeInteger(start) || start < 0)
  throw new Error('Use calm|roman|stern arretium-open|river-mouth|comum start');

function winter(town: Town, offer: number, before: FreeLog, hire: boolean) {
  const t = new Town(town.map, structuredClone(town.state));
  const book = t.state.freePlay!;
  const log = structuredClone(before);
  hirePotters(t, hire);
  let ticks = 0;
  // Include the payday that settles February's bill.
  for (let i = 0; i < 3 * MONTH + 1 && !book.ruined; i++) {
    followGuide(t, offer, log);
    t.step();
    t.news.length = 0;
    ticks = Math.max(ticks, book.trust!.winter);
  }
  return { ticks, pots: flow(t, 'pottery').made, coins: t.state.money, ruined: book.ruined };
}

for (const [offer, { tool }] of OFFERS[map.key].entries()) {
  for (const work of [false, true]) {
    const town = varied(new Town(map, 'freePlay', level), start);
    const book = town.state.freePlay!;
    // Keep every other rule and the first day unchanged. No shared switch is altered.
    if (work) book.trust = newWorkYear();
    else delete book.trust;
    const log: FreeLog = { tasks: [], built: [] };
    let debt = 0,
      warnings = 0,
      left = 0,
      hungry = 0;
    let shift: ReturnType<typeof winter> | undefined;
    while (town.state.tick < 120 * MONTH && !book.ruined) {
      followGuide(town, offer, log);
      const before = town.state.money;
      town.step();
      const { tick } = town.state;
      if (tick > 60 * MONTH && Math.min(before, town.state.money) < 0) debt++;
      for (const notice of town.news) {
        if (notice.what !== 'notice') continue;
        if (notice.key?.startsWith('trust-warn-')) warnings++;
        if (notice.key === 'trust-left') left++;
      }
      town.news.length = 0;
      if (tick % MONTH === 0) hungry += town.state.blds.filter((b) => b.live && b.hungry > 0).length;
      if (work && tick === 117 * MONTH) {
        const plain = winter(town, offer, log, false);
        const hired = winter(town, offer, log, true);
        shift = {
          ticks: hired.ticks,
          pots: hired.pots - plain.pots,
          coins: hired.coins - plain.coins,
          ruined: hired.ruined,
        };
      }
    }
    console.log(
      JSON.stringify({
        map: map.key,
        level,
        start,
        tool,
        work,
        people: countPeople(town),
        coins: town.state.money,
        rank: book.rank,
        debt: debt / MONTH,
        hungry,
        warnings,
        left,
        ruined: book.ruined,
        shift,
      }),
    );
  }
}

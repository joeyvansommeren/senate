// One place and level per run. Each pair starts at the same question in the same town.
// bun tools/contracts.ts 0 roman 0 12
import type { Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { WAGE } from '../src/data/rules';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { canSign, signContract } from '../src/sim/contracts';
import { foodMonths } from '../src/sim/goods';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { answerOrder, orderOfYear, sentInTime, smallerPledge } from '../src/sim/townOrder';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

const [place, level, offset, count] = process.argv.slice(2);
const map = FREE_MAPS[Number(place)];
function play(original: Town, sign: boolean) {
  const town = new Town(map, structuredClone(original.state));
  const free = town.state.freePlay!;
  const first = free.order!;
  const end = (first.due + 15) * MONTH;
  if (sign) signContract(town);
  else answerOrder(town, true);
  const deal = free.contracts?.deal;
  if (sign !== !!deal) throw new Error('Wrong answer');
  let missed = 0,
    paid = 0,
    reserve = 0,
    fed = 0,
    bought = 0;
  let next = 0,
    low = 99,
    spent = 0;
  while (town.state.tick < end + SCHEDULE.taxes) {
    town.step();
    town.news.length = 0;
    const tick = town.state.tick % MONTH;
    const order = orderOfYear(town);
    if (order?.state === 'asked') {
      const less = smallerPledge(town, order);
      answerOrder(town, !less || sentInTime(town, less.pledge) >= less.pledge.units, !!less);
      next++;
    }
    const units = (deal?.received[0] ?? 0) + (deal?.received[1] ?? 0);
    // A purchase below three months of food is a reserve, not proof it reached a home.
    if (units > bought && foodMonths(town) < 3) reserve += units - bought;
    bought = units;
    if (tick === SCHEDULE.useUp && today(town).season === 'winter') {
      low = Math.min(low, foodMonths(town));
      for (const home of town.state.blds)
        if (home.kind === 'plot' && home.live) {
          if (home.got.food === 0) missed++;
          else fed++;
        }
    }
    if (tick === SCHEDULE.taxes) spent -= town.state.coins?.bought?.at(-2) ?? 0;
    if (tick === SCHEDULE.taxes && [1, 2, 3].includes(today(town).month))
      paid -= (town.state.coins?.wages?.at(-2) ?? 0) / WAGE;
  }
  const last = free.order!;
  return {
    missed,
    low,
    spent,
    fed,
    paid,
    bought,
    reserve,
    coins: town.state.money,
    people: countPeople(town),
    kept: Number(first.state === 'done') + Number(last !== first && last.state === 'done'),
    next,
    other: Number(last.partner !== first.partner),
    late: Number(first.state === 'late') + Number(last !== first && last.state === 'late'),
  };
}
for (let start = Number(offset); start < Number(offset) + Number(count); start++) {
  const plan = [TRADES.mixed, TRADES.sheep, TRADES.pottery][start % 3];
  const player = new Steward(map, plan, {}, level as Level);
  const town = varied(player.t, start);
  while (town.month() < 108 && !town.state.freePlay!.ruined) {
    if (town.state.tick % player.ways.pause === 0) {
      if (canSign(town)) break;
      player.act();
    }
    town.step();
    town.news.length = 0;
  }
  const base = {
    map: map.key,
    level,
    start,
    plan: plan.name,
    month: town.month(),
    people: countPeople(town),
    food: foodMonths(town),
    good: orderOfYear(town)?.good,
  };
  console.log(
    JSON.stringify(canSign(town) ? { ...base, yes: play(town, true), no: play(town, false) } : base),
  );
}

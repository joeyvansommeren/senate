import { STAFF_GROUPS } from '../data/buildings';
import { GODS, godOf } from '../data/gods';
import {
  BUILDING_NAMES,
  COIN_NAMES,
  FIRE_TROUBLE,
  GOOD_NAMES,
  MONTH_NAMES,
  NEED_NAMES,
  number,
  SHOW_BAR,
  signed,
} from '../data/text';
import { FACT as ANSWER_FACT } from '../data/text/answers';
import { feastDay, GOD_NAMES } from '../data/text/gods';
import { FACT as f, SCREEN } from '../data/text/screen';
import { SAIL_STOPS } from '../data/text/ships';
import { MONTH } from '../data/year';
import { freeSprings } from '../sim/aqueduct';
import { care, gardenJobs, workingGardeners } from '../sim/beautyCare';
import { today } from '../sim/calendar';
import { coinsOf } from '../sim/coins';
import { stillHungry } from '../sim/doorShop';
import { fireStage, hasRoof, heatStep, heatWord, openRoofs } from '../sim/fire';
import { godTemples, isOpenTemple } from '../sim/gods';
import { stockOf } from '../sim/goods';
import { tileAt } from '../sim/ground';
import { countPeople } from '../sim/homes';
import { monthlyBalance } from '../sim/money';
import { nextOffering } from '../sim/offerings';
import { ruinsOf } from '../sim/ruins';
import { wantsOffering } from '../sim/sagaAdvice';
import { jobsOf } from '../sim/staff';
import { hearsTheatre, theatreOf } from '../sim/theatre';
import type { Town } from '../sim/town';
import type { Bld, Need } from '../sim/types';
import { warOf } from '../sim/war/book';
import type { NoSail } from '../sim/war/raids';
import { isAsked, isAtGate, whyNoSail } from '../sim/war/raids';
import { isSeaShut, roadstead } from '../sim/war/sea';
import { stagesOf } from '../sim/works';
import { bestQuality, wantedBy } from '../view/plans';
import { spring } from './alarms';
import { nameOfPlace } from './buildingName';
import { onRoad } from './cargo';
import { dateOfMonth } from './dates';
import type { GroupName } from './groups';
import { foodNow, handsFree, handsShort } from './numbers';
import {
  harvest,
  loads,
  occupied,
  projects,
  sourcesOf,
  stageOf,
  stalled,
  tradeCounts,
  workHands,
} from './subjectCounts';

export type Fact = [label: string, value: string, id?: number, problem?: boolean, tile?: number];
const count = (label: string, list: Bld[], warning = true): Fact => [
  label,
  number(list.length),
  list[0]?.id,
  warning && !!list.length,
];
/** A ruin has one tile of its own. */
function placeOfStop(t: Town, { ruin, tile }: NoSail) {
  const left = ruinsOf(t).find(({ id }) => id === ruin);
  return left ? tileAt(t, left.x, left.y) : tile;
}
export function facts(t: Town, name: GroupName): Fact[] {
  const { blds, walkers } = t.state;
  const homes = occupied(t);
  const hungry = homes.filter(stillHungry);
  switch (name) {
    case 'today':
      return [];
    case 'homes': {
      const best = bestQuality(t);
      const missing = new Map<Need, Bld[]>();
      for (const h of homes) {
        const need = wantedBy(t, h, best);
        if (need && need !== 'food' && need !== 'water') {
          if (!missing.has(need)) missing.set(need, []);
          missing.get(need)!.push(h);
        }
      }
      const [most] = [...missing].sort((a, b) => b[1].length - a[1].length);
      const move = walkers.filter((w) => w.job === 'mover');
      const leaving = move.filter((w) => w.leaves).length;
      return [
        count(f.hungry, hungry),
        most ? count(f.lack(NEED_NAMES[most[0]]), most[1], false) : [f.here, number(countPeople(t))],
        count(
          f.plots,
          blds.filter((b) => b.kind === 'plot' && !b.live),
          false,
        ),
        [leaving ? f.out : f.in, number(leaving || move.length)],
      ];
    }
    case 'water': {
      const w = sourcesOf(t);
      const { supply, left, short } = spring(t);
      const channel = short
        ? blds.find(
            (b) =>
              (b.kind === 'conduit' || b.kind === 'aqueduct') &&
              b.work &&
              b.work.done < stagesOf(t, b).length,
          )
        : undefined;
      const source = short && !channel ? freeSprings(t)[0]?.tile : undefined;
      return [
        count(SCREEN.dry, w.dry),
        supply ? [f.water, number(left), channel?.id, short, source] : [f.noSpring, ''],
        count(f.full, w.full, false),
      ];
    }
    case 'safety': {
      const open = openRoofs(t);
      const roof = blds.filter(hasRoof).sort((a, b) => (b.heat ?? 0) - (a.heat ?? 0))[0];
      const raid = warOf(t)?.coming;
      const rows: Fact[] = [
        count(SCREEN.watch, open, false),
        [f.roof, roof ? heatWord(roof.heat ?? 0) : f.none, roof?.id, heatStep(roof?.heat) >= 2],
      ];
      const fire = t.bld(t.state.freePlay?.fire?.id);
      const stage = fire && fireStage(t, fire);
      if (fire && stage) rows.unshift([FIRE_TROUBLE[stage], nameOfPlace(t, fire), fire.id, true]);
      if (raid && isAsked(t, raid))
        rows.unshift([
          f.raid,
          isAtGate(t, raid) ? ANSWER_FACT.raidHere : dateOfMonth(t, raid.due),
          undefined,
          isAtGate(t, raid) || (raid.due - t.month() <= 2 && !raid.answer),
        ]);
      const stop = whyNoSail(t);
      if (stop) rows.unshift([f.ships, SAIL_STOPS[stop.why].short, stop.id, true, placeOfStop(t, stop)]);
      return rows;
    }
    case 'food': {
      const next = harvest(t);
      return [
        count(f.hungry, hungry),
        [SCREEN.months, foodNow(t)?.toString() ?? '–'],
        next ? [f.harvest, next.name, next.place.id] : [f.grain, loads(stockOf(t, 'grain'))],
      ];
    }
    case 'work': {
      const first = stalled(t)[0];
      const short = handsShort(t);
      const idle = short ? blds.find((b) => !b.staffed && jobsOf(t, b)) : undefined;
      return [
        first
          ? [BUILDING_NAMES[first.b.kind], first.why, first.b.id, true]
          : [f.pottery, loads(stockOf(t, 'pottery'))],
        [idle ? `${BUILDING_NAMES[idle.kind]} · ${f.jobs}` : f.jobs, number(short), idle?.id, !!short],
        [SCREEN.hands, number(handsFree(t))],
      ];
    }
    case 'trade': {
      const { space, owed, stores } = tradeCounts(t);
      const rows: Fact[] = [
        [f.trips, onRoad(t)],
        [f.pottery, loads(stockOf(t, 'pottery'))],
      ];
      if (isSeaShut(t)) rows.unshift([f.sea, f.seaShut, undefined, true, roadstead(t)]);
      if (owed) rows.push([f.owed, loads(owed)]);
      rows.push([f.space, stores.length ? loads(space) : '–', stores[0]?.id]);
      const largest = t.rules.goods
        .filter((g) => g !== 'pottery')
        .map((g) => ({ g, n: stockOf(t, g) }))
        .filter(({ n }) => n > 0)
        .sort((a, b) => b.n - a.n)[0];
      if (largest) rows.push([GOOD_NAMES[largest.g], loads(largest.n)]);
      return rows;
    }
    case 'money': {
      const cost = coinsOf(t)
        .filter(([, n]) => n < 0)
        .sort((a, b) => a[1] - b[1])[0];
      const rows: Fact[] = [
        [f.change, signed(monthlyBalance(t)), undefined, false],
        [cost ? f.annual(COIN_NAMES[cost[0]]) : f.cost, cost ? number(Math.round(-cost[1])) : f.none],
      ];
      if (t.state.money < 0) rows.unshift([f.debt, number(-Math.floor(t.state.money)), undefined, true]);
      return rows;
    }
    case 'gods': {
      const { month, year } = today(t);
      const temples = godTemples(t).filter(isOpenTemple);
      const nextFeast = (b: Bld) => {
        const a = GODS[godOf(b)!].feast;
        const nextYear = a.month < month || b.god?.feast === year;
        return (a.month + (nextYear ? 12 : 0)) * 31 + a.day;
      };
      const next = temples.sort((a, b) => nextFeast(a) - nextFeast(b))[0];
      const due = temples.find((b) => wantsOffering(t, godOf(b)!));
      const again = nextOffering(t);
      const god = next && godOf(next)!;
      const rows: Fact[] = [
        count(
          f.shrine,
          homes.filter((b) => b.at.shrine === undefined),
          false,
        ),
      ];
      if (god) rows.push([GOD_NAMES[god], feastDay(god, MONTH_NAMES), next.id]);
      else rows.push([SCREEN.temples, number(temples.length)]);
      if (due) rows.unshift([f.gift, GOD_NAMES[godOf(due)!], due.id, false]);
      else if (next) rows.push([f.nextGift, again > t.month() ? dateOfMonth(t, again) : f.today, next.id]);
      return rows;
    }
    case 'shows': {
      const b = theatreOf(t),
        next = b?.theatre?.called;
      return [
        next
          ? [SHOW_BAR.names[next.show], dateOfMonth(t, Math.floor(next.tick / MONTH)), b?.id]
          : [f.showTime, f.noDate, b?.id],
        [SCREEN.audience, number(b ? homes.filter((h) => hearsTheatre(h, b)).length : 0)],
      ];
    }
    case 'works': {
      const list = projects(t);
      const next = list[0];
      const rows: Fact[] = [];
      if (next) {
        const stage = stageOf(t, next);
        rows.push([stage.name, `${stage.stage} · ${stage.reason}`, next.id, stage.problem]);
      }
      const [have, need] = workHands(t);
      const lacks = blds.find((b) => !b.staffed && jobsOf(t, b) && STAFF_GROUPS.works.includes(b.kind));
      if (need)
        rows.push([f.hands, SCREEN.count(have, need), have < need ? lacks?.id : undefined, have < need]);
      rows.push([f.works, number(list.length), next?.id]);
      return rows;
    }
    case 'gardens': {
      const { lacks } = care(t);
      const tile = lacks.keys().next().value?.tile;
      const missing = Math.max(0, gardenJobs(t) - workingGardeners(t));
      return [
        [f.gardeners, number(missing), undefined, !!missing, tile],
        [f.wither, number(lacks.size), undefined, !!lacks.size, tile],
      ];
    }
  }
}

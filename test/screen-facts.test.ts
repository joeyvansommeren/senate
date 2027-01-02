import { expect, test } from 'bun:test';
import { STAFF_GROUPS } from '../src/data/buildings';
import { isFountain } from '../src/data/fountains';
import { COIN_NAMES, MONTH_NAMES, NEED_NAMES, number, PAGE_NAMES, signed, WORK } from '../src/data/text';
import { storedMonths } from '../src/data/text/format';
import { FACT, SCREEN } from '../src/data/text/screen';
import { care, gardenJobs, workingGardeners } from '../src/sim/beautyCare';
import { coinsOf } from '../src/sim/coins';
import { stillHungry } from '../src/sim/doorShop';
import { floorsServed, isOpen, loadOf } from '../src/sim/errands';
import { hasRoof, heatWord, openRoofs } from '../src/sim/fire';
import { foodMonths, stockOf } from '../src/sim/goods';
import { dryPlaces, waterUsed } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { monthlyBalance } from '../src/sim/money';
import { jobsOf } from '../src/sim/staff';
import { sharedSpace } from '../src/sim/stores';
import { stagesOf, waterSupply } from '../src/sim/works';
import { firstCost } from '../src/ui/firstCost';
import { GROUPS, type GroupName, groupOf } from '../src/ui/groups';
import { handsFree, handsShort } from '../src/ui/numbers';
import { standsStill } from '../src/ui/standsStill';
import { loads } from '../src/ui/subjectCounts';
import { facts } from '../src/ui/subjectFacts';
import { reports } from '../src/ui/subjectReports';
import { bestQuality, wantedBy } from '../src/view/plans';
import { serviceSigns } from '../src/view/servicePlans';
import { waterCounts } from '../src/view/waterPlan';
import { aqueductTown } from './aqueduct-town';
import { put, settlers, valley, village } from './small-valley';

test('the short list agrees with the rules in six towns', () => {
  const debt = village('freePlay');
  debt.state.money = -35;
  const order = village('freePlay');
  order.state.freePlay!.order = {
    partner: 'pisae',
    good: 'pottery',
    state: 'taken',
    units: 300,
    sent: 75,
    due: 9,
  };
  const store = order.state.blds.find((b) => b.kind === 'store')!;
  store.stock.pottery = 45;
  const busy = valley('freePlay');
  const plots = settlers(busy, 5);
  const well = put(busy, 'well', 15, 19);
  plots[0].at.water = well.id;
  const temple = put(busy, 'temple', 10, 21);
  const { t: channel, b } = aqueductTown({});
  for (const [town, place] of [
    [busy, temple],
    [channel, b],
  ] as const) {
    place.site = 0;
    place.staffed = true;
    Object.assign(place.work!, { done: 0, running: true, got: { ...stagesOf(town, place)[0].goods } });
    expect(jobsOf(town, place)).toBeGreaterThan(0);
  }
  for (const t of [valley('freePlay'), village('story'), debt, order, busy, channel]) {
    const { blds, walkers } = t.state;
    const homes = blds.filter((b) => b.kind === 'plot' && b.live);
    const values = (subject: GroupName) => facts(t, subject).map(([, value]) => value);
    for (const { name } of GROUPS) {
      const page = reports[name];
      if (!page) {
        expect(name).toBe('gardens');
        continue;
      }
      expect(PAGE_NAMES[page]).toBeTruthy();
    }
    const needs = homes
      .map((b) => wantedBy(t, b, bestQuality(t)))
      .filter((n) => !!n && n !== 'food' && n !== 'water');
    const most = needs.sort(
      (a, b) => needs.filter((n) => n === b).length - needs.filter((n) => n === a).length,
    )[0];
    expect(values('homes')).toEqual([
      number(homes.filter(stillHungry).length),
      number(most ? needs.filter((n) => n === most).length : countPeople(t)),
      number(blds.filter((b) => b.kind === 'plot' && !b.live).length),
      '0',
    ]);
    if (most) expect(facts(t, 'homes')[1][0]).toBe(FACT.lack(NEED_NAMES[most]));
    const full = blds.filter(
      (b) =>
        isFountain(b.kind) && isOpen(b) && !dryPlaces(t).has(b.id) && loadOf(t, b.id) >= floorsServed(t, b),
    );
    expect(values('water')).toEqual([
      number(waterCounts(t).dry),
      waterSupply(t) ? number(Math.max(0, waterSupply(t) - waterUsed(t))) : '',
      number(full.length),
    ]);
    const roofs = blds.filter(hasRoof);
    expect(values('safety')).toEqual([
      number(openRoofs(t).length),
      roofs.length ? heatWord(Math.max(...roofs.map((b) => b.heat ?? 0))) : FACT.none,
    ]);
    const food = values('food');
    expect(food.slice(0, 2)).toEqual([
      number(homes.filter(stillHungry).length),
      countPeople(t) ? String(storedMonths(foodMonths(t))) : '–',
    ]);
    if (blds.some((b) => ['farm', 'farmhouse'].includes(b.kind) && !b.site))
      expect(MONTH_NAMES).toContain(food[2]);
    else expect(food[2]).toBe(loads(stockOf(t, 'grain')));
    const stuck = blds.find((b) => groupOf(b.kind) === 'work' && standsStill(t, b));
    expect(values('work')).toEqual([
      stuck ? standsStill(t, stuck) : loads(stockOf(t, 'pottery')),
      number(handsShort(t)),
      number(handsFree(t)),
    ]);
    if (stuck) expect(facts(t, 'work')[0][2]).toBe(stuck.id);
    const stores = blds.filter((b) => b.kind === 'store' && !b.site && Number.isFinite(sharedSpace(t, b)));
    const trade = new Map(facts(t, 'trade').map(([label, value]) => [label, value]));
    expect(trade.get(FACT.owed)).toBe(t === order ? loads(225) : undefined);
    expect(trade.get(FACT.space)).toBe(
      stores.length ? loads(stores.reduce((sum, b) => sum + sharedSpace(t, b), 0)) : '–',
    );
    expect(trade.get(FACT.pottery)).toBe(loads(stockOf(t, 'pottery')));
    expect(walkers.some((w) => w.trip)).toBe(false);
    expect(trade.get(FACT.trips)).toBe('0');
    const cost = coinsOf(t)
      .filter(([, n]) => n < 0)
      .sort((a, b) => a[1] - b[1])[0];
    expect(values('money')).toEqual([
      ...(t === debt ? ['35'] : []),
      signed(monthlyBalance(t)),
      cost ? number(Math.round(-cost[1])) : FACT.none,
    ]);
    if (cost) expect(facts(t, 'money').at(-1)?.[0]).toContain(COIN_NAMES[cost[0]]);
    expect(values('gods')).toEqual([number(homes.filter((h) => h.at.shrine === undefined).length), '0']);
    expect(values('shows')).toEqual([FACT.noDate, '0']);
    const work = blds.filter((b) => STAFF_GROUPS.works.includes(b.kind));
    const jobs = work.reduce((total, b) => total + jobsOf(t, b), 0);
    const taken = work.reduce((total, b) => total + (b.staffed ? jobsOf(t, b) : 0), 0);
    const sites = blds.filter((b) => b.work && b.work.done < stagesOf(t, b).length);
    expect(values('works').slice(jobs ? -2 : -1)).toEqual([
      ...(jobs ? [SCREEN.count(taken, jobs)] : []),
      number(sites.length),
    ]);
    if (sites.length)
      expect(facts(t, 'works')[0][1]).toContain(
        WORK.stageOf(sites[0].work!.done + 1, stagesOf(t, sites[0]).length),
      );
    expect(values('gardens')).toEqual([
      number(Math.max(0, gardenJobs(t) - workingGardeners(t))),
      number(care(t).lacks.size),
    ]);
    expect(serviceSigns(t, 'worship').filter((s) => s.mark === '×')).toHaveLength(
      homes.filter((h) => h.at.shrine === undefined).length,
    );
    expect(serviceSigns(t, 'meals')).toHaveLength(homes.length);
    expect(serviceSigns(t, 'labour')).toHaveLength(blds.filter((b) => groupOf(b.kind) === 'work').length);
  }
});
test('stages and loads have one price and one precision', () => {
  expect(firstCost('aqueduct')).toBe(160);
  expect(firstCost('theatre')).toBe(50);
  expect([loads(45), loads(349)]).toEqual(['2.3 loads', '17 loads']);
});

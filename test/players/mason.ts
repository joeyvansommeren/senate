// A player who thinks in decades. Before he builds over water or under it, he adds up what each offer of the panel costs him in
// ten years: the price, the goods at what a partner would pay for them, the wages, the upkeep and the repairs.
import type { CrossingKind } from '../../src/data/crossings';
import { buildingTicks, CROSSINGS, crossingCost, TIMBER_LASTS } from '../../src/data/crossings';
import { GOOD_DEFS } from '../../src/data/goods';
import { VALLEY } from '../../src/data/maps';
import { UPKEEP_PER_YEAR, WAGE } from '../../src/data/rules';
import { TERRAIN } from '../../src/data/terrain';
import { MONTH } from '../../src/data/year';
import { crossingLine, crossingsOf, widthOf } from '../../src/sim/crossingLine';
import { bays, type CrossingOffer, crossingTraffic, mendCrossing } from '../../src/sim/crossings';
import { pathBetween } from '../../src/sim/ground';
import { countPeople } from '../../src/sim/homes';
import { callMasons, masonsOffer } from '../../src/sim/masons';
import { Town } from '../../src/sim/town';
import type { MapDef } from '../../src/sim/types';
import { liveFree } from './freeYears';
import { Steward, TRADES } from './steward';
import { openBank } from './stone';

const YEARS = 10;
const worth = (good: 'wood' | 'stone', loads: number) => GOOD_DEFS[good].sells! * loads;
const wages = (kind: CrossingKind, width: number) =>
  (buildingTicks(kind, width) / MONTH) * CROSSINGS[kind].hands * WAGE;

/** What it costs to mend the middle bay of a timber deck. */
function mendingCost(kind: CrossingKind, width: number) {
  const all = bays(width);
  const bay = all[Math.floor(all.length / 2)];
  return crossingCost(kind, bay) + worth('wood', CROSSINGS[kind].wood * bay) + wages(kind, bay);
}
/** Coins that this offer costs in ten years. "stands" are the years that a deck stands already: then only its future counts. */
export function decadeCost(
  {
    kind,
    width,
    cost,
    wood,
    stone = 0,
    lasts,
  }: Pick<CrossingOffer, 'kind' | 'width' | 'cost' | 'wood' | 'stone' | 'lasts'>,
  stands?: number,
) {
  const build = cost + worth('wood', wood) + worth('stone', stone) + wages(kind, width);
  const upkeep = kind === 'stone' ? 0 : cost * UPKEEP_PER_YEAR * YEARS;
  if (!lasts) return build + upkeep;
  const life = lasts / 12;
  const breaks = Math.floor((YEARS - 1e-6 + (stands ?? 0)) / life);
  return (stands === undefined ? build : 0) + upkeep + breaks * mendingCost(kind, width);
}

/** So many carts a month, and one lane is not enough: they wait for each other. */
const BUSY = 6;

/** He mends his deck in time. And he sets it on stone when that costs less in ten years, or when many carts wait. */
export class Mason {
  /** Months in which no cart could cross, and ticks that carts stood before the bridge. */
  shut = 0;
  waited = 0;
  trips = 0;
  constructor(
    public t: Town,
    private mayCallMasons = true,
  ) {}
  private get bridge() {
    return crossingsOf(this.t)[0];
  }
  wantsStone(carts = this.bridge.carts) {
    const { t, bridge } = this;
    const offer = masonsOffer(t, bridge);
    if (!offer || offer.why) return false;
    const width = widthOf(t, bridge);
    const { coins, wood } = CROSSINGS[bridge.kind];
    const deck = { kind: bridge.kind, width, cost: coins * width, wood: wood * width, lasts: TIMBER_LASTS };
    const age = (t.month() - (bridge.since ?? t.month())) / 12;
    const stone = { kind: 'stone' as const, width, cost: offer.coins, wood: 0, stone: offer.stone };
    return carts >= BUSY || decadeCost(stone) < decadeCost(deck, age);
  }
  /** On the last day of each month he looks at his bridge. */
  month() {
    const { t } = this;
    if (this.mayCallMasons && this.wantsStone()) callMasons(t, this.bridge);
    if (!pathBetween(t, [this.bridge.from], [this.bridge.to], true)) this.shut++;
    mendCrossing(t, this.bridge);
    for (let tick = 0; tick < MONTH; tick++) {
      t.step();
      t.news.length = 0;
      if (tick % 10 === 0) this.waited += 10 * crossingTraffic(t, this.bridge).cartsWaiting;
    }
    this.trips += this.bridge.carts;
  }
}

/** The river at Arretium without its ford: all fields, oaks and boats of the south lie behind four tiles of deep water. */
const NO_FORD: MapDef = {
  ...VALLEY,
  terrain: VALLEY.terrain.map((kind) => (kind === TERRAIN.ford ? TERRAIN.water : kind)),
};
const at = (x: number, y: number) => y * VALLEY.size + x;
/** A town of seven years with a quarry, whose bakery and fields lie on the south bank, behind one old timber bridge. */
export function townOnTwoBanks(plan: keyof typeof TRADES, pause: number) {
  const ways = { people: 600, pause, takesOrders: false, hearsCouncil: false };
  const steward = new Steward(NO_FORD, TRADES[plan], ways);
  const { t } = steward;
  const free = t.state.freePlay!;
  const [from, to] = [at(28, 35), at(28, 40)];
  const { water, ends } = crossingLine(t.map, from, to, 'timberHigh')!;
  const approach = [29, 30, 31, 32, 33, 34, 35, 40, 41, 42, 43, 44];
  for (const y of approach) for (const x of [28, 30]) t.state.roads[at(x, y)] = 1;
  for (const y of [32, 43]) t.state.roads[at(29, y)] = 1;
  for (const tile of [...water, ...ends.map((end) => end.tile)]) t.state.roads[tile] = 1;
  const rest = { ticksLeft: 0, staffed: false, closed: false, laid: [], month: 0, carts: 0, people: 0 };
  free.crossings = [{ id: t.state.next++, kind: 'timberHigh', from, to, since: 0, ...rest }];
  t.rebuild(true);
  liveFree(steward, 6);
  openBank(t, 'sell');
  while (t.month() < 7 * 12) t.step();
  t.news.length = 0;
  return t;
}
/** Ten years of that town, with a mason and with an owner who only mends. */
export function bridgeTrial(plan: keyof typeof TRADES, pause: number) {
  const town = townOnTwoBanks(plan, pause);
  const [stone, timber] = [true, false].map((mayCallMasons) => {
    const t = new Town(town.map, structuredClone(town.state));
    const mason = new Mason(t, mayCallMasons);
    for (let month = 0; month < 12 * YEARS; month++) mason.month();
    const { shut, trips, waited } = mason;
    const kind = crossingsOf(t)[0].kind;
    const coins = Math.round(t.state.money - town.state.money);
    return { kind, coins, people: countPeople(t), shut, trips, wait: Math.round((10 * waited) / trips) / 10 };
  });
  return { stone, timber };
}

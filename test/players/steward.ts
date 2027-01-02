// A sensible player of free play. He looks at what the panels say: which home misses what, how long the food lasts, what
// comes in and what goes out, what a place would give. Then he does one thing, and looks again after a while. He uses
// only the commands of the town.
import { BEAUTY, PIECES, type PieceKind, REACH } from '../../src/data/beauty';
import { BUILDINGS } from '../../src/data/buildings';
import { CROPS, FIELDS } from '../../src/data/fields';
import { canBurn, FIRE, shareSide } from '../../src/data/fire';
import { GOOD_DEFS, isBlock, LOAD, POTTERY_MONTHS } from '../../src/data/goods';
import { BEST_QUALITY, PEOPLE_PER_FLOOR } from '../../src/data/homes';
import { YIELDS } from '../../src/data/land';
import type { Level } from '../../src/data/levels';
import { COMFORTABLE_HOMES } from '../../src/data/rank';
import { STREET_COST } from '../../src/data/rules';
import { PAVABLE } from '../../src/data/terrain';
import { partnersOf } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { beautyDetails, beautyOf, bestView } from '../../src/sim/beauty';
import { buildDesign, checkDesign } from '../../src/sim/beautyBuildings';
import { pieceAt } from '../../src/sim/beautyLayout';
import { previewBeauty } from '../../src/sim/beautyPlans';
import { councilOf, doCouncilWork, offerOf } from '../../src/sim/council';
import { fullPlace } from '../../src/sim/errands';
import { richness } from '../../src/sim/fieldLand';
import {
  beansPay,
  clearFields,
  fieldAt,
  fieldsOf,
  firstCrop,
  hasFields,
  layFarm,
  previewFarm,
  restOf,
  sowFields,
} from '../../src/sim/fields';
import { farmHands } from '../../src/sim/fieldWork';
import { openRoofs } from '../../src/sim/fire';
import { monthsFed } from '../../src/sim/food';
import { flow } from '../../src/sim/goods';
import { greatsOf } from '../../src/sim/greatWorks';
import {
  distancesFrom,
  doorsAt,
  doorsOf,
  gapTo,
  inside,
  isJoined,
  neighbours,
  pathBetween,
  placeProblem,
  tileAt,
  tilesIn,
  treesNear,
  waterUsed,
  xyOf,
} from '../../src/sim/ground';
import { townFloors } from '../../src/sim/hawkers';
import { countFloors, countPeople, hasNeed, missingNeeds } from '../../src/sim/homes';
import { landProblem, yieldAt } from '../../src/sim/land';
import { appetiteOf, OTHER_FOOD } from '../../src/sim/meals';
import { monthlyBalance } from '../../src/sim/money';
import { remedyFor, sendersPast } from '../../src/sim/quiet';
import { nextRank } from '../../src/sim/rank';
import { buildAgain, rebuildPrice, rebuildProblem, ruinsOf } from '../../src/sim/ruins';
import { countJobs, countWorkers } from '../../src/sim/staff';
import { Town } from '../../src/sim/town';
import { answerOrder, heldForOrder, orderOfYear } from '../../src/sim/townOrder';
import { mostLoads, tradeOrder } from '../../src/sim/trade';
import type { Bld, FieldCrop, Good, Kind, MapDef, Need, Partner, Stock } from '../../src/sim/types';
import { conduitRuns, stagesOf, waterSupply } from '../../src/sim/works';
import type { Area } from '../towns';
import { placeWatch } from './free';
import { LAYOUTS, type Layout } from './freeLayouts';
import { kinds, line, type Spot, withoutRound } from './spots';

/** What the town lives from. */
export interface Trade {
  name: string;
  /** Food from the land, in this order, when the town needs more. One field beside the homes belongs to every town. */
  food: Kind[];
  /** Makers for trade, in this order, when there are hands and coins. */
  earns: Kind[];
}
export const TRADES: Record<'wheat' | 'fish' | 'sheep' | 'pottery' | 'mixed', Trade> = {
  wheat: { name: 'wheat', food: ['farm', 'farm', 'farm', 'farm'], earns: [] },
  fish: {
    name: 'fish',
    food: ['landing', 'farm', 'landing', 'landing'],
    earns: ['kiln', 'landing', 'quay'],
  },
  sheep: {
    name: 'sheep and cloth',
    food: ['beans', 'farm'],
    earns: ['sheep', 'weaver', 'sheep', 'sheep'],
  },
  pottery: { name: 'pottery', food: ['farm'], earns: ['kiln', 'kiln'] },
  mixed: {
    name: 'mixed',
    food: ['farm', 'landing', 'pigs', 'farm', 'beans', 'landing'],
    earns: ['sheep', 'weaver', 'kiln', 'sheep'],
  },
};

export interface Ways {
  /** In a town with farmhouses: tiles of each crop around one of them. Without it he does what the sign writer says. */
  crops?: Partial<Record<FieldCrop, number>>;
  /** No farm and no field on these tiles: somebody else has a plan for them. */
  keeps?: ReadonlySet<number>;
  /** Ticks between two actions. A month is 840. */
  pause: number;
  /** Reserve one turn each month for new plots so the food round can reach the new families. */
  plotTurn?: 1 | 2;
  /** Wells and Plain homes are enough for him: every plate that he does not put on his own tables can be sold. */
  staysPlain?: boolean;
  /** His land gives him so much less than the best place would: 0.2 is a fifth. */
  clumsy?: number;
  /** He stops with homes at so many people. */
  people: number;
  /** Coins that stay in the chest when he buys something that can wait. */
  reserve: number;
  /** What brings its price back within two years he buys with his last coins, or on credit down to here. */
  debt: number;
  /** He says yes to the order of the year. */
  takesOrders: boolean;
  /** He says yes to the council, to the first one who asks for something that he can pay. */
  hearsCouncil: boolean;
  /** He offers what lies in his stores. */
  sells: boolean;
  /** He wants baths, a watch, cloth and other food for his homes. */
  wantsComfort: boolean;
  /** He makes one Comfortable street Handsome, when the chest has room for it. */
  wantsHandsome: boolean;
  /** Leave just the watch out of an otherwise identical plan. */
  watch?: boolean;
  /** He does what the plan of the carts proposes. */
  wantsQuiet: boolean;
  /** When both streets of his plan are full he looks for level land for one more, with a store and a granary of its own. */
  spreads?: boolean;
}
/** Millet comes first after the wheat, and beans when they pay. */
const TWO_CROPS = { wheat: 20, millet: 20 };
const THREE_CROPS = { wheat: 13, beans: 13, millet: 14 };
const SENSIBLE: Ways = {
  pause: 140,
  people: 1000,
  reserve: 150,
  debt: -100,
  takesOrders: true,
  hearsCouncil: true,
  sells: true,
  wantsComfort: true,
  wantsHandsome: true,
  wantsQuiet: true,
};

/** The partner of this map from whom the town can buy this. */
export const whoSells = (t: Town, good: Good) =>
  partnersOf(t.map).find((partner) => mostLoads(t, partner, good, 'buy'));

const PEOPLE_IN_DECENT = 30;
/** He begins the works for Decent homes with so many people. */
const TIME_FOR_WATER = 120;
/** Nobody plants roses with his last coins: gardeners want wages each month. */
const COINS_FOR_GARDENS = 400;
/** With so much in the chest he thinks of a Handsome street of so many homes. */
const COINS_FOR_A_STREET = 700;
const HOMES_IN_STREET = 5;
/** With so much he thinks of one more closed street. */
const COINS_FOR_A_QUARTER = 1400;
const FOR_FINE = ['plane', 'urn', 'figure', 'trough', 'herbs', 'flowerRing', 'orchard'] as const;
/** Enough people for the first bakery and the first workshops. */
const OF_ONE_STREET = 400;
const OF_PLAIN_HOMES = 17;

export class Steward {
  t: Town;
  ways: Ways;
  layout: Layout;
  /** What he did last. */
  did = '';
  /** Tiles that stay free for homes and streets. */
  private kept = new Set<number>();
  private homes: Spot[] = [];
  private services: { fountain: Spot; shrine: Spot; well: Spot }[] = [];
  private spareWells: Spot[] = [];
  private halls: { baths: Spot; watch: Spot }[] = [];
  /** Kinds for which he found no place. He looks again when a year has passed. */
  private noPlace = new Map<Kind, number>();
  private loops = 0;

  constructor(
    map: MapDef,
    public trade: Trade,
    ways: Partial<Ways> = {},
    level: Level = 'roman',
  ) {
    this.t = new Town(map, 'freePlay', level);
    this.ways = { ...SENSIBLE, ...ways };
    const plan = LAYOUTS[map.key];
    // Who spreads adds to it.
    this.layout = {
      ...plan,
      loops: [...plan.loops],
      food: [...plan.food],
      goods: [...plan.goods],
      near: { ...plan.near },
    };
    for (const loop of this.layout.loops) this.keep(loop);
    for (const [x, y] of [...this.layout.food, ...this.layout.goods]) this.kept.add(tileAt(this.t, x, y));
    this.t.setAuto(true);
  }

  /** Goes on in a town that somebody else began, on the first closed street of his own plan. "isHome" says where he wants
   * homes. */
  takeOver(town: Town, isHome = (_spot: Spot) => true) {
    this.loops = 1;
    this.plan(this.layout.loops[0]);
    this.homes = this.homes.filter(isHome);
    this.t = town;
    // Repeating this order on a saved town would reassign workers before their next shift.
    if (!town.state.tick) town.setAuto(true);
  }

  /** Use the same streets and placement checks without following the Steward's building plan. */
  buildForGuide(kind: Kind, count = 1): boolean {
    this.did = '';
    if (kind === 'plot') return this.addPlots(count);
    if (kind === 'conduit') return this.stage(0);
    if (kind === 'well' || kind === 'food') return this.care();
    if (kind === 'fountain' || kind === 'shrine')
      return this.services.some((corner) => this.put(kind, corner[kind]));
    if (kind === 'goods') return this.layout.goods.some((spot) => this.put(kind, spot));
    return this.seek(kind);
  }
  /** One piece more for these homes, as for his own best street. */
  beautify = (homes: Bld[]) => this.makeFine(homes);
  /** Another life of the same player: his plans and his notes, with a town of its own. */
  copy(): Steward {
    const { t, trade, ways, layout } = this;
    const copy = new Steward(t.map, trade, { ...ways });
    for (const [name, value] of Object.entries(this))
      if (!['t', 'layout', 'trade', 'ways'].includes(name) && typeof value !== 'function')
        Object.assign(copy, { [name]: structuredClone(value) });
    return Object.assign(copy, {
      t: new Town(t.map, structuredClone(t.state)),
      layout: structuredClone(layout),
    });
  }
  private keep([x0, y0, x1, y1]: Area) {
    const { t } = this;
    for (let y = y0 - 2; y <= y1 + 2; y++)
      for (let x = x0; x <= x1; x++) {
        const isCorner = (x === x0 || x === x1) && (y < y0 || y > y1);
        if (inside(t, x, y) && !isCorner) this.kept.add(tileAt(t, x, y));
      }
  }

  // ---------- numbers on the screen ----------
  private get money() {
    return this.t.state.money;
  }
  /** Hands of the fields that rest now, or work with fewer people in winter. They go back in March, those of the boats too. */
  private get resting() {
    const { t } = this;
    return kinds(t, 'farm', 'farmhouse', 'landing').reduce((sum, b) => {
      if (b.site || b.paused) return sum;
      if (!b.staffed) return sum + BUILDINGS[b.kind].jobs;
      return sum + (b.kind === 'farmhouse' ? BUILDINGS.farmhouse.jobs - farmHands(t, b) : 0);
    }, 0);
  }
  /** Hands without work when all building sites are finished. */
  private get free() {
    const { t } = this;
    const coming = t.state.blds.reduce(
      (sum, b) => sum + (b.site && !b.paused ? BUILDINGS[b.kind].jobs : 0),
      0,
    );
    return countWorkers(t) - countJobs(t) - coming - this.resting;
  }
  private get people() {
    return countPeople(this.t);
  }
  private has(kind: Kind) {
    return kinds(this.t, kind).length;
  }
  private stored(good: Good) {
    return kinds(this.t, 'store', 'granary', 'family').reduce((sum, b) => sum + (b.stock[good] ?? 0), 0);
  }
  private lives() {
    return kinds(this.t, 'plot').filter((home) => home.live);
  }

  /** One look at the screen and at most one action. What comes first also gets the coins and the hands first: while he saves
   * for it, he buys nothing else. */
  act() {
    this.did = '';
    this.guard() ||
      this.repair() ||
      this.begin() ||
      this.answer() ||
      this.council() ||
      this.care() ||
      this.supply() ||
      this.feed() ||
      this.sell() ||
      this.basics() ||
      this.decent() ||
      this.morePots() ||
      this.moreFood() ||
      this.grow(OF_ONE_STREET) ||
      this.earn(1) ||
      this.bricks() ||
      this.comfort() ||
      this.quiet() ||
      this.handsome() ||
      this.earn() ||
      this.grow(this.ways.people);
  }
  private note(what: string, done: unknown): boolean {
    if (done) this.did = what;
    return !!done;
  }

  // ---------- doing ----------
  private put(kind: Kind, [x, y]: Spot, reserve = this.ways.reserve): boolean {
    const { t } = this;
    if (this.money - BUILDINGS[kind].cost < reserve) return false;
    // "A crop grows here": it gives way to his plan.
    const hadCrops = clearFields(t, tilesIn(t, x, y, BUILDINGS[kind].size));
    if (placeProblem(t, kind, x, y)) {
      if (hadCrops) t.undo();
      return false;
    }
    return this.note(kind, t.place(kind, x, y));
  }
  /** The best place near one of the good corners for this kind, with a street to it. */
  private seek(wanted: Kind, reserve = this.ways.reserve): boolean {
    const { t } = this;
    const kind = this.farmOf(wanted);
    if (this.money - BUILDINGS[kind].cost < reserve) return false;
    if (this.noPlace.has(kind) && t.month() - this.noPlace.get(kind)! < 12) return false;
    const full = kind === 'farmhouse' ? FIELDS.most : YIELDS[kind]?.units;
    const { size } = BUILDINGS[kind];
    const corner = kind === 'farmhouse' ? 'farm' : kind === 'brickyard' ? 'kiln' : kind;
    for (const [cx, cy] of this.layout.near[corner] ?? [])
      for (let r = 0; r < 9; r++) {
        let best: { spot: Spot; way: number[]; worth: number } | undefined;
        for (let y = cy - r; y <= cy + r; y++)
          for (let x = cx - r; x <= cx + r; x++) {
            if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || !inside(t, x, y)) continue;
            const problem = placeProblem(t, kind, x, y);
            if (problem && problem !== 'street') continue;
            const tiles = tilesIn(t, x, y, size);
            if (tiles.some((tile) => this.kept.has(tile) || (kind === 'farmhouse' && this.isKept(tile))))
              continue;
            if (problem && landProblem(t, kind, x, y)) continue;
            if (kind === 'forester' && treesNear(t, x, y, size) < 6) continue;
            // "The fire of the bakery is next door": one tile of open ground is enough.
            if (this.ways.watch !== false && this.isBesideHearth(kind, x, y)) continue;
            // "60 pork a year": less than two thirds is not worth its workers.
            const units = !full
              ? 1
              : kind === 'farmhouse'
                ? this.groundAt(x, y)
                : (yieldAt(t, kind, x, y)?.units ?? 0);
            if (full && units < full * (kind === 'farm' ? 0.45 : 0.6)) continue;
            // A street beside it is not enough: "No street leads to the gate".
            const way =
              problem || !isJoined(t, [t.map.gate], doorsAt(t, x, y, size)) ? this.wayTo(tiles) : [];
            if (!way) continue;
            const { clumsy } = this.ways;
            const good = units / (full ?? 1);
            // Who does not compare places takes one that gives less.
            const worth = (clumsy && full ? -Math.abs(good - (1 - clumsy)) : good) - way.length / 60;
            if (!best || worth > best.worth) best = { spot: [x, y], way, worth };
          }
        if (!best) continue;
        if (this.money - BUILDINGS[kind].cost - best.way.length * STREET_COST < reserve) return false;
        if (best.way.length) t.pave(best.way);
        const built = kind === 'farmhouse' ? this.layFarm(best.spot) : t.place(kind, ...best.spot);
        if (kind !== 'quay' || !built || !this.disturbs(built)) return this.note(kind, built);
        // He sees that its carts would go through the best streets, and takes it back.
        t.undo();
        if (best.way.length) t.undo();
        break;
      }
    this.noPlace.set(kind, t.month());
    return false;
  }
  /** For homes, for the baths and shops of his own plan, or for the plan of somebody else. */
  isKept = (tile: number) => this.kept.has(tile) || this.ground.has(tile) || !!this.ways.keeps?.has(tile);
  private known: { homes: number; tiles: Set<number> } | undefined;
  private get ground() {
    const homes = this.homes.length;
    if (this.known?.homes !== homes) this.known = { homes, tiles: this.planned() };
    return this.known.tiles;
  }
  /** The white ground around a farmhouse in his hand: its forty best tiles, those kept for homes left out. */
  private groundAt(x: number, y: number) {
    const { t } = this;
    return previewFarm(t, x, y)
      .tiles.filter((tile) => !this.isKept(tile))
      .map((tile) => richness(t, tile))
      .sort((a, b) => b - a)
      .slice(0, FIELDS.most)
      .reduce((sum, one) => sum + one, 0);
  }
  /** One crop after the other around the houses that stand. */
  private sowMore(): boolean {
    const { t, ways, crops } = this;
    for (const { id } of kinds(t, 'farmhouse')) {
      if (this.barren.has(id)) continue;
      const own = fieldsOf(t, id).map((tile) => fieldAt(t, tile)!.crop);
      for (const [crop, wanted] of Object.entries(crops) as [FieldCrop, number][]) {
        const lacking = wanted - own.filter((one) => one === crop).length;
        if (lacking <= 0) continue;
        const tiles = restOf(t, id, crop)
          .filter((tile) => !this.isKept(tile))
          .slice(0, lacking);
        if (tiles.length < Math.min(3, lacking)) continue;
        if (this.money - tiles.length * CROPS[crop].coins < ways.debt) return true;
        return this.note(`sow ${crop}`, sowFields(t, crop, tiles));
      }
      // No ground is left around it.
      this.barren.add(id);
    }
    return false;
  }
  private barren = new Set<number>();
  private get crops(): Partial<Record<FieldCrop, number>> {
    return this.ways.crops ?? (beansPay(this.t) ? THREE_CROPS : TWO_CROPS);
  }
  private farmOf = (kind: Kind): Kind =>
    (kind === 'farm' || kind === 'beans') && hasFields(this.t) ? 'farmhouse' : kind;
  /** One click gives the house and its first field. The places that he keeps for homes he clears again. */
  private layFarm([x, y]: Spot) {
    const { t, crops } = this;
    const first = firstCrop(t);
    const b = layFarm(t, x, y, crops[first] ? first : (Object.keys(crops)[0] as FieldCrop));
    clearFields(
      t,
      fieldsOf(t, b?.id ?? 0).filter((tile) => this.isKept(tile)),
    );
    return b;
  }
  private isBesideHearth(kind: Kind, x: number, y: number) {
    const isBakery = kind === 'bakery';
    return this.t.state.blds.some(
      (b) =>
        (isBakery ? canBurn(b.kind) : canBurn(kind) && b.kind === 'bakery') && shareSide({ kind, x, y }, b),
    );
  }
  /** Would the carts from here to the store pass more than two good homes that have a quiet street now? */
  private disturbs(b: Bld) {
    const { t } = this;
    const store = kinds(t, 'store')[0];
    const way = new Set(store && pathBetween(t, doorsOf(t, b), doorsOf(t, store), true));
    const passed = this.decentHomes().filter(
      (home) => hasNeed(t, home, 'quiet') && doorsOf(t, home).some((door) => way.has(door)),
    );
    return passed.length > 2;
  }
  /** New street tiles from the streets that lead to the gate to a side of this place. */
  private wayTo(goal: number[]): number[] | null {
    const { t } = this;
    const { height } = t.map;
    // A street that lies much higher or lower is no door.
    const isDoor = (tile: number) => !goal.includes(tile) && Math.abs(height[tile] - height[goal[0]]) <= 1;
    const ends = new Set(goal.flatMap((tile) => neighbours(t, tile)).filter(isDoor));
    const { steps } = distancesFrom(t, t.map.gate);
    const before = new Map<number, number>();
    t.state.roads.forEach((_, tile) => {
      if (steps[tile] >= 0) before.set(tile, tile);
    });
    for (const [tile] of before) {
      if (ends.has(tile)) {
        const way: number[] = [];
        // A piece of street on the way may be loose, so he goes on until the street that leads to the gate.
        for (let at = tile; before.get(at) !== at; at = before.get(at)!) if (!t.state.roads[at]) way.push(at);
        return way;
      }
      for (const next of neighbours(t, tile)) {
        if (before.has(next) || t.buildingAt[next] || pieceAt(t, next) || goal.includes(next)) continue;
        if (!t.state.roads[next] && (this.kept.has(next) || !PAVABLE.includes(t.map.terrain[next]))) continue;
        if (Math.abs(t.map.height[next] - t.map.height[tile]) <= 1) before.set(next, tile);
      }
    }
    return null;
  }

  /** The next thing that he wants. True also while he waits for coins or for people who can work there. */
  private aim(wanted: Kind, reserve = this.ways.reserve, spots?: Spot[]): boolean {
    const { t } = this;
    const kind = this.farmOf(wanted);
    const { cost, jobs } = BUILDINGS[kind];
    // The loom would eat the wool that he promised.
    if (kind === 'weaver' && heldForOrder(t, 'wool')) return false;
    if (spots ? !spots.length : this.noPlace.has(kind) && t.month() - this.noPlace.get(kind)! < 12)
      return false;
    // Bread makes the first homes Decent, and those bring more hands than the bakery takes. So it may begin with the hands of
    // the fields that rest.
    const borrowed = kind === 'bakery' && !this.has('bakery') && hasFields(t) ? this.resting : 0;
    if (jobs && this.free + borrowed < jobs) return this.callPeople();
    if (this.money - cost < reserve) return true;
    if (!spots) return this.seek(kind, reserve) || !this.noPlace.has(kind);
    return spots.some((spot) => this.put(kind, spot, reserve));
  }
  private mostHomes() {
    const inAll = Math.ceil(this.ways.people / PEOPLE_IN_DECENT);
    return this.decentHomes().length ? inAll : Math.min(OF_PLAIN_HOMES, inAll);
  }
  /** "The next building wants more hands." */
  private callPeople(): boolean {
    const { t } = this;
    const isWaiting = kinds(t, 'plot').some((home) => !home.live || home.floors < Math.min(2, home.q + 1));
    if (isWaiting) return true;
    // Plain homes pay little more than their grain costs. So he waits with a larger town until some are Decent.
    const homes = kinds(t, 'plot').length;
    if (homes >= this.mostHomes() || monthsFed(t, countFloors(t) + 4) < 10 || this.money < this.ways.debt)
      return false;
    return this.addPlots(2) || this.openLoop();
  }

  // ---------- the first day ----------
  private openLoop(): boolean {
    const { t, layout } = this;
    if (!layout.loops[this.loops]) {
      // A new quarter wants shops, water and carts before it pays anything.
      const isRich = this.money >= COINS_FOR_A_QUARTER && monthlyBalance(t) > 10;
      if (!this.ways.spreads || !isRich || !this.findLoop()) return false;
    }
    const loop = layout.loops[this.loops];
    const [x0, y0, x1, y1] = loop;
    const street = line(t, [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [x0, y0],
    ]);
    if (this.money - street.length * STREET_COST < (this.loops ? this.ways.reserve : 0)) return false;
    this.loops++;
    this.plan(loop);
    if (this.loops === 2 && layout.link && hasFields(t)) street.push(...line(t, layout.link));
    const isPaved = t.pave([...new Set(street)]);
    if (isPaved && this.loops > 2) this.joinLoop(street);
    return this.note('street', isPaved);
  }
  /** A closed street of the same form on level land that nobody uses, the nearest one to the gate and to his homes. */
  private findLoop(): boolean {
    const { t, layout } = this;
    if (this.noPlace.has('plot') && t.month() - this.noPlace.get('plot')! < 12) return false;
    const { size, height } = t.map;
    const [hx, hy] = xyOf(t, t.map.gate);
    const [ox, oy] = layout.loops[0];
    let best: { loop: Area; far: number } | undefined;
    const long = [18, 14, 11];
    for (const wide of long)
      for (let y = 4; y < size - 10; y++)
        for (let x = 4; x < size - wide - 4; x++) {
          const far = Math.hypot(x + wide / 2 - ox, y - oy) + 0.3 * Math.hypot(x - hx, y - hy) - wide;
          if (best && far >= best.far) continue;
          const level = height[tileAt(t, x, y)];
          let isFree = true;
          for (let j = y - 2; j <= y + 7 && isFree; j++)
            for (let i = x - 1; i <= x + wide + 1 && isFree; i++) {
              const tile = tileAt(t, i, j);
              isFree =
                PAVABLE.includes(t.map.terrain[tile]) &&
                height[tile] === level &&
                !t.buildingAt[tile] &&
                !t.state.roads[tile] &&
                !this.kept.has(tile) &&
                !pieceAt(t, tile);
            }
          if (isFree) best = { loop: [x, y, x + wide, y + 5], far };
        }
    if (!best) {
      this.noPlace.set('plot', t.month());
      return false;
    }
    const [x0, y0, x1, y1] = best.loop;
    layout.loops.push(best.loop);
    layout.food.push([x0 - 1, y1 - 1]);
    layout.goods.push([x1 + 1, y0 + 1]);
    this.keep(best.loop);
    for (const [a, b] of [layout.food.at(-1)!, layout.goods.at(-1)!]) this.kept.add(tileAt(t, a, b));
    clearFields(t, tilesIn(t, x0 - 1, y0 - 2, [x1 - x0 + 3, y1 - y0 + 5]));
    return true;
  }
  /** A way to the old streets, and stores that fetch what the new shops sell. */
  private joinLoop(street: number[]) {
    const { t } = this;
    const { steps } = distancesFrom(t, t.map.gate);
    if (!street.some((tile) => steps[tile] >= 0)) {
      const way = gapTo(t, new Set(street));
      if (way) t.pave(way);
    }
    this.newQuarters.push(this.loops - 1);
  }
  private newQuarters: number[] = [];
  /** The shops of a far quarter are too far from the first store. */
  private supply(): boolean {
    const { t, layout } = this;
    const [i] = this.newQuarters;
    if (i === undefined) return false;
    const [x0, y0] = layout.loops[i];
    for (const kind of ['granary', 'store'] as const) {
      const near = kinds(t, kind).some((b) => Math.abs(b.x - x0) + Math.abs(b.y - y0) < 24);
      if (near) continue;
      if (this.money - BUILDINGS[kind].cost < this.ways.reserve || this.free < BUILDINGS[kind].jobs)
        return false;
      layout.near[kind] = [
        [x0 - 4, y0 + 2],
        [layout.loops[i][2] + 3, y0 + 2],
      ];
      const count = this.has(kind);
      this.noPlace.delete(kind);
      this.seek(kind);
      if (this.has(kind) === count) continue;
      const b = kinds(t, kind).at(-1)!;
      const wanted =
        kind === 'granary' ? (['grain', 'bread', 'beans'] as const) : (['pottery', 'cloth'] as const);
      for (const good of wanted) t.setOrder(b.id, good, { kind: 'fetches', loads: 3 });
      return true;
    }
    this.newQuarters.shift();
    return false;
  }
  /** What stands where along a closed street: two groups of a well, a fountain and a shrine on each long side, baths and a watch
   * post in the middle outside, homes everywhere else. */
  private plan([x0, y0, x1, y1]: Area) {
    const { t } = this;
    const taken = new Set<number>();
    const add = (x: number, y: number, size: number) => {
      const tiles = tilesIn(t, x, y, size);
      const isFree = tiles.every((tile) => !taken.has(tile) && !t.buildingAt[tile] && !t.state.roads[tile]);
      if (isFree) for (const tile of tiles) taken.add(tile);
      return isFree;
    };
    for (const [y, dy] of [
      [y0, 1],
      [y1, -1],
    ])
      for (const x of [x0 + 3, x1 - 5]) {
        const group = [x, x + 1, x + 2].map((a): Spot => [a, y + dy]);
        for (const [a, b] of group) add(a, b, 1);
        this.services.push({ well: group[0], fountain: group[1], shrine: group[2] });
      }
    const middle = Math.floor((x0 + x1) / 2);
    for (const [bathY, watchY] of [
      [y0 - 3, y0 - 2],
      [y1 + 1, y1 + 1],
    ]) {
      const hall = { baths: [middle - 1, bathY] as Spot, watch: [middle + 2, watchY] as Spot };
      if (placeProblem(t, 'store', ...hall.baths) && this.loops > 1) continue;
      add(...hall.baths, 3);
      add(...hall.watch, 2);
      this.halls.push(hall);
    }
    const homes: Spot[] = [];
    for (const y of [y0 + 1, y1 - 2, y0 - 2, y1 + 1])
      for (let x = x0; x < x1; x++) if ((y > y1 || y < y0 || x > x0) && add(x, y, 2)) homes.push([x, y]);
    for (let x = x0 + 1; x < x1; x++) if (add(x, y0 + 1, 1)) this.spareWells.push([x, y0 + 1]);
    const [gx, gy] = this.layout.food[this.loops - 1];
    homes.sort((a, b) => Math.hypot(a[0] - gx, a[1] - gy) - Math.hypot(b[0] - gx, b[1] - gy));
    this.homes.push(...homes);
  }
  /** A partner asks for something that this town makes. */
  private answer(): boolean {
    const order = orderOfYear(this.t);
    if (!this.ways.takesOrders || order?.state !== 'asked') return false;
    answerOrder(this.t, true);
    return this.note('take the order', true);
  }
  /** The council asks for one work a year. */
  private council(): boolean {
    const { t } = this;
    const council = councilOf(t);
    if (!this.ways.hearsCouncil || council?.state !== 'asked') return false;
    // He has placed the hall or the tower that they asked for. As soon as its ground is ready he begins it.
    const idle = t.state.blds.find(
      (b) => (b.kind === 'marketHall' || b.kind === 'aqueduct') && !b.work!.done && !b.work!.running,
    );
    if (idle)
      return (
        !idle.site &&
        !this.owes(stagesOf(t, idle)[idle.work!.done]?.goods) &&
        this.note(`council: ${idle.kind}`, !t.startStage(idle.id))
      );
    const chosen = council.asks.findIndex((ask) => {
      const offer = offerOf(this.t, ask);
      return offer && !offer.why && !this.owes(offer.goods) && this.money - offer.coins >= this.ways.reserve;
    });
    const ask = council.asks[chosen];
    if (!ask) return false;
    const [x, y] = xyOf(t, ask.place);
    const isDone = offerOf(t, ask)?.isByHand ? !!t.place(ask.work as Kind, x, y) : !doCouncilWork(t, chosen);
    return this.note(`council: ${ask.work}`, isDone);
  }
  /** "3 loads of pottery, before 1 December." Until they have left he begins no work that takes them. */
  private owes(goods: Stock = {}) {
    const order = orderOfYear(this.t);
    return order?.state === 'taken' && order.sent < order.units && !!goods[order.good];
  }
  private begin(): boolean {
    const { t, layout } = this;
    if (!this.loops) {
      for (const lane of layout.lanes) t.pave(line(t, lane));
      return this.openLoop();
    }
    if (!this.has('plot')) return this.addPlots(8);
    // Wheat that is sown in March feeds the first winter.
    const [first] = this.trade.food;
    if (first && this.people >= 40 && !this.has(this.farmOf(first)))
      return this.has('store') > 0 && this.seek(first, this.ways.debt);
    return false;
  }
  private addPlots(count: number): boolean {
    const { plotTurn, pause } = this.ways;
    if (plotTurn && Math.floor((this.t.state.tick % MONTH) / pause) !== plotTurn - 1) return false;
    let placed = 0;
    for (const spot of this.homes) {
      if (placed >= count) break;
      const isThere = this.t.buildingAt[tileAt(this.t, ...spot)];
      if (!isThere && this.put('plot', spot, 0)) placed++;
    }
    return placed > 0;
  }

  /** "Some homes get no food." The shop is there, and its man walks another street. So he draws this one for him, once. */
  private drawRound(i: number): boolean {
    const { t, layout } = this;
    const [x0, y0, x1, y1] = layout.loops[i];
    const isHere = (home: Bld) =>
      home.x >= x0 - 2 && home.x <= x1 + 1 && home.y >= y0 - 2 && home.y <= y1 + 1;
    const [x, y] = layout.food[i];
    const shop = t.bld(t.buildingAt[tileAt(t, x, y)]);
    if (this.drawn.has(i) || shop?.kind !== 'food' || shop.site) return false;
    if (withoutRound(t, 'food').filter((home) => home.live && isHere(home)).length < 3) return false;
    this.drawn.add(i);
    const street = line(t, [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [x0, y0],
    ]).slice(0, -1);
    if (t.addBeat(street)) return this.note('draw a round', true);
    // That round is there already. His man takes it as soon as he has no other one.
    for (const id of [...shop.beats]) t.dropBeat(id);
    return this.note('drop a round', true);
  }
  private drawn = new Set<number>();
  // ---------- what a home misses ----------
  private care(): boolean {
    const { t } = this;
    const homes = kinds(t, 'plot');
    const isDry = (home: Bld) => home.at.water === undefined;
    if (homes.some(isDry)) {
      // A well for homes that no other water reaches, where most of them are near.
      const spots = [...this.services.map(({ well }) => well), ...this.spareWells];
      const dry = homes.filter(isDry);
      const nearest = (spot: Spot) => Math.min(...dry.map((h) => Math.hypot(h.x - spot[0], h.y - spot[1])));
      for (const spot of spots.sort((a, b) => nearest(a) - nearest(b)))
        if (this.put('well', spot, -100)) return true;
    }
    for (let i = 0; i < this.loops; i++) {
      const [x, y] = this.layout.food[i];
      const isWanted = !i ? homes.length > 0 : withoutRound(t, 'food').length > 0;
      if (isWanted && !t.buildingAt[tileAt(t, x, y)] && this.put('food', [x, y], -100)) return true;
      if (this.drawRound(i)) return true;
    }
    if (this.has('plot') && !this.has('store')) return this.seek('store', 0);
    // "No new floor: the well is full."
    const stuck = homes.filter((home) => home.q > 0 && fullPlace(t, home)?.kind === 'well');
    if (stuck.length > 2 && !conduitRuns(t))
      for (const spot of [...this.services.map(({ well }) => well), ...this.spareWells])
        if (this.put('well', spot, 100)) return true;
    return false;
  }

  // ---------- food ----------
  private feed(): boolean {
    const { t } = this;
    const floors = Math.max(12, countFloors(t));
    if (!this.has('plot')) return false;
    // The house of the family keeps grain only, and no more than fifteen loads.
    const needsGranary =
      kinds(t, 'landing', 'pigs', 'beans', 'farmhouse').length > 0 ||
      this.conduit.work!.done > 0 ||
      this.stored('grain') > 200;
    if (this.has('store') && !this.has('granary') && needsGranary)
      return this.seek('granary', this.ways.debt);
    const months = monthsFed(t, floors);
    const order = tradeOrder(t, whoSells(t, 'grain')!, 'grain');
    // Grain in the granary is money that lies still.
    const wanted = Math.max(4, Math.ceil((floors * (this.money > 300 ? 5 : 3)) / LOAD));
    if (months < 18 && (order.kind !== 'buy' || order.loads < wanted))
      return this.note(
        'buy grain',
        !t.setTrade(whoSells(t, 'grain')!, 'grain', { kind: 'buy', loads: wanted }),
      );
    if (order.kind === 'buy' && this.money < 0 && months >= 18 && order.loads > wanted)
      return this.note(
        'buy less',
        !t.setTrade(whoSells(t, 'grain')!, 'grain', { kind: 'buy', loads: wanted }),
      );
    // The fields feed the town again: no coins for grain that spoils.
    const isRich = months >= 24 && this.stored('grain') > 8 * floors;
    if (isRich && order.kind === 'buy' && order.loads > 4)
      return this.note('buy less', !t.setTrade(whoSells(t, 'grain')!, 'grain', { kind: 'buy', loads: 4 }));
    // Two granaries before the first one is full.
    const food = this.stored('grain') + this.stored('bread');
    if (food > 24 * LOAD * this.has('granary') && this.has('granary') < 3 && floors > 36)
      return this.seek('granary');
    return months < 8 && this.moreLand();
  }
  /** Bought food costs more than wages for a field. */
  private moreFood(): boolean {
    const { t } = this;
    const { bread } = townFloors(t);
    if (this.has('bakery') && this.has('bakery') * 40 < appetiteOf({ bread, grain: 0 }).bread * 0.95)
      return this.aim('bakery', this.ways.debt);
    const bought = t.state.coins?.bought?.reduce((sum, coins) => sum - coins, 0) ?? 0;
    // An ox cart brings two loads a month. When that is not enough, a barge brings four.
    if (
      bought > 700 &&
      this.money > 300 &&
      this.decentHomes().length > 8 &&
      !this.has('quay') &&
      this.aim('quay')
    )
      return true;
    return (bought > 150 || monthsFed(t, countFloors(t)) < 24) && this.moreLand();
  }
  private moreLand(): boolean {
    if (hasFields(this.t) && this.sowMore()) return true;
    const built = kinds(this.t, 'farm', 'farmhouse', 'beans', 'landing', 'pigs').map((b) => b.kind);
    // Beans grow around a farmhouse. Who has no fish or pork builds one more for them.
    const { food: wanted } = this.trade;
    const hasOther = wanted.includes('landing') || wanted.includes('pigs');
    const food = !hasFields(this.t)
      ? wanted
      : wanted
          .filter((kind) => kind !== 'beans' || !hasOther)
          .map((kind) => (kind === 'farm' || kind === 'beans' ? 'farmhouse' : kind));
    for (const kind of food) {
      const at = built.indexOf(kind);
      if (at >= 0) built.splice(at, 1);
      else if (this.aim(kind, this.ways.debt)) return true;
    }
    return false;
  }

  // ---------- trade ----------
  private sell(): boolean {
    if (!this.ways.sells) return false;
    const { t } = this;
    for (const good of t.rules.goods) {
      if (!flow(t, good).made || good === 'grain') continue;
      if (good === 'beans' && this.needsBeans()) continue;
      // Bricks that he bought are for a work.
      if (good === 'brick' && !this.has('brickyard')) continue;
      // So are the blocks, as long as a work wants them.
      if (isBlock(good) && greatsOf(t).some((b) => b.work!.running)) continue;
      // Enough stays for the homes, the works and the winter.
      const keeps = good === 'pottery' ? 1 : GOOD_DEFS[good].family ? 3 : good === 'cloth' ? 1 : 0;
      for (const partner of partnersOf(t.map)) {
        if (!mostLoads(t, partner, good, 'sell') || tradeOrder(t, partner, good).kind !== 'none') continue;
        // Wool is for the loom.
        if (good === 'wool' && this.has('weaver')) continue;
        if (!t.setTrade(partner, good, { kind: 'sell', loads: keeps }))
          return this.note(`sell ${good}`, true);
      }
    }
    const wool = partnersOf(t.map).find((partner) => tradeOrder(t, partner, 'wool').kind === 'sell');
    if (this.has('weaver') && wool)
      return this.note('keep wool', !t.setTrade(wool, 'wool', { kind: 'none', loads: 0 }));
    return false;
  }

  // ---------- Decent homes ----------
  private get conduit() {
    return kinds(this.t, 'conduit')[0];
  }
  private stage(reserve: number): boolean {
    const { t, conduit } = this;
    const stage = stagesOf(t, conduit)[conduit.work!.done];
    if (conduit.work!.running || !stage) return false;
    if (this.free < stage.hands) return this.callPeople();
    if (this.money - stage.coins < reserve) return true;
    if (!doorsOf(t, conduit).length) {
      const way = this.wayTo(tilesIn(t, conduit.x, conduit.y, 2));
      return this.note('conduit street', way && t.pave(way));
    }
    return this.note(`conduit: ${stage.id}`, !t.startStage(conduit.id));
  }
  /** Pottery first, because it brings the first coins. Then water and bread for Decent homes. */
  private basics(): boolean {
    if (this.people < 60) return false;
    for (const kind of ['claypit', 'forester'] as const)
      if (!this.has(this.farmOf(kind))) return this.aim(kind, this.ways.debt);
    if (this.people < TIME_FOR_WATER) return this.callPeople();
    if (!conduitRuns(this.t) && !this.ways.staysPlain) return this.stage(this.ways.debt);
    return !this.has('granary') && this.aim('granary', this.ways.debt);
  }
  private wants(quality: number, need: Need) {
    const { t } = this;
    return this.lives().filter(
      (home) => home.q >= quality - 1 && missingNeeds(t, home, quality).includes(need),
    );
  }
  private decent(): boolean {
    const { t } = this;
    if (!conduitRuns(t) || this.ways.staysPlain) return false;
    const goods = this.layout.goods.filter((spot) => !t.buildingAt[tileAt(t, ...spot)]);
    if (!this.has('goods')) return this.aim('goods', this.ways.debt, goods);
    // One corner after the other gets its fountain and its shrine: eight Decent homes pay for the next corner.
    const near = ([x, y]: Spot, need: Need) =>
      this.wants(2, need).filter((home) => Math.abs(home.x - x) + Math.abs(home.y - y) < 8).length;
    const corners = [...this.services].sort((a, b) => near(b.shrine, 'bread') - near(a.shrine, 'bread'));
    for (const corner of corners) {
      for (const kind of ['fountain', 'shrine'] as const) {
        if (near(corner[kind], kind) < 2 || placeProblem(t, kind, ...corner[kind])) continue;
        if (this.aim(kind, this.ways.debt, [corner[kind]])) return true;
      }
      if (!this.has('bakery') && this.has('shrine')) return this.aim('bakery', this.ways.debt);
    }
    return (
      withoutRound(t, 'goods').length > 3 && this.aim('goods', this.ways.debt, goods.slice(0, this.loops))
    );
  }
  /** One kiln makes six loads a year. Homes take three units for each floor, and partners eight loads. */
  private morePots(): boolean {
    const homes = (this.decentHomes().length * 3 * 12) / POTTERY_MONTHS / LOAD;
    const kilns = this.has('kiln') + 1;
    if (homes + 6 > kilns * 6 && this.aim('kiln', this.ways.debt)) return true;
    return this.has('claypit') * 18 < kilns * 6 && this.aim('claypit');
  }

  /** "The masons ask for bricks now." He builds the yard when the town has hands and coins to spare for it. */
  private bricks(): boolean {
    const { t } = this;
    if (!t.rules.brickBills || this.people < 600 || this.has('brickyard')) return false;
    if (this.free < BUILDINGS.brickyard.jobs || this.money < COINS_FOR_GARDENS) return false;
    return this.aim('brickyard');
  }

  // ---------- Comfortable homes ----------
  private decentHomes() {
    return this.lives().filter((home) => home.q >= 2);
  }
  /** Homes with bread want one meal in three of something else. Only what is left of that goes to a merchant. */
  private needsBeans() {
    const { t } = this;
    const made = OTHER_FOOD.reduce((sum, good) => sum + flow(t, good).made, 0);
    return made < (townFloors(t).bread * 12) / 3;
  }
  /** Another meal than bread: what the land gives, or what partners sell. Each of them has twelve loads a year. */
  private otherMeals(): boolean {
    const { t } = this;
    // "We sell beans, and our homes ask for them."
    const buyer = partnersOf(t.map).find((one) => tradeOrder(t, one, 'beans').kind === 'sell');
    if (buyer && this.needsBeans())
      return this.note('keep beans', !t.setTrade(buyer, 'beans', { kind: 'none', loads: 0 }));
    const made = OTHER_FOOD.reduce((sum, good) => sum + flow(t, good).made, 0);
    // "These homes had it and have it no more."
    const missing = this.lives().filter((home) => home.q === BEST_QUALITY && !hasNeed(t, home, 'variety'));
    const isMissed = missing.length >= 3;
    const order = (['beans', 'fish', 'pork'] as const).flatMap((good): [Partner, Good][] => {
      const partner = whoSells(t, good);
      return partner ? [[partner, good]] : [];
    });
    const next = order.find(([partner, good]) => tradeOrder(t, partner, good).kind === 'none');
    if (!next || !(isMissed || (!made && next[1] === 'beans'))) return false;
    const [partner, good] = next;
    return this.note(`buy ${good}`, !t.setTrade(partner, good, { kind: 'buy', loads: 3 }));
  }
  private comfort(): boolean {
    const { t, ways } = this;
    if (!ways.wantsComfort || this.decentHomes().length < 8 || monthlyBalance(t) < -5) return false;
    // Cloth takes a year, so the sheep come first. No partner sells it.
    if (!this.has('sheep')) return this.aim('sheep');
    if (!this.has('weaver')) return this.stored('wool') > 0 && this.aim('weaver');
    if (this.otherMeals()) return true;
    if (this.gardens(BEAUTY.pleasant, COINS_FOR_GARDENS)) return true;
    if (this.conduit.work!.done < 3) return this.stage(ways.reserve);
    for (const { baths, watch } of this.halls) {
      const near = this.decentHomes().filter((home) => Math.abs(home.y - baths[1]) < 9).length;
      if (near < 5) continue;
      if (!t.buildingAt[tileAt(t, ...baths)] && waterSupply(t) - waterUsed(t) >= 12)
        return this.aim('baths', ways.reserve, [baths]);
      if (this.swapsFountain(baths)) return true;
      if (ways.watch !== false && !this.has('watch')) return this.aim('watch', ways.reserve, [watch]);
    }
    return false;
  }

  /** "The baths need water": the whole conduit runs and his fountains drink it. He gives up the newest one for his first baths. Without
   * this one town in eight at Arretium stood still for ever, with thousands of coins. */
  private swapsFountain(baths: Spot): boolean {
    const { t } = this;
    if (this.has('baths') || t.buildingAt[tileAt(t, ...baths)]) return false;
    const fountain = t.state.blds.filter(({ kind }) => kind === 'fountain').at(-1);
    const { cost, water = 0 } = BUILDINGS.baths;
    const left = waterSupply(t) - waterUsed(t) + (BUILDINGS.fountain.water ?? 0);
    if (!fountain || left < water || this.money - cost < this.ways.reserve) return false;
    t.remove(tileAt(t, fountain.x, fountain.y));
    return this.put('baths', baths);
  }

  /** A sensible watch: after the wall has spoken about it he builds the post of his plan. But the first bakery needs those
   * hands too, so he waits until the plan "Safety" shows a hot roof, or until he smells smoke. If the warm roof is on no
   * round, a trough beside it or one more post still comes in time. */
  private guard(): boolean {
    const { t } = this;
    if (this.ways.watch === false) return false;
    const { wall, fire } = t.state.freePlay!;
    const isTime =
      wall.some(({ key }) => key === 'fire-before') && t.state.blds.some((b) => (b.heat ?? 0) >= FIRE.hot);
    const isBuilding = t.state.blds.some((b) => b.kind === 'watch' && b.site);
    if (!(isTime || fire?.id) || isBuilding || t.state.money < BUILDINGS.watch.cost) return false;
    if (!this.has('watch'))
      return this.note(
        'watch',
        this.halls.some(({ watch }) => t.place('watch', ...watch)),
      );
    const roof = t.bld(fire?.id);
    // On a round or near water it cools down by itself.
    if (!roof || !openRoofs(t).includes(roof)) return false;
    return this.trough(roof) || this.note('watch', placeWatch(t, roof, this.kept));
  }
  /** "Or water within three tiles": a trough beside the warm roof wants no hands. */
  private trough(roof: Bld): boolean {
    const { t } = this;
    const planned = this.planned();
    const reach = FIRE.waterReach;
    const end = BUILDINGS[roof.kind].size - 1 + reach;
    for (let y = roof.y - reach; y <= roof.y + end; y++)
      for (let x = roof.x - reach; x <= roof.x + end; x++) {
        if (!inside(t, x, y) || planned.has(tileAt(t, x, y))) continue;
        const design = { pieces: [{ kind: 'trough' as const, tile: tileAt(t, x, y) }], roads: [] };
        if (typeof checkDesign(t, design) === 'string') continue;
        const { problem, dry } = previewBeauty(t, design);
        if (!problem && !dry) return this.note('trough', buildDesign(t, design));
      }
    return false;
  }
  /** What burnt stands again as soon as there are coins for it. */
  private repair(): boolean {
    const [ruin] = ruinsOf(this.t);
    if (!ruin || this.money - rebuildPrice(ruin).coins < 0 || rebuildProblem(this.t, ruin)) return false;
    return this.note('build again', buildAgain(this.t, ruin.id));
  }

  // ---------- gardens ----------
  /** Tiles that wait for homes, wells and shops. */
  private planned() {
    const { t, layout } = this;
    const places: [Spot, number][] = [
      ...this.homes.map((spot): [Spot, number] => [spot, 2]),
      ...this.services.flatMap(({ well, fountain, shrine }) =>
        [well, fountain, shrine].map((spot): [Spot, number] => [spot, 1]),
      ),
      ...this.halls.flatMap(({ baths, watch }): [Spot, number][] => [
        [baths, 3],
        [watch, 2],
      ]),
      ...[...layout.food, ...layout.goods].map((spot): [Spot, number] => [spot, 2]),
    ];
    return new Set(places.flatMap(([[x, y], size]) => tilesIn(t, x, y, size)));
  }
  /** One small thing of a family that is missing, where most homes see it. "The panel says: add a tree and a herb bed." */
  private gardens(wanted: number, reserve: number): boolean {
    const { t } = this;
    if (!t.state.freePlay!.pleasant || this.money < reserve) return false;
    const homes = this.decentHomes().filter((home) => beautyOf(t, home) < wanted);
    if (!homes.length) return false;
    const { size } = t.map;
    const planned = this.planned();
    const views = homes.map((home) => bestView(t, home));
    const tried: { kind: PieceKind; tile: number; worth: number }[] = [];
    for (const kind of ['plane', 'herbs', 'urn', 'trough', 'figure'] as const) {
      const { family, water } = PIECES[kind];
      // The baths need all the water that is left, and a trough can wait.
      const forBaths = (this.halls.length - this.has('baths')) * BUILDINGS.baths.water!;
      if (water && waterSupply(t) - waterUsed(t) - water < forBaths) continue;
      const seen = new Map<number, number>();
      for (const view of views) {
        if (beautyDetails(t, view)!.families[family]) continue;
        const [x, y] = [view % size, Math.floor(view / size)];
        for (let j = y - REACH[1]; j <= y + REACH[1]; j++)
          for (let i = x - REACH[1]; i <= x + REACH[1]; i++) {
            const tile = j * size + i;
            if (inside(t, i, j) && !planned.has(tile)) seen.set(tile, (seen.get(tile) ?? 0) + 1);
          }
      }
      for (const [tile, worth] of seen) tried.push({ kind, tile, worth });
    }
    tried.sort((a, b) => b.worth - a.worth || a.tile - b.tile);
    let looks = 0;
    for (const { kind, tile } of tried) {
      const design = { pieces: [{ kind, tile }], roads: [] };
      if (typeof checkDesign(t, design) === 'string') continue;
      const { problem, dry, untended } = previewBeauty(t, design);
      if (!problem && !dry && !untended) return this.note(kind, buildDesign(t, design));
      // He tries some places, and thinks again another day.
      if (++looks > 12) break;
    }
    return false;
  }

  // ---------- one Handsome street ----------
  /** Coins that he spent on it. */
  forHandsome = 0;
  private handsome(): boolean {
    const { t, ways } = this;
    if (!t.rules.handsome || !ways.wantsHandsome) return false;
    const before = this.money;
    const isBusy = this.money >= COINS_FOR_A_STREET && monthlyBalance(t) > 0 && this.raise();
    this.forHandsome += before - this.money;
    return isBusy;
  }
  /** The five Comfortable homes that stand closest together. */
  private bestStreet() {
    const homes = this.lives().filter((home) => home.q >= BEST_QUALITY);
    const far = (a: Bld, b: Bld) => Math.hypot(a.x - b.x, a.y - b.y);
    const around = homes.map((home) =>
      [...homes].sort((a, b) => far(home, a) - far(home, b)).slice(0, HOMES_IN_STREET),
    );
    const spread = (group: Bld[]) => group.reduce((sum, home) => sum + far(home, group[0]), 0);
    return around.sort((a, b) => spread(a) - spread(b))[0] ?? [];
  }
  private raise(): boolean {
    const { t } = this;
    const street = this.bestStreet();
    if (street.length < HOMES_IN_STREET) return false;
    if (this.makeFine(street)) return true;
    // "They know every meal of this town."
    if (street.some((home) => !hasNeed(t, home, 'thirdFood'))) {
      const has = (good: Good) =>
        flow(t, good).made > 0 ||
        partnersOf(t.map).some((partner) => tradeOrder(t, partner, good).kind === 'buy');
      const next = (['beans', 'fish', 'pork'] as const).find((good) => !has(good) && whoSells(t, good));
      if (next && OTHER_FOOD.filter(has).length < 2)
        if (!t.setTrade(whoSells(t, next)!, next, { kind: 'buy', loads: 2 }))
          return this.note(`buy ${next}`, true);
    }
    // "The fountain has no water left for a second room."
    const dry = street.filter((home) => !hasNeed(t, home, 'moreWater') && beautyOf(t, home) >= BEAUTY.fine);
    const isComing = kinds(t, 'fountain').some((b) => b.site);
    if (dry.length && !isComing && waterSupply(t) - waterUsed(t) >= BUILDINGS.fountain.water!) {
      const planned = new Set(this.homes.flatMap(([x, y]) => tilesIn(t, x, y, 2)));
      const spots: Spot[] = [];
      for (const { x, y } of dry)
        for (let j = y - 4; j <= y + 5; j++)
          for (let i = x - 4; i <= x + 5; i++)
            if (inside(t, i, j) && !planned.has(tileAt(t, i, j)) && !placeProblem(t, 'fountain', i, j))
              spots.push([i, j]);
      const near = ([x, y]: Spot) => dry.reduce((sum, h) => sum + Math.hypot(h.x - x, h.y - y), 0);
      spots.sort((a, b) => near(a) - near(b));
      if (spots.length) return this.aim('fountain', this.ways.reserve, spots);
    }
    return false;
  }
  /** "This place is Pleasant. Add an urn." When each family is there once, something larger. */
  private makeFine(street: Bld[]): boolean {
    const { t } = this;
    const { size } = t.map;
    const planned = this.planned();
    const views = street
      .filter((home) => beautyOf(t, home) < BEAUTY.fine)
      .map((home) => bestView(t, home))
      .map((view) => ({
        x: view % size,
        y: Math.floor(view / size),
        ...beautyDetails(t, view)!,
      }));
    if (!views.length) return false;
    const tried: { kind: PieceKind; tile: number; worth: number }[] = [];
    for (const kind of FOR_FINE) {
      const { family, size: grade, coins, water } = PIECES[kind];
      if (water && waterSupply(t) - waterUsed(t) < water + BUILDINGS.fountain.water!) continue;
      const seen = new Map<number, number>();
      const reach = REACH[grade];
      for (const { x, y, points, families } of views) {
        const gain = Math.min(BEAUTY.fine - points, grade - families[family]);
        if (gain <= 0) continue;
        for (let j = y - reach - grade + 1; j <= y + reach; j++)
          for (let i = x - reach - grade + 1; i <= x + reach; i++)
            if (inside(t, i, j)) seen.set(tileAt(t, i, j), (seen.get(tileAt(t, i, j)) ?? 0) + gain);
      }
      for (const [tile, gain] of seen) tried.push({ kind, tile, worth: gain / (coins + 20) });
    }
    tried.sort((a, b) => b.worth - a.worth || a.tile - b.tile);
    let looks = 0;
    for (const { kind, tile } of tried) {
      const design = { pieces: [{ kind, tile }], roads: [] };
      if (typeof checkDesign(t, design) === 'string') continue;
      if (tilesIn(t, tile % size, Math.floor(tile / size), PIECES[kind].size).some((one) => planned.has(one)))
        continue;
      const { problem, dry, untended } = previewBeauty(t, design);
      if (!problem && !dry && !untended) return this.note(kind, buildDesign(t, design));
      if (++looks > 12) break;
    }
    return false;
  }

  /** When the next rank asks for Comfortable homes, he opens that row and does what the plan of the carts proposes: the
   * shorter street, or a store or granary nearer to where the goods come from. Only when no proposal is left, and it says
   * "no shorter way", a quay or a second store goes: that costs him its trade. */
  private quiet(): boolean {
    const { t, ways } = this;
    const isAsked = nextRank(t)?.steps.some(({ what, isDone }) => what === 'homes' && !isDone);
    if (!ways.wantsQuiet || !isAsked) return false;
    // With them the rank would have its homes.
    const good = this.lives().filter((home) => home.q >= BEST_QUALITY);
    const homes = new Set([...good, ...this.wants(BEST_QUALITY, 'quiet')]);
    if (homes.size < COMFORTABLE_HOMES) return false;
    const stuck: Bld[] = [];
    /** What helps too, but stands on a place that he keeps for later. */
    let overPlan: (() => boolean) | undefined;
    for (const { id } of sendersPast(t)) {
      const remedy = remedyFor(t, id);
      if (!remedy) {
        stuck.push(t.bld(id)!);
        continue;
      }
      const spot: Spot = remedy.what === 'keeper' ? xyOf(t, remedy.tile) : [0, 0];
      const tiles =
        remedy.what === 'street' ? remedy.tiles : tilesIn(t, ...spot, BUILDINGS[remedy.kind].size);
      const build = () =>
        remedy.what === 'keeper'
          ? this.free >= BUILDINGS[remedy.kind].jobs && this.put(remedy.kind, spot, ways.reserve)
          : this.money - remedy.coins >= ways.reserve && this.note('street for carts', t.pave(tiles));
      if (tiles.some((tile) => this.isPlanned(tile))) overPlan ??= build;
      else if (build()) return true;
    }
    const spare = stuck.find(({ kind }) => kind === 'quay' || (kind === 'store' && this.has('store') > 1));
    // When no other way is left, a quiet street now is worth more than homes that may come one day.
    if (!spare) return overPlan?.() ?? false;
    this.noPlace.set(spare.kind, Number.POSITIVE_INFINITY);
    return this.note(`no ${spare.kind}`, t.remove(tileAt(t, spare.x, spare.y)));
  }
  /** Here he wants to build homes, baths or a watch post later. */
  private isPlanned(tile: number) {
    const [x, y] = xyOf(this.t, tile);
    const isIn = ([left, top]: Spot, size: number) =>
      x >= left && y >= top && x < left + size && y < top + size;
    return (
      this.kept.has(tile) ||
      this.halls.some(
        ({ baths, watch }) => isIn(baths, BUILDINGS.baths.size) || isIn(watch, BUILDINGS.watch.size),
      )
    );
  }

  // ---------- more ----------
  /** The first so many of the makers that he lives from. */
  private earn(count = 99): boolean {
    const built = this.t.state.blds.map((b) => b.kind);
    for (const kind of this.trade.earns.slice(0, count)) {
      const at = built.indexOf(kind);
      if (at >= 0) built.splice(at, 1);
      else if (this.aim(kind)) return true;
    }
    return false;
  }
  private grow(most: number): boolean {
    const { t } = this;
    const homes = kinds(t, 'plot');
    if (homes.length - this.lives().length > 1) return false;
    const perHome = conduitRuns(t) ? PEOPLE_IN_DECENT : 20;
    const expected = homes.reduce((sum, home) => sum + Math.max(home.floors * PEOPLE_PER_FLOOR, perHome), 0);
    if (expected >= Math.min(most, this.ways.people)) return false;
    if (homes.length >= this.mostHomes()) return false;
    // Before the water comes, a few streets of Plain homes are enough: they cost more than they pay.
    if (this.money < 60 || monthsFed(t, countFloors(t) + 6) < 12) return false;
    return this.addPlots(3) || this.openLoop();
  }
}

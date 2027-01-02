// The town: its state, the indexes that follow from it, and everything that a player can do.
// The rules are in the other files of this folder, as functions that take the town first.
// No graphics, no clock and no Math.random here: the same map and the same commands always give the same town.

import { isBrickWork } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import { EPISODES } from '../data/episodes';
import { FIELDS } from '../data/fields';
import { isOblong } from '../data/footprint';
import { isGod } from '../data/gods';
import { GOODS, LOAD } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { LEVELS, type Level } from '../data/levels';
import {
  FREE_PLAY_START,
  MODES,
  type ModeRules,
  NO_BARLEY,
  OLD_FREE_PLAY,
  rulesOfAge,
  WITH_BEER,
  WITH_BEER_AND_SILVER,
  WITH_SILVER,
} from '../data/modes';
import { isPostKind } from '../data/posts';
import {
  CREDIT,
  REFUND,
  ROUND_MAX_STEPS,
  START_MONEY,
  STREET_COST,
  UNDO_FULL_MONTHS,
  UNDO_STEPS,
} from '../data/rules';
import { FIRST_PROGRAMME, theatreStages } from '../data/theatre';
import { partnersOf } from '../data/trade';
import { ARMS_SHOPS } from '../data/war/pieces';
import { WEATHER_AT } from '../data/weather';
import { MONTH, SCHEDULE } from '../data/year';
import { aqueductLine } from './aqueduct';
import { archStreet } from './arch';
import { newBathGrant } from './bathStone';
import { removePieceAt } from './beautyBuildings';
import { hasBrewer } from './brewer';
import { hasBrickBills } from './bricks';
import { clearGround, mapOfTown } from './clearing';
import { note } from './coins';
import { currentDeal } from './contracts';
import { crossingAt, crossingsOf, syncDecks } from './crossingLine';
import { refundOfCrossing, removeCrossing } from './crossingSites';
import { leaveCut, setCuts } from './cutHill';
import { removeDitch } from './ditches';
import { newHouse, stepElite } from './elite';
import { layCartWays, shareErrands } from './errands';
import { rememberOrders } from './events';
import { stepFarms } from './farms';
import { hasFields, isGroveGone, shareFields } from './fieldLand';
import { clearField } from './fields';
import { passMonths, stepFields } from './fieldWork';
import { stepFire } from './fire';
import { stepFlood } from './flood';
import { bidsOwed, returnBids } from './forum';
import { newFreePlay } from './freePlay';
import { ageBasket } from './fresh';
import { inviteGuests } from './games';
import { stepGods } from './gods';
import { setStoneFirst } from './gold';
import { stepGoods } from './goods';
import { clearAgain, treesReturn } from './greatTrees';
import { setWhen, startGiant } from './greatWorks';
import { doorsAt, doorsOf, isTaken, pavedOf, placeProblem, priceAt, standsAt, tilesOf, xyOf } from './ground';
import { isPress, shareGroves } from './groveLand';
import { clearGrove, passPress, stepGroves } from './groves';
import { comfortablePeople, stepHome } from './homes';
import { claimOre, rockTiles } from './ironworks';
import { shareLand, stepLand } from './land';
import { setDouble } from './manyHands';
import { closeMonth, countWork } from './money';
import { grantLand } from './patronHouse';
import { stepPedlar } from './pedlar';
import {
  inviteFamily,
  sendCart,
  sendErrand,
  sendFeast,
  sendHomeLostWalkers,
  sendRound,
  stepWalkers,
} from './people';
import { forgetOldTile, leaveBlock, rollBlocks, takeBlockBack } from './pit';
import { hasLostGround, landAt, PIT_IN_LAND } from './pitLand';
import { emptyBuilding, findStock, loseStock, type Trip } from './places';
import { forgetPromises, type Promises } from './promises';
import { setRaces } from './races';
import { stepRank } from './rank';
import { checkRounds, improveRounds, planRounds, roundSteps, shareRounds, turnsOnFerry } from './rounds';
import { afterFire, clearRuin, ruinsOf } from './ruins';
import { waitsForStory } from './saga';
import { answerLetter, buyStreet, payLoan, rulesOfScenario } from './scenario';
import { openShore } from './shore';
import { isMooring } from './shoreSide';
import { siteTicks, stepSites } from './sites';
import { giveUpWarHulls, stepShips } from './slip';
import { isUnneeded, setStaffOrder, shareWorkers, trouble } from './staff';
import { setOrder } from './stores';
import { stepStorm } from './storm';
import { countNow, newStory, nextCard, payDebt, startEpisode, stepStory, takePaving } from './story';
import { type Distances, followStreets, type StreetNet } from './streetNet';
import { improveStreets } from './streets';
import { theatreBack } from './theatreLand';
import { setTrade } from './trade';
import { stepTrade } from './traders';
import type {
  Beat,
  Bld,
  Field,
  FreePlay,
  Good,
  Grove,
  Kind,
  MapDef,
  Mode,
  News,
  Partner,
  PavingWay,
  Policy,
  Ruin,
  StaffGroup,
  State,
  StoreOrder,
  Trade,
  TradeOrder,
} from './types';
import { stepFight } from './war/battle';
import { isArmed } from './war/book';
import { stepWar } from './war/raids';
import { passageOf, WALL_IN_LAND, wallAt, wallsOf } from './war/wallLine';
import { refundOfWall, removeWall, stepWalls } from './war/walls';
import { openWaresOf, rulesWithWares } from './wares';
import { startStage, stepWorks } from './works';

/** What the player built or removed. */
interface Layout {
  tick: number;
  roads: number[];
  blds: string;
  beats: string;
  /** The fields round the farmhouses. */
  fields?: string;
  /** The vines and the olive trees. */
  groves?: string;
  /** Coins that the action cost. */
  spent: number;
  /** The next free number before and after it. */
  numbers: [before: number, after: number];
  reverse?: (priorRuins: readonly Ruin[]) => void;
  ruins?: number[];
  /** A house or ruin that Undo can put back keeps its name. */
  family?: number;
  /** The bridges that it built or changed, and what removing them gave before it. */
  bridges: { id: number; gave: number }[];
  /** Parts of the wall that this step built, by their number. */
  walls: number[];
  /** Buildings that this action placed. */
  added: Bld[];
  removed?: Bld;
  /** Streets that it took away. */
  lifted: number[];
  /** Time has made it final: see landAt() in pitLand.ts. */
  isFinal?: (added: number[]) => boolean;
}
/** What the player ordered: stores, trade, workers and what rests. */
interface Orders {
  /** By the id of the building. */
  stores: Record<number, Bld['orders']>;
  paused: number[];
  /** Great works for which the player asked twice the hands. */
  double: number[];
  /** When each great work is built. */
  when: Record<number, NonNullable<Bld['work']>['when']>;
  policy: Policy;
  trade?: Trade['orders'];
  staffOrder?: StaffGroup[];
  /** Who gets the free hands of the winter: see gold.ts. */
  stoneFirst?: true;
}

/** How to take one thing back. */
type Undo = Layout | { orders: string } | UndoWork;
/** Coins that come back, and if that is less than the price because it is long ago. */
export interface Back {
  coins: number;
  isLess: boolean;
  /** The tick on which he paid. */
  since: number;
  /** In the book of coins. A building, if it says nothing. */
  line?: 'works';
  /** Goods are built in. */
  goods?: boolean;
}
/** "gives" are its coins as of now, and "isOver" says that time has made it final. */
export type UndoWork = (() => unknown) & {
  gives?: () => Back;
  isOver?: () => unknown;
  /** The number of the small work that became a giant with this step. */
  grows?: number;
};

export class Town {
  state: State;

  // These follow from the state. rebuild() makes them again after each change.
  /** Building or ruin id for each tile, 0 = none. */
  buildingAt: Int32Array;
  /** Street tile -> homes with a door there. */
  homesAt = new Map<number, number[]>();
  /** Street tiles used by carts. */
  busy: Uint8Array;
  /** Homes for which a street with carts is quiet: see peace.ts. */
  peace = new Set<number>();
  /** Homes that hear the readings of the library: see library.ts. */
  readers = new Set<number>();
  /** Building id -> the way of its cart. */
  carts = new Map<number, number[]>();
  /** Known distances for each tile, as long as no change of the streets touches them. Use distancesFrom() in ground.ts. */
  distances = new Map<number, Distances>();
  /** The streets that these distances follow. Use netOf() in streetNet.ts. */
  net: StreetNet | null = null;
  /** Building id -> street tiles at its sides, until the layout changes. Use doorsOf() in ground.ts. */
  doors = new Map<number, { corner: number; tiles: number[] }>();
  /** Building id -> where its carts usually go, until the layout changes or a site is finished. Use usualPartner() in
   * places.ts. */
  partners = new Map<number, Trip | undefined>();
  /** Building id of a shop -> the homes on its rounds, until the layout changes. Use homesOf() in hawkers.ts. */
  customers = new Map<number, Bld[]>();
  /** What carts have promised, until one of them changes. Use the questions in promises.ts. */
  promises: Promises | null = null;
  /** Walker id of a cart -> the units that it set out for. Use isPorter() in porters.ts. */
  loads = new Map<number, number>();
  private byId = new Map<number, Bld>();
  private lists = new Map<string, Bld[]>();

  /** What happened since the picture last looked. */
  news: News[] = [];
  /** Grows with each change of the layout and of the orders. */
  revision = 0;
  private undoList: (Undo | Undo[])[] = [];
  /** What one drag has done so far. */
  private stroke: Undo[] | null = null;
  /** One click of the player may give several orders. */
  private isOrdering = false;

  /** "start" is a saved town, or how a new town is played. */
  constructor(map: MapDef, start?: State | Mode);
  constructor(map: MapDef, start: 'freePlay', level: Level);
  constructor(
    public map: MapDef,
    start: State | Mode = map.modes[0],
    level: Level = 'roman',
  ) {
    const tiles = map.size * map.size;
    const saved = typeof start === 'string' ? undefined : start;
    this.state = typeof start === 'string' ? newState(map, start, level) : start;
    if (saved?.cleared || saved?.levelled || saved?.freePlay?.posts) this.map = mapOfTown(map, saved);
    this.buildingAt = new Int32Array(tiles);
    this.busy = new Uint8Array(tiles);
    if (!saved) {
      this.rebuild();
      newBathGrant(this);
    } else {
      // A loaded town goes on exactly where it was: workers and errands are shared again only at their own time.
      this.fillIndexes();
      this.shareGroves();
      layCartWays(this);
    }
  }

  bld(id: number | undefined): Bld | undefined {
    return id === undefined ? undefined : this.byId.get(id);
  }
  /** All buildings of some kinds, in the order in which they were built. "name" is the same for the same kinds. */
  listOf(name: string, kinds: Kind[]): Bld[] {
    let list = this.lists.get(name);
    if (!list) {
      list = this.state.blds.filter((b) => kinds.includes(b.kind));
      this.lists.set(name, list);
    }
    return list;
  }
  /** What is different in this mode, or in this scenario. */
  get rules(): ModeRules {
    return rulesOf(this.state);
  }
  /** Goods never run out, and nothing takes time. */
  get isTest() {
    return this.state.mode === 'test';
  }
  /** Months since the start. */
  month() {
    return Math.floor(this.state.tick / MONTH);
  }

  // ---------- commands ----------
  /** Makes streets of the tiles where that is possible, as long as there is money. */
  pave(tiles: number[]): boolean {
    const free = pavedOf(this, tiles);
    if (!free.length) return false;
    this.act(() => {
      for (const tile of free) {
        if (this.state.money - STREET_COST < this.creditLimit) continue;
        this.state.roads[tile] = 1;
        this.state.money -= STREET_COST;
      }
    });
    this.rebuild(true);
    return true;
  }

  /** An aqueduct may name the tile of its spring. Without that it takes the nearest one. "front" matters only where a building is
   * longer than wide. */
  place(kind: Kind, x: number, y: number, spring?: number, front = 0): Bld | null {
    if (placeProblem(this, kind, x, y, spring, undefined, front)) return null;
    const { rounds } = BUILDINGS[kind];
    const cost = priceAt(this, kind, x, y);
    const plan = rounds ? planRounds(this, kind, x, y) : null;
    const b = newBuilding(this.state.next++, kind, x, y);
    if (front && isOblong(kind)) b.front = front;
    if (this.rules.coast && isMooring(kind)) b.roomy = true;
    if (b.work && isBrickWork(kind) && hasBrickBills(this)) b.work.brick = true;
    if (kind === 'theatre') {
      const back = theatreBack(this.map, x, y)!;
      b.theatre = { back, programme: [...FIRST_PROGRAMME] };
      // It is paid with the place, asks nothing and needs no goods. The hands come when the ground is ready.
      const [first] = theatreStages(back);
      Object.assign(b.work!, { running: true, ticksLeft: first.months * MONTH });
    }
    if (kind === 'aqueduct') b.line = aqueductLine(this, x, y, spring)!;
    b.site = siteTicks(this, kind);
    claimOre(this, b);
    if (kind === 'granary' && hasFields(this))
      b.orders = { beans: { kind: 'takes', loads: FIELDS.beanShelf } };
    this.act(
      () => {
        this.state.blds.push(b);
        this.state.money -= cost;
        if (plan?.fresh && plan.fresh.length > 1) this.newBeat(plan.fresh);
      },
      kind === 'patron' ? grantLand(this, b) : undefined,
    );
    openWaresOf(this, kind);
    openShore(this, kind);
    this.rebuild();
    return b;
  }

  /** Removes the building on this tile, or else the street. Part of the price comes back, and its goods go to
   * stores with room. */
  remove(tile: number): boolean {
    const part = crossingAt(this, tile);
    if (part) return removeCrossing(this, part.crossing);
    const wall = wallAt(this, tile);
    if (wall) return removeWall(this, wall);
    if (this.rules.water && !this.state.roads[tile] && removeDitch(this, tile)) return true;
    if (this.state.freePlay && removePieceAt(this, tile)) return true;
    if (clearField(this, tile) || clearGrove(this, [tile])) return true;
    const b = this.bld(this.buildingAt[tile]);
    if (!b && this.buildingAt[tile]) return clearRuin(this, this.buildingAt[tile]);
    if (b && this.isFixed(b)) return false;
    if (!b && (this.map.start.includes(tile) || archStreet(this).has(tile))) return false;
    if (!b && !this.state.roads[tile]) return clearGround(this, tile);
    if (b) emptyBuilding(this, b);
    const block = b?.dig && leaveBlock(this, b);
    const { levelled } = this.state;
    this.act(
      () => {
        if (!b) {
          this.state.roads[tile] = 0;
          return;
        }
        this.state.money += this.refundOf(b);
        this.state.blds = this.state.blds.filter((o) => o.id !== b.id);
        loseStock(this, b);
        leaveCut(this, b);
        // Without its work the wood grows again.
        treesReturn(this, b, false);
      },
      b && isGreat(b.kind)
        ? () => {
            clearAgain(this, b);
            setCuts(this, levelled);
          }
        : block === undefined
          ? undefined
          : () => this.takeBlockBack(b!.id, block),
      b?.family,
      () => (b ? hasLostGround(this, b) : landAt(this, tile) === 'opened'),
      b,
    );
    this.rebuild(!b);
    return true;
  }

  private refundOf({ kind, x, y, id }: Bld) {
    const refund = Math.floor(priceAt(this, kind, x, y) * (isUnneeded(this, kind) ? 1 : REFUND));
    return this.refundAfterRelief(id, refund);
  }
  /** The buildings and crossings that stood when an empty town got help have no resale value. */
  refundAfterRelief(id: number, coins: number) {
    return id < (this.state.freePlay?.restartGift?.next ?? 0) ? 0 : coins;
  }
  private takeBlockBack(id: number, place: number) {
    const yard = this.state.blds.find((b) => b.id === id);
    if (yard) takeBlockBack(this, yard, place);
  }

  /** The god of this house has moved to a greater one. The people leave an altar beside the street, and the rest of the ground is
   * free. It is the same house to everybody who knows its number: so Undo of something else never brings the temple back. */
  leaveAltar(old: Bld) {
    this.settle(old);
    const tiles = tilesOf(this, old);
    emptyBuilding(this, old);
    this.state.blds = this.state.blds.filter((b) => b !== old);
    this.rebuild();
    const places = tiles.map((tile) => xyOf(this, tile));
    const at = places.find(([x, y]) => doorsAt(this, x, y, 1).length) ?? places[0];
    this.state.blds.push(newBuilding(old.id, 'shrine', ...at));
    this.rebuild();
  }

  /** The house of the family and the old conduit stay. */
  isFixed(b: Bld) {
    return this.map.fixed.some((f) => f.kind === b.kind && f.x === b.x && f.y === b.y);
  }
  /** The lowest that the money may go when you buy something. */
  get creditLimit() {
    return this.isTest ? 0 : CREDIT;
  }

  addBeat(tiles: number[]): Beat | null {
    if (tiles.length < 2 || roundSteps(this, tiles) > ROUND_MAX_STEPS || turnsOnFerry(this, tiles))
      return null;
    const beat = this.act(() => this.newBeat(tiles));
    this.rebuild();
    return beat;
  }
  changeBeat(id: number, tiles: number[]): boolean {
    const beat = this.state.beats.find((b) => b.id === id);
    if (!beat || turnsOnFerry(this, tiles)) return false;
    this.act(() => {
      beat.tiles = tiles;
    });
    this.rebuild();
    return true;
  }
  dropBeat(id: number) {
    this.act(() => {
      this.state.beats = this.state.beats.filter((b) => b.id !== id);
    });
    this.rebuild();
  }
  private newBeat(tiles: number[]): Beat {
    const beat = { id: this.state.next++, tiles, broken: false };
    this.state.beats.push(beat);
    return beat;
  }

  /** Rounds improve by themselves, or not. */
  setAuto(on: boolean) {
    this.state.auto = on;
    if (on) improveRounds(this);
    this.rebuild();
  }

  // ---------- switches, works and the story ----------
  /** Gives some orders as one thing that the player can take back. */
  order<T>(give: () => T): T {
    if (this.isOrdering) return give();
    const before = this.ordersNow();
    this.isOrdering = true;
    const result = give();
    this.isOrdering = false;
    // The forecast looks at these numbers too, and an order changes what it finds.
    this.revision++;
    if (before === this.ordersNow()) return result;
    this.remember({ orders: before });
    rememberOrders(this, (JSON.parse(before) as Orders).trade);
    return result;
  }
  private ordersNow(): string {
    const { blds, policy, freePlay } = this.state;
    const orders: Orders = {
      stores: Object.fromEntries(blds.flatMap((b) => (b.orders ? [[b.id, b.orders]] : []))),
      paused: blds.filter((b) => b.paused).map((b) => b.id),
      double: blds.filter((b) => b.work?.double).map((b) => b.id),
      when: Object.fromEntries(blds.flatMap((b) => (b.work?.when ? [[b.id, b.work.when]] : []))),
      policy,
      trade: freePlay?.trade.orders,
      staffOrder: freePlay?.staffOrder,
      stoneFirst: freePlay?.gold?.stoneFirst,
    };
    return JSON.stringify(orders);
  }
  setPolicy(change: Partial<Policy>) {
    this.order(() => Object.assign(this.state.policy, change));
  }
  /** Free play: what a store does with a good. */
  setOrder(building: number, good: Good, order: StoreOrder) {
    this.order(() => setOrder(this, building, good, order));
  }
  /** Free play: what a partner may take or bring. Gives the reason if that is not possible. */
  setTrade(partner: Partner, good: Good, order: TradeOrder) {
    return this.order(() => setTrade(this, partner, good, order));
  }
  /** Free play: which group gets workers first. */
  setStaffOrder(groups: StaffGroup[]) {
    this.order(() => setStaffOrder(this, groups));
  }
  /** Free play: in winter free people help in the quarry first, or wash gold first. */
  setStoneFirst(on: boolean) {
    this.order(() => setStoneFirst(this, on));
  }
  /** Twice the hands at a great work, or no longer. */
  doubleHands(id: number, on: boolean) {
    const b = this.bld(id);
    if (!b?.work) return;
    this.order(() => setDouble(this, b, on));
    this.rebuild();
  }
  /** When a great work is built: in winter, first, or when hands are free. */
  buildWhen(id: number, when?: 'winter' | 'first') {
    const b = this.bld(id);
    if (!b?.work) return;
    this.order(() => setWhen(this, b, when));
    this.rebuild();
  }
  /** Which town is the guest on 1 May? */
  inviteGuests(id: number, next: Partner | 'nobody') {
    const b = this.bld(id);
    if (!b || (b.kind !== 'amphitheatre' && b.kind !== 'colosseum') || b.games?.next === next) return;
    if (next !== 'nobody' && !partnersOf(this.map).includes(next)) return;
    const before = b.games?.next;
    inviteGuests(this, b, next);
    this.remember(() => {
      const now = this.bld(id);
      // The day is over, or he chose again.
      if (!now || now.games?.next !== next) return false;
      inviteGuests(this, now, before);
      return true;
    });
  }
  /** Are there races this year? */
  holdRaces(id: number, on: boolean) {
    const b = this.bld(id);
    if (!b || (b.kind !== 'circus' && b.kind !== 'greatCircus') || on === !b.races?.off) return;
    setRaces(this, b, on);
    this.remember(() => {
      const now = this.bld(id);
      // The day is over, or he chose again.
      if (!now || on !== !now.races?.off) return false;
      setRaces(this, now, !on);
      return true;
    });
  }
  /** Stops or starts any building with workers, and any great work. */
  pause(id: number, on: boolean) {
    const b = this.bld(id);
    if (!b) return;
    this.order(() => {
      b.paused = on;
    });
    this.rebuild();
  }
  /** Begins the next stage of a great work. Gives the reason if that is not possible. */
  /** A giant begins to grow round a finished great work. */
  grow(id: number) {
    const b = this.bld(id);
    return b ? startGiant(this, b) : '';
  }
  startStage(id: number, name?: string, answer?: string) {
    return startStage(this, id, name, answer);
  }
  nextCard() {
    nextCard(this);
  }
  /** The free offer of episode 1. False if it is not there now. */
  takePaving(way: PavingWay) {
    return takePaving(this, way);
  }
  payDebt() {
    return payDebt(this);
  }
  /** A scenario: one part of the loan, the street of the lender, and an answer to the open letter. */
  payLoan() {
    return payLoan(this);
  }
  buyStreet() {
    return buyStreet(this);
  }
  answerLetter(answer?: string) {
    return answerLetter(this, answer);
  }
  countNow() {
    return countNow(this);
  }
  startEpisode(episode: number) {
    startEpisode(this, episode);
    this.undoList = [];
    this.rebuild(true);
  }

  // ---------- undo ----------
  /** Relief closes the old account. A drag in progress can still continue from here. */
  clearUndo() {
    this.undoList.length = 0;
    if (this.stroke) this.stroke.length = 0;
  }
  /** A small change can keep just its inverse, without copying every building and street. "isOver" says when time has made it final. */
  remember(undo: Undo | Undo[], isOver?: () => unknown) {
    if (isOver) Object.assign(undo, { isOver });
    if (this.stroke && !Array.isArray(undo)) {
      this.stroke.push(undo);
      return;
    }
    this.undoList.push(undo);
    if (this.undoList.length > UNDO_STEPS) this.undoList.shift();
  }
  /** All that follows until endStroke() is one thing for the player: a drag that places or removes one after the other. */
  beginStroke() {
    this.endStroke();
    this.stroke = [];
  }
  endStroke() {
    const { stroke } = this;
    this.stroke = null;
    if (stroke?.length) this.remember(stroke);
  }
  familiesInUndo(): number[] {
    return [...this.undoList, ...(this.stroke ?? [])]
      .flat()
      .flatMap((step) =>
        typeof step !== 'function' && 'family' in step && step.family !== undefined ? [step.family] : [],
      );
  }
  /** Does one thing that the player can take back. */
  act<T>(
    change: () => T,
    reverse?: Layout['reverse'],
    family?: number,
    isFinal?: Layout['isFinal'],
    removed?: Bld,
  ): T {
    const { roads, blds, beats, money } = this.state;
    const old = new Set(blds);
    const bridges = new Map(
      crossingsOf(this).map((c) => [c.id, [JSON.stringify(c), refundOfCrossing(this, c)] as const]),
    );
    const undo = {
      tick: this.state.tick,
      roads: [...roads],
      blds: JSON.stringify(blds),
      ruins: this.state.freePlay?.ruins?.map((r) => r.id),
      beats: JSON.stringify(beats),
      fields: hasFields(this) ? JSON.stringify(this.state.freePlay!.fields) : undefined,
      groves: this.state.freePlay?.groves && JSON.stringify(this.state.freePlay.groves),
      spent: 0,
      numbers: [this.state.next, this.state.next] as [number, number],
      reverse,
      family,
      isFinal,
      removed,
      bridges: [] as Layout['bridges'],
      walls: [] as number[],
      added: [] as Bld[],
      lifted: [] as number[],
    };
    this.remember(undo);
    const parts = new Set(wallsOf(this).map(({ id }) => id));
    const result = change();
    undo.spent = money - this.state.money;
    undo.added = this.state.blds.filter((b) => !old.has(b));
    undo.lifted = undo.roads.flatMap((level, tile) => (level && !this.state.roads[tile] ? [tile] : []));
    undo.walls = wallsOf(this).flatMap(({ id }) => (parts.has(id) ? [] : [id]));
    undo.bridges = crossingsOf(this)
      .filter((c) => bridges.get(c.id)?.[0] !== JSON.stringify(c))
      .map(({ id }) => ({ id, gave: bridges.get(id)?.[1] ?? 0 }));
    // A new building took its number just before this.
    undo.numbers = [Math.min(undo.numbers[0], ...undo.added.map(({ id }) => id)), this.state.next];
    note(this, 'building', -undo.spent);
    return result;
  }
  /** So long ago that Undo gives what removing gives, and no goods. The stories and the scenarios keep the rule with which they were
   * written. */
  isLate(since: number) {
    const { tick, freePlay } = this.state;
    return !!freePlay && !freePlay.scenario && tick - since >= UNDO_FULL_MONTHS * MONTH;
  }
  /** What Undo gives back for something that cost so many coins on this tick. "removed" are the coins for taking it down now, and "had"
   * those that he got for a part of it already. */
  backFor(since: number, spent: number, removed: () => number, had = () => 0): Back {
    if (spent <= 0 || !this.isLate(since)) return { coins: spent - had(), isLess: false, since };
    return { coins: Math.min(spent, removed()), isLess: true, since };
  }
  /** The coins of one step. Undo pays them, and its button says them. */
  private backOf({ tick, spent, added, bridges, walls }: Layout): Back {
    const coinsOf = (list: Bld[]) => list.reduce((sum, b) => sum + this.refundOf(b), 0);
    const isOfWood = crossingsOf(this).some(
      (c) => c.kind !== 'ferry' && bridges.some(({ id }) => id === c.id),
    );
    const back = this.backFor(
      tick,
      spent,
      () => {
        const there = added.flatMap(({ id }) => this.byId.get(id) ?? []);
        // A new bridge, or one of stone in the place of timber.
        const more = bridges.map(({ id, gave }) => {
          const now = crossingsOf(this).find((c) => c.id === id);
          return now ? refundOfCrossing(this, now) - gave : 0;
        });
        const parts = wallsOf(this).filter(({ id }) => walls.includes(id));
        return (
          coinsOf(there) +
          more.reduce((sum, coins) => sum + Math.max(0, coins), 0) +
          parts.reduce((sum, w) => sum + refundOfWall(w), 0)
        );
      },
      // What he pulled down before the men cut there gave him some coins already.
      () => coinsOf(added.filter((b) => !this.byId.has(b.id) && hasLostGround(this, b))),
    );
    return { ...back, goods: isOfWood };
  }
  /** The coins of the next Undo, if it gives less than the price by now. What time has made final is passed over, as Undo does. */
  get undoGives(): number | undefined {
    const back = this.nextBack();
    if (!back.some((one) => one.isLess)) return undefined;
    // The last piece of a drag goes first. The forum has given its part of some of these coins already.
    let [sum, closed] = [0, 0];
    for (const { coins, since, line } of back.reverse()) {
      const { part, owed } = bidsOwed(this, line ?? 'building', coins, line ? undefined : since, closed);
      sum += coins - owed;
      closed += part;
    }
    return sum;
  }
  /** The next Undo is late, and wood, stone or plates are in what it takes away. They do not come back. */
  get undoLoses() {
    return this.nextBack().some((one) => one.isLess && one.goods);
  }
  private nextBack(): Back[] {
    const steps = [...this.undoList, ...(this.stroke?.length ? [this.stroke] : [])];
    for (let at = steps.length - 1; at >= 0; at--) {
      const pieces = [steps[at]].flat().filter((one) => !this.isOver(one));
      if (!pieces.length) continue;
      return pieces.flatMap((one) => {
        if (typeof one === 'function') return one.gives?.() ?? [];
        return 'orders' in one ? [] : this.backOf(one);
      });
    }
    return [];
  }
  get canUndo() {
    return !this.fights && (this.undoList.length > 0 || !!this.stroke?.length);
  }
  /** The calendar stands still, and nothing on the map may change. */
  private get fights() {
    return !!this.state.freePlay?.war?.fight;
  }
  /** Takes back the last thing that the player did. True if that changed what stands on the map. Time does not go back:
   * buildings that still exist keep their present state. */
  undo(): boolean {
    this.endStroke();
    this.lastUndo = { skipped: 0, took: false };
    return !this.fights && this.undoLast();
  }
  /** What the last Undo did: it skipped so many steps that time has made final, and then took one back, if there was one. Only
   * the town knows what is final, so whoever keeps a list beside it asks here and does not guess. */
  lastUndo = { skipped: 0, took: false };
  /** The giant that stands now where something else stood. Undo never goes back behind that. */
  undoEnds?: Kind;
  /** The step that began this giant is final, and all before it. Steps after it can still be taken back. */
  settleGrowth({ id, kind }: Bld) {
    this.settleThrough((one) => typeof one === 'function' && one.grows === id);
    this.undoEnds = kind;
  }
  /** Time has made it final: Undo passes over it, and takes the step before it. */
  private isOver(one: Undo): boolean {
    if (typeof one === 'function') return !!one.isOver?.();
    if ('orders' in one) return false;
    const { removed, lifted } = one;
    return (
      !!one.isFinal?.(one.added.map(({ id }) => id)) ||
      isTaken(this, lifted) ||
      (!!removed && isTaken(this, tilesOf(this, removed), removed.id))
    );
  }
  /** What bought this building is spent for good, so nobody can go back behind the step that placed it. Steps after it can still be
   * taken back. */
  settle(b: Bld) {
    this.settleThrough(
      (one) => typeof one !== 'function' && 'added' in one && one.added.some(({ id }) => id === b.id),
    );
  }
  /** A town event can make a removal final. Later orders and building work can still be undone. */
  settleRemovals(affected: (b: Bld) => boolean) {
    const isIt = (one: Undo) =>
      typeof one !== 'function' && 'removed' in one && !!one.removed && affected(one.removed);
    if (this.stroke?.some(isIt)) return this.clearUndo();
    this.settleThrough(isIt);
  }
  private settleThrough(isIt: (one: Undo) => boolean) {
    for (let at = this.undoList.length - 1; at >= 0; at--)
      if ([this.undoList[at]].flat().some(isIt)) {
        this.undoList.splice(0, at + 1);
        return;
      }
  }
  private undoLast(): boolean {
    const last = this.undoList.pop();
    if (!last) return false;
    // The last piece of a stroke goes first.
    const pieces = Array.isArray(last) ? last.reverse() : [last];
    // What time has made final leaves nothing to take back. Only if that is all of it, the step before it is meant.
    const back = pieces.map((one) => {
      if (this.isOver(one)) return 'final';
      return typeof one === 'function' ? one() !== false || 'final' : this.takeBack(one);
    });
    if (back.every((one) => one === 'final')) {
      this.lastUndo.skipped++;
      return this.undoLast();
    }
    this.lastUndo.took = true;
    return back.includes(true);
  }
  private takeBack(last: Exclude<Undo, () => unknown>): boolean {
    if ('orders' in last) {
      this.orderAgain(JSON.parse(last.orders));
      return false;
    }
    const spent = this.backOf(last).coins;
    returnBids(this, 'building', spent, last.tick);
    this.state.money += spent;
    note(this, 'building', spent);
    // A rebuilt store may have burnt again. Its remaining stone belongs to the old ruin.
    const priorRuins = this.state.freePlay?.ruins;
    const before = afterFire(this, JSON.parse(last.blds) as Bld[], last.ruins);
    // An older step knows more than it took away itself. So what stands now, and goes on standing, keeps its ground here too.
    const walls = wallsOf(this).filter(({ id }) => !last.walls.includes(id));
    const stays = new Set([...before, ...ruinsOf(this), ...walls].map(({ id }) => id));
    const isHeld = (tile: number, id?: number) => {
      const own = standsAt(this, tile);
      return stays.has(own) && own !== id;
    };
    const saved = before.filter(
      (b) =>
        this.byId.has(b.id) ||
        (!hasLostGround(this, b) && !tilesOf(this, b).some((tile) => isHeld(tile, b.id))),
    );
    // A street that became better stays better.
    this.state.roads = last.roads.map((level, tile) => {
      const now = this.state.roads[tile];
      return level && (now || !isHeld(tile)) ? Math.max(level, now) : 0;
    });
    // The street that lay on a tile of the pit stays away too.
    for (const tile of Object.keys(this.state.freePlay?.pit?.floors ?? {}))
      this.state.roads[Number(tile)] = 0;
    for (const b of this.state.blds) {
      if (saved.some((o) => o.id === b.id)) continue;
      // The ground of a great work becomes a wood again, as when he removes it. Its hill was cut in the picture only, and is whole again.
      treesReturn(this, b, false);
      emptyBuilding(this, b);
      leaveBlock(this, b);
      loseStock(this, b);
    }
    for (const b of saved)
      if (!this.byId.has(b.id)) {
        if (this.rules.water) ageBasket(b, this.month() - Math.floor(last.tick / MONTH));
        findStock(this, b);
        passPress(this, b, last.tick);
      }
    this.state.blds = saved.map((b) => this.byId.get(b.id) ?? b);
    for (const b of saved) if (!this.byId.has(b.id)) forgetOldTile(this, b);
    this.state.beats = JSON.parse(last.beats);
    if (last.fields) this.fieldsAgain(JSON.parse(last.fields), last.tick, isHeld);
    this.grovesAgain(last.groves, last.tick, isHeld);
    last.reverse?.(priorRuins ?? []);
    this.rebuild(true);
    // A yard that comes back in peace has no ship of war on its stocks.
    if (!isArmed(this)) giveUpWarHulls(this);
    // Nobody saw it standing. So the next building gets the same number as if it had never been there, and the town goes the same way.
    const [first, after] = last.numbers;
    if (this.state.tick === last.tick && this.state.next === after) this.state.next = first;
    return true;
  }
  /** The fields lie as before, each with its house. Those that are there still go on growing. */
  private fieldsAgain(before: Record<number, Field>, since: number, isHeld: (tile: number) => boolean) {
    const { freePlay } = this.state;
    const now = freePlay!.fields!;
    freePlay!.fields = Object.fromEntries(
      Object.entries(before)
        .filter(([tile]) => landAt(this, Number(tile)) !== 'opened' && !isHeld(Number(tile)))
        .map(([tile, old]) => {
          const field = now[Number(tile)];
          return [
            tile,
            field?.crop === old.crop ? { ...field, farm: old.farm } : passMonths(this, old, since),
          ];
        }),
    );
  }
  /** The plants stand as before. Those that are there still went on growing and being picked. One that was gone since this tick
   * comes back as old as it was then. */
  private grovesAgain(text: string | undefined, since: number, isHeld: (tile: number) => boolean) {
    const { freePlay } = this.state;
    if (!freePlay) return;
    const now = freePlay.groves ?? {};
    if (!text) {
      delete freePlay.groves;
      return;
    }
    const gone = this.month() - Math.floor(since / MONTH);
    const before = JSON.parse(text) as Record<number, Grove>;
    freePlay.groves = Object.fromEntries(
      Object.entries(before)
        .filter(([tile]) => now[Number(tile)] || !isHeld(Number(tile)))
        .map(([tile, old]) => {
          const grove = now[Number(tile)];
          // Undo goes back one act at a time. So what stands here now is what stood here after that act: the same plant, also when an
          // Undo before this one brought it back a few months younger.
          if (grove?.plant === old.plant) return [tile, { ...grove, press: old.press }];
          const back = { ...old, since: old.since + gone };
          // It was picked in a season that is over now, or in one from before it was planted, so to say.
          if (back.picked !== undefined && back.picked < back.since) delete back.picked;
          return [tile, back];
        }),
    );
  }
  private orderAgain({ stores, paused, double, when, policy, trade, staffOrder, stoneFirst }: Orders) {
    const { blds, freePlay } = this.state;
    setStoneFirst(this, !!stoneFirst);
    this.state.policy = policy;
    for (const b of blds) {
      b.paused = paused.includes(b.id);
      if (b.work) setDouble(this, b, double.includes(b.id));
      setWhen(this, b, when[b.id]);
      const orders = stores[b.id];
      if (orders) b.orders = orders;
      else delete b.orders;
    }
    if (freePlay && trade && staffOrder) {
      const before = freePlay.trade.orders;
      // Undo may go back past a bargain that has become final. It cannot reopen a grain sale.
      if (currentDeal(this))
        for (const orders of Object.values(trade)) if (orders.grain?.kind === 'sell') delete orders.grain;
      // Who joined after that day keeps his orders.
      freePlay.trade.orders = { ...before, ...trade };
      rememberOrders(this, before);
      freePlay.staffOrder = staffOrder;
    }
    this.rebuild();
  }

  // ---------- what follows from the layout ----------
  /** Call this after each change of the layout. "streets" = a street changed, so some distances are new. */
  rebuild(streets = false) {
    this.revision++;
    if (streets) syncDecks(this);
    if (streets) followStreets(this);
    this.fillIndexes();
    shareFields(this);
    this.shareGroves();
    shareLand(this);
    checkRounds(this);
    shareRounds(this);
    layCartWays(this);
    sendHomeLostWalkers(this);
    rollBlocks(this);
    this.share();
  }
  /** A building burnt. Its ruin keeps the tiles, so no street, distance or other door changed: this is much quicker than
   * rebuild(), and gives the same town. */
  forgetBuilding(b: Bld) {
    this.revision++;
    this.byId.delete(b.id);
    this.lists.clear();
    this.customers.clear();
    forgetPromises(this);
    for (const tile of doorsOf(this, b)) {
      const homes = this.homesAt.get(tile);
      if (!homes?.includes(b.id)) continue;
      if (homes.length === 1) this.homesAt.delete(tile);
      else homes.splice(homes.indexOf(b.id), 1);
    }
    this.doors.delete(b.id);
    // Its plants look for another press.
    if (isPress(b)) this.shareGroves();
  }
  private shareGroves() {
    shareGroves(this, (tile) => isGroveGone(this, tile));
  }
  private fillIndexes() {
    this.byId.clear();
    this.lists.clear();
    this.doors.clear();
    this.partners.clear();
    this.customers.clear();
    forgetPromises(this);
    this.buildingAt.fill(0);
    for (const tile of Object.keys(this.state.freePlay?.pit?.floors ?? {}))
      this.buildingAt[Number(tile)] = PIT_IN_LAND;
    for (const w of wallsOf(this))
      for (const tile of w.tiles) if (tile !== passageOf(w)) this.buildingAt[tile] = WALL_IN_LAND;
    for (const tile of rockTiles(this).keys()) this.buildingAt[tile] = PIT_IN_LAND;
    for (const r of ruinsOf(this)) for (const tile of tilesOf(this, r)) this.buildingAt[tile] = r.id;
    this.homesAt.clear();
    for (const b of this.state.blds) {
      this.byId.set(b.id, b);
      // Below the arch the street goes on: there is no building on it.
      for (const tile of tilesOf(this, b))
        if (b.kind !== 'greatArch' || !this.state.roads[tile]) this.buildingAt[tile] = b.id;
    }
    for (const b of this.state.blds) {
      if (b.kind !== 'plot') continue;
      for (const door of new Set(doorsOf(this, b))) {
        const homes = this.homesAt.get(door);
        if (homes) homes.push(b.id);
        else this.homesAt.set(door, [b.id]);
      }
    }
  }
  /** Staff first, then who walks to which place. */
  private share() {
    shareWorkers(this);
    shareErrands(this);
  }

  // ---------- time ----------
  /** One tick. Nothing moves while an opening card is open. */
  step() {
    const state = this.state;
    if ((state.story ?? state.freePlay ?? NO_CARDS).card >= 0) return;
    // Somebody waits for an answer.
    if (state.freePlay?.scenario?.letter || state.freePlay?.saga?.book.letter) return;
    // The next episode begins in this month.
    if (state.freePlay?.saga && waitsForStory(this)) return;
    // While two sides stand in a field the calendar stands still.
    if (state.freePlay?.war?.fight) {
      stepFight(this);
      return;
    }
    const tick = ++state.tick % MONTH;
    countWork(this);
    if (tick === 0 && this.rules.fire) stepFire(this);
    if (tick === SCHEDULE.taxes) {
      stepRank(this);
      closeMonth(this);
      improveStreets(this);
      if (state.auto && improveRounds(this)) this.rebuild();
    }
    stepSites(this);
    if (tick % SCHEDULE.shareEvery === SCHEDULE.shareAt) this.share();
    for (const b of state.blds) {
      if (b.kind === 'elite') stepElite(this, b, tick);
      else if (b.kind !== 'plot') this.stepBuilding(b, tick);
      else if (b.live) stepHome(this, b, tick);
      else inviteFamily(this, b, tick);
    }
    if (tick % SCHEDULE.errandEvery === 0) sendErrand(this);
    if (tick === WEATHER_AT) stepFlood(this);
    stepStorm(this, tick);
    if (tick === SCHEDULE.feast) sendFeast(this);
    stepGoods(this, tick);
    stepGods(this, tick);
    stepFarms(this, tick);
    stepLand(this, tick);
    stepFields(this, tick);
    stepGroves(this, tick);
    stepTrade(this, tick);
    stepWorks(this, tick);
    stepWalls(this);
    stepWar(this, tick);
    stepShips(this, tick);
    stepPedlar(this, tick);
    stepWalkers(this);
    stepStory(this, tick);
    // Most maps have no such goal, and then nobody has to count the whole town in each tick.
    const { comfortGoal } = this.map;
    if (!state.won && comfortGoal < Number.POSITIVE_INFINITY && comfortablePeople(this) >= comfortGoal)
      state.won = state.tick;
  }
  /** Twice a month a building may send people out. Each building has its own moment. */
  private stepBuilding(b: Bld, tick: number) {
    const { halfMonth, leaveAt, leaveSpread } = SCHEDULE;
    if (tick % halfMonth !== leaveAt + ((b.id * 13) % leaveSpread) || trouble(this, b)) return;
    const firstHalf = tick < halfMonth;
    const { rounds, fetch } = BUILDINGS[b.kind];
    if (rounds && firstHalf) sendRound(this, b, this.month());
    if (fetch || firstHalf) sendCart(this, b);
  }
}

/** The rules of its mode and of its first day, and the goods that it met since then. */
export function rulesOf(state: Pick<State, 'mode' | 'freePlay'>): ModeRules {
  return rulesWithWares(firstRulesOf(state), state.freePlay?.wares);
}
function firstRulesOf({ mode, freePlay }: Pick<State, 'mode' | 'freePlay'>): ModeRules {
  if (freePlay?.scenario) return rulesOfScenario(freePlay.scenario.id);
  return freePlay ? rulesOfAge(openRules(mode, freePlay), freePlay) : MODES[mode];
}
function openRules(mode: Mode, freePlay: FreePlay): ModeRules {
  // A town keeps the land that it was begun with: farmhouses and ditches come only with a new town.
  if (!MODES.freePlay.fields) return MODES[mode];
  if (!freePlay.fields) return OLD_FREE_PLAY;
  if (!MODES.freePlay.barley) return MODES.freePlay;
  if (!freePlay.barley) return NO_BARLEY;
  // A good more, once its own bronze is out.
  if (MODES.freePlay.silver && freePlay.silver && freePlay.coin?.state === 'struck')
    return hasBrewer(freePlay) ? WITH_BEER_AND_SILVER : WITH_SILVER;
  return hasBrewer(freePlay) ? WITH_BEER : MODES.freePlay;
}

/** The test maps have none. */
const NO_CARDS = { card: -1 };

/** A finished building without goods, people or workers. */
export function newBuilding(id: number, kind: Kind, x: number, y: number): Bld {
  const b: Bld = {
    id,
    kind,
    x,
    y,
    live: kind !== 'plot',
    q: 0,
    floors: 0,
    bad: 0,
    got: { food: 0, bread: 0, goods: 0, yard: 0, watch: 0 },
    at: {},
    staffed: false,
    beats: [],
    site: 0,
    paused: false,
    stock: {},
    calm: 0,
    hungry: 0,
    change: 0,
  };
  if (kind === 'elite') b.house = newHouse();
  if (kind === 'farm') b.crop = { grown: 0, cut: 0, hands: 0 };
  if (
    kind === 'conduit' ||
    kind === 'temple' ||
    kind === 'aqueduct' ||
    kind === 'marketHall' ||
    kind === 'theatre' ||
    ARMS_SHOPS.includes(kind) ||
    kind === 'slip' ||
    isPostKind(kind) ||
    isGod(kind) ||
    isGreat(kind)
  )
    b.work = { done: 0, running: false, ticksLeft: 0, got: {} };
  if (isGod(kind)) b.god = { whole: false };
  return b;
}

function newState(map: MapDef, mode: Mode, level: Level): State {
  const roads = new Array(map.size * map.size).fill(0);
  for (const tile of map.start) roads[tile] = 1;
  const blds = map.fixed.map(({ kind, x, y }, i) => newBuilding(i + 1, kind, x, y));
  const start = mode === 'freePlay' ? { ...FREE_PLAY_START, coins: LEVELS[level].coins } : EPISODES[1].start;
  const family = blds.find((b) => b.kind === 'family');
  if (family) family.stock.grain = start.grainLoads * LOAD;
  return {
    mode,
    map: map.key,
    tick: 0,
    money: mode === 'test' ? START_MONEY : start.coins,
    roads,
    blds,
    beats: [],
    walkers: [],
    next: blds.length + 1,
    seed: 7,
    won: 0,
    auto: false,
    policy: { ...EPISODES[1].start.policy },
    flows: Object.fromEntries(GOODS.map((good) => [good, newFlow()])) as State['flows'],
    story: mode === 'story' ? newStory(1, 0) : null,
    freePlay: mode === 'freePlay' ? newFreePlay(map, level) : null,
  };
}
/** Nothing made and nothing used in the last 12 months. */
export const newFlow = () => ({ made: new Array(12).fill(0), used: new Array(12).fill(0) });

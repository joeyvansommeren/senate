// A player who does what a sensible beginner does: he reads the guide, does one thing, waits a few seconds, and
// looks what the panels say. He uses only the commands of the town and the questions that the panels ask too.
import { BUILDINGS } from '../../src/data/buildings';
import { FARM, LOAD } from '../../src/data/goods';
import { MAX_FLOORS, PEOPLE_PER_FLOOR, WORKERS_PER_FLOOR } from '../../src/data/homes';
import { ARRETIUM } from '../../src/data/maps/arretium';
import { STREET_COST } from '../../src/data/rules';
import { today } from '../../src/sim/calendar';
import { fullPlace } from '../../src/sim/errands';
import { forecast, isHarvest } from '../../src/sim/farms';
import { foodMonths, waiting } from '../../src/sim/goods';
import { doorsOf } from '../../src/sim/ground';
import { countPeople, missingNeeds } from '../../src/sim/homes';
import { betterRound } from '../../src/sim/rounds';
import { countJobs, countWorkers } from '../../src/sim/staff';
import { guide, sawForecast, tools } from '../../src/sim/story';
import { Town } from '../../src/sim/town';
import type { Bld, Good, Kind } from '../../src/sim/types';
import { conduitRuns, stagesOf } from '../../src/sim/works';
import type { Plan } from './plans';
import { findSpot, findWell, kinds, line, placeTiles, type Spot, streetTo, withoutRound } from './spots';

/** While the guide is at one of these steps there is time for the great works. */
const WORK_STEPS = ['plates', 'harvest', 'conduit', 'decent', 'temple', 'roof', 'count'];

/** What makes one player different from another. */
export interface Habits {
  /** Ticks between two actions. 100 ticks are 5 seconds. */
  pause: number;
  /** Coins that he keeps in hand when he buys something that the guide did not ask for. */
  reserve: number;
  /** When he pays the old master. */
  debt: 'firstDay' | 'whenSafe' | 'never';
  secondKiln: boolean;
  /** He looks at the food, buys grain and builds farms. */
  mindsFood: boolean;
  /** People that he wants in each episode. */
  people: [number, number];
  harvest: 'help' | 'work' | 'forecast';
  /** In June and July pit, forester and bakery rest: the store is full, and the fields get their hands. */
  prepares: boolean;
  /** He begins the works of episode 2. */
  buildsWorks: boolean;
  /** He builds a farm or a workshop only when the guide says so, like the player of docs/review/06-first-play.md. */
  byGuide: boolean;
  /** He builds these before he does what the guide says. */
  before: Kind[];
}
export const SENSIBLE: Habits = {
  pause: 100,
  reserve: 150,
  debt: 'whenSafe',
  secondKiln: true,
  mindsFood: true,
  people: [160, 320],
  harvest: 'forecast',
  prepares: false,
  buildsWorks: true,
  byGuide: false,
  before: [],
};

/** Two floors. */
const PEOPLE_IN_PLAIN = 20;
const KILNS_FOR_ONE_PIT = 3;
/** A second clay pit and three more kilns. */
const SECOND_YARD_HANDS = 38;
const KILN_ON_CREDIT = -250;
const SAFE_AFTER_DEBT = 0;
/** For what the guide asks he uses a little credit. */
const CREDIT_FOR_GUIDE = -150;
/** With fields for so many times his people he does not buy another one. */
const FIELDS_TO_SPARE = 1.5;
/** He places so many plots with one drag. */
const PLOTS_AT_ONCE = 3;

export class Player {
  habits: Habits;
  /** Streets of the plan that he has not drawn yet. */
  private streets: Spot[][];
  private first = true;
  /** What he did last, for the diary. */
  did = '';

  constructor(
    public t: Town,
    public plan: Plan,
    habits: Partial<Habits> = {},
  ) {
    this.habits = { ...SENSIBLE, ...habits };
    this.streets = [...plan.more];
  }

  /** From now on he plays another way. */
  change(habits: Partial<Habits>) {
    Object.assign(this.habits, habits);
  }
  /** One look at the screen and at most one action. */
  act() {
    this.did = '';
    const { story } = this.t.state;
    if (!story || story.ended || story.ruined) return;
    if (story.card >= 0) {
      this.t.nextCard();
      return;
    }
    if (this.first && this.habits.debt === 'firstDay') this.note('pay', !this.t.payDebt());
    this.first = false;
    this.payWhenSafe();
    this.did ||= this.care() || this.follow() || this.grow();
  }
  private note(what: string, done: unknown) {
    if (done) this.did = what;
    return done ? what : '';
  }

  // ---------- numbers on the screen ----------
  private get money() {
    return this.t.state.money;
  }
  private get free() {
    return countWorkers(this.t) - countJobs(this.t);
  }
  private can(tool: Kind) {
    return tools(this.t).includes(tool);
  }
  private get episode() {
    return this.t.state.story!.episode;
  }

  // ---------- doing ----------
  /** Buys one building, or first the street that it needs. */
  build(kind: Kind, reserve = this.habits.reserve): string {
    if (!this.can(kind) || this.money - BUILDINGS[kind].cost < reserve) return '';
    if (kinds(this.t, kind).some((b) => b.site)) return '';
    const spot = findSpot(this.t, this.plan, kind);
    if (!spot) return kind === 'plot' ? this.openStreet() : '';
    return this.note(kind, this.t.place(kind, ...spot));
  }
  /** Draws a line. Homes in the way make him look for another one. */
  street(corners: Spot[], name = 'street'): string {
    const tiles = line(this.t, corners);
    const cost = tiles.filter((tile) => !this.t.state.roads[tile]).length * STREET_COST;
    return this.money - cost < 0 ? '' : this.note(name, this.t.pave(tiles));
  }
  private openStreet(): string {
    while (this.streets.length) {
      const drawn = this.street(this.streets.shift()!);
      if (drawn) return drawn;
    }
    return '';
  }
  private plots(count = PLOTS_AT_ONCE): string {
    let placed = 0;
    while (placed < count) {
      if (this.build('plot', Math.min(60, this.habits.reserve)) !== 'plot') break;
      placed++;
    }
    return placed ? 'plot' : this.did;
  }

  // ---------- what goes wrong ----------
  private care(): string {
    const { t, habits } = this;
    const homes = kinds(t, 'plot');
    if (!homes.length) return '';
    if (homes.filter((home) => home.at.water === undefined).length > 1) {
      const water = (conduitRuns(t) && this.build('fountain', 0)) || this.build('well', 0);
      if (water) return water;
    }
    // "No new floor: the well is full."
    const stuck = homes.filter((home) => {
      const full = home.floors < MAX_FLOORS[home.q] && home.q > 0 && fullPlace(t, home);
      return full && full.kind === 'well';
    });
    if (stuck.length > 1 && this.money > this.habits.reserve && !conduitRuns(t)) {
      const spot = findWell(t, this.plan, stuck);
      if (spot) return this.note('well', t.place('well', ...spot));
    }
    if (habits.mindsFood && kinds(t, 'food').length && withoutRound(t, 'food').some((home) => home.live)) {
      const better = this.improveRound() || this.build('food', CREDIT_FOR_GUIDE);
      if (better) return better;
    }
    if (habits.prepares && this.episode === 2)
      for (const b of kinds(t, 'claypit', 'forester', 'bakery')) {
        const rests = isHarvest(today(t).month);
        if (b.paused !== rests) t.pause(b.id, rests);
      }
    if (habits.mindsFood) {
      const food = foodMonths(t);
      // "The ledger says how much grain the merchant may sell us."
      const wanted = this.episode === 1 ? 6 : 9;
      if (food < 4 && t.state.policy.buyBelow < wanted) t.setPolicy({ buyBelow: wanted });
    }
    return '';
  }
  private improveRound(): string {
    for (const beat of this.t.state.beats) {
      const better = betterRound(this.t, beat);
      if (!better) continue;
      this.t.changeBeat(beat.id, better);
      return 'round';
    }
    return '';
  }
  private payWhenSafe() {
    const { debt } = this.t.state.story!;
    if (this.habits.debt !== 'whenSafe' || !debt || !this.t.state.story!.delivered) return;
    const isLast = debt.due - this.t.month() <= 2;
    if (this.money >= debt.coins + (isLast ? 0 : SAFE_AFTER_DEBT)) this.note('pay', !this.t.payDebt());
  }

  // ---------- the guide ----------
  private follow(): string {
    const { t, habits } = this;
    for (const kind of habits.before) if (!kinds(t, kind).length && this.build(kind, 0)) return kind;
    const step = guide(t);
    if (!step) return '';
    switch (step.id) {
      case 'street':
        return this.street(this.plan.first) || this.link(placeTiles(t, kinds(t, 'family')[0]));
      case 'clay':
      case 'wood':
        if (!step.tool) return '';
        return this.street(this.plan.hill) || this.guided(step.tool as Kind);
      case 'ford':
        return this.street(this.plan.ford) || this.link([t.map.places.fields!]);
      case 'families':
        return this.plots(4);
      case 'grow':
        // "Place more plots, with water and food."
        return step.tool === 'plot' && kinds(this.t, 'plot').every((home) => home.live) ? this.plots(2) : '';
      case 'ready':
        return this.note('count', t.countNow());
      case 'plates':
      case 'count':
        return '';
      case 'farms':
      case 'granary':
        return habits.mindsFood && step.tool ? this.guided(step.tool as Kind) : '';
      case 'harvest':
        return this.chooseHarvest();
      case 'conduit':
      case 'temple':
      case 'roof':
        if (habits.byGuide) this.lendHands();
        if (habits.byGuide && step.tool && step.tool !== 'street' && step.tool !== 'temple')
          return this.guided(step.tool as Kind);
        return this.work();
      default:
        return step.tool && step.tool !== 'street' && step.tool !== 'round'
          ? this.guided(step.tool as Kind)
          : '';
    }
  }
  private link(tiles: number[]) {
    return this.note('street', this.t.pave(streetTo(this.t, tiles)));
  }
  /** The guide offers this tool. He takes it if there is money. */
  private guided(kind: Kind): string {
    if (kind === 'plot')
      return !this.habits.byGuide || kinds(this.t, 'plot').every((home) => home.live) ? this.plots() : '';
    // Without the only store or shop nothing works, so he uses all his credit.
    const isVital = !kinds(this.t, kind).length && this.t.state.story!.seen.includes(`step-${kind}`);
    const built = this.build(kind, isVital ? this.t.creditLimit : CREDIT_FOR_GUIDE);
    // "Place another farm on the farmland." First a street must lead there.
    const needsStreet = kind === 'farm' && !findSpot(this.t, this.plan, kind);
    return built || (needsStreet ? this.street(this.plan.fields, 'field street') : '');
  }

  private chooseHarvest(): string {
    const { t, habits } = this;
    if (today(t).month !== 6) return '';
    sawForecast(t);
    if (habits.harvest !== 'forecast') t.setPolicy({ harvest: habits.harvest });
    else {
      const { help, work } = forecast(t);
      // He takes the plates only if the bread does not suffer much.
      t.setPolicy({ harvest: work.pisae > help.pisae && work.months > help.months - 1 ? 'work' : 'help' });
    }
    return 'harvest';
  }

  /** The conduit first, then the temple, one stage at a time and never without money. */
  work(): string {
    const { t, habits } = this;
    if (!habits.buildsWorks) return '';
    const conduit = kinds(t, 'conduit')[0];
    // "Draw a street to it. The builders come with carts."
    if (guide(t)!.id === 'conduit' && guide(t)!.tool === 'street' && this.hasStreetAt(conduit))
      return this.link(placeTiles(t, conduit));
    if (conduit.work!.done < 2) {
      if (!this.hasStreetAt(conduit))
        return this.street(this.plan.conduit, 'conduit street') || this.link(placeTiles(t, conduit));
      if (!conduit.work!.running) return this.stage(conduit.id);
      return '';
    }
    const temple = kinds(t, 'temple')[0];
    if (!temple) return this.build('temple', 0);
    return temple.work!.running || temple.site ? '' : this.stage(temple.id);
  }
  /** "This stage needs 10 hands. Pause a workshop until it stands." The newest kiln rests. */
  private lendHands() {
    const kilns = kinds(this.t, 'kiln');
    const work = kinds(this.t, 'conduit', 'temple').find((b) => b.work!.running);
    for (const kiln of kilns) {
      const rests = !!work && kiln === kilns.at(-1) && (kiln.paused || guide(this.t)!.task.includes('Pause'));
      if (kiln.paused !== rests) this.t.pause(kiln.id, rests);
    }
  }
  private hasStreetAt(b: Bld) {
    return doorsOf(this.t, b).length > 0;
  }
  private stage(id: number): string {
    const b = this.t.bld(id)!;
    const next = stagesOf(this.t, b)[b.work!.done];
    if (!next || this.money - next.coins < this.habits.reserve) return '';
    return this.note(`${b.kind}: ${next.id}`, !this.t.startStage(id, 'families'));
  }

  // ---------- more of the same ----------
  private grow(): string {
    const { t, habits, episode } = this;
    const story = t.state.story!;
    if (episode === 1 && guide(t)?.id !== 'grow') return '';
    return (
      (!habits.byGuide && this.helpWorks()) ||
      this.growHomes(habits.people[episode - 1]) ||
      this.growKilns() ||
      (episode === 2 ? this.growTwo(story.goals.food === 'done') : '')
    );
  }
  /** "Waits for 4 loads of wood", says the panel, and the store is empty. */
  private lacks(good: Good) {
    const { t } = this;
    const waits = kinds(t, 'conduit', 'temple').some(
      (b) => b.work!.running && waiting(t, b).toLowerCase().includes(good),
    );
    return waits && this.inStore(good) < LOAD;
  }
  private inStore(good: Good) {
    return kinds(this.t, 'store').reduce((sum, b) => sum + (b.stock[good] ?? 0), 0);
  }
  /** One more maker of what a great work lacks, and the newest kiln rests. */
  private helpWorks(): string {
    const { t } = this;
    const wood = this.lacks('wood');
    const clay = this.lacks('clay');
    const kilns = kinds(t, 'kiln');
    for (const kiln of kilns) {
      const rests = (wood || clay) && kiln === kilns.at(-1);
      if (kiln.paused !== rests) t.pause(kiln.id, rests);
    }
    if (wood && kinds(t, 'forester').length < 2) return this.build('forester');
    return clay && kinds(t, 'claypit').length < 2 ? this.build('claypit') : '';
  }
  /** More plots, until there are enough people and enough hands. */
  private growHomes(people: number): string {
    const { t, habits } = this;
    const homes = kinds(t, 'plot');
    const arriving = homes.filter((home) => !home.live).length;
    if (arriving > 2 || (habits.mindsFood && foodMonths(t) < 2)) return '';
    // Homes that still grow will bring more hands.
    const expected = homes.length * PEOPLE_IN_PLAIN;
    const hands = (expected / PEOPLE_PER_FLOOR) * WORKERS_PER_FLOOR - countJobs(t);
    const lacksHands = !habits.byGuide && Math.max(hands, this.free) < 0;
    return expected < people || lacksHands ? this.plots() : '';
  }
  /** Free hands and clay in the store: that is another kiln. */
  private growKilns(): string {
    const { t, habits } = this;
    if (!habits.secondKiln || this.lacks('clay') || this.lacks('wood')) return '';
    const pits = kinds(t, 'claypit').length;
    const kilns = kinds(t, 'kiln').length + 1;
    if (this.free < BUILDINGS.kiln.jobs) {
      // "Needs 10 workers." Two more homes bring twelve.
      const isWorthIt =
        this.episode === 1 && kilns < KILNS_FOR_ONE_PIT * pits && this.inStore('clay') > 3 * LOAD;
      const allLive = kinds(t, 'plot').every((home) => home.floors > 1 || home.q === 0);
      return isWorthIt && allLive && this.money > 2 * habits.reserve ? this.plots(2) : '';
    }
    // With a second pit some clay is left for the works.
    if (kilns < KILNS_FOR_ONE_PIT * pits - (pits - 1)) {
      // Plates bring the coins back, so he also buys a kiln on credit.
      const least = this.money < 0 && !habits.byGuide ? KILN_ON_CREDIT : habits.reserve / 3;
      return this.inStore('clay') < LOAD ? '' : this.build('kiln', least);
    }
    // Many free hands, and the merchant still has room on his cart.
    const enough = this.episode === 1 || habits.byGuide || pits > 1 || this.free < SECOND_YARD_HANDS;
    return enough ? '' : this.build('claypit');
  }
  private moreField() {
    if (this.money < BUILDINGS.farm.cost + this.habits.reserve) return '';
    return this.build('farm') || this.street(this.plan.fields, 'field street');
  }
  private growTwo(foodIsGood: boolean): string {
    const { t, habits } = this;
    const { month } = today(t);
    if (
      habits.mindsFood &&
      !habits.byGuide &&
      (month >= 8 || month <= 4) &&
      !foodIsGood &&
      kinds(t, 'granary').length
    ) {
      const harvest = (kinds(t, 'farm').length * FARM.harvest) / 12;
      // He knows after the count that the last harvest was too small.
      const wasShort =
        (month >= 11 || month <= 2) &&
        foodMonths(t) < 6 &&
        this.money > 900 &&
        harvest < (countPeople(t) / 10) * FIELDS_TO_SPARE;
      if ((harvest < (countPeople(t) / 10) * 1.1 || wasShort) && this.moreField()) return 'farm';
    }
    if (conduitRuns(t) && kinds(t, 'bakery').length) {
      const homes = kinds(t, 'plot').filter((home) => home.live && home.q > 0);
      const lack = (need: string) =>
        homes.filter((home) => missingNeeds(t, home, 2).some((missing) => missing === need)).length;
      if (lack('fountain') > 3 && this.build('fountain')) return 'fountain';
      if (this.free > 1 && lack('shrine') > 3 && this.build('shrine')) return 'shrine';
      if (this.free > 3 && withoutRound(t, 'goods').length > 3 && this.build('goods')) return 'goods';
    }
    // First what the guide asks for.
    return WORK_STEPS.includes(guide(t)!.id) ? this.work() : '';
  }
}

/** Opens a new valley for this player. */
export const newPlayer = (plan: Plan, habits: Partial<Habits> = {}) =>
  new Player(new Town(ARRETIUM), plan, habits);
